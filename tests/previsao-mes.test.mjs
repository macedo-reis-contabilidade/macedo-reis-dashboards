// Teste da previsão do mês pros sócios (assets/js/previsao-mes.js, 03/12/2026, o rascunho que o Samuel pediu: o mês que
// está correndo, semana a semana, com a diferença entre uma semana e outra). O desenho é o do fechamento do mês, que o
// módulo reaproveita (fechamento-mes.js).
// Rodar com: node tests/previsao-mes.test.mjs
// Os números e os nomes são inventados (o repositório é público). Confere: as contas (o lucro previsto pelo caixa, o
// saldo das semanas, o que falta pagar no fim do mês), os rótulos curtos do gráfico, o texto de cada seção com e sem a
// comparação com a semana anterior, o que vem do banco escapado, as listas longas cortadas com o resto numa linha, a
// quebra das páginas (cada seção numa página nova) e o estilo todo dentro de .fe-doc. E que o fechamento segue igual.

import {
  contas, secoesDaPrevisao, htmlDasPaginasDaPrevisao, paginar, CSS, CORES, tituloDaPrevisao, textoDaSemana,
  nomeDoArquivo, mil, rotuloDaSemana, delta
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
const NB = ' ';

// um mês inventado, no formato da consulta do banco
function mesDeTeste({ comparacao = null, clientes = 10, hoje = '2026-12-03' } = {}) {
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
      pago: 50, estornado: 0, tomado: 0, tomado_lista: [],
      grupos: [
        { grupo: 'giros', nome: 'Giros rápidos (cartões e aplicativos)', vence: 30000, pago: 0, aberto: 30000, n: 3 },
        { grupo: 'escritorio', nome: 'Do escritório com os bancos', vence: 5000, pago: 50, aberto: 4950, n: 2 }
      ],
      lista: [
        { grupo: 'giros', desc: 'Giro ' + ESTRANHO, venc: '2026-12-02', v: 10000, aberto: 10000, estornada: false },
        { grupo: 'escritorio', desc: 'Contrato Teste (3/24)', venc: '2026-12-10', v: 2500, aberto: 2450, estornada: false },
        { grupo: 'escritorio', desc: 'Contrato Teste (4/24)', venc: '2026-12-20', v: 2500, aberto: 2500, estornada: true },
        { grupo: 'giros', desc: 'Giro Teste B', venc: '2026-12-22', v: 20000, aberto: 20000, estornada: false }
      ],
      falta: [
        { grupo: 'giros', nome: 'Giros rápidos', hoje: 40000, fim: 10000, obs: '' },
        { grupo: 'direto', nome: 'Empréstimo direto', hoje: 8000, fim: 8000, obs: 'valor original, juros a ser calculado' },
        { grupo: 'escritorio', nome: 'Do escritório com os bancos', hoje: 50000, fim: 45050, obs: '' }
      ]
    },
    semanas: [
      { de: '2026-12-01', ate: '2026-12-06', entra: 4000, entra_aberto: 1000, sai_op: 6000, sai_op_aberto: 5000, sai_emp: 10000, sai_emp_aberto: 10000 },
      { de: '2026-12-07', ate: '2026-12-13', entra: 40000, entra_aberto: 40000, sai_op: 20000, sai_op_aberto: 20000, sai_emp: 2500, sai_emp_aberto: 2450 },
      { de: '2026-12-14', ate: '2026-12-20', entra: 10000, entra_aberto: 10000, sai_op: 20000, sai_op_aberto: 20000, sai_emp: 2500, sai_emp_aberto: 2500 },
      { de: '2026-12-21', ate: '2026-12-27', entra: 5000, entra_aberto: 5000, sai_op: 3000, sai_op_aberto: 3000, sai_emp: 20000, sai_emp_aberto: 20000 },
      { de: '2026-12-28', ate: '2026-12-31', entra: 1000, entra_aberto: 1000, sai_op: 1000, sai_op_aberto: 1000, sai_emp: 0, sai_emp_aberto: 0 }
    ],
    atrasados: {
      despesas: { valor: 9000, parcelas: 4, desde: '2026-05-19', grupos: [{ nome: 'Imposto Teste', n: 3, v: 8000, desde: '2026-05-19' }, { nome: 'Outra ' + ESTRANHO, n: 1, v: 1000, desde: '2026-09-28' }] },
      receitas: {
        valor: clientes * 100, parcelas: clientes * 2, clientes_n: clientes, desde: '2026-07-30',
        clientes: Array.from({ length: clientes }, (_, i) => ({ cli: i === 0 ? 'Atrasado ' + ESTRANHO : 'Atrasado Teste ' + (i + 1), n: 2, desde: '2026-10-30', v: 100 }))
      }
    },
    na_semana: {
      desde: '2026-11-30', entrou: 4000, pagou_op: 3000, pagou_emp: 700, tomou: 0,
      lancadas: { emprestimos: { n: 2, v: 30000, lista: [] }, receitas: { n: 5, v: 1200, lista: [] }, despesas: { n: 1, v: 300, lista: [] } },
      adiadas: [{ desc: 'Aluguel Teste (desconto ref luz)', de: '2026-12-04', para: '2026-12-07', v: 3000 }, { desc: 'Giro ' + ESTRANHO, de: '2026-12-04', para: '2026-12-07', v: 8000 }],
      perdidas: { n: 1, v: 400 }
    },
    comparacao,
    resumo: '*Previsão de dezembro/2026*'
  };
}

