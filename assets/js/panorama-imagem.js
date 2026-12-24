// ============================================================================
// MACEDO & REIS — As imagens do panorama da empresa (22/12/2026): o material da reunião que cada plano de contabilidade
// promete, no jeito que o Samuel pediu pro que vai ao cliente ("de forma bem ilustrada, com imagens por exemplo, e não só
// coisas escritas", sem "que deixe de ser algo formal"). O conteúdo vem pronto de panorama.js; aqui só se desenha. Até
// sete, na ordem de mandar, só as que têm dado (p.imagens):
// 1. as vendas: o total no quadro azul-marinho, a comparação com o ano anterior e os meses como uma serra, com a bandeira
//    no melhor deles e a serra do ano anterior atrás (menos de 6 meses: barras);
// 2. de cada R$ 100 vendidos: uma nota de R$ 100 cortada nas partes, e a tabela de cada uma;
// 3. os impostos pagos: o total, cada tipo, as guias pagas com multa e o medidor do limite do Simples;
// 4. a equipe: as pessoas, quem entrou e quem saiu, e o custo;
// 5. o trabalho do escritório: uma estante, com o que foi feito pela empresa em pé em cada prateleira;
// 6. a situação: a lista do que está em dia e do que pede atenção, e os próximos passos numa linha do tempo;
// 7. o caminho do ano: o trabalho que corre o ano todo e, na estrada, cada mês com o que tem data (24/12/2026).
// A primeira leva a capa (o título, a empresa, o período e a loja), seja ela qual for; as outras levam a empresa e o período
// no alto, pra cada imagem se explicar sozinha quando for encaminhada.
// O visual formal é o da apresentação do Comparativo e da Reforma: o azul-marinho nos títulos, no quadro e na linha do
// tempo, o champanhe da logo no destaque, o bronze nas datas, fios finos no lugar das caixas. As cores das partes dos R$ 100
// (COR_PARTE) foram conferidas com o validador de cores do dataviz (o par vizinho separa para os daltônicos e para quem
// enxerga todas as cores); "o que sobra" é o cinza neutro, e toda parte leva o nome e o valor escritos.
// Todas têm a mesma altura (a maior, de ALTURA_MIN a 1600 px), e a sobra de cada uma vai entre os blocos (folga). O caminho do
// ano, que costuma ser a mais alta, tem a dele: não estica as outras.
// ============================================================================
import { LARGURA, ALTURA_MAX, M, W, COR, FONTES, ESCRITORIO, carregarFontes, fonte, quebrar, semViuva, escrever, caixa, marca, cabecalho, caber } from './imagens-whats.js';
import { MAPA, ret, circ, traco, em, arvore, loja } from './societario-produtos-imagem.js';
import { reais, porcento, valorCurto, mesCurto, mesExtenso, noPeriodo, PERTO_DO_LIMITE } from './panorama.js';

export const ALTURA_MIN = 1350;
export const MARINHO = '#1E3554';
export const BRONZE = '#8A6327';
export const COR_PARTE = { compras: '#2C5A96', servicos: '#649AD9', equipe: '#E3A75F', impostos: '#9A6414', resto: '#C8D3DF' };
const PARTE_CLARA = new Set(['servicos', 'equipe', 'resto']);   // nelas, o desenho da nota vai em azul-marinho
const OURO_CLARO = '#F1D3A8';           // o texto pequeno sobre o marinho (8,6:1)
const BRANCO = '#FFFFFF';
const SUAVE = '#F6F8FB';
const FIO = COR.linha;
const SERRA = COR.azulEscuro;           // as vendas do período
const SERRA_ANTES = '#E1E7EE', BORDA_ANTES = '#8390A0';     // as do ano anterior
const TRILHO = '#DFE7F0', TRILHO_FIM = '#F3D7AE';               // o medidor: até 80% do limite e os últimos 20%
const RODAPE = 96;
const FOLGA_MAX = 56;
export const MIN_SERRA = 6;             // com menos meses, barras
export const MAX_FIGURAS = 30;          // a equipe maior que isso: cada figura representa mais de uma pessoa

// ---------- escrever ----------
// uma linha só, na linha de base dada
function frase(ctx, t, x, base, { peso = 400, tam = 24, cor = COR.tinta, fam, alinhar = 'left' }) {
  fonte(ctx, peso, tam, fam); ctx.fillStyle = cor; ctx.textAlign = alinhar;
  ctx.fillText(t, x, base);
  const w = ctx.measureText(t).width;
  ctx.textAlign = 'left';
  return w;
}
// um texto quebrado na largura, a partir do topo; devolve onde terminou
function paragrafo(ctx, t, x, y, larg, { peso = 400, tam = 24, alt = 33, cor = COR.tinta, fam }) {
  if (!t) return y;
  fonte(ctx, peso, tam, fam); ctx.fillStyle = cor; ctx.textAlign = 'left';
  return escrever(ctx, semViuva(ctx, t, larg), x, y, tam, alt);
}
const altura = (ctx, t, larg, { peso = 400, tam = 24, alt = 33, fam }) => { fonte(ctx, peso, tam, fam); return semViuva(ctx, t, larg).length * alt; };
// o que cabe numa linha, com as reticências
function cortado(ctx, t, larg) {
  const s = String(t || '');
  if (ctx.measureText(s).width <= larg) return s;
  let k = s.length;
  while (k > 1 && ctx.measureText(s.slice(0, k).trimEnd() + '…').width > larg) k--;
  return s.slice(0, k).trimEnd() + '…';
}
/** O valor pra tabela dos meses, sem o R$: "81 mil", "1,23 mi", "940". */
export const curtinho = v => (v >= 999500 ? (v / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 2 }) + ' mi'
  : v >= 1000 ? Math.round(v / 1000).toLocaleString('pt-BR') + ' mil' : Math.round(v || 0).toLocaleString('pt-BR'));
const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

