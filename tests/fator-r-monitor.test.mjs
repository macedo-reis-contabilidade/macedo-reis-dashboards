// O Fator R que o sistema acompanha sozinho (assets/js/fator-r-monitor.js, 08/11/2026): quem entra na lista (o CNAE
// e o Anexo V na apuração do Domínio), o FS12 ÷ RBT12 pela ponte e o aviso do anexo apurado diferente do fator.
// Rodar com: node tests/fator-r-monitor.test.mjs
import { cnaeDoFatorR, digitosDoCnae, fatorDoPA, juntarPorMes, motivosDaEmpresa, linhaDaEmpresa, ultimoMesFechado, proximoPA, faixaDoFator, mesAntes, proLaboreDos28, textoDoProLabore, tetoDoInss } from '../assets/js/fator-r-monitor.js';
import { TETO_RGPS, doAno } from '../assets/js/tabelas-do-ano.js';

let falhas = 0;
const chk = (nome, cond, extra) => { if (!cond) falhas++; console.log((cond ? '  ✓ ' : '  ✗ ') + nome + (!cond && extra !== undefined ? ' → ' + extra : '')); };
const igual = (nome, obtido, esperado) => chk(nome, obtido === esperado, JSON.stringify(obtido) + ' (esperado ' + JSON.stringify(esperado) + ')');
const perto = (nome, a, b) => chk(nome, a != null && Math.abs(a - b) < 1e-9, a + ' (esperado ' + b + ')');

console.log('O CNAE:');
igual('os dígitos do texto do cadastro', digitosDoCnae('7319-0/03 - Marketing direto'), '7319003');
igual('o CNAE de 6 dígitos ganha o zero da frente', digitosDoCnae('111301'), '0111301');
chk('publicidade é do fator r', !!cnaeDoFatorR('7319-0/03 - Marketing direto'));
chk('TI é do fator r', !!cnaeDoFatorR('6201-5/01 - Desenvolvimento de programas'));
chk('a saúde é do fator r', !!cnaeDoFatorR('8690-9/01 - Práticas integrativas'));
chk('a contabilidade não (Anexo III de sempre)', !cnaeDoFatorR('6920-6/01 - Atividades de contabilidade'));
chk('o comércio não', !cnaeDoFatorR('4772-5/00 - Comércio varejista de cosméticos'));
chk('sem CNAE, não', !cnaeDoFatorR(null));

console.log('O mês fechado:');
igual('até o dia 20, o de dois meses atrás', ultimoMesFechado('2026-11-08'), '2026-09');
igual('depois do dia 20, o mês passado', ultimoMesFechado('2026-11-21'), '2026-10');
igual('o PA mais novo é o seguinte', proximoPA('2026-11-08'), '2026-10');
igual('mês antes, virando o ano', mesAntes('2026-01', 1), '2025-12');

// 12 meses de 10/2025 a 09/2026: receita de 10 mil e folha de 2.500 (salário 2.000 + pró-labore 300 + FGTS 200)
const linhas = [];
for (let k = 1; k <= 12; k++) linhas.push({ competencia: mesAntes('2026-10', k), receita_simples: 10000, salarios: 2000, pro_labore_valor: 300, fgts: 200, receita_anexo_3: 10000 });
console.log('A conta:');
const meses = juntarPorMes(linhas);
const r = fatorDoPA(meses, '2026-10', null);
perto('FS12 = 12 × 2.500', r.fs12, 30000);
perto('RBT12 pela ponte = 12 × 10 mil', r.rbt12, 120000);
igual('a fonte do RBT12', r.fonteRbt, 'ponte');
perto('fator r = 25%', r.fator, 0.25);
igual('abaixo de 28%, Anexo V', r.anexo, 'V');
const r2 = fatorDoPA(meses, '2026-10', 100000);
perto('o RBT12 do PGDAS vale sobre a soma da ponte', r2.fator, 0.30);
igual('com 30%, Anexo III', r2.anexo, 'III');
const curto = juntarPorMes(linhas.slice(0, 6));
const r3 = fatorDoPA(curto, '2026-10', 60000);
igual('com 6 meses de folha, conta os lidos', r3.lidos, 6);
perto('e usa a média × 12', r3.fs12, 30000);
igual('sem RBT12 de lado nenhum, sem fator', fatorDoPA(curto, '2026-10', null).fator, null);
chk('o mesmo documento em dois códigos: o maior', juntarPorMes([{ competencia: '2026-01', salarios: 100 }, { competencia: '2026-01', salarios: 300 }]).get('2026-01').salarios === 300);
igual('a faixa: 29% no fio', faixaDoFator(0.29), 'fio');
igual('a faixa: 26% perto', faixaDoFator(0.26), 'perto');

