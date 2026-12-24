// ============================================================================
// MACEDO & REIS — Panorama da empresa · as contas e os textos das imagens da reunião com o cliente (22/12/2026).
// Os planos de contabilidade de 2027 prometem a reunião com cada cliente (uma por ano, a cada quadrimestre ou todo mês) e
// os relatórios dela, e o sistema já tem os números: as vendas, as compras, a folha e a apuração do Simples (a ponte do
// Domínio), as guias pagas, as declarações e a situação fiscal (a ponte da Receita), os certificados e os alvarás.
// O panorama junta tudo em até sete imagens: as vendas, de cada R$ 100 vendidos, os impostos pagos, a equipe, o trabalho
// do escritório (o que o honorário paga, em números), a situação com os próximos passos e, desde 24/12/2026, o caminho do ano
// (o que o escritório vai fazer pela empresa, mês a mês: panorama-ano.js). O tom das imagens é o dos outros materiais: formal, ilustrado e sem termo de sistema
// (o teste confere). O que não dá pra dizer com certeza não entra na imagem: vira aviso pra quem vai mandar (avisos).
// O desenho é do panorama-imagem.js e a janela, do panorama-janela.js. Puro: sem DOM e sem banco.
// Teste: tests/panorama.test.mjs.
// ============================================================================
import { juntarMeses, folhaDoMes, encargosDoMes } from './dominio-ficha.js';
import { ultimoMesFechado, somaMes, ehDasDoMes, mesDaApuracao, prazoPgdas } from './integracoes.js';
import { mesesAbertos } from './das-aberto.js';
import { fmtData, isoValida, somaDias, diasEntre } from './rescisao-datas.js';
import { resumoDaEmpresa } from './contabil-controle.js';
import { diaEmBrasilia } from './receita-ficha.js';
import { situacao as situacaoDoCertificado } from './certificados.js';
import { vencido as alvaraVencido, emRenovacao, encaminhado, aConfirmar, ehDosBombeiros } from './alvaras-abas.js';
import { nomeDoAlvara, DIAS_DO_RELATORIO } from './ficha-relance.js';
import { primeiroNome, artigo } from './mei-planos.js';
import { emitidasNoPeriodo } from './notas-emitidas.js';
import { caminhoDoAno, anoDoCaminho } from './panorama-ano.js';

export const TITULO = 'Panorama da empresa';
export const LIMITE_SIMPLES = 4800000;      // LC 123/2006, art. 3º, II: a receita bruta do ano-calendário
export const PERTO_DO_LIMITE = 0.8;
const VARIACAO_GRANDE = 0.5;               // metade a mais ou a menos que no ano anterior: confira antes de mostrar
export const DIAS_PERTO = 60;               // o certificado ou o alvará que vence até aqui é assunto da reunião
const QUASE_IGUAL = 0.01;                   // até 1% de diferença, "praticamente igual"
const IGUAL_NA_CONTA = 1;                   // R$ 1,00: a apuração e a declaração batem

const RE_MES = /^\d{4}-\d{2}$/;
const num = v => (v == null || v === '' || Number.isNaN(+v) ? null : +v);
const cent = v => Math.round((+v || 0) * 100);
const texto = v => String(v == null ? '' : v).replace(/\s+/g, ' ').trim();
const juntar = l => (l.length <= 1 ? l.join('') : l.slice(0, -1).join(', ') + ' e ' + l[l.length - 1]);
const comMaiuscula = s => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);
const dia10 = v => { const s = String(v || '').slice(0, 10); return isoValida(s) ? s : null; };

// ---------- os números e as datas, como o cliente lê ----------
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const nomeDoMes = c => MESES[+c.slice(5, 7) - 1] || '';
export const mesExtenso = c => (RE_MES.test(String(c || '')) ? `${nomeDoMes(c)} de ${c.slice(0, 4)}` : '');
export const mesCurto = c => nomeDoMes(c).slice(0, 3);
/** "janeiro a novembro de 2026", "dezembro de 2025 a novembro de 2026" ou "novembro de 2026". */
export function faixaExtensa(de, ate) {
  if (de === ate) return mesExtenso(de);
  return de.slice(0, 4) === ate.slice(0, 4) ? `${nomeDoMes(de)} a ${mesExtenso(ate)}` : `${mesExtenso(de)} a ${mesExtenso(ate)}`;
}
/** "de janeiro a novembro de 2026" ou, num mês só, "em novembro de 2026". */
export const noPeriodo = (de, ate) => (de === ate ? 'em ' : 'de ') + faixaExtensa(de, ate);
/** "março e abril de 2026", "março a junho de 2026", "novembro de 2025 e janeiro de 2026". */
export function listaDeMeses(cs) {
  const grupos = [];
  for (const c of [...new Set((cs || []).filter(c => RE_MES.test(String(c || ''))))].sort()) {
    const g = grupos[grupos.length - 1];
    if (g && somaMes(g[1], 1) === c) g[1] = c; else grupos.push([c, c]);
  }
  // dois meses seguidos são "março e abril", não "março a abril"
  const soltos = grupos.flatMap(([a, b]) => (somaMes(a, 1) === b ? [[a, a], [b, b]] : [[a, b]]));
  const umAno = new Set(soltos.flatMap(([a, b]) => [a.slice(0, 4), b.slice(0, 4)])).size === 1;
  if (!umAno) return juntar(soltos.map(([a, b]) => faixaExtensa(a, b)));
  const txt = soltos.map(([a, b]) => (a === b ? nomeDoMes(a) : `${nomeDoMes(a)} a ${nomeDoMes(b)}`));
  return soltos.length ? `${juntar(txt)} de ${soltos[0][0].slice(0, 4)}` : '';
}
export const reais = v => { const n = Math.round(+v || 0); return (n < 0 ? '−R$ ' : 'R$ ') + Math.abs(n).toLocaleString('pt-BR'); };
/** "R$ 1,23 milhão", "R$ 950 mil", "R$ 9.340": o valor num eixo ou numa mensagem. */
export function valorCurto(v) {
  const n = +v || 0;
  if (n >= 999500) {
    const m = Math.round(n / 1e4) / 100;
    return 'R$ ' + m.toLocaleString('pt-BR', { maximumFractionDigits: 2 }) + (m < 2 ? ' milhão' : ' milhões');
  }
  return n >= 10000 ? 'R$ ' + Math.round(n / 1000).toLocaleString('pt-BR') + ' mil' : reais(n);
}
export const porcento = (f, casas = 1) => ((+f || 0) * 100).toLocaleString('pt-BR', { maximumFractionDigits: casas }) + '%';
const vezes = x => x.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' vezes';
const plural = (n, um, varios) => `${n.toLocaleString('pt-BR')} ${n === 1 ? um : varios}`;

// ---------- o regime ----------
export function regimeDe(v) {
  const s = texto(v).toLowerCase();
  if (/(^|[^a-z])mei([^a-z]|$)/.test(s)) return 'mei';
  if (s.includes('simples')) return 'simples';
  if (s.includes('presumido')) return 'presumido';
  return s.includes('real') ? 'real' : null;
}

