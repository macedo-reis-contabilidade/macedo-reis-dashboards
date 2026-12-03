// A previsão do mês pros sócios (03/12/2026, o pedido do Samuel: "outro relatório nos mesmos moldes, mas agora falando
// de presente/futuro" e "os relatórios, por serem vivos, precisam ser semanais e trazer junto no resumo as diferenças
// entre uma semana em outra"): o mês que está correndo, com o que vence, o que já entrou e saiu, o que falta, os
// empréstimos, as semanas pela data de vencimento e o que mudou desde a previsão anterior. Os números vêm da função
// relatorio_previsao_dados do banco; o desenho é o do fechamento do mês (fechamento-mes.js), que este módulo reaproveita.
// Puro (sem DOM): quem mede e imprime é a tela.
import {
  MESES, brl, esc, ddmm, ddmmaaaa, lista, textoDaPosicao, tile, barras, tabela, plural, num, pct, mesAno,
  paginar, htmlDasPaginas, CSS as CSS_DO_FECHAMENTO
} from './fechamento-mes.js';

export { paginar };

export const tituloDaPrevisao = d => 'Previsão de ' + d.mes_nome + ' de ' + d.ano;

// "Semana de 30/11 a 06/12" (a semana do relatório: de segunda a domingo)
export function textoDaSemana(d) {
  if (!d.semana_de || !d.semana_ate) return '';
  return 'Semana de ' + ddmm(d.semana_de) + ' a ' + ddmm(d.semana_ate);
}

// o nome do PDF (o título da tela na hora de imprimir): sem barra, que o nome de arquivo não aceita
export const nomeDoArquivo = d => tituloDaPrevisao(d) + (d.semana_de ? ', semana de ' + ddmm(d.semana_de).replace('/', '.') : '');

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

// ---------------------------------------------------------------- as contas que o relatório mostra
export function contas(d) {
  const R = d.receitas, D = d.despesas, E = d.emprestimos || {};
  const grupos = E.grupos || [], falta = E.falta || [];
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
    faltaHoje: soma(falta, 'hoje'), faltaFim: soma(falta, 'fim'),
    semanas,
    saldoMes: semanas.reduce((s, w) => s + w.saldo, 0)
  };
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

// as n primeiras linhas de uma lista e, se sobrar, uma linha com o resto (quantos, as parcelas e o valor)
function maiores(lista, n, linha, resto) {
  const fica = lista.slice(0, n).map(linha);
  const sobra = lista.slice(n);
  if (sobra.length) fica.push(resto(sobra, sobra.reduce((s, x) => s + num(x.n), 0), sobra.reduce((s, x) => s + num(x.v), 0)));
  return fica;
}

// uma linha do quadro do que mudou: o rótulo, o valor e a diferença
const linhaMudou = (rotulo, valor, dif, bom = 'sobe') => {
  const n = Math.round(num(dif) * 100) / 100;
  const tom = n === 0 ? 'cinza' : ((n > 0) === (bom === 'sobe') ? 'ok' : 'err');
  return `<li><span>${rotulo}</span><span class="q">${valor}<span class="dif ${tom}">${esc(delta(n))}</span></span></li>`;
};

