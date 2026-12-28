// O reajuste anual dos honorários da carteira (22/12/2026, nas melhorias que o Samuel pediu; as reuniões do reajuste são em
// janeiro). Puro: a tela (reajuste-anual-tela.js, na aba Carteira da Precificação) lê o banco e passa.
//
// O que o contrato dá: a cláusula 11.1 do contrato do kit (clientes/editar.html) reajusta todo ano, em janeiro, pela
// variação da Selic ou do IPCA no período, a que for maior. O que a lei exige (Lei 10.192/2001, art. 2º, §§ 1º e 2º): o
// reajuste por índice não pode ter periodicidade menor que um ano, e a revisão do contrato recomeça a contagem — por isso
// quem entrou, ou teve o honorário mudado, há menos de 12 meses fica fora do índice.
//
// Cada empresa tem um caminho: CONVERSAR (o motor ou o crescimento dela pedem mais que o índice: é reunião), o ÍNDICE (o
// comunicado basta), MENOS DE 12 MESES (ainda não), o MEI (o preço é o do plano, na aba MEI) e a sem honorário no sistema.
//
// O histórico do honorário sai das mensalidades do Conta Azul (o espelho tem as competências desde 12/2024); o que cresceu,
// da ponte do Domínio; o motor, da Carteira. Quem grava é a tela, em revisoes_honorario (a proposta com a marca _reajuste):
// o aceito entra no boleto pela regra que já existe, e a troca no contrato do Conta Azul é à mão (a API de lá não edita).
import { chaveDaPessoa } from './honorario-hoje.js';
import { referenciaDaLinha } from './precificacao-carteira.js';
import { porqueDasNotas } from './notas-emitidas.js';

const RE_MES = /^\d{4}-\d{2}$/;
const num = v => { if (v == null || v === '') return null; const x = Number(v); return Number.isFinite(x) ? x : null; };
const r2 = v => Math.round(v * 100) / 100;
export const MARCA = '_reajuste';                 // em respostas: { ano, indice, qual, caminho, em, por }
export const ESPELHO_DESDE = '2024-12';           // o espelho do Conta Azul está inteiro desde esta competência
// a meta por mês é dos sócios e fica no navegador; sem ela, a carteira toda no motor, no milhar de cima (metaDoMotor, abaixo)

// ---------- os meses ----------
export function mesMais(comp, n) {
  const [a, m] = String(comp).split('-').map(Number), t = a * 12 + (m - 1) + n;
  return String(Math.floor(t / 12)).padStart(4, '0') + '-' + String(t % 12 + 1).padStart(2, '0');
}
export function mesesEntre(de, ate) {
  if (!RE_MES.test(String(de || '')) || !RE_MES.test(String(ate || ''))) return null;
  const n = c => Number(c.slice(0, 4)) * 12 + Number(c.slice(5, 7));
  return n(ate) - n(de);
}
export const mesBR = c => (RE_MES.test(String(c || '')) ? c.slice(5, 7) + '/' + c.slice(0, 4) : '');
const NOMES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
export const mesPorExtenso = c => (RE_MES.test(String(c || '')) ? NOMES[Number(c.slice(5, 7)) - 1] + ' de ' + c.slice(0, 4) : '');
// a campanha é a do janeiro mais perto: de julho em diante, o do ano que vem; até junho, o deste
export function anoDaCampanha(hoje) {
  const a = Number(String(hoje).slice(0, 4)), m = Number(String(hoje).slice(5, 7));
  return m >= 7 ? a + 1 : a;
}
export const vigenciaDe = ano => ano + '-01';

// ---------- o índice do contrato ----------
// os 12 meses de cada índice, com o mês até onde vão; dezembro sai em janeiro (a Selic no dia 1º, o IPCA no dia 12/01/2027):
// a tela deixa trocar. A Selic é a da tabela mensal da Receita, um mês sobre o outro (de 12/2025 a 11/2026: 1,22 · 1,16 · 1,00 ·
// 1,21 · 1,09 · 1,07 · 1,12 · 1,22 · 1,09 · 1,08 · 1,07 · 0,97), que qualquer um refaz. Ano novo, ponha os dele.
export const INDICES = {
  2027: { selic: 14.14, ipca: 4.82, ate: '2026-11' },
};
export function indiceDoContrato({ selic = null, ipca = null } = {}) {
  const s = num(selic), i = num(ipca);
  if (s == null && i == null) return null;
  return i == null || (s != null && s >= i) ? { qual: 'selic', nome: 'Selic', pct: s } : { qual: 'ipca', nome: 'IPCA', pct: i };
}
// os honorários da casa são múltiplos de R$ 5. Pelo índice, o múltiplo de baixo: o reajuste nunca passa do que o contrato dá
export const PASSO = 5;
export const comIndice = (valor, pct) => Math.floor((Number(valor) * (100 + Number(pct))) / 100 / PASSO + 1e-9) * PASSO;
export const arredondar = valor => Math.round(Number(valor) / PASSO) * PASSO;

