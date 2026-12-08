// ============================================================
// MACEDO & REIS — a contabilidade em dia pela ponte (07/12/2026)
// Os meses abertos de cada empresa do Controle das contabilidades, pelo código do Domínio, pra ponte do PC montar os
// arquivos de importação no jeito da Tele Ceva (o teste do fechamento, docs/FILA-CODE-2026-11-24-TESTE-FINAL.md).
// Vai só o código do Domínio, o grupo e os meses: nada de nome, documento ou valor.
// O grupo é o jeito de fazer, pelo banco na contabilidade (dominio_andamento), a mesma regra do raio-x de 07/12/2026:
//   1 só caixa (nunca teve banco, ou o banco parou mais de 3 meses antes do primeiro mês aberto)
//   2 o banco lançado até onde a contabilidade foi feita (ou com conta de banco lançada nos 12 meses, sem extrato)
//   3 o extrato importado
//   4 sem a contabilidade no Domínio (sem a foto do andamento)
// Puro: quem lê o banco é o servidor.js. Testes: tests/ponte-funcao.test.mjs.
// ============================================================

export const MES = /^\d{4}-(0[1-9]|1[0-2])$/;
export const MES_MINIMO = '2024-01';
const FECHADO = new Set(['feita', 'sem_movimento']);

/** O mês `n` meses antes de 'AAAA-MM' (ou depois, com n negativo). */
export function mesAntes(comp, n = 1) {
  const [a, m] = String(comp).split('-').map(Number);
  const t = a * 12 + (m - 1) - n;
  return Math.floor(t / 12) + '-' + String((t % 12) + 1).padStart(2, '0');
}

/** Os meses de `de` a `ate`, inclusive ('AAAA-MM'). */
export function mesesEntre(de, ate) {
  const out = [];
  if (!MES.test(de) || !MES.test(ate) || de > ate) return out;
  for (let c = de; c <= ate; c = mesAntes(c, -1)) out.push(c);
  return out;
}

/** Até que mês a ponte trabalha: o pedido diz (`ate`, 'AAAA-MM'), até o mês passado; sem ele, dois meses atrás
 *  (em dezembro, outubro: o DAS e a folha de novembro ainda vencem). */
export function ateDoPedido(corpo, hoje) {
  const agora = String(hoje).slice(0, 7);
  const limite = mesAntes(agora, 1);
  if (corpo == null || corpo.ate == null) return { ok: true, ate: mesAntes(agora, 2) };
  const ate = corpo.ate;
  if (typeof ate !== 'string' || !MES.test(ate)) return { ok: false, erro: 'o mês vai como AAAA-MM', campo: 'ate' };
  if (ate < MES_MINIMO || ate > limite) return { ok: false, erro: 'o mês vai de ' + MES_MINIMO + ' até o mês passado', campo: 'ate' };
  return { ok: true, ate };
}

/** A empresa está hoje na carteira: com a entrada e sem a saída, ou com a saída depois de hoje (a regra de toda a casa). */
export function naCarteira(linha, hoje) {
  return !!(linha && linha.entrada && (!linha.saida || String(linha.saida) > String(hoje)));
}

/** Os meses abertos de uma empresa do Controle: do início dela até o fim (ou `ate`), os que não estão feitos nem sem
 *  movimento. O mês em andamento está aberto. */
export function abertosDaEmpresa(empresa, situacoes, ate) {
  if (!empresa || !MES.test(empresa.inicio || '')) return [];
  const ultimo = empresa.fim && MES.test(empresa.fim) && empresa.fim < ate ? empresa.fim : ate;
  return mesesEntre(empresa.inicio, ultimo).filter(c => !FECHADO.has(situacoes.get(c)));
}

/** O grupo pelo banco na contabilidade (a foto do andamento de cada código do Domínio da empresa). */
export function grupoDaEmpresa(andamentos, primeiroAberto) {
  const linhas = (andamentos || []).filter(Boolean);
  if (!linhas.length) return 4;
  const maior = c => Math.max(0, ...linhas.map(l => Number(l[c]) || 0));
  if (maior('extrato_contas') > 0) return 3;
  if (maior('banco_contas') > 0) return 2;
  const datas = linhas.map(l => String(l.banco_ultimo_geral || '').slice(0, 10)).filter(d => /^\d{4}-\d{2}-\d{2}$/.test(d)).sort();
  if (!datas.length) return 1;
  if (primeiroAberto && MES.test(primeiroAberto) && datas[datas.length - 1] >= mesAntes(primeiroAberto, 3) + '-01') return 2;
  return 1;
}

/** As empresas do Controle que a contabilidade faz, de hoje na carteira e com código no Domínio, com o grupo e os meses
 *  abertos até `ate`: [{ codigos, grupo, inicio, abertos, em_andamento }], pela ordem do menor código. */
export function contabilidadesDaPonte({ empresas, meses, carteira, dominio, andamentos, hoje, ate }) {
  const naK = new Set((carteira || []).filter(k => naCarteira(k, hoje)).map(k => k.cliente_id));
  const porCliente = (lista, chave = 'cliente_id') => {
    const m = new Map();
    (lista || []).forEach(l => { if (l && l[chave] != null) { if (!m.has(l[chave])) m.set(l[chave], []); m.get(l[chave]).push(l); } });
    return m;
  };
  const sit = porCliente(meses), cod = porCliente(dominio), and = porCliente(andamentos);
  const out = [];
  const vistos = new Set();
  (empresas || []).forEach(e => {
    if (!e || e.faz !== true || !e.cliente_id || vistos.has(e.cliente_id) || !naK.has(e.cliente_id)) return;
    vistos.add(e.cliente_id);
    const codigos = [...new Set((cod.get(e.cliente_id) || []).map(d => Number(d.codigo)).filter(n => Number.isInteger(n) && n > 0))].sort((a, b) => a - b);
    if (!codigos.length) return;
    const situacoes = new Map((sit.get(e.cliente_id) || []).map(l => [l.competencia, l.situacao]));
    const abertos = abertosDaEmpresa(e, situacoes, ate);
    out.push({
      codigos,
      grupo: grupoDaEmpresa(and.get(e.cliente_id), abertos[0] || null),
      inicio: MES.test(e.inicio || '') ? e.inicio : null,
      abertos,
      em_andamento: abertos.filter(c => situacoes.get(c) === 'andamento')
    });
  });
  return out.sort((a, b) => a.codigos[0] - b.codigos[0]);
}
