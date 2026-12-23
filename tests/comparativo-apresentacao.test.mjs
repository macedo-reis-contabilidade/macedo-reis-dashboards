// Teste da apresentação do estudo tributário pro cliente (assets/js/comparativo-apresentacao.js, 29/11/2026, pedido do
// Samuel: "um local onde possamos clicar pra gerar uma apresentação do estudo ... de forma bem ilustrada").
// Rodar com: node tests/comparativo-apresentacao.test.mjs
// Os estudos são inventados (nomes e números) e passam pela conta de verdade (contaDoEstudo); o teste confere o que as
// imagens e a mensagem dizem contra a própria conta: o recomendado é o mais barato entre os regimes que a empresa pode
// adotar no ano da decisão (as janelas de entrada e saída do Simples, a troca entre o Presumido e o Real, o limite), a
// economia, o ano a ano, pra onde vai o imposto (as partes somam o total), o que decide e os próximos passos, com os prazos.

import { contaDoEstudo, comPadroes } from '../assets/js/comparativo-estudo.js';
import { exclusaoObrigatoria } from '../assets/js/comparativo-dados.js';
import { fmtData } from '../assets/js/rescisao-datas.js';
import {
  TITULO, QUASE_EMPATE, GRUPOS, IMAGENS, reais, porcento, milhoes, dataPorExtenso, grupoDoTributo, textosDosGrupos, fraseDosAnos,
  apresentacaoDoEstudo, faltasDoEstudo, comprasAltas, mensagemDaApresentacao, nomeDoArquivo, nomeDoPdf
} from '../assets/js/comparativo-apresentacao.js';
import { PINTORES } from '../assets/js/comparativo-apresentacao-imagem.js';
import { pdfDasImagens, LARGURA_PDF } from '../assets/js/comparativo-apresentacao-janela.js';

let falhas = 0, total = 0;
function verdade(nome, cond, extra) {
  total++;
  if (!cond) falhas++;
  console.log((cond ? '  ok ' : 'FALHA') + '  ' + nome + (!cond && extra != null ? '\n        ' + extra : ''));
}
const perto = (a, b, tol = 1) => Math.abs(a - b) <= tol;
const ALIQ = { cbs: 11.3, cbs_aplicada: 11.2, ibs: 0.1 };
// a receita datada: 12 meses iguais, terminando em setembro de 2026 (out/25 a set/26)
const serieDe = (mes, ate = '2026-09') => Array.from({ length: 12 }, (_, i) => {
  const [a, m] = ate.split('-').map(Number); const d = new Date(Date.UTC(a, m - 1 - 11 + i, 1));
  return { competencia: d.toISOString().slice(0, 7), total: mes };
});
function estudo(entrada, { hoje = '2026-11-29', serie = null, empresa = 'Empresa Inventada Ltda' } = {}) {
  const conta = contaDoEstudo({ entrada: comPadroes(entrada), origens: {}, serie, aliq2027: ALIQ, hoje });
  return { conta, a: apresentacaoDoEstudo({ conta, empresa, hoje, serie }) };
}
const decisao = conta => conta.comparacao.anos.find(r => r.ano === conta.comparacao.decisao.ano);
const msgDe = (a, o = {}) => mensagemDaApresentacao(a, { cliente: 'Maria Souza', quem: 'Thalia', ...o });

console.log('=== os números escritos ===');
verdade('reais: sem os centavos, com o ponto do milhar', reais(182300.4) === 'R$ 182.300' && reais(0) === 'R$ 0' && reais(-5.2) === '−R$ 5', [reais(182300.4), reais(-5.2)].join(' | '));
verdade('porcento: a fração em %, com vírgula', porcento(0.057) === '5,7%' && porcento(0.0912) === '9,1%' && porcento(0.25, 0) === '25%');
verdade('milhoes: mil, milhão e milhões', milhoes(950000) === 'R$ 950 mil' && milhoes(1200000) === 'R$ 1,2 milhão' && milhoes(4800000) === 'R$ 4,8 milhões', [milhoes(950000), milhoes(1200000), milhoes(4800000)].join(' | '));
verdade('a data por extenso, com o mês em maiúscula (o jeito do sistema)', dataPorExtenso('2026-11-29') === '29 de Novembro de 2026' && dataPorExtenso('2026-02-30') === '' && dataPorExtenso(null) === '');

