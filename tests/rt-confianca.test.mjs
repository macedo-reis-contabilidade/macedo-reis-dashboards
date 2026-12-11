// Teste da confiança dos números da Reforma (assets/js/rt-confianca.js, 13/10/2026): de onde veio cada número, o nível,
// o motivo, a faixa do plausível — e a conclusão: firme, a confirmar ou SEM CONCLUSÃO.
// Rodar com: node tests/rt-confianca.test.mjs — casos sintéticos (números inventados, sem dado de cliente).
import { avaliarConfianca, inferirProcedencia, resumoConfianca } from '../assets/js/rt-confianca.js';
import { simular } from '../assets/js/rt-motor.js';

let falhas = 0;
const ok = (cond, msg) => { if (!cond) { falhas++; console.error('  ✗ ' + msg); } else console.log('  ✓ ' + msg); };
const item = (av, chave) => av.itens.find(i => i.chave === chave) || {};

const meses = (ini, n) => { const out = []; let [a, m] = ini.split('-').map(Number); for (let i = 0; i < n; i++) { out.push(a + '-' + String(m).padStart(2, '0')); if (++m > 12) { m = 1; a++; } } return out; };
const M12 = meses('2025-09', 12);
// indústria do Anexo II (em 2027, Anexo I), ~R$ 108,5 mil por mês — os números da tela que originou o módulo
const BASE = { anexo: 'II', rbt12: 1300600, aliqEfetivaInformada: null, receita: 108504, mixCheia: 100, mixRed60: 0, mixRed40: 0, mixRed30: 0, mixZero: 0,
  pctComprasComCredito: null, pctComprasMercadorias: 0, pctComprasDespesas: 0, pctDespesasComCredito: null, pctImpostoEmbutido: 0, pctExcluidoST: 0,
  pctReceitaMonofasica: 0, partilha: 14, cbs: 9.2, ibs: 0.1, pctPJ: 90, creditoEstoqueMes: 0 };
const INDUSTRIA = { tipo: 'industria', vendeMercadoria: true, podeReduzir: false };
const PROC_BASE = { receita: { fonte: 'faturamento', meses: M12 }, rbt12: { fonte: 'pgdas', meses: ['2026-09'] }, anexo: { fonte: 'pgdas', meses: ['2026-09'] }, partilha: { fonte: 'tabela' }, mix: { fonte: 'padrao' } };
const SET = { fonte: 'entradas', meses: ['2026-09'], receitaDe: ['PGDAS set/26'], mesesFaturamento: 12 };
const PJ_SET = { fonte: 'saidas', meses: ['2026-09'], porDocumento: true, regimeConsultado: true };

console.log('Compras não medidas e % de PJ deduzido (a tela que originou o módulo):');
{
  const av = avaliarConfianca(BASE, { ...PROC_BASE, pctMerc: { fonte: 'vazio' }, pctDesp: { fonte: 'vazio' }, pctPJ: { fonte: 'deduzido', perfil: 'industria' } }, INDUSTRIA);
  ok(av.decisao === 'manter', 'com 0% de compras, a conta dá "manter dentro do DAS"');
  ok(av.conclusao === 'sem_conclusao', 'mas não há conclusão: as compras não foram medidas e mudam o resultado');
  const c = item(av, 'compras');
  ok(c.nivel === 'nao_medido' && c.confianca === 'não medido' && c.muda && av.decisivos.includes(c), 'compras: não medido, muda o resultado, é o dado decisivo');
  ok(c.virada && c.virada.valor > 7 && c.virada.valor < 10 && /vira a partir de 8,\d% da receita/.test(c.efeito), 'e a análise diz a partir de quanto vira (~8%): ' + c.efeito);
  ok(av.faltam.some(f => /acompanhamento de entradas/.test(f)), 'o que falta: o acompanhamento de entradas');
  const pj = item(av, 'pj');
  ok(pj.nivel === 'nao_medido' && pj.selo === 'deduzido' && pj.confianca === 'deduzido, não medido' && /indústria vende essencialmente a empresas/.test(pj.motivo), 'PJ: deduzido pelo perfil, com o motivo');
  ok(item(av, 'receita').nivel === 'alta' && item(av, 'simples').nivel === 'alta' && item(av, 'simples').periodo === 'PGDAS de set/26', 'receita (12 meses) e PGDAS: confiança alta');
  ok(item(av, 'receita').periodo === 'set/25–ago/26, 12 meses', 'período da receita: ' + item(av, 'receita').periodo);
}

console.log('Compras e % de PJ medidos num mês só:');
{
  const proc = { ...PROC_BASE, pctMerc: SET, pctDesp: SET, pctPJ: PJ_SET };
  const av = avaliarConfianca({ ...BASE, pctComprasMercadorias: 40, pctComprasDespesas: 2, pctPJ: 85 }, proc, INDUSTRIA);
  ok(av.decisao === 'se', 'com 42% de compras e 85% de PJ: "opte, se o comercial confirmar"');
  ok(item(av, 'compras').nivel === 'baixa' && /um mês só \(set\/26\)/.test(item(av, 'compras').motivo) && /O faturamento cobre 12 meses/.test(item(av, 'compras').motivo), 'compras de um mês: confiança baixa, e diz que o faturamento cobre 12');
  ok(item(av, 'pj').nivel === 'baixa' && !item(av, 'compras').muda && !item(av, 'pj').muda, 'cada um, sozinho, não muda o resultado dentro do plausível');
  ok(av.conclusao === 'a_confirmar' && av.conjunto && /juntos, no pior caso/.test(av.conjunto.texto) && av.decisivos.length === 0, 'mas os dois juntos no pior caso, sim: a confirmar (não sem conclusão)');
  ok(av.faltam.length === 2, 'e o que falta são os outros meses de entradas e de saídas');
  const av2 = avaliarConfianca({ ...BASE, pctComprasMercadorias: 25, pctComprasDespesas: 2, pctPJ: 85 }, proc, INDUSTRIA);
  ok(av2.conclusao === 'sem_conclusao' && av2.decisivos.some(i => i.chave === 'pj') && item(av2, 'pj').virada.valor > 60, 'com 27% de compras, o % de PJ de um mês sozinho muda o resultado: sem conclusão');
  const r = resumoConfianca(av2);
  ok(r.conclusao === 'sem_conclusao' && r.decisivos[0] === 'Vendas a clientes que aproveitam o crédito' && r.niveis.pj === 'baixa' && r.niveis.receita === 'alta' && r.faltam.length >= 1, 'o resumo gravado com a simulação: conclusão, decisivos, níveis e o que falta');
}

console.log('Tudo medido no ano:');
{
  const proc = { ...PROC_BASE, pctMerc: { fonte: 'entradas', meses: M12, mesesFaturamento: 12, regimeFornecedores: true }, pctDesp: { fonte: 'entradas', meses: M12, mesesFaturamento: 12, regimeFornecedores: true },
    pctPJ: { fonte: 'saidas', meses: M12, porDocumento: true, regimeConsultado: true } };
  const av = avaliarConfianca({ ...BASE, pctComprasMercadorias: 25, pctComprasDespesas: 2, pctPJ: 85 }, proc, INDUSTRIA);
  ok(av.conclusao === 'firme' && item(av, 'compras').nivel === 'alta' && item(av, 'pj').nivel === 'alta', 'compras e PJ de 12 meses (com o regime dos clientes): confiança alta, conclusão firme');
  ok(!item(av, 'compras').efeito && !item(av, 'pj').efeito, 'número de confiança alta não é testado');
  const semRegime = avaliarConfianca({ ...BASE, pctComprasMercadorias: 25, pctComprasDespesas: 2, pctPJ: 85 }, { ...proc, pctPJ: { ...proc.pctPJ, regimeConsultado: false } }, INDUSTRIA);
  ok(item(semRegime, 'pj').nivel === 'media' && /as do Simples não aproveitam o crédito/.test(item(semRegime, 'pj').motivo) && semRegime.conclusao === 'a_confirmar', 'sem a consulta do regime dos clientes: média, e a faixa desce — a confirmar');
  ok(semRegime.decisivos.length === 0, 'confiança média nunca deixa "sem conclusão"');
}