console.log('Quem entra:');
const comps = [...meses.keys()].sort();
igual('o CNAE principal do fator r entra', motivosDaEmpresa({ cnae_principal: '7311-4/00 - Agências de publicidade' }, meses, comps).length >= 1, true);
igual('o Anexo III sozinho, sem o CNAE, não entra', motivosDaEmpresa({ cnae_principal: '6920-6/01 - Contabilidade' }, meses, comps).length, 0);
const comV = juntarPorMes(linhas.map(l => ({ ...l, receita_anexo_3: 0, receita_anexo_5: 10000 })));
chk('a receita no Anexo V entra, com qualquer CNAE', motivosDaEmpresa({ cnae_principal: '4772-5/00 - Comércio' }, comV, comps).some(m => m.tipo === 'anexo'));
igual('o CNAE secundário sem o Anexo V não entra', motivosDaEmpresa({ cnae_principal: '6920-6/01 - Contabilidade', cnaes_secundarios: ['7020-4/00 - Consultoria'] }, meses, comps).length, 0);

console.log('A linha da tela:');
// o 09/2026 com o RBT12 da apuração e a receita no Anexo III: o fator do PA dá V (25%)
const l = linhaDaEmpresa({ cliente: { cnae_principal: '7319-0/03 - Marketing direto' }, linhas: linhas.map(x => x.competencia === '2026-09' ? { ...x, rbt12: 120000 } : x), pgdas: [], hoje: '2026-11-08' });
igual('o PA mostrado é o 10/2026', l.ultimo.competencia, '2026-10');
chk('apurado no III com o fator no V: avisa', l.avisos.some(a => a.includes('Apurado no Anexo III')), l.avisos.join(' / '));
igual('nada da empresa sem o fator r', linhaDaEmpresa({ cliente: { cnae_principal: '4711-3/02 - Supermercado' }, linhas: [], pgdas: [], hoje: '2026-11-08' }), null);

