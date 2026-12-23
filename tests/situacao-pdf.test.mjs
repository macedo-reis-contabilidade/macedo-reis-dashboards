// Os PDFs da Receita viram lista (assets/js/situacao-pdf.js, 22/12/2026): node tests/situacao-pdf.test.mjs
// Os relatórios são INVENTADOS, no formato dos de verdade: tests/fixtures/receita-pdf/relatorios.json.
import fs from 'node:fs';
import { brDe, documentoEscrito, inscricoesPorTributo, juntar, lerCadin, lerQuadro, lerSituacao, linhasDaPagina, linhasDoCaso, linhasDoPdf, nomeDoParcelamento, periodoDe, periodoEscrito, periodosCurtos, periodosPorExtenso,
  porTributo, processoDe, qualRelatorio, reais, situacaoDaInscricao, somar, tambemNoRelatorio, textoDoResumo, tributoDe } from '../assets/js/situacao-pdf.js';

let falhas = 0;
const chk = (msg, cond, visto) => { console.log((cond ? '  ✓ ' : '  ✗ ') + msg + (cond ? '' : ' → ' + JSON.stringify(visto))); if (!cond) falhas++; };
const igual = (msg, veio, quero) => chk(msg, JSON.stringify(veio) === JSON.stringify(quero), veio);
const F = JSON.parse(fs.readFileSync(new URL('./fixtures/receita-pdf/relatorios.json', import.meta.url), 'utf8'));
const HOJE = '2026-12-22', TUDO = { A: F.situacao.flat(), CADIN: F.cadin.flat(), B: F.simples.flat(), LIMPO: F.limpo.flat() };
const a = lerSituacao(TUDO.A), c = lerCadin(TUDO.CADIN), b = lerSituacao(TUDO.B);

console.log('Do PDF às linhas:');
{
  // uma página de pé e a mesma deitada (o relatório de situação fiscal vem deitado): as colunas saem iguais
  const itens = [{ str: '1.170,00', x: 300, y: 20 }, { str: 'IRPJ', x: 60, y: 20.6 }, { str: '2089-01 -', x: 10, y: 20 }, { str: 'Receita', x: 10, y: 8 }, { str: ' ', x: 100, y: 20 }];
  const largura = s => s.length * 5, dePe = itens.map(i => ({ str: i.str, width: largura(i.str), transform: [10, 0, 0, 10, i.x, 800 - i.y] })), deitada = itens.map(i => ({ str: i.str, width: largura(i.str), transform: [0, 10, -10, 0, i.y, i.x] }));
  const quero = ['Receita', '2089-01 - IRPJ  1.170,00'];
  igual('de pé, na ordem da leitura, com dois espaços entre as colunas', linhasDaPagina(dePe, [1, 0, 0, -1, 0, 800]), quero);
  igual('deitada, pela matriz da página', linhasDaPagina(deitada, [0, 1, 1, 0, 0, 0]), quero);
  const paginas = [dePe, [{ str: 'fim', width: 15, transform: [1, 0, 0, 1, 5, 5] }]], lib = { getDocument: ({ data }) => ({ promise: Promise.resolve({ numPages: data.length, getPage: async n => ({ getTextContent: async () => ({ items: data[n - 1] }), getViewport: () => ({ transform: [1, 0, 0, -1, 0, 800] }) }) }) }) };
  igual('o PDF inteiro, página por página', await linhasDoPdf(lib, paginas), [...quero, 'fim']);
}
igual('qual relatório é', [TUDO.A, TUDO.CADIN, TUDO.B, ['Nota fiscal', 'qualquer'], [], null].map(qualRelatorio), ['situacao', 'cadin', 'situacao', null, null, null]);

console.log('O período de apuração:');
igual('o mês, o trimestre (nos dois jeitos), o dia da multa e o ano', ['05/2025', 'Maio/2025', '3º TRIM/2026', '2º Trimestre/2025', '15/Março/2023', '2025', 'coisa'].map(p => Object.values(periodoDe(p)).join(' ')),
  ['mes 2025-05', 'mes 2025-05', 'trimestre 2026-T3', 'trimestre 2025-T2', 'dia 2023-03-15', 'ano 2025', 'texto coisa']);
