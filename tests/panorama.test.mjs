// O panorama da empresa (assets/js/panorama.js, 22/12/2026): os períodos da reunião, as vendas e a comparação com o ano
// anterior, de cada R$ 100 vendidos, os impostos pagos, a equipe, o trabalho do escritório, o limite do Simples, a situação,
// os próximos passos, os avisos antes de mandar, a mensagem e o tom formal das imagens. As empresas são inventadas.
// Rodar com: node tests/panorama.test.mjs
import {
  TITULO, panorama, periodosDe, periodoPadrao, mesesEntre, faixaExtensa, noPeriodo, listaDeMeses, valorCurto, reais, porcento, emCem, regimeDe,
  textoDaVariacao, vendasDoAnoAnterior, impostosPagos, dasPorCompetencia, lerPassos, textoDosPassos, mensagemDoPanorama, nomeDoArquivo, nomeDoPdf, nomeCorrido, comArtigo
} from '../assets/js/panorama.js';
import { somaMes } from '../assets/js/integracoes.js';
import { lerDas, SEM_DAS } from '../assets/js/das-aberto.js';

let falhas = 0;
const ok = (cond, nome, extra) => { if (!cond) falhas++; console.log((cond ? '  ✓ ' : '  ✗ ') + nome + (!cond && extra !== undefined ? ' → ' + (typeof extra === 'string' ? extra : JSON.stringify(extra)) : '')); };
const perto = (a, b, t = 0.01) => Math.abs(a - b) <= t;
const HOJE = '2026-12-22';

console.log('Os textos dos meses e dos valores:');
ok(faixaExtensa('2026-01', '2026-11') === 'janeiro a novembro de 2026' && faixaExtensa('2025-12', '2026-11') === 'dezembro de 2025 a novembro de 2026', 'a faixa de meses');
ok(noPeriodo('2026-11', '2026-11') === 'em novembro de 2026' && noPeriodo('2026-01', '2026-11') === 'de janeiro a novembro de 2026', 'no período');
ok(listaDeMeses(['2026-04', '2026-03']) === 'março e abril de 2026' && listaDeMeses(['2026-03', '2026-04', '2026-05', '2026-08']) === 'março a maio e agosto de 2026', 'os meses em faixas', listaDeMeses(['2026-03', '2026-04', '2026-05', '2026-08']));
ok(listaDeMeses(['2025-11', '2026-01']) === 'novembro de 2025 e janeiro de 2026' && listaDeMeses([]) === '' && listaDeMeses(['x', null]) === '', 'dois anos, e nada');
ok(valorCurto(1234567) === 'R$ 1,23 milhão' && valorCurto(4800000) === 'R$ 4,8 milhões' && valorCurto(999499) === 'R$ 999 mil' && valorCurto(9340) === 'R$ 9.340', 'o valor curto', valorCurto(1234567));
ok(reais(1234.6) === 'R$ 1.235' && reais(-10) === '−R$ 10' && porcento(0.1239) === '12,4%' && porcento(0.1) === '10%', 'os reais e a porcentagem');
ok(regimeDe('Simples Nacional') === 'simples' && regimeDe('SIMPLES NACIONAL') === 'simples' && regimeDe('MEI') === 'mei' && regimeDe('Lucro Presumido') === 'presumido' && regimeDe('Lucro Real') === 'real' && regimeDe('') === null && regimeDe('Imune') === null, 'o regime do cadastro');

console.log('Os períodos da reunião:');
const ids = l => l.map(p => p.id).join(' ');
ok(ids(periodosDe(HOJE)) === 'ano ano_passado m12 m6 m4 m3', 'em dezembro, depois do dia 20: o ano até novembro', ids(periodosDe(HOJE)));
ok(periodosDe(HOJE)[0].ate === '2026-11' && periodosDe('2026-12-20')[0].ate === '2026-10', 'o último mês fechado muda no dia 21');
ok(ids(periodosDe(HOJE, () => false)) === 'ano m12 m6 m4 m3', 'sem venda no ano passado, ele não é oferecido');
ok(periodoPadrao(HOJE).id === 'ano' && periodoPadrao('2027-01-25').rotulo === '2026, o ano inteiro', 'em dezembro e em janeiro, o ano');
ok(!ids(periodosDe('2027-01-25')).includes('m12'), 'com o ano inteiro na lista, os 12 meses não se repetem');
ok(periodoPadrao('2027-02-22').id === 'ano_passado' && periodoPadrao('2027-02-22', () => false).id === 'm12', 'no começo do ano, o ano que passou; sem venda nele, os 12 meses');
ok(periodoPadrao('2027-05-25').id === 'm12' && periodoPadrao('2027-07-22').id === 'ano', 'no meio do ano, os 12 meses; de junho em diante, o ano');
ok(mesesEntre('2026-01', '2026-03').join() === '2026-01,2026-02,2026-03' && !mesesEntre('2026-03', '2026-01').length && !mesesEntre('x', '2026-01').length, 'os meses entre dois');

// ---------- uma confeitaria do Simples, com dois anos de venda (o banco só tem de outubro de 2025 em diante) ----------
const VENDA = {};
let i = 0;
for (let c = '2024-10'; c <= '2026-11'; c = somaMes(c, 1)) VENDA[c] = 50000 + 1000 * (i++) + (c.endsWith('-12') ? 20000 : 0);
const doze = c => { let s = 0; for (let k = 1; k <= 12; k++) s += VENDA[somaMes(c, -k)] || 0; return s; };
const mes = (c, m = {}) => ({ competencia: c, codigo: 1, receita_simples: VENDA[c], receita_bruta: VENDA[c], rbt12: doze(c), meses_rbt12: 12, compras: Math.round(VENDA[c] * 0.4), servicos_tomados: 0,
  funcionarios_ativos: 4, admissoes: 0, desligamentos: 0, pro_labore: 1, salarios: 8000, decimo_terceiro: 0, pro_labore_valor: 1621, fgts: 640, inss_empresa: 0, inss_rat: 0, inss_terceiros: 0, ...m });
const MESES = mesesEntre('2025-10', '2026-11');
const mensal = MESES.map(c => mes(c, c === '2026-03' ? { funcionarios_ativos: 5, admissoes: 1 } : c > '2026-03' ? { funcionarios_ativos: c >= '2026-09' ? 4 : 5, desligamentos: c === '2026-09' ? 1 : 0 } : {}))
  .concat([{ competencia: '2026-12', codigo: 1, receita_bruta: 0, funcionarios_ativos: 4, compras: 0 }]);
const dia = (c, d) => `${c}-${String(d).padStart(2, '0')}`;
const das = (c, extra = {}) => { const p = Math.round(VENDA[c] * 0.08 * 100) / 100; return { numero_documento: 'D' + c, tipo_codigo: 9, tipo: 'DAS', periodo_apuracao: dia(c, 1), vencimento: dia(somaMes(c, 1), 20), arrecadado_em: dia(somaMes(c, 1), 18),
  receita: 'SIMPLES NACIONAL', referencia: null, valor_total: p, valor_principal: p, valor_multa: 0, valor_juros: 0, partes: [], ...extra }; };
