// ============================================================
// MACEDO & REIS — Os links do sistema no chat da equipe, e falar de uma tarefa no chat (20/12/2026, nas melhorias que o
// Samuel pediu)
// Em 30 dias, 111 mensagens do chat falaram de "tarefa", e quem escrevia tinha de dizer qual. Na janela da tarefa (a Agenda
// e as Tarefas de cada setor), o "Falar com <quem cuida> no chat" (montarFalarNoChat) abre a conversa no balão do canto com
// a tarefa junto — a barra "Vai junto na mensagem", em cima da caixa (chat-equipe.js) —; "Outra pessoa" escolhe com quem (a
// equipe com login e o grupo Escritório). Enviada, a mensagem leva o endereço da tarefa (agenda.html?tarefa=…), e o chat o
// mostra como um link com o título e, embaixo, o prazo, a empresa e quem cuida, lidos do banco quando a conversa abre
// (infoDaTarefa): quem recebe vê a tarefa como ela está agora, e um clique a abre. O endereço da ficha de uma empresa ou de
// outra tela do sistema, colado da barra do navegador, também vira o link com o nome (infoDaFicha, infoDaTela). A lista das
// conversas, a citação, a busca e o aviso do Windows dizem só o que ele é ("📋 tarefa"). O endereço fica no texto: quem abre
// o chat numa tela antiga vê o link comum. Nada é gravado aqui: quem envia é a pessoa, no chat.
// Testes: tests/chat-links.test.mjs e tests/harness/chat-links.py.
// ============================================================
import { escapeHtml } from './assistente.js';
import { EQUIPE, NOME_POR_EMAIL, SAIRAM, SOCIOS } from './equipe.js';
import { textoDoPrazo, hojeEmBrasilia, catalogoDeTelas } from './busca-geral.js';
import { nomeDoCadastro } from './cliente-cadastro.js';

const RAIZ = (() => { try { return new URL('../../', import.meta.url).href; } catch (e) { return '/'; } })();
const RX_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const RX_PAGINA = /^[a-z0-9-]+(?:\/[a-z0-9-]+)?\.html$/;

export const ICONE_DO_LINK = { tarefa: '📋', ficha: '🏢', tela: '↗' };
const NOME_CURTO = { tarefa: 'tarefa', ficha: 'empresa', tela: 'link do sistema' };
const O_QUE_ABRE = { tarefa: 'a tarefa', ficha: 'a ficha da empresa', tela: 'a tela' };

// o endereço de uma tela do sistema → { tipo: 'tarefa', id, href } | { tipo: 'ficha', id, href } | { tipo: 'tela', pagina,
// href } | null: só o do próprio site (a mesma origem e dentro da pasta dele) e de uma página .html; a tarefa é a da Agenda
// (agenda.html?tarefa=<id>) e a ficha, a da empresa (clientes/editar.html?id=<id>)
export function linkDoSistema(url, raiz = RAIZ) {
  let base, u;
  try { base = new URL(raiz); u = new URL(String(url == null ? '' : url)); } catch (e) { return null; }
  if (!/^https?:$/.test(u.protocol) || u.origin !== base.origin || !u.pathname.startsWith(base.pathname)) return null;
  const pagina = u.pathname.slice(base.pathname.length) || 'index.html';
  if (!RX_PAGINA.test(pagina)) return null;
  if (pagina === 'agenda.html') {
    const id = u.searchParams.get('tarefa');
    if (id && RX_ID.test(id)) return { tipo: 'tarefa', id: id.toLowerCase(), href: u.href };
  }
  if (pagina === 'clientes/editar.html') {
    const id = u.searchParams.get('id');
    if (id && RX_ID.test(id)) return { tipo: 'ficha', id: id.toLowerCase(), href: u.href };
  }
  return { tipo: 'tela', pagina, href: u.href };
}
// a chave do que o link mostra (a mesma tarefa em duas mensagens é lida uma vez)
export const chaveDoLink = sis => sis.tipo + ':' + (sis.id || sis.pagina);

