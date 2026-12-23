// ============================================================================
// MACEDO & REIS — O relatório da DRE do cliente (03/09/2026; aqui desde 23/12/2026, com o resumo na primeira folha).
// Duas folhas A4 pra imprimir ou salvar em PDF: o resumo ilustrado — de cada R$ 100 vendidos, quanto vai pra cada coisa e
// quanto sobra, os quatro números e o ponto de equilíbrio (dre-resumo.js) — e a DRE inteira, no modelo do Diego. A linha
// em branco não sai (a que tem zero escrito, sim); a que o sistema trouxe com mês estimado leva o asterisco. O texto é
// formal: vai pro cliente. Sem venda, só a DRE. Puro: devolve o HTML da janela; quem abre é a tela (contabil-dre.html).
// Teste: tests/dre-resumo.test.mjs e tests/harness/dre-cliente.py.
// ============================================================================
import { resumoDaDre, textoDoEquilibrio, barrasDoResumo, numerosDoResumo } from './dre-resumo.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
const menos = s => String(s).replace(/^-/, '−');
const brl = v => menos((+v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }));
const pct = (v, base) => (base ? menos((v / base * 100).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })) + '%' : '—');
const semSinal = t => String(t).replace(/^\([-=]\)\s*/, '').trim().toUpperCase();

const ESTILO = `*{box-sizing:border-box;} body{font-family:Manrope,"Segoe UI",Arial,sans-serif;color:#23272E;margin:0;padding:24px;background:#EDF0F4;font-size:12.5px;line-height:1.5;-webkit-print-color-adjust:exact;print-color-adjust:exact;font-variant-numeric:tabular-nums;}
.folha{width:100%;max-width:794px;margin:0 auto 24px;background:#fff;padding:44px 48px;box-shadow:0 1px 10px rgba(30,53,84,.14);}
.cab{display:flex;align-items:center;gap:14px;padding-bottom:14px;border-bottom:1.5px solid #1E3554;} .cab img{width:46px;height:46px;object-fit:contain;}
.esc{display:flex;flex-direction:column;line-height:1.35;} .esc strong{font-size:14.5px;color:#1E3554;} .esc span{font-size:10.5px;color:#5C6675;}
h1,h2,.frase{font-family:Fraunces,Georgia,serif;font-weight:600;color:#1E3554;margin:0;} h1{font-size:23px;line-height:1.25;margin-top:22px;} h2{font-size:15px;margin:22px 0 8px;}
.sub{color:#5C6675;font-size:12.5px;margin:3px 0 0;} .dados{margin:12px 0 0;font-size:13px;} .dados b{color:#1E3554;}
.frase{font-size:20px;line-height:1.35;margin:26px 0 14px;text-wrap:balance;}
.rot{font-size:11.5px;color:#5C6675;margin:0 0 8px;font-weight:600;}
.r-l{display:grid;grid-template-columns:190px minmax(0,1fr) 92px;gap:14px;align-items:center;padding:6px 0;font-size:13px;} .r-t{display:block;} .r-t i{display:block;height:15px;background:#3A70B4;border-radius:0 3px 3px 0;} .r-v{text-align:right;font-weight:600;white-space:nowrap;}
.r-l.sobra,.r-l.falta{border-top:1px solid #D9DFE7;margin-top:6px;padding-top:11px;font-weight:700;color:#1E3554;} .r-l.sobra .r-t i{background:#E3A75F;} .r-l.falta .r-t i{background:#A65B5B;} .r-l.falta .r-v{color:#A65B5B;}
.nums{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));margin:26px 0 0;border-top:1px solid #D9DFE7;border-bottom:1px solid #D9DFE7;} .nums div{padding:13px 12px 13px 14px;border-left:1px solid #D9DFE7;} .nums div:first-child{border-left:0;padding-left:0;}
.nums span{display:block;font-size:11px;color:#5C6675;} .nums b{display:block;font-size:16.5px;color:#1E3554;margin:3px 0 2px;white-space:nowrap;} .nums b.neg{color:#A65B5B;} .nums small{font-size:10.5px;color:#5C6675;}
.pe{margin:22px 0 0;padding:15px 18px;background:#F4F7FA;border-left:3px solid #E3A75F;font-size:12.5px;} .pe b{display:block;color:#1E3554;font-size:14px;margin-bottom:3px;}
table{width:100%;border-collapse:collapse;margin:18px 0 0;} th{background:#1E3554;color:#fff;text-align:left;padding:7px 10px;font-size:11px;font-weight:600;} .num{text-align:right;white-space:nowrap;} th.num{text-align:right;}
td{padding:5px 10px;border-bottom:1px solid #E4E8EE;} .pct{color:#5C6675;width:84px;} tr{break-inside:avoid;}
tr.in td:first-child{padding-left:24px;} tr.in.n2 td:first-child{padding-left:40px;} tr.tot td{font-weight:700;background:#F1F4F8;color:#1E3554;} tr.tot.n1 td{background:#F8FAFC;font-weight:600;} tr.tot.n1 td:first-child{padding-left:24px;}
tr.tot.final td{background:#1E3554;color:#fff;font-size:13.5px;border-bottom:0;padding-top:8px;padding-bottom:8px;} tr.tot.final td.pct{color:#D9E2EC;} tr.tot.final td.neg{color:#F3C3C3;}
.obs{background:#F4F7FA;border-left:3px solid #3A70B4;padding:11px 14px;margin:16px 0 0;font-size:12.5px;white-space:pre-wrap;break-inside:avoid;}
.leitura{margin:0;padding-left:18px;} .leitura li{margin-bottom:5px;}
.rodape{margin-top:22px;padding-top:9px;border-top:1px solid #D9DFE7;font-size:10.5px;color:#5C6675;} .rodape p{margin:0 0 3px;}
.toolbar-print{position:fixed;top:12px;right:12px;} .toolbar-print button{font:600 13px Manrope,"Segoe UI",Arial,sans-serif;color:#fff;background:#1E3554;border:0;border-radius:8px;padding:10px 16px;cursor:pointer;}
@page{size:A4;margin:1.4cm;} @media print{ body{padding:0;background:#fff;} .folha{max-width:none;margin:0;padding:0;box-shadow:none;} .folha + .folha{break-before:page;} .toolbar-print{display:none;} }
@media (max-width:640px){ body{padding:0;} .folha{padding:24px 18px;} .r-l{grid-template-columns:minmax(0,1fr) 84px;} .r-l .r-t{grid-column:1 / -1;grid-row:2;} .nums{grid-template-columns:repeat(2,minmax(0,1fr));} .nums div:nth-child(3){border-left:0;padding-left:0;} }`;

