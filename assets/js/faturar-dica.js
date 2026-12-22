// ============================================================
// MACEDO & REIS — A dica do "Faturar" (22/12/2026)
//
// A tarefa 💰 faturável, ao concluir, cria o "Faturar: <serviço> — <empresa>" pra quem lança no Conta Azul, que decide uma por
// uma se cobra, quanto e pra quando. Tudo isso está no que já foi feito: o que saiu da fila e a venda avulsa que a empresa teve
// (ou não teve) no mesmo dia, porque quem fatura lança e conclui em seguida. Aqui o histórico vira a dica de cada tarefa:
//   • cobrar: a quantidade do título × o preço que a empresa vem pagando (sem histórico dela, o das outras), e o vencimento do
//     próximo boleto dela;
//   • sem cobrança à parte: as últimas do mesmo tipo saíram sem venda (as notas estão no honorário, ou ninguém cobrou);
//   • primeira vez: a empresa nunca teve aquilo na fila, com o que as outras pagam.
// Só mostra: quem lança a venda e conclui a tarefa é a pessoa. O serviço que não é nota nem recálculo só ganha dica com o mesmo
// serviço no histórico da empresa (o preço dele não é por unidade).
//
// Nenhum preço fica aqui (o repositório é público): todos saem das vendas do Conta Azul.
// Puro, fora o carregarDicas, que recebe o cliente do Supabase de quem chama (a Agenda, só com o login de um sócio: as vendas do
// Conta Azul só eles leem). Testes: tests/faturar-dica.test.mjs e tests/harness/agenda-faturar.py.
// ============================================================
import { lerServico, vendasAvulsas, vendasPorPessoa, COLUNAS_DA_FILA, COLUNAS_DAS_VENDAS } from './notas-emitidas.js';
import { pessoasDasEmpresas } from './honorario-hoje.js';
import { nomeBase } from './precificacao-carteira.js';
import { vencimentoDaCompetencia } from './tarefas-acoes.js';

export const ULTIMAS = 3;          // as vezes que dizem se a empresa cobra: metade delas ou mais, cobra
export const VENDAS_DO_PRECO = 15; // as vendas mais recentes que dizem o preço das outras
export const DIAS_LIDOS = 120;     // o histórico lido
export const DA_CARTEIRA = 'carteira', DE_FORA = 'fora';