// ---------- o histórico do honorário ----------
// as mensalidades por pessoa do Conta Azul (mensalidadesDoContaAzul, de honorario-hoje.js): Map chave → [{ comp, valor }], uma
// por competência (com mais de uma, a de vencimento mais novo e, no empate, a maior: a regra do honorário de hoje), em ordem
export function historicoPorPessoa(mensalidades) {
  const por = new Map();
  for (const m of mensalidades || []) {
    const comp = String((m && (m.competencia || m.vencimento)) || '').slice(0, 7);
    if (!RE_MES.test(comp) || !(Number(m.total) > 0)) continue;
    const k = chaveDaPessoa(m);
    if (!por.has(k)) por.set(k, new Map());
    const meses = por.get(k), a = meses.get(comp), v = String(m.vencimento || '');
    if (!a || v > a.venc || (v === a.venc && Number(m.total) > a.valor)) meses.set(comp, { comp, valor: Number(m.total), venc: v });
  }
  const out = new Map();
  por.forEach((meses, k) => out.set(k, [...meses.values()].map(({ comp, valor }) => ({ comp, valor })).sort((a, b) => (a.comp < b.comp ? -1 : 1))));
  return out;
}
const DESVIO = 2;      // até dois meses fora do valor (o mês com desconto, o proporcional) não é reajuste: o valor voltou
const QUASE = 0.02;    // até 2% de diferença é o mesmo valor (o desconto de R$ 5, o arredondamento do contrato)
const mesmo = (a, b) => Math.abs(a - b) <= a * QUASE;
// os trechos de mesmo valor, sem os desvios: os meses fora do valor no meio de um trecho e o mês sozinho entre dois valores
function trechos(meses) {
  const t = [];
  for (const m of meses) {
    const u = t[t.length - 1];
    if (u && mesmo(u.valor, m.valor)) u.meses.push(m); else t.push({ valor: m.valor, meses: [m] });
  }
  for (let i = 1; i < t.length - 1;) {
    const antes = t[i - 1], fora = t[i], depois = t[i + 1];
    if (fora.meses.length <= DESVIO && mesmo(antes.valor, depois.valor)) {
      antes.meses.push(...depois.meses);
      t.splice(i, 2);
      i = Math.max(1, i - 1);
    } else if (fora.meses.length === 1 && antes.meses.length > 1 && depois.meses.length > 1) t.splice(i, 1);
    else i++;
  }
  return t;
}
// reajusteAnterior(meses, ate) → { atual, desde, antes, pct, tipo } | null: o valor da competência mais nova até a data, desde
// quando ele é o mesmo e o que era antes (as competências depois da data só dizem se o mês dela é um desvio). tipo: 'aumento',
// 'reducao', 'entrada' (é o valor da entrada) ou 'inicio' (já era este no começo do espelho: o último reajuste é de antes)
export function reajusteAnterior(meses, ate) {
  const ts = trechos(meses || []), i = ts.findLastIndex(t => !ate || t.meses[0].comp <= ate);
  if (i < 0) return null;
  const u = ts[i], a = ts[i - 1] || null, ultimoDe = t => t.meses.filter(m => !ate || m.comp <= ate).pop().valor;
  const atual = ultimoDe(u), antes = a ? ultimoDe(a) : null, desde = u.meses[0].comp;
  return {
    atual, desde, antes, pct: a ? (atual - antes) / antes : null,
    tipo: a ? (atual > antes ? 'aumento' : 'reducao') : desde <= ESPELHO_DESDE ? 'inicio' : 'entrada',
  };
}
// o valor da pessoa numa competência (o contrato do Conta Azul já tem as dos meses que vêm)
export const valorNaCompetencia = (meses, comp) => { const m = (meses || []).find(x => x.comp === comp); return m ? m.valor : null; };

