// A prova da Receita na tarefa do PGDAS (assets/js/receita-prova.js, 09/12/2026): a competência fiscal da tarefa
// ('MM/AAAA') casa com a da Receita ('AAAA-MM'), só a tarefa do PGDAS com empresa pede a prova, só a declaração
// transmitida vira prova, o dia é o de Brasília, e a leitura do banco vem em blocos e volta vazia em qualquer erro.
// Rodar com: node tests/receita-prova.test.mjs
import {
  ehObrigacaoPgdas, competenciaDaReceita, tarefasComProva, provaDaLinha, diaBr, textoDoChip, textoDaProva, tituloDaProva,
  textoDoDas, carregarProvas, BLOCO_PROVAS
} from '../assets/js/receita-prova.js';

let falhas = 0;
const chk = (nome, cond, extra) => { if (!cond) falhas++; console.log((cond ? '  ✓ ' : '  ✗ ') + nome + (!cond && extra !== undefined ? ' → ' + extra : '')); };
const igual = (nome, obtido, esperado) => chk(nome, JSON.stringify(obtido) === JSON.stringify(esperado), JSON.stringify(obtido) + ' (esperado ' + JSON.stringify(esperado) + ')');

console.log('A obrigação do PGDAS:');
chk('"PGDAS" é', ehObrigacaoPgdas('PGDAS'));
chk('"pgdas-d" e "PGDAS TESTE MENSAL" são', ehObrigacaoPgdas('pgdas-d') && ehObrigacaoPgdas('PGDAS TESTE MENSAL'));
chk('a guia do parcelamento do Simples, a situação fiscal e o vazio não são',
  !ehObrigacaoPgdas('EMISSÃO DA GUIA DE PARCELAMENTO - SIMPLES NACIONAL') && !ehObrigacaoPgdas('SITUAÇÃO FISCAL - FEDERAL') && !ehObrigacaoPgdas('') && !ehObrigacaoPgdas(null));
chk('"PGDASX" (sem o fim da palavra) não é', !ehObrigacaoPgdas('PGDASX'));

console.log('A competência:');
igual('11/2026 vira 2026-11', competenciaDaReceita('11/2026'), '2026-11');
igual('2026-09 fica 2026-09', competenciaDaReceita('2026-09'), '2026-09');
igual('com espaço em volta', competenciaDaReceita(' 01/2027 '), '2027-01');
igual('mês 13, mês 00, outro formato e vazio: nada', ['13/2026', '00/2026', '2026-13', '11-2026', '1/2026', '', null].map(competenciaDaReceita), [null, null, null, null, null, null, null]);

console.log('As tarefas que pedem a prova:');
const IDS = new Set(['o-pgdas']);
const T = (id, extra = {}) => ({ id, obrigacao_id: 'o-pgdas', cliente_id: 'c1', competencia_fiscal: '11/2026', ...extra });
const lista = [T('t1'), T('t2', { obrigacao_id: 'o-efd' }), T('t3', { cliente_id: null }), T('t4', { competencia_fiscal: null }),
  T('t5', { obrigacao_id: null }), T('t1'), null, T('t6', { cliente_id: 'c2', competencia_fiscal: '10/2026' })];
igual('só as do PGDAS, com a empresa e a competência, cada uma uma vez', tarefasComProva(lista, IDS).map(t => t.id), ['t1', 't6']);
igual('sem a lista de obrigações, nenhuma', tarefasComProva(lista, new Set()).map(t => t.id), []);

console.log('A prova:');
igual('a transmitida vira prova (com a consulta e o DAS)', provaDaLinha({ transmitida_em: '2026-11-18T13:00:00Z', consultado_em: '2026-11-21T11:40:00Z', das_pago: true }),
  { transmitidaEm: '2026-11-18T13:00:00Z', consultadoEm: '2026-11-21T11:40:00Z', dasPago: true });
igual('o DAS não dito fica nulo', provaDaLinha({ transmitida_em: '2026-11-18T13:00:00Z' }).dasPago, null);
igual('o DAS sem pagar fica false', provaDaLinha({ transmitida_em: '2026-11-18T13:00:00Z', das_pago: false }).dasPago, false);
igual('sem a transmissão, a data quebrada e o nada: sem prova', [provaDaLinha({ transmitida_em: null }), provaDaLinha({ transmitida_em: 'ontem' }), provaDaLinha(null)], [null, null, null]);
igual('a consulta com a data quebrada fica de fora', provaDaLinha({ transmitida_em: '2026-11-18T13:00:00Z', consultado_em: 'x' }).consultadoEm, null);

console.log('O dia de Brasília:');
igual('dd/mm', diaBr('2026-11-18T13:00:00Z'), '18/11');
igual('dd/mm/aaaa', diaBr('2026-11-18T13:00:00Z', { ano: true }), '18/11/2026');
igual('02h de UTC ainda é o dia anterior em Brasília', diaBr('2026-11-19T02:30:00Z', { ano: true }), '18/11/2026');
igual('o nada e a data quebrada: vazio', [diaBr(null), diaBr('x')], ['', '']);

