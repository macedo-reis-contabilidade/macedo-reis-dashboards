// As consultas do código contra o banco de verdade (22/12/2026): cada .from('tabela').metodo(…) e cada .rpc('função', …) das
// telas e dos módulos, sem rodar nada — a coluna que não existe, a tabela, a relação e a função —, e a lista do que o assistente
// lê. A lista das colunas é a do tests/harness/esquema.mock.js; o banco falso dos testes de tela confere as que eles rodam, e
// aqui vão também as que nenhum teste roda. O que não dá pra ler parado (a tabela ou a linha que vem numa variável) é contado,
// não falha. Coluna nova: refaça a lista depois da migração (tests/harness/esquema-gravar.mjs diz como).
import fs from 'node:fs'; import path from 'node:path';
import { faltaNaConsulta, faltaNaFuncao, faltaNoSelect, temTabela } from './harness/conferir-esquema.js';
import { TABELAS as LISTA_BRANCA } from '../supabase/functions/assistente/ferramentas.js';
const RAIZ = path.resolve(new URL('..', import.meta.url).pathname);
let falhas = 0;
const confere = (nome, ok, detalhe = '') => { console.log(ok ? '  ✓' : '  ✗', nome + (ok || !detalhe ? '' : ' → ' + detalhe)); if (!ok) falhas++; };
const erro = e => (e ? e.message : null);

console.log('A regra:');
confere('a coluna que existe passa, com o apelido, a conversão, o caminho do JSON e a relação',
  !faltaNoSelect('tarefas', '*, titulo, quando:created_at, prazo::text, clientes(id, nome_principal)') && !faltaNaConsulta('receita_debitos', 'select', ["dados->'debitos', em_aberto"]));
confere('a que não existe volta como no Supabase', faltaNaConsulta('tarefas', 'select', ['id, created_att'])?.code === '42703' && erro(faltaNaConsulta('tarefas', 'order', ['updated_at'])) === 'column tarefas.updated_at does not exist');
confere('a coluna errada da relação e a relação que não há', /clientes\.nome does not exist/.test(erro(faltaNoSelect('tarefas', 'id, clientes(nome)'))) && faltaNoSelect('tarefas', 'id, noticias(id)')?.code === 'PGRST200');
confere('o or, o match, o gravar e a chave do upsert', !!faltaNaConsulta('tarefas', 'or', ['prazo.is.null,sumiu.eq.1']) && !faltaNaConsulta('tarefas', 'or', ['prazo.is.null,prazo.gt.2026-01-01'])
  && faltaNaConsulta('tarefas', 'insert', [[{ titulo: 'x' }, { titulo: 'y', sumiu: 1 }]])?.code === 'PGRST204' && !!faltaNaConsulta('contabil_meses', 'upsert', [{ cliente_id: 1 }, { onConflict: 'cliente_id,mes' }]));
confere('a tabela e a função que não há, e o argumento errado', faltaNaConsulta('sumida', 'select', ['*'])?.code === 'PGRST205' && !!faltaNaFuncao('sumida', {}) && !!faltaNaFuncao('das_em_aberto', { cliente: 1 }) && !faltaNaFuncao('das_em_aberto', { p_cliente: 1 }));

