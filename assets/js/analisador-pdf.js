// ============================================================
// MACEDO & REIS — O relatório do analisador de notas pro cliente (17/12/2026), no jsPDF: o resumo, a classificação das
// vendas (o CST e o cClassTrib sugeridos pela tabela oficial da Receita), os serviços, o que precisa conferir, o crédito de
// IBS e CBS nas compras e as observações. Linguagem formal, nada interno (nem a convenção do escritório pelo nome).
// Só a fonte padrão do jsPDF: nada de travessão nem de seta. Quem chama passa o construtor (window.jspdf.jsPDF): o teste de
// tela usa um dublê.
// ============================================================
import { brl, ncmComPontos, ROTULO_REGIME } from './analisador-notas.js';
import { RT_NOTAS } from './rt-prazos.js';

export const PAGINA = { MX: 40, MR: 555, TOPO: 50, FUNDO: 788 };
const LARGURA = PAGINA.MR - PAGINA.MX;
const TINTA = [30, 34, 42], CINZA = [90, 98, 112], LINHA = [200, 206, 216], FUNDO_CAB = [236, 241, 247], AZUL = [37, 74, 120];

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const mesExtenso = m => { const [a, mm] = String(m).split('-').map(Number); return MESES[(mm || 1) - 1] + ' de ' + a; };
/** O período por extenso: "outubro de 2026", "setembro a novembro de 2026", "dezembro de 2026 a fevereiro de 2027". */
export function periodoPorExtenso(de, ate) {
  if (!de || !ate) return '';
  if (de === ate) return mesExtenso(de);
  const [a1] = de.split('-'), [a2] = ate.split('-');
  return a1 === a2 ? `${MESES[Number(de.split('-')[1]) - 1]} a ${mesExtenso(ate)}` : `${mesExtenso(de)} a ${mesExtenso(ate)}`;
}
const docFmt = d => { const s = String(d || '').replace(/\D/g, ''); if (s.length === 14) return s.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5'); if (s.length === 11) return s.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, '$1.$2.$3-$4'); return String(d || ''); };
// o que a fonte padrão do jsPDF não tem vira o equivalente
const limpo = t => String(t ?? '').replace(/[\u2013\u2014]/g, '-').replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/\u2026/g, '...').replace(/[\u2192\u2190]/g, '-').replace(/[^\x20-\x7E\u00A0-\u00FF\n]/g, '');
const SITUACAO = { ok: 'OK', conferir: 'Conferir', atencao: 'Atenção' };

/** O nome do arquivo: "Análise das notas - EMPRESA - 2026-09 a 2026-11.pdf". */
export function nomeDoArquivo(nome, de, ate) {
  const n = String(nome || 'empresa').replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60);
  return `Análise das notas - ${n} - ${de === ate ? de : de + ' a ' + ate}.pdf`;
}

