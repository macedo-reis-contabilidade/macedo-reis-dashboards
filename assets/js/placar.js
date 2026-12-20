// =====================================================================
// MACEDO & REIS — O placar da semana (20/12/2026)
// Das melhorias que o Samuel pediu: "transformar as tarefas quase que em um game seria interessante" (18/12) e
// "melhorias, nem q fossem visuais" (20/12). A segunda peça do "jogo", depois da sequência de dias zerados:
//   - quantas tarefas quem entrou concluiu nesta semana (de segunda, em Brasília, até agora) e na semana passada, pelo
//     `concluida_por` (o e-mail de quem concluiu): o que a pessoa fez, de qualquer setor e de qualquer responsável;
//   - é pessoal: a Agenda mostra o de quem entrou, embaixo da sequência, na semana de hoje (com o filtro em outra pessoa,
//     nenhum), e sobe na hora a cada tarefa concluída ali, com a comemoração quando passa a semana passada; o Painel
//     central, o de quem entrou, embaixo do anel do dia;
//   - a leitura é a contagem do banco (sem trazer as linhas); a que falha devolve null e a tela fica sem o placar
//     (nunca "0 concluídas").
// =====================================================================

import { somarDias } from './sequencia.js';

export const PASSOU_A_PARTIR_DE = 5;   // passar a semana passada só comemora quando ela teve pelo menos isso

const plural = (n, um, varios) => n + ' ' + (n === 1 ? um : varios);

// a segunda-feira da semana de um dia 'AAAA-MM-DD'
export function segundaDaSemana(dia) {
  const t = Date.parse(String(dia) + 'T12:00:00Z');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(dia)) || !Number.isFinite(t)) return null;
  const dow = new Date(t).getUTCDay();   // 0 = domingo
  return somarDias(dia, -((dow + 6) % 7));
}

// o começo de um dia de Brasília, pro filtro do banco (o timestamptz compara o instante, não o texto)
export const inicioDoDia = dia => dia + 'T00:00:00-03:00';

// as duas contagens, nesta semana e na passada; a leitura que falha, null
export async function lerPlacar(supabase, { email, hoje } = {}) {
  const seg = segundaDaSemana(hoje);
  if (!email || !seg) return null;
  const antes = somarDias(seg, -7);
  const conta = (de, ate) => {
    let q = supabase.from('tarefas').select('id', { count: 'exact', head: true })
      .eq('status', 'concluida').eq('concluida_por', String(email).trim().toLowerCase()).gte('concluida_em', inicioDoDia(de));
    if (ate) q = q.lt('concluida_em', inicioDoDia(ate));
    return q;
  };
  try {
    const [a, b] = await Promise.all([conta(seg), conta(antes, seg)]);
    if (!a || !b || a.error || b.error || typeof a.count !== 'number' || typeof b.count !== 'number') return null;
    return { semana: a.count, passada: b.count, desde: seg };
  } catch (e) { return null; }
}

// o placar com o que se concluiu (ou desfez) na tela depois da leitura
export function comDelta(p, delta = 0) {
  if (!p || typeof p.semana !== 'number') return null;
  return { ...p, semana: Math.max(0, p.semana + (Number(delta) || 0)) };
}

// o bloco do placar no Seu dia da Agenda (embaixo da sequência): o número da semana e, embaixo, a semana passada — quanto
// falta pra passar ela, quando está perto, ou que já passou. Devolve { on, n, titulo, detalhe, passou, rotulo }
export const PERTO = 3;   // "faltam N pra passar" só a partir daqui (no começo da semana, o número da passada assusta)
export function textoDoPlacar(p) {
  if (!p || typeof p.semana !== 'number') return null;
  const n = Math.max(0, p.semana), passada = Math.max(0, p.passada || 0);
  const as = passada === 1 ? 'a 1' : 'as ' + passada;
  const passou = passada > 0 && n > passada, falta = passada - n + 1;
  const detalhe = !passada ? ''
    : passou ? 'Mais que ' + as + ' da semana passada.'
    : passada >= PASSOU_A_PARTIR_DE && n > 0 && falta <= PERTO ? (falta === 1 ? 'Falta 1' : 'Faltam ' + falta) + ' pra passar ' + as + ' da semana passada.'
    : passada === 1 ? 'Na semana passada foi 1.' : 'Na semana passada foram ' + passada + '.';
  const titulo = n ? (n === 1 ? 'concluída nesta semana' : 'concluídas nesta semana') : 'Nenhuma concluída nesta semana ainda.';
  return { on: n > 0, n, titulo, detalhe, passou, rotulo: (n ? n + ' ' + titulo + '.' : titulo) + (detalhe ? ' ' + detalhe : '') };
}

// a linha do Painel central, embaixo do anel do dia: a semana (com a passada ao lado); sem nada nela, a passada; sem nada, nada
export function linhaDoPainel(p) {
  if (!p || typeof p.semana !== 'number') return null;
  const passada = Math.max(0, p.passada || 0);
  if (p.semana > 0) return plural(p.semana, 'concluída', 'concluídas') + ' nesta semana' + (passada ? ' · ' + passada + ' na passada' : '');
  if (passada) return 'Semana passada: ' + plural(passada, 'concluída', 'concluídas');
  return null;
}

// passar a semana passada agora, por um clique na tela: a comemoração (uma vez por semana, neste navegador)
export const chaveDoPassou = email => 'mr_placar_passou:' + String(email || '').trim().toLowerCase();
export function passouAgora(antes, depois) {
  if (!antes || !depois || antes.desde !== depois.desde) return false;
  const passada = depois.passada || 0;
  return passada >= PASSOU_A_PARTIR_DE && antes.semana <= passada && depois.semana > passada;
}
export const fraseDoPassou = p => 'Nesta semana já são ' + p.semana + ' concluídas, mais que as ' + p.passada + ' da passada.';
