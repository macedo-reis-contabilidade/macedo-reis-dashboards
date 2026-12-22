// =====================================================================
// MACEDO & REIS — O erro que ninguém conta (22/12/2026)
// O botão que não responde, a parte da tela que não aparece: quando o navegador para no meio de uma conta da tela, a pessoa
// recarrega e segue, e ninguém fica sabendo. Aqui o erro vai pro banco (erros_de_tela, pela função registrar_erro_de_tela):
// a tela, a mensagem, o arquivo e a linha e o navegador — nunca quem estava usando nem o que estava na tela. O mesmo erro
// soma no mesmo registro. Quem lê é quem cuida do sistema, pra consertar antes de alguém reclamar.
//   - os ouvintes entram ao carregar este arquivo (o auth-guard.js o importa primeiro): pega também o que quebra no começo;
//   - o que fica de fora (ehBarulho): a internet que cai, a leitura desistida, as extensões do navegador e o aviso de
//     tamanho do próprio navegador;
//   - até LIMITE erros diferentes por tela aberta, cada um uma vez: a tela em laço não enche o banco;
//   - guardar nunca atrapalha a tela: qualquer falha aqui morre calada.
// Testes: tests/erros-tela.test.mjs e tests/harness/erros-tela.py.
// =====================================================================

export const LIMITE = 5;

// a internet, a troca de tela no meio de uma leitura, as extensões e o navegador: não são defeito da tela
const BARULHO = [/failed to fetch/i, /networkerror/i, /load failed/i, /network ?(connection|request)/i, /\baborted?\b/i, /aborterror/i,
  /resizeobserver/i, /^script error\.?$/i, /tempo esgotado:/i, /\bextension\b/i, /auth session missing/i, /\block\b.*(stolen|broken|timed out)/i];
const DE_FORA = /(chrome|moz|safari-web|ms-browser)-extension:|^(user-script|webkit-masked-url):/i;
export const ehBarulho = (mensagem, pilha = '') => BARULHO.some(r => r.test(String(mensagem || ''))) || DE_FORA.test(String(pilha || ''));

/** A mensagem sem o que poderia ser de um cliente: o texto entre aspas comprido, o e-mail, o número grande e o id. */
export function limpar(texto) {
  return String(texto ?? '').replace(/\s+/g, ' ')
    .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, '<e-mail>')
    .replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, '<id>')
    .replace(/(["'“‘`])[^"'”’`]{41,}(["'”’`])/g, '$1…$2')
    .replace(/\d[\d.,/-]{5,}\d/g, '<número>').trim().slice(0, 300);
}

/** Onde foi: o primeiro arquivo do sistema na pilha, com a linha ("assets/js/x.js:12"); sem ele, o do próprio aviso. */
export function ondeFoi(pilha, arquivo = '', linha = 0, raiz = '') {
  const curto = u => { let s = String(u || ''); if (raiz && s.startsWith(raiz)) s = s.slice(raiz.length); else s = s.replace(/^https?:\/\/[^/]+\//, m => (raiz ? m : '')); return s.replace(/[?#].*$/, ''); };
  const daqui = [...String(pilha || '').matchAll(/(https?:\/\/[^\s()]+?):(\d+)(?::\d+)?(?=[\s)]|$)/g)].find(m => !raiz || m[1].startsWith(raiz));
  if (daqui) return (curto(daqui[1]) + ':' + daqui[2]).slice(0, 160);
  return arquivo ? (curto(arquivo) + (linha ? ':' + linha : '')).slice(0, 160) : '';
}

/** O navegador e o número dele: "Chrome 143", "Edge 143", "Safari", "Firefox 140". */
export function qualNavegador(ua = '') {
  const m = /(Edg|OPR|Firefox|Chrome)\/(\d+)/g, achados = [...String(ua).matchAll(m)], nome = { Edg: 'Edge', OPR: 'Opera', Firefox: 'Firefox', Chrome: 'Chrome' };
  const a = achados.find(x => x[1] !== 'Chrome') || achados[0];
  return (a ? nome[a[1]] + ' ' + a[2] : /Safari/.test(ua) ? 'Safari' : 'outro') + (/Mobi|Android|iPhone|iPad/i.test(ua) ? ' (celular)' : '');
}

/** O registro de um erro, ou nulo quando é barulho. erro: o Error (ou o que foi lançado); aviso: { message, filename, lineno }. */
export function registroDoErro({ erro, aviso = {}, tela = '', raiz = '' }) {
  const pilha = (erro && erro.stack) || '', nome = erro && erro.name && erro.name !== 'Error' ? erro.name + ': ' : '';
  const texto = erro && typeof erro === 'object' ? nome + (erro.message || erro.error_description || erro.code || 'erro sem mensagem') : String(erro ?? aviso.message ?? '');
  if (!texto || ehBarulho(texto, pilha + ' ' + (aviso.filename || ''))) return null;
  return { p_tela: tela.slice(0, 80) || 'index.html', p_mensagem: limpar(texto) || 'erro sem mensagem', p_onde: ondeFoi(pilha, aviso.filename, aviso.lineno, raiz) };
}

let mandar = null;
const fila = [], vistos = new Set();
/** Liga o envio, com a pessoa já dentro (quem chama é o auth-guard.js): o que deu errado antes disso vai agora. */
export function enviarErros(supabase) {
  const navegador = qualNavegador(navigator.userAgent);
  mandar = r => { try { Promise.resolve(supabase.rpc('registrar_erro_de_tela', { ...r, p_navegador: navegador })).catch(() => {}); } catch (e) { /* guardar o erro nunca atrapalha a tela */ } };
  fila.splice(0).forEach(mandar);
}

if (typeof window !== 'undefined') {
  const raiz = new URL('../../', import.meta.url).href;
  const guardar = dados => {
    try {
      const r = registroDoErro({ ...dados, raiz, tela: location.href.startsWith(raiz) ? location.pathname.slice(new URL(raiz).pathname.length) : location.pathname });
      if (!r) return;
      const chave = r.p_mensagem + '|' + r.p_onde;
      if (vistos.has(chave) || vistos.size >= LIMITE) return;
      vistos.add(chave);
      if (mandar) mandar(r); else fila.push(r);
    } catch (e) { /* idem */ }
  };
  window.addEventListener('error', ev => {
    // o arquivo do sistema que não carregou (o ouvinte na captura é o único jeito de ver); a imagem e o que é de fora, não
    if (ev.target && ev.target !== window) {
      const url = ev.target.tagName === 'SCRIPT' ? ev.target.src : '';
      if (url && url.startsWith(raiz) && navigator.onLine !== false) guardar({ erro: 'não carregou o arquivo ' + url.slice(raiz.length).replace(/[?#].*$/, '') });
      return;
    }
    guardar({ erro: ev.error || ev.message, aviso: ev });
  }, true);
  window.addEventListener('unhandledrejection', ev => guardar({ erro: ev.reason }));
}
