// O reajuste anual dos honorários (assets/js/reajuste-anual.js, 22/12/2026): o índice do contrato, o histórico do honorário, o
// que cresceu, o caminho de cada empresa, a sugestão, o placar, o que grava e o texto pro cliente. Números inventados.
//   node tests/reajuste-anual.test.mjs
import { readFileSync } from 'node:fs';
import {
  MARCA, INDICES, CAMINHOS, anoDaCampanha, vigenciaDe, mesMais, mesesEntre, indiceDoContrato, comIndice, arredondar, historicoPorPessoa, reajusteAnterior,
  valorNaCompetencia, crescimento, ultimoMesFechado, separarPropostas, propostaAberta, linhaDoReajuste, porquesDaLinha, porqueDosParcelamentos, textoDoUltimo, placar, cenarios, contarCaminhos,
  ordenarReajuste, metaDoMotor, comRascunhos, fraseDoPlacar, escalaDaLinha, decisaoDaCampanha, lerValor, revisaoDaProposta, praTrocarNoContaAzul, comunicadoDoReajuste, conviteDaConversa,
} from '../assets/js/reajuste-anual.js';
import { emissoesDaEmpresa, vendasAvulsas } from '../assets/js/notas-emitidas.js';

let ok = 0, falhas = 0;
const confere = (nome, veio, espera) => {
  const a = JSON.stringify(veio), b = JSON.stringify(espera);
  if (a === b) { ok++; return; }
  falhas++; console.log('✗ ' + nome + '\n   veio:   ' + a + '\n   espera: ' + b);
};
const verdade = (nome, x) => confere(nome, !!x, true);

// ---------- os meses e a campanha ----------
confere('dezembro de 2026 é a campanha de 2027', anoDaCampanha('2026-12-22'), 2027);
confere('janeiro de 2027 também', anoDaCampanha('2027-01-10'), 2027);
confere('junho segue nela, julho já é a do ano seguinte', [anoDaCampanha('2027-06-30'), anoDaCampanha('2027-07-01')], [2027, 2028]);
confere('a vigência é janeiro', vigenciaDe(2027), '2027-01');
confere('os meses andam e contam', [mesMais('2026-12', 1), mesMais('2027-01', -12), mesesEntre('2026-01', '2027-01'), mesesEntre('x', '2027-01')], ['2027-01', '2026-01', 12, null]);
confere('o último mês fechado: depois do dia 20, o passado', [ultimoMesFechado('2026-12-22'), ultimoMesFechado('2026-12-20'), ultimoMesFechado('2027-01-05')], ['2026-11', '2026-10', '2026-11']);

// ---------- o índice do contrato (a Selic ou o IPCA, o maior) ----------
confere('o maior dos dois: a Selic', indiceDoContrato({ selic: 14.14, ipca: 4.82 }), { qual: 'selic', nome: 'Selic', pct: 14.14 });
confere('o maior dos dois: o IPCA', indiceDoContrato({ selic: 4, ipca: 6.1 }), { qual: 'ipca', nome: 'IPCA', pct: 6.1 });
confere('só um deles, vale ele; nenhum, nada', [indiceDoContrato({ ipca: 5 }).qual, indiceDoContrato({})], ['ipca', null]);
verdade('2027 tem os dois índices e até que mês vão', INDICES[2027] && INDICES[2027].selic > INDICES[2027].ipca && /^2026-1[12]$/.test(INDICES[2027].ate));
confere('a Selic de 2027 é a da tabela mensal da Receita, um mês sobre o outro (12/2025 a 11/2026)',
  Number((([1.22, 1.16, 1.00, 1.21, 1.09, 1.07, 1.12, 1.22, 1.09, 1.08, 1.07, 0.97].reduce((a, m) => a * (1 + m / 100), 1) - 1) * 100).toFixed(2)), INDICES[2027].selic);
confere('com o índice, o múltiplo de R$ 5 de baixo: nunca passa do que o contrato dá', [comIndice(595, 14.14), comIndice(600, 10), comIndice(1000, 14.14), comIndice(500, 5)], [675, 660, 1140, 525]);
for (let v = 100; v <= 3000; v += 5) if (comIndice(v, 14.14) > v * 1.1414 + 1e-9) { falhas++; console.log('✗ passou do índice: ' + v); }
ok++;
confere('fora do índice, o múltiplo mais perto', [arredondar(682.4), arredondar(682.6)], [680, 685]);
// a cláusula é a do contrato do kit: mudou lá, mude aqui
const kit = readFileSync(new URL('../clientes/editar.html', import.meta.url), 'utf8');
verdade('a cláusula 11.1 do kit é a que o comunicado cita', /11\.1/.test(kit) && /reajustados anualmente, no mês de janeiro, segundo a variação da taxa SELIC ou IPCA no período \(a que for maior\)/.test(kit));

