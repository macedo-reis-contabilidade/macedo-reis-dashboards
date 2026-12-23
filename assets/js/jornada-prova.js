// ============================================================
// MACEDO & REIS — A jornada, na tarefa da folha (23/12/2026)
//
// Desde 16/12/2026 o limite é de 42 horas por semana, com duas folgas, e a folha de dezembro já sai pela regra nova: antes de
// calcular, a jornada, as 210 horas no mês e a hora de quem é horista têm de estar acertadas no Domínio. Em 23/12, das 48
// tarefas da folha de dezembro abertas, 34 eram de empresas com alguém ainda acima das 42 horas. A tela Escala 6x1 diz quais;
// aqui, a própria tarefa da folha de cada empresa diz: "6 acima de 42 h", com o caminho pra ela na tela. O que for acertado no
// Domínio some no dia seguinte, com a leitura das 7h, sem ninguém marcar nada.
//
// A conta não é daqui: é a do quadro "O que falta" da Escala 6x1 (jornada-virada.js, carregado só quando há uma tarefa da
// folha à vista). Só mostra: quem acerta, calcula e conclui é a pessoa. Sem ninguém acima, nada.
// Puro, fora o carregarProvasJornada, que recebe o cliente do Supabase de quem chama (a Agenda).
// Testes: tests/jornada-prova.test.mjs e tests/harness/agenda-prova-jornada.py.
// ============================================================
import { competenciaDaReceita } from './receita-prova.js';

const semAcento = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().trim();
// a data do banco (AAAA-MM-DD) em dd/mm, sem passar pelo fuso
const dia = (d, ano) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(d || '')); return m ? m[3] + '/' + m[2] + (ano ? '/' + m[1] : '') : ''; };

/** A primeira folha com a regra nova: a de dezembro de 2026 (42 horas desde o dia 16). */
export const PRIMEIRA_FOLHA = '2026-12';
/** Por quanto tempo a leitura serve sem ler de novo: a Agenda relê as tarefas a cada mudança, e o Domínio chega uma vez por dia. */
export const VALE_POR = 3 * 60 * 1000;
/** O que a regra precisa de cada turma (as mesmas colunas da tela Escala 6x1, sem os salários). */
export const COLS_JORNADA = 'codigo, cliente_id, jornada, tipo, tipo_escala, semana, min_semana, min_maior_dia, ciclo_dias, ciclo_trabalho, horas_semana, horas_mes, forma, controle, categoria, unidade, empregados, dados_ate';

/** A tarefa da folha: a recorrente do DP com "folha de pagamento" no título. */
export const ehDaFolha = t => !!t && t.origem === 'recorrente' && t.setor === 'dp' && /\bFOLHA DE PAGAMENTO\b/.test(semAcento(t.titulo));

/** As tarefas que pedem a conta, uma vez cada: abertas, com a empresa e a folha de dezembro de 2026 em diante. */
export function tarefasDaFolha(tarefas) {
  const vistas = new Set();
  return (tarefas || []).filter(t => {
    if (!ehDaFolha(t) || t.id == null || vistas.has(String(t.id)) || !t.cliente_id || String(t.status || '') === 'concluida') return false;
    const mes = competenciaDaReceita(t.competencia_fiscal);
    if (!mes || mes < PRIMEIRA_FOLHA) return false;
    vistas.add(String(t.id));
    return true;
  });
}

/** O que falta na empresa, dos acertos dela (acertosDaEmpresa da jornada-virada.js) e da regra do dia. Ninguém acima = null. */
export function provaDosAcertos(a, regra, lido = null) {
  if (!a || !regra || !(a.acima > 0)) return null;
  return { acima: a.acima, vinculos: a.vinculos, porHora: a.porHora, horas: regra.horas, horasMes: regra.horasMes, desde: regra.desde, lido };
}

// ---------- os textos ----------
export const textoDoChip = p => p.acima + ' acima de ' + p.horas + ' h';
export function textoDaProva(p) {
  const quem = p.vinculos === 1 ? 'o funcionário segue' : p.acima === p.vinculos ? 'os ' + p.vinculos + ' funcionários seguem' : p.acima + ' dos ' + p.vinculos + ' funcionários ' + (p.acima === 1 ? 'segue' : 'seguem');
  return 'No Domínio, ' + quem + ' com mais de ' + p.horas + ' horas por semana, o limite desde ' + dia(p.desde, true) + '.';
}
export const notaDaProva = p => 'Antes de calcular a folha, acerte lá, na mesma data, a jornada nova, as ' + p.horasMes + ' horas no mês' + (p.porHora ? ' e o valor da hora de quem recebe por hora' : '')
  + '. Até a escala mudar, o que passa das ' + p.horas + ' horas na semana é hora extra.' + (p.lido ? ' Pela leitura de ' + dia(p.lido) + ': o que for acertado some daqui no dia seguinte.' : '');
export const tituloDaProva = p => textoDaProva(p) + ' Acerte antes de calcular a folha.';
/** O caminho: a ficha da empresa na Escala 6x1, com o que acertar e o passo a passo do Domínio. */
export const linksDaProva = clienteId => [{ href: 'dp-jornada.html?empresa=' + encodeURIComponent(clienteId), texto: 'Abrir na Escala 6x1\u00a0→' }];
/** O que o grupo da folha diz em cima: em quantas das abertas alguém ainda está acima das horas. */
export function resumoDoGrupo(provas) {
  const ps = (provas || []).filter(Boolean);
  return ps.length ? [ps.length + ' com jornada acima de ' + ps[0].horas + ' h'] : [];
}

// ---------- a leitura ----------
let lido = null;   // { em, dia, ids: Set, provas: Promise<Map(cliente_id → prova)> }
/** Esquece o que foi lido (os testes). */
export const esquecer = () => { lido = null; };
async function lerProvas(supabase, ids, hoje) {
  const { regraDeHoje, acertosDaEmpresa } = await import('./jornada-virada.js');
  const regra = regraDeHoje(hoje), mapa = new Map();
  if (!regra) return mapa;
  const { data, error } = await supabase.from('dominio_jornadas').select(COLS_JORNADA).in('cliente_id', ids);
  if (error) throw error;
  const porCliente = new Map();
  (data || []).forEach(g => { if (g.cliente_id) porCliente.set(g.cliente_id, [...(porCliente.get(g.cliente_id) || []), g]); });
  porCliente.forEach((grupos, id) => {
    const p = provaDosAcertos(acertosDaEmpresa(grupos, regra), regra, grupos.map(g => g.dados_ate).filter(Boolean).sort().pop() || null);
    if (p) mapa.set(id, p);
  });
  return mapa;
}

/** Map(id da tarefa → prova), só das que têm alguém acima. Qualquer erro = Map vazio: a tela fica como era, sem a etiqueta. */
export async function carregarProvasJornada(supabase, tarefas, { hoje, agora = Date.now() } = {}) {
  try {
    const alvo = tarefasDaFolha(tarefas), ids = [...new Set(alvo.map(t => t.cliente_id))];
    if (!ids.length || !hoje) return new Map();
    if (!lido || lido.dia !== hoje || agora - lido.em >= VALE_POR || !ids.every(id => lido.ids.has(id))) {
      const novo = lido = { em: agora, dia: hoje, ids: new Set(ids), provas: lerProvas(supabase, ids, hoje) };
      novo.provas.catch(() => { if (lido === novo) lido = null; });
    }
    const provas = await lido.provas;
    return new Map(alvo.filter(t => provas.has(t.cliente_id)).map(t => [String(t.id), provas.get(t.cliente_id)]));
  } catch (e) {
    return new Map();
  }
}