const reais = v => 'R$ ' + Number(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const RX_DIA = /^\d{4}-\d{2}-\d{2}$/;
const semAcento = s => String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const diaBR = d => d.slice(8, 10) + '/' + d.slice(5, 7);
const diaEmBrasilia = ts => { const d = new Date(ts); return ts && !Number.isNaN(d.getTime()) ? d.toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' }) : null; };
const centavos = v => Math.round(Number(v) * 100) / 100;
// o valor que mais aparece; no empate, o mais recente (a lista vem do mais novo pro mais antigo)
function maisComum(valores) {
  const n = new Map();
  valores.forEach(v => n.set(v, (n.get(v) || 0) + 1));
  let melhor = null;
  valores.forEach(v => { if (melhor === null || n.get(v) > n.get(melhor)) melhor = v; });
  return melhor;
}

/** "Faturar: 3 EMISSÕES DE NOTAS FISCAIS — EMPRESA LTDA" → "3 EMISSÕES DE NOTAS FISCAIS" */
export function servicoDoTitulo(titulo, empresa = '') {
  const t = String(titulo || '').replace(/^\s*faturar\s*:\s*/i, ''), i = t.lastIndexOf(' — '), n = s => semAcento(s).toUpperCase().replace(/\s+/g, ' ').trim();
  return (i > 0 && (!empresa || n(t.slice(i + 3)) === n(empresa)) ? t.slice(0, i) : t).trim();
}
/** O tipo do serviço pra comparar com o histórico: a nota, o recálculo (com a GNRE) ou o próprio serviço, sem os números. */
export function tipoDoServico(descricao) {
  const s = lerServico(descricao);
  if (s.tipo === 'nota') return { tipo: 'nota', n: s.n };
  if (s.tipo === 'recalculo' || s.tipo === 'gnre') return { tipo: 'recalculo', n: s.n };
  return { tipo: 'outro:' + semAcento(descricao).toUpperCase().replace(/[^A-Z ]+/g, ' ').replace(/\s+/g, ' ').trim(), n: 1 };
}
const UNIDADE = { nota: ['nota', 'notas'], recalculo: ['recálculo', 'recálculos'] };
const ehPorUnidade = tipo => !!UNIDADE[tipo];
const quantos = (tipo, n) => (ehPorUnidade(tipo) ? n + ' ' + UNIDADE[tipo][n === 1 ? 0 : 1] : '');

/**
 * O que já saiu da fila de uma empresa, um dia por linha, do mais novo pro mais antigo: [{ dia, total, tipos: { tipo: n } }].
 * itens: as linhas de faturaveis dela; vendas: as vendas avulsas dela (vendasAvulsas) ou null, quando não dá pra saber: aí a
 * lista vem vazia. total: o que ela teve de venda avulsa naquele dia (0 = saiu sem venda).
 */
export function historicoDaFila(itens, vendas) {
  if (!vendas) return [];
  const porDia = new Map(), dias = new Map();
  vendas.forEach(v => porDia.set(v.dia, (porDia.get(v.dia) || 0) + v.total));
  (itens || []).forEach(f => {
    if (!f || f.status === 'a_faturar' || f.status === 'descartado') return;
    const dia = diaEmBrasilia(f.atualizado_em);
    if (!dia) return;
    if (!dias.has(dia)) dias.set(dia, { dia, total: centavos(porDia.get(dia) || 0), tipos: {} });
    const s = tipoDoServico(f.descricao), d = dias.get(dia);
    d.tipos[s.tipo] = (d.tipos[s.tipo] || 0) + s.n;
  });
  return [...dias.values()].sort((a, b) => b.dia.localeCompare(a.dia));
}
// o preço de um dia: só o dia com um tipo só e com venda
function precosDoTipo(historico, tipo) {
  return historico.filter(d => d.total > 0 && Object.keys(d.tipos).length === 1 && d.tipos[tipo]).map(d => ({ dia: d.dia, preco: centavos(d.total / d.tipos[tipo]) }));
}
/** O preço que a empresa vem pagando por aquilo: o mais comum das últimas vezes; null sem nenhuma. */
export const precoDaEmpresa = (historico, tipo) => maisComum(precosDoTipo(historico, tipo).slice(0, ULTIMAS).map(x => x.preco));

/**
 * O preço que as empresas pagam por nota e por recálculo, as da carteira e as de fora: { carteira: { nota, recalculo }, fora }.
 * linhas: [{ grupo, historico }]. Pelas vendas mais recentes (o preço que muda em janeiro aparece logo).
 */
export function precosDasOutras(linhas) {
  const out = { [DA_CARTEIRA]: {}, [DE_FORA]: {} };
  for (const g of Object.keys(out)) {
    for (const tipo of Object.keys(UNIDADE)) {
      const ps = (linhas || []).filter(l => l.grupo === g).flatMap(l => precosDoTipo(l.historico, tipo)).sort((a, b) => b.dia.localeCompare(a.dia)).slice(0, VENDAS_DO_PRECO);
      out[g][tipo] = maisComum(ps.map(x => x.preco));
    }
  }
  return out;
}

/**
 * A dica de uma tarefa "Faturar": null quando não há o que dizer. { cobra: true | false | null (primeira vez), tipo, n, preco,
 * dela (o preço é o da empresa), total, vezes, comVenda, vencimento }.
 * O dia de hoje fica fora do histórico: a venda lançada agora ainda pode não ter chegado ao espelho do Conta Azul.
 */
export function dicaDoFaturar(descricao, { historico = [], precos = {}, vencimento = null, hoje = null } = {}) {
  const { tipo, n } = tipoDoServico(descricao);
  const vezes = historico.filter(d => d.tipos[tipo] && (!hoje || d.dia < hoje)).slice(0, ULTIMAS), comVenda = vezes.filter(d => d.total > 0).length;
  const cobra = vezes.length ? comVenda * 2 >= vezes.length : null;
  const dela = precoDaEmpresa(historico, tipo), preco = dela != null ? dela : ehPorUnidade(tipo) ? precos[tipo] ?? null : null;
  const seguidas = cobra === false ? historico.filter(d => d.tipos[tipo] && (!hoje || d.dia < hoje)).findIndex(d => d.total > 0) : -1;
  if (cobra === null && !ehPorUnidade(tipo)) return null;
  if (cobra !== false && preco == null) return null;
  return { cobra, tipo, n, preco, dela: dela != null, total: preco == null ? null : centavos(preco * n), vezes: vezes.length, comVenda,
    semVendaSeguidas: cobra === false ? (seguidas < 0 ? historico.filter(d => d.tipos[tipo] && (!hoje || d.dia < hoje)).length : seguidas) : 0,
    vencimento: cobra === false ? null : vencimento };
}

/** O vencimento do próximo boleto da empresa ('AAAA-MM-DD'): o que ainda está a emitir; senão, o do mês depois do último. */
export function vencimentoDoProximo(boletos, dia) {
  const vivos = (boletos || []).filter(b => b && b.status !== 'cancelado' && /^\d{4}-\d{2}$/.test(String(b.competencia || '')))
    .sort((a, b) => a.competencia.localeCompare(b.competencia));
  const aberto = vivos.find(b => b.status === 'a_emitir' && RX_DIA.test(String(b.vencimento || '')));
  if (aberto) return aberto.vencimento;
  const ultimo = vivos[vivos.length - 1];
  if (!ultimo || !dia) return null;
  const [a, m] = ultimo.competencia.split('-').map(Number);
  return vencimentoDaCompetencia(m === 12 ? (a + 1) + '-01' : a + '-' + String(m + 1).padStart(2, '0'), dia) || null;
}

// ---- os textos ----
const vence = d => (d.vencimento ? ' · vence ' + diaBR(d.vencimento) : '');
export const textoDoChip = d => (d.cobra === false ? 'sem cobrança à parte' : d.cobra ? 'cobrar ' + reais(d.total) + vence(d) : 'primeira vez · ' + reais(d.total));
const conta = d => (ehPorUnidade(d.tipo) ? (d.n === 1 ? '1 ' + UNIDADE[d.tipo][0] + ' a ' : quantos(d.tipo, d.n) + ' a ') + reais(d.preco) : reais(d.preco));
const asVezes = (n, fim) => (n === 1 ? 'a última vez ' + fim[0] : 'as últimas ' + n + ' vezes ' + fim[1]);
/** A linha do editor da tarefa. */
export function textoDaDica(d) {
  if (d.cobra === false) return 'Sem cobrança à parte: ' + asVezes(d.semVendaSeguidas, ['saiu sem venda', 'saíram sem venda']) + ' no Conta Azul.';
  if (d.cobra === null) return 'Primeira vez na fila: ' + conta(d) + ', o que as outras pagam' + (d.n === 1 ? '.' : ', dá ' + reais(d.total) + '.');
  return 'Cobrar ' + reais(d.total) + (d.n === 1 && ehPorUnidade(d.tipo) ? '' : ehPorUnidade(d.tipo) ? ': ' + conta(d) : '') + ', ' + (d.dela ? 'o preço que a empresa vem pagando' : 'o preço que as outras pagam')
    + (d.vencimento ? ', com vencimento em ' + diaBR(d.vencimento) + '/' + d.vencimento.slice(0, 4) + ', o do próximo boleto' : '') + '.';
}
/** A nota embaixo dela, no editor. */
export function notaDaDica(d) {
  if (d.cobra === false) {
    return d.total && ehPorUnidade(d.tipo) ? 'Pelo preço das outras, ' + (d.n === 1 ? 'seria ' : 'seriam ') + reais(d.total) + '. Se passar a cobrar, a próxima dica já acompanha.' : 'Se passar a cobrar, a próxima dica já acompanha.';
  }
  if (d.cobra === null) return 'Lançada ou não, a próxima desta empresa segue o que for feito agora.';
  return d.comVenda === d.vezes ? (d.vezes === 1 ? 'A última vez foi cobrada no Conta Azul.' : 'As últimas ' + d.vezes + ' vezes foram cobradas no Conta Azul.') : 'Das últimas ' + d.vezes + ' vezes, ' + d.comVenda + (d.comVenda === 1 ? ' foi cobrada.' : ' foram cobradas.');
}
export const tituloDaDica = d => textoDaDica(d) + ' ' + notaDaDica(d);
/** O grupo "Faturar": quanto falta lançar e em quantas: "R$ 480,00 a lançar em 5"; vazio sem nenhuma. */
export function resumoDoGrupo(dicas) {
  const c = (dicas || []).filter(d => d && d.cobra === true);
  return c.length ? reais(c.reduce((s, d) => s + d.total, 0)) + ' a lançar' + (c.length === 1 ? '' : ' em ' + c.length) : '';
}
export const textoDoGrupo = m => m + ' sem cobrança à parte';
/** A linha do histórico de quem conclui as sem cobrança pelo grupo. */
export const obsDoLote = () => 'Sem cobrança à parte, como as anteriores.';

// ---- a leitura ----
export const ehFaturar = t => !!t && (t.origem === 'faturamento' || /^\s*faturar\s*:/i.test(String(t.titulo || '')));
const BLOCO = 60;
async function porBlocos(ids, ler) {
  const out = [];
  for (let i = 0; i < ids.length; i += BLOCO) {
    const { data, error } = await ler(ids.slice(i, i + BLOCO));
    if (error) throw error;
    out.push(...(data || []));
  }
  return out;
}
const guardado = new WeakMap();   // o histórico lido, por cliente do Supabase: vale por 5 minutos
export const VALE_MS = 5 * 60000;

/**
 * As dicas das tarefas "Faturar" abertas: Map(id da tarefa → dica). Sem nenhuma, não lê nada. A leitura que falha devolve o
 * mapa vazio: a Agenda fica como era.
 * hoje: 'AAAA-MM-DD' em Brasília.
 */
export async function carregarDicas(supabase, tarefas, { hoje, agora = Date.now() } = {}) {
  const mapa = new Map(), vistas = new Set();
  const alvo = (tarefas || []).filter(t => ehFaturar(t) && t.status !== 'concluida' && t.cliente_id && !vistas.has(String(t.id)) && vistas.add(String(t.id)));
  if (!alvo.length) return mapa;
  try {
    let g = guardado.get(supabase);
    if (!g || agora - g.em > VALE_MS || g.hoje !== hoje) {
      const p = lerHistorico(supabase, hoje);
      g = { em: agora, hoje, p };
      guardado.set(supabase, g);
      p.catch(() => { if (guardado.get(supabase) === g) guardado.delete(supabase); });
    }
    const h = await g.p;
    const meus = [...new Set(alvo.map(t => t.cliente_id))];
    // o próximo boleto de cada uma: os mais recentes e o dia da base
    const desde = mesAntes(hoje.slice(0, 7), 3);
    const [boletos, bases] = await Promise.all([
      porBlocos(meus, l => supabase.from('cobrancas_mensais').select('id, cliente_id, competencia, vencimento, status').gte('competencia', desde).in('cliente_id', l)),
      porBlocos(meus, l => supabase.from('cobrancas_config').select('id, cliente_id, dia_vencimento, ativo').eq('ativo', true).in('cliente_id', l)),
    ]);
    const dia = new Map(bases.map(b => [b.cliente_id, Number(b.dia_vencimento) || null]));
    for (const t of alvo) {
      const e = h.empresas.get(t.cliente_id), grupo = h.naCarteira.has(t.cliente_id) ? DA_CARTEIRA : DE_FORA;
      // a que já passou pela fila e não foi achada no Conta Azul: não dá pra saber se foi cobrada, e nada se diz
      if (e && !e.achada) continue;
      const d = dicaDoFaturar(servicoDoTitulo(t.titulo, t.clientes && t.clientes.nome_principal), { historico: e ? e.historico : [], precos: h.precos[grupo], hoje,
        vencimento: dia.has(t.cliente_id) ? vencimentoDoProximo(boletos.filter(b => b.cliente_id === t.cliente_id), dia.get(t.cliente_id)) : null });
      if (d) mapa.set(String(t.id), d);
    }
    return mapa;
  } catch (e) {
    return new Map();
  }
}
const mesAntes = (mes, n) => { const [a, m] = mes.split('-').map(Number), t = a * 12 + (m - 1) - n; return Math.floor(t / 12) + '-' + String(t % 12 + 1).padStart(2, '0'); };
const diasAntes = (dia, n) => { const d = new Date(dia + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() - n); return d.toISOString().slice(0, 10); };

// a fila e as vendas avulsas dos últimos meses, por empresa, e os preços que elas mostram
async function lerHistorico(supabase, hoje) {
  const desde = diasAntes(hoje, DIAS_LIDOS);
  const tudo = async q => { const { data, error } = await supabase.todasLinhas(q); if (error) throw error; return data || []; };
  const [fila, parcelas, recentes, ligacoes, carteira] = await Promise.all([
    tudo(() => supabase.from('faturaveis').select(COLUNAS_DA_FILA).gte('executado_em', desde).order('id')),
    tudo(() => supabase.from('ca_parcelas').select(COLUNAS_DAS_VENDAS).eq('natureza', 'receita').gte('data_criacao', desde).order('id')),
    // quem tem conta a pagar por agora (a mensalidade): é por aqui que se acha a empresa que nunca teve venda avulsa
    tudo(() => supabase.from('ca_parcelas').select('id, natureza, fornecedor_cliente_id, fornecedor_cliente_nome').eq('natureza', 'receita').gte('data_vencimento', diasAntes(hoje, 45)).lte('data_vencimento', diasAntes(hoje, -45)).order('id')),
    tudo(() => supabase.from('ca_vendas_lancadas').select('id, cliente_id, ca_cliente_id').not('cliente_id', 'is', null).neq('situacao', 'erro').order('id')),
    tudo(() => supabase.from('carteira_info').select('cliente_id, entrada, saida').order('cliente_id')),
  ]);
  const ids = [...new Set(fila.map(f => f.cliente_id).filter(Boolean))];
  const clientes = await porBlocos(ids, l => supabase.from('clientes').select('id, nome_principal, nome_fantasia, documento').in('id', l));
  return montarHistorico({ fila, parcelas, recentes, ligacoes, carteira, clientes, hoje });
}
/**
 * O histórico de cada empresa e os preços, do que foi lido: { empresas: Map(cliente_id → { grupo, historico, achada }), precos,
 * naCarteira }. achada: a empresa está no Conta Azul (a ligação do adicional anual ou o nome); sem isso, a falta de venda não
 * quer dizer que não foi cobrada.
 */
export function montarHistorico({ fila, parcelas, recentes = [], ligacoes, carteira, clientes, hoje }) {
  const vendas = vendasAvulsas(parcelas), porPessoa = vendasPorPessoa(vendas);
  const pessoas = [...(parcelas || []), ...(recentes || [])].filter(p => p && String(p.natureza || '').toLowerCase() === 'receita')
    .map(p => ({ pessoa: p.fornecedor_cliente_id ? String(p.fornecedor_cliente_id) : null, base: nomeBase(p.fornecedor_cliente_nome) }));
  const pessoaDe = pessoasDasEmpresas(clientes, pessoas, ligacoes);
  const naCarteira = new Set((carteira || []).filter(k => k.entrada && (!k.saida || k.saida > hoje)).map(k => k.cliente_id));
  const daEmpresa = new Map();
  (fila || []).forEach(f => { if (!daEmpresa.has(f.cliente_id)) daEmpresa.set(f.cliente_id, []); daEmpresa.get(f.cliente_id).push(f); });
  const empresas = new Map();
  (clientes || []).forEach(c => {
    const k = pessoaDe.get(c.id);
    empresas.set(c.id, { grupo: naCarteira.has(c.id) ? DA_CARTEIRA : DE_FORA, achada: !!k, historico: historicoDaFila(daEmpresa.get(c.id), k ? porPessoa.get(k) || [] : null) });
  });
  return { empresas, precos: precosDasOutras([...empresas.values()]), naCarteira };
}
