// Teste da previsão do mês pros sócios (assets/js/previsao-mes.js, 03/12/2026: o mês que está correndo, uma
// atualização por semana, com o que mudou desde a semana anterior). O desenho é o do fechamento do mês, que o módulo
// reaproveita (fechamento-mes.js).
// Rodar com: node tests/previsao-mes.test.mjs
// Os números e os nomes são inventados (o repositório é público). Confere: as contas (o lucro previsto pelo caixa, o
// saldo das semanas), a semana cortada no mês, os rótulos curtos do gráfico, o texto do que mudou ("subiram 1,5%"),
// a comparação com o começo do mês e com a semana anterior, o que foi pago na semana (o pró-labore só quando foi
// pago), o que saiu do relatório a pedido do Samuel (os adiamentos, as perdidas, os clientes em atraso de meses
// anteriores, o total dos empréstimos e, às 19h23, as despesas que venceram antes do mês: ficam só no fechamento),
// o título da comparação nos três casos (o começo do mês, a semana anterior, um dia), o que vem do banco escapado,
// as listas longas cortadas, a quebra das páginas (cada seção numa página nova) e o estilo todo dentro de .fe-doc.
// E que o fechamento segue igual.

import {
  contas, secoesDaPrevisao, htmlDasPaginasDaPrevisao, paginar, CSS, CORES, tituloDaPrevisao, textoDaSemana,
  semanaNoMes, nomeDoArquivo, mil, rotuloDaSemana, delta, porCento, variacao, linhasDaComparacao, comparaComOComeco,
  textoDesde
} from '../assets/js/previsao-mes.js';
import { htmlDoBloco, htmlDasPaginas, tituloDoFechamento } from '../assets/js/fechamento-mes.js';

let falhas = 0, total = 0;
function verdade(nome, cond, extra) {
  total++;
  if (!cond) falhas++;
  console.log((cond ? '  ok ' : 'FALHA') + '  ' + nome + (!cond && extra != null ? '\n        ' + extra : ''));
}
const conta = (txt, trecho) => txt.split(trecho).length - 1;
const ESTRANHO = '<img src=x onerror="window.__xss=1">';
const NB = '\u00a0';
const R$ = v => 'R$' + NB + v;

