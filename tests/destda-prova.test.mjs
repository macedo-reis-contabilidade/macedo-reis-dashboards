// A conferência da SEDIF/DeSTDA, na tarefa da Agenda (assets/js/destda-prova.js, 23/12/2026): quais tarefas pedem a conta, o que cada
// uma diz, o resumo do grupo e a leitura (a mesma da tela, destda-leitura.js), com um Supabase de mentira. Empresas e notas inventadas.
//   node tests/destda-prova.test.mjs
import { carregarProvasDestda, dispensada, ehDaDestda, ehDaGuia, esquecer, grupoDasDispensadas, linksDaProva, obsDasDispensadas, notaDaProva, provaDaLinha, resumoDoGrupo, tarefasDaDestda, temFalta, textoDaProva, textoDoChip, tituloDaProva, VALE_POR } from '../assets/js/destda-prova.js';
import { lerMes, linhasDaConferencia } from '../assets/js/destda-leitura.js';

let falhas = 0;
const chk = (nome, ok, extra = '') => { console.log((ok ? '  ✓ ' : '  ✗ ') + nome + (ok ? '' : ' → ' + (typeof extra === 'string' ? extra : JSON.stringify(extra)))); if (!ok) falhas++; };
const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const HOJE = '2026-12-23', OBR = 'SEDIF/DESTDA - SIMPLES NACIONAL';

console.log('Quais tarefas pedem a conta');
const T = (id, extra = {}) => ({ id, titulo: OBR, obrigacao_id: 'o1', cliente_id: 'c' + id, competencia_fiscal: '11/2026', status: 'pendente', ...extra });
chk('a da obrigação da SEDIF/DeSTDA; a avulsa com o nome e as outras, não', ehDaDestda(T(1)) && !ehDaDestda(T(1, { obrigacao_id: null })) && !ehDaDestda(T(1, { titulo: 'DEISS - TRES COROAS' })) && !ehDaDestda(null));
const GUIA = 'ICMS - ANTECIPAÇÃO/SUBSTITUIÇÃO TRIBUTÁRIA - SIMPLES NAC.';
chk('a da guia da antecipação do Simples também; o débito próprio do Presumido e a do parcelamento, não', ehDaDestda(T(1, { titulo: GUIA })) && ehDaGuia(T(1, { titulo: GUIA })) && !ehDaGuia(T(1))
  && !ehDaDestda(T(1, { titulo: 'ICMS DÉBITO PRÓPRIO - LUCRO PRESUMIDO' })) && !ehDaDestda(T(1, { titulo: 'EMISSÃO DA GUIA DE PARCELAMENTO - ICMS' })) && !ehDaDestda(T(1, { titulo: GUIA, obrigacao_id: null })));
chk('abertas, com a empresa e a competência de um mês que já acabou, uma vez cada',
  igual(tarefasDaDestda([T(1), T(1), T(2, { status: 'concluida' }), T(3, { cliente_id: null }), T(4, { competencia_fiscal: '12/2026' }), T(5, { competencia_fiscal: null }), T(6, { competencia_fiscal: '10/2026', status: 'em_andamento' })], HOJE).map(t => t.id), [1, 6]));
chk('sem o dia de hoje, nenhuma (não chuta o mês)', tarefasDaDestda([T(1)], '').length === 0);

