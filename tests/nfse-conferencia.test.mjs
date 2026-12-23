// A conferência das NFS-e (assets/js/nfse-conferencia.js, 23/12/2026): as prestadas contra a receita de serviços do Domínio
// (o que bate, o mês em fechamento, a nota que falta emitir, a que falta escriturar, o serviço que entrou como venda, o mês
// de antes da carteira) e as tomadas com imposto federal retido (o vencimento, o pagamento na Receita pelo código e pelo
// mês, o Simples que não retém as contribuições, a guia pequena, a consulta que ainda não passou do vencimento, a EFD-Reinf
// que falta). Dados inventados. Rodar com: node tests/nfse-conferencia.test.mjs
import { DESDE, prazoDoPgdas, prazoDaRetencao, prazoDaReinf, servicosNoDominio, contraODominio, difereDoDominio, doSimples, inicioDasRetencoes,
  impostosRetidos, pagamentoNaReceita, situacaoDoImposto, faixaDeMeses, conferirRetencoes, TRIBUTOS, MINIMO } from '../assets/js/nfse-conferencia.js';
import { focosDe, noFoco, contarFocos, FOCOS } from '../assets/js/nfse-tomadas.js';

let falhas = 0;
const chk = (nome, cond, extra) => { if (!cond) falhas++; console.log((cond ? '  ✓ ' : '  ✗ ') + nome + (!cond && extra !== undefined ? ' → ' + JSON.stringify(extra) : '')); };

console.log('Os prazos (as contas de prazo-legal.js):');
chk('o PGDAS de novembro de 2026: dia 21, que o 20 é domingo', prazoDoPgdas('2026-11') === '2026-12-21', prazoDoPgdas('2026-11'));
chk('a retenção de novembro de 2026: sexta 18, o dia útil antes do 20', prazoDaRetencao('2026-11') === '2026-12-18', prazoDaRetencao('2026-11'));
chk('a retenção de dezembro vence em janeiro', prazoDaRetencao('2026-12') === '2027-01-20', prazoDaRetencao('2026-12'));
chk('a EFD-Reinf de dezembro: 15 de janeiro', prazoDaReinf('2026-12') === '2027-01-15', prazoDaReinf('2026-12'));

console.log('O Domínio por empresa:');
const dom = servicosNoDominio([
  { cliente_id: 'a', receita_servicos: '1000.00', receita_bruta: '1000.00', receita_simples: null },
  { cliente_id: 'a', receita_servicos: '0.00', receita_bruta: '0.00', receita_simples: '1500.00' },
  { cliente_id: 'b', receita_servicos: null, receita_bruta: '700.00' }, { cliente_id: null, receita_servicos: '9' }
]);
chk('dois códigos no mesmo cadastro: o maior de cada número', JSON.stringify(dom.get('a')) === '{"servicos":1000,"receita":1500}', dom.get('a'));
chk('o que o Domínio não disse fica nulo, e a linha sem cadastro fica fora', dom.get('b').servicos === null && dom.get('b').receita === 700 && dom.size === 2);

console.log('As prestadas contra o Domínio:');
const base = { notas: 2, valor: 3000, lida: true, dominio: { servicos: 3000, receita: 3000 }, comp: '2026-11', hoje: '2026-12-23' };
const c = (o = {}) => contraODominio({ ...base, ...o });
chk('bate', c().chave === 'igual' && !difereDoDominio(c()) && c().texto.includes('R$ 3.000,00') && c().texto.includes('novembro de 2026'), c());
chk('a diferença de até R$ 1,00 é arredondamento', c({ valor: 3001 }).chave === 'igual' && c({ valor: 2999.01 }).chave === 'igual' && c({ valor: 3001.01 }).chave === 'falta_dominio');
chk('antes do prazo do PGDAS, o mês ainda está em fechamento', c({ valor: 1000, hoje: '2026-12-21' }).chave === 'aberto' && c({ valor: 1000, hoje: '2026-12-21' }).texto.includes('21/12/2026')
  && !difereDoDominio(c({ valor: 1000, hoje: '2026-12-21' })) && c({ valor: 1000, hoje: '2026-12-22' }).chave === 'falta_nota');
