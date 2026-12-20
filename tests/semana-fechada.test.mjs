// A semana fechada (assets/js/semana-fechada.js, 20/12/2026): o momento da semana em Brasília (de sexta às 15h a domingo,
// "fechando"; na segunda, "fechada"), a chave do "já mostrei", os textos e a leitura (as contagens da pessoa, da semana de
// antes e do escritório, pelo instante da conclusão em Brasília, e os dias zerados pela regra da sequência), com o erro
// que vira null. As tarefas são inventadas.
// Rodar com: node tests/semana-fechada.test.mjs
import { HORA_DA_SEXTA, EMAIL_DO_ESCRITORIO, momentoDaSemana, chaveDaSemana, diasZerados, textoDaSemanaFechada, lerSemanaFechada }
  from '../assets/js/semana-fechada.js';

let falhas = 0;
const chk = (nome, cond, extra) => { if (!cond) falhas++; console.log((cond ? '  ✓ ' : '  ✗ ') + nome + (!cond && extra !== undefined ? ' → ' + JSON.stringify(extra) : '')); };
const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);

console.log('O momento da semana (em Brasília):');
chk('a hora da sexta é 15h', HORA_DA_SEXTA === 15);
chk('sexta 14h59: ainda não', momentoDaSemana(new Date('2026-12-18T17:59:00Z')) === null);
chk('sexta 15h00: a semana fechando, desde a segunda 14/12, com o "bom fim de semana"',
  igual(momentoDaSemana(new Date('2026-12-18T18:00:00Z')), { tipo: 'fechando', segunda: '2026-12-14', hoje: '2026-12-18', sexta: true }), momentoDaSemana(new Date('2026-12-18T18:00:00Z')));
chk('sábado: fechando, sem ser sexta', igual(momentoDaSemana(new Date('2026-12-19T13:00:00Z')), { tipo: 'fechando', segunda: '2026-12-14', hoje: '2026-12-19', sexta: false }));
chk('domingo 23h59 em Brasília (02h59 de segunda em Londres): ainda o domingo',
  igual(momentoDaSemana(new Date('2026-12-21T02:59:00Z')), { tipo: 'fechando', segunda: '2026-12-14', hoje: '2026-12-20', sexta: false }));
chk('segunda 00h00: a semana que fechou é a de 14/12', igual(momentoDaSemana(new Date('2026-12-21T03:00:00Z')), { tipo: 'fechada', segunda: '2026-12-14', hoje: '2026-12-21' }));
chk('segunda à tarde: a mesma', momentoDaSemana(new Date('2026-12-21T20:00:00Z')).segunda === '2026-12-14');
chk('terça, quarta e quinta: nada', [ '2026-12-22T15:00:00Z', '2026-12-23T15:00:00Z', '2026-12-17T20:00:00Z' ].every(t => momentoDaSemana(new Date(t)) === null));
chk('atravessa o ano: a sexta 01/01/2027 fecha a semana de 28/12', igual(momentoDaSemana(new Date('2027-01-01T19:00:00Z')), { tipo: 'fechando', segunda: '2026-12-28', hoje: '2027-01-01', sexta: true }));
chk('e a segunda 04/01/2027 fala dela', momentoDaSemana(new Date('2027-01-04T12:00:00Z')).segunda === '2026-12-28');
chk('aceita o texto do instante', momentoDaSemana('2026-12-19T13:00:00Z').tipo === 'fechando');
chk('o que não é instante: null', momentoDaSemana('ontem') === null && momentoDaSemana(new Date(NaN)) === null);

console.log('A chave do "já mostrei":');
chk('por pessoa (sem maiúscula) e pela segunda da semana', chaveDaSemana(' FISCAL@macedoereis.com.br ', '2026-12-14') === 'mr_semana_fechada:fiscal@macedoereis.com.br:2026-12-14');