const inss = c => ({ numero_documento: 'I' + c, tipo_codigo: 4, tipo: 'DARF', periodo_apuracao: dia(c, 1), vencimento: dia(somaMes(c, 1), 20), arrecadado_em: dia(somaMes(c, 1), 20), receita_codigo: '1082-01', receita: 'CP SEGURADOS - EMPREGADOS', valor_total: 900,
  partes: [{ receita_codigo: '1082-01', receita: 'CP SEGURADOS', principal: 600, multa: 0, juros: 0, valor_total: 600 }, { receita_codigo: '1099-01', receita: 'CP CONTRIBUINTE INDIVIDUAL', principal: 300, multa: 0, juros: 0, valor_total: 300 }] });
const guias = MESES.slice(0, -1).map(c => das(c)).concat(MESES.slice(0, -1).map(inss));
const pgdas = MESES.map(c => ({ competencia: c, transmitida_em: dia(somaMes(c, 1), 15) + 'T12:00:00+00:00', das_pago: c <= '2026-10', receita_mes: VENDA[c], receita_12_meses: doze(c) }));
const receita = { autorizacao: 'ativa', pendencias: [], situacao_fiscal_em: '2026-12-07', situacao_fiscal_pdf_em: '2026-12-07', pagamentos_desde: '2025-01-01', pagamentos_ate: '2026-12-21', pagamentos_em: '2026-12-22T11:30:00+00:00' };
const certificados = [{ id: 'c1', titular: 'CONFEITARIA', validade: '2027-08-10', acompanhar: true }];
const alvaras = [{ id: 'a1', tipo: 'Alvará de Localização (prefeitura)', vencimento: '2027-06-30', status: 'vigente' }, { id: 'a2', tipo: 'Alvará Sanitário', vencimento: '2027-01-15', status: 'vigente' }];
// o DAS em aberto, como a função das_em_aberto do banco devolve (a regra é conferida lá)
const emAberto = (abertos, mais = {}) => lerDas({ relatorio_em: '2026-12-07', abertos, fora: [], esperando: [], pagos_depois: [], ...mais });
const dados = { mensal, pgdas, guias, das: SEM_DAS, receita, certificados, alvaras, falhas: [] };
const conf = (extra = {}) => panorama({ empresa: 'Confeitaria Inventada', regime: 'Simples Nacional', hoje: HOJE, dados, ...extra });
const p = conf();

console.log('As vendas da confeitaria:');
const doAno = mesesEntre('2026-01', '2026-11'), soma = l => l.reduce((s, c) => s + VENDA[c], 0);
ok(p.titulo === TITULO && p.data === 'Dezembro de 2026' && p.periodo.texto === 'de janeiro a novembro de 2026' && p.periodo.titulo === 'Janeiro a novembro de 2026', 'o título, a data e o período', p.periodo);
ok(perto(p.vendas.total, soma(doAno)) && perto(p.vendas.media, soma(doAno) / 11) && p.vendas.meses.length === 11, 'o total e a média');
ok(p.vendas.melhor.c === '2026-11' && p.vendas.melhor.v === VENDA['2026-11'], 'o melhor mês');
const antes = soma(mesesEntre('2025-01', '2025-11'));
ok(p.vendas.comparacao && perto(p.vendas.comparacao.antes, antes, 1), 'o ano anterior: de janeiro a setembro pela receita de 12 meses, outubro e novembro direto', p.vendas.comparacao);
ok(p.vendas.comparacao.texto === `${porcento(soma(doAno) / antes - 1)} acima do mesmo período de 2025`, 'a comparação em palavras', p.vendas.comparacao.texto);
ok(p.vendas.meses.every(m => perto(m.ant, VENDA[somaMes(m.c, -12)], 1)), 'cada mês com o do ano anterior');
ok(textoDaVariacao(0.004, { a: 'ao total de 2025' }) === 'praticamente igual ao total de 2025' && textoDaVariacao(1.34, { o: 'o total de 2025' }) === '2,3 vezes o total de 2025' && textoDaVariacao(-0.12, { d: 'do total de 2025' }) === '12% abaixo do total de 2025', 'igual, o dobro e a queda');

console.log('A comparação só sai com todos os meses e a conta que fecha:');
const porMes = new Map(mensal.map(m => [m.competencia, m]));
const vendas = { de: c => VENDA[c] ?? null, escrita: c => (porMes.has(c) ? VENDA[c] ?? null : null), declarada: () => null };
ok(vendasDoAnoAnterior(doAno, vendas, porMes, '2025-10').size === 11, 'os 11 meses do ano anterior');
const torto = new Map(mensal.map(m => [m.competencia, m.competencia === '2026-11' ? { ...m, rbt12: m.rbt12 + 5000 } : m]));
ok(vendasDoAnoAnterior(doAno, vendas, torto, '2025-10').size === 2, 'a receita de 12 meses que não bate com a venda conhecida: só os meses diretos', vendasDoAnoAnterior(doAno, vendas, torto, '2025-10').size);
const semRbt = conf({ dados: { ...dados, mensal: mensal.map(m => ({ ...m, rbt12: null, meses_rbt12: null })) } });
ok(!semRbt.vendas.comparacao && semRbt.avisos.some(a => a.includes('a comparação ficou de fora')) && semRbt.vendas.meses.every(m => m.ant === undefined), 'sem a receita de 12 meses, sem comparação, com o aviso');
const comDecl = conf({ dados: { ...dados, mensal: mensal.map(m => ({ ...m, rbt12: null, meses_rbt12: null })), pgdas: Object.keys(VENDA).map(c => ({ competencia: c, transmitida_em: dia(somaMes(c, 1), 15), das_pago: true, receita_mes: VENDA[c] })) } });
ok(comDecl.vendas.comparacao && perto(comDecl.vendas.comparacao.antes, antes, 1), 'com a declaração do ano anterior, ela serve');

console.log('De cada R$ 100 vendidos:');
ok(emCem([1, 1, 1]).reduce((s, v) => s + v, 0) === 100 && emCem([1, 1, 1]).join() === '34,33,33' && emCem([0, 0]).join() === '0,0', 'os reais inteiros somam 100');
ok(p.cem && p.cem.partes.map(x => x.id).join() === 'compras,equipe,impostos,resto' && p.cem.partes.reduce((s, x) => s + x.reais, 0) === 100, 'as partes', p.cem && p.cem.partes.map(x => [x.id, x.reais]));
ok(p.cem.partes[0].reais === 40 && p.cem.partes[2].reais === 8, 'as compras e o Simples', p.cem.partes.map(x => x.reais));
const equipeAno = 11 * (8000 + 640 + 1621);
ok(p.cem.partes[1].reais === Math.round(equipeAno / soma(doAno) * 100), 'a equipe: a folha, o FGTS e o pró-labore', p.cem.partes[1]);
ok(p.cem.partes[3].nome === 'Demais despesas e resultado' && p.cem.nota.includes('estoque'), 'o resto e a nota das compras');
const muita = conf({ dados: { ...dados, mensal: mensal.map(m => ({ ...m, compras: m.receita_bruta * 1.1 })) } });
ok(!muita.cem && muita.avisos.some(a => a.includes('passam das vendas')) && !muita.imagens.some(x => x.id === 'cem'), 'as compras acima das vendas: a imagem fica de fora, com o aviso');
const semCompra = conf({ dados: { ...dados, mensal: mensal.map(m => (m.competencia === '2026-05' ? { ...m, compras: null } : m)) } });
ok(!semCompra.cem && semCompra.avisos.some(a => a.startsWith('As compras de maio de 2026')), 'o mês sem as compras: a imagem fica de fora');
const comServ = conf({ dados: { ...dados, mensal: mensal.map(m => ({ ...m, servicos_tomados: (m.receita_bruta || 0) * 0.05 })) } });
ok(comServ.cem.partes.map(x => x.id).join() === 'compras,servicos,equipe,impostos,resto', 'os serviços de terceiros, a partir de 2%');

