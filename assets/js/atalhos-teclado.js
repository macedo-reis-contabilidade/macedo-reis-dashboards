// ============================================================
// MACEDO & REIS — Os atalhos do teclado (20/12/2026, o que ficou pra depois do "mais alegria", item 5)
// A tecla ? (fora de um campo, sem janela aberta) abre a lista dos atalhos: os de qualquer tela (o Ctrl+K da busca geral,
// o Esc) e os da tela aberta, que ela declara no próprio botão (o aria-keyshortcuts, com o data-atalho dizendo o que faz;
// sem ele, o aria-label, o title ou o texto do botão). Tela que ganha atalho entra sozinha na lista. A busca geral tem a
// ação "Atalhos do teclado", que abre a mesma lista (o evento mr:atalhos-teclado). Montado pelo auth-guard.js em toda
// tela com login. Só mostra: não muda nada da tela.
// ============================================================
// a janela aberta por cima (janelas.js, carregado na montagem: ele mexe no documento ao carregar)
let janelaDeCima = () => null;

export const ehMac = (nav = typeof navigator !== 'undefined' ? navigator : null) => /Mac|iPhone|iPad/.test(String((nav && (nav.platform || nav.userAgent)) || ''));
const NOMES = { ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓', Escape: 'Esc', Enter: 'Enter', Control: 'Ctrl', Meta: '⌘', Shift: 'Shift', Alt: 'Alt', ' ': 'Espaço', Space: 'Espaço' };
// uma combinação do aria-keyshortcuts ("Control+K") nas teclas que a tela mostra (["Ctrl", "K"])
export const teclasDe = combo => String(combo || '').split('+').filter(Boolean).map(t => NOMES[t] || (t.length === 1 ? t.toUpperCase() : t));
// o aria-keyshortcuts pode ter alternativas ("Control+K Meta+K"): no Mac, a com o ⌘; nos outros, a sem ele
export function comboDaPlataforma(valor, mac = false) {
  const alts = String(valor || '').trim().split(/\s+/).filter(Boolean);
  if (!alts.length) return '';
  const comMeta = alts.find(a => /(^|\+)Meta(\+|$)/.test(a)), semMeta = alts.find(a => !/(^|\+)Meta(\+|$)/.test(a));
  return (mac ? comMeta || semMeta : semMeta || comMeta) || alts[0];
}
// o que a tecla faz: o data-atalho; sem ele, o nome do botão, sem o "(tecla X)" do título
export function oQueFaz({ atalho = '', rotulo = '', titulo = '', texto = '', placeholder = '' } = {}) {
  const limpo = s => String(s || '').replace(/\s*\((?:tecla|seta)[^)]*\)\s*$/i, '').replace(/\s+/g, ' ').trim();
  return limpo(atalho) || limpo(rotulo) || limpo(titulo) || limpo(texto) || limpo(placeholder);
}
export const GERAIS = mac => [
  { teclas: [mac ? '⌘' : 'Ctrl', 'K'], o: 'Buscar uma tela, uma empresa ou uma tarefa, e anotar uma tarefa sem sair da tela' },
  { teclas: ['Esc'], o: 'Fechar a janela aberta' },
  { teclas: ['?'], o: 'Esta lista' },
];
// os grupos da lista: os de qualquer tela e os desta tela ([{ combo, o }], na ordem da página, sem repetir a tecla)
export function gruposDeAtalhos(daTela = [], mac = false) {
  const vistos = new Set(), tela = [];
  (daTela || []).forEach(a => {
    const combo = comboDaPlataforma(a && a.combo, mac);
    if (!combo || vistos.has(combo) || !a.o) return;
    vistos.add(combo); tela.push({ teclas: teclasDe(combo), o: a.o });
  });
  return [{ titulo: 'Em qualquer tela', itens: GERAIS(mac) }, ...(tela.length ? [{ titulo: 'Nesta tela', itens: tela }] : [])];
}
// a tecla ? fora de um campo (no teclado brasileiro, o ? também é Shift + a tecla da barra)
const ehCampo = el => !!(el && el.closest && el.closest('input, textarea, select, [contenteditable=""], [contenteditable="true"]'));
export function ehTeclaDaLista(e, ativo = typeof document !== 'undefined' ? document.activeElement : null) {
  if (!e || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.isComposing || e.repeat) return false;
  if (e.key !== '?') return false;
  return !ehCampo(e.target && typeof e.target.closest === 'function' ? e.target : null) && !ehCampo(ativo);
}

