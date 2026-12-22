// As pendências da Receita nas Regularizações (assets/js/regularizacao-receita.js, 22/12/2026): node tests/regularizacao-receita.test.mjs
import { CASO_ABERTO, partesDoTitulo, familiaDe, mesesPorAno, dasLidoAte, dasEmAberto, situacaoDaEmpresa, resumoDasPendencias, casoDaEmpresa, semCasoAberto,
  numerosDaLista, acharNaLista, linhasDoCaso, linhasMarcadas, linhasComValor, valorDaEmpresa, chipsDaReceita, linhaSemCaso, faixaDaFicha, escolhaDasLinhas,
  carregarSituacoes, carregarDebitos } from '../assets/js/regularizacao-receita.js';
import { fraseDoValor } from '../assets/js/receita-ficha.js';
import { lerSituacao } from '../assets/js/situacao-pdf.js';
import { readFileSync } from 'node:fs';

let falhas = 0;
const chk = (msg, cond, visto) => { console.log((cond ? '  ✓ ' : '  ✗ ') + msg + (cond ? '' : ' → ' + JSON.stringify(visto))); if (!cond) falhas++; };
const HOJE = '2026-12-22';
const P = (titulo, orgao = 'Receita') => ({ orgao, titulo });
const SIEF = P('Pendência - Débito (SIEF)'), PARCSN = P('Pendência - Parcelamento (PARCSN/PARCMEI)'), SIEFPAR = P('Pendência – Parcelamento (SIEFPAR)'),
  PROC = P('Pendência - Processo Fiscal (SIEF)'), SIDA = P('Pendência - Inscrição (SIDA)', 'PGFN'), DIVIDA = P('Pendência - Inscrição (Sistema DIVIDA)', 'PGFN'),
  SISPAR = P('Pendência - Parcelamento (SISPAR)', 'PGFN'), GFIP = P('Pendência - Omissão de GFIP'), ECF = P('Omissão de ECF'), WEB = P('Pendência - Omissão de DCTFWeb*'),
  AGUIA = P('Pendência - Divergência GFIP x GPS (AGUIA)'), CAD = P('Pendência - Irregularidade Cadastral');
const PDF = 'https://drive.google.com/file/d/1AbCdEfGhIjKlMnOp/view';
const REC = (pendencias, mais = {}) => ({ cliente_id: 'x', pendencias, situacao_fiscal_em: '2026-12-08', situacao_fiscal_pdf_em: '2026-12-08', situacao_fiscal_pdf_url: PDF,
  pgdas_em: '2026-11-24T20:04:35+00:00', pagamentos_ate: '2026-11-24', ...mais });
const MES = (competencia, mais = {}) => ({ cliente_id: 'x', competencia, transmitida_em: '2026-01-10', das_pago: false, ...mais });
const EMP = (id, nome, mais = {}) => ({ id, nome, regime: 'Simples Nacional', busca: nome.toLowerCase(), ...mais });
const sit = (id, nome, receita, mais = {}) => situacaoDaEmpresa({ empresa: EMP(id, nome), receita, ...mais }, HOJE);

console.log('O título e a família da pendência:');
chk('sem o "Pendência -", com o sistema à parte', JSON.stringify(partesDoTitulo(SIEF.titulo)) === JSON.stringify({ titulo: 'Débito', sistema: ' (SIEF)' }), partesDoTitulo(SIEF.titulo));
chk('o travessão do relatório também', partesDoTitulo(SIEFPAR.titulo).titulo === 'Parcelamento' && partesDoTitulo(SIEFPAR.titulo).sistema === ' (SIEFPAR)', partesDoTitulo(SIEFPAR.titulo));
chk('o asterisco do fim sai', partesDoTitulo(WEB.titulo).titulo === 'Omissão de DCTFWeb' && partesDoTitulo(WEB.titulo).sistema === '', partesDoTitulo(WEB.titulo));
chk('a sem o "Pendência" na frente', partesDoTitulo(ECF.titulo).titulo === 'Omissão de ECF');
{
  const fam = [[SIEF, 'debito'], [PARCSN, 'parc_simples'], [SIEFPAR, 'parc_receita'], [PROC, 'processo'], [SIDA, 'divida'], [DIVIDA, 'divida'], [SISPAR, 'parc_pgfn'],
    [GFIP, 'declaracao'], [ECF, 'declaracao'], [WEB, 'declaracao'], [AGUIA, 'divergencia'], [CAD, 'cadastro'], [P('Coisa nova (XPTO)'), 'outra'], [null, 'outra']];
  chk('as ' + fam.length + ' famílias', fam.every(([p, f]) => familiaDe(p).chave === f), fam.filter(([p, f]) => familiaDe(p).chave !== f).map(([p]) => p));
}