// ---------- o que cresceu em 12 meses (a ponte do Domínio) ----------
const CAMPOS_MES = ['rbt12', 'meses_rbt12', 'funcionarios_ativos', 'notas_saida', 'notas_entrada'];
export const COLUNAS_DO_CRESCIMENTO = 'cliente_id, competencia, ' + CAMPOS_MES.join(', ');
function porMes(linhas) {
  const out = new Map();
  for (const l of linhas || []) {
    if (!l || !RE_MES.test(String(l.competencia || ''))) continue;
    const m = out.get(l.competencia) || {};
    for (const c of CAMPOS_MES) { const v = num(l[c]); if (v != null && (m[c] == null || v > m[c])) m[c] = v; }
    out.set(l.competencia, m);
  }
  return out;
}
// o último mês fechado: depois do dia 20, o passado; senão, o de dois meses atrás (a regra do Comparativo e do Fator R)
export const ultimoMesFechado = hoje => mesMais(String(hoje).slice(0, 7), Number(String(hoje).slice(8, 10)) > 20 ? -1 : -2);
// crescimento(linhas de dominio_mensal, hoje) → { vendas, pessoas, notas }, cada um null quando não dá pra comparar:
//   vendas: o RBT12 do Simples (a receita dos 12 meses antes do mês) contra o de um ano antes, os dois com os 12 meses
//   pessoas: os funcionários no último mês fechado contra o mesmo mês do ano anterior
//   notas: a média por mês das notas (as de saída e as de entrada) nos meses fechados que existem nos dois anos
export function crescimento(linhas, hoje) {
  const m = porMes(linhas), fechado = ultimoMesFechado(hoje);
  const dado = (c, k) => { const x = m.get(c); return x && x[k] != null ? x[k] : null; };
  const out = { vendas: null, pessoas: null, notas: null };
  const cheio = c => dado(c, 'rbt12') > 0 && (dado(c, 'meses_rbt12') == null || dado(c, 'meses_rbt12') >= 12);
  for (let c = mesMais(fechado, 1), i = 0; i < 4; i++, c = mesMais(c, -1)) {
    const a = mesMais(c, -12);
    if (!cheio(c) || !cheio(a)) continue;
    out.vendas = { antes: r2(dado(a, 'rbt12')), agora: r2(dado(c, 'rbt12')), pct: dado(c, 'rbt12') / dado(a, 'rbt12') - 1, ate: mesMais(c, -1) };
    break;
  }
  for (let c = fechado, i = 0; i < 3; i++, c = mesMais(c, -1)) {
    const a = mesMais(c, -12);
    if (dado(c, 'funcionarios_ativos') == null || dado(a, 'funcionarios_ativos') == null) continue;
    out.pessoas = { antes: dado(a, 'funcionarios_ativos'), agora: dado(c, 'funcionarios_ativos'), mes: c };
    break;
  }
  const notas = c => { const s = dado(c, 'notas_saida'), e = dado(c, 'notas_entrada'); return s == null && e == null ? null : (s || 0) + (e || 0); };
  const pares = [];
  for (let c = fechado, i = 0; i < 12; i++, c = mesMais(c, -1)) { const x = notas(c), y = notas(mesMais(c, -12)); if (x != null && y != null) pares.push([y, x, c]); }
  if (pares.length >= 2) {
    const antes = pares.reduce((s, p) => s + p[0], 0) / pares.length, agora = pares.reduce((s, p) => s + p[1], 0) / pares.length;
    if (antes > 0) out.notas = { antes: Math.round(antes), agora: Math.round(agora), pct: agora / antes - 1, meses: pares.map(p => p[2]).sort() };
  }
  return out;
}

// ---------- a revisão que é só a proposta do reajuste ----------
// a proposta em aberto (com a marca) não é o estudo da empresa: a lista da Carteira segue com o estudo, e ela fica à parte.
// Aceita ou mantida, vira a decisão, como qualquer revisão
export const ehDoReajuste = r => !!(r && r.respostas && r.respostas[MARCA]);
export const propostaAberta = r => ehDoReajuste(r) && r.status === 'proposto';
export function separarPropostas(revisoes) {
  const abertas = new Map(), resto = [];
  (revisoes || []).forEach(r => {
    if (!propostaAberta(r)) { resto.push(r); return; }
    const a = abertas.get(r.cliente_id);
    if (!a || String(r.atualizado_em || r.criado_em) > String(a.atualizado_em || a.criado_em)) abertas.set(r.cliente_id, r);
  });
  return { abertas, resto };
}

