// O distrato do contrato (assets/js/distrato.js e assets/js/distrato-pdf.js, 11/12/2026, pedido do Samuel: "só apertar um
// botão e sair, inclusive com os valores devidos pela empresa conforme o conta azul"). Dados inventados.
// Rodar com: node tests/distrato.test.mjs
import * as D from '../assets/js/distrato.js';
import { distratoPdf, PAGINA } from '../assets/js/distrato-pdf.js';

let falhas = 0;
const chk = (nome, cond, extra) => { if (!cond) falhas++; console.log((cond ? '  ✓ ' : '  ✗ ') + nome + (!cond && extra !== undefined ? ' → ' + JSON.stringify(extra) : '')); };

console.log('As datas e os números:');
chk('a data por extenso, com o mês em maiúscula', D.dataPorExtenso('2026-11-30') === '30 de Novembro de 2026' && D.dataPorExtenso('2027-01-01') === '1 de Janeiro de 2027');
chk('a data que não existe sai vazia', D.dataPorExtenso('2026-02-30') === '' && D.dataBR('2026-13-01') === '' && D.dataBR(null) === '');
chk('a competência por extenso e o mês seguinte', D.competenciaPorExtenso('2026-11-30') === 'novembro de 2026' && D.mesSeguinte('2026-12-31') === '2027-01-01' && D.mesSeguinte('2026-11-30') === '2026-12-01');
chk('o trimestre', D.trimestre('2026-10-01') === 4 && D.trimestre('2026-03-31') === 1 && D.trimestre('2026-04-01') === 2);
chk('os centavos e os reais', D.centavos(1040) === 104000 && D.centavos('0.1') === 10 && D.reais(254000) === '2.540,00' && D.reais(5) === '0,05');
chk('o valor por extenso', D.valorPorExtenso(364000) === 'três mil seiscentos e quarenta reais' && D.valorPorExtenso(100050) === 'mil reais e cinquenta centavos', [D.valorPorExtenso(364000), D.valorPorExtenso(100050)]);

console.log('O que é cada parcela do Conta Azul:');
chk('a parcela de uma venda parcelada', JSON.stringify(D.parcelaDaDescricao('2/4 - Venda 900000002 2/4')) === '{"n":2,"de":4}' && D.parcelaDaDescricao('Venda 900000001') === null && D.parcelaDaDescricao('5/4 - Venda 1') === null);
chk('a NFS-e e a venda da descrição', D.nfseDaDescricao('Venda 900000001 / NFS-e:4411 - RPS:4411') === '4411' && D.nfseDaDescricao('Venda') === null
  && D.vendaDaDescricao('3/3 - Venda 900000004 3/3') === '900000004' && D.vendaDaDescricao('Venda') === null);
const T = (cat) => D.tipoDaParcela({ categorias: [{ nome: cat }] }).tipo;
chk('o tipo pela categoria', T('HONORÁRIOS MENSAIS') === 'mensal' && T('MEI - CONTRATOS') === 'mensal' && T('HONORÁRIO ADICIONAL ANUAL') === 'adicional'
  && T('RENEGOCIAÇÕES') === 'acordo' && T('SERVIÇOS EXTRAS') === 'servico' && T('IRPF ') === 'servico' && T('Repasse de Clientes') === 'repasse' && T('OUTRA COISA') === 'outro');
chk('o desconto incondicional que vem junto não decide', D.tipoDaParcela({ categorias: [{ nome: 'Descontos incondicionais concedidos' }, { nome: 'HONORÁRIOS MENSAIS' }] }).tipo === 'mensal');

// as parcelas de uma empresa inventada, no jeito do espelho do Conta Azul
let seq = 0;
const P = (venc, comp, cat, total, o = {}) => ({ id: 'x' + (++seq), data_vencimento: venc, data_competencia: comp, categorias: [{ nome: cat }], total,
  pago: 0, nao_pago: total, status: 'OVERDUE', descricao: 'Venda 9000000' + seq, fornecedor_cliente_id: 'p1', fornecedor_cliente_nome: 'PADARIA EXEMPLO LTDA', ...o });
