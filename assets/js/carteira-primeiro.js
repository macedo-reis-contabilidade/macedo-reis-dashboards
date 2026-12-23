// =====================================================================
// MACEDO & REIS — A carteira primeiro, nas listas do cadastro inteiro (23/12/2026)
// O cadastro guarda mais de mil pessoas e empresas (quem já foi cliente, quem só faz o imposto de renda), e a carteira
// de hoje, umas cem. A Base mestre e a Análise por cliente abriam em ordem alfabética, com as empresas que a equipe
// atende espalhadas no meio das outras. Aqui, a regra das duas: as da carteira vêm primeiro, com o título e quantas são;
// as de fora ficam embaixo, recolhidas atrás do "Mostrar" (a escolha fica neste navegador). Com busca ou filtro, tudo o
// que bate aparece, dos dois lados, e a busca aceita as palavras em qualquer ordem, sem acento.
// Só a lista: nada é gravado no banco. Sem a carteira lida (ou sem ninguém nela), a lista fica como era, em ordem
// alfabética e sem os títulos.
// =====================================================================

const semAcento = s => String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const soLetraENumero = s => s.replace(/[^a-z0-9]/g, '');
const CHAVE = 'mr_fora_da_carteira';

/** Quem está na carteira hoje: a linha de carteira_info com a entrada e sem a saída, ou com a saída depois de hoje. */
export const naCarteiraHoje = (linhas, hoje) => new Set((linhas || [])
  .filter(c => c && c.cliente_id && c.entrada && (!c.saida || String(c.saida).slice(0, 10) > hoje)).map(c => c.cliente_id));

/** O texto bate com a busca: do jeito que foi digitada, sem os espaços e os pontos ("ABC" acha "A B C"; o CNPJ com ou
 *  sem pontuação) ou com todas as palavras, em qualquer ordem. */
export function bate(texto, busca) {
  const q = semAcento(busca).trim();
  if (!q) return true;
  const t = semAcento(texto);
  if (t.includes(q)) return true;
  const junto = soLetraENumero(q);
  if (junto && soLetraENumero(t).includes(junto)) return true;
  return q.split(/\s+/).every(p => t.includes(p));
}

/** Os dois lados da lista, cada um na ordem em que veio. null = sem separar (a carteira não foi lida ou está vazia). */
export function separar(lista, carteira) {
  if (!carteira || !carteira.size) return null;
  const dentro = [], fora = [];
  for (const c of lista || []) (carteira.has(c.id) ? dentro : fora).push(c);
  return { dentro, fora };
}

export function foraAberta() {
  try { return localStorage.getItem(CHAVE) === '1'; } catch (e) { return false; }
}
export function guardarFora(aberta) {
  try { if (aberta) localStorage.setItem(CHAVE, '1'); else localStorage.removeItem(CHAVE); } catch (e) { /* sem guardar, volta recolhida */ }
}

const plural = (n, um, varios) => n.toLocaleString('pt-BR') + ' ' + (n === 1 ? um : varios);

/** As linhas da tabela, com os dois títulos. linha(c) devolve o <tr> de um cliente; colunas, quantas a tabela tem;
 *  tudo = há busca ou filtro (nada fica recolhido); aberta = a pessoa mostrou os de fora. */
export function linhasDaLista({ lista, carteira, linha, colunas, tudo, aberta }) {
  const lados = separar(lista, carteira);
  if (!lados) return (lista || []).map(linha).join('');
  const titulo = miolo => '<tr class="tab-secao"><td colspan="' + colunas + '">' + miolo + '</td></tr>';
  let html = '';
  if (lados.dentro.length) html += titulo('<b>Na carteira hoje</b> ' + lados.dentro.length.toLocaleString('pt-BR')) + lados.dentro.map(linha).join('');
  if (!lados.fora.length) return html;
  const quantos = plural(lados.fora.length, 'cadastro', 'cadastros');
  if (tudo) return html + titulo('<b>Fora da carteira</b> ' + lados.fora.length.toLocaleString('pt-BR')) + lados.fora.map(linha).join('');
  return html + titulo('<button type="button" class="tab-secao-b" data-fora aria-expanded="' + (aberta ? 'true' : 'false') + '"><b>Fora da carteira</b> ' + quantos
    + '<span>' + (aberta ? 'Recolher' : 'Mostrar') + '</span></button>' + (aberta ? '' : '<small>A busca acha qualquer um deles.</small>'))
    + (aberta ? lados.fora.map(linha).join('') : '');
}

/** O "Mostrar" dos de fora: troca, guarda e chama a tela pra se desenhar, com o foco de volta no botão. */
export function ouvirFora(corpo, redesenhar) {
  corpo.addEventListener('click', e => {
    const b = e.target && e.target.closest ? e.target.closest('[data-fora]') : null;
    if (!b) return;
    guardarFora(b.getAttribute('aria-expanded') !== 'true');
    redesenhar();
    const novo = corpo.querySelector('[data-fora]');
    if (novo) novo.focus({ preventScroll: true });
  });
}
