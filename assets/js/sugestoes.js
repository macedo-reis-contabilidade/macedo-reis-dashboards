// ============================================================
// MACEDO & REIS — As sugestões do assistente (28/12/2026, pedido do Samuel: "vamos trabalhar muito em sugerir o que deve ser
// feito ao invés de fazer, as vezes com um clique elas vao resolver com o assistente o que voce sugeriu, facilite pra isso")
// O que o sistema vê que falta (a guia que está sem tarefa, a obrigação que não foi ligada, o que a notícia pede) não vira
// tarefa do nada na agenda de ninguém: vira uma sugestão pra quem cuida, com o porquê, a lista já marcada e o botão que
// resolve. Nada muda sem o clique da pessoa, e o "Desfazer" vale por 10 minutos.
// No banco, sugestoes_assistente: quem escreve é o servidor (o Claude e as rotinas dele); a tela só responde — feita, "não é o
// caso" com o motivo, "depois" — e quem respondeu e quando, o banco grava. A ação (acao) é de um destes tipos:
//   ligar_obrigacoes { itens: [{ cliente_id, obrigacao_id, detalhe, nota, marcada, tarefa }], tarefa: { competencia, prazo,
//     prioridade } | null, vencimento: { obrigacao_id, dia, mes } | null } — liga (ou religa) a obrigação em cada empresa
//     marcada, com quem cuida; com a tarefa, cria a daquele mês, com o prazo da sugestão (a nota vai na descrição dela; o item
//     com tarefa: false só liga); com o vencimento, a obrigação anual passa a vencer naquele dia
//   criar_tarefa { tarefa: { titulo, setor, prazo, prioridade, descricao, cliente_id } } — a tarefa, com quem cuida e o prazo
//     que a pessoa puser
//   mudar_dia { itens: [{ obrigacao_id, dia, detalhe, marcada }] } — o dia do mês em que a tarefa de cada obrigação marcada
//     vence, das próximas em diante (as já criadas ficam como estão, e a empresa com o dia só dela também)
//   encerrar { setores, clientes: [{ id }] } — o que segue ligado nas empresas que foram pra outro escritório: cria as tarefas
//     do último mês que ainda é nosso, desliga o resto e tira da agenda as que já não são (assets/js/saida-da-empresa.js, lido
//     só quando a sugestão abre)
//   abrir { rotulo } — só leva à tela (o link da sugestão)
// As regras puras em cima (tests/sugestoes.test.mjs); a leitura e a gravação embaixo, pelas mesmas regras das telas
// (assets/js/tarefas-acoes.js). O cartão é o cartaoSugestoes de assets/js/assistente-acoes.js.
// ============================================================
import { vincularObrigacoes, desfazerVinculoObrigacoes, tarefaDaObrigacao, criarTarefasAvulsas, excluirTarefasCriadas, pessoaDaEquipe } from './tarefas-acoes.js';
import { diaUtil, somaDias, isoValida } from './rescisao-datas.js';

export const COLUNAS_SUGESTAO = 'id, chave, para, setor, titulo, porque, acao, link, ate, urgente, ordem, so_socios, situacao, adiada_ate, motivo, resultado, respondida_em, respondida_por, criada_em';
export const PRAZO_DESFAZER = 10 * 60e3;
const ID = /^[0-9a-z-]{1,64}$/i;
const idOuNada = v => (ID.test(String(v == null ? '' : v)) ? String(v) : null);
const texto = (v, max) => String(v == null ? '' : v).trim().slice(0, max);
const normal = s => String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
const unicos = l => [...new Set(l)];
const obj = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const pad = n => String(n).padStart(2, '0');
const ddmm = iso => String(iso || '').slice(5, 10).split('-').reverse().join('/');
const qtd = (n, um, varios) => n + ' ' + (n === 1 ? um : varios);
const diaValido = d => Number.isInteger(d) && d >= 1 && d <= 31;
const SETORES = ['fiscal', 'dp', 'contabil', 'societario', 'financeiro', 'comercial'];
const daSaida = () => import('./saida-da-empresa.js');

