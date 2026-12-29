// ============================================================================
// MACEDO & REIS — As imagens de como ficam os impostos fora do Simples (29/12/2026: a empresa excluída, em que a apresentação
// mostra como vai ficar, e não qual regime é melhor). O conteúdo vem pronto de comparativo-como-fica.js; aqui só se desenha,
// no visual formal da apresentação do estudo (comparativo-apresentacao-imagem.js, de onde vêm o cabeçalho, o rodapé, os
// ícones, as cores e a altura igual de todas). São cinco, na ordem de mandar:
// 1. como ficam os impostos: o quadro azul-marinho com o regime e a média por mês, e duas notas de R$ 100,00 com a parte dos
//    impostos, a de hoje e a do ano;
// 2. os impostos do ano, um por um: a guia de hoje em cima e cada imposto com a média por mês e a barra;
// 3. o que muda na rotina: uma tabela com hoje de um lado e o ano do outro;
// 4. o ano a ano: as barras, com a volta ao Simples no ano seguinte, e os números da conta;
// 5. os próximos passos, a linha do tempo de sempre.
// A cor acompanha o regime: o Simples em cinza-azulado (COR_OUTRO) e o regime do ano em champanhe (COR_REC), nas cinco.
// ============================================================================
import { LARGURA, M, W, COR, fonte, quebrar, semViuva, escrever, caixa } from './imagens-whats.js';
import { reais, porcento } from './comparativo-apresentacao.js';
import { deCadaCem } from './comparativo-como-fica.js';
import { COR_REC, COR_OUTRO, MARINHO, OURO_CLARO, BRANCO, SUAVE, FIO, icone, barra, fundo, topo, tituloDaPagina, fim, folga, pintarPassos, imagensDaApresentacao } from './comparativo-apresentacao-imagem.js';

const ICONE = { vendas: 'nota', folha: 'pessoas', lucro: 'grafico' };
const CREME = '#FCF5EA';                // o fundo da coluna do ano, na tabela da rotina