function fonte(pdf, estilo, tam, cor = TINTA) { pdf.setFont('helvetica', estilo).setFontSize(tam).setTextColor(...cor); }
function novaPagina(ctx) { ctx.pdf.addPage(); ctx.y = PAGINA.TOPO; }
function par(ctx, texto, o = {}) {
  const { pdf } = ctx;
  const tam = o.tam || 9.5, lh = o.lh || tam * 1.36;
  fonte(pdf, o.negrito ? 'bold' : 'normal', tam, o.cor || TINTA);
  const x = PAGINA.MX + (o.recuo || 0);
  const linhas = pdf.splitTextToSize(limpo(texto), LARGURA - (o.recuo || 0));
  if (linhas.length <= 3 && ctx.y + linhas.length * lh > PAGINA.FUNDO) novaPagina(ctx);
  linhas.forEach(l => {
    if (ctx.y + lh > PAGINA.FUNDO + 4) { novaPagina(ctx); fonte(pdf, o.negrito ? 'bold' : 'normal', tam, o.cor || TINTA); }
    pdf.text(l, x, ctx.y);
    ctx.y += lh;
  });
  ctx.y += o.depois ?? 5;
}
function secao(ctx, titulo) {
  if (ctx.y + 60 > PAGINA.FUNDO) novaPagina(ctx);
  ctx.y += 8;
  fonte(ctx.pdf, 'bold', 12, AZUL);
  ctx.pdf.text(limpo(titulo), PAGINA.MX, ctx.y);
  ctx.y += 7;
  ctx.pdf.setDrawColor(...LINHA).setLineWidth(0.8).line(PAGINA.MX, ctx.y, PAGINA.MR, ctx.y);
  ctx.y += 13;
}
// a tabela: cols [{ t: título, w: largura, a: 'r' pra direita }]; cada célula quebra na largura da coluna; o cabeçalho
// volta em cada página; a linha do total em negrito
function tabela(ctx, cols, linhas, total) {
  const { pdf } = ctx;
  const pad = 4, tam = 7.8, lh = tam * 1.28;
  const xs = []; cols.reduce((x, c) => { xs.push(x); return x + c.w; }, PAGINA.MX);
  const desenhar = (celulas, o = {}) => {
    fonte(pdf, o.negrito ? 'bold' : 'normal', tam, o.cor || TINTA);
    const quebras = celulas.map((c, i) => pdf.splitTextToSize(limpo(c), cols[i].w - 2 * pad));
    const h = Math.max(1, ...quebras.map(q => q.length)) * lh + 2 * pad - 1;
    if (ctx.y + h > PAGINA.FUNDO) { novaPagina(ctx); if (!o.cabecalho) cabecalho(); fonte(pdf, o.negrito ? 'bold' : 'normal', tam, o.cor || TINTA); }
    pdf.setDrawColor(...LINHA).setLineWidth(0.5);
    if (o.fundo) { pdf.setFillColor(...FUNDO_CAB); pdf.rect(PAGINA.MX, ctx.y, xs[xs.length - 1] + cols[cols.length - 1].w - PAGINA.MX, h, 'F'); }
    pdf.line(PAGINA.MX, ctx.y + h, xs[xs.length - 1] + cols[cols.length - 1].w, ctx.y + h);
    quebras.forEach((q, i) => q.forEach((l, k) => {
      const yy = ctx.y + pad + tam * 0.85 + k * lh;
      if (cols[i].a === 'r') pdf.text(l, xs[i] + cols[i].w - pad, yy, { align: 'right' }); else pdf.text(l, xs[i] + pad, yy);
    }));
    ctx.y += h;
  };
  const cabecalho = () => desenhar(cols.map(c => c.t), { negrito: true, fundo: true, cabecalho: true, cor: AZUL });
  if (ctx.y + 50 > PAGINA.FUNDO) novaPagina(ctx);
  cabecalho();
  linhas.forEach(l => desenhar(l));
  if (total) desenhar(total, { negrito: true });
  ctx.y += 12;
}
function rodapes(pdf, empresa) {
  const n = pdf.getNumberOfPages();
  for (let i = 1; i <= n; i++) {
    pdf.setPage(i);
    fonte(pdf, 'normal', 7.5, CINZA);
    pdf.text(limpo(`Macedo & Reis Contabilidade · Análise das notas fiscais: IBS e CBS · ${empresa}`), PAGINA.MX, 818);
    pdf.text(`Página ${i} de ${n}`, PAGINA.MR, 818, { align: 'right' });
  }
}

const sugestao = c => `${c.cst} · ${c.codigo}`;

/** O relatório inteiro. empresa: { nome, documento, simples, porFora }; periodo: { de, ate }; base: { versao, data };
 *  analise: o resultado de analisar(); emitidoEm: 'dd/mm/aaaa'. Devolve o documento do jsPDF (quem chama salva). */