// ---------- o que toda imagem tem ----------
function fundo(ctx, o) { ctx.fillStyle = BRANCO; ctx.fillRect(0, 0, LARGURA, o.altura || 6000); }
function topo(ctx, o) {
  const f = o.fontes, p = o.p;
  const y = cabecalho(ctx, 56, o.logo, f, null);
  if (o.pagina.n > 1) {
    fonte(ctx, 700, 22, f.texto);
    if (p.empresa) frase(ctx, cortado(ctx, p.empresa, 560), M + W, 56 + 32, { peso: 700, tam: 22, cor: COR.tinta, fam: f.texto, alinhar: 'right' });
    frase(ctx, p.periodo.titulo, M + W, 56 + 62, { peso: 500, tam: 20, cor: COR.cinza, fam: f.texto, alinhar: 'right' });
  }
  ctx.fillStyle = MARINHO; ctx.fillRect(M, y + 26, W, 2);
  return y + 26 + 2 + 40;
}
// a capa, na primeira imagem: o título, a empresa e o período, com a loja à direita
function capa(ctx, o, y) {
  const f = o.fontes, p = o.p, LOJA = 214, larg = W - LOJA - 28, y0 = y;
  y = paragrafo(ctx, p.titulo, M, y, larg, { peso: 600, tam: 58, alt: 66, cor: MARINHO, fam: f.titulo }) + 8;
  y = paragrafo(ctx, p.empresa, M, y, larg, { peso: 700, tam: 30, alt: 40, cor: COR.tinta, fam: f.texto }) + 4;
  y = paragrafo(ctx, p.periodo.titulo, M, y, larg, { peso: 500, tam: 25, alt: 34, cor: COR.cinza, fam: f.texto });
  em(ctx, LARGURA - M - 184, y0 + 4, 0.66, () => { arvore(ctx, -10, 160, 1.4); loja(ctx, f); });
  return Math.max(y, y0 + 138);
}
function subtitulo(ctx, t, sub, y, f) {
  y = paragrafo(ctx, t, M, y, W, { peso: 600, tam: 36, alt: 44, cor: MARINHO, fam: f.titulo }) + 2;
  return paragrafo(ctx, sub, M, y, W, { peso: 400, tam: 24, alt: 33, cor: COR.cinza, fam: f.texto });
}
// o começo da página: na primeira, a capa e, embaixo dela, o assunto; nas outras, o assunto é o título, com o desenho à
// direita (desenho(ctx, x, y, f): 160 x 120 px)
function comeco(ctx, o, t, sub, desenho = null) {
  const f = o.fontes;
  fundo(ctx, o);
  let y = topo(ctx, o);
  if (o.pagina.n === 1) return subtitulo(ctx, t, sub, capa(ctx, o, y) + 38, f);
  const y0 = y, larg = desenho ? W - 200 : W;
  y = paragrafo(ctx, t, M, y, larg, { peso: 600, tam: 52, alt: 60, cor: MARINHO, fam: f.titulo }) + 6;
  y = paragrafo(ctx, sub, M, y, larg, { peso: 400, tam: 26, alt: 36, cor: COR.cinza, fam: f.texto });
  if (desenho) { desenho(ctx, LARGURA - M - 160, y0, f); y = Math.max(y, y0 + 124); }
  return y;
}
function fim(ctx, o, y) {
  const f = o.fontes;
  const yr = o.altura ? o.altura - RODAPE : y + 36;
  ctx.fillStyle = FIO; ctx.fillRect(M, yr, W, 2);
  frase(ctx, ESCRITORIO, M, yr + 42, { peso: 500, tam: 20, cor: COR.cinza, fam: f.texto });
  if (o.pagina.total > 1) frase(ctx, `${o.pagina.n} / ${o.pagina.total}`, M + W, yr + 42, { peso: 700, tam: 20, cor: MARINHO, fam: f.texto, alinhar: 'right' });
  return { altura: yr + RODAPE };
}
// a sobra de altura, repartida entre os vãos (só quando pinta: a primeira passada mede)
function folga(o, n, teto = FOLGA_MAX) {
  if (!o.altura || !o.medida || n < 1) return 0;
  return Math.min(teto, Math.max(0, (o.altura - o.medida) / n));
}
// as notas no pé da página, logo acima do rodapé
function notas(ctx, o, lista, y) {
  const f = o.fontes, ls = (lista || []).filter(Boolean);
  if (!ls.length) return y;
  const est = { peso: 400, tam: 22, alt: 31, cor: COR.cinza, fam: f.texto };
  const h = 2 + 22 + ls.reduce((s, t) => s + altura(ctx, t, W - 24, est) + 8, 0);
  y = o.altura ? Math.max(y, o.altura - RODAPE - 32 - h) : y;
  ctx.fillStyle = FIO; ctx.fillRect(M, y, W, 2);
  y += 2 + 22;
  ls.forEach(t => { ctx.fillStyle = MARINHO; ctx.fillRect(M + 2, y + 11, 7, 7); y = paragrafo(ctx, t, M + 24, y, W - 24, est) + 8; });
  return y;
}
// o quadro azul-marinho: à esquerda, o número principal e a frase dele; à direita, até dois números menores
function quadro(ctx, y, f, { rotulo, valor, destaque = '', lados = [] }) {
  const PAD = 38, xi = M + PAD, xd = M + Math.round(W * 0.6), li = (lados.length ? xd - 36 : M + W - PAD) - xi;
  fonte(ctx, 600, 60, f.titulo); const lv = quebrar(ctx, valor, li);
  fonte(ctx, 600, 27, f.texto); const ld = destaque ? semViuva(ctx, destaque, li) : [];
  const hEsq = 40 + lv.length * 66 + (ld.length ? 10 + ld.length * 37 : 0), hDir = lados.length * 78 + Math.max(0, lados.length - 1) * 16;
  const h = PAD + Math.max(hEsq, hDir) + PAD - 6;
  caixa(ctx, M, y, W, h, 14); ctx.fillStyle = MARINHO; ctx.fill();
  let yy = y + PAD;
  frase(ctx, rotulo, xi, yy + 20, { peso: 600, tam: 23, cor: OURO_CLARO, fam: f.texto });
  yy += 40;
  ctx.fillStyle = BRANCO; fonte(ctx, 600, 60, f.titulo); yy = escrever(ctx, lv, xi, yy, 60, 66);
  if (ld.length) { ctx.fillStyle = COR.champ; fonte(ctx, 600, 27, f.texto); escrever(ctx, ld, xi, yy + 10, 27, 37); }
  if (lados.length) {
    ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.fillRect(xd - 2, y + PAD, 2, h - 2 * PAD);
    let yd = y + PAD + Math.max(0, (h - 2 * PAD - hDir) / 2);
    lados.forEach(l => {
      frase(ctx, l.rotulo, xd + 30, yd + 20, { peso: 600, tam: 22, cor: OURO_CLARO, fam: f.texto });
      frase(ctx, l.valor, xd + 30, yd + 62, { peso: 700, tam: 34, cor: BRANCO, fam: f.texto });
      yd += 94;
    });
  }
  return y + h;
}
// a barra: reta no começo (a linha de base), com a ponta do valor levemente arredondada
function barra(ctx, x, y, w, h, cor) {
  const r = Math.max(0, Math.min(4, h / 2, w / 2));
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w - r, y); ctx.arcTo(x + w, y, x + w, y + r, r);
  ctx.lineTo(x + w, y + h - r); ctx.arcTo(x + w, y + h, x + w - r, y + h, r); ctx.lineTo(x, y + h); ctx.closePath();
  ctx.fillStyle = cor; ctx.fill();
}
function coluna(ctx, x, base, w, h, cor) {
  const r = Math.max(0, Math.min(4, w / 2, h / 2)), y = base - h;
  ctx.beginPath(); ctx.moveTo(x, base); ctx.lineTo(x, y + r); ctx.arcTo(x, y, x + r, y, r);
  ctx.lineTo(x + w - r, y); ctx.arcTo(x + w, y, x + w, y + r, r); ctx.lineTo(x + w, base); ctx.closePath();
  ctx.fillStyle = cor; ctx.fill();
}

