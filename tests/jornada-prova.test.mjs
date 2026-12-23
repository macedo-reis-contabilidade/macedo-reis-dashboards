// A jornada, na tarefa da folha (assets/js/jornada-prova.js, 23/12/2026): quais tarefas pedem a conta, o que cada uma diz e a leitura
// (a regra é a do quadro da Escala 6x1, jornada-virada.js), com um Supabase de mentira. Empresas inventadas.
//   node tests/jornada-prova.test.mjs
import { carregarProvasJornada, COLS_JORNADA, ehDaFolha, esquecer, linksDaProva, notaDaProva, provaDosAcertos, resumoDoGrupo, tarefasDaFolha, textoDaProva, textoDoChip, tituloDaProva, VALE_POR } from '../assets/js/jornada-prova.js';
import { readFileSync } from 'node:fs';

let falhas = 0;
const chk = (nome, ok, extra = '') => { console.log((ok ? '  ✓ ' : '  ✗ ') + nome + (ok ? '' : ' → ' + (typeof extra === 'string' ? extra : JSON.stringify(extra)))); if (!ok) falhas++; };
const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const HOJE = '2026-12-23', FOLHA = 'FOLHA DE PAGAMENTO (SOLICITAÇÃO INFORMAÇÕES E ENVIO)';

console.log('Quais tarefas pedem a conta');
const T = (id, extra = {}) => ({ id, titulo: FOLHA, setor: 'dp', origem: 'recorrente', cliente_id: 'c' + id, competencia_fiscal: '12/2026', status: 'pendente', ...extra });
chk('a recorrente da folha, do DP; a avulsa, a de outro setor e as outras, não', ehDaFolha(T(1)) && !ehDaFolha(T(1, { origem: 'avulsa' })) && !ehDaFolha(T(1, { setor: 'geral' })) && !ehDaFolha(T(1, { titulo: 'ADIANTAMENTO SALARIAL' })) && !ehDaFolha(null));
chk('abertas, com a empresa, da folha de dezembro de 2026 em diante, uma vez cada',
  igual(tarefasDaFolha([T(1), T(1), T(2, { status: 'concluida' }), T(3, { cliente_id: null }), T(4, { competencia_fiscal: '11/2026' }), T(5, { competencia_fiscal: null }), T(6, { competencia_fiscal: '01/2027', status: 'em_andamento' })]).map(t => t.id), [1, 6]));

console.log('O que cada uma diz');
const REGRA = { desde: '2026-12-16', horas: 42, horasMes: 210 }, P = extra => ({ acima: 6, vinculos: 8, porHora: 0, horas: 42, horasMes: 210, desde: '2026-12-16', lido: '2026-12-22', ...extra });
chk('a etiqueta', textoDoChip(P()) === '6 acima de 42 h');
chk('a linha: quantos dos funcionários', textoDaProva(P()) === 'No Domínio, 6 dos 8 funcionários seguem com mais de 42 horas por semana, o limite desde 16/12/2026.'
  && textoDaProva(P({ acima: 1 })) === 'No Domínio, 1 dos 8 funcionários segue com mais de 42 horas por semana, o limite desde 16/12/2026.'
  && textoDaProva(P({ acima: 8 })) === 'No Domínio, os 8 funcionários seguem com mais de 42 horas por semana, o limite desde 16/12/2026.'
  && textoDaProva(P({ acima: 1, vinculos: 1 })) === 'No Domínio, o funcionário segue com mais de 42 horas por semana, o limite desde 16/12/2026.');
chk('a nota: o que acertar antes de calcular e o dia da leitura', notaDaProva(P()) === 'Antes de calcular a folha, acerte lá, na mesma data, a jornada nova, as 210 horas no mês. Até a escala mudar, o que passa das 42 horas na semana é hora extra. Pela leitura de 22/12: o que for acertado some daqui no dia seguinte.', notaDaProva(P()));
chk('com quem recebe por hora, o valor da hora', notaDaProva(P({ porHora: 2 })).includes('a jornada nova, as 210 horas no mês e o valor da hora de quem recebe por hora.') && notaDaProva(P({ lido: null })).endsWith('é hora extra.'));
chk('o título da etiqueta, curto', tituloDaProva(P()) === textoDaProva(P()) + ' Acerte antes de calcular a folha.');
chk('o caminho: a empresa na Escala 6x1', igual(linksDaProva('a b'), [{ href: 'dp-jornada.html?empresa=a%20b', texto: 'Abrir na Escala 6x1\u00a0→' }]));
chk('o grupo: em quantas das abertas alguém está acima', igual(resumoDoGrupo([P(), null, P({ acima: 1 })]), ['2 com jornada acima de 42 h']) && igual(resumoDoGrupo([undefined]), []) && igual(resumoDoGrupo([]), []));
chk('sem ninguém acima, nada', provaDosAcertos({ acima: 0, vinculos: 3, porHora: 0 }, REGRA) === null && provaDosAcertos(null, REGRA) === null && provaDosAcertos({ acima: 2, vinculos: 3, porHora: 1 }, null) === null);

