// ============================================================================
// MACEDO & REIS — As imagens dos produtos do societário pro WhatsApp (24/11/2026: a transformação do MEI em ME e a
// abertura de empresa; 26/11/2026, a alteração de empresa, com as etapas, a documentação e o que muda da seleção, que
// chegam prontas no produto: produtoDaSelecao, de societario-produtos.js; 02/12/2026, a extinção de empresa, com o que
// não está incluso dela). São duas, pra cada produto (desde 17/12/2026, o pedido do Samuel: "a imagem 1 seria essa
// ilustração como voce fez da outra vez, e se possível colocarmos a documentação na mesma página, assim fica 1 página
// com a ilustração e docs necessários e a outra é o orçamento"; até ali, três, e só a baixa do CNPJ era assim):
// 1. a apresentação: os primeiros passos, que são com o cliente, as etapas nos órgãos, numa linha do tempo, e a
//    documentação, com a caixinha de marcar de cada item;
// 2. o orçamento, à parte: o cliente, a data e a validade, os dois jeitos de pagar, os prazos com a barra de cada etapa
//    e o que não está incluso.
// A apresentação não tem valor nenhum: serve pra qualquer cliente e pro anúncio ("claro que sem mostrar valores, por
// isso orçamento é separado"). Ela tem três jeitos (NIVEIS), do mais folgado, o da baixa do CNPJ que o Samuel aprovou,
// ao mais junto (os primeiros passos lado a lado, a documentação em duas colunas, as letras um pouco menores): vale o
// primeiro que cabe nos 1600 px.
// O texto vem do produto (PRODUTOS, de societario-produtos.js); o tamanho, as cores, as letras, o cabeçalho e o rodapé,
// da base comum (imagens-whats.js). Nenhuma passa de 1600 px de altura: a que passar, mesmo no jeito mais junto (com a
// letra de reserva, sem o Google Fonts, ou a alteração com tudo marcado), é reduzida até caber (caber, da base).
// ============================================================================
import { LARGURA, ALTURA_MAX, M, W, COR, FONTES, carregarFontes, fonte, quebrar, escrever, caixa, marca, cabecalho, rodape, desenhar, caber,
  numero, bolinha, titulo } from './imagens-whats.js';
import { PAGAMENTO, NOTA_PRAZOS, NAO_INCLUSO, NOTA_NAO_INCLUSO, totalDeDias, emPalavras } from './societario-produtos.js';
import { reais } from './mei-planos.js';

// ---------- os desenhos pequenos ----------
// a folha com o canto dobrado (o envio das informações)
function iconeDoc(ctx, cx, cy) {
  const w = 30, h = 38, x = cx - w / 2, y = cy - h / 2, d = 10;
  ctx.strokeStyle = COR.champTinta; ctx.lineWidth = 3; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x, y + 3); ctx.lineTo(x + w - d, y); ctx.lineTo(x + w, y + d); ctx.lineTo(x + w, y + h); ctx.lineTo(x, y + h); ctx.closePath(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + w - d, y); ctx.lineTo(x + w - d, y + d); ctx.lineTo(x + w, y + d); ctx.stroke();
  [16, 23, 30].forEach(dy => { ctx.beginPath(); ctx.moveTo(x + 7, y + dy); ctx.lineTo(x + w - 7, y + dy); ctx.stroke(); });
}
// o círculo do primeiro passo: a folha ou o "R$" (o acerto financeiro), no raio r (desenhado no de 34 e escalado)
function icone(ctx, tipo, cx, cy, f, r = 34) {
  ctx.save();
  ctx.translate(cx, cy); ctx.scale(r / 34, r / 34);
  ctx.fillStyle = COR.fundo;
  ctx.beginPath(); ctx.arc(0, 0, 34, 0, Math.PI * 2); ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = COR.champ; ctx.stroke();
  if (tipo === 'doc') iconeDoc(ctx, 0, 0);
  else {
    ctx.fillStyle = COR.champTinta; fonte(ctx, 700, 25, f.texto); ctx.textAlign = 'center';
    ctx.fillText('R$', 0, 9);
  }
  ctx.restore();
  ctx.textAlign = 'left';
}
// a caixinha de marcar da documentação
function quadrado(ctx, x, y, s) {
  caixa(ctx, x, y, s, s, Math.round(s * 0.23));
  ctx.fillStyle = COR.fundo; ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = COR.azul; ctx.stroke();
}
// (o número da etapa no círculo azul, a bolinha da lista e o título com a frase de baixo vêm da base, imagens-whats.js)
// as linhas de um texto sem a palavra sozinha na última linha (o "abaixo." de "A documentação necessária está logo
// abaixo."): a última palavra da penúltima linha desce, se couber
function semViuva(ctx, t, larg) {
  const l = quebrar(ctx, t, larg);
  if (l.length < 2 || ctx.measureText(l[l.length - 1]).width >= larg * 0.3) return l;
  const pen = l[l.length - 2].split(' ');
  // (a palavra quebrada na barra, "a/b", fica como está: descer o pedaço poria um espaço no meio dela)
  if (pen.length < 3 || pen[pen.length - 1].endsWith('/')) return l;
  const nova = pen.pop() + ' ' + l[l.length - 1];
  return ctx.measureText(nova).width > larg ? l : [...l.slice(0, -2), pen.join(' '), nova];
}

