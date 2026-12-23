// ============================================================
// MACEDO & REIS — O que falta no cadastro da empresa (20/12/2026, nas melhorias que o Samuel pediu; o "tenho certeza que
// muitas empresas ainda estão com dados incompletos no seu cadastro em nosso sistema" dele, de 19/12). Sem DDL. Usam:
//  • a faixa do alto da ficha (o chip "Cadastro sem …", em ficha-relance.js);
//  • o filtro do cadastro da Base mestre (clientes/index.html: as empresas de hoje da carteira com algo faltando);
//  • os sócios da Receita na ficha (o "Trazer o quadro de sócios da Receita", na seção dos sócios sem ninguém).
// Em 20/12/2026, das 108 empresas PJ da carteira, 61 das 74 sociedades estavam sem sócio no cadastro, 67 empresas sem o
// e-mail e 16 sem o endereço.
//  • faltasNoCadastro(cliente, socios): [{ chave, alvo, nome }], na ordem do que mais pesa (os sócios no kit de
//    boas-vindas, no distrato e no limite do Simples com as empresas dos sócios; o e-mail, o telefone e o endereço no
//    contrato; o regime e o CNAE nas obrigações e no Comparativo; a pasta do Drive nas guias e nos XML). O alvo é o id do
//    campo (ou da seção) na ficha.
//  • precisaDeSocios(cliente): só a sociedade tem sócios no cadastro (a natureza jurídica, pelo código ou pelo nome); o
//    empresário individual e o MEI têm o titular no nome da empresa (o kit e o distrato o tiram de lá), e a associação e a
//    entidade sindical têm dirigentes, não sócios.
//  • sociosDoQsa(qsa) e lerQsaDaReceita(cnpj, buscar): o quadro de sócios e administradores da Receita (a BrasilAPI, a
//    mesma consulta do "Consultar CNPJ na Receita" do Registrar processo) como linhas da tabela socios: o nome, a
//    qualificação e quem administra. O CPF a Receita mascara, e a participação ela não diz. O CNPJ do sócio que é empresa
//    vem inteiro, e vai no cpf (23/12/2026: ver socio-empresa.js).
// ============================================================
import { ehCnpj, normalizarDocumento } from './utils.js';

const semAcento = s => String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const vazio = v => v == null || String(v).trim() === '';

/** As naturezas jurídicas de sociedade (o código de 4 dígitos da tabela do IBGE): a anônima, a limitada (e a
 *  unipessoal, que é 206-2), a em nome coletivo e as em comandita, as sociedades simples e a unipessoal de advocacia. */
export const NATUREZAS_SOCIEDADE = new Set(['2046', '2054', '2062', '2070', '2089', '2097', '2232', '2240', '2259', '2267', '2321']);
/** Os regimes de quem não tem sócios: o MEI (o titular) e o imune e o isento (a associação, a entidade). */
const SEM_SOCIOS_PELO_REGIME = new Set(['MEI', 'Imune', 'Isento']);

/** A empresa tem (ou devia ter) sócios no cadastro: só a sociedade. Sem a natureza, pelo regime. */
export function precisaDeSocios(c) {
  if (!c || c.tipo_pessoa !== 'PJ') return false;
  const nat = String(c.natureza_juridica || '');
  const cod = nat.replace(/\D/g, '');
  if (cod.length >= 4) return NATUREZAS_SOCIEDADE.has(cod.slice(0, 4));
  if (nat.trim()) return /\bsociedade\b/i.test(semAcento(nat));
  return !SEM_SOCIOS_PELO_REGIME.has(c.regime_tributario);
}

/** Os itens que a tela conhece, na ordem: a chave (pro filtro da Base mestre), o nome (pra frase) e o rótulo do filtro. */
export const ITENS = [
  { chave: 'socios', nome: 'os sócios', filtro: 'Sem os sócios' },
  { chave: 'email', nome: 'o e-mail', filtro: 'Sem o e-mail' },
  { chave: 'telefone', nome: 'o telefone', filtro: 'Sem o telefone' },
  { chave: 'endereco', nome: 'o endereço', filtro: 'Sem o endereço' },
  { chave: 'regime', nome: 'o regime', filtro: 'Sem o regime' },
  { chave: 'cnae', nome: 'o CNAE', filtro: 'Sem o CNAE' },
  { chave: 'drive', nome: 'a pasta do Drive', filtro: 'Sem a pasta do Drive' }
];
const NOME = Object.fromEntries(ITENS.map(i => [i.chave, i.nome]));
const item = (chave, alvo) => ({ chave, alvo, nome: NOME[chave] });

/** O que falta no cadastro: [{ chave, alvo, nome }]. socios = as linhas da empresa (ou só quantas, um número). */
export function faltasNoCadastro(cliente, socios) {
  if (!cliente) return [];
  const pj = cliente.tipo_pessoa === 'PJ';
  const nSocios = typeof socios === 'number' ? socios : (socios || []).length;
  const out = [];
  if (precisaDeSocios(cliente) && !nSocios) out.push(item('socios', 'sectionSocios'));
  if (vazio(cliente.email_principal)) out.push(item('email', 'email_principal'));
  if (vazio(cliente.telefone_principal)) out.push(item('telefone', 'telefone_principal'));
  if (vazio(cliente.logradouro) || vazio(cliente.cidade)) out.push(item('endereco', vazio(cliente.logradouro) ? 'logradouro' : 'cidade'));
  if (pj && vazio(cliente.regime_tributario)) out.push(item('regime', 'regime_tributario'));
  if (pj && vazio(cliente.cnae_principal)) out.push(item('cnae', 'cnae_principal'));
  if (pj && vazio(cliente.drive_folder_url) && vazio(cliente.drive_folder_id)) out.push(item('drive', 'drive_folder_url'));
  return out;
}

