// As bibliotecas de fora, só na hora de usar (23/12/2026, assets/js/bibliotecas.js): nenhuma tela com login espera por um
// <script src="https://…"> pra aparecer; cada endereço com a versão exata; e o pedido (uma vez só, o que falha tenta de
// novo), num navegador de mentira. Rodar com: node tests/bibliotecas.test.mjs
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = fileURLToPath(new URL('../', import.meta.url));
let falhas = 0;
const chk = (nome, cond, extra) => { if (!cond) falhas++; console.log((cond ? '  ✓ ' : '  ✗ ') + nome + (!cond && extra !== undefined ? ' → ' + JSON.stringify(extra) : '')); };
const FORA = new Set(['tests', '.harness', '.git', 'node_modules', '.claude']);
const arquivos = (dir, fim) => readdirSync(dir).flatMap(n => {
  const p = join(dir, n);
  if (statSync(p).isDirectory()) return FORA.has(n) ? [] : arquivos(p, fim);
  return n.endsWith(fim) ? [p] : [];
});
const semBarra = raiz.replace(/[\\/]$/, '');

console.log('As telas:');
const deFora = [], semImport = [];
for (const f of arquivos(semBarra, '.html')) {
  const s = readFileSync(f, 'utf8'), nome = relative(raiz, f);
  // (a página solta, sem login — a calculadora —, pode, com o defer: aparece sem esperar)
  for (const [tag] of s.matchAll(/<script[^>]*\ssrc="https?:[^>]*>/g)) if (/auth-guard\.js/.test(s) || !/\sdefer\s/.test(tag)) deFora.push(nome);
  const veio = ((s.match(/import \{ ([^}]*) \} from '(?:\.|\.\.)\/assets\/js\/bibliotecas\.js';/) || [])[1] || '').split(/,\s*/);
  for (const [n, re] of [['biblioteca', /[^\w.]biblioteca\('/], ['naoVeio', /[^\w.]naoVeio\('/], ['PDFJS_WORKER', /= PDFJS_WORKER;/]]) if (re.test(s) !== veio.includes(n)) semImport.push(nome + ': ' + n);
}
chk('nenhuma espera por uma biblioteca de fora pra aparecer', deFora.length === 0, deFora);
const soltos = [...arquivos(semBarra, '.html'), ...arquivos(join(raiz, 'assets', 'js'), '.js')].filter(f => !f.endsWith('bibliotecas.js') && !f.includes('ferramentas') && /cdnjs\.cloudflare\.com\/ajax/.test(readFileSync(f, 'utf8')));
chk('o endereço delas fica num lugar só', soltos.length === 0, soltos.map(f => relative(raiz, f)));
chk('quem usa importa do lugar certo', semImport.length === 0, semImport);
const semEspera = [...arquivos(semBarra, '.html'), ...arquivos(join(raiz, 'assets', 'js'), '.js')].filter(f => !f.endsWith('bibliotecas.js'))
  .flatMap(f => readFileSync(f, 'utf8').split('\n').map((l, i) => [relative(raiz, f) + ':' + (i + 1), l]))
  .filter(([, l]) => /(^|[^\w.])biblioteca\('/.test(l) && !/await (biblioteca\('|Promise\.all\(\[biblioteca\(')/.test(l) && !/^\s*(\/\/|\*)/.test(l)).map(x => x[0]);
chk('e espera por ela antes de usar (await)', semEspera.length === 0, semEspera);

console.log('O módulo:');
const pedidos = [];
let resposta = 'veio', global = null;
const botao = { tagName: 'BUTTON', disabled: false, focado: 0, focus() { this.focado++; } }, corpo = { tagName: 'BODY' };
globalThis.document = { body: corpo, activeElement: corpo, createElement: () => ({ remove() { this.saiu = true; } }), head: { appendChild: s => { pedidos.push(s); queueMicrotask(() => { if (resposta === 'veio') { if (global) global(); s.onload(); } else s.onerror(); }); } } };
const { BIBLIOTECAS, biblioteca, naoVeio } = await import('../assets/js/bibliotecas.js');
chk('quatro, cada uma da cdnjs com a versão exata', Object.keys(BIBLIOTECAS).join() === 'pdf,planilha,leitorDePdf,zip'
  && Object.values(BIBLIOTECAS).every(b => /^https:\/\/cdnjs\.cloudflare\.com\/ajax\/libs\/[\w.]+\/\d+\.\d+\.\d+\/[\w.]+\.min\.js$/.test(b.url) && b.nome));
global = () => { globalThis.jspdf = { jsPDF: function () {} }; };
const duas = await Promise.all([biblioteca('pdf'), biblioteca('pdf')]);
chk('dois pedidos ao mesmo tempo trazem o arquivo uma vez só', duas.join() === 'true,true' && pedidos.length === 1 && pedidos[0].src === BIBLIOTECAS.pdf.url);
chk('a que já está na tela não é pedida de novo', (await biblioteca('pdf')) === true && pedidos.length === 1);
delete globalThis.jspdf;
document.activeElement = botao;
const indo = biblioteca('pdf');
chk('enquanto ela vem, o botão clicado fica desligado', botao.disabled === true);
document.activeElement = corpo;   // (o navegador tira o foco do botão desligado)
chk('depois ele volta, com o foco', (await indo) === true && botao.disabled === false && botao.focado === 1);
resposta = 'não veio'; global = null; pedidos.length = 1;
chk('a que não vem diz que não, sem erro', (await biblioteca('zip')) === false && pedidos.length === 2 && pedidos[1].saiu);
resposta = 'veio'; global = () => { globalThis.JSZip = {}; };
chk('e o próximo clique tenta de novo', (await biblioteca('zip')) === true && pedidos.length === 3);
global = null;
chk('o arquivo que veio sem a biblioteca dentro conta como não veio', (await biblioteca('planilha')) === false);
chk('o nome errado é erro de quem escreveu a tela', await biblioteca('xls').then(() => false, () => true));
chk('a frase diz o que faltou e o que fazer', naoVeio('leitorDePdf') === 'Não consegui carregar o leitor de PDF agora. Confira a internet e tente de novo.');

console.log('\n' + (falhas ? falhas + ' falha(s).' : 'Tudo certo.'));
process.exit(falhas ? 1 : 0);
