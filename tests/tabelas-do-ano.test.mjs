// Os números que mudam com o ano (assets/js/tabelas-do-ano.js, 22/12/2026): o salário mínimo, a tabela do INSS do
// empregado, o teto do RGPS e a UPF-RS num lugar só, e o aviso do ano que ainda não está lá. Os testes que falam de um ano
// à frente usam 2099: em janeiro, pôr a linha do ano novo não quebra nenhum.
// Rodar com: node tests/tabelas-do-ano.test.mjs
import { readFileSync, readdirSync } from 'node:fs';
import { SALARIO_MINIMO, INSS_EMPREGADO, TETO_RGPS, UPF_RS, doAno, avisoDoMinimo, avisoDasTabelas } from '../assets/js/tabelas-do-ano.js';
import { SALARIO_MINIMO as daFolha, salarioMinimo } from '../assets/js/folha-recibos.js';
import { TETO_RGPS as daEscala } from '../assets/js/jornada-6x1.js';
import { UPF_RS as dasObrigacoes } from '../assets/js/obrigacoes-regime.js';
import { tetoDoInss } from '../assets/js/fator-r-monitor.js';

let falhas = 0;
const chk = (nome, cond, extra) => { if (!cond) falhas++; console.log((cond ? '  ✓ ' : '  ✗ ') + nome + (!cond && extra !== undefined ? ' → ' + (typeof extra === 'string' ? extra : JSON.stringify(extra)) : '')); };
const anos = t => Object.keys(t).map(Number).sort((a, b) => a - b);
const ultimo = t => anos(t).pop();

console.log('Os números, conferidos na fonte:');
chk('o salário mínimo de 2025, de 2026 e de 2027 (Decreto 13.219/2026)', SALARIO_MINIMO[2025] === 1518 && SALARIO_MINIMO[2026] === 1621 && SALARIO_MINIMO[2027] === 1743);
chk('o INSS de 2026 (Portaria MPS/MF 13/2026)', JSON.stringify(INSS_EMPREGADO[2026]) === '[[1621,7.5,0],[2902.84,9,24.32],[4354.27,12,111.4],[8475.55,14,198.49]]');
chk('o teto é a última faixa da tabela', TETO_RGPS[2026] === 8475.55 && anos(TETO_RGPS).join() === anos(INSS_EMPREGADO).join());

console.log('A tabela que alguém puser no ano novo tem de fechar:');
for (const ano of anos(INSS_EMPREGADO)) {
  const f = INSS_EMPREGADO[ano];
  chk(ano + ': quatro faixas, 7,5%, 9%, 12% e 14%, subindo', f.length === 4 && f.map(x => x[1]).join() === '7.5,9,12,14' && f.every((x, i) => !i || x[0] > f[i - 1][0]), f);
  chk(ano + ': a primeira faixa é o salário mínimo do ano', SALARIO_MINIMO[ano] === f[0][0], [SALARIO_MINIMO[ano], f[0][0]]);
  // a parcela a deduzir sai das próprias faixas: a de antes mais o limite dela × a diferença das alíquotas
  let parc = 0;
  f.forEach((x, i) => {
    if (i) parc = parc + f[i - 1][0] * (x[1] - f[i - 1][1]) / 100;
    chk(ano + ': a parcela da faixa de ' + x[1] + '% fecha com as faixas (até 1 centavo)', Math.abs(parc - x[2]) <= 0.011, parc.toFixed(4) + ' × ' + x[2]);
  });
}
for (const [nome, t] of [['o salário mínimo', SALARIO_MINIMO], ['a UPF-RS', UPF_RS]]) {
  const xs = anos(t);
  chk(nome + ': os anos em sequência e o número sempre subindo, até 15% por ano', xs.every((a, i) => !i || (a === xs[i - 1] + 1 && t[a] > t[xs[i - 1]] && t[a] <= t[xs[i - 1]] * 1.15)), t);
}

