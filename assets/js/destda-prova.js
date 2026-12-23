// ============================================================
// MACEDO & REIS — A conferência da SEDIF/DeSTDA, na tarefa (23/12/2026)
//
// Todo mês, a SEDIF/DeSTDA de umas 35 empresas, uma tarefa de cada: em umas doze há DIFAL a recolher, em uma ou duas o ICMS-ST da
// ração, e nas outras, nada. Quem sabe é a tela Conferência SEDIF/DeSTDA, pelas notas de entrada do mês; na Agenda, as 35 linhas
// eram iguais. Agora cada tarefa aberta diz o que a conferência diz da empresa: "DIFAL R$ 1.234,56", "ICMS-ST R$ 143,25", "Nada a
// recolher" ou o que falta pra conta fechar (a nota a importar, o item a conferir), com o caminho pra tela, já no mês e na empresa.
// E a do mês sem nenhuma compra de fora do RS (umas treze por mês): o RS dispensa a declaração (semOperacao de destda.js), e o
// grupo tem o botão de concluir só essas, com o porquê no histórico.
//
// A conta não é daqui: a leitura é a de destda-leitura.js e as regras são as de destda.js, as mesmas da tela. Só mostra: quem
// declara, recolhe e conclui é a pessoa. O mês que ainda não acabou fica sem a etiqueta (a conta mudaria todo dia).
// Puro, fora o carregarProvasDestda, que recebe o cliente do Supabase de quem chama (a Agenda).
// Testes: tests/destda-prova.test.mjs e tests/harness/agenda-prova-destda.py.
// ============================================================
import { competenciaDaReceita, diaBr } from './receita-prova.js';
import { BASE_DA_DISPENSA, rotuloDoMes, semAcento } from './destda.js';
import { COLS_REGRA, lerCodigosDominio, lerMes, linhasDaConferencia } from './destda-leitura.js';