// ---------- as regras puras ----------
// a ação como a tela pode usar: o que vem do banco é conferido campo a campo (só os tipos de cima, os ids no formato, as datas
// de verdade, a empresa uma vez em cada obrigação); fora disso, null, e a sugestão não aparece
export function limparAcao(acao) {
  const a = obj(acao);
  if (a.tipo === 'abrir') return { tipo: 'abrir', rotulo: texto(a.rotulo, 60) || 'Abrir a tela' };
  if (a.tipo === 'criar_tarefa') {
    const t = obj(a.tarefa), titulo = texto(t.titulo, 200);
    if (!titulo) return null;
    return { tipo: 'criar_tarefa', tarefa: { titulo, setor: /^[a-z]{2,20}$/.test(String(t.setor || '')) ? String(t.setor) : 'geral', prazo: isoValida(t.prazo) ? t.prazo : null,
      prioridade: ['alta', 'media', 'baixa'].includes(t.prioridade) ? t.prioridade : 'media', descricao: texto(t.descricao, 4000) || null, cliente_id: idOuNada(t.cliente_id) } };
  }
  if (a.tipo === 'mudar_dia') {
    const vistas = new Set(), dias = [];
    (Array.isArray(a.itens) ? a.itens : []).slice(0, 30).forEach(x => {
      const i = obj(x), o = idOuNada(i.obrigacao_id), dia = Number(i.dia);
      if (!o || !diaValido(dia) || vistas.has(o)) return;
      vistas.add(o);
      dias.push({ chave: o, obrigacao_id: o, dia, detalhe: texto(i.detalhe, 240), marcada: i.marcada !== false });
    });
    return dias.length ? { tipo: 'mudar_dia', itens: dias } : null;
  }
  if (a.tipo === 'encerrar') {
    const setores = unicos((Array.isArray(a.setores) ? a.setores : []).map(String)).filter(x => SETORES.includes(x));
    const clientes = unicos((Array.isArray(a.clientes) ? a.clientes : []).slice(0, 60).map(x => idOuNada(obj(x).id)).filter(Boolean)).map(id => ({ id }));
    return setores.length && clientes.length ? { tipo: 'encerrar', setores, clientes } : null;
  }
  if (a.tipo !== 'ligar_obrigacoes') return null;
  const vistos = new Set(), itens = [];
  (Array.isArray(a.itens) ? a.itens : []).slice(0, 200).forEach(x => {
    const i = obj(x), c = idOuNada(i.cliente_id), o = idOuNada(i.obrigacao_id);
    if (!c || !o || vistos.has(c + '|' + o)) return;
    vistos.add(c + '|' + o);
    itens.push({ chave: c + '|' + o, cliente_id: c, obrigacao_id: o, detalhe: texto(i.detalhe, 240), nota: texto(i.nota, 400), marcada: i.marcada !== false, tarefa: i.tarefa !== false });
  });
  if (!itens.length) return null;
  const t = obj(a.tarefa), v = obj(a.vencimento);
  const tarefa = /^20\d{2}-(0[1-9]|1[0-2])$/.test(String(t.competencia || '')) && isoValida(t.prazo)
    ? { competencia: t.competencia, prazo: t.prazo, prioridade: ['alta', 'media', 'baixa'].includes(t.prioridade) ? t.prioridade : 'media' } : null;
  const dia = Number(v.dia), mes = Number(v.mes);
  const vencimento = idOuNada(v.obrigacao_id) && Number.isInteger(dia) && dia >= 1 && dia <= 31 && Number.isInteger(mes) && mes >= 1 && mes <= 12
    ? { obrigacao_id: String(v.obrigacao_id), dia, mes } : null;
  return { tipo: 'ligar_obrigacoes', itens, tarefa, vencimento };
}

// em jogo hoje: aberta, não adiada pra depois, dentro do prazo em que faz sentido e com a ação inteira
export const emJogo = (s, hoje) => !!s && s.situacao === 'aberta' && !(s.adiada_ate && String(s.adiada_ate) > hoje) && !(s.ate && String(s.ate) < hoje) && !!limparAcao(s.acao);
export const ehPara = (s, nome) => !!s && !!nome && normal(s.para) === normal(nome);
const ordem = (a, b) => Number(!!b.urgente) - Number(!!a.urgente) || String(a.ate || '9999').localeCompare(String(b.ate || '9999'))
  || (Number(a.ordem) || 0) - (Number(b.ordem) || 0) || String(a.criada_em || '').localeCompare(String(b.criada_em || ''));