const ABERTAS = [
  P('2026-09-25', '2025-12-31', 'HONORÁRIOS MENSAIS', 180, { descricao: '2/4 - Venda 900000050 2/4' }),
  P('2026-09-25', '2026-08-31', 'HONORÁRIOS MENSAIS', 650, { descricao: 'Venda 900000051 / NFS-e:4411 - RPS:4411' }),
  P('2026-10-26', '2025-12-31', 'HONORÁRIOS MENSAIS', 180, { descricao: '3/4 - Venda 900000050 3/4' }),
  P('2026-10-26', '2026-09-30', 'HONORÁRIOS MENSAIS', 650, { descricao: 'Venda 900000052 / NFS-e:4502 - RPS:4502' }),
  P('2026-11-25', '2025-12-31', 'HONORÁRIOS MENSAIS', 180, { descricao: '4/4 - Venda 900000050 4/4' }),
  P('2026-11-25', '2026-11-05', 'HONORÁRIO ADICIONAL ANUAL', 650, { descricao: 'Venda 900000053' }),
  P('2026-11-25', '2026-10-31', 'HONORÁRIOS MENSAIS', 650, { descricao: 'Venda 900000054 / NFS-e:4588 - RPS:4588' }),
  P('2026-11-30', '2026-07-28', 'SERVIÇOS EXTRAS', 300, { descricao: '3/3 - Venda 900000055 3/3', status: 'PENDING' }),
  P('2026-11-30', '2026-07-28', 'SERVIÇOS EXTRAS', 300, { descricao: '2/3 - Venda 900000055 2/3', pago: 100, nao_pago: 200, status: 'PARTIAL' }),
  P('2026-12-10', '2026-11-30', 'HONORÁRIOS MENSAIS', 650, { descricao: 'Venda 900000056 / NFS-e:77 - RPS:2203', status: 'PENDING' }),
  P('2027-01-12', '2026-12-31', 'HONORÁRIOS MENSAIS', 650, { descricao: 'Venda', status: 'PENDING' }),
  P('2027-02-10', '2027-01-31', 'HONORÁRIOS MENSAIS', 650, { descricao: 'Venda', status: 'PENDING' }),
  P('2026-10-15', '2026-09-30', 'HONORÁRIOS MENSAIS', 650, { status: 'LOST' }),
  P('2026-08-31', '2026-07-31', 'HONORÁRIOS MENSAIS', 650, { pago: 650, nao_pago: 0, status: 'ACQUITTED' }),
];

console.log('O que entra na relação (o que venceu até o término):');
const { dentro, depois } = D.separarParcelas(ABERTAS, '2026-11-30');
chk('até o término, inclusive o dia; sem a perdida e sem a paga', dentro.length === 9 && dentro.every(p => p.data_vencimento <= '2026-11-30') && !dentro.some(p => p.status === 'LOST' || p.nao_pago === 0), dentro.length);
chk('o que vence depois fica fora (o dezembro e os do contrato)', depois.length === 3 && depois.every(p => p.data_vencimento > '2026-11-30'));
const itens = D.itensDoDistrato(dentro);
const linhas = D.linhasDoDistrato(itens);
const ref = linhas.map(l => [D.dataBR(l.vencimento), l.referente, D.reais(l.valor)]);
chk('uma linha por vencimento, na ordem', ref.length === 4 && ref.map(r => r[0]).join() === '25/09/2026,26/10/2026,25/11/2026,30/11/2026', ref);
chk('a mensalidade com a NFS-e antes da parcela do parcelamento', ref[0][1] === 'Honorários de 08/2026 (NFS-e nº 4411) e parcela 2/4 do parcelamento dos honorários de 12/2025' && ref[0][2] === '830,00', ref[0]);
chk('a mensalidade, a parcela e o adicional, nessa ordem', ref[2][1] === 'Honorários de 10/2026 (NFS-e nº 4588), parcela 4/4 do parcelamento dos honorários de 12/2025 e honorário adicional anual de 2026' && ref[2][2] === '1.480,00', ref[2]);
chk('a paga em parte entra pelo saldo, e a de número menor vem antes', ref[3][1] === 'Saldo da parcela 2/3 dos serviços extraordinários faturados em 28/07/2026 e parcela 3/3 dos serviços extraordinários faturados em 28/07/2026' && ref[3][2] === '500,00', ref[3]);
chk('o total', D.totalDasLinhas(linhas) === 364000, D.totalDasLinhas(linhas));
const juntas = D.itensDoDistrato([P('2026-11-30', '2026-07-28', 'SERVIÇOS EXTRAS', 100, { descricao: '2/3 - Venda 900000077 2/3' }), P('2026-11-30', '2026-07-28', 'SERVIÇOS EXTRAS', 100, { descricao: '3/3 - Venda 900000077 3/3 / NFS-e:843' })]);
chk('as parcelas da mesma venda no mesmo vencimento viram um item só', juntas.length === 1 && juntas[0].texto === 'parcelas 2/3 e 3/3 dos serviços extraordinários faturados em 28/07/2026 (NFS-e nº 843)' && juntas[0].valor === 20000, juntas);
chk('os outros tipos: o acordo, a declaração do IRPF, o reembolso',
  D.itensDoDistrato([P('2026-10-10', '2026-03-31', 'RENEGOCIAÇÕES', 100, { descricao: '1/5 - Venda 900000078 1/5' })])[0].texto === 'parcela 1/5 do acordo dos honorários de 03/2026'
  && D.itensDoDistrato([P('2026-05-29', '2026-05-29', 'IRPF ', 300)])[0].texto === 'declaração do IRPF faturada em 29/05/2026'
  && D.itensDoDistrato([P('2026-06-10', '2026-06-01', 'Repasse de Clientes', 50)])[0].texto.startsWith('reembolso de valores pagos pela CONTRATADA'));
