// ============================================================
// MACEDO & REIS — Rotinas do dia: quando uma rotina cai num dia e quando ela está feita (a regra da agenda)
// Uma regra só pra agenda (agenda.html), pro Painel (painel-dia.js), pras rotinas dos setores (tarefas-engine.js) e pro
// assistente do escritório (função assistente, ferramenta "agenda").
//   · Escritório é de segunda a sexta, fora os feriados (os da casa, rescisao-datas.js): nesses dias, rotina nenhuma.
//   · A rotina não some do período dela (23/12/2026: em janeiro de 2027, quatro das mensais caíam em fim de semana ou em
//     01/01 e não apareciam em dia nenhum). Caindo em dia sem expediente, a marcada com "dia útil" vem no próximo dia útil e
//     as outras, no dia útil antes — sem sair do mês (ou do ano), que é por ele que ela conta como feita: saindo, vai pro
//     outro lado. A semanal vem no próximo dia útil da semana, senão no de antes.
//   · "Adiada pra" manda: antes da data a rotina some, na data ela aparece (não sendo dia útil, no próximo), depois volta
//     ao ciclo dela.
//   · A que passou do dia dela sem ninguém marcar segue na lista de hoje, com o dia em que devia ter sido feita, até ser
//     feita ou adiada, ou até a próxima ficar mais perto do que ela (rotinaDeHoje, rotinaParouEm). A que nunca foi feita
//     ainda não começou: não fica pra trás.
//   · Feita: pelo período do dia (o dia, a semana, o mês ou o ano). A feita antes do dia dela no período vale pro vencimento
//     mais perto: a do dia 30, adiada e feita no dia 4, é a do mês que passou, e a deste mês segue por fazer.
// Datas: Date local à meia-noite (new Date(ano, mes, dia)).
// Testes: tests/rotinas-dia.test.mjs.
// ============================================================
import { diaUtil, feriado } from './rescisao-datas.js';

const diaSemanaISO = d => { const x = d.getDay(); return x === 0 ? 7 : x; };
const diasNoMes = (ano, mes0) => new Date(ano, mes0 + 1, 0).getDate();
const maisDias = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const segundaDaSemana = d => maisDias(d, 1 - diaSemanaISO(d));
export const ymd = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const deYmd = s => { const [a, m, d] = String(s).slice(0, 10).split('-').map(Number); return new Date(a, m - 1, d); };
const diasEntre = (a, b) => Math.round((b - a) / 864e5);   // o arredondar cobre a hora a mais ou a menos do horário de verão
const periodoDe = r => r.periodicidade || 'diaria';
const temExpediente = d => diaUtil(ymd(d));

// os dois dias são do mesmo período da rotina? (a semana, de segunda a domingo; o mês; o ano; senão, o dia)
function mesmoPeriodo(p, a, b) {
  if (p === 'semanal') return ymd(segundaDaSemana(a)) === ymd(segundaDaSemana(b));
  if (p === 'mensal') return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth();
  if (p === 'anual') return a.getFullYear() === b.getFullYear();
  return ymd(a) === ymd(b);
}
// um dia do período de antes
const periodoAntes = (p, d) => (p === 'semanal' ? maisDias(d, -7) : p === 'mensal' ? new Date(d.getFullYear(), d.getMonth() - 1, 1) : p === 'anual' ? new Date(d.getFullYear() - 1, 0, 1) : maisDias(d, -1));

// o dia com expediente mais perto da base, pro lado do passo (1 = depois, -1 = antes); saindo do período, pro outro lado
function comExpediente(base, passo, p) {
  if (temExpediente(base)) return base;
  for (const lado of [passo, -passo]) {
    let x = maisDias(base, lado);
    while (mesmoPeriodo(p, x, base) && !temExpediente(x)) x = maisDias(x, lado);
    if (mesmoPeriodo(p, x, base)) return x;
  }
  return base;
}

// o dia em que a rotina cai no período do dia d (a semana, o mês ou o ano dele; a diária, o próprio dia)
export function diaDaRotina(r, d) {
  const p = periodoDe(r), ano = d.getFullYear(), mes = d.getMonth();
  if (p === 'diaria') return maisDias(d, 0);
  if (p === 'semanal') {
    const dow = r.dia_semana === 0 ? 7 : (r.dia_semana || 1);   // o domingo pode vir como 0 ou como 7
    return comExpediente(maisDias(segundaDaSemana(d), dow - 1), 1, p);
  }
  if (p === 'mensal') return comExpediente(new Date(ano, mes, Math.min(r.dia_mes || 1, diasNoMes(ano, mes))), r.dia_util ? 1 : -1, p);
  if (p === 'anual') {
    const a = String(r.dia_anual || '01-01').split('-').map(Number), mm = (a[0] || 1) - 1;
    return comExpediente(new Date(ano, mm, Math.min(a[1] || 1, diasNoMes(ano, mm))), r.dia_util ? 1 : -1, p);
  }
  return null;
}

