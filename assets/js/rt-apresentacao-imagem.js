// ============================================================================
// MACEDO & REIS — Reforma Tributária · as imagens da apresentação pro cliente (18/12/2026). O conteúdo vem pronto de
// rt-apresentacao.js; aqui só se desenha, no visual formal da apresentação do Comparativo tributário (o azul-marinho nos
// títulos, no quadro da resposta e na linha do tempo; o champanhe da logo no caminho da empresa; o bronze escuro no texto de
// destaque sobre o branco; fios finos e nenhuma pílula). Com os números da empresa, quatro imagens:
// 1. a resposta: o quadro do caminho de 2027 e o que a empresa paga por mês em cada caminho, em barras;
// 2. os dois caminhos: o que compõe cada um e o crédito dos clientes empresa;
// 3. para quem a empresa vende: a régua de 0 a 100% das vendas para empresas que aproveitam o crédito, com o ponto em que a
//    conta muda e onde a empresa está hoje;
// 4. o que muda em 2027, numa linha do tempo, com as notas no pé.
// Sem os números (sem simulação, ou sem conclusão), três: a resposta (com o porquê em frases), como funciona a escolha e o
// que muda em 2027. As cores das barras e da régua: o caminho da empresa em champanhe, o outro em cinza-azulado (o par da
// apresentação do Comparativo, conferido no validador de cores); toda barra e toda faixa levam o texto escrito, que é o que
// dispensa a cor como única pista. Todas as imagens têm a mesma altura (a maior, de ALTURA_MIN a 1600 px).
// ============================================================================
import { LARGURA, M, W, COR, FONTES, ESCRITORIO, carregarFontes, fonte, quebrar, semViuva, escrever, caixa, cabecalho, caber } from './imagens-whats.js';
import { brl, pct } from './rt-explicado.js';

export const ALTURA_MIN = 1350;
export const MARINHO = '#1E3554';
export const BRONZE = '#8A6327';
export const COR_ESCOLHIDO = COR.champ;
export const COR_OUTRO = '#C8D3DF';
const OURO_CLARO = '#F1D3A8';
const BRANCO = '#FFFFFF';
const FIO = COR.linha;
const SUAVE = '#F6F8FB';
const ZONA = { dentro: '#DCE4EE', se: '#EEE6D6', fora: '#F3D7AE' };
const RODAPE = 96;
const FOLGA_MAX = 56;
const FOLGA_PASSOS = 150;

