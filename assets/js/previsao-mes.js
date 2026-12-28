// A previsão do mês pros sócios (03/12/2026, o pedido do Samuel: "outro relatório nos mesmos moldes, mas agora falando
// de presente/futuro" e "os relatórios, por serem vivos, precisam ser semanais e trazer junto no resumo as diferenças
// entre uma semana em outra"): o mês que está correndo, com o que vence, o que já entrou e saiu, o que falta, os
// empréstimos do mês e as semanas pela data de vencimento. Os ajustes do Samuel no rascunho (03/12, 18h49 e 19h05):
// - uma atualização semanal do mês, mandada na segunda de manhã: a semana de segunda a domingo, cortada no mês (a
//   primeira de dezembro vai de 01/12 a 06/12, a seguinte de 07/12 a 13/12);
// - a comparação é nos números do mês ("a previsão de receitas subiu X% em relação à semana anterior", "a despesa
//   subiu tanto"): as receitas e as despesas previstas, o lucro previsto e os empréstimos que vencem no mês;
// - fora: os adiamentos, as receitas marcadas como perdidas, os clientes em atraso de meses anteriores e o total que
//   falta pagar dos empréstimos (não são do mês);
// - o que foi pago na semana sem misturar o pró-labore: a linha dele só aparece quando ele foi pago.
// E, às 19h23: as despesas que venceram antes do mês e seguem sem pagar ficam só no fechamento ("Esse tipo de
// informação pode ficar no relatório de fechamento somente"), e o resumo do grupo vai sem o lucro e os empréstimos.
// Os números vêm do banco (relatorio_previsao_dados, que também escreve o resumo do grupo); o desenho é o do fechamento
// do mês (fechamento-mes.js), que este módulo reaproveita. Puro (sem DOM): quem mede e imprime é a tela.
import {
  MESES, brl, esc, ddmm, tile, barras, tabela, plural, num, textoDaPosicao,
  paginar, htmlDasPaginas, CSS as CSS_DO_FECHAMENTO
} from './fechamento-mes.js';

export { paginar };

export const tituloDaPrevisao = d => 'Previsão de ' + d.mes_nome + ' de ' + d.ano;

// a semana do relatório, de segunda a domingo, cortada no mês: a primeira começa no dia 1º e a última acaba no fim
export function semanaNoMes(d) {
  if (!d || !d.semana_de || !d.semana_ate) return null;
  let de = String(d.semana_de).slice(0, 10), ate = String(d.semana_ate).slice(0, 10);
  if (/^\d{4}-\d{2}$/.test(d.mes || '')) {
    const [a, m] = d.mes.split('-').map(Number);
    const ini = d.mes + '-01', fim = d.mes + '-' + String(new Date(Date.UTC(a, m, 0)).getUTCDate()).padStart(2, '0');
    if (de < ini) de = ini;
    if (ate > fim) ate = fim;
  }
  return de <= ate ? { de, ate } : null;
}

// "Semana de 01/12 a 06/12" ("Dia 01/11" quando o mês começa num domingo)
export function textoDaSemana(d) {
  const s = semanaNoMes(d);
  if (!s) return '';
  return s.de === s.ate ? 'Dia ' + ddmm(s.de) : 'Semana de ' + ddmm(s.de) + ' a ' + ddmm(s.ate);
}

// o nome do PDF (o título da tela na hora de imprimir): sem barra, que o nome de arquivo não aceita
export function nomeDoArquivo(d) {
  const s = semanaNoMes(d);
  return tituloDaPrevisao(d) + (s ? ', semana de ' + ddmm(s.de).replace('/', '.') : '');
}

// o valor curto dos rótulos do gráfico: 55.382,95 → "55,4 mil"; 331,40 → "331"
export function mil(v) {
  const n = num(v), a = Math.abs(n), s = n < 0 ? '−' : '';
  if (a >= 999.5) return s + (a / 1000).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' mil';
  return s + Math.round(a).toLocaleString('pt-BR');
}

// "1 a 6/12", "28 a 31/12"
export const rotuloDaSemana = s => Number(String(s.de).slice(8, 10)) + ' a ' + Number(String(s.ate).slice(8, 10)) + '/' + String(s.ate).slice(5, 7);

// a diferença com sinal: "+R$ 7.000,00", "−R$ 300,00", "sem mudança"
export function delta(v) {
  const n = Math.round(num(v) * 100) / 100;
  if (n === 0) return 'sem mudança';
  return (n > 0 ? '+' : '−') + brl(Math.abs(n));
}

// "1,5%" (sem sinal; o verbo diz se subiu ou caiu)
export const porCento = v => Math.abs(num(v)).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + '%';

