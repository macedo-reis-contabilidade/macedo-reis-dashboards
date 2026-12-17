// ============================================================
// MACEDO & REIS — Reforma Tributária · a recomendação do sistema, empresa por empresa (17/12/2026)
// O pedido do Samuel ("um caminho mais rápido, intuitivo, objetivo, pra ver se realmente vamos colocar todas as empresas
// no regime por dentro do Simples, ou se terão exceções") e o do Diego (os três cenários de crédito das compras — todos os
// fornecedores no Simples por dentro, todos com crédito cheio e o real, pelo regime de cada fornecedor nas notas de
// entrada — e as notas de venda, que dizem quanto vai pra empresa que aproveita o crédito).
//
// Os números vêm da triagem gravada em rt_parametros (chave TRIAGEM_CHAVE): pra cada caso, o motor (rt-motor.js) rodado
// nos três cenários das compras, com as variações testadas, e o que as notas mostram (os fornecedores por regime, pelo
// CRT de quem emitiu; as NFS-e de venda por tipo de cliente). Aqui ficam as regras que transformam esses números no que
// fazer, no lado, na confiança, no porquê e no que falta — e os textos da tela. Puro: sem DOM e sem banco.
//
// O que fazer (acao), pelo lado da conta e pela decisão de hoje do caso:
//   · com a opção por fora (registrada ou decidida): o lado "dentro" é cancelar; "fora" é manter; "depende" é conferir
//     (e, sem a resposta até o prazo, cancelar: por dentro é o padrão, e a opção de março vale a partir de julho);
//   · sem a opção por fora: "dentro" é nada a fazer; "fora" é avaliar na próxima janela.
// A confiança: alta quando nem as variações testadas nem os cenários das compras viram a conclusão e o lado das vendas é
// conhecido ou não importa; média quando depende de um dado plausível que o sistema não mede; baixa quando a diferença
// é pequena ou vira com as variações.
//
// Quem compra (17/12/2026, à tarde): além das NFS-e de venda gravadas na triagem, a recomendação lê da ficha o relatório
// de saídas do Domínio que alguém importou no bloco B — a parte das vendas para empresas fora do Simples, com o CNPJ de
// cada cliente conferido na Receita (sim_obs.dominio.clientesRegime). A triagem da manhã não lia esse dado, e errou a
// Cogumelos do Portal e a SS Matrizes ("falta saber o regime dos clientes", com o regime na ficha). E a folga: por fora
// só "compensa" se o crédito a mais dos clientes passar o imposto a mais da empresa com alguma sobra (FOLGA_DO_CREDITO);
// com as vendas medidas até 10% acima do limite, a empresa só ganharia repassando quase todo esse crédito ao preço.
//
// As apresentações pro cliente (17/12/2026): o link de cada uma fica em rt_parametros (APRESENTACOES_CHAVE), por caso,
// e a ficha mostra. Só endereço https do claude.ai e do Drive vira link.
// ============================================================

export const TRIAGEM_CHAVE = 'triagem_cancelamento_2026';
export const APRESENTACOES_CHAVE = 'apresentacoes_reforma';
// o crédito a mais dos clientes tem de passar o imposto a mais da empresa em pelo menos 10% para por fora compensar
export const FOLGA_DO_CREDITO = 1.1;