// as que a pessoa tem pra ver agora (todos: as da equipe inteira), a urgente e a que vence antes primeiro
export const valem = (lista, { nome = null, hoje, todos = false } = {}) => (lista || []).filter(s => emJogo(s, hoje) && (todos || ehPara(s, nome))).sort(ordem);
// as respondidas há pouco, que ainda têm o "Desfazer"
export const deAgora = (lista, { nome = null, todos = false, agora = Date.now() } = {}) => (lista || []).filter(s => s && (s.situacao === 'feita' || s.situacao === 'recusada')
  && s.respondida_em && agora - new Date(s.respondida_em).getTime() < PRAZO_DESFAZER && (todos || ehPara(s, nome)));
// a etiqueta do prazo em que ela faz sentido: "até hoje", "até amanhã", "até 30/12"
export const quandoDe = (s, hoje) => (!s || !isoValida(s.ate) ? '' : s.ate <= hoje ? 'até hoje' : s.ate === somaDias(hoje, 1) ? 'até amanhã' : 'até ' + ddmm(s.ate));
// o "Depois": o próximo dia útil, sem passar do último dia em que ela faz sentido (sem dia que caiba, null)
export function depoisDe(s, hoje) {
  let d = somaDias(hoje, 1);
  for (let i = 0; i < 15 && !diaUtil(d); i++) d = somaDias(d, 1);
  if (s && isoValida(s.ate) && d > s.ate) return s.ate > hoje ? s.ate : null;
  return d;
}
// as que a pessoa já viu (o cartão aberto ou o recado), neste navegador: o recado das novas é uma vez por sugestão
const armazem = () => { try { return globalThis.localStorage || null; } catch (e) { return null; } };
const chaveVistas = email => 'mr_sugestoes_vistas:' + String(email || '').toLowerCase();
export function lerVistas(email, onde = armazem()) {
  try { const l = JSON.parse(onde.getItem(chaveVistas(email)) || '[]'); return new Set((Array.isArray(l) ? l : []).filter(x => typeof x === 'string').slice(-200)); } catch (e) { return new Set(); }
}
export function marcarVistas(email, ids, onde = armazem()) {
  const l = lerVistas(email, onde), antes = l.size;
  (ids || []).forEach(i => l.add(String(i)));
  if (l.size !== antes) { try { onde.setItem(chaveVistas(email), JSON.stringify([...l].slice(-200))); } catch (e) { /* sem armazenamento */ } }
}
export const fraseDasSugestoes = n => (n === 1 ? 'Tenho uma sugestão pronta pra você: é só conferir e clicar.' : 'Tenho ' + n + ' sugestões prontas pra você: é só conferir e clicar.');
// a data do vencimento anual no próximo ano em que ele cai (26/2 → "2027-02-26"), pro campo da tela
export function proximaData(dia, mes, hoje) {
  const ano = Number(String(hoje).slice(0, 4)), ult = (a, m) => new Date(Date.UTC(a, m, 0)).getUTCDate();
  const em = a => a + '-' + pad(mes) + '-' + pad(Math.min(dia, ult(a, mes)));
  return em(ano) >= hoje ? em(ano) : em(ano + 1);
}
// o que o botão diz, pelo que está marcado
export function rotuloDoLigar(acao, marcados) {
  const n = marcados.length;
  if (!n) return 'Marque as empresas';
  const t = acao.tarefa ? marcados.filter(i => i.tarefa).length : 0;
  return (n === 1 ? 'Ligar nessa empresa' : 'Ligar nas ' + n + ' empresas') + (t ? (t === 1 ? ' e criar a tarefa' : ' e criar as ' + t + ' tarefas') : '');
}

export const rotuloDoDia = n => (!n ? 'Marque as obrigações' : n === 1 ? 'Mudar o dia' : 'Mudar os ' + n + ' dias');

