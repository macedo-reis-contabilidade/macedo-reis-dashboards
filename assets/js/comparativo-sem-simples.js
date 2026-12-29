// ============================================================================
// MACEDO & REIS — O Comparativo da empresa que fica sem o Simples (29/12/2026, o caso que a Thalia trouxe, pelo Samuel: a
// empresa excluída do Simples que não se regularizou, em que "o sentido do comparativo é mostrar a ela como vai ser a
// situação ano que vem, e não mostrar qual regime é melhor").
// A marca fica no estudo (entrada.semSimples: o ano em que o Simples não é opção) e quem põe é a equipe, na tela ou na janela
// da apresentação. Com ela, no ano da escolha:
// - o Simples sai das opções: a tela diz como ficam os impostos no regime que sobra, contra o que a empresa paga hoje, sem
//   "mais barato"; com dois regimes na conta (o Presumido e o Real), a escolha é só entre eles, pelo caminho deles;
// - o Simples segue na conta dos últimos 12 meses (o que ela paga hoje) e, no ano seguinte, só como "se voltar";
// - os prazos trocam a saída (que não depende mais dela) pela volta: a opção do ano seguinte, em setembro;
// - a pergunta passa de "qual" pra "quanto": o que ficou no padrão e não virava a escolha pode mudar muito os impostos do ano,
//   e o que mexe com 10% ou mais deles vira missão que decide (oQueMexe): até alguém conferir, o estudo sai preliminar;
// - a apresentação pro cliente é a de comparativo-como-fica.js.
// A Receita dá a dica: o relatório de situação fiscal que a ponte lê traz os períodos do Simples, e o que termina antes do
// ano da escolha aparece na tela (fimDoSimples). É só a dica: o relatório lido antes do fim do período não diz se a opção do
// ano seguinte foi aceita, e quem marca é a pessoa.
// A conta é a mesma de sempre (contaDoEstudo), lida por cima: os módulos dela (comparativo-motor, -estudo, -roteiro e
// -dados) vão junto na função `assistente` num commit fixado, e nada aqui muda neles. Este arquivo também vai (desde a mesma
// tarde, o assistente responde com a marca, comparativoDaEmpresa): mudou aqui, fixe o commit novo e reimplante a função.
// ============================================================================
import { REGIMES, ROTULO_REGIME, resumoDaDecisao } from './comparativo-motor.js';
import { contaDoEstudo, avisosDoEstudo, resumoParaGravar } from './comparativo-estudo.js';
import { roteiroDoEstudo, precisaoDoEstudo } from './comparativo-roteiro.js';
import { janelaDaEntrada } from './rt-prazos.js';
import { isoValida, fmtData } from './rescisao-datas.js';