export const ACOES = {
  cancelar: { rotulo: 'Cancelar a opção por fora', curto: 'Cancelar', classe: 'tr-cancelar' },
  manter:   { rotulo: 'Manter por fora', curto: 'Manter por fora', classe: 'tr-manter' },
  conferir: { rotulo: 'Conferir antes do prazo', curto: 'Conferir', classe: 'tr-conferir' },
  portal:   { rotulo: 'Conferir no portal do Simples', curto: 'Conferir no portal', classe: 'tr-conferir' },
  avisar:   { rotulo: 'Avisar o cliente', curto: 'Avisar o cliente', classe: 'tr-conferir' },
  avaliar:  { rotulo: 'Avaliar por fora na próxima janela', curto: 'Avaliar por fora', classe: 'tr-manter' },
  nada:     { rotulo: 'Por dentro: nada a fazer', curto: 'Nada a fazer', classe: 'tr-nada' }
};
// a ordem do painel e do filtro: o que tem prazo primeiro
export const ORDEM_ACOES = ['cancelar', 'conferir', 'portal', 'avisar', 'manter', 'avaliar', 'nada'];
export const CONFIANCA = { alta: 'confiança alta', media: 'confiança média', baixa: 'confiança baixa' };
export const LADOS = { dentro: 'por dentro', fora: 'por fora', depende: 'depende' };
export const CENARIOS = [
  { id: 'pior', rotulo: 'Todos os fornecedores no Simples por dentro', curto: 'Pior' },
  { id: 'real', rotulo: 'O regime de cada fornecedor, pelas notas', curto: 'Real' },
  { id: 'melhor', rotulo: 'Todos com crédito cheio', curto: 'Melhor' }
];

// o que vende pra consumidor (varejo, hospedagem, restaurante, educação, saúde, esporte, serviços pessoais) e a revenda
// agropecuária (quem compra é, na maior parte, o produtor rural, que não aproveita o crédito)
const consumidor = cn => /^(47|55|56|85|86|93|96)/.test(String(cn || ''));
const agro = cn => /^4789/.test(String(cn || ''));
const restaurante = cn => /^56/.test(String(cn || ''));

const num = v => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const texto = (v, max = 600) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : null);
const textos = v => (Array.isArray(v) ? v.map(x => texto(x)).filter(Boolean).slice(0, 8) : []);

