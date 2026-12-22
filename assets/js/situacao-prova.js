// A situação fiscal segundo a Receita (20/12/2026, nas melhorias que o Samuel pediu): a tarefa da obrigação SITUAÇÃO FISCAL
// - FEDERAL (quadrimestral: março, julho e novembro) mostra o que diz o relatório de situação fiscal que a ponte da Receita
// lê todo mês (receita_empresas: as pendências na Receita e na PGFN, o dia do relatório e o PDF dele no Drive):
// "Receita: sem pendências" ou "Receita: 3 pendências", com a lista e o PDF no editor. Em 20/12/2026, das 30 tarefas de
// novembro abertas, 29 já tinham o relatório (27 com pendências e 2 sem), e as 78 do quadrimestre tiveram o prazo mudado
// 2,4 vezes cada, em média. A sem pendências é prova, como o PGDAS transmitido: o grupo tem o "Concluir essas N". A com
// pendências não: a etiqueta fica amarela e diz o que está pendente, pra quem cuida resolver sem abrir o e-CAC. Só
// mostra: quem conclui é a pessoa. A situação fiscal estadual (SITUAÇÃO FISCAL - ESTADUAL) a ponte não lê.
// Desde 22/12/2026, com quanto está em aberto (receita_debitos: a leitura do PDF do mesmo relatório), na etiqueta, no
// editor e no grupo, e o caminho pra relação débito por débito: de 30 abertas, 23 tinham valor.
// Puro, fora o carregarProvasSituacao, que recebe o cliente do Supabase de quem chama (a Agenda).

import { competenciaDaReceita, diaBr, catalogoDeObrigacoes } from './receita-prova.js';
import { linkDoRelatorio, valorLido, itensSemValor } from './receita-ficha.js';

const semAcento = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().trim();

// a obrigação pelo nome: a federal (a do relatório da Receita e da PGFN), nunca a estadual
export const ehObrigacaoSituacao = nome => { const s = semAcento(nome); return /^SITUACAO FISCAL\b/.test(s) && /\bFEDERAL\b/.test(s); };

// as tarefas que pedem a prova: as da obrigação, com a empresa e o mês (a competência fiscal), cada uma uma vez
export function tarefasDaSituacao(tarefas, ids) {
  const vistas = new Set();
  return (tarefas || []).filter(t => {
    if (!t || t.id == null || vistas.has(String(t.id))) return false;
    if (!t.obrigacao_id || !ids.has(t.obrigacao_id) || !t.cliente_id || !competenciaDaReceita(t.competencia_fiscal)) return false;
    vistas.add(String(t.id));
    return true;
  });
}

const diaIso = v => { const m = /^(\d{4}-\d{2}-\d{2})/.exec(String(v ?? '')); return m ? m[1] : null; };

// a prova, pela linha do receita_empresas e o mês da tarefa ('AAAA-MM'): o relatório lido vale do mês da tarefa em diante
// (a tarefa de novembro vale com o relatório de 05/11 ou o de 07/12; o de outubro não diz nada dela). Sem a lista lida
// (a ponte não consultou, ou a empresa sem a procuração), null. O PDF mais novo que a ponte não conseguiu ler (o dia dele
// depois do relatório lido) deixa a etiqueta "a conferir": as pendências lidas podem não ser as de agora. `debitos` é a
// linha da receita_debitos: o valor só entra quando ela é do mesmo relatório das pendências
export function provaDaSituacao(linha, mes, debitos) {
  if (!linha || !Array.isArray(linha.pendencias)) return null;
  const em = diaIso(linha.situacao_fiscal_em);
  if (!em || !/^\d{4}-\d{2}$/.test(String(mes || '')) || em < mes + '-01') return null;
  const pendencias = linha.pendencias.filter(p => p && String(p.titulo || '').trim())
    .map(p => ({ orgao: String(p.orgao || '').trim() || 'Receita', titulo: String(p.titulo).trim() }));
  const pdf = linkDoRelatorio(linha.situacao_fiscal_pdf_url), pdfEm = diaIso(linha.situacao_fiscal_pdf_em);
  const naoLido = !!(pdf && pdfEm && pdfEm > em);
  const v = valorLido(debitos), doMesmo = !!v && v.em === em;
  return { tipo: 'situacao', em, pendencias, pdf, pdfEm, naoLido, conclui: !pendencias.length && !naoLido, emAberto: doMesmo ? v.emAberto : 0, semValor: doMesmo ? v.semValor : 0 };
}

const plural = (n, um, varios) => n + ' ' + (n === 1 ? um : varios);
const brl = n => 'R$ ' + Number(n).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const dia = iso => (iso ? diaBr(iso + 'T12:00:00Z', { ano: true }) : '');
const diaCurto = iso => (iso ? diaBr(iso + 'T12:00:00Z') : '');

