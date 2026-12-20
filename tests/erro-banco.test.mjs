// O erro do banco em português (assets/js/erro-banco.js, 20/12/2026): as mensagens que o Postgres, o PostgREST e o
// navegador devolvem em inglês viram uma frase que a pessoa entende; a das nossas funções, já em português, fica.
// Rodar com: node tests/erro-banco.test.mjs
import { erroEmPortugues, erroDaFuncao } from '../assets/js/erro-banco.js';

let falhas = 0;
const chk = (nome, cond, extra) => { if (!cond) falhas++; console.log((cond ? '  ✓ ' : '  ✗ ') + nome + (!cond && extra !== undefined ? ' → ' + JSON.stringify(extra) : '')); };
const ve = (erro, esperado) => { const r = erroEmPortugues(erro); return r === esperado ? true : (console.log('      veio: ' + JSON.stringify(r)), false); };

console.log('O erro do banco em português:');
chk('a rede que caiu (o fetch do navegador)', ve({ message: 'TypeError: Failed to fetch' }, 'a internet ou o sistema não respondeu')
  && ve({ message: 'NetworkError when attempting to fetch resource.' }, 'a internet ou o sistema não respondeu')
  && ve({ message: 'Load failed' }, 'a internet ou o sistema não respondeu')
  && ve(new Error('fetch failed'), 'a internet ou o sistema não respondeu')
  && ve({ name: 'FunctionsFetchError', message: 'Failed to send a request to the Edge Function' }, 'a internet ou o sistema não respondeu'));
chk('a função que respondeu com erro (o supabase-js não traz o porquê)', ve({ name: 'FunctionsHttpError', message: 'Edge Function returned a non-2xx status code' }, 'o sistema recusou'));
chk('o banco que demorou (57014)', ve({ code: '57014', message: 'canceling statement due to statement timeout' }, 'o sistema demorou demais pra responder'));
chk('a sessão vencida', ve({ code: 'PGRST301', message: 'JWT expired' }, 'a sessão terminou: entre de novo')
  && ve({ message: 'invalid JWT' }, 'a sessão terminou: entre de novo'));
chk('a regra de acesso (42501, a política da tabela)', ve({ code: '42501', message: 'new row violates row-level security policy for table "tarefas"' }, 'este login não tem permissão pra isso')
  && ve({ message: 'permission denied for table clientes' }, 'este login não tem permissão pra isso'));
chk('o repetido (23505)', ve({ code: '23505', message: 'duplicate key value violates unique constraint "x_key"' }, 'isso já está gravado (ficaria repetido)'));
chk('o ligado a outro registro (23503)', ve({ code: '23503', message: 'update or delete on table "a" violates foreign key constraint' }, 'outro registro do sistema depende disso'));
chk('o campo obrigatório (23502)', ve({ code: '23502', message: 'null value in column "cliente_id" of relation "faturaveis" violates not-null constraint' }, 'falta preencher um campo obrigatório'));
chk('a regra do valor (23514)', ve({ code: '23514', message: 'new row for relation "x" violates check constraint "y"' }, 'o sistema recusou um dos valores: confira os campos'));
chk('o texto comprido demais (22001)', ve({ code: '22001', message: 'value too long for type character varying(120)' }, 'um dos textos passou do tamanho que o sistema aceita'));
chk('a data ou o número no formato errado', ve({ code: '22P02', message: 'invalid input syntax for type uuid: "abc"' }, 'um valor está num formato que o sistema não aceita (uma data ou um número)')
  && ve({ code: '22008', message: 'date/time field value out of range: "2026-02-31"' }, 'um valor está num formato que o sistema não aceita (uma data ou um número)'));
chk('o registro que sumiu (PGRST116)', ve({ code: 'PGRST116', message: 'JSON object requested, multiple (or no) rows returned' }, 'o registro não existe mais (pode ter sido apagado)'));
chk('a coluna que o sistema não tem (a tela antiga no cache)', ve({ code: 'PGRST204', message: "Could not find the 'x' column of 'tarefas' in the schema cache" }, 'o sistema mudou: recarregue a página'));
chk('a mensagem das nossas funções, em português, fica (sem o ponto final)', ve({ code: 'P0001', message: 'Hoje já foram 4 leituras pedidas: a próxima é a das 7h de amanhã.' }, 'Hoje já foram 4 leituras pedidas: a próxima é a das 7h de amanhã')
  && ve({ code: '42501', message: 'Só os sócios veem o fechamento do mês.' }, 'Só os sócios veem o fechamento do mês')
  && ve({ code: '22023', message: 'A empresa não está no Controle das contabilidades' }, 'A empresa não está no Controle das contabilidades'));
