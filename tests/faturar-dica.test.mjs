// A dica do "Faturar" (22/12/2026, assets/js/faturar-dica.js): cobrar quanto e pra quando, sem cobrança à parte, ou a primeira
// vez, pelo que a empresa já teve na fila e no Conta Azul. Empresas, preços e datas inventados.
//   node tests/faturar-dica.test.mjs
import * as m from '../assets/js/faturar-dica.js';

let falhas = 0, n = 0;
const ok = (c, msg, extra = '') => { n++; if (!c) { falhas++; console.log('  ✗ ' + msg, extra); } };
const igual = (a, b, msg) => ok(JSON.stringify(a) === JSON.stringify(b), msg, JSON.stringify(a) + ' ≠ ' + JSON.stringify(b));

// ---- o serviço, pelo título da tarefa ----
igual(m.servicoDoTitulo('Faturar: 3 EMISSÕES DE NOTAS FISCAIS — PADARIA ALFA (TESTE) LTDA', 'Padaria Alfa (teste) Ltda'), '3 EMISSÕES DE NOTAS FISCAIS', 'o serviço sem o "Faturar:" e sem a empresa');
igual(m.servicoDoTitulo('Faturar: ajuste — segunda via', 'BETA'), 'ajuste — segunda via', 'o travessão do próprio serviço fica');
igual(m.servicoDoTitulo('faturar : 1 nota'), '1 nota', 'sem a empresa');
igual(m.tipoDoServico('3 EMISSÕES DE NOTAS FISCAIS'), { tipo: 'nota', n: 3 }, 'as notas');
igual(m.tipoDoServico('RECÁLCULO GUIAS: 1 INSS E 2 SIMPLES'), { tipo: 'recalculo', n: 3 }, 'o recálculo');
igual(m.tipoDoServico('GNRE'), { tipo: 'recalculo', n: 1 }, 'a GNRE vai com o recálculo');
igual(m.tipoDoServico('2ª via do alvará').tipo, m.tipoDoServico('1ª VIA DO ALVARÁ').tipo, 'o outro serviço se compara sem os números e sem acento');

// ---- o histórico ----
const item = (descricao, dia, extra = {}) => ({ id: 'f' + (++seq), descricao, status: 'lancado', executado_em: dia, criado_em: dia + 'T13:00:00Z', atualizado_em: dia + 'T14:00:00Z', ...extra });
let seq = 0;
const venda = (dia, total) => ({ pessoa: 'p', base: 'X', dia, total });
const NOTAS = k => k + (k === 1 ? ' EMISSÃO DE NOTA FISCAL' : ' EMISSÕES DE NOTAS FISCAIS');
{
  const h = m.historicoDaFila([item(NOTAS(2), '2026-12-01'), item('RECÁLCULO DAS', '2026-12-01'), item(NOTAS(1), '2026-12-10'), item(NOTAS(4), '2026-12-15', { status: 'a_faturar' }), item(NOTAS(9), '2026-12-16', { status: 'descartado' })],
    [venda('2026-12-01', 70), venda('2026-12-01', 10), venda('2026-12-20', 30)]);
  igual(h, [{ dia: '2026-12-10', total: 0, tipos: { nota: 1 } }, { dia: '2026-12-01', total: 80, tipos: { nota: 2, recalculo: 1 } }], 'um dia por linha, o mais novo primeiro, com a venda do dia somada; o que está na fila e o descartado ficam de fora');
  igual(m.historicoDaFila([item(NOTAS(2), '2026-12-01')], null), [], 'sem saber das vendas, nenhum histórico');
  // a tela conclui às 22h em Brasília: o dia é o daqui, não o de Londres
  igual(m.historicoDaFila([item(NOTAS(1), '2026-12-02', { atualizado_em: '2026-12-03T01:00:00Z' })], [])[0].dia, '2026-12-02', 'o dia é o de Brasília');
}
const H = (...dias) => dias.map(([dia, total, tipos]) => ({ dia, total, tipos })).sort((a, b) => b.dia.localeCompare(a.dia));

