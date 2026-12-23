// Teste da apresentação de duas ou mais empresas juntas (assets/js/comparativo-apresentacao-grupo.js, 23/12/2026: a Thalia
// quis a apresentação "consolidada" de duas empresas dos mesmos sócios).
// Rodar com: node tests/comparativo-apresentacao-grupo.test.mjs
// Os estudos são inventados (nomes e números) e passam pela conta de verdade (contaDoEstudo). O teste soma as empresas por
// fora e confere: o total de cada regime, o ano a ano, os tipos de imposto, os números e o faturamento; o recomendado do
// grupo (o mesmo regime em todas, ou cada empresa no seu) e com o que a economia se compara; o que não dá, com o nome de
// quem não pode; os passos sem repetir, na ordem das datas; a mensagem; e o tom formal das imagens.

import { contaDoEstudo, comPadroes } from '../assets/js/comparativo-estudo.js';
import { apresentacaoDoEstudo, reais } from '../assets/js/comparativo-apresentacao.js';
import { apresentacaoDoGrupo, mensagemDoGrupo, nomeDasEmpresas, quantasEmpresas, chaveDoQuando, IMAGENS_DO_GRUPO, MISTO } from '../assets/js/comparativo-apresentacao-grupo.js';
import { PINTORES, PINTORES_DO_GRUPO } from '../assets/js/comparativo-apresentacao-imagem.js';

let falhas = 0, total = 0;
function verdade(nome, cond, extra) {
  total++;
  if (!cond) falhas++;
  console.log((cond ? '  ok ' : 'FALHA') + '  ' + nome + (!cond && extra != null ? '\n        ' + extra : ''));
}
const perto = (a, b, tol = 0.01) => a != null && b != null && Math.abs(a - b) <= tol;
const ALIQ = { cbs: 11.3, cbs_aplicada: 11.2, ibs: 0.1 };
const HOJE = '2026-11-29';
const serieDe = (mes, ate = '2026-09') => Array.from({ length: 12 }, (_, i) => {
  const [a, m] = ate.split('-').map(Number); const d = new Date(Date.UTC(a, m - 1 - 11 + i, 1));
  return { competencia: d.toISOString().slice(0, 7), total: mes };
});
const item = (empresa, entrada, serie = serieDe(entrada.atividades[0].receita / 12), hoje = HOJE) => ({ empresa, serie, conta: contaDoEstudo({ entrada: comPadroes(entrada), origens: {}, serie, aliq2027: ALIQ, hoje }) });
const decisao = x => x.conta.comparacao.anos.find(r => r.ano === x.conta.comparacao.decisao.ano);
const soma = (itens, f) => itens.reduce((t, x) => t + f(x), 0);
const sozinha = x => apresentacaoDoEstudo({ conta: x.conta, empresa: x.empresa, serie: x.serie, hoje: HOJE });
const ver = o => JSON.stringify(o);

const SIMPLES = { objetivo: 'todos', regimeAtual: 'simples', atividades: [{ tipo: 'comercio', receita: 1200000 }], compras: 720000, folha: 120000, proLabore: 36000 };
const MENOR = { ...SIMPLES, atividades: [{ tipo: 'comercio', receita: 600000 }], compras: 360000, folha: 60000, proLabore: 20000 };
// do Presumido, com o Simples mais barato: a entrada pra 2027 já fechou
const JANELA = { objetivo: 'todos', regimeAtual: 'presumido', atividades: [{ tipo: 'comercio', receita: 1000000 }], compras: 600000, folha: 100000, proLabore: 30000, lucroContabil: 200000 };
// do Simples, mais barata no Real: dá pra sair até 31/12
const SAIR = { objetivo: 'todos', regimeAtual: 'simples', atividades: [{ tipo: 'comercio', receita: 4400000 }], compras: 2640000, folha: 220000, proLabore: 60000, lucroContabil: 88000 };

