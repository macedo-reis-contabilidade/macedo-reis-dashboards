// Teste do motor do comparativo tributário (Simples × Presumido × Real).
// Rodar com: node tests/comparativo-motor.test.mjs
// Os valores esperados são contas feitas à mão pelas tabelas da lei (LC 123, Anexos I a V; Lei 9.249; Lei 9.430;
// Leis 9.718, 10.637 e 10.833; Lei 8.212; LC 224/2025; Lei 14.973/2024; LC 214 e Res. CGSN 190/2026), escritas
// do lado de cada caso. Tolerância: R$ 0,01 por linha. Se não bater, o motor está errado, não o teste.

import { comparar as compararMotor, calcularAno as calcularAnoMotor, normalizar, testarPremissas as testarPremissasMotor, irpjCsllReal, fraseDaDecisao, excessosLc224, OBJETIVOS, regimesDoObjetivo, REGIMES, TIPOS, rotuloDoTipo, ehServico } from '../assets/js/comparativo-motor.js';
import { simular, PARTILHA_CBS_IBS_2027 } from '../assets/js/rt-motor.js';

// A CBS de 2027 das contas à mão: a referência que o TCU calculou (11,3%, CBS de 11,2%), a padrão do motor até 11/12/2026.
// Desde então a padrão é a que o Senado fixou (Resolução nº 61/2026, 10,5%), com o teste dela no fim; as contas daqui
// passam a de antes explicitamente, pra seguirem as mesmas.
const ALIQ_TCU = { cbs: 11.3 };
const comTcu = e => (e && e.pesos ? e : { aliq2027: ALIQ_TCU, ...e });
const comparar = (e, ...r) => compararMotor(comTcu(e), ...r);
const calcularAno = (e, ...r) => calcularAnoMotor(comTcu(e), ...r);
const testarPremissas = (e, ...r) => testarPremissasMotor(comTcu(e), ...r);

let falhas = 0, total = 0;
function igual(nome, esperado, obtido, tol = 0.01) {
  total++;
  const ok = obtido != null && Math.abs(esperado - obtido) <= tol;
  if (!ok) falhas++;
  console.log((ok ? '  ok ' : 'FALHA') + '  ' + nome.padEnd(58) + ' esperado ' + String(Number(esperado).toFixed(2)).padStart(13) + '  obtido ' + String(obtido == null ? 'null' : Number(obtido).toFixed(2)).padStart(13));
}
function verdade(nome, cond) {
  total++;
  if (!cond) falhas++;
  console.log((cond ? '  ok ' : 'FALHA') + '  ' + nome);
}
const item = (reg, nome) => { const i = reg.itens.find(x => x.tributo === nome); return i ? i.valor : 0; };

// ----------------------------------------------------------------------------------------------------------------
console.log('=== A · comércio, R$ 1,2 milhão, sem ST — Simples × Presumido × Real em 2026 e 2027 ===');
const A = {
  atividades: [{ tipo: 'comercio', receita: 1200000 }],
  folha: 120000, proLabore: 36000, rat: 2, fap: 1, terceiros: 5.8,
  compras: 800000, aliqCreditoIcms: 12, despesasCredito: 30000, outrasDespesas: 60000
};
const a26 = calcularAno(A, 2026);
// Simples: Anexo I, RBT12 1.200.000 (4ª faixa) → (1.200.000 × 10,70% − 22.500) ÷ 1.200.000 = 8,825% → DAS 105.900,00
igual('Simples 2026: DAS', 105900, a26.simples.das);
igual('Simples 2026: total', 105900, a26.simples.total);
// Presumido: base do IRPJ 300.000 × 8% = 24.000 por trimestre → 3.600 (sem adicional) × 4
igual('Presumido 2026: IRPJ', 14400, a26.presumido.irpj);
igual('Presumido 2026: CSLL (300.000 × 12% × 9% × 4)', 12960, a26.presumido.csll);
// ICMS: 1.200.000 × 17% = 204.000 − 800.000 × 12% = 96.000 → 108.000
igual('Presumido 2026: ICMS', 108000, item(a26.presumido, 'ICMS'));
// PIS/Cofins cumulativo sobre 1.200.000 − 204.000 de ICMS = 996.000: 6.474 + 29.880
igual('Presumido 2026: PIS', 6474, item(a26.presumido, 'PIS'));
igual('Presumido 2026: Cofins', 29880, item(a26.presumido, 'Cofins'));
// INSS: 120.000 × (20% + 2% + 5,8%) = 33.360 · pró-labore 36.000 × 20% = 7.200
igual('Presumido 2026: INSS patronal', 33360, item(a26.presumido, 'INSS patronal (CPP, RAT e terceiros)'));
igual('Presumido 2026: INSS do pró-labore', 7200, item(a26.presumido, 'INSS sobre o pró-labore (20%)'));
igual('Presumido 2026: total', 212274, a26.presumido.total);
// Real: PIS/Cofins 996.000 × 9,25% = 92.130 − (800.000 − 96.000 + 30.000) × 9,25% = 67.895 → 24.235
igual('Real 2026: PIS + Cofins', 24235, item(a26.real, 'PIS') + item(a26.real, 'Cofins'));
// lucro: 1.200.000 − 800.000 − 129.600 (folha + FGTS) − 40.560 − 36.000 − 30.000 − 60.000 − 132.235 = −28.395
igual('Real 2026: lucro', -28395, a26.real.lucro);
igual('Real 2026: IRPJ (prejuízo)', 0, a26.real.irpj);
igual('Real 2026: total', 172795, a26.real.total);
verdade('2026: Simples < Real < Presumido', a26.ordem.join(',') === 'simples,real,presumido');

const a27 = calcularAno(A, 2027);
igual('Simples 2027: DAS igual (sem ST nem monofásico)', 105900, a27.simples.das);
// CBS 11,2% + IBS 0,1% (referência do TCU 11,3, menos 0,1 ponto): débito (1.200.000 − 204.000) × 11,3% = 112.548;
// crédito (800.000 × 88% + 30.000) × 11,3% = 82.942 → 29.606 (CBS 29.344, IBS 262)
igual('Presumido 2027: CBS', 29344, item(a27.presumido, 'CBS'));
igual('Presumido 2027: IBS', 262, item(a27.presumido, 'IBS'));
igual('Presumido 2027: total (27.360 + 29.606 + 108.000 + 40.560)', 205526, a27.presumido.total);
igual('Real 2027: lucro (400.000 − 433.766)', -33766, a27.real.lucro);
igual('Real 2027: total', 178166, a27.real.total);

// ----------------------------------------------------------------------------------------------------------------
console.log('=== B · serviço do fator r com folha (Anexo III) e sem folha (Anexo V) ===');
const B = { atividades: [{ tipo: 'servico_r', receita: 600000, aliqIss: 3 }], folha: 120000, proLabore: 60000, outrasDespesas: 100000 };
const b26 = calcularAno(B, 2026);
// FS12 = 120.000 × 1,08 + 60.000 = 189.600 → r = 31,6% → Anexo III, 3ª faixa: (600.000 × 13,5% − 17.640) = 63.360
igual('Simples 2026: fator r', 0.316, b26.simples.fatorR, 0.0001);
verdade('Simples 2026: Anexo III', b26.simples.porAnexo.III > 0 && !b26.simples.porAnexo.V);
igual('Simples 2026: DAS', 63360, b26.simples.das);
// Presumido: 150.000 × 32% = 48.000 por trimestre → IRPJ 7.200 × 4 = 28.800 · CSLL 4.320 × 4 = 17.280 · PIS/Cofins 21.900
// · ISS 18.000 · INSS 120.000 × 27,8% = 33.360 + 12.000 → 131.340
igual('Presumido 2026: total', 131340, b26.presumido.total);
const C = { atividades: [{ tipo: 'servico_r', receita: 600000, aliqIss: 3 }], folha: 0, proLabore: 30000, outrasDespesas: 50000 };
const c26 = calcularAno(C, 2026);
// r = 30.000 ÷ 600.000 = 5% → Anexo V, 3ª faixa: 600.000 × 19,5% − 9.900 = 107.100
igual('Simples 2026 sem folha: DAS no Anexo V', 107100, c26.simples.das);
// Presumido: 28.800 + 17.280 + 21.900 + 18.000 + 6.000 (pró-labore) = 91.980
igual('Presumido 2026 sem folha: total', 91980, c26.presumido.total);
verdade('sem folha, o Presumido ganha do Simples', c26.melhor === 'presumido');

// ----------------------------------------------------------------------------------------------------------------
console.log('=== D · LC 224/2025: comércio de R$ 6 milhões no Presumido ===');
const D = { atividades: [{ tipo: 'comercio', receita: 6000000, aliqIcms: 17 }], compras: 4000000, folha: 600000, outrasDespesas: 300000 };
const d27 = calcularAno(D, 2027);
// por trimestre: 1.500.000 × 8% = 120.000 + excesso de 250.000 × 8% × 10% = 2.000 → 122.000:
// IRPJ 18.300 + adicional (122.000 − 60.000) × 10% = 6.200 → 24.500 × 4 = 98.000
igual('Presumido 2027: IRPJ com o aumento', 98000, d27.presumido.irpj);
// CSLL: 1.500.000 × 12% = 180.000 + 250.000 × 12% × 10% = 3.000 → 183.000 × 9% = 16.470 × 4
igual('Presumido 2027: CSLL com o aumento', 65880, d27.presumido.csll);
const d26 = calcularAno(D, 2026);
// 2026: a CSLL majorada só a partir de abril — 1º trimestre 16.200 + 3 × 16.470
igual('Presumido 2026: CSLL (aumento só de abril)', 65610, d26.presumido.csll);
const d27sem = calcularAno({ ...D, semLc224: true }, 2027);
// sem o aumento (liminar): 120.000 → 18.000 + 6.000 = 24.000 × 4 = 96.000
igual('Presumido 2027 com liminar: IRPJ', 96000, d27sem.presumido.irpj);
verdade('Simples fora do limite com R$ 6 milhões', d27.simples.disponivel === false);