console.log('Os textos:');
const P = provaDaLinha({ transmitida_em: '2026-11-18T13:00:00Z', consultado_em: '2026-11-21T11:40:00Z', das_pago: false });
igual('a etiqueta', textoDoChip(P), 'Receita: transmitido 18/11');
igual('a linha do editor', textoDaProva(P), 'Transmitido segundo a Receita em 18/11/2026 (a consulta da ponte de 21/11/2026).');
chk('o título diz que transmitido não é conferido', tituloDaProva(P).endsWith('A Receita diz que a declaração foi entregue, não que os números estão certos.'));
igual('sem a consulta, só a transmissão', textoDaProva(provaDaLinha({ transmitida_em: '2026-11-18T13:00:00Z' })), 'Transmitido segundo a Receita em 18/11/2026.');
igual('o DAS: pago, sem pagar e não dito', [textoDoDas({ dasPago: true }), textoDoDas({ dasPago: false }), textoDoDas({ dasPago: null })],
  ['O DAS estava pago na consulta.', 'O DAS estava sem pagar na consulta (pode ter sido pago depois).', '']);

console.log('A leitura do banco:');
function banco({ obrigacoes, pgdas, erro = {} }) {
  const consultas = [];
  return {
    consultas,
    from(tabela) {
      const f = [];
      const q = {
        select() { return q; },
        in(col, v) { f.push(['in', col, v]); return q; },
        not(col, op, v) { f.push(['not', col, op, v]); return q; },
        then(res, rej) {
          consultas.push({ tabela, f: structuredClone(f) });
          if (erro[tabela]) return Promise.resolve({ data: null, error: { message: erro[tabela] } }).then(res, rej);
          const linhas = tabela === 'obrigacoes_fiscais' ? obrigacoes : pgdas;
          const passa = r => f.every(([k, col, v]) => (k === 'in' ? v.includes(r[col]) : r[col] != null));
          return Promise.resolve({ data: linhas.filter(passa), error: null }).then(res, rej);
        }
      };
      return q;
    }
  };
}
const OBRIG = [{ id: 'o-pgdas', nome: 'PGDAS' }, { id: 'o-efd', nome: 'EFD' }];
const PGDAS = [
  { cliente_id: 'c1', competencia: '2026-11', transmitida_em: '2026-12-18T13:00:00Z', das_pago: true, consultado_em: '2026-12-21T11:40:00Z' },
  { cliente_id: 'c2', competencia: '2026-10', transmitida_em: '2026-11-10T13:00:00Z', das_pago: false, consultado_em: '2026-11-21T11:40:00Z' },
  { cliente_id: 'c2', competencia: '2026-11', transmitida_em: null, das_pago: null, consultado_em: '2026-12-21T11:40:00Z' }
];
{
  const sb = banco({ obrigacoes: OBRIG, pgdas: PGDAS });
  const m = await carregarProvas(sb, [T('t1'), T('t6', { cliente_id: 'c2', competencia_fiscal: '10/2026' }), T('t7', { cliente_id: 'c2' }), T('t2', { obrigacao_id: 'o-efd' })]);
  igual('a prova das transmitidas, pela empresa e o mês', [...m.keys()].sort(), ['t1', 't6']);
  igual('com o dia da transmissão', [m.get('t1').transmitidaEm, m.get('t6').transmitidaEm], ['2026-12-18T13:00:00Z', '2026-11-10T13:00:00Z']);
  const pg = sb.consultas.filter(c => c.tabela === 'receita_pgdas');
  chk('uma consulta só no receita_pgdas, com as empresas, os meses e só as transmitidas', pg.length === 1
    && JSON.stringify(pg[0].f) === JSON.stringify([['in', 'cliente_id', ['c1', 'c2']], ['in', 'competencia', ['2026-11', '2026-10']], ['not', 'transmitida_em', 'is', null]]), JSON.stringify(pg));
  await carregarProvas(sb, [T('t1')]);
  chk('as obrigações são lidas uma vez por tela', sb.consultas.filter(c => c.tabela === 'obrigacoes_fiscais').length === 1);
}
{
  const muitas = Array.from({ length: BLOCO_PROVAS * 2 + 5 }, (_, i) => T('x' + i, { cliente_id: 'k' + i }));
  const sb = banco({ obrigacoes: OBRIG, pgdas: muitas.map(t => ({ cliente_id: t.cliente_id, competencia: '2026-11', transmitida_em: '2026-12-18T13:00:00Z' })) });
  const m = await carregarProvas(sb, muitas);
  const pg = sb.consultas.filter(c => c.tabela === 'receita_pgdas');
  chk('de ' + BLOCO_PROVAS + ' em ' + BLOCO_PROVAS + ' empresas', pg.length === 3 && pg.every(c => c.f[0][2].length <= BLOCO_PROVAS) && m.size === muitas.length, pg.map(c => c.f[0][2].length).join(','));
}
{
  const sb = banco({ obrigacoes: OBRIG, pgdas: PGDAS, erro: { receita_pgdas: 'permission denied' } });
  const m = await carregarProvas(sb, [T('t1')]);
  chk('a leitura que falha: nenhuma prova (a tela fica como era)', m instanceof Map && m.size === 0);
}
{
  const sb = banco({ obrigacoes: OBRIG, pgdas: PGDAS, erro: { obrigacoes_fiscais: 'caiu' } });
  const m = await carregarProvas(sb, [T('t1')]);
  chk('sem conseguir ler as obrigações: nenhuma prova', m.size === 0);
}
{
  const sb = banco({ obrigacoes: [{ id: 'o-efd', nome: 'EFD' }], pgdas: PGDAS });
  const m = await carregarProvas(sb, [T('t1')]);
  chk('sem obrigação do PGDAS no catálogo: nenhuma prova, sem ler o receita_pgdas', m.size === 0 && !sb.consultas.some(c => c.tabela === 'receita_pgdas'));
}

console.log(falhas ? `\n${falhas} falha(s).` : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
