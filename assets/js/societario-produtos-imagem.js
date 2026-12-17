// ============================================================================
// MACEDO & REIS — As imagens dos produtos do societário pro WhatsApp (24/11/2026: a transformação do MEI em ME e a
// abertura de empresa; 26/11/2026, a alteração de empresa, com as etapas, a documentação e o que muda da seleção, que
// chegam prontas no produto: produtoDaSelecao, de societario-produtos.js; 02/12/2026, a extinção de empresa, com o que
// não está incluso dela). São duas, pra cada produto:
// 1. a apresentação, desde 17/12/2026 o mapa do caminho (o pedido do Samuel: "gostei MUITO daquele formato mais
//    ilustrativo e quero que vire um padrão nos serviços da vitrine, de constituição, alteraçoes e baixa ... a imagem 1
//    seria essa ilustração como voce fez da outra vez, e se possível colocarmos a documentação na mesma página"; e, no
//    mesmo dia, "apesar de querer os aspectos ilustrativos eu nao quero que deixe de ser algo formal"). É o desenho de
//    14/12/2026, o "De MEI para ME": do ponto de partida (o MEI, a ideia da empresa, a empresa de hoje, o caminhão da
//    mudança) à empresa no fim, pela estrada com as paradas — as do cliente (o envio das informações e o acerto, a
//    assinatura pelo gov.br), em champanhe, e as do escritório nos órgãos, numeradas em azul, cada uma com o desenho do
//    órgão, o que se faz e o prazo médio — e, embaixo, a documentação, com a caixinha de marcar de cada item;
// 2. o orçamento, à parte: o cliente, a data e a validade, os dois jeitos de pagar, os prazos com a barra de cada etapa
//    e o que não está incluso.
// A apresentação não tem valor nenhum: serve pra qualquer cliente e pro anúncio ("claro que sem mostrar valores, por
// isso orçamento é separado"). Tem três jeitos (NIVEIS), do mais folgado (o do primeiro mapa, de 17/12/2026) ao
// mais junto: vale o primeiro que cabe nos 1600 px.
// As paradas, os títulos e os textos do mapa saem do produto (mapaDoProduto, puro: os testes leem); o tamanho, as cores,
// as letras, o cabeçalho e o rodapé, da base comum (imagens-whats.js). Nenhuma passa de 1600 px de altura: a que
// passar, mesmo no jeito mais junto (com a letra de reserva, sem o Google Fonts, ou a alteração com tudo marcado), é
// reduzida até caber (caber, da base).
// ============================================================================
import { LARGURA, ALTURA_MAX, M, W, COR, FONTES, carregarFontes, fonte, quebrar, escrever, caixa, cabecalho, rodape, desenhar, caber,
  numero, bolinha, titulo } from './imagens-whats.js';
import { PAGAMENTO, NOTA_PRAZOS, NAO_INCLUSO, NOTA_NAO_INCLUSO, totalDeDias, emPalavras } from './societario-produtos.js';
import { reais } from './mei-planos.js';

// ---------- o texto ----------
// as linhas de um texto sem a palavra sozinha na última linha (o "abaixo." de "conforme a documentação abaixo."): a
// última palavra da penúltima linha desce, se couber
function semViuva(ctx, t, larg) {
  const l = quebrar(ctx, t, larg);
  if (l.length < 2 || ctx.measureText(l[l.length - 1]).width >= larg * 0.3) return l;
  const pen = l[l.length - 2].split(' ');
  // (a palavra quebrada na barra, "a/b", fica como está: descer o pedaço poria um espaço no meio dela)
  if (pen.length < 3 || pen[pen.length - 1].endsWith('/')) return l;
  const nova = pen.pop() + ' ' + l[l.length - 1];
  return ctx.measureText(nova).width > larg ? l : [...l.slice(0, -2), pen.join(' '), nova];
}

// ---------- 1. a apresentação: o mapa e a documentação ----------
// as cores do mapa (as do desenho de 14/12/2026): o fundo do mapa e os pontinhos, o azul-marinho do título e dos
// traços, o verde do ✓, as árvores, a borda da estrada e a sombra no chão
const MAPA = {
  fundo: '#EEF4FA', ponto: '#DCE6F1', marinho: '#1E3554', bronze: '#8A6327', verde: '#2E8B57', folha1: '#A9CFB4',
  folha2: '#8FC09D', tronco: '#8A6327', borda: '#C6D5E5', sombra: '#D3DFEC', piso: '#F2F6FA', tela: '#4A6084',
  grama: '#CFE3D4', porta: '#DCE3EC', fechada: '#7D8B9C'
};
// o alfinete do mapa (o "ponto de partida" e o endereço novo na placa da loja)
const ALFINETE = 'M0 40 C-10 24 -18 16 -18 2 A18 18 0 1 1 18 2 C18 16 10 24 0 40 Z';

