// ============================================================
// MACEDO & REIS — As novidades da Ajuda desde a última visita (19/12/2026, nas melhorias gerais que o Samuel pediu:
// "olhe pra todo sistema e pense no que e como melhorar")
// Toda mudança que a equipe vê ganha um card no topo das Novidades da Ajuda (a regra 7 do CLAUDE.md), mas quem não
// abre a Ajuda não fica sabendo dela. Aqui: o card da Ajuda no Painel central diz quantas novidades entraram desde a
// última visita de quem entrou, e a Ajuda marca essas com "Novo".
// A última visita fica neste navegador (localStorage mr_ajuda_visto:<e-mail>: o dia da novidade mais nova que a pessoa
// viu e quantas daquele dia havia), sem banco. Na primeira vez, as dos últimos 7 dias contam como novas.
// As novidades são os cards "dd/mm · Título" da seção 🆕 Novidades, da mais nova pra mais antiga (o card novo entra no
// topo); o ano não está no texto e vem da ordem: a volta do ano é o salto de mais de 6 meses de um card pro seguinte.
// Como a lista é da mais nova pra mais antiga, as novas são sempre as primeiras.
// Testes: tests/novidades.test.mjs (com a Ajuda de verdade: as datas em ordem e nenhum card repetido) e
// tests/harness/novidades.py.
// ============================================================

export const CHAVE_VISTO = 'mr_ajuda_visto:';
export const DIAS_NA_PRIMEIRA = 7;

const RX_DATA = /^\s*(\d{1,2})\/(\d{1,2})\s*·\s*/;
const dois = n => String(n).padStart(2, '0');
const diaLocal = d => d.getFullYear() + '-' + dois(d.getMonth() + 1) + '-' + dois(d.getDate());

// "19/12 · A busca…" → { dd: 19, mm: 12 }; o título sem a data na frente → null
export function dataDoTitulo(texto) {
  const m = RX_DATA.exec(String(texto == null ? '' : texto));
  if (!m) return null;
  const dd = +m[1], mm = +m[2];
  if (mm < 1 || mm > 12 || dd < 1 || dd > 31) return null;
  return { dd, mm };
}

// os títulos na ordem da página (a mais nova primeiro) → [{ dia: 'AAAA-MM-DD', titulo }]; o que não tem a data fica de fora.
// O ano começa no de hoje; um card mais de 6 meses "à frente" do anterior (de janeiro pra dezembro, voltando no tempo)
// é do ano anterior. O card do mesmo dia fora do lugar, ou de alguns dias, não troca o ano.
export function comAno(titulos, hoje = new Date()) {
  const out = [];
  let ano = hoje.getFullYear();
  let ant = (hoje.getMonth() + 1) * 100 + hoje.getDate();
  for (const t of titulos || []) {
    const d = dataDoTitulo(t);
    if (!d) continue;
    const md = d.mm * 100 + d.dd;
    if (md > ant + 600) ano--;
    ant = md;
    out.push({ dia: ano + '-' + dois(d.mm) + '-' + dois(d.dd), titulo: String(t).replace(RX_DATA, '').trim() });
  }
  return out;
}

// o texto da página da Ajuda (o que o Painel lê) → os títulos dos cards da seção 🆕 Novidades, na ordem
export function titulosDaAjuda(html) {
  const s = String(html == null ? '' : html);
  const ini = s.indexOf('🆕 Novidades');
  if (ini < 0) return [];
  const fim = s.indexOf('class="hp-sec"', ini);
  const sec = s.slice(ini, fim < 0 ? s.length : fim);
  return [...sec.matchAll(/<div class="hp-q">([^<]*)<\/div>/g)].map(m => m[1]);
}

export function vistoValido(v) {
  return !!v && typeof v === 'object' && /^\d{4}-\d{2}-\d{2}$/.test(String(v.dia))
    && Number.isInteger(v.n) && v.n >= 0 && v.n <= 999;
}

// quantas novidades entraram depois da visita: as primeiras da lista (a mais nova primeiro).
// visto = { dia, n }: as de um dia depois do visto, mais as do mesmo dia além das n que havia (a nova entra no topo do
// dia); sem visto, as dos últimos DIAS_NA_PRIMEIRA dias
export function quantasNovas(lista, visto, hoje = new Date()) {
  if (!Array.isArray(lista) || !lista.length) return 0;
  let k = 0;
  if (!vistoValido(visto)) {
    const corte = diaLocal(new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() - DIAS_NA_PRIMEIRA));
    while (k < lista.length && lista[k].dia > corte) k++;
    return k;
  }
  while (k < lista.length && lista[k].dia > visto.dia) k++;
  let mesmo = 0;
  while (k + mesmo < lista.length && lista[k + mesmo].dia === visto.dia) mesmo++;
  return k + Math.max(0, mesmo - visto.n);
}

