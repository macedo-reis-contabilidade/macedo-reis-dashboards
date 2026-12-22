// A cobrança do IRPF pelo Conta Azul (assets/js/irpf-conta-azul.js, 22/12/2026): o que a tela diz de cada declaração e de
// quem parece ser a venda que ainda não tem declaração. Pessoas e empresas inventadas.
//     node tests/irpf-conta-azul.test.mjs
import * as I from '../assets/js/irpf-conta-azul.js';

let falhas = 0;
const ok = (cond, msg) => { console.log((cond ? '  ✓ ' : '  ✗ ') + msg); if (!cond) falhas++; };
const igual = (a, b, msg) => ok(JSON.stringify(a) === JSON.stringify(b), msg + (JSON.stringify(a) === JSON.stringify(b) ? '' : ' — veio ' + JSON.stringify(a)));
const HOJE = '2026-12-22';

console.log('O que a tela diz de cada declaração');
{
  const base = { id: 'a', ano: 2026, nome: 'ANA DE TESTE', situacao: 'entregue', cobranca: 'lancado_ca', valor: 180, ca_pessoa_id: 'p1', ca_pessoa_nome: 'ANA DE TESTE',
    ca_ligado_por: 'nome', ca_situacao: 'aberto', ca_total: 180, ca_vencimento: '2027-01-10', ca_pago_em: null, ca_vendas: '1900', ca_cobranca: 'lancado_ca' };
  const l = (mais, hoje = HOJE) => I.linhaDoContaAzul({ ...base, ...mais }, hoje);
  igual(I.linhaDoContaAzul({ id: 'a', situacao: 'entregue', cobranca: 'pago' }, HOJE), null, 'sem as colunas do Conta Azul no banco, nada (a tela segue como era)');
  ok(!I.temContaAzul([{ id: 'a' }]) && !I.temContaAzul([]) && I.temContaAzul([{ id: 'a', ca_situacao: null }]), 'as colunas: a nula conta, a que não veio não');
  const a = l(); ok(a.tom === 'aberta' && a.texto === 'vence 10/01/2027', 'em aberto: o vencimento, com o ano quando não é o da campanha (' + a.texto + ')');
  ok(a.titulo === 'A venda 1900 de ANA DE TESTE no Conta Azul, R$ 180,00, em aberto, com vencimento em 10/01/2027. Ligada pelo nome.', 'e a dica diz tudo (' + a.titulo + ')');
  const v = l({ ca_vencimento: '2026-06-10' }); ok(v.tom === 'vencida' && v.texto === 'venceu 10/06' && /vencida em 10\/06\/2026/.test(v.titulo), 'a vencida');
  ok(l({ ca_vencimento: HOJE }).tom === 'aberta', 'a que vence hoje ainda não venceu');
  const p = l({ ca_situacao: 'pago', cobranca: 'pago', ca_pago_em: '2026-05-12', ca_vencimento: null, ca_ligado_por: 'financeiro@macedoereis.com.br' });
  ok(p.tom === 'pago' && p.texto === 'paga em 12/05' && /com o pagamento em 12\/05\/2026\. Ligada por Samuel\.$/.test(p.titulo), 'a paga, com o dia e quem ligou (' + p.titulo + ')');
  ok(l({ ca_situacao: 'pago', ca_pago_em: null }).texto === 'paga no Conta Azul', 'a paga sem o dia');
  ok(/^As vendas 1900, 1901 de /.test(l({ ca_vendas: '1900, 1901' }).titulo), 'duas vendas da mesma pessoa');
  const x = l({ ca_situacao: 'perdida' }); ok(x.tom === 'perdida' && x.texto === 'perdida no Conta Azul', 'a perdida lá');
  const f = l({ ca_situacao: null, ca_pessoa_id: null, ca_pessoa_nome: null, ca_ligado_por: null });
  ok(f.tom === 'fora' && f.texto === 'fora do Conta Azul' && /^Nenhuma venda de IRPF/.test(f.titulo), 'a entregue sem venda lá');
  ok(/não cobre esta declaração, ou não está mais lá\.$/.test(l({ ca_situacao: null }).titulo), 'a ligada que a venda não cobre diz isso');
  igual([l({ ca_situacao: null, cobranca: 'isento' }), l({ ca_situacao: null, cobranca: 'nao_cobrar' }), l({ ca_situacao: null, situacao: 'a_contatar', cobranca: 'a_cobrar' })], [null, null, null], 'a isenta, a que não é pra cobrar e a que nem foi feita ficam sem nada');
  ok(l({ ca_situacao: null, situacao: 'em_andamento', cobranca: 'pago' }).tom === 'fora', 'a marcada como paga à mão antes da entrega, sem venda lá, aparece');
  const antes = { ca_pessoa_id: 'p9', ca_pessoa_nome: 'PADARIA PAO DE TESTE LTDA', ca_ligado_por: 'financeiro@macedoereis.com.br' }, nada = { ca_situacao: null, ca_pessoa_id: null, ca_pessoa_nome: null, ca_ligado_por: null };
  const com = (mais, a = antes) => I.linhaDoContaAzul({ ...base, ...nada, ...mais }, HOJE, a);
  igual(com({ situacao: 'a_contatar', cobranca: 'a_cobrar' }), { tom: 'antes', texto: 'em 2025: PADARIA PAO DE TESTE LTDA', titulo: 'Em 2025, a venda saiu no nome de PADARIA PAO DE TESTE LTDA.' }, 'a pendente lembra em que nome a venda do ano passado saiu');
  ok(/declaração\. Em 2025, a venda saiu no nome de PADARIA PAO DE TESTE LTDA\.$/.test(com({}).titulo) && com({}).tom === 'fora', 'e a que está fora do Conta Azul também, na dica');
  igual([com({ situacao: 'a_contatar', cobranca: 'isento' }), com({ situacao: 'a_contatar', cobranca: 'a_cobrar' }, { ...antes, ca_ligado_por: 'nome' }), com({ situacao: 'a_contatar', cobranca: 'a_cobrar' }, null)], [null, null, null], 'a isenta, a que saiu no próprio nome e a nova, não');
  ok(I.perdidaNoContaAzul({ ca_situacao: 'perdida', cobranca: 'lancado_ca' }) && !I.perdidaNoContaAzul({ ca_situacao: 'perdida', cobranca: 'isento' }), 'a perdida da isenta não é pendência');
}

