// ============================================================================
// MACEDO & REIS — Reforma Tributária · a apresentação pro cliente (18/12/2026, o "Pode fazer a apresentação sim" do
// Samuel, no lugar do relatório do cliente: "a ideia da apresentação era já estar aparecendo no perfil de todos os
// clientes"). O que cada imagem diz, a mensagem pro WhatsApp e o nome dos arquivos; o desenho fica em
// rt-apresentacao-imagem.js e a janela em rt-apresentacao-janela.js. Puro, sem DOM: testado por
// tests/rt-apresentacao.test.mjs.
//
// Vale pra toda empresa da campanha, com ou sem a simulação:
//   · o regime de 2027 é o do portal — a opção por fora registrada (status opcao_registrada) é por fora; o resto, por
//     dentro. A decisão diferente do portal, e a simulação que diz o contrário do regime, viram aviso na janela (antes de
//     mandar), nunca texto nas imagens;
//   · com a simulação que tem conclusão (o motor rodado de novo na entrada gravada, com a confiança de quando foi gravada), as
//     imagens trazem os números: o que a empresa paga por mês em cada caminho, o crédito dos clientes empresa e a régua de
//     para quem a empresa vende; sem ela (ou sem conclusão), a imagem do meio explica como funciona a escolha, sem número;
//   · a última imagem diz o que muda em 2027, pelo caminho da empresa: o começo da cobrança (RT_COBRANCA), as notas fiscais
//     (RT_NOTAS: quem fica no DAS, em março; quem está por fora, já em janeiro, como teste) e as próximas janelas
//     (janelasDoAno de rt-prazos.js).
// O texto das imagens é formal (o teste confere: sem "pra", "pro" e "você"); a mensagem do WhatsApp segue o tom de conversa.
// ============================================================================
import { quadroDosCaminhos, zonasDaCarteira, vereditoEmPalavras, tipoDoResultado, brl, pct, semNbsp } from './rt-explicado.js';
import { RT_NOTAS, RT_COBRANCA, janelasDoAno } from './rt-prazos.js';
import { fmtData, isoValida } from './rescisao-datas.js';
import { primeiroNome, artigo } from './mei-planos.js';

export const TITULO = 'A Reforma Tributária em 2027';
const MEIO_CENTAVO = 0.005;
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const texto = v => String(v == null ? '' : v).replace(/\s+/g, ' ').trim();
const juntar = l => (l.length <= 1 ? (l[0] || '') : l.slice(0, -1).join(', ') + ' e ' + l[l.length - 1]);
const dm = iso => fmtData(iso).slice(0, 5);

// o regime de 2027, pelo portal: a opção por fora registrada é por fora (até o fim do cancelamento ela ainda pode cair)
export const regimeEm2027 = caso => (caso && caso.status === 'opcao_registrada' ? 'fora' : 'dentro');

// a simulação que vale pra apresentação: a que tem conclusão (sem ela, a conta é só referência e não vai pro cliente)
export const simulacaoQueVale = sim => !!(sim && sim.r && sim.ent && sim.conclusao !== 'sem_conclusao');

