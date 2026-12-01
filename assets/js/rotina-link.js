// O link da rotina: a tela onde ela se faz (01/12/2026, pedido do Samuel: "essa rotina da atualização da carteira,
// precisa ali mesmo ter onde clicar pra me levar até a carteira").
//
// A coluna rotinas.link guarda o caminho de uma tela do sistema ("comercial-carteira.html", "clientes/index.html?x=1")
// ou um endereço https. O banco confere o formato (a migração rotinas_link) e aqui a tela confere de novo antes de
// mostrar o link e antes de gravar: o que não passa não vira link nem é gravado. Sem import: a Agenda e as telas de
// tarefas (tarefas-engine.js) usam o mesmo.

const TELA = /^[a-z0-9][a-z0-9/_-]*\.html(?:\?[A-Za-z0-9_\-.~%=&+,:@/]*)?(?:#[A-Za-z0-9_\-.~%=&+,:@/]*)?$/;
export const LINK_MAX = 300;
export const LINK_INVALIDO = 'Use o endereço de uma tela do sistema (ex.: comercial-carteira.html) ou um endereço https.';

/** O endereço que pode virar link: uma tela do sistema (o caminho a partir da raiz do site, sem ../) ou https; o resto, ''. */
export function linkDaRotina(valor) {
  const u = String(valor ?? '').trim();
  if (!u || u.length > LINK_MAX || /[\s<>"'`\\\u0000-\u001f\u007f]/.test(u)) return '';
  if (u.startsWith('https://')) {
    try {
      const p = new URL(u);
      return p.protocol === 'https:' && p.hostname && !p.username && !p.password ? u : '';
    } catch { return ''; }
  }
  if (u.includes('//')) return '';
  return TELA.test(u) ? u : '';
}

/** O link de fora do sistema (abre numa aba nova). */
export const linkDeFora = valor => String(valor ?? '').trim().startsWith('https://');

/**
 * O que gravar a partir do que a pessoa digitou ou colou: vazio tira o link ({ link: null }); o endereço inteiro de uma
 * tela do próprio sistema (copiado da barra do navegador) vira o caminho da tela, pra abrir na mesma aba; o resto passa
 * pela conferência ({ link } ou { erro }). `base` é o endereço da página aberta (location.href).
 */
export function linkParaGravar(valor, base = '') {
  let u = String(valor ?? '').trim();
  if (!u) return { link: null };
  if (base && /^https?:\/\//i.test(u)) {
    try {
      const raiz = new URL('.', base), p = new URL(u);
      if (p.origin === raiz.origin && p.pathname.startsWith(raiz.pathname)) {
        u = (decodeURI(p.pathname.slice(raiz.pathname.length)) || 'index.html') + p.search + p.hash;   // a raiz é o Painel
      }
    } catch { /* fica como veio */ }
  }
  const link = linkDaRotina(u);
  return link ? { link } : { erro: LINK_INVALIDO };
}