// ---------- 1. as vendas ----------
// a bandeira no pico do melhor mês, com o mês e o valor ao lado (do lado em que cabem)
function bandeira(ctx, x, y, m, f) {
  const nome = mesExtenso(m.c).replace(/ de \d{4}$/, ''), valor = valorCurto(m.v);
  fonte(ctx, 700, 26, f.texto); const wv = ctx.measureText(valor).width;
  fonte(ctx, 500, 20, f.texto); const w = Math.max(wv, ctx.measureText(nome).width);
  const lado = x + 46 + w <= M + W ? 1 : -1, y1 = y - 62;
  traco(ctx, x, y, x, y1, 3, MARINHO);
  ctx.beginPath(); ctx.moveTo(x, y1); ctx.lineTo(x + lado * 34, y1 + 11); ctx.lineTo(x, y1 + 22); ctx.closePath();
  ctx.fillStyle = COR.champ; ctx.fill(); ctx.strokeStyle = MARINHO; ctx.lineWidth = 2.5; ctx.lineJoin = 'round'; ctx.stroke();
  circ(ctx, x, y, 7, COR.champ, 3, MARINHO);
  const xt = x + lado * 46, alinhar = lado > 0 ? 'left' : 'right';
  frase(ctx, nome, xt, y1 + 14, { peso: 500, tam: 20, cor: COR.cinza, fam: f.texto, alinhar });
  frase(ctx, valor, xt, y1 + 42, { peso: 700, tam: 26, cor: MARINHO, fam: f.texto, alinhar });
}
// uma serra: a área embaixo da linha dos meses; o mês sem o valor abre um vão
function trechosDe(pts) {
  const trechos = [[]];
  pts.forEach(p => { if (p) trechos[trechos.length - 1].push(p); else trechos.push([]); });
  return trechos.filter(t => t.length);
}
function serra(ctx, pts, base, cheia) {
  trechosDe(pts).filter(t => t.length > 1).forEach(t => {
    ctx.beginPath(); ctx.moveTo(t[0].x, base); t.forEach(p => ctx.lineTo(p.x, p.y)); ctx.lineTo(t[t.length - 1].x, base); ctx.closePath();
    ctx.fillStyle = cheia; ctx.fill();
  });
}
function linhaDaSerra(ctx, pts, cor, lw) {
  trechosDe(pts).forEach(t => {
    if (t.length === 1) { circ(ctx, t[0].x, t[0].y, lw + 1, cor); return; }
    ctx.beginPath(); t.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.strokeStyle = cor; ctx.lineWidth = lw; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.stroke();
  });
}
function pintarVendas(ctx, o) {
  const f = o.fontes, p = o.p, v = p.vendas, c = v.comparacao, ex = folga(o, 3, 120);
  fundo(ctx, o);
  let y = topo(ctx, o);
  if (o.pagina.n === 1) y = capa(ctx, o, y) + 34;
  else y = paragrafo(ctx, 'As vendas', M, y, W, { peso: 600, tam: 52, alt: 60, cor: MARINHO, fam: f.titulo }) + 26;
  const melhor = mesExtenso(v.melhor.c).replace(/ de \d{4}$/, '');
  y = quadro(ctx, y, f, { rotulo: 'Vendas ' + noPeriodo(v.de, v.ate), valor: reais(v.total), destaque: c ? c.texto.charAt(0).toUpperCase() + c.texto.slice(1) : '',
    lados: v.meses.length > 1 ? [{ rotulo: 'Média por mês', valor: reais(v.media) }, { rotulo: 'Melhor mês: ' + melhor, valor: reais(v.melhor.v) }] : [] }) + 42 + ex * 0.5;
  if (v.meses.length < 2) return fim(ctx, o, y);

  // mês a mês
  const umAno = v.de.slice(0, 4) === v.ate.slice(0, 4), atual = umAno ? v.ate.slice(0, 4) : 'Período', antes = c ? (/^\d{4}$/.test(c.ref) ? c.ref : 'Antes') : '';
  y = subtitulo(ctx, 'Mês a mês', c ? 'Em azul, as vendas do período; em cinza, as dos mesmos meses do ano anterior.' : 'As vendas de cada mês, em reais.', y, f) + 26;
  const comSerra = v.meses.length >= MIN_SERRA, HC = 300 + ex * 1.4, x0 = M + 104, x1 = M + W - 34, n = v.meses.length;
  const passo = comSerra ? (x1 - x0) / (n - 1) : (x1 - x0) / n, xs = v.meses.map((_, i) => (comSerra ? x0 + i * passo : x0 + (i + 0.5) * passo));
  const max = Math.max(1, ...v.meses.map(m => Math.max(m.v || 0, m.ant || 0)));
  const topoDoMelhor = (v.melhor.v / max) * HC, base = y + Math.max(HC, topoDoMelhor + 70) + 4, alt = x => (x / max) * HC;
  if (comSerra) {
    const pontos = campo => v.meses.map((m, i) => (m[campo] == null ? null : { x: xs[i], y: base - alt(m[campo]) }));
    const g = ctx.createLinearGradient(0, base - HC, 0, base);
    g.addColorStop(0, 'rgba(58,112,180,0.58)'); g.addColorStop(1, 'rgba(58,112,180,0.14)');
    if (c) serra(ctx, pontos('ant'), base, SERRA_ANTES);
    serra(ctx, pontos('v'), base, g);
    if (c) linhaDaSerra(ctx, pontos('ant'), BORDA_ANTES, 3);       // por cima das duas áreas: o ano anterior aparece mesmo quando ficou abaixo
    linhaDaSerra(ctx, pontos('v'), SERRA, 5);
  } else {
    const LB = Math.min(76, passo * 0.34);
    v.meses.forEach((m, i) => {
      const xc = xs[i];
      if (c && m.ant != null) coluna(ctx, xc - LB - 2, base, LB, Math.max(2, alt(m.ant)), COR_PARTE.resto);
      if (m.v != null) coluna(ctx, c ? xc + 2 : xc - LB / 2, base, LB, Math.max(2, alt(m.v)), SERRA);
      if (!c) xs[i] = xc;
    });
  }
  ctx.fillStyle = MARINHO; ctx.fillRect(M, base, W, 2);
  const im = v.meses.findIndex(m => m.c === v.melhor.c), LB2 = Math.min(76, passo * 0.34);
  if (im >= 0) bandeira(ctx, comSerra || !c ? xs[im] : xs[im] + 2 + LB2 / 2, base - topoDoMelhor, v.melhor, f);
  // a tabela dos meses, embaixo de cada ponto
  y = base + 10;
  v.meses.forEach((m, i) => frase(ctx, mesCurto(m.c), xs[i], y + 26, { peso: 700, tam: 22, cor: MARINHO, fam: f.texto, alinhar: 'center' }));
  y += 40;
  const linhaDe = (rot, campo, peso, cor) => {
    frase(ctx, rot, M, y + 24, { peso, tam: 19, cor, fam: f.texto });
    v.meses.forEach((m, i) => frase(ctx, m[campo] == null ? '–' : curtinho(m[campo]), xs[i], y + 24, { peso, tam: 19, cor, fam: f.texto, alinhar: 'center' }));
    y += 32;
  };
  linhaDe(atual, 'v', 700, COR.tinta);
  if (c) linhaDe(antes, 'ant', 500, COR.cinza);
  return fim(ctx, o, y + 4);
}

// ---------- 2. de cada R$ 100 vendidos ----------
// o desenho da nota (a moldura, as ondas, o medalhão e o 100), por cima da cor de cada fatia: clara ou escura
function cedula(ctx, x, y, w, h, f, clara) {
  const tom = a => (clara ? `rgba(30,53,84,${a})` : `rgba(255,255,255,${a})`), cx = x + w / 2, cy = y + h / 2;
  ctx.strokeStyle = tom(clara ? 0.14 : 0.2); ctx.lineWidth = 2;
  for (let k = -4; k <= 4; k++) {
    ctx.beginPath();
    for (let i = 0; i <= w; i += 12) { const yy = cy + k * h * 0.095 + Math.sin(i / 58 + k * 0.7) * h * 0.075; if (i) ctx.lineTo(x + i, yy); else ctx.moveTo(x, yy); }
    ctx.stroke();
  }
  ctx.strokeStyle = tom(0.6); ctx.lineWidth = 3; caixa(ctx, x + 16, y + 16, w - 32, h - 32, 8); ctx.stroke();
  ctx.fillStyle = tom(clara ? 0.12 : 0.2); ctx.beginPath(); ctx.arc(cx, cy, h * 0.33, 0, Math.PI * 2); ctx.fill();
  ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = tom(0.95); ctx.textAlign = 'center'; fonte(ctx, 600, Math.round(h * 0.27), f.titulo); ctx.fillText('100', cx, cy + h * 0.095);
  fonte(ctx, 600, Math.round(h * 0.13), f.titulo);
  ctx.textAlign = 'left'; ctx.fillText('100', x + 34, y + 34 + h * 0.1);
  ctx.textAlign = 'right'; ctx.fillText('100', x + w - 34, y + h - 34);
  ctx.textAlign = 'left';
}
function nota(ctx, y, h, partes, f) {
  const VAO = 10, util = W - VAO * (partes.length - 1), soma = partes.reduce((s, p) => s + p.reais, 0) || 1;
  let x = M;
  return partes.map((p, i) => {
    const w = util * p.reais / soma, r = Math.min(14, w / 2), e = i === 0 ? r : 2, d = i === partes.length - 1 ? r : 2;
    ctx.save();
    ctx.beginPath(); ctx.moveTo(x + e, y); ctx.arcTo(x + w, y, x + w, y + h, d); ctx.arcTo(x + w, y + h, x, y + h, d); ctx.arcTo(x, y + h, x, y, e); ctx.arcTo(x, y, x + w, y, e); ctx.closePath();
    ctx.clip();
    ctx.fillStyle = COR_PARTE[p.id] || COR_PARTE.resto; ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
    cedula(ctx, M, y, W, h, f, PARTE_CLARA.has(p.id));
    ctx.restore();
    const lugar = { x, w };
    x += w + VAO;
    return lugar;
  });
}
function pintarCem(ctx, o) {
  const f = o.fontes, x = o.p.cem, ex = folga(o, 3);
  let y = comeco(ctx, o, 'De cada R$ 100 vendidos', `Para onde foram as vendas ${noPeriodo(x.de, x.ate)}.`) + 32;
  const H = 280, lugares = nota(ctx, y, H, x.partes, f);
  y += H;
  // quanto de cada fatia, embaixo dela (a fina demais fica só na tabela)
  x.partes.forEach((p, i) => {
    const l = lugares[i];
    if (l.w < 74) return;
    traco(ctx, l.x + l.w / 2, y + 8, l.x + l.w / 2, y + 20, 2, BORDA_ANTES);
    frase(ctx, 'R$ ' + p.reais, l.x + l.w / 2, y + 52, { peso: 700, tam: 28, cor: MARINHO, fam: f.texto, alinhar: 'center' });
  });
  y += 72 + 14 + ex;
  const v = ex * 1.4 / Math.max(1, x.partes.length);
  x.partes.forEach((p, i) => {
    if (i) { ctx.fillStyle = FIO; ctx.fillRect(M, y, W, 2); y += 2 + 16 + v / 2; }
    const y0 = y, xt = M + 48, dir = 250;
    caixa(ctx, M, y + 4, 28, 28, 6); ctx.fillStyle = COR_PARTE[p.id] || COR_PARTE.resto; ctx.fill();
    y = paragrafo(ctx, p.nome, xt, y, W - 48 - dir, { peso: 700, tam: 28, alt: 36, cor: COR.tinta, fam: f.texto });
    y = paragrafo(ctx, p.detalhe, xt, y + 2, W - 48 - dir, { peso: 400, tam: 22, alt: 30, cor: COR.cinza, fam: f.texto });
    frase(ctx, 'R$ ' + p.reais, M + W, y0 + 29, { peso: 700, tam: 34, cor: MARINHO, fam: f.texto, alinhar: 'right' });
    frase(ctx, reais(p.valor) + ' no período', M + W, y0 + 61, { peso: 500, tam: 21, cor: COR.cinza, fam: f.texto, alinhar: 'right' });
    y = Math.max(y, y0 + 70) + 14 + v / 2;
  });
  y = notas(ctx, o, [x.nota], y + 14);
  return fim(ctx, o, y);
}

