// ============================================================================
// MACEDO & REIS — As imagens da apresentação do estudo tributário (29/11/2026, pedido do Samuel: "algo objetivo, de
// simples entendimento para o cliente e de forma bem ilustrada"; no fim do dia, o visual formal: "deixar um pouco mais
// sofisticada a apresentação? mais formal talvez, mas mantendo o tom ilustrativo e sem complicar os textos"). São cinco,
// na ordem de mandar (o conteúdo vem pronto de comparativo-apresentacao.js; aqui só se desenha):
// 1. a resposta: o título com a balança, o quadro azul-marinho do recomendado (o quanto economiza) e os impostos de cada
//    regime em barras;
// 2. o ano a ano: as barras dos três cenários (os últimos 12 meses, 2027 e 2028), com o ✓ do menor custo de cada um;
// 3. para onde vai o imposto: um cartão por regime, com o ícone e a barra de cada tipo de imposto;
// 4. o que decide: os números da empresa em quadros e, quando cabe, a régua da margem de lucro (o empate entre o
//    Presumido e o Real) e a do limite do Simples;
// 5. os próximos passos, numa linha do tempo, e as notas do estudo.
// O visual formal: o azul-marinho (MARINHO) nos títulos, no quadro da resposta e na linha do tempo; o champanhe da logo nas
// barras do recomendado e no valor da economia; o bronze escuro (BRONZE) no texto de destaque sobre o branco ("recomendado",
// as datas dos passos, o "Estudo preliminar"); fios finos no lugar das caixas cheias, ícones só em traço e nenhuma pílula.
// O texto sobre o fundo: o marinho sobre o branco a 12,4:1, o bronze a 5,4:1, o champanhe sobre o marinho a 5,9:1. As cores
// das barras: o recomendado em champanhe (COR_REC) e os outros regimes em cinza-azulado (COR_OUTRO), conferidas com o
// validador de cores do dataviz (o par separa para os daltônicos e para quem enxerga todas as cores); toda barra leva o valor
// escrito, que é o que dispensa o contraste de 3:1 da barra clara.
// Todas têm a mesma altura (a maior, de ALTURA_MIN a 1600 px): é uma apresentação, e o PDF sai com as páginas iguais. A sobra
// de cada uma vai entre os blocos (folga: até FOLGA_MAX em cada vão), e o resto fica embaixo. A base (o tamanho, as cores, as
// letras, a logo com o nome) é a de imagens-whats.js; o fio do cabeçalho e o rodapé, com o número da página, são daqui.
// ============================================================================
import { LARGURA, M, W, COR, FONTES, ESCRITORIO, carregarFontes, fonte, quebrar, escrever, caixa, marca, cabecalho, caber } from './imagens-whats.js';
import { ROTULO_REGIME } from './comparativo-motor.js';
import { reais, porcento, milhoes } from './comparativo-apresentacao.js';

export const ALTURA_MIN = 1350;
export const COR_REC = COR.champ;
export const COR_OUTRO = '#C8D3DF';
export const MARINHO = '#1E3554';
export const BRONZE = '#8A6327';
export const OURO_CLARO = '#F1D3A8';           // o texto pequeno sobre o marinho (8,6:1)
export const BRANCO = '#FFFFFF';
export const SUAVE = '#F6F8FB';                // o fundo do quadro da conclusão e da régua do limite
export const FIO = COR.linha;                  // os fios
const TRILHO = '#C9D6E4';               // o ritmo do ano, na régua do limite
// as faixas da régua da margem (claras: são blocos grandes, com o nome escrito dentro)
const ZONA_REC = '#F6E3C9', ZONA_OUTRO = '#E8EDF3';
const RODAPE = 96;
const FOLGA_MAX = 56;
const FOLGA_PASSOS = 160;               // a linha do tempo pode se estender pela página
const ICONE = { das: 'guia', vendas: 'nota', folha: 'pessoas', lucro: 'grafico' };
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

// ---------- os desenhos pequenos ----------
// a barra: reta no começo (a linha de base), com a ponta do valor levemente arredondada
export function barra(ctx, x, y, w, h, cor) {
  const r = Math.max(0, Math.min(4, h / 2, w / 2));
  ctx.beginPath();
  ctx.moveTo(x, y); ctx.lineTo(x + w - r, y); ctx.arcTo(x + w, y, x + w, y + r, r);
  ctx.lineTo(x + w, y + h - r); ctx.arcTo(x + w, y + h, x + w - r, y + h, r); ctx.lineTo(x, y + h); ctx.closePath();
  ctx.fillStyle = cor; ctx.fill();
}
// o que vai ao lado do nome do regime ("recomendado", "regime atual"), separado por um fio; base: a linha do texto
function etiquetas(ctx, l, x, base, f) {
  const itens = [];
  if (l.recomendado) itens.push({ t: 'recomendado', cor: BRONZE, peso: 700 });
  if (l.hoje) itens.push({ t: 'regime atual', cor: COR.cinza, peso: 500 });
  let xx = x;
  itens.forEach(it => {
    ctx.fillStyle = FIO; ctx.fillRect(xx, base - 18, 2, 22);
    xx += 2 + 14;
    fonte(ctx, it.peso, 22, f.texto); ctx.fillStyle = it.cor; ctx.textAlign = 'left';
    ctx.fillText(it.t, xx, base);
    xx += ctx.measureText(it.t).width + 16;
  });
}
// o carimbo do estudo preliminar: o texto em bronze num retângulo de fio, alinhado à direita em xDir
function carimbo(ctx, t, xDir, y, f) {
  fonte(ctx, 700, 20, f.texto);
  const w = ctx.measureText(t).width + 2 * 16, h = 40;
  caixa(ctx, xDir - w, y, w, h, 4);
  ctx.lineWidth = 2; ctx.strokeStyle = BRONZE; ctx.stroke();
  ctx.fillStyle = BRONZE; ctx.textAlign = 'left';
  ctx.fillText(t, xDir - w + 16, y + 27);
}
// o texto que não cabe na largura termina com reticências (o nome de uma empresa, ao lado do valor)
function cortar(ctx, t, larg) {
  let s = String(t == null ? '' : t);
  if (ctx.measureText(s).width <= larg) return s;
  while (s.length > 1 && ctx.measureText(s.trimEnd() + '…').width > larg) s = s.slice(0, -1);
  return s.trimEnd() + '…';
}
// o texto com pedaços de pesos e cores diferentes ("Sobre a folha: o INSS..."), quebrado na largura: as linhas, e escrever
// devolve onde terminou
function linhasDePedacos(ctx, pedacos, larg, tam, fam) {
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
  return linhas;
}
function escreverPedacos(ctx, pedacos, x, y, larg, tam, alt, fam) {
  fonte(ctx, 400, tam, fam);
  const esp = ctx.measureText(' ').width;
  const linhas = linhasDePedacos(ctx, pedacos, larg, tam, fam);
  linhas.forEach((l, i) => {
    let xx = x;
    l.forEach(p => { fonte(ctx, p.peso, tam, fam); ctx.fillStyle = p.cor; ctx.fillText(p.w, xx, y + Math.round(tam * 0.8) + i * alt); xx += ctx.measureText(p.w).width + esp; });
  });
  return y + linhas.length * alt;
}

