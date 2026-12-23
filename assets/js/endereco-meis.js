// =====================================================================
// MACEDO & REIS — Os MEIs com o endereço do escritório na Receita (23/12/2026): as regras
// A tarefa do Samuel, de 01/12/2026: "Verificar quais MEIs tem domicílio fiscal com escritório e efetuar alteração de
// endereço." O cadastro não ajuda (dos MEIs ativos, quase nenhum tem o endereço), mas a consulta pública do CNPJ diz o de
// cada um. A janela (endereco-meis-janela.js) consulta um por um e estas regras separam o que voltou: quem está com o
// endereço do escritório, quem está noutra sala do prédio, os outros endereços que se repetem (o endereço antigo do
// escritório ou o de outro contador aparece assim), quem já foi baixado e quem a Receita não mostra mais como MEI.
// Puro, sem DOM e sem banco (testes: tests/endereco-meis.test.mjs). Nada é gravado no cadastro.
// =====================================================================
import { nomeDoCadastro, semAcento } from './cliente-cadastro.js';
import { formatDocumento } from './utils.js';

// o endereço do escritório, o do contrato (clientes/editar.html): mudou de endereço, mude aqui
export const ENDERECO = 'Rua Doze de Maio, 483, Sala 2';
const RUA = /\b(doze|12) de maio\b/, NUMERO = /^\s*0*483(?!\d)/, CIDADE = 'tres coroas', SALA = 2;
export const REPETIDO = 3;   // com 3 MEIs ou mais no mesmo endereço, ele aparece

const texto = v => String(v ?? '').replace(/\s+/g, ' ').trim();
const soDoc = v => String(v ?? '').replace(/[^0-9A-Za-z]/g, '').toUpperCase();

/** Os MEIs a consultar: PJ, fora os inativos, com o CNPJ, sem repetir, por nome. */
export function meisDoCadastro(clientes) {
  const vistos = new Set();
  return (clientes || []).filter(c => {
    const doc = soDoc(c && c.documento);
    if (!c || c.tipo_pessoa !== 'PJ' || c.status === 'inativo' || doc.length !== 14 || vistos.has(doc)) return false;
    if (c.regime_tributario !== 'MEI' && c.porte_empresa !== 'MEI') return false;
    vistos.add(doc);
    return true;
  }).sort((a, b) => nomeDoCadastro(a).localeCompare(nomeDoCadastro(b), 'pt-BR'));
}

