// A Conferência SEDIF/DeSTDA (assets/js/destda.js, 27/10/2026): a nota de fora do RS a 4% (o diferencial de alíquota), a
// ração pet dos estados da regra (o ICMS-ST na entrada), a leitura dos estados e o mês. Dados inventados (CNPJ com o
// dígito errado, nada de cliente). Rodar com: node tests/destda.test.mjs
import { lerUfs, ncmDaRegra, ncmFormatado, ehQuatro, regraDoItem, notaDeFora, conferirEmpresa, mesAnterior, limitesDoMes,
  rotuloDoMes, situacaoDaEmpresa, difalDaNota, stDaNota, stRetido, stSemBase, agruparNotas, nomeTem, ondeNoNome, foraQueTira, lerNomes, classificarItem,
  ALIQUOTA_INTERNA_RS, UFS, dataDoMes, noMes, entrouNoutroMes, saiuDoMes, viradaDoMes, DIAS_DA_VIRADA, primeiroDoMesSeguinte,
  problemaDaEntrada, entradaSugerida, dadosDaChave, cnpjFormatado, chaveDaNota, datasDaLista, aplicarLista, faltamPorEmpresa,
  empresasDaConferencia, semCompraNaDominio, MERCADORIA_NA_DOMINIO, doSimplesImportada, valorDaOperacao, difalDoSimples, ORIGEM_IMPORTADA } from '../assets/js/destda.js';
import { clientesDaSedif } from '../supabase/functions/ponte/entradas.js';

let falhas = 0;
const chk = (nome, cond, extra) => { if (!cond) falhas++; console.log((cond ? '  ✓ ' : '  ✗ ') + nome + (!cond && extra !== undefined ? ' → ' + JSON.stringify(extra) : '')); };

const EMPRESA = '11222333000100', FORNECEDOR = '44555666000100';
const RACAO = { id: 'r1', nome: 'Ração pet', ncm: '23091000', ufs: ['SC', 'BA', 'GO', 'RN', 'RO', 'SP'], ativo: true };
const nota = (id, o = {}) => ({ id, tipo: 'entrada', status: 'autorizada', emit_uf: 'SC', emit_doc: FORNECEDOR, dest_doc: EMPRESA,
  data_emissao: '2026-09-10', numero: '100', emit_nome: 'FORNECEDOR TESTE SA', ...o });
const item = (n, o = {}) => ({ n_item: n, ncm: '85163100', descricao: 'SECADOR', valor_total: 1000, icms_base: 1000, icms_aliquota: 4, icms_valor: 40,
  icms_st_valor: 0, ...o });

console.log('Os estados da regra:');
chk('lê separado por vírgula, ponto e vírgula ou espaço, em maiúscula e sem repetir', JSON.stringify(lerUfs('sc, ba; GO rn  sc')) === JSON.stringify({ ufs: ['SC', 'BA', 'GO', 'RN'], invalidas: [] }));
chk('o que não é estado volta à parte', JSON.stringify(lerUfs('SP, XX, sao paulo').invalidas) === JSON.stringify(['XX', 'SAO', 'PAULO']));
chk('vazio = nenhum', lerUfs('').ufs.length === 0 && lerUfs(null).ufs.length === 0);
chk('as 27 UFs', UFS.length === 27 && UFS.includes('DF') && UFS.includes('RS'));

console.log('O NCM:');
chk('o NCM da regra vai de 2 a 8 dígitos, sem os pontos', ncmDaRegra('2309.10.00') === '23091000' && ncmDaRegra('23') === '23' && ncmDaRegra('2') === null && ncmDaRegra('230910001') === null);
chk('formatado com os pontos', ncmFormatado('23091000') === '2309.10.00' && ncmFormatado('2309') === '2309' && ncmFormatado('230910') === '2309.10');

console.log('A alíquota de 4%:');
chk('4, "4.00" e "4.0000" são 4%', ehQuatro(4) && ehQuatro('4.00') && ehQuatro('4.0000'));
chk('12%, vazio e nulo não', !ehQuatro(12) && !ehQuatro('') && !ehQuatro(null) && !ehQuatro(undefined) && !ehQuatro(4.01));

console.log('A regra de ST do item:');
chk('ração pet de SP entra', regraDoItem(item(1, { ncm: '23091000' }), 'SP', [RACAO]) === RACAO);
chk('de um estado fora da lista, não', regraDoItem(item(1, { ncm: '23091000' }), 'PR', [RACAO]) === null);
chk('outro NCM do capítulo 23, não', regraDoItem(item(1, { ncm: '23099010' }), 'SP', [RACAO]) === null);
chk('a regra desligada não vale', regraDoItem(item(1, { ncm: '23091000' }), 'SP', [{ ...RACAO, ativo: false }]) === null);
const LARGA = { id: 'r2', nome: 'Capítulo 23', ncm: '23', ufs: ['SP'], ativo: true };
chk('com duas regras que servem, a mais específica', regraDoItem(item(1, { ncm: '23091000' }), 'SP', [LARGA, RACAO]) === RACAO && regraDoItem(item(1, { ncm: '23099010' }), 'SP', [LARGA, RACAO]) === LARGA);
chk('item sem NCM, nada', regraDoItem(item(1, { ncm: null }), 'SP', [RACAO]) === null);

console.log('A nota que entra na conferência:');
chk('compra de SC da empresa: entra', notaDeFora(nota('a'), EMPRESA));
chk('compra do RS: não', !notaDeFora(nota('a', { emit_uf: 'RS' }), EMPRESA));
chk('cancelada: não', !notaDeFora(nota('a', { status: 'cancelada' }), EMPRESA));
chk('saída: não', !notaDeFora(nota('a', { tipo: 'saida' }), EMPRESA));
chk('a nota de entrada que a própria empresa emite (o retorno do depósito): não', !notaDeFora(nota('a', { emit_doc: EMPRESA, emit_uf: 'SP' }), EMPRESA));
chk('a empresa não é a destinatária: não', !notaDeFora(nota('a', { dest_doc: '99888777000100' }), EMPRESA));
chk('sem a UF do fornecedor: não', !notaDeFora(nota('a', { emit_uf: '' }), EMPRESA));

console.log('A conferência da empresa:');
const docs = [
  nota('n3', { numero: '300', data_emissao: '2026-09-20', emit_uf: 'SP' }),
  nota('n1', { numero: '100', data_emissao: '2026-09-05' }),
  nota('n2', { numero: '200', data_emissao: '2026-09-05', emit_uf: 'RS' }),
  nota('n4', { numero: '400', data_emissao: '2026-09-25', emit_uf: 'GO' }),
  nota('n5', { numero: '500', data_emissao: '2026-09-26', status: 'cancelada' })
];
const itens = new Map([
  ['n1', [item(2, { valor_total: 500, icms_base: 500, icms_valor: 20 }), item(1), item(3, { icms_aliquota: 12, icms_valor: 120 })]],
  ['n2', [item(1)]],
  ['n3', [item(1, { ncm: '23091000', icms_aliquota: 12, icms_valor: 60, valor_total: 500, icms_base: 500 }), item(2, { icms_aliquota: null, icms_base: null, icms_valor: 0, valor_total: 30 })]],
  ['n4', [item(1, { ncm: '23091000', icms_aliquota: 4, icms_valor: 8, valor_total: 200, icms_base: 200, icms_st_valor: 35.5 })]],
  ['n5', [item(1)]]
]);
const c = conferirEmpresa(docs, itens, [RACAO], EMPRESA);
chk('o diferencial: as notas de fora a 4%, por data e número (a do RS, a cancelada e a ração a 4% de GO, que vai só pro ST, não)',
  c.diferencial.map(x => x.doc.id).join(',') === 'n1', c.diferencial.map(x => x.doc.id));