chk('a linha sem valor não entra; o texto do item com maiúscula no meio vira minúscula, a sigla fica',
  D.linhasDoDistrato([{ vencimento: '2026-10-10', texto: 'Honorários de 09/2026', valor: 100 }, { vencimento: '2026-10-10', texto: 'NFS-e avulsa', valor: 100 }, { vencimento: '2026-10-11', texto: 'x', valor: 0 }])
    .map(l => l.referente).join('|') === 'Honorários de 09/2026 e NFS-e avulsa');

console.log('O que fica fora, depois do término:');
const dep = D.depoisDoTermino(depois, '2026-11-30');
chk('o serviço até o término que vence depois: segue devido (cláusula 4.2)', dep.devidos.length === 1 && dep.devidos[0].texto === 'honorários de 11/2026 (NFS-e nº 77)' && dep.devidos[0].vencimento === '2026-12-10', dep.devidos);
chk('a competência depois do término: o contrato que segue ativo no Conta Azul', dep.contrato.quantas === 2 && dep.contrato.total === 130000 && dep.contrato.ate === '2027-02-10', dep.contrato);
chk('nada depois: zero', D.depoisDoTermino([], '2026-11-30').contrato.quantas === 0 && D.depoisDoTermino(null, '2026-11-30').devidos.length === 0);

console.log('Quem é a empresa no Conta Azul:');
chk('os nomes que comparam: sem acento, LTDA, FILIAL e números, sem repetir', JSON.stringify(D.basesDoCliente(['PADARIA EXEMPLO LTDA', 'PADARIA EXEMPLO LTDA (FILIAL 01)', 'AB', null])) === '["PADARIA EXEMPLO"]', D.basesDoCliente(['PADARIA EXEMPLO LTDA', 'PADARIA EXEMPLO LTDA (FILIAL 01)', 'AB', null]));
const CAND = [{ id: 'p1', nome: 'PADARIA EXEMPLO LTDA' }, { id: 'p2', nome: 'PADARIA EXEMPLO LTDA' }, { id: 'p3', nome: 'GRUPO SINAL MONITORAMENTO' },
  { id: 'p4', nome: 'MARIA T. DE SOUZA LIMA' }, { id: 'p5', nome: 'OUTRA EMPRESA LTDA' }, { id: 'p1', nome: 'PADARIA EXEMPLO LTDA' }];