// ---------- os períodos da reunião ----------
export function mesesEntre(de, ate) {
  const out = [];
  if (!RE_MES.test(String(de || '')) || !RE_MES.test(String(ate || ''))) return out;
  for (let c = de; c <= ate && out.length < 60; c = somaMes(c, 1)) out.push(c);
  return out;
}
/** Os períodos que a janela oferece, até o último mês fechado (depois do dia 20, o mês passado). `tem(c)`: há venda no mês? */
export function periodosDe(hoje, tem = () => true) {
  const uf = ultimoMesFechado(hoje);
  if (!uf) return [];
  const ano = uf.slice(0, 4), mes = +uf.slice(5, 7), antes = String(+ano - 1), lista = [];
  if (mes === 12) lista.push({ id: 'ano', de: ano + '-01', ate: uf, rotulo: `${ano}, o ano inteiro` });
  else if (mes >= 3) lista.push({ id: 'ano', de: ano + '-01', ate: uf, rotulo: `${ano}, ${nomeDoMes(ano + '-01')} a ${nomeDoMes(uf)}` });
  if (mesesEntre(antes + '-01', antes + '-12').filter(tem).length >= 6) lista.push({ id: 'ano_passado', de: antes + '-01', ate: antes + '-12', rotulo: `${antes}, o ano inteiro` });
  for (const n of [12, 6, 4, 3]) {
    if (n === 12 && mes === 12) continue;        // é o ano inteiro, que já está na lista
    lista.push({ id: 'm' + n, de: somaMes(uf, 1 - n), ate: uf, rotulo: `Últimos ${n} meses (${faixaExtensa(somaMes(uf, 1 - n), uf)})` });
  }
  return lista;
}
/** O período em que a janela abre: o ano, a partir de junho; no começo do ano, o ano que passou; no meio, os 12 meses. */
export function periodoPadrao(hoje, tem = () => true) {
  const l = periodosDe(hoje, tem), uf = ultimoMesFechado(hoje);
  if (!l.length) return null;
  const mes = +uf.slice(5, 7), acha = id => l.find(p => p.id === id);
  return (mes >= 6 && acha('ano')) || (mes <= 3 && acha('ano_passado')) || acha('m12') || acha('ano') || l[0];
}

// ---------- as vendas de cada mês ----------
// A apuração do Simples (com as filiais, como na declaração), senão o faturamento pelas notas; sem as duas (ou com o zero
// de antes de a empresa vir pro escritório), a declaração mensal. O que ninguém diz é null, nunca zero.
function vendasDe(porMes, pgdas) {
  const decl = new Map((pgdas || []).filter(p => p && RE_MES.test(String(p.competencia || '')) && num(p.receita_mes) != null).map(p => [p.competencia, num(p.receita_mes)]));
  const escrita = c => {
    const m = porMes.get(c);
    if (!m) return null;
    const s = num(m.receita_simples), b = num(m.receita_bruta);
    return s || (b != null ? b : s);
  };
  const de = c => { const e = escrita(c), d = decl.get(c); return e || (d != null ? d : e); };
  return { de, escrita, declarada: c => (decl.has(c) ? decl.get(c) : null) };
}
/** As vendas dos mesmos meses do ano anterior: as que o sistema tem e, sem elas, as tiradas da receita de 12 meses da
 *  apuração (o RBT12 do mês seguinte menos o deste é a venda deste menos a de um ano antes). A conta tirada só vale se
 *  bater nos meses em que há as duas. Devolve Map(mês do período → venda de um ano antes) com o que se sabe. */
export function vendasDoAnoAnterior(meses, vendas, porMes, comeco) {
  const rbt = c => { const m = porMes.get(c); return m && num(m.meses_rbt12) === 12 ? num(m.rbt12) : null; };
  const direta = c => { const a = somaMes(c, -12); return comeco && a >= comeco ? vendas.escrita(a) : vendas.declarada(a); };
  const tirada = c => {
    const v = vendas.de(c), r0 = rbt(c), r1 = rbt(somaMes(c, 1));
    return v == null || r0 == null || r1 == null ? null : v - (r1 - r0);
  };
  let pares = 0, batem = true;
  const uf = [...porMes.keys()].sort().pop();
  for (const c of comeco && uf ? mesesEntre(comeco, uf) : []) {
    const d = direta(c), t = tirada(c);
    if (d == null || t == null) continue;
    pares++;
    if (Math.abs(d - t) > Math.max(IGUAL_NA_CONTA, Math.abs(d) * 0.005)) batem = false;
  }
  const vale = pares > 0 && batem, out = new Map();
  for (const c of meses) {
    const d = direta(c), t = vale ? tirada(c) : null;
    const v = d != null ? d : t != null && t > -IGUAL_NA_CONTA ? Math.max(0, t) : null;
    if (v != null) out.set(c, v);
  }
  return out;
}
// com o que se compara: o ano inteiro, o mesmo período do ano anterior ou, no período que pega dois anos, os mesmos meses
function referencia(de, ate) {
  const antes = String(+ate.slice(0, 4) - 1);
  if (de.slice(0, 4) !== ate.slice(0, 4)) return { curta: 'ano anterior', o: 'os mesmos meses do ano anterior', d: 'dos mesmos meses do ano anterior', a: 'aos mesmos meses do ano anterior' };
  if (de.slice(5) === '01' && ate.slice(5) === '12') return { curta: antes, o: `o total de ${antes}`, d: `do total de ${antes}`, a: `ao total de ${antes}` };
  return { curta: antes, o: `o mesmo período de ${antes}`, d: `do mesmo período de ${antes}`, a: `ao mesmo período de ${antes}` };
}
export function textoDaVariacao(f, ref) {
  if (Math.abs(f) < QUASE_IGUAL) return `praticamente igual ${ref.a}`;
  if (f >= 1) return `${vezes(1 + f)} ${ref.o}`;
  return `${porcento(Math.abs(f))} ${f > 0 ? 'acima' : 'abaixo'} ${ref.d}`;
}