console.log('Os textos:');
{
  const t = textoDaSemanaFechada({ tipo: 'fechando', sexta: true, semana: 12, passada: 9, zerados: 2, todos: 20 });
  chk('a sexta: o que concluiu, quanto a mais, os dias zerados, o escritório e o bom fim de semana',
    t && t.texto === 'Semana fechando: você concluiu 12 tarefas, 3 a mais que na passada, e zerou 2 dias. O escritório todo concluiu 20. Bom fim de semana!' && t.melhor === true, t);
  const sab = textoDaSemanaFechada({ tipo: 'fechando', sexta: false, semana: 12, passada: 9, zerados: 2, todos: 20 });
  chk('no sábado e no domingo, sem o "bom fim de semana"', sab.texto === 'Semana fechando: você concluiu 12 tarefas, 3 a mais que na passada, e zerou 2 dias. O escritório todo concluiu 20.', sab);
  const menos = textoDaSemanaFechada({ tipo: 'fechando', semana: 8, passada: 10, zerados: 1, todos: 30 });
  chk('menos que a passada: sem cobrança, só o número dela entre parênteses, e a carinha não pula',
    menos.texto === 'Semana fechando: você concluiu 8 tarefas (na passada, 10) e zerou 1 dia. O escritório todo concluiu 30.' && menos.melhor === false, menos);
  const mesmo = textoDaSemanaFechada({ tipo: 'fechando', semana: 10, passada: 10, zerados: 0, todos: 10 });
  chk('o mesmo tanto, sem dia zerado e sem o escritório (só ela concluiu)', mesmo.texto === 'Semana fechando: você concluiu 10 tarefas, o mesmo tanto da passada.' && !mesmo.melhor, mesmo);
  const sem = textoDaSemanaFechada({ tipo: 'fechando', semana: 1, passada: 0, zerados: 2, todos: null });
  chk('sem a passada: sem comparação; 1 tarefa no singular; o total do escritório que não veio sai do texto',
    sem.texto === 'Semana fechando: você concluiu 1 tarefa e zerou 2 dias.' && !sem.melhor, sem);
  const segunda = textoDaSemanaFechada({ tipo: 'fechada', semana: 13, passada: 9, zerados: 3, todos: 21 });
  chk('a segunda: a semana passada contra a anterior',
    segunda.texto === 'Na semana passada você concluiu 13 tarefas, 4 a mais que na anterior, e zerou 3 dias. O escritório todo concluiu 21.' && segunda.melhor, segunda);
  chk('a segunda, o mesmo tanto e menos', textoDaSemanaFechada({ tipo: 'fechada', semana: 5, passada: 5 }).texto === 'Na semana passada você concluiu 5 tarefas, o mesmo tanto da anterior.'
    && textoDaSemanaFechada({ tipo: 'fechada', semana: 5, passada: 7, zerados: 1 }).texto === 'Na semana passada você concluiu 5 tarefas (na anterior, 7) e zerou 1 dia.');
  chk('nada concluído na semana (as férias): sem recado', textoDaSemanaFechada({ tipo: 'fechando', semana: 0, passada: 30, todos: 200 }) === null);
  chk('sem os dados: sem recado', textoDaSemanaFechada(null) === null && textoDaSemanaFechada({ tipo: 'fechando' }) === null);
}