chk('na nota, só os itens a 4%, em ordem', c.diferencial[0].itens.map(i => i.n_item).join(',') === '1,2');
chk('os totais do diferencial, com o DIFAL (13% de 1.500)', JSON.stringify(c.totais.diferencial) === JSON.stringify({ notas: 1, itens: 2, valor: 1500, base: 1500, icms: 60, difal: 195 }), c.totais.diferencial);
chk('o DIFAL da nota: 13% da base dos itens a 4% (o item a 12% fica fora)', c.diferencial[0].difal === 195 && c.diferencial.length === 1, c.diferencial.map(x => x.difal));
chk('o ST: a ração de SP (mesmo a 12%) e a de GO', c.st.map(x => x.doc.id).join(',') === 'n3,n4' && c.st[0].itens.length === 1 && c.st[0].itens[0].regra === RACAO);
chk('o ST a recolher de cada nota: a de SP, 17% de 500 − 60 = 25; a de GO, com o ST retido pelo fornecedor, nada', c.st[0].recolher === 25 && c.st[1].recolher === 0, c.st.map(x => x.recolher));
chk('os totais do ST, com a base e o ICMS da conta, o que o fornecedor reteve, quantos itens sem retenção e o a recolher',
  JSON.stringify(c.totais.st) === JSON.stringify({ notas: 2, itens: 2, valor: 700, base: 500, icms: 60, retido: 35.5, semRetencao: 1, recolher: 25, semBase: 0, conferir: 0, fora: 0 }), c.totais.st);
const porNota = x => JSON.stringify(Object.fromEntries(Object.entries(x).filter(([k]) => !['doc', 'itens'].includes(k))));
chk('o totalizador por nota do diferencial: o valor, a base e o ICMS dos itens a 4% da nota e o DIFAL dela',
  porNota(c.diferencial[0]) === JSON.stringify({ difal: 195, valor: 1500, base: 1500, icms: 60 }), porNota(c.diferencial[0]));
chk('o totalizador por nota do ST: a de SP com a base e o ICMS da conta; a de GO, retida, sem base na conta e com o retido',
  porNota(c.st[0]) === JSON.stringify({ recolher: 25, valor: 500, base: 500, icms: 60, retido: 0 })
  && porNota(c.st[1]) === JSON.stringify({ recolher: 0, valor: 200, base: 0, icms: 0, retido: 35.5 }), [porNota(c.st[0]), porNota(c.st[1])]);
chk('sem regra nenhuma, o ST fica vazio', conferirEmpresa(docs, itens, [], EMPRESA).st.length === 0);
chk('nenhuma nota sem a alíquota aqui', c.semAliquota.length === 0);
const antiga = conferirEmpresa([nota('v')], new Map([['v', [item(1, { icms_aliquota: null, icms_base: null, icms_valor: 40 })]]]), [RACAO], EMPRESA);
chk('a nota importada antes de 27/10 (ICMS destacado sem a alíquota) é apontada pra importar de novo, e a empresa fica "a conferir"',
  antiga.semAliquota.map(d => d.id).join(',') === 'v' && antiga.diferencial.length === 0 && situacaoDaEmpresa(antiga, true) === 'a_conferir');
chk('o item sem ICMS nenhum (fornecedor do Simples) não é nota incompleta', conferirEmpresa([nota('s')], new Map([['s', [item(1, { icms_aliquota: null, icms_base: null, icms_valor: 0 })]]]), [], EMPRESA).semAliquota.length === 0);
chk('os centavos somam certo', conferirEmpresa([nota('x')], new Map([['x', [item(1, { valor_total: 0.1, icms_base: 0.1, icms_valor: 0.1 }), item(2, { valor_total: 0.2, icms_base: 0.2, icms_valor: 0.2 })]]]), [], EMPRESA).totais.diferencial.valor === 0.3);

console.log('O DIFAL:');
chk('a nota que a Thalia calculou (27/10/2026): base 18.038,16 a 4%, sem o IPI → DIFAL 2.344,96 (17% − 4%)',
  ALIQUOTA_INTERNA_RS === 17 && difalDaNota([{ icms_base: 18038.16, icms_aliquota: 4 }]) === 2344.96);
chk('a base de vários itens soma antes de arredondar: na nota inteira (2 × 0,10 → 0,03; item a item daria 0,02)', difalDaNota([{ icms_base: 0.1 }, { icms_base: 0.1 }]) === 0.03);
chk('meio centavo arredonda pra cima (0,50 × 13% = 0,065 → 0,07)', difalDaNota([{ icms_base: 0.5 }]) === 0.07);
chk('sem a base, zero', difalDaNota([{ icms_base: null }]) === 0 && difalDaNota([]) === 0 && difalDaNota(null) === 0);
chk('outra alíquota interna, outra diferença (25% − 4% = 21%)', difalDaNota([{ icms_base: 1000 }], 25) === 210);

console.log('O ICMS-ST da ração:');
const PETS = [{ icms_base: 566.05, icms_valor: 67.93 }, { icms_base: 1900.27, icms_valor: 228.03 }, { icms_base: 398.66, icms_valor: 47.84 }];
chk('a nota de ração que a Thalia calculou (27/10/2026): três rações de SC a 12%, base 2.864,98 × 17% − ICMS 343,80 → ST 143,25, sem MVA',
  stDaNota(PETS) === 143.25);
chk('a ração de cavalo (2309.90.10, a da nota da Thalia) não é ração pet: fora da regra', regraDoItem(item(1, { ncm: '23099010' }), 'SC', [RACAO]) === null);
const daThalia = conferirEmpresa([nota('t', { emit_uf: 'SC' })], new Map([['t', [
  item(1, { ncm: '23099010', descricao: 'RACAO CAVALO', icms_aliquota: 12, icms_base: 5134.12, icms_valor: 616.09, valor_total: 13097.25 }),
  ...PETS.map((p, k) => item(k + 2, { ncm: '23091000', icms_aliquota: 12, valor_total: p.icms_base, ...p }))]]]), [RACAO], EMPRESA);
chk('a nota inteira: só as três rações pet no ST, 143,25 a recolher; nada no diferencial', daThalia.st[0].itens.length === 3 && daThalia.st[0].recolher === 143.25
  && daThalia.totais.st.recolher === 143.25 && daThalia.diferencial.length === 0, daThalia.totais.st);
chk('o totalizador da nota da Thalia: base 2.864,98 e ICMS 343,80 (a soma das três rações, sem somar à mão)',
  daThalia.st[0].base === 2864.98 && daThalia.st[0].icms === 343.8, [daThalia.st[0].base, daThalia.st[0].icms]);
chk('o item com o ST retido pelo fornecedor fica fora da conta', stRetido({ icms_st_valor: 5 }) && stDaNota([{ icms_base: 100, icms_valor: 12, icms_st_valor: 5 }]) === 0
  && stDaNota([{ icms_base: 100, icms_valor: 12, icms_st_valor: 5 }, { icms_base: 100, icms_valor: 12 }]) === 5);
const semBase = conferirEmpresa([nota('b', { emit_uf: 'SP' })], new Map([['b', [item(1, { ncm: '23091000', icms_aliquota: null, icms_base: null, icms_valor: 0, valor_total: 300 })]]]), [RACAO], EMPRESA);
chk('o item sem a base do ICMS (fornecedor do Simples) fica fora da conta e é contado pra conferir', stSemBase({ icms_base: null })
  && semBase.st[0].recolher === 0 && semBase.totais.st.semBase === 1 && semBase.semAliquota.length === 0);
chk('ICMS destacado acima dos 17%: nada a recolher, sem valor negativo', stDaNota([{ icms_base: 100, icms_valor: 20 }]) === 0);
const pet4 = conferirEmpresa([nota('p', { emit_uf: 'SP' })], new Map([['p', [item(1, { ncm: '23091000', icms_aliquota: 4, icms_base: 1000, icms_valor: 40, valor_total: 1000 })]]]), [RACAO], EMPRESA);
chk('a ração pet a 4% de SP vai só pro ST (17% de 1.000 − 40 = 130), sem o DIFAL em dobro', pet4.diferencial.length === 0 && pet4.st[0].recolher === 130);

