// O analisador de notas (17/12/2026): as regras puras de assets/js/analisador-notas.js, com uma tabela oficial de mentira
// (as classificações e os vínculos inventados no formato de rt_cclasstrib) e notas inventadas.
//   node tests/analisador-notas.test.mjs
import {
  ALIQ_PADRAO, FRACAO_SIMPLES, aliquotasDe, prepararTabela, ncmCabe, tratamento, candidatosDoNcm, classificarNcm, itemDaLc,
  classificarServico, naturezaDaSaida, naturezaDaCompra, classificarSaida, regimeDoFornecedor, creditoDoItem, analisar,
  mesDaNota, mesesEntre, periodoPadrao, descricaoConfere, cabecaDoAnexo, ncmComPontos, brl,
  empresasDasNotas, notasDaEmpresa, periodoDasNotas, regimeDoCrt, REGIMES_DA_EMPRESA, vendeUsoPessoal,
  periodoPorExtenso, mesesPorExtenso, mesesDaMedia, textoDaCobertura
} from '../assets/js/analisador-notas.js';

let falhas = 0;
const chk = (nome, cond, extra) => { if (cond) console.log('  ok  ' + nome); else { falhas++; console.log('  FALHOU  ' + nome + (extra !== undefined ? ' → ' + JSON.stringify(extra) : '')); } };
const perto = (a, b) => Math.abs(a - b) < 0.011;

// ---------- a tabela de mentira ----------
const L = (codigo, cst, red, o = {}) => ({ codigo, cst, cst_descricao: '', descricao: o.descricao || 'Classificação ' + codigo,
  reducao_cbs: red, reducao_ibs: o.ibs ?? red, credito_cbs: o.credito ?? cst !== '410', credito_ibs: o.credito ?? cst !== '410',
  dfe: o.dfe || ['NF-e', 'NFC-e'], ncm: o.ncm || [], nbs: [], lc116: o.lc116 || [], anexo_itens: o.anexo_itens || {},
  inicio: o.inicio || '2026-01-01', fim: o.fim || null, base_versao: 'teste', base_data: '2026-11-26' });
const LINHAS = [
  L('000001', '000', 0, { dfe: ['NF-e', 'NFC-e', 'NFS-e'], lc116: [{ lc: '17.01', n: 23 }, { lc: '14.01', n: 23 }, { lc: '25.01', n: 1 }] }),
  // a cesta básica: carnes do 0201 sem o 02013000 (o vínculo genérico repetido, uma exceção em cada, como na tabela oficial),
  // e o arroz pelo 1006; o pão francês no 19059090
  L('200003', '200', 100, { credito: false, descricao: 'Vendas de produtos destinados à alimentação humana (Anexo I)',
    ncm: [{ c: '0201', a: 'I-19', x: ['02013000'] }, { c: '0201', a: 'I-19', x: ['02012010'] }, { c: '1006', a: 'I-1' }, { c: '19059090', a: 'I-16' }],
    anexo_itens: { 'I-19': 'Carnes bovinas dos seguintes códigos', 'I-1': 'Arroz', 'I-16': 'Pão comumente denominado pão francês, de formato cilíndrico' } }),
  // um vínculo sem exceção nenhuma que cobre o 02013000 em outra classificação (de alimento, 60%)
  L('200034', '200', 60, { descricao: 'Alimentos (Anexo VII)', ncm: [{ c: '02013000', a: 'VII-1' }, { c: '07095', a: 'VII-14' }],
    anexo_itens: { 'VII-1': 'Carne desossada', 'VII-14': 'Produtos hortícolas, sem adição de açúcar' } }),
  // as sementes do Anexo IX: o capítulo inteiro (2 dígitos) e um NCM de 8 que empata com o 200033
  L('200038', '200', 60, { descricao: 'Insumos agropecuários (Anexo IX)', dfe: ['NF-e', 'NFC-e', 'NFS-e'], ncm: [{ c: '10', a: 'IX-10' }, { c: '07', a: 'IX-10' }, { c: '29152100', a: 'IX-8' }],
    anexo_itens: { 'IX-10': 'Sementes', 'IX-8': 'Ácidos' } }),
  L('200033', '200', 60, { descricao: 'Nutrição enteral (Anexo VI)', ncm: [{ c: '29152100', a: 'VI-7' }], anexo_itens: { 'VI-7': 'Ácido acético' } }),
  L('200035', '200', 60, { descricao: 'Higiene e limpeza (Anexo VIII)', ncm: [{ c: '34011190', a: 'VIII-1' }], anexo_itens: { 'VIII-1': 'Sabões de toucador' } }),
  // a da administração pública: só alternativa
  L('200005', '200', 60, { descricao: 'Dispositivos médicos para a administração pública', ncm: [{ c: '9018', a: 'IV-9' }], anexo_itens: { 'IV-9': 'Aparelhos' } }),
  L('200030', '200', 60, { descricao: 'Dispositivos médicos (Anexo IV)', ncm: [{ c: '9018', a: 'IV-9' }], anexo_itens: { 'IV-9': 'Aparelhos' } }),
  L('200032', '200', 60, { descricao: 'Medicamentos registrados na Anvisa' }),
  L('200009', '200', 100, { credito: false, descricao: 'Medicamentos (alíquota zero)' }),
  L('200036', '200', 60, { descricao: 'Produtos agropecuários in natura' }),
  L('200047', '200', 40, { descricao: 'Bares e Restaurantes' }),
  L('200052', '200', 30, { descricao: 'Profissões intelectuais', dfe: ['NFS-e'], lc116: [{ lc: '17.19', n: 3 }] }),
  L('200029', '200', 60, { descricao: 'Saúde (Anexo III)', dfe: ['NFS-e'], lc116: [{ lc: '4.01', n: 1 }, { lc: '25.01', n: 1 }] }),
  L('200044', '200', 60, { descricao: 'Segurança cibernética', dfe: ['NFS-e'], lc116: [{ lc: '14.01', n: 2 }] }),
  L('400001', '400', 100, { descricao: 'Transporte público', dfe: ['NFS-e'], lc116: [{ lc: '16.01', n: 3 }], credito: false }),
  L('200021', '200', 100, { credito: false, descricao: 'Transporte coletivo', dfe: ['NFS-e'], lc116: [{ lc: '16.01', n: 2 }] }),
  L('410001', '410', 0, { descricao: 'Bonificações' }), L('410002', '410', 0, { descricao: 'Transferências' }),
  L('410003', '410', 0, { descricao: 'Amostras' }), L('410004', '410', 0, { descricao: 'Exportações' }), L('410999', '410', 0, { descricao: 'Outras não onerosas' }),
  L('620001', '620', 0, { descricao: 'Combustíveis' }),
  // a que ainda não vale em 2027 e a que deixou de valer: ficam de fora
  L('999001', '200', 60, { ncm: [{ c: '84', a: 'X-1' }], inicio: '2028-01-01' }),
  L('999002', '200', 60, { ncm: [{ c: '85', a: 'X-1' }], fim: '2026-12-31' }),
];
const tab = prepararTabela(LINHAS);

