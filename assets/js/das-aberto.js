// =====================================================================
// MACEDO & REIS — O DAS em aberto de cada empresa (22/12/2026)
// A regra é uma só e fica no banco, na função das_em_aberto: o vigia, as Regularizações, as Integrações, o Panorama, a ficha
// da empresa e o assistente leem dela. Quem diz o mês em aberto é o relatório de situação fiscal, com o valor (a multa e os
// juros até o dia dele). O PGDAS sozinho engana dos dois lados: o mês "sem pagar" pode estar num parcelamento ou na PGFN, e o
// "pago" pode ter sido pago só em parte (a declaração retificada depois do pagamento). Depois do relatório, ou sem ele, vale
// o PGDAS, descontadas as guias pagas.
// Aqui fica só como ler e como dizer. Puro, menos o carregarDas; não importa nenhuma tela. Testes: tests/das-aberto.test.mjs.
// =====================================================================
import { diaUtil, somaDias } from './rescisao-datas.js';

const RE_MES = /^\d{4}-(0[1-9]|1[0-2])$/;
const dia10 = v => (/^\d{4}-\d{2}-\d{2}/.test(String(v || '')) ? String(v).slice(0, 10) : null);
const reais = v => 'R$ ' + Number(v || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const emLista = xs => (xs.length <= 1 ? (xs[0] || '') : xs.slice(0, -1).join(', ') + ' e ' + xs[xs.length - 1]);
const mesesDe = v => (Array.isArray(v) ? v : []).map(String).filter(c => RE_MES.test(c)).sort();
const dataBR = iso => (dia10(iso) ? dia10(iso).split('-').reverse().join('/') : '');

/** Os meses 'AAAA-MM' como a equipe escreve nas linhas dos casos: "04 a 12/2025; 01 a 06 e 10/2026". */
export function mesesPorAno(meses) {
  const anos = new Map();
  for (const c of [...new Set(meses || [])].filter(c => RE_MES.test(String(c))).sort()) {
    const a = c.slice(0, 4); if (!anos.has(a)) anos.set(a, []);
    anos.get(a).push(+c.slice(5, 7));
  }
  const dois = n => String(n).padStart(2, '0');
  return [...anos].map(([ano, ms]) => {
    const partes = [];
    for (let i = 0; i < ms.length;) {
      let j = i; while (j + 1 < ms.length && ms[j + 1] === ms[j] + 1) j++;
      if (j - i >= 2) partes.push(dois(ms[i]) + ' a ' + dois(ms[j]));
      else for (let k = i; k <= j; k++) partes.push(dois(ms[k]));
      i = j + 1;
    }
    return emLista(partes) + '/' + ano;
  }).join('; ');
}

/** Uma linha da função do banco: { em: o dia do relatório (null sem ele), abertos: [{ c, v, venc, parte }], valor, fora,
 *  esperando, pagosDepois }. `v` é null no mês que venceu depois do relatório: a Receita ainda não disse o valor.
 *  `fora`: o PGDAS mostra sem pagar e o relatório não traz. `esperando`: venceu há pouco, e as guias ainda não foram lidas.
 *  `pagosDepois`: estava em aberto no relatório e foi pago depois dele. */
export function lerDas(l) {
  if (!l) return null;
  const abertos = (Array.isArray(l.abertos) ? l.abertos : []).filter(a => a && RE_MES.test(String(a.c)))
    .map(a => ({ c: String(a.c), v: a.v == null ? null : Number(a.v), venc: dia10(a.venc), parte: a.parte === true })).sort((a, b) => a.c.localeCompare(b.c));
  return { em: dia10(l.relatorio_em), abertos, valor: Math.round(abertos.reduce((s, a) => s + Math.round((a.v || 0) * 100), 0)) / 100,
    fora: mesesDe(l.fora), esperando: mesesDe(l.esperando), pagosDepois: mesesDe(l.pagos_depois) };
}
/** Os meses em aberto, em ordem. */
export const mesesAbertos = das => (das ? das.abertos.map(a => a.c) : []);

/** O DAS de cada empresa: Map(id → o de lerDas), de todas ou só de uma. A que não está no Map não tem nada a dizer (o
 *  SEM_DAS). A leitura que falha rejeita (nunca vira "nada em aberto"). */
export async function carregarDas(supabase, clienteId = null) {
  const { data, error } = await supabase.rpc('das_em_aberto', { p_cliente: clienteId || null });
  if (error) throw error;
  return new Map((Array.isArray(data) ? data : []).filter(l => l && l.cliente_id).map(l => [l.cliente_id, lerDas(l)]));
}
/** A empresa que foi lida e não tem nada a dizer: nem em aberto, nem fora do relatório, nem esperando. */
export const SEM_DAS = lerDas({});
/** O DAS de uma empresa só. */
export const carregarDasDe = async (supabase, clienteId) => (await carregarDas(supabase, clienteId)).get(clienteId) || SEM_DAS;

/** "DAS em aberto: 04 e 07 a 09/2026, R$ 1.234,56" ou "DAS pago em parte: 01 a 12/2025, faltam R$ 1.234,56"; '' sem nada. */
export function resumoDoDas(das) {
  if (!das || !das.abertos.length) return '';
  const partes = das.abertos.filter(a => a.parte).length, tudoEmParte = partes === das.abertos.length, semValor = das.abertos.filter(a => a.v == null).map(a => a.c);
  return (tudoEmParte ? 'DAS pago em parte: ' : 'DAS em aberto: ') + mesesPorAno(mesesAbertos(das))
    + (das.valor > 0 ? (tudoEmParte ? ', faltam ' : ', ') + reais(das.valor) + (semValor.length ? ' sem contar ' + mesesPorAno(semValor) + ', que venceu depois do relatório' : '') : '')
    + (partes && !tudoEmParte ? (partes === 1 ? '; um deles foi pago em parte' : '; ' + partes + ' deles foram pagos em parte') : '');
}

// o vencimento do DAS do mês: o dia 20 do mês seguinte ou, sem expediente, o primeiro dia útil depois
function vencimento(c) {
  const a = +c.slice(0, 4), m = +c.slice(5, 7);
  let d = (m === 12 ? a + 1 : a) + '-' + String(m === 12 ? 1 : m + 1).padStart(2, '0') + '-20';
  while (!diaUtil(d)) d = somaDias(d, 1);
  return d;
}

/**
 * O DAS de um mês, pra linha dele nas telas: { estado, texto, devendo, dica }, ou null quando não há o que dizer. `das`: o de
 * lerDas (o SEM_DAS quando a empresa não tem nada a dizer); null = a leitura falhou, e fica só o que o PGDAS mostra.
 * `dasPago`: o que o PGDAS mostrava na consulta.
 */
export function dasDoMes(das, competencia, dasPago, hoje) {
  const c = String(competencia || ''), diz = (estado, texto, devendo = false, dica = '') => ({ estado, texto, devendo, dica });
  if (!RE_MES.test(c)) return null;
  const dia = das && das.em ? ' de ' + dataBR(das.em) : '', a = das ? das.abertos.find(x => x.c === c) : null;
  if (a && a.v != null) {
    const dica = 'Pelo relatório de situação fiscal' + dia + ', com a multa e os juros até esse dia';
    return a.parte ? diz('parte', 'pago em parte, faltam ' + reais(a.v), true, dica + '. Uma parte já foi paga: veja se a declaração foi retificada depois do pagamento') : diz('aberto', 'em aberto: ' + reais(a.v), true, dica);
  }
  if (a) return diz('depois', 'sem pagar na consulta', true, das.em ? 'Venceu depois do relatório de situação fiscal' + dia + ': o valor ainda não está nele' : 'A situação fiscal da empresa ainda não foi lida: o valor não aparece aqui');
  if (das && das.fora.includes(c)) return diz('fora', 'fora do relatório: parcelado, na PGFN ou já pago', false, 'A consulta do PGDAS mostra este mês sem pagar, e o relatório de situação fiscal' + dia + ' não traz ele em aberto');
  if (das && das.esperando.includes(c)) return diz('espera', 'sem pagar na consulta, venceu há pouco', false, 'O pagamento feito perto da consulta ainda aparece sem pagar: as guias pagas são lidas no dia 25');
  if (das && das.pagosDepois.includes(c)) return diz('pago_depois', 'pago depois do relatório', false, 'Estava em aberto no relatório de situação fiscal' + dia);
  if (dasPago === true) return diz('pago', 'pago');
  if (dasPago !== false) return null;
  if (!das) return diz('nao_pago', 'sem pagar na consulta', true);
  // o PGDAS mostrava sem pagar e a regra não acusa: ainda não venceu, ou a guia foi paga depois da consulta
  const v = vencimento(c);
  return v >= String(hoje || '') ? diz('a_vencer', 'vence em ' + dataBR(v)) : diz('pago_consulta', 'pago depois da consulta', false, 'A guia paga deste mês foi lida depois da consulta do PGDAS');
}
