// Teste do Comparativo da empresa excluída do Simples (assets/js/comparativo-sem-simples.js e assets/js/comparativo-como-fica.js,
// 29/12/2026: o caso que a Thalia trouxe, pelo Samuel — "mostrar a ela como vai ser a situação ano que vem, e não mostrar
// qual regime é melhor").
// Rodar com: node tests/comparativo-como-fica.test.mjs
// Os estudos são inventados (nomes e números) e passam pela conta de verdade. O teste confere: a marca e a dica da Receita; a
// conta marcada contra a de sempre (os mesmos números, com o Simples fora das opções); o que muda o valor (o padrão que mexe
// com 10% ou mais dos impostos, com as compras com ICMS-ST do Domínio); as imagens (as somas, os prazos, o tom formal, nenhuma
// recomendação de regime); a mensagem; e a excluída no meio de uma apresentação de duas empresas.
import { readFileSync } from 'node:fs';
import { contaDoEstudo, comPadroes, resumoParaGravar } from '../assets/js/comparativo-estudo.js';
import { anoDaEscolha, anoSemSimples, podeFicarSemSimples, marcadoSemSimples, fimDoSimples, textoDoFim, comprasComSt, contaDaTela, fraseSemSimples, resumoDaTela, oQueMexe, MEXE,
  NIVEL_DO_VALOR, PESO_DO_VALOR } from '../assets/js/comparativo-sem-simples.js';
import { comoFicaDoEstudo, mensagemDoComoFica, deCadaCem, IMAGENS_COMO_FICA } from '../assets/js/comparativo-como-fica.js';
import { PINTORES_COMO_FICA } from '../assets/js/comparativo-como-fica-imagem.js';
import { vedacoesDoSimples } from '../assets/js/simples-vedacoes.js';
import { apresentacaoDoGrupo, mensagemDoGrupo } from '../assets/js/comparativo-apresentacao-grupo.js';

let falhas = 0, total = 0;
function verdade(nome, cond, extra) {
  total++;
  if (!cond) falhas++;
  console.log((cond ? '  ok ' : 'FALHA') + '  ' + nome + (!cond && extra != null ? '\n        ' + extra : ''));
}
const perto = (a, b, tol = 0.01) => a != null && b != null && Math.abs(a - b) <= tol;
const ver = o => JSON.stringify(o);
const ALIQ = { cbs: 10.5, cbs_aplicada: 10.4, ibs: 0.1 }, HOJE = '2026-12-29';
const serieDe = (anual, ate = '2026-11') => Array.from({ length: 12 }, (_, i) => {
  const [a, m] = ate.split('-').map(Number); return { competencia: new Date(Date.UTC(a, m - 1 - 11 + i, 1)).toISOString().slice(0, 7), total: anual / 12 };
});
const OFICINA = { objetivo: 'simples_presumido', regimeAtual: 'simples', atividades: [{ tipo: 'comercio', receita: 420000 }, { tipo: 'servico', receita: 60000 }],
  compras: 180000, folha: 72000, proLabore: 19500, crescimentoReceita: 10, crescimentoFolha: 5 };
const digitado = (...ks) => Object.fromEntries(ks.map(k => [k, { fonte: 'digitado', texto: 'digitado aqui' }]));
const NUMEROS = digitado('atividades.0.receita', 'atividades.1.receita', 'folha', 'proLabore', 'compras', 'crescimentoReceita');
const args = (entrada, outros = {}) => ({ entrada: comPadroes({ ...OFICINA, ...entrada }), origens: NUMEROS, serie: serieDe(480000), aliq2027: ALIQ, hoje: HOJE, ...outros });
const doAno = (conta, ano) => conta.comparacao.anos.find(r => r.ano === ano);
const missoes = conta => conta.roteiro.fases.flatMap(f => f.missoes);
const ICMS = 'numero:atividades.0.aliqIcms';

