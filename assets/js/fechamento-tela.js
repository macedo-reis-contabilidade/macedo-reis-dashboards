// As abas do Fechamento e da Previsão dos Relatórios Vivos: os relatórios que vão pro grupo do WhatsApp com o Diego,
// com os números da hora (as funções do banco, só dos sócios), o PDF no layout aprovado e o resumo pra colar junto.
// - O fechamento do mês (03/12/2026, o "Vai" do Samuel às 14h11): o mês que fechou, um por mês, com o seletor do mês.
//   No dia do envio (o último dia útil até o dia 5), o banco manda o aviso com o botão desta aba e cria a tarefa de
//   revisar e mandar (relatorio_fechamento_avisar).
// - A previsão do mês (03/12/2026, o "pode prosseguir com a parte do sistema" das 19h23): o mês que está correndo, toda
//   segunda, a da semana que acabou no domingo. Sem seletor: a aba mostra sempre a mais recente, com o Atualizar (os
//   números são os da hora). Toda segunda às 7h07, o banco tira a foto do mês, cria a tarefa e manda o aviso
//   (relatorio_previsao_avisar).
//
// O PDF sai pela impressão do navegador (Destino: Salvar como PDF): as páginas são as do fechamento-mes.js (e do
// previsao-mes.js, que o reaproveita), com a margem dentro delas e a do papel em zero, e só elas vão pra impressão
// enquanto a aba está aberta (o Ctrl+P também).
import {
  secoesDoFechamento, paginar, htmlDasPaginas, CSS, alturaUtilPx, larguraUtilMm, nomeDoArquivo, tituloDoFechamento, esc,
  mesesDoFechamento, mesAnterior, mesSeguinte, rotuloDoMes, textoDoErro
} from './fechamento-mes.js';
import {
  secoesDaPrevisao, htmlDasPaginasDaPrevisao, CSS_SEMANAS, nomeDoArquivo as nomeDaPrevisao, tituloDaPrevisao, textoDaSemana
} from './previsao-mes.js';

// o que muda de um relatório pro outro
const TIPOS = {
  fechamento: {
    rpc: 'relatorio_fechamento_dados',
    secoes: secoesDoFechamento,
    paginas: htmlDasPaginas,
    arquivo: nomeDoArquivo,
    titulo: tituloDoFechamento,
    nome: 'o fechamento',
    aoVivo: 'Os números são os da hora: acertou algo no Conta Azul, espere a leitura seguinte (de 10 em 10 minutos) e abra o mês de novo.'
  },
  previsao: {
    rpc: 'relatorio_previsao_dados',
    secoes: secoesDaPrevisao,
    paginas: htmlDasPaginasDaPrevisao,
    arquivo: nomeDaPrevisao,
    titulo: d => tituloDaPrevisao(d) + ' · ' + textoDaSemana(d),
    nome: 'a previsão',
    aoVivo: 'Toda segunda, a da semana que acabou no domingo. Os números são os da hora: acertou algo no Conta Azul, espere a leitura seguinte (de 10 em 10 minutos) e clique em Atualizar.'
  }
};

const estilo = () => {
  if (!document.getElementById('feCss')) {
    const s = document.createElement('style');
    s.id = 'feCss';
    s.textContent = CSS + `
@media screen { #feImpressao { display:none; } }
@page fechamento { size:A4; margin:0; }
@media print {
  body.fe-imprime > *:not(#feImpressao) { display:none !important; }
  body.fe-imprime::before, body.fe-imprime::after { display:none !important; }
  html:has(> body.fe-imprime), body.fe-imprime { background:#fff !important; min-height:0 !important; margin:0 !important; padding:0 !important; }
  #feImpressao { display:block; page:fechamento; }
  #feImpressao .fe-pagina { break-after:page; }
  #feImpressao .fe-pagina:last-child { break-after:auto; }
}
.fe-tela { display:grid; grid-template-columns:minmax(260px, 340px) minmax(0, 1fr); gap:22px; align-items:start; }
@media (max-width:1180px) { .fe-tela { grid-template-columns:minmax(0, 1fr); } }
.fe-folhas { overflow-x:auto; padding:4px 4px 10px; min-width:0; }
.fe-folhas .fe-pagina { margin:0 auto 18px; box-shadow:0 8px 28px rgba(8,16,28,.28); border-radius:2px; }
.fe-resumo { white-space:pre-wrap; overflow-wrap:anywhere; font:13px/1.55 var(--font-body); color:var(--text); background:var(--fill-1); border:1px solid var(--line); border-radius:12px; padding:14px 16px; margin:0; }
`;
    document.head.appendChild(s);
  }
  // o gráfico das semanas e a diferença da previsão (o resto do estilo é o do fechamento)
  if (!document.getElementById('pvCss')) {
    const s = document.createElement('style');
    s.id = 'pvCss';
    s.textContent = CSS_SEMANAS;
    document.head.appendChild(s);
  }
};

