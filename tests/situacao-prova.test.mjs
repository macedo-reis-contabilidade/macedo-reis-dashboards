// A situação fiscal segundo a Receita na tarefa da SITUAÇÃO FISCAL - FEDERAL (assets/js/situacao-prova.js, 20/12/2026):
// só a obrigação federal pede a prova, o relatório lido vale do mês da tarefa em diante, sem pendência é prova (conclui) e
// com pendência é aviso, o PDF mais novo que a ponte não leu deixa "a conferir", os textos e a leitura do banco (o catálogo
// das obrigações uma vez por tela, junto com o do PGDAS, e qualquer erro = nenhuma prova). Dados inventados.
// Rodar com: node tests/situacao-prova.test.mjs
import {
  ehObrigacaoSituacao, tarefasDaSituacao, provaDaSituacao, textoDoChip, textoDaProva, notaDaProva, tituloDaProva, linkDoPdf,
  listaDasPendencias, textoDoGrupo, obsDoLote, somaEmAberto, carregarProvasSituacao, BLOCO_PROVAS, MAX_NA_LINHA
} from '../assets/js/situacao-prova.js';
import { carregarProvas } from '../assets/js/receita-prova.js';

let falhas = 0;
const chk = (nome, cond, extra) => { if (!cond) falhas++; console.log((cond ? '  ✓ ' : '  ✗ ') + nome + (!cond && extra !== undefined ? ' → ' + extra : '')); };
const igual = (nome, obtido, esperado) => chk(nome, JSON.stringify(obtido) === JSON.stringify(esperado), JSON.stringify(obtido) + ' (esperado ' + JSON.stringify(esperado) + ')');

console.log('A obrigação:');
chk('"SITUAÇÃO FISCAL - FEDERAL" é', ehObrigacaoSituacao('SITUAÇÃO FISCAL - FEDERAL'));
chk('sem o acento e em minúsculas também', ehObrigacaoSituacao('situacao fiscal federal'));
chk('a estadual não é (a ponte não lê)', !ehObrigacaoSituacao('SITUAÇÃO FISCAL - ESTADUAL'));
chk('o PGDAS, a "FEDERAL" sozinha e o vazio não são', !ehObrigacaoSituacao('PGDAS') && !ehObrigacaoSituacao('DCTF FEDERAL') && !ehObrigacaoSituacao('') && !ehObrigacaoSituacao(null));

console.log('As tarefas que pedem a prova:');
const IDS = new Set(['o-sit']);
const T = (id, extra = {}) => ({ id, obrigacao_id: 'o-sit', cliente_id: 'c1', competencia_fiscal: '11/2026', ...extra });
igual('só as da obrigação, com a empresa e o mês, cada uma uma vez',
  tarefasDaSituacao([T('t1'), T('t2', { obrigacao_id: 'o-pgdas' }), T('t3', { cliente_id: null }), T('t4', { competencia_fiscal: null }), T('t1'), null], IDS).map(t => t.id),
  ['t1']);