console.log('=== 1. a marca e a dica da Receita ===');
verdade('o ano da escolha é o seguinte ao dos 12 meses', anoDaEscolha({}) === 2027 && anoDaEscolha({ anoBase: 2027 }) === 2028);
verdade('a marca é um ano de verdade', anoSemSimples({ semSimples: 2027 }) === 2027 && anoSemSimples({ semSimples: '2027' }) === 2027 && [true, 'sim', 2026, 0, null, undefined, 2027.5].every(v => anoSemSimples({ semSimples: v }) === null));
verdade('só vale pra empresa que é do Simples hoje', podeFicarSemSimples({ regimeAtual: 'simples' }) && !podeFicarSemSimples({ regimeAtual: 'presumido' }) && !podeFicarSemSimples({}) && !podeFicarSemSimples(null));
verdade('e no ano da escolha', marcadoSemSimples({ regimeAtual: 'simples', semSimples: 2027 }) && !marcadoSemSimples({ regimeAtual: 'simples', semSimples: 2028 }) && !marcadoSemSimples({ regimeAtual: 'real', semSimples: 2027 }));
const L = (...ps) => ({ relatorio_em: '2026-12-07', simples: ps.map(([de, ate]) => ({ de, ate })) });
verdade('o último período do Simples que termina em 31/12 vira a dica, com o dia do relatório', ver(fimDoSimples(L(['2020-01-01', '2024-12-31'], ['2025-01-01', '2026-12-31']), 2027)) === ver({ ate: '2026-12-31', relatorio: '2026-12-07' }));
verdade('com um período aberto, nada', fimDoSimples(L(['2020-01-01', '2024-12-31'], ['2025-01-01', null]), 2027) === null);
verdade('o que termina no ano da escolha ou depois, nada', fimDoSimples(L(['2025-01-01', '2027-06-30']), 2027) === null);
verdade('sem a leitura, sem períodos ou com lixo, nada', [null, {}, { simples: null }, { simples: 'x' }, { simples: [] }, { simples: [{ de: 'x', ate: 'y' }] }].every(l => fimDoSimples(l, 2027) === null));
verdade('a frase da dica', textoDoFim({ ate: '2026-12-31', relatorio: '2026-12-07' }) === 'A Receita mostra o Simples dela só até 31/12/2026, no relatório de 07/12/2026.' && textoDoFim(null) === '');

console.log('\n=== 2. a conta marcada contra a de sempre ===');
const semMarca = args({}), normal = contaDoEstudo(semMarca);
verdade('sem a marca, a conta da tela é a de sempre, byte a byte', ver(contaDaTela(semMarca)) === ver(normal));
verdade('e a que recomendava o Simples (o caso que a Thalia trouxe)', normal.comparacao.decisao.melhor === 'simples');
verdade('a marca de outro ano ou noutro regime de hoje não muda nada', ver(contaDaTela(args({ semSimples: 2028 })).comparacao.decisao) === ver(contaDoEstudo(args({ semSimples: 2028 })).comparacao.decisao)
  && !contaDaTela(args({ semSimples: 2027, regimeAtual: 'presumido' })).semSimples);
const A = args({ semSimples: 2027 }), C = contaDaTela(A), r27 = doAno(C, 2027), n27 = doAno(normal, 2027);
verdade('com ela, o regime de 2027 é o que sobra', C.comparacao.decisao.melhor === 'presumido' && C.semSimples.ano === 2027 && C.semSimples.um === 'presumido' && C.semSimples.outro === null, ver(C.semSimples));
verdade('os números são os mesmos da conta de sempre, nos três anos', [0, 1, 2].every(i => perto(C.comparacao.anos[i].presumido.total, normal.comparacao.anos[i].presumido.total)));
verdade('o Simples sai das opções de 2027 e de 2028, com quanto seria guardado à parte', r27.simples.disponivel === false && r27.simples.semOpcao && perto(r27.simples.seria, n27.simples.total)
  && doAno(C, 2028).simples.semOpcao && perto(doAno(C, 2028).simples.seria, doAno(normal, 2028).simples.total) && !r27.ordem.includes('simples'));