// os avisos da janela, antes de mandar (texto puro): a decisão diferente do portal, a simulação que diz o contrário do
// regime, a simulação sem conclusão ou que falta, e o cancelamento ainda aberto
export function avisosDoCaso({ caso, sim = null, hoje = null } = {}) {
  const av = [];
  if (!caso) return av;
  const reg = regimeEm2027(caso);
  if (caso.decisao === 'por_dentro' && reg === 'fora') av.push('A decisão é ficar com tudo no DAS, mas a opção por fora segue registrada no portal: as imagens saem como por fora. Cancele no portal (e marque na ficha) antes de mandar.');
  if (caso.decisao === 'por_fora' && reg === 'dentro') av.push('A decisão é por fora, mas a ficha não tem a opção registrada no portal: as imagens saem com tudo no DAS. Confira a etapa antes de mandar.');
  if (sim && sim.r && sim.conclusao === 'sem_conclusao') av.push('A simulação gravada não tem conclusão (faltam dados que decidem): as imagens saem sem os números da empresa.');
  else if (simulacaoQueVale(sim)) {
    const t = tipoDoResultado(sim.r);
    if (reg === 'dentro' && t === 'fora') av.push('A simulação diz que vale pagar por fora, e a empresa fica com tudo no DAS: confira a decisão antes de mandar, porque os números da imagem 2 mostram o caminho por fora mais barato.');
    // (o crédito a mais dos clientes não basta: no "fica no DAS" ele já foi pesado e não cobre o custo a mais)
    if (reg === 'fora' && t === 'dentro') av.push('A simulação diz para ficar no DAS, e a empresa está por fora: confira a decisão antes de mandar, porque a imagem 3 mostra a empresa na faixa do "tudo no DAS".');
    if (sim.conclusao === 'a_confirmar') av.push('A simulação tem números a confirmar: as imagens dizem que os valores são estimados.');
  } else av.push('A empresa não tem simulação gravada: as imagens explicam a escolha sem os números dela.');
  if (hoje && isoValida(hoje) && hoje <= '2026-12-20' && hoje >= '2026-11-03' && reg === 'fora')
    av.push('A opção por fora ainda pode ser cancelada até 20/12/2026: se ela cair, abra a apresentação de novo.');
  return av;
}

// "dezembro de 2026"
function mesDoAno(hoje) {
  if (!hoje || !isoValida(hoje)) return '';
  return MESES[+hoje.slice(5, 7) - 1] + ' de ' + hoje.slice(0, 4);
}
const comMaiuscula = t => (t ? t.charAt(0).toUpperCase() + t.slice(1) : t);

