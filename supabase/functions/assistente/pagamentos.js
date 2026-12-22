// ============================================================
// MACEDO & REIS — Assistente do escritório: quem pagou, quem está devendo e quem costuma atrasar (22/12/2026, o Samuel:
// "conexão entre os sistemas o máximo possível, vai ser assim que vamos criar um ecossistema").
// Os boletos de honorários com o que o Conta Azul diz de cada um (as colunas ca_* de cobrancas_mensais, que o banco compara
// de hora em hora no horário de trabalho, boletos_seguir_conta_azul), pelas mesmas regras das telas Boletos, Carteira, Reajuste e da ficha da
// empresa (assets/js/boletos-pagos.js). Textos pro modelo, puros: quem lê o banco é ferramentas.js.
// ============================================================
import { totalDoBoleto, mesBR } from '../../../assets/js/boletos-conta-azul.js';
import { COLUNAS_DO_PAGAMENTO, FOLGA, contasDoMes, devedores, diasDeAtraso, emAberto, historicoDePagamento, linhaDoPagamento, pagouParte, porEmpresa, reais,
  textoDoHistorico, textoDosDevedores, vencido } from '../../../assets/js/boletos-pagos.js';

/** As colunas que a ferramenta lê de cobrancas_mensais. */
export const COLUNAS_DOS_BOLETOS = COLUNAS_DO_PAGAMENTO.replace(/\s/g, '') + ',valor,itens_extras';
const MAX_LINHAS = 40, MAX_DA_EMPRESA = 14;
const SITUACAO = { a_emitir: 'a emitir', emitido: 'emitido', enviado: 'enviado', pago: 'marcado como pago aqui', cancelado: 'cancelado' };
const dia = v => (v ? String(v).slice(0, 10).split('-').reverse().join('/') : 'sem data');
const n = (q, um, varios) => q + ' ' + (q === 1 ? um : varios);
const cortar = (itens, resto) => itens.slice(0, MAX_LINHAS).join('\n') + (itens.length > MAX_LINHAS ? '\n… e mais ' + (itens.length - MAX_LINHAS) + resto : '');

/** Um boleto numa linha: "10/2026: R$ 1.520,00, vence 10/11/2026. Pago no Conta Azul em 13/11/2026, 3 dias depois do vencimento." */
export function linhaDoBoleto(r, hoje) {
  const base = mesBR(r.competencia) + ': ' + reais(totalDoBoleto(r)) + ', vence ' + dia(r.vencimento);
  const l = linhaDoPagamento(r, hoje);
  if (!l) return base + ', ' + (r.status !== 'cancelado' && emAberto(r) ? SITUACAO[r.status] + ', a vencer' : SITUACAO[r.status] || r.status);
  if (l.tom === 'vencido') return base + '. VENCIDO há ' + n(diasDeAtraso(r, hoje), 'dia', 'dias') + '. ' + l.titulo;
  return base + '. ' + l.titulo;
}

/** Uma empresa: como ela paga e os boletos, do mais novo pro mais antigo. */
export function textoDaEmpresa(nome, linhas, hoje) {
  const ls = [...(linhas || [])].sort((a, b) => String(b.competencia).localeCompare(String(a.competencia)));
  if (!ls.length) return nome + ' não tem boleto de honorário no sistema.';
  const t = textoDoHistorico(historicoDePagamento(ls, hoje), { valor: true });
  return nome + ': ' + (t ? t.curto + '. ' + t.longo : 'o Conta Azul ainda não diz de nenhum boleto dela (a vencer, ou a empresa sem a ligação lá).')
    + '\nOs boletos, do mais novo pro mais antigo:\n' + ls.slice(0, MAX_DA_EMPRESA).map(r => '- ' + linhaDoBoleto(r, hoje)).join('\n')
    + (ls.length > MAX_DA_EMPRESA ? '\n… e mais ' + (ls.length - MAX_DA_EMPRESA) + ', de meses antes.' : '');
}

