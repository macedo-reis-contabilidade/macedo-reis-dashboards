// =====================================================================
// MACEDO & REIS — Os módulos de cada painel (15/12/2026)
// O pedido do Samuel, na tela Setores: "e se em todos os módulos aparecesse aí mesmo os 3 módulos de dentro com mais
// recente acesso? criando de certa forma um pequeno atalho, lembre, reduzir número de cliques mas mantendo a harmonia
// nos layouts". Pra o card de um painel mostrar as telas de dentro, o sistema precisa saber quais são: esta é a lista,
// na ordem dos cards de cada painel e com o nome do card (o título do card, ou a linha do card agrupado, como a Folha
// de pagamento do DP). tests/modulos.test.mjs confere com o HTML de cada painel: card novo num painel, entra aqui.
// Puro, sem import (vai no auth-guard.js, em toda tela com login, e nos testes do node).
// =====================================================================

export const PAINEIS = {
  'setores.html': { nome: 'Setores', modulos: [
    ['dp.html', 'Departamento pessoal'], ['fiscal.html', 'Fiscal'], ['contabil.html', 'Contábil'], ['societario.html', 'Societário'],
    ['comercial.html', 'Comercial'], ['irpf.html', 'IRPF'], ['administracao.html', 'Administração'],
  ] },
  'dp.html': { nome: 'DP', modulos: [
    ['dp-tarefas.html', 'Tarefas'], ['dp-admissoes.html', 'Admissões'], ['dp-rescisoes.html', 'Rescisões'],
    ['dp-folha.html', 'Recibos dos frios'], ['dp-decimo-terceiro.html', '13º salário'], ['dp-ferias.html', 'Férias'], ['dp-convencoes.html', 'Convenções'],
    ['dp-jornada.html', 'Escala 6x1'], ['fator-r.html', 'Fator R'], ['dp-relatorios.html', 'Relatórios'], ['dp-custo.html', 'Custo do funcionário'],
  ] },
  'fiscal.html': { nome: 'Fiscal', modulos: [
    ['fiscal-tarefas.html', 'Tarefas'], ['fator-r.html', 'Fator R'], ['fiscal-reforma.html', 'Reforma Tributária'],
    ['fiscal-comparativo.html', 'Comparativo tributário'], ['fiscal-analisador.html', 'Analisador de notas'], ['fiscal-regularizacao.html', 'Regularizações'], ['fiscal-obrigacoes.html', 'Obrigações'],
    ['fiscal-destda.html', 'Conferência SEDIF/DeSTDA'], ['fiscal-nfse-tomadas.html', 'NFS-e tomadas'], ['fiscal-nfse-prestadas.html', 'NFS-e prestadas'],
    ['fiscal-clientes.html', 'Análise por cliente'], ['fiscal-relatorios.html', 'Relatórios'],
  ] },
  'contabil.html': { nome: 'Contábil', modulos: [
    ['contabil-tarefas.html', 'Tarefas'], ['contabil-controle.html', 'Controle das contabilidades'], ['contabil-relatorios.html', 'Relatórios'],
    ['contabil-dre.html', 'DRE do cliente'],
  ] },
  'societario.html': { nome: 'Societário', modulos: [
    ['societario-tarefas.html', 'Tarefas'], ['societario-alvaras.html', 'Alvarás'], ['societario-certificados.html', 'Certificados digitais'],
    ['societario-mei.html', 'Aberturas de MEI'], ['societario-relatorios.html', 'Relatórios'],
  ] },
  'comercial.html': { nome: 'Comercial', modulos: [
    ['comercial-carteira.html', 'Carteira de clientes'], ['comercial-precificacao.html', 'Precificação'], ['comercial-transicao.html', 'Transição de clientes'],
    ['comercial-servicos.html', 'Vitrine de serviços'], ['comercial-consultorias.html', 'Consultorias'], ['comercial-tarefas.html', 'Tarefas'],
    ['comercial-relatorios.html', 'Relatórios'], ['comercial-reunioes.html', 'Reuniões'],
  ] },
  'irpf.html': { nome: 'IRPF', modulos: [
    ['irpf-tarefas.html', 'Tarefas'], ['irpf-declaracoes.html', 'Declarações'], ['irpf-relatorios.html', 'Relatórios'],
  ] },
  'administracao.html': { nome: 'Administração', modulos: [
    ['gestao.html', 'Gestão'], ['financeiro.html', 'Financeiro'],
  ] },
  'financeiro.html': { nome: 'Financeiro', modulos: [
    ['financeiro-tarefas.html', 'Tarefas'], ['financeiro-boletos.html', 'Boletos'], ['financeiro-faturaveis.html', 'Faturáveis'],
    ['financeiro-relatorios.html', 'Relatórios'], ['relatorios-vivos.html', 'Relatórios Vivos'],
  ] },
  'integracoes.html': { nome: 'Integrações', modulos: [
    ['integracao-dominio.html', 'Domínio'], ['integracao-receita.html', 'Receita Federal'],
  ] },
};

// as telas de dentro de um painel, na ordem dele: o painel de dentro (o Financeiro, na Administração; os setores, em
// Setores) dá lugar às telas dele, que não precisam do clique a mais. Cada uma com o painel de onde é (`painel`, o
// nome curto em `onde`); a tela que está em dois painéis (o Fator R, no DP e no Fiscal) entra uma vez, no primeiro.
export function telasDe(painel, paineis = PAINEIS) {
  const saida = [], vistas = new Set();
  const andar = (chave, pilha) => {
    const p = paineis[chave];
    if (!p || pilha.includes(chave)) return;
    for (const [href, nome] of p.modulos) {
      if (paineis[href]) { andar(href, [...pilha, chave]); continue; }
      if (vistas.has(href)) continue;
      vistas.add(href);
      saida.push({ href, nome, painel: chave, onde: p.nome });
    }
  };
  andar(painel, []);
  return saida;
}