// um mês inventado, no formato da consulta do banco (a semana de segunda: 30/11, que no mês começa em 01/12)
function mesDeTeste({ comparacao = null, hoje = '2026-12-03', pagouPro = 0, tomou = 0 } = {}) {
  return {
    mes: '2026-12', mes_nome: 'dezembro', mes_ant_nome: 'novembro', mes_prox_nome: 'janeiro', ano: 2026,
    hoje, semana_de: '2026-11-30', semana_ate: '2026-12-06', posicao: '2026-12-03T17:50:15-03:00',
    receitas: {
      previstas: 60000, rec_antes: 500, rec_mes: 2500, a_receber: 57100, vencido: 300, vencido_n: 2,
      vencidas: [{ cli: 'Cliente ' + ESTRANHO, v: 200, n: 1, desde: '2026-12-01' }, { cli: 'Cliente Teste B', v: 100, n: 1, desde: '2026-12-02' }],
      por_tipo: [
        { nome: 'Honorários mensais', previsto: 50000, recebido: 2000, a_receber: 48000 },
        { nome: 'Consultorias', previsto: 7000, recebido: 0, a_receber: 7000 },
        { nome: 'Outras', previsto: 3000, recebido: 1000, a_receber: 2100 }
      ],
      outras: [{ nome: 'Outras receitas ' + ESTRANHO, v: 3000 }],
      entrou: 3200, entrou_do_mes: 2500, entrou_atrasados: 700, entrou_adiantados: 0
    },
    despesas: {
      previstas: 50000, prev_op: 40000, prev_pro: 10000, n: 60, pago_antes: 4000, pago_mes: 1000, a_pagar: 45000,
      a_pagar_op: 35000, a_pagar_pro: 10000, vencido: 150, vencido_n: 1,
      por_tipo: [{ nome: 'Pró-labore', previsto: 10000, pago: 0, a_pagar: 10000 }, { nome: 'Folha dos funcionários', previsto: 15000, pago: 0, a_pagar: 15000 }, { nome: 'Outras', previsto: 25000, pago: 5000, a_pagar: 20000 }],
      outras: Array.from({ length: 7 }, (_, i) => ({ nome: 'Tipo Teste ' + (i + 1), v: 1000 - i * 10 })),
      maiores: Array.from({ length: 12 }, (_, i) => ({ desc: i === 0 ? 'Despesa ' + ESTRANHO : 'Despesa Teste ' + (i + 1), venc: i === 1 ? '2026-12-02' : '2026-12-15', v: 3000 - i * 100, tipo: 'Tipo Teste' })),
      saiu: 1800, saiu_op: 1800, saiu_pro: 0, saiu_atrasados: 800, saiu_adiantados: 0
    },
    emprestimos: {
      pago: 50, estornado: 0, aberto_ca: 32450, aberto_estornado: 2500, estornadas: 1, tomado: tomou, tomado_lista: tomou ? [{ desc: 'Giro Teste C', dia: '2026-12-02', v: tomou }] : [],
      grupos: [
        { grupo: 'giros', nome: 'Giros rápidos (cartões e aplicativos)', vence: 30000, pago: 0, aberto: 30000, n: 3 },
        { grupo: 'escritorio', nome: 'Do escritório com os bancos', vence: 5000, pago: 50, aberto: 4950, n: 2 }
      ],
      lista: [
        { grupo: 'giros', desc: 'Giro ' + ESTRANHO, venc: '2026-12-02', v: 10000, aberto: 10000, estornada: false },
        { grupo: 'escritorio', desc: 'Contrato Teste (3/24)', venc: '2026-12-10', v: 2500, aberto: 2450, estornada: false },
        { grupo: 'escritorio', desc: 'Contrato Teste (4/24)', venc: '2026-12-20', v: 2500, aberto: 2500, estornada: true, tentativas: 9, ultima: '2026-12-31' },
        { grupo: 'giros', desc: 'Giro Teste B', venc: '2026-12-22', v: 20000, aberto: 20000, estornada: false }
      ],
      // o formato do rascunho de antes: o relatório não mostra mais o total que falta pagar
      falta: [{ grupo: 'direto', nome: 'Empréstimo direto', hoje: 8000, fim: 8000, obs: 'valor original, juros a ser calculado' }]
    },
    semanas: [
      { de: '2026-12-01', ate: '2026-12-06', entra: 4000, entra_aberto: 1000, sai_op: 6000, sai_op_aberto: 5000, sai_emp: 10000, sai_emp_aberto: 10000 },
      { de: '2026-12-07', ate: '2026-12-13', entra: 40000, entra_aberto: 40000, sai_op: 20000, sai_op_aberto: 20000, sai_emp: 2500, sai_emp_aberto: 2450 },
      { de: '2026-12-14', ate: '2026-12-20', entra: 10000, entra_aberto: 10000, sai_op: 20000, sai_op_aberto: 20000, sai_emp: 2500, sai_emp_aberto: 2500 },
      { de: '2026-12-21', ate: '2026-12-27', entra: 5000, entra_aberto: 5000, sai_op: 3000, sai_op_aberto: 3000, sai_emp: 20000, sai_emp_aberto: 20000 },
      { de: '2026-12-28', ate: '2026-12-31', entra: 1000, entra_aberto: 1000, sai_op: 1000, sai_op_aberto: 1000, sai_emp: 0, sai_emp_aberto: 0 }
    ],
    // o formato do rascunho de antes: o relatório não mostra mais o que venceu antes do mês (fica com o fechamento)
    atrasados: {
      despesas: { valor: 9000, parcelas: 4, desde: '2026-05-19', grupos: [{ nome: 'Imposto Teste', n: 3, v: 8000, desde: '2026-05-19' }, { nome: 'Outra ' + ESTRANHO, n: 1, v: 1000, desde: '2026-09-28' }] },
      receitas: { valor: 1000, parcelas: 20, clientes_n: 10, desde: '2026-07-30', clientes: [{ cli: 'Atrasado Teste', n: 2, desde: '2026-10-30', v: 100 }] }
    },
    na_semana: {
      entrou: 3200, pagou_op: 1800, pagou_pro: pagouPro, pagou_emp: 700, tomou,
      // o formato do rascunho de antes: os lançados, os adiados e as perdidas não aparecem mais
      lancadas: { emprestimos: { n: 2, v: 30000, lista: [] } },
      adiadas: [{ desc: 'Aluguel Teste', de: '2026-12-04', para: '2026-12-07', v: 3000 }],
      perdidas: { n: 1, v: 400 }
    },
    comparacao
  };
}