console.log('O que cada uma diz');
const P = extra => ({ mes: '2026-11', visto: '2026-12-22T10:05:00Z', situacao: 'a_conferir', difal: 0, notasDifal: 0, st: 0, notasSt: 0, retido: 0, conferir: 0, deNovo: 0, faltam: 0, semCompra: false, marcada: false, ...extra });
const difal = P({ difal: 1234.56, notasDifal: 2 }), st = P({ st: 143.25, notasSt: 1 }), nada = P({ situacao: 'nada' }), semNotas = P({ situacao: 'sem_notas' });
chk('o DIFAL e o ICMS-ST com o valor', textoDoChip(difal) === 'DIFAL R$ 1.234,56' && textoDoChip(st) === 'ICMS-ST R$ 143,25' && textoDoChip(P({ difal: 10, notasDifal: 1, st: 20, notasSt: 1 })) === 'DIFAL R$ 10,00 · ICMS-ST R$ 20,00');
chk('nada a recolher', textoDoChip(nada) === 'Nada a recolher' && !temFalta(nada));
chk('o que falta pra conta fechar vai junto', textoDoChip(P({ difal: 10, notasDifal: 1, faltam: 1, deNovo: 1 })) === 'DIFAL R$ 10,00 · 2 notas a importar' && textoDoChip(P({ conferir: 1 })) === '1 item a conferir'
  && [P({ faltam: 1 }), P({ deNovo: 1 }), P({ conferir: 1 }), semNotas].every(temFalta));
chk('sem nenhuma nota do mês: diz que falta, nunca "nada a recolher"', textoDoChip(semNotas) === 'Sem as notas de entrada do mês' && textoDoChip(P({ situacao: 'sem_notas', faltam: 3 })) === '3 notas a importar');
chk('a linha do editor, com as notas', textoDaProva(P({ difal: 1234.56, notasDifal: 2, st: 143.25, notasSt: 1 })) === 'Na conferência de 11/2026, DIFAL de R$ 1.234,56 (2 notas de fora do RS a 4%) e ICMS-ST de R$ 143,25 (1 nota).');
chk('nada a recolher, com o porquê', textoDaProva(nada) === 'Na conferência de 11/2026, nada a recolher: nenhuma nota de fora do RS a 4% nem com ICMS-ST na entrada.'
  && textoDaProva(P({ situacao: 'nada', semCompra: true })) === 'Na conferência de 11/2026, nada a recolher: pela Domínio, a empresa não comprou mercadoria no mês.'
  && textoDaProva(P({ situacao: 'nada', marcada: true })) === 'Na conferência de 11/2026, nada a recolher: a empresa está marcada sem notas de entrada no mês.'
  && textoDaProva(P({ retido: 50, notasSt: 1 })) === 'Na conferência de 11/2026, nada a recolher: o ICMS-ST já veio retido na nota.');
chk('com nota faltando, a conta vem dita como incompleta', textoDaProva(P({ situacao: 'faltam', faltam: 1 })) === 'Na conferência de 11/2026, nada a recolher até aqui. Falta importar 1 nota de fora do RS: sem ela, a conta fica incompleta.'
  && textoDaProva(P({ conferir: 2 })) === 'Na conferência de 11/2026, nada a recolher até aqui. 2 itens ficaram fora da conta, a conferir.');
chk('sem as notas do mês', textoDaProva(semNotas) === 'Nenhuma nota de entrada de 11/2026 no sistema: sem elas, a conferência não diz nada da empresa.'
  && textoDaProva(P({ situacao: 'sem_notas', faltam: 2 })) === 'A Domínio tem 2 notas de fora do RS de 11/2026 que não estão no sistema: sem elas, a conferência não diz nada da empresa.');
const DE_ONDE = 'É a conta da Conferência SEDIF/DeSTDA, pelas notas de entrada que estão no sistema e pela lista da Domínio de 22/12/2026: confira nela antes de declarar.';
const ASN = ' Desde a de 11/2026, a apuração assistida do Simples (ASN), no e-CAC da Receita Estadual, transmitida até o dia 28, vale no lugar da DeSTDA do mês.';
chk('a nota diz de onde vem a conta e o dia da lista da Domínio; sem a lista, só as notas; e, desde 11/2026, a que vale no lugar da DeSTDA', notaDaProva(nada) === DE_ONDE + ASN
  && notaDaProva(P({ visto: null })) === DE_ONDE.replace(' e pela lista da Domínio de 22/12/2026', '') + ASN && notaDaProva(P({ mes: '2026-10' })) === DE_ONDE && tituloDaProva(nada) === textoDaProva(nada) + ' ' + DE_ONDE);
