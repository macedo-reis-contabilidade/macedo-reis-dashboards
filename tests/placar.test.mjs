// O placar da semana (assets/js/placar.js, 20/12/2026): a segunda-feira da semana, a leitura do banco (as duas contagens,
// pelo e-mail de quem concluiu e pelo instante da conclusão em Brasília, e o erro que vira null), o delta da tela, os
// textos da Agenda e do Painel e quando a comemoração de passar a semana passada acontece. As tarefas são inventadas.
// Rodar com: node tests/placar.test.mjs
import { PASSOU_A_PARTIR_DE, PERTO, segundaDaSemana, inicioDoDia, lerPlacar, comDelta, textoDoPlacar, linhaDoPainel,
  chaveDoPassou, passouAgora, fraseDoPassou } from '../assets/js/placar.js';

let falhas = 0;
const chk = (nome, cond, extra) => { if (!cond) falhas++; console.log((cond ? '  ✓ ' : '  ✗ ') + nome + (!cond && extra !== undefined ? ' → ' + JSON.stringify(extra) : '')); };
const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);

console.log('A segunda-feira da semana:');
chk('sexta 18/12 → segunda 14/12', segundaDaSemana('2026-12-18') === '2026-12-14');
chk('a própria segunda é ela mesma', segundaDaSemana('2026-12-14') === '2026-12-14');
chk('o domingo é o fim da semana que começou na segunda antes dele', segundaDaSemana('2026-12-20') === '2026-12-14');
chk('atravessa o mês e o ano', segundaDaSemana('2027-01-01') === '2026-12-28' && segundaDaSemana('2026-03-01') === '2026-02-23');
chk('o que não é data: null', segundaDaSemana('ontem') === null && segundaDaSemana('') === null && segundaDaSemana(null) === null && segundaDaSemana('2026-13-40') === null);
chk('o começo do dia vai com o fuso de Brasília escrito', inicioDoDia('2026-12-14') === '2026-12-14T00:00:00-03:00');

// um banco de mentira que aplica os filtros como o Postgres: o instante (timestamptz), não o texto
function bancoFalso(tarefas, { erro = null, rejeita = false } = {}) {
  const pedidos = [];
  const from = tabela => {
    const q = { tabela, f: [], opcoes: null };
    const chain = {
      select(cols, opcoes) { q.cols = cols; q.opcoes = opcoes; return chain; },
      eq(c, v) { q.f.push(['eq', c, v]); return chain; },
      gte(c, v) { q.f.push(['gte', c, v]); return chain; },
      lt(c, v) { q.f.push(['lt', c, v]); return chain; },
      then(res, rej) {
        pedidos.push(q);
        if (rejeita) return Promise.reject(new Error('sem rede')).then(res, rej);
        if (erro) return Promise.resolve({ data: null, error: { message: erro }, count: null }).then(res, rej);
        const passa = t => q.f.every(([op, c, v]) => {
          if (op === 'eq') return t[c] === v;
          if (t[c] == null) return false;
          const a = Date.parse(t[c]), b = Date.parse(v);
          return op === 'gte' ? a >= b : a < b;
        });
        const n = tarefas.filter(passa).length;
        return Promise.resolve({ data: q.opcoes && q.opcoes.head ? null : [], error: null, count: n }).then(res, rej);
      },
    };
    return chain;
  };
  return { from, pedidos };
}
const EU = 'fiscal@macedoereis.com.br';
const T = (em, por = EU, status = 'concluida') => ({ id: Math.random().toString(36).slice(2), status, concluida_em: em, concluida_por: por });

console.log('A leitura do banco:');
{
  const ts = [
    T('2026-12-14T03:00:00Z'),                 // segunda 00h00 em Brasília: já é desta semana
    T('2026-12-14T02:59:00Z'),                 // domingo 23h59 em Brasília: da semana passada (o texto, comparado como texto, erraria)
    T('2026-12-18T14:00:00-03:00'),            // hoje
    T('2026-12-16T10:00:00-03:00', 'rh@macedoereis.com.br'),   // de outra pessoa
    T('2026-12-16T10:00:00-03:00', EU, 'pendente'),             // não concluída (reaberta com a hora): fora
    T('2026-12-07T03:00:00Z'),                 // segunda da semana passada, 00h00
    T('2026-12-07T02:59:00Z'),                 // antes da semana passada: fora
    T('2026-12-10T12:00:00-03:00'),
    T(null),                                   // concluída sem a hora: fora
  ];
  const db = bancoFalso(ts);
  const p = await lerPlacar(db, { email: EU, hoje: '2026-12-18' });
  chk('nesta semana, 2 (a de segunda 00h00 e a de hoje); na passada, 3 (o domingo 23h59 é da passada)', igual(p, { semana: 2, passada: 3, desde: '2026-12-14' }), p);
  chk('duas leituras, só a contagem (head), da tabela de tarefas', db.pedidos.length === 2 && db.pedidos.every(q => q.tabela === 'tarefas' && q.opcoes && q.opcoes.head && q.opcoes.count === 'exact' && q.cols === 'id'), db.pedidos);
  chk('o filtro pela pessoa é o e-mail de quem concluiu, sem maiúscula', db.pedidos.every(q => q.f.some(([op, c, v]) => op === 'eq' && c === 'concluida_por' && v === EU)));
  const p2 = await lerPlacar(bancoFalso(ts), { email: ' FISCAL@macedoereis.com.br ', hoje: '2026-12-18' });
  chk('o e-mail com maiúscula e espaço acha o mesmo', igual(p2, p), p2);
  const dom = await lerPlacar(bancoFalso(ts), { email: EU, hoje: '2026-12-20' });
  chk('no domingo, a semana ainda é a de segunda 14', dom && dom.desde === '2026-12-14' && dom.semana === 2);
  chk('o erro do banco: null (nunca 0)', (await lerPlacar(bancoFalso(ts, { erro: 'sem rede' }), { email: EU, hoje: '2026-12-18' })) === null);
  chk('a leitura que rejeita (a rede que cai): null', (await lerPlacar(bancoFalso(ts, { rejeita: true }), { email: EU, hoje: '2026-12-18' })) === null);
  chk('sem e-mail ou sem o dia: null, sem ler', (await lerPlacar(db, { email: '', hoje: '2026-12-18' })) === null && (await lerPlacar(db, { email: EU, hoje: 'x' })) === null && db.pedidos.length === 2);
}

