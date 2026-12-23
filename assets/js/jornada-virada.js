// O que falta desde 16/12/2026 (22/12/2026; a EC 141/2026: 42 horas e duas folgas por semana, 40 horas em 16/12/2027),
// pelo que o Domínio mostra hoje — dominio_jornadas, a foto que a ponte traz todo dia, somada por empresa e jornada. O que
// o DP muda no Domínio some daqui na leitura do dia seguinte, sem ninguém marcar nada. Puro, sem tela: quem usa é a
// dp-jornada.html (o quadro do alto, os filtros e "O que acertar no Domínio" da ficha).
//
// Desde 23/12/2026, mais duas leituras do banco: quem já tem a Jornada eSocial nova e o S-2206 aceito (dominio_dp_prazos,
// o bloco do eSocial, que a ponte 0.12.0 conta no Domínio) e a hora média de quem recebe por hora antes da mudança
// (jornada_hora_antes, a foto de 23/12/2026, com todos ainda nas 44 horas).
//
// As bases: o limite e as folgas, na jornada-6x1.js; o S-2206 de todos os vínculos ativos até 15/01/2027, na notícia do
// eSocial (ESOCIAL), e quem não precisa dele, nas perguntas de lá (PERGUNTAS_ESOCIAL); os passos no Domínio, no guia da
// Thomson Reuters (GUIA_DOMINIO), lido em 22/12/2026; o salário-hora, na Portaria MTE 2.041/2026, art. 10, §§ 4º e 5º (a
// remuneração do mês não cai; pelas horas do contrato, × 220 ÷ 210).
import { DATA_42, DATA_40, ESOCIAL, padraoDoGrupo, fmtNum } from './jornada-6x1.js';
import { nesimoDiaUtil } from './dias-uteis.js';
import { fmtData } from './rescisao-datas.js';

export const GUIA_DOMINIO = 'https://suporte.dominioatendimento.com/central/faces/solucao.html?codigo=14047';
// as perguntas 5.9 a 5.11 (quem manda o S-2206, quem não precisa, o código da folga que varia), lidas em 22/12/2026
export const PERGUNTAS_ESOCIAL = 'https://www.gov.br/esocial/pt-br/empresas/perguntas-frequentes/perguntas-frequentes-producao-empresas-e-ambiente-de-testes/';
// a Jornada eSocial (o tpJornada da NT S-1.3 nº 08/2026) que vale desde 16/12/2026, nas palavras de quem escolhe
export const JORNADAS_ESOCIAL = [
  [13, 'uma folga sempre no domingo e a outra em dia fixo (a de segunda a sexta)'],
  [14, 'uma folga sempre no domingo e a outra em dia que varia'],
  [15, 'as duas em dias que variam, caindo de tempos em tempos no domingo (também com uma delas fixa em outro dia)'],
  [16, 'as duas em dias fixos fora do domingo, com uma folga a mais de tempos em tempos no domingo'],
  [17, 'as duas em dias que variam, nunca no domingo'],
  [18, 'as duas em dias fixos, nunca no domingo'],
  [19, 'o regime de compensação da convenção, do acordo ou da portaria, com a média de duas por semana']
];

const num = v => (v === null || v === undefined || v === '' || !Number.isFinite(Number(v))) ? null : Number(v);
const arred = (v, c = 2) => Math.round(v * 10 ** c) / 10 ** c;
const plural = (n, um, muitos) => n + ' ' + (n === 1 ? um : muitos);
const dias = (a, b) => Math.round((new Date(b + 'T12:00:00Z') - new Date(a + 'T12:00:00Z')) / 86400000);

// a regra que vale no dia: null antes de 16/12/2026
export function regraDeHoje(hoje) {
  if (!hoje || hoje < DATA_42) return null;
  return hoje < DATA_40 ? { desde: DATA_42, horas: 42, horasMes: 210 } : { desde: DATA_40, horas: 40, horasMes: 200 };
}
// o dia em que a folha de dezembro de 2026 é paga, no máximo: o 5º dia útil de janeiro (CLT, art. 459, § 1º)
export const PAGAR_DEZEMBRO = nesimoDiaUtil('2027-01', 5);