console.log('=== os tipos de imposto ===');
{
  const nomes = { 'DAS': 'das', 'IRPJ': 'lucro', 'CSLL': 'lucro', 'PIS': 'vendas', 'Cofins': 'vendas', 'CBS': 'vendas', 'IBS': 'vendas', 'ICMS': 'vendas', 'ISS': 'vendas', 'IPI': 'vendas',
    'ICMS fora do DAS (sublimite)': 'vendas', 'ISS fora do DAS (sublimite)': 'vendas', 'INSS patronal (CPP, RAT e terceiros)': 'folha', 'INSS sobre o pró-labore (20%)': 'folha',
    'CPP fora do DAS (Anexo IV)': 'folha', 'CPRB': 'folha' };
  const erradas = Object.entries(nomes).filter(([t, g]) => grupoDoTributo(t) !== g);
  verdade('cada tributo do motor no tipo certo (a guia, as vendas, a folha e o lucro)', !erradas.length, JSON.stringify(erradas));
  verdade('os quatro tipos, a guia do Simples primeiro', JSON.stringify(GRUPOS) === '["das","vendas","folha","lucro"]');
  const t26 = textosDosGrupos(2026), t27 = textosDosGrupos(2027, { ipi: true });
  verdade('em 2026, o PIS e a Cofins; em 2027, a CBS e o IBS no lugar deles, e o IPI só quando a empresa tem',
    /PIS, a Cofins/.test(t26.vendas.desc) && !/IPI/.test(t26.vendas.desc) && /CBS e o IBS, que tomam o lugar do PIS e da Cofins/.test(t27.vendas.desc) && /IPI$/.test(t27.vendas.desc), t27.vendas.desc);
}

console.log('=== a frase do ano a ano ===');
verdade('o mesmo regime em todos os cenários', fraseDosAnos([{ ano: 2026, base: true, melhor: 'simples' }, { ano: 2027, melhor: 'simples' }, { ano: 2028, melhor: 'simples' }]) === 'Em todos os cenários, o Simples Nacional é o que custa menos.');
verdade('um até um ano e outro depois',
  fraseDosAnos([{ ano: 2026, base: true, melhor: 'simples' }, { ano: 2027, melhor: 'presumido' }, { ano: 2028, melhor: 'presumido' }]) === 'Pelas regras de hoje, o Simples Nacional custa menos; em 2027 e 2028, o Lucro Presumido.',
  fraseDosAnos([{ ano: 2026, base: true, melhor: 'simples' }, { ano: 2027, melhor: 'presumido' }, { ano: 2028, melhor: 'presumido' }]));
verdade('sem nada, vazio', fraseDosAnos([]) === '' && fraseDosAnos(null) === '');

