// Teste do que o comparativo tributário tira do sistema (assets/js/comparativo-dados.js): o caso da Reforma, o Fator R,
// o PGDAS da Receita, o cadastro, os relatórios do Domínio, as premissas a testar, os prazos da escolha, a refeição no RS
// e as outras empresas dos mesmos sócios.
// Rodar com: node tests/comparativo-dados.test.mjs — dados inventados (o repositório é público).

import { entradaDoSistema, aplicarRelatorios, premissasParaTestar, prazosDaEscolha, exclusaoObrigatoria, ultimoDiaUtil, serieDosMeses, tipoPeloCnae, tipoPeloAnexo, regimeDoCadastro,
  ehRefeicaoRS, ehRdaRS, empresasDosSocios, receitaDaEmpresa, situacaoDoGrupo, serieDaEmpresa, foraDaSoma, avisoDaSoma, mesclarSerie,
  pareceFolha, cnpjsDoCabecalho, juntarFolha, folhaDoAno, aplicarFolha, mesesDaPonte, seriePonte, somaDaPonte, objetivoSugerido, porQueDoObjetivo, objetivoValido, doRegimeGeral, simplesNoEstudo,
  presuncaoPeloCnae, periodoCurto, mesesDeAte, janelaDaReceita, periodoDaDre, dreSugerida,
  CAMPOS_PONTE, CAMPOS_PISCOFINS, CAMPOS_RESULTADO, pisCofinsDaPonte, cstVale, resultadoDaPonte, listaDoResultado, lucroDaPonte, aplicarLucroDaPonte, origemDoLucroDaPonte,
  CAMPOS_APURACAO, apuracaoPisCofins, MES_LC224, aberturaDaPonte, ATIVO_FISCAL, ATIVO_FOLHA, antesDoEscritorio, serieComAntes, icmsDaPonte, ICMS_TETO, CAMPOS_ICMS,
  icmsDasCompras, COMPRAS_MESES, COMPRAS_VALOR, lucroBasta, LUCRO_MESES_MIN } from '../assets/js/comparativo-dados.js';
import { comparar as compararMotor, testarPremissas as testarPremissasMotor } from '../assets/js/comparativo-motor.js';
// as contas à mão daqui usam a CBS de 2027 que o TCU calculou (11,3%), a padrão do motor até 11/12/2026 (hoje, a do Senado)
const comTcu = e => ({ aliq2027: { cbs: 11.3 }, ...e });
const comparar = (e, ...r) => compararMotor(comTcu(e), ...r);
const testarPremissas = (e, ...r) => testarPremissasMotor(comTcu(e), ...r);

let falhas = 0, total = 0;
function ok(nome, cond, extra) {
  total++;
  if (!cond) falhas++;
  console.log((cond ? '  ok ' : 'FALHA') + '  ' + nome + (cond || extra == null ? '' : '  → ' + JSON.stringify(extra)));
}
const perto = (a, b, tol = 0.01) => a != null && Math.abs(a - b) <= tol;

console.log('=== o regime e a atividade ===');
ok('Simples Nacional → simples', regimeDoCadastro('Simples Nacional') === 'simples');
ok('Lucro Presumido → presumido', regimeDoCadastro('Lucro Presumido') === 'presumido');
ok('MEI → mei', regimeDoCadastro('MEI') === 'mei');
ok('Anexo II → indústria', tipoPeloAnexo('II') === 'industria');
ok('Anexo V → serviço do fator r', tipoPeloAnexo('v') === 'servico_r');
ok('CNAE 4711-3/02 → comércio', tipoPeloCnae('4711-3/02') === 'comercio');
ok('CNAE 1531-9/01 (calçados) → indústria', tipoPeloCnae('1531-9/01') === 'industria');
ok('CNAE 6201-5/01 (TI) → fator r', tipoPeloCnae('6201-5/01') === 'servico_r');
ok('CNAE 6920-6/01 (contabilidade) → Anexo III', tipoPeloCnae('6920-6/01') === 'servico');
ok('CNAE 4120-4/00 (construção) → Anexo IV', tipoPeloCnae('4120-4/00') === 'servico_iv');
ok('CNAE de 6 dígitos ganha o zero (121101 → 0121-1/01, produção rural → com o comércio)', tipoPeloCnae('121101') === 'comercio');

console.log('=== a série de 12 meses ===');
const meses12 = Array.from({ length: 12 }, (_, i) => ({ competencia: (i < 4 ? '2025-' : '2026-') + String(i < 4 ? i + 9 : i - 3).padStart(2, '0'), saidas: 80000, servicos: 20000, total: 100000 + i * 1000 }));
const s12 = serieDosMeses(meses12);
ok('12 meses: soma sem anualizar', perto(s12.receita, 1266000));
ok('12 meses: cada mês no lugar do calendário (set/25 vai pra setembro)', s12.meses && s12.meses[8] === 100000 && s12.meses[0] === 104000, s12.meses);
const s8 = serieDosMeses(meses12.slice(4));
ok('8 meses: anualiza (× 12 ÷ 8)', perto(s8.receita, (meses12.slice(4).reduce((s, m) => s + m.total, 0)) * 1.5));
ok('8 meses: sem a forma do ano', s8.meses === null);

console.log('=== o caso da Reforma, o Fator R e o cadastro ===');
const simObs = JSON.stringify({ v: 1, input: { anexo: 'I', receita: 100000, rbt12: 1200000, pctComprasMercadorias: 70, pctComprasDespesas: 3, pctReceitaMonofasica: 10, mixCheia: 80, mixRed60: 20, mixRed40: 0, mixRed30: 0, mixZero: 0 },
  dominio: { meses: meses12.slice(4), vendas: { mercadorias: 640000, st: 160000, total: 800000 }, pgdas: { competencia: '2026-08', aliquotaEfetiva: 8.4, dasTotal: 9000 } } });
const fr = Array.from({ length: 6 }, (_, i) => ({ competencia: '2026-0' + (i + 3) + '-01', folha_salarios: 10000, folha_outros: 1000, prolabore: 3000 }));
const r = entradaDoSistema({ cliente: { regime_tributario: 'Simples Nacional', cnae_principal: '4711-3/02' }, caso: { anexo: 'I', sim_obs: simObs }, fatorR: fr });
ok('regime de hoje do cadastro', r.entrada.regimeAtual === 'simples');
ok('duas atividades: comércio e serviço (o faturamento tem os dois)', r.entrada.atividades.length === 2 && r.entrada.atividades[0].tipo === 'comercio' && r.entrada.atividades[1].tipo === 'servico', r.entrada.atividades);
const rec = r.entrada.atividades.reduce((s, a) => s + a.receita, 0);
ok('receita: 8 meses do faturamento anualizados', perto(rec, s8.receita));
ok('a origem da receita diz o período e que anualizou', /anualizado/.test(r.origens['atividades.0.receita'].texto) && r.origens['atividades.0.receita'].fonte === 'reforma');
ok('ST da saídas: 160.000 de 640.000 = 25%', perto(r.entrada.atividades[0].pctST, 25));
ok('monofásico do caso', r.entrada.atividades[0].pctMonofasico === 10);
ok('compras = 70% da receita', perto(r.entrada.compras, 0.7 * rec));
ok('despesas com crédito = 3% da receita', perto(r.entrada.despesasCredito, 0.03 * rec));
ok('mix da Reforma do caso', r.entrada.mix && r.entrada.mix.red60 === 20);
ok('folha do Fator R anualizada (11.000 × 12)', perto(r.entrada.folha, 132000) && perto(r.entrada.proLabore, 36000));
ok('a conferência do PGDAS vem junto', r.conferencia && r.conferencia.aliquota === 8.4 && r.conferencia.competencia === '2026-08');
ok('crédito de ICMS e outras despesas ficam no padrão', r.origens.aliqCreditoIcms.fonte === 'padrao' && r.origens.outrasDespesas.fonte === 'padrao');
ok('a entrada roda no motor', (() => { try { return !!comparar({ ...r.entrada, outrasDespesas: 100000 }).decisao; } catch (e) { return false; } })());

const semNada = entradaDoSistema({ cliente: { regime_tributario: 'Lucro Presumido', cnae_principal: '6201-5/01' } });
ok('sem caso: uma linha do fator r pelo CNAE, sem receita', semNada.entrada.atividades.length === 1 && semNada.entrada.atividades[0].tipo === 'servico_r' && semNada.entrada.atividades[0].receita === 0);
ok('sem caso: a origem pede a receita', /digite/.test(semNada.origens['atividades.0.receita'].texto));
ok('sem folha: a nota avisa', semNada.notas.some(n => /folha/.test(n)));
// 11/11/2026: a nota da folha fala só do INSS do Presumido e do Real (o fator r no Anexo V, o motor avisa com o Simples na
// comparação), e a origem da atividade pelo CNAE manda conferir, sem falar em anexo
ok('a nota da folha não fala do Simples', semNada.notas.some(n => n === 'A folha e o pró-labore não estão no sistema: sem eles, o INSS do Presumido e do Real sai zero.') && !semNada.notas.some(n => /fator r|Anexo|Simples/.test(n)), semNada.notas);
ok('a atividade pelo CNAE: a origem manda conferir, sem o anexo', semNada.origens['atividades.0.tipo'].fonte === 'cadastro' && semNada.origens['atividades.0.tipo'].texto === 'pelo CNAE do cadastro (6201-5/01) — confira', semNada.origens['atividades.0.tipo']);
ok('as notas só do Simples vêm à parte (aqui, nenhuma)', Array.isArray(semNada.notasSimples) && semNada.notasSimples.length === 0);

const pg = Array.from({ length: 12 }, (_, i) => ({ competencia: '2026-' + String(i + 1).padStart(2, '0'), receita_mes: 50000 }));
const comPgdas = entradaDoSistema({ cliente: { regime_tributario: 'Simples Nacional', cnae_principal: '4711-3/02' }, caso: { anexo: 'I', sim_obs: simObs }, pgdas: pg });
ok('o PGDAS da Receita manda na receita (600.000)', perto(comPgdas.entrada.atividades.reduce((s, a) => s + a.receita, 0), 600000));
ok('... e a divisão segue a do faturamento', comPgdas.entrada.atividades.length === 2 && /divisão/.test(comPgdas.origens['atividades.0.receita'].texto));

console.log('=== os relatórios do Domínio soltos na tela ===');
const cons = { fat: { meses: meses12 }, resVen: { mercadorias: 900000, st: 90000 }, campos: { anexo: 'I', pctMerc: 60, pctDesp: 5 }, origem: { pctMerc: 'entradas Domínio …' }, sim: { competencia: '2026-08', aliquotaEfetiva: 8.5, dasTotal: 9500 } };
const ap = aplicarRelatorios(r.entrada, r.origens, cons);
ok('a receita vem do faturamento de 12 meses', perto(ap.entrada.atividades.reduce((s, a) => s + a.receita, 0), 1266000) && ap.origens['atividades.0.receita'].fonte === 'dominio');
ok('a forma do ano vem junto', Array.isArray(ap.entrada.meses) && ap.entrada.meses.length === 12);
ok('o monofásico da linha fica', ap.entrada.atividades[0].pctMonofasico === 10);
ok('ST das saídas: 10%', perto(ap.entrada.atividades[0].pctST, 10));
ok('compras = 60% da nova receita', perto(ap.entrada.compras, 0.6 * 1266000));
ok('a conferência é a do PGDAS solto', ap.conferencia.aliquota === 8.5);

console.log('=== premissas a testar ===');
const ps = premissasParaTestar({ ...r.entrada, outrasDespesas: 1 }, r.origens);
ok('testa o crédito de ICMS (padrão, com compras)', ps.some(p => p.campo === 'aliqCreditoIcms'));
ok('testa o ICMS das vendas e o ISS', ps.some(p => p.campo === 'atividades.0.aliqIcms') && ps.some(p => p.campo === 'atividades.1.aliqIss'));
ok('testa o RAT (com folha)', ps.some(p => p.campo === 'rat'));
const ps2 = premissasParaTestar(r.entrada, { ...r.origens, aliqCreditoIcms: { fonte: 'digitado' } });
ok('o digitado não é testado', !ps2.some(p => p.campo === 'aliqCreditoIcms'));

console.log('=== prazos da escolha ===');
const p1 = prazosDaEscolha('2026-11-01', 'simples', 2027);
ok('Simples em 01/11/2026: sair até 31/12/2026', /31\/12\/2026/.test(p1[0].texto) && /2028/.test(p1[0].texto));
const p2 = prazosDaEscolha('2026-11-01', 'presumido', 2027);
ok('Presumido em 01/11/2026: a janela do Simples de 2027 fechou', /fechou em 15\/10\/2026/.test(p2[0].texto) && /2028/.test(p2[0].texto));
const p3 = prazosDaEscolha('2026-08-15', 'presumido', 2027);
ok('Presumido em agosto: a janela que abre em setembro ainda vem', /01\/09 a 15\/10\/2026/.test(p3[0].texto));
ok('sempre diz como escolher entre Presumido e Real', p2.some(p => /Presumido ou Real/.test(p.titulo)));
console.log('=== a exclusão obrigatória (o limite) ===');
ok('o último dia útil: janeiro de 2027 é dia 29 (o 30 e o 31 caem no fim de semana)', ultimoDiaUtil(2027, 1) === '2027-01-29', ultimoDiaUtil(2027, 1));
ok('o último dia útil pula o Carnaval: fevereiro de 2028 é dia 25', ultimoDiaUtil(2028, 2) === '2028-02-25', ultimoDiaUtil(2028, 2));
const mesesAte = (mensal, ate = 8) => Array.from({ length: ate }, (_, i) => ({ competencia: '2026-' + String(i + 1).padStart(2, '0'), total: mensal }));
const sGrupo = situacaoDoGrupo(mesesAte(250000), [{ nome: 'OUTRA', serie: mesesAte(160000) }]);
const eGrupo = exclusaoObrigatoria(sGrupo);
ok('com as empresas dos sócios, passando em dezembro: comunicar até o último dia útil de janeiro, com efeito em 01/01/2027',
  sGrupo.passaEm === 'dezembro' && eGrupo.ate === '2027-01-29' && /com efeito em 01\/01\/2027/.test(eGrupo.texto) && /até 29\/01\/2027/.test(eGrupo.texto)
  && /art\. 30, §1º, II, e art\. 31, II/.test(eGrupo.texto) && /^A soma com as empresas dos sócios, no ritmo dos últimos 3 meses, passa do limite em dezembro: /.test(eGrupo.texto) && /art\. 36/.test(eGrupo.texto), eGrupo && eGrupo.texto);
const sSo = situacaoDoGrupo(mesesAte(450000), []);
const eSo = exclusaoObrigatoria(sSo);
ok('sozinha, com o excesso de até 20%: até o último dia útil de janeiro do ano seguinte (art. 30, §1º, IV, "b")',
  sSo.passaEm === 'novembro' && sSo.noAnoSeguinte && eSo.ate === '2027-01-29' && /IV, "b"/.test(eSo.texto) && /sem passar dos 20%/.test(eSo.texto), eSo && eSo.texto);
const s20 = situacaoDoGrupo(mesesAte(600000), []);
const e20 = exclusaoObrigatoria(s20);
ok('sozinha, acima dos 20% em outubro: com efeito em 01/11/2026, comunicada até 30/11/2026 (art. 30, §1º, IV, "a")',
  s20.passa20Em === 'outubro' && e20.ate === '2026-11-30' && /com efeito em 01\/11\/2026/.test(e20.texto) && /IV, "a"/.test(e20.texto), e20 && e20.texto);
ok('longe do limite, nada', exclusaoObrigatoria(situacaoDoGrupo(mesesAte(100000), [])) === null && exclusaoObrigatoria(null) === null);
const pObrig = prazosDaEscolha('2026-11-01', 'simples', 2027, sGrupo);
ok('nos prazos do Simples, a exclusão obrigatória vem primeiro', /Comunicar a exclusão/.test(pObrig[0].titulo) && pObrig.some(p => /31\/12\/2026/.test(p.texto)), pObrig.map(p => p.titulo));
ok('no Presumido, não há exclusão a comunicar', !prazosDaEscolha('2026-11-01', 'presumido', 2027, sGrupo).some(p => /Comunicar a exclusão/.test(p.titulo)));
const pr = p2.find(p => /Presumido ou Real/.test(p.titulo));
ok('o prazo da escolha: o Presumido e o Real trimestral no fim de abril; o Real anual, na estimativa de janeiro, no fim de fevereiro',
  /fim de abril/.test(pr.texto) && /Real anual, a estimativa de janeiro, que vence no fim de fevereiro/.test(pr.texto) && /art\. 3º, parágrafo único/.test(pr.texto), pr.texto);

console.log('=== a refeição no RS e o PGDAS do caso ===');
ok('5620-1/04 no RS é refeição', ehRefeicaoRS('5620-1/04', 'RS'));
ok('restaurante sem UF no cadastro conta como RS', ehRefeicaoRS('5611-2/01', null));
ok('em SC não', !ehRefeicaoRS('5620-1/04', 'SC'));
ok('mercado não', !ehRefeicaoRS('4711-3/02', 'RS'));
const mesesRest = Array.from({ length: 12 }, (_, i) => { const d = new Date(2025, 7 + i, 1); const c = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); const v = c >= '2026-01' ? 215000 : 180000; return { competencia: c, total: v, saidas: v, servicos: 0 }; });
const simRest = JSON.stringify({ v: 1, input: { anexo: 'I', mixCheia: 8, mixRed40: 92, mixRed60: 0, mixRed30: 0, mixZero: 0, pctReceitaMonofasica: 8, pctComprasMercadorias: 45 },
  fontes: { mixCheia: 'seções do PGDAS 07/2026: revenda com ST (bebidas) — alíquota cheia por fora', pctExcluidoST: 'PGDAS 2026-07: 14% a menos (receita com ST/monofásico e redução de 40% na base do ICMS)' },
  dominio: { meses: mesesRest, pgdas: { competencia: '2026-07', aliquotaEfetiva: 9, dasTotal: 19000 } } });
const rest = entradaDoSistema({ cliente: { nome_principal: 'RESTAURANTE INVENTADO', regime_tributario: 'Simples Nacional', cnae_principal: '5620-1/04', uf: 'RS' }, caso: { anexo: 'I', sim_obs: simRest } });
const ar = rest.entrada.atividades[0];
ok('refeição no RS: 12% e a base a 60% no regime geral, no padrão', ar.aliqIcms === 12 && ar.redIcms === 40 && rest.origens['atividades.0.aliqIcms'].fonte === 'padrao' && rest.origens['atividades.0.redIcms'].fonte === 'padrao', ar);
ok('a redução de 40% no DAS, lida do PGDAS do caso (verde)', ar.redIcmsSimples === 40 && rest.origens['atividades.0.redIcmsSimples'].fonte === 'reforma' && /jul\/26/.test(rest.origens['atividades.0.redIcmsSimples'].texto), rest.origens['atividades.0.redIcmsSimples']);
ok('a revenda com ST: a do PGDAS do caso (8%)', ar.pctST === 8 && rest.origens['atividades.0.pctST'].fonte === 'reforma');
ok('a série datada da empresa vem junto', Array.isArray(rest.serie) && rest.serie.length === 12 && rest.serie[0].competencia === '2025-08');
const restSem = entradaDoSistema({ cliente: { regime_tributario: 'Simples Nacional', cnae_principal: '5611-2/01', uf: 'RS' }, caso: { anexo: 'I', sim_obs: JSON.stringify({ v: 1, input: { anexo: 'I' }, dominio: { meses: mesesRest } }) } });
ok('restaurante sem o PGDAS: os 40% no DAS ficam no padrão', restSem.entrada.atividades[0].redIcmsSimples === 40 && restSem.origens['atividades.0.redIcmsSimples'].fonte === 'padrao');
const merc = entradaDoSistema({ cliente: { regime_tributario: 'Simples Nacional', cnae_principal: '4711-3/02', uf: 'RS' }, caso: { anexo: 'I', sim_obs: JSON.stringify({ v: 1, input: { anexo: 'I' }, dominio: { meses: mesesRest, pgdas: { competencia: '2026-07', reducaoIcms: 25 } } }) } });
ok('outro benefício no PGDAS (25%): vale no DAS, não no regime geral, com a nota', merc.entrada.atividades[0].redIcmsSimples === 25 && !merc.entrada.atividades[0].redIcms && merc.notas.some(n => /25% de redução do ICMS/.test(n)));
const apRed = aplicarRelatorios({ atividades: [{ tipo: 'comercio', receita: 1000000 }] }, {}, { sim: { competencia: '2026-09', reducaoIcms: 40, aliquotaEfetiva: 8 } });
ok('o PGDAS solto na tela traz a redução', apRed.entrada.atividades[0].redIcmsSimples === 40 && apRed.origens['atividades.0.redIcmsSimples'].fonte === 'dominio');
const psRest = premissasParaTestar(rest.entrada, rest.origens);
ok('restaurante: testa a base cheia no regime geral e o ICMS a 17%', psRest.some(p => p.campo === 'atividades.0.redIcms' && p.valores[0] === 0) && psRest.some(p => p.campo === 'atividades.0.aliqIcms' && p.valores[0] === 17));
ok('a redução medida no PGDAS não é testada', !psRest.some(p => p.campo === 'atividades.0.redIcmsSimples'));

