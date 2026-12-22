// O DAS em aberto (assets/js/das-aberto.js, 22/12/2026): como a tela lê e diz o que a função das_em_aberto do banco devolve.
// Empresas e valores inventados. Rodar com: node tests/das-aberto.test.mjs
import { mesesPorAno, lerDas, mesesAbertos, carregarDas, carregarDasDe, SEM_DAS, resumoDoDas, dasDoMes } from '../assets/js/das-aberto.js';

let falhas = 0;
const chk = (msg, cond, visto) => { console.log((cond ? '  ✓ ' : '  ✗ ') + msg + (cond ? '' : ' → ' + JSON.stringify(visto))); if (!cond) falhas++; };
const HOJE = '2026-12-22';
const limpo = t => String(t).replace(/\u00a0/g, ' ');
const A = (c, v = null, mais = {}) => ({ c, v, venc: null, parte: false, ...mais });
const L = (abertos, mais = {}) => ({ cliente_id: 'a', relatorio_em: '2026-12-07', abertos, valor: '0', fora: [], esperando: [], pagos_depois: [], ...mais });

console.log('Os meses, como a equipe escreve:');
{
  const ms = (a, de, ate) => Array.from({ length: ate - de + 1 }, (_, i) => a + '-' + String(de + i).padStart(2, '0'));
  chk('a faixa que passa de um ano pro outro', mesesPorAno([...ms(2025, 4, 12), ...ms(2026, 1, 8)]) === '04 a 12/2025; 01 a 08/2026', mesesPorAno([...ms(2025, 4, 12), ...ms(2026, 1, 8)]));
  chk('a faixa e o mês solto', mesesPorAno([...ms(2026, 1, 6), '2026-10']) === '01 a 06 e 10/2026', mesesPorAno([...ms(2026, 1, 6), '2026-10']));
  chk('dois meses seguidos: "e", não "a"', mesesPorAno(['2026-05', '2026-04']) === '04 e 05/2026');
  chk('faixa, mês e faixa', mesesPorAno([...ms(2026, 1, 3), '2026-05', ...ms(2026, 7, 9)]) === '01 a 03, 05 e 07 a 09/2026');
  chk('um mês só, o repetido uma vez e o que não é mês fora', mesesPorAno(['2026-08', '2026-08', '2026-13', null]) === '08/2026');
  chk('nenhum: vazio', mesesPorAno([]) === '' && mesesPorAno(null) === '');
}

console.log('A linha do banco:');
{
  const d = lerDas(L([A('2026-09', '1200.10', { venc: '2026-10-20' }), A('2026-08', 0.2, { parte: true }), { c: 'x', v: 1 }, null], { valor: '9', fora: ['2026-07', 'torto', '2026-05'], esperando: ['2026-11'], pagos_depois: ['2026-06'] }));
  chk('os meses em ordem, em número, sem o que não é mês', mesesAbertos(d).join() === '2026-08,2026-09' && d.abertos[1].v === 1200.1 && d.abertos[1].venc === '2026-10-20' && d.abertos[0].parte === true, d);
  chk('a soma é a dos meses, em centavos', d.valor === 1200.3, d.valor);
  chk('os de fora, os que esperam e os pagos depois', d.fora.join() === '2026-05,2026-07' && d.esperando.join() === '2026-11' && d.pagosDepois.join() === '2026-06' && d.em === '2026-12-07');
  chk('sem a linha: null, e a vazia não tem nada em aberto', lerDas(null) === null && !SEM_DAS.abertos.length && SEM_DAS.valor === 0 && SEM_DAS.em === null && mesesAbertos(null).length === 0);
}

console.log('A leitura:');
{
  const pedidos = [], banco = r => ({ rpc: async (nome, args) => { pedidos.push([nome, args]); return r; } });
  const m = await carregarDas(banco({ data: [L([A('2026-10', 5)]), { ...L([]), cliente_id: 'b' }, null], error: null }));
  chk('todas: sem dizer a empresa', m.size === 2 && m.get('a').valor === 5 && JSON.stringify(pedidos[0]) === '["das_em_aberto",{"p_cliente":null}]', pedidos);
  const um = await carregarDasDe(banco({ data: [L([A('2026-10', 5)])], error: null }), 'a'), nada = await carregarDasDe(banco({ data: [], error: null }), 'z');
  chk('uma só: a dela, ou a vazia quando não há o que dizer', um.valor === 5 && nada === SEM_DAS && pedidos[1][1].p_cliente === 'a', pedidos);
  let caiu = 0; for (const f of [carregarDas, carregarDasDe]) try { await f(banco({ data: null, error: { message: 'caiu' } }), 'a'); } catch (e) { caiu++; }
  chk('a que falha rejeita (nunca vira "nada em aberto")', caiu === 2, caiu);
}