console.log('A tabela e as alíquotas');
chk('as de fora da vigência de 2027 saem', !tab.porCodigo.has('999001') && !tab.porCodigo.has('999002') && tab.porCodigo.has('000001'));
chk('o índice dos itens da LC 116', (tab.lc.get('16.01') || []).length === 2 && tab.lc.get('17.19')[0].codigo === '200052');
chk('as alíquotas pelo parâmetro (a CBS aplicada)', JSON.stringify(aliquotasDe({ cbs: 10.5, cbs_aplicada: 10.4, ibs: 0.1 })) === JSON.stringify({ cbs: 10.4, ibs: 0.1 }));
chk('sem a CBS aplicada, a referência menos 0,1', aliquotasDe({ cbs: 11.3, ibs: 0.1 }).cbs === 11.2);
chk('sem o parâmetro, o padrão', JSON.stringify(aliquotasDe(null)) === JSON.stringify(ALIQ_PADRAO));
chk('o tratamento em palavras', tratamento(tab.porCodigo.get('200003')) === 'Alíquota zero' && tratamento(tab.porCodigo.get('200034')) === 'Redução de 60%'
  && tratamento(tab.porCodigo.get('000001')) === 'Tributação integral' && tratamento(tab.porCodigo.get('410004')) === 'Sem incidência');
chk('a redução diferente na CBS e no IBS', tratamento({ cst: '200', reducao_cbs: 100, reducao_ibs: 60 }) === 'Redução de 100% da CBS e 60% do IBS');

console.log('A regra oficial do NCM (o vínculo, a exceção e o vínculo sem exceção nenhuma)');
const carnes = tab.porCodigo.get('200003').ncm;
chk('o NCM coberto pelo vínculo vale', ncmCabe('02011000', carnes)?.link.a === 'I-19');
chk('a exceção de um vínculo tira o NCM (os outros vínculos também têm exceção)', ncmCabe('02013000', carnes) === null && ncmCabe('02012010', carnes) === null);
chk('o vínculo mais específico é o mostrado', ncmCabe('10063021', tab.porCodigo.get('200003').ncm).tam === 4);
chk('com um vínculo sem exceção nenhuma cobrindo, a exceção não tira',
  ncmCabe('02013000', [{ c: '0201', a: 'A', x: ['02013000'] }, { c: '02013', a: 'B' }])?.link.a === 'B');
chk('o NCM que não tem 8 dígitos não cabe', ncmCabe('0201', carnes) === null && ncmCabe('', carnes) === null);
chk('o 02013000 cai no Anexo VII (o vínculo dele), não no I', classificarNcm('02013000', tab).codigo === '200034');

console.log('A sugestão pelo NCM');
let r = classificarNcm('02011000', tab);
chk('a carne do anexo: alíquota zero, sem conferência', r.codigo === '200003' && r.situacao === 'ok' && r.anexo === 'I-19' && r.anexoTexto.startsWith('Carnes'), r);
r = classificarNcm('10063021', tab);
chk('o arroz: o Anexo I vence as sementes do capítulo inteiro, sem conferência', r.codigo === '200003' && r.situacao === 'ok' && r.alternativas.some(a => a.codigo === '200038'), r);
r = classificarNcm('07095100', tab);
chk('o hortícola: o Anexo VII, a conferir pelo "sem adição"', r.codigo === '200034' && r.situacao === 'conferir' && r.alternativas.some(a => a.codigo === '000001'), r);
r = classificarNcm('29152100', tab);
chk('o empate de dois anexos de 8 dígitos pede conferência', r.situacao === 'conferir' && /mesma precisão/.test(r.motivo) && r.alternativas.length >= 2, r);
r = classificarNcm('90181000', tab);
chk('a da administração pública é só alternativa', r.codigo === '200030' && r.alternativas.some(a => a.codigo === '200005' && /quem compra/.test(a.quando)), r);
r = classificarNcm('84713012', tab);
chk('fora dos anexos: tributação integral, sem conferência', r.codigo === '000001' && r.situacao === 'ok', r);
r = classificarNcm('1905', tab);
chk('sem o NCM de 8 dígitos: atenção', r.codigo === '000001' && r.situacao === 'atencao', r);
r = classificarNcm('00000000', tab);
chk('o NCM zerado também', r.situacao === 'atencao');
r = classificarNcm('30049099', tab);
chk('o medicamento: 60% pela Anvisa, com a alíquota zero de alternativa', r.codigo === '200032' && r.situacao === 'conferir' && r.alternativas[0].codigo === '200009', r);
r = classificarNcm('04070011', tab);
chk('o produto agropecuário fora dos anexos: integral, com o in natura de alternativa', r.codigo === '000001' && r.situacao === 'conferir' && r.alternativas.some(a => a.codigo === '200036'), r);
chk('candidatos: só os do tipo de documento', candidatosDoNcm('02011000', tab, 'NFS-e').gerais.length === 0);

console.log('O NCM de "outros": a descrição decide');
chk('a cabeça do texto do anexo', cabecaDoAnexo('Pão comumente denominado pão francês, de formato cilíndrico') === 'Pão comumente denominado pão francês');
chk('a descrição que lembra o anexo', descricaoConfere('PAO FRANCES KG', 'Pão comumente denominado pão francês, de formato'));
chk('a que não lembra', !descricaoConfere('BISCOITO RECHEADO', 'Pão comumente denominado pão francês, de formato'));
r = classificarNcm('19059090', tab, { descricao: 'PAO FRANCES KG' });
chk('o pão francês: alíquota zero (a conferir pelo "comumente denominado")', r.codigo === '200003' && r.situacao === 'conferir', r);
r = classificarNcm('19059090', tab, { descricao: 'BISCOITO RECHEADO' });
chk('o biscoito no mesmo NCM: integral, com o anexo de alternativa', r.codigo === '000001' && r.situacao === 'conferir' && r.alternativas[0].codigo === '200003', r);
r = classificarNcm('19059090', tab);
chk('sem a descrição, segue o anexo', r.codigo === '200003');

