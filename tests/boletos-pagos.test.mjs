// Os boletos pagos, pelo Conta Azul (22/12/2026): o que a tela Boletos diz de cada um, os números do mês, quem está devendo e
// a grade aberta que acompanha o banco (assets/js/boletos-pagos.js). Os nomes e os valores são inventados.
import assert from 'node:assert/strict';
import { temPagamento, emAberto, vencido, pagouParte, diasDeAtraso, linhaDoPagamento, contasDoMes, restoDoMes, devedores, textoDosDevedores,
  paraGravar, oQueMudou, juntarLeitura, viraramPago, textoDosPagos, paresDaConferencia, FOLGA, COLUNAS_DO_PAGAMENTO, semAsColunas, devido, historicoDePagamento,
  textoDoHistorico, porEmpresa } from '../assets/js/boletos-pagos.js';

const HOJE = '2026-12-22';
const b = (o = {}) => ({ id: 'b1', cliente_id: 'c1', competencia: '2026-11', valor: 400, vencimento: '2026-12-10', canal: 'whatsapp', destino: null, observacao: null,
  contato_envio: null, responsavel: null, status: 'enviado', itens_extras: [], ca_situacao: null, ca_total: null, ca_falta: null, ca_vencimento: null, ca_pago_em: null, ca_status: null, ...o });
const aberto = (falta = 400, o = {}) => b({ ca_situacao: 'aberto', ca_total: 400, ca_falta: falta, ca_vencimento: '2026-12-10', ...o });
const pago = (em = '2026-12-10', o = {}) => b({ status: 'pago', ca_status: 'pago', ca_situacao: 'pago', ca_total: 400, ca_pago_em: em, ...o });
const linha = r => linhaDoPagamento(r, HOJE);

// ---------- sem as colunas do banco, nada muda ----------
const { ca_situacao, ...antigo } = b();
assert.equal(temPagamento([antigo]), false);
assert.equal(temPagamento([]), false);
assert.equal(temPagamento([antigo, b()]), true);
assert.equal(linha(antigo), null);

// ---------- a linha embaixo do status ----------
assert.deepEqual(linha(pago()), { tom: 'pago', texto: 'pago em 10/12', titulo: 'Pago no Conta Azul em 10/12/2026.' });
assert.equal(linha(pago('2026-12-11')).titulo, 'Pago no Conta Azul em 11/12/2026, 1 dia depois do vencimento.');
assert.equal(linha(pago('2026-12-15')).titulo, 'Pago no Conta Azul em 15/12/2026, 5 dias depois do vencimento.');
assert.equal(linha(pago('2026-12-08')).titulo, 'Pago no Conta Azul em 08/12/2026.', 'antes do vencimento: sem conta de dias');
assert.equal(linha(pago('2025-12-10')).texto, 'pago em 10/12/2025', 'de outro ano, com o ano');
assert.equal(linha(pago(null)).texto, 'pago no Conta Azul');
assert.deepEqual(linha(aberto()), { tom: 'vencido', texto: 'vencido há 12 dias', titulo: 'No Conta Azul, faltam R$ 400,00.' });
assert.equal(linha(aberto(400, { vencimento: '2026-12-21' })).texto, 'vencido há 1 dia');
assert.equal(linha(aberto(400, { vencimento: HOJE })), null, 'vence hoje: nada a dizer, a data está na linha');
assert.equal(linha(aberto(400, { vencimento: '2026-12-28' })), null, 'a vencer: nada a dizer');
assert.equal(linha(aberto(150)).texto, 'vencido há 12 dias, faltam R$ 150,00', 'pagou parte');
assert.equal(linha(aberto(150)).titulo, 'No Conta Azul, faltam R$ 150,00 de R$ 400,00.');
assert.deepEqual(linha(aberto(150, { vencimento: '2026-12-28' })), { tom: 'aberto', texto: 'faltam R$ 150,00', titulo: 'No Conta Azul, faltam R$ 150,00 de R$ 400,00.' });
assert.equal(linha(aberto(400, { ca_vencimento: '2026-12-30' })).titulo, 'No Conta Azul, faltam R$ 400,00 (lá, com a data em 30/12/2026).', 'a data empurrada lá não tira o atraso');
assert.deepEqual(linha(b({ status: 'a_emitir', ca_situacao: 'pago', ca_pago_em: '2026-12-09' })), { tom: 'atencao', texto: 'já pago no Conta Azul',
  titulo: 'O que vencia no mês deste boleto está pago no Conta Azul em 09/12/2026: confira antes de emitir.' });
