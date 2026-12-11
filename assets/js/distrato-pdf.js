// ============================================================
// MACEDO & REIS — O PDF do distrato (11/12/2026): o documento de assets/js/distrato.js no jsPDF, no desenho do contrato
// do kit de boas-vindas (as mesmas margens, letras e cores; a folga em cima de cada assinatura pro carimbo do gov.br), com
// a tabela dos honorários em aberto e o número da página no rodapé. Só a fonte padrão do jsPDF: nada de travessão.
// Quem chama passa o construtor (window.jspdf.jsPDF): o teste de tela usa um dublê.
// ============================================================
export const PAGINA = { MX: 56, MR: 539, TOPO: 56, FUNDO: 772 };
const LARGURA = PAGINA.MR - PAGINA.MX;
const TINTA = [30, 34, 42], CINZA = [90, 98, 112], LINHA = [190, 197, 208], FUNDO_CAB = [238, 242, 247];

function novaPagina(ctx) { ctx.pdf.addPage(); ctx.y = PAGINA.TOPO; }
function fonte(pdf, estilo, tam, cor = TINTA) { pdf.setFont('helvetica', estilo).setFontSize(tam).setTextColor(...cor); }

// um parágrafo, que quebra na largura e passa pra outra página inteiro quando não cabe (o de até 3 linhas) ou linha a linha
function par(ctx, texto, o = {}) {
  const { pdf } = ctx;
  const tam = o.tam || 9.5, lh = o.lh || tam * 1.34;
  fonte(pdf, o.negrito ? 'bold' : 'normal', tam);
  const linhas = pdf.splitTextToSize(String(texto), LARGURA);
  // o parágrafo curto não se parte; e o que anuncia a tabela ("com os vencimentos abaixo:") vai junto com o começo dela
  if ((linhas.length <= 3 || o.reserva) && ctx.y + linhas.length * lh + (o.reserva || 0) > PAGINA.FUNDO) novaPagina(ctx);
  linhas.forEach(l => {
    if (ctx.y + lh > PAGINA.FUNDO + 4) { novaPagina(ctx); fonte(pdf, o.negrito ? 'bold' : 'normal', tam); }
    if (o.centro) pdf.text(l, 297.5, ctx.y, { align: 'center' }); else pdf.text(l, PAGINA.MX, ctx.y);
    ctx.y += lh;
  });
  ctx.y += o.depois ?? 6;
}
// "CONTRATANTE: texto…": o rótulo em negrito, na mesma linha do texto
function parComRotulo(ctx, rotulo, texto) {
  const { pdf } = ctx;
  const tam = 9.5, lh = tam * 1.34;
  fonte(pdf, 'bold', tam);
  const w = pdf.getTextWidth(rotulo) + tam * 0.4;   // o espaço depois dos dois-pontos (o do jsPDF sai estreito)
  fonte(pdf, 'normal', tam);
  const primeira = pdf.splitTextToSize(String(texto), LARGURA - w)[0] || '';
  const resto = String(texto).slice(primeira.length).trim();
  const demais = resto ? pdf.splitTextToSize(resto, LARGURA) : [];
  if (ctx.y + Math.min(3, 1 + demais.length) * lh > PAGINA.FUNDO) novaPagina(ctx);
  fonte(pdf, 'bold', tam); pdf.text(rotulo, PAGINA.MX, ctx.y);
  fonte(pdf, 'normal', tam); pdf.text(primeira, PAGINA.MX + w, ctx.y);
  ctx.y += lh;
  demais.forEach(l => { if (ctx.y + lh > PAGINA.FUNDO + 4) { novaPagina(ctx); fonte(pdf, 'normal', tam); } pdf.text(l, PAGINA.MX, ctx.y); ctx.y += lh; });
  ctx.y += 6;
}
// o título da seção, junto com o começo do que vem depois (nunca sozinho no pé da página); a reserva é o que precisa ir
// junto (o parágrafo que anuncia a tabela e o começo dela)
function secao(ctx, titulo, reserva = 0) {
  if (ctx.y + Math.max(46, 24 + reserva) > PAGINA.FUNDO) novaPagina(ctx);
  ctx.y += 4;
  par(ctx, titulo, { negrito: true, tam: 10, depois: 5 });
}
// a tabela dos honorários: o vencimento, a que se refere (quebra na coluna) e o valor; o total em negrito
function tabela(ctx, t) {
  const { pdf } = ctx;
  const cols = [70, LARGURA - 70 - 82, 82];
  const pad = 5, tam = 8.8, lh = tam * 1.3;
  const xs = [PAGINA.MX, PAGINA.MX + cols[0], PAGINA.MX + cols[0] + cols[1]];
  const linhaDaTabela = (celulas, o = {}) => {
    fonte(pdf, o.negrito ? 'bold' : 'normal', tam);
    const quebras = celulas.map((c, i) => (i === 1 ? pdf.splitTextToSize(String(c), cols[1] - 2 * pad) : [String(c)]));
    const h = Math.max(...quebras.map(q => q.length)) * lh + 2 * pad - 2;
    if (ctx.y + h > PAGINA.FUNDO) { novaPagina(ctx); if (!o.cabecalho) cabecalho(); fonte(pdf, o.negrito ? 'bold' : 'normal', tam); }
    pdf.setDrawColor(...LINHA).setLineWidth(0.6);
    if (o.fundo) pdf.setFillColor(...FUNDO_CAB);
    cols.forEach((w, i) => pdf.rect(xs[i], ctx.y, w, h, o.fundo ? 'FD' : 'S'));
    quebras.forEach((q, i) => q.forEach((l, k) => {
      const yy = ctx.y + pad + tam * 0.82 + k * lh;
      if (i === 2) pdf.text(l, xs[i] + cols[i] - pad, yy, { align: 'right' }); else pdf.text(l, xs[i] + pad, yy);
    }));
    ctx.y += h;
  };
  const cabecalho = () => linhaDaTabela(['Vencimento', 'Referente a', 'Valor (R$)'], { negrito: true, fundo: true, cabecalho: true });
  if (ctx.y + 60 > PAGINA.FUNDO) novaPagina(ctx);
  cabecalho();
  (t.linhas || []).forEach(l => linhaDaTabela([l.vencimento, l.referente, l.valor]));
  linhaDaTabela(['Total', '', t.total], { negrito: true });
  ctx.y += 20;   // o texto de baixo começa na linha de base: a folga de cima dele
}
// as assinaturas, duas por linha, com a folga do gov.br em cima e o texto de baixo quebrado na largura
function assinaturas(ctx, lista) {
  const { pdf } = ctx;
  for (let i = 0; i < lista.length; i += 2) {
    const par2 = lista.slice(i, i + 2);
    const centros = par2.length === 2 ? [173, 422] : [297.5];
    const meia = par2.length === 2 ? 112 : 150;
    fonte(pdf, 'normal', 8.5, CINZA);
    const subs = par2.map(b => (b.sub ? pdf.splitTextToSize(String(b.sub), meia * 2) : []));
    const alt = 74 + 14 + Math.max(...subs.map(s => s.length)) * 10.5;
    if (ctx.y + alt > PAGINA.FUNDO) novaPagina(ctx);
    ctx.y += 74;
    par2.forEach((b, k) => {
      const cx = centros[k];
      pdf.setDrawColor(...TINTA).setLineWidth(0.8);
      pdf.line(cx - meia, ctx.y, cx + meia, ctx.y);
      fonte(pdf, 'bold', 9.5);
      pdf.text(String(b.nome), cx, ctx.y + 13, { align: 'center' });
      fonte(pdf, 'normal', 8.5, CINZA);
      subs[k].forEach((l, j) => pdf.text(l, cx, ctx.y + 25 + j * 10.5, { align: 'center' }));
    });
    ctx.y += 14 + Math.max(...subs.map(s => s.length)) * 10.5 + 6;
  }
}
function rodape(pdf) {
  const n = pdf.getNumberOfPages();
  for (let i = 1; i <= n; i++) {
    pdf.setPage(i);
    fonte(pdf, 'bold', 8, [91, 130, 166]);
    pdf.text('Macedo & Reis Contabilidade Ltda', 297.5, 800, { align: 'center' });
    fonte(pdf, 'normal', 7.5, [138, 147, 166]);
    pdf.text('Rua Doze de Maio, 483, Sala 2 - Centro - Três Coroas/RS', 297.5, 811, { align: 'center' });
    pdf.text('(51) 9 9823-7182 - atendimento@macedoereis.com.br', 297.5, 822, { align: 'center' });
    if (n > 1) pdf.text(`Página ${i} de ${n}`, PAGINA.MR, 822, { align: 'right' });
  }
}

