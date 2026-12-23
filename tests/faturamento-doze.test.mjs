// O faturamento e as entradas dos 12 meses, no papel (assets/js/faturamento-doze.js, 23/12/2026): node tests/faturamento-doze.test.mjs
// As empresas e os números são INVENTADOS; o relatório da Receita é o de tests/fixtures/receita-pdf/relatorios.json.
import fs from 'node:fs';
import { lerSituacao } from '../assets/js/situacao-pdf.js';
import { ultimoMesFechado } from '../assets/js/comparativo-roteiro.js';
import { CONTRATADA } from '../assets/js/distrato.js';
import * as M from '../assets/js/faturamento-doze.js';

let falhas = 0;
const chk = (msg, cond, visto) => { console.log((cond ? '  ✓ ' : '  ✗ ') + msg + (cond ? '' : ' → ' + JSON.stringify(visto))); if (!cond) falhas++; };
const igual = (msg, veio, quero) => chk(msg, JSON.stringify(veio) === JSON.stringify(quero), veio);
const visivel = h => h.replace(/<style>[\s\S]*?<\/style>/, ' ').replace(/<title>.*?<\/title>/, ' ').replace(/<div class="barra">.*?<\/div>/, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ');
const F = JSON.parse(fs.readFileSync(new URL('./fixtures/receita-pdf/relatorios.json', import.meta.url), 'utf8'));
const HOJE = '2026-12-23';

// uma linha do Domínio: mercadorias, serviços, devoluções; compras, serviços tomados, uso e imobilizado, devoluções de venda, outras
const L = (competencia, m = 0, s = 0, d = 0, c = 0, t = 0, a = 0, dv = 0, o = 0, mais = {}) => ({ codigo: 301, competencia, receita_mercadorias: m, receita_servicos: s, devolucoes: d, receita_bruta: Math.round((m + s - d) * 100) / 100, receita_simples: null,
  receita_exportacao: null, compras: c, servicos_tomados: t, ativo_e_consumo: a, devolucoes_de_venda: dv, outras_entradas: o, valor_entradas: Math.round((c + t + a + dv + o) * 100) / 100, atualizado_em: '2026-12-23T10:53:00Z', ...mais });
const EMPRESA = { id: 'e1', tipo_pessoa: 'PJ', nome_principal: 'LOJA EXEMPLO DA PRAÇA LTDA', documento: '11222333000181', regime_tributario: 'Simples Nacional', data_abertura: '2019-03-11', logradouro: 'Rua das Hortênsias', numero: '120', complemento: '', bairro: 'Centro', cidade: 'Três Coroas', uf: 'RS' };
const monta = (mais = {}) => M.montarFaturamento({ empresa: EMPRESA, linhas: [], entrada: '2019-04-01', ate: '2026-11', hoje: HOJE, ...mais });
const DOZE = M.dozeMeses('2026-11'), cheia = DOZE.map((ym, i) => L(ym, 40000.1 + i * 1000, 3000.05, i % 3 ? 0 : 200, 20000 + i * 100, 500, 90.9, i % 3 ? 0 : 200, i === 8 ? 1300 : 0));

console.log('Os meses:');
igual('os 12 meses que terminam em novembro, do mais antigo pro mais novo', [DOZE[0], DOZE[1], DOZE[11], DOZE.length], ['2025-12', '2026-01', '2026-11', 12]);
{
  const erradas = [];
  for (let d = new Date('2025-01-01T12:00:00Z'); d < new Date('2027-03-01T12:00:00Z'); d.setUTCDate(d.getUTCDate() + 1)) { const h = d.toISOString().slice(0, 10); if (M.ultimoFechado(h) !== ultimoMesFechado(h)) erradas.push(h); }
  chk('o último mês fechado é o do Comparativo, dia a dia, de 2025 a 02/2027', !erradas.length, erradas.slice(0, 5));
}
igual('até que mês dá pra pedir: com 14 meses lidos, os três finais', M.finaisPossiveis(['2025-10', ...DOZE, '2026-12'].map(ym => L(ym)), HOJE), [{ ate: '2026-11', fechando: false }, { ate: '2026-10', fechando: false }, { ate: '2026-09', fechando: false }]);
igual('até o dia 20, o mês passado ainda está em fechamento', M.finaisPossiveis(['2025-11', ...DOZE].map(ym => L(ym)), '2026-12-18'), [{ ate: '2026-11', fechando: true }, { ate: '2026-10', fechando: false }]);
chk('sem 12 meses lidos, nenhum final', !M.finaisPossiveis([L('2026-11')], HOJE).length && !M.finaisPossiveis([], HOJE).length);

console.log('Os números:');
{
  const d = monta({ linhas: cheia });
  chk('a soma em centavos: a receita, cada parte e as entradas', d.total.receita === 581201.8 && d.total.mercadorias === 546001.2 && d.total.servicos === 36000.6 && d.total.devolucoes === 800 && d.total.entradas === 255790.8, d.total);
  chk('a média é a receita dos meses que contam', d.quantos === 12 && d.media === 48433.48, d.media);
  chk('nada a conferir na empresa redonda', !M.avisosDoFaturamento(d).length, M.avisosDoFaturamento(d));
}
{
  const d = monta({ linhas: [...cheia, ...cheia.map(l => ({ ...l, codigo: 302, receita_bruta: 10, compras: l.compras + 5, valor_entradas: l.valor_entradas + 5 }))] });
  chk('dois códigos do mesmo documento: o maior de cada número, nunca a soma', d.meses[0].receita === cheia[0].receita_bruta && d.meses[0].entradas === cheia[0].valor_entradas + 5, d.meses[0]);
}
{
  const d = monta({ linhas: cheia.map((l, i) => ({ ...l, receita_simples: l.receita_bruta + (i === 4 ? 1500 : 0) })) });
  chk('no Simples, vale a apuração, com as filiais', d.meses[4].receita === cheia[4].receita_bruta + 1500, d.meses[4]);
  chk('e o mês em que as partes não fecham com ela é marcado', d.meses[4].fecha === false && d.meses[3].fecha === true);
}
{
  const antes = cheia.map((l, i) => (i < 5 ? L(l.competencia) : l)), d = monta({ linhas: antes, entrada: '2026-05-04' });
  igual('os meses de antes de a empresa vir, sem nada no Domínio, não são zero', d.meses.slice(0, 6).map(m => [m.ym, m.fora, m.receita]), [['2025-12', 'antes', null], ['2026-01', 'antes', null], ['2026-02', 'antes', null], ['2026-03', 'antes', null], ['2026-04', 'antes', null], ['2026-05', null, cheia[5].receita_bruta]]);
  chk('e ficam fora da média', d.quantos === 7 && d.media === Math.round(d.total.receita / 7 * 100) / 100, [d.quantos, d.media]);
  igual('juntos numa linha só', M.linhasDosMeses(d).map(M.faixaCurta).slice(0, 2), ['12/2025 a 04/2026', '05/2026']);
  const comNota = antes.map((l, i) => (i === 3 ? cheia[3] : l)), e = monta({ linhas: comNota, entrada: '2026-05-04' });
  chk('o mês de antes com nota lançada aqui conta', e.meses[3].receita === cheia[3].receita_bruta && !e.meses[3].fora && e.quantos === 8, e.meses[3]);
  igual('e parte a faixa em duas', M.linhasDosMeses(e).map(M.faixaCurta).slice(0, 4), ['12/2025 a 02/2026', '03/2026', '04/2026', '05/2026']);
  chk('o mês parado depois de a empresa vir é zero mesmo', (() => { const x = monta({ linhas: cheia.map((l, i) => (i === 9 ? L(l.competencia) : l)) }).meses[9]; return x.receita === 0 && !x.fora; })());
}
{
  const d = monta({ empresa: { ...EMPRESA, data_abertura: '2026-03-20' }, linhas: cheia.map((l, i) => (i < 3 ? L(l.competencia) : l)), entrada: '2026-04-01' });
  igual('antes da abertura, a empresa não existia', d.meses.slice(0, 4).map(m => m.fora), ['abertura', 'abertura', 'abertura', null]);
  const f = monta({ linhas: cheia.filter((l, i) => i !== 6) });
  chk('o mês que a ponte não leu é dito, nunca zero', f.meses[6].fora === 'sem_leitura' && f.quantos === 11 && /O mês 06\/2026 não veio do Domínio: sai sem número e fora do total/.test(M.avisosDoFaturamento(f)[0]), M.avisosDoFaturamento(f));
}

console.log('O que conferir, na janela:');
{
  const pg = (competencia, receita_mes, faturamento_em = '2026-11-18', transmitida_em = '2026-11-17') => ({ competencia, receita_mes, faturamento_em, transmitida_em });
  const d = monta({ linhas: cheia, pgdas: [pg('2026-10', cheia[10].receita_bruta + 900), pg('2026-09', cheia[9].receita_bruta + 1), pg('2026-08', 5, '2026-09-10', '2026-09-18'), pg('2025-06', 5), pg('2026-07', null)] });
  igual('o PGDAS diferente: só acima de R$ 1,00, dentro do período e na declaração em vigor', d.diferem.map(x => x.ym), ['2026-10']);
  chk('com os dois valores', M.avisosDoFaturamento(d)[0] === 'Em 10/2026, o PGDAS declarou R$ 53.900,15 e o Domínio tem R$ 53.000,15. Confira antes de mandar.', M.avisosDoFaturamento(d));
  const f = monta({ linhas: cheia, hoje: '2026-12-15' });
  chk('o mês em fechamento', /^11\/2026 ainda está em fechamento no Domínio/.test(M.avisosDoFaturamento(f)[0]) && /A escrituração de novembro de 2026 ainda estava em fechamento/.test(visivel(M.htmlDoFaturamento(f))), M.avisosDoFaturamento(f));
  chk('os outros estabelecimentos do CNPJ', /O cadastro tem 2 outros estabelecimentos deste CNPJ/.test(M.avisosDoFaturamento(monta({ linhas: cheia, irmaos: 2 }))[0]));
  igual('sem nada nos 12 meses, não há papel', M.avisosDoFaturamento(monta({})), ['O Domínio não tem nada desta empresa nesses 12 meses: não há o que pôr no papel.']);
}

console.log('O papel:');
const situacao = { relatorio_em: '2026-12-07', dados: lerSituacao(F.situacao.flat()) }, limpa = { relatorio_em: '2026-12-07', dados: lerSituacao(F.limpo.flat()) };
const valor = s => (/^[\d.]+,\d\d$/.test(s) ? Math.round(Number(s.replace(/\./g, '').replace(',', '.')) * 100) : null);
// cada tabela do papel: toda coluna de número soma o Total dela
function tabelas(h) {
  return [...h.matchAll(/<table[^>]*>([\s\S]*?)<\/table>/g)].map(m => [...m[1].matchAll(/<tr([^>]*)>([\s\S]*?)<\/tr>/g)].map(r => ({ tot: /tot/.test(r[1]), cs: [...r[2].matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/g)].map(c => c[1]) })));
}
function naoFecham(h) {
  const ruins = [];
  for (const t of tabelas(h)) {
    const tot = t.find(r => r.tot); if (!tot) continue;
    for (let i = 1; i < tot.cs.length; i++) { const s = t.filter(r => !r.tot && r.cs.length === tot.cs.length && valor(r.cs[i]) != null).reduce((a, r) => a + valor(r.cs[i]), 0); if (s !== valor(tot.cs[i])) ruins.push([t[0].cs[i], s, tot.cs[i]]); }
  }
  return ruins;
}
{
  const d = monta({ linhas: cheia, situacao }), h = M.htmlDoFaturamento(d, { escritorio: { nome: 'Escritório & Cia', linhas: ['CRC 1'], logo: 'x.png' } }), v = visivel(h);
  igual('toda coluna fecha com o total dela', naoFecham(h), []);
  chk('as três partes numeradas, no período por extenso', /1\. Faturamento/.test(v) && /2\. Entradas/.test(v) && /3\. Parcelamentos federais/.test(v) && /de dezembro de 2025 a novembro de 2026/.test(v), v.slice(0, 400));
  igual('as colunas do faturamento', tabelas(h)[0][0].cs, ['Mês', 'Vendas de mercadorias', 'Serviços', '(–) Devoluções', 'Receita bruta (R$)']);
  igual('as das entradas, com as outras explicadas', [tabelas(h)[1][0].cs, /Outras entradas: remessas, retornos, transferências/.test(v)], [['Mês', 'Mercadorias e insumos', 'Serviços tomados', 'Uso, consumo e imobilizado', 'Devoluções de vendas', 'Outras entradas', 'Total (R$)'], true]);
  igual('os parcelamentos do relatório, com o órgão e a situação', tabelas(h)[2].slice(1).map(r => r.cs), [['Parcelamento simplificado nº 0211.00001.0000123456.26-01', 'Receita Federal', '2 parcelas em atraso'], ['Parcelamento convencional (conta 012345678)', 'PGFN', 'Com pendência']]);
  chk('de quando é o relatório e o que não está nele', /emitido em 07\/12\/2026/.test(v) && /Parcelamentos com o Estado e com o Município não constam nesse relatório/.test(v) && /Inscrições em dívida ativa negociadas: 00\.6\.24\.000001-01/.test(v), v.slice(-700));
  chk('o cabeçalho do escritório, escapado', /Escritório &amp; Cia/.test(h) && /<img src="x\.png"/.test(h));
  const s = M.htmlDoFaturamento(d, { entradas: false, parcelamentos: false }), vs = visivel(s);
  chk('só o faturamento: uma tabela, sem número na frente', tabelas(s).length === 1 && !/1\. /.test(vs) && !/Entradas/.test(vs) && /^ *Faturamento dos últimos 12 meses/.test(vs), vs.slice(0, 200));
  chk('sem parcelamento nenhum, o papel diz isso', /O relatório não aponta parcelamento\./.test(visivel(M.htmlDoFaturamento(monta({ linhas: cheia, situacao: limpa })))));
  chk('sem o relatório lido, a parte não entra', !/Parcelamentos/.test(visivel(M.htmlDoFaturamento(monta({ linhas: cheia })))));
}
{
  const servico = DOZE.map((ym, i) => L(ym, 0, 9000 + i)), h = M.htmlDoFaturamento(monta({ linhas: servico, empresa: { ...EMPRESA, regime_tributario: 'Lucro Presumido' } })), v = visivel(h);
  chk('só de serviço: uma coluna só, com a frase, e as entradas zeradas ditas', tabelas(h).length === 1 && tabelas(h)[0][0].cs.length === 2 && /Toda a receita é de prestação de serviços\./.test(v) && /Nenhuma nota de entrada escriturada no período\./.test(v), v.slice(0, 500));
  chk('fora do Simples, a receita é a das notas', /A receita bruta é a das notas de venda e de serviço, já sem as devoluções/.test(v));
  const naoFecha = M.htmlDoFaturamento(monta({ linhas: cheia.map((l, i) => ({ ...l, receita_simples: l.receita_bruta + (i === 4 ? 1500 : 0) })) }));
  igual('quando a apuração tem receita que as notas não explicam, vai só o total', tabelas(naoFecha)[0][0].cs, ['Mês', 'Receita bruta (R$)']);
  igual('e ele fecha', naoFecham(naoFecha), []);
  chk('a exportação da apuração é dita', /Das quais, exportação: R\$ 1\.000,00 no período\./.test(visivel(M.htmlDoFaturamento(monta({ linhas: cheia.map((l, i) => ({ ...l, receita_exportacao: i === 2 ? 1000 : 0 })) })))));
  const irm = visivel(M.htmlDoFaturamento(monta({ linhas: cheia, irmaos: 1 })));
  chk('com filial, no Simples: a receita é de todos, e as entradas, só deste', /com todos os estabelecimentos da empresa/.test(irm) && /As entradas são só as deste estabelecimento/.test(irm));
  chk('com filial, no Presumido: tudo só deste', /das notas de venda e de serviço deste estabelecimento/.test(visivel(M.htmlDoFaturamento(monta({ linhas: cheia, irmaos: 1, empresa: { ...EMPRESA, regime_tributario: 'Lucro Presumido' } })))));
}
{
  const d = monta({ linhas: cheia.map((l, i) => (i < 5 ? L(l.competencia) : l)), entrada: '2026-05-04' }), h = M.htmlDoFaturamento(d), v = visivel(h);
  chk('os meses do escritório anterior, numa linha, e a nota', /12\/2025 a 04\/2026 escriturado por outro escritório/.test(v) && /Os meses de 12\/2025 a 04\/2026 foram escriturados por outro escritório e não estão no total\./.test(v), v);
  igual('e o total é o dos meses com número', naoFecham(h), []);
  // antes da entrada, o mês com entradas e sem receita também é de lá: "receita de R$ 0,00" num papel seria mentira
  const so = monta({ linhas: cheia.map((l, i) => (i < 4 ? L(l.competencia) : i === 4 ? { ...l, receita_bruta: 0, receita_simples: 0, receita_mercadorias: 0, receita_servicos: 0, devolucoes: 0 } : l)), entrada: '2026-05-04' });
  igual('o mês de antes com entradas e sem receita fica com os do escritório anterior', so.meses.slice(0, 6).map(m => m.fora), ['antes', 'antes', 'antes', 'antes', 'antes', null]);
  chk('e a janela conta das entradas que há nele', M.avisosDoFaturamento(so).some(a => /^Em 04\/2026, antes de a empresa vir, o Domínio tem R\$ [\d.,]+ de entradas e nenhuma receita: o mês ficou com os do escritório anterior\.$/.test(a)), M.avisosDoFaturamento(so));
  const meio = monta({ linhas: cheia.map((l, i) => ([0, 2, 3].includes(i) ? L(l.competencia) : l)), entrada: '2026-05-04' });
  chk('com um mês daqui no meio, a nota diz os dois pedaços', /Os meses de 12\/2025 e de 02\/2026 a 03\/2026 foram escriturados por outro escritório/.test(visivel(M.htmlDoFaturamento(meio))), visivel(M.htmlDoFaturamento(meio)).slice(-400));
  chk('um mês só, no singular', /O mês de 12\/2025 foi escriturado por outro escritório e não está no total\./.test(visivel(M.htmlDoFaturamento(monta({ linhas: cheia.map((l, i) => (i ? l : L(l.competencia))), entrada: '2026-01-05' })))));
  chk('na entrada em diante, o mês sem receita é zero mesmo', monta({ linhas: cheia.map((l, i) => (i === 6 ? L(l.competencia) : l)), entrada: '2026-05-04' }).meses[6].receita === 0);
}
{
  const d = monta({ linhas: cheia, situacao }), h = M.htmlDoFaturamento(d, { entradas: false, parcelamentos: false, assinaturas: true }), v = visivel(h);
  chk('a declaração: quem declara, o CNPJ, o endereço e o período', /Declaração de faturamento Declaramos, para os devidos fins, que a empresa LOJA EXEMPLO DA PRAÇA LTDA ?, inscrita no CNPJ sob o nº 11\.222\.333\/0001-81, com sede em Rua das Hortênsias, 120, Centro, Três Coroas\/RS, obteve a receita bruta relacionada abaixo, de dezembro de 2025 a novembro de 2026, conforme a sua escrituração fiscal\./.test(v), v.slice(0, 600));
  chk('a média mensal, o lugar, o dia e as duas assinaturas', /Média mensal 48\.433,48/.test(v) && /Três Coroas\/RS, 23 de dezembro de 2026\. LOJA EXEMPLO DA PRAÇA LTDA Representante legal Diego Reis Contador, CRC\/RS 090018\/O/.test(v), v.slice(-300));
  chk('o contador é o do contrato e do distrato', CONTRATADA.includes('contador ' + M.CONTADOR.nome.toUpperCase()) && CONTRATADA.includes('sob o nº ' + M.CONTADOR.registro.split(' ').pop()), CONTRATADA);
  chk('sem endereço no cadastro, a frase segue inteira', /sob o nº 11\.222\.333\/0001-81, obteve/.test(visivel(M.htmlDoFaturamento(monta({ linhas: cheia, empresa: { ...EMPRESA, logradouro: null, numero: null, bairro: null, cidade: null, uf: null } }), { assinaturas: true }))));
}
{
  // o que é daqui de dentro não vai no papel, o texto é formal, e o que vem do banco entra escapado
  const casos = [monta({ linhas: cheia, situacao, irmaos: 1, hoje: '2026-12-15' }), monta({ linhas: cheia.slice(7), entrada: '2026-07-01', empresa: { ...EMPRESA, data_abertura: '2026-05-02' } }), monta({ linhas: cheia.map((l, i) => (i < 5 ? L(l.competencia) : l)), entrada: '2026-05-04' })];
  const textos = casos.flatMap(d => [true, false].map(assinaturas => visivel(M.htmlDoFaturamento(d, { assinaturas }))));
  chk('sem o nome de nenhum sistema de dentro', textos.every(t => !/Dom[ií]nio|\bponte\b|sistema/i.test(t)), textos.find(t => /Dom[ií]nio|\bponte\b|sistema/i.test(t)));
  chk('formal: nada de "pra", "pro" ou "você"', textos.every(t => !/(?<!\p{L})(pra|pras|pro|pros|você)(?!\p{L})/iu.test(t)));
  const mau = M.htmlDoFaturamento(monta({ linhas: cheia, empresa: { ...EMPRESA, nome_principal: '<img src=x onerror=alert(1)> "};body{} LTDA', cidade: '<b>X</b>' } }), { assinaturas: true });
  chk('o nome com HTML entra como texto, no corpo, no título e no rodapé', !/<img src=x/.test(mau) && !/<b>X<\/b>/.test(mau) && !/\};body\{/.test(mau.match(/<style>[\s\S]*?<\/style>/)[0].slice(0, 400)), mau.slice(0, 500));
}
igual('o nome do arquivo, só com o que cabe num nome', [M.nomeDoPapel(monta({ linhas: cheia })), M.nomeDoPapel(monta({ linhas: cheia, empresa: { ...EMPRESA, nome_principal: 'A/B & CIA. (FILIAL)' } }), { assinaturas: true })], ['Faturamento 12 meses - LOJA EXEMPLO DA PRAÇA LTDA - 11.2026', 'Declaração de faturamento - A B e CIA. FILIAL - 11.2026']);
{
  const t = M.textoDoFaturamento(monta({ linhas: cheia.map((l, i) => (i < 5 ? L(l.competencia) : l)), entrada: '2026-05-04' }), { entradas: true }).split('\n');
  igual('os números em texto', [t[0], t[1], t[2], t.length], ['Faturamento de LOJA EXEMPLO DA PRAÇA LTDA, de 12/2025 a 11/2026', '12/2025 a 04/2026: escriturado por outro escritório', '05/2026: R$ 48.000,15 (entradas: R$ 21.090,90)', 11]);
}

console.log(falhas ? '\nFALHA: ' + falhas : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
