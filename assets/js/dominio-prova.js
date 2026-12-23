// O pró-labore e a folha segundo o Domínio. O pró-labore (20/12/2026, nas melhorias que o Samuel pediu): a tarefa recorrente do DP do pró-labore
// mostra "Domínio: pró-labore calculado" quando a ponte do Domínio leu o pró-labore da empresa calculado na competência
// fiscal da tarefa (dominio_mensal.pro_labore: quantos sócios estão com a folha mensal calculada). Só mostra: o envio do
// eSocial e a guia não chegam pela ponte, e quem conclui é a pessoa.
// Puro, fora o carregarProvasDominio, que recebe o cliente do Supabase de quem chama (a Agenda). O mês da tarefa é a
// competência fiscal, a do mês anterior ao prazo (a tarefa de dezembro cuida do pró-labore de novembro).
//
// A folha (23/12/2026): a tarefa "FOLHA DE PAGAMENTO …" de cada empresa diz se o Domínio já calculou a do mês. A ponte não traz
// "calculada": traz os proventos do mês somados (salarios), com as férias e as rescisões dentro deles. Tirando as duas, o que
// sobra só existe quando a folha mensal foi calculada: em setembro e outubro de 2026 bateu em todas as empresas com funcionário
// e, em agosto e novembro, só faltou em quem estava chegando ou saindo. A leitura é das 7h e pode pegar a folha pela metade: comparada com a do mês anterior, por funcionário, abaixo
// de 70% ela está "começada" (de 536 meses fechados da carteira, 8 ficaram abaixo disso), e aí não é prova.

import { competenciaDaReceita, diaBr } from './receita-prova.js';
import { ehDaFolha } from './jornada-prova.js';

const semAcento = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().trim();

// a tarefa do pró-labore: a recorrente do DP com "pró-labore" no título (com ou sem o acento e o hífen). A avulsa e a de
// outro setor que falam do pró-labore (alterar o valor, a dúvida do sócio) não são o cálculo do mês
export const ehTarefaDoProLabore = t => !!t && t.origem === 'recorrente' && t.setor === 'dp' && /\bPRO[\s-]?LABORE\b/.test(semAcento(t.titulo));

// as tarefas que pedem a prova: as do pró-labore, com a empresa e a competência fiscal, cada uma uma vez
export function tarefasDoProLabore(tarefas) {
  const vistas = new Set();
  return (tarefas || []).filter(t => {
    if (!t || t.id == null || vistas.has(String(t.id))) return false;
    if (!ehTarefaDoProLabore(t) || !t.cliente_id || !competenciaDaReceita(t.competencia_fiscal)) return false;
    vistas.add(String(t.id));
    return true;
  });
}

// a prova pelas linhas do dominio_mensal da empresa e do mês (a empresa com dois códigos no Domínio tem duas): o maior
// número de sócios com o pró-labore calculado e a leitura mais recente. Nenhum sócio calculado (o zero e o vazio) = sem prova
export function provaDasLinhas(linhas) {
  let socios = 0, lidoEm = null, competencia = null;
  (linhas || []).forEach(l => {
    const n = Number(l && l.pro_labore);
    if (!Number.isFinite(n) || n <= 0) return;
    if (n > socios) socios = Math.floor(n);
    competencia = competencia || l.competencia || null;
    const d = l.atualizado_em && !Number.isNaN(new Date(l.atualizado_em).getTime()) ? l.atualizado_em : null;
    if (d && (!lidoEm || new Date(d) > new Date(lidoEm))) lidoEm = d;
  });
  return socios > 0 ? { tipo: 'dominio', oque: 'pro_labore', competencia, socios, lidoEm } : null;
}

