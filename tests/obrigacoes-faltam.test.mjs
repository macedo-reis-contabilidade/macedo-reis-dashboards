// Quem falta em cada obrigação (assets/js/obrigacoes-faltam.js, 23/12/2026) — node tests/obrigacoes-faltam.test.mjs
// As empresas são inventadas.
import { quemFalta, sinaisDasEmpresas, regraDaObrigacao, regimeDaEmpresa, quemMaisCuida, nomeCurto, textoDaLista, menosMeses, mesBR, REGRAS } from '../assets/js/obrigacoes-faltam.js';

let falhas = 0;
const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) falhas++; };
const igual = (a, b, m) => { const x = JSON.stringify(a), y = JSON.stringify(b); ok(x === y, m + (x === y ? '' : `\n      veio    ${x}\n      esperava ${y}`)); };

console.log('os nomes das obrigações e os regimes');
const NOMES = { 'DASN-SIMEI - DECLARAÇÃO ANUAL MEI': 'DASN-SIMEI', PGDAS: 'PGDAS', 'DEFIS - DECLARAÇÃO DE INFORMAÇÕES SOCIOECONÔMICAS E FISCAIS': 'DEFIS', MIT: 'MIT', 'EFD CONTRIBUIÇÕES': 'EFD-Contribuições',
  'IRPJ E CSLL - TRIMESTRAL': 'IRPJ e CSLL', 'ECF - ESCRITURAÇÃO CONTABIL FISCAL': 'ECF', 'ECD - ESCRITURAÇÃO CONTÁBIL DIGITAL': 'ECD', 'EFD FISCAL ICMS/IPI': 'EFD ICMS/IPI', 'GIA - DÉBITO PRÓPRIO, ICMS ST E CRÉDITOS': 'GIA',
  'EFD REINF - MENSAL': 'EFD-Reinf', 'RECADASTRAMENTO SEFAZ RS - SIMPLES/MEI': 'Recadastramento', 'RECADASTRAMENTO SEFAZ RS - GERAIS': 'Recadastramento (gerais)' };
