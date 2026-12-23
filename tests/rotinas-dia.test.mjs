// Rotinas do dia (assets/js/rotinas-dia.js): a regra da agenda — o ciclo (diária, semanal, mensal, anual), o dia sem
// expediente (fim de semana e feriado) que leva a rotina pro dia útil sem tirar ela do período, o "adiada pra", quando a
// rotina está feita no período e a que passou do dia dela sem ninguém marcar. A agenda, o Painel, as rotinas dos setores e
// o assistente do escritório usam a mesma regra.
// Rodar com: node tests/rotinas-dia.test.mjs
import { caiNoDia, diaDaRotina, diaDoAdiamento, adiadaPraEste, rotinaDoDia, rotinaFeita, rotinaParouEm, rotinaDeHoje, ymd } from '../assets/js/rotinas-dia.js';
import { diaUtil } from '../assets/js/rescisao-datas.js';

let falhas = 0;
const chk = (nome, cond, extra) => { if (!cond) falhas++; console.log((cond ? '  ✓ ' : '  ✗ ') + nome + (!cond && extra !== undefined ? ' → ' + extra : '')); };
const D = s => new Date(s + 'T00:00:00');
const dia = (r, s) => ymd(diaDaRotina(r, D(s)));
const mensal = (dia_mes, dia_util = false, extra = {}) => ({ periodicidade: 'mensal', dia_mes, dia_util, ...extra });
const semanal = (dia_semana, extra = {}) => ({ periodicidade: 'semanal', dia_semana, ...extra });
const anual = (dia_anual, dia_util = false, extra = {}) => ({ periodicidade: 'anual', dia_anual, dia_util, ...extra });
// os dias de um ano em que a rotina aparece
const diasNoAno = (r, ano) => { const o = []; for (let d = new Date(ano, 0, 1); d.getFullYear() === ano; d = new Date(ano, d.getMonth(), d.getDate() + 1)) if (rotinaDoDia(r, d)) o.push(ymd(d)); return o; };

console.log('O ciclo:');
chk('diária cai todo dia', caiNoDia({ periodicidade: 'diaria' }, D('2026-10-14')) && caiNoDia({}, D('2026-10-14')));
chk('semanal cai no dia da semana (3 = quarta)', caiNoDia(semanal(3), D('2026-10-14')) && !caiNoDia(semanal(4), D('2026-10-14')));
chk('mensal no dia do mês', caiNoDia(mensal(14), D('2026-10-14')) && !caiNoDia(mensal(15), D('2026-10-14')));
chk('mensal no dia 31 em mês de 30 cai no último dia', caiNoDia(mensal(31), D('2026-09-30')));
chk('anual pelo "MM-DD"', caiNoDia(anual('10-14'), D('2026-10-14')) && !caiNoDia(anual('10-14'), D('2026-10-15')));
chk('periodicidade que não existe não cai em dia nenhum', diaDaRotina({ periodicidade: 'outra' }, D('2026-10-14')) === null && !caiNoDia({ periodicidade: 'outra' }, D('2026-10-14')) && !rotinaDeHoje({ periodicidade: 'outra' }, D('2026-10-14')));

console.log('O dia sem expediente leva a rotina pro dia útil, sem sair do período:');
// 10/10/2026 é sábado, e a segunda, 12/10, é feriado
chk('mensal com dia útil: o sábado passa pro próximo dia útil (a segunda é feriado: terça)', dia(mensal(10, true), '2026-10-01') === '2026-10-13', dia(mensal(10, true), '2026-10-01'));
chk('mensal sem dia útil: vem no dia útil antes', dia(mensal(10), '2026-10-01') === '2026-10-09', dia(mensal(10), '2026-10-01'));
chk('o dia 1º em feriado: não sai do mês, com ou sem dia útil (01/01/2027 é sexta: segunda, dia 4)', dia(mensal(1, true), '2027-01-15') === '2027-01-04' && dia(mensal(1), '2027-01-15') === '2027-01-04', dia(mensal(1), '2027-01-15'));
chk('o fim do mês: com dia útil, a que sairia do mês vem antes (31/01/2027 é domingo: sexta, 29)', dia(mensal(31, true), '2027-01-15') === '2027-01-29' && dia(mensal(30), '2027-02-10') === '2027-02-26', dia(mensal(31, true), '2027-01-15'));
chk('o Carnaval: a do dia 9/02/2027 vem na sexta, dia 5', dia(mensal(9), '2027-02-01') === '2027-02-05', dia(mensal(9), '2027-02-01'));
chk('semanal: a segunda que é feriado passa pra terça; a sexta que é feriado, pra quinta', dia(semanal(1), '2026-10-14') === '2026-10-13' && dia(semanal(5), '2026-12-23') === '2026-12-24', dia(semanal(1), '2026-10-14') + ' ' + dia(semanal(5), '2026-12-23'));
chk('semanal no sábado ou no domingo (7 ou 0): vem na sexta', ['2026-12-18'].every(x => [6, 7, 0].every(n => dia(semanal(n), '2026-12-16') === x)), [6, 7, 0].map(n => dia(semanal(n), '2026-12-16')).join(' '));
chk('anual: 01/01 passa pra dentro do ano e 31/12 em fim de semana vem antes, com ou sem dia útil', dia(anual('01-01'), '2027-06-01') === '2027-01-04' && dia(anual('01-01', true), '2027-06-01') === '2027-01-04'
  && dia(anual('12-31', true), '2028-06-01') === '2028-12-29' && dia(anual('12-31'), '2028-06-01') === '2028-12-29', dia(anual('12-31', true), '2028-06-01'));
