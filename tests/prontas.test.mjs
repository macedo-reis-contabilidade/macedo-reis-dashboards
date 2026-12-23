// As tarefas que parecem prontas (assets/js/prontas.js, 23/12/2026): os grupos pelas provas, de onde elas vêm, as
// competências e o "Agora não".
//   node tests/prontas.test.mjs
import { MIN_PRONTAS, gruposProntos, totalDasProntas, fonteDasProntas, mesesDoGrupo, escondidaHoje } from '../assets/js/prontas.js';

let falhas = 0;
const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) falhas++; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m + (JSON.stringify(a) === JSON.stringify(b) ? '' : ': ' + JSON.stringify(a) + ' ≠ ' + JSON.stringify(b)));

const PL = 'CÁLCULO PRÓ LABORE, ENVIO ESOCIAL E EMISSÃO GUIA';
const T = (id, titulo, comp, prova) => ({ id, titulo, competencia_fiscal: comp, prova });
const provaDe = t => t.prova || null;

console.log('\n1. Os grupos');
{
  const ts = [
    T('a', 'SEDIF/DESTDA - SIMPLES NACIONAL', '11/2026', { tipo: 'destda', conclui: true }),
    T('b', PL, '11/2026', { tipo: 'dominio' }),
    T('c', PL.toLowerCase(), '10/2026', { tipo: 'dominio' }),
    T('d', PL, '11/2026', { tipo: 'dominio' }),
    T('e', PL, '11/2026', null),                                                            // sem a prova
    T('f', 'SITUAÇÃO FISCAL - FEDERAL', '11/2026', { tipo: 'situacao', conclui: false }),   // aviso, não prova
    T('g', 'SITUAÇÃO FISCAL - FEDERAL', '11/2026', { tipo: 'situacao', conclui: true }),
    T('h', 'Faturar: 1 RECÁLCULO — ALFA', null, { tipo: 'faturar', conclui: true }),        // cobrar é decisão
    T('i', 'DEISS - CIDADE', '11/2026', { tipo: 'nfse', conclui: false }),
    T('b', PL, '11/2026', { tipo: 'dominio' }),                                             // a mesma tarefa de novo
    null, { titulo: 'sem id', prova: { tipo: 'dominio' } },
  ];
  const g = gruposProntos(ts, provaDe);
  eq(g.map(x => [x.tipo, x.titulo, x.tarefas.map(t => t.id)]), [
    ['dominio', PL, ['b', 'c', 'd']],
    ['destda', 'SEDIF/DESTDA - SIMPLES NACIONAL', ['a']],
    ['situacao', 'SITUAÇÃO FISCAL - FEDERAL', ['g']],
  ], 'por tipo e título (sem olhar a maiúscula e o acento), o maior primeiro, os empatados pelo nome, cada tarefa uma vez, sem o "Faturar"');
  ok(totalDasProntas(g) === 5, 'o total soma os grupos: 5');
  eq(fonteDasProntas(g), 'pelo que a Receita, o Domínio e as notas de entrada mostram', 'de onde vêm: as três fontes');
  eq(fonteDasProntas(g.slice(0, 1)), 'pelo que o Domínio mostra', 'uma fonte só, no singular');
  eq(fonteDasProntas(g.slice(1, 2)), 'pelo que as notas de entrada mostram', 'as notas de entrada, no plural');
  eq(fonteDasProntas([{ tipo: 'receita', tarefas: [] }, { tipo: 'situacao', tarefas: [] }]), 'pelo que a Receita mostra', 'a declaração e a situação fiscal são a mesma Receita');
  eq(fonteDasProntas([]), '', 'sem grupo, nada');
  eq(gruposProntos([], provaDe), [], 'sem tarefa, nenhum grupo');
  eq(gruposProntos(null, provaDe), [], 'sem a lista, nenhum grupo');
  ok(totalDasProntas(null) === 0, 'sem grupos, zero');
  // o mesmo título com provas de tipos diferentes não se mistura: a linha do histórico de cada uma é outra
  const dois = gruposProntos([T('1', PL, '11/2026', { tipo: 'dominio' }), T('2', PL, '11/2026', { tipo: 'receita' })], provaDe);
  ok(dois.length === 2, 'o mesmo título com provas diferentes fica em grupos separados');
  eq(gruposProntos([T('1', '  ', null, { tipo: 'dominio' })], provaDe).map(x => x.titulo), ['(sem título)'], 'a sem título diz que é sem título');
  ok(MIN_PRONTAS === 2, 'a seção só aparece com 2 ou mais');
}

console.log('\n2. As competências do grupo');
{
  const M = (...cs) => mesesDoGrupo(cs.map(c => ({ competencia_fiscal: c })));
  eq(M('11/2026', '11/2026'), '11/2026', 'uma só');
  eq(M('11/2026', '10/2026'), '10 e 11/2026', 'duas do mesmo ano: o ano uma vez, em ordem');
  eq(M('11/2026', '09/2026', '10/2026'), '09, 10 e 11/2026', 'três do mesmo ano');
  eq(M('01/2027', '12/2026'), '12/2026 e 01/2027', 'a virada do ano: cada uma com o seu');
  eq(M('01/2027', '11/2026', '12/2026'), '11, 12/2026 e 01/2027', 'duas de um ano e uma do outro');
  eq(M('01/2026', '02/2026', '03/2026', '04/2026', '05/2026'), '01/2026 a 05/2026', 'mais de quatro: da primeira à última');
  eq(M('2026'), '2026', 'a anual');
  eq(M('2026', '11/2026'), '2026 e 11/2026', 'a anual com a do mês: cada uma por extenso');
  eq(M(null, '', '13/2026', 'novembro'), '', 'a que não se entende fica de fora');
  eq(mesesDoGrupo(null), '', 'sem a lista, nada');
}

console.log('\n3. O "Agora não"');
{
  ok(escondidaHoje('2026-12-23', '2026-12-23'), 'no mesmo dia, escondida');
  ok(!escondidaHoje('2026-12-22', '2026-12-23'), 'no dia seguinte, volta');
  ok(!escondidaHoje(null, '2026-12-23') && !escondidaHoje('', '2026-12-23'), 'sem nada guardado, aparece');
  ok(!escondidaHoje('', ''), 'sem o dia, aparece');
}

console.log(falhas ? '\n✗ ' + falhas + ' falha(s)' : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