chk('pela razão social, sem LTDA nem FILIAL (uma vez cada id)', D.pessoasDoCliente(CAND, ['PADARIA EXEMPLO LTDA (FILIAL 01)']).map(p => p.id).join() === 'p1,p2');
chk('pelo começo do nome, de 8 letras ou mais (a regra do vigia: a janela mostra quem entrou, pra desmarcar)', D.pessoasDoCliente([{ id: 'p7', nome: 'PADARIA EXEMPLO' }, { id: 'p8', nome: 'PADARIA' }], ['PADARIA EXEMPLO E CONFEITARIA LTDA']).map(p => p.id).join() === 'p7');
chk('pelo fantasia', D.pessoasDoCliente(CAND, ['SINAL SEGURANCA LTDA', 'GRUPO SINAL MONITORAMENTO']).map(p => p.id).join() === 'p3');
chk('pelo sobrenome com o primeiro nome pela inicial (a regra do vigia)', D.pessoasDoCliente(CAND, ['MARIA TEREZA DE SOUZA LIMA']).map(p => p.id).join() === 'p4');
chk('o nome parecido não puxa outra empresa', D.pessoasDoCliente(CAND, ['EXEMPLO PADARIA LTDA']).length === 0 && D.pessoasDoCliente(CAND, ['EMPRESA DO VALE LTDA']).length === 0);
const PESSOAS = D.pessoasDasParcelas(ABERTAS.concat([P('2026-10-10', '2026-09-30', 'HONORÁRIOS MENSAIS', 100, { fornecedor_cliente_id: 'p9', fornecedor_cliente_nome: 'JOÃO DA OFICINA' })]));
chk('as pessoas com algo em aberto, pelo nome: quantas e quanto (sem a perdida e a paga)', PESSOAS.length === 2 && PESSOAS[0].id === 'p9' && PESSOAS[1].id === 'p1' && PESSOAS[1].abertas === 12 && PESSOAS[1].total === 559000, PESSOAS);
chk('procurar outra pessoa: sem acento, todas as palavras', D.acharPessoas(PESSOAS, 'joao oficina').map(p => p.id).join() === 'p9' && D.acharPessoas(PESSOAS, 'oficina joão').length === 1
  && D.acharPessoas(PESSOAS, 'exemplo joao').length === 0 && D.acharPessoas(PESSOAS, '  ').length === 0);

console.log('As partes:');
chk('o tratamento pelo primeiro nome', ['MARIA', 'Aline', 'ISABEL', 'ESTER', 'RAQUEL', 'beatriz'].every(n => D.tratamentoPeloNome(n + ' DE TESTE') === 'f')
  && ['JOÃO', 'Eduardo', 'LUCA', 'JOSUÉ', 'ANDRÉ', 'Jorge'].every(n => D.tratamentoPeloNome(n + ' DE TESTE') === 'm'), ['MARIA', 'Aline', 'ISABEL', 'ESTER', 'RAQUEL', 'beatriz', 'JOÃO', 'Eduardo', 'LUCA', 'JOSUÉ', 'ANDRÉ', 'Jorge'].map(D.tratamentoPeloNome));
chk('o titular do MEI pelo nome da empresa (sem a raiz e o CPF)', D.titularDoNome('12.345.678 FULANO DE TESTE 52998224725') === 'FULANO DE TESTE' && D.titularDoNome('FULANO DE TESTE') === 'FULANO DE TESTE');
chk('e sem o ME ou o EPP do fim do nome antigo (22/12/2026)', D.titularDoNome('FULANO DE TESTE ME') === 'FULANO DE TESTE' && D.titularDoNome('FULANO DE TESTE - EPP') === 'FULANO DE TESTE' && D.titularDoNome('FULANO DE TESTE - ME.') === 'FULANO DE TESTE' && D.titularDoNome('TESTEME') === 'TESTEME' && D.titularDoNome('FULANO TESTEME') === 'FULANO TESTEME');
chk('o empresário individual pelo nome da natureza e pelo código, com e sem o traço', ['Empresário (Individual)', '213-5 - Empresário (Individual)', '2135', '213-5'].every(n => D.ehEmpresarioIndividual({ natureza_juridica: n })) && D.ehEmpresarioIndividual({ regime_tributario: 'MEI' }) && !['206-2', '2062', 'Sociedade Empresária Limitada', '', null].some(n => D.ehEmpresarioIndividual({ natureza_juridica: n, regime_tributario: 'Simples Nacional' })));
chk('o CPF do fim do nome, só o que confere', D.cpfDoNome('12.345.678 FULANO DE TESTE 52998224725') === '529.982.247-25' && D.cpfDoNome('FULANO 52998224724') === '' && D.cpfDoNome('FULANO 11111111111') === '' && D.cpfDoNome('FULANO') === '');
const QSA = D.assinantesDaReceita([{ nome_socio: 'BELTRANA DE TESTE', qualificacao_socio: 'Sócio' }, { nome_socio: ' FULANO  DE TESTE ', qualificacao_socio: '49-Sócio-Administrador' }, { nome_socio: '' }, null]);
chk('o quadro de sócios da Receita: o administrador primeiro, o nome limpo, o tratamento', QSA.length === 2 && QSA[0].nome === 'FULANO DE TESTE' && QSA[0].papel === 'administrador' && QSA[1].papel === 'socio' && QSA[1].tratamento === 'f', QSA);
chk('o titular no quadro', D.assinantesDaReceita([{ nome_socio: 'FULANO', qualificacao_socio: 'Titular Pessoa Física Residente ou Domiciliado no Brasil' }])[0].papel === 'titular');
chk('o empresário individual: o MEI ou a natureza', D.ehEmpresarioIndividual({ regime_tributario: 'MEI' }) && D.ehEmpresarioIndividual({ natureza_juridica: '213-5 - Empresário (Individual)' }) && !D.ehEmpresarioIndividual({ natureza_juridica: 'Sociedade Empresária Limitada' }));
chk('o endereço e o CEP', D.enderecoDaEmpresa({ logradouro: 'Rua das Flores', numero: '10', complemento: 'Sala 2', bairro: 'Centro' }) === 'Rua das Flores, 10, Sala 2, Centro'
  && D.enderecoDaEmpresa({ logradouro: 'Rua Sem Número', bairro: 'Centro' }) === 'Rua Sem Número, s/n, Centro' && D.cepFormatado('95660000') === '95660-000' && D.cepFormatado('123') === '');