// ---------- cada turma ----------
// o que a turma ainda precisa no Domínio. `tipo`:
//   horas     o contrato passa do limite (a jornada nova e as horas)
//   carga     a jornada já é de duas folgas e cabe, mas as horas do contrato ficaram nas de antes
//   horario   as horas do contrato já cabem, mas o horário da jornada soma mais que o limite
//   folgas    as horas cabem, mas a jornada é a de antes: uma folga só, ou o sábado compensado
//   esocial   as horas e as folgas cabem: falta só a Jornada eSocial nova, com o S-2206 (`enviado`: já foi)
//   segue     12x36, 24x72, outra escala, turno ou fora do controle de jornada: nada nas horas; conferir a Jornada eSocial
//   conferir  o Domínio não diz as horas ou os dias
export function acertoDaTurma(g, regra, enviado = false) {
  const p = padraoDoGrupo({ ...g, informado: null });
  const pessoas = num(g.empregados) || 0;
  const porHora = num(g.unidade) === 1 || num(g.forma) === 2;
  const horasMes = num(g.horas_mes) > 0 ? num(g.horas_mes) : p.horas != null ? arred(p.horas * 5) : null;
  const folgas = typeof g.semana === 'string' && /^[TCF-]{7}$/.test(g.semana) ? [...g.semana].filter(c => c === 'F').length : null;
  const base = { jornada: g.jornada == null || g.jornada === '' ? null : g.jornada, rotulo: p.rotulo, pessoas, porHora, horas: p.horas, horasMes, fator: null };
  const compensado = typeof g.semana === 'string' && g.semana[5] === 'C';
  const naHora = porHora && horasMes > regra.horasMes
    ? { fator: arred(horasMes / regra.horasMes, 6), texto: '; recebem por hora: a hora × ' + fmtNum(horasMes) + ' ÷ ' + regra.horasMes + ' (mais ' + fmtNum(arred((horasMes / regra.horasMes - 1) * 100)) + '%), na mesma data' }
    : { fator: null, texto: porHora ? '' : '; o salário do mês não muda' };
  const feito = (tipo, texto, extra = {}) => ({ ...base, ...extra, tipo, texto });

  if ([2, 3, 6].includes(num(g.controle))) return feito('segue', 'fora do controle de jornada (CLT, art. 62): as duas folgas valem; confira a Jornada eSocial');
  if (['12x36', '24x72', 'escala', 'turno'].includes(p.escala)) {
    return feito('segue', p.escala === '12x36' ? 'a 12x36 fica como está: a média da semana cabe, e a Jornada eSocial dela (a 2) segue valendo'
      : 'a média da semana tem de caber nas ' + regra.horas + ' horas, com as duas folgas; confira a Jornada eSocial',
      // a que cabe nas horas e já está na Jornada eSocial 2, 7 ou 9 não manda o S-2206 (a pergunta 5.9)
      { dispensa: p.horas != null && p.horas <= regra.horas + 1e-9 });
  }
  if (p.horas == null || folgas == null) return feito('conferir', 'o Domínio não diz ' + (p.horas == null ? 'as horas do contrato' : 'os dias da semana') + ': confira a jornada');
  const passa = p.horas > regra.horas + 1e-9;
  // o horário cadastrado (com a folga dos minutos que o Domínio arredonda)
  const somaHorario = p.horasJornada != null && p.horasJornada > 0 ? p.horasJornada : null;
  if (passa && folgas >= 2 && somaHorario != null && somaHorario <= regra.horas + 0.5) {
    return feito('carga', 'a jornada já é a nova, mas o contrato segue em ' + fmtNum(p.horas) + ' h: falta o "Horas mês" em ' + regra.horasMes + ', com a mesma data da jornada' + naHora.texto, { fator: naHora.fator });
  }
  if (passa) {
    return feito('horas', 'de ' + fmtNum(p.horas) + ' h pra até ' + regra.horas + ' h por semana ("Horas mês" de ' + fmtNum(horasMes) + ' pra ' + regra.horasMes + '), com a jornada nova de duas folgas' + naHora.texto, { fator: naHora.fator });
  }
  if (somaHorario != null && somaHorario > regra.horas + 0.5) {
    return feito('horario', 'o contrato já está em ' + fmtNum(p.horas) + ' h, mas o horário da jornada soma ' + fmtNum(somaHorario) + ' h: troque a jornada pela nova');
  }
  if (folgas < 2) {
    return feito('folgas', 'as horas cabem (' + fmtNum(p.horas) + ' h): falta a jornada nova, com duas folgas' + (compensado ? ' (o sábado compensado vira folga)' : ''));
  }
  return feito('esocial', 'as horas (' + fmtNum(p.horas) + ' h) e as folgas já cabem' + (enviado ? '' : ': falta só a Jornada eSocial nova'));
}
const ORDEM = ['horas', 'carga', 'horario', 'folgas', 'conferir', 'segue', 'esocial'];

