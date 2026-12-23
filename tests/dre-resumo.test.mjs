// O resumo e o relatório da DRE do cliente (assets/js/dre-resumo.js e dre-relatorio.js, 23/12/2026): node tests/dre-resumo.test.mjs
// Números inventados; as contas, à mão.
import * as M from '../assets/js/dre-resumo.js';
import { relatorioDaDre } from '../assets/js/dre-relatorio.js';

let falhas = 0;
const chk = (msg, cond, visto) => { console.log((cond ? '  ✓ ' : '  ✗ ') + msg + (cond ? '' : ' → ' + JSON.stringify(visto))); if (!cond) falhas++; };
const igual = (msg, veio, quero) => chk(msg, JSON.stringify(veio) === JSON.stringify(quero), veio);
const texto = h => h.replace(/<style>[\s\S]*?<\/style>/, ' ').replace(/<title>.*?<\/title>/, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/[\s\u00a0]+/g, ' ');

// venda 50.000; devoluções 1.000; mercadoria 25.000; impostos 4.000 → margem 20.000 (40% da venda); equipe 6.000, pró-labore
// 3.000, administrativas 2.500, financeiras 500 → custos fixos 12.000; dívidas 2.000 → resultado 6.000
const T = { receita: 50000, deducoes: 1000, receita_liquida: 49000, cmv: 25000, lucro_bruto: 24000, desp_var: 4000, margem: 20000, equipe: 6000, prolabore: 3000, desp_adm: 2500, desp_fin: 500, custos_fixos: 12000, lucro_op: 8000, dividas: 2000, resultado: 6000 };