console.log('Os meses, como a equipe escreve:');
{
  const ms = (a, de, ate) => Array.from({ length: ate - de + 1 }, (_, i) => a + '-' + String(de + i).padStart(2, '0'));
  chk('a faixa que passa de um ano pro outro', mesesPorAno([...ms(2025, 4, 12), ...ms(2026, 1, 8)]) === '04 a 12/2025; 01 a 08/2026', mesesPorAno([...ms(2025, 4, 12), ...ms(2026, 1, 8)]));
  chk('a faixa e o mês solto', mesesPorAno([...ms(2026, 1, 6), '2026-10']) === '01 a 06 e 10/2026', mesesPorAno([...ms(2026, 1, 6), '2026-10']));
  chk('dois meses seguidos: "e", não "a"', mesesPorAno(['2026-05', '2026-04']) === '04 e 05/2026');
  chk('faixa, mês e faixa', mesesPorAno([...ms(2026, 1, 3), '2026-05', ...ms(2026, 7, 9)]) === '01 a 03, 05 e 07 a 09/2026');
  chk('um mês só, o repetido uma vez e o que não é mês fora', mesesPorAno(['2026-08', '2026-08', '2026-13', null]) === '08/2026');
  chk('nenhum: vazio', mesesPorAno([]) === '' && mesesPorAno(null) === '');
}

console.log('O DAS em aberto (a regra do vigia, com a espera das guias):');
{
  chk('lido até: o último dia de guias', dasLidoAte(REC([])) === '2026-11-24');
  chk('sem as guias: 10 dias antes da consulta do PGDAS', dasLidoAte(REC([], { pagamentos_ate: null })) === '2026-11-14', dasLidoAte(REC([], { pagamentos_ate: null })));
  chk('a consulta de hoje não adianta o mês que venceu ontem', dasLidoAte(REC([], { pgdas_em: '2026-12-22T11:40:00+00:00' })) === '2026-12-12', dasLidoAte(REC([], { pgdas_em: '2026-12-22T11:40:00+00:00' })));
  chk('sem consulta nenhuma: nada a dizer', dasLidoAte({}) === null && dasLidoAte(null) === null && dasEmAberto({ receita: {}, pgdas: [MES('2026-08')], guias: [], hoje: HOJE }).length === 0);
  const pg = [MES('2026-08'), MES('2026-09'), MES('2026-10'), MES('2026-11')];
  const das = (rec, mais = {}) => dasEmAberto({ receita: rec, pgdas: pg, guias: [], hoje: HOJE, ...mais });
  // o de 11/2026 venceu em 21/12 (o dia 20 é domingo): só conta depois que as guias forem lidas
  chk('com débito no relatório: os vencidos até a leitura das guias', das(REC([SIEF])).join() === '2026-08,2026-09,2026-10', das(REC([SIEF])));
  chk('com as guias lidas até 24/12, o de novembro conta', dasEmAberto({ receita: REC([SIEF], { pagamentos_ate: '2026-12-24' }), pgdas: pg, guias: [], hoje: '2026-12-26' }).includes('2026-11'));
  chk('sem débito no relatório: o que venceu antes dele não conta (pode estar num parcelamento)', das(REC([])).length === 0 && das(REC([PARCSN])).length === 0, das(REC([PARCSN])));
  chk('o que venceu depois do relatório conta mesmo sem débito nele', das(REC([], { situacao_fiscal_em: '2026-11-03' })).join() === '2026-08,2026-09,2026-10' , das(REC([], { situacao_fiscal_em: '2026-11-03' })));
  chk('o relatório de até 45 dias: só o vencido depois dele', dasEmAberto({ receita: REC([], { situacao_fiscal_em: '2026-11-10' }), pgdas: pg, guias: [], hoje: HOJE }).join() === '2026-10', dasEmAberto({ receita: REC([], { situacao_fiscal_em: '2026-11-10' }), pgdas: pg, guias: [], hoje: HOJE }));
  const guia = { cliente_id: 'x', numero_documento: '1', tipo_codigo: '9', periodo_apuracao: '2026-09-01', vencimento: '2026-10-20', referencia: null, partes: [] };
  chk('a guia paga daquele mês tira o mês', das(REC([SIEF]), { guias: [guia] }).join() === '2026-08,2026-10', das(REC([SIEF]), { guias: [guia] }));
  const parcela = { ...guia, numero_documento: '2', periodo_apuracao: '2026-09-30', vencimento: '2026-09-30' };
  chk('a parcela de parcelamento não paga o DAS do mês', das(REC([SIEF]), { guias: [parcela] }).length === 3);
  chk('o mês não transmitido e o pago não entram', dasEmAberto({ receita: REC([SIEF]), pgdas: [MES('2026-08', { transmitida_em: null }), MES('2026-09', { das_pago: true })], guias: [], hoje: HOJE }).length === 0);
}

