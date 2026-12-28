// Teste do fechamento do mês pros sócios (assets/js/fechamento-mes.js, 03/12/2026, o "Vai" do Samuel às 14h11): o
// relatório da aba Fechamento dos Relatórios Vivos, que vai em PDF pro grupo do WhatsApp com o Diego, com os números da
// função relatorio_fechamento_dados do banco.
// Rodar com: node tests/fechamento-mes.test.mjs
// Os números e os nomes são inventados (o repositório é público). Confere: as contas do relatório, o texto de cada
// seção, o que vem do banco escapado, a quebra das tabelas entre as páginas (paginar com uma régua de mentira: nenhuma
// linha perdida nem repetida, o título no primeiro pedaço, o total no último, nenhuma página acima da altura), os meses
// da aba, o endereço do botão do aviso no chat e o estilo todo dentro de .fe-doc.

import {
  brl, esc, contas, secoesDoFechamento, htmlDaTabela, htmlDoBloco, paginar, rodapeDaPagina, htmlDasPaginas, CSS,
  tituloDoFechamento, nomeDoArquivo, textoDaPosicao, PAGINA, MM, alturaUtilPx, larguraUtilMm,
  mesesDoFechamento, mesAnterior, mesSeguinte, rotuloDoMes, mesDoEndereco, textoDoErro, PRIMEIRO_MES
} from '../assets/js/fechamento-mes.js';
import { acaoDoAviso } from '../assets/js/chat-equipe.js';

let falhas = 0, total = 0;
function verdade(nome, cond, extra) {
  total++;
  if (!cond) falhas++;
  console.log((cond ? '  ok ' : 'FALHA') + '  ' + nome + (!cond && extra != null ? '\n        ' + extra : ''));
}
const conta = (txt, trecho) => txt.split(trecho).length - 1;
const ESTRANHO = '<img src=x onerror="window.__xss=1">';

