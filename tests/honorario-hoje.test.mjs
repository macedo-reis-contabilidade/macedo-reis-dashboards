// O honorário de hoje da Carteira (assets/js/honorario-hoje.js, 20/12/2026): a mensalidade do Conta Azul (fora a parcela de
// um parcelamento, a de competência mais recente), a pessoa de cada empresa (pelo documento do adicional anual, senão pelo
// nome, só sem ambiguidade) e, sem ela, o boleto e a base. Empresas e pessoas inventadas.
// Rodar com: node tests/honorario-hoje.test.mjs
import { mensalidadesDoContaAzul, pessoasDasEmpresas, mensalidadeDaPessoa, honorarioAtual, chaveDaPessoa } from '../assets/js/honorario-hoje.js';

let falhas = 0;
const chk = (nome, cond, extra) => { if (!cond) falhas++; console.log((cond ? '  ✓ ' : '  ✗ ') + nome + (!cond && extra !== undefined ? ' → ' + extra : '')); };
const HON = [{ nome: 'HONORÁRIOS MENSAIS' }], MEI = [{ nome: 'MEI - CONTRATOS' }], EXTRA = [{ nome: 'SERVIÇOS EXTRAS' }];
const P = (id, pessoa, nome, total, venc, comp, categorias = HON, descricao = 'Venda 1') =>
  ({ id, natureza: 'receita', fornecedor_cliente_id: pessoa, fornecedor_cliente_nome: nome, total, data_vencimento: venc, data_competencia: comp, categorias, descricao });

console.log('As mensalidades do Conta Azul:');
const PARC = [
  // a da agropecuária do caso de 20/12/2026: a parcela de um acordo vence no mesmo dia da mensalidade e vem antes na leitura
  P('p1', 'pa', 'AGRO DO TESTE', 243.2, '2026-11-27', '2025-12-31', HON, '3/3 - Venda 190 3/3'),
  P('p2', 'pa', 'AGRO DO TESTE', 700, '2026-11-27', '2026-10-31', HON, 'Venda 191 / NFS-e:1 - RPS:1'),
  P('p3', 'pa', 'AGRO DO TESTE', 700, '2026-10-29', '2026-09-30'),
  P('p4', 'pa', 'AGRO DO TESTE', 700, '2026-12-31', '2026-11-30'),                // vence depois da data limite
  P('p5', 'pa', 'AGRO DO TESTE', 100, '2026-11-27', '2026-10-31', EXTRA),         // serviço extra: não é a mensalidade
  { ...P('p6', 'pa', 'AGRO DO TESTE', 700, '2026-11-27', '2026-10-31'), natureza: 'despesa' },
  P('p7', 'pm', 'FULANO DE TESTE 12345678901', 87.95, '2026-12-16', '2026-11-30', MEI),
  P('p8', 'pz', 'ZERO TESTE', 0, '2026-12-10', '2026-11-30'),
];
const M = mensalidadesDoContaAzul(PARC);
chk('só a receita das categorias de honorário e de contrato MEI, com valor, fora a parcela de um parcelamento ("3/3 - …")',
  M.length === 4 && !M.some(m => m.total === 243.2 || m.total === 100 || m.total === 0) && M.some(m => m.total === 87.95), JSON.stringify(M));
chk('a mensalidade guarda a pessoa, o nome comparável, o vencimento e a competência',
  M[0].pessoa === 'pa' && M[0].base === 'AGRO DO TESTE' && M[0].vencimento === '2026-11-27' && M[0].competencia === '2026-10-31');
chk('a parcela de um parcelamento com espaços e sem espaços ("2/12 -", " 10 / 10 -")',
  mensalidadesDoContaAzul([P('x1', 'q', 'Q', 50, '2026-12-01', '2026-11-30', HON, ' 10 / 10 - Venda 9'), P('x2', 'q', 'Q', 50, '2026-12-01', '2026-11-30', HON, '2/12 - ACORDO')]).length === 0);
chk('sem lista, nada', mensalidadesDoContaAzul(null).length === 0 && mensalidadesDoContaAzul([null, {}]).length === 0);