console.log('A situação da empresa:');
{
  const s = sit('a', 'PADARIA TESTE', REC([SIEF, GFIP, SIDA, PARCSN]));
  chk('as pendências na ordem do que pesa', s.familias.join() === 'divida,parc_simples,debito,declaracao', s.familias);
  chk('o resumo em palavras', resumoDasPendencias(s) === 'dívida ativa, parcelamento do Simples, débito na Receita e declaração não entregue', resumoDasPendencias(s));
  chk('lida, com o dia e o PDF', s.lida && s.em === '2026-12-08' && s.pdf === PDF && !s.velho && !s.naoLido && s.temAlgo);
  chk('a que a ponte não leu nunca é "sem pendência"', (() => { const v = sit('b', 'B', null); return !v.lida && !v.temAlgo && v.em === null; })());
  chk('sem pendências: lida, sem nada', (() => { const v = sit('b', 'B', REC([])); return v.lida && !v.temAlgo; })());
  chk('o relatório de 49 dias é velho', sit('b', 'B', REC([SIEF], { situacao_fiscal_em: '2026-11-03' })).velho && !sit('b', 'B', REC([SIEF], { situacao_fiscal_em: '2026-11-07' })).velho);
  chk('o PDF mais novo que as pendências lidas', sit('b', 'B', REC([SIEF], { situacao_fiscal_pdf_em: '2026-12-14' })).naoLido && sit('b', 'B', REC(null)).naoLido);
  chk('só declaração a entregar', sit('b', 'B', REC([GFIP, CAD])).soDeclaracao && !sit('b', 'B', REC([GFIP, SIEF])).soDeclaracao && !sit('b', 'B', REC([])).soDeclaracao);
  chk('urgente só com o aviso alto do vigia', sit('b', 'B', REC([SIEF]), { avisos: [{ gravidade: 'alta' }] }).urgente && !sit('b', 'B', REC([SIEF]), { avisos: [{ gravidade: 'media' }] }).urgente);
  chk('o link que não é do Drive não vira link', sit('b', 'B', REC([SIEF], { situacao_fiscal_pdf_url: 'https://outro.site/x.pdf' })).pdf === null);
}