assert.equal(linha(aberto(400, { status: 'pago' })).texto, 'em aberto no Conta Azul', 'o pago posto à mão');
assert.match(linha(aberto(400, { status: 'pago' })).titulo, /Falta dar a baixa lá\?$/);
assert.equal(linha(b()).texto, 'fora do Conta Azul');
assert.equal(linha(b({ status: 'a_emitir' })), null, 'a emitir e sem nada lá: quem diz é a conferência');
assert.equal(linha(b({ status: 'pago' })), null, 'pago à mão, sem nada lá: nada');
assert.equal(linha(aberto(400, { status: 'cancelado' })), null, 'o cancelado não tem linha');

// ---------- o vencido vale pelo dia do boleto ----------
assert.equal(vencido(aberto(), HOJE), true);
assert.equal(vencido(aberto(400, { ca_vencimento: '2027-01-10' }), HOJE), true, 'empurrada pro mês que vem no Conta Azul');
assert.equal(vencido(aberto(400, { vencimento: HOJE }), HOJE), false, 'no dia, ainda não');
assert.equal(vencido(aberto(400, { status: 'cancelado' }), HOJE), false);
assert.equal(vencido(aberto(400, { status: 'pago' }), HOJE), false, 'o que alguém daqui deu como pago não é devedor');
assert.equal(vencido(aberto(400, { vencimento: null }), HOJE), false);
assert.equal(vencido(pago(), HOJE), false);
assert.equal(emAberto(aberto()), true);
assert.equal(pagouParte(aberto(399.99)), true);
assert.equal(pagouParte(aberto(400)), false);
assert.equal(diasDeAtraso(aberto(), HOJE), 12);
assert.equal(diasDeAtraso(aberto(400, { vencimento: '2026-12-28' }), HOJE), 0);

// ---------- os números do mês ----------
const mes = [pago('2026-12-10', { id: 'p1' }), pago('2026-12-12', { id: 'p2', valor: 600, itens_extras: [{ valor: 100 }, { valor: 50, ignorado: true }] }),
  aberto(400, { id: 'v1' }), aberto(150.1, { id: 'v2' }), aberto(400, { id: 'a1', vencimento: '2026-12-28' }), b({ id: 'f1' }), b({ id: 'e1', status: 'a_emitir' }),
  aberto(400, { id: 'm1', status: 'pago', valor: 90 }), b({ id: 'x1', status: 'cancelado', valor: 9999, ca_situacao: 'aberto', ca_falta: 9999 })];
const c = contasDoMes(mes, HOJE);
assert.deepEqual(c.por, { pago: 3, enviado: 4, a_emitir: 1, cancelado: 1 });
assert.equal(c.boletos, 9);
assert.equal(c.total, 400 + 700 + 400 * 5 + 90, 'o cancelado e o extra tirado não somam');
assert.deepEqual(c.pagos, { n: 3, valor: 1190 });
assert.deepEqual(c.vencidos, { n: 2, falta: 550.1 });
assert.deepEqual(c.aVencer, { n: 1, falta: 400 });
assert.equal(c.fora, 1);
assert.deepEqual(restoDoMes(c), ['1 a vencer, R$ 400,00', '1 fora do Conta Azul']);
assert.deepEqual(restoDoMes(contasDoMes([pago()], HOJE)), []);
assert.deepEqual(contasDoMes([], HOJE).pagos, { n: 0, valor: 0 });