console.log('O regime de bares e restaurantes (CNAE 56)');
const bares = { bares: true };
r = classificarNcm('19059090', tab, { dfe: 'NFC-e', perfil: bares, descricao: 'PIZZA CALABRESA' });
chk('o alimento: 200047, a conferir, com o NCM de alternativa', r.codigo === '200047' && r.situacao === 'conferir' && r.alternativas.length === 1 && r.alternativas[0].codigo === '000001', r);
r = classificarNcm('22021000', tab, { dfe: 'NFC-e', perfil: bares });
chk('o refrigerante: integral pelo NCM, com o 200047 de alternativa', r.codigo === '000001' && r.situacao === 'conferir' && r.alternativas[0].codigo === '200047', r);
r = classificarNcm('22030000', tab, { dfe: 'NFC-e', perfil: bares });
chk('a cerveja: integral, sem conferência', r.codigo === '000001' && r.situacao === 'ok', r);
r = classificarNcm('', tab, { dfe: 'NFC-e', perfil: bares });
chk('o item sem NCM no restaurante: 200047', r.codigo === '200047');

console.log('Os serviços pelo item da LC 116');
chk('o item da LC pelo código de tributação nacional', itemDaLc('171901') === '17.19' && itemDaLc('010301') === '1.03' && itemDaLc('990101') === '99.01.01' && itemDaLc('17') === '');
r = classificarServico('171901', tab);
chk('a contabilidade: 30%, sempre a conferir, com a integral de alternativa', r.codigo === '200052' && r.situacao === 'conferir' && r.alternativas.some(a => a.codigo === '000001') && /art\. 127/.test(r.motivo), r);
r = classificarServico('040101', tab);
chk('a medicina: 60%, sem conferência (o item tem uma classificação só)', r.codigo === '200029' && r.situacao === 'ok', r);
r = classificarServico('140101', tab);
chk('a que domina (3 vezes a seguinte): sem conferência, com a outra de alternativa', r.codigo === '000001' && r.situacao === 'ok' && r.alternativas.some(a => a.codigo === '200044'), r);
r = classificarServico('160101', tab);
chk('várias sem domínio: a de mais códigos NBS, a conferir, com a outra e a integral de alternativa', r.codigo === '400001' && r.situacao === 'conferir'
  && r.alternativas.map(x => x.codigo).join() === '200021,000001', r);
r = classificarServico('250101', tab);
chk('o empate: a integral primeiro, a conferir', r.codigo === '000001' && r.situacao === 'conferir', r);
r = classificarServico('', tab);
chk('sem o código: atenção', r.situacao === 'atencao');
r = classificarServico('070201', tab);
chk('o item sem classificação na tabela: integral', r.codigo === '000001' && r.situacao === 'ok');

console.log('As naturezas pelo CFOP');
chk('as vendas', ['5102', '6102', '5405', '5101', '5551', '5656', '5933', '5124'].every(c => naturezaDaSaida(c) === 'venda'));
chk('a exportação', naturezaDaSaida('7101') === 'exportacao' && naturezaDaSaida('7201') === 'devolucao');
chk('bonificação, amostra, transferência e devolução', naturezaDaSaida('5910') === 'bonificacao' && naturezaDaSaida('6911') === 'amostra'
  && naturezaDaSaida('5152') === 'transferencia' && naturezaDaSaida('5202') === 'devolucao' && naturezaDaSaida('5411') === 'devolucao');
chk('a remessa', naturezaDaSaida('5915') === 'remessa' && naturezaDaSaida('5949') === 'remessa');
chk('a finalidade 4 é devolução', naturezaDaSaida('5102', 4) === 'devolucao');
chk('a compra pelo CFOP do fornecedor', naturezaDaCompra('5102') === 'compra' && naturezaDaCompra('6405') === 'compra' && naturezaDaCompra('5910') === 'bonificacao' && naturezaDaCompra('5915') === 'remessa');
chk('a compra pela nota de entrada própria (1556 é uso e consumo; 1202 a devolução de venda)', naturezaDaCompra('1556') === 'compra' && naturezaDaCompra('1102') === 'compra'
  && naturezaDaCompra('1202') === 'devolucao' && naturezaDaCompra('1411') === 'devolucao' && naturezaDaCompra('3102') === 'importacao');
const nota55 = { modelo: '55', finalidade: 1 };
chk('a saída classificada pelo CFOP', classificarSaida({ cfop: '7101', ncm: '02011000' }, nota55, tab).codigo === '410004'
  && classificarSaida({ cfop: '5910', ncm: '02011000' }, nota55, tab).codigo === '410001'
  && classificarSaida({ cfop: '5152', ncm: '02011000' }, nota55, tab).codigo === '410002'
  && classificarSaida({ cfop: '5915', ncm: '02011000' }, nota55, tab).situacao === 'conferir');
chk('a venda vai pelo NCM', classificarSaida({ cfop: '5102', ncm: '02011000' }, nota55, tab).codigo === '200003');
chk('a NFS-e vai pelo serviço', classificarSaida({ codigo: '171901' }, { modelo: 'nfse' }, tab).codigo === '200052');

console.log('O regime do fornecedor e o crédito');
const EMP = '11222333000181';
chk('o regime pelo CRT', regimeDoFornecedor({ emit_doc: '99888777000166', emit_crt: 3 }, EMP) === 'normal'
  && regimeDoFornecedor({ emit_doc: '99888777000166', emit_crt: 1 }, EMP) === 'simples' && regimeDoFornecedor({ emit_doc: '99888777000166', emit_crt: 4 }, EMP) === 'mei'
  && regimeDoFornecedor({ emit_doc: '99888777000166', emit_crt: null }, EMP) === 'desconhecido');