console.log('O caso da empresa e a lista das sem caso:');
{
  const casos = [
    { id: 'c1', cliente_id: 'a', status: 'regularizado', campanha: 'Exclusão Simples 2026', atualizado_em: '2026-10-30T10:00:00Z' },
    { id: 'c2', cliente_id: 'a', status: 'sem_acordo', campanha: 'Regularização de impostos', atualizado_em: '2026-11-02T10:00:00Z' },
    { id: 'c3', cliente_id: 'b', status: 'parcelado', campanha: 'Exclusão Simples 2026', atualizado_em: '2026-10-01T10:00:00Z' },
    { id: 'c4', cliente_id: 'b', status: 'regularizado', campanha: 'Regularização de impostos', atualizado_em: '2026-12-01T10:00:00Z' },
  ];
  chk('sem um em andamento: o último encerrado', casoDaEmpresa(casos, 'a').id === 'c2');
  chk('o em andamento vale mais que o encerrado depois', casoDaEmpresa(casos, 'b').id === 'c3');
  chk('nenhum: null', casoDaEmpresa(casos, 'z') === null && casoDaEmpresa(null, 'a') === null);
  chk('as quatro situações em andamento', CASO_ABERTO.join() === 'levantamento,apresentado,aprovado_cliente,parcelado');
  const DOIS = [MES('2026-08'), MES('2026-09')];
  const todas = [
    sit('a', 'ALFA JÁ TEVE CASO', REC([SIEF])), sit('b', 'BETA COM CASO', REC([SIEF])), sit('c', 'CÉU SEM NADA', REC([])), sit('d', 'DELTA SÓ DECLARAÇÃO', REC([GFIP])),
    sit('e', 'ÉPSILON COM DAS', REC([SIEF]), { pgdas: DOIS }), sit('f', 'FÊNIX URGENTE', REC([PARCSN]), { avisos: [{ gravidade: 'alta', titulo: 'Receita: parcelamento rescindido' }] }),
    sit('g', 'GAMA DUAS', REC([SIEF, SIDA])), sit('h', 'HERA NÃO LIDA', null),
  ];
  const l = semCasoAberto(todas, casos);
  chk('a urgente primeiro, a de mais DAS, a de mais pendências, e a só com declaração no fim', l.map(s => s.empresa.id).join() === 'f,e,g,a,d', l.map(s => s.empresa.id));
  chk('a que já teve caso leva ele junto', l.find(s => s.empresa.id === 'a').antes.id === 'c2' && l.find(s => s.empresa.id === 'g').antes === null);
  const n = numerosDaLista(l);
  chk('os números de cima', n.empresas === 5 && n.urgentes === 1 && n.comDas === 1 && n.de === '2026-12-08' && n.ate === '2026-12-08', n);
  chk('sem nenhuma: zero e sem dia', (() => { const z = numerosDaLista([]); return z.empresas === 0 && z.de === null && z.ate === null; })());
  chk('a busca pelo nome, sem acento e em qualquer ordem', acharNaLista(l.map(s => ({ ...s, empresa: { ...s.empresa, busca: null } })), 'das epsilon').map(s => s.empresa.id).join() === 'e');
  chk('a busca pelo que a Receita mostra', acharNaLista(l, 'divida ativa').map(s => s.empresa.id).join() === 'g' && acharNaLista(l, '').length === 5 && acharNaLista(l, 'nada disso').length === 0);
}

console.log('As linhas do caso:');
{
  const DOIS = [MES('2026-08'), MES('2026-09')];
  const s = sit('e', 'E', REC([SIEF, SIDA, DIVIDA, PARCSN, SIEFPAR, SISPAR, PROC, ECF, WEB, AGUIA, CAD, SIDA]), { pgdas: DOIS });
  const l = linhasDoCaso(s), de = k => l.filter(x => x.chave === k);
  chk('o DAS primeiro, pelos meses', l[0].orgao === 'Simples Nacional' && l[0].descricao === 'Simples Nacional ref. 08 e 09/2026' && l[0].marcada, l[0]);
  chk('as duas inscrições na dívida ativa, a repetida uma vez', de('divida').map(x => x.orgao + '|' + x.descricao).join() === 'PGFN|Inscrições em dívida ativa da União (SIDA),PGFN|Inscrições em dívida ativa da União (Sistema DIVIDA)', de('divida'));
  chk('os três parcelamentos', de('parc_simples')[0].descricao === 'Parcelamento do Simples Nacional com pendência (PARCSN/PARCMEI)' && de('parc_receita')[0].descricao === 'Parcelamento na Receita Federal com pendência (SIEFPAR)'
    && de('parc_pgfn')[0].descricao === 'Parcelamento na PGFN com pendência (SISPAR)' && de('parc_pgfn')[0].orgao === 'PGFN');
  chk('o processo', de('processo')[0].descricao === 'Processo fiscal com pendência (SIEF)');
  chk('o débito com o DAS em aberto: desmarcado, com o porquê', de('debito')[0].descricao === 'Débitos em aberto na Receita Federal (SIEF)' && !de('debito')[0].marcada && /próprio DAS/.test(de('debito')[0].dica));
  chk('o débito sem o DAS: marcado, sem dica', (() => { const d = linhasDoCaso(sit('z', 'Z', REC([SIEF])))[0]; return d.marcada && d.dica === ''; })());
  chk('as declarações: o nome delas, desmarcadas', de('declaracao').map(x => x.descricao).join() === 'Declaração não entregue: ECF,Declaração não entregue: DCTFWeb' && de('declaracao').every(x => !x.marcada && x.dica), de('declaracao'));
  chk('a divergência e o cadastro: desmarcados', !de('divergencia')[0].marcada && de('divergencia')[0].descricao === 'Divergência GFIP x GPS (AGUIA)' && !de('cadastro')[0].marcada && de('cadastro')[0].descricao === 'Irregularidade Cadastral');
  chk('o MEI pelo nome', linhasDoCaso(situacaoDaEmpresa({ empresa: { id: 'm', nome: 'M', regime: 'MEI' }, receita: REC([PARCSN]) }, HOJE))[0].descricao === 'Parcelamento do MEI com pendência (PARCSN/PARCMEI)');
  chk('a que não se conhece: o texto dela, no órgão dela', (() => { const o = linhasDoCaso(sit('z', 'Z', REC([P('Pendência - coisa nova (XPTO)', 'PGFN')])))[0]; return o.orgao === 'PGFN' && o.descricao === 'Coisa nova (XPTO)' && o.marcada; })());
  chk('as marcadas são só as que vão sozinhas', linhasMarcadas(s).length === 7 && linhasMarcadas(s).every(x => x.marcada), linhasMarcadas(s).map(x => x.chave));
  chk('nada que o cliente leia tem "pra", "pro" ou "a gente"', l.every(x => !/\b(pra|pro|gente)\b/i.test(x.descricao)));
  chk('sem situação: nenhuma', linhasDoCaso(null).length === 0);
}

