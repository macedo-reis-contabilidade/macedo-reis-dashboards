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
//     completar: só aparece com o que já foi aberto;
//   - as fixadas (20/12/2026, o item 1 do que ficou pra depois do "mais alegria"): na faixa com [data-fixas], cada pílula
//     tem o alfinete, que prende a tela (ou a ficha) no começo da faixa, em "Fixadas", até alguém tirar; até MAX_FIXAS,
//     neste navegador e por pessoa (localStorage `mr_fixas:<e-mail>`). A busca geral também fixa a tela aberta.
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

// a faixa: as telas abertas por último, de dentro dos painéis dados, e (com fichas) as fichas das empresas, sem completar;
// `sem` são as chaves (chaveDoItem) que já estão na faixa como fixadas
const telasDosPaineis = paineis => {
  const telas = new Map();
  for (const pn of paineis) for (const t of telasDe(pn)) if (!telas.has(t.href)) telas.set(t.href, t);
  return telas;
};
export function recentesDaFaixa(lista, paineis, { fichas = false, n = 4, sem = null } = {}) {
  const telas = telasDosPaineis(paineis);
  const saida = [];
  for (const r of lista) {
    if (saida.length >= n) break;
    if (sem && sem.has(chaveDoItem(r))) continue;
    if (r.id) {
      if (fichas && r.p === FICHA && r.nome) saida.push({ href: FICHA + '?id=' + r.id, nome: r.nome, onde: 'Ficha', quando: r.em, ficha: true, p: r.p, id: r.id });
      continue;
    }
    const t = telas.get(r.p);
    if (t) saida.push({ ...t, quando: r.em, p: r.p });
  }
  return saida;
}

