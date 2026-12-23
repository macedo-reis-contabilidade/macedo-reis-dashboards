// As horas da semana pelo horário que a empresa escreveu na admissão (assets/js/admissao-horario.js, 23/12/2026).
//   node tests/admissao-horario.test.mjs
import { avisoDoHorario, diasDoTexto, horasDaSemana } from '../assets/js/admissao-horario.js';

let falhas = 0;
const chk = (nome, ok, extra = '') => { console.log((ok ? '  ✓ ' : '  ✗ ') + nome + (ok ? '' : ' → ' + JSON.stringify(extra))); if (!ok) falhas++; };
const horas = (h, d) => { const r = horasDaSemana(h, d); return r && [Math.round(r.horas * 100) / 100, r.dias]; };
const da = (h, d, esperado) => chk(JSON.stringify(h) + ' · ' + JSON.stringify(d) + ' = ' + JSON.stringify(esperado), JSON.stringify(horas(h, d)) === JSON.stringify(esperado), horas(h, d));

console.log('Os dias');
const dias = (t, e) => chk(JSON.stringify(t) + ' = ' + JSON.stringify(e), JSON.stringify(diasDoTexto(t) && [...diasDoTexto(t)].sort()) === JSON.stringify(e), [...(diasDoTexto(t) || [])]);
dias('SEGUNDA A SEXTA', [0, 1, 2, 3, 4]); dias('segunda-feira até sábado', [0, 1, 2, 3, 4, 5]); dias('seg, qua e sex', [0, 2, 4]); dias('domingo a quinta', [0, 1, 2, 3, 6]); dias('todos os dias', [0, 1, 2, 3, 4, 5, 6]); dias('a combinar', null); dias(null, null);

console.log('A conta');
da('7:30 12:00 13:30 18:00', 'SEGUNDA A SEXTA', [45, 5]);
da('de segunda a quinta feira: 8:00 as 12 das 13 as 18:00/ na sexta feira das 8:00 as 12 das 13 as 17:00', 'segunda a sexta', [44, 5]);
da('08:00 às 12:00 e 13:30 às 18:00', 'segunda a sexta', [42.5, 5]);
da('08:00 às 12:00 e 13:00 às 17:24', 'segunda a sexta', [42, 5]);
da('7h às 12h/13h às 17h', 'seg a sex', [45, 5]);
da('8:00 às 12:00 e 13:00 às 17:00 de segunda a sexta e 8:00 às 12:00 no sábado', 'segunda a sábado', [44, 6]);
da('08:00 às 12:00 e 13:30 às 17:30, sábado 8:00 às 12:00', 'segunda a sábado', [44, 6]);
da('Segunda a sexta 7:30 - 11:30 / 13:00 - 17:48', null, [44, 5]);
da('22:00 às 02:00 e 03:00 às 06:00', 'terça a sábado', [35, 5]);
da('17:00 às 23:00', 'terça a domingo', [36, 6]);
da('das 8 às 12 e das 13 às 17', 'segunda, quarta e sexta', [24, 3]);

console.log('O que não dá pra saber: nada, nunca um chute');
for (const [h, d] of [['8:00 às 18:00', 'segunda a sexta'], ['escala 12x36', 'segunda a domingo'], ['44 horas semanais', 'segunda a sexta'], ['8:00 12:00 13:00', 'segunda a sexta'], ['8:00 às 12:00 e 13:00 às 17:00', null], ['8:00 às 12:00 e 13:00 às 17:00', 'a combinar'],
  ['8:00 às 18:00 com 1 hora de intervalo', 'segunda a sexta'], ['segunda a sexta 8:00 às 12:00', 'segunda a sábado'], ['8:00 às 12:00 e 13:00 às 17:00', 'segunda a sexta, sábado sim e sábado não'], ['', 'segunda a sexta'], [null, null], ['25:00 às 30:00', 'segunda a sexta']]) da(h, d, null);

console.log('O que a ficha diz');
const HOJE = '2026-12-23', LIMITE = '. Desde 16/12/2026 o limite é de 42 horas por semana, com duas folgas: confirme o horário com a empresa antes de registrar.';
const aviso = (h, d, o) => avisoDoHorario(h, d, { hoje: HOJE, ...o });
chk('acima das 42 horas, pede pra confirmar', JSON.stringify(aviso('7:30 12:00 13:30 18:00', 'segunda a sexta')) === JSON.stringify({ passa: true, texto: 'Dá 45h por semana (5 dias de 9h)' + LIMITE }), aviso('7:30 12:00 13:30 18:00', 'segunda a sexta'));
chk('com dois tamanhos de dia, a conta dos dois', aviso('segunda a quinta 7:00 às 12:00 e 13:00 às 17:00 / sexta 7:00 às 12:00 e 13:00 às 16:00', 'segunda a sexta').texto === 'Dá 44h por semana (4 dias de 9h e 1 dia de 8h)' + LIMITE);
chk('dentro do limite, só a conta', JSON.stringify(aviso('08:00 às 12:00 e 13:00 às 17:24', 'segunda a sexta')) === JSON.stringify({ passa: false, texto: 'Dá 42h por semana (5 dias de 8h24), dentro do limite de 42 horas.' }));
chk('dentro das horas, mas com uma folga só, também pede', aviso('8:00 às 14:00', 'segunda a sábado').passa && aviso('8:00 às 14:00', 'segunda a sábado').texto === 'Dá 36h por semana (6 dias de 6h)' + LIMITE);
chk('antes de 16/12/2026, nada; quem começa depois, a regra do dia em que começa', avisoDoHorario('7:30 12:00 13:30 18:00', 'segunda a sexta', { hoje: '2026-12-10' }) === null
  && avisoDoHorario('7:30 12:00 13:30 18:00', 'segunda a sexta', { hoje: '2026-12-10', inicio: '2026-12-17' }).passa && avisoDoHorario('08:00 às 12:00 e 13:00 às 17:24', 'segunda a sexta', { hoje: '2027-12-10', inicio: '2027-12-20' }).texto.includes('Desde 16/12/2027 o limite é de 40 horas'));

console.log(falhas ? falhas + ' FALHA(S)' : 'Tudo certo.');
process.exit(falhas ? 1 : 0);