// ---------------------------------------------------------------------------------------------------------------------
console.log('=== 1. a empresa do Simples que segue no Simples (os três regimes) ===');
const SIMPLES = { objetivo: 'todos', regimeAtual: 'simples', atividades: [{ tipo: 'comercio', receita: 1200000 }], compras: 720000, folha: 120000, proLabore: 36000 };
{
  const sr = serieDe(100000);
  const { conta, a } = estudo(SIMPLES, { serie: sr });
  const r = decisao(conta);
  verdade('o ano da decisão é 2027, e o título o do estudo', a.ano === 2027 && a.titulo === TITULO && a.empresa === 'Empresa Inventada Ltda' && a.data === '29 de Novembro de 2026');
  verdade('o recomendado é seguir no Simples, com o selo do ano', a.resposta.regime === 'simples' && a.resposta.fica && a.resposta.nome === 'Seguir no Simples Nacional' && a.resposta.selo === 'Recomendado para 2027', JSON.stringify(a.resposta));
  verdade('o imposto do recomendado é o da conta', perto(a.resposta.total, r.simples.total, 0.01) && perto(a.resposta.aliquota, r.simples.total / r.receita, 1e-9));
  const seg = a.linhas[1];
  verdade('a economia contra o segundo mais barato (o regime de hoje é o próprio recomendado)', a.economia && !a.economia.deHoje && a.economia.contra === seg.id && perto(a.economia.valor, seg.total - a.resposta.total, 0.01), JSON.stringify(a.economia));
  verdade('o destaque, em reais redondos', a.resposta.destaque === reais(a.economia.valor) + ' a menos', a.resposta.destaque);
  verdade('as linhas do mais barato pro mais caro, a recomendada marcada e a de hoje também',
    a.linhas.every((l, i) => i === 0 || l.total == null || a.linhas[i - 1].total <= l.total) && a.linhas.filter(l => l.recomendado).length === 1 && a.linhas[0].recomendado && a.linhas.find(l => l.hoje).id === 'simples');
  verdade('ninguém impedido (a empresa do Simples pode sair até 31/12)', a.linhas.every(l => !l.impede) && !a.naoDa, JSON.stringify(a.linhas.map(l => l.impede)));
  verdade('o período dos números', a.periodo === 'out/25 a set/26', a.periodo);
  verdade('os três cenários: os 12 meses pelas regras de hoje, 2027 e 2028', a.anos.map(x => x.rotulo).join(',') === 'Últimos 12 meses,2027,2028' && a.anos[0].sub === 'pelas regras de 2026' && a.anos[1].sub === 'com a reforma tributária');
  verdade('o ano a ano com os totais da conta', a.anos.every(x => x.valores.every(v => { const rr = conta.comparacao.anos.find(y => y.ano === x.ano)[v.id]; return v.total == null ? !rr.disponivel : perto(v.total, rr.total, 0.01); })));
  // pra onde vai o imposto: as partes somam o total de cada regime
  verdade('pra onde vai o imposto: o recomendado primeiro, e as partes de cada regime somam o total dele',
    a.composicao[0].id === 'simples' && a.composicao[0].recomendado && a.composicao.every(c => perto(c.partes.reduce((s, p) => s + p.valor, 0), c.total, 1)),
    JSON.stringify(a.composicao.map(c => [c.id, Math.round(c.total), Math.round(c.partes.reduce((s, p) => s + p.valor, 0))])));
  verdade('no Simples, a guia (com o que fica fora dela, quando fica); no Presumido, as vendas, a folha e o lucro',
    a.composicao[0].partes[0].grupo === 'das' && JSON.stringify(a.composicao.find(c => c.id === 'presumido').partes.map(p => p.grupo)) === '["vendas","folha","lucro"]');
  verdade('a legenda só com os tipos que aparecem, e a nota do lucro com os dois regimes', a.legenda.map(l => l.grupo).join(',') === 'das,vendas,folha,lucro' && /Presumido.*Real/.test(a.notaDoLucro));
  verdade('o que decide: o faturamento, a folha, as compras e o regime atual', a.numeros.map(n => n.rotulo).join(',') === 'Faturamento,Folha e pró-labore,Compras,Regime atual' && a.numeros[1].valor === 156000 && a.numeros[3].texto === 'Simples Nacional');
  verdade('sem a escolha entre o Presumido e o Real, sem a régua da margem', a.margem === null);
  verdade('o limite do Simples, pelo ano de agora (a receita datada): abaixo dele',
    a.limite && a.limite.modo === 'ano' && !a.limite.perto && a.limite.frase === 'O faturamento de 2026 chega a R$ 900 mil até setembro; no ritmo dos últimos 3 meses, fecha o ano em R$ 1,2 milhão, abaixo do limite de R$ 4,8 milhões.', a.limite && a.limite.frase);
  verdade('os passos: seguir no Simples (sem prazo) e rever o estudo no fim do ano',
    JSON.stringify(a.passos.map(p => [p.quando, p.titulo])) === '[[null,"Seguir no Simples Nacional"],["Fim de 2027","Rever o estudo"]]', JSON.stringify(a.passos.map(p => [p.quando, p.titulo])));
  // a mensagem
  const m = msgDe(a);
  verdade('a mensagem: o primeiro nome de quem recebe e quem manda', m.startsWith('Oi, Maria! Tudo bem? Aqui é a Thalia, da Macedo & Reis Contabilidade.'), m.split('\n')[0]);
  verdade('a mensagem: o estudo, o período e o resumo', m.includes('Segue o estudo tributário da Empresa Inventada Ltda, feito com os números de out/25 a set/26.') &&
    m.includes('Em 2027, o que custa menos é seguir no Simples Nacional: cerca de ' + reais(a.economia.valor) + ' a menos de impostos no ano do que no ' + a.linhas[1].rotulo + '.'), m);
  verdade('a mensagem: o que cada imagem mostra e o fecho', m.includes('Nas 5 imagens: a resposta, o ano a ano, para onde vai o imposto, o que decide e os próximos passos.') && m.trim().endsWith('Qualquer dúvida, me chama por aqui!'));
  verdade('a mensagem do estudo provisório avisa; a do pronto, não',
    a.preliminar === conta.roteiro.provisorio && msgDe(a).includes('É um estudo preliminar') === a.preliminar && !msgDe({ ...a, preliminar: false }).includes('preliminar'));
  verdade('sem quem manda nem o cliente', mensagemDaApresentacao(a, {}).startsWith('Oi! Tudo bem? Aqui é da Macedo & Reis Contabilidade.'));
  verdade('a nota do estudo preliminar vem primeiro; e as outras duas, sempre',
    (a.preliminar ? a.notas[0].startsWith('Estudo preliminar') : true) && a.notas.some(n => n.startsWith('Estimativa feita com os números da empresa de out/25 a set/26.')) && a.notas.some(n => n.startsWith('Não entram na conta')));
  // sem a receita datada: o limite pelos 12 meses da conta
  const sem = estudo(SIMPLES).a;
  verdade('sem a receita datada: o limite pelos últimos 12 meses, e o período "dos últimos 12 meses"',
    sem.limite.modo === 'doze' && sem.limite.frase === 'O faturamento dos últimos 12 meses é de R$ 1,2 milhão: 25% do limite do Simples, de R$ 4,8 milhões por ano.' && sem.periodo === null &&
    msgDe(sem).includes('feito com os números dos últimos 12 meses.'), sem.limite.frase);
  // as empresas dos mesmos sócios somam no limite
  const g = estudo({ ...SIMPLES, grupo: [{ nome: 'OUTRA EMPRESA DOS SOCIOS', receita: 2400000 }] }).a;
  verdade('com as empresas dos mesmos sócios, o limite pela soma', g.limite.grupo && g.limite.frase.startsWith('Somando as outras empresas dos mesmos sócios, o faturamento dos últimos 12 meses é de R$ 3,6 milhões: 75% do limite'), g.limite.frase);
  // a folha zerada não vira "R$ 0"
  const semFolha = estudo({ ...SIMPLES, folha: 0, proLabore: 0 }).a;
  verdade('sem folha, o quadro da folha fica de fora (não sai "R$ 0")', !semFolha.numeros.some(n => n.rotulo === 'Folha e pró-labore'), semFolha.numeros.map(n => n.rotulo).join(','));
}