// os ícones, só em traço (u: um décimo do raio); aro: o círculo fino em volta (a cor), fundo: o círculo cheio (a cor)
export function icone(ctx, tipo, cx, cy, r, { traco = MARINHO, aro = null, fundo = null } = {}) {
  const u = r / 10;
  ctx.save();
  if (fundo) { ctx.fillStyle = fundo; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill(); }
  if (aro) { ctx.strokeStyle = aro; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx, cy, r - 1, 0, Math.PI * 2); ctx.stroke(); }
  ctx.strokeStyle = traco; ctx.fillStyle = traco; ctx.lineWidth = Math.max(2, r * 0.08); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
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
  } else if (tipo === 'lista') {
    // a prancheta das declarações: a folha com o prendedor e as linhas marcadas
    caixa(ctx, cx - 4 * u, cy - 4.4 * u, 8 * u, 9.6 * u, 0.8 * u); ctx.stroke();
    caixa(ctx, cx - 1.7 * u, cy - 5.6 * u, 3.4 * u, 2 * u, 0.5 * u); ctx.fill();
    [-1.6, 0.8, 3.2].forEach(dy => { ctx.beginPath(); ctx.arc(cx - 2.2 * u, cy + dy * u, 0.55 * u, 0, Math.PI * 2); ctx.fill(); linha(cx - 0.8 * u, cy + dy * u, cx + 2.4 * u, cy + dy * u); });
  } else if (tipo === 'predio') {
    // o prédio da empresa
    ctx.beginPath(); ctx.rect(cx - 3.4 * u, cy - 5 * u, 6.8 * u, 9.6 * u); ctx.stroke();
    [-1.9, 0.5].forEach(dx => [-3.3, -0.9, 1.5].forEach(dy => { ctx.beginPath(); ctx.rect(cx + dx * u, cy + dy * u, 1.4 * u, 1.4 * u); ctx.fill(); }));
    linha(cx - 5.2 * u, cy + 4.6 * u, cx + 5.2 * u, cy + 4.6 * u);
  }
  ctx.restore();
}
// a balança (o comparativo), o desenho do título: o traço azul-marinho, os pratos em champanhe, dentro de um aro fino
export function balanca(ctx, cx, cy, s) {
  ctx.save();
  ctx.strokeStyle = COR_REC; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, cy, s / 2 - 1, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = MARINHO; ctx.fillStyle = MARINHO; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const linha = (a, b, c, d) => { ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(c, d); ctx.stroke(); };
  ctx.lineWidth = s * 0.026;
  linha(cx, cy - 0.25 * s, cx, cy + 0.23 * s);
  ctx.lineWidth = s * 0.034;
  linha(cx - 0.12 * s, cy + 0.25 * s, cx + 0.12 * s, cy + 0.25 * s);
  // o travessão inclinado: o lado mais pesado desce
  ctx.lineWidth = s * 0.026;
  const e = { x: cx - 0.27 * s, y: cy - 0.17 * s }, d = { x: cx + 0.27 * s, y: cy - 0.25 * s };
  linha(e.x, e.y, d.x, d.y);
  ctx.beginPath(); ctx.arc(cx, cy - 0.21 * s, 0.028 * s, 0, Math.PI * 2); ctx.fill();
  [[e, 0.07], [d, -0.01]].forEach(([p, dy]) => {
    const py = cy + dy * s, r = 0.1 * s;
    ctx.lineWidth = s * 0.014;
    linha(p.x, p.y, p.x - r, py); linha(p.x, p.y, p.x + r, py);
    ctx.beginPath(); ctx.arc(p.x, py, r, 0, Math.PI); ctx.closePath();
    ctx.fillStyle = COR_REC; ctx.fill();
    ctx.lineWidth = s * 0.02; ctx.strokeStyle = MARINHO; ctx.stroke();
  });
  ctx.restore();
}

