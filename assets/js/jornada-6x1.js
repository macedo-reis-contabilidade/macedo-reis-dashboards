// =====================================================================
// MACEDO & REIS — O fim da escala 6x1 (EC 141/2026): as regras e as contas da tela "Escala 6x1" do DP
// (dp-jornada.html, 09/11/2026, pedido do Diego e da Vitória). Puro: sem banco nem tela.
//
// A base legal, no texto oficial (a Câmara, conferido em 09/11/2026):
// - CF, art. 7º, XIII, na redação da EC 141: "duração do trabalho normal não superior a 8 (oito) horas diárias e
//   40 (quarenta) horas semanais, facultada a compensação de horários e a redução da jornada, mediante acordo ou
//   convenção coletiva de trabalho";
// - XV: "repouso semanal remunerado de 2 (dois) dias, um dos quais preferencialmente aos domingos" — em vigor 2 meses
//   depois da publicação (EC 141, art. 10, I): 16/12/2026;
// - § 2º: convenção ou acordo coletivo pode fazer a média de 2 folgas no mês, com pelo menos 1 dentro de uma semana;
// - § 3º: lei pode criar regimes diferenciados, dentro desses limites;
// - EC 141, art. 6º: no máximo 42 h a partir de 16/12/2026 (I) e 40 h um ano depois, em 16/12/2027 (II);
// - art. 7º: até 16/12/2027, convenção ou acordo coletivo pode ampliar a duração diária pra distribuir as 42 h;
// - art. 2º: sem redução de salário, nominal, proporcional ou de outra espécie, nos contratos em vigor;
// - art. 3º: em 16/12/2026, as cláusulas coletivas de jornada e repouso contrárias à emenda perdem a eficácia;
// - art. 4º: a jornada que já é de 40 h ou menos não é reduzida (as 2 folgas valem);
// - art. 5º: lei complementar pode trazer transição pro MEI, a ME e a EPP (não havia, em 09/11/2026);
// - art. 8º: diploma de nível superior e salário a partir de 2,5 vezes o teto do RGPS: fora do controle de jornada,
//   salvo opção do empregador ou norma coletiva (as 2 folgas valem).
// O Decreto 13.173, de 19/11/2026 (DOU de 19/11/2026, edição extra — DECRETO), regulamenta a emenda:
// - art. 2º: turno ininterrupto de revezamento, 6 h por dia, salvo convenção ou acordo, com a média do mês no limite
//   semanal e os 2 repousos;
// - art. 3º: a 12x36 com a média do mês acima do limite semanal: compensar as horas ou pagar hora extra, nos termos
//   da convenção ou do acordo;
// - art. 4º e 6º: o MTE edita os atos do repouso, dos regimes especiais e os complementares;
// - art. 5º: o divisor do salário-hora, 210 nas 42 h e 200 nas 40 h; não afasta o divisor menor da lei, da
//   convenção, do acordo ou do contrato, e vale o mais favorável ao empregado.
// A Portaria MTE 2.041, de 19/11/2026 (DOU de 23/11/2026, edição 219-A, extra — PORTARIA; lida em 24/11/2026
// numa cópia da página do DOU), complementa o decreto:
// - art. 4º, §§ 3º e 4º: o regime compensatório da convenção ou do acordo dá a média de 2 repousos no mês (o
//   número de repousos do mês ≥ o dobro dos dias do mês ÷ 7, pra cima), com pelo menos 1 a cada 6 dias seguidos;
// - art. 5º, § 5º: o repouso no domingo, de preferência, pelo menos 1 vez a cada 4 semanas (no comércio, 1 a cada 3);
// - arts. 7º e 8º: o turno ininterrupto e a 12x36, como no decreto;
// - art. 9º, § 2º: o salário variável do art. 8º da EC, pela média dos 12 meses;
// - art. 10, §§ 4º e 5º: quem recebe por hora, dia, tarefa ou peça tem a unidade ajustada pra manter a
//   remuneração do mês, pela média dos 12 meses antes de 16/12/2026 (a comissão saiu da lista pela 2.184, abaixo);
// - art. 11, § 7º: o reflexo da hora extra habitual no repouso é 1/6 do valor dela na semana (§ 5º: ou o repouso
//   embutido na hora, + 16,667%, dito no recibo);
// - art. 13, § 5º: o banco de horas até 15/12/2026 segue o acordo que o criou; dali em diante, os limites novos;
// - art. 17: a dupla visita da fiscalização, 90 dias desde 16/12/2026 (42 h e 2 repousos) e desde 16/12/2027 (40 h);
// - art. 18: no eSocial, de 16/12/2026 a 15/12/2027, só as horas por semana, a escala e o tempo parcial.
// As perguntas e respostas do MTE (a página oficial do fim da escala, 86 delas, lidas em 23/12/2026) estão em
// jornada-perguntas.js, as que o cliente faz; daqui, a 26 (MEI, ME e EPP seguem as mesmas datas), a 31 (em atividade
// insalubre, o dia acima de 8 horas pede licença ou norma coletiva) e a 36 (a mudança de horário vai por escrito).
// O que é leitura, não texto (dito assim na tela e no relatório): o tamanho do ajuste da hora do horista (a portaria
// manda manter a média do mês; a conta pelo contrato, 44 ÷ 42, é estimativa); as 8 h por dia sem convenção ou acordo.
//
// O STF (ADI 8.041 e 8.042, medida cautelar, ministro Flávio Dino, 12/11/2026; efeito pra todos e imediato — DECISAO_STF;
// o Plenário confirmou a cautelar em 15/12/2026, na sessão virtual extraordinária, por 8 votos a 2, também nas ADI 8.051 e
// 8.052, vencidos André Mendonça e Luiz Fux; no voto do referendo, o relator encurtou de 1 ano pra 6 meses o prazo de
// reequilibrar os contratos das empresas com o poder público, que não entra na conta; vale até o julgamento final das
// ações): negou adiar a emenda e, no dispositivo (item 54):
// I - sem convenção ou acordo coletivo até 15/12/2026, até 15/12/2027 vale distribuir as 42 h em 5 dias, com até
//     8h24 por dia, sem adicional de hora extra nos 24 minutos;
// II - 90 dias, contados de 16/12/2026, pra rever na negociação as contrapartidas das convenções; as cláusulas
//     incompatíveis deixam de valer em 16/12/2026, e as outras seguem até o fim do instrumento;
// III - neutralidade salarial, também nos pisos;
// IV - sem as travas semanal e mensal pra tirar as folgas: a convenção ou o acordo define, mantidos os 2 repousos
//     por semana; nos primeiros 90 dias, com a negociação frustrada, uma portaria conjunta dos ministérios (até 90 dias);
// V e VI - 180 dias pro Congresso fazer a lei dos regimes diferenciados (art. 7º, § 3º) e a das ME e EPP (art. 5º),
//     sem tirar as 40 h nem os 2 repousos.
// =====================================================================
import { TETO_RGPS, doAno } from './tabelas-do-ano.js';

