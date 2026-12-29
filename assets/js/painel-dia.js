// ============================================================
// MACEDO & REIS — O dia de quem entrou, pra abertura do Painel central (13/11/2026, pedido do Samuel: o Painel era só um
// menu; agora abre com "Bom dia, <nome>" e os caminhos do dia)
// As contas são as da Agenda (agenda.html) com o filtro na pessoa que entrou:
//   · pra hoje = as tarefas abertas com prazo hoje e as rotinas do dia que faltam (a regra de assets/js/rotinas-dia.js), só as
//     da pessoa; "Ambos" conta pros dois sócios;
//   · atrasadas = as abertas da pessoa com prazo antes de hoje, de todos os setores (as mesmas da revisão do assistente).
// O anel do dia, a frase ("faltam 5 tarefas pra fechar o dia") e a semana contra a passada saíram em 29/12/2026 (o Samuel: "é
// muito mais poluição do que informação").
// Aqui só leitura e conta: nada é gravado. Regras puras em cima (testadas no node, tests/painel-dia.test.mjs), a leitura
// do banco embaixo. A data por extenso do jeito da casa (comMaiusculas) também é a da Agenda.
// ============================================================
import { rotinaDeHoje, rotinaFeita, ymd } from './rotinas-dia.js';

const semAcento = s => String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

// "sexta-feira, 13 de novembro" → "Sexta-feira, 13 de Novembro" (o text-transform:capitalize dava "13 De Novembro")
export const comMaiusculas = s => String(s == null ? '' : s).replace(/(^|\s)(\p{Ll})(\p{L}*)/gu, (m, a, b, c) => (/^(de|do|da|a|e)$/.test(b + c) ? m : a + b.toUpperCase() + c));
export const dataPorExtenso = d => comMaiusculas(d.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }));
export const saudacaoDaHora = h => (h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite');

// a tarefa (ou a rotina) é da pessoa? "Ambos" é dos dois sócios — a regra da Agenda
export function daPessoa(item, pessoa) {
  const r = semAcento(item && item.responsavel), f = semAcento(pessoa);
  return !!f && (r === f || (r === 'ambos' && (f === 'samuel' || f === 'diego')));
}

// o que o dia ainda tem: { faltam, atrasadas }
export function contarDia({ tarefasHoje = [], atrasadas = [], rotinas = [], pessoa, dia = new Date() } = {}) {
  const hoje = ymd(dia), minha = t => !!t && daPessoa(t, pessoa);
  const tarefas = tarefasHoje.filter(t => minha(t) && t.prazo === hoje && t.status !== 'concluida').length;
  const rot = rotinas.filter(r => minha(r) && rotinaDeHoje(r, dia) && !rotinaFeita(r, dia)).length;
  return { faltam: tarefas + rot, atrasadas: atrasadas.filter(t => minha(t) && t.prazo && t.prazo < hoje && t.status !== 'concluida').length };
}

// ---------- a leitura ----------
// As tarefas de hoje vêm de todo mundo (são poucas) e a conta separa as da pessoa; as atrasadas vêm já filtradas pelo
// nome (podem ser muitas no escritório) — a letra acentuada vira "_" no filtro, como no assistente (Vit_ria pega
// Vitória e Vitoria) —, e a conta confere de novo. Erro em qualquer leitura devolve null: a abertura fica sem números.
export async function lerDia(supabase, { pessoa, socio = false, dia = new Date() } = {}) {
  if (!pessoa) return null;
  const hoje = ymd(dia), padrao = String(pessoa).replace(/[^\x00-\x7F]/g, '_');
  const daP = q => (socio ? q.or('responsavel.ilike.' + padrao + ',responsavel.ilike.ambos') : q.ilike('responsavel', padrao));
  try {
    const [t, a, r] = await Promise.all([
      supabase.from('tarefas').select('id, responsavel, status, prazo').eq('prazo', hoje).limit(3000),
      daP(supabase.from('tarefas').select('id, responsavel, status, prazo').lt('prazo', hoje).neq('status', 'concluida')).order('prazo', { ascending: true }).limit(3000),
      supabase.from('rotinas').select('id, responsavel, periodicidade, dia_semana, dia_mes, dia_anual, dia_util, ultima_execucao, adiada_para').eq('ativo', true).limit(3000)
    ]);
    if (t.error || a.error || r.error) return null;
    return contarDia({ tarefasHoje: t.data || [], atrasadas: a.data || [], rotinas: r.data || [], pessoa, dia });
  } catch (e) { return null; }
}