console.log('O valor, do relatório que o sistema leu:');
const LIDO = (mais = {}) => ({ cliente_id: 'x', relatorio_em: '2026-12-08', situacao: 'ok', em_aberto: '1500.50', vencidos: '1200.50', parcelas: '300.00', a_vencer: '90.00', sem_valor: 2, sobras: 0, inteiro: true, ...mais });
{
  const v = valorDaEmpresa([LIDO({ relatorio_em: '2026-11-05', em_aberto: '9.00' }), LIDO(), LIDO({ relatorio_em: '2026-12-20', situacao: 'erro', em_aberto: null })], '2026-12-08');
  chk('o do relatório mais novo que deu pra ler, em número', v.em === '2026-12-08' && v.emAberto === 1500.5 && v.parcelas === 300 && v.semValor === 2 && v.antigo === false, v);
  chk('com um PDF mais novo ainda não lido: antigo', valorDaEmpresa([LIDO()], '2027-01-05').antigo === true);
  chk('sem leitura nenhuma: null, nunca zero', valorDaEmpresa([], '2026-12-08') === null && valorDaEmpresa(null) === null && valorDaEmpresa([LIDO({ situacao: 'erro', em_aberto: null })]) === null);
  chk('a sem pendência é zero', valorDaEmpresa([LIDO({ em_aberto: 0, sem_valor: 0 })]).emAberto === 0);
  const com = (id, valor, mais = {}) => sit(id, id.toUpperCase(), REC([SIEF]), { debitos: valor == null ? [] : [LIDO({ em_aberto: valor, sem_valor: 0 })], ...mais });
  const l = semCasoAberto([com('a', 100), com('b', null), com('c', 5000), com('d', 10, { avisos: [{ gravidade: 'alta', titulo: 'x' }] }), sit('f', 'F', REC([GFIP]), { debitos: [LIDO({ em_aberto: 0 })] })], []);
  chk('na lista, a urgente primeiro e depois a que deve mais; a sem o valor atrás delas, e a só com declaração no fim', l.map(s => s.empresa.id).join() === 'd,c,a,b,f', l.map(s => s.empresa.id));
  const n = numerosDaLista(l); chk('a soma de cima, com quantas têm o valor lido', n.emAberto === 5110 && n.comValor === 4 && n.empresas === 5, n);
  const h = linhaSemCaso(sit('a', 'A <b>', REC([SIEF]), { debitos: [LIDO()] }));
  chk('a coluna: o valor abre débito por débito, com o que ficou sem valor embaixo', h.includes('data-ver-debitos="a"') && h.includes('>R$ 1.500,50</button>') && h.includes('+ 2 itens sem valor') && !h.includes('A <b>'), h);
  chk('sem a leitura: o traço, com o porquê', /<td class="num rg-sem"><span class="rg-nada" title="O sistema ainda não leu os valores deste relatório">—/.test(linhaSemCaso(sit('a', 'A', REC([SIEF])))));
  const soSem = linhaSemCaso(sit('a', 'A', REC([PROC]), { debitos: [LIDO({ em_aberto: 0, sem_valor: 1 })] }));
  chk('só com o que não tem valor no relatório: diz quantos, e não R$ 0,00', soSem.includes('>1 item sem valor</button>') && !soSem.includes('R$ 0,00'));
  chk('a parte que não deu pra ler manda conferir no PDF', linhaSemCaso(sit('a', 'A', REC([SIEF]), { debitos: [LIDO({ sobras: 1 })] })).includes('confira no PDF') && linhaSemCaso(sit('a', 'A', REC([SIEF]), { debitos: [LIDO({ inteiro: false })] })).includes('confira no PDF'));
  chk('a frase da ficha', fraseDoValor(v) === 'R$ 1.500,50 em aberto na Receita Federal, com multa e juros, e 2 itens sem valor' && fraseDoValor(null) === '' && fraseDoValor({ emAberto: 0, semValor: 0 }) === 'nada vencido com valor', fraseDoValor(v));
  const f = faixaDaFicha(sit('a', 'A', REC([SIEF]), { debitos: [LIDO()] })); chk('na ficha do caso, o valor e o botão que abre os débitos', f.includes('R$ 1.500,50 em aberto') && f.includes('data-ver-debitos="a"') && !faixaDaFicha(sit('a', 'A', REC([SIEF]))).includes('data-ver-debitos'));
}
{
  const F = JSON.parse(readFileSync(new URL('./fixtures/receita-pdf/relatorios.json', import.meta.url), 'utf8')), dados = lerSituacao(F.simples.flat());
  const s = sit('b', 'B', REC([SIEF], { situacao_fiscal_em: '2026-12-15' }), { pgdas: [MES('2026-03'), MES('2026-10'), MES('2026-11')] });
  const l = linhasComValor(dados, { ...s, das: ['2026-03', '2026-04', '2026-11'] }, '2027-01-10');
  chk('as linhas do caso vêm da leitura, com o valor de cada uma', l.some(x => x.descricao === 'Simples Nacional ref. 03 e 04/2026' && x.valor === 2530 && x.marcada) && l.some(x => x.chave === 'divida' && x.valor === null), l.map(x => x.descricao + ' ' + x.valor));
  chk('o DAS que venceu depois do relatório entra em cima, a apurar; o que já está nele, não', l[0].descricao === 'Simples Nacional ref. 11/2026' && l[0].valor === null && /depois do relatório/.test(l[0].dica) && l.filter(x => x.orgao === 'Simples Nacional' && /ref\. 03/.test(x.descricao)).length === 1, l[0]);
  chk('sem DAS a mais: só as do relatório', linhasComValor(dados, { das: ['2026-03'] }, '2026-12-22')[0].valor !== null && linhasComValor(null, s, HOJE).length === 0);
}

