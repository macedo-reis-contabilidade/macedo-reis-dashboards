// As obrigações acessórias de cada regime: o que a lei exige, quando, o prazo e a multa (assets/js/obrigacoes-regime.js,
// 21/12/2026, o pedido do Samuel de 20/12 na Carteira da Precificação). As multas conferidas nas fontes (a LC 123, a Lei
// 8.218, a Lei 10.426, a MP 2.158-35, o DL 1.598, a Lei 14.973, a Lei 6.537 do RS) e as contas com receitas inventadas.
// Rodar com: node tests/obrigacoes-regime.test.mjs
import {
  OBRIGACOES, ORDEM, REGIMES, EXIGE, CHAVE_DA_LINHA, UPF_RS, MEI, CONFERIDO_EM,
  siglaDoRegime, upfDoAno, reais, regraDa, exigencia, quandoNo, multaNo, multaEstimada, aplicaPelasRespostas, multaResumo, chaveDaLinha
} from '../assets/js/obrigacoes-regime.js';

let falhas = 0;
const chk = (nome, cond, extra) => { if (!cond) falhas++; console.log((cond ? '  ✓ ' : '  ✗ ') + nome + (!cond && extra !== undefined ? ' → ' + (typeof extra === 'string' ? extra : JSON.stringify(extra)) : '')); };

const SN = 'Simples Nacional', LP = 'Lucro Presumido', LR = 'Lucro Real';
// as linhas da tabela precificacao_obrigacoes em 21/12/2026 (só a chave e os regimes)
const LINHAS = {
  pgdas: [SN], destda: [SN], efd_reinf: [SN, LP, LR], deiss: [SN, LP, LR], efd_contrib: [LP, LR], mit: [LP, LR],
  efd_icms_ipi: [LP, LR], gia: [LP, LR], iss: [LP, LR], dirbi: [LP, LR], defis: [SN], ecd: [SN, LP, LR], ecf: [LP, LR],
  dmed_sn: [SN], dmed_lplr: [LP, LR], dimob_sn: [SN], dimob_lplr: [LP, LR], ebef: [LP, LR], dctfweb: [SN, LP, LR],
};

console.log('O catálogo e as linhas do banco:');
{
  chk('a leitura tem a data', /^\d{4}-\d{2}-\d{2}$/.test(CONFERIDO_EM));
  chk('os regimes e as siglas', REGIMES.length === 3 && siglaDoRegime(SN) === 'SN' && siglaDoRegime(LP) === 'LP' && siglaDoRegime(LR) === 'LR'
    && siglaDoRegime('MEI') === null && siglaDoRegime('') === null && siglaDoRegime(' Lucro Real ') === 'LR');
  const semRegra = Object.keys(LINHAS).filter(id => !regraDa(id));
  chk('toda linha do banco tem a regra', !semRegra.length, semRegra);
  chk('a DMED e a DIMOB do banco são uma obrigação cada', chaveDaLinha('dmed_sn') === 'dmed' && chaveDaLinha('dmed_lplr') === 'dmed'
    && chaveDaLinha('dimob_lplr') === 'dimob' && chaveDaLinha('ecf') === 'ecf' && Object.keys(CHAVE_DA_LINHA).length === 4);
  const fora = Object.entries(LINHAS).flatMap(([id, rgs]) => rgs.filter(rg => exigencia(id, rg) === 'dispensada').map(rg => id + '/' + rg));
  chk('nenhum regime do banco é um em que a lei dispensa', !fora.length, fora);
  const chaves = Object.keys(OBRIGACOES);
  chk('a ordem da janela tem cada obrigação uma vez', ORDEM.length === chaves.length && chaves.every(k => ORDEM.filter(x => x === k).length === 1));
  const ruins = chaves.filter(k => {
    const r = OBRIGACOES[k];
    if (!r.sigla || !r.prazo || !r.base || !['mensal', 'anual'].includes(r.periodicidade)) return true;
    return Object.values(r.exige).some(e => !EXIGE[e] || e === 'dispensada');
  });
  chk('toda obrigação tem a sigla, o prazo, a base e a exigência que existe', !ruins.length, ruins);
  const semMulta = chaves.flatMap(k => REGIMES.filter(rg => exigencia(k, rg) !== 'dispensada' && !multaNo(k, rg)).map(rg => k + '/' + rg));
  chk('todo regime em que a obrigação vale tem a multa', !semMulta.length, semMulta);
  const semQuando = chaves.flatMap(k => REGIMES.filter(rg => exigencia(k, rg) !== 'dispensada' && !quandoNo(k, rg)).map(rg => k + '/' + rg));
  chk('todo regime em que a obrigação vale tem o quando', !semQuando.length, semQuando);
  chk('a linha que não está no catálogo não quebra', regraDa('nova') === null && exigencia('nova', LP) === null && multaEstimada('nova', LP).curto === '—');
}

