// ============================================================
// MACEDO & REIS — Assistente: quanto a empresa deve na Receita, em texto (22/12/2026)
// A linha é a da receita_debitos: a leitura do relatório de situação fiscal que a ponte da Receita salva todo mês (a função
// debitos-receita). Puro: quem chama lê o banco com o login de quem pergunta. O valor é o do dia do relatório,
// com a multa e os juros até ali: o que foi pago ou parcelado depois ainda aparece, e o texto diz isso ao modelo.
// O DAS em aberto, mês a mês, é o da função das_em_aberto do banco, com as palavras das telas (assets/js/das-aberto.js).
// Testes: tests/assistente-debitos.test.mjs
// ============================================================
import { resumoDoDas, dasDoMes, mesesPorAno } from '../../../assets/js/das-aberto.js';

const NOMES = [[/^simples nac/i, 'Simples Nacional'], [/^cp-?segur/i, 'INSS dos segurados'], [/^cp-?patron/i, 'INSS da empresa'], [/^cp-?terc/i, 'INSS, a parte dos terceiros']];
const nomeDoTributo = s => { const t = String(s || '').trim(), n = NOMES.find(([re]) => re.test(t)); return n ? n[1] : t || 'outro'; };
const mesDe = d => { const k = d && d.pa && d.pa.t === 'mes' ? String(d.pa.k || '') : ''; return /^\d{4}-\d{2}$/.test(k) ? k : null; };
const mesBR = m => m.slice(5, 7) + '/' + m.slice(0, 4);

/** Os débitos juntos por tributo, o maior primeiro: [{ nome, n, valor, de, ate }] (os meses, quando o período é um mês). */
export function porTributo(debitos) {
  const m = new Map();
  for (const d of Array.isArray(debitos) ? debitos : []) {
    if (!d || d.valor == null || !Number.isFinite(Number(d.valor))) continue;
    const v = Number(d.valor);
    const nome = nomeDoTributo(d.sigla), g = m.get(nome) || { nome, n: 0, cent: 0, meses: [] };
    g.n++; g.cent += Math.round(v * 100); const c = mesDe(d); if (c) g.meses.push(c);
    m.set(nome, g);
  }
  return [...m.values()].map(g => { const ms = g.meses.sort(); return { nome: g.nome, n: g.n, valor: g.cent / 100, de: ms[0] || null, ate: ms[ms.length - 1] || null }; }).sort((a, b) => b.valor - a.valor);
}

/** "EM ABERTO na Receita Federal: R$ … no relatório de …: INSS dos segurados R$ …". Sem a linha, ''. `brl` e `dataBR` são os de quem chama. */
export function textoDosDebitos(l, { brl, dataBR }) {
  if (!l) return '';
  const aberto = Number(l.em_aberto) || 0, sem = Number(l.sem_valor) || 0, dia = dataBR(String(l.relatorio_em || '').slice(0, 10));
  const semTxt = sem ? sem + (sem === 1 ? ' item sem valor no relatório' : ' itens sem valor no relatório') + ' (dívida ativa da PGFN ou processo fiscal)' : '';
  if (!aberto) return 'em aberto na Receita: nada com valor no relatório de ' + dia + (semTxt ? ', e ' + semTxt : '');
  const partes = porTributo(l.debitos).slice(0, 6).map(g => g.nome + ' ' + brl(g.valor) + (g.de ? ' (' + (g.de === g.ate ? mesBR(g.de) : g.n + ' débitos, de ' + mesBR(g.de) + ' a ' + mesBR(g.ate)) + ')' : ''));
  return 'EM ABERTO na Receita Federal: ' + brl(aberto) + ' no relatório de ' + dia + ', com a multa e os juros até esse dia (o que foi pago ou parcelado depois ainda aparece)'
    + (partes.length ? ': ' + partes.join(' · ') : '') + (Number(l.parcelas) > 0 ? ' · parcelas de parcelamento em atraso ' + brl(l.parcelas) : '') + (semTxt ? ' · mais ' + semTxt : '');
}

/** O DAS em aberto, com o que explica os outros meses que o PGDAS mostra sem pagar. `das`: o de lerDas (o SEM_DAS = lida e sem
 *  nada a dizer; null = a leitura falhou, e volta ''). `dataBR` é o de quem chama. */
export function textoDoDas(das, { dataBR }) {
  if (!das) return '';
  const dia = das.em ? ' de ' + dataBR(das.em) : '', partes = [], semValor = das.abertos.filter(a => a.v == null);
  if (das.abertos.length) {
    partes.push(resumoDoDas(das) + (semValor.length === das.abertos.length
      ? (das.em ? ' (sem pagar na consulta do PGDAS; venceu depois do relatório' + dia + ', que ainda não diz o valor)' : ' (pela consulta do PGDAS: a situação fiscal desta empresa ainda não foi lida, então sem o valor)')
      : ' (pelo relatório de situação fiscal' + dia + ', com a multa e os juros até esse dia)'));
  } else partes.push('DAS: nenhum mês em aberto');
  if (das.fora.length) partes.push('fora do relatório' + dia + ' (o PGDAS mostra sem pagar, mas está parcelado, na PGFN ou já foi pago — não é DAS em aberto): ' + mesesPorAno(das.fora));
  if (das.esperando.length) partes.push('venceu há pouco e aparece sem pagar na consulta (as guias pagas são lidas no dia 25 — não diga que está em aberto): ' + mesesPorAno(das.esperando));
  if (das.pagosDepois.length) partes.push('pago depois do relatório' + dia + ': ' + mesesPorAno(das.pagosDepois));
  return partes.join('; ');
}

/** O DAS de um mês na linha do PGDAS: ", DAS pago", ", DAS em aberto: R$ …"; '' quando não há o que dizer. */
export function dasNaLinha(das, competencia, dasPago, hoje) {
  const d = dasDoMes(das, competencia, dasPago, hoje);
  return d ? ', DAS ' + d.texto : '';
}