// ---------- as guias pagas ----------
// O que cada código da Receita é, nas palavras do cliente. O código que não está aqui fica em "Outros tributos federais".
const CODIGOS = {
  folha: [1099, 1082, 1138, 1646, 1170, 1176, 1191, 1196, 1200, 1213, 561, 1718],
  pis: [8109, 6912, 2172, 5856],
  irpj: [2089, 2372, 2362, 2484, 220, 6012],
  retidos: [1162, 1708, 3208],
  multas: [1345, 4406, 2203, 1506, 5440]
};
const NOMES = {
  simples: 'Simples Nacional', mei: 'Guia mensal do MEI', folha: 'INSS e tributos da folha', pis: 'PIS e Cofins', irpj: 'IRPJ e CSLL',
  retidos: 'Retenções sobre serviços', parcelamentos: 'Parcelamentos e dívida ativa', multas: 'Multas de declarações', outros: 'Outros tributos federais'
};
const GRUPO_DO_CODIGO = new Map(Object.entries(CODIGOS).flatMap(([g, l]) => l.map(c => [c, g])));
const RE_PARCELADO = /TJLP|Parcelamento|R D Ativa|D[ií]vida Ativa/i;
const partesDe = g => (Array.isArray(g.partes) ? g.partes : []).filter(Boolean);
const totalDaParte = p => (num(p.valor_total) != null ? cent(p.valor_total) : cent(p.principal) + cent(p.multa) + cent(p.juros));
function grupoDaParte(p, g) {
  const nome = texto(p.receita || g.receita);
  if (RE_PARCELADO.test(nome)) return 'parcelamentos';
  const c = parseInt(String(p.receita_codigo || g.receita_codigo || ''), 10);
  if (GRUPO_DO_CODIGO.has(c)) return GRUPO_DO_CODIGO.get(c);
  return /^multa/i.test(nome) ? 'multas' : 'outros';
}
/** O que foi pago à Receita de um dia ao outro, por grupo, em reais: { total, grupos, atraso: { guias, valor } }. */
export function impostosPagos(guias, de, ate, regime) {
  const soma = new Map(), por = (g, c) => soma.set(g, (soma.get(g) || 0) + c);
  let total = 0, atrasadas = 0, acrescimo = 0;
  for (const g of guias || []) {
    const d = dia10(g && g.arrecadado_em);
    if (!d || d < de || d > ate) continue;
    const partes = partesDe(g), soPartes = partes.reduce((s, p) => s + totalDaParte(p), 0);
    const valor = num(g.valor_total) != null ? cent(g.valor_total) : soPartes;
    const doMes = ehDasDoMes(g), doSimples = String(g.tipo_codigo) === '9';
    total += valor;
    let parcelado = false;
    if (doMes) por(regime === 'mei' ? 'mei' : 'simples', valor);
    else if (doSimples) { por('parcelamentos', valor); parcelado = true; }
    else {
      const cada = (partes.length ? partes : [g]).map(p => ({ g: grupoDaParte(p, g), c: partes.length ? totalDaParte(p) : valor }));
      parcelado = cada.every(x => x.g === 'parcelamentos');
      if (partes.length && valor !== soPartes) cada[0].c += valor - soPartes;     // o total da guia manda
      for (const x of cada) por(x.g, x.c);
    }
    // em atraso é a guia com multa (a quota do IRPJ tem juros sem estar atrasada, e a parcela de um parcelamento, também)
    const multa = num(g.valor_multa) != null ? cent(g.valor_multa) : partes.reduce((s, p) => s + cent(p.multa), 0);
    const juros = num(g.valor_juros) != null ? cent(g.valor_juros) : partes.reduce((s, p) => s + cent(p.juros), 0);
    if (!parcelado && multa > 0) { atrasadas++; acrescimo += multa + juros; }
  }
  const grupos = [...soma].filter(([, c]) => c > 0).map(([id, c]) => ({ id, nome: NOMES[id], valor: c / 100 }))
    .sort((a, b) => (a.id === 'outros') - (b.id === 'outros') || b.valor - a.valor);
  return { total: total / 100, grupos, atraso: { guias: atrasadas, valor: acrescimo / 100 } };
}
/** O principal do DAS de cada mês de apuração (sem a multa e os juros do atraso): Map('AAAA-MM' → reais). */
export function dasPorCompetencia(guias) {
  const m = new Map(), por = (c, v) => { if (c && v != null) m.set(c, (m.get(c) || 0) + cent(v)); };
  for (const g of guias || []) {
    if (!ehDasDoMes(g)) continue;
    const topo = mesDaApuracao(g.periodo_apuracao), partes = partesDe(g);
    const principal = x => (num(x.principal) != null ? num(x.principal) : num(x.valor_principal) != null ? num(x.valor_principal)
      : num(x.valor_total) != null ? num(x.valor_total) - (num(x.multa) || num(x.valor_multa) || 0) - (num(x.juros) || num(x.valor_juros) || 0) : null);
    if (!partes.length) por(topo, principal(g));
    else for (const p of partes) por(mesDaApuracao(p.periodo_apuracao) || topo, principal(p));
  }
  return new Map([...m].map(([c, v]) => [c, v / 100]));
}

// ---------- de cada R$ 100 ----------
/** Reparte 100 em reais inteiros que somam 100 (o maior resto primeiro). */
export function emCem(valores) {
  const total = valores.reduce((s, v) => s + v, 0);
  if (!(total > 0)) return valores.map(() => 0);
  const cada = valores.map((v, i) => { const x = v / total * 100; return { i, base: Math.floor(x), sobra: x - Math.floor(x) }; });
  let falta = 100 - cada.reduce((s, x) => s + x.base, 0);
  for (const x of [...cada].sort((a, b) => b.sobra - a.sobra || a.i - b.i)) { if (falta <= 0) break; x.base++; falta--; }
  return cada.map(x => x.base);
}
function montarCem({ meses, porMes, vendas, das, regime, avisos }) {
  if (meses.length < 2) return null;
  const de = c => porMes.get(c) || {}, somar = f => meses.reduce((s, c) => s + (f(de(c)) || 0), 0);
  const total = meses.reduce((s, c) => s + (vendas.escrita(c) || 0), 0);
  if (!(total > 0)) return null;
  const semCompras = meses.filter(c => num(de(c).compras) == null);
  if (semCompras.length) {
    avisos.push(`As compras de ${listaDeMeses(semCompras)} não estão no sistema: a imagem “De cada R$ 100 vendidos” ficou de fora.`);
    return null;
  }
  const partes = [
    { id: 'compras', nome: 'Compras', detalhe: 'Mercadorias, insumos e materiais', valor: somar(m => num(m.compras)) },
    { id: 'servicos', nome: 'Serviços de terceiros', detalhe: 'Serviços contratados com nota fiscal', valor: somar(m => num(m.servicos_tomados)) },
    { id: 'equipe', nome: 'Equipe', detalhe: 'Salários, 13º, encargos e pró-labore', valor: somar(m => (folhaDoMes(m) || 0) + (encargosDoMes(m) || 0) + (num(m.pro_labore_valor) || 0)) }
  ];
  if (partes[1].valor < total * 0.02) partes.splice(1, 1);          // pequeno demais pra uma fatia: fica nas demais despesas
  if (partes.every(p => p.valor < total * 0.005)) return null;      // sem compra nem equipe no sistema, não há o que mostrar
  let comImposto = false;
  if (regime === 'simples') {
    const pagos = meses.filter(c => (das.get(c) || 0) > 0 && (vendas.escrita(c) || 0) > 0);
    if (pagos.length * 2 >= meses.length) {
      const taxa = pagos.reduce((s, c) => s + das.get(c), 0) / pagos.reduce((s, c) => s + vendas.escrita(c), 0);
      partes.push({ id: 'impostos', nome: 'Impostos', detalhe: 'A guia mensal do Simples Nacional', valor: taxa * total });
      comImposto = true;
    }
  }
  const resto = total - partes.reduce((s, p) => s + p.valor, 0);
  if (resto < 0) {
    avisos.push('As compras, a equipe e os impostos passam das vendas do período (a empresa formou estoque, investiu ou falta venda no sistema): a imagem “De cada R$ 100 vendidos” ficou de fora.');
    return null;
  }
  if (resto < total * 0.1) avisos.push(`De cada R$ 100 vendidos, sobram só ${reais(resto / total * 100)} para as demais despesas e o resultado: confira as compras antes de mostrar.`);
  const linhas = [...partes, { id: 'resto', nome: comImposto ? 'Demais despesas e resultado' : 'Impostos, demais despesas e resultado',
    detalhe: 'Aluguel, energia, juros e o que fica na empresa', valor: resto }];
  const cem = emCem(linhas.map(l => l.valor));
  return { total, de: meses[0], ate: meses[meses.length - 1], partes: linhas.map((l, i) => ({ ...l, reais: cem[i] })).filter(l => l.reais > 0 || l.id === 'resto'),
    nota: 'As compras são as do período, pelas notas fiscais: parte delas pode seguir em estoque.' };
}

