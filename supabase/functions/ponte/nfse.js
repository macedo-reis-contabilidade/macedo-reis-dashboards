// ============================================================
// MACEDO & REIS — Edge Function ponte: as NFS-e tomadas das empresas da carteira, do Ambiente Nacional (08/12/2026)
// O pedido da Thalia: as NFS-e de serviços tomados das empresas, sem baixar uma por uma no Emissor Nacional, separadas por
// empresa e competência, com o aviso das que chegam depois do mês (o prestador que emite com a competência de um mês
// antes) e das que têm retenção. A ponte do PC pergunta à API de distribuição da NFS-e Nacional (o ADN), com o
// certificado de quem tem a procuração do cliente — o do escritório ou o do procurador —, lê cada nota como o importador
// dos XMLs lê (assets/js/importar-xml.js; ponte/nfse_xml.py: a nota, a competência e as retenções) e manda só as tomadas
// das empresas da lista, a partir da competência que a lista diz (DESDE_NFSE), com os eventos de cancelamento delas. O
// XML não sai do PC. O banco grava (nf_gravar_nfse_tomadas): a nota nova entra num lote da ponte, a que já estava ganha a
// competência e as retenções, o cancelamento muda a situação, e a cobertura de cada empresa fica em nfse_empresas.
// O contrato: docs/FILA-CODE-2026-12-08-NFSE.md.
//   { versao: 1, tipo: 'nfse', pedir: 'empresas' } → { empresas: [{ cliente_id, documento, via }], desde }: as empresas
//       de hoje na carteira, pessoa jurídica, do Simples, do Presumido ou do Real (o MEI não escritura as tomadas), e de
//       quem é a procuração da Receita (a ponte tenta esse certificado primeiro)
//   { versao: 1, tipo: 'nfse', rodada: { id, inicio, maquina?, ponte? },
//     empresas: [{ cliente_id, cobertura: { situacao, via?, erro?, nao_lidos?: { quantos, ate?, porque? } },
//                  notas: [{ chave, doc, itens }], eventos: [{ chave, tipo }],
//                  prestadas?: [{ chave, doc, itens }], eventos_prestadas?: [{ chave, tipo }] }] }
// Recusa o pacote inteiro (422) só o que é do pacote (a rodada, a lista, os limites); a empresa e a nota fora do contrato
// ficam de fora sozinhas e voltam em `recusadas` ({ cliente_id, chave, campo, erro }), pra ponte anotar no log.
//
// As prestadas (09/12/2026, o pedido da Thalia, "mesmo padrão"): as notas que a empresa EMITIU vêm na mesma leitura do
// ADN, e a ponte 0.10.0 as manda junto, em `prestadas` (a empresa é a prestadora; o tomador pode ser empresa, pessoa
// física, do exterior ou não identificado), com os cancelamentos delas em `eventos_prestadas`. O banco grava pela
// nf_gravar_nfse_prestadas, como a das tomadas, com o tipo `saida`. A ponte de antes não manda as duas listas: o pacote
// sem elas é o de sempre. O limite das notas e o dos eventos valem pras duas juntas.
//
// Os XML no Drive (09/12/2026, o pedido da Thalia e o "vai" do Samuel: "arquivar no drive dentro do setor fiscal e
// apenas dar o caminho no sistema"): depois que o sistema recebeu as notas, a ponte manda o XML de cada uma, de uma
// empresa por pedido, e a função o guarda na pasta da empresa no Drive (a do cadastro) › FISCAL › NFS-E TOMADAS › o mês
// da EMISSÃO (AAAA-MM, como o Emissor Nacional lista: a pasta e o Emissor dão a mesma quantidade), a nota cancelada em
// CANCELADAS dentro do mês; o da prestada, em FISCAL › NFS-E PRESTADAS › o mês da emissão (o tipo da nota no banco
// decide). O banco fica só com onde o arquivo está (nf_documentos.xml_drive), que a tela mostra.
//   { versao: 1, tipo: 'nfse', xml: 'arquivar', cliente_id, arquivos: [{ chave, xml }] }   (o xml em base64, até 25)
//
// A leitura que não leu tudo (29/12/2026: na noite de 08/12 o portal mudou a chave das notas, que passou a ter letras, e a
// ponte pulou as do Emissor Web por três semanas sem ninguém saber): a ponte conta os documentos que não soube ler e manda em
// `cobertura.nao_lidos`; a função escreve isso na coluna `erro` da leitura que deu certo ("não lidos: 2 até 2026-12-10
// (chave da NFS-e inválida)"), e as telas dizem (naoLidos, em assets/js/nfse-tomadas.js).
// Puro: testes no node em tests/ponte-funcao.test.mjs.
// ============================================================
import { escolherPasta, nomeNormal } from './relatorio.js';