chk('a técnica com acento no nome da tabela não passa por português', ve({ code: '42501', message: 'permission denied for relation "sessões"' }, 'este login não tem permissão pra isso'));
chk('o que não se conhece: a frase geral, com o código', ve({ code: 'XX000', message: 'internal error' }, 'o sistema recusou (código XX000)')
  && ve({ message: 'something odd' }, 'o sistema recusou'));
chk('sem erro nenhum', ve(null, 'o sistema não respondeu') && ve(undefined, 'o sistema não respondeu') && ve('', 'o sistema não respondeu'));
chk('o texto solto (o erro que já é uma frase)', ve('Failed to fetch', 'a internet ou o sistema não respondeu') && ve('Não deu: a empresa saiu.', 'Não deu: a empresa saiu'));

// a Edge Function que respondeu com erro: o porquê está no corpo da resposta (o error.context, um Response)
console.log('O erro de uma Edge Function:');
const httpErro = (status, corpo) => Object.assign(new Error('Edge Function returned a non-2xx status code'),
  { name: 'FunctionsHttpError', context: new Response(typeof corpo === 'string' ? corpo : JSON.stringify(corpo), { status }) });
const vf = async (args, esperado) => { const r = await erroDaFuncao(...args); return r === esperado ? true : (console.log('      veio: ' + JSON.stringify(r)), false); };
chk('o porquê da função, em português, sai como ela escreveu', await vf([httpErro(400, { error: 'O arquivo não é um PDF.' })], 'O arquivo não é um PDF')
  && await vf([httpErro(502, { erro: 'A leitura com IA não respondeu agora.' })], 'A leitura com IA não respondeu agora')
  && await vf([httpErro(422, { error: { message: 'Competência inválida.' } })], 'Competência inválida'));
chk('o porquê em inglês que a regra conhece vira português', await vf([httpErro(401, { code: 401, message: 'Invalid JWT' })], 'a sessão terminou: entre de novo'));
chk('sem o porquê no corpo, o status diz', await vf([httpErro(413, 'Request Entity Too Large')], 'o arquivo é grande demais pro sistema')
  && await vf([httpErro(403, '')], 'este login não tem permissão pra isso')
  && await vf([httpErro(429, { error: 'Too Many Requests' })], 'muitos pedidos seguidos: espere um pouco e tente de novo')
  && await vf([httpErro(504, '<html>Gateway Timeout</html>')], 'o sistema não conseguiu responder agora: tente de novo em instantes')
  && await vf([httpErro(546, { error: 'WORKER_LIMIT' })], 'o sistema não conseguiu responder agora: tente de novo em instantes'));
chk('o status 4xx sem regra e o porquê em inglês: a frase geral', await vf([httpErro(400, { error: 'bad thing' })], 'o sistema recusou'));
chk('a função que respondeu 200 com o erro dentro (o data)', await vf([null, { erro: 'Hoje já foram 4 leituras pedidas.' }], 'Hoje já foram 4 leituras pedidas')
  && await vf([null, { error: 'Failed to fetch' }], 'a internet ou o sistema não respondeu'));
chk('a rede que caiu (FunctionsFetchError, sem resposta)', await vf([Object.assign(new Error('Failed to send a request to the Edge Function'), { name: 'FunctionsFetchError', context: new TypeError('Failed to fetch') })], 'a internet ou o sistema não respondeu'));
const lido = httpErro(400, { error: 'O CNPJ não confere.' }); await lido.context.text();
chk('o corpo que alguém já leu: o status decide', await vf([lido], 'o sistema recusou'));
chk('o erro sem a resposta (o dublê dos testes de tela) fica como o erroEmPortugues', await vf([{ message: 'função x fora do harness' }], 'função x fora do harness')
  && await vf([null, null], 'o sistema não respondeu'));

console.log(falhas ? '\n' + falhas + ' falha(s).' : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
