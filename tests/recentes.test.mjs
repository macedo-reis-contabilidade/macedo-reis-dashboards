// As telas abertas por último, como atalho (assets/js/recentes.js, 15/12/2026): o que fica guardado, as 3 linhas do card
// de um painel (as abertas por último e, pra completar, as do painel na ordem dele), a faixa do Painel central (as telas
// e as fichas abertas por último, sem completar) e o "hoje, às 14h32". Na tela, tests/harness/recentes.py.
// Rodar com: node tests/recentes.test.mjs
import { chaveDe, paginaDe, lerLista, comVisita, lerRecentes, registrar, escolher, recentesDaFaixa, textoDoQuando, registrarFicha,
  MAX_VISITAS, FICHA, MAX_FIXAS, chaveDasFixas, chaveDoItem, lerListaDeFixas, lerFixas, comFixa, alternarFixa, fixasDaFaixa, telaDaFaixa } from '../assets/js/recentes.js';
import { telasDe } from '../assets/js/modulos.js';

let falhas = 0;
const chk = (nome, cond, extra) => { if (!cond) falhas++; console.log((cond ? '  ✓ ' : '  ✗ ') + nome + (!cond && extra !== undefined ? ' → ' + JSON.stringify(extra) : '')); };
const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const ID1 = '11111111-2222-4333-8444-555555555555', ID2 = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee';
const armazem = (ini = {}) => { const m = new Map(Object.entries(ini)); return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), m }; };

console.log('A tela a partir da raiz do site:');
const R = 'https://exemplo.github.io/macedo-reis-dashboards/';
chk('a tela da raiz', paginaDe(R + 'dp-folha.html?cliente=x#y', R) === 'dp-folha.html');
chk('a tela de uma pasta', paginaDe(R + 'clientes/editar.html?id=1', R) === 'clientes/editar.html');
chk('a raiz é o Painel central', paginaDe(R, R) === 'index.html');
chk('fora do site, ou de outro endereço: nada', paginaDe('https://exemplo.github.io/outro/dp.html', R) === null && paginaDe('https://outro.com/macedo-reis-dashboards/dp.html', R) === null);
chk('o que não é tela (.js, pasta funda, letra estranha): nada', paginaDe(R + 'assets/js/x.js', R) === null && paginaDe(R + 'a/b/c.html', R) === null && paginaDe(R + 'D%C3%A9.html', R) === null);
chk('endereço que não é endereço: nada, sem erro', paginaDe('nada', R) === null && paginaDe(undefined, R) === null);

console.log('O que fica guardado:');
chk('a chave é por pessoa, sem maiúscula', chaveDe(' Fiscal@MacedoeReis.com.br ') === 'mr_recentes:fiscal@macedoereis.com.br');
chk('texto que não é a lista: vazio', igual(lerLista('{'), []) && igual(lerLista('{"p":1}'), []) && igual(lerLista(null), []));
const lida = lerLista(JSON.stringify([{ p: 'dp-folha.html', em: 5 }, { p: '../x.html', em: 4 }, { p: 'dp-ferias.html', em: 'ontem' }, { p: FICHA, id: ID1, nome: ' PADARIA <b>X</b> ', em: 3 },
  { p: FICHA, id: 'nao-e-id', nome: 'X', em: 2 }, { p: 'fiscal-destda.html', em: 1, nome: 'sobra' }, null, 'texto']));