console.log('=== 2. o Presumido contra o Real: a margem de lucro decide ===');
const PR = { objetivo: 'presumido_real', regimeAtual: 'presumido', atividades: [{ tipo: 'comercio', receita: 3000000 }], compras: 2000000, folha: 300000, proLabore: 60000, lucroContabil: 60000 };
{
  const sr = serieDe(250000);
  const { conta, a } = estudo(PR, { serie: sr });
  const d = conta.comparacao.decisao;
  verdade('com o lucro baixo, o Real; a economia contra o regime de hoje', a.resposta.regime === 'real' && !a.resposta.fica && a.resposta.nome === 'Lucro Real' && a.economia.deHoje && a.economia.contra === 'presumido', JSON.stringify(a.resposta));
  verdade('só os dois regimes, sem o Simples em lugar nenhum', JSON.stringify(a.regimes) === '["presumido","real"]' && a.linhas.length === 2 && !a.composicao.some(c => c.id === 'simples') && a.limite === null && !a.legenda.some(l => l.grupo === 'das'));
  verdade('a régua da margem: o empate da conta e a margem da empresa', a.margem && perto(a.margem.empate, d.real.empate.presumido.margem, 1e-9) && perto(a.margem.empresa, d.real.margem, 1e-9) && a.margem.recomendado === 'real' && a.margem.informado,
    JSON.stringify(a.margem && { e: a.margem.empate, m: a.margem.empresa }));
  verdade('a frase do empate e a da empresa (pelo resultado da contabilidade)',
    a.margem.frase === 'Com o lucro abaixo de ' + porcento(d.real.empate.presumido.margem) + ' do faturamento (cerca de ' + reais(d.real.empate.presumido.lucro) + ' em 2027), o Lucro Real custa menos; acima disso, o Lucro Presumido.' &&
    a.margem.daEmpresa.endsWith('pelo resultado da contabilidade.'), a.margem.frase + ' | ' + a.margem.daEmpresa);
  verdade('os passos: passar para o Real no primeiro pagamento do IRPJ, e rever o estudo',
    a.passos[0].quando === 'Fevereiro ou abril de 2027' && a.passos[0].titulo === 'Passar para o Lucro Real' && /não é possível trocar no meio do ano/.test(a.passos[0].texto) && a.passos[1].titulo === 'Rever o estudo', JSON.stringify(a.passos[0]));
  verdade('a mensagem diz o regime de hoje', msgDe(a).includes('Em 2027, o regime que custa menos é o Lucro Real: cerca de ' + reais(a.economia.valor) + ' a menos de impostos no ano do que no Lucro Presumido, o regime de hoje.'));
  // em maio de 2027, a escolha de 2027 já foi feita: o Real não dá mais, e a apresentação diz quanto ele economizaria
  const maio = estudo(PR, { serie: sr, hoje: '2027-05-10' }).a;
  verdade('em maio de 2027: segue no Presumido, e o Real fica como "não é possível optar"',
    maio.ano === 2027 && maio.resposta.regime === 'presumido' && maio.resposta.fica && maio.naoDa && maio.naoDa.id === 'real' && maio.naoDa.porque === 'a escolha de 2027 já foi feita no primeiro pagamento do IRPJ do ano' && !maio.economia,
    JSON.stringify({ r: maio.resposta.regime, naoDa: maio.naoDa, ec: maio.economia }));
  verdade('...a frase do recomendado diz que é o único possível, e a mensagem explica o mais barato que não dá',
    maio.resposta.frase === 'É o único regime possível em 2027 nesta comparação.' && msgDe(maio).includes('entre os regimes que a empresa pode adotar,') &&
    msgDe(maio).includes('O Lucro Real sairia ' + reais(maio.naoDa.diferenca) + ' mais barato, mas a escolha de 2027 já foi feita no primeiro pagamento do IRPJ do ano.'), msgDe(maio));
  // quase empatados
  const quase = estudo({ ...PR, lucroContabil: 255000 }, { serie: sr }).a;
  verdade('quase empatados (menos de ' + porcento(QUASE_EMPATE, 0) + '): a frase e a mensagem dizem',
    quase.economia.quaseEmpate && quase.resposta.frase.startsWith('de impostos em 2027: fica quase empatado com o ') && msgDe(quase).includes(', quase empatado com o '), JSON.stringify({ ec: quase.economia, f: quase.resposta.frase }));
}