console.log('Os impostos pagos:');
ok(p.impostos && p.impostos.grupos[0].id === 'simples' && p.impostos.grupos[1].id === 'folha', 'o Simples e a folha', p.impostos && p.impostos.grupos);
const pagosNoAno = mesesEntre('2025-12', '2026-10');
ok(perto(p.impostos.total, pagosNoAno.reduce((s, c) => s + Math.round(VENDA[c] * 8) / 100 + 900, 0), 0.02), 'pelo dia do pagamento: o de dezembro foi pago em janeiro', p.impostos.total);
ok(perto(p.impostos.grupos.reduce((s, g) => s + g.valor, 0), p.impostos.total, 0.001), 'os grupos somam o total');
ok(p.impostos.quando === 'de janeiro a novembro de 2026' && perto(p.impostos.aliquota, 0.08, 0.0001) && p.impostos.atraso.guias === 0, 'o período, a alíquota média e nenhuma em atraso', p.impostos);
const atraso = impostosPagos([das('2026-05', { valor_total: 110, valor_principal: 100, valor_multa: 8, valor_juros: 2 }), { ...inss('2026-05'), tipo_codigo: 4, valor_multa: 0, valor_juros: 3 }], '2026-01-01', '2026-11-30', 'simples');
ok(atraso.atraso.guias === 1 && atraso.atraso.valor === 10, 'em atraso é a guia com multa: os juros da quota do imposto não contam', atraso.atraso);
const parcela = { numero_documento: 'P1', tipo_codigo: 9, periodo_apuracao: '2026-05-31', vencimento: '2026-05-29', arrecadado_em: '2026-05-29', receita: 'SIMPLES NACIONAL', valor_total: 300, valor_multa: 20, valor_juros: 30, partes: [{ principal: 250, multa: 20, juros: 30, periodo_apuracao: '2024-01-01' }] };
const comParc = impostosPagos([das('2026-04'), parcela, { numero_documento: 'X', tipo_codigo: 4, arrecadado_em: '2026-06-10', receita_codigo: '1345', receita: 'MULTA ATRASO', valor_total: 200, partes: [] }, { numero_documento: 'Y', tipo_codigo: 4, arrecadado_em: '2026-06-10', receita_codigo: '9999', receita: null, valor_total: 50 }], '2026-01-01', '2026-11-30', 'simples');
ok(comParc.grupos.map(g => g.id).join() === 'simples,parcelamentos,multas,outros' && comParc.atraso.guias === 0, 'a parcela do parcelamento não é a guia do mês nem atraso; a multa de declaração à parte; o código desconhecido por último', comParc);
ok([...dasPorCompetencia([das('2026-04'), parcela])].length === 1, 'a parcela não entra na alíquota do mês');
ok([...dasPorCompetencia([das('2026-05', { valor_total: 330, valor_principal: 300, partes: [{ periodo_apuracao: '2026-04-01', principal: 100 }, { periodo_apuracao: '2026-05-01', principal: 200 }] })])].map(x => x.join('=')).join() === '2026-04=100,2026-05=200', 'a guia de dois meses, cada mês com o seu');
const ateNov = conf({ dados: { ...dados, receita: { ...receita, pagamentos_ate: '2026-11-19' } } });
ok(ateNov.impostos.quando === 'de 01/01/2026 a 19/11/2026' && ateNov.avisos.some(a => a.startsWith('As guias pagas estão no sistema')), 'lidas até o meio do mês: a imagem diz até quando', ateNov.impostos.quando);
const presumido = conf({ regime: 'Lucro Presumido' });
ok(!presumido.limite && presumido.impostos.aliquota === null && presumido.cem.partes.every(x => x.id !== 'impostos') && presumido.cem.partes.at(-1).nome.startsWith('Impostos, demais'), 'no Presumido, sem o limite e sem a alíquota do Simples');

console.log('O limite do Simples:');
const doze12 = soma(mesesEntre('2025-12', '2026-11'));
ok(p.limite && perto(p.limite.valor, doze12) && p.limite.ate === '2026-11' && p.limite.texto.includes('do limite anual do Simples Nacional'), 'os 12 meses até novembro', p.limite);
ok(p.limite.fracao < 0.8 && !p.passos.some(x => x.texto.includes('limite')), 'longe do limite, sem passo');
const grande = conf({ dados: { ...dados, mensal: mensal.map(m => ({ ...m, receita_simples: (m.receita_simples || 0) * 6 || null, receita_bruta: (m.receita_bruta || 0) * 6, rbt12: m.rbt12 ? m.rbt12 * 6 : null })), pgdas: [] } });
ok(grande.limite.fracao > 0.8 && grande.passos.some(x => x.quando === 'Todo mês') && grande.avisos.some(a => a.includes('empresas dos mesmos sócios')), 'perto do limite: o passo e o aviso', grande.limite);

console.log('A equipe:');
ok(p.equipe && p.equipe.inicio.c === '2025-12' && p.equipe.inicio.n === 4 && p.equipe.fim.c === '2026-11' && p.equipe.fim.n === 4, 'do mês antes do período até o fim dele', p.equipe);
ok(p.equipe.admissoes === 1 && p.equipe.desligamentos === 1 && perto(p.equipe.media, 8640) && perto(p.equipe.proLabore, 1621) && p.equipe.socios === 1, 'as admissões, os desligamentos e o custo do mês', p.equipe);
const semGente = conf({ dados: { ...dados, mensal: mensal.map(m => ({ ...m, funcionarios_ativos: 0, admissoes: 0, desligamentos: 0, salarios: 0, fgts: 0 })) } });
ok(!semGente.equipe && !semGente.imagens.some(x => x.id === 'equipe') && semGente.cem.partes.some(x => x.id === 'equipe'), 'sem funcionário, sem a imagem da equipe (o pró-labore segue nos R$ 100)');

console.log('A situação e os próximos passos:');
const linha = (q, id) => q.situacao.find(l => l.id === id);
ok(linha(p, 'pgdas').texto === 'Declarações mensais do Simples entregues até novembro de 2026', 'as declarações entregues', p.situacao);
ok(linha(p, 'das').estado === 'ok' && linha(p, 'das').texto === 'Guias do Simples pagas até outubro de 2026', 'a de novembro, vencida na véspera da última leitura, não aparece como em aberto', linha(p, 'das'));
ok(linha(p, 'receita').estado === 'ok' && linha(p, 'receita').texto.includes('07/12/2026'), 'sem pendência na Receita, com o dia do relatório');
ok(linha(p, 'certificado').texto === 'Certificado digital válido até 10/08/2027', 'o certificado, sem o nome do titular');
ok(linha(p, 'alv:a2').estado === 'atencao' && linha(p, 'alv:a2').texto === 'Alvará sanitário: vence em 15/01/2027' && linha(p, 'alvaras').texto === 'Alvará de localização: válido até 30/06/2027', 'o alvará que vence logo e o em dia', p.situacao);
ok(p.situacao.map(l => l.estado).join() === 'ok,ok,ok,ok,ok,atencao', 'o que está em dia primeiro');
ok(p.passos.length === 1 && p.passos[0].quando === 'Até 15/01/2027' && p.passos[0].texto === 'Renovar o alvará sanitário', 'o passo do alvará', p.passos);
const problemas = conf({ dados: { ...dados,
  pgdas: pgdas.filter(x => x.competencia !== '2026-04').map(x => (x.competencia === '2026-08' ? { ...x, das_pago: false } : x)), guias: guias.filter(g => g.numero_documento !== 'D2026-08'), das: emAberto([{ c: '2026-08', v: 5230.4 }]),
  receita: { ...receita, pendencias: [{ orgao: 'PGFN', titulo: 'Débito inscrito' }, { orgao: 'Receita', titulo: 'Omissão de DCTFWeb' }] }, certificados: [{ id: 'c9', validade: '2026-12-01', acompanhar: true }], alvaras: [{ id: 'b', tipo: 'Alvará dos Bombeiros (PPCI)', vencimento: '2026-11-01', status: 'vigente' }, { id: 'e', tipo: 'Alvará Ambiental', status: 'encaminhado' }] } });