// ----------------------------------------------------------------------------------------------------------------
console.log('=== E · IRPJ e CSLL do Real ===');
const e1 = irpjCsllReal(300000);
igual('IRPJ sobre lucro de 300.000 (45.000 + 6.000)', 51000, e1.irpj);
igual('CSLL sobre lucro de 300.000', 27000, e1.csll);
igual('IRPJ sobre prejuízo', 0, irpjCsllReal(-5000).irpj);

// ----------------------------------------------------------------------------------------------------------------
console.log('=== G · ST e monofásico no Simples; indústria no Anexo I em 2027 ===');
const g = calcularAno({ atividades: [{ tipo: 'comercio', receita: 1200000, pctST: 50 }] }, 2026);
// exclusão: 50% × 33,5% (fatia do ICMS na 4ª faixa) = 16,75% → 105.900 × 83,25% = 88.161,75
igual('Simples 2026 com 50% de ST', 88161.75, g.simples.das);
const h26 = calcularAno({ atividades: [{ tipo: 'comercio', receita: 1200000, pctMonofasico: 40 }] }, 2026);
const h27 = calcularAno({ atividades: [{ tipo: 'comercio', receita: 1200000, pctMonofasico: 40 }] }, 2027);
// 2026: 40% × 15,5% (PIS + Cofins na 4ª faixa) = 6,2% → 105.900 × 93,8% = 99.334,20; 2027: sem a exclusão
igual('Simples 2026 com 40% monofásico', 99334.2, h26.simples.das);
igual('Simples 2027: o monofásico acaba no DAS', 105900, h27.simples.das);
const i26 = calcularAno({ atividades: [{ tipo: 'industria', receita: 1200000 }] }, 2026);
const i27 = calcularAno({ atividades: [{ tipo: 'industria', receita: 1200000 }] }, 2027);
// Anexo II, 4ª faixa: 1.200.000 × 11,2% − 22.500 = 111.900; em 2027 vai pro Anexo I: 105.900
igual('Simples 2026: indústria no Anexo II', 111900, i26.simples.das);
igual('Simples 2027: indústria no Anexo I', 105900, i27.simples.das);
const i27z = calcularAno({ atividades: [{ tipo: 'industria', receita: 1200000, ipiMantido: true }] }, 2027);
igual('Simples 2027: IPI mantido segue no Anexo II', 111900, i27z.simples.das);

// ----------------------------------------------------------------------------------------------------------------
console.log('=== J · Anexo IV: a CPP fora do DAS ===');
const j = calcularAno({ atividades: [{ tipo: 'servico_iv', receita: 600000 }], folha: 200000, proLabore: 50000, rat: 3 }, 2026);
// 3ª faixa: 600.000 × 10,2% − 12.420 = 48.780 · CPP 200.000 × 23% + 50.000 × 20% = 56.000
igual('Simples Anexo IV: DAS', 48780, j.simples.das);
igual('Simples Anexo IV: CPP fora do DAS', 56000, item(j.simples, 'CPP fora do DAS (Anexo IV)'));
igual('Simples Anexo IV: total', 104780, j.simples.total);

// ----------------------------------------------------------------------------------------------------------------
console.log('=== K · acima do sublimite (RBT12 de R$ 4,2 milhões) ===');
const k = calcularAno({ atividades: [{ tipo: 'comercio', receita: 4200000 }], compras: 3000000 }, 2026);
// 6ª faixa do Anexo I: 4.200.000 × 19% − 378.000 = 420.000 · ICMS fora: 714.000 − 360.000 = 354.000
igual('Simples acima do sublimite: DAS (sem ICMS)', 420000, k.simples.das);
igual('Simples acima do sublimite: ICMS fora do DAS', 354000, item(k.simples, 'ICMS fora do DAS (sublimite)'));

// ----------------------------------------------------------------------------------------------------------------
console.log('=== M · desoneração da folha (CPRB) na transição ===');
const M = { atividades: [{ tipo: 'industria', receita: 10000000 }], folha: 1000000, proLabore: 120000, cprb: 1.5, rat: 2, terceiros: 5.8 };
const m26 = calcularAno(M, 2026), m27 = calcularAno(M, 2027), m28 = calcularAno(M, 2028);
// a CPP reduzida não alcança o 13º (Lei 12.546, art. 9º-A, §1º): 13º estimado em 1.000.000 ÷ 13,33 = 75.000
igual('2026: CPP 50% sem o 13º (925.000 × 20% × 0,5)', 92500, m26.presumido.inss.cpp);
igual('2026: pró-labore também reduzido (120.000 × 20% × 0,5)', 12000, m26.presumido.inss.proLabore);
igual('2026: CPRB 60% (10.000.000 × 1,5% × 0,6)', 90000, m26.presumido.inss.cprb);
igual('2027: CPP 75% sem o 13º', 138750, m27.presumido.inss.cpp);
igual('2027: pró-labore 75%', 18000, m27.presumido.inss.proLabore);
igual('2027: CPRB 40%', 60000, m27.presumido.inss.cprb);
igual('2028: CPP cheia, com o 13º', 200000, m28.presumido.inss.cpp);
igual('2028: pró-labore cheio', 24000, m28.presumido.inss.proLabore);
igual('2028: sem CPRB', 0, m28.presumido.inss.cprb);

// ----------------------------------------------------------------------------------------------------------------
console.log('=== N · projeção: crescimento e a janela do RBT12 de 2027 ===');
const N = { atividades: [{ tipo: 'comercio', receita: 1200000 }], crescimentoReceita: 10 };
const n27 = calcularAno(N, 2027);
igual('2027: receita com 10% a mais', 1320000, n27.receita);
// RBT12 de jan/2027 = dez da base anterior (1.200.000 ÷ 1,1 ÷ 12) + jan a nov da base (11 × 100.000)
// = 90.909,09 + 1.100.000 = 1.190.909,09; os meses seguintes trocam um mês da base anterior/base por um da base/2027
const nNorm = normalizar(N);
verdade('normaliza o crescimento', nNorm.crescimentoReceita === 10);
// DAS de jan/2027: 110.000 × (1.190.909,09 × 10,7% − 22.500) ÷ 1.190.909,09
const rbtJan = 1200000 / 1.1 / 12 + 11 * 100000;
const dasJan = 110000 * (rbtJan * 0.107 - 22500) / rbtJan;
verdade('DAS de 2027 maior que 12 × o de janeiro com RBT12 subindo', n27.simples.das > 12 * dasJan - 0.01);

// ----------------------------------------------------------------------------------------------------------------
console.log('=== O · a decisão e o lucro de empate do Real ===');
const cA = comparar(A);
verdade('ano da decisão: 2027', cA.anoDecisao === 2027);
verdade('melhor em 2027: Simples', cA.decisao.melhor === 'simples');
// Real 2027 sem o IRPJ/CSLL: 178.166; Presumido: 205.526 → folga 27.360 → lucro de empate 27.360 ÷ 24% = 114.000
igual('lucro em que o Real empata com o Presumido', 114000, cA.decisao.real.empate.presumido.lucro);
verdade('o Real não empata com o Simples nem com lucro zero', cA.decisao.real.empate.simples.nunca === true);
const fr = fraseDaDecisao({ ...cA, decisao: { ...cA.decisao, regimeAtual: 'presumido', economiaVsAtual: 99626 } });
verdade('a frase cita o Simples e o regime de hoje', /Simples Nacional sai mais barato/.test(fr) && /Lucro Presumido/.test(fr));
// lucro acima de 240 mil: folga 100.000 → 100.000 ÷ 24% = 416.667 > 240.000 → (100.000 + 24.000) ÷ 34% = 364.705,88
const P = { atividades: [{ tipo: 'servico', receita: 3000000, aliqIss: 3 }], folha: 400000, outrasDespesas: 1500000 };
const cP = comparar(P);
const rP = cP.anos.find(x => x.ano === 2027);
const folga = rP.presumido.total - rP.real.outros;
const esperado = folga / 0.24 <= 240000 ? folga / 0.24 : (folga + 24000) / 0.34;
igual('lucro de empate na faixa do adicional (fórmula inversa)', esperado, cP.decisao.real.empate.presumido.lucro);
const conf = irpjCsllReal(cP.decisao.real.empate.presumido.lucro);
igual('no lucro de empate, o Real custa o mesmo que o Presumido', rP.presumido.total, rP.real.outros + conf.irpj + conf.csll);

// ----------------------------------------------------------------------------------------------------------------
console.log('=== Q · premissas que mudam o resultado ===');
// comércio no limite: o crédito de ICMS decide entre Simples e regime regular
const Q = { atividades: [{ tipo: 'comercio', receita: 1200000 }], compras: 900000, folha: 60000, outrasDespesas: 150000, despesasCredito: 20000 };
const t = testarPremissas(Q, [{ campo: 'aliqCreditoIcms', valores: [7, 17], rotulo: 'crédito de ICMS das compras' }, { campo: 'rat', valores: [1, 3], rotulo: 'RAT' }]);
verdade('o teste devolve uma linha por premissa', t.length === 2 && t[0].variantes.length === 2);
verdade('o RAT não muda o resultado', t[1].muda === false);
const q17 = calcularAno({ ...Q, aliqCreditoIcms: 17 }, 2027), q7 = calcularAno({ ...Q, aliqCreditoIcms: 7 }, 2027);
verdade('o crédito de ICMS maior baixa o Presumido', q17.presumido.total < q7.presumido.total);
verdade('o teste marca "muda" quando o mais barato troca', t[0].muda === (q17.melhor !== q7.melhor || q17.melhor !== t[0].melhorBase));

