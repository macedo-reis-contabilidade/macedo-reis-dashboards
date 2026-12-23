// A conferência das NFS-e com o que o sistema já lê de outro lugar (23/12/2026, o revisor do ISS e da NFS-e, um dos
// especialistas que o Samuel pediu: "em cada tarefa que precisa, um revisor especialista"; conta antes de IA, dois números
// lado a lado e a regra). As regras, puras (tests/nfse-conferencia.test.mjs); quem lê o banco e desenha é a tela das
// NFS-e, assets/js/nfse-tela.js.
//
// 1. As PRESTADAS contra o Domínio: a soma das notas da competência e a receita de serviços do mês lá (`receita_servicos`,
//    pela ponte). De janeiro a novembro de 2026, 265 dos 281 meses de empresa bateram no centavo; o que não bate é nota que
//    falta emitir (o Domínio tem a receita e o Ambiente Nacional não tem a nota) ou nota que falta escriturar. O mês só é
//    conferido depois do prazo do PGDAS dele (antes, a escrita ainda está entrando) e a partir da entrada na carteira.
//
// 2. As TOMADAS com imposto federal retido: quem contrata retém e recolhe em nome dele. O INSS, até o dia 20 do mês
//    seguinte ao da emissão da nota (Lei 8.212/1991, art. 31); o IR e o PIS, a Cofins e a CSLL, até o último dia útil do
//    segundo decêndio do mês seguinte (Lei 11.196/2005, art. 70; Lei 10.833/2003, art. 35) — nos três, o dia 20 ou o dia
//    útil antes. Quem é do Simples não retém o PIS, a Cofins e a CSLL (Lei 10.833/2003, art. 30, § 2º), mas retém o INSS e
//    o IR, e informa os dois na EFD-Reinf (IN RFB 2.043/2021, art. 3º, sem dispensa pro Simples). A tela põe lado a lado o
//    que a nota diz que reteve, o pagamento que a Receita mostra (`receita_pagamentos`, pelo código e pelo período) e se a
//    empresa tem a EFD-Reinf em Obrigações fiscais. A nota diz o que o prestador escreveu nela: a tela manda conferir.

import { prazoLegal } from './prazo-legal.js';
import { conta, brl, mesPorExtenso, mesVizinho, mesValido } from './nfse-tomadas.js';

const RX_DIA = /^\d{4}-\d{2}-\d{2}$/;
const centavos = v => Math.round((Number(v) || 0) * 100);
const temNumero = v => v != null && v !== '' && isFinite(Number(v));
const diaTxt = s => RX_DIA.test(String(s || '')) ? `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}` : '';
const diaCurto = s => diaTxt(s).slice(0, 5);
const mesCurto = m => m.slice(5, 7) + '/' + m.slice(0, 4);

/** A competência em que a leitura do Ambiente Nacional começa: antes dela, a tela não tem todas as notas. */
export const DESDE = '2026-01';

/** O dia da lei de uma obrigação do mês 'AAAA-MM' (as contas são as de prazo-legal.js, conferidas com a agenda da Receita). */
const diaDaLei = (nome, mes) => { const r = prazoLegal({ titulo: nome, competencia_fiscal: mes.slice(5, 7) + '/' + mes.slice(0, 4) }); return r ? r.data : null; };
export const prazoDoPgdas = mes => diaDaLei('PGDAS', mes);
export const prazoDaRetencao = mes => diaDaLei('RETENÇÕES FEDERAIS', mes);
export const prazoDaReinf = mes => diaDaLei('EFD REINF', mes);

// ---------------------------------------------------------------- 1. as prestadas contra o Domínio

/** A diferença que não conta: até R$ 1,00 (o arredondamento). */
export const TOLERANCIA = 1;

/** O mês no Domínio, por empresa: Map(cliente_id → { servicos, receita }). Dois códigos com o mesmo cadastro: o maior de
 *  cada número (a regra da casa). O que o Domínio não disse fica nulo. */
