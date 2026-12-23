// ============================================================================
// MACEDO & REIS — A DRE do cliente com os números que o sistema já tem (23/12/2026).
// A DRE da reunião (contabil-dre.html, o modelo do Diego) era digitada inteira na frente do cliente. Metade dela o sistema
// já sabe: as vendas, as compras e a folha (a ponte do Domínio), o Simples e os parcelamentos (as guias pagas e o DAS em
// aberto, a ponte da Receita) e o honorário (os boletos). O "Puxar do sistema" põe essas linhas na DRE, e a conversa fica
// com o que só o cliente sabe: o aluguel, a energia, os juros, a retirada.
//   - o período é um mês fechado ou vários; em vários, a média por mês (que é como o cliente pensa os custos dele) ou o total;
//   - cada linha diz de onde veio (`de`) e o que ela é (`obs`). O mês que falta (a guia que ainda não foi lida) entra
//     estimado, e a linha diz qual e como; o que ninguém sabe fica de fora, nunca zero;
//   - o C.M.V são as compras do período: o estoque o sistema não tem;
//   - no Presumido e no Real, o ICMS pelas notas vem desmarcado: a apuração é a da GIA, e a conta das notas só aproxima;
//   - com a matriz e a filial no cadastro, os números são os deste CNPJ e os impostos da empresa inteira ficam de fora.
// Aqui ficam as contas, a leitura (lerSistema, só leitura) e como a linha entra na DRE. A janela é a da própria tela.
// Testes: tests/dre-sistema.test.mjs e tests/harness/dre-cliente.py.
// ============================================================================
import { ultimoMesFechado, somaMes } from './integracoes.js';
import { mesesEntre, periodosDe, periodoPadrao, faixaExtensa, listaDeMeses, regimeDe, dasPorCompetencia, impostosPagos, porcento } from './panorama.js';
import { carregarDasDe } from './das-aberto.js';
import { totalDoBoleto } from './boletos-conta-azul.js';
import { somaDias } from './rescisao-datas.js';
import { semRejeitar } from './leitura-falha.js';