// um mês inventado, no formato da função do banco
function mesDeTeste({ clientes = 17, lucro = true, tomou = true, estornado = 1200, comAntes = true } = {}) {
  const lista = Array.from({ length: clientes }, (_, i) => ({ cli: i === 0 ? 'Cliente ' + ESTRANHO : 'Cliente Teste ' + (i + 1), v: 100 + i, n: 1 + (i % 3), oques: i % 2 ? ['honorário', 'adicional anual'] : ['honorário'] }));
  const inad = lista.reduce((s, x) => s + x.v, 0), parc = lista.reduce((s, x) => s + x.n, 0);
  const entraram = lucro ? 50000 : 20000;
  return {
    mes: '2026-11', mes_nome: 'novembro', mes_ant_nome: 'outubro', mes_prox_nome: 'dezembro', ano: 2026,
    posicao: '2026-12-03T14:20:17-03:00',
    receitas: {
      previstas: 60000, prev_no_mes: 45000, prev_antes: 1000, prev_depois: 0, prev_aberto: 14000, entraram, do_mes: 45000, atrasados: 4000, adiantados: 1000,
      por_tipo: [
        { nome: 'Honorários mensais', previsto: 40000, recebido: 32000, aberto: 8000 },
        { nome: 'Adicional anual', previsto: 15000, recebido: 10000, aberto: 5000 },
        { nome: 'Outras', previsto: 5000, recebido: 4000, aberto: 1000 }
      ],
      outras: [{ nome: 'Outras receitas ' + ESTRANHO, v: 3000 }, { nome: 'Comissões', v: 2000 }]
    },
    inadimplentes: { valor: inad, parcelas: parc, clientes: lista },
    lucro_operacao: entraram - 30000 - 10000,
    pagas: {
      total: 30000 + 10000 + 25000, operacao: 30000,
      operacao_por_tipo: [{ nome: 'Folha dos funcionários', v: 12000 }, { nome: 'Aluguel', v: 8000 }, { nome: 'Outras', v: 10000 }],
      outras: [{ nome: 'Plano de saúde', v: 6000 }, { nome: 'Internet', v: 3000 }], outras_resto_n: 18, outras_resto_v: 1000,
      prolabore: 10000, emprestimos: 25000
    },
    nao_pagas: { despesas: 80, abertas: 2, valor: 1500, lista: [{ desc: 'Despesa Teste (3/12)', venc: '2026-11-09', v: 1000 }, { desc: 'Outra ' + ESTRANHO, venc: '2026-11-20', v: 500 }], pagas_depois_n: 1, pagas_depois_v: 300 },
    empurradas: { n: 1, valor: 400, pela_sequencia: true, lista: [{ desc: 'Luz Teste (2/9)', venceria: '2026-11-18', vence: '2026-12-02', v: 400, situacao: 'paga em 02/12' }] },
    emprestimos: {
      tomado: tomou ? 20000 : 0, tomado_por: tomou ? [{ nome: 'Banco Teste (cartão)', v: 15000 }, { nome: 'Aplicativo Teste', v: 5000 }] : [],
      pago: 25000, saldo: tomou ? 5000 : 25000,
      grupos: [
        { id: 'gs', nome: 'Giros e no nome do Samuel', tomou: tomou ? 20000 : 0, pagou: 18000, estornado: 0, partes: [{ nome: 'Giros rápidos (cartões e aplicativos)', v: 12000 }, { nome: 'Empréstimos no nome do Samuel', v: 6000 }] },
        { id: 'escritorio', nome: 'Do escritório com os bancos', tomou: 0, pagou: 7000, estornado, partes: [] }
      ],
      antes: comAntes ? { valor: 3000, quando: 'venciam em outubro', lista: [{ desc: 'Giro Teste', vencia: null, giro: 'setembro', v: 2000, pago: '2026-11-06' }, { desc: 'Contrato Teste (9/30)', vencia: '2026-10-25', giro: null, v: 1000, pago: '2026-11-09' }] }
        : { valor: 0, quando: 'venciam antes de novembro', lista: [] },
      falta: [{ grupo: 'samuel', nome: 'Empréstimos no nome do Samuel', v: 60000, obs: '' }, { grupo: 'escritorio', nome: 'Do escritório com os bancos', v: 30000, obs: '' },
        { grupo: 'direto', nome: 'Empréstimo direto', v: 10000, obs: 'valor original, juros a ser calculado' }]
    },
    atrasados: {
      despesas: { valor: 9000, parcelas: 4, desde: '2026-05-19', grupos: [{ nome: 'Imposto Teste', n: 3, v: 7000, desde: '2026-05-19' }, { nome: 'Parcelamento Teste', n: 1, v: 2000, desde: '2026-09-28' }] },
      receitas: { valor: 2500, parcelas: 5, clientes_n: 2, desde: '2026-07-30', clientes: [{ cli: 'Cliente Antigo 1', n: 3, desde: '2026-07-30', v: 1500 }, { cli: 'Cliente Antigo 2', n: 2, desde: '2026-10-30', v: 1000 }] }
    },
    resumo: '*Fechamento de novembro/2026*'
  };
}

console.log('\n— as contas');
{
  const d = mesDeTeste();
  const c = contas(d);
  verdade('o recebido do previsto: o que entrou no mês, antes e depois', c.recebidoPrev === 46000, c.recebidoPrev);
  verdade('o lucro da operação: o recebido menos a operação e o pró-labore', c.sobra === 10000, c.sobra);
  verdade('o passivo: o pago menos o tomado', c.saldoEmp === 5000, c.saldoEmp);
  verdade('o total pago: a operação, o pró-labore e os empréstimos', c.pagasTotal === 65000, c.pagasTotal);
  verdade('o que falta pagar, no total e por grupo (o direto vai com os giros e o Samuel)', c.faltaTotal === 100000 && c.faltaGs === 70000 && c.faltaEsc === 30000 && c.faltaTer === 0, JSON.stringify(c));
  verdade('o real com o espaço que não quebra', brl(1234.5) === 'R$ 1.234,50' && brl(null) === 'R$ 0,00', brl(1234.5));
}

