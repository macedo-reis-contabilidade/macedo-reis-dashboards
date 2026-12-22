// As notas que o escritório emite pela empresa (assets/js/notas-emitidas.js): a quantidade pelo título do item da fila, os
// meses, a parte do escritório nas notas da empresa (contra o Domínio), se são cobradas à parte (a venda avulsa do Conta Azul no
// dia em que o item saiu da fila), o preço que as outras pagam, a resposta da B3, o porquê do reajuste e a conta do Panorama.
// Empresas e valores inventados. Rodar: node tests/notas-emitidas.test.mjs
import { lerServico, desdeQuando, vendasAvulsas, vendasPorPessoa, emissoesDaEmpresa, quemEmite, cobraAParte, precoDaNota, respostaDoB3, porqueDasNotas, emitidasNoPeriodo,
  PRIMEIRO_MES, COLUNAS_DA_FILA, COLUNAS_DAS_VENDAS } from '../assets/js/notas-emitidas.js';

let falhas = 0;
const ok = (c, t, extra) => { console.log((c ? '  ✓ ' : '  ✗ ') + t + (c ? '' : '  →  ' + JSON.stringify(extra))); if (!c) falhas++; };
const HOJE = '2026-12-22', ESCRITORIO = 'O escritório contábil';
let n = 0;
// um item da fila: o título, o dia em que foi feito e o dia em que saiu da fila (sem ele, ainda nela)
const item = (descricao, dia, saiu = dia) => ({ id: 'f' + ++n, cliente_id: 'c1', descricao, status: saiu ? 'lancado' : 'a_faturar', executado_em: dia, criado_em: dia + 'T18:00:00Z', atualizado_em: (saiu || dia) + 'T19:30:00Z' });
const venda = (dia, total) => ({ dia, total, pessoa: 'p1', base: 'X' });

console.log('O título do item:');
{
  const t = s => { const r = lerServico(s); return r.tipo + ' ' + r.n; };
  ok(t('1 EMISSÃO DE NOTA FISCAL') === 'nota 1' && t('3 EMISSÕES DE NOTAS FISCAIS') === 'nota 3' && t(' 12 Emissões de Notas Fiscais de Serviço') === 'nota 12', 'o jeito da equipe', [t('1 EMISSÃO DE NOTA FISCAL'), t('3 EMISSÕES DE NOTAS FISCAIS')]);
  ok(t('EMISSÃO DE 2 NOTAS FISCAIS DE VENDA') === 'nota 2' && t('EMISSÃO DE NOTA DE VENDA') === 'nota 1' && t('NFS-e do aluguel') === 'nota 1' && t('4 NF de retorno') === 'nota 4', 'o número no meio, e sem número');
  ok(t('EMISSÃO DE NOTA FISCAL 12345') === 'nota 1' && t('NF 10/2026') === 'nota 1' && t('NOTA 18/11') === 'nota 1', 'o número da nota, o mês e o dia não são quantidade', [t('EMISSÃO DE NOTA FISCAL 12345'), t('NF 10/2026'), t('NOTA 18/11')]);
  ok(t('RECÁLCULO GUIAS: 1 INSS E 2 SIMPLES') === 'recalculo 3' && t('1 REEMISSÃO GUIA DE PARCELAMENTO') === 'recalculo 1' && t('RECÁLCULO SIMPLES NACIONAL') === 'recalculo 1', 'o recálculo soma os números');
  ok(t('2 CÁLCULOS GNRE') === 'gnre 2' && t('EMISSÃO GUIA GCAP') === 'outro 1' && t('IMPRESSÃO DE 20 PÁGINAS DE CONTRATO') === 'outro 20' && t('') === 'outro 1' && t(null) === 'outro 1', 'a GNRE, a guia e o resto não são nota');
}

console.log('Desde quando:');
ok(PRIMEIRO_MES === '2026-10' && desdeQuando(HOJE) === '2026-10' && desdeQuando('2027-01-05') === '2026-10' && desdeQuando('2027-02-10') === '2026-11' && desdeQuando('2027-12-31') === '2027-09', 'os 3 meses fechados, nunca antes de outubro de 2026',
  [desdeQuando(HOJE), desdeQuando('2027-01-05'), desdeQuando('2027-02-10')]);