// ---------- a leitura ----------
// (soAbertas: sem as respondidas há pouco, que só o cartão usa)
export async function lerSugestoes(sb, { agora = Date.now(), soAbertas = false } = {}) {
  const [a, b] = await Promise.all([
    sb.from('sugestoes_assistente').select(COLUNAS_SUGESTAO).eq('situacao', 'aberta').limit(300),
    soAbertas ? { data: [], error: null } : sb.from('sugestoes_assistente').select(COLUNAS_SUGESTAO).in('situacao', ['feita', 'recusada']).gte('respondida_em', new Date(agora - PRAZO_DESFAZER).toISOString()).limit(100)
  ]);
  if (a.error || b.error) throw (a.error || b.error);
  return [...(a.data || []), ...(b.data || [])];
}
async function porIds(sb, tabela, colunas, coluna, ids, extra = q => q) {
  const out = [];
  for (let i = 0; i < ids.length; i += 100) {
    const { data, error } = await extra(sb.from(tabela).select(colunas)).in(coluna, ids.slice(i, i + 100));
    if (error) throw error;
    out.push(...(data || []));
  }
  return out;
}
// as empresas da sugestão como estão agora: o nome, a obrigação e se ela já foi ligada por outro caminho
export async function lerItens(sb, acao) {
  const cs = unicos(acao.itens.map(i => i.cliente_id)), os = unicos([...acao.itens.map(i => i.obrigacao_id), ...(acao.vencimento ? [acao.vencimento.obrigacao_id] : [])]);
  const [clientes, obrigacoes, vinculos] = await Promise.all([
    porIds(sb, 'clientes', 'id, nome_principal, nome_fantasia', 'id', cs),
    porIds(sb, 'obrigacoes_fiscais', 'id, nome, dia_prazo, meses_vencimento, competencia_offset_meses, competencia_formato, ativo', 'id', os),
    porIds(sb, 'cliente_obrigacoes', 'id, cliente_id, obrigacao_id, ativo', 'cliente_id', cs, q => q.in('obrigacao_id', os))
  ]);
  const nome = new Map(clientes.map(c => [String(c.id), c.nome_principal || c.nome_fantasia || 'empresa'])), obr = new Map(obrigacoes.map(o => [String(o.id), o]));
  const vinc = new Map(vinculos.map(v => [v.cliente_id + '|' + v.obrigacao_id, v]));
  const itens = acao.itens.filter(i => nome.has(i.cliente_id) && obr.has(i.obrigacao_id) && obr.get(i.obrigacao_id).ativo !== false)
    .map(i => ({ ...i, nome: nome.get(i.cliente_id), obrigacao: obr.get(i.obrigacao_id).nome, ligada: !!(vinc.get(i.chave) && vinc.get(i.chave).ativo), desligada: !!(vinc.get(i.chave) && vinc.get(i.chave).ativo === false) }))
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR') || a.obrigacao.localeCompare(b.obrigacao, 'pt-BR'));
  return { itens, obrigacoes: obr };
}

// as obrigações da sugestão como estão agora: o nome, o dia de hoje e em quantas empresas está ligada (a ligada com o dia só
// dela não muda)
export async function lerDias(sb, acao) {
  const ids = acao.itens.map(i => i.obrigacao_id);
  const [obrigacoes, vinculos] = await Promise.all([
    porIds(sb, 'obrigacoes_fiscais', 'id, nome, dia_prazo, ativo', 'id', ids),
    porIds(sb, 'cliente_obrigacoes', 'id, obrigacao_id, dia_prazo_override, ativo', 'obrigacao_id', ids, q => q.eq('ativo', true))
  ]);
  const por = new Map(obrigacoes.filter(o => o.ativo !== false).map(o => [String(o.id), o]));
  return acao.itens.filter(i => por.has(i.obrigacao_id)).map(i => {
    const o = por.get(i.obrigacao_id), dela = vinculos.filter(v => String(v.obrigacao_id) === i.obrigacao_id);
    return { ...i, nome: o.nome || 'obrigação', hoje: o.dia_prazo == null ? null : Number(o.dia_prazo), empresas: dela.length, comDiaProprio: dela.filter(v => v.dia_prazo_override != null).length };
  });
}

// ---------- responder ----------
// (só a aberta muda de situação; a que outra pessoa já respondeu não volta nenhuma linha)
const JA_FOI = 'Outra pessoa já respondeu esta sugestão.';
async function responder(sb, id, mudanca, de = ['aberta']) {
  const { data, error } = await sb.from('sugestoes_assistente').update(mudanca).eq('id', id).in('situacao', de).select('id');
  if (error) return { erro: error };
  return (data || []).length ? { erro: null } : { erro: JA_FOI, jaFoi: true };
}
export const recusarSugestao = (sb, id, motivo = '') => responder(sb, id, { situacao: 'recusada', motivo: texto(motivo, 500) || null });
export const adiarSugestao = (sb, id, ate) => (isoValida(ate) ? responder(sb, id, { adiada_ate: ate }) : Promise.resolve({ erro: 'Sem um dia pra voltar a lembrar.' }));
export const mostrarAgora = (sb, id) => responder(sb, id, { adiada_ate: null });

