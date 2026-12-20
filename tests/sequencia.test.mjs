// A sequência de dias zerados (assets/js/sequencia.js, 20/12/2026): o dia em Brasília da conclusão, os dias com tarefa
// da pessoa (zerado ou não), a sequência (o dia sem tarefa não conta nem quebra; hoje só soma zerado), o recorde da
// janela, os textos da Agenda e do Painel e a leitura do banco (o filtro pelo nome, os lotes de mil, o erro que vira null).
// As tarefas são inventadas.
// Rodar com: node tests/sequencia.test.mjs
import { DIAS_LIDOS, NO_PAINEL, diaEmBrasilia, somarDias, diasComTarefa, sequenciaDeDias, textoDaSequencia, chipDaSequencia, lerSequencia } from '../assets/js/sequencia.js';

let falhas = 0;
const chk = (nome, cond, extra) => { if (!cond) falhas++; console.log((cond ? '  ✓ ' : '  ✗ ') + nome + (!cond && extra !== undefined ? ' → ' + JSON.stringify(extra) : '')); };
const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// uma tarefa: o prazo, de quem é e, concluída, a hora da conclusão (em Brasília, com o fuso escrito)
let seq = 0;
const T = (prazo, resp, feita) => ({ id: 'x' + (++seq), prazo, responsavel: resp, status: feita ? 'concluida' : 'pendente', concluida_em: feita || null });
const as = (dia, hora = '15:00') => dia + 'T' + hora + ':00-03:00';
const HOJE = '2026-12-18';   // uma sexta

console.log('O dia em Brasília:');
chk('às 23h30 de Brasília ainda é o mesmo dia (no banco, 02h30 do dia seguinte em UTC)', diaEmBrasilia('2026-12-18T02:30:00Z') === '2026-12-17', diaEmBrasilia('2026-12-18T02:30:00Z'));
chk('à meia-noite de Brasília já é o dia seguinte', diaEmBrasilia('2026-12-18T03:00:00Z') === '2026-12-18' && diaEmBrasilia('2026-12-18T00:00:00-03:00') === '2026-12-18');
chk('com o fuso de Brasília escrito, o dia escrito', diaEmBrasilia('2026-12-17T23:59:00-03:00') === '2026-12-17');
chk('vazio, nulo e lixo: null', diaEmBrasilia(null) === null && diaEmBrasilia('') === null && diaEmBrasilia('ontem') === null);
chk('somar dias atravessa o mês e o ano', somarDias('2026-12-30', 3) === '2027-01-02' && somarDias('2026-03-01', -1) === '2026-02-28' && somarDias('2026-12-18', -DIAS_LIDOS) === '2026-08-20');
chk('somar dias com data que não é data: null', somarDias('x', 1) === null);

console.log('Os dias com tarefa:');
{
  const ts = [
    T('2026-12-14', 'Thalia', as('2026-12-14')),                    // segunda: feita no dia
    T('2026-12-14', 'Thalia', as('2026-12-13')),                    // feita antes do dia: vale
    T('2026-12-15', 'Thalia', as('2026-12-16')),                    // terça: feita só no dia seguinte, quebra
    T('2026-12-16', 'Thalia', null),                                // quarta: ficou aberta, quebra
    T('2026-12-17', 'thalia ', as('2026-12-17', '23:59')),          // quinta: o nome sem maiúscula; 23h59 ainda vale
    T('2026-12-17', 'Vitória', null),                               // de outra pessoa: não conta
    T('2026-12-18', 'Thalia', null),                                // hoje: fica de fora dos dias que passaram
    T(null, 'Thalia', null),                                        // sem prazo: fora
    { ...T('2026-12-11', 'Thalia', null), status: 'concluida' },    // concluída sem a hora: não dá pra dizer que foi no dia
  ];
  const d = diasComTarefa(ts, { pessoa: 'Thalia', ate: HOJE });
  chk('um item por dia com tarefa dela, do mais antigo ao mais novo, sem hoje', igual(d.map(x => x.dia), ['2026-12-11', '2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17']), d);
  chk('o dia com tudo feito até o fim dele é zerado (a feita antes do dia também)', d[1].zerado && d[1].total === 2 && d[4].zerado && d[4].total === 1, d);
  chk('a feita só no dia seguinte e a aberta quebram', !d[2].zerado && !d[3].zerado);
  chk('a concluída sem a hora não prova o dia', !d[0].zerado);
  chk('"Ambos" é dos sócios', diasComTarefa([T('2026-12-17', 'Ambos', null)], { pessoa: 'Diego', ate: HOJE }).length === 1 && diasComTarefa([T('2026-12-17', 'Ambos', null)], { pessoa: 'Thalia', ate: HOJE }).length === 0);
  chk('sem tarefas e sem pessoa: nada', diasComTarefa([], { pessoa: 'Thalia', ate: HOJE }).length === 0 && diasComTarefa(ts, { pessoa: '', ate: HOJE }).length === 0 && diasComTarefa(null, {}).length === 0);
}