export const EMENDA = {
  numero: '141/2026',
  publicada: '2026-10-16',
  fonte: 'https://www2.camara.leg.br/legin/fed/emecon/2026/emendaconstitucional-141-16-outubro-2026-800062-publicacaooriginal-181622-pl.html'
};
export const DATA_42 = '2026-12-16';   // EC 141, art. 6º, I, e art. 10, I: 2 meses depois da publicação
export const DATA_40 = '2027-12-16';   // art. 6º, II: 1 ano depois
export const DECISAO_STF = {
  vale: true,                      // false se o julgamento final das ações a derrubar: o limite sem convenção volta às 8 h por dia
  processo: 'ADI 8.041 e 8.042 (medida cautelar)',
  relator: 'Flávio Dino',
  data: '2026-11-12',
  ate: '2027-12-15',               // a jornada de 8h24 sem convenção, item I
  diaMax: 8.4,                     // 8h24
  revisao: '2027-03-16',           // 90 dias de 16/12/2026 (item II): a revisão das contrapartidas da convenção
  plenario: '2026-12-15',          // o Plenário confirmou a cautelar (sessão virtual extraordinária, encerrada às 23h59)
  placar: '8 votos a 2',
  fonte: 'https://conjur.com.br/wp-content/uploads/2026/11/ADI-8041-MC-assinado.pdf',
  obs: 'decisão cautelar do relator, confirmada pelo Plenário do STF em 15/12/2026, por 8 votos a 2, também nas ADI 8.051 e 8.052; vale para todos até o julgamento final das ações'
};
export const DECRETO = {
  numero: '13.173/2026',
  data: '2026-11-19',
  publicacao: 'DOU de 19/11/2026, edição extra',
  fonte: 'https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2026/decreto/d13173.htm'
};
const textoDecreto = 'Decreto ' + DECRETO.numero;
export const PORTARIA = {
  numero: '2.041/2026',
  data: '2026-11-19',
  publicacao: 'DOU de 23/11/2026, edição 219-A, extra',
  fonte: 'https://www.in.gov.br/web/dou/-/portaria-mte-n-2.041-de-19-de-novembro-de-2026-745783275'
};
const textoPortaria = 'Portaria MTE ' + PORTARIA.numero;
// A Portaria MTE 2.184, de 10/12/2026 (divulgada pelo MTE em 11/12/2026; lida pelo vigia da lei em 16/12/2026 no
// texto da 2.041 compilado pelo MTE em 11/12/2026, no gov.br — PORTARIA_AJUSTE), muda a 2.041: tira a comissão da
// lista do art. 10, § 4º, e do art. 11, III (o ajuste da unidade e o reflexo no repouso ficam pra quem recebe por
// hora, dia, tarefa ou peça); e, no art. 11, § 6º, o repouso do trabalhador avulso é um acréscimo de 19,05% sobre a
// remuneração de cada engajamento de 16/12/2026 a 15/12/2027, e de 20% a partir de 16/12/2027 (antes, 1/6).
// A extensão da compensação dos repousos a outras categorias, que a notícia do MTE atribui à 2.184, não está no
// texto compilado: fica a conferir no DOU.
export const PORTARIA_AJUSTE = {
  numero: '2.184/2026',
  data: '2026-12-10',
  publicacao: 'divulgada pelo MTE em 11/12/2026',
  avulso42: 19.05,               // % sobre o engajamento, de 16/12/2026 a 15/12/2027
  avulso40: 20,                  // % a partir de 16/12/2027
  fonte: 'https://www.gov.br/trabalho-e-emprego/pt-br/assuntos/legislacao/portarias-1/portarias-vigentes-3/Portaria2041de19denovembrode2026compiladaem11.12.26.pdf'
};
// A Portaria MTE 2.141, de 03/12/2026 (DOU de 03/12/2026, edição 227-C, extra; lida pelo vigia da lei em 08/12/2026
// no PDF do gov.br do MTE), complementa o decreto e a 2.041 pros regimes especiais: telefonista, teleatendimento,
// mineiro de subsolo, artista e técnico de espetáculo, radialista, auxiliar de transporte aéreo e jornalista compensam,
// por convenção ou acordo, pela média do mês, com os 2 dias de repouso (art. 3º); quem fica fora da base ou do
// domicílio mais de 7 dias seguidos — motorista de longa distância, petroleiro, aquaviário embarcado, aeronauta e
// mineração em local remoto — tira os repousos depois do ciclo de trabalho, logo na volta, pela convenção ou o acordo,
// sem compensar saldo de um ciclo com outro (arts. 4º a 6º); o motorista segue com o repouso do art. 235-D da CLT, sem
// fracionar nem acumular, e só a 2ª folga se difere (art. 7º); o teleatendimento, até 7h12 por dia e 36 h por semana
// até 15/12/2027 (art. 11). Vigora desde a publicação (art. 15). O texto do STJ difere do gov.br em detalhes de
// redação (p. ex. os parágrafos da 2.041 citados no art. 14): por isso a tela não cita os parágrafos.
export const PORTARIA_ESPECIAIS = {
  numero: '2.141/2026',
  data: '2026-12-03',
  publicacao: 'DOU de 03/12/2026, edição 227-C, extra',
  foraDaBaseDias: 7,
  fonte: 'https://www.gov.br/trabalho-e-emprego/pt-br/assuntos/legislacao/portarias-1/portarias-vigentes-3/PortariaMTE2.141de2026formatada.pdf'
};
// O eSocial (a notícia do portal do eSocial de 27/11/2026, atualizada em 30/11/2026, e a NT S-1.3 nº 08/2026,
// lidas pelo vigia da lei em 07/12/2026): a jornada nova de todos os vínculos ativos vai no S-2206, com os códigos
// novos do tpJornada e as horas por semana no qtdHrsSem — mesmo de quem já estava no limite novo —, até 15/01/2027;
// as regras valem desde 16/12/2026 (o prazo é só do envio), e a admissão desde 16/12/2026 já vai com os códigos novos
// no S-2200 (sem a folha pronta, pelo eSocial Web ou o S-2190 e o S-2200 até o dia 15 do mês seguinte).
export const ESOCIAL = {
  ate: '2027-01-15',
  evento: 'S-2206',
  nota: 'NT S-1.3 nº 08/2026',
  fonte: 'https://www.gov.br/esocial/pt-br/noticias/fim-da-escala-6x1-empregadores-devem-informar-as-mudancas-nas-jornadas-de-trabalho-no-esocial-ate-15-de-janeiro'
};
// o regime compensatório da convenção: os repousos que o mês precisa ter (Portaria, art. 4º, § 4º)
export function repousosDoMes(diasDoMes) { return Math.ceil(2 * diasDoMes / 7); }
export const ETAPAS = {
  e42: { id: 'e42', desde: DATA_42, horas: 42, folgas: 2, divisor: 210, rotulo: '16/12/2026: 42 h e 2 folgas' },
  e40: { id: 'e40', desde: DATA_40, horas: 40, folgas: 2, divisor: 200, rotulo: '16/12/2027: 40 h' }
};

