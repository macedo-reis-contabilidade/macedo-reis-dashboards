// =====================================================================
// MACEDO & REIS — Os PDFs da Receita viram lista (22/12/2026)
// O relatório de situação fiscal e o do Cadin, lidos do próprio PDF: cada débito com o tributo, o período, o vencimento e o
// valor, os processos fiscais (o valor vem do Cadin, que o relatório de situação fiscal não traz), os parcelamentos com
// parcela em atraso, as inscrições na dívida ativa, o que vence nos próximos dias e a declaração que falta. O caso de
// 22/12/2026: uma empresa de fora da carteira, os dois PDFs à mão, "do que seriam os débitos, de acordo com o código da
// receita", "liste de forma objetiva e organizada" e "um relatório só, que eu mandaria pra empresa".
// Puro e sem import nenhum: a tela (Fiscal › Regularizações, por assets/js/situacao-janela.js) entrega as linhas do PDF,
// que não saem do navegador. O que a leitura não reconhece vai em `sobras` e em `outras`, nunca some calado (a regra 2f).
// Os sócios, os CPFs e o endereço do relatório não entram no que a lerSituacao devolve. O quadro de sócios tem a leitura dele,
// a lerQuadro (23/12/2026), que só a função debitos-receita usa: pra saber quem tem outra empresa como sócia e pra completar
// os sócios que faltam no cadastro.
// A função debitos-receita lê com ele, todo mês, o relatório que a ponte guarda no Drive: ela importa este arquivo num commit
// fixado. Mudou aqui? Troque o commit no index.ts dela e reimplante (tests/debitos-receita.test.mjs avisa).
// Testes: tests/situacao-pdf.test.mjs (relatórios inventados, no formato dos de verdade).
// =====================================================================

const texto = v => String(v == null ? '' : v).replace(/\s+/g, ' ').trim();
const semAcento = v => texto(v).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const digitos = v => String(v == null ? '' : v).replace(/\D/g, '');
const dois = n => String(n).padStart(2, '0');
const valorDe = s => Number(String(s).replace(/\./g, '').replace(',', '.'));
const isoDe = s => { const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(texto(s)); return m ? m[3] + '-' + m[2] + '-' + m[1] : null; };
export const brDe = iso => (/^\d{4}-\d{2}-\d{2}$/.test(String(iso || '')) ? iso.split('-').reverse().join('/') : '');
export const emLista = xs => (xs.length <= 1 ? (xs[0] || '') : xs.slice(0, -1).join(', ') + ' e ' + xs[xs.length - 1]);
/** A soma em centavos inteiros; o que não tem valor não entra. */
export const somar = xs => Math.round((xs || []).reduce((a, v) => a + (v == null ? 0 : Math.round(v * 100)), 0)) / 100;

// ---------------------------------------------------------------------
// Do PDF às linhas
// ---------------------------------------------------------------------
/** As linhas de uma página, na ordem da leitura, com dois espaços onde há buraco entre as colunas. `giro` é a matriz da
 *  página (viewport.transform do pdf.js): o relatório de situação fiscal vem deitado, e sem ela as colunas se misturam. */
export function linhasDaPagina(itens, giro) {
  const [a, b, c, d, e, f] = giro;
  const pos = (itens || []).filter(i => i && i.str && i.str.trim()).map(i => {
    const x = i.transform[4], y = i.transform[5];
    return { x: a * x + c * y + e, y: b * x + d * y + f, w: i.width || 0, s: i.str };
  }).sort((p, q) => p.y - q.y || p.x - q.x);
  const linhas = [];
  for (const i of pos) { const l = linhas[linhas.length - 1]; if (l && Math.abs(l.y - i.y) <= 2) l.itens.push(i); else linhas.push({ y: i.y, itens: [i] }); }
  return linhas.map(l => {
    let s = '', fim = null;
    for (const i of l.itens.sort((p, q) => p.x - q.x)) { if (fim != null) s += i.x - fim > 6 ? '  ' : i.x - fim > 0.8 ? ' ' : ''; s += i.s; fim = i.x + i.w; }
    return s;
  });
}

/** As linhas do PDF inteiro, pelo pdf.js que a tela carregou. */
export async function linhasDoPdf(pdfjsLib, bytes) {
  const doc = await pdfjsLib.getDocument({ data: bytes }).promise, linhas = [];
  for (let n = 1; n <= doc.numPages; n++) {
    const pagina = await doc.getPage(n);
    linhas.push(...linhasDaPagina((await pagina.getTextContent()).items, pagina.getViewport({ scale: 1 }).transform));
  }
  return linhas;
}

/** Que relatório é: 'situacao', 'cadin' ou null (outro PDF). */
export function qualRelatorio(linhas) {
  const t = (linhas || []).slice(0, 80).map(semAcento).join('\n');
  if (/relatorio de inclusao no cadin/.test(t)) return 'cadin';
  return /informacoes de apoio para emissao de certidao|diagnostico fiscal na receita/.test(t) ? 'situacao' : null;
}

// ---------------------------------------------------------------------
// O período de apuração: { t: 'mes'|'trimestre'|'dia'|'ano'|'decimo'|'texto', k }  ('2025-05', '2025-T2', '2023-03-15', '2023'; o
// 13º salário, com o ano: o INSS dele vem no relatório com o período só do ano)
// ---------------------------------------------------------------------
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const MES3 = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
export function periodoDe(pa) {
  const t = semAcento(pa).replace(/\s*\/\s*/g, '/');
  let m;
  if ((m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(t))) return { t: 'dia', k: m[3] + '-' + m[2] + '-' + m[1] };
  if ((m = /^(0[1-9]|1[0-2])\/(\d{4})$/.exec(t))) return { t: 'mes', k: m[2] + '-' + m[1] };
  if ((m = /^([1-4])[ºo°]?\s*trim(?:estre)?\.?\/?\s*(\d{4})$/.exec(t))) return { t: 'trimestre', k: m[2] + '-T' + m[1] };
  if ((m = /^(?:(\d{1,2})\/)?([a-z]{3,9})\/(\d{4})$/.exec(t))) {
    const n = MES3.indexOf(m[2].slice(0, 3)) + 1;
    if (n) return m[1] ? { t: 'dia', k: m[3] + '-' + dois(n) + '-' + dois(m[1]) } : { t: 'mes', k: m[3] + '-' + dois(n) };
  }
  if ((m = /^(\d{4})$/.exec(t))) return { t: 'ano', k: m[1] };
  return { t: 'texto', k: texto(pa) };
}

const RE_MES = /^\d{4}-(0[1-9]|1[0-2])$/;
/** Os meses 'AAAA-MM' como a equipe escreve nas linhas dos casos: "04 a 12/2025; 01 a 06 e 10/2026". */
export function mesesPorAno(meses) {
  const anos = new Map();
  for (const c of [...new Set(meses || [])].filter(c => RE_MES.test(String(c))).sort()) {
    const a = c.slice(0, 4); if (!anos.has(a)) anos.set(a, []);
    anos.get(a).push(+c.slice(5, 7));
  }
  return [...anos].map(([ano, ms]) => emLista(faixas(ms, (de, ate) => dois(de) + ' a ' + dois(ate), dois)) + '/' + ano).join('; ');
}
// os números seguidos viram faixa a partir de três; dois seguidos ficam um ao lado do outro
function faixas(ns, faixa, um) {
  const out = [];
  for (let i = 0; i < ns.length;) {
    let j = i; while (j + 1 < ns.length && ns[j + 1] === ns[j] + 1) j++;
    if (j - i >= 2) out.push(faixa(ns[i], ns[j])); else for (let k = i; k <= j; k++) out.push(um(ns[k]));
    i = j + 1;
  }
  return out;
}

