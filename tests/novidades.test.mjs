// As novidades da Ajuda desde a última visita (assets/js/novidades.js, 19/12/2026): a data de cada card, o ano pela
// ordem, quantas são novas pra quem entrou e a visita guardada no navegador. E a Ajuda de verdade: os cards das
// Novidades em ordem de data, todos com a data na frente e nenhum repetido (o card novo entra no topo). A tela, no
// tests/harness/novidades.py.
// Rodar com: node tests/novidades.test.mjs
import { readFileSync } from 'node:fs';
import { dataDoTitulo, comAno, titulosDaAjuda, quantasNovas, vistoDe, vistoValido, fraseDasNovas, lerVisto, gravarVisto, recadoDasNovas, CHAVE_AVISADO,
  novidadesDaAjuda, CHAVE_VISTO, DIAS_NA_PRIMEIRA } from '../assets/js/novidades.js';

const RAIZ = new URL('../', import.meta.url);
let falhas = 0;
const chk = (nome, cond, extra) => { if (!cond) falhas++; console.log((cond ? '  ✓ ' : '  ✗ ') + nome + (!cond && extra !== undefined ? ' → ' + JSON.stringify(extra) : '')); };
const dia = (a, m, d, h = 15) => new Date(a, m - 1, d, h);
const dias = l => l.map(x => x.dia);

console.log('a data do card');
chk('"19/12 · A busca" é 19 de dezembro', JSON.stringify(dataDoTitulo('19/12 · A busca')) === '{"dd":19,"mm":12}');
chk('com espaço na frente e um dígito só', JSON.stringify(dataDoTitulo('  5/1 · X')) === '{"dd":5,"mm":1}');
chk('sem a data, ou com mês que não existe: nada', dataDoTitulo('Como crio uma tarefa?') === null && dataDoTitulo('19/13 · X') === null
  && dataDoTitulo('00/12 · X') === null && dataDoTitulo(null) === null);

console.log('o ano pela ordem');
const L = comAno(['19/12 · A', '19/12 · B', '18/12 · C', '02/09 · D', '01/09 · E'], dia(2026, 12, 19));
chk('no mesmo ano, o ano de hoje', JSON.stringify(dias(L)) === JSON.stringify(['2026-12-19', '2026-12-19', '2026-12-18', '2026-09-02', '2026-09-01']), dias(L));
chk('o título sem a data', L[0].titulo === 'A' && L[3].titulo === 'D');
const V = comAno(['05/01 · Nova', '02/01 · Outra', '30/12 · Velha', '19/12 · Mais velha', '05/01 · Do ano antes'], dia(2027, 1, 6));
chk('de janeiro pra dezembro, voltando no tempo: o ano anterior', JSON.stringify(dias(V)) === JSON.stringify(['2027-01-05', '2027-01-02', '2026-12-30', '2026-12-19', '2026-01-05']), dias(V));
chk('o primeiro card de dezembro visto em janeiro é do ano anterior', comAno(['30/12 · X'], dia(2027, 1, 2))[0].dia === '2026-12-30');
chk('um card de alguns dias fora do lugar não troca o ano', JSON.stringify(dias(comAno(['13/11 · A', '19/11 · B', '12/11 · C'], dia(2026, 12, 1)))) === JSON.stringify(['2026-11-13', '2026-11-19', '2026-11-12']));
chk('o que não tem data fica de fora', comAno(['19/12 · A', 'Sem data', '18/12 · B'], dia(2026, 12, 19)).length === 2);

console.log('os títulos na página');
const HTML = '<div class="hp-sec"><h2>🆕 Novidades</h2><div class="hp-item"><div class="hp-q">19/12 · A</div><div class="hp-a">a</div></div>'
  + '\n        <div class="hp-item"><div class="hp-q">18/12 · B</div><div class="hp-a">b <div>dentro</div></div></div>\n        </div>'
  + '\n\n        <div class="hp-sec"><h2>Começando</h2><div class="hp-item"><div class="hp-q">Como entro?</div><div class="hp-a">c</div></div></div>';
chk('só os da seção das Novidades, na ordem', JSON.stringify(titulosDaAjuda(HTML)) === JSON.stringify(['19/12 · A', '18/12 · B']), titulosDaAjuda(HTML));
chk('sem a seção, nada', titulosDaAjuda('<p>oi</p>').length === 0 && titulosDaAjuda(null).length === 0);