console.log('De cada R$ 100 vendidos:');
{
  const r = M.resumoDaDre(T);
  igual('as partes, na ordem da DRE, por R$ 100', r.partes.map(p => [p.nome, p.por100]), [['Devoluções', 2], ['Mercadoria vendida', 50], ['Impostos e despesas variáveis', 8], ['Equipe', 12], ['Pró-labore e retiradas', 6], ['Despesas administrativas', 5], ['Despesas financeiras', 1], ['Empréstimos e parcelamentos', 4]]);
  igual('as partes e a sobra somam 100', Math.round((r.partes.reduce((s, p) => s + p.por100, 0) + r.sobraPor100) * 100) / 100, 100);
  igual('a frase', r.frase, 'De cada R$ 100,00 vendidos, sobram R$ 12,00.');
  igual('o ponto de equilíbrio: 12.000 ÷ 40%, e com as dívidas, 14.000 ÷ 40%', [Math.round(r.equilibrio.venda), Math.round(r.equilibrio.folga), Math.round(r.equilibrio.comDividas)], [30000, 20000, 35000]);
  igual('em palavras', M.textoDoEquilibrio(r), { venda: 'R$ 30.000', texto: 'É a venda que cobre os custos fixos com a margem atual. As vendas do período estão R$ 20.000 acima desse ponto.', comDividas: 'Com os empréstimos e os parcelamentos, R$ 35.000.' });
  const f = M.resumoDaDre({ ...T, equipe: 13000, custos_fixos: 19000, desp_adm: 2500, lucro_op: 1000, resultado: -1000 });
  igual('faltando: quanto sai e quanto falta', f.frase, 'Para cada R$ 100,00 vendidos, as saídas somam R$ 102,00: faltam R$ 2,00.');
  igual('sem dívida, a venda abaixo do ponto', M.textoDoEquilibrio(M.resumoDaDre({ ...T, custos_fixos: 24000, dividas: 0, resultado: -4000 })), { venda: 'R$ 60.000', texto: 'É a venda que cobre os custos fixos com a margem atual. As vendas do período estão R$ 10.000 abaixo desse ponto.', comDividas: null });
  igual('sem margem, vender mais não resolve', M.textoDoEquilibrio(M.resumoDaDre({ ...T, cmv: 46000, margem: -1000, resultado: -15000 })).venda, null);
  igual('empatada', M.resumoDaDre({ ...T, resultado: 0 }).frase, 'As vendas empatam com as saídas do período.');
  igual('sem venda, sem resumo; só com a venda, sem frase', [M.resumoDaDre({ receita: 0 }), M.resumoDaDre({ receita: 100, margem: 100, resultado: 100 }).frase, M.resumoDaDre(null)], [null, null, null]);
  const barras = M.barrasDoResumo(r);
  chk('uma barra por parte e a do resultado em destaque, cada uma com o valor escrito', (barras.match(/class="dr-l/g) || []).length === 9 && barras.includes('dr-l sobra') && texto(barras).includes('Resultado R$ 12,00'), texto(barras));
  chk('a maior enche a linha e a pequena não some', barras.includes('width:100.0%') && !/width:0(\.\d)?%/.test(barras), barras);
  chk('faltando, a barra é a de falta, com o menos', M.barrasDoResumo(f).includes('dr-l falta') && texto(M.barrasDoResumo(f)).includes('Resultado −R$ 2,00'), texto(M.barrasDoResumo(f)));
}

console.log('O relatório:');
{
  const modelo = [
    { k: 'receita', t: '(=) RECEITA BRUTA', linhas: ['C/ NOTAS'] }, { k: 'cmv', t: '(=) CUSTO DA MERCADORIA VENDIDA', linhas: ['C.M.V'] }, { k: 'margem', t: '(=) MARGEM DE CONTRIBUIÇÃO', base: 'receita_liquida' },
    { k: 'desp_adm', t: '(-) DESPESAS ADMINISTRATIVAS', nivel: 1, linhas: ['ENERGIA', 'ÁGUA'] }, { k: 'prolabore', t: '(-) PRÓ-LABORE', nivel: 1, linhas: ['PRÓ-LABORE'] }, { k: 'resultado', t: '(=) LUCRO OPERACIONAL', final: true }
  ];
  const grupos = { receita: [{ nome: 'C/ NOTAS', valor: 50000, de: 'Domínio' }], cmv: [{ nome: 'C.M.V', valor: 25000, de: 'Domínio', est: true }], desp_adm: [{ nome: 'ENERGIA <b>', valor: 2500 }, { nome: 'ÁGUA', valor: null }, { nome: 'ALUGUEL', valor: 0 }], prolabore: [{ nome: 'PRÓ-LABORE', valor: 3000 }] };
  const op = { modelo, grupos, totais: T, cliente: 'LOJA EXEMPLO & FILHOS <i>', documento: '11.222.333/0001-81', periodo: 'Novembro de 2026', observacao: 'Conferir o <script>estoque', notas: ['Uma nota.'], logoUrl: 'logo.png', hoje: '23/12/2026' };
  const h = relatorioDaDre(op), t = texto(h);
  igual('duas folhas: o resumo e a DRE', [(h.match(/<section class="folha">/g) || []).length, h.indexOf('O resultado em resumo') < h.indexOf('Demonstração do Resultado')], [2, true]);
  chk('o resumo com a frase, os números e o ponto de equilíbrio', ['De cada R$ 100,00 vendidos, sobram R$ 12,00.', 'Receita bruta R$ 50.000,00', 'Resultado R$ 6.000,00 12,0% da receita', 'Ponto de equilíbrio: R$ 30.000'].every(x => t.includes(x)), t.slice(0, 900));
  chk('a linha em branco não sai; a que tem zero, sim; a estimada com o asterisco', !t.includes('ÁGUA') && t.includes('ALUGUEL R$ 0,00') && t.includes('C.M.V * R$ 25.000,00'), t.slice(-900));
  chk('o grupo com uma conta de mesmo nome sai só com o total', (t.match(/PRÓ-LABORE/g) || []).length === 1, t.match(/PRÓ-LABORE/g));
  chk('o que alguém escreveu entra como texto', !h.includes('<i>') && !h.includes('<script>') && !h.includes('ENERGIA <b>') && h.includes('ENERGIA &lt;b&gt;'), null);
  chk('a nota da origem e a data', t.includes('elaborado em reunião com o cliente: não substitui') && t.includes('Uma nota.') && t.includes('Emitido em 23/12/2026'), t.slice(-500));
  chk('tudo digitado, diz que é do cliente', texto(relatorioDaDre({ ...op, notas: [] })).includes('a partir de valores por ele informados'), null);
  const so = relatorioDaDre({ ...op, totais: { ...T, receita: 0 } });
  igual('sem venda, só a DRE', (so.match(/<section class="folha">/g) || []).length, 1);
  const leitura = { resumo: 'Boa margem.', insights: [{ titulo: 'Margem', texto: '40%' }] };
  igual('a leitura só vai junto quando há base', [texto(relatorioDaDre({ ...op, insights: leitura })).includes('Leitura dos números Boa margem. Margem. 40%'), texto(relatorioDaDre({ ...op, insights: { ...leitura, base_suficiente: false } })).includes('Leitura dos números')], [true, false]);
  // o que vai pro cliente é formal
  chk('nada de "pra", "pro" ou "você" no papel', !/(?<!\p{L})(pra|pro|você|vocês|tu)(?!\p{L})/iu.test(t), (t.match(/.{20}(?<!\p{L})(pra|pro|você|tu)(?!\p{L}).{20}/iu) || [])[0]);
}

console.log(falhas ? `\n${falhas} checagem(ns) falharam.` : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
