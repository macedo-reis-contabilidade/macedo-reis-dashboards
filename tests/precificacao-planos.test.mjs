// Precificação: os planos de contabilidade de 2027 no motor (assets/js/precificacao-motor.js, 18/12/2026). A pergunta E3
// é o plano; o peso de cada plano fica nos Parâmetros (p14) e multiplica o trabalho do escritório (o subtotal já com o
// ajuste da qualidade), sem o seguro, a terceirização, a emissão das notas e o adicional do cliente sem responsável
// financeiro; o adicional anual de cada plano é uma parte da mensalidade (p17, em %). Sem plano, ou com um nome que não
// está nos Parâmetros, o honorário é o de sempre. E o plano fica fora do "pesa no preço" (precificacao-peso.js).
// Parâmetros e respostas inventados. Rodar com: node tests/precificacao-planos.test.mjs
import { indexarParams, calcularMotor, planosDoMotor, planoEscolhido, precosDosPlanos, adicionalDoPlano, PLANO_QUESTAO } from '../assets/js/precificacao-motor.js';
import { pesoDasPerguntas, temPeso, FORA_DO_PESO } from '../assets/js/precificacao-peso.js';

let falhas = 0;
const chk = (nome, cond, extra) => { if (!cond) falhas++; console.log((cond ? '  ✓ ' : '  ✗ ') + nome + (!cond && extra !== undefined ? ' → ' + extra : '')); };

const BASE = [
  ['p01_x', '0', 400, 0, 1], ['p01_x', '200000', 600, 200000, 2],
  ['p02_x', 'Simples Nacional', 1, null, 1], ['p02_x', 'Lucro Presumido', 1.5, null, 2],
  ['p08_x', 'Valor por funcionário registrado', 20, null, 1],
  ['p13_x', 'Regular', 0.1, null, 1],
  ['p15_x', 'Adicional - seguro de responsabilidade civil profissional', 5, null, 1],
  ['p15_x', 'Adicional - cliente sem responsável financeiro', 35, null, 2],
  ['p04_x', 'Adicional - escritório emite as notas fiscais', 90, null, 1],
  ['p16_x', 'Arredondar honorário final para múltiplo de (R$)', 10, null, 1]
];
const PLANOS = [
  ['p14_nivel', 'Essencial +', 1, null, 1], ['p14_nivel', 'Gestão 2.0', 1.3, null, 2], ['p14_nivel', 'Insight 360', 2.5, null, 3],
  ['p17_adicional', 'Essencial +', 100, null, 1], ['p17_adicional', 'Gestão 2.0', 70, null, 2], ['p17_adicional', 'Insight 360', 70, null, 3]
];
const linhas = l => l.map(([grupo, chave, valor, limite_inferior, ordem]) => ({ grupo, chave, valor, limite_inferior, ordem }));
const P = indexarParams(linhas([...BASE, ...PLANOS]));
const P_SEM = indexarParams(linhas(BASE));

console.log('Os planos nos Parâmetros:');
chk('a pergunta do plano é a E3', PLANO_QUESTAO === 'E3');
const pl = planosDoMotor(P);
chk('os três planos, na ordem, com o peso e o % do adicional', pl.map(p => p.nome + ':' + p.peso + ':' + p.adicional).join() === 'Essencial +:1,Gestão 2.0:1.3,Insight 360:2.5'.split(',').map((x, i) => x + ':' + [100, 70, 70][i]).join(), JSON.stringify(pl));
chk('sem o P14, nenhum plano', planosDoMotor(P_SEM).length === 0 && planosDoMotor(null).length === 0);
const P_SEM_ADIC = indexarParams(linhas([...BASE, ...PLANOS.slice(0, 3)]));
chk('sem o P17, o plano fica sem o adicional (null, nunca zero)', planosDoMotor(P_SEM_ADIC).every(p => p.adicional === null));
const P_ESTRANHO = indexarParams(linhas([...BASE, ['p14_x', 'Zerado', 0, null, 1], ['p14_x', 'Texto', 'abc', null, 2], ['p14_x', ' ', 2, null, 3], ['p14_x', 'Bom', 1.2, null, 4]]));
chk('o plano com peso zero, sem número ou sem nome fica de fora', planosDoMotor(P_ESTRANHO).map(p => p.nome).join() === 'Bom');
chk('o plano escolhido pelo nome exato (sem os espaços das pontas)', planoEscolhido({ E3: ' Gestão 2.0 ' }, P)?.peso === 1.3
  && planoEscolhido({ E3: 'Básico' }, P) === null && planoEscolhido({}, P) === null && planoEscolhido({ E3: 'Gestão 2.0' }, P_SEM) === null);