ok(!linha(problemas, 'pgdas') && problemas.avisos.some(a => a.includes('falta a declaração do Simples de abril de 2026')), 'a declaração que falta vira aviso, nunca linha da imagem', problemas.avisos);
ok(linha(problemas, 'das').texto === 'Guias do Simples em aberto na consulta à Receita: agosto de 2026' && problemas.avisos.includes('O DAS em aberto é o do relatório de situação fiscal de 07/12/2026, R$ 5.230 com a multa e os juros até aquele dia: confira se o cliente não pagou depois.'), 'a guia em aberto; o valor e o dia do relatório ficam no aviso', problemas.avisos);
ok(linha(problemas, 'receita').texto.startsWith('2 pontos a regularizar') && problemas.avisos.some(a => a.includes('Débito inscrito')) && !JSON.stringify(problemas.situacao).includes('DCTFWeb'), 'as pendências: o número na imagem, os títulos só no aviso');
ok(linha(problemas, 'cert:c9').texto === 'Certificado digital vencido em 01/12/2026' && linha(problemas, 'alv:b').texto === 'Alvará dos Bombeiros: vencido em 01/11/2026' && linha(problemas, 'alv:e').estado === 'andamento', 'o vencido e o encaminhado', problemas.situacao);
ok(problemas.passos.map(x => x.texto).join(' | ') === 'Regularizar as guias do Simples em aberto | Regularizar os pontos do relatório da Receita Federal | Renovar o certificado digital | Renovar o alvará dos Bombeiros', 'os passos, na ordem', problemas.passos);
// quanto está em aberto (22/12/2026): da leitura do mesmo relatório, com o aviso de conferir; o de outro dia não entra
{
  const pend = { ...receita, pendencias: [{ orgao: 'Receita', titulo: 'Débito (SIEF)' }] }, com = d => conf({ dados: { ...dados, receita: pend, debitos: d } });
  const lido = com({ relatorio_em: '2026-12-07', em_aberto: '18908.23', sem_valor: 0 }), comDivida = com({ relatorio_em: '2026-12-07', em_aberto: '18908.23', sem_valor: 2 });
  ok(linha(lido, 'receita').texto === '1 ponto a regularizar na Receita Federal ou na Procuradoria (PGFN), com R$ 18.908 em aberto, pelo relatório de 07/12/2026' && lido.avisos.some(a => a.startsWith('O valor em aberto na Receita é o do relatório de 07/12/2026')), 'o valor em aberto na linha da Receita, com o aviso', linha(lido, 'receita'));
  ok(linha(comDivida, 'receita').texto === '1 ponto a regularizar na Receita Federal ou na Procuradoria (PGFN), com R$ 18.908 em aberto, fora o que o relatório traz sem valor, pelo relatório de 07/12/2026', 'com a dívida ativa, que vem sem valor, a frase diz que o número não é tudo', linha(comDivida, 'receita'));
  ok([null, { relatorio_em: '2026-11-05', em_aberto: '500' }, { relatorio_em: '2026-12-07', em_aberto: '0.00' }].every(d => { const q = com(d); return linha(q, 'receita').texto === '1 ponto a regularizar na Receita Federal ou na Procuradoria (PGFN), pelo relatório de 07/12/2026' && !q.avisos.some(a => a.includes('O valor em aberto')); }), 'sem a leitura, de outro dia ou zerado: a linha sem o valor');
}
// o mês que o PGDAS mostra sem pagar e o relatório não traz em aberto foi pago depois ou está num parcelamento
const semAgosto = { pgdas: pgdas.map(x => (x.competencia === '2026-08' ? { ...x, das_pago: false } : x)), guias: guias.filter(g => g.numero_documento !== 'D2026-08') };
const parcelado = conf({ dados: { ...dados, ...semAgosto, das: emAberto([], { fora: ['2026-08'] }), receita: { ...receita, pendencias: [{ orgao: 'Receita', titulo: 'Omissão de DCTFWeb' }] } } });
ok(!linha(parcelado, 'das') && parcelado.avisos.some(a => a.startsWith('O DAS de agosto de 2026 aparece sem pagar na consulta, mas o relatório')) && !parcelado.passos.some(x => /guias/.test(x.texto)), 'fora do relatório: nem em aberto nem "pagas até", só o aviso', parcelado.avisos);
const semRelatorio = conf({ dados: { ...dados, ...semAgosto, das: emAberto([{ c: '2026-08', v: null }], { relatorio_em: null }), receita: { ...receita, situacao_fiscal_em: '2026-10-01' } } });
ok(linha(semRelatorio, 'das').estado === 'atencao' && !semRelatorio.avisos.some(a => a.startsWith('O DAS em aberto é o do relatório')) && semRelatorio.avisos.includes('O DAS de agosto de 2026 aparece sem pagar na consulta do PGDAS: confira se o cliente não pagou depois.'), 'sem relatório recente, conta como em aberto, sem o valor', semRelatorio.avisos);
const venceuDepois = conf({ dados: { ...dados, pgdas: pgdas.map(x => (x.competencia === '2026-10' ? { ...x, das_pago: false } : x)), guias: guias.filter(g => g.numero_documento !== 'D2026-10'), das: emAberto([{ c: '2026-10', v: null }], { relatorio_em: '2026-11-10' }), receita: { ...receita, situacao_fiscal_em: '2026-11-10', situacao_fiscal_pdf_em: '2026-11-10' } } });
ok(linha(venceuDepois, 'das').texto === 'Guias do Simples em aberto na consulta à Receita: outubro de 2026', 'o que venceu depois do relatório conta sempre', linha(venceuDepois, 'das'));
// a declaração retificada depois do pagamento: o PGDAS diz "pago", e o relatório traz a diferença de cada mês
const retificada = conf({ dados: { ...dados, das: emAberto(mesesEntre('2025-11', '2026-02').map(c => ({ c, v: 1000, parte: true }))) } });
ok(linha(retificada, 'das').texto === 'Guias do Simples pagas em parte, com diferença em aberto: novembro de 2025 a fevereiro de 2026' && retificada.avisos.some(a => a.startsWith('Uma parte do DAS de novembro de 2025 a fevereiro de 2026 já foi paga')) && retificada.passos.some(x => x.texto === 'Regularizar as guias do Simples em aberto'), 'as pagas em parte são ditas como são', [linha(retificada, 'das'), retificada.avisos]);
const semDas = conf({ dados: { ...dados, das: null, falhas: ['das'] } });
ok(!linha(semDas, 'das') && semDas.avisos.some(a => a.includes('o DAS em aberto')), 'a leitura do DAS que falha: nada sobre as guias na imagem, nunca "pagas até", com o aviso', semDas.avisos);
const velho = conf({ dados: { ...dados, receita: { ...receita, situacao_fiscal_em: '2026-10-01' } } });
ok(!linha(velho, 'receita') && velho.avisos.some(a => a.includes('mais de 45 dias')), 'o relatório antigo não vale');
const pdfNovo = conf({ dados: { ...dados, receita: { ...receita, situacao_fiscal_pdf_em: '2026-12-15' } } });
ok(!linha(pdfNovo, 'receita') && pdfNovo.avisos.some(a => a.includes('15/12/2026')), 'o PDF mais novo que não foi lido também não');
const editado = conf({ linhas: { receita: false, 'alv:a2': false }, passos: 'Até 15/01/2027: renovar o alvará\nem janeiro: definir o pró-labore de 2027\nConversar sobre as férias' });
ok(!linha(editado, 'receita') && editado.todasAsLinhas.some(l => l.id === 'receita') && editado.situacao.length === p.situacao.length - 2, 'a linha desmarcada sai da imagem e fica na janela');
ok(editado.passos.map(x => x.quando + '>' + x.texto).join('|') === 'Até 15/01/2027>Renovar o alvará|Em janeiro>Definir o pró-labore de 2027|>Conversar sobre as férias', 'os passos escritos na janela', editado.passos);
ok(textoDosPassos(p.sugeridos) === 'Até 15/01/2027: Renovar o alvará sanitário' && lerPassos(textoDosPassos(problemas.sugeridos)).length === problemas.sugeridos.length && !lerPassos(' \n ').length, 'os sugeridos vão pra caixa e voltam');

