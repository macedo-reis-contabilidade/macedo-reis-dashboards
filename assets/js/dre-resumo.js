// ============================================================================
// MACEDO & REIS — O resumo da DRE do cliente (23/12/2026): de cada R$ 100 vendidos, quanto vai pra cada coisa e quanto
// sobra, e a venda que empata a conta (o ponto de equilíbrio). A DRE tem mais de quarenta linhas e o resultado fica na
// última: na reunião, o resumo acompanha o que se digita, ao lado da tabela, e no relatório do cliente é a primeira folha.
// Só contas sobre os totais que a tela já calcula (o modelo do Diego não muda). Puro: sem banco e sem a tela.
// O texto é formal: vai pro cliente. Teste: tests/dre-resumo.test.mjs.
// ============================================================================
const esc = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const dinheiro = v => (+v || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const reais = v => (v < 0 ? '−' : '') + 'R$ ' + dinheiro(Math.abs(v));
const inteiro = v => 'R$ ' + Math.round(+v || 0).toLocaleString('pt-BR');

// pra onde vai a venda, na ordem da DRE
const PARTES = [
  ['deducoes', 'Devoluções'],
  ['cmv', 'Mercadoria vendida'],
  ['desp_var', 'Impostos e despesas variáveis'],
  ['equipe', 'Equipe'],
  ['prolabore', 'Pró-labore e retiradas'],
  ['desp_adm', 'Despesas administrativas'],
  ['desp_fin', 'Despesas financeiras'],
  ['dividas', 'Empréstimos e parcelamentos']
];

/**
 * O resumo dos totais da DRE (os da função `totais` da tela), ou null sem venda. { vendas, partes: [{ id, nome, valor, por100 }],
 * sobra, sobraPor100, saidasPor100, frase, equilibrio: { venda, folga, comDividas } | null, semMargem }.
 */
export function resumoDaDre(t) {
  const vendas = +(t && t.receita) || 0;
  if (!(vendas > 0)) return null;
  const por100 = v => Math.round(v / vendas * 10000) / 100;
  const partes = PARTES.map(([id, nome]) => ({ id, nome, valor: +t[id] || 0 })).filter(p => p.valor > 0).map(p => ({ ...p, por100: por100(p.valor) }));
  const sobra = +t.resultado || 0, sobraPor100 = por100(sobra), saidasPor100 = Math.round((100 - sobraPor100) * 100) / 100;
  const frase = !partes.length ? null
    : sobraPor100 > 0 ? 'De cada R$ 100,00 vendidos, sobram ' + reais(sobraPor100) + '.'
    : sobraPor100 < 0 ? 'Para cada R$ 100,00 vendidos, as saídas somam ' + reais(saidasPor100) + ': faltam ' + reais(-sobraPor100) + '.'
    : 'As vendas empatam com as saídas do período.';
  // o ponto de equilíbrio: os custos fixos divididos pela margem de contribuição de cada real vendido
  const margem = (+t.margem || 0) / vendas, fixos = +t.custos_fixos || 0, dividas = +t.dividas || 0;
  const equilibrio = margem > 0 && fixos > 0 ? { venda: fixos / margem, folga: vendas - fixos / margem, comDividas: dividas > 0 ? (fixos + dividas) / margem : null } : null;
  return { vendas, partes, sobra, sobraPor100, saidasPor100, frase, equilibrio, semMargem: margem <= 0 && partes.length > 0 };
}

/** As frases do ponto de equilíbrio: { venda, texto, comDividas } ou null. */
export function textoDoEquilibrio(r) {
  if (!r) return null;
  if (r.semMargem) return { venda: null, texto: 'A margem de contribuição não é positiva: o aumento das vendas, sozinho, não cobre os custos fixos.', comDividas: null };
  const e = r.equilibrio;
  if (!e) return null;
  const falta = Math.abs(e.folga) < 0.5 ? 'As vendas do período estão exatamente nesse ponto.'
    : e.folga > 0 ? 'As vendas do período estão ' + inteiro(e.folga) + ' acima desse ponto.' : 'As vendas do período estão ' + inteiro(-e.folga) + ' abaixo desse ponto.';
  return { venda: inteiro(e.venda), texto: 'É a venda que cobre os custos fixos com a margem atual. ' + falta,
    comDividas: e.comDividas ? 'Com os empréstimos e os parcelamentos, ' + inteiro(e.comDividas) + '.' : null };
}

// a largura da barra: contra a maior, com um mínimo pra parte pequena aparecer
const largura = (v, maior) => Math.max(1.5, Math.min(100, v / maior * 100)).toFixed(1);

/** As barras do "de cada R$ 100": uma linha por parte, com o valor escrito, e a sobra em destaque no fim. */
export function barrasDoResumo(r, classe = 'dr') {
  if (!r || !r.partes.length) return '';
  const linhas = r.partes.map(p => ({ nome: p.nome, v: p.por100 })), sobra = r.sobraPor100;
  const maior = Math.max(...linhas.map(l => l.v), Math.abs(sobra), 1);
  const linha = (nome, v, x = '') => '<div class="' + classe + '-l' + x + '"><span class="' + classe + '-n">' + esc(nome) + '</span><span class="' + classe + '-t" aria-hidden="true"><i style="width:' + largura(Math.abs(v), maior) + '%"></i></span><b class="' + classe + '-v">' + esc(reais(v)) + '</b></div>';
  return linhas.map(l => linha(l.nome, l.v)).join('') + (sobra === 0 ? '' : linha('Resultado', sobra, sobra > 0 ? ' sobra' : ' falta'));
}

/** Os números do alto da primeira folha: [{ rotulo, valor, detalhe }]. */
export function numerosDoResumo(t) {
  const vendas = +(t && t.receita) || 0, pct = (v, base) => (base ? (v / base * 100).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }).replace(/^-/, '−') + '%' : '');
  return [
    { rotulo: 'Receita bruta', valor: reais(vendas), detalhe: '' },
    { rotulo: 'Margem de contribuição', valor: reais(+t.margem || 0), detalhe: pct(+t.margem || 0, +t.receita_liquida || 0) + ' da receita líquida' },
    { rotulo: 'Custos fixos', valor: reais(+t.custos_fixos || 0), detalhe: pct(+t.custos_fixos || 0, vendas) + ' da receita' },
    { rotulo: 'Resultado', valor: reais(+t.resultado || 0), detalhe: pct(+t.resultado || 0, vendas) + ' da receita', negativo: (+t.resultado || 0) < 0 }
  ];
}
