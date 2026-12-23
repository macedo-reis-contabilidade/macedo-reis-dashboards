// O pró-labore segundo o Domínio (assets/js/dominio-prova.js, 20/12/2026): só a tarefa recorrente do DP do pró-labore,
// com a empresa e a competência fiscal, pede a prova; a prova vem do dominio_mensal da empresa e do mês (o maior número de
// sócios calculados entre os códigos do Domínio da empresa, a leitura mais recente); os textos; e a leitura do banco vem em
// blocos, até o fim, e volta vazia em qualquer erro. E a folha (23/12/2026): calculada, começada ou nada, pelos proventos do
// mês sem as férias e as rescisões, contra a do mês anterior.
// Rodar com: node tests/dominio-prova.test.mjs
import {
  ehTarefaDoProLabore, tarefasDoProLabore, provaDasLinhas, mesPorExtenso, textoDoChip, textoDaProva, tituloDaProva, NOTA_DA_PROVA,
  textoDoGrupo, obsDoLote, carregarProvasDominio, BLOCO_PROVAS, tarefasDaFolhaDoMes, folhaDasLinhas, mesAnterior, FOLHA_INTEIRA, notaDaProva, doGrupo
} from '../assets/js/dominio-prova.js';

let falhas = 0;
const chk = (nome, cond, extra) => { if (!cond) falhas++; console.log((cond ? '  ✓ ' : '  ✗ ') + nome + (!cond && extra !== undefined ? ' → ' + extra : '')); };
const igual = (nome, obtido, esperado) => chk(nome, JSON.stringify(obtido) === JSON.stringify(esperado), JSON.stringify(obtido) + ' (esperado ' + JSON.stringify(esperado) + ')');

const T = (id, extra = {}) => ({ id, origem: 'recorrente', setor: 'dp', titulo: 'CÁLCULO PRÓ LABORE, ENVIO ESOCIAL E EMISSÃO GUIA: EMPRESA (teste)',
  cliente_id: 'c1', competencia_fiscal: '11/2026', ...extra });

console.log('A tarefa do pró-labore:');
chk('a recorrente do DP com "PRÓ LABORE" no título é', ehTarefaDoProLabore(T('t1')));
chk('com hífen, sem acento ou junto também', ['Pró-labore: X', 'PRO LABORE', 'cálculo do prolabore'].every(titulo => ehTarefaDoProLabore(T('t', { titulo }))));
chk('a avulsa, a de outro setor e a sem origem não são (alterar o valor, a dúvida do sócio)',
  !ehTarefaDoProLabore(T('t', { origem: 'avulsa' })) && !ehTarefaDoProLabore(T('t', { setor: 'contabil' })) && !ehTarefaDoProLabore(T('t', { origem: null })));
chk('a folha, o adiantamento e o "PROLABOREX" não são',
  !ehTarefaDoProLabore(T('t', { titulo: 'FOLHA DE PAGAMENTO (SOLICITAÇÃO INFORMAÇÕES E ENVIO)' })) && !ehTarefaDoProLabore(T('t', { titulo: 'ADIANTAMENTO SALARIAL' }))
  && !ehTarefaDoProLabore(T('t', { titulo: 'PROLABOREX' })));
chk('o nada não é', !ehTarefaDoProLabore(null) && !ehTarefaDoProLabore({}));

console.log('As tarefas que pedem a prova:');
const lista = [T('t1'), T('t2', { cliente_id: null }), T('t3', { competencia_fiscal: null }), T('t4', { competencia_fiscal: '13/2026' }),
  T('t5', { origem: 'avulsa' }), T('t1'), null, T('t6', { cliente_id: 'c2', competencia_fiscal: '10/2026' })];
igual('só as do pró-labore, com a empresa e a competência que existe, cada uma uma vez', tarefasDoProLabore(lista).map(t => t.id), ['t1', 't6']);
igual('sem tarefas, nenhuma', tarefasDoProLabore(undefined), []);

console.log('A prova:');
igual('a linha com sócio calculado vira prova', provaDasLinhas([{ competencia: '2026-11', pro_labore: 2, atualizado_em: '2026-12-17T10:20:00Z' }]),
  { tipo: 'dominio', oque: 'pro_labore', competencia: '2026-11', socios: 2, lidoEm: '2026-12-17T10:20:00Z' });
igual('dois códigos no Domínio: o maior número de sócios e a leitura mais recente',
  provaDasLinhas([{ competencia: '2026-11', pro_labore: 1, atualizado_em: '2026-12-17T10:20:00Z' }, { competencia: '2026-11', pro_labore: 3, atualizado_em: '2026-12-16T10:20:00Z' }]),
  { tipo: 'dominio', oque: 'pro_labore', competencia: '2026-11', socios: 3, lidoEm: '2026-12-17T10:20:00Z' });