// a decisão da campanha: a revisão aceita com a vigência nela (de qualquer origem) ou a mantida com a marca do ano, a mais
// nova. O estudo que alguém abrir depois não apaga a decisão
export function decisaoDaCampanha(revisoes, vigencia) {
  const doAno = r => ehDoReajuste(r) && String(r.respostas[MARCA].ano) === vigencia.slice(0, 4);
  // a proposta da campanha aceita pra começar antes (ou depois) de janeiro também é a decisão dela
  const vale = r => r && ((r.status === 'aceito' && Number(r.honorario_novo) > 0 && (doAno(r) || String(r.vigencia || '') >= vigencia)) || (r.status === 'mantido' && doAno(r)));
  const quando = r => String(r.atualizado_em || r.criado_em || '');
  return (revisoes || []).filter(vale).reduce((m, r) => (!m || quando(r) > quando(m) ? r : m), null);
}

// ---------- a linha de cada empresa ----------
export const CAMINHOS = {
  conversar: { nome: 'Conversar', dica: 'O motor ou o crescimento da empresa pedem mais que o índice: é assunto de reunião.' },
  indice: { nome: 'Só o índice', dica: 'O índice do contrato basta: o comunicado resolve.' },
  novo: { nome: 'Menos de 12 meses', dica: 'O índice só vale com 12 meses de contrato ou do último reajuste (Lei 10.192/2001, art. 2º).' },
  mei: { nome: 'MEI', dica: 'O preço do MEI é o do plano: aba MEI.' },
  sem_valor: { nome: 'Sem honorário', dica: 'O sistema não achou o honorário de hoje.' },
};
export const MARGEM_DO_MOTOR = 0.15;      // o motor a 15% ou mais acima do valor com o índice: vale a conversa
export const CRESCEU = 0.2;               // as vendas 20% ou mais em 12 meses
export const TETO_PADRAO = 30;            // a sugestão da conversa: até o motor, no máximo 30% sobre o de hoje

// linhaDoReajuste(l, { vigencia, indice, teto, meses, mensal, hoje, proposta }) → a linha da tela
//   l: a linha da Carteira ({ cliente, hoje, mei, piso, revisao, entrada }); meses: o histórico da pessoa; mensal: as linhas
//   do Domínio dela; proposta: a proposta em aberto (separarPropostas); decisao: a aceita ou a mantida (decisaoDaCampanha)
export function linhaDoReajuste(l, { vigencia, indice = null, teto = TETO_PADRAO, meses = null, mensal = null, hoje, proposta = null, decisao } = {}) {
  const valor = l.hoje && Number(l.hoje.valor) > 0 ? Number(l.hoje.valor) : null;
  const ate = l.hoje && l.hoje.fonte === 'conta_azul' && l.hoje.competencia ? l.hoje.competencia : String(hoje).slice(0, 7);
  const ultimo = reajusteAnterior(meses, ate);
  const ref = l.mei ? null : referenciaDaLinha({ piso: l.piso, revisao: l.revisao, hoje: l.hoje });
  const motor = ref && (ref.tipo === 'piso' || ref.tipo === 'revisado') ? { valor: ref.valor, tipo: ref.tipo } : null;
  const cresceu = crescimento(mensal, hoje);
  // desde quando conta o ano: a última mudança do valor ou, sem ela, a entrada
  const entrada = RE_MES.test(String(l.entrada || '').slice(0, 7)) ? String(l.entrada).slice(0, 7) : null;
  const desde = ultimo && ultimo.tipo !== 'inicio' ? ultimo.desde : ultimo ? null : entrada;
  const idade = desde ? mesesEntre(desde, vigencia) : null;
  const novo = idade != null && idade < 12;
  const pct = indice ? indice.pct : null;
  const peloIndice = valor && pct != null && pct > 0 ? comIndice(valor, pct) : null;
  let caminho;
  if (l.mei) caminho = 'mei';
  else if (!valor) caminho = 'sem_valor';
  else if (novo) caminho = 'novo';
  else {
    const base = peloIndice || valor;
    const peloMotor = motor && motor.valor >= base * (1 + MARGEM_DO_MOTOR);
    const peloCrescimento = !!(cresceu.vendas && cresceu.vendas.pct >= CRESCEU) || !!(cresceu.pessoas && cresceu.pessoas.agora - cresceu.pessoas.antes >= 3);
    caminho = peloMotor || (peloCrescimento && motor && motor.valor > base) ? 'conversar' : 'indice';
  }
  let sugerida = null;
  if (caminho === 'indice') sugerida = peloIndice;
  else if (caminho === 'conversar') sugerida = Math.max(peloIndice || 0, arredondar(Math.min(motor.valor, valor * (1 + teto / 100))));
  if (sugerida != null && !(sugerida > valor)) sugerida = null;

  // como está: aceito, mantido, já trocado no Conta Azul, proposto ou em aberto
  const r = decisao !== undefined ? decisao : decisaoDaCampanha([l.revisao], vigencia);
  const noMes = valorNaCompetencia(meses, vigencia);
  let estado = 'aberto', de = valor, para = null;
  if (r && r.status === 'aceito') { estado = 'aceito'; de = num(r.honorario_atual) || valor; para = Number(r.honorario_novo); }
  else if (r) estado = 'mantido';
  else if (ultimo && ultimo.tipo === 'aumento' && ultimo.desde >= vigencia) { estado = 'feito'; de = ultimo.antes; para = ultimo.atual; }
  else if (noMes != null && ultimo && noMes > ultimo.atual) { estado = 'feito'; de = ultimo.atual; para = noMes; }
  else if (proposta && Number(proposta.honorario_novo) > 0) { estado = 'proposto'; para = Number(proposta.honorario_novo); }
  return {
    l, id: l.cliente.id, nome: l.cliente.nome_principal, valor, ultimo, idade, desde, motor, cresceu, indice: peloIndice, caminho, sugerida, estado, de, para,
    proposta, decisao: r, vigencia, apos12: novo ? mesMais(desde, 12) : null,
    // o aceito já no contrato do Conta Azul: a competência da vigência (ou a seguinte dela) com o valor combinado
    noContaAzul: estado === 'aceito' ? noMes === para || valorNaCompetencia(meses, String(r.vigencia)) === para : estado === 'feito',
  };
}

