// O fechamento do mês pros sócios (03/12/2026): o relatório que vai pro grupo do WhatsApp com o Diego, montado com os
// números da função relatorio_fechamento_dados do banco. O layout é o que o Samuel aprovou em PDF no mesmo dia (às
// 13h55, "relatório em PDF está ótimo"): o resumo, as receitas, os inadimplentes, as despesas e os empréstimos, uma
// seção por página. Puro (sem DOM): quem mede e imprime é o fechamento-tela.js.
//
// As páginas são montadas aqui, com o tamanho do A4 e a margem dentro delas: a impressão vai com a margem do papel em
// zero, porque o Chrome põe a data e o endereço da tela na margem quando a caixa "Cabeçalhos e rodapés" está marcada,
// mesmo com o rodapé da página.

const NB = ' ';
export const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

export const brl = v => 'R$' + NB + Number(v || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const pct = (v, t) => (t ? Math.round(100 * v / t) : 0) + '%';
const dataOk = iso => typeof iso === 'string' && /^\d{4}-\d{2}-\d{2}/.test(iso);
export const ddmm = iso => dataOk(iso) ? iso.slice(8, 10) + '/' + iso.slice(5, 7) : '';
export const ddmmaaaa = iso => dataOk(iso) ? iso.slice(8, 10) + '/' + iso.slice(5, 7) + '/' + iso.slice(0, 4) : '';
export const mesAno = iso => (typeof iso === 'string' && /^\d{4}-\d{2}/.test(iso)) ? MESES[Number(iso.slice(5, 7)) - 1] + '/' + iso.slice(0, 4) : '';
export const lista = a => a.length <= 1 ? (a[0] || '') : a.slice(0, -1).join(', ') + ' e ' + a[a.length - 1];
export const plural = (n, um, varios) => n + ' ' + (n === 1 ? um : varios);
export const num = v => Number(v || 0);

// "2026-12-03T14:20:17-03:00" → "03/12/2026, às 14h20"
export function textoDaPosicao(posicao) {
  if (typeof posicao !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(posicao)) return null;
  return ddmmaaaa(posicao.slice(0, 10)) + ', às ' + posicao.slice(11, 13) + 'h' + posicao.slice(14, 16);
}

// ---------------------------------------------------------------- os meses da aba
// o espelho do Conta Azul está inteiro desde a competência 12/2024: o fechamento começa em janeiro de 2025
export const PRIMEIRO_MES = '2025-01';
const doisDig = n => String(n).padStart(2, '0');
export const mesDe = data => data.getFullYear() + '-' + doisDig(data.getMonth() + 1);
export function mesAnterior(mes) {
  const [a, m] = mes.split('-').map(Number);
  return m === 1 ? (a - 1) + '-12' : a + '-' + doisDig(m - 1);
}
export function mesSeguinte(mes) {
  const [a, m] = mes.split('-').map(Number);
  return m === 12 ? (a + 1) + '-01' : a + '-' + doisDig(m + 1);
}
// os meses que dá pra abrir: do mês passado (o último fechado) pra trás, até janeiro de 2025
export function mesesDoFechamento(hoje = new Date()) {
  const lista = [];
  for (let m = mesAnterior(mesDe(hoje)); m >= PRIMEIRO_MES; m = mesAnterior(m)) lista.push(m);
  return lista;
}
export const rotuloDoMes = mes => MESES[Number(mes.slice(5, 7)) - 1] + ' de ' + mes.slice(0, 4);

// o endereço da aba: #fechamento (o mês passado), #fechamento/2026-11 ou #fechamento-2026-11 (o botão do aviso no
// chat: o link do aviso só aceita letra, número, hífen e sublinhado depois do #). Fora da aba, undefined.
export function mesDoEndereco(hash) {
  const m = String(hash || '').replace(/^#/, '').match(/^fechamento(?:[-/](\d{4}-\d{2}))?$/);
  if (!m) return undefined;
  return m[1] || null;
}

// o erro do banco em palavras de gente (quem mostra escapa)
export function textoDoErro(e) {
  const msg = String((e && (e.message || e.details)) || e || '');
  if ((e && e.code === '57014') || /statement timeout/i.test(msg)) return 'o banco demorou demais pra responder';
  // a recusa da regra vem com a frase da função ("Só os sócios veem a previsão do mês."); a do banco, sem ela
  const socios = msg.match(/Só os sócios[^.]*/);
  if (socios) return 'só' + socios[0].slice(2);
  if (e && e.code === '42501') return 'só os sócios veem este relatório';
  if (/failed to fetch|networkerror|load failed/i.test(msg)) return 'sem conexão com o servidor';
  return msg || 'erro desconhecido';
}

export const tituloDoFechamento = d => 'Fechamento de ' + d.mes_nome + ' de ' + d.ano;
// o nome que o Chrome dá ao PDF é o título da tela na hora de imprimir
export const nomeDoArquivo = d => tituloDoFechamento(d);

// a geometria do A4: a página e a margem de dentro, a mesma do PDF aprovado (14 mm em cima, 15 dos lados, 17 embaixo)
export const PAGINA = { largura: 210, altura: 297, cima: 14, lado: 15, baixo: 17 };
export const MM = 96 / 25.4;   // px por milímetro na tela
export const alturaUtilPx = () => (PAGINA.altura - PAGINA.cima - PAGINA.baixo) * MM;
export const larguraUtilMm = () => PAGINA.largura - 2 * PAGINA.lado;

// ---------------------------------------------------------------- as contas que o relatório mostra
export function contas(d) {
  const R = d.receitas, P = d.pagas, E = d.emprestimos;
  const recebidoPrev = num(R.prev_no_mes) + num(R.prev_antes) + num(R.prev_depois);
  const pagasTotal = num(P.operacao) + num(P.prolabore) + num(P.emprestimos);
  const sobra = num(R.entraram) - num(P.operacao) - num(P.prolabore);
  const saldoEmp = num(E.pago) - num(E.tomado);
  const falta = E.falta || [];
  const soma = l => l.reduce((s, f) => s + num(f.v), 0);
  return {
    recebidoPrev, pagasTotal, sobra, saldoEmp,
    faltaTotal: soma(falta),
    faltaGs: soma(falta.filter(f => ['giros', 'samuel', 'direto'].includes(f.grupo))),
    faltaEsc: soma(falta.filter(f => f.grupo === 'escritorio')),
    faltaTer: soma(falta.filter(f => f.grupo === 'terceiros'))
  };
}

// ---------------------------------------------------------------- peças
export const tile = (rotulo, valor, sub, tom = 'marinho') => `
  <div class="tile tom-${tom}">
    <div class="tile-rot">${rotulo}</div>
    <div class="tile-val">${valor}</div>
    <div class="tile-sub">${sub}</div>
  </div>`;

// barras horizontais de uma série só: o rótulo, a barra e o valor (com o % do total, se pedir)
export function barras(itens, { cor = 'azul', total = null, nota = null } = {}) {
  if (!itens.length) return '';
  const m = Math.max(...itens.map(i => num(i.v)), 0.01);
  return `<div class="barras">${itens.map(i => `
    <div class="br-lin">
      <div class="br-rot">${esc(i.nome)}${i.obs ? `<span class="br-obs">${esc(i.obs)}</span>` : ''}</div>
      <div class="br-trilho"><div class="br-barra cor-${i.cor || cor}" style="width:${Math.max(0.6, 100 * num(i.v) / m).toFixed(2)}%"></div></div>
      <div class="br-val">${brl(i.v)}${total ? `<span class="br-pct">${pct(num(i.v), total)}</span>` : ''}</div>
    </div>`).join('')}</div>${nota ? `<p class="nota">${nota}</p>` : ''}`;
}

// a operação do mês, em cascata: o que entrou, o que saiu e o que sobrou
function cascata(d, c) {
  const R = d.receitas, P = d.pagas;
  const entrou = num(R.entraram), op = num(P.operacao), pro = num(P.prolabore), sobra = c.sobra;
  const W = 680, base = 206, topo = 34, x0 = 18, larg = 112, vao = (W - 2 * x0 - 4 * larg) / 3, H = 250;
  const teto = Math.max(entrou, op + pro, 0.01);
  const y = v => base - (base - topo) * v / teto;
  const passos = [
    { rot: 'Recebido', de: 0, ate: entrou, cor: '#3A70B4', val: brl(entrou) },
    { rot: 'Despesas operacionais', de: Math.max(0, entrou - op), ate: entrou, cor: '#C8D3DF', val: '− ' + brl(op) },
    { rot: 'Pró-labore', de: Math.max(0, sobra), ate: Math.max(0, entrou - op), cor: '#C8D3DF', val: '− ' + brl(pro) },
    { rot: sobra >= 0 ? 'Lucro da operação' : 'Prejuízo da operação', de: 0, ate: Math.abs(sobra), cor: sobra >= 0 ? '#1E3554' : '#C43C3C', val: brl(Math.abs(sobra)) }
  ];
  const g = passos.map((p, i) => {
    const x = x0 + i * (larg + vao), y1 = y(p.ate), y0 = y(p.de);
    const liga = i < 3 ? `<line x1="${x + larg}" x2="${x + larg + vao}" y1="${i === 0 ? y1 : y0}" y2="${i === 0 ? y1 : y0}" stroke="#8A96A3" stroke-width="1" stroke-dasharray="3 3"/>` : '';
    return `<rect x="${x}" y="${y1.toFixed(2)}" width="${larg}" height="${Math.max(1.5, y0 - y1).toFixed(2)}" rx="3" fill="${p.cor}"/>
      ${liga}
      <text x="${x + larg / 2}" y="${(y1 - 9).toFixed(2)}" text-anchor="middle" class="cv-val">${p.val}</text>
      <text x="${x + larg / 2}" y="${base + 18}" text-anchor="middle" class="cv-rot">${p.rot}</text>`;
  }).join('');
  return `<svg viewBox="0 0 ${W} ${H}" class="cascata" role="img" aria-label="A operação do mês: entrou ${brl(entrou)}, saíram ${brl(op)} de despesas operacionais e ${brl(pro)} de pró-labore, ${sobra >= 0 ? 'lucro' : 'prejuízo'} da operação de ${brl(Math.abs(sobra))}">
    <line x1="${x0 - 6}" x2="${W - x0 + 6}" y1="${base}" y2="${base}" stroke="#B4BFCB" stroke-width="1"/>
    ${g}</svg>`;
}

// o previsto do mês numa barra só: recebido e em aberto
function barraPrevisto(d, c) {
  const R = d.receitas, prev = num(R.previstas) || 0.01;
  const r = 100 * c.recebidoPrev / prev, a = 100 * num(R.prev_aberto) / prev;
  const det = [num(R.prev_no_mes) ? brl(R.prev_no_mes) + ' em ' + esc(d.mes_nome) : null, num(R.prev_antes) ? brl(R.prev_antes) + ' antes' : null,
    num(R.prev_depois) ? brl(R.prev_depois) + ' já em ' + esc(d.mes_prox_nome) : null].filter(Boolean);
  return `<div class="pilha">
      <div class="pl-seg cor-azul" style="width:${r.toFixed(2)}%"></div>
      <div class="pl-seg cor-err" style="width:${a.toFixed(2)}%"></div>
    </div>
    <div class="legenda">
      <span><i class="sw cor-azul"></i>Recebido: <b>${brl(c.recebidoPrev)}</b>${det.length ? ' (' + lista(det) + ')' : ''}</span>
      <span><i class="sw cor-err"></i>Em aberto: <b>${brl(R.prev_aberto)}</b></span>
    </div>`;
}

const cabecalho = cab => `${cab.some(c => c.w) ? `<colgroup>${cab.map(c => `<col${c.w ? ` style="width:${c.w}"` : ''}>`).join('')}</colgroup>` : ''}
    <thead><tr>${cab.map(c => `<th class="${c.n ? 'num' : ''}">${c.t}</th>`).join('')}</tr></thead>`;

// uma tabela que pode quebrar de página: o que vem antes (o título), as linhas, o total, o que vem depois (a nota)
export const tabela = ({ antes = '', cab, linhas, total = '', depois = '', cls = '', continua = '' }) =>
  ({ tabela: { antes, cab, linhas, total, depois, cls, continua } });

// o HTML de uma tabela com as linhas de..ate (o título só no primeiro pedaço, o total e a nota só no último)
export function htmlDaTabela(t, de = 0, ate = t.linhas.length) {
  const primeiro = de === 0, ultimo = ate >= t.linhas.length;
  return (primeiro ? t.antes : (t.continua ? `<p class="continua">${t.continua}</p>` : '')) +
    `<table class="tb ${t.cls}">${cabecalho(t.cab)}<tbody>${t.linhas.slice(de, ate).join('')}${ultimo && t.total ? t.total.replace('<tr>', '<tr class="total">') : ''}</tbody></table>` +
    (ultimo ? t.depois : '');
}

export const htmlDoBloco = b => b.tabela ? htmlDaTabela(b.tabela) : b.html;

// as duas tabelas dos clientes com as mesmas colunas: as parcelas e o valor ficam um embaixo do outro
const COLS_CLI = meio => [{ t: '', w: '6mm' }, { t: 'Cliente', w: '74mm' }, { t: meio, w: '64mm' }, { t: 'Parcelas', n: 1, w: '14mm' }, { t: 'Valor', n: 1 }];

// ---------------------------------------------------------------- as seções (cada uma começa numa página nova)
export function secoesDoFechamento(d, { logo = 'assets/logo-mr.png' } = {}) {
  const R = d.receitas, P = d.pagas, E = d.emprestimos, A = d.atrasados, N = d.nao_pagas, EM = d.empurradas, I = d.inadimplentes;
  const c = contas(d);
  const MES = esc(d.mes_nome), MES_PROX = esc(d.mes_prox_nome);
  const titulo = esc(tituloDoFechamento(d));
  const posTxt = textoDaPosicao(d.posicao);
  const nCli = (I.clientes || []).length;
  const antes = E.antes || { valor: 0, quando: '', lista: [] };
  const grupos = E.grupos || [];

  // 1. o resumo
  const resumo = [
    { html: `<header class="marca">
      ${logo ? `<img src="${esc(logo)}" alt="">` : ''}
      <div><div class="nome">Macedo &amp; Reis</div><div class="sob">CONTABILIDADE</div></div>
      <div class="dir">Uso interno dos sócios</div>
    </header>
    <h1>${titulo}</h1>
    <p class="posicao">${posTxt ? `Posição do Conta Azul em <b>${posTxt}</b>.` : 'Sem leitura do Conta Azul registrada.'} O que foi pago e ainda não foi baixado lá aparece aqui como em aberto.</p>
    <h2>Resumo</h2>
    <div class="tiles">
      ${tile('Receitas que entraram em ' + MES, brl(R.entraram), `contra <b>${brl(R.previstas)}</b> previstos pro mês`, 'azul')}
      ${tile('Inadimplentes de ' + MES, brl(R.prev_aberto), nCli ? `do que venceu no mês, de <b>${plural(nCli, 'cliente', 'clientes')}</b>` : 'tudo o que venceu no mês foi recebido', 'err')}
      ${tile(c.sobra >= 0 ? 'Lucro da operação' : 'Prejuízo da operação', brl(Math.abs(c.sobra)), 'o recebido menos as despesas operacionais e o pró-labore pagos no mês', c.sobra >= 0 ? 'marinho' : 'err')}
      ${tile(c.saldoEmp > 0 ? 'Empréstimos: o passivo caiu' : c.saldoEmp < 0 ? 'Empréstimos: o passivo subiu' : 'Empréstimos: empatou', brl(Math.abs(c.saldoEmp)), `pagou <b>${brl(E.pago)}</b> e tomou <b>${brl(E.tomado)}</b>`, c.saldoEmp > 0 ? 'ok' : c.saldoEmp < 0 ? 'err' : 'marinho')}
    </div>` },
    { html: `<h3>A operação do mês</h3>${cascata(d, c)}` },
    { html: `<h3>Pontos de atenção</h3>
    <ul class="destaques">
      <li><span>Despesas que venciam em ${MES} e não foram pagas: ${num(N.abertas)} de ${num(N.despesas)}</span><span class="q err">${brl(N.valor)}</span></li>
      <li><span>Despesas que venciam em ${MES} e foram empurradas pra frente: ${num(EM.n)}</span><span class="q">${brl(EM.valor)}</span></li>
      <li><span>Empréstimos pagos em ${MES} que ${esc(antes.quando)}</span><span class="q">${brl(antes.valor)}</span></li>
      <li><span>Despesas que venceram antes de ${MES} e seguem sem pagar (${plural(num(A.despesas.parcelas), 'parcela', 'parcelas')})</span><span class="q err">${brl(A.despesas.valor)}</span></li>
      <li><span>Clientes inadimplentes de meses anteriores (${plural(num(A.receitas.clientes_n), 'cliente', 'clientes')})</span><span class="q err">${brl(A.receitas.valor)}</span></li>
      <li><span>Empréstimos: falta pagar (as parcelas em aberto, com os juros)</span><span class="q">${brl(c.faltaTotal)}</span></li>
    </ul>` }
  ];

  // 2. as receitas
  const tipos = R.por_tipo || [];
  const linhasTipo = tipos.map(t => {
    const prev = num(t.previsto) || 0.01, maxTipo = Math.max(...tipos.map(x => num(x.previsto)), 0.01);
    return `<tr>
    <td>${esc(t.nome)}</td>
    <td class="num">${brl(t.previsto)}</td>
    <td class="num">${brl(t.recebido)}</td>
    <td class="num ${num(t.aberto) > 0 ? 'err' : 'apagado'}">${num(t.aberto) > 0 ? brl(t.aberto) : '—'}</td>
    <td class="mini"><div class="mini-trilho" style="width:${(100 * num(t.previsto) / maxTipo).toFixed(2)}%">
      <div class="mini-seg cor-azul" style="width:${(100 * num(t.recebido) / prev).toFixed(2)}%"></div><div class="mini-seg cor-err" style="width:${(100 * num(t.aberto) / prev).toFixed(2)}%"></div></div></td>
  </tr>`;
  });
  const outrasRec = (R.outras || []).map(o => esc(o.nome) + ' ' + brl(o.v)).join(' · ');
  const receitas = [
    { html: `<div class="secao-cab"><h2>Receitas</h2></div>
    <p class="lead">O que vencia em ${MES} e o que de fato entrou.</p>
    <div class="tiles t3">
      ${tile('Previstas pra ' + MES, brl(R.previstas), 'o que vence no mês', 'marinho')}
      ${tile('Entraram em ' + MES, brl(R.entraram), `<b>${brl(R.do_mes)}</b> do que venceu no mês`, 'azul')}
      ${tile('Seguem em aberto', brl(R.prev_aberto), `do que venceu em ${MES}`, 'err')}
    </div>` },
    { html: `<h3>O previsto pra ${MES}: ${brl(R.previstas)}</h3>${barraPrevisto(d, c)}` },
    tabela({
      antes: '<h3>Por tipo de receita</h3>', continua: 'Por tipo de receita, continuação',
      cab: [{ t: 'Tipo' }, { t: 'Previsto', n: 1 }, { t: 'Recebido', n: 1 }, { t: 'Em aberto', n: 1 }, { t: '' }],
      linhas: linhasTipo,
      total: `<tr><td>Total</td><td class="num">${brl(R.previstas)}</td><td class="num">${brl(c.recebidoPrev)}</td><td class="num err">${brl(R.prev_aberto)}</td><td></td></tr>`,
      depois: `<p class="nota">Recebido: o que entrou, em ${MES} ou antes.${outrasRec ? ` O grupo Outras junta: ${outrasRec}.` : ''}</p>`
    }),
    { html: `<h3>O que entrou em ${MES}: ${brl(R.entraram)}</h3>
    <div class="chips">
      <span class="chip">Do que venceu no mês <b>${brl(R.do_mes)}</b></span>
      ${num(R.atrasados) ? `<span class="chip">De atrasados <b>${brl(R.atrasados)}</b></span>` : ''}
      ${num(R.adiantados) ? `<span class="chip">Adiantados <b>${brl(R.adiantados)}</b></span>` : ''}
    </div>` }
  ];

  // 3. os inadimplentes
  const linhasInad = (I.clientes || []).map((x, i) => `<tr>
    <td class="pos">${i + 1}</td>
    <td>${esc(x.cli)}</td>
    <td class="cinza">${esc(lista((x.oques || []).map(String)))}</td>
    <td class="num">${num(x.n)}</td>
    <td class="num">${brl(x.v)}</td>
  </tr>`);
  const linhasAtrR = (A.receitas.clientes || []).map((x, i) => `<tr><td class="pos">${i + 1}</td><td>${esc(x.cli)}</td><td class="cinza">${ddmmaaaa(x.desde)}</td><td class="num">${num(x.n)}</td><td class="num">${brl(x.v)}</td></tr>`);
  const inadimplentes = [
    nCli ? tabela({
      antes: `<div class="secao-cab"><h2>Inadimplentes</h2></div>
    <p class="lead">Os clientes com parcelas vencidas e em aberto no Conta Azul.</p>
    <h3>De ${MES}: ${brl(I.valor)}</h3>
    <p class="lead">O que venceu em ${MES} e segue em aberto: ${plural(num(I.parcelas), 'parcela', 'parcelas')}, de ${plural(nCli, 'cliente', 'clientes')}.</p>`,
      continua: `Inadimplentes de ${MES}, continuação`,
      cab: COLS_CLI('O que ficou em aberto'), linhas: linhasInad,
      total: `<tr><td></td><td>Total</td><td class="cinza">${plural(nCli, 'cliente', 'clientes')}</td><td class="num">${num(I.parcelas)}</td><td class="num err">${brl(I.valor)}</td></tr>`
    }) : { html: `<div class="secao-cab"><h2>Inadimplentes</h2></div>
    <p class="lead">Ninguém de ${MES}: tudo o que venceu no mês foi recebido.</p>` }
  ];
  if (num(A.receitas.parcelas) > 0) {
    inadimplentes.push(tabela({
      antes: `<h3>De meses anteriores: ${brl(A.receitas.valor)}</h3>
    <p class="lead">Clientes inadimplentes de outros meses: ${plural(num(A.receitas.parcelas), 'parcela', 'parcelas')}, de ${plural(num(A.receitas.clientes_n), 'cliente', 'clientes')}, desde ${mesAno(A.receitas.desde)}.</p>`,
      continua: 'Inadimplentes de meses anteriores, continuação',
      cab: COLS_CLI('A mais antiga venceu em'), linhas: linhasAtrR,
      total: `<tr><td></td><td>Total</td><td class="cinza">${plural(num(A.receitas.clientes_n), 'cliente', 'clientes')}</td><td class="num">${num(A.receitas.parcelas)}</td><td class="num err">${brl(A.receitas.valor)}</td></tr>`
    }));
  }

  // 4. as despesas
  const outrasOp = (P.outras || []).map(o => esc(o.nome) + ' ' + brl(o.v)).join(' · ');
  const restoOp = num(P.outras_resto_n);
  const notaOp = outrasOp ? `O grupo Outras junta: ${outrasOp}${restoOp ? ` e mais ${plural(restoOp, 'tipo menor', 'tipos menores')}` : ''}.` : null;
  const despesas = [
    { html: `<div class="secao-cab"><h2>Despesas pagas em ${MES}</h2><span class="tot">${brl(c.pagasTotal)}</span></div>
    <p class="lead">Tudo o que saiu no mês, com os empréstimos e os giros.</p>
    ${barras([
      { nome: 'Empréstimos e giros', obs: 'com os juros', v: P.emprestimos },
      { nome: 'Operação', v: P.operacao },
      { nome: 'Pró-labore', v: P.prolabore }
    ], { total: c.pagasTotal, nota: num(antes.valor) > 0 ? `Dos ${brl(P.emprestimos)} de empréstimos e giros, ${brl(antes.valor)} ${esc(antes.quando)} (o detalhe está em Empréstimos).` : null })}` },
    { html: `<h3>A operação, por tipo: ${brl(P.operacao)}</h3>
    ${barras((P.operacao_por_tipo || []).map(t => ({ nome: t.nome, v: t.v, cor: t.nome === 'Outras' ? 'neutro' : 'azul' })), { total: num(P.operacao), nota: notaOp })}` }
  ];
  // a parcela de empréstimo que o banco debitou e estornou segue devida: no Conta Azul ela não aparece em aberto
  const estornou = l => l.estornada ? '<span class="nota-cel">o banco debitou e estornou</span>' : '';
  const linhasNaoPagas = (N.lista || []).map(l => `<tr><td>${esc(l.desc)}${estornou(l)}</td><td class="num">${ddmm(l.venc)}</td><td class="num">${brl(l.v)}</td></tr>`);
  const nDepois = num(N.pagas_depois_n);
  const depoisNaoPagas = nDepois > 0 ? `<p class="nota">${nDepois === 1 ? 'Outra foi paga' : `Outras ${nDepois} foram pagas`} só em ${MES_PROX}: ${brl(N.pagas_depois_v)}.</p>` : '';
  despesas.push(num(N.abertas) === 0
    ? { html: `<h2>Venciam em ${MES} e não foram pagas</h2><p class="lead">Todas as ${num(N.despesas)} despesas que venciam no mês foram pagas.</p>${depoisNaoPagas}` }
    : tabela({
      antes: `<h2>Venciam em ${MES} e não foram pagas</h2>
    <p class="lead"><b>${num(N.abertas)} de ${num(N.despesas)}</b> despesas, <b class="err">${brl(N.valor)}</b>.</p>`,
      continua: `Venciam em ${MES} e não foram pagas, continuação`,
      cab: [{ t: 'Despesa' }, { t: 'Venceu', n: 1 }, { t: 'Valor', n: 1 }], linhas: linhasNaoPagas,
      total: `<tr><td>Total</td><td></td><td class="num err">${brl(N.valor)}</td></tr>`, depois: depoisNaoPagas
    }));
  if (num(A.despesas.parcelas) > 0) {
    despesas.push(tabela({
      antes: `<h2>Venceram antes de ${MES} e seguem sem pagar</h2>
    <p class="lead"><b class="err">${brl(A.despesas.valor)}</b> em ${plural(num(A.despesas.parcelas), 'parcela', 'parcelas')}, desde ${mesAno(A.despesas.desde)}.</p>`,
      continua: `Venceram antes de ${MES} e seguem sem pagar, continuação`,
      cab: [{ t: 'Despesa' }, { t: 'A mais antiga venceu em', n: 1 }, { t: 'Parcelas', n: 1 }, { t: 'Valor', n: 1 }],
      linhas: (A.despesas.grupos || []).map(g => `<tr><td>${esc(g.nome)}</td><td class="num">${ddmmaaaa(g.desde)}</td><td class="num">${num(g.n)}</td><td class="num">${brl(g.v)}</td></tr>`),
      total: `<tr><td>Total</td><td></td><td class="num">${num(A.despesas.parcelas)}</td><td class="num err">${brl(A.despesas.valor)}</td></tr>`
    }));
  }
  const avisoSeq = EM.pela_sequencia ? '<p class="aviso">O Conta Azul não guarda a data antiga. Até 03/12/2026, estas foram achadas pela sequência das parcelas, e uma despesa avulsa empurrada não aparece aqui.</p>' : '';
  despesas.push(num(EM.n) === 0
    ? { html: `<h2>Venciam em ${MES} e foram empurradas</h2><p class="lead">Nenhuma.</p>${avisoSeq}` }
    : tabela({
      antes: `<h2>Venciam em ${MES} e foram empurradas</h2>
    <p class="lead"><b>${plural(num(EM.n), 'despesa', 'despesas')}</b>, <b>${brl(EM.valor)}</b>.</p>`,
      continua: `Venciam em ${MES} e foram empurradas, continuação`,
      cab: [{ t: 'Despesa' }, { t: 'Venceria', n: 1 }, { t: 'Vence agora', n: 1 }, { t: 'Valor', n: 1 }, { t: 'Situação' }],
      linhas: (EM.lista || []).map(l => `<tr><td>${esc(l.desc)}</td><td class="num">${ddmm(l.venceria)}</td><td class="num">${ddmm(l.vence)}</td><td class="num">${brl(l.v)}</td><td class="cinza">${esc(l.situacao)}</td></tr>`),
      depois: avisoSeq
    }));

  // 5. os empréstimos
  const linhaGrupo = (nome, tomou, pagou, extra = '') => {
    const varia = pagou - tomou;
    const txt = varia > 0 ? `<span class="ok">caiu ${brl(varia)}</span>` : varia < 0 ? `<span class="err">subiu ${brl(-varia)}</span>` : '<span class="cinza">empatou</span>';
    return `<tr class="grp"><td>${nome}${extra}</td><td class="num">${tomou > 0 ? brl(tomou) : '<span class="apagado">não tomou</span>'}</td><td class="num">${brl(pagou)}</td><td class="num">${txt}</td></tr>`;
  };
  const linhasGrupos = [];
  for (const g of grupos) {
    const extra = num(g.estornado) > 0 ? `<span class="nota-cel">sem os ${brl(g.estornado)} que o banco debitou e estornou no mesmo dia</span>` : '';
    linhasGrupos.push(linhaGrupo(esc(g.nome), num(g.tomou), num(g.pagou), extra) +
      (g.partes || []).map(p => `<tr class="sub"><td>${esc(p.nome)}</td><td></td><td class="num">${brl(p.v)}</td><td></td></tr>`).join(''));
  }
  const totGrupos = `<tr><td>Total</td><td class="num">${brl(E.tomado)}</td><td class="num">${brl(E.pago)}</td><td class="num">${c.saldoEmp > 0 ? `<span class="ok">caiu ${brl(c.saldoEmp)}</span>` : c.saldoEmp < 0 ? `<span class="err">subiu ${brl(-c.saldoEmp)}</span>` : '<span class="cinza">empatou</span>'}</td></tr>`;
  const emprestimos = [
    { html: `<div class="secao-cab"><h2>Empréstimos</h2></div>
    <p class="lead">Tudo: os giros rápidos, os cartões, os do escritório e os no nome do Samuel.</p>
    <div class="tiles t3">
      ${tile('Tomado em ' + MES, brl(E.tomado), num(E.tomado) > 0 ? 'entrou de empréstimos e giros' : 'nada', 'champ')}
      ${tile('Pago em ' + MES, brl(E.pago), 'com os juros', 'azul')}
      ${tile(c.saldoEmp > 0 ? 'O passivo caiu' : c.saldoEmp < 0 ? 'O passivo subiu' : 'Empatou', brl(Math.abs(c.saldoEmp)), c.saldoEmp > 0 ? 'saiu mais do que entrou' : c.saldoEmp < 0 ? 'entrou mais do que saiu' : 'saiu o mesmo que entrou', c.saldoEmp > 0 ? 'ok' : c.saldoEmp < 0 ? 'err' : 'marinho')}
    </div>` }
  ];
  if (num(E.tomado) > 0) emprestimos.push({ html: `<h3>Tomado, por origem: ${brl(E.tomado)}</h3>${barras(E.tomado_por || [], { cor: 'champ' })}` });
  if (linhasGrupos.length) {
    emprestimos.push(tabela({
      antes: '<h3>Tomou e pagou, por grupo</h3>', continua: 'Tomou e pagou, por grupo, continuação',
      cab: [{ t: 'Grupo' }, { t: 'Tomou', n: 1 }, { t: 'Pagou, com os juros', n: 1 }, { t: 'O passivo', n: 1 }],
      linhas: linhasGrupos, total: totGrupos,
      depois: grupos.some(g => g.id === 'gs') ? '<p class="nota">O tomado não separa os giros dos empréstimos no nome do Samuel: a mesma descrição do Conta Azul vira um ou outro, então os dois vão juntos.</p>' : ''
    }));
  }
  if ((antes.lista || []).length) {
    emprestimos.push(tabela({
      antes: `<h3>Do que foi pago, ${brl(antes.valor)} ${esc(antes.quando)}</h3>`, continua: 'Do que foi pago, continuação',
      cab: [{ t: 'Empréstimo' }, { t: 'Era de' }, { t: 'Pago em', n: 1 }, { t: 'Valor', n: 1 }],
      linhas: antes.lista.map(l => `<tr><td>${esc(l.desc)}</td><td class="cinza">${l.vencia ? 'vencia em ' + ddmm(l.vencia) : 'giro de ' + esc(l.giro)}</td><td class="num">${ddmm(l.pago)}</td><td class="num">${brl(l.v)}</td></tr>`)
    }));
  }
  if (c.faltaTotal > 0) {
    emprestimos.push({ html: `<h3>Falta pagar: ${brl(c.faltaTotal)}</h3>
    <p class="lead">As parcelas em aberto no Conta Azul, com os juros.</p>
    ${barras((E.falta || []).map(f => ({ nome: f.nome, obs: f.obs, v: f.v, cor: 'marinho' })), { total: c.faltaTotal })}
    <p class="nota">${pct(c.faltaGs, c.faltaTotal)} está nos giros e no nome do Samuel (com o direto), ${pct(c.faltaEsc, c.faltaTotal)} é do escritório com os bancos e ${pct(c.faltaTer, c.faltaTotal)} está no nome de terceiros.</p>` });
  }

  return [resumo, receitas, inadimplentes, despesas, emprestimos].map(blocos => ({ blocos }));
}

// ---------------------------------------------------------------- as páginas
// Cada seção começa numa página nova; cada bloco vai inteiro pra página em que cabe, e a tabela que não cabe quebra
// entre as linhas (o título fica no primeiro pedaço; o total e a nota, no último). medir(html) diz a altura em px de um
// bloco com a largura da página. Devolve as páginas, cada uma uma lista de HTML de blocos.
export function paginar(secoes, medir, alturaUtil) {
  const paginas = [];
  let atual = null, usado = 0;
  const nova = () => { atual = []; paginas.push(atual); usado = 0; };
  const pores = (html, h) => { atual.push(html); usado += h; };
  for (const s of secoes) {
    nova();
    for (const b of s.blocos) {
      if (!b.tabela) {
        const html = b.html, h = medir(html);
        if (usado > 0 && usado + h > alturaUtil) nova();
        pores(html, h);
        continue;
      }
      const t = b.tabela, n = t.linhas.length;
      let de = 0;
      for (;;) {
        const resta = alturaUtil - usado;
        const cabe = ate => medir(htmlDaTabela(t, de, ate)) <= resta;
        const minimo = Math.min(de + 1, n);   // pelo menos uma linha junto com o título (ou a tabela vazia inteira)
        const coube = cabe(minimo);
        if (!coube && usado > 0) { nova(); continue; }
        // o maior pedaço que cabe no que sobrou da página (a altura só cresce com as linhas: busca binária); se nem
        // uma linha cabe numa página vazia, vai uma assim mesmo, cortada no fim da página
        let lo = minimo, hi = n;
        if (coube) {
          while (lo < hi) {
            const meio = Math.ceil((lo + hi) / 2);
            if (cabe(meio)) lo = meio; else hi = meio - 1;
          }
        }
        const html = htmlDaTabela(t, de, lo);
        pores(html, medir(html));
        de = lo;
        if (de >= n) break;
        nova();
      }
    }
  }
  return paginas;
}

// o rodapé de cada página, como o do PDF aprovado (o título é o do relatório: o fechamento, a previsão)
export const rodapeDaPagina = (d, pagina, total, titulo = tituloDoFechamento(d)) =>
  `<div class="rodape"><span>Macedo &amp; Reis Contabilidade · ${esc(titulo)} · uso interno dos sócios</span><span>página ${pagina} de ${total}</span></div>`;

export const htmlDasPaginas = (d, paginas, titulo = tituloDoFechamento(d)) => paginas.map((blocos, i) =>
  `<section class="fe-pagina"><div class="fe-corpo">${blocos.map(h => `<div class="fe-bloco">${h}</div>`).join('')}</div>${rodapeDaPagina(d, i + 1, paginas.length, titulo)}</section>`).join('');

// ---------------------------------------------------------------- o estilo (o do PDF aprovado, tudo dentro de .fe-doc)
export const CSS = `
.fe-doc{--marinho:#1E3554;--azul:#3A70B4;--champ:#E3A75F;--tinta:#1A2330;--cinza:#55606E;--apagado:#8A96A3;
  --linha:#D5DEE8;--fio:#E6ECF2;--cartao:#F5F8FB;--err:#C43C3C;--ok:#157347;--neutro:#C8D3DF;
  font-family:'Manrope','Helvetica Neue',Arial,sans-serif;font-size:9.2pt;line-height:1.45;color:var(--tinta);
  font-variant-numeric:tabular-nums;-webkit-print-color-adjust:exact;print-color-adjust:exact;text-align:left;letter-spacing:normal}
.fe-doc *{box-sizing:border-box}
.fe-doc .fe-pagina{position:relative;width:${PAGINA.largura}mm;height:${PAGINA.altura}mm;padding:${PAGINA.cima}mm ${PAGINA.lado}mm ${PAGINA.baixo}mm;background:#fff;overflow:hidden}
.fe-doc .fe-bloco{display:flow-root}
.fe-doc .rodape{position:absolute;left:${PAGINA.lado}mm;right:${PAGINA.lado}mm;bottom:6.2mm;display:flex;justify-content:space-between;align-items:center;font-size:7.2pt;font-weight:500;color:var(--cinza)}
.fe-doc b{font-weight:700}
.fe-doc .marca{display:flex;align-items:center;gap:10px;padding-bottom:9px;border-bottom:1.4pt solid var(--marinho)}
.fe-doc .marca img{width:34px;height:34px;object-fit:contain}
.fe-doc .marca .nome{font-family:'Fraunces',Georgia,serif;font-weight:600;font-size:13.5pt;line-height:1;color:var(--tinta)}
.fe-doc .marca .sob{font-weight:600;font-size:6.6pt;letter-spacing:.22em;color:var(--cinza);margin-top:3px}
.fe-doc .marca .dir{margin-left:auto;text-align:right;font-size:8pt;color:var(--cinza)}
.fe-doc h1{font-family:'Fraunces',Georgia,serif;font-weight:600;font-size:25pt;line-height:1.1;color:var(--marinho);margin:18px 0 6px;letter-spacing:-.01em;text-transform:none}
.fe-doc .posicao{font-size:8.6pt;color:var(--cinza);margin:0 0 16px}
.fe-doc .posicao b{color:var(--tinta);font-weight:600}
.fe-doc h2{font-family:'Fraunces',Georgia,serif;font-weight:600;font-size:15pt;line-height:1.2;color:var(--marinho);margin:16px 0 3px;text-transform:none;letter-spacing:normal}
.fe-doc h3{font-family:'Manrope','Helvetica Neue',Arial,sans-serif;font-size:9.8pt;font-weight:700;color:var(--tinta);margin:13px 0 4px;text-transform:none;letter-spacing:normal}
.fe-doc .lead{margin:0 0 7px;color:var(--cinza)}
.fe-doc .lead b{color:var(--tinta)}
.fe-doc .lead b.err{color:var(--err)}
.fe-doc .continua{margin:4px 0 2px;font-size:8pt;font-weight:600;color:var(--cinza)}
.fe-doc .tiles{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:8px 0 6px}
.fe-doc .tiles.t3{grid-template-columns:1fr 1fr 1fr}
.fe-doc .tile{border:1px solid var(--linha);border-left:3.5px solid var(--marinho);border-radius:6px;padding:10px 12px 11px;background:#fff}
.fe-doc .tile.tom-err{border-left-color:var(--err)} .fe-doc .tile.tom-ok{border-left-color:var(--ok)} .fe-doc .tile.tom-azul{border-left-color:var(--azul)} .fe-doc .tile.tom-champ{border-left-color:var(--champ)}
.fe-doc .tile-rot{font-size:8.2pt;font-weight:600;color:var(--cinza)}
.fe-doc .tile-val{font-family:'Fraunces',Georgia,serif;font-weight:600;font-size:18.5pt;line-height:1.15;color:var(--marinho);margin:3px 0 2px;white-space:nowrap}
.fe-doc .tom-err .tile-val{color:var(--err)} .fe-doc .tom-ok .tile-val{color:var(--ok)}
.fe-doc .tile-sub{font-size:8.2pt;color:var(--cinza)}
.fe-doc .tile-sub b{color:var(--tinta);font-weight:600}
.fe-doc .cascata{width:100%;height:auto;display:block;margin:4px 0 0}
.fe-doc .cv-val{font-family:'Manrope',sans-serif;font-weight:700;font-size:13px;fill:var(--tinta)}
.fe-doc .cv-rot{font-family:'Manrope',sans-serif;font-weight:600;font-size:12px;fill:var(--cinza)}
.fe-doc .destaques{margin:6px 0 0;padding:0;list-style:none;border-top:1px solid var(--fio)}
.fe-doc .destaques li{display:flex;gap:10px;padding:7px 0;border-bottom:1px solid var(--fio)}
.fe-doc .destaques li .q{margin-left:auto;font-weight:700;white-space:nowrap}
.fe-doc .destaques li .q.err{color:var(--err)}
.fe-doc .barras{display:grid;gap:4px;margin:4px 0 2px}
.fe-doc .br-lin{display:grid;grid-template-columns:52mm 1fr 34mm;align-items:center;gap:8px}
.fe-doc .br-rot{font-size:8.5pt;line-height:1.22}
.fe-doc .br-obs{display:block;font-size:7.6pt;color:var(--cinza)}
.fe-doc .br-trilho{height:11px;background:var(--cartao);border-radius:2px}
.fe-doc .br-barra{height:100%;border-radius:0 3px 3px 0}
.fe-doc .br-val{text-align:right;font-weight:600;white-space:nowrap}
.fe-doc .br-pct{display:inline-block;min-width:9mm;margin-left:6px;color:var(--cinza);font-weight:500}
.fe-doc .cor-azul{background:var(--azul)} .fe-doc .cor-err{background:var(--err)} .fe-doc .cor-marinho{background:var(--marinho)} .fe-doc .cor-champ{background:var(--champ)} .fe-doc .cor-neutro{background:var(--neutro)}
.fe-doc .pilha{display:flex;height:16px;gap:2px;margin:8px 0 6px}
.fe-doc .pl-seg:first-child{border-radius:3px 0 0 3px} .fe-doc .pl-seg:last-child{border-radius:0 3px 3px 0}
.fe-doc .legenda{display:flex;flex-wrap:wrap;gap:4px 18px;font-size:8.4pt;color:var(--cinza)}
.fe-doc .legenda b{color:var(--tinta);font-weight:700}
.fe-doc .sw{display:inline-block;width:9px;height:9px;border-radius:2px;margin-right:5px;vertical-align:-1px}
.fe-doc .tb{width:100%;border-collapse:collapse;margin:4px 0 2px;font-size:8.5pt;background:transparent}
.fe-doc .tb th{font-weight:600;font-size:7.6pt;color:var(--cinza);text-align:left;padding:0 6px 4px;border-bottom:1px solid var(--linha);background:transparent;text-transform:none;letter-spacing:normal}
.fe-doc .tb td{padding:3.4px 6px;line-height:1.38;border-bottom:1px solid var(--fio);vertical-align:top;background:transparent}
.fe-doc .tb .num{text-align:right;white-space:nowrap}
.fe-doc .tb th.num{text-align:right}
.fe-doc .tb tr.total td{border-top:1.2pt solid var(--marinho);border-bottom:none;font-weight:700;padding-top:6px}
.fe-doc .tb td:first-child,.fe-doc .tb th:first-child{padding-left:0}
.fe-doc .tb td:last-child,.fe-doc .tb th:last-child{padding-right:0}
.fe-doc .tb .pos{color:var(--apagado);width:5mm}
.fe-doc .tb .mini{width:26mm;vertical-align:middle}
.fe-doc .mini-trilho{display:flex;height:7px;gap:1px}
.fe-doc .mini-seg{height:100%}
.fe-doc .tb tr.sub td{padding-top:1px;padding-bottom:4px;color:var(--cinza);font-size:8.2pt;border-bottom:1px solid var(--fio)}
.fe-doc .tb tr.sub td:first-child{padding-left:12px}
.fe-doc .tb tr.grp:has(+ tr.sub) td{border-bottom:none}
.fe-doc .nota-cel{display:block;font-size:7.8pt;color:var(--cinza);font-weight:400}
.fe-doc .err{color:var(--err)} .fe-doc .ok{color:var(--ok)} .fe-doc .cinza{color:var(--cinza)} .fe-doc .apagado{color:var(--apagado)}
.fe-doc .tb td .ok,.fe-doc .tb td .err{font-weight:600}
.fe-doc .nota{font-size:8pt;color:var(--cinza);margin:6px 0 0}
.fe-doc .aviso{font-size:8pt;color:var(--cinza);margin:6px 0 0;padding:6px 9px;background:var(--cartao);border-radius:4px}
.fe-doc .secao-cab{display:flex;align-items:baseline;gap:12px}
.fe-doc .secao-cab .tot{margin-left:auto;font-family:'Fraunces',Georgia,serif;font-weight:600;font-size:15pt;color:var(--marinho)}
.fe-doc .chips{display:flex;flex-wrap:wrap;gap:6px 8px;margin:6px 0 0}
.fe-doc .chip{border:1px solid var(--linha);border-radius:4px;padding:4px 8px;font-size:8.4pt;color:var(--cinza)}
.fe-doc .chip b{color:var(--tinta)}
`;