// o que mudou num número, como o Samuel fala: "subiram 1,5% (+R$ 1.160,27)", "caiu R$ 518,60", "sem mudança".
// plural: "receitas subiram", "lucro subiu"; comPct: o lucro vai só em reais (passa de positivo a negativo)
export function variacao(agora, antes, { plural = true, comPct = true } = {}) {
  const dif = Math.round((num(agora) - num(antes)) * 100) / 100;
  if (dif === 0) return 'sem mudança';
  const verbo = dif > 0 ? (plural ? 'subiram' : 'subiu') : (plural ? 'caíram' : 'caiu');
  const base = Math.abs(num(antes));
  if (!comPct || base < 0.005) return verbo + ' ' + brl(Math.abs(dif));
  const p = 100 * dif / base;
  return verbo + ' ' + (Math.abs(p) < 0.05 ? 'menos de 0,1%' : porCento(p)) + ' (' + delta(dif) + ')';
}

// ---------------------------------------------------------------- as contas que o relatório mostra
export function contas(d) {
  const R = d.receitas, D = d.despesas, E = d.emprestimos || {};
  const grupos = E.grupos || [];
  const soma = (l, k) => l.reduce((s, x) => s + num(x[k]), 0);
  // o resultado da operação pelo caixa, como o fechamento: o que entra no mês (o que já entrou, de qualquer vencimento,
  // e o que falta receber do que vence no mês) menos o que sai da operação e do pró-labore (o que já saiu e o que falta)
  const resultado = num(R.entrou) + num(R.a_receber) - num(D.saiu) - num(D.a_pagar);
  const semanas = (d.semanas || []).map(s => ({
    ...s, sai: num(s.sai_op) + num(s.sai_emp), saldo: num(s.entra) - num(s.sai_op) - num(s.sai_emp)
  }));
  return {
    resultado,
    // pelo vencimento: o que vence de receita menos o que vence de despesa (sem o que já foi antes do mês)
    resultadoVencimento: num(R.previstas) - num(D.previstas),
    pagasDoMes: num(D.pago_antes) + num(D.pago_mes),
    empVence: soma(grupos, 'vence'), empPago: soma(grupos, 'pago'), empAberto: soma(grupos, 'aberto'),
    empGiros: soma(grupos.filter(g => g.grupo === 'giros'), 'vence'),
    // o que falta, separado: o que está em aberto no Conta Azul e o da parcela que o banco debitou e estornou (lá, ela está
    // como paga). Sem os dois na leitura (a de antes de 28/12/2026), tudo é do Conta Azul
    empEstornado: num(E.aberto_estornado), empNoCA: E.aberto_ca == null ? soma(grupos, 'aberto') : num(E.aberto_ca),
    semanas,
    saldoMes: semanas.reduce((s, w) => s + w.saldo, 0)
  };
}

// a comparação com a semana anterior (ou, na primeira semana do mês, com o começo do mês): os quatro números de cima,
// como estavam e como estão. A foto da semana anterior vem do banco; na primeira previsão, ela é refeita pelo Conta Azul
export function linhasDaComparacao(d, c = contas(d)) {
  const C = d.comparacao;
  if (!C) return [];
  const R = d.receitas, D = d.despesas, MES = d.mes_nome;
  return [
    { rotulo: 'Receitas previstas pra ' + MES, antes: num(C.receitas_previstas), agora: num(R.previstas), plural: true, comPct: true, bom: 'sobe' },
    { rotulo: 'Despesas previstas: operação e pró-labore', antes: num(C.despesas_previstas), agora: num(D.previstas), plural: true, comPct: true, bom: 'desce' },
    { rotulo: 'Lucro previsto da operação', antes: num(C.resultado), agora: c.resultado, plural: false, comPct: false, bom: 'sobe' },
    { rotulo: 'Empréstimos que vencem em ' + MES, antes: num(C.emprestimos_vence), agora: c.empVence, plural: true, comPct: true, bom: 'desce' }
  ].map(l => ({ ...l, texto: variacao(l.agora, l.antes, l), dif: Math.round((l.agora - l.antes) * 100) / 100 }));
}

// desde quando é a comparação: o começo do mês (a primeira semana, com a foto da segunda anterior, tirada ainda no mês
// de antes, ou a previsão do dia 1º remontada), a semana anterior (a foto da segunda de 7 dias antes) ou um dia
// (a aba aberta no meio da semana, ou a foto que faltou). O resumo do banco diz o mesmo (relatorio_previsao_dados).
export const comparaComOComeco = d => !!d.comparacao && !!d.mes && String(d.comparacao.desde || '').slice(0, 10) <= d.mes + '-01';

const diasEntre = (a, b) => Math.round((Date.parse(String(b).slice(0, 10) + 'T12:00:00Z') - Date.parse(String(a).slice(0, 10) + 'T12:00:00Z')) / 864e5);