console.log('=== as outras empresas dos mesmos sócios ===');
const meus = [{ nome: 'Fulano de Tal', cpf: '111.222.333-44' }, { nome: 'Beltrana Souza', cpf: null }];
const outros = [{ cliente_id: 'x', nome: 'FULANO DE TAL', cpf: '11122233344' }, { cliente_id: 'x', nome: 'BELTRANA SOUZA', cpf: null }, { cliente_id: 'y', nome: 'Ciclano', cpf: '99999999999' },
  { cliente_id: 'z', nome: 'Fulano de Tal', cpf: '00000000000' }, { cliente_id: 'eu', nome: 'Fulano de Tal', cpf: '11122233344' }];
const emp = empresasDosSocios(meus, outros, 'eu');
ok('casa pelo CPF (com ou sem pontos) e, sem CPF, pelo nome', emp.length === 1 && emp[0].cliente_id === 'x' && emp[0].socios.join('|') === 'Fulano de Tal|Beltrana Souza', emp);
ok('o homônimo com outro CPF não entra, nem a própria empresa', !emp.some(e => e.cliente_id === 'z' || e.cliente_id === 'eu'));
const cli = { id: 'x', nome_principal: 'PADARIA INVENTADA LTDA', nome_fantasia: 'PÃO BOM' };
const rPg = receitaDaEmpresa({ cliente: cli, caso: { sim_obs: JSON.stringify({ dominio: { meses: mesesRest } }) }, pgdas: mesesRest.map(m => ({ competencia: m.competencia, receita_mes: 100000 })) });
ok('a receita da outra: o PGDAS da Receita na frente do caso', perto(rPg.receita, 1200000) && rPg.origem.fonte === 'pgdas' && rPg.nome === 'PADARIA INVENTADA LTDA (PÃO BOM)', rPg);
const rCaso = receitaDaEmpresa({ cliente: cli, caso: { sim_obs: JSON.stringify({ dominio: { meses: mesesRest } }) } });
ok('sem PGDAS: o faturamento do caso', perto(rCaso.receita, 5 * 180000 + 7 * 215000) && rCaso.origem.fonte === 'reforma' && rCaso.serie.length === 12);
ok('só a receita mensal do caso: × 12, sem série', receitaDaEmpresa({ cliente: cli, caso: { receita_mensal: 50000 } }).receita === 600000);
ok('nada no sistema: zero, pra digitar', receitaDaEmpresa({ cliente: cli }).receita === 0 && receitaDaEmpresa({ cliente: cli }).origem.fonte === 'padrao');
const serieOutra = mesesRest.map(m => ({ competencia: m.competencia, total: m.competencia >= '2026-01' ? 195000 : 160000 }));
const sit = situacaoDoGrupo(serieDaEmpresa({ caso: { sim_obs: simRest } }).serie, [{ nome: 'OUTRA', serie: serieOutra }]);
// 2026 até julho: 7 × (215.000 + 195.000) = 2.870.000; ritmo 410.000 por mês → ago 3.280.000 … nov 4.510.000, dez 4.920.000
ok('o ano até julho: 2.870.000 somadas', sit && perto(sit.acumulado, 2870000) && sit.meses === 7 && sit.ate === '2026-07', sit);
ok('o ritmo dos últimos 3 meses: 410.000', perto(sit.ritmo, 410000));
ok('nesse ritmo, passa em dezembro e sai em 01/01/2027', sit.passaEm === 'dezembro' && sit.saiEm === '01/01/2027' && !sit.jaPassou);
ok('faltam 1.930.000 — 386.000 por mês até dezembro', perto(sit.faltam, 1930000) && perto(sit.porMesAteOLimite, 386000));
const seis = Array.from({ length: 6 }, (_, i) => ({ competencia: '2026-0' + (i + 1), total: 450000 }));
const sit2 = situacaoDoGrupo(seis, [{ nome: 'OUTRA', serie: seis }]);
ok('já passou: em junho (5,4 milhões até lá), fora a partir de 01/07/2026', sit2.jaPassou && sit2.passaEm === 'junho' && sit2.saiEm === '01/07/2026', sit2);
ok('a empresa sozinha também tem o ano', situacaoDoGrupo(seis, []).porEmpresa.length === 1);
ok('sem a série de uma, não há como somar o ano', situacaoDoGrupo(seis, [{ nome: 'OUTRA', serie: [] }]) === null);

console.log('=== a revisão de 01/11/2026: a saída sozinha, a regra da soma, o RDA e os CNAEs ===');
// sozinha, 450.000 por mês de janeiro a junho (2,7 milhões) e no ritmo: passa de 4,8 milhões em novembro (4,95) e fecha
// em 5,4 milhões — o excesso fica em até 20% (5,76): a saída vale no ano seguinte (LC 123, art. 3º, §9º-A)
const s1 = situacaoDoGrupo(seis, []);
ok('sozinha, excesso de até 20%: passa em novembro e sai em 01/01/2027', s1.passaEm === 'novembro' && s1.saiEm === '01/01/2027' && s1.noAnoSeguinte === true && s1.passa20Em === null, s1);
// sozinha, 600.000 por mês: passa de 4,8 em setembro (5,4) e de 5,76 em outubro (6,0) → sai em 01/11/2026
const seis600 = seis.map(m => ({ ...m, total: 600000 }));
const s2 = situacaoDoGrupo(seis600, []);
ok('sozinha, acima de 20%: sai no mês seguinte ao que passou de 5,76 milhões', s2.passaEm === 'setembro' && s2.passa20Em === 'outubro' && s2.saiEm === '01/11/2026' && s2.noAnoSeguinte === false, s2);
ok('com outra empresa dos sócios, sem a tolerância: o mês seguinte ao que a soma passa', sit2.saiEm === '01/07/2026' && sit2.noAnoSeguinte === false);
const outrosP = [{ cliente_id: 'x', nome: 'FULANO DE TAL', cpf: '11122233344', participacao_percentual: 5, eh_administrador: false },
  { cliente_id: 'x', nome: 'BELTRANA SOUZA', cpf: null, participacao_percentual: '8', eh_administrador: true }];
const empP = empresasDosSocios(meus, outrosP, 'eu');
ok('a participação (a maior dos sócios em comum) e se algum administra', empP[0].participacao === 8 && empP[0].administrador === true, empP);
ok('sem a participação no cadastro: nula', empresasDosSocios(meus, [{ cliente_id: 'x', nome: 'FULANO DE TAL', cpf: '11122233344' }], 'eu')[0].participacao === null);
ok('a outra ME ou EPP entra com qualquer participação (inciso III)', foraDaSoma({ participacao: 1, administrador: false }, 4000000) === null);
ok('a que não é ME nem EPP, com o sócio até 10% e sem administrar, fica fora', /não é ME nem EPP/.test(foraDaSoma({ participacao: 10, administrador: false }, 6000000) || ''));
ok('com mais de 10% (inciso IV) ou administrando (inciso V), entra', foraDaSoma({ participacao: 10.5, administrador: false }, 6000000) === null && foraDaSoma({ participacao: 2, administrador: true }, 6000000) === null);
ok('sem a participação: entra, com o aviso pra conferir', foraDaSoma({ participacao: null }, 6000000) === null && /participação não está no cadastro/.test(avisoDaSoma({ participacao: null }, 6000000, 'A GRANDE') || ''));
ok('ME ou EPP sem a participação: sem aviso', avisoDaSoma({ participacao: null }, 3000000) === null);
ok('5611-2/02 (o código antigo dos bares) é refeição', ehRefeicaoRS('5611-2/02', 'RS'));
ok('o RDA é do grupo 56.1, no RS', ehRdaRS('5611-2/01', 'RS') && ehRdaRS('5611-2/03', null) && !ehRdaRS('5620-1/04', 'RS') && !ehRdaRS('5611-2/01', 'SC'));
const bar = entradaDoSistema({ cliente: { regime_tributario: 'Simples Nacional', cnae_principal: '5611-2/01', uf: 'rs' }, caso: { anexo: 'I', sim_obs: JSON.stringify({ v: 1, input: { anexo: 'I' }, dominio: { meses: mesesRest } }) } });
ok('restaurante (56.1): o RDA no "mais barato", no padrão, e a UF na entrada', bar.entrada.rda === 'melhor' && bar.origens.rda.fonte === 'padrao' && /38-A/.test(bar.origens.rda.dica) && bar.entrada.uf === 'RS', bar.entrada);
ok('5620-1/04 é refeição, mas não tem RDA — e a origem diz por quê', rest.entrada.rda == null && rest.entrada.atividades[0].aliqIcms === 12 && rest.origens.rda.fonte === 'cadastro' && /não é do grupo 56\.1/.test(rest.origens.rda.texto), rest.origens.rda);
const psBar = premissasParaTestar(bar.entrada, bar.origens);
ok('o RDA no padrão é testado (sem ele)', psBar.some(p => p.campo === 'rda' && p.valores[0] === null && p.nomes && p.nomes[null] === 'sem o RDA'));
ok('o RDA escolhido pela equipe não é testado', !premissasParaTestar(bar.entrada, { ...bar.origens, rda: { fonte: 'digitado' } }).some(p => p.campo === 'rda'));
const coletiva = entradaDoSistema({ cliente: { regime_tributario: 'Lucro Presumido', cnae_principal: '5620-1/01', uf: 'RS' }, caso: { anexo: 'I', sim_obs: JSON.stringify({ v: 1, input: { anexo: 'I' }, dominio: { meses: mesesRest } }) } });
ok('refeições pra empresas: 17% sem redução, com a nota pra conferir a base a 60%', coletiva.entrada.atividades[0].aliqIcms !== 12 && coletiva.notas.some(n => /refeições pra empresas/.test(n) && /art\. 23, VI/.test(n)) && coletiva.entrada.rda == null, coletiva.notas);

console.log('=== o faturamento solto na tela entra na série ===');
const ms = mesclarSerie([{ competencia: '2026-07', total: 1 }, { competencia: '2026-08', total: 2 }], [{ competencia: '2026-09', total: 6, saidas: 6 }, { competencia: '2026-08', total: 5 }, { competencia: 'x', total: 9 }]);
ok('junta pelo mês, o relatório vale no mês que os dois têm, em ordem, só competência e total', JSON.stringify(ms) === '[{"competencia":"2026-07","total":1},{"competencia":"2026-08","total":5},{"competencia":"2026-09","total":6}]', ms);
ok('sem nada, nulo', mesclarSerie(null, []) === null);

console.log('=== o resumo da folha do Domínio ===');
// um resumo da folha inventado, como o pdf.js devolve as linhas (nomes e números de mentira)
const linhasFolha = ['EMPRESA DE TESTE LTDA  Página: 0001', 'CNPJ: 12.345.678/0001-90  Competência: 09/2026', 'RESUMO DA FOLHA', 'Código  Descrição  Proventos  Descontos',
  '001  Salário  10.000,00', '005  Pró-Labore  5.000,00', '210  INSS  1.100,00', '220  IRRF  300,00', 'Base FGTS  10.000,00  FGTS  800,00', 'Total de Proventos  15.000,00  Líquido  13.600,00'];
ok('o resumo da folha é reconhecido pelo título e as rubricas', pareceFolha(linhasFolha));
ok('sem o título, só com muitas rubricas', pareceFolha(['Salário 1', 'Pró-labore 2', 'FGTS 3', 'INSS 4', 'Líquido 5']) && !pareceFolha(['Salário 1', 'INSS 2']));
ok('o relatório fiscal não parece folha', !pareceFolha(['RELATORIO DE FATURAMENTO', 'Mês  Vendas  Serviços  Total', '01/2026  100,00  0,00  100,00']));
ok('os CNPJs do cabeçalho, sem a pontuação', JSON.stringify(cnpjsDoCabecalho(linhasFolha)) === '["12345678000190"]' && cnpjsDoCabecalho(['sem CNPJ']).length === 0);
const mesF = (c, extra = {}) => ({ competencia: c, folha_salarios: 10000, prolabore: 5000, fgts: 800, inss_patronal: null, folha_outros: c.endsWith('-12') ? 10000 : null, ...extra });
const lidaF = { meses: ['2025-08', '2025-09', '2025-10', '2025-11', '2025-12', '2026-01', '2026-02', '2026-03', '2026-04', '2026-05', '2026-06', '2026-07', '2026-08', '2026-09'].map(c => mesF(c)) };
const jF = juntarFolha(null, lidaF);
ok('junta só os três totais (salários, pró-labore e outros), em ordem', jF.length === 14 && jF[0].competencia === '2025-08' && !('fgts' in jF[0]) && jF.find(x => x.competencia === '2025-12').folha_outros === 10000, jF[0]);
const aF = folhaDoAno(jF, '2026-08');
ok('os 12 meses que terminam no último mês da receita: salários + 13º, e o pró-labore', aF.ok && aF.n === 12 && aF.de === '2025-09' && aF.ate === '2026-08' && aF.folha === 130000 && aF.proLabore === 60000 && !aF.anualizado, aF);
ok('sem a receita, os 12 últimos meses lidos', folhaDoAno(jF).ate === '2026-09');
ok('o mesmo resumo solto de novo não soma em dobro', folhaDoAno(juntarFolha(jF, lidaF), '2026-08').folha === 130000);
const jSo = juntarFolha(null, { meses: ['2026-07', '2026-08', '2026-09'].map(c => ({ competencia: c, folha_salarios: 8000, prolabore: null })) });
const jPro = juntarFolha(jSo, { meses: ['2026-07', '2026-08', '2026-09'].map(c => ({ competencia: c, folha_salarios: 0, prolabore: 3000 })) });
ok('o resumo do pró-labore solto à parte completa o dos salários, e o zero dele não apaga os salários', jPro.every(x => x.folha_salarios === 8000 && x.prolabore === 3000), jPro);
const aSo = folhaDoAno(jSo, '2026-09');
ok('com 3 meses, anualizado; sem pró-labore no resumo', aSo.ok && aSo.n === 3 && aSo.anualizado && aSo.folha === 96000 && aSo.proLabore === 0 && aSo.temSalarios && !aSo.temPro, aSo);
ok('com menos de 3 meses, não usa e diz por quê', !folhaDoAno(jSo.slice(0, 2), '2026-09').ok && /só 2 meses/.test(folhaDoAno(jSo.slice(0, 2), '2026-09').motivo));
ok('o que veio pelo mês do pagamento volta pra competência anterior', juntarFolha(null, { meses: [], meses_caixa: [{ competencia: '2026-01', folha_salarios: 7000 }] })[0].competencia === '2025-12');
const fora = folhaDoAno(juntarFolha(null, { meses: ['2025-01', '2025-02', '2025-03'].map(c => mesF(c)) }), '2026-08');
ok('o resumo de outro período: usa os meses dele e avisa', fora.ok && fora.foraDoPeriodo && fora.ate === '2025-03');
const apF = aplicarFolha({ folha: 0, proLabore: 0, atividades: [] }, { folha: { fonte: 'padrao' } }, aF);
ok('na entrada: a folha e o pró-labore, a origem no relatório do Domínio com o período', apF.entrada.folha === 130000 && apF.entrada.proLabore === 60000 && apF.origens.folha.fonte === 'dominio'
  && apF.origens.folha.texto === 'resumo da folha do Domínio de set/25 a ago/26' && apF.origens.proLabore.fonte === 'dominio' && !apF.notas.length, apF.origens);
const apSo = aplicarFolha({}, {}, aSo);
ok('sem pró-labore no resumo: zero, a origem diz, e a nota pede pra conferir', apSo.entrada.proLabore === 0 && /sem pró-labore/.test(apSo.origens.proLabore.texto) && /anualizado/.test(apSo.origens.folha.texto) && apSo.notas.some(n => /não trouxe pró-labore/.test(n)), apSo);
ok('leitura que não deu: a entrada fica como estava', aplicarFolha({ folha: 5 }, {}, { ok: false }).entrada.folha === 5);