// o teto do RGPS de cada ano (assets/js/tabelas-do-ano.js, com os outros números que mudam com o ano) e o salário do art. 8º
export { TETO_RGPS };
export const salarioArt8 = ano => Math.ceil(doAno(TETO_RGPS, ano).valor * 2.5 * 100) / 100;

export const ROTULOS = {
  '6x1': '6x1', '5x2': '5x2', '5x2c': '5x2 com o sábado compensado', '12x36': '12x36', '24x72': '24x72',
  // os 7 dias marcados no Domínio: a turma cobre a semana toda e a folga de cada um roda (não está lá)
  '7x0': '7 dias com folga em rodízio',
  escala: 'Escala (outra)', turno: 'Turno variável', sem_jornada: 'Sem jornada no Domínio'
};
const rotuloDe = e => ROTULOS[e] || e;

const num = v => (v === null || v === undefined || v === '' || !Number.isFinite(Number(v))) ? null : Number(v);
const arred = (v, c = 2) => Math.round(v * 10 ** c) / 10 ** c;

// ---------- o padrão de cada grupo ----------
// g: a linha de dominio_jornadas (semana, tipo, tipo_escala, ciclo_dias, ciclo_trabalho, min_semana, min_maior_dia,
// horas_semana, …) ou um grupo digitado na tela ({ manual: true, escala, dias, horas, domingo }); nos dois, os dias
// que o escritório informou quando o Domínio não os tem (`informado`, abaixo).
export function padraoDoGrupo(g) {
  const horasContrato = num(g.horas_semana);
  const horasJornada = num(g.min_semana) != null ? arred(num(g.min_semana) / 60, 2) : null;
  const base = {
    horas: horasContrato != null && horasContrato > 0 ? horasContrato : horasJornada,
    horasJornada,
    maiorDia: num(g.min_maior_dia) != null ? arred(num(g.min_maior_dia) / 60, 2) : null,
    domingo: null, sabado: null
  };
  // os dias que o escritório informou (informadoDe, abaixo): mandam nos dias, e o resto vem do grupo como ele é
  const inf = informadoDe(g);
  if (inf) {
    const cru = padraoDoGrupo({ ...g, informado: null });
    const cobre = [...inf.semana].filter(c => c === 'T').length, d = inf.dias;
    const escala = d === 6 ? '6x1' : d === 5 ? '5x2' : d + 'x' + (7 - d);
    const roda = cobre - d;
    return { ...base, horas: cru.horas, horasJornada: cru.horasJornada, maiorDia: cru.maiorDia, escala,
      rotulo: rotuloDe(escala) + (roda > 1 ? ' com as folgas em rodízio' : roda === 1 ? ' com a folga em rodízio' : ''),
      dias: d, folgas: 7 - d, domingo: inf.semana[6] === 'T', sabado: inf.semana[5] === 'T', informado: true,
      // o que faltava no Domínio (o aviso do escritório diz), ou o grupo digitado
      faltava: cru.manual ? 'digitado' : cru.semHoras ? 'sem_horas' : cru.dias === 7 ? 'sete_dias' : 'sem_semana',
      ...(cru.marcada ? { marcada: cru.marcada } : {}), ...(cru.manual ? { manual: true } : {}) };
  }
  // a escala longa vem antes do digitado: o 12x36 digitado na tela é gravado só com o tipo_escala, e ao reabrir
  // ganha o "manual" (sem isto, voltava como "sem jornada" e passava a contar como quem muda em 2027)
  const te = num(g.tipo_escala);
  if (g.manual && te !== 1 && te !== 2) {
    const dias = num(g.dias);
    return { ...base, escala: g.escala || (dias ? dias + 'x' + (7 - dias) : 'sem_jornada'), rotulo: rotuloDe(g.escala || (dias ? dias + 'x' + (7 - dias) : 'sem_jornada')),
      horas: num(g.horas) != null ? num(g.horas) : base.horas, dias, folgas: dias != null ? 7 - dias : null,
      domingo: g.domingo === true, sabado: g.sabado === true, manual: true };
  }
  // a marca de 12x36 ou 24x72 só vale sem horário de semana: no Domínio há jornada marcada 12x36 com o horário
  // cadastrado de segunda a sexta ou a sábado (a fila de 09/11/2026: "a semana vale"). A semana com dia de trabalho
  // manda, e a marca vai em `marcada`, pra tela mandar conferir o cadastro (antes, a turma saía como 12x36, "cabe no
  // limite", e ficava fora de quem muda)
  const comSemana = typeof g.semana === 'string' && /^[TCF-]{7}$/.test(g.semana);
  const escalaLonga = te === 1 ? '12x36' : te === 2 ? '24x72' : null;
  if (escalaLonga && !(comSemana && g.semana.includes('T'))) {
    const dias = te === 1 ? 3.5 : 1.75;
    return { ...base, escala: escalaLonga, rotulo: rotuloDe(escalaLonga), dias, folgas: arred(7 - dias, 2), horas: base.horas != null ? base.horas : 42 };
  }
  const cic = num(g.ciclo_dias), trab = num(g.ciclo_trabalho);
  if (!g.semana && cic && trab != null) {
    const dias = arred(7 * trab / cic, 2);
    return { ...base, escala: 'escala', rotulo: rotuloDe('escala') + ' (' + trab + ' de ' + cic + ' dias)', dias, folgas: arred(7 - dias, 2) };
  }
  if (comSemana) {
    const s = g.semana;
    const t = [...s].filter(c => c === 'T').length;
    const c = [...s].filter(x => x === 'C').length;
    const escala = (t === 5 && c > 0) ? '5x2c' : (t === 6 ? '6x1' : (t === 5 ? '5x2' : t + 'x' + (7 - t)));
    // o dia compensado nem sempre é o sábado (quem trabalha de terça a sábado compensa a segunda)
    const rotulo = escala === '5x2c' && !(c === 1 && s[5] === 'C') ? '5x2 com dia compensado' : rotuloDe(escala);
    // semHoras: o horário do Domínio é só um marcador (a entrada igual à saída), e a ponte manda os dias sem os
    // minutos — os dias de lá podem não ser os de verdade, e a tela manda confirmar
    return { ...base, escala, rotulo, dias: t, folgas: 7 - t, domingo: s[6] === 'T', sabado: s[5] === 'T',
      ...(escalaLonga ? { marcada: escalaLonga } : {}), ...(t > 0 && num(g.min_semana) == null ? { semHoras: true } : {}) };
  }
  if (num(g.tipo) === 3) return { ...base, escala: 'turno', rotulo: rotuloDe('turno'), dias: null, folgas: null };
  return { ...base, escala: 'sem_jornada', rotulo: rotuloDe('sem_jornada'), dias: null, folgas: null };
}