// ----------------------------------------------------------------------------------------------------------------
console.log('=== S · as fronteiras do Simples pela receita do ano (revisão de 01/11/2026) ===');
// 3,3 mi em 2026 crescendo 20%: em 2027 a empresa não está impedida (2026 abaixo de 3,6 mi; em 2027 o excesso não passa de
// 20%) — o ICMS fica no DAS pela fórmula da 5ª faixa nos meses de RBT12 acima de 3,6 mi. A conta à mão da revisão dá
// 484.288,61 com a 6ª faixa de 2026 (o motor ainda não tem a de 2027; com ela, 482.638,61). Antes saía 559.717,76.
const S2 = { atividades: [{ tipo: 'comercio', receita: 3300000, aliqIcms: 17 }], crescimentoReceita: 20, compras: 2310000, aliqCreditoIcms: 12, folha: 300000, outrasDespesas: 400000 };
const s2 = calcularAno(S2, 2027);
igual('sublimite sem impedimento: o ICMS no DAS pela 5ª faixa', 484288.61, s2.simples.total);
igual('... e nada de ICMS fora do DAS', 0, item(s2.simples, 'ICMS fora do DAS (sublimite)'));
verdade('o aviso diz que não está impedida', s2.simples.avisos.some(a => /sem a empresa estar impedida/.test(a)));
// 3,5 mi no ano anterior e 4,8 mi no ano: passa de 4,32 mi (o sublimite + 20%) com novembro → impedida em dezembro
const S3 = { atividades: [{ tipo: 'comercio', receita: 4800000 }], receitaAnoAnterior: 3500000, compras: 3000000 };
const s3 = calcularAno(S3, 2026);
verdade('passou de 4,32 mi no ano: o ICMS de dezembro fora do DAS', item(s3.simples, 'ICMS fora do DAS (sublimite)') > 0 && s3.simples.avisos.some(a => /em 1 mês/.test(a)));
// 4,5 mi crescendo 10%: em 2027 o RBT12 passa de 4,8 mi em dezembro, mas o excesso do ano é de 3% — segue no Simples em
// 2027 e sai em 2028 (LC 123, art. 3º, §§9º e 9º-A)
const S4 = { atividades: [{ tipo: 'comercio', receita: 4500000 }], crescimentoReceita: 10, compras: 3000000 };
verdade('excesso de até 20%: segue no Simples no ano, com o aviso', calcularAno(S4, 2027).simples.disponivel === true && calcularAno(S4, 2027).simples.avisos.some(a => /segue no Simples até o fim do ano/.test(a)));
verdade('... e sai no ano seguinte', calcularAno(S4, 2028).simples.disponivel === false);
// 4,7 mi crescendo 40%: em 2027 a receita passa de 5,76 mi (o limite + 20%) com novembro → sai em dezembro
const S5 = calcularAno({ atividades: [{ tipo: 'comercio', receita: 4700000 }], crescimentoReceita: 40 }, 2027);
verdade('excesso acima de 20% no ano: fora do Simples, com o mês', S5.simples.disponivel === false && /a partir de dezembro/.test(S5.simples.motivo), S5.simples.motivo);

// ----------------------------------------------------------------------------------------------------------------
console.log('=== T · os casos da revisão independente (contas à mão de outro revisor, 01/11/2026) ===');
// (fora do RS: aqui, com a receita abaixo de R$ 360 mil, o Simples Gaúcho tiraria o ICMS do DAS — a seção X)
const T1 = { uf: 'SC', atividades: [{ tipo: 'comercio', receita: 300000, pctST: 30, pctMonofasico: 20, aliqIcms: 17 }], receitaAnoAnterior: 240000, crescimentoReceita: 25,
  folha: 40000, proLabore: 18000, rat: 2, fap: 1, terceiros: 5.8, compras: 190000, aliqCreditoIcms: 12, despesasCredito: 12000, outrasDespesas: 30000 };
const t26 = calcularAno(T1, 2026), t27 = calcularAno(T1, 2027);
igual('2ª faixa com ST e monofásico: Simples 2026', 13187.39, t26.simples.total);
igual('Simples 2027 (janela recuada, 3ª faixa em dezembro)', 18469.37, t27.simples.total);
// o ICMS sai da base do PIS/Cofins só da parte tributada: (300.000 − 35.700) × 80% = 211.440 × 3,65%
igual('Presumido 2026: PIS + Cofins com monofásico', 7717.56, item(t26.presumido, 'PIS') + item(t26.presumido, 'Cofins'));
igual('Presumido 2026: total', 49017.56, t26.presumido.total);
igual('Real 2026: total', 40029.24, t26.real.total);
igual('Presumido 2027: total', 59965.38, t27.presumido.total);
igual('Real 2027: total', 51415.38, t27.real.total);
const T2 = { atividades: [{ tipo: 'servico_r', receita: 2500000, aliqIss: 3 }], folha: 500000, proLabore: 85000, rat: 1, fap: 1, terceiros: 5.8, despesasCredito: 150000, outrasDespesas: 600000, crescimentoFolha: 15 };
igual('fator r de 25% (Anexo V, 5ª faixa): Simples 2026', 512900, calcularAno(T2, 2026).simples.total);
igual('2027: dezembro vai ao Anexo III pela FS12 recuada', 503438.33, calcularAno(T2, 2027).simples.total);
igual('Real 2026 (lucro de 681.625)', 651127.5, calcularAno(T2, 2026).real.total);
igual('Presumido 2027 (CBS + IBS)', 753725, calcularAno(T2, 2027).presumido.total);
igual('empate do Real com o Presumido acima de R$ 240 mil', 800000, comparar(T2).decisao.real.empate.presumido.lucro);
// LC 224 com 40% da receita no 1º trimestre: o excesso anual fica no 1º trimestre (o refazimento da IN 2.306); a CSLL de
// 2026 conta R$ 3,75 milhões a partir de abril
const q1 = 2200000 / 3, resto = 1100000 / 3;
const T3 = { atividades: [{ tipo: 'comercio', receita: 5500000, aliqIcms: 17 }], meses: [q1, q1, q1, resto, resto, resto, resto, resto, resto, resto, resto, resto],
  folha: 400000, proLabore: 60000, rat: 2, fap: 1, terceiros: 5.8, compras: 3800000, aliqCreditoIcms: 12, despesasCredito: 100000, outrasDespesas: 600000 };
igual('LC 224 sazonal: IRPJ 2026', 87000, calcularAno(T3, 2026).presumido.irpj);
igual('LC 224 sazonal: CSLL 2026 (abril a dezembro abaixo de 3,75 mi)', 59400, calcularAno(T3, 2026).presumido.csll);
igual('LC 224 sazonal: CSLL 2027', 59940, calcularAno(T3, 2027).presumido.csll);
igual('Presumido 2026: total', 915222.5, calcularAno(T3, 2026).presumido.total);
const ex = excessosLc224([2200000, 1100000, 1100000, 1100000], 0);
verdade('o excesso do ano (500 mil) fica no 1º trimestre', ex.join(',') === '500000,0,0,0', ex);
verdade('a CSLL de 2026 começa em abril', excessosLc224([2200000, 1100000, 1100000, 1100000], 1).every(v => v === 0));
// o IPI de 2026 da indústria no Presumido e no Real
const ipi = calcularAno({ atividades: [{ tipo: 'industria', receita: 1200000, aliqIpi: 5 }] }, 2026);
igual('IPI de 2026 no Presumido (5% da receita)', 60000, item(ipi.presumido, 'IPI'));
verdade('em 2027 o IPI é zero', !calcularAno({ atividades: [{ tipo: 'industria', receita: 1200000, aliqIpi: 5 }] }, 2027).presumido.itens.some(x => x.tributo === 'IPI'));

// ----------------------------------------------------------------------------------------------------------------
console.log('=== U · a redução do ICMS: no DAS (o "percentual de redução" do PGDAS) e no regime geral (base reduzida) ===');
// Simples, Anexo I, RBT12 constante de 2.000.000 (5ª faixa): (2.000.000 × 14,30% − 87.300) ÷ 2.000.000 = 9,935% → 198.700
// pela tabela. 10% da receita com ST e monofásica, 40% de redução no ICMS do resto: sai 33,5% × (10% + 90% × 40%) =
// 15,41% e, em 2026, 10% × 15,5% (PIS + Cofins) = 1,55% → 198.700 × 83,04% = 165.000,48. Sem a redução: 33,5% × 10% =
// 3,35% → 198.700 × 95,10% = 188.963,70. Em 2027 o monofásico não sai: 198.700 × 84,59% = 168.080,33.
const U1 = { atividades: [{ tipo: 'comercio', receita: 2000000, pctST: 10, pctMonofasico: 10, redIcmsSimples: 40 }], receitaAnoAnterior: 2000000 };
igual('DAS com 40% de redução do ICMS (2026)', 165000.48, calcularAno(U1, 2026).simples.das);
igual('DAS sem a redução (2026)', 188963.70, calcularAno({ ...U1, atividades: [{ ...U1.atividades[0], redIcmsSimples: 0 }] }, 2026).simples.das);
igual('DAS com a redução em 2027 (sem a exclusão do monofásico)', 168080.33, calcularAno(U1, 2027).simples.das);
// regime geral, a refeição no RS: 12% com a base a 60% (RICMS-RS, Livro I, art. 23, VI) e o crédito proporcional (art. 33, IV):
// débito 2.000.000 × 90% (sem ST) × 60% × 12% = 129.600 · crédito 1.000.000 × 90% × 12% × 60% = 64.800 → ICMS 64.800.
// PIS/Cofins cumulativo sobre 2.000.000 − 129.600 = 1.870.400: 12.157,60 + 56.112,00
const U2 = { atividades: [{ tipo: 'comercio', receita: 2000000, pctST: 10, aliqIcms: 12, redIcms: 40 }], compras: 1000000, aliqCreditoIcms: 12 };
const u2 = calcularAno(U2, 2026);
igual('ICMS com a base a 60% e o crédito proporcional', 64800, item(u2.presumido, 'ICMS'));
igual('PIS sobre a receita menos o ICMS da base reduzida', 12157.60, item(u2.presumido, 'PIS'));
igual('Cofins sobre a receita menos o ICMS da base reduzida', 56112.00, item(u2.presumido, 'Cofins'));
// duas atividades: 1.000.000 a 12% com base a 60% + 1.000.000 a 17% cheia → débito 72.000 + 170.000 = 242.000; o crédito
// cai na proporção da base: (600.000 + 1.000.000) ÷ 2.000.000 = 80% → 1.000.000 × 12% × 80% = 96.000 → ICMS 146.000
const U3 = { atividades: [{ tipo: 'comercio', receita: 1000000, aliqIcms: 12, redIcms: 40 }, { tipo: 'comercio', receita: 1000000, aliqIcms: 17 }], compras: 1000000, aliqCreditoIcms: 12 };
igual('duas atividades: o crédito rateado pela base de cada uma', 146000, item(calcularAno(U3, 2026).presumido, 'ICMS'));
verdade('serviço não tem redução de ICMS', normalizar({ atividades: [{ tipo: 'servico', receita: 1000, redIcms: 40, redIcmsSimples: 40 }] }).atividades[0].redIcms === 0);

