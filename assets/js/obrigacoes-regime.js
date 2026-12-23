// As obrigações acessórias de cada regime tributário: o que a lei exige, quando, o prazo e a multa.
//
// O pedido do Samuel de 20/12/2026, na Carteira da Precificação: "obrigações fiscais podem ser revisadas minuciosamente
// POR regime tributário, exibindo o que é obrigatório, o que é sujeito a multa, o que é facultativo". A leitura da lei
// foi feita em 21/12/2026 (e a DeSTDA, de novo, em 22/12: CONFERIDO_EM), nas fontes da Receita Federal, da Receita Estadual do RS, da Câmara e do
// Senado; o que não se achou numa fonte fica dito ("a conferir").
//
// Uma regra só pro painel "Obrigações do regime" (a Simulação e a revisão da Carteira), a janela "Obrigações por regime"
// e o estudo em PDF (comercial-precificacao.html). A lista das obrigações que a Precificação mostra, e a pergunta do bloco
// D de cada uma, seguem na tabela precificacao_obrigacoes; daqui vem o que a lei diz de cada uma, pela chave da linha
// (CHAVE_DA_LINHA junta as duas linhas da DMED e as duas da DIMOB). As colunas multa_* da tabela ficaram sem uso.
//
// Puro (só importa os números do ano). Lei nova: mude aqui e no teste (tests/obrigacoes-regime.test.mjs). A UPF-RS de um
// ano novo (a Instrução Normativa da Receita Estadual sai no fim do ano): em assets/js/tabelas-do-ano.js.
import { UPF_RS, doAno } from './tabelas-do-ano.js';

export const CONFERIDO_EM = '2026-12-22';

export const REGIMES = ['Simples Nacional', 'Lucro Presumido', 'Lucro Real'];
const SIGLAS = { 'Simples Nacional': 'SN', 'Lucro Presumido': 'LP', 'Lucro Real': 'LR' };
export const siglaDoRegime = regime => SIGLAS[String(regime || '').trim()] || null;

// o que a lei exige em cada regime
export const EXIGE = {
  obrigatoria: 'Obrigatória',
  condicional: 'Conforme a atividade',
  facultativa: 'Facultativa',
  dispensada: 'Não entrega',
};
export const ORDEM_EXIGE = ['obrigatoria', 'condicional', 'facultativa', 'dispensada'];

// a UPF-RS de cada ano (assets/js/tabelas-do-ano.js, com os outros números que mudam com o ano). O ano sem valor usa o mais
// recente, e o texto diz
export { UPF_RS };
export function upfDoAno(ano) {
  const r = doAno(UPF_RS, ano);
  return { ano: r.ano, valor: r.valor, doAno: r.certo };
}