verdade('e segue nos últimos 12 meses: é o que ela paga hoje', C.comparacao.anos[0].simples.disponivel && perto(C.semSimples.hoje.total, normal.comparacao.anos[0].simples.total));
verdade('a volta: a janela de setembro de 2027, pra 2028', C.semSimples.volta.ano === 2028 && C.semSimples.volta.janela === '01 a 30/09/2027' && perto(C.semSimples.volta.simples, doAno(normal, 2028).simples.total), ver(C.semSimples.volta));
const f = fraseSemSimples(C);
verdade('a frase diz como fica, contra o que ela paga hoje, sem "mais barato"', /^Em 2027, fora do Simples, a empresa fica no Lucro Presumido: R\$/.test(f) && /Hoje, no Simples, são R\$.+ por mês/.test(f) && !/mais barato/.test(f), f);
verdade('os prazos: sai a saída do Simples, entra a volta', normal.prazos.some(p => /^Sair do Simples/.test(p.titulo)) && !C.prazos.some(p => /^Sair do Simples|por fora/.test(p.titulo)) && C.prazos.some(p => p.titulo === 'Voltar ao Simples em 2028' && /01 a 30\/09\/2027/.test(p.texto)));
verdade('sem limite nem vedação do Simples', C.limite === null && C.vedado === null);
const nota = 'Serviço no Anexo III no PGDAS: confira.';
verdade('a nota que só serve pra conta do Simples fica de fora; a outra fica', !contaDaTela({ ...A, notas: [nota, 'Outra nota.'], notasSimples: [nota] }).avisos.includes(nota) && contaDaTela({ ...A, notas: [nota, 'Outra nota.'], notasSimples: [nota] }).avisos.includes('Outra nota.'));
const res = resumoDaTela(C);
verdade('o resumo gravado: o regime que fica, a marca e o Simples nulo em 2027', res.melhor === 'presumido' && res.semSimples === 2027 && res.totais['2027'].simples === null && perto(res.totais['2027'].presumido, n27.presumido.total) && ver(res.regimes) === ver(['simples', 'presumido']), ver(res));
verdade('sem a marca, o resumo é o de sempre; sem a conta, null', ver(resumoDaTela(normal)) === ver(resumoParaGravar(normal.comparacao)) && resumoDaTela(null) === null && resumoDaTela({ comparacao: null }) === null);
verdade('as fases: a primeira não pergunta se ela pode ficar no Simples, e a última é como fica', C.roteiro.fases[0].titulo === 'A receita e o Simples' && C.roteiro.fases[3].titulo === 'Como fica' && !missoes(C).some(m => ['vedacoes', 'limite'].includes(m.id)));
const dois = contaDaTela(args({ semSimples: 2027, objetivo: 'todos' })), par = contaDaTela(args({ semSimples: 2027, objetivo: 'presumido_real' }));
verdade('com os três, a escolha é entre os dois que ela pode ter', dois.semSimples.um === null && ['presumido', 'real'].includes(dois.semSimples.regime) && ['presumido', 'real'].includes(dois.semSimples.outro)
  && doAno(dois, 2027)[dois.semSimples.regime].total <= doAno(dois, 2027)[dois.semSimples.outro].total);
verdade('no Presumido × Real, o mesmo resultado, com o que ela paga hoje', par.semSimples.regime === dois.semSimples.regime && perto(doAno(par, 2027).presumido.total, doAno(dois, 2027).presumido.total) && perto(par.semSimples.hoje.total, normal.comparacao.anos[0].simples.total)
  && ver(par.regimes) === ver(['presumido', 'real']));
verdade('e a frase dos dois diz qual é o mais barato entre eles', /É o mais barato dos dois que ela pode ter: no Lucro (Real|Presumido) seriam R\$/.test(fraseSemSimples(par)));
const vedada = contaDaTela({ ...A, vedacoes: vedacoesDoSimples({ cnaePrincipal: '6422-1/00 - Bancos múltiplos, com carteira comercial', naturezaJuridica: '2062', socios: [{ nome: 'A', pj: false }] }) });
verdade('com impedimento no cadastro, a volta diz que ele precisa sair antes', vedada.semSimples.volta.impedida && vedada.prazos.some(p => /tirar os impedimentos/.test(p.texto)));

