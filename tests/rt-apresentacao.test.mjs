// A apresentação da Reforma pro cliente (assets/js/rt-apresentacao.js, 18/12/2026): o regime de 2027 pelo portal, os
// números da simulação (quando ela tem conclusão), a explicação sem número, o que muda em 2027, os avisos antes de mandar,
// a mensagem e o tom formal das imagens. As empresas são inventadas.
// Rodar com: node tests/rt-apresentacao.test.mjs
import { simular } from '../assets/js/rt-motor.js';
import { quadroDosCaminhos, brl } from '../assets/js/rt-explicado.js';
import { apresentacaoDoCaso, avisosDoCaso, regimeEm2027, simulacaoQueVale, mensagemDaApresentacao, nomeDoArquivo, nomeDoPdf, TITULO } from '../assets/js/rt-apresentacao.js';
import { RT_NOTAS, RT_COBRANCA } from '../assets/js/rt-prazos.js';

let falhas = 0;
const ok = (cond, nome, extra) => { if (!cond) falhas++; console.log((cond ? '  ✓ ' : '  ✗ ') + nome + (!cond && extra !== undefined ? ' → ' + extra : '')); };

// uma loja que vende a consumidor final (fica no DAS) e uma consultoria que vende a empresas (vale por fora)
const LOJA = { anexo: 'I', rbt12: 600000, receita: 50000, mixCheia: 100, pctComprasMercadorias: 50, partilha: 15.5, cbs: 10.4, ibs: 0.1, pctPJ: 0 };
const CONSULTORIA = { anexo: 'V', rbt12: 900000, receita: 75000, mixCheia: 100, pctComprasMercadorias: 0, pctComprasDespesas: 13.333333, pctImpostoEmbutido: 5, pctExcluidoST: 0, partilha: 19.15, cbs: 10.4, ibs: 0.1, pctPJ: 70 };
const sim = (ent, conclusao = 'firme') => ({ ent, r: simular(ent), conclusao });
const HOJE = '2026-12-18';

console.log('O regime de 2027, pelo portal:');
ok(regimeEm2027({ status: 'opcao_registrada', decisao: 'por_fora' }) === 'fora', 'a opção registrada é por fora');
ok(regimeEm2027({ status: 'decidido', decisao: 'por_dentro' }) === 'dentro', 'decidida por dentro é por dentro');
ok(regimeEm2027({ status: 'opcao_registrada', decisao: 'por_dentro' }) === 'fora', 'a decisão por dentro com a opção ainda registrada segue por fora (até cancelar no portal)');
ok(!simulacaoQueVale(sim(LOJA, 'sem_conclusao')) && simulacaoQueVale(sim(LOJA, 'a_confirmar')) && !simulacaoQueVale(null), 'a simulação sem conclusão não vale pra apresentação');

console.log('A loja, com tudo no DAS:');
const loja = apresentacaoDoCaso({ empresa: 'Loja Inventada', caso: { status: 'decidido', decisao: 'por_dentro' }, sim: sim(LOJA), hoje: HOJE });
ok(loja.regime === 'dentro' && loja.comNumeros, 'por dentro, com os números');
ok(loja.resposta.nome === 'A CBS e o IBS dentro do DAS', 'a resposta', loja.resposta.nome);
const qL = quadroDosCaminhos(simular(LOJA), LOJA);
ok(qL.diferenca > 0 && loja.resposta.destaque === brl(qL.diferenca / 6) + ' por mês a menos do que por fora', 'o destaque: quanto por fora custaria a mais por mês, como as barras', loja.resposta.destaque);
ok(loja.caminhos.fecho.includes(brl(qL.diferenca / 6)), 'o destaque e o fecho da imagem 2 dizem o mesmo valor', loja.caminhos.fecho);
ok(loja.barras.linhas.length === 2 && loja.barras.linhas[0].escolhido && !loja.barras.linhas[1].escolhido, 'as barras: o caminho da empresa marcado');
ok(Math.abs(loja.barras.linhas[0].valor - qL.dentro.total / 6) < 1e-9 && Math.abs(loja.barras.linhas[1].valor - qL.fora.total / 6) < 1e-9, 'as barras: o semestre ÷ 6 de cada caminho');
ok(loja.caminhos && loja.caminhos.dentro.escolhido && loja.caminhos.fora.linhas.some(l => l.valor < 0), 'os dois caminhos: o crédito das compras abate por fora');
ok(loja.decide && loja.decide.hoje === 0 && loja.decide.faixas.length >= 1, 'a régua: a loja hoje com 0% das vendas a empresas');
ok(loja.imagens.length === 4 && loja.imagens[2] === 'Para quem a empresa vende', 'quatro imagens');