console.log('=== 1. o mesmo regime nas duas ===');
const doisSimples = [item('Padaria Inventada', SIMPLES), item('Confeitaria Inventada', MENOR)];
const A = apresentacaoDoGrupo({ itens: doisSimples, hoje: HOJE });
{
  const t = g => soma(doisSimples, x => decisao(x)[g].total);
  verdade('o recomendado é o das duas, somado', A.resposta.regime === 'simples' && A.resposta.fica && A.resposta.nome === 'Seguir no Simples Nacional nas duas empresas' && perto(A.resposta.total, t('simples')), ver(A.resposta));
  verdade('o total de cada regime é a soma das duas', A.linhas.length === 3 && A.linhas.every(l => perto(l.total, t(l.id))), ver(A.linhas));
  verdade('do mais barato pro mais caro, com o recomendado e o de hoje marcados uma vez', A.linhas.every((l, i) => !i || l.total >= A.linhas[i - 1].total) && A.linhas.filter(l => l.recomendado).length === 1 && A.linhas.find(l => l.hoje).id === 'simples');
  verdade('a parte do faturamento é a das duas juntas', perto(A.resposta.aliquota, t('simples') / 1800000, 1e-9));
  const seg = A.linhas[1];
  verdade('a economia é contra as duas no segundo mais barato', A.economia.contra === seg.id && !A.economia.deHoje && perto(A.economia.valor, seg.total - A.resposta.total) && A.resposta.destaque === reais(A.economia.valor) + ' a menos'
    && A.resposta.frase === 'de impostos em 2027 do que com as duas empresas no ' + seg.rotulo + '.', A.resposta.frase);
  verdade('o ano a ano: cada regime somado, e o menor de cada cenário', A.anos.length === 3 && A.anos.every((a, k) => a.valores.every(v => perto(v.total, soma(doisSimples, x => x.conta.comparacao.anos[k][v.id].total)))
    && a.melhor === [...a.valores].sort((p, q) => p.total - q.total)[0].id), ver(A.anos[1]));
  verdade('pra onde vai o imposto: as partes somam o total de cada regime', A.composicao.length === 3 && A.composicao[0].id === 'simples' && A.composicao.every(c => perto(soma(c.partes, p => p.valor), c.total, 1)), ver(A.composicao[1]));
  const n = r => A.numeros.find(z => z.rotulo === r);
  verdade('os números somados: o faturamento, a folha com o pró-labore e as compras; o regime de hoje, um só', n('Faturamento').valor === 1800000 && n('Folha e pró-labore').valor === 236000 && n('Compras').valor === 1080000 && n('Regime atual').texto === 'Simples Nacional', ver(A.numeros));
  verdade('uma linha por empresa, com o que ela paga no recomendado dela, somando o total', A.grupo.n === 2 && A.grupo.empresas.map(e => e.nome).join() === 'Padaria Inventada,Confeitaria Inventada' && A.grupo.empresas[0].receita === 1200000
    && A.grupo.empresas.every((e, i) => perto(e.total, sozinha(doisSimples[i]).resposta.total) && e.recomendado === 'Simples Nacional' && e.fica) && perto(soma(A.grupo.empresas, e => e.total), A.resposta.total), ver(A.grupo));
  verdade('os passos sem repetir: o das duas uma vez, o "Rever o estudo" no fim', A.passos.length === 2 && A.passos[0].titulo === 'Seguir no Simples Nacional' && A.passos[0].texto === 'Nada a mudar: as duas empresas seguem no Simples em 2027.' && A.passos[1].titulo === 'Rever o estudo', ver(A.passos));
  verdade('o nome das duas, o período e a data', A.empresa === 'Padaria Inventada e Confeitaria Inventada' && A.periodo === sozinha(doisSimples[0]).periodo && A.data === '29 de Novembro de 2026');
  verdade('a margem de lucro é de cada empresa: não entra na do grupo', A.margem === null);
  verdade('o nome escrito à mão vale', apresentacaoDoGrupo({ itens: doisSimples, nome: '  Grupo   Inventado ', hoje: HOJE }).empresa === 'Grupo Inventado');
}