// ---------- os porquês, pra levar na conversa ----------
const reais = v => 'R$ ' + Math.round(Number(v)).toLocaleString('pt-BR');
const mil = v => { const x = Number(v); return x >= 999500 ? 'R$ ' + (x / 1e6).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' milh' + (x < 1.95e6 ? 'ão' : 'ões') : 'R$ ' + Math.round(x / 1000).toLocaleString('pt-BR') + ' mil'; };
const por100 = p => Math.round(p * 100).toLocaleString('pt-BR') + '%';
// As guias de parcelamento que o escritório emite todo mês pela empresa (28/12/2026): as obrigações ligadas com PARCELAMENTO no
// nome. É trabalho que quase sempre veio depois do contrato e que o cliente não vê como serviço; o motor já conta cada uma.
const DE_ONDE = [[/SIMPLES/, 'do Simples Nacional'], [/\bMEI\b/, 'do MEI'], [/\bICMS\b/, 'do ICMS'], [/E-?CAC/, 'da Receita (e-CAC)'], [/PGFN|REGULARIZE/, 'da dívida ativa (PGFN)']];
export function porqueDosParcelamentos(obrigacoes, { valor = null } = {}) {
  const ps = [...new Set((obrigacoes || []).map(o => String(o == null ? '' : o).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().trim()))].filter(o => /PARCELAMENTO/.test(o));
  if (!ps.length) return null;
  const n = ps.length, v = num(valor), quais = DE_ONDE.filter(([rx]) => ps.some(o => rx.test(o))).map(q => q[1]);
  const lista = quais.length > 1 ? quais.slice(0, -1).join(', ') + ' e ' + quais[quais.length - 1] : quais[0] || '';
  return { id: 'parcelamentos', sobe: true, texto: 'Emitimos ' + (n === 1 ? '1 guia' : n + ' guias') + ' de parcelamento por mês',
    detalhe: (lista ? lista[0].toUpperCase() + lista.slice(1) + ': são ' : 'São ') + n * 12 + ' guias por ano.'
      + (v > 0 ? ' O motor já conta cada parcelamento: ' + v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }).replace(/\u00a0/g, ' ') + ' por mês, antes dos ajustes.' : '') };
}
export function porquesDaLinha(x) {
  const out = [], c = x.cresceu || {};
  // as notas que o escritório emite sem cobrar à parte vêm primeiro: é trabalho que a mensalidade não conta (22/12/2026)
  const emitimos = porqueDasNotas(x.l && x.l.emissoes, { preco: x.l && x.l.precoDaNota });
  if (emitimos) out.push(emitimos);
  const guias = porqueDosParcelamentos(x.l && x.l.obrigacoes, { valor: x.l && x.l.valorDoParcelamento });
  if (guias) out.push(guias);
  if (c.vendas && Math.abs(c.vendas.pct) >= 0.05) {
    out.push({ id: 'vendas', sobe: c.vendas.pct > 0, texto: (c.vendas.pct > 0 ? 'Vendas +' : 'Vendas −') + por100(Math.abs(c.vendas.pct)), detalhe: 'De ' + mil(c.vendas.antes) + ' pra ' + mil(c.vendas.agora) + ' em 12 meses, até ' + mesBR(c.vendas.ate) + ' (o RBT12 do Domínio).' });
  }
  if (c.pessoas && c.pessoas.agora !== c.pessoas.antes) {
    out.push({ id: 'pessoas', sobe: c.pessoas.agora > c.pessoas.antes, texto: 'Equipe de ' + c.pessoas.antes + ' pra ' + c.pessoas.agora, detalhe: 'Funcionários em ' + mesBR(c.pessoas.mes) + ', contra o mesmo mês do ano anterior.' });
  }
  if (c.notas && Math.abs(c.notas.pct) >= 0.15 && Math.abs(c.notas.agora - c.notas.antes) >= 10) {
    out.push({ id: 'notas', sobe: c.notas.pct > 0, texto: 'Notas de ' + c.notas.antes.toLocaleString('pt-BR') + ' pra ' + c.notas.agora.toLocaleString('pt-BR') + ' por mês',
      detalhe: 'A média de ' + c.notas.meses.map(mesBR).join(', ') + ' contra os mesmos meses do ano anterior.' });
  }
  return out;
}
// desde quando o valor é o mesmo, em palavras
export function textoDoUltimo(x) {
  const u = x.ultimo;
  if (!u) return x.desde ? { curto: 'entrou em ' + mesBR(x.desde), longo: 'O Conta Azul não tem o histórico desta empresa: vale a entrada na carteira.' } : { curto: 'sem histórico', longo: 'O Conta Azul não tem mensalidade desta empresa.' };
  if (u.tipo === 'inicio') return { curto: 'igual desde ' + mesBR(ESPELHO_DESDE) + ' ou antes', longo: 'O valor é o mesmo em todas as mensalidades que o sistema tem do Conta Azul, desde ' + mesBR(ESPELHO_DESDE) + '.' };
  if (u.tipo === 'entrada') return { curto: 'igual desde a entrada, ' + mesBR(u.desde), longo: 'É o valor da primeira mensalidade, de ' + mesBR(u.desde) + '.' };
  const p = Math.round(u.pct * 1000) / 10;
  return { curto: mesBR(u.desde) + ': ' + (p > 0 ? '+' : '−') + Math.abs(p).toLocaleString('pt-BR') + '%', longo: 'Em ' + mesBR(u.desde) + ', de ' + reais(u.antes) + ' pra ' + reais(u.atual) + '.' };
}

