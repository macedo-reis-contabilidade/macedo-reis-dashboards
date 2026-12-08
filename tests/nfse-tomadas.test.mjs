// As NFS-e tomadas (assets/js/nfse-tomadas.js, 08/12/2026): a competência, a nota emitida depois do mês, as retenções e o
// que a nota não separa, os textos do ISS e do PIS/Cofins/CSLL, a leitura do Ambiente Nacional, o resumo da empresa, os
// focos e a busca. Dados inventados. Rodar com: node tests/nfse-tomadas.test.mjs
import { TIPOS_PCC, QUEM_RETEVE_ISS, FOCOS, mesValido, competenciaPadrao, limitesDoMes, mesVizinho, mesPorExtenso, competenciaDa,
  emitidaDepois, retencoes, retidoDaNota, temRetencao, textoDoIss, textoDoPcc, conta, resumoDaEmpresa, situacaoDaLeitura, dataHora,
  dia, brl, nomeDaEmpresa, prestador, porEmpresa, noFoco, contarFocos, filtrar } from '../assets/js/nfse-tomadas.js';

let falhas = 0;
const chk = (nome, cond, extra) => { if (!cond) falhas++; console.log((cond ? '  ✓ ' : '  ✗ ') + nome + (!cond && extra !== undefined ? ' → ' + JSON.stringify(extra) : '')); };

const nota = (o = {}) => ({ id: 'n' + Math.random(), cliente_id: 'c1', chave: '4' .repeat(50), numero: '10', data_emissao: '2026-11-10',
  data_competencia: '2026-11-01', emit_doc: '99000111000100', emit_nome: 'PRESTADOR TESTE', valor_total: 1000, status: 'autorizada',
  iss_retido: null, iss_retido_por: null, ret_irrf: null, ret_inss: null, ret_pcc: null, ret_pcc_tipo: null, ret_total: null, ...o });

console.log('O mês:');
chk('o mês válido', mesValido('2026-11') && !mesValido('2026-13') && !mesValido('2026-1') && !mesValido(null));
chk('a competência que abre: o mês passado (a virada do ano também)', competenciaPadrao('2026-12-08') === '2026-11' && competenciaPadrao('2027-01-05') === '2026-12');
chk('o primeiro e o último dia (fevereiro bissexto)', JSON.stringify(limitesDoMes('2026-11')) === '{"de":"2026-11-01","ate":"2026-11-30"}'
  && limitesDoMes('2028-02').ate === '2028-02-29' && limitesDoMes('2026-02').ate === '2026-02-28');
chk('o mês antes e depois', mesVizinho('2026-01', -1) === '2025-12' && mesVizinho('2026-12', 1) === '2027-01' && mesVizinho('2026-06', 1) === '2026-07');
chk('o mês por extenso', mesPorExtenso('2026-11') === 'novembro de 2026' && mesPorExtenso('2027-03') === 'março de 2027');

console.log('A competência e a nota emitida depois do mês:');
chk('a competência da nota', JSON.stringify(competenciaDa(nota())) === '{"mes":"2026-11","porEmissao":false}');
chk('sem a competência (a importada antes): pela emissão', JSON.stringify(competenciaDa(nota({ data_competencia: null, data_emissao: '2026-10-31' }))) === '{"mes":"2026-10","porEmissao":true}');
chk('emitida depois do último dia do mês da competência', emitidaDepois(nota({ data_competencia: '2026-10-01', data_emissao: '2026-11-03' })));
chk('emitida no último dia do mês, não', !emitidaDepois(nota({ data_competencia: '2026-10-01', data_emissao: '2026-10-31' })));
chk('emitida antes da competência, não', !emitidaDepois(nota({ data_competencia: '2026-12-01', data_emissao: '2026-11-20' })));
chk('sem a competência, não diz', !emitidaDepois(nota({ data_competencia: null })));