const sn = c({ notas: 0, valor: 0 });
chk('o Domínio com serviço e nenhuma nota', sn.chave === 'sem_nota' && difereDoDominio(sn) && sn.texto === 'O Domínio tem R$ 3.000,00 de serviços em novembro de 2026 e não há nota da competência no Ambiente Nacional.', sn);
const fn = c({ valor: 2400 });
chk('o Domínio com mais que as notas', fn.chave === 'falta_nota' && fn.dif === 600 && fn.texto.includes('R$ 600,00 de serviços a mais') && fn.texto.includes('competência de outro mês'), fn);
const fd = c({ valor: 3500, dominio: { servicos: 3000, receita: 3000 } });
chk('as notas com mais que o Domínio', fd.chave === 'falta_dominio' && fd.dif === -500 && fd.texto.includes('R$ 500,00 a mais que os serviços no Domínio (lá, R$ 3.000,00)') && !fd.texto.includes('venda'), fd);
const cv = c({ valor: 3500, dominio: { servicos: 0, receita: 9000 } });
chk('o serviço que pode ter entrado como venda', cv.chave === 'falta_dominio' && cv.texto.includes('A receita do mês lá, R$ 9.000,00, cobre as notas'), cv);
chk('sem a leitura do Ambiente Nacional, sem a linha do Domínio ou sem o número dele, nada', c({ lida: false }) === null && c({ dominio: null }) === null && c({ dominio: { servicos: null, receita: 500 } }) === null);
chk('sem nota e sem serviço, nada', c({ notas: 0, valor: 0, dominio: { servicos: 0, receita: 800 } }) === null);
chk('o mês de antes da entrada na carteira é do escritório anterior; o da entrada conta', c({ entrada: '2026-12-01', valor: 1 }) === null && c({ entrada: '2026-11-20', valor: 1 }).chave === 'falta_nota');
chk('antes de janeiro de 2026 o sistema não tem todas as notas', DESDE === '2026-01' && c({ comp: '2025-12' }) === null && c({ comp: 'lixo' }) === null);

console.log('O que a empresa reteve:');
const n = (data_emissao, o = {}) => ({ data_emissao, status: 'autorizada', ret_inss: null, ret_irrf: null, ret_pcc: null, ...o });
const itens = impostosRetidos([n('2026-09-10', { ret_inss: 12.5 }), n('2026-09-20', { ret_inss: '7.50', ret_irrf: 15 }), n('2026-08-02', { ret_pcc: 46.5 }),
  n('2026-09-21', { ret_inss: 99, status: 'cancelada' }), n('2026-09-22', { ret_inss: 0 }), n(null, { ret_inss: 5 })]);
chk('por imposto e mês da emissão, somado; a cancelada, o zero e a sem data ficam fora', JSON.stringify(itens.map(x => [x.mes, x.tributo, x.valor, x.notas])) === '[["2026-08","pcc",46.5,1],["2026-09","inss",20,2],["2026-09","irrf",15,1]]', itens);
chk('com o vencimento do mês seguinte', itens[1].vence === '2026-10-20' && itens[0].vence === '2026-09-18', itens.map(x => x.vence));

const guia = (arrecadado_em, ...partes) => ({ arrecadado_em, partes: partes.map(([receita_codigo, periodo_apuracao, principal]) => ({ receita_codigo, periodo_apuracao, principal })) });
const inss = { tributo: 'inss', mes: '2026-09', valor: 20, notas: 2, vence: '2026-10-20' };
chk('o pagamento pelo código e pelo mês do período', JSON.stringify(pagamentoNaReceita(inss, [guia('2026-10-19', ['1162-1', '2026-09-30', 20], ['1082-1', '2026-09-30', 900]), guia('2026-11-19', ['1162-1', '2026-10-31', 20])])) === '{"valor":20,"em":"2026-10-19"}');
chk('outro código, outro mês ou guia sem as partes, nada', pagamentoNaReceita(inss, [guia('2026-10-19', ['1708-6', '2026-09-30', 20]), guia('2026-10-19', ['1162-1', '2026-08-31', 20]), { arrecadado_em: '2026-10-19', partes: null }]) === null && pagamentoNaReceita(inss, null) === null);

