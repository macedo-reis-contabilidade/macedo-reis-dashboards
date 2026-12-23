// =====================================================================
// MACEDO & REIS — O faturamento e as entradas dos últimos 12 meses, no papel (23/12/2026)
// A empresa que sai do escritório leva, pro novo contador, o faturamento dos últimos 12 meses, o totalizador mensal das
// entradas e a lista dos parcelamentos: três itens do kit da saída, feitos um a um no Domínio. A ponte já traz esses números
// todo dia; aqui eles viram um papel só, com o cabeçalho do escritório. O mesmo papel com as assinaturas é a declaração de
// faturamento, a que o banco pede.
// O número que não se tem não vira zero: o mês de antes de a empresa vir pra cá (sem nada no Domínio) sai com o traço e fica
// fora do total, com a nota dizendo por quê. O texto do papel é formal ("para", nunca "pra"); o que é pra conferir antes de
// mandar fica só na janela (faturamento-janela.js), nunca no papel.
// Puro: a janela lê o banco e abre o HTML numa aba, com o botão de imprimir ou salvar em PDF.
// Testes: tests/faturamento-doze.test.mjs e tests/harness/faturamento-doze.py.
// =====================================================================
import { brDe, documentoEscrito, juntar, nomeDoParcelamento } from './situacao-pdf.js';
import { papel } from './situacao-relatorio.js';