export const LIMITES_NFSE = { empresas: 300, notas: 300, eventos: 3000, itens: 10, recusadas: 50 };
// os XML: até 25 por pedido (a função sobe cada um no Drive antes de responder), 1 MB cada e 6 MB no pedido; até 30
// notas canceladas movidas pra CANCELADAS por pedido
export const LIMITES_XML = { arquivos: 25, bytes: 1024 * 1024, total: 6 * 1024 * 1024, movidas: 30 };
export const PASTA_TOMADAS = 'NFS-E TOMADAS';
export const PASTA_PRESTADAS = 'NFS-E PRESTADAS';
export const PASTA_CANCELADAS = 'CANCELADAS';
export const SEM_PASTA_XML = 'A empresa não tem a pasta do Drive no cadastro (ou a pasta não abre): os XML ficam no PC e vão de novo na próxima rodada.';
// a competência mais antiga que vai pro sistema: o que interessa à Thalia é o ano de agora (a ponte lê a história toda
// no ADN, mas só manda daqui pra frente)
export const DESDE_NFSE = '2026-01-01';
export const REGIMES_NFSE = { 'Simples Nacional': 'simples', 'Lucro Presumido': 'presumido', 'Lucro Real': 'real' };
export const SITUACOES_NFSE = ['ok', 'sem_procuracao', 'erro'];
export const VIAS_NFSE = ['escritorio', 'procurador'];
export const SEM_NFSE = 'Empresa fora da busca das NFS-e tomadas (fora da carteira de hoje, MEI ou sem o CNPJ no cadastro).';
export const NAO_E_TOMADA = 'A nota não é tomada por esta empresa (o tomador é outro, ou ela mesma é a prestadora).';
export const NAO_E_PRESTADA = 'A nota não é prestada por esta empresa (a prestadora é outra).';
export const TIPOS_DE_TOMADOR = ['PJ', 'PF', 'EX'];

const UFS = new Set(['AC', 'AL', 'AM', 'AP', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MG', 'MS', 'MT', 'PA', 'PB', 'PE', 'PI', 'PR',
  'RJ', 'RN', 'RO', 'RR', 'RS', 'SC', 'SE', 'SP', 'TO']);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// a chave de acesso da NFS-e Nacional: o município, o ambiente e o tipo da inscrição (9), a inscrição federal (14, o CNPJ
// com letras desde o alfanumérico), o número, o mês e a série da DPS (22), o código (4) e o dígito — a mesma do importador
// (RX_CHAVE_NFSE). O código aceita letras desde o leiaute 1.02 (a NT 009, em produção desde a noite de 08/12/2026; o XSD
// oficial, TSChaveNFSe): até 29/12/2026 daqui só passava dígito, e as notas do Emissor Web desde 08/12 ficaram de fora
export const RX_CHAVE_NFSE = /^\d{9}[0-9A-Z]{14}\d{22}[0-9A-Z]{4}\d$/;
const RX_CNPJ = /^[0-9A-Z]{12}\d{2}$/;
const DOC_TEXTO = { serie: 10, numero: 20, natureza_operacao: 300, emit_nome: 300, emit_municipio: 120, dest_nome: 300 };
const DOC_VALORES = ['valor_total', 'valor_produtos', 'valor_desconto', 'pis', 'cofins'];
const DOC_RETENCOES = ['iss_retido', 'ret_irrf', 'ret_inss', 'ret_pcc', 'ret_total'];
const ITEM_TEXTO = { codigo: 120, descricao: 600, unidade: 12, pis_cst: 3, cofins_cst: 3 };
const ITEM_VALORES = ['quantidade', 'valor_unitario', 'valor_total', 'desconto', 'pis_valor', 'cofins_valor'];

