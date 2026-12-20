// ============================================================
// MACEDO & REIS — A data no fim do texto (20/12/2026): "Ligar pro contador sexta" vira a tarefa "Ligar pro contador"
// pra sexta. A linha de anotar da Agenda lê o fim do que foi escrito: hoje, amanhã, depois de amanhã, o dia da semana
// (o próximo, nunca hoje: "sexta" numa sexta é a da semana que vem), "dia 28" (o próximo dia 28) e 28/12 ou 28/12/2026,
// com ou sem "pra", "para", "pro", "até", "na", "no" ou "em" antes (e o "o" ou o "a": "até o dia 20"). Depois de "de",
// "do", "da" ou de um "a" solto não vale ("as notas de sexta", "a guia do dia 20", "de segunda a sexta": é o assunto, não
// o prazo). A data que já passou não vale, e o dd/mm sem o ano só vale nos
// próximos 6 meses ("DCTF 01/12" escrito em dezembro não vira o dezembro do ano que vem). Sobra o título: sem ele, nada.
// Puro: sem tela nem banco. O dia de hoje vem de quem chama ('AAAA-MM-DD', o de Brasília). Teste: tests/data-no-texto.test.mjs.
// ============================================================

const SEMANA = { domingo: 0, segunda: 1, terca: 2, quarta: 3, quinta: 4, sexta: 5, sabado: 6 };
const PREFIXOS = new Set(['pra', 'para', 'pro', 'ate', 'na', 'no', 'em']);
const ARTIGOS = new Set(['o', 'a']);   // "até o dia 20", "até a sexta"
const ASSUNTO = new Set(['de', 'do', 'da', 'dos', 'das']);
export const DIAS_SEM_ANO = 183;   // o dd/mm sem o ano vale até daqui a uns 6 meses

const semAcento = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const doDia = s => { const [a, m, d] = s.split('-').map(Number); return new Date(a, m - 1, d, 12); };
const ymd = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const somar = (d, n) => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, 12); return x; };
// a data existe? (31/02 não)
function data(ano, mes, dia){
  const x = new Date(ano, mes - 1, dia, 12);
  return x.getFullYear() === ano && x.getMonth() === mes - 1 && x.getDate() === dia ? x : null;
}

// o dia da semana de uma palavra: "sexta", "sexta-feira"; e quantas palavras ele ocupa ("sexta feira" são duas)
function diaDaSemana(palavras){
  const ult = palavras[palavras.length - 1];
  const junto = /^([a-z]+)-feira$/.exec(ult);
  if (junto && SEMANA[junto[1]] >= 1 && SEMANA[junto[1]] <= 5) return { dia: SEMANA[junto[1]], n: 1 };
  if (ult === 'feira' && palavras.length >= 2 && SEMANA[palavras[palavras.length - 2]] >= 1 && SEMANA[palavras[palavras.length - 2]] <= 5) return { dia: SEMANA[palavras[palavras.length - 2]], n: 2 };
  if (Object.prototype.hasOwnProperty.call(SEMANA, ult)) return { dia: SEMANA[ult], n: 1 };
  return null;
}