console.log('O que a lei exige em cada regime:');
{
  chk('a ECD: facultativa no Simples, conforme a empresa no Presumido, obrigatória no Real',
    exigencia('ecd', SN) === 'facultativa' && exigencia('ecd', LP) === 'condicional' && exigencia('ecd', LR) === 'obrigatoria');
  chk('a EFD-Contribuições e a ECF: obrigatórias no Presumido e no Real, o Simples não entrega',
    exigencia('efd_contrib', LP) === 'obrigatoria' && exigencia('efd_contrib', LR) === 'obrigatoria' && exigencia('efd_contrib', SN) === 'dispensada'
    && exigencia('ecf', LP) === 'obrigatoria' && exigencia('ecf', SN) === 'dispensada');
  chk('a DCTFWeb: conforme a folha no Simples, obrigatória no Presumido e no Real',
    exigencia('dctfweb', SN) === 'condicional' && exigencia('dctfweb', LP) === 'obrigatoria' && exigencia('dctfweb', LR) === 'obrigatoria');
  chk('o PGDAS e a DEFIS: só o Simples, obrigatórios', exigencia('pgdas', SN) === 'obrigatoria' && exigencia('pgdas', LP) === 'dispensada'
    && exigencia('defis', SN) === 'obrigatoria' && exigencia('defis', LR) === 'dispensada');
  chk('a DeSTDA: conforme a operação no Simples', exigencia('destda', SN) === 'condicional' && exigencia('destda', LP) === 'dispensada');
  chk('a DIRBI e o e-BEF: o Simples não entrega', exigencia('dirbi', SN) === 'dispensada' && exigencia('ebef', SN) === 'dispensada'
    && exigencia('dirbi', LP) === 'condicional');
  chk('o quando por regime e o de todos', /dezembro/.test(quandoNo('efd_contrib', LP)) && /sem faturamento/.test(quandoNo('pgdas', SN))
    && quandoNo('pgdas', LP) === quandoNo('pgdas', SN) && /não entrega/.test(quandoNo('ecf', SN)));
  // IN RFB 1.115/2010, art. 1º, IV, e § 3º (22/12/2026: faltavam a holding de imóveis e a dispensa sem operação)
  chk('a DIMOB: a holding de imóveis também, e no ano sem operação ninguém entrega', REGIMES.every(rg => /imóvel próprio ou dos sócios/.test(quandoNo('dimob_lplr', rg)) && /sem operação, não entrega/.test(quandoNo('dimob_lplr', rg))), quandoNo('dimob_lplr', LP));
}

console.log('As multas, pela lei:');
{
  const m = (id, rg, ctx) => multaEstimada(id, rg, ctx || { ano: 2026 });
  chk('o PGDAS: mínimo de R$ 50,00 por mês', m('pgdas', SN).minimo === 50 && m('pgdas', SN).curto === 'mín. R$ 50,00' && m('pgdas', SN).soma
    && /2% ao mês sobre os tributos declarados/.test(m('pgdas', SN).longo) && /dia seguinte ao prazo/.test(m('pgdas', SN).longo), m('pgdas', SN));
  chk('a DEFIS: mínimo de R$ 200,00', m('defis', SN).minimo === 200 && /R\$ 100,00 por grupo de 10/.test(m('defis', SN).longo));
  chk('a DCTFWeb: R$ 200,00 no Simples, R$ 500,00 no Presumido e no Real', m('dctfweb', SN).minimo === 200 && m('dctfweb', LP).minimo === 500 && m('dctfweb', LR).minimo === 500);
  chk('a EFD-Reinf: R$ 500,00, metade no Simples', m('efd_reinf', LR).minimo === 500 && m('efd_reinf', SN).minimo === 250);
  chk('a DMED e a DIMOB: R$ 500,00 por mês no Simples e no Presumido, R$ 1.500,00 no Real',
    m('dmed_sn', SN).minimo === 500 && m('dmed_lplr', LP).minimo === 500 && m('dmed_lplr', LR).minimo === 1500 && m('dimob_lplr', LP).minimo === 500
    && m('dimob_lplr', LR).curto === 'R$ 1.500,00/mês' && m('dmed_lplr', LP).formal === 'R$ 500,00 por mês de atraso', [m('dmed_lplr', LP), m('dmed_lplr', LR)]);
  chk('o MIT: a multa é a da DCTFWeb', m('mit', LP).curto === 'na DCTFWeb' && !m('mit', LP).soma);
  chk('o ISS e a DEIS: a do município, fora das somas', m('iss', LP).tipo === 'municipal' && m('deiss', SN).curto === 'varia por município' && !m('deiss', SN).soma);
  chk('o e-BEF: suspende o CNPJ', m('ebef', LR).tipo === 'cnpj' && m('ebef', LR).formal === 'suspensão do CNPJ');
  chk('a ECD do Simples: sem multa', m('ecd', SN).tipo === 'nenhuma' && m('ecd', SN).curto === 'sem multa' && !m('ecd', SN).soma);
}

