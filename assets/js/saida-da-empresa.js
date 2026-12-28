// ============================================================
// MACEDO & REIS — O que ainda é nosso quando a empresa vai pra outro escritório (28/12/2026)
// Registrada a saída, as obrigações, as tarefas recorrentes e os certificados da empresa seguiam ligados: a tarefa do mês
// continuava nascendo na agenda de quem cuida, e desligar era item a item, em três telas. A conta é a do distrato (cláusulas
// 2.1 e 2.2, assets/js/distrato.js): até a competência do mês da saída, inclusive o que vence depois, é do escritório; da
// seguinte em diante, e as declarações que pegam meses depois da saída, do novo.
// Usam: o "Gerar rotinas do mês" de Obrigações fiscais (a tarefa do mês que já não é nosso não nasce) e o cartão "encerrar" do
// assistente (assets/js/assistente-acoes.js), que cria as do último mês e desliga o resto num clique: o da Transição de saída,
// o do plano do mês e o da sugestão (assets/js/sugestoes.js).
// Só vale pra quem tem a transição de saída: a empresa que está fechando sai da carteira e segue com as tarefas até a baixa.
// As regras em cima, puras; a leitura e a gravação embaixo. Teste: tests/saida-da-empresa.test.mjs.
// ============================================================
import { tarefaDaObrigacao, concluirTarefas, desfazerConclusao, excluirTarefasCriadas, acertarCadastro, desfazerCadastro } from './tarefas-acoes.js';

const pad = n => String(n).padStart(2, '0');
const semAcento = s => String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase();
const RX_DIA = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/, RX_MES = /^\d{4}-(0[1-9]|1[0-2])$/;
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const br = iso => String(iso || '').slice(0, 10).split('-').reverse().join('/');
const juntar = l => (l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' e ' + l[l.length - 1]);
const unicos = l => [...new Set(l)];

// ---------- as regras ----------
export const somaMeses = (mes, n) => { const [a, m] = String(mes).split('-').map(Number), t = a * 12 + m - 1 + n; return Math.floor(t / 12) + '-' + pad(t % 12 + 1); };
export const mesPorExtenso = mes => MESES[Number(String(mes).slice(5, 7)) - 1] + ' de ' + String(mes).slice(0, 4);
/** O último mês que o escritório faz: o da saída; com a saída no dia 1º, o mês antes (a regra dos boletos). */
export function ultimoMesNosso(saida) {
  const s = String(saida || '').slice(0, 10);
  if (!RX_DIA.test(s)) return null;
  return s.slice(8) === '01' ? somaMeses(s.slice(0, 7), -1) : s.slice(0, 7);
}
/** De que mês é o trabalho da tarefa da obrigação que vence em `mes`: o da competência; a declaração do ano, até dezembro
 *  dele; a guia do parcelamento é a parcela do próprio mês. */
export function mesDaObrigacao(r, mes) {
  const antes = Number(r.competencia_offset_meses) || 0;
  if (r.competencia_formato === 'AAAA') return antes ? (Number(mes.slice(0, 4)) - antes) + '-12' : mes;
  return /PARCELAMENTO/.test(semAcento(r.nome)) ? mes : somaMeses(mes, -antes);
}
/** O mesmo, da tarefa recorrente: a do mês é do mês anterior (a folha, o pró-labore, os extratos), fora o adiantamento, as
 *  guias de parcela e o 13º, que são do próprio mês, e o informe de rendimentos, do ano anterior. */
