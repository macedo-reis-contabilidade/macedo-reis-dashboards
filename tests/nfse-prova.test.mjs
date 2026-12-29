// As notas de serviço do mês na tarefa (assets/js/nfse-prova.js, 23/12/2026): a DEISS conta as emitidas e as tomadas pela
// competência, a EFD-Reinf e as retenções federais somam o que foi retido pelo mês da emissão, a NFS-E de um cliente diz a última
// nota que ele emitiu, sem dizer que a do mês já saiu; sem a leitura do Ambiente Nacional em ordem, nada; os textos, os caminhos,
// o resumo do grupo; e a leitura do banco, em blocos, que volta vazia em qualquer erro. Tudo com números inventados.
// Rodar com: node tests/nfse-prova.test.mjs
import {
  tipoDaTarefa, tarefasDaNfse, provaDaTarefa, textoDoChip, textoDaProva, notaDaProva, tituloDaProva, linksDaProva, resumoDoGrupo,
  carregarProvasNfse, BLOCO, MESES_DA_ULTIMA
} from '../assets/js/nfse-prova.js';

let falhas = 0;
const chk = (nome, cond, extra) => { if (!cond) falhas++; console.log((cond ? '  ✓ ' : '  ✗ ') + nome + (!cond && extra !== undefined ? ' → ' + extra : '')); };
const igual = (nome, obtido, esperado) => chk(nome, JSON.stringify(obtido) === JSON.stringify(esperado), JSON.stringify(obtido) + ' (esperado ' + JSON.stringify(esperado) + ')');

const T = (id, titulo, extra = {}) => ({ id, titulo, obrigacao_id: 'o1', cliente_id: 'c1', competencia_fiscal: '11/2026', status: 'pendente', ...extra });
let seq = 0;
const N = (tipo, emissao, competencia, extra = {}) => ({ id: 'n' + (++seq), cliente_id: 'c1', tipo, status: 'autorizada', data_emissao: emissao, data_competencia: competencia,
  valor_total: 100, iss_retido: null, iss_retido_por: 1, ret_inss: null, ret_irrf: null, ret_pcc: null, ...extra });
const LIDA = { cliente_id: 'c1', situacao: 'ok', lido_em: '2026-12-22T10:20:00Z' };

console.log('O tipo da tarefa, pelo nome da obrigação:');
igual('a DEISS de qualquer cidade', ['DEISS - TRES COROAS', 'DEISS - SÃO FRANCISCO DE PAULA', 'deiss - parobé'].map(t => tipoDaTarefa(T('t', t))), ['deiss', 'deiss', 'deiss']);
igual('a EFD-Reinf e as retenções federais', ['EFD REINF - MENSAL', 'EFD-Reinf', 'RETENÇÕES FEDERAIS'].map(t => tipoDaTarefa(T('t', t))), ['retencao', 'retencao', 'retencao']);
igual('a NFS-e que o escritório emite por um cliente', ['NFS-E FULANO (TESTE)', 'NFSE BELTRANO (teste)'].map(t => tipoDaTarefa(T('t', t))), ['emissao', 'emissao']);
igual('as outras, não', ['ENVIAR NFS-E E BOLETO PARA UM CLIENTE', 'DOWNLOAD DAS NOTAS DE SERVIÇO', 'PGDAS', 'SEDIF/DESTDA - SIMPLES NACIONAL', '', null].map(t => tipoDaTarefa(T('t', t))), [null, null, null, null, null, null]);
chk('a avulsa, sem a obrigação, não', tipoDaTarefa(T('t', 'DEISS - TRES COROAS', { obrigacao_id: null })) === null && tipoDaTarefa(null) === null);

console.log('As tarefas que pedem as notas:');
igual('com a empresa e a competência, uma vez cada; a da emissão, só a aberta', tarefasDaNfse([T('a', 'DEISS - TAQUARA'), T('a', 'DEISS - TAQUARA'), T('b', 'DEISS - TAQUARA', { cliente_id: null }),
  T('c', 'EFD REINF - MENSAL', { competencia_fiscal: '13/2026' }), T('d', 'DEISS - TAQUARA', { status: 'concluida' }), T('e', 'NFS-E FULANO', { status: 'concluida' }), T('f', 'NFS-E FULANO'), null]).map(t => t.id), ['a', 'd', 'f']);