igual('na linha da tabela', ['05/2025', '3º TRIM/2026', '15/Março/2023'].map(p => periodoEscrito(periodoDe(p))), ['05/2025', '3º trim./2026', '15/03/2023']);
{
  const P = xs => xs.map(periodoDe);
  igual('curto: a faixa a partir de três', periodosCurtos(P(['05/2025', '06/2025', '07/2025', '10/2025', '2º TRIM/2025', '3º TRIM/2025'])), '05 a 07 e 10/2025; 2º e 3º trim./2025');
  igual('por extenso, atravessando o ano', periodosPorExtenso(P(['11/2025', '12/2025', '01/2026'])), 'novembro de 2025 a janeiro de 2026');
  igual('com a preposição de cada pedaço', periodosPorExtenso(P(['05/2025', '06/2025', '3º TRIM/2026']), true), 'de maio e junho de 2025; do 3º trimestre de 2026');
}

console.log('A situação fiscal:');
igual('a empresa, o dia e a hora do relatório, lido até o fim', [a.nome, a.documento, a.raiz, a.emitido, a.hora, a.inteiro, a.sobras], ['MODELO DE TESTE COMERCIAL LTDA', '11222333000181', '11222333', '2026-12-22', '10:15', true, []]);
igual('o Simples e a última certidão', [a.simples, a.certidao], [[{ de: '2015-04-01', ate: '2022-12-31' }], { nome: 'Certidão Negativa', emissao: '2021-01-03', validade: '2021-07-02' }]);
igual('os débitos, com o trimestre que quebra de linha e a tabela que passa de página', a.debitos.map(d => [d.codigo, d.pa.k, d.vencimento, d.valor]),
  [['2089-01', '2026-T3', '2026-10-30', 1170], ['2372-01', '2026-T3', '2026-10-30', 702], ['8109-02', '2026-08', '2026-09-25', 122], ['2172-01', '2026-07', '2026-08-25', 492], ['2172-01', '2026-08', '2026-09-25', 561.2]]);
igual('o principal, a multa e os juros de cada um', a.debitos.map(d => [d.saldo, d.multa, d.juros]).slice(0, 2), [[1000, 160, 10], [600, 96, 6]]);
igual('o que ainda vai vencer, sem multa e juros', a.suspensos.map(d => [d.codigo, d.vencimento, d.valor, d.multa]), [['8109-02', '2026-12-24', 65, null], ['2172-01', '2026-12-24', 300, null]]);
igual('os processos, com o número no jeito da Receita', a.processos.map(p => [p.numero, p.situacao]), [['10100.100100/2026-10', 'DEVEDOR'], ['10200.200200/2026-20', 'DEVEDOR']]);
igual('os parcelamentos: o da Receita, com o atraso, e o da PGFN', a.parcelamentos.map(p => [p.orgao, p.numero, p.nome, p.emAtraso, p.valor]), [['Receita Federal', '0211.00001.0000123456.26-01', 'Parcelamento Simplificado', 2, 800], ['PGFN', '012345678', 'PARCELAMENTO CONVENCIONAL', null, null]]);
igual('as inscrições, com o tributo em duas linhas', a.inscricoes.map(i => [i.numero, i.receita, i.situacao]), [['00.6.24.000001-01', 'COFINS', 'ATIVA NAO AJUIZAVEL NEGOCIADA NO SISPAR'], ['00.6.24.000002-02', 'CONTRIBUICAO SOCIAL', 'ATIVA NAO AJUIZAVEL NEGOCIADA NO SISPAR']]);
igual('a declaração que falta, mês a mês', a.declaracoes, [{ declaracao: 'GFIP', meses: ['2020-01', '2020-02', '2020-03', '2020-04'], anos: [] }]);
{
  const t = JSON.stringify([a, b, c]);
  chk('os sócios, o CPF e o endereço não entram no que é devolvido', !/FULANO|123\.?456\.?789|R DO TESTE|CENTRO|95000/.test(t), (t.match(/.{20}(FULANO|R DO TESTE|CENTRO|95000).{20}/) || [])[0]);
  chk('nem o CNPJ de quem emitiu', !/99\.?888\.?777/.test(t));
  const cortado = lerSituacao(F.situacao.slice(0, 2).flat());
  igual('o PDF cortado é dito, com o que deu pra ler', [cortado.inteiro, cortado.debitos.length], [false, 5]);
  igual('sem nada pra ler', [lerSituacao([]).nome, lerSituacao(null).debitos.length, juntar({}, HOJE)], ['', 0, null]);
}