chk('na tarefa da guia, confira antes de emitir, e sem o recado da declaração', notaDaProva(P({ guia: true })) === DE_ONDE.replace('declarar.', 'emitir a guia.') && tituloDaProva(P({ guia: true })).endsWith('confira nela antes de emitir a guia.'));
chk('o caminho, no mês e na empresa', igual(linksDaProva(nada, 'a b'), [{ href: 'fiscal-destda.html?mes=2026-11&empresa=a%20b', texto: 'Abrir na conferência\u00a0→' }]));
chk('o grupo: quantas com DIFAL, com ICMS-ST, sem nada e, à parte, as que esperam uma nota ou um item',
  igual(resumoDoGrupo([difal, st, nada, nada, semNotas, P({ difal: 5, notasDifal: 1, faltam: 1 }), null]), [{ t: '2 com DIFAL' }, { t: '1 com ICMS-ST' }, { t: '2 sem nada a recolher' }, { t: '2 a importar ou conferir', falta: true }])
  && igual(resumoDoGrupo([]), []) && igual(resumoDoGrupo([undefined]), []));

console.log('A mercadoria importada de fornecedor do Simples (23/12/2026)');
{
  const so = P({ doSimples: 97.5, notasDoSimples: 2 }), junto = P({ difal: 100, notasDifal: 1, doSimples: 26, notasDoSimples: 1 });
  chk('o chip diz o valor, a conferir', textoDoChip(so) === 'DIFAL de R$ 97,50 a conferir' && textoDoChip(junto) === 'DIFAL R$ 100,00 · mais R$ 26,00 a conferir', [textoDoChip(so), textoDoChip(junto)]);
  chk('a linha do editor diz de onde vem', textoDaProva(so) === 'Na conferência de 11/2026, nada a recolher até aqui. DIFAL de R$ 97,50 a conferir: 2 notas de fornecedor do Simples com mercadoria importada, sem o ICMS destacado.'
    && textoDaProva(junto) === 'Na conferência de 11/2026, DIFAL de R$ 100,00 (1 nota de fora do RS a 4%). Mais R$ 26,00 de DIFAL a conferir: 1 nota de fornecedor do Simples com mercadoria importada, sem o ICMS destacado.', [textoDaProva(so), textoDaProva(junto)]);
  chk('espera alguém conferir: nunca "sem nada a recolher" nem dispensada', temFalta(so) && !dispensada(so) && igual(resumoDoGrupo([so, nada]), [{ t: '1 sem nada a recolher' }, { t: '1 a importar ou conferir', falta: true }]));
  chk('sem nenhuma, tudo como era', textoDoChip(P({ difal: 10, notasDifal: 1, doSimples: 0 })) === 'DIFAL R$ 10,00' && !temFalta(P({ difal: 10, notasDifal: 1, doSimples: 0 })));
}

console.log('A do mês que o RS dispensa');
{
  const disp = P({ situacao: 'nada', semOperacao: true }), BASE = 'IN DRP 45/1998, item 1.1.1, da IN RE 71/2023';
  chk('o chip diz que é dispensada, e por quê; na tarefa da guia, segue "nada a recolher"', textoDoChip(disp) === 'Dispensada: sem compra de fora' && dispensada(disp) && !temFalta(disp)
    && textoDoChip({ ...disp, guia: true }) === 'Nada a recolher' && !dispensada({ ...disp, guia: true }) && !dispensada(nada) && !dispensada(null));
  chk('a linha, com a base: pelas notas, pela Domínio e pela marca', textoDaProva(disp) === 'Nenhuma nota de entrada de fora do RS em 11/2026: no mês sem operação que a DeSTDA declara, o RS dispensa a declaração (' + BASE + ').'
    && textoDaProva({ ...disp, semCompra: true }).startsWith('Pela Domínio, a empresa não comprou mercadoria em 11/2026: no mês sem operação') && textoDaProva({ ...disp, marcada: true }).startsWith('A empresa está marcada sem notas de entrada em 11/2026: '));
  chk('a nota manda conferir antes de concluir, sem o recado da apuração assistida', notaDaProva(disp) === DE_ONDE.replace('declarar.', 'concluir.'));
  chk('o grupo conta as dispensadas à parte, no botão delas', igual(resumoDoGrupo([difal, nada, disp, disp]), [{ t: '1 com DIFAL' }, { t: '1 sem nada a recolher' }]) && grupoDasDispensadas(1) === '1 dispensada, sem compra de fora do RS' && grupoDasDispensadas(11) === '11 dispensadas, sem compra de fora do RS');
  chk('o que vai pro histórico: o mês e a base', obsDasDispensadas([nada, disp]) === 'Dispensada: sem compra de fora do RS em 11/2026 (' + BASE + ').' && obsDasDispensadas([]) === 'Dispensada: sem compra de fora do RS no mês (' + BASE + ').');
}