// ---- o preço ----
igual(m.precoDaEmpresa(H(['2026-12-01', 70, { nota: 2 }], ['2026-12-05', 35, { nota: 1 }], ['2026-12-08', 100, { nota: 1, recalculo: 1 }]), 'nota'), 35, 'o preço dela, só dos dias com um tipo só');
igual(m.precoDaEmpresa(H(['2026-11-01', 35, { nota: 1 }], ['2026-11-02', 35, { nota: 1 }], ['2026-12-01', 45, { nota: 1 }], ['2026-12-02', 45, { nota: 1 }], ['2026-12-03', 300, { nota: 1 }]), 'nota'), 45, 'vale o das últimas três vezes: o preço que mudou e a venda fora do comum');
igual(m.precoDaEmpresa(H(['2026-12-01', 0, { nota: 2 }]), 'nota'), null, 'sem venda, nenhum');
{
  const linhas = [
    { grupo: 'carteira', historico: H(['2026-12-01', 70, { nota: 2 }], ['2026-12-02', 35, { nota: 1 }], ['2026-12-03', 8, { recalculo: 1 }]) },
    { grupo: 'carteira', historico: H(['2026-12-04', 50, { nota: 1 }]) },
    { grupo: 'fora', historico: H(['2026-12-04', 100, { nota: 2 }]) },
  ];
  igual(m.precosDasOutras(linhas), { carteira: { nota: 35, recalculo: 8 }, fora: { nota: 50, recalculo: null } }, 'o preço das da carteira e o das de fora');
  // o preço novo aparece quando passa a ser o mais comum das últimas 15 vendas
  const muda = [...Array(20)].map((_, i) => ['2026-11-' + String(i + 1).padStart(2, '0'), 35, { nota: 1 }]).concat([...Array(8)].map((_, i) => ['2027-01-' + String(i + 4).padStart(2, '0'), 42, { nota: 1 }]));
  igual(m.precosDasOutras([{ grupo: 'carteira', historico: H(...muda) }]).carteira.nota, 42, 'o reajuste de janeiro aparece logo');
  igual(m.precosDasOutras([]), { carteira: { nota: null, recalculo: null }, fora: { nota: null, recalculo: null } }, 'sem venda nenhuma, sem preço');
}