// fazer o que a sugestão propõe, com o que a pessoa deixou marcado → { texto, aviso, erro, vinculos, tarefas } (os ids que
// mudaram, pras telas abertas). escolha: { chaves, responsavel, prazo, vencimento: { dia, mes }, dias: { obrigação: dia } }
export async function fazerSugestao(sb, s, escolha = {}, { email = null, hoje = null } = {}) {
  const acao = limparAcao(s && s.acao);
  if (!acao) return { erro: 'Esta sugestão veio incompleta.' };
  // a que outra pessoa já respondeu (ou que saiu da lista) não faz de novo
  const { data: agora, error } = await sb.from('sugestoes_assistente').select('id, situacao').eq('id', s.id);
  if (error) return { erro: error };
  if (!(agora || []).length || agora[0].situacao !== 'aberta') return { erro: JA_FOI, jaFoi: true };
  const r = acao.tipo === 'ligar_obrigacoes' ? await ligar(sb, s, acao, escolha, email)
    : acao.tipo === 'criar_tarefa' ? await criar(sb, s, acao, escolha, email)
    : acao.tipo === 'mudar_dia' ? await mudarDias(sb, acao, escolha)
    : acao.tipo === 'encerrar' ? await (await daSaida()).encerrar(sb, acao, escolha, { email, hoje })
    : { texto: 'Resolvida.', desfazer: null, vinculos: [], tarefas: [] };
  if (r.erro) return r;
  const g = await responder(sb, s.id, { situacao: 'feita', resultado: { texto: r.texto, ...(r.aviso ? { aviso: r.aviso } : {}), desfazer: r.desfazer, ...(r.desmarcadas && r.desmarcadas.length ? { desmarcadas: r.desmarcadas } : {}) } });
  return g.erro ? { ...r, aviso: 'Está feito, mas a sugestão não saiu da lista: confira e clique em "Não é o caso".' } : r;
}

async function criar(sb, s, acao, { responsavel, prazo } = {}, email) {
  const quem = pessoaDaEquipe(responsavel) || pessoaDaEquipe(s.para), t = acao.tarefa;
  const r = await criarTarefasAvulsas(sb, { titulo: t.titulo, setor: t.setor, descricao: t.descricao, prioridade: t.prioridade, responsavel: quem, prazo: isoValida(prazo) ? prazo : t.prazo,
    clientes: t.cliente_id ? [t.cliente_id] : [], autor: email, historico: 'Tarefa criada pela sugestão do assistente.' });
  if (r.erro || !r.ids.length) return { erro: r.erro || 'A tarefa não foi criada.' };
  const quando = isoValida(prazo) ? prazo : t.prazo;
  return { texto: 'Tarefa criada, com ' + quem + (quando ? ', pra ' + ddmm(quando) : '') + '.', desfazer: { tipo: 'tarefa', ids: r.ids }, vinculos: [], tarefas: r.ids };
}

async function mudarDias(sb, acao, { chaves = [], dias = {} } = {}) {
  let lido;
  try { lido = await lerDias(sb, acao); } catch (e) { return { erro: e }; }
  const marcadas = new Set((chaves || []).map(String)), escolhidos = obj(dias);
  const quais = lido.filter(i => marcadas.has(i.chave)).map(i => ({ ...i, novo: Number(i.chave in escolhidos ? escolhidos[i.chave] : i.dia) }));
  if (!quais.length) return { erro: 'Marque pelo menos uma obrigação.' };
  if (quais.some(i => !diaValido(i.novo))) return { erro: 'O dia vai de 1 a 31.' };
  // só muda a que segue no dia que a pessoa viu
  const mudou = [];
  let parou = null;
  for (const i of quais.filter(x => x.novo !== x.hoje)) {
    const { data, error } = await sb.from('obrigacoes_fiscais').update({ dia_prazo: i.novo }).eq('id', i.obrigacao_id).eq('dia_prazo', i.hoje).select('id');
    if (error) { parou = error; break; }
    if ((data || []).length) mudou.push({ id: i.obrigacao_id, nome: i.nome, antes: i.hoje, depois: i.novo });
  }
  if (!mudou.length) return { erro: parou || 'Essas obrigações já estão nesses dias.' };
  return { texto: mudou.map(m => m.nome + ' no dia ' + m.depois).join(' · ') + '. Vale das próximas tarefas em diante.', aviso: parou ? 'Parei no meio: mude as que faltaram em Obrigações fiscais.' : null,
    desfazer: { tipo: 'dias', dias: mudou }, desmarcadas: lido.filter(i => !marcadas.has(i.chave)).map(i => i.chave), vinculos: [], tarefas: [], obrigacoes: mudou.map(m => m.id) };
}

