// =====================================================================
// MACEDO & REIS — O cabeçalho mais baixo nas telas de trabalho (20/12/2026)
// Das melhorias que o Samuel pediu ("melhorias, nem q fossem visuais as vezes apenas"); o item 6 do que ficou pra
// depois do "mais alegria" (gestao/layout-alegria.md, no Projeto): "a descrição vira um '?' depois das primeiras
// visitas. Em Boletos, num monitor de 900 de altura, a grade só começa a 64% da tela."
//   - a descrição da tela (o <p> logo depois do <h1> do .page-header) aparece nos primeiros DIAS_COM_DESCRICAO dias
//     em que a pessoa abre aquela tela; a partir do seguinte, ela recolhe e o título ganha o botão "Sobre esta tela"
//     (o "i" redondo), que abre e fecha a descrição;
//   - conta dias diferentes, não aberturas: quem abre a tela dez vezes no primeiro dia segue vendo a descrição nos
//     dois dias seguintes. Fica neste navegador, por pessoa e por tela: localStorage `mr_cabecalho:<e-mail>`
//     (`{ "<tela>": { d: dias, u: "AAAA-MM-DD" } }`); sem o localStorage, a descrição fica sempre à vista;
//   - o <p> com id fica sempre à vista: é o que a tela escreve (o nome do cliente da ficha, o caso aberto da Reforma);
//   - a tela que desenha o cabeçalho depois (o 13º, as NFS-e, as Integrações, os Relatórios dos setores) também
//     recolhe: o observador espera o .page-header aparecer, por uns segundos.
// Quem chama é o auth-guard.js, antes de a tela aparecer (sem piscar). O erro aqui nunca derruba a tela.
// =====================================================================

import { paginaDe } from './recentes.js';

export const DIAS_COM_DESCRICAO = 3;      // os dias em que a descrição aparece aberta; do seguinte em diante, recolhe
export const MAX_TELAS = 200;             // as telas guardadas por pessoa (a mais antiga sai)
const ESPERA_MS = 15000;                  // quanto o observador espera o cabeçalho que a tela desenha depois
const DIA = /^\d{4}-\d{2}-\d{2}$/;
const TELA = /^[a-z0-9_-]+(?:\/[a-z0-9_-]+)?\.html$/;

export const chaveDe = email => 'mr_cabecalho:' + String(email || '').trim().toLowerCase();

// o dia de hoje no relógio do computador, 'AAAA-MM-DD'
export function diaLocal(d = new Date()) {
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

// o que está guardado, conferido item a item: o que não está no formato fica de fora
export function lerMapa(texto) {
  let v;
  try { v = JSON.parse(texto || '{}'); } catch (e) { return {}; }
  if (!v || typeof v !== 'object' || Array.isArray(v)) return {};
  const ok = {};
  for (const [tela, x] of Object.entries(v)) {
    if (!TELA.test(tela) || !x || typeof x !== 'object') continue;
    const d = Number(x.d), u = String(x.u || '');
    if (!Number.isInteger(d) || d < 1 || d > 100000 || !DIA.test(u)) continue;
    ok[tela] = { d, u };
  }
  return ok;
}

// a visita de hoje: o dia novo conta mais um; a mesma tela de novo no mesmo dia não conta. Devolve o mapa novo
// (sem mexer no de entrada) e em quantos dias diferentes a tela já foi aberta, contando hoje
export function comVisita(mapa, tela, hoje, max = MAX_TELAS) {
  const novo = { ...(mapa || {}) };
  const antes = novo[tela];
  let dias;
  if (!antes) dias = 1;
  else if (antes.u === hoje) dias = antes.d;
  else dias = antes.d + 1;
  novo[tela] = { d: dias, u: hoje };
  const telas = Object.keys(novo);
  if (telas.length > max) {
    telas.sort((a, b) => (novo[a].u < novo[b].u ? -1 : novo[a].u > novo[b].u ? 1 : 0));
    for (const t of telas.slice(0, telas.length - max)) if (t !== tela) delete novo[t];
  }
  return { mapa: novo, dias };
}

// a descrição recolhe do dia DIAS_COM_DESCRICAO + 1 em diante
export const recolhe = dias => Number(dias) > DIAS_COM_DESCRICAO;

const armazem = () => { try { return globalThis.localStorage || null; } catch (e) { return null; } };

// conta a visita de hoje e diz se a descrição desta tela recolhe; sem o localStorage (ou sem conseguir gravar), não
export function visitaDeHoje(email, tela, hoje = diaLocal(), st = armazem()) {
  if (!email || !tela || !TELA.test(tela) || !st) return { dias: 0, recolhe: false };
  try {
    const { mapa, dias } = comVisita(lerMapa(st.getItem(chaveDe(email))), tela, hoje);
    st.setItem(chaveDe(email), JSON.stringify(mapa));
    return { dias, recolhe: recolhe(dias) };
  } catch (e) { return { dias: 0, recolhe: false }; }
}

// ---------- na tela ----------
const RAIZ = new URL('../../', import.meta.url);   // a raiz do site (este arquivo mora em assets/js/)
const ICONE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M12 11v6"/><path d="M12 7.2v.1"/></svg>';
let seq = 0;

// a descrição deste cabeçalho: o <p> logo depois do <h1>, sem id e com texto
export function descricaoDo(cab) {
  const h1 = cab && cab.querySelector('h1');
  const p = h1 && h1.nextElementSibling;
  if (!p || p.tagName !== 'P' || p.id || !p.textContent.trim()) return null;
  return { h1, p };
}

// recolhe a descrição do cabeçalho e põe o "Sobre esta tela" ao lado do título; devolve o botão (ou null)
export function recolherCabecalho(cab, doc = document) {
  if (!cab || cab.querySelector('.ph-sobre')) return null;
  const d = descricaoDo(cab);
  if (!d) return null;
  const { h1, p } = d;
  seq += 1;
  p.id = 'phSobre' + seq;
  p.classList.add('ph-desc');
  p.hidden = true;
  cab.classList.add('ph-recolhido');
  const b = doc.createElement('button');
  b.type = 'button';
  b.className = 'ph-sobre';
  b.title = 'Sobre esta tela';
  b.setAttribute('aria-label', 'Sobre esta tela');
  b.setAttribute('aria-expanded', 'false');
  b.setAttribute('aria-controls', p.id);
  b.innerHTML = ICONE;
  b.addEventListener('click', () => {
    const abrir = p.hidden;
    p.hidden = !abrir;
    b.setAttribute('aria-expanded', abrir ? 'true' : 'false');
  });
  h1.insertAdjacentElement('afterend', b);
  return b;
}

// a tela de agora: conta a visita e, do dia de recolher em diante, recolhe a descrição (a que já está na tela ou a que
// a tela desenhar nos próximos segundos)
export function recolherDescricao(email, { doc = document, href = globalThis.location && globalThis.location.href, hoje } = {}) {
  const tela = paginaDe(href, RAIZ.href);
  const v = visitaDeHoje(email, tela, hoje || diaLocal());
  if (!v.recolhe) return v;
  const tentar = () => {
    const cab = doc.querySelector('.page-header');
    if (!cab) return false;
    recolherCabecalho(cab, doc);
    return true;
  };
  if (!tentar() && doc.body && typeof MutationObserver === 'function') {
    const obs = new MutationObserver(() => { if (tentar()) obs.disconnect(); });
    obs.observe(doc.body, { childList: true, subtree: true });
    setTimeout(() => obs.disconnect(), ESPERA_MS);
  }
  return v;
}