// ---------- 1. a apresentação: o passo a passo e a documentação ----------
// os três jeitos, do mais folgado (o da baixa do CNPJ que o Samuel aprovou em 14/12/2026) ao mais junto; vale o primeiro
// que cabe nos 1600 px. Cada par é [o tamanho da letra, a altura da linha]; o resto, os espaços em px
export const NIVEIS = [
  { cab: 44, tit: [62, 70], sub: [28, 38], aposTit: 24,
    prim: { lado: false, pad: 32, h: 40, hCab: 46, aposH: 12, r: 34, gapIcon: 24, t: [30, 38], tGap: 4, d: [25, 33], gap: 20, vGap: 20 }, aposPrim: 24,
    et: { h: 40, hAlt: 58, ob: [26, 35], aposOb: 24, R: 28, xGap: 26, t: [32, 40], aposT: 8, i: [26, 34], iIndent: 26, iGap: 6, gap: 20, pronto: 32 }, aposEt: 20,
    doc: { h: 40, hAlt: 52, sub: [26, 35], aposSub: -6, colunas: false, colGap: 36, gAntes: 22, g: [28, 34], gDepois: 16, S: 30, sx: 20, i: [27, 36], nota: [23, 31], iGap: 16, fim: 4 } },
  { cab: 40, tit: [58, 66], sub: [26, 34], aposTit: 20,
    prim: { lado: true, pad: 26, h: 34, hCab: 40, aposH: 10, r: 30, gapIcon: 18, t: [26, 32], tGap: 3, d: [22, 29], gap: 24, vGap: 16 }, aposPrim: 22,
    et: { h: 36, hAlt: 50, ob: [23, 30], aposOb: 18, R: 25, xGap: 22, t: [28, 35], aposT: 6, i: [24, 31], iIndent: 24, iGap: 4, gap: 14, pronto: 28 }, aposEt: 18,
    doc: { h: 36, hAlt: 48, sub: [23, 30], aposSub: -4, colunas: true, colGap: 36, gAntes: 12, g: [25, 31], gDepois: 12, S: 26, sx: 14, i: [23, 30], nota: [20, 26], iGap: 10, fim: 10 } },
  { cab: 36, tit: [54, 60], sub: [24, 31], aposTit: 16,
    prim: { lado: true, pad: 22, h: 30, hCab: 36, aposH: 8, r: 27, gapIcon: 16, t: [24, 30], tGap: 2, d: [21, 27], gap: 22, vGap: 14 }, aposPrim: 18,
    et: { h: 33, hAlt: 44, ob: [21, 28], aposOb: 14, R: 23, xGap: 20, t: [26, 32], aposT: 5, i: [22, 28], iIndent: 22, iGap: 3, gap: 11, pronto: 26 }, aposEt: 14,
    doc: { h: 33, hAlt: 44, sub: [21, 28], aposSub: -4, colunas: true, colGap: 32, gAntes: 10, g: [23, 29], gDepois: 10, S: 24, sx: 12, i: [21, 27], nota: [19, 24], iGap: 8, fim: 12 } }
];

