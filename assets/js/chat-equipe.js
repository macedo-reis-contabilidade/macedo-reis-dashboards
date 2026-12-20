// ============================================================
// MACEDO & REIS — Chat da equipe (16/10/2026): a aba "Equipe" do balão do canto, no lugar do Beep
// Conversa a dois com cada um e grupos — o "Escritório", com todo mundo, já existe; qualquer um cria outros —, mensagens
// com arquivos (até 25 MB cada, na pasta privada "chat" do Supabase), quem está com o sistema aberto, o "visto" e a busca.
// O banco guarda e manda na hora (tabelas chat_*, cada um lê só as conversas de que participa; conversa e grupo nascem
// pelas funções chat_*; mensagem enviada só se apaga) — o tempo real do Supabase entrega a mensagem em todas as telas
// abertas de quem participa.
// O aviso é só no computador: o bipe a cada mensagem nova; com a tela do sistema na frente, o recado da carinha; com ela
// atrás (outra janela na frente, minimizada), também o aviso do Windows (a notificação do navegador), sempre com o som dele
// (26/10/2026 — comoAvisar). No celular, nada: só o número no balão. Com várias abas do sistema abertas, uma avisa (a da
// frente, se houver; atrás, a que pode tocar o bipe). O sininho do rodapé abre "Avisos deste computador": o que está
// ligado, o que falta e o "Testar o aviso" (diagnosticoDosAvisos). A ligação ao vivo que cai volta sozinha
// (esperaParaReligar); até voltar, o chat confere a cada minuto.
// Os emojis (20/10/2026): o botão da carinha ao lado do clipe abre o painel (os usados por último e os grupos); a mensagem
// só de emoji sai maior. Desde 07/12/2026, o painel do WhatsApp (os grupos e a busca por nome em português; o catálogo em
// assets/js/emojis.js, que só carrega quando o painel abre).
// As reações (07/12/2026, pedido do Samuel: "como é no whats e telegram"): o "Reagir" da mensagem abre 👍 ❤️ 😂 😮 😢 🙏 ✅ e o
// "+" (o painel inteiro); embaixo do balão, cada emoji com quantos e quem. Uma por pessoa em cada mensagem: reagir de novo
// troca, a mesma de novo tira. Quem grava é o banco (a função chat_reagir; a tabela chat_reacoes, que só quem está na
// conversa lê); nos avisos do sistema, não. Reação não toca bipe nem conta como mensagem nova.
// A resposta (20/10/2026), como no WhatsApp: o "Responder" da mensagem põe a barra "Respondendo a…" em cima da caixa; a
// mensagem enviada leva a citação (chat_mensagens.responde_a, só da mesma conversa — o banco confere), com quem e o trecho,
// e clicar nela leva até a original (as páginas anteriores até ela); Esc ou o ✕ desiste.
// Os avisos do sistema (20/10/2026, pedido do Samuel: "sendo poucas coisas, as que interessam mesmo, e podendo silenciar"):
// a conversa "Avisos do sistema" de cada um (um grupo só dele, chave 'avisos|<e-mail>', que o banco cria no primeiro aviso)
// recebe a admissão e a rescisão que chegam pelo link, a proposta do formulário e a tarefa que alguém passa pra pessoa —
// quem escreve é o banco (autor "sistema", com o botão que abre a tela da coisa, chat_mensagens.acao); ela só lê, e avisa
// como qualquer conversa (silenciar é o de sempre).
// A mensagem que vira tarefa (20/12/2026, nas melhorias que o Samuel pediu): o "Virar tarefa" da mensagem abre a Nova
// tarefa de sempre (assets/js/nova-tarefa.js), por cima do painel, já com o título, o prazo escrito no fim ("até sexta?"),
// a descrição com a mensagem e de onde ela veio, quem cuida e o setor (tarefaDaMensagem); criada, o aviso com o Abrir.
// Nada vai pra conversa: a pessoa a quem a tarefa é passada recebe o aviso do sistema, como sempre.
// Os auxiliares puros têm teste em tests/chat-equipe.test.mjs; a tela, em tests/harness/chat-equipe.py e
// tests/harness/chat-avisos.py.
// ============================================================

import { nomePorEmail, saiuDaEquipe } from './equipe.js';
import { dataNoFim, comMaiuscula } from './data-no-texto.js';   // a data escrita no fim da mensagem que vira tarefa (20/12/2026)
import { SETORES_POR_EMAIL } from './noticias.js';              // o setor de quem cuida dela (o DP da Vitória, o fiscal da Thalia…)
import { corDaPessoa } from './cores-pessoas.js';   // cada pessoa com a sua cor (13/11/2026)
import { escapeHtml } from './assistente.js';
import { marcarNoIcone, estadoAgora, textoDoApp, navegadorDoApp, pedirInstalacao } from './aplicativo.js';   // o sistema como aplicativo (20/12/2026)
// os links do sistema na mensagem e a tarefa que vai junto (20/12/2026)
import { linkDoSistema, chaveDoLink, semLinksDoSistema, htmlDoLinkDoSistema, ICONE_DO_LINK, RX_URL, separarDoFim, infoDaTarefa, infoDaFicha, infoDaTela, CAMPOS_DA_TAREFA, CAMPOS_DA_FICHA } from './chat-links.js';

// ---------- auxiliares puros ----------
export const LIMITE_ARQUIVO = 25 * 1024 * 1024;   // o mesmo limite da pasta "chat" no Supabase
export const MAX_ARQUIVOS = 10;                    // por mensagem (a regra do banco)
export const MAX_TEXTO = 4000;
const pad = n => String(n).padStart(2, '0');
// o dia de hoje pelo relógio daqui (20/12/2026): o toISOString é o dia de Londres, e o "Agora não" dos avisos dado
// depois das 21h valia o dia seguinte inteiro
const diaDeHoje = () => { const d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
const semAcento = s => String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '');
export const normal = s => semAcento(s).toLowerCase().replace(/\s+/g, ' ').trim();

// a raiz do site (as telas do sistema): o botão do aviso abre a tela a partir dela, de qualquer tela (as de clientes/ também)
const RAIZ = (() => { try { return new URL('../../', import.meta.url).href; } catch (e) { return '/'; } })();