// os textos: a etiqueta da tarefa na lista, o título dela, a linha e a nota do editor e o link do PDF
export function textoDoChip(p) {
  if (p.naoLido) return 'Receita: relatório a conferir';
  return p.pendencias.length ? 'Receita: ' + plural(p.pendencias.length, 'pendência', 'pendências') + (p.emAberto > 0 ? ', ' + brl(p.emAberto) : '') : 'Receita: sem pendências';
}
// as pendências numa linha só: "Receita, DCTFWeb não entregue · PGFN, Dívida ativa", até MAX_NA_LINHA e o "e mais N"
export const MAX_NA_LINHA = 5;
export function listaDasPendencias(p, max = MAX_NA_LINHA) {
  const ps = (p && p.pendencias) || [];
  const vis = ps.slice(0, max).map(x => x.orgao + ', ' + x.titulo);
  return vis.join(' · ') + (ps.length > max ? ' · e mais ' + (ps.length - max) : '');
}
export function textoDaProva(p) {
  const rel = 'relatório de situação fiscal de ' + dia(p.em);
  if (!p.pendencias.length) return 'Sem pendências na Receita e na PGFN, pelo ' + rel + '.';
  return plural(p.pendencias.length, 'pendência', 'pendências') + ' pelo ' + rel + ': ' + listaDasPendencias(p) + '.'
    + (p.emAberto > 0 ? ' Em aberto na Receita: ' + brl(p.emAberto) + ', com multa e juros até esse dia' + (p.semValor ? ', e ' + itensSemValor(p.semValor) : '') + '.' : '');
}
// a soma do que está em aberto nas tarefas de um grupo, pro aviso dele: "R$ 12.345,67 em aberto" ('' sem valor nenhum)
export function somaEmAberto(provas) {
  const cent = (provas || []).reduce((s, p) => s + Math.round(((p && p.emAberto) || 0) * 100), 0);
  return cent > 0 ? brl(cent / 100) + ' em aberto' : '';
}
export function notaDaProva(p) {
  const nl = p.naoLido ? 'O relatório de ' + dia(p.pdfEm) + ' a ponte não conseguiu ler: confira as pendências no PDF. ' : '';
  return nl + 'A ponte da Receita lê o relatório todo mês, no dia 5, das empresas com a procuração.';
}
export const tituloDaProva = p => textoDaProva(p) + ' ' + notaDaProva(p);
// o link do PDF (só o endereço de um arquivo do Drive): o relatório lido, ou o mais novo, que a ponte não leu
export function linkDoPdf(p) {
  if (!p || !p.pdf) return null;
  return { href: p.pdf, texto: p.naoLido || (p.pdfEm && p.pdfEm !== p.em) ? 'Abrir o relatório de ' + diaCurto(p.pdfEm) + ' (PDF)' : 'Abrir o relatório (PDF)' };
}
// o que o grupo diz, quantas sem pendência entre as que faltam, e a linha do histórico de quem conclui só essas
export const textoDoGrupo = n => n + ' sem pendências na Receita';
export function obsDoLote(provas) {
  const dias = (provas || []).map(p => p && p.em).filter(Boolean).sort();
  const ult = dias.length ? dias[dias.length - 1] : null;
  return 'O relatório de situação fiscal não tinha pendências na Receita e na PGFN' + (ult ? ' (o mais recente, de ' + dia(ult) + ')' : '') + '.';
}

// as obrigações da situação fiscal federal, pelo catálogo (lido uma vez por tela, o mesmo das do PGDAS)
export async function idsDaSituacao(supabase) {
  const lista = await catalogoDeObrigacoes(supabase);
  return new Set(lista.filter(o => ehObrigacaoSituacao(o.nome)).map(o => o.id));
}

// lê do banco a prova das tarefas: Map(id da tarefa → prova). As linhas do receita_empresas vêm de 60 em 60 empresas (uma
// por empresa), e o valor em aberto, da leitura do mesmo relatório (o erro nela deixa a etiqueta sem o valor). Qualquer
// outro erro = Map vazio: a tela fica como era, sem a etiqueta
export const BLOCO_PROVAS = 60;
export async function carregarProvasSituacao(supabase, tarefas) {
  const mapa = new Map();
  try {
    const ids = await idsDaSituacao(supabase);
    if (!ids.size) return mapa;
    const alvo = tarefasDaSituacao(tarefas, ids);
    if (!alvo.length) return mapa;
    const clientes = [...new Set(alvo.map(t => t.cliente_id))];
    const linhas = new Map(), valores = new Map();
    for (let i = 0; i < clientes.length; i += BLOCO_PROVAS) {
      const { data, error } = await supabase.from('receita_empresas')
        .select('cliente_id, pendencias, situacao_fiscal_em, situacao_fiscal_pdf_em, situacao_fiscal_pdf_url')
        .in('cliente_id', clientes.slice(i, i + BLOCO_PROVAS));
      if (error) return new Map();
      (data || []).forEach(l => linhas.set(l.cliente_id, l));
      const comPend = (data || []).filter(l => Array.isArray(l.pendencias) && l.pendencias.length && diaIso(l.situacao_fiscal_em));
      if (comPend.length) try {
        const r = await supabase.from('receita_debitos').select('cliente_id, relatorio_em, em_aberto, sem_valor')
          .in('cliente_id', comPend.map(l => l.cliente_id)).in('relatorio_em', [...new Set(comPend.map(l => diaIso(l.situacao_fiscal_em)))]).eq('situacao', 'ok');
        if (!r.error) (r.data || []).forEach(d => valores.set(d.cliente_id + '|' + diaIso(d.relatorio_em), d));
      } catch (e) { /* sem o valor, a etiqueta segue com as pendências */ }
    }
    alvo.forEach(t => {
      const l = linhas.get(t.cliente_id);
      const p = provaDaSituacao(l, competenciaDaReceita(t.competencia_fiscal), l && valores.get(t.cliente_id + '|' + diaIso(l.situacao_fiscal_em)));
      if (p) mapa.set(String(t.id), p);
    });
    return mapa;
  } catch (e) {
    return new Map();
  }
}
