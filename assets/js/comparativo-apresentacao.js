// ============================================================================
// MACEDO & REIS — A apresentação do estudo pro cliente (29/11/2026, pedido do Samuel: "um local onde possamos clicar pra
// gerar uma apresentação do estudo, gostaria de algo objetivo, de simples entendimento para o cliente e de forma bem
// ilustrada, com imagens por exemplo, e não só coisas escritas").
// Puro: lê a conta do estudo (contaDoEstudo, de comparativo-estudo.js) e devolve o que cada imagem mostra, em palavras de
// cliente: sem os nomes de dentro do sistema (as missões, a ponte, o vigia, de onde veio cada número) e sem artigo de lei.
// O desenho é de comparativo-apresentacao-imagem.js; a janela, de comparativo-apresentacao-janela.js. Nada é gravado.
// São cinco imagens, na ordem de mandar:
// 1. a resposta: o regime recomendado pro ano da decisão, quanto ele economiza e os impostos de cada regime;
// 2. o ano a ano: os últimos 12 meses (pelas regras de hoje), 2027 e 2028;
// 3. pra onde vai o imposto: cada regime por tipo de imposto (sobre as vendas, a folha e o lucro, ou a guia do Simples);
// 4. o que decide: os números da empresa e, quando a escolha é entre o Presumido e o Real, a margem de lucro em que os
//    dois empatam; quando o Simples importa (o recomendado, o de hoje ou o mais barato que não dá), o faturamento contra o
//    limite de R$ 4,8 milhões por ano;
// 5. os próximos passos, com os prazos.
// O recomendado é o mais barato entre os regimes que a empresa pode adotar no ano da decisão. O mais barato da conta pode
// não dar: a entrada no Simples pra 2027 fechou em 15/10/2026; a saída do Simples comunicada depois de 31/12 só vale pro ano
// seguinte; o faturamento que passa do limite; o cadastro que impede o Simples; a troca entre o Presumido e o Real depois
// do primeiro pagamento do IRPJ do ano. Aí a imagem diz quanto ele sairia mais barato e por que não dá.
// A empresa excluída do Simples (a marca do estudo, comparativo-sem-simples.js) tem a apresentação dela, que não recomenda
// regime: comparativo-como-fica.js. Aqui a marca só vale na apresentação de várias empresas, em que uma delas é a excluída.
// Nas imagens, o recomendado é o champanhe (a cor do "Recomendado pra você" dos planos do MEI) e os outros, o cinza-azulado.
// Duas ou mais empresas numa apresentação só: comparativo-apresentacao-grupo.js, que junta as daqui (23/12/2026).
// ============================================================================
import { REGIMES, ROTULO_REGIME, LIMITE_SIMPLES } from './comparativo-motor.js';
import { janelaDaReceita, rotuloComp, exclusaoObrigatoria } from './comparativo-dados.js';
import { isoValida, fmtData } from './rescisao-datas.js';
import { janelaDaEntrada, ultimoDiaDaEntrada } from './rt-prazos.js';
import { primeiroNome, artigo } from './mei-planos.js';

export const TITULO = 'Estudo tributário';
// a economia de menos de 3% do imposto do recomendado: os dois ficam quase empatados, e a imagem diz isso
export const QUASE_EMPATE = 0.03;
// o Simples entra no "o que decide" com o faturamento do ano a partir de 85% do limite (ou passando dele)
export const PERTO_DO_LIMITE = 0.85;

const R = ROTULO_REGIME;
const num = v => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
const texto = v => String(v == null ? '' : v).replace(/\s+/g, ' ').trim();
const cap = t => (t ? t.charAt(0).toUpperCase() + t.slice(1) : '');
const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];