// ---------- os dias que o escritório informa ----------
// Quando o Domínio não diz os dias de uma turma — o horário sem as horas de cada dia (a entrada igual à saída), os 7
// dias marcados (a folga de cada um roda e não está lá), a jornada sem a semana — ou o grupo foi digitado (a tela só
// pergunta a escala), o escritório informa os dias, pelo que a empresa disser: `informado` = { semana, dias }. A
// semana, de segunda a domingo, tem T nos dias em que a turma trabalha e F nos outros; os dias, quantos dias cada
// pessoa trabalha, de 1 a 6. Com mais dias marcados que os de cada pessoa, a folga roda entre os dias marcados.
export function informadoValido(inf) {
  if (!inf || typeof inf !== 'object' || typeof inf.semana !== 'string' || !/^[TF]{7}$/.test(inf.semana)) return false;
  const cobre = [...inf.semana].filter(c => c === 'T').length;
  return Number.isInteger(inf.dias) && inf.dias >= 1 && inf.dias <= 6 && cobre >= inf.dias;
}
// a turma precisa que o escritório informe os dias: o Domínio não os tem (ou o grupo foi digitado). A 12x36, a escala
// de ciclo, o turno e quem está fora do controle de jornada (CLT, art. 62) ficam de fora.
export function precisaDosDias(g) {
  if (!g || [2, 3, 6].includes(num(g.controle))) return false;
  const p = padraoDoGrupo({ ...g, informado: null });
  if (['12x36', '24x72', 'escala', 'turno'].includes(p.escala)) return false;
  return !!(p.manual || p.semHoras || p.escala === 'sem_jornada' || p.dias === 7 || p.dias === 0);
}
// os dias informados que valem: válidos, e só enquanto a turma precisa deles (acertado o Domínio, valem os de lá)
export function informadoDe(g) {
  return g && informadoValido(g.informado) && precisaDosDias(g) ? g.informado : null;
}
// a chave da turma do Domínio nos dias informados do plano (simulacao.dias): a jornada, porque o horário é dela e os
// grupos da mesma jornada têm os mesmos dias; sem a jornada, os campos que separam o grupo. O grupo digitado guarda os
// dias nele mesmo (não tem chave).
export function chaveDaTurma(g) {
  if (!g || g.manual) return null;
  const j = g.jornada == null || g.jornada === '' ? null : String(g.jornada);
  return String(g.codigo == null ? '' : g.codigo) + ':' + (j != null ? j
    : '-:' + [g.horas_semana, g.forma, g.controle, g.categoria, g.unidade].map(v => v == null ? '' : String(v)).join('/'));
}
// os grupos do Domínio com os dias informados do plano (dias: { chave: { semana, dias } }); os que não precisam ficam como estão
export function comOsDiasInformados(grupos, dias) {
  const mapa = dias && typeof dias === 'object' && !Array.isArray(dias) ? dias : {};
  return (grupos || []).map(g => {
    if (!g || g.manual) return g;
    const inf = mapa[chaveDaTurma(g)];
    return informadoValido(inf) && precisaDosDias(g) ? { ...g, informado: { semana: inf.semana, dias: inf.dias } } : g;
  });
}
// o que gravar no plano: só os dias das turmas do Domínio de agora que ainda precisam deles
export function diasParaGravar(grupos, dias) {
  const mapa = dias && typeof dias === 'object' && !Array.isArray(dias) ? dias : {};
  const out = {};
  for (const g of grupos || []) {
    const k = chaveDaTurma(g);
    if (k && informadoValido(mapa[k]) && precisaDosDias(g)) out[k] = { semana: mapa[k].semana, dias: mapa[k].dias };
  }
  return out;
}

