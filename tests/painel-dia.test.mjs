// O dia de quem entrou, pra abertura do Painel central (assets/js/painel-dia.js, 13/11/2026): a data por extenso do jeito
// da casa, a saudação pela hora, de quem é a tarefa ("Ambos" com os sócios), o que o dia ainda tem (pra hoje e atrasadas, só
// as abertas, como na Agenda: o anel, a frase do dia e as feitas saíram em 29/12/2026) e a leitura do banco (o filtro pelo
// nome, o erro que vira null).
// Rodar com: node tests/painel-dia.test.mjs
import { comMaiusculas, dataPorExtenso, saudacaoDaHora, daPessoa, contarDia, lerDia } from '../assets/js/painel-dia.js';

let falhas = 0;
const chk = (nome, cond, extra) => { if (!cond) falhas++; console.log((cond ? '  ✓ ' : '  ✗ ') + nome + (!cond && extra !== undefined ? ' → ' + JSON.stringify(extra) : '')); };
const D = s => new Date(s + 'T12:00:00');
const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);

console.log('A data por extenso:');
chk('o dia da semana e o mês com maiúscula, o "de" não', comMaiusculas('sexta-feira, 13 de novembro') === 'Sexta-feira, 13 de Novembro', comMaiusculas('sexta-feira, 13 de novembro'));
chk('o mês e o ano', comMaiusculas('novembro de 2026') === 'Novembro de 2026');
chk('letra acentuada no começo', comMaiusculas('sábado, 1º de março') === 'Sábado, 1º de Março' && comMaiusculas('terça-feira, 3 de agosto de 2026') === 'Terça-feira, 3 de Agosto de 2026');
chk('o que já está certo fica como está; vazio e nulo não quebram', comMaiusculas('Sexta-feira, 13 de Novembro') === 'Sexta-feira, 13 de Novembro' && comMaiusculas('') === '' && comMaiusculas(null) === '');
chk('dataPorExtenso de 13/11/2026', dataPorExtenso(D('2026-11-13')) === 'Sexta-feira, 13 de Novembro', dataPorExtenso(D('2026-11-13')));
chk('dataPorExtenso de 01/03/2026 (domingo)', dataPorExtenso(D('2026-03-01')) === 'Domingo, 1 de Março', dataPorExtenso(D('2026-03-01')));

console.log('A saudação:');
chk('bom dia até 11h59', saudacaoDaHora(0) === 'Bom dia' && saudacaoDaHora(7) === 'Bom dia' && saudacaoDaHora(11) === 'Bom dia');
chk('boa tarde do meio-dia às 17h59', saudacaoDaHora(12) === 'Boa tarde' && saudacaoDaHora(17) === 'Boa tarde');
chk('boa noite das 18h em diante', saudacaoDaHora(18) === 'Boa noite' && saudacaoDaHora(23) === 'Boa noite');

console.log('De quem é:');
chk('o nome sem maiúscula e sem acento', daPessoa({ responsavel: 'VITORIA ' }, 'Vitória') && daPessoa({ responsavel: 'Vitória' }, 'vitoria'));
chk('"Ambos" é dos dois sócios, e de mais ninguém', daPessoa({ responsavel: 'Ambos' }, 'Samuel') && daPessoa({ responsavel: 'ambos' }, 'Diego') && !daPessoa({ responsavel: 'Ambos' }, 'Thalia'));
chk('de outra pessoa, sem responsável e sem pessoa: não', !daPessoa({ responsavel: 'Adaini' }, 'Samuel') && !daPessoa({ responsavel: null }, 'Samuel') && !daPessoa({ responsavel: '' }, '') && !daPessoa(null, 'Samuel'));