console.log('=== o Domínio pela ponte (05/11/2026, a versão 2) ===');
{
  // 12 meses fechados de out/25 a set/26, uma empresa do Presumido: mercadoria e serviço, compras, folha e pró-labore
  const comps = ['2025-10', '2025-11', '2025-12', '2026-01', '2026-02', '2026-03', '2026-04', '2026-05', '2026-06', '2026-07', '2026-08', '2026-09'];
  const PL = (c, x = {}) => ({ codigo: 7, competencia: c, receita_bruta: 100000, receita_mercadorias: 80000, receita_servicos: 20000, receita_simples: null, receita_st: null,
    receita_monofasica: null, receita_exportacao: null, compras: 50000, servicos_tomados: 3000, ativo_e_consumo: 1000, salarios: 20000, decimo_terceiro: 0, pro_labore_valor: 5000, ...x });
  const dom = comps.map(c => PL(c, c === '2025-12' ? { decimo_terceiro: 20000 } : c === '2026-02' ? { receita_bruta: 0, receita_mercadorias: 0, receita_servicos: 0 } : {}));
  dom.push(PL('2026-03', { codigo: 9, receita_bruta: 1, compras: 999999 }));   // o mesmo documento noutro código: fica o maior
  const mp = mesesDaPonte(dom);
  ok('os meses da ponte: um por mês, em ordem; dois códigos: o maior de cada número', mp.length === 12 && mp[0].competencia === '2025-10' && mp[5].receita_bruta === 100000 && mp[5].compras === 999999, mp[5]);
  const sp = seriePonte(mp);
  ok('a receita de 12 meses pela ponte: o mês sem faturamento conta como zero (não anualiza)', sp.n === 12 && sp.npos === 11 && sp.receita === 1100000 && sp.meses && sp.meses[1] === 0 && !sp.simples, sp);
  ok('a soma de 12 meses: anualiza com menos; com menos de 3, nada', somaDaPonte(mp.slice(-6), ['compras']).soma === 600000 && somaDaPonte(mp.slice(-2), ['compras']) === null
    && somaDaPonte(mp, ['salarios', 'decimo_terceiro']).soma === 260000);
  const pres = entradaDoSistema({ cliente: { regime_tributario: 'Lucro Presumido', cnae_principal: '4711-3/02', uf: 'RS' }, dominio: dom,
    fatorR: [{ competencia: '2026-09-01', folha_salarios: 1, folha_outros: 0, prolabore: 0 }] });
  const ativ = pres.entrada.atividades;
  ok('sem PGDAS: a receita do Domínio pela ponte, com a divisão mercadoria × serviço dele', ativ.length === 2 && perto(ativ[0].receita + ativ[1].receita, 1100000) && perto(ativ[0].receita, 880000)
    && pres.origens['atividades.0.receita'].fonte === 'ponte' && pres.origens['atividades.0.receita'].texto === 'Domínio, pela ponte: o faturamento de out/25 a set/26', pres.origens['atividades.0.receita']);
  ok('as compras e as despesas com crédito pela ponte (12 meses; o maior dos dois códigos no mês)', pres.entrada.compras === 11 * 50000 + 999999 && pres.entrada.despesasCredito === 48000
    && pres.origens.compras.fonte === 'ponte' && /compras de mercadorias e insumos de out\/25 a set\/26/.test(pres.origens.compras.texto) && /energia, comunicação, frete/.test(pres.origens.despesasCredito.texto), pres.origens.compras);
  ok('a folha e o pró-labore pela ponte, no lugar do Fator R com menos meses (os proventos com o 13º)', pres.entrada.folha === 260000 && pres.entrada.proLabore === 60000
    && pres.origens.folha.fonte === 'ponte' && /salários, férias, rescisões e 13º de out\/25 a set\/26/.test(pres.origens.folha.texto) && /pró-labore de out\/25/.test(pres.origens.proLabore.texto), pres.origens.folha);
  ok('a série da empresa (o limite, o crescimento): os meses com receita, pela ponte', pres.serie.length === 11 && pres.serie[0].competencia === '2025-10' && pres.ponte && pres.ponte.n === 12);
  const fr12 = comps.map(c => ({ competencia: c + '-01', folha_salarios: 30000, folha_outros: 0, prolabore: 7000 }));
  const comFr = entradaDoSistema({ cliente: { regime_tributario: 'Lucro Presumido', cnae_principal: '4711-3/02' }, dominio: dom.slice(-6), fatorR: fr12 });
  ok('o Fator R com mais meses que a ponte fica', comFr.entrada.folha === 360000 && comFr.origens.folha.fonte === 'fator_r');
  // o Simples: o PGDAS com os mesmos 12 meses vale (o declarado); a divisão e o resto vêm da ponte
  const simp = dom.slice(0, 12).map(l => ({ ...l, receita_bruta: 100000, receita_simples: 120000, receita_anexo_1: 30000, receita_anexo_2: 66000, receita_anexo_3: 24000,
    receita_anexo_4: 0, receita_anexo_5: 0, receita_st: 19200, receita_monofasica: 9600, receita_exportacao: 0 }));
  const pg12 = comps.map(c => ({ competencia: c, receita_mes: 120000 }));
  const s1 = entradaDoSistema({ cliente: { regime_tributario: 'Simples Nacional', cnae_principal: '4711-3/02' }, pgdas: pg12, dominio: simp });
  ok('PGDAS e ponte com os mesmos meses: o PGDAS vale; a divisão é a do Domínio pela ponte', s1.origens['atividades.0.receita'].fonte === 'pgdas'
    && /a divisão mercadoria × serviço é a do Domínio, pela ponte/.test(s1.origens['atividades.0.receita'].texto) && perto(s1.entrada.atividades[0].receita, 1440000 * 0.8), s1.origens['atividades.0.receita']);
  ok('o anexo de cada receita pela apuração do Simples: o II maior que o I é indústria; o III, serviço', s1.entrada.atividades[0].tipo === 'industria' && s1.entrada.atividades[1].tipo === 'servico'
    && s1.origens['atividades.0.tipo'].fonte === 'ponte' && s1.origens['atividades.0.tipo'].texto === 'Domínio, pela ponte: Anexo II na apuração do Simples', s1.origens['atividades.0.tipo']);
  ok('o ST e o monofásico sobre a receita de mercadoria da apuração (pelos anexos)', perto(s1.entrada.atividades[0].pctST, 20) && perto(s1.entrada.atividades[0].pctMonofasico, 10)
    && s1.origens['atividades.0.pctST'].fonte === 'ponte' && /20% das vendas de mercadoria com ICMS-ST na apuração do Simples/.test(s1.origens['atividades.0.pctST'].texto), [s1.entrada.atividades[0].pctST, s1.origens['atividades.0.pctST']]);
  const s2 = entradaDoSistema({ cliente: { regime_tributario: 'Simples Nacional', cnae_principal: '4711-3/02' }, pgdas: pg12.slice(-6), dominio: simp });
  const saiu = entradaDoSistema({ cliente: { regime_tributario: 'Lucro Presumido', cnae_principal: '4711-3/02' }, dominio: simp.map((l, i) => (i >= 9 ? { ...l, receita_simples: null, receita_bruta: 100000 } : l)) });
  ok('a empresa que saiu do Simples no meio da janela: o faturamento, com a apuração nos meses do Simples', /Domínio, pela ponte: o faturamento, com a apuração do Simples nos meses em que a empresa estava nele, de out\/25 a set\/26/.test(saiu.origens['atividades.0.receita'].texto)
    && perto(saiu.entrada.atividades.reduce((t, a) => t + a.receita, 0), 9 * 120000 + 3 * 100000), saiu.origens['atividades.0.receita']);
  ok('o PGDAS com menos meses que a ponte: a ponte vale, pela apuração do Simples', s2.origens['atividades.0.receita'].fonte === 'ponte' && /a receita da apuração do Simples de out\/25 a set\/26/.test(s2.origens['atividades.0.receita'].texto)
    && perto(s2.entrada.atividades.reduce((t, a) => t + a.receita, 0), 1440000));
  const fr = entradaDoSistema({ cliente: { regime_tributario: 'Simples Nacional', cnae_principal: '6201-5/01' }, dominio: simp.map(l => ({ ...l, receita_anexo_1: 0, receita_anexo_2: 0, receita_anexo_3: 120000, receita_mercadorias: 0, receita_servicos: 100000, receita_st: 0, receita_monofasica: 0 })) });
  ok('o serviço no Anexo III com o CNAE do fator r fica no fator r (o motor põe no III ou no V pela folha), sem a nota de trocar o tipo', fr.entrada.atividades.length === 1 && fr.entrada.atividades[0].tipo === 'servico_r'
    && /\(o CNAE é do fator r\)/.test(fr.origens['atividades.0.tipo'].texto) && !fr.notas.some(n => /Serviço no Anexo III/.test(n)), [fr.entrada.atividades, fr.origens['atividades.0.tipo']]);
  const so3 = entradaDoSistema({ cliente: { regime_tributario: 'Simples Nacional', cnae_principal: '8211-3/00' }, dominio: simp.map(l => ({ ...l, receita_anexo_1: 0, receita_anexo_2: 0, receita_anexo_3: 120000, receita_mercadorias: 0, receita_servicos: 100000, receita_st: 0, receita_monofasica: 0 })) });
  ok('o serviço no Anexo III com outro CNAE: serviço do III, com a nota de conferir o fator r', so3.entrada.atividades[0].tipo === 'servico' && so3.notas.some(n => /Serviço no Anexo III/.test(n)), so3.entrada.atividades);
  ok('a nota do anexo é só do Simples: sai da lista quando ele não está na comparação', so3.notasSimples.length === 1 && /^Serviço no Anexo III no PGDAS/.test(so3.notasSimples[0]) && so3.notas.includes(so3.notasSimples[0]) && fr.notasSimples.length === 0);
  const semSt = entradaDoSistema({ cliente: { regime_tributario: 'Simples Nacional', cnae_principal: '4711-3/02' }, dominio: simp.map(l => ({ ...l, receita_st: 0, receita_exportacao: 5000 })),
    caso: { anexo: 'I', sim_obs: JSON.stringify({ v: 1, input: { anexo: 'I' }, dominio: { vendas: { mercadorias: 100, st: 30, meses: [] } } }) } });
  ok('a ponte sem venda com ST: valem as saídas do caso da Reforma (a venda com ST não separada na apuração)', perto(semSt.entrada.atividades[0].pctST, 30) && semSt.origens['atividades.0.pctST'].fonte === 'reforma');
  ok('a exportação na apuração: a nota pede pra conferir', semSt.notas.some(n => /receita de exportação nos 12 meses/.test(n)));
  const semSt2 = entradaDoSistema({ cliente: { regime_tributario: 'Simples Nacional', cnae_principal: '4711-3/02' }, dominio: simp.map(l => ({ ...l, receita_st: 0 })) });
  ok('a ponte sem venda com ST e sem o caso: zero, dito', semSt2.entrada.atividades[0].pctST === 0 && /sem venda com ICMS-ST/.test(semSt2.origens['atividades.0.pctST'].texto));
  // as outras empresas dos sócios: a receita pela ponte quando não tem PGDAS
  const rp = receitaDaEmpresa({ cliente: { id: 'g1', nome_principal: 'OUTRA INVENTADA' }, dominio: dom });
  ok('a receita de outra empresa dos sócios pela ponte, com a série', rp.receita === 1100000 && rp.origem.fonte === 'ponte' && rp.serie.length === 11 && serieDaEmpresa({ dominio: dom }).fonte === 'ponte');
  ok('sem nada da ponte, como antes', serieDaEmpresa({ dominio: [] }) === null && entradaDoSistema({ cliente: { regime_tributario: 'Lucro Presumido' }, dominio: [] }).ponte === null);
  const dDom = dom.map(l => ({ ...l, salarios: null, decimo_terceiro: null, pro_labore_valor: null }));
  ok('a folha que o Domínio não disse (a empresa inativa lá) não vira zero: segue o Fator R ou o padrão', entradaDoSistema({ cliente: { regime_tributario: 'Lucro Presumido' }, dominio: dDom }).origens.folha.fonte === 'padrao');
}

console.log('=== qual comparativo: a sugestão do sistema (11/11/2026) ===');
{
  const vedado = { vedado: true, impedimentos: [{ texto: 'x', base: 'y' }] }, livre = { vedado: false, impedimentos: [] };
  ok('a empresa do Presumido ou do Real: só os dois', objetivoSugerido('presumido') === 'presumido_real' && objetivoSugerido('real', livre) === 'presumido_real');
  ok('a do Simples, a do MEI e a sem regime no cadastro: os três', objetivoSugerido('simples') === 'todos' && objetivoSugerido('mei', livre) === 'todos' && objetivoSugerido(null) === 'todos');
  ok('com o Simples vedado pelo cadastro, só os dois — mesmo sem o regime', objetivoSugerido('simples', vedado) === 'presumido_real' && objetivoSugerido(null, vedado) === 'presumido_real');
  ok('o porquê: o regime de hoje', porQueDoObjetivo('presumido') === 'A empresa está no Lucro Presumido: a escolha de todo ano é entre o Presumido e o Real.' && porQueDoObjetivo('simples') === 'A empresa está no Simples Nacional: ficar ou sair é a pergunta.');
  ok('o porquê: o Simples vedado, na empresa do Simples e na sem regime', porQueDoObjetivo('simples', vedado) === 'A empresa está no Simples Nacional e o Simples está vedado pra ela.' && porQueDoObjetivo(null, vedado) === 'O Simples está vedado pra ela.');
  // pedido do Samuel, 11/11/2026: "se não estou querendo um comparativo que envolva o simples, não é de uma empresa do
  // simples, pra que aparecer isso?" — na empresa do regime geral, o motivo da sugestão é o regime dela, não o Simples
  ok('o porquê na empresa do regime geral: o regime dela, mesmo com o Simples vedado', porQueDoObjetivo('presumido', vedado) === 'A empresa está no Lucro Presumido: a escolha de todo ano é entre o Presumido e o Real.'
    && porQueDoObjetivo('real', vedado) === 'A empresa está no Lucro Real: a escolha de todo ano é entre o Presumido e o Real.' && !/Simples/.test(porQueDoObjetivo('presumido', vedado)));
  ok('a empresa do regime geral: Presumido ou Real', doRegimeGeral('presumido') && doRegimeGeral('real') && !doRegimeGeral('simples') && !doRegimeGeral('mei') && !doRegimeGeral(null) && !doRegimeGeral(undefined));
  ok('o Simples no estudo: com ele no comparativo, sempre', simplesNoEstudo('todos', 'presumido') && simplesNoEstudo('todos', 'real') && simplesNoEstudo('todos', 'simples') && simplesNoEstudo('todos', null));
  ok('só o Presumido contra o Real: o Simples só é assunto se for o regime de hoje (ou sem regime)', !simplesNoEstudo('presumido_real', 'presumido') && !simplesNoEstudo('presumido_real', 'real')
    && simplesNoEstudo('presumido_real', 'simples') && simplesNoEstudo('presumido_real', 'mei') && simplesNoEstudo('presumido_real', null));
  ok('com a pergunta ainda aberta, vale o regime de hoje', !simplesNoEstudo(null, 'presumido') && !simplesNoEstudo(undefined, 'real') && simplesNoEstudo(null, 'simples') && simplesNoEstudo(null, null));
  ok('o porquê sem o regime no cadastro', porQueDoObjetivo(null) === 'Sem o regime de hoje no cadastro, a conta mostra os três.');
  ok('só os comparativos da lista valem', objetivoValido('todos') === 'todos' && objetivoValido('presumido_real') === 'presumido_real' && objetivoValido('simples_presumido') === 'simples_presumido' && objetivoValido('simples_real') === 'simples_real' && objetivoValido('simples') === null && objetivoValido(null) === null && objetivoValido('__proto__') === null);

  // os prazos por comparativo
  const pG = prazosDaEscolha('2026-11-11', 'presumido', 2027, null, { objetivo: 'presumido_real' });
  ok('Presumido × Real: sem o prazo de entrar no Simples, e a escolha que vale pro ano inteiro', pG.length === 1 && pG[0].titulo === 'Presumido ou Real em 2027'
    && /A escolha vale pro ano inteiro: não dá pra trocar no meio de 2027 \(Lei 9\.718, art\. 13, §1º; Lei 9\.430, art\. 3º\)\.$/.test(pG[0].texto), pG);
  const pT = prazosDaEscolha('2026-11-11', 'presumido', 2027, null, { objetivo: 'todos' });
  ok('com o Simples: a janela de entrada (a de 2027 fechou em 15/10/2026, a Res. CGSN 194/2026) e o Presumido ou Real sem a frase do ano inteiro', pT.length === 2 && pT[0].titulo === 'Entrar no Simples' && /^A janela de 2027 fechou em 15\/10\/2026\. A próxima é de 01 a 30\/09\/2027, pra 2028\.$/.test(pT[0].texto)
    && !/vale pro ano inteiro/.test(pT[1].texto), pT);
  ok('com o Simples vedado: antes, tirar os impedimentos', /Antes, a empresa precisa tirar os impedimentos do cadastro\.$/.test(prazosDaEscolha('2026-11-11', 'presumido', 2027, null, { objetivo: 'todos', vedado: true })[0].texto)
    && /Antes, a empresa precisa tirar os impedimentos do cadastro\.$/.test(prazosDaEscolha('2026-08-11', 'real', 2027, null, { vedado: true })[0].texto));
  ok('até 15/10/2026, a de 2027 ainda aberta; nos outros anos, de 01 a 30/09', /^A opção vai de 01\/09 a 15\/10\/2026, /.test(prazosDaEscolha('2026-10-15', 'real', 2027)[0].texto)
    && prazosDaEscolha('2026-10-16', 'real', 2027)[0].titulo === 'Entrar no Simples' && /^A opção vai de 01 a 30\/09\/2027, /.test(prazosDaEscolha('2027-09-30', 'real', 2028)[0].texto)
    && /^A janela de 2028 fechou em 30\/09\/2027\. A próxima é de 01 a 30\/09\/2028, pra 2029\.$/.test(prazosDaEscolha('2027-10-01', 'real', 2028)[0].texto));
  ok('sem as opções, como antes (com o Simples)', prazosDaEscolha('2026-11-11', 'presumido', 2027).length === 2);
  const pS = prazosDaEscolha('2026-11-11', 'simples', 2027, null, { objetivo: 'presumido_real' });
  ok('a do Simples que compara só o Presumido com o Real: o prazo de sair fica, o do IBS/CBS por fora sai', pS.some(x => x.titulo === 'Sair do Simples em 2027') && !pS.some(x => /IBS\/CBS por fora/.test(x.titulo)) && pS.some(x => x.titulo === 'Presumido ou Real em 2027'));

  // as premissas a testar por comparativo
  const eG = { atividades: [{ tipo: 'comercio', receita: 1000000, aliqIcms: 17, pctMonofasico: 0, redIcmsSimples: 40 }], compras: 500000, aliqCreditoIcms: 12, regimeAtual: 'presumido' };
  const eS = { ...eG, regimeAtual: 'simples' };
  const tT = premissasParaTestar(eS, {}), tG = premissasParaTestar(eG, {}, ['presumido', 'real']);
  ok('a do Simples que compara os três: a redução do ICMS no DAS vale teste, a alíquota zero de PIS/Cofins não (no Simples ela paga no DAS)', tT.some(t => t.campo === 'atividades.0.redIcmsSimples')
    && !tT.some(t => /pctAliqZero|pctMonofasico/.test(t.campo)) && premissasParaTestar(eS, {}, ['simples', 'presumido', 'real']).length === tT.length, tT.map(t => t.campo));
  const tP = premissasParaTestar(eG, {});
  ok('a do Presumido que compara os três: a alíquota zero vale teste (o PIS/Cofins de hoje entra no lucro do Real pela DRE), com o que mexe no DAS', tP.some(t => t.campo === 'atividades.0.pctAliqZero')
    && tP.some(t => t.campo === 'atividades.0.redIcmsSimples') && tP.length === tT.length + 1, tP.map(t => t.campo));
  ok('a do Simples que compara só o Presumido com o Real: a alíquota zero também vale teste', premissasParaTestar(eS, {}, ['presumido', 'real']).some(t => t.campo === 'atividades.0.pctAliqZero'));
  const zero = tG.find(t => t.campo === 'atividades.0.pctAliqZero');
  ok('Presumido × Real: sem o que só mexe no DAS, e com as vendas com alíquota zero de PIS/Cofins (100%), com o que conferir', !tG.some(t => /redIcmsSimples|pctMonofasico/.test(t.campo)) && zero && zero.valores.join() === '100'
    && zero.rotulo === 'as vendas com alíquota zero de PIS/Cofins' && /confira se o produto tem alíquota zero \(a Lei 10\.925\/2004: óleos vegetais, arroz, carnes, leite, higiene…\) ou é monofásico\.$/.test(zero.confira), tG.map(t => t.campo));
  // com duas atividades, o teste diz de qual é: com o Simples na comparação, o serviço leva o anexo; sem ele, é "serviços"
  const eDuas = { ...eG, atividades: [eG.atividades[0], { tipo: 'servico_r', receita: 200000, aliqIss: 3 }] };
  const issG = premissasParaTestar(eDuas, {}, ['presumido', 'real']).find(t => t.campo === 'atividades.1.aliqIss'), issT = premissasParaTestar(eDuas, {}).find(t => t.campo === 'atividades.1.aliqIss');
  ok('o nome da atividade no teste do ISS: "serviços" no Presumido × Real, com o anexo quando o Simples está na comparação', issG && issG.rotulo === 'o ISS (serviços)' && issT && issT.rotulo === 'o ISS (serviços do fator r (anexo v ou iii))'
    && !premissasParaTestar(eDuas, {}, ['presumido', 'real']).some(t => /anexo|fator r/i.test(t.rotulo) || /\bDAS\b/.test(t.rotulo)), premissasParaTestar(eDuas, {}, ['presumido', 'real']).map(t => t.rotulo));
  const comAtiv = a => ({ ...eG, atividades: [{ ...eG.atividades[0], ...a }] });
  ok('informada, já com parte em alíquota zero ou com toda a venda monofásica, a alíquota zero não entra no teste; com parte monofásica, entra',
    !premissasParaTestar(eG, { 'atividades.0.pctAliqZero': { fonte: 'confirmado' } }, ['presumido', 'real']).some(t => /pctAliqZero/.test(t.campo))
    && !premissasParaTestar(comAtiv({ pctAliqZero: 30 }), {}, ['presumido', 'real']).some(t => /pctAliqZero/.test(t.campo))
    && !premissasParaTestar(comAtiv({ pctMonofasico: 100 }), {}, ['presumido', 'real']).some(t => /pctAliqZero/.test(t.campo))
    && premissasParaTestar(comAtiv({ pctMonofasico: 30 }), {}, ['presumido', 'real']).some(t => /pctAliqZero/.test(t.campo)));
  // o teste com o lucro da contabilidade: a DRE já descontou o PIS/Cofins de hoje (30.295). Com a DRE em R$ 115.000, o lucro
  // do Real de 2027 é 115.000 + 140.295 − 154.070 = 101.225 (acima do empate de 95.000: Presumido); com alíquota zero em
  // toda a venda (fora da Cesta Básica Nacional: 10% da alíquota de abril a dezembro, LC 224 — 0,365% × 830.000 × 9/12 =
  // 2.272,125), os tributos de hoje caem pra 112.272,125 e o lucro, pra 115.000 + 112.272,125 − 154.070 = 73.202,125
  // (abaixo do empate: Real) — a premissa vira o resultado
  const e115 = { ...eG, lucroContabil: 115000, regimes: ['presumido', 'real'] };
  const c115 = comparar(e115);
  ok('a conta à mão: com a DRE em R$ 115.000, lucro do Real de 2027 em R$ 101.225 e o Presumido mais barato', perto(c115.anos[1].real.lucro, 101225) && c115.decisao.melhor === 'presumido');
  const v115 = testarPremissas(e115, premissasParaTestar(e115, {}, ['presumido', 'real'])).find(t => /pctAliqZero/.test(t.campo));
  ok('com alíquota zero em toda a venda, o lucro do Real cai pra R$ 73.202,13 e o mais barato vira o Real', v115.muda && v115.variantes[0].melhor === 'real' && perto(v115.variantes[0].totais.real, 110000 + 44070 + 0.24 * 73202.125, 0.02), v115.variantes);

  // o que o sistema diz do lucro da contabilidade e das vendas sem PIS/Cofins ao abrir a empresa
  const sisG = entradaDoSistema({ cliente: { regime_tributario: 'Lucro Presumido', cnae_principal: '4711-3/02', uf: 'RS' } });
  ok('o lucro da contabilidade falta no sistema (a DRE), e as vendas com alíquota zero de PIS/Cofins ficam no padrão a conferir', sisG.origens.lucroContabil.fonte === 'padrao' && /^falta no sistema: a DRE$/.test(sisG.origens.lucroContabil.texto)
    && sisG.origens['atividades.0.pctAliqZero'].fonte === 'padrao' && /nenhuma — confira/.test(sisG.origens['atividades.0.pctAliqZero'].texto) && /Lei 10\.925\/2004/.test(sisG.origens['atividades.0.pctAliqZero'].dica)
    && /No Simples, paga no DAS/.test(sisG.origens['atividades.0.pctAliqZero'].dica) && /as da Cesta Básica Nacional \(LC 214, Anexos I e XV\) seguem com zero; as outras pagam 10% da alíquota desde abril de 2026 \(LC 224\/2025\)/.test(sisG.origens['atividades.0.pctAliqZero'].dica) && sisG.origens.ajustesLalur.fonte === 'padrao', sisG.origens['atividades.0.pctAliqZero']);
}