const centavos = v => Math.round(Number(v) * 100) / 100;
export const reais = v => 'R$ ' + centavos(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const pct = v => String(v).replace('.', ',') + '%';

// O catálogo. Cada obrigação: a sigla, a periodicidade, o que a lei exige em cada regime (SN, LP, LR; o regime que falta
// é o que não entrega), quando vale (um texto pra todos, ou um por regime), o prazo, a multa (uma regra pra todos, ou uma
// por regime) e a base legal. Os tipos de multa estão em REGRAS_DE_MULTA, abaixo.
export const OBRIGACOES = {
  pgdas: {
    sigla: 'PGDAS-D', periodicidade: 'mensal',
    exige: { SN: 'obrigatoria' },
    quando: 'Todo mês, também sem faturamento (a declaração vai zerada).',
    prazo: 'Dia 20 do mês seguinte.',
    multa: { tipo: 'tributos', minimo: 50, erros: 'R$ 20,00 por grupo de 10 informações incorretas',
      nota: 'Desde 2026, a multa conta a partir do dia seguinte ao prazo; antes, só a partir de abril do ano seguinte.' },
    base: 'LC 123/2006, art. 38-A (redação da LC 214/2025); Resolução CGSN 183/2025',
  },
  defis: {
    sigla: 'DEFIS', periodicidade: 'anual',
    exige: { SN: 'obrigatoria' },
    quando: 'Uma vez por ano, a do ano anterior.',
    prazo: '31 de março do ano seguinte.',
    multa: { tipo: 'tributos', minimo: 200, erros: 'R$ 100,00 por grupo de 10 informações incorretas',
      nota: 'A multa vale desde a DEFIS de 2025, entregue em 2026.' },
    base: 'LC 123/2006, art. 38; Resolução CGSN 183/2025',
  },
  destda: {
    sigla: 'DeSTDA', periodicidade: 'mensal',
    exige: { SN: 'condicional' },
    quando: 'Com inscrição estadual e operação com ICMS-ST, diferencial de alíquota ou antecipação no mês; sem essas operações, fica dispensada. O MEI não entrega.',
    // o dia 28 é o da Receita Estadual do RS (as perguntas e respostas da DeSTDA, v16, de 20/02/2026, a 4); até 22/12/2026 esta
    // linha dizia dia 20, errado
    prazo: 'Dia 28 do mês seguinte (no RS; dia não útil, o primeiro útil depois).',
    multa: { tipo: 'upf', upf: 60, por: 'mês não entregue', mais: 'imposto informado a menor: 2,5% da diferença, mínimo de 15 UPF' },
    base: 'Ajuste SINIEF 12/2015; IN DRP 45/1998 (RS), com a dispensa da IN RE 71/2023; Lei 6.537/1973 (RS), art. 11, IV, i (Lei 15.576/2020)',
    nota: 'Desde a apuração de 11/2026, a Apuração Assistida do Simples Nacional (ASN), no e-CAC da Receita Estadual, vale no lugar da DeSTDA: vem preenchida das notas eletrônicas e, transmitida até o dia 28, dispensa a DeSTDA do mesmo mês. É uma ou outra: com a DeSTDA entregue antes, a ASN daquele mês não abre (Decreto 59.045/2026; IN RE 91/2026).',
  },
  efd_reinf: {
    sigla: 'EFD-Reinf', periodicidade: 'mensal',
    exige: { SN: 'condicional', LP: 'condicional', LR: 'condicional' },
    quando: 'No mês com fato a informar: serviço tomado ou prestado com cessão de mão de obra ou empreitada (a retenção do INSS); pagamento com retenção de IR, PIS, Cofins ou CSLL, inclusive o aluguel pago a pessoa física e o lucro distribuído com IR retido (a série R-4000, que substituiu a DIRF em 2025); compra de produção rural; a CPRB. Sem fato no mês, não entrega.',
    prazo: 'Dia 15 do mês seguinte.',
    multa: { tipo: 'tributos', minimo: { SN: 250, LP: 500, LR: 500 }, erros: 'R$ 20,00 por grupo de 10 informações incorretas',
      nota: 'O mínimo é R$ 500,00; pra ME e EPP do Simples, metade.' },
    base: 'IN RFB 2.043/2021, arts. 2º a 7º',
  },
  deiss: {
    sigla: 'DEISS', periodicidade: 'mensal',
    exige: { SN: 'condicional', LP: 'condicional', LR: 'condicional' },
    quando: 'Presta serviço (CNAE de serviço) ou toma serviço de terceiros, no município.',
    prazo: 'O do município.',
    multa: { tipo: 'municipal' },
    base: 'A lei do município',
  },
  efd_contrib: {
    sigla: 'EFD-Contribuições', periodicidade: 'mensal',
    exige: { LP: 'obrigatoria', LR: 'obrigatoria' },
    quando: {
      LP: 'Todo mês; no mês sem receita e sem crédito de PIS/Cofins fica dispensada, salvo dezembro.',
      LR: 'Todo mês; no mês sem receita e sem crédito de PIS/Cofins fica dispensada, salvo dezembro.',
      SN: 'O Simples não entrega.',
    },
    prazo: '10º dia útil do 2º mês seguinte.',
    multa: { tipo: 'receita_dia', periodo: 'mes' },
    base: 'IN RFB 1.252/2012; Lei 8.218/1991, art. 12 (redação da Lei 13.670/2018)',
  },
  mit: {
    sigla: 'MIT', periodicidade: 'mensal',
    exige: { LP: 'obrigatoria', LR: 'obrigatoria' },
    quando: { LP: 'Os tributos federais do mês (IRPJ, CSLL, PIS, Cofins, IPI) vão na DCTFWeb, pelo MIT; no mês sem débito, não precisa.',
      LR: 'Os tributos federais do mês (IRPJ, CSLL, PIS, Cofins, IPI) vão na DCTFWeb, pelo MIT; no mês sem débito, não precisa.',
      SN: 'O Simples paga no DAS.' },
    prazo: 'Último dia útil do mês seguinte, com a DCTFWeb.',
    multa: { tipo: 'parte', de: 'dctfweb' },
    base: 'IN RFB 2.237/2024 (desde 01/2025, no lugar da DCTF)',
  },
  dctfweb: {
    sigla: 'DCTFWeb', periodicidade: 'mensal',
    exige: { SN: 'condicional', LP: 'obrigatoria', LR: 'obrigatoria' },
    quando: {
      SN: 'Com empregado, pró-labore ou retenção na fonte no mês: as contribuições que vêm do eSocial e da EFD-Reinf. Sem nada a declarar, vai a declaração sem movimento.',
      LP: 'Todo mês com tributo: os federais pelo MIT e, com folha, pró-labore ou retenção, as contribuições do eSocial e da EFD-Reinf. Sem nada a declarar, vai a declaração sem movimento.',
      LR: 'Todo mês com tributo: os federais pelo MIT e, com folha, pró-labore ou retenção, as contribuições do eSocial e da EFD-Reinf. Sem nada a declarar, vai a declaração sem movimento.',
    },
    prazo: 'Último dia útil do mês seguinte.',
    multa: { tipo: 'tributos', minimo: { SN: 200, LP: 500, LR: 500 }, erros: 'R$ 20,00 por grupo de 10 informações incorretas',
      nota: 'O mínimo é R$ 200,00 no Simples e na empresa inativa, e R$ 500,00 nas demais.' },
    base: 'IN RFB 2.237/2024; Lei 10.426/2002, art. 7º',
  },
  efd_icms_ipi: {
    sigla: 'EFD ICMS/IPI', periodicidade: 'mensal',
    exige: { LP: 'condicional', LR: 'condicional' },
    quando: { LP: 'Contribuinte do ICMS (com inscrição estadual) ou do IPI.', LR: 'Contribuinte do ICMS (com inscrição estadual) ou do IPI.',
      SN: 'No RS, o Simples não entrega.' },
    prazo: 'Dia 15 do mês seguinte (no RS; dia não útil, o primeiro útil depois).',
    multa: { tipo: 'upf', upf: 120, por: 'mês não entregue', mais: 'informação omitida ou errada: 1% das operações, mínimo de 120 UPF' },
    base: 'Lei 6.537/1973 (RS), art. 11, IV, h (Lei 15.576/2020); IN DRP 45/1998, Título I, Capítulo LI',
  },
  gia: {
    sigla: 'GIA', periodicidade: 'mensal',
    exige: { LP: 'condicional', LR: 'condicional' },
    quando: { LP: 'Contribuinte do ICMS no RS (com inscrição estadual). Pra parte deles, como o varejo desde 07/2026, a GIA sai automática da EFD.',
      LR: 'Contribuinte do ICMS no RS (com inscrição estadual). Pra parte deles, como o varejo desde 07/2026, a GIA sai automática da EFD.',
      SN: 'O Simples entrega a DeSTDA.' },
    prazo: 'Dia 15 do mês seguinte, com a EFD.',
    multa: { tipo: 'upf', upf: 120, por: 'guia não entregue' },
    base: 'Lei 6.537/1973 (RS), art. 11, IV, c, 1',
  },
  iss: {
    sigla: 'ISS', periodicidade: 'mensal',
    exige: { LP: 'condicional', LR: 'condicional' },
    quando: { LP: 'Presta serviço sujeito ao ISS: a apuração e a declaração no município.', LR: 'Presta serviço sujeito ao ISS: a apuração e a declaração no município.',
      SN: 'No Simples, o ISS vai no DAS.' },
    prazo: 'O do município.',
    multa: { tipo: 'municipal' },
    base: 'LC 116/2003 e a lei do município',
  },
  dirbi: {
    sigla: 'DIRBI', periodicidade: 'mensal',
    exige: { LP: 'condicional', LR: 'condicional' },
    quando: { LP: 'Usufrui um benefício fiscal federal da lista da Receita (o Anexo Único da IN RFB 2.198/2024), como a desoneração da folha e o Perse.',
      LR: 'Usufrui um benefício fiscal federal da lista da Receita (o Anexo Único da IN RFB 2.198/2024), como a desoneração da folha e o Perse.',
      SN: 'O Simples não entrega.' },
    prazo: 'Dia 20 do 2º mês seguinte.',
    multa: { tipo: 'dirbi' },
    base: 'Lei 14.973/2024, arts. 43 e 44; IN RFB 2.198/2024',
  },
  ecd: {
    sigla: 'ECD', periodicidade: 'anual',
    exige: { SN: 'facultativa', LP: 'condicional', LR: 'obrigatoria' },
    quando: {
      SN: 'Dispensada (só é obrigatória com aporte de investidor-anjo).',
      LP: 'Obrigatória quando distribui lucro acima da presunção sem o IR na fonte, ou quando não mantém o livro caixa.',
      LR: 'Todo ano.',
    },
    prazo: 'Último dia útil de junho do ano seguinte.',
    multa: {
      SN: { tipo: 'nenhuma', nota: 'Sem multa: a entrega é por opção.' },
      LP: { tipo: 'receita_dia', periodo: 'ano', nota: 'Entregue por opção (sem a obrigação), não tem multa.' },
      LR: { tipo: 'receita_dia', periodo: 'ano' },
    },
    base: 'IN RFB 2.003/2021, arts. 3º, 5º e 11; Lei 8.218/1991, art. 12',
  },
  ecf: {
    sigla: 'ECF', periodicidade: 'anual',
    exige: { LP: 'obrigatoria', LR: 'obrigatoria' },
    quando: { LP: 'Todo ano (fora a empresa inativa).', LR: 'Todo ano, com o LALUR e o LACS.', SN: 'O Simples não entrega.' },
    prazo: 'Último dia útil de julho do ano seguinte.',
    multa: { LP: { tipo: 'receita_dia', periodo: 'ano' }, LR: { tipo: 'lucro' } },
    base: 'IN RFB 2.004/2021, arts. 1º, 3º e 6º; DL 1.598/1977, art. 8º-A (no Real); Lei 8.218/1991, art. 12 (no Presumido)',
  },
  dmed: {
    sigla: 'DMED', periodicidade: 'anual',
    exige: { SN: 'condicional', LP: 'condicional', LR: 'condicional' },
    quando: 'Presta serviço de saúde (clínica, consultório, laboratório, hospital, odontologia, psicologia, fisioterapia e outros) ou é operadora de plano de saúde.',
    prazo: 'Último dia útil de fevereiro do ano seguinte.',
    multa: { tipo: 'fixa_mes', valor: { SN: 500, LP: 500, LR: 1500 } },
    base: 'IN RFB 985/2009; MP 2.158-35/2001, art. 57, I',
  },
  dimob: {
    sigla: 'DIMOB', periodicidade: 'anual',
    exige: { SN: 'condicional', LP: 'condicional', LR: 'condicional' },
    // IN RFB 1.115/2010, art. 1º, I a IV, e § 3º (sem operação no ano, não apresenta)
    quando: 'Constrói, incorpora ou loteia imóvel pra venda, intermedeia compra, venda ou aluguel, administra aluguel, subloca, ou foi aberta pra construir, administrar, alugar ou vender imóvel próprio ou dos sócios (a holding de imóveis). No ano sem operação, não entrega.',
    prazo: 'Último dia útil de fevereiro do ano seguinte.',
    multa: { tipo: 'fixa_mes', valor: { SN: 500, LP: 500, LR: 1500 } },
    base: 'IN RFB 1.115/2010; MP 2.158-35/2001, art. 57, I',
  },
  ebef: {
    sigla: 'e-BEF', periodicidade: 'anual',
    exige: { LP: 'condicional', LR: 'condicional' },
    quando: { LP: 'Quando um sócio é pessoa jurídica (e na S.A. fechada). A empresa acima de R$ 4,8 milhões de receita entra aos poucos, em 2027 e 2028.',
      LR: 'Quando um sócio é pessoa jurídica (e na S.A. fechada). A empresa acima de R$ 4,8 milhões de receita entra aos poucos, em 2027 e 2028.',
      SN: 'O Simples não tem sócio pessoa jurídica.' },
    prazo: '31 de dezembro (a de 2026); uma mudança, em 30 dias.',
    multa: { tipo: 'cnpj' },
    base: 'IN RFB 2.119/2022 (redação da IN RFB 2.290/2025)',
  },
};

// a ordem da janela "Obrigações por regime": as mensais, depois as anuais
export const ORDEM = ['pgdas', 'destda', 'dctfweb', 'mit', 'efd_reinf', 'efd_contrib', 'efd_icms_ipi', 'gia', 'iss', 'deiss', 'dirbi',
  'defis', 'ecd', 'ecf', 'dmed', 'dimob', 'ebef'];

// a linha da tabela precificacao_obrigacoes → a obrigação do catálogo
export const CHAVE_DA_LINHA = { dmed_sn: 'dmed', dmed_lplr: 'dmed', dimob_sn: 'dimob', dimob_lplr: 'dimob' };
export const chaveDaLinha = id => CHAVE_DA_LINHA[id] || id;

export function regraDa(id) {
  return OBRIGACOES[chaveDaLinha(id)] || null;
}
export function exigencia(id, regime) {
  const r = regraDa(id), s = siglaDoRegime(regime);
  if (!r || !s) return null;
  return r.exige[s] || 'dispensada';
}
export function quandoNo(id, regime) {
  const r = regraDa(id), s = siglaDoRegime(regime);
  if (!r) return null;
  if (typeof r.quando === 'string') return r.quando;
  return (s && r.quando && r.quando[s]) || null;
}
export function multaNo(id, regime) {
  const r = regraDa(id), s = siglaDoRegime(regime);
  if (!r || !r.multa) return null;
  if (r.multa.tipo) return r.multa;
  return (s && r.multa[s]) || null;
}

// o valor da regra num regime: o número, ou o do regime ({ SN, LP, LR })
const doRegime = (v, s) => (v != null && typeof v === 'object') ? v[s] : v;

// A multa de uma obrigação num regime, em texto e em número, pra empresa com a receita anual informada (0 ou nada: sem
// estimativa). Devolve { tipo, minimo, ate, porMes, curto, formal, longo, soma }:
//  - minimo: a multa mínima por atraso (o que entra nas somas do painel e do PDF);
//  - ate: o teto estimado pela receita (o que é proporcional à receita);
//  - porMes: a de cada mês de atraso, quando ela é por mês (a DIRBI);
//  - curto: o texto da coluna do painel; formal: o do PDF (sem "pra"); longo: a regra inteira, com as reduções;
//  - soma: entra nas somas das multas mínimas.
export function multaEstimada(id, regime, { receitaAnual = 0, ano = new Date().getFullYear() } = {}) {
  const m = multaNo(id, regime), s = siglaDoRegime(regime);
  const vazio = { tipo: null, minimo: null, ate: null, porMes: null, curto: '—', formal: '—', longo: '', soma: false };
  if (!m || !s) return vazio;
  const rec = Number(receitaAnual) > 0 ? Number(receitaAnual) : 0;
  if (m.tipo === 'tributos') {
    const min = doRegime(m.minimo, s);
    return { tipo: m.tipo, minimo: min, ate: null, porMes: null, soma: true,
      curto: 'mín. ' + reais(min), formal: 'mínimo de ' + reais(min),
      longo: '2% ao mês sobre os tributos declarados (mesmo já pagos), até 20%; mínimo de ' + reais(min)
        + (m.erros ? '; ' + m.erros : '') + '. Metade se entregue antes da fiscalização; 75% se entregue no prazo da intimação.'
        + (m.nota ? ' ' + m.nota : '') };
  }
  if (m.tipo === 'receita_dia') {
    const base = m.periodo === 'mes' ? rec / 12 : rec;
    const ate = rec ? centavos(base * 0.01) : null;
    const doQue = m.periodo === 'mes' ? 'do mês' : 'do ano';
    return { tipo: m.tipo, minimo: null, ate, porMes: null, soma: false,
      curto: ate != null ? 'até ' + reais(ate) : 'até 1% da receita ' + doQue,
      formal: ate != null ? 'até ' + reais(ate) + ' (1% da receita ' + doQue + ')' : 'até 1% da receita ' + doQue,
      longo: pct('0.02') + ' da receita bruta ' + doQue + ' por dia de atraso, até 1% (uns 50 dias)'
        + (ate != null ? ': até ' + reais(ate) + ' pela receita informada' : '')
        + '. Informação omitida ou errada: 5% do valor da operação, até 1% da receita. Metade se entregue antes da fiscalização; 75% se entregue no prazo da intimação.'
        + (m.nota ? ' ' + m.nota : '') };
  }
  if (m.tipo === 'nenhuma') {
    return { tipo: m.tipo, minimo: null, ate: null, porMes: null, soma: false,
      curto: 'sem multa', formal: 'sem multa (entrega facultativa)', longo: m.nota || 'Sem multa: a entrega é por opção.' };
  }
  if (m.tipo === 'lucro') {
    const teto = rec && rec > 3600000 ? 5000000 : 100000;
    return { tipo: m.tipo, minimo: null, ate: null, porMes: null, soma: false,
      curto: 'até 10% do lucro', formal: 'até 10% do lucro (no máximo ' + reais(teto) + ')',
      longo: '0,25% do lucro antes do IRPJ e da CSLL por mês de atraso, até 10%; no máximo R$ 100.000,00 (receita do ano anterior até R$ 3,6 milhões) ou R$ 5.000.000,00. Com redução de 90% se entregue em até 30 dias do prazo, de 75% em até 60 dias, de metade antes da fiscalização e de 25% no prazo da intimação. Informação omitida ou errada: 3% do valor, mínimo de R$ 100,00.' };
  }
  if (m.tipo === 'fixa_mes') {
    const v = doRegime(m.valor, s);
    const outros = typeof m.valor === 'object'
      ? ' (' + Object.entries(m.valor).filter(([k]) => k !== s).map(([k, x]) => ({ SN: 'Simples', LP: 'Presumido', LR: 'Real' })[k] + ', ' + reais(x)).join('; ') + ')'
      : '';
    return { tipo: m.tipo, minimo: v, ate: null, porMes: v, soma: true,
      curto: reais(v) + '/mês', formal: reais(v) + ' por mês de atraso',
      longo: reais(v) + ' por mês (ou fração) de atraso' + outros + '. Metade se entregue antes da fiscalização.' };
  }
  if (m.tipo === 'upf') {
    const u = upfDoAno(ano), v = centavos(m.upf * u.valor);
    const daUpf = 'UPF-RS de ' + u.ano + (u.doAno ? '' : ', a mais recente');
    return { tipo: m.tipo, minimo: v, ate: null, porMes: null, soma: true,
      curto: m.upf + ' UPF · ' + reais(v), formal: m.upf + ' UPF-RS (' + reais(v) + ')',
      longo: m.upf + ' UPF-RS por ' + m.por + ' (' + reais(v) + ', pela ' + daUpf + ')' + (m.mais ? '; ' + m.mais : '')
        + '. Metade se paga em até 30 dias do auto de lançamento.' };
  }
  if (m.tipo === 'dirbi') {
    const rm = rec / 12;
    const p = !rec ? null : rm <= 1000000 ? 0.5 : rm <= 10000000 ? 1 : 1.5;
    const porMes = p != null ? centavos(rm * p / 100) : null;
    return { tipo: m.tipo, minimo: null, ate: null, porMes, soma: false,
      curto: p != null ? pct(p) + ' da receita/mês' : '0,5% a 1,5% da receita/mês',
      formal: p != null ? pct(p) + ' da receita por mês de atraso (' + reais(porMes) + ')' : 'de 0,5% a 1,5% da receita por mês de atraso',
      longo: 'Por mês de atraso, sobre a receita bruta do período: 0,5% (até R$ 1 milhão), 1% (até R$ 10 milhões) ou 1,5% (acima), até 30% dos benefícios usufruídos'
        + (porMes != null ? ' (pela receita informada, ' + reais(porMes) + ' por mês)' : '')
        + '. Informação omitida ou errada: 3% do valor, mínimo de R$ 500,00.' };
  }
  if (m.tipo === 'municipal') {
    return { tipo: m.tipo, minimo: null, ate: null, porMes: null, soma: false,
      curto: 'varia por município', formal: 'conforme o município', longo: 'A da lei do município.' };
  }
  if (m.tipo === 'cnpj') {
    return { tipo: m.tipo, minimo: null, ate: null, porMes: null, soma: false,
      curto: 'suspende o CNPJ', formal: 'suspensão do CNPJ',
      longo: 'O CNPJ fica suspenso, o que pode travar a conta no banco; a multa em reais, a conferir.' };
  }
  if (m.tipo === 'parte') {
    const de = OBRIGACOES[m.de];
    return { tipo: m.tipo, minimo: null, ate: null, porMes: null, soma: false,
      curto: 'na ' + (de ? de.sigla : m.de), formal: 'a da ' + (de ? de.sigla : m.de),
      longo: 'A da ' + (de ? de.sigla : m.de) + ', de que o MIT faz parte.' };
  }
  return vazio;
}

// A DCTFWeb no Simples vale com empregado, pró-labore ou retenção na fonte: sem a pergunta própria, a resposta vem do
// bloco C (C1 e C2, os empregados; C5, o pró-labore). Sem os dois respondidos, fica pendente; sem empregado nem
// pró-labore, não se aplica (a retenção na fonte é rara no Simples, e o painel diz).
export function aplicaPelasRespostas(id, regime, respostas = {}) {
  const k = chaveDaLinha(id);
  if (k !== 'dctfweb' || siglaDoRegime(regime) !== 'SN') return null;
  const n = v => Number(String(v ?? '').replace(',', '.')) || 0;
  if (n(respostas.C1) > 0 || n(respostas.C2) > 0 || respostas.C5 === 'Sim') return 'aplicavel';
  const temC1 = respostas.C1 != null && String(respostas.C1).trim() !== '';
  if (temC1 && respostas.C5 === 'Não') return 'nao';
  return 'pendente';
}

// O resumo da multa pra janela "Obrigações por regime": a regra do primeiro regime em que a obrigação vale e, se outro
// regime tem outra regra, a dele também.
export function multaResumo(id, ctx = {}) {
  const regs = REGIMES.filter(r => exigencia(id, r) && exigencia(id, r) !== 'dispensada');
  const vistos = [];
  regs.forEach(r => {
    const t = multaEstimada(id, r, ctx).curto;
    const ja = vistos.find(v => v.t === t);
    if (ja) ja.regs.push(r); else vistos.push({ t, regs: [r] });
  });
  if (!vistos.length) return '—';
  if (vistos.length === 1) return vistos[0].t;
  const nome = { 'Simples Nacional': 'Simples', 'Lucro Presumido': 'Presumido', 'Lucro Real': 'Real' };
  return vistos.map(v => v.regs.map(r => nome[r]).join(' e ') + ': ' + v.t).join(' · ');
}

// O MEI (a janela "Obrigações por regime"): o que ele entrega, sem as declarações das outras empresas.
export const MEI = {
  itens: [
    { sigla: 'DAS-MEI', quando: 'Todo mês, o valor fixo (o INSS e o ICMS ou o ISS), mesmo sem faturamento.', prazo: 'Dia 20 do mês seguinte.' },
    { sigla: 'DASN-SIMEI', quando: 'Uma vez por ano, com o faturamento do ano anterior.', prazo: '31 de maio do ano seguinte.',
      multa: '2% ao mês sobre os tributos declarados, até 20%; mínimo de R$ 50,00. Metade se entregue antes da fiscalização.' },
    { sigla: 'Com empregado', quando: 'O eSocial, a DCTFWeb e a guia do FGTS Digital do empregado, todo mês.' },
  ],
  base: 'LC 123/2006, arts. 18-A e 38',
};