// a altura de cada bloco com a largura da página, numa caixa fora da tela
function medidor() {
  const caixa = document.createElement('div');
  caixa.className = 'fe-doc';
  caixa.setAttribute('aria-hidden', 'true');
  caixa.style.cssText = `position:absolute;left:-10000px;top:0;width:${larguraUtilMm()}mm;visibility:hidden;pointer-events:none;`;
  document.body.appendChild(caixa);
  const cache = new Map();
  return {
    medir(html) {
      if (cache.has(html)) return cache.get(html);
      caixa.innerHTML = `<div class="fe-bloco">${html}</div>`;
      const h = caixa.firstElementChild.getBoundingClientRect().height;
      cache.set(html, h);
      return h;
    },
    fim() { caixa.remove(); }
  };
}

// as letras do relatório (as do sistema, pelo Google Fonts) antes de medir: sem elas a página quebraria em outro lugar
async function letrasProntas() {
  if (!document.fonts) return;
  const pedidos = ['600 25pt Fraunces', '600 15pt Fraunces', '400 9pt Manrope', '500 9pt Manrope', '600 9pt Manrope', '700 9pt Manrope']
    .map(f => document.fonts.load(f).catch(() => null));
  await Promise.race([Promise.all(pedidos).then(() => document.fonts.ready), new Promise(r => setTimeout(r, 4000))]);
}

export async function montarPaginas(d, tipo = 'fechamento') {
  const T = TIPOS[tipo];
  await letrasProntas();
  const m = medidor();
  try {
    const paginas = paginar(T.secoes(d), html => m.medir(html), alturaUtilPx() - 2);
    return T.paginas(d, paginas);
  } finally { m.fim(); }
}

let estado = null;   // { raiz, tipo, mes, pedido, dados }

function raizDaImpressao() {
  let r = document.getElementById('feImpressao');
  if (!r) {
    r = document.createElement('div');
    r.id = 'feImpressao';
    r.className = 'fe-doc';
    document.body.appendChild(r);
  }
  return r;
}

// o nome do PDF é o título da tela na hora de imprimir (o botão e o Ctrl+P)
let tituloAntes = null;
function antesDeImprimir() {
  if (!estado || !estado.dados || !document.body.classList.contains('fe-imprime')) return;
  if (tituloAntes === null) tituloAntes = document.title;
  document.title = TIPOS[estado.tipo].arquivo(estado.dados);
}
function depoisDeImprimir() {
  if (tituloAntes !== null) { document.title = tituloAntes; tituloAntes = null; }
}
window.addEventListener('beforeprint', antesDeImprimir);
window.addEventListener('afterprint', depoisDeImprimir);

// sair da aba: nada mais vai pra impressão
export function fecharRelatorio() {
  if (!estado) return;
  estado.pedido++;
  estado.dados = null;
  document.body.classList.remove('fe-imprime');
  const r = document.getElementById('feImpressao');
  if (r) r.innerHTML = '';
}
export const fecharFechamento = fecharRelatorio;