console.log('O pró-labore que leva a 28% (18/12/2026):');
// 12 meses (12/2025 a 11/2026) de 10 mil de receita no Anexo V, um sócio com 1.621 de pró-labore e sem funcionários
const soSocio = [];
for (let k = 1; k <= 12; k++) soSocio.push({ competencia: mesAntes('2026-12', k), receita_simples: 10000, receita_anexo_5: 10000, pro_labore_valor: 1621, pro_labore: 1, salarios: 0, fgts: 0, rbt12: 120000 });
const a = linhaDaEmpresa({ cliente: { cnae_principal: '6201-5/01 - Desenvolvimento de programas' }, linhas: soSocio, pgdas: [], hoje: '2026-12-18' }).pl28;
igual('o primeiro mês é o de hoje', a && a.primeiro, '2026-12');
igual('e leva o PA seguinte', a && a.alvo, '2027-01');
perto('os outros 11 meses: 11 × 1.621', a.folhaOnze, 17831);
perto('o primeiro mês: 28% de 120 mil − 17.831', a.plPrimeiro, 15769);
perto('todo mês: 28% de 10 mil', a.plMes, 2800);
perto('o DAS cai 120 mil × (15,5% − 6%) por ano', a.dasCai, 11400);
perto('o INSS sobe 12 × 11% × (2.800 − 1.621)', a.inssSobe, 1556.28);
const ta = textoDoProLabore(a);
chk('o texto do primeiro mês', ta.linhas[0].startsWith('Pró-labore de 12/26: R$ 15.769,00.'), ta.linhas[0]);
chk('o de todo mês, com o de hoje', ta.linhas[1].includes('R$ 2.800,00 (hoje, R$ 1.621,00)'), ta.linhas[1]);
chk('o IR do sócio fica de fora, dito', ta.linhas[2].includes('O IR do sócio não entra na conta'), ta.linhas[2]);
chk('é estimativa, e quem decide é quem cuida da empresa', ta.detalhe.startsWith('Estimativa: quem decide o pró-labore é quem cuida da empresa.'));
// novembro ainda sem a folha no Domínio: estimado pela de outubro
const semNov = linhaDaEmpresa({ cliente: { cnae_principal: '6201-5/01 - TI' }, linhas: soSocio.map(x => x.competencia === '2026-11' ? { ...x, salarios: null, fgts: null, pro_labore_valor: null } : x), pgdas: [], hoje: '2026-12-18' }).pl28;
igual('o mês sem a folha lida entra estimado', semNov && semNov.estimados.map(e => e.competencia + ':' + e.como).join(), '2026-11:ultimo');
perto('pela folha do último mês lido', semNov.folhaOnze, 17831);
// o Domínio já tem a folha de dezembro: o primeiro mês é janeiro
const comDez = linhaDaEmpresa({ cliente: { cnae_principal: '6201-5/01 - TI' }, linhas: [...soSocio, { competencia: '2026-12', receita_simples: 10000, receita_anexo_5: 10000, pro_labore_valor: 1621, pro_labore: 1 }], pgdas: [], hoje: '2026-12-28' }).pl28;
igual('com a folha deste mês no Domínio, o primeiro é o seguinte', comDez && comDez.primeiro, '2027-01');
// com funcionários: a folha deles (a média dos 12 meses, sem o pró-labore) sai do que o pró-labore precisa
const comFunc = linhaDaEmpresa({ cliente: { cnae_principal: '6201-5/01 - TI' }, linhas: soSocio.map(x => ({ ...x, salarios: 500, fgts: 40 })), pgdas: [], hoje: '2026-12-18' }).pl28;
perto('a folha dos funcionários por mês', comFunc.outraFolha, 540);
perto('todo mês: 2.800 − 540', comFunc.plMes, 2260);
perto('o primeiro mês: 33.600 − 11 × 2.161 − 540', comFunc.plPrimeiro, 9289);
// dois sócios: o teto do INSS é de cada um
const dois = soSocio.map(x => ({ ...x, receita_simples: 50000, receita_anexo_5: 50000, rbt12: 600000, pro_labore: 2, pro_labore_valor: 3000 }));
const d2 = linhaDaEmpresa({ cliente: { cnae_principal: '6201-5/01 - TI' }, linhas: dois, pgdas: [], hoje: '2026-12-18' }).pl28;
perto('todo mês: 28% de 50 mil', d2.plMes, 14000);
perto('o INSS de dois sócios, 7 mil cada, abaixo do teto', d2.inssNovo, 18480);
const d1 = linhaDaEmpresa({ cliente: { cnae_principal: '6201-5/01 - TI' }, linhas: dois.map(x => ({ ...x, pro_labore: 1 })), pgdas: [], hoje: '2026-12-18' }).pl28;
perto('o de um sócio só, no teto', d1.inssNovo, 12 * 932.31);
chk('o texto diz os sócios', textoDoProLabore(d2).linhas[1].includes('somando os 2 sócios') && textoDoProLabore(d2).linhas[2].includes('o INSS dos 2 sócios'));
// apurado no III com o fator no V: o DAS não cai (já sai pelo III)
const noIII = linhaDaEmpresa({ cliente: { cnae_principal: '7319-0/03 - Marketing direto' }, linhas: soSocio.map(x => ({ ...x, receita_anexo_5: 0, receita_anexo_3: 10000 })), pgdas: [], hoje: '2026-12-18' }).pl28;
igual('apurado no III: o DAS não muda', noIII && noIII.dasMotivo, 'sem_v');
chk('e o texto diz', textoDoProLabore(noIII).linhas[2].includes('o DAS não muda'));
// a loja com um pouco de serviço no Anexo V (23/12/2026): o INSS sobe mais do que o DAS cai, e a tela diz isso numa linha só
const loja = linhaDaEmpresa({ cliente: { cnae_principal: '4712-1/00 - Mercearia' }, linhas: soSocio.map(x => ({ ...x, receita_simples: 50000, receita_anexo_5: 200, rbt12: 600000 })), pgdas: [], hoje: '2026-12-18' }).pl28;
perto('a loja: o DAS cairia 2.400 × (17,85% − 10,56%)', loja.dasCai, 174.96);   // a 3ª faixa: 19,5% − 9.900 ÷ 600 mil no V, 13,5% − 17.640 ÷ 600 mil no III
const tl = textoDoProLabore(loja);
chk('não compensa: uma linha, com os dois lados', tl.compensa === false && tl.linhas.length === 1 && tl.linhas[0].startsWith('Não compensa: por ano, o DAS cairia R$ ') && tl.linhas[0].includes('e o INSS do sócio subiria R$ '), tl.linhas.join(' | '));
chk('… e o pró-labore que seria preciso fica nas contas', tl.detalhe.includes('Chegar a 28% pediria R$ ') && !tl.linhas[0].includes('Pró-labore de'), tl.detalhe.slice(0, 200));
chk('quando compensa, as três linhas de sempre', ta.compensa === true && ta.linhas.length === 3 && textoDoProLabore(noIII).compensa === true);
// com o fator em 28% ou mais, nada
const folgado = linhaDaEmpresa({ cliente: { cnae_principal: '6201-5/01 - TI' }, linhas: soSocio.map(x => ({ ...x, pro_labore_valor: 3000 })), pgdas: [], hoje: '2026-12-18' });
igual('no Anexo III pelo fator, sem a conta', folgado.pl28, null);
igual('sem o último PA, nada', proLaboreDos28({ meses: new Map(), ultimo: null, hoje: '2026-12-18' }), null);
// o teto: o do ano (assets/js/tabelas-do-ano.js), e o ano que ainda não está lá usa o último que o sistema tem
for (const [ano, v] of Object.entries(TETO_RGPS)) igual('o teto de ' + ano, JSON.stringify(tetoDoInss(Number(ano))), JSON.stringify({ teto: v, ano: Number(ano) }));
igual('o ano sem o teto usa o último, e diz qual', JSON.stringify(tetoDoInss(2099)), JSON.stringify({ teto: doAno(TETO_RGPS, 2099).valor, ano: Math.max(...Object.keys(TETO_RGPS).map(Number)) }));

console.log(falhas ? '\n' + falhas + ' falha(s)' : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