const brl = v => 'R$ ' + (Number(v) || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const plural = (n, um, varios) => n + ' ' + (n === 1 ? um : varios);
const mesDe = t => competenciaDaReceita(t && t.competencia_fiscal);

/** Quantos meses são lidos de uma vez (os mais novos: a tarefa de um mês antigo que ficou aberta não puxa um ano de notas). */
export const MESES = 2;
/** Por quanto tempo a conta de um mês serve sem ler de novo: a Agenda relê as tarefas a cada mudança. */
export const VALE_POR = 3 * 60 * 1000;

/** A tarefa da SEDIF/DeSTDA, a de uma obrigação, com esse nome; e a da guia do mesmo mês, a "ICMS - ANTECIPAÇÃO/SUBSTITUIÇÃO TRIBUTÁRIA" do
 *  Simples, que vence no segundo mês seguinte: o que ela recolhe é o que a conferência diz. */
export const ehDaGuia = t => !!(t && t.obrigacao_id && /^ICMS\b.*\b(ANTECIPACAO|SUBSTITUICAO TRIBUTARIA)\b/i.test(semAcento(t.titulo)));
export const ehDaDestda = t => !!(t && t.obrigacao_id && /\bDESTDA\b/i.test(semAcento(t.titulo))) || ehDaGuia(t);

/** As tarefas que pedem a conta, uma vez cada: abertas, com a empresa e a competência de um mês que já acabou. */
export function tarefasDaDestda(tarefas, hoje) {
  const vistas = new Set(), agora = String(hoje || '').slice(0, 7);
  return (tarefas || []).filter(t => {
    if (!ehDaDestda(t) || t.id == null || vistas.has(String(t.id)) || !t.cliente_id || String(t.status || '') === 'concluida') return false;
    const mes = mesDe(t);
    if (!mes || !agora || mes >= agora) return false;
    vistas.add(String(t.id));
    return true;
  });
}

/** O que a conferência diz da empresa, da linha de linhasDaConferencia. visto: quando a Domínio foi lida pela última vez. */
export function provaDaLinha(l, { mes, visto = null } = {}) {
  const d = l.conf.totais.diferencial, s = l.conf.totais.st, x = l.conf.totais.doSimples || { difal: 0, notas: 0 };
  return { mes, visto, situacao: l.situacao, difal: d.difal, notasDifal: d.notas, st: s.recolher, notasSt: s.notas, retido: s.retido, doSimples: x.difal, notasDoSimples: x.notas,
    conferir: s.conferir + s.semBase, deNovo: l.conf.semAliquota.length, faltam: l.faltam.length, semCompra: !!l.semCompra, marcada: !!l.marca, semOperacao: !!l.semOperacao };
}
/** A declaração do mês que o RS dispensa. A tarefa da guia não: ela só não tem o que recolher. */
export const dispensada = p => !!p && !!p.semOperacao && !p.guia;

// ---------- os textos ----------
const aImportar = p => p.faltam + p.deNovo;
/** Falta alguma coisa pra conta fechar: a nota que não está na base, a que veio sem a alíquota, o item a conferir ou a importada de fornecedor do Simples. */
export const temFalta = p => p.situacao === 'sem_notas' || aImportar(p) > 0 || p.conferir > 0 || p.doSimples > 0;
const semValor = p => !(p.difal > 0) && !(p.st > 0);

export function textoDoChip(p) {
  const falta = [aImportar(p) ? plural(aImportar(p), 'nota a importar', 'notas a importar') : '', p.conferir ? plural(p.conferir, 'item a conferir', 'itens a conferir') : ''].filter(Boolean);
  if (p.situacao === 'sem_notas') return falta.join(' · ') || 'Sem as notas de entrada do mês';
  if (dispensada(p)) return 'Dispensada: sem compra de fora';
  return [p.difal > 0 ? 'DIFAL ' + brl(p.difal) : '', p.st > 0 ? 'ICMS-ST ' + brl(p.st) : '',
    p.doSimples > 0 ? (p.difal > 0 ? 'mais ' + brl(p.doSimples) : 'DIFAL de ' + brl(p.doSimples)) + ' a conferir' : '', ...falta].filter(Boolean).join(' · ') || 'Nada a recolher';
}

export function textoDaProva(p) {
  const mes = rotuloDoMes(p.mes), n = aImportar(p);
  if (p.situacao === 'sem_notas') return p.faltam
    ? 'A Domínio tem ' + plural(p.faltam, 'nota', 'notas') + ' de fora do RS de ' + mes + ' que não ' + (p.faltam === 1 ? 'está' : 'estão') + ' no sistema: sem ' + (p.faltam === 1 ? 'ela' : 'elas') + ', a conferência não diz nada da empresa.'
    : 'Nenhuma nota de entrada de ' + mes + ' no sistema: sem elas, a conferência não diz nada da empresa.';
  if (dispensada(p)) return (p.semCompra ? 'Pela Domínio, a empresa não comprou mercadoria em ' + mes : p.marcada ? 'A empresa está marcada sem notas de entrada em ' + mes
    : 'Nenhuma nota de entrada de fora do RS em ' + mes) + ': no mês sem operação que a DeSTDA declara, o RS dispensa a declaração (' + BASE_DA_DISPENSA + ').';
  const valores = [p.difal > 0 ? 'DIFAL de ' + brl(p.difal) + ' (' + plural(p.notasDifal, 'nota', 'notas') + ' de fora do RS a 4%)' : '',
    p.st > 0 ? 'ICMS-ST de ' + brl(p.st) + ' (' + plural(p.notasSt, 'nota', 'notas') + ')' : ''].filter(Boolean);
  const nada = 'nada a recolher' + (p.semCompra ? ': pela Domínio, a empresa não comprou mercadoria no mês' : p.marcada ? ': a empresa está marcada sem notas de entrada no mês'
    : p.retido > 0 ? ': o ICMS-ST já veio retido na nota' : temFalta(p) ? ' até aqui' : ': nenhuma nota de fora do RS a 4% nem com ICMS-ST na entrada') + '.';
  return 'Na conferência de ' + mes + ', ' + (valores.length ? valores.join(' e ') + '.' : nada)
    + (p.doSimples > 0 ? (p.difal > 0 ? ' Mais ' + brl(p.doSimples) + ' de DIFAL a conferir: ' : ' DIFAL de ' + brl(p.doSimples) + ' a conferir: ')
      + plural(p.notasDoSimples, 'nota', 'notas') + ' de fornecedor do Simples com mercadoria importada, sem o ICMS destacado.' : '')
    + (p.conferir ? ' ' + plural(p.conferir, 'item ficou', 'itens ficaram') + ' fora da conta, a conferir.' : '')
    + (n ? ' Falta importar ' + plural(n, 'nota', 'notas') + ' de fora do RS: sem ' + (n === 1 ? 'ela' : 'elas') + ', a conta fica incompleta.' : '');
}

const deOnde = p => 'É a conta da Conferência SEDIF/DeSTDA, pelas notas de entrada que estão no sistema'
  + (p.visto ? ' e pela lista da Domínio de ' + diaBr(p.visto, { ano: true }) : '') + ': confira nela antes de ' + (p.guia ? 'emitir a guia.' : dispensada(p) ? 'concluir.' : 'declarar.');
/** A nota do editor: de onde vem a conta e, desde a apuração de 11/2026, a que vale no lugar da DeSTDA (Decreto 59.045/2026; IN RE 91/2026). */
export const PRIMEIRA_ASN = '2026-11';
export const notaDaProva = p => deOnde(p) + (p.mes >= PRIMEIRA_ASN && !p.guia && !dispensada(p)
  ? ' Desde a de 11/2026, a apuração assistida do Simples (ASN), no e-CAC da Receita Estadual, transmitida até o dia 28, vale no lugar da DeSTDA do mês.' : '');
export const tituloDaProva = p => textoDaProva(p) + ' ' + deOnde(p);

/** O caminho: a tela da conferência, já no mês e na empresa. */
export const linksDaProva = (p, clienteId) => [{ href: 'fiscal-destda.html?mes=' + p.mes + '&empresa=' + encodeURIComponent(clienteId), texto: 'Abrir na conferência\u00a0→' }];

/** O que o grupo de tarefas iguais diz em cima: quantas com DIFAL, com ICMS-ST e sem nada, e quantas esperam alguma coisa (falta). As dispensadas têm o
 *  chip delas (grupoDasDispensadas), com o botão de concluir só essas. */
export function resumoDoGrupo(provas) {
  const ps = (provas || []).filter(Boolean), n = f => ps.filter(f).length;
  const difal = n(p => p.difal > 0), st = n(p => p.st > 0), nada = n(p => semValor(p) && !temFalta(p) && !dispensada(p)), falta = n(temFalta);
  return [difal ? { t: difal + ' com DIFAL' } : null, st ? { t: st + ' com ICMS-ST' } : null, nada ? { t: nada + ' sem nada a recolher' } : null,
    falta ? { t: falta + ' a importar ou conferir', falta: true } : null].filter(Boolean);
}

/** As dispensadas do grupo: o texto do chip e do botão, e o que vai pro histórico de cada uma. */
export const grupoDasDispensadas = n => n + (n === 1 ? ' dispensada, sem compra de fora do RS' : ' dispensadas, sem compra de fora do RS');
export const obsDasDispensadas = (provas = []) => {
  const p = (provas || []).find(dispensada);
  return 'Dispensada: sem compra de fora do RS' + (p ? ' em ' + rotuloDoMes(p.mes) : ' no mês') + ' (' + BASE_DA_DISPENSA + ').';
};

// ---------- a leitura ----------
async function lerProvas(supabase, mes, ids) {
  const [cs, rs, codigos] = await Promise.all([
    supabase.from('clientes').select('id, documento').in('id', ids),
    supabase.from('destda_regras_st').select(COLS_REGRA).order('nome'),
    lerCodigosDominio(supabase, ids)
  ]);
  if (cs.error || rs.error) throw cs.error || rs.error;
  const r = await lerMes(supabase, { comp: mes, ids, codigos, soConta: true });
  if (!r || r.erro) throw new Error('sem a leitura do mês');
  return new Map(linhasDaConferencia(cs.data || [], r.mes, rs.data || []).map(l => [l.e.id, provaDaLinha(l, { mes, visto: r.mes.dominio.visto })]));
}

const lidos = new Map();   // mês → { em, ids: Set, provas: Promise<Map(cliente_id → prova)> }
/** Esquece o que foi lido (os testes). */
export const esquecer = () => lidos.clear();
function provasDoMes(supabase, mes, ids, agora) {
  const g = lidos.get(mes);
  if (g && agora - g.em < VALE_POR && ids.every(id => g.ids.has(id))) return g.provas;
  const novo = { em: agora, ids: new Set(ids), provas: lerProvas(supabase, mes, ids) };
  lidos.set(mes, novo);
  novo.provas.catch(() => { if (lidos.get(mes) === novo) lidos.delete(mes); });
  return novo.provas;
}

/** Map(id da tarefa → prova). Qualquer erro = Map vazio: a tela fica como era, sem a etiqueta. */
export async function carregarProvasDestda(supabase, tarefas, { hoje, agora = Date.now() } = {}) {
  const mapa = new Map();
  try {
    const alvo = tarefasDaDestda(tarefas, hoje), meses = [...new Set(alvo.map(mesDe))].sort().slice(-MESES);
    await Promise.all(meses.map(async mes => {
      const ts = alvo.filter(t => mesDe(t) === mes), provas = await provasDoMes(supabase, mes, [...new Set(ts.map(t => t.cliente_id))], agora);
      ts.forEach(t => { const p = provas.get(t.cliente_id); if (p) mapa.set(String(t.id), ehDaGuia(t) ? { ...p, guia: true } : p); });
    }));
    return mapa;
  } catch (e) {
    return new Map();
  }
}