// ---------- o histórico ----------
const m = (pessoa, comp, total, venc) => ({ pessoa, base: 'X', total, competencia: comp + '-28', vencimento: venc || mesMais(comp, 1) + '-10' });
const serie = (pessoa, de, n, total) => Array.from({ length: n }, (_, i) => m(pessoa, mesMais(de, i), total));
const h = historicoPorPessoa([...serie('p1', '2024-12', 13, 500), ...serie('p1', '2026-01', 14, 550), ...serie('p2', '2026-08', 5, 700)]);
confere('uma linha por competência, em ordem, por pessoa', [h.get('p1').length, h.get('p1')[0], h.get('p2').map(x => x.comp)], [27, { comp: '2024-12', valor: 500 }, ['2026-08', '2026-09', '2026-10', '2026-11', '2026-12']]);
confere('o último reajuste: quando, de quanto pra quanto', reajusteAnterior(h.get('p1'), '2026-12'), { atual: 550, desde: '2026-01', antes: 500, pct: 0.1, tipo: 'aumento' });
confere('até a data: antes do reajuste, o valor de antes', reajusteAnterior(h.get('p1'), '2025-06').atual, 500);
confere('quem nunca mudou desde o começo do espelho', reajusteAnterior(historicoPorPessoa(serie('a', '2024-12', 25, 300)).get('a'), '2026-12').tipo, 'inicio');
confere('quem entrou depois', reajusteAnterior(h.get('p2'), '2026-12'), { atual: 700, desde: '2026-08', antes: null, pct: null, tipo: 'entrada' });
confere('a redução', reajusteAnterior(historicoPorPessoa([...serie('r', '2025-01', 6, 800), ...serie('r', '2025-07', 18, 600)]).get('r'), '2026-12').tipo, 'reducao');
const desc = historicoPorPessoa([...serie('d', '2025-01', 5, 500), m('d', '2025-06', 250), ...serie('d', '2025-07', 18, 500)]).get('d');
confere('o mês com desconto no meio não é reajuste', [reajusteAnterior(desc, '2026-12').desde, reajusteAnterior(desc, '2026-12').tipo], ['2025-01', 'entrada']);
const tres = historicoPorPessoa([...serie('t', '2025-01', 5, 500), ...serie('t', '2025-06', 3, 450), ...serie('t', '2025-09', 16, 500)]).get('t');
confere('três meses fora do valor já é mudança', reajusteAnterior(tres, '2026-12').desde, '2025-09');
const quase = historicoPorPessoa([...serie('q', '2025-01', 12, 550), ...serie('q', '2026-01', 1, 600), ...serie('q', '2026-02', 1, 595), ...serie('q', '2026-03', 7, 600), ...serie('q', '2026-10', 6, 595)]).get('q');
confere('até 2% de diferença é o mesmo valor: R$ 595 no lugar de R$ 600 não é redução', reajusteAnterior(quase, '2026-12'), { atual: 595, desde: '2026-01', antes: 550, pct: 45 / 550, tipo: 'aumento' });
const subindo = historicoPorPessoa([...serie('u', '2025-01', 12, 1000), ...serie('u', '2026-01', 6, 1015), ...serie('u', '2026-07', 6, 1031)]).get('u');
confere('de pouquinho em pouquinho, a conta é com o começo do trecho', [reajusteAnterior(subindo, '2026-12').desde, reajusteAnterior(subindo, '2026-12').tipo], ['2026-07', 'aumento']);
const sozinho = historicoPorPessoa([...serie('s', '2025-01', 11, 550), m('s', '2025-12', 750), ...serie('s', '2026-01', 15, 605)]).get('s');
confere('o mês sozinho entre dois valores fica de fora: o aumento é o do valor que valia', reajusteAnterior(sozinho, '2026-12'), { atual: 605, desde: '2026-01', antes: 550, pct: 0.1, tipo: 'aumento' });
const neste = historicoPorPessoa([...serie('g', '2025-01', 23, 500), m('g', '2026-12', 700), ...serie('g', '2027-01', 3, 500)]).get('g');
confere('o mês de agora fora do valor, com os que vêm no de sempre, é desvio', [reajusteAnterior(neste, '2026-12').atual, reajusteAnterior(neste, '2026-12').desde], [500, '2025-01']);
const jaTrocado = historicoPorPessoa([...serie('k', '2025-01', 24, 500), ...serie('k', '2027-01', 3, 570)]).get('k');
confere('o contrato já trocado pra janeiro não muda o valor de hoje', [reajusteAnterior(jaTrocado, '2026-12').atual, reajusteAnterior(jaTrocado, '2027-01').atual], [500, 570]);
const dois = historicoPorPessoa([m('x', '2026-10', 300, '2026-11-10'), m('x', '2026-10', 320, '2026-11-20'), m('x', '2026-10', 310, '2026-11-20')]).get('x');
confere('duas na mesma competência: o vencimento mais novo e, no empate, a maior', dois, [{ comp: '2026-10', valor: 320 }]);
confere('sem histórico, nada', [reajusteAnterior(null, '2026-12'), reajusteAnterior([], '2026-12')], [null, null]);
confere('o valor de uma competência', [valorNaCompetencia(h.get('p1'), '2027-01'), valorNaCompetencia(h.get('p1'), '2030-01')], [550, null]);

