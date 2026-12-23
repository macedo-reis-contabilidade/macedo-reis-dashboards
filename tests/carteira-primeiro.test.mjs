// A carteira primeiro, nas listas do cadastro inteiro (assets/js/carteira-primeiro.js, 23/12/2026): quem está na carteira
// hoje, a busca, os dois lados da lista e o "Mostrar" dos de fora. Dados inventados.
// Rodar com: node tests/carteira-primeiro.test.mjs
import { naCarteiraHoje, bate, separar, linhasDaLista, foraAberta, guardarFora, ouvirFora } from '../assets/js/carteira-primeiro.js';

let falhas = 0;
const chk = (nome, cond, extra) => { if (!cond) falhas++; console.log((cond ? '  ✓ ' : '  ✗ ') + nome + (!cond && extra !== undefined ? ' → ' + JSON.stringify(extra) : '')); };
const HOJE = '2026-12-23';

console.log('Quem está na carteira hoje:');
const C = naCarteiraHoje([
  { cliente_id: 'a', entrada: '2024-01-01', saida: null },
  { cliente_id: 'b', entrada: '2024-01-01', saida: '2026-12-31' },
  { cliente_id: 'c', entrada: '2024-01-01', saida: '2026-12-23' },
  { cliente_id: 'd', entrada: '2024-01-01', saida: '2026-12-23T00:00:00Z' },
  { cliente_id: 'e', entrada: null, saida: null },
  { cliente_id: null, entrada: '2024-01-01', saida: null }, null,
], HOJE);
chk('com a entrada e sem a saída, ou com a saída depois de hoje', [...C].join() === 'a,b', [...C]);
chk('a saída de hoje já saiu; sem a entrada, fora', !C.has('c') && !C.has('d') && !C.has('e'));
chk('sem nada lido, ninguém', naCarteiraHoje(null, HOJE).size === 0 && naCarteiraHoje([], HOJE).size === 0);

console.log('\nA busca:');
const T = 'J. P. Conceição Móveis Ltda Móveis da Praça 11.222.333/0001-81';
chk('sem acento e sem maiúscula, do jeito que foi digitada', bate(T, 'conceicao') && bate(T, 'MÓVEIS LTDA') && bate(T, ' praca '));
chk('as palavras em qualquer ordem', bate(T, 'praça conceição') && bate(T, 'ltda conceicao'));
chk('sem os pontos e os espaços: o CNPJ e a sigla', bate(T, '11222333000181') && bate(T, '11.222.333/0001-81') && bate(T, 'jp conceicao') && bate(T, 'JPCONCEICAO'));
chk('todas as palavras têm de estar', !bate(T, 'conceição padaria') && !bate(T, 'xyz'));
chk('sem nada digitado, todos; só pontuação que não está no texto, ninguém', bate(T, '') && bate(T, '   ') && bate(null, '') && !bate('abc', '#'));

console.log('\nOs dois lados:');
const L = ['x', 'a', 'y', 'b'].map(id => ({ id, nome: 'N' + id }));
const lados = separar(L, C);
chk('cada um do seu lado, na ordem em que veio', lados.dentro.map(c => c.id).join() === 'a,b' && lados.fora.map(c => c.id).join() === 'x,y');
chk('sem a carteira lida, ou vazia, não separa', separar(L, null) === null && separar(L, new Set()) === null);

console.log('\nAs linhas da tabela:');
const linha = c => '<tr data-id="' + c.id + '"><td>' + c.nome + '</td></tr>';
const ids = h => [...h.matchAll(/data-id="(\w+)"/g)].map(m => m[1]).join();
const lista = (o = {}) => linhasDaLista({ lista: L, carteira: C, linha, colunas: 7, tudo: false, aberta: false, ...o });
let h = lista();
chk('fechada: só a carteira, com os dois títulos e quantos ficam de fora', ids(h) === 'a,b' && h.includes('<b>Na carteira hoje</b> 2') && h.includes('<b>Fora da carteira</b> 2 cadastros')
  && h.includes('aria-expanded="false"') && h.includes('>Mostrar<') && h.includes('A busca acha qualquer um deles.'), h);
h = lista({ aberta: true });
chk('aberta: os de fora embaixo', ids(h) === 'a,b,x,y' && h.includes('aria-expanded="true"') && h.includes('>Recolher<') && !h.includes('A busca acha'));
h = lista({ tudo: true });
chk('com busca ou filtro: os dois lados inteiros, sem o botão', ids(h) === 'a,b,x,y' && !h.includes('data-fora') && h.includes('<b>Fora da carteira</b> 2<'), h);
chk('o título ocupa a tabela inteira', (h.match(/colspan="7"/g) || []).length === 2);
h = lista({ lista: [L[0]] });
chk('ninguém da carteira: sem o título dela, e um cadastro no singular', !h.includes('Na carteira hoje') && h.includes('<b>Fora da carteira</b> 1 cadastro<'), h);
chk('ninguém de fora: só o título da carteira', (x => ids(x) === 'a' && !x.includes('Fora da carteira'))(lista({ lista: [L[1]] })));
chk('sem a carteira: a lista de sempre, sem títulos', [null, new Set()].every(carteira => { const x = lista({ carteira }); return ids(x) === 'x,a,y,b' && !x.includes('tab-secao'); }));
chk('a lista vazia', lista({ lista: [] }) === '' && lista({ lista: null }) === '');

console.log('\nO "Mostrar" fica guardado neste navegador:');
const guarda = new Map();
globalThis.localStorage = { getItem: k => (guarda.has(k) ? guarda.get(k) : null), setItem: (k, v) => guarda.set(k, String(v)), removeItem: k => guarda.delete(k) };
chk('começa recolhida', foraAberta() === false);
guardarFora(true); chk('mostrou, fica', foraAberta() === true);
guardarFora(false); chk('recolheu, também', foraAberta() === false && guarda.size === 0);
let desenhos = 0, foco = 0, clique;
const corpo = { addEventListener: (t, f) => { clique = f; }, querySelector: s => (s === '[data-fora]' ? { focus: () => { foco++; } } : null) };
const alvo = expandido => ({ target: { closest: s => (s === '[data-fora]' ? { getAttribute: () => expandido } : null) } });
ouvirFora(corpo, () => { desenhos++; });
clique(alvo('false'));
chk('o clique no "Mostrar" guarda, redesenha e devolve o foco', foraAberta() && desenhos === 1 && foco === 1);
clique(alvo('true'));
chk('… e o "Recolher"', !foraAberta() && desenhos === 2 && foco === 2);
clique({ target: { closest: () => null } });
chk('o clique em outro lugar não faz nada', desenhos === 2 && foco === 2);
globalThis.localStorage = { getItem() { throw new Error('bloqueado'); }, setItem() { throw new Error('bloqueado'); }, removeItem() { throw new Error('bloqueado'); } };
guardarFora(true); chk('com o navegador sem guardar nada, segue recolhida e sem erro', foraAberta() === false);

console.log(falhas ? '\n' + falhas + ' falha(s).' : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