const R = ROTULO_REGIME;
const num = v => (Number.isFinite(Number(v)) ? Number(v) : 0);
const brl = v => (Number(v) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const reais = v => 'R$ ' + Math.round(num(v)).toLocaleString('pt-BR');
const pct = (v, d = 1) => (Number(v) || 0).toLocaleString('pt-BR', { maximumFractionDigits: d });

// ---------- a marca ----------
// o ano da escolha do estudo: o seguinte ao dos últimos 12 meses (o motor começa em 2026)
export const anoDaEscolha = entrada => (Number(entrada && entrada.anoBase) || 2026) + 1;
// o ano marcado no estudo (null = sem a marca)
export function anoSemSimples(entrada) {
  const a = Number(entrada && entrada.semSimples);
  return Number.isInteger(a) && a >= 2027 && a <= 2100 ? a : null;
}
// a marca só faz sentido na empresa que é do Simples hoje (em qualquer comparativo: no Presumido × Real, ela tira a saída do
// Simples dos prazos e dos passos, e o que a empresa paga hoje entra na leitura)
export const podeFicarSemSimples = entrada => !!entrada && entrada.regimeAtual === 'simples';
export const marcadoSemSimples = entrada => podeFicarSemSimples(entrada) && anoSemSimples(entrada) === anoDaEscolha(entrada);

// ---------- a dica da Receita ----------
// leitura: a mais nova do relatório de situação fiscal ({ relatorio_em, simples: [{ de, ate }] }, de receita_debitos). Volta
// { ate, relatorio } quando o último período do Simples termina antes do ano da escolha; null quando segue aberto, quando a
// Receita não diz nada ou sem a leitura
export function fimDoSimples(leitura, ano) {
  const ps = leitura && Array.isArray(leitura.simples) ? leitura.simples.filter(p => p && (isoValida(p.de) || isoValida(p.ate))) : [];
  if (!ps.length) return null;
  const ultimo = ps.slice().sort((a, b) => String(a.de || '').localeCompare(String(b.de || '')) || String(a.ate || '9999').localeCompare(String(b.ate || '9999'))).pop();
  if (ps.some(p => !p.ate) || !isoValida(ultimo.ate)) return null;       // um período aberto: ela segue no Simples
  const ate = ps.map(p => p.ate).sort().pop();
  if (ate >= ano + '-01-01') return null;
  return { ate, relatorio: isoValida(leitura.relatorio_em) ? leitura.relatorio_em : null };
}
// a frase da dica, na tela
export const textoDoFim = f => (f ? 'A Receita mostra o Simples dela só até ' + fmtData(f.ate) + (f.relatorio ? ', no relatório de ' + fmtData(f.relatorio) : '') + '.' : '');

// ---------- as compras com ICMS-ST, pelo Domínio ----------
// linhas: de dominio_mensal ({ competencia, compras, compras_st }); serie: a receita datada do estudo (os 12 meses dele). Quanto
// das compras de mercadoria entrou com CFOP de ICMS-ST, em % (null sem compra nenhuma no período); com dois códigos no
// Domínio, o maior de cada número no mês
export function comprasComSt(linhas, serie = null) {
  const comps = (serie || []).map(x => x && x.competencia).filter(c => /^\d{4}-\d{2}$/.test(c || '')).sort();
  const porMes = new Map();
  for (const l of linhas || []) {
    const c = String((l && l.competencia) || '');
    if (!/^\d{4}-\d{2}$/.test(c) || (comps.length && (c < comps[0] || c > comps[comps.length - 1]))) continue;
    const m = porMes.get(c) || { compras: 0, st: 0 };
    porMes.set(c, { compras: Math.max(m.compras, num(l.compras)), st: Math.max(m.st, num(l.compras_st)) });
  }
  // sem a receita datada, os 12 meses mais recentes com compra
  const meses = [...porMes].filter(([, m]) => m.compras > 0).sort((a, b) => b[0].localeCompare(a[0])).slice(0, 12).map(([, m]) => m);
  const compras = meses.reduce((t, m) => t + m.compras, 0), st = meses.reduce((t, m) => t + Math.min(m.st, m.compras), 0);
  return compras > 0 ? { pct: st / compras * 100, compras } : null;
}

// ---------- a conta ----------
// a conta que a tela mostra: a do estudo e, com a marca, a leitura dela sem o Simples. args: os de contaDoEstudo e, quando a
// tela já leu, comprasSt (de comprasComSt)
export function contaDaTela(args) {
  const conta = contaDoEstudo(args);
  return conta.comparacao && marcadoSemSimples(args.entrada) && conta.comparacao.anoDecisao === anoSemSimples(args.entrada) ? contaSemSimples(conta, args) : conta;
}

// o Simples de um ano em que ele não é opção: sem conta na comparação, com o que seria guardado à parte
const semOpcao = (x, motivo) => ({ ...x, disponivel: false, semOpcao: true, motivo, seria: x && x.disponivel && x.total != null ? x.total : null, avisos: [] });

function contaSemSimples(conta, args) {
  const sobram = REGIMES.filter(g => g !== 'simples' && conta.regimes.includes(g)), comSimples = conta.regimes.includes('simples');
  if (!sobram.length) return conta;
  // o que ela paga hoje vem da conta com o Simples (no Presumido × Real ele não está na comparação escolhida)
  const inteira = comSimples ? conta : contaDoEstudo({ ...args, objetivo: 'todos' });
  if (!inteira.comparacao) return conta;
  const c = inteira.comparacao, ano = c.anoDecisao;
  const um = sobram.length === 1 ? sobram[0] : null;
  // com o Presumido e o Real na conta, a escolha é a dos dois: a conta, o caminho e as premissas do comparativo deles
  const par = um ? null : comSimples ? contaDoEstudo({ ...args, objetivo: 'presumido_real' }) : conta;
  if (par && !par.comparacao) return conta;
  const base = par ? par.comparacao : c;
  const anos = base.anos.map((r, i) => {
    const s = c.anos[i].simples;
    if (r.k === 0) return { ...r, simples: s, ordem: c.anos[i].ordem, melhor: comSimples ? c.anos[i].melhor : r.melhor };
    const ordem = r.ordem.filter(g => g !== 'simples');
    return { ...r, simples: semOpcao(s, r.ano === ano ? 'A empresa foi excluída do Simples.' : 'Só se voltar: a opção para ' + r.ano + ' vai de ' + janelaDaEntrada(r.ano) + '.'), ordem, melhor: ordem[0] || null };
  });
  const rDec = anos.find(r => r.ano === ano);
  // (a entrada da conta com o Simples, com os regimes do comparativo escolhido: é o que o resumo gravado diz)
  const entrada = { ...c.entrada, regimes: conta.regimes };
  const comparacao = { ...base, entrada, anos, decisao: resumoDaDecisao(entrada, rDec) };
  if (!comparacao.decisao) return conta;
  // a volta: no ano seguinte, se a conta põe o Simples nele e o cadastro não o impede
  const seguinte = anos.find(r => r.ano === ano + 1), g = comparacao.decisao.melhor;
  const impedida = !!(args.vedacoes && args.vedacoes.vedado);
  const volta = seguinte ? { ano: ano + 1, janela: janelaDaEntrada(ano + 1), simples: seguinte.simples.seria, regime: seguinte[g].disponivel ? seguinte[g].total : null, impedida } : null;
  const hoje = anos.find(r => r.k === 0);
  const nova = {
    ...conta, comparacao, limite: null, vedado: null,
    semSimples: { ano, regime: g, um, outro: comparacao.decisao.segundo, hoje: { total: hoje.simples.total, aliquota: hoje.simples.aliquota, receita: hoje.receita }, volta },
    testes: par ? par.testes : [], muda: par ? par.muda : [], dre: par ? par.dre : conta.dre
  };
  nova.mexe = oQueMexe(args, par || conta, g, ano, rDec[g].total);
  nova.roteiro = par ? par.roteiro : roteiroDeUmSo(conta, args, comparacao);
  nova.roteiro = comOsTextos(comOQueMexe(nova.roteiro, nova.mexe, args.entrada, ano, rDec[g].total), nova);
  nova.precisao = precisaoDoEstudo(nova.roteiro);
  // (as notas que só servem pra conta do Simples — o anexo, o limite com as empresas dos sócios — ficam de fora)
  nova.avisos = par ? par.avisos : avisosDoEstudo({ notas: (args.notas || []).filter(n => !(args.notasSimples || []).includes(n)), entrada: args.entrada, comparacao });
  nova.prazos = prazosSemSimples(conta.prazos, nova.semSimples);
  return nova;
}

// o roteiro com um regime só na conta: nada mais troca o regime, então nenhuma premissa decide (os testes ficam de fora), e
// saem as missões que só respondiam se ela pode ficar no Simples (os impedimentos do cadastro e o limite)
const SO_DO_SIMPLES = ['vedacoes', 'limite'], FONTES_SO_DO_SIMPLES = ['socios', 'grupo'];
function roteiroDeUmSo(conta, args, comparacao) {
  const rot = roteiroDoEstudo({ entrada: args.entrada, origens: args.origens || {}, comparacao, testes: [], situacao: null, serie: args.serie || null, socios: args.socios ?? null,
    achadas: (args.grupoSeries || []).length, grupoFora: args.grupoFora || [], conferencia: args.conferencia || null, hoje: args.hoje || null, objetivo: conta.objetivo, vedacoes: args.vedacoes || null,
    contabil: args.contabil || null, atividade: args.atividade || null, resultadoPonte: args.resultadoPonte || null });
  return recontar(rot, rot.fases.map(f => ({ ...f, fontes: (f.fontes || []).filter(x => !FONTES_SO_DO_SIMPLES.includes(x.id)),
    missoes: f.missoes.filter(m => !SO_DO_SIMPLES.includes(m.id)).map(m => (m.id === 'crescimento' && m.peso === 'decide' ? { ...m, peso: 'importa' } : m)) })));
}
// o progresso, o próximo passo e o provisório, com as missões que ficaram (a conta do fim de roteiroDoEstudo)
const PESO = { decide: 0, importa: 1, detalhe: 2 };
function recontar(rot, lista) {
  const vale = m => m.peso !== 'detalhe', feita = m => m.estado === 'feita';
  const fases = lista.map(f => {
    const valem = f.missoes.filter(vale), extras = f.missoes.filter(m => !vale(m));
    return { ...f, feitas: valem.filter(feita).length, total: valem.length, extras: extras.length, extrasFeitas: extras.filter(feita).length, concluida: valem.every(feita) };
  });
  const f4 = fases[fases.length - 1];
  f4.concluida = fases.slice(0, -1).every(f => f.concluida);
  const aberta = fases.findIndex(f => !f.concluida), faseAtual = aberta === -1 ? fases.length - 1 : aberta;
  const missoes = fases.flatMap((f, i) => f.missoes.map(m => ({ m, fase: i }))), valem = missoes.filter(x => vale(x.m)), extras = missoes.filter(x => !vale(x.m));
  const passos = missoes.map((x, i) => ({ ...x, i })).sort((a, b) => (feita(a.m) - feita(b.m)) || (PESO[a.m.peso] - PESO[b.m.peso]) || (a.fase - b.fase) || (a.i - b.i))
    .map(({ m: q }) => ({ ...q, estado: feita(q) ? 'feito' : q.falta ? 'falta' : 'conferir' }));
  const pendentes = passos.filter(p => p.estado !== 'feito'), decidem = pendentes.filter(p => p.peso === 'decide');
  return { ...rot, fases, faseAtual, passos, pendentes: pendentes.length, proximo: pendentes.find(p => p.fase === fases[faseAtual].id) || pendentes[0] || null,
    provisorio: decidem.length > 0, decidem: decidem.length, pronto: f4.concluida, feitas: valem.filter(x => feita(x.m)).length, total: valem.length, extras: extras.length, extrasFeitas: extras.filter(x => feita(x.m)).length };
}

// ---------- o que mexe no número ----------
// Sem a escolha de regime, o estudo responde quanto a empresa vai pagar: o padrão que não virava a escolha pode mudar muito o
// ano (na empresa que trouxe o caso, o ICMS das vendas no padrão valia mais de um quinto dos impostos). Cada padrão que a conta
// já refaz dos dois lados (testarPremissas) é medido pelos impostos do ano no regime que sobra; no ICMS das vendas entra
// também o que o Domínio mostra das compras: com metade delas ou mais em CFOP de ICMS-ST, a venda do mesmo produto costuma
// sair sem ICMS próprio. Volta [{ campo, rotulo, unidade, pelasCompras, valores: [{ valor, total }], st: { pct, total } | null,
// mexe }], só do que está no padrão, o que mais mexe primeiro
export const MEXE = 0.10, COMPRAS_ST = 50;
// como a tela chama a precisão e o peso de cada missão quando a pergunta é quanto (os de sempre falam do que vira o resultado)
export const NIVEL_DO_VALOR = { pronto: 'o que pesa no valor está conferido', quase: 'falta só o que muda pouco o valor', provisorio: 'falta conferir o que muda o valor' };
export const PESO_DO_VALOR = { decide: 'muda o valor', importa: 'pesa na conta', detalhe: 'muda pouco' };
export function oQueMexe(args, base, regime, ano, total) {
  const e = args.entrada, st = args.comprasSt || null;
  return (base.testes || []).map(t => {
    const valores = t.variantes.map(v => ({ valor: v.valor, total: v.totais[regime] })).filter(v => v.total != null);
    const m = /^atividades\.(\d+)\.aliqIcms$/.exec(t.campo), a = m ? e.atividades[m[1]] : null;
    let comSt = null;
    if (a && st && st.pct >= COMPRAS_ST && num(a.pctST) <= st.pct - 10) {
      const e2 = JSON.parse(JSON.stringify(e)); e2.atividades[m[1]].pctST = Math.round(st.pct);
      const c2 = contaDoEstudo({ ...args, entrada: e2, objetivo: base.objetivo }).comparacao, r2 = c2 && c2.anos.find(r => r.ano === ano);
      if (r2 && r2[regime].total != null) comSt = { pct: st.pct, total: r2[regime].total };
    }
    return { campo: t.campo, rotulo: semAnexo(t.rotulo), unidade: t.unidade || '', pelasCompras: !!t.pelasCompras, valores, st: comSt,
      mexe: Math.max(0, ...valores.map(v => Math.abs(v.total - total)), comSt ? Math.abs(comSt.total - total) : 0) };
  }).filter(x => x.mexe >= 0.5).sort((a, b) => b.mexe - a.mexe);
}
// "o ICMS das vendas (comércio (revenda de mercadorias))" → "(comércio)"; "(serviços do anexo iii)" → "(serviços)"
const semAnexo = t => String(t || '').replace(/ \(([^()]*) \([^()]*\)\)$/, ' ($1)').replace(/serviços do (anexo [ivx]+|fator r)/i, 'serviços');
// as missões deles: a que mexe com MEXE ou mais decide, com a dela; as outras seguem na extra dos padrões, com o quanto. Com o
// Presumido e o Real na conta, a que também troca o mais barato dos dois já tem a missão dela, e ganha o quanto
function comOQueMexe(rot, mexe, entrada, ano, total) {
  const fortes = mexe.filter(x => total > 0 && x.mexe / total >= MEXE), campos = fortes.map(x => x.campo);
  const pegar = k => k.split('.').reduce((o, p) => (o == null ? o : o[p]), entrada);
  const maiuscula = t => t.charAt(0).toUpperCase() + t.slice(1), un = x => (x.unidade.startsWith('%') ? '%' : '');
  const daCompra = x => (x.st ? ' E, pelo Domínio, ' + pct(x.st.pct, 0) + '% das compras de mercadoria vêm com ICMS-ST: se a venda é do mesmo produto, ela sai sem ICMS próprio, e o ano fica em ' + reais(x.st.total) + '. Confira com as vendas e, se for assim, preencha "Vendas com ICMS-ST".' : '');
  const ondeIr = x => (x.st ? x.campo.replace(/aliqIcms$/, 'pctST') : x.campo);
  const comOQuanto = m => { const x = fortes.find(y => m.id === 'premissa:' + y.campo); return x ? { ...m, texto: m.texto + ' Nos impostos de ' + ano + ', muda até ' + reais(x.mexe) + '.' + daCompra(x), campo: ondeIr(x) } : m; };
  const jaTem = rot.fases.flatMap(f => f.missoes.map(m => m.id));
  const novas = fortes.filter(x => !jaTem.includes('premissa:' + x.campo)).map(x => {
    const icms = /\.aliqIcms$/.test(x.campo), atual = pegar(x.campo), onde = num(atual) || atual === 0 ? ' (' + pct(atual, 2) + un(x) + ')' : '';
    const casos = x.valores.map(v => 'com ' + pct(v.valor, 2) + x.unidade + ', o ano fica em ' + reais(v.total));
    const texto = (x.pelasCompras ? 'Veio das notas de compra' + onde + ', supondo que a venda tem o mesmo tratamento do ICMS' : 'Está no padrão' + onde) + ': ' + casos.join('; ') + '.'
      + (daCompra(x) || (icms ? ' Confira com as vendas: o que sai com ICMS-ST, isento ou com a base reduzida.' : ''));
    return { id: 'numero:' + x.campo, fase: 'premissas', titulo: maiuscula(x.rotulo), curto: x.rotulo, peso: 'decide', estado: 'aberta', falta: false, relatorio: null, acao: null, como: null, usarPonte: null, texto,
      efeito: 'muda os impostos de ' + ano + ' em até ' + reais(x.mexe) + ' (' + pct(x.mexe / total * 100, 0) + '%)',
      campo: ondeIr(x), irRotulo: 'Ir ao campo', conferir: [x.campo], conferirRotulo: x.pelasCompras ? 'Conferido com as vendas' : 'Está certo' };
  });
  const maior = Math.max(0, ...mexe.filter(x => !campos.includes(x.campo)).map(x => x.mexe));
  const resto = m => {
    const ficam = (m.conferir || []).map((k, i) => ({ k, i })).filter(x => !campos.includes(x.k));
    if (m.estado === 'feita' || !m.conferir) return m;
    if (!ficam.length) return null;
    const nomes = m.texto.replace(/^[^:]*: /, '').replace(/\.$/, '').split(', '), certos = nomes.length === m.conferir.length;
    return { ...m, texto: 'Estão no padrão e mudam pouco os impostos de ' + ano + (maior > 0 && total > 0 ? ' (até ' + pct(maior / total * 100) + '% cada um)' : '') + (certos ? ': ' + ficam.map(x => nomes[x.i]).join(', ') : '') + '.',
      efeito: 'estão no padrão e mudam pouco os impostos', campo: ficam[0].k, conferir: ficam.map(x => x.k) };
  };
  return recontar(rot, rot.fases.map(f => (f.id !== 'premissas' ? f : { ...f, missoes: [...novas, ...f.missoes.map(m => (m.id === 'resto' ? resto(m) : comOQuanto(m))).filter(Boolean)] })));
}

// os textos das fases com a marca: a primeira não pergunta mais se ela pode ficar no Simples, e o veredito é como fica
function comOsTextos(rot, conta) {
  const ano = conta.semSimples.ano, s = t => (typeof t === 'string' ? t.replace(/o Presumido parece mais barato( do que é)?/g, 'os impostos saem menores do que são') : t);
  const daFolha = m => (m && m.id === 'folha' ? { ...m, texto: s(m.texto), efeito: s(m.efeito) }
    : m && m.id === 'crescimento' ? { ...m, texto: m.texto.replace(/ Perto do limite, o crescimento decide quando ela sai do Simples\.$/, ''), efeito: m.efeito && 'muda as contas de ' + ano + ' e ' + (ano + 1) } : m);
  // o que se conversa com o cliente: a opção da Reforma dentro do Simples não é dela
  const OPCAO = 'o Simples por dentro ou por fora na Reforma';
  const semAOpcao = x => ({ ...x, onde: String(x.onde || '').replace(' e as escolhas — ' + OPCAO + '.', '.').replace('— ' + OPCAO + ' e ', '— ').replace(', ' + OPCAO + ' e ', ' e ').replace(' e ' + OPCAO, '') });
  return { ...rot, passos: rot.passos.map(daFolha), proximo: daFolha(rot.proximo), fases: rot.fases.map(f0 => {
    const f = { ...f0, missoes: f0.missoes.map(daFolha), ...(f0.fontes ? { fontes: f0.fontes.map(semAOpcao) } : {}) };
    if (f.id === 'simples') return { ...f, titulo: 'A receita e o Simples', objetivo: 'A receita dos 12 meses. O Simples não é opção em ' + ano + ': ele fica só como o que a empresa paga hoje.',
      conquista: f.concluida ? 'O Simples não é opção em ' + ano + ': a empresa foi excluída.' : f.conquista, alerta: f.concluida };
    if (f.id === 'premissas' && f.concluida && conta.semSimples.um) return { ...f, conquista: 'O que ficou no padrão está conferido.' };
    if (f.id === 'veredito') return { ...f, titulo: 'Como fica', objetivo: 'Com as missões que decidem cumpridas, os impostos de ' + ano + ' fora do Simples.', conquista: f.concluida ? fraseSemSimples(conta) : f.conquista };
    return f;
  }) };
}

// ---------- os textos da tela ----------
// "Em 2027, fora do Simples, a empresa fica no Lucro Presumido: R$ X de tributos no ano (24,9% da receita), R$ Y por mês em
// média. Hoje, no Simples, são R$ Z por mês (8% da receita)."
export function fraseSemSimples(conta) {
  const s = conta && conta.semSimples;
  if (!s) return '';
  const r = conta.comparacao.anos.find(x => x.ano === s.ano), x = r[s.regime], o = s.outro ? r[s.outro] : null;
  return 'Em ' + s.ano + ', fora do Simples, a empresa fica no ' + R[s.regime] + ': ' + brl(x.total) + ' de tributos no ano (' + pct(x.aliquota * 100) + '% da receita), ' + brl(x.total / 12) + ' por mês em média.'
    + (o ? ' É o mais barato dos dois que ela pode ter: no ' + R[s.outro] + ' seriam ' + brl(o.total) + '.' : '')
    + (s.hoje.total != null ? ' Hoje, no Simples, são ' + brl(s.hoje.total / 12) + ' por mês (' + pct(s.hoje.aliquota * 100) + '% da receita).' : '');
}
// os prazos: sai o que é da saída do Simples (ela já saiu) e entra a volta
function prazosSemSimples(prazos, s) {
  const out = (prazos || []).filter(p => !/^Sair do Simples|^IBS\/CBS por fora|^Comunicar a exclusão/.test(p.titulo));
  if (s.volta) out.push({ titulo: 'Voltar ao Simples em ' + s.volta.ano, texto: 'O pedido vai de ' + s.volta.janela + ', no Portal do Simples, com as pendências que levaram à exclusão regularizadas (LC 123, art. 16, na redação da LC 214, e art. 17, V).'
    + (s.volta.impedida ? ' Antes, a empresa precisa tirar os impedimentos do cadastro.' : '') });
  return out;
}
// o resumo gravado com o estudo: o de sempre, com a marca (o mais barato já é o dos regimes que ela pode ter)
export function resumoDaTela(conta) {
  const r = conta && conta.comparacao ? resumoParaGravar(conta.comparacao) : null;
  return r && conta.semSimples ? { ...r, semSimples: conta.semSimples.ano } : r;
}
