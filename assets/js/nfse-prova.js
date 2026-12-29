// ============================================================
// MACEDO & REIS — As notas de serviço do mês, na tarefa (23/12/2026)
//
// Todo mês, a DEISS de umas 50 empresas, a EFD-Reinf e as NFS-e que o escritório emite pedem a mesma volta: abrir a prefeitura ou
// o Ambiente Nacional pra saber quantas notas a empresa emitiu e tomou, e se houve retenção. A ponte já traz isso todo dia
// (nf_documentos, modelo nfse; nfse_empresas, a leitura de cada empresa), e a tarefa mostra:
//   • DEISS: "NFS-e: 2 emitidas · 4 tomadas", "NFS-e: nenhuma no mês" e, quando a empresa reteve o ISS numa nota tomada, quanto;
//   • EFD-Reinf e Retenções federais: o que ela reteve nas tomadas (INSS, IR e, fora do Simples, PIS, Cofins e CSLL) e o INSS que
//     os clientes retiveram dela;
//   • NFS-E <cliente> (a que o escritório emite), enquanto a tarefa está aberta: "Última nota: 16/11 (comp. 10/2026)". Só o fato:
//     o mês da tarefa e o da nota não andam iguais em todo cliente (há o que emite no começo do mês seguinte, com a competência
//     dele), então um "já emitida" sairia errado.
// Só mostra, com o caminho pras telas NFS-e prestadas e NFS-e tomadas no mês e na empresa. Quem conclui é a pessoa.
//
// Só com a leitura do Ambiente Nacional em ordem (situacao ok, e sem documento do mês que o sistema não soube ler, leituraCobre):
// sem ela, a tarefa fica sem a etiqueta, porque "nenhuma" seria falta de leitura. Puro, fora o carregarProvasNfse, que recebe o
// cliente do Supabase de quem chama (a Agenda).
// Testes: tests/nfse-prova.test.mjs e tests/harness/agenda-prova-nfse.py.
// ============================================================
import { competenciaDaReceita, diaBr } from './receita-prova.js';
import { brl, chegadaDoPortal, competenciaDa, conta, leituraCobre, limitesDoMes, mesDaChaveNova, mesPorExtenso, mesVizinho, semOPortal } from './nfse-tomadas.js';
import { doSimples } from './nfse-conferencia.js';

const semAcento = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().trim();
const num = v => { const n = Number(v); return Number.isFinite(n) && n > 0 ? n : 0; };
const soma = (ls, f) => Math.round(ls.reduce((s, x) => s + num(f(x)), 0) * 100) / 100;
const mesDe = d => (/^\d{4}-\d{2}-\d{2}/.test(String(d || '')) ? String(d).slice(0, 7) : null);
const mesBR = c => c.slice(5, 7) + '/' + c.slice(0, 4);
const diaDe = (d, ano) => d.slice(8, 10) + '/' + d.slice(5, 7) + (ano ? '/' + d.slice(0, 4) : '');
const plural = (n, um, varios) => n + ' ' + (n === 1 ? um : varios);
const issRetido = n => [2, 3].includes(Number(n.iss_retido_por));

/** Quantos meses antes do da tarefa a última nota emitida é procurada. */
export const MESES_DA_ULTIMA = 3;

/** 'deiss' | 'retencao' | 'emissao' | null, pelo nome da obrigação (o título da tarefa). */
export function tipoDaTarefa(t) {
  if (!t || !t.obrigacao_id) return null;
  const s = semAcento(t.titulo);
  if (/^DEISS\b/.test(s)) return 'deiss';
  if (/\bREINF\b/.test(s) || /^RETENCOES FEDERAIS\b/.test(s)) return 'retencao';
  if (/^NFS-?E\b/.test(s)) return 'emissao';
  return null;
}

/** As tarefas que pedem as notas, uma vez cada: com a empresa e a competência fiscal; a da emissão, só enquanto está aberta. */
export function tarefasDaNfse(tarefas) {
  const vistas = new Set();
  return (tarefas || []).filter(t => {
    const tipo = tipoDaTarefa(t);
    if (!tipo || t.id == null || vistas.has(String(t.id)) || !t.cliente_id || !competenciaDaReceita(t.competencia_fiscal)) return false;
    if (tipo === 'emissao' && semAcento(t.status) === 'CONCLUIDA') return false;
    vistas.add(String(t.id));
    return true;
  });
}

