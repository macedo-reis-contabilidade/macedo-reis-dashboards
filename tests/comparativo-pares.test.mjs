// O Simples contra um só dos outros dois no Comparativo tributário (28/12/2026, a Thalia, pelo Samuel: "que no comparativo
// tributário seja possível por exemplo simular do SN para o Lucro Presumido, ao invés de já aparecer direto todos os outros
// regimes"): simples_presumido e simples_real. A conta de cada regime é a mesma dos três, e o que é do regime que ficou de
// fora não aparece em lugar nenhum: a frase, os avisos, os prazos, as fases e as missões, a precisão, a linha do INSS, as
// origens dos campos e a apresentação pro cliente.
// Empresas e números inventados. Rodar: node tests/comparativo-pares.test.mjs
import { comparar, OBJETIVOS, regimesDoObjetivo, noComparativo, soDosRegimes, fraseDaDecisao, irpjCsllReal, REGIMES, ROTULO_REGIME } from '../assets/js/comparativo-motor.js';
import { premissasParaTestar, prazosDaEscolha, simplesNoEstudo, textoDaOrigem, presuncaoPeloCnae } from '../assets/js/comparativo-dados.js';
import { contaDoEstudo, comPadroes, CAMPOS, rotuloDoCampo, resumoParaGravar, aplicarESe, entradaDoMotor, alertaDasVedacoes } from '../assets/js/comparativo-estudo.js';
import { fasesDoObjetivo, FASES } from '../assets/js/comparativo-roteiro.js';
import { textoDoInss } from '../assets/js/comparativo-folha.js';
import { apresentacaoDoEstudo, mensagemDaApresentacao } from '../assets/js/comparativo-apresentacao.js';
import { apresentacaoDoGrupo } from '../assets/js/comparativo-apresentacao-grupo.js';

let falhas = 0, total = 0;
function ok(nome, cond, extra) {
  total++;
  if (!cond) falhas++;
  console.log((cond ? '  ✓ ' : '  ✗ ') + nome + (!cond && extra !== undefined ? ' → ' + (typeof extra === 'string' ? extra : JSON.stringify(extra)).slice(0, 700) : ''));
}
const perto = (a, b, tol = 0.02) => a != null && b != null && Math.abs(a - b) <= tol;
const HOJE = '2026-12-28';
const PARES = ['simples_presumido', 'simples_real'];
const FORA = { simples_presumido: 'real', simples_real: 'presumido' };
// o que fala do regime de fora: o Real (e o que é só dele: a DRE, o LALUR, o lucro da contabilidade) ou o Presumido (e a presunção)
const PROIBIDO = { simples_presumido: /\bReal\b|LALUR|Lalur|\bDRE\b|lucro da contabilidade|lucro real/, simples_real: /Presumido|[Pp]resunç/ };

console.log('=== os dois comparativos novos ===');
ok('os quatro, na ordem da pergunta: os do Simples contra um só, o do regime geral e os três', Object.keys(OBJETIVOS).join() === 'simples_presumido,simples_real,presumido_real,todos'
  && OBJETIVOS.simples_presumido.rotulo === 'Simples × Presumido' && OBJETIVOS.simples_real.rotulo === 'Simples × Real');
ok('cada opção fala só dos regimes dela', !/\bReal\b(?!\.$)/.test(OBJETIVOS.simples_presumido.texto.replace('sem o Lucro Real', '')) && !/Presumido/.test(OBJETIVOS.simples_real.texto.replace('sem o Presumido', '')));
ok('os regimes de cada um; sem escolha, os três', regimesDoObjetivo('simples_presumido').join() === 'simples,presumido' && regimesDoObjetivo('simples_real').join() === 'simples,real'
  && noComparativo('simples_presumido', 'presumido') && !noComparativo('simples_presumido', 'real') && !noComparativo('simples_real', 'presumido') && REGIMES.every(g => noComparativo(null, g) && noComparativo('constructor', g)));