console.log('A consultoria, por fora:');
const cons = apresentacaoDoCaso({ empresa: 'Consultoria Inventada', caso: { status: 'opcao_registrada', decisao: 'por_fora' }, sim: sim(CONSULTORIA), hoje: HOJE });
const qC = quadroDosCaminhos(simular(CONSULTORIA), CONSULTORIA);
ok(cons.regime === 'fora' && cons.resposta.nome === 'A CBS e o IBS por fora do DAS', 'por fora');
ok(cons.resposta.destaque && (qC.diferenca < 0 ? cons.resposta.destaque.includes('por mês a menos do que no DAS') : cons.resposta.destaque.endsWith('por mês a mais de crédito aos clientes empresa')), 'o destaque: a economia ou o crédito dos clientes, por mês', cons.resposta.destaque);
ok(cons.barras.linhas[1].escolhido && cons.caminhos.fora.escolhido, 'o caminho por fora marcado');

console.log('Sem simulação, ou sem conclusão:');
const sem = apresentacaoDoCaso({ empresa: 'Mercado Inventado', caso: { status: 'decidido', decisao: 'por_dentro', perfil_validado: true, sinal_b2b: 0 }, sim: null, hoje: HOJE });
ok(!sem.comNumeros && !sem.barras && !sem.caminhos && !sem.decide && sem.escolha, 'sem números: a imagem que explica a escolha');
ok(sem.porque[0].includes('consumidor final'), 'com o perfil validado, o porquê diz para quem vende');
const semPerfil = apresentacaoDoCaso({ caso: { status: 'decidido', decisao: 'por_dentro', perfil_validado: false, sinal_b2b: 0 }, sim: null, hoje: HOJE });
ok(!semPerfil.porque.some(t => t.includes('consumidor final')), 'sem o perfil validado, não afirma para quem vende');
ok(sem.imagens.length === 3 && sem.imagens[1] === 'Como funciona a escolha', 'três imagens');
const semConc = apresentacaoDoCaso({ caso: { status: 'decidido', decisao: 'por_dentro' }, sim: sim(LOJA, 'sem_conclusao'), hoje: HOJE });
ok(!semConc.comNumeros && semConc.escolha, 'a simulação sem conclusão sai sem os números');
ok(apresentacaoDoCaso({ caso: null }) === null, 'sem o caso, nada');

console.log('O que muda em 2027:');
ok(loja.passos.length === 3 && loja.passos[0].quando === RT_COBRANCA.inicio && loja.passos[0].titulo === 'A CBS e o IBS começam' && loja.passos[1].quando === RT_NOTAS.dentro && loja.passos[1].titulo === 'As notas fiscais mudam', 'quem fica no DAS: a cobrança e as notas em março');
ok(cons.passos.length === 3 && cons.passos[0].quando === RT_NOTAS.fora && cons.passos[0].texto.includes('apenas um teste') && cons.passos[1].quando === RT_COBRANCA.inicio && cons.passos[1].texto.includes('apurar a CBS e o IBS todo mês'), 'quem está por fora: as notas desde janeiro, como teste, e a cobrança em março');
ok(loja.notas.at(-1).includes('O início da cobrança em 01/03/2027') && loja.notas.at(-1).includes('que o Plenário ainda vai confirmar'), 'a nota do início: a decisão do STF, que o Plenário ainda vai confirmar', loja.notas.at(-1));
ok(loja.barras.sub === 'A partir de março de 2027, com os números da empresa.', 'as barras são de quando a cobrança está em vigor', loja.barras.sub);
ok(loja.passos[2].quando === 'De 01/03 a 31/03/2027' && loja.passos[2].texto.includes('01/07/2027') && loja.passos[2].texto.includes('01/01/2028'), 'a janela de março, com efeito em julho, e a de setembro', loja.passos[2].texto);
ok(loja.passos[2].texto.startsWith('A empresa pode optar') && cons.passos[2].texto.startsWith('A empresa pode renunciar'), 'a janela diz o que cada regime pode fazer');
ok(loja.notas[0].startsWith('Valores estimados') && !sem.notas.some(n => n.startsWith('Valores')), 'a nota dos valores estimados, só com os números');

console.log('O tom formal das imagens:');
const textos = a => [a.titulo, a.empresa, a.data, a.resposta.selo, a.resposta.nome, a.resposta.destaque, a.resposta.frase, ...(a.porque || []),
  ...(a.barras ? [a.barras.titulo, a.barras.sub, ...a.barras.linhas.map(l => l.rotulo)] : []),
  ...(a.caminhos ? [a.caminhos.fecho, a.caminhos.rotuloCliente, a.caminhos.dentro.sub, a.caminhos.fora.sub, ...a.caminhos.fora.linhas.map(l => l.rotulo)] : []),
  ...(a.decide ? [a.decide.frase, ...a.decide.faixas.map(f => f.rotulo)] : []),
  ...(a.escolha ? [a.escolha.titulo, a.escolha.sub, a.escolha.quando, ...a.escolha.lados.flatMap(l => [l.rotulo, ...l.itens])] : []),
  ...a.passos.flatMap(p => [p.quando, p.titulo, p.texto]), ...a.notas].filter(Boolean).join(' | ');