// ---------- a equipe ----------
function montarEquipe({ meses, porMes, vendas, comFilial, comeco }) {
  const de = c => porMes.get(c) || {}, ativos = c => num(de(c).funcionarios_ativos);
  if (!meses.some(c => (ativos(c) || 0) > 0 || (folhaDoMes(de(c)) || 0) > 0)) return null;
  const comNumero = meses.filter(c => ativos(c) != null);
  if (!comNumero.length) return null;
  const fim = comNumero[comNumero.length - 1], antes = somaMes(meses[0], -1);
  const inicio = comeco && antes >= comeco && ativos(antes) != null ? antes : comNumero[0];
  const comFolha = meses.filter(c => (folhaDoMes(de(c)) || 0) > 0);
  const custo = comFolha.reduce((s, c) => s + folhaDoMes(de(c)) + (encargosDoMes(de(c)) || 0), 0);
  const comPro = meses.filter(c => (num(de(c).pro_labore_valor) || 0) > 0), pro = comPro.reduce((s, c) => s + num(de(c).pro_labore_valor), 0);
  const total = meses.reduce((s, c) => s + (vendas.escrita(c) || 0), 0);
  return {
    de: meses[0], ate: meses[meses.length - 1],
    inicio: { c: inicio, n: ativos(inicio) }, fim: { c: fim, n: ativos(fim) },
    admissoes: meses.reduce((s, c) => s + (num(de(c).admissoes) || 0), 0), desligamentos: meses.reduce((s, c) => s + (num(de(c).desligamentos) || 0), 0),
    media: comFolha.length ? custo / comFolha.length : null, com13: comFolha.some(c => (num(de(c).decimo_terceiro) || 0) > 0),
    proLabore: comPro.length ? pro / comPro.length : null, socios: Math.max(0, ...meses.map(c => num(de(c).pro_labore) || 0)),
    fracao: !comFilial && total > 0 ? (custo + pro) / total : null
  };
}

// o nome do documento no meio da frase: "Alvará de Localização" vira "Alvará de localização" (a sigla e os Bombeiros ficam); o
// digitado todo em maiúsculas, também ("LICENÇA SANITÁRIA")
const semGritar = nome => (/ /.test(nome) && nome === nome.toUpperCase() ? nome.charAt(0) + nome.slice(1).toLowerCase() : nome);
export const nomeCorrido = nome => semGritar(String(nome || '').trim()).split(' ')
  .map((w, i) => (i && /^\p{Lu}\p{Ll}{2,}$/u.test(w) && !/^(Corpo|Bombeiros)$/.test(w) ? w.toLowerCase() : w)).join(' ');
// "o alvará sanitário", "a licença ambiental", "o AVCB"
export const comArtigo = nome => {
  const [p, ...resto] = String(nome || '').split(' ');
  return (/(a|ão)$/.test(p) ? 'a ' : 'o ') + [/^\p{Lu}\p{Ll}/u.test(p) ? p.toLowerCase() : p, ...resto].join(' ');
};