// ----------------------------------------------------------------------------------------------------------------
console.log('=== V · a receita global: as outras empresas dos mesmos sócios (LC 123, art. 3º, §4º, III e IV) ===');
// 2.500.000 + 2.500.000 no ano anterior = 5.000.000 > 4.800.000 → fora do Simples o ano todo
const V1 = comparar({ atividades: [{ tipo: 'comercio', receita: 2500000 }], grupo: [{ nome: 'OUTRA', receita: 2500000 }] });
verdade('a soma do ano anterior passou de 4,8 milhões: Simples fora em todos os anos', V1.anos.every(r => r.simples.disponivel === false) && /§4º/.test(V1.anos[0].simples.motivo));
// 2.400.000 + 2.350.000 = 4.750.000: dentro, com a folga de 50.000
const V2 = { atividades: [{ tipo: 'comercio', receita: 2400000 }], grupo: [{ nome: 'OUTRA', receita: 2350000 }] };
const v2 = calcularAno(V2, 2026);
verdade('4,75 milhões somadas: Simples disponível, com o aviso da folga de R$ 50.000,00', v2.simples.disponivel && v2.simples.avisos.some(a => /folga é de R\$\s50\.000,00/.test(a)));
// crescendo 10%: 2027 soma 5.225.000 e passa em dezembro → 2027 inteiro no Simples (a exclusão vale do mês seguinte, em
// 2028) e 2028 fora (o ano anterior passou)
const v3 = comparar({ ...V2, crescimentoReceita: 10 });
verdade('passa em dezembro de 2027: 2027 no Simples, 2028 fora', v3.anos.find(r => r.ano === 2027).simples.disponivel === true && v3.anos.find(r => r.ano === 2028).simples.disponivel === false);
// crescendo 40%: 2027 soma 6.650.000, 554.166,67 por mês → até setembro 4.987.500 > 4.800.000 → fora a partir de outubro,
// sem a tolerância de 20%, que é só do excesso da própria receita (LC 123, art. 3º, §6º; Res. CGSN 140, art. 81, II, "c")
const v4 = calcularAno({ ...V2, crescimentoReceita: 40 }, 2027);
verdade('passa em setembro: fora a partir de outubro, sem a tolerância', v4.simples.disponivel === false && /setembro/.test(v4.simples.motivo) && /a partir de outubro/.test(v4.simples.motivo));
verdade('sem outras empresas, nenhum aviso de soma', !calcularAno({ atividades: [{ tipo: 'comercio', receita: 2400000 }] }, 2026).simples.avisos.some(a => /folga/.test(a)));
verdade('o aviso da soma: depois da saída, a receita dela segue somando enquanto for ME ou EPP (inciso III)', v2.simples.avisos.some(a => /enquanto ela for ME ou EPP/.test(a) && /III a V/.test(a)));

// ----------------------------------------------------------------------------------------------------------------
console.log('=== W · o RDA dos bares e restaurantes do RS (RICMS-RS, Livro I, art. 38-A) ===');
// restaurante de 3 milhões, 10% com ST, 12% com a base a 60%; compras de 1.050.000 a 12% (10% com ST, como as vendas).
// Débito e crédito: 3.000.000 × 90% × 60% × 12% = 194.400 − 1.050.000 × 90% × 12% × 60% = 68.040 → 126.360.
// RDA: 3,5% de todas as vendas de mercadoria, as com ST também: 105.000, sem crédito → o mais barato.
const W1 = { atividades: [{ tipo: 'comercio', receita: 3000000, pctST: 10, aliqIcms: 12, redIcms: 40 }], compras: 1050000, aliqCreditoIcms: 12, rda: 'melhor' };
const w1 = calcularAno(W1, 2026);
igual('RDA mais barato: o ICMS do Presumido', 105000, item(w1.presumido, 'ICMS'));
igual('... e o do Real', 105000, item(w1.real, 'ICMS'));
// PIS/Cofins cumulativo sobre a receita menos o ICMS do RDA (3,5% de tudo): 2.895.000 × 0,65% e × 3%
igual('PIS sobre a receita menos o ICMS do RDA', 18817.50, item(w1.presumido, 'PIS'));
igual('Cofins sobre a receita menos o ICMS do RDA', 86850, item(w1.presumido, 'Cofins'));
verdade('o aviso diz que a conta usou o RDA e quanto ficou a menos', w1.presumido.avisos.some(a => /RDA dos bares e restaurantes, o mais barato/.test(a) && /21\.360,00 a menos/.test(a)));
igual('sem o RDA: o débito e crédito', 126360, item(calcularAno({ ...W1, rda: null }, 2026).presumido, 'ICMS'));
// compras de 2.500.000: crédito 2.500.000 × 90% × 12% × 60% = 162.000 → débito e crédito 32.400, abaixo do RDA
const W2 = { ...W1, compras: 2500000 };
igual('débito e crédito mais barato: a conta fica com ele', 32400, item(calcularAno(W2, 2026).presumido, 'ICMS'));
igual('optante do RDA: 3,5% mesmo assim', 105000, item(calcularAno({ ...W2, rda: 'sim' }, 2026).presumido, 'ICMS'));
verdade('o aviso diz quanto o RDA daria', calcularAno(W2, 2026).presumido.avisos.some(a => /daria R\$\s105\.000,00/.test(a)));
// o Real: o PIS/Cofins não credita o ICMS que incidiu nas compras, antes do estorno da base reduzida (Lei 14.592/2023):
// débito (3.000.000 − 194.400) × 9,25% = 259.518 · crédito (2.500.000 − 270.000) × 9,25% = 206.275 → 53.243
const w2r = calcularAno({ ...W2, rda: null }, 2026).real;
igual('Real: PIS + Cofins sem o ICMS das compras de antes do estorno', 53243, item(w2r, 'PIS') + item(w2r, 'Cofins'));
verdade('o RDA não vale no Simples', calcularAno(W1, 2026).simples.itens.every(x => !/RDA/.test(x.tributo)) && !calcularAno(W1, 2026).simples.avisos.some(a => /RDA/.test(a)));

// ----------------------------------------------------------------------------------------------------------------
console.log('=== X · o Simples Gaúcho: abaixo de R$ 360 mil em 12 meses, o ICMS do DAS é isento no RS ===');
// o T1 no RS: 2026 com o RBT12 de 240.000 a 295.000 (2ª faixa) o ano todo — a fatia do ICMS (34%) sai inteira, e não só a
// da revenda com ST: Σ 25.000 × (7,3% − 5.940 ÷ RBT12) = 15.210,38 × (1 − 34% − 20% × 15,5%) = 9.567,33
const X1 = { ...T1, uf: 'RS' };
igual('2026: o ICMS do DAS isento (12 meses)', 9567.33, calcularAno(X1, 2026).simples.total);
verdade('o aviso do Simples Gaúcho', calcularAno(X1, 2026).simples.avisos.some(a => /Simples Gaúcho/.test(a) && /todos os meses/.test(a)));
// 2027: o RBT12 passa de 360.000 em dezembro (362.500): isento de janeiro a novembro, dezembro com o ICMS (contas à mão)
igual('2027: isento até novembro, dezembro com o ICMS', 13997.27, calcularAno(X1, 2027).simples.total);
verdade('sem a UF, a conta supõe o RS', Math.abs(calcularAno({ ...T1, uf: null }, 2026).simples.total - 9567.33) < 0.01);
// a isenção não soma com a redução da refeição: 240.000 no Anexo I, 2ª faixa → 11.580 de DAS pela tabela; no RS sai a
// fatia inteira do ICMS (34%): 7.642,80; fora do RS, a redução de 40% na fatia: 11.580 × (1 − 13,6%) = 10.005,12
const X2 = { atividades: [{ tipo: 'comercio', receita: 240000, aliqIcms: 12, redIcmsSimples: 40 }], receitaAnoAnterior: 240000 };
igual('restaurante pequeno no RS: a isenção, sem somar a redução', 7642.80, calcularAno({ ...X2, uf: 'RS' }, 2026).simples.das);
igual('fora do RS: só a redução de 40%', 10005.12, calcularAno({ ...X2, uf: 'SC' }, 2026).simples.das);

// ----------------------------------------------------------------------------------------------------------------
console.log('=== Y · LC 224: o excesso do ano rateado na proporção do excesso de cada trimestre (IN 2.305, art. 15, §5º, II) ===');
// 2,0 + 2,0 + 0,5 + 0,6 milhões: os trimestres pagaram 750 mil de excesso cada um nos dois primeiros (1,5 milhão); o
// excesso do ano é 100 mil → 1/15 de cada: 50 mil e 50 mil (antes, os 100 mil iam todos pro 1º)
verdade('rateio proporcional: 50 mil + 50 mil', excessosLc224([2000000, 2000000, 500000, 600000], 0).map(v => Math.round(v)).join(',') === '50000,50000,0,0');
// o excesso do ano maior que o dos trimestres anteriores: o último fica com a diferença (inciso III)
verdade('o último trimestre fica com a diferença', excessosLc224([1000000, 1000000, 1500000, 2500000], 0).map(v => Math.round(v)).join(',') === '0,0,0,1000000');

// ----------------------------------------------------------------------------------------------------------------
console.log('=== R · entradas inválidas ===');
let erro = null;
try { comparar({ atividades: [] }); } catch (e) { erro = e.message; }
verdade('sem receita: erro em português', /receita/.test(erro || ''));
erro = null;
try { comparar({ atividades: [{ tipo: 'comercio', receita: 1000 }], mix: { cheia: 50, red60: 20 } }); } catch (e) { erro = e.message; }
verdade('mix que não soma 100: erro', /mix/.test(erro || ''));