console.log('\n— as seções');
{
  const d = mesDeTeste();
  const secoes = secoesDoFechamento(d);
  const html = secoes.map(s => s.blocos.map(htmlDoBloco).join('')).join('');
  verdade('cinco seções: o resumo, as receitas, os inadimplentes, as despesas e os empréstimos', secoes.length === 5);
  verdade('o título e a posição do Conta Azul', html.includes('<h1>Fechamento de novembro de 2026</h1>') && html.includes('Posição do Conta Azul em <b>03/12/2026, às 14h20</b>.'));
  verdade('o lucro da operação, e o passivo que caiu', html.includes('Lucro da operação') && html.includes('Empréstimos: o passivo caiu') && !html.includes('Prejuízo'));
  verdade('tudo o que vem do banco sai escapado (o cliente, a categoria, a despesa)', !html.includes(ESTRANHO) && conta(html, esc(ESTRANHO)) === 3, conta(html, esc(ESTRANHO)));
  verdade('o grupo Outras das receitas, pelo nome', html.includes('O grupo Outras junta: Outras receitas ' + esc(ESTRANHO) + ' R$ 3.000,00 · Comissões R$ 2.000,00.'));
  verdade('o grupo Outras da operação, "e mais 18 tipos menores"', html.includes('Plano de saúde R$ 6.000,00 · Internet R$ 3.000,00 e mais 18 tipos menores.'));
  const d1 = mesDeTeste(); d1.pagas.outras_resto_n = 1;
  verdade('um só: "e mais 1 tipo menor"', secoesDoFechamento(d1)[3].blocos.map(htmlDoBloco).join('').includes('e mais 1 tipo menor.'));
  verdade('os inadimplentes do mês: uma linha por cliente (e as 2 de meses anteriores), com as parcelas e os clientes',
    conta(html, '<td class="pos">') === 17 + 2 && html.includes('33 parcelas, de 17 clientes') && html.includes('De novembro: '));
  verdade('a parcela paga só no mês seguinte vai na nota, no singular', html.includes('Outra foi paga só em dezembro: R$ 300,00.'));
  const d2 = mesDeTeste(); d2.nao_pagas.pagas_depois_n = 4;
  const d3 = mesDeTeste(); d3.nao_pagas.lista[0].estornada = true; const h3 = secoesDoFechamento(d3)[3].blocos.map(htmlDoBloco).join('');
  verdade('a parcela de empréstimo que o banco estornou: a linha diz, e só ela', conta(h3, 'o banco debitou e estornou</span>') === 1 && h3.includes('Despesa Teste (3/12)<span class="nota-cel">o banco debitou e estornou</span></td>') && !html.includes('o banco debitou e estornou</span>'));
  verdade('e no plural', secoesDoFechamento(d2)[3].blocos.map(htmlDoBloco).join('').includes('Outras 4 foram pagas só em dezembro'));
  verdade('a sequência das parcelas (antes do registro das trocas) vai dita', html.includes('O Conta Azul não guarda a data antiga.'));
  verdade('o débito que o banco estornou vai na linha do escritório', html.includes('sem os R$ 1.200,00 que o banco debitou e estornou no mesmo dia'));
  verdade('o giro e a parcela que venciam antes do mês', html.includes('giro de setembro') && html.includes('vencia em 25/10') && html.includes('Do que foi pago, R$ 3.000,00 venciam em outubro'));
  verdade('o falta pagar com a nota do direto e as porcentagens', html.includes('valor original, juros a ser calculado') && html.includes('70% está nos giros e no nome do Samuel (com o direto), 30% é do escritório com os bancos e 0% está no nome de terceiros.'));

  const p = mesDeTeste({ lucro: false, tomou: false, estornado: 0, comAntes: false, clientes: 0 });
  const hp = secoesDoFechamento(p).map(s => s.blocos.map(htmlDoBloco).join('')).join('');
  verdade('o prejuízo da operação, com o valor sem sinal', hp.includes('Prejuízo da operação') && hp.includes('R$ 20.000,00') && !hp.includes('Lucro da operação'));
  verdade('nenhum inadimplente do mês: diz, sem tabela vazia', hp.includes('Ninguém de novembro: tudo o que venceu no mês foi recebido.') && hp.includes('tudo o que venceu no mês foi recebido'));
  verdade('nada tomado: sem as barras do tomado, e o grupo diz "não tomou"', !hp.includes('Tomado, por origem') && hp.includes('não tomou'));
  verdade('nada que vencia antes: sem a tabela, e sem a nota nas despesas', !hp.includes('Do que foi pago,') && !hp.includes('(o detalhe está em Empréstimos)'));
  verdade('sem o estorno, sem a nota dele', !hp.includes('debitou e estornou'));
}