class Recusa extends Error {}
const recusar = (campo, porque) => { const e = new Recusa(porque); e.campo = campo; throw e; };
const objeto = (v, campo) => {
  if (v == null || typeof v !== 'object' || Array.isArray(v)) recusar(campo, 'tem que ser um objeto');
  return v;
};
const lista = (v, campo, max, rotulo) => {
  if (v == null) return [];
  if (!Array.isArray(v)) recusar(campo, 'tem que ser uma lista');
  if (v.length > max) recusar(campo, rotulo + ' demais (até ' + max + ')');
  return v;
};
// o texto como o importador guarda (sem as pontas), sem os caracteres de controle; o ausente fica nulo
const texto = (v, max, campo) => {
  if (v == null) return null;
  if (typeof v !== 'string') recusar(campo, 'tem que ser texto');
  return v.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').trim().slice(0, max);
};
const numero = (v, campo, nulo) => {
  if (v == null) return nulo ? null : 0;
  if (typeof v !== 'number' || !Number.isFinite(v) || Math.abs(v) >= 1e13) recusar(campo, 'tem que ser um número');
  return v;
};
const inteiro = (v, campo, aceitos) => {
  if (v == null) return null;
  if (!Number.isInteger(v) || !aceitos.includes(v)) recusar(campo, 'fora dos valores possíveis');
  return v;
};
const momentoDe = (v, campo) => {
  const s = String(v == null ? '' : v);
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/.test(s) || Number.isNaN(Date.parse(s))) recusar(campo, 'data e hora fora do formato (com o fuso)');
  return s;
};
const diaValido = s => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || ''));
  if (!m) return false;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3];
};
// o erro que a ponte manda, numa linha, sem as sequências de números (um CNPJ, uma chave, um NSU)
const semNumeros = s => s == null ? null : (String(s).replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\d[\d./-]{4,}\d/g, '…')
  .replace(/\s+/g, ' ').trim().slice(0, 300) || null);

/** O documento como o sistema guarda (o normalizarDocumento de assets/js/utils.js): o CNPJ com letras fica com elas. */
export function docNfse(doc) {
  const s = String(doc ?? '').toUpperCase().replace(/[\s.\-\/]/g, '');
  return RX_CNPJ.test(s) ? s : s.replace(/\D/g, '');
}

/** As empresas da busca: as de hoje na carteira (a entrada, e a saída vazia ou depois de hoje), pessoa jurídica, do
 *  Simples, do Presumido ou do Real, com o CNPJ (uma vez cada CNPJ), e a procuração da Receita de cada uma (a via que a
 *  ponte tenta primeiro). carteira: [{ cliente_id, entrada, saida }] · clientes: [{ id, documento, regime_tributario,
 *  tipo_pessoa }] · receita: [{ cliente_id, autorizacao_via }] · hoje: 'AAAA-MM-DD'. */
export function empresasDaNfse(carteira, clientes, receita, hoje) {
  const ativos = new Set((carteira || []).filter(k => k && k.cliente_id && k.entrada && (!k.saida || String(k.saida) > hoje)).map(k => k.cliente_id));
  const via = new Map((receita || []).filter(r => r && VIAS_NFSE.includes(r.autorizacao_via)).map(r => [r.cliente_id, r.autorizacao_via]));
  const vistos = new Set(), out = [];
  [...(clientes || [])].sort((a, b) => String(a && a.id).localeCompare(String(b && b.id))).forEach(c => {
    if (!c || !ativos.has(c.id) || !REGIMES_NFSE[c.regime_tributario]) return;
    if (c.tipo_pessoa && c.tipo_pessoa !== 'PJ') return;
    const doc = docNfse(c.documento);
    if (!RX_CNPJ.test(doc) || vistos.has(doc)) return;
    vistos.add(doc);
    out.push({ cliente_id: c.id, documento: doc, via: via.get(c.id) || null });
  });
  return out.sort((a, b) => a.documento.localeCompare(b.documento));
}

function cobertura(c, onde) {
  objeto(c, onde);
  if (!SITUACOES_NFSE.includes(c.situacao)) recusar(onde + '.situacao', 'ok, sem_procuracao ou erro');
  const via = c.via == null ? null : String(c.via);
  if (via != null && !VIAS_NFSE.includes(via)) recusar(onde + '.via', 'escritorio ou procurador');
  if (c.situacao === 'ok' && !via) recusar(onde + '.via', 'a busca que deu certo diz por qual certificado');
  if (c.situacao !== 'ok') return { situacao: c.situacao, via: null, erro: semNumeros(c.erro) };
  return { situacao: 'ok', via, erro: naoLidos(c.nao_lidos) };
}

