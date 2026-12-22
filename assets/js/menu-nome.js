// ============================================================
// MACEDO & REIS — o menu do nome, no alto de toda tela com login (22/12/2026, o "deixar mais limpo" do Samuel, depois da
// Agenda nova: "sempre buscando harmonia")
// O nome de quem entrou abre um menu com o que era botão solto na barra (ou no canto da tela) e quase não se usa: o tema
// (claro ou escuro), a troca da senha, os atalhos do teclado, a Ajuda, o "Rever o tour desta tela" (só nas telas que têm
// um), o Instalar como aplicativo (só quando o navegador oferece) e o Sair. A barra fica com a marca, os atalhos (Onvio,
// Drive…), o Buscar e o nome, e o canto da tela, com o balão do assistente.
// Quem monta é o auth-guard.js, antes de a tela aparecer. O tema-btn (theme.js), o Sair (#btnLogout, de cada página) e a
// "?" do tour (tour.js) seguem na página, escondidos pelo style.css só com as classes que este arquivo põe (tb-com-menu na
// barra, com-menu-nome no html): sem ele, ou com ele falhando, tudo fica como era. O Sair do menu clica no da página, que
// já encerra só neste navegador.
// Testes: tests/menu-nome.test.mjs e tests/harness/menu-nome.py.
// ============================================================

import { estadoAgora, pedirInstalacao } from './aplicativo.js';

/** Os itens do menu, na ordem. app: o estado do aplicativo ('pedido' = o navegador oferece instalar agora); temTour: a tela tem um tour. */
export function itensDoMenu({ app = 'outro', temSair = true, temTour = false } = {}) {
  const itens = [
    { id: 'senha', nome: 'Trocar minha senha' },
    { id: 'teclado', nome: 'Atalhos do teclado', tecla: '?' },
    { id: 'ajuda', nome: 'Ajuda e novidades' }
  ];
  if (temTour) itens.push({ id: 'tour', nome: 'Rever o tour desta tela' });
  if (app === 'pedido') itens.push({ id: 'aplicativo', nome: 'Instalar como aplicativo' });
  if (temSair) itens.push({ id: 'sair', nome: 'Sair', separado: true });
  return itens;
}

/** Pra onde o foco vai com a tecla: o próximo, o de antes, o primeiro ou o último (dá a volta). -1 = a tecla não é do menu. */
export function proximoFoco(tecla, atual, total) {
  if (!total) return -1;
  if (tecla === 'ArrowDown') return (atual + 1 + total) % total;
  if (tecla === 'ArrowUp') return (atual <= 0 ? total : atual) - 1;
  if (tecla === 'Home') return 0;
  if (tecla === 'End') return total - 1;
  return -1;
}

const SETA = '<svg class="uc-seta" viewBox="0 0 12 12" width="12" height="12" aria-hidden="true"><path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const temaAgora = () => document.documentElement.getAttribute('data-theme') === 'light' ? 'claro' : 'escuro';
const criar = (tag, classe, texto) => { const e = document.createElement(tag); if (classe) e.className = classe; if (texto != null) e.textContent = texto; return e; };

let menu = null, chip = null, acoesDe = {};

/** Põe o menu no nome do alto da tela. trocarSenha: o que o item da senha faz. Devolve false quando a tela não tem o nome. */
export function montarMenuDoNome({ email = '', trocarSenha = null } = {}) {
  const barra = document.querySelector('.topbar');
  const acoes = barra && barra.querySelector('.topbar-actions');
  const c = acoes && acoes.querySelector('.user-chip');
  if (!c) return false;
  if (c.getAttribute('aria-haspopup') === 'menu') return true;
  chip = c;
  acoesDe = { trocarSenha, email };
  chip.setAttribute('role', 'button');
  chip.tabIndex = 0;
  chip.title = 'Tema, senha, Ajuda e Sair';
  chip.setAttribute('aria-haspopup', 'menu');
  chip.setAttribute('aria-expanded', 'false');
  chip.setAttribute('aria-controls', 'tbMenu');
  chip.insertAdjacentHTML('beforeend', SETA);
  chip.addEventListener('click', () => aberto() ? fechar(true) : abrir());
  chip.addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown') { e.preventDefault(); if (!aberto()) abrir(); }
    else if (e.key === 'Escape' && aberto()) { e.preventDefault(); e.stopPropagation(); fechar(true); }
  });
  menu = criar('div', 'tb-menu');
  menu.id = 'tbMenu';
  menu.setAttribute('role', 'menu');
  menu.setAttribute('aria-label', 'O seu menu');
  menu.hidden = true;
  menu.addEventListener('keydown', teclas);
  menu.addEventListener('click', e => { const b = e.target.closest('[data-m]'); if (b) escolher(b.dataset.m); });
  menu.addEventListener('focusout', e => { if (aberto() && e.relatedTarget && !menu.contains(e.relatedTarget) && !chip.contains(e.relatedTarget)) fechar(false); });
  acoes.appendChild(menu);
  document.addEventListener('pointerdown', e => { if (aberto() && !menu.contains(e.target) && !chip.contains(e.target)) fechar(false); }, true);
  window.addEventListener('pagehide', () => fechar(false));   // o voltar do navegador não traz o menu aberto
  barra.classList.add('tb-com-menu');
  document.documentElement.classList.add('com-menu-nome');
  return true;
}