// ---------- os desenhos pequenos (os da apresentação do Comparativo) ----------
function barra(ctx, x, y, w, h, cor) {
  const r = Math.max(0, Math.min(4, h / 2, w / 2));
  ctx.beginPath();
  ctx.moveTo(x, y); ctx.lineTo(x + w - r, y); ctx.arcTo(x + w, y, x + w, y + r, r);
  ctx.lineTo(x + w, y + h - r); ctx.arcTo(x + w, y + h, x + w - r, y + h, r); ctx.lineTo(x, y + h); ctx.closePath();
  ctx.fillStyle = cor; ctx.fill();
}
// o "caminho da empresa" ao lado do nome, separado por um fio
function etiqueta(ctx, x, base, f) {
  ctx.fillStyle = FIO; ctx.fillRect(x, base - 18, 2, 22);
  fonte(ctx, 700, 22, f.texto); ctx.fillStyle = BRONZE; ctx.textAlign = 'left';
  ctx.fillText('o caminho da empresa', x + 16, base);
}
// o desenho do título: o círculo azul-marinho com o ano, num aro champanhe
function selo2027(ctx, cx, cy, s, f) {
  ctx.save();
  ctx.strokeStyle = COR_ESCOLHIDO; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(cx, cy, s / 2 - 2, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = MARINHO; ctx.beginPath(); ctx.arc(cx, cy, s / 2 - 12, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = BRANCO; fonte(ctx, 600, Math.round(s * 0.26), f.titulo); ctx.textAlign = 'center';
  ctx.fillText('2027', cx, cy + Math.round(s * 0.09));
  ctx.fillStyle = OURO_CLARO; fonte(ctx, 700, Math.round(s * 0.085), f.texto);
  ctx.fillText('CBS · IBS', cx, cy + Math.round(s * 0.25));
  ctx.textAlign = 'left';
  ctx.restore();
}

// ---------- o que toda imagem tem ----------
function fundo(ctx, o) { ctx.fillStyle = BRANCO; ctx.fillRect(0, 0, LARGURA, o.altura || 6000); }
function topo(ctx, o) {
  const y = cabecalho(ctx, 56, o.logo, o.fontes, null);
  ctx.fillStyle = MARINHO; ctx.fillRect(M, y + 26, W, 2);
  return y + 26 + 2 + 40;
}
function tituloDaPagina(ctx, t, sub, y, f) {
  ctx.fillStyle = MARINHO; fonte(ctx, 600, 54, f.titulo);
  y = escrever(ctx, semViuva(ctx, t, W), M, y, 54, 62) + 8;
  if (!sub) return y;
  ctx.fillStyle = COR.cinza; fonte(ctx, 400, 26, f.texto);
  return escrever(ctx, semViuva(ctx, sub, W), M, y, 26, 36);
}
function fim(ctx, o, y) {
  const f = o.fontes;
  const yr = o.altura ? o.altura - RODAPE : y + 36;
  ctx.fillStyle = FIO; ctx.fillRect(M, yr, W, 2);
  ctx.fillStyle = COR.cinza; fonte(ctx, 500, 20, f.texto); ctx.textAlign = 'left';
  ctx.fillText(ESCRITORIO, M, yr + 42);
  if (o.pagina && o.pagina.total > 1) {
    ctx.fillStyle = MARINHO; fonte(ctx, 700, 20, f.texto); ctx.textAlign = 'right';
    ctx.fillText(o.pagina.n + ' / ' + o.pagina.total, M + W, yr + 42);
    ctx.textAlign = 'left';
  }
  return { altura: yr + RODAPE };
}
function folga(o, n, teto = FOLGA_MAX) {
  if (!o.altura || !o.medida || n < 1) return 0;
  return Math.min(teto, Math.max(0, (o.altura - o.medida) / n));
}
function notasNoPe(o, y, h) { return o.altura ? Math.max(y, o.altura - RODAPE - 36 - h) : y; }
// as notas: o fio e cada nota com o quadradinho azul-marinho; devolve onde terminou
function notas(ctx, o, lista, y) {
  if (!lista || !lista.length) return y;
  const f = o.fontes, xt = M + 24, lt = W - 24;
  const blocos = lista.map(t => { fonte(ctx, 400, 22, f.texto); return semViuva(ctx, t, lt); });
  const h = 2 + 24 + blocos.reduce((t, b) => t + b.length * 31 + 10, 0);
  y = notasNoPe(o, y + 4, h);
  ctx.fillStyle = FIO; ctx.fillRect(M, y, W, 2);
  y += 2 + 24;
  blocos.forEach(b => {
    ctx.fillStyle = MARINHO; ctx.fillRect(M + 2, y + 11, 7, 7);
    ctx.fillStyle = COR.cinza; fonte(ctx, 400, 22, f.texto);
    y = escrever(ctx, b, xt, y, 22, 31) + 10;
  });
  return y;
}
// a lista com o marcador azul-marinho; devolve onde terminou
function lista(ctx, itens, y, f, { tam = 26, alt = 36, x = M, larg = W } = {}) {
  itens.forEach(t => {
    ctx.fillStyle = MARINHO; ctx.fillRect(x + 2, y + Math.round(tam * 0.42), 8, 8);
    ctx.fillStyle = COR.tinta; fonte(ctx, 400, tam, f.texto);
    y = escrever(ctx, semViuva(ctx, t, larg - 28), x + 28, y, tam, alt) + 14;
  });
  return y;
}

// ---------- 1. a resposta ----------
function pintarResposta(ctx, o) {
  const f = o.fontes, a = o.ap, r = a.resposta;
  const ex = folga(o, 2);
  fundo(ctx, o);
  let y = topo(ctx, o);
  const ILUS = 150, larg = W - ILUS - 32, y0 = y;
  ctx.fillStyle = MARINHO; fonte(ctx, 600, 60, f.titulo);
  y = escrever(ctx, semViuva(ctx, a.titulo, larg), M, y, 60, 68) + 10;
  if (a.empresa) { ctx.fillStyle = COR.tinta; fonte(ctx, 700, 30, f.texto); y = escrever(ctx, quebrar(ctx, a.empresa, larg), M, y, 30, 40); }
  if (a.data) { ctx.fillStyle = COR.cinza; fonte(ctx, 500, 24, f.texto); y = escrever(ctx, quebrar(ctx, a.data, larg), M, y + 4, 24, 34); }
  selo2027(ctx, LARGURA - M - ILUS / 2, y0 + ILUS / 2, ILUS, f);
  y = Math.max(y, y0 + ILUS) + 36 + ex;

  // o quadro azul-marinho
  const PAD = 44, xi = M + PAD, li = W - 2 * PAD, DIV = 26;
  fonte(ctx, 600, 58, f.titulo); const ln = quebrar(ctx, r.nome, li);
  fonte(ctx, 600, 44, f.titulo); const ld = r.destaque ? semViuva(ctx, r.destaque, li) : [];
  fonte(ctx, 500, 27, f.texto); const lf = semViuva(ctx, r.frase, li);
  const h = PAD + 30 + 12 + ln.length * 66 + (ld.length ? DIV + 2 + DIV + ld.length * 52 + 6 : 10) + lf.length * 38 + PAD - 4;
  caixa(ctx, M, y, W, h, 14); ctx.fillStyle = MARINHO; ctx.fill();
  let yy = y + PAD;
  ctx.fillStyle = OURO_CLARO; fonte(ctx, 600, 24, f.texto); ctx.textAlign = 'left';
  ctx.fillText(r.selo, xi, yy + 22);
  yy += 30 + 12;
  ctx.fillStyle = BRANCO; fonte(ctx, 600, 58, f.titulo);
  yy = escrever(ctx, ln, xi, yy, 58, 66);
  if (ld.length) {
    yy += DIV;
    ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.fillRect(xi, yy, li, 2);
    yy += 2 + DIV;
    ctx.fillStyle = COR_ESCOLHIDO; fonte(ctx, 600, 44, f.titulo);
    yy = escrever(ctx, ld, xi, yy, 44, 52) + 6;
  } else yy += 10;
  ctx.fillStyle = 'rgba(255,255,255,0.88)'; fonte(ctx, 500, 27, f.texto);
  escrever(ctx, lf, xi, yy, 27, 38);
  y += h + 46 + ex;

  if (a.barras) {
    // o que a empresa paga em cada caminho: o nome, a barra e o valor alinhado à direita
    ctx.fillStyle = MARINHO; fonte(ctx, 600, 36, f.titulo);
    y = escrever(ctx, quebrar(ctx, a.barras.titulo, W), M, y, 36, 44) + 2;
    ctx.fillStyle = COR.cinza; fonte(ctx, 400, 24, f.texto);
    y = escrever(ctx, quebrar(ctx, a.barras.sub, W), M, y, 24, 33) + 26;
    const VAL = 250, BW = W - VAL - 24;
    const max = Math.max(0.01, ...a.barras.linhas.map(l => l.valor));
    a.barras.linhas.forEach(l => {
      ctx.fillStyle = COR.tinta; fonte(ctx, 700, 28, f.texto); ctx.textAlign = 'left';
      ctx.fillText(l.rotulo, M, y + 26);
      if (l.escolhido) etiqueta(ctx, M + ctx.measureText(l.rotulo).width + 16, y + 25, f);
      y += 40;
      barra(ctx, M, y, Math.max(8, BW * Math.max(0, l.valor) / max), 34, l.escolhido ? COR_ESCOLHIDO : COR_OUTRO);
      ctx.fillStyle = COR.tinta; fonte(ctx, 700, 30, f.texto); ctx.textAlign = 'right';
      ctx.fillText(brl(l.valor), M + W, y + 28);
      ctx.textAlign = 'left';
      y += 34 + 28;
    });
  } else if (a.porque && a.porque.length) {
    ctx.fillStyle = MARINHO; fonte(ctx, 600, 36, f.titulo);
    y = escrever(ctx, quebrar(ctx, 'Por que este caminho', W), M, y, 36, 44) + 22;
    y = lista(ctx, a.porque, y, f);
  }
  return fim(ctx, o, y);
}

// ---------- 2. os dois caminhos ----------
function cartaoCaminho(ctx, c, y, f, rotuloCliente, porMes) {
  const PAD = 30, xi = M + PAD, li = W - 2 * PAD;
  // a altura: o nome, a frase, as linhas, o total e o crédito dos clientes
  const h = PAD + 38 + 8 + 32 + 14 + c.linhas.length * 40 + 14 + 2 + 14 + 44 + 14 + 2 + 14 + 40 + PAD - 10;
  caixa(ctx, M, y, W, h, 12);
  ctx.fillStyle = c.escolhido ? '#FFFBF5' : SUAVE; ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = c.escolhido ? COR_ESCOLHIDO : FIO; ctx.stroke();
  if (c.escolhido) { ctx.fillStyle = COR_ESCOLHIDO; ctx.fillRect(M, y + 12, 6, h - 24); }
  let yy = y + PAD;
  ctx.fillStyle = MARINHO; fonte(ctx, 600, 34, f.titulo); ctx.textAlign = 'left';
  ctx.fillText(c.rotulo, xi, yy + 30);
  if (c.escolhido) { fonte(ctx, 600, 34, f.titulo); etiqueta(ctx, xi + ctx.measureText(c.rotulo).width + 16, yy + 29, f); }
  yy += 38 + 8;
  ctx.fillStyle = COR.cinza; fonte(ctx, 400, 23, f.texto); ctx.fillText(c.sub, xi, yy + 22);
  yy += 32 + 14;
  c.linhas.forEach(l => {
    ctx.fillStyle = COR.tinta; fonte(ctx, 500, 25, f.texto); ctx.textAlign = 'left';
    ctx.fillText(l.rotulo, xi, yy + 26);
    ctx.textAlign = 'right';
    ctx.fillText((l.valor < 0 ? '− ' : '') + brl(Math.abs(l.valor)), xi + li, yy + 26);
    ctx.textAlign = 'left';
    yy += 40;
  });
  yy += 14; ctx.fillStyle = FIO; ctx.fillRect(xi, yy, li, 2); yy += 2 + 14;
  ctx.fillStyle = COR.tinta; fonte(ctx, 700, 28, f.texto);
  ctx.fillText('A empresa paga ' + porMes, xi, yy + 32);
  ctx.textAlign = 'right'; fonte(ctx, 700, 32, f.texto); ctx.fillText(brl(c.total), xi + li, yy + 32); ctx.textAlign = 'left';
  yy += 44 + 14; ctx.fillStyle = FIO; ctx.fillRect(xi, yy, li, 2); yy += 2 + 14;
  ctx.fillStyle = COR.cinza; fonte(ctx, 500, 23, f.texto);
  ctx.fillText(rotuloCliente, xi, yy + 28);
  ctx.textAlign = 'right'; fonte(ctx, 700, 25, f.texto); ctx.fillStyle = COR.tinta; ctx.fillText(brl(c.cliente), xi + li, yy + 28); ctx.textAlign = 'left';
  return y + h;
}
function pintarCaminhos(ctx, o) {
  const f = o.fontes, c = o.ap.caminhos;
  const ex = folga(o, 2);
  fundo(ctx, o);
  let y = topo(ctx, o);
  y = tituloDaPagina(ctx, 'Os dois caminhos', 'O que a empresa paga ' + c.porMes + ' em cada um, de janeiro a junho de 2027.', y, f) + 34;
  y = cartaoCaminho(ctx, c.dentro, y, f, c.rotuloCliente, c.porMes) + 28 + ex;
  y = cartaoCaminho(ctx, c.fora, y, f, c.rotuloCliente, c.porMes) + 34 + ex;
  ctx.fillStyle = COR.tinta; fonte(ctx, 600, 27, f.texto);
  y = escrever(ctx, semViuva(ctx, c.fecho, W), M, y, 27, 38) + 6;
  y = notas(ctx, o, o.ap.notas.slice(0, 1), y + 20);
  return fim(ctx, o, y);
}

// ---------- 2'. como funciona a escolha (sem os números) ----------
function pintarEscolha(ctx, o) {
  const f = o.fontes, e = o.ap.escolha;
  const ex = folga(o, 2);
  fundo(ctx, o);
  let y = topo(ctx, o);
  y = tituloDaPagina(ctx, e.titulo, e.sub, y, f) + 34;
  e.lados.forEach((ld, i) => {
    const PAD = 30, xi = M + PAD, li = W - 2 * PAD;
    fonte(ctx, 400, 25, f.texto);
    const linhas = ld.itens.map(t => semViuva(ctx, t, li - 28));
    const h = PAD + 40 + 18 + linhas.reduce((t, l) => t + l.length * 35 + 12, 0) + PAD - 12;
    caixa(ctx, M, y, W, h, 12);
    ctx.fillStyle = ld.escolhido ? '#FFFBF5' : SUAVE; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = ld.escolhido ? COR_ESCOLHIDO : FIO; ctx.stroke();
    if (ld.escolhido) { ctx.fillStyle = COR_ESCOLHIDO; ctx.fillRect(M, y + 12, 6, h - 24); }
    let yy = y + PAD;
    ctx.fillStyle = MARINHO; fonte(ctx, 600, 34, f.titulo); ctx.textAlign = 'left';
    ctx.fillText(ld.rotulo, xi, yy + 30);
    if (ld.escolhido) { fonte(ctx, 600, 34, f.titulo); etiqueta(ctx, xi + ctx.measureText(ld.rotulo).width + 16, yy + 29, f); }
    yy += 40 + 18;
    linhas.forEach(l => {
      ctx.fillStyle = MARINHO; ctx.fillRect(xi + 2, yy + 11, 8, 8);
      ctx.fillStyle = COR.tinta; fonte(ctx, 400, 25, f.texto);
      yy = escrever(ctx, l, xi + 28, yy, 25, 35) + 12;
    });
    y += h + (i ? 34 : 28) + ex;
  });
  ctx.fillStyle = MARINHO; fonte(ctx, 600, 32, f.titulo);
  y = escrever(ctx, quebrar(ctx, 'Quando cada caminho compensa', W), M, y, 32, 40) + 14;
  ctx.fillStyle = COR.tinta; fonte(ctx, 400, 26, f.texto);
  y = escrever(ctx, semViuva(ctx, e.quando, W), M, y, 26, 37);
  y = notas(ctx, o, o.ap.notas.filter(n => !/^Valores/.test(n)).slice(0, 0), y + 20);
  return fim(ctx, o, y);
}

// ---------- 3. para quem a empresa vende ----------
const SENTIDO = { dentro: 'ficar com tudo no DAS sai mais em conta', se: 'por fora custa mais, e o crédito a mais dos clientes empresa pode compensar', fora: 'pagar a CBS e o IBS por fora sai mais em conta' };
// onde escrever o nome de uma faixa da régua sem passar pela linha de hoje (que atravessa a régua): no meio da faixa, ou do
// lado da linha em que couber; sem lugar, o nome fica só na legenda embaixo. Devolve o centro do texto, ou null
export function lugarDoNome(a, b, w, xh, folgaLado = 14) {
  const cabe = (de, ate) => ate - de >= w + 2 * folgaLado;
  const meio = (a + b) / 2;
  const livre = xh < a || xh > b || xh < meio - w / 2 - folgaLado || xh > meio + w / 2 + folgaLado;
  if (cabe(a, b) && livre) return meio;
  if (xh >= a && xh <= b) {
    if (cabe(a, xh - 2)) return (a + xh - 2) / 2;
    if (cabe(xh + 2, b)) return (xh + 2 + b) / 2;
  }
  return null;
}
function pintarDecide(ctx, o) {
  const f = o.fontes, d = o.ap.decide;
  const ex = folga(o, 3, 90);
  fundo(ctx, o);
  let y = topo(ctx, o);
  y = tituloDaPagina(ctx, 'Para quem a empresa vende', 'É o que mais decide a conta: quanto das vendas vai para empresas que aproveitam o crédito da CBS e do IBS.', y, f) + 60 + ex;
  // a régua: de 0 a 100%, as faixas com o nome escrito, a linha de cada virada e o ponto de hoje
  const x0 = M, rw = W, RH = 86, xp = p => x0 + rw * Math.max(0, Math.min(100, p)) / 100;
  // o ponto de hoje, em cima: o rótulo e o triângulo
  const xh = xp(d.hoje);
  ctx.fillStyle = MARINHO; fonte(ctx, 700, 24, f.texto);
  const th = 'A empresa hoje: ' + pct(d.hoje);
  const tw = ctx.measureText(th).width;
  const tx = Math.max(M, Math.min(M + W - tw, xh - tw / 2));
  ctx.textAlign = 'left'; ctx.fillText(th, tx, y);
  y += 16;
  ctx.beginPath(); ctx.moveTo(xh - 13, y); ctx.lineTo(xh + 13, y); ctx.lineTo(xh, y + 18); ctx.closePath(); ctx.fill();
  y += 26;
  const yr = y;
  d.faixas.forEach(z => {
    const a = xp(z.de), b = xp(z.ate);
    ctx.fillStyle = ZONA[z.k] || ZONA.dentro; ctx.fillRect(a, yr, Math.max(1, b - a), RH);
  });
  ctx.lineWidth = 2; ctx.strokeStyle = FIO; ctx.strokeRect(x0, yr, rw, RH);
  // o nome de cada faixa, onde couber sem passar pela linha de hoje
  d.faixas.forEach(z => {
    const a = xp(z.de), b = xp(z.ate);
    fonte(ctx, 700, 22, f.texto);
    const w = ctx.measureText(z.rotulo).width;
    const cx = lugarDoNome(a, b, w, xh);
    if (cx != null) { ctx.fillStyle = COR.tinta; ctx.textAlign = 'center'; ctx.fillText(z.rotulo, cx, yr + RH / 2 + 8); ctx.textAlign = 'left'; }
  });
  // a linha de hoje atravessa a régua
  ctx.fillStyle = MARINHO; ctx.fillRect(xh - 2, yr, 4, RH);
  // as viradas, embaixo da régua
  let yv = yr + RH;
  d.viradas.forEach(v => {
    const xv = xp(v.em);
    ctx.fillStyle = BRONZE; ctx.fillRect(xv - 1.5, yr - 6, 3, RH + 18);
    fonte(ctx, 700, 22, f.texto); ctx.fillStyle = BRONZE;
    const t = 'a conta muda em ' + pct(v.em), w = ctx.measureText(t).width;
    ctx.fillText(t, Math.max(M, Math.min(M + W - w, xv - w / 2)), yr + RH + 44);
    yv = yr + RH + 44;
  });
  // o eixo
  y = yv + 30;
  ctx.fillStyle = COR.cinza; fonte(ctx, 500, 21, f.texto);
  ctx.textAlign = 'left'; ctx.fillText('0%: só consumidor final', M, y + 18);
  ctx.textAlign = 'right'; ctx.fillText('100%: só empresas', M + W, y + 18); ctx.textAlign = 'left';
  y += 18 + 46 + ex;
  // a legenda das faixas (a cor nunca é a única pista: o nome também vai escrito), cada uma quebrando na largura
  const presentes = [...new Set(d.faixas.map(z => z.k))];
  presentes.forEach(k => {
    const z = d.faixas.find(x => x.k === k);
    ctx.fillStyle = ZONA[k]; ctx.fillRect(M, y + 4, 26, 26); ctx.lineWidth = 1.5; ctx.strokeStyle = FIO; ctx.strokeRect(M, y + 4, 26, 26);
    ctx.fillStyle = COR.tinta; fonte(ctx, 500, 24, f.texto);
    y = escrever(ctx, semViuva(ctx, comMaiuscula(z.rotulo) + ': ' + SENTIDO[k] + '.', W - 42), M + 42, y + 6, 24, 34) + 8;
  });
  y += 20 + ex;
  ctx.fillStyle = COR.tinta; fonte(ctx, 600, 27, f.texto);
  y = escrever(ctx, semViuva(ctx, d.frase, W), M, y, 27, 38) + 18;
  ctx.fillStyle = COR.cinza; fonte(ctx, 400, 24, f.texto);
  y = escrever(ctx, semViuva(ctx, 'O consumidor final e as empresas do Simples que ficam com tudo no DAS não aproveitam o crédito: para elas, os dois caminhos são iguais.', W), M, y, 24, 34);
  return fim(ctx, o, y);
}
const comMaiuscula = t => (t ? t.charAt(0).toUpperCase() + t.slice(1) : t);

// ---------- 4. o que muda em 2027 ----------
function pintarPassos(ctx, o) {
  const f = o.fontes, a = o.ap;
  const ex = folga(o, a.passos.length - 1, FOLGA_PASSOS);
  fundo(ctx, o);
  let y = topo(ctx, o);
  y = tituloDaPagina(ctx, 'O que muda em 2027', 'E os próximos passos.', y, f) + 36;
  const R = 26, cx = M + R, x0 = M + 2 * R + 28, lt = M + W - x0;
  const centros = [];
  a.passos.forEach((p, i) => {
    centros.push(y + R);
    let ye = y + 2;
    if (p.quando) { ctx.fillStyle = BRONZE; fonte(ctx, 700, 22, f.texto); ctx.textAlign = 'left'; ctx.fillText(p.quando, x0, ye + 20); ye += 32; }
    ctx.fillStyle = COR.tinta; fonte(ctx, 700, 30, f.texto);
    ye = escrever(ctx, quebrar(ctx, p.titulo, lt), x0, ye, 30, 38) + 4;
    ctx.fillStyle = COR.cinza; fonte(ctx, 400, 24, f.texto);
    ye = escrever(ctx, semViuva(ctx, p.texto, lt), x0, ye, 24, 33);
    ctx.fillStyle = MARINHO; ctx.beginPath(); ctx.arc(cx, y + R, R, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = BRANCO; fonte(ctx, 600, 28, f.titulo); ctx.textAlign = 'center';
    ctx.fillText(String(i + 1), cx, y + R + 10);
    ctx.textAlign = 'left';
    y = Math.max(ye, y + 2 * R) + 30 + (i < a.passos.length - 1 ? ex : 0);
  });
  ctx.fillStyle = FIO;
  for (let i = 0; i < centros.length - 1; i++) ctx.fillRect(cx - 1.5, centros[i] + R + 8, 3, centros[i + 1] - centros[i] - 2 * R - 16);
  y = notas(ctx, o, a.notas, y);
  return fim(ctx, o, y);
}

// as que vão, na ordem de mandar: com os números, quatro; sem eles, três
export function pintoresDa(ap) {
  return ap && ap.comNumeros ? [pintarResposta, pintarCaminhos, pintarDecide, pintarPassos] : [pintarResposta, pintarEscolha, pintarPassos];
}

// as imagens da apresentação (canvas de 1080 px de largura, todas da mesma altura). ap: o que apresentacaoDoCaso devolve;
// opc: { logo (Image carregada), fontes }
export async function imagensDaApresentacao(ap, opc = {}, doc = document) {
  await carregarFontes(doc);
  const o = { ...opc, ap, fontes: opc.fontes || FONTES };
  const pintores = pintoresDa(ap);
  const n = pintores.length;
  const pagina = i => ({ n: i + 1, total: n });
  const alturas = pintores.map((p, i) => {
    const rasc = doc.createElement('canvas');
    rasc.width = LARGURA; rasc.height = 10;
    return p(rasc.getContext('2d'), { ...o, pagina: pagina(i) }).altura;
  });
  const H = Math.max(ALTURA_MIN, Math.ceil(Math.max(...alturas)));
  return pintores.map((p, i) => {
    const c = doc.createElement('canvas');
    c.width = LARGURA; c.height = H;
    p(c.getContext('2d'), { ...o, pagina: pagina(i), altura: H, medida: alturas[i] });
    return caber(c, doc);
  });
}