console.log('As palavras do nome');
{
  igual(I.palavras('José da Silva & Cia. Ltda - ME 123'), ['JOSE', 'SILVA'], 'sem acento, sem o que não diz de quem é e sem número');
  ok(I.quaseIgual('MARTINES', 'MARTINEZ') && I.quaseIgual('MATHEUS', 'MATEUS') && !I.quaseIgual('ROSA', 'ROSE'), 'uma letra de diferença, só nas compridas');
  ok(!I.quaseIgual('PAULO', 'PAULA') && !I.quaseIgual('ADRIANO', 'ADRIANA') && I.quaseIgual('PAULO', 'PAULO'), 'o masculino e o feminino são duas pessoas');
  ok(I.mesmaPessoa('CARLOS EDUARDO DE TESTE', 'Carlos Teste') && !I.mesmaPessoa('CARLOS EDUARDO TESTE', 'EDUARDO TESTE') && !I.mesmaPessoa('CARLOS', 'CARLOS TESTE'), 'a mesma pessoa: o primeiro nome igual e o curto inteiro no comprido');
}

console.log('De quem parece ser a venda');
const D = (id, nome, valor, mais = {}) => ({ id, ano: 2026, nome, valor, situacao: 'entregue', cobranca: 'lancado_ca', data_entrega: '2026-05-10', obs: null, ca_pessoa_id: null, ...mais });
const V = (pessoa_id, pessoa, total, mais = {}) => ({ pessoa_id, pessoa, total, aberto: 0, perdida: false, parcelas: 1, vendas: '1', competencia: '2026-05-12', vencimento: null, pago_em: '2026-05-20', ...mais });
{
  // a letra trocada e o mesmo valor
  const s = I.sugerir([V('p1', 'NEREU MARTINEZ', 180)], [D('a', 'NEREU ALVES MARTINES', 180), D('b', 'OUTRA PESSOA', 180)]);
  igual([s.length, s[0].marcar, s[0].opcoes.map(o => o.linha.id)], [1, ['a'], ['a']], 'o nome quase igual com o mesmo valor já vem marcado');
  ok(s[0].opcoes[0].porques.join(' · ') === 'Nereu e Martines no nome · o mesmo valor', 'com o porquê (' + s[0].opcoes[0].porques.join(' · ') + ')');
}
{
  // a empresa que pagou a do sócio
  const vs = [V('p1', 'PADARIA PAO DE TESTE LTDA', 180)], ds = [D('a', 'LUIZA FARIAS', 180), D('b', 'MARCO ANTONIO REAL', 180)];
  igual(I.sugerir(vs, ds)[0].opcoes, [], 'sem os sócios, nada parecido');
  const s = I.sugerir(vs, ds, new Map([['p1', ['LUIZA DE FARIAS MOTA', 'FULANO QUE NAO DECLARA AQUI']]]));
  ok(s[0].marcar.join() === 'a' && s[0].opcoes[0].porques[0] === 'sócio da empresa que pagou', 'com os sócios, a do sócio já vem marcada');
}
{
  // o casal que paga junto: uma ligada pelo nome, a outra na observação
  const vs = [V('p1', 'RENATO MOURA', 360)];
  const ds = [D('a', 'RENATO MOURA', 180, { ca_pessoa_id: 'p1' }), D('b', 'CELIA MOURA PRADO', 180, { obs: 'esposa do Renato' }), D('c', 'IVO PRADO', 180)];
  const s = I.sugerir(vs, ds);
  ok(s.length === 1 && s[0].sobra === 180 && s[0].ligadas[0].id === 'a' && s[0].marcar.join() === 'b', 'sobra o valor da outra: o sobrenome e a observação dizem de quem é');
  igual(I.sugerir([V('p1', 'RENATO MOURA', 190)], [ds[0]]), [], 'a diferença pequena de valor não vira pendência');
  igual(I.sugerir(vs, [D('a', 'RENATO MOURA', 360, { ca_pessoa_id: 'p1' })]), [], 'a que cobre a venda inteira também não');
}
{
  // três que somam a venda
  const vs = [V('p1', 'OFICINA TESTE LTDA', 520)], socios = new Map([['p1', ['ABEL NUNES', 'BRUNA NUNES', 'CAIO NUNES']]]);
  const ds = [D('a', 'ABEL NUNES', 200), D('b', 'BRUNA NUNES', 160), D('c', 'CAIO NUNES', 160), D('d', 'DIRCE NUNES', 160)];
  const s = I.sugerir(vs, ds, socios);
  igual([...s[0].marcar].sort(), ['a', 'b', 'c'], 'as três dos sócios que somam o valor vêm marcadas, a de mesmo sobrenome não');
}
{
  // na dúvida, não marca
  const s = I.sugerir([V('p1', 'HUGO CARDOSO', 180)], [D('a', 'HUGO ANTONIO CARDOSO', 180), D('b', 'HUGO PEDRO CARDOSO', 180)]);
  igual([s[0].marcar, s[0].opcoes.map(o => o.linha.id).sort()], [[], ['a', 'b']], 'duas iguais na pista: mostra as duas e não marca nenhuma');
  const t = I.sugerir([V('p1', 'HUGO CARDOSO', 180), V('p2', 'HUGO CARDOSO FILHO', 180)], [D('a', 'HUGO CARDOSO NETO', 180)]);
  ok(t.filter(x => x.marcar.length).length <= 1, 'a mesma declaração nunca vem marcada em duas vendas');
}
{
  const vs = [V('p1', 'BEATRIZ LEMOS', 180, { perdida: true }), V('p2', 'CICERO LEMOS', 180)];
  const ds = [D('a', 'BEATRIZ LEMOS SA', 180), D('b', 'CICERO LEMOS SA', 180, { cobranca: 'isento' }), D('c', 'CICERO LEMOS FILHO', 180, { situacao: 'desvinculado' }), D('d', 'CICERO LEMOS JUNIOR', 180, { ca_pessoa_id: 'p9' })];
  const s = I.sugerir(vs, ds);
  igual(s.map(x => x.venda.pessoa_id), ['p2'], 'a venda perdida no Conta Azul não pede declaração');
  igual([s[0].marcar, s[0].opcoes.map(o => o.linha.id).sort()], [[], ['a', 'b']], 'a isenta de mesmo nome se parece mais com quem pagou: nada vem marcado, nem a outra de mesmo valor; a desvinculada e a que já tem venda não aparecem');
}
{
  // a ordem: as marcadas, as de escolher (a de pista melhor primeiro) e as sem nada
  const vs = [V('p1', 'SEM NADA LTDA', 100), V('p2', 'HUGO CARDOSO', 180), V('p3', 'NEREU MARTINEZ', 180)];
  const ds = [D('a', 'HUGO ANTONIO CARDOSO', 180), D('b', 'HUGO PEDRO CARDOSO', 180), D('c', 'NEREU ALVES MARTINEZ', 180)];
  igual(I.sugerir(vs, ds).map(s => s.venda.pessoa_id), ['p3', 'p2', 'p1'], 'as que já dá pra ligar primeiro, as sem pista por último');
  // o dia do PIX anotado
  const s = I.sugerir([V('p1', 'HUGO CARDOSO', 180, { pago_em: '2026-03-23' })], [D('a', 'HUGO ANTONIO CARDOSO', 180, { obs: 'PIX 23/03' }), D('b', 'HUGO PEDRO CARDOSO', 180)]);
  ok(s[0].opcoes[0].linha.id === 'a' && s[0].opcoes[0].porques.includes('o dia do pagamento anotado'), 'o dia do PIX na observação desempata');
}