// o que fica guardado depois da visita: o dia da mais nova e quantas daquele dia havia
export function vistoDe(lista) {
  if (!Array.isArray(lista) || !lista.length) return null;
  const dia = lista[0].dia;
  let n = 0;
  while (n < lista.length && lista[n].dia === dia) n++;
  return { dia, n };
}

// a frase de cima da seção, na Ajuda
export function fraseDasNovas(k, visto) {
  if (!k) return '';
  const quantas = k === 1 ? '1 novidade' : k + ' novidades';
  if (!vistoValido(visto)) return quantas + ' nos últimos ' + DIAS_NA_PRIMEIRA + ' dias, marcada' + (k === 1 ? '' : 's') + ' com Novo.';
  return quantas + ' desde a sua última visita, marcada' + (k === 1 ? '' : 's') + ' com Novo.';
}

const chave = (email, prefixo = CHAVE_VISTO) => prefixo + String(email || '').trim().toLowerCase();

// a leitura e a gravação da visita: o navegador que não guarda (janela anônima, armazenamento bloqueado) fica sem a conta.
// prefixo: a outra marca do mesmo formato (o que a carinha já avisou, CHAVE_AVISADO)
export function lerVisto(email, armazem, prefixo = CHAVE_VISTO) {
  try {
    const ls = armazem || globalThis.localStorage;
    if (!email || !ls) return null;
    const v = JSON.parse(ls.getItem(chave(email, prefixo)) || 'null');
    return vistoValido(v) ? { dia: v.dia, n: v.n } : null;
  } catch (e) { return null; }
}
export function gravarVisto(email, visto, armazem, prefixo = CHAVE_VISTO) {
  try {
    const ls = armazem || globalThis.localStorage;
    if (!email || !ls || !vistoValido(visto)) return false;
    ls.setItem(chave(email, prefixo), JSON.stringify({ dia: visto.dia, n: visto.n }));
    return true;
  } catch (e) { return false; }
}

// o recado da carinha (20/12/2026, assets/js/assistente-escritorio.js): quem não abre a Ajuda também fica sabendo do que
// entrou. Uma vez por leva: avisado = a leva que a carinha já contou ({ dia, n }, o formato da visita, guardado em
// CHAVE_AVISADO); sem card novo além dela, nada. A conta é a da visita: as novas desde a última visita à Ajuda (na primeira
// vez, as dos últimos 7 dias), com a mais recente pelo título. Devolve { k, texto, avisado } ou null
export const CHAVE_AVISADO = 'mr_novidades_avisadas:';
export function recadoDasNovas(lista, visto, avisado, hoje = new Date()) {
  if (!Array.isArray(lista) || !lista.length) return null;
  const k = quantasNovas(lista, visto, hoje);
  if (!k) return null;
  if (vistoValido(avisado) && !quantasNovas(lista, avisado, hoje)) return null;
  const tit = String(lista[0].titulo || '').trim();
  if (!tit) return null;
  const ponto = /[.!?…]$/.test(tit) ? '' : '.';
  const texto = k === 1 ? 'Novidade no sistema: ' + tit + ponto
    : (vistoValido(visto) ? 'Desde a sua última visita à Ajuda, entraram ' + k + ' novidades no sistema.'
      : 'Entraram ' + k + ' novidades no sistema nos últimos ' + DIAS_NA_PRIMEIRA + ' dias.') + ' A mais recente: ' + tit + ponto;
  return { k, texto, avisado: vistoDe(lista) };
}

// o Painel: lê a página da Ajuda (o navegador guarda a página entre uma leitura e outra) e devolve a lista
export async function novidadesDaAjuda({ ler = globalThis.fetch, hoje = new Date() } = {}) {
  const url = new URL('../../ajuda.html', import.meta.url);
  const r = await ler(url.href, { credentials: 'same-origin' });
  if (!r || !r.ok) return [];
  return comAno(titulosDaAjuda(await r.text()), hoje);
}