/** A sala (ou a loja, o apartamento) do complemento: "SALA 02", "SL: 2;", "2 ANDAR SALA 5" → { tipo, numero }; sem ela, null. */
export function unidadeDe(complemento) {
  const m = /\b(sala|sl|loja|lj|conjunto|conj|cj|apartamento|apto|ap|box)(?=[\s.:#\-\d]|$)[\s.:#-]*(?:n(?:umero|ro|r|o)?[\s.:]+)?0*(\d{1,4})\b/
    .exec(semAcento(complemento).replace(/[º°]/g, 'o '));
  if (!m) return null;
  const tipo = m[1][0] === 's' ? 'sala' : m[1][0] === 'l' ? 'loja' : m[1][0] === 'a' ? 'apartamento' : m[1] === 'box' ? 'box' : 'conjunto';
  return { tipo, numero: Number(m[2]) };
}

/** 'escritorio' (o endereço daqui, na sala 2 ou sem dizer a sala), 'predio' (outra sala do mesmo prédio) ou 'outro'. */
export function ondeFica(j) {
  const rua = semAcento([j && j.descricao_tipo_de_logradouro, j && j.logradouro].filter(Boolean).join(' '));
  if (semAcento(j && j.municipio) !== CIDADE || !RUA.test(rua) || !NUMERO.test(String((j && j.numero) ?? ''))) return 'outro';
  const u = unidadeDe(String(j.numero ?? '').replace(NUMERO, '') + ' ' + (j.complemento ?? ''));
  return !u || (u.tipo === 'sala' && u.numero === SALA) ? 'escritorio' : 'predio';
}

// a Receita escreve tudo em maiúscula: "RUA DOZE DE MAIO" vira "Rua Doze de Maio"
const MIUDAS = new Set(['de', 'da', 'do', 'das', 'dos', 'e']);
const titulo = v => texto(v).toLowerCase().split(' ').map((p, i) => (i && MIUDAS.has(p) ? p : p.charAt(0).toUpperCase() + p.slice(1))).join(' ');
export function enderecoEscrito(j) {
  const rua = titulo([j && j.descricao_tipo_de_logradouro, j && j.logradouro].filter(Boolean).join(' '));
  const uf = texto(j && j.uf).toUpperCase(), cidade = titulo(j && j.municipio);
  return [rua, texto(j && j.numero), titulo(j && j.complemento), titulo(j && j.bairro), cidade + (cidade && uf ? '/' + uf : uf)].filter(Boolean).join(', ');
}

// o mesmo endereço: a rua sem o tipo, o número e a cidade. Sem número ("S/N", a linha do interior) não dá pra dizer
const TIPO_DE_RUA = /^(rua|r|avenida|av|travessa|tv|estrada|est|rodovia|rod|alameda|al|praca|pc|beco|largo|linha)\.? /;
export function chaveDoEndereco(j) {
  const num = String((j && j.numero) ?? '').replace(/\D/g, '').replace(/^0+/, '');
  const rua = semAcento(j && j.logradouro).replace(/[.,]/g, ' ').replace(/\s+/g, ' ').trim().replace(TIPO_DE_RUA, '');
  return num && rua ? rua + '|' + num + '|' + semAcento(j && j.municipio) : null;
}

const dia = v => (/^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) ? String(v).split('-').reverse().join('/') : '');

/** O que a consulta diz de um MEI do cadastro. */
export function lerMei(c, j) {
  const situacao = texto(j && j.descricao_situacao_cadastral).toUpperCase(), desde = dia(j && j.data_situacao_cadastral);
  const baixada = situacao === 'BAIXADA' || situacao === 'NULA';
  const naoEhMei = !baixada && !!j && j.opcao_pelo_mei === false;
  const marcas = [];
  if (situacao && situacao !== 'ATIVA') marcas.push(situacao.toLowerCase() + (desde ? ' desde ' + desde : ''));
  if (naoEhMei) marcas.push('não é mais MEI');
  return { id: c.id, nome: nomeDoCadastro(c), documento: soDoc(c.documento), onde: ondeFica(j), endereco: enderecoEscrito(j), chave: chaveDoEndereco(j), baixada, naoEhMei, marcas };
}

/** O MEI de que a consulta não tem dado nenhum (só o cadastro). */
export const semResposta = c => ({ id: c.id, nome: nomeDoCadastro(c), documento: soDoc(c.documento), marcas: [] });

/** O que mostrar: { escritorio, predio, repetidos: [{ endereco, linhas }], naoSaoMei, baixadas }. */
export function separar(linhas) {
  const vivos = (linhas || []).filter(l => !l.baixada), grupos = new Map();
  for (const l of vivos) if (l.onde === 'outro' && l.chave) grupos.set(l.chave, [...(grupos.get(l.chave) || []), l]);
  return {
    escritorio: vivos.filter(l => l.onde === 'escritorio'),
    predio: vivos.filter(l => l.onde === 'predio'),
    repetidos: [...grupos.values()].filter(g => g.length >= REPETIDO).sort((a, b) => b.length - a.length || a[0].endereco.localeCompare(b[0].endereco, 'pt-BR'))
      .map(g => ({ endereco: g[0].endereco, linhas: g })),
    naoSaoMei: vivos.filter(l => l.naoEhMei),
    baixadas: (linhas || []).filter(l => l.baixada),
  };
}

/** Um item por MEI, pra lista da tarefa: "Fulano de Tal (12.345.678/0001-90)". */
export const itensDaLista = linhas => (linhas || []).map(l => l.nome + ' (' + formatDocumento(l.documento) + ')');

/** Quanto demora: perto de 2 segundos por CNPJ, em minutos cheios (de 5 em 5 a partir de 5). */
export function tempoPrevisto(n) {
  const min = Math.ceil(n * 1.9 / 60);
  return min <= 1 ? '1 minuto' : 'uns ' + (min < 5 ? min : Math.ceil(min / 5) * 5) + ' minutos';
}