const RE_MES = /^\d{4}-(0[1-9]|1[0-2])$/;
const num = v => (v == null || v === '' || !Number.isFinite(+v) ? null : +v);
const r2 = v => Math.round((+v || 0) * 100) / 100;
const maiuscula = s => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);
export const reais = v => 'R$ ' + (+v || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// ---------- a leitura ----------
const COLUNAS = ['receita_bruta', 'receita_simples', 'receita_mercadorias', 'receita_servicos', 'devolucoes', 'compras', 'servicos_tomados', 'ativo_e_consumo',
  'salarios', 'decimo_terceiro', 'pro_labore_valor', 'fgts', 'inss_empresa', 'inss_rat', 'inss_terceiros',
  'icms_saidas', 'icms_compras', 'pis_apurado', 'cofins_apurada', 'pis_cofins_a_recolher', 'irpj_apurado', 'csll_apurada'];
const DE_GUIAS = 'numero_documento, tipo_codigo, tipo, periodo_apuracao, arrecadado_em, vencimento, receita_codigo, receita, referencia, valor_total, valor_principal, valor_multa, valor_juros, saldo_total, partes';
export const LEITURAS = { dominio: 'as notas e a folha', guias: 'as guias pagas', das: 'o DAS em aberto', boletos: 'os boletos do escritório' };

/** O que o sistema tem da empresa: { mensal, guias, lidas: { de, ate }, boletos, das, falhas }. A leitura que falha entra em
 *  `falhas` (os ids de LEITURAS), e a linha que depende dela fica de fora, nunca zero (a regra 2f). */
export async function lerSistema(supabase, clienteId) {
  const da = (tabela, cols) => supabase.from(tabela).select(cols).eq('cliente_id', clienteId);
  const [mensal, guias, receita, boletos, das] = await Promise.all([
    semRejeitar(da('dominio_mensal', 'codigo, competencia, apuracao_trimestral, ' + COLUNAS.join(', ')).order('competencia', { ascending: false }).order('codigo').limit(300)),
    semRejeitar(supabase.todasLinhas(() => da('receita_pagamentos', DE_GUIAS).order('arrecadado_em', { ascending: false }).order('numero_documento'))),
    semRejeitar(da('receita_empresas', 'pagamentos_desde, pagamentos_ate').limit(1)),
    semRejeitar(da('cobrancas_mensais', 'id, competencia, valor, itens_extras, status').order('competencia', { ascending: false }).order('id').limit(60)),
    carregarDasDe(supabase, clienteId).catch(() => null)
  ]);
  const falhas = [], linhas = (id, r) => { if (!r || r.error) { if (!falhas.includes(id)) falhas.push(id); return []; } return r.data || []; };
  const d = { mensal: linhas('dominio', mensal), guias: linhas('guias', guias), boletos: linhas('boletos', boletos), das, falhas };
  const lida = linhas('guias', receita)[0] || {};
  if (!das) falhas.push('das');
  return { ...d, lidas: { de: lida.pagamentos_desde || null, ate: lida.pagamentos_ate || null } };
}

/** As linhas de dominio_mensal por mês (dois códigos no mesmo mês: o maior de cada número): Map('AAAA-MM' → { coluna: número }). */
export function mesesDoDominio(linhas) {
  const m = new Map();
  for (const l of linhas || []) {
    const c = String((l && l.competencia) || '');
    if (!RE_MES.test(c)) continue;
    const x = m.get(c) || {};
    for (const k of COLUNAS) { const v = num(l[k]); if (v != null && (x[k] == null || v > x[k])) x[k] = v; }
    if (l.apuracao_trimestral === true) x.trimestral = true;
    m.set(c, x);
  }
  return m;
}
const vendeu = m => (num(m && m.receita_bruta) || 0) > 0;
const temAlgo = m => ['receita_bruta', 'compras', 'salarios', 'pro_labore_valor'].some(k => (num(m && m[k]) || 0) > 0);
/** O primeiro mês com algo da empresa no Domínio: antes dele, ela não era do escritório (ou não existia). */
export const comecoDe = porMes => [...porMes.keys()].sort().find(c => temAlgo(porMes.get(c))) || null;

// ---------- os períodos ----------
/** Os períodos da janela: { varios: [{ id, de, ate, rotulo }], meses: [...] }, até o último mês fechado. */
export function periodosDaDre(hoje, porMes = new Map()) {
  const uf = ultimoMesFechado(hoje), comeco = comecoDe(porMes);
  if (!uf) return { varios: [], meses: [] };
  const tem = c => vendeu(porMes.get(c));
  const varios = periodosDe(hoje, tem).filter(p => !comeco || p.ate > comeco);
  const meses = [];
  for (let i = 0; i < 12; i++) { const c = somaMes(uf, -i); if (!comeco || c < comeco) { if (i) break; } meses.push({ id: c, de: c, ate: c, rotulo: maiuscula(faixaExtensa(c, c)) }); }
  return { varios, meses };
}
/** O período em que a janela abre: o do panorama (o ano, a partir de junho); com um mês só de números, o último fechado. */
export function periodoInicial(hoje, porMes = new Map()) {
  const { varios, meses } = periodosDaDre(hoje, porMes), p = periodoPadrao(hoje, c => vendeu(porMes.get(c)));
  return (p && varios.find(v => v.id === p.id)) || varios[0] || meses[0] || null;
}
/** O texto que vai no Período da DRE: "Novembro de 2026", "Janeiro a novembro de 2026 (média por mês)". */
export const textoDoPeriodo = (de, ate, media) => maiuscula(faixaExtensa(de, ate)) + (de !== ate && media ? ' (média por mês)' : '');

// ---------- as contas ----------
const fimDoMes = c => somaDias(somaMes(c, 1) + '-01', -1);
const trimestreDe = c => { const m = +c.slice(5, 7), fim = c.slice(0, 5) + String(Math.ceil(m / 3) * 3).padStart(2, '0'); return [somaMes(fim, -2), somaMes(fim, -1), fim]; };
const PEQUENO = 50;                           // a nota de serviço ou de uso e consumo abaixo disso no período não vira pergunta
const TAXA_DO_SIMPLES = [0.005, 0.34];       // o que o Simples pode cobrar da receita: fora disso, a média não serve pra estimar

// O DAS de cada mês: o que foi pago (sem a multa e os juros), o que segue em aberto na Receita e, no mês que ainda não foi
// lido, a alíquota média dos últimos 12 conhecidos sobre a venda do mês. null = não há como dizer
function dasDosMeses({ meses, venda, dados, mei, ate, cego }) {
  const pagos = dasPorCompetencia(dados.guias);
  const abertos = new Map(((dados.das && dados.das.abertos) || []).filter(a => a.v != null).map(a => [a.c, a]));
  const conhecido = c => { const p = pagos.get(c) || 0, a = abertos.get(c); return a ? { v: (a.parte ? p : 0) + a.v, aberto: true } : p > 0 ? { v: p } : null; };
  const todos = [...new Set([...pagos.keys(), ...abertos.keys()])].filter(c => c <= ate && conhecido(c)).sort();
  if (!todos.length) return null;
  const base = todos.filter(c => venda(c) > 0).slice(-12), somaBase = base.reduce((s, c) => s + venda(c), 0);
  const taxa = somaBase > 0 ? base.reduce((s, c) => s + conhecido(c).v, 0) / somaBase : null;
  const vale = taxa != null && taxa >= TAXA_DO_SIMPLES[0] && taxa <= TAXA_DO_SIMPLES[1];
  let soma = 0;
  const estimados = [], emAberto = [], faltam = [];
  for (const c of meses) {
    const x = conhecido(c);
    if (x) { soma += x.v; if (x.aberto) emAberto.push(c); }
    // a guia do MEI é a mesma todo mês do ano: o mês que falta vale a última conhecida
    else if (mei) { soma += conhecido([...todos].reverse().find(t => t < c) || todos[0]).v; estimados.push(c); }
    else if (cego) faltam.push(c);
    else if (!(venda(c) > 0)) continue;       // sem venda, sem DAS
    else if (vale) { soma += taxa * venda(c); estimados.push(c); }
    else faltam.push(c);
  }
  if (faltam.length) return null;
  return { soma, estimados, emAberto, taxa };
}

// O PIS e a Cofins a recolher, pela apuração do Domínio (que já desconta os créditos do Real); o mês sem a apuração entra
// pela média dos outros. `separa`: a soma do PIS com a Cofins é o a recolher, e cada um tem a sua linha
function pisCofins({ meses, porMes, venda, ate }) {
  const apurado = c => num((porMes.get(c) || {}).pis_cofins_a_recolher);
  const base = [...porMes.keys()].filter(c => c <= ate && apurado(c) != null && venda(c) > 0).sort().slice(-12);
  const somaBase = base.reduce((s, c) => s + venda(c), 0), total = base.reduce((s, c) => s + apurado(c), 0);
  if (!(somaBase > 0)) return null;
  const pis = base.reduce((s, c) => s + (num(porMes.get(c).pis_apurado) || 0), 0), cof = base.reduce((s, c) => s + (num(porMes.get(c).cofins_apurada) || 0), 0);
  const separa = pis > 0 && cof > 0 && base.every(c => { const m = porMes.get(c); return Math.abs((num(m.pis_apurado) || 0) + (num(m.cofins_apurada) || 0) - apurado(c)) <= 1; });
  let soma = 0;
  const estimados = [];
  for (const c of meses) {
    const v = apurado(c);
    if (v != null) soma += v;
    else if (venda(c) > 0) { soma += total / somaBase * venda(c); estimados.push(c); }
  }
  return { soma, estimados, pis: separa ? soma * pis / (pis + cof) : null };
}

// O IRPJ e a CSLL do Presumido: a parte da venda que as últimas apurações deram (sem o adicional do IRPJ). A apuração
// trimestral vem no último mês do trimestre e vale pelos três
function irpjCsll({ meses, porMes, venda, ate }) {
  const de = c => porMes.get(c) || {}, valor = c => (num(de(c).irpj_apurado) || 0) + (num(de(c).csll_apurada) || 0);
  const apuradas = [...porMes.keys()].filter(c => c <= ate && valor(c) > 0).sort().slice(-12);
  let imposto = 0;
  const cobertos = new Set();
  for (const c of apuradas) { imposto += valor(c); for (const x of de(c).trimestral ? trimestreDe(c) : [c]) cobertos.add(x); }
  const base = [...cobertos].reduce((s, c) => s + venda(c), 0), taxa = base > 0 ? imposto / base : 0;
  return taxa >= 0.001 && taxa <= 0.2 ? { soma: taxa * meses.reduce((s, c) => s + venda(c), 0), taxa } : null;
}

// o valor de cada mês por um Map: o que falta entra pelo mês mais perto (o de antes, senão o seguinte)
function comOMaisPerto(meses, valores, reserva = valores) {
  const tem = [...valores.keys()].sort(), estimados = [];
  if (!tem.length) return null;
  let soma = 0;
  for (const c of meses) {
    if (valores.has(c)) { soma += valores.get(c); continue; }
    const perto = [...tem].reverse().find(t => t < c) || tem.find(t => t > c);
    soma += reserva.has(perto) ? reserva.get(perto) : valores.get(perto);
    estimados.push(c);
  }
  return { soma, estimados };
}

/**
 * As linhas da DRE que o sistema sabe, de `de` a `ate` ('AAAA-MM'). `media`: o valor por mês, no lugar do total. `irmas`:
 * quantos outros CNPJs da mesma empresa há no cadastro. Devolve { de, ate, meses, media, periodo, linhas: [{ id, g, nome,
 * valor, de, obs, est, conferir }], avisos, perguntas }. `est`: parte dos meses entrou estimada.
 */
export function numerosDoSistema({ regime = null, dados = {}, de, ate, media = false, irmas = 0 } = {}) {
  const porMes = mesesDoDominio(dados.mensal), falhas = dados.falhas || [], comeco = comecoDe(porMes), reg = regimeDe(regime);
  const vazio = { de, ate, meses: [], media, periodo: RE_MES.test(String(de)) && RE_MES.test(String(ate)) ? textoDoPeriodo(de, ate, media) : '', linhas: [], avisos: [], perguntas: [] };
  if (!RE_MES.test(String(de)) || !RE_MES.test(String(ate)) || de > ate) return vazio;
  const avisos = [];
  const semLer = falhas.filter(f => LEITURAS[f]).map(f => LEITURAS[f]);
  if (semLer.length) avisos.push('Não consegui ler ' + semLer.join(' nem ') + ' agora: o que depende disso ficou de fora.');
  // sem as notas e a folha no Domínio (o MEI, a empresa que chegou agora), ainda há a guia e o honorário
  const cego = !comeco || comeco > ate;
  if (cego && !falhas.includes('dominio')) avisos.push('O Domínio não tem as notas nem a folha desta empresa' + (comeco ? ' nesse período' : '') + '.');
  if (!cego && comeco > de) { avisos.push('Os números da empresa no Domínio começam em ' + faixaExtensa(comeco, comeco) + ': o período é desse mês em diante.'); de = comeco; }
  const meses = mesesEntre(de, ate), n = meses.length;
  const m = c => porMes.get(c) || {}, venda = c => num(m(c).receita_bruta) || 0;
  const somar = f => meses.reduce((s, c) => s + (num(f(m(c))) || 0), 0);
  const final = soma => r2(media ? soma / n : soma);
  const linhas = [], por = (id, g, nome, soma, fonte, obs, extra = {}) => { const valor = final(soma); if (valor >= 0.01) linhas.push({ id, g, nome, valor, de: fonte, obs, ...extra }); };
  const est = cs => (cs && cs.length ? { est: true } : {});
  const quais = (cs, como) => (cs && cs.length ? '; ' + listaDeMeses(cs) + ' ' + como : '');

  // as vendas e as compras
  const vendas = somar(x => (num(x.receita_mercadorias) || 0) + (num(x.receita_servicos) || 0)) || somar(x => x.receita_bruta), compras = somar(x => x.compras);
  por('vendas', 'receita', 'C/ NOTAS', vendas, 'Domínio', 'as notas de venda e de serviço');
  por('devolucoes', 'deducoes', 'DEVOLUÇÕES', somar(x => x.devolucoes), 'Domínio', 'as devoluções de venda');
  por('compras', 'cmv', 'C.M.V', compras, 'Domínio', 'as compras do período: o estoque o sistema não tem');

  // os impostos sobre a venda: os da empresa inteira só quando ela é este CNPJ só
  const comFilial = irmas > 0 || meses.some(c => (num(m(c).receita_simples) || 0) > venda(c) * 1.01 + 1);
  const semReceita = falhas.includes('guias') || falhas.includes('das');
  if (comFilial) avisos.push('A empresa tem outro CNPJ, a matriz ou a filial: os números são só os deste, e os impostos, que são da empresa inteira, ficaram de fora.');
  else if ((reg === 'simples' || reg === 'mei') && !semReceita) {
    const d = dasDosMeses({ meses, venda, dados, mei: reg === 'mei', ate, cego });
    if (d) por('das', 'desp_var', reg === 'mei' ? 'DAS DO MEI' : 'SIMPLES NACIONAL (DAS)', d.soma, 'Receita', 'a guia de cada mês, sem a multa e os juros'
      + quais(d.emAberto, 'em aberto na Receita, com a multa e os juros')
      + quais(d.estimados, reg === 'mei' ? 'pela última guia' : (d.estimados.length === 1 ? 'estimado' : 'estimados') + ' em ' + porcento(d.taxa) + ' da venda'), est(d.estimados));
    else if (vendas > 0) avisos.push('O DAS do período não está no sistema (sem guia paga nem em aberto na Receita): veja no PGDAS.');
  } else if (reg === 'presumido' || reg === 'real') {
    const pc = pisCofins({ meses, porMes, venda, ate }), como = pc ? 'a apuração do Domínio' + (reg === 'real' ? ', já com os créditos' : '') + quais(pc.estimados, 'pela média dos outros meses') : '';
    if (pc && pc.pis != null) { por('pis', 'desp_var', 'PIS', pc.pis, 'Domínio', como, est(pc.estimados)); por('cofins', 'desp_var', 'COFINS', pc.soma - pc.pis, 'Domínio', como, est(pc.estimados)); }
    else if (pc) por('piscofins', 'desp_var', 'PIS E COFINS', pc.soma, 'Domínio', como, est(pc.estimados));
    por('icms', 'desp_var', 'ICMS', Math.max(0, somar(x => x.icms_saidas) - somar(x => x.icms_compras)), 'Domínio', 'pelas notas, o das vendas menos o das compras: confira com a GIA', { conferir: true });
    const ir = reg === 'presumido' ? irpjCsll({ meses, porMes, venda, ate }) : null;
    if (ir) por('irpj', 'desp_var', 'IRPJ E CSLL', ir.soma, 'Domínio', porcento(ir.taxa, 2) + ' da venda, pelas últimas apurações, sem o adicional do IRPJ', { est: true });
    if (reg === 'real') avisos.push('No Lucro Real, o IRPJ e a CSLL dependem do lucro: não entram nas linhas.');
  }

  // a equipe e os sócios: o INSS da empresa sobre o pró-labore (20%, fora do Simples) tem a linha dele
  const doPro = x => Math.min((num(x.pro_labore_valor) || 0) * 0.2, num(x.inss_empresa) || 0);
  por('salarios', 'equipe', 'SALÁRIOS', somar(x => (num(x.salarios) || 0) + (num(x.decimo_terceiro) || 0)), 'Domínio', somar(x => x.decimo_terceiro) > 0 ? 'a folha, com as férias, as rescisões e o 13º pago no período' : 'a folha, com as férias e as rescisões');
  por('fgts', 'equipe', 'FGTS', somar(x => x.fgts), 'Domínio', 'o FGTS da folha');
  // o centavo que sobra da conta do pró-labore não é linha: só entra a parte da empresa que passa de R$ 1,00 por mês
  const inss = somar(x => (num(x.inss_empresa) || 0) - doPro(x) + (num(x.inss_rat) || 0) + (num(x.inss_terceiros) || 0));
  if (inss > n) por('inss', 'equipe', 'INSS', inss, 'Domínio', 'a parte da empresa: o INSS, o RAT e os terceiros');
  por('prolabore', 'prolabore', 'PRÓ-LABORE', somar(x => x.pro_labore_valor), 'Domínio', 'o bruto, pela folha');
  por('inss_pro', 'prolabore', 'INSS S/ PRÓ-LABORE', somar(doPro), 'Domínio', 'os 20% da empresa sobre o pró-labore');

  // o honorário: o boleto do mês com os extras; o mês sem boleto no sistema vale a mensalidade do mais perto
  const boletos = (dados.boletos || []).filter(b => b && RE_MES.test(String(b.competencia || '')) && !/cancel/i.test(String(b.status || '')));
  const hon = comOMaisPerto(meses, new Map(boletos.filter(b => totalDoBoleto(b) > 0 && b.competencia <= ate).map(b => [b.competencia, totalDoBoleto(b)])), new Map(boletos.map(b => [b.competencia, num(b.valor) || 0])));
  if (hon) por('honorarios', 'desp_adm', 'HONORÁRIOS', hon.soma, 'Boletos', 'os boletos do escritório' + quais(hon.estimados, 'pela mensalidade'), est(hon.estimados));

  // os parcelamentos: o que foi pago em cada mês inteiro que a Receita já mostrou; o seguinte vale a última parcela
  if (!falhas.includes('guias') && dados.lidas && dados.lidas.ate && !comFilial) {
    const lidos = mesesEntre(somaMes(de, -3), ate).filter(c => (!dados.lidas.de || dados.lidas.de <= c + '-01') && fimDoMes(c) <= dados.lidas.ate);
    const pagos = new Map(lidos.map(c => [c, (impostosPagos(dados.guias, c + '-01', fimDoMes(c), reg).grupos.find(g => g.id === 'parcelamentos') || { valor: 0 }).valor]));
    const par = comOMaisPerto(meses, pagos);
    if (par) por('parcelamentos', 'dividas', 'PARCELAMENTOS', par.soma, 'Receita', 'as parcelas pagas à Receita e à PGFN' + quais(par.estimados, 'pela última parcela'), est(par.estimados));
  }

  const zerados = meses.filter(c => venda(c) === 0);
  if (zerados.length && zerados.length < n) avisos.push('Nenhuma venda em ' + listaDeMeses(zerados) + ': confira se as notas foram lançadas.');
  if (vendas > 0 && compras > vendas) avisos.push('As compras passam das vendas: parte delas virou estoque. Ajuste o C.M.V antes de mostrar.');
  const perguntas = [];
  const fora = [[somar(x => x.servicos_tomados), 'de serviços de terceiros'], [somar(x => x.ativo_e_consumo), 'de imobilizado e de uso e consumo']].map(([v, o]) => [final(v), o]).filter(([v]) => v >= PEQUENO);
  if (fora.length) perguntas.push('As notas do período também têm ' + fora.map(([v, o]) => reais(v) + ' ' + o).join(' e ') + (media && n > 1 ? ' por mês' : '') + ': veja com o cliente em que linha entram.');
  return { de, ate, meses, media: media && n > 1, periodo: textoDoPeriodo(de, ate, media), linhas, avisos, perguntas };
}

// ---------- a linha dentro da DRE ----------
const chave = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9]/g, '');
// outros nomes que a mesma linha pode ter na DRE de quem preencheu antes
const TAMBEM = {
  das: ['SIMPLESNACIONAL', 'SIMPLES', 'DAS', 'DASDOMEI', 'SIMPLESNACIONALDAS', 'DASSIMPLESNACIONAL', 'GUIADOSIMPLES'], piscofins: ['PISECOFINS', 'PISCOFINS', 'PISCOFINSARECOLHER'],
  irpj: ['IRPJECSLL', 'IRPJCSLL'], compras: ['CMV', 'COMPRAS'], honorarios: ['HONORARIOS', 'HONORARIOSCONTABEIS', 'CONTABILIDADE'], parcelamentos: ['PARCELAMENTOS', 'PARCELAMENTO']
};
const acharNa = (lista, l) => (lista || []).findIndex(x => { const k = chave(x && x.nome); return k && (k === chave(l.nome) || (TAMBEM[l.id] || []).includes(k)); });
/** Como a linha está na DRE de agora: { valor, digitado } (null = em branco ou não existe). `digitado`: alguém escreveu o número. */
export function comoEsta(grupos, l) {
  const i = acharNa(grupos && grupos[l.g], l), x = i < 0 ? null : grupos[l.g][i];
  if (!x || x.valor == null) return null;
  return { valor: +x.valor, digitado: !x.de };
}
/** Se a linha vem marcada na janela: a que pede conferência, não; a que já tem número digitado diferente, também não. */
export function vemMarcada(grupos, l) {
  if (l.conferir) return false;
  const e = comoEsta(grupos, l);
  return !e || !e.digitado || Math.abs(e.valor - l.valor) < 0.005;
}
/** As linhas que outra puxada pôs na DRE e que a de agora não traz: [{ g, i, nome, valor }]. São de outro período (ou de
 *  outra empresa), e saem junto: ficar com elas misturaria os dois. */