console.log('=== 3. a empresa do Presumido com o Simples mais barato: a entrada pra 2027 fechou em 15/10 ===');
const JANELA = { objetivo: 'todos', regimeAtual: 'presumido', atividades: [{ tipo: 'comercio', receita: 1000000 }], compras: 600000, folha: 100000, proLabore: 30000, lucroContabil: 200000 };
{
  const sr = serieDe(1000000 / 12);
  const { conta, a } = estudo(JANELA, { serie: sr });
  const r = decisao(conta);
  const maisBarato = ['simples', 'presumido', 'real'].filter(g => r[g].disponivel).sort((x, y) => r[x].total - r[y].total)[0];
  verdade('pela conta, o Simples é o mais barato de 2027', maisBarato === 'simples');
  verdade('mas a entrada fechou: o recomendado é o mais barato entre os outros dois', a.resposta.regime !== 'simples' && a.naoDa && a.naoDa.id === 'simples' && a.naoDa.porque === 'a entrada no Simples para 2027 fechou em 15/10/2026' &&
    perto(a.naoDa.diferenca, a.resposta.total - r.simples.total, 0.01), JSON.stringify(a.naoDa));
  verdade('a linha do Simples diz por que não dá', a.linhas.find(l => l.id === 'simples').impede === a.naoDa.porque);
  verdade('o ano a ano termina dizendo por que o Simples não dá', a.fraseDosAnos.endsWith(' Porém, a entrada no Simples para 2027 fechou em 15/10/2026.'), a.fraseDosAnos);
  verdade('o limite aparece (o Simples importa: é o mais barato que não dá)', a.limite && a.limite.modo === 'ano', a.limite && a.limite.frase);
  if (a.anos.find(x => x.ano === 2028).melhor === 'simples')
    verdade('com o Simples na frente também em 2028: a próxima janela, de 01 a 30/09/2027', a.passos.some(p => p.quando === 'De 01 a 30/09/2027' && p.titulo === 'A entrada no Simples para 2028'), JSON.stringify(a.passos.map(p => p.titulo)));
  // em setembro de 2026, a janela estava aberta
  const set = estudo(JANELA, { serie: sr, hoje: '2026-09-15' }).a;
  verdade('em 15/09/2026, a janela aberta: o Simples é o recomendado, com o prazo da entrada',
    set.resposta.regime === 'simples' && !set.naoDa && set.passos[0].quando === 'De 01/09 a 15/10/2026' && set.passos[0].titulo === 'Pedir a entrada no Simples', JSON.stringify(set.passos[0]));
  // a janela de 2027 foi até 15/10/2026 (Res. CGSN 194/2026): dizia que tinha fechado em 30/09
  const [no15, no16] = ['2026-10-15', '2026-10-16'].map(hoje => estudo(JANELA, { serie: sr, hoje }).a);
  verdade('em 15/10/2026 ainda dava, em 16/10 não', no15.resposta.regime === 'simples' && !no15.naoDa && no16.resposta.regime !== 'simples' && no16.naoDa.id === 'simples', JSON.stringify([no15.resposta.regime, no16.resposta.regime]));
}