ok('o Simples é assunto nos dois, também na empresa do Presumido ou do Real', PARES.every(o => simplesNoEstudo(o, 'presumido') && simplesNoEstudo(o, 'real') && simplesNoEstudo(o, 'simples')) && !simplesNoEstudo('presumido_real', 'presumido'));

console.log('=== o texto que fala do Presumido e do Real juntos ===');
{
  const sp = ['simples', 'presumido'], sr = ['simples', 'real'];
  ok('fica só com o que está na conta', soDosRegimes('o INSS do Presumido e do Real sai zero', sp) === 'o INSS do Presumido sai zero' && soDosRegimes('o INSS do Presumido e do Real sai zero', sr) === 'o INSS do Real sai zero'
    && soDosRegimes('No Presumido e no Real, a CBS', sr) === 'No Real, a CBS' && soDosRegimes('IPI a recolher em 2026 (Presumido e Real)', sp) === 'IPI a recolher em 2026 (Presumido)' && soDosRegimes('Presumido ou Real em 2027', sr) === 'Real em 2027');
  ok('com os dois, com nenhum ou sem dizer, o texto fica como está', [REGIMES, ['simples'], null, undefined].every(r => soDosRegimes('no Presumido e no Real', r) === 'no Presumido e no Real') && soDosRegimes(null, sp) === '');
  ok('o nome dos campos: o IPI só com o regime do comparativo; os outros iguais', rotuloDoCampo('ativ.aliqIpi', sp) === 'IPI a recolher em 2026 (Presumido)' && rotuloDoCampo('ativ.aliqIpi', sr) === 'IPI a recolher em 2026 (Real)'
    && rotuloDoCampo('ativ.aliqIpi', REGIMES) === CAMPOS['ativ.aliqIpi'].rotulo && rotuloDoCampo('folha', sp) === CAMPOS.folha.rotulo && rotuloDoCampo('compras') === CAMPOS.compras.rotulo);
}
{
  const cnae = 'o sistema não tem as notas desta empresa: confira se a receita é venda de mercadoria (no Presumido, presume 8% no IRPJ e 12% na CSLL) ou serviço (32% nos dois)';
  ok('a origem de um campo: sem o Presumido, sai a presunção; sem o Simples, o anexo e o DAS; com os três, nada muda', textoDaOrigem(cnae, 'simples_real') === 'o sistema não tem as notas desta empresa: confira se a receita é venda de mercadoria ou serviço'
    && textoDaOrigem(cnae, 'simples_presumido') === cnae && textoDaOrigem(cnae, 'todos') === cnae && textoDaOrigem(cnae, null) === cnae
    && textoDaOrigem('pelo CNAE do cadastro — confira o anexo', 'presumido_real') === 'pelo CNAE do cadastro — confira' && textoDaOrigem('pelo CNAE do cadastro — confira o anexo', 'simples_real') === 'pelo CNAE do cadastro — confira o anexo'
    && textoDaOrigem('zero. No Simples, paga no DAS.', 'presumido_real') === 'zero.' && textoDaOrigem('No Presumido e no Real: seguem com zero. No Simples, paga no DAS.', 'simples_presumido') === 'No Presumido: seguem com zero. No Simples, paga no DAS.' && textoDaOrigem(undefined, 'todos') === '');
}