console.log('Premissas da lei não decidem a conclusão:');
{
  const drog = { anexo: 'I', rbt12: 1800000, receita: 150000, mixCheia: 20, mixRed60: 70, mixRed30: 0, mixZero: 10, pctComprasMercadorias: 60, pctComprasDespesas: 5.33, pctImpostoEmbutido: 18,
    pctExcluidoST: 49, pctReceitaMonofasica: 100, partilha: 15.5, cbs: 9.2, ibs: 0.1, pctPJ: 10, creditoEstoqueMes: 1541.67 };
  const pr = { receita: { fonte: 'faturamento', meses: M12 }, rbt12: { fonte: 'pgdas', meses: ['2026-08'] }, anexo: { fonte: 'pgdas', meses: ['2026-08'] },
    pctMerc: { fonte: 'entradas', meses: M12, regimeFornecedores: true }, pctDesp: { fonte: 'entradas', meses: M12, regimeFornecedores: true },
    pctPJ: { fonte: 'saidas', meses: M12, porDocumento: true, regimeConsultado: true }, mix: { fonte: 'notas', meses: M12 }, pctEmb: { fonte: 'manual' }, estoque: { fonte: 'manual' } };
  const av = avaliarConfianca(drog, pr, { tipo: 'comercio', vendeMercadoria: true, podeReduzir: true });
  const est = item(av, 'estoque');
  ok(est.categoria === 'premissa' && est.muda && av.premissas.includes(est), 'crédito de estoque (provável, não garantido): premissa que muda o resultado');
  ok(av.conclusao === 'firme' && !av.decisivos.length, 'a premissa aparece, mas não tira a conclusão (a análise trata como tendência a confirmar)');
  // a CBS de 2027 (11/12/2026): a que o Senado fixou (Resolução nº 61/2026) não tem estimativa a testar e é de confiança
  // alta; a digitada na ficha (aqui, a de estudo de antes) é testada contra a do Senado
  const sen = item(avaliarConfianca({ ...drog, cbs: 10.4 }, pr, { tipo: 'comercio', vendeMercadoria: true, podeReduzir: true }), 'cbs');
  ok(sen.categoria === 'premissa' && sen.selo === 'Resolução do Senado' && sen.nivel === 'alta' && sen.fonte === 'Resolução do Senado nº 61/2026' && !sen.muda && !sen.efeito
     && !sen.falta && /Resolução nº 61\/2026/.test(sen.motivo) && /11,3% que o TCU tinha calculado/.test(sen.motivo) && /Senado Federal/.test(sen.motivoCliente)
     && sen.valor === '10,4% (referência de 10,5% menos 0,1 ponto)', 'CBS de 2027 do Senado (10,4%): premissa da resolução, sem estimativa a testar, confiança alta e nada a esperar');
  ok(item(av, 'cbs').categoria === 'premissa' && item(av, 'cbs').selo === 'informada' && /fixada pelo Senado na Resolução nº 61\/2026 é de 10,5%/.test(item(av, 'cbs').motivo)
     && !/9,21%|8,8%/.test(JSON.stringify(item(av, 'cbs'))), 'CBS digitada (9,2%): informada, com a do Senado no motivo — as estimativas de antes não aparecem mais');
  const tcu = item(avaliarConfianca({ ...drog, cbs: 11.2 }, pr, { tipo: 'comercio', vendeMercadoria: true, podeReduzir: true }), 'cbs');
  ok(tcu.selo === 'informada' && tcu.nivel === 'media', 'a CBS do TCU (11,2%) digitada na ficha agora é uma CBS informada, testada contra a do Senado');
  ok(item(av, 'mix').nivel === 'alta' && /NCM de cada item/.test(item(av, 'mix').motivo), 'mix pelas notas de 12 meses: confiança alta');
}

console.log('Mix não medido:');
{
  const rest = { anexo: 'I', rbt12: 872624, receita: 72479, mixCheia: 100, pctComprasMercadorias: 49.5, pctComprasDespesas: 0, pctImpostoEmbutido: 0, pctExcluidoST: 3.4, partilha: 15.5, cbs: 9.2, ibs: 0.1, pctPJ: 2.4 };
  const av = avaliarConfianca(rest, { receita: { fonte: 'faturamento', meses: M12 }, mix: { fonte: 'padrao' } }, { tipo: 'alimentacao', vendeMercadoria: true, podeReduzir: true });
  const mx = item(av, 'mix');
  ok(mx.nivel === 'nao_medido' && /NFC-e/.test(mx.motivo) && /comida preparada \(−40%\)/.test(mx.efeito), 'restaurante sem as NFC-e: mix não medido, testado com a comida a −40%');
  const coz = avaliarConfianca(rest, { mix: { fonte: 'padrao' } }, { tipo: 'alimentacao', vendeMercadoria: true, podeReduzir: true, refeicaoEmpresas: true });
  ok(item(coz, 'mix').categoria === 'premissa' && /art\. 273/.test(item(coz, 'mix').motivo) && !coz.decisivos.some(i => i.chave === 'mix'), 'refeição para empresas: o enquadramento (art. 273) é premissa da lei, não dado faltando');
  const serv = avaliarConfianca({ ...rest, anexo: 'III' }, { mix: { fonte: 'padrao' } }, { tipo: 'servico', vendeMercadoria: false, podeReduzir: false });
  ok(item(serv, 'mix').nivel === 'alta' && item(serv, 'mix').selo === 'alta (norma)', 'serviço fora dos anexos de redução: alíquota cheia pela lei, confiança alta');
}

console.log('% de PJ e compras sem informação nenhuma:');
{
  const av = avaliarConfianca({ ...BASE, pctPJ: 0 }, { ...PROC_BASE, pctMerc: { fonte: 'vazio' }, pctDesp: { fonte: 'vazio' }, pctPJ: { fonte: 'vazio' } }, INDUSTRIA);
  ok(item(av, 'pj').nivel === 'nao_medido' && /Ninguém mediu nem informou/.test(item(av, 'pj').motivo), 'PJ vazio: não medido');
  ok(av.conclusao === 'sem_conclusao' && av.conjunto && av.conjunto.semConclusao && av.decisivos.length === 2, 'cada um sozinho não muda, mas os dois não medidos juntos mudam: sem conclusão (não "a confirmar")');
  const svc = avaliarConfianca({ ...BASE, anexo: 'III', pctPJ: 100 }, { ...PROC_BASE, pctMerc: { fonte: 'vazio' }, pctDesp: { fonte: 'vazio' }, pctPJ: PJ_SET }, { tipo: 'servico', vendeMercadoria: false, podeReduzir: false });
  ok(/Entre|Com 20,0% da receita/.test(item(svc, 'compras').efeito || ''), 'prestador de serviço: compras não medidas testadas até 20% da receita, não 60%');
}

