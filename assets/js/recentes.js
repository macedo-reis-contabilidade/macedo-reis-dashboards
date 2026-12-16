// =====================================================================
// MACEDO & REIS — As telas abertas por último, como atalho (15/12/2026)
// O pedido do Samuel, na tela Setores: "e se em todos os módulos aparecesse aí mesmo os 3 módulos de dentro com mais
// recente acesso? criando de certa forma um pequeno atalho, lembre, reduzir número de cliques mas mantendo a harmonia
// nos layouts, dê uma revisada geral nisso e faça melhorias nesse sentido".
//   - toda tela com login guarda que foi aberta (o auth-guard.js chama registrarAqui), neste navegador e por pessoa:
//     localStorage `mr_recentes:<e-mail>`, só a tela e a hora; a ficha da empresa guarda também o id e o nome dela
//     (registrarFicha, chamado pela ficha quando a empresa carrega);
//   - o card de um painel com o <nav class="dc-recentes"> (o card .dashboard-card[data-painel]: os setores, em
//     Setores) mostra as 3 telas de dentro abertas por último e, pra completar, as do painel na ordem dele: todo card
//     fica com as mesmas 3 linhas;
//   - a faixa [data-recentes] (o "Recentes" do Painel central) mostra as telas e as fichas abertas por último, sem
//     completar: só aparece com o que já foi aberto.
// As telas de cada painel vêm de assets/js/modulos.js. Tudo que vem de fora (o nome da empresa) entra como texto.
// =====================================================================

import { telasDe } from './modulos.js';

export const MAX_VISITAS = 60;
export const FICHA = 'clientes/editar.html';
const NAO_GUARDA = new Set(['login.html', FICHA]);   // a ficha guarda pela própria tela, com a empresa
const PAGINA = /^[a-z0-9_-]+(?:\/[a-z0-9_-]+)?\.html$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const chaveDe = email => 'mr_recentes:' + String(email || '').trim().toLowerCase();

// a tela a partir da raiz do site ('dp-folha.html', 'clientes/editar.html'); fora do site, null
export function paginaDe(href, raiz) {
  try {
    const u = new URL(href), r = new URL(raiz);
    if (u.origin !== r.origin || !u.pathname.startsWith(r.pathname)) return null;
    let c = decodeURIComponent(u.pathname.slice(r.pathname.length));
    if (!c || c.endsWith('/')) c += 'index.html';
    return PAGINA.test(c) ? c : null;
  } catch (e) { return null; }
}

// o que está guardado, conferido item a item: o que não está no formato fica de fora
export function lerLista(texto) {
  let v;
  try { v = JSON.parse(texto || '[]'); } catch (e) { return []; }
  if (!Array.isArray(v)) return [];
  const saida = [];
  for (const r of v) {
    if (!r || typeof r !== 'object' || typeof r.p !== 'string' || !PAGINA.test(r.p) || !Number.isFinite(r.em)) continue;
    if (r.id != null && !(typeof r.id === 'string' && UUID.test(r.id))) continue;
    const item = { p: r.p, em: r.em };
    if (r.id) { item.id = r.id; if (typeof r.nome === 'string' && r.nome.trim()) item.nome = r.nome.trim().slice(0, 120); }
    saida.push(item);
    if (saida.length >= MAX_VISITAS) break;
  }
  return saida;
}

// a visita nova em cima; a mesma tela (e a mesma ficha) sai de onde estava
export function comVisita(lista, visita, max = MAX_VISITAS) {
  const mesma = r => r.p === visita.p && (r.id || null) === (visita.id || null);
  return [visita, ...lista.filter(r => !mesma(r))].slice(0, max);
}

const armazem = () => { try { return globalThis.localStorage || null; } catch (e) { return null; } };
export function lerRecentes(email, st = armazem()) {
  if (!email || !st) return [];
  try { return lerLista(st.getItem(chaveDe(email))); } catch (e) { return []; }
}
export function registrar(email, visita, st = armazem()) {
  if (!email || !st || !visita || !PAGINA.test(String(visita.p || ''))) return false;
  try { st.setItem(chaveDe(email), JSON.stringify(comVisita(lerRecentes(email, st), { ...visita, em: visita.em || Date.now() }))); return true; }
  catch (e) { return false; }
}

// as n linhas do card: as telas de dentro abertas por último (a mais recente primeiro) e, pra completar, as do painel
// na ordem dele. `quando` só nas abertas (null nas que completam).
export function escolher(lista, telas, n = 3) {
  const porHref = new Map(telas.map(t => [t.href, t]));
  const saida = [], usadas = new Set();
  for (const r of lista) {
    if (saida.length >= n) break;
    if (r.id) continue;   // a ficha de uma empresa não é tela de painel
    const t = porHref.get(r.p);
    if (!t || usadas.has(t.href)) continue;
    usadas.add(t.href);
    saida.push({ ...t, quando: r.em });
  }
  for (const t of telas) {
    if (saida.length >= n) break;
    if (!usadas.has(t.href)) { usadas.add(t.href); saida.push({ ...t, quando: null }); }
  }
  return saida;
}