chk('os órgãos das pendências, na ordem da Receita e da PGFN', D.juntar(D.orgaosDasPendencias([{ orgao: 'PGFN' }, { orgao: 'Receita' }, { orgao: 'Receita' }])) === 'na Receita Federal e na Procuradoria-Geral da Fazenda Nacional'
  && D.orgaosDasPendencias(null).length === 0);
chk('a exclusão do Simples: o último dia vira o dia 1º seguinte, o dia 1º fica, outra data não vale', D.inicioDaExclusao('2026-12-31', '2026-11-30') === '2027-01-01'
  && D.inicioDaExclusao('2027-01-01', '2026-11-30') === '2027-01-01' && D.inicioDaExclusao('2026-12-15', '2026-11-30') === '' && D.inicioDaExclusao('2026-02-28', '2026-01-31') === '2026-03-01');
chk('a exclusão que começa até o término não entra; a que começa no dia seguinte, sim', D.inicioDaExclusao('2026-10-31', '2026-11-30') === '' && D.inicioDaExclusao('2026-11-30', '2026-12-01') === ''
  && D.inicioDaExclusao('2026-11-30', '2026-11-30') === '2026-12-01' && D.inicioDaExclusao(null, '2026-11-30') === '');

console.log('O que o distrato precisa pra sair:');
const EMP = { nome: 'PADARIA EXEMPLO LTDA', cnpj: '12.345.678/0001-95', endereco: 'Rua das Flores, 10, Centro', cidade: 'Cidade de Teste', uf: 'RS', cep: '95660-000' };
const ASS = [{ nome: 'FULANO DE TESTE', cpf: '529.982.247-25', tratamento: 'm', papel: 'administrador' }];
const BASE = { empresa: EMP, inicio: '2025-01-07', termino: '2026-11-30', data: '2026-11-30', motivo: 'pagamento', regime: 'Simples Nacional', assinantes: ASS, linhas };
chk('completo: pode sair', D.problemaDoDistrato(BASE) === '');
chk('sem o município', /município/.test(D.problemaDoDistrato({ ...BASE, empresa: { ...EMP, cidade: '' } })));
chk('sem o CNPJ (a pessoa jurídica)', /CNPJ/.test(D.problemaDoDistrato({ ...BASE, empresa: { ...EMP, cnpj: '' } })));
chk('sem o término, e o início depois dele', /término/.test(D.problemaDoDistrato({ ...BASE, termino: '' })) && /depois do término/.test(D.problemaDoDistrato({ ...BASE, inicio: '2026-12-01' })));
chk('sem a data do documento', /data do documento/.test(D.problemaDoDistrato({ ...BASE, data: '2026-02-30' })));
chk('sem quem assina, e o CPF pela metade', /quem assina/.test(D.problemaDoDistrato({ ...BASE, assinantes: [{ nome: '  ' }] })) && /11 dígitos/.test(D.problemaDoDistrato({ ...BASE, assinantes: [{ nome: 'X', cpf: '123.456' }] })));
chk('a linha sem o texto ou sem o valor', /a que se refere/.test(D.problemaDoDistrato({ ...BASE, linhas: [{ vencimento: '2026-10-10', referente: ' ', valor: 100 }] }))
  && /valor/.test(D.problemaDoDistrato({ ...BASE, linhas: [{ vencimento: '2026-10-10', referente: 'x', valor: 0 }] })));

