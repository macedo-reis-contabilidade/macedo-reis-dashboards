// O honorário de hoje da Carteira da Precificação (20/12/2026, pedido do Samuel: "a agropecuária ... ta exibindo valor errado
// no hoje, é só ver no conta azul"). Puro: a tela lê as parcelas, as ligações e os boletos e passa.
//
// A mensalidade vem do Conta Azul, que é onde está o contrato (a conferência dos boletos também segue ele): as parcelas de
// receita das categorias de honorário mensal e de contrato MEI, fora a parcela de um parcelamento ("3/3 - Venda …": tem a
// categoria do honorário e não é a mensalidade), e, das de cada empresa, a de competência mais recente com vencimento até a
// data limite. Antes, valia a de vencimento mais novo, e no empate a primeira lida: a parcela de um acordo antigo que vencia
// no mesmo dia da mensalidade aparecia como o honorário de hoje.
//
// A pessoa do Conta Azul de cada empresa: a do adicional anual que o sistema lançou (ca_vendas_lancadas, ligada pelo CNPJ ou
// o CPF da pessoa); sem ela, pelo nome (a regra do vigia), só quando o nome da empresa casa com uma pessoa só e essa pessoa
// com uma empresa só (a matriz e a filial, pela raiz do CNPJ, contam como uma), fora as pessoas que já são de outra empresa
// pelo documento. Sem a mensalidade, o boleto da última competência (fora o cancelado) e, sem ele, a base de cobrança — o
// boleto pode levar o que não é honorário (a guia do MEI, a diferença de um parcelamento), por isso vem depois.
import { nomeBase, nomesBatem, CATEGORIAS_HONORARIO } from './precificacao-carteira.js';
import { ehParcela } from './boletos-conta-azul.js';

const semAcento = s => String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const normCategoria = s => semAcento(s).toUpperCase().replace(/\s+/g, ' ').trim();
const mesDe = d => (/^\d{4}-\d{2}/.test(String(d || '')) ? String(d).slice(0, 7) : null);
// a chave da pessoa: o id do Conta Azul; sem ele, o nome comparável
export const chaveDaPessoa = m => (m && m.pessoa ? String(m.pessoa) : 'nome:' + ((m && m.base) || ''));
// a raiz do CNPJ (a matriz e a filial juntas); o CPF inteiro
const raizDoDocumento = doc => {
  const d = String(doc || '').replace(/[^0-9A-Za-z]/g, '').toUpperCase();
  return d.length === 14 ? d.slice(0, 8) : d;
};

// as mensalidades do Conta Azul, uma por parcela, com o nome já comparável
export function mensalidadesDoContaAzul(parcelas) {
  return (parcelas || []).filter(p => p && String(p.natureza || '').toLowerCase() === 'receita' && Number(p.total) > 0 && !ehParcela(p)
      && (Array.isArray(p.categorias) ? p.categorias : []).some(k => CATEGORIAS_HONORARIO.includes(normCategoria(k && (k.nome || k)))))
    .map(p => ({
      pessoa: p.fornecedor_cliente_id ? String(p.fornecedor_cliente_id) : null,
      base: nomeBase(p.fornecedor_cliente_nome),
      total: Number(p.total),
      vencimento: p.data_vencimento || null,
      competencia: p.data_competencia || null,
    }))
    .filter(m => m.pessoa || m.base);
}

// a pessoa do Conta Azul de cada empresa: Map cliente_id → chave da pessoa (só as que têm a pessoa)
// clientes: [{ id, nome_principal, nome_fantasia, documento }]; ligacoes: [{ cliente_id, ca_cliente_id }] (o adicional anual)
export function pessoasDasEmpresas(clientes, mensalidades, ligacoes = []) {
  const lista = (clientes || []).filter(c => c && c.id);
  const ids = new Set(lista.map(c => c.id));
  const out = new Map();
  const deOutra = new Map();   // a pessoa que o documento já deu a uma empresa: chave → cliente_id
  for (const l of ligacoes || []) {
    if (!l || !l.cliente_id || !l.ca_cliente_id) continue;
    const k = String(l.ca_cliente_id);
    if (!deOutra.has(k)) deOutra.set(k, l.cliente_id);
    if (ids.has(l.cliente_id) && !out.has(l.cliente_id)) out.set(l.cliente_id, k);
  }
  // pelo nome: as pessoas candidatas de cada empresa que o documento não ligou
  const pessoas = new Map();
  for (const m of mensalidades || []) { const k = chaveDaPessoa(m); if (m.base && !pessoas.has(k)) pessoas.set(k, m.base); }
  const candidatas = new Map();
  for (const c of lista) {
    if (out.has(c.id)) continue;
    const nomes = [c.nome_principal, c.nome_fantasia].map(nomeBase).filter(Boolean);
    const s = new Set();
    for (const [k, base] of pessoas) {
      const dona = deOutra.get(k);
      if (dona && dona !== c.id) continue;
      if (nomes.some(n => nomesBatem(n, base))) s.add(k);
    }
    candidatas.set(c.id, s);
  }
  // a pessoa de uma empresa só (a matriz e a filial, pela raiz do CNPJ, contam como uma)
  const raizes = new Map();
  for (const c of lista) {
    for (const k of candidatas.get(c.id) || []) {
      if (!raizes.has(k)) raizes.set(k, new Set());
      raizes.get(k).add(raizDoDocumento(c.documento) || c.id);
    }
  }
  for (const c of lista) {
    const s = candidatas.get(c.id);
    if (!s || s.size !== 1) continue;
    const k = [...s][0];
    if (raizes.get(k).size === 1) out.set(c.id, k);
  }
  return out;
}

// a mais recente: a de competência mais nova; no empate, o vencimento mais novo e, ainda empatada, o maior valor
const maisRecente = (a, b) => {
  const ca = String(a.competencia || a.vencimento || ''), cb = String(b.competencia || b.vencimento || '');
  if (ca !== cb) return ca > cb;
  const va = String(a.vencimento || ''), vb = String(b.vencimento || '');
  if (va !== vb) return va > vb;
  return a.total > b.total;
};
// a mensalidade de hoje da pessoa, com vencimento até a data limite ('AAAA-MM-DD')
export function mensalidadeDaPessoa(mensalidades, chave, ate = null) {
  if (!chave) return null;
  let melhor = null;
  for (const m of mensalidades || []) {
    if (chaveDaPessoa(m) !== chave) continue;
    if (ate && m.vencimento && String(m.vencimento) > ate) continue;
    if (!melhor || maisRecente(m, melhor)) melhor = m;
  }
  return melhor;
}

// o honorário de hoje: { valor, fonte: 'conta_azul' | 'boletos', competencia: 'AAAA-MM' | null } ou null
export function honorarioAtual({ mensalidade = null, boletos = [], base = null } = {}) {
  if (mensalidade && Number(mensalidade.total) > 0) {
    return { valor: Number(mensalidade.total), fonte: 'conta_azul', competencia: mesDe(mensalidade.competencia) || mesDe(mensalidade.vencimento) };
  }
  const ultimo = (boletos || []).filter(b => b && b.status !== 'cancelado')
    .sort((a, b) => String(b.competencia || '').localeCompare(String(a.competencia || '')))[0];
  if (ultimo && Number(ultimo.valor) > 0) return { valor: Number(ultimo.valor), fonte: 'boletos', competencia: ultimo.competencia || null };
  if (Number(base) > 0) return { valor: Number(base), fonte: 'boletos', competencia: null };
  return null;
}