console.log('O resumo:');
{
  const r = (abertos, mais) => limpo(resumoDoDas(lerDas(L(abertos, mais))));
  chk('os meses e quanto', r([A('2026-04', 100), A('2026-07', 200.5), A('2026-08', 1)]) === 'DAS em aberto: 04, 07 e 08/2026, R$ 301,50', r([A('2026-04', 100), A('2026-07', 200.5), A('2026-08', 1)]));
  chk('todos pagos em parte: faltam', r([A('2025-12', 100, { parte: true }), A('2026-01', 50, { parte: true })]) === 'DAS pago em parte: 12/2025; 01/2026, faltam R$ 150,00', r([A('2025-12', 100, { parte: true })]));
  chk('um deles, ou alguns, pagos em parte', r([A('2026-04', 100, { parte: true }), A('2026-05', 1)]).endsWith('R$ 101,00; um deles foi pago em parte') && r([A('2026-03', 1, { parte: true }), A('2026-04', 100, { parte: true }), A('2026-05', 1)]).endsWith('; 2 deles foram pagos em parte'));
  chk('o que venceu depois do relatório não está no valor, e isso é dito', r([A('2026-09', 100), A('2026-10')]) === 'DAS em aberto: 09 e 10/2026, R$ 100,00 sem contar 10/2026, que venceu depois do relatório', r([A('2026-09', 100), A('2026-10')]));
  chk('sem valor nenhum (sem a leitura do relatório): só os meses, nunca "R$ 0,00"', r([A('2026-09'), A('2026-10')], { relatorio_em: null }) === 'DAS em aberto: 09 e 10/2026');
  chk('nada em aberto: vazio', resumoDoDas(SEM_DAS) === '' && resumoDoDas(null) === '');
}

console.log('O mês, na linha dele:');
{
  const das = lerDas(L([A('2026-08', 10.5), A('2026-09', 20, { parte: true }), A('2026-10')], { fora: ['2026-06'], esperando: ['2026-11'], pagos_depois: ['2026-07'] }));
  const m = (c, pago, d = das, hoje = HOJE) => dasDoMes(d, c, pago, hoje), t = (...a) => { const x = m(...a); return x && limpo(x.texto) + (x.devendo ? ' !' : ''); };
  chk('em aberto, com o valor, de quando é na dica', t('2026-08', false) === 'em aberto: R$ 10,50 !' && m('2026-08', false).dica === 'Pelo relatório de situação fiscal de 07/12/2026, com a multa e os juros até esse dia', m('2026-08', false));
  chk('o que o PGDAS diz pago e o relatório traz em aberto: pago em parte, e quanto falta', t('2026-09', true) === 'pago em parte, faltam R$ 20,00 !' && /retificada/.test(m('2026-09', true).dica), m('2026-09', true));
  chk('o que venceu depois do relatório: sem o valor', t('2026-10', false) === 'sem pagar na consulta !' && /depois do relatório de situação fiscal de 07\/12\/2026/.test(m('2026-10', false).dica));
  chk('sem relatório nenhum, a dica diz isso', /ainda não foi lida/.test(dasDoMes(lerDas(L([A('2026-10')], { relatorio_em: null })), '2026-10', false, HOJE).dica));
  chk('o de fora do relatório não é dívida', t('2026-06', false) === 'fora do relatório: parcelado, na PGFN ou já pago');
  chk('o que venceu há pouco espera a leitura das guias', t('2026-11', false) === 'sem pagar na consulta, venceu há pouco' && /dia 25/.test(m('2026-11', false).dica));
  chk('o pago depois do relatório, e o pago', t('2026-07', false) === 'pago depois do relatório' && t('2026-05', true) === 'pago');
  // o PGDAS mostrava sem pagar e a regra não acusa: ainda não venceu, ou a guia foi lida depois
  chk('o que ainda não venceu diz quando vence (o dia 20 no domingo vai pra segunda)', t('2026-11', false, SEM_DAS, '2026-12-21') === 'vence em 21/12/2026' && t('2026-12', false, SEM_DAS) === 'vence em 20/01/2027', t('2026-11', false, SEM_DAS, '2026-12-21'));
  chk('o vencido sem nada a acusar foi pago depois da consulta', t('2026-10', false, SEM_DAS) === 'pago depois da consulta');
  chk('a Receita não disse: nada', m('2026-10', null, SEM_DAS) === null && m('torto', true) === null && m(null, true) === null);
  chk('com a leitura que falhou: só o que o PGDAS mostra', t('2026-08', false, null) === 'sem pagar na consulta !' && t('2026-08', true, null) === 'pago' && m('2026-08', null, null) === null);
}

console.log(falhas ? '\n' + falhas + ' falha(s).' : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