console.log('As retenções:');
const r1 = retencoes(nota({ iss_retido: 50, iss_retido_por: 2, ret_irrf: 15, ret_pcc: 46.5, ret_pcc_tipo: 3, ret_total: 111.5 }));
chk('cada tributo e o total; o ausente fica nulo', r1.iss === 50 && r1.irrf === 15 && r1.pcc === 46.5 && r1.total === 111.5 && r1.inss === null && r1.semTributo === 0, r1);
const r2 = retencoes(nota({ ret_irrf: 15, ret_total: 65 }));
chk('o total que passa da soma dos tributos: o que a nota não separou', r2.semTributo === 50, r2);
chk('a diferença de 1 centavo não conta', retencoes(nota({ ret_irrf: 15, ret_total: 15.01 })).semTributo === 0);
chk('o texto que não é número é nulo', retencoes(nota({ ret_irrf: 'abc', ret_inss: '' })).irrf === null && retencoes(nota({ ret_inss: '' })).inss === null);
chk('o retido da nota: o total, ou a soma quando ela é maior', retidoDaNota(nota({ ret_irrf: 15, ret_total: 65 })) === 65
  && retidoDaNota(nota({ iss_retido: 20, ret_irrf: 15 })) === 35 && retidoDaNota(nota()) === 0);
chk('tem retenção: algum valor acima de zero', temRetencao(nota({ iss_retido: 20, iss_retido_por: 2 })) && temRetencao(nota({ ret_total: 1 })));
chk('o ISS "não retido" (zero) e o nada não são retenção', !temRetencao(nota({ iss_retido: 0, iss_retido_por: 1 })) && !temRetencao(nota()));

console.log('Os textos:');
chk('quem reteve o ISS', textoDoIss(nota({ iss_retido_por: 1 })) === 'não retido' && textoDoIss(nota({ iss_retido_por: 2 })) === 'retido pelo tomador'
  && textoDoIss(nota({ iss_retido_por: 3 })) === 'retido pelo intermediário' && textoDoIss(nota()) === '' && Object.keys(QUEM_RETEVE_ISS).length === 3);
chk('quais de PIS, Cofins e CSLL (os dez tipos da NT 007/2026)', textoDoPcc(nota({ ret_pcc_tipo: 3 })) === 'PIS, Cofins e CSLL'
  && textoDoPcc(nota({ ret_pcc_tipo: 0 })) === 'nenhum retido' && textoDoPcc(nota({ ret_pcc_tipo: 8 })) === 'CSLL' && textoDoPcc(nota()) === ''
  && Object.keys(TIPOS_PCC).length === 10);
chk('dd/mm/aaaa e o dinheiro', dia('2026-11-03') === '03/11/2026' && dia(null) === '' && brl(1234.5) === 'R$ 1.234,50' && brl(null) === 'R$ 0,00');
chk('a data e a hora em Brasília', dataHora('2026-12-08T10:05:00Z') === '08/12/2026, 07:05' && dataHora(null) === '' && dataHora('lixo') === '');
chk('o nome: o fantasia, senão a razão social', nomeDaEmpresa({ nome_principal: 'EMPRESA TESTE LTDA', nome_fantasia: 'TESTE' }) === 'TESTE'
  && nomeDaEmpresa({ nome_principal: 'EMPRESA TESTE LTDA' }) === 'EMPRESA TESTE LTDA' && nomeDaEmpresa(null) === 'Empresa sem cadastro');
chk('o prestador com o CNPJ formatado', JSON.stringify(prestador(nota())) === '{"nome":"PRESTADOR TESTE","doc":"99.000.111/0001-00"}');

console.log('A leitura do Ambiente Nacional:');
chk('lida pelo escritório e pelo procurador', situacaoDaLeitura({ situacao: 'ok', via: 'escritorio', consultado_em: '2026-12-08T10:05:00Z' }).texto === 'lida pelo certificado do escritório em 08/12/2026, 07:05'
  && situacaoDaLeitura({ situacao: 'ok', via: 'procurador', consultado_em: null }).texto === 'lida pelo certificado do procurador');
