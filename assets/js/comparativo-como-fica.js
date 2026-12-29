// ============================================================================
// MACEDO & REIS — A apresentação de como ficam os impostos fora do Simples (29/12/2026, o caso que a Thalia trouxe, pelo
// Samuel: a empresa excluída do Simples que não se regularizou, em que a apresentação do estudo dizia que "a melhor opção de
// regime é o SN, porém ela não vai ter essa opção", quando "o objetivo nesse caso específico é mostrar como vai ficar e não
// qual opção é melhor").
// Puro, como o comparativo-apresentacao.js: lê a conta do estudo com a marca (contaDaTela, de comparativo-sem-simples.js) e
// devolve o que cada imagem mostra, em palavras de cliente. Nenhum regime é recomendado: o Simples só aparece como o que a
// empresa paga hoje e, no ano seguinte, como a volta.
// São cinco imagens, na ordem de mandar:
// 1. como ficam os impostos: o regime de 2027, quanto dá por mês contra o de hoje, e quanto de cada R$ 100 vendidos;
// 2. os impostos de 2027, um por um: quanto cada um dá por mês e de quanto em quanto tempo se paga;
// 3. o que muda na rotina: hoje e em 2027, lado a lado (as guias, as notas, as compras, a folha, o Imposto de Renda);
// 4. o ano a ano: os últimos 12 meses, 2027 e 2028, com e sem a volta ao Simples, e os números da conta;
// 5. os próximos passos, com os prazos.
// O desenho é de comparativo-como-fica-imagem.js; a janela, a da apresentação (comparativo-apresentacao-janela.js).
// ============================================================================
import { REGIMES, ROTULO_REGIME, TIPOS } from './comparativo-motor.js';
import { janelaDaReceita, rotuloComp } from './comparativo-dados.js';
import { reais, dataPorExtenso, grupoDoTributo, aberturaDaMensagem } from './comparativo-apresentacao.js';
import { isoValida } from './rescisao-datas.js';
import { RT_COBRANCA } from './rt-prazos.js';

