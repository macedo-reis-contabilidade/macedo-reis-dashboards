// ============================================================
// MACEDO & REIS — As compras do ano contra o faturamento, no Simples (22/12/2026, nas melhorias que o Samuel pediu:
// "coisas mais úteis da tua parte"). Só leitura do que a ponte do Domínio já traz (dominio_mensal), sem DDL.
//  • A lei: a LC 123/2006, art. 29, X, manda excluir do Simples a empresa que, no ano-calendário, compra em mercadoria
//    pra revender ou industrializar mais de 80% do que entrou de recursos no mesmo período — fora o aumento de estoque,
//    provado, e o ano em que ela começou. A exclusão vale desde o mês em que passou e fecha a volta por três anos (§ 1º).
//  • Quem olha: a Receita Estadual do RS cruza as NF-e de compra com o faturamento do PGDAS do ano que fechou (em 2025 e
//    em setembro de 2026 abriu prazo pra regularizar antes do termo de exclusão).
//  • A conta: mês a mês, de janeiro até o último mês fechado, as compras pra revender ou industrializar (as do CFOP, que
//    a ponte separa do uso e consumo e do ativo; a devolução ao fornecedor não é descontada) contra o faturamento (a
//    apuração do Simples, que traz as filiais, ou a receita bruta das notas, a maior das duas). O empréstimo e o dinheiro
//    que o sócio põe na empresa também são entrada de recursos, e o Domínio não diz: por isso é aviso, não sentença.
// Usam: Integrações › Domínio (integracoes.js) e a faixa do alto da ficha da empresa (ficha-relance.js).
// Puro. Testes: tests/compras-do-ano.test.mjs.
// ============================================================
import { mesAntes } from './dominio-ficha.js';

/** O limite da lei: as compras de até 80% do que entrou de recursos no ano. */
export const LIMITE_DAS_COMPRAS = 80;
/** Menos que isso comprado no ano não vira aviso (a empresa quase parada). */
export const MINIMO_DAS_COMPRAS = 5000;
/** O que a conta lê de cada mês do Domínio. */
export const CAMPOS_DAS_COMPRAS = ['receita_bruta', 'receita_simples', 'compras'];

const num = v => (v == null || v === '' || Number.isNaN(+v) ? null : +v);
const centavos = v => Math.round(v * 100);

/** O ano da conta e o mês até onde ela vai: o do último mês fechado (depois do dia 20, o mês passado; até o dia 20, o de
 *  dois meses atrás) e, até ele ter três meses fechados, o ano que acabou, inteiro — é ele que o Estado cruza. */
export function anoDasCompras(hoje) {
  const d = String(hoje || '').slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return null;
  const fechado = mesAntes(d, +d.slice(8, 10) > 20 ? 1 : 2);
  if (+fechado.slice(5, 7) >= 3) return { ano: fechado.slice(0, 4), ate: fechado };
  const ano = String(+fechado.slice(0, 4) - 1);
  return { ano, ate: ano + '-12' };
}

// as linhas do Domínio por mês: a mesma empresa em dois códigos de lá, o maior de cada número (a regra das outras telas)
function porMes(linhas) {
  const m = new Map();
  for (const l of linhas || []) {
    const c = String((l && l.competencia) || '');
    if (!/^\d{4}-\d{2}$/.test(c)) continue;
    const d = m.get(c) || { competencia: c };
    for (const k of CAMPOS_DAS_COMPRAS) { const v = num(l[k]); if (v != null && (d[k] == null || v > d[k])) d[k] = v; }
    m.set(c, d);
  }
  return [...m.values()].sort((a, b) => a.competencia.localeCompare(b.competencia));
}

/**
 * As compras do ano contra o faturamento: { ano, de, ate, receita, compras, pct, acima, passou } ou null, quando a regra
 * não vale (fora do Simples, no ano em que a empresa abriu) ou o Domínio não disse os números.
 * linhas: as de dominio_mensal da empresa; o mês sem a compra ou sem o faturamento fica fora da conta.
 * pct: null quando não houve faturamento nenhum. passou: quanto as compras passam dos 80%.
 */
export function comprasDoAno({ linhas, regime, abertura, hoje }) {
  const q = anoDasCompras(hoje);
  if (!q || regime !== 'Simples Nacional') return null;
  const abriu = String(abertura || '').slice(0, 4);
  if (/^\d{4}$/.test(abriu) && abriu >= q.ano) return null;
  let receita = 0, compras = 0, de = null, ate = null;
  for (const m of porMes(linhas)) {
    const c = m.competencia;
    if (c.slice(0, 4) !== q.ano || c > q.ate) continue;
    const cp = m.compras, rs = m.receita_simples, rb = m.receita_bruta;
    if (cp == null || (rs == null && rb == null)) continue;
    const r = Math.max(rs || 0, rb || 0);
    if (!de && !(cp > 0 || r > 0)) continue;   // os meses de antes de ela vir pra cá: o Domínio daqui não tem nada
    receita += centavos(r); compras += centavos(cp);
    if (!de) de = c;
    ate = c;
  }
  if (!de) return null;
  const teto = receita * LIMITE_DAS_COMPRAS / 100;
  const acima = compras >= centavos(MINIMO_DAS_COMPRAS) && compras > teto;
  return { ano: q.ano, de, ate, receita: receita / 100, compras: compras / 100, pct: receita > 0 ? compras / receita * 100 : null,
    acima, passou: acima ? Math.round(compras - teto) / 100 : 0 };
}

/** A proporção em palavras: "188% do faturamento", "80,4% do faturamento", "25 vezes o faturamento"; sem faturamento
 *  nenhum, "mercadoria sem faturamento". */
export function proporcaoDasCompras(c) {
  if (!c) return '';
  if (c.pct == null) return 'mercadoria sem faturamento';
  if (c.pct >= 1000) return Math.floor(c.pct / 100).toLocaleString('pt-BR') + ' vezes o faturamento';
  const inteiro = Math.round(c.pct);
  // perto do limite, com uma casa: "80%" num aviso de quem passou dos 80% confunde
  return (Math.abs(c.pct - LIMITE_DAS_COMPRAS) < 1 ? c.pct.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) : String(inteiro)) + '% do faturamento';
}
/** O texto curto do aviso (a etiqueta da lista e a da ficha): "Compras a 188% do faturamento em 2026". */
export function textoDasCompras(c) {
  if (!c) return '';
  const p = proporcaoDasCompras(c);
  return (c.pct == null ? 'Compras de ' + p : c.pct >= 1000 ? 'Compras de ' + p : 'Compras a ' + p) + ' em ' + c.ano;
}