console.log('quantas são novas');
const N = comAno(['19/12 · Z', '19/12 · A', '19/12 · B', '18/12 · C', '15/12 · D', '10/12 · E', '01/12 · F'], dia(2026, 12, 19));
chk('na primeira vez, as dos últimos ' + DIAS_NA_PRIMEIRA + ' dias', quantasNovas(N, null, dia(2026, 12, 19)) === 5, quantasNovas(N, null, dia(2026, 12, 19)));
chk('visto no mesmo dia, com 2 daquele dia: a que entrou depois no topo', quantasNovas(N, { dia: '2026-12-19', n: 2 }) === 1);
chk('visto no mesmo dia com as 3: nada', quantasNovas(N, { dia: '2026-12-19', n: 3 }) === 0);
chk('visto antes: as de depois, todas', quantasNovas(N, { dia: '2026-12-15', n: 1 }) === 4 && quantasNovas(N, { dia: '2026-12-11', n: 0 }) === 5);
chk('visto depois de todas (um card saiu): nada', quantasNovas(N, { dia: '2026-12-20', n: 1 }) === 0);
chk('o dia visto com mais cards do que há (um saiu): só as de depois', quantasNovas(N, { dia: '2026-12-18', n: 5 }) === 3);
chk('as novas são sempre as primeiras da lista', N.slice(0, quantasNovas(N, { dia: '2026-12-18', n: 1 })).every(x => x.dia >= '2026-12-18'));
chk('a lista vazia: nada', quantasNovas([], null) === 0 && quantasNovas(null, null) === 0);
chk('a visita fora do formato conta como a primeira', quantasNovas(N, { dia: 'ontem', n: 1 }, dia(2026, 12, 19)) === 5 && quantasNovas(N, { dia: '2026-12-19', n: -1 }, dia(2026, 12, 19)) === 5);
chk('o que fica guardado: o dia da mais nova e quantas dele', JSON.stringify(vistoDe(N)) === '{"dia":"2026-12-19","n":3}' && vistoDe([]) === null);
chk('a visita válida', vistoValido({ dia: '2026-12-19', n: 3 }) && !vistoValido({ dia: '2026-12-19' }) && !vistoValido({ dia: '2026-12-19', n: 1.5 }) && !vistoValido('x'));

console.log('a frase');
chk('na primeira vez', fraseDasNovas(5, null) === '5 novidades nos últimos 7 dias, marcadas com Novo.', fraseDasNovas(5, null));
chk('depois de uma visita, no singular', fraseDasNovas(1, { dia: '2026-12-19', n: 2 }) === '1 novidade desde a sua última visita, marcada com Novo.', fraseDasNovas(1, { dia: '2026-12-19', n: 2 }));
chk('sem novidade, nada', fraseDasNovas(0, null) === '');

console.log('a visita guardada no navegador');
const guardado = new Map();
const ls = { getItem: k => (guardado.has(k) ? guardado.get(k) : null), setItem: (k, v) => guardado.set(k, String(v)) };
chk('grava e lê pelo e-mail, sem maiúscula', gravarVisto('Thalia@MacedoeReis.com.br', { dia: '2026-12-19', n: 3 }, ls)
  && guardado.has(CHAVE_VISTO + 'thalia@macedoereis.com.br') && JSON.stringify(lerVisto('thalia@macedoereis.com.br', ls)) === '{"dia":"2026-12-19","n":3}');
chk('cada um a sua', lerVisto('vitoria@macedoereis.com.br', ls) === null);
guardado.set(CHAVE_VISTO + 'adaini@macedoereis.com.br', '{quebrado');
guardado.set(CHAVE_VISTO + 'diego@macedoereis.com.br', '{"dia":"<b>","n":1}');
chk('o guardado quebrado ou fora do formato é como nada', lerVisto('adaini@macedoereis.com.br', ls) === null && lerVisto('diego@macedoereis.com.br', ls) === null);
const fechado = { getItem() { throw new Error('bloqueado'); }, setItem() { throw new Error('bloqueado'); } };
chk('o navegador que não guarda: sem erro', lerVisto('a@b', fechado) === null && gravarVisto('a@b', { dia: '2026-12-19', n: 1 }, fechado) === false);
chk('não grava a visita fora do formato nem sem e-mail', !gravarVisto('a@b', { dia: 'x', n: 1 }, ls) && !gravarVisto('', { dia: '2026-12-19', n: 1 }, ls));