const sp = situacaoDaLeitura({ situacao: 'sem_procuracao', consultado_em: '2026-12-08T10:05:00Z', lido_em: '2026-12-01T10:00:00Z' });
chk('sem a procuração, com a última leitura completa', sp.chave === 'sem_procuracao' && sp.texto.includes('recusou os dois certificados') && sp.texto.includes('01/12/2026, 07:00'), sp);
const er = situacaoDaLeitura({ situacao: 'erro', erro: 'E9999 a API respondeu com erro', consultado_em: '2026-12-08T10:05:00Z' });
chk('o erro, com o porquê', er.chave === 'erro' && er.texto.includes('(E9999 a API respondeu com erro)'), er);
chk('nunca consultada', situacaoDaLeitura(null).chave === 'nunca');

console.log('O resumo da empresa:');
const notas = [
  nota({ valor_total: 1000, iss_retido: 50, iss_retido_por: 2, ret_irrf: 15, ret_total: 65 }),
  nota({ valor_total: 500.10, data_competencia: '2026-10-01', data_emissao: '2026-11-02' }),
  nota({ valor_total: 300, data_competencia: null, data_emissao: '2026-11-05' }),
  nota({ valor_total: 999, status: 'cancelada', iss_retido: 99 })
];
const rs = resumoDaEmpresa(notas);
chk('as notas que contam, a cancelada à parte', rs.notas === 3 && rs.canceladas === 1 && rs.valor === 1800.1, rs);
chk('com retenção, emitidas depois do mês, sem a competência', rs.comRetencao === 1 && rs.depois === 1 && rs.porEmissao === 1, rs);
chk('os retidos, sem a cancelada', rs.iss === 50 && rs.irrf === 15 && rs.total === 65 && rs.retido === 65, rs);
chk('a cancelada não conta', !conta(notas[3]) && conta(notas[0]));

console.log('Por empresa, os focos e a busca:');
const clientes = [{ id: 'c1', nome_principal: 'BETA SERVICOS LTDA', nome_fantasia: null, documento: '22333444000100' },
                  { id: 'c2', nome_principal: 'ALFA COMERCIO LTDA', nome_fantasia: 'Ação Alfa', documento: '33444555000100' },
                  { id: 'c3', nome_principal: 'GAMA LTDA', nome_fantasia: null, documento: '44555666000100' }];
const leituras = [{ cliente_id: 'c1', situacao: 'ok', via: 'escritorio' }, { cliente_id: 'c2', situacao: 'ok', via: 'procurador' },
                  { cliente_id: 'c3', situacao: 'sem_procuracao' }];
const gs = porEmpresa([...notas, nota({ cliente_id: 'c2', emit_nome: 'CONSULTORIA ZETA', emit_doc: '55666777000100', data_emissao: '2026-11-01', numero: '2' }),
  nota({ cliente_id: 'c2', data_emissao: '2026-11-01', numero: '10' }), nota({ cliente_id: 'c9' })], clientes, leituras);
chk('uma por empresa, pelo nome; a com leitura entra mesmo sem nota; a sem cadastro também', gs.map(g => g.id).join(',') === 'c2,c1,c9,c3', gs.map(g => g.id));
chk('as notas pela emissão e pelo número', gs[0].notas.map(d => d.numero).join(',') === '2,10');
const n = contarFocos(gs);
chk('os focos: com nota, com retenção, emitidas depois, sem a leitura', n.todas === 3 && n.retencao === 1 && n.depois === 1 && n.sem_leitura === 2
  && FOCOS.length === 4, n);
chk('o foco "sem a leitura": a sem procuração e a nunca lida', filtrar(gs, 'sem_leitura', '').map(g => g.id).join(',') === 'c9,c3');
chk('a busca sem acento e pelo prestador', filtrar(gs, 'todas', 'acao alfa').map(g => g.id).join(',') === 'c2' && filtrar(gs, 'todas', 'zeta').map(g => g.id).join(',') === 'c2');
chk('a busca pelo CNPJ, com ou sem pontuação', filtrar(gs, 'todas', '22.333.444').map(g => g.id).join(',') === 'c1' && filtrar(gs, 'todas', '22333444').map(g => g.id).join(',') === 'c1');
chk('no foco, só quem entra nele', !noFoco(gs.find(g => g.id === 'c3'), 'todas') && noFoco(gs.find(g => g.id === 'c1'), 'retencao'));

console.log(falhas ? '\n' + falhas + ' falha(s).' : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