// ---------- 3. os impostos pagos ----------
// a guia com o código de barras e a moeda
function desenhoDaGuia(ctx, x, y, f) {
  em(ctx, x, y, 1, () => {
    ret(ctx, 6, 2, 108, 116, 8, BRANCO, 3, MARINHO);
    [[24, 66], [38, 46], [52, 58]].forEach(([yy, w]) => ret(ctx, 22, yy, w, 6, 3, FIO, 0));
    [[22, 4], [30, 8], [42, 3], [49, 9], [62, 4], [70, 7], [81, 3], [88, 9]].forEach(([xx, w]) => ret(ctx, xx, 74, w, 28, 0, MARINHO, 0));
    circ(ctx, 122, 86, 31, COR.champ, 3, MARINHO); circ(ctx, 122, 86, 23, null, 2, MARINHO);
    frase(ctx, 'R$', 122, 95, { peso: 700, tam: 24, cor: MARINHO, fam: f.texto, alinhar: 'center' });
  });
}
// o medidor do limite: o arco até o valor, os últimos 20% em champanhe claro e o ponteiro
function medidor(ctx, cx, cy, R, fracao, f) {
  const g = x => Math.PI + Math.PI * Math.min(1, Math.max(0, x)), E = 36;
  const arco = (a, b, cor) => { ctx.beginPath(); ctx.arc(cx, cy, R, a, b); ctx.strokeStyle = cor; ctx.lineWidth = E; ctx.lineCap = 'butt'; ctx.stroke(); };
  arco(g(0), g(PERTO_DO_LIMITE) - 0.012, TRILHO); arco(g(PERTO_DO_LIMITE) + 0.012, g(1), TRILHO_FIM);
  arco(g(0), g(fracao), fracao >= PERTO_DO_LIMITE ? COR_PARTE.impostos : SERRA);
  const a = g(fracao), rx = (r, d = 0) => cx + Math.cos(a + d) * r, ry = (r, d = 0) => cy + Math.sin(a + d) * r;
  ctx.beginPath(); ctx.moveTo(rx(R - E / 2 - 8), ry(R - E / 2 - 8)); ctx.lineTo(cx + Math.cos(a + Math.PI / 2) * 7, cy + Math.sin(a + Math.PI / 2) * 7); ctx.lineTo(cx - Math.cos(a + Math.PI / 2) * 7, cy - Math.sin(a + Math.PI / 2) * 7); ctx.closePath();
  ctx.fillStyle = MARINHO; ctx.fill(); circ(ctx, cx, cy, 13, MARINHO);
  frase(ctx, '0', cx - R, cy + 32, { peso: 500, tam: 20, cor: COR.cinza, fam: f.texto, alinhar: 'center' });
  frase(ctx, 'R$ 4,8 mi', cx + R, cy + 32, { peso: 500, tam: 20, cor: COR.cinza, fam: f.texto, alinhar: 'center' });
}
function pintarImpostos(ctx, o) {
  const f = o.fontes, x = o.p.impostos, l = o.p.limite, ex = folga(o, 3);
  let y;
  if (x) {
    y = comeco(ctx, o, 'Os impostos pagos', `O que a empresa pagou à Receita Federal ${x.quando}.`, desenhoDaGuia) + 28;
    const lados = [];
    if (x.aliquota) lados.push({ rotulo: 'A guia do Simples, em média', valor: porcento(x.aliquota) + ' das vendas' });
    y = quadro(ctx, y, f, { rotulo: 'Total pago', valor: reais(x.total), lados }) + 34 + ex * 0.6;
    // cada tipo de imposto
    const max = Math.max(1, ...x.grupos.map(g => g.valor));
    x.grupos.forEach(g => {
      frase(ctx, g.nome, M, y + 24, { peso: 700, tam: 26, cor: COR.tinta, fam: f.texto });
      frase(ctx, reais(g.valor), M + W, y + 24, { peso: 700, tam: 28, cor: COR.tinta, fam: f.texto, alinhar: 'right' });
      y += 38;
      ctx.fillStyle = SUAVE; ctx.fillRect(M, y, W, 26);
      barra(ctx, M, y, Math.max(6, W * g.valor / max), 26, SERRA);
      y += 26 + 22;
    });
    // as guias pagas depois do vencimento
    const n = x.atraso.guias, t = n ? `${plural(n, 'guia paga', 'guias pagas')} depois do vencimento, com ${reais(x.atraso.valor)} de multa e juros.` : 'Nenhuma guia paga com multa ou juros de atraso.';
    const est = { peso: 600, tam: 25, alt: 34, cor: COR.tinta, fam: f.texto }, h = Math.max(38, altura(ctx, t, W - 108, est)) + 36;
    y += 4;
    caixa(ctx, M, y, W, h, 12); ctx.fillStyle = SUAVE; ctx.fill();
    if (n) atencao(ctx, M + 44, y + h / 2, 19, f); else marca(ctx, M + 44, y + h / 2, 19, MARINHO);
    paragrafo(ctx, t, M + 84, y + (h - altura(ctx, t, W - 108, est)) / 2 + 2, W - 108, est);
    y += h + 38 + ex;
  } else y = comeco(ctx, o, 'O limite do Simples Nacional', '') + 30;
  if (l) {
    if (x) y = subtitulo(ctx, 'O limite do Simples Nacional', '', y, f) + 12;
    const R = 128, cx = M + R + 34, cy = y + R + 22, xt = cx + R + 74;
    medidor(ctx, cx, cy, R, l.fracao, f);
    const est = { peso: 400, tam: 25, alt: 35, cor: COR.tinta, fam: f.texto };
    let yt = y + 8;
    frase(ctx, porcento(l.fracao, 0), xt, yt + 52, { peso: 600, tam: 62, cor: MARINHO, fam: f.titulo });
    fonte(ctx, 600, 62, f.titulo); const wp = ctx.measureText(porcento(l.fracao, 0)).width;
    frase(ctx, 'do limite do ano', xt + wp + 16, yt + 50, { peso: 600, tam: 25, cor: COR.cinza, fam: f.texto });
    yt = paragrafo(ctx, l.texto, xt, yt + 76, M + W - xt, est);
    y = Math.max(cy + 44, yt);
  }
  y = notas(ctx, o, x ? [x.nota] : [], y + 18);
  return fim(ctx, o, y);
}

