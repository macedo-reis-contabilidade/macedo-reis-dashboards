// A prova da Receita na tarefa do PGDAS (09/12/2026, o "vai" do Samuel das 20h19; a ideia de 16/11, o item 2 das
// sugestões das pontes): a tarefa do PGDAS mostra "transmitido segundo a Receita em dd/mm", pela consulta que a ponte da
// Receita faz depois do prazo (receita_pgdas: a empresa, o mês e o dia da transmissão da declaração em vigor).
// Só mostra. Concluir a tarefa sozinha fica pra depois de um mês de conferência.
// Puro, fora o carregarProvas, que recebe o cliente do Supabase de quem chama (a Agenda).

const semAcento = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().trim();

// a obrigação do PGDAS pelo nome (o catálogo de Obrigações fiscais tem a "PGDAS"): o nome que começa com PGDAS
export const ehObrigacaoPgdas = nome => /^PGDAS\b/.test(semAcento(nome));

// a competência da tarefa ('MM/AAAA', a competência fiscal) ou 'AAAA-MM' → 'AAAA-MM', a da Receita; o resto, null
export function competenciaDaReceita(c) {
  const s = String(c ?? '').trim();
  let m = /^(\d{2})\/(\d{4})$/.exec(s);
  if (m) return +m[1] >= 1 && +m[1] <= 12 ? m[2] + '-' + m[1] : null;
  m = /^(\d{4})-(\d{2})$/.exec(s);
  if (m) return +m[2] >= 1 && +m[2] <= 12 ? s : null;
  return null;
}

// as tarefas que pedem a prova: as do PGDAS, com a empresa e a competência fiscal, cada uma uma vez
export function tarefasComProva(tarefas, idsPgdas) {
  const vistas = new Set();
  return (tarefas || []).filter(t => {
    if (!t || t.id == null || vistas.has(String(t.id))) return false;
    if (!t.obrigacao_id || !idsPgdas.has(t.obrigacao_id) || !t.cliente_id || !competenciaDaReceita(t.competencia_fiscal)) return false;
    vistas.add(String(t.id));
    return true;
  });
}

// a prova, pela linha do receita_pgdas da empresa e do mês: só a declaração transmitida, com o dia de verdade
export function provaDaLinha(linha) {
  if (!linha || !linha.transmitida_em || Number.isNaN(new Date(linha.transmitida_em).getTime())) return null;
  const consulta = linha.consultado_em && !Number.isNaN(new Date(linha.consultado_em).getTime()) ? linha.consultado_em : null;
  return { transmitidaEm: linha.transmitida_em, consultadoEm: consulta, dasPago: linha.das_pago === true ? true : linha.das_pago === false ? false : null };
}

// o dia de Brasília: 'dd/mm' ou, com { ano: true }, 'dd/mm/aaaa'
export function diaBr(momento, { ano = false } = {}) {
  const d = new Date(momento);
  if (!momento || Number.isNaN(d.getTime())) return '';
  const partes = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', year: 'numeric' }).formatToParts(d);
  const v = k => (partes.find(x => x.type === k) || {}).value || '';
  return v('day') + '/' + v('month') + (ano ? '/' + v('year') : '');
}

// o texto curto (a etiqueta da tarefa na lista) e o longo (o título da etiqueta e a linha do editor)
export const textoDoChip = p => 'Receita: transmitido ' + diaBr(p.transmitidaEm);
export function textoDaProva(p) {
  return 'Transmitido segundo a Receita em ' + diaBr(p.transmitidaEm, { ano: true })
    + (p.consultadoEm ? ' (a consulta da ponte de ' + diaBr(p.consultadoEm, { ano: true }) + ')' : '') + '.';
}
export function tituloDaProva(p) {
  return textoDaProva(p) + ' A Receita diz que a declaração foi entregue, não que os números estão certos.';
}
// o DAS, como a Receita mostrava no dia da consulta (pode ter sido pago depois)
export function textoDoDas(p) {
  if (p.dasPago === true) return 'O DAS estava pago na consulta.';
  if (p.dasPago === false) return 'O DAS estava sem pagar na consulta (pode ter sido pago depois).';
  return '';
}

// o catálogo das obrigações (o id e o nome), uma vez por tela (por cliente do Supabase): as provas do PGDAS e da situação
// fiscal (assets/js/situacao-prova.js, 20/12/2026) acham as delas por ele. A leitura no ar vale pra quem pede junto, e a
// que falha não fica guardada (a próxima tenta de novo)
const catalogoPorCliente = new WeakMap();
export function catalogoDeObrigacoes(supabase) {
  if (catalogoPorCliente.has(supabase)) return catalogoPorCliente.get(supabase);
  const p = (async () => {
    const { data, error } = await supabase.from('obrigacoes_fiscais').select('id, nome');
    if (error) throw error;
    return data || [];
  })();
  catalogoPorCliente.set(supabase, p);
  p.catch(() => { if (catalogoPorCliente.get(supabase) === p) catalogoPorCliente.delete(supabase); });
  return p;
}
// as obrigações do PGDAS
export async function idsDoPgdas(supabase) {
  const lista = await catalogoDeObrigacoes(supabase);
  return new Set(lista.filter(o => ehObrigacaoPgdas(o.nome)).map(o => o.id));
}

// lê do banco a prova das tarefas: Map(id da tarefa → prova), só das transmitidas. As linhas do receita_pgdas vêm de 60 em
// 60 empresas, só dos meses das tarefas. Qualquer erro = Map vazio: a tela fica como era, sem a etiqueta
export const BLOCO_PROVAS = 60;
export async function carregarProvas(supabase, tarefas) {
  const mapa = new Map();
  try {
    const ids = await idsDoPgdas(supabase);
    if (!ids.size) return mapa;
    const alvo = tarefasComProva(tarefas, ids);
    if (!alvo.length) return mapa;
    const clientes = [...new Set(alvo.map(t => t.cliente_id))];
    const meses = [...new Set(alvo.map(t => competenciaDaReceita(t.competencia_fiscal)))];
    const linhas = new Map();
    for (let i = 0; i < clientes.length; i += BLOCO_PROVAS) {
      const { data, error } = await supabase.from('receita_pgdas')
        .select('cliente_id, competencia, transmitida_em, das_pago, consultado_em')
        .in('cliente_id', clientes.slice(i, i + BLOCO_PROVAS)).in('competencia', meses).not('transmitida_em', 'is', null);
      if (error) return new Map();
      (data || []).forEach(l => linhas.set(l.cliente_id + '|' + l.competencia, l));
    }
    alvo.forEach(t => {
      const p = provaDaLinha(linhas.get(t.cliente_id + '|' + competenciaDaReceita(t.competencia_fiscal)));
      if (p) mapa.set(String(t.id), p);
    });
    return mapa;
  } catch (e) {
    return new Map();
  }
}