// ---------- quem está devendo ----------
const nomes = { c1: 'PADARIA INVENTADA', c2: 'OFICINA DE MENTIRA', c3: 'CHAVEIRO DO TESTE' };
const dev = devedores([aberto(400, { id: 'd1' }), aberto(300, { id: 'd2', competencia: '2026-10', vencimento: '2026-11-10' }), aberto(900, { id: 'd3', cliente_id: 'c2' }),
  aberto(700, { id: 'd4', cliente_id: 'c3' }), aberto(50, { id: 'd5', cliente_id: 'c3', vencimento: '2026-12-30' }), pago('2026-12-10', { id: 'd6', cliente_id: 'c2' }),
  aberto(1, { id: 'd7', cliente_id: 'c9' })], id => nomes[id], HOJE);
assert.deepEqual(dev.map(e => [e.nome, e.falta, e.dias, e.meses.map(m => m.competencia)]), [['OFICINA DE MENTIRA', 900, 12, ['2026-11']],
  ['CHAVEIRO DO TESTE', 700, 12, ['2026-11']], ['PADARIA INVENTADA', 700, 42, ['2026-10', '2026-11']], ['(cliente removido)', 1, 12, ['2026-11']]], 'o maior primeiro; no empate, o nome');
assert.equal(dev[2].desde, '2026-11-10');
assert.equal(textoDosDevedores(dev), '5 boletos vencidos, de 4 empresas: R$ 2.301,00');
assert.equal(textoDosDevedores(dev.slice(0, 1)), '1 boleto vencido, de 1 empresa: R$ 900,00');
assert.deepEqual(devedores(null, () => '', HOJE), []);

// ---------- gravar só o que mudou ----------
const l = { ...b(), _lido: paraGravar(b()) };
assert.deepEqual(oQueMudou(l), {});
l.observacao = 'liga antes'; l.valor = '450.5';
assert.deepEqual(oQueMudou(l), { valor: 450.5, observacao: 'liga antes' }, 'sem o status, que o banco pode ter mudado');
l.observacao = ''; l.valor = 400;
assert.deepEqual(oQueMudou(l), {}, 'digitou e voltou ao que era (o vazio e o nulo são o mesmo)');
assert.equal(Object.keys(oQueMudou({ ...b() })).length, 8, 'sem a leitura, a linha inteira');
assert.ok(!('itens_extras' in paraGravar(b())) && !('ca_situacao' in paraGravar(b())), 'os extras e o Conta Azul não são da tela');

// ---------- a grade aberta acompanha o banco ----------
const tela = o => { const r = { ...b(), ...o, _dirty: false }; r._lido = paraGravar(r); return r; };
const t1 = tela({ id: 'g1' }), t2 = tela({ id: 'g2', cliente_id: 'c2' }), t3 = tela({ id: 'g3', cliente_id: 'c3' });
t2.observacao = 'digitando'; t2._dirty = true; t2._open = true;
const banco = [{ ...pago('2026-12-20', { id: 'g1' }) }, pago('2026-12-20', { id: 'g2', cliente_id: 'c2', observacao: 'de outra pessoa' }), b({ id: 'g4', cliente_id: 'c4' })];
const antes = [t1, t2, t3].map(r => ({ id: r.id, status: r.status })), j = juntarLeitura([t1, t2, t3], banco);
assert.equal(j.mudou, true);
assert.deepEqual(j.linhas.map(r => r.id), ['g1', 'g2', 'g4'], 'a tirada em outra tela sai, a nova entra');
assert.equal(j.linhas[0], t1, 'o mesmo objeto: os campos da grade seguem ligados a ele');
assert.equal(t1.status, 'pago');
assert.equal(t2.status, 'pago', 'o status que o banco pôs entra na linha que a pessoa edita');
assert.equal(t2.observacao, 'digitando', 'e o que ela digitou fica');
assert.equal(t2._open, true);
assert.deepEqual(oQueMudou(t2), { observacao: 'digitando' }, 'gravar depois não leva o status de volta');
assert.equal(juntarLeitura(j.linhas.map(r => (r._dirty = false, r)), [banco[0], { ...banco[1], observacao: 'digitando' }, banco[2]]).mudou, false, 'sem novidade, nada redesenha');
const novaDaTela = { cliente_id: 'c8', status: 'a_emitir', valor: 10 };
assert.ok(juntarLeitura([novaDaTela], []).linhas.includes(novaDaTela), 'a que está sendo gravada pela primeira vez fica');
const gravando = tela({ id: 'g7', _saving: true }); gravando._saving = true;
juntarLeitura([gravando], [pago('2026-12-20', { id: 'g7' })]);
assert.equal(gravando.status, 'enviado', 'com a gravação em curso, espera a próxima volta');

