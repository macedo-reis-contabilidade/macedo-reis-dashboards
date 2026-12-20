// ============================================================
// MACEDO & REIS — A sequência de dias zerados (20/12/2026, nas melhorias que o Samuel pediu: "transformar as tarefas
// quase que em um game seria interessante"; a primeira peça é a sequência, que a Agenda e o Painel central mostram)
// Quantos dias seguidos a pessoa zerou o dia:
//   · o dia com tarefa dela, com todas concluídas até o fim do dia (o dia em Brasília), soma 1;
//   · o dia que ficou com tarefa aberta, ou com uma concluída só depois, quebra a sequência;
//   · o dia sem tarefa dela (o fim de semana, o feriado, o dia livre) não soma nem quebra;
//   · hoje soma quando está zerado (as tarefas e as rotinas, a conta do anel); enquanto não está, hoje não quebra nada.
// Os dias que passaram vão só pelas tarefas (a rotina guarda só a última vez que foi feita), como os dias zerados da
// semana na Agenda; a tarefa passada pra outro dia conta no dia novo. "Ambos" é dos dois sócios (a regra da Agenda).
// O recorde é o maior da janela lida (DIAS_LIDOS), por isso a tela diz "recorde recente".
// Só leitura e conta: nada é gravado. Regras puras em cima (tests/sequencia.test.mjs), a leitura embaixo.
// ============================================================
import { daPessoa } from './painel-dia.js';

export const DIAS_LIDOS = 120;   // quatro meses: o recorde é o dessa janela
export const NO_PAINEL = 2;      // o Painel central mostra a sequência a partir de 2 dias

const semAcento = s => String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const ddmm = iso => String(iso || '').slice(5, 10).split('-').reverse().join('/');

// o dia em Brasília de uma hora gravada (o banco grava em UTC; Brasília é UTC−3 o ano todo, sem horário de verão desde 2019)
export function diaEmBrasilia(iso) {
  const t = Date.parse(iso);
  if (!iso || !Number.isFinite(t)) return null;
  return new Date(t - 3 * 3600 * 1000).toISOString().slice(0, 10);
}
// 'AAAA-MM-DD' mais n dias, sem depender do fuso de quem roda
export function somarDias(dia, n) {
  const t = Date.parse(String(dia) + 'T12:00:00Z');
  if (!Number.isFinite(t)) return null;
  return new Date(t + n * 86400000).toISOString().slice(0, 10);
}

// os dias com tarefa da pessoa antes de `ate` (hoje), do mais antigo ao mais novo: [{ dia, total, zerado }]
export function diasComTarefa(tarefas, { pessoa, ate } = {}) {
  const por = new Map();
  for (const t of tarefas || []) {
    const dia = t && /^\d{4}-\d{2}-\d{2}/.test(String(t.prazo || '')) ? String(t.prazo).slice(0, 10) : null;
    if (!dia || (ate && dia >= ate) || !daPessoa(t, pessoa)) continue;
    let x = por.get(dia);
    if (!x) por.set(dia, (x = { dia, total: 0, zerado: true }));
    x.total += 1;
    const feita = t.status === 'concluida' && (() => { const c = diaEmBrasilia(t.concluida_em); return !!c && c <= dia; })();
    if (!feita) x.zerado = false;
  }
  return [...por.values()].sort((a, b) => (a.dia < b.dia ? -1 : a.dia > b.dia ? 1 : 0));
}

// a sequência: { dias, desde, recorde, hojeConta, hojeFalta }
//   hojeTotal = quantas tarefas e rotinas a pessoa tem hoje; hojeZerado = todas feitas (a conta do anel)
export function sequenciaDeDias({ tarefas = [], pessoa, hoje, hojeTotal = 0, hojeZerado = false } = {}) {
  let corrida = 0, inicio = null, recorde = 0;
  for (const x of diasComTarefa(tarefas, { pessoa, ate: hoje })) {
    if (x.zerado) { if (!corrida) inicio = x.dia; corrida += 1; if (corrida > recorde) recorde = corrida; }
    else { corrida = 0; inicio = null; }
  }
  const hojeConta = !!hojeZerado && hojeTotal > 0;
  const dias = corrida + (hojeConta ? 1 : 0);
  return { dias, desde: dias ? inicio || hoje : null, recorde: Math.max(recorde, dias), hojeConta, hojeFalta: hojeTotal > 0 && !hojeConta };
}

