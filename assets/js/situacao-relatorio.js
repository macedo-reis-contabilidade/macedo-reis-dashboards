// =====================================================================
// MACEDO & REIS — O resumo da situação fiscal, no papel (22/12/2026)
// O que os PDFs da Receita dizem (situacao-pdf.js), num relatório só, pra empresa: o quadro do alto, com o que está em
// aberto, e cada ponto com a tabela dele. NEUTRO por padrão, sem o nome, a logo nem as cores do escritório (o pedido do
// Samuel em 22/12/2026: "deixa o relatório mais neutro e sem vincular ao nosso escritório, ele vai precisar confrontar o
// relatório com a contadora atual deles"); com `escritorio`, ganha o cabeçalho da casa. O texto é formal ("para", nunca
// "pra"), e o relatório só organiza: não orienta nem acusa. Nada é inventado: o valor que o relatório da Receita não traz
// sai como "não informado", e a linha que a leitura não reconheceu é dita no fim.
// Puro: a janela (situacao-janela.js) abre o HTML numa aba, com o botão de imprimir ou salvar em PDF.
// Testes: tests/situacao-relatorio.test.mjs.
// =====================================================================
import { brDe, documentoEscrito, emLista, inscricoesPorTributo, nomeDoParcelamento, periodoEscrito, periodosCurtos, periodosDaDeclaracao, periodosPorExtenso, porTributo, receitaDaInscricao, SEM_TRIBUTO, situacaoDaInscricao, somar } from './situacao-pdf.js';

