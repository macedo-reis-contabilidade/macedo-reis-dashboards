// As NFS-e tomadas (assets/js/nfse-tomadas.js, 08/12/2026): a competência, a nota emitida depois do mês, as retenções e o
// que a nota não separa, os textos do ISS e do PIS/Cofins/CSLL, a leitura do Ambiente Nacional, o resumo da empresa, os
// focos e a busca. Dados inventados. Rodar com: node tests/nfse-tomadas.test.mjs
import { TIPOS_PCC, QUEM_RETEVE_ISS, FOCOS, mesValido, competenciaPadrao, limitesDoMes, mesVizinho, mesPorExtenso, competenciaDa,
  emitidaDepois, retencoes, retidoDaNota, temRetencao, textoDoIss, textoDoPcc, conta, resumoDaEmpresa, situacaoDaLeitura, dataHora,
  dia, brl, nomeDaEmpresa, prestador, porEmpresa, noFoco, contarFocos, filtrar, idDoDrive, linkDoArquivo, linkDaPasta, xmlDaNota,
  temPastaNoCadastro, driveDaEmpresa, textoDoDrive, CAMINHO_DO_XML, TELAS, telaDe, caminhoDoXml, contraparte, naoLidos,
  leituraCobre, semOPortal, mesDaChaveNova, chegadaDoPortal, avisoDoPortal } from '../assets/js/nfse-tomadas.js';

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
const inc = { situacao: 'ok', via: 'escritorio', consultado_em: '2026-12-29T10:05:00Z', erro: 'não lidos: 2 até 2026-12-10 (chave da NFS-e inválida)' };
chk('o que a ponte não soube ler: quantos, até quando e por quê', JSON.stringify(naoLidos(inc)) === '{"quantos":2,"ate":"2026-12-10","porque":"chave da NFS-e inválida"}'
  && JSON.stringify(naoLidos({ situacao: 'ok', erro: 'não lidos: 1' })) === '{"quantos":1,"ate":null,"porque":""}'
  && naoLidos({ situacao: 'ok', erro: null }) === null && naoLidos({ situacao: 'erro', erro: 'não lidos: 2' }) === null && naoLidos(null) === null, naoLidos(inc));
chk('a leitura vale pro mês que começa depois do último documento sem leitura; pros de antes, não', leituraCobre(inc, '2027-01') && !leituraCobre(inc, '2026-12')
  && !leituraCobre(inc, '2026-10') && !leituraCobre(inc) && !leituraCobre({ ...inc, erro: 'não lidos: 2' }, '2027-01')
  && leituraCobre({ situacao: 'ok' }) && !leituraCobre({ situacao: 'erro' }, '2027-01') && !leituraCobre(null, '2027-01'));
const em = d => ({ situacao: 'ok', lido_em: d }), CHEGOU = '2027-01-04T13:20:15.123456+00:00';
chk('as notas do site do portal (a chave nova, de 08/12/2026): em dezembro e janeiro, sem nenhuma chegada, a leitura não diz tudo', ['2026-12', '2027-01'].every(c => mesDaChaveNova(c)
  && semOPortal(em('2026-12-29T10:18:26.170436+00:00'), c, null) && semOPortal(em('2027-01-04T10:00:00Z'), c, null) && semOPortal({ situacao: 'ok', consultado_em: '2026-12-29T10:00:00Z' }, c)));
chk('depois da primeira, só a leitura feita dela em diante (a da mesma gravação também)', semOPortal(em('2027-01-04T10:00:00Z'), '2026-12', CHEGOU) && semOPortal(em(null), '2026-12', CHEGOU)
  && !semOPortal(em(CHEGOU), '2026-12', CHEGOU) && !semOPortal(em('2027-01-04T13:20:10Z'), '2026-12', CHEGOU) && semOPortal(em('2027-01-04T13:15:00Z'), '2026-12', CHEGOU)
  && !semOPortal(em('2027-01-05T10:18:00Z'), '2026-12', CHEGOU));
chk('nos outros meses, na empresa sem a leitura e na que deu erro, a regra não existe', ['2026-11', '2027-02', '', null, undefined].every(c => !mesDaChaveNova(c) && !semOPortal(em('2026-12-29T10:18:26Z'), c, null))
  && !semOPortal(null, '2026-12', null) && !semOPortal({ situacao: 'erro', lido_em: '2026-12-29T10:18:26Z' }, '2026-12', null) && !semOPortal({ situacao: 'sem_procuracao' }, '2026-12', null));
