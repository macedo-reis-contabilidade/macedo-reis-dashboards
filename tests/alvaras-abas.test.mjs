// As abas dos Alvarás (assets/js/alvaras-abas.js, 11/12/2026, pedido da Adaini, pelo Samuel): os dos Bombeiros numa aba
// só deles, fora do Todos, e o primeiro alvará encaminhado (ainda não emitido) na aba Encaminhados. Dados inventados.
// Rodar com: node tests/alvaras-abas.test.mjs
import { ehDosBombeiros, STATUS, vencido, vigente, venceAte, encaminhado, ABAS, naAba, contarAbas, situacaoDaLinha, etiquetasDaLinha } from '../assets/js/alvaras-abas.js';

let falhas = 0;
const chk = (nome, cond, extra) => { if (!cond) falhas++; console.log((cond ? '  ✓ ' : '  ✗ ') + nome + (!cond && extra !== undefined ? ' → ' + JSON.stringify(extra) : '')); };

const HOJE = '2026-12-11', EM30 = '2027-01-10', D = { hoje: HOJE, em30: EM30 };
const LOC = 'Alvará de Localização', SANIT = 'Alvará Sanitário (Vigilância Sanitária)', FUNC = 'Alvará de Funcionamento', AVCB = 'Alvará do Corpo de Bombeiros (AVCB)';
const A = (id, tipo, o = {}) => ({ id, tipo, orgao: 'Prefeitura', status: 'vigente', vencimento: null, ...o });

console.log('Os dos Bombeiros:');
chk('o tipo da lista (AVCB)', ehDosBombeiros(A('b1', AVCB)));
chk('o tipo digitado em "Outro…": APPCI, PPCI, CLCB, "alvará dos bombeiros"', ['APPCI', 'Alvará de Prevenção (APPCI)', 'ppci', 'CLCB 2026', 'alvara dos BOMBEIROS'].every(t => ehDosBombeiros(A('x', t))));
chk('pelo órgão emissor: "Corpo de Bombeiros", "CBMRS", sem acento ou maiúscula', ehDosBombeiros(A('x', 'Certificado', { orgao: 'Corpo de Bombeiros Militar' })) && ehDosBombeiros(A('x', 'Outro', { orgao: 'cbmrs' })));
chk('os do escritório não: localização, sanitário, funcionamento, licença ambiental, inscrição municipal',
  [LOC, SANIT, FUNC, 'Licença Ambiental', 'Inscrição Municipal', 'LICENÇA SANITÁRIA DE VEÍCULO'].every(t => !ehDosBombeiros(A('x', t))));
chk('palavra que só contém as letras não vale ("appcia", "avcbx")', !ehDosBombeiros(A('x', 'appcia')) && !ehDosBombeiros(A('x', 'avcbx')));
chk('nulo, sem tipo e sem órgão: não é', !ehDosBombeiros(null) && !ehDosBombeiros({}) && !ehDosBombeiros(A('x', null, { orgao: null })));

console.log('O encaminhado (o primeiro alvará, ainda não emitido):');
const enc = A('e1', LOC, { status: 'encaminhado' });
chk('é encaminhado, e não é vigente nem vencido', encaminhado(enc) && !vigente(enc, HOJE) && !vencido(enc, HOJE));
chk('nem com um vencimento antigo digitado', !vencido(A('e2', LOC, { status: 'encaminhado', vencimento: '2026-01-01' }), HOJE));
chk('o nome do status', STATUS.encaminhado === 'Encaminhado (1ª vez)' && situacaoDaLinha(enc, HOJE).texto === 'Encaminhado (1ª vez)');

console.log('As outras situações seguem como eram:');
chk('vencido: vencimento antes de hoje (o em renovação também)', vencido(A('v', LOC, { vencimento: '2026-12-10' }), HOJE) && vencido(A('v', LOC, { status: 'em_renovacao', vencimento: '2026-12-10' }), HOJE));
chk('vence hoje não está vencido', !vencido(A('v', LOC, { vencimento: HOJE }), HOJE) && venceAte(A('v', LOC, { vencimento: HOJE }), HOJE, EM30));
chk('a confirmar nunca é vencido', !vencido(A('c', LOC, { status: 'a_confirmar', vencimento: '2020-01-01' }), HOJE));
chk('sem vencimento é vigente', vigente(A('s', LOC), HOJE) && !venceAte(A('s', LOC), HOJE, EM30));
chk('vence em 30 dias: até o dia, inclusive', venceAte(A('p', LOC, { vencimento: EM30 }), HOJE, EM30) && !venceAte(A('p', LOC, { vencimento: '2027-01-11' }), HOJE, EM30));
chk('a data com hora também vale', vencido(A('v', LOC, { vencimento: '2026-12-10T00:00:00' }), HOJE));
chk('a etiqueta da linha', situacaoDaLinha(A('v', LOC, { vencimento: '2026-12-01' }), HOJE).chave === 'vencido'
  && situacaoDaLinha(A('r', LOC, { status: 'em_renovacao', vencimento: '2027-06-01' }), HOJE).chave === 'em_renovacao'
  && situacaoDaLinha(A('c', LOC, { status: 'a_confirmar' }), HOJE).chave === 'a_confirmar'
  && situacaoDaLinha(A('g', LOC, { vencimento: '2027-06-01' }), HOJE).chave === 'vigente'
  && situacaoDaLinha(A('l', LOC, { status: 'em_andamento' }), HOJE).chave === 'vigente');