// ---------- o que cresceu ----------
const mes = (competencia, x) => ({ cliente_id: 'c', competencia, ...x });
const c1 = crescimento([mes('2026-12', { rbt12: 1200000, meses_rbt12: 12, funcionarios_ativos: 9 }), mes('2025-12', { rbt12: 1000000, meses_rbt12: 12 }),
  mes('2026-11', { funcionarios_ativos: 6, notas_saida: 100, notas_entrada: 50 }), mes('2025-11', { funcionarios_ativos: 3, notas_saida: 60, notas_entrada: 40 }),
  mes('2026-10', { notas_saida: 130, notas_entrada: 40 }), mes('2025-10', { notas_saida: 80, notas_entrada: 20 })], '2026-12-22');
confere('as vendas: o RBT12 contra o de um ano antes, até o mês fechado', c1.vendas, { antes: 1000000, agora: 1200000, pct: 0.19999999999999996, ate: '2026-11' });
confere('a equipe: o último mês fechado contra o mesmo mês (não o de hoje)', c1.pessoas, { antes: 3, agora: 6, mes: '2026-11' });
confere('as notas: a média dos meses que existem nos dois anos', [c1.notas.antes, c1.notas.agora, c1.notas.meses], [100, 160, ['2026-10', '2026-11']]);
confere('a empresa com menos de 12 meses no RBT12 não compara', crescimento([mes('2026-12', { rbt12: 500, meses_rbt12: 12 }), mes('2025-12', { rbt12: 100, meses_rbt12: 4 })], '2026-12-22').vendas, null);
confere('dois códigos no Domínio: o maior de cada número', crescimento([mes('2026-11', { funcionarios_ativos: 2 }), mes('2026-11', { funcionarios_ativos: 5 }), mes('2025-11', { funcionarios_ativos: 4 })], '2026-12-22').pessoas, { antes: 4, agora: 5, mes: '2026-11' });
confere('um mês só de notas não faz média; sem nada, nada', [crescimento([mes('2026-11', { notas_saida: 10 }), mes('2025-11', { notas_saida: 5 })], '2026-12-22').notas, crescimento(null, '2026-12-22')], [null, { vendas: null, pessoas: null, notas: null }]);

// ---------- a proposta à parte do estudo ----------
const prop = { id: 'r1', cliente_id: 'a', status: 'proposto', honorario_novo: 600, vigencia: '2027-01', atualizado_em: '2026-12-22T10:00:00Z', respostas: { [MARCA]: { ano: 2027 } } };
const estudo = { id: 'r2', cliente_id: 'a', status: 'estudo', honorario_sugerido: 900, atualizado_em: '2026-12-01T10:00:00Z', respostas: { A5: 2 } };
const sep = separarPropostas([prop, estudo, { ...prop, id: 'r0', atualizado_em: '2026-12-20T10:00:00Z' }, { ...prop, id: 'r3', cliente_id: 'b', status: 'aceito' }]);
confere('a proposta aberta fica à parte (a mais nova), e o estudo e a aceita seguem', [sep.abertas.get('a').id, sep.resto.map(r => r.id)], ['r1', ['r2', 'r3']]);
confere('a proposta do fluxo antigo (sem a marca) não é do reajuste', propostaAberta({ status: 'proposto', respostas: { A5: 1 } }), false);