export function textoDesde(d) {
  const C = d && d.comparacao;
  if (!C || !C.desde) return '';
  if (comparaComOComeco(d)) return 'desde o começo do mês';
  const hoje = String(d.hoje || (d.posicao || '')).slice(0, 10);
  if (hoje && diasEntre(C.desde, hoje) === 7) return 'desde a semana anterior';
  return 'desde ' + ddmm(C.desde);
}

// ---------------------------------------------------------------- peças
// o mês semana a semana, pelo vencimento: o que entra (azul) e o que sai (a operação e o pró-labore embaixo, os
// empréstimos em cima), com o total em cima de cada barra e o saldo da semana embaixo
export const CORES = { entra: '#3A70B4', op: '#A8681C', emp: '#E3A75F' };   // conferidas no validador de paleta

function graficoSemanas(d, c) {
  const S = c.semanas;
  if (!S.length) return '';
  const W = 680, H = 262, pad = 8, base = 196, topo = 26, larg = 42, vao = 5;
  const gw = (W - 2 * pad) / S.length;
  const teto = Math.max(...S.map(s => Math.max(num(s.entra), s.sai)), 0.01);
  const alt = v => (base - topo) * num(v) / teto;
  const hoje = d.hoje || '';
  const g = S.map((s, i) => {
    const cx = pad + gw * i + gw / 2, xe = cx - vao / 2 - larg, xs = cx + vao / 2;
    const he = alt(s.entra), ho = alt(s.sai_op), hm = alt(s.sai_emp);
    const agora = hoje >= s.de && hoje <= s.ate;
    const fundo = agora ? `<rect x="${(pad + gw * i + 3).toFixed(2)}" y="4" width="${(gw - 6).toFixed(2)}" height="${H - 8}" rx="6" fill="#F1F5F9"/>` : '';
    const gapM = ho > 0 && hm > 0 ? 2 : 0;
    const barra = (x, y, h, cor) => h > 0 ? `<rect x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${larg}" height="${Math.max(1.5, h).toFixed(2)}" rx="3" fill="${cor}"/>` : '';
    return `${fundo}
      ${barra(xe, base - he, he, CORES.entra)}
      ${barra(xs, base - ho, ho, CORES.op)}
      ${barra(xs, base - ho - gapM - hm, hm, CORES.emp)}
      <text x="${(xe + larg / 2).toFixed(2)}" y="${(base - he - 7).toFixed(2)}" text-anchor="middle" class="sm-val">${mil(s.entra)}</text>
      <text x="${(xs + larg / 2).toFixed(2)}" y="${(base - ho - gapM - hm - 7).toFixed(2)}" text-anchor="middle" class="sm-val">${mil(s.sai)}</text>
      <text x="${cx.toFixed(2)}" y="${base + 18}" text-anchor="middle" class="sm-rot${agora ? ' sm-agora' : ''}">${esc(rotuloDaSemana(s))}${agora ? ' · esta semana' : ''}</text>
      <text x="${cx.toFixed(2)}" y="${base + 36}" text-anchor="middle" class="sm-saldo ${s.saldo < 0 ? 'neg' : 'pos'}">saldo ${mil(s.saldo)}</text>`;
  }).join('');
  const aria = S.map(s => `${rotuloDaSemana(s)}: entram ${brl(s.entra)}, saem ${brl(s.sai)}, saldo ${brl(s.saldo)}`).join('; ');
  return `<svg viewBox="0 0 ${W} ${H}" class="semanas" role="img" aria-label="O mês semana a semana, pelo vencimento. ${esc(aria)}">
    ${g}
    <line x1="${pad}" x2="${W - pad}" y1="${base}" y2="${base}" stroke="#B4BFCB" stroke-width="1"/>
  </svg>
  <div class="legenda">
    <span><i class="sw" style="background:${CORES.entra}"></i>Entra: as receitas que vencem na semana</span>
    <span><i class="sw" style="background:${CORES.op}"></i>Sai: a operação e o pró-labore</span>
    <span><i class="sw" style="background:${CORES.emp}"></i>Sai: os empréstimos</span>
  </div>`;
}

// a parcela atrasada que o banco debita e estorna todo dia, até o débito ficar: uma linha só, com quantas vezes ele tentou
function textoDoEstorno(l) {
  const n = num(l.tentativas);
  return n > 1 ? `o banco estornou ${n} vezes, até ${ddmm(l.ultima)}` : 'o banco estornou';
}