console.log('=== o RAT e terceiros pelas guias do Domínio (a ponte), na empresa do Presumido ou do Real ===');
{
  // 12 meses: folha de R$ 10.000, base do INSS dos empregados de R$ 10.000, RAT de R$ 150 (1,5% com o FAP) e terceiros de R$ 580 (5,8%)
  const guia = (extra = {}) => Array.from({ length: 12 }, (_, i) => { const d = new Date(Date.UTC(2025, 9 + i, 1)); return { codigo: 1, competencia: d.toISOString().slice(0, 7), receita_bruta: 100000, receita_mercadorias: 100000, receita_servicos: 0,
    salarios: 10000, decimo_terceiro: 0, pro_labore_valor: 3000, base_inss: 10000, inss_rat: 150, inss_terceiros: 580, ...extra }; });
  const g = entradaDoSistema({ cliente: { regime_tributario: 'Lucro Presumido', cnae_principal: '4711-3/02', uf: 'RS' }, dominio: guia() });
  ok('no Presumido: o RAT (1,5%, já com o FAP) e terceiros (5,8%) das guias, com a origem da ponte', g.entrada.rat === 1.5 && g.entrada.fap === 1 && g.entrada.terceiros === 5.8 && g.origens.rat.fonte === 'ponte' && g.origens.terceiros.fonte === 'ponte' && g.origens.fap.fonte === 'ponte'
    && g.origens.rat.texto === 'Domínio, pela ponte: RAT com o FAP de 1,5% nas guias de out/25 a set/26' && g.origens.terceiros.texto === 'Domínio, pela ponte: 5,8% nas guias de out/25 a set/26', [g.entrada.rat, g.entrada.terceiros, g.origens.rat]);
  ok('com o RAT da ponte, ele não vai pro teste das premissas', !premissasParaTestar({ ...g.entrada, folha: 120000 }, g.origens).some(t => t.campo === 'rat') && premissasParaTestar({ ...g.entrada, folha: 120000 }, { ...g.origens, rat: { fonte: 'padrao' } }).some(t => t.campo === 'rat'));
  const s = entradaDoSistema({ cliente: { regime_tributario: 'Simples Nacional', cnae_principal: '4711-3/02', uf: 'RS' }, dominio: guia({ inss_rat: 0, inss_terceiros: 0, receita_simples: 100000 }) });
  ok('no Simples a guia não tem o RAT (a CPP está no DAS): fica o padrão', s.entrada.rat === undefined && s.origens.rat.fonte === 'padrao' && s.origens.terceiros.fonte === 'padrao');
  ok('guia com RAT zerado, fora da faixa ou sem a base: fica o padrão', entradaDoSistema({ cliente: { regime_tributario: 'Lucro Real' }, dominio: guia({ inss_rat: 0 }) }).origens.rat.fonte === 'padrao'
    && entradaDoSistema({ cliente: { regime_tributario: 'Lucro Real' }, dominio: guia({ inss_rat: 900 }) }).origens.rat.fonte === 'padrao' && entradaDoSistema({ cliente: { regime_tributario: 'Lucro Real' }, dominio: guia({ base_inss: 0 }) }).origens.rat.fonte === 'padrao'
    && entradaDoSistema({ cliente: { regime_tributario: 'Lucro Real' }, dominio: guia({ base_inss: null, inss_rat: null, inss_terceiros: null }) }).origens.rat.fonte === 'padrao');
  ok('no Real, com o RAT de 3%', entradaDoSistema({ cliente: { regime_tributario: 'Lucro Real' }, dominio: guia({ inss_rat: 300 }) }).entrada.rat === 3);
}