console.log('o recado da carinha (uma vez por leva)');
const T = comAno(['19/12 · O "digitando…" no chat da equipe', '19/12 · Outra', '18/12 · Mais uma?', '15/12 · D', '01/12 · F'], dia(2026, 12, 19));
const r1 = recadoDasNovas(T, null, null, dia(2026, 12, 19));
chk('na primeira vez: as dos últimos 7 dias e a mais recente, com o ponto', r1 && r1.k === 4
  && r1.texto === 'Entraram 4 novidades no sistema nos últimos 7 dias. A mais recente: O "digitando…" no chat da equipe.', r1);
chk('a leva contada é o dia da mais nova e quantas dele', r1 && JSON.stringify(r1.avisado) === '{"dia":"2026-12-19","n":2}');
chk('a mesma leva de novo: nada', recadoDasNovas(T, null, r1.avisado, dia(2026, 12, 19)) === null);
const r2 = recadoDasNovas(T, { dia: '2026-12-15', n: 1 }, null);
chk('depois de uma visita à Ajuda: desde a visita', r2 && r2.texto === 'Desde a sua última visita à Ajuda, entraram 3 novidades no sistema. A mais recente: O "digitando…" no chat da equipe.', r2);
const T2 = comAno(['20/12 · Card novo!', '19/12 · O "digitando…" no chat da equipe', '19/12 · Outra'], dia(2026, 12, 20));
const r3 = recadoDasNovas(T2, { dia: '2026-12-19', n: 2 }, { dia: '2026-12-19', n: 2 });
chk('um card novo depois da leva contada: no singular, sem pôr outro ponto', r3 && r3.k === 1 && r3.texto === 'Novidade no sistema: Card novo!', r3);
chk('a Ajuda vista depois da leva: nada', recadoDasNovas(T2, { dia: '2026-12-20', n: 1 }, { dia: '2026-12-19', n: 2 }) === null);
chk('a leva contada fora do formato conta como nenhuma', recadoDasNovas(T2, { dia: '2026-12-19', n: 2 }, { dia: 'x', n: 1 }) !== null);
chk('sem novidade, ou sem a lista: nada', recadoDasNovas(T, { dia: '2026-12-19', n: 2 }, null) === null && recadoDasNovas([], null, null) === null && recadoDasNovas(null, null, null) === null);
chk('a leva guardada em outra marca, no mesmo formato da visita', gravarVisto('Samuel@MacedoeReis.com.br', { dia: '2026-12-19', n: 2 }, ls, CHAVE_AVISADO)
  && guardado.has(CHAVE_AVISADO + 'samuel@macedoereis.com.br') && lerVisto('samuel@macedoereis.com.br', ls) === null
  && JSON.stringify(lerVisto('samuel@macedoereis.com.br', ls, CHAVE_AVISADO)) === '{"dia":"2026-12-19","n":2}');

console.log('o Painel lê a página da Ajuda');
let pedido = null;
const lista = await novidadesDaAjuda({ ler: async u => { pedido = u; return { ok: true, text: async () => HTML }; }, hoje: dia(2026, 12, 19) });
chk('a página da Ajuda, na raiz do site', /\/ajuda\.html$/.test(pedido) && !/assets/.test(pedido), pedido);
chk('a lista das novidades', JSON.stringify(dias(lista)) === '["2026-12-19","2026-12-18"]', lista);
chk('a página que não veio: lista vazia', (await novidadesDaAjuda({ ler: async () => ({ ok: false }) })).length === 0);

console.log('a Ajuda de verdade');
const ajuda = readFileSync(new URL('ajuda.html', RAIZ), 'utf8');
const titulos = titulosDaAjuda(ajuda);
chk('as Novidades estão lá', titulos.length > 100, titulos.length);
const semData = titulos.filter(t => !dataDoTitulo(t));
chk('todo card das Novidades começa com a data ("dd/mm · Título")', !semData.length, semData.slice(0, 5));
const reais = comAno(titulos);
const fora = reais.map((x, i) => i && x.dia > reais[i - 1].dia ? `${titulos[i]} (depois de ${titulos[i - 1]})` : null).filter(Boolean);
chk('em ordem de data, a mais nova primeiro: o card novo entra no topo', !fora.length, fora.slice(0, 5));
const vistos = new Set(), repetidos = [];
for (const t of titulos) { if (vistos.has(t)) repetidos.push(t); vistos.add(t); }
chk('nenhum card repetido', !repetidos.length, repetidos.slice(0, 5));

console.log(falhas ? `\n${falhas} falha(s).` : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
