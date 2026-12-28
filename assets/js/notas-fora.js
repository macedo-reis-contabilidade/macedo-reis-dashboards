// ============================================================
// MACEDO & REIS — As notas que a empresa emitiu: o catálogo da Domínio e a escrita fiscal (28/12/2026)
//
// O estudo de 23/12/2026 (docs/FILA-CODE-2026-12-23-NOTAS-FORA.md) achou cupons que a Domínio Atendimento tinha baixado e que
// ficaram de fora da importação do mês, uma aqui e outra ali: sem eles, a receita do mês sai menor, e nada mostrava. Desde
// 28/12/2026 a ponte do PC compara todo dia, nota a nota e pela chave, o catálogo da Domínio com a escrita dos meses fechados
// (ponte/catalogo.py), e o sistema mostra: a conta de cada mês e a lista das que ficaram de fora em Integrações › Domínio, a
// etiqueta na tarefa da declaração do mês (o PGDAS, a EFD, a GIA) e a sugestão no assistente de quem cuida do fiscal (essa, o
// banco escreve: sugerir_notas_fora).
//
// São as NF-e (modelo 55) e as NFC-e (65) que a própria empresa emitiu: a nota de serviço e a que a Domínio não baixou ficam
// fora da conta. "A importar" é o mês que ainda não entrou na escrita, ou que entrou em resumo, sem as chaves: só a quantidade.
// Só mostra: quem importa, apura e conclui é a pessoa; a que entra na escrita sai daqui na leitura do dia seguinte.
// Puro, fora o carregarNotasDoMes, que recebe o cliente do Supabase de quem chama (a Agenda).
// Testes: tests/notas-fora.test.mjs, tests/harness/integracoes.py e tests/harness/agenda-prova-notas.py.
// ============================================================
import { competenciaDaReceita, diaBr } from './receita-prova.js';

export const COLS_MES_NOTAS = 'cliente_id, competencia, notas, lancadas, a_importar, fora, lido_em';
export const COLS_NOTA_FORA = 'cliente_id, chave, competencia, emissao, venda';
/** Quantos meses o perfil da empresa mostra. */
export const MESES_DAS_NOTAS = 6;
/** Por quanto tempo a leitura serve sem ler de novo: a Agenda relê as tarefas a cada mudança, e o Domínio chega uma vez por dia. */
export const VALE_POR = 3 * 60 * 1000;

const n0 = v => { const n = Number(v); return Number.isFinite(n) && n > 0 ? n : 0; };
const qtd = (n, um, varios) => Number(n).toLocaleString('pt-BR') + ' ' + (Number(n) === 1 ? um : varios);
const mesBr = c => (/^\d{4}-\d{2}$/.test(String(c || '')) ? c.slice(5, 7) + '/' + c.slice(0, 4) : '');
const semAcento = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().trim();
const FORMATO = /^\d{6}[0-9A-Z]{12}\d{26}$/;

/** O tipo, a série e o número, lidos da chave de acesso. */
export function dadosDaNota(chave) {
  const c = String(chave || '');
  return FORMATO.test(c) ? { tipo: c.slice(20, 22) === '65' ? 'NFC-e' : 'NF-e', serie: Number(c.slice(22, 25)), numero: Number(c.slice(25, 34)) } : null;
}
/** A que conta: a venda, e a que não dá pra saber (o XML não está na Domínio). A remessa e as outras saídas vão à parte. */
export const ehVenda = n => !!n && n.venda !== false;
const cupom = n => String((n && n.chave) || '').slice(20, 22) === '65';
/** "91 cupons", "1 nota": cupom só quando todas são NFC-e. */
export const quantas = notas => (notas.length && notas.every(cupom) ? qtd(notas.length, 'cupom', 'cupons') : qtd(notas.length, 'nota', 'notas'));

// ---------- a lista e o perfil (Integrações › Domínio) ----------
/** As de fora de cada empresa, só as que contam: Map(cliente_id → { total, texto, meses: [{ competencia, texto }] }). */
export function foraPorEmpresa(notas) {
  const m = new Map();
  for (const n of notas || []) if (n && n.cliente_id && ehVenda(n)) { if (!m.has(n.cliente_id)) m.set(n.cliente_id, []); m.get(n.cliente_id).push(n); }
  const r = new Map();
  m.forEach((lista, id) => {
    const meses = [...new Set(lista.map(n => n.competencia))].sort().reverse().map(c => ({ competencia: c, texto: quantas(lista.filter(n => n.competencia === c)) }));
    r.set(id, { total: lista.length, texto: quantas(lista) + ' fora da escrita', meses });
  });
  return r;
}
export const tituloDeFora = f => 'A Domínio baixou, e não está na escrita fiscal: ' + f.meses.map(m => m.texto + ' de ' + mesBr(m.competencia)).join(', ') + '.';