console.log('A leitura, a mesma da tela');
// um Supabase de mentira: os filtros que a leitura usa, sobre linhas em memória
function banco(tabelas, { erro = null } = {}) {
  const pedidos = [];
  const consulta = tabela => {
    const fs = [];
    let cols = '';
    const q = { select(c) { cols = c; return q; }, order: () => q,
      eq: (k, v) => (fs.push(l => l[k] === v), q), neq: (k, v) => (fs.push(l => l[k] != null && l[k] !== v), q), in: (k, vs) => (fs.push(l => vs.includes(l[k])), q),
      is: (k, v) => (fs.push(l => (l[k] ?? null) === v), q), not: (k, op, v) => (fs.push(l => (l[k] ?? null) !== v), q),
      gte: (k, v) => (fs.push(l => l[k] != null && l[k] >= v), q), lte: (k, v) => (fs.push(l => l[k] != null && l[k] <= v), q),
      then(ok, nok) { pedidos.push(tabela + ':' + cols.split(',').length); return Promise.resolve(erro === tabela ? { data: null, error: { message: 'x' } } : { data: (tabelas[tabela] || []).filter(l => fs.every(f => f(l))).map(l => ({ ...l })), error: null }).then(ok, nok); } };
    return q;
  };
  return { pedidos, from: consulta, todasLinhas: f => f() };
}
const DOC = { cA: '11111111000111', cB: '22222222000122', cC: '33333333000133', cD: '44444444000144', cE: '55555555000155' };
let n = 0;
const NOTA = (cli, uf, extra = {}) => ({ id: 'n' + (++n), cliente_id: cli, chave: 'K' + n, tipo: 'entrada', modelo: '55', status: 'autorizada', emit_uf: uf, emit_doc: '99999999000199', emit_nome: 'FORNECEDOR (teste)', dest_doc: DOC[cli],
  data_emissao: '2026-11-10', numero: String(n), data_entrada: '2026-11-12', entrada_origem: 'dominio', ...extra });