// ---------- 4. a equipe ----------
// uma pessoa: a cabeça e os ombros, numa cor da casa
function pessoa(ctx, cx, y, s, cor) {
  ctx.fillStyle = cor;
  ctx.beginPath(); ctx.arc(cx, y + 17 * s, 16 * s, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.moveTo(cx - 27 * s, y + 84 * s); ctx.lineTo(cx - 27 * s, y + 66 * s);
  ctx.bezierCurveTo(cx - 27 * s, y + 48 * s, cx - 16 * s, y + 39 * s, cx, y + 39 * s);
  ctx.bezierCurveTo(cx + 16 * s, y + 39 * s, cx + 27 * s, y + 48 * s, cx + 27 * s, y + 66 * s);
  ctx.lineTo(cx + 27 * s, y + 84 * s); ctx.closePath(); ctx.fill();
}
/** Quantas pessoas cada figura representa e quantas figuras vão. */
export function figurasDaEquipe(n) {
  const cada = [1, 2, 5, 10, 20, 50, 100].find(k => Math.ceil(n / k) <= MAX_FIGURAS) || Math.ceil(n / MAX_FIGURAS);
  return { cada, figuras: Math.ceil(n / cada) };
}
function pintarEquipe(ctx, o) {
  const f = o.fontes, e = o.p.equipe, ex = folga(o, 3, 90);
  let y = comeco(ctx, o, 'A equipe', `Os funcionários da empresa ${noPeriodo(e.de, e.ate)} e quanto a equipe custou.`) + 30;
  // as pessoas, no último mês
  const n = e.fim.n, { cada, figuras } = figurasDaEquipe(n), POR = 10, linhas = Math.max(1, Math.ceil(figuras / POR)), S = figuras <= 5 ? 1.35 : 1, PL = figuras <= 5 ? 116 : 88, AL = 84 * S + 18;
  const est = { peso: 700, tam: 30, alt: 40, cor: MARINHO, fam: f.texto }, t = n ? `${plural(n, 'funcionário', 'funcionários')} em ${mesExtenso(e.fim.c)}` : `Nenhum funcionário em ${mesExtenso(e.fim.c)}`;
  const h = 32 + (n ? linhas * AL + 14 : 0) + 40 + (cada > 1 ? 30 : 0) + 22;
  caixa(ctx, M, y, W, h, 14); ctx.fillStyle = SUAVE; ctx.fill();
  let yy = y + 32;
  if (n) {
    const cores = [SERRA, COR.champ, MARINHO, COR_PARTE.servicos];
    for (let l = 0; l < linhas; l++) {
      const q = Math.min(POR, figuras - l * POR), x0 = M + W / 2 - (q - 1) * PL / 2;
      for (let k = 0; k < q; k++) pessoa(ctx, x0 + k * PL, yy + l * AL, S, cores[(l * POR + k + l) % cores.length]);
      ctx.fillStyle = FIO; ctx.fillRect(M + W / 2 - (q * PL) / 2, yy + l * AL + 84 * S, q * PL, 3);
    }
    yy += linhas * AL + 14;
  }
  frase(ctx, t, M + W / 2, yy + 28, { ...est, alinhar: 'center' });
  if (cada > 1) frase(ctx, `Cada figura representa ${cada} pessoas.`, M + W / 2, yy + 62, { peso: 400, tam: 21, cor: COR.cinza, fam: f.texto, alinhar: 'center' });
  y += h + 30 + ex * 0.6;
  // o caminho do período: no início, quem entrou, quem saiu e no fim
  const q4 = [
    ...(e.inicio ? [{ n: String(e.inicio.n), t: mesExtenso(e.inicio.c) }] : []),
    { n: e.admissoes ? '+' + e.admissoes : '0', t: e.admissoes === 1 ? 'admissão' : 'admissões' },
    { n: e.desligamentos ? '−' + e.desligamentos : '0', t: e.desligamentos === 1 ? 'desligamento' : 'desligamentos' },
    { n: String(e.fim.n), t: mesExtenso(e.fim.c) }
  ];
  const lw = W / q4.length;
  q4.forEach((k, i) => {
    if (i) { ctx.fillStyle = FIO; ctx.fillRect(M + i * lw, y + 6, 2, 88); }
    frase(ctx, k.n, M + i * lw + lw / 2, y + 48, { peso: 600, tam: 52, cor: MARINHO, fam: f.titulo, alinhar: 'center' });
    frase(ctx, k.t, M + i * lw + lw / 2, y + 86, { peso: 500, tam: 22, cor: COR.cinza, fam: f.texto, alinhar: 'center' });
  });
  y += 100 + 34 + ex * 0.8;
  // o custo
  y = subtitulo(ctx, 'O custo da equipe', '', y, f) + 14;
  const linhaDeCusto = (nome, detalhe, valor) => {
    const y0 = y;
    y = paragrafo(ctx, nome, M, y, W - 280, { peso: 700, tam: 27, alt: 35, cor: COR.tinta, fam: f.texto });
    y = paragrafo(ctx, detalhe, M, y + 2, W - 280, { peso: 400, tam: 22, alt: 30, cor: COR.cinza, fam: f.texto });
    frase(ctx, valor, M + W, y0 + 38, { peso: 700, tam: 34, cor: MARINHO, fam: f.texto, alinhar: 'right' });
    y += 16; ctx.fillStyle = FIO; ctx.fillRect(M, y, W, 2); y += 2 + 18;
  };
  if (e.media > 0) linhaDeCusto('Funcionários, em média por mês', e.com13 ? 'Salários, 13º e encargos da folha' : 'Salários e encargos da folha', reais(e.media));
  if (e.proLabore > 0) linhaDeCusto('Pró-labore, em média por mês', e.socios > 1 ? `De ${e.socios} sócios` : 'Do sócio', reais(e.proLabore));
  if (e.fracao > 0) {
    const r100 = (e.fracao * 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    y = paragrafo(ctx, `De cada R$ 100 vendidos, R$ ${r100} foram para a equipe.`, M, y + 4, W, { peso: 600, tam: 26, alt: 36, cor: COR.tinta, fam: f.texto }) + 14;
    ctx.fillStyle = TRILHO; ctx.fillRect(M, y, W, 30);
    barra(ctx, M, y, Math.max(6, W * Math.min(1, e.fracao)), 30, COR_PARTE.equipe);
    y += 30 + 8;
  }
  return fim(ctx, o, y);
}

// ---------- 5. o trabalho do escritório ----------
// O que fica em pé em cada prateleira: 230 px de largura e até 116 de altura, com a base no y = 0.
// as pastas das notas: mais notas, mais pastas; a última, encostada
export const pastasDasNotas = v => (v < 100 ? 2 : v < 1000 ? 3 : v < 10000 ? 4 : 5);
function pastas(ctx, l) {
  const k = pastasDasNotas(l.valor), cores = [SERRA, COR.champ, MARINHO, COR_PARTE.servicos, SERRA];
  const uma = (x, cor) => {
    ret(ctx, x, -112, 38, 112, 4, cor, 3, MARINHO); ret(ctx, x + 8, -98, 22, 38, 3, BRANCO, 0);
    [-90, -80, -70].forEach((y, i) => ret(ctx, x + 12, y, i === 2 ? 9 : 14, 3, 1.5, BORDA_ANTES, 0));
    circ(ctx, x + 19, -20, 7, BRANCO, 2.5, MARINHO);
  };
  const x0 = (230 - (k * 38 + 22)) / 2;
  for (let i = 0; i < k - 1; i++) uma(x0 + i * 38, cores[i]);
  ctx.save(); ctx.translate(x0 + (k - 1) * 38 + 38 + 21, 0); ctx.rotate(-11 * Math.PI / 180); uma(-38, cores[k - 1]); ctx.restore();
}
// a impressora com a nota saindo: as que o escritório emite pela empresa
function impressora(ctx) {
  ret(ctx, 70, -114, 90, 50, 4, BRANCO, 3, MARINHO); [[82, -102, 50], [82, -92, 66]].forEach(([x, y, w]) => ret(ctx, x, y, w, 5, 2.5, FIO, 0));
  ret(ctx, 34, -78, 162, 50, 10, SERRA, 3, MARINHO); circ(ctx, 180, -64, 5, COR.champ, 2, MARINHO); circ(ctx, 164, -64, 5, BRANCO, 2, MARINHO);
  ret(ctx, 52, -48, 126, 9, 4, MARINHO, 0);
  ret(ctx, 62, -44, 106, 44, 3, BRANCO, 3, MARINHO); ret(ctx, 62, -47, 106, 6, 0, MARINHO, 0);
  [[74, -34, 48, MARINHO], [74, -23, 58, FIO], [74, -13, 42, FIO]].forEach(([x, y, w, cor]) => ret(ctx, x, y, w, 5, 2.5, cor, 0));
  marca(ctx, 150, -20, 11, COR_PARTE.servicos);
}
// os livros da contabilidade, deitados, e a calculadora ao lado
function livros(ctx) {
  [[8, 128, SERRA], [18, 112, COR.champ], [4, 132, COR_PARTE.servicos], [14, 120, MARINHO]].forEach(([x, w, cor], i) => {
    const y = -25 * (i + 1);
    ret(ctx, x, y, w, 25, 4, cor, 3, MARINHO); ret(ctx, x + w - 12, y + 5, 12, 15, 0, BRANCO, 2, MARINHO); ret(ctx, x + 14, y + 10, 34, 5, 2.5, BRANCO, 0);
  });
  ret(ctx, 154, -104, 70, 104, 8, BRANCO, 3, MARINHO); ret(ctx, 164, -94, 50, 20, 3, '#DCE8F5', 2, MARINHO);
  for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) ret(ctx, 164 + b * 18, -64 + a * 19, 13, 13, 3, a === 2 && b === 2 ? COR.champ : FIO, 0);
}
// a folha de pagamento: as folhas, com a pessoa na da frente, e o valor
function folhas(ctx, l, f) {
  ret(ctx, 74, -112, 92, 108, 6, SUAVE, 3, MARINHO); ret(ctx, 58, -106, 92, 106, 6, BRANCO, 3, MARINHO);
  pessoa(ctx, 82, -96, 0.42, SERRA);
  [[106, -86, 32], [106, -74, 24], [70, -48, 66], [70, -35, 52]].forEach(([x, y, w]) => ret(ctx, x, y, w, 5, 2.5, FIO, 0));
  ret(ctx, 70, -20, 26, 6, 3, COR.champ, 0); ret(ctx, 116, -20, 20, 6, 3, MARINHO, 0);
  circ(ctx, 172, -28, 26, COR.champ, 3, MARINHO); circ(ctx, 172, -28, 19, null, 2, MARINHO);
  frase(ctx, 'R$', 172, -21, { peso: 700, tam: 20, cor: MARINHO, fam: f.texto, alinhar: 'center' });
}
// o calendário das declarações: um quadrinho por mês, os entregues cheios
function calendario(ctx, l) {
  ret(ctx, 58, -104, 114, 104, 8, BRANCO, 3, MARINHO); ret(ctx, 58, -104, 114, 26, 8, MARINHO, 0); ret(ctx, 58, -88, 114, 10, 0, MARINHO, 0);
  [82, 115, 148].forEach(x => ret(ctx, x - 3, -114, 6, 20, 3, COR.champ, 2, MARINHO));
  for (let i = 0; i < 12; i++) ret(ctx, 69 + (i % 4) * 24, -68 + Math.floor(i / 4) * 21, 18, 15, 3, i < l.valor ? COR_PARTE.servicos : FIO, 0);
  marca(ctx, 178, -20, 20, SERRA);
}
// o alvará no quadro e o certificado digital (a chave), só o que a empresa tem
function documentos(ctx, l) {
  const comAlvara = l.alvaras !== 0, comChave = l.certificados !== 0, x0 = comAlvara && comChave ? 23 : comAlvara ? 50 : 97;
  if (comAlvara) em(ctx, x0, 0, 1, () => {
    ret(ctx, 0, -104, 130, 104, 4, COR.champ, 3, MARINHO); ret(ctx, 11, -93, 108, 82, 0, BRANCO, 2.5, MARINHO);
    [[36, -80, 58], [24, -66, 82], [24, -54, 82]].forEach(([x, y, w], i) => ret(ctx, x, y, w, i ? 5 : 7, 2.5, i ? FIO : MARINHO, 0));
    ctx.fillStyle = COR_PARTE.servicos; ctx.beginPath(); ctx.moveTo(58, -36); ctx.lineTo(54, -15); ctx.lineTo(65, -22); ctx.lineTo(76, -15); ctx.lineTo(72, -36); ctx.closePath(); ctx.fill();
    circ(ctx, 65, -36, 10, SERRA, 2, MARINHO);
  });
  if (comChave) em(ctx, comAlvara ? x0 + 148 : x0, 0, 1, () => {
    ret(ctx, 8, -110, 20, 26, 2, '#DCE8F5', 3, MARINHO); [13, 20].forEach(x => ret(ctx, x, -102, 4, 7, 0, MARINHO, 0));
    ret(ctx, 0, -86, 36, 86, 8, SERRA, 3, MARINHO); circ(ctx, 18, -30, 8, COR.champ, 2.5, MARINHO);
  });
}
const NA_PRATELEIRA = { notas: pastas, emitidas: impressora, lancamentos: livros, folhas, prolabore: folhas, declaracoes: calendario, documentos };
function pintarTrabalho(ctx, o) {
  const f = o.fontes, t = o.p.trabalho, n = t.linhas.length, MONTANTE = 12, TABUA = 12;
  // o vão do desenho e, à direita, o do texto: com poucas prateleiras, elas são altas e o desenho cresce com elas
  const VAO = n <= 3 ? 299 : 264, x0 = M + MONTANTE + 28, xt = x0 + VAO + 28, lt = M + W - MONTANTE - 26 - xt, GRANDE = VAO / 230;
  let y = comeco(ctx, o, 'O trabalho do escritório', `O que a Macedo & Reis fez pela empresa ${t.quando}.`) + 30;
  const eN = { peso: 700, tam: 27, alt: 34, cor: COR.tinta, fam: f.texto }, eD = { peso: 400, tam: 23, alt: 31, cor: COR.cinza, fam: f.texto };
  const alturaDe = l => 64 + altura(ctx, l.nome, lt, eN) + (l.detalhe ? altura(ctx, l.detalhe, lt, eD) + 4 : 0);
  const base = t.linhas.map(l => Math.max(116 + 34, alturaDe(l) + 40)), extra = folga(o, n, n <= 3 ? 130 : 70);
  const y0 = y, total = TABUA + base.reduce((s, h) => s + h + extra + TABUA, 0);
  ctx.fillStyle = SUAVE; ctx.fillRect(M, y0, W, total);
  y += TABUA;
  t.linhas.forEach((l, i) => {
    const h = base[i] + extra, chao = y + h, S = Math.min(GRANDE, (h - 34) / 116);
    em(ctx, x0 + (VAO - 230 * S) / 2, chao, S, () => NA_PRATELEIRA[l.id](ctx, l, f));
    // o número, o que é e o detalhe, no meio da prateleira
    let yt = y + (h - alturaDe(l)) / 2;
    frase(ctx, l.valor.toLocaleString('pt-BR'), xt, yt + 50, { peso: 600, tam: 58, cor: MARINHO, fam: f.titulo });
    yt = paragrafo(ctx, l.nome, xt, yt + 64, lt, eN);
    if (l.detalhe) paragrafo(ctx, l.detalhe, xt, yt + 4, lt, eD);
    y = chao + TABUA;
  });
  // a estante por cima: os montantes e as tábuas
  ctx.fillStyle = MARINHO;
  ctx.fillRect(M, y0, MONTANTE, total); ctx.fillRect(M + W - MONTANTE, y0, MONTANTE, total);
  let yb = y0;
  ctx.fillRect(M, yb, W, TABUA);
  base.forEach(h => { yb += TABUA + h + extra; ctx.fillRect(M, yb, W, TABUA); });
  return fim(ctx, o, y + 4);
}

// ---------- 6. a situação e os próximos passos ----------
// a prancheta com a lista
function desenhoDaPrancheta(ctx, x, y) {
  em(ctx, x + 22, y - 2, 1, () => {
    ret(ctx, 6, 12, 108, 112, 10, COR.champ, 3, MARINHO); ret(ctx, 18, 26, 84, 88, 3, BRANCO, 2.5, MARINHO);
    ret(ctx, 38, 2, 44, 22, 6, MARINHO, 0); circ(ctx, 60, 10, 4, BRANCO);
    [44, 68, 92].forEach((yy, i) => { marca(ctx, 34, yy, 8, i === 2 ? COR.champ : COR.azul); ret(ctx, 50, yy - 3, i === 1 ? 32 : 42, 6, 3, FIO, 0); });
  });
}
function atencao(ctx, cx, cy, r, f) {
  circ(ctx, cx, cy, r, BRONZE);
  frase(ctx, '!', cx, cy + r * 0.45, { peso: 700, tam: Math.round(r * 1.3), cor: BRANCO, fam: f.texto, alinhar: 'center' });
}
function andamento(ctx, cx, cy, r) { circ(ctx, cx, cy, r, COR.champ); [-0.42, 0, 0.42].forEach(k => circ(ctx, cx + k * r, cy, r * 0.13, MARINHO)); }
function pintarSituacao(ctx, o) {
  const f = o.fontes, p = o.p, nl = p.situacao.length, np = p.passos.length;
  const dia = String(p.hoje).slice(0, 10).split('-').reverse().join('/');
  // a sobra vai pras linhas (até 26 px cada), pros vãos dos passos (até 30) e pra dentro do quadro deles; o que ainda sobrar fica no pé
  const sobra = o.altura && o.medida ? Math.max(0, o.altura - o.medida) : 0;
  const el = nl ? Math.min(26, sobra * 0.45 / nl) : 0, ep = np ? Math.min(30, sobra * 0.25 / np) : 0, eq = Math.min(36, sobra * 0.08);
  let y = comeco(ctx, o, nl ? 'A situação da empresa' : 'Os próximos passos', nl ? `As declarações, os tributos e os documentos em ${dia}.` : '', desenhoDaPrancheta) + 28 + eq * 0.5;
  p.situacao.forEach((l, i) => {
    if (i) { ctx.fillStyle = FIO; ctx.fillRect(M, y, W, 2); y += 2; }
    const est = { peso: 500, tam: 26, alt: 35, cor: COR.tinta, fam: f.texto }, ht = altura(ctx, l.texto, W - 68, est), h = Math.max(38, ht) + 32 + el;
    const cy = y + h / 2;
    if (l.estado === 'ok') marca(ctx, M + 22, cy, 18, MARINHO); else if (l.estado === 'andamento') andamento(ctx, M + 22, cy, 18); else atencao(ctx, M + 22, cy, 18, f);
    paragrafo(ctx, l.texto, M + 64, cy - ht / 2 + 3, W - 68, est);
    y += h;
  });
  if (!np) return fim(ctx, o, y);
  // os próximos passos, num quadro claro: é o que se combina na reunião
  const PAD = 34 + eq * 0.5, x = M + PAD, larg = W - PAD * 2, xt = x + 46, lt = larg - 46;
  const eQ = { peso: 700, tam: 23, alt: 31, cor: BRONZE, fam: f.texto }, eT = { peso: 500, tam: 27, alt: 37, cor: COR.tinta, fam: f.texto };
  const alturaDe = s => (s.quando ? altura(ctx, s.quando, lt, eQ) : 0) + altura(ctx, s.texto, lt, eT);
  const h = PAD * 2 + (nl ? 44 + 22 : 0) + p.passos.reduce((t, s) => t + alturaDe(s), 0) + (np - 1) * (20 + ep) - 6;
  if (nl) y += 30 + eq;
  caixa(ctx, M, y, W, h, 14); ctx.fillStyle = SUAVE; ctx.fill();
  let yy = y + PAD;
  if (nl) yy = paragrafo(ctx, 'Os próximos passos', x, yy - 4, larg, { peso: 600, tam: 36, alt: 44, cor: MARINHO, fam: f.titulo }) + 4 + 22;
  const pts = [];
  p.passos.forEach(s => {
    pts.push(yy + (s.quando ? 15 : 19));
    if (s.quando) yy = paragrafo(ctx, s.quando, xt, yy, lt, eQ);
    yy = paragrafo(ctx, s.texto, xt, yy, lt, eT) + 20 + ep;
  });
  if (np > 1) { ctx.fillStyle = COR_PARTE.resto; ctx.fillRect(x + 10.5, pts[0], 3, pts[np - 1] - pts[0]); }
  pts.forEach(cy => circ(ctx, x + 12, cy, 10, MARINHO, 4, SUAVE));
  return fim(ctx, o, y + h);
}

// ---------- 7. o caminho do ano ----------
// A placa do ano no alto; o quadro do que corre o ano todo; e a estrada do mapa (a dos produtos da Vitrine), que entra por
// cima e sai por baixo do quadro, com a folhinha de cada mês e o que tem data nele: o ✓ é o trabalho do escritório, o losango
// é o que muda na lei. A data fica na coluna da direita. Com muita linha, as letras e os vãos encolhem um pouco (NIVEIS_DO_ANO),
// pra imagem não passar dos 1600 px que o WhatsApp mostra inteiros.
const NIVEIS_DO_ANO = [{ tam: 24, alt: 32, vao: 15, min: 64, folha: 1 }, { tam: 23, alt: 30, vao: 10, min: 60, folha: 0.94 }, { tam: 21, alt: 27, vao: 7, min: 54, folha: 0.86 }];
const MES_CURTO = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const desenhoDaPlaca = ano => (ctx, x, y, f) => {
  em(ctx, x + 2, y, 1, () => {
    [38, 110].forEach(px => ret(ctx, px, 70, 9, 52, 2, MAPA.tronco, 2.5, MARINHO));
    ret(ctx, 0, 4, 158, 74, 12, BRANCO, 3, MARINHO); ret(ctx, 8, 12, 142, 58, 7, COR.azul, 0);
    frase(ctx, String(ano), 79, 56, { peso: 600, tam: 42, cor: BRANCO, fam: f.titulo, alinhar: 'center' });
  });
};
// a folhinha do mês, com o centro no ponto da estrada
function folhinha(ctx, cx, cy, mes, f, k) {
  const L = 68, A = 60;
  em(ctx, cx - L / 2 * k, cy - A / 2 * k, k, () => {
    ret(ctx, 0, 0, L, A, 9, BRANCO, 3, MARINHO);
    ctx.save(); caixa(ctx, 1.5, 1.5, L - 3, A - 3, 7.5); ctx.clip(); ctx.fillStyle = MARINHO; ctx.fillRect(0, 0, L, 16); ctx.restore();
    [18, L - 18].forEach(x => ret(ctx, x - 3, -6, 6, 15, 3, COR.champ, 2, MARINHO));
    frase(ctx, MES_CURTO[mes - 1], L / 2, 44, { peso: 600, tam: 27, cor: MARINHO, fam: f.titulo, alinhar: 'center' });
  });
}
function losango(ctx, cx, cy, r) {
  ctx.fillStyle = COR.champ; ctx.beginPath(); ctx.moveTo(cx, cy - r); ctx.lineTo(cx + r, cy); ctx.lineTo(cx, cy + r); ctx.lineTo(cx - r, cy); ctx.closePath(); ctx.fill();
}
function estrada(ctx, pts) {
  const risca = (cor, lw, corte = []) => {
    ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], c = (b.y - a.y) / 2;
      ctx.bezierCurveTo(a.x, a.y + c, b.x, b.y - c, b.x, b.y);
    }
    ctx.strokeStyle = cor; ctx.lineWidth = lw; ctx.lineCap = 'butt'; ctx.lineJoin = 'round'; ctx.setLineDash(corte); ctx.stroke(); ctx.setLineDash([]);
  };
  risca(MAPA.borda, 46); risca(BRANCO, 38); risca(COR.champ, 4, [13, 12]);
}
function pintarAno(ctx, o) {
  // no alto, o mês em que foi feita: o período do panorama é o que passou, e esta é do ano que vem
  const oo = { ...o, p: { ...o.p, periodo: { ...o.p.periodo, titulo: o.p.data } } };
  const nivel = NIVEIS_DO_ANO.find(n => desenharAno(ctx, { ...oo, altura: 0, medida: 0 }, n).altura <= ALTURA_MAX) || NIVEIS_DO_ANO[NIVEIS_DO_ANO.length - 1];
  return desenharAno(ctx, oo, nivel);
}
function desenharAno(ctx, o, N) {
  const f = o.fontes, c = o.p.caminho, PAD = 28;
  let y = comeco(ctx, o, `O caminho de ${c.ano}`, 'O que a Macedo & Reis fará pela empresa e o que muda na lei.', desenhoDaPlaca(c.ano)) + 22;
  const extra = folga(o, c.meses.length + 3, 40);
  // o ano todo: em duas colunas, com o ✓
  const eI = { peso: 500, tam: N.tam, alt: N.alt, cor: COR.tinta, fam: f.texto }, meio = Math.round(N.tam * 0.8) - 8;
  if (c.sempre.length) {
    const col = (W - PAD * 2 - 24) / 2, lt = col - 38, filas = Math.ceil(c.sempre.length / 2), de = (i, k) => c.sempre[i + k * filas];
    const alturas = Array.from({ length: filas }, (_, i) => Math.max(...[0, 1].map(k => (de(i, k) ? altura(ctx, de(i, k).texto, lt, eI) : 0))) + 8);
    const h = PAD + 38 + 10 + alturas.reduce((s, a) => s + a, 0) + PAD - 14;
    caixa(ctx, M, y, W, h, 14); ctx.fillStyle = SUAVE; ctx.fill();
    let yy = paragrafo(ctx, 'O ano todo', M + PAD, y + PAD - 4, W - PAD * 2, { peso: 600, tam: 30, alt: 38, cor: MARINHO, fam: f.titulo }) + 10;
    alturas.forEach((a, i) => {
      [0, 1].forEach(k => {
        const item = de(i, k), x = M + PAD + k * (col + 24);
        if (!item) return;
        marca(ctx, x + 12, yy + meio, 11, SERRA);
        paragrafo(ctx, item.texto, x + 38, yy, lt, eI);
      });
      yy += a;
    });
    y += h + 22 + extra;
  }
  // a estrada: a folhinha de cada mês e, à direita dela, o que tem data
  const XT = M + 166, QUANDO = 142, eL = eI, lt = M + W - PAD - QUANDO - (XT + 34);
  const linhasDe = m => m.linhas.map(l => ({ ...l, h: altura(ctx, l.texto, l.quando ? lt : lt + QUANDO, eL) + 4 }));
  const blocos = c.meses.map(m => { const ls = linhasDe(m), h = ls.reduce((s, l) => s + l.h, 0); return { mes: m.mes, ls, h, alto: Math.max(h, N.min) }; });
  const VAO = N.vao + extra, topoDaEstrada = 28, hc = topoDaEstrada + blocos.reduce((s, b) => s + b.alto, 0) + VAO * (blocos.length - 1) + 24;
  caixa(ctx, M, y, W, hc, 18); ctx.fillStyle = MAPA.fundo; ctx.fill();
  let yb = y + topoDaEstrada;
  const pts = blocos.map((b, i) => { const cy = yb + b.alto / 2; yb += b.alto + VAO; return { x: M + 54 + (i % 2 ? 34 : 0), y: cy }; });
  ctx.save(); caixa(ctx, M, y, W, hc, 18); ctx.clip();
  estrada(ctx, [{ x: M + 88, y: y - 40 }, ...pts, { x: M + 54 + (pts.length % 2 ? 34 : 0), y: y + hc + 40 }]);
  ctx.restore();
  blocos.forEach((b, i) => {
    folhinha(ctx, pts[i].x, pts[i].y, b.mes, f, N.folha);
    let yy = pts[i].y - b.h / 2;
    b.ls.forEach(l => {
      const cy = yy + 2 + meio;
      if (l.tipo === 'lei') losango(ctx, XT + 11, cy, 11); else marca(ctx, XT + 11, cy, 11, SERRA);
      paragrafo(ctx, l.texto, XT + 34, yy + 2, l.quando ? lt : lt + QUANDO, eL);
      if (l.quando) frase(ctx, l.quando, M + W - PAD, yy + 2 + Math.round(N.tam * 0.8), { peso: 700, tam: N.tam - 2, cor: BRONZE, fam: f.texto, alinhar: 'right' });
      yy += l.h;
    });
  });
  y += hc + 18;
  // o que cada marca é
  const leg = { peso: 500, tam: 21, cor: COR.cinza, fam: f.texto };
  marca(ctx, M + 11, y + 11, 10, SERRA);
  let x = M + 30 + frase(ctx, 'Trabalho do escritório', M + 30, y + 18, leg) + 34;
  if (c.comLei) { losango(ctx, x + 10, y + 11, 10); frase(ctx, 'O que muda na lei', x + 29, y + 18, leg); }
  y = notas(ctx, o, [c.nota], y + 40);
  return fim(ctx, o, y);
}