// ---------------------------------------------------------------- as seções (cada uma começa numa página nova)
export function secoesDaPrevisao(d, { logo = 'assets/logo-mr.png' } = {}) {
  const R = d.receitas, D = d.despesas, E = d.emprestimos || {}, A = d.atrasados || {}, N = d.na_semana || {}, C = d.comparacao;
  const c = contas(d);
  const MES = esc(d.mes_nome), MES_ANT = esc(d.mes_ant_nome || MESES[(Number(String(d.mes).slice(5, 7)) + 10) % 12]);
  const titulo = esc(tituloDaPrevisao(d));
  const posTxt = textoDaPosicao(d.posicao);
  const AD = A.despesas || { valor: 0, parcelas: 0, grupos: [] }, AR = A.receitas || { valor: 0, parcelas: 0, clientes_n: 0, clientes: [] };
  const grupos = E.grupos || [];
  const L = N.lancadas || {};

  // 1. o resumo
  const desdeTxt = C ? 'Desde a previsão de ' + ddmm(String(C.desde).slice(0, 10)) : (N.desde ? 'Desde segunda, ' + ddmm(N.desde) : 'Na semana');
  const mov = [];
  mov.push(`<li><span>Entrou de receitas</span><span class="q">${brl(N.entrou)}</span></li>`);
  mov.push(`<li><span>Saiu da operação e do pró-labore</span><span class="q">${brl(N.pagou_op)}</span></li>`);
  mov.push(`<li><span>Pago de empréstimos e giros</span><span class="q">${brl(N.pagou_emp)}</span></li>`);
  if (num(N.tomou) > 0) mov.push(`<li><span>Tomado de empréstimos e giros</span><span class="q">${brl(N.tomou)}</span></li>`);
  const lanc = [['emprestimos', 'empréstimo novo', 'empréstimos novos'], ['receitas', 'receita nova', 'receitas novas'], ['despesas', 'despesa nova', 'despesas novas']];
  for (const [k, um, varios] of lanc) {
    const l = L[k];
    if (l && num(l.n) > 0) mov.push(`<li><span>Lançado na semana, vencendo em ${MES}: ${plural(num(l.n), um, varios)}</span><span class="q">${brl(l.v)}</span></li>`);
  }
  const adiadas = N.adiadas || [];
  if (adiadas.length) {
    const soma = adiadas.reduce((s, a) => s + num(a.v), 0);
    const curto = t => String(t || '').replace(/\s*\([^)]*\)\s*$/, '');
    const itens = adiadas.slice(0, 4).map(a => `${esc(curto(a.desc))}, de ${ddmm(a.de)} pra ${ddmm(a.para)}`);
    if (adiadas.length > 4) itens.push('mais ' + (adiadas.length - 4));
    mov.push(`<li><span>Adiado: ${lista(itens)}</span><span class="q">${brl(soma)}</span></li>`);
  }
  if (N.perdidas && num(N.perdidas.n) > 0) mov.push(`<li><span>Receitas de ${MES} marcadas como perdidas no Conta Azul: ${num(N.perdidas.n)}</span><span class="q err">${brl(N.perdidas.v)}</span></li>`);

  const compara = C ? `<ul class="destaques">
      ${linhaMudou('Receitas previstas pro mês', brl(R.previstas), num(R.previstas) - num(C.receitas_previstas))}
      ${linhaMudou('Despesas previstas (operação e pró-labore)', brl(D.previstas), num(D.previstas) - num(C.despesas_previstas), 'desce')}
      ${linhaMudou(c.resultado >= 0 ? 'Lucro previsto da operação' : 'Prejuízo previsto da operação', brl(Math.abs(c.resultado)), c.resultado - num(C.resultado))}
      ${linhaMudou('Empréstimos que vencem no mês', brl(c.empVence), c.empVence - num(C.emprestimos_vence), 'desce')}
    </ul>` : '';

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
      ${tile('Empréstimos que vencem em ' + MES, brl(c.empVence), c.empGiros > 0 ? `<b>${brl(c.empGiros)}</b> em giros, faltam <b>${brl(c.empAberto)}</b>` : `faltam <b>${brl(c.empAberto)}</b>`, 'champ')}
    </div>
    <p class="nota">O lucro previsto é pelo caixa, como no fechamento: o que entra no mês (o que já entrou e o que falta receber do que vence) menos o que sai da operação e do pró-labore (o que já saiu e o que falta pagar).${num(D.pago_antes) > 0 ? ` ${brl(D.pago_antes)} das despesas de ${MES} foram pagos ainda em ${MES_ANT} e não entram.` : ''}</p>` },
    { html: `<h3>${esc(desdeTxt)}</h3>${compara}
    <ul class="destaques">${mov.join('')}</ul>
    ${C ? '' : '<p class="aviso">É a primeira previsão: a partir da próxima, este quadro também compara com a anterior (o que subiu e o que caiu no previsto).</p>'}` }
  ];
  const pontos = [];
  const futuras = c.semanas.filter(w => !d.hoje || w.ate >= d.hoje);
  const pesada = futuras.length ? futuras.reduce((a, w) => (w.saldo < a.saldo ? w : a)) : null;
  if (pesada && pesada.saldo < 0) pontos.push(`<li><span>A semana mais pesada: ${esc(rotuloDaSemana(pesada))}, saem ${brl(pesada.sai)} e entram ${brl(pesada.entra)}</span><span class="q err">−${brl(-pesada.saldo)}</span></li>`);
  if (num(R.vencido) > 0) pontos.push(`<li><span>Receitas de ${MES} que venceram e não entraram (${plural(num(R.vencido_n), 'parcela', 'parcelas')})</span><span class="q err">${brl(R.vencido)}</span></li>`);
  if (num(D.vencido) > 0) pontos.push(`<li><span>Despesas de ${MES} que venceram e não foram pagas (${plural(num(D.vencido_n), 'parcela', 'parcelas')})</span><span class="q err">${brl(D.vencido)}</span></li>`);
  if (num(AD.valor) > 0) pontos.push(`<li><span>Despesas de meses anteriores sem pagar (${plural(num(AD.parcelas), 'parcela', 'parcelas')}, desde ${mesAno(AD.desde)})</span><span class="q err">${brl(AD.valor)}</span></li>`);
  if (num(AR.valor) > 0) pontos.push(`<li><span>Clientes em atraso de meses anteriores (${plural(num(AR.clientes_n), 'cliente', 'clientes')})</span><span class="q err">${brl(AR.valor)}</span></li>`);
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
  if (num(AR.parcelas) > 0) {
    receitas.push(tabela({
      antes: `<h3>Clientes em atraso de meses anteriores: ${brl(AR.valor)}</h3>
    <p class="lead">Fora da previsão: ${plural(num(AR.parcelas), 'parcela', 'parcelas')}, de ${plural(num(AR.clientes_n), 'cliente', 'clientes')}, desde ${mesAno(AR.desde)}. O que entrar disso soma no mês.</p>`,
      continua: 'Clientes em atraso de meses anteriores, continuação',
      cab: [{ t: '', w: '6mm' }, { t: 'Cliente' }, { t: 'A mais antiga venceu em', n: 1, w: '40mm' }, { t: 'Parcelas', n: 1, w: '16mm' }, { t: 'Valor', n: 1, w: '30mm' }],
      linhas: maiores(AR.clientes || [], 8, (x, i) => `<tr><td class="pos">${i + 1}</td><td>${esc(x.cli)}</td><td class="num">${ddmmaaaa(x.desde)}</td><td class="num">${num(x.n)}</td><td class="num">${brl(x.v)}</td></tr>`,
        (resto, n, v) => `<tr><td></td><td class="cinza">E mais ${plural(resto.length, 'cliente', 'clientes')}</td><td></td><td class="num">${n}</td><td class="num">${brl(v)}</td></tr>`),
      total: `<tr><td></td><td>Total</td><td></td><td class="num">${num(AR.parcelas)}</td><td class="num err">${brl(AR.valor)}</td></tr>`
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
  if (num(AD.parcelas) > 0) {
    despesas.push(tabela({
      antes: `<h3>Venceram antes de ${MES} e seguem sem pagar: ${brl(AD.valor)}</h3>
    <p class="lead">Fora da previsão: ${plural(num(AD.parcelas), 'parcela', 'parcelas')}, desde ${mesAno(AD.desde)}.</p>`,
      continua: `Venceram antes de ${MES} e seguem sem pagar, continuação`,
      cab: [{ t: 'Despesa' }, { t: 'A mais antiga venceu em', n: 1, w: '40mm' }, { t: 'Parcelas', n: 1, w: '16mm' }, { t: 'Valor', n: 1, w: '28mm' }],
      linhas: (AD.grupos || []).map(g => `<tr><td>${esc(g.nome)}</td><td class="num">${ddmmaaaa(g.desde)}</td><td class="num">${num(g.n)}</td><td class="num">${brl(g.v)}</td></tr>`),
      total: `<tr><td>Total</td><td></td><td class="num">${num(AD.parcelas)}</td><td class="num err">${brl(AD.valor)}</td></tr>`
    }));
  }

  // 4. os empréstimos
  const NOMES = { giros: 'Giros', samuel: 'Samuel', escritorio: 'Escritório', direto: 'Direto', terceiros: 'Terceiros' };
  const emprestimos = [
    { html: `<div class="secao-cab"><h2>Empréstimos</h2></div>
    <p class="lead">As parcelas que vencem em ${MES}: os giros rápidos, os cartões, os do escritório e os no nome do Samuel.</p>
    <div class="tiles t3">
      ${tile('Vencem em ' + MES, brl(c.empVence), plural((E.lista || []).length, 'parcela', 'parcelas'), 'champ')}
      ${tile('Já pagos', brl(c.empPago), num(E.estornado) > 0 ? `sem os <b>${brl(E.estornado)}</b> que o banco estornou` : 'com os juros', 'azul')}
      ${tile('Faltam pagar', brl(c.empAberto), num(E.tomado) > 0 ? `tomado em ${MES}: <b>${brl(E.tomado)}</b>` : `nada tomado em ${MES} até agora`, 'marinho')}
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
  if (c.faltaHoje > 0) {
    emprestimos.push(tabela({
      antes: `<h3>O que falta pagar: ${brl(c.faltaHoje)} hoje</h3>
    <p class="lead">As parcelas em aberto no Conta Azul, com os juros. No fim de ${MES}, pagando o que vence no mês e sem tomar nada novo, ficam <b>${brl(c.faltaFim)}</b>.</p>`,
      continua: 'O que falta pagar, continuação',
      cab: [{ t: 'Grupo' }, { t: 'Hoje', n: 1, w: '30mm' }, { t: 'No fim de ' + MES, n: 1, w: '34mm' }, { t: '', w: '38mm' }],
      linhas: (E.falta || []).map(f => `<tr><td>${esc(f.nome)}${f.obs ? `<span class="nota-cel">${esc(f.obs)}</span>` : ''}</td><td class="num">${brl(f.hoje)}</td><td class="num">${brl(f.fim)}</td><td class="mini"><div class="mini-trilho" style="width:${(100 * num(f.hoje) / Math.max(...(E.falta || []).map(x => num(x.hoje)), 0.01)).toFixed(2)}%"><div class="mini-seg cor-marinho" style="width:${(100 * num(f.fim) / (num(f.hoje) || 0.01)).toFixed(2)}%"></div><div class="mini-seg cor-champ" style="width:${(100 * (num(f.hoje) - num(f.fim)) / (num(f.hoje) || 0.01)).toFixed(2)}%"></div></div></td></tr>`),
      total: `<tr><td>Total</td><td class="num">${brl(c.faltaHoje)}</td><td class="num">${brl(c.faltaFim)}</td><td></td></tr>`,
      depois: `<p class="nota">Na barra, em dourado o que vence em ${MES}. Os giros costumam ser pagos com um giro novo: o que for tomado no mês volta a somar.</p>`
    }));
  }

  if ((E.lista || []).length) {
    emprestimos.push(tabela({
      antes: `<h3>As parcelas de ${MES}, pela data</h3>`, continua: `As parcelas de ${MES}, continuação`,
      cab: [{ t: 'Vence', n: 1, w: '14mm' }, { t: 'Empréstimo' }, { t: 'Grupo', w: '22mm' }, { t: 'Valor', n: 1, w: '26mm' }, { t: 'Situação', w: '30mm' }],
      linhas: E.lista.map(l => `<tr><td class="num${num(l.aberto) > 0 && l.venc < d.hoje ? ' err' : ''}">${ddmm(l.venc)}</td><td>${esc(l.desc)}</td><td class="cinza">${esc(NOMES[l.grupo] || l.grupo)}</td><td class="num">${brl(l.v)}</td><td class="cinza">${l.estornada ? 'o banco estornou' : num(l.aberto) <= 0 ? 'paga' : num(l.aberto) < num(l.v) - 0.005 ? 'faltam ' + brl(l.aberto) : (l.venc < d.hoje ? 'venceu' : 'a pagar')}</td></tr>`)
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
      depois: `<p class="nota">Pelo vencimento, sem o que já foi pago ou recebido antes do mês, sem o que ficou de meses anteriores e sem o que for tomado de empréstimo.${num(AR.valor) > 0 || num(AD.valor) > 0 ? ` Fora daqui, o que venceu antes de ${MES} e segue em aberto: ${brl(AR.valor)} a receber de ${plural(num(AR.clientes_n), 'cliente', 'clientes')} e ${brl(AD.valor)} a pagar (${plural(num(AD.parcelas), 'parcela', 'parcelas')}).` : ''}</p>`
    })
  ];

  return [resumo, semanas, receitas, despesas, emprestimos].map(blocos => ({ blocos }));
}