/**
 * O que a tarefa mostra, pelas notas da empresa (de qualquer mês: a conta escolhe) e a leitura dela. null = nada a mostrar.
 * A DEISS conta pela competência da nota; a retenção, pelo mês da emissão (o vencimento e a Reinf são dele). Em dezembro de 2026 e
 * janeiro de 2027, só com a leitura feita depois que as notas do site do portal com a chave nova começaram a chegar (`chegou`).
 */
export function provaDaTarefa(t, notas, leitura, { regime = '', chegou = null } = {}) {
  const tipo = tipoDaTarefa(t), mes = competenciaDaReceita(t && t.competencia_fiscal);
  if (!tipo || !mes || !leituraCobre(leitura, mes) || semOPortal(leitura, mes, chegou) || !leitura.lido_em) return null;
  const validas = (notas || []).filter(conta), base = { tipo, mes, lidoEm: leitura.lido_em };
  if (tipo === 'emissao') {
    const emitidas = validas.filter(n => n.tipo === 'saida' && mesDe(n.data_emissao)).sort((a, b) => String(b.data_emissao).localeCompare(String(a.data_emissao)));
    if (!emitidas.length) return { ...base, ultima: null, desde: mesVizinho(mes, -MESES_DA_ULTIMA) };
    const dia = String(emitidas[0].data_emissao).slice(0, 10), doDia = emitidas.filter(n => String(n.data_emissao).slice(0, 10) === dia);
    return { ...base, ultima: dia, noDia: doDia.length, valor: soma(doDia, n => n.valor_total), competencias: [...new Set(doDia.map(n => competenciaDa(n).mes))].sort() };
  }
  if (tipo === 'retencao') {
    const semPcc = doSimples(regime), doMes = validas.filter(n => mesDe(n.data_emissao) === mes), tomadas = doMes.filter(n => n.tipo === 'entrada');
    return { ...base, semPcc, inss: soma(tomadas, n => n.ret_inss), ir: soma(tomadas, n => n.ret_irrf), pcc: semPcc ? 0 : soma(tomadas, n => n.ret_pcc),
      comRetencao: tomadas.filter(n => num(n.ret_inss) || num(n.ret_irrf) || (!semPcc && num(n.ret_pcc))).length, sofrida: soma(doMes.filter(n => n.tipo === 'saida'), n => n.ret_inss) };
  }
  const doMes = validas.filter(n => competenciaDa(n).mes === mes), emitidas = doMes.filter(n => n.tipo === 'saida'), tomadas = doMes.filter(n => n.tipo === 'entrada');
  const retidas = tomadas.filter(n => issRetido(n) && num(n.iss_retido));
  return { ...base, emitidas: emitidas.length, valorEmitidas: soma(emitidas, n => n.valor_total), tomadas: tomadas.length, valorTomadas: soma(tomadas, n => n.valor_total),
    issRetido: soma(retidas, n => n.iss_retido), notasRetidas: retidas.length, issSofrido: soma(emitidas.filter(issRetido), n => n.iss_retido) };
}

// ---------- os textos ----------
const retencoesDela = p => [['INSS', p.inss], ['IR', p.ir], ['PIS, Cofins e CSLL', p.pcc]].filter(([, v]) => v > 0);
const lista = xs => (xs.length > 1 ? xs.slice(0, -1).join(', ') + ' e ' + xs[xs.length - 1] : xs[0] || '');
const vazia = p => p.tipo === 'deiss' && !p.emitidas && !p.tomadas;

export function textoDoChip(p) {
  if (p.tipo === 'emissao') return p.ultima ? 'Última nota: ' + diaDe(p.ultima) + ' (comp. ' + p.competencias.map(mesBR).join(' e ') + ')' : 'Nenhuma nota desde ' + mesBR(p.desde);
  if (p.tipo === 'retencao') {
    const ps = retencoesDela(p).map(([n, v]) => n + ' ' + brl(v));
    return [ps.length ? 'Retido nas notas: ' + ps.join(' · ') : '', p.sofrida ? 'INSS retido dela: ' + brl(p.sofrida) : ''].filter(Boolean).join(' · ') || 'Sem retenção nas notas';
  }
  if (vazia(p)) return 'NFS-e: nenhuma no mês';
  return 'NFS-e: ' + [p.emitidas ? plural(p.emitidas, 'emitida', 'emitidas') : '', p.tomadas ? plural(p.tomadas, 'tomada', 'tomadas') : ''].filter(Boolean).join(' · ')
    + (p.issRetido ? ' · ISS retido ' + brl(p.issRetido) : '');
}