igual('sem nada, nada', [tarefasDaNfse(null), tarefasDaNfse([])], [[], []]);

console.log('A DEISS:');
const deiss = T('d1', 'DEISS - TRES COROAS');
const notas = [
  N('saida', '2026-11-10', '2026-11-10', { valor_total: '1500.50' }), N('saida', '2026-12-02', '2026-11-30', { valor_total: 200, iss_retido: 6, iss_retido_por: 2 }),
  N('saida', '2026-11-03', '2026-10-31', { valor_total: 999 }),                              // de outubro
  N('saida', '2026-11-12', '2026-11-12', { valor_total: 700, status: 'cancelada' }),         // cancelada
  N('entrada', '2026-11-05', '2026-11-05', { valor_total: 80 }), N('entrada', '2026-11-20', '2026-11-20', { valor_total: 300, iss_retido: '9.25', iss_retido_por: 2 }),
  N('entrada', '2026-11-21', '2026-11-21', { valor_total: 50, iss_retido: 3, iss_retido_por: 1 }),   // destacado, não retido
  N('entrada', '2026-11-25', null, { valor_total: 20 })                                      // importada sem a competência: vale a emissão
];
const pd = provaDaTarefa(deiss, notas, LIDA);
igual('conta pela competência, sem a cancelada, e a sem competência pela emissão', [pd.emitidas, pd.valorEmitidas, pd.tomadas, pd.valorTomadas], [2, 1700.5, 4, 450]);
igual('o ISS retido nas tomadas é só o que ela reteve; o das emitidas, o que o cliente reteve', [pd.issRetido, pd.notasRetidas, pd.issSofrido], [9.25, 1, 6]);
igual('a etiqueta', textoDoChip(pd), 'NFS-e: 2 emitidas · 4 tomadas · ISS retido R$ 9,25');
igual('a linha', textoDaProva(pd), 'Notas de serviço de novembro de 2026: 2 emitidas (R$ 1.700,50) e 4 tomadas (R$ 450,00), pela leitura do Ambiente Nacional de 22/12/2026. A empresa reteve R$ 9,25 de ISS em 1 nota tomada: quem recolhe é ela. Das que ela emitiu, R$ 6,00 de ISS foi retido pelo cliente.');
chk('o título leva a linha e a nota', tituloDaProva(pd) === textoDaProva(pd) + ' ' + notaDaProva(pd) && /não mandou pro Ambiente Nacional/.test(notaDaProva(pd)));
igual('os caminhos, no mês e na empresa', linksDaProva(pd, 'c 1').map(l => l.href), ['fiscal-nfse-prestadas.html?competencia=2026-11&empresa=c%201', 'fiscal-nfse-tomadas.html?competencia=2026-11&empresa=c%201']);
const so = provaDaTarefa(deiss, [N('entrada', '2026-11-05', '2026-11-05')], LIDA);
igual('só com uma tomada', [textoDoChip(so), linksDaProva(so, 'c1').length], ['NFS-e: 1 tomada', 1]);
chk('a linha diz que não emitiu nenhuma', textoDaProva(so).startsWith('Notas de serviço de novembro de 2026: nenhuma emitida e 1 tomada (R$ 100,00), pela leitura'), textoDaProva(so));
const nada = provaDaTarefa(deiss, [], LIDA);
igual('sem nenhuma', [textoDoChip(nada), textoDaProva(nada), linksDaProva(nada, 'c1')], ['NFS-e: nenhuma no mês', 'Nenhuma nota de serviço emitida ou tomada em novembro de 2026, pela leitura do Ambiente Nacional de 22/12/2026.', []]);

console.log('Sem a leitura do Ambiente Nacional em ordem, nada:');
igual('sem a linha, sem a procuração, com erro ou nunca lida', [null, { situacao: 'sem_procuracao', lido_em: '2026-12-22T10:20:00Z' }, { situacao: 'erro', lido_em: '2026-12-20T10:20:00Z' }, { situacao: 'ok', lido_em: null }]
  .map(l => provaDaTarefa(deiss, notas, l)), [null, null, null, null]);
igual('com um documento que o sistema não soube ler: nada no mês que ele pode ser, e a etiqueta de sempre no seguinte', ['não lidos: 1 até 2026-11-30 (chave da NFS-e inválida)', 'não lidos: 1', 'não lidos: 1 até 2026-10-31 (x)']
  .map(erro => !!provaDaTarefa(deiss, notas, { ...LIDA, erro })), [false, false, true]);