console.log('O texto:');
const todos = doc => [doc.titulo, ...doc.partes.map(p => p.rotulo + ' ' + p.texto), doc.preambulo, ...doc.secoes.flatMap(s => [s.titulo, ...s.itens.map(i => (typeof i === 'string' ? i : JSON.stringify(i)))]), doc.fecho, doc.localData, ...doc.assinaturas.map(a => a.nome + ' ' + a.sub)].join('\n');
const dc = D.documentoDoDistrato({ ...BASE, estabelecimentos: ['12.345.678/0002-76'], matriz: true, solidarios: true,
  assinantes: [...ASS, { nome: 'BELTRANA DE TESTE', cpf: '', tratamento: 'f', papel: 'socio' }],
  pendencias: { em: '2026-11-03', orgaos: ['na Receita Federal', 'na Procuradoria-Geral da Fazenda Nacional'], exclusao: '2027-01-01' } });
const t = todos(dc);
chk('a contratante, com o sócio administrador e o CPF', dc.partes[0].texto === 'PADARIA EXEMPLO LTDA, com sede na Rua das Flores, 10, Centro, no município de Cidade de Teste/RS, CEP 95660-000, inscrita no CNPJ sob o nº 12.345.678/0001-95, neste ato representada por seu sócio administrador, Sr. FULANO DE TESTE, inscrito no CPF sob o nº 529.982.247-25.', dc.partes[0].texto);
chk('a contratada, o escritório com o endereço novo', dc.partes[1].texto.startsWith('DIEGO REIS CONTABILIDADE LTDA, CNPJ 19.208.576/0001-77') && dc.partes[1].texto.includes('Rua Doze de Maio, 483, Sala nº 2'));
chk('o início dos serviços no preâmbulo', dc.preambulo.includes('cujos serviços tiveram início em 07/01/2025'));
chk('1.1 a matriz e a filial, com o término; 1.2 a falta de pagamento', t.includes('1.1 As partes resolvem, de comum acordo, encerrar o Contrato de Prestação de Serviços Contábeis, que abrange a matriz e a filial da CONTRATANTE (CNPJ nº 12.345.678/0002-76), com término da prestação dos serviços em 30/11/2026.')
  && t.includes('1.2 O encerramento decorre da falta de pagamento dos honorários listados na cláusula 4ª.'));
chk('2.1 e 2.2: a competência do término com o escritório, a seguinte com o novo, a DEFIS do Simples', t.includes('as obrigações acessórias da competência novembro de 2026 cujo prazo de entrega termine depois de 30/11/2026')
  && t.includes('2.2 A partir da competência dezembro de 2026') && t.includes('como a DEFIS do ano-calendário de 2026'));
chk('2.4 as pendências e a exclusão do Simples, com quem cuida', t.includes('2.4 A CONTRATANTE declara estar ciente de que constam em seu nome pendências na Receita Federal e na Procuradoria-Geral da Fazenda Nacional, conforme o relatório de situação fiscal de 03/11/2026, e da sua exclusão do Simples Nacional a partir de 01/01/2027. A regularização dessas pendências, o acompanhamento da exclusão, inclusive eventual contestação, e as obrigações do regime tributário seguinte cabem à CONTRATANTE e ao profissional por ela contratado.'));
chk('4.1 o total por extenso e a tabela; 4.2 não dá quitação do resto', t.includes('4.1 A CONTRATANTE reconhece dever à CONTRATADA R$ 3.640,00 (três mil seiscentos e quarenta reais)')
  && dc.secoes[3].itens[1].tabela.linhas.length === 4 && dc.secoes[3].itens[1].tabela.total === '3.640,00'
  && t.includes('4.2 A relação acima traz os valores vencidos até 30/11/2026. Ela não dá quitação de outros valores devidos'));
chk('o dezembro e o contrato não aparecem', !t.includes('10/12/2026') && !t.includes('12/01/2027') && !t.includes('11/2026 (NFS-e nº 77)'));
chk('4.5 os dois sócios como devedores solidários; 4.6 o título executivo', t.includes('4.5 Assinam este distrato, como devedores solidários e principais pagadores dos valores desta cláusula, os sócios da CONTRATANTE, FULANO DE TESTE e BELTRANA DE TESTE.')
  && t.includes('4.6 Assinado eletronicamente, este distrato vale como título executivo extrajudicial'));
chk('o foro, o fecho e a data', t.includes('5.1 Fica eleito o foro da Comarca de Três Coroas/RS') && dc.localData === 'Três Coroas, 30 de Novembro de 2026.');
chk('as assinaturas: o escritório, quem assina pela empresa e por si, e a sócia', dc.assinaturas.length === 3 && dc.assinaturas[0].nome === 'DIEGO REIS CONTABILIDADE LTDA'
  && dc.assinaturas[1].sub === 'Por PADARIA EXEMPLO LTDA (CONTRATANTE) e por si, como devedor solidário' && dc.assinaturas[2].sub === 'Sócia da CONTRATANTE, como devedora solidária', dc.assinaturas);