// ---------- o placar e os cenários ----------
const ganho = x => (x.para != null && x.de != null ? x.para - x.de : 0);
// placar(linhas, meta) → { meta, aceito: { n, soma }, proposto, sugerido, total, falta }: por mês
export function placar(linhas, meta = 0) {
  const g = { aceito: { n: 0, soma: 0 }, proposto: { n: 0, soma: 0 }, sugerido: { n: 0, soma: 0 } };
  (linhas || []).forEach(x => {
    if (x.estado === 'aceito' || x.estado === 'feito') { g.aceito.n++; g.aceito.soma += ganho(x); }
    else if (x.estado === 'proposto') { g.proposto.n++; g.proposto.soma += ganho(x); }
    else if (x.estado === 'aberto' && x.sugerida != null) { g.sugerido.n++; g.sugerido.soma += x.sugerida - x.valor; }
  });
  Object.values(g).forEach(v => { v.soma = r2(v.soma); });
  const total = r2(g.aceito.soma + g.proposto.soma + g.sugerido.soma);
  return { meta, ...g, total, falta: r2(Math.max(0, meta - total)) };
}
// cenarios(linhas) → quanto a carteira daria a mais por mês: só o índice; a sugestão da tela; todas no motor (o índice, onde
// ele passa do motor). Só quem já tem 12 meses, fora o MEI
export function cenarios(linhas) {
  const ls = (linhas || []).filter(x => x.caminho === 'conversar' || x.caminho === 'indice');
  const soma = f => { let n = 0, s = 0; ls.forEach(x => { const v = f(x); if (v != null && v > x.valor) { n++; s += v - x.valor; } }); return { n, soma: r2(s) }; };
  return {
    base: { n: ls.length, soma: r2(ls.reduce((s, x) => s + x.valor, 0)) },
    indice: soma(x => x.indice), sugestao: soma(x => x.sugerida), motor: soma(x => Math.max(x.indice || 0, x.motor ? arredondar(x.motor.valor) : 0)),
  };
}
// a meta de quem ainda não pôs a sua: a carteira toda no motor, no milhar de cima
export const metaDoMotor = cen => (cen && cen.motor && cen.motor.soma > 0 ? Math.ceil(cen.motor.soma / 1000) * 1000 : 0);
// as linhas com o valor que está na régua no lugar da sugestão (rascunhos: Map id → valor): o placar acompanha o arrasto
export const comRascunhos = (linhas, rascunhos) => (linhas || []).map(x => (x.estado === 'aberto' && rascunhos && rascunhos.has(x.id) ? { ...x, sugerida: rascunhos.get(x.id) > x.valor ? rascunhos.get(x.id) : null } : x));
// o placar em palavras: quanto falta pra meta com tudo o que está na tela
export function fraseDoPlacar(p) {
  if (!p.meta) return '';
  if (p.aceito.soma >= p.meta) return 'Meta batida só com o que já foi aceito.';
  if (p.falta <= 0) return 'Com tudo aceito, a meta passa.';
  return 'Com tudo aceito, faltam ' + reais(p.falta) + ' pra meta.';
}
// a régua de uma linha: do honorário de hoje (no múltiplo de baixo) até o motor, o índice ou a metade a mais, no máximo o dobro
// — e nunca menos que o valor que já está nela. As marcas em fração da régua; motorFora: o motor passa do fim dela
export function escalaDaLinha(x, valor = null) {
  if (!x || !(x.valor > 0)) return null;
  const min = Math.floor(x.valor / PASSO + 1e-9) * PASSO, motor = x.motor ? x.motor.valor : 0;
  const alvo = Math.max(x.valor * 1.5, x.indice || 0, Math.min(motor, x.valor * 2), valor || 0, x.para || 0);
  const max = Math.max(min + PASSO * 4, Math.ceil(alvo / PASSO) * PASSO);
  const em = v => (v > 0 ? Math.max(0, Math.min(1, (v - min) / (max - min))) : null);
  return { min, max, passo: PASSO, hoje: em(x.valor), indice: x.indice ? em(x.indice) : null, motor: motor > x.valor ? em(motor) : null, motorFora: motor > max };
}
// quantas de cada caminho, e quanto a sugestão delas dá
export function contarCaminhos(linhas) {
  const out = {};
  Object.keys(CAMINHOS).forEach(k => { out[k] = { n: 0, abertas: 0, soma: 0 }; });
  (linhas || []).forEach(x => {
    const c = out[x.caminho]; c.n++;
    if (x.estado === 'aberto') { c.abertas++; if (x.sugerida != null) c.soma += x.sugerida - x.valor; }
    else c.soma += ganho(x);
  });
  Object.values(out).forEach(v => { v.soma = r2(v.soma); });
  return out;
}
// a ordem: o maior ganho por mês primeiro (o da proposta, o aceito ou a sugestão); sem ganho, o maior honorário
export function ordenarReajuste(linhas) {
  const g = x => (x.para != null ? ganho(x) : x.sugerida != null ? x.sugerida - x.valor : null);
  return [...(linhas || [])].sort((a, b) => {
    const x = g(a), y = g(b);
    if ((x == null) !== (y == null)) return x == null ? 1 : -1;
    if (x != null && x !== y) return y - x;
    if ((b.valor || 0) !== (a.valor || 0)) return (b.valor || 0) - (a.valor || 0);
    return String(a.nome).localeCompare(String(b.nome), 'pt-BR', { sensitivity: 'base' });
  });
}