export const mil = v => {
  const a = Math.abs(Number(v) || 0);
  if (a >= 1000) return 'R$ ' + (a / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' mil';
  return 'R$ ' + Math.round(a).toLocaleString('pt-BR');
};
export const pct = v => Math.round(Number(v) || 0).toLocaleString('pt-BR') + '%';
const diferencaEmPalavras = d => (d >= 0 ? mil(d) + ' a mais' : mil(-d) + ' a menos');

// a triagem gravada: confere campo a campo (o que vier fora do formato fica de fora; o caso sem os números segue sem eles)
export function lerTriagem(valor) {
  if (!valor || typeof valor !== 'object' || valor.v !== 1 || !valor.casos || typeof valor.casos !== 'object') return null;
  const casos = new Map();
  for (const [id, d] of Object.entries(valor.casos)) {
    if (!/^[0-9a-f-]{36}$/i.test(id) || !d || typeof d !== 'object') continue;
    const cen = {};
    if (d.cen && typeof d.cen === 'object') {
      for (const { id: k } of CENARIOS) {
        const a = d.cen[k];
        if (Array.isArray(a) && num(a[0]) != null) cen[k] = { dif: a[0], pe: num(a[1]), fb: num(a[2]), fs: num(a[3]) };
      }
    }
    const forn = Array.isArray(d.forn) && d.forn.every(x => num(x) != null) && d.forn.length === 5
      ? { n: d.forn[0], total: d.forn[1], regular: d.forn[2], simples: d.forn[3], mei: d.forn[4] } : null;
    const ven = Array.isArray(d.ven) && d.ven.every(x => num(x) != null) && d.ven.length === 5
      ? { total: d.ven[0], pj: d.ven[1], pf: d.ven[2], ex: d.ven[3], cobertura: d.ven[4] } : null;
    const esp = d.esp && typeof d.esp === 'object' ? {
      acao: ACOES[d.esp.acao] ? d.esp.acao : null,
      lado: LADOS[d.esp.lado] ? d.esp.lado : null,
      conf: CONFIANCA[d.esp.conf] ? d.esp.conf : null,
      motivo: texto(d.esp.motivo), fatores: textos(d.esp.fatores), falta: textos(d.esp.falta),
      nota: texto(d.esp.nota), avisar: texto(d.esp.avisar)
    } : null;
    casos.set(id.toLowerCase(), {
      cn: typeof d.cn === 'string' ? d.cn : '', cen: cen.real ? cen : null,
      vmin: num(d.vmin), vmax: num(d.vmax), lim: num(d.lim), rec6: num(d.rec6), forn, ven, esp
    });
  }
  return { feitoEm: typeof valor.feito_em === 'string' ? valor.feito_em : null, notasDe: texto(valor.notas, 60), casos };
}

// o caso tem a opção por fora (registrada, ou decidida e ainda não registrada)?
export const comOpcaoPorFora = c => !!c && (c.status === 'opcao_registrada' || c.decisao === 'por_fora');

// os meses de um relatório em palavras: ['2026-01', …, '2026-08'] → "jan a ago/2026"; um mês só → "set/2026"
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const rotuloDoMes = c => { const m = /^(\d{4})-(\d{2})$/.exec(c || ''); return m && +m[2] >= 1 && +m[2] <= 12 ? MESES[+m[2] - 1] + '/' + m[1] : null; };
export function periodoDosMeses(meses) {
  const v = (Array.isArray(meses) ? meses : []).filter(c => rotuloDoMes(c)).sort();
  if (!v.length) return null;
  const a = v[0], b = v[v.length - 1];
  if (a === b) return rotuloDoMes(a);
  return a.slice(0, 4) === b.slice(0, 4) ? MESES[+a.slice(5) - 1] + ' a ' + rotuloDoMes(b) : rotuloDoMes(a) + ' a ' + rotuloDoMes(b);
}

// as vendas medidas na ficha: o relatório de saídas do Domínio importado no bloco B, com o regime dos clientes conferido
// na Receita (a parte das vendas para empresas fora do Simples e quanto do valor teve o regime conferido — vale com 50%
// ou mais). Sem ele, o % de clientes empresa que o relatório de saídas ou as notas deram (sem o regime). Null sem nada
// medido: o % digitado à mão na ficha não conta. A simulação gravada é texto (JSON): lida uma vez por versão
const cacheFicha = new Map();
export function vendasDaFicha(caso) {
  const txt = caso && typeof caso.sim_obs === 'string' ? caso.sim_obs : '';
  if (!txt) return null;
  if (cacheFicha.has(txt)) return cacheFicha.get(txt);
  let j = null;
  try { j = JSON.parse(txt); } catch (e) { j = null; }
  const dom = j && typeof j === 'object' && j.dominio && typeof j.dominio === 'object' ? j.dominio : null;
  const ven = dom && dom.vendas && typeof dom.vendas === 'object' ? dom.vendas : null;
  const meses = ven && Array.isArray(ven.meses) ? ven.meses.filter(m => m && (Number(m.total) || 0) > 0).map(m => m.competencia) : [];
  const clientes = ven && num(ven.nPJ) != null && ven.nPJ > 0 ? Math.round(ven.nPJ) : null;
  const cr = dom && dom.clientesRegime && typeof dom.clientesRegime === 'object' ? dom.clientesRegime : null;
  const faixa = v => Math.max(0, Math.min(100, v));
  let r = null;
  if (cr && num(cr.pjRegularPct) != null && num(cr.cobertura) != null && cr.cobertura >= 50) {
    r = { pj: faixa(cr.pjRegularPct), cobertura: faixa(cr.cobertura), regime: true, periodo: periodoDosMeses(meses), clientes };
  } else {
    const p = j && j.procedencia && typeof j.procedencia === 'object' ? j.procedencia.pctPJ : null;
    const v = caso.pct_clientes_pj == null || caso.pct_clientes_pj === '' ? null : num(Number(caso.pct_clientes_pj));
    if (p && (p.fonte === 'saidas' || p.fonte === 'notas') && v != null) {
      r = { pj: faixa(v), cobertura: null, regime: false, periodo: periodoDosMeses(Array.isArray(p.meses) && p.meses.length ? p.meses : meses), clientes };
    }
  }
  if (cacheFicha.size > 500) cacheFicha.clear();
  cacheFicha.set(txt, r);
  return r;
}

// a linha do porquê com as vendas da ficha
export function textoDasVendasDaFicha(f) {
  if (!f) return null;
  const quando = f.periodo ? ' (' + f.periodo + (f.clientes ? ', ' + f.clientes + (f.clientes === 1 ? ' cliente empresa' : ' clientes empresa') : '') + ')' : '';
  return 'Vendas pelo relatório de saídas do Domínio, na ficha' + quando + ': '
    + (f.regime
      ? pct(f.pj) + ' para empresas fora do Simples, que aproveitam o crédito cheio' + (f.cobertura != null ? ' (o regime conferido na Receita para ' + pct(f.cobertura) + ' do valor)' : '')
      : pct(f.pj) + ' para empresas, sem o regime delas conferido')
    + '.';
}

// as apresentações pro cliente: { v: 1, casos: { <id do caso>: [{ titulo, url, em }] } } → Map(id → lista). Só endereço
// https do claude.ai e do Drive (sem usuário, senha ou porta) vira link; até 5 por caso; o resto fica de fora
const HOSTS_DAS_APRESENTACOES = ['claude.ai', 'drive.google.com', 'docs.google.com'];
export function linkDaApresentacao(url) {
  if (typeof url !== 'string' || !url || url.length > 300) return null;
  let u;
  try { u = new URL(url); } catch (e) { return null; }
  if (u.protocol !== 'https:' || !HOSTS_DAS_APRESENTACOES.includes(u.hostname) || u.username || u.password || u.port) return null;
  return u.href;
}
export function lerApresentacoes(valor) {
  const m = new Map();
  if (!valor || typeof valor !== 'object' || valor.v !== 1 || !valor.casos || typeof valor.casos !== 'object') return m;
  for (const [id, lista] of Object.entries(valor.casos)) {
    if (!/^[0-9a-f-]{36}$/i.test(id) || !Array.isArray(lista)) continue;
    const itens = lista.map(a => a && typeof a === 'object'
      ? { titulo: texto(a.titulo, 120), url: linkDaApresentacao(a.url), em: typeof a.em === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(a.em) ? a.em : null }
      : null).filter(a => a && a.titulo && a.url).slice(0, 5);
    if (itens.length) m.set(id.toLowerCase(), itens);
  }
  return m;
}

// a recomendação de um caso: { acao, lado, conf, motivo, fatores, falta, padrao?, cen, forn, ven } — null sem a triagem
export function recomendacao(caso, d) {
  if (!caso || !d) return null;
  const esp = d.esp || {};
  const fat = [], falta = [];
  let lado = null, conf = null, motivo = null;
  const porFora = comOpcaoPorFora(caso);
  const cn = d.cn;
  const ven = d.ven, forn = d.forn;
  const ficha = vendasDaFicha(caso);

  if (forn) fat.push('Fornecedores (notas de entrada de ' + (d.notasDe || 'set a nov/2026') + ', ' + forn.n + (forn.n === 1 ? ' nota' : ' notas') + '): '
    + pct(forn.regular) + ' do regime regular, ' + pct(forn.simples) + ' do Simples e ' + pct(forn.mei) + ' MEI, pelo valor.');
  else if (d.cen) fat.push('Sem notas de entrada no sistema no período: o crédito das compras vem do Domínio e do padrão.');

  if (d.cen) {
    const { pior, real, melhor } = d.cen;
    const lim = d.lim || 0;
    const vmax = d.vmax == null ? real.dif : d.vmax, vmin = d.vmin == null ? real.dif : d.vmin;
    const relevanteVenda = real.dif >= lim && real.pe != null && real.pe < 95;
    if (ficha) fat.push(textoDasVendasDaFicha(ficha));
    if (ven && ven.cobertura >= 20) {
      fat.push('Vendas com nota de serviço (NFS-e): ' + pct(ven.pj) + ' para empresas, ' + pct(ven.pf) + ' para pessoas'
        + (ven.ex ? ', ' + pct(ven.ex) + ' para o exterior' : '') + ' (' + pct(Math.min(100, ven.cobertura)) + ' da receita do período).');
    } else if (relevanteVenda && !ficha) {
      fat.push(ven ? 'As notas de venda de mercadoria (NF-e) não estão no sistema, só as de serviço, que são ' + pct(Math.max(1, ven.cobertura)) + ' da receita do período.'
        : 'As notas de venda não estão no sistema (as NF-e de venda ficam na Domínio).');
    }
    // a parte das vendas medida: a da ficha com o regime conferido vale mais que as NFS-e (que contam toda empresa, até
    // a do Simples); sem ela, as NFS-e que cobrem metade da receita; sem elas, a da ficha sem o regime
    const daFicha = ficha ? { pj: ficha.pj, regime: ficha.regime, deOnde: 'pelo relatório de saídas do Domínio' } : null;
    const dasNotas = ven && ven.cobertura >= 50 ? { pj: ven.pj, regime: false, deOnde: 'pelas notas' } : null;
    const medida = daFicha && daFicha.regime ? daFicha : (dasNotas || daFicha);

    if (real.dif <= -lim && vmax > 0) {
      // por fora mais barato, mas a vantagem some nas variações: o mais seguro é ficar por dentro e reavaliar em março
      lado = 'dentro'; conf = 'baixa';
      motivo = 'Por fora sairia ' + mil(-real.dif) + ' mais barato no semestre, mas a vantagem some em parte das variações testadas (o ICMS na base, o imposto embutido nas compras, o mix das vendas). Com a diferença pequena e incerta, o mais seguro é ficar por dentro e reavaliar na próxima janela.';
      if (pior.dif > 0) fat.push('Se todos os fornecedores fossem do Simples por dentro, por fora passaria a custar ' + mil(pior.dif) + ' a mais.');
      falta.push('O mix das vendas pelo NCM (quanto é cesta básica e quanto tem redução) e a margem das compras.');
    } else if (real.dif <= -lim) {
      lado = 'fora';
      conf = pior.dif <= 0 ? 'alta' : 'media';
      motivo = 'Por fora sai ' + mil(-real.dif) + ' mais barato no 1º semestre de 2027, com os fornecedores como estão nas notas.';
      if (pior.dif > 0) fat.push('Se todos os fornecedores fossem do Simples por dentro, por fora passaria a custar ' + mil(pior.dif) + ' a mais: o resultado depende de seguir comprando do regime regular.');
    } else if (real.dif < lim) {
      lado = 'dentro'; conf = 'baixa';
      motivo = 'Empate: a diferença (' + mil(real.dif) + (real.dif < 0 ? ' a favor de por fora' : ' a favor de por dentro') + ' no semestre) fica abaixo do limiar de ' + mil(lim)
        + ' que justifica apurar fora do DAS. Por dentro é o mais simples.';
    } else {
      lado = 'dentro';
      const pe = real.pe;
      const custa = 'Por fora a empresa pagaria ' + mil(real.dif) + ' a mais no semestre';
      const paraQuem = m => pct(m.pj) + ' das vendas vão para empresas' + (m.regime ? ' fora do Simples' : '') + ', ' + m.deOnde;
      if (pe == null) {
        conf = 'alta';
        motivo = custa + ', e o cliente não ganha crédito com a mudança' + (restaurante(cn) ? ': a refeição não dá crédito a quem compra (LC 214, art. 276).' : '.');
      } else if (medida && medida.pj >= pe) {
        // o crédito a mais dos clientes, com a parte das vendas medida, passa o imposto a mais da empresa
        const credito = real.dif / pe * medida.pj;
        if (pe < 95 && medida.pj >= pe * FOLGA_DO_CREDITO) {
          conf = 'media'; lado = 'depende';
          if (medida.regime) {
            motivo = custa + ' e os clientes empresa ganhariam cerca de ' + mil(credito) + ' de crédito a mais (' + paraQuem(medida) + '; o limite é ' + pct(pe) + '): por fora compensa se esse crédito virar preço.';
            falta.push('Se os principais clientes aceitam pagar mais (o imposto a mais no preço) ou preferem comprar de quem dá o crédito cheio: sem isso, cancelar.');
          } else {
            motivo = custa + '; compensa só se os clientes empresa (' + pct(medida.pj) + ' das vendas, ' + medida.deOnde + ') forem do Lucro Presumido ou Real e o crédito deles virar preço: o limite é ' + pct(pe) + ' das vendas.';
            falta.push('O regime dos maiores clientes empresa: o Simples por dentro não aproveita o crédito cheio.');
          }
        } else {
          // quase o mesmo valor: por fora, o imposto só muda de mão (do cliente para a empresa). Sem o regime dos clientes,
          // o crédito é o do melhor caso (todos do Lucro Presumido ou Real)
          conf = pe >= 95 ? 'alta' : 'media';
          motivo = custa + ' e os clientes empresa ganhariam ' + (medida.regime ? 'cerca de ' : 'até ') + mil(credito) + ' de crédito a mais ('
            + paraQuem(medida) + (medida.regime ? '' : ', se todas forem do Lucro Presumido ou Real') + '): quase o mesmo valor'
            + (medida.regime ? '' : ', no melhor caso') + '. Por fora, a empresa só ganharia repassando quase todo esse crédito ao preço.';
        }
      } else if (pe >= 95) {
        conf = 'alta';
        motivo = custa + '; nem com todos os clientes empresa aproveitando o crédito compensaria.';
      } else if (medida) {
        conf = medida.pj < pe - 10 ? 'alta' : 'media';
        motivo = custa + ' e só compensaria com mais de ' + pct(pe) + ' das vendas para empresas que aproveitam o crédito; ' + medida.deOnde + ', são ' + pct(medida.pj)
          + (medida.regime ? ' para empresas fora do Simples' : ' para empresas') + '.';
      } else if ((consumidor(cn) || agro(cn)) && !(ven && ven.pj >= 80)) {
        conf = pe < 30 ? 'media' : 'alta';
        motivo = custa + '; só compensaria com mais de ' + pct(pe) + ' das vendas para empresas que aproveitam o crédito, e quem compra é, na maior parte, '
          + (agro(cn) ? 'o produtor rural.' : 'o consumidor.');
        if (pe < 30) falta.push('Quanto das vendas vai para empresas do Lucro Presumido ou Real: por fora compensaria acima de ' + pct(pe) + ', um limite baixo.');
      } else {
        conf = 'media';
        motivo = custa + '; só compensa se mais de ' + pct(pe) + ' das vendas forem para empresas do Lucro Presumido ou Real (que aproveitam o crédito cheio) e o crédito delas virar preço.';
        falta.push('Quanto das vendas vai para empresas do Lucro Presumido ou Real: as notas de venda estão na Domínio, não no sistema (por fora só compensa acima de ' + pct(pe) + ').');
      }
      if (melhor.dif < lim) {
        conf = conf === 'alta' ? 'media' : 'baixa';
        fat.push('Se os fornecedores do Simples optarem por fora (crédito cheio), a diferença cai para ' + mil(melhor.dif) + (melhor.dif < 0 ? ' a favor de por fora' : '') + '.');
        falta.push('Se os principais fornecedores do Simples vão optar por fora em 2027.');
      }
      if (vmin < lim && conf === 'alta') conf = 'media';
    }
    fat.push('Crédito das compras nos três cenários: com todos os fornecedores no Simples por dentro, por fora custaria ' + diferencaEmPalavras(pior.dif)
      + '; pelo regime de cada fornecedor, ' + diferencaEmPalavras(real.dif) + '; com todos dando crédito cheio, ' + diferencaEmPalavras(melhor.dif) + '.');
  }

  if (esp.lado) lado = esp.lado;
  if (esp.conf) conf = esp.conf;
  if (esp.motivo) motivo = esp.motivo;
  if (esp.fatores && esp.fatores.length) fat.unshift(...esp.fatores);
  if (esp.falta && esp.falta.length) falta.splice(0, falta.length, ...esp.falta);
  if (esp.nota) fat.unshift(esp.nota);
  if (!lado) return null;   // sem a conta e sem o caso especial: o sistema não tem o que recomendar

  // o que fazer: pela opção de hoje e pelo lado; o caso conferido à mão (esp.acao) vale enquanto o caso segue com a opção
  // por fora. "Conferir no portal" é de quem não tem a opção marcada como registrada: vale até alguém registrar a decisão
  // (por dentro: nada a fazer; a opção registrada: cancelar)
  let acao = porFora ? (lado === 'fora' ? 'manter' : lado === 'depende' ? 'conferir' : 'cancelar') : (lado === 'fora' ? 'avaliar' : 'nada');
  if (esp.acao === 'nada') acao = 'nada';
  else if (esp.acao === 'portal') {
    if (caso.status !== 'opcao_registrada' && (!caso.decisao || caso.decisao === 'pendente' || caso.decisao === 'por_fora')) acao = 'portal';
  } else if (esp.acao && porFora) acao = esp.acao;
  if (esp.avisar && porFora && acao !== 'manter') { acao = 'avisar'; fat.unshift(esp.avisar); }
  return {
    acao, lado, conf: conf || 'media', motivo: motivo || '', fatores: fat, falta,
    ...(acao === 'conferir' || acao === 'portal' ? { padrao: 'cancelar' } : {}),
    cen: d.cen, forn, ven, lim: d.lim, rec6: d.rec6
  };
}

// quantos casos em cada ação (a lista do painel)
export function contarAcoes(recs) {
  const cont = Object.fromEntries(ORDEM_ACOES.map(a => [a, 0]));
  for (const r of recs) if (r && cont[r.acao] != null) cont[r.acao]++;
  return cont;
}

// o título do chip da lista: a ação, a confiança e o porquê numa linha
export function tituloDoChip(r) {
  if (!r) return '';
  return ACOES[r.acao].rotulo + ' · ' + CONFIANCA[r.conf] + (r.motivo ? ' — ' + r.motivo : '')
    + (r.acao === 'conferir' ? ' Sem a resposta até o prazo, cancelar.' : '');
}

// as ações que pedem alguém no portal do Simples antes do prazo do cancelamento
export const ACOES_DO_PRAZO = ['cancelar', 'conferir', 'portal', 'avisar'];

// as linhas da tabela dos três cenários: [rótulo, crédito dos bens, crédito dos serviços, diferença, limite das vendas]
export function linhasDosCenarios(r) {
  if (!r || !r.cen) return [];
  return CENARIOS.filter(c => r.cen[c.id]).map(c => {
    const x = r.cen[c.id];
    return {
      id: c.id, rotulo: c.rotulo, curto: c.curto,
      bens: x.fb != null ? pct(x.fb) : '—', servicos: x.fs != null ? pct(x.fs) : '—',
      diferenca: x.dif, texto: diferencaEmPalavras(x.dif),
      limite: x.dif <= 0 ? 'por fora já compensa' : x.pe == null ? 'não compensa (o cliente não ganha crédito)' : x.pe >= 100 ? 'não compensa nem com 100%' : 'acima de ' + pct(x.pe) + ' das vendas'
    };
  });
}