export function mesDaRecorrente(r, mes) {
  const t = semAcento(r.titulo);
  if (r.periodicidade === 'anual') return /INFORME|DIRF|RAIS/.test(t) ? (Number(mes.slice(0, 4)) - 1) + '-12' : mes;
  return /ADIANT|PARCELAMENTO|GUIAS IRPF/.test(t) ? mes : somaMeses(mes, -1);
}
/** O trabalho daquele mês ainda é do escritório? (sem a data da saída, é) */
export const aindaNossa = (mesDoTrabalho, saida) => { const u = ultimoMesNosso(saida); return !u || mesDoTrabalho <= u; };
/** Quem foi pra outro escritório: Map da empresa pra data da saída (a da Carteira, só de quem tem a transição de saída). */
export function saidasDe({ carteira, transicoes, empresas }) {
  const deSaida = new Set((transicoes || []).filter(t => t.tipo === 'saida').map(t => String(t.id)));
  const foram = new Set((empresas || []).filter(e => deSaida.has(String(e.transicao_id))).map(e => String(e.cliente_id)));
  return new Map((carteira || []).filter(c => foram.has(String(c.cliente_id)) && RX_DIA.test(String(c.saida || '').slice(0, 10))).map(c => [String(c.cliente_id), String(c.saida).slice(0, 10)]));
}
const venceEm = (r, mes) => (Array.isArray(r.meses_vencimento) ? r.meses_vencimento : []).map(Number).includes(Number(mes.slice(5)));
const caiEm = (r, mes) => r.periodicidade === 'mensal' || Number(r.mes_vencimento) === Number(mes.slice(5)) || (r.periodicidade === 'semestral' && (Number(r.mes_vencimento) + 5) % 12 + 1 === Number(mes.slice(5)));

/** O que segue ligado numa empresa que saiu → os itens, cada um com a chave, o título, o porquê, se vem marcado e o que o
 *  clique faz: { chave, tipo: 'obrigacao'|'recorrente'|'tarefa'|'certificado'|'cadastro', id, titulo, sub, marcada, criar: [mes] }.
 *  cadastro: o id da empresa, quando ela segue ativa lá.
 *  tarefas: as da empresa do mês da saída em diante (as concluídas também: dizem o que já nasceu). */