// em dezembro de 2026, a leitura só diz tudo se foi feita depois que as notas do site do portal com a chave nova começaram a chegar
const dez = ['DEISS - TRES COROAS', 'NFS-E FULANO', 'EFD REINF - MENSAL'].map((n, i) => T('dz' + i, n, { competencia_fiscal: '12/2026' }));
igual('a de dezembro, só depois da primeira nota com a chave nova (a de emitir a nota também); a de novembro, como sempre', [null, '2026-12-23T10:00:00Z', LIDA.lido_em].map(chegou => [...dez, deiss]
  .map(t => !!provaDaTarefa(t, [N('saida', '2026-12-02', '2026-12-02')], LIDA, { chegou }))), [[false, false, false, true], [false, false, false, true], [true, true, true, true]]);

console.log('A EFD-Reinf e as retenções:');
const reinf = T('r1', 'EFD REINF - MENSAL');
const ret = [
  N('entrada', '2026-11-08', '2026-10-31', { ret_inss: 11, ret_irrf: null }),                 // emitida em novembro, de outubro: é de novembro
  N('entrada', '2026-11-30', '2026-11-30', { ret_irrf: '15.50', ret_pcc: 48.05 }), N('entrada', '2026-12-01', '2026-11-30', { ret_inss: 500 }),   // emitida em dezembro: é de dezembro
  N('saida', '2026-11-30', '2026-11-30', { ret_inss: 220 }), N('entrada', '2026-11-11', '2026-11-11', { ret_inss: 70, status: 'cancelada' })
];
const pg = provaDaTarefa(reinf, ret, LIDA, { regime: 'Lucro Presumido' }), ps = provaDaTarefa(reinf, ret, LIDA, { regime: 'Simples Nacional' });
igual('pelo mês da emissão; no Presumido, com o PIS, a Cofins e a CSLL', [pg.inss, pg.ir, pg.pcc, pg.comRetencao, pg.sofrida], [11, 15.5, 48.05, 2, 220]);
igual('no Simples, sem eles', [ps.inss, ps.ir, ps.pcc, ps.comRetencao], [11, 15.5, 0, 2]);
igual('a etiqueta', textoDoChip(pg), 'Retido nas notas: INSS R$ 11,00 · IR R$ 15,50 · PIS, Cofins e CSLL R$ 48,05 · INSS retido dela: R$ 220,00');
igual('a linha', textoDaProva(pg), 'A empresa reteve R$ 11,00 de INSS, R$ 15,50 de IR e R$ 48,05 de PIS, Cofins e CSLL em 2 notas tomadas, emitidas em novembro de 2026, pela leitura do Ambiente Nacional de 22/12/2026. Nas que ela emitiu, os clientes retiveram R$ 220,00 de INSS.');
const semRet = [provaDaTarefa(reinf, [N('entrada', '2026-11-08', '2026-11-08')], LIDA, { regime: 'Simples Nacional' }), provaDaTarefa(reinf, [], LIDA, { regime: 'Lucro Real' })];
igual('sem retenção', semRet.map(textoDoChip), ['Sem retenção nas notas', 'Sem retenção nas notas']);
igual('a linha diz de quais, pelo regime', semRet.map(p => textoDaProva(p).split(', pela leitura')[0]), ['Nenhuma nota tomada, emitida em novembro de 2026, tem INSS ou IR retido', 'Nenhuma nota tomada, emitida em novembro de 2026, tem INSS, IR ou PIS, Cofins e CSLL retidos']);
chk('a nota lembra o que não vem das notas', /aluguel, lucros e outros pagamentos/.test(notaDaProva(pg)));
igual('o caminho das tomadas', linksDaProva(pg, 'c1').map(l => l.href), ['fiscal-nfse-tomadas.html?competencia=2026-11&empresa=c1']);
igual('só a do cliente que reteve dela', textoDoChip(provaDaTarefa(reinf, [N('saida', '2026-11-30', '2026-11-30', { ret_inss: 220 })], LIDA)), 'INSS retido dela: R$ 220,00');