igual('zero, vazio, texto e nada: sem prova', [provaDasLinhas([{ pro_labore: 0 }]), provaDasLinhas([{ pro_labore: null }]), provaDasLinhas([{ pro_labore: 'x' }]), provaDasLinhas([]), provaDasLinhas(null)],
  [null, null, null, null, null]);
igual('a data quebrada fica sem a leitura', provaDasLinhas([{ competencia: '2026-11', pro_labore: 1, atualizado_em: 'ontem' }]).lidoEm, null);

console.log('Os textos:');
igual('o mês por extenso', [mesPorExtenso('2026-11'), mesPorExtenso('2027-03'), mesPorExtenso('2026-13'), mesPorExtenso(null)], ['novembro de 2026', 'março de 2027', '', '']);
const P = { tipo: 'dominio', competencia: '2026-11', socios: 2, lidoEm: '2026-12-17T10:20:00Z' };
igual('a etiqueta', textoDoChip(P), 'Domínio: pró-labore calculado');
igual('a linha do editor, com os sócios e o dia de Brasília da leitura', textoDaProva(P), 'O pró-labore de novembro de 2026 está calculado no Domínio (2 sócios), pela leitura da ponte de 17/12/2026.');
igual('um sócio, sem a leitura', textoDaProva({ ...P, socios: 1, lidoEm: null }), 'O pró-labore de novembro de 2026 está calculado no Domínio (1 sócio).');
igual('a leitura das 23h de Brasília fica no dia de Brasília', textoDaProva({ ...P, lidoEm: '2026-12-18T02:30:00Z' }).includes('17/12/2026'), true);
chk('o título diz que o eSocial e a guia não aparecem', tituloDaProva(P).endsWith(NOTA_DA_PROVA) && /eSocial/.test(NOTA_DA_PROVA) && /guia/.test(NOTA_DA_PROVA));
igual('o grupo', [textoDoGrupo(1), textoDoGrupo(31)], ['1 calculada no Domínio', '31 calculadas no Domínio']);
igual('a linha do histórico, com a leitura mais recente', obsDoLote([P, { ...P, lidoEm: '2026-12-16T10:00:00Z' }, null]), 'O pró-labore estava calculado no Domínio (a leitura da ponte de 17/12/2026).');
igual('sem as datas', obsDoLote([{ ...P, lidoEm: null }]), 'O pró-labore estava calculado no Domínio.');