console.log('O que a tela mostra:');
{
  const mau = '<img src=x onerror=alert(1)>';
  const s = { ...situacaoDaEmpresa({ empresa: EMP('id1', mau), receita: REC([P('Pendência - ' + mau, mau), SIEF]), avisos: [{ gravidade: 'alta', titulo: mau }], debitos: [LIDO()] }, HOJE), antes: { id: '"x', status: 'regularizado', campanha: mau } };
  const tudo = chipsDaReceita(s) + linhaSemCaso(s, () => mau) + faixaDaFicha(s, true) + escolhaDasLinhas(s);
  chk('tudo que vem do banco sai escapado', !/<img/i.test(tudo) && tudo.includes('&lt;img'));
  const ok = sit('a', 'A', REC([]));
  chk('sem pendências: o verde, com o dia', /rg-mini ok/.test(chipsDaReceita(ok)) && chipsDaReceita(ok).includes('sem pendências') && chipsDaReceita(ok).includes('em 08/12'));
  chk('sem pendências num relatório velho: a conferir, nunca verde', !/rg-mini ok/.test(chipsDaReceita(sit('a', 'A', REC([], { situacao_fiscal_em: '2026-10-20', situacao_fiscal_pdf_em: '2026-10-20' })))) && chipsDaReceita(sit('a', 'A', REC([], { situacao_fiscal_em: '2026-10-20' }))).includes('relatório a conferir'));
  chk('a não lida: o traço', chipsDaReceita(sit('a', 'A', null)).includes('>—<') && chipsDaReceita(undefined).includes('>—<'));
  const das = sit('a', 'A', REC([SIEF]), { pgdas: [MES('2026-08')] });
  chk('com o DAS: "DAS: 1 mês" e o mês no título', chipsDaReceita(das).includes('DAS: 1 mês') && chipsDaReceita(das).includes('DAS em aberto: 08/2026'), chipsDaReceita(das));
  {
    const VC = { gravidade: 'alta', regra: 'receita_caso_aberto', titulo: 'Caso parcelado, e a Receita ainda mostra R$ 1.200,50 em aberto' };
    const h = chipsDaReceita(sit('a', 'A', REC([SIEF]), { debitos: [LIDO()], avisos: [VC] }));
    chk('na linha do caso: o valor em aberto é o botão da relação, e o caso que segue em aberto diz o porquê', /<button type="button" class="rg-valor rg-no-caso" data-ver-debitos="a"[^>]*>R\$ 1\.500,50<\/button>/.test(h.replace(/\u00a0/g, ' ')) && h.includes('o do caso segue em aberto') && h.includes('title="' + VC.titulo), h);
    const zero = chipsDaReceita(sit('a', 'A', REC([SIEF]), { debitos: [LIDO({ em_aberto: '0', sem_valor: 1 })] }));
    chk('sem valor em aberto, ou sem a leitura: sem o botão', !zero.includes('data-ver-debitos') && !chipsDaReceita(das).includes('data-ver-debitos') && !zero.includes('segue em aberto'), zero);
  }
  chk('a linha: o link da ficha, o PDF em aba nova e o Abrir caso', (() => { const h = linhaSemCaso({ ...das, antes: null }); return h.includes('clientes/editar.html?id=a') && h.includes('href="' + PDF + '" target="_blank" rel="noopener noreferrer"') && h.includes('data-abrir-caso="a"') && !h.includes('já teve caso'); })());
  chk('a que já teve caso diz qual, com o botão que o abre', (() => { const h = linhaSemCaso({ ...das, antes: { id: 'c2', status: 'sem_acordo', campanha: 'Exclusão' } }, st => (st === 'sem_acordo' ? 'Sem acordo' : '')); return h.includes('já teve caso: Sem acordo (Exclusão)') && h.includes('data-ver-caso="c2"'); })());
  chk('a faixa da ficha: o relatório, o DAS e os dois links', (() => { const h = faixaDaFicha(das); return h.includes('pelo relatório de 08/12/2026') && h.includes('1 pendência (Receita, Débito (SIEF))') && h.includes('DAS em aberto: 08/2026') && h.includes('integracao-receita.html?empresa=a') && !h.includes('fiTrazer'); })(), faixaDaFicha(das));
  chk('o Trazer pra lista só no caso sem nenhum débito, e só com linha pra trazer', faixaDaFicha(das, true).includes('id="fiTrazer"') && !faixaDaFicha(ok, true).includes('fiTrazer') && !faixaDaFicha(sit('a', 'A', REC([GFIP])), true).includes('fiTrazer'));
  chk('a não lida: sem a faixa', faixaDaFicha(sit('a', 'A', null)) === '' && faixaDaFicha(null) === '');
  const esc2 = escolhaDasLinhas(das);
  chk('a escolha: uma caixa por linha, a do débito desmarcada, com o porquê', (esc2.match(/type="checkbox"/g) || []).length === 2 && (esc2.match(/ checked/g) || []).length === 1 && esc2.includes('próprio DAS') && esc2.includes('a apurar'), esc2);
  chk('sem nada na Receita: sem a escolha', escolhaDasLinhas(ok) === '' && escolhaDasLinhas(null) === '');
}