// o que a Agenda escreve: { n, titulo, detalhe, rotulo, on } — eu = a sequência é de quem está na tela
export function textoDaSequencia(s, { eu = true } = {}) {
  if (!s) return null;
  const { dias, recorde, hojeConta, hojeFalta } = s;
  const rec = recorde >= 2 && recorde > dias ? (eu ? 'Seu recorde recente: ' : 'Recorde recente: ') + recorde + ' dias.' : '';
  if (dias >= 1) {
    const titulo = dias === 1 ? 'dia zerado' : 'dias zerados seguidos';
    const det = hojeConta
      ? (dias >= 3 && dias === recorde ? (eu ? 'Hoje entrou na conta: é o seu recorde recente!' : 'Hoje entrou na conta: é o recorde recente!') : 'Hoje entrou na conta.')
      : hojeFalta ? (eu ? 'Zere hoje e são ' + (dias + 1) + '.' : 'Zerando hoje, são ' + (dias + 1) + '.') : '';
    const detalhe = [det, rec].filter(Boolean).join(' ');
    const rotulo = dias + ' ' + titulo + (s.desde ? ', desde ' + ddmm(s.desde) : '') + '.' + (detalhe ? ' ' + detalhe : '');
    return { n: dias, titulo, detalhe, rotulo, on: true };
  }
  const titulo = eu ? 'Comece uma sequência' : 'Sem sequência agora';
  const det = eu ? (hojeFalta ? 'Zere o dia de hoje e ela começa.' : 'Ela começa no próximo dia que você zerar.') : '';
  const detalhe = [det, rec].filter(Boolean).join(' ');
  return { n: 0, titulo, detalhe, rotulo: titulo + '.' + (detalhe ? ' ' + detalhe : ''), on: false };
}

// o número do Painel central: a partir de NO_PAINEL dias, com o porquê no title; menos que isso, nada
export function chipDaSequencia(s) {
  if (!s || s.dias < NO_PAINEL) return null;
  const partes = ['Desde ' + ddmm(s.desde) + '.'];
  if (s.hojeConta) partes.push('Hoje já entrou na conta.');
  else if (s.hojeFalta) partes.push('Zere hoje e são ' + (s.dias + 1) + '.');
  if (s.recorde > s.dias) partes.push('Seu recorde recente: ' + s.recorde + ' dias.');
  return { n: s.dias, um: 'dia zerado seguido', varios: 'dias zerados seguidos', title: partes.join(' ') };
}

// ---------- a leitura ----------
// As tarefas da pessoa com prazo nos últimos DIAS_LIDOS dias e hoje (hoje pra quando a tela não tem o dia de hoje em
// mãos), lidas inteiras (de mil em mil, a regra 2g), só as colunas da conta. O nome vai no filtro como no Painel (a letra
// acentuada vira "_": Vit_ria pega Vitória e Vitoria; os sócios levam o "Ambos") e a conta confere de novo. A leitura que
// falha devolve null: a tela não mostra a sequência (nunca "0 dias"). Com `desde` ('AAAA-MM-DD', até hoje), lê só a
// partir dele (a semana fechada, semana-fechada.js: os dias zerados de uma semana)
export async function lerSequencia(supabase, { pessoa, hoje, desde: de } = {}) {
  if (!pessoa || !hoje) return null;
  const desde = de && /^\d{4}-\d{2}-\d{2}$/.test(String(de)) && de <= hoje ? de : somarDias(hoje, -DIAS_LIDOS);
  if (!desde) return null;
  const padrao = String(pessoa).replace(/[^\x00-\x7F]/g, '_');
  const socio = ['samuel', 'diego'].includes(semAcento(pessoa));
  const montar = () => {
    const q = supabase.from('tarefas').select('id, prazo, status, concluida_em, responsavel').gte('prazo', desde).lte('prazo', hoje);
    return (socio ? q.or('responsavel.ilike.' + padrao + ',responsavel.ilike.ambos') : q.ilike('responsavel', padrao)).order('prazo').order('id');
  };
  try {
    const r = typeof supabase.todasLinhas === 'function' ? await supabase.todasLinhas(montar) : await montar();
    if (!r || r.error) return null;
    return (r.data || []).filter(t => t && daPessoa(t, pessoa));
  } catch (e) { return null; }
}