const juntar = d => secoesDaPrevisao(d, { logo: '' }).map(s => s.blocos.map(htmlDoBloco).join('\n')).join('\n');
const COMECO = { desde: '2026-12-01', base: 'refeita', receitas_previstas: 58000, despesas_previstas: 49000, resultado: 14000, emprestimos_vence: 35000 };

// ---------------------------------------------------------------- as contas
{
  const d = mesDeTeste(), c = contas(d);
  verdade('o lucro previsto é pelo caixa: o que entrou e falta receber, menos o que saiu e falta pagar', c.resultado === 3200 + 57100 - 1800 - 45000, c.resultado);
  verdade('pelo vencimento: o previsto de receita menos o de despesa', c.resultadoVencimento === 10000);
  verdade('as despesas já pagas do mês: as de antes do mês e as do mês', c.pagasDoMes === 5000);
  verdade('os empréstimos do mês: o que vence, o pago, o que falta e os giros', c.empVence === 35000 && c.empPago === 50 && c.empAberto === 34950 && c.empGiros === 30000);
  verdade('sem o total que falta pagar dos empréstimos (não é do mês)', !('faltaHoje' in c) && !('faltaFim' in c));
  verdade('o saldo de cada semana: entra menos a operação e os empréstimos', c.semanas.map(s => s.saldo).join() === [-12000, 17500, -12500, -18000, 0].join() && c.saldoMes === -25000);
}

// ---------------------------------------------------------------- a semana do relatório, cortada no mês
{
  const d = mesDeTeste();
  verdade('a primeira semana do mês começa no dia 1º (a segunda era 30/11)', textoDaSemana(d) === 'Semana de 01/12 a 06/12' && semanaNoMes(d).de === '2026-12-01', textoDaSemana(d));
  verdade('o título e o nome do PDF (sem barra)', tituloDaPrevisao(d) === 'Previsão de dezembro de 2026' && nomeDoArquivo(d) === 'Previsão de dezembro de 2026, semana de 01.12', nomeDoArquivo(d));
  verdade('a semana do meio do mês fica de segunda a domingo', textoDaSemana({ ...d, semana_de: '2026-12-07', semana_ate: '2026-12-13' }) === 'Semana de 07/12 a 13/12');
  verdade('a última semana acaba no fim do mês', textoDaSemana({ ...d, semana_de: '2026-12-28', semana_ate: '2027-01-03' }) === 'Semana de 28/12 a 31/12');
  verdade('o mês que começa num domingo: um dia só', textoDaSemana({ mes: '2026-11', semana_de: '2026-10-26', semana_ate: '2026-11-01' }) === 'Dia 01/11');
  verdade('sem a semana, nada', textoDaSemana({ mes: '2026-12' }) === '' && semanaNoMes({ mes: '2026-12' }) === null);
}