// a data das últimas palavras (já sem acento e minúsculas): { data: Date, n: quantas palavras } ou null
function dataDoFim(p, hoje){
  const ult = p[p.length - 1], k = p.length;
  if (k >= 3 && p[k - 3] === 'depois' && p[k - 2] === 'de' && ult === 'amanha') return { data: somar(hoje, 2), n: 3 };
  if (ult === 'amanha') return { data: somar(hoje, 1), n: 1 };
  if (ult === 'hoje') return { data: hoje, n: 1 };
  const sem = diaDaSemana(p);
  if (sem) return { data: somar(hoje, ((sem.dia - hoje.getDay() + 7) % 7) || 7), n: sem.n };
  if (k >= 2 && p[k - 2] === 'dia' && /^\d{1,2}$/.test(ult)) {
    const n = Number(ult);
    if (n < 1 || n > 31) return null;
    for (let i = 0; i <= 12; i++) {   // o próximo mês que tem esse dia, a partir de hoje
      const mes = new Date(hoje.getFullYear(), hoje.getMonth() + i, 1, 12);
      const y = data(mes.getFullYear(), mes.getMonth() + 1, n);
      if (y && ymd(y) >= ymd(hoje)) return { data: y, n: 2 };
    }
    return null;
  }
  const m = /^(\d{1,2})\/(\d{1,2})(?:\/(\d{2}|\d{4}))?$/.exec(ult);
  if (m) {
    const dia = Number(m[1]), mes = Number(m[2]);
    if (m[3]) {
      const x = data(m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3]), mes, dia);
      return x && ymd(x) >= ymd(hoje) ? { data: x, n: 1 } : null;
    }
    let x = data(hoje.getFullYear(), mes, dia);
    if (x && ymd(x) < ymd(hoje)) x = data(hoje.getFullYear() + 1, mes, dia);
    if (!x || (x - hoje) / 864e5 > DIAS_SEM_ANO) return null;
    return { data: x, n: 1 };
  }
  return null;
}

// o texto e o dia de hoje ('AAAA-MM-DD') → { titulo, data: 'AAAA-MM-DD', trecho } (o trecho é o que saiu do texto) ou
// null quando o fim não é uma data que valha
export function dataNoFim(texto, hojeStr){
  const t = String(texto || '').replace(/\s+/g, ' ').trim();
  if (!t || !/^\d{4}-\d{2}-\d{2}$/.test(String(hojeStr || ''))) return null;
  const hoje = doDia(hojeStr);
  // as palavras, com onde cada uma começa no texto (a pontuação do fim não conta)
  const toks = [];
  for (const m of t.matchAll(/\S+/g)) toks.push({ ini: m.index, cru: m[0] });
  if (toks.length < 2) return null;
  const palavras = toks.map((x, i) => {
    let s = semAcento(x.cru);
    if (i === toks.length - 1) s = s.replace(/[.!?,;:]+$/, '');
    return s;
  });
  const achou = dataDoFim(palavras, hoje);
  if (!achou) return null;
  let ini = toks.length - achou.n, comPrefixo = false;
  if (ini > 1 && ARTIGOS.has(palavras[ini - 1]) && PREFIXOS.has(palavras[ini - 2])) { ini -= 2; comPrefixo = true; }
  else if (ini > 0 && PREFIXOS.has(palavras[ini - 1])) { ini -= 1; comPrefixo = true; }
  if (ini < 1) return null;   // sem título
  // "as notas de sexta" (o assunto) e "de segunda a sexta" (o período): fica tudo no título
  if (!comPrefixo && (ASSUNTO.has(palavras[ini - 1]) || ARTIGOS.has(palavras[ini - 1]))) return null;
  const titulo = t.slice(0, toks[ini].ini).replace(/[\s,;:–—-]+$/, '').trim();
  if (titulo.replace(/[^\p{L}\p{N}]/gu, '').length < 2) return null;
  return { titulo, data: ymd(achou.data), trecho: t.slice(toks[ini].ini) };
}

// a primeira letra em maiúscula (20/12/2026): a anotação rápida é digitada às pressas, e "ligar pro contador" vira
// "Ligar pro contador". O resto fica como veio (a sigla, o nome da empresa); o que começa com número, aspas ou símbolo
// fica, e a primeira palavra com maiúscula no meio também ("eSocial", "iPhone": é o nome assim)
export function comMaiuscula(t){
  const s = String(t == null ? '' : t);
  if (!/^\p{Ll}/u.test(s)) return s;
  const primeira = s.split(/\s/)[0];
  if (/\p{Lu}/u.test(primeira.slice(1))) return s;
  return s.charAt(0).toLocaleUpperCase('pt-BR') + s.slice(1);
}
