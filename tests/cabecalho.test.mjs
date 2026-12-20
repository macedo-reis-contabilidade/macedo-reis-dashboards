// O cabeçalho mais baixo (assets/js/cabecalho.js, 20/12/2026): a contagem dos dias diferentes em que cada tela foi
// aberta, o que está guardado conferido item a item, o limite das telas guardadas, quando a descrição recolhe e o
// localStorage que falha (a descrição fica à vista).
// Rodar com: node tests/cabecalho.test.mjs
import { DIAS_COM_DESCRICAO, MAX_TELAS, chaveDe, diaLocal, lerMapa, comVisita, recolhe, visitaDeHoje, descricaoDo } from '../assets/js/cabecalho.js';

let falhas = 0;
const chk = (nome, cond, extra) => { if (!cond) falhas++; console.log((cond ? '  ✓ ' : '  ✗ ') + nome + (!cond && extra !== undefined ? ' → ' + JSON.stringify(extra) : '')); };

// um localStorage de mentira (e um que recusa)
const armazem = () => { const m = new Map(); return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), _m: m }; };
const recusa = { getItem: () => { throw new Error('bloqueado'); }, setItem: () => { throw new Error('bloqueado'); } };
const cheio = { getItem: () => null, setItem: () => { throw new Error('QuotaExceededError'); } };

console.log('O básico:');
chk('três dias com a descrição aberta', DIAS_COM_DESCRICAO === 3);
chk('a chave é por pessoa, sem maiúscula nem espaço', chaveDe(' Thalia@MacedoeReis.com.br ') === 'mr_cabecalho:thalia@macedoereis.com.br');
chk('o dia de hoje no relógio do computador', diaLocal(new Date(2026, 11, 20, 23, 59)) === '2026-12-20' && diaLocal(new Date(2027, 0, 3, 0, 1)) === '2027-01-03');
chk('recolhe a partir do quarto dia', !recolhe(1) && !recolhe(3) && recolhe(4) && recolhe(40) && !recolhe(undefined));

console.log('\nO que está guardado:');
{
  const m = lerMapa(JSON.stringify({
    'financeiro-boletos.html': { d: 2, u: '2026-12-19' },
    'clientes/editar.html': { d: 5, u: '2026-12-01' },
    '../fora.html': { d: 1, u: '2026-12-01' },           // fora do site
    'agenda.html': { d: 0, u: '2026-12-01' },             // dia zero
    'dp.html': { d: 2.5, u: '2026-12-01' },               // não é inteiro
    'fiscal.html': { d: 2, u: '20/12/2026' },             // a data fora do formato
    'gestao.html': 'x',
  }));
  chk('fica só o que está no formato', Object.keys(m).join() === 'financeiro-boletos.html,clientes/editar.html' && m['clientes/editar.html'].d === 5, m);
  chk('o texto quebrado, a lista e o nulo viram vazio', Object.keys(lerMapa('{x')).length === 0 && Object.keys(lerMapa('[1,2]')).length === 0 && Object.keys(lerMapa(null)).length === 0);
}

console.log('\nA contagem dos dias:');
{
  let r = comVisita({}, 'financeiro-boletos.html', '2026-12-18');
  chk('a primeira vez é o dia 1', r.dias === 1 && r.mapa['financeiro-boletos.html'].u === '2026-12-18', r);
  const antes = r.mapa;
  r = comVisita(antes, 'financeiro-boletos.html', '2026-12-18');
  chk('a mesma tela no mesmo dia não conta de novo', r.dias === 1, r);
  chk('o mapa de entrada fica como estava', antes['financeiro-boletos.html'].d === 1 && r.mapa !== antes);
  r = comVisita(r.mapa, 'financeiro-boletos.html', '2026-12-21');
  r = comVisita(r.mapa, 'financeiro-boletos.html', '2026-12-22');
  chk('dias diferentes contam, mesmo com o fim de semana no meio', r.dias === 3 && !recolhe(r.dias), r);
  r = comVisita(r.mapa, 'financeiro-boletos.html', '2026-12-23');
  chk('no quarto dia, recolhe', r.dias === 4 && recolhe(r.dias), r);
  r = comVisita(r.mapa, 'fiscal-destda.html', '2026-12-23');
  chk('cada tela conta a sua', r.dias === 1 && r.mapa['financeiro-boletos.html'].d === 4, r);
}
{
  let mapa = {};
  for (let i = 0; i < MAX_TELAS; i++) mapa['t' + i + '.html'] = { d: 1, u: '2026-11-' + String(1 + (i % 28)).padStart(2, '0') };
  const r = comVisita(mapa, 'nova.html', '2026-12-20');
  chk('passou do limite: sai a mais antiga, a de hoje fica', Object.keys(r.mapa).length === MAX_TELAS && r.mapa['nova.html'] && !r.mapa['t0.html'], Object.keys(r.mapa).length);
}

console.log('\nA visita de hoje, no localStorage:');
{
  const st = armazem();
  const eu = 'adaini@macedoereis.com.br';
  const dias = ['2026-12-14', '2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17'];
  const r = dias.map(d => visitaDeHoje(eu, 'contabil-controle.html', d, st));
  chk('1, 1, 2, 3: aberta; no 4º dia, recolhe', r.map(x => x.dias).join() === '1,1,2,3,4' && r.map(x => x.recolhe).join() === 'false,false,false,false,true', r);
  chk('guardado na chave da pessoa', JSON.parse(st.getItem(chaveDe(eu)))['contabil-controle.html'].d === 4);
  chk('outra pessoa no mesmo navegador começa do zero', visitaDeHoje('thalia@macedoereis.com.br', 'contabil-controle.html', '2026-12-17', st).dias === 1);
  chk('o localStorage que recusa: a descrição fica à vista', visitaDeHoje(eu, 'x.html', '2026-12-17', recusa).recolhe === false);
  chk('o localStorage cheio, que não grava: também', visitaDeHoje(eu, 'x.html', '2026-12-17', cheio).recolhe === false);
  chk('sem localStorage, sem e-mail ou fora do site: nada', !visitaDeHoje(eu, 'x.html', '2026-12-17', null).recolhe && !visitaDeHoje('', 'x.html', '2026-12-17', st).recolhe && !visitaDeHoje(eu, null, '2026-12-17', st).recolhe);
  st.setItem(chaveDe(eu), '{quebrado');
  chk('o guardado quebrado recomeça a conta', visitaDeHoje(eu, 'contabil-controle.html', '2026-12-18', st).dias === 1);
}

console.log('\nA descrição de um cabeçalho:');
{
  // um DOM mínimo: o <h1> e o irmão dele
  const el = (tag, extra = {}) => ({ tagName: tag, id: '', textContent: '', ...extra });
  const cab = (irmao) => ({ querySelector: q => (q === 'h1' ? el('H1', { nextElementSibling: irmao }) : null) });
  chk('o <p> com texto logo depois do <h1>', !!descricaoDo(cab(el('P', { textContent: 'Os boletos de cada mês.' }))));
  chk('o <p> com id fica (a tela escreve nele)', descricaoDo(cab(el('P', { id: 'rtSub', textContent: 'Caso aberto' }))) === null);
  chk('o <p> vazio fica', descricaoDo(cab(el('P', { textContent: '   ' }))) === null);
  chk('outra coisa depois do <h1> fica', descricaoDo(cab(el('DIV', { textContent: 'x' }))) === null);
  chk('sem cabeçalho, nada', descricaoDo(null) === null);
}

if (falhas) { console.log('\n' + falhas + ' falha(s)'); process.exit(1); }
console.log('\nTudo certo.');