console.log('O número de um ano:');
const r = doAno(SALARIO_MINIMO, 2026);
chk('o ano que está na tabela', r.valor === 1621 && r.ano === 2026 && r.certo === true, r);
chk('pela competência, pelo texto e pelo número', doAno(SALARIO_MINIMO, '2025-06').valor === 1518 && doAno(SALARIO_MINIMO, '2025').valor === 1518 && doAno(SALARIO_MINIMO, 2025).valor === 1518);
const adiante = doAno(SALARIO_MINIMO, '2099-01');
chk('o ano que ainda não está: o último antes dele, e diz que não é o certo', adiante.valor === SALARIO_MINIMO[ultimo(SALARIO_MINIMO)] && adiante.ano === ultimo(SALARIO_MINIMO) && adiante.pedido === 2099 && !adiante.certo, adiante);
const antes = doAno(SALARIO_MINIMO, 2019);
chk('antes do primeiro, o primeiro', antes.ano === anos(SALARIO_MINIMO)[0] && !antes.certo, antes);
for (const lixo of [null, undefined, '', 'lixo']) { const x = doAno(SALARIO_MINIMO, lixo); chk('sem ano que se leia (' + JSON.stringify(lixo) + '): o mais recente', x.ano === ultimo(SALARIO_MINIMO) && !x.certo && x.pedido == null, x); }

console.log('O aviso:');
chk('com o número do ano, nenhum', avisoDoMinimo(2026) === '' && avisoDoMinimo('2025-12') === '' && avisoDasTabelas(2026) === '');
chk('sem ano, nenhum', avisoDoMinimo(null) === '' && avisoDasTabelas('lixo') === '');
const uSM = ultimo(SALARIO_MINIMO), uIN = ultimo(INSS_EMPREGADO);
chk('sem o do ano, diz de qual ano é a conta', avisoDoMinimo('2099-01').startsWith('O salário mínimo de 2099 ainda não está no sistema: a conta usa o de ' + uSM + ' (R$ '), avisoDoMinimo('2099-01'));
chk('o ano que passou não é "ainda"', avisoDoMinimo(2019) === 'O salário mínimo de 2019 não está no sistema: a conta usa o de 2025 (R$ 1.518,00).', avisoDoMinimo(2019));
const t = avisoDasTabelas(2099);
chk('o do custo: os dois, com o ano usado e o que fazer', t.startsWith('O salário mínimo e a tabela do INSS de 2099 ainda não estão no sistema: a conta usa os de ' + uSM + '.') && t.endsWith('mude nos campos antes de passar o cálculo adiante.'), t);
// o salário mínimo sai em dezembro e a tabela do INSS, em janeiro: entre um e outro, o aviso é só da tabela
SALARIO_MINIMO[2098] = 9999;
chk('com o salário mínimo e sem a tabela, só a tabela', avisoDasTabelas(2098) === 'A tabela do INSS de 2098 ainda não está no sistema: a conta usa a de ' + uIN + '. Se já saiu, mude nos campos antes de passar o cálculo adiante.', avisoDasTabelas(2098));
delete SALARIO_MINIMO[2098];

console.log('Um lugar só:');
chk('a Folha, a Escala 6x1, as obrigações e o Fator R leem daqui', daFolha === SALARIO_MINIMO && daEscala === TETO_RGPS && dasObrigacoes === UPF_RS
  && salarioMinimo('2026-10') === SALARIO_MINIMO[2026] && tetoDoInss(2026).teto === TETO_RGPS[2026]);
// nenhuma tela escreve o salário mínimo ou o teto por conta própria (o distrato, o kit e as leis citam o ano em texto, sem o número)
const raiz = new URL('../', import.meta.url);
const arquivos = [...readdirSync(raiz).filter(f => f.endsWith('.html')).map(f => f), ...readdirSync(new URL('assets/js/', raiz)).filter(f => f.endsWith('.js') && f !== 'tabelas-do-ano.js').map(f => 'assets/js/' + f)]
  .filter(f => !['ajuda.html'].includes(f));
const numeros = [...new Set([...Object.values(SALARIO_MINIMO), ...Object.values(TETO_RGPS), ...Object.values(UPF_RS)])].map(String);
const semComentario = s => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/[^\n]*/g, '$1').replace(/<!--[\s\S]*?-->/g, '');
const soltos = [];
for (const f of arquivos) {
  const s = semComentario(readFileSync(new URL(f, raiz), 'utf8'));
  for (const v of numeros) if (new RegExp('(^|[^0-9.,])' + v.replace('.', '\\.') + '(?![0-9])').test(s)) soltos.push(f + ' (' + v + ')');
}
chk('nenhuma tela com o número escrito nela', !soltos.length, soltos);

console.log(falhas ? '\n' + falhas + ' falha(s)' : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