async function ligar(sb, s, acao, { chaves = [], responsavel, prazo, vencimento } = {}, email) {
  const quem = pessoaDaEquipe(responsavel);
  if (!quem || quem === 'Ambos') return { erro: 'Escolha quem vai cuidar.' };
  let lido;
  try { lido = await lerItens(sb, acao); } catch (e) { return { erro: e }; }
  const marcadas = new Set((chaves || []).map(String)), quais = lido.itens.filter(i => marcadas.has(i.chave) && !i.ligada);
  if (!quais.length) return { erro: 'Marque pelo menos uma empresa.' };
  const desfazer = { tipo: 'ligar', vencimento: null, vinculos: [], tarefas: [] };
  // 1. o dia em que a obrigação vence (a anual que a sugestão muda)
  let quando = null;
  if (acao.vencimento) {
    const v = vencimento && Number.isInteger(vencimento.dia) && Number.isInteger(vencimento.mes) ? vencimento : acao.vencimento, o = lido.obrigacoes.get(acao.vencimento.obrigacao_id);
    if (o) {
      quando = pad(v.dia) + '/' + pad(v.mes);
      const meses = (o.meses_vencimento || []).map(Number);
      if (Number(o.dia_prazo) !== v.dia || meses.length !== 1 || meses[0] !== v.mes) {
        const { data, error } = await sb.from('obrigacoes_fiscais').update({ dia_prazo: v.dia, meses_vencimento: [v.mes] }).eq('id', o.id).eq('dia_prazo', o.dia_prazo).select('id');
        if (error) return { erro: error };
        if ((data || []).length) desfazer.vencimento = { id: String(o.id), antes: { dia_prazo: o.dia_prazo, meses_vencimento: o.meses_vencimento || [] }, depois: { dia_prazo: v.dia, meses_vencimento: [v.mes] } };
      }
    }
  }
  // 2. a obrigação ligada em cada empresa (a que estava desligada volta a ligar)
  const porEmpresa = new Map();
  quais.forEach(i => porEmpresa.set(i.cliente_id, [...(porEmpresa.get(i.cliente_id) || []), i]));
  let parou = null;
  const feitas = [];
  for (const [cid, lista] of porEmpresa) {
    const r = await vincularObrigacoes(sb, cid, lista.map(i => i.obrigacao_id), quem);
    if (r.feitos.length) { desfazer.vinculos.push({ cliente_id: cid, feitos: r.feitos }); const ok = new Set(r.feitos.map(f => f.obrigacao_id)); feitas.push(...lista.filter(i => ok.has(i.obrigacao_id))); }
    if (r.erro) { parou = r.erro; break; }
  }
  if (!feitas.length) {
    if (desfazer.vencimento) await sb.from('obrigacoes_fiscais').update(desfazer.vencimento.antes).eq('id', desfazer.vencimento.id);
    return { erro: parou || 'Essas empresas já tinham a obrigação ligada.' };
  }
  // 3. a tarefa deste mês, com o prazo da sugestão (a que já existe não nasce de novo)
  let aviso = parou ? 'Parei no meio: ligue as que faltaram em Obrigações fiscais.' : null;
  const prazoT = acao.tarefa ? (isoValida(prazo) ? prazo : acao.tarefa.prazo) : null, comTarefa = acao.tarefa ? feitas.filter(i => i.tarefa) : [];
  if (comTarefa.length) {
    const [ano, mes] = acao.tarefa.competencia.split('-').map(Number);
    const { data: ja, error: e1 } = await sb.from('tarefas').select('id, cliente_id, obrigacao_id').eq('competencia', acao.tarefa.competencia)
      .in('cliente_id', unicos(comTarefa.map(i => i.cliente_id))).in('obrigacao_id', unicos(comTarefa.map(i => i.obrigacao_id)));
    const tem = new Set((ja || []).map(t => t.cliente_id + '|' + t.obrigacao_id));
    const novas = e1 ? [] : comTarefa.filter(i => !tem.has(i.chave)).map(i => {
      const t = tarefaDaObrigacao(lido.obrigacoes.get(i.obrigacao_id), { cliente_id: i.cliente_id, responsavel: quem, dia_prazo_override: null }, ano, mes);
      return { ...t, prazo: prazoT, prioridade: acao.tarefa.prioridade, descricao: ['Competência ' + t.competencia_fiscal, i.nota].filter(Boolean).join(' · ') };
    });
    const { data: ins, error: e2 } = novas.length ? await sb.from('tarefas').insert(novas).select('id') : { data: [], error: null };
    if (e1 || e2) aviso = 'A obrigação ficou ligada, mas a tarefa deste mês não foi criada: use o "Gerar a deste mês", em Obrigações fiscais.';
    desfazer.tarefas = (ins || []).map(t => String(t.id));
    if (desfazer.tarefas.length) await sb.from('tarefa_historico').insert(desfazer.tarefas.map(id => ({ tarefa_id: id, descricao: 'Tarefa criada pela sugestão do assistente.', autor: email })));
  }
  const n = porEmpresaFeitas(feitas), nt = desfazer.tarefas.length;
  return { texto: 'Ligada em ' + qtd(n, 'empresa', 'empresas') + ', com ' + quem + (nt ? ', e ' + qtd(nt, 'tarefa criada', 'tarefas criadas') + ' pra ' + ddmm(prazoT) : '') + '.' + (quando ? ' A tarefa vence em ' + quando + '.' : ''),
    aviso, desfazer, desmarcadas: lido.itens.filter(i => !marcadas.has(i.chave) && !i.ligada).map(i => i.chave), vinculos: desfazer.vinculos.flatMap(v => v.feitos.map(f => f.id)), tarefas: desfazer.tarefas };
}
const porEmpresaFeitas = itens => new Set(itens.map(i => i.cliente_id)).size;