// ---------- a situação ----------
// Cada linha tem o id (a caixa dela na janela), o texto do cliente e o estado: ok, andamento ou atencao. O que é falha de
// quem declara (um mês sem a declaração no meio) não vai na imagem: vira aviso.
function situacaoDe({ dados, hoje, regime, uf, de, avisos }) {
  const linhas = [], por = (id, estado, t, passo) => linhas.push({ id, estado, texto: t, passo: passo || null });
  const r = dados.receita || null, pg = (dados.pgdas || []).filter(p => p && RE_MES.test(String(p.competencia || '')));
  const lidas = r ? dia10(r.pagamentos_ate) : null, perto = somaDias(hoje, DIAS_PERTO);
  if (regime === 'simples' && pg.length) {
    const entregues = pg.filter(p => p.transmitida_em && p.competencia <= uf).map(p => p.competencia).sort(), ultima = entregues[entregues.length - 1];
    if (ultima) {
      const primeira = entregues.find(c => c >= de) || ultima;
      const buracos = mesesEntre(primeira, ultima).filter(c => !entregues.includes(c));
      if (buracos.length) avisos.push(`Na consulta da Receita, falta a declaração do Simples de ${listaDeMeses(buracos)}: confira antes da reunião (não vai nas imagens).`);
      else por('pgdas', 'ok', `Declarações mensais do Simples entregues até ${mesExtenso(ultima)}`);
    }
  }
  // o DAS em aberto (22/12/2026): a regra do banco, a mesma do vigia (das-aberto.js). O mês que está num parcelamento ou na
  // PGFN não entra, e o pago só em parte é dito como é. Sem a leitura, nada sobre as guias
  const das = dados.das || null, doRegime = regime === 'mei' ? 'do MEI' : 'do Simples';
  if (das && ['simples', 'mei'].includes(regime)) {
    const abertos = mesesAbertos(das), partes = das.abertos.filter(a => a.parte).map(a => a.c), depois = das.abertos.filter(a => a.v == null).map(a => a.c);
    if (das.fora.length) avisos.push(`O DAS de ${listaDeMeses(das.fora)} aparece sem pagar na consulta, mas o relatório de situação fiscal não traz ${das.fora.length === 1 ? 'esse mês' : 'esses meses'} em aberto: está num parcelamento, na PGFN ou foi pago depois. Não vai nas imagens.`);
    if (abertos.length) {
      por('das', 'atencao', partes.length === abertos.length ? `Guias ${doRegime} pagas em parte, com diferença em aberto: ${listaDeMeses(abertos)}` : `Guias ${doRegime} em aberto na consulta à Receita: ${listaDeMeses(abertos)}`,
        { quando: 'O quanto antes', texto: `Regularizar as guias ${doRegime} em aberto` });
      if (das.valor > 0) avisos.push(`O DAS em aberto é o do relatório de situação fiscal de ${fmtData(das.em)}, ${reais(das.valor)} com a multa e os juros até aquele dia: confira se o cliente não pagou depois.`);
      if (partes.length) avisos.push(`Uma parte do DAS de ${listaDeMeses(partes)} já foi paga, e o que está em aberto é a diferença: veja se a declaração foi retificada antes de levar ao cliente.`);
      if (depois.length) avisos.push(`O DAS de ${listaDeMeses(depois)} aparece sem pagar na consulta do PGDAS: confira se o cliente não pagou depois.`);
    } else if (regime === 'simples' && !das.fora.length) {
      // só o mês com o vencimento antes do último dia de guias lido: o DAS pago na véspera da consulta ainda aparece sem pagar
      const pagos = pg.filter(p => p.transmitida_em && p.competencia <= uf && !!lidas && prazoPgdas(p.competencia) < lidas).map(p => p.competencia).sort();
      if (pagos.length) por('das', 'ok', `Guias do Simples pagas até ${mesExtenso(pagos[pagos.length - 1])}`);
    }
  }
  if (r && Array.isArray(r.pendencias)) {
    const em = dia10(r.situacao_fiscal_em), pdf = dia10(r.situacao_fiscal_pdf_em), n = r.pendencias.length;
    if (!em || diasEntre(em, hoje) > DIAS_DO_RELATORIO) avisos.push('O relatório de situação fiscal lido tem mais de 45 dias: a linha da Receita Federal ficou de fora.');
    else if (pdf && pdf > em) avisos.push(`O relatório de situação fiscal de ${fmtData(pdf)} não pôde ser lido pelo sistema: abra o PDF na ficha da empresa. A linha da Receita Federal ficou de fora.`);
    else if (!n) por('receita', 'ok', `Nenhuma pendência na Receita Federal nem na Procuradoria (PGFN), pelo relatório de ${fmtData(em)}`);
    else {
      // quanto está em aberto, quando a leitura é a do mesmo relatório (receita_debitos, 22/12/2026)
      const d = dados.debitos || null, aberto = d && dia10(d.relatorio_em) === em ? num(d.em_aberto) || 0 : 0;
      if (aberto > 0) avisos.push(`O valor em aberto na Receita é o do relatório de ${fmtData(em)}, com a multa e os juros até aquele dia: confira se algo já foi pago ou parcelado antes de mandar.`);
      por('receita', 'atencao', `${plural(n, 'ponto', 'pontos')} a regularizar na Receita Federal ou na Procuradoria (PGFN)${aberto > 0 ? `, com ${reais(aberto)} em aberto${num(d.sem_valor) > 0 ? ', fora o que o relatório traz sem valor' : ''}` : ''}, pelo relatório de ${fmtData(em)}`, { quando: 'O quanto antes', texto: n === 1 ? 'Regularizar o ponto do relatório da Receita Federal' : 'Regularizar os pontos do relatório da Receita Federal' });
      avisos.push(`As pendências do relatório de ${fmtData(em)}: ${r.pendencias.map(p => texto(p && p.titulo)).filter(Boolean).slice(0, 4).join(' · ')}${n > 4 ? ` · e mais ${n - 4}` : ''}.`);
    }
  } else if (!(dados.falhas || []).includes('receita')) avisos.push('A situação fiscal da empresa na Receita Federal não foi lida pelo sistema: não há linha dela na imagem.');
  // os certificados que o escritório acompanha: os que pedem atenção, um a um; senão, o primeiro a vencer
  const certs = (dados.certificados || []).filter(c => c && c.acompanhar !== false && dia10(c.validade)).sort((a, b) => String(a.validade).localeCompare(String(b.validade)));
  const certPerto = certs.filter(c => dia10(c.validade) <= perto);
  for (const c of certPerto.slice(0, 2)) {
    const v = dia10(c.validade), foi = situacaoDoCertificado(c, hoje) === 'vencido';
    por('cert:' + c.id, 'atencao', foi ? `Certificado digital vencido em ${fmtData(v)}` : `Certificado digital com vencimento em ${fmtData(v)}`, { quando: foi ? 'O quanto antes' : 'Até ' + fmtData(v), texto: 'Renovar o certificado digital' });
  }
  if (certs.length && !certPerto.length) por('certificado', 'ok', certs.length === 1 ? `Certificado digital válido até ${fmtData(dia10(certs[0].validade))}` : `Certificados digitais em dia: o primeiro vence em ${fmtData(dia10(certs[0].validade))}`);
  if (!certs.length && !(dados.falhas || []).includes('certificados')) avisos.push('Não há certificado digital da empresa cadastrado no sistema: a linha dele ficou de fora.');
  // os alvarás: o vencido, o que vence logo e o que está andando, um a um; os outros, numa linha só
  const alvs = (dados.alvaras || []).filter(a => a && !aConfirmar(a)), emDia = [];
  for (const a of [...alvs].sort((x, y) => String(x.vencimento || '9').localeCompare(String(y.vencimento || '9')))) {
    const v = dia10(a.vencimento), nome = nomeCorrido(nomeDoAlvara(a)), renovar = 'Renovar ' + comArtigo(nome);
    if (encaminhado(a)) por('alv:' + a.id, 'andamento', `${nome}: encaminhado, aguardando a emissão`);
    else if (emRenovacao(a)) por('alv:' + a.id, 'andamento', `${nome}: em renovação`);
    else if (alvaraVencido(a, hoje)) por('alv:' + a.id, 'atencao', `${nome}: vencido em ${fmtData(v)}`, { quando: 'O quanto antes', texto: renovar });
    else if (v && v <= perto) por('alv:' + a.id, 'atencao', `${nome}: vence em ${fmtData(v)}`, { quando: 'Até ' + fmtData(v), texto: renovar });
    else emDia.push({ nome, v });
  }
  const comData = emDia.filter(a => a.v);
  if (emDia.length === 1) por('alvaras', 'ok', comData.length ? `${emDia[0].nome}: válido até ${fmtData(emDia[0].v)}` : `${emDia[0].nome}: em dia`);
  else if (emDia.length) por('alvaras', 'ok', comData.length ? `Alvarás em dia: o próximo vence em ${fmtData(comData[0].v)}` : 'Alvarás em dia');
  const ordem = { ok: 0, andamento: 1, atencao: 2 };
  return linhas.map((l, i) => ({ l, i })).sort((a, b) => ordem[a.l.estado] - ordem[b.l.estado] || a.i - b.i).map(x => x.l);
}

