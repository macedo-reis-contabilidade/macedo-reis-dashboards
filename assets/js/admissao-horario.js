// ============================================================
// MACEDO & REIS — As horas da semana pelo horário que a empresa escreveu na admissão (23/12/2026)
//
// Desde 16/12/2026 o limite é de 42 horas por semana, com duas folgas (EC 141/2026; assets/js/jornada-6x1.js), e a admissão chega
// com o horário em texto livre: "7:30 12:00 13:30 18:00" de segunda a sexta dá 45 horas, e ninguém faz essa conta de cabeça na hora de
// registrar. A ficha da admissão faz: diz quantas horas dá e, passando do limite, pede pra confirmar com a empresa antes.
//
// Texto livre não se adivinha: a conta só sai quando os horários vêm em pares e os dias estão ditos (no próprio horário ou na resposta
// dos dias de trabalho). Com o intervalo sem hora ("8:00 às 18:00"), escala, revezamento ou outra palavra que muda a conta, nada.
// Puro, sem tela: quem usa é a dp-admissoes.html. Teste: tests/admissao-horario.test.mjs.
// ============================================================
import { regraDeHoje } from './jornada-virada.js';

const limpo = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[\s\u00a0]+/g, ' ').trim();
const RX_DIA = /\b(segundas?|seg|tercas?|ter|quartas?|qua|quintas?|qui|sextas?|sex|sabados?|sab|domingos?|dom)\b\.?(?:[\s-]*feiras?\b)?/g;
const DIAS = ['seg', 'ter', 'qua', 'qui', 'sex', 'sab', 'dom'];
// o que muda a conta sem dizer quanto: a tela não chuta
const RX_INCERTO = /\b(intervalos?|almoco|semanais|semanal|mensais|mes|escalas?|revez\w*|altern\w*|rodizio|turnos?|plant\w*|flex\w*|variav\w*|varia|combinar|livre|diarias?|por dia|ou|quinzen\w*|sim|nao)\b|\d\s*x\s*\d|\d\s*[ªº]/;
const RX_HORA = /(^|[^\d:.,h])(\d{1,2})(?:\s*(?::|h|\.)\s*(\d{2})(?!\d))?\s*(?:h|hs|hrs|horas?)?(?![\d:])/g;

// os dias da semana de um texto: "segunda a sexta", "seg, qua e sex", "todos os dias". null = não diz
export function diasDoTexto(texto) {
  const t = limpo(texto), achados = [...t.matchAll(RX_DIA)].map(m => ({ i: DIAS.indexOf(m[1].slice(0, 3)), de: m.index, ate: m.index + m[0].length }));
  if (!achados.length) return /\btodos os dias\b/.test(t) ? new Set([0, 1, 2, 3, 4, 5, 6]) : null;
  const dias = new Set();
  achados.forEach((a, n) => {
    dias.add(a.i);
    const prox = achados[n + 1];
    if (prox && /^\s*(a|ate|ao|-|–)\s*$/.test(t.slice(a.ate, prox.de))) for (let d = a.i; d !== prox.i; d = (d + 1) % 7) dias.add(d);
  });
  return dias;
}

// as horas de um dia, dos horários em pares (entrada e saída): [7:30, 12:00, 13:30, 18:00] → 9. null = não dá pra saber
function horasDoDia(horas) {
  if (![2, 4, 6].includes(horas.length)) return null;
  let total = 0, antes = -1;
  for (let i = 0; i < horas.length; i += 2) {
    let de = horas[i], ate = horas[i + 1];
    while (de < antes) de += 1440;            // o turno que vira a noite
    while (ate <= de) ate += 1440;
    if (ate - de > 600 || (antes >= 0 && de - antes > 240)) return null;
    total += ate - de;
    antes = ate;
  }
  if (antes - horas[0] > 1440) return null;
  // um par só, com mais de 6 horas: o intervalo existe (CLT, art. 71) e não foi dito
  return horas.length === 2 && total > 360 ? null : total;
}