// ---------- o recado ----------
const pagos = viraramPago(antes, j.linhas);
assert.deepEqual(pagos.map(r => r.id), ['g1', 'g2']);
assert.equal(textoDosPagos(pagos, id => nomes[id]), 'PADARIA INVENTADA e OFICINA DE MENTIRA pagaram, pelo Conta Azul.');
assert.equal(textoDosPagos(pagos.slice(0, 1), id => nomes[id]), 'PADARIA INVENTADA pagou, pelo Conta Azul.');
assert.equal(textoDosPagos([1, 2, 3, 4].map(() => pagos[0]), id => nomes[id]), '4 boletos pagos no Conta Azul.');
assert.equal(textoDosPagos([], () => ''), '');
assert.deepEqual(viraramPago([{ id: 'g1', status: 'enviado' }], [{ id: 'g1', status: 'pago', ca_status: null }]), [], 'o que alguém marcou à mão não é novidade');

// ---------- quem é quem, pela conferência ----------
assert.deepEqual(paresDaConferencia([{ parcela_id: 'p1', cliente_id: 'c1', pessoa: 'X', valor: 10 }, { parcela_id: 'p2', cliente_id: null }, { cliente_id: 'c1' }, null]), [{ parcela_id: 'p1', cliente_id: 'c1' }]);
assert.deepEqual(paresDaConferencia(undefined), []);