// "R$ 182.300" (o valor do ano, sem os centavos: é estimativa)
export function reais(v) {
  const n = Math.round(num(v));
  return (n < 0 ? '−' : '') + 'R$ ' + Math.abs(n).toLocaleString('pt-BR');
}
// "5,7%" (v em fração)
export function porcento(v, casas = 1) {
  return (num(v) * 100).toLocaleString('pt-BR', { maximumFractionDigits: casas }) + '%';
}
// "R$ 4,8 milhões", "R$ 950 mil"
export function milhoes(v) {
  const n = num(v);
  if (Math.abs(n) < 1e6) return 'R$ ' + Math.round(n / 1000).toLocaleString('pt-BR') + ' mil';
  const m = n / 1e6;
  return 'R$ ' + m.toLocaleString('pt-BR', { maximumFractionDigits: 2 }) + (Math.abs(m) < 2 ? ' milhão' : ' milhões');
}
// "29 de Novembro de 2026" (o jeito do sistema: o mês com maiúscula)
export function dataPorExtenso(iso) {
  if (!isoValida(iso)) return '';
  const [a, m, d] = iso.split('-').map(Number);
  return `${d} de ${MESES[m - 1]} de ${a}`;
}
const mesPorExtenso = comp => (/^\d{4}-\d{2}$/.test(String(comp || '')) ? MESES[Number(comp.slice(5, 7)) - 1].toLowerCase() : '');
// "a, b e c"
function juntar(l) { return l.length <= 1 ? (l[0] || '') : l.slice(0, -1).join(', ') + ' e ' + l[l.length - 1]; }

// ---------- pra onde vai o imposto: os tipos de imposto ----------
// a ordem nos cartões: a guia do Simples primeiro (o que fica fora dela vem depois)
export const GRUPOS = ['das', 'vendas', 'folha', 'lucro'];
// o tipo de cada tributo do motor (os nomes de comparativo-motor.js: DAS, IRPJ, CSLL, PIS, Cofins, CBS, IBS, IPI, ICMS, ISS,
// o INSS, a CPP e a CPRB, e o ICMS e o ISS fora do DAS)
export function grupoDoTributo(t) {
  const s = String(t || '');
  if (/^DAS$/.test(s)) return 'das';
  if (/^(IRPJ|CSLL)\b/.test(s)) return 'lucro';
  if (/INSS|CPP|CPRB/.test(s)) return 'folha';
  return 'vendas';
}
// o nome e o que entra em cada tipo, no ano (em 2027, a CBS e o IBS tomam o lugar do PIS e da Cofins)
export function textosDosGrupos(ano, { ipi = false } = {}) {
  const ipiTxt = ipi ? ' e o IPI' : '';
  return {
    das: { rotulo: 'Guia do Simples (DAS)', desc: 'os impostos juntos, numa guia só, calculada sobre o faturamento' },
    vendas: { rotulo: 'Sobre as vendas', desc: ano >= 2027 ? 'a CBS e o IBS, que tomam o lugar do PIS e da Cofins, o ICMS e o ISS' + ipiTxt : 'o PIS, a Cofins, o ICMS e o ISS' + ipiTxt },
    folha: { rotulo: 'Sobre a folha', desc: 'o INSS da empresa sobre os salários e o pró-labore' },
    lucro: { rotulo: 'Sobre o lucro', desc: 'o Imposto de Renda da empresa (IRPJ) e a CSLL' }
  };
}


// ---------- o que a empresa pode adotar no ano da decisão ----------
// o faturamento do ano ainda não passou do limite do Simples: quem o alcança é a projeção (o ritmo dos últimos meses, o
// crescimento do estudo). As imagens dizem que é projeção; com o limite já passado, é fato
export const limiteProjetado = conta => !!(conta && conta.situacao && !conta.situacao.jaPassou);

// por que não dá pra adotar o regime no ano (null = dá). hoje: 'AAAA-MM-DD' (sem ele, as datas não contam)
function impedimento(g, { atual, ano, hoje, rDec, conta }) {
  const x = rDec[g];
  if (x && x.semOpcao) return 'a empresa foi excluída do Simples Nacional';   // a marca do estudo (comparativo-sem-simples.js)
  const proj = limiteProjetado(conta);
  if (!x || !x.disponivel || x.total == null) return g === 'simples' ? (proj ? 'pela projeção, ' : '') + 'o faturamento passa do limite do Simples (R$ 4,8 milhões por ano)' : 'fica fora desta comparação';
  // a empresa do Simples pode seguir nele (sem o limite e sem o impedimento do cadastro): sair é escolha, com prazo. O Simples
  // fora da comparação (o estudo só do Presumido contra o Real) conta como "pode seguir": a conta não disse que ele acabou
  const sx = rDec.simples;
  const simplesFica = !conta.limite && !conta.vedado && !!sx && (sx.disponivel || !!sx.fora);
  if (g === 'simples') {
    if (conta.limite) return (proj ? 'pela projeção do faturamento de ' : 'pelo faturamento de ') + (ano - 1) + ', a empresa passa do limite do Simples';
    if (conta.vedado) return 'a atividade ou o quadro de sócios impede o Simples hoje';
    if (hoje && (atual === 'presumido' || atual === 'real') && hoje > ultimoDiaDaEntrada(ano)) return 'a entrada no Simples para ' + ano + ' fechou em ' + fmtData(ultimoDiaDaEntrada(ano));
    return null;
  }
  if (hoje && atual === 'simples' && simplesFica && hoje > (ano - 1) + '-12-31') return 'a saída do Simples comunicada agora só vale para ' + (ano + 1);
  if (hoje && (atual === 'presumido' || atual === 'real') && g !== atual && hoje > ano + '-04-30') return 'a escolha de ' + ano + ' já foi feita no primeiro pagamento do IRPJ do ano';
  return null;
}