// de 2026 a 2030, qualquer dia do mês, com e sem dia útil: uma vez em cada mês, sempre em dia útil
{
  let ruins = 0;
  for (let ano = 2026; ano <= 2030; ano++) for (let n = 1; n <= 31; n++) for (const util of [false, true]) {
    const ds = diasNoAno(mensal(n, util), ano);
    if (ds.length !== 12 || new Set(ds.map(x => x.slice(0, 7))).size !== 12 || !ds.every(diaUtil)) ruins++;
  }
  chk('mensal: todo mês tem a sua, uma vez, em dia útil (de 2026 a 2030, do dia 1 ao 31)', ruins === 0, ruins);
  ruins = 0;
  for (let ano = 2026; ano <= 2030; ano++) for (let n = 1; n <= 7; n++) for (let d = new Date(ano, 0, 5); d.getFullYear() === ano; d = new Date(ano, d.getMonth(), d.getDate() + 7)) {
    const seg = new Date(d.getFullYear(), d.getMonth(), d.getDate() - (d.getDay() || 7) + 1);
    const ds = [0, 1, 2, 3, 4, 5, 6].map(i => new Date(seg.getFullYear(), seg.getMonth(), seg.getDate() + i)).filter(x => rotinaDoDia(semanal(n), x));
    if (ds.length !== 1 || !diaUtil(ymd(ds[0]))) ruins++;
  }
  chk('semanal: toda semana tem a sua, uma vez, em dia útil', ruins === 0, ruins);
}

console.log('O dia da agenda:');
chk('sem expediente não tem rotina, nem a diária: sábado, domingo e feriado', ['2026-10-17', '2026-10-18', '2026-12-25', '2027-01-01'].every(s => !rotinaDoDia({ periodicidade: 'diaria' }, D(s)) && !rotinaDeHoje({ periodicidade: 'diaria' }, D(s))));
const adiada = semanal(1, { adiada_para: '2026-10-14' });
chk('adiada: some antes da data, aparece na data, volta ao ciclo depois', !rotinaDoDia(adiada, D('2026-10-13')) && rotinaDoDia(adiada, D('2026-10-14')) && rotinaDoDia(adiada, D('2026-10-19')));
const proFimDeSemana = mensal(9, false, { adiada_para: '2026-12-26' });
chk('adiada pra um sábado: aparece na segunda', ymd(diaDoAdiamento('2026-12-26')) === '2026-12-28' && !rotinaDoDia(proFimDeSemana, D('2026-12-24')) && rotinaDoDia(proFimDeSemana, D('2026-12-28')) && !rotinaDoDia(proFimDeSemana, D('2026-12-29')));
chk('adiadaPraEste diz o dia em que ela aparece', adiadaPraEste(proFimDeSemana, D('2026-12-28')) && !adiadaPraEste(proFimDeSemana, D('2026-12-26')) && !adiadaPraEste(mensal(9), D('2026-12-28')));

console.log('Feita no período:');
chk('diária: feita só no dia', rotinaFeita({ periodicidade: 'diaria', ultima_execucao: '2026-10-14' }, D('2026-10-14')) && !rotinaFeita({ periodicidade: 'diaria', ultima_execucao: '2026-10-13' }, D('2026-10-14')));
chk('semanal: feita na mesma semana (segunda a domingo)', rotinaFeita(semanal(1, { ultima_execucao: '2026-10-13' }), D('2026-10-16')) && !rotinaFeita(semanal(1, { ultima_execucao: '2026-10-11' }), D('2026-10-13')));
chk('mensal e anual pelo mês e pelo ano', rotinaFeita(mensal(1, false, { ultima_execucao: '2026-10-01' }), D('2026-10-31')) && rotinaFeita(anual('01-01', false, { ultima_execucao: '2026-01-05' }), D('2026-10-14'))
  && !rotinaFeita(mensal(1, false, { ultima_execucao: '2026-09-30' }), D('2026-10-01')));