chk('a nota de entrada própria do produtor pessoa física', regimeDoFornecedor({ emit_doc: EMP, dest_doc: '12345678909' }, EMP) === 'pf');
chk('o fornecedor pessoa física que emitiu', regimeDoFornecedor({ emit_doc: '12345678909', emit_crt: 1 }, EMP) === 'pf');
const aliq = { cbs: 10, ibs: 1 };
const item = { valor_total: 1000, desconto: 100, icms_valor: 150, cfop: '5102', ncm: '84713012' };
const integral = classificarNcm('84713012', tab);
let c = creditoDoItem({ item, nota: { modelo: '55' }, classe: integral, aliq, regime: 'normal' });
chk('a base sem o desconto e o ICMS', c.base === 750, c);
chk('o regime normal: o crédito cheio', perto(c.cheio, 82.5) && c.estimado === c.cheio && c.maximo === c.cheio && c.aliquota === 11, c);
c = creditoDoItem({ item, nota: { modelo: '55' }, classe: integral, aliq, regime: 'simples' });
chk('o Simples: 15% estimado, o cheio de máximo', perto(c.estimado, 82.5 * FRACAO_SIMPLES) && perto(c.maximo, 82.5) && /Simples/.test(c.motivo), c);
c = creditoDoItem({ item, nota: { modelo: '55' }, classe: integral, aliq, regime: 'mei' });
chk('o MEI: nada', c.estimado === 0 && c.maximo === 0 && c.semCredito, c);
c = creditoDoItem({ item, nota: { modelo: '55' }, classe: integral, aliq, regime: 'pf' });
chk('a pessoa física: nada, com o aviso do crédito presumido', c.estimado === 0 && c.presumido === true && /168 a 171/.test(c.motivo), c);
c = creditoDoItem({ item: { ...item, ncm: '34011190' }, nota: { modelo: '55' }, classe: classificarNcm('34011190', tab), aliq, regime: 'normal' });
chk('a compra com redução de 60%: 40% da alíquota', perto(c.aliquota, 4.4) && perto(c.cheio, 33), c);
c = creditoDoItem({ item: { ...item, ncm: '02011000' }, nota: { modelo: '55' }, classe: classificarNcm('02011000', tab), aliq, regime: 'normal' });
chk('a compra com alíquota zero: sem crédito', c.estimado === 0 && c.semCredito && /alíquota zero/.test(c.motivo), c);
c = creditoDoItem({ item: { ...item, cfop: '5910' }, nota: { modelo: '55' }, classe: integral, aliq, regime: 'normal' });
chk('a bonificação: não é compra', c.estimado === 0 && /Bonificação/.test(c.motivo), c);
c = creditoDoItem({ item: { ...item, ncm: '27101259' }, nota: { modelo: '55' }, classe: integral, aliq, regime: 'normal' });
chk('o combustível: fora da estimativa', c.estimado === 0 && /monofásico/.test(c.motivo), c);
c = creditoDoItem({ item: { ...item, ncm: '22030000' }, nota: { modelo: '55' }, classe: integral, aliq, regime: 'normal' });
chk('a bebida alcoólica fora do comércio: uso pessoal', c.estimado === 0 && /art\. 57/.test(c.motivo), c);
c = creditoDoItem({ item: { ...item, ncm: '22030000' }, nota: { modelo: '55' }, classe: integral, aliq, regime: 'normal', comercio: true });
chk('no comércio, é revenda: dá crédito', perto(c.estimado, 82.5), c);
c = creditoDoItem({ item: { valor_total: 500, codigo: '171901' }, nota: { modelo: 'nfse' }, classe: classificarServico('171901', tab), aliq, regime: 'normal' });
chk('o serviço tomado: a base sem ISS, a redução de 30%', c.base === 500 && perto(c.aliquota, 7.7) && perto(c.cheio, 38.5), c);
c = creditoDoItem({ item: { ...item, cfop: '3102' }, nota: { modelo: '55' }, classe: integral, aliq, regime: 'desconhecido' });
chk('a importação: o crédito cheio do desembaraço', perto(c.estimado, 82.5) && /desembaraço/.test(c.motivo), c);

console.log('Os meses');
chk('o mês da nota: a venda pela emissão, a compra pela entrada, a NFS-e pela competência',
  mesDaNota({ tipo: 'saida', data_emissao: '2026-10-31', data_entrada: '2026-11-02' }) === '2026-10'
  && mesDaNota({ tipo: 'entrada', data_emissao: '2026-10-31', data_entrada: '2026-11-02' }) === '2026-11'
  && mesDaNota({ tipo: 'entrada', data_emissao: '2026-10-31' }) === '2026-10'
  && mesDaNota({ tipo: 'saida', modelo: 'nfse', data_emissao: '2026-11-03', data_competencia: '2026-10-01' }) === '2026-10');
chk('os meses do período', JSON.stringify(mesesEntre('2026-11', '2027-01')) === '["2026-11","2026-12","2027-01"]' && mesesEntre('2026-12', '2026-11').length === 0);
chk('o período padrão: os 3 meses fechados', JSON.stringify(periodoPadrao('2026-12-17')) === '{"de":"2026-09","ate":"2026-11"}'
  && JSON.stringify(periodoPadrao('2027-02-03')) === '{"de":"2026-11","ate":"2027-01"}');