// ---------- os próximos passos ----------
function proximosPassos({ atual, rec, ano, anos, naoDa, exObr, situacao, semSimples = null }) {
  const out = [];
  const quandoIrpj = g => (g === 'real' ? 'Fevereiro ou abril de ' + ano : 'Abril de ' + ano);
  const prazoIrpj = g => (g === 'real' ? 'no fim de fevereiro, no Real anual, ou no fim de abril, no trimestral' : 'a quota do 1º trimestre, que vence no fim de abril');
  if (atual === 'simples') {
    // a empresa excluída do Simples: não há saída a comunicar, e sim o regime a confirmar e, depois, a volta
    if (semSimples) { /* o passo do IRPJ, embaixo */ }
    else if (exObr) {
      const grupo = situacao && (situacao.porEmpresa || []).length > 1;
      out.push(situacao.jaPassou
        ? { quando: 'Até ' + fmtData(exObr.ate), titulo: 'Comunicar a saída obrigatória do Simples',
          texto: (grupo ? 'Somado às outras empresas dos mesmos sócios, o faturamento' : 'O faturamento') + ' passou do limite de R$ 4,8 milhões por ano: a saída vale a partir de ' + situacao.saiEm + '.' }
        // ainda não passou: quem decide é o faturamento até lá
        : { quando: 'Até ' + fmtData(exObr.ate), titulo: 'Se passar do limite, comunicar a saída do Simples',
          texto: 'No ritmo dos últimos 3 meses, o faturamento' + (grupo ? ', somado às outras empresas dos mesmos sócios,' : '') + ' passa do limite de R$ 4,8 milhões por ano em ' + situacao.passaEm
            + '. Se isso se confirmar, a saída é obrigatória e vale a partir de ' + situacao.saiEm + '; se não, a empresa segue no Simples.' });
    } else if (rec !== 'simples') {
      out.push({ quando: 'Até 31/12/' + (ano - 1), titulo: 'Comunicar a saída do Simples', texto: 'No Portal do Simples, para valer a partir de 01/01/' + ano + '. Depois disso, a saída só vale para ' + (ano + 1) + '.' });
    }
    if (rec !== 'simples') out.push({ quando: quandoIrpj(rec), titulo: 'Confirmar o ' + R[rec], texto: 'O ' + R[rec] + ' se confirma no primeiro pagamento do IRPJ de ' + ano + ' (' + prazoIrpj(rec) + ') e vale para o ano inteiro.' });
    else if (!exObr) out.push({ quando: null, titulo: 'Seguir no Simples Nacional', texto: 'Nada a mudar: a empresa segue no Simples em ' + ano + '.' });
  } else if (atual === 'presumido' || atual === 'real') {
    if (rec === atual) out.push({ quando: quandoIrpj(rec), titulo: 'Seguir no ' + R[rec], texto: 'Nada a mudar: o ' + R[rec] + ' se confirma no primeiro pagamento do IRPJ de ' + ano + ' (' + prazoIrpj(rec) + ') e vale para o ano inteiro.' });
    else if (rec === 'simples') out.push({ quando: 'De ' + janelaDaEntrada(ano), titulo: 'Pedir a entrada no Simples', texto: 'No Portal do Simples, para valer a partir de janeiro de ' + ano + '.' });
    else out.push({ quando: quandoIrpj(rec), titulo: 'Passar para o ' + R[rec], texto: 'A troca se faz no primeiro pagamento do IRPJ de ' + ano + ' (' + prazoIrpj(rec) + ') e vale para o ano inteiro: não é possível trocar no meio do ano.' });
  } else {
    out.push({ quando: null, titulo: 'Escolher o ' + R[rec] + ' para ' + ano, texto: rec === 'simples' ? 'A opção pelo Simples se faz no Portal do Simples, no prazo do caso da empresa.' : 'A escolha se faz no primeiro pagamento do IRPJ de ' + ano + ' (' + prazoIrpj(rec) + ') e vale para o ano inteiro.' });
  }
  // o Simples mais barato que não dá pro ano da decisão porque a janela fechou: a próxima janela, se no ano seguinte a conta
  // também o põe na frente
  const seguinte = anos.find(a => a.ano === ano + 1);
  if (naoDa && naoDa.id === 'simples' && /fechou/.test(naoDa.porque || '') && seguinte && seguinte.melhor === 'simples')
    out.push({ quando: 'De ' + janelaDaEntrada(ano + 1), titulo: 'A entrada no Simples para ' + (ano + 1), texto: 'Se os números seguirem assim, o Simples fica mais barato em ' + (ano + 1) + ': a opção vai de ' + janelaDaEntrada(ano + 1) + '.' });
  const volta = semSimples && semSimples.volta;
  if (volta && volta.simples != null && volta.regime != null && volta.simples < volta.regime)
    out.push({ quando: 'De ' + volta.janela, titulo: 'Pedir a volta ao Simples Nacional', texto: 'Com as pendências que levaram à exclusão regularizadas até lá. O pedido aceito vale a partir de janeiro de ' + volta.ano + '.' });
  out.push({ quando: 'Fim de ' + ano, titulo: 'Rever o estudo', texto: 'Com os números do ano, para conferir se o regime segue sendo o que custa menos em ' + (ano + 1) + '.' });
  return out;
}