const porTipo = pas => { const m = { mes: [], trimestre: [], dia: [], decimo: [], ano: [], texto: [] }; for (const p of pas) if (!m[p.t].includes(p.k)) m[p.t].push(p.k); for (const k in m) m[k].sort(); return m; };
const anosDe = ks => [...ks.reduce((m, k) => { const [a, n] = k.split('-T'); if (!m.has(a)) m.set(a, []); m.get(a).push(+n); return m; }, new Map())];
/** Os períodos como a equipe escreve: "05 a 07/2025; 2º trim./2025". */
export function periodosCurtos(pas) {
  const p = porTipo(pas);
  return [mesesPorAno(p.mes), anosDe(p.trimestre).map(([a, ns]) => emLista(faixas(ns, (de, ate) => de + 'º a ' + ate + 'º', n => n + 'º')) + ' trim./' + a).join('; '),
    mesesPorAno(p.dia.map(d => d.slice(0, 7))), p.decimo.map(a => '13º/' + a).join(', '), p.ano.join(', '), p.texto.join(', ')].filter(Boolean).join('; ');
}
/** O período de um débito só, na linha da tabela: "05/2025", "2º trim./2025", "15/03/2023". */
export const periodoEscrito = pa => (!pa ? '' : pa.t === 'dia' ? brDe(pa.k) : pa.t === 'mes' ? pa.k.slice(5) + '/' + pa.k.slice(0, 4) : pa.t === 'trimestre' ? pa.k.slice(6) + 'º trim./' + pa.k.slice(0, 4) : pa.t === 'decimo' ? '13º/' + pa.k : pa.k);
/** Os períodos por extenso, pro texto: "maio a julho de 2025", "1º e 2º trimestres de 2026", "outubro de 2025 a julho de
 *  2026"; com `prep`, cada pedaço com a preposição dele ("de maio a julho de 2025; do 2º trimestre de 2025"). */
export function periodosPorExtenso(pas, prep = false) {
  const de = t => (t && prep ? 'de ' + t : t), p = porTipo(pas), n = c => +c.slice(0, 4) * 12 + +c.slice(5, 7) - 1, nome = i => MESES[i % 12], ano = i => Math.floor(i / 12);
  const seguidos = []; for (const i of [...new Set([...p.mes, ...p.dia.map(d => d.slice(0, 7))].map(n))].sort((a, b) => a - b)) { const u = seguidos[seguidos.length - 1]; if (u && i === u[1] + 1) u[1] = i; else seguidos.push([i, i]); }
  const blocos = [];   // os trechos dentro de um ano se juntam no "de AAAA" do fim; o que atravessa o ano fica por extenso
  for (const [i, f] of seguidos) {
    if (ano(i) !== ano(f)) { blocos.push({ t: nome(i) + ' de ' + ano(i) + ' a ' + nome(f) + ' de ' + ano(f) }); continue; }
    const u = blocos[blocos.length - 1], t = i === f ? [nome(i)] : f === i + 1 ? [nome(i), nome(f)] : [nome(i) + ' a ' + nome(f)];
    if (u && u.ano === ano(i)) u.xs.push(...t); else blocos.push({ ano: ano(i), xs: t });
  }
  const meses = emLista(blocos.map(b => b.t || emLista(b.xs) + ' de ' + b.ano));
  const trims = anosDe(p.trimestre).map(([a, ns]) => (prep ? (ns.length > 1 ? 'dos ' : 'do ') : '') + emLista(faixas(ns, (i, f) => i + 'º ao ' + f + 'º', x => x + 'º')) + (ns.length > 1 ? ' trimestres de ' : ' trimestre de ') + a);
  const decimo = p.decimo.length ? (prep ? 'do ' : '') + '13º salário de ' + emLista(p.decimo) : '';
  return [de(meses), emLista(trims), decimo, de(emLista(p.ano)), de(emLista(p.texto))].filter(Boolean).join('; ');
}

// ---------------------------------------------------------------------
// O tributo de cada código. O relatório de situação fiscal traz a sigla ao lado do código (CP-SEGUR., COFINS, MAED…), e ela
// decide a família; o do Cadin traz só o código. Os nomes são os da própria Receita (a descrição que vem nos pagamentos),
// em palavras curtas; código fora da lista sai pela sigla, e sem ela, pelo número
// ---------------------------------------------------------------------
const CODIGOS = {
  1082: ['inss', 'INSS descontado dos empregados', 'Empregados'], 1099: ['inss', 'INSS descontado do pró-labore e dos autônomos', 'Pró-labore e autônomos'],
  1138: ['inss', 'INSS da empresa, sobre a folha', 'Empresa (folha)'], '1138-04': ['inss', 'INSS da empresa, sobre o pró-labore e os autônomos', 'Empresa (pró-labore)'],
  1141: ['inss', 'INSS, adicional do risco de acidente do trabalho', 'Adicional do risco de acidente'], 1646: ['inss', 'INSS, risco de acidente do trabalho (RAT)', 'Risco de acidente (RAT)'],
  1162: ['inss', 'INSS retido na nota de serviço', 'Retenção na nota'], 1656: ['inss', 'INSS sobre a venda da produção rural', 'Produção rural'], 1657: ['inss', 'INSS sobre a venda da produção rural', 'Produção rural'],
  1170: ['inss', 'Salário-educação, sobre a folha', 'Salário-educação'], 1176: ['inss', 'Incra, sobre a folha', 'Incra'], 1191: ['inss', 'Senac, sobre a folha', 'Senac'], 1196: ['inss', 'Sesc, sobre a folha', 'Sesc'], 1200: ['inss', 'Sebrae, sobre a folha', 'Sebrae'], 1213: ['inss', 'Senar', 'Senar'],
  2172: ['cofins', 'Cofins'], 5856: ['cofins', 'Cofins não cumulativa'], 8109: ['pis', 'PIS'], 6912: ['pis', 'PIS não cumulativo'],
  2089: ['irpj', 'IRPJ, Lucro Presumido'], 2372: ['csll', 'CSLL, Lucro Presumido'],
  561: ['irrf', 'IRRF dos salários'], 1708: ['irrf', 'IRRF de serviço de pessoa jurídica'], 3208: ['irrf', 'IRRF de aluguel'], 8045: ['irrf', 'IRRF de outros rendimentos'],
  5952: ['retidos', 'PIS, Cofins e CSLL retidos na nota'], 5960: ['retidos', 'Cofins retida na nota'], 5979: ['retidos', 'PIS retido na nota'], 5987: ['retidos', 'CSLL retida na nota'],
  1345: ['multa', 'DCTF'], 1506: ['multa', 'DASN-SIMEI'], 2203: ['multa', 'EFD-Contribuições'], 4406: ['multa', 'PGDAS-D'], 5440: ['multa', 'DCTFWeb'],
};
const NOMES = { simples: 'Simples Nacional', inss: 'INSS', cofins: 'Cofins', pis: 'PIS', irpj: 'IRPJ', csll: 'CSLL', irrf: 'IRRF', retidos: 'PIS, Cofins e CSLL retidos', multa: 'Multa por atraso na entrega' };
const POR_SIGLA = [[/^cp-/, 'inss'], [/simples|simei|^das\b/, 'simples'], [/^maed|^multa/, 'multa'], [/^cofins/, 'cofins'], [/^pis/, 'pis'], [/^irpj/, 'irpj'], [/^csll/, 'csll'], [/^irrf/, 'irrf']];
const DO_INSS = [[/^cp-segur/, 'INSS descontado do segurado', 'Segurados'], [/^cp-patronal/, 'INSS da empresa', 'Empresa'], [/^cp-terceiros/, 'Outras entidades, sobre a folha', 'Outras entidades']];
const DA_MULTA = [[/dctfweb/, 'DCTFWeb'], [/dctf/, 'DCTF'], [/efd/, 'EFD-Contribuições'], [/pgdas/, 'PGDAS-D'], [/simei/, 'DASN-SIMEI'], [/ecf/, 'ECF'], [/ecd/, 'ECD'], [/gfip/, 'GFIP'], [/defis/, 'DEFIS']];
const COM_ARTIGO = { 'PGDAS-D': 'do PGDAS-D' };   // as outras declarações são femininas