// o que falta numa empresa: as turmas do Domínio, a mais urgente primeiro, e quantos em cada situação
export function acertosDaEmpresa(grupos, regra, enviado = false) {
  const turmas = (grupos || []).filter(g => (num(g.empregados) || 0) > 0).map(g => acertoDaTurma(g, regra, enviado))
    .sort((a, b) => ORDEM.indexOf(a.tipo) - ORDEM.indexOf(b.tipo) || b.pessoas - a.pessoas || String(a.jornada).localeCompare(String(b.jornada), 'pt-BR', { numeric: true }));
  const n = teste => turmas.filter(teste).reduce((s, t) => s + t.pessoas, 0);
  const acima = t => t.tipo === 'horas' || t.tipo === 'carga';
  return { turmas, vinculos: n(() => true), acima: n(acima), porHora: n(t => acima(t) && t.porHora),
    jornada: n(t => t.tipo === 'folgas' || t.tipo === 'horario'), conferir: n(t => t.tipo === 'conferir'), certos: n(t => t.tipo === 'esocial' || t.tipo === 'segue'), dispensa: n(t => !!t.dispensa) };
}

// ---------- a hora de quem recebe por hora ----------
// O Domínio não reajusta a hora sozinho quando o contrato cai pra 210 horas no mês: sem a alteração salarial, o salário do
// mês cai (a EC 141, art. 2º, não deixa). `antes` é a foto de antes da mudança (jornada_hora_antes: a hora média da empresa,
// só dos grupos com 3 pessoas ou mais, e as horas por semana). Só compara quando todos os horistas da empresa já estão no
// limite e quando a média, nas duas fotos, é de 80% deles ou mais; o aumento abaixo de 60% do esperado pede conferência.
export function horaDepois(grupos, antes, regra) {
  if (!antes || !regra) return null;
  const deHora = (grupos || []).filter(g => num(g.unidade) === 1 && (num(g.empregados) || 0) > 0);
  const total = deHora.reduce((s, g) => s + num(g.empregados), 0);
  const horasAntes = num(antes.horas_semana), mediaAntes = num(antes.hora_media), comAntes = num(antes.com_salario) || 0, totalAntes = num(antes.empregados) || 0;
  if (!total || !(mediaAntes > 0) || !(horasAntes > regra.horas) || comAntes < 3 || comAntes < 0.8 * totalAntes) return null;
  if (deHora.some(g => { const h = padraoDoGrupo({ ...g, informado: null }).horas; return h == null || h > regra.horas + 1e-9; })) return null;
  const com = deHora.filter(g => num(g.salarios) != null), nCom = com.reduce((s, g) => s + num(g.empregados), 0);
  if (nCom < 3 || nCom < 0.8 * total) return null;
  const agora = com.reduce((s, g) => s + num(g.salarios), 0) / nCom;
  const esperada = mediaAntes * horasAntes / regra.horas;
  return { antes: arred(mediaAntes), agora: arred(agora), esperada: arred(esperada), ok: agora >= mediaAntes + (esperada - mediaAntes) * 0.6 };
}
// a frase da ficha: { certo, texto }. Na leitura de janeiro em diante, a média que subiu pode ter subido pelo reajuste (o
// salário mínimo, o piso da categoria): aí não dá pra dizer que foi pela mudança das horas, e a frase pede pra conferir
export function fraseDaHora(h, dadosAte) {
  const r = v => 'R$ ' + num(v).toFixed(2).replace('.', ','), base = 'Antes da mudança, a média era ' + r(h.antes) + ', e agora é ' + r(h.agora);
  if (!h.ok) return { certo: false, texto: base + '. Pra o salário do mês não cair, ficaria perto de ' + r(h.esperada) + ': confira a alteração salarial.' };
  if (String(dadosAte || '') >= '2027-01-01') return { certo: null, texto: base + '. O reajuste de janeiro também está nela: confira na folha se a hora subiu pela mudança das horas, que sozinha a levaria a ' + r(h.esperada) + '.' };
  return { certo: true, texto: base + ': subiu junto com a queda das horas.' };
}
// a foto de cada empresa do cadastro (a mais nova), das linhas de jornada_hora_antes: Map(id → a linha)
export function horaAntesPorEmpresa(linhas) {
  const m = new Map();
  for (const h of linhas || []) {
    if (!h.cliente_id) continue;
    const k = String(h.cliente_id), a = m.get(k);
    if (!a || h.dados_ate > a.dados_ate) m.set(k, h);
  }
  return m;
}