console.log('=== 2. cada empresa no seu regime ===');
const misto = [item('Loja do Presumido', JANELA), item('Padaria Inventada', SIMPLES)];
const B = apresentacaoDoGrupo({ itens: misto, hoje: HOJE });
{
  const s = misto.map(sozinha), seu = soma(s, a => a.resposta.total), t = g => soma(misto, x => decisao(x)[g].total);
  verdade('o caso do teste: uma no Presumido ou no Real, outra no Simples', s[0].resposta.regime !== 'simples' && s[1].resposta.regime === 'simples', s.map(a => a.resposta.regime).join());
  verdade('a resposta é cada empresa no seu regime, com o de cada uma dito', B.resposta.regime === MISTO && /^Cada empresa/.test(B.resposta.nome) && B.resposta.frase.includes('Loja do Presumido: ' + s[0].resposta.rotulo + '; Padaria Inventada: Simples Nacional.') && perto(B.resposta.total, seu), ver(B.resposta));
  const lm = B.linhas.find(l => l.id === MISTO);
  verdade('na lista, os três regimes e mais ela, recomendada', B.linhas.length === 4 && lm.recomendado && perto(lm.total, seu) && B.linhas.filter(l => l.recomendado).length === 1 && ['simples', 'presumido', 'real'].every(g => perto(B.linhas.find(l => l.id === g).total, t(g))));
  verdade('todas no Simples sairia mais barato, e não dá: com o nome de quem não pode', B.naoDa && B.naoDa.id === 'simples' && perto(B.naoDa.diferenca, seu - t('simples')) && /fechou em .* \(Loja do Presumido\)$/.test(B.naoDa.porque) && !/Padaria/.test(B.naoDa.porque), ver(B.naoDa));
  verdade('a economia nunca é contra o que não dá', B.economia.contra !== 'simples' && B.linhas.find(l => l.id === B.economia.contra || (B.economia.contra === 'atuais' && l.id === MISTO)).impede == null, ver(B.economia));
  verdade('o ano a ano tem mais uma barra, a mesma escolha nos três cenários', B.anos.every((a, k) => { const v = a.valores.find(z => z.id === MISTO); return v && v.rotulo === 'Cada uma no seu' && perto(v.total, soma(misto, (x) => x.conta.comparacao.anos[k][sozinha(x).resposta.regime].total)); }));
  verdade('pra onde vai o imposto: um cartão por empresa, com o regime dela', B.composicao.length === 2 && B.composicao.map(c => c.rotulo).join('|') === 'Loja do Presumido · ' + s[0].resposta.rotulo + '|Padaria Inventada · Simples Nacional' && B.composicao.every((c, i) => perto(c.total, s[i].resposta.total) && perto(soma(c.partes, p => p.valor), c.total, 1)));
  const legenda = B.legenda.map(g => g.grupo);
  verdade('a legenda só do que aparece', B.composicao.every(c => c.partes.every(p => legenda.includes(p.grupo))) && legenda.every(g => B.composicao.some(c => c.partes.some(p => p.grupo === g))), legenda.join());
  verdade('sem um regime só de hoje, o quadro diz quantas empresas são', B.regimeAtual === null && B.numeros.some(z => z.rotulo === 'Empresas' && z.texto === '2') && !B.numeros.some(z => z.rotulo === 'Regime atual'));
  const nomes = B.passos.map(p => p.titulo), chaves = B.passos.slice(0, -1).map(p => chaveDoQuando(p.quando));
  verdade('os passos de cada uma com o nome dela, na ordem das datas, e o "Rever o estudo" no fim', nomes.slice(0, -1).every(x => /^(Loja do Presumido|Padaria Inventada): /.test(x)) && nomes[nomes.length - 1] === 'Rever o estudo' && ver(chaves) === ver([...chaves].sort()), ver(B.passos.map(p => [p.quando, p.titulo])));
}

console.log('=== 3. com o que a economia se compara ===');
{
  const sair = apresentacaoDoGrupo({ itens: [item('Atacado Inventado', SAIR), item('Outro Atacado', SAIR)], hoje: HOJE });
  verdade('as duas podem ficar onde estão e mudam: contra o regime atual', sair.economia.deHoje && sair.economia.contra === 'simples' && /, somando as duas empresas,|do que no Simples Nacional, o regime atual\.$/.test(sair.resposta.frase) && !sair.resposta.fica && sair.resposta.nome === sair.resposta.rotulo + ' nas duas empresas', ver(sair.resposta));
  const uma = apresentacaoDoGrupo({ itens: [item('Atacado Inventado', SAIR), item('Padaria Inventada', SIMPLES)], hoje: HOJE });
  verdade('só uma muda: cada empresa no seu regime, contra o Simples das duas', uma.resposta.nome === 'Cada empresa no seu regime' && uma.economia.deHoje && uma.economia.contra === 'simples', ver(uma.economia));
  const dif = [item('Atacado Inventado', SAIR), item('Loja do Presumido', JANELA)];
  const atuais = apresentacaoDoGrupo({ itens: dif, hoje: HOJE }), sz = dif.map(sozinha);
  if (!sz.every(a => a.resposta.fica)) verdade('regimes de hoje diferentes: contra os regimes atuais, somados', atuais.economia.contra === 'atuais' && perto(atuais.economia.valor, decisao(dif[0]).simples.total + decisao(dif[1]).presumido.total - atuais.resposta.total) && (/do que nos regimes atuais\./.test(atuais.resposta.frase) || /empatado com os regimes atuais\./.test(atuais.resposta.frase)), ver([atuais.economia, atuais.resposta.frase]));
}