const cabecalho = logo => '<header class="cab"><img src="' + esc(logo) + '" alt="Macedo &amp; Reis"><div class="esc"><strong>Macedo &amp; Reis Contabilidade</strong><span>CRC/RS 006418/O</span><span>Três Coroas – RS</span></div></header>';

/** As linhas da tabela, no modelo da tela: o total de cada grupo e as contas dele. */
function tabela(modelo, grupos, t) {
  const baseDe = x => (x.base ? t[x.base] : t.receita);
  return modelo.map(x => {
    const n1 = x.nivel === 1, neg = x.final && t[x.k] < 0 ? ' neg' : '';
    const tot = '<tr class="tot' + (x.final ? ' final' : '') + (n1 ? ' n1' : '') + '"><td>' + esc(x.t) + '</td><td class="num' + neg + '">' + brl(t[x.k]) + '</td><td class="num pct">' + pct(t[x.k], baseDe(x)) + '</td></tr>';
    if (!x.linhas) return tot;
    const contas = (grupos[x.k] || []).filter(l => l.valor != null);
    // grupo com uma única conta de mesmo nome do título: só o total
    if (contas.length === 1 && semSinal(contas[0].nome) === semSinal(x.t)) return tot;
    return tot + contas.map(l => '<tr class="in' + (n1 ? ' n2' : '') + '"><td>' + esc(l.nome || '—') + (l.est ? ' *' : '') + '</td><td class="num">' + brl(l.valor) + '</td><td class="num pct">' + pct(+l.valor || 0, t.receita) + '</td></tr>').join('');
  }).join('');
}