console.log('O que se conclui na tela:');
{
  const p = { semana: 10, passada: 12, desde: '2026-12-14' };
  chk('soma o delta', comDelta(p, 3).semana === 13 && comDelta(p, 3).passada === 12 && comDelta(p, 3).desde === '2026-12-14');
  chk('desfazer nunca deixa negativo', comDelta({ ...p, semana: 1 }, -3).semana === 0);
  chk('sem placar: null', comDelta(null, 2) === null && comDelta({}, 2) === null);
  chk('não muda o placar de antes', p.semana === 10);
}

console.log('O bloco da Agenda:');
{
  const t = (semana, passada) => textoDoPlacar({ semana, passada, desde: '2026-12-14' });
  chk('o número e "concluídas nesta semana"', igual([t(34, 0).on, t(34, 0).n, t(34, 0).titulo, t(34, 0).detalhe], [true, 34, 'concluídas nesta semana', '']), t(34, 0));
  chk('uma só: no singular', t(1, 0).titulo === 'concluída nesta semana');
  chk('nenhuma: apagado, com a frase inteira', !t(0, 8).on && t(0, 8).titulo === 'Nenhuma concluída nesta semana ainda.' && t(0, 8).detalhe === 'Na semana passada foram 8.', t(0, 8));
  chk('longe da passada: quantas foram', t(4, 30).detalhe === 'Na semana passada foram 30.', t(4, 30));
  chk('perto da passada: quanto falta pra passar', t(28, 30).detalhe === 'Faltam 3 pra passar as 30 da semana passada.' && t(30, 30).detalhe === 'Falta 1 pra passar as 30 da semana passada.', [t(28, 30), t(30, 30)]);
  chk('o "falta" só começa a ' + PERTO + ' do número da passada', t(27, 30).detalhe === 'Na semana passada foram 30.');
  chk('a passada pequena não vira meta', t(3, 4).detalhe === 'Na semana passada foram 4.' && PASSOU_A_PARTIR_DE === 5);
  chk('passou: "Mais que as 30 da semana passada."', t(31, 30).passou && t(31, 30).detalhe === 'Mais que as 30 da semana passada.', t(31, 30));
  chk('passou a de 1: "Mais que a 1"', t(2, 1).detalhe === 'Mais que a 1 da semana passada.' && t(0, 1).detalhe === 'Na semana passada foi 1.');
  chk('o rótulo lido diz o número e a passada', t(31, 30).rotulo === '31 concluídas nesta semana. Mais que as 30 da semana passada.', t(31, 30).rotulo);
  chk('sem placar: null', textoDoPlacar(null) === null && textoDoPlacar({ passada: 3 }) === null);
}

console.log('A linha do Painel:');
chk('a semana com a passada', linhaDoPainel({ semana: 34, passada: 30 }) === '34 concluídas nesta semana · 30 na passada');
chk('sem a passada, só a semana', linhaDoPainel({ semana: 1, passada: 0 }) === '1 concluída nesta semana');
chk('nada nesta semana: a passada', linhaDoPainel({ semana: 0, passada: 9 }) === 'Semana passada: 9 concluídas');
chk('nada nas duas, nada', linhaDoPainel({ semana: 0, passada: 0 }) === null && linhaDoPainel(null) === null);

console.log('A comemoração de passar a semana passada:');
{
  const P = (semana, passada = 30, desde = '2026-12-14') => ({ semana, passada, desde });
  chk('de 30 pra 31, com a passada em 30: comemora', passouAgora(P(30), P(31)));
  chk('de 29 pra 33 (um lote) também', passouAgora(P(29), P(33)));
  chk('quem já tinha passado não comemora de novo', !passouAgora(P(31), P(32)));
  chk('chegar a ela não é passar', !passouAgora(P(29), P(30)));
  chk('desfazer não comemora', !passouAgora(P(31), P(30)));
  chk('a passada pequena (menos de ' + PASSOU_A_PARTIR_DE + ') não comemora', !passouAgora(P(4, 4), P(5, 4)));
  chk('a virada da semana (outra segunda) não comemora', !passouAgora(P(30, 30, '2026-12-07'), P(31, 30)));
  chk('sem placar não comemora', !passouAgora(null, P(31)) && !passouAgora(P(30), null));
  chk('a frase', fraseDoPassou(P(31)) === 'Nesta semana já são 31 concluídas, mais que as 30 da passada.');
  chk('a chave neste navegador, por pessoa', chaveDoPassou(' Fiscal@MacedoeReis.com.br') === 'mr_placar_passou:fiscal@macedoereis.com.br');
}

console.log(falhas ? `\n${falhas} falha(s)` : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