/** O tributo de um débito: { familia, nome, inteiro, curto } — o nome da família ("INSS"), o do código inteiro ("INSS
 *  descontado dos empregados") e o curto, pra linha que já vem embaixo do nome da família ("Empregados"). Na multa, o curto
 *  é a declaração que atrasou. */
export function tributoDe({ codigo, sigla }) {
  const c = String(codigo || ''), tab = CODIGOS[c] || CODIGOS[Number(c.slice(0, 4))], s = semAcento(sigla);
  const familia = (s && (POR_SIGLA.find(([re]) => re.test(s)) || [])[1]) || (tab && tab[0]) || 'outro', vale = tab && tab[0] === familia ? tab : null;
  if (familia === 'multa') {
    const decl = (vale && vale[1]) || (DA_MULTA.find(([re]) => re.test(s)) || [])[1] || '', nome = NOMES.multa + (decl ? ' ' + (COM_ARTIGO[decl] || 'da ' + decl) : ' de declaração');
    return { familia: 'multa:' + (decl || s), nome, inteiro: nome, curto: decl || nome };
  }
  if (familia === 'outro') { const nome = texto(sigla) || (c ? 'Receita código ' + c.slice(0, 4) : 'Débito sem o código'); return { familia: 'outro:' + semAcento(nome), nome, inteiro: nome, curto: nome }; }
  const [, inteiro, curto] = vale || (familia === 'inss' && DO_INSS.find(([re]) => re.test(s))) || ['', NOMES[familia]];
  return { familia, nome: NOMES[familia], inteiro, curto: curto || inteiro };
}
const ehMulta = f => f.startsWith('multa:');

/** Os débitos juntos por tributo, o que pesa mais primeiro e as multas no fim: [{ familia, nome, partes, valor, debitos,
 *  pas, vencimentos }] — `partes`, do INSS: "empregados, empresa e outras entidades". */
export function porTributo(debitos) {
  const m = new Map();
  for (const d of debitos || []) {
    const t = tributoDe(d); if (!m.has(t.familia)) m.set(t.familia, { familia: t.familia, nome: t.nome, debitos: [] });
    m.get(t.familia).debitos.push({ ...d, tributo: t.inteiro, curto: t.curto });
  }
  return [...m.values()].map(g => ({ ...g, valor: somar(g.debitos.map(d => d.valor)), pas: g.debitos.map(d => d.pa).filter(Boolean), vencimentos: [...new Set(g.debitos.map(d => d.vencimento).filter(Boolean))].sort(),
    partes: g.familia === 'inss' ? partesDoInss(g.debitos) : '' }))
    .sort((a, b) => (Number(ehMulta(a.familia)) - Number(ehMulta(b.familia))) || (b.valor - a.valor) || a.nome.localeCompare(b.nome, 'pt-BR'));
}
// "empregados, empresa e outras entidades": as partes do INSS que aparecem, sem repetir
function partesDoInss(debitos) {
  const tem = n => debitos.some(d => n.includes(Number(String(d.codigo).slice(0, 4))) || false), sigla = re => debitos.some(d => re.test(semAcento(d.sigla)));
  const rural = tem([1656, 1657]);
  return emLista([(tem([1082]) || (sigla(/^cp-segur/) && !tem([1099]))) && 'empregados', tem([1099]) && 'pró-labore e autônomos', (tem([1138, 1646, 1141]) || (sigla(/^cp-patronal/) && !rural)) && 'empresa',
    rural && 'produção rural', (tem([1170, 1176, 1191, 1196, 1200]) || sigla(/^cp-terceiros/)) && 'outras entidades', tem([1162]) && 'retenção na nota'].filter(Boolean));
}

// ---------------------------------------------------------------------
// O relatório de situação fiscal
// ---------------------------------------------------------------------
const D = '(\\d{2}\\/\\d{2}\\/\\d{4})', V = '(-?[\\d.]*\\d,\\d{2})';
// o código vem na frente ("8109-02 - PIS"), menos no Simples ("SIMPLES NAC.")
const RE_DEBITO = new RegExp('^(?:(\\d{4}(?:-\\d{2})?)\\s*-+\\s*)?([^\\d\\s].*?)\\s+(\\d{1,2}[ºo°](?:\\s+[A-Z]{3,6}\\/\\d{4})?|\\d{2}\\/\\d{2}\\/\\d{4}|\\d{2}\\/\\d{4}|\\d{4})\\s+' + D + '\\s+' + V + '\\s+' + V
  + '(?:\\s+' + V + '\\s+' + V + '\\s+' + V + ')?\\s*(.*)$');
const RE_INSCRICAO = new RegExp('^(\\d{2}\\.\\d\\.\\d{2}\\.\\d{6}-\\d{2})\\s+(\\d{4})-+\\s*(.*?)\\s+' + D + '(?:\\s+' + D + ')?\\s+(\\d[\\d.\\/-]{14,24})(?:\\s+(.*))?$');
const CABECALHOS = /^(receita\s+pa\/exerc|processo\s+situacao|inscricao\s+receita|conta$|competencia\s+fpas|divergencia de gfip x gps|parcelamento\s+parcelas)/;
const DOC = '[\\dA-Z]{2}\\.[\\dA-Z]{3}\\.[\\dA-Z]{3}(?:\\/[\\dA-Z]{4}-\\d{2})?|\\d{3}\\.\\d{3}\\.\\d{3}-\\d{2}';

/** O número do processo no jeito da Receita: "10100.100100/2026-10" (o relatório põe um ponto a mais no meio). */
export const processoDe = s => { const d = digitos(s); return d.length === 17 ? d.slice(0, 5) + '.' + d.slice(5, 11) + '/' + d.slice(11, 15) + '-' + d.slice(15) : texto(s); };