// ---------- o que muda em cada etapa ----------
// O limite de horas que a empresa consegue usar em 5 dias: em 16/12/2026, as 42 h — com convenção ou acordo coletivo
// (EC 141, art. 7º) ou, sem eles, pela decisão do STF de 12/11/2026 (8h24 por dia até 15/12/2027, DECISAO_STF). Se a
// decisão cair, sem convenção volta a 8 h × 5 = 40 h já em 16/12/2026.
export function limiteDaEtapa(etapa, { cct = false } = {}) {
  const e = ETAPAS[etapa];
  if (!e) throw new Error('etapa: e42 ou e40');
  return etapa === 'e42' && !cct && !DECISAO_STF.vale ? 40 : e.horas;
}
// o dia mais longo sem compensação: 8 h; em 16/12/2026 sem convenção, as 8h24 da decisão do STF
export function diaMaxDaEtapa(etapa, { cct = false } = {}) {
  return etapa === 'e42' && !cct && DECISAO_STF.vale ? DECISAO_STF.diaMax : 8;
}
const textoStf = 'STF, ' + DECISAO_STF.processo + ', ' + DECISAO_STF.data.split('-').reverse().join('/') + ' (' + DECISAO_STF.obs + ')';

// itens: { tipo: 'folgas' | 'horas' | 'diaria' | 'salario' | 'fora' | 'conferir', texto, base }
export function diagnostico(g, etapa, { cct = false, art8 = null } = {}) {
  const p = padraoDoGrupo(g);
  const e = ETAPAS[etapa];
  const itens = [];
  const n = num(g.empregados) || 0;
  const controle = num(g.controle), categoria = num(g.categoria);
  const limite = limiteDaEtapa(etapa, { cct });
  const foraDoControle = [2, 3, 6].includes(controle);
  const superiorTeto = num(g.superior_teto) || 0;
  const escalaLonga = p.escala === '12x36' || p.escala === '24x72';   // a média da semana conta, no item das escalas

  // a marca de escala do Domínio que não confere com o horário: aviso do escritório (`interno`: fora do relatório)
  if (p.marcada) {
    itens.push({ tipo: 'conferir', interno: true,
      texto: 'No Domínio a jornada está marcada como ' + p.marcada + ', mas o horário cadastrado é de semana: a conta segue o horário. Se a turma trabalha mesmo em ' + p.marcada + ', acerte o horário da jornada no Domínio; se não, tire a marca.',
      base: 'Cadastro da jornada no Domínio. Aviso do escritório: não sai no relatório da empresa.' });
  }
  if (p.informado && !p.manual) {
    const falta = { sem_horas: 'no Domínio o horário da jornada está sem as horas de cada dia', sete_dias: 'no Domínio a jornada tem os 7 dias, sem a folga de cada um',
      sem_semana: 'no Domínio a jornada está sem os dias da semana' }[p.faltava] || 'no Domínio faltam os dias';
    itens.push({ tipo: 'conferir', interno: true,
      texto: 'Os dias desta turma são os informados aqui: ' + falta + '.' + (p.faltava === 'sete_dias' ? '' : ' Acertado o horário da jornada no Domínio, a conta volta a usar o de lá.'),
      base: 'Cadastro da jornada no Domínio. Aviso do escritório: não sai no relatório da empresa.' });
  }
  if (p.semHoras) {
    itens.push({ tipo: 'conferir', interno: true,
      texto: 'No Domínio o horário desta jornada está sem as horas de cada dia (a entrada igual à saída): os dias de trabalho de lá podem não ser os de verdade. Confirme os dias e os horários com a empresa e, se forem outros, acerte o horário da jornada no Domínio, que a conta acompanha.',
      base: 'Cadastro da jornada no Domínio. Aviso do escritório: não sai no relatório da empresa.' });
  }
  // as 2 folgas valem pra todo mundo a partir de 16/12/2026
  if (p.folgas != null && p.folgas < 2) {
    itens.push({ tipo: 'folgas', texto: (p.dias === 7
        ? 'No Domínio a turma aparece nos 7 dias: a folga de hoje roda e não está lá. A partir de 16/12/2026 são 2 por semana (uma, de preferência, no domingo).'
        : 'Hoje folga ' + fmtNum(p.folgas) + ' dia por semana; a partir de 16/12/2026 são 2 (um, de preferência, no domingo).'),
      base: 'CF, art. 7º, XV (EC 141, art. 10, I). Com convenção ou acordo coletivo, o regime compensatório: a média de 2 no mês (9 repousos no mês de 30 ou 31 dias, 8 em fevereiro), com pelo menos 1 a cada 6 dias seguidos de trabalho (' + textoPortaria + ', art. 4º, §§ 3º e 4º)'
        + (DECISAO_STF.vale ? '; o STF tirou as travas semanal e mensal: a convenção ou o acordo define como as folgas são tiradas, mantidos os 2 repousos por semana (' + textoStf + ', item IV).' : '.') });
  } else if (p.folgas == null) {
    itens.push({ tipo: 'conferir', texto: 'Sem a semana no Domínio: confirmar com a empresa quantos dias trabalha (a partir de 16/12/2026, 2 folgas por semana).',
      base: 'CF, art. 7º, XV' });
  }
  // as horas
  if (foraDoControle) {
    itens.push({ tipo: 'conferir', texto: 'Fora do controle de jornada pela CLT, art. 62 (externo, cargo de gestão ou teletrabalho): a emenda não fala desse caso; as 2 folgas valem.',
      base: 'CLT, art. 62; CF, art. 7º, XV' });
  } else if (!escalaLonga && p.horas != null && p.horas > limite) {
    const corte = arred(p.horas - limite, 2);
    itens.push({ tipo: 'horas', texto: 'Contrato de ' + fmtNum(p.horas) + ' h por semana: precisa cair pra ' + limite + ' h (' + fmtNum(corte) + ' h a menos por semana por pessoa), sem reduzir o salário.',
      base: (etapa === 'e42' ? 'EC 141, art. 6º, I' : 'EC 141, art. 6º, II') + ', e art. 2º (sem redução de salário)'
        + (etapa === 'e42' && !cct
          ? (DECISAO_STF.vale
            ? '. Sem convenção ou acordo até 15/12/2026, as 42 h podem ir em 5 dias de até 8h24, sem hora extra nos 24 minutos, até 15/12/2027 (' + textoStf + ', item I).'
            : '. As 42 h em 5 dias pedem 8h24 por dia, e passar das 8 h só com convenção ou acordo coletivo (art. 7º da EC): sem ele, 40 h.')
          : '') });
  } else if (p.horas != null && p.horas <= 40 && etapa === 'e42') {
    itens.push({ tipo: 'horas', texto: 'Já em ' + fmtNum(p.horas) + ' h por semana: não reduz (as 2 folgas valem).', base: 'EC 141, art. 4º', ok: true });
  }
  // o dia mais longo
  const diaMax = diaMaxDaEtapa(etapa, { cct });
  if (p.maiorDia != null && p.maiorDia > diaMax + 1e-9 && !escalaLonga && !foraDoControle) {
    itens.push({ tipo: 'diaria', texto: 'O dia mais longo tem ' + fmtHoras(p.maiorDia) + ': passar das ' + fmtHoras(diaMax) + ' só com compensação por acordo ou convenção coletiva.',
      base: 'CF, art. 7º, XIII; EC 141, art. 7º (até 16/12/2027, pra distribuir as 42 h)'
        + (diaMax > 8 ? '; as 8h24 sem convenção, até 15/12/2027: ' + textoStf + ', item I' : '') });
  }
  // o salário-hora
  if (num(g.unidade) === 1 || num(g.forma) === 2) {
    const fator = arred(44 / e.horas, 4);
    itens.push({ tipo: 'salario', texto: 'Recebe por hora: a hora é ajustada pra manter a remuneração do mês, pela média dos 12 meses antes de 16/12/2026; pelas horas do contrato, ela sobe uns ' + fmtNum(arred((fator - 1) * 100, 2)) + '% (44 ÷ ' + e.horas + ').',
      base: 'EC 141, art. 2º; ' + textoPortaria + ', art. 10, §§ 4º e 5º (a conta pelas horas do contrato é estimativa: vale a média do mês — leitura)' });
  } else if (!escalaLonga && p.horas != null && p.horas > e.horas) {
    itens.push({ tipo: 'salario', texto: 'O salário do mês não muda; o divisor da hora vai de 220 pra ' + e.divisor + ' (a hora extra fica ' + fmtNum(arred((220 / e.divisor - 1) * 100, 2)) + '% mais cara).',
      base: 'EC 141, art. 2º; ' + textoDecreto + ', art. 5º, ' + (etapa === 'e42' ? 'I (divisor 210)' : 'II (divisor 200)')
        + '; o divisor menor da convenção, do acordo ou do contrato fica, se for mais favorável (parágrafo único); ' + textoPortaria + ', art. 10' });
  }
  // as escalas especiais
  if (p.escala === '12x36' || p.escala === '24x72') {
    itens.push({ tipo: 'conferir', texto: etapa === 'e42'
      ? 'A ' + p.escala + ' dá a média de 42 h por semana: cabe no limite de 16/12/2026.'
      : 'A ' + p.escala + ' dá a média de 42 h: acima das 40 h de 16/12/2027. Com a média do mês acima do limite, compensar as horas ou pagar hora extra, nos termos da convenção ou do acordo coletivo; a lei dos regimes diferenciados (art. 7º, § 3º) ainda não existe (o STF deu ao Congresso 180 dias pra fazê-la, em 12/11/2026).',
      base: 'CLT, art. 59-A; CF, art. 7º, § 3º' + (etapa === 'e42' ? '' : '; ' + textoDecreto + ', art. 3º; ' + textoPortaria + ', art. 8º') });
  }
  if (p.escala === 'turno') {
    itens.push({ tipo: 'conferir', texto: 'Turno variável: se for turno ininterrupto de revezamento, 6 h por dia, salvo convenção ou acordo coletivo, com a média do mês no limite da semana (' + e.horas + ' h) e os 2 repousos.',
      base: 'CF, art. 7º, XIV; ' + textoDecreto + ', art. 2º; ' + textoPortaria + ', art. 7º' });
  }
  if (categoria === 111 || num(g.forma) === 3) {
    itens.push({ tipo: 'conferir', texto: 'Intermitente: as 2 folgas e o limite valem nos períodos de convocação.', base: 'CLT, art. 452-A — leitura' });
  }
  if (superiorTeto > 0) {
    itens.push({ tipo: 'fora', texto: superiorTeto + ' com diploma de nível superior e salário a partir de R$ ' + fmtReais(art8 || salarioArt8(null)) + ': fora do controle de jornada, salvo opção do empregador ou norma coletiva (as 2 folgas valem).',
      base: 'EC 141, art. 8º; ' + textoPortaria + ', art. 9º (o salário variável pela média dos 12 meses)' });
  }
  const precisa = itens.some(i => (i.tipo === 'folgas' || i.tipo === 'horas' || i.tipo === 'diaria') && !i.ok);
  return { padrao: p, empregados: n, limite, precisa, itens };
}