// ---------- o que grava ----------
// lerValor('1.250,50') → 1250.5 | null
export function lerValor(texto) {
  const s = String(texto == null ? '' : texto).replace(/[^\d.,]/g, '');
  if (!s) return null;
  const v = Number(s.includes(',') ? s.replace(/\./g, '').replace(',', '.') : /\.\d{3}(\D|$)/.test(s) ? s.replace(/\./g, '') : s);
  return Number.isFinite(v) && v > 0 && v < 100000 ? r2(v) : null;
}
// a revisão nova da proposta: as respostas do estudo da empresa, senão o que o sistema sabe (a foto do dia, sistema) — assim a
// aceita não esconde o estudo —, com a marca do reajuste
export function revisaoDaProposta(x, { valor, email = null, agora = new Date().toISOString(), indice = null, sistema = null, calcular = null }) {
  const r = x.l.revisao && !(x.l.revisao.respostas && x.l.revisao.respostas._tipo === 'mei') ? x.l.revisao : null;
  const respostas = JSON.parse(JSON.stringify(r && r.respostas ? r.respostas : { ...(x.l.pre ? x.l.pre.respostas : {}), ...(sistema || {}) }));
  respostas[MARCA] = { ano: Number(x.vigencia.slice(0, 4)), qual: indice ? indice.qual : null, indice: indice ? indice.pct : null, caminho: x.caminho, em: agora, por: email };
  const resultado = r && r.resultado ? r.resultado : calcular ? calcular(respostas) : null;
  return {
    cliente_id: x.id, respostas, resultado, honorario_sugerido: r && Number(r.honorario_sugerido) > 0 ? Number(r.honorario_sugerido) : x.l.piso != null ? x.l.piso : null,
    honorario_atual: x.valor, fonte_atual: x.l.hoje ? x.l.hoje.fonte : null, honorario_novo: valor, vigencia: x.vigencia, status: 'proposto', criado_por: email, atualizado_em: agora,
  };
}
// a lista pra trocar no contrato do Conta Azul: os aceitos que o espelho ainda mostra com o valor de antes
export const praTrocarNoContaAzul = linhas => (linhas || []).filter(x => x.estado === 'aceito' && !x.noContaAzul);