console.log('A leitura:');
{
  // um banco de mentira que anota o que foi pedido e devolve o que a consulta pede
  const DADOS = {
    carteira_info: [
      { cliente_id: 'a', entrada: '2025-01-01', saida: null, clientes: { id: 'a', nome_principal: 'ALFA LTDA', documento: '11222333000181', tipo_pessoa: 'PJ', regime_tributario: 'Simples Nacional' } },
      { cliente_id: 'b', entrada: '2025-01-01', saida: '2026-12-31', clientes: { id: 'b', nome_principal: 'BETA LTDA', documento: '11222333000262', tipo_pessoa: 'PJ', regime_tributario: 'Simples Nacional' } },
      { cliente_id: 'c', entrada: '2025-01-01', saida: '2026-10-31', clientes: { id: 'c', nome_principal: 'SAIU LTDA', documento: '11222333000343', tipo_pessoa: 'PJ', regime_tributario: 'Simples Nacional' } }],
    receita_empresas: [{ ...REC([SIEF]), cliente_id: 'a' }, { ...REC([]), cliente_id: 'c' }],
    receita_pgdas: [{ ...MES('2026-09'), cliente_id: 'a' }, { ...MES('2026-08', { das_pago: true }), cliente_id: 'a' }],
    receita_pagamentos: [{ cliente_id: 'a', numero_documento: '7', tipo_codigo: '4', periodo_apuracao: '2026-09-01', vencimento: '2026-10-20', partes: [] }],
    vigia_achados: [{ id: 'v1', cliente_id: 'a', regra: 'receita_pendencia', titulo: 'Receita: débito', gravidade: 'alta', situacao: 'aberto' }, { id: 'v2', cliente_id: 'a', regra: 'alvara_vencendo', titulo: 'x', gravidade: 'alta', situacao: 'aberto' }],
  };
  DADOS.receita_debitos = [LIDO({ cliente_id: 'a', dados: { nome: 'novo' } }), LIDO({ cliente_id: 'a', relatorio_em: '2026-11-05', em_aberto: '1.00', dados: { nome: 'velho' } }), LIDO({ cliente_id: 'c', relatorio_em: '2026-01-05', dados: {} })];
  const pedidos = [];
  const banco = (falha = null) => ({
    from(tabela) {
      let linhas = (DADOS[tabela] || []).slice();
      const q = { select(c) { pedidos.push([tabela, c]); return q; }, in(col, v) { linhas = linhas.filter(l => v.includes(l[col])); return q; }, eq(col, v) { linhas = linhas.filter(l => l[col] === v); return q; }, gte(col, v) { linhas = linhas.filter(l => l[col] >= v); return q; },
        order(col, o) { if (o && o.ascending === false) linhas.sort((x, y) => String(y[col]).localeCompare(String(x[col]))); return q; }, limit(n) { linhas = linhas.slice(0, n); return q; },
        then(ok) { return Promise.resolve(falha === tabela ? { data: null, error: { message: 'caiu' } } : { data: linhas, error: null }).then(ok); } };
      return q;
    },
    todasLinhas(fn) { return fn(); },
  });
  const { carteira, por } = await carregarSituacoes(banco(), HOJE, ['c', 'z', null]);
  chk('as de hoje da carteira: a com saída à frente entra, a que saiu, não', carteira.map(s => s.empresa.id).join() === 'a,b', carteira.map(s => s.empresa.id));
  chk('a dos casos que já saiu da carteira vem pelo id', por.get('c').lida && !por.get('c').temAlgo && por.has('z') && !por.get('z').lida);
  chk('o DAS, os avisos só das regras da Receita e o urgente', por.get('a').das.join() === '2026-09' && por.get('a').avisos.length === 1 && por.get('a').urgente, por.get('a'));
  chk('a guia que não é do DAS não conta (só as do tipo 9 são lidas)', por.get('a').das.length === 1);
  chk('o valor do relatório mais novo; o de quase um ano atrás não conta', por.get('a').valor.emAberto === 1500.5 && por.get('c').valor === null && por.get('b').valor === null);
  chk('nenhuma leitura pede tudo, e a lista não traz a leitura inteira de cada relatório', pedidos.length === 6 && pedidos.every(([, c]) => c && !c.includes('*') && !/\bdados\b/.test(c)), pedidos);
  const um = await carregarDebitos(banco(), 'a'); chk('a leitura inteira, de uma empresa por vez: a mais nova', um.em === '2026-12-08' && um.dados.nome === 'novo' && (await carregarDebitos(banco(), 'z')) === null, um);
  let caiu = null; try { await carregarDebitos(banco('receita_debitos'), 'a'); } catch (e) { caiu = e; } chk('e a que falha rejeita', !!caiu);
  for (const t of ['carteira_info', 'receita_empresas', 'receita_pgdas', 'vigia_achados', 'receita_pagamentos', 'receita_debitos']) {
    let deu = null; try { await carregarSituacoes(banco(t), HOJE, []); } catch (e) { deu = e; }
    chk('a leitura de ' + t + ' que falha rejeita (nunca vira "sem pendência")', !!deu);
  }
}

if (falhas) { console.log('\n' + falhas + ' falha(s)'); process.exit(1); }
console.log('\nTudo certo.');
