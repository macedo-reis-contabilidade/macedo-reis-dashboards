// ============================================================
// MACEDO & REIS — O calendário do mês e o que vem pela frente, no painel da Agenda (29/12/2026)
// O Samuel, com o painel cheio de contagens (quantas feitas, os dias zerados seguidos, a semana contra a passada, quantas
// vencem): "esse estilo de comunicação é muito mais poluição do que informação, pode tirar tudo e preencher com coisa
// melhor esse menu lateral". No lugar dos números entrou o que serve pra trabalhar: o mês, pra ir a qualquer dia num clique
// (ou soltar nele uma tarefa), e as próximas tarefas pelo nome e pelo dia.
// Aqui só as contas, sem tela e sem banco (quem desenha é a agenda.html). Testes: tests/agenda-calendario.test.mjs.
// ============================================================

const dois = n => String(n).padStart(2, '0');
export const paraIso = d => d.getFullYear() + '-' + dois(d.getMonth() + 1) + '-' + dois(d.getDate());
export const deIso = s => { const [a, m, d] = String(s).slice(0, 10).split('-').map(Number); return new Date(a, m - 1, d); };
export const mesDe = s => String(s).slice(0, 7);
export const somarDias = (s, n) => { const d = deIso(s); d.setDate(d.getDate() + n); return paraIso(d); };
export const somarMeses = (mes, n) => { const [a, m] = String(mes).split('-').map(Number), d = new Date(a, m - 1 + n, 1); return d.getFullYear() + '-' + dois(d.getMonth() + 1); };
const daSemana = s => (deIso(s).getDay() + 6) % 7;   // 0 = segunda

// Os dias do calendário, de segunda a domingo. São sempre seis semanas: a altura não muda de um mês pro outro, e no fim do
// mês a semana que vem já está à vista
export const SEMANAS = 6;
export function diasDoCalendario(mes) {
  const ini = somarDias(mes + '-01', -daSemana(mes + '-01'));
  return Array.from({ length: SEMANAS * 7 }, (_, i) => {
    const iso = somarDias(ini, i);
    return { iso, dia: Number(iso.slice(8)), fora: mesDe(iso) !== mes, fds: i % 7 > 4 };
  });
}

// quantas tarefas cada dia tem: { 'AAAA-MM-DD': n }
export function porDia(tarefas) {
  const m = {};
  (tarefas || []).forEach(t => { const d = String((t && t.prazo) || '').slice(0, 10); if (d) m[d] = (m[d] || 0) + 1; });
  return m;
}

// pra onde o teclado leva dentro do calendário (as setas, o começo e o fim da semana, o mês antes e o depois); null = a
// tecla não é daqui
export function andarNoCalendario(iso, tecla) {
  const passos = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7, Home: -daSemana(iso), End: 6 - daSemana(iso) };
  if (tecla in passos) return somarDias(iso, passos[tecla]);
  if (tecla !== 'PageUp' && tecla !== 'PageDown') return null;
  const mes = somarMeses(mesDe(iso), tecla === 'PageUp' ? -1 : 1), ultimo = new Date(Number(mes.slice(0, 4)), Number(mes.slice(5)), 0).getDate();
  return mes + '-' + dois(Math.min(Number(iso.slice(8)), ultimo));   // 31 de janeiro vira 28 de fevereiro
}

// O que vem pela frente: os dias que têm alguma coisa, do mais perto pro mais longe. dias = [{ dia, itens }], já em ordem.
// Cada dia mostra até POR_DIA linhas (a quinta sozinha também: o "mais 1" ocuparia o lugar dela), e um dia novo só começa
// enquanto a lista não chegou em LINHAS
export const POR_DIA = 4, LINHAS = 9;
export function oQueVem(dias, { porDia: max = POR_DIA, linhas = LINHAS } = {}) {
  const saida = [];
  let n = 0;
  for (const d of dias || []) {
    if (!d || !d.itens || !d.itens.length) continue;
    if (n >= linhas) break;
    const cabem = d.itens.length <= max + 1 ? d.itens.length : max;
    saida.push({ dia: d.dia, itens: d.itens.slice(0, cabem), mais: d.itens.length - cabem });
    n += cabem;
  }
  return saida;
}

// o primeiro dia que "o que vem pela frente" olha: o seguinte ao dia aberto; com um dia que já passou aberto, hoje
export const comecoDoQueVem = (aberto, hoje) => (aberto < hoje ? hoje : somarDias(aberto, 1));

// "Amanhã · 30/12", "Quinta-feira · 31/12": o nome e a data, separados
const NOMES = ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado'];
export function nomeDoDiaQueVem(iso, hoje) {
  const nome = iso === hoje ? 'Hoje' : iso === somarDias(hoje, 1) ? 'Amanhã' : NOMES[deIso(iso).getDay()];
  return { nome, data: iso.slice(8) + '/' + iso.slice(5, 7) };
}