// ---------------------------------------------------------------- as seções (cada uma começa numa página nova)
export function secoesDaPrevisao(d, { logo = 'assets/logo-mr.png' } = {}) {
  const R = d.receitas, D = d.despesas, E = d.emprestimos || {}, N = d.na_semana || {}, C = d.comparacao;
  const c = contas(d);
  const MES = esc(d.mes_nome), MES_ANT = esc(d.mes_ant_nome || MESES[(Number(String(d.mes).slice(5, 7)) + 10) % 12]);
  const titulo = esc(tituloDaPrevisao(d));
  const posTxt = textoDaPosicao(d.posicao);
  const grupos = E.grupos || [];
  const sinal = v => (num(v) < 0 ? '−' : '') + brl(Math.abs(num(v)));

  // 1. o resumo: os quatro números do mês, o que mudou desde a semana anterior e o que entrou e saiu na semana
  const resumo = [
    { html: `<header class="marca">
      ${logo ? `<img src="${esc(logo)}" alt="">` : ''}
      <div><div class="nome">Macedo &amp; Reis</div><div class="sob">CONTABILIDADE</div></div>
      <div class="dir">Uso interno dos sócios</div>
    </header>
    <h1>${titulo}</h1>
    <p class="posicao"><b>${esc(textoDaSemana(d))}.</b> ${posTxt ? `Posição do Conta Azul em <b>${posTxt}</b>.` : 'Sem leitura do Conta Azul registrada.'} O que foi pago e ainda não foi baixado lá aparece aqui como em aberto.</p>
    <h2>Resumo</h2>
    <div class="tiles">
      ${tile('Receitas previstas pra ' + MES, brl(R.previstas), `já entraram <b>${brl(R.entrou)}</b> e faltam <b>${brl(R.a_receber)}</b>`, 'azul')}
      ${tile('Despesas previstas: operação e pró-labore', brl(D.previstas), `faltam pagar <b>${brl(D.a_pagar)}</b>`, 'marinho')}
      ${tile(c.resultado >= 0 ? 'Lucro previsto da operação' : 'Prejuízo previsto da operação', brl(Math.abs(c.resultado)), `se o que vence em ${MES} entrar e for pago`, c.resultado >= 0 ? 'ok' : 'err')}
      ${tile('Empréstimos que vencem em ' + MES, brl(c.empVence), (c.empGiros > 0 ? `<b>${brl(c.empGiros)}</b> em giros, ` : '') + `faltam <b>${brl(c.empNoCA)}</b>` + (c.empEstornado > 0 ? ` e <b>${brl(c.empEstornado)}</b> que o banco estornou` : ''), 'champ')}
    </div>
    <p class="nota">O lucro previsto é pelo caixa, como no fechamento: o que entra no mês (o que já entrou e o que falta receber do que vence) menos o que sai da operação e do pró-labore (o que já saiu e o que falta pagar).${num(D.pago_antes) > 0 ? ` ${brl(D.pago_antes)} das despesas de ${MES} foram pagos ainda em ${MES_ANT} e não entram.` : ''}</p>` }
  ];

  const comp = linhasDaComparacao(d, c);
  if (comp.length) {
    const desde = String(C.desde || '').slice(0, 10);
    const hoje = String(d.hoje || (d.posicao || '').slice(0, 10)).slice(0, 10);
    const tom = l => l.dif === 0 ? 'cinza' : ((l.dif > 0) === (l.bom === 'sobe') ? 'ok' : 'err');
    resumo.push(tabela({
      antes: `<h3>O que mudou ${esc(textoDesde(d))}</h3>`,
      continua: 'O que mudou, continuação',
      cab: [{ t: '' }, { t: 'Em ' + ddmm(desde), n: 1, w: '28mm' }, { t: 'Em ' + ddmm(hoje), n: 1, w: '28mm' }, { t: 'Diferença', n: 1, w: '52mm' }],
      linhas: comp.map(l => `<tr><td>${esc(l.rotulo)}</td><td class="num">${sinal(l.antes)}</td><td class="num">${sinal(l.agora)}</td><td class="num dif ${tom(l)}">${esc(l.texto)}</td></tr>`),
      depois: C.base === 'refeita'
        ? `<p class="nota">A previsão de ${ddmm(desde)} foi remontada pelo Conta Azul: sem o que foi lançado depois e com o que foi marcado como perdido. Das próximas em diante, a comparação é com a previsão da semana anterior.</p>`
        : ''
    }));
  }

  // o que entrou e saiu na semana: o pró-labore só aparece quando foi pago (o pedido do Samuel, 03/12, 19h05)
  const mov = [`<li><span>Receitas recebidas</span><span class="q">${brl(N.entrou)}</span></li>`,
    `<li><span>Despesas da operação pagas</span><span class="q">${brl(N.pagou_op)}</span></li>`];
  if (num(N.pagou_pro) > 0) mov.push(`<li><span>Pró-labore pago</span><span class="q">${brl(N.pagou_pro)}</span></li>`);
  mov.push(`<li><span>Parcelas de empréstimos pagas</span><span class="q">${brl(N.pagou_emp)}</span></li>`);
  if (num(N.tomou) > 0) mov.push(`<li><span>Empréstimos tomados</span><span class="q">${brl(N.tomou)}</span></li>`);
  resumo.push({ html: `<h3>Na semana: o que entrou e o que foi pago</h3><ul class="destaques">${mov.join('')}</ul>` });

  const pontos = [];
  const futuras = c.semanas.filter(w => !d.hoje || w.ate >= d.hoje);
  const pesada = futuras.length ? futuras.reduce((a, w) => (w.saldo < a.saldo ? w : a)) : null;
  if (pesada && pesada.saldo < 0) pontos.push(`<li><span>A semana mais pesada: ${esc(rotuloDaSemana(pesada))}, saem ${brl(pesada.sai)} e entram ${brl(pesada.entra)}</span><span class="q err">−${brl(-pesada.saldo)}</span></li>`);
  if (num(R.vencido) > 0) pontos.push(`<li><span>Receitas de ${MES} que venceram e não entraram (${plural(num(R.vencido_n), 'parcela', 'parcelas')})</span><span class="q err">${brl(R.vencido)}</span></li>`);
  if (num(D.vencido) > 0) pontos.push(`<li><span>Despesas de ${MES} que venceram e não foram pagas (${plural(num(D.vencido_n), 'parcela', 'parcelas')})</span><span class="q err">${brl(D.vencido)}</span></li>`);
  // a parcela atrasada que o banco debita e estorna todo dia: no Conta Azul ela aparece como paga, e ainda falta
  if (c.empEstornado > 0) pontos.push(`<li><span>Empréstimos que o banco debitou e estornou (${plural(num(E.estornadas), 'parcela', 'parcelas')}): no Conta Azul estão como pagos</span><span class="q err">${brl(c.empEstornado)}</span></li>`);
  if (pontos.length) resumo.push({ html: `<h3>Pontos de atenção</h3><ul class="destaques">${pontos.join('')}</ul>` });

  // 2. as receitas
  const tipos = R.por_tipo || [];
  const maxTipo = Math.max(...tipos.map(x => num(x.previsto)), 0.01);
  const linhasTipo = tipos.map(t => {
    const prev = num(t.previsto) || 0.01;
    return `<tr>
    <td>${esc(t.nome)}</td>
    <td class="num">${brl(t.previsto)}</td>
    <td class="num">${num(t.recebido) > 0 ? brl(t.recebido) : '<span class="apagado">—</span>'}</td>
    <td class="num">${num(t.a_receber) > 0 ? brl(t.a_receber) : '<span class="apagado">—</span>'}</td>
    <td class="mini"><div class="mini-trilho" style="width:${(100 * num(t.previsto) / maxTipo).toFixed(2)}%">
      <div class="mini-seg cor-azul" style="width:${Math.min(100, 100 * num(t.recebido) / prev).toFixed(2)}%"></div><div class="mini-seg cor-neutro" style="width:${(100 * num(t.a_receber) / prev).toFixed(2)}%"></div></div></td>
  </tr>`;
  });
  const outrasRec = (R.outras || []).map(o => esc(o.nome) + ' ' + brl(o.v)).join(' · ');
  const recebido = num(R.rec_antes) + num(R.rec_mes);
  const vencido = num(R.vencido), aVencer = Math.max(0, num(R.a_receber) - vencido);
  const prev = (recebido + num(R.a_receber)) || 0.01;
  const receitas = [
    { html: `<div class="secao-cab"><h2>Receitas</h2></div>
    <p class="lead">O que vence em ${MES}, o que já entrou e o que falta receber.</p>
    <div class="tiles t3">
      ${tile('Previstas pra ' + MES, brl(R.previstas), 'o que vence no mês', 'marinho')}
      ${tile('Entraram em ' + MES, brl(R.entrou), `<b>${brl(R.entrou_do_mes)}</b> do que vence no mês`, 'azul')}
      ${tile('Faltam receber', brl(R.a_receber), vencido > 0 ? `<b class="err">${brl(vencido)}</b> já vencidos` : 'nada vencido até agora', 'marinho')}
    </div>` },
    { html: `<h3>O previsto pra ${MES}: ${brl(R.previstas)}</h3>
    <div class="pilha">
      <div class="pl-seg cor-azul" style="width:${(100 * recebido / prev).toFixed(2)}%"></div>
      ${vencido > 0 ? `<div class="pl-seg cor-err" style="width:${(100 * vencido / prev).toFixed(2)}%"></div>` : ''}
      <div class="pl-seg cor-neutro" style="width:${(100 * aVencer / prev).toFixed(2)}%"></div>
    </div>
    <div class="legenda">
      <span><i class="sw cor-azul"></i>Recebido: <b>${brl(recebido)}</b>${num(R.rec_antes) > 0 ? ` (${brl(R.rec_antes)} ainda em ${MES_ANT})` : ''}</span>
      ${vencido > 0 ? `<span><i class="sw cor-err"></i>Venceu e não entrou: <b>${brl(vencido)}</b></span>` : ''}
      <span><i class="sw cor-neutro"></i>A vencer: <b>${brl(aVencer)}</b></span>
    </div>` },
    tabela({
      antes: '<h3>Por tipo de receita</h3>', continua: 'Por tipo de receita, continuação',
      cab: [{ t: 'Tipo' }, { t: 'Previsto', n: 1 }, { t: 'Recebido', n: 1 }, { t: 'Falta receber', n: 1 }, { t: '' }],
      linhas: linhasTipo,
      total: `<tr><td>Total</td><td class="num">${brl(R.previstas)}</td><td class="num">${brl(num(R.rec_antes) + num(R.rec_mes))}</td><td class="num">${brl(R.a_receber)}</td><td></td></tr>`,
      depois: `<p class="nota">Recebido: o que entrou, em ${MES} ou antes, com os juros.${outrasRec ? ` O grupo Outras junta: ${outrasRec}.` : ''}</p>`
    }),
    { html: `<h3>O que entrou em ${MES} até agora: ${brl(R.entrou)}</h3>
    <div class="chips">
      <span class="chip">Do que vence no mês <b>${brl(R.entrou_do_mes)}</b></span>
      ${num(R.entrou_atrasados) ? `<span class="chip">De atrasados <b>${brl(R.entrou_atrasados)}</b></span>` : ''}
      ${num(R.entrou_adiantados) ? `<span class="chip">Adiantados <b>${brl(R.entrou_adiantados)}</b></span>` : ''}
    </div>` }
  ];
  const vencidas = R.vencidas || [];
  if (vencidas.length) {
    receitas.push(tabela({
      antes: `<h3>Venceram em ${MES} e não entraram: ${brl(R.vencido)}</h3>`,
      continua: `Venceram em ${MES} e não entraram, continuação`,
      cab: [{ t: '', w: '6mm' }, { t: 'Cliente' }, { t: 'Desde', n: 1, w: '22mm' }, { t: 'Parcelas', n: 1, w: '16mm' }, { t: 'Valor', n: 1, w: '30mm' }],
      linhas: vencidas.map((x, i) => `<tr><td class="pos">${i + 1}</td><td>${esc(x.cli)}</td><td class="num">${ddmm(x.desde)}</td><td class="num">${num(x.n)}</td><td class="num">${brl(x.v)}</td></tr>`),
      total: `<tr><td></td><td>Total</td><td></td><td class="num">${num(R.vencido_n)}</td><td class="num err">${brl(R.vencido)}</td></tr>`
    }));
  }

  // 3. as despesas
  const tiposD = D.por_tipo || [];
  const maxD = Math.max(...tiposD.map(x => num(x.previsto)), 0.01);
  const outrasL = D.outras || [];
  const outrasD = outrasL.slice(0, 5).map(o => esc(o.nome) + ' ' + brl(o.v)).join(' · ') +
    (outrasL.length > 5 ? ` e mais ${plural(outrasL.length - 5, 'tipo menor', 'tipos menores')}` : '');
  const vencD = num(D.vencido);
  const despesas = [
    { html: `<div class="secao-cab"><h2>Despesas: a operação e o pró-labore</h2></div>
    <p class="lead">O que vence em ${MES}, o que já foi pago e o que falta. Os empréstimos estão na seção deles.</p>
    <div class="tiles t3">
      ${tile('Previstas pra ' + MES, brl(D.previstas), `operação <b>${brl(D.prev_op)}</b>, pró-labore <b>${brl(D.prev_pro)}</b>`, 'marinho')}
      ${tile('Já pagas', brl(c.pagasDoMes), num(D.pago_antes) > 0 ? `<b>${brl(D.pago_antes)}</b> ainda em ${MES_ANT}` : 'em ' + MES, 'azul')}
      ${tile('Faltam pagar', brl(D.a_pagar), vencD > 0 ? `<b class="err">${brl(vencD)}</b> já vencidos` : 'nada vencido até agora', 'marinho')}
    </div>` },
    tabela({
      antes: '<h3>Por tipo de despesa</h3>', continua: 'Por tipo de despesa, continuação',
      cab: [{ t: 'Tipo' }, { t: 'Previsto', n: 1 }, { t: 'Pago', n: 1 }, { t: 'Falta pagar', n: 1 }, { t: '' }],
      linhas: tiposD.map(t => {
        const p = num(t.previsto) || 0.01;
        return `<tr>
    <td>${esc(t.nome)}</td>
    <td class="num">${brl(t.previsto)}</td>
    <td class="num">${num(t.pago) > 0 ? brl(t.pago) : '<span class="apagado">—</span>'}</td>
    <td class="num">${num(t.a_pagar) > 0 ? brl(t.a_pagar) : '<span class="apagado">—</span>'}</td>
    <td class="mini"><div class="mini-trilho" style="width:${(100 * num(t.previsto) / maxD).toFixed(2)}%">
      <div class="mini-seg cor-azul" style="width:${Math.min(100, 100 * num(t.pago) / p).toFixed(2)}%"></div><div class="mini-seg cor-neutro" style="width:${(100 * num(t.a_pagar) / p).toFixed(2)}%"></div></div></td>
  </tr>`;
      }),
      total: `<tr><td>Total</td><td class="num">${brl(D.previstas)}</td><td class="num">${brl(c.pagasDoMes)}</td><td class="num">${brl(D.a_pagar)}</td><td></td></tr>`,
      depois: outrasD ? `<p class="nota">O grupo Outras junta: ${outrasD}.</p>` : ''
    })
  ];
  if ((D.maiores || []).length) {
    despesas.push(tabela({
      antes: `<h3>As maiores que faltam pagar</h3>`,
      continua: 'As maiores que faltam pagar, continuação',
      cab: [{ t: 'Despesa' }, { t: 'Tipo', w: '44mm' }, { t: 'Vence', n: 1, w: '16mm' }, { t: 'Valor', n: 1, w: '28mm' }],
      linhas: D.maiores.slice(0, 8).map(m => `<tr><td>${esc(m.desc)}</td><td class="cinza">${esc(m.tipo)}</td><td class="num${m.venc < d.hoje ? ' err' : ''}">${ddmm(m.venc)}</td><td class="num">${brl(m.v)}</td></tr>`)
    }));
  }

  // 4. os empréstimos do mês (o total que falta pagar deles não entra: não é do mês)
  const NOMES = { giros: 'Giros', samuel: 'Samuel', escritorio: 'Escritório', direto: 'Direto', terceiros: 'Terceiros' };
  const emprestimos = [
    { html: `<div class="secao-cab"><h2>Empréstimos</h2></div>
    <p class="lead">As parcelas que vencem em ${MES}: os giros rápidos, os cartões, os do escritório e os no nome do Samuel.</p>
    <div class="tiles t3">
      ${tile('Vencem em ' + MES, brl(c.empVence), plural((E.lista || []).length, 'parcela', 'parcelas'), 'champ')}
      ${tile('Já pagos', brl(c.empPago), num(E.estornado) > 0 ? `sem os <b>${brl(E.estornado)}</b> que o banco estornou` : 'com os juros', 'azul')}
      ${tile('Faltam pagar', brl(c.empAberto), c.empEstornado > 0 ? `<b>${brl(c.empNoCA)}</b> em aberto no Conta Azul e <b>${brl(c.empEstornado)}</b> que o banco estornou` : num(E.tomado) > 0 ? `tomado em ${MES}: <b>${brl(E.tomado)}</b>` : `nada tomado em ${MES} até agora`, 'marinho')}
    </div>` }
  ];
  if (grupos.length) {
    emprestimos.push(tabela({
      antes: '<h3>Por grupo</h3>', continua: 'Por grupo, continuação',
      cab: [{ t: 'Grupo' }, { t: 'Parcelas', n: 1, w: '16mm' }, { t: 'Vencem no mês', n: 1, w: '30mm' }, { t: 'Pago', n: 1, w: '26mm' }, { t: 'Falta', n: 1, w: '28mm' }],
      linhas: grupos.map(g => `<tr><td>${esc(g.nome)}</td><td class="num">${num(g.n)}</td><td class="num">${brl(g.vence)}</td><td class="num">${num(g.pago) > 0 ? brl(g.pago) : '<span class="apagado">—</span>'}</td><td class="num">${brl(g.aberto)}</td></tr>`),
      total: `<tr><td>Total</td><td class="num">${(E.lista || []).length}</td><td class="num">${brl(c.empVence)}</td><td class="num">${brl(c.empPago)}</td><td class="num">${brl(c.empAberto)}</td></tr>`
    }));
  }
  if ((E.tomado_lista || []).length) {
    emprestimos.push({ html: `<h3>Tomado em ${MES}: ${brl(E.tomado)}</h3>${barras(E.tomado_lista.map(t => ({ nome: t.desc, obs: ddmm(t.dia), v: t.v })), { cor: 'champ' })}` });
  }
  if ((E.lista || []).length) {
    emprestimos.push(tabela({
      antes: `<h3>As parcelas de ${MES}, pela data</h3>`, continua: `As parcelas de ${MES}, continuação`, cls: 'compacta',
      cab: [{ t: 'Vence', n: 1, w: '14mm' }, { t: 'Empréstimo' }, { t: 'Grupo', w: '22mm' }, { t: 'Valor', n: 1, w: '26mm' }, { t: 'Situação', w: '30mm' }],
      linhas: E.lista.map(l => `<tr><td class="num${num(l.aberto) > 0 && l.venc < d.hoje ? ' err' : ''}">${ddmm(l.venc)}</td><td>${esc(l.desc)}</td><td class="cinza">${esc(NOMES[l.grupo] || l.grupo)}</td><td class="num">${brl(l.v)}</td><td class="cinza">${l.estornada ? textoDoEstorno(l) : num(l.aberto) <= 0 ? 'paga' : num(l.aberto) < num(l.v) - 0.005 ? 'faltam ' + brl(l.aberto) : (l.venc < d.hoje ? 'venceu' : 'a pagar')}</td></tr>`)
    }));
  }

  // 5. o mês semana a semana
  const S = c.semanas;
  const semanas = [
    { html: `<div class="secao-cab"><h2>Semana a semana</h2></div>
    <p class="lead">O mês pela data de vencimento: o que entra e o que sai em cada semana.</p>
    ${graficoSemanas(d, c)}` },
    tabela({
      antes: `<h3>Os números de cada semana</h3><p class="lead">Entre parênteses, o que ainda falta.</p>`,
      continua: 'Semana a semana, continuação',
      cab: [{ t: 'Semana' }, { t: 'Entra', n: 1 }, { t: 'Sai: operação e pró-labore', n: 1 }, { t: 'Sai: empréstimos', n: 1 }, { t: 'Saldo', n: 1 }],
      linhas: S.map(s => `<tr><td>${esc(rotuloDaSemana(s))}${d.hoje >= s.de && d.hoje <= s.ate ? ' <span class="cinza">(esta semana)</span>' : ''}</td>
        <td class="num">${brl(s.entra)}${num(s.entra_aberto) > 0 && num(s.entra_aberto) < num(s.entra) - 0.005 ? `<span class="nota-cel">(${brl(s.entra_aberto)})</span>` : ''}</td>
        <td class="num">${brl(s.sai_op)}${num(s.sai_op_aberto) > 0 && num(s.sai_op_aberto) < num(s.sai_op) - 0.005 ? `<span class="nota-cel">(${brl(s.sai_op_aberto)})</span>` : ''}</td>
        <td class="num">${brl(s.sai_emp)}${num(s.sai_emp_aberto) > 0 && num(s.sai_emp_aberto) < num(s.sai_emp) - 0.005 ? `<span class="nota-cel">(${brl(s.sai_emp_aberto)})</span>` : ''}</td>
        <td class="num ${s.saldo < 0 ? 'err' : 'ok'}">${s.saldo < 0 ? '−' : ''}${brl(Math.abs(s.saldo))}</td></tr>`),
      total: `<tr><td>Total</td><td class="num">${brl(R.previstas)}</td><td class="num">${brl(D.previstas)}</td><td class="num">${brl(c.empVence)}</td><td class="num ${c.saldoMes < 0 ? 'err' : 'ok'}">${c.saldoMes < 0 ? '−' : ''}${brl(Math.abs(c.saldoMes))}</td></tr>`,
      depois: `<p class="nota">Pelo vencimento, sem o que já foi pago ou recebido antes do mês, sem o que ficou de meses anteriores (esse fica com o fechamento) e sem o que for tomado de empréstimo.</p>`
    })
  ];

  return [resumo, semanas, receitas, despesas, emprestimos].map(blocos => ({ blocos }));
}