export function deOutraPuxada(grupos, linhas) {
  const ficam = new Set(), saem = [];
  for (const l of linhas || []) { const i = acharNa(grupos && grupos[l.g], l); if (i >= 0) ficam.add(l.g + ':' + i); }
  for (const g of Object.keys(grupos || {})) (grupos[g] || []).forEach((x, i) => { if (x && x.de && x.valor != null && !ficam.has(g + ':' + i)) saem.push({ g, i, nome: x.nome, valor: +x.valor }); });
  return saem;
}
/**
 * A DRE com as linhas do sistema: { grupos, mudou }. Não mexe na de entrada. `escolhidas`, as marcadas; `trazidas`, todas as
 * da puxada (a desmarcada fica como está). A linha que o modelo não tem entra no grupo dela, e sai inteira quando a puxada
 * seguinte não a traz (`extra`).
 */
export function porNaDre(grupos, escolhidas, trazidas = escolhidas) {
  const saem = new Set(deOutraPuxada(grupos, trazidas).map(x => x.g + ':' + x.i)), g = {};
  for (const k of Object.keys(grupos || {})) g[k] = (grupos[k] || []).map((x, i) => (saem.has(k + ':' + i) ? (x.extra ? null : { nome: x.nome, valor: null }) : { ...x })).filter(Boolean);
  let mudou = 0;
  const novas = {};
  for (const l of escolhidas || []) {
    if (!g[l.g]) continue;
    const nova = { valor: l.valor, de: l.de, obs: l.obs, ...(l.est ? { est: true } : {}) }, i = acharNa(g[l.g], l);
    if (i >= 0) g[l.g][i] = { nome: g[l.g][i].nome, ...(g[l.g][i].extra ? { extra: true } : {}), ...nova };
    else (novas[l.g] = novas[l.g] || []).push({ nome: l.nome, extra: true, ...nova });
    mudou++;
  }
  // a dos impostos, em cima do grupo; a dos outros, embaixo
  for (const k of Object.keys(novas)) g[k] = k === 'desp_var' ? [...novas[k], ...g[k]] : [...g[k], ...novas[k]];
  return { grupos: g, mudou };
}
/** A linha como a tela e o banco guardam: o nome, o valor e, na que o sistema trouxe, de onde veio. */
export function lerLinha(l) {
  const v = l && l.valor != null && l.valor !== '' && Number.isFinite(+l.valor) ? +l.valor : null, x = { nome: String((l && l.nome) || ''), valor: v };
  if (l && l.extra) x.extra = true;
  if (v != null && l && typeof l.de === 'string' && l.de) { x.de = l.de.slice(0, 40); if (l.obs) x.obs = String(l.obs).slice(0, 400); if (l.est) x.est = true; }
  return x;
}
/** O que a pessoa escreveu por cima deixa de ser do sistema. */
export const digitada = (linha, valor) => ({ nome: linha.nome, valor });
/** As linhas da DRE que vieram do sistema. */
export const linhasDoSistema = grupos => Object.keys(grupos || {}).flatMap(g => (grupos[g] || []).filter(l => l && l.de && l.valor != null).map(l => ({ ...l, g })));
/** O que o relatório do cliente diz de onde vieram os números: [] = tudo digitado na reunião. */
export function notasDoRelatorio(grupos) {
  const ls = linhasDoSistema(grupos);
  if (!ls.length) return [];
  const tem = (...gs) => ls.some(l => gs.includes(l.g)), o = [];
  if (tem('receita', 'deducoes', 'cmv')) o.push('das notas fiscais');
  if (tem('equipe', 'prolabore')) o.push('da folha de pagamento');
  if (tem('desp_var', 'dividas')) o.push('dos impostos');
  if (tem('desp_adm')) o.push('dos honorários contábeis');
  const lista = o.length > 1 ? o.slice(0, -1).join(', ') + ' e ' + o[o.length - 1] : o[0], notas = [];
  if (lista) notas.push('Os valores ' + lista + ' são dos registros do escritório; os demais foram informados pelo cliente.');
  if (tem('cmv')) notas.push('O C.M.V. corresponde às compras do período: a variação do estoque não foi considerada.');
  if (ls.some(l => l.est)) notas.push('* Inclui meses estimados, sujeitos a ajuste.');
  return notas;
}

// ---------- o que a pessoa digita ----------
/** "1.234,56", "R$ 1.234", "1234.5" → 1234.56, 1234, 1234.5; em branco, null; o que não é um valor, undefined. */
export function lerValor(texto) {
  let s = String(texto == null ? '' : texto).replace(/[R$\s\u00a0]/gi, '');
  if (!s) return null;
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  return /^\d+(\.\d+)?$/.test(s) ? r2(s) : undefined;
}
export const mostrarValor = v => (v == null ? '' : (+v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