console.log('O Cadin:');
igual('a empresa, desde quando e o dia do relatório', [c.nome, c.documento, c.incluidoEm, c.emitido, c.sobras], ['MODELO DE TESTE COMERCIAL LTDA', '11222333000181', '2026-02-03', '2026-12-22', []]);
igual('cada linha: o processo ou o parcelamento, o código, o período, o vencimento e o valor', c.itens.map(i => [i.lista, i.processo || i.parcelamento, i.codigo, i.pa && i.pa.k, i.vencimento, i.valor, i.comunicado]), [
  ['incluido', '10200.200200/2026-20', '5440-01', '2023-03-15', '2023-05-15', 500, '2026-03-13'], ['incluido', '10100.100100/2026-10', '2089-01', '2025-T2', '2025-07-31', 1500, '2025-10-08'],
  ['incluido', '10100.100100/2026-10', '2172-01', '2025-05', '2025-06-25', 300, '2025-10-08'], ['incluido', '10100.100100/2026-10', '2172-01', '2025-06', '2025-07-25', 310, '2025-10-08'],
  ['incluido', '10100.100100/2026-10', '2372-01', '2025-T2', '2025-07-31', 900, '2025-10-08'], ['incluido', null, '2172-01', '2026-07', '2026-08-25', 492, '2026-11-10'],
  ['incluido', null, '8109-02', '2025-04', '2025-05-23', 250, '2025-10-08'], ['motivara', '2110000100001234562601', null, null, null, 800, '2026-12-11']]);

console.log('Os dois juntos:');
const os2 = juntar({ situacao: a, cadin: c }, HOJE), so1 = juntar({ situacao: a }, HOJE), soC = juntar({ cadin: c }, HOJE);
igual('cada soma e o total: o débito que está nos dois conta uma vez só', [os2.totais, os2.total, os2.semValor], [{ vencidos: 3047.2, processos: 3510, cadin: 250, parcelas: 800 }, 7607.2, 0]);
igual('o débito que também está no Cadin ganha a marca', os2.debitos.filter(d => d.noCadin).map(d => [d.codigo, d.pa.k]), [['2172-01', '2026-07']]);
igual('o processo ganha o valor e o que há dentro', os2.processos.map(p => [p.numero, p.valor, p.debitos.length, p.noCadin]), [['10100.100100/2026-10', 3010, 4, true], ['10200.200200/2026-20', 500, 1, true]]);
igual('o parcelamento em atraso ganha o dia da comunicação do Cadin', os2.parcelamentos.map(p => [p.numero, p.valor, p.comunicado, p.noCadin]), [['0211.00001.0000123456.26-01', 800, '2026-12-11', false]]);
igual('o que vence, a pendência da PGFN e a dívida já negociada ficam fora do total', [os2.aVencer.length, os2.parcelamentosPgfn.length, os2.inscricoes.length, os2.negociadas.length], [2, 1, 0, 2]);
igual('só a situação fiscal: o processo fica sem o valor, e o total diz isso', [so1.total, so1.semValor, so1.processos.map(p => p.valor), so1.temCadin], [3847.2, 2, [null, null], false]);
igual('só o Cadin: o que era dos dois aparece nele', [soC.total, soC.totais.cadin, soC.temSituacao, soC.emitido], [5052, 742, false, '2026-12-22']);
igual('o parcelamento que só o Cadin mostra sai com o número escrito como no outro', soC.parcelamentos.map(nomeDoParcelamento), ['Parcelamento nº 0211.00001.0000123456.26-01']);
{
  const outra = juntar({ situacao: b, cadin: c }, HOJE);
  igual('de empresas diferentes: o Cadin fica de fora, com o aviso', [outra.outraEmpresa, outra.nome, outra.temCadin, outra.processos.length, outra.total], [true, 'EXEMPLO DE TESTE NO SIMPLES LTDA', false, 0, 3638.25]);
}