console.log('A análise inteira');
const notas = [
  { id: 'v1', modelo: '55', tipo: 'saida', status: 'autorizada', data_emissao: '2026-10-05', emit_doc: EMP, dest_doc: '44555666000177', finalidade: 1 },
  { id: 'v2', modelo: '65', tipo: 'saida', status: 'autorizada', data_emissao: '2026-10-06', emit_doc: EMP, dest_doc: null },
  { id: 'v3', modelo: '55', tipo: 'saida', status: 'cancelada', data_emissao: '2026-10-07', emit_doc: EMP },
  { id: 'v4', modelo: '55', tipo: 'saida', status: 'autorizada', data_emissao: '2026-08-07', emit_doc: EMP },
  { id: 's1', modelo: 'nfse', tipo: 'saida', status: 'autorizada', data_emissao: '2026-11-03', data_competencia: '2026-10-31', emit_doc: EMP, dest_doc: '44555666000177' },
  { id: 'c1', modelo: '55', tipo: 'entrada', status: 'autorizada', data_emissao: '2026-09-29', data_entrada: '2026-10-02', emit_doc: '99888777000166', emit_nome: 'DISTRIBUIDORA NORMAL', emit_crt: 3 },
  { id: 'c2', modelo: '55', tipo: 'entrada', status: 'autorizada', data_emissao: '2026-10-10', emit_doc: '88777666000155', emit_nome: 'LOJA DO SIMPLES', emit_crt: 1 },
  { id: 'c3', modelo: '55', tipo: 'entrada', status: 'autorizada', data_emissao: '2026-10-11', emit_doc: '77666555000144', emit_nome: 'MEI DA ESQUINA', emit_crt: 4 },
  { id: 'c4', modelo: '55', tipo: 'entrada', status: 'autorizada', data_emissao: '2026-10-12', emit_doc: EMP, dest_doc: '12345678909', dest_nome: 'PRODUTOR', tp_nf: 0 },
  { id: 'c5', modelo: 'nfse', tipo: 'entrada', status: 'autorizada', data_emissao: '2026-10-20', emit_doc: '66555444000133', emit_nome: 'CONTABILIDADE', emit_crt: 3 },
];
const itens = [
  { documento_id: 'v1', codigo: 'A1', descricao: 'CARNE BOVINA KG', ncm: '02011000', cfop: '5102', valor_total: 1000, quantidade: 10 },
  { documento_id: 'v1', codigo: 'A2', descricao: 'NOTEBOOK', ncm: '84713012', cfop: '5102', valor_total: 3000, quantidade: 1 },
  { documento_id: 'v1', codigo: 'A3', descricao: 'BRINDE', ncm: '84713012', cfop: '5910', valor_total: 50, quantidade: 1 },
  { documento_id: 'v2', codigo: 'A1', descricao: 'CARNE BOVINA KG', ncm: '02011000', cfop: '5102', valor_total: 500, desconto: 20, quantidade: 5 },
  { documento_id: 'v2', codigo: 'A4', descricao: 'BISCOITO RECHEADO', ncm: '19059090', cfop: '5102', valor_total: 100, quantidade: 20 },
  { documento_id: 'v3', codigo: 'A1', descricao: 'CARNE BOVINA KG', ncm: '02011000', cfop: '5102', valor_total: 9999 },
  { documento_id: 'v4', codigo: 'A1', descricao: 'CARNE BOVINA KG', ncm: '02011000', cfop: '5102', valor_total: 8888 },
  { documento_id: 's1', codigo: '171901', descricao: 'Assessoria contábil', valor_total: 2000 },
  { documento_id: 'c1', codigo: 'X', descricao: 'NOTEBOOK', ncm: '84713012', cfop: '5102', valor_total: 2000, icms_valor: 240 },
  { documento_id: 'c1', codigo: 'Y', descricao: 'CARNE', ncm: '02011000', cfop: '5102', valor_total: 800 },
  { documento_id: 'c2', codigo: 'Z', descricao: 'SABONETE', ncm: '34011190', cfop: '5102', valor_total: 1000 },
  { documento_id: 'c3', codigo: 'W', descricao: 'SERVIÇO', ncm: '84713012', cfop: '5102', valor_total: 300 },
  { documento_id: 'c4', codigo: 'K', descricao: 'MILHO', ncm: '10059010', cfop: '1102', valor_total: 700 },
  { documento_id: 'c5', codigo: '171901', descricao: 'Honorários', valor_total: 600 },
];
const a = analisar({ notas, itens, tabela: tab, aliq, empresa: { documento: EMP, cnae: '4711302', regime: 'simples' }, periodo: { de: '2026-10', ate: '2026-10' } });
chk('a cancelada e a fora do período ficam de fora', a.fora.canceladas === 1 && a.fora.foraDoPeriodo === 1, a.fora);
const carne = a.vendas.produtos.find(p => p.codigo === 'A1');
chk('os produtos juntam as notas (o desconto sai do valor)', carne && carne.valor === 1480 && carne.notas === 2 && carne.dfes.length === 2 && carne.classe.codigo === '200003', carne);
chk('o NCM de "outros" pela descrição', a.vendas.produtos.find(p => p.codigo === 'A4')?.classe.codigo === '000001');
chk('a bonificação fica nas outras saídas', a.vendas.outras.length === 1 && a.vendas.outras[0].classe.codigo === '410001' && !a.vendas.produtos.some(p => p.codigo === 'A3'));
chk('o serviço prestado pela competência (emitido em novembro)', a.vendas.servicos.length === 1 && a.vendas.servicos[0].lc === '17.19' && a.vendas.servicos[0].valor === 2000);
chk('o total das vendas (sem a bonificação)', a.vendas.total === 1480 + 3000 + 100 + 2000, a.vendas.total);
chk('a conta do que precisa conferir', a.vendas.conferir === 2, a.vendas.conferir);
chk('para quem vendeu: a empresa (CNPJ) e o consumidor', a.vendas.para.empresas === 1000 + 3000 + 2000 && a.vendas.para.pessoas === 480 + 100, a.vendas.para);
chk('o tratamento das vendas soma 100%', perto(a.vendas.porTratamento.reduce((s, t) => s + t.pct, 0), 100) || Math.abs(a.vendas.porTratamento.reduce((s, t) => s + t.pct, 0) - 100) < 0.05, a.vendas.porTratamento);
const fNormal = a.compras.fornecedores.find(f => f.nome === 'DISTRIBUIDORA NORMAL');
chk('o fornecedor normal pela entrada de outubro: o notebook dá crédito, a carne não', fNormal && perto(fNormal.estimado, (2000 - 240) * 0.11) && fNormal.semCredito === 800, fNormal);
const fSimples = a.compras.fornecedores.find(f => f.nome === 'LOJA DO SIMPLES');
chk('o do Simples: 15% de 40% da alíquota', fSimples && perto(fSimples.estimado, 1000 * 0.044 * FRACAO_SIMPLES) && perto(fSimples.maximo, 44), fSimples);
chk('o MEI: nada', a.compras.fornecedores.find(f => f.nome === 'MEI DA ESQUINA').maximo === 0);
const prod = a.compras.fornecedores.find(f => f.doc === '12345678909');
chk('o produtor da nota de entrada própria: pessoa física, com o crédito presumido', prod && prod.regime === 'pf' && prod.presumido && prod.nome === 'PRODUTOR', prod);
const cont = a.compras.fornecedores.find(f => f.nome === 'CONTABILIDADE');
chk('o serviço tomado: 30% de redução', cont && perto(cont.estimado, 600 * 0.077), cont);
chk('as somas por regime batem com o total', perto(a.compras.porRegime.reduce((s, e) => s + e.estimado, 0), a.compras.total.estimado));
chk('a média do mês (1 mês)', a.compras.meses === 1 && a.compras.porMes.estimado === a.compras.total.estimado);
chk('o aviso do Simples (sem crédito no regime de hoje)', a.avisos.some(t => /Simples Nacional/.test(t)));
const vazio = analisar({ notas: [], itens: [], tabela: tab, empresa: {}, periodo: { de: '2026-10', ate: '2026-12' } });
chk('sem notas: os avisos de importar e de compras', vazio.avisos.length === 2 && vazio.compras.meses === 3);