const sit = (item, o = {}) => situacaoDoImposto(item, { hoje: '2026-12-23', ate: '2026-11-24', ...o });
chk('pago', sit(inss, { guias: [guia('2026-10-19', ['1162-1', '2026-09-30', 20])] }).chave === 'pago' && sit(inss, { guias: [guia('2026-10-19', ['1162-1', '2026-09-30', 20])] }).texto === 'pago em 19/10/2026, segundo a Receita');
chk('pago em parte, com quanto falta', sit(inss, { guias: [guia('2026-10-19', ['1162-1', '2026-09-30', 12])] }).chave === 'parte' && sit(inss, { guias: [guia('2026-10-19', ['1162-1', '2026-09-30', 12])] }).texto.includes('faltam R$ 8,00'));
chk('sem pagamento, com a consulta depois do vencimento', sit(inss).chave === 'sem_pagamento' && sit(inss).texto === 'venceu em 20/10/2026, sem pagamento na Receita até 24/11/2026', sit(inss));
chk('a consulta que não passou do vencimento não diz nada ainda', sit({ ...inss, mes: '2026-11', vence: '2026-12-18' }).chave === 'nao_lido' && sit(inss, { ate: '2026-10-20' }).chave === 'nao_lido');
chk('a vencer', sit({ ...inss, mes: '2026-12', vence: '2027-01-20' }).chave === 'a_vencer' && sit({ ...inss, mes: '2026-12', vence: '2027-01-20' }).texto === 'vence em 20/01/2027');
chk('a empresa cujos pagamentos a ponte não consulta', sit(inss, { ate: null }).chave === 'sem_consulta');
chk('menos de R$ 10,00 não se recolhe sozinho', MINIMO === 10 && sit({ ...inss, valor: 9.99 }).chave === 'pequeno' && sit({ ...inss, valor: 10 }).chave === 'sem_pagamento');
chk('quem é do Simples não retém o PIS, a Cofins e a CSLL; o INSS e o IR, sim', doSimples('Simples Nacional') && doSimples('MEI') && !doSimples('Lucro Presumido') && !doSimples(null)
  && sit({ ...inss, tributo: 'pcc', valor: 46.5 }, { simples: true }).chave === 'nao_retem' && sit({ ...inss, tributo: 'pcc', valor: 46.5 }).chave === 'sem_pagamento' && sit(inss, { simples: true }).chave === 'sem_pagamento');

console.log('Os meses em faixas:');
chk('no mesmo ano', faixaDeMeses(['2026-05']) === '05/2026' && faixaDeMeses(['2026-06', '2026-05']) === '05 e 06/2026' && faixaDeMeses(['2026-05', '2026-06', '2026-07', '2026-07']) === '05 a 07/2026'
  && faixaDeMeses(['2026-02', '2026-07', '2026-08', '2026-09', '2026-10']) === '02 e 07 a 10/2026' && faixaDeMeses([]) === '');
chk('na virada do ano', faixaDeMeses(['2026-11', '2026-12', '2027-01']) === '11/2026 a 01/2027' && faixaDeMeses(['2026-12', '2027-02']) === '12/2026 e 02/2027');

console.log('A conferência da empresa:');
const doAno = ['2026-05-10', '2026-06-10', '2026-07-10', '2026-08-10'].map(d => n(d, { ret_inss: 30 }));
const r1 = conferirRetencoes(doAno, { regime: 'Simples Nacional', reinf: false, ate: '2026-11-24', hoje: '2026-12-23', guias: [guia('2026-07-20', ['1162-1', '2026-06-30', 30])] });
chk('o que falta, por imposto, com os meses e o valor, e a EFD-Reinf que não está ligada', r1.pendente && r1.semReinf
  && r1.texto === 'Retido na nota e sem pagamento na Receita até 24/11: INSS de 05, 07 e 08/2026 (R$ 90,00). Tem nota com INSS retido e não tem a EFD-Reinf ligada em Obrigações fiscais.', r1.texto);
