// Refaz o tests/harness/esquema.mock.js: a lista das colunas do banco de verdade que o banco falso dos testes usa (22/12/2026).
// Depois de uma migração que põe, tira ou muda o nome de uma tabela, uma coluna ou uma função que uma tela usa:
//   1. rode no banco do escritório (só lê; pelo conector, com o resultado salvo num arquivo):
//        select jsonb_build_object(
//          'tabelas', (select jsonb_object_agg(t, c) from (select c.relname t, string_agg(a.attname, ' ' order by a.attnum) c
//             from pg_class c join pg_attribute a on a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped
//             where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'v', 'm', 'p') group by 1) x),
//          'funcoes', (select jsonb_object_agg(f, a) from (select p.proname f, coalesce(array_to_string(p.proargnames, ' '), '') a
//             from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prokind = 'f'
//             and has_function_privilege('authenticated', p.oid, 'execute')) y),
//          'chaves', (select jsonb_agg(distinct jsonb_build_array(c.conrelid::regclass::text, c.confrelid::regclass::text)) from pg_constraint c
//             where c.contype = 'f' and c.connamespace = 'public'::regnamespace)) as esquema
//   2. node tests/harness/esquema-gravar.mjs <o arquivo do resultado>
// Só entram as tabelas e as funções que as telas e o assistente citam (o repositório é público): a que uma tela passa a usar entra ao refazer.
import fs from 'node:fs'; import path from 'node:path';
const RAIZ = path.resolve(new URL('../..', import.meta.url).pathname), bruto = fs.readFileSync(process.argv[2], 'utf8');
// o resultado do conector vem dentro de um texto ({ result: '…[{"esquema":{…}}]…' }); o JSON puro também serve
const achar = v => { if (typeof v === 'string') { const i = v.indexOf('[{'), f = v.lastIndexOf('}]'); return achar(JSON.parse(i >= 0 ? v.slice(i, f + 2) : v)); }
  if (Array.isArray(v)) return achar(v[0]); return v.tabelas ? v : achar(v.esquema || v.result || v.text); };
const e = achar(JSON.parse(bruto));
let codigo = ''; const anda = d => { for (const n of fs.readdirSync(d)) { if (/^(node_modules|\.git|\.harness|tests|docs|ponte|supabase)$/.test(n)) continue; const p = path.join(d, n); if (fs.statSync(p).isDirectory()) anda(p); else if (/\.(html|m?js|ts)$/.test(n)) codigo += fs.readFileSync(p, 'utf8'); } };
anda(RAIZ); anda(path.join(RAIZ, 'supabase/functions/assistente'));   // as telas e a lista do que o assistente lê
const citada = n => new RegExp('[\'"`/]' + n + '[\'"`?]').test(codigo) || new RegExp('(^|[\\s{,])' + n + ':\\s*\\{').test(codigo);
const usa = o => Object.fromEntries(Object.entries(o).filter(([n]) => citada(n)).sort(([a], [b]) => (a < b ? -1 : 1)));
const tabelas = usa(e.tabelas), chaves = {};
for (const [a, b] of e.chaves) for (const [x, y] of [[a, b], [b, a]]) if (tabelas[x] && tabelas[y]) (chaves[x] ||= new Set()).add(y);
const obj = o => '{\n' + Object.entries(o).map(([k, v]) => '  ' + k + ": '" + (v instanceof Set ? [...v].sort().join(' ') : v) + "',").join('\n') + '\n}';
fs.writeFileSync(path.join(RAIZ, 'tests/harness/esquema.mock.js'), '// Gerado por tests/harness/esquema-gravar.mjs (lá, como refazer): as tabelas, as colunas e as funções do banco de verdade que o\n'
  + '// código usa, só os nomes. Não se edita à mão, fora a coluna nova de um rascunho que ainda espera a migração.\n'
  + 'export const TABELAS = ' + obj(tabelas) + ';\nexport const FUNCOES = ' + obj(usa(e.funcoes)) + ';\nexport const CHAVES = ' + obj(Object.fromEntries(Object.entries(chaves).sort(([a], [b]) => (a < b ? -1 : 1)))) + ';\n');
console.log(Object.keys(tabelas).length + ' tabelas de ' + Object.keys(e.tabelas).length + ', ' + Object.keys(usa(e.funcoes)).length + ' funções de ' + Object.keys(e.funcoes).length);
