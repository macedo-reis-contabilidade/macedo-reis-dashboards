// =====================================================================
// MACEDO & REIS — O número com o nome certo (23/12/2026)
// "1 tarefa criada", "3 tarefas criadas": nenhuma tela escreve mais "3 tarefa(s) criada(s)". O zero vai no plural.
//   plural(n, 'tarefa criada', 'tarefas criadas')
// Sem o número na frente (o texto que concorda com ele): plural.so(n, 'virou', 'viraram').
// O masculino e o feminino seguem com os parênteses, "Funcionário(a)": é nome de campo, não conta. Teste: tests/plural.test.mjs.
// =====================================================================
export function plural(n, um, varios) { return n + ' ' + plural.so(n, um, varios); }
plural.so = (n, um, varios) => (Number(n) === 1 ? um : varios);