// ---------- o S-2206 ----------
// a soma dos códigos do Domínio de cada empresa do cadastro, das linhas do bloco do eSocial de dominio_dp_prazos:
// Map(id → os quatro números). A linha sem os números (a ponte antiga) não entra: vale a data marcada no plano
const DO_ESOCIAL = ['esocial_jornada_nova', 'esocial_jornada_antiga', 'esocial_s2206_aceitos', 'esocial_s2206_abertos'];
export function esocialPorEmpresa(linhas) {
  const m = new Map();
  for (const x of linhas || []) {
    if (!x.cliente_id || num(x.esocial_jornada_nova) == null || num(x.esocial_s2206_aceitos) == null) continue;
    const k = String(x.cliente_id), a = m.get(k) || Object.fromEntries(DO_ESOCIAL.map(c => [c, 0]));
    for (const c of DO_ESOCIAL) a[c] += num(x[c]) || 0;
    m.set(k, a);
  }
  return m;
}
// de onde se sabe do envio: do Domínio, pela ponte (`e.esocial`: quantos funcionários já têm a Jornada eSocial nova e quantos
// já têm o S-2206 aceito), ou, enquanto ela não diz, da data que o DP marca no plano da empresa ("eSocial enviado em"). Quem
// tem até 42 horas e já está na Jornada eSocial 2, 7 ou 9 não precisa do S-2206: a ponte conta a jornada dele como nova e o
// envio, não — são os `dispensados`, até o número das turmas de 12x36, de turno e das outras escalas que cabem nas horas.
// `a`: os acertos da empresa (acertosDaEmpresa)
export function envioDaEmpresa(e, a) {
  const em = e && e.plano && e.plano.esocial_em ? e.plano.esocial_em : null, vinculos = a ? a.vinculos : 0;
  const p = e && e.esocial;
  if (p && num(p.esocial_jornada_nova) != null && num(p.esocial_s2206_aceitos) != null) {
    const nova = Math.min(num(p.esocial_jornada_nova), vinculos), aceitos = Math.min(num(p.esocial_s2206_aceitos), nova);
    const dispensados = Math.min(nova - aceitos, a.dispensa || 0), abertos = num(p.esocial_s2206_abertos) || 0;
    const faltam = vinculos - aceitos - dispensados;
    return { de: 'dominio', em, nova, aceitos, dispensados, abertos, faltam, pronto: vinculos > 0 && !faltam && !abertos };
  }
  return { de: 'plano', em, aceitos: em ? vinculos : 0, dispensados: 0, abertos: 0, faltam: em ? 0 : vinculos, pronto: !!em };
}

// a empresa com a saída da carteira marcada pra antes do prazo do S-2206: quem manda é conversa com o novo escritório
export const saiAntesDoPrazo = saida => !!saida && saida <= ESOCIAL.ate;

// ---------- o escritório inteiro ----------
// empresas: as da tela, cada uma com { id, grupos, doDominio, plano, saida, esocial, horaAntes }. Só as com a jornada no Domínio.
export function resumoDaVirada(empresas, hoje) {
  const regra = regraDeHoje(hoje);
  if (!regra) return null;
  const linhas = (empresas || []).filter(e => e.doDominio && (e.grupos || []).length).map(e => {
    const base = acertosDaEmpresa(e.grupos, regra), envio = envioDaEmpresa(e, base);
    // com o envio feito, ou a Jornada eSocial nova em todos, a turma certa não diz mais que ela falta: o resto é o S-2206
    const a = envio.pronto || (envio.de === 'dominio' && envio.nova === base.vinculos) ? acertosDaEmpresa(e.grupos, regra, true) : base;
    return { id: e.id, ...a, hora: horaDepois(e.grupos, e.horaAntes, regra), envio, saida: regra.desde === DATA_42 && saiAntesDoPrazo(e.saida) ? e.saida : null };
  }).filter(l => l.vinculos > 0);
  const conta = campo => { const com = linhas.filter(l => l[campo] > 0); return { empresas: com.length, pessoas: com.reduce((s, l) => s + l[campo], 0) }; };
  const saindo = linhas.filter(l => l.saida && !l.envio.pronto), soma = f => linhas.reduce((s, l) => s + f(l), 0);
  return { regra, linhas: new Map(linhas.map(l => [l.id, l])), empresas: linhas.length, vinculos: linhas.reduce((s, l) => s + l.vinculos, 0),
    acima: conta('acima'), porHora: conta('porHora'), jornada: conta('jornada'), conferir: conta('conferir'),
    horaErrada: linhas.filter(l => l.hora && !l.hora.ok).length,
    enviadas: linhas.filter(l => l.envio.pronto).length,
    envio: { peloDominio: linhas.some(l => l.envio.de === 'dominio'), aceitos: soma(l => l.envio.aceitos), dispensados: soma(l => l.envio.dispensados),
      abertos: soma(l => l.envio.abertos), faltam: soma(l => l.envio.faltam) },
    saindo: { empresas: saindo.length, pessoas: saindo.reduce((s, l) => s + l.vinculos, 0) } };
}