// os endereços de um texto, como o chat acha (http e https até o espaço, sem a pontuação do fim): [o endereço, o que sobra]
export const RX_URL = /\bhttps?:\/\/[^\s<>"']+/g;
export const separarDoFim = url => { const limpo = url.replace(/[.,;:!?)]+$/, ''); return [limpo, url.slice(limpo.length)]; };

// o texto da lista das conversas, da citação, da busca e do aviso do Windows: o endereço do sistema vira o que ele é
// ("📋 tarefa", "🏢 empresa"); os outros ficam
export function semLinksDoSistema(texto, raiz = RAIZ) {
  return String(texto == null ? '' : texto).replace(RX_URL, url => {
    const [limpo, resto] = separarDoFim(url), sis = linkDoSistema(limpo, raiz);
    return sis ? ICONE_DO_LINK[sis.tipo] + ' ' + NOME_CURTO[sis.tipo] + resto : url;
  });
}

// o link na mensagem: o ícone, o nome e, embaixo, o detalhe; `info` é o que já se sabe da coisa (infoDaTarefa…) e, sem ele,
// o nome curto ("Tarefa") até o chat ler. Abre na mesma aba: é uma tela do sistema
export function htmlDoLinkDoSistema(sis, info = null) {
  const i = info && typeof info === 'object' ? info : {};
  const nome = String(i.nome || '').trim() || (sis.tipo === 'tarefa' ? 'Tarefa' : sis.tipo === 'ficha' ? 'Empresa' : sis.pagina);
  const det = String(i.det || '').trim();
  const cls = 'ch-sis' + (i.alerta ? ' ch-sis-alerta' : '') + (i.feita ? ' ch-sis-feita' : '') + (i.falta ? ' ch-sis-falta' : '');
  return '<a class="' + cls + '" href="' + escapeHtml(sis.href) + '" data-sis="' + sis.tipo + '" data-sis-id="' + escapeHtml(sis.id || sis.pagina) + '"'
    + ' title="' + escapeHtml('Abrir ' + O_QUE_ABRE[sis.tipo] + ': ' + nome + (det ? ' (' + det + ')' : '')) + '">'
    + '<span class="ch-sis-ic" aria-hidden="true">' + ICONE_DO_LINK[sis.tipo] + '</span>'
    + '<span class="ch-sis-txt"><b>' + escapeHtml(nome) + '</b>' + (det ? '<small>' + escapeHtml(det) + '</small>' : '') + '</span></a>';
}