chk('sem execução: não feita', !rotinaFeita({ periodicidade: 'diaria' }, D('2026-10-14')) && !rotinaFeita(mensal(9), D('2026-10-14')));
chk('feita uns dias antes do dia dela: vale pra deste mês', rotinaFeita(mensal(10, false, { ultima_execucao: '2026-12-07' }), D('2026-12-20')));
const trinta = mensal(30, false, { ultima_execucao: '2027-01-04' });
chk('a do dia 30 adiada e feita no dia 4: é a do mês que passou, e a deste mês segue por fazer', rotinaFeita(trinta, D('2026-12-30')) && !rotinaFeita(trinta, D('2027-01-20')) && rotinaDoDia(trinta, D('2027-01-29')), rotinaFeita(trinta, D('2027-01-20')));
chk('e, no dia em que foi feita, ela está feita', rotinaFeita(trinta, D('2027-01-04')) && rotinaDeHoje(trinta, D('2027-01-04')) && !rotinaDeHoje(trinta, D('2027-01-05')));
chk('a semanal da sexta feita na segunda: a desta semana segue por fazer', !rotinaFeita(semanal(5, { ultima_execucao: '2026-12-14' }), D('2026-12-16')) && rotinaFeita(semanal(5, { ultima_execucao: '2026-12-14' }), D('2026-12-11')));

console.log('A que passou do dia dela sem ninguém marcar:');
const boletos = mensal(9, false, { ultima_execucao: '2026-11-09' });
const parou = (r, s) => { const x = rotinaParouEm(r, D(s)); return x ? ymd(x) : null; };
chk('segue na lista de hoje, com o dia em que devia ter sido feita', parou(boletos, '2026-12-10') === '2026-12-09' && rotinaDeHoje(boletos, D('2026-12-10')) && !rotinaDoDia(boletos, D('2026-12-10')), parou(boletos, '2026-12-10'));
chk('no dia dela, ela é do dia (não ficou pra trás); antes, não aparece', parou(boletos, '2026-12-09') === null && rotinaDeHoje(boletos, D('2026-12-09')) && parou(boletos, '2026-12-08') === null && !rotinaDeHoje(boletos, D('2026-12-08')));
chk('feita, sai: no dia em que foi feita fica marcada, no outro não aparece mais', (() => { const f = { ...boletos, ultima_execucao: '2026-12-11' }; return parou(f, '2026-12-11') === null && rotinaDeHoje(f, D('2026-12-11')) && rotinaFeita(f, D('2026-12-11')) && !rotinaDeHoje(f, D('2026-12-14')); })());
chk('adiada pra frente não ficou pra trás; adiada e parada de novo, vale o dia da adiada', parou({ ...boletos, adiada_para: '2026-12-15' }, '2026-12-11') === null && !rotinaDeHoje({ ...boletos, adiada_para: '2026-12-15' }, D('2026-12-11'))
  && parou({ ...boletos, adiada_para: '2026-12-15' }, '2026-12-15') === null && parou({ ...boletos, adiada_para: '2026-12-15' }, '2026-12-17') === '2026-12-15', parou({ ...boletos, adiada_para: '2026-12-15' }, '2026-12-17'));
const fimDeMes = mensal(30, false, { ultima_execucao: '2026-11-30' });
chk('a do fim do mês não some na virada: fica até a próxima ficar mais perto', parou(fimDeMes, '2026-12-31') === '2026-12-30' && parou(fimDeMes, '2027-01-04') === '2026-12-30' && parou(fimDeMes, '2027-01-18') === null, [parou(fimDeMes, '2027-01-04'), parou(fimDeMes, '2027-01-18')].join(' '));
chk('a que nunca foi feita ainda não começou: não fica pra trás', parou(mensal(9), '2026-12-10') === null && !rotinaDeHoje(mensal(9), D('2026-12-10')) && rotinaDeHoje(mensal(9), D('2026-12-09')));
chk('a diária não fica pra trás', parou({ periodicidade: 'diaria', ultima_execucao: '2026-12-01' }, '2026-12-10') === null);
chk('a semanal da terça, na quinta', parou(semanal(2, { ultima_execucao: '2026-12-08' }), '2026-12-17') === '2026-12-15', parou(semanal(2, { ultima_execucao: '2026-12-08' }), '2026-12-17'));
chk('em dia sem expediente, nem a que ficou pra trás', !rotinaDeHoje(boletos, D('2026-12-12')) && rotinaDeHoje(boletos, D('2026-12-14')));
chk('ymd no fuso local', ymd(D('2026-10-14')) === '2026-10-14');

if (falhas) { console.log('\n' + falhas + ' falha(s)'); process.exit(1); }
console.log('\nTudo certo.');
