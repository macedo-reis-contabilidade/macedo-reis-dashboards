// ============================================================
// MACEDO & REIS — A conexão que cai
// 20/12/2026, nas melhorias gerais que o Samuel pediu ("olhe pra todo sistema e pense no que e como melhorar"). Antes,
// com o computador sem internet, a tela seguia igual, como se nada fosse, e só o salvar que falhava dizia, em inglês
// ("Erro ao salvar: Failed to fetch"). Agora toda tela com login avisa na hora, embaixo à esquerda (longe do balão do
// assistente, à direita): sem internet, o que for feito pode não ser gravado. Quando a conexão volta, o aviso diz que
// voltou e some sozinho, e as telas com lista leem de novo (a regra 2f do CLAUDE.md).
// O navegador só sabe da placa de rede: com a rede do escritório no ar e a internet fora, este aviso não aparece, e o de
// cada tela ("Não consegui ler … agora") segue valendo. Montado pelo auth-guard.js; o erro aqui não derruba a tela.
// ============================================================

export const TEXTO_SEM = 'O que for feito agora pode não ser gravado. Quando a conexão voltar, este aviso some sozinho.';
export const TEXTO_VOLTOU = 'A internet voltou.';
const MS_VOLTOU = 4000;

const ICONE_SEM = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="2" y1="2" x2="22" y2="22"/><path d="M16.7 11.1A10.9 10.9 0 0 1 19 12.6"/><path d="M5 12.6a10.9 10.9 0 0 1 5.2-2.4"/><path d="M10.7 5.1A16 16 0 0 1 22.6 9"/><path d="M1.4 9a15.9 15.9 0 0 1 4.7-2.9"/><path d="M8.5 16.1a6 6 0 0 1 7 0"/><line x1="12" y1="20" x2="12.01" y2="20"/></svg>';
const ICONE_VOLTOU = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>';

/** Monta o aviso uma vez por tela e liga os eventos do navegador; devolve o elemento (ou o que já estava). */
export function montarAvisoDeConexao({ win = window, doc = document } = {}) {
  const ja = doc.getElementById('mrConexao');
  if (ja) return ja;
  const el = doc.createElement('div');
  el.id = 'mrConexao';
  el.className = 'conexao-aviso';
  el.setAttribute('role', 'status');
  el.setAttribute('aria-live', 'polite');
  el.hidden = true;
  (doc.body || doc.documentElement).appendChild(el);

  let caiu = false, timer = null;
  const espera = () => (typeof win.__conexaoVoltouMs === 'number' ? win.__conexaoVoltouMs : MS_VOLTOU);
  const semInternet = () => {
    caiu = true;
    clearTimeout(timer);
    el.dataset.tipo = 'sem';
    el.innerHTML = ICONE_SEM + '<span><b>Sem internet.</b> ' + TEXTO_SEM + '</span>';
    el.hidden = false;
  };
  const voltou = () => {
    if (!caiu) return;
    caiu = false;
    clearTimeout(timer);
    el.dataset.tipo = 'voltou';
    el.innerHTML = ICONE_VOLTOU + '<span>' + TEXTO_VOLTOU + '</span>';
    el.hidden = false;
    timer = setTimeout(() => { el.hidden = true; }, espera());
  };
  win.addEventListener('offline', semInternet);
  win.addEventListener('online', voltou);
  if (win.navigator && win.navigator.onLine === false) semInternet();
  return el;
}