const juntar = d => secoesDaPrevisao(d, { logo: '' }).map(s => s.blocos.map(htmlDoBloco).join('\n')).join('\n');

// ---------------------------------------------------------------- as contas
{
  const d = mesDeTeste(), c = contas(d);
  verdade('o lucro previsto é pelo caixa: o que entrou e falta receber, menos o que saiu e falta pagar', c.resultado === 3200 + 57100 - 1800 - 45000, c.resultado);
  verdade('pelo vencimento: o previsto de receita menos o de despesa', c.resultadoVencimento === 10000);
  verdade('as despesas já pagas do mês: as de antes do mês e as do mês', c.pagasDoMes === 5000);
  verdade('os empréstimos do mês: o que vence, o pago, o que falta e os giros', c.empVence === 35000 && c.empPago === 50 && c.empAberto === 34950 && c.empGiros === 30000);
  verdade('o que falta pagar hoje e no fim do mês', c.faltaHoje === 98000 && c.faltaFim === 63050);
  verdade('o saldo de cada semana: entra menos a operação e os empréstimos', c.semanas.map(s => s.saldo).join() === [-12000, 17500, -12500, -18000, 0].join() && c.saldoMes === -25000);
}

// ---------------------------------------------------------------- os rótulos
verdade('o valor curto do gráfico', mil(55382.95) === '55,4 mil' && mil(331.4) === '331' && mil(-13647.09) === '−13,6 mil' && mil(0) === '0' && mil(999.6) === '1,0 mil', [mil(55382.95), mil(331.4), mil(-13647.09), mil(999.6)].join(' | '));
verdade('a semana pelo dia', rotuloDaSemana({ de: '2026-12-01', ate: '2026-12-06' }) === '1 a 6/12' && rotuloDaSemana({ de: '2026-12-28', ate: '2026-12-31' }) === '28 a 31/12');
verdade('a diferença com sinal', delta(7000) === '+R$' + NB + '7.000,00' && delta(-300.5) === '−R$' + NB + '300,50' && delta(0.001) === 'sem mudança', [delta(7000), delta(-300.5), delta(0.001)].join(' | '));
{
  const d = mesDeTeste();
  verdade('o título, a semana e o nome do PDF (sem barra)', tituloDaPrevisao(d) === 'Previsão de dezembro de 2026' && textoDaSemana(d) === 'Semana de 30/11 a 06/12' && nomeDoArquivo(d) === 'Previsão de dezembro de 2026, semana de 30.11', nomeDoArquivo(d));
}

