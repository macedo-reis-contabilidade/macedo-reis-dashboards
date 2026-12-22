// =====================================================================
// MACEDO & REIS — A empresa da tarefa de transição (22/12/2026)
// A tarefa do kit da transição fica sem a empresa quando ela ainda não estava ligada, ou quando são duas (e, até
// 22/12/2026, também na criada pela Nova transição com uma só), e fora da sala de guerra aparecia só com o título:
// "Distrato de prestação de serviços", de quem? Em 22/12/2026, 73 das tarefas abertas estavam assim. A Agenda, as Tarefas
// de cada setor (tarefas-engine.js) e a busca geral leem as transições, uma leitura pequena junto com as tarefas, e
// mostram a empresa da transição, quando ela é uma só, ou o nome da transição; e os atalhos da tarefa (atalhos-tarefa.js)
// já abrem nela. Só mostra: a tarefa segue sem a empresa até alguém ligar, na janela dela ou no Editar da transição.
// As regras são puras (testes: tests/empresa-da-tarefa.test.mjs)
// =====================================================================
import { semRejeitar } from './leitura-falha.js';

const MAIS_NOVAS = 300;   // nascem umas duas transições por mês: dá e sobra

// a transição como a tela usa: { id, titulo, tipo, empresas: [{ id, nome }] }
export function transicaoDaLinha(l){
  return {
    id: l.id, titulo: String(l.titulo || '').trim(), tipo: l.tipo || null,
    empresas: (l.transicao_empresas || []).filter(e => e?.cliente_id).map(e => ({ id: e.cliente_id, nome: String(e.clientes?.nome_principal || '').trim() })),
  };
}

// as transições pelo id; a leitura que falha devolve null (a tela segue com o que tinha, sem nada a mais)
export async function carregarTransicoes(supabase){
  const { data, error } = await semRejeitar(supabase.from('transicoes')
    .select('id, titulo, tipo, transicao_empresas(cliente_id, clientes(nome_principal))')
    .order('criado_em', { ascending: false }).limit(MAIS_NOVAS));
  return error ? null : new Map((data || []).map(l => [String(l.id), transicaoDaLinha(l)]));
}

const transicaoDe = (t, transicoes) => (t?.transicao_id && transicoes?.get(String(t.transicao_id))) || null;

// a empresa da transição quando ela é uma só (com duas, não dá pra dizer de qual é a tarefa)
export function empresaDaTransicao(tr){
  const es = tr?.empresas || [];
  return es.length === 1 && es[0].nome ? es[0] : null;
}

// a empresa que a tela mostra na tarefa: { nome, id, de }. "de" diz de onde veio: a da tarefa ('tarefa'), a única da
// transição ('transicao') ou, sem ela, o nome da transição ('titulo', sem o id); null na tarefa sem empresa e sem transição
export function empresaNaTela(t, transicoes){
  const dela = String(t?.clientes?.nome_principal || '').trim();
  if (dela) return { nome: dela, id: t.cliente_id || null, de: 'tarefa' };
  const tr = t?.cliente_id ? null : transicaoDe(t, transicoes);
  const e = empresaDaTransicao(tr);
  if (e) return { nome: e.nome, id: e.id, de: 'transicao' };
  return tr?.titulo ? { nome: tr.titulo, id: null, de: 'titulo' } : null;
}
export const nomeNaTela = (t, transicoes) => empresaNaTela(t, transicoes)?.nome || '';

// a tarefa como os atalhos a leem: com o tipo da transição (só a da entrada tem a janela do pedido dos documentos) e, sem
// empresa, com a única da transição. É uma cópia: a tarefa da tela não muda, e nada disso é gravado
export function comATransicao(t, transicoes){
  const tr = transicaoDe(t, transicoes);
  if (!tr) return t;
  const e = t.cliente_id ? null : empresaDaTransicao(tr);
  return { ...t, transicao_tipo: tr.tipo, ...(e ? { cliente_id: e.id, clientes: { nome_principal: e.nome } } : {}) };
}

// as transições de que a busca fala: a que tem uma das empresas achadas, ou o texto no nome
const semAcento = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
export function transicoesDaBusca(transicoes, { termo = '', empresas = [] } = {}){
  const q = semAcento(termo), ids = new Set(empresas.map(String));
  return [...(transicoes?.values() || [])].filter(tr => tr.empresas.some(e => ids.has(String(e.id))) || (q.length >= 3 && semAcento(tr.titulo).includes(q))).map(tr => tr.id);
}
