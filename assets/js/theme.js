// ============================================================
// MACEDO & REIS - Tema claro / escuro
// Escolha por navegador (localStorage 'mr_tema'); padrão: escuro.
// Importado pelo auth-guard, então roda em todas as telas antes de
// a página aparecer (sem piscar) e injeta o interruptor no topo.
// ============================================================
const CHAVE = 'mr_tema';
const root = document.documentElement;
// a cor da barra de título do sistema instalado como aplicativo (20/12/2026, assets/js/aplicativo.js): a da barra do
// alto de cada tema (o --topbar-bg do style.css sobre o fundo), pela meta theme-color, que acompanha a troca do tema
export const COR_DO_TITULO = Object.freeze({ escuro: '#0B111E', claro: '#FFFFFF' });

function temaAtual(){
  try { return localStorage.getItem(CHAVE) === 'claro' ? 'claro' : 'escuro'; } catch { return 'escuro'; }
}
function corDoTitulo(tema){
  try {
    let m = document.querySelector('meta[name="theme-color"]');
    if (!m) { m = document.createElement('meta'); m.name = 'theme-color'; document.head.appendChild(m); }
    m.content = COR_DO_TITULO[tema === 'claro' ? 'claro' : 'escuro'];
  } catch { /* sem a cor da barra */ }
}
// o sistema como aplicativo (20/12/2026): o link do manifesto (manifest.webmanifest, na raiz do site) em toda tela com
// login e no login — as telas públicas não carregam este arquivo — e o pedido de instalar que o Chrome e o Edge oferecem,
// guardado (window.__mrInstalar) pro botão Instalar do chat e da busca geral (aplicativo.js)
function prepararAplicativo(){
  try {
    if (!document.querySelector('link[rel="manifest"]')) {
      const l = document.createElement('link');
      l.rel = 'manifest';
      l.href = new URL('../../manifest.webmanifest', import.meta.url).href;
      document.head.appendChild(l);
    }
    window.addEventListener('beforeinstallprompt', ev => {
      ev.preventDefault();
      window.__mrInstalar = ev;
      window.dispatchEvent(new CustomEvent('mr:app-instalavel'));
    });
    window.addEventListener('appinstalled', () => {
      window.__mrInstalar = null;
      window.dispatchEvent(new CustomEvent('mr:app-instalado'));
    });
  } catch { /* sem o aplicativo: o sistema segue no navegador */ }
}
prepararAplicativo();
function aplicar(tema){
  if (tema === 'claro') root.setAttribute('data-theme', 'light'); else root.removeAttribute('data-theme');
  root.style.colorScheme = tema === 'claro' ? 'light' : 'dark';
  corDoTitulo(tema);
  document.querySelectorAll('.tema-btn').forEach(b => {
    b.textContent = tema === 'claro' ? '🌙' : '☀️';
    b.title = tema === 'claro' ? 'Mudar para o tema escuro' : 'Mudar para o tema claro';
    b.setAttribute('aria-label', b.title);
  });
}
export function alternarTema(){
  const novo = temaAtual() === 'claro' ? 'escuro' : 'claro';
  try { localStorage.setItem(CHAVE, novo); } catch {}
  aplicar(novo);
}

aplicar(temaAtual());

function injetar(){
  const acoes = document.querySelector('.topbar-actions');
  if (!acoes || acoes.querySelector('.tema-btn')) return;
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'tema-btn';
  b.addEventListener('click', alternarTema);
  acoes.prepend(b);
  aplicar(temaAtual());
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', injetar); else injetar();