export function lerSituacao(linhas) {
  const r = { tipo: 'situacao', nome: '', documento: null, raiz: null, emitido: null, hora: null, simples: [], certidao: null, debitos: [], suspensos: [], processos: [], parcelamentos: [],
    inscricoes: [], declaracoes: [], divergencias: [], cadastro: [], outras: [], sobras: [], inteiro: false };
  let orgao = 'Receita Federal', sec = { tipo: 'topo' }, u = null, resto = [], opcao = null;
  const sobra = l => r.sobras.push((sec.titulo ? sec.titulo + ': ' : '') + texto(l));
  for (const bruta of linhas || []) {
    const l = String(bruta == null ? '' : bruta).trim(), k = semAcento(l);
    if (!k) continue;
    let m;
    // o cabeçalho de cada página, com o dia e a hora do relatório, o CNPJ (só a raiz) e o nome
    if ((m = new RegExp('^procuradoria-geral da fazenda nacional\\s+' + D + '\\s+(\\d{2}:\\d{2})').exec(k))) { r.emitido = isoDe(m[1]); r.hora = m[2]; continue; }
    if (/^(ministerio d|secretaria especial da receita|procuradoria-geral da fazenda nacional$|informacoes de apoio|pagina:? \d)/.test(k)) continue;
    if ((m = new RegExp('^(?:CNPJ|CPF):\\s*(' + DOC + ')\\s+-\\s+(.+)$').exec(l)) && (!r.raiz || m[1].replace(/[^\dA-Z]/g, '').startsWith(r.raiz))) {
      const doc = m[1].replace(/[^\dA-Z]/g, '');
      if (!r.raiz) { r.raiz = doc.slice(0, doc.length === 11 ? 11 : 8); r.nome = texto(m[2]); if (doc.length !== 8) r.documento = doc; }
      continue;
    }
    // o título de uma parte: a linha com o traço embaixo
    if (/_{4,}/.test(l)) {
      const titulo = texto(l.replace(/_+/g, ' ')), t = semAcento(titulo);
      u = null;
      if (!t) { sec = { tipo: 'fim' }; continue; }
      if (/diagnostico fiscal na/.test(t)) { orgao = /procuradoria/.test(t) ? 'PGFN' : 'Receita Federal'; sec = { tipo: 'cabecalho' }; continue; }
      const sistema = (/\(([^()]{1,40})\)\s*\**$/.exec(titulo) || [])[1] || '', suspensa = /exigibilidade suspensa/.test(t);
      sec = { titulo, orgao, sistema, suspensa, tipo: /dados cadastrais/.test(t) ? 'dados' : /^socios/.test(t) ? 'socios' : /^certidao/.test(t) ? 'certidao' : /omissao/.test(t) ? 'omissao'
        : /divergencia/.test(t) ? 'divergencia' : /inscricao/.test(t) ? 'inscricao' : /parcelamento/.test(t) ? 'parcelamento' : /processo/.test(t) ? 'processo' : /debito/.test(t) ? 'debito'
          : /cadastral/.test(t) ? 'cadastral' : 'outra' };
      if (sec.tipo === 'omissao') { u = { declaracao: texto(titulo.replace(/^.*?omiss[aã]o\s+(de\s+)?/i, '').replace(/\*+$/, '')).replace(/^EFD-CONTRIB$/i, 'EFD-Contribuições'), meses: [], anos: [] }; r.declaracoes.push(u); }
      if (sec.tipo === 'outra') { u = { titulo: texto(titulo.replace(/^pend[eê]ncia\s*[-–—]\s*/i, '')), orgao, suspensa, linhas: [] }; r.outras.push(u); }
      continue;
    }
    if (/^final do relatorio/.test(k)) { r.inteiro = true; continue; }
    if (sec.tipo === 'topo') { if (r.nome && !/:/.test(l)) { resto.push(texto(l)); r.nome += ' ' + texto(l); } continue; }   // o nome comprido, em duas linhas
    if (resto.includes(texto(l))) continue;                                                                                  // e repetido nas outras páginas
    if (sec.tipo === 'socios' || sec.tipo === 'fim' || sec.tipo === 'cabecalho') continue;
    if (sec.tipo === 'dados') {
      if ((m = new RegExp('^CNPJ:\\s*(' + DOC + ')$').exec(l))) r.documento = m[1].replace(/[^\dA-Z]/g, '');
      else if (/^opcao pelo simples/.test(k)) opcao = 'simples'; else if (/^opcao pel[oa] sim[eé]i/.test(k)) opcao = 'simei';
      else if (opcao === 'simples' && (m = new RegExp('^' + D + '(?:\\s+' + D + ')?$').exec(l))) r.simples.push({ de: isoDe(m[1]), ate: m[2] ? isoDe(m[2]) : null });
      continue;
    }
    if (new RegExp('^(?:CNPJ|CPF|CEI|CAEPF|CNO)(?:\\/CEI)?:\\s*(?:' + DOC + '|[\\d.\\/-]+)$').test(l) || CABECALHOS.test(k)) continue;
    if (sec.tipo === 'certidao') {
      if ((m = new RegExp('^(Certid[aã]o.+?):.*?Emiss[aã]o:\\s*' + D + '\\s+Data de Validade:\\s*' + D, 'i').exec(l))) r.certidao = { nome: texto(m[1]), emissao: isoDe(m[2]), validade: isoDe(m[3]) };
      continue;
    }
    if (sec.tipo === 'debito') {
      if ((m = RE_DEBITO.exec(l))) {
        u = { codigo: m[1] || '', sigla: texto(m[2]), pa: periodoDe(m[3]), paEscrito: texto(m[3]), vencimento: isoDe(m[4]), original: valorDe(m[5]), saldo: valorDe(m[6]), multa: m[7] ? valorDe(m[7]) : null,
          juros: m[8] ? valorDe(m[8]) : null, valor: valorDe(m[9] || m[6]), situacao: texto(m[10]) };
        if (u.pa.t === 'ano' && /^cp-/.test(semAcento(u.sigla))) u.pa = { t: 'decimo', k: u.pa.k };
        (sec.suspensa ? r.suspensos : r.debitos).push(u);
      } else if (u && /^(trim|sem|quad|dec|quinz|anual)[a-z.]*\/?\s*\d{4}$/.test(k)) { u.paEscrito += ' ' + texto(l); u.pa = periodoDe(u.paEscrito); }
      else if (u && (m = /^Situa[çc][ãa]o:\s*(.+)$/i.exec(l))) u.situacao = texto(m[1]);
      else if (!(u && /^notificacao/.test(k))) sobra(l);
      continue;
    }
    if (sec.tipo === 'processo') {
      if ((m = /^(\d[\d.\/-]{14,24})\s+(.+?)(?:\s{2,}(.*))?$/.exec(l)) && digitos(m[1]).length === 17) r.processos.push({ numero: processoDe(m[1]), situacao: texto(m[2]), onde: texto(m[3]), suspenso: sec.suspensa });
      else sobra(l);
      continue;
    }
    if (sec.tipo === 'parcelamento') {
      const novo = p => { u = { orgao, sistema: sec.sistema, suspenso: sec.suspensa, numero: '', nome: '', modalidade: '', emAtraso: null, valor: null, ...p }; r.parcelamentos.push(u); };
      if ((m = /^Parcelamento:\s*(\S+)(.*)$/i.exec(l))) {
        const a = /Parcelas em Atraso:\s*(\d+)/i.exec(m[2]), v = new RegExp('Valor em Atraso:\\s*' + V, 'i').exec(m[2]);
        novo({ numero: m[1], emAtraso: a ? +a[1] : null, valor: v ? valorDe(v[1]) : null });
      } else if (/em parcelamento/.test(k)) {
        const a = /parcelas em atraso\s*:?\s*(\d+)?/.exec(k);
        novo({ nome: texto(l.replace(/\s+-\s+EM PARCELAMENTO.*$/i, '')), emAtraso: a && a[1] ? +a[1] : null, espera: !!a && !a[1] });
      } else if (u && u.espera && /^\d{1,3}$/.test(k)) { u.emAtraso = +k; u.espera = false; }
      else if ((m = /^(\d{6,12})\s+(\D.*)$/.exec(l))) novo({ numero: m[1], nome: texto(m[2]) });
      else if (u && (m = /^Modalidade:\s*(.+)$/i.exec(l))) u.modalidade = texto(m[1]);
      else if (u && /[a-z]/.test(k) && !/\d,\d{2}/.test(k)) { if (u.modalidade) u.modalidade += ' ' + texto(l); else u.nome = texto(u.nome + ' ' + l); }
      else sobra(l);
      continue;
    }
    if (sec.tipo === 'inscricao') {
      if ((m = RE_INSCRICAO.exec(l))) { u = { numero: m[1], codigo: m[2], receita: texto(m[3]), inscrita: isoDe(m[4]), ajuizada: m[5] ? isoDe(m[5]) : null, processo: processoDe(m[6]), situacao: '', sistema: sec.sistema, suspensa: sec.suspensa }; r.inscricoes.push(u); }
      else if ((m = /^Inscri[çc][ãa]o:\s*([\d.\/-]+)\s+Situa[çc][ãa]o:\s*(?:\d+\s*-\s*)?(.+)$/i.exec(l))) { u = null; r.inscricoes.push({ numero: m[1], codigo: '', receita: '', inscrita: null, ajuizada: null, processo: '', situacao: texto(m[2]), sistema: sec.sistema, suspensa: sec.suspensa }); }
      else if (u && !u.situacao && (m = /^Situa[çc][ãa]o:\s*(.+)$/i.exec(l))) u.situacao = texto(m[1]);
      else if (u && !u.situacao && /^[a-z .\-\/()]+$/.test(k)) u.receita = texto(u.receita + ' ' + l);
      else sobra(l);
      continue;
    }
    if (sec.tipo === 'omissao') {
      let achou = false;
      for (const x of k.matchAll(/(\d{4})\s*-\s*((?:(?:jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez|13)[ºo]?\s*)+)/g)) { achou = true; for (const n of x[2].trim().split(/\s+/)) u.meses.push(x[1] + '-' + (/^13/.test(n) ? '13' : dois(MES3.indexOf(n.slice(0, 3)) + 1))); }
      if (!achou) for (const x of k.replace(/\([^)]*\)|cnpj\/cei:\s*\S+|cnpj:\s*\S+/g, ' ').matchAll(/\b(20\d{2}|19\d{2})\b/g)) { achou = true; u.anos.push(x[1]); }
      if (!achou && !/^\*/.test(k)) sobra(l);
      continue;
    }
    if (sec.tipo === 'divergencia') {
      if ((m = new RegExp('^(?:(\\d{2}\\/\\d{4})\\s+)?(\\d{3})\\s+([A-Z]{2,4})\\s+(.+?)\\s+' + V + '$').exec(l)) && (m[1] || u)) { u = { competencia: m[1] ? periodoDe(m[1]) : u.competencia, rubrica: texto(m[4]), valor: valorDe(m[5]) }; r.divergencias.push(u); }
      else sobra(l);
      continue;
    }
    if (sec.tipo === 'cadastral') { r.cadastro.push(texto(l)); continue; }
    if (u && u.linhas) u.linhas.push(texto(l));   // a parte que a leitura não conhece vai inteira
  }
  r.nome = texto(r.nome);
  return r;
}