console.log('A prova:');
const L = (extra = {}) => ({ cliente_id: 'c1', pendencias: [], situacao_fiscal_em: '2026-12-07', situacao_fiscal_pdf_em: '2026-12-07',
  situacao_fiscal_pdf_url: 'https://drive.google.com/file/d/abcdefghijklmnop/view', ...extra });
{
  const p = provaDaSituacao(L(), '2026-11');
  chk('o relatório de dezembro vale pra tarefa de novembro, sem pendências: conclui', p && p.conclui === true && p.em === '2026-12-07' && p.pendencias.length === 0);
  chk('o de 01/11 também (o primeiro dia do mês)', !!provaDaSituacao(L({ situacao_fiscal_em: '2026-11-01' }), '2026-11'));
  chk('o de outubro não diz nada da tarefa de novembro', provaDaSituacao(L({ situacao_fiscal_em: '2026-10-31' }), '2026-11') === null);
  chk('sem a lista lida (a ponte não consultou): nada', provaDaSituacao(L({ pendencias: null }), '2026-11') === null);
  chk('sem o dia do relatório ou sem o mês: nada', provaDaSituacao(L({ situacao_fiscal_em: null }), '2026-11') === null && provaDaSituacao(L(), null) === null);
  chk('sem a linha: nada', provaDaSituacao(null, '2026-11') === null);
}
{
  const p = provaDaSituacao(L({ pendencias: [{ orgao: 'Receita', titulo: 'DCTFWeb não entregue' }, { orgao: 'PGFN', titulo: 'Dívida ativa' }, { orgao: '', titulo: 'Malha' }, { titulo: '' }, null] }), '2026-11');
  chk('com pendências: não conclui', p && p.conclui === false);
  igual('as pendências sem o vazio, e o órgão que falta é a Receita', p.pendencias, [{ orgao: 'Receita', titulo: 'DCTFWeb não entregue' }, { orgao: 'PGFN', titulo: 'Dívida ativa' }, { orgao: 'Receita', titulo: 'Malha' }]);
}
{
  const p = provaDaSituacao(L({ situacao_fiscal_pdf_em: '2026-12-14' }), '2026-11');
  chk('o PDF mais novo que a ponte não leu: a conferir, não conclui', p.naoLido === true && p.conclui === false);
  chk('o link que não é de um arquivo do Drive não vira PDF', provaDaSituacao(L({ situacao_fiscal_pdf_url: 'https://exemplo.com/x.pdf' }), '2026-11').pdf === null);
  chk('sem o PDF, o dia dele não deixa "a conferir"', provaDaSituacao(L({ situacao_fiscal_pdf_url: null, situacao_fiscal_pdf_em: '2026-12-14' }), '2026-11').naoLido === false);
}

console.log('Os textos:');
{
  const sem = provaDaSituacao(L(), '2026-11');
  igual('a etiqueta sem pendências', textoDoChip(sem), 'Receita: sem pendências');
  igual('a linha sem pendências', textoDaProva(sem), 'Sem pendências na Receita e na PGFN, pelo relatório de situação fiscal de 07/12/2026.');
  igual('o link do PDF', linkDoPdf(sem), { href: 'https://drive.google.com/file/d/abcdefghijklmnop/view', texto: 'Abrir o relatório (PDF)' });
  const uma = provaDaSituacao(L({ pendencias: [{ orgao: 'Receita', titulo: 'GFIP não entregue' }] }), '2026-11');
  igual('uma pendência', [textoDoChip(uma), textoDaProva(uma)], ['Receita: 1 pendência', '1 pendência pelo relatório de situação fiscal de 07/12/2026: Receita, GFIP não entregue.']);
  const muitas = provaDaSituacao(L({ pendencias: Array.from({ length: MAX_NA_LINHA + 2 }, (_, i) => ({ orgao: 'PGFN', titulo: 'Inscrição ' + (i + 1) })) }), '2026-11');
  chk('muitas: até ' + MAX_NA_LINHA + ' e o "e mais N"', listaDasPendencias(muitas).endsWith('PGFN, Inscrição 5 · e mais 2') && textoDoChip(muitas) === 'Receita: 7 pendências', listaDasPendencias(muitas));
  const nl = provaDaSituacao(L({ situacao_fiscal_pdf_em: '2026-12-14' }), '2026-11');
  igual('a conferir: a etiqueta e o link do PDF mais novo', [textoDoChip(nl), linkDoPdf(nl).texto], ['Receita: relatório a conferir', 'Abrir o relatório de 14/12 (PDF)']);
  chk('a nota diz que a ponte não leu o mais novo', notaDaProva(nl).startsWith('O relatório de 14/12/2026 a ponte não conseguiu ler'));
  chk('o título junta a linha e a nota', tituloDaProva(sem) === textoDaProva(sem) + ' ' + notaDaProva(sem));
  igual('o grupo', textoDoGrupo(2), '2 sem pendências na Receita');
  igual('a linha do histórico de quem conclui pelo grupo, com o relatório mais recente', obsDoLote([sem, provaDaSituacao(L({ situacao_fiscal_em: '2026-12-08' }), '2026-11')]),
    'O relatório de situação fiscal não tinha pendências na Receita e na PGFN (o mais recente, de 08/12/2026).');
}

