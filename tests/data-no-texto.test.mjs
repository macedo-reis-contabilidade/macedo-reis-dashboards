// A data no fim do texto (assets/js/data-no-texto.js): a linha de anotar da Agenda manda a tarefa pro dia escrito no fim.
//   node tests/data-no-texto.test.mjs
import { dataNoFim, DIAS_SEM_ANO, comMaiuscula } from '../assets/js/data-no-texto.js';

let falhas = 0;
const ok = (cond, msg) => { console.log((cond ? '  ✓ ' : '  ✗ ') + msg); if (!cond) falhas++; };
const igual = (a, b, msg) => ok(JSON.stringify(a) === JSON.stringify(b), msg + (JSON.stringify(a) === JSON.stringify(b) ? '' : ` — veio ${JSON.stringify(a)}, esperado ${JSON.stringify(b)}`));
const TER = '2026-12-22';   // uma terça-feira

console.log('as palavras do dia');
igual(dataNoFim('Ligar pro contador amanhã', TER), { titulo: 'Ligar pro contador', data: '2026-12-23', trecho: 'amanhã' }, 'amanhã');
igual(dataNoFim('Ligar pro contador amanha', TER)?.data, '2026-12-23', 'amanha, sem o acento');
igual(dataNoFim('Fechar o caixa hoje', TER), { titulo: 'Fechar o caixa', data: '2026-12-22', trecho: 'hoje' }, 'hoje');
igual(dataNoFim('Revisar a folha depois de amanhã', TER), { titulo: 'Revisar a folha', data: '2026-12-24', trecho: 'depois de amanhã' }, 'depois de amanhã');
igual(dataNoFim('Ligar pro Diego AMANHÃ.', TER)?.titulo, 'Ligar pro Diego', 'em maiúsculas e com o ponto no fim');

console.log('o dia da semana: o próximo, nunca hoje');
igual(dataNoFim('Mandar o contrato sexta', TER)?.data, '2026-12-25', 'sexta (a desta semana)');
igual(dataNoFim('Mandar o contrato sexta-feira', TER)?.data, '2026-12-25', 'sexta-feira');
igual(dataNoFim('Mandar o contrato sexta feira', TER), { titulo: 'Mandar o contrato', data: '2026-12-25', trecho: 'sexta feira' }, 'sexta feira, separado');
igual(dataNoFim('Mandar o contrato na segunda', TER), { titulo: 'Mandar o contrato', data: '2026-12-28', trecho: 'na segunda' }, 'na segunda: a da semana que vem');
igual(dataNoFim('Conferir o extrato terça', TER)?.data, '2026-12-29', 'terça numa terça: a da semana que vem');
igual(dataNoFim('Conferir o extrato terca', TER)?.data, '2026-12-29', 'terca, sem o acento');
igual(dataNoFim('Plantão sábado', TER)?.data, '2026-12-26', 'sábado');
igual(dataNoFim('Plantão domingo', TER)?.data, '2026-12-27', 'domingo');
igual(dataNoFim('Plantão sabado-feira', TER), null, '"sabado-feira" não existe');

console.log('o dia do mês e a data');
igual(dataNoFim('Reunião com o cliente dia 28', TER), { titulo: 'Reunião com o cliente', data: '2026-12-28', trecho: 'dia 28' }, 'dia 28 (deste mês)');
igual(dataNoFim('Pagar o aluguel dia 10', TER)?.data, '2027-01-10', 'dia 10, que já passou: o do mês que vem');
igual(dataNoFim('Pagar o aluguel dia 22', TER)?.data, '2026-12-22', 'dia 22, que é hoje');
igual(dataNoFim('Conferir dia 31', '2027-02-10')?.data, '2027-03-31', 'dia 31 em fevereiro: o de março');
igual(dataNoFim('Conferir dia 30', '2027-01-31')?.data, '2027-03-30', 'dia 30 no fim de janeiro: fevereiro não tem, março');
igual(dataNoFim('Conferir dia 32', TER), null, 'dia 32 não existe');
igual(dataNoFim('Conferir dia 0', TER), null, 'dia 0 não existe');
igual(dataNoFim('Entregar a DEFIS até 15/01', TER), { titulo: 'Entregar a DEFIS', data: '2027-01-15', trecho: 'até 15/01' }, 'até 15/01: o de janeiro que vem');
igual(dataNoFim('Entregar a DEFIS 28/12', TER)?.data, '2026-12-28', '28/12');
igual(dataNoFim('Entregar 5/1', TER)?.data, '2027-01-05', '5/1');
igual(dataNoFim('Entregar 15/01/2027', TER)?.data, '2027-01-15', '15/01/2027');
igual(dataNoFim('Entregar 15/01/27', TER)?.data, '2027-01-15', '15/01/27');
igual(dataNoFim('Entregar 15/12/2026', TER), null, 'a data com o ano que já passou: não');
igual(dataNoFim('Entregar 31/02', TER), null, '31/02 não existe');
igual(dataNoFim('Lançar a nota 10/12', TER), null, `10/12 em dezembro seria o do ano que vem: passa dos ${DIAS_SEM_ANO} dias, não vale`);
igual(dataNoFim('Lançar a nota 20/06', TER)?.data, '2027-06-20', '20/06: menos de 6 meses, vale');
igual(dataNoFim('Lançar a nota 30/06', TER), null, '30/06: mais de 6 meses, não vale');
igual(dataNoFim('DAS da competência 11/2026', TER), null, '11/2026 é competência, não data');
igual(dataNoFim('Folha 12/26', TER), null, '12/26 (o mês 26 não existe)');

