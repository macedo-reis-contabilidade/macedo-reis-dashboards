// O link da rotina (assets/js/rotina-link.js, 01/12/2026): a tela onde a rotina se faz, que a Agenda e as telas de
// tarefas mostram com o "Abrir". Confere o que vira link, o que a pessoa pode gravar e que a tela nunca aceita o que o
// banco recusa (a check da migração rotinas_link).
// Rodar com: node tests/rotina-link.test.mjs
import { linkDaRotina, linkDeFora, linkParaGravar, LINK_INVALIDO, LINK_MAX } from '../assets/js/rotina-link.js';

let falhas = 0;
const chk = (nome, cond, extra) => { if (!cond) falhas++; console.log((cond ? '  ✓ ' : '  ✗ ') + nome + (!cond && extra !== undefined ? ' → ' + extra : '')); };
const igual = (nome, obtido, esperado) => chk(nome, JSON.stringify(obtido) === JSON.stringify(esperado), JSON.stringify(obtido) + ' (esperado ' + JSON.stringify(esperado) + ')');

// a check do banco (migração rotinas_link), com o [^[:space:]] do Postgres como \S
const DO_BANCO = s => s.length <= 300 && /^(https:\/\/\S+|[a-z0-9][a-z0-9/_-]*\.html([?#]\S*)?)$/.test(s);

console.log('O que vira link:');
igual('a tela da Carteira', linkDaRotina('comercial-carteira.html'), 'comercial-carteira.html');
igual('com espaço em volta, sem ele', linkDaRotina('  financeiro-boletos.html '), 'financeiro-boletos.html');
igual('tela numa pasta, com o endereço e a âncora', linkDaRotina('clientes/index.html?aba=carteira#lista'), 'clientes/index.html?aba=carteira#lista');
igual('a mesma tela com um mês', linkDaRotina('financeiro-boletos.html?competencia=2026-11'), 'financeiro-boletos.html?competencia=2026-11');
igual('um endereço https', linkDaRotina('https://app.contaazul.com/#/vendas'), 'https://app.contaazul.com/#/vendas');
chk('https é de fora; a tela do sistema, não', linkDeFora('https://app.contaazul.com/') && !linkDeFora('comercial-carteira.html'));

console.log('O que não vira link:');
const RUINS = ['', '   ', null, undefined, 'javascript:alert(1)', 'JAVASCRIPT:alert(1)', 'data:text/html,oi', 'http://exemplo.com/a.html',
  'HTTPS://exemplo.com', 'https://', 'https://usuario:senha@exemplo.com/', '//exemplo.com/a.html', '../index.html', 'a/../b.html',
  './index.html', '/index.html', 'Comercial.html', 'comercial carteira.html', 'comercial-carteira', 'comercial-carteira.htm',
  'a//b.html', 'a.html?x=<b>', 'a.html?x="1"', "a.html?x='1'", 'a.html#\u0000', 'https://exemplo.com/ x', 'mailto:a@b.com',
  'a.html' + '?x=' + 'y'.repeat(LINK_MAX)];
const passaram = RUINS.filter(u => linkDaRotina(u) !== '');
chk('nada da lista de ruins vira link', !passaram.length, JSON.stringify(passaram));

console.log('A tela nunca aceita o que o banco recusa:');
const CASOS = [...RUINS.filter(x => typeof x === 'string'), 'comercial-carteira.html', 'clientes/editar.html?id=1', 'https://a.b/c?d=e#f',
  'index.html#', 'index.html?', 'a-b_c/d.html?x=1&y=2#z', 'https://exemplo.com/caminho com espaço'];
const letras = 'aA0/_-.?#=&:%~+,@ <>"\'\\';
for (let i = 0; i < 4000; i++) {   // e uns endereços aleatórios, de 1 a 20 caracteres
  let s = Math.random() < 0.5 ? '' : (Math.random() < 0.5 ? 'https://' : 'tela');
  const n = 1 + Math.floor(Math.random() * 20);
  for (let k = 0; k < n; k++) s += letras[Math.floor(Math.random() * letras.length)];
  if (Math.random() < 0.5) s += '.html';
  CASOS.push(s);
}
const furo = CASOS.filter(u => { const l = linkDaRotina(u); return l && !DO_BANCO(l); });
chk(`dos ${CASOS.length} endereços, todo link aceito passa na check do banco`, !furo.length, JSON.stringify(furo.slice(0, 5)));

console.log('O que gravar:');
const BASE = 'https://exemplo.github.io/sistema/agenda.html?dia=2026-12-01';
igual('vazio tira o link', linkParaGravar('  ', BASE), { link: null });
igual('o caminho da tela fica como está', linkParaGravar('comercial-carteira.html', BASE), { link: 'comercial-carteira.html' });
igual('o endereço inteiro de uma tela do sistema vira o caminho dela', linkParaGravar('https://exemplo.github.io/sistema/comercial-carteira.html', BASE), { link: 'comercial-carteira.html' });
igual('…com o endereço, a âncora e a pasta', linkParaGravar('https://exemplo.github.io/sistema/clientes/index.html?x=1#y', BASE), { link: 'clientes/index.html?x=1#y' });
igual('o endereço do sistema em http também', linkParaGravar('http://exemplo.github.io/sistema/financeiro-boletos.html', 'http://exemplo.github.io/sistema/agenda.html'), { link: 'financeiro-boletos.html' });
igual('a raiz do sistema é o Painel', linkParaGravar('https://exemplo.github.io/sistema/', BASE), { link: 'index.html' });
igual('a pasta de uma tela sem a tela não vira link', linkParaGravar('https://exemplo.github.io/sistema/clientes/', BASE), { erro: LINK_INVALIDO });
igual('outro site em https fica como está', linkParaGravar('https://app.contaazul.com/#/vendas', BASE), { link: 'https://app.contaazul.com/#/vendas' });
igual('outro site em http é recusado', linkParaGravar('http://exemplo.com/', BASE), { erro: LINK_INVALIDO });
igual('o mesmo endereço sem a pasta do sistema fica de fora', linkParaGravar('https://exemplo.github.io/outro/a.html', BASE), { link: 'https://exemplo.github.io/outro/a.html' });
igual('javascript: recusado', linkParaGravar('javascript:alert(1)', BASE), { erro: LINK_INVALIDO });
igual('sem a base, o endereço inteiro do sistema fica como https', linkParaGravar('https://exemplo.github.io/sistema/comercial-carteira.html'), { link: 'https://exemplo.github.io/sistema/comercial-carteira.html' });

console.log(falhas ? `\n${falhas} falha(s)` : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