// desfazer: a tarefa criada sai (só a que continua pendente), o vínculo volta ao que era, o dia da obrigação também (se
// ninguém mexeu depois), e a sugestão volta pra lista → { erro, vinculos, tarefas }
export async function desfazerSugestao(sb, s, { email = null } = {}) {
  const d = obj(obj(s && s.resultado).desfazer), mudou = { vinculos: [], tarefas: [], obrigacoes: [] };
  if (d.tipo === 'dias') {
    for (const m of Array.isArray(d.dias) ? d.dias : []) {
      if (!m || !idOuNada(m.id) || !diaValido(Number(m.depois))) continue;
      const { error } = await sb.from('obrigacoes_fiscais').update({ dia_prazo: m.antes }).eq('id', m.id).eq('dia_prazo', m.depois).select('id');
      if (error) return { erro: error, ...mudou };
      mudou.obrigacoes.push(String(m.id));
    }
  }
  if (d.tipo === 'encerrar') {
    const r = await (await daSaida()).desfazerEncerrar(sb, d, { email });
    mudou.vinculos = r.vinculos; mudou.tarefas = r.tarefas;
    if (r.erro) return { erro: r.erro, ...mudou };
  }
  const ids = d.tipo === 'ligar' ? d.tarefas : d.tipo === 'tarefa' ? d.ids : [];
  if ((ids || []).length) {
    const r = await excluirTarefasCriadas(sb, ids);
    if (r.erro) return { erro: r.erro, ...mudou };
    mudou.tarefas = r.excluidas;
  }
  if (d.tipo === 'ligar') {
    for (const v of Array.isArray(d.vinculos) ? d.vinculos : []) {
      const r = await desfazerVinculoObrigacoes(sb, v.cliente_id, v.feitos);
      if (r.erro) return { erro: r.erro, ...mudou };
      mudou.vinculos.push(...(v.feitos || []).map(f => f.id));
    }
    const v = d.vencimento;
    if (v && v.id && v.antes && v.depois) {
      const { error } = await sb.from('obrigacoes_fiscais').update({ dia_prazo: v.antes.dia_prazo, meses_vencimento: v.antes.meses_vencimento }).eq('id', v.id).eq('dia_prazo', v.depois.dia_prazo).select('id');
      if (error) return { erro: error, ...mudou };
    }
  }
  const g = await responder(sb, s.id, { situacao: 'aberta' }, ['feita', 'recusada']);
  return { erro: g.erro, ...mudou };
}