// ---------- o trabalho do escritório ----------
// O que o escritório fez pela empresa no período: é o que o honorário paga e o cliente quase nunca vê. Só o que o sistema
// prova (as notas escrituradas, os lançamentos, as folhas, as declarações, os documentos acompanhados) e só desde a entrada
// dela na carteira: o que veio antes foi de outro escritório. A contabilidade conta até o mês feito no Controle das
// contabilidades. As tarefas ficam de fora: o sistema só as tem desde agosto de 2026, e a conta do ano sairia pela metade.
function montarTrabalho({ per, hoje, porMes, dados, regime, avisos }) {
  const conferir = [], entrada = dados.carteira ? dia10(dados.carteira.entrada) : null;
  if (!entrada) return null;
  const mes = entrada.slice(0, 7), de = c => porMes.get(c) || {}, n = (c, k) => num(de(c)[k]) || 0;
  const pg = new Map((regime === 'simples' ? dados.pgdas || [] : []).filter(p => p && p.transmitida_em).map(p => [String(p.competencia), diaEmBrasilia(p.transmitida_em)]));
  const comFolha = c => n(c, 'salarios') > 0, comPro = c => n(c, 'pro_labore') > 0 || n(c, 'pro_labore_valor') > 0;
  const algo = c => n(c, 'notas_saida') + n(c, 'notas_entrada') > 0 || comFolha(c) || comPro(c) || pg.has(c);
  const meses = mesesEntre(per.de > mes ? per.de : mes, per.ate);
  while (meses.length && !algo(meses[0])) meses.shift();
  if (!meses.length) return null;
  const soma = k => meses.reduce((s, c) => s + n(c, k), 0), linhas = [];
  const por = (id, valor, um, varios, detalhe = '') => { if (valor > 0) linhas.push({ id, valor, nome: valor === 1 ? um : varios, detalhe }); };
  // as notas
  const saida = soma('notas_saida'), entradas = soma('notas_entrada'), milhar = v => v.toLocaleString('pt-BR');
  por('notas', saida + entradas, 'nota fiscal escriturada', 'notas fiscais escrituradas', saida && entradas ? `${milhar(saida)} de saída e ${milhar(entradas)} de entrada` : saida ? 'De saída' : 'De entrada');
  // as que o escritório emite pela empresa: a fila dos faturáveis, que existe desde outubro de 2026 (22/12/2026)
  const em = emitidasNoPeriodo(dados.emitidas, meses[0], meses[meses.length - 1]);
  if (em && em.n >= 2) {
    const daEmpresa = meses.filter(c => c >= em.de).reduce((s, c) => s + n(c, 'notas_saida'), 0), desde = em.de > meses[0] ? `desde ${mesExtenso(em.de)}` : '';
    por('emitidas', em.n, 'nota fiscal emitida pelo escritório', 'notas fiscais emitidas pelo escritório', comMaiuscula([daEmpresa && em.n >= daEmpresa ? 'todas as da empresa' : '', desde].filter(Boolean).join(', ')));
  }
  // os lançamentos, só dos meses que a contabilidade já fez
  const ctb = dados.contabil || null;
  if (ctb && ctb.faz !== false) {
    const feita = resumoDaEmpresa(ctb, ctb.meses || [], hoje).feitaAte;
    const feitos = feita ? meses.filter(c => c <= feita) : [], total = feitos.reduce((s, c) => s + n(c, 'lancamentos'), 0);
    if (total) por('lancamentos', total, 'lançamento contábil', 'lançamentos contábeis', `Na contabilidade feita até ${mesExtenso(feitos[feitos.length - 1])}`);
    else conferir.push('A contabilidade do período não está marcada como feita no Controle das contabilidades: os lançamentos ficaram fora da imagem do trabalho do escritório.');
  }
  // as folhas (ou, sem funcionário, os cálculos do pró-labore)
  const folhas = meses.filter(comFolha).length, pros = meses.filter(comPro).length, adm = soma('admissoes'), desl = soma('desligamentos');
  if (folhas) {
    const com = [adm ? plural(adm, 'admissão', 'admissões') : '', desl ? plural(desl, 'desligamento', 'desligamentos') : '', meses.some(c => n(c, 'decimo_terceiro') > 0) ? 'o 13º salário' : '', pros ? 'o pró-labore' : ''].filter(Boolean);
    por('folhas', folhas, 'folha de pagamento calculada', 'folhas de pagamento calculadas', com.length ? 'Com ' + juntar(com) : '');
  } else por('prolabore', pros, 'cálculo do pró-labore', 'cálculos do pró-labore', 'Dos sócios, mês a mês');
  // as declarações do Simples que a Receita mostra entregues
  const entregues = meses.filter(c => pg.has(c)), noPrazo = entregues.every(c => pg.get(c) && pg.get(c) <= prazoPgdas(c));
  por('declaracoes', entregues.length, 'declaração mensal do Simples entregue', 'declarações mensais do Simples entregues', !noPrazo ? '' : entregues.length === 1 ? 'Dentro do prazo' : 'Todas dentro do prazo');
  if (!linhas.length) return null;
  // os documentos que o escritório acompanha
  const certs = (dados.certificados || []).filter(c => c && c.acompanhar !== false && dia10(c.validade)).length, alvs = (dados.alvaras || []).filter(a => a && !aConfirmar(a));
  const nomes = alvs.map(a => nomeCorrido(nomeDoAlvara(a)));
  por('documentos', certs + alvs.length, 'vencimento acompanhado', 'vencimentos acompanhados', comMaiuscula(juntar([
    certs === 1 ? 'o certificado digital' : certs ? `${certs} certificados digitais` : '',
    alvs.length === 1 ? comArtigo(nomes[0]) : alvs.length ? `${alvs.length} alvarás${nomes.every(x => /^alvar/i.test(x)) ? '' : ' e licenças'}` : ''].filter(Boolean))));
  if (certs + alvs.length) Object.assign(linhas[linhas.length - 1], { certificados: certs, alvaras: alvs.length });
  if (linhas.length < 2) return null;
  if (mes > per.de) conferir.push(`A empresa entrou na carteira em ${mesExtenso(mes)}: a imagem do trabalho do escritório conta desde esse mês.`);
  avisos.push(...conferir);
  return { de: meses[0], ate: meses[meses.length - 1], quando: noPeriodo(meses[0], meses[meses.length - 1]), linhas };
}

// ---------- o caminho do ano ----------
// Os documentos que vencem no ano: os alvarás que o escritório renova, os dos Bombeiros e o certificado, que ele só avisa.
function vencimentosDe(dados) {
  const l = [];
  for (const c of dados.certificados || []) {
    const v = c && c.acompanhar !== false ? dia10(c.validade) : null;
    if (v) l.push({ data: v, como: 'em', texto: 'Aviso do vencimento do certificado digital' });
  }
  for (const a of dados.alvaras || []) {
    const v = a && !aConfirmar(a) && !encaminhado(a) && !emRenovacao(a) ? dia10(a.vencimento) : null, nome = v ? comArtigo(nomeCorrido(nomeDoAlvara(a))) : '';
    if (v) l.push(ehDosBombeiros(a) ? { data: v, como: 'em', texto: 'Aviso do vencimento d' + nome } : { data: v, texto: 'Renovação d' + nome });
  }
  return l;
}
function montarCaminho({ hoje, uf, regime, porMes, dados, falhas, avisos }) {
  if (falhas.includes('obrigacoes') || falhas.includes('carteira') || !Array.isArray(dados.obrigacoes)) return null;
  // a anual do regime que não está ligada na empresa: a imagem sairia sem ela (ou nem sai: a do MEI quase sempre depende dela)
  const nomes = dados.obrigacoes.map(o => texto(o && o.nome).toUpperCase()), falta = { simples: ['DEFIS', 'a DEFIS'], mei: ['DASN', 'a declaração anual do MEI (DASN)'] }[regime];
  const cart = dados.carteira;
  if (falta && cart && cart.entrada && !cart.saida && !nomes.some(n => n.startsWith(falta[0]))) avisos.push(`Falta ligar ${falta[1]} na empresa, em Obrigações fiscais: o caminho de ${anoDoCaminho(hoje)} conta com ela.`);
  return caminhoDoAno({ hoje, uf, regime, porMes, obrigacoes: dados.obrigacoes, carteira: cart, contabil: dados.contabil, vencimentos: vencimentosDe(dados) });
}

// ---------- os próximos passos ----------
/** "Até 12/01/2027: Renovar o certificado digital" → { quando, texto }; sem os dois-pontos perto do começo, só o texto. */
export function lerPassos(txt) {
  return String(txt == null ? '' : txt).split(/\r?\n/).map(texto).filter(Boolean).slice(0, 6).map(l => {
    const m = /^([^:]{2,24}):\s+(.+)$/.exec(l);
    return m ? { quando: comMaiuscula(m[1].trim()), texto: comMaiuscula(m[2].trim()) } : { quando: '', texto: comMaiuscula(l) };
  });
}
export const textoDosPassos = l => (l || []).map(p => (p.quando ? p.quando + ': ' : '') + p.texto).join('\n');

// ---------- o panorama ----------
/** As fontes que a janela lê: o nome delas no aviso da leitura que falhou. */
export const FONTES = { dominio: 'as vendas e a folha', pgdas: 'as declarações do Simples', guias: 'as guias pagas', das: 'o DAS em aberto', receita: 'a situação fiscal', certificados: 'os certificados', alvaras: 'os alvarás', carteira: 'a entrada na carteira', contabil: 'o controle da contabilidade', emitidas: 'as notas que o escritório emitiu', obrigacoes: 'as obrigações da empresa' };