console.log('O caminho contrário: as vendas que podem ser da declaração');
{
  const vs = [V('p1', 'NEREU MARTINEZ', 180), V('p2', 'PADARIA PAO DE TESTE LTDA', 150)];
  const ds = [D('a', 'NEREU ALVES MARTINES', 180), D('b', 'OUTRA PESSOA', 180)];
  igual(I.vendasPraDeclaracao(ds[0], vs, ds).map(x => x.venda.pessoa_id), ['p1'], 'a de nome parecido');
  igual(I.vendasPraDeclaracao(ds[1], vs, ds), [], 'sem nada parecido, nenhuma');
  igual(I.acharVendas(vs, 'pada').map(v => v.pessoa_id), ['p2'], 'a busca pelo nome de quem pagou');
  igual([I.acharVendas(vs, ''), I.acharVendas([V('p3', 'X', 1, { vendas: '190421, 190422' })], '190422').length], [[], 1], 'e pelo número da venda');
}

console.log('A busca, a soma e os textos');
{
  const ds = [D('a', 'ÉRICA DE TESTE', 180), D('b', 'BIA DE TESTE', 180, { obs: 'mãe da Érica' }), D('c', 'ERICO JA LIGADO', 180, { ca_pessoa_id: 'p' }), D('d', 'ERICA QUE SAIU', 1, { situacao: 'desvinculado' })];
  igual(I.acharDeclaracoes(ds, 'eric').map(l => l.id), ['b', 'a'], 'acha pelo nome e pela observação, sem acento; fora a que já tem venda e a desvinculada');
  igual(I.acharDeclaracoes(ds, '  '), [], 'sem nada digitado, nada');
  ok(I.acharDeclaracoes(Array.from({ length: 20 }, (_, i) => D('x' + i, 'TESTE ' + i, 1)), 'teste').length === 6, 'no máximo 6');
  igual(I.somaDasMarcadas([], 180), null, 'sem nenhuma marcada, nada a dizer');
  igual(I.somaDasMarcadas([ds[0]], 180), { tom: 'certo', texto: 'É o valor da venda.' }, 'uma que fecha');
  igual(I.somaDasMarcadas([ds[0], ds[1]], 360), { tom: 'certo', texto: 'Somam R$ 360,00, o valor da venda.' }, 'duas que fecham');
  igual(I.somaDasMarcadas([ds[0]], 360), { tom: 'conferir', texto: 'R$ 180,00 dos R$ 360,00 da venda: tem mais alguém nela?' }, 'a que sobra venda');
  igual(I.somaDasMarcadas([ds[0], ds[1]], 180), { tom: 'conferir', texto: 'R$ 360,00, mais que os R$ 180,00 da venda: confira.' }, 'a que passa');
  igual(I.somaDasMarcadas([D('z', 'ZE ', null)], 180), { tom: 'conferir', texto: 'A de ZE está sem o honorário aqui.' }, 'a sem o honorário');
  igual(I.textoDaVenda(V('p', 'X', 180)), 'R$ 180,00 · paga em 20/05/2026 · venda 1', 'a venda paga');
  igual(I.textoDaVenda(V('p', 'X', 180, { aberto: 180, vencimento: '2026-06-10', pago_em: null, vendas: '1, 2' })), 'R$ 180,00 · em aberto, vencimento em 10/06/2026 · vendas 1, 2', 'a em aberto');
  igual(I.textoDaVenda(V('p', 'X', 180, { aberto: 80, vencimento: '2026-06-10' })), 'R$ 180,00 · R$ 80,00 em aberto, vencimento em 10/06/2026 · venda 1', 'a paga em parte');
  igual(I.textoDaDeclaracao(D('a', 'X', 180), { lancado_ca: 'Lançado Conta Azul' }), 'R$ 180,00 · entregue em 10/05 · Lançado Conta Azul', 'a declaração');
  igual(I.textoDaDeclaracao(D('a', 'X', null, { situacao: 'em_andamento' }), { em_andamento: 'Em andamento' }), 'sem honorário · em andamento', 'a que ainda não foi entregue');
}