// o título grande e a frase de baixo, no tamanho do jeito
function tituloDoNivel(ctx, p, y, f, n) {
  ctx.fillStyle = COR.tinta; fonte(ctx, 600, n.tit[0], f.titulo);
  y = escrever(ctx, quebrar(ctx, p.titulo, W), M, y, n.tit[0], n.tit[1]) + 10;
  if (!p.subtitulo) return y;
  ctx.fillStyle = COR.cinza; fonte(ctx, 400, n.sub[0], f.texto);
  return escrever(ctx, quebrar(ctx, p.subtitulo, W), M, y, n.sub[0], n.sub[1]);
}

// os primeiros passos (com o cliente), na caixa champanhe: um embaixo do outro ou, nos jeitos mais juntos, lado a lado
function primeirosPassos(ctx, p, y, f, q) {
  const P = q.pad, D = 2 * q.r, cols = q.lado ? 2 : 1;
  const colW = (W - 2 * P - (cols - 1) * q.gap) / cols, larg = colW - D - q.gapIcon;
  const medidas = p.primeiros.map(x => {
    fonte(ctx, 700, q.t[0], f.texto); const lt = quebrar(ctx, x.titulo, larg);
    fonte(ctx, 400, q.d[0], f.texto); const ld = semViuva(ctx, x.texto, larg);
    return { x, lt, ld, h: Math.max(D, lt.length * q.t[1] + q.tGap + ld.length * q.d[1]) };
  });
  const linhas = [];
  for (let i = 0; i < medidas.length; i += cols) linhas.push(medidas.slice(i, i + cols));
  const hLinhas = linhas.map(l => Math.max(...l.map(m => m.h)));
  const hBox = P + q.hCab + q.aposH + hLinhas.reduce((s, h) => s + h, 0) + (linhas.length - 1) * q.vGap + P;
  caixa(ctx, M, y, W, hBox, 28);
  ctx.fillStyle = COR.champClaro; ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = COR.champ; ctx.stroke();
  let yy = y + P;
  ctx.fillStyle = COR.tinta; fonte(ctx, 600, q.h, f.titulo);
  ctx.fillText('Primeiros passos', M + P, yy + Math.round(q.h * 0.9));
  yy += q.hCab + q.aposH;
  linhas.forEach((l, li) => {
    l.forEach((m, ci) => {
      const xi = M + P + ci * (colW + q.gap), xt = xi + D + q.gapIcon;
      icone(ctx, m.x.icone, xi + q.r, yy + q.r, f, q.r);
      ctx.fillStyle = COR.tinta; fonte(ctx, 700, q.t[0], f.texto);
      const ye = escrever(ctx, m.lt, xt, yy, q.t[0], q.t[1]) + q.tGap;
      ctx.fillStyle = COR.cinza; fonte(ctx, 400, q.d[0], f.texto);
      escrever(ctx, m.ld, xt, ye, q.d[0], q.d[1]);
    });
    yy += hLinhas[li] + q.vGap;
  });
  return y + hBox;
}