// ---------- a linha: o caminho e a sugestão ----------
const IND = indiceDoContrato({ selic: 14.14, ipca: 4.82 });
const base = (id, valor, x = {}) => ({ cliente: { id, nome_principal: id.toUpperCase() }, pre: { respostas: { A5: 1 } }, hoje: valor ? { valor, fonte: 'conta_azul', competencia: '2026-12' } : null, mei: false, piso: null, revisao: null, entrada: '2020-01-01', ...x });
const op = (x = {}) => ({ vigencia: '2027-01', indice: IND, hoje: '2026-12-22', meses: h.get('p1'), ...x });
const L = (l, x) => linhaDoReajuste(l, op(x));
let x = L(base('a', 550, { piso: 600 }));
confere('o motor perto do índice: só o índice', [x.caminho, x.indice, x.sugerida, x.estado, x.idade], ['indice', 625, 625, 'aberto', 12]);
x = L(base('a', 550, { piso: 900 }));
confere('o motor bem acima: conversar, com a sugestão até 30%', [x.caminho, x.sugerida, x.motor], ['conversar', 715, { valor: 900, tipo: 'piso' }]);
confere('o teto é de quem usa', L(base('a', 550, { piso: 900 }), { teto: 80 }).sugerida, 900);
confere('com o teto menor que o índice, vale o índice', L(base('a', 550, { piso: 900 }), { teto: 5 }).sugerida, 625);
const mensal = [mes('2026-12', { rbt12: 1300000, meses_rbt12: 12 }), mes('2025-12', { rbt12: 1000000, meses_rbt12: 12 })];
confere('cresceu 30%, com o motor acima do índice: conversar', L(base('a', 550, { piso: 660 }), { mensal }).caminho, 'conversar');
confere('cresceu, mas o motor não pede mais que o índice: só o índice', L(base('a', 550, { piso: 560 }), { mensal }).caminho, 'indice');
x = L(base('b', 700, { piso: 1500 }), { meses: h.get('p2') });
confere('entrou em agosto: ainda não, e quando dá', [x.caminho, x.sugerida, x.apos12, x.idade], ['novo', null, '2027-08', 5]);
confere('sem histórico, vale a entrada na carteira', [L(base('c', 500, { entrada: '2026-06-01' }), { meses: null }).caminho, L(base('c', 500, { entrada: '2024-06-01' }), { meses: null }).caminho], ['novo', 'indice']);
confere('quem não muda desde o começo do espelho tem mais de 12 meses, mesmo sem a entrada', L(base('c', 300, { entrada: null }), { meses: historicoPorPessoa(serie('a', '2024-12', 25, 300)).get('a') }).caminho, 'indice');
confere('o MEI e a sem honorário ficam à parte', [L(base('d', 80, { mei: true })).caminho, L(base('e', null)).caminho], ['mei', 'sem_valor']);
confere('sem o índice, sem a sugestão dele', [L(base('a', 550, { piso: 600 }), { indice: null }).sugerida, L(base('a', 550, { piso: 900 }), { indice: null }).sugerida], [null, 715]);
confere('o estudo aceito antes da campanha não é motor', L(base('a', 550, { piso: 900, revisao: { status: 'aceito', honorario_novo: 550, vigencia: '2026-05' } })).motor, null);
confere('o revisado vale no lugar do piso', L(base('a', 550, { piso: 900, revisao: { status: 'estudo', honorario_sugerido: 600, atualizado_em: '2026-12-01' } })).motor, { valor: 600, tipo: 'revisado' });