console.log('As linhas do caso:');
{
  const L = linhasDoCaso(os2);
  igual('o que está em aberto, com o tributo, o período e o valor', L.map(l => [l.orgao, l.descricao, l.valor, l.marcada]), [
    ['Receita Federal', 'IRPJ ref. 3º trim./2026', 1170, true], ['Receita Federal', 'Cofins ref. 07 e 08/2026', 1053.2, true], ['Receita Federal', 'CSLL ref. 3º trim./2026', 702, true], ['Receita Federal', 'PIS ref. 08/2026', 122, true],
    ['Receita Federal', 'Processo fiscal nº 10100.100100/2026-10 (IRPJ, CSLL e Cofins ref. 05 e 06/2025; 2º trim./2025)', 3010, true], ['Receita Federal', 'Processo fiscal nº 10200.200200/2026-20 (multa da DCTFWeb ref. 03/2023)', 500, true],
    ['Receita Federal', 'PIS ref. 04/2025', 250, true], ['Receita Federal', 'Parcelamento simplificado nº 0211.00001.0000123456.26-01: 2 parcelas em atraso', 800, true], ['PGFN', 'Parcelamento convencional (conta 012345678) com pendência', null, true],
    ['Receita Federal', 'Declaração não entregue: GFIP ref. 01 a 04/2020', null, false]]);
  chk('a soma das linhas é o total', somar(L.map(l => l.valor)) === os2.total, somar(L.map(l => l.valor)));
  igual('embaixo de cada uma, quando venceu ou o que há dentro', L.slice(0, 2).concat(L[4]).map(l => l.detalhe), ['venceu em 30/10/2026', '2 débitos, vencidos de 25/08/2026 a 25/09/2026', 'IRPJ 2º trim./2025: R$ 1.500,00 · CSLL 2º trim./2025: R$ 900,00 · Cofins 05 e 06/2025: R$ 610,00']);
  chk('o processo sem o Cadin entra a apurar, com o porquê', linhasDoCaso(so1).filter(l => l.chave === 'processo').every(l => l.valor == null && l.marcada && /relatório do Cadin/.test(l.dica)));
  igual('sem relatório, nenhuma', linhasDoCaso(null), []);
}

console.log('O relatório da empresa do Simples, com o que é raro:');
{
  const j = juntar({ situacao: b }, HOJE), L = linhasDoCaso(j), por = porTributo(j.debitos);
  igual('o Simples sem o código, e o INSS junto, com o do 13º', por.map(t => [t.nome, t.partes, t.valor, t.debitos.length]), [['Simples Nacional', '', 2530, 2], ['INSS', 'empregados, empresa e outras entidades', 1108.25, 4]]);
  igual('o período do 13º', periodosCurtos(por[1].pas), '05/2025; 13º/2025');
  igual('o débito a caminho da dívida ativa', j.aCaminho.map(d => [d.codigo, d.valor]), [['1082-01', 260]]);
  igual('as linhas do caso: as que são débito vêm marcadas', L.map(l => (l.marcada ? 'x ' : '– ') + l.orgao + ': ' + l.descricao), ['x Simples Nacional: Simples Nacional ref. 03 e 04/2026', 'x Receita Federal: INSS ref. 05/2025; 13º/2025', 'x Simples Nacional: Parcelamento do Simples Nacional: 2 parcelas em atraso',
    'x PGFN: Dívida ativa, INSS: inscrições nº 00.4.24.000011-11 e 00.4.24.000012-12', 'x PGFN: Dívida ativa, Simples Nacional: inscrição nº 00.4.24.000010-10', 'x PGFN: Dívida ativa: inscrição nº 12.345.678-9', '– Receita Federal: Divergência entre a GFIP e a guia paga ref. 10/2021',
    '– Receita Federal: Declaração não entregue: DCTF ref. 01 a 03/2022; 12/2023', '– Receita Federal: Declaração não entregue: ECF ref. 2022, 2023', '– Receita Federal: Declaração não entregue: EFD-Contribuições ref. 01/2022', '– Receita Federal: Inscrição inapta - Omissão de declarações', '– Receita Federal: Arrolamento de Bens']);
  igual('o SIMEI não passa por Simples', j.simples, [{ de: '2018-01-01', ate: null }]);
  igual('a divergência soma as rubricas do mês', b.divergencias.map(d => [d.competencia.k, d.rubrica, d.valor]), [['2021-10', 'SEGURADOS', 45], ['2021-10', 'EMPRESA', 30]]);
  igual('a linha que a leitura não conhece nunca some calada', j.sobras, ['Pendência - Débito (SIEF): LINHA NOVA QUE A LEITURA NAO CONHECE 12,34']);
  igual('nem a parte nova do relatório', j.outras.map(o => [o.titulo, o.linhas]), [['Arrolamento de Bens', ['Arrolamento aberto em 01/02/2026']]]);
  igual('a situação da inscrição em palavras', [...b.inscricoes, a.inscricoes[0]].map(situacaoDaInscricao), ['A ser ajuizada', 'Em cobrança', 'Em cobrança', 'Inscrita', 'Negociada']);
  igual('as inscrições por tributo', inscricoesPorTributo(b.inscricoes).map(g => [g.nome, g.itens.length, g.partes]), [['INSS', 2, 'empresa e segurados'], ['Simples Nacional', 1, ''], ['sem o tributo no relatório', 1, '']]);
}