console.log('\n=== 3. o que muda o valor ===');
const mes = (competencia, compras, compras_st, codigo = 1) => ({ codigo, competencia, compras, compras_st });
verdade('as compras com ICMS-ST: a parte do período do estudo', ver(comprasComSt([mes('2026-10', 1000, 900), mes('2026-11', 1000, 500), mes('2024-01', 9000, 0), mes('2026-12', 5000, 0)], serieDe(480000))) === ver({ pct: 70, compras: 2000 }));
verdade('com dois códigos no mês, o maior de cada número; a parte nunca passa do todo', ver(comprasComSt([mes('2026-10', 1000, 900), mes('2026-10', 800, 100, 2), mes('2026-11', 100, 300)], serieDe(480000))) === ver({ pct: 1000 / 1100 * 100, compras: 1100 }));
verdade('sem a receita datada, os 12 meses mais recentes com compra', comprasComSt(Array.from({ length: 24 }, (_, i) => mes((i < 12 ? '2025-' : '2026-') + String(i % 12 + 1).padStart(2, '0'), 100, i < 12 ? 0 : 100)), null).pct === 100);
verdade('sem compra, sem linha ou com lixo, null', [null, [], [mes('2026-10', 0, 0)], [{ competencia: 'x', compras: 5 }], [{}]].every(l => comprasComSt(l, null) === null));
const comSt = contaDaTela({ ...A, comprasSt: { pct: 90, compras: 180000 } }), semSt = C;
const m1 = missoes(comSt).find(m => m.id === ICMS), t27 = r27.presumido.total;
verdade('o ICMS das vendas no padrão, com 90% das compras com ICMS-ST, decide: o estudo é provisório', !!m1 && m1.peso === 'decide' && m1.estado === 'aberta' && comSt.roteiro.provisorio && !comSt.roteiro.pronto);
const comPct = doAno(contaDoEstudo(args({ atividades: [{ tipo: 'comercio', receita: 420000, pctST: 90 }, { tipo: 'servico', receita: 60000 }] })), 2027).presumido.total;
const com12 = doAno(contaDoEstudo(args({ atividades: [{ tipo: 'comercio', receita: 420000, aliqIcms: 12 }, { tipo: 'servico', receita: 60000 }] })), 2027).presumido.total;
const reais = v => 'R$ ' + Math.round(v).toLocaleString('pt-BR');
verdade('com o ano nos dois casos, pela mesma conta', m1.texto.includes('com 12%, o ano fica em ' + reais(com12)) && m1.texto.includes('90% das compras de mercadoria vêm com ICMS-ST') && m1.texto.includes('o ano fica em ' + reais(comPct)), m1.texto);
verdade('e quanto ele mexe', m1.efeito === 'muda os impostos de 2027 em até ' + reais(t27 - comPct) + ' (' + Math.round((t27 - comPct) / t27 * 100) + '%)' && (t27 - comPct) / t27 >= MEXE, m1.efeito);
verdade('o Ir ao campo leva às vendas com ICMS-ST, e o "Está certo" confere o ICMS', m1.campo === 'atividades.0.pctST' && ver(m1.conferir) === ver(['atividades.0.aliqIcms']));
verdade('o nome sem o anexo e sem os parênteses de dentro', m1.titulo === 'O ICMS das vendas (comércio)' && missoes(comSt).every(m => !/anexo [iv]+\)|\(\w+ \(/i.test(m.titulo)));
const certo = contaDaTela({ ...A, comprasSt: { pct: 90, compras: 180000 }, origens: { ...NUMEROS, 'atividades.0.aliqIcms': { fonte: 'confirmado', texto: 'conferido' } } });
verdade('conferido, a missão sai e o estudo fica pronto (só falta o que importa)', !missoes(certo).some(m => m.id === ICMS) && !certo.roteiro.provisorio);
const cheio = contaDaTela(args({ semSimples: 2027, atividades: [{ tipo: 'comercio', receita: 420000, pctST: 90 }, { tipo: 'servico', receita: 60000 }] }, { comprasSt: { pct: 90, compras: 180000 } }));
verdade('com as vendas com ICMS-ST preenchidas, também', !missoes(cheio).some(m => m.id === ICMS) && !cheio.roteiro.provisorio);
verdade('com poucas compras com ICMS-ST, a frase delas não aparece', !missoes(contaDaTela({ ...A, comprasSt: { pct: 20, compras: 180000 } })).some(m => /ICMS-ST: se a venda/.test(m.texto || '')) && !missoes(semSt).some(m => /pelo Domínio, /.test(m.texto || '')));
const resto = missoes(comSt).find(m => m.id === 'resto');
verdade('os outros padrões ficam na extra, com quanto mudam, sem o que virou missão', resto.peso === 'detalhe' && /^Estão no padrão e mudam pouco os impostos de 2027 \(até [\d,]+% cada um\): /.test(resto.texto) && !/o ICMS das vendas/.test(resto.texto) && !resto.conferir.includes('atividades.0.aliqIcms'), resto.texto);
verdade('cada um dos que ficaram na extra mexe menos que a régua', comSt.mexe.filter(x => x.campo !== 'atividades.0.aliqIcms').every(x => x.mexe / t27 < MEXE) && comSt.mexe.every((x, i, l) => !i || l[i - 1].mexe >= x.mexe));
verdade('oQueMexe só olha o regime que sobra', oQueMexe(A, normal, 'presumido', 2027, t27).every(x => x.valores.every(v => v.total > 0)));
verdade('sem a folha, o texto dela não fala em "mais barato"', !/mais barato/.test(ver(missoes(contaDaTela({ ...args({ semSimples: 2027, folha: 0, proLabore: 0 }), origens: digitado('atividades.0.receita') })).find(m => m.id === 'folha'))));
const parSt = contaDaTela(args({ semSimples: 2027, objetivo: 'presumido_real' }, { comprasSt: { pct: 90, compras: 180000 } }));
verdade('com os dois regimes, também: uma missão só por campo', missoes(parSt).filter(m => m.id.endsWith('atividades.0.aliqIcms')).length === 1 && /90% das compras/.test(missoes(parSt).find(m => m.id.endsWith('atividades.0.aliqIcms')).texto));
verdade('os nomes da precisão falam do valor', NIVEL_DO_VALOR.provisorio === 'falta conferir o que muda o valor' && PESO_DO_VALOR.decide === 'muda o valor' && Object.keys(NIVEL_DO_VALOR).length === 3);
verdade('o progresso conta as missões que ficaram', comSt.roteiro.total === missoes(comSt).filter(m => m.peso !== 'detalhe').length && comSt.roteiro.feitas === missoes(comSt).filter(m => m.peso !== 'detalhe' && m.estado === 'feita').length && comSt.roteiro.proximo && comSt.precisao.nivel === 'provisorio');

console.log('\n=== 4. as imagens ===');
const ap = comoFicaDoEstudo({ conta: C, empresa: 'OFICINA INVENTADA', hoje: HOJE, serie: A.serie });
const todas = (x, out = []) => { if (typeof x === 'string') out.push(x); else if (Array.isArray(x)) x.forEach(y => todas(y, out)); else if (x && typeof x === 'object') Object.values(x).forEach(y => todas(y, out)); return out; };
verdade('cinco imagens, com um desenho pra cada', IMAGENS_COMO_FICA.length === 5 && PINTORES_COMO_FICA.length === 5 && PINTORES_COMO_FICA.every(p => typeof p === 'function'));
verdade('o título e a data', ap.titulo === 'Como ficam os impostos em 2027' && ap.empresa === 'OFICINA INVENTADA' && ap.data === '29 de Dezembro de 2026' && ap.periodo === 'dez/25 a nov/26', ver([ap.data, ap.periodo]));
verdade('hoje e depois, por mês e de cada R$ 100', perto(ap.antes.total, C.semSimples.hoje.total) && perto(ap.depois.total, t27) && perto(ap.depois.mes * 12, t27) && perto(ap.depois.aliquota, t27 / 528000, 1e-9) && deCadaCem(0.2389) === 'R$ 23,89');
verdade('os impostos, um por um, somam o total do ano', perto(ap.impostos.reduce((t, g) => t + g.ano, 0), t27, 1.5) && ap.impostos.every(g => perto(g.linhas.reduce((t, l) => t + l.ano, 0), g.ano) && perto(g.mes * 12, g.ano)));
verdade('cada um com nome de gente', ap.impostos.flatMap(g => g.linhas).every(l => /^(ICMS|ISS|CBS|IBS|INSS sobre a folha|INSS sobre o pró-labore|Imposto de Renda \(IRPJ\)|Contribuição Social \(CSLL\))$/.test(l.nome)), ver(ap.impostos.flatMap(g => g.linhas.map(l => l.nome))));
verdade('a rotina: as seis linhas, hoje e depois', ap.rotina.length === 6 && ap.rotina.every(l => l.hoje && l.depois && l.titulo && l.icone));
const semFolha = comoFicaDoEstudo({ conta: contaDaTela(args({ semSimples: 2027, folha: 0, proLabore: 0, atividades: [{ tipo: 'servico', receita: 300000 }] })), empresa: 'X', hoje: HOJE });
verdade('sem folha, sem a linha dela; só de serviço, sem falar de ICMS', semFolha.rotina.length === 5 && !/ICMS/.test(ver(semFolha.rotina)), ver(semFolha.rotina.map(l => l.titulo)));
const todaSt = comoFicaDoEstudo({ conta: contaDaTela(args({ semSimples: 2027, atividades: [{ tipo: 'comercio', receita: 480000, pctST: 100 }] })), empresa: 'X', hoje: HOJE });
verdade('com toda a venda com ICMS-ST, a nota não destaca o ICMS, e ele não aparece entre os impostos', todaSt.rotina[1].depois === 'Emitidas pelo regime normal, com a CBS e o IBS destacados.' && !todaSt.impostos.flatMap(g => g.linhas).some(l => l.nome === 'ICMS'), ver(todaSt.rotina[1]));
verdade('o ano a ano: os 12 meses, 2027 e 2028 com a volta', ap.anos.length === 3 && ap.anos[0].valores[0].rotulo === 'Simples Nacional' && ap.anos[1].valores.length === 1 && ver(ap.anos[2].valores.map(v => v.rotulo)) === ver(['Lucro Presumido', 'Se voltar ao Simples']));
verdade('quanto a volta mudaria', perto(ap.ganho, C.semSimples.volta.regime - C.semSimples.volta.simples) && ap.fraseDaVolta.includes('de 01 a 30/09/2027') && ap.fraseDaVolta.includes(reais(ap.ganho)), ap.fraseDaVolta);
verdade('os passos, na ordem, com a volta e a revisão no fim', ver(ap.passos.map(p => p.titulo)) === ver(['Ajustar a emissão das notas fiscais', 'Rever os preços de venda', 'Confirmar o Lucro Presumido', 'Pedir a volta ao Simples Nacional', 'Rever o estudo']) && ap.passos[2].quando === 'Abril de 2027');
const palavras = todas(ap);
verdade('o texto é formal: sem "pra", "pro" e "você"', !palavras.some(t => /(^|[^\wÀ-ú])(pra|pro|pras|pros|você|vocês|tu|teu)([^\wÀ-ú]|$)/i.test(t)), palavras.find(t => /(^|[^\wÀ-ú])(pra|pro|você)([^\wÀ-ú]|$)/i.test(t)));
verdade('e nenhuma imagem recomenda regime', !palavras.some(t => /recomend|melhor|mais barat|econom|vale a pena|sai mais/i.test(t)), palavras.find(t => /recomend|melhor|mais barat|econom/i.test(t)));
verdade('nem fala do que é de dentro do escritório', !palavras.some(t => /DAS\b|PGDAS|Domínio|vigia|ponte|LC 123|(^|[^\wÀ-ú])missão/.test(t)), palavras.find(t => /DAS\b|PGDAS|Domínio|vigia|ponte/.test(t)));
const desenho = readFileSync(new URL('../assets/js/comparativo-como-fica-imagem.js', import.meta.url), 'utf8').split('\n').filter(l => !/^\s*\/\//.test(l)).join('\n');
verdade('nem o desenho', !/['"`][^'"`\n]*(^|[^\wÀ-ú])(pra|pro|pras|pros|você)([^\wÀ-ú])[^'"`\n]*['"`]/i.test(desenho));
const virada = comoFicaDoEstudo({ conta: contaDaTela({ ...A, hoje: '2027-01-12' }), empresa: 'X', hoje: '2027-01-12', serie: A.serie });
verdade('depois da virada, "hoje" já é fora do Simples: as imagens dizem o ano', virada.jaSaiu && virada.antes.quando === 'Em 2026' && !virada.passos.some(p => /^Antes da primeira venda|^Janeiro/.test(p.quando || '')), ver(virada.passos.map(p => p.quando)));
const doisAp = comoFicaDoEstudo({ conta: par, empresa: 'X', hoje: HOJE, serie: A.serie });
verdade('com os dois regimes, o outro sai numa nota, com quanto daria', doisAp.outro && doisAp.notaDoOutro.includes(doisAp.outro.rotulo) && doisAp.notaDoOutro.includes(reais(doisAp.outro.total)) && !/recomend|melhor|mais barat/i.test(ver(todas(doisAp))));
verdade('a volta com impedimento no cadastro diz que ele precisa sair', /sem os impedimentos do cadastro/.test(ver(comoFicaDoEstudo({ conta: vedada, empresa: 'X', hoje: HOJE }).passos)));
verdade('sem a marca, sem a conta ou sem nada, null', comoFicaDoEstudo({ conta: normal }) === null && comoFicaDoEstudo({ conta: null }) === null && comoFicaDoEstudo() === null);
verdade('o provisório sai como estudo preliminar, com a nota', comoFicaDoEstudo({ conta: comSt, hoje: HOJE }).preliminar && /^Estudo preliminar/.test(comoFicaDoEstudo({ conta: comSt, hoje: HOJE }).notas[0]) && !comoFicaDoEstudo({ conta: certo, hoje: HOJE }).preliminar);

console.log('\n=== 5. a mensagem ===');
const msg = mensagemDoComoFica(ap, { cliente: 'Maria', quem: 'Thalia' });
verdade('diz como fica, por mês, e a volta', /^Oi, Maria!/.test(msg) && msg.includes('Segue o estudo de como ficam os impostos da OFICINA INVENTADA em 2027') && msg.includes('a média vai de ' + reais(ap.antes.mes) + ' pra ' + reais(ap.depois.mes) + ' por mês') && msg.includes('de 01 a 30/09/2027'), msg);
verdade('sem recomendar regime', !/recomend|melhor|mais barat|econom/i.test(msg));
verdade('o preliminar avisa', /É um estudo preliminar/.test(mensagemDoComoFica(comoFicaDoEstudo({ conta: comSt, hoje: HOJE }))) && !/preliminar/.test(mensagemDoComoFica(comoFicaDoEstudo({ conta: certo, hoje: HOJE }))));
verdade('sem apresentação, nada', mensagemDoComoFica(null) === '' && mensagemDoComoFica({}) === '');

console.log('\n=== 6. a excluída junto com outra empresa ===');
const irma = args({ atividades: [{ tipo: 'comercio', receita: 600000 }] }), itens = [{ empresa: 'OFICINA INVENTADA', conta: C, serie: A.serie }, { empresa: 'PAPELARIA INVENTADA', conta: contaDaTela(irma), serie: serieDe(600000) }];
const g = apresentacaoDoGrupo({ itens, nome: 'As duas', hoje: HOJE }), mg = mensagemDoGrupo(g, {});
verdade('cada empresa no seu regime', !!g && g.grupo.empresas[0].excluida === true && g.grupo.empresas[1].excluida === false && /OFICINA INVENTADA no Lucro Presumido e PAPELARIA INVENTADA no Simples Nacional/.test(mg), mg);
verdade('a mensagem diz quem foi excluída, uma vez', mg.split('foi excluída do Simples Nacional: em 2027, ele não é opção pra ela.').length === 2);
verdade('e ninguém manda comunicar a saída dela', !g.passos.some(p => /Comunicar a saída/.test(p.titulo) && /OFICINA/.test(ver(p))), ver(g.passos.map(p => p.titulo)));
const duas = mensagemDoGrupo(apresentacaoDoGrupo({ itens: [itens[0], { empresa: 'PAPELARIA INVENTADA', conta: contaDaTela({ ...irma, entrada: { ...irma.entrada, semSimples: 2027 } }), serie: serieDe(600000) }], nome: 'As duas', hoje: HOJE }), {});
verdade('as duas excluídas: a mensagem diz de todas', /excluídas do Simples Nacional/.test(duas), duas);

console.log('\n' + (total - falhas) + ' de ' + total + ' conferências ok');
process.exit(falhas ? 1 : 0);