chk('nada de travessão (a fonte padrão do jsPDF não tem)', !/[—–]/.test(t));

const dd2 = todos(D.documentoDoDistrato({ ...BASE, assinantes: [{ nome: 'MARIA DE TESTE', tratamento: 'f', papel: 'administrador' }, { nome: 'ANA DE TESTE', tratamento: 'f', papel: 'socio' }], solidarios: true }));
chk('duas sócias: devedoras solidárias, sem o CPF quando não tem', dd2.includes('representada por sua sócia administradora, Sra. MARIA DE TESTE.') && dd2.includes('como devedoras solidárias e principais pagadoras dos valores desta cláusula, as sócias da CONTRATANTE, MARIA DE TESTE e ANA DE TESTE.'));
const dd3 = todos(D.documentoDoDistrato({ ...BASE, regime: 'MEI', assinantes: [{ nome: 'FULANO DE TESTE', tratamento: 'm', papel: 'titular' }], solidarios: true }));
chk('o MEI: o titular, a DASN-SIMEI do ano seguinte', dd3.includes('representada por seu titular, Sr. FULANO DE TESTE.') && dd3.includes('a declaração anual do MEI (DASN-SIMEI) do ano-calendário de 2026')
  && dd3.includes('4.5 Assina este distrato, como devedor solidário e principal pagador dos valores desta cláusula, o titular da CONTRATANTE, FULANO DE TESTE.'));
const dd4 = todos(D.documentoDoDistrato({ ...BASE, regime: 'Lucro Presumido', termino: '2026-09-30', data: '2026-09-30', solidarios: false, linhas: [] }));
chk('o Presumido: o IRPJ e a CSLL do trimestre seguinte e a ECF', dd4.includes('como o IRPJ e a CSLL do 4º trimestre de 2026 e a ECF do ano-calendário de 2026'));
chk('sem a relação: não diz que nada está em aberto, não dá quitação de nada', dd4.includes('4.1 Este distrato não dá quitação de valores devidos pelos serviços prestados até o encerramento') && !dd4.includes('não há honorários') && !dd4.includes('4.5') && !dd4.includes('devedor solidário'));
chk('sem a relação, o motivo da falta de pagamento não cita a cláusula 4ª', dd4.includes('1.2 O encerramento decorre da falta de pagamento dos honorários.'));
const dd5 = todos(D.documentoDoDistrato({ ...BASE, motivo: 'pedido', entregues: 'por e-mail, o certificado digital e os atos societários.', estabelecimentos: ['12.345.678/0001-95'], matriz: false, pendencias: { orgaos: ['na Receita Federal'] } }));
chk('o pedido do cliente, o que já foi encaminhado e a filial que abrange o outro estabelecimento', dd5.includes('1.2 O encerramento decorre de pedido da CONTRATANTE.')
  && dd5.includes('3.1 A CONTRATADA já encaminhou à CONTRATANTE por e-mail, o certificado digital e os atos societários. Os demais documentos')
  && dd5.includes('que abrange também o outro estabelecimento da CONTRATANTE (CNPJ nº 12.345.678/0001-95)'));
chk('2.4 só com as pendências (sem o relatório)', dd5.includes('2.4 A CONTRATANTE declara estar ciente de que constam em seu nome pendências na Receita Federal. A regularização dessas pendências cabe à CONTRATANTE'));
const dd6 = todos(D.documentoDoDistrato({ ...BASE, motivo: 'nenhum', pendencias: { exclusao: '2027-01-01' } }));
chk('2.4 só com a exclusão; sem o motivo', dd6.includes('2.4 A CONTRATANTE declara estar ciente da sua exclusão do Simples Nacional a partir de 01/01/2027. O acompanhamento da exclusão, inclusive eventual contestação, e as obrigações do regime tributário seguinte cabem') && !dd6.includes('1.2'));
const dd7 = D.documentoDoDistrato({ ...BASE, empresa: { nome: 'FULANA DE TESTE', pf: true, cpf: '529.982.247-25', endereco: 'Rua das Flores, 10, Centro', cidade: 'Cidade de Teste', uf: 'RS' }, regime: '', assinantes: [{ nome: 'FULANA DE TESTE', tratamento: 'f', papel: 'titular' }], solidarios: true });
chk('a pessoa física: residente, sem devedor solidário, assina como CONTRATANTE', dd7.partes[0].texto === 'FULANA DE TESTE, inscrita no CPF sob o nº 529.982.247-25, residente na Rua das Flores, 10, Centro, no município de Cidade de Teste/RS.'
  && !todos(dd7).includes('devedor') && dd7.assinaturas[1].sub === 'CONTRATANTE' && todos(dd7).includes('inclusive as declarações anuais que abranjam meses posteriores a 30/11/2026.'), dd7.partes[0].texto);
