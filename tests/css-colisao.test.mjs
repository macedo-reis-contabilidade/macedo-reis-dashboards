// A classe do style.css com o nome de uma que a tela já usa (20/12/2026). O style.css vale em toda tela: a regra global
// nova pega o elemento da tela que já tinha uma classe com esse nome. Foi o que aconteceu no mesmo dia com o .vazio das
// listas vazias (a célula vazia da Carteira de clientes, "ed vazio", virou uma caixa tracejada) e com o .rec-item das
// fixadas do Painel (as linhas da janela das recorrentes da Análise fiscal ganharam borda de pílula).
// O teste lê as classes do style.css e as que cada tela define no CSS dela (o <style> da página e o CSS que os módulos
// injetam), e compara com a lista das que já se cruzam de propósito (CONHECIDAS: o ajuste da tela numa peça da casa,
// como a .fa-modal ou o .card-status). Classe nova no cruzamento falha: se a tela usa o nome pra outra coisa, dê outro
// nome à classe do style.css; se é um ajuste de propósito, ponha o nome em CONHECIDAS.
// Rodar com: node tests/css-colisao.test.mjs
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const RAIZ = new URL('../', import.meta.url).pathname;
const semComentario = t => t.replace(/\/\*[\s\S]*?\*\//g, '');
// só os seletores: o que está dentro das chaves sai (uma camada de cada vez, pro @media)
function seletores(css) {
  let t = semComentario(css), antes;
  do { antes = t; t = t.replace(/\{[^{}]*\}/g, '{}'); } while (t !== antes);
  return t;
}
const classes = css => new Set([...seletores(css).matchAll(/\.([a-zA-Z][\w-]*)/g)].map(m => m[1]));
// as do style.css que valem sozinhas, em qualquer lugar da tela: a classe que abre o seletor (".vazio {", ".rec-item:hover",
// ":root[data-theme=light] .x"); a que só vale dentro de outra (".as-resposta .fonte", ".as-pal.on") não pega a tela
function soltas(css) {
  const out = new Set();
  for (const bloco of seletores(css).split('{}')) {
    for (let sel of bloco.split(',')) {
      sel = sel.replace(/@[^{]*$/, '').trim();
      // o tema e a raiz na frente não contam como "dentro de outra"
      sel = sel.replace(/^(?:(?::root|html|body)(?:\[[^\]]*\]|\.[\w-]+|:not\([^)]*\))*\s+)+/, '');
      const m = /^\.([a-zA-Z][\w-]*)/.exec(sel);
      if (m) out.add(m[1]);
    }
  }
  return out;
}

const GLOBAIS = soltas(readFileSync(join(RAIZ, 'assets/css/style.css'), 'utf8'));

// as que se cruzam de propósito em 20/12/2026, conferidas uma a uma: a tela ajusta a peça da casa (a janela, o campo,
// o card, a barra) ou usa a mesma (o .fd-filtro das Notícias, na SEDIF/DeSTDA; a .tf-atalho, a pílula dos atalhos da
// tarefa, em branco no cartão azul da Agenda, desde 21/12/2026)
export const CONHECIDAS = new Set(['app-shell', 'breadcrumb', 'btn', 'btn-ghost', 'btn-primary', 'btn-sm', 'content', 'dashboard-card',
  'dashboard-card-footer', 'dashboard-card-icon', 'dashboard-grid', 'empty-state', 'eyebrow', 'fa-modal', 'fa-modal-body', 'fd-filtro',
  'field-help', 'input', 'input-search', 'janela-pe', 'janela-topo', 'mrt-help', 'mrt-menu', 'page-header', 'pessoa-chip', 'ph-sobre',
  'select', 'setor-chip', 'table', 'table-sub', 'table-wrap', 'textarea', 'tf-atalho', 'toolbar', 'toolbar-filters', 'topbar']);

function arquivos(dir, fora = new Set(['.harness', 'tests', 'node_modules', 'supabase', '.git', 'ponte', 'docs', 'scripts'])) {
  const out = [];
  for (const n of readdirSync(dir)) {
    if (fora.has(n)) continue;
    const p = join(dir, n), st = statSync(p);
    if (st.isDirectory()) out.push(...arquivos(p, fora));
    else if (/\.(html|js)$/.test(n)) out.push(p);
  }
  return out;
}

const cruzam = new Map();
for (const p of arquivos(RAIZ)) {
  if (p.endsWith('assets/css/style.css')) continue;
  const t = readFileSync(p, 'utf8');
  const blocos = [...t.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map(m => m[1]);
  // o CSS que o módulo injeta: o texto entre crases com "seletor {"
  if (p.endsWith('.js')) blocos.push(...[...t.matchAll(/`([^`]*)`/g)].map(m => m[1]).filter(b => /\.[a-zA-Z][\w-]*\s*\{[^}]*:/.test(b)));
  for (const b of blocos) for (const c of classes(b)) if (GLOBAIS.has(c)) {
    if (!cruzam.has(c)) cruzam.set(c, new Set());
    cruzam.get(c).add(relative(RAIZ, p));
  }
}

let falhas = 0;
const chk = (nome, cond, extra) => { if (!cond) falhas++; console.log((cond ? '  ✓ ' : '  ✗ ') + nome + (!cond && extra !== undefined ? ' → ' + extra : '')); };
console.log('as classes do style.css que as telas também definem');
chk('o style.css tem classes (a leitura funciona)', GLOBAIS.size > 200, GLOBAIS.size);
chk('a .vazio-caixa e a .rec-pilula são do style.css', GLOBAIS.has('vazio-caixa') && GLOBAIS.has('rec-pilula'));
chk('a Carteira e a Análise fiscal seguem com as delas (o teste enxerga o CSS das telas)', [...cruzam.keys()].length > 10);
const novas = [...cruzam.keys()].filter(c => !CONHECIDAS.has(c)).sort();
chk('nenhuma classe nova do style.css com o nome de uma da tela', !novas.length,
  novas.map(c => '.' + c + ' (' + [...cruzam.get(c)].join(', ') + ')').join('; ')
  + ' — se a tela usa o nome pra outra coisa, dê outro nome à classe do style.css; se é ajuste de propósito, ponha em CONHECIDAS');
// o caso que deu origem ao teste: o .vazio e o .rec-item não voltam pro style.css
chk('nem .vazio nem .rec-item no style.css (a Carteira e a Análise fiscal usam)', !GLOBAIS.has('vazio') && !GLOBAIS.has('rec-item'));

console.log(falhas ? `\n${falhas} FALHA(S)` : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