console.log('O que o dia ainda tem (sexta, 13/11/2026):');
const dia = D('2026-11-13');
const T = (responsavel, prazo, status = 'pendente') => ({ responsavel, prazo, status });
const tarefasHoje = [T('Samuel', '2026-11-13'), T('Samuel', '2026-11-13'), T('Samuel', '2026-11-13', 'concluida'), T('Ambos', '2026-11-13', 'em_andamento'),
  T('Thalia', '2026-11-13'), T('Thalia', '2026-11-13', 'concluida'), T('Samuel', '2026-11-14')];
const atrasadas = [T('Samuel', '2026-11-03'), T('samuel', '2026-11-10', 'em_andamento'), T('Ambos', '2026-11-12'), T('Adaini', '2026-10-20'),
  T('Samuel', '2026-11-01', 'concluida'), T('Samuel', '2026-11-13'), T('Samuel', null)];
const rotinas = [{ responsavel: 'Samuel', periodicidade: 'diaria', ultima_execucao: '2026-11-13' }, { responsavel: 'Samuel', periodicidade: 'diaria', ultima_execucao: '2026-11-12' },
  { responsavel: 'Samuel', periodicidade: 'semanal', dia_semana: 1 },                       // segunda: não é de hoje
  { responsavel: 'Samuel', periodicidade: 'diaria', adiada_para: '2026-11-16' },            // adiada pra segunda: some hoje
  { responsavel: 'Adaini', periodicidade: 'diaria' }];
const s = contarDia({ tarefasHoje, atrasadas, rotinas, pessoa: 'Samuel', dia });
chk('o Samuel: 3 tarefas de hoje abertas (com a de "Ambos") e 1 rotina por fazer = 4, e 3 atrasadas', igual(s, { faltam: 4, atrasadas: 3 }), s);
const t = contarDia({ tarefasHoje, atrasadas, rotinas, pessoa: 'Thalia', dia });
chk('a Thalia: só as dela, sem as de "Ambos" e sem rotina', igual(t, { faltam: 1, atrasadas: 0 }), t);
const a = contarDia({ tarefasHoje, atrasadas, rotinas, pessoa: 'Adaini', dia });
chk('a Adaini: nenhuma tarefa de hoje, 1 rotina e 1 atrasada', igual(a, { faltam: 1, atrasadas: 1 }), a);
const parada = { responsavel: 'Samuel', periodicidade: 'mensal', dia_mes: 9, ultima_execucao: '2026-10-09' };   // 09/11 foi segunda, e ninguém marcou
chk('a rotina que passou do dia dela conta no dia, até alguém marcar', contarDia({ rotinas: [parada], pessoa: 'Samuel', dia }).faltam === 1
  && contarDia({ rotinas: [{ ...parada, ultima_execucao: '2026-11-10' }], pessoa: 'Samuel', dia }).faltam === 0, contarDia({ rotinas: [parada], pessoa: 'Samuel', dia }));
const fds = contarDia({ tarefasHoje: [T('Samuel', '2026-11-14')], atrasadas, rotinas, pessoa: 'Samuel', dia: D('2026-11-14') });
chk('no sábado não tem rotina (só a tarefa do dia), e a de sexta já é atrasada', fds.faltam === 1 && fds.atrasadas === 4, fds);
chk('a atrasada concluída, a de hoje e a sem prazo não contam como atrasadas', s.atrasadas === 3);
chk('sem nada: tudo zero', igual(contarDia({ pessoa: 'Diego', dia }), { faltam: 0, atrasadas: 0 }));
chk('sem pessoa, ninguém é dono: tudo zero', contarDia({ tarefasHoje, atrasadas, rotinas, pessoa: null, dia }).faltam === 0 && contarDia({ tarefasHoje, atrasadas, rotinas, pessoa: '', dia }).atrasadas === 0);
chk('itens nulos na lista não quebram', contarDia({ tarefasHoje: [null, T('Samuel', '2026-11-13')], atrasadas: [null], rotinas: [null], pessoa: 'Samuel', dia }).faltam === 1);
chk('tudo feito: nada falta', contarDia({ tarefasHoje: [T('Samuel', '2026-11-13', 'concluida')], rotinas: [rotinas[0]], pessoa: 'Samuel', dia }).faltam === 0);

