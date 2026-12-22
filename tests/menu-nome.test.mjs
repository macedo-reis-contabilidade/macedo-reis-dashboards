// O menu do nome, no alto de toda tela com login (22/12/2026): os itens e as setas.  node tests/menu-nome.test.mjs
import { itensDoMenu, proximoFoco } from '../assets/js/menu-nome.js';
import { readFileSync } from 'node:fs';

let falhas = 0;
const ok = (cond, msg) => { console.log((cond ? '  ✓ ' : '  ✗ ') + msg); if (!cond) falhas++; };
const ids = o => itensDoMenu(o).map(i => i.id);

console.log('1. Os itens');
ok(JSON.stringify(ids()) === '["senha","teclado","ajuda","sair"]', 'de sempre: a senha, os atalhos do teclado, a Ajuda e o Sair, por último');
ok(JSON.stringify(ids({ temTour: true })) === '["senha","teclado","ajuda","tour","sair"]', 'na tela com tour, o "Rever o tour desta tela"');
ok(ids({ app: 'pedido' }).includes('aplicativo') && !['instalado', 'menu', 'outro'].some(app => ids({ app }).includes('aplicativo')),
  'o Instalar como aplicativo só com o pedido do navegador na mão');
ok(!ids({ temSair: false }).includes('sair'), 'sem o botão de sair na página, sem o Sair no menu');
ok(itensDoMenu({ app: 'pedido', temTour: true }).filter(i => i.separado).map(i => i.id).join() === 'sair', 'só o Sair vem separado dos outros');
ok(itensDoMenu({ app: 'pedido', temTour: true }).every(i => i.nome && !/[<>&]/.test(i.nome)), 'todo item tem nome');
ok(itensDoMenu().find(i => i.id === 'teclado').tecla === '?', 'o dos atalhos do teclado diz a tecla');

console.log('2. As setas');
ok(proximoFoco('ArrowDown', 0, 4) === 1 && proximoFoco('ArrowDown', 3, 4) === 0 && proximoFoco('ArrowDown', -1, 4) === 0, 'pra baixo, com a volta (e, sem foco no menu, o primeiro)');
ok(proximoFoco('ArrowUp', 2, 4) === 1 && proximoFoco('ArrowUp', 0, 4) === 3 && proximoFoco('ArrowUp', -1, 4) === 3, 'pra cima, com a volta (e, sem foco no menu, o último)');
ok(proximoFoco('Home', 2, 4) === 0 && proximoFoco('End', 1, 4) === 3, 'o Home e o End');
ok(proximoFoco('a', 1, 4) === -1 && proximoFoco('ArrowDown', 0, 0) === -1, 'outra tecla, e o menu vazio, não mexem no foco');

console.log('3. Sem o menu, a barra fica como era');
const css = readFileSync(new URL('../assets/css/style.css', import.meta.url), 'utf8');
ok(/\.tb-com-menu \.tema-btn, \.tb-com-menu #btnLogout \{ display: none; \}/.test(css), 'o tema e o Sair só somem com a classe que o menu põe na barra');
ok(/html\.com-menu-nome \.mrt-help, html\.com-menu-nome \.mrt-menu \{ display:none; \}/.test(css), 'e a "?" do tour, só com a que ele põe no html');
const guarda = readFileSync(new URL('../assets/js/auth-guard.js', import.meta.url), 'utf8');
ok(/if \(!comMenu\) \{/.test(guarda) && /import\('\.\/menu-nome\.js'\)/.test(guarda), 'o auth-guard monta o menu e, sem ele, o nome segue abrindo a troca da senha');

console.log(falhas ? falhas + ' falha(s)' : 'Tudo certo.');
process.exit(falhas ? 1 : 0);