console.log('O que fica de fora e os avisos:');
const semEquipe = conf({ incluir: { equipe: false, cem: false } });
ok(semEquipe.imagens.map(x => x.id).join() === 'vendas,impostos,situacao' && semEquipe.disponiveis.length === 5, 'as imagens desmarcadas');
const nova = conf({ dados: { ...dados, mensal: mensal.map(m => (m.competencia < '2026-08' ? { competencia: m.competencia, codigo: 1, receita_bruta: 0, compras: 0, funcionarios_ativos: 0 } : { ...m, rbt12: null, meses_rbt12: 3 })), pgdas: [], guias: [] } });
ok(nova.periodo.texto === 'de agosto a novembro de 2026' && nova.vendas.meses.length === 4 && nova.avisos.some(a => a.startsWith('Sem venda no sistema em janeiro a julho de 2026')), 'a empresa que chegou em agosto começa em agosto', [nova.periodo.texto, nova.avisos]);
ok(nova.equipe.inicio.c === '2026-08', 'a equipe dela começa no primeiro mês');
const veio = conf({ dados: { ...dados, mensal: mensal.map(m => (m.competencia < '2026-08' ? { competencia: m.competencia, codigo: 1, receita_bruta: 0, compras: 0 } : m)) } });
ok(veio.vendas.meses.length === 11 && veio.avisos.some(a => a.startsWith('As compras e a equipe estão no sistema desde agosto de 2026')) && veio.cem.de === '2026-08', 'a que veio de outro escritório, com as declarações do ano: as vendas do ano, as compras desde agosto', [veio.cem && veio.cem.de, veio.avisos]);
const filial = conf({ dados: { ...dados, mensal: mensal.map(m => ({ ...m, receita_bruta: (m.receita_bruta || 0) * 0.6 })) } });
ok(!filial.cem && filial.equipe.fracao === null && filial.avisos.some(a => a.startsWith('A empresa tem filial')), 'com filial, sem os R$ 100 e sem a equipe em % das vendas');
const falta = conf({ dados: { ...dados, mensal: mensal.filter(m => m.competencia <= '2026-10'), pgdas: pgdas.filter(x => x.competencia <= '2026-10') } });
ok(falta.periodo.texto === 'de janeiro a outubro de 2026' && falta.avisos.some(a => a === 'As vendas de novembro de 2026 não estão no sistema: o panorama vai até outubro de 2026.'), 'o mês que ainda não foi lido não conta como zero', falta.avisos);
const zero = conf({ dados: { ...dados, mensal: mensal.map(m => (m.competencia === '2026-06' ? { ...m, receita_simples: 0, receita_bruta: 0 } : m)), pgdas: pgdas.filter(x => x.competencia !== '2026-06') } });
ok(zero.avisos.some(a => a.startsWith('Nenhuma venda em junho de 2026')) && zero.vendas.meses.length === 11, 'o mês zerado no meio fica, com o aviso');
const ate27 = conf({ dados: { ...dados, receita: { ...receita, pagamentos_ate: '2026-11-27' } } }), ate15 = conf({ dados: { ...dados, receita: { ...receita, pagamentos_ate: '2026-11-15' } } });
ok(ate27.impostos.quando === 'de 01/01/2026 a 27/11/2026' && !ate27.avisos.some(a => a.startsWith('As guias pagas estão')) && ate15.avisos.some(a => a.startsWith('As guias pagas estão no sistema de 01/01/2025 a 15/11/2026')), 'as guias lidas até depois do dia 20: a imagem diz até que dia, sem aviso', [ate27.impostos.quando, ate27.avisos]);
const dobrou = conf({ dados: { ...dados, pgdas: [], mensal: mensal.map(m => (m.competencia >= '2026-01' && m.receita_simples ? { ...m, receita_simples: m.receita_simples * 2, receita_bruta: m.receita_bruta * 2, rbt12: doze(m.competencia) + mesesEntre('2026-01', somaMes(m.competencia, -1)).reduce((t, c) => t + (VENDA[c] || 0), 0) } : m)) } });
ok(dobrou.vendas.comparacao && dobrou.vendas.comparacao.variacao > 0.5 && dobrou.avisos.some(a => /^As vendas subiram \d+% em relação ao ano anterior: confira/.test(a)), 'a variação de metade ou mais pede pra conferir', dobrou.avisos);
const equipeGrande = conf({ dados: { ...dados, mensal: mensal.map(m => ({ ...m, salarios: 900000 })) } });
ok(equipeGrande.equipe.fracao === null && equipeGrande.avisos.some(a => a.startsWith('A equipe custou mais que as vendas')), 'a equipe que passa das vendas: sem a comparação na imagem', equipeGrande.avisos);
const difere = conf({ dados: { ...dados, pgdas: pgdas.map(x => (x.competencia === '2026-02' ? { ...x, receita_mes: x.receita_mes + 500 } : x)) } });
ok(difere.avisos.some(a => a.includes('são diferentes em fevereiro de 2026')), 'a declaração diferente da venda');
const comFalha = conf({ dados: { ...dados, guias: [], receita: null, falhas: ['guias', 'receita'] } });
ok(comFalha.avisos[0] === 'Não consegui ler as guias pagas e a situação fiscal agora: o que depende disso ficou de fora.' && !comFalha.impostos?.total && !linha(comFalha, 'receita'), 'a leitura que falha', comFalha.avisos[0]);
const mei = conf({ regime: 'MEI', dados: { mensal: [], pgdas: [], guias: [das('2026-03', { valor_total: 80, valor_principal: 80 })], receita, certificados: [], alvaras: [], falhas: [] } });
ok(mei && !mei.vendas && mei.impostos.grupos[0].nome === 'Guia mensal do MEI' && mei.imagens.map(x => x.id).join() === 'impostos,situacao' && mei.periodo.texto === 'de janeiro a novembro de 2026', 'o MEI sem venda no sistema: os impostos e a situação', mei && mei.imagens);
const meiDeve = conf({ regime: 'MEI', dados: { mensal: [], pgdas: [], guias: [das('2026-03', { valor_total: 80, valor_principal: 80 })], das: emAberto([{ c: '2025-10', v: 109 }, { c: '2025-11', v: 110 }]), receita, certificados: [], alvaras: [], falhas: [] } });
ok(linha(meiDeve, 'das').texto === 'Guias do MEI em aberto na consulta à Receita: outubro e novembro de 2025' && meiDeve.passos.some(x => x.texto === 'Regularizar as guias do MEI em aberto') && !linha(mei, 'das'), 'o DAS do MEI em aberto também aparece', linha(meiDeve, 'das'));
ok(panorama({ hoje: HOJE, dados: { mensal: [], pgdas: [], guias: [], receita: null, certificados: [], alvaras: [] } }) === null, 'sem nada, sem panorama');
ok(panorama({ hoje: 'x', dados: {} }) === null, 'sem o dia, nada');