// ---------------------------------------------------------------------
// O quadro de sócios e administradores do relatório de situação fiscal (23/12/2026): { obrigatorio, socios: [{ documento,
// nome, qualificacao, situacao, participacao }], responsavel: { documento, nome }, sobras }. O empresário individual e a
// associação não têm quadro (obrigatorio: false), e o responsável pela empresa na Receita é quem responde por ela (no
// individual, o dono). A linha que a leitura não reconhece conta em `sobras`, nunca some calada.
// ---------------------------------------------------------------------
const RE_DOC_NA_FRENTE = new RegExp('^(' + DOC + ')\\s+(\\S.*)$');
const SITUACAO_DO_DOC = /^(regular|suspens[ao]|cancelad[ao]|pendente de regularizacao|ativa|inapta|baixada|nul[ao]|titular falecido)$/;
const QUALIFICACAO_NO_FIM = /^(.+)\s+(s[óo]ci[oa]\b.*|administrador.*|titular\b.*|diretor.*|presidente.*|conselheiro.*|empres[áa]ri[oa].*|procurador.*|representante\b.*)$/i;
export function lerQuadro(linhas) {
  const r = { obrigatorio: true, socios: [], responsavel: null, sobras: 0 };
  let dentro = false, u = null;
  for (const bruta of linhas || []) {
    const l = String(bruta == null ? '' : bruta).trim(), k = semAcento(l);
    if (!k) continue;
    if (/_{4,}/.test(l)) { dentro = /^socios e admin/.test(semAcento(l.replace(/_+/g, ' '))); u = null; continue; }
    let m;
    if (!r.responsavel && (m = /^Respons[áa]vel:\s*(\d{3}\.\d{3}\.\d{3}-\d{2})\s*-\s*(.+)$/i.exec(l))) { r.responsavel = { documento: digitos(m[1]), nome: texto(m[2]) }; continue; }
    if (!dentro || /^(cpf\/cnpj nome|ministerio d|secretaria especial da receita|procuradoria-geral|informacoes de apoio|pagina:? \d|cnpj:|final do relatorio)/.test(k)) continue;
    if (/quadro societario nao obrigatorio/.test(k)) { r.obrigatorio = false; continue; }
    if ((m = RE_DOC_NA_FRENTE.exec(l))) {
      const c = m[2].split(/\s{2,}/).map(texto).filter(Boolean), pct = [];
      while (c.length && /^\d{1,3},\d{2}%$/.test(c[c.length - 1])) pct.unshift(valorDe(c.pop().replace('%', '')));
      const situacao = c.length > 1 && SITUACAO_DO_DOC.test(semAcento(c[c.length - 1])) ? c.pop() : '';
      let nome = c.shift() || '', qualificacao = c.join(' '), g;
      if (!qualificacao && (g = QUALIFICACAO_NO_FIM.exec(nome))) { nome = g[1]; qualificacao = g[2]; }   // o nome comprido encosta na qualificação
      u = { documento: m[1].replace(/[^\dA-Z]/g, ''), nome: texto(nome), qualificacao: texto(qualificacao), situacao, participacao: pct.length ? pct[0] : null };
      r.socios.push(u);
      continue;
    }
    r.sobras++;
  }
  return r;
}

// ---------------------------------------------------------------------
// O relatório do Cadin: { incluidoEm, itens: [{ lista: 'incluido'|'motivara', processo, parcelamento, codigo, pa,
// vencimento, valor, comunicado }] }
// ---------------------------------------------------------------------
export function lerCadin(linhas) {
  const r = { tipo: 'cadin', nome: '', documento: null, raiz: null, emitido: null, incluidoEm: null, itens: [], sobras: [] };
  let lista = 'incluido';
  for (const bruta of linhas || []) {
    const l = String(bruta == null ? '' : bruta).trim(), k = semAcento(l);
    let m;
    if (!k) continue;
    if ((m = /data de emissao do relatorio.*?(\d{2}\/\d{2}\/\d{4})/.exec(k))) { r.emitido = isoDe(m[1]); continue; }
    if ((m = new RegExp('^(' + DOC + ')\\s+-\\s+(.+)$').exec(l))) { if (!r.raiz) { r.documento = m[1].replace(/[^\dA-Z]/g, ''); r.raiz = r.documento.length === 11 ? r.documento : r.documento.slice(0, 8); r.nome = texto(m[2]); } continue; }
    if ((m = /incluido pela rfb em (\d{2}\/\d{2}\/\d{4})/.exec(k))) { r.incluidoEm = isoDe(m[1]); continue; }
    if (/^motivara a (manutencao|inclusao)/.test(k)) { lista = 'motivara'; continue; }
    if (/^deve ser regularizado/.test(k)) { lista = 'incluido'; continue; }
    const c = l.split(/\s{2,}/).map(texto).filter(Boolean);
    const iv = c.findIndex(x => /^-?[\d.]*\d,\d{2}$/.test(x));
    if (iv < 0) { if (/\d,\d{2}(\s|$)/.test(l) && !/lei|art\./.test(k)) r.sobras.push('Cadin: ' + texto(l)); continue; }
    const antes = c.slice(0, iv), ref = /^([\d.\/-]{8,30})\s*(?:\[(\d)\])?$/.exec(antes[0] || ''), codigo = antes.find(x => /^\d{4}(-\d{2})?$/.test(x)) || null;
    const datas = antes.filter(x => isoDe(x)), pa = antes.find(x => x !== codigo && (!ref || x !== antes[0]) && (/\/\d{4}$/.test(x) && !isoDe(x)));
    const n = ref ? digitos(ref[1]) : '';
    r.itens.push({ lista, processo: ref && (ref[2] === '1' || (!ref[2] && n.length === 17)) ? processoDe(ref[1]) : null, parcelamento: ref && (ref[2] === '2' || ref[2] === '7') ? ref[1] : null,
      outro: ref && !/^[127]$/.test(ref[2] || '1') ? ref[1] : null, codigo, sigla: '', pa: pa ? periodoDe(pa) : null, vencimento: datas.length ? isoDe(datas[datas.length - 1]) : null, valor: valorDe(c[iv]), comunicado: c[iv + 1] ? isoDe(c[iv + 1]) : null });
  }
  return r;
}