console.log('Simulações gravadas antes (procedência deduzida do resumo do Domínio):');
{
  const fatMeses = meses('2026-01', 8).map(c => ({ competencia: c, total: 100000 }));
  const dom = { faturamento: { total: 800000, servicos: 0, saidas: 800000 }, periodoRotulo: 'jan/26–ago/26', meses: fatMeses, pgdas: { competencia: '2026-08' },
    entradas: { grupos: [] }, vendas: { total: 800000, pctPJ: 95, meses: fatMeses, fonte: 'acompanhamento de saídas (Domínio), PJ pelo CNPJ do cliente' }, clientesRegime: { regularPct: 100 } };
  const ent = { ...BASE, anexo: 'I', pctComprasMercadorias: 96, pctComprasDespesas: 0, pctPJ: 95 };
  const p = inferirProcedencia(ent, dom, null);
  ok(p.receita.fonte === 'faturamento' && p.receita.meses.length === 8 && p.rbt12.fonte === 'pgdas', 'receita do faturamento (8 meses) e RBT12 do PGDAS');
  ok(p.pctMerc.fonte === 'entradas' && p.pctMerc.legado === true && p.pctMerc.meses === null, 'compras do Domínio, com o período não registrado (legado)');
  ok(p.pctPJ.fonte === 'saidas' && p.pctPJ.porDocumento === true && p.pctPJ.regimeConsultado === true && p.pctPJ.meses.length === 8, '% de PJ das saídas, pelo CNPJ, com o regime consultado');
  const av = avaliarConfianca(ent, p, { tipo: 'comercio', vendeMercadoria: true, podeReduzir: false });
  ok(item(av, 'compras').nivel === 'media' && /não ficou registrado/.test(item(av, 'compras').motivo), 'compras do legado: média, com o motivo');
  ok(!item(av, 'compras').muda && av.decisao === 'fora', 'legado só pode ter subestimado as compras: "optar por fora" não vira por isso');
  const semEnt = inferirProcedencia({ ...ent, pctComprasMercadorias: 0 }, { ...dom, entradas: null }, null);
  ok(semEnt.pctMerc.fonte === 'vazio', 'sem o relatório de entradas e com 0% de compras: vazio (não medido)');
  const domDed = { pctPJDeduzido: 'deduzido: indústria vende essencialmente a empresas — confirme' };
  const ded = inferirProcedencia({ ...ent, pctPJ: 90 }, domDed);
  ok(ded.pctPJ.fonte === 'deduzido' && ded.pctPJ.perfil === 'industria', 'o % de PJ deduzido (90% na ficha, o que o perfil deduz), com o perfil');
  // o resumo guardou "deduzido", mas a ficha tem outro % (as notas de venda sobrescreveram no "Aplicar", ou alguém digitou):
  // não é o deduzido — e não ficou registrado de onde veio (antes a ficha dizia "deduzido pelo perfil" e a análise, "notas")
  const trocado = inferirProcedencia(ent, domDed);
  const avT = avaliarConfianca(ent, trocado, INDUSTRIA);
  ok(trocado.pctPJ.fonte === 'manual' && trocado.pctPJ.legado && item(avT, 'pj').fonte === 'Simulação anterior — origem não registrada' && item(avT, 'pj').nivel === 'media',
    'resumo diz "deduzido" mas a ficha tem 95%: origem não registrada, confiança média');
  // as notas da base não entram na dedução: a ficha, o "Refazer simulações" e a análise deduzem o mesmo
  ok(JSON.stringify(inferirProcedencia(ent, domDed, { pctPJ: 85, nNotas: 900 })) === JSON.stringify(trocado), 'as notas de hoje não mudam a dedução da simulação antiga');
  const semMeses = inferirProcedencia(ent, { vendas: { pctPJ: 95, fonte: 'acompanhamento de saídas (Domínio), PJ pelo nome' } }, null);
  const avS = avaliarConfianca(ent, semMeses, { tipo: 'comercio', vendeMercadoria: true, podeReduzir: false });
  ok(semMeses.pctPJ.meses === null && item(avS, 'pj').nivel === 'media', 'período desconhecido não é "confiança baixa" (era o caso de 0 meses)');
  ok(/pelo nome/.test(item(avS, 'pj').motivo), 'PJ reconhecido pelo nome: diz isso');
  // mix todo à alíquota cheia numa simulação antiga: pode ter vindo das notas ou ser o padrão — não ficou registrado (média);
  // na simulação nova, o padrão é "não medido"
  const rest = { ...ent, anexo: 'I', pctPJ: 2, mixCheia: 100 };
  const pL = inferirProcedencia(rest, { faturamento: dom.faturamento, meses: fatMeses });
  const avL = avaliarConfianca(rest, pL, { tipo: 'comercio', vendeMercadoria: true, podeReduzir: true });
  ok(pL.mix.fonte === 'padrao' && pL.mix.legado && item(avL, 'mix').nivel === 'media' && /não ficou registrado se o mix veio das notas/.test(item(avL, 'mix').motivo), 'mix 100% cheio da simulação antiga: origem não registrada, média');
  const avN = avaliarConfianca(rest, { ...pL, mix: { fonte: 'padrao' } }, { tipo: 'comercio', vendeMercadoria: true, podeReduzir: true });
  ok(item(avN, 'mix').nivel === 'nao_medido', 'o mesmo mix numa simulação nova (padrão, sem as notas): não medido');
  ok(inferirProcedencia(rest, null).receita.legado === true && item(avaliarConfianca(rest, inferirProcedencia(rest, null), INDUSTRIA), 'receita').fonte === 'Simulação anterior — origem não registrada', 'sem resumo do Domínio: receita de origem não registrada');
}

console.log('Os fracos juntos: só o menor grupo que muda o resultado:');
{
  // o caso de "medidos num mês só" num ramo com redução (mix não medido): compras e PJ no pior caso viram juntos; o mix
  // sozinho não muda e não é preciso pra virar — não pode entrar no grupo (antes entrava, e o caso ficava SEM CONCLUSÃO)
  const proc = { ...PROC_BASE, pctMerc: SET, pctDesp: SET, pctPJ: PJ_SET };
  const av = avaliarConfianca({ ...BASE, pctComprasMercadorias: 40, pctComprasDespesas: 2, pctPJ: 85 }, proc, { ...INDUSTRIA, podeReduzir: true });
  ok(item(av, 'mix').nivel === 'nao_medido' && !item(av, 'mix').muda, 'mix não medido, e sozinho não muda');
  ok(av.conclusao === 'a_confirmar' && av.conjunto && av.conjunto.itens.length === 2 && !av.conjunto.itens.includes(item(av, 'mix').rotulo) && !av.decisivos.length,
    'compras e PJ juntos mudam: a confirmar, sem arrastar o mix (' + (av.conjunto ? av.conjunto.itens.join(' + ') : '—') + ')');
  ok(av.faltam.length === 2 && !av.faltam.some(f => /notas de venda \(XML ou ZIP\) pra medir/.test(f)), 'o que falta é só o do grupo que vira');
}