console.log('Quanto está em aberto:');
{
  const P2 = [{ orgao: 'Receita', titulo: 'Débito (SIEF)' }, { orgao: 'PGFN', titulo: 'Inscrição' }], V = (extra = {}) => ({ relatorio_em: '2026-12-07', em_aberto: '12345.67', sem_valor: 1, ...extra });
  const com = provaDaSituacao(L({ pendencias: P2 }), '2026-11', V());
  igual('a etiqueta leva o valor, e a linha diz a multa, os juros e o que vem sem valor', [textoDoChip(com), textoDaProva(com)],
    ['Receita: 2 pendências, R$ 12.345,67', '2 pendências pelo relatório de situação fiscal de 07/12/2026: Receita, Débito (SIEF) · PGFN, Inscrição. Em aberto na Receita: R$ 12.345,67, com multa e juros até esse dia, e 1 item sem valor.']);
  chk('a leitura de outro relatório não entra', textoDoChip(provaDaSituacao(L({ pendencias: P2 }), '2026-11', V({ relatorio_em: '2026-11-05' }))) === 'Receita: 2 pendências');
  chk('sem a leitura, ou sem nada com valor: só as pendências', [undefined, null, V({ em_aberto: '0.00' })].every(d => textoDoChip(provaDaSituacao(L({ pendencias: P2 }), '2026-11', d)) === 'Receita: 2 pendências'));
  chk('o PDF que a ponte não leu segue "a conferir", sem valor na etiqueta', textoDoChip(provaDaSituacao(L({ pendencias: P2, situacao_fiscal_pdf_em: '2026-12-14' }), '2026-11', V())) === 'Receita: relatório a conferir');
  igual('a soma do grupo, em centavos, e vazia sem valor nenhum', [somaEmAberto([com, { emAberto: 0.1 }, { emAberto: 0.2 }, null]), somaEmAberto([{ emAberto: 0 }]), somaEmAberto(null)], ['R$ 12.345,97 em aberto', '', '']);
}

console.log('A leitura do banco:');
function banco({ obrigacoes = [], empresas = [], debitos = [], pgdas = [], erro = {} } = {}) {
  const consultas = [];
  return {
    consultas,
    from(tabela) {
      const f = [];
      const q = {
        select() { return q; },
        in(col, v) { f.push(['in', col, v]); return q; },
        eq(col, v) { f.push(['eq', col, v]); return q; },
        not(col, op, v) { f.push(['not', col, op, v]); return q; },
        then(res, rej) {
          consultas.push({ tabela, f: structuredClone(f) });
          if (erro[tabela]) return Promise.resolve({ data: null, error: { message: erro[tabela] } }).then(res, rej);
          const linhas = tabela === 'obrigacoes_fiscais' ? obrigacoes : tabela === 'receita_empresas' ? empresas : tabela === 'receita_debitos' ? debitos : pgdas;
          const passa = r => f.every(([k, col, v]) => (k === 'in' ? v.includes(r[col]) : k === 'eq' ? r[col] === v : r[col] != null));
          return Promise.resolve({ data: linhas.filter(passa), error: null }).then(res, rej);
        }
      };
      return q;
    }
  };
}
const OBRIG = [{ id: 'o-sit', nome: 'SITUAÇÃO FISCAL - FEDERAL' }, { id: 'o-est', nome: 'SITUAÇÃO FISCAL - ESTADUAL' }, { id: 'o-pgdas', nome: 'PGDAS' }];
const EMP = [L(), L({ cliente_id: 'c2', pendencias: [{ orgao: 'PGFN', titulo: 'Dívida ativa' }] }), L({ cliente_id: 'c3', situacao_fiscal_em: '2026-10-05' })];
{
  const sb = banco({ obrigacoes: OBRIG, empresas: EMP });
  const m = await carregarProvasSituacao(sb, [T('t1'), T('t2', { cliente_id: 'c2' }), T('t3', { cliente_id: 'c3' }), T('t4', { obrigacao_id: 'o-est' }), T('t5', { cliente_id: 'c9' })]);
  igual('a prova das que têm o relatório do mês em diante (a estadual, a de outubro e a sem a linha, não)', [...m.keys()].sort(), ['t1', 't2']);
  igual('a sem pendências conclui, a com pendências não', [m.get('t1').conclui, m.get('t2').conclui], [true, false]);
  const re = sb.consultas.filter(c => c.tabela === 'receita_empresas');
  chk('uma consulta só no receita_empresas, pelas empresas', re.length === 1 && JSON.stringify(re[0].f) === JSON.stringify([['in', 'cliente_id', ['c1', 'c2', 'c3', 'c9']]]), JSON.stringify(re));
  await carregarProvas(sb, [T('p1', { obrigacao_id: 'o-pgdas' })]);
  chk('o catálogo das obrigações é lido uma vez por tela, junto com o do PGDAS', sb.consultas.filter(c => c.tabela === 'obrigacoes_fiscais').length === 1);
}
{
  const sb = banco({ obrigacoes: OBRIG, empresas: EMP });
  await Promise.all([carregarProvasSituacao(sb, [T('t1')]), carregarProvas(sb, [T('p1', { obrigacao_id: 'o-pgdas' })])]);
  chk('as duas lendo ao mesmo tempo: o catálogo uma vez só', sb.consultas.filter(c => c.tabela === 'obrigacoes_fiscais').length === 1);
}
{
  const muitas = Array.from({ length: BLOCO_PROVAS * 2 + 5 }, (_, i) => T('x' + i, { cliente_id: 'k' + i }));
  const sb = banco({ obrigacoes: OBRIG, empresas: muitas.map(t => L({ cliente_id: t.cliente_id })) });
  const m = await carregarProvasSituacao(sb, muitas);
  const re = sb.consultas.filter(c => c.tabela === 'receita_empresas');
  chk('de ' + BLOCO_PROVAS + ' em ' + BLOCO_PROVAS + ' empresas', re.length === 3 && re.every(c => c.f[0][2].length <= BLOCO_PROVAS) && m.size === muitas.length);
}
{
  const sb = banco({ obrigacoes: OBRIG, empresas: EMP, erro: { receita_empresas: 'permission denied' } });
  chk('a leitura que falha: nenhuma prova', (await carregarProvasSituacao(sb, [T('t1')])).size === 0);
}
{
  const sb = banco({ obrigacoes: OBRIG, empresas: EMP, erro: { obrigacoes_fiscais: 'caiu' } });
  chk('sem conseguir ler o catálogo: nenhuma prova', (await carregarProvasSituacao(sb, [T('t1')])).size === 0);
  sb.consultas.length = 0;
  await carregarProvasSituacao(sb, [T('t1')]);
  chk('e a próxima tenta ler o catálogo de novo', sb.consultas.filter(c => c.tabela === 'obrigacoes_fiscais').length === 1);
}
{
  const sb = banco({ obrigacoes: [{ id: 'o-pgdas', nome: 'PGDAS' }], empresas: EMP });
  const m = await carregarProvasSituacao(sb, [T('t1')]);
  chk('sem a obrigação no catálogo: nenhuma prova, sem ler o receita_empresas', m.size === 0 && !sb.consultas.some(c => c.tabela === 'receita_empresas'));
}

