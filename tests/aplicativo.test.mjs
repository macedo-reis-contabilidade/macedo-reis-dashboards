// O sistema como aplicativo (assets/js/aplicativo.js, manifest.webmanifest e o theme.js, 20/12/2026): o manifesto (o nome,
// a janela própria, os ícones de verdade com o tamanho que ele diz, os atalhos pra telas que existem), o link dele só nas
// telas com login e no login (as públicas não carregam o theme.js), a cor da barra de título igual à barra do alto de cada
// tema, o estado e os textos (o menu de cada navegador), o Instalar (o pedido do navegador, que vale uma vez) e o número no
// ícone (a API de selo, que nunca dá erro). E o item do painel dos avisos do chat e a ação da busca geral.
// Rodar com: node tests/aplicativo.test.mjs
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { noAplicativo, navegadorDoApp, estadoDoApp, comoInstalar, textoDoApp, estadoAgora, pedirInstalacao, marcarNoIcone } from '../assets/js/aplicativo.js';
import { diagnosticoDosAvisos } from '../assets/js/chat-equipe.js';
import { acharAcoes } from '../assets/js/busca-geral.js';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
let falhas = 0;
const chk = (nome, cond, extra) => { if (!cond) falhas++; console.log((cond ? '  ✓ ' : '  ✗ ') + nome + (!cond && extra !== undefined ? ' → ' + JSON.stringify(extra) : '')); };

// a largura e a altura de um PNG, do cabeçalho dele
const tamanhoDoPng = caminho => { const b = readFileSync(caminho); return b.toString('ascii', 1, 4) === 'PNG' ? [b.readUInt32BE(16), b.readUInt32BE(20)] : null; };

