// Confere uma consulta contra o esquema do banco de verdade (tests/harness/esquema.mock.js, 22/12/2026): a coluna, a tabela, a
// relação e a função que não existem lá. O banco falso (supabase.mock.js) devolvia qualquer coluna que a tela pedisse, e o erro
// só aparecia no ar: agora ele responde como o Supabase, com o mesmo erro, e o teste da tela falha. O tests/esquema.test.mjs usa
// a mesma regra no código que os testes não rodam. Puro, sem DOM e sem banco.
import { TABELAS, FUNCOES, CHAVES } from './esquema.mock.js';

const lista = s => new Set(String(s || '').split(' ').filter(Boolean));
const COLS = new Map(Object.entries(TABELAS).map(([t, c]) => [t, lista(c)]));
const ARGS = new Map(Object.entries(FUNCOES).map(([f, a]) => [f, lista(a)]));
const LIGADAS = new Map(Object.entries(CHAVES).map(([t, a]) => [t, lista(a)]));
export const temTabela = t => COLS.has(t);

// as partes de um select, sem quebrar as de dentro dos parênteses: 'id, clientes(nome, cidade)' → ['id', 'clientes(nome, cidade)']
function partes(s) {
  const out = []; let n = 0, cur = '';
  for (const ch of String(s || '')) { if (ch === '(') n++; if (ch === ')') n--; if (ch === ',' && !n) { out.push(cur); cur = ''; } else cur += ch; }
  return [...out, cur].map(p => p.trim()).filter(Boolean);
}
const semTabela = t => ({ code: 'PGRST205', message: "Could not find the table 'public." + t + "' in the schema cache" });
const semColuna = (t, c) => ({ code: '42703', message: 'column ' + t + '.' + c + ' does not exist' });
// a coluna sem o caminho do JSON e sem a conversão: dados->'x' e valor::text são a coluna dados e a valor
const nua = c => String(c).split(/->|::/)[0].trim();
const aColuna = (t, c) => (COLS.get(t).has(nua(c)) ? null : semColuna(t, nua(c)));

export function faltaNoSelect(t, s) {
  if (!COLS.has(t)) return semTabela(t);
  for (const p of partes(s)) {
    if (p === '*' || /^(\w+:)?count(\(\))?$/.test(p)) continue;
    const m = /^(?:\.\.\.)?(?:\w+\s*:\s*)?(\w+)(?:!\w+)*\s*\(([\s\S]*)\)$/.exec(p);
    if (m) {   // a relação: outra tabela ligada por uma chave
      if (!LIGADAS.get(t)?.has(m[1])) return { code: 'PGRST200', message: "Could not find a relationship between '" + t + "' and '" + m[1] + "' in the schema cache" };
      const e = COLS.has(m[1]) ? faltaNoSelect(m[1], m[2]) : null;
      if (e) return e;
      continue;
    }
    const e = aColuna(t, p.replace(/^\w+\s*:(?!:)\s*/, ''));   // 'apelido:coluna'
    if (e) return e;
  }
  return null;
}

const FILTROS = new Set(['eq', 'neq', 'gt', 'gte', 'lt', 'lte', 'like', 'ilike', 'is', 'in', 'contains', 'containedBy', 'overlaps', 'not', 'filter', 'order']);
// um passo da consulta: op = 'select', 'eq', 'insert'…, args = o que foi passado; devolve o erro do banco, ou null
export function faltaNaConsulta(t, op, args = []) {
  if (!COLS.has(t)) return semTabela(t);
  const a = args[0];
  if (op === 'select') return typeof a === 'string' ? faltaNoSelect(t, a) : null;
  if (FILTROS.has(op)) {
    if (typeof a !== 'string' || args[1]?.referencedTable || args[1]?.foreignTable) return null;
    const ponto = /^(\w+)\.(\w+)/.exec(a);   // 'clientes.status': a coluna da relação
    return ponto ? (COLS.has(ponto[1]) ? aColuna(ponto[1], ponto[2]) : semTabela(ponto[1])) : aColuna(t, a);
  }
  if (op === 'or') {
    for (const m of String(a || '').matchAll(/(?:^|[,(])\s*(\w+)(?:->>?\w+)?\.(?:not\.)?(?:eq|neq|gt|gte|lt|lte|like|ilike|is|in|cs|cd|ov|fts)\./g)) { const e = aColuna(t, m[1]); if (e) return e; }
    return null;
  }
  if (op === 'match' || op === 'insert' || op === 'update' || op === 'upsert') {
    for (const l of Array.isArray(a) ? a : [a]) for (const c of Object.keys(l && typeof l === 'object' ? l : {})) {
      if (!COLS.get(t).has(c)) return op === 'match' ? semColuna(t, c) : { code: 'PGRST204', message: "Could not find the '" + c + "' column of '" + t + "' in the schema cache" };
    }
    for (const c of String(op === 'upsert' ? args[1]?.onConflict || '' : '').split(',').map(x => x.trim()).filter(Boolean)) { const e = aColuna(t, c); if (e) return e; }
  }
  return null;
}
// a função do banco e os argumentos dela (só as que o login pode chamar estão na lista)
export function faltaNaFuncao(nome, args = {}) {
  const tem = ARGS.get(nome), nomes = Object.keys(args || {});
  return tem && nomes.every(k => tem.has(k)) ? null
    : { code: 'PGRST202', message: 'Could not find the function public.' + nome + '(' + nomes.join(', ') + ') in the schema cache' };
}