/** "a e b", "a, b e c". */
export const juntar = l => (l.length <= 1 ? l.join('') : l.slice(0, -1).join(', ') + ' e ' + l[l.length - 1]);

/** O que falta, curto: até três pelo nome; mais, os dois primeiros e "mais N" ("os sócios, o e-mail e mais 4"). */
export function textoDasFaltas(faltas) {
  const nomes = (faltas || []).map(f => f.nome);
  return nomes.length <= 3 ? juntar(nomes) : nomes.slice(0, 2).join(', ') + ' e mais ' + (nomes.length - 2);
}

/** O que falta, inteiro, com o verbo: "Falta o e-mail.", "Faltam os sócios e o e-mail.". */
export function fraseDasFaltas(faltas) {
  const nomes = (faltas || []).map(f => f.nome);
  if (!nomes.length) return '';
  const verbo = nomes.length === 1 && !/^(os|as) /.test(nomes[0]) ? 'Falta ' : 'Faltam ';
  return verbo + juntar(nomes) + '.';
}

/** Quantas empresas têm cada falta: { socios: 61, email: 67, … } (só as chaves com alguma). */
export function contarFaltas(listas) {
  const n = {};
  (listas || []).forEach(f => (f || []).forEach(x => { n[x.chave] = (n[x.chave] || 0) + 1; }));
  return n;
}

/** "os sócios faltam em 61, o e-mail em 67 e o telefone em 2" (na ordem dos itens). */
export function textoDasContas(contas) {
  const partes = ITENS.filter(i => contas && contas[i.chave]).map((i, k) => i.nome + (k === 0 ? (/^(os|as) /.test(i.nome) ? ' faltam em ' : ' falta em ') : ' em ') + contas[i.chave]);
  return juntar(partes);
}

/** O quadro de sócios e administradores da Receita (a lista qsa da BrasilAPI) como linhas da tabela socios, sem repetir
 *  o nome: o nome, a qualificação e quem administra (a mesma regra do "Consultar CNPJ na Receita" da ficha); do sócio que
 *  é empresa, também o CNPJ (cpf), que a Receita não mascara. */
export function sociosDoQsa(qsa) {
  const vistos = new Set();
  return (Array.isArray(qsa) ? qsa : []).map(q => {
    const nome = String((q && q.nome_socio) || '').replace(/\s+/g, ' ').trim();
    const qualificacao = String((q && q.qualificacao_socio) || '').trim() || null;
    const doc = String((q && q.cnpj_cpf_do_socio) || '');
    return { nome, qualificacao, eh_administrador: /administrador|titular|empres[áa]rio/i.test(qualificacao || ''),
      ...(!doc.includes('*') && ehCnpj(doc) ? { cpf: normalizarDocumento(doc) } : {}) };
  }).filter(s => {
    const k = semAcento(s.nome).toUpperCase();
    if (!s.nome || vistos.has(k)) return false;
    vistos.add(k);
    return true;
  });
}

/**
 * O quadro de sócios da empresa na Receita, pela BrasilAPI (a consulta pública do cartão CNPJ). buscar = o fetch (no teste,
 * um de mentira). Devolve { ok: true, socios } ou { ok: false, motivo: 'nao_achou' | 'limite' | 'falha', status }.
 * O limite de consultas (429) espera e tenta de novo uma vez, como o "Consultar CNPJ na Receita".
 */
export async function lerQsaDaReceita(cnpj, buscar = (u, o) => fetch(u, o), { esperaMs = 4000 } = {}) {
  const doc = String(cnpj || '').replace(/[^0-9A-Za-z]/g, '').toUpperCase();
  if (doc.length !== 14) return { ok: false, motivo: 'falha', status: 0 };
  let resp = null;
  try {
    for (let tent = 1; tent <= 2; tent++) {
      resp = await buscar('https://brasilapi.com.br/api/cnpj/v1/' + doc);
      if (resp.status === 429 && tent === 1) { await new Promise(r => setTimeout(r, esperaMs)); continue; }
      break;
    }
    if (resp.status === 404) return { ok: false, motivo: 'nao_achou', status: 404 };
    if (resp.status === 429) return { ok: false, motivo: 'limite', status: 429 };
    if (!resp.ok) return { ok: false, motivo: 'falha', status: resp.status };
    const j = await resp.json();
    return { ok: true, socios: sociosDoQsa(j && j.qsa) };
  } catch (e) {
    return { ok: false, motivo: 'falha', status: 0 };
  }
}

/** A frase de quando a leitura da Receita não deu. */
export function textoDoErroDaReceita(r) {
  if (!r || r.ok) return '';
  if (r.motivo === 'nao_achou') return 'A Receita não encontrou este CNPJ.';
  if (r.motivo === 'limite') return 'A consulta da Receita está no limite agora: tente de novo em instantes.';
  return 'Não consegui consultar a Receita agora' + (r.status ? ' (ela respondeu ' + r.status + ')' : '') + '.';
}