// as etapas, o que o escritório faz nos órgãos, numa linha do tempo, até o fim (a empresa aberta, a ME, o CNPJ baixado)
function linhaDoTempo(ctx, p, y, f, e) {
  ctx.fillStyle = COR.tinta; fonte(ctx, 600, e.h, f.titulo);
  ctx.fillText('As etapas', M, y + Math.round(e.h * 0.9));
  y += e.hAlt;
  ctx.fillStyle = COR.cinza; fonte(ctx, 500, e.ob[0], f.texto);
  y = escrever(ctx, semViuva(ctx, p.obrigatorio, W), M, y, e.ob[0], e.ob[1]) + e.aposOb;

  const R = e.R, cx = M + R, x0 = M + 2 * R + e.xGap, lt = M + W - x0;
  const centros = [];
  p.etapas.forEach(et => {
    const c = y + R;
    centros.push(c);
    ctx.fillStyle = COR.tinta; fonte(ctx, 700, e.t[0], f.texto);
    let ye = escrever(ctx, quebrar(ctx, et.titulo, lt), x0, y + R - Math.round(e.t[0] * 0.75), e.t[0], e.t[1]) + e.aposT;
    fonte(ctx, 400, e.i[0], f.texto);
    et.itens.forEach(it => {
      bolinha(ctx, x0 + 6, ye + Math.round(e.i[0] * 0.65));
      ctx.fillStyle = COR.tinta;
      ye = escrever(ctx, semViuva(ctx, it, lt - e.iIndent), x0 + e.iIndent, ye, e.i[0], e.i[1]) + e.iGap;
    });
    y = Math.max(ye, y + 2 * R) + e.gap;
    numero(ctx, et.n, cx, c, R, f);
  });
  // o fim: a empresa passa a ser ME, está aberta, com os dados novos, encerrada, ou o CNPJ baixado
  centros.push(y + R);
  marca(ctx, cx, y + R, R, COR.champ, COR.champTinta);
  ctx.fillStyle = COR.tinta; fonte(ctx, 700, e.pronto, f.texto);
  ctx.fillText(p.pronto, x0, y + R + Math.round(e.pronto * 0.34));
  // a linha entre os círculos
  ctx.strokeStyle = COR.linha; ctx.lineWidth = 4; ctx.lineCap = 'butt';
  for (let i = 0; i < centros.length - 1; i++) {
    ctx.beginPath(); ctx.moveTo(cx, centros[i] + R + 6); ctx.lineTo(cx, centros[i + 1] - R - 6); ctx.stroke();
  }
  return y + 2 * R;
}

// os grupos da documentação nas duas colunas dos jeitos mais juntos: dois grupos ou mais, metade em cada coluna; um grupo
// só, com 4 itens ou mais, os itens divididos (a segunda coluna sem o nome do grupo, alinhada com a primeira); o resto, numa
// coluna só
export function colunasDaDocumentacao(docs) {
  const g = docs || [];
  if (g.length >= 2) { const meio = Math.ceil(g.length / 2); return [g.slice(0, meio), g.slice(meio)]; }
  if (!g.length || g[0].itens.length < 4) return [g, []];
  const meio = Math.ceil(g[0].itens.length / 2);
  return [[{ grupo: g[0].grupo, itens: g[0].itens.slice(0, meio) }], [{ grupo: '', alinhar: g[0].grupo, itens: g[0].itens.slice(meio) }]];
}
// a lista da documentação de uma coluna (x, largura w), por grupo, com a caixinha de marcar de cada item
function lista(ctx, grupos, x, w, y, f, d) {
  const xt = x + d.S + d.sx, lt = x + w - xt;
  grupos.forEach(g => {
    y += d.gAntes;
    fonte(ctx, 700, d.g[0], f.texto);
    const lg = quebrar(ctx, g.grupo || g.alinhar || '', w);
    if (g.grupo) { ctx.fillStyle = COR.azulEscuro; escrever(ctx, lg, x, y, d.g[0], d.g[1]); }
    y += lg.length * d.g[1] + d.gDepois;
    g.itens.forEach(it => {
      quadrado(ctx, x, y + Math.round((d.i[1] - d.S) / 2), d.S);
      ctx.fillStyle = COR.tinta; fonte(ctx, 500, d.i[0], f.texto);
      let ye = escrever(ctx, semViuva(ctx, it.t, lt), xt, y, d.i[0], d.i[1]);
      if (it.nota) {
        ctx.fillStyle = COR.cinza; fonte(ctx, 400, d.nota[0], f.texto);
        ye = escrever(ctx, semViuva(ctx, it.nota, lt), xt, ye + 2, d.nota[0], d.nota[1]);
      }
      y = ye + d.iGap;
    });
  });
  return y;
}
// a documentação, embaixo das etapas
function documentacao(ctx, p, y, f, d) {
  ctx.fillStyle = COR.tinta; fonte(ctx, 600, d.h, f.titulo);
  ctx.fillText('Documentação necessária', M, y + Math.round(d.h * 0.9));
  y += d.hAlt;
  if (p.docSubtitulo) {
    ctx.fillStyle = COR.cinza; fonte(ctx, 500, d.sub[0], f.texto);
    y = escrever(ctx, semViuva(ctx, p.docSubtitulo, W), M, y, d.sub[0], d.sub[1]) + d.aposSub;
  }
  const cols = d.colunas ? colunasDaDocumentacao(p.documentos) : [p.documentos, []];
  if (!cols[1].length) return lista(ctx, cols[0], M, W, y, f, d) + d.fim;
  const cw = (W - d.colGap) / 2;
  return Math.max(lista(ctx, cols[0], M, cw, y, f, d), lista(ctx, cols[1], M + cw + d.colGap, cw, y, f, d)) + d.fim;
}