console.log('=== 4. a empresa do Simples que sai mais barato no Real ===');
const SAIR = { objetivo: 'todos', regimeAtual: 'simples', atividades: [{ tipo: 'comercio', receita: 4400000 }], compras: 2640000, folha: 220000, proLabore: 60000, lucroContabil: 88000 };
{
  const sr = serieDe(4400000 / 12);
  const { a } = estudo(SAIR, { serie: sr });
  verdade('o recomendado é o Real, contra o Simples de hoje', a.resposta.regime === 'real' && a.economia.deHoje && a.economia.contra === 'simples', JSON.stringify({ r: a.resposta.regime, ec: a.economia }));
  verdade('os passos: comunicar a saída até 31/12/2026 e confirmar o Real no primeiro pagamento do IRPJ',
    a.passos[0].quando === 'Até 31/12/2026' && a.passos[0].titulo === 'Comunicar a saída do Simples' && a.passos[1].titulo === 'Confirmar o Lucro Real' && a.passos[1].quando === 'Fevereiro ou abril de 2027',
    JSON.stringify(a.passos.map(p => [p.quando, p.titulo])));
  verdade('a mensagem lembra o prazo do primeiro passo', msgDe(a).includes('O primeiro passo tem prazo: comunicar a saída do Simples até 31/12/2026.'), msgDe(a));
  // em janeiro de 2027, a saída comunicada já só vale pra 2028: segue no Simples
  const jan = estudo(SAIR, { serie: sr, hoje: '2027-01-10' }).a;
  verdade('em 10/01/2027: a saída só vale para 2028, então segue no Simples, e o Real fica como "não dá"',
    jan.resposta.regime === 'simples' && jan.resposta.fica && jan.naoDa && jan.naoDa.id === 'real' && jan.naoDa.porque === 'a saída do Simples comunicada agora só vale para 2028', JSON.stringify(jan.naoDa));
  // o cadastro que veda o Simples
  const { conta } = estudo(SAIR, { serie: sr });
  const vedado = apresentacaoDoEstudo({ conta: { ...conta, vedado: 'A atividade impede o Simples.' }, empresa: 'X', hoje: '2026-11-29', serie: sr });
  verdade('o Simples vedado pelo cadastro: a linha diz por quê', vedado.linhas.find(l => l.id === 'simples').impede === 'a atividade ou o quadro de sócios impede o Simples hoje');
}

console.log('=== 5. o Simples que passa do limite: a saída obrigatória ===');
const LIMITE = { objetivo: 'todos', regimeAtual: 'simples', atividades: [{ tipo: 'comercio', receita: 5040000 }], compras: 3600000, folha: 600000, proLabore: 120000, lucroContabil: 250000 };
{
  const sr = serieDe(420000);
  const { conta, a } = estudo(LIMITE, { serie: sr });
  const ex = exclusaoObrigatoria(conta.situacao);
  verdade('o Simples não entra em 2027: a linha sem total, com o porquê', a.linhas.find(l => l.id === 'simples').total == null && /limite do Simples/.test(a.linhas.find(l => l.id === 'simples').impede));
  verdade('o primeiro passo: comunicar a saída obrigatória, no prazo da regra', ex && a.passos[0].quando === 'Até ' + fmtData(ex.ate) && a.passos[0].titulo === 'Se passar do limite, comunicar a saída do Simples' &&
    a.passos[0].texto.includes('em ' + conta.situacao.passaEm + '. Se isso se confirmar, a saída é obrigatória e vale a partir de ' + conta.situacao.saiEm + '; se não, a empresa segue no Simples.'), JSON.stringify(a.passos[0]));
  verdade('enquanto é projeção, as imagens dizem que é', conta.situacao.jaPassou === false && a.limiteProjetado === true && /^pela projeção/.test(a.linhas.find(l => l.id === 'simples').impede), a.linhas.find(l => l.id === 'simples').impede);
  const f = estudo(LIMITE, { serie: serieDe(420000, '2026-12'), hoje: '2027-01-10' });
  verdade('com o limite passado, é fato: a saída obrigatória, sem a projeção', f.conta.situacao.jaPassou === true && f.a.limiteProjetado === false && f.a.passos[0].titulo === 'Comunicar a saída obrigatória do Simples'
    && /O faturamento passou do limite de R\$ 4,8 milhões por ano: a saída vale a partir de/.test(f.a.passos[0].texto) && !/projeção|se confirmar/i.test(JSON.stringify(f.a)), JSON.stringify([f.a.passos[0], f.a.limite && f.a.limite.frase]));
  verdade('...e nunca "Seguir no Simples" junto', !a.passos.some(p => p.titulo === 'Seguir no Simples Nacional'));
  verdade('a régua do limite: passou ou passa, com a saída', a.limite && a.limite.passa && a.limite.perto && a.limite.frase.includes('a saída do Simples vale a partir de ' + conta.situacao.saiEm + '.'), a.limite && a.limite.frase);
  verdade('o ano a ano: o Simples sem total onde não entra', a.anos.filter(x => x.ano >= 2027).every(x => x.valores.find(v => v.id === 'simples').total == null));
}