// um banco de mentira que aplica os filtros como o Postgres: o instante da conclusão (timestamptz), o texto do prazo, o
// ilike com % e _, e o "or" dos sócios
function bancoFalso(tarefas, { erro = null, erroTodos = false, rejeita = false } = {}) {
  const pedidos = [];
  const regex = p => new RegExp('^' + String(p).replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/%/g, '.*').replace(/_/g, '.') + '$', 'i');
  const from = tabela => {
    const q = { tabela, f: [], opcoes: null };
    const chain = {
      select(cols, opcoes) { q.cols = cols; q.opcoes = opcoes; return chain; },
      eq(c, v) { q.f.push(['eq', c, v]); return chain; },
      gte(c, v) { q.f.push(['gte', c, v]); return chain; },
      lt(c, v) { q.f.push(['lt', c, v]); return chain; },
      lte(c, v) { q.f.push(['lte', c, v]); return chain; },
      ilike(c, v) { q.f.push(['ilike', c, v]); return chain; },
      or(expr) { q.f.push(['or', expr]); return chain; },
      order() { return chain; },
      range() { return chain; },
      then(res, rej) {
        pedidos.push(q);
        if (rejeita) return Promise.reject(new Error('sem rede')).then(res, rej);
        const doTodos = q.f.some(([op, c]) => op === 'ilike' && c === 'concluida_por');
        if (erro || (erroTodos && doTodos)) return Promise.resolve({ data: null, error: { message: erro || 'falhou' }, count: null }).then(res, rej);
        const cmp = (c, a, b) => (c === 'concluida_em' ? Date.parse(a) - Date.parse(b) : (a < b ? -1 : a > b ? 1 : 0));
        const passa = t => q.f.every(([op, c, v]) => {
          if (op === 'or') return String(c).split(',').some(termo => { const [col, , pat] = termo.split('.'); return t[col] != null && regex(pat).test(t[col]); });
          if (op === 'eq') return t[c] === v;
          if (t[c] == null) return false;
          if (op === 'ilike') return regex(v).test(t[c]);
          const d = cmp(c, t[c], v);
          return op === 'gte' ? d >= 0 : op === 'lt' ? d < 0 : d <= 0;
        });
        const linhas = tarefas.filter(passa);
        const head = q.opcoes && q.opcoes.head;
        return Promise.resolve({ data: head ? null : linhas.map(t => ({ ...t })), error: null, count: linhas.length }).then(res, rej);
      },
    };
    return chain;
  };
  return { from, pedidos };
}
const EU = 'fiscal@macedoereis.com.br';
let n = 0;
const C = (em, por = EU, extra = {}) => ({ id: 'c' + (++n), status: 'concluida', concluida_em: em, concluida_por: por, responsavel: 'Vitória', prazo: '2026-11-02', ...extra });
const P = (prazo, feita, extra = {}) => ({ id: 'p' + (++n), responsavel: 'Thalia', prazo, status: feita ? 'concluida' : 'pendente', concluida_em: feita || null, concluida_por: feita ? EU : null, ...extra });