console.log('Agrupar as notas por data e por fornecedor (pedido do Samuel):');
const ag = conferirEmpresa([
  nota('a1', { numero: '10', data_emissao: '2026-09-12', emit_nome: 'ZETA SA', emit_doc: '77000000000100' }),
  nota('a2', { numero: '11', data_emissao: '2026-09-05', emit_nome: 'ALFA SA', emit_doc: '88000000000100' }),
  nota('a3', { numero: '12', data_emissao: '2026-09-12', emit_nome: 'ALFA SA', emit_doc: '88.000.000/0001-00' }),
  nota('a4', { numero: '13', data_emissao: '2026-09-20', emit_nome: 'ÁGUA SEM CNPJ', emit_doc: null })
], new Map([['a1', [item(1, { icms_base: 0.05, valor_total: 0.05, icms_valor: 0 })]], ['a2', [item(1, { icms_base: 0.05, valor_total: 0.05, icms_valor: 0 }), item(2)]],
  ['a3', [item(1, { icms_base: 100.10, valor_total: 100.10, icms_valor: 4 })]], ['a4', [item(1, { icms_base: 200, valor_total: 200, icms_valor: 8 })]]]), [], EMPRESA);
const porData = agruparNotas(ag.diferencial, 'data');
chk('por data: na ordem das datas, as notas do mesmo dia juntas', JSON.stringify(porData.map(gr => [gr.chave, gr.notas.map(x => x.doc.numero)]))
  === JSON.stringify([['2026-09-05', ['11']], ['2026-09-12', ['10', '12']], ['2026-09-20', ['13']]]), porData.map(gr => [gr.chave, gr.notas.map(x => x.doc.numero)]));
const dia12 = porData[1].total;
chk('o subtotal do dia soma o DIFAL de cada nota (já arredondado), em centavos: 0,01 + 13,01 = 13,02', dia12.notas === 2 && dia12.itens === 2
  && dia12.difal === 13.02 && dia12.base === 100.15 && dia12.icms === 4 && dia12.valor === 100.15 && !('recolher' in dia12), dia12);
const porForn = agruparNotas(ag.diferencial, 'fornecedor');
chk('por fornecedor: o mesmo CNPJ com e sem pontuação é um fornecedor só, na ordem do nome; sem CNPJ, pelo nome', JSON.stringify(porForn.map(gr => [gr.doc.emit_nome, gr.notas.map(x => x.doc.numero)]))
  === JSON.stringify([['ÁGUA SEM CNPJ', ['13']], ['ALFA SA', ['11', '12']], ['ZETA SA', ['10']]]), porForn.map(gr => [gr.doc.emit_nome, gr.notas.map(x => x.doc.numero)]));
chk('o subtotal do fornecedor: 3 itens, o DIFAL de 130,01 + 13,01', porForn[1].total.itens === 3 && porForn[1].total.difal === 143.02, porForn[1].total);
const stAg = agruparNotas(conferirEmpresa([nota('s1', { emit_uf: 'SP' }), nota('s2', { emit_uf: 'SP', numero: '101' })],
  new Map([['s1', [item(1, { ncm: '23091000', icms_aliquota: 12, icms_base: 500, icms_valor: 60 })]], ['s2', [item(1, { ncm: '23091000', icms_aliquota: 12, icms_base: 250, icms_valor: 30, icms_st_valor: 7.5 })]]]),
  [RACAO], EMPRESA).st, 'fornecedor');
chk('no ST, o subtotal leva o retido e o a recolher', stAg.length === 1 && stAg[0].total.recolher === 25 && stAg[0].total.retido === 7.5 && !('difal' in stAg[0].total), stAg[0] && stAg[0].total);
chk('sem notas, nenhum grupo', agruparNotas([], 'data').length === 0 && agruparNotas(null, 'fornecedor').length === 0);

console.log('Os nomes: a ração de cão e gato com o NCM 2309.90.10 (pedido da Thalia e do Samuel, 28/10/2026):');
const PET = { ...RACAO, nomes_entram: ['CÃO', 'CÃES', 'GATO', 'CAT', 'GRAN NATURE', 'G. N.', 'SOFT C.'], nomes_fora: ['CAVALO', 'EQUINO', 'EQUIMIL', 'BEZERRO', 'TERNERON', 'PEIXE', 'PÁSSARO'] };
chk('a palavra no começo de uma palavra do nome: o plural e o acento entram', nomeTem('RACAO GATOS ADULTOS', 'GATO') && nomeTem('RAÇÃO CÃES 15KG', 'CAES') && nomeTem('RACAO CAES', 'CÃES'));
chk('a palavra de até 3 letras, só inteira: CAT não pega CATARINENSE; CÃO não pega CAOS', !nomeTem('RACAO CATARINENSE BOVINOS', 'CAT') && nomeTem('PREMIUM CAT 10KG', 'CAT') && !nomeTem('CAOS', 'CÃO'));
chk('o trecho em sequência, sem a pontuação: GRAN NATURE, G. N. e SOFT C.', nomeTem('GRAN NATURE ADULTOS 15 KG', 'GRAN NATURE') && nomeTem('G. N. ADULTO XTREME SUP. PREM. 15 KG', 'G. N.')
  && nomeTem('SOFT C. PREMIUM FRANGO E ARROZ 10,1 KG', 'SOFT C.') && !nomeTem('GRAN PLUS NATURE', 'GRAN NATURE') && !nomeTem('500 G NUTRI', 'G. N.'));
chk('a lista digitada: vírgula, ponto e vírgula ou linha, sem repetir (maiúscula e acento não contam), em maiúsculas como os nomes das notas',
  JSON.stringify(lerNomes('cão, gato; GRAN NATURE\nG. N.,  CAO , Gato,,')) === JSON.stringify(['CÃO', 'GATO', 'GRAN NATURE', 'G. N.']), lerNomes('cão, gato; GRAN NATURE\nG. N.,  CAO , Gato,,'));
const cl = (descricao, ncm = '23099010', uf = 'SC', regras = [PET]) => classificarItem({ ncm, descricao }, uf, regras);
chk('o NCM da regra entra direto: a palavra de fora sozinha no meio do nome não tira (o sabor), e o item a leva em `cede`',
  cl('RACAO GATOS ADULTOS SABOR PEIXE', '23091000').como === 'ncm' && cl('RACAO GATOS ADULTOS SABOR PEIXE', '23091000').cede === 'PEIXE'
  && cl('RACAO CAES ADULTOS', '23091000').como === 'ncm' && !('cede' in cl('RACAO CAES ADULTOS', '23091000')));
chk('o NCM da regra com o nome que abre por uma palavra de fora: fica fora (30/11/2026)', cl('EQUIMIL', '23091000').como === 'fora' && cl('EQUIMIL', '23091000').palavra === 'EQUIMIL');
chk('2309.90.10 com cão ou gato no nome: entra, dizendo a palavra', cl('RACAO CAES ADULTOS ZIGDOG CARNE PREMIUM').como === 'nome' && cl('RACAO CAES ADULTOS').palavra === 'CÃES'
  && cl('GRAN NATURE GATOS CASTRADOS SALMAO 10,1 KG').como === 'nome');
chk('pela marca: GRAN NATURE, G. N. e SOFT C. entram', ['GRAN NATURE ADULTOS 15 KG', 'G. N. ADULTO XTREME SUP. PREM. 15 KG', 'SOFT C. PREMIUM FRANGO E ARROZ 10,1 KG'].every(d => cl(d).como === 'nome'));
chk('cavalo e bezerro ficam fora, dizendo a palavra', cl('EQUIMIL WL SC/40KG').como === 'fora' && cl('EQUIMIL WL SC/40KG').palavra === 'EQUIMIL' && cl('TERNERON 10KG').como === 'fora');
chk('com as duas palavras, entra: o "sabor peixe" da ração de gato', cl('RACAO GATOS ADULTOS SABOR PEIXE').como === 'nome' && cl('RACAO PEIXES ORNAMENTAIS').como === 'fora');
chk('sem palavra de nenhuma lista: a conferir', cl('MARCA NOVA ADULTOS 15 KG').como === 'conferir' && cl('MARCA NOVA ADULTOS 15 KG').regra === PET);
chk('de estado fora da regra ou de outra posição do NCM: sem regra', cl('RACAO GATOS', '23099010', 'PR') === null && cl('RACAO GATOS', '23011000') === null
  && cl('RACAO GATOS', '') === null);
