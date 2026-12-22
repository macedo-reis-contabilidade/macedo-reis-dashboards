// ============================================================
// MACEDO & REIS — As notas que o escritório emite pela empresa (22/12/2026)
//
// Cada nota emitida pelo escritório vira uma tarefa 💰 faturável ("2 EMISSÕES DE NOTAS FISCAIS"), que ao concluir entra na fila
// dos faturáveis. A fila sabe quem o escritório atende todo mês e a precificação não usava: a pergunta "Quem emite as notas
// fiscais" (B3) só olhava as obrigações vinculadas. Aqui se junta:
//   • a fila (faturaveis): quantas notas o escritório emitiu pela empresa em cada mês (lerServico lê a quantidade do título);
//   • o Domínio (dominio_mensal.notas_saida): quantas notas de saída a empresa teve nos mesmos meses fechados — a parte do
//     escritório diz quem emite: na prática é tudo ou quase nada (todas as da empresa, ou uma no meio de milhares);
//   • o Conta Azul (ca_parcelas): se foram cobradas à parte. Quem fatura lança a venda e conclui o "Faturar: …" no mesmo dia:
//     a venda extra da empresa no dia em que o item saiu da fila é a cobrança dele.
// Onde aparece: a Carteira da Precificação (a B3, com a prova), a vista do Reajuste (o porquê "Emitimos N notas em M meses") e o
// Panorama da empresa (a prateleira das notas emitidas, na imagem do trabalho do escritório).
//
// O preço da nota nunca fica aqui (o repositório é público): sai das próprias vendas (precoDaNota).
// Puro: tests/notas-emitidas.test.mjs. As telas leem o banco e passam as linhas.
// ============================================================
import { nomeBase } from './precificacao-carteira.js';
import { chaveDaPessoa } from './honorario-hoje.js';

export const PRIMEIRO_MES = '2026-10';   // a fila nasceu em 22/09/2026: outubro é o primeiro mês inteiro
export const MESES_OLHADOS = 3;          // os meses fechados que contam, e mais o de hoje
export const METADE = 0.5;               // de metade das notas da empresa pra cima, quem emite é o escritório
export const COLUNAS_DA_FILA = 'id, cliente_id, descricao, status, executado_em, criado_em, atualizado_em';
export const COLUNAS_DAS_VENDAS = 'id, natureza, fornecedor_cliente_id, fornecedor_cliente_nome, total, status, data_criacao, categorias';