// ---------- o texto pro cliente ----------
const dinheiro = v => 'R$ ' + Number(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const por = p => Number(p).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + '%';
// comunicadoDoReajuste(x, { valor, selic, ipca, ate }) → o comunicado do índice, formal. O reajuste abaixo do índice diz que é
// menor que o previsto; acima dele, não é comunicado: é conversa (null)
export function comunicadoDoReajuste(x, { valor = null, selic, ipca, ate }) {
  const novo = valor || x.para || x.sugerida, ind = indiceDoContrato({ selic, ipca });
  if (!novo || !x.valor || !ind || novo > x.valor * (1 + ind.pct / 100) + 0.005 || novo <= x.valor) return null;
  const cheio = comIndice(x.valor, ind.pct), venc = mesMais(x.vigencia, 1);
  return 'Prezado cliente,\n\n'
    + 'Conforme a cláusula 11.1 do contrato de prestação de serviços contábeis, os honorários são reajustados todos os anos, em janeiro, pela variação da taxa Selic ou do IPCA no período, a que for maior.\n\n'
    + 'Nos 12 meses até ' + mesPorExtenso(ate) + ', a Selic acumulou ' + por(selic) + ' e o IPCA, ' + por(ipca) + '. '
    + (novo < cheio ? 'O reajuste aplicado é menor que o previsto: a' : 'A') + ' partir da competência de ' + mesPorExtenso(x.vigencia) + ', com vencimento em ' + mesPorExtenso(venc)
    + ', os honorários mensais da empresa passam de ' + dinheiro(x.valor) + ' para ' + dinheiro(novo) + '.\n\n'
    + 'Agradecemos a confiança e permanecemos à disposição.\n\nMacedo & Reis Contabilidade';
}
// conviteDaConversa(x) → o convite da reunião, sem falar do valor
export function conviteDaConversa(x) {
  const ano = Number(x.vigencia.slice(0, 4));
  return 'Prezado cliente,\n\n'
    + 'Gostaríamos de reservar um horário em janeiro para apresentar o panorama de ' + (ano - 1) + ' da sua empresa (as vendas, os impostos, a equipe e a situação fiscal) e combinar os próximos passos de ' + ano + '.\n\n'
    + 'A conversa leva cerca de 40 minutos, no escritório ou por vídeo. Qual o melhor dia e horário?\n\nMacedo & Reis Contabilidade';
}
