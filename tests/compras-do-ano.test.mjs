// As compras do ano contra o faturamento, no Simples (assets/js/compras-do-ano.js, 22/12/2026): o ano que a conta olha, a
// conta à mão, quem fica fora da regra e os textos. Os números são inventados. Rode: node tests/compras-do-ano.test.mjs
import { anoDasCompras, comprasDoAno, proporcaoDasCompras, textoDasCompras, LIMITE_DAS_COMPRAS, MINIMO_DAS_COMPRAS, CAMPOS_DAS_COMPRAS } from '../assets/js/compras-do-ano.js';
import { ultimoMesFechado } from '../assets/js/integracoes.js';

let falhas = 0;
const chk = (nome, ok, extra) => { console.log((ok ? '  ✓ ' : '  ✗ ') + nome + (ok || extra === undefined ? '' : ' → ' + JSON.stringify(extra))); if (!ok) falhas++; };
const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const SIMPLES = 'Simples Nacional', HOJE = '2026-12-22';
const mes = (competencia, compras, receita_simples, receita_bruta = receita_simples) => ({ codigo: 1, competencia, compras, receita_simples, receita_bruta });
const conta = (linhas, mais = {}) => comprasDoAno({ linhas, regime: SIMPLES, abertura: '2015-03-01', hoje: HOJE, ...mais });

console.log('O ano da conta:');
chk('depois do dia 20, até o mês passado; até o dia 20, até o de dois meses atrás', igual(anoDasCompras('2026-12-22'), { ano: '2026', ate: '2026-11' }) && igual(anoDasCompras('2026-12-20'), { ano: '2026', ate: '2026-10' }));
chk('na virada, o ano que acabou, inteiro, até o novo ter três meses fechados', igual(anoDasCompras('2027-01-21'), { ano: '2026', ate: '2026-12' })
  && igual(anoDasCompras('2027-02-21'), { ano: '2026', ate: '2026-12' }) && igual(anoDasCompras('2027-04-20'), { ano: '2026', ate: '2026-12' })
  && igual(anoDasCompras('2027-04-21'), { ano: '2027', ate: '2027-03' }) && igual(anoDasCompras('2027-01-05'), { ano: '2026', ate: '2026-11' }));
chk('o mês fechado é o das outras telas, em três anos de datas', (() => {
  for (let t = Date.UTC(2026, 0, 1); t < Date.UTC(2029, 0, 1); t += 864e5) {
    const d = new Date(t).toISOString().slice(0, 10), f = ultimoMesFechado(d), q = anoDasCompras(d);
    if (+f.slice(5, 7) >= 3 ? q.ate !== f || q.ano !== f.slice(0, 4) : q.ano !== String(+f.slice(0, 4) - 1) || q.ate !== q.ano + '-12') return false;
  }
  return true;
})());
chk('sem dia que se leia, nada', anoDasCompras('') === null && anoDasCompras('22/12/2026') === null && conta([mes('2026-01', 9000, 1000)], { hoje: null }) === null);

console.log('A conta:');
const c = conta([mes('2025-12', 90000, 1000), mes('2026-01', 10000.1, 5000.05), mes('2026-02', 8000.2, 4999.95), mes('2026-11', 0, 0), mes('2026-12', 70000, 100)]);
chk('de janeiro ao último mês fechado: a soma em centavos, a porcentagem e quanto passou dos 80%', igual({ ...c, pct: +c.pct.toFixed(6) }, { ano: '2026', de: '2026-01', ate: '2026-11', receita: 10000, compras: 18000.3, pct: 180.003, acima: true, passou: 10000.3 }), c);
chk('até 80% está dentro; um centavo a mais, não', conta([mes('2026-01', 8000, 10000)]).acima === false && conta([mes('2026-01', 8000.01, 10000)]).acima === true && LIMITE_DAS_COMPRAS === 80);
chk('o faturamento é o maior entre a apuração do Simples e a receita bruta das notas', conta([mes('2026-01', 6000, 10000, 4000)]).pct === 60 && conta([mes('2026-01', 6000, null, 10000)]).pct === 60 && conta([mes('2026-01', 6000, 10000, null)]).pct === 60);
chk('dois códigos do Domínio no mesmo mês: o maior de cada número, sem somar', igual((({ receita, compras }) => [receita, compras])(conta([mes('2026-01', 6000, 10000), { ...mes('2026-01', 100, 9000), codigo: 2 }])), [10000, 6000]));
chk('o mês em que o Domínio não disse a compra ou o faturamento fica fora, e não vira zero', igual((({ de, ate, receita, compras }) => [de, ate, receita, compras])(conta([mes('2026-01', 9000, 10000), mes('2026-02', null, 5000), mes('2026-03', 7000, null, null)])), ['2026-01', '2026-01', 10000, 9000]));
chk('a empresa que veio de outro escritório começa no primeiro mês que o Domínio daqui tem', conta([mes('2026-01', 0, 0), mes('2026-07', 0, 0), mes('2026-08', 9000, 10000)]).de === '2026-08');
const sem = conta([mes('2026-01', 0, 0), mes('2026-05', 6000, 0)]);
chk('comprou e não faturou nada: sem a porcentagem, e acima', sem.pct === null && sem.acima === true && sem.passou === 6000, sem);
chk('a empresa quase parada não vira aviso: menos de R$ 5 mil no ano', MINIMO_DAS_COMPRAS === 5000 && conta([mes('2026-01', 4999.99, 100)]).acima === false && conta([mes('2026-01', 5000, 100)]).acima === true);

console.log('Quem fica fora da regra:');
const LS = [mes('2026-01', 9000, 1000)];
chk('só o Simples: o MEI, o Presumido e o Real, não', ['MEI', 'Lucro Presumido', 'Lucro Real', null].every(r => conta(LS, { regime: r }) === null) && conta(LS) !== null);
chk('o ano em que ela abriu fica fora; o seguinte, não; sem a abertura no cadastro, vale', conta(LS, { abertura: '2026-06-25' }) === null && conta(LS, { abertura: '2025-12-31' }) !== null && conta(LS, { abertura: null }) !== null);
chk('sem número nenhum do Domínio, ou só com meses zerados, nada (nunca zero)', conta([]) === null && conta(null) === null && conta([mes('2026-01', 0, 0)]) === null && conta([mes('2026-01', null, null, null)]) === null);

console.log('Os textos:');
const t = pct => ({ ano: '2026', pct });
chk('a proporção: inteira, com uma casa perto do limite e em vezes quando é enorme', igual([t(187.8), t(80.4), t(79.6), t(81.4), t(2584), t(null)].map(proporcaoDasCompras),
  ['188% do faturamento', '80,4% do faturamento', '79,6% do faturamento', '81% do faturamento', '25 vezes o faturamento', 'mercadoria sem faturamento']), [t(187.8), t(80.4), t(79.6), t(81.4), t(2584), t(null)].map(proporcaoDasCompras));
chk('a etiqueta', igual([t(188), t(2584), t(null), null].map(textoDasCompras), ['Compras a 188% do faturamento em 2026', 'Compras de 25 vezes o faturamento em 2026', 'Compras de mercadoria sem faturamento em 2026', '']), [t(188), t(2584), t(null), null].map(textoDasCompras));
chk('a leitura pede só os três números do mês', igual(CAMPOS_DAS_COMPRAS, ['receita_bruta', 'receita_simples', 'compras']));

console.log(falhas ? `\n${falhas} falha(s).` : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