console.log('A sequência:');
{
  // seg 30/11 aberta (quebra) · ter 01 a sex 04 zerados · fim de semana sem nada · seg 07 a sex 11 zerados, menos qua 09 sem tarefa
  // · sáb 12 com uma feita no dia (conta) · seg 14 aberta (quebra) · ter 15 a qui 17 zerados
  const ts = [
    T('2026-11-30', 'Samuel', null),
    ...['01', '02', '03', '04'].map(d => T('2026-12-' + d, 'Samuel', as('2026-12-' + d))),
    ...['07', '08', '10', '11', '12'].map(d => T('2026-12-' + d, 'Ambos', as('2026-12-' + d, '09:30'))),
    T('2026-12-14', 'Samuel', null),
    ...['15', '16', '17'].map(d => T('2026-12-' + d, 'Samuel', as('2026-12-' + d))),
    T('2026-12-16', 'Thalia', null),   // a aberta de outra pessoa não quebra a dele
  ];
  const s = sequenciaDeDias({ tarefas: ts, pessoa: 'Samuel', hoje: HOJE, hojeTotal: 3, hojeZerado: false });
  chk('3 dias seguidos (15, 16 e 17), desde 15/12, e hoje ainda falta', s.dias === 3 && s.desde === '2026-12-15' && !s.hojeConta && s.hojeFalta, s);
  chk('o recorde da janela: os 9 dias de 01 a 12/12 (o fim de semana e o dia sem tarefa não quebram; o sábado com tarefa conta)', s.recorde === 9, s);
  const z = sequenciaDeDias({ tarefas: ts, pessoa: 'Samuel', hoje: HOJE, hojeTotal: 3, hojeZerado: true });
  chk('hoje zerado soma 1', z.dias === 4 && z.hojeConta && !z.hojeFalta && z.desde === '2026-12-15', z);
  const livre = sequenciaDeDias({ tarefas: ts, pessoa: 'Samuel', hoje: HOJE, hojeTotal: 0, hojeZerado: true });
  chk('hoje sem nada marcado não soma nem falta', livre.dias === 3 && !livre.hojeConta && !livre.hojeFalta, livre);
  const quebrada = sequenciaDeDias({ tarefas: [...ts, T('2026-12-17', 'Ambos', null)], pessoa: 'Samuel', hoje: HOJE, hojeTotal: 2 });
  chk('uma aberta ontem: a sequência é zero, e o recorde fica', quebrada.dias === 0 && quebrada.desde === null && quebrada.recorde === 9, quebrada);
  const so = sequenciaDeDias({ tarefas: [T('2026-12-17', 'Samuel', null)], pessoa: 'Samuel', hoje: HOJE, hojeTotal: 1, hojeZerado: true });
  chk('zerado só hoje, depois de um dia quebrado: 1 dia, desde hoje', so.dias === 1 && so.desde === HOJE && so.recorde === 1, so);
  const nada = sequenciaDeDias({ tarefas: [], pessoa: 'Samuel', hoje: HOJE });
  chk('sem nada lido: zero, sem recorde', nada.dias === 0 && nada.recorde === 0 && !nada.hojeConta && !nada.hojeFalta, nada);
  const novo = sequenciaDeDias({ tarefas: ts.filter(t => t.prazo >= '2026-12-07'), pessoa: 'Samuel', hoje: HOJE, hojeTotal: 1, hojeZerado: true });
  chk('o recorde nunca é menor que a sequência de agora', novo.recorde >= novo.dias, novo);
}