console.log('A leitura do banco:');
// o banco de mentira: guarda as consultas e entrega em pedaços de mil, como o de verdade (o todasLinhas lê até o fim)
function banco({ linhas, erro = false, max = 1000 }) {
  const consultas = [];
  const sb = {
    consultas,
    from(tabela) {
      const f = [];
      let faixa = null;
      const q = {
        select() { return q; },
        in(col, v) { f.push(['in', col, v]); return q; },
        gt(col, v) { f.push(['gt', col, v]); return q; },
        order() { return q; },
        range(a, b) { faixa = [a, b]; return q; },
        then(res, rej) {
          consultas.push({ tabela, f: structuredClone(f), faixa });
          if (erro) return Promise.resolve({ data: null, error: { message: 'permission denied' } }).then(res, rej);
          const passa = r => f.every(([k, col, v]) => (k === 'in' ? v.includes(r[col]) : r[col] > v));
          const todas = linhas.filter(passa);
          const [a, b] = faixa || [0, max - 1];
          return Promise.resolve({ data: todas.slice(a, Math.min(b + 1, a + max)), error: null }).then(res, rej);
        }
      };
      return q;
    }
  };
  sb.todasLinhas = async montar => {
    const tudo = [];
    for (let i = 0; ; i += 1000) {
      const { data, error } = await montar().range(i, i + 999);
      if (error) return { data: tudo, error };
      tudo.push(...(data || []));
      if (!data || data.length < 1000) return { data: tudo, error: null };
    }
  };
  return sb;
}
const L = (codigo, cliente_id, competencia, pro_labore, atualizado_em = '2026-12-17T10:20:00Z') => ({ codigo, cliente_id, competencia, pro_labore, atualizado_em });
const LINHAS = [L(10, 'c1', '2026-11', 2), L(11, 'c1', '2026-11', 0), L(10, 'c1', '2026-10', 1), L(20, 'c2', '2026-11', 0), L(30, 'c3', '2026-11', 1)];
{
  const sb = banco({ linhas: LINHAS });
  const m = await carregarProvasDominio(sb, [T('t1'), T('t2', { cliente_id: 'c2' }), T('t3', { cliente_id: 'c3' }), T('t4', { competencia_fiscal: '10/2026' }), T('t5', { origem: 'avulsa', cliente_id: 'c3' })]);
  igual('as calculadas viram prova (a de outubro pelo mês dela); a sem cálculo e a avulsa, não', [...m.keys()].sort(), ['t1', 't3', 't4']);
  igual('com o número de sócios', [m.get('t1').socios, m.get('t4').socios, m.get('t4').competencia], [2, 1, '2026-10']);
  const c = sb.consultas.filter(x => x.tabela === 'dominio_mensal');
  chk('uma leitura, só do dominio_mensal, só dos meses das tarefas e só com o pró-labore calculado',
    c.length === 1 && JSON.stringify(c[0].f.find(x => x[1] === 'competencia')[2].sort()) === JSON.stringify(['2026-10', '2026-11']) && c[0].f.some(x => x[0] === 'gt' && x[1] === 'pro_labore' && x[2] === 0),
    JSON.stringify(c));
}
{
  const sb = banco({ linhas: LINHAS });
  const m = await carregarProvasDominio(sb, [T('t5', { origem: 'avulsa' }), T('t6', { titulo: 'ADIANTAMENTO SALARIAL' })]);
  chk('sem tarefa do pró-labore nem da folha: nenhuma prova, sem ler o banco', m.size === 0 && sb.consultas.length === 0);
}
{
  const muitas = Array.from({ length: BLOCO_PROVAS * 2 + 5 }, (_, i) => 'k' + i);
  const sb = banco({ linhas: muitas.map((c, i) => L(i, c, '2026-11', 1)) });
  const m = await carregarProvasDominio(sb, muitas.map((c, i) => T('m' + i, { cliente_id: c })));
  const blocos = sb.consultas.map(x => x.f.find(y => y[1] === 'cliente_id')[2].length);
  chk('de ' + BLOCO_PROVAS + ' em ' + BLOCO_PROVAS + ' empresas', blocos.length === 3 && blocos.every(n => n <= BLOCO_PROVAS) && m.size === muitas.length, blocos.join(','));
}
{
  // o banco entrega no máximo mil por vez: a leitura vai até o fim (uma empresa com 1.200 linhas de pró-labore, inventadas)
  const linhas = Array.from({ length: 1200 }, (_, i) => L(i, 'c1', '2026-11', 1 + (i === 1150 ? 4 : 0)));
  const sb = banco({ linhas });
  const m = await carregarProvasDominio(sb, [T('t1')]);
  chk('mais de mil linhas: lidas até o fim (o maior número de sócios está na linha 1.151)', m.get('t1') && m.get('t1').socios === 5 && sb.consultas.length === 2, JSON.stringify(m.get('t1')));
}
{
  const sb = banco({ linhas: LINHAS, erro: true });
  const m = await carregarProvasDominio(sb, [T('t1')]);
  chk('a leitura que falha: nenhuma prova (a tela fica como era)', m instanceof Map && m.size === 0);
}
{
  const m = await carregarProvasDominio({ from() { throw new Error('caiu'); }, todasLinhas: async f => f() }, [T('t1')]);
  chk('o erro que estoura: nenhuma prova', m instanceof Map && m.size === 0);
}

console.log('A folha:');
const F = (id, extra = {}) => T(id, { titulo: 'FOLHA DE PAGAMENTO (SOLICITAÇÃO INFORMAÇÕES E ENVIO)', competencia_fiscal: '12/2026', ...extra });
const S = (cliente_id, competencia, salarios, func = 4, extra = {}) => ({ codigo: 900, cliente_id, competencia, salarios, ferias: 0, rescisoes: 0, funcionarios_ativos: func, atualizado_em: '2027-01-05T10:20:00Z', ...extra });
igual('só a recorrente do DP, com a empresa e a competência, uma vez', tarefasDaFolhaDoMes([F('f1'), F('f1'), F('f2', { origem: 'avulsa' }), F('f3', { cliente_id: null }), F('f4', { competencia_fiscal: '13/2026' }), T('p1'), null]).map(t => t.id), ['f1']);
igual('o mês anterior, com a virada do ano', [mesAnterior('2026-12'), mesAnterior('2027-01'), mesAnterior('x')], ['2026-11', '2026-12', null]);
const cheia = folhaDasLinhas([S('c1', '2026-12', 9100.4)], [S('c1', '2026-11', 9000)]);
igual('calculada: o valor, a do mês anterior e os funcionários', cheia, { tipo: 'dominio', oque: 'folha', competencia: '2026-12', valor: 9100.4, antes: 9000, funcionarios: 4, comecada: false, lidoEm: '2027-01-05T10:20:00Z' });
const pela = folhaDasLinhas([S('c1', '2026-12', 3100)], [S('c1', '2026-11', 9000)]);
chk('bem abaixo da do mês anterior: começada', pela.comecada === true && pela.valor === 3100 && pela.antes === 9000);
chk('o limite é por funcionário: metade da folha com metade do pessoal é a folha inteira', folhaDasLinhas([S('c1', '2026-12', 4500, 2)], [S('c1', '2026-11', 9000, 4)]).comecada === false
  && folhaDasLinhas([S('c1', '2026-12', 9000 * FOLHA_INTEIRA)], [S('c1', '2026-11', 9000)]).comecada === false && folhaDasLinhas([S('c1', '2026-12', 9000 * FOLHA_INTEIRA - 1)], [S('c1', '2026-11', 9000)]).comecada === true);