// ---- o código, lido parado ----
const arqs = [];
(function anda(d) {
  for (const n of fs.readdirSync(d)) {
    if (/^(node_modules|\.git|\.harness|tests|docs|ponte|scripts|supabase)$/.test(n)) continue;
    const p = path.join(d, n);
    if (fs.statSync(p).isDirectory()) anda(p); else if (/\.(html|m?js)$/.test(n)) arqs.push([path.relative(RAIZ, p), fs.readFileSync(p, 'utf8')]);
  }
})(RAIZ);
// pula um texto entre aspas (ou o modelo `…${}…`), do abre ao fecha: devolve a posição do fecha
function pulaTexto(s, i) { const q = s[i++]; while (i < s.length && s[i] !== q) { if (s[i] === '\\') i++; else if (q === '`' && s[i] === '$' && s[i + 1] === '{') i = fecha(s, i + 1); i++; } return i; }
// do abre-parênteses, colchete ou chave ao par dele
function fecha(s, i) {
  for (let n = 0; i < s.length; i++) {
    const c = s[i];
    if (c === '"' || c === "'" || c === '`') { i = pulaTexto(s, i); continue; }
    if (c === '/' && s[i + 1] === '/') { const f = s.indexOf('\n', i); if (f < 0) return s.length; i = f; continue; }
    if (c === '/' && s[i + 1] === '*') { i = s.indexOf('*/', i) + 1; continue; }
    if ('([{'.includes(c)) n++; else if (')]}'.includes(c) && --n === 0) return i;
  }
  return s.length;
}
function separa(a) {   // os argumentos, ou os itens de um objeto, pela vírgula de fora
  const out = []; let ini = 0;
  for (let i = 0; i < a.length; i++) { const c = a[i]; if (c === '"' || c === "'" || c === '`') i = pulaTexto(a, i); else if ('([{'.includes(c)) i = fecha(a, i); else if (c === ',') { out.push(a.slice(ini, i)); ini = i + 1; } }
  if (a.slice(ini).trim()) out.push(a.slice(ini));
  return out.map(x => x.trim());
}
// as constantes de texto e de lista (COLS = '…' + '…', CAMPOS = ['…', …]), com o lugar de cada uma
const consts = new Map();
for (const [arq, s] of arqs) for (const m of s.matchAll(/(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(?=['"`[A-Z])/g)) {
  const ini = m.index + m[0].length; let f = ini;
  for (; f < s.length; f++) {
    const c = s[f];
    if (c === ';' || (c === '\n' && !/^\s*[+.]/.test(s.slice(f + 1, f + 60)) && !/[+,(]\s*$/.test(s.slice(Math.max(ini, f - 5), f)))) break;
    if (c === '"' || c === "'" || c === '`') f = pulaTexto(s, f); else if ('([{'.includes(c)) f = fecha(s, f);
  }
  if (!consts.has(m[1])) consts.set(m[1], []);
  consts.get(m[1]).push({ arq, pos: m.index, expr: s.slice(ini, f) });
}
// a constante que vale ali: a última do arquivo antes do uso; sem ela no arquivo, a de outro (a importada)
function daConst(nome, arq, pos) { const cs = consts.get(nome) || [], aqui = cs.filter(x => x.arq === arq); return aqui.filter(x => x.pos < pos).pop() || aqui[0] || cs[0] || null; }
// o texto de uma expressão ('a' + COLS + `…${X}`), ou nulo quando depende do que roda
function valor(e, arq, pos, prof = 0) {
  e = e.trim(); if (prof > 5 || !e) return null;
  let out = '', i = 0;
  while (i < e.length) {
    const c = e[i];
    if (c === "'" || c === '"' || c === '`') {
      const f = pulaTexto(e, i); let t = e.slice(i + 1, f), falta = false;
      if (c === '`') t = t.replace(/\$\{([^{}]*)\}/g, (_, x) => { const v = valor(x, arq, pos, prof + 1); if (v == null) falta = true; return v; });
      if (falta) return null; out += t.replace(/\\(.)/g, '$1'); i = f + 1;
    } else {
      const m = /^([A-Za-z_$][\w$]*)/.exec(e.slice(i)); let itens = null, resto;
      if (c === '[') { const f = fecha(e, i); itens = lista(e.slice(i, f + 1), arq, pos, prof + 1); resto = f + 1; }
      else if (m) resto = i + m[0].length; else return null;
      const j = /^\.join\(\s*(['"`])(.*?)\1\s*\)/.exec(e.slice(resto));
      if (j) { itens ||= lista(m[1], arq, pos, prof + 1); if (itens.some(v => v == null)) return null; out += itens.join(j[2]); i = resto + j[0].length; }
      else { if (!m) return null; const k = daConst(m[1], arq, pos), v = k && valor(k.expr, k.arq, k.pos, prof + 1); if (v == null) return null; out += v; i = resto; }
    }
    while (/\s/.test(e[i] || '')) i++;
    if (i < e.length) { if (e[i] !== '+') return null; i++; while (/\s/.test(e[i] || '')) i++; }
  }
  return out;
}
function lista(e, arq, pos, prof) {
  e = e.trim(); if (prof > 6) return [null];
  if (/^[A-Za-z_$][\w$]*$/.test(e)) { const k = daConst(e, arq, pos); return k ? lista(k.expr, k.arq, k.pos, prof + 1) : [null]; }
  if (e[0] !== '[') return [null];
  return separa(e.slice(1, fecha(e, 0))).flatMap(x => (x.startsWith('...') ? lista(x.slice(3), arq, pos, prof + 1) : [valor(x, arq, pos, prof + 1)]));
}
const chaves = o => Object.fromEntries(separa(o.slice(1, fecha(o, 0))).map(p => /^(?:(['"`])(.+?)\1|(\w+))\s*(?::|\(|$)/.exec(p)).filter(Boolean).map(k => [k[2] || k[3], 1]));
const achados = []; let consultas = 0, paradas = 0;
for (const [arq, s] of arqs) {
  const onde = i => arq + ':' + s.slice(0, i).split('\n').length, ve = (i, e) => { if (e) achados.push(onde(i) + ' ' + e.message); };
  for (const m of s.matchAll(/(\w*)\s*\.from\(\s*(?=['"`A-Za-z_$])/g)) {
    if (/^(Array|Object|Buffer|storage|\w*Array)$/.test(m[1])) continue;
    const abre = s.indexOf('(', m.index), f0 = fecha(s, abre), t = valor(s.slice(abre + 1, f0), arq, m.index);
    if (t == null) { if (/^\w+$/.test(s.slice(abre + 1, f0).trim())) paradas++; continue; }
    if (!/^\w+$/.test(t)) continue;
    consultas++; ve(m.index, temTabela(t) ? null : faltaNaConsulta(t, 'select'));
    if (!temTabela(t)) continue;
    for (let i = f0 + 1; ;) {
      const mm = /^(?:\s|\/\/[^\n]*\n|\/\*[\s\S]*?\*\/)*\.(\w+)\(/.exec(s.slice(i, i + 3000)); if (!mm) break;
      const p0 = i + mm[0].length - 1, p1 = fecha(s, p0), args = separa(s.slice(p0 + 1, p1)), op = mm[1]; i = p1 + 1;
      if (!args.length) continue;
      if (/^(insert|update|upsert|match)$/.test(op)) {
        const o = args[0], linhas = o[0] === '{' ? [o] : o[0] === '[' ? separa(o.slice(1, -1)).filter(x => x[0] === '{') : [];
        if (!linhas.length) paradas++;
        for (const l of linhas) ve(m.index, faltaNaConsulta(t, op, [chaves(l), { onConflict: /onConflict:\s*(['"`])(.+?)\1/.exec(args[1] || '')?.[2] }]));
      } else {
        const v = valor(args[0], arq, m.index);
        if (v == null) { if (/^(select|order|eq|in|is|gte?|lte?|neq|or)$/.test(op)) paradas++; continue; }
        ve(m.index, faltaNaConsulta(t, op, [v, /referencedTable|foreignTable/.test(args[1] || '') ? { referencedTable: 1 } : undefined]));
      }
    }
  }
  for (const m of s.matchAll(/\.rpc\(\s*(['"`])(\w+)\1/g)) {
    const abre = s.indexOf('(', m.index), args = separa(s.slice(abre + 1, fecha(s, abre))); consultas++;
    ve(m.index, faltaNaFuncao(m[2], args[1]?.[0] === '{' ? chaves(args[1]) : {}));
  }
}
console.log('O código das telas (' + arqs.length + ' arquivos):');
confere('as ' + consultas + ' consultas pedem só o que o banco tem', consultas > 800 && !achados.length, achados.slice(0, 12).join(' · ') + ' (coluna nova? refaça a lista: tests/harness/esquema-gravar.mjs)');
console.log('    ' + paradas + ' trechos vêm de uma variável (os testes de tela conferem quando rodam)');

console.log('O que o assistente lê:');
const ruins = Object.entries(LISTA_BRANCA).flatMap(([t, d]) => (temTabela(t) ? [...d.cols, ...(d.padrao || []), ...(d.arrays || [])].map(c => faltaNaConsulta(t, 'select', [c])) : [faltaNaConsulta(t, 'select')]).filter(Boolean).map(erro));
confere('as colunas das ' + Object.keys(LISTA_BRANCA).length + ' tabelas da lista', !ruins.length, ruins.slice(0, 8).join(' · '));

if (falhas) { console.error('\n' + falhas + ' falha(s)'); process.exit(1); }
console.log('\nTudo certo.');
