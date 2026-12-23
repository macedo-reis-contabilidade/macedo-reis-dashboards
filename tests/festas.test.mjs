// As datas de festa (assets/js/festas.js): os dias em que o Painel e a carinha do assistente entram no clima, e só eles.
// Rodar com: node tests/festas.test.mjs
import { festaDoDia } from '../assets/js/festas.js';

let falhas = 0;
const chk = (nome, cond, extra) => { if (!cond) falhas++; console.log((cond ? '  ✓ ' : '  ✗ ') + nome + (!cond && extra !== undefined ? ' → ' + JSON.stringify(extra) : '')); };
const em = (a, m, d) => festaDoDia(new Date(a, m - 1, d, 9, 0));

chk('o Natal: de 22 a 26/12', [22, 23, 24, 25, 26].every(d => em(2026, 12, d) && em(2026, 12, d).chave === 'natal' && em(2026, 12, d).frase === 'Feliz Natal!'));
chk('fora dele, nada', em(2026, 12, 21) === null && em(2026, 12, 27) === null && em(2026, 12, 28) === null && em(2026, 11, 24) === null);
chk('a virada: antes, o ano que vem', em(2026, 12, 29).frase === 'Feliz 2027!' && em(2026, 12, 31).frase === 'Feliz 2027!' && em(2026, 12, 31).chave === 'ano-novo');
chk('depois, o ano que começou, na primeira semana', em(2027, 1, 4).frase === 'Feliz 2027!' && em(2027, 1, 8).frase === 'Feliz 2027!' && em(2027, 1, 9) === null);
chk('nos outros anos também', em(2027, 12, 24).frase === 'Feliz Natal!' && em(2027, 12, 30).frase === 'Feliz 2028!');
{
  const dias = Array.from({ length: 365 }, (_, i) => festaDoDia(new Date(2027, 0, 1 + i, 12))).filter(Boolean).length;
  chk('no ano inteiro, 16 dias', dias === 16, dias);
}
console.log(falhas ? '\n' + falhas + ' falha(s).' : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