// o documento inteiro (o de documentoDoDistrato) num jsPDF novo; quem chama salva
export function distratoPdf(d, jsPDF) {
  const pdf = new jsPDF({ unit: 'pt', format: 'a4' });
  const ctx = { pdf, y: PAGINA.TOPO };
  par(ctx, d.titulo, { negrito: true, centro: true, tam: 12.5, depois: 14 });
  par(ctx, 'DAS PARTES', { negrito: true, tam: 10, depois: 5 });
  (d.partes || []).forEach(p => parComRotulo(ctx, p.rotulo, p.texto));
  par(ctx, d.preambulo, { depois: 8 });
  (d.secoes || []).forEach(s => {
    const itens = s.itens || [];
    const comTabela = typeof itens[0] === 'string' && itens[1] && typeof itens[1] !== 'string';
    let reserva = 0;
    if (comTabela) { fonte(pdf, 'normal', 9.5); reserva = pdf.splitTextToSize(String(itens[0]), LARGURA).length * 9.5 * 1.34 + 6 + 70; }
    secao(ctx, s.titulo, reserva);
    (s.itens || []).forEach((it, i) => {
      if (typeof it !== 'string') { tabela(ctx, it.tabela); return; }
      const antesDaTabela = s.itens[i + 1] && typeof s.itens[i + 1] !== 'string';
      par(ctx, it, antesDaTabela ? { reserva: 70 } : {});
    });
  });
  ctx.y += 4;
  par(ctx, d.fecho, { depois: 10 });
  par(ctx, d.localData, { depois: 2 });
  assinaturas(ctx, d.assinaturas || []);
  rodape(pdf);
  return pdf;
}