/** Tudo o que as imagens dizem. `dados`: { mensal, pgdas, guias, das, receita, debitos, certificados, alvaras, carteira, contabil, emitidas, obrigacoes, falhas }; `periodo`: um de
 *  periodosDe; `incluir`: { <id da imagem>: false }; `linhas`: { <id da linha da situação>: false }; `passos`: o texto da
 *  caixa (null: os sugeridos). null quando não há nada pra mostrar no período. */
export function panorama({ empresa = '', regime = null, hoje, dados = {}, periodo = null, incluir = {}, linhas = {}, passos = null } = {}) {
  const uf = ultimoMesFechado(hoje);
  if (!uf) return null;
  const reg = regimeDe(regime), avisos = [];
  const porMes = new Map(juntarMeses(dados.mensal).map(m => [m.competencia, m]));
  const vendas = vendasDe(porMes, dados.pgdas);
  const falhas = (dados.falhas || []).filter(f => FONTES[f]);
  if (falhas.length) avisos.push(`Não consegui ler ${juntar(falhas.map(f => FONTES[f]))} agora: o que depende disso ficou de fora.`);
  // o primeiro mês com venda na escrita: antes dele a empresa não era do escritório (ou não existia), e o zero não é zero
  const comeco = [...porMes.keys()].sort().find(c => vendas.escrita(c) > 0) || null;
  const tem = c => (vendas.de(c) || 0) > 0;
  const per = periodo && RE_MES.test(String(periodo.de || '')) && periodo.de <= periodo.ate ? periodo : periodoPadrao(hoje, tem);

  // as vendas
  let meses = mesesEntre(per.de, per.ate).map(c => ({ c, v: vendas.de(c) }));
  while (meses.length && meses[meses.length - 1].v == null) meses.pop();
  const antesDoComeco = [];
  while (meses.length && !(meses[0].v > 0)) antesDoComeco.push(meses.shift().c);
  let blocoVendas = null;
  if (meses.length) {
    const de = meses[0].c, ate = meses[meses.length - 1].c, conhecidos = meses.filter(m => m.v != null);
    if (antesDoComeco.length) avisos.push(`Sem venda no sistema em ${listaDeMeses(antesDoComeco)}: o panorama começa em ${mesExtenso(de)}.`);
    const faltando = mesesEntre(somaMes(ate, 1), per.ate);
    if (faltando.length) avisos.push(`As vendas de ${listaDeMeses(faltando)} não estão no sistema: o panorama vai até ${mesExtenso(ate)}.`);
    const vazios = meses.filter(m => m.v == null).map(m => m.c), zerados = meses.filter(m => m.v === 0).map(m => m.c);
    if (vazios.length) avisos.push(`As vendas de ${listaDeMeses(vazios)} não estão no sistema: o total é o dos outros meses.`);
    if (zerados.length) avisos.push(`Nenhuma venda em ${listaDeMeses(zerados)}: confira se as notas do mês foram lançadas.`);
    const total = conhecidos.reduce((s, m) => s + m.v, 0), melhor = conhecidos.reduce((a, m) => (m.v > a.v ? m : a));
    const antes = vendasDoAnoAnterior(meses.map(m => m.c), vendas, porMes, comeco), ref = referencia(de, ate);
    const completo = !vazios.length && meses.every(m => antes.has(m.c)), somaAntes = completo ? [...antes.values()].reduce((s, v) => s + v, 0) : 0;
    let comparacao = null;
    if (completo && somaAntes > 0) {
      const f = total / somaAntes - 1;
      comparacao = { antes: somaAntes, variacao: f, texto: textoDaVariacao(f, ref), ref: ref.curta };
      if (Math.abs(f) >= VARIACAO_GRANDE) avisos.push(`As vendas ${f > 0 ? 'subiram' : 'caíram'} ${porcento(Math.abs(f), 0)} em relação ao ano anterior: confira se todas as notas dos dois anos estão no sistema antes de mostrar.`);
      meses = meses.map(m => ({ ...m, ant: antes.get(m.c) }));
    } else avisos.push('Sem as vendas dos mesmos meses do ano anterior no sistema: a comparação ficou de fora.');
    blocoVendas = { de, ate, total, media: total / conhecidos.length, melhor: { c: melhor.c, v: melhor.v }, meses, comparacao };
    const difere = meses.filter(m => { const d = vendas.declarada(m.c), e = vendas.escrita(m.c); return d != null && e != null && e > 0 && Math.abs(d - e) > IGUAL_NA_CONTA; }).map(m => m.c);
    if (difere.length) avisos.push(`As vendas do sistema e as da declaração do Simples são diferentes em ${listaDeMeses(difere)}: confira qual vale.`);
  }
  const cs = blocoVendas ? blocoVendas.meses.map(m => m.c) : [];
  const daEscrita = comeco ? cs.filter(c => c >= comeco) : [];
  if (daEscrita.length && daEscrita.length < cs.length) avisos.push(`As compras e a equipe estão no sistema desde ${mesExtenso(daEscrita[0])}: as imagens delas são desse mês em diante.`);
  // com filial, as vendas são as de todos os CNPJs e as compras e a folha, só as deste
  const doSimples = daEscrita.reduce((s, c) => s + (num((porMes.get(c) || {}).receita_simples) || 0), 0);
  const daqui = daEscrita.reduce((s, c) => { const m = porMes.get(c) || {}; return s + (num(m.receita_simples) ? num(m.receita_bruta) || 0 : 0); }, 0);
  const comFilial = doSimples > 0 && doSimples - daqui > doSimples * 0.01;
  if (comFilial) avisos.push('A empresa tem filial: as vendas são as de todos os CNPJs, e as compras e a equipe, só as deste. A imagem “De cada R$ 100 vendidos” ficou de fora.');

  const das = dasPorCompetencia(dados.guias);
  const cem = blocoVendas && !comFilial ? montarCem({ meses: daEscrita, porMes, vendas, das, regime: reg, avisos }) : null;
  const equipe = daEscrita.length ? montarEquipe({ meses: daEscrita, porMes, vendas, comFilial, comeco }) : null;
  if (equipe && equipe.fracao > 1) { equipe.fracao = null; avisos.push('A equipe custou mais que as vendas do período: a imagem dela não compara as duas. Confira se as vendas estão todas no sistema.'); }

  // os impostos pagos: o que a Receita registrou no período, até o último dia lido
  let impostos = null;
  const pDe = (blocoVendas ? blocoVendas.de : per.de) + '-01', fimDoPeriodo = somaDias(somaMes(per.ate, 1) + '-01', -1);
  const lidasDe = dados.receita ? dia10(dados.receita.pagamentos_desde) : null, lidasAte = dados.receita ? dia10(dados.receita.pagamentos_ate) : null;
  if (!falhas.includes('guias') && lidasDe && lidasAte && lidasAte >= pDe) {
    const de = lidasDe > pDe ? lidasDe : pDe, ate = lidasAte < fimDoPeriodo ? lidasAte : fimDoPeriodo;
    const x = impostosPagos(dados.guias, de, ate, reg);
    if (x.total > 0) {
      const pagos = cs.filter(c => (das.get(c) || 0) > 0 && (vendas.de(c) || 0) > 0);
      let aliquota = null;
      if (reg === 'simples' && pagos.length && pagos.length * 2 >= cs.length) {
        const f = pagos.reduce((s, c) => s + das.get(c), 0) / pagos.reduce((s, c) => s + vendas.de(c), 0);
        if (f > 0.005 && f < 0.34) aliquota = f;
        else avisos.push(`A guia do Simples dá ${porcento(f)} das vendas, fora do que o Simples cobra: a alíquota média ficou de fora.`);
      }
      const inteiro = de === pDe && ate === fimDoPeriodo;
      impostos = { ...x, de, ate, inteiro, quando: inteiro ? noPeriodo(de.slice(0, 7), ate.slice(0, 7)) : `de ${fmtData(de)} a ${fmtData(ate)}`, aliquota,
        nota: 'O que foi pago à Receita Federal. O FGTS e os tributos do Estado e do Município não fazem parte desta lista.' };
      // no fim do período, depois do dia 20 não vence mais nada do mês: a imagem já diz até que dia vai
      if (de !== pDe || ate < per.ate + '-21') avisos.push(`As guias pagas estão no sistema de ${fmtData(lidasDe)} a ${fmtData(lidasAte)}: a imagem dos impostos vai até onde foi lido.`);
    }
  } else if (!falhas.includes('guias') && !falhas.includes('receita')) avisos.push('As guias pagas da empresa não foram lidas pelo sistema: a imagem dos impostos ficou de fora.');

  // o limite do Simples: as vendas dos 12 meses até o último fechado, contra o limite do ano
  let limite = null;
  if (reg === 'simples' && blocoVendas) {
    const rbt = c => { const m = porMes.get(c); return m && num(m.meses_rbt12) === 12 ? num(m.rbt12) : null; };
    const doze = mesesEntre(somaMes(uf, -11), uf).map(c => vendas.de(c));
    let valor = rbt(somaMes(uf, 1)), ate = uf;
    if (valor == null && doze.every(v => v != null) && doze[0] > 0) valor = doze.reduce((s, v) => s + v, 0);
    if (valor == null && rbt(uf) != null) { valor = rbt(uf); ate = somaMes(uf, -1); }
    if (valor > 0) {
      const f = valor / LIMITE_SIMPLES;
      limite = { valor, teto: LIMITE_SIMPLES, fracao: f, ate, texto: `As vendas dos 12 meses até ${mesExtenso(ate)} somam ${valorCurto(valor)}: ${porcento(f, 0)} do limite anual do Simples Nacional, de R$ 4,8 milhões.` };
      if (f >= PERTO_DO_LIMITE) avisos.push('As vendas estão perto do limite do Simples: o limite é do ano-calendário e soma as empresas dos mesmos sócios. Veja o Comparativo tributário antes da reunião.');
    }
  }

  // a situação e os próximos passos
  const todas = situacaoDe({ dados: { ...dados, falhas }, hoje, regime: reg, uf, de: blocoVendas ? blocoVendas.de : per.de, avisos });
  const sugeridos = todas.filter(l => l.passo).map(l => l.passo);
  if (limite && limite.fracao >= PERTO_DO_LIMITE) sugeridos.push({ quando: 'Todo mês', texto: 'Acompanhar as vendas em relação ao limite do Simples Nacional' });
  const situacao = todas.filter(l => linhas[l.id] !== false);
  const trabalho = montarTrabalho({ per, hoje, porMes, dados, regime: reg, avisos });
  const proximos = passos == null ? sugeridos.slice(0, 6) : lerPassos(passos);
  const caminho = montarCaminho({ hoje, uf, regime: reg, porMes, dados, falhas, avisos });

  const blocos = [
    { id: 'vendas', titulo: 'As vendas', bloco: blocoVendas },
    { id: 'cem', titulo: 'De cada R$ 100 vendidos', bloco: cem },
    { id: 'impostos', titulo: 'Os impostos pagos', bloco: impostos || (limite ? {} : null) },
    { id: 'equipe', titulo: 'A equipe', bloco: equipe },
    { id: 'trabalho', titulo: 'O trabalho do escritório', bloco: trabalho },
    { id: 'situacao', titulo: 'A situação e os próximos passos', bloco: situacao.length || proximos.length ? {} : null },
    { id: 'ano', titulo: caminho ? `O caminho de ${caminho.ano}` : '', bloco: caminho }
  ].filter(b => b.bloco);
  if (!blocos.length) return null;
  const imagens = blocos.filter(b => incluir[b.id] !== false).map(({ id, titulo }) => ({ id, titulo }));
  const de = blocoVendas ? blocoVendas.de : per.de, ate = blocoVendas ? blocoVendas.ate : per.ate;
  return {
    titulo: TITULO, empresa: texto(empresa), regime: reg, hoje, data: comMaiuscula(mesExtenso(String(hoje).slice(0, 7))),
    periodo: { id: per.id || null, de, ate, texto: noPeriodo(de, ate), titulo: comMaiuscula(faixaExtensa(de, ate)) },
    periodos: periodosDe(hoje, tem),
    vendas: blocoVendas, cem, impostos, limite, equipe, trabalho, situacao, todasAsLinhas: todas, passos: proximos, sugeridos, caminho,
    disponiveis: blocos.map(({ id, titulo }) => ({ id, titulo })), imagens, avisos
  };
}

