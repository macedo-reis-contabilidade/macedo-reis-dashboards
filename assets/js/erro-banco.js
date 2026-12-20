// O erro do banco em português (20/12/2026, nas melhorias gerais que o Samuel pediu: "olhe pra todo sistema e pense no
// que e como melhorar"). As telas mostravam a mensagem do banco como ela veio, em inglês ("duplicate key value violates
// unique constraint…", "new row violates row-level security policy…", "Failed to fetch"), no aviso de baixo e nas janelas
// de alerta. Uma regra só pras telas: o que a pessoa entende e pode fazer. A mensagem que já vem em português (a das
// funções e dos gatilhos do banco, como "Hoje já foram 4 leituras pedidas…") fica como veio. Puro: sem banco e sem a tela.

// a mensagem do Postgres e do PostgREST vem em inglês e sem acento: com acento (ou com "não", "pra"), é das nossas
const EM_PORTUGUES = /[áéíóúâêôãõçà]|\b(nao|pra|pro)\b/i;
const TECNICA = /violates|constraint|row-level|permission denied|syntax|relation|column|function|operator/i;

/** O erro como a pessoa lê: o que aconteceu, numa frase curta, sem ponto final (quem chama monta a frase em volta). */
export function erroEmPortugues(erro) {
  if (erro == null || erro === '') return 'o sistema não respondeu';
  const msg = String((typeof erro === 'string' ? erro : (erro.message || erro.details || erro.hint)) || '').trim();
  const code = String((erro && typeof erro === 'object' && erro.code) || '');
  if (/failed to fetch|failed to send a request|networkerror|network request failed|load failed|fetch failed|err_internet|err_network/i.test(msg)) {
    return 'a internet ou o sistema não respondeu';
  }
  if (code === '57014' || /statement timeout|canceling statement due to/i.test(msg)) return 'o sistema demorou demais pra responder';
  if (code === 'PGRST301' || code === 'PGRST302' || /jwt expired|invalid jwt|not authenticated/i.test(msg)) return 'a sessão terminou: entre de novo';
  // a das nossas funções e gatilhos, já em português, fica como veio (sem o ponto final, que quem chama põe)
  if (msg && EM_PORTUGUES.test(msg) && !TECNICA.test(msg)) return msg.replace(/[.\s]+$/, '');
  if (code === '42501' || /row-level security|permission denied/i.test(msg)) return 'este login não tem permissão pra isso';
  if (code === '23505' || /duplicate key/i.test(msg)) return 'isso já está gravado (ficaria repetido)';
  if (code === '23503' || /foreign key/i.test(msg)) return 'outro registro do sistema depende disso';
  if (code === '23502' || /null value in column/i.test(msg)) return 'falta preencher um campo obrigatório';
  if (code === '23514' || /check constraint/i.test(msg)) return 'o sistema recusou um dos valores: confira os campos';
  if (code === '22001' || /value too long/i.test(msg)) return 'um dos textos passou do tamanho que o sistema aceita';
  if (['22P02', '22007', '22008', '22003'].includes(code) || /invalid input syntax|out of range|invalid date/i.test(msg)) {
    return 'um valor está num formato que o sistema não aceita (uma data ou um número)';
  }
  if (code === 'PGRST116') return 'o registro não existe mais (pode ter sido apagado)';
  if (code === 'PGRST204' || /could not find the .* column/i.test(msg)) return 'o sistema mudou: recarregue a página';
  return 'o sistema recusou' + (code ? ' (código ' + code + ')' : '');
}