const notas = [NOTA('cA', 'SP'), NOTA('cA', 'RS'), NOTA('cB', 'RS'), NOTA('cE', 'SC')];
const tabelas = {
  clientes: Object.entries(DOC).map(([id, documento]) => ({ id, documento })), destda_regras_st: [], dominio_empresas: [{ codigo: 7, cliente_id: 'cC' }],
  dominio_mensal: [{ codigo: 7, competencia: '2026-11', notas_saida: 5, notas_entrada: 1, compras: 0, ativo_e_consumo: 0, outras_entradas: 0, devolucoes_de_venda: 0 }],
  nf_documentos: notas, destda_sem_notas: [],
  nf_itens: [{ documento_id: notas[0].id, n_item: 1, ncm: '39269090', descricao: 'PEÇA', cfop: '6102', valor_total: 1000, icms_base: 1000, icms_aliquota: 4, icms_valor: 40 },
    { documento_id: notas[3].id, n_item: 1, ncm: '39269090', descricao: 'PEÇA', cfop: '6102', valor_total: 500, icms_base: 500, icms_aliquota: 12, icms_valor: 60 }],
  nf_entradas_dominio: [{ cliente_id: 'cE', chave: '35261199999999000199550010000000771000000770', entrada: '2026-11-20', visto_em: '2026-12-22T10:05:00Z', saiu_em: null }]
};
const tarefas = ['cA', 'cB', 'cC', 'cD', 'cE'].map((c, i) => T(i + 1, { cliente_id: c }));
{
  esquecer();
  const s = banco(tabelas), m = await carregarProvasDestda(s, tarefas, { hoje: HOJE, agora: 1000 });
  const chips = Object.fromEntries([...m].map(([k, p]) => [k, textoDoChip(p)]));
  chk('cada empresa com a conta dela: o DIFAL de 13% da base a 4%, a só com nota do RS, a sem compra pela Domínio, a sem nota nenhuma e a que tem nota faltando',
    igual(chips, { 1: 'DIFAL R$ 130,00', 2: 'Nada a recolher', 3: 'Dispensada: sem compra de fora', 4: 'Sem as notas de entrada do mês', 5: '1 nota a importar' }), chips);
  const g = await carregarProvasDestda(s, [T(91, { cliente_id: 'cA', titulo: GUIA }), T(92, { cliente_id: 'cA' })], { hoje: HOJE, agora: 1001 });
  chk('a da guia e a da declaração, da mesma conta', textoDoChip(g.get('91')) === 'DIFAL R$ 130,00' && g.get('91').guia === true && !g.get('92').guia);
  chk('a da sem compra diz o porquê', textoDaProva(m.get('3')).includes('Pela Domínio, a empresa não comprou mercadoria'));
  const antes = s.pedidos.length;
  await carregarProvasDestda(s, tarefas.slice(0, 3), { hoje: HOJE, agora: 1000 + VALE_POR - 1 });
  chk('a conta do mês serve de novo por uns minutos, pras mesmas empresas ou menos', s.pedidos.length === antes);
  await carregarProvasDestda(s, tarefas, { hoje: HOJE, agora: 1000 + VALE_POR });
  chk('depois, lê de novo', s.pedidos.length > antes);
}
{
  const ids = Object.keys(DOC), empresas = tabelas.clientes, codigos = new Map([['cC', [7]]]);
  const tela = await lerMes(banco(tabelas), { comp: '2026-11', ids, codigos }), conta = await lerMes(banco(tabelas), { comp: '2026-11', ids, codigos, soConta: true });
  const resumo = r => linhasDaConferencia(empresas, r.mes, []).map(l => [l.e.id, l.situacao, l.conf.totais.diferencial.difal, l.faltam.length, l.semCompra, l.semOperacao]);
  chk('a leitura curta da etiqueta dá o mesmo que a da tela, empresa por empresa', igual(resumo(tela), resumo(conta)), [resumo(tela), resumo(conta)]);
  chk('a tela que troca de mês no meio para', await lerMes(banco(tabelas), { comp: '2026-11', ids, codigos, seguir: () => false }) === null);
  chk('as notas e os itens que não se leem vêm ditos', igual(await lerMes(banco(tabelas, { erro: 'nf_documentos' }), { comp: '2026-11', ids, codigos }), { erro: 'notas' })
    && igual(await lerMes(banco(tabelas, { erro: 'nf_itens' }), { comp: '2026-11', ids, codigos }), { erro: 'itens' }));
}
{
  // quem o RS dispensa: ligada à Domínio, com a lista lida depois do mês, sem nenhuma nota de fora e sem ICMS-ST nas saídas
  const ids = ['cB', 'cE', 'cF'], doc = { ...DOC, cF: '66666666000166' }, codigos = new Map([['cB', [21]], ['cE', [22]], ['cF', [23]]]);
  const mensal = c => ({ codigo: c, competencia: '2026-11', notas_saida: 9, notas_entrada: 3, compras: 100, ativo_e_consumo: 0, outras_entradas: 0, devolucoes_de_venda: 0, icms_st_saidas: 0 });
  const lista = [{ cliente_id: 'cA', chave: 'K1', entrada: '2026-11-12', visto_em: '2026-12-02T10:05:00Z', saiu_em: null }];
  const base = { ...tabelas, nf_documentos: [NOTA('cB', 'RS'), { ...NOTA('cE', 'SC'), id: 'n12' }, NOTA('cF', 'RS')], nf_itens: [{ documento_id: 'n12', n_item: 1, ncm: '39269090', descricao: 'PEÇA', cfop: '6102', valor_total: 500, icms_base: 500, icms_aliquota: 12, icms_valor: 60 }],
    dominio_mensal: [mensal(21), mensal(22), { ...mensal(23), icms_st_saidas: 12.5 }], nf_entradas_dominio: lista };
  const ver = async (t, cods = codigos) => linhasDaConferencia(ids.map(id => ({ id, documento: doc[id] })), (await lerMes(banco(t), { comp: '2026-11', ids: [...ids, 'cA'], codigos: cods, soConta: true })).mes, []).map(l => [l.situacao, l.semOperacao]);
  const so = { ...base, nf_documentos: base.nf_documentos.concat(notas[0]) };   // a da lista está na base
  chk('sem nota de fora: dispensada; com a de 12%, sem imposto a pagar, não; a que retém ICMS-ST nas saídas, não', igual(await ver(so), [['nada', true], ['nada', false], ['nada', false]]), await ver(so));
  chk('a lista da Domínio lida antes de o mês acabar, ou nenhuma lista: ninguém garante', igual((await ver({ ...so, nf_entradas_dominio: [{ ...lista[0], visto_em: '2026-11-30T10:05:00Z' }] })).map(x => x[1]), [false, false, false])
    && igual((await ver({ ...so, nf_entradas_dominio: [] })).map(x => x[1]), [false, false, false]));
  chk('a que não está ligada à Domínio, e sem os códigos lidos, não', igual((await ver(so, new Map([['cE', [22]]]))).map(x => x[1]), [false, false, false]) && igual((await ver(so, null)).map(x => x[1]), [false, false, false]));
}
for (const erro of ['nf_documentos', 'nf_itens', 'clientes', 'destda_regras_st']) {
  esquecer();
  chk('a leitura que falha (' + erro + ') deixa a Agenda sem a etiqueta, e a próxima tenta de novo', (await carregarProvasDestda(banco(tabelas, { erro }), tarefas, { hoje: HOJE, agora: 1 })).size === 0
    && (await carregarProvasDestda(banco(tabelas), tarefas, { hoje: HOJE, agora: 2 })).size === 5);
}
{
  esquecer();
  const s = banco(tabelas);
  chk('sem tarefa da SEDIF/DeSTDA, nenhuma leitura', (await carregarProvasDestda(s, [T(1, { titulo: 'PGDAS' })], { hoje: HOJE })).size === 0 && s.pedidos.length === 0);
}
chk('a prova sai da linha da conferência', igual(provaDaLinha({ situacao: 'a_conferir', semCompra: false, marca: null, faltam: [{}], conf: { semAliquota: [{}, {}], totais: { diferencial: { difal: 5, notas: 1 }, st: { recolher: 6, notas: 2, retido: 7, conferir: 1, semBase: 2 }, doSimples: { difal: 8, notas: 3 } } } }, { mes: '2026-11' }),
  { mes: '2026-11', visto: null, situacao: 'a_conferir', difal: 5, notasDifal: 1, st: 6, notasSt: 2, retido: 7, doSimples: 8, notasDoSimples: 3, conferir: 3, deNovo: 2, faltam: 1, semCompra: false, marcada: false, semOperacao: false }));

console.log(falhas ? falhas + ' FALHA(S)' : 'Tudo certo.');
process.exit(falhas ? 1 : 0);