/** Um mês: quantos pagos, o que venceu e o que ainda vence, com os nomes. */
export function textoDoMes(comp, linhas, { nomeDe, hoje }) {
  const ls = (linhas || []).filter(r => r.status !== 'cancelado');
  if (!ls.length) return 'Nenhum boleto na competência ' + mesBR(comp) + '.';
  const c = contasDoMes(ls, hoje);
  const falta = r => Number(r.ca_falta) || 0;
  const linha = r => '- ' + nomeDe(r.cliente_id) + ': ' + reais(falta(r)) + (pagouParte(r) ? ' (falta esta parte, de ' + reais(r.ca_total) + ')' : '') + ', vence ' + dia(r.vencimento)
    + (vencido(r, hoje) ? ', vencido há ' + n(diasDeAtraso(r, hoje), 'dia', 'dias') : '');
  const venc = ls.filter(r => vencido(r, hoje)).sort((a, b) => falta(b) - falta(a));
  const aVencer = ls.filter(r => emAberto(r) && r.status !== 'pago' && !vencido(r, hoje)).sort((a, b) => String(a.vencimento).localeCompare(String(b.vencimento)));
  const fora = ls.filter(r => (linhaDoPagamento(r, hoje) || {}).tom === 'fora');
  const aEmitir = ls.filter(r => r.status === 'a_emitir').length;
  const L = ['Boletos da competência ' + mesBR(comp) + ', pelo Conta Azul: ' + n(ls.length, 'boleto', 'boletos') + ', ' + reais(c.total) + '.',
    [n(c.pagos.n, 'pago', 'pagos') + ', ' + reais(c.pagos.valor), venc.length ? n(venc.length, 'vencido', 'vencidos') + ', faltam ' + reais(c.vencidos.falta) : 'nenhum vencido',
      aVencer.length ? n(aVencer.length, 'a vencer', 'a vencer') + ', ' + reais(c.aVencer.falta) : '', aEmitir ? n(aEmitir, 'ainda a emitir', 'ainda a emitir') : '',
      fora.length ? n(fora.length, 'sem cobrança no Conta Azul', 'sem cobrança no Conta Azul') : ''].filter(Boolean).join(' · ') + '.'];
  if (venc.length) L.push('Vencidos:', cortar(venc.map(linha), '.'));
  if (aVencer.length) L.push('A vencer:', cortar(aVencer.map(linha), '.'));
  if (fora.length) L.push('Sem cobrança desta empresa no Conta Azul no mês do vencimento (pode estar no nome de outra pessoa ou empresa): ' + fora.slice(0, MAX_LINHAS).map(r => nomeDe(r.cliente_id)).join('; ') + '.');
  return L.join('\n');
}

/**
 * Quem está devendo, quem costuma atrasar e quantos pagam em dia. saiuEm(cliente_id): o dia da saída da carteira de quem já
 * saiu, ou nada.
 */
export function textoDeQuemDeve(linhas, { nomeDe, hoje, saiuEm = () => '' }) {
  const lista = devedores(linhas, nomeDe, hoje);
  const saiu = id => { const d = saiuEm(id); return d ? ' (saiu da carteira em ' + dia(d) + ')' : ''; };
  const L = [];
  if (!lista.length) L.push('Pelo Conta Azul, nenhum boleto de honorário vencido hoje.');
  else L.push('Devendo hoje, pelo Conta Azul: ' + textoDosDevedores(lista) + '. A que deve mais primeiro:', cortar(lista.map(e => '- ' + e.nome + saiu(e.cliente_id) + ': ' + reais(e.falta) + ', '
    + (e.meses.length === 1 ? 'o boleto de ' : n(e.meses.length, 'boleto', 'boletos') + ', ') + e.meses.map(m => mesBR(m.competencia)).join(', ')
    + (e.meses.length === 1 ? ', vencido há ' : ', o mais antigo vencido há ') + n(e.dias, 'dia', 'dias') + ' (' + dia(e.desde) + ')'), ' empresas.'));
  const hist = [...porEmpresa(linhas)].map(([id, ls]) => ({ id, nome: nomeDe(id), h: historicoDePagamento(ls, hoje) })).filter(x => x.h);
  const parte = x => x.h.tarde.length / x.h.n;
  const costumam = hist.filter(x => x.h.tarde.length >= 2).sort((a, b) => parte(b) - parte(a) || b.h.media - a.h.media || a.nome.localeCompare(b.nome));
  if (costumam.length) L.push('Costumam atrasar (dois ou mais boletos pagos mais de ' + FOLGA + ' dias depois do vencimento), quem atrasa mais primeiro:',
    cortar(costumam.map(x => '- ' + x.nome + saiu(x.id) + ': ' + x.h.tarde.length + ' de ' + n(x.h.n, 'boleto', 'boletos') + ', ' + n(x.h.media, 'dia', 'dias') + ' de atraso em média'), ' empresas.'));
  if (hist.length) {
    const emDia = hist.filter(x => !x.h.tarde.length && !x.h.devendo.length).length;
    const desde = hist.map(x => x.h.desde).sort()[0];
    L.push('Pagam sempre em dia (até ' + FOLGA + ' dias depois do vencimento): ' + emDia + ' de ' + n(hist.length, 'empresa', 'empresas') + ', nos boletos desde ' + mesBR(desde) + '.');
  }
  return L.join('\n');
}

/** O que a resposta não pode deixar de dizer. */
export const RESSALVA = '\nNa resposta: o essencial primeiro, e diga uma vez que o pagamento ainda não lançado no Conta Azul aparece como vencido. O vencimento é o do boleto. Mantenha a ordem das listas e não diga um critério de ordem que não está escrito aqui. Você só lê: cobrar é com a pessoa.';