const aberto = () => !!menu && !menu.hidden;
const focaveis = () => [...menu.querySelectorAll('[data-m]')];
const temTour = () => { try { return !!(window.MRTour && window.MRTour.temTour && window.MRTour.temTour()); } catch (e) { return false; } };

function desenhar() {
  const nome = (document.getElementById('userName') || {}).textContent || '';
  const quem = criar('div', 'tb-menu-quem');
  quem.append(criar('b', null, /carregando/i.test(nome) || !nome.trim() ? 'Você' : nome.trim()));
  if (acoesDe.email) quem.append(criar('span', null, acoesDe.email));
  const tema = criar('div', 'tb-menu-tema');
  tema.setAttribute('role', 'group');
  tema.setAttribute('aria-label', 'Tema');
  for (const t of ['claro', 'escuro']) {
    const b = criar('button', null, t === 'claro' ? 'Claro' : 'Escuro');
    b.type = 'button'; b.dataset.m = 'tema-' + t; b.tabIndex = -1;
    b.setAttribute('role', 'menuitemradio');
    b.setAttribute('aria-checked', String(temaAgora() === t));
    tema.append(b);
  }
  menu.replaceChildren(quem, tema);
  for (const i of itensDoMenu({ app: estadoAgora(), temSair: !!document.getElementById('btnLogout'), temTour: temTour() })) {
    if (i.separado) { const hr = criar('div', 'tb-menu-linha'); hr.setAttribute('role', 'separator'); menu.append(hr); }
    const b = criar('button', 'tb-menu-item', i.nome);
    b.type = 'button'; b.dataset.m = i.id; b.tabIndex = -1;
    b.setAttribute('role', 'menuitem');
    if (i.tecla) b.append(criar('kbd', null, i.tecla));
    menu.append(b);
  }
}

function abrir() {
  desenhar();
  menu.hidden = false;
  chip.setAttribute('aria-expanded', 'true');
  const marcado = menu.querySelector('[aria-checked="true"]') || focaveis()[0];
  if (marcado) marcado.focus({ preventScroll: true });
}
function fechar(comFoco) {
  if (!aberto()) return;
  menu.hidden = true;
  chip.setAttribute('aria-expanded', 'false');
  if (comFoco) chip.focus({ preventScroll: true });
}

function teclas(e) {
  if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); fechar(true); return; }
  if (e.key === 'Tab') { fechar(true); return; }   // o Tab segue do nome pra frente, como no resto da barra
  if (e.key === '?') { fechar(true); return; }     // a tecla da lista dos atalhos do teclado segue valendo
  if (!e.ctrlKey && !e.metaKey && !e.altKey) e.stopPropagation();   // as teclas da tela (as da Agenda) esperam o menu fechar
  const lista = focaveis(), atual = lista.indexOf(document.activeElement);
  // o claro e o escuro ficam lado a lado: as setas pros lados andam entre eles
  if ((e.key === 'ArrowRight' || e.key === 'ArrowLeft') && /^tema-/.test((lista[atual] || { dataset: {} }).dataset.m || '')) {
    e.preventDefault(); lista[atual === 0 ? 1 : 0].focus(); return;
  }
  const i = proximoFoco(e.key, atual, lista.length);
  if (i < 0) return;
  e.preventDefault();
  lista[i].focus();
}

async function escolher(id) {
  if (id === 'tema-claro' || id === 'tema-escuro') {
    if (id !== 'tema-' + temaAgora()) { try { (await import('./theme.js')).alternarTema(); } catch (e) { return; } }   // o theme.js já veio com o auth-guard
    menu.querySelectorAll('[role="menuitemradio"]').forEach(b => b.setAttribute('aria-checked', String(b.dataset.m === 'tema-' + temaAgora())));
    return;   // o menu fica aberto: a pessoa vê a tela mudar
  }
  fechar(id !== 'sair');
  if (id === 'senha') { if (acoesDe.trocarSenha) acoesDe.trocarSenha(); return; }
  if (id === 'ajuda') { window.location.href = new URL('../../ajuda.html', import.meta.url).href; return; }
  if (id === 'tour') { window.MRTour.rever(); return; }
  if (id === 'teclado') { window.dispatchEvent(new CustomEvent('mr:atalhos-teclado')); return; }
  if (id === 'aplicativo') { await pedirInstalacao(); return; }
  if (id === 'sair') { const b = document.getElementById('btnLogout'); if (b) b.click(); }
}