// ---------- quem paga em dia ----------
const venceu = (comp, dia) => ({ id: 'h' + comp, competencia: comp, vencimento: dia });
const h = l => historicoDePagamento(l, HOJE), t = (l, op) => textoDoHistorico(h(l), op);
assert.equal(FOLGA, 5);
assert.equal(devido(aberto(400, { vencimento: '2026-12-17' }), HOJE), false, '5 dias: ainda na folga (o fim de semana, o crédito do banco)');
assert.equal(devido(aberto(400, { vencimento: '2026-12-16' }), HOJE), true, '6 dias: deve');
assert.equal(devido(aberto(400, { status: 'pago', vencimento: '2026-10-10' }), HOJE), false, 'o que alguém daqui deu como pago não é dívida');
// nada pra dizer: sem boletos, só o a vencer, só o da folga, só o que o Conta Azul não tem, e o banco sem as colunas
for (const l of [[], null, [aberto(400, { vencimento: '2026-12-28' })], [aberto(400, { vencimento: '2026-12-20' })], [b()], [antigo], [pago(null)]]) assert.equal(h(l), null);
assert.equal(textoDoHistorico(null), null);
// em dia: até 5 dias depois
const emDia = [pago('2026-10-13', venceu('2026-09', '2026-10-09')), pago('2026-11-10', venceu('2026-10', '2026-11-10')), pago('2026-12-15')];
assert.deepEqual(h(emDia), { n: 3, desde: '2026-09', emDia: 3, tarde: [], devendo: [], falta: 0, media: 0 });
assert.deepEqual(t(emDia), { tom: 'ok', curto: 'Paga em dia', longo: 'Os 3 boletos desde 09/2026 foram pagos até 5 dias depois do vencimento, pelo Conta Azul.' });
assert.deepEqual(t([pago()]), { tom: 'ok', curto: 'Pagou o boleto em dia', longo: 'O boleto de 11/2026 foi pago até 5 dias depois do vencimento, pelo Conta Azul.' });
assert.equal(t([pago('2026-12-20', { vencimento: '2026-12-28' })]).curto, 'Pagou o boleto em dia', 'pago antes de vencer conta');
// atrasou: uma vez em quatro ou mais, sem cor; mais que isso, amarelo, com a média dos que atrasaram
const tarde = (comp, venc, em) => pago(em, venceu(comp, venc));
const uma = [...emDia, tarde('2026-08', '2026-09-10', '2026-09-22')];
assert.deepEqual(t(uma), { tom: '', curto: 'Atrasou 1 de 4 boletos', longo: 'Pago depois do vencimento, pelo Conta Azul, desde 08/2026: 08/2026, 12 dias.' });
assert.equal(t(uma.slice(1)).tom, 'warn', '1 de 3 já é costume');
const varias = [...uma, tarde('2026-07', '2026-08-10', '2026-08-30')];
assert.deepEqual(t(varias), { tom: 'warn', curto: 'Atrasou 2 de 5 boletos, 16 dias em média', longo: 'Pago depois do vencimento, pelo Conta Azul, desde 07/2026: 07/2026, 20 dias e 08/2026, 12 dias.' });
// deve: o que está em aberto há mais de 5 dias, com o que já pagou; o valor, só onde quem lê são os sócios
const deve = [...uma, aberto(350, { ...venceu('2026-07', '2026-08-10') }), aberto(400.5, { ...venceu('2026-06', '2026-07-10') }), aberto(400, { vencimento: '2026-12-20', id: 'folga', competencia: '2026-12' })];
assert.deepEqual(h(deve).devendo, [{ competencia: '2026-06', vencimento: '2026-07-10', falta: 400.5, dias: 165 }, { competencia: '2026-07', vencimento: '2026-08-10', falta: 350, dias: 134 }], 'a mais antiga primeiro, sem a da folga');
assert.equal(h(deve).falta, 750.5);
assert.deepEqual(t(deve), { tom: 'err', curto: 'Deve 2 boletos', longo: 'Em aberto no Conta Azul há mais de 5 dias: 06/2026, desde 10/07/2026 e 07/2026, desde 10/08/2026. Dos outros 4, pagou 3 em dia.' });
assert.equal(t(deve, { valor: true }).curto, 'Deve 2 boletos, R$ 750,50');
assert.equal(t([aberto()]).longo, 'Em aberto no Conta Azul há mais de 5 dias: 11/2026, desde 10/12/2026.', 'sem nenhum outro, só o que deve');
assert.match(t([...emDia.slice(0, 2), aberto()]).longo, /\. Dos outros 2, pagou todos em dia\.$/);
assert.match(t([emDia[0], aberto()]).longo, /\. O outro foi pago em dia\.$/);
assert.match(t([uma[3], aberto()]).longo, /\. O outro foi pago 12 dias depois do vencimento\.$/);
assert.match(t([uma[3], varias[4], aberto()]).longo, /\. Dos outros 2, não pagou nenhum em dia\.$/);
const seis = ['01', '02', '03', '04', '05', '06'].map(m => aberto(100, venceu('2026-' + m, '2026-' + m + '-28')));
assert.match(t(seis).longo, /04\/2026, desde 28\/04\/2026 e mais 2\.$/, 'até quatro pelo mês');
assert.deepEqual(h([aberto(400, { status: 'cancelado' })]), null, 'o cancelado não conta');
// os auxiliares das outras telas
assert.deepEqual([...porEmpresa([{ cliente_id: 'a', id: 1 }, { cliente_id: 'b', id: 2 }, { cliente_id: 'a', id: 3 }])].map(([k, l]) => [k, l.map(r => r.id)]), [['a', [1, 3]], ['b', [2]]]);
assert.equal(porEmpresa(null).size, 0);
assert.equal(semAsColunas({ code: '42703', message: 'column cobrancas_mensais.ca_situacao does not exist' }), true);
assert.equal(semAsColunas({ message: "Could not find the 'ca_situacao' column of 'cobrancas_mensais' in the schema cache" }), true);
assert.equal(semAsColunas({ message: 'TypeError: Failed to fetch' }), false);
assert.equal(semAsColunas(null), false);
assert.ok(['cliente_id', 'competencia', 'vencimento', 'status', 'ca_situacao', 'ca_falta', 'ca_pago_em'].every(c => COLUNAS_DO_PAGAMENTO.split(', ').includes(c)));

console.log('boletos-pagos: ok');