chk('fica só o que está no formato (a tela, a hora; o id e o nome só na ficha)', igual(lida, [{ p: 'dp-folha.html', em: 5 }, { p: FICHA, em: 3, id: ID1, nome: 'PADARIA <b>X</b>' }, { p: 'fiscal-destda.html', em: 1 }]), lida);
chk(`no máximo ${MAX_VISITAS}`, lerLista(JSON.stringify(Array.from({ length: 90 }, (_, i) => ({ p: 'dp.html', em: i })))).length === MAX_VISITAS);
const l1 = comVisita([{ p: 'dp.html', em: 1 }, { p: 'dp-folha.html', em: 2 }, { p: FICHA, id: ID1, em: 3 }], { p: 'dp-folha.html', em: 9 });
chk('a visita nova vai pra cima, e a mesma tela sai de onde estava', igual(l1.map(r => r.p), ['dp-folha.html', 'dp.html', FICHA]) && l1[0].em === 9);
const l2 = comVisita(l1, { p: FICHA, id: ID2, em: 10 });
chk('outra ficha é outra visita; a mesma ficha troca de lugar', l2.length === 4 && comVisita(l2, { p: FICHA, id: ID1, em: 11 }).filter(r => r.id === ID1).length === 1);
chk('com o máximo, a mais antiga sai', comVisita([{ p: 'a.html', em: 1 }, { p: 'b.html', em: 2 }], { p: 'c.html', em: 3 }, 2).map(r => r.p).join() === 'c.html,a.html');
const st = armazem();
chk('guardar e ler, por pessoa', registrar('a@x', { p: 'dp-ferias.html', em: 7 }, st) && registrar('a@x', { p: 'dp-folha.html', em: 8 }, st)
  && igual(lerRecentes('a@x', st).map(r => r.p), ['dp-folha.html', 'dp-ferias.html']) && igual(lerRecentes('b@x', st), []));
chk('sem e-mail ou sem tela: não guarda', !registrar('', { p: 'dp.html' }, st) && !registrar('a@x', { p: 'x' }, st) && !registrar('a@x', null, st));
chk('o armazém que falha: não guarda nem lê, sem erro', !registrar('a@x', { p: 'dp.html' }, { getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); } })
  && igual(lerRecentes('a@x', { getItem() { throw new Error('x'); } }), []));
chk('a ficha sem id de verdade ou sem nome não entra', !registrarFicha('a@x', 'abc', 'X') && !registrarFicha('a@x', ID1, '  '));

console.log('As 3 linhas do card (escolher):');
const dp = telasDe('dp.html');
const ver = l => escolher(l, dp, 3).map(t => [t.href, t.quando]);
chk('sem nada aberto: as 3 primeiras do painel', igual(ver([]), [['dp-tarefas.html', null], ['dp-admissoes.html', null], ['dp-rescisoes.html', null]]));
chk('as abertas por último primeiro, depois as do painel', igual(ver([{ p: 'dp-ferias.html', em: 9 }, { p: 'fiscal-destda.html', em: 8 }, { p: 'dp-folha.html', em: 7 }]),
  [['dp-ferias.html', 9], ['dp-folha.html', 7], ['dp-tarefas.html', null]]));
chk('a tela aberta não repete com a que completa', igual(ver([{ p: 'dp-tarefas.html', em: 9 }]).map(x => x[0]), ['dp-tarefas.html', 'dp-admissoes.html', 'dp-rescisoes.html']));
chk('a ficha e o próprio painel não são linha do card', igual(ver([{ p: FICHA, id: ID1, nome: 'X', em: 9 }, { p: 'dp.html', em: 8 }]).map(x => x[0]), ['dp-tarefas.html', 'dp-admissoes.html', 'dp-rescisoes.html']));
chk('com mais de 3 abertas, as 3 mais recentes', igual(ver([{ p: 'dp-custo.html', em: 9 }, { p: 'dp-jornada.html', em: 8 }, { p: 'fator-r.html', em: 7 }, { p: 'dp-folha.html', em: 6 }]).map(x => x[0]),
  ['dp-custo.html', 'dp-jornada.html', 'fator-r.html']));
chk('o painel com menos de 3 telas: as que tem', escolher([], telasDe('integracoes.html'), 3).length === 2);
const adm = escolher([{ p: 'financeiro-boletos.html', em: 5 }], telasDe('administracao.html'), 3);
chk('na Administração, a tela do Financeiro leva o "onde"', adm[0].href === 'financeiro-boletos.html' && adm[0].painel === 'financeiro.html' && adm[0].onde === 'Financeiro'
  && adm[1].href === 'gestao.html' && adm[1].painel === 'administracao.html');

console.log('A faixa do Painel central (recentesDaFaixa):');
const lista = [{ p: 'agenda.html', em: 10 }, { p: FICHA, id: ID1, nome: 'PADARIA TESTE', em: 9 }, { p: 'dp-folha.html', em: 8 }, { p: 'integracao-dominio.html', em: 7 },
  { p: 'fiscal-destda.html', em: 6 }, { p: 'dp.html', em: 5 }, { p: 'societario-alvaras.html', em: 4 }];