// ---------- a conta: a mesma dos três, sem o de fora ----------
const EMPRESAS = {
  'comércio do Simples': { regimeAtual: 'simples', atividades: [{ tipo: 'comercio', receita: 1200000, pctST: 20, pctMonofasico: 5 }], compras: 600000, folha: 150000, proLabore: 24000 },
  'serviço do fator r': { regimeAtual: 'simples', atividades: [{ tipo: 'servico_r', receita: 900000 }], folha: 90000, proLabore: 60000 },
  'indústria do Presumido': { regimeAtual: 'presumido', atividades: [{ tipo: 'industria', receita: 3000000, aliqIpi: 5 }], compras: 1500000, folha: 300000, proLabore: 24000 },
  'restaurante do RS': { regimeAtual: 'simples', atividades: [{ tipo: 'comercio', receita: 1500000, aliqIcms: 12, redIcms: 40, redIcmsSimples: 40, pctAliqZero: 10 }], compras: 500000, folha: 200000, proLabore: 24000, rda: 'melhor' },
  'do Real, com a DRE': { regimeAtual: 'real', atividades: [{ tipo: 'comercio', receita: 4000000 }], compras: 3000000, folha: 200000, proLabore: 24000, lucroContabil: 60000, ajustesLalur: 5000, lucroDe: '2025-12', lucroAte: '2026-09' },
  'sem o regime no cadastro': { atividades: [{ tipo: 'servico', receita: 600000 }], folha: 60000 },
  'acima de R$ 5 milhões, com liminar': { regimeAtual: 'presumido', semLc224: true, atividades: [{ tipo: 'comercio', receita: 6000000 }], compras: 4000000, folha: 300000 }
};
const SERIE = Array.from({ length: 12 }, (_, i) => { const d = new Date(Date.UTC(2025, 11 + i, 1)); return { competencia: d.toISOString().slice(0, 7), total: 100000 }; });
const CTB = { faz: true, feitaAte: '2026-09', responsavel: 'Adaini', meses: [] };
const ORIGENS = { lucroContabil: { fonte: 'digitado', texto: 'digitado' } };
const conta = (e, objetivo, mais = {}) => contaDoEstudo({ entrada: comPadroes({ ...e, objetivo }), origens: e.lucroContabil != null ? ORIGENS : {}, hoje: HOJE, serie: SERIE, contabil: CTB,
  notas: ['A folha e o pró-labore não estão no sistema: sem eles, o INSS do Presumido e do Real sai zero.'], ...mais });
console.log('=== a conta ===');
for (const [nome, e] of Object.entries(EMPRESAS)) {
  const tres = conta(e, 'todos');
  for (const o of PARES) {
    const c = conta(e, o), regs = regimesDoObjetivo(o), fora = FORA[o];
    ok(OBJETIVOS[o].rotulo + ', ' + nome + ': cada regime dá o mesmo dos três em todos os anos, e o de fora não tem conta', !!c.comparacao && c.objetivo === o && c.regimes.join() === regs.join()
      && c.comparacao.anos.every((a, k) => regs.every(g => a[g].disponivel === tres.comparacao.anos[k][g].disponivel && (!a[g].disponivel || perto(a[g].total, tres.comparacao.anos[k][g].total)))
        && a[fora].disponivel === false && a[fora].fora === true && a[fora].total === null && !a.ordem.includes(fora)), c.erro || c.comparacao.anos.map(a => REGIMES.map(g => a[g].total)));
    const d = c.comparacao.decisao, ano = c.comparacao.anos.find(a => a.ano === d.ano), dispo = regs.filter(g => ano[g].disponivel).sort((a, b) => ano[a].total - ano[b].total);
    ok(OBJETIVOS[o].rotulo + ', ' + nome + ': o mais barato é o dos dois', d.melhor === dispo[0] && (dispo.length < 2 || (d.segundo === dispo[1] && perto(d.diferenca, ano[dispo[1]].total - ano[dispo[0]].total))), d);
  }
}