// ---------------------------------------------------------------------
// Os dois juntos, em grupos
// ---------------------------------------------------------------------
const semZeros = s => digitos(s).replace(/^0+/, '');
// o Cadin traz o número do parcelamento corrido e sem o zero da frente ("2110000100001234562601"): sai como no outro relatório
const parcelamentoEscrito = s => { const d = digitos(s).padStart(23, '0'); return d.length === 23 && digitos(s).length >= 20 ? d.replace(/^(\d{4})(\d{5})(\d{10})(\d{2})(\d{2})$/, '$1.$2.$3.$4-$5') : texto(s); };
const plural = (n, um, varios) => n + ' ' + (n === 1 ? um : varios);
const DO_PGFN = [[/simples/, 'Simples Nacional'], [/^cofins/, 'Cofins'], [/^pis/, 'PIS'], [/^irpj/, 'IRPJ'], [/^contribuicao social|^csll/, 'CSLL'], [/multa/, 'Multa'], [/segurados/, 'INSS dos segurados'], [/empregador|empresa/, 'INSS da empresa'],
  [/ri\.? ?amb/, 'INSS, risco ambiental'], [/incra/, 'Incra'], [/senac/, 'Senac'], [/sesc$/, 'Sesc'], [/sebrae/, 'Sebrae'], [/sescoop/, 'Sescoop'], [/salario|sal\W*educ/, 'Salário-educação']];
/** O tributo de uma inscrição, em palavras; '' quando o relatório não diz (o sistema DIVIDA). */
export const receitaDaInscricao = i => { const k = semAcento(i.receita).replace(/^[- ]+/, ''); return k ? (DO_PGFN.find(([re]) => re.test(k)) || [])[1] || texto(i.receita).replace(/^[- ]+/, '') : ''; };
const NEGOCIADA = /negociad|parcelad|suspens|garanti/;
/** A situação de uma inscrição, em palavras curtas ("Em cobrança", "Negociada", "A ser ajuizada"). */
export function situacaoDaInscricao(i) {
  const k = semAcento(i.situacao);
  if (/negociad|parcelad/.test(k)) return 'Negociada' + (/\bajuizada/.test(k) ? ', já ajuizada' : '');
  if (/garanti/.test(k)) return 'Com garantia';
  if (/a ser ajuizada|para ajuizamento/.test(k)) return 'A ser ajuizada';
  if (/\bajuizada/.test(k)) return 'Ajuizada';
  if (/a ser cobrada/.test(k)) return 'A ser cobrada';
  if (/em cobranca/.test(k)) return 'Em cobrança';
  if (/^inscricao de credito/.test(k)) return 'Inscrita';
  return texto(i.situacao);
}

export const SEM_TRIBUTO = 'sem o tributo no relatório';
const TERCEIROS = /^(salário-educação|incra|senac|sesc|sebrae|sescoop|senar)/i;
/** As inscrições juntas pelo tributo: [{ nome, partes, itens, numeros }], o maior grupo primeiro. O INSS, que a PGFN inscreve
 *  em pedaços (a empresa, os segurados, cada entidade), é um grupo só, com as partes. */
export function inscricoesPorTributo(inscricoes) {
  const m = new Map();
  for (const i of inscricoes) { const t = receitaDaInscricao(i) || SEM_TRIBUTO, n = /^INSS/.test(t) || TERCEIROS.test(t) ? 'INSS' : t; if (!m.has(n)) m.set(n, { nome: n, itens: [], de: new Set() }); m.get(n).itens.push(i); m.get(n).de.add(t); }
  const partes = de => { const tem = re => [...de].some(x => re.test(x)); return emLista([tem(/^INSS(?! dos seg)/) && 'empresa', tem(/^INSS dos seg/) && 'segurados', tem(TERCEIROS) && 'outras entidades'].filter(Boolean)); };
  return [...m.values()].map(g => ({ nome: g.nome, partes: g.nome === 'INSS' ? partes(g.de) : '', itens: g.itens, numeros: g.itens.map(i => i.numero) })).sort((a, b) => Number(a.nome === SEM_TRIBUTO) - Number(b.nome === SEM_TRIBUTO) || b.itens.length - a.itens.length || a.nome.localeCompare(b.nome, 'pt-BR'));
}
const noMeio = n => (/^(Multa|Salário)/.test(n) ? n[0].toLowerCase() + n.slice(1) : n);

/** O nome do parcelamento em palavras: "Parcelamento simplificado nº …", "Parcelamento do Simples Nacional". */
export function nomeDoParcelamento(p) {
  const k = semAcento(p.nome);
  if (/simples nacional|simei|\bmei\b/.test(k) && !/transacao|convencional/.test(k)) return 'Parcelamento do ' + (/simei|\bmei\b/.test(k) ? 'MEI' : 'Simples Nacional') + (/pert|relp|especial/.test(k) ? ' (' + texto(p.nome).replace(/^.*?(PERT|RELP|ESPECIAL).*$/i, '$1') + ')' : '');
  const nome = /simplificado/.test(k) ? 'Parcelamento simplificado' : /convencional/.test(k) ? 'Parcelamento convencional' : /transacao/.test(k) ? 'Transação por adesão' : texto(p.nome) ? texto(p.nome) : 'Parcelamento';
  return nome + (p.numero ? (p.orgao === 'PGFN' ? ' (conta ' + p.numero + ')' : ' nº ' + p.numero) : '');
}

/** O que os relatórios dizem, junto. Um dos dois basta; os dois têm de ser da mesma empresa (`outraEmpresa`). O valor do
 *  processo e o que ele reúne vêm do Cadin, e o débito que está nos dois conta uma vez só. */