console.log('A leitura:');
{
  const ts = [
    // os dias da Thalia na semana: 14 zerado (duas feitas no dia), 15 feita só no dia 16 (não zerou), 16 zerado, 17 aberta,
    // 18 (hoje, na sexta) feita no dia — conta na segunda, não na sexta
    P('2026-12-14', '2026-12-14T10:00:00-03:00'), P('2026-12-14', '2026-12-14T16:00:00-03:00'),
    P('2026-12-15', '2026-12-16T09:00:00-03:00'), P('2026-12-16', '2026-12-16T11:00:00-03:00'),
    P('2026-12-17', null), P('2026-12-18', '2026-12-18T11:00:00-03:00'),
    P('2026-12-16', '2026-12-16T11:00:00-03:00', { responsavel: 'Vitória', concluida_por: 'rh@macedoereis.com.br' }),   // de outra pessoa: fora dos dias dela
    C('2026-12-14T03:00:00Z'),                 // segunda 00h00 em Brasília: desta semana
    C('2026-12-17T15:00:00-03:00'),
    C('2026-12-14T02:59:00Z'),                 // domingo 23h59 em Brasília: da passada
    C('2026-12-08T10:00:00-03:00'), C('2026-12-09T10:00:00-03:00'),
    C('2026-12-06T23:59:00-03:00'),            // antes da passada: fora
    C('2026-12-15T10:00:00-03:00', 'rh@macedoereis.com.br'), C('2026-12-16T10:00:00-03:00', 'financeiro@macedoereis.com.br'),
    C('2026-12-16T10:00:00-03:00', 'planilha'), C('2026-12-16T10:00:00-03:00', 'Claude, a pedido do Samuel'),   // fora do total do escritório
    C('2026-12-16T10:00:00-03:00', EU, { status: 'pendente' }),   // reaberta: fora
    C('2026-12-21T01:00:00-03:00'),            // segunda 21, 01h: da semana seguinte (conta na sexta, que lê até agora; fora na segunda)
  ];
  const db = bancoFalso(ts);
  const sexta = momentoDaSemana(new Date('2026-12-18T19:00:00Z'));
  const r = await lerSemanaFechada(db, { email: EU, pessoa: 'Thalia', momento: sexta });
  // nesta semana (até agora, sem fim): as 5 dos dias (14, 14, 16 do dia 15, 16, 18) + segunda 00h00 + 17 + a do dia 21 = 8
  chk('na sexta: 8 nesta semana, 3 na passada, 11 do escritório (sem a planilha e o Claude), 2 dias zerados (14 e 16)',
    igual(r, { tipo: 'fechando', segunda: '2026-12-14', sexta: true, semana: 8, passada: 3, todos: 11, zerados: 2 }), r);
  const contas = db.pedidos.filter(q => q.opcoes && q.opcoes.head);
  chk('três contagens (só o número) e uma leitura das tarefas da pessoa', contas.length === 3 && db.pedidos.length === 4 && contas.every(q => q.cols === 'id' && q.opcoes.count === 'exact'), db.pedidos.map(q => q.f));
  chk('o escritório é quem entra com o e-mail de lá', EMAIL_DO_ESCRITORIO === '%@macedoereis.com.br'
    && contas.some(q => q.f.some(([op, c, v]) => op === 'ilike' && c === 'concluida_por' && v === '%@macedoereis.com.br')));
  chk('a semana que fecha não tem fim (até agora); a passada termina na segunda', contas.filter(q => !q.f.some(([op]) => op === 'lt')).length === 2);
  const leitura = db.pedidos.find(q => !(q.opcoes && q.opcoes.head));
  chk('as tarefas da pessoa só da semana até ontem', leitura.f.some(([op, c, v]) => op === 'gte' && c === 'prazo' && v === '2026-12-14') && leitura.f.some(([op, c, v]) => op === 'lte' && c === 'prazo' && v === '2026-12-17'), leitura.f);

  const seg = momentoDaSemana(new Date('2026-12-21T12:00:00Z'));
  const r2 = await lerSemanaFechada(bancoFalso(ts), { email: EU, pessoa: 'Thalia', momento: seg });
  chk('na segunda: a semana inteira (7, sem a da segunda 21), a anterior (3), o escritório (10) e 3 dias zerados (14, 16 e 18)',
    igual(r2, { tipo: 'fechada', segunda: '2026-12-14', sexta: false, semana: 7, passada: 3, todos: 10, zerados: 3 }), r2);
  chk('o texto da segunda com esses números', textoDaSemanaFechada(r2).texto === 'Na semana passada você concluiu 7 tarefas, 4 a mais que na anterior, e zerou 3 dias. O escritório todo concluiu 10.');

  chk('o erro do banco: null (nunca 0)', (await lerSemanaFechada(bancoFalso(ts, { erro: 'sem rede' }), { email: EU, pessoa: 'Thalia', momento: sexta })) === null);
  chk('a leitura que rejeita (a rede que cai): null', (await lerSemanaFechada(bancoFalso(ts, { rejeita: true }), { email: EU, pessoa: 'Thalia', momento: sexta })) === null);
  const semTodos = await lerSemanaFechada(bancoFalso(ts, { erroTodos: true }), { email: EU, pessoa: 'Thalia', momento: sexta });
  chk('só o total do escritório que falha: sai do texto, o resto fica', semTodos && semTodos.todos === null && semTodos.semana === 8
    && textoDaSemanaFechada(semTodos).texto === 'Semana fechando: você concluiu 8 tarefas, 5 a mais que na passada, e zerou 2 dias. Bom fim de semana!', semTodos);
  const semPessoa = await lerSemanaFechada(bancoFalso(ts), { email: EU, momento: sexta });
  chk('sem o nome da pessoa: sem os dias zerados', semPessoa && semPessoa.zerados === null && semPessoa.semana === 8, semPessoa);
  const vazio = bancoFalso(ts);
  chk('sem e-mail ou sem o momento: null, sem ler', (await lerSemanaFechada(vazio, { email: '', pessoa: 'Thalia', momento: sexta })) === null
    && (await lerSemanaFechada(vazio, { email: EU, pessoa: 'Thalia', momento: null })) === null && vazio.pedidos.length === 0);
  chk('os dias zerados sem as tarefas: null', diasZerados(null, { pessoa: 'Thalia', hoje: '2026-12-18' }) === null);
  chk('o sócio conta também as de "Ambos"', diasZerados([P('2026-12-14', '2026-12-14T09:00:00-03:00', { responsavel: 'Ambos' }), P('2026-12-15', null, { responsavel: 'Ambos' })], { pessoa: 'Samuel', hoje: '2026-12-18' }) === 1);
}

console.log(falhas ? `\n${falhas} falha(s).` : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
