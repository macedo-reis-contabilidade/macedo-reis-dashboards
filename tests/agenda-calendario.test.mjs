// O calendário do mês e o que vem pela frente, no painel da Agenda (assets/js/agenda-calendario.js, 29/12/2026).
// Rodar com: node tests/agenda-calendario.test.mjs
import { isoDe, deIso, mesDe, somarDias, somarMeses, SEMANAS, diasDoCalendario, porDia, andarNoCalendario, POR_DIA, LINHAS, oQueVem, comecoDoQueVem, nomeDoDiaQueVem } from '../assets/js/agenda-calendario.js';

let falhas = 0;
const ok = (c, msg) => { if (c) console.log('  ✓ ' + msg); else { falhas++; console.log('  ✗ ' + msg); } };
const igual = (a, b, msg) => ok(JSON.stringify(a) === JSON.stringify(b), msg + (JSON.stringify(a) === JSON.stringify(b) ? '' : ` — deu ${JSON.stringify(a)}, esperava ${JSON.stringify(b)}`));

console.log('As datas');
igual([isoDe(deIso('2026-12-29')), mesDe('2026-12-29'), somarDias('2026-12-29', 3), somarDias('2027-03-01', -1)], ['2026-12-29', '2026-12', '2027-01-01', '2027-02-28'], 'ida e volta, e a virada do ano e de fevereiro');
igual([somarMeses('2026-12', 1), somarMeses('2027-01', -1), somarMeses('2026-12', 14)], ['2027-01', '2026-12', '2028-02'], 'o mês seguinte, o anterior e 14 meses à frente');

console.log('Os dias do calendário');
{
  let erros = 0;
  for (let i = 0; i < 72; i++) {   // seis anos
    const mes = somarMeses('2026-01', i), ds = diasDoCalendario(mes), dele = ds.filter(d => !d.fora);
    const ultimo = new Date(Number(mes.slice(0, 4)), Number(mes.slice(5)), 0).getDate();
    const seguidos = ds.every((d, k) => !k || somarDias(ds[k - 1].iso, 1) === d.iso);
    const certo = ds.length === SEMANAS * 7 && seguidos && deIso(ds[0].iso).getDay() === 1 && dele.length === ultimo && dele[0].dia === 1 && dele[dele.length - 1].dia === ultimo
      && ds.every(d => d.fds === [0, 6].includes(deIso(d.iso).getDay()) && d.dia === Number(d.iso.slice(8)));
    if (!certo) erros++;
  }
  ok(!erros, 'de 2026 a 2031: seis semanas de segunda a domingo, o mês inteiro dentro, os de fora e o fim de semana marcados');
}
igual(diasDoCalendario('2026-12').slice(-7).map(d => d.iso), ['2027-01-04', '2027-01-05', '2027-01-06', '2027-01-07', '2027-01-08', '2027-01-09', '2027-01-10'], 'no fim de dezembro, a primeira semana de trabalho de janeiro já está à vista');

console.log('Quantas em cada dia');
igual(porDia([{ prazo: '2026-12-30' }, { prazo: '2026-12-30' }, { prazo: '2027-01-04T00:00:00' }, { prazo: null }, null]), { '2026-12-30': 2, '2027-01-04': 1 }, 'por dia, sem as sem prazo');
igual(porDia(null), {}, 'sem lista, nada');

console.log('O teclado no calendário');
igual(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].map(t => andarNoCalendario('2026-12-30', t)), ['2026-12-29', '2026-12-31', '2026-12-23', '2027-01-06', '2026-12-28', '2027-01-03'], 'as setas, o começo e o fim da semana');
igual([andarNoCalendario('2027-01-31', 'PageDown'), andarNoCalendario('2028-03-31', 'PageUp'), andarNoCalendario('2026-12-15', 'PageDown')], ['2027-02-28', '2028-02-29', '2027-01-15'], 'o mês seguinte e o anterior, no último dia quando ele é mais curto');
igual(['Enter', ' ', 'a', 'Tab'].map(t => andarNoCalendario('2026-12-30', t)), [null, null, null, null], 'as outras teclas não são dele');

console.log('O que vem pela frente');
const itens = n => Array.from({ length: n }, (_, i) => i + 1);
igual(oQueVem([{ dia: 'a', itens: itens(2) }, { dia: 'b', itens: [] }, { dia: 'c', itens: itens(1) }]), [{ dia: 'a', itens: [1, 2], mais: 0 }, { dia: 'c', itens: [1], mais: 0 }], 'só os dias que têm alguma coisa');
igual(oQueVem([{ dia: 'a', itens: itens(POR_DIA + 1) }])[0], { dia: 'a', itens: itens(POR_DIA + 1), mais: 0 }, 'com uma a mais que o limite, ela mesma aparece');
igual(oQueVem([{ dia: 'a', itens: itens(12) }])[0], { dia: 'a', itens: itens(POR_DIA), mais: 12 - POR_DIA }, 'com muitas, as primeiras e quantas ficaram');
{
  const r = oQueVem(Array.from({ length: 20 }, (_, i) => ({ dia: 'd' + i, itens: itens(2) })));
  ok(r.length === Math.ceil(LINHAS / 2) && r.every(d => d.itens.length === 2), 'um dia novo só começa enquanto a lista não encheu, e o dia que começou vem inteiro');
}
igual(oQueVem(null), [], 'sem dias, nada');
igual([comecoDoQueVem('2026-12-29', '2026-12-29'), comecoDoQueVem('2027-01-04', '2026-12-29'), comecoDoQueVem('2026-12-22', '2026-12-29')], ['2026-12-30', '2027-01-05', '2026-12-29'], 'começa no dia depois do aberto; com um dia que já passou, em hoje');

console.log('O nome do dia');
igual(['2026-12-29', '2026-12-30', '2026-12-31', '2027-01-04'].map(d => nomeDoDiaQueVem(d, '2026-12-29')), [{ nome: 'Hoje', data: '29/12' }, { nome: 'Amanhã', data: '30/12' }, { nome: 'Quinta-feira', data: '31/12' }, { nome: 'Segunda-feira', data: '04/01' }], 'hoje, amanhã e o dia da semana, com a data');

console.log(falhas ? `\n${falhas} falha(s).` : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