// os traços: o contorno azul-marinho, de 3 px e redondo, como no desenho
function linha(ctx, lw = 3, cor = MAPA.marinho) { ctx.strokeStyle = cor; ctx.lineWidth = lw; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; }
function ret(ctx, x, y, w, h, r, fill, lw = 3, cor = MAPA.marinho) {
  if (r) caixa(ctx, x, y, w, h, Math.min(r, w / 2, h / 2));
  else { ctx.beginPath(); ctx.rect(x, y, w, h); }
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (lw) { linha(ctx, lw, cor); ctx.stroke(); }
}
function circ(ctx, cx, cy, r, fill, lw = 0, cor = MAPA.marinho) {
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (lw) { linha(ctx, lw, cor); ctx.stroke(); }
}
function caminho(ctx, d, fill, lw = 3, cor = MAPA.marinho) {
  const p = new Path2D(d);
  if (fill) { ctx.fillStyle = fill; ctx.fill(p); }
  if (lw) { linha(ctx, lw, cor); ctx.stroke(p); }
}
function traco(ctx, x1, y1, x2, y2, lw = 3, cor = MAPA.marinho) {
  linha(ctx, lw, cor); ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
}
function texto(ctx, t, x, y, peso, tam, cor, f, alinhar = 'center') {
  fonte(ctx, peso, tam, f.texto); ctx.fillStyle = cor; ctx.textAlign = alinhar;
  ctx.fillText(t, x, y);
  ctx.textAlign = 'left';
}
// desenha girado (em graus) em volta do ponto
function girar(ctx, graus, cx, cy, fn) {
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(graus * Math.PI / 180); ctx.translate(-cx, -cy); fn(); ctx.restore();
}
// desenha no lugar e no tamanho (o desenho é feito em coordenadas próprias)
function em(ctx, x, y, s, fn) { ctx.save(); ctx.translate(x, y); ctx.scale(s, s); fn(); ctx.restore(); }

function sombra(ctx, cx, cy, rx) { ctx.beginPath(); ctx.ellipse(cx, cy, rx, 7, 0, 0, Math.PI * 2); ctx.fillStyle = MAPA.sombra; ctx.fill(); }
function arvore(ctx, cx, cy, s = 1) {
  ret(ctx, cx - 3 * s, cy, 6 * s, 15 * s, 2 * s, MAPA.tronco, 0);
  circ(ctx, cx - 10 * s, cy - 2 * s, 12 * s, MAPA.folha2);
  circ(ctx, cx + 10 * s, cy - 2 * s, 12 * s, MAPA.folha2);
  circ(ctx, cx, cy - 12 * s, 16 * s, MAPA.folha1);
}
function toldo(ctx, x, y, n, w, h, cores) {
  for (let i = 0; i < n; i++) {
    const xi = x + i * w, cor = cores[i % 2];
    ret(ctx, xi, y, w, h, 0, cor, 2.5);
    caminho(ctx, `M${xi} ${y + h} a${w / 2} ${w / 2.4} 0 0 0 ${w} 0 Z`, cor, 2.5);
  }
}
// o ✓ verde, no círculo de raio r
function visto(ctx, cx, cy, r) {
  const s = r / 17;
  circ(ctx, cx, cy, r, MAPA.verde, 3, '#FFFFFF');
  caminho(ctx, `M${cx - 8 * s} ${cy} l${5.5 * s} ${5.5 * s} l${10 * s} ${-11 * s}`, null, 3.5 * s, '#FFFFFF');
}
function celular(ctx, x, y) {
  ret(ctx, x, y, 64, 116, 12, MAPA.marinho, 0);
  ret(ctx, x + 6, y + 10, 52, 94, 5, '#FFFFFF', 0);
  ret(ctx, x + 24, y + 4, 16, 3, 1.5, MAPA.tela, 0);
}