export function servicosNoDominio(linhas) {
  const m = new Map();
  for (const l of linhas || []) {
    if (!l || !l.cliente_id) continue;
    const a = m.get(l.cliente_id) || { servicos: null, receita: null };
    const maior = (x, y) => (!temNumero(y) ? x : x == null ? Number(y) : Math.max(x, Number(y)));
    a.servicos = maior(a.servicos, l.receita_servicos);
    a.receita = maior(maior(a.receita, l.receita_bruta), l.receita_simples);
    m.set(l.cliente_id, a);
  }
  return m;
}

/** As notas prestadas de uma empresa na competência contra a receita de serviços do mês no Domínio.
 *  → null (nada a comparar) ou { chave, dif, texto }:
 *    'igual' · 'aberto' (o mês ainda está em fechamento) · 'sem_nota' (o Domínio tem serviço e não há nenhuma nota)
 *    · 'falta_nota' (o Domínio tem mais) · 'falta_dominio' (as notas têm mais).
 *  notas e valor: os que contam (sem a cancelada); lida: o Ambiente Nacional da empresa foi lido; entrada: o dia em que
 *  ela entrou na carteira (o mês de antes é do escritório anterior). */
export function contraODominio({ notas = 0, valor = 0, lida = false, dominio = null, comp, hoje, entrada = null } = {}) {
  if (!lida || !dominio || dominio.servicos == null || !mesValido(comp) || comp < DESDE) return null;
  if (RX_DIA.test(String(entrada || '')) && comp < String(entrada).slice(0, 7)) return null;
  if (!notas && dominio.servicos <= 0) return null;
  const dif = (centavos(dominio.servicos) - centavos(valor)) / 100;   // acima de zero: o Domínio tem mais
  const mes = mesPorExtenso(comp);
  if (Math.abs(dif) <= TOLERANCIA) return { chave: 'igual', dif: 0, texto: `bate com o Domínio: ${brl(dominio.servicos)} de serviços em ${mes}` };
  const prazo = prazoDoPgdas(comp);
  if (!prazo || String(hoje) <= prazo) {
    return { chave: 'aberto', dif, texto: `No Domínio, até agora, ${brl(dominio.servicos)} de serviços em ${mes}: o mês fecha com o PGDAS, até ${diaTxt(prazo)}.` };
  }
  if (dif > 0) {
    if (!notas) return { chave: 'sem_nota', dif, texto: `O Domínio tem ${brl(dominio.servicos)} de serviços em ${mes} e não há nota da competência no Ambiente Nacional.` };
    return { chave: 'falta_nota', dif, texto: `O Domínio tem ${brl(dif)} de serviços a mais que as notas de ${mes}: a que falta pode estar com a competência de outro mês.` };
  }
  // o serviço que entrou no Domínio como venda: a receita do mês inteira cobre as notas
  const comoVenda = dominio.receita != null && centavos(dominio.receita) >= centavos(valor) - 100;
  return { chave: 'falta_dominio', dif, texto: `As notas de ${mes} somam ${brl(-dif)} a mais que os serviços no Domínio (lá, ${brl(dominio.servicos)}).`
    + (comoVenda ? ` A receita do mês lá, ${brl(dominio.receita)}, cobre as notas: o serviço pode ter entrado como venda.` : '') };
}

/** O que pede conferência (o foco "Diferente do Domínio"). */
export const difereDoDominio = d => !!d && ['sem_nota', 'falta_nota', 'falta_dominio'].includes(d.chave);

// ---------------------------------------------------------------- 2. as retenções das tomadas

/** Os impostos que o tomador recolhe, com os códigos de receita do pagamento na Receita (o começo, sem a extensão). */
export const TRIBUTOS = {
  inss: { nome: 'INSS', campo: 'ret_inss', codigos: ['1162'] },
  irrf: { nome: 'IR', campo: 'ret_irrf', codigos: ['1708', '8045', '5944', '3280'] },
  pcc: { nome: 'PIS, Cofins e CSLL', campo: 'ret_pcc', codigos: ['5952', '5960', '5979', '5987'] }
};
const ORDEM = ['inss', 'irrf', 'pcc'];

/** A guia de menos de R$ 10,00 não se recolhe sozinha: soma com a do mês seguinte (Lei 9.430/1996, art. 68, § 1º). */
export const MINIMO = 10;