export function oQueFicouLigado({ saida, hoje, vinculos = [], obrigacoes = new Map(), recorrentes = [], tarefas = [], certificados = [], cadastro = null }) {
  const ultimo = ultimoMesNosso(saida), agora = String(hoje).slice(0, 7), itens = [];
  if (!ultimo) return itens;
  const nasceu = new Set(tarefas.filter(t => t.competencia).map(t => (t.obrigacao_id ? 'o' + t.obrigacao_id : 'r' + t.regra_id) + '|' + t.competencia));
  const adiante = Array.from({ length: 14 }, (_, i) => somaMeses(agora, i));
  const regras = new Map(recorrentes.map(r => [String(r.id), r]));
  const doMes = t => (t.obrigacao_id ? (obrigacoes.has(String(t.obrigacao_id)) ? mesDaObrigacao(obrigacoes.get(String(t.obrigacao_id)), t.competencia) : null)
    : regras.has(String(t.regra_id)) ? mesDaRecorrente(regras.get(String(t.regra_id)), t.competencia) : null);
  const abertas = tarefas.filter(t => t.status !== 'concluida' && RX_MES.test(String(t.competencia || '')) && doMes(t));
  // a que ainda é nossa e já está na agenda fica
  const ficam = (campo, id) => abertas.filter(t => String(t[campo]) === String(id) && doMes(t) <= ultimo).sort((a, b) => String(a.prazo).localeCompare(String(b.prazo)));
  const fica = l => (l.length ? (l.length === 1 ? 'A de ' + br(l[0].prazo) + ', que já está na agenda, fica' : 'As de ' + juntar(l.map(t => br(t.prazo))) + ', que já estão na agenda, ficam') : '');
  vinculos.filter(v => v.ativo !== false && obrigacoes.has(String(v.obrigacao_id)) && obrigacoes.get(String(v.obrigacao_id)).ativo !== false).forEach(v => {
    const r = obrigacoes.get(String(v.obrigacao_id));
    const criar = adiante.filter(m => venceEm(r, m) && mesDaObrigacao(r, m) <= ultimo && !nasceu.has('o' + r.id + '|' + m));
    const deQue = m => (r.competencia_formato === 'AAAA' && Number(r.competencia_offset_meses) ? 'a de ' + mesDaObrigacao(r, m).slice(0, 4) + ' (vence em ' + mesPorExtenso(m) + ')' : 'a de ' + mesPorExtenso(mesDaObrigacao(r, m)));
    const crio = criar.length ? 'Antes, crio ' + juntar(criar.map(deQue)) + (criar.length === 1 ? ', que ainda é nossa' : ', que ainda são nossas') : '';
    itens.push({ chave: 'o:' + v.id, tipo: 'obrigacao', id: String(v.id), titulo: r.nome || 'Obrigação', sub: [fica(ficam('obrigacao_id', r.id)), crio].filter(Boolean).join('. '), marcada: true, criar,
      regra: r, vinculo: v });
  });
  // (a que já tem a data de fim passada não cria mais nada)
  recorrentes.filter(r => r.ativo !== false && !(r.data_fim && String(r.data_fim).slice(0, 10) < String(hoje).slice(0, 10))).forEach(r => {
    // a última que é nossa e ainda não nasceu (o banco cria 31 dias antes): desligar agora a deixaria de fora
    const falta = adiante.find(m => caiEm(r, m) && mesDaRecorrente(r, m) <= ultimo && !nasceu.has('r' + r.id + '|' + m));
    itens.push({ chave: 'r:' + r.id, tipo: 'recorrente', id: String(r.id), titulo: r.titulo || 'Tarefa recorrente', marcada: !falta, criar: [],
      sub: falta ? 'A de ' + mesPorExtenso(falta) + ' ainda é nossa e não entrou na agenda: desligue depois que ela entrar' : fica(ficam('regra_id', r.id)) });
  });
  // (a cobrável fica de fora: concluir cria a cobrança; essa a pessoa resolve na Agenda)
  abertas.filter(t => doMes(t) > ultimo && !t.faturavel).sort((a, b) => String(a.prazo).localeCompare(String(b.prazo))).forEach(t => {
    itens.push({ chave: 't:' + t.id, tipo: 'tarefa', id: String(t.id), titulo: 'Tirar da agenda: ' + (t.titulo || 'tarefa'), sub: 'Prazo ' + br(t.prazo) + ' · é de ' + mesPorExtenso(doMes(t)) + ', depois da saída', marcada: true, criar: [] });
  });
  certificados.filter(c => c.acompanhar !== false).forEach(c => {
    itens.push({ chave: 'c:' + c.id, tipo: 'certificado', id: String(c.id), titulo: 'Certificado digital de ' + (c.titular || 'titular sem nome'), sub: (c.validade ? 'Vence em ' + br(c.validade) + '. ' : '') + 'Os avisos de vencimento param', marcada: true, criar: [] });
  });
  if (cadastro) itens.push({ chave: 'k:' + cadastro, tipo: 'cadastro', id: String(cadastro), titulo: 'Passar pra inativa no cadastro', sub: 'Ativa, ela segue nas listas e nas campanhas', marcada: true, criar: [] });
  return itens;
}

const qtd = (n, um, varios) => n + ' ' + (n === 1 ? um : varios);
const NOME = { obrigacao: ['obrigação', 'obrigações'], recorrente: ['tarefa recorrente', 'tarefas recorrentes'], certificado: ['certificado', 'certificados'], cadastro: ['cadastro ativo', 'cadastros ativos'], tarefa: ['tarefa', 'tarefas'] };
const contar = itens => Object.fromEntries(Object.keys(NOME).map(t => [t, itens.filter(i => i.tipo === t).length]));
/** "9 obrigações, 2 tarefas pra tirar da agenda": o que há numa empresa. */
export function resumoDosItens(itens) {
  const c = contar(itens);
  return juntar([...['obrigacao', 'recorrente', 'certificado', 'cadastro'].filter(t => c[t]).map(t => qtd(c[t], ...NOME[t])), ...(c.tarefa ? [qtd(c.tarefa, 'tarefa', 'tarefas') + ' pra tirar da agenda'] : [])]);
}
/** O que o botão diz, pelo que está marcado. */
export function rotuloDoEncerrar(itens) {
  if (!itens.length) return 'Marque o que desligar';
  const c = contar(itens), n = c.obrigacao + c.recorrente + c.certificado + c.cadastro, novas = itens.reduce((s, i) => s + i.criar.length, 0);
  if (c.cadastro === itens.length) return n === 1 ? 'Passar pra inativa no cadastro' : 'Passar as ' + n + ' pra inativas no cadastro';
  const quais = c.obrigacao === n ? 'as ' + n + ' obrigações' : c.recorrente === n ? 'as ' + n + ' recorrentes' : c.certificado === n ? 'os ' + n + ' avisos' : 'os ' + n + ' itens';
  const partes = [...(n ? [n === 1 ? 'Desligar' : 'Desligar ' + quais] : []), ...(novas ? ['criar ' + qtd(novas, 'tarefa', 'tarefas')] : []), ...(c.tarefa ? ['tirar ' + c.tarefa + ' da agenda'] : [])];
  const t = juntar(partes);
  return t.charAt(0).toUpperCase() + t.slice(1);
}