console.log('O motor com o plano:');
// a empresa: Presumido, até 200 mil (400 × 1,5 = 600) + 10 funcionários × 20 = 200 → 800 × 1,1 (Regular) = 880 de trabalho;
// + seguro 5 + notas 90 + sem financeiro 35 = 130 fora do peso
const R = { A2M: 10000, A10: 'Lucro Presumido', C1: 10, E2: 'Regular', E4: 'Sim', B3: 'O escritório contábil', E1: 'Não possui' };
const sem = calcularMotor(R, P);
chk('sem plano: o de sempre (880 + 130 = 1.010), e o resultado diz que não há plano', sem.honorario === 1010 && Math.abs(sem.bruto - 1010) < 1e-9 && sem.plano === null, JSON.stringify({ h: sem.honorario, b: sem.bruto }));
chk('sem plano: nenhuma linha de plano no painel', !sem.linhas.some(l => /^Plano /.test(l.label)));
const ess = calcularMotor({ ...R, E3: 'Essencial +' }, P);
chk('Essencial + (peso 1): o mesmo honorário do motor, com o plano no resultado e sem linha a mais', ess.honorario === 1010 && ess.plano === 'Essencial +' && !ess.linhas.some(l => /^Plano /.test(l.label)));
const ges = calcularMotor({ ...R, E3: 'Gestão 2.0' }, P);
// 880 × 1,3 = 1.144 + 130 = 1.274 → múltiplo de 10: 1.270
chk('Gestão 2.0: o peso só no trabalho do escritório (880 × 1,3 = 1.144) + 130 = 1.274 → 1.270', ges.honorario === 1270 && Math.abs(ges.bruto - 1274) < 1e-9, JSON.stringify({ h: ges.honorario, b: ges.bruto }));
const linhaG = ges.linhas.find(l => /^Plano /.test(l.label));
chk('a linha do plano: o nome, o peso e o que ele soma (264)', !!linhaG && linhaG.label === 'Plano Gestão 2.0 (peso 1.3×)' && Math.abs(linhaG.valor - 264) < 1e-9, linhaG && JSON.stringify(linhaG));
const ins = calcularMotor({ ...R, E3: 'Insight 360' }, P);
// 880 × 2,5 = 2.200 + 130 = 2.330
chk('Insight 360: 880 × 2,5 + 130 = 2.330', ins.honorario === 2330 && ins.plano === 'Insight 360');
chk('o nome antigo ("Básico") e o plano que não está nos Parâmetros dão o de sempre', calcularMotor({ ...R, E3: 'Básico' }, P).honorario === 1010
  && calcularMotor({ ...R, E3: 'Gestão 2.0' }, P_SEM).honorario === 1010 && calcularMotor({ ...R, E3: 'Básico' }, P).plano === null);
chk('a taxa única não muda com o plano', calcularMotor({ ...R, E3: 'Insight 360', A12: 'Sim', A13: 'Desorganizada/inexistente' }, P).taxaUnica === calcularMotor({ ...R, A12: 'Sim', A13: 'Desorganizada/inexistente' }, P).taxaUnica);
const aj = calcularMotor({ ...R, E3: 'Gestão 2.0', ajuste_honorario: -70 }, P);
chk('o ajuste comercial entra depois do arredondamento, como sempre (1.270 − 70 = 1.200)', aj.honorario === 1200);

console.log('O preço em cada plano:');
const precos = precosDosPlanos(R, P);
chk('os três, na ordem, com o honorário de cada um', precos.map(p => p.nome + ' ' + p.honorario).join(' | ') === 'Essencial + 1010 | Gestão 2.0 1270 | Insight 360 2330', precos.map(p => p.nome + ' ' + p.honorario).join(' | '));
chk('o adicional anual: a mensalidade inteira no Essencial + e 70% nos outros (889 e 1.631)', precos.map(p => p.adicional).join() === '1010,889,1631', precos.map(p => p.adicional).join());
chk('o preço de cada plano é o do motor com o plano escolhido', precos.every(p => p.honorario === calcularMotor({ ...R, E3: p.nome }, P).honorario));
chk('o plano escolhido nas respostas não muda o preço dos outros', precosDosPlanos({ ...R, E3: 'Insight 360' }, P).map(p => p.honorario).join() === '1010,1270,2330');
chk('o ajuste comercial entra em todos, como entraria no escolhido', precosDosPlanos({ ...R, ajuste_honorario: -10 }, P).map(p => p.honorario).join() === '1000,1260,2320');
chk('as respostas não mudam (o motor roda numa cópia)', !('E3' in R));
chk('sem o P14, a lista vem vazia', precosDosPlanos(R, P_SEM).length === 0);
chk('o adicional em centavos: 750 × 70% = 525; 1.385 × 70% = 969,50; sem % = null', adicionalDoPlano(750, 70) === 525 && adicionalDoPlano(1385, 70) === 969.5
  && adicionalDoPlano(1000, null) === null && adicionalDoPlano(1250, 70) === 875 && adicionalDoPlano(580, 100) === 580);

console.log('O plano fora do "pesa no preço":');
const Q_E3 = { id: 'E3', tipo: 'select', opcoes: ['Essencial +', 'Gestão 2.0', 'Insight 360'], pergunta: 'Plano de contabilidade (2027)' };
const Q_E2 = { id: 'E2', tipo: 'select', opcoes: ['Ótima', 'Boa', 'Regular', 'Ruim'], pergunta: 'Qualidade' };
chk('a E3 está na lista de fora e não ganha a etiqueta', FORA_DO_PESO.includes('E3') && !temPeso(Q_E3) && temPeso(Q_E2));
const pesos = pesoDasPerguntas({ ...R, E3: 'Gestão 2.0' }, P, [Q_E3, Q_E2]);
chk('a conta do peso não mede a E3, e a E2 é medida com o plano de agora', !pesos.some(p => p.id === 'E3') && pesos.some(p => p.id === 'E2'), JSON.stringify(pesos.map(p => p.id)));

console.log(falhas ? `\n${falhas} falha(s).` : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