// ---- a dica ----
const PRECOS = { nota: 40, recalculo: 9 };
const dica = (d, historico, extra = {}) => m.dicaDoFaturar(d, { historico, precos: PRECOS, hoje: '2026-12-22', vencimento: '2027-01-11', ...extra });
{
  const d = dica(NOTAS(3), H(['2026-12-01', 70, { nota: 2 }], ['2026-12-10', 35, { nota: 1 }]));
  igual([d.cobra, d.n, d.preco, d.dela, d.total, d.vezes, d.comVenda, d.vencimento], [true, 3, 35, true, 105, 2, 2, '2027-01-11'], 'cobrar, pelo preço da empresa');
  igual(m.textoDoChip(d), 'cobrar R$ 105,00 · vence 11/01', 'o chip');
  igual(m.textoDaDica(d), 'Cobrar R$ 105,00: 3 notas a R$ 35,00, o preço que a empresa vem pagando, com vencimento em 11/01/2027, o do próximo boleto.', 'a linha');
  igual(m.notaDaDica(d), 'As últimas 2 vezes foram cobradas no Conta Azul.', 'a nota');
}
{
  const d = dica(NOTAS(1), H(['2026-12-01', 60, { nota: 1, recalculo: 1 }]), { vencimento: null });
  igual([d.cobra, d.preco, d.dela, m.textoDoChip(d)], [true, 40, false, 'cobrar R$ 40,00'], 'sem o preço dela (o dia tinha dois serviços), o das outras; sem boleto, sem o vencimento');
  igual(m.textoDaDica(d), 'Cobrar R$ 40,00, o preço que as outras pagam.', 'uma nota só: sem repetir a conta');
  igual(m.notaDaDica(d), 'A última vez foi cobrada no Conta Azul.', 'a nota de uma vez');
}
{
  const d = dica(NOTAS(2), H(['2026-12-01', 0, { nota: 2 }], ['2026-12-05', 0, { nota: 1 }], ['2026-12-09', 0, { nota: 3 }], ['2026-12-10', 0, { nota: 1 }], ['2026-12-12', 9, { recalculo: 1 }]));
  igual([d.cobra, d.semVendaSeguidas, d.vencimento, d.total], [false, 4, null, 80], 'sem cobrança: as notas saíram sem venda, e o recálculo cobrado não conta pras notas');
  igual([m.textoDoChip(d), m.textoDaDica(d)], ['sem cobrança à parte', 'Sem cobrança à parte: as últimas 4 vezes saíram sem venda no Conta Azul.'], 'os textos');
  igual(m.notaDaDica(d), 'Pelo preço das outras, seriam R$ 80,00. Se passar a cobrar, a próxima dica já acompanha.', 'quanto daria');
  igual(m.textoDaDica(dica(NOTAS(1), H(['2026-12-01', 0, { nota: 2 }]))), 'Sem cobrança à parte: a última vez saiu sem venda no Conta Azul.', 'uma vez só');
}
// metade das últimas três (ou das duas) decide
igual(dica(NOTAS(1), H(['2026-12-01', 0, { nota: 1 }], ['2026-12-02', 40, { nota: 1 }])).cobra, true, 'uma de duas: cobra');
igual(dica(NOTAS(1), H(['2026-12-01', 40, { nota: 1 }], ['2026-12-02', 40, { nota: 1 }], ['2026-12-03', 0, { nota: 1 }], ['2026-12-04', 0, { nota: 1 }], ['2026-12-05', 40, { nota: 1 }])).cobra, false, 'das últimas três, uma só: sem cobrança');
igual(m.notaDaDica(dica(NOTAS(1), H(['2026-12-01', 0, { nota: 1 }], ['2026-12-02', 40, { nota: 1 }], ['2026-12-03', 40, { nota: 1 }]))), 'Das últimas 3 vezes, 2 foram cobradas.', 'a nota quando não foram todas');
// o dia de hoje não conta: a venda lançada agora ainda pode não ter chegado ao espelho
igual(dica(NOTAS(1), H(['2026-12-22', 0, { nota: 1 }], ['2026-12-10', 40, { nota: 1 }])).cobra, true, 'a de hoje sem venda não muda a dica');
{
  const d = dica(NOTAS(2), []);
  igual([d.cobra, m.textoDoChip(d)], [null, 'primeira vez · R$ 80,00'], 'a primeira vez');
  igual(m.textoDaDica(d), 'Primeira vez na fila: 2 notas a R$ 40,00, o que as outras pagam, dá R$ 80,00.', 'a linha dela');
  igual(m.dicaDoFaturar(NOTAS(2), { historico: [], precos: {}, hoje: '2026-12-22' }), null, 'sem preço nenhum, nada a dizer');
}
{
  const S = 'DECLARAÇÃO DE FATURAMENTO';
  igual(dica(S, []), null, 'o serviço que não é nota nem recálculo, sem histórico: nada');
  const t = m.tipoDoServico(S).tipo, d = dica(S, H(['2026-12-01', 25, { [t]: 1 }]));
  igual([d.cobra, d.total, m.textoDoChip(d)], [true, 25, 'cobrar R$ 25,00 · vence 11/01'], 'com o mesmo serviço no histórico dela, o preço dele');
  igual(m.textoDaDica(d), 'Cobrar R$ 25,00, o preço que a empresa vem pagando, com vencimento em 11/01/2027, o do próximo boleto.', 'sem a conta por unidade');
  igual(m.notaDaDica(dica(S, H(['2026-12-01', 0, { [t]: 1 }]))), 'Se passar a cobrar, a próxima dica já acompanha.', 'sem cobrança e sem preço: nenhum valor inventado');
}

// ---- o grupo ----
{
  const c = dica(NOTAS(3), H(['2026-12-01', 40, { nota: 1 }])), s = dica(NOTAS(1), H(['2026-12-01', 0, { nota: 1 }])), p = dica(NOTAS(1), []);
  igual(m.resumoDoGrupo([c, c, s, p, undefined]), 'R$ 240,00 a lançar em 2', 'só as de cobrar entram na soma');
  igual(m.resumoDoGrupo([c]), 'R$ 120,00 a lançar', 'uma só');
  igual(m.resumoDoGrupo([s, p]), '', 'nenhuma: nada');
  igual([m.textoDoGrupo(3), m.obsDoLote()], ['3 sem cobrança à parte', 'Sem cobrança à parte, como as anteriores.'], 'o grupo das sem cobrança');
}

