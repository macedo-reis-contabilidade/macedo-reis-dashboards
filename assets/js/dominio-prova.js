// O pró-labore segundo o Domínio (20/12/2026, nas melhorias que o Samuel pediu): a tarefa recorrente do DP do pró-labore
// mostra "Domínio: pró-labore calculado" quando a ponte do Domínio leu o pró-labore da empresa calculado na competência
// fiscal da tarefa (dominio_mensal.pro_labore: quantos sócios estão com a folha mensal calculada). Em 20/12, das 41 tarefas
// do pró-labore de novembro abertas, 31 já tinham o cálculo no Domínio, e as tarefas vão sendo concluídas em lote pela
// Agenda, umas semanas depois. Só mostra: o envio do eSocial e a guia não chegam pela ponte, e quem conclui é a pessoa.
// Puro, fora o carregarProvasDominio, que recebe o cliente do Supabase de quem chama (a Agenda). O mês da tarefa é a
// competência fiscal, a do mês anterior ao prazo (a tarefa de dezembro cuida do pró-labore de novembro).

import { competenciaDaReceita, diaBr } from './receita-prova.js';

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

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
// 'AAAA-MM' → 'novembro de 2026'
export function mesPorExtenso(c) {
  const m = /^(\d{4})-(\d{2})$/.exec(String(c ?? ''));
  return m && +m[2] >= 1 && +m[2] <= 12 ? MESES[+m[2] - 1] + ' de ' + m[1] : '';
}

// os textos: a etiqueta da tarefa na lista, a linha do editor (e o título da etiqueta), a nota e o que o grupo diz
export const textoDoChip = () => 'Domínio: pró-labore calculado';
export function textoDaProva(p) {
  const mes = mesPorExtenso(p.competencia);
  return 'O pró-labore' + (mes ? ' de ' + mes : '') + ' está calculado no Domínio (' + p.socios + (p.socios === 1 ? ' sócio' : ' sócios') + ')'
    + (p.lidoEm ? ', pela leitura da ponte de ' + diaBr(p.lidoEm, { ano: true }) : '') + '.';
}
export const NOTA_DA_PROVA = 'O Domínio mostra o cálculo. O envio do eSocial e a guia não aparecem aqui.';
export const tituloDaProva = p => textoDaProva(p) + ' ' + NOTA_DA_PROVA;
export const textoDoGrupo = n => n + (n === 1 ? ' calculada' : ' calculadas') + ' no Domínio';
// a linha do histórico de quem conclui pelo grupo: o porquê, com o dia da leitura mais recente entre as concluídas
export function obsDoLote(provas) {
  const datas = (provas || []).map(p => p && p.lidoEm).filter(Boolean).sort((a, b) => new Date(b) - new Date(a));
  return 'O pró-labore estava calculado no Domínio' + (datas.length ? ' (a leitura da ponte de ' + diaBr(datas[0], { ano: true }) + ')' : '') + '.';
}

// lê do banco a prova das tarefas: Map(id da tarefa → prova), só das calculadas. As linhas do dominio_mensal vêm de 40 em
// 40 empresas, só dos meses das tarefas e só com o pró-labore calculado, até o fim (o banco entrega mil por vez). Qualquer
// erro = Map vazio: a tela fica como era, sem a etiqueta
export const BLOCO_PROVAS = 40;
export async function carregarProvasDominio(supabase, tarefas) {
  const mapa = new Map();
  try {
    const alvo = tarefasDoProLabore(tarefas);
    if (!alvo.length) return mapa;
    const clientes = [...new Set(alvo.map(t => t.cliente_id))];
    const meses = [...new Set(alvo.map(t => competenciaDaReceita(t.competencia_fiscal)))];
    const linhas = new Map();
    for (let i = 0; i < clientes.length; i += BLOCO_PROVAS) {
      const bloco = clientes.slice(i, i + BLOCO_PROVAS);
      const { data, error } = await supabase.todasLinhas(() => supabase.from('dominio_mensal')
        .select('codigo, cliente_id, competencia, pro_labore, atualizado_em')
        .in('cliente_id', bloco).in('competencia', meses).gt('pro_labore', 0)
        .order('codigo').order('competencia'));
      if (error) return new Map();
      (data || []).forEach(l => {
        const k = l.cliente_id + '|' + l.competencia;
        if (!linhas.has(k)) linhas.set(k, []);
        linhas.get(k).push(l);
      });
    }
    alvo.forEach(t => {
      const p = provaDasLinhas(linhas.get(t.cliente_id + '|' + competenciaDaReceita(t.competencia_fiscal)));
      if (p) mapa.set(String(t.id), p);
    });
    return mapa;
  } catch (e) {
    return new Map();
  }
}
