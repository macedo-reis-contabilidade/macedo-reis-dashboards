// ============================================================
// MACEDO & REIS - Auto-crescimento de textareas (todo o sistema)
// Carregado pelo auth-guard: em vez de barra de rolagem interna, o campo
// acompanha o texto — ao abrir a página, ao digitar e quando uma ficha
// preenche o valor por código. O min-height do CSS (ou o rows) é o piso.
// Opt-out pontual: <textarea data-no-autogrow>.
// ============================================================

const MARCADOS = new WeakSet();
// a última medida de cada campo (o texto, a largura, a letra e a altura que ficou): sem mudança, não mede de novo
const MEDIDAS = new WeakMap();

function ajustar(ta, forcar = false) {
  if (!(ta instanceof HTMLTextAreaElement) || ta.dataset.noAutogrow !== undefined) return;
  if (!ta.isConnected || ta.offsetParent === null) return; // invisível: mede quando aparecer
  if (!MARCADOS.has(ta)) { MARCADOS.add(ta); ta.style.overflowY = 'hidden'; ta.dataset.autogrow = '1'; }
  const sinal = [ta.value, ta.clientWidth, ta.rows, ta.className, getComputedStyle(ta).font].join('\u0000');
  const antes = MEDIDAS.get(ta);
  if (!forcar && antes && antes.sinal === sinal && antes.altura === ta.style.height) return;
  // A altura 'auto', por um instante, encolhe o campo, e quem rola em volta dele (o meio de uma janela, a página) perdia o
  // lugar: lendo um texto comprido, a janela pulava (pro começo ou pro fim) a cada mudança na tela — a carinha do assistente
  // piscando, os olhos dela seguindo o mouse (07/12/2026, a Thalia, nas Reuniões e nas Consultorias). Guarda onde cada um
  // estava e devolve; e o campo sem mudança nem é medido de novo.
  const rolando = [];
  for (let e = ta.parentElement; e; e = e.parentElement) if (e.scrollTop) rolando.push([e, e.scrollTop]);
  ta.style.height = 'auto';
  ta.style.height = (ta.scrollHeight + 2) + 'px';
  for (const [e, y] of rolando) if (e.scrollTop !== y) e.scrollTop = y;
  MEDIDAS.set(ta, { sinal, altura: ta.style.height });
}

// forcar: mede de novo mesmo sem mudança no texto (a página carregou, as letras chegaram, a janela mudou de tamanho)
function ajustarTodos(forcar = false) {
  document.querySelectorAll('textarea').forEach(ta => ajustar(ta, forcar === true));
}

// digitação
document.addEventListener('input', e => { if (e.target instanceof HTMLTextAreaElement) ajustar(e.target); });

// valor preenchido por código (ficha que abre com dados) não dispara 'input'
const desc = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value');
if (desc && desc.set) {
  Object.defineProperty(HTMLTextAreaElement.prototype, 'value', {
    get() { return desc.get.call(this); },
    set(v) { desc.set.call(this, v); const ta = this; requestAnimationFrame(() => ajustar(ta)); },
    configurable: true
  });
}

// textareas novos ou que ficaram visíveis (modais, overlays, abas) — ignora as
// mutações que o próprio ajuste provoca nos textareas, senão vira laço
let agendado = false;
const mo = new MutationObserver(muts => {
  if (agendado) return;
  for (const m of muts) {
    if (m.target instanceof HTMLTextAreaElement) continue;
    if (m.type === 'childList' ? m.addedNodes.length > 0 : true) { agendado = true; break; }
  }
  if (agendado) requestAnimationFrame(() => { agendado = false; ajustarTodos(); });
});
mo.observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style', 'hidden', 'open'] });

const medirTudo = () => ajustarTodos(true);
document.addEventListener('DOMContentLoaded', medirTudo);
window.addEventListener('load', medirTudo);
window.addEventListener('resize', medirTudo);
if (document.fonts && document.fonts.ready) document.fonts.ready.then(medirTudo).catch(() => {});