chk('a regra com o NCM de 4 dígitos pega a posição toda direto, sem os nomes — salvo o nome que abre por uma palavra de fora',
  cl('RACAO EQUINOS 40KG', '23099010', 'SC', [{ ...PET, ncm: '2309' }]).como === 'ncm' && cl('MARCA NOVA ADULTOS', '23099010', 'SC', [{ ...PET, ncm: '2309' }]).como === 'ncm'
  && cl('EQUIMIL', '23099010', 'SC', [{ ...PET, ncm: '2309' }]).como === 'fora');
const nm = conferirEmpresa([nota('p1', { numero: '601' }), nota('p2', { numero: '602', data_emissao: '2026-09-11' })], new Map([
  ['p1', [item(1, { ncm: '23099010', descricao: 'RACAO GATOS ADULTOS', icms_aliquota: 12, icms_base: 1000, icms_valor: 120, valor_total: 1000 }),
          item(2, { ncm: '23099010', descricao: 'EQUIMIL WL SC/40KG', icms_aliquota: 12, icms_base: 2000, icms_valor: 240, valor_total: 2000 }),
          item(3, { ncm: '23099010', descricao: 'MARCA NOVA ADULTOS 15 KG', icms_aliquota: 12, icms_base: 300, icms_valor: 36, valor_total: 300 })]],
  ['p2', [item(1, { ncm: '23099010', descricao: 'RACAO BEZERRO', icms_aliquota: 4, icms_base: 500, icms_valor: 20, valor_total: 500 }),
          item(2, { ncm: '23099010', descricao: 'MARCA NOVA FILHOTES', icms_aliquota: 4, icms_base: 100, icms_valor: 4, valor_total: 100 })]]
]), [PET], EMPRESA);
chk('na empresa: a de gato no ST (17% de 1.000 − 120 = 50), dizendo como entrou', nm.st.length === 1 && nm.st[0].itens.length === 1 && nm.st[0].recolher === 50
  && nm.st[0].itens[0].como === 'nome' && nm.st[0].itens[0].palavra === 'GATO', nm.st.map(x => [x.recolher, x.itens.map(i => i.como + ':' + i.palavra)]));
chk('a sem palavra fica a conferir, fora das duas contas, mesmo a 4%', nm.conferir.length === 2 && nm.conferir.map(x => x.itens.map(i => i.n_item).join()).join('|') === '3|2'
  && nm.totais.st.conferir === 2 && !nm.diferencial.some(x => x.itens.some(i => /MARCA NOVA/.test(i.descricao))), nm.conferir.map(x => x.itens.map(i => i.descricao)));
chk('a que o nome tirou da regra segue como qualquer item: a de bezerro a 4% vai pro DIFAL (13% de 500 = 65); o cavalo, a 12%, em nenhuma',
  nm.diferencial.length === 1 && nm.diferencial[0].difal === 65 && nm.fora.length === 2 && nm.totais.st.fora === 2
  && nm.fora[0].itens[0].palavra === 'EQUIMIL', [nm.diferencial.map(x => x.difal), nm.fora.map(x => x.itens.map(i => i.palavra))]);
chk('a empresa só com item a conferir aparece na conferência', situacaoDaEmpresa(conferirEmpresa([nota('q')], new Map([['q', [item(1, { ncm: '23099010', descricao: 'MARCA NOVA', icms_aliquota: 12 })]]]), [PET], EMPRESA), true) === 'a_conferir');
// as três notas da Thalia (28/10/2026, valores das notas; nomes dos produtos, sem fornecedor): R$ 88,16 + 87,71 + 7,38 = 183,25
const tres = conferirEmpresa([nota('t1', { numero: '1' }), nota('t2', { numero: '2' }), nota('t3', { numero: '3' })], new Map([
  ['t1', [item(1, { ncm: '23099010', descricao: 'RACAO CAES ADULTOS ZIGDOG CARNE PREMIUM 21% - 25 KG', icms_aliquota: 12, icms_base: 987.84, icms_valor: 118.54 }),
          item(2, { ncm: '23099010', descricao: 'RACAO GATOS ADULTOS DUNKO CARNE E FRANGO 26% - 25 KG', icms_aliquota: 12, icms_base: 775.38, icms_valor: 93.05 })]],
  ['t2', [item(1, { ncm: '23099010', descricao: 'GRAN NATURE ADULTOS 15 KG', icms_aliquota: 12, icms_base: 415.5, icms_valor: 49.86 }),
          item(2, { ncm: '23099010', descricao: 'GRAN NATURE GATOS CASTRADOS SALMAO 10,1 KG', icms_aliquota: 12, icms_base: 424, icms_valor: 50.88 }),
          item(3, { ncm: '23099010', descricao: 'SOFT C. PREMIUM FRANGO E ARROZ 10,1 KG', icms_aliquota: 12, icms_base: 277.3, icms_valor: 33.28 }),
          item(4, { ncm: '23099010', descricao: 'G. N. ADULTO XTREME SUP. PREM. 15 KG', icms_aliquota: 12, icms_base: 637.5, icms_valor: 76.5 })]],
  ['t3', [item(1, { ncm: '23099010', descricao: 'GRAN NATURE ADULTOS 15 KG', cfop: '6910', icms_aliquota: 12, icms_base: 41.55, icms_valor: 4.99 }),
          item(2, { ncm: '23099010', descricao: 'GRAN NATURE GATOS CASTRADOS SALMAO 10,1 KG', cfop: '6910', icms_aliquota: 12, icms_base: 42.4, icms_valor: 5.09 }),
          item(3, { ncm: '23099010', descricao: 'G. N. ADULTO XTREME SUP. PREM. 15 KG', cfop: '6910', icms_aliquota: 12, icms_base: 63.75, icms_valor: 7.65 })]]
]), [PET], EMPRESA);
chk('as três notas da Thalia, com a bonificação: 88,16 + 87,71 + 7,38 = 183,25, tudo pelo nome', tres.st.map(x => x.recolher).join('|') === '88.16|87.71|7.38'
  && tres.totais.st.recolher === 183.25 && tres.conferir.length === 0, [tres.st.map(x => x.recolher), tres.totais.st.recolher]);

// 30/11/2026, pedido da Thalia: numa nota de SC, o "molho p/ cães" entrava no ST pela palavra CÃES (e pela marca), e o
// tapete higiênico não é ração. A palavra de nomes_fora que abre o nome, ou o trecho de duas palavras ou mais, tira sempre
console.log('O que não é ração (30/11/2026, pedido da Thalia):');
const NAO_RACAO = { ...PET, nomes_fora: [...PET.nomes_fora, 'MOLHO', 'TAPETE HIGIÊNICO', 'FRANGO DE CORTE'] };
const MOLHO = 'MOLHO P/ CAES G.N. GRAN FINALE (12X1) 3KG', TAPETE = 'TAPETE HIGIENICO GRAN NATURE (12X7) FD';
const SACHE = 'Racao Umida Whiskas Sache Gato Adulto Carne Ao Molho 85g 20';
const cn = (descricao, ncm = '23099010', uf = 'SC') => classificarItem({ ncm, descricao }, uf, [NAO_RACAO]);
chk('onde o trecho está no nome: 0 quando abre o nome, a posição da palavra no meio, -1 sem ele',
  ondeNoNome(MOLHO, 'MOLHO') === 0 && ondeNoNome(SACHE, 'MOLHO') === 8 && ondeNoNome(SACHE, 'TAPETE') === -1 && ondeNoNome('', 'MOLHO') === -1
  && ondeNoNome(TAPETE, 'TAPETE HIGIÊNICO') === 0 && ondeNoNome('GRAN NATURE TAPETE HIGIENICO', 'TAPETE HIGIÊNICO') === 2,
  [ondeNoNome(MOLHO, 'MOLHO'), ondeNoNome(SACHE, 'MOLHO'), ondeNoNome('GRAN NATURE TAPETE HIGIENICO', 'TAPETE HIGIÊNICO')]);