{
  const DEB = [{ cliente_id: 'c2', relatorio_em: '2026-11-05', situacao: 'ok', em_aberto: '9000.00', sem_valor: 0 }, { cliente_id: 'c2', relatorio_em: '2026-12-07', situacao: 'ok', em_aberto: '1250.40', sem_valor: 0 }, { cliente_id: 'c3', relatorio_em: '2026-12-07', situacao: 'erro', em_aberto: null, sem_valor: null }];
  const sb = banco({ obrigacoes: OBRIG, empresas: EMP, debitos: DEB });
  const m = await carregarProvasSituacao(sb, [T('t1'), T('t2', { cliente_id: 'c2' })]);
  const rd = sb.consultas.filter(c => c.tabela === 'receita_debitos');
  chk('o valor vem da leitura do mesmo relatório, só de quem tem pendência', m.get('t2').emAberto === 1250.4 && m.get('t1').emAberto === 0 && rd.length === 1 && JSON.stringify(rd[0].f) === JSON.stringify([['in', 'cliente_id', ['c2']], ['in', 'relatorio_em', ['2026-12-07']], ['eq', 'situacao', 'ok']]), JSON.stringify(rd));
  const semValor = await carregarProvasSituacao(banco({ obrigacoes: OBRIG, empresas: EMP, debitos: DEB, erro: { receita_debitos: 'caiu' } }), [T('t2', { cliente_id: 'c2' })]);
  chk('a leitura do valor que falha não tira a etiqueta', semValor.size === 1 && textoDoChip(semValor.get('t2')) === 'Receita: 1 pendência');
}

console.log(falhas ? `\n${falhas} falha(s).` : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