// ----------------------------------------------------------------------------------------------------------------
{
console.log('=== S · qual comparativo: só o Presumido contra o Real (11/11/2026) ===');
// desde 28/12/2026 (a Thalia, pelo Samuel), também o Simples contra um só dos outros dois
verdade('os comparativos e os regimes de cada um', Object.keys(OBJETIVOS).join() === 'simples_presumido,simples_real,presumido_real,todos' && regimesDoObjetivo('presumido_real').join() === 'presumido,real'
  && regimesDoObjetivo('simples_presumido').join() === 'simples,presumido' && regimesDoObjetivo('simples_real').join() === 'simples,real'
  && regimesDoObjetivo('todos').join() === REGIMES.join() && regimesDoObjetivo('qualquer').join() === REGIMES.join() && regimesDoObjetivo(null).join() === REGIMES.join());
// o nome da atividade (11/11/2026): com o Simples na comparação, o serviço leva o anexo; só com o Presumido e o Real, é "Serviços"
verdade('o nome da atividade com o Simples na comparação: o do tipo, com o anexo', Object.keys(TIPOS).every(k => rotuloDoTipo(k) === TIPOS[k].rotulo && rotuloDoTipo(k, true) === TIPOS[k].rotulo));
verdade('sem o Simples: os três serviços são "Serviços"; comércio e indústria, iguais', ['servico', 'servico_r', 'servico_iv'].every(k => rotuloDoTipo(k, false) === 'Serviços' && ehServico(k))
  && rotuloDoTipo('comercio', false) === TIPOS.comercio.rotulo && rotuloDoTipo('industria', false) === 'Indústria' && !ehServico('comercio') && !ehServico('industria') && !ehServico(null)
  && !Object.keys(TIPOS).some(k => /anexo|fator r|simples/i.test(rotuloDoTipo(k, false))));
verdade('tipo que não existe: sem nome', rotuloDoTipo('constructor') === '' && rotuloDoTipo(null, false) === '' && rotuloDoTipo('__proto__', false) === '');
verdade('sem dizer os regimes, os três (como antes)', normalizar({ atividades: [{ tipo: 'comercio', receita: 1000 }] }).regimes.join() === REGIMES.join());
// comércio do Presumido, R$ 1 milhão, compras de R$ 500 mil (ICMS 17% nas vendas, crédito de 12% das compras), sem folha
const S = { atividades: [{ tipo: 'comercio', receita: 1000000, aliqIcms: 17 }], compras: 500000, aliqCreditoIcms: 12, regimeAtual: 'presumido', regimes: ['presumido', 'real'] };
const cS = comparar(S), s26 = cS.anos[0], s27 = cS.anos[1];
verdade('o Simples fica fora da comparação: sem conta, e não "fora do limite"', s27.simples.disponivel === false && s27.simples.fora === true && s27.simples.total === null && s27.simples.itens.length === 0);
verdade('o mais barato e a ordem só entre os dois', s27.ordem.join() === [...s27.ordem].filter(g => g !== 'simples').join() && s27.ordem.length === 2 && !('simples' in cS.decisao.real.empate));
verdade('a frase não fala do Simples', !/Simples/.test(fraseDaDecisao(cS)));
const tS = testarPremissas(S, [{ campo: 'aliqCreditoIcms', valores: [7, 17], rotulo: 'o crédito de ICMS das compras' }])[0];
verdade('nos testes das premissas, o Simples segue sem conta', tS.variantes.every(v => v.totais.simples === null && v.totais.presumido > 0 && v.totais.real > 0));
// 2026: ICMS 17% × 1.000.000 − 12% × 500.000 = 110.000; PIS/Cofins do Presumido 3,65% × (1.000.000 − 170.000) = 30.295
igual('S Presumido 2026: PIS + Cofins (3,65% sem o ICMS na base)', 30295, item(s26.presumido, 'PIS') + item(s26.presumido, 'Cofins'));
igual('S Presumido 2026: ICMS', 110000, item(s26.presumido, 'ICMS'));
// o lucro estimado do Real: 1.000.000 − 500.000 − ICMS 110.000 − PIS/Cofins do Real [9,25% × 830.000 − 9,25% × (500.000 − 60.000)] 36.075
igual('S Real 2026: lucro estimado', 353925, s26.real.lucro);
verdade('S sem o lucro da contabilidade: estimado, sem a troca', s26.real.lucroInformado === false && s26.real.trocaTributos === null && cS.decisao.real.informado === false);

console.log('=== T · o lucro do Real pela contabilidade (a DRE) ===');
// a DRE do Presumido dá R$ 100.000 antes do IRPJ e da CSLL. Ela já descontou os tributos de hoje: PIS/Cofins 30.295 + ICMS
// 110.000 = 140.295. No Real de 2026: PIS/Cofins 36.075 + ICMS 110.000 = 146.075. A troca: 140.295 − 146.075 = −5.780
const cT = comparar({ ...S, lucroContabil: 100000 }), t26 = cT.anos[0], t27 = cT.anos[1];
igual('T Real 2026: a troca dos tributos de hoje pelos do Real', -5780, t26.real.trocaTributos);
igual('T Real 2026: lucro = 100.000 − 5.780', 94220, t26.real.lucro);
igual('T Real 2026: IRPJ 15%', 14133, item(t26.real, 'IRPJ'));
igual('T Real 2026: CSLL 9%', 8479.8, item(t26.real, 'CSLL'));
verdade('T o lucro estimado fica guardado, e a conta diz que o lucro é o informado', Math.abs(t26.real.lucroEstimado - 353925) < 0.01 && t26.real.lucroInformado === true && cT.decisao.real.informado === true && Math.abs(cT.decisao.real.estimado - t27.real.lucroEstimado) < 0.01);
// 2027: sai o PIS/Cofins e entra a CBS/IBS, igual nos dois regimes — CBS 11,2% × (830.000 − 440.000) = 43.680; IBS 0,1% = 390.
// Os tributos do Real que não são IR: 110.000 + 44.070 = 154.070. A troca: 140.295 − 154.070 = −13.775; lucro = 86.225
igual('T Real 2027: CBS + IBS (iguais aos do Presumido)', 44070, item(t27.real, 'CBS') + item(t27.real, 'IBS'));
igual('T Presumido 2027: CBS + IBS', 44070, item(t27.presumido, 'CBS') + item(t27.presumido, 'IBS'));
igual('T Real 2027: a troca', -13775, t27.real.trocaTributos);
igual('T Real 2027: lucro', 86225, t27.real.lucro);
igual('T Real 2027: IRPJ + CSLL (24% de 86.225)', 20694, t27.real.irpj + t27.real.csll);
// o Presumido de 2027: IRPJ 15% × 8% × 1.000.000 = 12.000; CSLL 9% × 12% × 1.000.000 = 10.800
igual('T Presumido 2027: IRPJ + CSLL', 22800, t27.presumido.irpj + t27.presumido.csll);
igual('T em 2027 a diferença entre os dois é só o IRPJ e a CSLL: 22.800 − 20.694', 2106, t27.presumido.total - t27.real.total);
verdade('T o Real sai mais barato em 2027', cT.decisao.melhor === 'real' && cT.decisao.segundo === 'presumido' && Math.abs(cT.decisao.diferenca - 2106) < 0.01);
// o empate: 24% × L = 22.800 → L = 95.000
igual('T o lucro em que o Real empata com o Presumido em 2027', 95000, cT.decisao.real.empate.presumido.lucro);
verdade('T o aviso diz de onde veio o lucro e o que fica fora', cT.avisos.some(a => /^O lucro do Real parte do lucro da contabilidade \(R\$\s100\.000,00 nos 12 meses\), trocando os tributos de hoje pelos do Real\. Fora da conta: a compensação de prejuízo fiscal/.test(a))
  && !cT.avisos.some(a => /lucro estimado|outras despesas/.test(a)));
// as adições menos as exclusões somam no lucro
igual('T com R$ 10.000 de adições: lucro de 2027', 96225, comparar({ ...S, lucroContabil: 100000, ajustesLalur: 10000 }).anos[1].real.lucro);
// prejuízo na contabilidade: sem IRPJ nem CSLL
const cPrej = comparar({ ...S, lucroContabil: -50000 });
verdade('T prejuízo na DRE: sem IRPJ e CSLL no Real, com o aviso', cPrej.anos[1].real.irpj === 0 && cPrej.anos[1].real.csll === 0 && cPrej.anos[1].real.lucro < 0 && cPrej.anos[1].real.avisos.some(a => /^Prejuízo de /.test(a)));
// A DRE de só uma parte dos 12 meses (11/11/2026: a contabilidade feita até julho, a receita até setembro): o lucro vai aos
// 12 meses pelo lucroFator, a receita dos 12 meses ÷ a dos meses da DRE. R$ 80.000 em 10 de 12 meses iguais: fator 1,2 →
// R$ 96.000; em 2027, 96.000 − 13.775 da troca = 82.225; em 2026, 96.000 − 5.780 = 90.220
const cF = comparar({ ...S, lucroContabil: 80000, lucroFator: 1.2 });
igual('T a DRE de 10 dos 12 meses: o lucro de 2026, levado aos 12 pela receita', 90220, cF.anos[0].real.lucro);
igual('T a DRE de 10 dos 12 meses: o lucro de 2027', 82225, cF.anos[1].real.lucro);
igual('T a troca dos tributos não muda com o fator', -13775, cF.anos[1].real.trocaTributos);
igual('T decisao.real.doze: o lucro da contabilidade nos 12 meses', 96000, cF.decisao.real.doze);
verdade('T sem o lucro, doze é nulo; com a DRE dos 12 meses, é ela (com os ajustes)', cS.decisao.real.doze === null && cT.decisao.real.doze === 100000 && comparar({ ...S, lucroContabil: 100000, ajustesLalur: 10000 }).decisao.real.doze === 110000);
verdade('T o aviso diz o que foi informado e o que a conta usou', cF.avisos.some(a => /^O lucro do Real parte do lucro da contabilidade \(R\$\s80\.000,00 na DRE: R\$\s96\.000,00 nos 12 meses, pela receita\), trocando os tributos de hoje pelos do Real\./.test(a)));
// os ajustes são do mesmo período da DRE: vão aos 12 meses junto — (80.000 + 5.000) × 1,2 = 102.000 − 13.775
igual('T os ajustes do período vão junto', 88225, comparar({ ...S, lucroContabil: 80000, ajustesLalur: 5000, lucroFator: 1.2 }).anos[1].real.lucro);
verdade('T o fator fora do que faz sentido não quebra a conta: sem ele, zero ou negativo é 1; o absurdo é contido', normalizar({ ...S, lucroContabil: 1 }).lucroFator === 1 && normalizar({ ...S, lucroContabil: 1, lucroFator: 0 }).lucroFator === 1
  && normalizar({ ...S, lucroContabil: 1, lucroFator: -3 }).lucroFator === 1 && normalizar({ ...S, lucroContabil: 1, lucroFator: 'x' }).lucroFator === 1 && normalizar({ ...S, lucroContabil: 1, lucroFator: 500 }).lucroFator === 24);
// sem o lucro informado, o fator não mexe em nada (a estimativa é a mesma)
igual('T sem o lucro da contabilidade, o fator não muda a estimativa', s26.real.lucro, comparar({ ...S, lucroFator: 1.2 }).anos[0].real.lucro);
// o zero informado é lucro zero, não "vazio"
verdade('T o zero informado vale (lucro zero na DRE)', comparar({ ...S, lucroContabil: 0 }).anos[0].real.lucroInformado === true && normalizar({ ...S, lucroContabil: '' }).lucroContabil === null && normalizar({ ...S, lucroContabil: null }).lucroContabil === null);
// o regime de hoje é o Real: a DRE já é a do Real — em 2026 o lucro entra como veio; em 2027 troca o PIS/Cofins pela CBS/IBS
const cR = comparar({ ...S, regimeAtual: 'real', lucroContabil: 100000 });
igual('T hoje no Real: em 2026 a troca é zero', 0, cR.anos[0].real.trocaTributos);
igual('T hoje no Real: o lucro de 2026 é o da DRE', 100000, cR.anos[0].real.lucro);
igual('T hoje no Real: em 2027, 146.075 − 154.070', -7995, cR.anos[1].real.trocaTributos);
// o regime de hoje é o Simples: sai o DAS inteiro (e o que ele paga fora) e entram os tributos do Real
const cSi = comparar({ ...S, regimes: REGIMES, regimeAtual: 'simples', lucroContabil: 100000 });
igual('T hoje no Simples: a troca de 2026 é o Simples inteiro menos os tributos do Real que não são IR', cSi.anos[0].simples.total - 146075, cSi.anos[0].real.trocaTributos);
igual('T hoje no Simples: o lucro de 2026', 100000 + cSi.anos[0].simples.total - 146075, cSi.anos[0].real.lucro);
// sem o regime de hoje: o lucro entra como veio, com o aviso
const cN = comparar({ ...S, regimeAtual: null, lucroContabil: 100000 });
verdade('T sem o regime de hoje: o lucro entra como veio, sem a troca, com o aviso', cN.anos[1].real.lucro === 100000 && cN.anos[1].real.trocaTributos === null && cN.anos[1].real.avisos.some(a => /^Sem o regime de hoje, o lucro da contabilidade entrou como veio/.test(a)));
// hoje no Simples, mas com a receita acima do limite: a conta do Simples da base não fecha, e a troca não tem de onde sair
const cLim = comparar({ atividades: [{ tipo: 'comercio', receita: 6000000, aliqIcms: 17 }], compras: 3000000, regimeAtual: 'simples', lucroContabil: 300000, regimes: ['presumido', 'real'] });
verdade('T hoje no Simples acima do limite: o lucro entra como veio, com o aviso próprio', cLim.anos[0].real.lucro === 300000 && cLim.anos[0].real.trocaTributos === null
  && cLim.anos[0].real.avisos.some(a => /^A conta do Simples dos 12 meses não fecha \(a receita passa do limite\): o lucro da contabilidade entrou como veio/.test(a)));
// com crescimento: o lucro cresce com a receita; a folha que não cresce no mesmo ritmo entra pela diferença.
// folha de 100.000, receita +10% ao ano, folha sem crescimento: em 2027 a DRE × 1,1 teria descontado 10% a mais de folha
// com o FGTS (10.000 × 1,08 = 10.800), que volta pro lucro
const G = { ...S, folha: 100000, lucroContabil: 100000, crescimentoReceita: 10, crescimentoFolha: 0 };
const g27 = comparar(G).anos[1];
igual('T com crescimento: lucro de 2027 = 100.000 × 1,1 + a troca + 10.800', 110000 + g27.real.trocaTributos + 10800, g27.real.lucro);
verdade('T com crescimento, a troca usa os tributos de hoje × 1,1', Math.abs(g27.real.trocaTributos - ((comparar(G).anos[0].presumido.total - comparar(G).anos[0].presumido.irpj - comparar(G).anos[0].presumido.csll) * 1.1 - g27.real.outros)) < 0.01);

console.log('=== U · o lucro estimado que não serve ===');
// as compras, as despesas com nota e a folha passam da receita: a empresa formou estoque, investiu ou teve prejuízo
const U = { atividades: [{ tipo: 'industria', receita: 600000, aliqIcms: 17 }], compras: 850000, despesasCredito: 300000, proLabore: 20000, regimeAtual: 'presumido', regimes: ['presumido', 'real'] };
const cU = comparar(U);
verdade('U o aviso: os custos passam da receita, e o lucro estimado não serve pra decidir', cU.avisos.some(a => /^As compras, as despesas com nota e a folha somam R\$\s1\.170\.000,00, mais que a receita de R\$\s600\.000,00: a empresa formou estoque, investiu ou teve prejuízo\. O lucro estimado do Real não serve pra decidir — informe o lucro da contabilidade/.test(a)));
verdade('U sem o aviso das outras despesas (o problema é outro)', !cU.avisos.some(a => /^Sem as outras despesas/.test(a)));
verdade('U com o lucro da contabilidade, o aviso some', !comparar({ ...U, lucroContabil: 30000 }).avisos.some(a => /não serve pra decidir/.test(a)));
verdade('U a indústria sem o Simples na comparação: o aviso do IPI não fala do DAS nem do Anexo I', cU.avisos.some(a => /^Indústria: em 2026 o IPI do Presumido e do Real é o informado na atividade; em 2027 vira zero/.test(a) && !/Simples|Anexo I/.test(a))
  && comparar({ ...U, regimes: REGIMES }).avisos.some(a => /no Simples ele está no DAS/.test(a) && /passa ao Anexo I/.test(a)));
verdade('U com custos abaixo da receita e sem as outras despesas: o aviso de sempre', comparar({ ...S }).avisos.some(a => /^Sem as outras despesas/.test(a)));

console.log('=== Z · a venda com alíquota zero de PIS/Cofins (Lei 10.925/2004), separada da revenda monofásica, e a LC 224 ===');
// DA CESTA BÁSICA NACIONAL (LC 214, Anexos I e XV: a LC 224 não alcança). Toda a venda com alíquota zero: o PIS/Cofins de
// 2026 zera no Presumido e no Real (a compra também veio sem PIS/Cofins, sem crédito); o ICMS não muda
const Z = { ...S, atividades: [{ ...S.atividades[0], pctAliqZero: 100, aliqZeroCesta: true }] };
const cZ = comparar(Z), z26 = cZ.anos[0], z27 = cZ.anos[1];
igual('Z da cesta básica: Presumido 2026, PIS + Cofins zerados', 0, item(z26.presumido, 'PIS') + item(z26.presumido, 'Cofins'));
igual('Z da cesta básica: Real 2026, PIS + Cofins zerados', 0, item(z26.real, 'PIS') + item(z26.real, 'Cofins'));
igual('Z o ICMS não muda', 110000, item(z26.presumido, 'ICMS'));
// o lucro estimado do Real em 2026: 1.000.000 − 500.000 − 110.000 de ICMS = 390.000
igual('Z da cesta básica: Real 2026, lucro estimado sem o PIS/Cofins', 390000, z26.real.lucro);
// 2027: a CBS e o IBS não dependem da alíquota zero de hoje — 44.070, como na base
igual('Z 2027: CBS + IBS iguais aos da base', 44070, item(z27.presumido, 'CBS') + item(z27.presumido, 'IBS'));
igual('Z 2027: o Presumido não muda (o PIS/Cofins já acabou)', s27.presumido.total, z27.presumido.total);
// metade com alíquota zero: a base é (1.000.000 − 170.000) × 50% = 415.000 → Presumido 3,65% = 15.147,50
const cZm = comparar({ ...S, atividades: [{ ...S.atividades[0], pctAliqZero: 50, aliqZeroCesta: true }] });
igual('Z da cesta básica, metade: PIS + Cofins do Presumido', 15147.5, item(cZm.anos[0].presumido, 'PIS') + item(cZm.anos[0].presumido, 'Cofins'));
// no Real: débito 9,25% × 415.000 = 38.387,50; crédito 9,25% × (500.000 − 60.000 de ICMS) × 50% = 20.350 → 18.037,50
igual('Z da cesta básica, metade: PIS + Cofins do Real', 18037.5, item(cZm.anos[0].real, 'PIS') + item(cZm.anos[0].real, 'Cofins'));
// com a DRE (R$ 100.000): os tributos de hoje são só o ICMS (110.000). Em 2026 o Real também só tem o ICMS: a troca é zero.
// Em 2027 entra a CBS/IBS: 110.000 − 154.070 = −44.070 → lucro de 55.930 → IRPJ + CSLL de 24% = 13.423,20
const cZd = comparar({ ...Z, lucroContabil: 100000 });
igual('Z da cesta básica, com a DRE: a troca de 2026 é zero', 0, cZd.anos[0].real.trocaTributos);
igual('Z da cesta básica, com a DRE: a troca de 2027', -44070, cZd.anos[1].real.trocaTributos);
igual('Z da cesta básica, com a DRE: o lucro do Real de 2027', 55930, cZd.anos[1].real.lucro);
igual('Z da cesta básica, com a DRE: IRPJ + CSLL do Real de 2027 (24% de 55.930)', 13423.2, cZd.anos[1].real.irpj + cZd.anos[1].real.csll);

// FORA DA CESTA BÁSICA NACIONAL (o padrão: o óleo vegetal, a higiene…): desde 01/04/2026 a alíquota zero paga 10% da
// alíquota padrão (LC 224/2025, art. 4º, §4º, I) — de abril a dezembro, 9 dos 12 meses de receita igual
const L = { ...S, atividades: [{ ...S.atividades[0], pctAliqZero: 100 }] };
const cL = comparar(L), l26 = cL.anos[0], l27 = cL.anos[1];
// Presumido: PIS 0,065% × 830.000 × 9/12 = 404,625; Cofins 0,3% × 830.000 × 9/12 = 1.867,50
igual('Z LC 224: Presumido 2026, PIS de 0,065% de abril a dezembro', 404.63, item(l26.presumido, 'PIS'));
igual('Z LC 224: Presumido 2026, Cofins de 0,3% de abril a dezembro', 1867.5, item(l26.presumido, 'Cofins'));
// Real: 0,925% × 830.000 × 9/12 = 5.758,125, sem crédito (a compra veio sem PIS/Cofins e não há despesa com crédito)
igual('Z LC 224: Real 2026, PIS + Cofins de 0,925% de abril a dezembro', 5758.13, item(l26.real, 'PIS') + item(l26.real, 'Cofins'));
// o lucro estimado do Real em 2026: 1.000.000 − 500.000 − 110.000 − 5.758,125 = 384.241,875
igual('Z LC 224: Real 2026, lucro estimado', 384241.88, l26.real.lucro);
igual('Z LC 224: em 2027 nada muda (o PIS/Cofins acabou)', s27.presumido.total, l27.presumido.total);
// metade com alíquota zero: 15.147,50 da parte tributada + 0,365% × 415.000 × 9/12 = 1.136,0625 → 16.283,5625
const cLm = comparar({ ...S, atividades: [{ ...S.atividades[0], pctAliqZero: 50 }] });
igual('Z LC 224, metade: PIS + Cofins do Presumido', 16283.56, item(cLm.anos[0].presumido, 'PIS') + item(cLm.anos[0].presumido, 'Cofins'));
// no Real: débito 38.387,50 + 0,925% × 415.000 × 9/12 = 2.879,0625; crédito 20.350 → 20.916,5625
igual('Z LC 224, metade: PIS + Cofins do Real', 20916.56, item(cLm.anos[0].real, 'PIS') + item(cLm.anos[0].real, 'Cofins'));
// com a revenda monofásica junto: 30% + 50% = 80% sem o PIS/Cofins cheio → 3,65% × 830.000 × 20% = 6.059; a LC 224 pega
// só os 50% com alíquota zero (a revenda monofásica não é benefício): + 1.136,0625 → 7.195,0625
igual('Z LC 224, 30% monofásica + 50% com alíquota zero: PIS + Cofins do Presumido', 7195.06,
  (c => item(c.anos[0].presumido, 'PIS') + item(c.anos[0].presumido, 'Cofins'))(comparar({ ...S, atividades: [{ ...S.atividades[0], pctMonofasico: 30, pctAliqZero: 50 }] })));
igual('Z só a revenda monofásica: a LC 224 não pega (3,65% × 830.000 × 50%)', 15147.5,
  (c => item(c.anos[0].presumido, 'PIS') + item(c.anos[0].presumido, 'Cofins'))(comparar({ ...S, atividades: [{ ...S.atividades[0], pctMonofasico: 50 }] })));
// a receita toda de janeiro a março (antes da LC 224 valer pro PIS/Cofins): zero; toda de abril em diante: 0,365% × 830.000
const jan = [400000, 300000, 300000, 0, 0, 0, 0, 0, 0, 0, 0, 0], abr = [0, 0, 0, 400000, 300000, 300000, 0, 0, 0, 0, 0, 0];
const pcP = c => item(c.anos[0].presumido, 'PIS') + item(c.anos[0].presumido, 'Cofins');
igual('Z LC 224: a receita toda de janeiro a março fica com zero', 0, pcP(comparar({ ...L, meses: jan })));
igual('Z LC 224: a receita toda de abril em diante paga 0,365% × 830.000', 3029.5, pcP(comparar({ ...L, meses: abr })));
// com a DRE (R$ 100.000): os tributos de hoje são 110.000 + 2.272,125 = 112.272,125; os do Real de 2026, 110.000 + 5.758,125:
// a troca é −3.486. Em 2027: 112.272,125 − 154.070 = −41.797,875 → lucro de 58.202,125 → 24% = 13.968,51
const cLd = comparar({ ...L, lucroContabil: 100000 });
igual('Z LC 224, com a DRE: a troca de 2026', -3486, cLd.anos[0].real.trocaTributos);
igual('Z LC 224, com a DRE: a troca de 2027', -41797.88, cLd.anos[1].real.trocaTributos);
igual('Z LC 224, com a DRE: o lucro do Real de 2027', 58202.13, cLd.anos[1].real.lucro);
igual('Z LC 224, com a DRE: IRPJ + CSLL do Real de 2027 (24%)', 13968.51, cLd.anos[1].real.irpj + cLd.anos[1].real.csll);
verdade('Z as duas juntas travam em 100%; em serviço (ISS) não vale; fora da faixa, entra na faixa; a parte que a LC 224 alcança', normalizar({ ...S, atividades: [{ ...S.atividades[0], pctMonofasico: 70, pctAliqZero: 60 }] }).atividades[0].pctSemPisCofins === 100
  && normalizar({ ...S, atividades: [{ ...S.atividades[0], pctMonofasico: 70, pctAliqZero: 60 }] }).atividades[0].pctZeroLc224 === 30
  && normalizar({ atividades: [{ tipo: 'servico', receita: 1000, pctAliqZero: 50 }] }).atividades[0].pctSemPisCofins === 0 && normalizar({ atividades: [{ tipo: 'servico', receita: 1000, pctAliqZero: 50 }] }).atividades[0].pctZeroLc224 === 0
  && normalizar({ ...S, atividades: [{ ...S.atividades[0], pctAliqZero: 250 }] }).atividades[0].pctAliqZero === 100 && normalizar(S).atividades[0].pctAliqZero === 0
  && normalizar(Z).atividades[0].pctZeroLc224 === 0 && normalizar(L).atividades[0].pctZeroLc224 === 100 && normalizar(L).atividades[0].aliqZeroCesta === false);
// no Simples, a alíquota zero não vale (LC 123, art. 24, §1º): o DAS é o mesmo; só a revenda monofásica sai dele
const sB = { atividades: [{ tipo: 'comercio', receita: 1000000 }], compras: 500000 };
const dasB = calcularAno(sB, 2026).simples.das;
igual('Z no Simples, a alíquota zero não muda o DAS', dasB, calcularAno({ ...sB, atividades: [{ ...sB.atividades[0], pctAliqZero: 100 }] }, 2026).simples.das);
verdade('Z no Simples, a revenda monofásica tira o PIS/Cofins do DAS', calcularAno({ ...sB, atividades: [{ ...sB.atividades[0], pctMonofasico: 100 }] }, 2026).simples.das < dasB - 1);
// os avisos: o do crédito (Presumido e Real) e o de que no Simples a alíquota zero paga no DAS
verdade('Z o aviso do que a conta supõe do crédito, com as leis', cZ.avisos.some(a => /^Vendas sem PIS\/Cofins \(a revenda monofásica e a venda com alíquota zero\): em 2026 a conta tira o débito dessas vendas/.test(a) && /Lei 11\.033\/2004, art\. 17; Lei 11\.116\/2005, art\. 16/.test(a))
  && !cZ.avisos.some(a => /^No Simples, a alíquota zero/.test(a)));
verdade('Z o aviso da LC 224 na alíquota zero de fora da cesta básica (com os 0,365% e os 0,925%), e não na da cesta nem na revenda monofásica',
  cL.avisos.some(a => /^Alíquota zero de PIS\/Cofins fora da Cesta Básica Nacional: desde 01\/04\/2026 essas vendas pagam 10% da alíquota padrão — 0,365% no Presumido e 0,925% no Real \(LC 224\/2025, art\. 4º, §4º, I; IN RFB 2\.305\/2025, art\. 7º\)/.test(a) && /marque na atividade: seguem com alíquota zero\.$/.test(a))
  && !cZ.avisos.some(a => /^Alíquota zero de PIS\/Cofins fora da Cesta/.test(a)) && !comparar({ ...S, atividades: [{ ...S.atividades[0], pctMonofasico: 50 }] }).avisos.some(a => /^Alíquota zero de PIS\/Cofins fora da Cesta/.test(a)));
verdade('Z com o Simples na comparação: o aviso de que no Simples a alíquota zero paga no DAS', comparar({ ...Z, regimes: REGIMES }).avisos.some(a => /^No Simples, a alíquota zero de PIS\/Cofins não vale \(LC 123, art\. 24, §1º\): a venda com alíquota zero paga PIS\/Cofins no DAS\. Só a revenda monofásica sai dele\.$/.test(a)));
verdade('Z só com a revenda monofásica: o aviso do crédito, sem o do Simples', (av => av.some(a => /^Vendas sem PIS\/Cofins/.test(a)) && !av.some(a => /^No Simples, a alíquota zero/.test(a)))(comparar({ ...S, regimes: REGIMES, atividades: [{ ...S.atividades[0], pctMonofasico: 50 }] }).avisos));
verdade('Z as duas somando mais de 100%: o aviso de que a conta usou 100%', comparar({ ...S, atividades: [{ ...S.atividades[0], pctMonofasico: 70, pctAliqZero: 60 }] }).avisos.some(a => /^A revenda monofásica e a venda com alíquota zero somam mais de 100% das vendas de mercadoria: a conta usou 100%/.test(a))
  && !comparar({ ...S, atividades: [{ ...S.atividades[0], pctMonofasico: 40, pctAliqZero: 60 }] }).avisos.some(a => /somam mais de 100%/.test(a)));
verdade('Z sem venda sem PIS/Cofins, nenhum dos dois avisos', !cS.avisos.some(a => /^Vendas sem PIS\/Cofins|^No Simples, a alíquota zero/.test(a)));
}