console.log('Os textos da Agenda:');
{
  const t = textoDaSequencia({ dias: 3, desde: '2026-12-15', recorde: 9, hojeConta: false, hojeFalta: true });
  chk('3 dias: o número, "dias zerados seguidos", o que falta pra 4 e o recorde', t.n === 3 && t.titulo === 'dias zerados seguidos' && t.detalhe === 'Zere hoje e são 4. Seu recorde recente: 9 dias.' && t.on, t);
  chk('o rótulo pra quem não vê a tela, com o desde', t.rotulo === '3 dias zerados seguidos, desde 15/12. Zere hoje e são 4. Seu recorde recente: 9 dias.', t.rotulo);
  const um = textoDaSequencia({ dias: 1, desde: HOJE, recorde: 1, hojeConta: true, hojeFalta: false });
  chk('1 dia, hoje: "dia zerado" e "Hoje entrou na conta.", sem recorde de 1', um.titulo === 'dia zerado' && um.detalhe === 'Hoje entrou na conta.', um);
  const rec = textoDaSequencia({ dias: 9, desde: '2026-12-01', recorde: 9, hojeConta: true, hojeFalta: false });
  chk('bateu o recorde hoje (3 dias ou mais): diz', rec.detalhe === 'Hoje entrou na conta: é o seu recorde recente!', rec);
  const dois = textoDaSequencia({ dias: 2, desde: '2026-12-17', recorde: 2, hojeConta: true, hojeFalta: false });
  chk('com 2, igualar o recorde não vira festa', dois.detalhe === 'Hoje entrou na conta.', dois);
  const domingo = textoDaSequencia({ dias: 5, desde: '2026-12-14', recorde: 5, hojeConta: false, hojeFalta: false });
  chk('hoje sem nada marcado: só o número, sem "zere hoje"', domingo.detalhe === '' && domingo.rotulo === '5 dias zerados seguidos, desde 14/12.', domingo);
  const zero = textoDaSequencia({ dias: 0, desde: null, recorde: 12, hojeConta: false, hojeFalta: true });
  chk('zero com o dia de hoje por fazer: o convite e o recorde', !zero.on && zero.titulo === 'Comece uma sequência' && zero.detalhe === 'Zere o dia de hoje e ela começa. Seu recorde recente: 12 dias.', zero);
  const zeroLivre = textoDaSequencia({ dias: 0, desde: null, recorde: 0, hojeConta: false, hojeFalta: false });
  chk('zero sem nada hoje e sem recorde', zeroLivre.detalhe === 'Ela começa no próximo dia que você zerar.', zeroLivre);
  const outra = textoDaSequencia({ dias: 4, desde: '2026-12-14', recorde: 6, hojeConta: false, hojeFalta: true }, { eu: false });
  chk('de outra pessoa: sem "zere" e sem "seu"', outra.detalhe === 'Zerando hoje, são 5. Recorde recente: 6 dias.', outra);
  const outraZero = textoDaSequencia({ dias: 0, desde: null, recorde: 0, hojeConta: false, hojeFalta: true }, { eu: false });
  chk('de outra pessoa, zero: "Sem sequência agora", sem convite', outraZero.titulo === 'Sem sequência agora' && outraZero.detalhe === '', outraZero);
  chk('sem a sequência (a leitura que falhou): nada', textoDaSequencia(null) === null);
}

console.log('O número do Painel:');
{
  chk('a partir de ' + NO_PAINEL + ' dias', chipDaSequencia({ dias: 1, desde: HOJE, recorde: 3, hojeConta: true }) === null && chipDaSequencia({ dias: 0, recorde: 9 }) === null && chipDaSequencia(null) === null);
  const c = chipDaSequencia({ dias: 6, desde: '2026-12-10', recorde: 12, hojeConta: false, hojeFalta: true });
  chk('6 dias: o número, o texto e o porquê no title', c.n === 6 && c.varios === 'dias zerados seguidos' && c.title === 'Desde 10/12. Zere hoje e são 7. Seu recorde recente: 12 dias.', c);
  const h = chipDaSequencia({ dias: 7, desde: '2026-12-10', recorde: 7, hojeConta: true, hojeFalta: false });
  chk('com hoje na conta, sem recorde maior', h.title === 'Desde 10/12. Hoje já entrou na conta.', h);
}

