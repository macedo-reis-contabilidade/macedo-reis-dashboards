// ============================================================
// MACEDO & REIS — A Receita na ficha da empresa (clientes/editar.html, 23/10/2026, pedido do Samuel)
// O que a ponte da Receita (Integra Contador, no PC do escritório) consultou desta empresa: a autorização de acesso do
// escritório, a situação fiscal (as pendências na Receita e na PGFN), o PGDAS dos últimos meses (transmitido, DAS pago,
// a receita do mês e a dos 12 meses) e as mensagens da Caixa Postal do e-CAC. Só consulta: nada é transmitido.
// A seção só aparece quando a ponte já consultou a empresa. Os avisos (sem autorização, PGDAS não transmitido, mensagem,
// pendência) são do vigia (vigia_regras_receita). Tudo do banco entra escapado (regra 2b).
// Desde 09/11/2026 (pedido da Thalia, com o ok do Samuel), o link do PDF do relatório de situação fiscal, que a função
// ponte salva na pasta da empresa no Drive (FISCAL › SITUAÇÃO FISCAL): só o endereço de um arquivo do Drive vira link.
// Puro, menos carregarReceita: testes em tests/receita-ficha.test.mjs e tests/harness/receita-ficha.py.
// ============================================================

import { carregarDasDe, dasDoMes, resumoDoDas } from './das-aberto.js';   // o DAS em aberto, uma regra só no banco (22/12/2026)