// ---------- nada do regime de fora ----------
console.log('=== nada do regime que ficou de fora ===');
// todo texto da conta (as fases com as missões e o "O que usar", a precisão, os prazos, os avisos, o que muda), fora os nomes
// internos dos campos
function textosDe(v, onde = '', out = []) {
  if (typeof v === 'string') out.push([onde, v]);
  else if (Array.isArray(v)) v.forEach((x, i) => textosDe(x, onde + '[' + i + ']', out));
  else if (v && typeof v === 'object') Object.entries(v).forEach(([k, x]) => { if (!['id', 'campo', 'conferir', 'objetivo', 'peso', 'estado', 'fonte'].includes(k)) textosDe(x, onde + '.' + k, out); });
  return out;
}
const ESPECIAL = { divisao: null, especial: presuncaoPeloCnae('4930-2/02'), lida: true };
for (const [nome, e] of Object.entries(EMPRESAS)) for (const o of PARES) for (const [caso, mais] of [['', {}], [', com o transporte e o Simples vedado', { atividade: ESPECIAL, vedacoes: { vedado: true, impedimentos: [{ texto: 'CNAE impeditivo inventado', base: 'Res. CGSN 140, Anexo VI' }], conferir: [], semDado: [], secundarios: 1, comSocios: true } }]]) {
  const c = conta(e, o, mais);
  const tudo = textosDe({ frase: fraseDaDecisao(c.comparacao), muda: c.muda, avisos: c.avisos, limite: c.limite, vedado: c.vedado, prazos: c.prazos, roteiro: c.roteiro, precisao: c.precisao,
    inss: textoDoInss(c.comparacao.entrada, { comSimples: true, regimes: c.regimes }), ap: { m: mensagemDaApresentacao(apresentacaoDoEstudo({ conta: c, empresa: 'EMPRESA INVENTADA', hoje: HOJE, serie: SERIE }), { cliente: 'Maria', quem: 'Thalia' }) } });
  // o regime de hoje que ficou de fora pode ser citado como o de hoje (só na mensagem e na apresentação)
  const achados = tudo.filter(([onde, t]) => PROIBIDO[o].test(t) && !(e.regimeAtual === FORA[o] && /^\.ap/.test(onde)));
  ok(OBJETIVOS[o].rotulo + ', ' + nome + caso + ': ' + tudo.length + ' textos, nenhum do ' + ROTULO_REGIME[FORA[o]], tudo.length > 40 && !achados.length, achados.slice(0, 4).map(a => a.join(': ')).join(' || '));
}