console.log('O manifesto:');
const man = JSON.parse(readFileSync(join(RAIZ, 'manifest.webmanifest'), 'utf8'));
chk('o nome e o nome curto', man.name === 'Macedo & Reis' && man.short_name === 'Macedo & Reis');
chk('a janela própria, do site inteiro, começando no Painel central', man.display === 'standalone' && man.scope === './' && man.start_url === './index.html' && existsSync(join(RAIZ, 'index.html')));
chk('a identidade fixa (o endereço do site)', man.id === '/macedo-reis-dashboards/');
chk('as cores em #RRGGBB', /^#[0-9A-F]{6}$/i.test(man.background_color) && /^#[0-9A-F]{6}$/i.test(man.theme_color));
chk('em português', man.lang === 'pt-BR');
{
  const ics = man.icons || [];
  const certos = ics.every(i => { const t = tamanhoDoPng(join(RAIZ, i.src)); return t && t.join('x') === i.sizes && i.type === 'image/png'; });
  chk('cada ícone existe, é PNG e tem o tamanho que o manifesto diz', ics.length === 3 && certos, ics.map(i => [i.src, tamanhoDoPng(join(RAIZ, i.src))]));
  chk('o de 192 e o de 512 pra qualquer uso, e um de 512 com a margem (maskable)', ['192x192', '512x512'].every(s => ics.some(i => i.sizes === s && i.purpose === 'any')) && ics.some(i => i.sizes === '512x512' && i.purpose === 'maskable'));
}
{
  const at = man.shortcuts || [];
  chk('os atalhos do botão direito no ícone', at.map(s => s.name).join(' · ') === 'Agenda · Chat da equipe · Setores · Cadastro de clientes', at.map(s => s.name));
  chk('cada atalho leva a uma tela que existe', at.every(s => existsSync(join(RAIZ, s.url.replace(/^\.\//, '').replace(/\?.*$/, '')))));
  chk('o chat pelo ?chat=1 (o assistente-escritorio.js abre a aba Equipe)', at.some(s => s.url === './index.html?chat=1') && /searchParams\)?\.get\('chat'\)|get\('chat'\)/.test(readFileSync(join(RAIZ, 'assets/js/assistente-escritorio.js'), 'utf8')));
}

console.log('\nO link do manifesto e a cor da barra:');
{
  const tema = readFileSync(join(RAIZ, 'assets/js/theme.js'), 'utf8');
  chk('o theme.js põe o link, pela raiz do site', /l\.rel = 'manifest'/.test(tema) && tema.includes("new URL('../../manifest.webmanifest', import.meta.url)"));
  chk('e guarda o pedido de instalar do navegador', tema.includes("'beforeinstallprompt'") && tema.includes('window.__mrInstalar = ev') && tema.includes('ev.preventDefault()'));
  const guarda = readFileSync(join(RAIZ, 'assets/js/auth-guard.js'), 'utf8');
  chk('o auth-guard.js carrega o theme.js (toda tela com login)', /import '\.\/theme\.js'/.test(guarda));
  chk('o login carrega o theme.js', /src="assets\/js\/theme\.js"/.test(readFileSync(join(RAIZ, 'login.html'), 'utf8')));
  for (const f of ['admissao.html', 'rescisao.html', 'mei.html', 'empresa.html', 'proposta.html']) {
    const t = readFileSync(join(RAIZ, f), 'utf8');
    chk(f + ' (pública): sem o theme.js, o auth-guard.js e o manifesto', !/<script[^>]*(theme|auth-guard)\.js/.test(t) && !/rel=["']manifest/.test(t));
  }
  // a cor da barra de título: a da barra do alto de cada tema, no style.css (o fundo no escuro, a superfície no claro)
  const css = readFileSync(join(RAIZ, 'assets/css/style.css'), 'utf8');
  const escuro = (/--bg:\s*(#[0-9A-F]{6})/i.exec(css) || [])[1], claro = (/\[data-theme="light"\][^{]*\{[^}]*?--surface:\s*(#[0-9A-F]{6})/i.exec(css) || [])[1];
  const COR = tema.match(/COR_DO_TITULO = Object\.freeze\(\{ escuro: '(#[0-9A-F]{6})', claro: '(#[0-9A-F]{6})' \}\)/i) || [];
  chk('a barra de título no escuro é o --bg do escuro', COR[1] && escuro && COR[1].toUpperCase() === escuro.toUpperCase(), [COR[1], escuro]);
  chk('no claro, a --surface do claro', COR[2] && claro && COR[2].toUpperCase() === claro.toUpperCase(), [COR[2], claro]);
  chk('o manifesto começa no escuro (o tema de quem abre pela primeira vez)', man.theme_color.toUpperCase() === (COR[1] || '').toUpperCase());
}

console.log('\nO estado e os textos:');
const CHROME = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const EDGE = CHROME + ' Edg/131.0.0.0', FIREFOX = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:133.0) Gecko/20100101 Firefox/133.0';
const SAFARI = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_6) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15';
chk('o navegador: o Chrome, o Edge e os que não instalam', navegadorDoApp(CHROME) === 'chrome' && navegadorDoApp(EDGE) === 'edge' && navegadorDoApp(FIREFOX) === 'outro' && navegadorDoApp(SAFARI) === 'outro' && navegadorDoApp('') === 'outro');
chk('o estado: no aplicativo, com o pedido, o menu e o outro', estadoDoApp({ instalado: true, pedido: true, navegador: 'chrome' }) === 'instalado'
  && estadoDoApp({ pedido: true, navegador: 'outro' }) === 'pedido' && estadoDoApp({ navegador: 'edge' }) === 'menu' && estadoDoApp({ navegador: 'chrome' }) === 'menu' && estadoDoApp({}) === 'outro');
chk('o menu do Chrome e o do Edge', /^No Chrome: o menu ⋮ .*Transmitir, salvar e compartilhar › Instalar…/.test(comoInstalar('chrome')) && /^No Edge: o menu ⋯ .*Aplicativos › Instalar este site como um aplicativo\.$/.test(comoInstalar('edge')));
chk('o que não instala diz onde dá', comoInstalar('outro') === 'Este navegador não instala o sistema como aplicativo: no Chrome e no Edge dá.');
{
  const i = textoDoApp('instalado', 'chrome'), p = textoDoApp('pedido', 'chrome'), m = textoDoApp('menu', 'edge'), o = textoDoApp('outro', 'outro');
  chk('no aplicativo: o verde, sem botão', i.ok === true && !i.opcional && !i.botao && /^Você está no aplicativo/.test(i.texto));
  chk('com o pedido: a escolha de cada um, com o botão', p.ok === false && p.opcional === true && p.botao === 'Instalar o aplicativo' && !/menu/.test(p.texto));
  chk('sem o pedido: a escolha, com o menu do navegador e sem botão', m.opcional === true && !m.botao && m.texto.endsWith(comoInstalar('edge')) && /janela própria/.test(m.texto));
  chk('o navegador que não instala', o.opcional === true && o.texto === comoInstalar('outro'));
}
{
  const janela = (standalone, extra = {}) => ({ matchMedia: q => ({ matches: standalone && /standalone/.test(q) }), navigator: { userAgent: CHROME }, ...extra });
  chk('no aplicativo pela janela própria (display-mode: standalone)', noAplicativo(janela(true)) && !noAplicativo(janela(false)));
  chk('o iPhone que abriu da tela de início (navigator.standalone)', noAplicativo({ navigator: { standalone: true } }));
  chk('sem o matchMedia, no navegador', !noAplicativo({}) && !noAplicativo({ matchMedia: () => { throw new Error('x'); } }));
  chk('o estado desta tela', estadoAgora(janela(false)) === 'menu' && estadoAgora(janela(false, { __mrInstalar: { prompt() {} } })) === 'pedido' && estadoAgora(janela(true)) === 'instalado');
}

console.log('\nO Instalar:');
{
  const pedido = (saida, erro = false) => { const e = { n: 0, prompt() { this.n++; return erro ? Promise.reject(new Error('x')) : Promise.resolve(); }, userChoice: Promise.resolve({ outcome: saida }) }; return e; };
  const w1 = { __mrInstalar: pedido('accepted') }, ev1 = w1.__mrInstalar;
  chk('aceito: a janela do navegador uma vez, e o pedido é usado', await pedirInstalacao(w1) === 'aceito' && ev1.n === 1 && w1.__mrInstalar === null);
  const w2 = { __mrInstalar: pedido('dismissed') };
  chk('recusado', await pedirInstalacao(w2) === 'recusado' && w2.__mrInstalar === null);
  chk('sem o pedido do navegador', await pedirInstalacao({}) === 'sem' && await pedirInstalacao({ __mrInstalar: {} }) === 'sem');
  chk('o navegador que recusa abrir a janela', await pedirInstalacao({ __mrInstalar: pedido('accepted', true) }) === 'sem');
}

console.log('\nO número no ícone:');
{
  const nav = () => { const v = { selos: [], setAppBadge(n) { v.selos.push(n); return Promise.resolve(); }, clearAppBadge() { v.selos.push('limpo'); return Promise.resolve(); } }; return v; };
  const a = nav();
  chk('3 mensagens novas: o 3 no ícone', marcarNoIcone(3, a) && a.selos.join() === '3');
  chk('nenhuma: tira o número', marcarNoIcone(0, a) && a.selos.join() === '3,limpo');
  chk('o que não é número vira 0, e o quebrado, inteiro', marcarNoIcone('x', a) && marcarNoIcone(2.7, a) && a.selos.join() === '3,limpo,limpo,2');
  chk('sem a API de selo, nada (e sem erro)', marcarNoIcone(3, {}) === false && marcarNoIcone(3, undefined) === false);
  const recusa = { setAppBadge: () => Promise.reject(new Error('NotAllowedError')) };
  let solto = false; process.once('unhandledRejection', () => { solto = true; });
  chk('o navegador que recusa o selo não dá erro', marcarNoIcone(5, recusa) === true);
  const joga = { setAppBadge: () => { throw new Error('x'); } };
  chk('nem o que joga erro na hora', marcarNoIcone(5, joga) === false);
  await new Promise(r => setTimeout(r, 20));
  chk('e a recusa não fica solta', !solto);
}

console.log('\nNo painel dos avisos do chat e na busca geral:');
{
  const sem = diagnosticoDosAvisos({ permissao: 'granted' });
  chk('sem o app, os três de sempre', sem.map(i => i.id).join() === 'windows,bipe,ligacao');
  const com = diagnosticoDosAvisos({ permissao: 'granted', app: textoDoApp('pedido', 'chrome') });
  const app = com[3];
  chk('com o app, o quarto item: a escolha, com o botão', com.length === 4 && app.id === 'app' && app.titulo === 'O sistema como aplicativo' && app.opcional === true && app.ok === false && app.botao === 'Instalar o aplicativo');
  const inst = diagnosticoDosAvisos({ app: textoDoApp('instalado', 'chrome') })[3];
  chk('no aplicativo, o verde', inst.ok === true && !inst.opcional && !('botao' in inst));
  chk('a busca acha "aplicativo" e "instalar"', acharAcoes('aplicativo').some(a => a.id === 'aplicativo') && acharAcoes('instalar').some(a => a.id === 'aplicativo') && acharAcoes('app').some(a => a.id === 'aplicativo'));
  chk('já no aplicativo, a busca não oferece', !acharAcoes('aplicativo', { app: false }).some(a => a.id === 'aplicativo'));
  chk('"tarefas" segue sem ação (o plural é das telas)', !acharAcoes('tarefas').length);
}

console.log('\nOs arquivos:');
chk('o manifesto na raiz e os ícones na pasta do aplicativo', existsSync(join(RAIZ, 'manifest.webmanifest')) && readdirSync(join(RAIZ, 'assets/app')).sort().join() === 'icone-192.png,icone-512.png,icone-mascara-512.png');
chk('a cópia do site dos testes leva o manifesto', /RAIZ\.glob\('\*\.webmanifest'\)/.test(readFileSync(join(RAIZ, 'tests/harness/conferir.py'), 'utf8')));

console.log(falhas ? '\n' + falhas + ' FALHA(S)' : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