chk('tira sempre: a palavra que abre o nome e o trecho de duas palavras ou mais em qualquer lugar; a sozinha no meio do nome, não',
  foraQueTira(NAO_RACAO, MOLHO) === 'MOLHO' && foraQueTira(NAO_RACAO, 'GRAN NATURE TAPETE HIGIENICO (12X7)') === 'TAPETE HIGIÊNICO'
  && foraQueTira(NAO_RACAO, 'RACAO INICIAL FRANGO DE CORTE 25KG') === 'FRANGO DE CORTE' && foraQueTira(NAO_RACAO, SACHE) === null
  && foraQueTira(NAO_RACAO, 'RACAO GATOS ADULTOS SABOR PEIXE') === null && foraQueTira(NAO_RACAO, 'PEIXES ORNAMENTAIS 100G') === 'PEIXE'
  && foraQueTira({}, MOLHO) === null && foraQueTira(null, MOLHO) === null);
chk('o molho p/ cães fica fora, mesmo com CÃES e a marca no nome, dizendo a palavra', cn(MOLHO, '23099060').como === 'fora' && cn(MOLHO, '23099060').palavra === 'MOLHO'
  && cl(MOLHO, '23099060').como === 'nome', [cn(MOLHO, '23099060'), cl(MOLHO, '23099060').como]);
chk('a ração de gato "carne ao molho" segue no ST: a palavra no meio do nome cede, e o item a leva em `cede`',
  cn(SACHE, '23099010', 'SP').como === 'nome' && cn(SACHE, '23099010', 'SP').palavra === 'GATO' && cn(SACHE, '23099010', 'SP').cede === 'MOLHO'
  && !('cede' in cn('RACAO GATOS ADULTOS')), cn(SACHE, '23099010', 'SP'));
chk('com o NCM da regra também: o molho fica fora; a ração "ao molho", não', cn(MOLHO, '23091000').como === 'fora' && cn(SACHE, '23091000', 'SP').como === 'ncm'
  && cn(SACHE, '23091000', 'SP').cede === 'MOLHO');
chk('o tapete higiênico: fora da posição da regra, a regra nem o vê; na posição dela, fica fora — no começo do nome ou depois da marca',
  cn(TAPETE, '96190000') === null && cn(TAPETE).como === 'fora' && cn(TAPETE).palavra === 'TAPETE HIGIÊNICO'
  && cn('GRAN NATURE TAPETE HIGIENICO (12X7) FD').como === 'fora' && cn(TAPETE, '23091000').como === 'fora', [cn(TAPETE), cn('GRAN NATURE TAPETE HIGIENICO (12X7) FD')]);
// a nota da Thalia (os valores da nota; os nomes dos produtos, sem fornecedor): três rações, o molho e o tapete
const itensDaNota = [
  item(1, { ncm: '23099060', descricao: MOLHO, icms_aliquota: 12, valor_total: 19.61, icms_base: 19.61, icms_valor: 2.35 }),
  item(2, { ncm: '96190000', descricao: TAPETE, icms_aliquota: 12, valor_total: 79.5, icms_base: 79.5, icms_valor: 9.54 }),
  item(3, { ncm: '23099010', descricao: 'SOFT CAT SELECT CASTRADOS FRUTOS DO MAR 10,1 KG', icms_aliquota: 12, valor_total: 299.1, icms_base: 299.1, icms_valor: 35.89 }),
  item(4, { ncm: '23099010', descricao: 'GRAN NATURE ADULTOS 15 KG', icms_aliquota: 12, valor_total: 415.5, icms_base: 415.5, icms_valor: 49.86 }),
  item(5, { ncm: '23099010', descricao: 'SOFT C. PREMIUM FRANGO E ARROZ 10,1 KG', icms_aliquota: 12, valor_total: 277.3, icms_base: 277.3, icms_valor: 33.28 })];
const comMolho = conferirEmpresa([nota('m1', { numero: '39' })], new Map([['m1', itensDaNota]]), [PET], EMPRESA);
const semMolho = conferirEmpresa([nota('m1', { numero: '39' })], new Map([['m1', itensDaNota]]), [NAO_RACAO], EMPRESA);
chk('a nota da Thalia como estava: o molho entrava pelo nome (4 itens, 17% de 1.011,51 − 121,38 = 50,58); o tapete, nunca',
  comMolho.st[0].itens.map(i => i.n_item).join() === '1,3,4,5' && comMolho.st[0].recolher === 50.58 && comMolho.fora.length === 0, comMolho.st.map(x => [x.itens.map(i => i.n_item), x.recolher]));
chk('com MOLHO em "ficam fora": só as três rações (base 991,90, ICMS 119,03 → ST 49,59), e o molho na lista do que ficou fora',
  semMolho.st.length === 1 && semMolho.st[0].itens.map(i => i.n_item).join() === '3,4,5' && semMolho.st[0].base === 991.9 && semMolho.st[0].icms === 119.03
  && semMolho.st[0].recolher === 49.59 && semMolho.totais.st.recolher === 49.59 && semMolho.totais.st.itens === 3 && semMolho.totais.st.fora === 1
  && semMolho.fora.length === 1 && semMolho.fora[0].itens[0].descricao === MOLHO && semMolho.fora[0].itens[0].palavra === 'MOLHO'
  && semMolho.conferir.length === 0 && semMolho.diferencial.length === 0, [semMolho.st.map(x => [x.itens.map(i => i.n_item), x.base, x.icms, x.recolher]), semMolho.totais.st]);
const molho4 = conferirEmpresa([nota('m2')], new Map([['m2', [item(1, { ncm: '23091000', descricao: MOLHO, icms_aliquota: 4, valor_total: 100, icms_base: 100, icms_valor: 4 }),
  item(2, { ncm: '23091000', descricao: SACHE, icms_aliquota: 12, valor_total: 200, icms_base: 200, icms_valor: 24 })]]]), [NAO_RACAO], EMPRESA);
chk('o que o nome tirou segue como qualquer item: o molho a 4% com o NCM da regra vai pro DIFAL (13% de 100 = 13); a ração "ao molho" fica no ST, com o `cede`',
  molho4.diferencial.length === 1 && molho4.diferencial[0].difal === 13 && molho4.st.length === 1 && molho4.st[0].itens.length === 1 && molho4.st[0].recolher === 10
  && molho4.st[0].itens[0].como === 'ncm' && molho4.st[0].itens[0].cede === 'MOLHO' && molho4.fora[0].itens[0].palavra === 'MOLHO',
  [molho4.diferencial.map(x => x.difal), molho4.st.map(x => [x.recolher, x.itens.map(i => i.como + ':' + i.cede)])]);
chk('o item do ST sem palavra de fora no nome segue sem o `cede` (o objeto de antes)', !('cede' in nm.st[0].itens[0]) && !('cede' in tres.st[0].itens[0]));

console.log('A situação e o mês:');
chk('sem notas no mês, com algo a conferir, nada', situacaoDaEmpresa(c, false) === 'sem_notas' && situacaoDaEmpresa(c, true) === 'a_conferir'
  && situacaoDaEmpresa(conferirEmpresa([], new Map(), [], EMPRESA), true) === 'nada');
// 26/11/2026, pedido da Thalia: a empresa marcada sem notas de entrada no mês não tem nada a recolher; com nota de entrada
// do mês na base, a marca não vale (a nota decide)
const vazia = conferirEmpresa([], new Map(), [], EMPRESA);
chk('marcada sem notas de entrada no mês: nada a recolher; com nota na base, vale a nota', situacaoDaEmpresa(vazia, false, true) === 'nada'
  && situacaoDaEmpresa(vazia, false, false) === 'sem_notas' && situacaoDaEmpresa(vazia, false) === 'sem_notas'
  && situacaoDaEmpresa(c, true, true) === 'a_conferir' && situacaoDaEmpresa(vazia, true, true) === 'nada');
chk('o mês anterior (em janeiro, dezembro do ano anterior)', mesAnterior('2026-10-27') === '2026-09' && mesAnterior('2027-01-05') === '2026-12' && mesAnterior('') === null);
chk('os limites do mês, com o fevereiro bissexto', JSON.stringify(limitesDoMes('2028-02')) === JSON.stringify({ de: '2028-02-01', ate: '2028-02-29' })
  && limitesDoMes('2026-09').ate === '2026-09-30' && limitesDoMes('2026-13') === null);