// ---------- o que toda imagem tem ----------
export function fundo(ctx, o) { ctx.fillStyle = BRANCO; ctx.fillRect(0, 0, LARGURA, o.altura || 6000); }
// o cabeçalho: a logo e o nome (a base), o carimbo do estudo preliminar à direita e o fio azul-marinho embaixo; devolve onde
// o conteúdo começa
export function topo(ctx, o) {
  const f = o.fontes;
  const y = cabecalho(ctx, 56, o.logo, f, null);
  if (o.ap.preliminar) carimbo(ctx, 'Estudo preliminar', LARGURA - M, 56 + 18, f);
  ctx.fillStyle = MARINHO; ctx.fillRect(M, y + 26, W, 2);
  return y + 26 + 2 + 40;
}
// o título da página, em azul-marinho, e a frase de baixo; devolve onde terminou
export function tituloDaPagina(ctx, t, sub, y, f) {
  ctx.fillStyle = MARINHO; fonte(ctx, 600, 54, f.titulo);
  y = escrever(ctx, quebrar(ctx, t, W), M, y, 54, 62) + 8;
  if (!sub) return y;
  ctx.fillStyle = COR.cinza; fonte(ctx, 400, 26, f.texto);
  return escrever(ctx, quebrar(ctx, sub, W), M, y, 26, 36);
}
// o rodapé: o fio, o escritório com o registro no CRC e o número da página. Logo depois do conteúdo, quando mede; no pé da
// imagem, quando pinta com a altura de todas
export function fim(ctx, o, y) {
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
// a sobra de cada vão entre os blocos: quando pinta, a altura que a imagem tem a mais (a maior das cinco dá a altura de
// todas) vai para os n vãos, até teto em cada um (FOLGA_MAX); quando mede, nenhuma. Nunca logo depois do título: o conteúdo
// começa na mesma altura em todas
export function folga(o, n, teto = FOLGA_MAX) {
  if (!o.altura || !o.medida || n < 1) return 0;
  return Math.min(teto, Math.max(0, (o.altura - o.medida) / n));
}
// as notas vão no pé da página, logo acima do rodapé, como as notas de um relatório: quando pinta, o que sobrou depois dos
// vãos fica entre o conteúdo e elas (h: a altura das notas)
function notasNoPe(o, y, h) { return o.altura ? Math.max(y, o.altura - RODAPE - 36 - h) : y; }

// ---------- 1. a resposta ----------
function pintarResposta(ctx, o) {
  const f = o.fontes, a = o.ap, r = a.resposta;
  const ex = folga(o, 2);
  fundo(ctx, o);
  let y = topo(ctx, o);
  // o título, a empresa e a data, com a balança à direita
  const ILUS = 136, larg = W - ILUS - 32, y0 = y;
  ctx.fillStyle = MARINHO; fonte(ctx, 600, 60, f.titulo);
  y = escrever(ctx, quebrar(ctx, a.titulo, larg), M, y, 60, 68) + 10;
  if (a.empresa) { ctx.fillStyle = COR.tinta; fonte(ctx, 700, 30, f.texto); y = escrever(ctx, quebrar(ctx, a.empresa, larg), M, y, 30, 40); }
  if (a.data) { ctx.fillStyle = COR.cinza; fonte(ctx, 500, 24, f.texto); y = escrever(ctx, quebrar(ctx, a.data, larg), M, y + 4, 24, 34); }
  balanca(ctx, LARGURA - M - ILUS / 2, y0 + ILUS / 2, ILUS);
  y = Math.max(y, y0 + ILUS) + 36 + ex;

  // a resposta: o quadro azul-marinho
  const PAD = 44, xi = M + PAD, li = W - 2 * PAD, DIV = 26;
  fonte(ctx, 600, 62, f.titulo); const ln = quebrar(ctx, r.nome, li);
  fonte(ctx, 600, 54, f.titulo); const ld = r.destaque ? quebrar(ctx, r.destaque, li) : [];
  fonte(ctx, 500, 27, f.texto); const lf = quebrar(ctx, r.frase, li);
  const h = PAD + 30 + 12 + ln.length * 70 + (ld.length ? DIV + 2 + DIV + ld.length * 62 + 6 : 10) + lf.length * 38 + PAD - 4;
  caixa(ctx, M, y, W, h, 14); ctx.fillStyle = MARINHO; ctx.fill();
  let yy = y + PAD;
  ctx.fillStyle = OURO_CLARO; fonte(ctx, 600, 24, f.texto); ctx.textAlign = 'left';
  ctx.fillText(r.selo, xi, yy + 22);
  yy += 30 + 12;
  ctx.fillStyle = BRANCO; fonte(ctx, 600, 62, f.titulo);
  yy = escrever(ctx, ln, xi, yy, 62, 70);
  if (ld.length) {
    yy += DIV;
    ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.fillRect(xi, yy, li, 2);
    yy += 2 + DIV;
    ctx.fillStyle = COR_REC; fonte(ctx, 600, 54, f.titulo);
    yy = escrever(ctx, ld, xi, yy, 54, 62) + 6;
  } else yy += 10;
  ctx.fillStyle = 'rgba(255,255,255,0.88)'; fonte(ctx, 500, 27, f.texto);
  escrever(ctx, lf, xi, yy, 27, 38);
  y += h + 46 + ex;

  // os impostos de cada regime no ano
  ctx.fillStyle = MARINHO; fonte(ctx, 600, 36, f.titulo);
  y = escrever(ctx, quebrar(ctx, 'Os impostos de ' + a.ano + ' em cada regime', W), M, y, 36, 44) + 2;
  ctx.fillStyle = COR.cinza; fonte(ctx, 400, 24, f.texto);
  y = escrever(ctx, quebrar(ctx, (a.grupo ? 'Somando ' + a.grupo.todas + ', com os números ' : 'Quanto a empresa pagaria no ano, com os números ') + (a.periodo ? 'de ' + a.periodo : 'dos últimos 12 meses') + '.', W), M, y, 24, 33) + 26;
  // cada regime: o nome (e o que ele é) com a parte do faturamento à direita; embaixo, a barra e o valor, alinhado à direita
  // como numa tabela
  const VAL = 230, BW = W - VAL - 24;
  const max = Math.max(1, ...a.linhas.filter(l => l.total != null).map(l => l.total));
  a.linhas.forEach(l => {
    ctx.fillStyle = COR.tinta; fonte(ctx, 700, 28, f.texto); ctx.textAlign = 'left';
    ctx.fillText(l.rotulo, M, y + 26);
    etiquetas(ctx, l, M + ctx.measureText(l.rotulo).width + 16, y + 25, f);
    if (l.total != null) {
      ctx.fillStyle = COR.cinza; fonte(ctx, 500, 22, f.texto); ctx.textAlign = 'right';
      ctx.fillText(porcento(l.aliquota) + ' do faturamento', M + W, y + 25);
      ctx.textAlign = 'left';
    }
    y += 40;
    if (l.total == null) {
      ctx.fillStyle = COR.cinza; fonte(ctx, 500, 24, f.texto);
      y = escrever(ctx, quebrar(ctx, 'Não entra em ' + a.ano + ': ' + l.impede + '.', W), M, y, 24, 33) + 26;
      return;
    }
    barra(ctx, M, y, Math.max(8, BW * l.total / max), 34, l.recomendado ? COR_REC : COR_OUTRO);
    ctx.fillStyle = COR.tinta; fonte(ctx, 700, 30, f.texto); ctx.textAlign = 'right';
    ctx.fillText(reais(l.total), M + W, y + 28);
    ctx.textAlign = 'left';
    y += 34;
    if (l.impede) {
      ctx.fillStyle = COR.tinta; fonte(ctx, 600, 22, f.texto);
      y = escrever(ctx, quebrar(ctx, 'Não é possível optar: ' + l.impede + '.', W), M, y + 10, 22, 30);
    }
    y += 28;
  });
  return fim(ctx, o, y);
}

// ---------- 2. o ano a ano ----------
// a legenda das cores: o recomendado, os outros e o ✓ do menor custo do ano (quebra a linha quando não cabe)
function legendaDasCores(ctx, a, y, f) {
  const itens = [
    { desenho: (x, yy) => { caixa(ctx, x, yy - 10, 22, 20, 3); ctx.fillStyle = COR_REC; ctx.fill(); }, w: 22, t: 'Recomendado para ' + a.ano },
    { desenho: (x, yy) => { caixa(ctx, x, yy - 10, 22, 20, 3); ctx.fillStyle = COR_OUTRO; ctx.fill(); }, w: 22, t: 'Os outros regimes' },
    { desenho: (x, yy) => marca(ctx, x + 11, yy, 11, MARINHO), w: 22, t: 'O menor custo de cada cenário' }
  ];
  fonte(ctx, 500, 22, f.texto);
  let x = M;
  itens.forEach(it => {
    const wt = it.w + 10 + ctx.measureText(it.t).width;
    if (x > M && x + wt > M + W) { x = M; y += 36; }
    it.desenho(x, y + 14);
    ctx.fillStyle = COR.cinza; fonte(ctx, 500, 22, f.texto); ctx.textAlign = 'left';
    ctx.fillText(it.t, x + it.w + 10, y + 22);
    x += wt + 30;
  });
  return y + 30;
}
function pintarAnos(ctx, o) {
  const f = o.fontes, a = o.ap;
  const ex = folga(o, a.anos.length);
  fundo(ctx, o);
  let y = topo(ctx, o);
  y = tituloDaPagina(ctx, 'Ano a ano', a.grupo ? 'Somando ' + a.grupo.todas + '. A reforma muda o cálculo a partir de 2027.' : 'A reforma tributária muda o cálculo a partir de 2027.', y, f) + 26;
  y = legendaDasCores(ctx, a, y, f) + 30;
  const NOME = 250, VAL = 230, x0 = M + NOME, BW = W - NOME - VAL;
  const max = Math.max(1, ...a.anos.flatMap(x => x.valores.map(v => v.total || 0)));
  a.anos.forEach(bl => {
    ctx.fillStyle = MARINHO; fonte(ctx, 600, 32, f.titulo); ctx.textAlign = 'left';
    ctx.fillText(bl.rotulo, M, y + 30);
    if (bl.sub) {
      const wt = ctx.measureText(bl.rotulo).width;
      ctx.fillStyle = COR.cinza; fonte(ctx, 500, 22, f.texto);
      ctx.fillText(bl.sub, M + wt + 16, y + 29);
    }
    y += 44;
    ctx.fillStyle = FIO; ctx.fillRect(M, y, W, 2);
    y += 16;
    bl.valores.forEach(v => {
      const rec = v.id === a.resposta.regime;
      ctx.fillStyle = COR.tinta; fonte(ctx, rec ? 700 : 500, 25, f.texto);
      ctx.fillText(v.rotulo || ROTULO_REGIME[v.id], M, y + 26);
      if (v.total == null) {
        ctx.fillStyle = COR.cinza; fonte(ctx, 500, 23, f.texto);
        ctx.fillText(v.porque || (a.limiteProjetado ? 'não entra: pela projeção, passa do limite' : 'não entra: o faturamento passa do limite'), x0, y + 26);
        y += 46;
        return;
      }
      const w = Math.max(6, BW * v.total / max);
      barra(ctx, x0, y + 5, w, 26, rec ? COR_REC : COR_OUTRO);
      ctx.fillStyle = COR.tinta; fonte(ctx, 700, 25, f.texto);
      const t = reais(v.total);
      ctx.fillText(t, x0 + w + 14, y + 27);
      if (bl.melhor === v.id) marca(ctx, x0 + w + 14 + ctx.measureText(t).width + 24, y + 18, 12, MARINHO);
      y += 46;
    });
    y += 22 + ex;
  });
  if (a.fraseDosAnos) {
    // a conclusão: o quadro claro com o fio azul-marinho à esquerda
    const PADX = 34;
    fonte(ctx, 600, 27, f.texto);
    const ln = quebrar(ctx, a.fraseDosAnos, W - PADX - 30);
    const h = 2 * 26 + ln.length * 38;
    ctx.fillStyle = SUAVE; ctx.fillRect(M, y, W, h);
    ctx.fillStyle = MARINHO; ctx.fillRect(M, y, 6, h);
    ctx.fillStyle = COR.tinta;
    escrever(ctx, ln, M + PADX, y + 26, 27, 38);
    y += h;
  }
  return fim(ctx, o, y);
}

// ---------- 3. para onde vai o imposto ----------
function pintarComposicao(ctx, o) {
  const f = o.fontes, a = o.ap;
  const ex = folga(o, a.composicao.length - 1);
  fundo(ctx, o);
  let y = topo(ctx, o);
  y = tituloDaPagina(ctx, 'Para onde vai o imposto', 'Em ' + a.ano + ', por tipo de imposto' + (!a.grupo ? '' : a.grupo.misto ? ', cada empresa no seu regime' : ', somando ' + a.grupo.todas) + '.', y, f) + 30;
  const max = Math.max(1, ...a.composicao.flatMap(c => c.partes.map(p => p.valor)));
  const rotulo = Object.fromEntries(a.legenda.map(g => [g.grupo, g.rotulo]));
  const PAD = 26, xIn = M + PAD + 8, R = 19, LINHA = 48;
  const xIc = xIn + R, xL = xIc + R + 18, NOME = 290, xB = xL + NOME, VAL = 170, BW = M + W - PAD - VAL - xB - 12;
  a.composicao.forEach((c, i) => {
    const h = PAD + 38 + 14 + 2 + 10 + c.partes.length * LINHA - 6 + PAD;
    caixa(ctx, M, y, W, h, 12); ctx.fillStyle = BRANCO; ctx.fill();
    // o recomendado: o fio azul-marinho na borda da esquerda
    if (c.recomendado) { ctx.save(); caixa(ctx, M, y, W, h, 12); ctx.clip(); ctx.fillStyle = MARINHO; ctx.fillRect(M, y, 8, h); ctx.restore(); }
    caixa(ctx, M, y, W, h, 12); ctx.lineWidth = 2; ctx.strokeStyle = FIO; ctx.stroke();
    let yy = y + PAD;
    ctx.textAlign = 'right'; ctx.fillStyle = MARINHO; fonte(ctx, 600, 32, f.titulo);
    ctx.fillText(reais(c.total), M + W - PAD, yy + 30);
    const wTotal = ctx.measureText(reais(c.total)).width;
    ctx.fillStyle = COR.tinta; fonte(ctx, 700, 29, f.texto); ctx.textAlign = 'left';
    // o cartão de uma empresa do grupo traz o nome dela e o regime: cabe até o total, e todos são o recomendado de cada uma
    const umaDoGrupo = !!(a.grupo && a.grupo.misto), nome = umaDoGrupo ? cortar(ctx, c.rotulo, M + W - PAD - wTotal - 28 - xIn) : c.rotulo;
    ctx.fillText(nome, xIn, yy + 29);
    if (!umaDoGrupo) etiquetas(ctx, c, xIn + ctx.measureText(nome).width + 16, yy + 28, f);
    ctx.textAlign = 'left';
    yy += 38 + 14;
    ctx.fillStyle = FIO; ctx.fillRect(xIn, yy, M + W - PAD - xIn, 2);
    yy += 2 + 10;
    c.partes.forEach(p => {
      icone(ctx, ICONE[p.grupo], xIc, yy + 18, R);
      ctx.fillStyle = COR.tinta; fonte(ctx, 500, 25, f.texto); ctx.textAlign = 'left';
      ctx.fillText(rotulo[p.grupo] || p.grupo, xL, yy + 27);
      barra(ctx, xB, yy + 11, Math.max(6, BW * p.valor / max), 16, c.recomendado ? COR_REC : COR_OUTRO);
      ctx.textAlign = 'right'; fonte(ctx, 600, 25, f.texto); ctx.fillStyle = COR.tinta;
      ctx.fillText(reais(p.valor), M + W - PAD, yy + 27);
      ctx.textAlign = 'left';
      yy += LINHA;
    });
    y += h + 16 + (i < a.composicao.length - 1 ? ex : 0);
  });
  // as notas, no pé da página: o que é cada tipo de imposto
  const notas = a.legenda.map(g => [{ t: g.rotulo + ':', peso: 700, cor: COR.tinta }, { t: g.desc + '.', peso: 400, cor: COR.cinza }]);
  if (a.notaDoLucro) notas.push([{ t: a.notaDoLucro, peso: 400, cor: COR.cinza }]);
  const hNotas = 2 + 22 + notas.reduce((t, n) => t + linhasDePedacos(ctx, n, W, 22, f.texto).length * 31 + 6, 0) + (a.notaDoLucro ? 6 : 0);
  y = notasNoPe(o, y + 8, hNotas);
  ctx.fillStyle = FIO; ctx.fillRect(M, y, W, 2);
  y += 2 + 22;
  notas.forEach((n, i) => {
    if (a.notaDoLucro && i === notas.length - 1) y += 6;
    y = escreverPedacos(ctx, n, M, y, W, 22, 31, f.texto) + 6;
  });
  return fim(ctx, o, y);
}

// ---------- 4. o que decide ----------
// a régua da margem de lucro: onde o Real custa menos (abaixo do empate) e onde o outro custa menos (o Presumido; no
// Simples contra o Real, o Simples), e a empresa nela
function pintarMargem(ctx, a, y, f) {
  const mg = a.margem;
  ctx.fillStyle = MARINHO; fonte(ctx, 600, 34, f.titulo); ctx.textAlign = 'left';
  y = escrever(ctx, quebrar(ctx, mg.titulo, W), M, y, 34, 42) + 20;
  const alvo = Math.max(mg.empate * 2, Math.max(0, mg.empresa) * 1.3, mg.empate + 0.05);
  const max = Math.ceil(alvo * 20 - 1e-9) / 20;
  const px = v => M + W * Math.min(1, Math.max(0, v / max));
  // a empresa, em cima da régua
  const xm = px(Math.min(Math.max(mg.empresa, 0), max));
  const rot = mg.lucro < 0 ? 'a empresa: prejuízo' : 'a empresa: ' + porcento(mg.empresa);
  ctx.fillStyle = MARINHO; fonte(ctx, 700, 23, f.texto);
  const wr = ctx.measureText(rot).width;
  ctx.fillText(rot, Math.min(Math.max(xm - wr / 2, M), M + W - wr), y + 24);
  ctx.beginPath(); ctx.moveTo(xm - 11, y + 34); ctx.lineTo(xm + 11, y + 34); ctx.lineTo(xm, y + 50); ctx.closePath(); ctx.fill();
  y += 56;
  // as duas faixas
  const H = 60, xe = px(mg.empate);
  ctx.save();
  caixa(ctx, M, y, W, H, 8); ctx.clip();
  [{ de: M, ate: xe, reg: mg.abaixo }, { de: xe, ate: M + W, reg: mg.acima }].forEach(z => {
    ctx.fillStyle = z.reg === mg.recomendado ? ZONA_REC : ZONA_OUTRO;
    ctx.fillRect(z.de, y, z.ate - z.de, H);
    // o nome de quem custa menos na faixa, quando cabe
    fonte(ctx, 600, 22, f.texto);
    const opcoes = [ROTULO_REGIME[z.reg] + ' custa menos', ROTULO_REGIME[z.reg].replace(/^Lucro | Nacional$/, '') + ' custa menos'];
    const t = opcoes.find(s => ctx.measureText(s).width + 28 <= z.ate - z.de);
    if (t) { ctx.fillStyle = COR.tinta; ctx.textAlign = 'center'; ctx.fillText(t, (z.de + z.ate) / 2, y + H / 2 + 8); ctx.textAlign = 'left'; }
  });
  ctx.restore();
  caixa(ctx, M, y, W, H, 8); ctx.lineWidth = 2; ctx.strokeStyle = FIO; ctx.stroke();
  // o empate
  ctx.fillStyle = MARINHO; ctx.fillRect(xe - 1.5, y - 6, 3, H + 12);
  y += H + 10;
  fonte(ctx, 700, 22, f.texto);
  const te = 'empate: ' + porcento(mg.empate), we = ctx.measureText(te).width;
  const xt = Math.min(Math.max(xe - we / 2, M), M + W - we);
  ctx.fillStyle = MARINHO; ctx.fillText(te, xt, y + 22);
  fonte(ctx, 500, 20, f.texto); ctx.fillStyle = COR.cinza;
  const t0 = '0%', tm = porcento(max, 0), w0 = ctx.measureText(t0).width, wm = ctx.measureText(tm).width;
  if (xt > M + w0 + 16) ctx.fillText(t0, M, y + 22);
  if (xt + we + 16 < M + W - wm) { ctx.textAlign = 'right'; ctx.fillText(tm, M + W, y + 22); ctx.textAlign = 'left'; }
  y += 46;
  ctx.fillStyle = COR.tinta; fonte(ctx, 500, 25, f.texto);
  y = escrever(ctx, quebrar(ctx, mg.frase, W), M, y, 25, 35) + 8;
  ctx.fillStyle = COR.cinza; fonte(ctx, 400, 23, f.texto);
  return escrever(ctx, quebrar(ctx, mg.daEmpresa, W), M, y, 23, 32);
}
// a régua do limite do Simples: o faturamento do ano até agora, o ritmo e os R$ 4,8 milhões
function pintarLimite(ctx, a, y, f) {
  const lm = a.limite;
  ctx.fillStyle = MARINHO; fonte(ctx, 600, 34, f.titulo); ctx.textAlign = 'left';
  y = escrever(ctx, quebrar(ctx, lm.titulo, W), M, y, 34, 42) + 18;
  const max = Math.max(lm.limite, lm.projecao) * 1.1;
  const px = v => M + W * Math.min(1, Math.max(0, v / max));
  const xl = px(lm.limite);
  fonte(ctx, 700, 22, f.texto);
  const tl = 'limite: ' + milhoes(lm.limite), wl = ctx.measureText(tl).width;
  ctx.fillStyle = MARINHO; ctx.fillText(tl, Math.min(Math.max(xl - wl / 2, M), M + W - wl), y + 22);
  y += 36;
  const H = 30;
  ctx.save();
  caixa(ctx, M, y, W, H, 6); ctx.clip();
  ctx.fillStyle = SUAVE; ctx.fillRect(M, y, W, H);
  ctx.fillStyle = TRILHO; ctx.fillRect(M, y, px(lm.projecao) - M, H);
  ctx.fillStyle = MARINHO; ctx.fillRect(M, y, px(lm.acumulado) - M, H);
  ctx.restore();
  caixa(ctx, M, y, W, H, 6); ctx.lineWidth = 2; ctx.strokeStyle = FIO; ctx.stroke();
  ctx.fillStyle = COR.tinta; ctx.fillRect(xl - 1.5, y - 8, 3, H + 16);
  y += H + 12;
  fonte(ctx, 500, 21, f.texto); ctx.fillStyle = COR.cinza;
  // o ano de agora (até o mês e no ritmo de hoje) ou, sem a receita datada, os últimos 12 meses
  const ta = lm.modo === 'doze' ? 'últimos 12 meses: ' + milhoes(lm.acumulado)
    : 'até ' + (lm.ate ? MESES[Number(lm.ate.slice(5, 7)) - 1] : 'agora') + ': ' + milhoes(lm.acumulado);
  ctx.fillText(ta, M, y + 22);
  const tp = 'no ritmo de hoje: ' + milhoes(lm.projecao), wp = ctx.measureText(tp).width;
  if (lm.modo !== 'doze' && M + ctx.measureText(ta).width + 30 < M + W - wp) { ctx.textAlign = 'right'; ctx.fillText(tp, M + W, y + 22); ctx.textAlign = 'left'; }
  y += 46;
  ctx.fillStyle = COR.tinta; fonte(ctx, 500, 25, f.texto);
  return escrever(ctx, quebrar(ctx, lm.frase, W), M, y, 25, 35);
}
function pintarDecide(ctx, o) {
  const f = o.fontes, a = o.ap;
  const ex = folga(o, 1 + (a.margem && a.limite ? 1 : 0));
  fundo(ctx, o);
  let y = topo(ctx, o);
  y = tituloDaPagina(ctx, 'O que decide', (a.grupo ? 'Os números das ' + a.grupo.todas.slice(3) + ' somados, ' : 'Os números da empresa ') + (a.periodo ? 'de ' + a.periodo : 'dos últimos 12 meses') + '.', y, f) + 30;
  // os números, em quadros de fio, com o ícone num aro champanhe
  const G = 20, tw = (W - G) / 2, th = 128;
  a.numeros.forEach((n, i) => {
    const x = M + (i % 2) * (tw + G), yt = y + Math.floor(i / 2) * (th + G);
    caixa(ctx, x, yt, tw, th, 12);
    ctx.fillStyle = BRANCO; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = FIO; ctx.stroke();
    icone(ctx, n.icone, x + 28 + 30, yt + th / 2, 30, { aro: COR_REC });
    ctx.fillStyle = COR.cinza; fonte(ctx, 500, 22, f.texto); ctx.textAlign = 'left';
    ctx.fillText(n.rotulo, x + 114, yt + 50);
    ctx.fillStyle = MARINHO; fonte(ctx, 600, n.texto ? 30 : 36, f.titulo);
    ctx.fillText(n.texto || reais(n.valor), x + 114, yt + 96);
  });
  y += Math.ceil(a.numeros.length / 2) * (th + G) - G + 40 + ex;
  if (a.margem) y = pintarMargem(ctx, a, y, f) + 40 + (a.limite ? ex : 0);
  if (a.limite) y = pintarLimite(ctx, a, y, f) + 40;
  if (!a.margem && !a.limite) {
    // sem as réguas: o que pode mudar o resultado, no quadro da conclusão
    const PADX = 34;
    fonte(ctx, 500, 25, f.texto);
    const ln = quebrar(ctx, 'Se o faturamento, a folha ou o lucro mudarem bastante, o regime que custa menos pode ser outro: vale refazer o estudo a cada ano.', W - PADX - 30);
    const h = 26 + 40 + 10 + ln.length * 35 + 26;
    ctx.fillStyle = SUAVE; ctx.fillRect(M, y, W, h);
    ctx.fillStyle = MARINHO; ctx.fillRect(M, y, 6, h);
    ctx.fillStyle = MARINHO; fonte(ctx, 600, 30, f.titulo); ctx.textAlign = 'left';
    ctx.fillText('O que pode mudar o resultado', M + PADX, y + 26 + 30);
    ctx.fillStyle = COR.tinta; fonte(ctx, 500, 25, f.texto);
    escrever(ctx, ln, M + PADX, y + 26 + 40 + 10, 25, 35);
    y += h;
  }
  return fim(ctx, o, y);
}

// ---------- 5. os próximos passos ----------
export function pintarPassos(ctx, o) {
  const f = o.fontes, a = o.ap;
  const ex = folga(o, a.passos.length - 1, FOLGA_PASSOS);
  fundo(ctx, o);
  let y = topo(ctx, o);
  y = tituloDaPagina(ctx, 'Próximos passos', a.comoFica ? 'Para começar ' + a.ano + ' com os impostos em ordem.' : (a.resposta.fica ? 'Para seguir pagando menos em ' : 'Para pagar menos em ') + a.ano + '.', y, f) + 36;
  const R = 26, cx = M + R, x0 = M + 2 * R + 28, lt = M + W - x0;
  const centros = [];
  a.passos.forEach((p, i) => {
    centros.push(y + R);
    let ye = y + 2;
    // quando: a data em bronze, em cima do título
    if (p.quando) { ctx.fillStyle = BRONZE; fonte(ctx, 700, 22, f.texto); ctx.textAlign = 'left'; ctx.fillText(p.quando, x0, ye + 20); ye += 32; }
    ctx.fillStyle = COR.tinta; fonte(ctx, 700, 30, f.texto);
    ye = escrever(ctx, quebrar(ctx, p.titulo, lt), x0, ye, 30, 38) + 4;
    ctx.fillStyle = COR.cinza; fonte(ctx, 400, 24, f.texto);
    ye = escrever(ctx, quebrar(ctx, p.texto, lt), x0, ye, 24, 33);
    // o número no círculo azul-marinho
    ctx.fillStyle = MARINHO; ctx.beginPath(); ctx.arc(cx, y + R, R, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = BRANCO; fonte(ctx, 600, 28, f.titulo); ctx.textAlign = 'center';
    ctx.fillText(String(i + 1), cx, y + R + 10);
    ctx.textAlign = 'left';
    y = Math.max(ye, y + 2 * R) + 30 + (i < a.passos.length - 1 ? ex : 0);
  });
  ctx.fillStyle = FIO;
  for (let i = 0; i < centros.length - 1; i++) ctx.fillRect(cx - 1.5, centros[i] + R + 8, 3, centros[i + 1] - centros[i] - 2 * R - 16);
  // as notas do estudo, no pé da página
  const xt = M + 24, lt2 = W - 24;
  const blocos = a.notas.map((t, i) => {
    const destaque = i === 0 && a.preliminar;
    fonte(ctx, destaque ? 600 : 400, 22, f.texto);
    return { destaque, linhas: quebrar(ctx, t, lt2) };
  });
  const hNotas = 2 + 24 + blocos.reduce((t, b) => t + b.linhas.length * 31 + 10, 0);
  y = notasNoPe(o, y + 4, hNotas);
  ctx.fillStyle = FIO; ctx.fillRect(M, y, W, 2);
  y += 2 + 24;
  blocos.forEach(b => {
    ctx.fillStyle = b.destaque ? BRONZE : MARINHO; ctx.fillRect(M + 2, y + 11, 7, 7);
    ctx.fillStyle = b.destaque ? COR.tinta : COR.cinza; fonte(ctx, b.destaque ? 600 : 400, 22, f.texto);
    y = escrever(ctx, b.linhas, xt, y, 22, 31) + 10;
  });
  return fim(ctx, o, y);
}

// ---------- cada empresa (só na apresentação de duas ou mais, 23/12/2026) ----------
// um cartão por empresa: o nome e o imposto do ano no regime recomendado dela; o faturamento, o regime atual e o do ano, em
// colunas; e quanto ela economiza. Embaixo, a soma
function pintarEmpresas(ctx, o) {
  const f = o.fontes, a = o.ap, g = a.grupo;
  const ex = folga(o, g.empresas.length);
  fundo(ctx, o);
  let y = topo(ctx, o);
  y = tituloDaPagina(ctx, 'Cada empresa', 'O imposto é calculado em cada uma, e cada uma pode ter o seu regime.', y, f) + 30;
  const PAD = 28, xi = M + PAD, xd = M + W - PAD, li = xd - xi, cw = li / 3;
  g.empresas.forEach(e => {
    fonte(ctx, 500, 24, f.texto);
    const lf = quebrar(ctx, e.frase, li);
    const h = PAD + 38 + 14 + 2 + 20 + 62 + 14 + lf.length * 33 + PAD - 6;
    caixa(ctx, M, y, W, h, 12); ctx.fillStyle = BRANCO; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = FIO; ctx.stroke();
    let yy = y + PAD;
    ctx.textAlign = 'right'; ctx.fillStyle = MARINHO; fonte(ctx, 600, 34, f.titulo);
    const v = reais(e.total);
    ctx.fillText(v, xd, yy + 30);
    let wv = ctx.measureText(v).width + 14;
    ctx.fillStyle = COR.cinza; fonte(ctx, 500, 21, f.texto);
    ctx.fillText('impostos em ' + a.ano, xd - wv, yy + 28);
    wv += ctx.measureText('impostos em ' + a.ano).width;
    ctx.textAlign = 'left'; ctx.fillStyle = COR.tinta; fonte(ctx, 700, 28, f.texto);
    ctx.fillText(cortar(ctx, e.nome, li - wv - 28), xi, yy + 29);
    yy += 38 + 14;
    ctx.fillStyle = FIO; ctx.fillRect(xi, yy, li, 2);
    yy += 2 + 20;
    [['Faturamento em 12 meses', reais(e.receita)], ['Regime atual', e.regimeAtual || 'não informado'], ['Regime em ' + a.ano, e.recomendado]].forEach(([rot, val], k) => {
      ctx.fillStyle = COR.cinza; fonte(ctx, 500, 21, f.texto); ctx.fillText(rot, xi + k * cw, yy + 18);
      // o regime do ano em bronze quando muda
      ctx.fillStyle = k === 2 && !e.fica ? BRONZE : COR.tinta; fonte(ctx, 700, 26, f.texto);
      ctx.fillText(cortar(ctx, val, cw - 16), xi + k * cw, yy + 52);
    });
    yy += 62 + 14;
    ctx.fillStyle = COR.cinza; fonte(ctx, 500, 24, f.texto);
    escrever(ctx, lf, xi, yy, 24, 33);
    y += h + 18 + ex;
  });
  // a soma, no quadro claro com o fio azul-marinho (o da conclusão)
  const h = 92, soma = reais(a.resposta.total);
  ctx.fillStyle = SUAVE; ctx.fillRect(M, y, W, h);
  ctx.fillStyle = MARINHO; ctx.fillRect(M, y, 6, h);
  ctx.textAlign = 'right'; fonte(ctx, 600, 38, f.titulo); ctx.fillText(soma, xd, y + 59);
  const ws = ctx.measureText(soma).width;
  ctx.textAlign = 'left'; ctx.fillStyle = COR.tinta; fonte(ctx, 700, 27, f.texto);
  ctx.fillText(cortar(ctx, 'Impostos d' + g.todas + ' em ' + a.ano, li - ws - 28), xi + 6, y + 56);
  return fim(ctx, o, y + h);
}

export const PINTORES = [pintarResposta, pintarAnos, pintarComposicao, pintarDecide, pintarPassos];
export const PINTORES_DO_GRUPO = [pintarResposta, pintarEmpresas, pintarAnos, pintarComposicao, pintarDecide, pintarPassos];

// as imagens da apresentação, na ordem de mandar (canvas de 1080 px de largura, todos da mesma altura). ap: o que
// apresentacaoDoEstudo (ou apresentacaoDoGrupo) devolve; opc: { logo (Image carregada), fontes, pintores (as imagens de outra
// apresentação com o mesmo papel: a de como ficam os impostos fora do Simples, comparativo-como-fica-imagem.js) }
export async function imagensDaApresentacao(ap, opc = {}, doc = document) {
  await carregarFontes(doc);
  const o = { ...opc, ap, fontes: opc.fontes || FONTES };
  const pintores = opc.pintores || (ap.grupo ? PINTORES_DO_GRUPO : PINTORES);   // duas ou mais empresas: com a imagem "cada empresa"
  const n = pintores.length;
  const pagina = i => ({ n: i + 1, total: n });
  // a primeira passada mede cada uma (num rascunho); a segunda pinta todas com a altura da maior, e cada uma reparte a
  // própria sobra entre os blocos (medida: a altura que ela mediu)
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