const tres = [em('2027-01-04T10:00:00Z'), em(CHEGOU), em('2027-01-04T10:00:00Z'), { situacao: 'sem_procuracao' }];
chk('o aviso do alto: nenhuma chegou, as empresas que a leitura nova ainda não alcançou, e nada quando não falta', avisoDoPortal(tres, '2026-12', null).startsWith('Faltam as notas emitidas no site do portal desde 08/12: elas entram na leitura de 04/01.')
  && avisoDoPortal(tres, '2026-12', CHEGOU) === 'De 2 empresas, ainda faltam as notas emitidas no site do portal desde 08/12: elas entram na próxima leitura.'
  && avisoDoPortal(tres.slice(0, 2), '2026-12', CHEGOU).startsWith('De 1 empresa, ainda faltam') && avisoDoPortal(tres.slice(1, 2), '2026-12', CHEGOU) === ''
  && avisoDoPortal(tres, '2026-11', null) === '' && avisoDoPortal([], '2026-12', null) === '' && avisoDoPortal(null, '2026-12', null) === '');
{
  const pedidos = [], banco = r => ({ from: tb => { const x = { then: (ok, ko) => Promise.resolve(r).then(ok, ko) }; ['select', 'eq', 'gte', 'like', 'order', 'limit'].forEach(k => { x[k] = (...a) => { pedidos.push([k, ...a].join(' ')); return x; }; }); pedidos.push(tb); return x; } });
  const linha = (serie, criado_em) => ({ serie, criado_em });
  chk('quando a primeira chegou: só as da série do portal, a mais antiga', await chegadaDoPortal(banco({ data: [linha('74', '2027-01-01T00:00:00Z'), linha('70000', '2027-01-04T13:21:00Z'), linha('70002', CHEGOU), linha('7000', '2026-12-30T00:00:00Z'), linha(null, null)] })) === CHEGOU
    && await chegadaDoPortal(banco({ data: [] })) === null && await chegadaDoPortal(banco({ data: null })) === null);
  chk('a consulta: uma linha, das emitidas desde 09/12', pedidos.slice(0, 7).join(' | ') === 'nf_documentos | select serie, criado_em | eq modelo nfse | gte data_emissao 2026-12-09 | like serie 7____ | order criado_em | limit 1', pedidos.slice(0, 7).join(' | '));
  let caiu = null; try { await chegadaDoPortal(banco({ data: null, error: { message: 'x' } })); } catch (e) { caiu = e; }
  chk('a leitura que falha não vira "nenhuma"', !!caiu);
}
const im = situacaoDaLeitura(inc, '2026-12'), i1 = situacaoDaLeitura({ ...inc, erro: 'não lidos: 1 até 2026-12-10' }, '2026-12');
chk('em palavras: o que falta e onde conferir', im.chave === 'incompleta' && im.texto === 'lida pelo certificado do escritório em 29/12/2026, 07:05, menos 2 documentos que o sistema não soube ler (o último, de 10/12/2026): confira no Emissor Nacional'
  && i1.texto === 'lida pelo certificado do escritório em 29/12/2026, 07:05, menos um documento que o sistema não soube ler (de 10/12/2026): confira no Emissor Nacional'
  && situacaoDaLeitura({ ...inc, erro: 'não lidos: 1' }).texto.endsWith('menos um documento que o sistema não soube ler: confira no Emissor Nacional'), [im, i1]);
chk('no mês que ele não alcança, a leitura é a de sempre', situacaoDaLeitura(inc, '2027-01').chave === 'ok' && !situacaoDaLeitura(inc, '2027-01').texto.includes('menos'));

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
const gi = porEmpresa([nota({ cliente_id: 'c1' })], clientes, [{ cliente_id: 'c1', ...inc }], { comp: '2026-12' });
chk('a empresa com documento do mês sem leitura entra no foco "sem a leitura" (e na lista, com as notas que vieram)', noFoco(gi[0], 'sem_leitura') && noFoco(gi[0], 'todas')
  && !noFoco(porEmpresa([nota({ cliente_id: 'c1' })], clientes, [{ cliente_id: 'c1', ...inc }], { comp: '2027-01' })[0], 'sem_leitura'));
chk('no foco, só quem entra nele', !noFoco(gs.find(g => g.id === 'c3'), 'todas') && noFoco(gs.find(g => g.id === 'c1'), 'retencao'));

console.log('O XML no Drive (09/12/2026):');
const ID = 'AbCdEf_123-xyzXYZ';
chk('o id do Drive: só letras, números, o hífen e o sublinhado', idDoDrive(ID) && !idDoDrive('curto') && !idDoDrive('abc"><img src=x>12345')
  && !idDoDrive('../../../etc/passwd') && !idDoDrive(null) && !idDoDrive('javascript:alert(1)'));
chk('os links do arquivo e da pasta; o id estranho não vira link', linkDoArquivo(ID) === `https://drive.google.com/file/d/${ID}/view`
  && linkDaPasta(ID) === `https://drive.google.com/drive/folders/${ID}` && linkDoArquivo('x"y') === '' && linkDaPasta('') === '');