const maiusculas = s => String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/\s+/g, ' ').trim();
const mesMais = (mes, n) => { const [a, m] = mes.split('-').map(Number), t = a * 12 + (m - 1) + n; return String(Math.floor(t / 12)).padStart(4, '0') + '-' + String(t % 12 + 1).padStart(2, '0'); };
const mesBR = c => c.slice(5, 7) + '/' + c.slice(0, 4);
const noPeriodo = (de, ate) => (de === ate ? 'em ' + mesBR(de) : 'de ' + mesBR(de) + ' a ' + mesBR(ate));
const milhar = v => Number(v).toLocaleString('pt-BR');
const reais = v => 'R$ ' + Number(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const notasTxt = n => milhar(n) + (n === 1 ? ' nota' : ' notas');
const RX_DIA = /^\d{4}-\d{2}-\d{2}$/;
// o dia em Brasília de um instante do banco
const diaEmBrasilia = ts => { const d = new Date(ts); return ts && !Number.isNaN(d.getTime()) ? d.toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' }) : null; };

/**
 * O que é o item da fila, pelo título da tarefa: { tipo: 'nota' | 'recalculo' | 'gnre' | 'outro', n }.
 * "2 EMISSÕES DE NOTAS FISCAIS" → 2 notas; "RECÁLCULO GUIAS: 1 INSS E 2 SIMPLES" → 3 recálculos. Só o número de 1 ou 2
 * dígitos é quantidade (o maior é o número da nota, o CNPJ, o ano); sem ele, 1.
 */
export function lerServico(descricao) {
  const u = maiusculas(descricao), nums = (u.match(/(^|[^\d./-])\d{1,2}(?![\d./-])/g) || []).map(x => Number(x.replace(/\D/g, ''))).filter(n => n > 0);
  if (/RECALCULO|REEMISSAO|REEMITIR/.test(u)) return { tipo: 'recalculo', n: nums.reduce((s, n) => s + n, 0) || 1 };
  if (/\bGNRE\b/.test(u)) return { tipo: 'gnre', n: nums[0] || 1 };
  if (/\bNOTAS?\b|\bNF(S|C)?(-?E)?\b/.test(u) && !/\bGUIAS?\b/.test(u)) return { tipo: 'nota', n: nums[0] || 1 };
  return { tipo: 'outro', n: nums[0] || 1 };
}

/** O primeiro mês que a conta olha hoje: os 3 fechados, nunca antes de a fila existir. */
export function desdeQuando(hoje) {
  const m = mesMais(String(hoje).slice(0, 7), -MESES_OLHADOS);
  return m > PRIMEIRO_MES ? m : PRIMEIRO_MES;
}

const EXTRAS = ['SERVICOS EXTRAS', 'MEI - SERVICOS PRESTADOS', 'PRODUTOR RURAL', 'OUTRAS RECEITAS'];
/**
 * As vendas avulsas do Conta Azul, uma por parcela: [{ pessoa, base, dia, total }]. O data_criacao do espelho é a hora de
 * Brasília gravada como se fosse UTC: o dia é o que está escrito.
 */
export function vendasAvulsas(parcelas) {
  return (parcelas || []).filter(p => p && String(p.natureza || '').toLowerCase() === 'receita' && p.status !== 'LOST' && Number(p.total) > 0
      && (Array.isArray(p.categorias) ? p.categorias : []).some(k => EXTRAS.includes(maiusculas(k && (k.nome || k)))))
    .map(p => ({ pessoa: p.fornecedor_cliente_id ? String(p.fornecedor_cliente_id) : null, base: nomeBase(p.fornecedor_cliente_nome), dia: String(p.data_criacao || '').slice(0, 10), total: Number(p.total) }))
    .filter(v => RX_DIA.test(v.dia));
}
/** As vendas de cada pessoa do Conta Azul: Map chave (a de honorario-hoje.js) → [vendas]. */
export function vendasPorPessoa(vendas) {
  const m = new Map();
  (vendas || []).forEach(v => { const k = chaveDaPessoa(v); if (!m.has(k)) m.set(k, []); m.get(k).push(v); });
  return m;
}

const valido = f => f && f.status !== 'descartado';
const diaDoItem = f => (RX_DIA.test(String(f.executado_em || '').slice(0, 10)) ? String(f.executado_em).slice(0, 10) : diaEmBrasilia(f.criado_em));
// o dia em que o item saiu da fila (o "Faturar" concluído); o que ainda está nela, nulo
const diaDaSaida = f => (f.status === 'a_faturar' ? null : diaEmBrasilia(f.atualizado_em));

/**
 * emissoesDaEmpresa(itens, { saidas, vendas, hoje }) → o que o escritório emitiu pela empresa, ou null sem nenhuma nota.
 *   itens:  as linhas de faturaveis dela;
 *   saidas: { 'AAAA-MM': notas de saída no Domínio } (o mês que falta ou é zero não entra na comparação) ou null;
 *   vendas: as vendas avulsas dela no Conta Azul (vendasAvulsas), ou null quando não dá pra saber (a leitura falhou, ou a
 *           empresa não foi achada lá): aí nada se diz da cobrança.
 * Devolve { notas, de, ate, meses: [{ mes, emitidas, saidas }], media, fechadas: { n, meses, de, ate }, parte,
 *   comparadas: { emitidas, saidas, de, ate }, sabe, cobradas, semCobrar, naFila, cobrado }.
 */
export function emissoesDaEmpresa(itens, { saidas = null, vendas = null, hoje } = {}) {
  const atual = String(hoje).slice(0, 7), desde = desdeQuando(hoje), porMes = new Map();
  const notas = (itens || []).filter(valido).map(f => ({ f, dia: diaDoItem(f), ...lerServico(f.descricao) }))
    .filter(x => x.tipo === 'nota' && x.dia && x.dia.slice(0, 7) >= desde && x.dia.slice(0, 7) <= atual);
  if (!notas.length) return null;
  notas.forEach(x => { const m = x.dia.slice(0, 7); porMes.set(m, (porMes.get(m) || 0) + x.n); });
  const lista = [];
  for (let m = desde; m <= atual; m = mesMais(m, 1)) lista.push({ mes: m, emitidas: porMes.get(m) || 0, saidas: saidas && Number(saidas[m]) > 0 ? Number(saidas[m]) : null });
  const com = lista.filter(x => x.emitidas > 0), soma = (xs, k) => xs.reduce((s, x) => s + x[k], 0);
  // a média, pelos meses fechados
  const fechados = lista.filter(x => x.mes < atual), media = fechados.length ? soma(fechados, 'emitidas') / fechados.length : null;
  // a parte do escritório nas notas da empresa: só nos meses fechados que o Domínio tem
  const cmp = fechados.filter(x => x.saidas), e = soma(cmp, 'emitidas'), s = soma(cmp, 'saidas');
  const comparadas = cmp.length ? { emitidas: Math.min(e, s), saidas: s, de: cmp[0].mes, ate: cmp[cmp.length - 1].mes } : null;
  // a cobrança à parte: a venda avulsa da empresa no dia em que o item saiu da fila
  const porDia = new Map();
  (vendas || []).forEach(v => porDia.set(v.dia, (porDia.get(v.dia) || 0) + v.total));
  let cobradas = 0, semCobrar = 0, naFila = 0; const dias = new Set();
  notas.forEach(x => {
    const dia = diaDaSaida(x.f);
    if (!dia) naFila += x.n;
    else if (porDia.has(dia)) { cobradas += x.n; dias.add(dia); }
    else semCobrar += x.n;
  });
  return {
    notas: soma(com, 'emitidas'), de: com[0].mes, ate: com[com.length - 1].mes, meses: lista, media,
    fechadas: fechados.length ? { n: soma(fechados, 'emitidas'), meses: fechados.length, de: fechados[0].mes, ate: fechados[fechados.length - 1].mes } : null,
    parte: comparadas ? comparadas.emitidas / s : null, comparadas,
    sabe: !!vendas, cobradas: vendas ? cobradas : null, semCobrar: vendas ? semCobrar : null, naFila, cobrado: vendas ? [...dias].reduce((t, d) => t + porDia.get(d), 0) : null,
  };
}

/** Quem emite as notas da empresa: 'escritorio', 'empresa' ou null (sem o Domínio pra comparar). */
export const quemEmite = e => (!e || e.parte == null ? null : e.parte >= METADE ? 'escritorio' : 'empresa');
/** As notas emitidas vêm sendo cobradas à parte? true, false ou null (não se sabe). */
export const cobraAParte = e => (!e || !e.sabe || e.cobradas + e.semCobrar === 0 ? null : e.cobradas >= e.semCobrar);

/**
 * O preço de uma nota que as empresas pagam à parte: a moda do total da venda ÷ as notas, nos dias em que só saíram notas da
 * fila. Só com 10 dias ou mais e o mesmo preço em 60% deles; senão, null. linhas: [{ itens, vendas }], uma por empresa.
 */
export function precoDaNota(linhas) {
  const conta = new Map(); let total = 0;
  (linhas || []).forEach(({ itens, vendas }) => {
    if (!vendas || !vendas.length) return;
    const dias = new Map();
    (itens || []).filter(valido).forEach(f => {
      const dia = diaDaSaida(f); if (!dia) return;
      const s = lerServico(f.descricao), a = dias.get(dia) || { n: 0, so: true };
      if (s.tipo === 'nota') a.n += s.n; else a.so = false;
      dias.set(dia, a);
    });
    dias.forEach((a, dia) => {
      const v = vendas.filter(x => x.dia === dia).reduce((t, x) => t + x.total, 0);
      if (!a.so || !a.n || !v) return;
      const p = Math.round(v / a.n * 100) / 100;
      conta.set(p, (conta.get(p) || 0) + 1); total++;
    });
  });
  const [p, n] = [...conta].sort((a, b) => b[1] - a[1])[0] || [null, 0];
  return total >= 10 && n / total >= 0.6 ? p : null;
}

// "todas as 15 notas de saída da empresa de 10/2026 a 11/2026", "41 das 43 notas de saída…"
const quais = c => (c.emitidas < c.saidas ? milhar(c.emitidas) + ' das ' + milhar(c.saidas) + ' notas' : c.saidas === 1 ? 'a única nota' : c.saidas === 2 ? 'as duas notas' : 'todas as ' + milhar(c.saidas) + ' notas')
  + ' de saída da empresa ' + noPeriodo(c.de, c.ate);
// quanto daria por mês, pelo preço que as empresas pagam por nota (sem o ponto final: quem usa põe)
const oEquivalente = (e, preco) => (preco && e.media >= 1 ? '. A ' + reais(preco) + ' cada, o que as outras pagam, seriam ' + reais(Math.round(e.media * preco)) + ' por mês' : '');
// 1 ou outra cobrada, a maior parte não
const semCobranca = e => (e.cobradas > 0 ? ', a maior parte sem cobrar à parte no Conta Azul (' + e.cobradas + ' de ' + (e.cobradas + e.semCobrar) + ' em dia com venda avulsa)' : ', sem cobrar à parte no Conta Azul');

/**
 * A pergunta "Quem emite as notas fiscais" (B3) pelo que a fila, o Domínio e o Conta Azul mostram:
 *   { valor, detalhe } — o sistema responde (o detalhe sem o ponto final, como os da Carteira); { nota } — ele não troca a
 *   resposta, mas tem o que dizer; null — nada a dizer.
 * O adicional do motor é por mês: a empresa que já paga cada nota à parte não ganha a resposta (pagaria duas vezes), nem a
 * que não chega a uma nota por mês (vale o que quem revisa disser).
 * pelaObrigacao: a resposta que as obrigações vinculadas já deram ('O escritório contábil', 'Nossa empresa' ou null).
 */
export function respostaDoB3(e, { pelaObrigacao = null, preco = null } = {}) {
  if (!e) return null;
  const quem = quemEmite(e), cobra = cobraAParte(e), ESCRITORIO = 'O escritório contábil';
  if (quem === 'escritorio') {
    const fez = 'escritório emitiu ' + quais(e.comparadas);
    if (cobra) {
      return { nota: 'O ' + fez + ', e cobra à parte (' + reais(e.cobrado) + ' de vendas avulsas no Conta Azul nos dias em que elas saíram da fila). '
        + (pelaObrigacao === ESCRITORIO ? 'A obrigação vinculada já põe o adicional do mês no motor: confira, pra empresa não pagar duas vezes.' : 'Com "' + ESCRITORIO + '", o motor soma o adicional do mês: aí as notas deixam de ser cobradas por fora.') };
    }
    if (cobra === false && e.media >= 1) return { valor: ESCRITORIO, detalhe: 'o ' + fez + semCobranca(e) + oEquivalente(e, preco) };
    if (pelaObrigacao === ESCRITORIO) return null;
    if (cobra === false) return { nota: 'O ' + fez + ', sem cobrar à parte. É menos de uma por mês, e o adicional do motor é mensal: responda você.' };
    return { nota: 'O ' + fez + '. ' + (e.sabe ? 'Ainda estão na fila pra faturar' : 'Não achei a empresa no Conta Azul pra ver se foram cobradas à parte') + ': confira antes de responder.' };
  }
  if (quem === 'empresa') {
    const c = e.comparadas, dela = c.emitidas ? 'o escritório emitiu ' + quais(c) : 'das ' + milhar(c.saidas) + ' de saída ' + noPeriodo(c.de, c.ate) + ', nenhuma foi pelo escritório';
    if (pelaObrigacao === ESCRITORIO) return { nota: 'Há obrigação de emitir nota vinculada, mas quem emite quase todas é a empresa: ' + dela + '. Confira.' };
    return { valor: 'Nossa empresa', detalhe: 'a empresa emite as próprias notas: ' + dela };
  }
  if (pelaObrigacao === ESCRITORIO) return null;
  return { nota: 'O escritório emitiu ' + notasTxt(e.notas) + ' pela empresa ' + noPeriodo(e.de, e.ate) + (cobra === false ? ', sem cobrar à parte' : cobra ? ', cobradas à parte' : '') + '. O Domínio não tem as notas de saída dela pra comparar.' };
}

/**
 * O porquê do reajuste, pra levar na conversa: só quando o escritório emite as notas da empresa (ou, sem o Domínio pra
 * comparar, pelo menos 2 por mês) e elas não são cobradas à parte. Os meses fechados: "Emitimos 41 notas em 2 meses".
 * { id, sobe, texto, detalhe } ou null.
 */
export function porqueDasNotas(e, { preco = null } = {}) {
  if (!e || cobraAParte(e) !== false || e.media == null) return null;
  const quem = quemEmite(e);
  if (quem === 'empresa' || e.media < (quem ? 0.75 : 1.5)) return null;
  const n = e.fechadas.n, k = e.fechadas.meses;
  return {
    id: 'emissoes', sobe: true, texto: 'Emitimos ' + notasTxt(n) + (k === 1 ? ' em ' + mesBR(e.fechadas.de) : ' em ' + k + ' meses'),
    detalhe: 'O escritório emitiu ' + (quem ? quais(e.comparadas) : notasTxt(n) + ' pela empresa ' + noPeriodo(e.fechadas.de, e.fechadas.ate)) + semCobranca(e) + oEquivalente(e, preco) + '.',
  };
}

/** As notas emitidas entre dois meses, pro Panorama: { n, de, ate } ou null. Conta desde outubro de 2026, quando a fila nasceu. */
export function emitidasNoPeriodo(itens, de, ate) {
  const ini = de > PRIMEIRO_MES ? de : PRIMEIRO_MES;
  let n = 0;
  (itens || []).filter(valido).forEach(f => { const m = (diaDoItem(f) || '').slice(0, 7), s = lerServico(f.descricao); if (s.tipo === 'nota' && m >= ini && m <= ate) n += s.n; });
  return n && ini <= ate ? { n, de: ini, ate } : null;
}