chk('o rótulo do mês', rotuloDoMes('2026-09') === '09/2026' && rotuloDoMes('x') === '');

// 26/11/2026, o caso da Thalia: a nota emitida em 30/09 que entrou em 01/10 a Domínio apura em outubro
console.log('A data de entrada:');
const virou = nota('v1', { data_emissao: '2026-09-30', data_entrada: '2026-10-01', entrada_origem: 'manual' });
const semEntrada = nota('v2', { data_emissao: '2026-09-30' });
const mesmoMes = nota('v3', { data_emissao: '2026-10-05', data_entrada: '2026-10-07', entrada_origem: 'dominio' });
chk('o dia que põe a nota no mês: a entrada, quando tem; senão, a emissão',
  dataDoMes(virou) === '2026-10-01' && dataDoMes(semEntrada) === '2026-09-30' && dataDoMes(null) === '');
chk('a nota de 30/09 que entrou em 01/10 é de outubro, não de setembro', noMes(virou, '2026-10') && !noMes(virou, '2026-09')
  && noMes(semEntrada, '2026-09') && !noMes(semEntrada, '2026-10'));
chk('mudou de mês só quando a entrada é de outro mês', entrouNoutroMes(virou) && !entrouNoutroMes(mesmoMes) && !entrouNoutroMes(semEntrada));
chk('emitida em setembro, entrou em outubro: saiu de setembro (e não "saiu" de outubro)', saiuDoMes(virou, '2026-09') && !saiuDoMes(virou, '2026-10')
  && !saiuDoMes(semEntrada, '2026-09') && !saiuDoMes(mesmoMes, '2026-10'));
chk('os últimos ' + DIAS_DA_VIRADA + ' dias do mês anterior (de 21 a 30/09 pra outubro)',
  JSON.stringify(viradaDoMes('2026-10')) === JSON.stringify({ comp: '2026-09', de: '2026-09-21', ate: '2026-09-30' }), viradaDoMes('2026-10'));
chk('em março, o fim de fevereiro (bissexto também); em janeiro, o fim de dezembro do ano anterior',
  JSON.stringify(viradaDoMes('2027-03')) === JSON.stringify({ comp: '2027-02', de: '2027-02-19', ate: '2027-02-28' })
  && viradaDoMes('2028-03').de === '2028-02-20' && JSON.stringify(viradaDoMes('2027-01')) === JSON.stringify({ comp: '2026-12', de: '2026-12-22', ate: '2026-12-31' })
  && viradaDoMes('x') === null && viradaDoMes('2026-10', 3).de === '2026-09-28', [viradaDoMes('2027-03'), viradaDoMes('2028-03'), viradaDoMes('2027-01')]);
chk('o primeiro dia do mês seguinte (dezembro vira janeiro)', primeiroDoMesSeguinte('2026-09-30') === '2026-10-01'
  && primeiroDoMesSeguinte('2026-12-31') === '2027-01-01' && primeiroDoMesSeguinte('') === null);
chk('a entrada que a tela aceita', problemaDaEntrada('2026-10-01', semEntrada, '2026-11-26') === null
  && problemaDaEntrada('2026-09-30', semEntrada, '2026-11-26') === null);
chk('sem o dia, ou um dia que não existe: recusa', /Escolha o dia/.test(problemaDaEntrada('', semEntrada, '2026-11-26'))
  && /Escolha o dia/.test(problemaDaEntrada('2026-02-30', semEntrada, '2026-11-26')));
chk('antes da emissão: recusa, com o dia da emissão', problemaDaEntrada('2026-09-29', semEntrada, '2026-11-26') === 'A entrada não pode ser antes da emissão (30/09/2026).');
chk('depois de hoje: recusa', problemaDaEntrada('2026-11-27', semEntrada, '2026-11-26') === 'A entrada não pode ser depois de hoje.');
chk('a data que a janela abre: a que a nota tem', entradaSugerida(virou, { comp: '2026-10', hoje: '2026-11-26' }) === '2026-10-01');
chk('da lista do fim de setembro, na conferência de outubro: 01/10', entradaSugerida(semEntrada, { comp: '2026-10', hoje: '2026-11-26' }) === '2026-10-01');
chk('de uma nota de 31/10, na conferência de outubro: 01/11 (a do fim do mês que entrou no outro)',
  entradaSugerida(nota('x', { data_emissao: '2026-10-31' }), { comp: '2026-10', hoje: '2026-11-26' }) === '2026-11-01');
chk('o mês seguinte que ainda não chegou: a emissão', entradaSugerida(nota('x', { data_emissao: '2026-11-20' }), { comp: '2026-11', hoje: '2026-11-26' }) === '2026-11-20');

// a conferência do mês com a nota que mudou de mês: a mesma conta, só que no mês da entrada
const daVirada = conferirEmpresa([virou], new Map([['v1', [item(1)]]]), [], EMPRESA);
chk('a nota que entrou no mês seguinte entra na conta como qualquer outra', daVirada.diferencial.length === 1 && daVirada.totais.diferencial.difal === 130);