// ---------- a leitura e a gravação ----------
async function lerDe(sb, tabela, colunas, coluna, ids, extra = q => q) {
  const out = [], ordem = tabela === 'carteira_info' ? 'cliente_id' : 'id';
  for (let i = 0; i < ids.length; i += 40) {
    const { data, error } = await sb.todasLinhas(() => extra(sb.from(tabela).select(colunas).in(coluna, ids.slice(i, i + 40))).order(ordem));
    if (error) throw error;
    out.push(...(data || []));
  }
  return out;
}
/** Quem foi pra outro escritório, pro "Gerar rotinas do mês" → { saidas: Map, error }. */
export async function lerSaidas(sb) {
  const [c, t, e] = await Promise.all([sb.from('carteira_info').select('cliente_id, saida').not('saida', 'is', null), sb.from('transicoes').select('id, tipo').eq('tipo', 'saida'),
    sb.from('transicao_empresas').select('transicao_id, cliente_id')]);
  const error = c.error || t.error || e.error || null;
  return { saidas: error ? new Map() : saidasDe({ carteira: c.data, transicoes: t.data, empresas: e.data }), error };
}
/** O que segue ligado, empresa por empresa, no que é dos setores da sugestão, como está agora → [{ id, nome, saida, itens, alvaras }].
 *  A empresa que voltou (sem a data de saída, ou com ela à frente) fica de fora. */
export async function lerEncerrar(sb, acao, hoje) {
  const ids = acao.clientes.map(c => c.id), setores = acao.setores, tem = s => setores.includes(s);
  const [clientes, carteira] = await Promise.all([lerDe(sb, 'clientes', 'id, nome_principal, nome_fantasia, status', 'id', ids), lerDe(sb, 'carteira_info', 'cliente_id, saida', 'cliente_id', ids)]);
  const saida = new Map(carteira.filter(c => RX_DIA.test(String(c.saida || '').slice(0, 10)) && String(c.saida).slice(0, 10) < hoje).map(c => [String(c.cliente_id), String(c.saida).slice(0, 10)]));
  const quais = clientes.filter(c => saida.has(String(c.id))), idsQ = quais.map(c => String(c.id));
  if (!idsQ.length) return [];
  const desde = [...saida.values()].sort()[0].slice(0, 7);
  const [vinculos, recorrentes, tarefas, certificados, alvaras] = await Promise.all([
    tem('fiscal') ? lerDe(sb, 'cliente_obrigacoes', 'id, cliente_id, obrigacao_id, responsavel, dia_prazo_override, ativo', 'cliente_id', idsQ, q => q.eq('ativo', true)) : [],
    lerDe(sb, 'tarefas_recorrentes', 'id, cliente_id, setor, titulo, periodicidade, mes_vencimento, data_fim, ativo', 'cliente_id', idsQ, q => q.in('setor', setores)),
    lerDe(sb, 'tarefas', 'id, cliente_id, titulo, status, prazo, competencia, obrigacao_id, regra_id, faturavel', 'cliente_id', idsQ, q => q.in('setor', setores).gte('competencia', desde)),
    tem('societario') ? lerDe(sb, 'certificados_digitais', 'id, cliente_id, titular, validade, acompanhar', 'cliente_id', idsQ, q => q.eq('acompanhar', true)) : [],
    tem('societario') ? lerDe(sb, 'alvaras', 'id, cliente_id', 'cliente_id', idsQ) : []
  ]);
  const quaisObr = unicos([...vinculos.map(v => String(v.obrigacao_id)), ...tarefas.filter(t => t.obrigacao_id).map(t => String(t.obrigacao_id))]);
  const obrigacoes = new Map((quaisObr.length ? await lerDe(sb, 'obrigacoes_fiscais', 'id, nome, dia_prazo, meses_vencimento, competencia_offset_meses, competencia_formato, ativo', 'id', quaisObr) : []).map(o => [String(o.id), o]));
  const dela = (l, id) => l.filter(x => String(x.cliente_id) === id);
  return quais.map(c => {
    const id = String(c.id);
    const itens = oQueFicouLigado({ saida: saida.get(id), hoje, vinculos: dela(vinculos, id), obrigacoes, recorrentes: dela(recorrentes, id), tarefas: dela(tarefas, id), certificados: dela(certificados, id),
      cadastro: tem('comercial') && c.status !== 'inativo' ? id : null });
    return { id, nome: c.nome_principal || c.nome_fantasia || 'empresa', saida: saida.get(id), itens, alvaras: dela(alvaras, id).length };
  }).filter(e => e.itens.length || e.alvaras).sort((a, b) => a.saida.localeCompare(b.saida) || a.nome.localeCompare(b.nome, 'pt-BR'));
}
// liga ou desliga de uma vez, só o que está como se espera → { ids, erro }
async function trocar(sb, tabela, coluna, ids, valor) {
  if (!ids.length) return { ids: [], erro: null };
  const { data, error } = await sb.from(tabela).update({ [coluna]: valor }).in('id', ids).eq(coluna, !valor).select('id');
  return { ids: (data || []).map(x => String(x.id)), erro: error || null };
}
/** Desliga o que a pessoa deixou marcado: antes, cria as tarefas que ainda são nossas; por fim, tira da agenda as que já não
 *  são (concluídas, com o porquê no histórico) → { texto, aviso, erro, desfazer, desmarcadas, vinculos, tarefas }. */