console.log('=== 4. a soma dos mesmos sócios passa do limite do Simples ===');
{
  const G = { ...SIMPLES, atividades: [{ tipo: 'comercio', receita: 2700000 }], compras: 1600000, folha: 150000, proLabore: 40000, lucroContabil: 200000 };
  const grupoDe = nome => [{ nome, cliente_id: 'x', receita: 2700000, meses: 12 }];
  const itens = [item('Quitanda Inventada', { ...G, grupo: grupoDe('Floricultura Inventada') }), item('Floricultura Inventada', { ...G, grupo: grupoDe('Quitanda Inventada') })];
  const a = apresentacaoDoGrupo({ itens, hoje: HOJE });
  const l = a.linhas.find(z => z.id === 'simples');
  verdade('o Simples fica sem total, no fim da lista, com o motivo das duas uma vez, sem o nome de nenhuma', l.total === null && a.linhas[a.linhas.length - 1] === l && /^as empresas, somadas, passam do limite/.test(l.impede || '') || (l.total === null && l.impede && !/\(/.test(l.impede.replace(/\(R\$[^)]*\)/, ''))), ver(l));
  verdade('o recomendado é um que dá, e a economia não é contra o Simples', a.resposta.regime !== 'simples' && a.economia.contra !== 'simples' && !a.economia.deHoje, ver(a.economia));
  verdade('o limite fala das empresas dos mesmos sócios, uma vez', !a.limite || (/^Somando as empresas dos mesmos sócios/.test(a.limite.frase) && a.limite.grupo), ver(a.limite && a.limite.frase));
  verdade('a saída obrigatória uma vez só, valendo pras duas', a.passos.filter(p => /comunicar a saída/i.test(p.titulo)).length <= 1 && a.passos.every(p => !/Inventada/.test(p.titulo)), ver(a.passos.map(p => p.titulo)));
}

console.log('=== 5. o que não dá pra juntar ===');
verdade('uma empresa só, ou nenhuma, não é grupo', apresentacaoDoGrupo({ itens: [doisSimples[0]], hoje: HOJE }) === null && apresentacaoDoGrupo({ itens: [], hoje: HOJE }) === null && apresentacaoDoGrupo() === null);
verdade('a empresa sem o resultado do estudo não vira soma pela metade', apresentacaoDoGrupo({ itens: [doisSimples[0], { empresa: 'Sem Números', conta: { comparacao: null }, serie: null }], hoje: HOJE }) === null);
{
  const x = doisSimples[1], outro = { ...x, conta: { ...x.conta, comparacao: { ...x.conta.comparacao, decisao: { ...x.conta.comparacao.decisao, ano: 2028 } } } };
  verdade('estudos de anos diferentes não se somam', sozinha(outro).ano === 2028 && apresentacaoDoGrupo({ itens: [doisSimples[0], outro], hoje: HOJE }) === null, String(sozinha(outro).ano));
}

console.log('=== 6. os nomes, as datas e as imagens ===');
verdade('os nomes que cabem, juntos; os que não cabem, a primeira e quantas são as outras', nomeDasEmpresas(['A Inventada', 'B Inventada', 'C Inventada']) === 'A Inventada, B Inventada e C Inventada'
  && nomeDasEmpresas(['Padaria Inventada', 'X'.repeat(90)]) === 'Padaria Inventada e mais uma empresa' && nomeDasEmpresas(['Padaria Inventada', 'X'.repeat(60), 'Y'.repeat(60), 'Z']) === 'Padaria Inventada e mais 3 empresas'
  && nomeDasEmpresas(['W'.repeat(120), 'B']).length <= 90, nomeDasEmpresas(['W'.repeat(120), 'B']));