chk('o nome do arquivo, sem o que o Windows recusa', D.nomeDoArquivo('EMPRESA: A/B "TESTE"') === 'Distrato - EMPRESA A B TESTE .pdf'.replace(' .pdf', '.pdf'));

console.log('O PDF (com um jsPDF de mentira):');
const chamadas = [];
class Doc {
  constructor(o) { this.o = o; this.paginas = 1; this.atual = 1; chamadas.length = 0; }
  text(s, x, y, o) { chamadas.push({ t: 'text', s: String(s), x, y, pag: this.atual, o }); return this; }
  splitTextToSize(s, w) { const palavras = String(s).split(' '); const linhas = []; let l = ''; const cabe = Math.max(10, Math.floor(w / 4.6)); palavras.forEach(p => { if ((l + ' ' + p).trim().length > cabe && l) { linhas.push(l); l = p; } else l = (l + ' ' + p).trim(); }); if (l) linhas.push(l); return linhas; }
  getTextWidth(s) { return String(s).length * 4.6; }
  addPage() { this.paginas++; this.atual = this.paginas; return this; }
  getNumberOfPages() { return this.paginas; }
  setPage(n) { this.atual = n; return this; }
  rect(x, y, w, h) { chamadas.push({ t: 'rect', x, y, w, h, pag: this.atual }); return this; }
  line() { return this; }
}
for (const m of ['setFont', 'setFontSize', 'setTextColor', 'setDrawColor', 'setFillColor', 'setLineWidth']) Doc.prototype[m] = function () { return this; };
const pdf = distratoPdf(dc, Doc);
const textos = chamadas.filter(c => c.t === 'text');
chk('o jsPDF em A4 e pontos', pdf.o && pdf.o.format === 'a4' && pdf.o.unit === 'pt');
chk('o título, as cláusulas, a tabela e as assinaturas', ['DISTRATO DO CONTRATO DE PRESTAÇÃO DE SERVIÇOS CONTÁBEIS', 'CONTRATANTE:', 'Vencimento', 'Referente a', 'Valor (R$)', 'Total', '3.640,00', 'DIEGO REIS CONTABILIDADE LTDA', 'BELTRANA DE TESTE']
  .every(s => textos.some(c => c.s === s)), textos.length);
chk('a linha da tabela com o vencimento e o valor', textos.some(c => c.s === '25/09/2026') && textos.some(c => c.s === '1.480,00'));
chk('nada sai do papel: tudo entre a margem de cima e o rodapé', textos.filter(c => !/Macedo & Reis|Rua Doze|atendimento@|Página/.test(c.s)).every(c => c.y >= PAGINA.TOPO - 1 && c.y <= PAGINA.FUNDO + 6), textos.filter(c => c.y > PAGINA.FUNDO + 6).map(c => c.s.slice(0, 30)));
chk('o rodapé e o número da página em todas', pdf.paginas >= 2 && [...Array(pdf.paginas).keys()].every(i => textos.some(c => c.pag === i + 1 && c.s === `Página ${i + 1} de ${pdf.paginas}`)));
const tit4 = textos.find(c => c.s === '4. DOS HONORÁRIOS EM ABERTO'), cab = textos.find(c => c.s === 'Vencimento');
chk('o título da seção 4 na mesma página do começo da tabela', tit4 && cab && tit4.pag === cab.pag, [tit4 && tit4.pag, cab && cab.pag]);
chk('nenhum texto com travessão', !textos.some(c => /[—–]/.test(c.s)));
const curto = distratoPdf(D.documentoDoDistrato({ ...BASE, linhas: [] }), Doc);
chk('sem a relação, sem tabela', !chamadas.some(c => c.t === 'text' && c.s === 'Vencimento') && curto.paginas >= 1);

console.log(falhas ? `\n${falhas} falha(s)` : '\ntudo certo');
process.exit(falhas ? 1 : 0);