// os pontos de partida: o MEI de hoje (a banquinha), a ideia da empresa (a placa no terreno), a mudança (o caminhão) e
// a empresa de hoje (a loja)
function banca(ctx, f) {
  sombra(ctx, 130, 196, 118);
  ret(ctx, 4, 172, 24, 22, 3, COR.champ, 2.5);
  circ(ctx, 10, 160, 10, MAPA.folha2); circ(ctx, 22, 156, 11, MAPA.folha1);
  ret(ctx, 38, 106, 184, 88, 4, '#FFFFFF');
  ret(ctx, 54, 124, 152, 46, 3, COR.azulClaro, 2.5);
  ret(ctx, 66, 146, 24, 24, 2, COR.champ, 2.5);
  ret(ctx, 96, 136, 20, 34, 2, COR.azul, 2.5);
  ret(ctx, 122, 150, 30, 20, 2, MAPA.folha2, 2.5);
  circ(ctx, 176, 158, 12, COR.champClaro, 2.5);
  ret(ctx, 30, 104, 200, 10, 3, MAPA.piso, 2.5);
  toldo(ctx, 30, 66, 6, 33.33, 28, [COR.champ, '#FFFFFF']);
  ret(ctx, 24, 58, 212, 10, 4, MAPA.marinho, 0);
  traco(ctx, 104, 48, 104, 58); traco(ctx, 156, 48, 156, 58);
  ret(ctx, 80, 12, 100, 38, 8, COR.azul);
  texto(ctx, 'MEI', 130, 40, 700, 25, '#FFFFFF', f);
}
function terreno(ctx) {
  sombra(ctx, 130, 196, 118);
  ret(ctx, 14, 180, 232, 12, 6, MAPA.grama, 0);
  ret(ctx, 70, 104, 10, 84, 2, MAPA.tronco, 2.5);
  ret(ctx, 180, 104, 10, 84, 2, MAPA.tronco, 2.5);
  ret(ctx, 44, 38, 172, 78, 8, '#FFFFFF');
  // a lâmpada: a ideia da empresa
  circ(ctx, 88, 70, 17, COR.champ, 2.5);
  ret(ctx, 81, 86, 14, 11, 2, COR.champClaro, 2.5);
  ret(ctx, 116, 58, 76, 6, 3, MAPA.borda, 0); ret(ctx, 116, 72, 60, 6, 3, MAPA.borda, 0); ret(ctx, 116, 86, 68, 6, 3, MAPA.borda, 0);
  arvore(ctx, 24, 168, 0.7); arvore(ctx, 236, 170, 0.6);
}
function caminhao(ctx) {
  sombra(ctx, 124, 194, 124);
  ret(ctx, -20, 142, 42, 36, 3, COR.champClaro, 2.5);
  traco(ctx, 1, 142, 1, 178, 5, COR.champ);
  ret(ctx, -14, 112, 32, 30, 3, COR.champClaro, 2.5);
  traco(ctx, 2, 112, 2, 142, 5, COR.champ);
  ret(ctx, 30, 70, 140, 102, 6, '#FFFFFF');
  ret(ctx, 30, 138, 140, 12, 0, COR.champ, 2.5);
  caminho(ctx, 'M170 96 L214 96 Q226 96 232 108 L246 134 L246 172 L170 172 Z', COR.azul);
  caminho(ctx, 'M180 104 L210 104 Q216 104 220 112 L230 132 L180 132 Z', COR.azulClaro, 2.5);
  ret(ctx, 238, 160, 14, 12, 2, MAPA.marinho, 0);
  circ(ctx, 242, 146, 4, COR.champ);
  circ(ctx, 68, 172, 18, MAPA.marinho); circ(ctx, 68, 172, 7, '#FFFFFF');
  circ(ctx, 206, 172, 18, MAPA.marinho); circ(ctx, 206, 172, 7, '#FFFFFF');
}
// a loja: a empresa (no começo, a de hoje; no fim, a do caminho feito). placa: 'ME', 'alfinete' (o endereço novo) ou
// 'linhas'; festa: os confetes; fechada: a porta de enrolar descida (a extinção); visto: o ✓ verde; lapis: a alteração
function loja(ctx, f, { placa = 'linhas', festa = false, fechada = false, visto: ok = false, lapis = false } = {}) {
  sombra(ctx, 140, 186, 132);
  if (festa) {
    [[-6, 20, 10, 6, 25, COR.azul], [22, -8, 8, 8, -15, COR.champ], [52, 18, 10, 5, 40, MAPA.verde], [210, -6, 10, 6, -30, COR.azul],
      [246, 22, 8, 8, 15, COR.champ], [286, 6, 10, 5, 60, MAPA.verde], [298, 40, 8, 6, -20, COR.azul], [-14, 52, 8, 5, 70, COR.champ]]
      .forEach(([x, y, w, h, r, c]) => girar(ctx, r, x + w / 2, y + h / 2, () => ret(ctx, x, y, w, h, 1.5, c, 0)));
    circ(ctx, 36, 6, 4, MAPA.verde); circ(ctx, 262, 0, 4, COR.champ); circ(ctx, 70, -10, 3.5, COR.azul);
  }
  ret(ctx, 20, 60, 240, 122, 0, '#FFFFFF');
  ret(ctx, 14, 52, 252, 12, 3, MAPA.marinho, 0);
  [36, 114, 192].forEach(x => ret(ctx, x, 72, 52, 28, 3, COR.azulClaro, 2.5));
  ret(ctx, 18, 106, 244, 8, 3, MAPA.marinho, 0);
  if (fechada) {
    ret(ctx, 32, 118, 216, 64, 2, MAPA.porta, 2.5);
    for (let y = 127; y < 180; y += 9) traco(ctx, 36, y, 244, y, 2, COR.apagado);
  } else {
    toldo(ctx, 20, 112, 8, 30, 18, [COR.azul, '#FFFFFF']);
    ret(ctx, 36, 142, 122, 40, 3, COR.azulClaro, 2.5);
    traco(ctx, 97, 142, 97, 182, 2.5);
    ret(ctx, 180, 138, 48, 44, 3, COR.champ);
    circ(ctx, 218, 162, 3, MAPA.marinho);
    traco(ctx, 246, 52, 246, 14);
    caminho(ctx, 'M246 14 L276 22 L246 30 Z', COR.champ, 2.5);
  }
  ret(ctx, 90, 8, 100, 46, 8, fechada ? MAPA.fechada : COR.azul);
  if (placa === 'ME') texto(ctx, 'ME', 140, 43, 700, 31, '#FFFFFF', f);
  else if (placa === 'alfinete') { em(ctx, 140, 13, 0.72, () => caminho(ctx, ALFINETE, '#FFFFFF', 0)); circ(ctx, 140, 15, 5, COR.azul); }
  else { ret(ctx, 110, 19, 60, 6, 3, '#FFFFFF', 0); ret(ctx, 110, 29, 60, 6, 3, '#FFFFFF', 0); ret(ctx, 120, 39, 40, 6, 3, '#FFFFFF', 0); }
  if (ok) visto(ctx, 22, 58, 17);
  if (lapis) {
    circ(ctx, 22, 58, 17, COR.champ, 3, '#FFFFFF');
    girar(ctx, 45, 22, 58, () => { ret(ctx, 19, 46, 6, 15, 1, '#FFFFFF', 0); caminho(ctx, 'M19 62 L25 62 L22 68 Z', '#FFFFFF', 0); });
  }
}