/** As horas da semana: { horas, dias, partes: [{ dias, minutos }] }. horario e dias: as duas respostas, como a empresa escreveu. null = não dá pra saber. */
export function horasDaSemana(horario, dias) {
  const t = limpo(horario);
  if (!t || RX_INCERTO.test(t) || RX_INCERTO.test(limpo(dias))) return null;
  // os dias e os horários na ordem em que aparecem, em grupos: um punhado de dias e os horários deles (ou os horários e os dias)
  const pecas = [...t.matchAll(RX_DIA)].map(m => ({ de: m.index, ate: m.index + m[0].length, dia: true }));
  for (const m of t.matchAll(RX_HORA)) {
    const h = Number(m[2]), min = Number(m[3] || 0);
    if (h > 24 || min > 59) return null;
    pecas.push({ de: m.index + m[1].length, min: h * 60 + min });
  }
  pecas.sort((a, b) => a.de - b.de);
  const blocos = [];
  pecas.forEach(p => { const u = blocos[blocos.length - 1]; if (u && u.dia === !!p.dia) u.pecas.push(p); else blocos.push({ dia: !!p.dia, pecas: [p] }); });
  if (!blocos.some(b => !b.dia)) return null;
  const diasDo = b => diasDoTexto(t.slice(b.pecas[0].de, b.pecas[b.pecas.length - 1].ate)), minutosDo = b => horasDoDia(b.pecas.map(p => p.min));
  const grupos = [];
  const diasDepois = blocos.length > 1 && !blocos[0].dia && blocos[blocos.length - 1].dia;   // "7:00 às 11:00 de segunda a sexta"
  for (let i = 0; i < blocos.length; i++) {
    const b = blocos[i];
    if (b.dia) { if (!blocos[i + 1] || diasDepois) return null; grupos.push({ dias: diasDo(b), minutos: minutosDo(blocos[++i]) }); }
    else if (diasDepois) grupos.push({ minutos: minutosDo(b), dias: diasDo(blocos[++i]) });
    else grupos.push({ dias: null, minutos: minutosDo(b) });
  }
  if (grupos.some(g => g.minutos == null) || grupos.filter(g => !g.dias).length > 1) return null;
  const ditos = new Set(), daResposta = diasDoTexto(dias);
  for (const g of grupos) if (g.dias) for (const d of g.dias) { if (ditos.has(d)) return null; ditos.add(d); }
  const solto = grupos.find(g => !g.dias);
  if (solto) {
    if (!daResposta) return null;
    solto.dias = new Set([...daResposta].filter(d => !ditos.has(d)));
    if (!solto.dias.size) return null;
    solto.dias.forEach(d => ditos.add(d));
  } else if (daResposta && [...daResposta].some(d => !ditos.has(d))) return null;   // a resposta dos dias fala de um dia sem horário
  const partes = grupos.map(g => ({ dias: g.dias.size, minutos: g.minutos }));
  return { horas: partes.reduce((s, p) => s + p.dias * p.minutos, 0) / 60, dias: ditos.size, partes };
}

// ---------- o que a ficha diz ----------
const hm = min => { const m = Math.round(min); return Math.floor(m / 60) + 'h' + (m % 60 ? String(m % 60).padStart(2, '0') : ''); };
/** { passa, texto } pra ficha, pela regra do dia em que a pessoa começa (ou de hoje, se ela já começou). null = sem regra ou sem conta. */
export function avisoDoHorario(horario, dias, { hoje, inicio = null } = {}) {
  const regra = regraDeHoje(inicio && inicio > hoje ? inicio : hoje), h = regra && horasDaSemana(horario, dias);
  if (!h) return null;
  const conta = 'Dá ' + hm(h.horas * 60) + ' por semana (' + h.partes.map(p => p.dias + (p.dias === 1 ? ' dia de ' : ' dias de ') + hm(p.minutos)).join(' e ') + ')';
  const desde = regra.desde.split('-').reverse().join('/');
  const passaHoras = h.horas > regra.horas + 1e-6, passaDias = h.dias > 5;
  if (!passaHoras && !passaDias) return { passa: false, texto: conta + ', dentro do limite de ' + regra.horas + ' horas.' };
  return { passa: true, texto: conta + '. Desde ' + desde + ' o limite é de ' + regra.horas + ' horas por semana, com duas folgas: confirme o horário com a empresa antes de registrar.' };
}