// ============================================================================
// apresentacaoDoCaso({ empresa, caso, sim, hoje }) → o que as imagens dizem
//   caso: { status, decisao, perfil_validado, sinal_b2b } · sim: { ent, r, conclusao } ou null (o motor rodado na
//   entrada gravada) · hoje: 'AAAA-MM-DD'
// ============================================================================
export function apresentacaoDoCaso({ empresa = '', caso = null, sim = null, hoje = null } = {}) {
  if (!caso) return null;
  const reg = regimeEm2027(caso);
  const vale = simulacaoQueVale(sim);
  const nome = texto(empresa);
  const a = {
    titulo: TITULO, empresa: nome, data: comMaiuscula(mesDoAno(hoje)), regime: reg, comNumeros: vale,
    estimativa: vale && sim.conclusao === 'a_confirmar',
    resposta: null, barras: null, caminhos: null, decide: null, escolha: null, passos: [], notas: [], imagens: []
  };

  // ---------- 1. a resposta ----------
  const r = {
    selo: 'O caminho da empresa em 2027',
    nome: reg === 'dentro' ? 'A CBS e o IBS dentro do DAS' : 'A CBS e o IBS por fora do DAS',
    destaque: null,
    frase: reg === 'dentro'
      ? 'A empresa segue no Simples Nacional, com uma guia só, como hoje: a CBS e o IBS entram no lugar do PIS e da Cofins dentro do DAS.'
      : 'A empresa segue no Simples Nacional. Só a CBS e o IBS passam a ser apurados à parte, e os clientes empresa aproveitam o crédito cheio na compra.'
  };
  let q = null, l = null;
  if (vale) {
    q = quadroDosCaminhos(sim.r, sim.ent);
    // o que a empresa paga por mês em cada caminho (o semestre ÷ 6), e o crédito dos clientes empresa; o destaque também
    // por mês, como as barras logo embaixo dele
    const f = 1 / 6;
    const porMes = q.mesesIguais ? 'por mês' : 'por mês, em média';
    const dif = q.diferenca * f;                                  // o custo por fora menos o de tudo no DAS
    const ganho = (q.fora.aproveitado - q.dentro.aproveitado) * f; // o crédito a mais dos clientes empresa, por fora
    if (reg === 'dentro' && dif > MEIO_CENTAVO) r.destaque = brl(dif) + ' ' + porMes + ' a menos do que por fora';
    else if (reg === 'fora' && dif < -MEIO_CENTAVO) r.destaque = brl(-dif) + ' ' + porMes + ' a menos do que no DAS';
    else if (reg === 'fora' && ganho > MEIO_CENTAVO) r.destaque = brl(ganho) + ' ' + porMes + ' a mais de crédito aos clientes empresa';
    a.barras = {
      titulo: 'O que a empresa paga ' + porMes,
      sub: 'A partir de ' + RT_COBRANCA.mes + ', com os números da empresa.',
      linhas: [
        { id: 'dentro', rotulo: 'Tudo no DAS', valor: q.dentro.total * f, escolhido: reg === 'dentro' },
        { id: 'fora', rotulo: 'CBS e IBS por fora', valor: q.fora.total * f, escolhido: reg === 'fora' }
      ]
    };
    // ---------- 2. os dois caminhos ----------
    l = q;
    const o = q.fora, d = q.dentro;
    const linhasFora = [
      { rotulo: 'DAS sem a CBS e o IBS', valor: o.das * f },
      { rotulo: 'CBS e IBS sobre as vendas', valor: o.debito * f },
      { rotulo: 'Crédito das compras', valor: -o.credito * f }
    ];
    if (o.estoque > MEIO_CENTAVO) linhasFora.push({ rotulo: 'Crédito do estoque', valor: -o.estoque * f });
    const dc = (o.total - d.total) * f, sobra = o.sobra * f;
    let fecho = Math.abs(dc) < MEIO_CENTAVO ? 'Os dois caminhos saem pelo mesmo valor ' + porMes + '.'
      : 'Por fora, a empresa paga ' + brl(Math.abs(dc)) + (dc > 0 ? ' a mais ' : ' a menos ') + porMes + '.';
    if (sobra > MEIO_CENTAVO) fecho += ' Fica ainda com ' + brl(sobra) + ' ' + porMes + ' de crédito para abater depois.';
    a.caminhos = {
      porMes,
      dentro: { rotulo: 'Tudo no DAS', sub: 'O padrão do Simples Nacional.', linhas: [{ rotulo: 'DAS, com a CBS e o IBS', valor: d.das * f }], total: d.total * f, cliente: d.aproveitado * f, escolhido: reg === 'dentro' },
      fora: { rotulo: 'CBS e IBS por fora', sub: 'O resto dos tributos segue no DAS.', linhas: linhasFora, total: o.total * f, cliente: o.aproveitado * f, escolhido: reg === 'fora' },
      rotuloCliente: q.pctPJ > 0 ? 'Crédito que os clientes empresa aproveitam' : 'Crédito aos clientes empresa (hoje, sem vendas a empresas)',
      fecho
    };
    // ---------- 3. o que decide ----------
    const zonas = zonasDaCarteira(sim.ent);
    const v = vereditoEmPalavras(sim.r, sim.ent, zonas, { conclusao: sim.conclusao });
    a.decide = {
      faixas: zonas.faixas.map(z => ({ k: z.k, de: z.de, ate: z.ate, rotulo: { dentro: 'tudo no DAS', se: 'depende dos clientes', fora: 'por fora' }[z.k] })),
      viradas: zonas.viradas.map(x => ({ em: x.em })),
      hoje: q.pctPJ,
      frase: formal(v.depois)
    };
  } else {
    // sem os números: por que a escolha da empresa faz sentido, em termos gerais (o sinal de quem compra só com o perfil
    // validado: sem ele, o sinal pode ser o padrão da tela)
    const porque = [];
    const b2b = caso.perfil_validado ? +caso.sinal_b2b : null;
    if (reg === 'dentro') {
      if (b2b === 0) porque.push('As vendas são, em sua maior parte, para consumidor final, que não aproveita o crédito da CBS e do IBS.');
      porque.push('A CBS e o IBS por fora compensam quando boa parte das vendas vai para empresas que aproveitam o crédito e quando as compras também geram crédito.');
      porque.push('Com tudo no DAS, a empresa continua com uma guia só e sem apuração à parte.');
    } else {
      if (b2b === 2) porque.push('As vendas são, em sua maior parte, para empresas, que aproveitam o crédito da CBS e do IBS.');
      porque.push('Por fora, os clientes empresa aproveitam o crédito cheio da CBS e do IBS, e a empresa aproveita o crédito das compras.');
      porque.push('A CBS e o IBS são apurados todo mês, à parte do DAS, e o escritório cuida dessa apuração.');
    }
    a.porque = porque;
    a.escolha = {
      titulo: 'Como funciona a escolha',
      sub: 'A empresa segue no Simples Nacional nos dois caminhos: muda só a forma de pagar a CBS e o IBS.',
      lados: [
        { id: 'dentro', rotulo: 'Tudo no DAS', escolhido: reg === 'dentro', itens: ['Uma guia só, como hoje.', 'A CBS e o IBS pela alíquota do Simples, dentro do DAS.', 'O cliente empresa aproveita só a parte da CBS e do IBS que está no DAS.'] },
        { id: 'fora', rotulo: 'CBS e IBS por fora', escolhido: reg === 'fora', itens: ['O DAS sem a CBS e o IBS, e a apuração deles todo mês.', 'A CBS e o IBS pela alíquota cheia, com o crédito das compras.', 'O cliente empresa aproveita o crédito cheio.'] }
      ],
      quando: 'Por fora compensa quando boa parte das vendas vai para empresas do regime regular, que aproveitam o crédito, e quando as compras também geram crédito. Para quem vende sobretudo a consumidor final, tudo no DAS costuma ser o caminho mais simples e econômico.'
    };
  }
  a.resposta = r;

  // ---------- 4. o que muda em 2027 e os próximos passos ----------
  const marco = janelasDoAno(2027).find(j => j.tipo === 'opcao' && j.mes === 'março');
  const setembro = janelasDoAno(2027).find(j => j.tipo === 'opcao' && j.mes === 'setembro');
  const comeca = { quando: RT_COBRANCA.inicio, titulo: 'A CBS e o IBS começam',
    texto: reg === 'dentro' ? 'No DAS, a CBS e o IBS ocupam o lugar do PIS e da Cofins. A empresa segue com uma guia só.'
      : 'A empresa passa a apurar a CBS e o IBS todo mês, à parte do DAS, com o crédito das compras. O escritório faz a apuração.' };
  const notas = reg === 'dentro'
    ? { quando: RT_NOTAS.dentro, titulo: 'As notas fiscais mudam', texto: 'As notas de serviço (NFS-e) e de mercadoria (NF-e e NFC-e) passam a trazer os campos da CBS e do IBS. O emissor de notas precisa estar atualizado.' }
    : { quando: RT_NOTAS.fora, titulo: 'As notas fiscais mudam, como teste', texto: 'As notas de serviço (NFS-e) e de mercadoria (NF-e e NFC-e) passam a trazer a CBS e o IBS. Até ' + RT_COBRANCA.testeAte + ' é apenas um teste, sem valor a pagar. O emissor de notas precisa estar atualizado.' };
  a.passos = [
    ...(reg === 'dentro' ? [comeca, notas] : [notas, comeca]),
    { quando: 'De ' + dm(marco.de) + ' a ' + fmtData(marco.ate), titulo: 'A próxima janela de escolha',
      texto: (reg === 'dentro' ? 'A empresa pode optar pela CBS e pelo IBS por fora' : 'A empresa pode renunciar e voltar com tudo para o DAS')
        + ', com efeito a partir de ' + fmtData(marco.efeito) + '. Em setembro há nova janela, com efeito em ' + fmtData(setembro.efeito) + '. O escritório revisa a conta antes de cada uma.' }
  ];
  if (vale) a.notas.push((a.estimativa ? 'Valores estimados, com números ainda a confirmar' : 'Valores estimados') + ', para os meses com a cobrança em vigor, com os números da empresa e as alíquotas de 2027.');
  a.notas.push('As datas são as das normas em vigor em ' + (mesDoAno(hoje) || 'dezembro de 2026') + '. O início da cobrança em ' + RT_COBRANCA.inicio + ' decorre de decisão do Supremo Tribunal Federal, que o Plenário ainda vai confirmar.');

  a.imagens = vale ? ['A resposta', 'Os dois caminhos', 'Para quem a empresa vende', 'O que muda em 2027'] : ['A resposta', 'Como funciona a escolha', 'O que muda em 2027'];
  return a;
}