export const htmlDasPaginasDaPrevisao = (d, paginas) => htmlDasPaginas(d, paginas, tituloDaPrevisao(d));

// ---------------------------------------------------------------- o estilo: o do fechamento e o do gráfico das semanas
export const CSS = CSS_DO_FECHAMENTO + `
.fe-doc .semanas{width:100%;height:auto;display:block;margin:2px 0 4px}
.fe-doc .sm-val{font-family:'Manrope',sans-serif;font-weight:700;font-size:12px;fill:var(--tinta)}
.fe-doc .sm-rot{font-family:'Manrope',sans-serif;font-weight:600;font-size:11.5px;fill:var(--cinza)}
.fe-doc .sm-rot.sm-agora{fill:var(--tinta);font-weight:700}
.fe-doc .sm-saldo{font-family:'Manrope',sans-serif;font-weight:700;font-size:11.5px}
.fe-doc .sm-saldo.neg{fill:var(--err)} .fe-doc .sm-saldo.pos{fill:var(--ok)}
.fe-doc .destaques li .q .dif{display:inline-block;min-width:27mm;margin-left:10px;text-align:right;font-weight:600}
.fe-doc .dif.ok{color:var(--ok)} .fe-doc .dif.err{color:var(--err)} .fe-doc .dif.cinza{color:var(--apagado)}
.fe-doc .tile-sub b.err{color:var(--err)}
`;