for (const [n, s] of Object.entries(NOMES)) igual(regraDaObrigacao(n)?.sigla, s, n.slice(0, 40));
for (const n of ['DEISS - TRES COROAS', 'GUIA DE IMPOSTOS - WHATS', 'SEDIF/DESTDA - SIMPLES NACIONAL', 'SITUAÇÃO FISCAL - FEDERAL', 'EMISSÃO DA GUIA DE PARCELAMENTO - MEI', 'RETENÇÕES FEDERAIS', '']) igual(regraDaObrigacao(n), null, 'sem regra: ' + (n || 'o nome vazio'));
ok(REGRAS.every(r => typeof r.texto() === 'string' && r.texto().length > 20 && !/undefined|\[object|null/.test(r.texto()) && /\.$/.test(r.texto())), 'toda regra tem a frase, inteira');
igual(['MEI', 'Simples Nacional', 'Lucro Presumido', 'Lucro Real', 'Imune', 'Isento', null, 'outro'].map(regimeDaEmpresa), ['MEI', 'SIMPLES NACIONAL', 'LUCRO PRESUMIDO', 'LUCRO REAL', 'IMUNE - ISENTA', 'IMUNE - ISENTA', '', ''], 'os regimes do cadastro');
igual([menosMeses('2026-12', 4), menosMeses('2026-02', 3), mesBR('2026-11')], ['2026-08', '2025-11', '11/2026'], 'os meses');

const cli = (id, nome, regime, doc = '', mais = {}) => ({ id, nome_principal: nome, documento: doc, regime_tributario: regime, tipo_pessoa: 'PJ', ...mais });
const cart = (id, saida = null) => ({ cliente_id: id, entrada: '2025-01-01', saida });
const obr = (id, nome, ativo = true) => ({ id, nome, ativo });
const vin = (cliente_id, obrigacao_id, ativo = true, responsavel = 'Thalia') => ({ cliente_id, obrigacao_id, ativo, responsavel });
const HOJE = '2026-12-23';
const falta = (o) => quemFalta({ obrigacoes: [], vinculos: [], clientes: [], carteira: [], hoje: HOJE, ...o });
const ids = l => (l || []).map(x => x.id + (x.marcada ? '' : '*'));

console.log('o regime, a carteira e o vínculo');
const meis = [cli('a', 'ABA', 'MEI'), cli('b', 'BEM', 'MEI'), cli('c', 'CEM', 'MEI'), cli('d', 'DEZ', 'MEI'), cli('e', 'EVA', 'MEI'), cli('s', 'SIM', 'Simples Nacional'), cli('p', 'PESSOA', 'MEI', '', { tipo_pessoa: 'PF' })];
const dasn = falta({ obrigacoes: [obr('o', 'DASN-SIMEI - DECLARAÇÃO ANUAL MEI')], clientes: meis, carteira: [cart('a'), cart('b'), cart('c', '2026-12-31'), cart('d', '2026-12-23'), cart('e'), cart('s'), cart('p')], vinculos: [vin('b', 'o'), vin('e', 'o', false)] });
igual(ids(dasn.get('o')), ['a', 'c*'], 'só o MEI de hoje sem o vínculo: a ligada, a desligada, a que saiu, a do Simples e a pessoa física ficam fora; a que sai vem desmarcada');
igual(dasn.get('o')[1].aviso, 'sai da carteira em 31/12/2026', 'o porquê da desmarcada');
igual(falta({ obrigacoes: [obr('o', 'DASN-SIMEI', false)], clientes: meis, carteira: [cart('a')] }).size, 0, 'a obrigação desligada não tem lista');
igual(falta({ obrigacoes: [obr('g', 'GUIA DE IMPOSTOS - WHATS')], clientes: meis, carteira: [cart('a')] }).size, 0, 'a obrigação sem regra não tem lista');

console.log('a matriz e a filial');
const rede = [cli('m', 'REDE', 'Lucro Presumido', '51.000.000/0001-51'), cli('f', 'REDE FILIAL', 'Lucro Presumido', '51000000000232'), cli('z', 'OUTRA', 'Lucro Presumido', '52000000000152')];
const mit = v => ids(falta({ obrigacoes: [obr('t', 'MIT')], clientes: rede, carteira: [cart('f'), cart('m'), cart('z')], vinculos: v }).get('t'));
igual(mit([]), ['z', 'm'], 'as duas sem o MIT: só a matriz');
igual(mit([vin('m', 't')]), ['z'], 'a matriz ligada entrega pela filial');
igual(mit([vin('m', 't', false)]), ['z', 'f'], 'a matriz desligada não entrega: fica a filial, que ninguém decidiu');
igual(ids(falta({ obrigacoes: [obr('t', 'MIT')], clientes: rede, carteira: [cart('f')], vinculos: [vin('m', 't')] }).get('t')), [], 'a matriz que não é da carteira, ligada, também entrega pela filial');
igual(ids(falta({ obrigacoes: [obr('i', 'EFD FISCAL ICMS/IPI')], clientes: rede, carteira: [cart('m'), cart('f')], vinculos: [vin('m', 'i')], sinais: sinaisDasEmpresas({ dominio: [{ cliente_id: 'f', competencia: '2026-11', receita_bruta: 9, receita_mercadorias: 9 }] }) }).get('i')), ['f'], 'a EFD ICMS/IPI é de cada estabelecimento');

console.log('o faturamento e a mercadoria');
const dom = [{ cliente_id: 'm', competencia: '2026-10', receita_bruta: '1200.50', receita_mercadorias: 0 }, { cliente_id: 'm', competencia: '2026-11', receita_bruta: 0, receita_mercadorias: 0 }, { cliente_id: 'z', competencia: '2026-11', receita_bruta: 0, receita_mercadorias: 0 }, { cliente_id: 'f', competencia: '2026-11', receita_bruta: null, receita_mercadorias: null }];
const s1 = sinaisDasEmpresas({ dominio: dom });
igual([[...s1.lidas], [...s1.faturou]], [['m', 'z'], ['m']], 'o vazio do Domínio não é zero');
const comMov = falta({ obrigacoes: [obr('t', 'MIT')], clientes: rede, carteira: [cart('m'), cart('z')], sinais: s1 }).get('t');
igual(ids(comMov), ['m', 'z*'], 'a que faturou num dos meses vem marcada; a sem faturamento, desmarcada');
const lojas = [cli('l1', 'LOJA', 'Simples Nacional'), cli('l2', 'SERVICOS', 'Simples Nacional'), cli('l3', 'COM IE', 'Simples Nacional', '', { inscricao_estadual: '141/0000001' }), cli('l4', 'IE ISENTA', 'Simples Nacional', '', { inscricao_estadual: 'ISENTO' }), cli('l5', 'MEI COM IE', 'MEI', '', { inscricao_estadual: '141/0000002' }), cli('l6', 'REAL', 'Lucro Real'), cli('l7', 'MUDOU DE REGIME', 'Lucro Real')];
const venda = ids => sinaisDasEmpresas({ dominio: ids.map(i => ({ cliente_id: i, competencia: '2026-11', receita_bruta: 10, receita_mercadorias: 10 })) });
const recad = falta({ obrigacoes: [obr('r1', 'RECADASTRAMENTO SEFAZ RS - SIMPLES/MEI'), obr('r2', 'RECADASTRAMENTO SEFAZ RS - GERAIS')], clientes: lojas, carteira: lojas.map(l => cart(l.id)), vinculos: [vin('l7', 'r1')], sinais: venda(['l1', 'l6', 'l7']) });
igual([ids(recad.get('r1')), ids(recad.get('r2'))], [['l3', 'l1'], ['l6']], 'o recadastramento: quem vende mercadoria ou tem a inscrição, cada uma na do seu regime; o MEI e a que já tem a outra, não');
igual(recad.get('r1').map(x => x.motivo), ['com inscrição estadual no cadastro', 'vendeu mercadoria em 11/2026'], 'o porquê de cada uma');

console.log('a retenção nas notas de serviço');
const nota = (cliente_id, tipo, mes, r) => ({ cliente_id, tipo, data_competencia: mes + '-10', data_emissao: mes + '-12', ret_inss: 0, ret_irrf: null, ret_pcc: null, ...r });
const s2 = sinaisDasEmpresas({ notas: [nota('l1', 'entrada', '2026-10', { ret_inss: 11 }), nota('l1', 'entrada', '2026-11', { ret_inss: '21.01' }), nota('l1', 'entrada', '2026-11', { ret_irrf: 5 }), nota('l2', 'entrada', '2026-11', { ret_pcc: 9 }),
  nota('l6', 'entrada', '2026-06', { ret_pcc: 9 }), nota('l3', 'saida', '2026-11', { ret_irrf: 4 }), nota('l4', 'saida', '2026-09', { ret_inss: 300 }), nota('l5', 'entrada', '2026-11', { ret_inss: 3 })] });
const reinf = falta({ obrigacoes: [obr('e', 'EFD REINF - MENSAL')], clientes: lojas, carteira: lojas.map(l => cart(l.id)), sinais: s2 }).get('e');
igual(ids(reinf), ['l4', 'l1', 'l6*'], 'quem reteve de prestador e quem teve o INSS retido; a retenção velha vem desmarcada; o PCC do Simples, o IR que o cliente reteve e o MEI, não');
igual(reinf.map(x => x.motivo), ['um cliente reteve INSS dela em 09/2026', 'reteve INSS e IR de prestador em 11/2026', 'reteve PIS, Cofins e CSLL de prestador em 06/2026'], 'o que foi retido e quando');

console.log('quem cuida e a lista copiada');
igual(falta({ obrigacoes: [obr('o', 'DASN-SIMEI')], clientes: [cli('a', 'NOEMIA BORDADOS 11122233344', 'MEI'), cli('b', '41.000.000 ZULMIRA DOCES', 'MEI')], carteira: [cart('a'), cart('b')] }).get('o').map(x => x.nome), ['NOEMIA BORDADOS', 'ZULMIRA DOCES'], 'o nome sem o CPF e o CNPJ que o do MEI traz');
igual(quemMaisCuida([vin('a', 'o', true, 'Adaini'), vin('b', 'o'), vin('c', 'o'), vin('d', 'o', false, 'Adaini'), vin('e', 'o', false, 'Adaini'), vin('f', 'x', true, 'Vitória')], 'o'), 'Thalia', 'o que cuida da maioria das ligadas');
igual(quemMaisCuida([vin('a', 'o', true, null)], 'o'), '', 'ninguém ainda');
igual(textoDaLista('EFD REINF - MENSAL', reinf.slice(1)), 'EFD-Reinf: 2 empresas da carteira sem a obrigação ligada\n• LOJA (reteve INSS e IR de prestador em 11/2026)\n• REAL (reteve PIS, Cofins e CSLL de prestador em 06/2026; a última faz mais de 3 meses)', 'o Copiar a lista');
igual([nomeCurto('DEISS - TRES COROAS'), nomeCurto('MIT')], ['DEISS - TRES COROAS', 'MIT'], 'o nome curto');

console.log(falhas ? `\n${falhas} FALHA(S)` : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