const faixa = recentesDaFaixa(lista, ['setores.html', 'integracoes.html'], { fichas: true, n: 4 });
chk('as telas dos setores e das integrações e as fichas, a mais recente primeiro, até 4 (a Agenda e o painel não)', igual(faixa.map(f => f.href),
  [FICHA + '?id=' + ID1, 'dp-folha.html', 'integracao-dominio.html', 'fiscal-destda.html']), faixa);
chk('cada uma com o "onde" (o setor, a integração, a ficha) e a hora', igual(faixa.map(f => f.onde), ['Ficha', 'DP', 'Integrações', 'Fiscal']) && faixa.every(f => f.quando));
chk('sem as fichas, só as telas', recentesDaFaixa(lista, ['setores.html'], { n: 4 }).every(f => !f.ficha));
chk('a ficha sem o nome não entra', recentesDaFaixa([{ p: FICHA, id: ID1, em: 1 }], ['setores.html'], { fichas: true }).length === 0);
chk('nada aberto: vazia (a faixa não completa)', igual(recentesDaFaixa([], ['setores.html'], { fichas: true }), []));

console.log('As fixadas (20/12/2026):');
chk('a chave é por pessoa, sem maiúscula', chaveDasFixas(' Fiscal@MacedoeReis.com.br ') === 'mr_fixas:fiscal@macedoereis.com.br');
chk('o mesmo item: a tela pelo caminho, a ficha pelo id', chaveDoItem({ p: 'dp-folha.html', em: 3 }) === 'dp-folha.html' && chaveDoItem({ p: FICHA, id: ID1, nome: 'X' }) === FICHA + '?id=' + ID1 && chaveDoItem(null) === '');
const fx = lerListaDeFixas(JSON.stringify([{ p: 'dp-folha.html' }, { p: 'dp-folha.html' }, { p: '../x.html' }, { p: FICHA }, { p: FICHA, id: ID1, nome: '  PADARIA  ' },
  { p: FICHA, id: ID1, nome: 'de novo' }, { p: FICHA, id: 'nao-e-id', nome: 'X' }, { p: FICHA, id: ID2 }, { p: 'dp.html', id: ID2, nome: 'X' }, null, 7]));
chk('fica só o que está no formato, sem repetir (a ficha só com o id e o nome)', igual(fx, [{ p: 'dp-folha.html' }, { p: FICHA, id: ID1, nome: 'PADARIA' }]), fx);
chk('texto que não é a lista: vazio', igual(lerListaDeFixas('{'), []) && igual(lerListaDeFixas('{"p":"dp.html"}'), []) && igual(lerListaDeFixas(null), []));
chk(`no máximo ${MAX_FIXAS}`, lerListaDeFixas(JSON.stringify(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].map(x => ({ p: x + '.html' })))).length === MAX_FIXAS);
const c1 = comFixa([], { p: 'dp-folha.html', em: 9 });
chk('fixar: entra no fim, só com a tela', c1.fixada && !c1.cheia && igual(c1.lista, [{ p: 'dp-folha.html' }]));
const c2 = comFixa(c1.lista, { p: FICHA, id: ID1, nome: ' PADARIA ', em: 9 });
chk('a ficha entra com o id e o nome', igual(c2.lista, [{ p: 'dp-folha.html' }, { p: FICHA, id: ID1, nome: 'PADARIA' }]));
const c3 = comFixa(c2.lista, { p: 'dp-folha.html' });
chk('a que já está sai (tirar)', !c3.fixada && !c3.cheia && igual(c3.lista, [{ p: FICHA, id: ID1, nome: 'PADARIA' }]));
const cheia = Array.from({ length: MAX_FIXAS }, (_, i) => ({ p: 't' + i + '.html' }));
chk('cheia: não fixa a nova, e tira a que já está', comFixa(cheia, { p: 'outra.html' }).cheia && comFixa(cheia, { p: 'outra.html' }).lista === cheia && comFixa(cheia, { p: 't2.html' }).lista.length === MAX_FIXAS - 1);
const sf = armazem();
const a1 = alternarFixa('a@x', { p: 'dp-folha.html' }, sf), a2 = alternarFixa('a@x', { p: 'fiscal-destda.html' }, sf);
chk('fixar e ler, por pessoa', a1.ok && a1.fixada && a2.ok && igual(lerFixas('a@x', sf).map(r => r.p), ['dp-folha.html', 'fiscal-destda.html']) && igual(lerFixas('b@x', sf), []));
const a3 = alternarFixa('a@x', { p: 'dp-folha.html' }, sf);
chk('o mesmo de novo: tira', a3.ok && !a3.fixada && igual(lerFixas('a@x', sf).map(r => r.p), ['fiscal-destda.html']));
chk('sem e-mail, sem tela ou com a tela fora do formato: não guarda', !alternarFixa('', { p: 'dp.html' }, sf).ok && !alternarFixa('a@x', null, sf).ok && !alternarFixa('a@x', { p: '../x.html' }, sf).ok);
const sc = armazem({ [chaveDasFixas('a@x')]: JSON.stringify(cheia) });
const a4 = alternarFixa('a@x', { p: 'outra.html' }, sc);
chk('cheia: não guarda e diz por quê', !a4.ok && a4.cheia && lerFixas('a@x', sc).length === MAX_FIXAS);
chk('o armazém que falha: não guarda nem lê, sem erro', !alternarFixa('a@x', { p: 'dp.html' }, { getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); } }).ok
  && igual(lerFixas('a@x', { getItem() { throw new Error('x'); } }), []));