console.log('As vendas avulsas:');
{
  const p = (o = {}) => ({ id: 1, natureza: 'receita', fornecedor_cliente_id: 'p1', fornecedor_cliente_nome: 'PADARIA DO TESTE LTDA', total: 80, status: 'PENDING', data_criacao: '2026-10-05T23:40:00+00:00', categorias: [{ nome: 'SERVIÇOS EXTRAS' }], ...o });
  const v = vendasAvulsas([p(), p({ categorias: [{ nome: 'HONORÁRIOS MENSAIS' }] }), p({ status: 'LOST' }), p({ total: 0 }), p({ natureza: 'despesa' }), p({ data_criacao: null }), p({ fornecedor_cliente_id: null, categorias: ['MEI - SERVIÇOS PRESTADOS'] })]);
  ok(v.length === 2 && v[0].dia === '2026-10-05' && v[0].total === 80, 'só a receita avulsa que vale; o dia é o escrito (a hora de Brasília)', v);
  const m = vendasPorPessoa(v);
  ok(m.size === 2 && m.get('p1').length === 1 && [...m.keys()].some(k => /^nome:PADARIA DO TESTE/.test(k)), 'por pessoa: o id, senão o nome', [...m.keys()]);
}

console.log('O que o escritório emitiu:');
const doTeste = [item('4 EMISSÕES DE NOTAS FISCAIS', '2026-10-06'), item('1 EMISSÃO DE NOTA FISCAL', '2026-10-20'), item('3 EMISSÕES DE NOTAS FISCAIS', '2026-11-10'), item('1 RECÁLCULO SIMPLES NACIONAL', '2026-11-12'), item('2 EMISSÕES DE NOTAS FISCAIS', '2026-12-10')];
{
  const e = emissoesDaEmpresa(doTeste, { saidas: { '2026-10': 5, '2026-11': 4, '2026-12': 1 }, vendas: [], hoje: HOJE });
  ok(e.notas === 10 && e.de === '2026-10' && e.ate === '2026-12' && e.meses.map(m => m.emitidas).join() === '5,3,2', 'as notas de cada mês, sem o recálculo', e);
  ok(e.media === 4 && e.fechadas.n === 8 && e.fechadas.meses === 2 && e.fechadas.ate === '2026-11', 'a média é dos meses fechados', [e.media, e.fechadas]);
  ok(e.comparadas.emitidas === 8 && e.comparadas.saidas === 9 && Math.abs(e.parte - 8 / 9) < 1e-9 && quemEmite(e) === 'escritorio', 'a parte do escritório, só nos meses fechados que o Domínio tem', e.comparadas);
  ok(e.sabe && e.cobradas === 0 && e.semCobrar === 10 && e.naFila === 0 && cobraAParte(e) === false, 'sem venda avulsa no dia: não cobra à parte');
  const c = emissoesDaEmpresa(doTeste, { saidas: null, vendas: [venda('2026-10-06', 160), venda('2026-10-20', 40), venda('2026-11-10', 120), venda('2026-11-30', 500)], hoje: HOJE });
  ok(c.cobradas === 8 && c.semCobrar === 2 && c.cobrado === 320 && cobraAParte(c) === true && c.parte === null && quemEmite(c) === null, 'a venda no dia em que saiu da fila é a cobrança dela; sem o Domínio, não diz quem emite', c);
  const f = emissoesDaEmpresa([item('2 EMISSÕES DE NOTAS FISCAIS', '2026-12-21', null), { ...item('5 EMISSÕES DE NOTAS FISCAIS', '2026-12-01'), status: 'descartado' }], { vendas: [], hoje: HOJE });
  ok(f.notas === 2 && f.naFila === 2 && f.semCobrar === 0 && cobraAParte(f) === null, 'a que está na fila ainda não diz nada da cobrança; a descartada não conta', f);
  const semCa = emissoesDaEmpresa(doTeste, { saidas: { '2026-10': 5 }, vendas: null, hoje: HOJE });
  ok(!semCa.sabe && semCa.cobradas === null && semCa.semCobrar === null && cobraAParte(semCa) === null, 'sem o Conta Azul, nada se diz da cobrança', semCa);
  ok(emissoesDaEmpresa([item('1 RECÁLCULO SIMPLES NACIONAL', '2026-11-12')], { vendas: [], hoje: HOJE }) === null && emissoesDaEmpresa([], { hoje: HOJE }) === null && emissoesDaEmpresa(null, { hoje: HOJE }) === null
    && emissoesDaEmpresa([item('9 EMISSÕES DE NOTAS FISCAIS', '2026-09-25')], { hoje: HOJE }) === null, 'sem nota no período, nada');
  // o dia que falta: o do registro, em Brasília
  ok(emissoesDaEmpresa([{ ...item('1 EMISSÃO DE NOTA FISCAL', '2026-11-01'), executado_em: null, criado_em: '2026-11-01T01:30:00Z' }], { hoje: HOJE }).de === '2026-10', 'o dia do registro é o de Brasília');
  const mais = emissoesDaEmpresa([item('9 EMISSÕES DE NOTAS FISCAIS', '2026-10-31')], { saidas: { '2026-10': 7 }, vendas: [], hoje: HOJE });
  ok(mais.parte === 1 && mais.comparadas.emitidas === 7, 'a nota do fim do mês que o Domínio pôs no seguinte não passa de 100%', mais.comparadas);
}