// os filtros que o quadro abre (o "Acima de 42 h" é também um cartão da tela); l: a linha do resumo daquela empresa
export const FOCOS_DA_VIRADA = {
  acima: { rotulo: 'acima das horas no Domínio', teste: l => !!l && l.acima > 0 },
  hora: { rotulo: 'com quem recebe por hora e ainda está acima das horas', teste: l => !!l && l.porHora > 0 },
  jornada: { rotulo: 'dentro das horas, com a jornada de antes', teste: l => !!l && l.jornada > 0 },
  horaerrada: { rotulo: 'em que as horas caíram e a hora não subiu', teste: l => !!l && !!l.hora && !l.hora.ok },
  envio: { rotulo: 'sem o S-2206 de todos os funcionários', teste: l => !!l && !l.envio.pronto },
  saindo: { rotulo: 'com a saída da carteira até ' + fmtData(ESOCIAL.ate) + ' e sem o envio do S-2206', teste: l => !!l && !!l.saida && !l.envio.pronto }
};

// os S-2206 pela ponte: "15 aceitos, 2 que não precisam, faltam 243 (4 recusados ou sem a resposta do eSocial)"
export function contasDoEnvio(v) {
  return [v.aceitos ? plural(v.aceitos, 'aceito', 'aceitos') : 'nenhum aceito', v.dispensados ? plural(v.dispensados, 'que não precisa', 'que não precisam') : null,
    v.faltam ? (v.faltam === 1 ? 'falta 1' : 'faltam ' + v.faltam) : null].filter(Boolean).join(', ')
    + (v.abertos ? ' (' + plural(v.abertos, 'recusado ou sem a resposta', 'recusados ou sem a resposta') + ' do eSocial)' : '');
}

// o quadro "O que falta": uma frase por coisa, a mais urgente primeiro, cada uma com o filtro que ela abre
export function guiaDaVirada(r, hoje) {
  if (!r || !r.empresas) return [];
  const de = (c, um = 'empresa', muitos = 'empresas') => plural(c.empresas, um, muitos);
  const h = r.regra.horas, out = [];
  if (r.acima.pessoas) {
    out.push({ foco: 'acima', aviso: true, texto: plural(r.acima.pessoas, 'funcionário', 'funcionários') + ' de ' + de(r.acima) + (r.acima.pessoas === 1 ? ' segue' : ' seguem') + ' acima das ' + h + ' horas no Domínio.' });
  }
  if (r.porHora.pessoas) {
    out.push({ foco: 'hora', aviso: true, texto: plural(r.porHora.pessoas, 'deles recebe', 'deles recebem') + ' por hora, em ' + de(r.porHora) + ': a hora sobe na mesma data, porque o salário do mês não pode cair.' });
  }
  if (r.horaErrada) {
    out.push({ foco: 'horaerrada', aviso: true, texto: 'Em ' + plural(r.horaErrada, 'empresa', 'empresas') + ', as horas já caíram e a hora de quem recebe por hora não subiu: sem a alteração salarial, o salário do mês cai.' });
  }
  if (r.jornada.pessoas) {
    out.push({ foco: 'jornada', texto: plural(r.jornada.pessoas, 'funcionário', 'funcionários') + ' de ' + de(r.jornada) + (r.jornada.pessoas === 1 ? ' está' : ' estão') + ' dentro das horas, mas com a jornada de antes no Domínio (uma folga só ou o sábado compensado).' });
  }
  const prazo = dias(hoje, ESOCIAL.ate);
  if (r.regra.desde === DATA_42 && r.enviadas < r.empresas) {
    const quando = prazo > 1 ? 'até ' + fmtData(ESOCIAL.ate) + ' (faltam ' + prazo + ' dias)' : prazo === 1 ? 'até amanhã, ' + fmtData(ESOCIAL.ate) : prazo === 0 ? 'até hoje' : 'até ' + fmtData(ESOCIAL.ate) + ' (o prazo passou)';
    out.push({ foco: 'envio', aviso: prazo <= 10, texto: 'O ' + ESOCIAL.evento + ' dos ' + r.vinculos + ' funcionários vai ' + quando + ', mesmo de quem já estava no limite: '
      + (r.envio.peloDominio ? contasDoEnvio(r.envio) + '.'
        : r.enviadas ? plural(r.enviadas, 'empresa', 'empresas') + ' com o envio marcado no plano, ' + (r.empresas - r.enviadas) + ' sem.' : 'nenhuma empresa com o envio marcado no plano.') });
  }
  if (r.saindo.empresas) {
    out.push({ foco: 'saindo', texto: plural(r.saindo.empresas, 'empresa', 'empresas') + ', com ' + plural(r.saindo.pessoas, 'funcionário', 'funcionários') + (r.saindo.empresas === 1 ? ', sai' : ', saem')
      + ' da carteira até ' + fmtData(ESOCIAL.ate) + ': combine quem manda o ' + ESOCIAL.evento + ', nós ou o novo escritório.' });
  }
  if (!out.length) {
    out.push({ ok: true, texto: 'No Domínio, todos dentro das ' + h + ' horas e com as duas folgas' + (r.regra.desde === DATA_42 ? ', com o ' + ESOCIAL.evento + ' em dia' : '') + '.' });
  }
  return out;
}