export const PINTORES = { vendas: pintarVendas, cem: pintarCem, impostos: pintarImpostos, equipe: pintarEquipe, trabalho: pintarTrabalho, situacao: pintarSituacao, ano: pintarAno };

/** As imagens do panorama, na ordem de mandar (canvas de 1080 px de largura, todos da mesma altura; o caminho do ano pode ser
 *  mais alto). p: o que panorama() devolve; opc: { logo (Image carregada), fontes }. */
export async function imagensDoPanorama(p, opc = {}, doc = document) {
  await carregarFontes(doc);
  const lista = (p && p.imagens || []).map(i => PINTORES[i.id]).filter(Boolean);
  const o = { ...opc, p, fontes: opc.fontes || FONTES }, pagina = i => ({ n: i + 1, total: lista.length });
  const alturas = lista.map((pintar, i) => {
    const rasc = doc.createElement('canvas');
    rasc.width = LARGURA; rasc.height = 10;
    return pintar(rasc.getContext('2d'), { ...o, pagina: pagina(i) }).altura;
  });
  const daVez = Math.max(ALTURA_MIN, Math.ceil(Math.max(0, ...alturas.filter((_, i) => lista[i] !== pintarAno))));
  return lista.map((pintar, i) => {
    const H = pintar === pintarAno ? Math.max(daVez, Math.ceil(alturas[i])) : daVez;
    const c = doc.createElement('canvas');
    c.width = LARGURA; c.height = H;
    pintar(c.getContext('2d'), { ...o, pagina: pagina(i), altura: H, medida: alturas[i] });
    return caber(c, doc);
  });
}