// ---------- a empresa ----------
// grupos: as linhas de dominio_jornadas da empresa (ou os digitados). Devolve o retrato e o que cada etapa pede.
export function resumoDaEmpresa(grupos, { cct = false } = {}) {
  const linhas = (grupos || []).filter(g => (num(g.empregados) || 0) > 0);
  const total = linhas.reduce((s, g) => s + num(g.empregados), 0);
  const porEscala = {};
  for (const g of linhas) {
    const p = padraoDoGrupo(g);
    porEscala[p.escala] = (porEscala[p.escala] || 0) + num(g.empregados);
  }
  const etapa = id => {
    let pessoas = 0, horasPerdidas = 0, presencaPerdida = 0, semDados = 0;
    const limite = limiteDaEtapa(id, { cct });
    for (const g of linhas) {
      const n = num(g.empregados);
      const d = diagnostico(g, id, { cct });
      const p = d.padrao;
      if (d.precisa) pessoas += n;
      if (p.folgas == null && p.escala !== 'turno') semDados += n;
      if (![2, 3, 6].includes(num(g.controle)) && p.horas != null && p.horas > limite && !(p.escala === '12x36' || p.escala === '24x72')) {
        horasPerdidas += n * (p.horas - limite);
      }
      if (p.dias != null && p.dias > 5 && !(p.escala === '12x36' || p.escala === '24x72')) presencaPerdida += n * (p.dias - 5);
    }
    return {
      id, limite, pessoas, semDados,
      horasPerdidas: arred(horasPerdidas, 2),
      presencaPerdida: arred(presencaPerdida, 2),
      contratarPorHoras: horasPerdidas > 0 ? Math.ceil(arred(horasPerdidas / limite, 4)) : 0,
      contratarPorPresenca: presencaPerdida > 0 ? Math.ceil(arred(presencaPerdida / 5, 4)) : 0
    };
  };
  return { empregados: total, porEscala, seis: porEscala['6x1'] || 0, e42: etapa('e42'), e40: etapa('e40') };
}