console.log('=== as compras acima de 80% do faturamento (o aviso da janela) ===');
{
  const com = compras => comprasAltas(estudo({ objetivo: 'todos', regimeAtual: 'simples', atividades: [{ tipo: 'comercio', receita: 1000000 }], compras }).conta);
  verdade('acima de 80%, diz quanto; até 80%, nada', Math.abs(com(860000) - 0.86) < 1e-9 && com(800000) === null && com(550000) === null, [com(860000), com(800000)].join(' | '));
  verdade('sem a conta, nada', comprasAltas(null) === null && comprasAltas({ comparacao: null }) === null);
}

console.log('=== o que falta no estudo (o aviso da janela) ===');
{
  const { conta } = estudo(SIMPLES, { serie: serieDe(100000) });
  const f = faltasDoEstudo(conta);
  const esperado = conta.roteiro.passos.filter(p => p.estado !== 'feito' && p.peso === 'decide').map(p => p.curto || p.titulo);
  verdade('as missões que decidem e ainda faltam', conta.roteiro.provisorio && JSON.stringify(f) === JSON.stringify(esperado) && f.length > 0, JSON.stringify(f));
  verdade('estudo pronto: nada', faltasDoEstudo({ roteiro: { provisorio: false, passos: [{ estado: 'aberta', peso: 'decide' }] } }).length === 0 && faltasDoEstudo(null).length === 0);
}

console.log('=== o tom das imagens: formal, sem "pra" nem "pro" ===');
{
  // tudo o que as imagens escrevem, nos estudos acima (a mensagem do WhatsApp é conversa e fica de fora)
  const textos = a => [a.titulo, a.empresa, a.data, a.resposta.selo, a.resposta.nome, a.resposta.destaque, a.resposta.frase, a.fraseDosAnos, a.notaDoLucro,
    ...a.linhas.map(l => l.impede), ...a.anos.flatMap(x => [x.rotulo, x.sub]), ...a.legenda.flatMap(g => [g.rotulo, g.desc]),
    ...a.numeros.flatMap(n => [n.rotulo, n.texto]), ...(a.margem ? [a.margem.titulo, a.margem.frase, a.margem.daEmpresa] : []),
    ...(a.limite ? [a.limite.titulo, a.limite.frase] : []), ...a.passos.flatMap(p => [p.quando, p.titulo, p.texto]), ...a.notas].filter(Boolean);
  const informal = /(^|[^\p{L}])(pra|pro|pros|pras)(?![\p{L}])/iu;
  const casos = [
    estudo(SIMPLES, { serie: serieDe(100000) }).a, estudo(PR, { serie: serieDe(250000) }).a, estudo(PR, { serie: serieDe(250000), hoje: '2027-05-10' }).a,
    estudo(JANELA, { serie: serieDe(1000000 / 12) }).a, estudo(JANELA, { serie: serieDe(1000000 / 12), hoje: '2026-09-15' }).a,
    estudo(SAIR, { serie: serieDe(4400000 / 12) }).a, estudo(SAIR, { serie: serieDe(4400000 / 12), hoje: '2027-01-10' }).a,
    estudo(LIMITE, { serie: serieDe(420000) }).a, estudo({ ...SIMPLES, regimeAtual: null }, { serie: serieDe(100000) }).a
  ].filter(Boolean);
  const achados = casos.flatMap(a => textos(a).filter(t => informal.test(t)));
  verdade('nenhum texto das imagens com "pra" ou "pro" (' + casos.length + ' estudos)', casos.length === 9 && achados.length === 0, JSON.stringify(achados));
  // e o que o próprio desenho escreve (os títulos das páginas, a legenda, o "Não é possível optar")
  const { readFileSync } = await import('node:fs');
  const fonte = readFileSync(new URL('../assets/js/comparativo-apresentacao-imagem.js', import.meta.url), 'utf8');
  const literais = [...fonte.matchAll(/'((?:[^'\\\n]|\\.)*)'/g)].map(m => m[1]).filter(t => informal.test(t));
  verdade('...nem no que o desenho escreve', literais.length === 0, JSON.stringify(literais));
}

