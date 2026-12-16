// Os módulos de cada painel (assets/js/modulos.js, 15/12/2026): a lista que os atalhos das telas abertas por último usam
// (os cards de Setores, o "Recentes" do Painel central) tem de ser a dos cards de cada painel, na mesma ordem e com o
// mesmo nome. Aqui, cada painel lido do próprio HTML: card novo num painel sem a linha em PAINEIS, o teste falha.
// Rodar com: node tests/modulos.test.mjs
import { readFileSync, existsSync } from 'node:fs';
import { PAINEIS, telasDe } from '../assets/js/modulos.js';

const RAIZ = new URL('../', import.meta.url);
let falhas = 0;
const chk = (nome, cond, extra) => { if (!cond) falhas++; console.log((cond ? '  ✓ ' : '  ✗ ') + nome + (!cond && extra !== undefined ? ' → ' + JSON.stringify(extra) : '')); };
const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// as entidades que os painéis usam (o "Regulariza&ccedil;&otilde;es" do Fiscal), e as numéricas
const ENTIDADES = { amp: '&', nbsp: ' ', quot: '"', lt: '<', gt: '>', ccedil: 'ç', Ccedil: 'Ç', otilde: 'õ', atilde: 'ã', Atilde: 'Ã', aacute: 'á', eacute: 'é',
  iacute: 'í', oacute: 'ó', uacute: 'ú', Aacute: 'Á', Eacute: 'É', Iacute: 'Í', Oacute: 'Ó', Uacute: 'Ú', acirc: 'â', ecirc: 'ê', ocirc: 'ô', agrave: 'à', ordm: 'º', ordf: 'ª' };
const texto = s => s.replace(/<[^>]+>/g, '').replace(/&(#\d+|[a-zA-Z]+);/g, (x, e) => e[0] === '#' ? String.fromCodePoint(Number(e.slice(1))) : (ENTIDADES[e] ?? x))
  .replace(/\s+/g, ' ').trim();
const atributo = (attrs, nome) => { const m = new RegExp('\\b' + nome + '="([^"]*)"').exec(attrs); return m ? m[1] : null; };
const classes = attrs => (atributo(attrs, 'class') || '').split(/\s+/).filter(Boolean);

// os cards do painel, na ordem do HTML: o card que é um link (o título no <h3>), o card de Setores com o título como
// link (data-painel) e as linhas do card agrupado (a Folha de pagamento do DP); o card agrupado em si não é tela
function cardsDoPainel(html) {
  const saida = [];
  const re = /<(a|div)\b([^>]*)>/g;
  let m;
  while ((m = re.exec(html))) {
    const [tudo, tag, attrs] = m, cls = classes(attrs), depois = html.slice(m.index + tudo.length);
    if (tag === 'a' && cls.includes('dashboard-card')) {
      saida.push([atributo(attrs, 'href'), texto(/<h3>([\s\S]*?)<\/h3>/.exec(depois)[1])]);
    } else if (tag === 'a' && cls.includes('dp-sub')) {
      saida.push([atributo(attrs, 'href'), texto(/<span>([\s\S]*?)<\/span>/.exec(depois)[1])]);
    } else if (tag === 'div' && cls.includes('dashboard-card') && atributo(attrs, 'data-painel')) {
      const link = /<h3><a class="dc-link" href="([^"]+)">([\s\S]*?)<\/a><\/h3>/.exec(depois);
      saida.push([atributo(attrs, 'data-painel'), link ? texto(link[2]) : null]);
      if (!link || link[1] !== atributo(attrs, 'data-painel')) saida.push(['(o título não é o link do painel)', atributo(attrs, 'data-painel')]);
    }
  }
  return saida;
}

console.log('Cada painel, lido do HTML:');
for (const [painel, def] of Object.entries(PAINEIS)) {
  const arq = new URL(painel, RAIZ);
  if (!existsSync(arq)) { chk(painel + ': o arquivo existe', false); continue; }
  const doHtml = cardsDoPainel(readFileSync(arq, 'utf8'));
  chk(`${painel}: os ${def.modulos.length} módulos, na ordem e com o nome do card`, igual(doHtml, def.modulos), { html: doHtml, lista: def.modulos });
}

console.log('As telas da lista:');
const todas = [...new Set(Object.values(PAINEIS).flatMap(d => d.modulos.map(([h]) => h)))];
const faltam = todas.filter(h => !existsSync(new URL(h, RAIZ)));
chk(`os ${todas.length} arquivos existem`, !faltam.length, faltam);
chk('todo painel tem o nome curto (o "onde" dos atalhos)', Object.values(PAINEIS).every(d => typeof d.nome === 'string' && d.nome.trim()));

console.log('As telas de dentro de um painel (telasDe):');
const dp = telasDe('dp.html');
chk('o DP: as 11 telas, na ordem do painel, cada uma com o painel e o "onde"', dp.length === 11 && dp[0].href === 'dp-tarefas.html' && dp[3].href === 'dp-folha.html'
  && dp.every(t => t.painel === 'dp.html' && t.onde === 'DP'), dp.map(t => t.href));
const adm = telasDe('administracao.html');
chk('a Administração: a Gestão e as telas do Financeiro (o painel do Financeiro dá lugar a elas)', igual(adm.map(t => t.href),
  ['gestao.html', 'financeiro-tarefas.html', 'financeiro-boletos.html', 'financeiro-faturaveis.html', 'financeiro-relatorios.html', 'relatorios-vivos.html'])
  && adm[0].painel === 'administracao.html' && adm[1].painel === 'financeiro.html' && adm[1].onde === 'Financeiro', adm);
const set = telasDe('setores.html');
const hrefs = set.map(t => t.href);
chk('Setores: só telas (nenhum painel), sem repetir', hrefs.every(h => !PAINEIS[h]) && new Set(hrefs).size === hrefs.length, hrefs);
chk('o Fator R (no DP e no Fiscal) entra uma vez, no primeiro painel', hrefs.filter(h => h === 'fator-r.html').length === 1 && set.find(t => t.href === 'fator-r.html').painel === 'dp.html');
chk('Setores leva às telas de todos os setores', ['dp-folha.html', 'fiscal-destda.html', 'contabil-controle.html', 'societario-alvaras.html', 'comercial-carteira.html', 'irpf-declaracoes.html', 'financeiro-boletos.html'].every(h => hrefs.includes(h)));
chk('um painel que não existe: nenhuma tela', igual(telasDe('nada.html'), []));
chk('o painel que aponta pra ele mesmo não trava', igual(telasDe('a.html', { 'a.html': { nome: 'A', modulos: [['a.html', 'A'], ['x.html', 'X']] } }).map(t => t.href), ['x.html']));

if (falhas) { console.log('\n' + falhas + ' falha(s)'); process.exit(1); }
console.log('\nTudo certo.');
