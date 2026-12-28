// ============================================================
// MACEDO & REIS — Edge Function ponte: as notas de venda que o catálogo da Domínio tem e a escrita não (28/12/2026)
// O estudo de 23/12/2026 (docs/FILA-CODE-2026-12-23-NOTAS-FORA.md) achou 97 cupons (NFC-e) de outubro e novembro que a
// Domínio Atendimento baixou e que ficaram de fora da importação do mês, uma aqui e outra ali: falta receita na apuração e
// ninguém via. O Samuel, em 28/12, pra conferência automática: "se vai ser útil sim". A ponte do PC compara, nota a nota e
// pela chave, o catálogo com a escrita dos meses fechados, e manda a conta de cada empresa e mês e a lista das que ficaram
// de fora. Só a chave, a emissão e se é venda saem do PC: nem o valor, nem quem comprou, nem o produto.
//   { versao: 1, tipo: 'catalogo', pedir: 'empresas' } → { empresas: [{ codigo, meses: ['AAAA-MM', …] }] }: o código do
//       Domínio de cada empresa (PJ, do Simples, do Presumido e do Real) que estava na carteira nos meses fechados, e os
//       meses a ler dela: o último sempre; os outros, só o que nunca foi lido, o lido há mais de uma semana e o que ainda tem
//       nota de fora (mesesParaLer)
//   { versao: 1, tipo: 'catalogo', rodada: { id, inicio, maquina?, ponte? },
//     empresas: [{ codigo, meses: [{ competencia, notas, lancadas, a_importar, fora: [{ chave, emissao, venda }] }] }] }
//       notas: as NF-e e NFC-e que a empresa emitiu no mês e o catálogo tem, fora as canceladas; lancadas: as que estão na
//       escrita, pela chave; a_importar: as que não estão, de um modelo que ainda não foi importado no mês (ou que entrou em
//       resumo, sem as chaves): só a conta; fora: as que ficaram pra trás num mês já importado, uma a uma (venda null = o
//       XML não disse). A soma fecha: notas = lancadas + a_importar + quantas de fora
// Recusa o pacote inteiro (422) só o que é do pacote (a rodada, a lista); a empresa e o mês fora do contrato ficam de fora
// sozinhos e voltam em `recusadas` ({ codigo, campo, erro }), pra ponte anotar no log, sem a chave.
// Quem grava é a dominio_gravar_catalogo do banco. Testes no node em tests/ponte-catalogo.test.mjs.
// ============================================================
import { chaveValida } from './notas.js';

