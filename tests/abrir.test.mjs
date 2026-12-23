// A tela que abre inteira, sem piscar (23/12/2026, assets/js/abrir.js): a linha dele no <head> de toda tela com login, antes
// do CSS; a lista dos arquivos pedidos de uma vez igual ao que o auth-guard.js pede antes de mostrar a tela; e o que ele
// faz, num navegador de mentira (o tema, a tela escondida, o tempo que passa, o armazenamento bloqueado).
// Rodar com: node tests/abrir.test.mjs
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, relative, dirname, resolve, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const raiz = fileURLToPath(new URL('../', import.meta.url)), js = join(raiz, 'assets', 'js');
const FORA = new Set(['tests', '.harness', '.git', 'node_modules', '.claude']);
let falhas = 0;
const chk = (nome, cond, extra) => { if (!cond) falhas++; console.log((cond ? '  ✓ ' : '  ✗ ') + nome + (!cond && extra !== undefined ? ' → ' + JSON.stringify(extra) : '')); };
const paginas = dir => readdirSync(dir).flatMap(n => {
  const p = join(dir, n);
  if (statSync(p).isDirectory()) return FORA.has(n) ? [] : paginas(p);
  return n.endsWith('.html') ? [p] : [];
});

console.log('A linha no <head>:');
const semLinha = [], foraDoLugar = [], demais = [];
let comLogin = 0;
for (const f of paginas(raiz.replace(/[\\/]$/, ''))) {
  const s = readFileSync(f, 'utf8'), nome = relative(raiz, f), cabeca = (s.match(/<head[^>]*>([\s\S]*?)<\/head>/i) || [])[1] || '';
  const guarda = cabeca.search(/<script type="module" src="[^"]*assets\/js\/auth-guard\.js"><\/script>/);
  const linhas = [...s.matchAll(/<script([^>]*)src="([^"]*assets\/js\/abrir\.js)"([^>]*)><\/script>/g)];
  if (guarda < 0) { if (linhas.length && !(nome === 'login.html' && linhas.length === 1 && linhas[0][3].trim() === 'data-so-tema' && cabeca.indexOf(linhas[0][0]) < cabeca.search(/<link rel="stylesheet"/))) demais.push(nome); continue; }
  comLogin++;
  if (linhas.length !== 1) { semLinha.push(nome); continue; }
  const onde = cabeca.indexOf(linhas[0][0]), css = cabeca.search(/<link rel="stylesheet"/), estilo = cabeca.search(/<style/);
  const junto = (linhas[0][1] + linhas[0][3]).trim();   // nem módulo, nem defer, nem async: roda antes do primeiro desenho
  if (junto || onde < 0 || onde > css || onde > guarda || (estilo >= 0 && onde > estilo) || resolve(dirname(f), linhas[0][2]) !== join(js, 'abrir.js')) foraDoLugar.push(nome);
}
chk(`as ${comLogin} telas com login têm a linha do abrir.js`, comLogin > 60 && semLinha.length === 0, semLinha);
chk('uma só em cada, antes do CSS e do auth-guard, sem defer nem type, com o caminho certo', foraDoLugar.length === 0, foraDoLugar);
chk('nenhuma página sem login, fora a de entrar, que leva só o tema (data-so-tema)', demais.length === 0 && /abrir\.js" data-so-tema>/.test(readFileSync(join(raiz, 'login.html'), 'utf8')), demais);

console.log('Os arquivos pedidos de uma vez:');
const codigo = readFileSync(join(js, 'abrir.js'), 'utf8'), guardaTxt = readFileSync(join(js, 'auth-guard.js'), 'utf8');
const semNotas = t => t.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '$1');
const estaticos = t => [...semNotas(t).matchAll(/^\s*(?:import|export)\s*(?:[^'"();]*?from\s*)?['"](\.{1,2}\/[^'"]+)['"]/gm)].map(m => m[1]);
const juntar = (arq, visto) => { if (visto.has(arq)) return visto; visto.add(arq); for (const i of estaticos(readFileSync(arq, 'utf8'))) juntar(resolve(dirname(arq), i), visto); return visto; };
const pedidos = juntar(join(js, 'auth-guard.js'), new Set());
const antesDeMostrar = semNotas(guardaTxt).split("style.visibility = 'visible'")[0];
const dinamicos = [...antesDeMostrar.matchAll(/import\('(\.\/[^']+)'\)/g)].map(m => m[1]);
dinamicos.forEach(i => juntar(resolve(js, i), pedidos));
const esperado = [...pedidos].map(f => basename(f, '.js')).filter(n => n !== 'auth-guard').sort();
const lista = [...codigo.match(/const MODULOS = \[([\s\S]*?)\]/)[1].matchAll(/'([^']+)'/g)].map(m => m[1]);
chk('o auth-guard espera arquivos por fora também (o cabeçalho, o menu do nome, os recentes)', dinamicos.length >= 3, dinamicos);
chk('a lista (MODULOS) é a do auth-guard e do que ele espera antes de mostrar a tela: nem falta nem sobra', JSON.stringify([...lista].sort()) === JSON.stringify(esperado),
  { faltam: esperado.filter(x => !lista.includes(x)), sobram: lista.filter(x => !esperado.includes(x)) });
chk('sem repetir, e cada um existe', new Set(lista).size === lista.length && lista.every(n => existsSync(join(js, n + '.js'))));

console.log('O que ele faz:');
function rodar({ tema = null, bloqueado = false, soTema = false, src = 'https://site/pasta/assets/js/abrir.js' } = {}) {
  const atributos = {}, links = [], esperas = [];
  const documento = { currentScript: { src, hasAttribute: a => soTema && a === 'data-so-tema' }, documentElement: { style: {}, setAttribute: (k, v) => { atributos[k] = v; } },
    head: { appendChild: l => links.push(l) }, createElement: tag => ({ tag }) };
  const janela = {};
  vm.runInNewContext(codigo, { document: documento, window: janela, setTimeout: (f, ms) => esperas.push([f, ms]),
    localStorage: { getItem: k => { if (bloqueado) throw new Error('bloqueado'); return k === 'mr_tema' ? tema : null; } } });
  return { estilo: documento.documentElement.style, atributos, links, esperas, janela };
}
let r = rodar();
chk('escondida desde o começo, no tema escuro', r.estilo.visibility === 'hidden' && r.estilo.colorScheme === 'dark' && !('data-theme' in r.atributos) && r.janela.__mrAbrindo === true);
chk('pede os arquivos da pasta dele', r.links.length === lista.length && r.links.every(l => l.tag === 'link' && l.rel === 'modulepreload') && r.links[1].href === 'https://site/pasta/assets/js/' + lista[1] + '.js', r.links[1]);
r.esperas[0][0]();
chk('o auth-guard que não vem: passado o tempo, a tela aparece como estiver', r.esperas.length === 1 && r.esperas[0][1] >= 1500 && r.esperas[0][1] <= 4000 && r.estilo.visibility === 'visible' && r.janela.__mrAbrindo === false);
r = rodar({ tema: 'claro' });
chk('o tema claro antes do primeiro desenho', r.atributos['data-theme'] === 'light' && r.estilo.colorScheme === 'light');
r.janela.__mrAbrindo = false; r.esperas[0][0]();
chk('quem já foi mostrada (ou está indo pro entrar), o tempo não mexe', r.estilo.visibility === 'hidden');
r = rodar({ bloqueado: true });
chk('sem o armazenamento do navegador, o tema de sempre, sem erro', r.estilo.visibility === 'hidden' && r.estilo.colorScheme === 'dark');
r = rodar({ tema: 'claro', soTema: true });
chk('na de entrar, só o tema: nada escondido nem pedido', r.atributos['data-theme'] === 'light' && r.estilo.visibility === undefined && !r.links.length && !r.esperas.length && r.janela.__mrAbrindo === undefined);

console.log('O auth-guard:');
chk('não esconde de novo a tela que o abrir.js já mostrou', /if \(window\.__mrAbrindo === undefined\) document\.documentElement\.style\.visibility = 'hidden';/.test(guardaTxt) && (guardaTxt.match(/visibility = 'hidden'/g) || []).length === 1);
chk('ao mostrar, desliga o tempo de espera, com o nome de quem entrou já no alto', /nomeNoAlto\(session\.user\)[\s\S]{0,120}window\.__mrAbrindo = false;\s*document\.documentElement\.style\.visibility = 'visible';/.test(guardaTxt));

console.log('\n' + (falhas ? falhas + ' falha(s).' : 'Tudo certo.'));
process.exit(falhas ? 1 : 0);