function pintarApresentacao(ctx, o) {
  const f = o.fontes, p = o.produto, n = NIVEIS[o.nivel || 0];
  ctx.fillStyle = COR.fundo; ctx.fillRect(0, 0, LARGURA, o.altura || 5000);
  let y = cabecalho(ctx, 56, o.logo, f, null) + n.cab;
  y = tituloDoNivel(ctx, p, y, f, n) + n.aposTit;
  y = primeirosPassos(ctx, p, y, f, n.prim) + n.aposPrim;
  y = linhaDoTempo(ctx, p, y, f, n.et) + n.aposEt;
  y = documentacao(ctx, p, y, f, n.doc);
  return { altura: rodape(ctx, y, f) };
}

// ---------- 2. o orçamento ----------
function pintarOrcamento(ctx, o) {
  const f = o.fontes, d = o.orcamento, p = o.produto;
  ctx.fillStyle = COR.fundo; ctx.fillRect(0, 0, LARGURA, o.altura || 5000);
  let y = cabecalho(ctx, 56, o.logo, f, null) + 44;
  y = titulo(ctx, 'Orçamento', p.titulo, y, f) + 14;

  // pra quem, quando e até quando vale
  fonte(ctx, 500, 24, f.texto); ctx.fillStyle = COR.cinza;
  ctx.fillText('Cliente', M, y + 21);
  ctx.textAlign = 'right';
  if (d.data) ctx.fillText(d.data, M + W, y + 21);
  let wv = 0;
  if (d.validade) {
    ctx.fillStyle = COR.tinta; fonte(ctx, 700, 25, f.texto);
    const t = 'Válido até ' + d.validade;
    ctx.fillText(t, M + W, y + 21 + 33);
    wv = ctx.measureText(t).width;
  }
  ctx.textAlign = 'left';
  ctx.fillStyle = COR.tinta; fonte(ctx, 700, 25, f.texto);
  // o nome em até duas linhas (o resto, com as reticências), pra imagem não passar de 1600 px
  let ln = d.cliente ? quebrar(ctx, d.cliente, W - wv - 40) : ['—'];
  if (ln.length > 2) ln = [ln[0], ln[1] + '…'];
  escrever(ctx, ln, M, y + 33, 25, 33);
  y += 33 + ln.length * 33 + 16;

  // na alteração, o que muda: o que o orçamento cobre (o escopo da seleção, produtoDaSelecao)
  if (p.escopo) {
    fonte(ctx, 500, 25, f.texto);
    const le = semViuva(ctx, 'O que muda: ' + p.escopo + '.', W - 2 * 26);
    const hE = 2 * 17 + le.length * 33;
    caixa(ctx, M, y, W, hE, 20);
    ctx.fillStyle = COR.cartao; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = COR.linha; ctx.stroke();
    ctx.fillStyle = COR.tinta;
    escrever(ctx, le, M + 26, y + 17, 25, 33);
    y += hE + 18;
  }

  // os dois jeitos de pagar
  const G = 24, cw = (W - G) / 2, PAD = 26;
  const cartoes = [
    { rotulo: 'A prazo', valor: d.aPrazo, linhas: [`Entrada de ${d.entrada ? reais(d.entrada) : '—'}`, `+ ${d.parcela ? reais(d.parcela) : '—'} em ${d.dias} dias`] },
    { rotulo: 'À vista', valor: d.aVista, selo: d.desconto ? `${reais(d.desconto)} a menos` : '' }
  ];
  const hC = PAD + 32 + 10 + 54 + 16 + 2 * 33 + PAD;
  cartoes.forEach((c, i) => {
    const x = M + i * (cw + G);
    caixa(ctx, x, y, cw, hC, 26);
    ctx.fillStyle = COR.cartao; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = COR.linha; ctx.stroke();
    let yy = y + PAD;
    ctx.fillStyle = COR.tinta; fonte(ctx, 700, 28, f.texto);
    ctx.fillText(c.rotulo, x + PAD, yy + 26);
    yy += 32 + 10;
    ctx.fillStyle = COR.azul; fonte(ctx, 700, 52, f.texto);
    ctx.fillText(c.valor ? reais(c.valor) : '—', x + PAD, yy + 46);
    yy += 54 + 16;
    if (c.linhas) {
      ctx.fillStyle = COR.cinza; fonte(ctx, 500, 25, f.texto);
      c.linhas.forEach((l, k) => ctx.fillText(l, x + PAD, yy + 24 + k * 33));
    }
    if (c.selo) {
      fonte(ctx, 700, 23, f.texto);
      const tw = ctx.measureText(c.selo).width;
      caixa(ctx, x + PAD, yy, tw + 36, 42, 21); ctx.fillStyle = COR.champ; ctx.fill();
      ctx.fillStyle = COR.champTinta; ctx.fillText(c.selo, x + PAD + 18, yy + 29);
    }
  });
  y += hC + 22;
  ctx.fillStyle = COR.tinta; fonte(ctx, 500, 26, f.texto);
  y = escrever(ctx, semViuva(ctx, PAGAMENTO, W), M, y, 26, 35) + 24;

  // os prazos de cada etapa, com a barra de cada uma no tempo
  ctx.fillStyle = COR.tinta; fonte(ctx, 600, 40, f.titulo);
  ctx.fillText('Prazos', M, y + 36);
  y += 46;
  fonte(ctx, 500, 25, f.texto);
  const inicio = semViuva(ctx, p.inicio, W - 2 * 26);
  const hI = 2 * 17 + inicio.length * 33;
  caixa(ctx, M, y, W, hI, 20);
  ctx.fillStyle = COR.champClaro; ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = COR.champ; ctx.stroke();
  ctx.fillStyle = COR.champTinta;
  escrever(ctx, inicio, M + 26, y + 17, 25, 33);
  y += hI + 14;

  const total = totalDeDias(p);
  const R = 22, xn = M + R, xt = M + 2 * R + 18, xr = M + W;
  let acum = 0;
  p.etapas.forEach(e => {
    numero(ctx, e.n, xn, y + 20, R, f);
    ctx.fillStyle = COR.azul; fonte(ctx, 700, 26, f.texto); ctx.textAlign = 'right';
    const dur = e.dias + (e.dias === 1 ? ' dia útil' : ' dias úteis');
    ctx.fillText(dur, xr, y + 29);
    const wd = ctx.measureText(dur).width;
    ctx.textAlign = 'left';
    ctx.fillStyle = COR.tinta; fonte(ctx, 600, 26, f.texto);
    const ye = escrever(ctx, quebrar(ctx, e.titulo, xr - wd - 24 - xt), xt, y + 1, 26, 34);
    // a barra: onde a etapa começa e termina, na soma das médias
    const yb = ye + 8, hb = 12;
    caixa(ctx, xt, yb, xr - xt, hb, 6); ctx.fillStyle = COR.azulClaro; ctx.fill();
    const a = xt + (xr - xt) * acum / total, b = xt + (xr - xt) * (acum + e.dias) / total;
    caixa(ctx, a + 1, yb, Math.max(12, b - a - 2), hb, 6); ctx.fillStyle = COR.azul; ctx.fill();
    acum += e.dias;
    y = yb + hb + 12;
  });
  ctx.fillStyle = COR.tinta; fonte(ctx, 700, 26, f.texto);
  y = escrever(ctx, semViuva(ctx, `Somando as médias, são cerca de ${total} dias úteis: ${emPalavras(total)}.`, W), M, y + 2, 26, 35) + 6;
  ctx.fillStyle = COR.cinza; fonte(ctx, 400, 23, f.texto);
  y = escrever(ctx, semViuva(ctx, NOTA_PRAZOS, W), M, y, 23, 31) + 22;

  // o que não está incluso (o do produto, quando ele tem outro: a extinção)
  ctx.fillStyle = COR.tinta; fonte(ctx, 600, 40, f.titulo);
  ctx.fillText('Não está incluso', M, y + 36);
  y += 50;
  fonte(ctx, 500, 26, f.texto);
  (p.naoIncluso || NAO_INCLUSO).forEach(t => {
    bolinha(ctx, M + 7, y + 17);
    ctx.fillStyle = COR.tinta;
    y = escrever(ctx, semViuva(ctx, t, W - 30), M + 30, y, 26, 34) + 6;
  });
  ctx.fillStyle = COR.cinza; fonte(ctx, 400, 24, f.texto);
  y = escrever(ctx, semViuva(ctx, p.notaNaoIncluso || NOTA_NAO_INCLUSO, W), M, y + 4, 24, 32) + 26;
  return { altura: rodape(ctx, y, f) };
}