// ---------------------------------------------------------------- os rótulos e o texto do que mudou
verdade('o valor curto do gráfico', mil(55382.95) === '55,4 mil' && mil(331.4) === '331' && mil(-13647.09) === '−13,6 mil' && mil(0) === '0' && mil(999.6) === '1,0 mil', [mil(55382.95), mil(331.4), mil(-13647.09), mil(999.6)].join(' | '));
verdade('a semana pelo dia', rotuloDaSemana({ de: '2026-12-01', ate: '2026-12-06' }) === '1 a 6/12' && rotuloDaSemana({ de: '2026-12-28', ate: '2026-12-31' }) === '28 a 31/12');
verdade('a diferença com sinal', delta(7000) === '+' + R$('7.000,00') && delta(-300.5) === '−' + R$('300,50') && delta(0.001) === 'sem mudança', [delta(7000), delta(-300.5), delta(0.001)].join(' | '));
verdade('a porcentagem com uma casa, sem sinal', porCento(1.5) === '1,5%' && porCento(-64.39) === '64,4%');
verdade('as receitas subiram: a porcentagem e os reais', variacao(76391.46, 75231.19) === 'subiram 1,5% (+' + R$('1.160,27') + ')', variacao(76391.46, 75231.19));
verdade('os empréstimos subiram 64,4%', variacao(94717.22, 57618.48) === 'subiram 64,4% (+' + R$('37.098,74') + ')', variacao(94717.22, 57618.48));
verdade('o lucro caiu, só em reais e no singular', variacao(5418.37, 5936.97, { plural: false, comPct: false }) === 'caiu ' + R$('518,60'), variacao(5418.37, 5936.97, { plural: false, comPct: false }));
verdade('as despesas caíram', variacao(900, 1000) === 'caíram 10,0% (−' + R$('100,00') + ')', variacao(900, 1000));
verdade('sem mudança, e a mudança pequena demais pra porcentagem', variacao(100, 100.001) === 'sem mudança' && variacao(76396.46, 76391.46) === 'subiram menos de 0,1% (+' + R$('5,00') + ')', variacao(76396.46, 76391.46));
verdade('sem nada antes, só os reais', variacao(100, 0) === 'subiram ' + R$('100,00'));

