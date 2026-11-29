// ============================================================================
// MACEDO & REIS — As imagens da apresentação do estudo tributário (29/11/2026, pedido do Samuel: "algo objetivo, de
// simples entendimento para o cliente e de forma bem ilustrada"). São cinco, na ordem de mandar (o conteúdo vem pronto de
// comparativo-apresentacao.js; aqui só se desenha):
// 1. a resposta: o título com a balança, o cartão do recomendado (o quanto economiza) e os impostos de cada regime em barras;
// 2. o ano a ano: as barras dos três cenários (os últimos 12 meses, 2027 e 2028), com o ✓ do menor custo de cada um;
// 3. pra onde vai o imposto: um cartão por regime, com o ícone e a barra de cada tipo de imposto;
// 4. o que decide: os números da empresa em quadrinhos e, quando cabe, a régua da margem de lucro (o empate entre o
//    Presumido e o Real) e a do limite do Simples;
// 5. os próximos passos, numa linha do tempo, e as notas do estudo.
// As cores: o recomendado em champanhe (COR_REC, a cor do "Recomendado pra você" dos planos do MEI), os outros regimes em
// cinza-azulado (COR_OUTRO): conferidas com o validador de cores do dataviz (o par separa pros daltônicos e pra quem
// enxerga todas as cores); toda barra leva o valor escrito, que é o que dispensa o contraste de 3:1 da barra clara.
// Todas têm a mesma altura (a maior, de ALTURA_MIN a 1600 px): é uma apresentação, e o PDF sai com as páginas iguais. A
// base (o tamanho, as cores, as letras, o cabeçalho e o rodapé) é a de imagens-whats.js.
// ============================================================================
import { LARGURA, M, W, COR, FONTES, carregarFontes, fonte, quebrar, escrever, caixa, marca, cabecalho, rodape, caber, numero, bolinha, titulo } from './imagens-whats.js';
import { ROTULO_REGIME } from './comparativo-motor.js';
import { reais, porcento, milhoes } from './comparativo-apresentacao.js';

export const ALTURA_MIN = 1350;
export const COR_REC = COR.champ;
export const COR_OUTRO = '#C8D3DF';
// as faixas da régua da margem (claras: são blocos grandes)
const ZONA_REC = '#F4DCBF', ZONA_OUTRO = '#E6EBF1';
const RODAPE = 82;
const ICONE = { das: 'guia', vendas: 'nota', folha: 'pessoas', lucro: 'grafico' };

// ---------- os desenhos pequenos ----------
// a pílula com o texto; devolve a largura
function pilula(ctx, t, x, y, { f, fundo = COR.champ, tinta = COR.champTinta, borda = null, tam = 22, alt = 42 } = {}) {
  fonte(ctx, 700, tam, f.texto);
  const pad = Math.round(alt * 0.45);
  const w = ctx.measureText(t).width + 2 * pad;
  caixa(ctx, x, y, w, alt, alt / 2);
  if (fundo) { ctx.fillStyle = fundo; ctx.fill(); }
  if (borda) { ctx.lineWidth = 2; ctx.strokeStyle = borda; ctx.stroke(); }
  ctx.fillStyle = tinta; ctx.textAlign = 'left';
  ctx.fillText(t, x + pad, y + Math.round(alt / 2 + tam * 0.36));
  return w;
}
// a barra: reta no começo (a linha de base), arredondada na ponta do valor
function barra(ctx, x, y, w, h, cor) {
  const r = Math.max(0, Math.min(8, h / 2, w / 2));
  ctx.beginPath();
  ctx.moveTo(x, y); ctx.lineTo(x + w - r, y); ctx.arcTo(x + w, y, x + w, y + r, r);
  ctx.lineTo(x + w, y + h - r); ctx.arcTo(x + w, y + h, x + w - r, y + h, r); ctx.lineTo(x, y + h); ctx.closePath();
  ctx.fillStyle = cor; ctx.fill();
}
// o texto com pedaços de pesos e cores diferentes ("Sobre a folha: o INSS..."), quebrado na largura; devolve onde terminou
function escreverPedacos(ctx, pedacos, x, y, larg, tam, alt, fam) {
  const palavras = [];
  pedacos.forEach(p => String(p.t).split(/\s+/).filter(Boolean).forEach(w => palavras.push({ w, peso: p.peso || 400, cor: p.cor || COR.tinta })));
  const med = p => { fonte(ctx, p.peso, tam, fam); return ctx.measureText(p.w).width; };
  fonte(ctx, 400, tam, fam);
  const esp = ctx.measureText(' ').width;
  const linhas = [];
  let linha = [], lw = 0;
  palavras.forEach(p => {
    const pw = med(p);
    if (linha.length && lw + esp + pw > larg) { linhas.push(linha); linha = [p]; lw = pw; }
    else { lw += (linha.length ? esp : 0) + pw; linha.push(p); }
  });
  if (linha.length) linhas.push(linha);
  linhas.forEach((l, i) => {
    let xx = x;
    l.forEach(p => { fonte(ctx, p.peso, tam, fam); ctx.fillStyle = p.cor; ctx.fillText(p.w, xx, y + Math.round(tam * 0.8) + i * alt); xx += ctx.measureText(p.w).width + esp; });
  });
  return y + linhas.length * alt;
}