igual('só férias ou só rescisão no mês: a folha mensal não foi calculada', [folhaDasLinhas([S('c1', '2026-12', 2500, 4, { ferias: 2500 })], []), folhaDasLinhas([S('c1', '2026-12', 2500, 4, { rescisoes: 2500 })], []), folhaDasLinhas([S('c1', '2026-12', 0)], []), folhaDasLinhas([], []), folhaDasLinhas(null, null)], [null, null, null, null, null]);
chk('a rescisão fica fora do valor e da comparação', folhaDasLinhas([S('c1', '2026-12', 12000, 3, { rescisoes: 5250 })], [S('c1', '2026-11', 9000, 4)]).valor === 6750 && folhaDasLinhas([S('c1', '2026-12', 12000, 3, { rescisoes: 5250 })], [S('c1', '2026-11', 9000, 4)]).comecada === false);
chk('sem o mês anterior, vale o que há', folhaDasLinhas([S('c1', '2026-12', 1700, 1)], []).comecada === false && folhaDasLinhas([S('c1', '2026-12', 1700, 1)], []).antes === null);
chk('dois códigos no Domínio: a maior folha de cada mês', folhaDasLinhas([S('c1', '2026-12', 200), S('c1', '2026-12', 9000)], [S('c1', '2026-11', 100), S('c1', '2026-11', 9000)]).valor === 9000);
igual('as etiquetas', [textoDoChip(cheia), textoDoChip(pela)], ['Domínio: folha calculada', 'Domínio: folha começada']);
igual('a linha da calculada', textoDaProva(cheia), 'A folha de dezembro de 2026 está calculada no Domínio (4 funcionários, R$ 9.100,40 em proventos), pela leitura da ponte de 05/01/2027.');
igual('a linha da começada', textoDaProva(pela), 'A folha de dezembro de 2026 está começada no Domínio: R$ 3.100,00 em proventos na leitura de 05/01/2027, contra R$ 9.000,00 no mês anterior.');
chk('a nota: o que a calculada não mostra; e quando a começada muda', /recibos/.test(notaDaProva(cheia)) && /eSocial/.test(notaDaProva(cheia)) && /amanhã/.test(notaDaProva(pela)) && notaDaProva(P) === NOTA_DA_PROVA && tituloDaProva(cheia).endsWith(notaDaProva(cheia)));
igual('o grupo e o histórico dizem folha', [doGrupo([cheia]), doGrupo([P]), obsDoLote([cheia])], [' com a folha calculada no Domínio', ' com o pró-labore calculado no Domínio', 'A folha estava calculada no Domínio (a leitura da ponte de 05/01/2027).']);
{
  const sb = banco({ linhas: [S('c1', '2026-12', 9100), S('c1', '2026-11', 9000), S('c2', '2026-12', 2000), S('c2', '2026-11', 9000), S('c3', '2026-11', 9000), S('c4', '2026-12', 800, 1, { ferias: 800 }), ...LINHAS.map(l => ({ ...l, salarios: null }))] });
  const m = await carregarProvasDominio(sb, [F('f1'), F('f2', { cliente_id: 'c2' }), F('f3', { cliente_id: 'c3' }), F('f4', { cliente_id: 'c4' }), T('t1')]);
  igual('a folha e o pró-labore na mesma leitura, cada um com o seu', [...m.entries()].map(([k, p]) => k + ' ' + p.oque + (p.comecada ? ' começada' : '')).sort(), ['f1 folha', 'f2 folha começada', 't1 pro_labore']);
  const c = sb.consultas.find(x => x.f.some(y => y[1] === 'salarios'));
  chk('a da folha lê o mês e o anterior, só com proventos', !!c && JSON.stringify(c.f.find(x => x[1] === 'competencia')[2].sort()) === JSON.stringify(['2026-11', '2026-12']) && sb.consultas.length === 2, JSON.stringify(sb.consultas.map(x => x.f)));
}

console.log(falhas ? `\n${falhas} falha(s).` : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