// a frase do ano a ano: "Pelas regras de hoje, o Simples Nacional custa menos; em 2027 e 2028, o Lucro Presumido."
// nomeDe: como se chama cada regime na frase (a apresentação do grupo tem mais um, "cada empresa no seu regime")
export function fraseDosAnos(anos, nomeDe = g => 'o ' + R[g]) {
  const seq = (anos || []).filter(a => a && a.melhor);
  if (!seq.length) return '';
  const grupos = [];
  seq.forEach(a => { const g = grupos[grupos.length - 1]; if (g && g.melhor === a.melhor) g.anos.push(a); else grupos.push({ melhor: a.melhor, anos: [a] }); });
  const quando = g => {
    const base = g.anos.some(a => a.base), datas = g.anos.filter(a => !a.base).map(a => String(a.ano));
    return base ? 'pelas regras de hoje' + (datas.length ? ' e em ' + juntar(datas) : '') : 'em ' + juntar(datas);
  };
  if (grupos.length === 1) return (seq.length > 1 ? 'Em todos os cenários' : cap(quando(grupos[0]))) + ', ' + nomeDe(grupos[0].melhor) + ' é o que custa menos.';
  return grupos.map((g, i) => (i === 0 ? cap(quando(g)) + ', ' + nomeDe(g.melhor) + ' custa menos' : quando(g) + ', ' + nomeDe(g.melhor))).join('; ') + '.';
}