// como está cada uma
x = L(base('a', 550, { piso: 600 }), { proposta: { ...prop, honorario_novo: 620 } });
confere('proposta', [x.estado, x.de, x.para], ['proposto', 550, 620]);
x = L(base('a', 550, { revisao: { status: 'aceito', honorario_novo: 630, honorario_atual: 550, vigencia: '2027-01', respostas: {} } }));
confere('aceita, ainda com o valor de antes no Conta Azul', [x.estado, x.de, x.para, x.noContaAzul], ['aceito', 550, 630, false]);
const trocado = historicoPorPessoa([...serie('p', '2026-01', 12, 550), ...serie('p', '2027-01', 3, 630)]).get('p');
x = L(base('a', 550, { revisao: { status: 'aceito', honorario_novo: 630, honorario_atual: 550, vigencia: '2027-01', respostas: {} } }), { meses: trocado });
confere('aceita e já no contrato do Conta Azul', [x.estado, x.noContaAzul], ['aceito', true]);
x = L(base('a', 550), { meses: trocado });
confere('trocada direto no Conta Azul, sem passar por aqui', [x.estado, x.de, x.para, x.noContaAzul], ['feito', 550, 630, true]);
x = linhaDoReajuste(base('a', 630, { hoje: { valor: 630, fonte: 'conta_azul', competencia: '2027-01' } }), op({ meses: trocado, hoje: '2027-02-10' }));
confere('em fevereiro, com o valor novo já em vigor, o ganho segue contado do de antes', [x.estado, x.de, x.para], ['feito', 550, 630]);
confere('o boleto com outro valor não é reajuste feito: vale o que o Conta Azul mudou', L(base('a', 400, { hoje: { valor: 400, fonte: 'boletos', competencia: '2026-11' } })).estado, 'aberto');
confere('a mantida da campanha', L(base('a', 550, { revisao: { status: 'mantido', respostas: { [MARCA]: { ano: 2027 } } } })).estado, 'mantido');
confere('a mantida de antes não fecha a campanha', L(base('a', 550, { revisao: { status: 'mantido', respostas: {}, honorario_atual: 550 } })).estado, 'aberto');

// ---------- os porquês e o último reajuste em palavras ----------
const cheio = [mes('2026-12', { rbt12: 1300000, meses_rbt12: 12 }), mes('2025-12', { rbt12: 1000000, meses_rbt12: 12 }), mes('2026-11', { funcionarios_ativos: 6, notas_saida: 180 }), mes('2025-11', { funcionarios_ativos: 3, notas_saida: 100 }),
  mes('2026-10', { notas_saida: 170 }), mes('2025-10', { notas_saida: 110 })];
confere('os porquês curtos', porquesDaLinha(L(base('a', 550, { piso: 900 }), { mensal: cheio })).map(p => p.texto), ['Vendas +30%', 'Equipe de 3 pra 6', 'Notas de 105 pra 175 por mês']);
verdade('com o detalhe em reais', /De R\$ 1,0 milhão pra R\$ 1,3 milhão em 12 meses, até 11\/2026/.test(porquesDaLinha(L(base('a', 550), { mensal: cheio }))[0].detalhe));
confere('o que quase não mudou não é porquê', porquesDaLinha(L(base('a', 550), { mensal: [mes('2026-12', { rbt12: 103, meses_rbt12: 12 }), mes('2025-12', { rbt12: 100, meses_rbt12: 12 })] })), []);
const guia = q => 'EMISSÃO DA GUIA DE PARCELAMENTO' + q;
confere('as guias de parcelamento, pelas obrigações ligadas, com o que o motor conta', [porqueDosParcelamentos(['PGDAS', guia(' - SIMPLES NACIONAL')], { valor: 40 }), porqueDosParcelamentos([guia('S - ECAC'), guia('S PGFN - REGULARIZE'), guia(' ICMS')])].map(p => [p.texto, p.detalhe]),
  [['Emitimos 1 guia de parcelamento por mês', 'Do Simples Nacional: são 12 guias por ano. O motor já conta cada parcelamento: R$ 40,00 por mês, antes dos ajustes.'],
    ['Emitimos 3 guias de parcelamento por mês', 'Do ICMS, da Receita (e-CAC) e da dívida ativa (PGFN): são 36 guias por ano.']]);