// as paradas: o envio das informações e o acerto, a Receita Federal (o prédio das colunas), a assinatura pelo gov.br,
// a Junta (o carimbo no contrato), a Receita Estadual, a prefeitura e as últimas declarações
function formulario(ctx, f) {
  girar(ctx, -9, 34, 64, () => {
    ret(ctx, 6, 28, 56, 74, 4, COR.champClaro);
    ret(ctx, 16, 46, 34, 5, 2.5, MAPA.borda, 0); ret(ctx, 16, 58, 30, 5, 2.5, MAPA.borda, 0); ret(ctx, 16, 70, 34, 5, 2.5, MAPA.borda, 0);
    caminho(ctx, 'M22 20 v24 a6 6 0 0 0 12 0 v-20', null, 2.5);
  });
  celular(ctx, 46, 4);
  ret(ctx, 52, 14, 52, 14, 5, COR.azul, 0);
  [0, 1, 2].forEach(i => {
    const y = 40 + 20 * i;
    ret(ctx, 58, y, 12, 12, 2, '#FFFFFF', 2, COR.azul);
    if (i < 2) caminho(ctx, `M60 ${y + 6} l3 3 l6 -7`, null, 2.5, MAPA.verde);
    ret(ctx, 74, y + 3, i === 2 ? 18 : 24, 6, 3, COR.linha, 0);
  });
  ret(ctx, 58, 96, 40, 8, 4, COR.champ, 0);
  circ(ctx, 116, 102, 20, COR.champ, 3);
  texto(ctx, 'R$', 116, 108, 700, 15, COR.champTinta, f);
}
function receita(ctx) {
  sombra(ctx, 72, 120, 66);
  traco(ctx, 66, 16, 66, -2, 2.5);
  caminho(ctx, 'M66 -2 L84 3 L66 8 Z', COR.champ, 2.5);
  ret(ctx, 8, 106, 118, 11, 2, MAPA.piso, 2.5);
  ret(ctx, 14, 97, 106, 10, 2, '#FFFFFF', 2.5);
  [22, 42, 62, 82, 102].forEach(x => ret(ctx, x, 56, 9, 42, 0, '#FFFFFF', 2.5));
  ret(ctx, 12, 46, 110, 10, 2, COR.azul, 2.5);
  caminho(ctx, 'M10 46 L66 15 L124 46 Z', COR.azul);
  circ(ctx, 66, 35, 6, COR.champ, 2);
  ret(ctx, 98, 64, 46, 56, 4, '#FFFFFF');
  ret(ctx, 106, 74, 30, 5, 2.5, MAPA.borda, 0); ret(ctx, 106, 84, 24, 5, 2.5, MAPA.borda, 0);
  circ(ctx, 121, 104, 10, COR.azulClaro, 3, COR.azul);
  caminho(ctx, 'M116 104 l3.5 3.5 l6 -7', null, 2.5, COR.azul);
}
function assinatura(ctx, f) {
  celular(ctx, 30, 4);
  texto(ctx, 'gov.br', 62, 30, 700, 12, COR.azul, f);
  ret(ctx, 42, 40, 40, 5, 2.5, COR.linha, 0); ret(ctx, 42, 50, 30, 5, 2.5, COR.linha, 0);
  caminho(ctx, 'M42 80 c5 -16 11 10 17 -4 s9 -12 13 1 s7 7 12 -7', null, 2.5);
  traco(ctx, 40, 90, 84, 90, 2, COR.apagado);
  girar(ctx, 32, 108, 40, () => {
    ret(ctx, 102, 6, 12, 44, 3, COR.champ, 2.5);
    caminho(ctx, 'M102 50 L114 50 L108 62 Z', COR.champClaro, 2.5);
    ret(ctx, 102, 6, 12, 9, 3, MAPA.marinho, 0);
  });
  visto(ctx, 104, 100, 17);
}
function carimbo(ctx) {
  ret(ctx, 12, 34, 80, 86, 4, '#FFFFFF');
  ret(ctx, 22, 48, 58, 5, 2.5, MAPA.borda, 0); ret(ctx, 22, 59, 58, 5, 2.5, MAPA.borda, 0); ret(ctx, 22, 70, 46, 5, 2.5, MAPA.borda, 0);
  caminho(ctx, 'M58 104 l-5 14 l6 -3 l4 5 l2 -14 Z', COR.azul, 2);
  caminho(ctx, 'M74 104 l5 14 l-6 -3 l-4 5 l-2 -14 Z', COR.azul, 2);
  circ(ctx, 66, 98, 12, COR.azul, 2.5);
  circ(ctx, 66, 98, 5, COR.champ);
  girar(ctx, -18, 112, 40, () => {
    circ(ctx, 112, 12, 9, COR.champ, 2.5);
    ret(ctx, 108, 20, 8, 14, 0, COR.champ, 2.5);
    ret(ctx, 92, 34, 40, 12, 3, MAPA.marinho, 0);
    ret(ctx, 90, 46, 44, 7, 2, COR.azul, 2.5);
  });
  visto(ctx, 126, 104, 15);
}
function sefaz(ctx, f) {
  sombra(ctx, 70, 120, 62);
  ret(ctx, 14, 28, 82, 90, 3, '#FFFFFF');
  ret(ctx, 10, 20, 90, 10, 3, COR.champ, 2.5);
  [26, 48, 70].forEach(x => [40, 58, 76].forEach(y => ret(ctx, x, y, 14, 11, 2, COR.azulClaro, 2)));
  ret(ctx, 46, 96, 18, 22, 0, COR.azul, 2.5);
  ret(ctx, 78, 64, 66, 46, 6, COR.champClaro);
  texto(ctx, 'IE', 98, 95, 700, 20, MAPA.bronze, f);
  ret(ctx, 116, 78, 20, 5, 2.5, COR.champ, 0); ret(ctx, 116, 90, 16, 5, 2.5, COR.champ, 0);
}
function prefeitura(ctx) {
  sombra(ctx, 75, 120, 70);
  ret(ctx, 10, 62, 130, 56, 0, '#FFFFFF');
  ret(ctx, 6, 54, 138, 10, 3, COR.azul, 2.5);
  ret(ctx, 55, 24, 40, 32, 0, '#FFFFFF');
  caminho(ctx, 'M50 24 L75 2 L100 24 Z', COR.azul);
  circ(ctx, 75, 40, 10, COR.champClaro, 2.5);
  caminho(ctx, 'M75 40 V33 M75 40 L80 42', null, 2);
  [22, 42, 94, 114].forEach(x => caminho(ctx, `M${x} 98 v-16 a7 7 0 0 1 14 0 v16 Z`, COR.azulClaro, 2));
  caminho(ctx, 'M64 118 v-22 a11 11 0 0 1 22 0 v22 Z', COR.champ, 2.5);
}
function declaracoes(ctx) {
  sombra(ctx, 74, 122, 64);
  ret(ctx, 10, 28, 74, 88, 4, '#FFFFFF');
  ret(ctx, 22, 16, 74, 92, 4, '#FFFFFF');
  ret(ctx, 32, 30, 48, 5, 2.5, MAPA.borda, 0); ret(ctx, 32, 41, 38, 5, 2.5, MAPA.borda, 0);
  ret(ctx, 34, 76, 9, 22, 1.5, COR.azul, 0); ret(ctx, 48, 62, 9, 36, 1.5, COR.champ, 0); ret(ctx, 62, 84, 9, 14, 1.5, COR.azul, 0);
  traco(ctx, 30, 99, 80, 99, 2);
  ret(ctx, 92, 50, 48, 68, 6, MAPA.marinho, 0);
  ret(ctx, 98, 56, 36, 13, 3, COR.azulClaro, 0);
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) circ(ctx, 104 + c * 12, 80 + r * 12, 3.4, '#FFFFFF');
  visto(ctx, 134, 116, 14);
}
const DESENHOS = { formulario, receita, assinatura, carimbo, sefaz, prefeitura, declaracoes };