// ---------- o custo ----------
// O custo do mês de uma pessoa: o salário, as provisões do 13º e das férias com o terço (1/12 + 1/12 × 4/3) e, sobre
// tudo, o FGTS (8%) e a contribuição patronal: no Simples (fora do Anexo IV) e no MEI, dentro do DAS; no Anexo IV,
// 20% + o RAT (2%); fora do Simples, 20% + o RAT (2%) + terceiros (5,8%). Sem vale-transporte, alimentação e os
// benefícios da convenção.
export const PROVISOES = 1 / 12 + (1 / 12) * (4 / 3);
export function encargosDoRegime(regime, { anexoIV = false } = {}) {
  const r = String(regime || '').toLowerCase();
  if (/mei/.test(r)) return { fgts: 0.08, inss: 0, rotulo: 'MEI (a CPP de 3% fica de fora)' };
  if (/simples/.test(r)) return anexoIV ? { fgts: 0.08, inss: 0.22, rotulo: 'Simples, Anexo IV (20% + RAT 2%)' } : { fgts: 0.08, inss: 0, rotulo: 'Simples (a contribuição patronal no DAS)' };
  return { fgts: 0.08, inss: 0.278, rotulo: 'Fora do Simples (20% + RAT 2% + terceiros 5,8%)' };
}
export function custoMensal(salario, encargos) {
  const s = num(salario);
  if (s == null) return null;
  return arred(s * (1 + PROVISOES) * (1 + encargos.fgts + encargos.inss), 2);
}