/**
 * O HTML do relatório. `modelo`: os grupos da tela, na ordem; `totais`: os da tela; `notas`: de onde vieram os números
 * (notasDoRelatorio de dre-sistema.js; [] = tudo informado pelo cliente); `insights`: a leitura, quando vai junto.
 */
export function relatorioDaDre({ modelo, grupos, totais: t, cliente, documento = '', periodo = '', observacao = '', insights = null, notas = [], logoUrl = '', hoje = '' }) {
  const r = resumoDaDre(t), pe = textoDoEquilibrio(r), nome = esc(cliente);
  const dados = '<div class="dados"><b>' + nome + '</b>' + (documento ? ' · CNPJ ' + esc(documento) : '') + '</div>', quando = '<p class="sub">Período: ' + esc(periodo || '—') + '</p>';
  const emitido = 'Emitido em ' + esc(hoje) + ' · Macedo &amp; Reis Contabilidade · CRC/RS 006418/O';
  const resumo = !r || !r.frase ? '' : '<section class="folha">' + cabecalho(logoUrl) + '<h1>O resultado em resumo</h1>' + quando + dados
    + '<p class="frase">' + esc(r.frase) + '</p><p class="rot">Destino de cada R$ 100,00 vendidos</p>' + barrasDoResumo(r, 'r')
    + '<div class="nums">' + numerosDoResumo(t).map(n => '<div><span>' + esc(n.rotulo) + '</span><b' + (n.negativo ? ' class="neg"' : '') + '>' + esc(n.valor) + '</b><small>' + (esc(n.detalhe) || '&nbsp;') + '</small></div>').join('') + '</div>'
    + (pe ? '<div class="pe"><b>Ponto de equilíbrio' + (pe.venda ? ': ' + esc(pe.venda) : '') + '</b>' + esc(pe.texto) + (pe.comDividas ? ' ' + esc(pe.comDividas) : '') + '</div>' : '')
    + '<div class="rodape"><p>Os valores são estimativas gerenciais do período informado e podem sofrer alterações.</p><p>' + emitido + '</p></div></section>';
  const leitura = insights && insights.base_suficiente !== false
    ? '<h2>Leitura dos números</h2><p style="margin:0 0 10px">' + esc(insights.resumo || '') + '</p><ul class="leitura">' + (insights.insights || []).map(i => '<li><b>' + esc(i.titulo || '') + '.</b> ' + esc(i.texto || '') + '</li>').join('') + '</ul>' : '';
  const origem = notas.length ? 'Demonstrativo gerencial simplificado, elaborado em reunião com o cliente: não substitui as demonstrações contábeis oficiais.'
    : 'Demonstrativo gerencial simplificado, elaborado em reunião com o cliente a partir de valores por ele informados: não substitui as demonstrações contábeis oficiais.';
  return '<!DOCTYPE html><html lang="pt-BR"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>DRE - ' + nome + '</title>'
    + '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,600&amp;family=Manrope:wght@400;600;700&amp;display=swap"><style>' + ESTILO + '</style></head><body>'
    + '<div class="toolbar-print"><button type="button" onclick="window.print()">Imprimir / Salvar PDF</button></div>' + resumo
    + '<section class="folha">' + cabecalho(logoUrl) + '<h1>Demonstração do Resultado simplificada</h1>' + quando + dados
    + '<table><thead><tr><th>Conta</th><th class="num" style="width:140px">Valor</th><th class="num" style="width:96px">% da receita</th></tr></thead><tbody>' + tabela(modelo, grupos, t) + '</tbody></table>'
    + (observacao ? '<div class="obs">' + esc(observacao) + '</div>' : '') + leitura
    + '<div class="rodape">' + [origem, ...notas].map(n => '<p>' + esc(n) + '</p>').join('') + '<p>' + emitido + '</p></div></section></body></html>';
}
