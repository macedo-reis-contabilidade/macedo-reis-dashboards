// =====================================================================
// As perguntas e os avisos do sistema (assets/js/dialogos.js, 23/12/2026):
//   node tests/dialogos.test.mjs
// O texto em duas partes, o sinal do aviso e, lendo o código das telas: a janela do navegador (confirm, prompt) não volta,
// toda pergunta tem o await — sem ele, a promessa vale "sim" e a tela exclui antes de a pessoa responder — e o que exclui
// ou remove vem no botão vermelho. A janela na tela: tests/harness/dialogos.py.
// =====================================================================
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { partesDoTexto, tomDoAviso } from '../assets/js/dialogos.js';

const raiz = fileURLToPath(new URL('../', import.meta.url));
let falhas = 0;
const ok = (c, nome, d) => { if (!c) falhas++; console.log((c ? '✓ ' : '✗ ') + nome + (c || d === undefined ? '' : ' → ' + JSON.stringify(d).slice(0, 400))); };
const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);

console.log('o texto em duas partes');
for (const [texto, titulo, resto] of [
  ['Concluir esta tarefa?', 'Concluir esta tarefa?', ''],
  ['Excluir esta tarefa e toda a sua linha do tempo? Esta ação não pode ser desfeita.', 'Excluir esta tarefa e toda a sua linha do tempo?', 'Esta ação não pode ser desfeita.'],
  ['Escreva o andamento.', 'Escreva o andamento.', ''],
  ['Não consegui salvar: sem internet. O texto ficou no campo: tente de novo.', 'Não consegui salvar: sem internet.', 'O texto ficou no campo: tente de novo.'],
  ['Remover EMPRESA A. B. LTDA deste mês?\n\nEla sai da base.', 'Remover EMPRESA A. B. LTDA deste mês?', 'Ela sai da base.'],
  ['Não consegui abrir a ficha de J. P. SILVA LTDA. Tente de novo.', 'Não consegui abrir a ficha de J. P. SILVA LTDA.', 'Tente de novo.'],
  ['A empresa do Sr. João já está na lista.', 'A empresa do Sr. João já está na lista.', ''],
  ['Qual é a empresa?\nSem cadastro no sistema.', 'Qual é a empresa?', 'Sem cadastro no sistema.'],
  ['Nova rotina', 'Nova rotina', ''],
  ['⚠ Provável folha em dobro em 2 meses\nset/26\nout/26', 'Provável folha em dobro em 2 meses', 'set/26\nout/26'],
  ['Preencha o nome da empresa/cliente (A1).', 'Preencha o nome da empresa/cliente (A1).', ''],
  // o ponto de um valor, de uma data ou de uma abreviação não corta a frase
  ['Lançar 3 vendas no Conta Azul, num total de R$ 1.234,56?', 'Lançar 3 vendas no Conta Azul, num total de R$ 1.234,56?', ''],
  ['Confira a data 23.12 do art. 5 antes de gravar.', 'Confira a data 23.12 do art. 5 antes de gravar.', ''],
  ['', '', ''], [null, '', ''], [undefined, '', ''], [42, '42', ''],
]) ok(igual(partesDoTexto(texto), { titulo, resto }), JSON.stringify(texto), partesDoTexto(texto));

console.log('o sinal do aviso');
for (const [texto, tom] of [
  ['Não consegui excluir a tarefa: sem internet.', 'erro'], ['Não deu pra enviar a pergunta agora.', 'erro'], ['Falha ao salvar: tempo esgotado', 'erro'], ['Erro: x', 'erro'], ['Não salvou: sem internet.', 'erro'],
  ['O caso foi criado, mas os serviços de sempre não entraram: sem internet.', 'cuidado'], ['Atenção: a cobrança desta tarefa segue na fila.', 'cuidado'], ['⚠ Confira', 'cuidado'], ['Não consegui salvar, mas o texto ficou no campo.', 'erro'],
  ['✓ Pronto', 'ok'], ['Tarefa recorrente criada. As tarefas nascem na Agenda.', 'ok'], ['2 regras recorrentes criadas.', 'ok'],
  ['Escreva o andamento.', 'aviso'], ['Informe o título.', 'aviso'], ['Nãotem nada aqui', 'aviso'], ['Faltam 2 campos', 'aviso'], ['', 'aviso'], [null, 'aviso'],
]) ok(tomDoAviso(texto) === tom, JSON.stringify(texto) + ' → ' + tom, tomDoAviso(texto));