console.log('A leitura');
function banco(linhas, { erro = false } = {}) {
  const pedidos = [];
  return { pedidos, from(tabela) {
    let ids = null, cols = '';
    const q = { select(c) { cols = c; return q; }, in(k, v) { ids = v; return q; },
      then(ok, nok) { pedidos.push({ tabela, cols, ids }); return Promise.resolve(erro ? { data: null, error: { message: 'x' } } : { data: linhas.filter(l => ids.includes(l.cliente_id)), error: null }).then(ok, nok); } };
    return q;
  } };
}
// de segunda a sábado com 44 horas (por mês), a mesma por hora, e a de duas folgas com 42
const G = (cli, extra = {}) => ({ codigo: 1, cliente_id: cli, jornada: 1, tipo: 1, tipo_escala: null, semana: 'TTTTTTF', min_semana: 2640, min_maior_dia: 480, ciclo_dias: null, ciclo_trabalho: null, horas_semana: 44, horas_mes: 220,
  forma: 1, controle: 1, categoria: 101, unidade: 5, empregados: 6, dados_ate: '2026-12-22', ...extra });
const NOVA = { semana: 'TTTTTFF', min_semana: 2520, min_maior_dia: 504, horas_semana: 42, horas_mes: 210 };
const linhas = [G('c1'), G('c1', { jornada: 2, ...NOVA, empregados: 2 }), G('c2', { ...NOVA, empregados: 3 }), G('c4', { unidade: 1, empregados: 1 })];
const tarefas = [T(1), T(2), T(3), T(4)];
{
  esquecer();
  const s = banco(linhas), m = await carregarProvasJornada(s, tarefas, { hoje: HOJE, agora: 1000 });
  chk('a empresa com 6 de 8 acima e a do horista; a que já está nas 42 e a que não tem a jornada no Domínio, sem etiqueta', igual([...m.keys()], ['1', '4'])
    && textoDaProva(m.get('1')).includes('6 dos 8 funcionários') && m.get('4').porHora === 1 && m.get('1').lido === '2026-12-22', [...m]);
  chk('lê só a tabela da jornada, das empresas das tarefas, sem os salários', s.pedidos.length === 1 && s.pedidos[0].tabela === 'dominio_jornadas' && igual(s.pedidos[0].ids, ['c1', 'c2', 'c3', 'c4']) && !/salarios/.test(s.pedidos[0].cols));
  await carregarProvasJornada(s, tarefas.slice(0, 2), { hoje: HOJE, agora: 1000 + VALE_POR - 1 });
  chk('a leitura serve de novo por uns minutos', s.pedidos.length === 1);
  await carregarProvasJornada(s, tarefas, { hoje: HOJE, agora: 1000 + VALE_POR });
  await carregarProvasJornada(s, tarefas, { hoje: '2026-12-24', agora: 1001 + VALE_POR });
  chk('depois, ou noutro dia, lê de novo', s.pedidos.length === 3);
}
{
  esquecer();
  const s = banco(linhas);
  chk('antes de 16/12/2026, nada', (await carregarProvasJornada(s, tarefas, { hoje: '2026-12-15' })).size === 0);
  esquecer();
  chk('sem tarefa da folha, ou sem o dia, nenhuma leitura', (await carregarProvasJornada(s, [T(1, { titulo: 'PRÓ-LABORE' })], { hoje: HOJE })).size === 0 && (await carregarProvasJornada(s, tarefas, {})).size === 0 && s.pedidos.length === 0);
  chk('a leitura que falha deixa a Agenda sem a etiqueta, e a próxima tenta de novo', (await carregarProvasJornada(banco(linhas, { erro: true }), tarefas, { hoje: HOJE, agora: 1 })).size === 0
    && (await carregarProvasJornada(banco(linhas), tarefas, { hoje: HOJE, agora: 2 })).size === 2);
}
{
  // as colunas são as que a tela Escala 6x1 lê, sem os salários
  const tela = readFileSync(new URL('../dp-jornada.html', import.meta.url), 'utf8').match(/from\('dominio_jornadas'\)\.select\('([^']+)'\)/)[1].split(',').map(x => x.trim());
  chk('as colunas estão entre as da tela', COLS_JORNADA.split(',').map(x => x.trim()).every(c => tela.includes(c)));
}

console.log(falhas ? falhas + ' FALHA(S)' : 'Tudo certo.');
process.exit(falhas ? 1 : 0);