console.log('A UPF-RS (a EFD, a GIA e a DeSTDA do RS):');
{
  chk('a de 2026', upfDoAno(2026).valor === 28.3264 && upfDoAno(2026).doAno && UPF_RS[2025] === 27.13);
  const ult = Math.max(...Object.keys(UPF_RS).map(Number));   // a mais recente que o sistema tem (o ano novo não muda o teste)
  chk('o ano sem a UPF usa a mais recente, e diz', upfDoAno(2099).ano === ult && !upfDoAno(2099).doAno && upfDoAno(2019).ano === 2025);
  const efd = multaEstimada('efd_icms_ipi', LP, { ano: 2026 }), des = multaEstimada('destda', SN, { ano: 2026 }), gia = multaEstimada('gia', LR, { ano: 2026 });
  chk('a EFD ICMS/IPI: 120 UPF por mês, R$ 3.399,17', efd.minimo === 3399.17 && efd.curto === '120 UPF · R$ 3.399,17' && efd.formal === '120 UPF-RS (R$ 3.399,17)', efd);
  chk('a GIA: 120 UPF por guia', gia.minimo === 3399.17 && /por guia não entregue/.test(gia.longo));
  chk('a DeSTDA: 60 UPF por mês, R$ 1.699,58', des.minimo === 1699.58 && /2,5% da diferença/.test(des.longo), des);
  chk('em 2025, a UPF de 2025', multaEstimada('gia', LP, { ano: 2025 }).minimo === 3255.6);
  const adiante = multaEstimada('gia', LP, { ano: 2099 });
  chk('no ano sem a UPF, a mais recente, dito', adiante.minimo === Math.round(120 * UPF_RS[ult] * 100) / 100 && adiante.longo.includes(ult + ', a mais recente'), adiante.longo);
}

console.log('As multas pela receita e pelo lucro:');
{
  const efd = multaEstimada('efd_contrib', LP, { receitaAnual: 1200000 });
  chk('a EFD-Contribuições: até 1% da receita do mês (R$ 1.000,00 com R$ 1,2 milhão no ano)', efd.ate === 1000 && efd.curto === 'até R$ 1.000,00' && !efd.soma
    && /0,02% da receita bruta do mês por dia/.test(efd.longo), efd);
  chk('sem a receita, o texto da regra', multaEstimada('efd_contrib', LR).curto === 'até 1% da receita do mês' && multaEstimada('efd_contrib', LR).ate === null);
  const ecd = multaEstimada('ecd', LR, { receitaAnual: 1200000 });
  chk('a ECD do Real: até 1% da receita do ano', ecd.ate === 12000 && /receita do ano/.test(ecd.formal));
  chk('a ECD do Presumido: a da Lei 8.218, sem multa se entregue por opção', multaEstimada('ecd', LP).tipo === 'receita_dia' && /por opção/.test(multaEstimada('ecd', LP).longo));
  chk('a ECF do Presumido: até 1% da receita do ano', multaEstimada('ecf', LP, { receitaAnual: 2400000 }).ate === 24000);
  const ecfR = multaEstimada('ecf', LR, { receitaAnual: 3000000 }), ecfG = multaEstimada('ecf', LR, { receitaAnual: 8000000 });
  chk('a ECF do Real: até 10% do lucro, no máximo R$ 100 mil até R$ 3,6 milhões de receita, senão R$ 5 milhões',
    ecfR.tipo === 'lucro' && /R\$ 100\.000,00/.test(ecfR.formal) && /R\$ 5\.000\.000,00/.test(ecfG.formal) && /90%/.test(ecfR.longo), [ecfR.formal, ecfG.formal]);
  const d1 = multaEstimada('dirbi', LP, { receitaAnual: 6000000 }), d2 = multaEstimada('dirbi', LR, { receitaAnual: 24000000 }), d3 = multaEstimada('dirbi', LR, { receitaAnual: 180000000 });
  chk('a DIRBI: 0,5%, 1% e 1,5% da receita do mês, por mês de atraso', d1.porMes === 2500 && d1.curto === '0,5% da receita/mês'
    && d2.porMes === 20000 && d2.curto === '1% da receita/mês' && d3.porMes === 225000 && /30% dos benefícios/.test(d1.longo), [d1, d2, d3]);
  chk('a DIRBI sem a receita', multaEstimada('dirbi', LP).curto === '0,5% a 1,5% da receita/mês' && multaEstimada('dirbi', LP).porMes === null);
}