console.log('=== o Simples contra o Real: o lucro decide ===');
{
  const e = EMPRESAS['comércio do Simples'], c = conta(e, 'simples_real'), d = c.comparacao.decisao, ano = c.comparacao.anos.find(a => a.ano === d.ano), emp = d.real.empate;
  ok('o empate é com o Simples (o do Presumido não existe)', emp.simples && !emp.presumido);
  ok('nem com lucro zero o Real fica abaixo do Simples: o texto diz isso', emp.simples.nunca && ano.real.outros > ano.simples.total && c.muda[0].txt === 'Nem com lucro zero o Real fica abaixo do Simples em 2027.', c.muda.map(m => m.txt));
  const barato = { regimeAtual: 'simples', atividades: [{ tipo: 'comercio', receita: 3500000 }], compras: 3000000, aliqCreditoIcms: 17, folha: 100000, proLabore: 24000 }, cb = conta(barato, 'simples_real'), eb = cb.comparacao.decisao.real.empate.simples, ab = cb.comparacao.anos.find(a => a.ano === cb.comparacao.decisao.ano);
  // com o lucro do empate, o Real custa o mesmo que o Simples: os outros tributos dele mais o IRPJ e a CSLL refeitos
  const ir = irpjCsllReal(eb.lucro);
  ok('com a margem apertada, há o empate, e com o lucro dele os dois custam o mesmo', !eb.nunca && perto(ab.real.outros + ir.irpj + ir.csll, ab.simples.total, 0.05), [eb, ab.real.outros, ir, ab.simples.total]);
  ok('"O que muda" abre com o empate do Real com o Simples e o lucro que a conta usou', /^O Real empata com o Simples em 2027 com lucro de R\$\s?[\d.,]+ antes do IR \([\d,]+% da receita\) — abaixo disso, o Real é mais barato; a conta usou lucro de R\$/.test(cb.muda[0].txt) || /^O Real empata com o Simples em 2027 [^;]*; a conta deu prejuízo de R\$/.test(cb.muda[0].txt), cb.muda.map(m => m.txt));
  const vira = cb.muda.find(m => /^Pra o (Simples|Real) ficar mais barato que o (Real|Simples) em 2027/.test(m.txt));
  ok('e diz quanto o lucro teria de andar pra virar entre os dois', !!vira, cb.muda.map(m => m.txt.slice(0, 90)));
  const missao = (x, id) => x.roteiro.fases.flatMap(f => f.missoes).find(m => m.id === id);
  const comDre = conta({ ...barato, lucroContabil: 20000, lucroDe: '2025-12', lucroAte: '2026-09' }, 'simples_real', { origens: ORIGENS });
  ok('com a DRE no estudo, a missão do lucro diz o empate com o Simples e pesa como a que decide', missao(comDre, 'lucro').peso === 'decide' && /O Real empata com o Simples Nacional com lucro de R\$/.test(missao(comDre, 'lucro').texto), missao(comDre, 'lucro'));
  ok('e a confirmação de quem cuida da contabilidade decide: o lucro errado troca o resultado entre o Simples e o Real', missao(comDre, 'contabil').peso === 'decide' && missao(comDre, 'contabil').efeito === 'o lucro errado troca o resultado entre o Simples e o Real', missao(comDre, 'contabil'));
  const tres = conta({ ...barato, lucroContabil: 20000, lucroDe: '2025-12', lucroAte: '2026-09' }, 'todos', { origens: ORIGENS });
  ok('com os três, as duas seguem como eram', missao(tres, 'lucro').peso === 'importa' && missao(tres, 'contabil').peso === 'importa' && missao(tres, 'contabil').efeito === 'o lucro errado troca o resultado entre o Presumido e o Real');
  const sp = conta({ ...barato, lucroContabil: 20000, lucroDe: '2025-12', lucroAte: '2026-09' }, 'simples_presumido', { origens: ORIGENS });
  ok('no Simples contra o Presumido não há missão do lucro nem da confirmação, nem a DRE no "O que usar"', !missao(sp, 'lucro') && !missao(sp, 'contabil') && !sp.roteiro.fases.flatMap(f => f.fontes || []).some(x => ['dre', 'ctbconf', 'outras', 'despesas'].includes(x.id) && /DRE|balancete/.test(x.onde || '')),
    sp.roteiro.fases.flatMap(f => (f.fontes || []).map(x => x.id)));
  ok('nem o resultado muda com o lucro digitado', perto(sp.comparacao.decisao.diferenca, conta(barato, 'simples_presumido').comparacao.decisao.diferenca));
}