console.log('A NFS-e que o escritório emite:');
const CHEGOU = { chegou: '2026-12-22T10:20:00Z' };   // as notas do site do portal com a chave nova chegaram na mesma leitura
const emissao = T('e1', 'NFS-E FULANO (TESTE)', { competencia_fiscal: '12/2026' });
const pe = provaDaTarefa(emissao, [N('saida', '2026-10-16', '2026-09-30'), N('saida', '2026-11-16', '2026-10-30', { valor_total: 1234.5 }), N('entrada', '2026-12-10', '2026-12-10'), N('saida', '2026-12-15', '2026-12-15', { status: 'cancelada' })], LIDA, CHEGOU);
igual('a última emitida, com a competência dela, sem a cancelada e sem a tomada', [textoDoChip(pe), pe.ultima], ['Última nota: 16/11 (comp. 10/2026)', '2026-11-16']);
igual('a linha', textoDaProva(pe), 'A última NFS-e que a empresa emitiu saiu em 16/11/2026, com a competência de outubro de 2026 (R$ 1.234,50), pela leitura do Ambiente Nacional de 22/12/2026.');
igual('o caminho é o do mês da nota', linksDaProva(pe, 'c1').map(l => l.href), ['fiscal-nfse-prestadas.html?competencia=2026-10&empresa=c1']);
const varias = provaDaTarefa(emissao, [N('saida', '2026-12-02', '2026-11-30'), N('saida', '2026-12-02', '2026-12-02'), N('saida', '2026-11-03', '2026-10-30')], LIDA, CHEGOU);
igual('as várias do mesmo dia', [textoDoChip(varias), textoDaProva(varias)], ['Última nota: 02/12 (comp. 11/2026 e 12/2026)',
  'As últimas 2 NFS-e que a empresa emitiu saíram em 02/12/2026, com a competência de novembro de 2026 e dezembro de 2026 (R$ 200,00), pela leitura do Ambiente Nacional de 22/12/2026.']);
const semNota = provaDaTarefa(emissao, [], LIDA, CHEGOU);
igual('sem nenhuma nos meses lidos', [textoDoChip(semNota), textoDaProva(semNota), linksDaProva(semNota, 'c1')], ['Nenhuma nota desde 09/2026', 'Nenhuma NFS-e emitida pela empresa desde setembro de 2026, pela leitura do Ambiente Nacional de 22/12/2026.', []]);
chk('nunca diz que a do mês já saiu (o mês da tarefa e o da nota não andam iguais em todo cliente)', [pe, varias, semNota].every(p => !/já|✓|emitida em/i.test(textoDoChip(p))));

console.log('O grupo:');
igual('a DEISS: quantas sem nenhuma e quantas com o ISS retido', resumoDoGrupo([pd, nada, nada, so, undefined]), ['2 sem nenhuma nota no mês', '1 com ISS retido']);
igual('todas com notas: nada a dizer', resumoDoGrupo([so, so]), []);
igual('a Reinf: quantas com retenção', [resumoDoGrupo([pg, semRet[0]]), resumoDoGrupo(semRet)], [['1 com retenção nas notas'], ['nenhuma com retenção nas notas']]);
igual('sem nenhuma lida ou só a emissão, nada', [resumoDoGrupo([null, undefined]), resumoDoGrupo([pe]), resumoDoGrupo(null)], [[], [], []]);