const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = v => (v == null ? '–' : (Math.round(v * 100) / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
export const reais = v => 'R$ ' + num(v);
const plural = (n, um, varios) => n + ' ' + (n === 1 ? um : varios);
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

export const COLS_MENSAL = 'codigo, competencia, receita_bruta, receita_simples, receita_mercadorias, receita_servicos, devolucoes, receita_exportacao, '
  + 'compras, servicos_tomados, ativo_e_consumo, devolucoes_de_venda, outras_entradas, valor_entradas, atualizado_em';
export const COLS_EMPRESA = 'id, tipo_pessoa, nome_principal, documento, regime_tributario, data_abertura, logradouro, numero, complemento, bairro, cidade, uf';
export const COLS_PGDAS = 'competencia, receita_mes, faturamento_em, transmitida_em';
/** Quem assina pelo escritório: os mesmos do contrato e do distrato (distrato.js; o teste confere). */
export const CONTADOR = { nome: 'Diego Reis', registro: 'Contador, CRC/RS 090018/O' };

// ---------------------------------------------------------------------
// Os meses
// ---------------------------------------------------------------------
export function mesMais(ym, n) {
  const t = Number(String(ym).slice(0, 4)) * 12 + Number(String(ym).slice(5, 7)) - 1 + n;
  return Math.floor(t / 12) + '-' + String((t % 12) + 1).padStart(2, '0');
}
export const rotulo = ym => String(ym).slice(5, 7) + '/' + String(ym).slice(0, 4);
export const porExtenso = ym => MESES[Number(String(ym).slice(5, 7)) - 1] + ' de ' + String(ym).slice(0, 4);
/** O último mês fechado no Domínio: depois do dia 20, o passado; senão, o de dois meses atrás (a regra do Comparativo). */
export const ultimoFechado = hoje => mesMais(String(hoje).slice(0, 7), Number(String(hoje).slice(8, 10)) > 20 ? -1 : -2);
/** Os 12 meses que terminam em `ate`, do mais antigo pro mais novo. */
export const dozeMeses = ate => Array.from({ length: 12 }, (_, i) => mesMais(ate, i - 11));
/** Até que mês dá pra pedir: do mês passado (que pode ainda estar em fechamento) pra trás, enquanto o Domínio tiver os 12 meses. */
export function finaisPossiveis(linhas, hoje) {
  const lidos = (linhas || []).map(l => l.competencia).filter(Boolean).sort(), out = [];
  for (let ate = mesMais(String(hoje).slice(0, 7), -1); out.length < 6; ate = mesMais(ate, -1)) {
    if (!lidos.length || dozeMeses(ate)[0] < lidos[0]) break;
    out.push({ ate, fechando: ate > ultimoFechado(hoje) });
  }
  return out;
}

// ---------------------------------------------------------------------
// Os números
// ---------------------------------------------------------------------
const CAMPOS = ['receita_bruta', 'receita_simples', 'receita_mercadorias', 'receita_servicos', 'devolucoes', 'receita_exportacao', 'compras', 'servicos_tomados', 'ativo_e_consumo', 'devolucoes_de_venda', 'outras_entradas', 'valor_entradas'];
// o mesmo documento em dois códigos do Domínio: o maior de cada número (a regra da ficha e da Carteira da Precificação)
function porCompetencia(linhas) {
  const m = new Map();
  for (const l of linhas || []) {
    const d = m.get(l.competencia) || {};
    for (const c of CAMPOS) if (l[c] != null && (d[c] == null || Number(l[c]) > d[c])) d[c] = Number(l[c]);
    m.set(l.competencia, d);
  }
  return m;
}
const cent = v => Math.round((Number(v) || 0) * 100);
const somar = (ms, k) => ms.reduce((a, m) => a + cent(m[k]), 0) / 100;

/** Os 12 meses da empresa, com o que é de cada um. `entrada`: quando ela veio pro escritório (a Carteira); `irmaos`: quantos outros
 *  estabelecimentos do mesmo CNPJ há no cadastro. O mês sem nada no Domínio antes da entrada ou da abertura não é zero: fica sem
 *  número (`fora`: 'antes' ou 'abertura'); o que a ponte não leu, 'sem_leitura'. Antes da entrada, o mês com entradas e sem receita
 *  também é do escritório anterior: a venda dele não está no Domínio daqui, e "receita de R$ 0,00" num papel seria mentira. */
export function montarFaturamento({ empresa, linhas, pgdas = [], entrada = null, situacao = null, irmaos = 0, ate, hoje }) {
  const lidos = porCompetencia(linhas), abertura = String(empresa.data_abertura || '').slice(0, 7), veio = String(entrada || '').slice(0, 7);
  const simples = /simples/i.test(String(empresa.regime_tributario || ''));
  const meses = dozeMeses(ate).map(ym => {
    const l = lidos.get(ym), receita = l ? l.receita_simples ?? l.receita_bruta ?? null : null, entradas = l ? l.valor_entradas ?? null : null;
    const semReceita = !(receita > 0), nada = semReceita && !(entradas > 0);
    const fora = nada && abertura && ym < abertura ? 'abertura' : semReceita && veio && ym < veio ? 'antes' : receita == null ? 'sem_leitura' : null;
    if (fora) return { ym, fora, receita: null, entradas: null, soEntradas: fora === 'antes' && entradas > 0 ? entradas : 0 };
    const partes = { mercadorias: l.receita_mercadorias || 0, servicos: l.receita_servicos || 0, devolucoes: l.devolucoes || 0 };
    return { ym, fora: null, receita, ...partes, exportacao: l.receita_exportacao || 0, fecha: Math.abs(cent(partes.mercadorias) + cent(partes.servicos) - cent(partes.devolucoes) - cent(receita)) <= 1,
      compras: l.compras || 0, tomados: l.servicos_tomados || 0, ativo: l.ativo_e_consumo || 0, devolvidas: l.devolucoes_de_venda || 0, outras: l.outras_entradas || 0, entradas };
  });
  const com = meses.filter(m => !m.fora), foraPor = k => meses.filter(m => m.fora === k).map(m => m.ym);
  const total = {}; for (const k of ['receita', 'mercadorias', 'servicos', 'devolucoes', 'exportacao', 'compras', 'tomados', 'ativo', 'devolvidas', 'outras', 'entradas']) total[k] = somar(com, k);
  // o que o PGDAS declarou num desses meses e não é o que está aqui (a declaração lida depois de transmitida)
  const declarados = (pgdas || []).filter(p => p.receita_mes != null && p.faturamento_em && (!p.transmitida_em || p.faturamento_em >= p.transmitida_em));
  const diferem = declarados.map(p => ({ ym: p.competencia, declarado: Number(p.receita_mes), aqui: (com.find(m => m.ym === p.competencia) || {}).receita }))
    .filter(x => x.aqui != null && Math.abs(cent(x.declarado) - cent(x.aqui)) > 100);
  const s = situacao && situacao.dados && situacao.relatorio_em ? { em: situacao.relatorio_em, lista: parcelamentosDe(situacao.dados, hoje) } : null;
  return {
    empresa, ate, de: meses[0].ym, hoje, simples, irmaos, meses, quantos: com.length, total, media: com.length ? Math.round(cent(total.receita) / com.length) / 100 : null,
    antes: foraPor('antes'), veio, abertura: foraPor('abertura'), aberta: abertura, semLeitura: foraPor('sem_leitura'), fechando: com.filter(m => m.ym > ultimoFechado(hoje)).map(m => m.ym),
    lidoEm: (linhas || []).map(l => String(l.atualizado_em || '')).sort().pop() || null, diferem, parcelamentos: s,
  };
}

// os parcelamentos do relatório de situação fiscal: os da Receita e os da PGFN, com o que ele diz de cada um; e as inscrições negociadas
function parcelamentosDe(dados, hoje) {
  const j = juntar({ situacao: dados }, hoje);
  const linha = p => [nomeDoParcelamento(p), p.orgao === 'PGFN' ? 'PGFN' : 'Receita Federal', p.emAtraso ? plural(p.emAtraso, 'parcela em atraso', 'parcelas em atraso') : p.suspenso ? 'Sem pendência' : 'Com pendência'];
  return { linhas: [...j.emDia, ...j.parcelamentos, ...j.parcelamentosPgfn].map(linha), negociadas: j.negociadas.map(i => i.numero).filter(Boolean) };
}

// ---------------------------------------------------------------------
// O que conferir antes de mandar: só na janela
// ---------------------------------------------------------------------
// "de 12/2025 a 04/2026" ou, com um mês daqui no meio, "de 12/2025 e de 02/2026 a 04/2026"
const faixas = (d, k) => linhasDosMeses(d).filter(l => l.fora === k).map(l => 'de ' + faixaCurta(l)).join(' e ');
export function avisosDoFaturamento(d) {
  const out = [];
  if (!d.quantos) return ['O Domínio não tem nada desta empresa nesses 12 meses: não há o que pôr no papel.'];
  if (d.semLeitura.length) out.push((d.semLeitura.length === 1 ? 'O mês ' : 'Os meses ') + d.semLeitura.map(rotulo).join(', ') + (d.semLeitura.length === 1 ? ' não veio' : ' não vieram') + ' do Domínio: ' + (d.semLeitura.length === 1 ? 'sai' : 'saem') + ' sem número e fora do total.');
  if (d.antes.length) out.push('A empresa veio em ' + rotulo(d.veio) + ': ' + (d.antes.length === 1 ? 'o mês ' : 'os meses ') + faixas(d, 'antes') + (d.antes.length === 1 ? ' é do escritório anterior e sai' : ' são do escritório anterior e saem') + ' sem número. O total é só o que foi escriturado aqui.');
  for (const m of d.meses) if (m.soEntradas) out.push('Em ' + rotulo(m.ym) + ', antes de a empresa vir, o Domínio tem ' + reais(m.soEntradas) + ' de entradas e nenhuma receita: o mês ficou com os do escritório anterior.');
  if (d.irmaos) out.push('O cadastro tem ' + plural(d.irmaos, 'outro estabelecimento', 'outros estabelecimentos') + ' deste CNPJ, e o Domínio separa as notas de cada um: ' + (d.simples ? 'a receita é a da apuração, com todos, e as entradas são só as deste.' : 'a receita e as entradas são só as deste.') + ' O papel diz isso.');
  if (d.fechando.length) out.push(rotulo(d.fechando[0]) + ' ainda está em fechamento no Domínio: confira se as notas do mês já entraram. O papel diz isso.');
  for (const x of d.diferem) out.push('Em ' + rotulo(x.ym) + ', o PGDAS declarou ' + reais(x.declarado) + ' e o Domínio tem ' + reais(x.aqui) + '. Confira antes de mandar.');
  return out;
}

// ---------------------------------------------------------------------
// O papel
// ---------------------------------------------------------------------
const RECEITA = [['mercadorias', 'Vendas de mercadorias'], ['servicos', 'Serviços'], ['devolucoes', '(–) Devoluções']];
const ENTRADAS = [['compras', 'Mercadorias e insumos'], ['tomados', 'Serviços tomados'], ['ativo', 'Uso, consumo e imobilizado'], ['devolvidas', 'Devoluções de vendas'], ['outras', 'Outras entradas']];
export const FORA = { antes: 'escriturado por outro escritório', abertura: 'empresa ainda não aberta', sem_leitura: 'sem informação' };

/** Os 12 meses, com os seguidos sem número juntos numa linha só ({ ym, ate, fora }: "12/2025 a 04/2026"). */
export function linhasDosMeses(d) {
  const out = [];
  for (const m of d.meses) { const u = out[out.length - 1]; if (m.fora && u && u.fora === m.fora) u.ate = m.ym; else out.push(m.fora ? { ...m, ate: m.ym } : m); }
  return out;
}
export const faixaCurta = m => rotulo(m.ym) + (m.ate && m.ate !== m.ym ? ' a ' + rotulo(m.ate) : '');
// a tabela de um dos dois: só as colunas que têm número (com uma só, é o próprio total) e a linha do total
function tabelaDosMeses(d, colunas, campo, nome, { media = false } = {}) {
  const cs = colunas.filter(([k]) => d.total[k]), com = cs.length > 1 ? cs : [], n = com.length + 2;
  const cab = '<tr><th>Mês</th>' + com.map(c => '<th class="n">' + esc(c[1]) + '</th>').join('') + '<th class="n">' + esc(nome) + '</th></tr>';
  const linha = m => (m.fora ? '<tr><td class="nq">' + faixaCurta(m) + '</td><td class="n apagado" colspan="' + (n - 1) + '">' + FORA[m.fora] + '</td></tr>'
    : '<tr><td class="nq">' + rotulo(m.ym) + '</td>' + com.map(([k]) => '<td class="n">' + num(m[k]) + '</td>').join('') + '<td class="n">' + num(m[campo]) + '</td></tr>');
  const total = '<tr class="tot"><td>Total</td>' + com.map(([k]) => '<td class="n">' + num(d.total[k]) + '</td>').join('') + '<td class="n">' + num(d.total[campo]) + '</td></tr>';
  return '<table class="meses"><thead>' + cab + '</thead><tbody>' + linhasDosMeses(d).map(linha).join('') + total
    + (media && d.quantos > 1 ? '<tr><td colspan="' + (n - 1) + '">Média mensal' + (d.quantos < 12 ? ', em ' + d.quantos + ' meses' : '') + '</td><td class="n">' + num(d.media) + '</td></tr>' : '') + '</tbody></table>';
}
const so = (d, colunas, frase) => { const cs = colunas.filter(([k]) => d.total[k]); return cs.length === 1 ? frase[cs[0][0]] || '' : ''; };
const SO_RECEITA = { mercadorias: 'Toda a receita é de vendas de mercadorias.', servicos: 'Toda a receita é de prestação de serviços.' };
const SO_ENTRADAS = { compras: 'Todas são de mercadorias e insumos.', tomados: 'Todas são de serviços tomados.' };

const enderecoDe = e => [[e.logradouro, e.numero].filter(Boolean).join(', '), e.complemento, e.bairro].filter(Boolean).join(', ');
const cidadeDe = e => (e.cidade ? e.cidade + (e.uf ? '/' + e.uf : '') : '');
const rotuloDoDocumento = doc => (doc.length === 11 ? 'CPF' : 'CNPJ');

/** O nome do arquivo (o título da aba, que o navegador usa ao salvar em PDF). */
export const nomeDoPapel = (d, { assinaturas = false } = {}) => ((assinaturas ? 'Declaração de faturamento - ' : 'Faturamento 12 meses - ') + String(d.empresa.nome_principal || '').replace(/&/g, ' e ') + ' - ' + rotulo(d.ate).replace('/', '.'))
  .replace(/[^\p{L}\p{N} .-]/gu, ' ').replace(/\s+/g, ' ').trim();

/** A página inteira. As partes: o faturamento sempre; `entradas`, `parcelamentos` e `assinaturas` (a declaração) como se escolhe. */
export function htmlDoFaturamento(d, { entradas = true, parcelamentos = true, assinaturas = false, escritorio = null } = {}) {
  const e = d.empresa, bruto = String(e.documento || '').toUpperCase().replace(/[^0-9A-Z]/g, ''), doc = documentoEscrito(bruto), tipoDoc = rotuloDoDocumento(bruto), nome = String(e.nome_principal || '').trim();
  const comParcelamentos = parcelamentos && !!d.parcelamentos, periodo = porExtenso(d.de) + ' a ' + porExtenso(d.ate), partes = [];
  // a divisão entre mercadorias e serviços só vai quando ela fecha com a receita em todos os meses (a apuração do Simples pode ter receita sem nota)
  const divide = d.meses.every(m => m.fora || m.fecha), cReceita = divide ? RECEITA : [];
  const exporta = d.total.exportacao > 0 ? 'Das quais, exportação: ' + reais(d.total.exportacao) + ' no período.' : '';
  partes.push({ nome: 'Faturamento', textos: [assinaturas ? '' : so(d, cReceita, SO_RECEITA), exporta], corpo: tabelaDosMeses(d, cReceita, 'receita', 'Receita bruta (R$)', { media: assinaturas }) });
  if (entradas) partes.push({ nome: 'Entradas', textos: [d.total.entradas ? 'Valor contábil das notas de entrada. ' + so(d, ENTRADAS, SO_ENTRADAS) : 'Nenhuma nota de entrada escriturada no período.'], corpo: d.total.entradas ? tabelaDosMeses(d, ENTRADAS, 'entradas', 'Total (R$)') : '' });
  if (comParcelamentos) {
    const p = d.parcelamentos, ls = p.lista.linhas;
    partes.push({ nome: 'Parcelamentos federais', textos: ['Conforme o relatório de situação fiscal da Receita Federal e da PGFN emitido em ' + brDe(p.em) + '.' + (ls.length ? '' : ' O relatório não aponta parcelamento.')
      + (p.lista.negociadas.length ? ' Inscrições em dívida ativa negociadas: ' + p.lista.negociadas.join(', ') + '.' : ''), 'Parcelamentos com o Estado e com o Município não constam nesse relatório.'],
      corpo: ls.length ? '<table><thead><tr><th>Parcelamento</th><th>Órgão</th><th>Situação no relatório</th></tr></thead><tbody>' + ls.map(l => '<tr>' + l.map(c => '<td>' + esc(c) + '</td>').join('') + '</tr>').join('') + '</tbody></table>' : '' });
  }
  const varias = partes.length > 1;
  const intro = assinaturas
    ? 'Declaramos, para os devidos fins, que a empresa <b>' + esc(nome) + '</b>, inscrita no ' + tipoDoc + ' sob o nº ' + esc(doc) + (enderecoDe(e) || cidadeDe(e) ? ', com sede em ' + esc([enderecoDe(e), cidadeDe(e)].filter(Boolean).join(', ')) : '')
      + ', obteve a receita bruta relacionada abaixo, de ' + periodo + ', conforme a sua escrituração fiscal.'
    : (entradas ? 'Receita bruta e entradas mensais' : 'Receita bruta mensal') + ' de ' + periodo + ', conforme a escrituração fiscal da empresa.';
  const obs = [
    'A receita bruta é a ' + (d.simples ? 'da apuração do Simples Nacional' + (d.irmaos ? ', com todos os estabelecimentos da empresa' : '') : 'das notas de venda e de serviço' + (d.irmaos ? ' deste estabelecimento' : '')) + ', já sem as devoluções de vendas.',
    d.irmaos && entradas && d.simples ? 'As entradas são só as deste estabelecimento.' : '',
    entradas && d.total.outras ? 'Outras entradas: remessas, retornos, transferências e as demais notas que não são de compra.' : '',
    d.antes.length ? (d.antes.length === 1 ? 'O mês ' : 'Os meses ') + faixas(d, 'antes') + (d.antes.length === 1 ? ' foi escriturado' : ' foram escriturados') + ' por outro escritório e não ' + (d.antes.length === 1 ? 'está' : 'estão') + ' no total.' : '',
    d.abertura.length ? 'A empresa foi aberta em ' + rotulo(d.aberta) + '.' : '',
    d.semLeitura.length ? 'Sem informação de ' + d.semLeitura.map(rotulo).join(', ') + ', fora do total.' : '',
    d.fechando.length ? 'A escrituração de ' + porExtenso(d.fechando[0]) + ' ainda estava em fechamento na data deste documento.' : '',
  ].filter(Boolean);
  const miolo = '<h1>' + (assinaturas ? 'Declaração de faturamento' : entradas ? 'Faturamento e entradas dos últimos 12 meses' : 'Faturamento dos últimos 12 meses') + '</h1>'
    + (assinaturas ? '<p class="decl">' + intro + '</p>' : '<p class="emp"><b>' + esc(nome) + '</b><br>' + esc([tipoDoc + ' ' + doc, e.regime_tributario, cidadeDe(e)].filter(Boolean).join(' · ')) + '</p><p class="txt">' + esc(intro) + '</p>')
    + partes.map((p, i) => '<section class="junta">' + (varias ? '<h2>' + (i + 1) + '. ' + esc(p.nome) + '</h2>' : '') + p.textos.filter(Boolean).map(t => '<p class="txt">' + esc(t.trim()) + '</p>').join('') + p.corpo + '</section>').join('')
    + '<div class="obs">' + obs.map(t => '<p>' + esc(t) + '</p>').join('') + '</div>'
    + (assinaturas ? '<div class="fim"><p class="dia">' + esc((cidadeDe(e) || 'Três Coroas/RS') + ', ' + diaPorExtenso(d.hoje) + '.') + '</p><div class="assina"><div><b>' + esc(nome) + '</b><span>Representante legal</span></div><div><b>' + esc(CONTADOR.nome) + '</b><span>' + esc(CONTADOR.registro) + '</span></div></div></div>' : '');
  return papel({ nome: nomeDoPapel(d, { assinaturas }), pe: nome + ', ' + tipoDoc + ' ' + doc + '. Emitido em ' + brDe(d.hoje) + '.', miolo, escritorio, estilo: ESTILO });
}
const diaPorExtenso = iso => Number(iso.slice(8, 10)) + ' de ' + MESES[Number(iso.slice(5, 7)) - 1] + ' de ' + iso.slice(0, 4);
const ESTILO = `.meses td,.meses th{padding-top:3px;padding-bottom:3px}.decl{font-size:10.6pt;line-height:1.6;margin:12px 0 14px;text-align:justify}.fim{break-inside:avoid}.dia{margin:26px 0 0}
.assina{display:grid;grid-template-columns:1fr 1fr;gap:34px;margin-top:84px;text-align:center}.assina div{border-top:.8pt solid #1c1c1c;padding-top:5px}.assina b,.assina span{display:block}.assina span{font-size:8.8pt;color:#3a3a3a}`;

/** Os meses em texto, pra colar numa conversa ou numa planilha (uma linha por mês). */
export function textoDoFaturamento(d, { entradas = false } = {}) {
  const linha = (r, a, b) => r + ': ' + (a == null ? 'sem informação' : reais(a)) + (entradas && b != null ? ' (entradas: ' + reais(b) + ')' : '');
  return ['Faturamento de ' + String(d.empresa.nome_principal || '').trim() + ', de ' + rotulo(d.de) + ' a ' + rotulo(d.ate),
    ...linhasDosMeses(d).map(m => (m.fora ? faixaCurta(m) + ': ' + FORA[m.fora] : linha(rotulo(m.ym), m.receita, m.entradas))),
    linha('Total', d.total.receita, d.total.entradas), d.quantos > 1 ? 'Média mensal: ' + reais(d.media) : ''].filter(Boolean).join('\n');
}