console.log('=== as fases, os prazos e as premissas ===');
{
  ok('as fases são as do caminho com o Simples; a dos números diz só o que entra', PARES.every(o => fasesDoObjetivo(o, 'simples').map(f => f.id).join() === FASES.map(f => f.id).join())
    && fasesDoObjetivo('simples_presumido', 'simples')[1].objetivo === 'A conta com os números de verdade: a folha, as compras e o PGDAS.' && /o lucro da contabilidade\.$/.test(fasesDoObjetivo('simples_real', 'simples')[1].objetivo)
    && fasesDoObjetivo('todos', 'simples')[1].objetivo === FASES[1].objetivo && fasesDoObjetivo('simples_presumido', 'presumido')[0].titulo === 'Ela pode entrar no Simples?');
  const pr = (o, r = 'simples') => prazosDaEscolha('2026-11-11', r, 2027, null, { objetivo: o });
  ok('os prazos do Simples × Presumido: sair do Simples e o Presumido, no primeiro pagamento do IRPJ', pr('simples_presumido').map(p => p.titulo).join(' | ') === 'Sair do Simples em 2027 | IBS/CBS por fora, sem sair do Simples | Lucro Presumido em 2027'
    && pr('simples_presumido').at(-1).texto === 'A escolha se faz no primeiro pagamento do IRPJ de 2027: a quota do 1º trimestre, que vence no fim de abril (Lei 9.430, art. 26, §1º).', pr('simples_presumido'));
  ok('os do Simples × Real: o trimestral em abril e o anual em fevereiro', pr('simples_real').map(p => p.titulo).join(' | ') === 'Sair do Simples em 2027 | IBS/CBS por fora, sem sair do Simples | Lucro Real em 2027'
    && pr('simples_real').at(-1).texto === 'A escolha se faz no primeiro pagamento do IRPJ de 2027: no trimestral, a quota do 1º trimestre, que vence no fim de abril; no anual, a estimativa de janeiro, que vence no fim de fevereiro (Lei 9.430, art. 3º).', pr('simples_real'));
  ok('a empresa do Presumido: a entrada no Simples vem nos dois', PARES.every(o => /^Entrar no Simples/.test(pr(o, 'presumido')[0].titulo)));
  ok('com os três, os prazos seguem como eram', pr('todos').at(-1).titulo === 'Presumido ou Real em 2027' && /^A escolha se faz no primeiro pagamento do IRPJ de 2027: no Presumido e no Real trimestral, /.test(pr('todos').at(-1).texto));
  const P = o => premissasParaTestar(comPadroes({ ...EMPRESAS['restaurante do RS'], atividades: [{ ...EMPRESAS['restaurante do RS'].atividades[0], pctAliqZero: 0 }], regimeAtual: 'presumido' }), {}, regimesDoObjetivo(o)).map(t => t.campo + ':' + t.rotulo);
  ok('a alíquota zero de PIS/Cofins só vale teste com o Real (sem ele, só mexe em 2026)', P('simples_real').some(t => /pctAliqZero/.test(t)) && !P('simples_presumido').some(t => /pctAliqZero/.test(t)));
  ok('o RDA do restaurante, com o nome do regime do comparativo', P('simples_presumido').includes('rda:o ICMS do restaurante no Presumido') && P('simples_real').includes('rda:o ICMS do restaurante no Real') && P('todos').includes('rda:o ICMS do restaurante no Presumido e no Real'), P('simples_real'));
}

console.log('=== o limite e os impedimentos do Simples ===');
{
  const cresce = Array.from({ length: 11 }, (_, i) => ({ competencia: '2026-' + String(i + 1).padStart(2, '0'), total: 460000 }));
  const e = { regimeAtual: 'simples', atividades: [{ tipo: 'comercio', receita: 4700000 }], compras: 3000000, folha: 200000 };
  const l = o => conta(e, o, { serie: [{ competencia: '2025-12', total: 100000 }, ...cresce] }).limite || '';
  ok('o ano que passa do limite: no Simples contra um só, diz o que sobra e quanto dá', /passou do limite de R\$ 4,8 milhões em [a-zç]+: .* Se isso se confirmar, em 2027 ela não fica no Simples: sobra o Lucro Presumido, R\$\s?[\d.,]+\.$/.test(l('simples_presumido'))
    && /ela não fica no Simples: sobra o Lucro Real, R\$/.test(l('simples_real')) && /a escolha é entre o Presumido e o Real — o mais barato deles é o /.test(l('todos')), [l('simples_presumido'), l('todos')]);
  const ved = { vedado: true, impedimentos: [{ texto: 'CNAE impeditivo inventado', base: 'Res. CGSN 140, Anexo VI' }], conferir: [], semDado: [] };
  const v = o => { const c = conta(EMPRESAS['comércio do Simples'], o); return alertaDasVedacoes(c.comparacao, ved, c.regimes) || ''; };
  ok('o Simples vedado: sem ele, fica o outro', / Sem o Simples, fica o Lucro Presumido: R\$\s?[\d.,]+ em 2027\.$/.test(v('simples_presumido')) && / Sem o Simples, fica o Lucro Real: R\$/.test(v('simples_real')) && / Sem o Simples, o mais barato em 2027 é o /.test(v('todos')), v('simples_presumido'));
}