console.log('O preço que as outras pagam:');
{
  const dias = k => Array.from({ length: k }, (_, i) => '2026-11-' + String(i + 1).padStart(2, '0'));
  const linhas = (k, preco) => [{ itens: dias(k).map((d, i) => item((i % 3 + 1) + ' EMISSÕES DE NOTAS FISCAIS', d)), vendas: dias(k).map((d, i) => venda(d, (i % 3 + 1) * preco)) }];
  ok(precoDaNota(linhas(12, 45)) === 45, 'a moda do total ÷ as notas', precoDaNota(linhas(12, 45)));
  ok(precoDaNota(linhas(9, 45)) === null && precoDaNota([...linhas(6, 45), ...linhas(6, 30)]) === null && precoDaNota([]) === null && precoDaNota([{ itens: doTeste, vendas: null }]) === null, 'poucos dias, preços espalhados ou sem o Conta Azul: não diz');
  const junto = linhas(12, 45); junto[0].itens.push(item('1 RECÁLCULO SIMPLES NACIONAL', '2026-11-02')); junto[0].vendas.push(venda('2026-11-02', 10));
  ok(precoDaNota(junto) === 45, 'o dia com outro serviço junto fica de fora');
}

console.log('A resposta de quem emite as notas (B3):');
{
  const S = { '2026-10': 5, '2026-11': 4 }, B = (o, r = {}) => respostaDoB3(emissoesDaEmpresa(doTeste, { hoje: HOJE, ...o }), r);
  const a = B({ saidas: S, vendas: [] }, { preco: 45 });
  ok(a.valor === ESCRITORIO && a.detalhe === 'o escritório emitiu 8 das 9 notas de saída da empresa de 10/2026 a 11/2026, sem cobrar à parte no Conta Azul. A R$ 45,00 cada, o que as outras pagam, seriam R$ 180,00 por mês', 'o escritório emite e não cobra', a);
  ok(B({ saidas: { '2026-10': 5, '2026-11': 3 }, vendas: [] }).detalhe === 'o escritório emitiu todas as 8 notas de saída da empresa de 10/2026 a 11/2026, sem cobrar à parte no Conta Azul', 'todas, e sem o preço');
  const uma = respostaDoB3(emissoesDaEmpresa([item('1 EMISSÃO DE NOTA FISCAL', '2026-11-10'), item('1 EMISSÃO DE NOTA FISCAL', '2026-10-10')], { saidas: { '2026-11': 1 }, vendas: [], hoje: HOJE }));
  ok(/^o escritório emitiu a única nota de saída da empresa em 11\/2026/.test(uma.detalhe), 'uma só', uma);
  const parte = B({ saidas: S, vendas: [venda('2026-10-20', 40)] });
  ok(parte.valor === ESCRITORIO && /, a maior parte sem cobrar à parte no Conta Azul \(1 de 10 em dia com venda avulsa\)$/.test(parte.detalhe), 'uma ou outra cobrada', parte);
  const cobra = [venda('2026-10-06', 160), venda('2026-10-20', 40), venda('2026-11-10', 120), venda('2026-12-10', 80)];
  const c = B({ saidas: S, vendas: cobra });
  ok(!c.valor && /e cobra à parte \(R\$ 400,00 de vendas avulsas/.test(c.nota) && /deixam de ser cobradas por fora\.$/.test(c.nota), 'cobrada à parte: não troca a resposta, avisa', c);
  ok(/pra empresa não pagar duas vezes\.$/.test(B({ saidas: S, vendas: cobra }, { pelaObrigacao: ESCRITORIO }).nota), 'com a obrigação vinculada, o aviso do adicional em dobro');
  const poucas = o => respostaDoB3(emissoesDaEmpresa([item('1 EMISSÃO DE NOTA FISCAL', '2026-11-10')], { saidas: { '2026-10': 1, '2026-11': 1 }, vendas: [], hoje: HOJE }), o);
  ok(!poucas().valor && /menos de uma por mês/.test(poucas().nota) && poucas({ pelaObrigacao: ESCRITORIO }) === null, 'menos de uma por mês: não responde sozinha', poucas());
  const semCa = B({ saidas: S, vendas: null });
  ok(!semCa.valor && /Não achei a empresa no Conta Azul/.test(semCa.nota), 'sem achar a empresa no Conta Azul', semCa);
  const dela = B({ saidas: { '2026-10': 2000, '2026-11': 2100 }, vendas: [] });
  ok(dela.valor === 'Nossa empresa' && dela.detalhe === 'a empresa emite as próprias notas: o escritório emitiu 8 das 4.100 notas de saída da empresa de 10/2026 a 11/2026', 'quem emite é a empresa', dela);
  ok(/Há obrigação de emitir nota vinculada, mas quem emite quase todas é a empresa/.test(B({ saidas: { '2026-10': 2000 }, vendas: [] }, { pelaObrigacao: ESCRITORIO }).nota), 'a obrigação diz uma coisa e o Domínio, outra: avisa');
  const nenhuma = respostaDoB3(emissoesDaEmpresa([item('1 EMISSÃO DE NOTA FISCAL', '2026-12-10')], { saidas: { '2026-10': 90, '2026-11': 80 }, vendas: [], hoje: HOJE }));
  ok(nenhuma.detalhe === 'a empresa emite as próprias notas: das 170 de saída de 10/2026 a 11/2026, nenhuma foi pelo escritório', 'nenhuma nos meses fechados', nenhuma);
  const mei = B({ saidas: { '2026-10': 0 }, vendas: [] });
  ok(!mei.valor && mei.nota === 'O escritório emitiu 10 notas pela empresa de 10/2026 a 12/2026, sem cobrar à parte. O Domínio não tem as notas de saída dela pra comparar.', 'sem as notas no Domínio, só a nota', mei);
  ok(respostaDoB3(null) === null && B({ saidas: null, vendas: [] }, { pelaObrigacao: ESCRITORIO }) === null, 'sem emissão, ou com a obrigação já dizendo: nada');
}

console.log('O porquê do reajuste:');
{
  const P = (itens, o = {}, preco = 45) => porqueDasNotas(emissoesDaEmpresa(itens, { vendas: [], hoje: HOJE, ...o }), { preco });
  const a = P(doTeste, { saidas: { '2026-10': 5, '2026-11': 4 } });
  ok(a.id === 'emissoes' && a.sobe && a.texto === 'Emitimos 8 notas em 2 meses' && /^O escritório emitiu 8 das 9 notas de saída.*seriam R\$ 180,00 por mês\.$/.test(a.detalhe), 'os meses fechados e o equivalente', a);
  const semDom = P(doTeste);
  ok(semDom.texto === 'Emitimos 8 notas em 2 meses' && /^O escritório emitiu 8 notas pela empresa de 10\/2026 a 11\/2026, sem cobrar/.test(semDom.detalhe), 'o MEI, sem as notas no Domínio', semDom);
  ok(P(doTeste, { saidas: { '2026-10': 2000 } }) === null && P(doTeste, { vendas: null }) === null && P([item('1 EMISSÃO DE NOTA FISCAL', '2026-11-10')], { saidas: { '2026-11': 1 } }) === null
    && P([item('2 EMISSÕES DE NOTAS FISCAIS', '2026-11-10')]) === null && porqueDasNotas(null) === null, 'a empresa que emite as dela, a que o Conta Azul não acha, a de poucas notas: sem o porquê');
  ok(P(doTeste, { vendas: [venda('2026-10-06', 160), venda('2026-11-10', 120)] }) === null, 'a que já paga por nota: sem o porquê');
  ok(P([item('5 EMISSÕES DE NOTAS FISCAIS', '2026-10-10')], { hoje: '2026-11-05', saidas: { '2026-10': 5 } }).texto === 'Emitimos 5 notas em 10/2026', 'um mês fechado só');
}

console.log('No Panorama:');
{
  const x = emitidasNoPeriodo(doTeste, '2025-12', '2026-11');
  ok(x.n === 8 && x.de === '2026-10' && x.ate === '2026-11', 'as do período, desde outubro de 2026', x);
  ok(emitidasNoPeriodo(doTeste, '2026-11', '2026-11').n === 3 && emitidasNoPeriodo(doTeste, '2025-09', '2026-08') === null && emitidasNoPeriodo(null, '2026-10', '2026-11') === null, 'um mês, antes da fila e sem nada');
}
ok(!/\bca_|valor|\*/.test(COLUNAS_DA_FILA) && /data_criacao/.test(COLUNAS_DAS_VENDAS) && !/\*/.test(COLUNAS_DAS_VENDAS), 'as colunas são explícitas');

console.log(falhas ? `\n${falhas} falha(s).` : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