confere('sem parcelamento ligado, nada', [porqueDosParcelamentos(['PGDAS', 'DEFIS']), porqueDosParcelamentos(null)], [null, null]);
confere('entra nos porquês da linha, antes do que cresceu', porquesDaLinha(L(base('a', 550, { piso: 900, obrigacoes: [guia(' - MEI')], valorDoParcelamento: 40 }), { mensal: cheio })).map(p => p.id), ['parcelamentos', 'vendas', 'pessoas', 'notas']);
confere('a queda também aparece', porquesDaLinha(L(base('a', 550), { mensal: [mes('2026-12', { rbt12: 800000, meses_rbt12: 12 }), mes('2025-12', { rbt12: 1000000, meses_rbt12: 12 })] })).map(p => [p.texto, p.sobe]), [['Vendas −20%', false]]);
confere('o último reajuste em palavras', [textoDoUltimo(L(base('a', 550))).curto, textoDoUltimo(L(base('b', 700), { meses: h.get('p2') })).curto, textoDoUltimo(L(base('c', 500, { entrada: '2024-06-01' }), { meses: null })).curto],
  ['01/2026: +10%', 'igual desde a entrada, 08/2026', 'entrou em 06/2024']);

// ---------- a decisão da campanha ----------
const rev = (id, status, x) => ({ id, status, respostas: {}, atualizado_em: '2026-12-10T10:00:00Z', ...x });
const aceita = rev('r1', 'aceito', { honorario_novo: 600, honorario_atual: 550, vigencia: '2027-01' });
const estudoNovo = rev('r2', 'estudo', { atualizado_em: '2026-12-20T10:00:00Z' });
confere('o estudo mais novo não apaga a decisão', decisaoDaCampanha([estudoNovo, aceita], '2027-01').id, 'r1');
confere('a aceita de antes da campanha não conta', decisaoDaCampanha([rev('r3', 'aceito', { honorario_novo: 600, vigencia: '2026-08' })], '2027-01'), null);
const daCampanha = (ano, vigencia) => rev('r6', 'aceito', { honorario_novo: 620, honorario_atual: 550, vigencia, respostas: { [MARCA]: { ano } } });
confere('a proposta da campanha aceita pra começar antes de janeiro conta; a de outro ano, não', [decisaoDaCampanha([daCampanha(2027, '2026-12')], '2027-01')?.id, decisaoDaCampanha([daCampanha(2026, '2026-12')], '2027-01')], ['r6', null]);
const mantida = rev('r4', 'mantido', { respostas: { [MARCA]: { ano: 2027 } }, atualizado_em: '2026-12-21T10:00:00Z' });
confere('a mantida só com a marca do ano, e a mais nova vale', [decisaoDaCampanha([rev('r5', 'mantido')], '2027-01'), decisaoDaCampanha([aceita, mantida], '2027-01').id, decisaoDaCampanha(null, '2027-01')], [null, 'r4', null]);
confere('a linha segue a decisão, com o estudo por cima', (x => [x.estado, x.de, x.para, x.decisao.id])(L(base('a', 550, { revisao: estudoNovo }), { decisao: decisaoDaCampanha([estudoNovo, aceita], '2027-01') })), ['aceito', 550, 600, 'r1']);
confere('mantida: fica o de hoje', (x => [x.estado, x.para])(L(base('a', 550), { decisao: mantida })), ['mantido', null]);

// as notas que o escritório emite sem cobrar à parte vêm primeiro: é trabalho que a mensalidade não conta (22/12/2026)
const feita = (dia, descricao) => ({ id: dia, descricao, status: 'lancado', executado_em: dia, criado_em: dia + 'T15:00:00Z', atualizado_em: dia + 'T20:00:00Z' });
const fila = [feita('2026-10-05', '4 EMISSÕES DE NOTAS FISCAIS'), feita('2026-11-10', '4 EMISSÕES DE NOTAS FISCAIS')];
const emite = (vendas, saidas = { '2026-10': 4, '2026-11': 4 }) => emissoesDaEmpresa(fila, { saidas, vendas: vendasAvulsas(vendas), hoje: '2026-12-22' });
const cobrou = dia => ({ natureza: 'RECEITA', status: 'ACQUITTED', total: 160, fornecedor_cliente_nome: 'X', data_criacao: dia + 'T16:00:00Z', categorias: [{ nome: 'SERVIÇOS EXTRAS' }] });
const comNotas = porquesDaLinha(L(base('a', 550, { piso: 900, emissoes: emite([]), precoDaNota: 40 }), { mensal: cheio }));
confere('as notas emitidas sem cobrar são o primeiro porquê', comNotas.map(p => p.texto), ['Emitimos 8 notas em 2 meses', 'Vendas +30%', 'Equipe de 3 pra 6', 'Notas de 105 pra 175 por mês']);
verdade('com quantas são da empresa e quanto daria por mês', /^O escritório emitiu todas as 8 notas de saída da empresa de 10\/2026 a 11\/2026, sem cobrar à parte no Conta Azul\. A R\$ 40,00 cada, o que as outras pagam, seriam R\$ 160,00 por mês\.$/.test(comNotas[0].detalhe));
confere('cobradas à parte, ou quase todas da própria empresa: não é porquê', [emite([cobrou('2026-10-05'), cobrou('2026-11-10')]), emite([], { '2026-10': 400, '2026-11': 300 })].map(e => porquesDaLinha(L(base('a', 550, { emissoes: e }))).length), [0, 0]);