// os documentos que a ponte achou e não soube ler, no texto que a tela lê: "não lidos: 2 até 2026-12-10 (o porquê)". Sem eles, ou
// fora do formato, nulo: o aviso que veio errado não deixa as notas da empresa de fora
function naoLidos(v) {
  if (v == null || typeof v !== 'object' || !Number.isInteger(v.quantos) || v.quantos < 1) return null;
  const porque = (semNumeros(v.porque) || '').replace(/[()]/g, '').slice(0, 200).trim();
  return 'não lidos: ' + v.quantos + (diaValido(v.ate) ? ' até ' + v.ate : '') + (porque ? ' (' + porque + ')' : '');
}

// a nota conferida; o lado diz quem é a empresa: 'tomada' (a empresa é a tomadora, que tem de ter o CNPJ) ou 'prestada'
// (a empresa é a prestadora; o tomador pode ser empresa, pessoa física — com o CPF ou sem documento, o não identificado —
// ou do exterior, com o NIF quando há)
function docDaNota(d, onde, desde, hoje, lado = 'tomada') {
  objeto(d, onde);
  if (d.modelo != null && String(d.modelo) !== 'nfse') recusar(onde + '.modelo', 'só NFS-e');
  const out = { modelo: 'nfse' };
  for (const [k, max] of Object.entries(DOC_TEXTO)) out[k] = texto(d[k], max, onde + '.' + k);
  if (!diaValido(d.data_emissao)) recusar(onde + '.data_emissao', 'data fora do formato AAAA-MM-DD, ou que não existe');
  out.data_emissao = d.data_emissao;
  if (!diaValido(d.data_competencia)) recusar(onde + '.data_competencia', 'a competência fora do formato AAAA-MM-DD, ou que não existe');
  if (d.data_competencia < desde || d.data_competencia > hoje) recusar(onde + '.data_competencia', 'a competência fora da janela (' + desde + ' a ' + hoje + ')');
  out.data_competencia = d.data_competencia;
  const emit = docNfse(d.emit_doc);
  if (!(RX_CNPJ.test(emit) || /^\d{11}$/.test(emit))) recusar(onde + '.emit_doc', 'o prestador sem CNPJ ou CPF');
  out.emit_doc = emit;
  const uf = d.emit_uf == null ? null : String(d.emit_uf).toUpperCase();
  if (uf != null && !UFS.has(uf)) recusar(onde + '.emit_uf', 'UF que não existe');
  out.emit_uf = uf;
  out.emit_crt = inteiro(d.emit_crt, onde + '.emit_crt', [1, 3, 4]);
  if (lado === 'prestada') {
    if (!RX_CNPJ.test(emit)) recusar(onde + '.emit_doc', 'a prestadora (a empresa) sem CNPJ');
    if (!TIPOS_DE_TOMADOR.includes(d.dest_tipo)) recusar(onde + '.dest_tipo', 'o tomador é PJ, PF ou EX (do exterior)');
    out.dest_tipo = d.dest_tipo;
    if (d.dest_tipo === 'EX') {
      out.dest_doc = d.dest_doc == null || d.dest_doc === '' ? null : texto(String(d.dest_doc), 40, onde + '.dest_doc');
    } else {
      const dd = d.dest_doc == null || d.dest_doc === '' ? null : docNfse(d.dest_doc);
      if (d.dest_tipo === 'PJ' && !(dd && RX_CNPJ.test(dd))) recusar(onde + '.dest_doc', 'o tomador PJ sem CNPJ');
      if (d.dest_tipo === 'PF' && dd != null && !/^\d{11}$/.test(dd)) recusar(onde + '.dest_doc', 'o CPF do tomador com 11 dígitos');
      out.dest_doc = dd;
    }
  } else {
    const dest = docNfse(d.dest_doc);
    if (!RX_CNPJ.test(dest)) recusar(onde + '.dest_doc', 'o tomador sem CNPJ');
    out.dest_doc = dest;
    if (d.dest_tipo !== 'PJ') recusar(onde + '.dest_tipo', 'o tomador é pessoa jurídica (PJ)');
    out.dest_tipo = 'PJ';
  }
  const ufd = d.dest_uf == null ? null : String(d.dest_uf).toUpperCase();
  if (ufd != null && !UFS.has(ufd) && !(lado === 'prestada' && ufd === 'EX')) recusar(onde + '.dest_uf', 'UF que não existe');
  out.dest_uf = ufd;
  for (const k of DOC_VALORES) out[k] = numero(d[k], onde + '.' + k, false);
  for (const k of DOC_RETENCOES) out[k] = numero(d[k], onde + '.' + k, true);
  out.iss_retido_por = inteiro(d.iss_retido_por, onde + '.iss_retido_por', [1, 2, 3]);
  out.ret_pcc_tipo = inteiro(d.ret_pcc_tipo, onde + '.ret_pcc_tipo', [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  if (d.status != null && d.status !== 'autorizada') recusar(onde + '.status', 'a nota vem autorizada; o cancelamento vem nos eventos');
  return out;
}

function itemDaNota(i, onde) {
  objeto(i, onde);
  if (!Number.isInteger(i.n_item) || i.n_item < 1 || i.n_item > LIMITES_NFSE.itens) recusar(onde + '.n_item', 'o número do item, de 1 a ' + LIMITES_NFSE.itens);
  const out = { n_item: i.n_item };
  for (const [k, max] of Object.entries(ITEM_TEXTO)) out[k] = texto(i[k], max, onde + '.' + k);
  for (const k of ITEM_VALORES) out[k] = numero(i[k], onde + '.' + k, false);
  return out;
}

function nota(n, onde, desde, hoje, lado = 'tomada') {
  objeto(n, onde);
  const chave = String(n.chave == null ? '' : n.chave).trim().toUpperCase();
  if (!RX_CHAVE_NFSE.test(chave)) recusar(onde + '.chave', 'chave da NFS-e inválida (50 caracteres)');
  const doc = docDaNota(n.doc, onde + '.doc', desde, hoje, lado);
  if (!Array.isArray(n.itens) || !n.itens.length) recusar(onde + '.itens', 'a nota sem o item do serviço');
  if (n.itens.length > LIMITES_NFSE.itens) recusar(onde + '.itens', 'itens demais (até ' + LIMITES_NFSE.itens + ')');
  const itens = [], numeros = new Set();
  n.itens.forEach((i, k) => {
    const x = itemDaNota(i, onde + '.itens[' + k + ']');
    if (numeros.has(x.n_item)) recusar(onde + '.itens[' + k + '].n_item', 'item repetido na nota');
    numeros.add(x.n_item);
    itens.push(x);
  });
  return { chave, doc, itens };
}

function evento(e, onde) {
  objeto(e, onde);
  const chave = String(e.chave == null ? '' : e.chave).trim().toUpperCase();
  if (!RX_CHAVE_NFSE.test(chave)) recusar(onde + '.chave', 'chave da NFS-e inválida (50 caracteres)');
  const tipo = String(e.tipo == null ? '' : e.tipo).trim();
  if (!/^\d{6}$/.test(tipo)) recusar(onde + '.tipo', 'o código do evento, com 6 dígitos');
  return { chave, tipo };
}

/** O pacote, conferido: { ok, pacote: { versao, tipo, rodada, empresas: [{ cliente_id, cobertura?, notas, eventos,
 *  prestadas, eventos_prestadas }] }, recusadas } ou { ok: false, campo, erro }. hoje: 'AAAA-MM-DD' (em Brasília); desde: a
 *  competência mais antiga aceita. As prestadas e os eventos delas: listas vazias quando a ponte (a de antes) não manda. */
export function validarPacoteNfse(p, hoje, desde = DESDE_NFSE) {
  try {
    objeto(p, 'pacote');
    if (p.versao !== 1) recusar('versao', 'versão do pacote desconhecida (esta função lê a 1)');
    if (p.tipo !== 'nfse') recusar('tipo', 'não é um pacote das NFS-e tomadas');
    const r = objeto(p.rodada, 'rodada');
    if (!UUID.test(String(r.id || ''))) recusar('rodada.id', 'o id da rodada tem que ser um uuid');
    const rodada = { id: String(r.id).toLowerCase(), inicio: momentoDe(r.inicio, 'rodada.inicio'),
      maquina: r.maquina == null ? null : String(r.maquina).replace(/\s+/g, ' ').trim().slice(0, 60) || null,
      ponte: r.ponte == null ? null : String(r.ponte).replace(/\s+/g, ' ').trim().slice(0, 20) || null };
    const empresas = lista(p.empresas, 'empresas', LIMITES_NFSE.empresas, 'empresas');
    const tam = (e, k) => (e && Array.isArray(e[k]) ? e[k].length : 0);
    const nNotas = empresas.reduce((s, e) => s + tam(e, 'notas') + tam(e, 'prestadas'), 0);
    if (nNotas > LIMITES_NFSE.notas) recusar('empresas', 'notas demais num pacote (até ' + LIMITES_NFSE.notas + ')');
    const nEventos = empresas.reduce((s, e) => s + tam(e, 'eventos') + tam(e, 'eventos_prestadas'), 0);
    if (nEventos > LIMITES_NFSE.eventos) recusar('empresas', 'eventos demais num pacote (até ' + LIMITES_NFSE.eventos + ')');
    const saida = [], recusadas = [], vistas = new Set();
    empresas.forEach((e, j) => {
      const onde = 'empresas[' + j + ']';
      let cli = null;
      try {
        objeto(e, onde);
        cli = String(e.cliente_id || '').toLowerCase();
        if (!UUID.test(cli)) recusar(onde + '.cliente_id', 'o id do cliente tem que ser um uuid');
        if (vistas.has(cli)) recusar(onde + '.cliente_id', 'empresa repetida no pacote');
        vistas.add(cli);
        const emp = { cliente_id: cli, cobertura: e.cobertura == null ? null : cobertura(e.cobertura, onde + '.cobertura'), notas: [], eventos: [],
          prestadas: [], eventos_prestadas: [] };
        const chaves = new Set();
        // as tomadas em `notas`, as prestadas em `prestadas`: a mesma chave não vem duas vezes, nem numa lista e na outra
        for (const [k, lado] of [['notas', 'tomada'], ['prestadas', 'prestada']]) {
          lista(e[k], onde + '.' + k, LIMITES_NFSE.notas, 'notas').forEach((n, i) => {
            try {
              const x = nota(n, onde + '.' + k + '[' + i + ']', desde, hoje, lado);
              if (chaves.has(x.chave)) recusar(onde + '.' + k + '[' + i + '].chave', 'nota repetida no pacote');
              chaves.add(x.chave);
              emp[k].push(x);
            } catch (err) {
              if (!(err instanceof Recusa)) throw err;
              const ch = n && typeof n === 'object' ? String(n.chave == null ? '' : n.chave).trim().toUpperCase() : '';
              recusadas.push({ cliente_id: cli, chave: RX_CHAVE_NFSE.test(ch) ? ch : null, campo: err.campo, erro: err.message });
            }
          });
        }
        for (const k of ['eventos', 'eventos_prestadas']) {
          lista(e[k], onde + '.' + k, LIMITES_NFSE.eventos, 'eventos').forEach((ev, i) => {
            try { emp[k].push(evento(ev, onde + '.' + k + '[' + i + ']')); } catch (err) {
              if (!(err instanceof Recusa)) throw err;
              recusadas.push({ cliente_id: cli, chave: null, campo: err.campo, erro: err.message });
            }
          });
        }
        saida.push(emp);
      } catch (err) {
        if (!(err instanceof Recusa)) throw err;
        recusadas.push({ cliente_id: UUID.test(String(cli || '')) ? cli : null, chave: null, campo: err.campo, erro: err.message });
      }
    });
    return { ok: true, pacote: { versao: 1, tipo: 'nfse', rodada, empresas: saida }, recusadas };
  } catch (err) {
    if (err instanceof Recusa) return { ok: false, campo: err.campo, erro: err.message };
    throw err;
  }
}

/** As empresas e as notas que valem: a empresa tem de estar na lista de hoje (empresasDaNfse); cada tomada, tomada por
 *  ela (o tomador é o CNPJ do cadastro e a prestadora não é ela); cada prestada, emitida por ela (a prestadora é o CNPJ do
 *  cadastro). → { empresas: [{ cliente_id, cobertura, notas, eventos, prestadas, eventos_prestadas }], recusadas } */
export function notasDasEmpresas(pacote, lista) {
  const porId = new Map((lista || []).map(e => [e.cliente_id, e]));
  const empresas = [], recusadas = [];
  pacote.empresas.forEach(e => {
    const da = porId.get(e.cliente_id);
    if (!da) {
      recusadas.push({ cliente_id: e.cliente_id, chave: null, campo: 'empresas.cliente_id', erro: SEM_NFSE });
      return;
    }
    const notas = [], prestadas = [];
    e.notas.forEach(n => {
      if (n.doc.dest_doc === da.documento && n.doc.emit_doc !== da.documento) notas.push(n);
      else recusadas.push({ cliente_id: e.cliente_id, chave: n.chave, campo: 'notas.doc.dest_doc', erro: NAO_E_TOMADA });
    });
    (e.prestadas || []).forEach(n => {
      if (n.doc.emit_doc === da.documento) prestadas.push(n);
      else recusadas.push({ cliente_id: e.cliente_id, chave: n.chave, campo: 'prestadas.doc.emit_doc', erro: NAO_E_PRESTADA });
    });
    empresas.push({ cliente_id: e.cliente_id, cobertura: e.cobertura, notas, eventos: e.eventos, prestadas,
      eventos_prestadas: e.eventos_prestadas || [] });
  });
  return { empresas, recusadas };
}
/** O nome de antes (08/12/2026). */
export const tomadasDasEmpresas = notasDasEmpresas;

// ---------------------------------------------------------------- os XML no Drive (09/12/2026)

/** A pasta dos XML dentro da do fiscal: NFS-E TOMADAS (a numerada e a "NFSE TOMADAS" também valem). Nenhuma: null. */
export const pastaTomadas = filhas => escolherPasta(filhas, 'NFS E TOMADAS', n => /^(\d+ )?NFS ?E TOMADAS$/.test(n));
/** A das prestadas: NFS-E PRESTADAS (a numerada e a "NFSE PRESTADAS" também valem). Nenhuma: null. */
export const pastaPrestadas = filhas => escolherPasta(filhas, 'NFS E PRESTADAS', n => /^(\d+ )?NFS ?E PRESTADAS$/.test(n));
/** A pasta do tipo da nota no banco: a de entrada (a tomada) ou a de saída (a prestada) → { nome, achar }. */
export const pastaDoTipo = tipo => tipo === 'saida' ? { nome: PASTA_PRESTADAS, achar: pastaPrestadas } : { nome: PASTA_TOMADAS, achar: pastaTomadas };
/** A pasta de um mês ('AAAA-MM'), dentro da NFS-E TOMADAS: o nome exato. */
export const pastaDoMes = (filhas, mes) => escolherPasta(filhas, nomeNormal(mes));
/** A CANCELADAS, dentro da pasta do mês. */
export const pastaCanceladas = filhas => escolherPasta(filhas, 'CANCELADAS');

/** O mês da pasta do XML: o da emissão ('AAAA-MM'), como o Emissor Nacional lista as notas recebidas. */
export const mesDoXml = nota => {
  const d = String((nota && nota.data_emissao) || '').slice(0, 10);
  return diaValido(d) ? d.slice(0, 7) : null;
};

/** O nome do arquivo no Drive: o dia da emissão primeiro (a pasta fica na ordem dos dias), a outra parte (o prestador da
 *  tomada, o tomador da prestada) e o número. Sem os caracteres que o Windows não aceita num nome (o Drive pro
 *  computador espelha a pasta). */
export function nomeDoXml(nota) {
  const limpo = s => String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/[\\/:*?"<>|]+/g, '-')
    .replace(/\s+/g, ' ').trim();
  const dia = String((nota && nota.data_emissao) || '').slice(0, 10);
  const prestada = nota && nota.tipo === 'saida';
  const quem = limpo(nota && (prestada ? nota.dest_nome : nota.emit_nome)).slice(0, 80).replace(/[ .]+$/, '') || (prestada ? 'TOMADOR' : 'PRESTADOR');
  const numero = limpo(nota && nota.numero).slice(0, 20) || String((nota && nota.chave) || '').slice(-12);
  return (diaValido(dia) ? dia : 'sem data') + ' - ' + quem + ' - NFS-e ' + numero + '.xml';
}

const latin1 = bytes => { let s = ''; for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192)); return s; };

/** O pedido dos XML, conferido: { ok: true, pedido: { cliente_id, arquivos: [{ chave, bytes }] }, recusadas } ou
 *  { ok: false, campo, erro }. Cada XML: base64 de verdade, até 1 MB, um XML sem DOCTYPE nem ENTITY, e o desta nota (a
 *  infNFSe com o Id "NFS" + a chave). O XML fora disso fica de fora sozinho e volta em `recusadas`. */
export function validarXmlNfse(p) {
  const recusa = (campo, erro) => ({ ok: false, campo, erro });
  if (!p || typeof p !== 'object' || Array.isArray(p)) return recusa('pedido', 'tem que ser um objeto');
  if (p.versao !== 1) return recusa('versao', 'versão do pedido desconhecida (esta função lê a 1)');
  if (p.tipo !== 'nfse') return recusa('tipo', 'não é um pedido das NFS-e tomadas');
  if (p.xml !== 'arquivar') return recusa('xml', 'o pedido dos XML é xml: arquivar');
  const cli = String(p.cliente_id || '').toLowerCase();
  if (!UUID.test(cli)) return recusa('cliente_id', 'o id do cliente tem que ser um uuid');
  if (!Array.isArray(p.arquivos) || !p.arquivos.length) return recusa('arquivos', 'a lista dos XML');
  if (p.arquivos.length > LIMITES_XML.arquivos) return recusa('arquivos', 'XML demais num pedido (até ' + LIMITES_XML.arquivos + ')');
  const arquivos = [], recusadas = [], vistas = new Set();
  let total = 0;
  p.arquivos.forEach((a, k) => {
    const onde = 'arquivos[' + k + ']';
    const ch = a && typeof a === 'object' ? String(a.chave == null ? '' : a.chave).trim().toUpperCase() : '';
    const fora = (campo, erro) => { recusadas.push({ cliente_id: cli, chave: RX_CHAVE_NFSE.test(ch) ? ch : null, campo: onde + '.' + campo, erro }); };
    if (!RX_CHAVE_NFSE.test(ch)) return fora('chave', 'chave da NFS-e inválida (50 caracteres)');
    if (vistas.has(ch)) return fora('chave', 'XML repetido no pedido');
    if (typeof a.xml !== 'string') return fora('xml', 'o XML vai em base64');
    const b64 = a.xml.replace(/\s+/g, '');
    if (!b64 || !/^[A-Za-z0-9+/]+={0,2}$/.test(b64) || b64.length % 4 === 1) return fora('xml', 'o XML não está em base64');
    if (Math.floor(b64.length / 4) * 3 > LIMITES_XML.bytes + 3) return fora('xml', 'XML grande demais (até 1 MB)');
    let bin;
    try { bin = atob(b64.length % 4 ? b64 + '='.repeat(4 - (b64.length % 4)) : b64); } catch { return fora('xml', 'o XML não está em base64'); }
    if (bin.length > LIMITES_XML.bytes) return fora('xml', 'XML grande demais (até 1 MB)');
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    // o que se confere no XML é ASCII (as marcas e a chave): lido byte a byte, vale pro UTF-8 e pro latin-1
    const t = latin1(bytes).replace(/^(\u00ef\u00bb\u00bf|\ufeff)/, '').replace(/^\s+/, '');
    if (!t.startsWith('<')) return fora('xml', 'não é um XML');
    if (/<!DOCTYPE|<!ENTITY/i.test(t)) return fora('xml', 'XML com DOCTYPE ou ENTITY');
    if (!new RegExp('<(?:\\w+:)?infNFSe\\b[^>]*\\bId\\s*=\\s*["\']NFS' + ch + '["\']').test(t)) return fora('xml', 'o XML não é o desta nota (o Id da infNFSe)');
    if (total + bytes.length > LIMITES_XML.total) return fora('xml', 'XML demais num pedido (até 6 MB)');
    total += bytes.length;
    vistas.add(ch);
    arquivos.push({ chave: ch, bytes });
  });
  return { ok: true, pedido: { cliente_id: cli, arquivos }, recusadas };
}

/** O que gravar em nf_documentos.xml_drive: onde o arquivo está. */
export const xmlDrive = (id, pasta, mes, pastaMes, cancelada, em) => ({ id, pasta, mes, pasta_mes: pastaMes, cancelada: !!cancelada, em });