console.log('\n— as tabelas que quebram de página');
{
  const d = mesDeTeste({ clientes: 30 });
  const inad = secoesDoFechamento(d)[2].blocos[0].tabela;
  const n = inad.linhas.length;
  const um = htmlDaTabela(inad, 0, 10), dois = htmlDaTabela(inad, 10, 20), tres = htmlDaTabela(inad, 20, n);
  verdade('o primeiro pedaço: o título e as linhas, sem o total', um.includes('<h2>Inadimplentes</h2>') && conta(um, '<td class="pos">') === 10 && !um.includes('class="total"'));
  verdade('o do meio: a continuação, sem o título nem o total', dois.includes('Inadimplentes de novembro, continuação') && !dois.includes('<h2>') && !dois.includes('class="total"') && conta(dois, '<td class="pos">') === 10);
  verdade('o último: o total', tres.includes('<tr class="total">') && conta(tres, '<td class="pos">') === 10);
  verdade('o cabeçalho das colunas em todo pedaço', [um, dois, tres].every(h => h.includes('<thead>')));
}

console.log('\n— as páginas (uma régua de mentira: 30 px por linha de tabela, 120 px por bloco)');
{
  const medir = html => 120 + 30 * conta(html, '<tr');
  const d = mesDeTeste({ clientes: 40 });
  const secoes = secoesDoFechamento(d);
  const UTIL = 900;
  const paginas = paginar(secoes, medir, UTIL);
  const todas = paginas.map(p => p.join('')).join('');
  verdade('cada seção começa numa página nova (5 seções, mais páginas que isso com 40 clientes)', paginas.length > 5, paginas.length);
  verdade('nenhuma página passa da altura', paginas.every(p => p.reduce((s, h) => s + medir(h), 0) <= UTIL), paginas.map(p => p.reduce((s, h) => s + medir(h), 0)).join(' '));
  verdade('nenhum cliente perdido nem repetido (40 do mês e 2 de antes)', conta(todas, '<td class="pos">') === 42, conta(todas, '<td class="pos">'));
  verdade('cada cliente uma vez só', d.inadimplentes.clientes.every(c => conta(todas, '>' + esc(c.cli) + '<') === 1));
  verdade('o título dos inadimplentes uma vez, e a continuação nas outras páginas', conta(todas, '<h2>Inadimplentes</h2>') === 1 && conta(todas, 'Inadimplentes de novembro, continuação') >= 1);
  verdade('o total de cada tabela uma vez só (6 tabelas com total)', conta(todas, '<tr class="total">') === 6, conta(todas, '<tr class="total">'));
  verdade('a seção do resumo numa página só', paginas[0].join('').includes('<h1>') && paginas[0].join('').includes('Pontos de atenção') && !paginas[1].join('').includes('Pontos de atenção'));

  const grande = { blocos: [{ html: '<p>enorme</p>' }, { html: '<p>depois</p>' }] };
  const pg = paginar([grande], h => h.includes('enorme') ? 5000 : 100, UTIL);
  verdade('o bloco maior que a página vai sozinho, e o seguinte numa página nova (sem laço sem fim)', pg.length === 2 && pg[0].length === 1 && pg[1][0].includes('depois'));
  const vazia = { blocos: [{ html: '<p>cheio</p>' }, { tabela: { antes: '<h3>Vazia</h3>', cab: [{ t: 'A' }], linhas: [], total: '', depois: '', cls: '', continua: '' } }] };
  const pv = paginar([vazia], h => h.includes('cheio') ? 850 : 100, UTIL);
  verdade('a tabela sem linhas não some (vai pra página seguinte quando não cabe)', pv.length === 2 && pv[1][0].includes('<h3>Vazia</h3>'), JSON.stringify(pv));
  const t1 = { blocos: [{ tabela: { antes: '<h3>T</h3>', cab: [{ t: 'A' }], linhas: ['<tr><td>enorme</td></tr>', '<tr><td>b</td></tr>'], total: '', depois: '', cls: '', continua: 'T, continuação' } }] };
  const pt = paginar([t1], h => 100 + (h.includes('enorme') ? 5000 : 0) + 30 * conta(h, '<tr'), UTIL);
  verdade('a linha maior que a página vai sozinha, e a tabela segue', pt.length === 2 && pt[1][0].includes('T, continuação') && pt[1][0].includes('>b<'), JSON.stringify(pt));
}

