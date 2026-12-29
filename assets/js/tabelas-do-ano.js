// ============================================================
// MACEDO & REIS — Os números que mudam com o ano (22/12/2026, a virada pra 2027): o salário mínimo, a tabela do INSS do
// empregado (a última faixa é o teto do RGPS) e a UPF-RS. Um lugar só: até ali cada tela tinha os seus (os Recibos dos
// frios, o Custo do funcionário, o Fator R, a Escala 6x1, a Precificação), e o ano novo pedia lembrar das cinco.
// ANO NOVO: ponha aqui a linha do ano, com a fonte, e mais nada. O salário mínimo sai num decreto no fim de dezembro; a
// tabela do INSS, numa portaria de janeiro (a de 2026 saiu no dia 12); a UPF-RS, numa instrução da Receita Estadual.
// O ano que ainda não está aqui usa o último antes dele, e a tela diz (avisoDoMinimo, avisoDasTabelas): a conta
// com o número velho nunca sai calada. A tabela do IRRF não está aqui: ela muda por lei, não com o ano (dp-custo.html).
// A ponte do PC tem a cópia dela, em Python: o TETO_ART8 de ponte/fonte.py (2,5 × o teto, na escala 6x1). Ano novo lá é
// uma fila pro pedreiro; sem o ano, ela usa o mais recente e avisa no log.
// Puro, sem banco e sem tela; só as telas usam (nenhuma função do Supabase importa). Teste: tests/tabelas-do-ano.test.mjs.
// ============================================================

// o salário mínimo nacional (2026: Decreto 12.797/2025, de 23/12/2025 · 2027: Decreto 13.219/2026, de 23/12/2026, DOU em
// edição extra: R$ 58,10 por dia e, por hora, R$ 8,30, no divisor 210 — R$ 8,72 a partir de 16/12/2027, no 200)
export const SALARIO_MINIMO = { 2025: 1518, 2026: 1621, 2027: 1743 };

// o INSS do empregado, por faixa: até quanto, a alíquota e a parcela a deduzir. 2026: Portaria Interministerial MPS/MF
// 13/2026 (de 09/01, no DOU de 12/01)
export const INSS_EMPREGADO = {
  2026: [[1621, 7.5, 0], [2902.84, 9, 24.32], [4354.27, 12, 111.4], [8475.55, 14, 198.49]],
};

// o teto do RGPS: a última faixa da tabela do ano
export const TETO_RGPS = Object.fromEntries(Object.entries(INSS_EMPREGADO).map(([ano, faixas]) => [ano, faixas[faixas.length - 1][0]]));

// a UPF-RS (2026: IN RE 111/2025 · 2027: a tabela da Receita Estadual, atendimento.receita.rs.gov.br/upf-rs, lida em 29/12/2026; o ato,
// a IN RE 106/2026, por fonte secundária: a tabela ainda não o trazia)
export const UPF_RS = { 2025: 27.13, 2026: 28.3264, 2027: 29.7654 };

// o número daquele ano: { valor, ano, pedido, certo }. `ano` pode vir como 2027, '2027' ou '2027-01'. O ano que não está na tabela
// usa o último antes dele (antes do primeiro, o primeiro), com `certo` false; sem um ano que se leia, o mais recente
export function doAno(tabela, ano) {
  const anos = Object.keys(tabela).map(Number).sort((a, b) => a - b);
  const m = /^\d{4}/.exec(String(ano == null ? '' : ano));
  const pedido = m ? Number(m[0]) : null;
  const usa = pedido == null ? anos[anos.length - 1] : (anos.filter(a => a <= pedido).pop() || anos[0]);
  return { valor: tabela[usa], ano: usa, pedido, certo: usa === pedido };
}

const reais = v => 'R$ ' + Number(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// o aviso do ano sem o número: "O salário mínimo de 2027 ainda não está no sistema: a conta usa o de 2026 (R$ 1.621,00)."
// Com o número do ano, nada
export function avisoDoMinimo(ano) {
  const r = doAno(SALARIO_MINIMO, ano);
  if (r.certo || r.pedido == null) return '';
  return 'O salário mínimo de ' + r.pedido + (r.pedido > r.ano ? ' ainda' : '') + ' não está no sistema: a conta usa o de ' + r.ano + ' (' + reais(r.valor) + ').';
}

// o do Custo do funcionário, que usa os dois: diz só o que falta
export function avisoDasTabelas(ano) {
  const sm = doAno(SALARIO_MINIMO, ano), inss = doAno(INSS_EMPREGADO, ano);
  if (sm.pedido == null || (sm.certo && inss.certo)) return '';
  const falta = [!sm.certo ? 'o salário mínimo' : null, !inss.certo ? 'a tabela do INSS' : null].filter(Boolean);
  const usado = !sm.certo ? sm.ano : inss.ano;
  const plural = falta.length > 1;
  const sujeito = falta.join(' e ');
  return sujeito.charAt(0).toUpperCase() + sujeito.slice(1) + ' de ' + sm.pedido + ' ainda não ' + (plural ? 'estão' : 'está') + ' no sistema: a conta usa '
    + (plural ? 'os' : !sm.certo ? 'o' : 'a') + ' de ' + usado + '. Se já ' + (plural ? 'saíram' : 'saiu') + ', mude nos campos antes de passar o cálculo adiante.';
}