chk('o caminho dito na tela', CAMINHO_DO_XML === 'FISCAL › NFS-E TOMADAS › o mês da emissão');
const x1 = xmlDaNota(nota({ xml_drive: { id: ID, pasta: 'PastaDoMes_0001', mes: '2026-11', pasta_mes: 'PastaDoMes_0001', cancelada: false, em: '2026-12-09T10:00:00Z' } }));
chk('o XML da nota: o link, o mês e a pasta do mês', x1 && x1.link === linkDoArquivo(ID) && x1.mes === '2026-11' && x1.pastaMes === 'PastaDoMes_0001' && x1.cancelada === false, x1);
chk('sem o XML (nulo, sem o id, o id estranho, não é objeto): null', xmlDaNota(nota()) === null && xmlDaNota(nota({ xml_drive: {} })) === null
  && xmlDaNota(nota({ xml_drive: { id: 'x"y' } })) === null && xmlDaNota(nota({ xml_drive: 'texto' })) === null && xmlDaNota(null) === null);
chk('a cancelada só com o verdadeiro; o mês e a pasta estranhos ficam nulos', xmlDaNota(nota({ xml_drive: { id: ID, cancelada: 'sim', mes: '2026-13', pasta_mes: '<b>' } })).cancelada === false
  && xmlDaNota(nota({ xml_drive: { id: ID, mes: '2026-13', pasta_mes: '<b>' } })).mes === null && xmlDaNota(nota({ xml_drive: { id: ID, pasta_mes: '<b>' } })).pastaMes === null);
chk('a pasta do Drive no cadastro: o id ou o endereço de uma pasta', temPastaNoCadastro({ drive_folder_id: ID }) && temPastaNoCadastro({ drive_folder_url: `https://drive.google.com/drive/u/1/folders/${ID}` })
  && temPastaNoCadastro({ drive_folder_url: `https://drive.google.com/open?id=${ID}` }) && !temPastaNoCadastro({ drive_folder_url: 'https://exemplo.com' })
  && !temPastaNoCadastro({}) && !temPastaNoCadastro(null));
const xd = (o = {}) => ({ id: ID, pasta: 'PastaDoMes_0001', mes: '2026-11', pasta_mes: 'PastaDoMes_0001', cancelada: false, ...o });
const emit = [nota({ xml_drive: xd() }), nota({ xml_drive: xd({ id: 'OutroArquivo_02' }) }), nota({ status: 'cancelada', xml_drive: xd({ id: 'Cancelada_0003', pasta: 'Canceladas_0004', cancelada: true }) }), nota()];
const dv = driveDaEmpresa(emit, { drive_folder_id: ID }, '2026-11');
chk('os XML da empresa no mês da emissão: no Drive, canceladas, faltam; a pasta do mês', dv.noDrive === 2 && dv.canceladas === 1 && dv.faltam === 1 && dv.emitidas === 4
  && dv.pasta === linkDaPasta('PastaDoMes_0001') && dv.semPasta === false, dv);
chk('a pasta de outro mês não vira a do mês da tela', driveDaEmpresa([nota({ xml_drive: xd({ mes: '2026-10', pasta_mes: 'PastaOutubro_01' }) })], { drive_folder_id: ID }, '2026-11').pasta === '');
const t1 = textoDoDrive(dv, '2026-11');
chk('o texto com o link da pasta, as canceladas e o que falta (aviso)', t1.texto === 'XML no Drive: 2 notas emitidas em novembro de 2026, mais 1 cancelada na pasta CANCELADAS; 1 ainda sem o XML.'
  && t1.aviso === true && t1.link === linkDaPasta('PastaDoMes_0001'), t1);
chk('tudo no Drive: sem aviso', textoDoDrive(driveDaEmpresa(emit.slice(0, 2), { drive_folder_id: ID }, '2026-11'), '2026-11').aviso === false);
const t2 = textoDoDrive(driveDaEmpresa([nota(), nota()], { drive_folder_id: ID }, '2026-11'), '2026-11');
chk('nenhum ainda no Drive (antes da ponte 0.10.0): sem link, sem aviso', t2.texto === 'Os XML das 2 notas emitidas em novembro de 2026 ainda não estão no Drive.' && !t2.aviso && !t2.link, t2);
const t3 = textoDoDrive(driveDaEmpresa([nota()], { nome_principal: 'SEM PASTA LTDA' }, '2026-11'), '2026-11');
chk('sem a pasta do Drive no cadastro: o aviso (no singular)', t3.texto === 'O XML da nota emitida em novembro de 2026 não vai pro Drive: a empresa está sem a pasta do Drive no cadastro.' && t3.aviso, t3);
chk('o singular e o plural', textoDoDrive(driveDaEmpresa([nota({ xml_drive: xd() })], { drive_folder_id: ID }, '2026-11'), '2026-11').texto === 'XML no Drive: 1 nota emitida em novembro de 2026.'
  && textoDoDrive(driveDaEmpresa([nota()], { drive_folder_id: ID }, '2026-11'), '2026-11').texto === 'O XML da nota emitida em novembro de 2026 ainda não está no Drive.'
  && textoDoDrive(driveDaEmpresa([nota({ xml_drive: xd({ cancelada: true }) }), nota({ xml_drive: xd({ cancelada: true }) })], { drive_folder_id: ID }, '2026-11'), '2026-11').texto === 'XML no Drive: 2 notas emitidas em novembro de 2026, todas canceladas (na pasta CANCELADAS).');