// ---------- a apresentação ----------
// conta: o que contaDoEstudo devolve · empresa: o nome que vai nas imagens · hoje: 'AAAA-MM-DD' · serie: a receita datada
// da empresa (o período dos números). Volta null sem o resultado da conta.
export function apresentacaoDoEstudo({ conta, empresa = '', hoje = null, serie = null } = {}) {
  const c = conta && conta.comparacao;
  const d = c && c.decisao;
  if (!c || !d) return null;
  const ano = d.ano;
  const rDec = c.anos.find(r => r.ano === ano);
  if (!rDec) return null;
  const regs = REGIMES.filter(g => (conta.regimes || REGIMES).includes(g));
  const atual = c.entrada && REGIMES.includes(c.entrada.regimeAtual) ? c.entrada.regimeAtual : null;
  const h = isoValida(hoje) ? hoje : null;
  const ctx = { atual, ano, hoje: h, rDec, conta };

  // os regimes no ano da decisão, do mais barato pro mais caro (o que não entra na conta por último)
  const linhas = regs.map(g => {
    const x = rDec[g];
    const total = x && x.disponivel && x.total != null ? x.total : null;
    return { id: g, rotulo: R[g], total, aliquota: total != null && rDec.receita > 0 ? total / rDec.receita : null, hoje: g === atual, impede: impedimento(g, ctx) };
  });
  const porTotal = (a, b) => a.total - b.total;
  const comTotal = linhas.filter(l => l.total != null).sort(porTotal);
  const possiveis = comTotal.filter(l => !l.impede);
  const rec = possiveis[0] || comTotal[0];
  if (!rec) return null;
  linhas.forEach(l => { l.recomendado = l.id === rec.id; });
  const ordem = [...comTotal, ...linhas.filter(l => l.total == null)];
  const melhor = comTotal[0];
  const naoDa = melhor.id !== rec.id ? { id: melhor.id, rotulo: melhor.rotulo, diferenca: rec.total - melhor.total, porque: melhor.impede } : null;

  // a economia: contra o regime de hoje (quando ele ainda dá) ou contra o segundo que dá
  const linhaAtual = linhas.find(l => l.id === atual) || null;
  const segundo = possiveis.find(l => l.id !== rec.id) || null;
  let economia = null;
  if (linhaAtual && linhaAtual.total != null && !linhaAtual.impede && rec.id !== atual) economia = { valor: linhaAtual.total - rec.total, contra: atual, deHoje: true };
  else if (segundo) economia = { valor: segundo.total - rec.total, contra: segundo.id, deHoje: false };
  if (economia) economia.quaseEmpate = rec.total > 0 ? economia.valor / rec.total < QUASE_EMPATE : economia.valor < 1000;
  const fica = rec.id === atual;
  let frase;
  if (!economia) frase = 'É o único regime possível em ' + ano + ' nesta comparação.';
  else if (economia.quaseEmpate) frase = 'de impostos em ' + ano + ': fica quase empatado com o ' + R[economia.contra] + (economia.deHoje ? ', o regime atual.' : '.');
  else frase = 'de impostos em ' + ano + ' do que no ' + R[economia.contra] + (economia.deHoje ? ', o regime atual.' : segundo && possiveis.length > 2 ? ', o segundo mais barato.' : '.');
  const resposta = {
    regime: rec.id, rotulo: rec.rotulo, fica, total: rec.total, aliquota: rec.aliquota,
    selo: 'Recomendado para ' + ano,
    nome: fica ? 'Seguir no ' + rec.rotulo : rec.rotulo,
    destaque: economia ? reais(economia.valor) + ' a menos' : null,
    frase
  };
  // o ano a ano
  const anos = c.anos.map(r => ({
    ano: r.ano, base: r.k === 0,
    rotulo: r.k === 0 ? 'Últimos 12 meses' : String(r.ano),
    sub: r.k === 0 ? 'pelas regras de ' + r.ano : r.ano >= 2027 ? 'com a reforma tributária' : '',
    melhor: r.melhor || null,
    valores: regs.map(g => ({ id: g, total: r[g] && r[g].disponivel && r[g].total != null ? r[g].total : null, ...(r[g] && r[g].semOpcao ? { porque: r.ano === ano ? 'não é opção: a empresa foi excluída' : 'só se voltar ao Simples' } : {}) }))
  }));

  // pra onde vai o imposto, no ano da decisão (o recomendado primeiro)
  const ordemCartoes = [rec, ...comTotal.filter(l => l.id !== rec.id)];
  let temIpi = false;
  const composicao = ordemCartoes.map(l => {
    const soma = {};
    (rDec[l.id].itens || []).forEach(it => {
      const g = grupoDoTributo(it.tributo);
      soma[g] = (soma[g] || 0) + num(it.valor);
      if (/^IPI$/.test(it.tributo) && num(it.valor) > 0.5) temIpi = true;
    });
    return { id: l.id, rotulo: l.rotulo, total: l.total, recomendado: l.recomendado, hoje: l.hoje, partes: GRUPOS.filter(g => num(soma[g]) > 0.5).map(g => ({ grupo: g, valor: soma[g] })) };
  });
  const presentes = GRUPOS.filter(g => composicao.some(x => x.partes.some(p => p.grupo === g)));
  const txt = textosDosGrupos(ano, { ipi: temIpi });
  const legenda = presentes.map(g => ({ grupo: g, ...txt[g] }));
  const temP = composicao.some(x => x.id === 'presumido'), temR = composicao.some(x => x.id === 'real');
  // a opção por fora do Simples (a Reforma): a guia sai sem a CBS e o IBS, que vão pra "Sobre as vendas"
  const porFora = composicao.some(x => x.id === 'simples') && !!(c.entrada && c.entrada.porFora) && ano >= 2027 ? 'No Simples Nacional, a conta considera a CBS e o IBS recolhidos por fora da guia, a opção da empresa.' : '';
  const doLucro = temP && temR ? 'No Lucro Presumido, o IRPJ e a CSLL saem de um lucro fixado por lei, uma parte do faturamento; no Lucro Real, saem do lucro de verdade, o da contabilidade.'
    : temP ? 'No Lucro Presumido, o IRPJ e a CSLL saem de um lucro fixado por lei, uma parte do faturamento.'
      : temR ? 'No Lucro Real, o IRPJ e a CSLL saem do lucro de verdade, o da contabilidade.' : '';
  const notaDoLucro = [doLucro, porFora].filter(Boolean).join(' ') || null;

  // o que decide: os números da empresa
  const e = c.entrada || {};
  const base = c.anos.find(r => r.k === 0) || c.anos[0];
  // (a folha zerada fica de fora: pode ser a que ainda falta no estudo, e "R$ 0" não diz nada ao cliente)
  const numeros = [
    { icone: 'nota', rotulo: 'Faturamento', valor: base.receita },
    num(e.folha) + num(e.proLabore) > 0.5 ? { icone: 'pessoas', rotulo: 'Folha e pró-labore', valor: num(e.folha) + num(e.proLabore) } : null,
    num(e.compras) > 0 ? { icone: 'caixa', rotulo: 'Compras', valor: num(e.compras) } : null,
    atual ? { icone: 'predio', rotulo: 'Regime atual', texto: R[atual] } : null
  ].filter(Boolean);
  // a margem de lucro em que o Real empata com o Presumido, quando a escolha é entre os dois; no estudo do Simples contra o
  // Real, em que ele empata com o Simples
  let margem = null;
  const outro = regs.includes('presumido') ? 'presumido' : 'simples';
  const ep = d.real && d.real.empate ? d.real.empate[outro] : null;
  const entreOsDois = (rec.id === outro || rec.id === 'real') && regs.includes(outro) && regs.includes('real');
  if (ep && !ep.nunca && entreOsDois && rDec[outro].disponivel && rDec.real.disponivel && rDec.receita > 0) {
    const m = d.real.margem, lucro = d.real.lucro;
    const deOnde = d.real.informado ? ', pelo resultado da contabilidade' : ', estimado pelas compras, pela folha e pelas despesas';
    margem = {
      ano, empate: ep.margem, lucroEmpate: ep.lucro, empresa: m, lucro, informado: !!d.real.informado,
      abaixo: 'real', acima: outro, recomendado: rec.id,
      titulo: 'O lucro decide entre o ' + (outro === 'presumido' ? 'Presumido' : 'Simples') + ' e o Real',
      frase: 'Com o lucro abaixo de ' + porcento(ep.margem) + ' do faturamento (cerca de ' + reais(ep.lucro) + ' em ' + ano + '), o Lucro Real custa menos; acima disso, o ' + R[outro] + '.',
      daEmpresa: lucro < 0
        ? 'Pela conta, a empresa tem prejuízo de ' + reais(-lucro) + ' em ' + ano + deOnde + '.'
        : 'Pela conta, o lucro da empresa em ' + ano + ', antes do Imposto de Renda, fica em ' + porcento(m) + ' do faturamento (' + reais(lucro) + ')' + deOnde + '.'
    };
  }
  // o limite do Simples, quando ele importa (é o recomendado, o regime de hoje ou o mais barato que não dá): o faturamento do
  // ano de agora, com o ritmo (modo 'ano'), ou, sem a receita datada, o dos 12 meses da conta (modo 'doze'); os dois com as
  // outras empresas dos mesmos sócios
  let limite = null;
  const s = conta.situacao;
  const importaSimples = !conta.semSimples && regs.includes('simples') && (rec.id === 'simples' || atual === 'simples' || (!!naoDa && naoDa.id === 'simples'));
  if (importaSimples && s && s.limite > 0 && s.ate) {
    const grupo = (s.porEmpresa || []).length > 1;
    const perto = !!s.passaEm || s.projecao >= PERTO_DO_LIMITE * s.limite;
    const comeco = (grupo ? 'Somando as outras empresas dos mesmos sócios, o' : 'O') + ' faturamento de ' + s.ano + ' chega a ' + milhoes(s.acumulado) + ' até ' + mesPorExtenso(s.ate);
    limite = {
      modo: 'ano', ano: s.ano, limite: s.limite, acumulado: s.acumulado, ate: s.ate, projecao: s.projecao, passa: s.passaEm || null, jaPassou: !!s.jaPassou, saiEm: s.saiEm || null, grupo, perto,
      titulo: 'O limite do Simples',
      frase: comeco + (s.passaEm
        ? (s.jaPassou ? ' e passou do limite em ' + s.passaEm + ': ' : '; no ritmo dos últimos 3 meses, passa do limite em ' + s.passaEm + '. Se isso se confirmar, ') + 'a saída do Simples vale a partir de ' + s.saiEm + '.'
        : '; no ritmo dos últimos 3 meses, fecha o ano em ' + milhoes(s.projecao) + (perto ? ', perto' : ', abaixo') + ' do limite de ' + milhoes(s.limite) + '.')
    };
  } else if (importaSimples) {
    const outras = (Array.isArray(e.grupo) ? e.grupo : []).reduce((t, g) => t + num(g && g.receita), 0);
    const total = num(base.receita) + outras;
    limite = {
      modo: 'doze', limite: LIMITE_SIMPLES, acumulado: total, ate: null, projecao: total, passa: null, jaPassou: false, saiEm: null, grupo: outras > 0, perto: total >= PERTO_DO_LIMITE * LIMITE_SIMPLES,
      titulo: 'O limite do Simples',
      frase: (outras > 0 ? 'Somando as outras empresas dos mesmos sócios, o' : 'O') + ' faturamento dos últimos 12 meses é de ' + milhoes(total) + ': ' +
        (total > LIMITE_SIMPLES ? 'acima' : porcento(total / LIMITE_SIMPLES, 0)) + ' do limite do Simples, de ' + milhoes(LIMITE_SIMPLES) + ' por ano.'
    };
  }

  // os próximos passos
  const exObr = !conta.semSimples && atual === 'simples' && regs.includes('simples') && s ? exclusaoObrigatoria(s) : null;
  const passos = proximosPassos({ atual, rec: rec.id, ano, anos, naoDa, exObr, situacao: s, semSimples: conta.semSimples || null });

  // de quando são os números
  const j = janelaDaReceita(serie);
  const periodo = j ? rotuloComp(j.de) + ' a ' + rotuloComp(j.ate) : null;
  const rot = conta.roteiro || {};
  const preliminar = !!rot.provisorio;
  const notas = [
    preliminar ? 'Estudo preliminar: alguns números ainda estão sendo confirmados com a contabilidade, e o resultado pode mudar.' : null,
    'Estimativa feita com os números da empresa ' + (periodo ? 'de ' + periodo : 'dos últimos 12 meses') + '. Os anos de 2027 e 2028 seguem as regras da reforma tributária conhecidas hoje.',
    'Não entram na conta: o imposto sobre os lucros distribuídos aos sócios e as receitas financeiras.'
  ].filter(Boolean);
  const nome = texto(empresa).slice(0, 90);
  return {
    titulo: TITULO, empresa: nome, data: dataPorExtenso(h), hoje: h, ano, periodo, preliminar, regimeAtual: atual, regimes: regs,
    resposta, linhas: ordem, naoDa, economia,
    // o mais barato da conta que não dá no ano da decisão: a frase do ano a ano diz por quê
    anos, fraseDosAnos: fraseDosAnos(anos) + (naoDa && (anos.find(x => x.ano === ano) || {}).melhor === naoDa.id ? ' Porém, ' + naoDa.porque + '.' : ''),
    composicao, legenda, notaDoLucro,
    numeros, margem, limite, limiteProjetado: limiteProjetado(conta),
    passos, notas,
    limiteSimples: LIMITE_SIMPLES
  };
}