console.log('A mensalidade de hoje:');
const m1 = mensalidadeDaPessoa(M, 'pa', '2026-12-25');
chk('a agropecuária: R$ 700 (a de outubro, que vence em 27/11), não a parcela do acordo de R$ 243,20', m1 && m1.total === 700 && m1.competencia === '2026-10-31', JSON.stringify(m1));
chk('a que vence depois da data limite fica de fora; sem limite, entra', mensalidadeDaPessoa(M, 'pa').competencia === '2026-11-30');
const EMP = mensalidadesDoContaAzul([
  P('e1', 'pe', 'EMPATE TESTE', 650, '2026-12-10', '2026-10-31'),     // o mês de outubro remarcado pra dezembro
  P('e2', 'pe', 'EMPATE TESTE', 720, '2026-12-05', '2026-11-30'),     // o de novembro, com o valor novo
  P('e3', 'pf', 'OUTRO TESTE', 300, '2026-12-05', '2026-11-30'),
  P('e4', 'pf', 'OUTRO TESTE', 310, '2026-12-08', '2026-11-30'),
  P('e5', 'pg', 'TERCEIRO TESTE', 200, '2026-12-08', '2026-11-30'),
  P('e6', 'pg', 'TERCEIRO TESTE', 250, '2026-12-08', '2026-11-30')]);
chk('vale a competência mais recente, mesmo vencendo antes da de um mês remarcado', mensalidadeDaPessoa(EMP, 'pe', '2026-12-25').total === 720);
chk('na mesma competência, o vencimento mais novo', mensalidadeDaPessoa(EMP, 'pf', '2026-12-25').total === 310);
chk('na mesma competência e no mesmo vencimento, o maior valor (não depende da ordem da leitura)',
  mensalidadeDaPessoa(EMP, 'pg', '2026-12-25').total === 250 && mensalidadeDaPessoa([...EMP].reverse(), 'pg', '2026-12-25').total === 250);
chk('sem a competência, o vencimento vale no lugar dela',
  mensalidadeDaPessoa(mensalidadesDoContaAzul([P('c1', 'pc', 'C', 90, '2026-11-10', null), P('c2', 'pc', 'C', 95, '2026-12-10', null)]), 'pc', '2026-12-25').total === 95);
chk('sem a pessoa, nada', mensalidadeDaPessoa(EMP, null) === null && mensalidadeDaPessoa(EMP, 'nao-existe') === null);

console.log('A pessoa do Conta Azul de cada empresa:');
const CLI = [
  { id: 'c-agro', nome_principal: 'AGRO DO TESTE LTDA', nome_fantasia: 'AGRO DO TESTE', documento: '11111111000191' },
  { id: 'c-tav', nome_principal: 'C. JOSE DA SILVA LTDA', nome_fantasia: 'LOJA VIRTUAL TESTE', documento: '22222222000191' },
  { id: 'c-claudio', nome_principal: 'CLAUDIO PEREIRA DA SILVA', nome_fantasia: null, documento: '12345678901' },
  { id: 'c-rede1', nome_principal: 'REDE MOVEIS TESTE LTDA', nome_fantasia: 'MOVEIS TESTE', documento: '33333333000191' },
  { id: 'c-rede2', nome_principal: 'OUTRA EMPRESA LTDA', nome_fantasia: 'MOVEIS TESTE', documento: '44444444000191' },
  { id: 'c-matriz', nome_principal: 'PADARIA SOL TESTE LTDA', nome_fantasia: null, documento: '55555555000191' },
  { id: 'c-filial', nome_principal: 'PADARIA SOL TESTE LTDA', nome_fantasia: 'PADARIA SOL TESTE FILIAL', documento: '55555555000272' },
  { id: 'c-dj', nome_principal: 'DJ INSTALACOES DE TESTE LTDA', nome_fantasia: null, documento: '66666666000191' },
  { id: 'c-sem', nome_principal: 'NINGUEM TESTE LTDA', nome_fantasia: null, documento: '77777777000191' },
];
const PES = mensalidadesDoContaAzul([
  P('a1', 'pa', 'AGRO DO TESTE', 700, '2026-11-27', '2026-10-31'),
  P('t1', 'pt', 'CLEBER JOSE DA SILVA', 590, '2026-12-10', '2026-11-30'),          // a da loja virtual, ligada pelo documento
  P('t2', 'pc', 'CLAUDIO - MARIA DA SILVA', 46.69, '2026-12-15', '2026-11-30'),   // a do Claudio: o nome da loja também bateria
  P('r1', 'pr1', 'MOVEIS TESTE MATRIZ', 620, '2026-12-25', '2026-11-30'),
  P('r2', 'pr2', 'MOVEIS TESTE FILIAL 1', 620, '2026-12-25', '2026-11-30'),
  P('s1', 'ps', 'PADARIA SOL TESTE', 480, '2026-12-10', '2026-11-30'),
  P('d1', 'pd', 'DJ INST. ELETRICA - JOAO', 550, '2026-12-10', '2026-11-30'),     // o nome não bate: só pelo documento
  P('o1', 'po', 'NINGUEM TESTE', 999, '2026-12-10', '2026-11-30'),               // a pessoa que o documento deu a outra empresa
]);
const LIG = [{ cliente_id: 'c-tav', ca_cliente_id: 'pt' }, { cliente_id: 'c-dj', ca_cliente_id: 'pd' }, { cliente_id: 'c-fora', ca_cliente_id: 'po' }];
const pe = pessoasDasEmpresas(CLI, PES, LIG);
chk('pelo documento do adicional anual, mesmo com o nome que não bate', pe.get('c-dj') === 'pd' && pe.get('c-tav') === 'pt');
chk('pelo nome, quando ele casa com uma pessoa só', pe.get('c-agro') === 'pa');
chk('a pessoa que o documento já deu a outra empresa não entra pelo nome (o Claudio fica com a dele, sem a loja disputar)', pe.get('c-claudio') === 'pc');
chk('o nome que casa com mais de uma pessoa fica sem (o grupo com várias lojas no Conta Azul)', !pe.has('c-rede1') && !pe.has('c-rede2'));
chk('a matriz e a filial, pela raiz do CNPJ, contam como uma empresa', pe.get('c-matriz') === 'ps' && pe.get('c-filial') === 'ps');
chk('a pessoa ligada a uma empresa de fora da lista também não entra pelo nome', !pe.has('c-sem'));
const sem = pessoasDasEmpresas([{ id: 'x1', nome_principal: 'DUAS TESTE', documento: '88888888000191' }, { id: 'x2', nome_principal: 'DUAS TESTE', documento: '99999999000191' }],
  mensalidadesDoContaAzul([P('w1', 'pw', 'DUAS TESTE', 100, '2026-12-10', '2026-11-30')]));