// ---------------------------------------------------------------- as seções, na primeira semana do mês (a comparação com o começo do mês)
{
  const d = mesDeTeste({ comparacao: COMECO }), secoes = secoesDaPrevisao(d, { logo: '' }), html = juntar(d);
  verdade('cinco seções: o resumo, as semanas, as receitas, as despesas e os empréstimos', secoes.length === 5 && /Resumo/.test(htmlDoBloco(secoes[0].blocos[0])) && /Semana a semana/.test(htmlDoBloco(secoes[1].blocos[0])) && /<h2>Receitas/.test(htmlDoBloco(secoes[2].blocos[0])) && /Despesas: a operação/.test(htmlDoBloco(secoes[3].blocos[0])) && /<h2>Empréstimos/.test(htmlDoBloco(secoes[4].blocos[0])));
  verdade('a semana no alto, cortada no mês', html.includes('<b>Semana de 01/12 a 06/12.</b>'));
  verdade('o lucro previsto no resumo, com a explicação do caixa e o que foi pago antes do mês', html.includes('Lucro previsto da operação') && html.includes(R$('13.500,00')) && html.includes(R$('4.000,00') + ' das despesas de dezembro foram pagos ainda em novembro'));
  verdade('a comparação com o começo do mês: as duas datas e a diferença de cada número', html.includes('O que mudou desde o começo do mês') && html.includes('<th class="num">Em 01/12</th>') && html.includes('<th class="num">Em 03/12</th>') && html.includes('subiram 3,4% (+' + R$('2.000,00') + ')') && html.includes('caiu ' + R$('500,00')), html.slice(html.indexOf('O que mudou'), html.indexOf('O que mudou') + 1800));
  verdade('verde no que melhorou, vermelho no que piorou, cinza no que não mudou', html.includes('<td class="num dif ok">subiram 3,4%') && html.includes('<td class="num dif err">subiram 2,0%') && html.includes('<td class="num dif err">caiu') && html.includes('<td class="num dif cinza">sem mudança</td>'));
  verdade('a previsão do começo do mês remontada pelo Conta Azul, dito', html.includes('A previsão de 01/12 foi remontada pelo Conta Azul'));
  verdade('as quatro linhas da comparação', linhasDaComparacao(d).map(l => l.rotulo).join(' | ') === 'Receitas previstas pra dezembro | Despesas previstas: operação e pró-labore | Lucro previsto da operação | Empréstimos que vencem em dezembro' && comparaComOComeco(d));
  verdade('o que entrou e foi pago na semana, sem o pró-labore quando ele não foi pago', html.includes('Na semana: o que entrou e o que foi pago') && html.includes('<span>Receitas recebidas</span><span class="q">' + R$('3.200,00')) && html.includes('<span>Despesas da operação pagas</span><span class="q">' + R$('1.800,00')) && html.includes('<span>Parcelas de empréstimos pagas</span>') && !html.includes('Pró-labore pago') && !html.includes('Empréstimos tomados'));
  verdade('fora do relatório: o "saiu da operação e do pró-labore", os lançados, os adiamentos e as perdidas', !html.includes('Saiu da operação') && !html.includes('Lançado na semana') && !html.includes('Adiado') && !html.includes('perdidas'));
  verdade('fora do relatório: os clientes em atraso de meses anteriores', !html.includes('Clientes em atraso') && !html.includes('Atrasado Teste') && !html.includes('a receber de'));
  verdade('fora do relatório: o total que falta pagar dos empréstimos', !html.includes('O que falta pagar') && !html.includes('juros a ser calculado') && !html.includes('No fim de dezembro'));
  verdade('os pontos de atenção: a semana mais pesada e o que já venceu no mês', html.includes('A semana mais pesada: 21 a 27/12') && html.includes('Receitas de dezembro que venceram e não entraram (2 parcelas)') && html.includes('Despesas de dezembro que venceram e não foram pagas (1 parcela)'));
  verdade('fora do relatório: as despesas que venceram antes do mês (ficam no fechamento)', !html.includes('meses anteriores sem pagar') && !html.includes('Venceram antes de dezembro') && !html.includes('Imposto Teste') && !html.includes('19/05/2026') && !html.includes('Fora daqui'));
  verdade('o gráfico das semanas com as três cores, a semana de hoje marcada e o saldo', html.includes(`fill="${CORES.entra}"`) && html.includes(`fill="${CORES.op}"`) && html.includes(`fill="${CORES.emp}"`) && conta(html, '· esta semana') === 1 && html.includes('saldo −12,0 mil') && html.includes('saldo 17,5 mil'));
  verdade('a tabela das semanas com o que falta entre parênteses e o total', html.includes('(' + R$('1.000,00') + ')') && html.includes('−' + R$('25.000,00')) && html.includes('sem o que ficou de meses anteriores (esse fica com o fechamento)'));
  verdade('as consultorias como um tipo de receita', html.includes('<td>Consultorias</td>'));
  verdade('o grupo Outras das despesas: os 5 maiores e o resto', html.includes('Tipo Teste 5') && !html.includes('Tipo Teste 6 ') && html.includes('e mais 2 tipos menores'));
  verdade('as maiores que faltam pagar: só 8, com a vencida em vermelho', conta(html, 'Despesa Teste ') === 7 && !html.includes('Despesa Teste 9') && html.includes('<td class="num err">02/12</td>'));
  verdade('os empréstimos: a parcela estornada pelo banco (quantas vezes ele tentou), a paga em parte e a vencida', html.includes('<td class="cinza">o banco estornou 9 vezes, até 31/12</td>') && html.includes('faltam ' + R$('2.450,00')) && html.includes('<td class="num err">02/12</td><td>Giro &lt;img'));
  // 28/12/2026: a parcela atrasada que o banco debita e estorna todo dia está paga no Conta Azul, e ainda falta
  verdade('o que falta dos empréstimos, separado: o que está no Conta Azul e o que o banco estornou', html.includes('<b>' + R$('30.000,00') + '</b> em giros, faltam <b>' + R$('32.450,00') + '</b> e <b>' + R$('2.500,00') + '</b> que o banco estornou') && html.includes('<b>' + R$('32.450,00') + '</b> em aberto no Conta Azul e <b>' + R$('2.500,00') + '</b> que o banco estornou'));
  verdade('e o ponto de atenção dele', html.includes('Empréstimos que o banco debitou e estornou (1 parcela): no Conta Azul estão como pagos</span><span class="q err">' + R$('2.500,00')));
  const antiga = mesDeTeste(); delete antiga.emprestimos.aberto_ca; delete antiga.emprestimos.aberto_estornado; delete antiga.emprestimos.estornadas;
  verdade('a leitura de antes, sem os dois números: um só, como era', juntar(antiga).includes('em giros, faltam <b>' + R$('34.950,00') + '</b></') && !juntar(antiga).includes('que o banco estornou'));
  verdade('nada do banco entra cru: os nomes escapados', !html.includes(ESTRANHO) && html.includes('&lt;img src=x onerror=&quot;window.__xss=1&quot;&gt;'));
}