console.log('os prefixos e os artigos');
igual(dataNoFim('Pagar o DAS até o dia 20', TER), { titulo: 'Pagar o DAS', data: '2027-01-20', trecho: 'até o dia 20' }, 'até o dia 20');
igual(dataNoFim('Entregar até a sexta', TER), { titulo: 'Entregar', data: '2026-12-25', trecho: 'até a sexta' }, 'até a sexta');
igual(dataNoFim('Mandar pro dia 28', TER), { titulo: 'Mandar', data: '2026-12-28', trecho: 'pro dia 28' }, 'pro dia 28');
igual(dataNoFim('Revisar pra amanhã', TER)?.titulo, 'Revisar', 'pra amanhã');
igual(dataNoFim('Revisar para amanhã', TER)?.titulo, 'Revisar', 'para amanhã');
igual(dataNoFim('Revisar no dia 28', TER)?.titulo, 'Revisar', 'no dia 28');
igual(dataNoFim('Revisar em 28/12', TER)?.titulo, 'Revisar', 'em 28/12');
igual(dataNoFim('Ligar pro contador - sexta', TER)?.titulo, 'Ligar pro contador', 'o traço antes da data sai do título');

console.log('o que é o assunto, não o prazo');
igual(dataNoFim('Conferir as notas de sexta', TER), null, 'as notas de sexta');
igual(dataNoFim('Pagar a guia do dia 20', TER), null, 'a guia do dia 20');
igual(dataNoFim('Revisar o DAS de amanhã', TER), null, 'o DAS de amanhã');
igual(dataNoFim('Atender de segunda a sexta', TER), null, 'de segunda a sexta');
igual(dataNoFim('Plantão das sextas', TER), null, 'sextas, no plural');

console.log('sem título, nada');
igual(dataNoFim('amanhã', TER), null, 'só a data');
igual(dataNoFim('pra amanhã', TER), null, 'só o prefixo e a data');
igual(dataNoFim('- amanhã', TER), null, 'só um traço');
igual(dataNoFim('X amanhã', TER), null, 'uma letra só');
igual(dataNoFim('', TER), null, 'vazio');
igual(dataNoFim('Revisar o contrato', TER), null, 'sem data no fim');
igual(dataNoFim('Amanhã revisar o contrato', TER), null, 'a data no começo não vale');
igual(dataNoFim('Revisar amanhã', 'ontem'), null, 'sem o dia de hoje certo, nada');
igual(dataNoFim('  Ligar   pro   contador    amanhã  ', TER)?.titulo, 'Ligar pro contador', 'os espaços a mais');

console.log('a virada do ano');
igual(dataNoFim('Revisar amanhã', '2026-12-31')?.data, '2027-01-01', 'amanhã no dia 31');
igual(dataNoFim('Revisar segunda', '2026-12-31')?.data, '2027-01-04', 'a segunda depois do dia 31');
igual(dataNoFim('Revisar dia 2', '2026-12-31')?.data, '2027-01-02', 'dia 2 no dia 31');
igual(dataNoFim('Revisar 02/01', '2026-12-31')?.data, '2027-01-02', '02/01 no dia 31');

console.log('a primeira letra maiúscula (20/12/2026)');
igual(comMaiuscula('ligar pro contador'), 'Ligar pro contador', 'a primeira letra');
igual(comMaiuscula('ética no trabalho'), 'Ética no trabalho', 'com acento');
igual(comMaiuscula('Já estava'), 'Já estava', 'a que já é maiúscula');
igual(comMaiuscula('eSocial do Fulano'), 'eSocial do Fulano', 'o nome com maiúscula no meio fica');
igual(comMaiuscula('iPhone novo'), 'iPhone novo', 'iPhone');
igual(comMaiuscula('13º salário'), '13º salário', 'começa com número: fica');
igual(comMaiuscula('"aspas"'), '"aspas"', 'começa com aspas: fica');
igual(comMaiuscula(''), '', 'vazio');
igual(comMaiuscula(null), '', 'nulo');

console.log(falhas ? `\n${falhas} FALHA(S)` : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