const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// os atalhos que a tela aberta declara (fora a busca geral, que está entre os de qualquer tela)
function lerDaTela() {
  return [...document.querySelectorAll('[aria-keyshortcuts]')].filter(el => !el.closest('.tk-ov') && !el.classList.contains('tb-busca')).map(el => ({
    combo: el.getAttribute('aria-keyshortcuts'),
    o: oQueFaz({ atalho: el.dataset.atalho, rotulo: el.getAttribute('aria-label'), titulo: el.getAttribute('title'), texto: el.tagName === 'INPUT' ? '' : el.textContent, placeholder: el.getAttribute('placeholder') })
  }));
}

let ui = null, voltar = null;
function montarUi() {
  const ov = document.createElement('div');
  ov.className = 'tk-ov'; ov.hidden = true;
  ov.innerHTML = '<div class="tk-caixa" role="dialog" aria-modal="true" aria-labelledby="tkTitulo">'
    + '<div class="tk-topo"><h2 id="tkTitulo">Atalhos do teclado</h2><button type="button" class="tk-fechar" data-janela-fechar aria-label="Fechar">Esc</button></div>'
    + '<div class="tk-corpo"></div></div>';
  document.body.appendChild(ov);
  ov.addEventListener('click', e => { if (e.target === ov || e.target.closest('.tk-fechar')) fechar(); });
  ov.addEventListener('keydown', e => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); fechar(); }
    else if (e.key === 'Tab') { e.preventDefault(); ov.querySelector('.tk-fechar').focus(); }   // um botão só: o foco fica nele
  });
  return { ov, corpo: ov.querySelector('.tk-corpo'), fecharBtn: ov.querySelector('.tk-fechar') };
}
export function abrirAtalhos() {
  if (!ui) ui = montarUi();
  const grupos = gruposDeAtalhos(lerDaTela(), ehMac());
  ui.corpo.innerHTML = grupos.map(g => '<h3 class="tk-gt">' + esc(g.titulo) + '</h3><dl class="tk-lista">'
    + g.itens.map(i => '<div class="tk-item"><dt>' + i.teclas.map(t => '<kbd>' + esc(t) + '</kbd>').join('<span class="tk-mais" aria-hidden="true">+</span>') + '</dt><dd>' + esc(i.o) + '</dd></div>').join('')
    + '</dl>').join('');
  voltar = document.activeElement;
  ui.ov.hidden = false;
  ui.fecharBtn.focus({ preventScroll: true });
}
function fechar() {
  if (!ui || ui.ov.hidden) return;
  ui.ov.hidden = true;
  try { if (voltar && voltar.isConnected && voltar.focus) voltar.focus({ preventScroll: true }); } catch (e) { /* o foco fica onde está */ }
  voltar = null;
}
let montado = false;
export function montarAtalhosDoTeclado() {
  if (montado || typeof document === 'undefined') return;
  montado = true;
  import('./janelas.js').then(m => { janelaDeCima = m.janelaDeCima; }).catch(() => {});
  document.addEventListener('keydown', e => {
    if (!ehTeclaDaLista(e)) return;
    if (ui && !ui.ov.hidden) return;
    if (document.documentElement.classList.contains('as-painel-aberto')) return;
    try { if (janelaDeCima()) return; } catch (err) { /* sem a conta das janelas, segue */ }
    e.preventDefault();
    abrirAtalhos();
  });
  window.addEventListener('mr:atalhos-teclado', () => abrirAtalhos());
}
