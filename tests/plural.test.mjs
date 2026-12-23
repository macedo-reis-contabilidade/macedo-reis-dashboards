// O número com o nome certo (23/12/2026, assets/js/plural.js): "1 tarefa criada", "3 tarefas criadas"; e nenhuma tela ou
// módulo volta a escrever "3 tarefa(s) criada(s)". Rodar com: node tests/plural.test.mjs
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { plural } from '../assets/js/plural.js';

const raiz = fileURLToPath(new URL('../', import.meta.url)).replace(/[\\/]$/, '');
let falhas = 0;
const chk = (nome, cond, extra) => { if (!cond) falhas++; console.log((cond ? '  ✓ ' : '  ✗ ') + nome + (!cond && extra !== undefined ? ' → ' + JSON.stringify(extra) : '')); };

chk('um no singular, os outros no plural (o zero também)', [0, 1, 2, 31].map(n => plural(n, 'tarefa criada', 'tarefas criadas')).join(' · ')
  === '0 tarefas criadas · 1 tarefa criada · 2 tarefas criadas · 31 tarefas criadas');
chk('o número que o banco manda como texto vale igual', plural('1', 'parcela', 'parcelas') === '1 parcela' && plural('10', 'parcela', 'parcelas') === '10 parcelas');
chk('só o texto que concorda, sem o número', plural.so(1, 'virou', 'viraram') === 'virou' && plural.so(2.5, 'dia-pessoa', 'dias-pessoa') === 'dias-pessoa');

// O que fica: a cláusula do contrato do kit, a pergunta do formulário da admissão e o Reuniões, congelado; e o
// dominio-relatorios.js, que as funções do Supabase leem num commit fixado (acerta-se na próxima vez que ele for mexido).
// A Ajuda conta o que as telas diziam em cada data.
const FICA = [['ajuda.html'], ['assets/js/dominio-relatorios.js'], ['assets/js/mei-ocupacoes.js'], ['comercial-reunioes.html'], ['dp-admissoes.html', 'tenham filho(s) menores'],
  ['clientes/editar.html', 'Registro de funcionário(s)'], ['clientes/editar.html', '15.1 O(s) sócio(s)']];
const FORA = new Set(['tests', '.harness', '.git', 'node_modules', '.claude', 'supabase', 'ponte', 'docs']);
const arquivos = dir => readdirSync(dir).flatMap(n => { const p = join(dir, n); return statSync(p).isDirectory() ? (FORA.has(n) ? [] : arquivos(p)) : /\.(html|js)$/.test(n) ? [p] : []; });
const achados = [];
for (const f of arquivos(raiz)) {
  const s = readFileSync(f, 'utf8'), nome = relative(raiz, f).replace(/\\/g, '/');
  // as funções que o arquivo tem: esc(s), norm(s)… não são texto
  const funcoes = new Set(['String', 'Number', 'Boolean', 'Date', 'Set', 'isNaN', 'parseFloat', 'parseInt', 'encodeURIComponent', ...[...s.matchAll(/(?:function|const|let|var|async)\s+([\wà-ú$]+)\s*(?:=\s*(?:async\s*)?(?:\(|[\w$]+\s*=>)|\()/g)].map(m => m[1]),
    ...[...s.matchAll(/import \{([^}]*)\}/g)].flatMap(m => m[1].split(',').map(x => x.trim().split(' as ').pop()))]);
  s.split('\n').forEach((l, i) => {
    if (/^\s*(\/\/|\*|\/\*|<!--)/.test(l)) return;
    for (const m of l.matchAll(/(?<![\wà-ú.$])([\wà-ú]{3,})\((?:s|es|ns|is|m|ões)\)/giu)) {
      if (funcoes.has(m[1])) continue;
      // (o comentário no fim da linha e o método escrito curto, preparar(s) {, também não são)
      if (/\/\/[^'"`]*$/.test(l.slice(0, m.index)) || /^\s*\{/.test(l.slice(m.index + m[0].length)) || FICA.some(([a, trecho]) => a === nome && (!trecho || l.includes(trecho)))) continue;
      achados.push(`${nome}:${i + 1} …${l.slice(Math.max(0, m.index - 30), m.index + m[0].length + 12)}`);
    }
  });
}
chk('nenhum "tarefa(s)" nas telas e nos módulos: use plural(n, um, vários)', achados.length === 0, achados.slice(0, 12));

console.log('\n' + (falhas ? falhas + ' falha(s).' : 'Tudo certo.'));
process.exit(falhas ? 1 : 0);