// a apresentação no primeiro jeito que cabe nos 1600 px; nenhum cabendo, o mais junto (que caber reduz). Devolve o canvas e
// o jeito (0 a 2)
// a altura da apresentação em cada jeito, sem pintar (num rascunho)
function alturas(o, doc) {
  const rasc = doc.createElement('canvas');
  rasc.width = LARGURA; rasc.height = 10;
  const ctx = rasc.getContext('2d');
  return NIVEIS.map((_, i) => Math.ceil(pintarApresentacao(ctx, { ...o, nivel: i }).altura));
}
function apresentacao(o, doc) {
  let nivel = alturas(o, doc).findIndex(h => h <= ALTURA_MAX);
  if (nivel < 0) nivel = NIVEIS.length - 1;
  return { canvas: desenhar(pintarApresentacao, { ...o, nivel }, doc), nivel };
}
// as alturas da apresentação do produto em cada jeito (pros testes de tela e pra conferir o desenho)
export async function alturasDaApresentacao(produto, opc = {}, doc = document) {
  await carregarFontes(doc);
  return alturas({ ...opc, produto, fontes: opc.fontes || FONTES }, doc);
}

// as imagens do produto, na ordem de mandar: [a apresentação (o passo a passo e a documentação), o orçamento] (canvas de
// 1080 px de largura; a apresentação leva em dataset.nivel o jeito que coube). produto: um de PRODUTOS
// (societario-produtos.js), já com a seleção e o recorte; orcamento: o que dadosDoOrcamento devolve;
// opc: { logo (Image carregada), fontes }
export async function imagensDoProduto(produto, orcamento, opc = {}, doc = document) {
  await carregarFontes(doc);
  const o = { ...opc, produto, fontes: opc.fontes || FONTES };
  const a = apresentacao(o, doc);
  const primeira = caber(a.canvas, doc);
  primeira.dataset.nivel = String(a.nivel);
  return [primeira, caber(desenhar(pintarOrcamento, { ...o, orcamento }, doc), doc)];
}