// ---- o próximo boleto ----
const B = (competencia, vencimento, status) => ({ competencia, vencimento, status });
igual(m.vencimentoDoProximo([B('2026-10', '2026-11-10', 'enviado'), B('2026-11', '2026-12-10', 'enviado')], 10), '2027-01-11', 'depois do último: o do mês seguinte, no dia útil (10/01/2027 é domingo)');
igual(m.vencimentoDoProximo([B('2026-11', '2026-12-10', 'enviado'), B('2026-12', '2027-01-15', 'a_emitir')], 10), '2027-01-15', 'o que ainda está a emitir vale como está');
igual(m.vencimentoDoProximo([B('2026-11', '2026-12-10', 'enviado'), B('2026-12', '2027-01-11', 'cancelado')], 10), '2027-01-11', 'o cancelado não conta');
igual([m.vencimentoDoProximo([], 10), m.vencimentoDoProximo([B('2026-11', '2026-12-10', 'enviado')], null)], [null, null], 'sem boleto ou sem o dia, nada');

// ---- a montagem do que foi lido ----
const cat = nome => [{ id: 'k', nome }];
const parcela = (id, pessoa, nome, total, dia, c, extra = {}) => ({ id, natureza: 'receita', fornecedor_cliente_id: pessoa, fornecedor_cliente_nome: nome, total, status: 'PENDING', data_criacao: dia + 'T09:00:00+00:00', data_vencimento: dia, categorias: cat(c), ...extra });
const clientes = [
  { id: 'c1', nome_principal: 'PADARIA ALFA (TESTE) LTDA', nome_fantasia: null, documento: '11111111000111' },
  { id: 'c2', nome_principal: 'MOVEIS BETA (TESTE) LTDA', nome_fantasia: null, documento: '22222222000122' },
  { id: 'c3', nome_principal: 'OFICINA GAMA (TESTE) LTDA', nome_fantasia: null, documento: '33333333000133' },
  { id: 'c4', nome_principal: 'FLORES DELTA (TESTE) LTDA', nome_fantasia: null, documento: '44444444000144' },
];
const cru = {
  fila: [{ ...item(NOTAS(2), '2026-12-01'), cliente_id: 'c1' }, { ...item(NOTAS(1), '2026-12-01'), cliente_id: 'c2' }, { ...item(NOTAS(1), '2026-12-02'), cliente_id: 'c3' }, { ...item(NOTAS(1), '2026-12-02'), cliente_id: 'c4' }],
  parcelas: [parcela('v1', 'p1', 'PADARIA ALFA (TESTE) LTDA', 80, '2026-12-01', 'SERVIÇOS EXTRAS'), parcela('v2', 'p4', 'FLORES DELTA (TESTE) LTDA', 55, '2026-12-02', 'SERVIÇOS EXTRAS')],
  recentes: [{ id: 'm2', natureza: 'receita', fornecedor_cliente_id: 'p2', fornecedor_cliente_nome: 'MOVEIS BETA (TESTE) LTDA' }],
  ligacoes: [], clientes, hoje: '2026-12-22',
  carteira: [{ cliente_id: 'c1', entrada: '2025-01-01', saida: null }, { cliente_id: 'c2', entrada: '2025-01-01', saida: '2026-12-31' }, { cliente_id: 'c3', entrada: '2025-01-01', saida: null }, { cliente_id: 'c4', entrada: '2025-01-01', saida: '2026-11-30' }],
};
{
  const h = m.montarHistorico(cru), e = id => h.empresas.get(id);
  igual([e('c1').historico[0].total, e('c1').grupo], [80, 'carteira'], 'a que teve venda');
  igual([e('c2').achada, e('c2').historico[0].total, e('c2').grupo], [true, 0, 'carteira'], 'a que nunca teve venda avulsa é achada pela mensalidade; a saída que ainda não chegou segue na carteira');
  igual([e('c3').achada, e('c3').historico], [false, []], 'a que não está no Conta Azul fica sem histórico: não se diz que não cobrou');
  igual([e('c4').grupo, h.precos], ['fora', { carteira: { nota: 40, recalculo: null }, fora: { nota: 55, recalculo: null } }], 'a que já saiu conta como de fora');
}