console.log('\n— o rodapé, o título e as medidas do A4');
{
  const d = mesDeTeste();
  verdade('o rodapé de cada página', rodapeDaPagina(d, 2, 5).includes('Fechamento de novembro de 2026 · uso interno dos sócios') && rodapeDaPagina(d, 2, 5).includes('página 2 de 5'));
  const html = htmlDasPaginas(d, [['<p>a</p>'], ['<p>b</p>'], ['<p>c</p>']]);
  verdade('uma folha por página, com o rodapé', conta(html, 'class="fe-pagina"') === 3 && html.includes('página 3 de 3'));
  verdade('o nome do PDF', nomeDoArquivo(d) === 'Fechamento de novembro de 2026' && tituloDoFechamento(d) === nomeDoArquivo(d));
  verdade('a posição do Conta Azul por extenso; sem ela, nada', textoDaPosicao('2026-12-03T14:20:17-03:00') === '03/12/2026, às 14h20' && textoDaPosicao(null) === null && textoDaPosicao('ontem') === null);
  verdade('a área útil: 266 mm de altura e 180 de largura (as margens do PDF aprovado)', Math.abs(alturaUtilPx() - 266 * MM) < 0.01 && larguraUtilMm() === 180 && PAGINA.altura === 297);
}

console.log('\n— os meses da aba e o endereço');
{
  const dez = mesesDoFechamento(new Date(2026, 11, 3));
  verdade('em 03/12/2026: de novembro de 2026 até janeiro de 2025', dez[0] === '2026-11' && dez[dez.length - 1] === PRIMEIRO_MES && dez.length === 23, dez.slice(0, 3).join(' ') + ' … ' + dez.length);
  verdade('em 05/01/2027: começa em dezembro', mesesDoFechamento(new Date(2027, 0, 5))[0] === '2026-12');
  verdade('o mês de antes e o de depois, na virada do ano', mesAnterior('2027-01') === '2026-12' && mesSeguinte('2026-12') === '2027-01' && mesAnterior('2026-11') === '2026-10');
  verdade('o nome do mês', rotuloDoMes('2026-11') === 'novembro de 2026' && rotuloDoMes('2027-03') === 'março de 2027');
  verdade('o endereço: #fechamento, #fechamento/2026-11 e #fechamento-2026-11 (o botão do aviso)',
    mesDoEndereco('#fechamento') === null && mesDoEndereco('#fechamento/2026-11') === '2026-11' && mesDoEndereco('fechamento-2026-11') === '2026-11');
  verdade('outro endereço não é a aba', mesDoEndereco('#dre/2026-11-01') === undefined && mesDoEndereco('#fechamento-2026') === undefined && mesDoEndereco('') === undefined);
  const aviso = acaoDoAviso({ autor: 'sistema', apagada_em: null, acao: { rotulo: 'Abrir o fechamento', link: 'relatorios-vivos.html#fechamento-2026-12' } }, 'https://exemplo.github.io/macedo-reis-dashboards/');
  verdade('o botão do aviso no chat (o link que a função do banco grava) vira botão', aviso && aviso.rotulo === 'Abrir o fechamento' && aviso.href.endsWith('/relatorios-vivos.html#fechamento-2026-12'), JSON.stringify(aviso));
  verdade('com a barra, o chat não aceitaria (por isso o hífen)', acaoDoAviso({ autor: 'sistema', apagada_em: null, acao: { link: 'relatorios-vivos.html#fechamento/2026-12' } }, 'https://exemplo.github.io/') === null);
}

console.log('\n— o erro do banco e o estilo');
{
  verdade('o tempo do banco estourado, em português', textoDoErro({ code: '57014', message: 'canceling statement due to statement timeout' }) === 'o banco demorou demais pra responder');
  verdade('quem não é sócio', textoDoErro({ code: '42501', message: 'Só os sócios veem o fechamento do mês.' }) === 'só os sócios veem o fechamento do mês');
  verdade('quem não é sócio, na previsão: a frase da função', textoDoErro({ code: '42501', message: 'Só os sócios veem a previsão do mês.' }) === 'só os sócios veem a previsão do mês');
  verdade('a recusa do banco, sem a frase da função', textoDoErro({ code: '42501', message: 'permission denied for function relatorio_previsao_dados' }) === 'só os sócios veem este relatório');
  verdade('sem conexão', textoDoErro(new Error('Failed to fetch')) === 'sem conexão com o servidor');
  const regras = CSS.replace(/\/\*[\s\S]*?\*\//g, '').split('}').map(r => r.split('{')[0].trim()).filter(Boolean);
  const fora = regras.flatMap(r => r.split(',').map(s => s.trim())).filter(s => !s.startsWith('.fe-doc'));
  verdade('todo o estilo do relatório fica dentro de .fe-doc (não mexe na tela)', fora.length === 0, fora.join(' | '));
}

console.log(`\n${total - falhas} de ${total} conferências ok`);
if (falhas) { console.log(falhas + ' FALHA(S)'); process.exit(1); }