console.log('A média por mês das compras: só os meses com as notas inteiras (22/12/2026)');
{
  // as compras de um dia ao outro, de tantos em tantos dias (inventadas)
  const soma = (d, n) => new Date(Date.parse(d) + n * 864e5).toISOString().slice(0, 10);
  const compras = (de, ate, passo = 1, o = {}) => { const r = []; for (let d = de; d <= ate; d = soma(d, passo)) r.push({ tipo: 'entrada', modelo: '55', data_emissao: soma(d, -2), data_entrada: d, emit_doc: '99888777000166', ...o }); return r; };
  const set_nov = { de: '2026-09', ate: '2026-11' }, HOJE = '2026-12-22';
  const m = (notas, periodo = set_nov, hoje = HOJE) => mesesDaMedia({ notas, periodo, hoje, documento: EMP });
  const igual = (r, meses, desde = null, ate = null, vazios = '', emCurso = null) => r.meses.join(' ') === meses && r.desde === desde && r.ate === ate
    && r.vazios.map(v => v.de + '/' + v.ate).join(' ') === vazios && r.emCurso === emCurso;
  let r;
  r = m(compras('2026-10-22', '2026-11-30')); chk('as notas que começam em 22/10: só novembro', igual(r, '2026-11', '2026-10-22'), r);
  r = m(compras('2026-09-28', '2026-11-30', 2)); chk('as que começam em 28/09: outubro e novembro', igual(r, '2026-10 2026-11', '2026-09-28'), r);
  r = m(compras('2026-08-04', '2026-12-10')); chk('com as notas de antes do período, os três meses', igual(r, '2026-09 2026-10 2026-11'), r);
  r = m(compras('2026-10-06', '2026-11-30'), { de: '2026-10', ate: '2026-11' }); chk('até 5 dias sem as notas não cortam o mês', igual(r, '2026-10 2026-11'), r);
  r = m(compras('2026-10-07', '2026-11-30'), { de: '2026-10', ate: '2026-11' }); chk('do sexto em diante, cortam', igual(r, '2026-11', '2026-10-07'), r);
  r = m(compras('2026-08-20', '2026-11-30', 20)); chk('quem compra de 20 em 20 dias está com as notas inteiras', igual(r, '2026-09 2026-10 2026-11'), r);
  r = m(compras('2026-09-28', '2026-11-30', 20)); chk('ou começou em 28/09, pelo ritmo dele', igual(r, '2026-10 2026-11', '2026-09-28'), r);
  r = m(compras('2026-11-07', '2026-11-08')); chk('com dois dias de compra, não dá pra saber: o período fica como está', igual(r, '2026-09 2026-10 2026-11'), r);
  r = m(compras('2026-08-04', '2026-11-10')); chk('as que terminam em 10/11: sem novembro', igual(r, '2026-09 2026-10', null, '2026-11-10'), r);
  r = m(compras('2026-08-04', '2026-11-22')); chk('uns dias sem comprar no fim do mês não são nota que falta', igual(r, '2026-09 2026-10 2026-11'), r);
  const semSetembro = [...compras('2026-08-01', '2026-08-31'), ...compras('2026-09-28', '2026-11-30')];
  r = m(semSetembro); chk('o mês que ninguém importou, no começo do período: as notas começam depois dele', igual(r, '2026-10 2026-11', '2026-09-28'), r);
  r = m(semSetembro, { de: '2026-08', ate: '2026-11' }); chk('e no meio: agosto, outubro e novembro', igual(r, '2026-08 2026-10 2026-11', null, null, '2026-09-01/2026-09-27'), r);
  r = m(compras('2026-08-03', '2026-10-28', 14)); chk('quem compra todo mês, com o último mês sem nenhuma: ele não conta como zero', igual(r, '2026-09 2026-10', null, null, '2026-11-01/2026-11-30'), r);
  const out_dez = { de: '2026-10', ate: '2026-12' };
  r = m(compras('2026-08-04', '2026-11-30'), out_dez); chk('o mês de hoje não entra', igual(r, '2026-10 2026-11', null, null, '', '2026-12'), r);
  r = m(compras('2026-08-04', '2026-12-28'), out_dez, '2027-01-04'); chk('terminado, entra', igual(r, '2026-10 2026-11 2026-12'), r);
  r = m(compras('2026-08-04', '2026-11-30'), out_dez, '2027-01-04'); chk('no começo do mês seguinte, as notas dele ainda não chegaram', igual(r, '2026-10 2026-11', null, '2026-11-30'), r);
  r = m([...compras('2026-10-22', '2026-11-30'), ...compras('2026-08-01', '2026-11-30', 1, { modelo: 'nfse' }), ...compras('2026-08-01', '2026-11-30', 1, { emit_doc: '11222333000262' })]);
  chk('a NFS-e e a nota de entrada que a própria empresa emitiu (a filial também) não contam', igual(r, '2026-11', '2026-10-22'), r);
  chk('sem período ou sem nota', mesesDaMedia({}).meses.length === 0 && igual(m([]), '2026-09 2026-10 2026-11'));

  chk('o período por extenso', periodoPorExtenso('2026-10', '2026-10') === 'outubro de 2026' && periodoPorExtenso('2026-10', '2026-11') === 'outubro e novembro de 2026'
    && periodoPorExtenso('2026-09', '2026-11') === 'setembro a novembro de 2026' && periodoPorExtenso('2026-12', '2027-01') === 'dezembro de 2026 e janeiro de 2027'
    && periodoPorExtenso('2026-12', '2027-02') === 'dezembro de 2026 a fevereiro de 2027' && periodoPorExtenso('', '2026-10') === '');
  chk('os meses com um de fora no meio', mesesPorExtenso(['2026-08', '2026-10', '2026-11']) === 'agosto, outubro e novembro de 2026'
    && mesesPorExtenso(['2026-11', '2027-01', '2027-02']) === 'novembro de 2026, janeiro e fevereiro de 2027' && mesesPorExtenso([]) === '');
  const t = (notas, periodo, hoje, formal) => textoDaCobertura(m(notas, periodo, hoje), { formal, meses: mesesEntre((periodo || set_nov).de, (periodo || set_nov).ate).length });
  chk('o texto da tela', t(compras('2026-10-22', '2026-11-30')) === 'As notas de compra de mercadoria começam em 22/10/2026. A média por mês usa só o mês com as notas inteiras: novembro de 2026. Se a empresa comprou antes disso, importe os XML das compras.', t(compras('2026-10-22', '2026-11-30')));
  chk('o do relatório, formal e sem o que fazer', t(compras('2026-10-22', '2026-11-30'), set_nov, HOJE, true) === 'As notas de compra de mercadorias analisadas começam em 22/10/2026. A média mensal considera apenas o mês com as notas completas: novembro de 2026.');
  chk('o mês que falta no meio', t(semSetembro, { de: '2026-08', ate: '2026-11' }) === 'Não há nota de compra de mercadoria de 01/09/2026 a 27/09/2026. A média por mês usa só os meses com as notas inteiras: agosto, outubro e novembro de 2026. Se a empresa comprou nesses dias, importe os XML das compras.');
  chk('só o mês de hoje de fora', t(compras('2026-08-04', '2026-11-30'), out_dez) === 'Dezembro de 2026 ainda não terminou. A média por mês usa só os meses que já terminaram: outubro e novembro de 2026.'
    && t(compras('2026-08-04', '2026-11-30'), out_dez, HOJE, true) === 'A média mensal considera apenas os meses já encerrados: outubro e novembro de 2026.');
  chk('nenhum mês inteiro', t(compras('2026-10-22', '2026-11-30'), { de: '2026-09', ate: '2026-10' }) === 'As notas de compra de mercadoria começam em 22/10/2026. Nenhum mês do período tem as notas inteiras: a média por mês não aparece. Se a empresa comprou antes disso, importe os XML das compras.');
  chk('num mês só, sem falar de média', t(compras('2026-10-22', '2026-11-30'), { de: '2026-10', ate: '2026-10' }) === 'As notas de compra de mercadoria começam em 22/10/2026. Se a empresa comprou antes disso, importe os XML das compras.');
  chk('as notas inteiras: nada a dizer', t(compras('2026-08-04', '2026-12-10')) === '' && textoDaCobertura(null) === '');

  // na análise: uma nota de R$ 100,00 por dia do fornecedor normal, de 22/10 a 30/11 (10 em outubro, 30 em novembro), a 11%
  const lista = compras('2026-10-22', '2026-11-30').map((n, i) => ({ ...n, id: 'd' + i, status: 'autorizada', emit_nome: 'DISTRIBUIDORA', emit_crt: 3 }));
  const seus = lista.map(n => ({ documento_id: n.id, codigo: 'B', descricao: 'BALANÇA', ncm: '84238190', cfop: '5102', valor_total: 100 }));
  const an = (periodo, hoje = HOJE, ns = lista, is = seus) => analisar({ notas: ns, itens: is, tabela: tab, aliq, empresa: { documento: EMP, cnae: '4711302', regime: 'presumido' }, periodo, hoje });
  let c = an(set_nov).compras;
  chk('a média é a de novembro, não a soma por três', perto(c.total.estimado, 440) && perto(c.porMes.estimado, 330) && c.porMes.meses.join() === '2026-11' && c.meses === 3, c.porMes);
  c = an({ de: '2026-10', ate: '2026-10' }).compras;
  chk('num mês só, o total dele', perto(c.porMes.estimado, 110) && c.porMes.meses.join() === '2026-10' && c.meses === 1, c.porMes);
  c = an({ de: '2026-09', ate: '2026-10' }).compras;
  chk('sem nenhum mês inteiro, sem média', c.porMes.estimado === 0 && c.porMes.meses.length === 0 && perto(c.total.estimado, 110), c.porMes);
  chk('o aviso na análise', an(set_nov).avisos.some(x => /começam em 22\/10\/2026/.test(x)));
  const inteiras = [...lista, ...compras('2026-08-04', '2026-10-21').map((n, i) => ({ ...n, id: 'e' + i, status: 'autorizada', emit_nome: 'DISTRIBUIDORA', emit_crt: 3 }))];
  const ai = an(set_nov, HOJE, inteiras, inteiras.map(n => ({ documento_id: n.id, codigo: 'B', descricao: 'BALANÇA', ncm: '84238190', cfop: '5102', valor_total: 100 })));
  chk('com as notas inteiras, a soma pelos três meses, sem aviso', perto(ai.compras.porMes.estimado, 91 * 11 / 3) && ai.compras.porMes.meses.length === 3 && !ai.avisos.some(x => /média por mês/.test(x)), ai.compras.porMes);
  const serv = [{ id: 'n1', modelo: 'nfse', tipo: 'entrada', status: 'autorizada', data_emissao: '2026-10-20', emit_doc: '66555444000133', emit_nome: 'CONTABILIDADE', emit_crt: 3 }];
  const as = an(set_nov, HOJE, serv, [{ documento_id: 'n1', codigo: '171901', descricao: 'Honorários', valor_total: 600 }]);
  chk('só com serviço tomado: o aviso de que não há nota de mercadoria', as.avisos.some(x => /são só de serviços/.test(x)) && as.compras.porMes.meses.length === 3, as.avisos);
}