console.log('Os textos:');
{
  const t = textoDoResumo(os2);
  chk('o resumo abre com a empresa, os dois relatórios, o Cadin e o total', t.startsWith('*MODELO DE TESTE COMERCIAL LTDA* (CNPJ 11.222.333/0001-81)\nSituação fiscal de 22/12/2026 e Cadin de 22/12/2026\nInscrita no Cadin desde 03/02/2026\nEm aberto na Receita Federal: *R$ 7.607,20*, com multa e juros\n'), t.slice(0, 260));
  chk('cada bloco com a soma dele e o que há dentro do processo', t.includes('*Processos fiscais: R$ 3.510,00*\n• nº 10100.100100/2026-10: R$ 3.010,00\n   - IRPJ do 2º trimestre de 2025: R$ 1.500,00\n'), t);
  chk('o que falta: o próximo vencimento e a declaração', t.includes('• PIS de novembro de 2026: R$ 65,00, vence em 24/12/2026') && t.includes('• GFIP de janeiro a abril de 2020'));
  igual('o que o relatório também diz', tambemNoRelatorio(os2), ['Fora do Simples Nacional desde 31/12/2022.', 'Dívida ativa já negociada: 2 inscrições (Cofins e CSLL).', 'A vencer em 24/12/2026: Cofins 11/2026: R$ 300,00 · PIS 11/2026: R$ 65,00.', 'Última certidão: negativa, com validade até 02/07/2021.']);
  const limpo = juntar({ situacao: lerSituacao(TUDO.LIMPO) }, HOJE);
  igual('sem pendência: nenhuma linha, e o resumo diz', [linhasDoCaso(limpo), limpo.total, limpo.inteiro, textoDoResumo(limpo).split('\n').pop()], [[], 0, true, 'O relatório não aponta débito nem pendência.']);
}
console.log('O quadro de sócios:');
{
  const q = lerQuadro(TUDO.A);
  igual('o do relatório: o sócio com o CPF, a qualificação e a participação, e quem responde pela empresa', [q.obrigatorio, q.sobras, q.socios, q.responsavel],
    [true, 0, [{ documento: '12345678909', nome: 'FULANO DE TESTE', qualificacao: 'SÓCIO-ADMINISTRADOR', situacao: 'REGULAR', participacao: 100 }], { documento: '12345678909', nome: 'FULANO DE TESTE' }]);
  // três sócios em duas páginas: a empresa que é sócia, o nome comprido encostado na qualificação, o sem participação e a linha que a leitura não conhece
  const L = ['Responsável: 123.456.789-09 - NOEMIA DE TESTE', 'Sócios e Administradores  ________________________', 'CPF/CNPJ  Nome  Qualificação  Situação Cadastral  Cap. Social  Cap. Votante',
    '123.456.789-09  NOEMIA DE TESTE  SÓCIO-ADMINISTRADOR  REGULAR  33,34%  33,34%', '11.222.333/0001-81  HOLDING DE TESTE PARTICIPACOES LTDA  SÓCIO  ATIVA  66,66%',
    'MINISTÉRIO DA FAZENDA  Por meio do Portal de Serviços da Receita Federal', 'SECRETARIA ESPECIAL DA RECEITA FEDERAL DO BRASIL  CNPJ do certificado: 99.888.777/0001-66', 'PROCURADORIA-GERAL DA FAZENDA NACIONAL  22/12/2026 10:15:00',
    'INFORMAÇÕES DE APOIO PARA EMISSÃO DE CERTIDÃO', 'Página: 2 / 3', 'CNPJ: 22.333.444 - EXEMPLO DE TESTE LTDA', 'CPF/CNPJ  Nome  Qualificação  Situação Cadastral  Cap. Social  Cap. Votante',
    '987.654.321-00  DORIVALDO DE UM NOME BEM COMPRIDO DE TESTE ADMINISTRADOR  REGULAR', 'uma linha que ninguém conhece', 'Certidão  Emitida  ________________________', '111.222.333-96  FORA DO QUADRO  SÓCIO  REGULAR  1,00%'];
  const v = lerQuadro(L);
  igual('três sócios em duas páginas', v.socios.map(s => [s.documento, s.nome, s.qualificacao, s.situacao, s.participacao]), [['12345678909', 'NOEMIA DE TESTE', 'SÓCIO-ADMINISTRADOR', 'REGULAR', 33.34],
    ['11222333000181', 'HOLDING DE TESTE PARTICIPACOES LTDA', 'SÓCIO', 'ATIVA', 66.66], ['98765432100', 'DORIVALDO DE UM NOME BEM COMPRIDO DE TESTE', 'ADMINISTRADOR', 'REGULAR', null]]);
  igual('a linha desconhecida conta, e o que vem depois do quadro não entra', [v.sobras, v.responsavel.nome], [1, 'NOEMIA DE TESTE']);
  const i = lerQuadro(['Responsável: 123.456.789-09 - NOEMIA DE TESTE', 'Sócios e Administradores  ________________________', 'Quadro societário não obrigatório para a natureza jurídica']);
  igual('o empresário individual: sem quadro, com quem responde', [i.obrigatorio, i.socios, i.sobras, i.responsavel.documento], [false, [], 0, '12345678909']);
  igual('sem nada pra ler', lerQuadro(null), { obrigatorio: true, socios: [], responsavel: null, sobras: 0 });
  chk('a leitura dos débitos segue sem os sócios, o CPF e o endereço', !/FULANO|123\.456\.789|12345678909|R DO TESTE/.test(JSON.stringify(a)));
}

igual('os miúdos: a data, o dinheiro, o documento, o processo e a soma em centavos', [brDe('2026-12-22'), brDe(null), reais(1234.5), documentoEscrito('11222333000181'), documentoEscrito('11222333'), processoDe('10100.100.100/2026-10'), somar([0.1, 0.2, null])],
  ['22/12/2026', '', 'R$ 1.234,50', '11.222.333/0001-81', '11.222.333', '10100.100100/2026-10', 0.3]);
igual('o tributo pelo código (o Cadin não traz a sigla), pela sigla e o desconhecido', [{ codigo: '2172-01' }, { codigo: '1138-04' }, { codigo: '5440-01' }, { sigla: 'SIMPLES NAC.' }, { codigo: '1191-01', sigla: 'CP-TERCEIROS' }, { codigo: '9999-01' }].map(d => tributoDe(d).inteiro),
  ['Cofins', 'INSS da empresa, sobre o pró-labore e os autônomos', 'Multa por atraso na entrega da DCTFWeb', 'Simples Nacional', 'Senac, sobre a folha', 'Receita código 9999']);

console.log(falhas ? falhas + ' falha(s).' : 'Tudo certo.');
process.exit(falhas ? 1 : 0);