console.log('A lista da Domínio (26/11/2026: as notas de fora do RS que ela tem e não estão aqui):');
{
  // uma chave inventada: SC, 10/2026, o CNPJ do fornecedor (o dígito errado de propósito), modelo 55, série 1, número 123
  const ch = (numero, { uf = '42', aamm = '2610', cnpj = FORNECEDOR, serie = '001' } = {}) =>
    uf + aamm + cnpj + '55' + serie + String(numero).padStart(9, '0') + '1' + '00004321' + '0';
  const d = dadosDaChave(ch(123));
  chk('o que a chave diz: a UF, o mês da emissão, o CNPJ, a série e o número',
    d && d.uf === 'SC' && d.emissao === '2026-10' && d.cnpj === FORNECEDOR && d.serie === 1 && d.numero === 123 && d.avulsa === false, d);
  chk('a NF-e avulsa (série 890 a 899): o CNPJ da chave é o do Fisco', dadosDaChave(ch(5, { serie: '890' })).avulsa === true && dadosDaChave(ch(5, { serie: '889' })).avulsa === false);
  chk('o CNPJ com letras, em minúscula, e com espaço em volta: vale', dadosDaChave('  ' + ch(7, { cnpj: 'AB12CD34EF5601' }).toLowerCase() + ' ').cnpj === 'AB12CD34EF5601');
  chk('fora do formato: nada', dadosDaChave('123') === null && dadosDaChave(null) === null && dadosDaChave(ch(1).slice(0, 43) + 'X') === null);
  chk('a UF que não existe na tabela do IBGE fica sem nome', dadosDaChave(ch(1, { uf: '99' })).uf === null);
  chk('o CNPJ formatado', cnpjFormatado(FORNECEDOR) === '44.555.666/0001-00' && cnpjFormatado('123') === '123');
  const lista = [
    { cliente_id: 'a', chave: ch(3), entrada: '2026-10-05' },
    { cliente_id: 'a', chave: ch(1), entrada: '2026-10-01' },
    { cliente_id: 'a', chave: ch(2), entrada: '2026-10-01', saiu_em: '2026-11-27T10:00:00Z' },
    { cliente_id: 'a', chave: ch(4), entrada: '2026-10-02' },
    { cliente_id: 'b', chave: ch(9), entrada: '2026-10-03' },
    { cliente_id: 'b', chave: 'x', entrada: '2026-10-03' },
  ];
  const f = faltamPorEmpresa(lista, new Set([chaveDaNota('a', ch(4).toLowerCase())]));
  chk('faltam: as da lista que não estão na base, por empresa e pela data de entrada; a que saiu da lista e a chave errada não',
    f.size === 2 && f.get('a').map(n => n.numero).join() === '1,3' && f.get('b').map(n => n.numero).join() === '9' && f.get('a')[0].entrada === '2026-10-01',
    [...f].map(([k, v]) => [k, v.map(n => n.numero)]));
  chk('a nota da base de outra empresa, com a mesma chave, não conta como a desta', faltamPorEmpresa(lista, new Set([chaveDaNota('b', ch(1))])).get('a').length === 3);
  const datas = datasDaLista(lista);
  chk('as datas da lista: a que saiu da lista e a data que não existe ficam de fora',
    datas.get(chaveDaNota('a', ch(1))) === '2026-10-01' && !datas.has(chaveDaNota('a', ch(2))) && datasDaLista([{ cliente_id: 'a', chave: ch(1), entrada: '2026-02-30' }]).size === 0);
  // as notas do mês com a lista: só a nota sem a data de entrada ganha a da lista
  let seqN = 100;
  const n = (id, o) => nota(id, { cliente_id: 'a', chave: ch(++seqN), data_entrada: null, entrada_origem: null, ...o });
  const doMesComData = n('d1', { data_emissao: '2026-10-03', data_entrada: '2026-10-04', entrada_origem: 'dominio' });
  const doMesSemData = n('d2', { data_emissao: '2026-10-10' });
  const doMesQueSaiu = n('d3', { data_emissao: '2026-10-30' });
  const daVira = n('v1', { data_emissao: '2026-09-29' });
  const daViraFica = n('v2', { data_emissao: '2026-09-28' });
  const daViraSemLista = n('v3', { data_emissao: '2026-09-27' });
  const extra = n('x1', { data_emissao: '2026-08-20' });
  const extraNoutroMes = n('x2', { data_emissao: '2026-09-02', data_entrada: '2026-09-05', entrada_origem: 'manual' });
  const saiu = n('s1', { data_emissao: '2026-10-29', data_entrada: '2026-11-02', entrada_origem: 'dominio' });
  const dl = new Map([
    [chaveDaNota('a', doMesComData.chave), '2026-10-20'],     // a data da base vale: a da lista não passa por cima
    [chaveDaNota('a', doMesSemData.chave), '2026-10-12'],
    [chaveDaNota('a', doMesQueSaiu.chave), '2026-11-03'],
    [chaveDaNota('a', daVira.chave), '2026-10-01'],
    [chaveDaNota('a', daViraFica.chave), '2026-09-30'],
    [chaveDaNota('a', extra.chave), '2026-10-02'],
    [chaveDaNota('a', extraNoutroMes.chave), '2026-10-06'],
  ]);
  const ap = aplicarLista({ docs: [doMesComData, doMesSemData, doMesQueSaiu], vira: [daVira, daViraFica, daViraSemLista], sairam: [saiu], extras: [extra, extraNoutroMes] }, dl, '2026-10');
  const ids = l => l.map(x => x.id).sort().join();
  chk('do mês: a com a data da base, a sem a data com a da lista, a do fim do mês anterior que a Domínio pôs neste e a da base que só a lista põe neste',
    ids(ap.docs) === 'd1,d2,v1,x1', ids(ap.docs));
  chk('a data da base vale mais que a da lista', ap.docs.find(x => x.id === 'd1').data_entrada === '2026-10-04' && ap.docs.find(x => x.id === 'd1').entrada_origem === 'dominio');
  chk('a da lista fica marcada como da lista (só na tela)', ap.docs.find(x => x.id === 'd2').entrada_origem === 'lista' && ap.docs.find(x => x.id === 'd2').data_entrada === '2026-10-12'
    && doMesSemData.data_entrada === null);
  chk('a emitida no mês que a Domínio pôs no seguinte vai pras que entraram noutro mês', ids(ap.sairam) === 'd3,s1', ids(ap.sairam));
  chk('na virada fica só a do fim do mês anterior que a lista não tem; a que a Domínio pôs no mês anterior sai dela', ids(ap.vira) === 'v3', ids(ap.vira));
  chk('a nota da base com a data de outro mês (marcada à mão) fica onde a base diz', !ap.docs.some(x => x.id === 'x2') && !ap.sairam.some(x => x.id === 'x2'));
  chk('as empresas que passam a ter nota de entrada no mês pela lista', [...ap.entram].join() === 'a');
  const sem = aplicarLista({ docs: [doMesSemData], vira: [daVira] }, new Map(), '2026-10');
  chk('sem a lista, tudo como era', ids(sem.docs) === 'd2' && ids(sem.vira) === 'v1' && sem.entram.size === 0 && sem.docs[0].entrada_origem === null);
  chk('a nota repetida (nas do mês e nas extras) entra uma vez', aplicarLista({ docs: [doMesSemData], extras: [doMesSemData] }, dl, '2026-10').docs.length === 1);
  // a situação com as que faltam
  const vazio = { diferencial: [], st: [], conferir: [], semAliquota: [] };
  chk('sem nota na base e com a lista dizendo que teve: falta importar, mesmo marcada sem notas', situacaoDaEmpresa(vazio, false, true, 2) === 'sem_notas'
    && situacaoDaEmpresa(vazio, false, true, 0) === 'nada' && situacaoDaEmpresa(vazio, false, false, 0) === 'sem_notas');
  chk('com nota na base, nada a recolher nela e nota de fora do RS faltando: "faltam", não "nada"', situacaoDaEmpresa(vazio, true, false, 1) === 'faltam' && situacaoDaEmpresa(vazio, true) === 'nada');
  chk('com algo a recolher, a conferir (e a que falta aparece em "Falta importar" também)', situacaoDaEmpresa({ ...vazio, diferencial: [1] }, true, false, 3) === 'a_conferir');
}

console.log('As do Simples todas (27/11/2026, pedido da Thalia: "todas do simples"):');
{
  const HOJE = '2026-11-27';
  const S = (id, o = {}) => ({ id, regime_tributario: 'Simples Nacional', tipo_pessoa: 'PJ', ...o });
  const K = (cliente_id, entrada = '2025-01-01', saida = null) => ({ cliente_id, entrada, saida });
  const carteira = [K('s1'), K('s2', '2025-01-01', '2026-10-31'), K('m1'), K('p1'), K('pr'), K('s3', null), K('s4', '2025-01-01', '2026-11-28'),
    K('s5', '2025-01-01', HOJE), K('v1')];
  const clientes = [S('s1'), S('s2'), S('m1', { regime_tributario: 'MEI' }), S('p1', { tipo_pessoa: 'PF' }), S('pr', { regime_tributario: 'Lucro Presumido' }),
    S('s3'), S('s4'), S('s5'), S('v1'), S('v2', { regime_tributario: 'Lucro Presumido' }), S('fora')];
  const conf = empresasDaConferencia({ vinculadas: ['v2', 'v1', 'v2', null], carteira, clientes, hoje: HOJE });
  chk('as vinculadas (mesmo de outro regime) e as do Simples (PJ) da carteira de hoje, cada uma dizendo se tem o vínculo',
    JSON.stringify(conf) === JSON.stringify([{ id: 's1', vinculada: false }, { id: 's4', vinculada: false }, { id: 'v1', vinculada: true }, { id: 'v2', vinculada: true }]), conf);
  chk('fora: a que saiu (a saída de hoje também), o MEI, a pessoa física, outro regime, sem a entrada na carteira e o Simples fora da carteira',
    !conf.some(c => ['s2', 's5', 'm1', 'p1', 'pr', 's3', 'fora'].includes(c.id)));
  chk('sem nada, nenhuma', empresasDaConferencia().length === 0 && empresasDaConferencia({ vinculadas: ['a'] }).length === 1);
  // a regra da tela e a da função ponte (a ponte lê da Domínio as notas das empresas que a função diz): as mesmas empresas
  const casos = [
    { vinculadas: ['v2', 'v1', 'v2', null], carteira, clientes, hoje: HOJE },
    { vinculadas: [], carteira, clientes, hoje: '2026-10-30' },
    { vinculadas: ['x'], carteira: [K('x'), K('y', '2026-12-01')], clientes: [S('x'), S('y')], hoje: HOJE },
    { vinculadas: [], carteira: [], clientes, hoje: HOJE }
  ];
  chk('a tela e a função ponte dão as mesmas empresas', casos.every(c => JSON.stringify(empresasDaConferencia(c).map(e => e.id)) === JSON.stringify(clientesDaSedif(c.vinculadas, c.carteira, c.clientes, c.hoje))),
    casos.map(c => [empresasDaConferencia(c).map(e => e.id), clientesDaSedif(c.vinculadas, c.carteira, c.clientes, c.hoje)]));

  console.log('A Domínio diz que a empresa não comprou mercadoria no mês:');
  const M = o => ({ notas_entrada: 3, notas_saida: 12, compras: 0, ativo_e_consumo: 0, outras_entradas: 0, devolucoes_de_venda: 0, ...o });
  chk('as saídas do mês lá e a mercadoria zerada (só serviço tomado): não comprou', semCompraNaDominio([M()]) === true);
  chk('com compra, com ativo e consumo, com outras entradas ou com devolução de venda: comprou', MERCADORIA_NA_DOMINIO.every(c => semCompraNaDominio([M({ [c]: 10.5 })]) === false));
  chk('sem as saídas do mês (a escrita pode não estar feita), não diz', semCompraNaDominio([M({ notas_saida: 0 })]) === false && semCompraNaDominio([M({ notas_saida: null })]) === false);
  chk('o vazio nunca é zero: sem os números da mercadoria, vale a quantidade de notas de entrada zerada',
    semCompraNaDominio([M({ compras: null, notas_entrada: 0 })]) === true && semCompraNaDominio([M({ compras: null })]) === false
      && semCompraNaDominio([M({ compras: null, notas_entrada: null })]) === false);
  chk('dois códigos do Domínio: o mês dos dois (um com compra, comprou)', semCompraNaDominio([M(), M({ notas_saida: 0 })]) === true
    && semCompraNaDominio([M(), M({ compras: 1 })]) === false && semCompraNaDominio([M({ notas_saida: 0 }), M({ notas_saida: 0 })]) === false);
  chk('sem linha do mês, não diz', semCompraNaDominio([]) === false && semCompraNaDominio(null) === false);
  chk('os números em texto (o numeric do banco) valem', semCompraNaDominio([M({ compras: '0.00', notas_saida: '5' })]) === true
    && semCompraNaDominio([M({ compras: '0.01' })]) === false);
  const vazio = { diferencial: [], st: [], conferir: [], semAliquota: [] };
  chk('a situação: sem nota na base e sem compra pela Domínio, nada a recolher; a Domínio com nota de fora do RS que falta, falta importar',
    situacaoDaEmpresa(vazio, false, false, 0, true) === 'nada' && situacaoDaEmpresa(vazio, false, false, 1, true) === 'sem_notas'
      && situacaoDaEmpresa(vazio, true, false, 0, true) === 'nada' && situacaoDaEmpresa({ ...vazio, st: [1] }, true, false, 0, true) === 'a_conferir');
}