console.log('A empresa que não é cliente: as notas lidas dos XML, sem gravar');
{
  // a empresa (a matriz e uma filial), dois fornecedores e uma nota entre outras duas empresas, que fica de fora
  const MAT = '11222333000181', FIL = '11222333000262', NORMAL = '99888777000166', SIMPLES = '88777666000155';
  const nf = (chave, o, its) => ({ doc: { chave, modelo: '55', tp_nf: 1, finalidade: 1, status: 'autorizada', data_emissao: '2026-10-05', ...o }, itens: its });
  const it = (ncm, cfop, v) => ({ n_item: 1, codigo: 'C' + ncm, descricao: 'ITEM ' + ncm, ncm, cfop, valor_total: v, quantidade: 1 });
  const lidas = [
    nf('K1', { emit_doc: MAT, emit_nome: 'EMPRESA DE FORA LTDA', emit_crt: 1, dest_doc: '12345678909' }, [it('22030000', '5102', 100)]),
    nf('K2', { emit_doc: FIL, emit_nome: 'EMPRESA DE FORA LTDA', emit_crt: 1, dest_doc: '44555666000177', data_emissao: '2026-11-10' }, [it('02011000', '5102', 200)]),
    nf('K3', { emit_doc: NORMAL, emit_nome: 'DISTRIBUIDORA', emit_crt: 3, dest_doc: MAT, dest_nome: 'EMPRESA DE FORA' }, [it('22030000', '6102', 1000)]),
    nf('K4', { emit_doc: SIMPLES, emit_nome: 'LOJINHA', emit_crt: 1, dest_doc: MAT }, [it('34011190', '5102', 300)]),
    nf('K5', { emit_doc: MAT, emit_crt: 1, tp_nf: 0, dest_doc: '98765432100', dest_nome: 'PRODUTOR' }, [it('10059010', '1102', 50)]),
    nf('K6', { emit_doc: '55444333000122', emit_nome: 'OUTRA', dest_doc: '66555444000133' }, [it('84', '5102', 999)]),
    nf('K1', { emit_doc: MAT, emit_nome: 'EMPRESA DE FORA LTDA', emit_crt: 1 }, [it('22030000', '5102', 100)]),
  ];
  const cands = empresasDasNotas(lidas);
  chk('a empresa das notas é a que está em mais notas (a matriz e a filial juntas, pela raiz)', cands[0].doc === MAT && cands[0].notas === 6 && cands[0].emitidas === 4 && cands[0].recebidas === 2, cands[0]);
  chk('o nome que mais aparece e o CRT das notas que ela emitiu', cands[0].nome === 'EMPRESA DE FORA LTDA' && cands[0].crt === 1, cands[0]);
  chk('as outras vêm depois, cada uma com as notas dela', cands.find(c => c.doc === NORMAL).notas === 1 && cands.find(c => c.doc === NORMAL).crt === 3);
  const { notas, itens, fora } = notasDaEmpresa(lidas, MAT, new Set(['K4']));
  const tipo = k => (notas.find(n => n.chave === k) || {}).tipo;
  chk('a que ela emitiu é venda, também a da filial', tipo('K1') === 'saida' && tipo('K2') === 'saida');
  chk('a que ela recebeu é compra, e a de entrada que ela mesma emitiu (tpNF 0) também', tipo('K3') === 'entrada' && tipo('K4') === 'entrada' && tipo('K5') === 'entrada');
  chk('a de outra empresa fica de fora e a repetida entra uma vez', fora.deOutra === 1 && fora.repetidas === 1 && notas.length === 5, fora);
  chk('o cancelamento lido junto vale', notas.find(n => n.chave === 'K4').status === 'cancelada');
  chk('os ids são da tela e os itens apontam pra nota', notas.every(n => /^x\d+$/.test(n.id)) && itens.length === 5 && itens.every(i => notas.some(n => n.id === i.documento_id)));
  chk('o período: dos meses das notas', JSON.stringify(periodoDasNotas(notas)) === JSON.stringify({ de: '2026-10', ate: '2026-11' }));
  const muitas = Array.from({ length: 15 }, (_, i) => ({ tipo: 'saida', data_emissao: `${2025 + Math.floor((i + 9) / 12)}-${String((i + 9) % 12 + 1).padStart(2, '0')}-05` }));
  // de 10/2025 a 12/2026 são 15 meses: ficam os 12 mais recentes
  chk('com mais de 12 meses, os 12 mais recentes', JSON.stringify(periodoDasNotas(muitas, 12)) === JSON.stringify({ de: '2026-01', ate: '2026-12' }), periodoDasNotas(muitas, 12));
  chk('sem nota com data, sem período', periodoDasNotas([]) === null);
  chk('o regime pelo CRT', regimeDoCrt(1) === 'Simples Nacional' && regimeDoCrt(2) === 'Simples Nacional' && regimeDoCrt(4) === 'MEI'
    && regimeDoCrt(3) === 'Presumido ou Real' && regimeDoCrt(null) === '' && regimeDoCrt('') === '' && REGIMES_DA_EMPRESA.includes(regimeDoCrt(3)));
  chk('ela revende a bebida (uso pessoal), a compra dela é revenda', vendeUsoPessoal(notas, itens) === true);
  chk('sem a venda da bebida, não', vendeUsoPessoal(notas.filter(n => n.chave !== 'K1'), itens) === false);
  const bonif = [{ id: 'b1', tipo: 'saida', modelo: '55' }], bonifIt = [{ documento_id: 'b1', ncm: '22030000', cfop: '5910' }];
  chk('a bonificação da bebida não conta como revenda', vendeUsoPessoal(bonif, bonifIt) === false);
  // a compra da bebida do fornecedor normal: sem o CNAE, a revenda vista nas vendas dá o crédito; o CNAE digitado manda
  const per = { de: '2026-10', ate: '2026-11' };
  const credBebida = emp => (analisar({ notas, itens, tabela: tab, empresa: emp, periodo: per }).compras.fornecedores.find(f => f.doc === NORMAL) || {}).estimado;
  chk('sem o CNAE e sem revenda vista, a bebida não dá crédito (uso pessoal)', credBebida({ documento: MAT, comercio: false }) === 0);
  chk('sem o CNAE, com a revenda vista nas vendas, dá', credBebida({ documento: MAT, comercio: true }) > 0);
  chk('com o CNAE digitado, vale o ramo dele', credBebida({ documento: MAT, cnae: '4723700', comercio: false }) > 0 && credBebida({ documento: MAT, cnae: '6920601', comercio: true }) === 0);
}

console.log('Os textos');
chk('o NCM com os pontos', ncmComPontos('02011000') === '0201.10.00' && ncmComPontos('1905') === '1905');
chk('o dinheiro', brl(1234.5) === '1.234,50');

console.log(falhas ? `\n${falhas} falha(s)` : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