// ---------- os avisos do sistema (20/10/2026) ----------
export const TITULO_AVISOS = 'Avisos do sistema';
export const AUTOR_SISTEMA = 'sistema';
// a conversa de avisos de cada um: um grupo só dele, com a chave 'avisos|<e-mail>' (como o 'escritorio' é o de todos)
export const ehAvisos = c => !!c && String(c.chave || '').startsWith('avisos|');
// o botão do aviso → { rotulo, href } | null: só uma tela do sistema (o caminho relativo, como "dp-admissoes.html?admissao=…",
// que fica dentro do site — endereço de fora, "javascript:" ou "../" não viram botão) e só na mensagem do sistema
const LINK_DO_SISTEMA = /^[a-z0-9-]+(?:\/[a-z0-9-]+)?\.html(?:\?[A-Za-z0-9_=&%.-]*)?(?:#[A-Za-z0-9_-]*)?$/;
export function acaoDoAviso(m, raiz = RAIZ) {
  const a = m && m.autor === AUTOR_SISTEMA && !m.apagada_em ? m.acao : null;
  if (!a || typeof a !== 'object' || Array.isArray(a)) return null;
  const link = String(a.link || '');
  if (!LINK_DO_SISTEMA.test(link)) return null;
  let base, url;
  try { base = new URL(raiz); url = new URL(link, base); } catch (e) { return null; }
  if (url.origin !== base.origin || !url.pathname.startsWith(base.pathname)) return null;
  const rotulo = String(a.rotulo || '').replace(/\s+/g, ' ').trim().slice(0, 60) || 'Abrir';
  return { rotulo, href: url.href };
}

// o nome de quem tem login: o da equipe (assets/js/equipe.js) ou, sem ele, o começo do e-mail; o autor dos avisos, "Sistema"
export function nomeDe(email) {
  if (String(email || '').toLowerCase() === AUTOR_SISTEMA) return 'Sistema';
  const n = nomePorEmail(email);
  if (n) return n;
  const p = String(email || '').split('@')[0].replace(/[._-]+/g, ' ').trim();
  return p ? p.replace(/\b\w/g, c => c.toUpperCase()) : 'Alguém';
}
export function iniciais(nome) {
  const ps = semAcento(nome).replace(/[^A-Za-z0-9 ]/g, ' ').split(/\s+/).filter(Boolean);
  if (!ps.length) return '?';
  return (ps.length === 1 ? ps[0].slice(0, 2) : ps[0][0] + ps[ps.length - 1][0]).toUpperCase();
}
// na conversa a dois, o outro
export const outroDa = (c, eu) => (c && c.tipo === 'direta' ? (c.membros || []).find(e => e !== eu) || null : null);
export function tituloDaConversa(c, eu) {
  if (!c) return '';
  if (ehAvisos(c)) return TITULO_AVISOS;
  if (c.tipo === 'direta') { const o = outroDa(c, eu); return o ? nomeDe(o) : 'Conversa'; }
  return c.titulo || 'Grupo';
}
// a última mensagem, na linha da lista (nos avisos, sem "Sistema:" na frente)
export function previaDaUltima(c, eu, raiz = RAIZ) {
  if (!c || !c.ultima_autor) return c && c.chave === 'escritorio' ? 'O grupo de todo o escritório' : ehAvisos(c) ? 'Nenhum aviso ainda' : 'Sem mensagens ainda';
  const quem = c.ultima_autor === eu ? 'Você: ' : c.tipo === 'grupo' && !ehAvisos(c) ? nomeDe(c.ultima_autor) + ': ' : '';
  if (c.ultima_apagada) return quem + 'mensagem apagada';
  // o endereço de uma tela do sistema diz o que ele é ("📋 tarefa"), não o endereço (20/12/2026)
  const t = semLinksDoSistema(c.ultima_texto || '', raiz).replace(/\s+/g, ' ').trim();
  if (t) return quem + t;
  return quem + (c.ultima_anexos > 1 ? c.ultima_anexos + ' arquivos' : 'arquivo');
}
const ymd = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const SEMANA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
// a hora na lista: hoje, a hora; ontem; nesta semana, o dia; antes, a data
export function horaDaLista(iso, agora = new Date()) {
  const d = new Date(iso);
  if (!iso || isNaN(d)) return '';
  const hoje = ymd(agora), dia = ymd(d);
  if (dia === hoje) return pad(d.getHours()) + ':' + pad(d.getMinutes());
  const ontem = new Date(agora); ontem.setDate(ontem.getDate() - 1);
  if (dia === ymd(ontem)) return 'ontem';
  const dias = Math.round((new Date(hoje + 'T12:00:00') - new Date(dia + 'T12:00:00')) / 864e5);
  if (dias > 0 && dias < 7) return SEMANA[d.getDay()];
  return pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + '/' + d.getFullYear();
}
export const horaCurta = iso => { const d = new Date(iso); return isNaN(d) ? '' : pad(d.getHours()) + ':' + pad(d.getMinutes()); };
// o separador do dia na conversa
export function rotuloDoDia(iso, agora = new Date()) {
  const d = new Date(iso);
  if (isNaN(d)) return '';
  const hoje = ymd(agora), dia = ymd(d);
  if (dia === hoje) return 'Hoje';
  const ontem = new Date(agora); ontem.setDate(ontem.getDate() - 1);
  if (dia === ymd(ontem)) return 'Ontem';
  return pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + '/' + d.getFullYear();
}
// os endereços da mensagem viram link (o texto chega escapado; só http e https)
// e, com `raiz` (20/12/2026), o endereço de uma tela do sistema vira o link com o nome da coisa — a tarefa pelo título, a
// empresa pelo nome (chat-links.js) —, com o que `info(sis)` já sabe dela
export function linkificar(escapado, { raiz = null, info = null } = {}) {
  return String(escapado || '').replace(RX_URL, url => {
    const [limpo, resto] = separarDoFim(url);
    const sis = raiz ? linkDoSistema(limpo.replace(/&amp;/g, '&'), raiz) : null;
    if (sis) return htmlDoLinkDoSistema(sis, typeof info === 'function' ? info(sis) : null) + resto;
    return '<a href="' + limpo + '" target="_blank" rel="noopener noreferrer">' + limpo + '</a>' + resto;
  });
}
export function tamanhoBR(n) {
  const v = Number(n);
  if (n == null || !Number.isFinite(v) || v < 0) return '';
  if (v < 1024) return v + ' bytes';
  if (v < 1024 * 1024) return Math.max(1, Math.round(v / 1024)) + ' KB';
  return (v / 1024 / 1024).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' MB';
}
// o nome do arquivo na pasta (sem acento e sem caractere que o Storage recusa); o nome de verdade vai na mensagem
export function nomeSeguro(nome) {
  const s = semAcento(String(nome || 'arquivo')).replace(/[\/\\]+/g, '_').replace(/[^A-Za-z0-9._ ()-]+/g, '_').replace(/\s+/g, ' ').trim();
  const ponto = s.lastIndexOf('.');
  const ext = ponto > 0 && s.length - ponto <= 12 ? s.slice(ponto) : '';
  const base = (ext ? s.slice(0, ponto) : s).replace(/^[.\s]+/, '').slice(0, 100) || 'arquivo';
  return base + ext;
}
// a pasta do arquivo: a da conversa (a regra do Storage confere quem participa), a da mensagem e o nome
export const caminhoDoArquivo = (conversaId, mensagemId, nome) => conversaId + '/' + mensagemId + '/' + nomeSeguro(nome);
// os arquivos escolhidos: até 25 MB cada, no máximo 10 por mensagem (com os que já estão esperando)
export function conferirArquivos(novos, jaTem = 0) {
  const ok = [], recusados = [];
  [...(novos || [])].forEach(f => {
    if (!f) return;
    if (!(f.size > 0)) recusados.push({ nome: f.name || 'arquivo', motivo: 'está vazio' });
    else if (f.size > LIMITE_ARQUIVO) recusados.push({ nome: f.name || 'arquivo', motivo: 'passa de 25 MB' });
    else if (jaTem + ok.length >= MAX_ARQUIVOS) recusados.push({ nome: f.name || 'arquivo', motivo: 'passa de 10 arquivos por mensagem' });
    else ok.push(f);
  });
  return { ok, recusados };
}
export const ehImagem = tipo => /^image\/(png|jpe?g|gif|webp)$/i.test(String(tipo || ''));
// o link do Drive (19/10/2026: o arquivo que o assistente manda pelo chat fica no Drive; a mensagem leva o link): só
// endereço do Google Drive ou Docs, https, sem usuário e porta — o resto não vira link. O cartão dos arquivos do
// assistente usa o mesmo (assets/js/assistente-acoes.js)
export function linkDoDrive(link) {
  try {
    const u = new URL(String(link || ''));
    return u.protocol === 'https:' && ['drive.google.com', 'docs.google.com'].includes(u.hostname) && !u.username && !u.password && !u.port ? u.href : null;
  } catch (e) { return null; }
}
// a lista: as conversas pela última mensagem; quem ainda não tem conversa a dois comigo vem depois, em ordem de nome. As
// fixadas no alto (20/12/2026) vêm antes de tudo, na ordem da lista delas (a fixada por último primeiro), com fixada: true
export function linhasDaLista(convs, pessoas, eu, fixadas = []) {
  const lista = [...(convs || [])].sort((a, b) => String(b.ultima_em || '').localeCompare(String(a.ultima_em || '')));
  const porId = new Map(lista.map(c => [c.conversa_id, c]));
  const noAlto = [...new Set(fixadas || [])].filter(id => porId.has(id));
  const comConversa = new Set(lista.filter(c => c.tipo === 'direta').map(c => outroDa(c, eu)).filter(Boolean));
  const sem = (pessoas || []).filter(e => e && e !== eu && !comConversa.has(e)).map(e => ({ pessoa: e, nome: nomeDe(e) }))
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  return [...noAlto.map(id => ({ conversa: porId.get(id), fixada: true })), ...lista.filter(c => !noAlto.includes(c.conversa_id)).map(c => ({ conversa: c })), ...sem];
}
// as conversas fixadas no alto e as marcadas como não lidas (20/12/2026, o que ficou pra depois do "mais alegria"): listas
// de ids guardadas neste navegador, por pessoa (mr_chat_fixadas:<e-mail>, mr_chat_marcadas:<e-mail>). A marcada não mexe
// no lido do banco: quem mandou segue vendo o "Visto" (no WhatsApp também), e ela some quando a conversa é aberta de novo
export const MAX_FIXADAS = 3;
export function lerIds(texto, max = 50) {
  let v;
  try { v = JSON.parse(texto || '[]'); } catch (e) { return []; }
  if (!Array.isArray(v)) return [];
  const ids = [];
  for (const x of v) {
    if (typeof x === 'string' && x && x.length <= 80 && !ids.includes(x)) ids.push(x);
    if (ids.length >= max) break;
  }
  return ids;
}
// fixar ou tirar: a fixada entra no começo; cheia (as que ainda existem), não entra e diz por quê
export function alternarFixada(fixadas, id, existe = () => true) {
  const lista = (fixadas || []).filter(x => x !== id);
  if (lista.length < (fixadas || []).length) return { lista, fixada: false };
  if (lista.filter(existe).length >= MAX_FIXADAS) return { lista: fixadas || [], fixada: false, cheia: true };
  return { lista: [id, ...lista.filter(existe)], fixada: true };
}
// quem já leu a mensagem (o "visto"): quem participa, menos quem mandou
export function vistoPor(msg, membros) {
  if (!msg || !msg.criada_em) return [];
  const t = new Date(msg.criada_em).getTime();
  return (membros || []).filter(m => m && m.email !== msg.autor && m.lido_ate && new Date(m.lido_ate).getTime() >= t).map(m => m.email);
}
export function textoDoVisto(msg, membros, conversa) {
  const quem = vistoPor(msg, membros);
  if (!quem.length) return '';
  if (conversa && conversa.tipo === 'direta') return 'Visto';
  const outros = (membros || []).filter(m => m.email !== msg.autor).length;
  if (quem.length >= outros) return 'Visto por todos';
  const nomes = quem.map(nomeDe);
  return 'Visto por ' + (nomes.length === 1 ? nomes[0] : nomes.slice(0, -1).join(', ') + ' e ' + nomes[nomes.length - 1]);
}
// o total do balão: as não lidas das conversas que não estão silenciadas; a marcada como não lida, sem mensagem nova,
// conta 1 (20/12/2026: é o lembrete de voltar a ela)
export const naoLidasTotal = (convs, marcadas = []) => {
  const m = new Set(marcadas || []);
  return [...(convs || [])].reduce((n, c) => n + (c && !c.silenciada ? (Math.max(0, c.nao_lidas || 0) || (m.has(c.conversa_id) ? 1 : 0)) : 0), 0);
};
// celular ou tablet: sem aviso nenhum (o aviso é só no computador)
export function ehCelular(nav = typeof navigator !== 'undefined' ? navigator : null, mm = typeof matchMedia === 'function' ? matchMedia : null) {
  const ua = String((nav && nav.userAgent) || '');
  if (/Android|iPhone|iPad|iPod|Mobile|Windows Phone/i.test(ua)) return true;
  if (nav && nav.userAgentData && nav.userAgentData.mobile) return true;
  try { return !!(mm && mm('(pointer: coarse)').matches && !mm('(pointer: fine)').matches); } catch (e) { return false; }
}
// como avisar a mensagem que ninguém está vendo: o bipe sempre (21/10/2026), com a tela na frente ou atrás; na frente, o
// recado da carinha; atrás, com os avisos ligados, o aviso do Windows junto — sempre com o som dele (26/10/2026, pedido do
// Samuel: "quero que funcione, com som e com aviso do windows". Até ali ele ia mudo quando o bipe tocava, pra soar uma vez
// só, e o bipe de antes, duas notas baixas de 0,1 s, passava batido: a mensagem chegava sem som que se ouvisse). No
// celular, nem bipe nem aviso do Windows
export function comoAvisar({ frente = false, celular = false, somLigado = true, podeNotificar = false } = {}) {
  if (celular) return { bipe: false, recado: !!frente, notificacao: false };
  return { bipe: !!somLigado, recado: !!frente, notificacao: !frente && !!podeNotificar };
}
// o bipe (26/10/2026: mais forte e mais longo): duas notas de sino, a segunda mais aguda, meio segundo no total — cada nota
// [frequência em Hz, começo em s, duração em s] — e o volume do pico (o de antes: 0,11, notas de 0,09 e 0,13 s)
export const BIPE = Object.freeze({ notas: Object.freeze([Object.freeze([880, 0, 0.24]), Object.freeze([1318.5, 0.2, 0.36])]), volume: 0.35, onda: 'triangle' });
// quanto esperar pra religar a ligação ao vivo depois de n quedas seguidas (26/10/2026: quando o servidor encerrava a
// ligação — o login venceu com o computador dormindo, a aba parada —, a tela ficava o resto do dia conferindo a cada
// minuto): logo na primeira, depois cada vez mais devagar, até 1 minuto
export const esperaParaReligar = n => [2000, 5000, 15000, 30000, 60000][Math.max(0, Math.min(4, Math.floor(Number(n) || 0)))];
// o "digitando…" (20/12/2026, estilo WhatsApp): enquanto alguém escreve numa conversa, a presença dele no canal
// "chat:online" leva { digitando: <id da conversa>, ate: <instante> } — cada aba manda de DIGITANDO_SINAL_MS em
// DIGITANDO_SINAL_MS, no máximo, e, parada a escrita (ou enviada a mensagem), manda a presença sem ele. O sinal vale até o
// `ate` (o relógio de quem escreve: com uma folga de um lado e um teto do outro, pra o relógio um pouco errado de um
// computador não deixar o aviso preso nem sumir na hora). O id da conversa não diz nada a quem não é dela (o banco não
// mostra a conversa a quem não participa)
export const DIGITANDO_MS = 6000;
export const DIGITANDO_SINAL_MS = 3000;
// quem está escrevendo em cada conversa (Map conversa → Set de e-mails), pelo presenceState() do canal: sem quem olha
export function quemDigita(estado, eu, agora = Date.now()) {
  const m = new Map(), meu = String(eu || '').toLowerCase();
  for (const [email, metas] of Object.entries(estado && typeof estado === 'object' ? estado : {})) {
    const e = String(email).toLowerCase();
    if (!e || e === meu) continue;
    for (const meta of Array.isArray(metas) ? metas : []) {
      const c = meta && typeof meta.digitando === 'string' && meta.digitando.length <= 80 ? meta.digitando : null;
      const ate = Number(meta && meta.ate);
      if (!c || !Number.isFinite(ate) || ate < agora - 1500 || ate > agora + DIGITANDO_MS + 9000) continue;
      if (!m.has(c)) m.set(c, new Set());
      m.get(c).add(e);
    }
  }
  return m;
}
// os mesmos que escrevem nas mesmas conversas (o sinal renovado de 3 em 3 s não muda nada na tela)
export function mesmoDigitando(a, b) {
  if (!(a instanceof Map) || !(b instanceof Map) || a.size !== b.size) return false;
  for (const [c, quem] of a) {
    const outro = b.get(c);
    if (!outro || outro.size !== quem.size || [...quem].some(e => !outro.has(e))) return false;
  }
  return true;
}
// o que a linha da conversa e o topo dela dizem: a dois, "digitando…"; no grupo, quem
export function textoDigitando(emails, { grupo = false } = {}) {
  const nomes = [...(emails || [])].map(nomeDe).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  if (!nomes.length) return '';
  if (!grupo) return 'digitando…';
  if (nomes.length === 1) return nomes[0] + ' está digitando…';
  if (nomes.length === 2) return nomes[0] + ' e ' + nomes[1] + ' estão digitando…';
  return nomes.length + ' pessoas estão digitando…';
}
// os avisos deste computador (o sininho do rodapé, 26/10/2026): o que está certo e o que falta, em palavras.
// permissao: a do navegador pro aviso do Windows ('granted', 'denied', 'default'; 'sem' = o navegador não tem), bipe: ligado
// neste computador, caiu: a ligação ao vivo caiu (o chat confere a cada minuto até ela voltar)
// app (20/12/2026, assets/js/aplicativo.js): o item do sistema como aplicativo ({ ok, opcional, texto, botao }, de textoDoApp);
// sem ele, os três de sempre
export function diagnosticoDosAvisos({ permissao = 'sem', bipe = true, caiu = false, app = null } = {}) {
  const windows = permissao === 'granted' ? { ok: true, texto: 'Ligado neste navegador.' }
    : permissao === 'denied' ? { ok: false, texto: 'Bloqueado neste navegador: clique no cadeado ao lado do endereço, em Notificações escolha Permitir e recarregue a tela.' }
      : permissao === 'default' ? { ok: false, texto: 'Ainda não ligado neste computador.', ligar: true }
        : { ok: false, texto: 'Este navegador não tem o aviso do Windows; fica só o bipe.' };
  return [
    { id: 'windows', titulo: 'Aviso do Windows', ...windows },
    { id: 'bipe', titulo: 'Bipe', ok: !!bipe, texto: bipe ? 'Ligado.' : 'Desligado: a mensagem nova não toca.' },
    { id: 'ligacao', titulo: 'Ligação com o chat', ok: !caiu, texto: caiu ? 'Caiu; está voltando sozinha. Enquanto isso, o chat confere a cada minuto.' : 'Ao vivo.' },
    ...(app && app.texto ? [{ id: 'app', titulo: 'O sistema como aplicativo', ok: !!app.ok, opcional: !!app.opcional, texto: app.texto, ...(app.botao ? { botao: app.botao } : {}) }] : [])
  ];
}
// o que o sininho do rodapé diz
export function rotuloDosAvisos({ permissao = 'sem', bipe = true } = {}) {
  if (permissao === 'denied') return 'Avisos bloqueados';
  if (permissao === 'default') return 'Ligar os avisos';
  if (permissao !== 'granted') return bipe ? 'Avisos: só o bipe' : 'Avisos desligados';
  return bipe ? 'Avisos ligados' : 'Avisos · sem bipe';
}
// quanto cada aba espera antes de avisar (uma aba só avisa cada mensagem): a da frente, nada; atrás, a que pode tocar o
// bipe vem antes da que não pode — e um tanto ao acaso, pras abas não empatarem
export const esperaDoAviso = ({ frente = false, somPronto = false, sorte = Math.random() } = {}) =>
  frente ? 0 : (somPronto ? 350 : 1600) + Math.floor(Math.max(0, Math.min(1, Number(sorte) || 0)) * 250);
// a mensagem na notificação: quem e o começo do texto (ou o arquivo)
export function textoDoAviso(c, m, eu, raiz = RAIZ) {
  const quem = nomeDe(m && m.autor);
  const corpo = m && m.texto ? semLinksDoSistema(m.texto, raiz).replace(/\s+/g, ' ').trim().slice(0, 140)
    : m && Array.isArray(m.anexos) && m.anexos.length ? 'Arquivo: ' + (m.anexos[0].nome || 'arquivo') + (m.anexos.length > 1 ? ' e mais ' + (m.anexos.length - 1) : '') : 'Mensagem nova';
  if (ehAvisos(c)) return { titulo: TITULO_AVISOS, corpo, quem };
  if (c && c.tipo === 'grupo') return { titulo: tituloDaConversa(c, eu), corpo: quem + ': ' + corpo, quem };
  return { titulo: quem, corpo, quem };
}
// a resposta (20/10/2026, pedido do Samuel: "marcar o que a pessoa falou no chat e responder, estilo whats"): o trecho da
// mensagem citada — o texto numa linha só, até MAX_TRECHO caracteres; sem texto, o arquivo pelo nome; a apagada; e a que
// ainda não chegou na tela (ausente)
export const MAX_TRECHO = 120;
export function trechoDaCitada(m, raiz = RAIZ) {
  if (!m) return { texto: 'Mensagem anterior', apagada: false, ausente: true };
  if (m.apagada_em) return { texto: 'Mensagem apagada', apagada: true, ausente: false };
  const t = [...semLinksDoSistema(m.texto || '', raiz).replace(/\s+/g, ' ').trim()];
  if (t.length) return { texto: t.length > MAX_TRECHO ? t.slice(0, MAX_TRECHO - 1).join('').trimEnd() + '…' : t.join(''), apagada: false, ausente: false };
  const arqs = (Array.isArray(m.anexos) ? m.anexos : []).filter(a => a && typeof a === 'object' && a.nome);
  if (!arqs.length) return { texto: 'Mensagem', apagada: false, ausente: false };
  return { texto: arqs.length > 1 ? arqs.length + ' arquivos' : (ehImagem(arqs[0].tipo) ? 'Imagem: ' : 'Arquivo: ') + arqs[0].nome, apagada: false, ausente: false };
}
// quem escreveu a citada: "Você" na minha
export const quemDaCitada = (m, eu) => (!m ? '' : String(m.autor || '').toLowerCase() === String(eu || '').toLowerCase() ? 'Você' : nomeDe(m.autor));

// ---------- mandar e apagar: a regra do chat, a da tela e a do cartão do assistente (assets/js/assistente-acoes.js) ----------
const COLUNAS_MSG = 'id, conversa_id, autor, texto, anexos, criada_em, apagada_em, responde_a, acao';
// enviarMensagem(sb, { id, conversaId, texto, anexos, respondeA }) → { mensagem } | { erro }: com o id gerado na tela —
// mandar de novo com o mesmo id não duplica (23505 = já tinha entrado: lê de volta). Quem manda e quando, o banco põe;
// respondeA = a mensagem citada (o banco só aceita uma da mesma conversa: outra, a resposta vai sem a citação)
export async function enviarMensagem(sb, { id, conversaId, texto = null, anexos = [], respondeA = null } = {}) {
  const an = Array.isArray(anexos) ? anexos.slice(0, MAX_ARQUIVOS) : [];
  const t = texto ? String(texto).slice(0, MAX_TEXTO) : null;
  if (!id || !conversaId) return { erro: 'Mensagem sem conversa.' };
  if (!t && !an.length) return { erro: 'Mensagem vazia.' };
  const linha = { id, conversa_id: conversaId, texto: t, anexos: an };
  if (respondeA) linha.responde_a = String(respondeA);
  let { data, error } = await sb.from('chat_mensagens').insert(linha).select(COLUNAS_MSG).single();
  if (error && error.code === '23505') ({ data, error } = await sb.from('chat_mensagens').select(COLUNAS_MSG).eq('id', id).single());
  if (error || !data) return { erro: 'A mensagem não foi.' };
  return { mensagem: data };
}
// apagarMensagem(sb, id, eu) → { mensagem } | { erro }: só a própria; o banco tira o texto e os arquivos da mensagem (os da
// pasta "chat", quem chama tira antes; o link do Drive aponta pro arquivo, que fica lá)
export async function apagarMensagem(sb, id, eu) {
  const { data, error } = await sb.from('chat_mensagens').update({ apagada_em: new Date().toISOString() }).eq('id', id).eq('autor', eu).select(COLUNAS_MSG).single();
  if (error || !data) return { erro: 'Não consegui apagar agora.' };
  return { mensagem: data };
}
// conversaDe(sb, destino, eu) → { id, nome } | { erro }: pra onde vai — { email } (a conversa a dois, que nasce se não
// existe), { grupo: 'escritorio' } (o grupo de todos) ou { grupo: nome } (entre os grupos de quem está na tela; sem grupo
// com esse nome, a pessoa do chat com esse nome)
export async function conversaDe(sb, destino, eu) {
  const d = destino || {};
  if (d.email) {
    const email = String(d.email).toLowerCase();
    if (email === String(eu || '').toLowerCase()) return { erro: 'não dá pra mandar pra você mesmo' };
    const { data, error } = await sb.rpc('chat_abrir_direta', { outro: email });
    if (error || !data) return { erro: /login/i.test(String((error && error.message) || '')) ? nomeDe(email) + ' não tem login no sistema' : 'não consegui abrir a conversa' };
    return { id: String(data), nome: nomeDe(email) };
  }
  const g = normal(d.grupo);
  if (!g) return { erro: 'sem destino' };
  if (g === 'escritorio') { try { await sb.rpc('chat_preparar'); } catch (e) { /* o grupo de todos já existe */ } }
  const { data, error } = await sb.rpc('chat_resumo');
  if (error) return { erro: 'não consegui ler as conversas' };
  const grupos = (data || []).filter(c => c && c.tipo === 'grupo' && !ehAvisos(c));   // a de avisos é só pra ler
  const parecidos = grupos.filter(c => normal(c.titulo).includes(g));
  const achado = g === 'escritorio' ? grupos.find(c => c.chave === 'escritorio') : grupos.find(c => normal(c.titulo) === g) || (parecidos.length === 1 ? parecidos[0] : null);
  if (achado) return { id: String(achado.conversa_id), nome: achado.chave === 'escritorio' ? 'Escritório' : achado.titulo || 'Grupo' };
  // não é grupo: alguém do chat com esse nome
  const { data: pessoas } = await sb.rpc('chat_pessoas');
  const p = (Array.isArray(pessoas) ? pessoas : []).map(x => (typeof x === 'string' ? x : x && x.email)).filter(Boolean).find(e => normal(nomeDe(e)) === g);
  if (p) return conversaDe(sb, { email: p }, eu);
  return { erro: 'você não está em nenhum grupo chamado "' + String(d.grupo).slice(0, 80) + '"' };
}

// ---------- os emojis (20/10/2026, pedido do Samuel; 07/12/2026, o painel do WhatsApp) ----------
// O catálogo — os grupos, o nome em português e as palavras da busca — mora em assets/js/emojis.js e só carrega quando o
// painel abre. Sem fonte de fora: sai o emoji do sistema (no Windows, o Segoe UI Emoji) — por isso nada além do Emoji 12
// (2019), e nenhuma bandeira de país (no Windows, saem duas letras)
export const MAX_RECENTES = 16;
// o mais comprido do catálogo tem 11 unidades do JavaScript (o beijo e o casal, com o ZWJ); o guardado vai até 16
const MAX_UNIDADES = 16;
// os usados por último (o mais recente primeiro, sem repetir)
export const recentesCom = (lista, emoji, max = MAX_RECENTES) => [emoji, ...(Array.isArray(lista) ? lista : []).filter(e => e !== emoji)].slice(0, max);
// o que estava guardado no navegador: só texto curto, sem repetir — o resto (guardado errado, outro formato) fica de fora
export function lerRecentes(guardado, max = MAX_RECENTES) {
  let l;
  try { l = JSON.parse(guardado || '[]'); } catch (e) { return []; }
  if (!Array.isArray(l)) return [];
  return [...new Set(l.filter(e => typeof e === 'string' && e.length > 0 && e.length <= MAX_UNIDADES && soEmojis(e, 1)))].slice(0, max);
}
// o emoji no lugar do cursor (ou da seleção) → { valor, cursor } — null se passar do limite da mensagem
export function inserirNoTexto(valor, ini, fim, emoji, max = MAX_TEXTO) {
  const v = String(valor == null ? '' : valor);
  const a = Math.max(0, Math.min(Number.isInteger(ini) ? ini : v.length, v.length)), b = Math.max(a, Math.min(Number.isInteger(fim) ? fim : a, v.length));
  const novo = v.slice(0, a) + emoji + v.slice(b);
  if (novo.length > max) return null;
  return { valor: novo, cursor: a + emoji.length };
}
// a mensagem é só emoji (até max, como no WhatsApp): sai maior, sem o balão. A pessoa com tom de pele, a família (o ZWJ), a
// bandeira e a tecla (#️⃣, 1️⃣: o número só vale com o desenho da tecla) contam como um
export function soEmojis(texto, max = 3) {
  const t = String(texto == null ? '' : texto).replace(/\s+/g, '');
  if (!t || t.length > 40) return false;
  if (!/^(?:[#*0-9]\ufe0f?\u20e3|\p{Extended_Pictographic}|\p{Emoji_Modifier}|\p{Regional_Indicator}|[\u200d\ufe0f])+$/u.test(t) || !/\p{Extended_Pictographic}|\p{Regional_Indicator}|\u20e3/u.test(t)) return false;
  let n;
  try { n = [...new Intl.Segmenter('pt', { granularity: 'grapheme' }).segment(t)].length; }
  catch (e) { n = (t.match(/\p{Extended_Pictographic}(?!\u200d)/gu) || []).length; }
  return n >= 1 && n <= max;
}

// ---------- as reações (07/12/2026, pedido do Samuel: "como é no whats e telegram") ----------
// Uma por pessoa em cada mensagem, como no WhatsApp: reagir de novo troca, e a mesma de novo tira. Quem grava é o banco, pela
// função chat_reagir (confere se a pessoa está na conversa e se é emoji; nos avisos do sistema, não); a tabela chat_reacoes
// guarda a tirada com o emoji nulo (ninguém apaga linha: o tempo real do Supabase não confere a regra de acesso no DELETE)
export const REACOES_RAPIDAS = Object.freeze([['👍', 'joinha'], ['❤️', 'coração'], ['😂', 'chorando de rir'], ['😮', 'surpreso'], ['😢', 'triste'], ['🙏', 'obrigado'], ['✅', 'feito']]);
// a reação que o banco aceita: um emoji só, até 16 caracteres (a conta do banco), sem letra nem espaço
export function reacaoValida(e) {
  if (typeof e !== 'string' || !e || /\s|[A-Za-z]/.test(e) || [...e].length > 16) return false;
  return soEmojis(e, 1);
}
// clicar numa reação: a mesma que eu já pus tira (null); outra troca
export const reacaoNova = (minha, emoji) => (minha && minha === emoji ? null : emoji);
// as reações de uma mensagem, juntas por emoji → [{ emoji, n, quem: [e-mails, na ordem em que reagiram], minha }]: a mais usada
// primeiro (no empate, a que veio antes); a tirada (emoji nulo) fica de fora
export function resumoDasReacoes(lista, eu) {
  const euMin = String(eu || '').toLowerCase(), grupos = new Map();
  [...(Array.isArray(lista) ? lista : [])].filter(r => r && r.emoji && r.email)
    .sort((a, b) => String(a.em || '').localeCompare(String(b.em || '')))
    .forEach(r => {
      const g = grupos.get(r.emoji) || { emoji: r.emoji, n: 0, quem: [], minha: false, ordem: grupos.size };
      const quem = String(r.email).toLowerCase();
      if (g.quem.includes(quem)) return;
      g.n++; g.quem.push(quem); if (quem === euMin) g.minha = true;
      grupos.set(r.emoji, g);
    });
  return [...grupos.values()].sort((a, b) => b.n - a.n || a.ordem - b.ordem).map(({ ordem, ...g }) => g);
}
// quem reagiu, em palavras: "Você", "Thalia e você", "Thalia, Vitória e Adaini", "Thalia, Vitória, Adaini e mais 2"
export function quemReagiu(quem, eu) {
  const euMin = String(eu || '').toLowerCase(), lista = Array.isArray(quem) ? quem : [];
  const nomes = [...lista.filter(e => e !== euMin).map(nomeDe), ...(lista.includes(euMin) ? ['você'] : [])];
  if (!nomes.length) return '';
  const frase = nomes.length === 1 ? nomes[0] : nomes.length <= 4 ? nomes.slice(0, -1).join(', ') + ' e ' + nomes[nomes.length - 1]
    : nomes.slice(0, 3).join(', ') + ' e mais ' + (nomes.length - 3);
  return frase.charAt(0).toUpperCase() + frase.slice(1);
}

// ---------- a mensagem que vira tarefa (20/12/2026) ----------
// O que a Nova tarefa abre preenchido: o título é a primeira linha do texto, até MAX_TITULO_TAREFA letras, e a data escrita
// no fim dela ("Ver a guia do DAS até sexta?") vira o prazo, pela regra da Agenda (dataNoFim; sem data, a Nova tarefa põe
// hoje); a descrição leva de quem, de onde e quando, a mensagem inteira e os arquivos pelo nome (o arquivo fica na conversa);
// quem cuida é quem clica, ou, na minha mensagem numa conversa a dois, o outro (é o pedido que eu fiz a ele); quem saiu
// da equipe nunca; o setor é o dessa pessoa (o das Notícias), senão o da tela. Tudo dá pra mudar no formulário.
// Nos avisos do sistema e na mensagem apagada, não (null).
export const MAX_TITULO_TAREFA = 120;
export function cortarTitulo(t, max = MAX_TITULO_TAREFA) {
  const s = String(t == null ? '' : t).replace(/\s+/g, ' ').trim();
  if (s.length <= max) return s;
  const corte = s.slice(0, max - 1);
  const esp = corte.lastIndexOf(' ');
  return (esp > max * 0.6 ? corte.slice(0, esp) : corte).replace(/[\s,;:.\-–—]+$/, '') + '…';
}
const quandoDaMensagem = iso => {
  const d = new Date(iso);
  return !iso || isNaN(d) ? '' : pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + '/' + d.getFullYear() + ' às ' + pad(d.getHours()) + 'h' + pad(d.getMinutes());
};
export function tarefaDaMensagem(m, { conversa = null, eu = '', hoje = '', setorDaTela = 'geral' } = {}) {
  if (!m || m.apagada_em || m.autor === AUTOR_SISTEMA || ehAvisos(conversa)) return null;
  const euMin = String(eu || '').toLowerCase();
  const texto = String(m.texto == null ? '' : m.texto).replace(/\r\n?/g, '\n').trim();
  const arqs = (Array.isArray(m.anexos) ? m.anexos : []).filter(a => a && typeof a.nome === 'string' && a.nome.trim());
  if (!texto && !arqs.length) return null;
  const primeira = texto.split('\n').map(l => l.replace(/\s+/g, ' ').trim()).find(Boolean) || '';
  let base = primeira, prazo = null;
  const d = primeira ? dataNoFim(primeira, hoje) : null;
  if (d && d.titulo) { base = d.titulo; prazo = d.data; }
  let titulo = comMaiuscula(cortarTitulo(base));
  if (!titulo) titulo = arqs.length === 1 ? 'Ver o arquivo ' + cortarTitulo(arqs[0].nome, 90) : 'Ver os ' + arqs.length + ' arquivos';
  // quem cuida: a minha mensagem numa conversa a dois é o pedido que eu fiz ao outro
  const minha = String(m.autor || '').toLowerCase() === euMin;
  const outro = outroDa(conversa, euMin);
  const candidato = minha && outro ? String(outro).toLowerCase() : euMin;
  const nomeCand = nomePorEmail(candidato);
  const quem = nomeCand && !saiuDaEquipe(nomeCand) ? candidato : euMin;
  const responsavel = nomePorEmail(quem) || '';
  const setor = (SETORES_POR_EMAIL[quem] || [])[0] || setorDaTela || 'geral';
  // de onde veio
  // (na conversa a dois, "na conversa com" só quando a mensagem é minha: a do outro já diz com quem foi)
  const onde = !conversa ? '' : conversa.tipo === 'direta' ? (outro && minha ? ', na conversa com ' + nomeDe(outro) : '') : ', no grupo ' + (String(conversa.titulo || '').trim() || 'do chat');
  const quando = quandoDaMensagem(m.criada_em);
  const linhas = ['Mensagem de ' + nomeDe(m.autor) + ' no chat' + onde + (quando ? ', em ' + quando : '') + ':'];
  if (texto) linhas.push(texto);
  if (arqs.length) linhas.push((arqs.length === 1 ? 'Arquivo na mensagem: ' : 'Arquivos na mensagem: ') + arqs.map(a => a.nome.trim()).join(', ') + ' (na conversa).');
  return { titulo, descricao: linhas.join('\n'), prazo, responsavel, setor };
}
// o aviso depois de criar: o dia pelo texto da busca geral ("hoje", "sexta-feira, 25/12, que é feriado"), e de quem,
// quando é de outra pessoa
export function textoDaTarefaFeita(tipo, n, feita, { eu = '', textoDoDia = null, hoje = '', feriado = null } = {}) {
  if (tipo === 'rotina') return 'Virou uma rotina.';
  if (tipo === 'recorrente') return 'Virou uma tarefa recorrente.';
  const k = Math.max(1, Math.round(Number(n) || 1));
  if (k > 1) return 'Virou ' + k + ' tarefas, uma por empresa.';
  const f = feita || {};
  const dia = f.prazo && typeof textoDoDia === 'function' ? textoDoDia(f.prazo, hoje) + (typeof feriado === 'function' && feriado(f.prazo) ? ', que é feriado' : '') : '';
  // "da" ou "do" como a Agenda (doDa): o Samuel e o Diego levam "do"
  const doDa = nome => (['samuel', 'diego'].includes(normal(nome)) ? 'do ' : 'da ') + nome;
  const deQuem = f.responsavel && f.responsavel !== nomePorEmail(eu) ? (f.responsavel === 'Ambos' ? ', pros dois sócios' : ', na agenda ' + doDa(f.responsavel)) : '';
  return 'Virou tarefa' + (dia ? ' pra ' + dia : '') + deQuem + '.';
}

// ---------- os ícones (traço, como os do balão) ----------
const SVG = d => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + d + '</svg>';
const ICONE = {
  voltar: SVG('<path d="M15 18l-6-6 6-6"/>'),
  clipe: SVG('<path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"/>'),
  carinha: SVG('<circle cx="12" cy="12" r="10"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><path d="M9 9h.01M15 9h.01"/>'),
  enviar: SVG('<path d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z"/>'),
  mais: SVG('<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>'),
  sino: SVG('<path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/>'),
  sinoMudo: SVG('<path d="M13.73 21a2 2 0 0 1-3.46 0M18.63 13A17.89 17.89 0 0 1 18 8M6.26 6.26A5.86 5.86 0 0 0 6 8c0 7-3 9-3 9h14M18 8a6 6 0 0 0-9.33-5M1 1l22 22"/>'),
  alfinete: SVG('<path d="M9 4h6l-1 6 3.5 3.5V15h-11v-1.5L10 10 9 4z"/><path d="M12 15v5.5"/>'),
  grupo: SVG('<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>'),
  arquivo: SVG('<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/>'),
  x: SVG('<path d="M18 6L6 18M6 6l12 12"/>'),
  predio: SVG('<path d="M3 21h18M5 21V7l7-4 7 4v14M9 9h1M14 9h1M9 13h1M14 13h1M9 17h1M14 17h1"/>')
};

// ============================================================
// montarChatEquipe({ supabase, email, el, ctl }) — monta a aba no lugar dela (el) e devolve o que o painel chama:
// { aoMostrar({ foco }), aoEsconder(), status() }. ctl vem do balão (assets/js/assistente.js): ativa(), mostrar(),
// contador(n), status(), avisar(msg), anunciar(t), largo()
// ============================================================
export function montarChatEquipe({ supabase, email, el, ctl }) {
  const eu = String(email || '').toLowerCase();
  const celular = ehCelular();
  const chaveAba = 'mr_chat:' + eu;
  const lerAba = () => { try { return JSON.parse(sessionStorage.getItem(chaveAba) || 'null') || {}; } catch (e) { return {}; } };
  const guardarAba = () => { try { sessionStorage.setItem(chaveAba, JSON.stringify({ aberta: st.aberta, vista: st.vista })); } catch (e) { /* sem armazenamento */ } };
  const salvo = lerAba();
  const st = {
    convs: new Map(), pessoas: [], online: new Set(), aberta: typeof salvo.aberta === 'string' ? salvo.aberta : null,
    vista: ['lista', 'conversa', 'novo', 'grupo'].includes(salvo.vista) ? salvo.vista : 'lista',
    msgs: [], membros: [], temAntigas: false, carregando: false, pendentes: [], busca: '', achadas: null, lidoAoAbrir: null,
    pronto: false, erro: '', caiu: false, confirmarApagar: null, menu: false, emojis: false, abaEmoji: null, respondendo: null,
    painelAvisos: false, teste: null,
    // as reações (07/12/2026): a mensagem com a barra do "Reagir" aberta; a do painel inteiro aberto pra reagir (o "+"); a busca
    reagindo: null, emojiPara: null, buscaEmoji: '',
    // o "digitando…" (20/12/2026): a presença lida por último e quem está escrevendo em cada conversa (quemDigita)
    presenca: {}, presencaLida: false, digitando: new Map(),
    // a tarefa que vai junto na mensagem (20/12/2026, o "Falar no chat" da tarefa): { sis, info } — a barra em cima da caixa
    junto: null
  };
  const urls = new Map();   // os links assinados dos arquivos (valem 1 hora)
  const citadas = new Map();   // as mensagens citadas que não estão na página aberta (null = não achou)
  // as reações das mensagens lidas: id da mensagem → Map(e-mail → { emoji, em }). reacoesOk: null até a sondagem do começo
  // (sondarReacoes), true com a tabela no banco; sem ela (ou com a leitura que recusa), falso, e a tela segue sem as reações
  const reacoes = new Map();
  let reacoesOk = null;
  const avisa = (nome, detail) => { try { window.dispatchEvent(new CustomEvent(nome, { detail })); } catch (e) { /* fora do navegador */ } };
  const espera = ms => new Promise(r => setTimeout(r, ms));
  const novoId = () => (crypto && crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g, () => Math.floor(Math.random() * 16).toString(16)));

  // ---------- o lugar ----------
  el.classList.add('ch-raiz');
  el.innerHTML =
    '<div class="ch-col ch-col-lista">'
    + '<div class="ch-ativar" hidden><p>Quer o aviso do Windows quando chegar mensagem da equipe com o sistema atrás de outra janela?</p>'
    + '<div class="ch-ativar-botoes"><button type="button" class="as-botao as-botao-pri" data-ch="ativar">Ativar avisos</button><button type="button" class="as-botao as-botao-link" data-ch="agora-nao">Agora não</button></div></div>'
    + '<div class="ch-busca"><input type="search" maxlength="80" placeholder="Buscar pessoa, grupo ou mensagem" aria-label="Buscar pessoa, grupo ou mensagem"></div>'
    + '<div class="ch-rolar ch-rolar-lista"><ul class="ch-conversas"></ul><div class="ch-achadas" hidden></div></div>'
    + '<div class="ch-pa" id="ch-avisos-painel" role="region" aria-label="Avisos deste computador" hidden></div>'
    + '<div class="ch-rodape"><button type="button" class="ch-rodape-btn" data-ch="novo-grupo">' + ICONE.grupo + '<span>Novo grupo</span></button>'
    + '<button type="button" class="ch-rodape-btn" data-ch="avisos" aria-expanded="false" aria-controls="ch-avisos-painel" title="Ver e testar os avisos deste computador: o bipe e o aviso do Windows">'
    + ICONE.sino + '<span class="ch-avisos-txt"></span></button></div>'
    + '</div>'
    + '<div class="ch-col ch-col-conversa">'
    + '<div class="ch-vazio-dir"><p>Escolha uma conversa ao lado.</p></div>'
    + '<div class="ch-vista ch-v-conversa" hidden>'
    + '<div class="ch-cab"><button type="button" class="ch-icone ch-voltar" data-ch="voltar" aria-label="Voltar às conversas" title="Voltar às conversas">' + ICONE.voltar + '</button>'
    + '<div class="ch-cab-quem"><b></b><small></small></div>'
    + '<div class="ch-menu-lugar"><button type="button" class="ch-icone" data-ch="menu" aria-haspopup="true" aria-expanded="false" aria-label="Mais opções da conversa" title="Mais opções">' + ICONE.mais + '</button>'
    + '<div class="ch-menu" hidden></div></div></div>'
    + '<div class="ch-rolar ch-msgs" role="log" aria-live="off" aria-label="Mensagens"></div>'
    + '<div class="ch-pendentes" hidden></div>'
    + '<div class="ch-erro" role="alert" hidden></div>'
    + '<div class="ch-feito" role="status" hidden></div>'
    + '<div class="ch-respondendo" hidden></div>'
    + '<div class="ch-junto" hidden></div>'
    + '<form class="ch-entrada"><div class="ch-emojis" role="dialog" aria-label="Emojis" hidden></div>'
    + '<label class="ch-icone ch-clipe" title="Anexar arquivo (até 25 MB cada)"><input type="file" multiple hidden aria-label="Anexar arquivo">' + ICONE.clipe + '</label>'
    + '<button type="button" class="ch-icone ch-emoji-btn" data-ch="emojis" aria-haspopup="dialog" aria-expanded="false" aria-label="Emojis" title="Emojis">' + ICONE.carinha + '</button>'
    + '<textarea rows="1" maxlength="' + MAX_TEXTO + '" data-no-autogrow placeholder="Escreva uma mensagem…" aria-label="Mensagem" title="Enter envia; Shift+Enter quebra a linha"></textarea>'
    + '<button type="submit" class="as-enviar ch-enviar" aria-label="Enviar">' + ICONE.enviar + '</button></form>'
    + '<div class="ch-so-ler" hidden>' + ICONE.sino + '<span>Aqui chegam os avisos do sistema pra você; não dá pra responder. Pra ficar sem o bipe e o aviso do Windows, silencie no menu ⋯ do alto.</span></div>'
    + '</div>'
    + '<div class="ch-vista ch-v-novo" hidden>'
    + '<div class="ch-cab"><button type="button" class="ch-icone ch-voltar" data-ch="voltar" aria-label="Voltar às conversas" title="Voltar">' + ICONE.voltar + '</button><div class="ch-cab-quem"><b>Novo grupo</b><small>O nome e quem entra</small></div></div>'
    + '<div class="ch-rolar ch-form"><label class="ch-campo">Nome do grupo<input type="text" maxlength="60" data-ch="nome-grupo" placeholder="Ex.: Fiscal e DP"></label>'
    + '<fieldset class="ch-quem"><legend>Quem entra</legend><div class="ch-quem-lista"></div></fieldset>'
    + '<div class="ch-form-botoes"><button type="button" class="as-botao as-botao-pri" data-ch="criar-grupo">Criar grupo</button></div><div class="ch-erro" role="alert" hidden></div></div>'
    + '</div>'
    + '<div class="ch-vista ch-v-grupo" hidden>'
    + '<div class="ch-cab"><button type="button" class="ch-icone ch-voltar" data-ch="voltar-conversa" aria-label="Voltar à conversa" title="Voltar à conversa">' + ICONE.voltar + '</button><div class="ch-cab-quem"><b></b><small></small></div></div>'
    + '<div class="ch-rolar ch-form ch-grupo-corpo"></div>'
    + '</div>'
    + '</div>';
  const q = s => el.querySelector(s);
  const colLista = q('.ch-col-lista'), colConversa = q('.ch-col-conversa');
  const ul = q('.ch-conversas'), achadasEl = q('.ch-achadas'), busca = q('.ch-busca input'), ativarEl = q('.ch-ativar');
  const vConversa = q('.ch-v-conversa'), vNovo = q('.ch-v-novo'), vGrupo = q('.ch-v-grupo'), vazioDir = q('.ch-vazio-dir');
  const msgsEl = q('.ch-msgs'), ta = q('.ch-entrada textarea'), arquivoInput = q('.ch-clipe input'), pendEl = q('.ch-pendentes'), erroEl = q('.ch-v-conversa .ch-erro');
  const cabNome = q('.ch-v-conversa .ch-cab-quem b'), cabSub = q('.ch-v-conversa .ch-cab-quem small'), menuBtn = q('[data-ch="menu"]'), menuEl = q('.ch-menu');
  const emojiBtn = q('[data-ch="emojis"]'), emojisEl = q('.ch-emojis'), respEl = q('.ch-respondendo'), juntoEl = q('.ch-junto');
  const formEl = q('.ch-entrada'), soLerEl = q('.ch-so-ler'), feitoEl = q('.ch-v-conversa .ch-feito');
  let feitoTimer = null;   // o aviso da mensagem que virou tarefa some sozinho
  if (celular) q('[data-ch="avisos"]').hidden = true;
  // a conversa de avisos é só pra ler: no lugar da caixa, a nota
  const soLer = () => ehAvisos(conv(st.aberta));
  function aplicarSoLer() {
    const so = soLer();
    formEl.hidden = so; soLerEl.hidden = !so;
    if (so) { pendEl.hidden = true; respEl.hidden = true; fecharEmojis(); }
  }

  // duas colunas com o painel aumentado (a lista ao lado da conversa); uma só no painel pequeno e no celular
  const duas = () => el.clientWidth >= 600;
  function aplicarColunas() {
    const d = duas();
    el.classList.toggle('ch-duas', d);
    if (d) { colLista.hidden = false; colConversa.hidden = false; }
    else { colLista.hidden = st.vista !== 'lista'; colConversa.hidden = st.vista === 'lista'; }
    vConversa.hidden = st.vista !== 'conversa';
    vNovo.hidden = st.vista !== 'novo';
    vGrupo.hidden = st.vista !== 'grupo';
    vazioDir.hidden = !d || st.vista !== 'lista';
  }
  try { new ResizeObserver(() => aplicarColunas()).observe(el); } catch (e) { /* sem ResizeObserver: uma coluna */ }

  // ---------- o que vem do banco ----------
  const conv = id => st.convs.get(id) || null;
  const minhaConversaCom = email => [...st.convs.values()].find(c => c.tipo === 'direta' && outroDa(c, eu) === email) || null;
  function contar() {
    const n = naoLidasTotal(st.convs.values(), marcadas());
    try { ctl.contador(n); } catch (e) { /* sem balão */ }
    // o número no título da aba do navegador, como o Beep piscando, e no ícone do sistema instalado como aplicativo
    // (20/12/2026, aplicativo.js: sem o aplicativo, o navegador não mostra)
    marcarNoIcone(n);
    const base = document.title.replace(/^\(\d+\+?\)\s/, '');
    const novo = (n ? '(' + (n > 99 ? '99+' : n) + ') ' : '') + base;
    if (document.title !== novo) document.title = novo;
  }
  async function sincronizar({ avisar = false } = {}) {
    let data, error;
    try { ({ data, error } = await supabase.rpc('chat_resumo')); } catch (e) { error = e; }
    if (error || !Array.isArray(data)) { if (!st.pronto) { st.erro = 'Não consegui abrir o chat agora.'; desenharLista(); } return false; }
    const antes = st.convs;
    // a conversa que acabou de aparecer (o grupo que alguém criou, a de avisos no primeiro aviso) fica marcada uns segundos: a
    // mensagem dela que chegar pelo tempo real já está contada no número que veio do banco
    const recem = st.pronto ? Date.now() : 0;
    st.convs = new Map(data.filter(r => r && r.conversa_id).map(r => [r.conversa_id, { ...r, membros: Array.isArray(r.membros) ? r.membros : [],
      ...(recem && !antes.has(r.conversa_id) ? { _recem: recem } : {}) }]));
    st.erro = '';
    // o que chegou sem o tempo real (a conexão caiu, o computador dormiu): avisa o que é novo
    if (avisar && st.pronto) {
      st.convs.forEach(c => {
        const a = antes.get(c.conversa_id), novas = (c.nao_lidas || 0) - (a ? a.nao_lidas || 0 : 0);
        if (novas > 0 && c.ultima_autor && c.ultima_autor !== eu && !vendo(c.conversa_id))
          avisarDe(c, { id: c.conversa_id + ':' + c.ultima_em, autor: c.ultima_autor, texto: novas > 1 ? novas + ' mensagens novas' : c.ultima_texto, anexos: c.ultima_anexos ? [{ nome: 'arquivo' }] : [] });
      });
    }
    st.pronto = true;
    // a fixada e a marcada de conversa que não é mais minha (saí do grupo) saem das listas guardadas
    if (st.convs.size) {
      const tem = id => st.convs.has(id), f = fixadas(), mk = marcadas();
      if (f.some(id => !tem(id))) gravarIds(CHAVE_FIXADAS, f.filter(tem));
      if (mk.some(id => !tem(id))) gravarIds(CHAVE_MARCADAS, mk.filter(tem));
    }
    if (st.aberta && !st.convs.has(st.aberta)) { st.aberta = null; if (st.vista === 'conversa' || st.vista === 'grupo') st.vista = 'lista'; guardarAba(); }
    desenharLista(); contar();
    if (st.aberta && st.vista === 'conversa') { desenharCabecalho(); if (vendo(st.aberta) && (conv(st.aberta) || {}).nao_lidas) recarregarAberta(); }
    try { ctl.status(); } catch (e) { /* sem balão */ }
    return true;
  }
  async function carregarPessoas() {
    try { const { data, error } = await supabase.rpc('chat_pessoas'); if (!error && Array.isArray(data)) st.pessoas = data.map(x => String(typeof x === 'string' ? x : (x && (x.chat_pessoas || x.email)) || '').toLowerCase()).filter(Boolean); }
    catch (e) { /* a lista sai só com as conversas */ }
  }
  const COLS = COLUNAS_MSG;
  const porData = (a, b) => String(a.criada_em || '').localeCompare(String(b.criada_em || ''));
  async function carregarMensagens(id, { antesDe } = {}) {
    let qy = supabase.from('chat_mensagens').select(COLS).eq('conversa_id', id);
    if (antesDe) qy = qy.lt('criada_em', antesDe);
    const { data, error } = await qy.order('criada_em', { ascending: false }).limit(50);
    if (error) throw new Error('Não consegui ler as mensagens agora.');
    return (data || []).filter(m => m && m.conversa_id === id).sort(porData);
  }
  async function carregarMembros(id) {
    const { data, error } = await supabase.from('chat_membros').select('conversa_id, email, lido_ate, silenciada').eq('conversa_id', id);
    if (!error && Array.isArray(data)) st.membros = data.filter(m => m.conversa_id === id);
  }

  // ---------- quem está vendo o quê ----------
  const naFrente = () => document.visibilityState === 'visible' && (typeof document.hasFocus !== 'function' || document.hasFocus());
  const conversaNaTela = id => { try { return ctl.ativa() && st.vista === 'conversa' && st.aberta === id; } catch (e) { return false; } };
  const vendo = id => conversaNaTela(id) && naFrente();

  // ---------- os avisos ----------
  // o bipe ligado ou não fica neste navegador. 26/10/2026: a chave nova, ligada pra todo mundo — com a de antes
  // (mr_chat_som), um clique no sininho do rodapé desligava o bipe sem querer; agora o sininho abre o painel dos avisos e o
  // bipe liga e desliga só lá, com o nome escrito
  const CHAVE_AVISADAS = 'mr_chat_avisadas:' + eu, CHAVE_BIPE = 'mr_chat_bipe:' + eu, CHAVE_ATIVAR = 'mr_chat_ativar:' + eu;
  const lerLocal = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const gravarLocal = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* sem armazenamento */ } };
  try { localStorage.removeItem('mr_chat_som:' + eu); } catch (e) { /* sem armazenamento */ }
  const somLigado = () => lerLocal(CHAVE_BIPE) !== 'nao';
  // as fixadas no alto da lista e as marcadas como não lidas (20/12/2026): só neste navegador; a outra aba acompanha
  const CHAVE_FIXADAS = 'mr_chat_fixadas:' + eu, CHAVE_MARCADAS = 'mr_chat_marcadas:' + eu;
  const fixadas = () => lerIds(lerLocal(CHAVE_FIXADAS), MAX_FIXADAS * 4);
  const marcadas = () => lerIds(lerLocal(CHAVE_MARCADAS));
  const gravarIds = (k, ids) => gravarLocal(k, JSON.stringify(ids));
  function tirarMarca(id) {
    const mk = marcadas();
    if (mk.includes(id)) { gravarIds(CHAVE_MARCADAS, mk.filter(x => x !== id)); contar(); }
  }
  window.addEventListener('storage', ev => { if (ev.key === CHAVE_FIXADAS || ev.key === CHAVE_MARCADAS) { desenharLista(); contar(); } });
  // uma aba avisa por mensagem: quem chega primeiro marca (a da frente não espera; as outras esperam um pouco)
  async function reivindicar(id, atraso) {
    if (atraso) await espera(atraso);
    const tentar = () => {
      let lst = [];
      try { lst = JSON.parse(lerLocal(CHAVE_AVISADAS) || '[]'); } catch (e) { lst = []; }
      if (!Array.isArray(lst)) lst = [];
      if (lst.includes(id)) return false;
      lst.push(id); gravarLocal(CHAVE_AVISADAS, JSON.stringify(lst.slice(-300)));
      return true;
    };
    try { if (navigator.locks && navigator.locks.request) return await navigator.locks.request('mr_chat_avisos:' + eu, () => tentar()); } catch (e) { /* sem Web Locks */ }
    return tentar();
  }
  let audio = null;
  const destravarSom = () => { try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); if (audio.state === 'suspended') audio.resume().catch(() => {}); } catch (e) { audio = null; } };
  ['pointerdown', 'keydown'].forEach(t => document.addEventListener(t, destravarSom, { once: true, capture: true, passive: true }));
  // o som pronto pra tocar: o áudio já ligado, ou a tela já recebeu um clique ou uma tecla (aí o navegador deixa ligar)
  const somPronto = () => {
    if (audio && audio.state === 'running') return true;
    try { return !!(navigator.userActivation && navigator.userActivation.hasBeenActive); } catch (e) { return false; }
  };
  // o bipe (as notas e o volume em BIPE, lá em cima); diz se vai soar
  function bipe() {
    if (celular || !somLigado()) return false;
    const pronto = somPronto();
    avisa('mr:chat-aviso', { tipo: 'bipe', som: pronto });
    try {
      destravarSom();
      if (!audio) return false;
      const t = audio.currentTime + 0.02;
      BIPE.notas.forEach(([f, ini, dur]) => {
        const o = audio.createOscillator(), g = audio.createGain();
        o.type = BIPE.onda; o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, t + ini);
        g.gain.exponentialRampToValueAtTime(BIPE.volume, t + ini + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, t + ini + dur);
        o.connect(g); g.connect(audio.destination);
        o.start(t + ini); o.stop(t + ini + dur + 0.03);
      });
      return pronto;
    } catch (e) { return false; }
  }
  // a permissão do navegador pro aviso do Windows ('sem' no celular e no navegador que não tem)
  const permissaoAgora = () => (celular || typeof Notification === 'undefined' ? 'sem' : Notification.permission);
  const podeNotificar = () => permissaoAgora() === 'granted';
  // o aviso do Windows (a notificação do navegador), sempre com o som dele: clicar abre a conversa nesta aba
  function notificar(c, m) {
    if (!podeNotificar()) return false;
    const { titulo, corpo } = textoDoAviso(c, m, eu);
    try {
      const n = new Notification(titulo, { body: corpo, tag: 'mr-chat-' + c.conversa_id, renotify: true, silent: false });
      n.onclick = () => { try { window.focus(); } catch (e) { /* foco */ } abrirConversa(c.conversa_id, { mostrar: true }); try { n.close(); } catch (e) { /* já fechou */ } };
      avisa('mr:chat-aviso', { tipo: 'notificacao', conversa: c.conversa_id, titulo, corpo });
      return true;
    } catch (e) { return false; }
  }
  // a mensagem de outra pessoa que ninguém está vendo: o bipe; na tela da frente, o recado; atrás, o aviso do Windows junto
  // (a regra em comoAvisar, lá em cima)
  function avisarDe(c, m) {
    if (!c || c.silenciada) return;
    avisa('mr:chat-mensagem', { conversa: c.conversa_id, autor: m.autor });
    const frente = naFrente();
    reivindicar(String(m.id), esperaDoAviso({ frente, somPronto: somPronto() })).then(ganhou => {
      if (!ganhou) return;
      const plano = comoAvisar({ frente, celular, somLigado: somLigado(), podeNotificar: podeNotificar() });
      if (plano.bipe) bipe();
      if (plano.notificacao) notificar(c, m);
      if (plano.recado) {
        let aberto = false;
        try { aberto = ctl.ativa(); } catch (e) { aberto = false; }
        if (!aberto) {
          const { titulo, corpo } = textoDoAviso(c, m, eu);
          // o aviso do sistema traz o botão dele (abrir a admissão, a tarefa…); a mensagem de alguém, "Responder"
          const acao = acaoDoAviso(m);
          const botao = acao ? { rotulo: acao.rotulo, acao: () => irPara(acao.href) }
            : { rotulo: ehAvisos(c) ? 'Ver o aviso' : 'Responder', acao: () => abrirConversa(c.conversa_id, { mostrar: true }) };
          try { ctl.avisar({ html: '<p><b>' + escapeHtml(titulo) + '</b><br>' + escapeHtml(corpo) + '</p>', botoes: [botao], ms: 12000 }); } catch (e) { /* sem balão */ }
        }
      }
    }).catch(() => {});
  }
  // o botão do aviso (no recado da carinha): abre a tela nesta aba, como o link da mensagem
  const irPara = href => { try { window.location.assign(href); } catch (e) { /* fora do navegador */ } };
  // ---------- os avisos deste computador: o sininho do rodapé (26/10/2026) ----------
  // o que está ligado e o que falta (diagnosticoDosAvisos, lá em cima) e o teste: o bipe e um aviso do Windows agora; a
  // pessoa diz o que viu e ouviu, e o painel diz o que fazer
  const painelEl = q('.ch-pa'), avisosBtn = q('[data-ch="avisos"]');
  const navegador = () => { try { return /Edg\//.test(navigator.userAgent) ? 'Microsoft Edge' : 'Google Chrome'; } catch (e) { return 'navegador'; } };
  const noWindows = () => { try { return /Windows/.test(navigator.userAgent); } catch (e) { return false; } };
  function desenharAvisos() {
    const t = q('.ch-avisos-txt');
    const permissao = permissaoAgora();
    if (t) t.textContent = celular ? '' : rotuloDosAvisos({ permissao, bipe: somLigado() });
    if (avisosBtn) avisosBtn.classList.toggle('ch-falta', !celular && (permissao !== 'granted' || !somLigado()));
    ativarEl.hidden = celular || permissao !== 'default' || lerLocal(CHAVE_ATIVAR) === diaDeHoje();
    desenharPainelAvisos();
  }
  const botaoPa = (ch, rotulo, pri) => '<button type="button" class="as-botao' + (pri ? ' as-botao-pri' : '') + '" data-ch="' + ch + '">' + escapeHtml(rotulo) + '</button>';
  function htmlDoTeste() {
    const t = st.teste, nav = navegador();
    if (!t) return '<p>Toca o bipe e manda um aviso do Windows de teste agora, pra conferir este computador.</p>'
      + '<div class="ch-pa-botoes">' + botaoPa('avisos-testar', 'Testar o aviso', true) + '</div>';
    if (!t.bipe && !t.aviso) return '<p class="ch-pa-forte">Nada pra testar: o bipe está desligado e o aviso do Windows não está ligado neste computador.</p>';
    let h = '<p>' + (t.bipe && t.aviso ? 'Tocou o bipe e foi um aviso do Windows de teste' : t.bipe ? 'Tocou o bipe' : 'Foi um aviso do Windows de teste')
      + (t.aviso ? ' (ele aparece no canto da tela, embaixo à direita)' : '') + '.</p>';
    if (t.erro) h += '<p class="ch-pa-forte">O ' + nav + ' não conseguiu mostrar o aviso.</p>';
    if (!t.resposta) {
      const respostas = t.bipe && t.aviso ? [['teste-tudo', 'Ouvi e vi'], ['teste-sem-aviso', 'Não vi o aviso'], ['teste-sem-bipe', 'Não ouvi o bipe']]
        : t.bipe ? [['teste-tudo', 'Ouvi'], ['teste-sem-bipe', 'Não ouvi']] : [['teste-tudo', 'Vi'], ['teste-sem-aviso', 'Não vi']];
      return h + '<p>' + (t.bipe && t.aviso ? 'Ouviu o bipe e viu o aviso?' : t.bipe ? 'Ouviu o bipe?' : 'Viu o aviso?') + '</p>'
        + '<div class="ch-pa-botoes">' + respostas.map(([ch, r]) => botaoPa(ch, r)).join('') + '</div>';
    }
    if (t.resposta === 'tudo') h += '<p class="ch-pa-forte">' + (t.bipe && t.aviso ? 'Tudo certo neste computador: a mensagem nova toca e, com o sistema atrás de outra janela, aparece o aviso do Windows.'
      : t.bipe ? 'O bipe funciona. Falta ligar o aviso do Windows (acima).' : 'O aviso do Windows funciona. O bipe está desligado (acima).') + '</p>';
    else if (t.resposta === 'sem-aviso') h += '<p class="ch-pa-forte">O Windows está escondendo os avisos do ' + nav + '.</p>'
      + '<p>Em Configurações › Sistema › Notificações: deixe as notificações ligadas, ligue o ' + nav + ' (com as faixas e o som) e desligue o Não incomodar. Depois, teste de novo.</p>'
      + (noWindows() ? '<p><a href="ms-settings:notifications">Abrir as notificações do Windows</a></p>' : '');
    else if (t.resposta === 'sem-bipe') h += '<p class="ch-pa-forte">O som do ' + nav + ' não está saindo neste computador.</p>'
      + '<p>Confira o ' + nav + ' no Mixer de volume do Windows e se a aba do sistema não está sem som (botão direito na aba). Depois, teste de novo.</p>'
      + (noWindows() ? '<p><a href="ms-settings:apps-volume">Abrir o Mixer de volume</a></p>' : '');
    return h + '<div class="ch-pa-botoes">' + botaoPa('avisos-testar', 'Testar de novo') + '</div>';
  }
  let painelHtml = '';
  function desenharPainelAvisos() {
    if (avisosBtn) avisosBtn.setAttribute('aria-expanded', String(!!st.painelAvisos && !celular));
    if (!painelEl) return;
    painelEl.hidden = !st.painelAvisos || celular;
    if (painelEl.hidden) { painelHtml = ''; return; }
    const extra = i => i.id === 'windows' && i.ligar ? '<button type="button" class="as-botao as-botao-link" data-ch="ativar-pa">Ligar o aviso do Windows</button>'
      : i.id === 'bipe' ? '<button type="button" class="as-botao as-botao-link" data-ch="bipe-alternar">' + (somLigado() ? 'Desligar o bipe' : 'Ligar o bipe') + '</button>'
        : i.id === 'app' && i.botao ? '<button type="button" class="as-botao as-botao-link" data-ch="app-instalar">' + escapeHtml(i.botao) + '</button>' : '';
    let app = null;
    try { app = textoDoApp(estadoAgora(), navegadorDoApp(navigator.userAgent)); } catch (e) { app = null; }
    const itens = diagnosticoDosAvisos({ permissao: permissaoAgora(), bipe: somLigado(), caiu: st.caiu, app });
    const html = '<div class="ch-pa-topo"><b>Avisos deste computador</b><button type="button" class="ch-icone" data-ch="avisos-fechar" aria-label="Fechar os avisos" title="Fechar">' + ICONE.x + '</button></div>'
      + '<ul class="ch-pa-itens">' + itens.map(i => '<li class="ch-pa-item ' + (i.ok ? 'ch-pa-ok' : i.opcional ? 'ch-pa-opc' : 'ch-pa-falta') + '" data-item="' + i.id + '"><span class="ch-pa-marca" aria-hidden="true"></span>'
        + '<div class="ch-pa-txt"><b>' + escapeHtml(i.titulo) + '</b><span>' + escapeHtml(i.texto) + '</span>' + extra(i) + '</div></li>').join('') + '</ul>'
      + '<div class="ch-pa-teste">' + htmlDoTeste() + '</div>';
    // só troca o que mudou: a lista redesenha toda hora, e o foco de quem está no painel não pode sumir
    if (html !== painelHtml) { painelEl.innerHTML = html; painelHtml = html; }
  }
  // depois de um clique no painel: o foco no botão que faz sentido, se o de antes sumiu
  const focarNoPainel = sel => { if (painelEl && !painelEl.hidden && !painelEl.contains(document.activeElement)) { const b = painelEl.querySelector(sel); if (b) b.focus({ preventScroll: true }); } };
  // o resultado do teste fica no fim do painel: rola até ele
  const rolarProTeste = () => { if (painelEl && !painelEl.hidden) painelEl.scrollTop = painelEl.scrollHeight; };
  function abrirPainelAvisos(abrir, { foco = false } = {}) {
    st.painelAvisos = !!abrir && !celular;
    if (st.painelAvisos) st.teste = null;
    desenharAvisos();
    if (st.painelAvisos) { try { painelEl.scrollIntoView({ block: 'nearest' }); } catch (e) { /* sem rolar */ } if (foco) focarNoPainel('[data-ch="avisos-testar"]'); }
  }
  async function testarAviso() {
    destravarSom();   // o clique no botão libera o som desta tela
    if (permissaoAgora() === 'default') { try { await Notification.requestPermission(); } catch (e) { /* recusado */ } }
    const comBipe = somLigado();
    if (comBipe) bipe();
    let comAviso = false;
    if (podeNotificar()) {
      try {
        const n = new Notification('Teste do aviso do chat', { body: 'Se você está vendo isto, o aviso do Windows funciona neste computador.', tag: 'mr-chat-teste', renotify: true, silent: false });
        n.onclick = () => { try { window.focus(); n.close(); } catch (e) { /* já fechou */ } };
        n.onerror = () => { if (st.teste) { st.teste.erro = true; desenharPainelAvisos(); } };
        avisa('mr:chat-aviso', { tipo: 'notificacao', teste: true, titulo: 'Teste do aviso do chat' });
        comAviso = true;
      } catch (e) { comAviso = false; }
    }
    st.teste = { bipe: comBipe, aviso: comAviso, resposta: null, erro: false };
    desenharAvisos();
    try { ctl.anunciar(comBipe || comAviso ? 'Teste feito. Responda no painel o que ouviu e viu.' : 'Nada pra testar: o bipe e o aviso do Windows estão desligados.'); } catch (e) { /* sem leitor */ }
  }
  async function pedirAvisos() {
    if (typeof Notification === 'undefined') return;
    try { await Notification.requestPermission(); } catch (e) { /* recusado */ }
    desenharAvisos();
    if (Notification.permission === 'granted') try { ctl.anunciar('Avisos ligados.'); } catch (e) { /* sem leitor */ }
  }

  // ---------- a lista ----------
  // o avatar de uma pessoa leva a cor dela (--p, de assets/js/cores-pessoas.js: sempre um #RRGGBB daqui, nunca texto do banco)
  const avatar = (nome, { grupo = false, online = false, escritorio = false, avisos = false } = {}) => {
    const cor = (grupo || escritorio || avisos) ? null : corDaPessoa(nome);
    return '<span class="ch-avatar' + (avisos ? ' ch-avatar-avisos' : grupo ? ' ch-avatar-grupo' : '') + '"' + (cor ? ' style="--p:' + cor + '"' : '') + ' aria-hidden="true">'
      + (avisos ? ICONE.sino : escritorio ? ICONE.predio : grupo ? ICONE.grupo : escapeHtml(iniciais(nome))) + (online ? '<i class="ch-online"></i>' : '') + '</span>';
  };
  function desenharLista() {
    if (!st.pronto && !st.erro) { ul.innerHTML = '<li class="ch-carregando">Abrindo o chat…</li>'; return; }
    if (st.erro && !st.convs.size) { ul.innerHTML = '<li class="ch-carregando">' + escapeHtml(st.erro) + ' <button type="button" class="as-botao as-botao-link" data-ch="tentar">Tentar de novo</button></li>'; return; }
    const termo = normal(st.busca), marc = new Set(marcadas());
    // o foco num botão da lista fica no mesmo botão depois de desenhar de novo (a lista se redesenha com mensagem nova,
    // com quem fica online e com quem escreve: sem isso, quem anda pela lista com o teclado perdia o lugar)
    const focado = ul.contains(document.activeElement) ? document.activeElement : null;
    const attrFoco = focado ? (focado.hasAttribute('data-conversa') ? 'data-conversa' : focado.hasAttribute('data-pessoa') ? 'data-pessoa' : null) : null;
    const valorFoco = attrFoco ? focado.getAttribute(attrFoco) : null;
    const linhas = linhasDaLista([...st.convs.values()], st.pessoas, eu, fixadas()).filter(l => {
      if (!termo) return true;
      const c = l.conversa;
      const nomes = c ? [tituloDaConversa(c, eu), ...(c.membros || []).map(nomeDe)] : [l.nome];
      return nomes.some(n => normal(n).includes(termo));
    });
    ul.innerHTML = linhas.map(l => {
      if (l.pessoa) {
        return '<li><button type="button" class="ch-linha" data-pessoa="' + escapeHtml(l.pessoa) + '" aria-label="' + escapeHtml('Conversar com ' + l.nome + (st.online.has(l.pessoa) ? ', online' : '')) + '">'
          + avatar(l.nome, { online: st.online.has(l.pessoa) }) + '<span class="ch-linha-txt"><span class="ch-linha-topo"><b>' + escapeHtml(l.nome) + '</b></span><span class="ch-linha-baixo"><small>Começar a conversa</small></span></span></button></li>';
      }
      const c = l.conversa, titulo = tituloDaConversa(c, eu), o = outroDa(c, eu);
      const online = o ? st.online.has(o) : false, n = c.nao_lidas || 0, atual = st.aberta === c.conversa_id && st.vista !== 'lista';
      // marcada como não lida, sem mensagem nova: o ponto no lugar do número (com mensagem nova, vale o número)
      const marcada = !n && marc.has(c.conversa_id);
      const previa = previaDaUltima(c, eu);
      const dig = !ehAvisos(c) && st.digitando.has(c.conversa_id) ? textoDigitando(st.digitando.get(c.conversa_id), { grupo: c.tipo === 'grupo' }) : '';
      return '<li><button type="button" class="ch-linha' + (n || marcada ? ' ch-tem-novas' : '') + (atual ? ' ch-atual' : '') + (l.fixada ? ' ch-fixada' : '') + '" data-conversa="' + escapeHtml(c.conversa_id) + '"'
        + (atual ? ' aria-current="true"' : '') + ' aria-label="' + escapeHtml(titulo + (online ? ', online' : '') + (n ? ', ' + n + (n === 1 ? ' mensagem nova' : ' mensagens novas') : '')
          + (marcada ? ', marcada como não lida' : '') + (l.fixada ? ', fixada no alto' : '') + (c.silenciada ? ', silenciada' : '') + '. ' + (dig ? dig + ' ' : '') + previa) + '">'
        + avatar(titulo, { grupo: c.tipo === 'grupo', online, escritorio: c.chave === 'escritorio', avisos: ehAvisos(c) })
        + '<span class="ch-linha-txt"><span class="ch-linha-topo"><b>' + escapeHtml(titulo) + '</b><time>' + escapeHtml(horaDaLista(c.ultima_autor ? c.ultima_em : null)) + '</time></span>'
        + '<span class="ch-linha-baixo">' + (dig ? '<small class="ch-digitando">' + escapeHtml(dig) + '</small>' : '<small>' + escapeHtml(previa) + '</small>') + (c.silenciada ? '<span class="ch-mudo" title="Silenciada: sem aviso">' + ICONE.sinoMudo + '</span>' : '')
        + (l.fixada ? '<span class="ch-fixa" title="Fixada no alto da lista">' + ICONE.alfinete + '</span>' : '')
        + (n ? '<span class="ch-n">' + (n > 99 ? '99+' : n) + '</span>' : marcada ? '<span class="ch-n ch-n-marca" title="Marcada como não lida"></span>' : '') + '</span></span></button></li>';
    }).join('') || '<li class="ch-carregando">' + (termo ? 'Ninguém com “' + escapeHtml(st.busca.trim()) + '”.' : 'Nenhuma conversa ainda.') + '</li>';
    if (valorFoco) {
      const volta = [...ul.querySelectorAll('[' + attrFoco + ']')].find(b => b.getAttribute(attrFoco) === valorFoco);
      if (volta) volta.focus({ preventScroll: true });
    }
    desenharAvisos();
  }
  // a busca nas mensagens (3 letras ou mais): as conversas de que participo
  let timerBusca = null;
  busca.addEventListener('input', () => {
    st.busca = busca.value; desenharLista();
    clearTimeout(timerBusca);
    const t = busca.value.trim();
    if (t.length < 3) { st.achadas = null; achadasEl.hidden = true; return; }
    timerBusca = setTimeout(() => buscarMensagens(t), 350);
  });
  async function buscarMensagens(t) {
    const padrao = '%' + t.replace(/[%_\\]/g, ' ') + '%';
    const { data, error } = await supabase.from('chat_mensagens').select(COLS).ilike('texto', padrao).is('apagada_em', null).order('criada_em', { ascending: false }).limit(30);
    if (busca.value.trim() !== t) return;
    const alvo = normal(t);
    st.achadas = error ? [] : (data || []).filter(m => m.texto && normal(m.texto).includes(alvo) && st.convs.has(m.conversa_id)).slice(0, 20);
    achadasEl.hidden = false;
    achadasEl.innerHTML = '<div class="ch-achadas-tit">' + (st.achadas.length ? 'Mensagens com “' + escapeHtml(t) + '”' : 'Nenhuma mensagem com “' + escapeHtml(t) + '”.') + '</div>'
      + st.achadas.map(m => {
        const c = conv(m.conversa_id);
        return '<button type="button" class="ch-achada" data-conversa="' + escapeHtml(m.conversa_id) + '" data-msg="' + escapeHtml(m.id) + '"><span class="ch-linha-topo"><b>' + escapeHtml(tituloDaConversa(c, eu))
          + '</b><time>' + escapeHtml(horaDaLista(m.criada_em)) + '</time></span><small>' + escapeHtml((m.autor === eu ? 'Você: ' : nomeDe(m.autor) + ': ') + semLinksDoSistema(m.texto).replace(/\s+/g, ' ').slice(0, 160)) + '</small></button>';
      }).join('');
  }

  // ---------- a conversa ----------
  function desenharCabecalho() {
    const c = conv(st.aberta);
    if (!c) return;
    cabNome.textContent = tituloDaConversa(c, eu);
    aplicarSoLer();
    cabSub.classList.remove('ch-digitando');
    if (ehAvisos(c)) { cabSub.textContent = 'Só pra ler' + (c.silenciada ? ' · silenciada' : ''); return; }
    // alguém escrevendo nela (20/12/2026): no lugar do "online" e de quem está no grupo
    const dig = st.digitando.has(c.conversa_id) ? textoDigitando(st.digitando.get(c.conversa_id), { grupo: c.tipo === 'grupo' }) : '';
    if (dig) { cabSub.textContent = dig; cabSub.classList.add('ch-digitando'); return; }
    const o = outroDa(c, eu);
    if (o) cabSub.textContent = st.online.has(o) ? 'online' : 'fora do sistema agora';
    else {
      const on = (c.membros || []).filter(e => e !== eu && st.online.has(e)).map(nomeDe);
      cabSub.textContent = (c.membros || []).length + ' pessoas' + (on.length ? ' · ' + on.join(', ') + ' online' : '') + (c.silenciada ? ' · silenciada' : '');
    }
    if (o && c.silenciada) cabSub.textContent += ' · silenciada';
  }
  const arquivosDe = m => (Array.isArray(m.anexos) ? m.anexos : []).filter(a => a && typeof a === 'object' && a.nome);
  function htmlAnexo(a, m) {
    // o arquivo do Drive (o assistente manda o link; o arquivo fica lá): abre numa aba nova
    if (a.link) {
      const l = linkDoDrive(a.link);
      const corpo = ICONE.arquivo + '<span>' + escapeHtml(a.nome) + '</span><small>' + (l ? 'Drive' : 'sem link') + '</small>';
      return l ? '<a class="ch-arq ch-arq-link" href="' + escapeHtml(l) + '" target="_blank" rel="noopener noreferrer" title="' + escapeHtml('Abrir ' + a.nome + ' no Drive' + (a.pasta ? ' (' + a.pasta + ')' : '')) + '">' + corpo + '</a>'
        : '<span class="ch-arq ch-arq-sem">' + corpo + '</span>';
    }
    const caminho = typeof a.caminho === 'string' ? a.caminho : '';
    if (!caminho) return '<span class="ch-arq ch-arq-indo">' + ICONE.arquivo + '<span>' + escapeHtml(a.nome) + '</span><small>' + (m._erro ? 'não foi' : 'enviando…') + '</small></span>';
    if (ehImagem(a.tipo)) {
      const u = urls.get(caminho);
      return '<button type="button" class="ch-img" data-caminho="' + escapeHtml(caminho) + '" data-nome="' + escapeHtml(a.nome) + '" title="' + escapeHtml('Abrir ' + a.nome) + '">'
        + '<img alt="' + escapeHtml(a.nome) + '"' + (u && u.vale > Date.now() ? ' src="' + escapeHtml(u.url) + '"' : '') + ' loading="lazy"></button>';
    }
    return '<button type="button" class="ch-arq" data-caminho="' + escapeHtml(caminho) + '" data-nome="' + escapeHtml(a.nome) + '" title="' + escapeHtml('Baixar ' + a.nome) + '">' + ICONE.arquivo
      + '<span>' + escapeHtml(a.nome) + '</span><small>' + escapeHtml(tamanhoBR(a.tamanho)) + '</small></button>';
  }
  function htmlMensagem(m, anterior, c, ultimaMinha, primeiraNova) {
    const minha = m.autor === eu;
    const separa = !anterior || rotuloDoDia(anterior.criada_em) !== rotuloDoDia(m.criada_em);
    let h = separa ? '<div class="ch-dia"><span>' + escapeHtml(rotuloDoDia(m.criada_em)) + '</span></div>' : '';
    // onde começam as que eu não tinha lido quando abri a conversa
    if (m.id === primeiraNova) h += '<div class="ch-novas"><span>Novas</span></div>';
    const junta = !separa && anterior && anterior.autor === m.autor && new Date(m.criada_em) - new Date(anterior.criada_em) < 5 * 60e3;
    const avisos = ehAvisos(c);
    const nomeAutor = !minha && c && c.tipo === 'grupo' && !avisos && !junta ? '<div class="ch-autor">' + escapeHtml(nomeDe(m.autor)) + '</div>' : '';
    const cls = 'ch-msg' + (minha ? ' eu' : '') + (junta ? ' ch-junta' : '') + (m.apagada_em ? ' ch-apagada' : '') + (m._enviando ? ' ch-indo' : '') + (m._erro ? ' ch-nao-foi' : '') + (m.autor === AUTOR_SISTEMA ? ' ch-aviso' : '');
    let corpo;
    if (m.apagada_em) corpo = '<div class="ch-bolha"><i>Mensagem apagada</i></div>';
    else {
      const arqs = arquivosDe(m);
      // o aviso do sistema: o botão que abre a tela da coisa, embaixo do texto
      const acao = acaoDoAviso(m);
      // a citação vem em cima (com ela, o emoji sozinho fica no balão)
      corpo = (m.responde_a ? htmlCitacao(m.responde_a) : '')
        + (arqs.length ? '<div class="ch-anexos">' + arqs.map(a => htmlAnexo(a, m)).join('') + '</div>' : '')
        + (m.texto ? '<div class="ch-bolha' + (soEmojis(m.texto) && !m.responde_a && !acao ? ' ch-so-emoji' : '') + '">' + linkificar(escapeHtml(m.texto), { raiz: RAIZ, info: infoDoLink }) + '</div>' : '')
        + (acao ? '<a class="as-botao ch-acao" href="' + escapeHtml(acao.href) + '">' + escapeHtml(acao.rotulo) + '</a>' : '');
    }
    // as reações: a barra do "Reagir" (quando aberta) e, embaixo do balão, cada emoji com quantos
    const reage = podeReagir(m, c);
    if (reage) corpo += (st.reagindo === m.id ? htmlBarraReagir(m) : '') + htmlReacoes(m);
    let meta = '<time>' + escapeHtml(horaCurta(m.criada_em)) + '</time>';
    if (minha && m._enviando) meta += '<span>enviando…</span>';
    else if (minha && m._erro) meta += '<span class="ch-meta-erro">não foi</span><button type="button" class="as-botao as-botao-link" data-ch="reenviar" data-id="' + escapeHtml(m.id) + '">Tentar de novo</button>';
    else if (minha && m.id === ultimaMinha && !m.apagada_em) { const v = textoDoVisto(m, st.membros, c); if (v) meta += '<span class="ch-visto">' + escapeHtml(v) + '</span>'; }
    // reagir: a de qualquer um (a minha também, como no WhatsApp), menos a apagada, a que ainda não foi e os avisos
    if (reage)
      meta += '<button type="button" class="as-botao as-botao-link ch-reagir" data-ch="reagir" data-id="' + escapeHtml(m.id) + '" aria-expanded="' + (st.reagindo === m.id) + '" aria-label="Reagir a esta mensagem">Reagir</button>';
    // responder: a de qualquer um, menos a apagada e a que ainda não foi (e nos avisos, que são só pra ler)
    if (!avisos && !m.apagada_em && !m._enviando && !m._erro)
      meta += '<button type="button" class="as-botao as-botao-link ch-responder" data-ch="responder" data-id="' + escapeHtml(m.id) + '" aria-label="Responder a esta mensagem">Responder</button>';
    // virar tarefa (20/12/2026): a de qualquer um, com texto ou arquivo, menos a apagada, a que ainda não foi e os avisos
    if (!avisos && !m.apagada_em && !m._enviando && !m._erro && (String(m.texto || '').trim() || arquivosDe(m).length))
      meta += '<button type="button" class="as-botao as-botao-link ch-tarefa" data-ch="tarefa" data-id="' + escapeHtml(m.id) + '" aria-label="Virar tarefa: criar uma tarefa com esta mensagem" title="Criar uma tarefa com esta mensagem">Virar tarefa</button>';
    if (minha && !m.apagada_em && !m._enviando && !m._erro) {
      meta += st.confirmarApagar === m.id
        ? '<span class="ch-confirma">Apagar pra todos? <button type="button" class="as-botao as-botao-link" data-ch="apagar-sim" data-id="' + escapeHtml(m.id) + '">Apagar</button> <button type="button" class="as-botao as-botao-link" data-ch="apagar-nao">Cancelar</button></span>'
        : '<button type="button" class="as-botao as-botao-link ch-apagar" data-ch="apagar" data-id="' + escapeHtml(m.id) + '" aria-label="Apagar esta mensagem">Apagar</button>';
    }
    return h + '<div class="' + cls + '" data-id="' + escapeHtml(m.id) + '">' + nomeAutor + corpo + '<div class="ch-meta">' + meta + '</div></div>';
  }
  function desenharMensagens({ fim = false, manter = null } = {}) {
    const c = conv(st.aberta);
    const perto = msgsEl.scrollHeight - msgsEl.scrollTop - msgsEl.clientHeight < 60;
    const ultimaMinha = [...st.msgs].reverse().find(m => m.autor === eu && !m._enviando && !m._erro);
    const nova = st.lidoAoAbrir ? st.msgs.find(m => m.autor !== eu && m.criada_em > st.lidoAoAbrir) : null;
    // o botão com o foco (o "Reagir", a reação, o "Responder"…) volta a ter o foco depois do desenho: sem isso, uma reação que
    // chega pelo tempo real, ou o clique que redesenha, joga o foco pra página, e o Esc fecharia o painel inteiro (07/12/2026)
    const focado = document.activeElement && msgsEl.contains(document.activeElement) ? document.activeElement : null;
    const comFoco = focado && focado.dataset && focado.dataset.ch
      ? '[data-ch="' + CSS.escape(focado.dataset.ch) + '"]' + (focado.dataset.id ? '[data-id="' + CSS.escape(focado.dataset.id) + '"]' : '') + (focado.dataset.emoji ? '[data-emoji="' + CSS.escape(focado.dataset.emoji) + '"]' : '')
      : null;
    msgsEl.innerHTML = (st.temAntigas ? '<div class="ch-antigas"><button type="button" class="as-botao as-botao-link" data-ch="antigas">Ver mensagens anteriores</button></div>' : '')
      + (st.msgs.length ? '' : '<div class="ch-vazio"><p>' + (st.carregando ? 'Lendo as mensagens…' : 'Nenhuma mensagem ainda. Diga oi!') + '</p></div>')
      + st.msgs.map((m, i) => htmlMensagem(m, st.msgs[i - 1], c, ultimaMinha && ultimaMinha.id, nova && nova.id)).join('');
    if (comFoco) { const b = msgsEl.querySelector(comFoco); if (b) b.focus({ preventScroll: true }); }
    if (manter) msgsEl.scrollTop = msgsEl.scrollHeight - manter;
    else if (fim || perto) msgsEl.scrollTop = msgsEl.scrollHeight;
    preencherImagens();
    buscarCitadas();
    completarLinks();
  }

  // ---------- os links do sistema na mensagem (20/12/2026, chat-links.js) ----------
  // o que cada link mostra (a tarefa pelo título, com o prazo e quem cuida; a empresa pelo nome; a tela pelo nome do card),
  // lido do banco quando ele aparece e de novo depois de um minuto (a tarefa concluída noutra tela muda aqui na próxima vez
  // que a conversa redesenha). A leitura que falha deixa o nome curto ("Tarefa") e tenta de novo depois de um minuto
  const infosDosLinks = new Map();   // chaveDoLink → { info, em }
  const LINK_VALE_MS = 60e3;
  const infoDoLink = sis => { const i = infosDosLinks.get(chaveDoLink(sis)); return i ? i.info : null; };
  let lendoLinks = false;
  async function completarLinks() {
    if (lendoLinks || st.vista !== 'conversa') return;
    const agora = Date.now(), faltam = { tarefa: new Set(), ficha: new Set(), tela: new Set() };
    msgsEl.querySelectorAll('a.ch-sis[data-sis]').forEach(a => {
      const tipo = a.dataset.sis, id = a.dataset.sisId, ja = infosDosLinks.get(tipo + ':' + id);
      if (faltam[tipo] && id && (!ja || agora - ja.em > LINK_VALE_MS)) faltam[tipo].add(id);
    });
    if (!faltam.tarefa.size && !faltam.ficha.size && !faltam.tela.size) return;
    lendoLinks = true;
    const guardar = (chave, info) => infosDosLinks.set(chave, { info, em: Date.now() });
    // a que não deu pra ler: o nome curto, sem marcar como lida de verdade (volta a tentar depois de um minuto)
    const semLer = chave => { const ja = infosDosLinks.get(chave); infosDosLinks.set(chave, { info: ja ? ja.info : null, em: Date.now() }); };
    const ler = async (tipo, tabela, campos, info) => {
      const ids = [...faltam[tipo]].slice(0, 100);
      if (!ids.length) return;
      try {
        const { data, error } = await supabase.from(tabela).select(campos).in('id', ids);
        if (error) throw error;
        const porId = new Map((data || []).map(x => [String(x.id).toLowerCase(), x]));
        ids.forEach(id => guardar(tipo + ':' + id, info(porId.get(id) || null)));
      } catch (e) { ids.forEach(id => semLer(tipo + ':' + id)); }
    };
    await Promise.all([
      ler('tarefa', 'tarefas', CAMPOS_DA_TAREFA, t => infoDaTarefa(t)),
      ler('ficha', 'clientes', CAMPOS_DA_FICHA, c => infoDaFicha(c))
    ]);
    faltam.tela.forEach(pagina => guardar('tela:' + pagina, infoDaTela(pagina)));
    lendoLinks = false;
    if (st.vista === 'conversa') desenharMensagens();
  }

  // ---------- a resposta (20/10/2026): a citação, a barra "Respondendo a…" e ir até a original ----------
  const original = id => st.msgs.find(x => x.id === id) || citadas.get(id) || null;
  function htmlCitacao(id) {
    const o = original(id), t = trechoDaCitada(o), quem = quemDaCitada(o, eu);
    return '<button type="button" class="ch-citacao' + (t.apagada ? ' ch-cit-apagada' : '') + '" data-ch="ir-citada" data-id="' + escapeHtml(id) + '"'
      + ' aria-label="' + escapeHtml('Ir pra mensagem respondida' + (quem ? ', de ' + quem : '') + ': ' + t.texto) + '">'
      + (quem ? '<b>' + escapeHtml(quem) + '</b>' : '') + '<span>' + escapeHtml(t.texto) + '</span></button>';
  }
  // as citadas que não estão na página aberta (respondem a uma mais antiga): numa leitura só; chegou, redesenha. A que não
  // achou (o banco não deixa ler) fica guardada como null, pra não perguntar de novo
  let lendoCitadas = false;
  async function buscarCitadas() {
    const faltam = [...new Set(st.msgs.map(m => m.responde_a).filter(id => id && !citadas.has(id) && !st.msgs.some(x => x.id === id)))].slice(0, 100);
    if (!faltam.length || lendoCitadas) return;
    lendoCitadas = true;
    const aberta = st.aberta;
    try {
      const { data, error } = await supabase.from('chat_mensagens').select(COLS).in('id', faltam);
      if (!error) { (data || []).forEach(m => citadas.set(m.id, m)); faltam.forEach(id => { if (!citadas.has(id)) citadas.set(id, null); }); }
    } catch (e) { /* fica "Mensagem anterior" */ }
    lendoCitadas = false;
    if (st.aberta === aberta && st.vista === 'conversa' && faltam.some(id => citadas.get(id))) { desenharMensagens(); desenharRespondendo(); }
  }
  function desenharRespondendo() {
    const r = st.respondendo;
    respEl.hidden = !r;
    if (!r) { respEl.innerHTML = ''; return; }
    const o = original(r.id), t = trechoDaCitada(o);
    const titulo = o && quemDaCitada(o, eu) === 'Você' ? 'Respondendo à sua mensagem' : 'Respondendo a ' + (o ? nomeDe(o.autor) : 'uma mensagem');
    respEl.innerHTML = '<button type="button" class="ch-respondendo-txt" data-ch="ir-citada" data-id="' + escapeHtml(r.id) + '" title="Ver a mensagem"><b>' + escapeHtml(titulo) + '</b>'
      + '<span' + (t.apagada ? ' class="ch-cit-apagada"' : '') + '>' + escapeHtml(t.texto) + '</span></button>'
      + '<button type="button" class="ch-icone" data-ch="nao-responder" aria-label="Cancelar a resposta" title="Cancelar a resposta (Esc)">' + ICONE.x + '</button>';
  }
  // a tarefa que vai junto (20/12/2026): o link dela, como vai aparecer, e o ✕ que tira
  function desenharJunto() {
    const j = st.junto;
    juntoEl.hidden = !j;
    if (!j) { juntoEl.innerHTML = ''; return; }
    const i = j.info || {};
    juntoEl.innerHTML = '<div class="ch-junto-txt"><b>Vai junto na mensagem</b><span>' + ICONE_DO_LINK[j.sis.tipo] + ' ' + escapeHtml(i.nome || 'Tarefa')
      + (i.det ? ' <small>· ' + escapeHtml(i.det) + '</small>' : '') + '</span></div>'
      + '<button type="button" class="ch-icone" data-ch="sem-junto" aria-label="Tirar da mensagem" title="Tirar da mensagem">' + ICONE.x + '</button>';
  }
  // o "Falar no chat" de uma tarefa (chat-links.js, montarFalarNoChat): a conversa com quem vai (a dois, que nasce se não
  // existe, ou o grupo Escritório), o painel aberto e a tarefa junto, com a caixa pronta pra escrever
  window.addEventListener('mr:chat-escrever', ev => {
    const d = (ev && ev.detail) || {};
    const sis = linkDoSistema(d.link, RAIZ);
    if (!d.para || !sis) return;
    d.atendido = true;
    escreverSobre(d.para, sis, d.info && typeof d.info === 'object' ? d.info : null);
  });
  async function escreverSobre(para, sis, info) {
    const r = await conversaDe(supabase, para, eu);
    if (r.erro || !r.id) {
      try { ctl.avisar({ texto: 'Não consegui abrir a conversa' + (r.erro && r.erro !== 'não consegui abrir a conversa' ? ': ' + r.erro : '') + '. Tente de novo.' }); } catch (e) { /* sem o recado */ }
      return;
    }
    await abrirConversa(r.id, { mostrar: true });
    if (st.aberta !== r.id || soLer()) return;
    // o que já se sabe da coisa vale pro link da mensagem também, até o chat ler de novo
    if (info) infosDosLinks.set(chaveDoLink(sis), { info, em: Date.now() });
    st.junto = { sis, info };
    desenharJunto();
    try { ctl.anunciar('A tarefa vai junto na mensagem pra ' + r.nome + '. Escreva e envie.'); } catch (e) { /* sem leitor */ }
    if (!celular) setTimeout(() => { if (st.aberta === r.id) ta.focus({ preventScroll: true }); }, 40);
  }
  // ---------- a mensagem que vira tarefa (20/12/2026) ----------
  // a tela aberta, a partir da raiz do site (o setor da tela, quando quem cuida não tem um)
  const telaAqui = () => { try { const u = new URL(location.href), r = new URL(RAIZ); return u.pathname.startsWith(r.pathname) ? u.pathname.slice(r.pathname.length) : ''; } catch (e) { return ''; } };
  function mostrarFeito(texto, id) {
    clearTimeout(feitoTimer);
    feitoEl.innerHTML = '<span>' + escapeHtml(texto) + '</span>'
      + (id ? ' <a class="ch-feito-a" href="' + escapeHtml(RAIZ + 'agenda.html?tarefa=' + encodeURIComponent(id)) + '">Abrir</a>' : '');
    feitoEl.hidden = false;
    const some = () => { feitoTimer = setTimeout(() => { if (feitoEl.matches(':hover, :focus-within')) return some(); feitoEl.hidden = true; feitoEl.innerHTML = ''; }, 12000); };
    some();
  }
  async function virarTarefa(id) {
    const m = st.msgs.find(x => x.id === id);
    const c = conv(st.aberta);
    let busca = null, datas = null;
    try { busca = await import('./busca-geral.js'); } catch (e) { /* sem o setor da tela e o dia por extenso */ }
    try { datas = await import('./rescisao-datas.js'); } catch (e) { /* sem o "que é feriado" */ }
    const setorDaTela = busca && busca.setorDaPagina ? busca.setorDaPagina(telaAqui()) : 'geral';
    const hoje = diaDeHoje();
    const t = tarefaDaMensagem(m, { conversa: c, eu, hoje, setorDaTela });
    if (!t) { mostrarErro('Essa mensagem não vira tarefa.'); return; }
    let nt;
    try { nt = await import('./nova-tarefa.js'); }
    catch (e) { mostrarErro('Não consegui abrir a tarefa nova agora. Tente de novo.'); return; }
    nt.abrirNovaTarefa({ ...t, usuarioEmail: eu, historico: 'Tarefa criada de uma mensagem do chat.',
      aoSalvar: async (tipo, n, feita) => {
        avisa('mr:tarefas-mudaram', { origem: 'chat' });
        const ids = feita && Array.isArray(feita.ids) ? feita.ids : [];
        mostrarFeito(textoDaTarefaFeita(tipo, n, feita, { eu, hoje, textoDoDia: busca && busca.textoDoDia, feriado: datas && datas.feriado }), tipo === 'tarefa' && ids.length === 1 ? ids[0] : null);
      } });
  }
  function responder(id) {
    const m = st.msgs.find(x => x.id === id);
    if (!m || m.apagada_em || m._enviando || m._erro || soLer()) return;
    st.respondendo = { id };
    fecharEmojis(); desenharRespondendo();
    ta.focus({ preventScroll: true });
    try { ctl.anunciar((quemDaCitada(m, eu) === 'Você' ? 'Respondendo à sua mensagem' : 'Respondendo a ' + nomeDe(m.autor)) + '. Esc desiste.'); } catch (e) { /* sem leitor */ }
  }
  function desistirDeResponder({ foco = false } = {}) {
    if (!st.respondendo) return;
    st.respondendo = null; desenharRespondendo();
    if (foco) ta.focus({ preventScroll: true });
  }
  // clicar na citação: a original, com as páginas anteriores até ela (no máximo 20, mil mensagens), em destaque
  async function irParaMensagem(id) {
    const aberta = st.aberta;
    let achou = st.msgs.some(m => m.id === id), carregou = false;
    for (let i = 0; !achou && i < 20 && st.temAntigas; i++) {
      const primeira = st.msgs.find(m => !m._enviando && !m._erro);
      if (!primeira) break;
      try {
        const mais = await carregarMensagens(aberta, { antesDe: primeira.criada_em });
        if (st.aberta !== aberta) return;
        st.msgs = mesclar(st.msgs, mais); st.temAntigas = mais.length >= 50; carregou = true;
      } catch (e) { mostrarErro(e.message); break; }
      achou = st.msgs.some(m => m.id === id);
    }
    if (st.aberta !== aberta) return;
    if (carregou) { desenharMensagens({ manter: msgsEl.scrollHeight - msgsEl.scrollTop }); completarReacoes(); }
    const alvo = achou ? msgsEl.querySelector('.ch-msg[data-id="' + CSS.escape(id) + '"]') : null;
    if (!alvo) { mostrarErro('A mensagem respondida não está mais nesta conversa.'); return; }
    alvo.scrollIntoView({ block: 'center' });
    alvo.classList.add('ch-destaque');
    setTimeout(() => alvo.classList.remove('ch-destaque'), 2500);
  }
  // ---------- as reações (07/12/2026) ----------
  // dá pra reagir: com a tabela no banco, fora dos avisos do sistema, na mensagem que existe e não foi apagada
  const podeReagir = (m, c) => reacoesOk === true && !!m && !m.apagada_em && !m._enviando && !m._erro && !ehAvisos(c || conv(m.conversa_id));
  const reacoesDe = id => [...(reacoes.get(id) || new Map()).entries()].map(([email, r]) => ({ email, emoji: r.emoji, em: r.em }));
  const minhaReacao = id => { const r = (reacoes.get(id) || new Map()).get(eu); return r ? r.emoji : null; };
  // a linha do banco (ou a da tela, antes de o banco responder): a tirada sai do mapa
  function guardarReacao(r) {
    if (!r || !r.mensagem_id || !r.email) return;
    const quem = String(r.email).toLowerCase(), mapa = reacoes.get(r.mensagem_id) || new Map();
    if (r.emoji) mapa.set(quem, { emoji: String(r.emoji), em: r.em || '' }); else mapa.delete(quem);
    reacoes.set(r.mensagem_id, mapa);
  }
  // as reações das mensagens que estão na tela, de 100 em 100 → se veio alguma. Sem a tabela (o banco ainda sem as reações) ou
  // com a leitura recusada, a tela segue sem elas
  async function carregarReacoes(ids) {
    const lista = [...new Set((ids || []).filter(id => id && st.msgs.some(m => m.id === id && !m._enviando && !m._erro)))];
    if (reacoesOk !== true || !lista.length) return false;
    let veio = false;
    for (let i = 0; i < lista.length; i += 100) {
      const parte = lista.slice(i, i + 100);
      let data, error;
      try { ({ data, error } = await supabase.from('chat_reacoes').select('mensagem_id, email, emoji, em').in('mensagem_id', parte)); } catch (e) { error = e; }
      if (error) {
        if (/chat_reacoes|PGRST205|42P01|schema cache/i.test(String((error && (error.code || '')) + ' ' + (error && error.message || '')))) { reacoesOk = false; return true; }
        return veio;
      }
      parte.forEach(id => reacoes.set(id, new Map()));
      (data || []).forEach(r => { guardarReacao(r); if (r && r.emoji) veio = true; });
    }
    return veio;
  }
  // as que ainda não li (a página nova, a mensagem que chegou): lê e redesenha só se veio alguma
  async function completarReacoes() {
    const aberta = st.aberta;
    const faltam = st.msgs.filter(m => !m._enviando && !m._erro && !reacoes.has(m.id)).map(m => m.id);
    if (await carregarReacoes(faltam) && st.aberta === aberta && st.vista === 'conversa') desenharMensagens();
  }
  function htmlBarraReagir(m) {
    const minha = minhaReacao(m.id);
    return '<div class="ch-reagir-barra" role="toolbar" aria-label="Reagir com">'
      + REACOES_RAPIDAS.map(([e, n]) => '<button type="button" class="ch-reagir-e" data-ch="reagir-com" data-id="' + escapeHtml(m.id) + '" data-emoji="' + escapeHtml(e) + '"'
        + ' aria-pressed="' + (minha === e) + '" aria-label="' + escapeHtml(n) + '" title="' + escapeHtml(minha === e ? n + ' (clique de novo pra tirar)' : n) + '">' + e + '</button>').join('')
      + '<button type="button" class="ch-reagir-e ch-reagir-mais" data-ch="reagir-mais" data-id="' + escapeHtml(m.id) + '" aria-label="Mais emojis" title="Mais emojis">+</button></div>';
  }
  function htmlReacoes(m) {
    const lista = resumoDasReacoes(reacoesDe(m.id), eu);
    if (!lista.length) return '';
    return '<div class="ch-reacoes">' + lista.map(r => {
      const quem = quemReagiu(r.quem, eu);
      return '<button type="button" class="ch-reac' + (r.minha ? ' ch-reac-minha' : '') + '" data-ch="reacao" data-id="' + escapeHtml(m.id) + '" data-emoji="' + escapeHtml(r.emoji) + '" aria-pressed="' + r.minha + '"'
        + ' title="' + escapeHtml(quem) + '" aria-label="' + escapeHtml(r.emoji + ' ' + r.n + ': ' + quem + (r.minha ? '. Clique pra tirar a sua.' : '. Clique pra reagir igual.')) + '">'
        + '<span class="ch-reac-e" aria-hidden="true">' + escapeHtml(r.emoji) + '</span><span class="ch-reac-n" aria-hidden="true">' + r.n + '</span></button>';
    }).join('') + '</div>';
  }
  // reagir (emoji nulo = tirar): a tela mostra na hora, o banco confere; deu erro, volta o que era
  async function reagir(id, emoji) {
    const m = st.msgs.find(x => x.id === id);
    st.reagindo = null;
    if (!podeReagir(m) || (emoji && !reacaoValida(emoji))) { desenharMensagens(); return; }
    const antes = (reacoes.get(id) || new Map()).get(eu) || null;
    guardarReacao({ mensagem_id: id, email: eu, emoji: emoji || null, em: new Date().toISOString() });
    desenharMensagens();
    let error;
    try { ({ error } = await supabase.rpc('chat_reagir', { p_mensagem: id, p_emoji: emoji || null })); } catch (e) { error = e; }
    if (error) {
      guardarReacao({ mensagem_id: id, email: eu, emoji: antes ? antes.emoji : null, em: antes ? antes.em : '' });
      if (st.aberta === m.conversa_id) desenharMensagens();
      mostrarErro(/apagada/i.test(String((error && error.message) || '')) ? 'Essa mensagem foi apagada.' : 'Não consegui reagir agora.');
      return;
    }
    if (emoji) { recentes = recentesCom(recentes, emoji); gravarLocal(CHAVE_EMOJIS, JSON.stringify(recentes)); }
    try { ctl.anunciar(emoji ? 'Você reagiu com ' + emoji + '.' : 'Reação tirada.'); } catch (e) { /* sem leitor */ }
  }
  // a reação que chegou pelo tempo real (a de outra pessoa, ou a minha de outra tela): só a da conversa na tela redesenha
  function aoReagir(r) {
    if (!r || !r.mensagem_id || reacoesOk !== true) return;
    if (!reacoes.has(r.mensagem_id) && !st.msgs.some(m => m.id === r.mensagem_id)) return;
    guardarReacao(r);
    if (st.vista === 'conversa' && st.msgs.some(m => m.id === r.mensagem_id)) desenharMensagens();
  }
  // a tabela das reações existe? Só com ela o canal ao vivo se inscreve nas reações: a inscrição numa tabela que o banco não
  // tem derruba o canal inteiro (o Supabase recusa a entrada), e o chat ficaria sem tempo real. Sem ela, ou sem conseguir
  // ler, a tela segue sem o "Reagir" até a próxima vez que a tela abrir. A conversa já aberta ganha as reações na hora
  async function sondarReacoes() {
    let error = null;
    try { ({ error } = await supabase.from('chat_reacoes').select('mensagem_id').limit(1)); } catch (e) { error = e || true; }
    reacoesOk = !error;
    if (reacoesOk && st.vista === 'conversa' && st.msgs.length) { desenharMensagens(); completarReacoes(); }
    return reacoesOk;
  }
  function abrirBarraReagir(id, { teclado = false } = {}) {
    st.reagindo = st.reagindo === id ? null : id;
    fecharEmojis(); desenharMensagens();
    if (st.reagindo && teclado) { const b = msgsEl.querySelector('.ch-reagir-barra .ch-reagir-e'); if (b) b.focus({ preventScroll: true }); }
  }
  function fecharBarraReagir({ foco = false } = {}) {
    const id = st.reagindo;
    if (!id) return;
    st.reagindo = null; desenharMensagens();
    if (foco) { const b = msgsEl.querySelector('[data-ch="reagir"][data-id="' + CSS.escape(id) + '"]'); if (b) b.focus({ preventScroll: true }); }
  }

  // as imagens: o link assinado (1 hora), em lote
  async function preencherImagens() {
    const imgs = [...msgsEl.querySelectorAll('.ch-img img:not([src])')];
    const faltam = [...new Set(imgs.map(i => i.parentElement.dataset.caminho).filter(p => !(urls.get(p) && urls.get(p).vale > Date.now())))];
    if (faltam.length && supabase.storage) {
      try {
        const { data } = await supabase.storage.from('chat').createSignedUrls(faltam, 3600);
        (data || []).forEach(x => { if (x && x.signedUrl && x.path) urls.set(x.path, { url: x.signedUrl, vale: Date.now() + 3300e3 }); });
      } catch (e) { /* sem a miniatura: fica o nome */ }
    }
    msgsEl.querySelectorAll('.ch-img img:not([src])').forEach(img => {
      const u = urls.get(img.parentElement.dataset.caminho);
      if (u) img.src = u.url; else img.parentElement.classList.add('ch-img-sem');
    });
  }
  async function abrirArquivo(caminho, nome, baixar) {
    if (!supabase.storage) return;
    try {
      const { data, error } = await supabase.storage.from('chat').createSignedUrl(caminho, 300, baixar ? { download: nome } : undefined);
      if (error || !data || !data.signedUrl) throw new Error('sem link');
      const a = document.createElement('a');
      a.href = data.signedUrl; a.target = '_blank'; a.rel = 'noopener noreferrer';
      if (baixar) a.download = nome;
      document.body.appendChild(a); a.click(); a.remove();
    } catch (e) { mostrarErro('Não consegui abrir o arquivo agora.'); }
  }
  function mostrarErro(t) { erroEl.textContent = t || ''; erroEl.hidden = !t; if (t) setTimeout(() => { if (erroEl.textContent === t) { erroEl.hidden = true; erroEl.textContent = ''; } }, 8000); }

  let geracao = 0;
  async function abrirConversa(id, { mostrar = false, destacar = null, restaurar = false } = {}) {
    if (!id) return;
    if (!conv(id)) await sincronizar();
    const c = conv(id);
    if (!c) { mostrarErro('Essa conversa não está mais com você.'); return; }
    // aberta de novo, a marcada como não lida deixa de ser (a que volta aberta ao recarregar, só quando aparece: aoMostrar)
    if (!restaurar) tirarMarca(id);
    const g = ++geracao;
    const trocou = st.aberta !== id;
    st.aberta = id; st.vista = 'conversa'; st.menu = false; st.confirmarApagar = null;
    if (trocou) { st.msgs = []; st.membros = []; st.temAntigas = false; st.pendentes = []; desenharPendentes(); ta.value = ''; ajustar(); fecharEmojis(); st.respondendo = null; st.reagindo = null; desenharRespondendo(); st.junto = null; desenharJunto(); clearTimeout(feitoTimer); feitoEl.hidden = true; feitoEl.innerHTML = ''; }
    aplicarSoLer();
    st.lidoAoAbrir = c.nao_lidas ? c.lido_ate : null;
    guardarAba(); aplicarColunas(); desenharLista(); desenharCabecalho(); fecharMenu();
    if (mostrar) { try { ctl.mostrar(false); } catch (e) { /* sem balão */ } }
    st.carregando = true; desenharMensagens({ fim: true });
    try {
      const [lst] = await Promise.all([carregarMensagens(id), carregarMembros(id)]);
      if (g !== geracao) return;
      st.msgs = mesclar(st.msgs.filter(m => m._enviando || m._erro), lst);
      st.temAntigas = lst.length >= 50;
      // a mensagem achada na busca: as páginas anteriores até ela (no máximo 5)
      for (let i = 0; destacar && i < 5 && st.temAntigas && !st.msgs.some(m => m.id === destacar); i++) {
        const mais = await carregarMensagens(id, { antesDe: st.msgs[0].criada_em });
        if (g !== geracao) return;
        st.msgs = mesclar(st.msgs, mais); st.temAntigas = mais.length >= 50;
      }
    } catch (e) { if (g === geracao) mostrarErro(e.message); }
    st.carregando = false;
    if (g !== geracao) return;
    desenharMensagens({ fim: !destacar });
    if (destacar) {
      const alvo = msgsEl.querySelector('.ch-msg[data-id="' + CSS.escape(destacar) + '"]');
      if (alvo) { alvo.classList.add('ch-destaque'); alvo.scrollIntoView({ block: 'center' }); setTimeout(() => alvo.classList.remove('ch-destaque'), 2500); }
    }
    completarReacoes();
    if (vendo(id)) marcarLido();
    if (!celular && !soLer() && (mostrar || ctl.ativa())) setTimeout(() => { if (st.aberta === id && conversaNaTela(id)) ta.focus({ preventScroll: true }); }, 30);
  }
  const mesclar = (a, b) => { const m = new Map(); [...a, ...b].forEach(x => m.set(x.id, { ...(m.get(x.id) || {}), ...x })); return [...m.values()].sort(porData); };
  async function recarregarAberta() {
    const id = st.aberta;
    try { const lst = await carregarMensagens(id); if (st.aberta !== id) return; st.msgs = mesclar(st.msgs, lst); desenharMensagens(); if (vendo(id)) marcarLido(); } catch (e) { return; /* fica o que já está */ }
    // as reações de novo (a ligação caiu: alguma pode ter chegado ou saído sem o tempo real)
    await carregarReacoes(st.msgs.map(m => m.id));
    if (st.aberta === id && st.vista === 'conversa') desenharMensagens();
  }
  // lido até a última mensagem da conversa (a hora do banco, não a do computador)
  let timerLido = null;
  function marcarLido() {
    clearTimeout(timerLido);
    timerLido = setTimeout(async () => {
      const id = st.aberta, c = conv(id);
      if (!c || !vendo(id)) return;
      const ultima = [...st.msgs].reverse().find(m => m.criada_em && !m._enviando && !m._erro);
      const ate = ultima ? ultima.criada_em : null;
      if (!ate || (c.lido_ate && c.lido_ate >= ate && !c.nao_lidas)) { if (c.nao_lidas) { c.nao_lidas = 0; desenharLista(); contar(); } return; }
      c.nao_lidas = 0; c.lido_ate = ate; desenharLista(); contar();
      try { await supabase.from('chat_membros').update({ lido_ate: ate }).eq('conversa_id', id).eq('email', eu); } catch (e) { /* tenta na próxima */ }
    }, 250);
  }

  // ---------- enviar ----------
  const ajustar = () => { ta.style.height = 'auto'; ta.style.height = Math.min(120, ta.scrollHeight + 2) + 'px'; };
  ta.addEventListener('input', ajustar);
  ta.addEventListener('input', aoDigitar);
  ta.addEventListener('blur', pararDeDigitar);
  ta.addEventListener('keydown', ev => { if (ev.key === 'Enter' && !ev.shiftKey && !ev.isComposing) { ev.preventDefault(); enviar(); } });
  q('.ch-entrada').addEventListener('submit', ev => { ev.preventDefault(); enviar(); });
  function adicionarArquivos(lista) {
    const { ok, recusados } = conferirArquivos(lista, st.pendentes.length);
    ok.forEach(f => st.pendentes.push({ id: novoId(), arquivo: f, nome: f.name || 'arquivo', tamanho: f.size, tipo: f.type || 'application/octet-stream' }));
    desenharPendentes();
    if (recusados.length) mostrarErro(recusados.map(r => r.nome + ' ' + r.motivo).join(' · ') + '.');
  }
  function desenharPendentes() {
    pendEl.hidden = !st.pendentes.length;
    pendEl.innerHTML = st.pendentes.map(p => '<span class="ch-pend">' + ICONE.arquivo + '<span>' + escapeHtml(p.nome) + '</span><small>' + escapeHtml(tamanhoBR(p.tamanho)) + '</small>'
      + '<button type="button" class="ch-icone" data-ch="tirar" data-id="' + escapeHtml(p.id) + '" aria-label="' + escapeHtml('Tirar ' + p.nome) + '" title="Tirar">' + ICONE.x + '</button></span>').join('');
  }
  arquivoInput.addEventListener('change', () => { adicionarArquivos(arquivoInput.files); arquivoInput.value = ''; ta.focus({ preventScroll: true }); });
  // colar uma imagem (a captura de tela) direto na caixa
  ta.addEventListener('paste', ev => {
    const fs = [...((ev.clipboardData && ev.clipboardData.files) || [])];
    if (!fs.length) return;
    ev.preventDefault();
    const agora = new Date(), carimbo = pad(agora.getDate()) + '-' + pad(agora.getMonth() + 1) + '-' + agora.getFullYear() + ' ' + pad(agora.getHours()) + 'h' + pad(agora.getMinutes());
    adicionarArquivos(fs.map(f => (f.name && f.name !== 'image.png' ? f : new File([f], 'imagem ' + carimbo + '.' + ((f.type.split('/')[1] || 'png').replace('jpeg', 'jpg')), { type: f.type }))));
  });
  // arrastar arquivos pra conversa
  vConversa.addEventListener('dragover', ev => { if (!soLer() && ev.dataTransfer && [...ev.dataTransfer.types].includes('Files')) { ev.preventDefault(); vConversa.classList.add('ch-soltar'); } });
  vConversa.addEventListener('dragleave', ev => { if (!vConversa.contains(ev.relatedTarget)) vConversa.classList.remove('ch-soltar'); });
  vConversa.addEventListener('drop', ev => { vConversa.classList.remove('ch-soltar'); if (!soLer() && ev.dataTransfer && ev.dataTransfer.files.length) { ev.preventDefault(); adicionarArquivos(ev.dataTransfer.files); } });

  // ---------- os emojis (20/10/2026; 07/12/2026, o painel do WhatsApp) ----------
  // o botão da carinha abre o painel por cima da caixa: a busca, os usados por último (guardados neste navegador) e os grupos
  // do WhatsApp; clicar põe o emoji no lugar do cursor e o painel fica aberto pra pôr outros; Esc, clicar fora ou enviar
  // fecha. O "+" da barra do "Reagir" abre o mesmo painel pra reagir: aí clicar reage e fecha. O catálogo (assets/js/emojis.js)
  // só carrega na primeira vez que o painel abre
  const CHAVE_EMOJIS = 'mr_chat_emojis:' + eu;
  let recentes = lerRecentes(lerLocal(CHAVE_EMOJIS));
  let catalogo = null, lendoCatalogo = null, catalogoFalhou = false;
  function carregarCatalogo() {
    if (catalogo) return Promise.resolve(catalogo);
    if (!lendoCatalogo) lendoCatalogo = import('./emojis.js').then(m => { catalogo = m; catalogoFalhou = false; return m; })
      .catch(() => { lendoCatalogo = null; catalogoFalhou = true; return null; });
    return lendoCatalogo;
  }
  function gruposDeEmoji() {
    return (recentes.length ? [{ id: 'recentes', nome: 'Usados por último', icone: '🕘', itens: recentes.map(e => [e, catalogo ? catalogo.nomeDoEmoji(e) : '']) }] : [])
      .concat(catalogo ? catalogo.GRUPOS : []);
  }
  // o painel: a busca fica (o que se digita nela não se perde); cada mudança refaz as abas, o título e a grade
  function montarPainelEmojis() {
    if (emojisEl.querySelector('.ch-emoji-busca')) return;
    emojisEl.innerHTML = '<div class="ch-emoji-topo"><input type="search" class="ch-emoji-busca" maxlength="40" autocomplete="off" spellcheck="false" placeholder="Buscar emoji" aria-label="Buscar emoji"></div>'
      + '<div class="ch-emoji-abas" role="toolbar" aria-label="Grupos de emojis"></div><div class="ch-emoji-tit" aria-live="polite"></div><div class="ch-emoji-grade" role="group"></div>';
    const bx = emojisEl.querySelector('.ch-emoji-busca');
    bx.addEventListener('input', () => { st.buscaEmoji = bx.value; desenharEmojis(); });
    bx.addEventListener('keydown', ev => {
      // o Enter escolhe o primeiro achado (e não envia a mensagem); a seta pra baixo entra na grade
      if (ev.key === 'Enter') { ev.preventDefault(); ev.stopPropagation(); const b = emojisEl.querySelector('.ch-emoji'); if (b) escolherEmoji(b.dataset.emoji, true); }
      else if (ev.key === 'ArrowDown') { const b = emojisEl.querySelector('.ch-emoji'); if (b) { ev.preventDefault(); b.focus({ preventScroll: false }); } }
    });
  }
  function desenharEmojis() {
    montarPainelEmojis();
    const abasEl = emojisEl.querySelector('.ch-emoji-abas'), titEl = emojisEl.querySelector('.ch-emoji-tit'), grade = emojisEl.querySelector('.ch-emoji-grade');
    const bx = emojisEl.querySelector('.ch-emoji-busca');
    if (bx.value !== st.buscaEmoji) bx.value = st.buscaEmoji;
    bx.placeholder = st.emojiPara ? 'Buscar emoji pra reagir' : 'Buscar emoji';
    emojisEl.setAttribute('aria-label', st.emojiPara ? 'Reagir com um emoji' : 'Emojis');
    if (!catalogo) {
      abasEl.innerHTML = ''; grade.innerHTML = '';
      titEl.textContent = catalogoFalhou ? 'Não consegui abrir os emojis agora. Feche e abra de novo.' : 'Abrindo os emojis…';
      return;
    }
    const grupos = gruposDeEmoji();
    const atual = grupos.find(g => g.id === st.abaEmoji) || grupos[0];
    st.abaEmoji = atual.id;
    const termo = st.buscaEmoji.trim();
    const itens = termo ? catalogo.buscarEmojis(termo) : atual.itens;
    abasEl.innerHTML = grupos.map(g => '<button type="button" class="ch-emoji-aba" data-aba-emoji="' + g.id + '" aria-pressed="' + (!termo && g.id === atual.id) + '" aria-label="' + escapeHtml(g.nome) + '" title="' + escapeHtml(g.nome) + '">' + g.icone + '</button>').join('');
    const titulo = termo ? (itens.length ? 'Achados pra “' + termo + '”' : 'Nenhum emoji com “' + termo + '”.') : atual.nome;
    titEl.textContent = (st.emojiPara ? 'Reagir · ' : '') + titulo;
    grade.setAttribute('aria-label', titulo);
    grade.innerHTML = itens.map(([e, n]) => '<button type="button" class="ch-emoji" data-emoji="' + escapeHtml(e) + '" aria-label="' + escapeHtml(n || e) + '"' + (n ? ' title="' + escapeHtml(n) + '"' : '') + '>' + escapeHtml(e) + '</button>').join('');
    grade.scrollTop = 0;
  }
  // abre nos usados por último (sem eles, nas carinhas); para = a mensagem, quando é pra reagir (o "+" da barra do "Reagir")
  function abrirEmojis({ para = null, teclado = false } = {}) {
    st.emojis = true; st.abaEmoji = null; st.emojiPara = para; st.buscaEmoji = '';
    desenharEmojis(); emojisEl.hidden = false;
    if (!para) { emojiBtn.setAttribute('aria-expanded', 'true'); emojiBtn.classList.add('ch-ligado'); }
    // pra reagir, o foco vai pra busca (no celular, não: abriria o teclado); pelo teclado, no primeiro emoji
    const focar = () => {
      if (!st.emojis) return;
      const alvo = para && !celular ? emojisEl.querySelector('.ch-emoji-busca') : teclado ? emojisEl.querySelector('.ch-emoji') : null;
      if (alvo) alvo.focus({ preventScroll: true });
    };
    if (catalogo) focar();
    else carregarCatalogo().then(() => { if (st.emojis) { desenharEmojis(); focar(); } });
  }
  function fecharEmojis() {
    if (!st.emojis) return;
    st.emojis = false; st.emojiPara = null; st.buscaEmoji = ''; emojisEl.hidden = true;
    emojiBtn.setAttribute('aria-expanded', 'false'); emojiBtn.classList.remove('ch-ligado');
  }
  // pelo mouse, o cursor volta pra caixa; pelo teclado, o foco fica no emoji (pra pôr outro sem voltar ao painel)
  function inserirEmoji(e, peloTeclado) {
    const fim = ta.selectionEnd, ini = ta.selectionStart;
    const r = inserirNoTexto(ta.value, ini, fim, e);
    if (!r) { mostrarErro('A mensagem chegou no limite de ' + MAX_TEXTO.toLocaleString('pt-BR') + ' caracteres.'); return; }
    ta.value = r.valor; ajustar();
    try { ta.setSelectionRange(r.cursor, r.cursor); } catch (er) { /* sem seleção */ }
    if (!peloTeclado) ta.focus({ preventScroll: true });
    recentes = recentesCom(recentes, e);
    gravarLocal(CHAVE_EMOJIS, JSON.stringify(recentes));
  }
  // o emoji escolhido no painel: pra reagir, reage e fecha (o foco volta pro "Reagir" da mensagem, ou pra caixa); senão, vai
  // pro texto
  function escolherEmoji(e, peloTeclado) {
    const id = st.emojiPara;
    if (!id) return inserirEmoji(e, peloTeclado);
    fecharEmojis();
    reagir(id, reacaoNova(minhaReacao(id), e));
    if (peloTeclado) focarReagir(id); else if (!celular) ta.focus({ preventScroll: true });
  }
  // depois de reagir pelo teclado: o foco na reação (ou no "Reagir" da mensagem, se ela saiu)
  function focarReagir(id, emoji = null) {
    const b = (emoji && msgsEl.querySelector('[data-ch="reacao"][data-id="' + CSS.escape(id) + '"][data-emoji="' + CSS.escape(emoji) + '"]'))
      || msgsEl.querySelector('[data-ch="reagir"][data-id="' + CSS.escape(id) + '"]');
    if (b) b.focus({ preventScroll: true });
  }
  // as setas andam pela grade (pra cima, da primeira linha, volta pra busca)
  emojisEl.addEventListener('keydown', ev => {
    const b = ev.target.closest('.ch-emoji');
    if (!b) return;
    const todos = [...emojisEl.querySelectorAll('.ch-emoji')], i = todos.indexOf(b);
    const grade = emojisEl.querySelector('.ch-emoji-grade');
    const cols = Math.max(1, String(getComputedStyle(grade).gridTemplateColumns || '').split(' ').filter(Boolean).length);
    const d = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: cols, ArrowUp: -cols }[ev.key];
    if (d == null) return;
    ev.preventDefault();
    if (ev.key === 'ArrowUp' && i + d < 0) { const bx = emojisEl.querySelector('.ch-emoji-busca'); if (bx) bx.focus({ preventScroll: true }); return; }
    const alvo = todos[Math.min(todos.length - 1, Math.max(0, i + d))];
    if (alvo) alvo.focus({ preventScroll: false });
  });
  // a miniatura que não carregou (19/12/2026): o "lazy" só busca a imagem quando ela aparece na tela, e o link assinado
  // vale 1 hora, então a imagem de uma conversa aberta há mais tempo voltava 400 do Storage e ficava quebrada.
  // Pede outro link, uma vez por imagem; não deu de novo, fica o nome do arquivo (o clique abre com um link novo).
  msgsEl.addEventListener('error', ev => {
    const img = ev.target;
    const caixa = img && img.tagName === 'IMG' ? img.parentElement : null;
    if (!caixa || !caixa.classList.contains('ch-img')) return;
    const caminho = caixa.dataset.caminho;
    if (img.dataset.tentou || !caminho) { caixa.classList.add('ch-img-sem'); return; }
    img.dataset.tentou = '1';
    urls.delete(caminho);
    img.removeAttribute('src');
    preencherImagens();
  }, true);
  // a barra do "Reagir": as setas andam pelos emojis
  msgsEl.addEventListener('keydown', ev => {
    const b = ev.target.closest('.ch-reagir-e');
    const d = b ? { ArrowRight: 1, ArrowLeft: -1 }[ev.key] : null;
    if (!d) return;
    ev.preventDefault();
    const todos = [...b.parentElement.querySelectorAll('.ch-reagir-e')];
    todos[(todos.indexOf(b) + d + todos.length) % todos.length].focus({ preventScroll: true });
  });

  async function enviar(reenvio = null) {
    const id = reenvio ? reenvio.id : novoId(), conversaId = reenvio ? reenvio.conversa_id : st.aberta;
    const junto = reenvio ? null : st.junto;
    const escrito = reenvio ? '' : ta.value.trim();
    // a tarefa que vai junto (20/12/2026): o endereço dela numa linha, no fim — o chat mostra o link com o título
    const texto = reenvio ? reenvio.texto || '' : junto
      ? (escrito ? escrito.slice(0, Math.max(0, MAX_TEXTO - junto.sis.href.length - 1)) + '\n' : '') + junto.sis.href
      : escrito.slice(0, MAX_TEXTO);
    const pendentes = reenvio ? reenvio._pendentes || [] : st.pendentes.slice();
    if (!conversaId || (!texto && !pendentes.length) || ehAvisos(conv(conversaId))) return;
    // a resposta: a citada vai junto (e a barra sai); no "Tentar de novo", a mesma de antes
    const respondeA = reenvio ? reenvio.responde_a || null : (st.respondendo && st.respondendo.id) || null;
    let m = reenvio;
    if (!m) {
      m = { id, conversa_id: conversaId, autor: eu, texto: texto || null, anexos: pendentes.map(p => ({ nome: p.nome, tamanho: p.tamanho, tipo: p.tipo })), criada_em: new Date().toISOString(), apagada_em: null, responde_a: respondeA, _enviando: true, _pendentes: pendentes };
      st.msgs.push(m);
      ta.value = ''; ajustar(); st.pendentes = []; desenharPendentes(); fecharEmojis(); st.respondendo = null; desenharRespondendo();
      st.junto = null; desenharJunto();
      pararDeDigitar();
    } else { m._enviando = true; m._erro = null; }
    desenharMensagens({ fim: true });
    try {
      const anexos = [];
      for (const p of pendentes) {
        const caminho = p.caminho || caminhoDoArquivo(conversaId, id, p.nome);
        if (!p.caminho) {
          const { error } = await supabase.storage.from('chat').upload(caminho, p.arquivo, { contentType: p.tipo, upsert: false, cacheControl: '3600' });
          if (error && !/exists|duplicate/i.test(String(error.message || error.error || ''))) throw new Error('O arquivo ' + p.nome + ' não subiu.');
          p.caminho = caminho;
        }
        anexos.push({ caminho, nome: p.nome, tamanho: p.tamanho, tipo: p.tipo });
      }
      // a regra do chat (a mesma do cartão do assistente): a que já tinha entrado — a resposta é que se perdeu — volta lida
      const r = await enviarMensagem(supabase, { id, conversaId, texto: texto || null, anexos, respondeA });
      if (r.erro) throw new Error(r.erro);
      const data = r.mensagem;
      Object.assign(m, { autor: eu, criada_em: new Date().toISOString(), ...data, anexos: data.anexos || anexos, _enviando: false, _erro: null, _pendentes: null });
      if (!reacoes.has(id)) reacoes.set(id, new Map());
      const c = conv(conversaId);
      if (c) { Object.assign(c, { ultima_em: m.criada_em, ultima_autor: eu, ultima_texto: m.texto, ultima_anexos: anexos.length, ultima_apagada: false, lido_ate: m.criada_em }); }
    } catch (e) { m._enviando = false; m._erro = (e && e.message) || 'A mensagem não foi.'; }
    st.msgs.sort(porData);
    if (st.aberta === conversaId) desenharMensagens({ fim: true });
    desenharLista();
  }

  // ---------- apagar a própria mensagem ----------
  async function apagar(id) {
    const m = st.msgs.find(x => x.id === id);
    st.confirmarApagar = null;
    if (!m || m.autor !== eu) return desenharMensagens();
    const caminhos = arquivosDe(m).map(a => a.caminho).filter(Boolean);
    try {
      if (caminhos.length && supabase.storage) await supabase.storage.from('chat').remove(caminhos).catch(() => {});
      const r = await apagarMensagem(supabase, id, eu);
      if (r.erro) throw new Error(r.erro);
      const data = r.mensagem;
      Object.assign(m, data || {}, { apagada_em: (data && data.apagada_em) || new Date().toISOString(), texto: null, anexos: [] });
      const c = conv(m.conversa_id), ultima = st.msgs[st.msgs.length - 1];
      if (c && ultima && ultima.id === id) c.ultima_apagada = true;
      try { ctl.anunciar('Mensagem apagada.'); } catch (e) { /* sem leitor */ }
    } catch (e) { mostrarErro('Não consegui apagar agora.'); }
    desenharMensagens(); desenharLista();
  }

  // ---------- o menu da conversa: silenciar; no grupo, as pessoas ----------
  function fecharMenu() { st.menu = false; menuEl.hidden = true; menuBtn.setAttribute('aria-expanded', 'false'); }
  function abrirMenu() {
    const c = conv(st.aberta);
    if (!c) return;
    st.menu = true;
    const itens = [['fixar', fixadas().includes(c.conversa_id) ? 'Tirar do alto da lista' : 'Fixar no alto da lista'], ['nao-lida', 'Marcar como não lida'],
      ['silenciar', c.silenciada ? 'Voltar a avisar' : ehAvisos(c) ? 'Silenciar (sem bipe nem aviso do Windows)' : 'Silenciar os avisos desta conversa']];
    if (c.tipo === 'grupo' && !ehAvisos(c)) itens.push(['pessoas', c.chave === 'escritorio' ? 'Quem está no grupo' : 'Pessoas e nome do grupo']);
    menuEl.innerHTML = itens.map(([k, t]) => '<button type="button" class="ch-menu-item" data-ch="' + k + '">' + escapeHtml(t) + '</button>').join('');
    menuEl.hidden = false; menuBtn.setAttribute('aria-expanded', 'true');
    menuEl.querySelector('button').focus({ preventScroll: true });
  }
  // fixar no alto da lista e marcar como não lida (20/12/2026, como no WhatsApp): só neste navegador, sem mexer no banco
  function fixarAberta() {
    const c = conv(st.aberta);
    if (!c) return;
    const r = alternarFixada(fixadas(), c.conversa_id, id => st.convs.has(id));
    menuBtn.focus({ preventScroll: true });
    if (r.cheia) { mostrarErro('Já são ' + MAX_FIXADAS + ' conversas fixadas no alto: tire uma delas pra fixar esta.'); return; }
    gravarIds(CHAVE_FIXADAS, r.lista);
    desenharLista();
    mostrarFeito(r.fixada ? 'Fixada no alto da lista.' : 'Tirada do alto da lista.');
  }
  function marcarNaoLida() {
    const c = conv(st.aberta);
    if (!c) return;
    const mk = marcadas();
    if (!mk.includes(c.conversa_id)) gravarIds(CHAVE_MARCADAS, [c.conversa_id, ...mk]);
    // a conversa fecha (aberta, ela voltaria a ser lida): volta pra lista, com o foco na linha dela
    clearTimeout(timerLido);
    st.aberta = null; st.vista = 'lista'; st.menu = false; guardarAba(); aplicarColunas(); desenharLista(); contar();
    try { ctl.anunciar('Marcada como não lida.'); } catch (e) { /* sem leitor */ }
    setTimeout(() => { const b = ul.querySelector('.ch-linha[data-conversa="' + CSS.escape(c.conversa_id) + '"]'); if (b && !celular) b.focus({ preventScroll: true }); }, 20);
  }
  async function silenciar() {
    const c = conv(st.aberta);
    if (!c) return;
    const v = !c.silenciada;
    const { error } = await supabase.from('chat_membros').update({ silenciada: v }).eq('conversa_id', c.conversa_id).eq('email', eu);
    if (error) return mostrarErro('Não consegui mudar agora.');
    c.silenciada = v; desenharCabecalho(); desenharLista(); contar();
    try { ctl.anunciar(v ? 'Conversa silenciada: sem aviso nem bipe.' : 'Os avisos desta conversa voltaram.'); } catch (e) { /* sem leitor */ }
  }

  // ---------- o grupo: quem está, pôr alguém, trocar o nome, sair ----------
  function desenharGrupo(erro = '') {
    const c = conv(st.aberta);
    if (!c) return;
    vGrupo.querySelector('.ch-cab-quem b').textContent = tituloDaConversa(c, eu);
    vGrupo.querySelector('.ch-cab-quem small').textContent = (c.membros || []).length + ' pessoas';
    const fixo = c.chave === 'escritorio';
    const fora = st.pessoas.filter(e => !(c.membros || []).includes(e));
    vGrupo.querySelector('.ch-grupo-corpo').innerHTML =
      '<ul class="ch-membros">' + (c.membros || []).map(e => '<li>' + avatar(nomeDe(e), { online: st.online.has(e) }) + '<span>' + escapeHtml(nomeDe(e)) + (e === eu ? ' (você)' : '') + '</span>'
        + (st.online.has(e) ? '<small>online</small>' : '') + '</li>').join('') + '</ul>'
      + (fixo ? '<p class="ch-nota">Todo mundo que tem login no sistema está neste grupo.</p>'
        : (fora.length ? '<label class="ch-campo">Pôr alguém no grupo<span class="ch-linha-form"><select data-ch="quem-por">' + fora.map(e => '<option value="' + escapeHtml(e) + '">' + escapeHtml(nomeDe(e)) + '</option>').join('')
          + '</select><button type="button" class="as-botao" data-ch="por">Pôr</button></span></label>' : '')
          + '<label class="ch-campo">Nome do grupo<span class="ch-linha-form"><input type="text" maxlength="60" data-ch="novo-nome" value="' + escapeHtml(c.titulo || '') + '"><button type="button" class="as-botao" data-ch="renomear">Trocar</button></span></label>'
          + '<div class="ch-form-botoes">' + (st.confirmarSair ? '<span class="ch-confirma">Sair de “' + escapeHtml(c.titulo || 'grupo') + '”? <button type="button" class="as-botao as-botao-link" data-ch="sair-sim">Sair</button> <button type="button" class="as-botao as-botao-link" data-ch="sair-nao">Cancelar</button></span>'
            : '<button type="button" class="as-botao" data-ch="sair">Sair do grupo</button>') + '</div>')
      + '<div class="ch-erro" role="alert"' + (erro ? '' : ' hidden') + '>' + escapeHtml(erro) + '</div>';
  }
  const erroDoBanco = (error, padrao) => { const t = String((error && error.message) || ''); return /login|grupo|pessoa|nome|sair|acesso/i.test(t) && t.length < 120 ? t.charAt(0).toUpperCase() + t.slice(1) + '.' : padrao; };
  async function acaoNoGrupo(acao) {
    const c = conv(st.aberta);
    if (!c) return;
    let r;
    if (acao === 'por') r = await supabase.rpc('chat_grupo_adicionar', { c: c.conversa_id, email: vGrupo.querySelector('[data-ch="quem-por"]').value });
    else if (acao === 'renomear') r = await supabase.rpc('chat_grupo_renomear', { c: c.conversa_id, titulo: vGrupo.querySelector('[data-ch="novo-nome"]').value });
    else if (acao === 'sair') r = await supabase.rpc('chat_grupo_sair', { c: c.conversa_id });
    st.confirmarSair = false;
    if (r && r.error) return desenharGrupo(erroDoBanco(r.error, 'Não consegui agora. Tente de novo.'));
    if (acao === 'sair') { st.aberta = null; st.vista = 'lista'; guardarAba(); await sincronizar(); aplicarColunas(); return; }
    await sincronizar();
    desenharGrupo(); desenharCabecalho();
  }

  // ---------- grupo novo ----------
  function desenharNovo() {
    const lista = st.pessoas.filter(e => e !== eu);
    vNovo.querySelector('.ch-quem-lista').innerHTML = lista.map(e => '<label class="ch-quem-item"><input type="checkbox" value="' + escapeHtml(e) + '">' + avatar(nomeDe(e), { online: st.online.has(e) }) + '<span>' + escapeHtml(nomeDe(e)) + '</span></label>').join('')
      || '<p class="ch-nota">Ninguém mais com login no sistema.</p>';
    const er = vNovo.querySelector('.ch-erro'); er.hidden = true; er.textContent = '';
  }
  async function criarGrupo() {
    const nome = vNovo.querySelector('[data-ch="nome-grupo"]').value.trim();
    const emails = [...vNovo.querySelectorAll('.ch-quem-item input:checked')].map(i => i.value);
    const er = vNovo.querySelector('.ch-erro');
    const falhou = t => { er.textContent = t; er.hidden = false; };
    if (!nome) return falhou('Dê um nome ao grupo.');
    if (!emails.length) return falhou('Escolha quem entra.');
    const { data, error } = await supabase.rpc('chat_criar_grupo', { titulo: nome, emails });
    if (error || !data) return falhou(erroDoBanco(error, 'Não consegui criar o grupo agora.'));
    vNovo.querySelector('[data-ch="nome-grupo"]').value = '';
    await sincronizar();
    abrirConversa(String(data));
  }

  // ---------- os cliques (um ouvinte só) ----------
  el.addEventListener('click', async ev => {
    const emo = ev.target.closest('.ch-emoji');
    if (emo && el.contains(emo)) { escolherEmoji(emo.dataset.emoji, ev.detail === 0); return; }
    const abaE = ev.target.closest('.ch-emoji-aba');
    if (abaE && el.contains(abaE)) {
      st.abaEmoji = abaE.dataset.abaEmoji; desenharEmojis();
      const nova = emojisEl.querySelector('.ch-emoji-aba[aria-pressed="true"]');
      if (nova && ev.detail === 0) nova.focus({ preventScroll: true });
      return;
    }
    if (st.emojis && !ev.target.closest('.ch-emojis') && !ev.target.closest('[data-ch="emojis"]') && ev.target !== ta) fecharEmojis();
    const alvo = ev.target.closest('[data-ch], .ch-linha, .ch-achada, .ch-img, .ch-arq[data-caminho]');
    // a barra do "Reagir" aberta: clicar fora dela fecha (e o clique segue valendo)
    const fecharBarra = !!st.reagindo && !ev.target.closest('.ch-reagir-barra') && !(alvo && alvo.dataset.ch === 'reagir');
    if (!alvo || !el.contains(alvo)) { if (fecharBarra) fecharBarraReagir(); if (st.menu && !ev.target.closest('.ch-menu-lugar')) fecharMenu(); return; }
    if (fecharBarra) fecharBarraReagir();
    if (st.menu && !alvo.closest('.ch-menu-lugar')) fecharMenu();
    if (alvo.classList.contains('ch-linha')) {
      if (alvo.dataset.conversa) return abrirConversa(alvo.dataset.conversa);
      const pessoa = alvo.dataset.pessoa, ja = minhaConversaCom(pessoa);
      if (ja) return abrirConversa(ja.conversa_id);
      alvo.disabled = true;
      const { data, error } = await supabase.rpc('chat_abrir_direta', { outro: pessoa });
      alvo.disabled = false;
      if (error || !data) { st.erro = erroDoBanco(error, 'Não consegui abrir a conversa agora.'); desenharLista(); return; }
      await sincronizar();
      return abrirConversa(String(data));
    }
    if (alvo.classList.contains('ch-achada')) return abrirConversa(alvo.dataset.conversa, { destacar: alvo.dataset.msg });
    if (alvo.classList.contains('ch-img')) return abrirArquivo(alvo.dataset.caminho, alvo.dataset.nome, false);
    if (alvo.classList.contains('ch-arq')) return abrirArquivo(alvo.dataset.caminho, alvo.dataset.nome, true);
    const k = alvo.dataset.ch;
    if (k === 'voltar') { st.vista = 'lista'; st.menu = false; guardarAba(); aplicarColunas(); desenharLista(); setTimeout(() => { const b = ul.querySelector('.ch-linha'); if (b && !celular) b.focus({ preventScroll: true }); }, 20); }
    else if (k === 'voltar-conversa') { st.vista = 'conversa'; guardarAba(); aplicarColunas(); }
    else if (k === 'menu') { if (st.menu) fecharMenu(); else abrirMenu(); }
    else if (k === 'emojis') {
      if (st.emojis) fecharEmojis();
      else { abrirEmojis(); if (ev.detail === 0) { const b = emojisEl.querySelector('.ch-emoji'); if (b) b.focus({ preventScroll: true }); } }
    }
    else if (k === 'silenciar') { fecharMenu(); silenciar(); }
    else if (k === 'fixar') { fecharMenu(); fixarAberta(); }
    else if (k === 'nao-lida') { fecharMenu(); marcarNaoLida(); }
    else if (k === 'pessoas') { fecharMenu(); st.vista = 'grupo'; st.confirmarSair = false; guardarAba(); if (!st.pessoas.length) await carregarPessoas(); desenharGrupo(); aplicarColunas(); }
    else if (k === 'por' || k === 'renomear' || k === 'sair-sim') acaoNoGrupo(k === 'sair-sim' ? 'sair' : k);
    else if (k === 'sair') { st.confirmarSair = true; desenharGrupo(); }
    else if (k === 'sair-nao') { st.confirmarSair = false; desenharGrupo(); }
    else if (k === 'novo-grupo') { st.vista = 'novo'; guardarAba(); if (!st.pessoas.length) await carregarPessoas(); desenharNovo(); aplicarColunas(); setTimeout(() => vNovo.querySelector('[data-ch="nome-grupo"]').focus({ preventScroll: true }), 20); }
    else if (k === 'criar-grupo') criarGrupo();
    // o sininho do rodapé abre e fecha "Avisos deste computador" (até 26/10/2026, um clique nele desligava o bipe)
    else if (k === 'avisos') abrirPainelAvisos(!st.painelAvisos, { foco: ev.detail === 0 });
    else if (k === 'avisos-fechar') { abrirPainelAvisos(false); if (avisosBtn) avisosBtn.focus({ preventScroll: true }); }
    else if (k === 'avisos-testar') { await testarAviso(); focarNoPainel('.ch-pa-teste .as-botao'); rolarProTeste(); }
    else if (k === 'ativar-pa') { await pedirAvisos(); focarNoPainel('[data-ch="avisos-testar"]'); }
    // o sistema como aplicativo (20/12/2026): a janela do navegador pergunta; o painel diz como ficou
    else if (k === 'app-instalar') {
      const r = await pedirInstalacao();
      desenharAvisos();
      try { ctl.anunciar(r === 'aceito' ? 'Aplicativo instalado.' : r === 'recusado' ? 'O aplicativo não foi instalado.' : 'O navegador não ofereceu instalar agora: o painel diz onde fica o Instalar no menu.'); } catch (e) { /* sem leitor */ }
      focarNoPainel('[data-ch="app-instalar"]'); focarNoPainel('[data-ch="avisos-testar"]');
    }
    else if (k === 'bipe-alternar') {
      gravarLocal(CHAVE_BIPE, somLigado() ? 'nao' : 'sim'); st.teste = null; desenharAvisos();
      try { ctl.anunciar(somLigado() ? 'Bipe ligado.' : 'Bipe desligado.'); } catch (e) { /* sem leitor */ }
      if (somLigado()) bipe();
      focarNoPainel('[data-ch="bipe-alternar"]');
    }
    else if (k === 'teste-tudo' || k === 'teste-sem-aviso' || k === 'teste-sem-bipe') {
      if (st.teste) st.teste.resposta = k.slice(6);
      desenharPainelAvisos(); focarNoPainel('.ch-pa-teste .as-botao'); rolarProTeste();
    }
    else if (k === 'ativar') { gravarLocal(CHAVE_ATIVAR, diaDeHoje()); pedirAvisos(); }
    else if (k === 'agora-nao') { gravarLocal(CHAVE_ATIVAR, diaDeHoje()); desenharAvisos(); }
    else if (k === 'tirar') { st.pendentes = st.pendentes.filter(p => p.id !== alvo.dataset.id); desenharPendentes(); }
    else if (k === 'apagar') { st.confirmarApagar = alvo.dataset.id; desenharMensagens(); const b = msgsEl.querySelector('[data-ch="apagar-nao"]'); if (b) b.focus({ preventScroll: true }); }
    else if (k === 'apagar-nao') { st.confirmarApagar = null; desenharMensagens(); }
    else if (k === 'apagar-sim') apagar(alvo.dataset.id);
    else if (k === 'reenviar') { const m = st.msgs.find(x => x.id === alvo.dataset.id); if (m) enviar(m); }
    else if (k === 'responder') responder(alvo.dataset.id);
    else if (k === 'tarefa') virarTarefa(alvo.dataset.id);
    // as reações (07/12/2026): a barra do "Reagir", o emoji dela, o "+" (o painel inteiro) e a reação embaixo do balão
    else if (k === 'reagir') abrirBarraReagir(alvo.dataset.id, { teclado: ev.detail === 0 });
    else if (k === 'reagir-com' || k === 'reacao') {
      const id = alvo.dataset.id, emoji = alvo.dataset.emoji;
      reagir(id, reacaoNova(minhaReacao(id), emoji));
      if (ev.detail === 0) focarReagir(id, emoji);
    }
    else if (k === 'reagir-mais') { const id = alvo.dataset.id; st.reagindo = null; desenharMensagens(); abrirEmojis({ para: id, teclado: ev.detail === 0 }); }
    else if (k === 'nao-responder') desistirDeResponder({ foco: true });
    else if (k === 'sem-junto') { st.junto = null; desenharJunto(); ta.focus({ preventScroll: true }); try { ctl.anunciar('A tarefa não vai mais junto.'); } catch (e) { /* sem leitor */ } }
    else if (k === 'ir-citada') irParaMensagem(alvo.dataset.id);
    else if (k === 'antigas') {
      const primeira = st.msgs.find(m => !m._enviando && !m._erro);
      if (!primeira) return;
      const altura = msgsEl.scrollHeight - msgsEl.scrollTop;
      try { const mais = await carregarMensagens(st.aberta, { antesDe: primeira.criada_em }); st.msgs = mesclar(st.msgs, mais); st.temAntigas = mais.length >= 50; } catch (e) { mostrarErro(e.message); }
      desenharMensagens({ manter: altura });
      completarReacoes();
    }
    else if (k === 'tentar') { st.erro = ''; desenharLista(); await carregarPessoas(); sincronizar(); }
  });
  el.addEventListener('keydown', ev => {
    if (ev.key === 'Escape' && st.emojis) {
      ev.preventDefault(); ev.stopPropagation();
      const naCaixa = ev.target === ta, para = st.emojiPara;
      fecharEmojis();
      // o painel aberto pra reagir: o foco volta pro "Reagir" da mensagem
      if (para) focarReagir(para); else if (!naCaixa) emojiBtn.focus({ preventScroll: true });
      return;
    }
    if (ev.key === 'Escape' && st.reagindo) { ev.preventDefault(); ev.stopPropagation(); fecharBarraReagir({ foco: true }); return; }
    if (ev.key === 'Escape' && st.menu) { ev.preventDefault(); ev.stopPropagation(); fecharMenu(); menuBtn.focus({ preventScroll: true }); return; }
    // Esc no painel dos avisos (ou no sininho): fecha só ele
    if (ev.key === 'Escape' && st.painelAvisos && (painelEl.contains(ev.target) || ev.target === avisosBtn)) {
      ev.preventDefault(); ev.stopPropagation(); abrirPainelAvisos(false); if (avisosBtn) avisosBtn.focus({ preventScroll: true }); return;
    }
    // Esc na conversa com a resposta montada: desiste dela (o painel fica aberto)
    if (ev.key === 'Escape' && st.respondendo && vConversa.contains(ev.target)) { ev.preventDefault(); ev.stopPropagation(); desistirDeResponder({ foco: true }); }
  });

  // ---------- o tempo real ----------
  function aoChegar(m, { contada = false } = {}) {
    if (!m || !m.conversa_id || !m.id) return;
    const c = conv(m.conversa_id);
    // conversa nova pra mim (o grupo que alguém criou, a de avisos no primeiro aviso): o número vem do banco; depois segue
    // como sempre, sem contar de novo — e o aviso sai com a mensagem de verdade (o botão do aviso do sistema vem nela)
    if (!contada && (!c || (c._recem && Date.now() - c._recem < 30e3))) {
      sincronizar().then(() => { if (conv(m.conversa_id)) aoChegar(m, { contada: true }); });
      return;
    }
    if (!c) return;
    const ja = st.msgs.find(x => x.id === m.id);
    if (st.aberta === m.conversa_id) {
      if (ja) Object.assign(ja, m, { _enviando: false, _erro: null });
      else { st.msgs.push(m); st.msgs.sort(porData); }
      if (!reacoes.has(m.id)) reacoes.set(m.id, new Map());   // nasce sem reação: não precisa ler
      if (st.vista === 'conversa') desenharMensagens();
    }
    const novaUltima = !c.ultima_em || String(m.criada_em) >= String(c.ultima_em) || !c.ultima_autor;
    if (novaUltima) Object.assign(c, { ultima_em: m.criada_em, ultima_autor: m.autor, ultima_texto: m.texto, ultima_anexos: arquivosDe(m).length, ultima_apagada: !!m.apagada_em });
    if (m.autor === eu) { if (!c.lido_ate || m.criada_em > c.lido_ate) c.lido_ate = m.criada_em; }
    else if (vendo(m.conversa_id)) { reivindicar(String(m.id), 0); marcarLido(); try { ctl.anunciar(nomeDe(m.autor) + ': ' + (m.texto || 'arquivo')); } catch (e) { /* sem leitor */ } }
    else if (!ja) { if (!contada) c.nao_lidas = (c.nao_lidas || 0) + 1; avisarDe(c, m); }
    desenharLista(); contar();
  }
  function aoMudarMensagem(m) {
    if (!m || !m.id) return;
    const local = st.msgs.find(x => x.id === m.id);
    if (local) { Object.assign(local, m); if (st.vista === 'conversa') desenharMensagens(); }
    // a citada de uma página antiga (apagaram a original): as citações e a barra acompanham
    const fora = citadas.get(m.id);
    if (fora) { Object.assign(fora, m); if (!local && st.vista === 'conversa' && st.msgs.some(x => x.responde_a === m.id)) desenharMensagens(); }
    if (st.respondendo && st.respondendo.id === m.id) desenharRespondendo();
    const c = conv(m.conversa_id);
    if (c && m.apagada_em) {
      if (c.ultima_em && m.criada_em === c.ultima_em) c.ultima_apagada = true;
      // a que eu não tinha lido some das não lidas
      if (m.autor !== eu && c.nao_lidas && (!c.lido_ate || m.criada_em > c.lido_ate)) c.nao_lidas--;
      desenharLista(); contar();
    }
  }
  function aoMudarMembro(r) {
    if (!r || !r.conversa_id) return;
    const c = conv(r.conversa_id);
    if (r.email === eu) {
      if (!c) return;
      c.silenciada = !!r.silenciada;
      // li em outra tela: as não lidas daqui somem
      if (r.lido_ate && (!c.lido_ate || r.lido_ate > c.lido_ate)) { c.lido_ate = r.lido_ate; if (c.ultima_em && r.lido_ate >= c.ultima_em) c.nao_lidas = 0; }
      desenharLista(); contar();
      if (st.aberta === r.conversa_id) desenharCabecalho();
      return;
    }
    if (st.aberta === r.conversa_id) {
      const m = st.membros.find(x => x.email === r.email);
      if (m) Object.assign(m, r); else st.membros.push(r);
      if (st.vista === 'conversa') desenharMensagens();
    }
  }
  // A ligação ao vivo. 26/10/2026: quando o servidor encerra a ligação (o login venceu com o computador dormindo, a aba
  // parada), a biblioteca não volta sozinha — e a tela ficava o resto do dia conferindo a cada minuto, com o aviso atrasado
  // e em dobro com outra aba. Agora a tela troca o canal: logo depois de fechar (esperaParaReligar), ou, depois de um erro
  // de que a biblioteca tenta voltar sozinha, se em 20 s ela não voltou; e na hora, quando a tela volta pra frente ou a
  // internet volta. Cada canal novo tem um nome novo (a biblioteca devolve o canal velho com o mesmo nome se ele ainda
  // estiver na lista dela), e o que vier de um canal já trocado não conta
  let canal = null, online = null, nCanal = 0, religarTimer = null, religarEm = 0, quedas = 0;
  const caiuAgora = () => { if (!st.caiu) { st.caiu = true; desenharPainelAvisos(); } };
  function montarCanal() {
    const c = supabase.channel('chat-db:' + eu + (nCanal ? ':' + nCanal : ''));
    nCanal++;
    canal = c;
    const deste = f => p => { if (c === canal) f(p); };
    c.on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'chat_mensagens' }, deste(p => aoChegar(p && p.new)))
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'chat_mensagens' }, deste(p => aoMudarMensagem(p && p.new)))
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'chat_membros', filter: 'email=eq.' + eu }, deste(() => sincronizar()))
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'chat_membros' }, deste(p => aoMudarMembro(p && p.new)))
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'chat_conversas' }, deste(p => { const r = p && p.new, cv = r && conv(r.id); if (cv && r.titulo !== cv.titulo) { cv.titulo = r.titulo; desenharLista(); desenharCabecalho(); } }));
    // as reações (07/12/2026): a nova e a trocada ou tirada (ninguém apaga linha), só com a tabela no banco (sondarReacoes)
    if (reacoesOk === true) {
      c.on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'chat_reacoes' }, deste(p => aoReagir(p && p.new)))
        .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'chat_reacoes' }, deste(p => aoReagir(p && p.new)));
    }
    c.subscribe(status => {
      if (c !== canal) return;
      if (status === 'SUBSCRIBED') {
        quedas = 0; pararReligar();
        if (st.caiu) { st.caiu = false; desenharPainelAvisos(); sincronizar({ avisar: true }); if (st.aberta) recarregarAberta(); }
      }
      else if (status === 'CLOSED') { caiuAgora(); agendarReligar(esperaParaReligar(quedas++)); }
      else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') { caiuAgora(); agendarReligar(Math.max(20000, esperaParaReligar(quedas++))); }
    });
    return c;
  }
  function pararReligar() { if (religarTimer) clearTimeout(religarTimer); religarTimer = null; religarEm = 0; }
  // marca a troca do canal daqui a ms (se já tem uma marcada pra antes, fica a de antes)
  function agendarReligar(ms) {
    const quando = Date.now() + Math.max(0, ms);
    if (religarTimer && religarEm <= quando) return;
    pararReligar();
    religarEm = quando;
    religarTimer = setTimeout(() => { religarTimer = null; religarEm = 0; religar(); }, Math.max(0, ms));
  }
  async function religar() {
    if (!st.caiu || typeof supabase.channel !== 'function') return;
    const velho = canal;
    canal = null;   // daqui em diante, o que vier do canal velho não conta
    if (velho && typeof supabase.removeChannel === 'function') { try { await Promise.race([supabase.removeChannel(velho), espera(5000)]); } catch (e) { /* já tinha caído */ } }
    try { if (supabase.realtime && typeof supabase.realtime.setAuth === 'function') await supabase.realtime.setAuth(); } catch (e) { /* segue com o token da sessão */ }
    try { montarCanal(); } catch (e) { canal = null; agendarReligar(esperaParaReligar(quedas++)); }
    // a presença fechada (fora da lista da biblioteca) volta junto; com erro, a biblioteca tenta sozinha
    if (online && online.state === 'closed') ligarPresenca();
  }
  // o "digitando…" (20/12/2026): o sinal desta aba (a conversa e quando foi mandado) e, enquanto alguém aparece
  // escrevendo, a conferência de 1,5 em 1,5 s (o sinal vence sozinho, mesmo sem presença nova: a aba de quem escrevia fechou)
  const desdeOnline = new Date().toISOString();
  let sinal = { conversa: null, em: 0 }, timerParar = null, timerDigitando = null;
  // quem escreve, só nas conversas que são minhas (o canal é de todos: o resto não muda nada aqui)
  function digitandoAgora() {
    const m = quemDigita(st.presenca, eu);
    for (const c of [...m.keys()]) if (!st.convs.has(c)) m.delete(c);
    return m;
  }
  function conferirDigitando() {
    clearTimeout(timerDigitando);
    if (!st.digitando.size) return;
    timerDigitando = setTimeout(() => {
      const novo = digitandoAgora();
      const igual = mesmoDigitando(novo, st.digitando);
      st.digitando = novo;
      if (!igual) { desenharLista(); if (st.vista === 'conversa') desenharCabecalho(); }
      conferirDigitando();
    }, 1500);
  }
  async function sinalDigitando(conversa) {
    const o = online;
    if (!o || typeof o.track !== 'function') return;
    const agora = Date.now();
    if (conversa) {
      if (sinal.conversa === conversa && agora - sinal.em < DIGITANDO_SINAL_MS) return;
      sinal = { conversa, em: agora };
      try { await o.track({ desde: desdeOnline, digitando: conversa, ate: agora + DIGITANDO_MS }); } catch (e) { /* sem presença */ }
    } else {
      if (!sinal.conversa) return;
      sinal = { conversa: null, em: 0 };
      try { await o.track({ desde: desdeOnline }); } catch (e) { /* sem presença */ }
    }
  }
  // quem escreve: o sinal enquanto há texto na conversa aberta; parou de escrever por 4 s, apagou tudo ou saiu da caixa, sai
  function aoDigitar() {
    const c = conv(st.aberta);
    clearTimeout(timerParar);
    if (!c || ehAvisos(c) || !ta.value.trim()) { sinalDigitando(null); return; }
    sinalDigitando(c.conversa_id);
    timerParar = setTimeout(() => sinalDigitando(null), 4000);
  }
  function pararDeDigitar() { clearTimeout(timerParar); sinalDigitando(null); }
  // quem está com o sistema aberto: o canal privado "chat:online" (só com login)
  function ligarPresenca() {
    try {
      const o = supabase.channel('chat:online', { config: { private: true, presence: { key: eu } } });
      online = o;
      o.on('presence', { event: 'sync' }, () => {
        if (o !== online) return;
        let s = {};
        try { s = o.presenceState() || {}; } catch (e) { s = {}; }
        // a tela só se desenha de novo quando muda o que ela mostra: quem está online ou quem escreve nas minhas
        // conversas (o sinal de quem escreve volta de 3 em 3 s, e a lista desenhada de novo a cada um piscaria)
        const on = new Set(Object.keys(s).map(k => k.toLowerCase()));
        st.presenca = s;
        const dig = digitandoAgora();
        const mudou = !st.presencaLida || on.size !== st.online.size || [...on].some(e => !st.online.has(e)) || !mesmoDigitando(dig, st.digitando);
        st.presencaLida = true; st.online = on; st.digitando = dig;
        if (mudou) {
          desenharLista(); if (st.vista === 'conversa') desenharCabecalho(); if (st.vista === 'grupo') desenharGrupo();
          try { ctl.status(); } catch (e) { /* sem balão */ }
        }
        conferirDigitando();
      }).subscribe(async status => { if (o === online && status === 'SUBSCRIBED') { sinal = { conversa: null, em: 0 }; try { await o.track({ desde: desdeOnline }); } catch (e) { /* sem presença */ } } });
    } catch (e) { online = null; }
  }
  async function ligarTempoReal() {
    if (typeof supabase.channel !== 'function') return;
    try { if (supabase.realtime && typeof supabase.realtime.setAuth === 'function') await supabase.realtime.setAuth(); } catch (e) { /* segue com o token da sessão */ }
    try { montarCanal(); } catch (e) { canal = null; }
    ligarPresenca();
  }

  // ---------- a vida da aba ----------
  // voltou pra tela (o computador acordou, a janela veio pra frente): a ligação, se caiu, o que chegou enquanto isso e o
  // lido da conversa aberta
  let ultimaVolta = 0;
  const aoVoltar = () => {
    if (!st.pronto) return;
    if (st.caiu) agendarReligar(0);
    if (st.aberta && vendo(st.aberta)) marcarLido();
    if (Date.now() - ultimaVolta > 30e3) { ultimaVolta = Date.now(); sincronizar({ avisar: true }); }
  };
  window.addEventListener('focus', aoVoltar);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') aoVoltar(); });
  window.addEventListener('online', () => { sincronizar({ avisar: true }); if (st.caiu) agendarReligar(1000); });
  // o navegador passou a oferecer instalar, ou instalou: o painel dos avisos acompanha
  window.addEventListener('mr:app-instalavel', () => desenharAvisos());
  window.addEventListener('mr:app-instalado', () => desenharAvisos());
  // a conferência de garantia: a cada 5 minutos (a cada 1 com o tempo real fora)
  setInterval(() => { if (document.visibilityState === 'visible' || st.caiu) sincronizar({ avisar: true }); }, 60e3 * 5);
  // a cada minuto: com a ligação fora, confere as mensagens; e o canal que parou sem avisar (fechado ou com erro, sem
  // nada marcado pra religar) entra na fila de religar
  setInterval(() => {
    const est = canal && typeof canal.state === 'string' ? canal.state : '';
    if (est && est !== 'joined' && est !== 'joining' && !religarTimer) { caiuAgora(); agendarReligar(esperaParaReligar(quedas++)); }
    if (st.caiu) sincronizar({ avisar: true });
  }, 60e3);

  async function comecar() {
    desenharLista();
    try { await supabase.rpc('chat_preparar'); } catch (e) { /* o grupo de todos vem na próxima */ }
    await Promise.all([carregarPessoas(), sincronizar(), sondarReacoes()]);
    ligarTempoReal();
    if (st.vista === 'conversa' && st.aberta && conv(st.aberta)) abrirConversa(st.aberta, { restaurar: !ctl.ativa() });
    else if (st.vista === 'novo') desenharNovo();
    else if (st.vista === 'grupo' && conv(st.aberta) && !soLer()) desenharGrupo();
    else if (st.vista !== 'lista') { st.vista = 'lista'; guardarAba(); }
    aplicarColunas();
  }
  aplicarColunas();
  comecar();

  return {
    aoMostrar({ foco = false } = {}) {
      // a conversa que aparece aberta deixa de ser marcada como não lida
      if (st.vista === 'conversa' && st.aberta) tirarMarca(st.aberta);
      aplicarColunas(); desenharLista(); desenharAvisos();
      if (st.vista === 'conversa' && st.aberta) {
        desenharCabecalho();
        if ((conv(st.aberta) || {}).nao_lidas) recarregarAberta(); else marcarLido();
        if (foco && !celular && !soLer()) setTimeout(() => ta.focus({ preventScroll: true }), 30);
        msgsEl.scrollTop = msgsEl.scrollHeight;
      }
    },
    aoEsconder() { fecharMenu(); fecharEmojis(); fecharBarraReagir(); if (st.painelAvisos) abrirPainelAvisos(false); },
    status() {
      const outros = [...st.online].filter(e => e !== eu).map(nomeDe);
      if (!st.pronto) return 'Abrindo…';
      return outros.length ? (outros.length <= 3 ? outros.join(', ') + ' online' : outros.length + ' pessoas online') : 'Ninguém mais online agora';
    },
    abrirConversa: id => abrirConversa(id, { mostrar: true })
  };
}