console.log('=== sem resultado, sem apresentação ===');
verdade('a conta sem comparação devolve null', apresentacaoDoEstudo({ conta: { comparacao: null } }) === null && apresentacaoDoEstudo({}) === null && mensagemDaApresentacao(null) === '');

console.log('=== a opção por fora do Simples (a Reforma) ===');
{
  // a mesma loja, com a CBS e o IBS dentro e por fora da guia
  const base = { regimeAtual: 'simples', objetivo: 'todos', atividades: [{ tipo: 'comercio', receita: 1800000 }], compras: 1100000, folha: 120000, proLabore: 24000 };
  const d = estudo({ ...base }, { serie: serieDe(150000) }), f = estudo({ ...base, porFora: true }, { serie: serieDe(150000) });
  const parte = (a, g) => (a.composicao.find(x => x.id === 'simples').partes.find(p => p.grupo === g) || { valor: 0 }).valor;
  verdade('por fora: a guia sai menor e a CBS e o IBS vão pra "sobre as vendas"; a nota diz, no tom formal', /No Simples Nacional, a conta considera a CBS e o IBS recolhidos por fora da guia, a opção da empresa\.$/.test(f.a.notaDoLucro) && !/por fora/.test(d.a.notaDoLucro || '')
    && parte(f.a, 'vendas') > 0 && parte(d.a, 'vendas') === 0 && parte(f.a, 'das') < parte(d.a, 'das'), JSON.stringify([f.a.composicao, f.a.notaDoLucro, d.a.composicao, d.a.notaDoLucro]).slice(0, 1200));
}

console.log('=== o nome dos arquivos ===');
{
  const a = { empresa: 'Loja <A/B>: "C*D" | E?' };
  verdade('as imagens, numeradas, sem os caracteres que o Windows não aceita', nomeDoArquivo(a, 0, 5) === 'Estudo tributário - Loja A B C D E (1 de 5).png', nomeDoArquivo(a, 0, 5));
  verdade('o PDF', nomeDoPdf(a) === 'Estudo tributário - Loja A B C D E.pdf' && nomeDoPdf({ empresa: '' }) === 'Estudo tributário.pdf', nomeDoPdf(a));
}

console.log('=== as imagens e o PDF ===');
verdade('uma imagem por item da lista (o que a mensagem diz que vai)', PINTORES.length === IMAGENS.length && IMAGENS.length === 5);
{
  // o jsPDF de mentira: guarda as páginas e as imagens
  const feito = { paginas: [], imagens: [], props: null };
  class JsPdfFalso {
    constructor(o) { feito.paginas.push({ fmt: o.format, ori: o.orientation, unit: o.unit }); }
    addPage(fmt, ori) { feito.paginas.push({ fmt, ori }); }
    addImage(cv, tipo, x, y, w, h, alias, comp) { feito.imagens.push({ cv, tipo, x, y, w, h, comp }); }
    setProperties(p) { feito.props = p; }
  }
  const cvs = Array.from({ length: 5 }, (_, i) => ({ width: 1080, height: 1440, i }));
  pdfDasImagens(JsPdfFalso, cvs, { empresa: 'Loja Inventada' });
  const alt = Math.round(LARGURA_PDF * 1440 / 1080 * 100) / 100;
  verdade('uma página por imagem, da largura do A4 e na proporção da imagem, em pé', feito.paginas.length === 5 && feito.paginas.every(p => p.fmt[0] === LARGURA_PDF && p.fmt[1] === alt && p.ori === 'portrait') && feito.paginas[0].unit === 'pt', JSON.stringify(feito.paginas[0]));
  verdade('cada imagem ocupa a página inteira, em PNG, na ordem', feito.imagens.every((m, i) => m.cv.i === i && m.tipo === 'PNG' && m.x === 0 && m.y === 0 && m.w === LARGURA_PDF && m.h === alt && m.comp === 'FAST'));
  verdade('o título do PDF com a empresa', feito.props && feito.props.title === 'Estudo tributário - Loja Inventada' && feito.props.author === 'Macedo & Reis Contabilidade', JSON.stringify(feito.props));
}

console.log('\n' + (total - falhas) + ' de ' + total + ' conferências ok' + (falhas ? ' — ' + falhas + ' FALHA(S)' : ''));
process.exit(falhas ? 1 : 0);