const r2 = conferirRetencoes(doAno, { regime: 'Simples Nacional', reinf: true, ate: '2026-11-24', hoje: '2026-12-23', guias: ['05-31', '06-30', '07-31', '08-31'].map(x => guia('2026-09-01', ['1162-1', '2026-' + x, 30])) });
chk('tudo pago e a EFD-Reinf ligada: nada pendente', !r2.pendente && r2.texto === '' && r2.itens.every(x => x.situacao.chave === 'pago'));
chk('o INSS pequeno também vai na EFD-Reinf; o IR de menos de R$ 10,00, não', conferirRetencoes([n('2026-11-05', { ret_inss: 3 })], { reinf: false, hoje: '2026-12-23' }).semReinf
  && !conferirRetencoes([n('2026-11-05', { ret_irrf: 3 })], { reinf: false, hoje: '2026-12-23' }).semReinf);
chk('só as contribuições no Simples: não retém, então nada a recolher nem a informar', (() => { const r = conferirRetencoes([n('2026-09-05', { ret_pcc: 80 })], { regime: 'Simples Nacional', reinf: false, ate: '2026-11-24', hoje: '2026-12-23' }); return !r.pendente && r.itens.length === 1; })());
chk('fora do Simples, as contribuições contam', conferirRetencoes([n('2026-09-05', { ret_pcc: 80 })], { regime: 'Lucro Presumido', reinf: true, ate: '2026-11-24', hoje: '2026-12-23' }).texto.includes('PIS, Cofins e CSLL de 09/2026 (R$ 80,00)'));
chk('sem conseguir ler as obrigações, não diz que falta a EFD-Reinf', !conferirRetencoes([n('2026-11-05', { ret_inss: 30 })], { reinf: null, hoje: '2026-12-23' }).semReinf);
chk('sem imposto federal retido, nada', conferirRetencoes([n('2026-11-05')], { reinf: false, hoje: '2026-12-23' }) === null && conferirRetencoes(null) === null);
chk('a pago em parte muda a frase', conferirRetencoes([n('2026-09-05', { ret_inss: 30 })], { reinf: true, ate: '2026-11-24', hoje: '2026-12-23', guias: [guia('2026-10-20', ['1162-1', '2026-09-30', 10])] }).texto.startsWith('Retido na nota e sem o pagamento completo na Receita'));
chk('os 12 meses até o da tela, nunca antes de janeiro de 2026', inicioDasRetencoes('2026-11') === '2026-01' && inicioDasRetencoes('2027-03') === '2026-04' && inicioDasRetencoes('2026-01') === '2026-01');
chk('os três impostos, com o campo da nota e os códigos', Object.keys(TRIBUTOS).join() === 'inss,irrf,pcc' && TRIBUTOS.inss.codigos.includes('1162') && TRIBUTOS.irrf.codigos.includes('1708') && TRIBUTOS.pcc.codigos.includes('5952'));

console.log('Os focos de cada tela:');
chk('cinco cartões, a conferência antes do "sem a leitura"', focosDe('prestadas').map(f => f.id).join() === 'todas,retencao,depois,dominio,sem_leitura' && focosDe('tomadas').map(f => f.id).join() === 'todas,retencao,depois,recolher,sem_leitura' && FOCOS.length === 4);
const g = o => ({ notas: [], resumo: { comRetencao: 0, depois: 0 }, leitura: { chave: 'ok' }, ...o });
chk('a empresa sem nota no mês entra no foco dela, e só nele', noFoco(g({ difere: true }), 'dominio') && !noFoco(g({ difere: true }), 'todas') && noFoco(g({ retencoes: { pendente: true } }), 'recolher') && !noFoco(g({ retencoes: { pendente: false } }), 'recolher') && !noFoco(g(), 'dominio'));
chk('os números', JSON.stringify(contarFocos([g({ difere: true }), g()], focosDe('prestadas'))) === '{"todas":0,"retencao":0,"depois":0,"dominio":1,"sem_leitura":0}');

console.log(falhas ? `\n${falhas} FALHA(S)` : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