// ---------- o placar, os cenários e a ordem ----------
// o histórico de cada uma no valor dela (24 meses iguais, desde o começo do espelho)
const igual = v => ({ meses: historicoPorPessoa(serie('q', '2024-12', 26, v)).get('q') });
const ls = [L(base('i1', 550, { piso: 600 }), igual(550)), L(base('i2', 1000, { piso: 700 }), igual(1000)), L(base('c1', 500, { piso: 1000 }), igual(500)), L(base('n1', 700), { meses: h.get('p2') }), L(base('m1', 100, { mei: true }), igual(100)),
  L(base('p1', 400, { piso: 420 }), { ...igual(400), proposta: { ...prop, honorario_novo: 450 } }), L(base('a1', 300, { revisao: { status: 'aceito', honorario_novo: 380, honorario_atual: 300, vigencia: '2027-01', respostas: {} } }), igual(300))];
const p = placar(ls, 1000);
confere('o placar: aceito, proposto, sugerido e o que falta', [p.aceito, p.proposto, p.sugerido, p.total, p.falta], [{ n: 1, soma: 80 }, { n: 1, soma: 50 }, { n: 3, soma: 75 + 140 + 150 }, 495, 505]);
confere('sem meta, nada falta', [placar([]).falta, fraseDoPlacar(placar([]))], [0, '']);
confere('a meta de quem não pôs a sua: a carteira toda no motor, no milhar de cima', [metaDoMotor({ motor: { soma: 4321.5 } }), metaDoMotor({ motor: { soma: 5000 } }), metaDoMotor({ motor: { soma: 0 } }), metaDoMotor(null)], [5000, 5000, 0, 0]);
confere('o placar em palavras', [fraseDoPlacar(p), fraseDoPlacar(placar(ls, 400)), fraseDoPlacar(placar(ls, 80))], ['Com tudo aceito, faltam R$ 505 pra meta.', 'Com tudo aceito, a meta passa.', 'Meta batida só com o que já foi aceito.']);
// a régua que se arrasta entra no placar no lugar da sugestão, sem mexer na linha
const arrastada = comRascunhos(ls, new Map([['c1', 700], ['i1', 500], ['a1', 999]]));
confere('o valor da régua no lugar da sugestão; abaixo do de hoje, nada; a aceita não muda', [placar(arrastada, 1000).sugerido, placar(arrastada, 1000).aceito, ls.find(x => x.id === 'c1').sugerida], [{ n: 2, soma: 140 + 200 }, { n: 1, soma: 80 }, 650]);
const esc = escalaDaLinha(ls.find(x => x.id === 'c1'));
confere('a régua: do de hoje até o dobro, com o motor na ponta', esc, { min: 500, max: 1000, passo: 5, hoje: 0, indice: 0.14, motor: 1, motorFora: false });
confere('o motor muito acima não estica a régua', (e => [e.max, e.motor, e.motorFora])(escalaDaLinha(L(base('x', 500, { piso: 2600 }), igual(500)))), [1000, 1, true]);
confere('sem motor acima, a metade a mais', (e => [e.min, e.max, e.motor])(escalaDaLinha(L(base('x', 1003, { piso: 700 }), igual(1003)))), [1000, 1505, null]);
confere('o valor já posto além do fim estica a régua', escalaDaLinha(L(base('x', 500, { piso: 600 }), igual(500)), 1200).max, 1200);
confere('sem honorário, sem régua', escalaDaLinha({ valor: null }), null);
const cen = cenarios(ls);
confere('os cenários só com quem tem 12 meses, fora o MEI', [cen.base, cen.indice, cen.sugestao, cen.motor], [{ n: 5, soma: 2750 }, { n: 5, soma: 75 + 140 + 70 + 55 + 40 }, { n: 5, soma: 75 + 140 + 150 + 55 + 40 }, { n: 5, soma: 75 + 140 + 500 + 55 + 40 }]);
const cam = contarCaminhos(ls);
confere('quantas de cada caminho', Object.fromEntries(Object.entries(cam).map(([k, v]) => [k, v.n])), { conversar: 1, indice: 4, novo: 1, mei: 1, sem_valor: 0 });
confere('todo caminho tem nome e dica', Object.keys(CAMINHOS).every(k => CAMINHOS[k].nome && CAMINHOS[k].dica), true);
confere('a ordem: o maior ganho primeiro, sem ganho no fim', ordenarReajuste(ls).map(y => y.id), ['c1', 'i2', 'a1', 'i1', 'p1', 'n1', 'm1']);