chk('a pessoa que o nome dá a duas empresas de raízes diferentes não fica com nenhuma', sem.size === 0);
chk('sem o id da pessoa, a chave é o nome', chaveDaPessoa({ pessoa: null, base: 'X TESTE' }) === 'nome:X TESTE'
  && pessoasDasEmpresas([{ id: 'n1', nome_principal: 'NOVA TESTE LTDA', documento: '10101010000191' }], mensalidadesDoContaAzul([{ ...P('n', null, 'NOVA TESTE', 80, '2026-12-10', '2026-11-30') }])).get('n1') === 'nome:NOVA TESTE');
chk('sem lista, nada', pessoasDasEmpresas(null, null, null).size === 0);

console.log('O honorário de hoje:');
const ca = mensalidadeDaPessoa(PES, 'pa', '2026-12-25');
const BOL = [{ competencia: '2026-11', valor: 543.87, status: 'enviado' }, { competencia: '2026-10', valor: 490, status: 'enviado' }, { competencia: '2026-12', valor: 999, status: 'cancelado' }];
chk('a mensalidade do Conta Azul vem antes do boleto e da base, com o mês da competência',
  JSON.stringify(honorarioAtual({ mensalidade: ca, boletos: BOL, base: 490 })) === JSON.stringify({ valor: 700, fonte: 'conta_azul', competencia: '2026-10' }));
chk('sem ela, o boleto da última competência (fora o cancelado)',
  JSON.stringify(honorarioAtual({ mensalidade: null, boletos: BOL, base: 490 })) === JSON.stringify({ valor: 543.87, fonte: 'boletos', competencia: '2026-11' }));
chk('sem boleto com valor, a base de cobrança', JSON.stringify(honorarioAtual({ boletos: [{ competencia: '2026-11', valor: 0, status: 'a_emitir' }], base: 490 })) === JSON.stringify({ valor: 490, fonte: 'boletos', competencia: null }));
chk('sem nada, nulo', honorarioAtual({}) === null && honorarioAtual() === null && honorarioAtual({ mensalidade: { total: 0 }, boletos: [], base: 0 }) === null);
chk('o MEI: a mensalidade do contrato, sem a guia que o boleto leva junto',
  honorarioAtual({ mensalidade: mensalidadeDaPessoa(M, 'pm', '2026-12-25'), boletos: [{ competencia: '2026-11', valor: 175, status: 'enviado' }], base: 175 }).valor === 87.95);

console.log(falhas ? '\n' + falhas + ' falha(s).' : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