const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const dataBR = iso => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || '')); return m ? m[3] + '/' + m[2] + '/' + m[1] : '—'; };
const mesBR = c => { const m = /^(\d{4})-(\d{2})$/.exec(String(c || '')); return m ? m[2] + '/' + m[1] : String(c || ''); };
const dinheiro = v => 'R$ ' + Number(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const itensSemValor = n => n + (n === 1 ? ' item sem valor' : ' itens sem valor');
/** Quanto está em aberto, pela leitura do relatório de situação fiscal (receita_debitos): "R$ 3.847,20 em aberto na Receita
    Federal, com multa e juros, e 3 itens sem valor". Sem a leitura, '' (nunca zero). */
export function fraseDoValor(v) {
  if (!v) return '';
  if (!v.emAberto) return v.semValor ? itensSemValor(v.semValor) + ' no relatório' : 'nada vencido com valor';
  return dinheiro(v.emAberto) + ' em aberto na Receita Federal, com multa e juros' + (v.semValor ? ', e ' + itensSemValor(v.semValor) : '');
}
/** O valor de uma linha da receita_debitos, pra frase: { em, emAberto, semValor }; sem a linha, null. */
export const valorLido = l => (l ? { em: String(l.relatorio_em || '').slice(0, 10), emAberto: Number(l.em_aberto) || 0, semValor: Number(l.sem_valor) || 0 } : null);
// o dia de um carimbo com hora, em Brasília
export function diaEmBrasilia(momento) {
  if (!momento) return null;
  const d = new Date(momento);
  if (Number.isNaN(d.getTime())) return null;
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
}

export const temDado = d => !!(d && (d.empresa || (d.pgdas && d.pgdas.length) || (d.mensagens && d.mensagens.length)));

/** O link do PDF do relatório de situação fiscal: só o de um arquivo do Drive (o que a função ponte grava); o resto, null. */
export const linkDoRelatorio = u => (typeof u === 'string' && /^https:\/\/drive\.google\.com\/file\/d\/[A-Za-z0-9_-]{10,100}\/view$/.test(u) ? u : null);

// o PDF do relatório na linha da situação fiscal: o do mesmo dia das pendências mostradas, um de antes (o mais novo não
// foi pro Drive) ou um mais novo, que a ponte não conseguiu ler (aí as pendências mostradas são as do relatório de antes).
// O perfil da empresa nas Integrações (assets/js/integracoes-tela.js) usa a mesma linha.
export function oRelatorio(e) {
  const url = linkDoRelatorio(e.situacao_fiscal_pdf_url);
  if (!url) return { antes: '', depois: '' };
  const a = rotulo => '<a href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">' + esc(rotulo) + '</a>';
  const dia = /^\d{4}-\d{2}-\d{2}/.test(String(e.situacao_fiscal_pdf_em || '')) ? String(e.situacao_fiscal_pdf_em).slice(0, 10) : null;
  const lidas = Array.isArray(e.pendencias) ? String(e.situacao_fiscal_em || '').slice(0, 10) : null;
  if (lidas === null || (dia && lidas && dia > lidas)) {
    return { naoLido: true, depois: ' O relatório' + (dia ? ' de ' + esc(dataBR(dia)) : '') + ' a ponte não conseguiu ler: ' + a('abra o PDF') + ' pra conferir as pendências.' };
  }
  return { depois: ' ' + a(!dia || dia === lidas ? 'Abrir o relatório (PDF)' : 'Abrir o relatório de ' + dataBR(dia) + ' (PDF)') };
}

/** O HTML da seção (já escapado), ou '' quando a ponte ainda não consultou a empresa. O regularizar é o endereço das
    Regularizações já na empresa: com pendência, o link vem depois do relatório (22/12/2026). O debitos é o da janela com o
    que está em aberto, débito por débito. O hoje é o dia em Brasília (o teste passa o dele). */
export function htmlDaReceita(d, { regularizar, debitos, hoje = diaEmBrasilia(new Date()) } = {}) {
  if (!temDado(d)) return '';
  const e = d.empresa || {};
  const linhas = [];
  const linha = (rotulo, html, cor) => linhas.push('<div style="display:flex; gap:10px; padding:8px 0; border-bottom:1px solid var(--border, rgba(127,127,127,.2));">'
    + '<div style="min-width:150px; font-weight:600;">' + esc(rotulo) + '</div><div style="flex:1;' + (cor ? ' color:' + cor + ';' : '') + '">' + html + '</div></div>');
  const VERMELHO = 'var(--danger, #c0392b)';

  // de quem é a procuração (19/11/2026, a coluna autorizacao_via, que a ponte da Receita manda): a do CNPJ do escritório ou
  // a do CPF do Diego, em nome de quem a ponte consulta. Sem a coluna (a ponte ainda não disse), a linha fica como era
  const deQuem = verbo => (e.autorizacao_via === 'procurador' ? ' ' + verbo + ' a procuração pro CPF do Diego' + (verbo === 'É' ? ': a ponte consulta em nome dele.' : '.')
    : e.autorizacao_via === 'escritorio' ? ' ' + verbo + ' a procuração pro CNPJ do escritório.' : '');
  if (e.autorizacao === 'ativa') {
    linha('Autorização', 'O escritório tem a autorização de acesso' + (e.autorizacao_ate ? ' até ' + esc(dataBR(e.autorizacao_ate)) : '') + '.' + deQuem('É'));
  } else if (e.autorizacao === 'vencida' || e.autorizacao === 'sem') {
    linha('Autorização', (e.autorizacao === 'vencida' ? 'A autorização de acesso do escritório venceu.' + deQuem('Era') : 'A Receita recusou a consulta: o escritório não tem a autorização de acesso desta empresa.')
      + ' Peça ao cliente pra autorizar o CNPJ do escritório (Portal de Serviços da Receita, Minhas Autorizações de Acesso) e aceite no e-CAC.', VERMELHO);
  }

  const rel = oRelatorio(e);
  if (Array.isArray(e.pendencias)) {
    const quando = e.situacao_fiscal_em ? ' (relatório de ' + esc(dataBR(e.situacao_fiscal_em)) + ')' : '';
    if (!e.pendencias.length) linha('Situação fiscal', 'Sem pendência na Receita e na PGFN' + quando + '.' + rel.depois);
    else linha('Situação fiscal', e.pendencias.length + (e.pendencias.length === 1 ? ' pendência' : ' pendências') + quando + ': '
      + e.pendencias.map(p => esc((p && p.orgao) || 'Receita') + ', ' + esc(p && p.titulo)).join(' · ') + '.' + rel.depois
      + (regularizar ? ' <a href="' + esc(regularizar) + '">Abrir nas Regularizações</a>' : ''), VERMELHO);
  } else if (rel.naoLido) {
    linha('Situação fiscal', rel.depois.trim());
  }
  // o valor, da leitura do PDF (a função debitos-receita); sem nada em aberto nem sem valor, a linha não aparece
  const v = valorLido(d.debitos);
  if (v && (v.emAberto || v.semValor)) {
    const outroDia = v.em && v.em !== String(e.situacao_fiscal_em || '').slice(0, 10) ? ' (relatório de ' + esc(dataBR(v.em)) + ')' : '', frase = fraseDoValor(v);
    linha('Em aberto', esc(frase) + outroDia + '.' + (debitos ? ' <a href="' + esc(debitos) + '">Ver débito por débito</a>' : ''), v.emAberto ? VERMELHO : '');
  }

  // o DAS em aberto, com todos os meses (os de anos anteriores também), e o de cada mês na linha do PGDAS
  const das = d.das || null, resumo = resumoDoDas(das);
  if (resumo) linha('DAS', esc(resumo.replace(/^DAS (.)/, (_, x) => x.toUpperCase())) + '.', VERMELHO);
  const doMes = p => {
    const x = dasDoMes(das, p.competencia, p.das_pago, hoje); if (!x) return '';
    return ' · ' + (x.devendo || x.dica ? '<span' + (x.devendo ? ' style="color:' + VERMELHO + ';"' : '') + (x.dica ? ' title="' + esc(x.dica) + '"' : '') + '>DAS ' + esc(x.texto) + '</span>' : 'DAS ' + esc(x.texto));
  };
  const pg = (d.pgdas || []).slice().sort((a, b) => String(b.competencia).localeCompare(String(a.competencia)));
  if (pg.length) {
    linha('PGDAS', pg.slice(0, 6).map(p => '<div>' + esc(mesBR(p.competencia)) + ': '
      + (p.transmitida_em ? 'transmitido em ' + esc(dataBR(diaEmBrasilia(p.transmitida_em))) : '<span style="color:' + VERMELHO + ';">sem transmissão</span>')
      + doMes(p) + '</div>').join(''));
    const fat = pg.find(p => Number(p.receita_12_meses) > 0);
    if (fat) linha('Faturamento', 'Receita bruta de ' + esc(mesBR(fat.competencia)) + ': ' + esc(dinheiro(fat.receita_mes || 0))
      + ' · nos 12 meses anteriores: ' + esc(dinheiro(fat.receita_12_meses)) + ' (da declaração do PGDAS).');
  }

  const msgs = (d.mensagens || []).slice(0, 5);
  if (msgs.length) {
    linha('Caixa Postal', msgs.map(m => '<div>' + (m.enviada_em ? esc(dataBR(m.enviada_em)) + ' · ' : '') + esc(m && m.assunto)
      + (m.origem && m.origem !== 'Receita' ? ' (' + esc(m.origem) + ')' : '') + (m.lida === false ? ' · <b>não lida</b>' : '') + '</div>').join(''));
  }

  const consultas = [e.autorizacao_em, e.pgdas_em].map(diaEmBrasilia).filter(Boolean).sort();
  const ultima = consultas.length ? consultas[consultas.length - 1] : (e.situacao_fiscal_em || null);
  return linhas.join('') + '<div class="field-help" style="margin-top:10px;">Consultado pela ponte da Receita (Integra Contador, no PC do escritório)'
    + (ultima ? ', a última vez em ' + esc(dataBR(ultima)) : '') + '. Só consulta: nada é transmitido. O texto das mensagens fica no e-CAC.'
    + (linkDoRelatorio(e.situacao_fiscal_pdf_url) ? ' O PDF do relatório de situação fiscal fica na pasta da empresa no Drive, em FISCAL › SITUAÇÃO FISCAL.' : '') + '</div>';
}

/** Lê o que a ponte trouxe desta empresa. Erro na leitura: sem a seção (a ficha segue igual). */
export async function carregarReceita(supabase, clienteId) {
  try {
    const [e, p, m, v, das] = await Promise.all([
      supabase.from('receita_empresas').select('autorizacao, autorizacao_ate, autorizacao_via, autorizacao_em, pgdas_em, pendencias, situacao_fiscal_em, situacao_fiscal_pdf_em, situacao_fiscal_pdf_url')
        .eq('cliente_id', clienteId).maybeSingle(),
      supabase.from('receita_pgdas').select('competencia, transmitida_em, das_pago, receita_mes, receita_12_meses').eq('cliente_id', clienteId).order('competencia', { ascending: false }).limit(12),
      supabase.from('receita_mensagens').select('assunto, enviada_em, origem, lida, recebida_em').eq('cliente_id', clienteId)
        .order('enviada_em', { ascending: false, nullsFirst: false }).order('recebida_em', { ascending: false }).limit(5),
      supabase.from('receita_debitos').select('relatorio_em, em_aberto, sem_valor').eq('cliente_id', clienteId).eq('situacao', 'ok').order('relatorio_em', { ascending: false }).limit(1),
      carregarDasDe(supabase, clienteId).catch(() => null)   // sem ele, cada mês fica com o que o PGDAS mostrava
    ]);
    if (e.error || p.error || m.error) return null;
    return { empresa: e.data || null, pgdas: p.data || [], mensagens: m.data || [], debitos: v.error ? null : (v.data || [])[0] || null, das };   // sem o valor, a seção segue
  } catch (err) {
    return null;
  }
}