export async function encerrar(sb, acao, { chaves = [] } = {}, { email = null, hoje } = {}) {
  let empresas;
  try { empresas = await lerEncerrar(sb, acao, hoje); } catch (e) { return { erro: e }; }
  const marcadas = new Set((chaves || []).map(String)), todos = empresas.flatMap(e => e.itens.map(i => ({ ...i, empresa: e }))), quais = todos.filter(i => marcadas.has(i.chave));
  if (!quais.length) return { erro: 'marque pelo menos um item.' };
  const de = tipo => quais.filter(i => i.tipo === tipo), ids = tipo => de(tipo).map(i => i.id);
  const desfazer = { tipo: 'encerrar', criadas: [], vinculos: [], recorrentes: [], certificados: [], cadastros: [], concluidas: [] };
  // 1. a tarefa que ainda é nossa nasce antes: sem ela, a obrigação não desliga
  const novas = de('obrigacao').flatMap(i => i.criar.map(m => tarefaDaObrigacao(i.regra, { ...i.vinculo, cliente_id: i.empresa.id }, Number(m.slice(0, 4)), Number(m.slice(5)))));
  if (novas.length) {
    const { data, error } = await sb.from('tarefas').insert(novas).select('id');
    if (error) return { erro: error };
    desfazer.criadas = (data || []).map(t => String(t.id));
    await sb.from('tarefa_historico').insert(desfazer.criadas.map(id => ({ tarefa_id: id, descricao: 'Tarefa criada pelo assistente ao desligar o que ficou da empresa, que saiu da carteira: esta ainda é do escritório.', autor: email })));
  }
  // 2. o que segue ligado
  const o = await trocar(sb, 'cliente_obrigacoes', 'ativo', ids('obrigacao'), false);
  if (o.erro) { if (desfazer.criadas.length) await excluirTarefasCriadas(sb, desfazer.criadas); return { erro: o.erro }; }
  desfazer.vinculos = o.ids;
  let parou = false;
  const r = await trocar(sb, 'tarefas_recorrentes', 'ativo', ids('recorrente'), false);
  desfazer.recorrentes = r.ids; parou = parou || !!r.erro;
  const c = await trocar(sb, 'certificados_digitais', 'acompanhar', ids('certificado'), false);
  desfazer.certificados = c.ids; parou = parou || !!c.erro;
  for (const id of ids('cadastro')) {
    const k = await acertarCadastro(sb, id, { hoje });
    if (k.cliente) desfazer.cadastros.push(k.cliente); else if (k.erro) parou = true;
  }
  // 3. as que já são do novo escritório saem da agenda, cada empresa com a data dela
  for (const e of empresas) {
    const dela = de('tarefa').filter(i => i.empresa.id === e.id).map(i => i.id);
    if (!dela.length) continue;
    const t = await concluirTarefas(sb, dela, { autor: email, historico: 'Tirada da agenda sem fazer: a empresa saiu da carteira em ' + br(e.saida) + ', e este mês é do novo escritório.' });
    desfazer.concluidas.push(...t.concluidas.map(x => ({ id: x.id, status_antes: x.status_antes, faturavel: x.faturavel })));
    parou = parou || !!t.erro;
  }
  const n = desfazer.vinculos.length + desfazer.recorrentes.length + desfazer.certificados.length + desfazer.cadastros.length;
  if (!n && !desfazer.concluidas.length) { if (desfazer.criadas.length) await excluirTarefasCriadas(sb, desfazer.criadas); return { erro: 'isso já estava desligado. Abra de novo pra ver como está agora.' }; }
  const feito = juntar([...(desfazer.vinculos.length ? [qtd(desfazer.vinculos.length, 'obrigação desligada', 'obrigações desligadas')] : []), ...(desfazer.recorrentes.length ? [qtd(desfazer.recorrentes.length, 'recorrente desligada', 'recorrentes desligadas')] : []),
    ...(desfazer.certificados.length ? [qtd(desfazer.certificados.length, 'certificado sem aviso', 'certificados sem aviso')] : []),
    ...(desfazer.cadastros.length ? [qtd(desfazer.cadastros.length, 'empresa inativa no cadastro', 'empresas inativas no cadastro')] : []), ...(desfazer.criadas.length ? [qtd(desfazer.criadas.length, 'tarefa criada', 'tarefas criadas')] : []),
    ...(desfazer.concluidas.length ? [qtd(desfazer.concluidas.length, 'tirada da agenda', 'tiradas da agenda')] : [])]);
  return { texto: feito + '.', aviso: parou ? 'Parei no meio: o que faltou segue ligado, desligue na tela.' : null, desfazer, desmarcadas: todos.filter(i => !marcadas.has(i.chave)).map(i => i.chave),
    vinculos: desfazer.vinculos, tarefas: [...desfazer.criadas, ...desfazer.concluidas.map(x => x.id)] };
}
/** Desfaz: a tarefa criada sai (só a que segue pendente), o que foi desligado volta a ligar e a que saiu da agenda volta. */
export async function desfazerEncerrar(sb, d, { email = null } = {}) {
  const mudou = { vinculos: [], tarefas: [] }, lista = v => (Array.isArray(v) ? v : []).map(String);
  const x = await excluirTarefasCriadas(sb, lista(d.criadas));
  mudou.tarefas = x.excluidas;
  if (x.erro) return { erro: x.erro, ...mudou };
  for (const [tabela, coluna, ids] of [['cliente_obrigacoes', 'ativo', d.vinculos], ['tarefas_recorrentes', 'ativo', d.recorrentes], ['certificados_digitais', 'acompanhar', d.certificados]]) {
    const r = await trocar(sb, tabela, coluna, lista(ids), true);
    if (tabela === 'cliente_obrigacoes') mudou.vinculos = r.ids;
    if (r.erro) return { erro: r.erro, ...mudou };
  }
  for (const c of Array.isArray(d.cadastros) ? d.cadastros : []) { const r = await desfazerCadastro(sb, c); if (r.erro) return { erro: r.erro, ...mudou }; }
  const t = await desfazerConclusao(sb, d.concluidas, { autor: email, historico: 'Voltou pra agenda: o desligar da empresa foi desfeito no assistente.' });
  mudou.tarefas = [...mudou.tarefas, ...t.desfeitas];
  return { erro: t.erro, ...mudou };
}