// o esqueleto da aba: o alto (com o seletor do mês no fechamento e o Atualizar na previsão), o resumo e as folhas
function montarAba(raiz, tipo, irPara) {
  const T = TIPOS[tipo];
  // o contador dos pedidos segue de uma aba pra outra: a resposta atrasada da aba de antes não cai nesta
  estado = { raiz, tipo, mes: null, pedido: estado ? estado.pedido + 1 : 0, dados: null };
  const meio = tipo === 'fechamento'
    ? `<div class="seletor-ano" role="group" aria-label="Mês do fechamento">
          <button type="button" data-fe-nav="-1" aria-label="Mês anterior">‹</button>
          <select id="feMes" aria-label="Mês do fechamento" style="border:0;background:transparent;color:var(--text);font:700 13px var(--font-body);padding:0 6px;cursor:pointer;"></select>
          <button type="button" data-fe-nav="1" aria-label="Mês seguinte">›</button>
        </div>`
    : `<button type="button" class="btn-voltar" id="feAtualizar" disabled>Atualizar</button>`;
  raiz.innerHTML = `
      <div class="rel-topo">
        <button type="button" class="btn-voltar" id="feVoltar">← Relatórios</button>
        <span class="rel-titulo" id="feTitulo">${tipo === 'fechamento' ? 'Fechamento do mês' : 'Previsão do mês'}</span>
        <span style="flex:1"></span>
        ${meio}
        <button type="button" class="btn-voltar" id="fePdf" disabled>Baixar o PDF</button>
        <button type="button" class="btn-voltar" id="feCopiar" disabled>Copiar o resumo</button>
      </div>
      <div class="fe-tela">
        <section aria-labelledby="feResumoTit">
          <div class="mes-secao" id="feResumoTit" style="margin-top:0;">Resumo pro grupo</div>
          <pre class="fe-resumo" id="feResumo">—</pre>
          <p class="nota-semantica" id="feEstado" role="status" aria-live="polite"></p>
          <p class="nota-semantica">Vai junto com o PDF no grupo do WhatsApp com o Diego. ${esc(T.aoVivo)} O PDF sai pela impressão do navegador: na janela que abre, escolha <b>Destino: Salvar como PDF</b>.</p>
        </section>
        <div class="fe-folhas fe-doc" id="feFolhas" aria-label="${tipo === 'fechamento' ? 'O fechamento como vai no PDF' : 'A previsão como vai no PDF'}"></div>
      </div>`;
  raiz.querySelector('#feVoltar').addEventListener('click', () => irPara(''));
  raiz.querySelector('#fePdf').addEventListener('click', () => {
    if (!estado.dados) return;
    antesDeImprimir();
    try { window.print(); } finally { depoisDeImprimir(); }
  });
  raiz.querySelector('#feCopiar').addEventListener('click', () => copiarResumo(raiz));
}

export async function abrirFechamento({ supabase, raiz, mes, irPara, hoje = new Date() }) {
  estilo();
  const meses = mesesDoFechamento(hoje);
  const alvo = mes && meses.includes(mes) ? mes : meses[0];
  if (!estado || estado.raiz !== raiz || estado.tipo !== 'fechamento') {
    montarAba(raiz, 'fechamento', irPara);
    raiz.querySelector('#feMes').addEventListener('change', e => irPara('fechamento/' + e.target.value));
    raiz.querySelectorAll('[data-fe-nav]').forEach(b => b.addEventListener('click', () => {
      const atual = estado.mes, prox = b.dataset.feNav === '1' ? mesSeguinte(atual) : mesAnterior(atual);
      if (meses.includes(prox)) irPara('fechamento/' + prox);
    }));
  }
  const sel = raiz.querySelector('#feMes');
  sel.innerHTML = meses.map(m => `<option value="${m}"${m === alvo ? ' selected' : ''}>${esc(rotuloDoMes(m))}</option>`).join('');
  for (const [nav, fim] of [['-1', meses[meses.length - 1]], ['1', meses[0]]]) {
    const b = raiz.querySelector(`[data-fe-nav="${nav}"]`);
    b.disabled = alvo === fim;
    b.style.opacity = b.disabled ? '.35' : '';
    b.style.cursor = b.disabled ? 'default' : '';
  }
  if (estado.mes === alvo && estado.dados) { document.body.classList.add('fe-imprime'); return; }
  estado.mes = alvo;
  await carregar(supabase, raiz, alvo);
}