console.log('=== o que fica gravado e o "e se" ===');
{
  const c = conta(EMPRESAS['comércio do Simples'], 'simples_presumido'), r = resumoParaGravar(c.comparacao);
  ok('o resumo gravado: só os dois regimes, o de fora nulo', r.regimes.join() === 'simples,presumido' && r.totais['2027'].real === null && r.totais['2027'].simples > 0 && r.totais['2027'].presumido > 0);
  ok('o estudo gravado volta com o comparativo escolhido', PARES.every(o => comPadroes({ objetivo: o, atividades: [] }).objetivo === o) && entradaDoMotor(comPadroes(EMPRESAS['comércio do Simples']), null, 'simples_real').regimes.join() === 'simples,real');
  const es = aplicarESe(comPadroes({ ...EMPRESAS['comércio do Simples'], objetivo: 'simples_presumido' }), {}, { margem_lucro_real: 6 });
  ok('o "e se" da margem do Real não quebra no comparativo sem ele', es.mudancas.length === 1 && /6% da receita/.test(es.mudancas[0].rotulo), es);
}

console.log('=== a apresentação pro cliente ===');
{
  const ap = (e, o, mais) => apresentacaoDoEstudo({ conta: conta(e, o, mais), empresa: 'EMPRESA INVENTADA', hoje: '2026-11-11', serie: SERIE });
  const barato = { regimeAtual: 'simples', atividades: [{ tipo: 'comercio', receita: 3500000 }], compras: 3000000, aliqCreditoIcms: 17, folha: 100000, proLabore: 24000 };
  const sr = ap(barato, 'simples_real'), sp = ap(barato, 'simples_presumido'), t3 = ap(barato, 'todos');
  ok('só os regimes do comparativo nas imagens', sr.linhas.map(l => l.id).sort().join() === 'real,simples' && sp.linhas.map(l => l.id).sort().join() === 'presumido,simples' && t3.linhas.length === 3);
  ok('no Simples × Real, a régua da margem: abaixo do empate o Real, acima o Simples', sr.margem && sr.margem.abaixo === 'real' && sr.margem.acima === 'simples' && sr.margem.titulo === 'O lucro decide entre o Simples e o Real' && /acima disso, o Simples Nacional\.$/.test(sr.margem.frase), sr.margem);
  ok('no Simples × Presumido não há régua (o lucro não entra na conta)', !sp.margem);
  const par = apresentacaoDoGrupo({ itens: ['UMA', 'OUTRA'].map(n => ({ conta: conta(EMPRESAS['comércio do Simples'], 'simples_presumido'), empresa: n, serie: SERIE })), hoje: '2026-11-11' });
  ok('duas empresas juntas: os dois regimes, somados', par && par.linhas.map(l => l.id).sort().join() === 'presumido,simples' && perto(par.linhas.find(l => l.id === 'simples').total, 2 * conta(EMPRESAS['comércio do Simples'], 'simples_presumido').comparacao.anos.find(a => a.ano === 2027).simples.total), par && par.linhas);
}

console.log('=== o Presumido × Real e os três seguem como eram ===');
{
  const e = EMPRESAS['indústria do Presumido'];
  ok('o Presumido × Real da empresa do Presumido segue sem o Simples', !/Simples|DAS\b/.test(textosDe({ f: fraseDaDecisao(conta(e, 'presumido_real').comparacao), m: conta(e, 'presumido_real').muda, p: conta(e, 'presumido_real').prazos }).map(x => x[1]).join(' ').replace(/fornecedor do Simples/g, '')));
  ok('sem a escolha, o sugerido pelo regime', contaDoEstudo({ entrada: comPadroes(e), origens: {}, hoje: HOJE }).objetivo === 'presumido_real' && contaDoEstudo({ entrada: comPadroes(EMPRESAS['comércio do Simples']), origens: {}, hoje: HOJE }).objetivo === 'todos');
  ok('a conta do motor sem dizer os regimes: os três', comparar(entradaDoMotor(comPadroes(e))).entrada.regimes.join() === REGIMES.join());
}

console.log('\n' + (total - falhas) + ' de ' + total + ' conferências ok' + (falhas ? ' — ' + falhas + ' FALHA(S)' : ''));
process.exit(falhas ? 1 : 0);