console.log('O que mudou entre duas leituras');
{
  const antes = [D('a', 'ANA', 1), D('b', 'BIA', 1, { cobranca: 'a_cobrar' }), D('c', 'CLARA', 1), D('d', 'DORA', 1, { cobranca: 'pago' })];
  const agora = [{ ...antes[0], cobranca: 'pago', ca_cobranca: 'pago' }, { ...antes[1], cobranca: 'lancado_ca', ca_cobranca: 'lancado_ca' }, { ...antes[2], cobranca: 'pago', ca_cobranca: null }, { ...antes[3], ca_cobranca: null }, D('e', 'NOVA', 1, { cobranca: 'pago', ca_cobranca: 'pago' })];
  const m = I.mudaramPeloContaAzul(antes, agora);
  igual([m.pagas.map(r => r.id), m.lancadas.map(r => r.id)], [['a'], ['b']], 'só o que o Conta Azul mudou: a marcada à mão por outra pessoa e a que entrou agora, não');
  igual(I.textoDoQueMudou(m), '1 declaração paga e 1 lançada no Conta Azul.', 'a frase das duas');
  igual(I.textoDoQueMudou({ pagas: [{ nome: 'ANA ' }] }), 'ANA: paga no Conta Azul.', 'uma só, pelo nome');
  igual([I.textoDoQueMudou({ pagas: [1, 2] }), I.textoDoQueMudou({ lancadas: [1, 2, 3] }), I.textoDoQueMudou({})], ['2 declarações pagas no Conta Azul.', '3 declarações lançadas no Conta Azul.', ''], 'várias, e nada');
}

console.log(falhas ? '\n' + falhas + ' falha(s).' : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