// o que falta pra o estudo ficar pronto (as missões que decidem), pra janela avisar a equipe antes de mandar
export function faltasDoEstudo(conta) {
  const rot = conta && conta.roteiro;
  if (!rot || !rot.provisorio) return [];
  return (rot.passos || []).filter(p => p.estado !== 'feito' && p.peso === 'decide').map(p => p.curto || p.titulo);
}

// as compras acima de 80% do faturamento dos 12 meses (a parte, ou null): obra ou equipamento lançado como compra, a compra
// de outra loja ou poucos meses levados a 12 — com elas infladas, o Presumido aparece mais barato que o Simples —, pra
// janela avisar a equipe antes de mandar
export const COMPRAS_ALTAS = 0.8;
export function comprasAltas(conta) {
  const c = conta && conta.comparacao, receita = num(c && c.anos && c.anos[0] && c.anos[0].receita), compras = num(c && c.entrada && c.entrada.compras);
  return receita > 0 && compras > COMPRAS_ALTAS * receita ? compras / receita : null;
}

// ---------- a mensagem pro WhatsApp e o nome dos arquivos ----------
export const IMAGENS = ['a resposta', 'o ano a ano', 'para onde vai o imposto', 'o que decide', 'os próximos passos'];
// o começo da mensagem: "Oi, Maria! Tudo bem? Aqui é a Thalia, da Macedo & Reis Contabilidade."
export function aberturaDaMensagem(cliente = '', quem = '') {
  const pn = primeiroNome(cliente), eu = texto(quem);
  return `Oi${pn ? ', ' + pn : ''}! Tudo bem? ${eu ? `Aqui é ${[artigo(eu), eu].filter(Boolean).join(' ')}, da Macedo & Reis Contabilidade.` : 'Aqui é da Macedo & Reis Contabilidade.'}`;
}
// a mensagem que vai junto das imagens (a janela deixa mudar antes de copiar). cliente: o nome de quem recebe (pra falar com
// ele); quem: o nome de quem manda (o da equipe)
export function mensagemDaApresentacao(a, { cliente = '', quem = '', imagens = IMAGENS.length } = {}) {
  if (!a) return '';
  const L = [];
  L.push(aberturaDaMensagem(cliente, quem));
  L.push('');
  L.push(`Segue o estudo tributário ${a.empresa ? 'da ' + a.empresa : 'da empresa'}, feito com os números ${a.periodo ? 'de ' + a.periodo : 'dos últimos 12 meses'}.`);
  L.push('');
  const r = a.resposta, ec = a.economia;
  // o mais barato da conta que não dá: "entre os regimes que a empresa pode adotar", e o porquê logo depois
  const entre = a.naoDa ? ', entre os regimes que a empresa pode adotar,' : ',';
  let resumo = r.fica ? `Em ${a.ano}${entre} o que custa menos é seguir no ${r.rotulo}` : `Em ${a.ano}${entre} o regime que custa menos é o ${r.rotulo}`;
  if (ec && ec.quaseEmpate) resumo += `, quase empatado com o ${R[ec.contra]} (${reais(ec.valor)} a menos no ano).`;
  else if (ec) resumo += `: cerca de ${reais(ec.valor)} a menos de impostos no ano do que no ${R[ec.contra]}${ec.deHoje ? ', o regime de hoje' : ''}.`;
  else resumo += '.';
  L.push(resumo);
  if (a.naoDa) L.push(`O ${a.naoDa.rotulo} sairia ${reais(a.naoDa.diferenca)} mais barato, mas ${a.naoDa.porque}.`);
  const p = a.passos[0];
  if (p && p.quando && /^Até /.test(p.quando)) L.push(`O primeiro passo tem prazo: ${p.titulo.charAt(0).toLowerCase() + p.titulo.slice(1)} ${p.quando.charAt(0).toLowerCase() + p.quando.slice(1)}.`);
  L.push('');
  L.push(`Nas ${imagens} imagens: ${juntar(IMAGENS.slice(0, imagens))}.`);
  if (a.preliminar) { L.push(''); L.push('É um estudo preliminar: ainda estamos confirmando alguns números com a contabilidade, e o resultado pode mudar.'); }
  L.push('');
  L.push('Qualquer dúvida, me chama por aqui!');
  return L.join('\n');
}
// o nome dos arquivos: "Estudo tributário - Pizzaria (1 de 5).png" e "Estudo tributário - Pizzaria.pdf"
function nomeLimpo(t) {
  return texto(t).replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60).trim();
}
export function nomeDoArquivo(a, i, n) {
  const nm = nomeLimpo(a && a.empresa);
  return `${(a && a.arquivo) || TITULO}${nm ? ' - ' + nm : ''} (${i + 1} de ${n}).png`;
}
export function nomeDoPdf(a) {
  const nm = nomeLimpo(a && a.empresa);
  return `${(a && a.arquivo) || TITULO}${nm ? ' - ' + nm : ''}.pdf`;
}