// a faixa: as telas abertas por último, de dentro dos painéis dados, e (com fichas) as fichas das empresas, sem completar
export function recentesDaFaixa(lista, paineis, { fichas = false, n = 4 } = {}) {
  const telas = new Map();
  for (const pn of paineis) for (const t of telasDe(pn)) if (!telas.has(t.href)) telas.set(t.href, t);
  const saida = [];
  for (const r of lista) {
    if (saida.length >= n) break;
    if (r.id) {
      if (fichas && r.p === FICHA && r.nome) saida.push({ href: FICHA + '?id=' + r.id, nome: r.nome, onde: 'Ficha', quando: r.em, ficha: true });
      continue;
    }
    const t = telas.get(r.p);
    if (t) saida.push({ ...t, quando: r.em });
  }
  return saida;
}

// "hoje, às 14h32" / "ontem, às 9h05" / "em 12/12, às 16h40", na hora deste computador
export function textoDoQuando(em, agora = Date.now()) {
  const d = new Date(em), h = new Date(agora);
  if (!Number.isFinite(d.getTime()) || !Number.isFinite(h.getTime())) return '';
  const dia = x => x.getFullYear() + '-' + x.getMonth() + '-' + x.getDate();
  const ontem = new Date(h.getFullYear(), h.getMonth(), h.getDate() - 1);
  const hora = d.getHours() + 'h' + String(d.getMinutes()).padStart(2, '0');
  if (dia(d) === dia(h)) return 'hoje, às ' + hora;
  if (dia(d) === dia(ontem)) return 'ontem, às ' + hora;
  return 'em ' + String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0') + ', às ' + hora;
}

// ---------- na tela ----------
const RAIZ = new URL('../../', import.meta.url);   // a raiz do site (este arquivo mora em assets/js/)

export function registrarAqui(email, href = globalThis.location && globalThis.location.href) {
  const p = paginaDe(href, RAIZ.href);
  if (!p || NAO_GUARDA.has(p)) return false;
  return registrar(email, { p, em: Date.now() });
}

export function registrarFicha(email, id, nome) {
  if (!UUID.test(String(id || '')) || !String(nome || '').trim()) return false;
  return registrar(email, { p: FICHA, id: String(id), nome: String(nome).trim().slice(0, 120), em: Date.now() });
}

function elemento(doc, tag, classe, texto) {
  const e = doc.createElement(tag);
  if (classe) e.className = classe;
  if (texto != null) e.textContent = texto;
  return e;
}

function linhaDoCard(doc, item, painel) {
  const a = elemento(doc, 'a', 'dc-rec');
  a.href = new URL(item.href, RAIZ).href;
  if (item.quando) a.title = 'Aberta por último ' + textoDoQuando(item.quando);
  a.append(elemento(doc, 'span', 'dc-rec-nome', item.nome));
  // a tela de um painel de dentro diz de qual (os Boletos, do Financeiro, no card da Administração)
  if (item.painel !== painel) a.append(elemento(doc, 'span', 'dc-rec-onde', item.onde));
  return a;
}

function chipDaFaixa(doc, item) {
  const a = elemento(doc, 'a', 'rec-chip');
  a.href = new URL(item.href, RAIZ).href;
  a.title = (item.ficha ? 'Ficha aberta por último ' : 'Aberta por último ') + textoDoQuando(item.quando);
  a.append(elemento(doc, 'span', 'rec-chip-n', item.nome), elemento(doc, 'span', 'rec-chip-o', item.onde));
  return a;
}

// os cards com atalhos e as faixas de recentes da tela; devolve quantos lugares montou
export function montarRecentes(email, doc = document) {
  const lista = lerRecentes(email);
  let n = 0;
  for (const nav of doc.querySelectorAll('.dashboard-card[data-painel] nav.dc-recentes')) {
    const painel = nav.closest('.dashboard-card').getAttribute('data-painel');
    const itens = escolher(lista, telasDe(painel), 3);
    nav.replaceChildren(...itens.map(i => linhaDoCard(doc, i, painel)));
    n++;
  }
  for (const faixa of doc.querySelectorAll('[data-recentes]')) {
    const paineis = String(faixa.getAttribute('data-recentes') || '').split(/\s+/).filter(Boolean);
    const itens = recentesDaFaixa(lista, paineis, { fichas: faixa.hasAttribute('data-fichas'), n: Number(faixa.getAttribute('data-n')) || 4 });
    faixa.replaceChildren(...(itens.length ? [elemento(doc, 'span', 'rec-faixa-t', 'Recentes'), ...itens.map(i => chipDaFaixa(doc, i))] : []));
    faixa.hidden = !itens.length;
    n++;
  }
  return n;
}