// ---------------------------------------------------------------- nas outras semanas: a comparação com a foto da semana anterior
{
  const d = mesDeTeste({
    hoje: '2026-12-14', pagouPro: 2500, tomou: 8000,
    comparacao: { desde: '2026-12-07', base: 'foto', receitas_previstas: 60000, despesas_previstas: 52000, resultado: 13000, emprestimos_vence: 30000 }
  });
  d.semana_de = '2026-12-07'; d.semana_ate = '2026-12-13';
  const html = juntar(d);
  verdade('a comparação com a semana anterior, sem a nota da previsão remontada', html.includes('O que mudou desde a semana anterior') && html.includes('<th class="num">Em 07/12</th>') && html.includes('<th class="num">Em 14/12</th>') && !html.includes('remontada') && !comparaComOComeco(d) && textoDesde(d) === 'desde a semana anterior');
  // a aba aberta no meio da semana: os números da hora contra a foto da segunda, com o dia
  const meio = { ...d, hoje: '2026-12-16' }, hm = juntar(meio);
  verdade('aberta no meio da semana: o que mudou desde o dia da foto', textoDesde(meio) === 'desde 07/12' && hm.includes('O que mudou desde 07/12') && hm.includes('<th class="num">Em 16/12</th>'), textoDesde(meio));
  verdade('as despesas que caíram em verde e os empréstimos que subiram em vermelho', html.includes('<td class="num dif cinza">sem mudança</td>') && html.includes('<td class="num dif ok">caíram 3,8%') && html.includes('<td class="num dif err">subiram 16,7%'));
  verdade('o pró-labore pago e o empréstimo tomado na semana aparecem quando houve', html.includes('<span>Pró-labore pago</span><span class="q">' + R$('2.500,00')) && html.includes('<span>Empréstimos tomados</span><span class="q">' + R$('8.000,00')));
  verdade('o prejuízo previsto com o sinal na comparação', (() => {
    const p = mesDeTeste({ comparacao: { ...COMECO, resultado: 2000 } });
    p.despesas.a_pagar = 60000;
    const h = juntar(p);
    return h.includes('Prejuízo previsto da operação') && h.includes('<td class="num">−' + R$('1.500,00') + '</td>') && h.includes('caiu ' + R$('3.500,00'));
  })());
}

// ---------------------------------------------------------------- sem a comparação, sem nada atrasado e sem semana pesada
{
  const d = mesDeTeste();
  d.receitas.vencido = 0; d.receitas.vencido_n = 0; d.receitas.vencidas = [];
  d.despesas.vencido = 0; d.despesas.vencido_n = 0;
  d.emprestimos.aberto_ca += d.emprestimos.aberto_estornado; d.emprestimos.aberto_estornado = 0; d.emprestimos.estornadas = 0;
  d.semanas = d.semanas.map(s => ({ ...s, sai_emp: 0, sai_op: 0 }));
  const html = juntar(d);
  verdade('sem a comparação, sem o quadro dela', !html.includes('O que mudou') && linhasDaComparacao(d).length === 0);
  verdade('sem pontos de atenção quando não há o que apontar', !html.includes('Pontos de atenção') && html.includes('nada vencido até agora') && !html.includes('Fora daqui'));
  verdade('sem débito estornado, o que falta dos empréstimos é um número só', html.includes('faltam <b>' + R$('34.950,00') + '</b>') && !html.includes('que o banco estornou') && html.includes('nada tomado em dezembro até agora'));
}

