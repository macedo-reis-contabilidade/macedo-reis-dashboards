// Os atalhos do teclado (assets/js/atalhos-teclado.js, 20/12/2026): as teclas de cada combinação do aria-keyshortcuts,
// a alternativa de cada computador (o ⌘ no Mac, o Ctrl nos outros), o que a tecla faz (o data-atalho, senão o nome do
// botão sem o "(tecla X)"), os grupos da lista (os de qualquer tela e os desta, sem repetir a tecla) e a tecla ? fora de um
// campo. Rodar com: node tests/atalhos-teclado.test.mjs
import { teclasDe, comboDaPlataforma, oQueFaz, gruposDeAtalhos, ehTeclaDaLista, GERAIS, ehMac } from '../assets/js/atalhos-teclado.js';

let falhas = 0;
const chk = (nome, cond, extra) => { if (!cond) falhas++; console.log((cond ? '  ✓ ' : '  ✗ ') + nome + (!cond && extra !== undefined ? ' → ' + extra : '')); };

console.log('As teclas:');
chk('a combinação nas teclas que a tela mostra', teclasDe('Control+K').join() === 'Ctrl,K' && teclasDe('Meta+K').join() === '⌘,K' && teclasDe('ArrowLeft').join() === '←'
  && teclasDe('n').join() === 'N' && teclasDe('/').join() === '/' && teclasDe('Shift+Enter').join() === 'Shift,Enter' && teclasDe('').length === 0, teclasDe('Control+K'));
chk('as alternativas: no Mac o ⌘, nos outros o Ctrl; uma só, ela', comboDaPlataforma('Control+K Meta+K', true) === 'Meta+K' && comboDaPlataforma('Control+K Meta+K', false) === 'Control+K'
  && comboDaPlataforma('H', true) === 'H' && comboDaPlataforma('Meta+K', false) === 'Meta+K' && comboDaPlataforma('  ', false) === '');
chk('o Mac pelo navegador', ehMac({ platform: 'MacIntel' }) && !ehMac({ platform: 'Win32', userAgent: 'Mozilla/5.0 (Windows NT 10.0)' }) && !ehMac(null));

console.log('O que a tecla faz:');
chk('o data-atalho primeiro', oQueFaz({ atalho: 'Voltar pra hoje', rotulo: 'Hoje', titulo: 'Hoje (tecla H)' }) === 'Voltar pra hoje');
chk('sem ele, o nome do botão; o título sem o "(tecla X)" e o "(seta …)"', oQueFaz({ rotulo: 'Anterior', titulo: 'Anterior (seta pra esquerda)' }) === 'Anterior'
  && oQueFaz({ titulo: 'Dia (tecla D)', texto: 'Dia' }) === 'Dia' && oQueFaz({ texto: '  Nova\n tarefa ' }) === 'Nova tarefa' && oQueFaz({ placeholder: 'Buscar' }) === 'Buscar' && oQueFaz({}) === '');

console.log('Os grupos:');
const daTela = [
  { combo: 'H', o: 'Voltar pra hoje' }, { combo: 'ArrowLeft', o: 'O anterior' }, { combo: 'H', o: 'Repetida' },
  { combo: 'Control+K Meta+K', o: 'Buscar' }, { combo: '', o: 'Sem tecla' }, { combo: 'D', o: '' }];
const g = gruposDeAtalhos(daTela, false);
chk('os de qualquer tela e os desta, na ordem da página, sem repetir a tecla nem os sem tecla ou sem o que faz',
  g.length === 2 && g[0].titulo === 'Em qualquer tela' && g[1].titulo === 'Nesta tela'
  && g[1].itens.map(i => i.teclas.join('+') + '=' + i.o).join('|') === 'H=Voltar pra hoje|←=O anterior|Ctrl+K=Buscar', JSON.stringify(g[1].itens));
chk('os de qualquer tela: o Ctrl+K (o ⌘K no Mac), o Esc e o ?', GERAIS(false)[0].teclas.join('+') === 'Ctrl+K' && GERAIS(true)[0].teclas.join('+') === '⌘+K'
  && GERAIS(false).map(i => i.teclas.join('+')).join() === 'Ctrl+K,Esc,?');
chk('a tela sem atalho: só os de qualquer tela', gruposDeAtalhos([], false).length === 1 && gruposDeAtalhos(null, true).length === 1);

console.log('A tecla ?:');
const campo = { closest: s => (/input/.test(s) ? {} : null) }, fora = { closest: () => null };
const ev = (x = {}) => ({ key: '?', target: null, ...x });
chk('fora de um campo, abre', ehTeclaDaLista(ev(), fora) && ehTeclaDaLista(ev({ shiftKey: true }), null));
chk('num campo (o foco ou o alvo), não', !ehTeclaDaLista(ev(), campo));
chk('com o Ctrl, o Alt, o ⌘, segurada, já tratada ou outra tecla, não', !ehTeclaDaLista(ev({ ctrlKey: true }), fora) && !ehTeclaDaLista(ev({ altKey: true }), fora)
  && !ehTeclaDaLista(ev({ metaKey: true }), fora) && !ehTeclaDaLista(ev({ repeat: true }), fora) && !ehTeclaDaLista(ev({ defaultPrevented: true }), fora)
  && !ehTeclaDaLista(ev({ key: '/' }), fora) && !ehTeclaDaLista(null, fora));

console.log(falhas ? `\n${falhas} falha(s).` : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