// os ícones: o desenho em traço azul num círculo claro (u: um décimo do raio)
export function icone(ctx, tipo, cx, cy, r, { fundo = COR.azulClaro, traco = COR.azul } = {}) {
  const u = r / 10;
  ctx.save();
  ctx.fillStyle = fundo; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = traco; ctx.fillStyle = traco; ctx.lineWidth = Math.max(2.2, r * 0.085); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const linha = (a, b, c, d) => { ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(c, d); ctx.stroke(); };
  if (tipo === 'nota') {
    // a nota fiscal: o papel com o pé serrilhado e as linhas
    const x0 = cx - 4 * u, x1 = cx + 4 * u, y0 = cy - 5 * u, y1 = cy + 4.6 * u;
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y0); ctx.lineTo(x1, y1);
    for (let k = 1; k <= 4; k++) ctx.lineTo(x1 - k * 2 * u, k % 2 ? y1 - 1.3 * u : y1);
    ctx.lineTo(x0, y0); ctx.closePath(); ctx.stroke();
    linha(x0 + 1.8 * u, cy - 2.4 * u, x1 - 1.8 * u, cy - 2.4 * u);
    linha(x0 + 1.8 * u, cy, x1 - 1.8 * u, cy);
    linha(x0 + 1.8 * u, cy + 2.2 * u, cx + 0.6 * u, cy + 2.2 * u);
  } else if (tipo === 'pessoas') {
    // duas pessoas: a de trás menor
    ctx.beginPath(); ctx.arc(cx + 2.6 * u, cy - 1.8 * u, 1.7 * u, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx + 2.6 * u, cy + 4.4 * u, 3.4 * u, Math.PI * 1.18, Math.PI * 1.95); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx - 1.8 * u, cy - 2.4 * u, 2.2 * u, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx - 1.8 * u, cy + 5 * u, 4.4 * u, Math.PI * 1.06, Math.PI * 1.94); ctx.stroke();
  } else if (tipo === 'caixa') {
    // a caixa das mercadorias
    ctx.beginPath(); ctx.rect(cx - 4.4 * u, cy - 1.4 * u, 8.8 * u, 6 * u); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx - 4.4 * u, cy - 1.4 * u); ctx.lineTo(cx - 3.2 * u, cy - 4.4 * u); ctx.lineTo(cx + 3.2 * u, cy - 4.4 * u); ctx.lineTo(cx + 4.4 * u, cy - 1.4 * u); ctx.stroke();
    linha(cx, cy - 4.4 * u, cx, cy + 1.2 * u);
  } else if (tipo === 'grafico') {
    // as barras subindo (o lucro)
    linha(cx - 5 * u, cy + 4.6 * u, cx + 5 * u, cy + 4.6 * u);
    [[-4.1, 3], [-1.1, 5.4], [1.9, 8]].forEach(([dx, hh]) => { ctx.beginPath(); ctx.rect(cx + dx * u, cy + 4.6 * u - hh * u, 2.3 * u, hh * u); ctx.fill(); });
  } else if (tipo === 'guia') {
    // a guia com o código de barras
    caixa(ctx, cx - 5.2 * u, cy - 3.8 * u, 10.4 * u, 7.6 * u, 1.2 * u); ctx.stroke();
    [[-3.6, 0.6], [-2.5, 1.1], [-0.9, 0.5], [0.2, 1.2], [1.9, 0.6], [3.0, 0.8]].forEach(([dx, ww]) => { ctx.beginPath(); ctx.rect(cx + dx * u, cy - 2.2 * u, ww * u, 4.4 * u); ctx.fill(); });
  } else if (tipo === 'predio') {
    // o prédio da empresa
    ctx.beginPath(); ctx.rect(cx - 3.4 * u, cy - 5 * u, 6.8 * u, 9.6 * u); ctx.stroke();
    [-1.9, 0.5].forEach(dx => [-3.3, -0.9, 1.5].forEach(dy => { ctx.beginPath(); ctx.rect(cx + dx * u, cy + dy * u, 1.4 * u, 1.4 * u); ctx.fill(); }));
    linha(cx - 5.2 * u, cy + 4.6 * u, cx + 5.2 * u, cy + 4.6 * u);
  } else if (tipo === 'moedas') {
    // a pilha de moedas (a economia)
    [3.2, 1.0, -1.2].forEach(dy => {
      ctx.beginPath(); ctx.ellipse(cx - 0.8 * u, cy + dy * u, 4.4 * u, 1.7 * u, 0, 0, Math.PI * 2);
      ctx.fillStyle = fundo; ctx.fill(); ctx.stroke();
    });
    ctx.beginPath(); ctx.arc(cx + 3.8 * u, cy - 3.2 * u, 2.3 * u, 0, Math.PI * 2); ctx.fillStyle = COR.champ; ctx.fill(); ctx.stroke();
  }
  ctx.restore();
}
// a balança (o comparativo): a ilustração do título
export function balanca(ctx, cx, cy, s) {
  ctx.save();
  ctx.fillStyle = COR.champClaro; ctx.beginPath(); ctx.arc(cx, cy, s / 2, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = COR.azul; ctx.fillStyle = COR.azul; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.lineWidth = s * 0.035;
  const linha = (a, b, c, d) => { ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(c, d); ctx.stroke(); };
  linha(cx, cy - 0.27 * s, cx, cy + 0.25 * s);
  ctx.lineWidth = s * 0.05;
  linha(cx - 0.14 * s, cy + 0.27 * s, cx + 0.14 * s, cy + 0.27 * s);
  ctx.lineWidth = s * 0.035;
  // o travessão inclinado: o lado mais pesado desce
  const e = { x: cx - 0.29 * s, y: cy - 0.2 * s }, d = { x: cx + 0.29 * s, y: cy - 0.28 * s };
  linha(e.x, e.y, d.x, d.y);
  ctx.beginPath(); ctx.arc(cx, cy - 0.24 * s, 0.035 * s, 0, Math.PI * 2); ctx.fill();
  ctx.lineWidth = s * 0.018;
  [[e, 0.07], [d, -0.01]].forEach(([p, dy]) => {
    const py = cy + dy * s, r = 0.11 * s;
    linha(p.x, p.y, p.x - r, py); linha(p.x, p.y, p.x + r, py);
    ctx.beginPath(); ctx.arc(p.x, py, r, 0, Math.PI); ctx.closePath();
    ctx.fillStyle = COR.champ; ctx.fill();
    ctx.lineWidth = s * 0.025; ctx.strokeStyle = COR.azul; ctx.stroke(); ctx.lineWidth = s * 0.018;
  });
  ctx.restore();
}

// ---------- o que toda imagem tem ----------
function fundo(ctx, o) { ctx.fillStyle = COR.fundo; ctx.fillRect(0, 0, LARGURA, o.altura || 6000); }
// o cabeçalho da base e, no estudo preliminar, a marca ao lado do "2/5"; devolve onde o conteúdo começa
function topo(ctx, o) {
  const f = o.fontes;
  const y = cabecalho(ctx, 56, o.logo, f, o.pagina);
  if (o.ap.preliminar) {
    let x = LARGURA - M;
    if (o.pagina && o.pagina.total > 1) { fonte(ctx, 700, 22, f.texto); x -= ctx.measureText(o.pagina.n + '/' + o.pagina.total).width + 32 + 12; }
    fonte(ctx, 700, 20, f.texto);
    const t = 'Estudo preliminar', w = ctx.measureText(t).width + 2 * 19;
    pilula(ctx, t, x - w, 56 + 17, { f, fundo: COR.fundo, borda: COR.apagado, tinta: COR.cinza, tam: 20, alt: 42 });
  }
  return y + 44;
}
// o rodapé: logo depois do conteúdo, quando mede; no pé da imagem, quando pinta com a altura de todas
function fim(ctx, o, y) { return { altura: rodape(ctx, o.altura ? o.altura - RODAPE : y + 30, o.fontes) }; }

// ---------- 1. a resposta ----------
function pintarResposta(ctx, o) {
  const f = o.fontes, a = o.ap, r = a.resposta;
  fundo(ctx, o);
  let y = topo(ctx, o);
  const ILUS = 150, larg = W - ILUS - 24, y0 = y;
  ctx.fillStyle = COR.tinta; fonte(ctx, 600, 62, f.titulo);
  y = escrever(ctx, quebrar(ctx, a.titulo, larg), M, y, 62, 70) + 8;
  ctx.fillStyle = COR.cinza; fonte(ctx, 500, 28, f.texto);
  y = escrever(ctx, quebrar(ctx, [a.empresa, a.data].filter(Boolean).join(' · '), larg), M, y, 28, 38);
  balanca(ctx, LARGURA - M - ILUS / 2, y0 + ILUS / 2 - 8, ILUS);
  y = Math.max(y, y0 + ILUS - 8) + 30;

  // o cartão do recomendado
  const PAD = 34, xi = M + PAD, li = W - 2 * PAD;
  fonte(ctx, 700, 50, f.texto); const ln = quebrar(ctx, r.nome, li);
  fonte(ctx, 500, 28, f.texto); const lf = quebrar(ctx, r.frase, li);
  const H_DEST = r.destaque ? 92 : 0;
  const h = PAD + 42 + 22 + ln.length * 58 + H_DEST + 6 + lf.length * 38 + PAD;
  caixa(ctx, M, y, W, h, 28);
  ctx.fillStyle = COR.champClaro; ctx.fill();
  ctx.lineWidth = 5; ctx.strokeStyle = COR.champ; ctx.stroke();
  let yy = y + PAD;
  pilula(ctx, r.selo, xi, yy, { f });
  yy += 42 + 22;
  ctx.fillStyle = COR.tinta; fonte(ctx, 700, 50, f.texto);
  yy = escrever(ctx, ln, xi, yy, 50, 58);
  if (r.destaque) {
    ctx.fillStyle = COR.azul; fonte(ctx, 700, 76, f.texto);
    ctx.fillText(r.destaque, xi, yy + 74);
    const wD = ctx.measureText(r.destaque).width;
    if (xi + wD + 130 < M + W - PAD) icone(ctx, 'moedas', M + W - PAD - 50, yy + 46, 46, { fundo: COR.fundo });
    yy += H_DEST;
  }
  yy += 6;
  ctx.fillStyle = COR.tinta; fonte(ctx, 500, 28, f.texto);
  escrever(ctx, lf, xi, yy, 28, 38);
  y += h + 40;

  // os impostos de cada regime no ano
  ctx.fillStyle = COR.tinta; fonte(ctx, 600, 40, f.titulo);
  y = escrever(ctx, quebrar(ctx, 'Os impostos de ' + a.ano + ' em cada regime', W), M, y, 40, 48) + 4;
  ctx.fillStyle = COR.cinza; fonte(ctx, 400, 24, f.texto);
  y = escrever(ctx, quebrar(ctx, 'Quanto a empresa pagaria no ano, com os números ' + (a.periodo ? 'de ' + a.periodo : 'dos últimos 12 meses') + '.', W), M, y, 24, 33) + 26;
  const VAL = 290, BW = W - VAL;
  const max = Math.max(1, ...a.linhas.filter(l => l.total != null).map(l => l.total));
  a.linhas.forEach(l => {
    ctx.fillStyle = COR.tinta; fonte(ctx, 700, 30, f.texto);
    ctx.fillText(l.rotulo, M, y + 28);
    let x = M + ctx.measureText(l.rotulo).width + 14;
    if (l.recomendado) { marca(ctx, x + 16, y + 18, 16, COR.champ, COR.champTinta); x += 44; }
    if (l.hoje) pilula(ctx, 'hoje', x, y + 1, { f, fundo: COR.fundo, borda: COR.linha, tinta: COR.cinza, tam: 19, alt: 34 });
    y += 46;
    if (l.total == null) {
      ctx.fillStyle = COR.cinza; fonte(ctx, 500, 25, f.texto);
      y = escrever(ctx, quebrar(ctx, 'Não entra em ' + a.ano + ': ' + l.impede + '.', W), M, y, 25, 34) + 26;
      return;
    }
    const w = Math.max(8, BW * l.total / max);
    barra(ctx, M, y, w, 40, l.recomendado ? COR_REC : COR_OUTRO);
    ctx.fillStyle = COR.tinta; fonte(ctx, 700, 32, f.texto);
    ctx.fillText(reais(l.total), M + w + 18, y + 31);
    y += 40 + 6;
    ctx.fillStyle = COR.cinza; fonte(ctx, 400, 23, f.texto);
    ctx.fillText(porcento(l.aliquota) + ' do faturamento', M, y + 22);
    y += 30;
    if (l.impede) {
      ctx.fillStyle = COR.tinta; fonte(ctx, 600, 23, f.texto);
      y = escrever(ctx, quebrar(ctx, 'Não dá pra optar: ' + l.impede + '.', W), M, y + 2, 23, 31);
    }
    y += 24;
  });
  return fim(ctx, o, y);
}

// ---------- 2. o ano a ano ----------
// a legenda das cores: o recomendado, os outros e o ✓ do menor custo do ano (quebra a linha quando não cabe)
function legendaDasCores(ctx, a, y, f) {
  const itens = [
    { desenho: (x, yy) => { caixa(ctx, x, yy - 11, 26, 22, 5); ctx.fillStyle = COR_REC; ctx.fill(); }, w: 26, t: 'Recomendado pra ' + a.ano },
    { desenho: (x, yy) => { caixa(ctx, x, yy - 11, 26, 22, 5); ctx.fillStyle = COR_OUTRO; ctx.fill(); }, w: 26, t: 'Os outros regimes' },
    { desenho: (x, yy) => marca(ctx, x + 12, yy, 12), w: 24, t: 'O menor custo de cada cenário' }
  ];
  fonte(ctx, 500, 22, f.texto);
  let x = M;
  itens.forEach(it => {
    const wt = it.w + 10 + ctx.measureText(it.t).width;
    if (x > M && x + wt > M + W) { x = M; y += 36; }
    it.desenho(x, y + 14);
    ctx.fillStyle = COR.cinza; fonte(ctx, 500, 22, f.texto);
    ctx.fillText(it.t, x + it.w + 10, y + 22);
    x += wt + 28;
  });
  return y + 30;
}
function pintarAnos(ctx, o) {
  const f = o.fontes, a = o.ap;
  fundo(ctx, o);
  let y = topo(ctx, o);
  y = titulo(ctx, 'Ano a ano', 'A reforma tributária muda o cálculo a partir de 2027.', y, f) + 24;
  y = legendaDasCores(ctx, a, y, f) + 26;
  const NOME = 250, VAL = 230, x0 = M + NOME, BW = W - NOME - VAL;
  const max = Math.max(1, ...a.anos.flatMap(x => x.valores.map(v => v.total || 0)));
  a.anos.forEach(bl => {
    ctx.fillStyle = COR.azulEscuro; fonte(ctx, 700, 30, f.texto);
    ctx.fillText(bl.rotulo, M, y + 27);
    if (bl.sub) {
      const wt = ctx.measureText(bl.rotulo).width;
      ctx.fillStyle = COR.cinza; fonte(ctx, 500, 23, f.texto);
      ctx.fillText('· ' + bl.sub, M + wt + 12, y + 27);
    }
    y += 48;
    bl.valores.forEach(v => {
      const rec = v.id === a.resposta.regime;
      ctx.fillStyle = COR.tinta; fonte(ctx, rec ? 700 : 500, 25, f.texto);
      ctx.fillText(ROTULO_REGIME[v.id], M, y + 26);
      if (v.total == null) {
        ctx.fillStyle = COR.cinza; fonte(ctx, 500, 23, f.texto);
        ctx.fillText('não entra: o faturamento passa do limite', x0, y + 26);
        y += 48;
        return;
      }
      const w = Math.max(6, BW * v.total / max);
      barra(ctx, x0, y + 4, w, 28, rec ? COR_REC : COR_OUTRO);
      ctx.fillStyle = COR.tinta; fonte(ctx, 700, 25, f.texto);
      const t = reais(v.total);
      ctx.fillText(t, x0 + w + 14, y + 27);
      if (bl.melhor === v.id) marca(ctx, x0 + w + 14 + ctx.measureText(t).width + 26, y + 18, 13);
      y += 48;
    });
    y += 24;
  });
  if (a.fraseDosAnos) {
    fonte(ctx, 600, 27, f.texto);
    const ln = quebrar(ctx, a.fraseDosAnos, W - 60);
    const h = 2 * 26 + ln.length * 37;
    caixa(ctx, M, y, W, h, 22);
    ctx.fillStyle = COR.cartao; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = COR.linha; ctx.stroke();
    ctx.fillStyle = COR.tinta;
    escrever(ctx, ln, M + 30, y + 26, 27, 37);
    y += h;
  }
  return fim(ctx, o, y);
}

// ---------- 3. pra onde vai o imposto ----------
function pintarComposicao(ctx, o) {
  const f = o.fontes, a = o.ap;
  fundo(ctx, o);
  let y = topo(ctx, o);
  y = titulo(ctx, 'Pra onde vai o imposto', 'Em ' + a.ano + ', por tipo de imposto.', y, f) + 28;
  const max = Math.max(1, ...a.composicao.flatMap(c => c.partes.map(p => p.valor)));
  const rotulo = Object.fromEntries(a.legenda.map(g => [g.grupo, g.rotulo]));
  const PAD = 26, R = 22, LINHA = 54;
  const xIc = M + PAD + R, xL = M + PAD + 2 * R + 16, NOME = 300, xB = xL + NOME, VAL = 170, BW = M + W - PAD - VAL - xB - 12;
  a.composicao.forEach(c => {
    const h = PAD + 44 + 14 + c.partes.length * LINHA - 10 + PAD;
    caixa(ctx, M, y, W, h, 24);
    ctx.fillStyle = c.recomendado ? COR.champClaro : COR.cartao; ctx.fill();
    ctx.lineWidth = c.recomendado ? 4 : 2; ctx.strokeStyle = c.recomendado ? COR.champ : COR.linha; ctx.stroke();
    let yy = y + PAD;
    ctx.fillStyle = COR.tinta; fonte(ctx, 700, 32, f.texto);
    ctx.fillText(c.rotulo, M + PAD, yy + 31);
    let x = M + PAD + ctx.measureText(c.rotulo).width + 14;
    if (c.recomendado) x += pilula(ctx, 'Recomendado', x, yy + 2, { f, tam: 19, alt: 36 }) + 10;
    if (c.hoje) pilula(ctx, 'hoje', x, yy + 2, { f, fundo: COR.fundo, borda: COR.linha, tinta: COR.cinza, tam: 19, alt: 36 });
    ctx.textAlign = 'right'; ctx.fillStyle = COR.tinta; fonte(ctx, 700, 32, f.texto);
    ctx.fillText(reais(c.total), M + W - PAD, yy + 31);
    ctx.textAlign = 'left';
    yy += 44 + 14;
    c.partes.forEach(p => {
      icone(ctx, ICONE[p.grupo], xIc, yy + 20, R, { fundo: c.recomendado ? COR.fundo : COR.azulClaro });
      ctx.fillStyle = COR.tinta; fonte(ctx, 500, 26, f.texto);
      ctx.fillText(rotulo[p.grupo] || p.grupo, xL, yy + 29);
      barra(ctx, xB, yy + 11, Math.max(6, BW * p.valor / max), 18, c.recomendado ? COR_REC : COR_OUTRO);
      ctx.textAlign = 'right'; fonte(ctx, 600, 26, f.texto); ctx.fillStyle = COR.tinta;
      ctx.fillText(reais(p.valor), M + W - PAD, yy + 29);
      ctx.textAlign = 'left';
      yy += LINHA;
    });
    y += h + 16;
  });
  y += 12;
  a.legenda.forEach(g => {
    y = escreverPedacos(ctx, [{ t: g.rotulo + ':', peso: 700, cor: COR.tinta }, { t: g.desc + '.', peso: 400, cor: COR.cinza }], M, y, W, 24, 33, f.texto) + 6;
  });
  if (a.notaDoLucro) y = escreverPedacos(ctx, [{ t: a.notaDoLucro, peso: 400, cor: COR.cinza }], M, y + 8, W, 24, 33, f.texto);
  return fim(ctx, o, y);
}

// ---------- 4. o que decide ----------
// a régua da margem de lucro: onde o Real custa menos (abaixo do empate) e onde o Presumido custa menos, e a empresa nela
function pintarMargem(ctx, a, y, f) {
  const mg = a.margem;
  ctx.fillStyle = COR.tinta; fonte(ctx, 600, 36, f.titulo);
  y = escrever(ctx, quebrar(ctx, mg.titulo, W), M, y, 36, 44) + 18;
  const alvo = Math.max(mg.empate * 2, Math.max(0, mg.empresa) * 1.3, mg.empate + 0.05);
  const max = Math.ceil(alvo * 20 - 1e-9) / 20;
  const px = v => M + W * Math.min(1, Math.max(0, v / max));
  // a empresa, em cima da régua
  const xm = px(Math.min(Math.max(mg.empresa, 0), max));
  const rot = mg.lucro < 0 ? 'a empresa: prejuízo' : 'a empresa: ' + porcento(mg.empresa);
  ctx.fillStyle = COR.tinta; fonte(ctx, 700, 25, f.texto);
  const wr = ctx.measureText(rot).width;
  ctx.fillText(rot, Math.min(Math.max(xm - wr / 2, M), M + W - wr), y + 24);
  ctx.beginPath(); ctx.moveTo(xm - 12, y + 34); ctx.lineTo(xm + 12, y + 34); ctx.lineTo(xm, y + 52); ctx.closePath(); ctx.fill();
  y += 58;
  // as duas faixas
  const H = 66, xe = px(mg.empate);
  ctx.save();
  caixa(ctx, M, y, W, H, 16); ctx.clip();
  [{ de: M, ate: xe, reg: mg.abaixo }, { de: xe, ate: M + W, reg: mg.acima }].forEach(z => {
    ctx.fillStyle = z.reg === mg.recomendado ? ZONA_REC : ZONA_OUTRO;
    ctx.fillRect(z.de, y, z.ate - z.de, H);
    // o nome de quem custa menos na faixa, quando cabe
    fonte(ctx, 600, 23, f.texto);
    const opcoes = [ROTULO_REGIME[z.reg] + ' custa menos', ROTULO_REGIME[z.reg].replace('Lucro ', '') + ' custa menos'];
    const t = opcoes.find(s => ctx.measureText(s).width + 28 <= z.ate - z.de);
    if (t) { ctx.fillStyle = COR.tinta; ctx.textAlign = 'center'; ctx.fillText(t, (z.de + z.ate) / 2, y + H / 2 + 8); ctx.textAlign = 'left'; }
  });
  ctx.restore();
  caixa(ctx, M, y, W, H, 16); ctx.lineWidth = 2; ctx.strokeStyle = COR.linha; ctx.stroke();
  // o empate
  ctx.strokeStyle = COR.tinta; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(xe, y - 6); ctx.lineTo(xe, y + H + 6); ctx.stroke();
  y += H + 10;
  fonte(ctx, 700, 23, f.texto);
  const te = 'empate: ' + porcento(mg.empate), we = ctx.measureText(te).width;
  const xt = Math.min(Math.max(xe - we / 2, M), M + W - we);
  ctx.fillStyle = COR.tinta; ctx.fillText(te, xt, y + 22);
  fonte(ctx, 500, 21, f.texto); ctx.fillStyle = COR.cinza;
  const t0 = '0%', tm = porcento(max, 0), w0 = ctx.measureText(t0).width, wm = ctx.measureText(tm).width;
  if (xt > M + w0 + 16) ctx.fillText(t0, M, y + 22);
  if (xt + we + 16 < M + W - wm) { ctx.textAlign = 'right'; ctx.fillText(tm, M + W, y + 22); ctx.textAlign = 'left'; }
  y += 44;
  ctx.fillStyle = COR.tinta; fonte(ctx, 500, 26, f.texto);
  y = escrever(ctx, quebrar(ctx, mg.frase, W), M, y, 26, 35) + 8;
  ctx.fillStyle = COR.cinza; fonte(ctx, 400, 24, f.texto);
  return escrever(ctx, quebrar(ctx, mg.daEmpresa, W), M, y, 24, 33);
}
// a régua do limite do Simples: o faturamento do ano até agora, o ritmo e os R$ 4,8 milhões
function pintarLimite(ctx, a, y, f) {
  const lm = a.limite;
  ctx.fillStyle = COR.tinta; fonte(ctx, 600, 36, f.titulo);
  y = escrever(ctx, quebrar(ctx, lm.titulo, W), M, y, 36, 44) + 16;
  const max = Math.max(lm.limite, lm.projecao) * 1.1;
  const px = v => M + W * Math.min(1, Math.max(0, v / max));
  const xl = px(lm.limite);
  fonte(ctx, 700, 23, f.texto);
  const tl = 'limite: ' + milhoes(lm.limite), wl = ctx.measureText(tl).width;
  ctx.fillStyle = COR.tinta; ctx.fillText(tl, Math.min(Math.max(xl - wl / 2, M), M + W - wl), y + 22);
  y += 36;
  const H = 34;
  ctx.save();
  caixa(ctx, M, y, W, H, H / 2); ctx.clip();
  ctx.fillStyle = COR.cartao; ctx.fillRect(M, y, W, H);
  ctx.fillStyle = COR.azulClaro; ctx.fillRect(M, y, px(lm.projecao) - M, H);
  ctx.fillStyle = COR.azul; ctx.fillRect(M, y, px(lm.acumulado) - M, H);
  ctx.restore();
  caixa(ctx, M, y, W, H, H / 2); ctx.lineWidth = 2; ctx.strokeStyle = COR.linha; ctx.stroke();
  ctx.strokeStyle = COR.tinta; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(xl, y - 8); ctx.lineTo(xl, y + H + 8); ctx.stroke();
  y += H + 12;
  fonte(ctx, 500, 22, f.texto); ctx.fillStyle = COR.cinza;
  // o ano de agora (até o mês e no ritmo de hoje) ou, sem a receita datada, os últimos 12 meses
  const ta = lm.modo === 'doze' ? 'últimos 12 meses: ' + milhoes(lm.acumulado)
    : 'até ' + (lm.ate ? ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'][Number(lm.ate.slice(5, 7)) - 1] : 'agora') + ': ' + milhoes(lm.acumulado);
  ctx.fillText(ta, M, y + 22);
  const tp = 'no ritmo de hoje: ' + milhoes(lm.projecao), wp = ctx.measureText(tp).width;
  if (lm.modo !== 'doze' && M + ctx.measureText(ta).width + 30 < M + W - wp) { ctx.textAlign = 'right'; ctx.fillText(tp, M + W, y + 22); ctx.textAlign = 'left'; }
  y += 44;
  ctx.fillStyle = COR.tinta; fonte(ctx, 500, 26, f.texto);
  return escrever(ctx, quebrar(ctx, lm.frase, W), M, y, 26, 35);
}
function pintarDecide(ctx, o) {
  const f = o.fontes, a = o.ap;
  fundo(ctx, o);
  let y = topo(ctx, o);
  y = titulo(ctx, 'O que decide', 'Os números da empresa ' + (a.periodo ? 'de ' + a.periodo : 'dos últimos 12 meses') + '.', y, f) + 28;
  const G = 20, tw = (W - G) / 2, th = 124;
  a.numeros.forEach((n, i) => {
    const x = M + (i % 2) * (tw + G), yt = y + Math.floor(i / 2) * (th + G);
    caixa(ctx, x, yt, tw, th, 22);
    ctx.fillStyle = COR.cartao; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = COR.linha; ctx.stroke();
    icone(ctx, n.icone, x + 24 + 32, yt + th / 2, 32);
    ctx.fillStyle = COR.cinza; fonte(ctx, 500, 23, f.texto);
    ctx.fillText(n.rotulo, x + 112, yt + 48);
    ctx.fillStyle = COR.tinta; fonte(ctx, 700, n.texto ? 30 : 36, f.texto);
    ctx.fillText(n.texto || reais(n.valor), x + 112, yt + 92);
  });
  y += Math.ceil(a.numeros.length / 2) * (th + G) + 22;
  if (a.margem) y = pintarMargem(ctx, a, y, f) + 34;
  if (a.limite) y = pintarLimite(ctx, a, y, f) + 34;
  if (!a.margem && !a.limite) {
    fonte(ctx, 500, 26, f.texto);
    const ln = quebrar(ctx, 'Se o faturamento, a folha ou o lucro mudarem bastante, o regime que custa menos pode ser outro: vale refazer o estudo a cada ano.', W - 60);
    const h = 26 + 40 + 10 + ln.length * 35 + 26;
    caixa(ctx, M, y, W, h, 22);
    ctx.fillStyle = COR.cartao; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = COR.linha; ctx.stroke();
    ctx.fillStyle = COR.tinta; fonte(ctx, 600, 32, f.titulo);
    ctx.fillText('O que pode mudar o resultado', M + 30, y + 26 + 32);
    ctx.fillStyle = COR.tinta; fonte(ctx, 500, 26, f.texto);
    escrever(ctx, ln, M + 30, y + 26 + 40 + 10, 26, 35);
    y += h;
  }
  return fim(ctx, o, y);
}

// ---------- 5. os próximos passos ----------
function pintarPassos(ctx, o) {
  const f = o.fontes, a = o.ap;
  fundo(ctx, o);
  let y = topo(ctx, o);
  y = titulo(ctx, 'Próximos passos', (a.resposta.fica ? 'Pra seguir pagando menos em ' : 'Pra pagar menos em ') + a.ano + '.', y, f) + 34;
  const R = 28, cx = M + R, x0 = M + 2 * R + 26, lt = M + W - x0;
  const centros = [];
  a.passos.forEach((p, i) => {
    centros.push(y + R);
    let ye = y;
    if (p.quando) { pilula(ctx, p.quando, x0, ye, { f, fundo: COR.champClaro, borda: COR.champ, tinta: COR.champTinta, tam: 21, alt: 38 }); ye += 38 + 10; }
    ctx.fillStyle = COR.tinta; fonte(ctx, 700, 31, f.texto);
    ye = escrever(ctx, quebrar(ctx, p.titulo, lt), x0, ye, 31, 39) + 4;
    ctx.fillStyle = COR.cinza; fonte(ctx, 400, 25, f.texto);
    ye = escrever(ctx, quebrar(ctx, p.texto, lt), x0, ye, 25, 34);
    numero(ctx, i + 1, cx, y + R, R, f);
    y = Math.max(ye, y + 2 * R) + 30;
  });
  ctx.strokeStyle = COR.linha; ctx.lineWidth = 4; ctx.lineCap = 'butt';
  for (let i = 0; i < centros.length - 1; i++) {
    ctx.beginPath(); ctx.moveTo(cx, centros[i] + R + 6); ctx.lineTo(cx, centros[i + 1] - R - 6); ctx.stroke();
  }
  y += 8;
  // as notas do estudo
  const PAD = 26, xt = M + PAD + 26, lt2 = M + W - PAD - xt;
  fonte(ctx, 400, 23, f.texto);
  const blocos = a.notas.map(t => quebrar(ctx, t, lt2));
  const h = 2 * PAD + blocos.reduce((s, l) => s + l.length * 31, 0) + (blocos.length - 1) * 10;
  caixa(ctx, M, y, W, h, 22);
  ctx.fillStyle = COR.cartao; ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = COR.linha; ctx.stroke();
  let yy = y + PAD;
  blocos.forEach((l, i) => {
    bolinha(ctx, M + PAD + 6, yy + 16);
    const destaque = i === 0 && a.preliminar;
    ctx.fillStyle = destaque ? COR.tinta : COR.cinza; fonte(ctx, destaque ? 600 : 400, 23, f.texto);
    yy = escrever(ctx, l, xt, yy, 23, 31) + 10;
  });
  y += h;
  return fim(ctx, o, y);
}

export const PINTORES = [pintarResposta, pintarAnos, pintarComposicao, pintarDecide, pintarPassos];

// as imagens da apresentação, na ordem de mandar (canvas de 1080 px de largura, todos da mesma altura). ap: o que
// apresentacaoDoEstudo devolve; opc: { logo (Image carregada), fontes }
export async function imagensDaApresentacao(ap, opc = {}, doc = document) {
  await carregarFontes(doc);
  const o = { ...opc, ap, fontes: opc.fontes || FONTES };
  const n = PINTORES.length;
  const pagina = i => ({ n: i + 1, total: n });
  // a primeira passada mede cada uma (num rascunho); a segunda pinta todas com a altura da maior
  const alturas = PINTORES.map((p, i) => {
    const rasc = doc.createElement('canvas');
    rasc.width = LARGURA; rasc.height = 10;
    return p(rasc.getContext('2d'), { ...o, pagina: pagina(i) }).altura;
  });
  const H = Math.max(ALTURA_MIN, Math.ceil(Math.max(...alturas)));
  return PINTORES.map((p, i) => {
    const c = doc.createElement('canvas');
    c.width = LARGURA; c.height = H;
    p(c.getContext('2d'), { ...o, pagina: pagina(i), altura: H });
    return caber(c, doc);
  });
}