/** Os meses do perfil, do mais novo pro mais antigo, cada um com a conta e a lista das de fora. */
export function mesesDasNotas(meses, notas) {
  return (meses || []).filter(m => m && mesBr(m.competencia)).sort((a, b) => (a.competencia < b.competencia ? 1 : -1)).slice(0, MESES_DAS_NOTAS).map(m => {
    const lista = (notas || []).filter(n => n && n.competencia === m.competencia && dadosDaNota(n.chave))
      .map(n => ({ chave: n.chave, emissao: n.emissao, venda: n.venda, ...dadosDaNota(n.chave) }))
      .sort((a, b) => (a.emissao !== b.emissao ? (a.emissao < b.emissao ? -1 : 1) : a.tipo !== b.tipo ? (a.tipo < b.tipo ? -1 : 1) : a.serie - b.serie || a.numero - b.numero));
    return { competencia: m.competencia, notas: n0(m.notas), lancadas: n0(m.lancadas), aImportar: n0(m.a_importar), fora: n0(m.fora), lidoEm: m.lido_em || null, lista, vendas: lista.filter(ehVenda) };
  });
}

// ---------- a etiqueta na tarefa (a Agenda) ----------
/** A declaração do mês que a receita das notas alimenta: a de uma obrigação, com um destes nomes. */
export const ehDaReceitaDasNotas = t => !!(t && t.obrigacao_id && /^(PGDAS|EFD FISCAL|EFD CONTRIBUICOES|GIA|ICMS DEBITO PROPRIO)\b/.test(semAcento(t.titulo)));

/** As tarefas que pedem a conta, uma vez cada: abertas, com a empresa e a competência de um mês que já acabou. */
export function tarefasDasNotas(tarefas, hoje) {
  const vistas = new Set(), agora = String(hoje || '').slice(0, 7);
  return (tarefas || []).filter(t => {
    if (!ehDaReceitaDasNotas(t) || t.id == null || vistas.has(String(t.id)) || !t.cliente_id || String(t.status || '') === 'concluida') return false;
    const mes = competenciaDaReceita(t.competencia_fiscal);
    if (!mes || !agora || mes >= agora) return false;
    vistas.add(String(t.id));
    return true;
  });
}

/** O que a leitura diz do mês da empresa; nulo sem a leitura, ou sem nota nenhuma. foraDoMes: as notas de fora dela, daquele mês. */
export function provaDoMes(linha, foraDoMes = []) {
  if (!linha || !n0(linha.notas)) return null;
  const vendas = foraDoMes.filter(ehVenda);
  return { mes: linha.competencia, notas: n0(linha.notas), aImportar: n0(linha.a_importar), fora: vendas.length, quais: vendas.length ? quantas(vendas) : '', visto: linha.lido_em || null };
}
/** Tem nota que ficou pra trás: é o aviso. O mês a importar é o que há pra fazer, não um problema. */
export const temFalta = p => !!p && p.fora > 0;

export const chipDeFora = p => p.quais + ' fora da escrita';
export const textoDoChip = p => [p.fora ? chipDeFora(p) : '', p.aImportar ? 'Falta importar ' + qtd(p.aImportar, 'nota', 'notas') : ''].filter(Boolean).join(' · ')
  || qtd(p.notas, 'nota na escrita', 'notas na escrita');