// ---------- a mensagem e os arquivos ----------
const NA_MENSAGEM = { vendas: 'as vendas mês a mês', cem: 'para onde vai cada R$ 100 vendidos', impostos: 'os impostos pagos', equipe: 'a equipe', trabalho: 'o trabalho do escritório', situacao: 'a situação e os próximos passos' };
/** A mensagem pronta (o tom é o da conversa, não o das imagens). */
export function mensagemDoPanorama(p, { cliente = '', quem = '' } = {}) {
  if (!p) return '';
  const nome = primeiroNome(cliente), eu = texto(quem), n = p.imagens.length;
  const ola = `Oi${nome ? ', ' + nome : ''}! Tudo bem? ` + (eu ? `Aqui é ${artigo(eu) ? artigo(eu) + ' ' : ''}${eu}, da Macedo & Reis Contabilidade.` : 'Aqui é da Macedo & Reis Contabilidade.');
  const v = p.vendas, vendas = v ? `: ${valorCurto(v.total)} em vendas${v.comparacao ? ', ' + v.comparacao.texto : ''}` : '';
  const partes = p.imagens.map(i => (i.id === 'ano' ? `o que o escritório vai fazer em ${p.caminho.ano}` : NA_MENSAGEM[i.id])).filter(Boolean);
  const l = [ola, '', `Separei o panorama ${p.empresa ? 'da ' + p.empresa : 'da empresa'} ${p.periodo.texto}${vendas}.`];
  if (n) l.push('', (n === 1 ? 'Na imagem: ' : `Nas ${n} imagens: `) + juntar(partes) + '.');
  l.push('', 'Qualquer dúvida, me chama por aqui!');
  return l.join('\n');
}
const nomeLimpo = s => texto(s).replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60).trim();
export function nomeDoArquivo(p, i, n) {
  const e = nomeLimpo(p && p.empresa);
  return `${TITULO}${e ? ' - ' + e : ''}${n > 1 ? ` (${i + 1} de ${n})` : ''}.png`;
}
export function nomeDoPdf(p) {
  const e = nomeLimpo(p && p.empresa);
  return `${TITULO}${e ? ' - ' + e : ''}.pdf`;
}
