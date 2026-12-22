// ============================================================================
// MACEDO & REIS — Os boletos pagos, pelo Conta Azul (22/12/2026, o Samuel, com a tela do IRPF: "conexão entre os sistemas o
// máximo possível, vai ser assim que vamos criar um ecossistema"). As regras, puras: o que a tela Boletos diz de cada um,
// os números do mês e quem está devendo. Quem compara com o Conta Azul e muda o status é o banco, de 10 em 10 minutos
// (boletos_seguir_conta_azul).
//
// As colunas de cobrancas_mensais que o banco mantém: ca_situacao (aberto ou pago: tudo o que a empresa tem a pagar lá no
// mês do vencimento do boleto; nula = nada lá, ou a empresa ainda sem a ligação), ca_total e ca_falta (o valor de lá e quanto
// falta), ca_vencimento (pra quando o que falta está marcado lá hoje), ca_pago_em e ca_status ("pago" = foi o banco que pôs).
// ============================================================================
import { totalDoBoleto, centavos } from './boletos-conta-azul.js';

const texto = v => String(v == null ? '' : v);
const iso = v => (/^\d{4}-\d{2}-\d{2}/.exec(texto(v)) || [''])[0];
export const reais = v => 'R$ ' + (Number(v) || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const diaInteiro = v => { const x = iso(v); return x ? x.slice(8, 10) + '/' + x.slice(5, 7) + '/' + x.slice(0, 4) : ''; };
const diaCurto = (v, hoje) => { const x = iso(v); return !x ? '' : x.slice(0, 4) === texto(hoje).slice(0, 4) ? x.slice(8, 10) + '/' + x.slice(5, 7) : diaInteiro(x); };
const dias = (de, ate) => Math.round((Date.parse(iso(ate)) - Date.parse(iso(de))) / 864e5);
const diasPorExtenso = n => (n === 1 ? '1 dia' : n + ' dias');

/** O banco já compara com o Conta Azul? (sem as colunas, a tela segue como era) */
export const temPagamento = linhas => (linhas || []).some(r => r && 'ca_situacao' in r);

const vale = r => !!r && r.status !== 'cancelado';
export const emAberto = r => vale(r) && r.ca_situacao === 'aberto';
/** O boleto que venceu e ainda tem o que receber no Conta Azul. Vale o dia do boleto: a data de lá pode ter sido empurrada. O
 *  que alguém daqui marcou como pago não entra: a linha diz que falta a baixa lá. */
export const vencido = (r, hoje) => emAberto(r) && r.status !== 'pago' && !!iso(r.vencimento) && iso(r.vencimento) < hoje;
export const pagouParte = r => emAberto(r) && centavos(r.ca_total) - centavos(r.ca_falta) >= 1;
export const diasDeAtraso = (r, hoje) => (vencido(r, hoje) ? dias(r.vencimento, hoje) : 0);

/** O que o Conta Azul diz do boleto, na linha embaixo do status: { texto, tom, titulo } ou null. */
export function linhaDoPagamento(r, hoje) {
  if (!vale(r) || !('ca_situacao' in r)) return null;
  const falta = reais(r.ca_falta);
  if (r.ca_situacao === 'pago') {
    const em = r.ca_pago_em ? ' em ' + diaInteiro(r.ca_pago_em) : '';
    if (r.status === 'a_emitir') return { tom: 'atencao', texto: 'já pago no Conta Azul', titulo: 'O que vencia no mês deste boleto está pago no Conta Azul' + em + ': confira antes de emitir.' };
    const d = r.ca_pago_em && iso(r.vencimento) ? dias(r.vencimento, r.ca_pago_em) : 0;
    return { tom: 'pago', texto: r.ca_pago_em ? 'pago em ' + diaCurto(r.ca_pago_em, hoje) : 'pago no Conta Azul',
      titulo: 'Pago no Conta Azul' + em + (d > 0 ? ', ' + diasPorExtenso(d) + ' depois do vencimento' : '') + '.' };
  }
  if (r.ca_situacao === 'aberto') {
    if (r.status === 'pago') return { tom: 'atencao', texto: 'em aberto no Conta Azul', titulo: 'Aqui está como pago, e no Conta Azul faltam ' + falta + '. Falta dar a baixa lá?' };
    const parte = pagouParte(r) ? 'faltam ' + falta : '';
    const daqui = 'No Conta Azul, faltam ' + falta + (parte ? ' de ' + reais(r.ca_total) : '');
    if (vencido(r, hoje)) {
      const la = iso(r.ca_vencimento) && iso(r.ca_vencimento) !== iso(r.vencimento) ? ' (lá, com a data em ' + diaInteiro(r.ca_vencimento) + ')' : '';
      return { tom: 'vencido', texto: 'vencido há ' + diasPorExtenso(diasDeAtraso(r, hoje)) + (parte ? ', ' + parte : ''), titulo: daqui + la + '.' };
    }
    return parte ? { tom: 'aberto', texto: parte, titulo: daqui + '.' } : null;
  }
  // nada lá no mês do vencimento: a empresa sem a ligação, ou o que ela paga saiu noutro nome
  return r.status === 'emitido' || r.status === 'enviado'
    ? { tom: 'fora', texto: 'fora do Conta Azul', titulo: 'Nenhuma cobrança desta empresa no Conta Azul no mês do vencimento: pode estar no nome de outra pessoa ou empresa.' } : null;
}

/** Os números do mês: quantos de cada status, o recebido, o vencido e o que ainda vence. O cancelado não soma. */
export function contasDoMes(linhas, hoje) {
  const l = linhas || [], por = {}, soma = (ls, f) => ls.reduce((s, r) => s + centavos(f(r)), 0) / 100;
  for (const r of l) por[r.status] = (por[r.status] || 0) + 1;
  const valem = l.filter(vale), pagos = l.filter(r => r.status === 'pago');
  const abertos = l.filter(r => emAberto(r) && r.status !== 'pago'), venc = abertos.filter(r => vencido(r, hoje)), aVencer = abertos.filter(r => !vencido(r, hoje));
  return { boletos: l.length, por, total: soma(valem, totalDoBoleto), pagos: { n: pagos.length, valor: soma(pagos, totalDoBoleto) },
    vencidos: { n: venc.length, falta: soma(venc, r => r.ca_falta) }, aVencer: { n: aVencer.length, falta: soma(aVencer, r => r.ca_falta) },
    fora: l.filter(r => (linhaDoPagamento(r, hoje) || {}).tom === 'fora').length };
}
/** O que fica embaixo da barra do mês, depois do recebido: "4 a vencer, R$ 2.100,00 · 3 fora do Conta Azul". */
export const restoDoMes = c => [c.aVencer.n ? c.aVencer.n + ' a vencer, ' + reais(c.aVencer.falta) : '', c.fora ? c.fora + ' fora do Conta Azul' : ''].filter(Boolean);

/**
 * Quem está devendo, de todos os meses: os boletos vencidos (vencido, acima) por empresa, a que deve mais primeiro. Devolve
 * [{ cliente_id, nome, falta, desde, dias, meses: [{ id, competencia, falta, vencimento }] }].
 */
export function devedores(linhas, nomeDe, hoje) {
  const por = new Map();
  for (const r of linhas || []) {
    if (!vencido(r, hoje)) continue;
    let e = por.get(r.cliente_id);
    if (!e) por.set(r.cliente_id, e = { cliente_id: r.cliente_id, nome: nomeDe(r.cliente_id) || '(cliente removido)', centavos: 0, desde: iso(r.vencimento), meses: [] });
    e.centavos += centavos(r.ca_falta);
    if (iso(r.vencimento) < e.desde) e.desde = iso(r.vencimento);
    e.meses.push({ id: r.id, competencia: r.competencia, falta: Number(r.ca_falta) || 0, vencimento: iso(r.vencimento) });
  }
  return [...por.values()].map(({ centavos: c, ...e }) => ({ ...e, falta: c / 100, dias: dias(e.desde, hoje), meses: e.meses.sort((a, b) => a.competencia.localeCompare(b.competencia)) }))
    .sort((a, b) => b.falta - a.falta || a.nome.localeCompare(b.nome));
}
/** "8 boletos vencidos, de 6 empresas: R$ 5.040,00" */
export function textoDosDevedores(lista) {
  const n = (lista || []).reduce((s, e) => s + e.meses.length, 0), falta = (lista || []).reduce((s, e) => s + centavos(e.falta), 0) / 100;
  return (n === 1 ? '1 boleto vencido' : n + ' boletos vencidos') + ', de ' + (lista.length === 1 ? '1 empresa' : lista.length + ' empresas') + ': ' + reais(falta);
}

// ---------- a grade aberta acompanha o banco ----------
/** Os campos da linha que a tela grava, como vão pro banco. */
export const paraGravar = r => ({ valor: Number(r.valor) || 0, vencimento: r.vencimento || null, canal: r.canal || 'outro', contato_envio: r.contato_envio || null,
  destino: r.destino || null, responsavel: r.responsavel || null, observacao: r.observacao || null, status: r.status || 'a_emitir' });
/** Só o que mudou desde a última leitura (r._lido): regravar a linha inteira desfazia o "Pago" que o banco pôs com a tela aberta. */
export function oQueMudou(r) {
  const era = r._lido || {};
  return Object.fromEntries(Object.entries(paraGravar(r)).filter(([k, v]) => v !== era[k]));
}
/**
 * Junta às linhas da tela o que está no banco: o campo que a pessoa mudou e ainda não gravou fica como ela deixou, o resto
 * vem do banco; a linha nova entra e a que saiu do mês sai. Devolve { linhas, mudou }, com os mesmos objetos da tela.
 */
export function juntarLeitura(linhas, lidas) {
  const por = new Map((lidas || []).map(x => [x.id, x]));
  const ficam = (linhas || []).filter(r => !r.id || por.has(r.id) || r._dirty || r._saving);
  let mudou = ficam.length !== (linhas || []).length;
  for (const r of ficam) {
    const x = r.id && por.get(r.id);
    if (!x) continue;
    por.delete(r.id);
    if (r._saving) continue;   // a gravação em curso traz a dela
    const meus = oQueMudou(r);
    for (const k of Object.keys(x)) {
      if (k in meus || JSON.stringify(x[k] ?? null) === JSON.stringify(r[k] ?? null)) continue;
      r[k] = x[k]; mudou = true;
    }
    r._lido = paraGravar(x);
  }
  for (const x of por.values()) { ficam.push({ ...x, _dirty: false, _lido: paraGravar(x) }); mudou = true; }
  return { linhas: ficam, mudou };
}

/** Os que o banco pôs em "Pago" entre duas leituras da tela. */
export function viraramPago(antes, agora) {
  const era = new Map((antes || []).map(r => [r.id, r]));
  return (agora || []).filter(r => { const x = era.get(r.id); return !!x && x.status !== 'pago' && r.status === 'pago' && r.ca_status === 'pago'; });
}
export function textoDosPagos(pagos, nomeDe) {
  if (!pagos.length) return '';
  if (pagos.length > 3) return pagos.length + ' boletos pagos no Conta Azul.';
  const nomes = pagos.map(r => nomeDe(r.cliente_id) || 'uma empresa');
  return (nomes.length === 1 ? nomes[0] + ' pagou' : nomes.slice(0, -1).join(', ') + ' e ' + nomes[nomes.length - 1] + ' pagaram') + ', pelo Conta Azul.';
}

/** As parcelas que a conferência leu, com a empresa achada pelo CNPJ ou CPF: o que o banco guarda pra ligar quem é quem. */
export const paresDaConferencia = itens => (itens || []).filter(i => i && i.parcela_id && i.cliente_id).map(i => ({ parcela_id: i.parcela_id, cliente_id: i.cliente_id }));

// ---------- quem paga em dia (o Reajuste, a Carteira e a ficha da empresa, 22/12/2026) ----------
/** Até quantos dias depois do vencimento o pago ainda é em dia, e o em aberto ainda não é dívida: o fim de semana, o dia
 *  que o banco leva pra creditar e a baixa lançada depois. */
export const FOLGA = 5;
/** As colunas que as outras telas leem. */
export const COLUNAS_DO_PAGAMENTO = 'id, cliente_id, competencia, vencimento, status, ca_situacao, ca_total, ca_falta, ca_vencimento, ca_pago_em, ca_status';
/** O banco ainda não tem as colunas do Conta Azul (o erro da leitura): a tela segue como era, sem aviso de falha. */
export const semAsColunas = error => !!error && (error.code === '42703' || error.code === 'PGRST204' || /ca_situacao/.test(texto(error.message)));
/** O boleto vencido há mais de FOLGA dias, com o que receber no Conta Azul. */
export const devido = (r, hoje) => diasDeAtraso(r, hoje) > FOLGA;

/**
 * Como a empresa paga, pelos boletos que o Conta Azul já diz: { n, desde, emDia, tarde: [{ competencia, dias }], devendo:
 * [{ competencia, vencimento, falta, dias }], falta, media } — media, os dias dos que atrasaram. Null sem nenhum pra dizer: o
 * a vencer, o vencido dentro da folga e o que o Conta Azul não tem ficam de fora.
 */
export function historicoDePagamento(linhas, hoje) {
  const h = { n: 0, desde: '', emDia: 0, tarde: [], devendo: [] };
  const l = (linhas || []).filter(r => vale(r) && r.ca_situacao && iso(r.vencimento)).sort((a, b) => texto(a.competencia).localeCompare(texto(b.competencia)));
  for (const r of l) {
    if (r.ca_situacao === 'pago') {
      if (!iso(r.ca_pago_em)) continue;
      const d = dias(r.vencimento, r.ca_pago_em);
      if (d > FOLGA) h.tarde.push({ competencia: r.competencia, dias: d }); else h.emDia++;
    } else if (devido(r, hoje)) h.devendo.push({ competencia: r.competencia, vencimento: iso(r.vencimento), falta: Number(r.ca_falta) || 0, dias: diasDeAtraso(r, hoje) });
    else continue;
    h.n++;
    h.desde = h.desde || r.competencia;
  }
  if (!h.n) return null;
  h.falta = h.devendo.reduce((s, x) => s + centavos(x.falta), 0) / 100;
  h.media = h.tarde.length ? Math.round(h.tarde.reduce((s, x) => s + x.dias, 0) / h.tarde.length) : 0;
  return h;
}
const nBoletos = n => (n === 1 ? '1 boleto' : n + ' boletos');
const mes = c => texto(c).slice(5, 7) + '/' + texto(c).slice(0, 4);
const emLista = (itens, max = 4) => (itens.length > max ? itens.slice(0, max).join(', ') + ' e mais ' + (itens.length - max)
  : itens.length < 2 ? itens.join('') : itens.slice(0, -1).join(', ') + ' e ' + itens[itens.length - 1]);
/**
 * O histórico em palavras: { tom: 'ok' | 'warn' | 'err' | '', curto, longo } ou null. Com o valor só onde quem lê são os
 * sócios (valor: true, no Reajuste).
 */
export function textoDoHistorico(h, { valor = false } = {}) {
  if (!h) return null;
  const tardes = h.tarde.map(x => mes(x.competencia) + ', ' + diasPorExtenso(x.dias));
  if (h.devendo.length) {
    const pagos = h.n - h.devendo.length;
    return { tom: 'err', curto: 'Deve ' + nBoletos(h.devendo.length) + (valor ? ', ' + reais(h.falta) : ''),
      longo: 'Em aberto no Conta Azul há mais de ' + FOLGA + ' dias: ' + emLista(h.devendo.map(x => mes(x.competencia) + ', desde ' + diaInteiro(x.vencimento))) + '.'
        + (!pagos ? '' : pagos === 1 ? ' O outro foi pago ' + (h.emDia ? 'em dia.' : h.media + ' dias depois do vencimento.')
          : ' Dos outros ' + pagos + ', ' + (!h.tarde.length ? 'pagou todos em dia.' : h.emDia ? 'pagou ' + h.emDia + ' em dia.' : 'não pagou nenhum em dia.')) };
  }
  if (!h.tarde.length) {
    return { tom: 'ok', curto: h.n === 1 ? 'Pagou o boleto em dia' : 'Paga em dia',
      longo: (h.n === 1 ? 'O boleto de ' + mes(h.desde) + ' foi pago' : 'Os ' + h.n + ' boletos desde ' + mes(h.desde) + ' foram pagos') + ' até ' + FOLGA + ' dias depois do vencimento, pelo Conta Azul.' };
  }
  const raro = h.tarde.length === 1 && h.n >= 4;
  return { tom: raro ? '' : 'warn', curto: 'Atrasou ' + h.tarde.length + ' de ' + nBoletos(h.n) + (h.tarde.length > 1 ? ', ' + h.media + ' dias em média' : ''),
    longo: 'Pago depois do vencimento, pelo Conta Azul, desde ' + mes(h.desde) + ': ' + emLista(tardes) + '.' };
}
/** Os boletos por empresa: Map cliente_id → linhas. */
export function porEmpresa(linhas) {
  const por = new Map();
  for (const r of linhas || []) { const a = por.get(r.cliente_id); if (a) a.push(r); else por.set(r.cliente_id, [r]); }
  return por;
}