// ---------- o que grava ----------
confere('o valor digitado', ['1.250,50', '680', 'R$ 1.200', '1200.5', '', 'abc', '0', '-5'].map(lerValor), [1250.5, 680, 1200, 1200.5, null, null, null, 5]);
const agora = '2026-12-22T12:00:00.000Z';
let r = revisaoDaProposta(L(base('a', 550, { piso: 600 })), { valor: 625, email: 's@x', agora, indice: IND, sistema: { _sistema: { dia: '2026-12-22' } }, calcular: q => ({ honorario: 600, tem: Object.keys(q) }) });
confere('sem estudo: as respostas do sistema, a foto, a marca e o motor', [r.cliente_id, r.status, r.honorario_novo, r.vigencia, r.honorario_atual, r.fonte_atual, r.honorario_sugerido, Object.keys(r.respostas), r.respostas[MARCA]],
  ['a', 'proposto', 625, '2027-01', 550, 'conta_azul', 600, ['A5', '_sistema', MARCA], { ano: 2027, qual: 'selic', indice: 14.14, caminho: 'indice', em: agora, por: 's@x' }]);
const comEstudo = base('a', 550, { piso: 600, revisao: { id: 'r2', status: 'estudo', honorario_sugerido: 900, respostas: { A5: 7, _manuais: { A5: {} } }, resultado: { honorario: 900 }, atualizado_em: '2026-12-01' } });
r = revisaoDaProposta(L(comEstudo), { valor: 700, email: 's@x', agora, indice: IND, sistema: { _sistema: 1 }, calcular: () => { throw new Error('não recalcula o estudo'); } });
confere('com estudo: as respostas e o motor dele vão junto, sem mexer nele', [r.respostas.A5, r.honorario_sugerido, r.resultado, comEstudo.revisao.respostas[MARCA] === undefined], [7, 900, { honorario: 900 }, true]);
confere('a lista do Conta Azul: só as aceitas que ainda estão com o valor de antes', praTrocarNoContaAzul(ls).map(y => y.id), ['a1']);

// ---------- o texto pro cliente ----------
const opT = { selic: 14.14, ipca: 4.82, ate: '2026-11' };
const com = comunicadoDoReajuste(L(base('a', 550, { piso: 600 })), opT);
verdade('o comunicado diz a cláusula, os dois índices, o de antes e o novo e quando', /cláusula 11\.1/.test(com) && /a Selic acumulou 14,14% e o IPCA, 4,82%/.test(com) && /passam de R\$ 550,00 para R\$ 625,00/.test(com) && /competência de janeiro de 2027, com vencimento em fevereiro de 2027/.test(com) && /até novembro de 2026/.test(com));
verdade('menor que o índice, ele diz', /menor que o previsto: a partir/.test(comunicadoDoReajuste(L(base('a', 550, { piso: 600 })), { ...opT, valor: 600 })));
confere('acima do índice não é comunicado: é conversa', [comunicadoDoReajuste(L(base('a', 550, { piso: 900 })), opT), comunicadoDoReajuste(L(base('a', 550)), { ...opT, valor: 550 })], [null, null]);
const conv = conviteDaConversa(L(base('a', 550, { piso: 900 })));
verdade('o convite fala do panorama e não do valor', /panorama de 2026/.test(conv) && !/R\$|honor/i.test(conv));
verdade('os dois são formais', [com, conv].every(t => !/\b(pra|pro|pras|pros|você|vocês)\b/i.test(t) && !/!/.test(t)));

console.log(falhas ? falhas + ' falha(s), ' + ok + ' ✓' : ok + ' ✓ — tudo certo');
process.exit(falhas ? 1 : 0);