// ---- a leitura ----
function banco(tabelas, { erro = null } = {}) {
  const lidas = [];
  const q = t => {
    let linhas = (tabelas[t] || []).slice();
    const f = { select() { return f; }, eq(c, v) { linhas = linhas.filter(l => l[c] === undefined || l[c] === v); return f; }, neq(c, v) { linhas = linhas.filter(l => l[c] !== v); return f; }, not() { return f; },
      gte(c, v) { linhas = linhas.filter(l => l[c] === undefined || String(l[c]) >= v); return f; }, lte(c, v) { linhas = linhas.filter(l => l[c] === undefined || String(l[c]) <= v); return f; }, in(c, vs) { linhas = linhas.filter(l => vs.includes(l[c])); return f; }, order() { return f; },
      then(r, j) { lidas.push(t); return Promise.resolve(erro === t ? { data: null, error: { message: 'x' } } : { data: linhas, error: null }).then(r, j); } };
    return f;
  };
  return { lidas, from: q, todasLinhas: async fn => fn() };
}
const T = (id, titulo, cliente_id, extra = {}) => ({ id, titulo, origem: 'faturamento', status: 'pendente', cliente_id, clientes: { nome_principal: (clientes.find(c => c.id === cliente_id) || {}).nome_principal }, ...extra });
const tabelas = { faturaveis: cru.fila, ca_parcelas: cru.parcelas.concat(cru.recentes), ca_vendas_lancadas: [], carteira_info: cru.carteira, clientes,
  cobrancas_mensais: [{ id: 'b1', cliente_id: 'c1', competencia: '2026-11', vencimento: '2026-12-10', status: 'enviado' }], cobrancas_config: [{ id: 'g1', cliente_id: 'c1', dia_vencimento: 10, ativo: true }] };
{
  const sb = banco(tabelas), ts = [T('t1', 'Faturar: ' + NOTAS(3) + ' — PADARIA ALFA (TESTE) LTDA', 'c1'), T('t2', 'Faturar: ' + NOTAS(1) + ' — MOVEIS BETA (TESTE) LTDA', 'c2'), T('t3', 'Faturar: ' + NOTAS(1) + ' — OFICINA GAMA (TESTE) LTDA', 'c3'),
    T('t5', 'Faturar: ' + NOTAS(1), 'c1', { status: 'concluida' }), T('t6', 'Outra tarefa', 'c1', { origem: 'manual' }), T('t7', 'Faturar: ' + NOTAS(1), null)];
  const r = await m.carregarDicas(sb, ts.concat(ts[0]), { hoje: '2026-12-22' });
  igual([...r.keys()], ['t1', 't2'], 'só as abertas do "Faturar", com empresa e achadas no Conta Azul');
  igual([m.textoDoChip(r.get('t1')), m.textoDoChip(r.get('t2'))], ['cobrar R$ 120,00 · vence 11/01', 'sem cobrança à parte'], 'as dicas');
  const antes = sb.lidas.length;
  await m.carregarDicas(sb, ts, { hoje: '2026-12-22' });
  igual(sb.lidas.slice(antes).sort(), ['cobrancas_config', 'cobrancas_mensais'], 'de novo em seguida: o histórico já lido vale por 5 minutos');
  await m.carregarDicas(sb, ts, { hoje: '2026-12-22', agora: Date.now() + m.VALE_MS + 1 });
  ok(sb.lidas.filter(t => t === 'faturaveis').length === 2, 'depois disso, lê de novo');
}
{
  const sb = banco(tabelas);
  igual([(await m.carregarDicas(sb, [T('t6', 'Outra tarefa', 'c1', { origem: 'manual' })], { hoje: '2026-12-22' })).size, sb.lidas.length], [0, 0], 'sem "Faturar" aberto, nenhuma leitura');
  const quebrado = banco(tabelas, { erro: 'ca_parcelas' });
  igual((await m.carregarDicas(quebrado, [T('t1', 'Faturar: ' + NOTAS(3), 'c1')], { hoje: '2026-12-22' })).size, 0, 'a leitura que falha: a Agenda como era');
  quebrado.lidas.length = 0;
  await m.carregarDicas(quebrado, [T('t1', 'Faturar: ' + NOTAS(3), 'c1')], { hoje: '2026-12-22' });
  ok(quebrado.lidas.includes('faturaveis'), 'e a que falhou não fica guardada');
}

console.log(falhas ? `\n${falhas} falha(s) de ${n}.` : `Tudo certo (${n} conferências).`);
process.exit(falhas ? 1 : 0);