/** Quem é do Simples não retém o PIS, a Cofins e a CSLL. */
export const doSimples = regime => /simples|mei/i.test(String(regime || ''));

/** O primeiro mês que a conferência das retenções olha pra competência da tela: 11 meses antes, nunca antes de DESDE. */
export function inicioDasRetencoes(comp) { const m = mesVizinho(comp, -11); return m < DESDE ? DESDE : m; }

/** O que uma empresa reteve e tem de recolher, por imposto e mês da emissão da nota (a cancelada, fora):
 *  [{ tributo, mes, valor, notas, vence }], do mais antigo pro mais novo. */
export function impostosRetidos(notas) {
  const m = new Map();
  for (const d of notas || []) {
    if (!conta(d) || !RX_DIA.test(String(d.data_emissao || ''))) continue;
    const mes = d.data_emissao.slice(0, 7);
    for (const t of ORDEM) {
      const v = centavos(d[TRIBUTOS[t].campo]);
      if (v <= 0) continue;
      const k = mes + '|' + t;
      if (!m.has(k)) m.set(k, { tributo: t, mes, c: 0, notas: 0 });
      const x = m.get(k); x.c += v; x.notas++;
    }
  }
  return [...m.values()].map(({ c, ...x }) => ({ ...x, valor: c / 100, vence: prazoDaRetencao(x.mes) }))
    .sort((a, b) => a.mes.localeCompare(b.mes) || ORDEM.indexOf(a.tributo) - ORDEM.indexOf(b.tributo));
}

/** O que a Receita mostra pago de um imposto e mês: { valor, em } (o dia do último pagamento) ou null. As partes das guias
 *  da empresa, pelo código de receita e pelo mês do período de apuração. */
export function pagamentoNaReceita(item, guias) {
  let c = 0, em = null;
  const cods = TRIBUTOS[item.tributo].codigos;
  for (const g of guias || []) for (const p of (Array.isArray(g.partes) ? g.partes : [])) {
    if (!p || String(p.periodo_apuracao || '').slice(0, 7) !== item.mes) continue;
    if (!cods.includes(String(p.receita_codigo || '').slice(0, 4))) continue;
    c += centavos(p.principal);
    if (!em || String(g.arrecadado_em) > em) em = String(g.arrecadado_em);
  }
  return c > 0 ? { valor: c / 100, em } : null;
}

/** Como está um imposto retido: { chave, texto }.
 *    'nao_retem' (o PIS, a Cofins e a CSLL do tomador do Simples) · 'pago' · 'parte' · 'pequeno' (menos de R$ 10,00)
 *    · 'a_vencer' · 'nao_lido' (venceu depois da última consulta) · 'sem_consulta' (a Receita não mostra os pagamentos
 *    desta empresa pra gente) · 'sem_pagamento'.
 *  ate: até que dia a consulta dos pagamentos da empresa cobre (`receita_empresas.pagamentos_ate`), ou nulo. */
export function situacaoDoImposto(item, { simples = false, guias = [], ate = null, hoje } = {}) {
  if (item.tributo === 'pcc' && simples) {
    return { chave: 'nao_retem', texto: 'quem é do Simples não retém PIS, Cofins e CSLL (Lei 10.833/2003, art. 30, § 2º): confira com o prestador o valor a pagar' };
  }
  const pago = pagamentoNaReceita(item, guias);
  if (pago && centavos(pago.valor) >= centavos(item.valor) - 5) return { chave: 'pago', texto: `pago em ${diaTxt(pago.em)}, segundo a Receita` };
  if (pago) return { chave: 'parte', texto: `a Receita mostra ${brl(pago.valor)} pagos em ${diaTxt(pago.em)}: faltam ${brl((centavos(item.valor) - centavos(pago.valor)) / 100)}` };
  if (item.valor < MINIMO) return { chave: 'pequeno', texto: `menos de ${brl(MINIMO)}: soma com o do mês seguinte` };
  if (!item.vence || String(hoje) <= item.vence) return { chave: 'a_vencer', texto: `vence em ${diaTxt(item.vence)}` };
  if (!RX_DIA.test(String(ate || ''))) return { chave: 'sem_consulta', texto: `venceu em ${diaTxt(item.vence)}; os pagamentos desta empresa a ponte não consulta (falta a autorização desse serviço)` };
  if (ate <= item.vence) return { chave: 'nao_lido', texto: `venceu em ${diaTxt(item.vence)}; a consulta dos pagamentos vai até ${diaTxt(ate)}, a próxima diz` };
  return { chave: 'sem_pagamento', texto: `venceu em ${diaTxt(item.vence)}, sem pagamento na Receita até ${diaTxt(ate)}` };
}