export const htmlDasPaginasDaPrevisao = (d, paginas) => htmlDasPaginas(d, paginas, tituloDaPrevisao(d));

// ---------------------------------------------------------------- o estilo: o do fechamento e o do gráfico das semanas
// (CSS_SEMANAS é só o que a previsão tem a mais: a aba põe o do fechamento uma vez e este junto)
export const CSS_SEMANAS = `
.fe-doc .semanas{width:100%;height:auto;display:block;margin:2px 0 4px}
.fe-doc .sm-val{font-family:'Manrope',sans-serif;font-weight:700;font-size:12px;fill:var(--tinta)}
.fe-doc .sm-rot{font-family:'Manrope',sans-serif;font-weight:600;font-size:11.5px;fill:var(--cinza)}
.fe-doc .sm-rot.sm-agora{fill:var(--tinta);font-weight:700}
.fe-doc .sm-saldo{font-family:'Manrope',sans-serif;font-weight:700;font-size:11.5px}
.fe-doc .sm-saldo.neg{fill:var(--err)} .fe-doc .sm-saldo.pos{fill:var(--ok)}
.fe-doc td.dif{font-weight:600}
.fe-doc .tb.compacta td{padding-top:2px;padding-bottom:2px;line-height:1.3}
.fe-doc .dif.ok{color:var(--ok)} .fe-doc .dif.err{color:var(--err)} .fe-doc .dif.cinza{color:var(--apagado)}
.fe-doc .tile-sub b.err{color:var(--err)}
`;
export const CSS = CSS_DO_FECHAMENTO + CSS_SEMANAS;