export function juntar({ situacao = null, cadin = null }, hoje) {
  const s = situacao, c = cadin, base = s || c;
  if (!base) return null;
  const outraEmpresa = !!(s && c && s.raiz && c.raiz && s.raiz !== c.raiz);
  const itens = c && !outraEmpresa ? c.itens.map(i => ({ ...i })) : [], emitido = (s && s.emitido) || (c && c.emitido) || hoje;
  const pega = f => { const xs = itens.filter(i => !i.usado && f(i)); xs.forEach(i => { i.usado = true; }); return xs; };
  // os processos do relatório, com o que o Cadin diz de cada um; e os que só o Cadin mostra
  const processos = (s ? s.processos.filter(p => !p.suspenso) : []).map(p => { const xs = pega(i => i.processo === p.numero); return { ...p, debitos: xs, valor: xs.length ? somar(xs.map(i => i.valor)) : null, noCadin: xs.some(i => i.lista === 'incluido') }; });
  for (const n of [...new Set(itens.filter(i => !i.usado && i.processo).map(i => i.processo))]) { const xs = pega(i => i.processo === n); processos.push({ numero: n, situacao: '', onde: '', suspenso: false, debitos: xs, valor: somar(xs.map(i => i.valor)), noCadin: xs.some(i => i.lista === 'incluido'), soCadin: !!s }); }
  processos.sort((a, b) => (b.valor || 0) - (a.valor || 0));
  const parcelamentos = (s ? s.parcelamentos : []).map(p => { const xs = p.numero ? pega(i => i.parcelamento && semZeros(i.parcelamento) === semZeros(p.numero)) : []; return { ...p, noCadin: xs.some(i => i.lista === 'incluido'), comunicado: (xs.find(i => i.lista === 'motivara') || {}).comunicado || null, valor: p.valor != null ? p.valor : xs.length ? somar(xs.map(i => i.valor)) : null }; });
  for (const i of pega(x => x.parcelamento)) parcelamentos.push({ orgao: 'Receita Federal', sistema: '', suspenso: false, numero: parcelamentoEscrito(i.parcelamento), nome: '', modalidade: '', emAtraso: null, valor: i.valor, noCadin: i.lista === 'incluido', comunicado: i.lista === 'motivara' ? i.comunicado : null });
  // o débito do relatório que também está no Cadin (o mesmo código, período e vencimento) só ganha a marca
  const debitos = (s ? s.debitos : []).map(d => { const xs = pega(i => i.codigo && i.codigo.slice(0, 4) === d.codigo.slice(0, 4) && i.pa && i.pa.k === d.pa.k && i.vencimento === d.vencimento); return { ...d, noCadin: xs.some(i => i.lista === 'incluido') }; });
  const soCadin = pega(() => true);
  const suspensos = s ? s.suspensos : [], aVencer = suspensos.filter(d => d.vencimento && d.vencimento >= emitido), parados = suspensos.filter(d => !aVencer.includes(d));
  const inscricoes = s ? s.inscricoes : [], abertas = inscricoes.filter(i => !i.suspensa && !NEGOCIADA.test(semAcento(i.situacao))), negociadas = inscricoes.filter(i => !abertas.includes(i));
  const comPendencia = parcelamentos.filter(p => !p.suspenso), emDia = parcelamentos.filter(p => p.suspenso);
  const daReceita = comPendencia.filter(p => p.orgao !== 'PGFN'), daPgfn = comPendencia.filter(p => p.orgao === 'PGFN');
  const totais = { vencidos: somar(debitos.map(d => d.valor)), processos: somar(processos.map(p => p.valor)), cadin: somar(soCadin.map(i => i.valor)), parcelas: somar(daReceita.map(p => p.valor)) };
  return {
    nome: base.nome, documento: (s && s.documento) || (c && c.documento) || null, raiz: base.raiz, emitido, hora: s ? s.hora : null, outraEmpresa,
    temSituacao: !!s, temCadin: !!c && !outraEmpresa, cadinDe: c && !outraEmpresa ? c.emitido : null, incluidoEm: c && !outraEmpresa ? c.incluidoEm : null, simples: s ? s.simples : [], certidao: s ? s.certidao : null, inteiro: s ? s.inteiro : true,
    debitos, aCaminho: debitos.filter(d => /envio a pfn/.test(semAcento(d.situacao))), processos, soCadin, parcelamentos: daReceita, parcelamentosPgfn: daPgfn, emDia, inscricoes: abertas, negociadas, aVencer, parados,
    declaracoes: s ? s.declaracoes : [], divergencias: s ? s.divergencias : [], cadastro: s ? s.cadastro : [], outras: s ? s.outras : [],
    totais, total: somar(Object.values(totais)), semValor: processos.filter(p => p.valor == null).length + daReceita.filter(p => p.valor == null).length,
    sobras: [...(s ? s.sobras : []), ...(c && !outraEmpresa ? c.sobras : [])],
  };
}

// ---------------------------------------------------------------------
// As linhas do caso de regularização, no jeito das linhas da equipe
// ---------------------------------------------------------------------
const siglas = ds => emLista(porTributo(ds).map(t => (ehMulta(t.familia) ? 'multa' + (t.debitos.length > 1 ? 's' : '') + ' ' + (t.nome.replace(/^Multa por atraso na entrega /, '')) : t.nome)));
const dentro = ds => porTributo(ds).map(t => t.nome + (t.pas.length ? ' ' + periodosCurtos(t.pas) : '') + ': ' + reais(t.valor)).join(' · ');
// "venceu em 30/10/2026", "3 débitos, vencidos de 25/06/2025 a 25/08/2025"
const quandoVenceu = t => { const n = t.debitos.length, v = t.vencimentos; return n === 1 && v.length ? 'venceu em ' + brDe(v[0]) : plural(n, 'débito', 'débitos') + (v.length ? ', vencidos ' + (v.length === 1 ? 'em ' : 'de ') + vence(v) : ''); };
/** [{ chave, orgao, descricao, valor, marcada, dica, detalhe }]: as que são débito vêm marcadas; a que pode não ser, desmarcada.
 *  O `detalhe` é o que há dentro da linha (os tributos do processo, as partes do INSS), só pra tela. */
export function linhasDoCaso(j) {
  if (!j) return [];
  const out = [], por = (chave, orgao, descricao, valor = null, mais = {}) => out.push({ chave, orgao, descricao, valor, marcada: true, dica: '', detalhe: '', ...mais });
  for (const t of porTributo(j.debitos)) por('debito', t.familia === 'simples' ? 'Simples Nacional' : 'Receita Federal', t.nome + (t.pas.length ? ' ref. ' + periodosCurtos(t.pas) : ''), t.valor, { detalhe: [t.partes, quandoVenceu(t)].filter(Boolean).join(' · ') });
  for (const p of j.processos) por('processo', 'Receita Federal', 'Processo fiscal nº ' + p.numero + (p.debitos.length ? ' (' + siglas(p.debitos) + ' ref. ' + periodosCurtos(p.debitos.map(d => d.pa).filter(Boolean)) + ')' : ''), p.valor, p.valor == null ? { dica: 'O relatório não traz o valor do processo: ele está no relatório do Cadin ou no próprio processo.' } : { detalhe: dentro(p.debitos) });
  for (const t of porTributo(j.soCadin)) por('cadin', 'Receita Federal', t.nome + (t.pas.length ? ' ref. ' + periodosCurtos(t.pas) : ''), t.valor, { dica: 'Está só no relatório do Cadin.' });
  for (const p of j.parcelamentos) por('parcelamento', /do Simples|do MEI/.test(nomeDoParcelamento(p)) ? 'Simples Nacional' : 'Receita Federal', nomeDoParcelamento(p) + (p.emAtraso ? ': ' + plural(p.emAtraso, 'parcela', 'parcelas') + ' em atraso' : ' com pendência'), p.valor);
  for (const g of inscricoesPorTributo(j.inscricoes)) por('divida', 'PGFN', 'Dívida ativa' + (g.nome === SEM_TRIBUTO ? '' : ', ' + noMeio(g.nome)) + ': ' + (g.numeros.length <= 4 ? (g.numeros.length === 1 ? 'inscrição nº ' : 'inscrições nº ') + emLista(g.numeros) : g.numeros.length + ' inscrições'), null, { detalhe: g.partes });
  for (const p of j.parcelamentosPgfn) por('parc_pgfn', 'PGFN', nomeDoParcelamento(p) + ' com pendência');
  for (const v of j.divergencias.length ? [j.divergencias] : []) por('divergencia', 'Receita Federal', 'Divergência entre a GFIP e a guia paga ref. ' + periodosCurtos(v.map(x => x.competencia)), somar(v.map(x => x.valor)), { marcada: false, dica: 'Pode ser só um acerto da guia ou da declaração, e o valor vem sem multa e juros: confira antes de pôr no plano do cliente.' });
  for (const d of j.declaracoes) por('declaracao', 'Receita Federal', 'Declaração não entregue: ' + d.declaracao + ' ref. ' + periodosDaDeclaracao(d, periodosCurtos), null, { marcada: false, dica: 'Não é débito, é uma declaração a entregar.' });
  for (const t of j.cadastro) por('cadastro', 'Receita Federal', t, null, { marcada: false, dica: 'Não é débito, é o cadastro da empresa: acerte com o Societário.' });
  for (const o of j.outras.filter(x => !x.suspensa)) por('outra', o.orgao, o.titulo, null, { marcada: false, dica: 'A leitura não conhece esta parte do relatório: veja no PDF.' });
  return out;
}
/** Os meses e os anos de uma declaração que falta, com a função que escreve os períodos. */
export const periodosDaDeclaracao = (d, escrever) => escrever([...d.meses.map(k => (RE_MES.test(k) ? { t: 'mes', k } : { t: 'decimo', k: k.slice(0, 4) })), ...d.anos.map(k => ({ t: 'ano', k }))]);