// o ciclo: a rotina vence neste dia? (sem olhar o dia sem expediente da diária nem o adiamento)
export function caiNoDia(r, d) {
  const x = diaDaRotina(r, d);
  return !!x && ymd(x) === ymd(d);
}

// a data do "adiada pra", no próximo dia com expediente
export function diaDoAdiamento(iso) {
  let x = deYmd(iso);
  while (!temExpediente(x)) x = maisDias(x, 1);
  return x;
}
export const adiadaPraEste = (r, d) => !!r.adiada_para && ymd(diaDoAdiamento(r.adiada_para)) === ymd(d);
// na janela de adiar: a data escolhida sem expediente diz em que dia a rotina aparece ('' = é dia útil, ou não é data)
const NOME_DO_DIA = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
export function avisoDoAdiamento(iso) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(iso || '')) || Number.isNaN(deYmd(iso).getTime()) || diaUtil(iso)) return '';
  const nome = feriado(iso), x = diaDoAdiamento(iso), s = ymd(x);
  return (nome ? 'É feriado (' + nome + ')' : 'É ' + NOME_DO_DIA[deYmd(iso).getDay()]) + ': a rotina aparece na ' + NOME_DO_DIA[x.getDay()] + ', ' + s.slice(8) + '/' + s.slice(5, 7) + '.';
}

// a rotina aparece neste dia? (a regra da agenda: sem expediente não tem; "adiada pra" manda)
export function rotinaDoDia(r, d) {
  if (!temExpediente(d)) return false;
  if (r.adiada_para) {
    const s = ymd(d), alvo = ymd(diaDoAdiamento(r.adiada_para));
    if (s < alvo) return false;
    if (s === alvo) return true;
  }
  return caiNoDia(r, d);
}

// o período que uma execução fecha: o dela; feita antes do dia da rotina, o do vencimento mais perto
function periodoDaExecucao(r, u, p) {
  const dele = diaDaRotina(r, u);
  if (!dele || u >= dele) return u;
  const antes = diaDaRotina(r, periodoAntes(p, u));
  return diasEntre(antes, u) < diasEntre(u, dele) ? antes : u;
}

// feita no período que contém o dia: no dia (diária), na semana (semanal), no mês (mensal) ou no ano (anual)
export function rotinaFeita(r, d) {
  if (!r.ultima_execucao) return false;
  const u = deYmd(r.ultima_execucao), p = periodoDe(r);
  if (ymd(u) === ymd(d)) return true;
  return p !== 'diaria' && mesmoPeriodo(p, periodoDaExecucao(r, u, p), d);
}

// a que passou do dia dela sem ninguém marcar: o dia (Date) em que devia ter sido feita, ou null
export function rotinaParouEm(r, agora) {
  const hoje = maisDias(agora, 0), p = periodoDe(r), s = ymd(hoje);   // sem a hora: a conta é em dias
  if (p === 'diaria' || !r.ultima_execucao || rotinaFeita(r, hoje)) return null;
  const adiada = r.adiada_para ? diaDoAdiamento(r.adiada_para) : null;
  if (adiada && ymd(adiada) >= s) return null;                                     // é de hoje, ou foi pra frente
  const deste = diaDaRotina(r, hoje);
  if (!deste) return null;
  let devia = deste;
  if (ymd(deste) >= s) {                                                            // a deste período ainda vem: a de antes
    devia = diaDaRotina(r, periodoAntes(p, hoje));
    if (diasEntre(devia, hoje) >= diasEntre(hoje, deste) || rotinaFeita(r, devia)) return null;
  }
  return adiada && adiada > devia ? adiada : devia;
}

// a rotina está na lista de hoje? a do dia, a que passou do dia dela sem ninguém marcar e a que foi feita hoje
export function rotinaDeHoje(r, hoje) {
  if (!temExpediente(hoje)) return false;
  return rotinaDoDia(r, hoje) || String(r.ultima_execucao || '').slice(0, 10) === ymd(hoje) || !!rotinaParouEm(r, hoje);
}