const lista = p => p.length < 2 ? (p[0] || '') : p.slice(0, -1).join(', ') + ' e ' + p[p.length - 1];

/** Os meses em faixas: no mesmo ano, '02 e 07 a 10/2026'; na virada, '11/2026 a 01/2027'. De três seguidos em diante, a faixa. */
export function faixaDeMeses(meses) {
  const l = [...new Set(meses)].sort();
  if (!l.length) return '';
  const mesmoAno = l[0].slice(0, 4) === l[l.length - 1].slice(0, 4);
  const txt = m => mesmoAno ? m.slice(5, 7) : mesCurto(m);
  const partes = [];
  for (let i = 0; i < l.length;) {
    let f = i;
    while (f + 1 < l.length && mesVizinho(l[f], 1) === l[f + 1]) f++;
    if (f - i >= 2) partes.push(txt(l[i]) + ' a ' + txt(l[f])); else for (let k = i; k <= f; k++) partes.push(txt(l[k]));
    i = f + 1;
  }
  return lista(partes) + (mesmoAno ? '/' + l[0].slice(0, 4) : '');
}

/** A conferência das retenções de uma empresa:
 *  { itens: [{ …impostosRetidos, situacao }], semReinf, pendente, texto } — null sem nenhum imposto federal retido.
 *  semReinf: tem INSS ou IR retido (ou PIS/Cofins/CSLL, fora do Simples) e nenhuma EFD-Reinf ligada em Obrigações fiscais.
 *  reinf: true/false, ou null quando não deu pra ler. pendente entra no foco "Retenção pra conferir". */
export function conferirRetencoes(notas, { regime = '', reinf = null, guias = [], ate = null, hoje } = {}) {
  const simples = doSimples(regime);
  const itens = impostosRetidos(notas).map(x => ({ ...x, situacao: situacaoDoImposto(x, { simples, guias, ate, hoje }) }));
  if (!itens.length) return null;
  const devidos = itens.filter(x => x.situacao.chave !== 'nao_retem');
  // o INSS retido vai na EFD-Reinf com qualquer valor; o IR e as contribuições, os que se recolhem
  const naReinf = devidos.filter(x => x.tributo === 'inss' || x.valor >= MINIMO);
  const semReinf = reinf === false && naReinf.length > 0;
  const faltam = devidos.filter(x => ['sem_pagamento', 'parte'].includes(x.situacao.chave));
  const partes = [];
  if (faltam.length) {
    const quais = ORDEM.filter(t => faltam.some(x => x.tributo === t)).map(t => {
      const f = faltam.filter(x => x.tributo === t);
      const c = f.reduce((s, x) => s + centavos(x.valor), 0);
      return `${TRIBUTOS[t].nome} de ${faixaDeMeses(f.map(x => x.mes))} (${brl(c / 100)})`;
    });
    const sem = faltam.some(x => x.situacao.chave === 'parte') ? 'sem o pagamento completo' : 'sem pagamento';
    partes.push(`Retido na nota e ${sem} na Receita${RX_DIA.test(String(ate || '')) ? ' até ' + diaCurto(ate) : ''}: ${lista(quais)}.`);
  }
  if (semReinf) {
    const quais = ORDEM.filter(t => naReinf.some(x => x.tributo === t)).map(t => TRIBUTOS[t].nome);
    partes.push(`Tem nota com ${lista(quais)} retido e não tem a EFD-Reinf ligada em Obrigações fiscais.`);
  }
  return { itens, semReinf, pendente: faltam.length > 0 || semReinf, texto: partes.join(' ') };
}