export const LIMITES_CATALOGO = { empresas: 300, meses: 7, fora: 1000, notas: 500000, recusadas: 50 };
/** Os meses fechados em que a ponte confere todo mundo: o passado e os dois antes dele. */
export const MESES_DO_CATALOGO = 3;
/** O mês com nota de fora segue sendo lido até seis meses depois, pra sair da lista quando alguém importar. */
export const MESES_COM_NOTA_FORA = 6;
/** De quanto em quanto tempo um mês sem nada de fora é lido de novo. */
export const DIAS_SEM_LER = 7;
export const REGIMES_DO_CATALOGO = ['Simples Nacional', 'Lucro Presumido', 'Lucro Real'];
export const SEM_CATALOGO = 'Empresa fora da lista da conferência do catálogo, ou sem a ligação com o cadastro.';
const MODELOS = ['55', '65'];

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
class Recusa extends Error {}
const recusar = (campo, porque) => { const e = new Recusa(porque); e.campo = campo; throw e; };
const objeto = (v, campo) => {
  if (v == null || typeof v !== 'object' || Array.isArray(v)) recusar(campo, 'tem que ser um objeto');
  return v;
};
const texto = (v, max) => {
  if (v == null) return null;
  const s = String(v).replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim();
  return s ? s.slice(0, max) : null;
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
const quantas = (v, campo) => {
  if (!Number.isInteger(v) || v < 0 || v > LIMITES_CATALOGO.notas) recusar(campo, 'tem que ser um inteiro, de 0 a ' + LIMITES_CATALOGO.notas);
  return v;
};
const mes = s => String(s == null ? '' : s).slice(0, 7);

/** Os últimos n meses fechados, do mais novo pro mais antigo. hoje: 'AAAA-MM-DD' */
export function mesesFechados(hoje, n = MESES_DO_CATALOGO) {
  const [a, m] = String(hoje).split('-').map(Number);
  return Array.from({ length: n }, (_, i) => new Date(Date.UTC(a, m - 2 - i, 1)).toISOString().slice(0, 7));
}

/** O que a ponte lê agora, empresa por empresa. As empresas: PJ, de um regime com apuração, com a entrada na carteira; e só
 *  os meses em que ela era do escritório (a que sai no dia 31 ainda tem a apuração daquele mês pra fazer).
 *  carteira: [{ cliente_id, entrada, saida }] · clientes: [{ id, regime_tributario, tipo_pessoa }]
 *  dominio: [{ codigo, cliente_id }] (com mais de um código, vai o menor: a ponte acha os outros pelo CNPJ)
 *  lidos: [{ cliente_id, competencia, lido_em, fora }] (dominio_catalogo_meses) · agora: ms → [{ codigo, meses }] */
export function mesesParaLer({ carteira, clientes, dominio, lidos, hoje, agora }) {
  const fechados = mesesFechados(hoje, MESES_COM_NOTA_FORA), todos = fechados.slice(0, MESES_DO_CATALOGO);
  const cart = new Map((carteira || []).filter(k => k && k.cliente_id && k.entrada).map(k => [k.cliente_id, k]));
  const codigo = new Map();
  for (const e of dominio || []) {
    if (!e || !e.cliente_id || !Number.isInteger(e.codigo)) continue;
    if (!codigo.has(e.cliente_id) || e.codigo < codigo.get(e.cliente_id)) codigo.set(e.cliente_id, e.codigo);
  }
  const lido = new Map((lidos || []).filter(Boolean).map(l => [l.cliente_id + '|' + l.competencia, l]));
  const velho = l => !(agora - new Date(l.lido_em).getTime() < DIAS_SEM_LER * 864e5);
  const saida = [];
  for (const c of clientes || []) {
    if (!c || !cart.has(c.id) || !codigo.has(c.id) || c.tipo_pessoa !== 'PJ' || !REGIMES_DO_CATALOGO.includes(c.regime_tributario)) continue;
    const k = cart.get(c.id);
    const meses = fechados.filter((m, i) => {
      if (m < mes(k.entrada) || (k.saida && m > mes(k.saida))) return false;
      if (i === 0) return true;
      const l = lido.get(c.id + '|' + m);
      return (l && l.fora > 0) || (todos.includes(m) && (!l || velho(l)));
    });
    if (meses.length) saida.push({ codigo: codigo.get(c.id), meses });
  }
  return saida.sort((a, b) => a.codigo - b.codigo);
}

function notaDeFora(n, onde, competencia) {
  objeto(n, onde);
  const chave = String(n.chave == null ? '' : n.chave).trim().toUpperCase();
  if (!chaveValida(chave)) recusar(onde + '.chave', 'chave de acesso inválida (44 caracteres, com o dígito verificador)');
  if (!MODELOS.includes(chave.slice(20, 22))) recusar(onde + '.chave', 'só NF-e e NFC-e, modelos 55 e 65');
  const emissao = String(n.emissao == null ? '' : n.emissao).trim();
  if (!diaValido(emissao) || mes(emissao) !== competencia) recusar(onde + '.emissao', 'data fora do formato, ou de outro mês');
  if (n.venda !== null && typeof n.venda !== 'boolean') recusar(onde + '.venda', 'verdadeiro, falso ou nulo');
  return { chave, emissao, venda: n.venda };
}

function mesDaEmpresa(m, onde, janela) {
  objeto(m, onde);
  const competencia = String(m.competencia == null ? '' : m.competencia);
  if (!janela.includes(competencia)) recusar(onde + '.competencia', 'mês fora da conferência');
  const notas = quantas(m.notas, onde + '.notas'), lancadas = quantas(m.lancadas, onde + '.lancadas'), a_importar = quantas(m.a_importar, onde + '.a_importar');
  if (!Array.isArray(m.fora)) recusar(onde + '.fora', 'tem que ser uma lista');
  if (m.fora.length > LIMITES_CATALOGO.fora) recusar(onde + '.fora', 'notas demais na lista (até ' + LIMITES_CATALOGO.fora + ')');
  if (notas !== lancadas + a_importar + m.fora.length) recusar(onde + '.notas', 'a soma não fecha: notas = lancadas + a_importar + as de fora');
  const vistas = new Set();
  const fora = m.fora.map((n, i) => {
    const x = notaDeFora(n, onde + '.fora[' + i + ']', competencia);
    if (vistas.has(x.chave)) recusar(onde + '.fora[' + i + '].chave', 'nota repetida na lista');
    vistas.add(x.chave);
    return x;
  });
  return { competencia, notas, lancadas, a_importar, fora };
}

/** O pacote conferido: { ok, pacote: { versao, tipo, rodada, empresas }, recusadas } ou { ok: false, campo, erro }.
 *  hoje: 'AAAA-MM-DD' (em Brasília); o mês pedido antes da virada e mandado depois ainda vale (um de folga). */
export function validarPacoteCatalogo(p, hoje) {
  try {
    objeto(p, 'pacote');
    if (p.versao !== 1) recusar('versao', 'versão do pacote desconhecida (esta função lê a 1)');
    if (p.tipo !== 'catalogo') recusar('tipo', 'não é um pacote da conferência do catálogo');
    const r = objeto(p.rodada, 'rodada');
    if (!UUID.test(String(r.id || ''))) recusar('rodada.id', 'o id da rodada tem que ser um uuid');
    const rodada = { id: String(r.id).toLowerCase(), inicio: momentoDe(r.inicio, 'rodada.inicio'), maquina: texto(r.maquina, 60), ponte: texto(r.ponte, 20) };
    if (!Array.isArray(p.empresas)) recusar('empresas', 'tem que ser uma lista');
    if (p.empresas.length > LIMITES_CATALOGO.empresas) recusar('empresas', 'empresas demais num pacote (até ' + LIMITES_CATALOGO.empresas + ')');
    const janela = mesesFechados(hoje, MESES_COM_NOTA_FORA + 1);
    const empresas = [], recusadas = [], codigos = new Set();
    p.empresas.forEach((e, i) => {
      const onde = 'empresas[' + i + ']';
      const deFora = err => {
        if (!(err instanceof Recusa)) throw err;
        recusadas.push({ codigo: e && Number.isInteger(e.codigo) ? e.codigo : null, campo: err.campo, erro: err.message });
      };
      try {
        objeto(e, onde);
        if (!Number.isInteger(e.codigo) || e.codigo < 1 || e.codigo > 1e8) recusar(onde + '.codigo', 'o código da empresa no Domínio é um inteiro');
        if (codigos.has(e.codigo)) recusar(onde + '.codigo', 'empresa repetida no pacote');
        if (!Array.isArray(e.meses) || e.meses.length > LIMITES_CATALOGO.meses) recusar(onde + '.meses', 'tem que ser uma lista de até ' + LIMITES_CATALOGO.meses);
        codigos.add(e.codigo);
      } catch (err) { deFora(err); return; }
      const meses = [], vistos = new Set();
      e.meses.forEach((m, j) => {
        try {
          const x = mesDaEmpresa(m, onde + '.meses[' + j + ']', janela);
          if (vistos.has(x.competencia)) recusar(onde + '.meses[' + j + '].competencia', 'mês repetido');
          vistos.add(x.competencia);
          meses.push(x);
        } catch (err) { deFora(err); }
      });
      if (meses.length) empresas.push({ codigo: e.codigo, meses });
    });
    return { ok: true, pacote: { versao: 1, tipo: 'catalogo', rodada, empresas }, recusadas };
  } catch (err) {
    if (err instanceof Recusa) return { ok: false, campo: err.campo, erro: err.message };
    throw err;
  }
}

/** O que vai pro banco: cada empresa pelo cliente do código dela, uma vez só, e só com as notas dela (a raiz do CNPJ da
 *  chave é a do cadastro; o mês com nota de outro CNPJ fica de fora).
 *  dominio: [{ codigo, cliente_id }] · clientes: [{ id, documento }] → { empresas: [{ cliente_id, meses }], recusadas } */
export function catalogoParaGravar(pacote, { dominio, clientes }) {
  const porCodigo = new Map((dominio || []).filter(e => e && Number.isInteger(e.codigo) && e.cliente_id).map(e => [e.codigo, e.cliente_id]));
  const raiz = new Map((clientes || []).filter(c => c && c.id).map(c => [c.id, String(c.documento || '').replace(/[^0-9A-Za-z]/g, '').toUpperCase().slice(0, 8)]));
  const empresas = [], recusadas = [], vistos = new Set();
  pacote.empresas.forEach((e, i) => {
    const onde = 'empresas[' + i + ']', cliente = porCodigo.get(e.codigo);
    if (!cliente || !raiz.has(cliente)) { recusadas.push({ codigo: e.codigo, campo: onde + '.codigo', erro: SEM_CATALOGO }); return; }
    if (vistos.has(cliente)) { recusadas.push({ codigo: e.codigo, campo: onde + '.codigo', erro: 'a mesma empresa já veio por outro código' }); return; }
    vistos.add(cliente);
    const meses = e.meses.filter(m => {
      if (m.fora.every(n => n.chave.slice(6, 14) === raiz.get(cliente))) return true;
      recusadas.push({ codigo: e.codigo, campo: onde + ' ' + m.competencia, erro: 'a lista tem nota de outro CNPJ' });
      return false;
    });
    if (meses.length) empresas.push({ cliente_id: cliente, meses });
  });
  return { empresas, recusadas };
}