// ----------------------------------------------------------------------------------------------------------------
console.log('=== a CBS de 2027 padrão: a que o Senado fixou (Resolução nº 61/2026, 10,5% − 0,1 = 10,4%) ===');
// o caso A sem a alíquota no estudo: débito (1.200.000 − 204.000) × 10,5% = 104.580; crédito (800.000 × 88% + 30.000) ×
// 10,5% = 77.070 → 27.510 (CBS 27.510 × 10,4/10,5 = 27.248, IBS 262)
const a27s = calcularAnoMotor(A, 2027);
igual('padrão do Senado: Presumido 2027, CBS', 27248, item(a27s.presumido, 'CBS'));
igual('padrão do Senado: Presumido 2027, IBS', 262, item(a27s.presumido, 'IBS'));

// ----------------------------------------------------------------------------------------------------------------
console.log('=== no Simples, a CBS e o IBS por fora do DAS (a opção registrada no portal), de 2027 em diante ===');
{
const PF = { ...A, porFora: true };
const pf = calcularAno(PF, 2027), dentro = calcularAno(A, 2027);
// o DAS de 105.900,00 (o do caso A) sem a fatia da CBS e do IBS da 4ª faixa do Anexo I (15,5%, Res. CGSN 190/2026): 16.414,50
igual('por fora: o DAS sem a fatia da CBS e do IBS', 89485.50, item(pf.simples, 'DAS'));
igual('por fora: a fatia que saiu do DAS', 16414.50, pf.simples.cbsIbs.saiuDoDas);
// o débito é sobre a venda sem o ICMS que está no DAS (33,5% dele): (1.200.000 − 35.476,50) × 11,3% = 131.591,16; o crédito,
// (800.000 × 88% + 30.000) × 11,3% = 82.942,00
igual('por fora: o débito da CBS e do IBS', 131591.16, pf.simples.cbsIbs.debito);
igual('por fora: o crédito das compras e das despesas', 82942, pf.simples.cbsIbs.credito);
igual('por fora: a CBS a recolher (48.649,16 × 11,2 ÷ 11,3)', 48218.63, item(pf.simples, 'CBS'));
igual('por fora: o IBS a recolher', 430.52, item(pf.simples, 'IBS'));
igual('por fora: o total do Simples', 138134.66, pf.simples.total);
igual('por fora: o Presumido e o Real não mudam', dentro.presumido.total + dentro.real.total, pf.presumido.total + pf.real.total);
verdade('por fora: o aviso diz quanto sai, quanto entra e que a opção é por semestre', pf.simples.avisos.some(a => /^No Simples, a CBS e o IBS por fora do DAS \(a opção registrada no portal\): a parte deles, R\$\s16\.414,50, sai do DAS e entram R\$\s48\.649,16 pelo regime regular .* A opção vale por semestre: a conta supõe o ano inteiro\.$/.test(a)));
// em 2026 não há o que pôr por fora; sem a marca, nada muda
const pf26 = calcularAno(PF, 2026);
igual('por fora: em 2026 a conta é a mesma', a26.simples.total, pf26.simples.total);
verdade('por fora: em 2026 sem a CBS, sem o aviso; sem a marca, nenhum dos dois em 2027', !pf26.simples.itens.some(i => i.tributo === 'CBS') && !pf26.simples.cbsIbs && !pf26.simples.avisos.some(a => /por fora do DAS/.test(a))
  && !dentro.simples.itens.some(i => i.tributo === 'CBS') && !dentro.simples.cbsIbs && !dentro.simples.avisos.some(a => /por fora do DAS/.test(a)));
verdade('por fora: só o verdadeiro liga', normalizar({ ...A, porFora: 'sim' }).porFora === true && normalizar(A).porFora === false && normalizar({ ...A, porFora: 0 }).porFora === false);
// o ICMS-ST e a refeição: o ICMS que sai da base é só o que está no DAS
const st = calcularAno({ ...PF, atividades: [{ tipo: 'comercio', receita: 1200000, pctST: 40 }] }, 2027);
igual('por fora com 40% de ST: o débito (só o ICMS dos 60% sai da base)', (1200000 - 105900 * 0.335 * 0.6) * 0.113, st.simples.cbsIbs.debito);
// serviço no Anexo III: o ISS do DAS sai da base, até 5% da venda. RBT12 1.200.000 (4ª faixa: 16%, 35.640) = 13,03%; o ISS,
// 32,5% dele = 4,23%: 50.817
const sv = calcularAno({ atividades: [{ tipo: 'servico', receita: 1200000 }], folha: 400000, porFora: true }, 2027);
igual('por fora no serviço: o débito sem o ISS do DAS', (1200000 - 156360 * 0.325) * 0.113, sv.simples.cbsIbs.debito);
igual('por fora no serviço: o DAS sem os 16,6% da CBS e do IBS', 156360 * (1 - 0.166), item(sv.simples, 'DAS'));
// acima do sublimite no ano anterior: a 6ª faixa (9,55% de 4.000.000 = 382.000) sem a fatia da CBS (34,02%); o ICMS fora do
// DAS, 680.000 − 300.000; o débito sem o ICMS da venda: (4.000.000 − 680.000) × 11,3% − 2.500.000 × 88% × 11,3% = 126.560
const imp = calcularAno({ atividades: [{ tipo: 'comercio', receita: 4000000 }], compras: 2500000, porFora: true }, 2027);
igual('por fora, impedida pelo sublimite: o DAS', 382000 * (1 - 0.3402), item(imp.simples, 'DAS'));
igual('por fora, impedida pelo sublimite: o ICMS fora do DAS', 380000, item(imp.simples, 'ICMS fora do DAS (sublimite)'));
igual('por fora, impedida pelo sublimite: a CBS e o IBS', 126560, item(imp.simples, 'CBS') + item(imp.simples, 'IBS'));
verdade('por fora, impedida: o aviso do sublimite não diz mais que o IBS ficou fora da conta', imp.simples.avisos.some(a => /^Impedida de recolher o ICMS/.test(a) && !/IBS de 0,1%/.test(a)));
// a 6ª faixa sem a empresa estar impedida (3,5 milhões em 2026, 15% a mais em 2027): o que saiu do DAS é a diferença dos dois
const s6 = { atividades: [{ tipo: 'comercio', receita: 3500000 }], compras: 2000000, crescimentoReceita: 15 };
const s6d = calcularAno(s6, 2027), s6f = calcularAno({ ...s6, porFora: true }, 2027);
igual('por fora, na 6ª faixa sem impedimento: o que saiu do DAS', s6d.simples.das - s6f.simples.das, s6f.simples.cbsIbs.saiuDoDas);
verdade('por fora, na 6ª faixa: há mês na 6ª e o total é o DAS menor mais a CBS e o IBS', s6f.simples.faixaFinal === 5
  && Math.abs(s6f.simples.total - (s6d.simples.total - s6f.simples.cbsIbs.saiuDoDas + s6f.simples.cbsIbs.valor)) < 0.01);
// o crédito que passa do débito não vira dinheiro
const sobra = calcularAno({ ...PF, compras: 1700000 }, 2027);
igual('por fora com crédito maior que o débito: nada a recolher', 0, item(sobra.simples, 'CBS') + item(sobra.simples, 'IBS'));
verdade('por fora com crédito maior que o débito: a sobra vem dita', sobra.simples.avisos.some(a => /O crédito passa do débito em R\$/.test(a)));

// contra o motor da campanha da Reforma (rt-motor.js, conferido ao centavo com os casos do curso): o que a empresa paga por
// mês nos dois caminhos, em 400 empresas sorteadas de comércio e de serviço, com e sem ICMS-ST e com as alíquotas da Reforma
let s = 20261222;
const rnd = () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; };
let maior = 0, comDebito = 0, semDebito = 0;
for (let i = 0; i < 400; i++) {
  const servico = i % 4 === 3, receita = Math.round(150000 + rnd() * 3300000), pctST = servico ? 0 : Math.round(rnd() * 90);
  const red60 = Math.round(rnd() * 40), zero = Math.round(rnd() * 30), cheia = 100 - red60 - zero;
  const pctCompras = servico ? 0 : Math.round(40 + rnd() * 60), emb = i % 2 ? 0 : Math.round(rnd() * 20), pctDesp = emb ? 0 : Math.round(rnd() * 40);
  const anexo = servico ? 'III' : 'I', lim = [180000, 360000, 720000, 1800000, 3600000], f = lim.findIndex(l => receita <= l);
  // no RS, abaixo de 360 mil o ICMS do DAS é isento (o Simples Gaúcho): o rt-motor recebe a exclusão inteira
  const fatia = servico ? 0 : [34, 34, 33.5, 33.5, 33.5][f], excl = servico ? 0 : receita < 360000 ? fatia : fatia * pctST / 100;
  const rt = simular({ anexo, rbt12: receita, receita: receita / 12, mixCheia: cheia, mixRed60: red60, mixZero: zero, pctComprasMercadorias: pctCompras, pctComprasDespesas: pctDesp, pctImpostoEmbutido: emb,
    pctExcluidoST: excl, partilha: PARTILHA_CBS_IBS_2027[anexo][f], cbs: 11.2, ibs: 0.1 });
  const e = { atividades: [{ tipo: servico ? 'servico' : 'comercio', receita, pctST }], compras: receita * pctCompras / 100, despesasCredito: receita * pctDesp / 100, pctImpostoEmbutido: emb, mix: { cheia, red60, zero }, folha: receita * 0.4 };
  const m = calcularAno({ ...e, porFora: true }, 2027).simples, d = calcularAno(e, 2027).simples;
  maior = Math.max(maior, Math.abs(m.total - rt.meses[0].caixaFora * 12), Math.abs(d.total - rt.meses[0].caixaDentro * 12), Math.abs(m.das - rt.meses[0].caixaFora * 12 + rt.meses[0].aRecolher * 12));
  if (m.cbsIbs.valor > 0) comDebito++; else semDebito++;
}
igual('por fora e por dentro: 400 empresas iguais ao motor da Reforma, ao centavo (a maior diferença)', 0, maior);
verdade('por fora: no sorteio há quem recolhe e quem fica com crédito sobrando', comDebito > 50 && semDebito > 10);
}

console.log('\n' + (total - falhas) + ' de ' + total + ' conferências ok' + (falhas ? ' — ' + falhas + ' FALHA(S)' : ''));
process.exit(falhas ? 1 : 0);