// ---------------------------------------------------------------- as seções, sem a comparação
{
  const d = mesDeTeste(), secoes = secoesDaPrevisao(d, { logo: '' }), html = juntar(d);
  verdade('cinco seções: o resumo, as semanas, as receitas, as despesas e os empréstimos', secoes.length === 5 && /Resumo/.test(htmlDoBloco(secoes[0].blocos[0])) && /Semana a semana/.test(htmlDoBloco(secoes[1].blocos[0])) && /<h2>Receitas/.test(htmlDoBloco(secoes[2].blocos[0])) && /Despesas: a operação/.test(htmlDoBloco(secoes[3].blocos[0])) && /<h2>Empréstimos/.test(htmlDoBloco(secoes[4].blocos[0])));
  verdade('o lucro previsto no resumo, com a explicação do caixa e o que foi pago antes do mês', html.includes('Lucro previsto da operação') && html.includes('R$' + NB + '13.500,00') && html.includes('R$' + NB + '4.000,00 das despesas de dezembro foram pagos ainda em novembro'));
  verdade('sem a foto da semana anterior: o desde segunda e o aviso da primeira previsão', html.includes('Desde segunda, 30/11') && html.includes('É a primeira previsão'));
  verdade('o que mudou: o que entrou, saiu, foi lançado, adiado e perdido', html.includes('Entrou de receitas') && html.includes('Lançado na semana, vencendo em dezembro: 2 empréstimos novos') && html.includes('Adiado: Aluguel Teste, de 04/12 pra 07/12') && html.includes('marcadas como perdidas no Conta Azul: 1'));
  verdade('os pontos de atenção: a semana mais pesada entre as que faltam e o que já venceu', html.includes('A semana mais pesada: 21 a 27/12') && html.includes('Receitas de dezembro que venceram e não entraram (2 parcelas)') && html.includes('Despesas de dezembro que venceram e não foram pagas (1 parcela)'));
  verdade('o gráfico das semanas com as três cores, a semana de hoje marcada e o saldo', html.includes(`fill="${CORES.entra}"`) && html.includes(`fill="${CORES.op}"`) && html.includes(`fill="${CORES.emp}"`) && conta(html, '· esta semana') === 1 && html.includes('saldo −12,0 mil') && html.includes('saldo 17,5 mil'));
  verdade('a tabela das semanas com o que falta entre parênteses e o total', html.includes('(R$' + NB + '1.000,00)') && html.includes('−R$' + NB + '25.000,00'));
  verdade('as consultorias como um tipo de receita', html.includes('<td>Consultorias</td>'));
  verdade('os clientes em atraso: os 8 maiores e o resto numa linha', conta(html, 'Atrasado Teste ') === 7 && html.includes('E mais 2 clientes'));
  verdade('o grupo Outras das despesas: os 5 maiores e o resto', html.includes('Tipo Teste 5') && !html.includes('Tipo Teste 6 ') && html.includes('e mais 2 tipos menores'));
  verdade('as maiores que faltam pagar: só 8, com a vencida em vermelho', conta(html, 'Despesa Teste ') === 7 && !html.includes('Despesa Teste 9') && html.includes('<td class="num err">02/12</td>'));
  verdade('os empréstimos: a parcela estornada pelo banco, a paga em parte e a vencida', html.includes('o banco estornou') && html.includes('faltam R$' + NB + '2.450,00') && html.includes('<td class="num err">02/12</td><td>Giro &lt;img'));
  verdade('o que falta pagar de empréstimos: hoje, no fim do mês e o direto com a observação', html.includes('R$' + NB + '98.000,00 hoje') && html.includes('ficam <b>R$' + NB + '63.050,00</b>') && html.includes('juros a ser calculado'));
  verdade('nada do banco entra cru: os nomes escapados', !html.includes(ESTRANHO) && html.includes('&lt;img src=x onerror=&quot;window.__xss=1&quot;&gt;'));
}

// ---------------------------------------------------------------- com a comparação
{
  const d = mesDeTeste({ comparacao: { desde: '2026-12-07T23:50:00-03:00', receitas_previstas: 53000, despesas_previstas: 50300, resultado: 9000, emprestimos_vence: 35000 } });
  const html = juntar(d);
  verdade('com a foto: desde a previsão anterior, sem o aviso da primeira', html.includes('Desde a previsão de 07/12') && !html.includes('É a primeira previsão'));
  verdade('a diferença de cada número, verde no que melhorou e vermelho no que piorou', html.includes('<span class="dif ok">+R$' + NB + '7.000,00</span>') && html.includes('<span class="dif ok">−R$' + NB + '300,00</span>') && html.includes('<span class="dif ok">+R$' + NB + '4.500,00</span>') && html.includes('<span class="dif cinza">sem mudança</span>'));
}

// ---------------------------------------------------------------- sem nada atrasado e sem semana pesada
{
  const d = mesDeTeste({ clientes: 0 });
  d.receitas.vencido = 0; d.receitas.vencido_n = 0; d.receitas.vencidas = [];
  d.despesas.vencido = 0; d.despesas.vencido_n = 0;
  d.atrasados.despesas = { valor: 0, parcelas: 0, desde: null, grupos: [] };
  d.semanas = d.semanas.map(s => ({ ...s, sai_emp: 0, sai_op: 0 }));
  const html = juntar(d);
  verdade('sem pontos de atenção quando não há o que apontar', !html.includes('Pontos de atenção') && !html.includes('Clientes em atraso de meses anteriores') && html.includes('nada vencido até agora'));
}

// ---------------------------------------------------------------- as páginas
{
  const d = mesDeTeste(), secoes = secoesDaPrevisao(d, { logo: '' });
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
  verdade('o estilo do gráfico das semanas e da diferença', CSS.includes('.fe-doc .semanas{') && CSS.includes('.fe-doc .dif.ok{') && CSS.includes('.fe-doc .tile-sub b.err{'));
}

console.log(`\n${total - falhas} de ${total} conferências ok`);
if (falhas) process.exit(1);