console.log('A mensagem e os arquivos:');
const msg = mensagemDoPanorama(p, { cliente: 'MARIA DA SILVA', quem: 'Samuel' });
ok(msg.startsWith('Oi, Maria! Tudo bem? Aqui é o Samuel, da Macedo & Reis Contabilidade.\n\nSeparei o panorama da Confeitaria Inventada de janeiro a novembro de 2026: R$ ') && msg.includes('Nas 5 imagens: as vendas mês a mês, para onde vai cada R$ 100 vendidos, os impostos pagos, a equipe e a situação e os próximos passos.') && msg.endsWith('Qualquer dúvida, me chama por aqui!'), 'a mensagem', msg);
ok(mensagemDoPanorama(mei).includes('Nas 2 imagens: os impostos pagos e a situação e os próximos passos.') && mensagemDoPanorama(null) === '', 'sem as vendas, e sem nada');
ok(nomeDoArquivo(p, 0, 5) === 'Panorama da empresa - Confeitaria Inventada (1 de 5).png' && nomeDoArquivo(p, 0, 1) === 'Panorama da empresa - Confeitaria Inventada.png' && nomeDoPdf({ empresa: 'A/B: "C"' }) === 'Panorama da empresa - A B C.pdf', 'os nomes dos arquivos', nomeDoPdf({ empresa: 'A/B: "C"' }));

console.log('O tom das imagens é formal, e nada do sistema aparece nelas:');
const daImagem = q => JSON.stringify([q.titulo, q.data, q.periodo.titulo, q.vendas && [q.vendas.comparacao && q.vendas.comparacao.texto], q.cem && [q.cem.partes.map(x => [x.nome, x.detalhe]), q.cem.nota],
  q.impostos && [q.impostos.quando, q.impostos.nota, (q.impostos.grupos || []).map(g => g.nome)], q.limite && q.limite.texto, q.trabalho && [q.trabalho.quando, q.trabalho.linhas.map(l => [l.nome, l.detalhe])], q.situacao.map(l => l.texto), q.sugeridos, q.disponiveis]);
for (const [nome, q] of Object.entries({ confeitaria: p, problemas, retificada, presumido, grande, nova, mei, meiDeve })) {
  const t = daImagem(q);
  ok(!/(^|[^\p{L}])(pra|pro|pras|pros|você|vocês|a gente|DAS|PGDAS|Domínio|ponte|vigia|RBT12)([^\p{L}]|$)/u.test(t) && !t.includes('!'), nome, (t.match(/(^|[^\p{L}])(pra|pro|pras|pros|você|vocês|a gente|DAS|PGDAS|Domínio|ponte|vigia|RBT12)([^\p{L}]|$)/u) || [])[0]);
}

