// O erro que ninguém conta (assets/js/erros-tela.js, 22/12/2026): o que é erro da tela e o que é barulho, a mensagem sem dado de
// cliente e o lugar. O envio e os ouvintes, no tests/harness/erros-tela.py.
import { ehBarulho, limpar, ondeFoi, qualNavegador, registroDoErro, LIMITE } from '../assets/js/erros-tela.js';
let falhas = 0;
const confere = (nome, ok, veio = '') => { console.log(ok ? '  ✓' : '  ✗', nome + (ok ? '' : ' → ' + JSON.stringify(veio))); if (!ok) falhas++; };
const RAIZ = 'https://exemplo.github.io/sistema/';
const pilha = (...l) => ['TypeError: x', ...l.map(x => '    at f (' + x + ')')].join('\n');

console.log('O que é barulho:');
confere('a internet, a leitura desistida, a extensão e o aviso de tamanho', ['Failed to fetch', 'NetworkError when attempting to fetch resource.', 'Load failed', 'The operation was aborted.',
  'signal is aborted without reason', 'ResizeObserver loop completed with undelivered notifications.', 'Script error.', 'Auth session missing!', 'tempo esgotado: https://esm.sh/x',
  "Navigator LockManager lock \"lock:sb-x-auth-token\" timed out waiting 10000ms"].every(m => ehBarulho(m)));
confere('o erro que veio de uma extensão do navegador', ehBarulho('x is not a function', 'TypeError: x\n    at chrome-extension://abc/x.js:1:2'));
confere('o erro da tela, não', ["Cannot read properties of null (reading 'value')", 'renderDia is not defined', "Unexpected token '}'", 'não carregou o arquivo assets/js/x.js', 'Cannot set properties of undefined (setting \'bloqueado\')'].every(m => !ehBarulho(m)));

console.log('A mensagem sem dado de cliente:');
confere('o e-mail, o id e o número grande saem', limpar('falhou em fulana@empresa.com.br, 1b2c3d4e-0000-1111-2222-333344445555, 12.345.678/0001-90 e 51999998888') === 'falhou em <e-mail>, <id>, <número> e <número>',
  limpar('falhou em fulana@empresa.com.br, 1b2c3d4e-0000-1111-2222-333344445555, 12.345.678/0001-90 e 51999998888'));
confere('o texto comprido entre aspas sai, o curto fica', limpar('"' + 'a'.repeat(60) + '" is not valid JSON (reading \'value\')') === '"…" is not valid JSON (reading \'value\')', limpar('"' + 'a'.repeat(60) + '" is not valid JSON (reading \'value\')'));
confere('numa linha só, até 300', limpar('a\n  b\t c') === 'a b c' && limpar('x y '.repeat(200)).length === 300);
confere('o número da linha e o ano ficam', limpar('linha 1234 de 2026') === 'linha 1234 de 2026');

console.log('Onde foi:');
confere('o primeiro arquivo do sistema na pilha, sem a raiz e sem o ?v=', ondeFoi(pilha('https://esm.sh/lib.js:1:20', RAIZ + 'assets/js/x.js?v=3:42:7', RAIZ + 'agenda.html:900:1'), '', 0, RAIZ) === 'assets/js/x.js:42', ondeFoi(pilha('https://esm.sh/lib.js:1:20', RAIZ + 'assets/js/x.js?v=3:42:7'), '', 0, RAIZ));
confere('sem pilha, o do aviso', ondeFoi('', RAIZ + 'agenda.html', 31, RAIZ) === 'agenda.html:31' && ondeFoi('', '', 0, RAIZ) === '');
confere('na pilha do Firefox e do Safari', ondeFoi('f@' + RAIZ + 'clientes/editar.html:12:3\n@' + RAIZ + 'agenda.html:1:1', '', 0, RAIZ).endsWith('clientes/editar.html:12'), ondeFoi('f@' + RAIZ + 'clientes/editar.html:12:3', '', 0, RAIZ));

console.log('O registro:');
const e = Object.assign(new TypeError("Cannot read properties of null (reading 'value')"), { stack: pilha(RAIZ + 'agenda.html:3217:9') });
const r = registroDoErro({ erro: e, tela: 'agenda.html', raiz: RAIZ });
confere('a tela, a mensagem com o tipo e o lugar', JSON.stringify(r) === JSON.stringify({ p_tela: 'agenda.html', p_mensagem: "TypeError: Cannot read properties of null (reading 'value')", p_onde: 'agenda.html:3217' }), r);
confere('o erro do banco lançado como objeto', registroDoErro({ erro: { code: '42703', message: 'column tarefas.x does not exist' }, tela: 'gestao.html' }).p_mensagem === 'column tarefas.x does not exist');
confere('o texto lançado, o vazio e o Painel pela raiz', registroDoErro({ erro: 'quebrou', tela: '' }).p_tela === 'index.html' && registroDoErro({ erro: {}, tela: 'x.html' }).p_mensagem === 'erro sem mensagem' && registroDoErro({ erro: undefined, tela: 'x.html' }) === null);
confere('o barulho não vira registro', registroDoErro({ erro: new TypeError('Failed to fetch'), tela: 'x.html' }) === null);
confere('o navegador', qualNavegador('Mozilla/5.0 (Windows NT 10.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0') === 'Edge 143'
  && qualNavegador('Mozilla/5.0 (Windows NT 10.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36') === 'Chrome 143' && qualNavegador('Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) AppleWebKit/605.1.15 Version/19.0 Mobile/15E148 Safari/604.1') === 'Safari (celular)');
confere('poucos por tela aberta', LIMITE === 5);

if (falhas) { console.error('\n' + falhas + ' falha(s)'); process.exit(1); }
console.log('\nTudo certo.');