console.log('no código das telas');
const lista = (pasta, fim) => readdirSync(raiz + pasta).filter(f => f.endsWith(fim)).map(f => pasta + f);
const arquivos = [...lista('', '.html'), ...lista('clientes/', '.html'), ...lista('assets/js/', '.js')];
// o código sem os comentários: o /* … */ e o // do fim da linha (o https:// de um texto e o accept="image/*" ficam)
const semComentarios = t => t.replace(/(^|[\s;{}(),>])\/\*[\s\S]*?\*\//g, '$1').replace(/(^|[\s;{}(),])\/\/[^\n]*/g, '$1');
/** Os argumentos de uma chamada, a partir do "(": conta os parênteses, pulando o que está em texto. */
function argumentos(t, i) {
  let n = 0, aspas = '';
  for (let k = i; k < t.length; k++) {
    const c = t[k];
    if (aspas) { if (c === '\\') k++; else if (c === aspas) aspas = ''; continue; }
    if (c === "'" || c === '"' || c === '`') aspas = c;
    else if (c === '(') n++;
    else if (c === ')' && --n === 0) return t.slice(i + 1, k);
  }
  return t.slice(i + 1);
}
const DAQUI = ['perguntar', 'pedirTexto', 'escolher', 'avisarNaTela'];
const doNavegador = [], semAwait = [], semImport = [], semVermelho = [], botaoVago = [];
let perguntas = 0;
for (const f of arquivos) {
  if (f === 'assets/js/dialogos.js') continue;
  const t = semComentarios(readFileSync(raiz + f, 'utf8'));
  // o módulo Reuniões está congelado: as quatro perguntas dele ficam como estão
  if (f !== 'comercial-reunioes.html') for (const m of t.matchAll(/(?<![\w$.])(?:window\.)?(confirm|prompt)\s*\(/g)) doNavegador.push(f + ': ' + t.slice(m.index, m.index + 60));
  const imp = t.match(/import\s*\{([^}]*)\}\s*from\s*'[^']*dialogos\.js'/);
  if (!imp) continue;
  const nomes = imp[1].split(',').map(x => x.trim()).filter(Boolean);
  for (const n of nomes) if (!DAQUI.includes(n)) semImport.push(f + ': ' + n);
  for (const nome of DAQUI) for (const m of t.matchAll(new RegExp('(?<![\\w$.])' + nome + '\\(', 'g'))) {
    perguntas++;
    const antes = t.slice(Math.max(0, m.index - 24), m.index), arg = argumentos(t, m.index + nome.length);
    if (!nomes.includes(nome)) semImport.push(f + ': ' + nome);
    // com o await na frente, ou devolvida por uma função de uma linha (e aí é quem a chama que espera, abaixo)
    if (!/await\s*$/.test(antes) && !/=>\s*$/.test(antes)) semAwait.push(f + ': ' + antes.trim() + nome + '(' + arg.slice(0, 50));
    if (nome === 'perguntar') {
      if (/^'(Excluir|Remover|Apagar|Desfazer|Desvincular)/.test(arg) && !/perigo: true/.test(arg)) semVermelho.push(f + ': ' + arg.slice(0, 60));
      if (!/\bsim: '/.test(arg)) botaoVago.push(f + ': ' + arg.slice(0, 60));
    }
  }
  // a pergunta guardada numa função (a do outro alvará com o mesmo número): cada chamada dela com o await
  for (const m of t.matchAll(/const (\w+) = \([^)]*\) => (?:perguntar|pedirTexto|escolher)\(/g)) {
    const chamadas = [...t.matchAll(new RegExp('(?<![\\w$.])' + m[1] + '\\(', 'g'))];
    ok(chamadas.length > 0 && chamadas.every(c => /await\s*$/.test(t.slice(Math.max(0, c.index - 10), c.index))), f + ': ' + m[1] + ', chamada sempre com o await', chamadas.length);
  }
}
ok(perguntas >= 75, 'as perguntas das telas foram achadas', perguntas);
ok(!doNavegador.length, 'nenhum confirm nem prompt do navegador fora das Reuniões', doNavegador);
ok(!semAwait.length, 'toda pergunta com o await', semAwait);
ok(!semImport.length, 'toda tela que pergunta importa o que usa', semImport);
ok(!semVermelho.length, 'o que exclui, remove, apaga ou desfaz vem no botão vermelho', semVermelho);
ok(!botaoVago.length, 'todo botão diz o que faz', botaoVago);

const guarda = readFileSync(raiz + 'assets/js/auth-guard.js', 'utf8');
ok(/import\('\.\/dialogos\.js'\)\.then\(m => m\.ligarAvisos\(\)\)\.catch\(/.test(guarda), 'o auth-guard liga os avisos, sem derrubar a tela se o arquivo não vier');
ok(/window\.__dialogosDoNavegador === undefined\) window\.__dialogosDoNavegador = true/.test(readFileSync(raiz + 'tests/harness/supabase.mock.js', 'utf8')), 'os testes de tela respondem às janelas do navegador');

console.log(falhas ? '\n' + falhas + ' FALHA(S)' : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