// ---------- as fixadas (20/12/2026) ----------
export const MAX_FIXAS = 6;
export const chaveDasFixas = email => 'mr_fixas:' + String(email || '').trim().toLowerCase();
// a tela ('financeiro-boletos.html') ou a ficha ('clientes/editar.html?id=…'): o que diz se dois itens são o mesmo
export const chaveDoItem = r => (r && r.id ? FICHA + '?id=' + r.id : (r && r.p) || '');
// o que está guardado, conferido item a item: a tela no formato, a ficha com o id e o nome; sem repetir, até MAX_FIXAS
export function lerListaDeFixas(texto) {
  let v;
  try { v = JSON.parse(texto || '[]'); } catch (e) { return []; }
  if (!Array.isArray(v)) return [];
  const saida = [], vistas = new Set();
  for (const r of v) {
    if (!r || typeof r !== 'object' || typeof r.p !== 'string' || !PAGINA.test(r.p)) continue;
    let item;
    if (r.id != null) {
      if (r.p !== FICHA || typeof r.id !== 'string' || !UUID.test(r.id) || typeof r.nome !== 'string' || !r.nome.trim()) continue;
      item = { p: FICHA, id: r.id, nome: r.nome.trim().slice(0, 120) };
    } else if (r.p === FICHA) continue;
    else item = { p: r.p };
    const k = chaveDoItem(item);
    if (vistas.has(k)) continue;
    vistas.add(k);
    saida.push(item);
    if (saida.length >= MAX_FIXAS) break;
  }
  return saida;
}
export function lerFixas(email, st = armazem()) {
  if (!email || !st) return [];
  try { return lerListaDeFixas(st.getItem(chaveDasFixas(email))); } catch (e) { return []; }
}
// fixa (no fim) ou tira; cheia, não fixa: { lista, fixada, cheia }
export function comFixa(lista, item, max = MAX_FIXAS) {
  const k = chaveDoItem(item);
  if (lista.some(r => chaveDoItem(r) === k)) return { lista: lista.filter(r => chaveDoItem(r) !== k), fixada: false, cheia: false };
  if (lista.length >= max) return { lista, fixada: false, cheia: true };
  const novo = item.id ? { p: FICHA, id: item.id, nome: String(item.nome || '').trim().slice(0, 120) } : { p: item.p };
  return { lista: [...lista, novo], fixada: true, cheia: false };
}
// grava a troca; sem o navegador guardar, { ok: false }
export function alternarFixa(email, item, st = armazem()) {
  if (!email || !st || !item || !PAGINA.test(String(item.p || ''))) return { ok: false, fixada: false, cheia: false };
  const r = comFixa(lerFixas(email, st), item);
  if (r.cheia) return { ok: false, fixada: false, cheia: true };
  try { st.setItem(chaveDasFixas(email), JSON.stringify(r.lista)); return { ok: true, fixada: r.fixada, cheia: false }; }
  catch (e) { return { ok: false, fixada: false, cheia: false }; }
}
// as fixadas que a faixa sabe mostrar (as telas dos painéis dela e, com fichas, as fichas), na ordem em que entraram
export function fixasDaFaixa(fixas, paineis, { fichas = false } = {}) {
  const telas = telasDosPaineis(paineis);
  const saida = [];
  for (const r of fixas) {
    if (r.id) { if (fichas) saida.push({ href: FICHA + '?id=' + r.id, nome: r.nome, onde: 'Ficha', ficha: true, p: r.p, id: r.id }); continue; }
    const t = telas.get(r.p);
    if (t) saida.push({ ...t, p: r.p });
  }
  return saida;
}
// a tela pode ser fixada na faixa do Painel (as telas dos setores e das integrações): a busca geral oferece o "Fixar"
export const PAINEIS_DA_FAIXA = ['setores.html', 'integracoes.html'];
export function telaDaFaixa(p, paineis = PAINEIS_DA_FAIXA) { return telasDosPaineis(paineis).get(p) || null; }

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
  if (item.fixa) a.title = item.ficha ? 'Ficha fixada no Painel' : 'Fixada no Painel';
  else a.title = (item.ficha ? 'Ficha aberta por último ' : 'Aberta por último ') + textoDoQuando(item.quando);
  a.append(elemento(doc, 'span', 'rec-chip-n', item.nome), elemento(doc, 'span', 'rec-chip-o', item.onde));
  return a;
}
const ALFINETE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 4h6l-1 6 3.5 3.5V15h-11v-1.5L10 10 9 4z"/><path d="M12 15v5.5"/></svg>';
// a pílula com o alfinete do lado (fixar ou tirar)
function itemDaFaixa(doc, item, { cheia = false } = {}) {
  const w = elemento(doc, 'span', 'rec-pilula' + (item.fixa ? ' fixa' : ''));
  const a = chipDaFaixa(doc, item);
  a.dataset.chave = chaveDoItem(item);
  const b = elemento(doc, 'button', 'rec-fixar');
  b.type = 'button';
  b.innerHTML = ALFINETE;
  b.dataset.fixar = chaveDoItem(item);
  b.setAttribute('aria-pressed', item.fixa ? 'true' : 'false');
  b.setAttribute('aria-label', 'Fixar no Painel: ' + item.nome);
  b.title = item.fixa ? 'Tirar do Painel' : cheia ? 'Já são ' + MAX_FIXAS + ' fixadas: tire uma pra fixar esta' : 'Fixar no Painel';
  if (!item.fixa && cheia) b.disabled = true;
  w.append(a, b);
  return w;
}
// o foco depois de a faixa se refazer: o mesmo item (o link ou o alfinete); sem ele, o primeiro alfinete
function devolverFoco(faixa, foco) {
  if (!foco) return;
  const alvo = foco.tipo === 'chip'
    ? [...faixa.querySelectorAll('a.rec-chip')].find(el => el.dataset.chave === foco.chave)
    : [...faixa.querySelectorAll('button.rec-fixar')].find(el => el.dataset.fixar === foco.chave);
  const el = alvo || faixa.querySelector('button.rec-fixar:not(:disabled)') || faixa.querySelector('a.rec-chip');
  if (el) { try { el.focus(); } catch (e) { /* sem foco */ } }
}
function desenharFaixa(faixa, email, doc) {
  // quem estava com o foco aqui dentro volta pro mesmo item
  const ativo = doc.activeElement && faixa.contains(doc.activeElement) ? doc.activeElement : null;
  const foco = !ativo ? null : ativo.matches('button.rec-fixar') ? { tipo: 'fixar', chave: ativo.dataset.fixar }
    : ativo.matches('a.rec-chip') && ativo.dataset.chave ? { tipo: 'chip', chave: ativo.dataset.chave } : null;
  const paineis = String(faixa.getAttribute('data-recentes') || '').split(/\s+/).filter(Boolean);
  const fichas = faixa.hasAttribute('data-fichas'), comFixas = faixa.hasAttribute('data-fixas');
  const fixas = comFixas ? fixasDaFaixa(lerFixas(email), paineis, { fichas }).map(i => ({ ...i, fixa: true })) : [];
  const sem = new Set(fixas.map(chaveDoItem));
  const itens = recentesDaFaixa(lerRecentes(email), paineis, { fichas, n: Number(faixa.getAttribute('data-n')) || 4, sem });
  const cheia = comFixas && lerFixas(email).length >= MAX_FIXAS;
  const pilula = i => (comFixas ? itemDaFaixa(doc, i, { cheia }) : chipDaFaixa(doc, i));
  const partes = [];
  if (fixas.length) partes.push(elemento(doc, 'span', 'rec-faixa-t', 'Fixadas'), ...fixas.map(pilula));
  // com as duas, as recentes começam noutra linha: o "Recentes" nunca fica no fim da linha das fixadas
  if (fixas.length && itens.length) { const q = elemento(doc, 'span', 'rec-quebra'); q.setAttribute('aria-hidden', 'true'); partes.push(q); }
  if (itens.length) partes.push(elemento(doc, 'span', 'rec-faixa-t', 'Recentes'), ...itens.map(pilula));
  faixa.replaceChildren(...partes);
  faixa.hidden = !partes.length;
  devolverFoco(faixa, foco);
  if (!comFixas || faixa.dataset.fixasLigadas) return;
  faixa.dataset.fixasLigadas = '1';
  // o alfinete: fixa ou tira, e a faixa se refaz com o foco no alfinete do mesmo item (que muda de grupo)
  faixa.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('button.rec-fixar');
    if (!b || b.disabled) return;
    const k = b.dataset.fixar;
    let item = { p: k };
    if (k.startsWith(FICHA + '?id=')) {
      const id = k.slice(FICHA.length + 4);
      const r = [...lerFixas(email), ...lerRecentes(email)].find(x => x.id === id && x.nome);
      if (!r) return;
      item = { p: FICHA, id, nome: r.nome };
    }
    b.focus();   // o Safari não dá o foco ao botão clicado: sem isto, o foco não voltaria pro alfinete
    alternarFixa(email, item);
    desenharFaixa(faixa, email, doc);
  });
  // fixou ou tirou noutra aba (a busca geral de outra tela): a faixa acompanha
  const view = doc.defaultView;
  if (view) view.addEventListener('storage', e => { if (e.key === chaveDasFixas(email)) desenharFaixa(faixa, email, doc); });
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
    desenharFaixa(faixa, email, doc);
    n++;
  }
  return n;
}