console.log('O trabalho do escritório:');
// 100 notas de saída e 20 de entrada por mês, 50 lançamentos por mês; a contabilidade feita até agosto
const comNotas = mensal.map(m => (m.competencia > '2026-11' ? m : { ...m, notas_saida: 100, notas_entrada: 20, lancamentos: 50 }));
const controle = (ate, extra = {}) => ({ faz: true, inicio: '2025-01', fim: null, meses: mesesEntre('2025-01', ate).map(c => ({ competencia: c, situacao: 'feita', feita_em: null })), ...extra });
const doEsc = (extra = {}, opc = {}) => panorama({ empresa: 'Confeitaria Inventada', regime: 'Simples Nacional', hoje: HOJE, dados: { ...dados, mensal: comNotas, carteira: { entrada: '2020-05-11' }, contabil: controle('2026-08'), ...extra }, ...opc });
{
  const q = doEsc(), t = q.trabalho, l = id => (t.linhas.find(x => x.id === id) || {});
  ok(q.imagens.map(x => x.id).join() === 'vendas,cem,impostos,equipe,trabalho,situacao' && q.imagens[4].titulo === 'O trabalho do escritório', 'a imagem entra depois da equipe', q.imagens.map(x => x.id));
  ok(t.quando === 'de janeiro a novembro de 2026', 'no período da reunião', t.quando);
  ok(l('notas').valor === 11 * 120 && l('notas').nome === 'notas fiscais escrituradas' && l('notas').detalhe === '1.100 de saída e 220 de entrada', 'as notas dos 11 meses: 11 × (100 + 20)', l('notas'));
  ok(l('lancamentos').valor === 8 * 50 && l('lancamentos').detalhe === 'Na contabilidade feita até agosto de 2026', 'os lançamentos só até o mês feito: 8 × 50', l('lancamentos'));
  ok(l('folhas').valor === 11 && l('folhas').detalhe === 'Com 1 admissão, 1 desligamento e o pró-labore', 'as folhas do ano, com quem entrou e quem saiu', l('folhas'));
  ok(l('declaracoes').valor === 11 && l('declaracoes').detalhe === 'Todas dentro do prazo', 'as declarações entregues no dia 15, todas no prazo', l('declaracoes'));
  ok(l('documentos').valor === 3 && l('documentos').nome === 'vencimentos acompanhados' && l('documentos').detalhe === 'O certificado digital e 2 alvarás', 'os documentos acompanhados', l('documentos'));
  ok(!q.avisos.some(a => /trabalho do escritório/.test(a)), 'sem nada a conferir nela');
  ok(/a equipe, o trabalho do escritório e a situação/.test(mensagemDoPanorama(q)), 'a mensagem fala dela', mensagemDoPanorama(q));
  ok(!/(^|[^\p{L}])(pra|pro|você|DAS|PGDAS|Domínio|ponte|vigia)([^\p{L}]|$)/u.test(daImagem(q)) && /escrituradas/.test(daImagem(q)), 'e o tom dela é formal também');
}
{
  // a declaração de março, entregue em 21/04 (o prazo foi 20/04); a de novembro às 23h de 21/12 em Brasília (o dia 20 foi domingo)
  const pg = pgdas.map(x => (x.competencia === '2026-03' ? { ...x, transmitida_em: '2026-04-22T01:30:00+00:00' } : x));
  ok(doEsc({ pgdas: pg }).trabalho.linhas.find(x => x.id === 'declaracoes').detalhe === '', 'com uma fora do prazo, não diz nada do prazo');
  const nov = pgdas.map(x => (x.competencia === '2026-11' ? { ...x, transmitida_em: '2026-12-22T02:00:00+00:00' } : x));
  ok(doEsc({ pgdas: nov }).trabalho.linhas.find(x => x.id === 'declaracoes').detalhe === 'Todas dentro do prazo', 'o dia é o de Brasília, e o prazo, o do dia útil');
  const saiu = doEsc({ contabil: controle('2025-10') });
  ok(!saiu.trabalho.linhas.some(x => x.id === 'lancamentos') && saiu.avisos.some(a => /não está marcada como feita no Controle das contabilidades/.test(a)), 'a contabilidade parada antes do período: sem os lançamentos, com o aviso');
  ok(!doEsc({ contabil: controle('2026-08', { faz: false }) }).trabalho.linhas.some(x => x.id === 'lancamentos') && !doEsc({ contabil: null }).avisos.some(a => /Controle das contabilidades/.test(a)), 'a contabilidade que não é do escritório: sem eles e sem aviso');
  const nova = doEsc({ carteira: { entrada: '2026-06-15' } });
  ok(nova.trabalho.quando === 'de junho a novembro de 2026' && nova.trabalho.linhas.find(x => x.id === 'notas').valor === 6 * 120 && nova.avisos.some(a => /entrou na carteira em junho de 2026/.test(a)), 'quem entrou em junho: só o trabalho desde junho, com o aviso', nova.trabalho.quando);
  ok(doEsc({ carteira: null }).trabalho === null && doEsc({ carteira: null, falhas: ['carteira'] }).avisos.some(a => /a entrada na carteira/.test(a)), 'sem a entrada na carteira, sem a imagem; a leitura que falha avisa');
  const socio = doEsc({ mensal: comNotas.map(m => ({ ...m, salarios: 0, funcionarios_ativos: 0, admissoes: 0, desligamentos: 0 })) }).trabalho.linhas;
  ok(!socio.some(x => x.id === 'folhas') && socio.find(x => x.id === 'prolabore').valor === 11 && socio.find(x => x.id === 'prolabore').nome === 'cálculos do pró-labore', 'sem funcionário, os cálculos do pró-labore');
  const pouco = panorama({ empresa: 'X', regime: 'MEI', hoje: HOJE, dados: { mensal: [{ competencia: '2026-10', codigo: 1, receita_bruta: 900, notas_saida: 2 }], pgdas: [], guias: [], receita: null, certificados: [], alvaras: [], carteira: { entrada: '2024-01-02' }, contabil: null, falhas: [] } });
  ok(pouco && pouco.trabalho === null, 'uma linha só não faz a imagem');
  const um = doEsc({ certificados: [], alvaras: [alvaras[0]], pgdas: [] }, { periodo: { id: 'x', de: '2026-11', ate: '2026-11' } }).trabalho.linhas;
  ok(um.find(x => x.id === 'folhas').nome === 'folha de pagamento calculada' && um.find(x => x.id === 'documentos').nome === 'vencimento acompanhado' && um.find(x => x.id === 'documentos').detalhe === 'O alvará de localização', 'no singular, com um mês só', um.map(x => x.nome + ' | ' + x.detalhe));
  ok(um.find(x => x.id === 'documentos').certificados === 0 && um.find(x => x.id === 'documentos').alvaras === 1, 'e o desenho sabe o que há em cada documento');
}

console.log('As notas que o escritório emite pela empresa (22/12/2026):');
{
  const fez = (dia, descricao, status = 'lancado') => ({ id: dia + descricao, descricao, status, executado_em: dia, criado_em: dia + 'T15:00:00Z', atualizado_em: dia + 'T20:00:00Z' });
  const l = (q, id = 'emitidas') => q.trabalho.linhas.find(x => x.id === id);
  const q = doEsc({ emitidas: [fez('2026-10-06', '2 EMISSÕES DE NOTAS FISCAIS'), fez('2026-11-20', 'EMISSÃO DE NOTA FISCAL'), fez('2026-11-25', 'RECÁLCULO DE GUIA'), fez('2026-12-02', '5 EMISSÕES DE NOTAS FISCAIS')] });
  ok(l(q).valor === 3 && l(q).nome === 'notas fiscais emitidas pelo escritório' && l(q).detalhe === 'Desde outubro de 2026', 'as do período, desde que o sistema registra; o recálculo e a de dezembro ficam fora', l(q));
  ok(q.trabalho.linhas.map(x => x.id).slice(0, 2).join() === 'notas,emitidas', 'logo depois das escrituradas', q.trabalho.linhas.map(x => x.id));
  const poucas = mensal.map(m => ({ ...m, notas_saida: m.competencia === '2026-10' ? 2 : 1, notas_entrada: 20, lancamentos: 50 }));
  ok(l(doEsc({ mensal: poucas, emitidas: [fez('2026-10-06', '2 EMISSÕES DE NOTAS FISCAIS'), fez('2026-11-20', 'EMISSÃO DE NOTA FISCAL')] })).detalhe === 'Todas as da empresa, desde outubro de 2026', 'quando são todas as da empresa, a imagem diz');
  ok(!l(doEsc({ emitidas: [fez('2026-10-06', 'EMISSÃO DE NOTA FISCAL')] })) && !l(doEsc({ emitidas: [] })) && !l(doEsc({ emitidas: null })) && !l(doEsc({ emitidas: [fez('2026-10-06', '3 EMISSÕES DE NOTAS FISCAIS', 'descartado')] })), 'uma só, nenhuma ou descartada: sem a prateleira');
  ok(!/(^|[^\p{L}])(pra|pro|você|DAS|PGDAS|Domínio|ponte|vigia)([^\p{L}]|$)/u.test(daImagem(q)), 'e o tom dela é formal');
  const falhou = doEsc({ emitidas: null, falhas: ['emitidas'] });
  ok(!l(falhou) && falhou.avisos.some(a => a.includes('as notas que o escritório emitiu')), 'a leitura que falha avisa quem monta', falhou.avisos[0]);
}

console.log('O que o desenho escreve também é formal, e as peças dele:');
const { readFileSync } = await import('node:fs');
const { figurasDaEquipe, curtinho, PINTORES, MAX_FIGURAS } = await import('../assets/js/panorama-imagem.js');
{
  const fonte = readFileSync(new URL('../assets/js/panorama-imagem.js', import.meta.url), 'utf8');
  const informal = /(^|[^\p{L}])(pra|pro|pras|pros|você|vocês|a gente|DAS|PGDAS|Domínio|ponte|vigia)([^\p{L}]|$)/u;
  const literais = [...fonte.matchAll(/'((?:[^'\\\n]|\\.)*)'|`((?:[^`\\]|\\.)*)`/g)].map(m => m[1] ?? m[2]).filter(t => informal.test(t));
  ok(literais.length === 0, 'nenhum texto do desenho com "pra", "pro", "você" ou palavra do sistema', literais);
}
ok(p.imagens.every(i => PINTORES[i.id]) && Object.keys(PINTORES).length === 7, 'um desenho pra cada imagem');
ok([[1, 1, 1], [30, 1, 30], [31, 2, 16], [41, 2, 21], [140, 5, 28], [900, 50, 18]].every(([n, cada, figuras]) => { const x = figurasDaEquipe(n); return x.cada === cada && x.figuras === figuras && x.figuras <= MAX_FIGURAS; }), 'a equipe grande: cada figura representa mais de uma pessoa', figurasDaEquipe(31));
ok(curtinho(92000) === '92 mil' && curtinho(1250000) === '1,25 mi' && curtinho(0) === '0', 'o valor curto da tabela dos meses', [curtinho(92000), curtinho(1250000), curtinho(0), curtinho(450)]);