chk('nenhuma nota emitida no mês, ou sem a leitura: nada a dizer', textoDoDrive(driveDaEmpresa([], { drive_folder_id: ID }, '2026-11'), '2026-11').texto === '' && textoDoDrive(null, '2026-11').texto === '');
const gd = porEmpresa([nota({ cliente_id: 'c1' })], clientes, leituras, { emitidas: [nota({ cliente_id: 'c1', xml_drive: xd() }), nota({ cliente_id: 'c2' })], comp: '2026-11' });
chk('por empresa: o Drive de cada uma pelas emitidas no mês', gd.find(g => g.id === 'c1').drive.noDrive === 1 && gd.find(g => g.id === 'c2').drive.faltam === 1
  && gd.find(g => g.id === 'c3').drive.emitidas === 0, gd.map(g => [g.id, g.drive]));
chk('sem as emitidas (a leitura falhou): o Drive fica nulo', porEmpresa([nota({ cliente_id: 'c1' })], clientes, leituras).every(g => g.drive === null));

console.log('As prestadas (09/12/2026):');
chk('as duas telas: o tipo da nota, a outra parte e a pasta', TELAS.tomadas.tipo === 'entrada' && TELAS.prestadas.tipo === 'saida'
  && TELAS.tomadas.parte === 'Prestador' && TELAS.prestadas.parte === 'Tomador' && telaDe('outra') === TELAS.tomadas && telaDe('prestadas') === TELAS.prestadas);
chk('o caminho de cada uma', caminhoDoXml('prestadas') === 'FISCAL › NFS-E PRESTADAS › o mês da emissão' && caminhoDoXml('tomadas') === CAMINHO_DO_XML);
const pr = o => nota({ tipo: 'saida', emit_doc: '22333444000100', emit_nome: 'A EMPRESA', ...o });
chk('o tomador PJ, a pessoa física com o CPF, o do exterior e o não identificado',
  JSON.stringify(contraparte(pr({ dest_tipo: 'PJ', dest_doc: '33444555000100', dest_nome: 'CLIENTE PJ' }), 'prestadas')) === '{"nome":"CLIENTE PJ","doc":"33.444.555/0001-00"}'
  && JSON.stringify(contraparte(pr({ dest_tipo: 'PF', dest_doc: '12345678901', dest_nome: 'FULANA' }), 'prestadas')) === '{"nome":"FULANA","doc":"123.456.789-01"}'
  && JSON.stringify(contraparte(pr({ dest_tipo: 'EX', dest_doc: 'AB12', dest_nome: null }), 'prestadas')) === '{"nome":"Tomador do exterior","doc":"NIF AB12"}'
  && JSON.stringify(contraparte(pr({ dest_tipo: 'PF', dest_doc: null, dest_nome: null }), 'prestadas')) === '{"nome":"Tomador não identificado","doc":""}');
chk('na tomada, a outra parte segue o prestador', JSON.stringify(contraparte(nota(), 'tomadas')) === JSON.stringify(prestador(nota())));
const gp = porEmpresa([pr({ cliente_id: 'c1', dest_tipo: 'PF', dest_doc: '12345678901', dest_nome: 'FULANA DE TAL' }),
  pr({ cliente_id: 'c2', dest_tipo: 'PJ', dest_doc: '33444555000100', dest_nome: 'CLIENTE PJ' })], clientes, []);
chk('a busca das prestadas pelo tomador (o nome e o CPF), não pelo prestador', filtrar(gp, 'todas', 'fulana', 'prestadas').map(g => g.id).join(',') === 'c1'
  && filtrar(gp, 'todas', '123.456.789', 'prestadas').map(g => g.id).join(',') === 'c1' && filtrar(gp, 'todas', 'a empresa', 'prestadas').length === 0);

console.log(falhas ? '\n' + falhas + ' falha(s).' : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