const txt = a => etiquetasDaLinha(a, HOJE).map(e => e.texto);
chk('o vencido que está em renovação leva as duas etiquetas, nessa ordem', JSON.stringify(txt(A('r', LOC, { status: 'em_renovacao', vencimento: '2026-11-01' }))) === '["Vencido","Em renovação"]',
  txt(A('r', LOC, { status: 'em_renovacao', vencimento: '2026-11-01' })));
chk('o em renovação que não venceu, só "Em renovação"', JSON.stringify(txt(A('r', LOC, { status: 'em_renovacao', vencimento: '2027-06-01' }))) === '["Em renovação"]');
chk('o vencido que não está em renovação, só "Vencido"', JSON.stringify(txt(A('v', LOC, { vencimento: '2026-11-01' }))) === '["Vencido"]');
chk('os outros, uma etiqueta só, a da situação', ['a_confirmar', 'encaminhado', 'vigente'].every(st => etiquetasDaLinha(A('x', LOC, { status: st, vencimento: '2026-11-01' }), HOJE).length === 1));

const perto = v => etiquetasDaLinha(A('p', LOC, { vencimento: v }), HOJE, EM30).map(e => e.chave + ':' + e.texto).join();
const mais = n => new Date(Date.parse(HOJE) + n * 86400000).toISOString().slice(0, 10);
chk('com a data dos 30 dias, o que vence até ela diz em quantos', perto(HOJE) === 'vencendo:Vence hoje' && perto(mais(1)) === 'vencendo:Vence amanhã' && perto(mais(8)) === 'vencendo:Vence em 8 dias'
  && perto(EM30) === 'vencendo:Vence em 30 dias' && perto(mais(31)) === 'vigente:Vigente', [perto(HOJE), perto(mais(1)), perto(mais(8)), perto(EM30), perto(mais(31))]);
chk('… só o vigente: o vencido e o em renovação seguem com as etiquetas deles', perto(mais(-3)) === 'vencido:Vencido'
  && etiquetasDaLinha(A('r', LOC, { status: 'em_renovacao', vencimento: mais(8) }), HOJE, EM30).map(e => e.texto).join() === 'Em renovação');

console.log('As abas:');
const LISTA = [
  A('l1', LOC),                                                        // vigente, sem vencimento
  A('l2', SANIT, { vencimento: '2026-11-30' }),                        // vencido
  A('l3', FUNC, { vencimento: '2026-12-20' }),                         // vence em 30 dias
  A('l4', LOC, { status: 'em_renovacao', vencimento: '2027-03-01' }),  // em renovação
  A('l5', LOC, { status: 'encaminhado' }),                             // o primeiro, encaminhado
  A('l6', SANIT, { status: 'a_confirmar' }),                           // a confirmar
  A('b1', AVCB, { vencimento: '2026-10-01' }),                         // dos Bombeiros, vencido
  A('b2', AVCB, { vencimento: '2026-12-15' }),                         // dos Bombeiros, vence em 30 dias
  A('b3', 'APPCI', { orgao: 'Corpo de Bombeiros', status: 'em_renovacao' }),
  A('b4', AVCB, { status: 'encaminhado' }),                            // dos Bombeiros, mesmo "encaminhado"
];
const ids = aba => LISTA.filter(a => naAba(a, aba, D)).map(a => a.id).join();
chk('as abas, na ordem da tela', ABAS.join() === 'vencidos,prox30,vigentes,renovacao,encaminhados,aconfirmar,todos,bombeiros');
chk('Todos: só os do escritório', ids('todos') === 'l1,l2,l3,l4,l5,l6', ids('todos'));
chk('Bombeiros: só eles, com qualquer situação', ids('bombeiros') === 'b1,b2,b3,b4', ids('bombeiros'));
chk('Vencidos sem os dos Bombeiros', ids('vencidos') === 'l2', ids('vencidos'));
chk('Vencem em 30 dias sem os dos Bombeiros', ids('prox30') === 'l3', ids('prox30'));
chk('Vigentes: os vigentes do escritório (o sem vencimento e o que vence em 30 dias)', ids('vigentes') === 'l1,l3', ids('vigentes'));
chk('Em renovação sem os dos Bombeiros', ids('renovacao') === 'l4', ids('renovacao'));
chk('Encaminhados: o do escritório', ids('encaminhados') === 'l5', ids('encaminhados'));
chk('A confirmar', ids('aconfirmar') === 'l6', ids('aconfirmar'));
chk('aba que não existe: nada', ids('xyz') === '' && !naAba(null, 'todos', D));
const c = contarAbas(LISTA, D);
chk('os números do alto', JSON.stringify(c) === JSON.stringify({ vencidos: 1, prox30: 1, vigentes: 2, renovacao: 1, encaminhados: 1, aconfirmar: 1, todos: 6, bombeiros: 4 }), c);
chk('Todos + Bombeiros = a lista inteira', c.todos + c.bombeiros === LISTA.length);
chk('lista vazia ou nula: tudo zero', Object.values(contarAbas(null, D)).every(n => n === 0) && Object.keys(contarAbas([], D)).length === ABAS.length);

console.log(falhas ? `\n${falhas} falha(s)` : '\ntudo certo');
process.exit(falhas ? 1 : 0);