for (const a of [loja, cons, sem, semConc]) {
  const t = textos(a);
  const INFORMAL = /(^|[^\p{L}])(pra|pro|pros|pras|você|vocês)(?=$|[^\p{L}])/iu;
  ok(!INFORMAL.test(t), 'sem "pra", "pro" e "você": ' + (a.empresa || 'sem nome'), (t.match(INFORMAL) || [])[2]);
}

console.log('Os avisos antes de mandar:');
const desencontro = avisosDoCaso({ caso: { status: 'opcao_registrada', decisao: 'por_dentro' }, sim: null, hoje: HOJE });
ok(desencontro.some(t => t.includes('segue registrada no portal')), 'a decisão por dentro com a opção registrada');
ok(desencontro.some(t => t.includes('pode ser cancelada até 20/12/2026')), 'no cancelamento, a opção por fora ainda pode cair');
ok(!avisosDoCaso({ caso: { status: 'opcao_registrada', decisao: 'por_fora' }, sim: sim(CONSULTORIA), hoje: '2026-12-21' }).some(t => t.includes('20/12')), 'depois do prazo, sem esse aviso');
ok(avisosDoCaso({ caso: { status: 'decidido', decisao: 'por_dentro' }, sim: sim(LOJA, 'sem_conclusao'), hoje: HOJE }).some(t => t.includes('sem conclusão') || t.includes('não tem conclusão')), 'a simulação sem conclusão');
ok(avisosDoCaso({ caso: { status: 'decidido', decisao: 'por_dentro' }, sim: null, hoje: HOJE }).some(t => t.includes('não tem simulação gravada')), 'sem simulação');
const contra = avisosDoCaso({ caso: { status: 'decidido', decisao: 'por_dentro' }, sim: sim({ ...CONSULTORIA }), hoje: '2026-12-21' });
ok(qC.diferenca < 0 ? contra.some(t => t.includes('vale pagar por fora')) : true, 'por dentro com a simulação dizendo por fora');
ok(avisosDoCaso({ caso: { status: 'decidido', decisao: 'por_dentro' }, sim: sim(LOJA), hoje: '2026-12-21' }).length === 0, 'tudo de acordo: nenhum aviso');
// por fora com a simulação dizendo "fica no DAS": avisa, mesmo com o crédito a mais dos clientes (ele já foi pesado)
const tipoCons = simular(CONSULTORIA).veredito.tipo;
const contraFora = avisosDoCaso({ caso: { status: 'opcao_registrada', decisao: 'por_fora' }, sim: sim(CONSULTORIA), hoje: '2026-12-21' });
ok(tipoCons === 'MANTENHA' ? contraFora.some(t => t.includes('diz para ficar no DAS')) : !contraFora.some(t => t.includes('diz para ficar no DAS')), 'por fora com a simulação dizendo para ficar no DAS', tipoCons + ' | ' + contraFora.join(' / '));
const PJ_CHEIO = { ...CONSULTORIA, pctPJ: 100 };
const tipoPj = simular(PJ_CHEIO).veredito.tipo;
ok(tipoPj !== 'MANTENHA' && !avisosDoCaso({ caso: { status: 'opcao_registrada', decisao: 'por_fora' }, sim: sim(PJ_CHEIO), hoje: '2026-12-21' }).length, 'por fora com a simulação de acordo: nenhum aviso', tipoPj);

ok(/(^|[^\p{L}])(você)(?=$|[^\p{L}])/iu.test('e você ainda'), 'a conferência do tom pega o "você"');

console.log('A mensagem e os arquivos:');
const m = mensagemDaApresentacao(loja, { cliente: 'Maria Inventada', quem: 'Samuel' });
ok(m.startsWith('Oi, Maria! Tudo bem? Aqui é o Samuel, da Macedo & Reis Contabilidade.'), 'a saudação', m.split('\n')[0]);
ok(m.includes('a CBS e o IBS seguem dentro do DAS') && m.includes('Nas quatro imagens: a resposta, os dois caminhos, para quem a empresa vende e o que muda em 2027.'), 'o resumo e as imagens');
ok(!/\u00a0/.test(m), 'sem o espaço que não quebra na mensagem');
ok(mensagemDaApresentacao(cons, {}).includes('passam a ser pagos por fora do DAS') && mensagemDaApresentacao(sem, {}).includes('Nas três imagens'), 'por fora, e as três imagens');
ok(nomeDoArquivo(loja, 0, 4) === TITULO + ' - Loja Inventada (1 de 4).png' && nomeDoPdf(loja) === TITULO + ' - Loja Inventada.pdf', 'o nome dos arquivos');

console.log(falhas ? '\n' + falhas + ' falha(s)' : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
