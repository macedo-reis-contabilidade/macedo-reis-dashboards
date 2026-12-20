// ============================================================
// MACEDO & REIS — o sistema como aplicativo (20/12/2026, nas melhorias que o Samuel pediu: "coisas mais úteis da tua
// parte, até novidades mesmo")
// O manifesto (manifest.webmanifest, na raiz do site) deixa o Chrome e o Edge instalarem o sistema como um aplicativo do
// computador: uma janela própria, o ícone na barra de tarefas (com a Agenda, o chat da equipe, Setores e o Cadastro de
// clientes no botão direito) e, no ícone, o número das mensagens novas do chat — o "(N)" do título da aba, que o
// chat-equipe.js põe também no ícone (marcarNoIcone). Como o Beep, que tinha a janela e o número dele.
// O theme.js põe o link do manifesto em toda tela com login (e no login) e guarda o pedido de instalar que o navegador
// oferece (window.__mrInstalar, o evento beforeinstallprompt); aqui ficam o estado, os textos e o instalar, pro painel
// dos avisos do chat (o sininho) e pra busca geral. O navegador só oferece o pedido quando quer: sem ele, o texto diz
// onde fica o Instalar no menu do navegador.
// ============================================================

// o sistema aberto como aplicativo (a janela própria), e não numa aba do navegador
export function noAplicativo(w = globalThis) {
  try {
    if (w.navigator && w.navigator.standalone === true) return true;
    return !!(w.matchMedia && (w.matchMedia('(display-mode: standalone)').matches || w.matchMedia('(display-mode: window-controls-overlay)').matches));
  } catch (e) { return false; }
}

// de qual navegador é o menu do Instalar: o Edge, o Chrome (e os outros feitos dele) ou um que não instala aplicativo
export function navegadorDoApp(ua = '') {
  const u = String(ua || '');
  if (/Edg\//.test(u)) return 'edge';
  if (/Firefox\//.test(u) && !/Seamonkey/.test(u)) return 'outro';
  if (/Chrome\/|Chromium\//.test(u) || /CriOS\//.test(u)) return 'chrome';
  return 'outro';
}

// o estado: 'instalado' (aberto como aplicativo), 'pedido' (o navegador já ofereceu o pedido: o botão instala na hora),
// 'menu' (o Chrome ou o Edge sem o pedido: o Instalar fica no menu) e 'outro' (o navegador que não instala)
export function estadoDoApp({ instalado = false, pedido = false, navegador = 'outro' } = {}) {
  if (instalado) return 'instalado';
  if (pedido) return 'pedido';
  return navegador === 'chrome' || navegador === 'edge' ? 'menu' : 'outro';
}

// onde fica o Instalar no menu de cada navegador
export function comoInstalar(navegador) {
  if (navegador === 'edge') return 'No Edge: o menu ⋯ (no alto, à direita) › Aplicativos › Instalar este site como um aplicativo.';
  if (navegador === 'chrome') return 'No Chrome: o menu ⋮ (no alto, à direita) › Transmitir, salvar e compartilhar › Instalar… (ou o ícone de instalar, no fim da barra de endereço, quando aparece).';
  return 'Este navegador não instala o sistema como aplicativo: no Chrome e no Edge dá.';
}

// o item do painel dos avisos do chat ("Avisos deste computador"): ok, opcional (sem o amarelo do que falta: o aplicativo
// é escolha de cada um), o texto e o botão
export function textoDoApp(estado, navegador) {
  if (estado === 'instalado') return { ok: true, texto: 'Você está no aplicativo: o número das mensagens novas aparece no ícone, na barra de tarefas.' };
  const pra = 'Instalado, o sistema abre numa janela própria, com o número das mensagens novas no ícone da barra de tarefas.';
  if (estado === 'pedido') return { ok: false, opcional: true, texto: pra, botao: 'Instalar o aplicativo' };
  if (estado === 'menu') return { ok: false, opcional: true, texto: pra + ' ' + comoInstalar(navegador) };
  return { ok: false, opcional: true, texto: comoInstalar(navegador) };
}

// o estado desta tela, agora
export function estadoAgora(w = globalThis) {
  let ua = '';
  try { ua = w.navigator.userAgent || ''; } catch (e) { ua = ''; }
  return estadoDoApp({ instalado: noAplicativo(w), pedido: !!w.__mrInstalar, navegador: navegadorDoApp(ua) });
}

// o Instalar: abre a janela do navegador, que pergunta. Devolve 'aceito', 'recusado' ou 'sem' (sem o pedido: o texto do
// menu). O pedido vale uma vez só (depois de usado, o navegador oferece outro quando quiser)
export async function pedirInstalacao(w = globalThis) {
  const ev = w.__mrInstalar;
  if (!ev || typeof ev.prompt !== 'function') return 'sem';
  w.__mrInstalar = null;
  try {
    await ev.prompt();
    const escolha = ev.userChoice ? await ev.userChoice : null;
    return escolha && escolha.outcome === 'accepted' ? 'aceito' : 'recusado';
  } catch (e) { return 'sem'; }
}

// o número no ícone do aplicativo (a API de selo do navegador): n > 0 põe o número, 0 tira. Numa aba do navegador, com o
// sistema instalado, o selo vai pro ícone do aplicativo; sem o aplicativo, o navegador não mostra nada. Nunca dá erro
export function marcarNoIcone(n, nav = globalThis.navigator) {
  try {
    if (!nav || typeof nav.setAppBadge !== 'function') return false;
    const k = Math.max(0, Math.floor(Number(n) || 0));
    const p = k ? nav.setAppBadge(k) : (typeof nav.clearAppBadge === 'function' ? nav.clearAppBadge() : nav.setAppBadge(0));
    if (p && typeof p.catch === 'function') p.catch(() => {});
    return true;
  } catch (e) { return false; }
}
