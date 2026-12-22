// O resumo da situação fiscal, no papel (assets/js/situacao-relatorio.js, 22/12/2026): node tests/situacao-relatorio.test.mjs
// Os relatórios são INVENTADOS, no formato dos de verdade: tests/fixtures/receita-pdf/relatorios.json.
import fs from 'node:fs';
import { juntar, lerCadin, lerSituacao, somar } from '../assets/js/situacao-pdf.js';
import { htmlDoRelatorio, nomeDoRelatorio, partesDoRelatorio } from '../assets/js/situacao-relatorio.js';

let falhas = 0;
const chk = (msg, cond, visto) => { console.log((cond ? '  ✓ ' : '  ✗ ') + msg + (cond ? '' : ' → ' + JSON.stringify(visto))); if (!cond) falhas++; };
const igual = (msg, veio, quero) => chk(msg, JSON.stringify(veio) === JSON.stringify(quero), veio);
const F = JSON.parse(fs.readFileSync(new URL('./fixtures/receita-pdf/relatorios.json', import.meta.url), 'utf8')), HOJE = '2026-12-22';
const a = lerSituacao(F.situacao.flat()), c = lerCadin(F.cadin.flat()), b = lerSituacao(F.simples.flat()), limpo = lerSituacao(F.limpo.flat());
const J = { os2: juntar({ situacao: a, cadin: c }, HOJE), so1: juntar({ situacao: a }, HOJE), soC: juntar({ cadin: c }, HOJE), simples: juntar({ situacao: b }, HOJE), limpo: juntar({ situacao: limpo }, HOJE) };
const visivel = h => h.replace(/<style>[\s\S]*?<\/style>/, ' ').replace(/<title>.*?<\/title>/, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ');

console.log('As partes:');
igual('numeradas, com o relatório de onde veio cada uma, quanto há e o valor', partesDoRelatorio(J.os2).map(p => [p.n, p.nome, p.fonte, p.quantidade, p.valor]), [
  [1, 'Débitos vencidos', 'A e B', '5 débitos', 3047.2], [2, 'Débitos em processo fiscal, inscritos no Cadin', 'A e B', '5 débitos em 2 processos', 3510], [3, 'Débitos que constam só no relatório do Cadin', 'B', '1 débito', 250],
  [4, 'Parcelamento na Receita Federal', 'A e B', '2 parcelas em atraso', 800], [5, 'Dívida ativa da União, na PGFN', 'A', '2 inscrições negociadas', 'não informado'], [6, 'Débitos a vencer em 24/12/2026', 'A', '2 débitos', 365],
  [7, 'Declarações não entregues', 'A', 'GFIP, 4 períodos', null], [8, 'Certidão', 'A', '', null]]);
{
  const p = partesDoRelatorio(J.os2);
  chk('o débito que está nos dois é dito', p[0].textos.includes('1 débito consta também no relatório do Cadin.'), p[0].textos);
  igual('a parcela em atraso, com o prazo de 30 dias da comunicação do Cadin', p[3].linhas, [['Parcelamento simplificado nº 0211.00001.0000123456.26-01', '2', '11/12/2026', '10/01/2027', 800]]);
  chk('só com a situação fiscal: sem a letra do relatório, e o processo sem o valor', partesDoRelatorio(J.so1).every(x => !x.fonte) && partesDoRelatorio(J.so1)[1].linhas.every(l => l[3] === 'não informado'));
}

console.log('As contas do papel:');
// toda tabela com total soma o total dela, e o quadro do alto soma o total em aberto
for (const [nome, j] of Object.entries(J)) for (const detalhado of [true, false]) {
  const ps = partesDoRelatorio(j, { detalhado }), erradas = [];
  for (const p of ps) {
    if (p.total == null) continue;
    const grupos = p.linhas.filter(l => !Array.isArray(l)).map(l => l.valor), soltas = p.linhas.filter(Array.isArray).map(l => l[l.length - 1]).filter(v => typeof v === 'number');
    if (somar(soltas) !== p.total) erradas.push([p.nome, 'linhas', somar(soltas), p.total]);
    if (grupos.length && somar(grupos) !== p.total) erradas.push([p.nome, 'grupos', somar(grupos), p.total]);
  }
  const quadro = somar(ps.filter(p => p.naReceita && typeof p.valor === 'number').map(p => p.valor));
  chk(nome + (detalhado ? ', débito por débito' : ', resumido') + ': as tabelas e o quadro fecham em ' + j.total, !erradas.length && quadro === j.total, [erradas, quadro]);
}
{
  const cheio = htmlDoRelatorio(J.os2), curto = htmlDoRelatorio(J.os2, { detalhado: false });
  chk('o quadro traz o total em aberto', cheio.includes('Total em aberto na Receita Federal</td><td class="n">7.607,20</td>') && curto.includes('7.607,20'));
  chk('com valor faltando, o total diz que é só do que tem valor', htmlDoRelatorio(J.so1).includes('Total em aberto na Receita Federal, só com os valores informados</td><td class="n">3.847,20</td>'));
  chk('débito por débito: o código, o principal, a multa e os juros; o resumido, uma linha por tributo', /2089-01<\/td>.*1\.000,00<\/td>.*160,00<\/td>.*10,00<\/td>.*1\.170,00/.test(cheio) && !curto.includes('2089-01') && curto.includes('07 e 08/2026'));
}

console.log('Neutro e formal:');
{
  const h = htmlDoRelatorio(J.os2), t = visivel(h), CASA = { nome: 'Escritório de Teste', linhas: ['Registro 000', 'Cidade – UF'], logo: 'https://exemplo.test/logo.png' };
  chk('sem o nome, a logo nem o contato do escritório', !/macedo|reis|crc|<img/i.test(h), (h.match(/.{0,30}(macedo|reis|crc|<img).{0,30}/i) || [])[0]);
  const com = htmlDoRelatorio(J.os2, { escritorio: CASA });
  chk('com o nome do escritório, só quando se pede', com.includes('Escritório de Teste') && com.includes('Registro 000') && com.includes('<img src="https://exemplo.test/logo.png"') && visivel(com).includes(t.slice(t.indexOf('Resumo da situação fiscal'))));
  for (const [nome, j] of Object.entries(J)) { const x = visivel(htmlDoRelatorio(j)).replace(/Imprimir ou salvar em PDF.*?Resumo/, 'Resumo'); chk(nome + ': nada de "pra", "você" nem exclamação', !/\b(pra|pro|pras|pros|vocês?)\b|!/i.test(x), (x.match(/.{0,40}(\bpra\b|\bpro\b|você|!).{0,40}/i) || [])[0]); }
  chk('diz de quais relatórios veio e que só organiza', t.includes('Este resumo reúne as informações de dois relatórios oficiais, os dois emitidos em 22/12/2026') && t.includes('Este resumo apenas organiza as informações dos dois relatórios. Em caso de divergência, valem os relatórios.'));
  chk('com um só, fala dele', visivel(htmlDoRelatorio(J.simples)).includes('Este resumo reúne as informações do relatório de situação fiscal, da Receita Federal e da Procuradoria-Geral da Fazenda Nacional (PGFN), emitido em 15/12/2026.'));
}

console.log('Nada some calado:');
{
  const t = visivel(htmlDoRelatorio(J.simples));
  chk('a linha que a leitura não reconheceu é dita', t.includes('1 linha do relatório original não entrou neste resumo.'));
  chk('a parte que ela não conhece sai com o texto do relatório', t.includes('Arrolamento de Bens') && t.includes('Arrolamento aberto em 01/02/2026'));
  chk('o que não é débito também: a divergência, o cadastro e as declarações', ['Divergência entre a GFIP e a guia paga', 'Inscrição inapta - Omissão de declarações', 'DCTF, a declaração dos tributos federais: janeiro a março de 2022 e dezembro de 2023', 'ECF, a escrituração do IRPJ e da CSLL: 2022 e 2023'].every(x => t.includes(x)), t);
  chk('o débito a caminho da PGFN', t.includes('1 débito está em processo de envio para a dívida ativa da União'));
  chk('o PDF cortado é dito', visivel(htmlDoRelatorio(juntar({ situacao: lerSituacao(F.situacao.slice(0, 2).flat()) }, HOJE))).includes('O arquivo lido não traz o fim do relatório original'));
  chk('sem pendência, diz isso', visivel(htmlDoRelatorio(J.limpo)).includes('O relatório não aponta débito nem pendência na data da emissão.') && !htmlDoRelatorio(J.limpo).includes('class="quadro"'));
}

console.log('O papel:');
{
  const MAU = 'EMPRESA <img src=x onerror="furou()"> "A" \\ } LTDA', j = juntar({ situacao: { ...a, nome: MAU }, cadin: null }, HOJE), h = htmlDoRelatorio(j);
  chk('o que vem do PDF entra como texto', !h.includes('<img') && h.includes('&lt;img src=x onerror=&quot;furou()&quot;&gt;'));
  const css = h.match(/@bottom-left\{content:"([^"]*)"/);
  chk('e não quebra a folha de estilo', !!css && !/[<>\\}"]/.test(css[1]) && css[1].includes('Posição em 22/12/2026'), css && css[1]);
  chk('o cabeçalho do navegador não entra na margem', htmlDoRelatorio(J.os2).includes('@top-left{content:""}'));
  igual('o nome do arquivo', [nomeDoRelatorio(J.os2), nomeDoRelatorio({ ...J.os2, nome: 'A & B <x> LTDA' })], ['Resumo da situação fiscal - MODELO DE TESTE COMERCIAL LTDA', 'Resumo da situação fiscal - A e B x LTDA']);
}

console.log(falhas ? falhas + ' falha(s).' : 'Tudo certo.');
process.exit(falhas ? 1 : 0);