/** As tarefas da folha com a empresa e a competência fiscal, cada uma uma vez. */
export function tarefasDaFolhaDoMes(tarefas) {
  const vistas = new Set();
  return (tarefas || []).filter(t => {
    if (!ehDaFolha(t) || t.id == null || vistas.has(String(t.id)) || !t.cliente_id || !competenciaDaReceita(t.competencia_fiscal)) return false;
    vistas.add(String(t.id));
    return true;
  });
}
/** O mês anterior: '2027-01' → '2026-12'. */
export const mesAnterior = c => { const m = /^(\d{4})-(\d{2})$/.exec(String(c || '')); return !m ? null : m[2] === '01' ? (Number(m[1]) - 1) + '-12' : m[1] + '-' + String(Number(m[2]) - 1).padStart(2, '0'); };
/** Abaixo disto da folha do mês anterior, por funcionário, a do mês está só começada. */
export const FOLHA_INTEIRA = 0.7;
const num = v => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
// os proventos da folha do mês com as férias e sem as rescisões; e se, tirando também as férias, sobra a folha mensal
const daFolha = l => num(l && l.salarios) - num(l && l.rescisoes);
const temMensal = l => num(l && l.salarios) - num(l && l.ferias) - num(l && l.rescisoes) >= 0.01;
const maiorFolha = ls => (ls || []).filter(temMensal).sort((a, b) => daFolha(b) - daFolha(a))[0] || null;

/** A folha do mês pelas linhas do dominio_mensal da empresa (a do mês e a do anterior; com dois códigos no Domínio, a maior). Sem
 *  a folha mensal calculada, null; bem abaixo da do mês anterior, `comecada`. */
export function folhaDasLinhas(doMes, doAnterior) {
  const l = maiorFolha(doMes);
  if (!l) return null;
  const a = maiorFolha(doAnterior), porUm = x => daFolha(x) / Math.max(1, num(x.funcionarios_ativos));
  const valor = Math.round(daFolha(l) * 100) / 100, antes = a ? Math.round(daFolha(a) * 100) / 100 : null;
  return { tipo: 'dominio', oque: 'folha', competencia: l.competencia || null, valor, antes, funcionarios: Math.floor(num(l.funcionarios_ativos)),
    comecada: !!a && porUm(l) < porUm(a) * FOLHA_INTEIRA, lidoEm: l.atualizado_em && !Number.isNaN(new Date(l.atualizado_em).getTime()) ? l.atualizado_em : null };
}

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
// 'AAAA-MM' → 'novembro de 2026'
export function mesPorExtenso(c) {
  const m = /^(\d{4})-(\d{2})$/.exec(String(c ?? ''));
  return m && +m[2] >= 1 && +m[2] <= 12 ? MESES[+m[2] - 1] + ' de ' + m[1] : '';
}