// ---- a leitura do banco ----
function banco(tabelas, { erro = null } = {}) {
  const pedidos = [];
  const q = (tabela) => {
    const p = { tabela, eq: {}, in: null, or: null, gte: null };
    pedidos.push(p);
    const r = () => (erro === tabela ? { data: null, error: { message: 'permission denied' } } : { data: (tabelas[tabela] || []).filter(l => !p.in || p.in[1].includes(l[p.in[0]])), error: null });
    const x = { select: c => { p.cols = c; return x; }, eq: (c, v) => { p.eq[c] = v; return x; }, in: (c, v) => { p.in = [c, v]; return x; }, or: s => { p.or = s; return x; }, gte: (c, v) => { p.gte = [c, v]; return x; },
      like: (c, v) => { p.like = [c, v]; return x; }, limit: () => x, order: () => x, then: (ok, ko) => Promise.resolve(r()).then(ok, ko) };
    return x;
  };
  return { pedidos, from: q, todasLinhas: async f => await f() };
}
console.log('A leitura:');
{
  const muitas = Array.from({ length: BLOCO + 5 }, (_, i) => T('t' + i, 'DEISS - TRES COROAS', { cliente_id: 'k' + i }));
  const b = banco({ nf_documentos: [N('saida', '2026-11-10', '2026-11-10', { cliente_id: 'k0' })], nfse_empresas: muitas.map(t => ({ ...LIDA, cliente_id: t.cliente_id })) });
  const m = await carregarProvasNfse(b, muitas);
  igual('em blocos: as notas e as leituras, sem o regime de quem não tem retenção', b.pedidos.map(p => p.tabela + ':' + p.in[1].length), ['nf_documentos:40', 'nf_documentos:5', 'nfse_empresas:40', 'nfse_empresas:5']);
  igual('cada tarefa com a dela', [m.size, textoDoChip(m.get('t0')), textoDoChip(m.get('t44'))], [45, 'NFS-e: 1 emitida', 'NFS-e: nenhuma no mês']);
  igual('as da competência e as emitidas no período', b.pedidos[0].or, 'and(data_competencia.gte.2026-11-01,data_competencia.lte.2026-11-30),and(data_emissao.gte.2026-11-01,data_emissao.lte.2026-11-30)');
}
{
  const b = banco({ nf_documentos: [N('saida', '2026-10-30', '2026-10-30'), N('entrada', '2026-11-30', '2026-11-30', { ret_pcc: 48.05 }),
    N('entrada', '2026-12-10', '2026-12-10', { cliente_id: 'outra', serie: '70000', criado_em: '2026-12-22T10:20:00Z' })], nfse_empresas: [LIDA], clientes: [{ id: 'c1', regime_tributario: 'Simples Nacional' }] });
  const m = await carregarProvasNfse(b, [T('r', 'EFD REINF - MENSAL'), T('e', 'NFS-E FULANO', { competencia_fiscal: '12/2026' }), T('x', 'PGDAS')]);
  igual('o regime lido vale na conta', textoDoChip(m.get('r')), 'Sem retenção nas notas');
  igual('a última emitida, dos meses de antes', [textoDoChip(m.get('e')), b.pedidos.find(p => p.gte).gte, MESES_DA_ULTIMA], ['Última nota: 30/10 (comp. 10/2026)', ['data_emissao', '2026-09-01'], 3]);
  igual('a que não pede as notas fica de fora', m.has('x'), false);
  igual('em dezembro, pergunta uma vez se as do site do portal já chegaram', b.pedidos.filter(p => p.like).length, 1);
}
{
  // nenhuma chegou ainda: a de dezembro fica sem a etiqueta, e a de novembro, com a dela
  const b = banco({ nf_documentos: [N('saida', '2026-11-16', '2026-11-16')], nfse_empresas: [LIDA], clientes: [] });
  const m = await carregarProvasNfse(b, [T('n', 'DEISS - TRES COROAS'), T('e', 'NFS-E FULANO', { competencia_fiscal: '12/2026' })]);
  igual('sem nenhuma do site do portal, a de emitir a nota de dezembro não diz qual foi a última', [m.has('e'), textoDoChip(m.get('n'))], [false, 'NFS-e: 1 emitida']);
  const so = banco({ nf_documentos: [N('saida', '2026-11-16', '2026-11-16')], nfse_empresas: [LIDA] });
  await carregarProvasNfse(so, [T('n', 'DEISS - TRES COROAS')]);
  igual('só com novembro, a pergunta nem é feita', so.pedidos.filter(p => p.like).length, 0);
}
{
  const b = banco({});
  igual('sem tarefa que peça, nenhuma leitura', [(await carregarProvasNfse(b, [T('x', 'PGDAS')])).size, b.pedidos.length], [0, 0]);
  for (const tabela of ['nf_documentos', 'nfse_empresas', 'clientes']) {
    const bE = banco({ nf_documentos: ret, nfse_empresas: [LIDA], clientes: [] }, { erro: tabela });
    igual('a leitura de ' + tabela + ' que falha: nenhuma etiqueta', (await carregarProvasNfse(bE, [reinf])).size, 0);
  }
  igual('o cliente do banco que quebra: nenhuma etiqueta', (await carregarProvasNfse({ from() { throw new Error('x'); } }, [reinf])).size, 0);
}

console.log(falhas ? `\n${falhas} falha(s).` : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