// ---------------------------------------------------------------- desde quando é a comparação (o título e o resumo do banco)
{
  const base = { mes: '2026-12', hoje: '2026-12-07' };
  verdade('a primeira semana, com a foto da segunda anterior tirada ainda no mês de antes: desde o começo do mês',
    textoDesde({ ...base, comparacao: { desde: '2026-11-30', base: 'foto' } }) === 'desde o começo do mês');
  verdade('a primeira semana, com a previsão do dia 1º remontada: desde o começo do mês',
    textoDesde({ ...base, comparacao: { desde: '2026-12-01', base: 'refeita' } }) === 'desde o começo do mês');
  verdade('o mês que começa numa segunda: a foto do dia 1º é o começo do mês',
    textoDesde({ mes: '2027-02', hoje: '2027-02-08', comparacao: { desde: '2027-02-01', base: 'foto' } }) === 'desde o começo do mês');
  verdade('a foto de 7 dias antes: desde a semana anterior',
    textoDesde({ mes: '2026-12', hoje: '2026-12-21', comparacao: { desde: '2026-12-14', base: 'foto' } }) === 'desde a semana anterior');
  verdade('a virada do ano conta os dias certos', textoDesde({ mes: '2027-01', hoje: '2027-01-11', comparacao: { desde: '2027-01-04', base: 'foto' } }) === 'desde a semana anterior');
  verdade('a foto que faltou (a de 14 dias antes): desde o dia',
    textoDesde({ mes: '2026-12', hoje: '2026-12-21', comparacao: { desde: '2026-12-07', base: 'foto' } }) === 'desde 07/12');
  verdade('sem a comparação, nada', textoDesde({ mes: '2026-12', hoje: '2026-12-07' }) === '' && textoDesde({ mes: '2026-12', comparacao: {} }) === '');
  const h = juntar(mesDeTeste({ hoje: '2026-12-07', comparacao: { desde: '2026-11-30', base: 'foto', receitas_previstas: 58000, despesas_previstas: 49000, resultado: 14000, emprestimos_vence: 35000 } }));
  verdade('a primeira semana pela foto: o título do começo do mês, a data da foto na coluna e sem a nota da remontada', h.includes('O que mudou desde o começo do mês') && h.includes('<th class="num">Em 30/11</th>') && h.includes('<th class="num">Em 07/12</th>') && !h.includes('remontada'));
}

// ---------------------------------------------------------------- as páginas
{
  const d = mesDeTeste({ comparacao: COMECO }), secoes = secoesDaPrevisao(d, { logo: '' });
  const UTIL = 900, medir = html => 60 + 24 * conta(html, '<tr') + 40 * conta(html, '<h3>') + (html.includes('class="semanas"') ? 300 : 0);
  const paginas = paginar(secoes, medir, UTIL);
  const html = htmlDasPaginasDaPrevisao(d, paginas);
  const inicio = i => paginas.findIndex(p => p.some(h => h.includes(['Resumo', 'Semana a semana', '<h2>Receitas', 'Despesas: a operação', '<h2>Empréstimos'][i])));
  verdade('cada seção começa numa página nova, na ordem', [0, 1, 2, 3, 4].every(i => inicio(i) >= 0) && [1, 2, 3, 4].every(i => inicio(i) > inicio(i - 1)));
  verdade('nenhuma página passa da altura', paginas.every(p => p.reduce((s, h) => s + medir(h), 0) <= UTIL || p.length === 1));
  verdade('o rodapé com o título da previsão e a página', conta(html, 'Previsão de dezembro de 2026 · uso interno dos sócios') === paginas.length && html.includes(`página ${paginas.length} de ${paginas.length}`));
}

// ---------------------------------------------------------------- o fechamento segue igual
{
  const pags = [['<p>a</p>'], ['<p>b</p>']];
  const html = htmlDasPaginas({ mes_nome: 'novembro', ano: 2026 }, pags);
  verdade('o rodapé do fechamento sem o título passado segue com o do fechamento', conta(html, tituloDoFechamento({ mes_nome: 'novembro', ano: 2026 }) + ' · uso interno dos sócios') === 2);
}

// ---------------------------------------------------------------- o estilo
{
  const css = CSS.replace(/\/\*[\s\S]*?\*\//g, '');
  const regras = css.split('}').map(r => r.split('{')[0].trim()).filter(Boolean);
  const fora = regras.flatMap(r => r.split(',').map(x => x.trim())).filter(sel => sel && !sel.startsWith('.fe-doc'));
  verdade('todo o estilo da previsão fica dentro de .fe-doc (não mexe na tela)', fora.length === 0, fora.join(' | '));
  verdade('o estilo do gráfico das semanas e da diferença', CSS.includes('.fe-doc .semanas{') && CSS.includes('.fe-doc .dif.ok{') && CSS.includes('.fe-doc td.dif{') && CSS.includes('.fe-doc .tile-sub b.err{'));
}

console.log(`\n${total - falhas} de ${total} conferências ok`);
if (falhas) process.exit(1);
