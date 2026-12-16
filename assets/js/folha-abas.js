// =====================================================================
// MACEDO & REIS — A Folha de pagamento com o 13º e as Férias dentro (15/12/2026)
// O pedido do Samuel: o 13º salário e as Férias "pra dentro de folha de pagamento, 3 submódulos dentro". No painel do
// DP, um card só (Folha de pagamento) com os três, cada um com o número dele e o link direto; nas três telas, as abas
// no alto pra passar de um pro outro. As telas seguem as mesmas (dp-folha.html, dp-decimo-terceiro.html e
// dp-ferias.html), nos mesmos endereços: os links de antes, os do vigia e os da Agenda seguem valendo, e o banco não muda.
// No mesmo dia, as Convenções entraram também (o Samuel: "coloca convenções dentro da folha também, gostei desse modo"):
// dp-convencoes.html é a quarta aba e a quarta linha do card.
// =====================================================================

export const ABAS_DA_FOLHA = [
  { href: 'dp-folha.html', nome: 'Recibos dos frios' },
  { href: 'dp-decimo-terceiro.html', nome: '13º salário' },
  { href: 'dp-ferias.html', nome: 'Férias' },
  { href: 'dp-convencoes.html', nome: 'Convenções' },
];

// o mesmo desenho das abas das Tarefas de cada setor (assets/js/tarefas-abas.js), aqui com links: cada aba é uma tela
const CSS = `
  .fl-seg { display:inline-flex; flex-wrap:wrap; border:1px solid var(--fill-3); border-radius:10px; overflow:hidden; margin:0 0 18px; }
  .fl-seg a { color:var(--text-muted); font-size:13.5px; padding:8px 18px; text-decoration:none; }
  .fl-seg a + a { border-left:1px solid var(--fill-3); }
  .fl-seg a:hover { color:var(--text); }
  .fl-seg a[aria-current="page"] { background:rgba(82,180,198,.22); color:var(--text); }
  .fl-seg a:focus-visible { outline:2px solid var(--brand-light); outline-offset:-2px; }
  /* as quatro abas não cabem numa linha no celular: duas por linha, em quadro (a largura toda) */
  @media (max-width:540px) {
    .fl-seg { display:grid; grid-template-columns:1fr 1fr; }
    .fl-seg a { padding:8px 12px; text-align:center; }
    .fl-seg a + a { border-left:0; }
    .fl-seg a:nth-child(even) { border-left:1px solid var(--fill-3); }
    .fl-seg a:nth-child(n+3) { border-top:1px solid var(--fill-3); }
  }
`;

// as abas, com a tela de agora marcada (aria-current); uma tela que não é das quatro fica sem marca
export function htmlDasAbas(atual) {
  return '<nav class="fl-seg" aria-label="Folha de pagamento">'
    + ABAS_DA_FOLHA.map(a => '<a href="' + a.href + '"' + (a.href === atual ? ' aria-current="page"' : '') + '>' + a.nome + '</a>').join('')
    + '</nav>';
}

// põe as abas logo depois de `depoisDe` (o .page-header da tela) e o estilo, uma vez; devolve a <nav>
export function montarAbasDaFolha(atual, depoisDe, doc = document) {
  if (!depoisDe) return null;
  if (!doc.getElementById('flCss')) {
    const st = doc.createElement('style'); st.id = 'flCss'; st.textContent = CSS; doc.head.appendChild(st);
  }
  depoisDe.insertAdjacentHTML('afterend', htmlDasAbas(atual));
  return depoisDe.nextElementSibling;
}