// os textos: a etiqueta da tarefa na lista, a linha do editor (e o título da etiqueta), a nota e o que o grupo diz
const ehFolha = p => !!p && p.oque === 'folha';
const brl = v => 'R$ ' + num(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const textoDoChip = p => (ehFolha(p) ? (p.comecada ? 'Domínio: folha começada' : 'Domínio: folha calculada') : 'Domínio: pró-labore calculado');
export function textoDaProva(p) {
  const mes = mesPorExtenso(p.competencia);
  if (ehFolha(p)) {
    const leitura = p.lidoEm ? diaBr(p.lidoEm, { ano: true }) : '';
    if (p.comecada) return 'A folha' + (mes ? ' de ' + mes : '') + ' está começada no Domínio: ' + brl(p.valor) + ' em proventos' + (leitura ? ' na leitura de ' + leitura : '') + ', contra ' + brl(p.antes) + ' no mês anterior.';
    return 'A folha' + (mes ? ' de ' + mes : '') + ' está calculada no Domínio (' + (p.funcionarios > 0 ? p.funcionarios + (p.funcionarios === 1 ? ' funcionário, ' : ' funcionários, ') : '') + brl(p.valor) + ' em proventos)'
      + (leitura ? ', pela leitura da ponte de ' + leitura : '') + '.';
  }
  return 'O pró-labore' + (mes ? ' de ' + mes : '') + ' está calculado no Domínio (' + p.socios + (p.socios === 1 ? ' sócio' : ' sócios') + ')'
    + (p.lidoEm ? ', pela leitura da ponte de ' + diaBr(p.lidoEm, { ano: true }) : '') + '.';
}
export const NOTA_DA_PROVA = 'O Domínio mostra o cálculo. O envio do eSocial e a guia não aparecem aqui.';
export const notaDaProva = p => (!ehFolha(p) ? NOTA_DA_PROVA : p.comecada ? 'O que for calculado hoje aparece aqui amanhã, depois da leitura das 7h.' : 'O Domínio mostra o cálculo. O envio dos recibos, o eSocial e as guias não aparecem aqui.');
export const tituloDaProva = p => textoDaProva(p) + ' ' + notaDaProva(p);
export const textoDoGrupo = n => n + (n === 1 ? ' calculada' : ' calculadas') + ' no Domínio';
// o fim do "3 de 5 …" da barra do grupo
export const doGrupo = provas => ((provas || []).some(ehFolha) ? ' com a folha calculada no Domínio' : ' com o pró-labore calculado no Domínio');
// a linha do histórico de quem conclui pelo grupo: o porquê, com o dia da leitura mais recente entre as concluídas
export function obsDoLote(provas) {
  const datas = (provas || []).map(p => p && p.lidoEm).filter(Boolean).sort((a, b) => new Date(b) - new Date(a));
  return ((provas || []).some(ehFolha) ? 'A folha estava calculada no Domínio' : 'O pró-labore estava calculado no Domínio') + (datas.length ? ' (a leitura da ponte de ' + diaBr(datas[0], { ano: true }) + ')' : '') + '.';
}

// lê do banco a prova das tarefas: Map(id da tarefa → prova), só das calculadas (e da folha começada). As linhas do
// dominio_mensal vêm de 40 em 40 empresas, só dos meses das tarefas — no pró-labore, só as com ele calculado, na folha, as com
// proventos, do mês e do anterior —, até o fim (o banco entrega mil por vez). Qualquer erro = Map vazio: a tela fica como era,
// sem a etiqueta
export const BLOCO_PROVAS = 40;
async function linhasDoDominio(supabase, alvo, meses, colunas, comValor) {
  const clientes = [...new Set(alvo.map(t => t.cliente_id))], linhas = new Map();
  for (let i = 0; i < clientes.length; i += BLOCO_PROVAS) {
    const bloco = clientes.slice(i, i + BLOCO_PROVAS);
    const { data, error } = await supabase.todasLinhas(() => supabase.from('dominio_mensal')
      .select(colunas)
      .in('cliente_id', bloco).in('competencia', meses).gt(comValor, 0)
      .order('codigo').order('competencia'));
    if (error) throw error;
    (data || []).forEach(l => {
      const k = l.cliente_id + '|' + l.competencia;
      if (!linhas.has(k)) linhas.set(k, []);
      linhas.get(k).push(l);
    });
  }
  return linhas;
}
export async function carregarProvasDominio(supabase, tarefas) {
  const mapa = new Map();
  try {
    const pl = tarefasDoProLabore(tarefas), folha = tarefasDaFolhaDoMes(tarefas), mesDe = t => competenciaDaReceita(t.competencia_fiscal), unicos = xs => [...new Set(xs)];
    const [doPl, daFolhaDoMes] = await Promise.all([
      pl.length ? linhasDoDominio(supabase, pl, unicos(pl.map(mesDe)), 'codigo, cliente_id, competencia, pro_labore, atualizado_em', 'pro_labore') : new Map(),
      folha.length ? linhasDoDominio(supabase, folha, unicos(folha.flatMap(t => [mesDe(t), mesAnterior(mesDe(t))])), 'codigo, cliente_id, competencia, salarios, ferias, rescisoes, funcionarios_ativos, atualizado_em', 'salarios') : new Map(),
    ]);
    pl.forEach(t => { const p = provaDasLinhas(doPl.get(t.cliente_id + '|' + mesDe(t))); if (p) mapa.set(String(t.id), p); });
    folha.forEach(t => { const p = folhaDasLinhas(daFolhaDoMes.get(t.cliente_id + '|' + mesDe(t)), daFolhaDoMes.get(t.cliente_id + '|' + mesAnterior(mesDe(t)))); if (p) mapa.set(String(t.id), p); });
    return mapa;
  } catch (e) {
    return new Map();
  }
}