// 23/12/2026: o fornecedor do Simples não destaca o ICMS, e a mercadoria importada comprada dele não aparecia. LC 123/2006, art. 13, § 5º
console.log('A mercadoria importada de fornecedor do Simples:');
{
  const doSimples = (id, o = {}) => nota(id, { emit_crt: 1, valor_produtos: 1000, valor_frete: 0, ...o });
  const imp = (nn, o = {}) => item(nn, { icms_origem: '2', csosn: '102', cfop: '6102', icms_aliquota: null, icms_base: null, icms_valor: 0, desconto: 0, ...o });
  chk('entra a de origem 1, 2, 3 e 8; a nacional e as sem similar nacional (0, 4, 5, 6 e 7), não', ['1', '2', '3', '8'].every(o => doSimplesImportada(doSimples('a'), imp(1, { icms_origem: o })) && ORIGEM_IMPORTADA[o])
    && ['0', '4', '5', '6', '7', '', null].every(o => !doSimplesImportada(doSimples('a'), imp(1, { icms_origem: o }))));
  chk('do Simples, do Simples acima do sublimite e do MEI; o do regime normal, e o que a nota não diz, não', [1, 2, 4].every(c => doSimplesImportada(doSimples('a', { emit_crt: c }), imp(1)))
    && [3, null, undefined, 0].every(c => !doSimplesImportada(doSimples('a', { emit_crt: c }), imp(1))));
  chk('com o ICMS destacado ou o ST retido, não; o livro (imune), não', !doSimplesImportada(doSimples('a'), imp(1, { icms_valor: 4 })) && !doSimplesImportada(doSimples('a'), imp(1, { icms_st_valor: 5 }))
    && !doSimplesImportada(doSimples('a'), imp(1, { csosn: '300' })));
  chk('a venda, a com ST e a bonificação; a remessa pra conserto, a amostra, a demonstração e a devolução, não', ['6102', '6.106', '6403', '6910'].every(c => doSimplesImportada(doSimples('a'), imp(1, { cfop: c })))
    && ['6915', '6911', '6912', '6949', '6923', '6202', '', null].every(c => !doSimplesImportada(doSimples('a'), imp(1, { cfop: c }))));
  chk('o valor da operação: menos o desconto, mais a parte do frete da nota', valorDaOperacao({ valor_produtos: 1000, valor_frete: 100 }, [{ valor_total: 300, desconto: 10 }, { valor_total: 100 }]) === 430
    && valorDaOperacao({}, [{ valor_total: 0.1 }, { valor_total: 0.2 }]) === 0.3 && valorDaOperacao({ valor_produtos: 50, valor_frete: 10 }, [{ valor_total: 100 }]) === 110 && valorDaOperacao(null, []) === 0);
  chk('13% do valor, no centavo', difalDoSimples(1000) === 130 && difalDoSimples(1050.05) === 136.51 && difalDoSimples(0) === 0);
  const cs = conferirEmpresa([doSimples('s1'), nota('s2', { numero: '101' }), doSimples('s3', { numero: '102', valor_produtos: 200, valor_frete: 20 })], new Map([
    ['s1', [imp(1, { valor_total: 600 }), imp(2, { valor_total: 400, icms_origem: '0' })]], ['s2', [item(1)]], ['s3', [imp(1, { valor_total: 200, desconto: 20 })]]]), [RACAO], EMPRESA);
  chk('fica à parte, com o total dela, e o DIFAL de sempre não muda', cs.doSimples.length === 2 && cs.doSimples[0].valor === 600 && cs.doSimples[0].difal === 78 && cs.doSimples[0].itens.length === 1
    && cs.doSimples[1].valor === 200 && cs.totais.doSimples.notas === 2 && cs.totais.doSimples.itens === 2 && cs.totais.doSimples.valor === 800 && cs.totais.doSimples.difal === 104
    && cs.diferencial.length === 1 && cs.totais.diferencial.difal === 130, cs.totais);
  const pet = conferirEmpresa([doSimples('p1', { emit_uf: 'SP' })], new Map([['p1', [imp(1, { ncm: '23091000' }), imp(2, { ncm: '23099010', descricao: 'RAÇÃO X' })]]]), [{ ...RACAO, nomes_entram: ['GATO'], nomes_fora: ['CAVALO'] }], EMPRESA);
  chk('o item da regra de ST segue com o ST, e o a conferir do ST também não entra', pet.doSimples.length === 0 && pet.st.length === 1 && pet.conferir.length === 1);
  chk('a empresa só com ela não fica em "nada a recolher"', situacaoDaEmpresa(conferirEmpresa([doSimples('s1')], new Map([['s1', [imp(1)]]]), [], EMPRESA), true) === 'a_conferir'
    && situacaoDaEmpresa(conferirEmpresa([doSimples('s1')], new Map([['s1', [imp(1, { icms_origem: '0' })]]]), [], EMPRESA), true) === 'nada');
  chk('a nota do RS, a cancelada e a de outra empresa, não', ['emit_uf', 'status', 'dest_doc'].every((k, i) => conferirEmpresa([doSimples('s1', { [k]: ['RS', 'cancelada', '99999999000199'][i] })], new Map([['s1', [imp(1)]]]), [], EMPRESA).doSimples.length === 0));
  const gr = agruparNotas(cs.doSimples, 'fornecedor');
  chk('agrupa por fornecedor com o subtotal', gr.length === 1 && gr[0].total.notas === 2 && gr[0].total.valor === 800 && gr[0].total.difal === 104, gr[0] && gr[0].total);
}

console.log(falhas ? '\n' + falhas + ' falha(s).' : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
