// A empresa que é sócia de outra empresa (assets/js/socio-empresa.js, 23/12/2026): quem é empresa no quadro de sócios
// (pelo CNPJ ou, sem documento, pelo nome), quem assina, o que muda (o e-BEF e o Simples), o campo do documento, que
// aceita o CPF e o CNPJ, e o quadro da Receita com o CNPJ da sócia. Pessoas, empresas e CNPJs inventados.
// Rodar com: node tests/socio-empresa.test.mjs
import { cnpjDoSocio, documentoParaGravar, empresasSocias, impedeOSimples, MANUAL_EBEF, mascaraDoDocumento, oQueMuda, problemaDoDocumento, socioEhEmpresa, sociosQueAssinam } from '../assets/js/socio-empresa.js';
import { sociosDoQsa } from '../assets/js/cadastro-faltas.js';

let falhas = 0;
const igual = (nome, a, b) => { const c = JSON.stringify(a) === JSON.stringify(b); if (!c) falhas++; console.log((c ? '  ✓ ' : '  ✗ ') + nome + (c ? '' : ' → ' + JSON.stringify(a))); };
const chk = (nome, cond, extra) => { if (!cond) falhas++; console.log((cond ? '  ✓ ' : '  ✗ ') + nome + (!cond && extra !== undefined ? ' → ' + JSON.stringify(extra) : '')); };

console.log('Quem é empresa no quadro:');
const PESSOA = { nome: 'ZULMIRA INVENTADA', cpf: '00000000191' }, SEM_DOC = { nome: 'NOEMIA INVENTADA' };
const SOCIA = { nome: 'PARTICIPAÇÕES INVENTADAS LTDA', cpf: '11222333000181' }, LETRAS = { nome: 'INVENTADA COM LETRA LTDA', cpf: '12ABC34501DE35' };
igual('o CNPJ, com números ou com letras; o CPF e o sem documento, nada', [SOCIA, LETRAS, PESSOA, SEM_DOC, null].map(cnpjDoSocio), ['11222333000181', '12ABC34501DE35', '', '', '']);
igual('o CNPJ com pontuação sai limpo', cnpjDoSocio({ cpf: '11.222.333/0001-81' }), '11222333000181');
for (const [nome, eh] of [['HOLDING INVENTADA LTDA', true], ['HOLDING INVENTADA LTDA.', true], ['INVENTADA S/A', true], ['INVENTADA S.A.', true], ['INVENTADA EIRELI', true],
  ['ZULMIRA INVENTADA', false], ['ANA LTDAVA', false], ['MARINA S A', false], ['', false]]) chk(`sem documento, "${nome}" ${eh ? 'é' : 'não é'} empresa`, socioEhEmpresa({ nome }) === eh);
chk('com o CPF, o nome não decide', !socioEhEmpresa({ nome: 'APELIDO LTDA', cpf: '00000000191' }));
igual('as empresas do quadro, com o nome e o CNPJ', empresasSocias([PESSOA, SOCIA, { nome: ' HOLDING INVENTADA LTDA ' }]), [{ nome: 'PARTICIPAÇÕES INVENTADAS LTDA', cnpj: '11222333000181' }, { nome: 'HOLDING INVENTADA LTDA', cnpj: '' }]);
igual('sem quadro, nenhuma', [empresasSocias(null), empresasSocias([])], [[], []]);
igual('quem assina é gente; só com empresa, ela fica', [sociosQueAssinam([SOCIA, PESSOA]), sociosQueAssinam([SOCIA]), sociosQueAssinam([]), sociosQueAssinam(null)], [[PESSOA], [SOCIA], [], []]);

console.log('O que muda:');
igual('no Simples e no MEI, o impedimento; nos outros e sem regime, não', ['Simples Nacional', 'MEI', 'Lucro Presumido', 'Lucro Real', null].map(impedeOSimples), [true, true, false, false, false]);
const EBEF = 'O e-BEF, o formulário dos beneficiários finais, é obrigatório, qualquer que seja o faturamento, e vence todo ano em 31/12.';
igual('no Simples, as duas coisas', oQueMuda('Simples Nacional'), [EBEF, 'E, no Simples, empresa sócia impede a opção (LC 123, art. 3º, § 4º, I): confira.']);
igual('no Presumido e sem regime, só o e-BEF', [oQueMuda('Lucro Presumido'), oQueMuda(null)], [[EBEF], [EBEF]]);
chk('o manual é o da Receita', /^https:\/\/www\.gov\.br\/receitafederal\//.test(MANUAL_EBEF));

console.log('O campo do documento:');
const digitar = txt => { let v = ''; for (const ch of txt) v = mascaraDoDocumento(v + ch); return v; };   // tecla por tecla, como no campo
igual('o CPF, tecla por tecla', digitar('00000000191'), '000.000.001-91');
igual('o CNPJ, tecla por tecla (até 23/12/2026, cortava em 11 números)', digitar('11222333000181'), '11.222.333/0001-81');
igual('o CNPJ com letras', digitar('12abc34501de35'), '12.ABC.345/01DE-35');
igual('colado com pontuação ou com o nome na frente', ['CPF: 000.000.001-91', 'CNPJ 11.222.333/0001-81', '11.222.333/0001-81'].map(mascaraDoDocumento), ['000.000.001-91', '11.222.333/0001-81', '11.222.333/0001-81']);
igual('vazio', [mascaraDoDocumento(''), mascaraDoDocumento(null)], ['', '']);
igual('o que grava', ['000.000.001-91', '11.222.333/0001-81', '12.ABC.345/01DE-35', '', null].map(documentoParaGravar), ['00000000191', '11222333000181', '12ABC34501DE35', null, null]);
igual('abrir e salvar sem mexer devolve o mesmo documento', ['00000000191', '11222333000181', '12ABC34501DE35'].map(d => documentoParaGravar(mascaraDoDocumento(d))), ['00000000191', '11222333000181', '12ABC34501DE35']);
igual('o que passou do CPF e não chegou no CNPJ não grava, com o porquê', ['', '000.000.001-91', '11.222.333/0001-81', '12.ABC.345/01DE-35'].map(problemaDoDocumento), ['', '', '', '']);
chk('com 12, a frase diz quantos', problemaDoDocumento('00.000.000/1912') === 'O documento está com 12 posições: o CPF tem 11 números, e o CNPJ, 14 posições.', problemaDoDocumento('00.000.000/1912'));
chk('a letra sozinha também não passa', problemaDoDocumento('12.ABC') !== '');

console.log('O quadro da Receita:');
const QSA = [{ nome_socio: 'ZULMIRA INVENTADA', qualificacao_socio: 'Sócio-Administrador', cnpj_cpf_do_socio: '***000001**', identificador_de_socio: 2 },
  { nome_socio: 'PARTICIPAÇÕES INVENTADAS LTDA', qualificacao_socio: 'Sócio', cnpj_cpf_do_socio: '11222333000181', identificador_de_socio: 1 }];
igual('a sócia empresa vem com o CNPJ; a pessoa, sem documento', sociosDoQsa(QSA), [{ nome: 'ZULMIRA INVENTADA', qualificacao: 'Sócio-Administrador', eh_administrador: true },
  { nome: 'PARTICIPAÇÕES INVENTADAS LTDA', qualificacao: 'Sócio', eh_administrador: false, cpf: '11222333000181' }]);
igual('e é achada no quadro', empresasSocias(sociosDoQsa(QSA)), [{ nome: 'PARTICIPAÇÕES INVENTADAS LTDA', cnpj: '11222333000181' }]);

console.log(falhas ? `\n${falhas} falha(s).` : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