verdade('quantas empresas, por extenso até seis', quantasEmpresas(2) === 'duas empresas' && quantasEmpresas(6) === 'seis empresas' && quantasEmpresas(7) === '7 empresas');
verdade('a ordem das datas: o dia, o mês por extenso, a janela, e o sem data na frente', ver(['De 01 a 30/09/2027', 'Abril de 2027', null, 'Até 31/12/2026', 'Fevereiro de 2027'].sort((a, b) => chaveDoQuando(a).localeCompare(chaveDoQuando(b)))) === ver([null, 'Até 31/12/2026', 'Fevereiro de 2027', 'Abril de 2027', 'De 01 a 30/09/2027']));
verdade('uma imagem a mais, a "cada empresa", logo depois da resposta', IMAGENS_DO_GRUPO.length === 6 && IMAGENS_DO_GRUPO[1] === 'cada empresa' && PINTORES_DO_GRUPO.length === 6 && PINTORES.every(p => PINTORES_DO_GRUPO.includes(p)) && PINTORES_DO_GRUPO[0] === PINTORES[0]);

console.log('=== 7. a mensagem ===');
{
  const m = mensagemDoGrupo(A, { cliente: 'Maria Souza', quem: 'Thalia' });
  verdade('fala com quem recebe, diz as empresas, o regime e a economia', m.startsWith('Oi, Maria! Tudo bem? Aqui é a Thalia, da Macedo & Reis Contabilidade.') && m.includes('Segue o estudo tributário das duas empresas (Padaria Inventada e Confeitaria Inventada), feito com os números de ')
    && m.includes('Em 2027, o que custa menos é seguir no Simples Nacional nas duas empresas. São cerca de ' + reais(A.economia.valor) + ' a menos de impostos no ano do que com as duas empresas no '), m);
  verdade('a lista das seis imagens e o aviso do estudo preliminar', m.includes('Nas 6 imagens: a resposta, cada empresa, o ano a ano,') && (A.preliminar === /É um estudo preliminar/.test(m)));
  const mb = mensagemDoGrupo(B, {});
  verdade('cada empresa no seu regime: quem fica em qual, e o que não dá', /o que custa menos é cada empresa no seu regime: Loja do Presumido no Lucro \p{L}+ e Padaria Inventada no Simples Nacional\./u.test(mb) && /Com as duas empresas no Simples Nacional, sairia R\$ [\d.]+ mais barato, mas a entrada no Simples/.test(mb), mb);
  verdade('sem grupo, vazia', mensagemDoGrupo(sozinha(doisSimples[0])) === '' && mensagemDoGrupo(null) === '');
}

console.log('=== 8. o tom das imagens: formal, sem "pra" nem "pro" ===');
{
  const textos = a => [a.titulo, a.empresa, a.resposta.selo, a.resposta.nome, a.resposta.destaque, a.resposta.frase, a.fraseDosAnos, a.notaDoLucro, a.limite && a.limite.frase, ...a.linhas.flatMap(l => [l.rotulo, l.impede]), a.naoDa && a.naoDa.porque,
    ...a.legenda.flatMap(l => [l.nome, l.desc]), ...a.numeros.map(z => z.rotulo), ...a.passos.flatMap(p => [p.quando, p.titulo, p.texto]), ...a.notas, a.grupo.todas, a.grupo.nas, ...a.grupo.empresas.flatMap(e => [e.nome, e.frase, e.recomendado, e.regimeAtual])].filter(Boolean);
  const informal = /(^|[^\p{L}])(pra|pro|pros|pras|de hoje)(?![\p{L}])/iu;
  const achados = [A, B].flatMap(a => textos(a).filter(t => informal.test(t)));
  verdade('nenhum texto do grupo com "pra", "pro" ou "de hoje"', achados.length === 0, ver(achados));
}

console.log('\n' + (total - falhas) + ' de ' + total + ' conferências ok' + (falhas ? ' — ' + falhas + ' FALHA(S)' : ''));
process.exit(falhas ? 1 : 0);