const pf = fixasDaFaixa([{ p: 'fiscal-destda.html' }, { p: 'agenda.html' }, { p: FICHA, id: ID1, nome: 'PADARIA' }, { p: 'integracao-receita.html' }], ['setores.html', 'integracoes.html'], { fichas: true });
chk('na faixa, na ordem em que entraram: as telas dos painéis dela e as fichas (a Agenda não)', igual(pf.map(f => [f.href, f.onde]),
  [['fiscal-destda.html', 'Fiscal'], [FICHA + '?id=' + ID1, 'Ficha'], ['integracao-receita.html', 'Integrações']]), pf);
chk('sem as fichas, só as telas', fixasDaFaixa([{ p: FICHA, id: ID1, nome: 'X' }, { p: 'dp-folha.html' }], ['setores.html']).map(f => f.href).join() === 'dp-folha.html');
const semFix = recentesDaFaixa([{ p: 'dp-folha.html', em: 9 }, { p: FICHA, id: ID1, nome: 'PADARIA', em: 8 }, { p: 'fiscal-destda.html', em: 7 }], ['setores.html'],
  { fichas: true, n: 4, sem: new Set(['dp-folha.html', FICHA + '?id=' + ID1]) });
chk('as recentes sem as fixadas (elas já estão na faixa)', igual(semFix.map(f => f.href), ['fiscal-destda.html']), semFix);
chk('a tela que dá pra fixar: a dos setores e das integrações', !!telaDaFaixa('financeiro-boletos.html') && !!telaDaFaixa('integracao-dominio.html') && !telaDaFaixa('agenda.html') && !telaDaFaixa('index.html') && !telaDaFaixa('x.html'));

console.log('A hora da última abertura:');
const agora = new Date(2026, 11, 15, 21, 40).getTime();
chk('hoje', textoDoQuando(new Date(2026, 11, 15, 14, 32).getTime(), agora) === 'hoje, às 14h32');
chk('ontem, com o minuto em dois dígitos', textoDoQuando(new Date(2026, 11, 14, 9, 5).getTime(), agora) === 'ontem, às 9h05');
chk('antes de ontem, com a data', textoDoQuando(new Date(2026, 11, 12, 16, 40).getTime(), agora) === 'em 12/12, às 16h40');
chk('na virada do mês, ontem é ontem', textoDoQuando(new Date(2026, 10, 30, 8, 0).getTime(), new Date(2026, 11, 1, 9, 0).getTime()) === 'ontem, às 8h00');
chk('hora que não é hora: vazio', textoDoQuando('x', agora) === '');

if (falhas) { console.log('\n' + falhas + ' falha(s)'); process.exit(1); }
console.log('\nTudo certo.');