console.log('Textos do efeito:');
{
  const drog = { anexo: 'I', rbt12: 1800000, receita: 150000, mixCheia: 20, mixRed60: 70, mixRed30: 0, mixZero: 10, pctComprasMercadorias: 60, pctComprasDespesas: 5.33, pctImpostoEmbutido: 18,
    pctExcluidoST: 49, pctReceitaMonofasica: 100, partilha: 15.5, cbs: 9.2, ibs: 0.1, pctPJ: 10, creditoEstoqueMes: 1541.67 };
  const av = avaliarConfianca(drog, { receita: { fonte: 'faturamento', meses: M12 }, mix: { fonte: 'notas', meses: M12 } }, { tipo: 'comercio', vendeMercadoria: true, podeReduzir: true });
  ok(/^Sem o crédito de estoque, o resultado/.test(item(av, 'estoque').efeito || '') && !/Com sem/.test(JSON.stringify(av.itens)), 'estoque: "Sem o crédito de estoque, …" (nunca "Com sem")');
  ok(/^Com a referência fixada pelo Senado na Resolução nº 61\/2026 \(10,5%, CBS de 10,4%\), o resultado/.test(item(av, 'cbs').efeito || ''), 'CBS digitada: "Com a referência fixada pelo Senado na Resolução nº 61/2026 (10,5%, CBS de 10,4%), …"');
  const man = avaliarConfianca({ ...BASE, pctPJ: 70 }, { ...PROC_BASE, pctPJ: { fonte: 'manual' } }, INDUSTRIA);
  ok(item(man, 'pj').fonte === 'Informado, sem relatório' && item(man, 'pj').nivel === 'media', 'PJ digitado na ficha: "Informado, sem relatório", média');
}

console.log('Meses em dúvida, parte informada e transporte de passageiros:');
{
  // compra esporádica: o relatório cobre o ano, 7 meses medidos e 5 sem nota nenhuma (sem as saídas pra dizer se a escrita
  // existia) — se foram meses sem compra, o % é 5 e não 8,57: no máximo média, e a faixa vai até o 5
  const M7 = meses('2025-11', 7);
  const pe = { fonte: 'entradas', meses: M7, mesesFaturamento: 12, regimeFornecedores: true, mesesIncertos: ['2025-09', '2025-10', '2026-06', '2026-07', '2026-08'], pctSeZero: 5 };
  const ent = { ...BASE, anexo: 'III', rbt12: 1200000, receita: 100000, partilha: 15.6, pctComprasMercadorias: 0, pctComprasDespesas: 60000 / 700000 * 100, pctPJ: 90 };
  const av = avaliarConfianca(ent, { ...PROC_BASE, pctMerc: pe, pctDesp: pe, pctPJ: { fonte: 'saidas', meses: M12, porDocumento: true, regimeConsultado: true } }, { tipo: 'servico', vendeMercadoria: false, podeReduzir: false });
  const c = item(av, 'compras');
  ok(c.nivel === 'media' && /set\/25–out\/25 e jun\/26–ago\/26/.test(c.motivo) && /o % seria 5,0%/.test(c.motivo), 'meses em dúvida: confiança média, e diz quais e o % se fossem compra zero');
  ok(c.muda && av.conclusao === 'a_confirmar' && /Com 5,0% da receita/.test(c.efeito), 'e testa o 5%: muda o resultado — a confirmar (' + c.efeito + ')');
  // mercadorias medidas no ano e despesas digitadas: o número não é todo medido — média, e testado
  const ano = { fonte: 'entradas', meses: M12, mesesFaturamento: 12, regimeFornecedores: true };
  const avP = avaliarConfianca({ ...BASE, pctComprasMercadorias: 3, pctComprasDespesas: 2, pctPJ: 85 }, { ...PROC_BASE, pctMerc: ano, pctDesp: { fonte: 'manual' }, pctPJ: { fonte: 'saidas', meses: M12, porDocumento: true, regimeConsultado: true } }, INDUSTRIA);
  ok(item(avP, 'compras').nivel === 'media' && /despesas foram informadas sem relatório/.test(item(avP, 'compras').motivo) && item(avP, 'compras').efeito, 'parte medida e parte digitada: média, diz qual parte, e é testada');
  // transporte de passageiros: a redução depende do serviço (LC 214, arts. 157, 285 a 287) — não medido, testado com o −40% e
  // com a isenção (13/10/2026, Módulo 07: antes só o −40%)
  const pass = avaliarConfianca({ ...BASE, anexo: 'III', pctPJ: 10 }, { ...PROC_BASE, pctPJ: { fonte: 'manual' } }, { tipo: 'transporte', passageiros: true, vendeMercadoria: false, podeReduzir: false });
  const pm = item(pass, 'mix');
  ok(pm.nivel === 'nao_medido' && /art\. 286/.test(pm.motivo) && /art\. 157/.test(pm.motivo) && pm.resultados.length === 2 && pm.resultados.some(r => /−40%/.test(r.rotulo)) && pm.resultados.some(r => /isenção/.test(r.rotulo)),
    'transporte de passageiros: mix não medido, testado com o −40% e com a isenção (nunca "produtos do ramo")');
  // o relatório do cliente: o que falta, sem os nomes do escritório
  const nv = avaliarConfianca(BASE, { ...PROC_BASE, pctMerc: { fonte: 'vazio' }, pctDesp: { fonte: 'vazio' }, pctPJ: { fonte: 'deduzido', perfil: 'industria' } }, INDUSTRIA);
  ok(nv.faltamCliente.length === nv.faltam.length && !nv.faltamCliente.some(f => /Domínio|XLS|XML|acompanhamento|consulta de CNPJ/.test(f)), 'o que falta, pro cliente: ' + nv.faltamCliente.join('; '));
  const leg = avaliarConfianca({ ...BASE, pctPJ: 95 }, inferirProcedencia({ ...BASE, pctPJ: 95 }, null), INDUSTRIA);
  ok(item(leg, 'pj').fonteCliente === 'Levantamento anterior do escritório' && /levantamento anterior/.test(item(leg, 'pj').motivoCliente), 'simulação antiga: pro cliente, "levantamento anterior do escritório"');
}

// ---------- Módulo 07 (13/10/2026): serviço com redução, transporte de passageiros, mercado e hortifrúti ----------
// (14/10/2026: o imposto embutido nas compras também medido — nas notas de compra — pra o teste ser só do mix)
const M12_ALTA = { ...PROC_BASE, pctMerc: { fonte: 'entradas', meses: M12, mesesFaturamento: 12, regimeFornecedores: true }, pctDesp: { fonte: 'entradas', meses: M12, mesesFaturamento: 12, regimeFornecedores: true },
  pctPJ: { fonte: 'saidas', meses: M12, porDocumento: true, regimeConsultado: true }, pctEmb: { fonte: 'notas', meses: M12, notas: 40 } };
const SERVICO = { tipo: 'servico', vendeMercadoria: false, podeReduzir: false };
const SV = { anexo: 'III', rbt12: 1200000, receita: 100000, mixCheia: 100, mixRed60: 0, mixRed40: 0, mixRed30: 0, mixZero: 0, pctComprasMercadorias: 0, pctComprasDespesas: 10, pctImpostoEmbutido: 0,
  pctExcluidoST: 0, partilha: 15.6, cbs: 9.2, ibs: 0.1, pctPJ: 80 };
const CONTAB = { tipo: 'profissao', faixas: ['mixRed30'], ramo: 'contabilidade', quem: 'contabilistas (art. 127, VII)' };