export function textoDaProva(p) {
  const leitura = ', pela leitura do Ambiente Nacional de ' + diaBr(p.lidoEm, { ano: true }) + '.', mes = mesPorExtenso(p.mes);
  if (p.tipo === 'emissao') return p.ultima
    ? (p.noDia === 1 ? 'A última NFS-e que a empresa emitiu saiu em ' : 'As últimas ' + p.noDia + ' NFS-e que a empresa emitiu saíram em ') + diaDe(p.ultima, true)
      + ', com a competência de ' + lista(p.competencias.map(mesPorExtenso)) + ' (' + brl(p.valor) + ')' + leitura
    : 'Nenhuma NFS-e emitida pela empresa desde ' + mesPorExtenso(p.desde) + leitura;
  if (p.tipo === 'retencao') {
    const ps = retencoesDela(p);
    return (ps.length ? 'A empresa reteve ' + lista(ps.map(([n, v]) => brl(v) + ' de ' + n)) + ' em ' + plural(p.comRetencao, 'nota tomada, emitida', 'notas tomadas, emitidas') + ' em ' + mes
      : 'Nenhuma nota tomada, emitida em ' + mes + ', tem ' + (p.semPcc ? 'INSS ou IR retido' : 'INSS, IR ou PIS, Cofins e CSLL retidos')) + leitura
      + (p.sofrida ? ' Nas que ela emitiu, os clientes retiveram ' + brl(p.sofrida) + ' de INSS.' : '');
  }
  if (vazia(p)) return 'Nenhuma nota de serviço emitida ou tomada em ' + mes + leitura;
  return 'Notas de serviço de ' + mes + ': ' + lista([p.emitidas ? plural(p.emitidas, 'emitida', 'emitidas') + ' (' + brl(p.valorEmitidas) + ')' : 'nenhuma emitida',
    p.tomadas ? plural(p.tomadas, 'tomada', 'tomadas') + ' (' + brl(p.valorTomadas) + ')' : 'nenhuma tomada']) + leitura
    + (p.issRetido ? ' A empresa reteve ' + brl(p.issRetido) + ' de ISS em ' + plural(p.notasRetidas, 'nota tomada', 'notas tomadas') + ': quem recolhe é ela.' : '')
    + (p.issSofrido ? ' Das que ela emitiu, ' + brl(p.issSofrido) + ' de ISS foi retido pelo cliente.' : '');
}

export function notaDaProva(p) {
  if (p.tipo === 'retencao') return 'Só o que está nas notas de serviço: aluguel, lucros e outros pagamentos não aparecem aqui.';
  return 'A nota que a prefeitura não mandou pro Ambiente Nacional não aparece aqui, e a cancelada não conta.';
}
export const tituloDaProva = p => textoDaProva(p) + ' ' + notaDaProva(p);

/** Os caminhos: a tela certa, já no mês e na empresa. */
export function linksDaProva(p, clienteId) {
  const tela = (qual, mes) => 'fiscal-nfse-' + qual + '.html?competencia=' + mes + '&empresa=' + encodeURIComponent(clienteId);
  if (p.tipo === 'emissao') return p.ultima ? [{ href: tela('prestadas', p.competencias[p.competencias.length - 1]), texto: 'Ver as emitidas →' }] : [];
  if (p.tipo === 'retencao') return [{ href: tela('tomadas', p.mes), texto: 'Ver as tomadas →' }];
  return [p.emitidas ? { href: tela('prestadas', p.mes), texto: 'Ver as emitidas →' } : null, p.tomadas ? { href: tela('tomadas', p.mes), texto: 'Ver as tomadas →' } : null].filter(Boolean);
}

/** O que o grupo de tarefas iguais diz em cima: na DEISS, quantas sem nenhuma nota e quantas com o ISS retido; na Reinf, quantas com retenção. */
export function resumoDoGrupo(provas) {
  const d = (provas || []).filter(p => p && p.tipo === 'deiss'), r = (provas || []).filter(p => p && p.tipo === 'retencao');
  const nada = d.filter(vazia).length, iss = d.filter(p => p.issRetido).length, ret = r.filter(p => retencoesDela(p).length || p.sofrida).length;
  return [nada ? nada + ' sem nenhuma nota no mês' : '', iss ? iss + ' com ISS retido' : '', r.length ? (ret ? ret + ' com retenção nas notas' : 'nenhuma com retenção nas notas') : ''].filter(Boolean);
}