// o dia em Brasília (dd/mm) de um instante
const diaMes = iso => {
  const d = new Date(iso);
  if (!iso || isNaN(d)) return '';
  try { return new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit' }).format(d); }
  catch (e) { return String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0'); }
};
// o que o link da tarefa diz: o título e o detalhe — o prazo em palavras (o da busca geral: "atrasada desde 10/12", "vence
// hoje"…), a empresa e quem cuida; a concluída, "concluída em dd/mm"; a que não veio do banco (apagada), "não encontrada".
// `alerta` (a atrasada, em vermelho: é estado), `feita` e `falta` mudam a cor
export const CAMPOS_DA_TAREFA = 'id, titulo, prazo, status, responsavel, concluida_em, clientes(nome_principal, nome_fantasia)';
export function infoDaTarefa(t, hoje = hojeEmBrasilia()) {
  if (!t) return { nome: 'Tarefa', det: 'não encontrada: pode ter sido apagada', falta: true };
  const feita = t.status === 'concluida';
  const quando = feita ? diaMes(t.concluida_em) : '';
  const prazo = feita ? 'concluída' + (quando ? ' em ' + quando : '') : textoDoPrazo(t.prazo, hoje);
  const empresa = t.clientes ? nomeDoCadastro(t.clientes) : '';
  return {
    nome: String(t.titulo || '').replace(/\s+/g, ' ').trim() || '(sem título)',
    det: [prazo, empresa, String(t.responsavel || '').trim() || 'sem responsável'].filter(Boolean).join(' · '),
    feita, alerta: !feita && prazo.startsWith('atrasada')
  };
}
// a ficha da empresa: o nome (o do cadastro, sem o CNPJ que o MEI traz na frente) e a cidade
export const CAMPOS_DA_FICHA = 'id, nome_principal, nome_fantasia, cidade';
export function infoDaFicha(c) {
  if (!c) return { nome: 'Empresa', det: 'não encontrada', falta: true };
  return { nome: nomeDoCadastro(c) || 'Empresa', det: [String(c.cidade || '').trim(), 'ficha da empresa'].filter(Boolean).join(' · ') };
}
// a tela: o nome do card dela e o painel onde fica (o catálogo da busca geral); a que não está nele, pelo nome do arquivo
export function infoDaTela(pagina, catalogo = catalogoDeTelas()) {
  const t = (Array.isArray(catalogo) ? catalogo : []).find(x => x && x.href === pagina);
  return t ? { nome: t.nome, det: t.onde || 'tela do sistema' } : { nome: String(pagina || '').replace(/\.html$/, '') || 'Tela', det: 'tela do sistema' };
}

// ---------- falar de uma tarefa no chat ----------
const semAcento = s => String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
// com quem dá pra falar: a equipe com login (o e-mail do escritório; a Edna não tem), sem quem saiu e sem quem está na tela,
// na ordem da EQUIPE
export function pessoasDoChat(eu) {
  const euMin = String(eu || '').toLowerCase();
  const emailDe = new Map(Object.entries(NOME_POR_EMAIL).map(([e, n]) => [n, e]));
  return EQUIPE.filter(n => emailDe.has(n) && !SAIRAM.includes(n)).map(n => ({ nome: n, email: emailDe.get(n) })).filter(p => p.email !== euMin);
}
// com quem falar primeiro: quem cuida da tarefa, se dá pra falar com ela; "Ambos" (os dois sócios), o outro sócio, pra quem é
// sócio; senão, ninguém (a tela pergunta com quem)
export function quemCuida(responsavel, eu) {
  const lista = pessoasDoChat(eu), r = semAcento(responsavel);
  if (!r) return null;
  if (r === 'ambos') return SOCIOS.includes(String(eu || '').toLowerCase()) ? lista.find(p => SOCIOS.includes(p.email)) || null : null;
  return lista.find(p => semAcento(p.nome) === r) || null;
}
// o endereço da tarefa, que a mensagem leva
export const linkDaTarefa = (id, raiz = RAIZ) => new URL('agenda.html?tarefa=' + encodeURIComponent(id), raiz).href;

// A linha da janela da tarefa: "💬 Falar com <quem cuida> no chat" e "Outra pessoa", que abre a lista (a equipe e o grupo
// Escritório); sem quem cuida na lista (é quem está na tela, "Ambos" pra quem não é sócio, a Edna, ninguém), "💬 Falar desta
// tarefa no chat", que abre a lista. A escolha pede ao chat (o evento mr:chat-escrever, { para, link, info }, que o
// chat-equipe.js atende marcando `atendido`); sem o chat na tela, o endereço da tarefa vai pra área de transferência e
// `avisar` diz. `lugar` é um elemento vazio da janela; `eu`, o e-mail de quem está na tela (ou a função que o diz, quando ele
// chega depois); mostrar(tarefa) a cada tarefa aberta (null esconde)
export function montarFalarNoChat(lugar, { eu = '', avisar = null } = {}) {
  let tarefa = null, aberto = false;
  const euAgora = () => String((typeof eu === 'function' ? eu() : eu) || '');
  lugar.classList.add('tarefa-chat');
  const fecharMenu = ({ foco = false } = {}) => {
    if (!aberto) return;
    aberto = false; desenhar();
    if (foco) { const b = lugar.querySelector('[data-tc="menu"]'); if (b) b.focus({ preventScroll: true }); }
  };
  function desenhar() {
    if (!tarefa || !tarefa.id) { lugar.hidden = true; lugar.innerHTML = ''; return; }
    const q = quemCuida(tarefa.responsavel, euAgora()), lista = pessoasDoChat(euAgora());
    lugar.hidden = false;
    lugar.innerHTML = (q
      ? '<button type="button" class="tarefa-chat-btn" data-tc="falar" data-email="' + escapeHtml(q.email) + '" title="Abrir a conversa com ' + escapeHtml(q.nome) + ' no chat, com esta tarefa junto">💬 Falar com ' + escapeHtml(q.nome) + ' no chat</button>'
        + '<button type="button" class="tarefa-chat-outro" data-tc="menu" aria-haspopup="true" aria-expanded="' + aberto + '">Outra pessoa</button>'
      : '<button type="button" class="tarefa-chat-btn" data-tc="menu" aria-haspopup="true" aria-expanded="' + aberto + '" title="Escolher a conversa: a tarefa vai junto na mensagem">💬 Falar desta tarefa no chat</button>')
      + (aberto
        ? '<div class="tarefa-chat-menu" role="menu" aria-label="Com quem falar no chat">'
          + lista.map(p => '<button type="button" role="menuitem" data-tc="falar" data-email="' + escapeHtml(p.email) + '">' + escapeHtml(p.nome) + (q && q.email === p.email ? ' <small>quem cuida</small>' : '') + '</button>').join('')
          + '<button type="button" role="menuitem" data-tc="falar" data-grupo="escritorio">Grupo Escritório</button></div>'
        : '');
  }
  function falar(para) {
    const link = linkDaTarefa(tarefa.id);
    const detail = { para, link, info: infoDaTarefa(tarefa) };
    try { window.dispatchEvent(new CustomEvent('mr:chat-escrever', { detail })); } catch (e) { /* sem o chat */ }
    fecharMenu();
    if (detail.atendido) return;
    // sem o chat nesta tela: o endereço copiado, pra colar numa conversa
    const dizer = t => { if (typeof avisar === 'function') avisar(t); };
    try {
      navigator.clipboard.writeText(link).then(() => dizer('O chat não abriu nesta tela. O link da tarefa foi copiado: cole numa conversa.'),
        () => dizer('O chat não abriu nesta tela. Recarregue a página e tente de novo.'));
    } catch (e) { dizer('O chat não abriu nesta tela. Recarregue a página e tente de novo.'); }
  }
  lugar.addEventListener('click', ev => {
    const b = ev.target.closest('[data-tc]');
    if (!b || !lugar.contains(b)) return;
    ev.preventDefault();
    if (b.dataset.tc === 'menu') {
      aberto = !aberto; desenhar();
      if (aberto) { const p = lugar.querySelector('.tarefa-chat-menu [role="menuitem"]'); if (p) p.focus({ preventScroll: true }); }
      return;
    }
    if (b.dataset.tc === 'falar') falar(b.dataset.grupo ? { grupo: b.dataset.grupo } : { email: b.dataset.email });
  });
  // a lista: as setas andam, o Esc fecha (só ela: a janela da tarefa fica), o clique fora fecha
  lugar.addEventListener('keydown', ev => {
    if (!aberto) return;
    if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); fecharMenu({ foco: true }); return; }
    if (ev.key !== 'ArrowDown' && ev.key !== 'ArrowUp') return;
    const itens = [...lugar.querySelectorAll('.tarefa-chat-menu [role="menuitem"]')];
    const i = itens.indexOf(document.activeElement);
    if (!itens.length) return;
    ev.preventDefault();
    itens[(i + (ev.key === 'ArrowDown' ? 1 : -1) + itens.length) % itens.length].focus({ preventScroll: true });
  });
  document.addEventListener('click', ev => { if (aberto && !lugar.contains(ev.target)) fecharMenu(); }, true);
  return {
    mostrar(t) { tarefa = t && t.id ? t : null; aberto = false; desenhar(); }
  };
}