export function relatorioDoAnalisador({ jsPDF, empresa = {}, periodo = {}, analise, base = {}, aliq = {}, emitidoEm = '' }) {
  const pdf = new jsPDF({ unit: 'pt', format: 'a4' });
  const ctx = { pdf, y: PAGINA.TOPO };
  const a = analise;
  const nome = empresa.nome || '';
  const per = periodoPorExtenso(periodo.de, periodo.ate);

  // o cabeçalho
  fonte(pdf, 'bold', 17, AZUL);
  pdf.text('Análise das notas fiscais: IBS e CBS', PAGINA.MX, ctx.y + 6);
  ctx.y += 26;
  par(ctx, nome + (empresa.documento ? `   CNPJ ${docFmt(empresa.documento)}` : ''), { negrito: true, tam: 10.5, depois: 2 });
  par(ctx, `Período analisado: ${per}.${emitidoEm ? ` Emitido em ${emitidoEm}.` : ''}`, { cor: CINZA, depois: 10 });

  // 1. o resumo
  secao(ctx, '1. Resumo');
  const nProd = a.vendas.produtos.length, nServ = a.vendas.servicos.length;
  if (nProd || nServ) {
    par(ctx, `No período, as vendas somaram R$ ${brl(a.vendas.total)}, em ${a.vendas.notas} ${a.vendas.notas === 1 ? 'nota fiscal' : 'notas fiscais'}`
      + `${nProd ? `, com ${nProd} ${nProd === 1 ? 'produto' : 'produtos'}` : ''}${nServ ? `${nProd ? ' e' : ', com'} ${nServ} ${nServ === 1 ? 'serviço' : 'serviços'}` : ''}. `
      + 'Pela tabela oficial de classificação tributária da Receita Federal, elas se dividem assim:');
    a.vendas.porTratamento.forEach(t => par(ctx, `- ${t.rotulo}: R$ ${brl(t.valor)} (${String(t.pct.toFixed(1)).replace('.', ',')}% das vendas)`, { recuo: 12, depois: 1 }));
    ctx.y += 4;
    par(ctx, a.vendas.conferir
      ? `${a.vendas.conferir} ${a.vendas.conferir === 1 ? 'item precisa' : 'itens precisam'} de conferência: a classificação depende da descrição do produto ou de requisitos que o código fiscal sozinho não comprova (seção ${nServ ? 4 : 3}).`
      : 'Nenhum item precisa de conferência: a classificação de todos sai do código fiscal.');
  } else {
    par(ctx, 'Não há notas de venda no período analisado.');
  }
  const c = a.compras;
  if (c.fornecedores.length) {
    par(ctx, `As compras do período somaram R$ ${brl(c.total.valor)}, de ${c.fornecedores.length} ${c.fornecedores.length === 1 ? 'fornecedor' : 'fornecedores'}. `
      + `Com as alíquotas de 2027, elas gerariam um crédito estimado de R$ ${brl(c.total.estimado)} de IBS e CBS`
      + `${c.meses > 1 ? ` (cerca de R$ ${brl(c.porMes.estimado)} por mês)` : ''}`
      + `${c.total.maximo > c.total.estimado + 0.009 ? `, que pode chegar a R$ ${brl(c.total.maximo)} se os fornecedores do Simples Nacional optarem pelo regime regular` : ''}.`);
  }
  if (empresa.simples) {
    par(ctx, empresa.porFora
      ? 'A empresa fez a opção pelo regime regular do IBS e da CBS para 2027: o crédito das compras vale a partir de janeiro, e as reduções das vendas valem no imposto que ela recolhe nesse regime.'
      : 'No Simples Nacional, sem a opção pelo regime regular, a empresa não aproveita créditos de IBS e CBS e as reduções não diminuem o imposto do DAS: os créditos acima são os que ela teria no regime regular.');
  }

  // 2. as vendas de produtos
  let n = 2;
  if (nProd) {
    secao(ctx, `${n++}. Classificação das vendas de produtos`);
    par(ctx, 'O CST e o cClassTrib sugeridos para cada produto vendido no período, com o tratamento do IBS e da CBS. A coluna Situação indica o que precisa de conferência.', { cor: CINZA });
    tabela(ctx, [{ t: 'Produto', w: 158 }, { t: 'NCM', w: 54 }, { t: 'CST · cClassTrib', w: 62 }, { t: 'Tratamento', w: 92 }, { t: 'Vendido (R$)', w: 70, a: 'r' }, { t: 'Situação', w: 49 }],
      a.vendas.produtos.map(p => [p.descricao + (p.codigo ? ` (${p.codigo})` : ''), ncmComPontos(p.ncm) || 'sem NCM', sugestao(p.classe), p.classe.tratamento, brl(p.valor), SITUACAO[p.classe.situacao] || '']),
      ['Total', '', '', '', brl(a.vendas.produtos.reduce((s, p) => s + p.valor, 0)), '']);
  }
  // 3. os serviços
  if (nServ) {
    secao(ctx, `${n++}. Classificação dos serviços prestados`);
    tabela(ctx, [{ t: 'Serviço', w: 170 }, { t: 'Item da LC 116', w: 56 }, { t: 'CST · cClassTrib', w: 62 }, { t: 'Tratamento', w: 92 }, { t: 'Vendido (R$)', w: 70, a: 'r' }, { t: 'Situação', w: 49 }],
      a.vendas.servicos.map(s => [s.descricao || s.codigo, s.lc || '-', sugestao(s.classe), s.classe.tratamento, brl(s.valor), SITUACAO[s.classe.situacao] || '']),
      ['Total', '', '', '', brl(a.vendas.servicos.reduce((x, s) => x + s.valor, 0)), '']);
  }
  // 4. o que precisa conferir
  const conferir = [...a.vendas.produtos, ...a.vendas.servicos].filter(p => p.classe.situacao !== 'ok');
  if (conferir.length) {
    secao(ctx, `${n++}. Itens a conferir`);
    conferir.forEach(p => {
      const cab = p.ncm !== undefined && p.lc === undefined ? `${p.descricao}${p.ncm ? ` (NCM ${ncmComPontos(p.ncm)})` : ''}` : `${p.descricao || p.codigo}${p.lc ? ` (item ${p.lc} da LC 116)` : ''}`;
      par(ctx, `${cab}: sugestão ${p.classe.codigo}, ${p.classe.tratamento.toLowerCase()}.`, { negrito: true, tam: 9, depois: 1 });
      par(ctx, p.classe.motivo, { tam: 8.8, recuo: 10, depois: 1 });
      if (p.classe.anexoTexto) par(ctx, `Texto do anexo (item ${p.classe.anexo}): ${p.classe.anexoTexto}`, { tam: 8.3, recuo: 10, cor: CINZA, depois: 1 });
      const alts = (p.classe.alternativas || []).slice(0, 4);
      if (alts.length) par(ctx, 'Outras classificações possíveis: ' + alts.map(x => `${x.codigo} (${x.tratamento.toLowerCase()}), ${x.quando}`).join('; ') + '.', { tam: 8.3, recuo: 10, depois: 6 });
      else ctx.y += 5;
    });
  }
  // 5. o crédito nas compras
  if (c.fornecedores.length) {
    secao(ctx, `${n++}. Crédito de IBS e CBS nas compras`);
    par(ctx, 'O crédito estimado de cada grupo de fornecedores, pelo regime informado nas notas, sobre as compras do período (sem o ICMS) com as alíquotas de 2027.', { cor: CINZA });
    tabela(ctx, [{ t: 'Regime do fornecedor', w: 140 }, { t: 'Fornecedores', w: 70, a: 'r' }, { t: 'Compras (R$)', w: 100, a: 'r' }, { t: 'Crédito estimado (R$)', w: 105, a: 'r' }, { t: 'Crédito até (R$)', w: 100, a: 'r' }],
      c.porRegime.map(e => [e.rotulo, String(e.fornecedores), brl(e.valor), brl(e.estimado), brl(e.maximo)]),
      ['Total', String(c.fornecedores.length), brl(c.total.valor), brl(c.total.estimado), brl(c.total.maximo)]);
    const top = c.fornecedores.slice(0, 25);
    par(ctx, c.fornecedores.length > top.length ? `Os ${top.length} fornecedores de maior crédito:` : 'Por fornecedor:', { negrito: true, tam: 9.5 });
    tabela(ctx, [{ t: 'Fornecedor', w: 195 }, { t: 'Regime', w: 85 }, { t: 'Compras (R$)', w: 80, a: 'r' }, { t: 'Crédito estimado (R$)', w: 80, a: 'r' }, { t: 'Até (R$)', w: 75, a: 'r' }],
      top.map(f => [`${f.nome || 'Sem nome'}${f.doc ? ` (${docFmt(f.doc)})` : ''}`, ROTULO_REGIME[f.regime] || '', brl(f.valor), brl(f.estimado), brl(f.maximo)]));
    if (c.presumido) par(ctx, 'Há compras de pessoa física (produtor rural, por exemplo): elas não geram crédito na nota, mas podem gerar crédito presumido (Lei Complementar nº 214/2025, arts. 168 a 171).', { tam: 8.8 });
  }
  // 6. as observações
  secao(ctx, `${n++}. Observações`);
  const obs = [
    `As sugestões seguem a tabela oficial de classificação tributária (cClassTrib) da calculadora da Reforma Tributária publicada pela Receita Federal${base.data ? ` (base de ${String(base.data).split('-').reverse().join('/')})` : ''}, com as alíquotas de referência de 2027: CBS de ${String(aliq.cbs ?? 10.4).replace('.', ',')}% e IBS de ${String(aliq.ibs ?? 0.1).replace('.', ',')}%.`,
    `Os novos campos do IBS e da CBS passam a ser obrigatórios nos documentos fiscais das empresas do Simples Nacional: ${RT_NOTAS.texto} (${RT_NOTAS.norma}).`,
    'O crédito é uma estimativa feita sobre as compras do período, na base sem o ICMS. O fornecedor do Simples Nacional transfere apenas a parte do IBS e da CBS paga no DAS (estimada em 15% do crédito integral); se ele optar pelo regime regular, o crédito é integral. Compras de MEI e de pessoa física não geram crédito na nota, e o crédito depende do pagamento do imposto pelo fornecedor.',
    'Os itens marcados para conferir dependem da descrição do produto, do código NBS do serviço ou de requisitos que o código fiscal sozinho não comprova. Os itens sem NCM de 8 dígitos precisam do código corrigido no cadastro do produto.'
  ];
  obs.forEach(t => par(ctx, '- ' + t, { tam: 8.8, depois: 4 }));
  rodapes(pdf, nome);
  return pdf;
}