// os pontos de partida: o desenho, o centro (que fica sob o alfinete e o começo da estrada), o topo e o chão, e o tamanho
const INICIOS = {
  banca: { desenhar: banca, cx: 130, topo: 12, chao: 194, s: 1 },
  terreno: { desenhar: terreno, cx: 130, topo: 38, chao: 194, s: 1 },
  caminhao: { desenhar: caminhao, cx: 100, topo: 70, chao: 192, s: 1 },
  loja: { desenhar: (ctx, f) => loja(ctx, f), cx: 140, topo: 8, chao: 190, s: 0.86 },
  lojaAlterar: { desenhar: (ctx, f) => loja(ctx, f, { lapis: true }), cx: 140, topo: 8, chao: 190, s: 0.86 }
};

// a parada no mapa: o círculo champanhe com a pessoa (a parte do cliente) ou o azul com o número (a do escritório)
function marcador(ctx, cx, cy, tipo, n, r, f) {
  em(ctx, cx, cy, r / 31, () => {
    circ(ctx, 0, 0, 31, tipo === 'sua' ? COR.champ : COR.azul, 5, '#FFFFFF');
    if (tipo === 'sua') { circ(ctx, 0, -7, 6.5, COR.champTinta); caminho(ctx, 'M-12 13 a12 11 0 0 1 24 0 Z', COR.champTinta, 0); }
    else texto(ctx, String(n), 0, 10, 700, 28, '#FFFFFF', f);
  });
}
function relogio(ctx, x, y, cor) {
  circ(ctx, x, y, 9, null, 2.5, cor);
  caminho(ctx, `M${x} ${y - 5} V${y} H${x + 4}`, null, 2.5, cor);
}
// a bandeira quadriculada no fim da estrada
function chegada(ctx, x, y, s) {
  for (let c = 0; c < 6; c++) for (let r = 0; r < 2; r++) {
    ctx.fillStyle = (c + r) % 2 ? '#FFFFFF' : MAPA.marinho;
    ctx.fillRect(x - 27 * s + c * 9 * s, y - 20 * s + r * 9 * s, 9 * s, 9 * s);
  }
}