export function textoDaProva(p) {
  const mes = mesBr(p.mes), um = p.fora === 1, cupons = /cup(om|ons)$/.test(p.quais), sem = (cupons ? 'ele' : 'ela') + (um ? '' : 's');
  const emitidas = qtd(p.notas, 'nota', 'notas') + ' que a empresa emitiu em ' + mes + ' e a Domínio baixou';
  if (!p.fora && !p.aImportar) return p.notas === 1 ? 'A nota que a empresa emitiu em ' + mes + ' e a Domínio baixou está na escrita fiscal.' : 'As ' + emitidas + ' estão na escrita fiscal.';
  return [p.fora ? 'A Domínio baixou ' + p.quais + ' de ' + mes + ' que não ' + (um ? 'está' : 'estão') + ' na escrita fiscal: sem ' + sem + ', a receita do mês sai menor.' : '',
    p.aImportar ? 'Das ' + emitidas + ', ' + (p.aImportar === 1 ? '1 ainda não está' : Number(p.aImportar).toLocaleString('pt-BR') + ' ainda não estão') + ' na escrita fiscal: falta a importação do mês.' : ''].filter(Boolean).join(' ');
}
/** O que a declaração já transmitida ganha quando tem nota de fora: ela saiu sem essa receita. */
export function textoNaTransmitida(p) {
  const um = p.fora === 1, cupons = /cup(om|ons)$/.test(p.quais);
  return 'A Domínio baixou ' + p.quais + ' de ' + mesBr(p.mes) + ' que não ' + (um ? 'está' : 'estão') + ' na escrita fiscal: importe e confira se a declaração muda com ' + (cupons ? 'ele' : 'ela') + (um ? '' : 's') + '.';
}
export const notaDaProva = p => 'São as NF-e e as NFC-e, comparadas pela chave' + (p.visto ? ' na leitura do Domínio de ' + diaBr(p.visto, { ano: true }) : '')
  + '. A nota de serviço e a que a Domínio não baixou não entram nesta conta' + (p.aImportar ? ', e o mês lançado em resumo, sem as chaves, segue como a importar.' : '.');
export const tituloDaProva = p => textoDaProva(p) + ' ' + notaDaProva(p);
export const linksDaProva = (p, clienteId) => [{ href: 'integracao-dominio.html?empresa=' + encodeURIComponent(clienteId), texto: (p.fora ? 'Ver as notas' : 'Ver no Domínio') + '\u00a0→' }];

/** O que o grupo de tarefas iguais diz em cima: em quantas falta nota, em quantas falta importar o mês e quantas já estão com tudo. */
export function resumoDoGrupo(provas) {
  const ps = (provas || []).filter(Boolean), n = f => ps.filter(f).length;
  const fora = n(temFalta), importar = n(p => !p.fora && p.aImportar > 0), prontas = n(p => !p.fora && !p.aImportar);
  return [fora ? { t: fora + ' com nota fora da escrita', falta: true } : null, importar ? { t: importar + ' com o mês a importar' } : null,
    prontas ? { t: prontas + ' com as notas na escrita' } : null].filter(Boolean);
}

// ---------- a leitura ----------
const lidos = new Map();   // mês → { em, ids: Set, dados: Promise<{ meses: Map, fora: Map }> }
/** Esquece o que foi lido (os testes). */
export const esquecer = () => lidos.clear();
async function lerMes(supabase, mes, ids) {
  const [m, f] = await Promise.all([
    supabase.from('dominio_catalogo_meses').select(COLS_MES_NOTAS).eq('competencia', mes).in('cliente_id', ids),
    supabase.todasLinhas(() => supabase.from('dominio_notas_fora').select(COLS_NOTA_FORA).eq('competencia', mes).in('cliente_id', ids).is('saiu_em', null).order('cliente_id').order('chave'))
  ]);
  if (m.error || f.error) throw m.error || f.error;
  const fora = new Map();
  for (const n of f.data || []) { if (!fora.has(n.cliente_id)) fora.set(n.cliente_id, []); fora.get(n.cliente_id).push(n); }
  return { meses: new Map((m.data || []).map(l => [l.cliente_id, l])), fora };
}
function doMes(supabase, mes, ids, agora) {
  const g = lidos.get(mes);
  if (g && agora - g.em < VALE_POR && ids.every(id => g.ids.has(id))) return g.dados;
  const novo = { em: agora, ids: new Set(ids), dados: lerMes(supabase, mes, ids) };
  lidos.set(mes, novo);
  novo.dados.catch(() => { if (lidos.get(mes) === novo) lidos.delete(mes); });
  return novo.dados;
}
/** Map(id da tarefa → prova). Qualquer erro = Map vazio: a tela fica como era, sem a etiqueta. */
export async function carregarNotasDoMes(supabase, tarefas, { hoje, agora = Date.now() } = {}) {
  const mapa = new Map();
  try {
    const alvo = tarefasDasNotas(tarefas, hoje), mesDe = t => competenciaDaReceita(t.competencia_fiscal), meses = [...new Set(alvo.map(mesDe))].sort().slice(-3);
    await Promise.all(meses.map(async mes => {
      const ts = alvo.filter(t => mesDe(t) === mes), d = await doMes(supabase, mes, [...new Set(ts.map(t => t.cliente_id))], agora);
      ts.forEach(t => { const p = provaDoMes(d.meses.get(t.cliente_id), d.fora.get(t.cliente_id)); if (p) mapa.set(String(t.id), p); });
    }));
    return mapa;
  } catch (e) {
    return new Map();
  }
}