console.log('=== a atividade pelas notas do Domínio e a presunção própria do CNAE (11/11/2026) ===');
{
  // Pedido do Samuel: "como temos acesso nas notas fiscais pela ponte da domínio, não ficaria mais fácil para o próprio
  // sistema apurar essa informação?" — a venda de mercadoria × serviço sai das notas; o que elas não dizem, o CNAE acusa
  const comps = ['2025-10', '2025-11', '2025-12', '2026-01', '2026-02', '2026-03', '2026-04', '2026-05', '2026-06', '2026-07', '2026-08', '2026-09'];
  const dom = (merc, serv, x = {}) => comps.map(c => ({ codigo: 7, competencia: c, receita_bruta: merc + serv, receita_mercadorias: merc, receita_servicos: serv, receita_simples: null,
    compras: 20000, servicos_tomados: 0, ativo_e_consumo: 0, salarios: 0, decimo_terceiro: 0, pro_labore_valor: 0, ...x }));
  const PRES = 'Lucro Presumido';
  const ind = entradaDoSistema({ cliente: { regime_tributario: PRES, cnae_principal: '1099-6/99 - Fabricação de outros produtos alimentícios', uf: 'RS' }, dominio: dom(50000, 0) });
  ok('a divisão medida nas notas: de onde veio, o período e as partes', ind.divisao && ind.divisao.fonte === 'ponte' && ind.divisao.de === '2025-10' && ind.divisao.ate === '2026-09' && ind.divisao.n === 12
    && ind.divisao.mercadorias === 600000 && ind.divisao.servicos === 0 && ind.lida === true && ind.especial === null, ind.divisao);
  const oInd = ind.origens['atividades.0.tipo'];
  ok('a indústria com 100% de mercadoria nas notas: a origem da atividade é a ponte, sem mandar conferir', ind.entrada.atividades.length === 1 && ind.entrada.atividades[0].tipo === 'industria' && oInd.fonte === 'ponte'
    && oInd.texto === 'Domínio, pela ponte: toda a receita das notas de out/25 a set/26 é venda de mercadoria' && !/confira/.test(oInd.texto) && /comércio ou indústria, pelo CNAE do cadastro \(1099-6\/99 - Fabricação/.test(oInd.dica), oInd);
  ok('o anexo, que as notas não dizem, fica à parte (só pra quando o Simples está no estudo)', oInd.simples === 'o anexo, pelo CNAE do cadastro (1099-6/99 - Fabricação de outros produtos alimentícios): confira'
    && !/[Aa]nexo|Simples/.test(oInd.texto + oInd.dica), oInd.simples);
  const mis = entradaDoSistema({ cliente: { regime_tributario: PRES, cnae_principal: '8020-0/01', uf: 'RS' }, dominio: dom(14, 36000) });
  ok('serviço com um resto de mercadoria: cada linha com a parte dela nas notas', mis.entrada.atividades.length === 2 && mis.origens['atividades.0.tipo'].texto === 'Domínio, pela ponte: 0,04% da receita das notas de out/25 a set/26 é venda de mercadoria'
    && mis.origens['atividades.1.tipo'].texto === 'Domínio, pela ponte: 99,96% da receita das notas de out/25 a set/26 é de serviço' && mis.origens['atividades.0.tipo'].simples === 'o anexo está no padrão: confira',
    [mis.origens['atividades.0.tipo'], mis.origens['atividades.1.tipo']]);
  const sem = entradaDoSistema({ cliente: { regime_tributario: PRES, cnae_principal: '4754-7/01 - Comércio varejista de móveis', uf: 'RS' } });
  ok('sem a ponte: sem medida, a atividade pelo CNAE do cadastro, com a dica do que conferir', sem.divisao === null && sem.lida === false && sem.origens['atividades.0.tipo'].fonte === 'cadastro'
    && sem.origens['atividades.0.tipo'].texto === 'pelo CNAE do cadastro (4754-7/01 - Comércio varejista de móveis) — confira' && /venda de mercadoria \(no Presumido, presume 8% no IRPJ e 12% na CSLL\) ou serviço \(32% nos dois\)/.test(sem.origens['atividades.0.tipo'].dica));
  const zerada = entradaDoSistema({ cliente: { regime_tributario: PRES, cnae_principal: '6462-0/00', uf: 'RS' }, dominio: dom(0, 0) });
  ok('a ponte leu e o Domínio não tem nota: sem medida, mas lida', zerada.divisao === null && zerada.lida === true && zerada.especial.id === 'holding');
  // o Simples com a apuração no Domínio: o anexo apurado segue sendo a origem; a divisão é medida do mesmo jeito
  const simp = entradaDoSistema({ cliente: { regime_tributario: 'Simples Nacional', cnae_principal: '4754-7/01', uf: 'RS' },
    dominio: dom(50000, 0, { receita_simples: 50000, receita_anexo_1: 50000, receita_anexo_2: 0, receita_anexo_3: 0, receita_anexo_4: 0, receita_anexo_5: 0 }) });
  ok('com a apuração do Simples, a origem é o anexo apurado (sem a parte "confira o anexo")', simp.origens['atividades.0.tipo'].texto === 'Domínio, pela ponte: Anexo I na apuração do Simples' && !simp.origens['atividades.0.tipo'].simples && simp.divisao.fonte === 'ponte');
  ok('o período curto: sem o "anualizado"; com menos de 12 meses, diz quantos', periodoCurto({ de: '2025-10', ate: '2026-09', n: 12 }) === 'out/25 a set/26' && periodoCurto({ de: '2026-05', ate: '2026-09', n: 5 }) === 'mai/26 a set/26 (5 meses)'
    && periodoCurto({ de: '2026-09', ate: '2026-09', n: 1 }) === 'set/26 a set/26 (1 mês)');
  // o relatório solto na tela que separa as saídas dos serviços também diz a atividade
  const mesesRel = comps.map(c => ({ competencia: c, saidas: 70000, servicos: 30000, total: 100000 }));
  const rel = aplicarRelatorios(sem.entrada, sem.origens, { resVen: { meses: mesesRel }, campos: {} });
  ok('o relatório de saídas e serviços solto na tela: cada linha com a atividade dita por ele', rel.entrada.atividades.length === 2 && rel.origens['atividades.0.tipo'].fonte === 'dominio'
    && rel.origens['atividades.0.tipo'].texto === 'venda de mercadoria, pelas saídas e serviços do Domínio de out/25 a set/26' && /^serviço, pelas saídas e serviços do Domínio/.test(rel.origens['atividades.1.tipo'].texto), rel.origens['atividades.0.tipo']);

  // a presunção própria pelo CNAE principal (Lei 9.249/1995, arts. 15 e 20)
  const P = c => presuncaoPeloCnae(c);
  ok('comércio, indústria e serviço comuns: sem presunção própria', [null, '', '47', '4754-7/01', '1042-2/00', '8020-0/01', '6920-6/01', '0161-0/03', '4732-6/00', '8630-5/03', '8650-0/02', '6821-8/01'].every(c => P(c) === null));
  ok('a revenda de combustível (o posto e o GLP): 1,6% e 12%, só na parte do combustível', ['4731-8/00', '4784-9/00 - Comércio varejista de GLP'].every(c => P(c).id === 'combustivel' && P(c).irpj === 1.6 && P(c).csll === 12 && P(c).toda === false)
    && /SC Cosit 25\/2023/.test(P('4784-9/00').base) && P('4784-9/00 - Comércio varejista de GLP').cnae === '4784-9/00');
  ok('o transporte de carga: 8% e 12%, na receita toda', ['4930-2/02', '4911-6/00', '5011-4/01', '5012-2/01', '5021-1/02', '5120-0/00'].every(c => P(c).id === 'carga' && P(c).irpj === 8 && P(c).csll === 12 && P(c).toda === true));
  ok('o transporte de passageiros: 16% e 12%, na receita toda', ['4929-9/01', '4921-3/01', '4922-1/02', '4923-0/01', '4924-8/00', '4912-4/03', '4950-7/00', '5011-4/02', '5012-2/02', '5022-0/01', '5091-2/01', '5099-8/01', '5111-1/00', '5112-9/01']
    .every(c => P(c).id === 'passageiros' && P(c).irpj === 16 && P(c).csll === 12 && P(c).toda === true));
  ok('o hospital e o diagnóstico: 8% e 12% com os requisitos (a conferir); a consulta fica de fora', ['8610-1/01', '8640-2/02', '8630-5/01', '8630-5/02', '8630-5/07'].every(c => P(c).id === 'hospitalar' && P(c).irpj === 8 && P(c).csll === 12 && !P(c).toda)
    && /sociedade empresária e segue as normas da Anvisa/.test(P('8610-1/01').regra));
  ok('a construção (41 a 43): 8% e 12% com todos os materiais; a incorporação é atividade imobiliária', ['4120-4/00', '4211-1/01', '4321-5/00', '4399-1/03'].every(c => P(c).id === 'construcao' && !P(c).toda) && P('4110-7/00').id === 'imoveis');
  ok('os imóveis próprios e a holding', ['6810-2/01', '6810-2/02', '6810-2/03'].every(c => P(c).id === 'imoveis') && ['6461-1/00', '6462-0/00', '6463-8/00'].every(c => P(c).id === 'holding' && P(c).irpj === null));
  ok('toda regra diz o que é, a base legal e, quando depende da empresa, o que fazer', ['4731-8/00', '4930-2/02', '4929-9/01', '8610-1/01', '4120-4/00', '6810-2/01', '6462-0/00'].every(c => { const x = P(c); return x.nome && x.regra && x.base && (x.toda || x.fazer) && !('cnaes' in x) && !('divisoes' in x); }));
  // o transporte entra na conta sozinho: o de passageiros em toda linha; o de carga, só na que não é 8% e 12%
  const pass = entradaDoSistema({ cliente: { regime_tributario: PRES, cnae_principal: '4929-9/01', uf: 'RS' }, dominio: dom(0, 40000) });
  ok('o transporte de passageiros: 16 e 12 na atividade, com a origem pelo CNAE e a base na dica', pass.especial.id === 'passageiros' && pass.entrada.atividades[0].presIrpj === 16 && pass.entrada.atividades[0].presCsll === 12
    && pass.origens['atividades.0.presIrpj'].fonte === 'cadastro' && pass.origens['atividades.0.presIrpj'].texto === 'pelo CNAE: transporte de passageiros' && /Lei 9\.249\/1995, art\. 15, §1º, II/.test(pass.origens['atividades.0.presCsll'].dica), pass.origens['atividades.0.presIrpj']);
  const cargaServ = entradaDoSistema({ cliente: { regime_tributario: PRES, cnae_principal: '4930-2/02', uf: 'RS' }, dominio: dom(30000, 10000) });
  ok('o transporte de carga: o conhecimento (mercadoria) já é 8 e 12; a nota de serviço passa a ser', cargaServ.entrada.atividades[0].presIrpj === undefined && !cargaServ.origens['atividades.0.presIrpj']
    && cargaServ.entrada.atividades[1].presIrpj === 8 && cargaServ.entrada.atividades[1].presCsll === 12 && cargaServ.origens['atividades.1.presIrpj'].texto === 'pelo CNAE: transporte de carga');
  const obra = entradaDoSistema({ cliente: { regime_tributario: PRES, cnae_principal: '4120-4/00', uf: 'RS' }, dominio: dom(0, 80000) });
  ok('a obra depende do contrato: o sistema não troca a presunção sozinho', obra.especial.id === 'construcao' && obra.entrada.atividades[0].presIrpj === undefined && !obra.origens['atividades.0.presIrpj']);
}

console.log('=== o lucro da contabilidade até onde ela está feita (11/11/2026, 20h11) ===');
{
  // a receita de out/25 a set/26, mês a mês (R$ 600.000 no total); a contabilidade está feita até jul/26
  const comps = ['2025-10', '2025-11', '2025-12', '2026-01', '2026-02', '2026-03', '2026-04', '2026-05', '2026-06', '2026-07', '2026-08', '2026-09'];
  const valores = [10000, 40000, 50000, 20000, 30000, 60000, 70000, 40000, 110000, 50000, 70000, 50000];
  const serie = comps.map((c, i) => ({ competencia: c, total: valores[i] }));
  ok('os meses do calendário de um a outro, os dois dentro', mesesDeAte('2025-11', '2026-02').join() === '2025-11,2025-12,2026-01,2026-02' && mesesDeAte('2026-07', '2026-07').join() === '2026-07'
    && mesesDeAte('2026-08', '2026-07').length === 0 && mesesDeAte('x', '2026-07').length === 0 && mesesDeAte('2020-01', '2030-12').length === 60);
  const j = janelaDaReceita(serie);
  ok('a janela da receita: de outubro a setembro, 12 meses, R$ 600.000', j.de === '2025-10' && j.ate === '2026-09' && j.meses.length === 12 && perto(j.receita, 600000) && perto(j.anual, 600000) && j.porMes.get('2026-06') === 110000);
  ok('sem a série, sem a janela', janelaDaReceita(null) === null && janelaDaReceita([]) === null && janelaDaReceita([{ competencia: '2026-01', total: 0 }]) === null);
  // a série com mais de 12 meses: só os 12 do calendário até o último
  ok('a série mais longa: os 12 meses até o último', (() => { const x = janelaDaReceita([{ competencia: '2025-08', total: 9 }, { competencia: '2025-09', total: 9 }, ...serie]); return x.de === '2025-10' && x.meses.length === 12 && perto(x.receita, 600000); })());
  // a empresa nova (5 meses): a receita vai a 12 meses
  const nova = serie.slice(7);
  ok('a empresa de 5 meses: a receita levada a 12', (() => { const x = janelaDaReceita(nova); return x.de === '2026-05' && x.meses.length === 5 && perto(x.receita, 320000) && perto(x.anual, 768000); })());

  // a DRE que o estudo pede: até onde a contabilidade está feita, dentro da janela
  const s = dreSugerida(serie, { faz: true, feitaAte: '2026-07' });
  ok('a DRE a pedir: de outubro a julho, 10 dos 12 meses, faltando agosto e setembro', s.de === '2025-10' && s.ate === '2026-07' && s.meses === 10 && s.total === 12 && s.faltam.join() === '2026-08,2026-09' && s.antes === false, s);
  ok('a contabilidade em dia (ou adiantada): a DRE dos 12 meses', dreSugerida(serie, { faz: true, feitaAte: '2026-09' }).ate === '2026-09' && dreSugerida(serie, { faz: true, feitaAte: '2026-10' }).faltam.length === 0);
  ok('a contabilidade parada antes da janela (ou sem mês feito): nenhum mês da receita', (() => { const a = dreSugerida(serie, { faz: true, feitaAte: '2025-09' }), b = dreSugerida(serie, { faz: true, feitaAte: null });
    return a.antes && a.ate === null && a.meses === 0 && a.faltam.length === 12 && b.antes; })());
  ok('sem o Controle, ou com a contabilidade fora do escritório: a janela inteira; sem a série, nada', dreSugerida(serie, null).ate === '2026-09' && dreSugerida(serie, { faz: false, feitaAte: null }).ate === '2026-09' && dreSugerida(null, { faz: true, feitaAte: '2026-07' }) === null);

  // o período da DRE do estudo e o fator que leva o lucro aos 12 meses: a receita dos 12 ÷ a dos meses da DRE
  // de outubro a julho, R$ 480.000 dos R$ 600.000: fator 1,25
  const p = periodoDaDre(serie, { lucroContabil: 40000, lucroDe: '2025-10', lucroAte: '2026-07', lucroReceita: 1 });
  ok('a DRE de outubro a julho: 10 meses, R$ 480.000 de receita, fator 1,25 (a receita de hoje, não a guardada)', p.de === '2025-10' && p.ate === '2026-07' && p.meses === 10 && perto(p.receita, 480000) && perto(p.fator, 1.25, 1e-9)
    && p.completo === false && p.faltam.join() === '2026-08,2026-09' && p.janela.meses === 12 && p.guardada === false, p);
  const p12 = periodoDaDre(serie, { lucroContabil: 40000 });
  ok('sem o período, a DRE é a dos 12 meses: fator 1', p12.de === '2025-10' && p12.ate === '2026-09' && p12.fator === 1 && p12.completo === true && p12.faltam.length === 0);
  ok('o período virado (de depois do até) vale como sem período', periodoDaDre(serie, { lucroDe: '2026-09', lucroAte: '2026-01' }).fator === 1);
  // a janela andou um mês (a receita agora vai de nov/25 a out/26): o período guardado saiu dela, e vale a receita guardada
  const serie2 = [...serie.slice(1), { competencia: '2026-10', total: 60000 }];
  const pg = periodoDaDre(serie2, { lucroContabil: 40000, lucroDe: '2025-10', lucroAte: '2026-07', lucroReceita: 480000 });
  ok('o período que saiu da janela: a receita guardada com o lucro, e a margem dela na receita de hoje (650.000 ÷ 480.000)', pg.guardada === true && perto(pg.receita, 480000) && perto(pg.fator, 650000 / 480000, 1e-9) && pg.faltam.join() === '2026-08,2026-09,2026-10', pg);
  ok('fora da janela e sem a receita guardada: pelo tempo (12 ÷ os meses da DRE)', perto(periodoDaDre(serie2, { lucroDe: '2025-10', lucroAte: '2026-07' }).fator, 1.2, 1e-9));
  // a empresa nova: a DRE dos 5 meses vai a 12 pela receita anualizada (768.000 ÷ 320.000 = 2,4)
  ok('a empresa de 5 meses: a DRE deles vai a 12 meses (fator 2,4)', perto(periodoDaDre(nova, { lucroContabil: 1 }).fator, 2.4, 1e-9) && periodoDaDre(nova, { lucroContabil: 1 }).completo === true);
  // o "e se" do assistente: o número já é o dos 12 meses
  ok('o lucro marcado como dos 12 meses (o "e se"): fator 1, mesmo na empresa nova', periodoDaDre(nova, { lucroContabil: 1, lucroAnual: true }).fator === 1 && periodoDaDre(serie, { lucroAnual: true, lucroDe: '2025-10', lucroAte: '2026-07' }).fator === 1);
  // sem a série (o estudo digitado à mão): só com o período e a receita que o estudo guardou
  ok('sem a série: sem o período, nada; com ele e a receita guardada, a margem na receita do estudo', periodoDaDre(null, { lucroContabil: 1 }) === null
    && perto(periodoDaDre(null, { lucroDe: '2025-10', lucroAte: '2026-07', lucroReceita: 480000, atividades: [{ receita: 600000 }] }).fator, 1.25, 1e-9)
    && periodoDaDre(null, { lucroDe: '2025-10', lucroAte: '2026-07' }).fator === 1);
  // os meses sem receita no período: o fator vai pelo tempo
  ok('a DRE de um mês sem receita no sistema: sem a margem, vai pelo tempo (12 ÷ 1)', (() => { const x = periodoDaDre([{ competencia: '2025-12', total: 100 }, { competencia: '2026-02', total: 100 }], { lucroDe: '2026-01', lucroAte: '2026-01' });
    return x.fator === 12 && x.meses === 1 && x.receita === null && x.guardada === false; })());
}

console.log('=== o resultado da contabilidade pela ponte do Domínio (11/11/2026, a versão 5): o lucro até onde ela está feita ===');
{
  // a receita de out/25 a set/26 (R$ 600.000); o resultado do Domínio mês a mês — novembro com prejuízo, e o IRPJ e a CSLL
  // lançados à parte; a contabilidade feita até jul/26
  const comps = ['2025-10', '2025-11', '2025-12', '2026-01', '2026-02', '2026-03', '2026-04', '2026-05', '2026-06', '2026-07', '2026-08', '2026-09'];
  const valores = [10000, 40000, 50000, 20000, 30000, 60000, 70000, 40000, 110000, 50000, 70000, 50000];
  const serie = comps.map((c, i) => ({ competencia: c, total: valores[i] }));
  const res = [1500.10, -2300.55, 4200, 900.45, 2100, 6100, 7300, 3800, 9900, 4500, 2500, 1200];
  const linhas = comps.map((c, i) => ({ codigo: 7, competencia: c, resultado_antes_ir: res[i], irpj_csll_lancados: 100, receitas_financeiras: 10, lanc_resultado: 20 + i }));
  const ctb = { faz: true, feitaAte: '2026-07' };
  ok('os campos do resultado e os do PIS/Cofins (os nove do CST entram nos da ponte)', CAMPOS_RESULTADO.join() === 'resultado_antes_ir,irpj_csll_lancados,receitas_financeiras,lanc_resultado'
    && CAMPOS_PISCOFINS.length === 9 && CAMPOS_PISCOFINS.every(c => CAMPOS_PONTE.includes(c)) && !CAMPOS_RESULTADO.some(c => CAMPOS_PONTE.includes(c)));
  const m = resultadoDaPonte(linhas);
  ok('o resultado mês a mês: os 12 meses, com o prejuízo de novembro', m.size === 12 && m.get('2025-11').resultado === -2300.55 && m.get('2025-11').lancamentos === 21 && m.get('2025-10').ircs === 100 && m.get('2025-10').financeiras === 10);
  ok('o mês que a ponte não leu (lanc_resultado nulo) fica de fora; o sem lançamento entra com o resultado nulo, nunca zero', (() => {
    const x = resultadoDaPonte([{ competencia: '2026-01', lanc_resultado: null, resultado_antes_ir: 5 }, { competencia: '2026-02', lanc_resultado: 0, resultado_antes_ir: null }, { competencia: 'x', lanc_resultado: 3 }, null]);
    return x.size === 1 && x.get('2026-02').lancamentos === 0 && x.get('2026-02').resultado === null; })());
  ok('dois códigos do Domínio na mesma empresa: fica o que tem mais lançamentos em conta de resultado (o resultado tem sinal)', (() => {
    const x = resultadoDaPonte([{ codigo: 1, competencia: '2026-03', lanc_resultado: 2, resultado_antes_ir: 9000 }, { codigo: 2, competencia: '2026-03', lanc_resultado: 40, resultado_antes_ir: -500 }, { codigo: 3, competencia: '2026-03', lanc_resultado: 0, resultado_antes_ir: null }]);
    return x.size === 1 && x.get('2026-03').resultado === -500 && x.get('2026-03').lancamentos === 40; })());
  const lista = listaDoResultado([...linhas].reverse());
  ok('a lista que o estudo guarda: os meses em ordem, só o resultado (sem o código do Domínio)', lista.length === 12 && lista[0].competencia === '2025-10' && lista[11].competencia === '2026-09' && Object.keys(lista[0]).join() === 'competencia,lancamentos,resultado,ircs,financeiras');

  // de outubro a julho: 1500,10 − 2300,55 + 4200 + 900,45 + 2100 + 6100 + 7300 + 3800 + 9900 + 4500 = 38.000,00
  const lp = lucroDaPonte(serie, ctb, linhas);
  ok('o lucro até onde o Controle dá a contabilidade como feita: de outubro a julho, R$ 38.000,00 em 10 meses, com a receita deles (R$ 480.000)', lp.de === '2025-10' && lp.ate === '2026-07' && lp.meses === 10 && lp.lucro === 38000 && lp.receita === 480000
    && lp.ircs === 1000 && lp.financeiras === 100 && lp.lancamentos === 245 && lp.falta === undefined, lp);
  ok('aceita as linhas, o mapa e a lista do estudo: o mesmo número', lucroDaPonte(serie, ctb, m).lucro === 38000 && lucroDaPonte(serie, ctb, lista).lucro === 38000);
  ok('com o mês escolhido: até setembro (os 12 meses, R$ 41.700,00) ou até dezembro (R$ 3.399,55), sem depender do Controle', lucroDaPonte(serie, ctb, lista, '2026-09').lucro === 41700 && lucroDaPonte(serie, null, lista, '2025-12').lucro === 3399.55
    && lucroDaPonte(serie, null, lista, '2025-12').meses === 3 && lucroDaPonte(serie, null, lista, '2025-12').receita === 100000);
  ok('o mês escolhido fora dos meses da receita: nada (não cai no mês do Controle)', lucroDaPonte(serie, ctb, lista, '2026-10') === null && lucroDaPonte(serie, ctb, lista, '2025-09') === null && lucroDaPonte(serie, ctb, lista, 'x') === null);
  ok('sem o Controle, com a contabilidade fora do escritório, parada antes da receita ou sem mês feito: o sistema não sabe até onde ir', lucroDaPonte(serie, null, lista) === null && lucroDaPonte(serie, { faz: false, feitaAte: null }, lista) === null
    && lucroDaPonte(serie, { faz: true, feitaAte: '2025-09' }, lista) === null && lucroDaPonte(serie, { faz: true, feitaAte: null }, lista) === null);
  ok('sem a série, ou sem nenhum mês lido pela ponte: nada', lucroDaPonte(null, ctb, lista) === null && lucroDaPonte(serie, ctb, []) === null && lucroDaPonte(serie, ctb, null) === null
    && lucroDaPonte(serie, ctb, linhas.map(l => ({ ...l, lanc_resultado: null }))) === null);
  ok('a contabilidade adiantada no Controle: a DRE vai só até o fim da receita', lucroDaPonte(serie, { faz: true, feitaAte: '2026-12' }, lista).ate === '2026-09');
  // a ponte sem o resultado de um mês do período
  const semMarco = lucroDaPonte(serie, ctb, linhas.filter(l => l.competencia !== '2026-03'));
  ok('um mês do período que a ponte não leu: sem o número, e diz qual', semMarco.lucro === undefined && semMarco.falta === 'nao_lido' && semMarco.quais.join() === '2026-03' && semMarco.ate === '2026-07', semMarco);
  ok('o mês com lançamento e sem o número também é "não lido"', lucroDaPonte(serie, ctb, linhas.map(l => (l.competencia === '2026-01' ? { ...l, resultado_antes_ir: null } : l))).falta === 'nao_lido');
  // o Controle dá o mês como feito, a empresa faturou e o Domínio não tem lançamento em conta de resultado: nunca lucro zero
  const semLanc = lucroDaPonte(serie, ctb, linhas.map(l => (['2026-06', '2026-07'].includes(l.competencia) ? { ...l, lanc_resultado: 0, resultado_antes_ir: null } : l)));
  ok('o mês com receita e sem lançamento em conta de resultado: a contabilidade dele não está no Domínio (nunca lucro zero)', semLanc.lucro === undefined && semLanc.falta === 'sem_lancamento' && semLanc.quais.join() === '2026-06,2026-07', semLanc);
  ok('o mês sem lançamento depois do mês do Controle não atrapalha', lucroDaPonte(serie, ctb, linhas.map(l => (l.competencia === '2026-09' ? { ...l, lanc_resultado: 0, resultado_antes_ir: null } : l))).lucro === 38000);
  // o mês sem receita e sem lançamento conta como zero (a empresa parada no mês)
  const serieFuro = serie.filter(x => x.competencia !== '2026-02');
  const furo = lucroDaPonte(serieFuro, ctb, linhas.map(l => (l.competencia === '2026-02' ? { ...l, lanc_resultado: 0, resultado_antes_ir: null } : l)));
  ok('o mês sem receita e sem lançamento: zero no resultado, e o lucro sai dos outros (R$ 35.900,00)', furo.lucro === 35900 && furo.meses === 10 && furo.receita === 450000, furo);

  // o lucro da ponte no estudo: o número, o período, a receita dos meses e a origem
  const e = { lucroAnual: true, atividades: [] }, o = {};
  ok('pôr no estudo: o lucro, de quando a quando, a receita desses meses e a origem da ponte (o "anual" sai)', aplicarLucroDaPonte(e, o, lp) === true && e.lucroContabil === 38000 && e.lucroDe === '2025-10' && e.lucroAte === '2026-07' && e.lucroReceita === 480000
    && !('lucroAnual' in e) && o.lucroContabil.fonte === 'ponte' && o.lucroContabil.texto === 'Domínio, pela ponte: o resultado da contabilidade de out/25 a jul/26' && o.lucroContabil.de === '2025-10' && o.lucroContabil.ate === '2026-07'
    && /antes do IRPJ e da CSLL e sem o zeramento do exercício \(245 lançamentos\)$/.test(o.lucroContabil.dica), [e, o]);
  ok('o período com a margem: o lucro da ponte vai aos 12 meses pela receita (fator 1,25)', (() => { const p = periodoDaDre(serie, e); return p.de === '2025-10' && p.ate === '2026-07' && perto(p.fator, 1.25, 1e-9) && p.guardada === false; })());
  ok('sem o número (falta o mês, sem lançamento, nada): não põe e não mexe no estudo', (() => { const e2 = { lucroContabil: 5 }, o2 = {};
    return aplicarLucroDaPonte(e2, o2, semLanc) === false && aplicarLucroDaPonte(e2, o2, semMarco) === false && aplicarLucroDaPonte(e2, o2, null) === false && e2.lucroContabil === 5 && !o2.lucroContabil; })());
  ok('o prejuízo entra com o sinal', (() => { const e2 = {}, o2 = {}; return aplicarLucroDaPonte(e2, o2, lucroDaPonte(serie, null, lista, '2025-11')) && e2.lucroContabil === -800.45 && e2.lucroReceita === 50000; })());
  ok('a origem sem a contagem dos lançamentos não inventa o número', !/lançamentos/.test(origemDoLucroDaPonte({ de: '2025-10', ate: '2026-07' }).dica));
}

console.log('=== o PIS/Cofins das vendas pelo CST das notas (a versão 5 da ponte) ===');
{
  // 12 meses de uma indústria do Presumido: R$ 100.000 por mês, tudo com CST — 70% com alíquota zero, 5% isenta, 25% tributada
  const mes = (i, extra = {}) => { const d = new Date(Date.UTC(2025, 9 + i, 1)); return { codigo: 1, competencia: d.toISOString().slice(0, 7), receita_bruta: 100000, receita_mercadorias: 100000, receita_servicos: 0,
    pc_tributada: 25000, pc_monofasica: 0, pc_st: 0, pc_aliquota_zero: 70000, pc_isenta: 5000, pc_sem_incidencia: 0, pc_suspensa: 0, pc_outras: 0, pc_sem_cst: 0, ...extra }; };
  const doze = extra => Array.from({ length: 12 }, (_, i) => mes(i, extra));
  const pc = pisCofinsDaPonte(doze());
  ok('a medida: 12 meses, toda a venda classificada, R$ 900.000 com alíquota zero ou isenta', pc.n === 12 && pc.de === '2025-10' && pc.ate === '2026-09' && pc.total === 1200000 && pc.classificada === 1200000 && pc.zero === 900000 && pc.isenta === 60000
    && pc.mono === 0 && pc.fora === 0 && pc.mercadorias === 1200000 && cstVale(pc), pc);
  ok('sem o bloco (a ponte antiga), ou sem venda: nada', pisCofinsDaPonte([{ competencia: '2026-01', receita_bruta: 5 }]) === null && pisCofinsDaPonte(doze({ pc_tributada: 0, pc_aliquota_zero: 0, pc_isenta: 0 })) === null && pisCofinsDaPonte(null) === null && !cstVale(null));
  const ind = { regime_tributario: 'Lucro Presumido', cnae_principal: '1041-4/00', uf: 'RS' };
  const g = entradaDoSistema({ cliente: ind, dominio: doze() });
  const a0 = g.entrada.atividades[0], oz = g.origens['atividades.0.pctAliqZero'];
  ok('a indústria do Presumido: 75% das vendas com alíquota zero ou isentas, pelas notas (a origem da ponte, com a marca do CST)', a0.tipo === 'industria' && a0.pctAliqZero === 75 && oz.fonte === 'ponte' && oz.cst === true
    && oz.texto === 'Domínio, pela ponte: 75% das vendas de mercadoria com alíquota zero ou isentas de PIS/Cofins nas notas de out/25 a set/26' && /Cesta Básica Nacional/.test(oz.dica) && /LC 224\/2025/.test(oz.dica), [a0, oz]);
  ok('a marca da Cesta Básica segue com a equipe (a nota não diz) e a indústria não ganha monofásico', a0.aliqZeroCesta === undefined && a0.pctMonofasico === undefined && !g.origens['atividades.0.pctMonofasico']);
  // sem alíquota zero nas notas: o zero medido (não é mais "padrão a conferir")
  const semZero = entradaDoSistema({ cliente: ind, dominio: doze({ pc_tributada: 100000, pc_aliquota_zero: 0, pc_isenta: 0 }) });
  ok('toda a venda tributada: zero medido, e a origem diz que as notas não têm', semZero.entrada.atividades[0].pctAliqZero === 0 && semZero.origens['atividades.0.pctAliqZero'].fonte === 'ponte'
    && semZero.origens['atividades.0.pctAliqZero'].texto === 'Domínio, pela ponte: nenhuma venda com alíquota zero de PIS/Cofins nas notas de out/25 a set/26');
  // medido pelas notas, o zero não é mais premissa a testar; no padrão (a ponte antiga), é
  const testada = or => premissasParaTestar(semZero.entrada, or, ['presumido', 'real']).some(t => /pctAliqZero$/.test(t.campo));
  ok('medida pelas notas, a alíquota zero sai do teste das premissas (no padrão, entra)', !testada(semZero.origens) && testada({ ...semZero.origens, 'atividades.0.pctAliqZero': { fonte: 'padrao' } }));
  // o comércio do Real com a revenda monofásica (CST 04) e a com substituição tributária (CST 05)
  const com = entradaDoSistema({ cliente: { regime_tributario: 'Lucro Real', cnae_principal: '4711-3/02', uf: 'RS' }, dominio: doze({ pc_tributada: 60000, pc_monofasica: 30000, pc_st: 2500, pc_aliquota_zero: 7500, pc_isenta: 0 }) });
  const ac = com.entrada.atividades[0];
  ok('o comércio do Real: 32,5% de revenda monofásica ou com substituição tributária e 7,5% com alíquota zero, pelas notas', ac.tipo === 'comercio' && ac.pctMonofasico === 32.5 && ac.pctAliqZero === 7.5 && com.origens['atividades.0.pctMonofasico'].cst === true
    && com.origens['atividades.0.pctMonofasico'].texto === 'Domínio, pela ponte: 32,5% das vendas de mercadoria de revenda monofásica ou com substituição tributária de PIS/Cofins nas notas de out/25 a set/26'
    && com.origens['atividades.0.pctAliqZero'].texto === 'Domínio, pela ponte: 7,5% das vendas de mercadoria com alíquota zero de PIS/Cofins nas notas de out/25 a set/26', [ac, com.origens['atividades.0.pctMonofasico']]);
  ok('o comércio sem monofásico nas notas: zero medido', (() => { const x = entradaDoSistema({ cliente: { regime_tributario: 'Lucro Real', cnae_principal: '4711-3/02' }, dominio: doze({ pc_tributada: 100000, pc_aliquota_zero: 0, pc_isenta: 0 }) });
    return x.entrada.atividades[0].pctMonofasico === 0 && x.origens['atividades.0.pctMonofasico'].texto === 'Domínio, pela ponte: nenhuma revenda monofásica de PIS/Cofins nas notas de out/25 a set/26'; })());
  // a indústria com revenda monofásica: a conta não separa, e a nota avisa
  const indMono = entradaDoSistema({ cliente: ind, dominio: doze({ pc_tributada: 80000, pc_monofasica: 20000, pc_aliquota_zero: 0, pc_isenta: 0 }) });
  ok('a indústria com CST 04: o monofásico não entra na atividade, e a nota manda conferir', indMono.entrada.atividades[0].pctMonofasico === undefined
    && indMono.notas.some(n => /^As notas têm 20% das vendas de mercadoria como revenda monofásica ou com substituição tributária de PIS\/Cofins \(CST 04 e 05\), e a atividade está como indústria/.test(n)));
  // a exportação e a suspensão (CST 08 e 09): o comparativo não separa
  const exp = entradaDoSistema({ cliente: ind, dominio: doze({ pc_tributada: 60000, pc_aliquota_zero: 0, pc_isenta: 0, pc_sem_incidencia: 30000, pc_suspensa: 10000 }) });
  ok('a venda sem incidência ou com suspensão (a exportação): a nota diz os 40% e que a conta põe o PIS/Cofins nelas', exp.notas.some(n => /^As notas têm 40% das vendas sem incidência ou com suspensão de PIS\/Cofins \(CST 08 e 09/.test(n)) && exp.entrada.atividades[0].pctAliqZero === 0
    && !g.notas.some(n => /CST 08 e 09/.test(n)));
  // o Simples: o item não tem o CST (a venda cai toda em pc_sem_cst) — a medida não vale, e nada muda
  const simples = entradaDoSistema({ cliente: { regime_tributario: 'Simples Nacional', cnae_principal: '4711-3/02', uf: 'RS' }, dominio: doze({ receita_simples: 100000, pc_tributada: 0, pc_aliquota_zero: 0, pc_isenta: 0, pc_sem_cst: 100000 }) });
  ok('no Simples (a venda sem CST): a alíquota zero segue no padrão a conferir, sem falar do CST', simples.origens['atividades.0.pctAliqZero'].fonte === 'padrao' && simples.origens['atividades.0.pctAliqZero'].texto === 'padrão: nenhuma — confira'
    && simples.entrada.atividades[0].pctAliqZero === undefined && !cstVale(pisCofinsDaPonte(doze({ pc_tributada: 0, pc_aliquota_zero: 0, pc_isenta: 0, pc_sem_cst: 100000 }))));
  // o Presumido com a nota sem CST ou com CST 49/99 em boa parte da venda: segue a conferir, e a origem diz quanto tem CST
  const pouco = entradaDoSistema({ cliente: ind, dominio: doze({ pc_tributada: 40000, pc_aliquota_zero: 20000, pc_isenta: 0, pc_outras: 30000, pc_sem_cst: 10000 }) });
  ok('o Presumido com só 60% da venda com o CST: padrão a conferir, dizendo os 60%', pouco.origens['atividades.0.pctAliqZero'].fonte === 'padrao' && pouco.entrada.atividades[0].pctAliqZero === undefined
    && pouco.origens['atividades.0.pctAliqZero'].texto === 'padrão: nenhuma — confira (só 60% das vendas têm o CST do PIS/Cofins nas notas do Domínio)' && /Lei 10\.925/.test(pouco.origens['atividades.0.pctAliqZero'].dica));
  ok('com 95% ou mais da venda com o CST, a medida vale; com 94%, não', cstVale(pisCofinsDaPonte(doze({ pc_tributada: 25000, pc_aliquota_zero: 65000, pc_isenta: 5000, pc_sem_cst: 5000 })))
    && !cstVale(pisCofinsDaPonte(doze({ pc_tributada: 25000, pc_aliquota_zero: 64000, pc_isenta: 5000, pc_sem_cst: 6000 }))));
  // a empresa com mercadoria e serviço: a parte com alíquota zero é sobre a venda de mercadoria
  const misto = entradaDoSistema({ cliente: ind, dominio: doze({ receita_bruta: 100000, receita_mercadorias: 80000, receita_servicos: 20000, pc_tributada: 40000, pc_aliquota_zero: 60000, pc_isenta: 0 }) });
  ok('com serviço junto: os 60 mil com alíquota zero são 75% da venda de mercadoria (80 mil)', misto.entrada.atividades.find(a => a.tipo === 'industria').pctAliqZero === 75);
  // a ponte antiga (sem os campos do CST): tudo como antes
  const antiga = entradaDoSistema({ cliente: ind, dominio: doze().map(({ competencia, receita_bruta, receita_mercadorias, receita_servicos }) => ({ codigo: 1, competencia, receita_bruta, receita_mercadorias, receita_servicos })) });
  ok('sem a versão 5 da ponte: o padrão a conferir de antes', antiga.origens['atividades.0.pctAliqZero'].fonte === 'padrao' && antiga.origens['atividades.0.pctAliqZero'].texto === 'padrão: nenhuma — confira' && antiga.entrada.atividades[0].pctAliqZero === undefined);
}

console.log('=== o PIS/Cofins pela apuração do Domínio, quando o CST das notas não cobre a venda (12/11/2026) ===');
{
  // 12 meses de uma indústria do Presumido, de out/25 a set/26: R$ 50.000 por mês, com R$ 5.000 de ICMS destacado (a
  // receita sem o ICMS: R$ 45.000). As notas só têm o CST em 60% da venda (a medida das notas não vale)
  const mes = (i, extra = {}) => { const d = new Date(Date.UTC(2025, 9 + i, 1)); return { codigo: 1, competencia: d.toISOString().slice(0, 7), receita_bruta: 50000, receita_mercadorias: 50000, receita_servicos: 0,
    icms_saidas: 5000, icms_st_saidas: 0, ipi_saidas: 0, pc_tributada: 20000, pc_monofasica: 0, pc_st: 0, pc_aliquota_zero: 10000, pc_isenta: 0, pc_sem_incidencia: 0, pc_suspensa: 0, pc_outras: 20000, pc_sem_cst: 0,
    base_pis_cofins: 0, pis_apurado: 0, cofins_apurada: 0, creditos_pis_cofins: 0, pis_cofins_a_recolher: 0, ...extra }; };
  const doze = f => Array.from({ length: 12 }, (_, i) => mes(i, f ? f(i, mes(i).competencia) : {}));
  // a alíquota zero que recolhe 10% desde abril de 2026: nada na base cheia; de abril em diante, 0,365% de R$ 45.000 = R$ 164,25
  const lc = doze((i, c) => (c >= '2026-04' ? { pis_cofins_a_recolher: 164.25 } : {}));
  const ap = apuracaoPisCofins(lc);
  ok('as colunas da apuração estão entre as que o estudo lê da ponte', CAMPOS_APURACAO.every(c => CAMPOS_PONTE.includes(c)) && CAMPOS_APURACAO.includes('pis_cofins_a_recolher') && CAMPOS_APURACAO.includes('icms_saidas') && MES_LC224 === '2026-04');
  ok('a alíquota zero da LC 224: 12 meses, nada na base cheia, nada antes de abril e 0,365% da receita sem o ICMS depois', ap.n === 12 && ap.de === '2025-10' && ap.ate === '2026-09' && ap.receita === 600000 && ap.liquida === 540000
    && ap.cheia === 0 && ap.nPos === 6 && perto(ap.taxaPos, 0.00365, 1e-9) && ap.taxaPre === 0 && perto(ap.cobertura, 1, 1e-9) && ap.conclui === 'zero_lc224', ap);
  // toda a venda na base cheia: a base é a receita sem o ICMS, o débito é 3,65% dela e o saldo a recolher é o débito
  const cheia = doze(() => ({ base_pis_cofins: 45000, pis_apurado: 292.5, cofins_apurada: 1350, pis_cofins_a_recolher: 1642.5 }));
  ok('toda a venda na base cheia: conclui que paga', apuracaoPisCofins(cheia).conclui === 'paga' && perto(apuracaoPisCofins(cheia).cheia, 1, 1e-9) && apuracaoPisCofins(cheia).taxaPos === 0);
  ok('o saldo a recolher zerado (a guia já paga) não muda: a base cheia é que diz', apuracaoPisCofins(doze(() => ({ base_pis_cofins: 45000, pis_apurado: 292.5, cofins_apurada: 1350, pis_cofins_a_recolher: 0 }))).conclui === 'paga');
  ok('o ICMS-ST e o IPI destacados também saem da receita', (() => { const x = apuracaoPisCofins(doze(() => ({ icms_st_saidas: 3000, ipi_saidas: 2000, base_pis_cofins: 40000, pis_apurado: 260, cofins_apurada: 1200, pis_cofins_a_recolher: 1460 })));
    return x.liquida === 480000 && perto(x.cheia, 1, 1e-9) && x.conclui === 'paga'; })());
  // o que não conclui
  const nao = f => apuracaoPisCofins(doze(f));
  ok('parte da venda fora da base (90%): não conclui', nao(() => ({ base_pis_cofins: 40500, pis_apurado: 263.25, cofins_apurada: 1215, pis_cofins_a_recolher: 1478.25 })).conclui === null && perto(nao(() => ({ base_pis_cofins: 40500 })).cheia, 0.9, 1e-9));
  ok('a base maior que a receita (o regime de caixa, meses juntos): não conclui', nao(() => ({ base_pis_cofins: 70000, pis_apurado: 455, cofins_apurada: 2100, pis_cofins_a_recolher: 2555 })).conclui === null);
  ok('com crédito (o não cumulativo): não conclui', nao(() => ({ base_pis_cofins: 45000, pis_apurado: 742.5, cofins_apurada: 3420, creditos_pis_cofins: 900, pis_cofins_a_recolher: 3262.5 })).conclui === null);
  ok('nada recolhido nunca e nada na base: não conclui (Cesta Básica, monofásica, exportação, ou a apuração que não é feita no Domínio)', nao(() => ({})).conclui === null && nao(() => ({})).cheia === 0);
  ok('recolhimento além da base antes de abril de 2026: não é a LC 224, não conclui', nao(() => ({ pis_cofins_a_recolher: 164.25 })).conclui === null);
  ok('o recolhido depois de abril longe dos 0,365% (0,2% e 0,5%): não conclui', nao((i, c) => (c >= '2026-04' ? { pis_cofins_a_recolher: 90 } : {})).conclui === null && nao((i, c) => (c >= '2026-04' ? { pis_cofins_a_recolher: 225 } : {})).conclui === null);
  ok('perto dos 0,365% (0,34% e 0,40%): conclui', nao((i, c) => (c >= '2026-04' ? { pis_cofins_a_recolher: 153 } : {})).conclui === 'zero_lc224' && nao((i, c) => (c >= '2026-04' ? { pis_cofins_a_recolher: 180 } : {})).conclui === 'zero_lc224');
  ok('só 2 meses depois de abril de 2026: não conclui a alíquota zero', apuracaoPisCofins(lc.slice(0, 8)).conclui === null && apuracaoPisCofins(lc.slice(0, 8)).nPos === 2);
  ok('a apuração em menos de metade da receita, ou em menos de 3 meses: não conclui', apuracaoPisCofins(cheia.map((m, i) => (i < 8 ? { ...m, pis_cofins_a_recolher: null } : m))).conclui === null
    && apuracaoPisCofins(cheia.map((m, i) => (i < 10 ? { ...m, pis_cofins_a_recolher: null } : m))).n === 2 && apuracaoPisCofins(cheia.map((m, i) => (i < 5 ? { ...m, pis_cofins_a_recolher: null } : m))).conclui === 'paga');
  ok('sem a apuração (a ponte antiga, quem não apura) ou sem receita: nada', apuracaoPisCofins(doze(() => ({ pis_cofins_a_recolher: null }))) === null && apuracaoPisCofins([]) === null && apuracaoPisCofins(null) === null
    && apuracaoPisCofins(doze(() => ({ receita_bruta: 0 }))) === null);

  // no estudo: a indústria do Presumido com o CST em 60% da venda
  const ind = { regime_tributario: 'Lucro Presumido', cnae_principal: '1041-4/00', uf: 'RS' };
  const g = entradaDoSistema({ cliente: ind, dominio: lc });
  const a0 = g.entrada.atividades[0], oz = g.origens['atividades.0.pctAliqZero'];
  ok('a alíquota zero pela apuração: 100% das vendas, fora da Cesta Básica, com a origem da ponte e a marca da apuração', a0.pctAliqZero === 100 && a0.aliqZeroCesta === false && oz.fonte === 'ponte' && oz.apuracao === true && !oz.cst
    && oz.texto === 'Domínio, pela ponte: pela apuração do PIS/Cofins de out/25 a set/26, a venda é de alíquota zero (ou isenta) e recolhe 10% da alíquota desde abril de 2026 (0,37% da receita sem o ICMS)'
    && /LC 224\/2025/.test(oz.dica) && /Cesta Básica Nacional/.test(oz.dica), [a0, oz]);
  ok('medida pela apuração, a alíquota zero sai do teste das premissas', !premissasParaTestar(g.entrada, g.origens, ['presumido', 'real']).some(t => /pctAliqZero$/.test(t.campo)));
  const gp = entradaDoSistema({ cliente: ind, dominio: cheia });
  ok('toda a venda na base cheia: zero medido pela apuração', gp.entrada.atividades[0].pctAliqZero === 0 && gp.origens['atividades.0.pctAliqZero'].apuracao === true
    && gp.origens['atividades.0.pctAliqZero'].texto === 'Domínio, pela ponte: pela apuração do PIS/Cofins de out/25 a set/26, toda a venda entrou na base do PIS/Cofins (nenhuma com alíquota zero)');
  const gn = entradaDoSistema({ cliente: ind, dominio: doze(() => ({ base_pis_cofins: 40500, pis_apurado: 263.25, cofins_apurada: 1215, pis_cofins_a_recolher: 1478.25 })) });
  ok('sem conclusão: segue no padrão a conferir, com o que as notas e a apuração mostram', gn.entrada.atividades[0].pctAliqZero === undefined && gn.origens['atividades.0.pctAliqZero'].fonte === 'padrao'
    && gn.origens['atividades.0.pctAliqZero'].texto === 'padrão: nenhuma — confira (só 60% das vendas têm o CST do PIS/Cofins nas notas do Domínio; pela apuração do PIS/Cofins de out/25 a set/26, 90% da receita sem o ICMS entrou na base cheia)',
    gn.origens['atividades.0.pctAliqZero']);
  // a conta de 2026 do Presumido: só os 10% da alíquota, de abril a dezembro. Desde 09/12/2026 a conta tira o ICMS destacado
  // nas notas (10% das vendas, icmsDaPonte), a mesma base da apuração: 0,365% de R$ 540.000 (600.000 − 10%) × 9/12 =
  // R$ 1.478,25 — no padrão, seriam 3,65% de R$ 540.000 = R$ 19.710,00 (antes, com o ICMS de 17% do padrão, R$ 1.363,28 e
  // R$ 18.177,00)
  const cg = comparar({ ...g.entrada, regimes: ['presumido', 'real'] });
  const pisCofins = r => r.itens.filter(i => i.tributo === 'PIS' || i.tributo === 'Cofins').reduce((t, i) => t + i.valor, 0);
  ok('a conta do Presumido de 2026: PIS/Cofins de R$ 1.478,25 (0,365% da receita sem o ICMS destacado, de abril a dezembro), não os R$ 19.710,00 de 3,65% em tudo', cg.anos[0].ano === 2026 && perto(pisCofins(cg.anos[0].presumido), 1478.25, 0.01)
    && perto(pisCofins(comparar({ ...gn.entrada, regimes: ['presumido', 'real'] }).anos[0].presumido), 19710, 0.01), pisCofins(cg.anos[0].presumido));
  ok('a base acima da receita: a origem diz o porquê provável', /156% da receita sem o ICMS entrou na base cheia \(a base passa da receita: regime de caixa ou meses apurados juntos\)\)$/.test(
    entradaDoSistema({ cliente: ind, dominio: doze(() => ({ base_pis_cofins: 70200, pis_apurado: 456.3, cofins_apurada: 2106, pis_cofins_a_recolher: 2562.3 })) }).origens['atividades.0.pctAliqZero'].texto));
  // o Real (não cumulativo: o saldo tem crédito) não usa a apuração; e o CST completo segue valendo na frente
  const gr = entradaDoSistema({ cliente: { ...ind, regime_tributario: 'Lucro Real' }, dominio: lc });
  ok('no Real, a apuração não decide: o padrão a conferir, só com o CST', gr.origens['atividades.0.pctAliqZero'].fonte === 'padrao' && gr.origens['atividades.0.pctAliqZero'].texto === 'padrão: nenhuma — confira (só 60% das vendas têm o CST do PIS/Cofins nas notas do Domínio)');
  const gc = entradaDoSistema({ cliente: ind, dominio: lc.map(m => ({ ...m, pc_tributada: 12500, pc_aliquota_zero: 37500, pc_outras: 0 })) });
  ok('com o CST em toda a venda, vale a medida das notas (75%), não a da apuração', gc.entrada.atividades[0].pctAliqZero === 75 && gc.origens['atividades.0.pctAliqZero'].cst === true && !gc.origens['atividades.0.pctAliqZero'].apuracao);
  ok('dois códigos do Domínio na mesma empresa: o maior de cada número (como o resto da ponte)', mesesDaPonte([...lc, ...lc.map(m => ({ ...m, codigo: 2, pis_cofins_a_recolher: m.pis_cofins_a_recolher / 2, icms_saidas: 1000 }))]).find(m => m.competencia === '2026-05').pis_cofins_a_recolher === 164.25);
}

console.log('=== os meses de antes de a empresa vir pro escritório (27/11/2026): a abertura de balanço e o RBT12 ===');
{
  // a empresa que veio de outro escritório em agosto de 2026: o Domínio daqui não tem nada de nov/25 a jun/26; a folha
  // começa em julho, as notas em agosto, e o lançamento de 01/08 traz a receita e o resultado de janeiro a julho
  const z = c => ({ competencia: c, receita_bruta: 0, receita_simples: null, notas_saida: 0, notas_entrada: 0, receita_lancada: 0, salarios: 0, decimo_terceiro: 0, pro_labore_valor: 0,
    compras: 0, servicos_tomados: 0, ativo_e_consumo: 0, lancamentos: 0, lanc_resultado: 0, resultado_antes_ir: null });
  const linhas = ['2025-11', '2025-12', '2026-01', '2026-02', '2026-03', '2026-04', '2026-05', '2026-06'].map(z);
  linhas.push({ ...z('2026-07'), salarios: 5000, pro_labore_valor: 2000 });
  linhas.push({ ...z('2026-08'), receita_bruta: 100000, receita_simples: 100000, notas_saida: 30, receita_lancada: 800000, salarios: 4000, pro_labore_valor: 2000, compras: 40000, lancamentos: 900, lanc_resultado: 80, resultado_antes_ir: 200000 });
  linhas.push({ ...z('2026-09'), receita_bruta: 110000, receita_simples: 110000, notas_saida: 32, receita_lancada: 110000, salarios: 4000, pro_labore_valor: 2000, compras: 44000, lancamentos: 800, lanc_resultado: 70, resultado_antes_ir: 30000 });
  linhas.push({ ...z('2026-10'), receita_bruta: 90000, receita_simples: 90000, notas_saida: 28, receita_lancada: 90000, salarios: 4000, pro_labore_valor: 2000, compras: 36000, lancamentos: 700, lanc_resultado: 60, resultado_antes_ir: 25000 });
  // o PGDAS de out/26: o RBT12 (out/25 a set/26) com out/25 a dez/25 a 90 mil por mês
  const pgdas = [{ competencia: '2026-09', receita_mes: 110000, receita_12_meses: 1060000 }, { competencia: '2026-10', receita_mes: 90000, receita_12_meses: 1180000 }];
  const cli = { id: 'v1', nome_principal: 'VEIO DE OUTRO LTDA', regime_tributario: 'Simples Nacional', cnae_principal: '4711-3/02', uf: 'RS', data_abertura: '2019-03-01' };
  const ab = aberturaDaPonte(mesesDaPonte(linhas));
  ok('a abertura do ano: agosto, com a receita de janeiro a julho (700 mil) nos 7 meses sem faturamento aqui', ab.length === 1 && ab[0].competencia === '2026-08' && ab[0].de === '2026-01' && ab[0].ate === '2026-07'
    && ab[0].receita === 700000 && ab[0].cobre.join() === mesesDeAte('2026-01', '2026-07').join() && ab[0].resto === 700000, ab);
  const an = antesDoEscritorio({ meses: linhas, pgdas, abertura: cli.data_abertura });
  ok('antes do escritório: jan a jul pela abertura (100 mil cada) e out a dez/25 pelo que sobra do RBT12 (90 mil cada)',
    mesesDeAte('2026-01', '2026-07').every(c => an.estimados.get(c).total === 100000 && an.estimados.get(c).estimado === 'abertura' && an.estimados.get(c).abertura === '2026-08')
    && ['2025-10', '2025-11', '2025-12'].every(c => an.estimados.get(c).total === 90000 && an.estimados.get(c).estimado === 'rbt12') && an.estimados.size === 10
    && an.rbt12.competencia === '2026-10' && an.rbt12.resto === 270000, [...an.estimados]);
  ok('a divisão fecha no centavo: a última parte leva a sobra', (() => { const a2 = antesDoEscritorio({ meses: linhas.map(m => (m.competencia === '2026-08' ? { ...m, receita_lancada: 800000.10 } : m)) });
    const v = mesesDeAte('2026-01', '2026-07').map(c => a2.estimados.get(c).total); return v.slice(0, 6).every(x => x === 100000.01) && v[6] === 100000.04; })());
  ok('sem a data da abertura no cadastro, o RBT12 não entra (só a abertura de balanço)', (() => { const a3 = antesDoEscritorio({ meses: linhas, pgdas }); return a3.estimados.size === 7 && a3.rbt12 === null; })());
  ok('a empresa aberta em dez/25: o RBT12 só nos meses depois da abertura dela', (() => { const a4 = antesDoEscritorio({ meses: linhas, pgdas, abertura: '2025-12-10' }); return a4.estimados.get('2025-12').total === 270000 && !a4.estimados.has('2025-11') && !a4.estimados.has('2025-10'); })());
  ok('a empresa de sempre (o Domínio tem todos os meses e o RBT12 bate): nada estimado', (() => {
    const sempre = mesesDeAte('2025-10', '2026-10').map(c => ({ ...z(c), receita_simples: 100000, receita_bruta: 100000, notas_saida: 10, receita_lancada: 100000, lancamentos: 50, lanc_resultado: 20, resultado_antes_ir: 10000 }));
    const a5 = antesDoEscritorio({ meses: sempre, pgdas: [{ competencia: '2026-10', receita_mes: 100000, receita_12_meses: 1200000 }], abertura: '2010-01-01' });
    return a5.estimados.size === 0 && a5.aberturas.length === 0;
  })());
  ok('janeiro, um mês de antes com lançamento ou sem a receita lançada a mais: não é abertura', aberturaDaPonte(mesesDaPonte(linhas.map(m => (m.competencia === '2026-03' ? { ...m, lancamentos: 4 } : m)))).length === 0
    && aberturaDaPonte(mesesDaPonte(linhas.map(m => (m.competencia === '2026-08' ? { ...m, receita_lancada: 100000 } : m)))).length === 0);

  const sis = entradaDoSistema({ cliente: cli, pgdas, dominio: linhas });
  ok('a receita dos 12 meses: nov/25 a out/26 com os meses de antes (180 mil + 700 mil + 300 mil), e não ago a out anualizado (1,2 mi)',
    perto(sis.entrada.atividades[0].receita, 1180000) && sis.entrada.meses.reduce((t, v) => t + v, 0) === sis.entrada.atividades[0].receita && sis.entrada.meses[10] === 90000, sis.entrada.atividades[0].receita);
  ok('a origem da receita diz de onde veio cada parte',
    sis.origens['atividades.0.receita'].texto.replace(/\u00a0/g, ' ') === 'Domínio, pela ponte: a receita da apuração do Simples de ago/26 a out/26 (3 meses); antes de a empresa vir pro escritório, jan/26 a jul/26 pela abertura de balanço de ago/26 (R$ 700.000,00 de receita lançada pelo escritório anterior) e nov/25 a dez/25 pelo RBT12 do PGDAS de out/26 (R$ 1.180.000,00), por igual em cada mês'
    && /abertura de balanço/.test(sis.origens['atividades.0.receita'].dica), sis.origens['atividades.0.receita']);
  ok('a folha e o pró-labore desde julho (o primeiro mês da folha aqui), as compras desde agosto: os meses de antes não contam como zero',
    sis.entrada.folha === 51000 && sis.entrada.proLabore === 24000 && sis.entrada.compras === 480000
    && /de jul\/26 a out\/26 \(4 meses, anualizado\)/.test(sis.origens.folha.texto) && /de ago\/26 a out\/26 \(3 meses, anualizado\)/.test(sis.origens.compras.texto), [sis.entrada.folha, sis.entrada.proLabore, sis.entrada.compras]);
  // a abertura lançada no último mês do escritório anterior (29/11/2026): julho tem só os lançamentos dela (a receita e o
  // resultado de janeiro a julho), sem nota nem folha daqui; as notas e o pró-labore começam em agosto
  const z0 = c => ({ ...z(c), salarios: 0, pro_labore_valor: 0 });
  const fim = ['2025-11', '2025-12', '2026-01', '2026-02', '2026-03', '2026-04', '2026-05', '2026-06'].map(z0);
  fim.push({ ...z0('2026-07'), receita_lancada: 700000, lancamentos: 55, lanc_resultado: 27, resultado_antes_ir: 200000 });
  fim.push({ ...z0('2026-08'), receita_bruta: 100000, receita_simples: 100000, notas_saida: 30, notas_entrada: 35, receita_lancada: 100000, pro_labore_valor: 2000, compras: 40000, servicos_tomados: 300, lancamentos: 85, lanc_resultado: 46, resultado_antes_ir: 30000 });
  fim.push({ ...z0('2026-09'), receita_bruta: 110000, receita_simples: 110000, notas_saida: 32, notas_entrada: 35, receita_lancada: 110000, pro_labore_valor: 2000, compras: 44000, servicos_tomados: 300, lancamentos: 79, lanc_resultado: 41, resultado_antes_ir: 30000 });
  fim.push({ ...z0('2026-10'), receita_bruta: 90000, receita_simples: 90000, notas_saida: 28, notas_entrada: 43, receita_lancada: 90000, pro_labore_valor: 2000, compras: 36000, servicos_tomados: 300, lancamentos: 68, lanc_resultado: 33, resultado_antes_ir: 25000 });
  const mf = mesesDaPonte(fim);
  ok('a abertura no último mês do escritório anterior: julho, com a receita de janeiro a julho', (() => { const a = aberturaDaPonte(mf); return a.length === 1 && a[0].competencia === '2026-07' && a[0].receita === 700000 && a[0].cobre.length === 7; })());
  ok('as compras, as despesas com nota e o pró-labore dos 3 meses daqui são anualizados: o mês da abertura não conta como zero',
    somaDaPonte(mf, ['compras'], ATIVO_FISCAL).soma === 480000 && somaDaPonte(mf, ['compras'], ATIVO_FISCAL).n === 3 && somaDaPonte(mf, ['compras'], ATIVO_FISCAL).de === '2026-08'
    && somaDaPonte(mf, ['servicos_tomados', 'ativo_e_consumo'], ATIVO_FISCAL).soma === 3600 && somaDaPonte(mf, ['pro_labore_valor'], ATIVO_FOLHA).soma === 24000
    && somaDaPonte(mf, ['salarios', 'decimo_terceiro'], ATIVO_FOLHA).soma === 0 && somaDaPonte(mf, ['salarios', 'decimo_terceiro'], ATIVO_FOLHA).n === 3, somaDaPonte(mf, ['compras'], ATIVO_FISCAL));
  const sf = entradaDoSistema({ cliente: cli, pgdas, dominio: fim });
  ok('no estudo: compras de 480 mil e pró-labore de 24 mil nos 12 meses (antes, 120 mil e 6 mil: os de 3 meses como os de 12), sem empregados',
    sf.entrada.compras === 480000 && sf.entrada.proLabore === 24000 && sf.entrada.folha === 0 && /de ago\/26 a out\/26 \(3 meses, anualizado\)/.test(sf.origens.compras.texto)
    && /sem empregados na folha de ago\/26 a out\/26/.test(sf.origens.folha.texto), [sf.entrada.compras, sf.entrada.proLabore, sf.origens.compras.texto, sf.origens.folha.texto]);
  ok('um mês de antes com lançamento que não é a abertura (a contabilidade daqui já tinha começado): os meses seguem contando como zero',
    somaDaPonte(mesesDaPonte(fim.map(m => (m.competencia === '2026-06' ? { ...m, lancamentos: 12 } : m))), ['compras'], ATIVO_FISCAL).n === 12
    && somaDaPonte(mesesDaPonte(fim.map(m => (m.competencia === '2026-07' ? { ...m, receita_lancada: 0 } : m))), ['compras'], ATIVO_FISCAL).n === 12);
  ok('a série tem as marcas: os estimados, os meses que a abertura cobre e o mês dela', (() => {
    const m = new Map(sis.serie.map(x => [x.competencia, x]));
    return m.get('2025-11').estimado === 'rbt12' && m.get('2026-03').estimado === 'abertura' && m.get('2026-03').coberto === '2026-08' && m.get('2026-08').aberturaDe === '2026-01' && !m.get('2026-09').estimado;
  })());
  const j = janelaDaReceita(sis.serie);
  ok('a janela vai de nov/25 a out/26, e a DRE começa em janeiro (o resultado da abertura traz jan a jul)', j.de === '2025-11' && j.ate === '2026-10' && j.dre === '2026-01' && j.aberturas.join() === '2026-08' && j.cobertos.get('2026-01') === '2026-08');
  const ctb = { faz: true, feitaAte: '2026-09', inicio: '2026-08' };
  const sug = dreSugerida(sis.serie, ctb);
  ok('a DRE pedida: de jan/26 até onde a contabilidade está feita (set/26); nov/25, dez/25 e out/26 entram pela margem', sug.de === '2026-01' && sug.ate === '2026-09' && sug.meses === 9 && sug.faltam.join() === '2025-11,2025-12,2026-10', sug);
  const res = listaDoResultado(linhas);
  const lp = lucroDaPonte(sis.serie, ctb, res);
  ok('o lucro pela ponte: o resultado de jan a set (o de agosto traz jan a jul), com a receita de jan a set — e agosto não é "atípico"',
    lp.de === '2026-01' && lp.ate === '2026-09' && lp.meses === 9 && lp.lucro === 230000 && lp.receita === 910000 && lp.atipicos.length === 0 && lp.aberturas.join() === '2026-08', lp);
  ok('a origem do lucro diz da abertura', /\(o de jan\/26 a jul\/26 veio na abertura de balanço de ago\/26\)$/.test(origemDoLucroDaPonte(lp).texto));
  const e = { ...sis.entrada };
  aplicarLucroDaPonte(e, {}, lp);
  const pd = periodoDaDre(sis.serie, e);
  ok('o período da DRE e o fator: a receita de 12 meses ÷ a de jan a set', pd.de === '2026-01' && pd.ate === '2026-09' && pd.receita === 910000 && perto(pd.fator, 1180000 / 910000, 1e-9) && pd.janela.dre === '2026-01' && pd.faltam.join() === '2025-11,2025-12,2026-10', pd);
  ok('a DRE que termina antes da abertura não tem o resultado de jan a jul: falta (nunca lucro zero)', (() => { const x = lucroDaPonte(sis.serie, ctb, res, '2026-06'); return x.falta === 'sem_lancamento' && x.quais.join() === mesesDeAte('2026-01', '2026-06').join(); })());

  // a abertura no último mês do escritório anterior (julho, sem o faturamento dele aqui), com o Controle começando em agosto
  // e nada feito ainda aqui: a DRE é a de lá, de janeiro a julho
  const l2 = linhas.map(m => (m.competencia === '2026-07' ? { ...m, salarios: 0, pro_labore_valor: 0, receita_lancada: 630000, lancamentos: 30, lanc_resultado: 30, resultado_antes_ir: 150000 }
    : m.competencia === '2026-08' ? { ...m, receita_lancada: 100000, resultado_antes_ir: 20000 } : m));
  const s2 = serieDaEmpresa({ cliente: cli, pgdas, dominio: l2 });
  const j2 = janelaDaReceita(s2.serie);
  ok('a abertura em julho: ela cobre jan a jul (90 mil cada), e julho é o mês da abertura', s2.antes.aberturas[0].competencia === '2026-07' && s2.antes.estimados.get('2026-07').total === 90000
    && s2.serie.find(x => x.competencia === '2026-07').aberturaDe === '2026-01' && j2.dre === '2026-01');
  const ctb2 = { faz: true, feitaAte: null, inicio: '2026-08' };
  const lp2 = lucroDaPonte(s2.serie, ctb2, listaDoResultado(l2));
  ok('com nada feito aqui, a DRE vai até a abertura (a contabilidade do escritório anterior): jan a jul', dreSugerida(s2.serie, ctb2).ate === '2026-07' && lp2.lucro === 150000 && lp2.receita === 630000, lp2);
  ok('com agosto feito aqui, vai até agosto', lucroDaPonte(s2.serie, { ...ctb2, feitaAte: '2026-08' }, listaDoResultado(l2)).lucro === 170000);

  // a empresa do grupo: a receita dela também com os meses de antes, e o ano-calendário com janeiro a outubro
  const rg = receitaDaEmpresa({ cliente: { ...cli, id: 'v2', nome_principal: 'OUTRA DO GRUPO' }, pgdas, dominio: linhas });
  ok('a empresa dos sócios: a receita dos 12 meses com os meses de antes', perto(rg.receita, 1180000) && /antes de a empresa vir pro escritório/.test(rg.origem.texto));
  const sit = situacaoDoGrupo(sis.serie, [{ nome: 'OUTRA DO GRUPO', serie: rg.serie }]);
  ok('o ano-calendário do grupo: janeiro a outubro das duas (2 × 1 mi), não só agosto a outubro', sit.meses === 10 && perto(sit.acumulado, 2000000), sit);
  ok('a série do relatório solto mantém as marcas da abertura no mês que ele traz', (() => {
    const m = mesclarSerie(sis.serie, [{ competencia: '2026-03', total: 120000 }, { competencia: '2026-08', total: 101000 }]);
    const mar = m.find(x => x.competencia === '2026-03'), ago = m.find(x => x.competencia === '2026-08');
    return mar.total === 120000 && !mar.estimado && mar.coberto === '2026-08' && ago.aberturaDe === '2026-01' && m.find(x => x.competencia === '2025-11').estimado === 'rbt12';
  })());
  ok('a empresa de sempre não muda: sem as marcas, a DRE começa no primeiro mês da janela', (() => {
    const sempre = mesesDeAte('2025-11', '2026-10').map(c => ({ competencia: c, total: 100000 }));
    const js = janelaDaReceita(sempre); return js.dre === '2025-11' && js.estimados.length === 0 && js.cobertos.size === 0;
  })());
}

console.log('=== o ICMS das vendas e o crédito das compras pela ponte (09/12/2026) ===');
{
  // o comércio do Presumido de R$ 50.000 por mês: R$ 4.500 de ICMS destacado nas vendas (9%) e R$ 2.700 creditado nas
  // compras de R$ 30.000 (9%)
  const mes = (i, extra = {}) => ({ codigo: 7, competencia: new Date(Date.UTC(2025, 9 + i, 1)).toISOString().slice(0, 7), receita_bruta: 50000, receita_mercadorias: 50000, receita_servicos: 0,
    compras: 30000, servicos_tomados: 0, ativo_e_consumo: 0, icms_saidas: 4500, icms_compras: 2700, ...extra });
  const doze = f => Array.from({ length: 12 }, (_, i) => mes(i, f ? f(i) : {}));
  const ic = icmsDaPonte(doze());
  ok('icmsDaPonte: 9% das vendas e 9% das compras, nos 12 meses', ic.vendas.n === 12 && ic.vendas.de === '2025-10' && ic.vendas.ate === '2026-09' && ic.vendas.base === 600000 && ic.vendas.icms === 54000
    && perto(ic.vendas.taxa, 0.09, 1e-12) && ic.credito.n === 12 && ic.credito.base === 360000 && ic.credito.icms === 32400 && perto(ic.credito.taxa, 0.09, 1e-12), ic);
  ok('a leitura do estudo pede o ICMS das vendas e o das compras', CAMPOS_ICMS.every(c => CAMPOS_PONTE.includes(c)) && CAMPOS_PONTE.includes('icms_saidas') && ICMS_TETO === 0.3);
  ok('só os meses que a ponte leu (a ponte antiga, sem o bloco, fica fora); com menos de 3, nada daquela parte', (() => {
    const v = icmsDaPonte(doze(i => (i < 10 ? { icms_saidas: null } : {})));
    const w = icmsDaPonte(doze(i => (i < 9 ? { icms_saidas: null, icms_compras: null } : { icms_saidas: 6000 })));
    return v.vendas === null && v.credito.n === 12 && w.vendas.n === 3 && w.vendas.de === '2026-07' && perto(w.vendas.taxa, 0.12, 1e-12) && w.credito.n === 3; })());
  ok('sem venda de mercadoria nem compras: nada', icmsDaPonte(doze(() => ({ receita_mercadorias: 0, compras: 0 }))) === null && icmsDaPonte([]) === null && icmsDaPonte(null) === null);

  const pres = { regime_tributario: 'Lucro Presumido', cnae_principal: '4744-0/01 - Comércio varejista de ferragens e ferramentas', uf: 'RS' };
  const g = entradaDoSistema({ cliente: pres, dominio: doze() });
  const a0 = g.entrada.atividades[0], oi = g.origens['atividades.0.aliqIcms'];
  ok('no Presumido: o ICMS das vendas é o destacado (9%), com a origem da ponte e a marca', a0.tipo === 'comercio' && a0.aliqIcms === 9 && oi.fonte === 'ponte' && oi.icms === true
    && oi.texto === 'Domínio, pela ponte: o ICMS destacado nas notas de venda é 9% das vendas de mercadoria, de out/25 a set/26', oi);
  ok('e o crédito das compras é o creditado (9%); o imposto embutido nas compras fica nos 12% do padrão', g.entrada.aliqCreditoIcms === 9 && g.origens.aliqCreditoIcms.fonte === 'ponte' && g.origens.aliqCreditoIcms.icms === true
    && g.origens.aliqCreditoIcms.texto === 'Domínio, pela ponte: o ICMS creditado nas notas de compra é 9% das compras, de out/25 a set/26'
    && g.entrada.pctImpostoEmbutido === 12 && g.origens.pctImpostoEmbutido.fonte === 'padrao' && g.origens.pctImpostoEmbutido.texto === 'padrão: 12% — confira', [g.entrada.aliqCreditoIcms, g.origens.aliqCreditoIcms, g.entrada.pctImpostoEmbutido]);
  ok('medidos, os dois saem do teste das premissas', !premissasParaTestar(g.entrada, g.origens, ['presumido', 'real']).some(t => t.campo === 'aliqCreditoIcms' || /aliqIcms$/.test(t.campo))
    && premissasParaTestar(entradaDoSistema({ cliente: pres, dominio: doze(() => ({ icms_saidas: null, icms_compras: null })) }).entrada, entradaDoSistema({ cliente: pres, dominio: doze(() => ({ icms_saidas: null, icms_compras: null })) }).origens, ['presumido', 'real'])
      .filter(t => t.campo === 'aliqCreditoIcms' || /aliqIcms$/.test(t.campo)).length === 2);
  // a conta do ICMS de 2026 no Presumido: R$ 54.000 de débito (9% de R$ 600.000) menos R$ 32.400 de crédito (9% de
  // R$ 360.000) = R$ 21.600 — no padrão, 17% e 12%: R$ 102.000 − R$ 43.200 = R$ 58.800
  const icmsDe = r => r.itens.filter(i => i.tributo === 'ICMS').reduce((t, i) => t + i.valor, 0);
  const cg = comparar({ ...g.entrada, regimes: ['presumido', 'real'] });
  const cp = comparar({ ...g.entrada, aliqCreditoIcms: 12, atividades: g.entrada.atividades.map(a => ({ ...a, aliqIcms: 17 })), regimes: ['presumido', 'real'] });
  ok('a conta do ICMS de 2026 no Presumido: R$ 21.600 (o destacado menos o creditado), não os R$ 58.800 do padrão', perto(icmsDe(cg.anos[0].presumido), 21600, 0.01) && perto(icmsDe(cp.anos[0].presumido), 58800, 0.01),
    [icmsDe(cg.anos[0].presumido), icmsDe(cp.anos[0].presumido)]);
  // com a venda com ICMS-ST que o caso da Reforma mediu (25%): a alíquota vira a que dá o mesmo ICMS sobre a venda sem ST
  // (9% ÷ 0,75 = 12%), e o crédito também, sobre as compras sem ST — a conta dá os mesmos R$ 21.600
  const gs = entradaDoSistema({ cliente: pres, caso: { sim_obs: { input: {}, dominio: { vendas: { mercadorias: 600000, st: 150000 } } } }, dominio: doze() });
  const as = gs.entrada.atividades[0];
  ok('com 25% da venda com ICMS-ST: 12% sobre a venda sem ST e sobre as compras sem ST, o mesmo ICMS', as.pctST === 25 && as.aliqIcms === 12 && gs.entrada.aliqCreditoIcms === 12
    && / \(12% sobre a venda sem ICMS-ST, que a conta separa\)$/.test(gs.origens['atividades.0.aliqIcms'].texto) && / \(12% sobre as compras sem ICMS-ST\)$/.test(gs.origens.aliqCreditoIcms.texto)
    && perto(icmsDe(comparar({ ...gs.entrada, regimes: ['presumido', 'real'] }).anos[0].presumido), 21600, 0.01), [as, gs.origens['atividades.0.aliqIcms']]);
  const gb = entradaDoSistema({ cliente: pres, dominio: doze(() => ({ icms_saidas: 2000 })) });
  const g12 = entradaDoSistema({ cliente: pres, dominio: doze(() => ({ icms_saidas: 6000 })) });
  ok('o destacado abaixo de 10% (4%, 9%): a nota pede a parte das vendas com ICMS-ST, só com o Simples no estudo; com 12%, ou com o ST já medido, sem a nota', gb.entrada.atividades[0].aliqIcms === 4
    && gb.notasSimples.some(n => /^O ICMS destacado nas vendas é 4% das vendas de mercadoria/.test(n)) && gb.notas.some(n => /ICMS destacado nas vendas é 4%/.test(n))
    && g.notasSimples.some(n => /^O ICMS destacado nas vendas é 9%/.test(n)) && g12.entrada.atividades[0].aliqIcms === 12 && !g12.notas.some(n => /ICMS destacado nas vendas é/.test(n))
    && !gs.notas.some(n => /ICMS destacado nas vendas é/.test(n)));
  ok('no Real, o mesmo', entradaDoSistema({ cliente: { ...pres, regime_tributario: 'Lucro Real' }, dominio: doze() }).entrada.atividades[0].aliqIcms === 9);
  const gsn = entradaDoSistema({ cliente: { ...pres, regime_tributario: 'Simples Nacional' }, dominio: doze(() => ({ receita_simples: 50000, receita_anexo_1: 50000 })) });
  ok('no Simples, nada: a venda não destaca o ICMS e o creditado nas compras não é o crédito que ela teria', gsn.entrada.atividades[0].aliqIcms === undefined && gsn.origens['atividades.0.aliqIcms'].fonte === 'padrao'
    && gsn.entrada.aliqCreditoIcms === undefined && gsn.origens.aliqCreditoIcms.fonte === 'padrao' && gsn.entrada.pctImpostoEmbutido === undefined, [gsn.entrada.atividades[0], gsn.origens.aliqCreditoIcms]);
  const gr = entradaDoSistema({ cliente: { ...pres, cnae_principal: '5611-2/01 - Restaurantes e similares' }, dominio: doze() });
  ok('o restaurante do RS fica com a regra da refeição (o RDA e a base reduzida a 60%)', gr.entrada.atividades[0].aliqIcms === 12 && gr.origens['atividades.0.aliqIcms'].fonte === 'padrao'
    && gr.origens.aliqCreditoIcms.fonte === 'padrao' && gr.entrada.rda === 'melhor');
  ok('o destacado acima de 30% das vendas não vale (o número não fecha): o das vendas fica no padrão, o das compras vale', (() => {
    const x = entradaDoSistema({ cliente: pres, dominio: doze(() => ({ icms_saidas: 16000 })) });
    return x.origens['atividades.0.aliqIcms'].fonte === 'padrao' && x.entrada.aliqCreditoIcms === 9; })());
  const ge = entradaDoSistema({ cliente: pres, caso: { sim_obs: { input: { pctImpostoEmbutido: 15 } } }, dominio: doze() });
  ok('o imposto embutido que o caso da Reforma mediu nas notas fica', ge.entrada.pctImpostoEmbutido === 15 && ge.origens.pctImpostoEmbutido.fonte === 'reforma' && ge.entrada.aliqCreditoIcms === 9);
}

console.log('=== o ICMS pelas notas de compra (22/12/2026): a empresa do Simples, que não destaca o ICMS na venda ===');
{
  // três meses de compras inventadas, R$ 200.000: R$ 40.000 com ICMS-ST, R$ 80.000 isentas ou diferidas, R$ 16.000 com a
  // base reduzida, R$ 60.000 tributadas e R$ 4.000 de fornecedor do Simples. A venda dos mesmos produtos: 16.000 × 7% +
  // 60.000 × 17% + 4.000 × 17% = R$ 12.000, sobre os R$ 160.000 sem ST: 7,5%. O crédito: R$ 9.600, 6% da mesma base (4,8%
  // de tudo). O embutido: R$ 20.500 de ICMS, ST e IPI em R$ 205.000. Pelo NCM: 5% com alíquota zero e 50% com −60%
  const NF = (x = {}) => ({ de: '2026-09', ate: '2026-11', meses: 3, notas: 40, itens: 300, valor: 200000, st: 40000, isenta: 80000, reduzida: 16000, tributada: 60000, simples: 4000, debito: 12000, credito: 9600,
    embutido: 20500, com_imposto: 205000, cbs_zero: 10000, cbs_60: 100000, ...x });
  const nc = icmsDasCompras(NF());
  ok('icmsDasCompras: a venda dos mesmos produtos dá 7,5% e o crédito, 6% da parte sem ICMS-ST (4,8% de tudo)', nc.venda === 7.5 && nc.credito === 6 && nc.creditoTotal === 4.8 && nc.st === 20 && nc.isenta === 50 && nc.reduzida === 10 && nc.simples === 2
    && nc.embutido === 10 && nc.de === '2026-09' && nc.ate === '2026-11' && nc.meses === 3 && nc.notas === 40, nc);
  ok('as alíquotas da Reforma pelo NCM: 45% cheia, 50% com −60%, 5% zero; o crédito é 65% do cheio', JSON.stringify(nc.mix) === '{"cheia":45,"red60":50,"red40":0,"red30":0,"zero":5}' && nc.creditoCbs === 65, nc);
  // metade da isenta a 17% e metade da reduzida de 7% pra 17%: 12.000 + (80.000 × 17% + 16.000 × 10%) ÷ 2 = R$ 19.600 em 160.000
  ok('o teste do tratamento: com metade do isento e do reduzido a 17%, 12,25%', nc.alternativa === 12.25, nc.alternativa);
  ok('e nunca passa dos 17%', icmsDasCompras(NF({ isenta: 0, reduzida: 0, tributada: 156000, debito: 27200 })).alternativa === 17);
  ok('com menos de 2 meses, de R$ 30 mil, quase tudo com ICMS-ST, a alíquota que não fecha ou sem nota: nada', COMPRAS_MESES === 2 && COMPRAS_VALOR === 30000 && icmsDasCompras(NF({ meses: 1 })) === null
    && icmsDasCompras(NF({ valor: 29000, st: 5000 })) === null && icmsDasCompras(NF({ st: 192000 })) === null && icmsDasCompras(NF({ debito: 60000 })) === null && icmsDasCompras(NF({ credito: 60000 })) === null
    && icmsDasCompras(null) === null && icmsDasCompras({}) === null && icmsDasCompras('x') === null && icmsDasCompras(NF({ de: null })) === null);

  // a loja do Simples: R$ 50.000 por mês, 25% com ICMS-ST na apuração, R$ 40.000 de compras
  const SN = { regime_tributario: 'Simples Nacional', cnae_principal: '4771-7/04 - Comércio varejista de medicamentos veterinários', uf: 'RS' };
  const mes = (i, extra = {}) => ({ codigo: 7, competencia: new Date(Date.UTC(2025, 9 + i, 1)).toISOString().slice(0, 7), receita_bruta: 50000, receita_mercadorias: 50000, receita_servicos: 0, receita_simples: 50000, receita_anexo_1: 50000,
    receita_st: 12500, compras: 40000, servicos_tomados: 0, ativo_e_consumo: 0, ...extra });
  const doze = f => Array.from({ length: 12 }, (_, i) => mes(i, f ? f(i) : {}));
  const g = entradaDoSistema({ cliente: SN, dominio: doze(), comprasNf: NF() }), a0 = g.entrada.atividades[0], oi = g.origens['atividades.0.aliqIcms'];
  ok('no Simples: o ICMS das vendas é o das notas de compra, com o porquê e a marca', a0.tipo === 'comercio' && a0.pctST === 25 && a0.aliqIcms === 7.5 && oi.fonte === 'ponte' && oi.icms === true && oi.compras === true && oi.alternativa === 12.25
    && oi.texto === 'notas de compra de set/26 a nov/26: a venda dos mesmos produtos dá 7,5% de ICMS (das compras sem ICMS-ST, 50% isentas ou diferidas e 10% com a base reduzida)' && /RICMS-RS, Livro I, art\. 9º, VIII e IX/.test(oi.dica), oi);
  ok('o crédito das compras, o imposto embutido, o crédito da CBS pelo NCM e o fornecedor do Simples', g.entrada.aliqCreditoIcms === 6 && g.origens.aliqCreditoIcms.icms === true && g.origens.aliqCreditoIcms.texto === 'notas de compra de set/26 a nov/26: o ICMS destacado nas compras sem ICMS-ST é 6% delas'
    && g.entrada.pctImpostoEmbutido === 10 && g.origens.pctImpostoEmbutido.compras === true && g.entrada.pctComprasComCredito === 65 && g.entrada.pctComprasSimples === 2 && g.origens.pctComprasSimples.fonte === 'ponte', [g.entrada, g.origens.aliqCreditoIcms]);
  ok('e as alíquotas da Reforma nas vendas', JSON.stringify(g.entrada.mix) === '{"cheia":45,"red60":50,"red40":0,"red30":0,"zero":5}' && g.origens.mix.compras === true);
  // o ICMS de 2026 no Presumido: 600.000 × 75% × 7,5% − 480.000 × 75% × 6% = 33.750 − 21.600 = R$ 12.150 (no padrão, 17% e 12%:
  // 76.500 − 43.200 = R$ 33.300)
  const icmsDe = r => r.itens.filter(i => i.tributo === 'ICMS').reduce((t, i) => t + i.valor, 0);
  const s0 = entradaDoSistema({ cliente: SN, dominio: doze() });
  ok('a conta do ICMS de 2026 no Presumido: R$ 12.150, não os R$ 33.300 do padrão', perto(icmsDe(comparar(g.entrada).anos[0].presumido), 12150, 0.01) && perto(icmsDe(comparar(s0.entrada).anos[0].presumido), 33300, 0.01),
    [icmsDe(comparar(g.entrada).anos[0].presumido), icmsDe(comparar(s0.entrada).anos[0].presumido)]);
  // a CBS e o IBS de 2027 pelo NCM: o débito com 45% cheia, 50% a 40% e 5% zero = 65% do cheio; o crédito, o mesmo 65%, sem
  // os 10% de imposto embutido e com os 2% de fornecedor do Simples a 15% (98,3%)
  const c27 = comparar(g.entrada).anos.find(x => x.ano === 2027), al = 0.113;
  ok('a CBS e o IBS de 2027 no Presumido, à mão', perto(c27.presumido.itens.filter(i => /^(CBS|IBS)$/.test(i.tributo)).reduce((t, i) => t + i.valor, 0), (600000 - 33750) * al * 0.65 - 480000 * 0.9 * 0.65 * 0.983 * al, 0.05),
    [c27.presumido.itens, (600000 - 33750) * al * 0.65 - 480000 * 0.9 * 0.65 * 0.983 * al]);
  ok('sem as notas (ou com poucas), o padrão de sempre', s0.entrada.atividades[0].aliqIcms === undefined && s0.origens['atividades.0.aliqIcms'].fonte === 'padrao' && s0.origens.aliqCreditoIcms.fonte === 'padrao' && s0.entrada.mix === undefined
    && entradaDoSistema({ cliente: SN, dominio: doze(), comprasNf: NF({ meses: 1 }) }).origens['atividades.0.aliqIcms'].fonte === 'padrao');

  // a premissa testada: o número das compras com metade do isento a 17%
  const T = premissasParaTestar(g.entrada, g.origens), tv = T.find(t => t.campo === 'atividades.0.aliqIcms');
  ok('a premissa testada é o tratamento da venda: 12,25% no lugar de 7,5%, com o que conferir', tv && tv.pelasCompras === true && tv.valores.join() === '12.25' && /confira com as vendas/.test(tv.confira) && !T.some(t => t.campo === 'aliqCreditoIcms'), T.map(t => t.campo));
  const quaseTudo = entradaDoSistema({ cliente: SN, dominio: doze(), comprasNf: NF({ isenta: 1000, reduzida: 0, tributada: 155000, debito: 27030 }) });
  ok('com quase tudo tributado, não há o que testar', !premissasParaTestar(quaseTudo.entrada, quaseTudo.origens).some(t => /aliqIcms$/.test(t.campo)) && quaseTudo.entrada.atividades[0].aliqIcms === 16.89, quaseTudo.entrada.atividades[0].aliqIcms);
  ok('o conferido pela equipe sai do teste', !premissasParaTestar(g.entrada, { ...g.origens, 'atividades.0.aliqIcms': { fonte: 'confirmado' } }).some(t => /aliqIcms$/.test(t.campo)));

  // as alíquotas do caso da Reforma: o 100% suposto cede, o medido e o informado ficam
  const comMix = (input, resto = {}) => entradaDoSistema({ cliente: SN, dominio: doze(), comprasNf: NF(), caso: { sim_obs: { input: { mixCheia: 100, mixRed60: 0, mixRed40: 0, mixRed30: 0, mixZero: 0, ...input }, ...resto } } });
  ok('o 100% na cheia que o caso da Reforma supôs, sem as notas, cede às notas de compra', [{}, { procedencia: { mix: { fonte: 'padrao', legado: true } } }, { confianca: { niveis: { mix: 'media' } } }].every(r => comMix({}, r).entrada.mix.red60 === 50 && comMix({}, r).origens.mix.compras === true));
  ok('o medido nas notas de venda, o da lei (confiança alta) e o informado ficam', [{ procedencia: { mix: { fonte: 'notas' } } }, { confianca: { niveis: { mix: 'alta' } } }, { procedencia: { mix: { fonte: 'manual' } } }].every(r => comMix({}, r).entrada.mix.cheia === 100 && comMix({}, r).origens.mix.fonte === 'reforma')
    && comMix({ mixCheia: 40, mixRed60: 60 }).entrada.mix.red60 === 60);
  // com serviço junto (20% da receita): as vendas na proporção da mercadoria, o serviço na cheia; o crédito das compras, inteiro
  const cs = entradaDoSistema({ cliente: SN, dominio: doze(() => ({ receita_mercadorias: 40000, receita_servicos: 10000, receita_anexo_1: 40000, receita_anexo_3: 10000 })), comprasNf: NF() });
  ok('com 20% de serviço: 56% cheia, 40% com −60%, 4% zero, e o crédito das compras nos 65%', cs.entrada.atividades.length === 2 && JSON.stringify(cs.entrada.mix) === '{"cheia":56,"red60":40,"red40":0,"red30":0,"zero":4}' && cs.entrada.pctComprasComCredito === 65, cs.entrada.mix);

  // a indústria não vende o que compra: só o crédito (o destacado sobre todas as compras) e o embutido
  const ind = entradaDoSistema({ cliente: { ...SN, cnae_principal: '1412-6/01 - Confecção de peças de vestuário' }, dominio: doze(() => ({ receita_anexo_1: 0, receita_anexo_2: 50000 })), comprasNf: NF() });
  ok('na indústria, só o crédito das compras (4,8% de tudo ÷ 75% sem ST = 6,4%) e o embutido: a alíquota das vendas e as da Reforma ficam', ind.entrada.atividades[0].tipo === 'industria' && ind.entrada.atividades[0].aliqIcms === undefined && ind.origens['atividades.0.aliqIcms'].fonte === 'padrao'
    && ind.entrada.aliqCreditoIcms === 6.4 && ind.origens.aliqCreditoIcms.texto === 'notas de compra de set/26 a nov/26: o ICMS destacado é 4,8% delas' && ind.entrada.pctImpostoEmbutido === 10 && ind.entrada.mix === undefined, [ind.entrada, ind.origens.aliqCreditoIcms]);
  const rest = entradaDoSistema({ cliente: { ...SN, cnae_principal: '5611-2/01 - Restaurantes e similares' }, dominio: doze(), comprasNf: NF() });
  ok('o restaurante do RS segue a regra da refeição', rest.entrada.atividades[0].aliqIcms === 12 && rest.origens['atividades.0.aliqIcms'].fonte === 'padrao' && rest.origens.aliqCreditoIcms.fonte === 'padrao' && rest.entrada.pctImpostoEmbutido == null);
  // a do Presumido com o ICMS medido nas notas de venda: fica o dela; das compras, o embutido e o crédito da CBS
  const pr = entradaDoSistema({ cliente: { ...SN, regime_tributario: 'Lucro Presumido' }, dominio: doze(() => ({ receita_simples: null, receita_anexo_1: null, receita_st: null, icms_saidas: 4500, icms_compras: 2700 })), comprasNf: NF() });
  ok('no Presumido, o ICMS destacado nas vendas vale mais; o imposto embutido passa a ser o das notas', pr.entrada.atividades[0].aliqIcms === 9 && !pr.origens['atividades.0.aliqIcms'].compras && pr.entrada.aliqCreditoIcms === 6.75 && !pr.origens.aliqCreditoIcms.compras
    && pr.entrada.pctImpostoEmbutido === 10 && pr.origens.pctImpostoEmbutido.compras === true && pr.entrada.pctComprasComCredito === 65, [pr.entrada.atividades[0].aliqIcms, pr.entrada.aliqCreditoIcms, pr.entrada.pctImpostoEmbutido]);

  // a opção por fora do caso da Reforma
  const pf = st => entradaDoSistema({ cliente: SN, dominio: doze(), caso: { status: st, sim_obs: null } });
  ok('a opção registrada no portal (o caso da Reforma) põe a CBS e o IBS por fora; a decidida, a cancelada e sem caso, não', pf('opcao_registrada').entrada.porFora === true && /registrada no portal do Simples/.test(pf('opcao_registrada').origens.porFora.texto)
    && pf('decidido').entrada.porFora === undefined && g.entrada.porFora === undefined);

  // o lucro da contabilidade de poucos meses
  const serie = Array.from({ length: 12 }, (_, i) => ({ competencia: new Date(Date.UTC(2025, 9 + i, 1)).toISOString().slice(0, 7), total: 50000 }));
  ok('o lucro da ponte só entra sozinho com 3 meses ou mais; a empresa com 2 meses de receita precisa só dos 2', LUCRO_MESES_MIN === 3 && !lucroBasta({ lucro: 1, meses: 1 }, serie) && !lucroBasta({ lucro: 1, meses: 2 }, serie) && lucroBasta({ lucro: 1, meses: 3 }, serie)
    && lucroBasta({ lucro: -5, meses: 2 }, serie.slice(-2)) && !lucroBasta({ falta: 'nao_lido', meses: 6 }, serie) && !lucroBasta(null, serie));
}

console.log('\n' + (total - falhas) + ' de ' + total + ' conferências ok' + (falhas ? ' — ' + falhas + ' FALHA(S)' : ''));
process.exit(falhas ? 1 : 0);