console.log('Serviço com redução pelo CNAE — profissões do art. 127, lista de NBS e academia:');
{
  // escritório de contabilidade, 80% de clientes PJ: tudo cheio dá "manter"; com o −30% da sociedade, "opte, se"
  const av = avaliarConfianca(SV, M12_ALTA, { ...SERVICO, reducaoServico: CONTAB });
  const mx = item(av, 'mix');
  ok(av.decisao === 'manter' && mx.categoria === 'dado' && mx.nivel === 'baixa' && mx.selo === 'a conferir' && /requisitos do art\. 127 não foram conferidos/.test(mx.fonte), 'contabilidade sem conferir os requisitos: tudo cheio, confiança baixa, "a conferir" (antes, "alta (norma)")');
  ok(mx.muda && /−30%/.test(mx.efeito) && /opte, se o comercial confirmar/.test(mx.efeito) && av.conclusao === 'sem_conclusao' && av.decisivos.includes(mx), 'com o −30% o resultado vira "opte, se": sem conclusão');
  ok(av.faltamCliente.some(f => /contrato social e o registro dos sócios no conselho/.test(f)) && !av.faltamCliente.some(f => /art\. 127/.test(f)), 'o que falta, pro cliente: o contrato social e o registro no conselho (sem o número do artigo)');
  // o −30% digitado na ficha: média, e testa o contrário (sem os requisitos, tudo cheio)
  const inf = avaliarConfianca({ ...SV, mixCheia: 0, mixRed30: 100 }, { ...M12_ALTA, mix: { fonte: 'manual' } }, { ...SERVICO, reducaoServico: CONTAB });
  const mi = item(inf, 'mix');
  ok(inf.decisao === 'se' && mi.nivel === 'media' && mi.resultados.length === 1 && /tudo à alíquota cheia \(se a sociedade não cumprir os requisitos/.test(mi.resultados[0].rotulo) && inf.conclusao === 'a_confirmar', 'com o −30% informado: média, testado sem os requisitos — a confirmar');
  // clínica: a lista de NBS do Anexo III é da lei — premissa, não tira a conclusão
  const CLIN = { tipo: 'anexo', faixas: ['mixRed60'], ramo: 'saúde humana', anexo: 'Anexo III da LC 214 (serviços de saúde, art. 130)' };
  const cl = avaliarConfianca({ ...SV, pctComprasDespesas: 20, pctPJ: 5 }, M12_ALTA, { ...SERVICO, reducaoServico: CLIN });
  const mc = item(cl, 'mix');
  ok(mc.categoria === 'premissa' && mc.muda && cl.premissas.includes(mc) && !cl.decisivos.includes(mc) && /Anexo III/.test(mc.motivo), 'clínica: o −60% do Anexo III muda o resultado, mas é premissa da lei (não decide a conclusão)');
  ok(cl.conclusao === 'firme' && /toda a receita com −60% \(se o serviço estiver no Anexo III da LC 214\)/.test(mc.resultados[0].rotulo), 'e o teste diz qual anexo');
  // academia: os dois — −30% (registrada no conselho, §3º) e −60% (educação desportiva, NBS 1.2205.12.00)
  const ACAD = { tipo: 'desporto', faixas: ['mixRed30', 'mixRed60'], ramo: 'academia' };
  const ac = avaliarConfianca({ ...SV, pctPJ: 5, pctComprasDespesas: 20 }, M12_ALTA, { ...SERVICO, reducaoServico: ACAD });
  const ma = item(ac, 'mix');
  ok(ma.resultados.length === 2 && /art\. 127, §3º/.test(ma.resultados[0].rotulo) && /NBS 1\.2205\.12\.00/.test(ma.resultados[1].rotulo) && /vale a maior/.test(ma.motivo), 'academia: testa o −30% e o −60% — vale a maior');
  // agronomia e veterinária (15/10/2026, checagem oficial): −60% do Anexo IX sem os requisitos e −30% do art. 127 com eles.
  // Na agronomia, o −60% é da lista da lei (premissa); na veterinária, depende de quanto é animal de produção (dado)
  const AGRO = { tipo: 'agro', faixas: ['mixRed60', 'mixRed30'], ramo: 'agronomia', quem: 'agrônomos e técnicos agrícolas (art. 127, XI e XVIII)', anexo: 'Anexo IX da LC 214 (serviços agronômicos e de técnico agrícola, itens 22 e 23, art. 138)', premissa60: true };
  const VET = { ...AGRO, ramo: 'veterinária', quem: 'médicos veterinários e zootecnistas (art. 127, XIII)', anexo: 'Anexo IX da LC 214 (serviços veterinários para produção animal, item 24, art. 138)', premissa60: false };
  const ag = avaliarConfianca({ ...SV, pctPJ: 5, pctComprasDespesas: 20 }, M12_ALTA, { ...SERVICO, reducaoServico: AGRO });
  const mg = item(ag, 'mix');
  ok(mg.resultados.length === 2 && /se o serviço estiver no Anexo IX da LC 214/.test(mg.resultados[0].rotulo) && /requisitos do art\. 127/.test(mg.resultados[1].rotulo) && /vale a maior/.test(mg.motivo) && /itens 22 e 23/.test(mg.motivo),
    'agronomia: testa o −60% do Anexo IX e o −30% do art. 127 — vale a maior');
  ok(mg.categoria === 'premissa' && ag.conclusao === 'firme' && ag.premissas.includes(mg), 'agronomia: só o −60% da lista vira o resultado — premissa da lei, não tira a conclusão');
  const ag80 = avaliarConfianca(SV, M12_ALTA, { ...SERVICO, reducaoServico: AGRO });
  ok(item(ag80, 'mix').categoria === 'dado' && ag80.conclusao === 'sem_conclusao', 'agronomia: com o −30% (requisitos da sociedade) também virando, é dado da empresa — sem conclusão');
  const vt = avaliarConfianca({ ...SV, pctPJ: 5, pctComprasDespesas: 20 }, M12_ALTA, { ...SERVICO, reducaoServico: VET });
  const mv = item(vt, 'mix');
  ok(mv.categoria === 'dado' && vt.conclusao === 'sem_conclusao' && vt.decisivos.includes(mv) && /animais de produção/.test(mv.resultados[0].rotulo), 'veterinária: o −60% depende de quanto é animal de produção — dado da empresa, sem conclusão');
  ok(vt.faltamCliente.some(f => /animais de produção/.test(f) && /CRMV/.test(f)) && /animais de estimação/.test(mv.motivoCliente), 'o que falta, pro cliente: quanto é animal de produção e o contrato social (CRMV)');
  // quem também vende mercadoria não entra aqui (o CNAE de serviço não decide o mix de quem vende produto)
  const vet = avaliarConfianca({ ...SV, anexo: 'I' }, M12_ALTA, { tipo: 'comercio', vendeMercadoria: true, podeReduzir: false, reducaoServico: { tipo: 'profissao', faixas: ['mixRed30'], ramo: 'veterinária', quem: 'médicos veterinários' } });
  ok(item(vet, 'mix').selo !== 'a conferir', 'empresa que vende mercadoria: o mix segue a regra do ramo, não a do serviço');
  // das notas: a nota de serviço não mostra a redução — continua baixa
  const nt = avaliarConfianca(SV, { ...M12_ALTA, mix: { fonte: 'notas', meses: M12 } }, { ...SERVICO, reducaoServico: CONTAB });
  ok(item(nt, 'mix').nivel === 'baixa' && /a nota de serviço não mostra a redução/.test(item(nt, 'mix').fonte), 'mix puxado das NFS-e: a nota não mostra a redução, confiança baixa');
  // serviço fora do rol continua alíquota cheia pela lei
  ok(item(avaliarConfianca(SV, M12_ALTA, SERVICO), 'mix').selo === 'alta (norma)', 'serviço sem redução pelo CNAE: alíquota cheia pela lei, como antes');
}

console.log('Transporte de passageiros — isenção do art. 157 e −40% do art. 286:');
{
  // ônibus urbano com permissão, o exemplo da leitura do Módulo 07: cheio dá "manter", −40% empata, isento dá "optar por fora"
  const onibus = { anexo: 'III', rbt12: 1800000, receita: 150000, mixCheia: 100, mixRed60: 0, mixRed40: 0, mixRed30: 0, mixZero: 0, pctComprasMercadorias: 0, pctComprasDespesas: 35,
    pctImpostoEmbutido: 0, pctExcluidoST: 0, partilha: 16.6, cbs: 9.2, ibs: 0.1, pctPJ: 0 };
  // fatura com NFS-e: o perfil sai "serviço" pelas saídas, mas é passageiros pelo CNAE
  const av = avaliarConfianca(onibus, M12_ALTA, { tipo: 'servico', passageiros: true, vendeMercadoria: false, podeReduzir: false });
  const mx = item(av, 'mix');
  const r40 = mx.resultados.find(r => /−40%/.test(r.rotulo)), ris = mx.resultados.find(r => /isenção/.test(r.rotulo));
  ok(av.decisao === 'manter' && mx.nivel === 'nao_medido' && mx.selo === 'a conferir', 'ônibus que fatura com NFS-e: o mix é dos passageiros (não "serviço, alíquota cheia pela lei")');
  ok(r40 && r40.decisao === 'manter' && Math.abs(r40.diferenca - (-2309.15)) < 0.01, '−40%: ainda "manter" (empate), −R$ 2.309,15 no semestre');
  ok(ris && ris.decisao === 'fora' && Math.abs(ris.diferenca - (-20945.88)) < 0.01, 'isento: "optar por fora", −R$ 20.945,88 — sem o crédito das despesas (alíquota zero com crédito daria −R$ 50.240,88)');
  ok(av.conclusao === 'sem_conclusao' && av.faltamCliente.some(f => /linha aberta ao público, com itinerário e tarifa fixados pelo poder público/.test(f)) && !av.faltamCliente.some(f => /art\.|LC 214/.test(f)),
    'sem conclusão; pro cliente, falta saber se é linha aberta ao público com tarifa fixada pelo poder público (sem artigo de lei)');
  ok(/sob autorização, permissão ou concessão/.test(mx.motivo) && /urbano, semiurbano e metropolitano \(art\. 285, I\)/.test(mx.motivo), 'o motivo traz a "autorização" do art. 157 e o semiurbano do art. 285, I');
  ok(/art\. 157/.test(mx.efeito) && !/art\.|LC 214/.test(mx.efeitoCliente || 'art.'), 'o efeito do escritório cita o artigo; o do cliente, não');
  // isenção informada na ficha: média, testa o cheio e o −40%
  const isento = { ...onibus, mixCheia: 0, mixZero: 100, pctDespesasComCredito: 0 };
  const ai = avaliarConfianca(isento, { ...M12_ALTA, mix: { fonte: 'manual' } }, { tipo: 'servico', passageiros: true, vendeMercadoria: false, podeReduzir: false });
  const mi = item(ai, 'mix');
  ok(ai.decisao === 'fora' && mi.nivel === 'media' && mi.resultados.length === 2 && mi.resultados.some(r => /tudo à alíquota cheia/.test(r.rotulo)) && ai.conclusao === 'a_confirmar', 'isenção informada: média, testa o cheio e o −40% — a confirmar');
  // fretamento, táxi e escolar: não é transporte público coletivo — alíquota cheia, e não "transporte de cargas"
  const fr = avaliarConfianca(onibus, M12_ALTA, { tipo: 'transporte', passageirosOutros: true, vendeMercadoria: false, podeReduzir: false });
  ok(item(fr, 'mix').selo === 'alta (norma)' && /Fretamento dentro do município, táxi e transporte escolar/.test(item(fr, 'mix').motivo) && !/cargas/.test(item(fr, 'mix').motivo), 'fretamento municipal, táxi e escolar: alíquota cheia pela lei, com o motivo certo');
  ok(/cargas/.test(item(avaliarConfianca(onibus, M12_ALTA, { tipo: 'transporte', vendeMercadoria: false, podeReduzir: false }), 'mix').motivo), 'transporte de cargas continua "sem redução"');
}

console.log('Revisão do Módulo 07 — isenção na ficha, trem urbano, fretamento entre cidades e a aula de academia:');
{
  const onibus = { anexo: 'III', rbt12: 1800000, receita: 150000, mixCheia: 100, mixRed60: 0, mixRed40: 0, mixRed30: 0, mixZero: 0, pctComprasMercadorias: 0, pctComprasDespesas: 60,
    pctImpostoEmbutido: 0, pctExcluidoST: 0, partilha: 16.6, cbs: 9.2, ibs: 0.1, pctPJ: 0 };
  const PASS = { tipo: 'servico', passageiros: true, vendeMercadoria: false, podeReduzir: false };
  // isenção na ficha: as variantes fora dela voltam ao crédito padrão — antes herdavam o crédito zerado da isenção
  const isento = { ...onibus, mixCheia: 0, mixZero: 100, pctDespesasComCredito: 0, pctComprasComCredito: 0 };
  const ai = avaliarConfianca(isento, { ...M12_ALTA, mix: { fonte: 'manual' } }, PASS);
  const r40 = item(ai, 'mix').resultados.find(r => /−40%/.test(r.rotulo));
  const certo = simular({ ...onibus, mixCheia: 0, mixRed40: 100 }).semestre.diferenca;
  ok(r40 && Math.abs(r40.diferenca - certo) < 0.01 && r40.decisao === 'fora', 'isento na ficha: o −40% é testado com o crédito das despesas (' + Math.round(certo) + ', "optar por fora") — antes, sem crédito, dava custo');
  const ai80 = avaliarConfianca({ ...isento, pctComprasDespesas: 80 }, { ...M12_ALTA, mix: { fonte: 'manual' } }, PASS);
  ok(ai80.conclusao === 'firme' && !item(ai80, 'mix').muda, 'com despesas de 80%, cheio e −40% também dão "optar por fora": conclusão firme (antes, "a confirmar" falso)');
  ok(item(ai, 'mix').valor === 'isento pelo art. 157 — sem débito e sem o crédito das compras' && item(ai, 'mix').valorCliente === 'isento — sem imposto na venda e sem crédito nas compras', 'o valor diz "isento" (e, pro cliente, sem o artigo)');
  ok(/Zerado pela isenção/.test(item(ai, 'credDespesas').motivo) && !item(ai, 'credDespesas').efeito && /Zerado pela isenção/.test(item(ai, 'credCompras').motivo) && !item(ai, 'credCompras').efeito,
    'crédito das despesas e das compras zerados pela isenção: o motivo é a isenção, sem faixa a testar');
  // alíquota zero com o crédito mantido (não é a isenção): a isenção é testada e o motivo avisa como lançar
  const zc = avaliarConfianca({ ...onibus, mixCheia: 0, mixZero: 100 }, { ...M12_ALTA, mix: { fonte: 'manual' } }, PASS);
  ok(item(zc, 'mix').resultados.some(r => /isenção/.test(r.rotulo)) && /zere na ficha o crédito das despesas e o % das compras de mercadorias com crédito/.test(item(zc, 'mix').motivo), 'zero com crédito: testa a isenção e diz que campos zerar');
  // trem e metrô: o zero do art. 285, I (com crédito) entra no teste; com despesas de 80% nenhum cenário vira — o texto cita os três
  const tr = avaliarConfianca({ ...onibus, pctComprasDespesas: 80 }, M12_ALTA, { ...PASS, tipo: 'transporte', trilhos: true });
  const mt = item(tr, 'mix');
  ok(mt.resultados.length === 3 && mt.resultados.some(r => /art\. 285, I/.test(r.rotulo)) && !mt.muda && /^Nos 3 cenários testados — /.test(mt.efeito), 'trem urbano: −40%, isenção e zero com crédito; nenhum vira — "Nos 3 cenários testados — …"');
  // fretamento entre cidades: o −40% do art. 286 é questão da lei — premissa, testada, não tira a conclusão
  const FRET = { tipo: 'transporte', passageirosOutros: true, fretamentoIntermunicipal: true, vendeMercadoria: false, podeReduzir: false };
  const fi = avaliarConfianca({ ...onibus, pctComprasDespesas: 50 }, M12_ALTA, FRET);
  const mf = item(fi, 'mix');
  ok(mf.categoria === 'premissa' && mf.selo === 'a conferir' && mf.muda && fi.premissas.includes(mf) && !fi.decisivos.includes(mf) && /art\. 286/.test(mf.motivo), 'fretamento entre cidades: o −40% muda o resultado, mas é premissa da lei (a conferir)');
  // academia: o −30% (registro no conselho) é dado; só o −60% (educação desportiva, lista da lei) mudando, vira premissa
  const ACAD = { tipo: 'desporto', faixas: ['mixRed30', 'mixRed60'], ramo: 'academia' };
  const ac = avaliarConfianca({ ...SV, pctPJ: 5, pctComprasDespesas: 20 }, M12_ALTA, { ...SERVICO, reducaoServico: ACAD });
  const ma = item(ac, 'mix');
  ok(ma.categoria === 'premissa' && ma.resultados.find(r => /−30%/.test(r.rotulo)).decisao === 'manter' && ma.resultados.find(r => /−60%/.test(r.rotulo)).decisao === 'fora' && ac.conclusao !== 'sem_conclusao',
    'academia: só o −60% (lista da lei) vira — premissa, sem "sem conclusão"');
  const ac2 = avaliarConfianca({ ...SV, pctPJ: 30, pctComprasDespesas: 40 }, M12_ALTA, { ...SERVICO, reducaoServico: ACAD });
  ok(item(ac2, 'mix').categoria === 'dado' && ac2.conclusao === 'sem_conclusao', 'academia em que o −30% (registro no conselho) também vira: dado da empresa — sem conclusão');
  // o texto da conta segue o mix: −60% informado numa contabilidade não é "tudo à alíquota cheia"
  const mx6 = avaliarConfianca({ ...SV, mixCheia: 80, mixRed60: 20 }, { ...M12_ALTA, mix: { fonte: 'manual' } }, { ...SERVICO, reducaoServico: CONTAB });
  ok(/A conta usa o mix informado\.$/.test(item(mx6, 'mix').motivo), 'mix informado sem o −30%: "A conta usa o mix informado." (antes, "tudo à alíquota cheia")');
}

console.log('Mercado e hortifrúti sem as notas de venda — a alíquota zero entra no teste:');
{
  // minimercado: com metade a −60% ainda é "manter"; com 40% a zero e 30% a −60% (o exercício do curso), "optar por fora"
  const mm = { anexo: 'I', rbt12: 900000, receita: 75000, mixCheia: 100, mixRed60: 0, mixRed40: 0, mixRed30: 0, mixZero: 0, pctComprasMercadorias: 70, pctComprasDespesas: 3, pctImpostoEmbutido: 0,
    pctExcluidoST: 10, partilha: 15.5, cbs: 9.2, ibs: 0.1, pctPJ: 5 };
  const COM = { tipo: 'comercio', vendeMercadoria: true, podeReduzir: true };
  const av = avaliarConfianca(mm, M12_ALTA, { ...COM, ramoZero: 'mercado' });
  const mx = item(av, 'mix');
  ok(mx.nivel === 'nao_medido' && /cesta básica, o hortifrúti e os ovos têm alíquota zero/.test(mx.motivo), 'mercado sem as notas: não medido, e o motivo fala da alíquota zero');
  ok(mx.resultados.length === 2 && mx.resultados[0].decisao === 'manter' && mx.resultados[1].decisao === 'fora' && /40% da venda com alíquota zero/.test(mx.resultados[1].rotulo), 'metade a −60% não muda; 40% a zero e 30% a −60% muda');
  ok(av.conclusao === 'sem_conclusao' && av.decisivos.includes(mx), 'sem conclusão — antes, só com a metade a −60%, a conta ficava "manter" firme');
  const antes = avaliarConfianca(mm, M12_ALTA, COM);
  ok(antes.conclusao === 'firme' && item(antes, 'mix').resultados.length === 1, '(o mesmo caso sem o ramo de alíquota zero: só a metade a −60%, conclusão firme)');
  const hf = avaliarConfianca(mm, M12_ALTA, { ...COM, ramoZero: 'hortifruti' });
  ok(item(hf, 'mix').resultados.length === 1 && /90% da venda com alíquota zero/.test(item(hf, 'mix').resultados[0].rotulo) && /Anexo XV/.test(item(hf, 'mix').motivo), 'hortifrúti: testa 90% da venda a zero (Anexo XV), não "metade a −60%"');
}

// ---------- Imersão (14/10/2026): o imposto embutido nas compras ----------
// O fornecedor do regime normal destaca o IBS/CBS sobre o valor sem o ICMS (LC 214, art. 12, §2º, V): com o campo em 0 a
// conta credita sobre o valor cheio da nota. Varejo inventado: OPTE com 0%, vira entre 6% e 8%.
console.log('Imposto embutido nas compras:');
{
  const V = { anexo: 'I', rbt12: 1200000, receita: 100000, mixCheia: 100, mixRed60: 0, mixRed40: 0, mixRed30: 0, mixZero: 0, pctComprasComCredito: null,
    pctComprasMercadorias: 90, pctComprasDespesas: 2, pctDespesasComCredito: null, pctImpostoEmbutido: 0, pctExcluidoST: 0, pctReceitaMonofasica: 0,
    partilha: 15.5, cbs: 9.2, ibs: 0.1, pctPJ: 2, creditoEstoqueMes: 0 };
  const VAREJO = { tipo: 'comercio', vendeMercadoria: true, podeReduzir: false };
  const MED = { ...M12_ALTA, mix: { fonte: 'notas', meses: M12 } };
  const { pctEmb, ...SEM_EMB } = MED;
  // não medido (campo em 0, sem as notas de compra): testa 12% e 18% — vira → sem conclusão
  const nm = avaliarConfianca(V, SEM_EMB, VAREJO);
  const e = item(nm, 'embutido');
  ok(nm.decisao === 'fora' && e.nivel === 'nao_medido' && e.categoria === 'dado' && e.confianca === 'não medido', 'campo em 0 sem as notas de compra: não medido (a conta dá "optar por fora")');
  ok(e.resultados.length === 2 && e.resultados.map(r => r.valor).join() === '12,18' && e.muda && nm.decisivos.includes(e) && nm.conclusao === 'sem_conclusao', 'testa 12% e 18% do valor das notas, muda o resultado: sem conclusão');
  ok(e.virada && e.virada.valor > 6 && e.virada.valor < 8 && /vira a partir de [67],\d% do valor das notas/.test(e.efeito), 'diz a partir de quanto vira: ' + e.efeito);
  ok(/LC 214, art\. 12, §2º, II e V/.test(e.motivo) && !/LC 214|art\./.test(e.motivoCliente) && /% de imposto embutido no valor das compras/.test(e.efeitoCliente), 'o motivo do escritório cita a lei; o do cliente, não — e o efeito do cliente fala em imposto embutido no valor das compras');
  ok(nm.faltam.includes('as notas de compra (XML de entrada) dos fornecedores do regime normal') && nm.faltamCliente.includes('as notas de compra (os arquivos XML das notas fiscais de entrada)'), 'o que falta: as notas de compra em XML (e, pro cliente, sem "regime normal")');
  // medido nas notas de compra, um ano: alta, sem faixa — o número vale
  const ms = avaliarConfianca({ ...V, pctImpostoEmbutido: 15 }, MED, VAREJO);
  const em = item(ms, 'embutido');
  ok(em.nivel === 'alta' && !em.resultados.length && /Notas fiscais de compra \(XML\)/.test(em.fonte) && /40 notas/.test(em.motivo) && ms.decisao === 'manter', 'medido nas notas de compra (12 meses): alta, sem faixa a testar — e com 15% a conta é "manter"');
  ok(em.fonteCliente === 'Suas notas fiscais de compra' && /combustível \(monofásico\)/.test(em.motivo), 'pro cliente, "suas notas fiscais de compra"; o motivo avisa o que fica fora (Simples, combustível)');
  // COBERTURA: as notas medidas são só parte das compras com nota (o resto é serviço tomado, com o ISS, que não vem nas notas)
  const c60 = avaliarConfianca({ ...V, pctImpostoEmbutido: 15 }, { ...MED, pctEmb: { fonte: 'notas', meses: M12, notas: 40, cobertura: 60 } }, VAREJO);
  const e60 = item(c60, 'embutido');
  ok(e60.nivel === 'media' && /60,0% das compras com nota/.test(e60.motivo) && e60.resultados.map(r => r.valor.toFixed(1)).join('|') === '10.2|19.0', 'notas que cobrem 60% das compras com nota: média, testa o misturado (15 × 60% + 3 × 40% = 10,2%, abaixo de 15 − 4) e 19%');
  const c20 = avaliarConfianca({ ...V, pctImpostoEmbutido: 18 }, { ...MED, pctEmb: { fonte: 'notas', meses: M12, notas: 3, cobertura: 20 } }, VAREJO);
  const e20 = item(c20, 'embutido');
  ok(e20.nivel === 'baixa' && e20.resultados[0].valor.toFixed(1) === '6.0' && e20.falta === 'o imposto embutido no serviço tomado (o ISS da nota) — informe na ficha o % de todas as compras', 'notas que cobrem só 20%: baixa, testa o % misturado (18 × 20% + 3 × 80% = 6%) e pede o % de todas as compras');
  ok(c20.decisao === 'manter' && e20.muda && c20.conclusao === 'sem_conclusao' && c20.faltamCliente.includes('o ISS das notas dos serviços que a empresa contrata'), 'e se o misturado muda o resultado: sem conclusão (pro cliente: o ISS das notas dos serviços que contrata)');
  // medido em dois meses: média, testa ±4 pontos
  const m2 = avaliarConfianca({ ...V, pctImpostoEmbutido: 9 }, { ...MED, pctEmb: { fonte: 'notas', meses: ['2026-07', '2026-08'], notas: 6 } }, VAREJO);
  const e2 = item(m2, 'embutido');
  ok(e2.nivel === 'media' && e2.resultados.map(r => r.valor).join() === '5,13' && /dois meses/.test(e2.motivo) && e2.falta === 'as notas de compra (XML de entrada) dos outros meses', 'medido em dois meses: média, testa 5% e 13%, falta o resto das notas');
  ok(e2.muda && m2.conclusao === 'a_confirmar' && m2.aConfirmar.includes(e2), 'e se a faixa muda o resultado: a confirmar (não sem conclusão)');
  // digitado na ficha: média, ±5 — o 0 digitado também (só testa 5%)
  const dg = avaliarConfianca({ ...V, pctImpostoEmbutido: 10 }, { ...MED, pctEmb: { fonte: 'manual' } }, VAREJO);
  ok(item(dg, 'embutido').nivel === 'media' && item(dg, 'embutido').fonte === 'Informado, sem as notas de compra' && item(dg, 'embutido').fonteCliente === 'Estimativa do escritório' && item(dg, 'embutido').resultados.map(r => r.valor).join() === '5,15', 'digitado: média, "Informado, sem as notas de compra" (pro cliente, "estimativa do escritório"), testa 5% e 15%');
  const d0 = avaliarConfianca(V, { ...MED, pctEmb: { fonte: 'manual' } }, VAREJO);
  ok(item(d0, 'embutido').nivel === 'media' && item(d0, 'embutido').resultados.map(r => r.valor).join() === '5' && d0.conclusao !== 'sem_conclusao', 'o 0 digitado é informado (média): testa só 5%, nunca sem conclusão');
  // simulação antiga: em 0, não medido (é o campo vazio); preenchido, origem não registrada
  ok(item(avaliarConfianca(V, inferirProcedencia(V, null), VAREJO), 'embutido').nivel === 'nao_medido', 'simulação antiga com o campo em 0: não medido');
  const lg = avaliarConfianca({ ...V, pctImpostoEmbutido: 18 }, inferirProcedencia({ ...V, pctImpostoEmbutido: 18 }, null), VAREJO);
  ok(item(lg, 'embutido').fonte === 'Simulação anterior — origem não registrada' && item(lg, 'embutido').nivel === 'media' && item(lg, 'embutido').fonteCliente === 'Levantamento anterior do escritório', 'simulação antiga com o campo preenchido: média, origem não registrada (pro cliente, levantamento anterior)');
  // só despesas (serviço): testa 5% e 12% · sem compras: o item não aparece
  const sv = avaliarConfianca({ ...V, anexo: 'III', pctComprasMercadorias: 0, pctComprasDespesas: 12, pctPJ: 90 }, SEM_EMB, { tipo: 'servico', vendeMercadoria: false, podeReduzir: false });
  ok(item(sv, 'embutido').resultados.map(r => r.valor).join() === '5,12', 'só despesas (sem mercadoria): testa 5% e 12%');
  ok(!avaliarConfianca({ ...V, pctComprasMercadorias: 0, pctComprasDespesas: 0 }, SEM_EMB, VAREJO).itens.some(it => it.chave === 'embutido'), 'sem compras: o imposto embutido não entra na tabela');
  // na isenção do transporte público o crédito das compras já é zero: o item não aparece
  const PASS = { tipo: 'transporte', vendeMercadoria: false, podeReduzir: false, passageiros: true };
  const isento = { ...V, anexo: 'III', mixCheia: 0, mixZero: 100, pctComprasMercadorias: 20, pctComprasDespesas: 5, pctComprasComCredito: 0, pctDespesasComCredito: 0, pctPJ: 0 };
  ok(!avaliarConfianca(isento, SEM_EMB, PASS).itens.some(it => it.chave === 'embutido'), 'transporte público isento na ficha: sem o item (o crédito das compras já é zero)');
}

console.log('O motor não é chamado com entrada inválida:');
{
  let erro = null;
  try { avaliarConfianca({ ...BASE, receita: 0 }, PROC_BASE, INDUSTRIA); } catch (e) { erro = e; }
  let erroMotor = null; try { simular({ ...BASE, receita: 0 }); } catch (e) { erroMotor = e; }
  ok(!!erro === !!erroMotor, 'sem receita a avaliação para como o motor (' + (erro ? erro.message : 'sem erro') + ')');
}

console.log(falhas ? '\n' + falhas + ' FALHA(S)' : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