console.log('O texto do estudo (o PDF do cliente) é formal:');
{
  const textos = [];
  Object.keys(OBRIGACOES).forEach(k => REGIMES.forEach(rg => {
    if (exigencia(k, rg) === 'dispensada') return;
    [{}, { receitaAnual: 1500000 }, { receitaAnual: 50000000 }].forEach(ctx => textos.push(multaEstimada(k, rg, { ano: 2026, ...ctx }).formal));
  }));
  const informais = textos.filter(t => /(^|\s)(pra|pro|pros|pras)(\s|$)/i.test(t));
  chk('nenhum "pra" ou "pro" no texto das multas do PDF', !informais.length, informais);
  chk('o dinheiro com o espaço comum, sem o de não quebrar', reais(1234.5) === 'R$ 1.234,50' && !/\u00a0/.test(textos.join(' ')));
}

console.log('A DCTFWeb do Simples pelas respostas do bloco C:');
{
  chk('com funcionário, vale', aplicaPelasRespostas('dctfweb', SN, { C1: '2' }) === 'aplicavel');
  chk('com pró-labore, vale', aplicaPelasRespostas('dctfweb', SN, { C1: '0', C5: 'Sim' }) === 'aplicavel');
  chk('com funcionário a registrar, vale', aplicaPelasRespostas('dctfweb', SN, { C1: '0', C2: '1', C5: 'Não' }) === 'aplicavel');
  chk('sem funcionário e sem pró-labore, não', aplicaPelasRespostas('dctfweb', SN, { C1: '0', C5: 'Não' }) === 'nao');
  chk('sem as respostas, falta responder', aplicaPelasRespostas('dctfweb', SN, {}) === 'pendente' && aplicaPelasRespostas('dctfweb', SN, { C1: '0' }) === 'pendente');
  chk('fora do Simples, e outra obrigação, a pergunta da linha decide', aplicaPelasRespostas('dctfweb', LP, { C1: '0' }) === null && aplicaPelasRespostas('ecd', SN, {}) === null);
}

console.log('O resumo da janela "Obrigações por regime":');
{
  const dmed = multaResumo('dmed', { ano: 2026 }), ecf = multaResumo('ecf', { ano: 2026 }), pg = multaResumo('pgdas', { ano: 2026 });
  chk('a DMED: o Simples e o Presumido juntos, o Real à parte', dmed === 'Simples e Presumido: R$ 500,00/mês · Real: R$ 1.500,00/mês', dmed);
  chk('a ECF: o Presumido e o Real, cada um com a sua', /^Presumido: até 1% da receita do ano · Real: até 10% do lucro$/.test(ecf), ecf);
  chk('a de um regime só, sem o nome', pg === 'mín. R$ 50,00', pg);
}

console.log('O MEI:');
{
  chk('o DAS-MEI, a DASN-SIMEI (31 de maio) e o empregado', MEI.itens.length === 3 && /31 de maio/.test(MEI.itens[1].prazo) && /R\$ 50,00/.test(MEI.itens[1].multa)
    && /eSocial/.test(MEI.itens[2].quando) && /38/.test(MEI.base));
}

console.log(falhas ? `\n${falhas} falha(s)` : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