console.log('A leitura do banco:');
// um Supabase de mentira: guarda os filtros de cada consulta e devolve o que o teste mandar
function banco(respostas = {}) {
  const pedidos = [];
  return { pedidos, from(tabela) {
    const p = { tabela, filtros: [] }; pedidos.push(p);
    const q = new Proxy({}, { get(_, k) {
      if (k === 'then') return (res, rej) => Promise.resolve(typeof respostas[tabela] === 'function' ? respostas[tabela](p) : respostas[tabela] || { data: [], error: null }).then(res, rej);
      return (...args) => { p.filtros.push([k, ...args]); return q; };
    } });
    return q;
  } };
}
const filtro = (p, nome) => p.filtros.find(f => f[0] === nome);
{
  const b = banco({ tarefas: p => ({ data: filtro(p, 'eq') ? tarefasHoje : atrasadas, error: null }), rotinas: { data: rotinas, error: null } });
  const r = await lerDia(b, { pessoa: 'Samuel', socio: true, dia });
  chk('devolve a conta do dia', igual(r, s), r);
  const [hojeQ, atrQ, rotQ] = b.pedidos;
  chk('as de hoje: prazo = hoje, de todo mundo (a conta separa)', hojeQ.tabela === 'tarefas' && igual(filtro(hojeQ, 'eq'), ['eq', 'prazo', '2026-11-13']) && !filtro(hojeQ, 'ilike') && !filtro(hojeQ, 'or'));
  chk('as atrasadas: abertas, antes de hoje, do sócio com as de "Ambos"', igual(filtro(atrQ, 'lt'), ['lt', 'prazo', '2026-11-13']) && igual(filtro(atrQ, 'neq'), ['neq', 'status', 'concluida'])
    && igual(filtro(atrQ, 'or'), ['or', 'responsavel.ilike.Samuel,responsavel.ilike.ambos']), atrQ.filtros);
  chk('as rotinas: só as ativas, com as colunas da regra do dia', rotQ.tabela === 'rotinas' && igual(filtro(rotQ, 'eq'), ['eq', 'ativo', true])
    && ['responsavel', 'periodicidade', 'dia_semana', 'dia_mes', 'dia_anual', 'dia_util', 'ultima_execucao', 'adiada_para'].every(c => filtro(rotQ, 'select')[1].includes(c)));
  chk('colunas explícitas, nunca "*"', b.pedidos.every(p => !filtro(p, 'select')[1].includes('*')));
}
{
  const b = banco();
  await lerDia(b, { pessoa: 'Vitória', socio: false, dia });
  chk('quem não é sócio: só o nome, com a letra acentuada como "_" (Vit_ria pega Vitória e Vitoria)', igual(filtro(b.pedidos[1], 'ilike'), ['ilike', 'responsavel', 'Vit_ria']) && !filtro(b.pedidos[1], 'or'), b.pedidos[1].filtros);
}
chk('erro numa leitura: null (a abertura fica sem números)', await lerDia(banco({ rotinas: { data: null, error: { message: 'x' } } }), { pessoa: 'Samuel', dia }) === null
  && await lerDia(banco({ tarefas: { data: null, error: { message: 'x' } } }), { pessoa: 'Samuel', dia }) === null);
chk('a leitura que estoura: null', await lerDia({ from() { throw new Error('fora do ar'); } }, { pessoa: 'Samuel', dia }) === null);
{
  const b = banco();
  chk('sem pessoa: null, sem pedir nada ao banco', await lerDia(b, { pessoa: null, dia }) === null && b.pedidos.length === 0);
}

if (falhas) { console.log('\n' + falhas + ' falha(s)'); process.exit(1); }
console.log('\nTudo certo.');