// ---------- os passos no Domínio ----------
// [{ titulo, texto }], na ordem de fazer. Do guia da Thomson Reuters (GUIA_DOMINIO), com as datas de dezembro de 2026
export function passosNoDominio(regra) {
  // só os de 16/12/2026: os de 16/12/2027 (40 horas, 200 no mês) saem do guia que a Domínio publicar pra ela
  if (!regra || regra.desde !== DATA_42) return [];
  const antes = 220, exemplo = fmtDinheiro(Math.ceil(10 * antes / regra.horasMes * 100 - 1e-6) / 100);
  return [
    { titulo: 'O horário de verdade', texto: 'Confirme com a empresa os dias e as horas desde ' + fmtData(regra.desde) + '. O que passou das ' + regra.horas + ' horas na semana é hora extra.' },
    { titulo: 'A jornada nova', texto: 'Arquivo › Jornadas: crie outra, sem mudar a antiga, com o "Início em" a partir de 01/12/2026, a "Jornada eSocial" nova e duas folgas na semana. Se o horário do dia mudar, crie antes o horário, em Arquivo › Horários.' },
    { titulo: 'Os funcionários, em lote', texto: 'Utilitários › Alterar cadastros › Empregados: marque os que mudam igual e clique em Alterar. Preencha "Jornada para" e "Horas mês" com ' + regra.horasMes + ',00, na mesma "Data da alteração", até ' + fmtData(regra.desde) + '. As horas da semana e do dia ele calcula: não mude. É essa alteração que gera o S-2206.' },
    { titulo: 'Quem recebe por hora', texto: 'Faça a alteração salarial na mesma data: a hora × ' + antes + ' ÷ ' + regra.horasMes + ' (R$ 10,00 vira R$ ' + exemplo + '). O Domínio não reajusta sozinho. Com horas que variam no mês, vale a média dos 12 meses antes de 16/12/2026.' },
    { titulo: 'Quem já estava no limite', texto: 'Também troca pra Jornada eSocial nova, com o S-2206, sem mudar as horas. Pela pergunta 5.9 do eSocial, só não precisa quem tem até 42 horas e já está na Jornada eSocial 2, 7 ou 9.' },
    { titulo: 'A folha de dezembro', texto: 'Calcule com o Domínio na versão 10.6A-11, Atualização 05 ou mais nova. Em Parâmetros › Geral › Cálculo, desmarque "Calcular salário no mês da alteração salarial de forma proporcional à data da alteração". As horas normais têm de sair com ' + regra.horasMes + ',00. O pagamento é até ' + fmtData(PAGAR_DEZEMBRO) + '.' }
  ];
}
function fmtDinheiro(v) { return Number(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