console.log('Os nomes dos documentos no meio da frase:');
ok(nomeCorrido('Alvará de Localização') === 'Alvará de localização' && nomeCorrido('Licença Ambiental') === 'Licença ambiental' && nomeCorrido('Alvará dos Bombeiros') === 'Alvará dos Bombeiros' && nomeCorrido('Alvará AVCB') === 'Alvará AVCB', 'o tipo em minúscula, a sigla e os Bombeiros como são');
ok(nomeCorrido('LICENÇA SANITÁRIA DE EXEMPLO') === 'Licença sanitária de exemplo' && comArtigo(nomeCorrido('LICENÇA SANITÁRIA DE EXEMPLO')) === 'a licença sanitária de exemplo' && nomeCorrido('AVCB') === 'AVCB', 'o digitado em maiúsculas');
ok(comArtigo('Alvará sanitário') === 'o alvará sanitário' && comArtigo('Licença ambiental') === 'a licença ambiental' && comArtigo('Inscrição municipal') === 'a inscrição municipal' && comArtigo('AVCB') === 'o AVCB', 'o artigo de cada um');

console.log('A leitura (lerPanorama), com um banco de mentira:');
{
  const { lerPanorama } = await import('../assets/js/panorama-janela.js');
  const funcoes = [];
  const banco = (tabelas, falha = {}) => {
    const pedidos = [];
    const q = t => {
      const o = { t, eq: null };
      pedidos.push(o);
      const c = { select: cols => { o.cols = cols; return c; }, eq: (k, v) => { o.eq = o.eq || k + '=' + v; return c; }, order: () => c, limit: n => { o.limite = n; return c; }, range: (de, ate) => { o.range = [de, ate]; return c; },
        then: (ok, nao) => (falha[t] === 'rejeita' ? Promise.reject(new Error('rede')) : Promise.resolve(falha[t] ? { data: null, error: { message: 'x' } } : { data: (tabelas[t] || []).slice(...(o.range ? [o.range[0], o.range[1] + 1] : [])), error: null })).then(ok, nao) };
      return c;
    };
    const s = { from: q, pedidos, rpc: async (nome, args) => { funcoes.push([nome, args]); return falha[nome] ? { data: null, error: { message: 'x' } } : { data: tabelas[nome] || [], error: null }; } };
    s.todasLinhas = async montar => { const tudo = []; for (let i = 0; ; i += 1000) { const { data, error } = await montar().range(i, i + 999); if (error) return { data: tudo, error }; tudo.push(...data); if (data.length < 1000) return { data: tudo, error: null }; } };
    return s;
  };
  const tab = { dominio_mensal: mensal, receita_pgdas: pgdas, receita_pagamentos: Array.from({ length: 1203 }, (_, i) => ({ numero_documento: 'N' + i })), receita_empresas: [receita], certificados_digitais: certificados, alvaras,
    carteira_info: [{ entrada: '2020-05-11' }], contabil_empresas: [{ faz: true, inicio: '2025-01', fim: null }], contabil_meses: [{ competencia: '2025-01', situacao: 'feita', feita_em: null }],
    cliente_obrigacoes: [{ obrigacao_id: 'o1', ativo: true }, { obrigacao_id: 'o2', ativo: false }, { obrigacao_id: 'o3', ativo: true }],
    obrigacoes_fiscais: [{ id: 'o1', nome: 'PGDAS', meses_vencimento: [1, 2], ativo: true }, { id: 'o2', nome: 'DEFIS', meses_vencimento: [3], ativo: true }, { id: 'o3', nome: 'ANTIGA', meses_vencimento: [3], ativo: false }],
    das_em_aberto: [{ cliente_id: 'c1', relatorio_em: '2026-12-07', abertos: [{ c: '2026-08', v: 100 }] }] };
  const b = banco(tab), r = await lerPanorama(b, 'c1');
  ok(r.falhas.length === 0 && r.mensal.length === mensal.length && r.guias.length === 1203 && r.receita === receita && r.certificados.length === certificados.length && r.alvaras.length === 2, 'as nove leituras, as guias até o fim (mais de mil)', { falhas: r.falhas, guias: r.guias.length });
  // o catálogo das obrigações é um só pra todas: é a única leitura sem a empresa
  ok(b.pedidos.every(x => (x.eq === 'cliente_id=c1' || x.t === 'obrigacoes_fiscais') && x.cols && !x.cols.includes('*')), 'só da empresa, e só as colunas do panorama');
  ok(JSON.stringify(r.obrigacoes) === '[{"nome":"PGDAS","meses":[1,2]}]', 'as obrigações: só as ligadas na empresa, pelo catálogo, sem a desligada e a que saiu dele', r.obrigacoes);
  ok(r.das.valor === 100 && JSON.stringify(funcoes) === '[["das_em_aberto",{"p_cliente":"c1"}]]', 'o DAS em aberto, pela função do banco', funcoes);
  const o = await lerPanorama(banco(tab, { obrigacoes_fiscais: 'erro' }), 'c1');
  ok(o.falhas.join() === 'obrigacoes' && o.obrigacoes === null, 'sem o catálogo, uma falha, e nunca "nenhuma obrigação"', o.falhas);
  const semFuncao = await lerPanorama(banco(tab, { das_em_aberto: 'erro' }), 'c1');
  ok(semFuncao.das === null && semFuncao.falhas.join() === 'das' && semFuncao.pgdas.length === pgdas.length, 'a função que falha: o nome dela em falhas, e as outras vêm', semFuncao.falhas);
  const f = await lerPanorama(banco(tab, { receita_pagamentos: 'erro', alvaras: 'rejeita' }), 'c1');
  ok(f.falhas.join() === 'guias,alvaras' && f.guias.length === 0 && f.mensal.length === mensal.length, 'a que falha vira o nome dela em falhas, e as outras vêm', f.falhas);
  ok(r.carteira.entrada === '2020-05-11' && r.contabil.faz === true && r.contabil.meses.length === 1, 'a entrada na carteira e o Controle das contabilidades, com os meses');
  const g = await lerPanorama(banco(tab, { contabil_meses: 'erro', contabil_empresas: 'erro' }), 'c1');
  ok(g.falhas.join() === 'contabil' && g.contabil === null, 'sem o Controle, uma falha só, e nenhuma conta com ele pela metade', g.falhas);
  const n = await lerPanorama(banco({}), 'c1');
  ok(n.receita === null && n.falhas.length === 0 && panorama({ hoje: HOJE, dados: n }) === null, 'sem nada no sistema: sem falha e sem panorama');
}

console.log(falhas ? `\n${falhas} falha(s)` : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