// a previsão: sempre a mais recente (a da segunda desta semana), sem seletor; o Atualizar lê os números de novo
export async function abrirPrevisao({ supabase, raiz, irPara }) {
  estilo();
  if (!estado || estado.raiz !== raiz || estado.tipo !== 'previsao') {
    montarAba(raiz, 'previsao', irPara);
    raiz.querySelector('#feAtualizar').addEventListener('click', () => carregar(supabase, raiz, null));
  }
  if (estado.dados) { document.body.classList.add('fe-imprime'); return; }
  await carregar(supabase, raiz, null);
}

async function carregar(supabase, raiz, mes) {
  const T = TIPOS[estado.tipo];
  const pedido = ++estado.pedido;
  estado.dados = null;
  document.body.classList.remove('fe-imprime');
  const $ = s => raiz.querySelector(s);
  const atualizar = $('#feAtualizar');
  const oQue = mes ? 'o fechamento de ' + rotuloDoMes(mes) : T.nome;
  if (mes) $('#feTitulo').textContent = 'Fechamento de ' + rotuloDoMes(mes);
  $('#fePdf').disabled = true; $('#feCopiar').disabled = true;
  if (atualizar) atualizar.disabled = true;
  $('#feResumo').textContent = '—';
  $('#feEstado').textContent = 'Montando ' + oQue + '…';
  $('#feFolhas').innerHTML = '';
  const args = mes ? { p_mes: mes + '-01' } : {};
  let r = await supabase.rpc(T.rpc, args);
  // o banco frio (a primeira leitura depois de um tempo parado) pode passar dos 8 s: a segunda já vem quente
  if (r.error && (r.error.code === '57014' || /statement timeout/i.test(r.error.message || '')) && pedido === estado.pedido) {
    $('#feEstado').textContent = 'O banco demorou: tentando de novo…';
    r = await supabase.rpc(T.rpc, args);
  }
  if (pedido !== estado.pedido) return;
  if (atualizar) atualizar.disabled = false;
  if (r.error || !r.data) {
    $('#feEstado').innerHTML = (r.error ? 'Não consegui montar ' + esc(T.nome) + ': ' + esc(textoDoErro(r.error)) + '.'
      : 'Sem números do Conta Azul' + (mes ? ' pra ' + esc(rotuloDoMes(mes)) : '') + '.') +
      ' <button type="button" class="btn-voltar" id="feTentar" style="margin-left:6px;">Tentar de novo</button>';
    $('#feTentar').addEventListener('click', () => carregar(supabase, raiz, mes));
    return;
  }
  const d = r.data;
  let paginas;
  try {
    paginas = await montarPaginas(d, estado.tipo);
  } catch (e) {
    if (pedido !== estado.pedido) return;
    $('#feEstado').textContent = 'Não consegui montar as páginas do PDF: ' + textoDoErro(e) + '.';
    return;
  }
  if (pedido !== estado.pedido) return;
  estado.dados = d;
  $('#feTitulo').textContent = T.titulo(d);
  $('#feResumo').textContent = d.resumo || '';
  $('#feFolhas').innerHTML = paginas;
  raizDaImpressao().innerHTML = paginas;
  document.body.classList.add('fe-imprime');
  const n = (paginas.match(/class="fe-pagina"/g) || []).length;
  $('#feEstado').textContent = 'Pronto: ' + n + (n === 1 ? ' página' : ' páginas') + ' no PDF.';
  $('#fePdf').disabled = false; $('#feCopiar').disabled = false;
}

async function copiarResumo(raiz) {
  if (!estado || !estado.dados) return;
  const txt = estado.dados.resumo || '';
  const btn = raiz.querySelector('#feCopiar'), st = raiz.querySelector('#feEstado');
  try {
    await navigator.clipboard.writeText(txt);
    btn.textContent = '✓ Copiado';
    st.textContent = 'O resumo está copiado: é só colar no grupo, junto com o PDF.';
    setTimeout(() => { btn.textContent = 'Copiar o resumo'; }, 2500);
  } catch (e) {
    // sem a área de transferência: o texto fica selecionado pra copiar à mão
    const caixa = raiz.querySelector('#feResumo'), sel = window.getSelection(), faixa = document.createRange();
    faixa.selectNodeContents(caixa); sel.removeAllRanges(); sel.addRange(faixa);
    st.textContent = 'Não consegui copiar sozinho: o resumo está selecionado, é só apertar Ctrl+C.';
  }
}