// o salário de referência dos grupos que mudam: a média do salário do mês (o de quem recebe por hora vira mês pelas
// horas do contrato)
export function salarioMedio(grupos) {
  let soma = 0, n = 0;
  for (const g of grupos || []) {
    const s = num(g.salarios), q = num(g.empregados);
    if (s == null || !q) continue;
    const mensal = (num(g.unidade) === 1) ? s * (num(g.horas_mes) || 220) : s;
    soma += mensal; n += q;
  }
  return n ? arred(soma / n, 2) : null;
}

// As saídas pra empresa, por mês, na etapa: contratar (pelas horas ou pela presença), pagar hora extra (as horas que
// faltam) ou reduzir (sem custo em dinheiro, com as horas a menos). opcoes: { regime, anexoIV, cct, salario (o de
// referência, se a tela quiser trocar), presenca (true: conta pela presença nos dias; false: pelas horas) }
export function simular(grupos, etapa, opcoes = {}) {
  const r = resumoDaEmpresa(grupos, { cct: !!opcoes.cct })[etapa];
  const enc = encargosDoRegime(opcoes.regime, { anexoIV: !!opcoes.anexoIV });
  // os grupos que mudam; sem o salário neles (o grupo com menos de 3 vem sem, decisão de 11/11/2026), a média da empresa
  const salario = num(opcoes.salario) != null ? num(opcoes.salario)
    : (salarioMedio((grupos || []).filter(g => diagnostico(g, etapa, opcoes).precisa)) ?? salarioMedio(grupos));
  const porPessoa = custoMensal(salario, enc);
  const pessoas = opcoes.presenca === false ? r.contratarPorHoras : Math.max(r.contratarPorHoras, r.contratarPorPresenca);
  const semanasNoMes = 52 / 12;
  const horasExtraMes = arred(r.horasPerdidas * semanasNoMes, 2);
  // a hora extra: o salário ÷ o divisor da etapa × 1,5; o reflexo da habitual nos 2 repousos, 1/6 do valor dela na
  // semana (Portaria MTE 2.041/2026, art. 11, § 7º); o 13º, as férias e os encargos
  const hora = salario != null ? salario / ETAPAS[etapa].divisor : null;
  const extra = hora != null ? arred(horasExtraMes * hora * 1.5 * (1 + 1 / 6) * (1 + PROVISOES) * (1 + enc.fgts + enc.inss), 2) : null;
  return {
    etapa, resumo: r, encargos: enc, salario, porPessoa,
    contratar: { pessoas, mes: porPessoa != null ? arred(pessoas * porPessoa, 2) : null },
    horaExtra: { horasMes: horasExtraMes, mes: extra },
    reduzir: { horasSemana: r.horasPerdidas, presenca: r.presencaPerdida }
  };
}

// ---------- os números na tela ----------
export function fmtNum(v) {
  const n = num(v);
  if (n == null) return '—';
  return n.toLocaleString('pt-BR', { maximumFractionDigits: 2 });
}
export function fmtReais(v) {
  const n = num(v);
  if (n == null) return '—';
  return n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
export function fmtHoras(h) {
  const n = num(h);
  if (n == null) return '—';
  const min = Math.round(n * 60);
  const hh = Math.floor(min / 60), mm = min % 60;
  return hh + 'h' + (mm ? String(mm).padStart(2, '0') : '');
}

// a situação do plano combinado com a empresa (jornada_planos.situacao)
export const SITUACOES = [
  ['a_conversar', 'A conversar'], ['conversando', 'Conversando'], ['definido', 'Definido com a empresa'],
  ['aplicado', 'Aplicado (aditivo e eSocial)'], ['nao_se_aplica', 'Não se aplica']
];
export const rotuloDaSituacao = s => (SITUACOES.find(x => x[0] === s) || [null, 'A conversar'])[1];