// ---------- a leitura ----------
export const COLUNAS = 'id, cliente_id, tipo, status, data_emissao, data_competencia, valor_total, iss_retido, iss_retido_por, ret_inss, ret_irrf, ret_pcc';
export const BLOCO = 40;
/** Map(id da tarefa → prova). Qualquer erro = Map vazio: a tela fica como era, sem a etiqueta. */
export async function carregarProvasNfse(supabase, tarefas) {
  const mapa = new Map();
  try {
    const alvo = tarefasDaNfse(tarefas);
    if (!alvo.length) return mapa;
    const doTipo = tipos => alvo.filter(t => tipos.includes(tipoDaTarefa(t))), clientesDe = ts => [...new Set(ts.map(t => t.cliente_id))];
    const mesesDe = ts => ts.map(t => competenciaDaReceita(t.competencia_fiscal)).sort();
    const notas = new Map(), leituras = new Map(), regimes = new Map(), guardar = ns => ns.forEach(n => {
      if (!notas.has(n.cliente_id)) notas.set(n.cliente_id, new Map());
      notas.get(n.cliente_id).set(n.id, n);
    });
    const lerNotas = (clientes, filtro) => supabase.todasLinhas(() => filtro(supabase.from('nf_documentos').select(COLUNAS).eq('modelo', 'nfse').in('cliente_id', clientes)).order('id'));
    const contam = doTipo(['deiss', 'retencao']), daEmissao = doTipo(['emissao']), blocos = xs => Array.from({ length: Math.ceil(xs.length / BLOCO) }, (_, i) => xs.slice(i * BLOCO, (i + 1) * BLOCO));
    const pedidos = [];
    if (contam.length) {
      // as da competência e as emitidas no período: a retenção é pelo mês da emissão, e a nota de um mês pode sair no seguinte
      const ms = mesesDe(contam), { de } = limitesDoMes(ms[0]), { ate } = limitesDoMes(ms[ms.length - 1]), entre = c => 'and(' + c + '.gte.' + de + ',' + c + '.lte.' + ate + ')';
      blocos(clientesDe(contam)).forEach(b => pedidos.push(lerNotas(b, q => q.or(entre('data_competencia') + ',' + entre('data_emissao'))).then(r => { if (r.error) throw r.error; guardar(r.data || []); })));
    }
    if (daEmissao.length) {
      const desde = mesVizinho(mesesDe(daEmissao)[0], -MESES_DA_ULTIMA) + '-01';
      blocos(clientesDe(daEmissao)).forEach(b => pedidos.push(lerNotas(b, q => q.eq('tipo', 'saida').gte('data_emissao', desde)).then(r => { if (r.error) throw r.error; guardar(r.data || []); })));
    }
    blocos(clientesDe(alvo)).forEach(b => pedidos.push(Promise.resolve(supabase.from('nfse_empresas').select('cliente_id, situacao, erro, lido_em').in('cliente_id', b))
      .then(r => { if (r.error) throw r.error; (r.data || []).forEach(l => leituras.set(l.cliente_id, l)); })));
    const daRetencao = clientesDe(doTipo(['retencao']));
    if (daRetencao.length) pedidos.push(Promise.resolve(supabase.from('clientes').select('id, regime_tributario').in('id', daRetencao))
      .then(r => { if (r.error) throw r.error; (r.data || []).forEach(c => regimes.set(c.id, c.regime_tributario)); }));
    let chegou = null;   // sem essa resposta, as de dezembro e de janeiro ficam sem a etiqueta, e as outras seguem
    if (mesesDe(alvo).some(mesDaChaveNova)) pedidos.push(chegadaDoPortal(supabase).then(c => { chegou = c; }, () => {}));
    await Promise.all(pedidos);
    alvo.forEach(t => {
      const p = provaDaTarefa(t, [...(notas.get(t.cliente_id) || new Map()).values()], leituras.get(t.cliente_id), { regime: regimes.get(t.cliente_id) || '', chegou });
      if (p) mapa.set(String(t.id), p);
    });
    return mapa;
  } catch (e) {
    return new Map();
  }
}