// ---------- o que o mapa diz, pelo produto (puro: os testes leem) ----------
// a alteração de uma coisa só tem o título dela (a de várias, "Alteração de empresa", com o que muda na frase)
const ALTERACAO_UNICA = {
  endereco: { titulo: 'Alteração de endereço', onde: 'Na mesma cidade', fim: 'A empresa passa a constar no novo endereço.' },
  cidade: { titulo: 'Alteração de endereço', onde: 'Para outra cidade', fim: 'A empresa passa a constar no novo endereço.' },
  nome: { titulo: 'Alteração do nome empresarial' },
  fantasia: { titulo: 'Alteração do nome fantasia' },
  natureza: { titulo: 'Alteração da natureza jurídica' },
  atividades: { titulo: 'Alteração das atividades' },
  capital: { titulo: 'Alteração do capital social' },
  socios: { titulo: 'Alteração do quadro de sócios' },
  contato: { titulo: 'Alteração do e-mail e do telefone' }
};
const CONCLUIDA = { transformacao: 'Transformação concluída', constituicao: 'Abertura concluída', alteracao: 'Alteração concluída', extincao: 'Extinção concluída' };
const ehAssinatura = t => /^Assinatura\b/.test(t);
// "Assinatura da alteração pelo gov.br (o Contrato Social, …)" → "Assinatura da alteração"
const tituloDaAssinatura = t => t.replace(/\s+pelo gov\.br.*$/, '').replace(/\s*\(.*$/, '').replace(/,.*$/, '').trim();
const comPonto = t => (/[.!?]$/.test(t) ? t : t + '.');
const maiuscula = t => t.charAt(0).toUpperCase() + t.slice(1);
// o desenho da etapa, pelo órgão do título
function desenhoDaEtapa(titulo) {
  if (/Receita Federal/.test(titulo)) return 'receita';
  if (/SEFAZ|Estadual/.test(titulo)) return 'sefaz';
  if (/Prefeitura/.test(titulo)) return 'prefeitura';
  if (/declara/i.test(titulo)) return 'declaracoes';
  return 'carimbo';
}
const diasUteis = d => `cerca de ${d} ${d === 1 ? 'dia útil' : 'dias úteis'}`;

// o mapa do produto (o produto já com a seleção e o recorte): o título e a frase, o ponto de partida, as paradas (as do
// cliente e as etapas do escritório, cada uma com o desenho, o título, as linhas e o prazo), o fim e a frase da
// documentação. Os textos são formais, como os do produto (17/12/2026)
export function mapaDoProduto(p) {
  const total = totalDeDias(p);
  const ids = (p.selecao && p.selecao.alteracoes) || [];
  const unica = p.id === 'alteracao' && ids.length === 1 ? ALTERACAO_UNICA[ids[0]] || null : null;
  const endereco = p.id === 'alteracao' && ids.some(x => x === 'endereco' || x === 'cidade');
  const baixa = !!(p.recorte && p.recorte.soBaixa);
  const prazo = `cerca de ${total} dias úteis, com as etapas nos órgãos públicos a cargo do escritório.`;
  const frase = unica && unica.onde ? `${unica.onde}, em ${prazo}`
    : !unica && p.escopo ? `O que muda: ${p.escopo}. Em ${prazo}` : `Em ${prazo}`;
  const paradas = [{
    tipo: 'sua', desenho: 'formulario', titulo: 'Envio das informações e acerto',
    linhas: [p.formulario === false ? 'Por aqui mesmo, em foto ou PDF, conforme a documentação abaixo.' : 'Pelo formulário do link, conforme a documentação abaixo.'],
    tempo: 'Início em até 24 horas.'
  }];
  p.etapas.forEach(et => {
    paradas.push({ tipo: 'nossa', n: et.n, desenho: desenhoDaEtapa(et.titulo), titulo: et.titulo,
      linhas: et.itens.filter(i => !ehAssinatura(i)).map(comPonto), tempo: diasUteis(et.dias) });
    et.itens.filter(ehAssinatura).forEach(i => paradas.push({ tipo: 'sua', desenho: 'assinatura', titulo: tituloDaAssinatura(i),
      linhas: ['Pelo gov.br, com a conta nível prata ou ouro.', 'Avisamos quando for o momento.'] }));
  });
  const inicio = p.id === 'transformacao' ? 'banca' : p.id === 'constituicao' ? 'terreno' : endereco ? 'caminhao' : p.id === 'alteracao' ? 'lojaAlterar' : 'loja';
  const fim = p.id === 'extincao' ? { fechada: true, visto: true }
    : { placa: p.id === 'transformacao' ? 'ME' : endereco ? 'alfinete' : 'linhas', festa: true, visto: true };
  return {
    titulo: unica ? unica.titulo : p.titulo,
    frase, inicio, fim, paradas,
    pronto: {
      titulo: baixa ? 'Baixa concluída' : CONCLUIDA[p.id] || 'Concluído',
      frase: unica && unica.fim ? unica.fim : maiuscula(String(p.pronto || '').replace(/^Pronto:\s*/, '')),
      prazo: `Prazo total médio: cerca de ${total} dias úteis.`
    },
    docSub: p.docSubtitulo || ''
  };
}

// os três jeitos, do mais folgado (o do primeiro mapa, de 17/12/2026) ao mais junto; vale o primeiro que cabe nos
// 1600 px. Cada par é [o tamanho da letra, a altura da linha]; esc, o tamanho dos desenhos das paradas; xa e xb, as duas
// posições da estrada; xt, onde começa o texto das paradas; r, o raio dos marcadores; via, a largura da estrada (a borda
// e o miolo); fimEsc, o tamanho da loja do fim; o resto, os espaços em px
export const NIVEIS = [
  { cab: 34, aposCab: 28, tit: [62, 70], aposT: 8, sub: [26, 34], aposSub: 12, leg: 22, aposLeg: 24,
    esc: 0.75, xa: 212, xb: 252, xt: 318, r: 31, via: [60, 50], t: [28, 34], l: [23, 29], h: [21, 31], gap: 12, fimEsc: 0.62, pronto: [50, 26, 22],
    doc: { antes: 20, h: 40, hAlt: 52, sub: [23, 30], aposSub: 2, colGap: 36, gAntes: 4, g: [24, 30], gDepois: 8, S: 26, sx: 16, i: [25, 32], nota: [21, 27], iGap: 6, fim: 14 } },
  { cab: 30, aposCab: 24, tit: [56, 63], aposT: 6, sub: [24, 31], aposSub: 10, leg: 21, aposLeg: 22,
    esc: 0.66, xa: 196, xb: 232, xt: 292, r: 27, via: [52, 43], t: [26, 31], l: [22, 27], h: [20, 29], gap: 9, fimEsc: 0.56, pronto: [46, 24, 21],
    doc: { antes: 16, h: 36, hAlt: 46, sub: [22, 28], aposSub: 2, colGap: 32, gAntes: 2, g: [23, 28], gDepois: 6, S: 24, sx: 14, i: [23, 29], nota: [20, 25], iGap: 4, fim: 14 } },
  { cab: 26, aposCab: 20, tit: [52, 58], aposT: 4, sub: [23, 29], aposSub: 8, leg: 20, aposLeg: 20,
    esc: 0.58, xa: 182, xb: 214, xt: 272, r: 24, via: [46, 38], t: [25, 29], l: [21, 25], h: [19, 27], gap: 7, fimEsc: 0.5, pronto: [42, 23, 20],
    doc: { antes: 14, h: 34, hAlt: 42, sub: [21, 26], aposSub: 2, colGap: 28, gAntes: 0, g: [22, 27], gDepois: 4, S: 22, sx: 12, i: [21, 26], nota: [19, 23], iGap: 3, fim: 14 } }
];
const LT = 650;                 // a largura do título e da frase (à direita, o ponto de partida)
const SX = 888;                 // o centro do ponto de partida e o começo da estrada
const FIM_TEXTO = LARGURA - 64; // a borda direita do texto, dentro do mapa

// a caixinha de marcar da documentação
function quadrado(ctx, x, y, s) {
  caixa(ctx, x, y, s, s, Math.round(s * 0.23));
  ctx.fillStyle = COR.fundo; ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = COR.azul; ctx.stroke();
}
// os grupos da documentação nas duas colunas: dois grupos ou mais, metade em cada coluna; um grupo só, com 4 itens ou
// mais, os itens divididos (a segunda coluna sem o nome do grupo, alinhada com a primeira); o resto, numa coluna só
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

// a altura do bloco de texto de uma parada (o título, as linhas e o prazo), com as linhas já quebradas
function medirParada(ctx, pa, n, f, larg) {
  fonte(ctx, 700, n.t[0], f.texto);
  const tl = quebrar(ctx, pa.titulo, larg);
  fonte(ctx, 500, n.l[0], f.texto);
  const ll = pa.linhas.flatMap(l => semViuva(ctx, l, larg));
  return { ...pa, tl, ll, h: tl.length * n.t[1] + ll.length * n.l[1] + (pa.tempo ? n.h[1] : 0) };
}
function escreverParada(ctx, pa, x, n, f) {
  let y = pa.y - pa.h / 2;
  ctx.fillStyle = COR.tinta; fonte(ctx, 700, n.t[0], f.texto);
  y = escrever(ctx, pa.tl, x, y + Math.round(n.t[0] * 0.1), n.t[0], n.t[1]) - Math.round(n.t[0] * 0.1);
  ctx.fillStyle = COR.cinza; fonte(ctx, 500, n.l[0], f.texto);
  y = escrever(ctx, pa.ll, x, y, n.l[0], n.l[1]);
  if (pa.tempo) {
    const cor = pa.tipo === 'sua' ? MAPA.bronze : COR.azulEscuro;
    relogio(ctx, x + 10, y + Math.round(n.h[0] * 0.81), cor);
    ctx.fillStyle = cor; fonte(ctx, 700, n.h[0], f.texto);
    ctx.fillText(pa.tempo, x + 28, y + Math.round(n.h[0] * 1.19));
  }
}

function pintarApresentacao(ctx, o) {
  const f = o.fontes, p = o.produto, n = NIVEIS[o.nivel || 0], m = mapaDoProduto(p);
  ctx.fillStyle = COR.fundo; ctx.fillRect(0, 0, LARGURA, o.altura || 5000);
  let y = cabecalho(ctx, n.cab, o.logo, f, null) + n.aposCab;

  // o título (o maior que cabe na largura, até 14 px menor; senão, em duas linhas) e a frase
  let tt = n.tit[0];
  fonte(ctx, 600, tt, f.titulo);
  while (tt > n.tit[0] - 14 && ctx.measureText(m.titulo).width > LT) { tt -= 2; fonte(ctx, 600, tt, f.titulo); }
  ctx.fillStyle = MAPA.marinho;
  y = escrever(ctx, quebrar(ctx, m.titulo, LT), M - 6, y, tt, Math.round(tt * n.tit[1] / n.tit[0])) + n.aposT;
  ctx.fillStyle = COR.cinza; fonte(ctx, 500, n.sub[0], f.texto);
  y = escrever(ctx, semViuva(ctx, m.frase, LT), M - 4, y, n.sub[0], n.sub[1]) + n.aposSub;

  // a legenda: quem faz cada parada
  const yl = y + 18;
  let xl = M + 10;
  [['sua', 'Com você'], ['nossa', 'Com o escritório']].forEach(([tipo, t]) => {
    marcador(ctx, xl + 7, yl, tipo, 1, 17, f);
    ctx.fillStyle = COR.tinta; fonte(ctx, 700, n.leg, f.texto);
    ctx.fillText(t, xl + 34, yl + Math.round(n.leg * 0.36));
    xl += 34 + ctx.measureText(t).width + 40;
  });

  // o ponto de partida fica sobre a borda de cima do mapa, à direita; o alfinete, em cima dele
  const ini = INICIOS[m.inicio] || INICIOS.loja;
  let topo = yl + 18 + n.aposLeg;
  topo = Math.max(topo, Math.ceil(112 + (ini.chao - ini.topo) * ini.s));
  const iy = topo - ini.chao * ini.s, itopo = iy + ini.topo * ini.s;

  // o mapa: o fundo com os pontinhos
  const P = { x: 24, w: LARGURA - 48 };
  const xa = n.xa, xb = n.xb, larg = FIM_TEXTO - n.xt;
  const hy = topo + 54;
  const paradas = m.paradas.map(pa => medirParada(ctx, pa, n, f, larg));
  const minPasso = Math.round(124 * n.esc) + 10;
  let c = hy + 40 + paradas[0].h / 2;
  paradas.forEach((pa, i) => {
    if (i) c += Math.max(paradas[i - 1].h / 2 + n.gap + pa.h / 2, minPasso);
    pa.x = i % 2 ? xb : xa; pa.y = Math.round(c);
  });
  const ult = paradas[paradas.length - 1];
  const fim = { x: ult.x, y: Math.round(ult.y + Math.max(ult.h / 2, 62 * n.esc) + 6) };
  // o fim: a loja embaixo da bandeira e, à direita, o que foi feito
  const fe = n.fimEsc, fx = fim.x - 140 * fe, fy = fim.y + 8;
  const xp = fx + 300 * fe + 40, lp = FIM_TEXTO - xp;
  fonte(ctx, 600, n.pronto[0], f.titulo);
  const p1 = quebrar(ctx, m.pronto.titulo, lp);
  fonte(ctx, 700, n.pronto[1], f.texto);
  const p2 = quebrar(ctx, m.pronto.frase, lp);
  fonte(ctx, 500, n.pronto[2], f.texto);
  const p3 = quebrar(ctx, m.pronto.prazo, lp);
  const a1 = Math.round(n.pronto[0] * 1.12), a2 = Math.round(n.pronto[1] * 1.3), a3 = Math.round(n.pronto[2] * 1.32);
  const hp = p1.length * a1 + 6 + p2.length * a2 + 4 + p3.length * a3;
  const yp = fy + Math.max(0, (190 * fe - hp) / 2);
  const base = Math.max(fy + 196 * fe, yp + hp) + 22;

  caixa(ctx, P.x, topo, P.w, base - topo, 44);
  ctx.fillStyle = MAPA.fundo; ctx.fill();
  ctx.save(); ctx.clip();
  ctx.fillStyle = MAPA.ponto;
  for (let yy = topo + 14; yy < base; yy += 28) for (let xx = P.x + 14; xx < P.x + P.w; xx += 28) {
    ctx.beginPath(); ctx.arc(xx, yy, 1.7, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  // as árvores, nos cantos que ficam livres
  arvore(ctx, 1008, topo + 64, 0.8);
  arvore(ctx, 104, topo + 70, 0.6);
  arvore(ctx, 70, base - 40, 0.8);
  fonte(ctx, 700, n.pronto[1], f.texto);
  if (xp + Math.max(...p2.map(l => ctx.measureText(l).width)) < 980) arvore(ctx, 1016, base - 36, 0.7);

  // a estrada: sai do ponto de partida, corre pra esquerda e desce pelas paradas até a bandeira
  let d = `M${SX} ${topo + 4} C${SX} ${topo + 36} ${SX - 18} ${hy} ${SX - 52} ${hy} L${xa + 57} ${hy} C${xa + 21} ${hy} ${xa} ${hy + 22} ${xa} ${hy + 54} L${xa} ${paradas[0].y}`;
  [...paradas, fim].forEach((b, i, l) => {
    if (!i) return;
    const a = l[i - 1], k = 0.55 * (b.y - a.y);
    d += ` C${a.x} ${(a.y + k).toFixed(1)} ${b.x} ${(b.y - k).toFixed(1)} ${b.x} ${b.y}`;
  });
  const via = new Path2D(d);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.strokeStyle = MAPA.borda; ctx.lineWidth = n.via[0]; ctx.stroke(via);
  ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = n.via[1]; ctx.stroke(via);
  ctx.lineCap = 'butt'; ctx.setLineDash([14, 12]); ctx.strokeStyle = COR.champ; ctx.lineWidth = 4; ctx.stroke(via);
  ctx.setLineDash([]);
  chegada(ctx, fim.x, fim.y, n.r / 31);

  // o ponto de partida e o alfinete
  em(ctx, SX - ini.cx * ini.s, iy, ini.s, () => ini.desenhar(ctx, f));
  em(ctx, SX, itopo - 46, 1, () => caminho(ctx, ALFINETE, COR.champ));
  circ(ctx, SX, itopo - 44, 7, '#FFFFFF');
  texto(ctx, 'Ponto de partida', SX, itopo - 68, 700, 22, MAPA.bronze, f);

  // as paradas: o desenho à esquerda da estrada, o marcador nela e o texto à direita
  paradas.forEach(pa => {
    const des = DESENHOS[pa.desenho];
    em(ctx, 30, pa.y - 62 * n.esc, n.esc, () => des(ctx, f));
    escreverParada(ctx, pa, n.xt, n, f);
  });
  paradas.forEach(pa => marcador(ctx, pa.x, pa.y, pa.tipo, pa.n, n.r, f));

  // a chegada
  em(ctx, fx, fy, fe, () => loja(ctx, f, m.fim));
  let ye = yp;
  ctx.fillStyle = MAPA.marinho; fonte(ctx, 600, n.pronto[0], f.titulo);
  ye = escrever(ctx, p1, xp, ye, n.pronto[0], a1) + 6;
  ctx.fillStyle = COR.tinta; fonte(ctx, 700, n.pronto[1], f.texto);
  ye = escrever(ctx, p2, xp, ye, n.pronto[1], a2) + 4;
  ctx.fillStyle = COR.cinza; fonte(ctx, 500, n.pronto[2], f.texto);
  escrever(ctx, p3, xp, ye, n.pronto[2], a3);

  // embaixo do mapa, a documentação
  const dd = n.doc;
  y = base + dd.antes;
  ctx.fillStyle = COR.tinta; fonte(ctx, 600, dd.h, f.titulo);
  ctx.fillText('Documentação necessária', M, y + Math.round(dd.h * 0.9));
  y += dd.hAlt;
  if (m.docSub) {
    ctx.fillStyle = COR.cinza; fonte(ctx, 500, dd.sub[0], f.texto);
    y = escrever(ctx, semViuva(ctx, m.docSub, W), M, y, dd.sub[0], dd.sub[1]) + dd.aposSub;
  }
  const cols = colunasDaDocumentacao(p.documentos);
  if (!cols[1].length) y = lista(ctx, cols[0], M, W, y, f, dd);
  else {
    const cw = (W - dd.colGap) / 2;
    y = Math.max(lista(ctx, cols[0], M, cw, y, f, dd), lista(ctx, cols[1], M + cw + dd.colGap, cw, y, f, dd));
  }
  return { altura: rodape(ctx, y + dd.fim, f) };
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

// a altura da apresentação em cada jeito, sem pintar (num rascunho)
function alturas(o, doc) {
  const rasc = doc.createElement('canvas');
  rasc.width = LARGURA; rasc.height = 10;
  const ctx = rasc.getContext('2d');
  return NIVEIS.map((_, i) => Math.ceil(pintarApresentacao(ctx, { ...o, nivel: i }).altura));
}
// a apresentação no primeiro jeito que cabe nos 1600 px; nenhum cabendo, o mais junto (que caber reduz). Devolve o canvas e
// o jeito (0 a 2)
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

// as imagens do produto, na ordem de mandar: [a apresentação (o mapa e a documentação), o orçamento] (canvas de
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