// a frase do veredito no tom formal das imagens (as do rt-explicado são da tela: "Hoje: 43%." fica; "pra" não aparece nelas,
// mas a troca garante)
function formal(t) {
  return texto(t).replace(/\bpra\b/g, 'para').replace(/\bpro\b/g, 'para o');
}

// ============================================================================
// a mensagem pro WhatsApp: o resumo, quantas imagens e o que cada uma traz. cliente: o nome de quem recebe; quem: quem manda
// ============================================================================
export function mensagemDaApresentacao(a, { cliente = '', quem = '' } = {}) {
  if (!a) return '';
  const pn = primeiroNome(cliente);
  const eu = texto(quem);
  const L = [];
  L.push(`Oi${pn ? ', ' + pn : ''}! Tudo bem? ${eu ? `Aqui é ${[artigo(eu), eu].filter(Boolean).join(' ')}, da Macedo & Reis Contabilidade.` : 'Aqui é da Macedo & Reis Contabilidade.'}`);
  L.push('');
  const de = a.empresa ? 'a ' + a.empresa : 'a empresa';
  L.push(a.regime === 'dentro'
    ? `Segue o resumo de como fica ${de} com a Reforma Tributária em 2027: a CBS e o IBS seguem dentro do DAS, com uma guia só, como hoje.`
    : `Segue o resumo de como fica ${de} com a Reforma Tributária em 2027: a CBS e o IBS passam a ser pagos por fora do DAS, e os seus clientes empresa aproveitam o crédito cheio.`);
  if (a.resposta && a.resposta.destaque) L.push(`Pelos números da empresa: ${semNbsp(a.resposta.destaque)}.`);
  L.push('');
  L.push(`Nas ${a.imagens.length === 4 ? 'quatro' : 'três'} imagens: ${juntar(a.imagens.map((t, i) => (i ? t.charAt(0).toLowerCase() + t.slice(1) : t.toLowerCase())))}.`);
  if (a.estimativa) { L.push(''); L.push('Os valores são estimados: alguns números ainda estão sendo confirmados.'); }
  L.push('');
  L.push('Qualquer dúvida, me chama por aqui!');
  return L.join('\n');
}

// o nome dos arquivos: "A Reforma Tributária em 2027 - Loja (1 de 4).png" e "… - Loja.pdf"
function nomeLimpo(t) {
  return texto(t).replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60).trim();
}
export function nomeDoArquivo(a, i, n) {
  const nm = nomeLimpo(a && a.empresa);
  return `${TITULO}${nm ? ' - ' + nm : ''} (${i + 1} de ${n}).png`;
}
export function nomeDoPdf(a) {
  const nm = nomeLimpo(a && a.empresa);
  return `${TITULO}${nm ? ' - ' + nm : ''}.pdf`;
}