const negociadasDe = is => { const g = inscricoesPorTributo(is), sem = g.find(x => x.nome === SEM_TRIBUTO), nomes = emLista(g.filter(x => x !== sem).map(x => noMeio(x.nome))); return nomes ? ' (' + nomes + (sem ? ' e ' + sem.itens.length + ' ' + SEM_TRIBUTO : '') + ')' : ''; };
/** O que o relatório também diz e não vira linha do caso, em frases curtas, pra tela. */
export function tambemNoRelatorio(j) {
  const out = [], fim = j.simples.map(x => x.ate).filter(Boolean).sort().pop(), dentroDoSimples = j.simples.find(x => !x.ate);
  if (dentroDoSimples) out.push('No Simples Nacional desde ' + brDe(dentroDoSimples.de) + '.'); else if (fim) out.push('Fora do Simples Nacional desde ' + brDe(fim) + '.');
  if (j.aCaminho.length) out.push((j.aCaminho.length === 1 ? '1 débito está' : j.aCaminho.length + ' débitos estão') + ' a caminho da dívida ativa (em processo de envio à PGFN).');
  if (j.negociadas.length) out.push('Dívida ativa já negociada: ' + plural(j.negociadas.length, 'inscrição', 'inscrições') + negociadasDe(j.negociadas) + '.');
  if (j.emDia.length) out.push('Sem pendência no relatório: ' + emLista(j.emDia.map(nomeDoParcelamento)) + '.');
  if (j.aVencer.length) out.push('A vencer ' + (new Set(j.aVencer.map(d => d.vencimento)).size === 1 ? 'em ' : 'de ') + vence([...new Set(j.aVencer.map(d => d.vencimento))].sort()) + ': ' + dentro(j.aVencer) + '.');
  if (j.parados.length) out.push('Com a exigibilidade suspensa, fora do total: ' + dentro(j.parados) + '.');
  if (j.certidao) out.push('Última certidão: ' + j.certidao.nome.toLowerCase().replace(/^certid[ãa]o /, '') + ', com validade até ' + brDe(j.certidao.validade) + '.');
  return out;
}

// ---------------------------------------------------------------------
// O resumo em texto, pra copiar
// ---------------------------------------------------------------------
export const reais = v => 'R$ ' + (Math.round(v * 100) / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).replace(/\u00a0/g, ' ');
/** O CNPJ, ou só a raiz quando o relatório não traz o resto, com a pontuação. */
export const documentoEscrito = d => { const x = String(d || ''); return x.length === 14 ? x.replace(/^(.{2})(.{3})(.{3})(.{4})(.{2})$/, '$1.$2.$3/$4-$5') : x.length === 11 ? x.replace(/^(.{3})(.{3})(.{3})(.{2})$/, '$1.$2.$3-$4') : x.length === 8 ? x.replace(/^(.{2})(.{3})(.{3})$/, '$1.$2.$3') : x; };
const vence = v => (v.length === 1 ? brDe(v[0]) : v.length ? brDe(v[0]) + ' a ' + brDe(v[v.length - 1]) : '');

/** O que os relatórios dizem, objetivo, na ordem do que pesa. O negrito é o do WhatsApp. */
export function textoDoResumo(j) {
  const L = [], bloco = (titulo, xs) => { if (xs.length) L.push('', '*' + titulo + '*', ...xs.map(x => (Array.isArray(x) ? '   - ' + x[0] : '• ' + x))); };
  const comPeriodo = t => t.nome + (t.pas.length ? ' ' + periodosPorExtenso(t.pas, true) : ''), linha = t => comPeriodo(t) + ': ' + reais(t.valor);
  const porInscricao = is => inscricoesPorTributo(is).map(g => (g.nome === SEM_TRIBUTO ? 'Sem o tributo no relatório' : g.nome) + ': ' + plural(g.itens.length, 'inscrição', 'inscrições'));
  L.push('*' + j.nome + '*' + (j.documento || j.raiz ? ' (' + (String(j.documento || j.raiz).length === 11 ? 'CPF ' : 'CNPJ ') + documentoEscrito(j.documento || j.raiz) + ')' : ''));
  L.push([j.temSituacao && 'Situação fiscal de ' + brDe(j.emitido), j.temCadin && 'Cadin de ' + brDe(j.cadinDe)].filter(Boolean).join(' e '));
  if (j.incluidoEm) L.push('Inscrita no Cadin desde ' + brDe(j.incluidoEm));
  if (j.total) L.push('Em aberto na Receita Federal: *' + reais(j.total) + '*, com multa e juros' + (j.semValor ? ' (só o que tem o valor no relatório)' : ''));
  bloco('Vencido, sem parcelamento' + (j.totais.vencidos ? ': ' + reais(j.totais.vencidos) : ''), porTributo(j.debitos).map(linha));
  bloco('Processos fiscais' + (j.totais.processos ? ': ' + reais(j.totais.processos) : ''), j.processos.flatMap(p => ['nº ' + p.numero + ': ' + (p.valor == null ? 'valor não informado no relatório' : reais(p.valor)), ...porTributo(p.debitos).map(t => [linha(t)])]));
  bloco('Só no Cadin: ' + reais(j.totais.cadin), porTributo(j.soCadin).map(linha));
  bloco('Parcelamentos com pendência', [...j.parcelamentos, ...j.parcelamentosPgfn].map(p => nomeDoParcelamento(p) + (p.orgao === 'PGFN' ? ', na PGFN' : '') + (p.emAtraso ? ': ' + plural(p.emAtraso, 'parcela', 'parcelas') + ' em atraso' : '') + (p.valor != null ? ', ' + reais(p.valor) : '')));
  bloco('Dívida ativa da União (PGFN)', porInscricao(j.inscricoes));
  bloco('Dívida ativa já negociada', porInscricao(j.negociadas));
  bloco('Parcelamentos sem pendência', j.emDia.map(p => nomeDoParcelamento(p) + (p.orgao === 'PGFN' ? ', na PGFN' : '')));
  bloco('Próximos vencimentos', porTributo(j.aVencer).map(t => linha(t) + ', vence em ' + vence(t.vencimentos)));
  bloco('Com a exigibilidade suspensa (fora do total)', porTributo(j.parados).map(linha));
  bloco('Declarações em falta', j.declaracoes.map(d => d.declaracao + ' ' + periodosDaDeclaracao(d, p => periodosPorExtenso(p, true))));
  if (j.divergencias.length) bloco('Divergência entre a GFIP e a guia paga', [periodosPorExtenso(j.divergencias.map(x => x.competencia)).replace(/^./, c => c.toUpperCase()) + ': ' + reais(somar(j.divergencias.map(x => x.valor))) + ', sem multa e juros']);
  bloco('Cadastro', j.cadastro);
  bloco('Outros pontos do relatório', j.outras.map(o => o.titulo));
  if (!L.some(l => l === '')) L.push('', 'O relatório não aponta débito nem pendência.');
  return L.join('\n');
}