const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = v => (v == null ? '–' : (Math.round(v * 100) / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
const plural = (n, um, varios) => n + ' ' + (n === 1 ? um : varios);
const maisDias = (iso, n) => { const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const porVencimento = (a, b) => String(a.vencimento || '').localeCompare(String(b.vencimento || '')) || String(a.codigo || '').localeCompare(String(b.codigo || ''));
const PRAZO_CADIN = 30;   // Lei 10.522/2002, art. 2º, § 2º, na redação da Lei 14.973/2024

// o que cada declaração é, pra quem não é da área
const O_QUE_E = { GFIP: 'a declaração do FGTS e do INSS da folha', DCTF: 'a declaração dos tributos federais', DCTFWEB: 'a declaração do INSS da folha e das retenções', 'PGDAS-D': 'a declaração mensal do Simples Nacional', DEFIS: 'a declaração anual do Simples Nacional',
  'DASN-SIMEI': 'a declaração anual do MEI', ECF: 'a escrituração do IRPJ e da CSLL', ECD: 'a escrituração contábil digital', 'EFD-CONTRIBUIÇÕES': 'a escrituração do PIS e da Cofins', DIRF: 'a declaração do imposto de renda retido na fonte' };
const nomeDaDeclaracao = d => { const o = O_QUE_E[String(d || '').toUpperCase().trim()]; return d + (o ? ', ' + o : ''); };

// ---------------------------------------------------------------------
// As partes do relatório, em dados: { id, nome, titulo, fonte, quantidade, valor, naReceita, textos, colunas, linhas, total }
// Uma linha é uma lista de células; { grupo: 'texto', valor } é a linha do grupo, com o subtotal
// ---------------------------------------------------------------------
const C = { cod: 'Código', trib: 'Tributo', per: 'Período', ven: 'Vencimento', com: 'Comunicado em', tot: 'Total (R$)' };

// os débitos de uma lista: um por linha, juntos por tributo (o nome do grupo só com mais de um tributo e algum repetido), ou,
// sem o detalhe, uma linha por tributo
function dosDebitos(debitos, detalhado, colunas, semGrupo = false) {
  const grupos = porTributo(debitos);
  if (!detalhado) return { colunas: [C.trib, 'Períodos', 'Débitos', C.tot], linhas: grupos.map(g => [g.nome + (g.partes ? ' (' + g.partes + ')' : ''), periodosCurtos(g.pas), String(g.debitos.length), g.valor]) };
  const celula = { [C.cod]: d => d.codigo || '–', [C.trib]: d => d.tributo, [C.per]: d => periodoEscrito(d.pa) || '–', [C.ven]: d => brDe(d.vencimento) || '–', [C.com]: d => brDe(d.comunicado) || '–', Principal: d => d.saldo, Multa: d => d.multa, Juros: d => d.juros, 'Situação': d => d.situacao || '–', [C.tot]: d => d.valor };
  const comGrupo = !semGrupo && grupos.length > 1 && grupos.some(g => g.debitos.length > 1), linhas = [];
  for (const g of grupos) {
    if (comGrupo) linhas.push({ grupo: g.nome + (g.partes ? ' (' + g.partes + ')' : '') + ', ' + plural(g.debitos.length, 'débito', 'débitos'), valor: g.valor });
    for (const d of [...g.debitos].sort(porVencimento)) linhas.push(colunas.map(c => (c === C.trib && comGrupo ? d.curto : celula[c](d))));
  }
  return { colunas, linhas };
}

export function partesDoRelatorio(j, { detalhado = true } = {}) {
  const dois = j.temSituacao && j.temCadin, A = dois ? 'A' : '', AB = dois ? 'A e B' : '', B = dois ? 'B' : '';
  const out = [], parte = p => out.push({ quantidade: '', valor: null, naReceita: false, textos: [], colunas: [], linhas: [], total: null, ...p, textos: (p.textos || []).filter(Boolean) });

  if (j.debitos.length) {
    const n = j.debitos.length, c = j.debitos.filter(d => d.noCadin).length, e = j.aCaminho.length;
    parte({ id: 'vencidos', nome: 'Débitos vencidos', fonte: c ? AB : A, quantidade: plural(n, 'débito', 'débitos'), valor: j.totais.vencidos, naReceita: true, total: j.totais.vencidos,
      textos: ['Débitos em cobrança na Receita Federal, sem parcelamento.', dois && (!c ? 'Não constam no relatório do Cadin.' : c === n ? 'Constam também no relatório do Cadin.' : plural(c, 'débito consta', 'débitos constam') + ' também no relatório do Cadin.'),
        e && (e === n ? 'Estão' : plural(e, 'débito está', 'débitos estão')) + ' em processo de envio para a dívida ativa da União, na Procuradoria-Geral da Fazenda Nacional (PGFN).'],
      ...dosDebitos(j.debitos, detalhado, [C.cod, C.trib, C.per, C.ven, ...(j.debitos.some(d => d.multa != null) ? ['Principal', 'Multa', 'Juros'] : []), C.tot]) });
  }

  if (j.processos.length) {
    const n = j.processos.reduce((a, p) => a + p.debitos.length, 0), no = j.processos.every(p => p.noCadin), sem = j.processos.filter(p => p.valor == null).length;
    const comunicado = j.processos.some(p => p.debitos.some(d => d.comunicado)), colunas = [C.cod, C.trib, C.per, C.ven, ...(comunicado ? [C.com] : []), C.tot], linhas = [];
    for (const p of j.processos) {
      linhas.push({ grupo: 'Processo ' + p.numero, negrito: true, valor: p.valor, resto: p.debitos.length ? plural(p.debitos.length, 'débito', 'débitos') : p.situacao ? 'situação no relatório: ' + p.situacao.toLowerCase() : '' });
      if (detalhado) linhas.push(...dosDebitos(p.debitos, true, colunas, true).linhas);
      else for (const g of porTributo(p.debitos)) linhas.push(['', g.nome, periodosCurtos(g.pas), '', ...(comunicado ? [''] : []), g.valor]);
    }
    parte({ id: 'processos', nome: 'Débitos em processo fiscal' + (no ? ', inscritos no Cadin' : ''), fonte: n ? AB : A, quantidade: (n ? plural(n, 'débito', 'débitos') + ' em ' : '') + plural(j.processos.length, 'processo', 'processos'), valor: j.totais.processos || null, naReceita: true, total: j.totais.processos || null,
      ...(n ? { colunas, linhas } : { colunas: ['Processo', 'Situação', 'Onde está', C.tot], linhas: j.processos.map(p => [p.numero, emFrase(p.situacao) || '–', emFrase(p.onde) || '–', 'não informado']) }),
      textos: [j.incluidoEm && 'Empresa inscrita no Cadin em ' + brDe(j.incluidoEm) + '.', n > 0 && 'Valores já com multa e juros.', comunicado && '"Comunicado em" é a data em que a Receita Federal registra a comunicação do débito à empresa.',
        sem && (sem === j.processos.length ? 'O relatório de situação fiscal traz só o número do processo: ' : 'De ' + plural(sem, 'processo', 'processos') + ', o relatório traz só o número: ') + 'o valor consta no próprio processo ou no relatório do Cadin.'] });
  }

  if (j.soCadin.length) {
    parte({ id: 'cadin', nome: 'Débitos que constam só no relatório do Cadin', fonte: B, quantidade: plural(j.soCadin.length, 'débito', 'débitos'), valor: j.totais.cadin, naReceita: true, total: j.totais.cadin, textos: ['Valores já com multa e juros.'],
      ...dosDebitos(j.soCadin, detalhado, [C.cod, C.trib, C.per, C.ven, ...(j.soCadin.some(d => d.comunicado) ? [C.com] : []), C.tot]) });
  }

  if (j.parcelamentos.length) {
    const xs = j.parcelamentos, atraso = xs.reduce((a, p) => a + (p.emAtraso || 0), 0), avisado = xs.some(p => p.comunicado), n = xs.length;
    parte({ id: 'parcelamentos', nome: (n === 1 ? 'Parcelamento' : 'Parcelamentos') + ' na Receita Federal', fonte: avisado || xs.some(p => p.noCadin) ? AB : A, quantidade: atraso ? plural(atraso, 'parcela em atraso', 'parcelas em atraso') : plural(n, 'parcelamento', 'parcelamentos') + ' com pendência',
      textos: ['Com pendência no relatório.'],
      valor: j.totais.parcelas || null, naReceita: true, total: n > 1 && j.totais.parcelas ? j.totais.parcelas : null, colunas: ['Parcelamento', 'Parcelas em atraso', ...(avisado ? [C.com, 'Prazo para regularizar'] : []), 'Valor em atraso (R$)'],
      linhas: xs.map(p => [nomeDoParcelamento(p), p.emAtraso == null ? 'não informado' : String(p.emAtraso), ...(avisado ? [brDe(p.comunicado) || '–', p.comunicado ? brDe(maisDias(p.comunicado, PRAZO_CADIN)) : '–'] : []), p.valor == null ? 'não informado' : p.valor]),
      depois: avisado ? 'Prazo de ' + PRAZO_CADIN + ' dias da comunicação (Lei nº 10.522/2002, art. 2º, § 2º). Sem a regularização até lá, as parcelas em atraso também ' + (j.incluidoEm ? 'motivam a permanência no Cadin.' : 'motivam a inclusão no Cadin.') : '' });
  }

  const inscricoes = [...j.inscricoes, ...j.negociadas];
  if (inscricoes.length || j.parcelamentosPgfn.length) {
    const a = j.inscricoes.length, g = j.negociadas.length, ajuizada = inscricoes.some(i => i.ajuizada), pend = j.parcelamentosPgfn, tabela = detalhado || inscricoes.length <= 10;
    parte({ id: 'divida', nome: 'Dívida ativa da União, na PGFN', fonte: A, quantidade: [a && plural(a, 'inscrição em aberto', 'inscrições em aberto'), g && (a ? String(g) + (g === 1 ? ' negociada' : ' negociadas') : plural(g, 'inscrição negociada', 'inscrições negociadas'))].filter(Boolean).join(' e ') || plural(pend.length, 'parcelamento com pendência', 'parcelamentos com pendência'),
      valor: 'não informado', textos: [pend.length && 'O relatório aponta pendência ' + (pend.length === 1 ? 'no ' : 'nestes parcelamentos: ') + emLista(pend.map(p => (pend.length === 1 ? nomeDoParcelamento(p).replace(/^Parcelamento/, 'parcelamento').replace(/^Transação/, 'acordo de transação') : nomeDoParcelamento(p)))) + '.', 'O valor não consta no relatório: a consulta é no portal Regularize, da PGFN.'],
      ...(!inscricoes.length ? {} : tabela
        ? { colunas: ['Inscrição', C.cod, C.trib, 'Inscrita em', ...(ajuizada ? ['Ajuizada em'] : []), 'Processo', 'Situação'], linhas: inscricoes.map(i => [i.numero, i.codigo || '–', emFrase(receitaDaInscricao(i)) || '–', brDe(i.inscrita) || '–', ...(ajuizada ? [brDe(i.ajuizada) || '–'] : []), i.processo || '–', situacaoDaInscricao(i) || '–']) }
        : { colunas: [C.trib, ...(a ? ['Inscrições em aberto'] : []), ...(g ? ['Inscrições negociadas'] : [])], linhas: inscricoesPorTributo(inscricoes).map(x => [x.nome === SEM_TRIBUTO ? 'Tributo não informado' : emFrase(x.nome) + (x.partes ? ' (' + x.partes + ')' : ''), ...(a ? [String(x.itens.filter(i => j.inscricoes.includes(i)).length)] : []), ...(g ? [String(x.itens.filter(i => j.negociadas.includes(i)).length)] : [])]) }) });
  }

  if (j.aVencer.length) {
    const dias = [...new Set(j.aVencer.map(d => d.vencimento))].sort(), v = somar(j.aVencer.map(d => d.valor));
    parte({ id: 'avencer', nome: 'Débitos a vencer' + (dias.length === 1 ? ' em ' + brDe(dias[0]) : ''), fonte: A, quantidade: plural(j.aVencer.length, 'débito', 'débitos'), valor: v, total: v, textos: ['Declarados, dentro do prazo de pagamento.'], ...dosDebitos(j.aVencer, true, [C.cod, C.trib, C.per, C.ven, C.tot]) });
  }
  if (j.parados.length) {
    const v = somar(j.parados.map(d => d.valor));
    parte({ id: 'suspensos', nome: 'Débitos com a exigibilidade suspensa', fonte: A, quantidade: plural(j.parados.length, 'débito', 'débitos'), valor: v, total: v, textos: ['Não estão em cobrança na data do relatório e não entram no total em aberto.'], ...dosDebitos(j.parados, detalhado, [C.cod, C.trib, C.per, C.ven, 'Situação', C.tot]) });
  }
  if (j.emDia.length) parte({ id: 'emdia', nome: (j.emDia.length === 1 ? 'Parcelamento' : 'Parcelamentos') + ' sem pendência no relatório', fonte: A, quantidade: plural(j.emDia.length, 'parcelamento', 'parcelamentos'), textos: j.emDia.map(p => nomeDoParcelamento(p) + (p.orgao === 'PGFN' ? ', na PGFN' : ', na Receita Federal') + '.') });
  if (j.declaracoes.length) parte({ id: 'declaracoes', nome: j.declaracoes.length === 1 && [...j.declaracoes[0].meses, ...j.declaracoes[0].anos].length === 1 ? 'Declaração não entregue' : 'Declarações não entregues', fonte: A, quantidade: emLista(j.declaracoes.map(d => d.declaracao + (d.meses.length + d.anos.length ? ', ' + plural(d.meses.length + d.anos.length, 'período', 'períodos') : ''))),
    textos: j.declaracoes.map(d => nomeDaDeclaracao(d.declaracao) + (d.meses.length + d.anos.length ? ': ' + periodosDaDeclaracao(d, periodosPorExtenso) : '') + '.') });
  if (j.divergencias.length) {
    const v = somar(j.divergencias.map(d => d.valor));
    parte({ id: 'divergencias', nome: 'Divergência entre a GFIP e a guia paga', fonte: A, quantidade: plural(new Set(j.divergencias.map(d => d.competencia.k)).size, 'mês', 'meses'), valor: v, total: v, textos: ['Diferença entre o INSS declarado na GFIP e o pago na guia (GPS), sem multa e juros. Pode ser um acerto da declaração ou da guia.'],
      colunas: ['Competência', 'Rubrica', 'Diferença (R$)'], linhas: j.divergencias.map(d => [periodoEscrito(d.competencia), d.rubrica, d.valor]) });
  }
  if (j.cadastro.length) parte({ id: 'cadastro', nome: 'Pendência no cadastro da empresa', fonte: A, quantidade: plural(j.cadastro.length, 'ponto', 'pontos'), textos: j.cadastro });
  for (const o of j.outras) parte({ id: 'outra', nome: emFrase(o.titulo), fonte: A, quantidade: o.suspensa ? 'exigibilidade suspensa' : '', textos: o.linhas });
  if (j.certidao) parte({ id: 'certidao', nome: 'Certidão', foraDoQuadro: true, fonte: A, textos: ['Última certidão registrada no relatório: ' + j.certidao.nome.toLowerCase() + ' emitida em ' + brDe(j.certidao.emissao) + ', com validade até ' + brDe(j.certidao.validade) + '.'] });
  return out.map((p, i) => ({ ...p, n: i + 1 }));
}
// "NEGOCIADA NO SISPAR" vira "Negociada no SISPAR": o que vem todo em maiúsculas, em frase, com as siglas como são
const SIGLAS = /\b(pis|csll|irpj|irrf|sispar|sida|sief|siefpar|pgfn|rfb|cnpj|cpf|inss|gfip|gps|dctf|dctfweb|ecf|ecd|das|mei|simples nacional)\b/g;
function emFrase(s) { const t = String(s || '').trim(); if (!t || t !== t.toUpperCase()) return t; const m = t.toLowerCase().replace(SIGLAS, x => (x === 'simples nacional' ? 'Simples Nacional' : x.toUpperCase())); return m[0].toUpperCase() + m.slice(1); }

// ---------------------------------------------------------------------
// O papel
// ---------------------------------------------------------------------
const EM_LINHAS = ['cadastro', 'outra', 'emdia', 'declaracoes'];   // cada texto numa linha
const NUMERICAS = /\(R\$\)$|^(Principal|Multa|Juros)$/;
function tabela(p) {
  if (!p.linhas.length) return '';
  const cab = p.colunas.map(c => '<th' + (NUMERICAS.test(c) ? ' class="n"' : '') + '>' + esc(c) + '</th>').join(''), n = p.colunas.length;
  const celula = (v, i) => '<td' + (NUMERICAS.test(p.colunas[i]) ? ' class="n"' : /^(Código|Período|Vencimento|Comunicado em|Inscrição|Inscrita em|Ajuizada em|Processo|Prazo)/.test(p.colunas[i]) ? ' class="nq"' : '') + '>' + (typeof v === 'number' ? num(v) : esc(v)) + '</td>';
  const corpo = p.linhas.map(l => (Array.isArray(l) ? '<tr>' + l.map((v, i) => celula(v == null && NUMERICAS.test(p.colunas[i]) ? '–' : v, i)).join('') + '</tr>'
    : '<tr class="gr"><td colspan="' + (n - 1) + '"><b>' + esc(l.grupo) + '</b>' + (l.resto ? ', ' + esc(l.resto) : '') + '</td><td class="n"><b>' + (l.valor == null ? 'não informado' : num(l.valor)) + '</b></td></tr>')).join('');
  return '<table><thead><tr>' + cab + '</tr></thead><tbody>' + corpo + (p.total != null && p.linhas.length > 1 ? '<tr class="tot"><td colspan="' + (n - 1) + '">Total</td><td class="n">' + num(p.total) + '</td></tr>' : '') + '</tbody></table>';
}

// o texto do rodapé vai dentro do CSS (@page): só letra, número e a pontuação que não quebra a folha de estilo
const noCss = s => String(s || '').replace(/[^\p{L}\p{N} .,&/()ºª-]/gu, ' ').replace(/\s+/g, ' ').trim();

const ESTILO = `*{box-sizing:border-box}body{margin:0;background:#e6e6e6;font-family:"Liberation Sans",Arial,Helvetica,sans-serif;color:#1c1c1c;font-size:9.6pt;line-height:1.4;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.folha{max-width:210mm;margin:18px auto;padding:14mm 16mm;background:#fff;box-shadow:0 1px 6px rgba(0,0,0,.25);overflow-x:auto}
.barra{position:sticky;top:0;z-index:2;display:flex;gap:12px;align-items:center;justify-content:center;flex-wrap:wrap;padding:10px 14px;background:#2b2b2b;color:#fff;font-size:10pt}.barra button{padding:8px 16px;border:0;border-radius:6px;background:#fff;color:#1c1c1c;font:inherit;font-weight:700;cursor:pointer}.barra span{color:#d8d8d8}
.casa{display:flex;align-items:center;gap:12px;margin:0 0 12px;padding-bottom:10px;border-bottom:.8pt solid #8a8a8a}.casa img{width:46px;height:46px;object-fit:contain}.casa b{display:block;font-size:11.5pt}.casa span{display:block;font-size:8.6pt;color:#3a3a3a}
h1{font-size:19pt;line-height:1.15;margin:0 0 3px;letter-spacing:-.2px}.emp{font-size:11.5pt;margin:0 0 10px;padding-bottom:9px;border-bottom:1.2pt solid #1c1c1c}
.fontes{margin:0 0 12px;color:#3a3a3a;font-size:9pt}.fontes p{margin:0 0 2px}.fontes b{color:#1c1c1c}
h2{font-size:11.6pt;margin:15px 0 4px;break-after:avoid}.txt{margin:0 0 5px;color:#3a3a3a;break-after:avoid}.txt.fim{margin:5px 0 0;break-after:auto}section.junta{break-inside:avoid}
table{width:100%;border-collapse:collapse}thead{display:table-header-group}tr{break-inside:avoid}tr.gr{break-after:avoid}
th{text-align:left;font-size:8.2pt;font-weight:700;color:#3a3a3a;background:#ededed;padding:4px 7px;border-bottom:.8pt solid #8a8a8a;vertical-align:bottom}td{padding:3.5px 7px;border-bottom:.5pt solid #d2d2d2;vertical-align:top}
.n{text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}.nq{white-space:nowrap}.gr td{background:#f7f7f7;border-bottom:.8pt solid #b5b5b5}
.tot td{font-weight:700;border-top:1pt solid #1c1c1c;border-bottom:1pt solid #1c1c1c;background:#ededed}.quadro td{padding:4.6px 7px}.apagado{color:#555}
.obs{margin:16px 0 0;padding-top:8px;border-top:.8pt solid #8a8a8a;font-size:8.6pt;color:#3a3a3a;break-inside:avoid}.obs p{margin:0 0 3px}
@media print{body{background:none}.barra{display:none}.folha{max-width:none;margin:0;padding:0;box-shadow:none;overflow:visible}}`;

/** A folha de um papel que se imprime pelo navegador: o botão do alto (que não vai no papel), o rodapé com o texto `pe` e a
 *  conta das páginas e, com `escritorio` = { nome, linhas: [], logo }, o cabeçalho da casa. O faturamento dos 12 meses
 *  (faturamento-doze.js) usa a mesma. */
export function papel({ nome, pe, miolo, escritorio = null, estilo = '' }) {
  return '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>' + esc(nome) + '</title><style>'
    // as margens com o texto do papel: o navegador não põe as dele (a data, o título e o endereço da página)
    + '@page{size:A4;margin:14mm 16mm 16mm;@top-left{content:""}@bottom-left{content:"' + noCss(pe) + '";font:7.4pt "Liberation Sans",Arial,sans-serif;color:#555}@bottom-right{content:"Página " counter(page) " de " counter(pages);font:7.4pt "Liberation Sans",Arial,sans-serif;color:#555}}'
    + ESTILO + estilo + '</style></head><body><div class="barra"><button type="button" onclick="window.print()">Imprimir ou salvar em PDF</button><span>No destino, escolha "Salvar como PDF".</span></div><main class="folha">'
    + (escritorio ? '<div class="casa">' + (escritorio.logo ? '<img src="' + esc(escritorio.logo) + '" alt="">' : '') + '<div><b>' + esc(escritorio.nome) + '</b>' + (escritorio.linhas || []).map(l => '<span>' + esc(l) + '</span>').join('') + '</div></div>' : '')
    + miolo + '</main></body></html>';
}

/** O nome do arquivo (o título da aba, que o navegador usa ao salvar em PDF): só letra, número, espaço, ponto e traço. */
export const nomeDoRelatorio = j => ('Resumo da situação fiscal - ' + String(j.nome || '').replace(/&/g, ' e ')).replace(/[^\p{L}\p{N} .-]/gu, ' ').replace(/\s+/g, ' ').trim();

/** A página inteira. `escritorio` = { nome, linhas: [], logo } põe o cabeçalho da casa; sem ele, neutra. */
export function htmlDoRelatorio(j, { detalhado = true, escritorio = null } = {}) {
  const partes = partesDoRelatorio(j, { detalhado }), dois = j.temSituacao && j.temCadin, doc = documentoEscrito(j.documento || j.raiz), rotulo = String(j.documento || j.raiz || '').length === 11 ? 'CPF ' : 'CNPJ ';
  const dia = brDe(j.emitido), noQuadro = partes.filter(p => !p.foraDoQuadro), daReceita = noQuadro.filter(p => p.naReceita), n = dois ? 4 : 3;
  const linhaDoQuadro = p => '<tr><td>' + p.n + '. ' + esc(p.nome) + '</td><td>' + esc(p.quantidade) + '</td>' + (dois ? '<td>' + esc(p.fonte) + '</td>' : '') + '<td class="n' + (typeof p.valor === 'number' ? '' : ' apagado') + '">' + (typeof p.valor === 'number' ? num(p.valor) : p.valor || (p.naReceita ? 'não informado' : '–')) + '</td></tr>';
  const NOME_A = 'Relatório de situação fiscal, da Receita Federal e da Procuradoria-Geral da Fazenda Nacional (PGFN)', NOME_B = 'Relatório de inclusão no Cadin, o cadastro federal de créditos não quitados, da Receita Federal';
  const fontes = dois
    ? '<p>Este resumo reúne as informações de dois relatórios oficiais' + (j.cadinDe === j.emitido ? ', os dois emitidos em ' + dia : '') + ':</p><p><b>A</b> &nbsp;' + NOME_A + (j.cadinDe === j.emitido ? '' : ', emitido em ' + dia) + '</p><p><b>B</b> &nbsp;' + NOME_B + (j.cadinDe === j.emitido ? '' : ', emitido em ' + brDe(j.cadinDe)) + '</p>'
    : '<p>Este resumo reúne as informações do ' + (j.temSituacao ? NOME_A : NOME_B).replace(/^R/, 'r') + ', emitido em ' + dia + '.</p>';
  const secoes = partes.map(p => '<section' + (p.linhas.length <= 14 ? ' class="junta"' : '') + '><h2>' + p.n + '. ' + esc(p.nome) + '</h2>' + (dois && p.fonte || p.textos.length ? (p.textos.length > 1 && EM_LINHAS.includes(p.id)
    ? (dois ? '<p class="txt">Relatório ' + esc(p.fonte) + '.</p>' : '') + p.textos.map(t => '<p class="txt">' + esc(t) + '</p>').join('')
    : '<p class="txt">' + (dois && p.fonte ? (p.fonte.length > 1 ? 'Relatórios ' : 'Relatório ') + esc(p.fonte) + '. ' : '') + p.textos.map(esc).join(' ') + '</p>') : '') + tabela(p) + (p.depois ? '<p class="txt fim">' + esc(p.depois) + '</p>' : '') + '</section>').join('');
  const fora = j.sobras.length;
  return papel({ nome: nomeDoRelatorio(j), pe: j.nome + ', ' + rotulo + doc + '. Posição em ' + dia + '.', escritorio, miolo:
    '<h1>Resumo da situação fiscal</h1><p class="emp"><b>' + esc(j.nome) + '</b><br>' + rotulo + esc(doc) + '</p><div class="fontes">' + fontes + '</div>'
    + (noQuadro.length ? '<table class="quadro"><thead><tr><th style="width:48%">Situação em ' + dia + '</th><th>Quantidade</th>' + (dois ? '<th>Relatório</th>' : '') + '<th class="n">Valor (R$)</th></tr></thead><tbody>' + daReceita.map(linhaDoQuadro).join('')
      + (daReceita.length > 1 && j.total ? '<tr class="tot"><td colspan="' + (n - 1) + '">Total em aberto na Receita Federal' + (j.semValor ? ', só com os valores informados' : '') + '</td><td class="n">' + num(j.total) + '</td></tr>' : '') + noQuadro.filter(p => !p.naReceita).map(linhaDoQuadro).join('') + '</tbody></table>'
      : '<p class="txt">O relatório não aponta débito nem pendência na data da emissão.</p>')
    + secoes + '<div class="obs"><p>Valores na posição de ' + dia + '. Multa e juros são atualizados até o pagamento.</p>' + (fora ? '<p>' + plural(fora, 'linha do relatório original não entrou', 'linhas do relatório original não entraram') + ' neste resumo.</p>' : '') + (j.inteiro ? '' : '<p>O arquivo lido não traz o fim do relatório original: pode haver informação fora deste resumo.</p>')
    + '<p>Este resumo apenas organiza as informações ' + (dois ? 'dos dois relatórios. Em caso de divergência, valem os relatórios.' : 'do relatório. Em caso de divergência, vale o relatório.') + '</p></div>' });
}