// a folha do calendário com o ano, no lugar da balança da apresentação de sempre: aqui nada se compara, algo muda de data
function calendario(ctx, cx, cy, s, ano, f) {
  ctx.save();
  ctx.strokeStyle = COR_REC; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, cy, s / 2 - 1, 0, Math.PI * 2); ctx.stroke();
  const w = 0.56 * s, h = 0.5 * s, x = cx - w / 2, y = cy - h / 2 + 0.03 * s;
  caixa(ctx, x, y, w, h, 7); ctx.fillStyle = BRANCO; ctx.fill();
  ctx.save(); caixa(ctx, x, y, w, h, 7); ctx.clip(); ctx.fillStyle = MARINHO; ctx.fillRect(x, y, w, 0.14 * s); ctx.restore();
  caixa(ctx, x, y, w, h, 7); ctx.strokeStyle = MARINHO; ctx.lineWidth = 0.022 * s; ctx.stroke();
  ctx.lineCap = 'round'; ctx.lineWidth = 0.03 * s;
  [x + 0.26 * w, x + 0.74 * w].forEach(xx => { ctx.beginPath(); ctx.moveTo(xx, y - 0.045 * s); ctx.lineTo(xx, y + 0.045 * s); ctx.stroke(); });
  ctx.fillStyle = MARINHO; fonte(ctx, 600, Math.round(0.2 * s), f.titulo); ctx.textAlign = 'center';
  ctx.fillText(String(ano), cx, y + 0.14 * s + (h - 0.14 * s) / 2 + 0.072 * s);
  ctx.restore();
}
// uma nota de R$ 100,00 com a parte dos impostos preenchida: a borda dupla, o medalhão com o 100 e a fatia à esquerda
function notaDeCem(ctx, x, y, w, h, parte, cor, f) {
  ctx.save();
  caixa(ctx, x, y, w, h, 10); ctx.fillStyle = BRANCO; ctx.fill(); ctx.clip();
  const wp = Math.max(6, Math.min(1, parte) * w);
  ctx.fillStyle = cor; ctx.fillRect(x, y, wp, h);
  ctx.restore();
  caixa(ctx, x, y, w, h, 10); ctx.lineWidth = 2.5; ctx.strokeStyle = MARINHO; ctx.stroke();
  caixa(ctx, x + 10, y + 10, w - 20, h - 20, 6); ctx.lineWidth = 1.25; ctx.strokeStyle = 'rgba(30,53,84,0.45)'; ctx.stroke();
  // o medalhão, no meio, e os cantos
  const cx = x + w / 2, cy = y + h / 2, r = h * 0.29;
  ctx.fillStyle = BRANCO; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = MARINHO; ctx.stroke();
  ctx.lineWidth = 1.25; ctx.beginPath(); ctx.arc(cx, cy, r - 6, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = MARINHO; fonte(ctx, 600, Math.round(r * 0.72), f.titulo); ctx.textAlign = 'center';
  ctx.fillText('100', cx, cy + r * 0.25);
  fonte(ctx, 600, 24, f.titulo); ctx.textAlign = 'right';
  ctx.fillText('100', x + w - 22, y + 40);
  ctx.textAlign = 'left';
}

// ---------- 1. como ficam os impostos ----------
function pintarComoFicam(ctx, o) {
  const f = o.fontes, a = o.ap, r = a.resposta;
  const ex = folga(o, 2);
  fundo(ctx, o);
  let y = topo(ctx, o);
  const ILUS = 136, larg = W - ILUS - 32, y0 = y;
  ctx.fillStyle = MARINHO; fonte(ctx, 600, 58, f.titulo); ctx.textAlign = 'left';
  y = escrever(ctx, semViuva(ctx, a.titulo, larg), M, y, 58, 66) + 12;
  if (a.empresa) { ctx.fillStyle = COR.tinta; fonte(ctx, 700, 30, f.texto); y = escrever(ctx, quebrar(ctx, a.empresa, larg), M, y, 30, 40); }
  if (a.data) { ctx.fillStyle = COR.cinza; fonte(ctx, 500, 24, f.texto); y = escrever(ctx, quebrar(ctx, a.data, larg), M, y + 4, 24, 34); }
  calendario(ctx, LARGURA - M - ILUS / 2, y0 + ILUS / 2, ILUS, a.ano, f);
  y = Math.max(y, y0 + ILUS) + 36 + ex;

  // o quadro azul-marinho: o regime e a média por mês
  const PAD = 44, xi = M + PAD, li = W - 2 * PAD, DIV = 26;
  fonte(ctx, 600, 58, f.titulo); const ln = quebrar(ctx, r.nome, li);
  fonte(ctx, 600, 52, f.titulo); const ld = quebrar(ctx, r.destaque, li);
  fonte(ctx, 500, 27, f.texto); const lf = semViuva(ctx, r.frase, li);
  const h = PAD + 30 + 12 + ln.length * 66 + DIV + 2 + DIV + ld.length * 60 + 10 + lf.length * 38 + PAD - 4;
  caixa(ctx, M, y, W, h, 14); ctx.fillStyle = MARINHO; ctx.fill();
  let yy = y + PAD;
  ctx.fillStyle = OURO_CLARO; fonte(ctx, 600, 24, f.texto); ctx.textAlign = 'left';
  ctx.fillText(r.selo, xi, yy + 22);
  yy += 30 + 12;
  ctx.fillStyle = BRANCO; fonte(ctx, 600, 58, f.titulo);
  yy = escrever(ctx, ln, xi, yy, 58, 66) + DIV;
  ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.fillRect(xi, yy, li, 2);
  yy += 2 + DIV;
  ctx.fillStyle = COR_REC; fonte(ctx, 600, 52, f.titulo);
  yy = escrever(ctx, ld, xi, yy, 52, 60) + 10;
  ctx.fillStyle = 'rgba(255,255,255,0.88)'; fonte(ctx, 500, 27, f.texto);
  escrever(ctx, lf, xi, yy, 27, 38);
  y += h + 48 + ex;

  // de cada R$ 100,00 vendidos: a nota de hoje e a do ano
  ctx.fillStyle = MARINHO; fonte(ctx, 600, 38, f.titulo);
  y = escrever(ctx, quebrar(ctx, 'De cada R$ 100,00 vendidos', W), M, y, 38, 46) + 4;
  ctx.fillStyle = COR.cinza; fonte(ctx, 400, 25, f.texto);
  y = escrever(ctx, quebrar(ctx, 'A parte colorida é a que vai para os impostos.', W), M, y, 25, 34) + 24;
  const G = 40, nw = (W - G) / 2, nh = 196;
  [{ x: M, q: a.antes, cor: COR_OUTRO, t: a.antes.quando + ', no Simples Nacional' }, { x: M + nw + G, q: a.depois, cor: COR_REC, t: 'Em ' + a.ano + ', no ' + r.rotulo }].forEach(c => {
    notaDeCem(ctx, c.x, y, nw, nh, c.q.aliquota, c.cor, f);
    ctx.fillStyle = MARINHO; fonte(ctx, 600, 42, f.titulo); ctx.textAlign = 'left';
    const v = deCadaCem(c.q.aliquota);
    ctx.fillText(v, c.x, y + nh + 54);
    const wv = ctx.measureText(v).width;
    ctx.fillStyle = COR.cinza; fonte(ctx, 500, 24, f.texto);
    ctx.fillText('de impostos', c.x + wv + 12, y + nh + 53);
    ctx.fillStyle = COR.tinta; fonte(ctx, 600, 25, f.texto);
    ctx.fillText(c.t, c.x, y + nh + 92);
  });
  y += nh + 104;
  if (a.notaDoOutro) {
    ctx.fillStyle = COR.cinza; fonte(ctx, 400, 23, f.texto);
    y = escrever(ctx, quebrar(ctx, a.notaDoOutro, W), M, y + 14, 23, 32);
  }
  return fim(ctx, o, y);
}

// ---------- 2. os impostos do ano, um por um ----------
function pintarUmPorUm(ctx, o) {
  const f = o.fontes, a = o.ap;
  const ex = folga(o, a.impostos.length + 1);
  fundo(ctx, o);
  let y = topo(ctx, o);
  y = tituloDaPagina(ctx, 'Os impostos de ' + a.ano + ', um por um', a.subDosImpostos, y, f) + 28;
  const xd = M + W;
  // hoje: a guia do Simples
  const h0 = 96;
  caixa(ctx, M, y, W, h0, 12); ctx.fillStyle = SUAVE; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = FIO; ctx.stroke();
  icone(ctx, 'guia', M + 28 + 30, y + h0 / 2, 30, { aro: COR_OUTRO, fundo: BRANCO });
  ctx.fillStyle = COR.cinza; fonte(ctx, 500, 22, f.texto); ctx.textAlign = 'left'; ctx.fillText(a.antes.quando, M + 114, y + 40);
  ctx.fillStyle = COR.tinta; fonte(ctx, 700, 27, f.texto); ctx.fillText('Guia do Simples (DAS)', M + 114, y + 72);
  ctx.textAlign = 'right'; ctx.fillStyle = COR.cinza; fonte(ctx, 500, 23, f.texto); ctx.fillText('por mês', xd - 28, y + 60);
  let wm = ctx.measureText('por mês').width;
  ctx.fillStyle = MARINHO; fonte(ctx, 600, 36, f.titulo); ctx.fillText(reais(a.antes.mes), xd - 28 - wm - 12, y + 61);
  ctx.textAlign = 'left';
  y += h0 + 34 + ex;
  // cada imposto: o nome e o que ele é, a barra e a média por mês
  const max = Math.max(1, ...a.impostos.flatMap(g => g.linhas.map(l => l.mes)));
  const NOME = 440, VAL = 150, xB = M + NOME, BW = W - NOME - VAL - 20, LINHA = 66;
  a.impostos.forEach(g => {
    icone(ctx, ICONE[g.grupo], M + 21, y + 20, 21);
    ctx.fillStyle = MARINHO; fonte(ctx, 600, 30, f.titulo); ctx.textAlign = 'left'; ctx.fillText(g.rotulo, M + 56, y + 31);
    y += 48;
    ctx.fillStyle = FIO; ctx.fillRect(M, y, W, 2);
    y += 2 + 8;
    g.linhas.forEach(l => {
      ctx.fillStyle = COR.tinta; fonte(ctx, 700, 25, f.texto); ctx.textAlign = 'left';
      ctx.fillText(l.nome, M, y + (l.desc ? 28 : 38));
      if (l.desc) { ctx.fillStyle = COR.cinza; fonte(ctx, 400, 20, f.texto); ctx.fillText(l.desc, M, y + 54); }
      barra(ctx, xB, y + 20, Math.max(5, BW * l.mes / max), 20, COR_REC);
      ctx.textAlign = 'right'; ctx.fillStyle = COR.tinta; fonte(ctx, 700, 26, f.texto);
      ctx.fillText(reais(l.mes), xd, y + 39);
      ctx.textAlign = 'left';
      y += LINHA;
    });
    y += 18 + ex;
  });
  // o total
  const h = 100;
  ctx.fillStyle = SUAVE; ctx.fillRect(M, y, W, h);
  ctx.fillStyle = MARINHO; ctx.fillRect(M, y, 6, h);
  ctx.fillStyle = COR.tinta; fonte(ctx, 700, 28, f.texto); ctx.textAlign = 'left'; ctx.fillText('Total, em média', M + 34, y + 44);
  ctx.fillStyle = COR.cinza; fonte(ctx, 500, 22, f.texto); ctx.fillText(reais(a.depois.total) + ' no ano, ' + porcento(a.depois.aliquota) + ' do faturamento', M + 34, y + 76);
  ctx.textAlign = 'right'; ctx.fillStyle = COR.cinza; fonte(ctx, 500, 23, f.texto); ctx.fillText('por mês', xd - 28, y + 62);
  wm = ctx.measureText('por mês').width;
  ctx.fillStyle = MARINHO; fonte(ctx, 600, 42, f.titulo); ctx.fillText(reais(a.depois.mes), xd - 28 - wm - 12, y + 63);
  ctx.textAlign = 'left';
  return fim(ctx, o, y + h);
}

// ---------- 3. o que muda na rotina ----------
function pintarRotina(ctx, o) {
  const f = o.fontes, a = o.ap, n = a.rotina.length;
  // a sobra vai dentro das linhas da tabela (a tabela é uma peça só)
  const ex = folga(o, n, 60);
  fundo(ctx, o);
  let y = topo(ctx, o);
  y = tituloDaPagina(ctx, 'O que muda na rotina', 'A partir de 1º de janeiro de ' + a.ano + '.', y, f) + 32;
  const C1 = 252, C2 = 282, x2 = M + C1, x3 = x2 + C2, l1 = C1 - 78 - 10, l2 = C2 - 32, l3 = M + W - x3 - 2 * 28;
  const CAB = 84;
  const linhas = a.rotina.map(l => {
    fonte(ctx, 700, 25, f.texto); const t = quebrar(ctx, l.titulo, l1);
    fonte(ctx, 400, 24, f.texto); const hj = quebrar(ctx, l.hoje, l2);
    fonte(ctx, 600, 24, f.texto); const dp = quebrar(ctx, l.depois, l3);
    return { ...l, t, hj, dp, h: Math.max(t.length * 32, hj.length * 33, dp.length * 33, 60) + 2 * 24 + ex };
  });
  const alt = linhas.reduce((s, l) => s + l.h, 0);
  // a coluna do ano, em creme, com o alto em azul-marinho
  ctx.save(); caixa(ctx, x3, y, M + W - x3, CAB + alt, 14); ctx.clip();
  ctx.fillStyle = CREME; ctx.fillRect(x3, y, M + W - x3, CAB + alt);
  ctx.fillStyle = MARINHO; ctx.fillRect(x3, y, M + W - x3, CAB);
  ctx.restore();
  ctx.textAlign = 'left';
  ctx.fillStyle = COR.cinza; fonte(ctx, 600, 25, f.texto); ctx.fillText(a.antes.quando + ', no Simples', x2, y + 51);
  // o nome do regime cabe na coluna (a letra de reserva é mais larga)
  const tAno = 'Em ' + a.ano + ', no ' + a.resposta.rotulo;
  let tam = 27; do { fonte(ctx, 600, tam, f.texto); } while (ctx.measureText(tAno).width > l3 && --tam > 18);
  ctx.fillStyle = BRANCO; ctx.fillText(tAno, x3 + 28, y + 52);
  y += CAB;
  linhas.forEach((l, i) => {
    if (i) { ctx.fillStyle = FIO; ctx.fillRect(M, y - 1, W, 2); }
    const meio = y + l.h / 2;
    icone(ctx, l.icone, M + 30, meio, 30, { aro: COR_REC, fundo: BRANCO });
    const em = (t, altura) => meio - t.length * altura / 2;
    ctx.fillStyle = MARINHO; fonte(ctx, 700, 25, f.texto); escrever(ctx, l.t, M + 78, em(l.t, 32) + 3, 25, 32);
    ctx.fillStyle = COR.cinza; fonte(ctx, 400, 24, f.texto); escrever(ctx, l.hj, x2, em(l.hj, 33) + 4, 24, 33);
    ctx.fillStyle = COR.tinta; fonte(ctx, 600, 24, f.texto); escrever(ctx, l.dp, x3 + 28, em(l.dp, 33) + 4, 24, 33);
    y += l.h;
  });
  return fim(ctx, o, y);
}

// ---------- 4. o ano a ano e os números da conta ----------
function pintarOsAnos(ctx, o) {
  const f = o.fontes, a = o.ap;
  const ex = folga(o, a.anos.length + (a.fraseDaVolta ? 1 : 0));
  fundo(ctx, o);
  let y = topo(ctx, o);
  y = tituloDaPagina(ctx, 'Ano a ano', 'Os impostos de cada ano e a parte do faturamento que eles levam.', y, f) + 34;
  const NOME = 290, VAL = 260, x0 = M + NOME, BW = W - NOME - VAL;
  const max = Math.max(1, ...a.anos.flatMap(b => b.valores.map(v => v.total)));
  a.anos.forEach(b => {
    ctx.fillStyle = MARINHO; fonte(ctx, 600, 32, f.titulo); ctx.textAlign = 'left';
    ctx.fillText(b.rotulo, M, y + 30);
    if (b.sub) { const wt = ctx.measureText(b.rotulo).width; ctx.fillStyle = COR.cinza; fonte(ctx, 500, 22, f.texto); ctx.fillText(b.sub, M + wt + 16, y + 29); }
    ctx.textAlign = 'right'; ctx.fillStyle = COR.cinza; fonte(ctx, 500, 22, f.texto); ctx.fillText('faturamento: ' + reais(b.receita), M + W, y + 29); ctx.textAlign = 'left';
    y += 44;
    ctx.fillStyle = FIO; ctx.fillRect(M, y, W, 2);
    y += 16;
    b.valores.forEach(v => {
      ctx.fillStyle = COR.tinta; fonte(ctx, v.id === 'fica' ? 700 : 500, 25, f.texto);
      ctx.fillText(v.rotulo, M, y + 26);
      const w = Math.max(6, BW * v.total / max);
      barra(ctx, x0, y + 4, w, 28, v.id === 'fica' ? COR_REC : COR_OUTRO);
      ctx.fillStyle = COR.tinta; fonte(ctx, 700, 25, f.texto);
      const t = reais(v.total); ctx.fillText(t, x0 + w + 14, y + 27);
      const wt = ctx.measureText(t).width;
      ctx.fillStyle = COR.cinza; fonte(ctx, 500, 21, f.texto); ctx.fillText(porcento(v.aliquota), x0 + w + 14 + wt + 12, y + 27);
      y += 48;
    });
    y += 22 + ex;
  });
  if (a.fraseDaVolta) {
    const PADX = 34;
    fonte(ctx, 600, 26, f.texto);
    const ln = semViuva(ctx, a.fraseDaVolta, W - PADX - 30), h = 2 * 26 + ln.length * 37;
    ctx.fillStyle = SUAVE; ctx.fillRect(M, y, W, h);
    ctx.fillStyle = MARINHO; ctx.fillRect(M, y, 6, h);
    ctx.fillStyle = COR.tinta; escrever(ctx, ln, M + PADX, y + 26, 26, 37);
    y += h + 38 + ex;
  }
  // os números da conta, em quadros de fio
  ctx.fillStyle = MARINHO; fonte(ctx, 600, 34, f.titulo); ctx.textAlign = 'left';
  y = escrever(ctx, ['Os números da conta'], M, y, 34, 42) + 18;
  const G = 20, tw = (W - G) / 2, th = 116;
  a.numeros.forEach((n, i) => {
    const x = M + (i % 2) * (tw + G), yt = y + Math.floor(i / 2) * (th + G);
    caixa(ctx, x, yt, tw, th, 12); ctx.fillStyle = BRANCO; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = FIO; ctx.stroke();
    icone(ctx, n.icone, x + 24 + 28, yt + th / 2, 28, { aro: COR_REC });
    ctx.fillStyle = COR.cinza; fonte(ctx, 500, 22, f.texto); ctx.textAlign = 'left'; ctx.fillText(n.rotulo, x + 100, yt + 45);
    ctx.fillStyle = MARINHO; fonte(ctx, 600, 34, f.titulo); ctx.fillText(reais(n.valor), x + 100, yt + 87);
  });
  y += Math.ceil(a.numeros.length / 2) * (th + G) - G;
  return fim(ctx, o, y);
}

export const PINTORES_COMO_FICA = [pintarComoFicam, pintarUmPorUm, pintarRotina, pintarOsAnos, pintarPassos];

// as cinco imagens, na ordem de mandar (a medida, a altura igual e a redução são as da apresentação do estudo)
export const imagensDoComoFica = (ap, opc = {}, doc = document) => imagensDaApresentacao(ap, { ...opc, pintores: PINTORES_COMO_FICA }, doc);