const R = ROTULO_REGIME;
const num = v => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
const texto = v => String(v == null ? '' : v).replace(/\s+/g, ' ').trim();
const juntar = l => (l.length <= 1 ? (l[0] || '') : l.slice(0, -1).join(', ') + ' e ' + l[l.length - 1]);
const pct = v => num(v).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + '%';
// de cada R$ 100,00 vendidos: "R$ 24,94"
export const deCadaCem = aliquota => 'R$ ' + (num(aliquota) * 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const IMAGENS_COMO_FICA = ['como ficam os impostos', 'os impostos um por um', 'o que muda na rotina', 'o ano a ano', 'os próximos passos'];

// o nome e o que é cada tributo do motor, em palavras de cliente (a CBS e o IBS são os da reforma tributária)
const TRIBUTOS = [
  { re: /^ICMS/, nome: 'ICMS', desc: 'estadual, sobre as mercadorias' },
  { re: /^ISS/, nome: 'ISS', desc: 'municipal, sobre os serviços' },
  { re: /^CBS$/, nome: 'CBS', desc: 'federal, toma o lugar do PIS e da Cofins' },
  { re: /^IBS$/, nome: 'IBS', desc: 'estadual e municipal; em 2027, só 0,1%' },
  { re: /^PIS$/, nome: 'PIS', desc: 'federal, sobre as vendas' },
  { re: /^Cofins$/, nome: 'Cofins', desc: 'federal, sobre as vendas' },
  { re: /^IPI$/, nome: 'IPI', desc: 'federal, sobre os produtos da indústria' },
  { re: /^INSS sobre o pró-labore/, nome: 'INSS sobre o pró-labore', desc: 'a parte da empresa' },
  { re: /^INSS/, nome: 'INSS sobre a folha', desc: 'a parte da empresa' },
  { re: /^CPRB/, nome: 'Contribuição sobre a receita (CPRB)', desc: 'no lugar de parte do INSS da folha' },
  { re: /^IRPJ$/, nome: 'Imposto de Renda (IRPJ)', desc: '' },
  { re: /^CSLL$/, nome: 'Contribuição Social (CSLL)', desc: '' }
];
const doTributo = t => TRIBUTOS.find(x => x.re.test(String(t || ''))) || { nome: texto(t), desc: '' };
const ORDEM = ['ICMS', 'ISS', 'CBS', 'IBS', 'IPI', 'PIS', 'Cofins', 'INSS sobre a folha', 'INSS sobre o pró-labore', 'Contribuição sobre a receita (CPRB)', 'Imposto de Renda (IRPJ)', 'Contribuição Social (CSLL)'];

// ---------- 2. os impostos do ano, por tipo ----------
function impostosUmPorUm(rDec, regime) {
  const linhas = new Map();
  (rDec[regime].itens || []).filter(it => num(it.valor) > 0.5).forEach(it => {
    const t = doTributo(it.tributo), g = grupoDoTributo(it.tributo), k = g + '|' + t.nome;
    const l = linhas.get(k) || { grupo: g, nome: t.nome, desc: t.desc, ano: 0 };
    l.ano += num(it.valor); linhas.set(k, l);
  });
  const todas = [...linhas.values()].map(l => ({ ...l, mes: l.ano / 12 })).sort((a, b) => ORDEM.indexOf(a.nome) - ORDEM.indexOf(b.nome));
  const quando = { vendas: 'Sobre as vendas, todo mês', folha: 'Sobre a folha, todo mês', lucro: regime === 'real' ? 'Sobre o lucro, por trimestre ou por ano' : 'Sobre o lucro, a cada trimestre' };
  return ['vendas', 'folha', 'lucro'].map(g => {
    const ls = todas.filter(l => l.grupo === g), ano = ls.reduce((t, l) => t + l.ano, 0);
    return { grupo: g, rotulo: quando[g], linhas: ls, ano, mes: ano / 12 };
  }).filter(g => g.linhas.length);
}

// ---------- 3. o que muda na rotina ----------
// só o que é certo pra empresa: as notas e as compras pelo que ela vende (mercadoria, serviço), a folha quando ela tem e o
// INSS está mesmo dentro da guia (o Anexo IV já o paga à parte)
function rotina({ e, base, ano, regime }) {
  const ats = (e.atividades || []).filter(a => num(a.receita) > 0);
  // (a mercadoria que sai toda com ICMS-ST, ou sem ICMS, não o destaca)
  const deMercadoria = ats.some(a => ((TIPOS[a.tipo] || {}).tributo === 'icms' || a.tributo === 'icms') && num(a.pctST) < 95 && (a.aliqIcms == null || num(a.aliqIcms) > 0));
  const jaPagaInss = (base.simples.itens || []).some(it => /^CPP fora do DAS/.test(it.tributo) && num(it.valor) > 0.5);
  const destaque = juntar([deMercadoria ? 'o ICMS' : null, 'a CBS', 'o IBS'].filter(Boolean));
  return [
    { icone: 'guia', titulo: 'As guias', hoje: 'Uma por mês, com todos os impostos juntos.', depois: 'Uma para cada imposto, com vencimentos diferentes.' },
    { icone: 'nota', titulo: 'As notas fiscais', hoje: 'Emitidas pelo Simples, sem os impostos destacados.', depois: 'Emitidas pelo regime normal, com ' + destaque + ' destacados.' },
    { icone: 'caixa', titulo: 'As compras', hoje: 'Não abatem os impostos da empresa.', depois: 'Com nota fiscal, abatem ' + destaque + ' das vendas.' },
    num(e.folha) + num(e.proLabore) > 0.5 && !jaPagaInss
      ? { icone: 'pessoas', titulo: num(e.folha) > 0.5 ? 'A folha' : 'O pró-labore', hoje: 'O INSS da empresa já está dentro da guia do Simples.', depois: 'O INSS da empresa é pago à parte, todo mês.' } : null,
    { icone: 'grafico', titulo: 'O Imposto de Renda', hoje: 'Dentro da guia do Simples.',
      depois: regime === 'real' ? 'Calculado sobre o lucro da contabilidade, com a CSLL.' : 'A cada trimestre, com a CSLL, sobre um lucro fixado por lei.' },
    { icone: 'lista', titulo: 'As declarações', hoje: 'Poucas: a principal é a do Simples.', depois: 'Mais declarações, todo mês, à Receita Federal e ao Estado.' }
  ].filter(Boolean);
}

// ---------- 5. os próximos passos ----------
function passosDe({ ano, regime, hoje, volta, ganho, hojeAliq, depoisAliq }) {
  const antes = !hoje || hoje < ano + '-01-01';
  const out = [
    { quando: antes ? 'Antes da primeira venda de ' + ano : 'O quanto antes', titulo: 'Ajustar a emissão das notas fiscais',
      texto: 'O sistema que emite as notas precisa estar no regime normal, com os impostos destacados. A nota emitida pelo Simples depois da exclusão fica errada.' },
    { quando: antes ? 'Janeiro de ' + ano : null, titulo: 'Rever os preços de venda',
      texto: 'De cada R$ 100,00 vendidos, os impostos passam de ' + deCadaCem(hojeAliq) + ' para ' + deCadaCem(depoisAliq) + '. Os preços e as despesas precisam caber nessa conta.' },
    { quando: regime === 'real' ? 'Fevereiro ou abril de ' + ano : 'Abril de ' + ano, titulo: 'Confirmar o ' + R[regime],
      texto: 'O regime se confirma no primeiro pagamento do Imposto de Renda de ' + ano + (regime === 'real' ? '' : ', o do 1º trimestre, que vence no fim de abril,') + ' e vale para o ano inteiro.' }
  ];
  if (volta && ganho > 0) out.push({ quando: 'De ' + volta.janela, titulo: 'Pedir a volta ao Simples Nacional',
    texto: 'Com as pendências que levaram à exclusão regularizadas até lá' + (volta.impedida ? ' e sem os impedimentos do cadastro' : '') + '. O pedido aceito vale a partir de janeiro de ' + volta.ano + '.' });
  out.push({ quando: 'Fim de ' + ano, titulo: 'Rever o estudo', texto: 'Com os números do ano, para planejar ' + (ano + 1) + '.' });
  return out;
}

// ---------- a apresentação ----------
// conta: a de contaDaTela com a marca (conta.semSimples) · empresa: o nome que vai nas imagens · hoje: 'AAAA-MM-DD' · serie:
// a receita datada da empresa (o período dos números). Volta null sem a marca ou sem o resultado da conta.
export function comoFicaDoEstudo({ conta, empresa = '', hoje = null, serie = null } = {}) {
  const s = conta && conta.semSimples, c = conta && conta.comparacao;
  if (!s || !c) return null;
  const { ano, regime } = s, e = c.entrada || {};
  const base = c.anos.find(r => r.k === 0), rDec = c.anos.find(r => r.ano === ano), r2 = c.anos.find(r => r.ano === ano + 1) || null;
  if (!base || !rDec || !base.simples || base.simples.total == null || !rDec[regime].disponivel) return null;
  const h = isoValida(hoje) ? hoje : null, nome = R[regime];
  // depois da virada, "hoje" já é fora do Simples: as imagens dizem o ano em que ela estava nele
  const jaSaiu = !!h && h >= ano + '-01-01';
  const antes = { quando: jaSaiu ? 'Em ' + (ano - 1) : 'Hoje', total: base.simples.total, mes: base.simples.total / 12, aliquota: base.receita > 0 ? base.simples.total / base.receita : 0, receita: base.receita };
  const depois = { total: rDec[regime].total, mes: rDec[regime].total / 12, aliquota: rDec.receita > 0 ? rDec[regime].total / rDec.receita : 0, receita: rDec.receita };
  const outro = s.outro ? { regime: s.outro, rotulo: R[s.outro], total: rDec[s.outro].total } : null;
  const j = janelaDaReceita(serie);
  const periodo = j ? rotuloComp(j.de) + ' a ' + rotuloComp(j.ate) : null;

  // o ano a ano: os últimos 12 meses, o ano da mudança e o seguinte, com e sem a volta
  const volta = s.volta && s.volta.simples != null && s.volta.regime != null ? s.volta : null;
  const ganho = volta ? volta.regime - volta.simples : 0;
  const bloco = (rotulo, sub, receita, valores) => ({ rotulo, sub, receita, valores: valores.map(v => ({ ...v, aliquota: receita > 0 ? v.total / receita : 0 })) });
  const anos = [
    bloco('Últimos 12 meses', periodo || '', base.receita, [{ id: 'hoje', rotulo: 'Simples Nacional', total: antes.total }]),
    bloco(String(ano), 'fora do Simples', rDec.receita, [{ id: 'fica', rotulo: nome, total: depois.total }])
  ];
  if (r2 && r2[regime].disponivel) anos.push(bloco(String(ano + 1), '', r2.receita, [{ id: 'fica', rotulo: nome, total: r2[regime].total }, volta ? { id: 'volta', rotulo: 'Se voltar ao Simples', total: volta.simples } : null].filter(Boolean)));
  const fraseDaVolta = !volta ? null
    : ganho > 0.03 * volta.regime
      ? 'Em ' + volta.ano + ', a empresa pode voltar ao Simples Nacional: o pedido é feito de ' + volta.janela + ', com as pendências regularizadas. Pela conta, seriam cerca de ' + reais(ganho) + ' a menos de impostos no ano.'
      : ganho > 0 ? 'Em ' + volta.ano + ', a empresa pode voltar ao Simples Nacional, com o pedido feito de ' + volta.janela + ' e as pendências regularizadas. Pela conta, os impostos ficariam parecidos.'
        : 'Pela conta, em ' + volta.ano + ' o ' + nome + ' custa menos do que voltar ao Simples Nacional.';

  // os números da conta
  const cresce = num(e.crescimentoReceita), folha = num(e.folha) + num(e.proLabore);
  const numeros = [
    { icone: 'nota', rotulo: 'Faturamento em 12 meses', valor: base.receita },
    Math.abs(rDec.receita - base.receita) > 0.005 * base.receita ? { icone: 'grafico', rotulo: 'Faturamento previsto em ' + ano, valor: rDec.receita } : null,
    folha > 0.5 ? { icone: 'pessoas', rotulo: 'Folha e pró-labore em 12 meses', valor: folha } : null,
    num(e.compras) > 0 ? { icone: 'caixa', rotulo: 'Compras em 12 meses', valor: num(e.compras) } : null
  ].filter(Boolean);

  const preliminar = !!(conta.roteiro && conta.roteiro.provisorio);
  const temReforma = (rDec[regime].itens || []).some(it => /^(CBS|IBS)$/.test(it.tributo) && num(it.valor) > 0.5);
  const notas = [
    preliminar ? 'Estudo preliminar: alguns números ainda estão sendo confirmados com a contabilidade, e o resultado pode mudar.' : null,
    'Estimativa feita com os números da empresa ' + (periodo ? 'de ' + periodo : 'dos últimos 12 meses') + (cresce ? ', com o faturamento ' + (cresce > 0 ? 'crescendo ' : 'caindo ') + pct(Math.abs(cresce)) + ' ao ano' : '') + '. Os valores por mês são a média do ano.',
    temReforma && ano === 2027 ? 'A CBS e o IBS começam a ser cobrados em ' + RT_COBRANCA.inicio + ', por decisão do Supremo Tribunal Federal que o Plenário ainda vai confirmar; até lá, seguem o PIS e a Cofins. A conta considera os dois tributos novos no ano inteiro.' : null,
    'Não entram na conta: o imposto sobre os lucros distribuídos aos sócios e as receitas financeiras.'
  ].filter(Boolean);

  return {
    comoFica: true, titulo: 'Como ficam os impostos em ' + ano, arquivo: 'Impostos em ' + ano,
    empresa: texto(empresa).slice(0, 90), data: dataPorExtenso(h), hoje: h, ano, periodo, preliminar, regimeAtual: 'simples',
    regimes: REGIMES.filter(g => (conta.regimes || REGIMES).includes(g)),
    resposta: {
      regime, rotulo: nome, total: depois.total, aliquota: depois.aliquota, fica: false,
      selo: 'A partir de 1º de janeiro de ' + ano,
      nome, destaque: reais(depois.mes) + ' por mês, em média',
      frase: 'A empresa foi excluída do Simples Nacional e, em ' + ano + ', paga os impostos pelo ' + nome + '. Nos últimos 12 meses, no Simples, a média foi de ' + reais(antes.mes) + ' por mês.'
    },
    antes, depois, outro, jaSaiu,
    subDosImpostos: (jaSaiu ? 'No Simples, era uma guia só. No ' : 'Hoje é uma guia só. No ') + nome + ', cada imposto tem o seu cálculo.',
    notaDoOutro: outro ? 'O outro regime possível em ' + ano + ', o ' + outro.rotulo + ', daria ' + reais(outro.total) + ' de impostos no ano.' : null,
    impostos: impostosUmPorUm(rDec, regime),
    rotina: rotina({ e, base, ano, regime }),
    anos, volta, ganho, fraseDaVolta, numeros,
    passos: passosDe({ ano, regime, hoje: h, volta, ganho, hojeAliq: antes.aliquota, depoisAliq: depois.aliquota }),
    notas
  };
}

// a mensagem que vai junto das imagens (a janela deixa mudar antes de copiar): no tom da conversa, como a da apresentação
export function mensagemDoComoFica(a, { cliente = '', quem = '' } = {}) {
  if (!a || !a.comoFica) return '';
  const L = [aberturaDaMensagem(cliente, quem), ''];
  L.push(`Segue o estudo de como ficam os impostos ${a.empresa ? 'da ' + a.empresa : 'da empresa'} em ${a.ano}, feito com os números ${a.periodo ? 'de ' + a.periodo : 'dos últimos 12 meses'}.`, '');
  L.push(`Como a empresa foi excluída do Simples Nacional, ${a.jaSaiu ? 'desde' : 'a partir de'} janeiro ela paga pelo ${a.resposta.rotulo}: a média vai de ${reais(a.antes.mes)} pra ${reais(a.depois.mes)} por mês.`);
  if (a.volta && a.ganho > 0) L.push(`Dá pra pedir a volta ao Simples de ${a.volta.janela}, pra valer em ${a.volta.ano}, com as pendências regularizadas até lá.`);
  L.push('', `Nas ${IMAGENS_COMO_FICA.length} imagens: ${juntar(IMAGENS_COMO_FICA)}.`);
  if (a.preliminar) L.push('', 'É um estudo preliminar: ainda estamos confirmando alguns números com a contabilidade, e o resultado pode mudar.');
  L.push('', 'Qualquer dúvida, me chama por aqui!');
  return L.join('\n');
}