console.log('A leitura:');
// um banco de mentira: guarda o pedido (as colunas, os filtros, a ordem e o pedaço) e devolve as linhas do pedaço
function banco(linhas, { erro = null, semLotes = false } = {}) {
  const pedidos = [];
  const b = {
    pedidos,
    from(tabela) {
      const p = { tabela, filtros: [], ordem: [], range: null };
      pedidos.push(p);
      const q = {
        select(c) { p.select = c; return q; },
        gte(c, v) { p.filtros.push(['gte', c, v]); return q; },
        lte(c, v) { p.filtros.push(['lte', c, v]); return q; },
        ilike(c, v) { p.filtros.push(['ilike', c, v]); return q; },
        or(e) { p.filtros.push(['or', e]); return q; },
        order(c) { p.ordem.push(c); return q; },
        range(i, f) { p.range = [i, f]; return q; },
        then(res, rej) {
          if (erro) return Promise.resolve({ data: null, error: erro }).then(res, rej);
          const [i, f] = p.range || [0, 999];
          return Promise.resolve({ data: linhas.slice(i, Math.min(f + 1, i + 1000)), error: null }).then(res, rej);
        },
      };
      return q;
    },
  };
  if (!semLotes) b.todasLinhas = async montar => { const tudo = []; for (let i = 0; ; i += 1000) { const { data, error } = await montar().range(i, i + 999); if (error) return { data: tudo, error }; tudo.push(...data); if (data.length < 1000) return { data: tudo, error: null }; } };
  return b;
}
{
  const muitas = Array.from({ length: 2300 }, (_, i) => T(somarDias(HOJE, -1 - (i % 100)), i % 7 ? 'Vitória' : 'Vitoria', as(somarDias(HOJE, -1 - (i % 100)))));
  const b = banco([...muitas, T('2026-12-17', 'Thalia', null)]);
  const ts = await lerSequencia(b, { pessoa: 'Vitória', hoje: HOJE });
  chk('lê tudo, de mil em mil (3 lotes), e fica só com as da pessoa', ts.length === 2300 && b.pedidos.length === 3 && igual(b.pedidos[2].range, [2000, 2999]), { n: ts && ts.length, lotes: b.pedidos.length });
  const p = b.pedidos[0];
  chk('só as colunas da conta, da janela até hoje', p.tabela === 'tarefas' && p.select === 'id, prazo, status, concluida_em, responsavel'
    && igual(p.filtros.slice(0, 2), [['gte', 'prazo', somarDias(HOJE, -DIAS_LIDOS)], ['lte', 'prazo', HOJE]]), p);
  chk('o nome com a letra acentuada como "_" (Vit_ria pega Vitória e Vitoria), em ordem estável', igual(p.filtros[2], ['ilike', 'responsavel', 'Vit_ria']) && igual(p.ordem, ['prazo', 'id']), p);
}
{
  const b = banco([T('2026-12-17', 'Ambos', as('2026-12-17')), T('2026-12-17', 'Samuel', as('2026-12-17')), T('2026-12-16', 'Diego', null)]);
  const ts = await lerSequencia(b, { pessoa: 'Samuel', hoje: HOJE });
  chk('os sócios levam o "Ambos" no filtro, e a conta confere de novo (a do Diego sai)', igual(b.pedidos[0].filtros[2], ['or', 'responsavel.ilike.Samuel,responsavel.ilike.ambos']) && ts.length === 2, { f: b.pedidos[0].filtros, n: ts && ts.length });
}
{
  const b = banco([T('2026-12-17', 'Thalia', null)], { semLotes: true });
  chk('sem o todasLinhas, uma leitura só', (await lerSequencia(b, { pessoa: 'Thalia', hoje: HOJE })).length === 1 && b.pedidos.length === 1);
}
chk('erro na leitura: null (a tela não mostra a sequência)', await lerSequencia(banco([], { erro: { message: 'x' } }), { pessoa: 'Thalia', hoje: HOJE }) === null);
chk('a leitura que estoura: null', await lerSequencia({ from() { throw new Error('fora do ar'); } }, { pessoa: 'Thalia', hoje: HOJE }) === null);
{
  const b = banco([]);
  chk('sem pessoa ou sem o dia: null, sem pedir nada ao banco', await lerSequencia(b, { pessoa: null, hoje: HOJE }) === null && await lerSequencia(b, { pessoa: 'Thalia' }) === null && b.pedidos.length === 0);
}

if (falhas) { console.log('\n' + falhas + ' falha(s)'); process.exit(1); }
console.log('\nTudo certo.');
