// =====================================================================
// MACEDO & REIS — As pendências da Receita nas Regularizações (22/12/2026)
// O item 8 das sugestões das pontes, decidido com o Samuel em 16/11/2026: a situação fiscal que a ponte da Receita lê
// todo mês alimenta Fiscal › Regularizações e monta o caso em parte — a empresa, cada pendência numa linha (o órgão e do
// que é) e o link do relatório. Desde a noite do mesmo dia, com o valor: a função debitos-receita lê o PDF que a ponte
// guarda no Drive e grava em receita_debitos o que há em aberto (os totais, pra lista, e a leitura inteira, de que saem as
// linhas do caso, pelo situacao-pdf.js). O que o relatório não traz com valor (o processo fiscal, a inscrição na dívida
// ativa) entra "a apurar", como tudo da empresa cujo relatório ainda não foi lido.
// A tela (fiscal-regularizacao.html) usa em três lugares: a lista das empresas com pendência e sem caso aberto, a janela
// do caso novo (as linhas já prontas, pra conferir) e o que a Receita mostra hoje em cada caso.
// Só leitura do que a ponte já gravou (receita_*) e dos avisos do vigia; quem grava é a tela, com o clique da pessoa.
// Puro, menos o "carregar…" do fim. Tudo que vem do banco sai escapado (regra 2b).
// Testes: tests/regularizacao-receita.test.mjs e tests/harness/regularizacao-receita.py.
// =====================================================================
import { carregarCarteira, lerPorClientes, mesesSemPagamento, comDasSemPagar, prazoPgdas, dataBR, plural } from './integracoes.js';
import { linkDoRelatorio, diaEmBrasilia, fraseDoValor, itensSemValor } from './receita-ficha.js';
import { somaDias, diasEntre } from './rescisao-datas.js';
import { semAcento } from './contabil-controle.js';
import { juntar, linhasDoCaso as linhasDoRelatorio, reais, somar } from './situacao-pdf.js';

const RE_MES = /^\d{4}-(0[1-9]|1[0-2])$/;
const dia10 = v => (/^\d{4}-\d{2}-\d{2}/.test(String(v || '')) ? String(v).slice(0, 10) : null);
const texto = v => String(v == null ? '' : v).replace(/\s+/g, ' ').trim();
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const emLista = xs => (xs.length <= 1 ? (xs[0] || '') : xs.slice(0, -1).join(', ') + ' e ' + xs[xs.length - 1]);

export const DIAS_DO_RELATORIO = 45;   // a regra do vigia: o relatório mais velho que isso pode não dizer o de hoje
const ESPERA_SEM_GUIAS = 10;           // dias do vencimento do DAS até a consulta, sem a leitura das guias pagas

/** As situações do caso que ainda está em andamento: a empresa com um desses não volta pra lista das sem caso. */
export const CASO_ABERTO = ['levantamento', 'apresentado', 'aprovado_cliente', 'parcelado'];

// ---------------------------------------------------------------------
// As pendências do relatório de situação fiscal, pela família. O nome é o da lista (só o escritório vê); o órgão e a linha
// são os da linha de débito do caso, que vai na apresentação do cliente: por isso o texto formal. A ordem é a do que mais
// pesa. O "conferir" é da linha que a janela traz desmarcada: não é débito, ou pode não ser
// ---------------------------------------------------------------------
const FAMILIAS = [
  { chave: 'divida', nome: 'dívida ativa', re: /inscricao/, orgao: 'PGFN', linha: s => 'Inscrições em dívida ativa da União' + s },
  { chave: 'parc_simples', nome: 'parcelamento do Simples', re: /parcsn|parcmei/, orgao: 'Simples Nacional',
    linha: (s, t, e) => 'Parcelamento do ' + (e && e.regime === 'MEI' ? 'MEI' : 'Simples Nacional') + ' com pendência' + s },
  { chave: 'parc_pgfn', nome: 'parcelamento na PGFN', re: /sispar/, orgao: 'PGFN', linha: s => 'Parcelamento na PGFN com pendência' + s },
  { chave: 'parc_receita', nome: 'parcelamento na Receita', re: /parcelamento/, orgao: 'Receita Federal', linha: s => 'Parcelamento na Receita Federal com pendência' + s },
  { chave: 'processo', nome: 'processo fiscal', re: /processo/, orgao: 'Receita Federal', linha: s => 'Processo fiscal com pendência' + s },
  { chave: 'debito', nome: 'débito na Receita', re: /debito/, orgao: 'Receita Federal', linha: s => 'Débitos em aberto na Receita Federal' + s },
  { chave: 'divergencia', nome: 'divergência de guia', re: /divergencia/, orgao: 'Receita Federal', linha: (s, t) => maiuscula(t.replace(/^divergencia\b/i, 'Divergência')) + s,
    conferir: 'Pode ser só um acerto da guia ou da declaração: confira antes de pôr no plano do cliente.' },
  { chave: 'declaracao', nome: 'declaração não entregue', re: /omissao/, orgao: 'Receita Federal',
    linha: (s, t) => 'Declaração não entregue: ' + (t.replace(/^omiss[aã]o\s+(de\s+)?/i, '') || 'a conferir') + s,
    conferir: 'Não é débito, é uma declaração a entregar: veja de quem é o período antes de pôr no plano do cliente.' },
  { chave: 'cadastro', nome: 'irregularidade no cadastro', re: /cadastral/, orgao: 'Receita Federal', linha: (s, t) => maiuscula(t) + s,
    conferir: 'Não é débito, é o cadastro da empresa: acerte com o Societário.' },
];
const OUTRA = { chave: 'outra', nome: 'outra pendência', orgao: 'Receita Federal', linha: (s, t) => maiuscula(t) + s };
const NAO_E_DEBITO = ['declaracao', 'cadastro'];
const maiuscula = t => t.charAt(0).toUpperCase() + t.slice(1);

/** O título da pendência sem o "Pendência -" da frente e sem o asterisco do fim, com o sistema entre parênteses à parte. */
export function partesDoTitulo(titulo) {
  let t = texto(titulo).replace(/^pend[eê]ncia\s*[-–—]\s*/i, '').replace(/[\s*]+$/, '');
  const m = /\s*\(([^()]{1,40})\)$/.exec(t);
  if (m) t = t.slice(0, m.index).trim();
  return { titulo: t, sistema: m ? ' (' + m[1].trim() + ')' : '' };
}

/** A família de uma pendência { orgao, titulo } do relatório. */
export function familiaDe(p) {
  const chave = semAcento(texto(p && p.titulo));
  return FAMILIAS.find(f => f.re.test(chave)) || OUTRA;
}
// a pendência que não se conhece pesa como débito: antes da divergência, da declaração e do cadastro
const POR_PESO = [...FAMILIAS.filter(f => !f.conferir), OUTRA, ...FAMILIAS.filter(f => f.conferir)];
const PESO = new Map(POR_PESO.map((f, i) => [f.chave, i]));

// ---------------------------------------------------------------------
// Os meses do DAS
// ---------------------------------------------------------------------
/** Os meses 'AAAA-MM' como a equipe escreve nas linhas dos casos: "04 a 12/2025; 01 a 06 e 10/2026". */
export function mesesPorAno(meses) {
  const anos = new Map();
  for (const c of [...new Set(meses || [])].filter(c => RE_MES.test(String(c))).sort()) {
    const a = c.slice(0, 4); if (!anos.has(a)) anos.set(a, []);
    anos.get(a).push(+c.slice(5, 7));
  }
  const dois = n => String(n).padStart(2, '0');
  return [...anos].map(([ano, ms]) => {
    const partes = [];
    for (let i = 0; i < ms.length;) {
      let j = i; while (j + 1 < ms.length && ms[j + 1] === ms[j] + 1) j++;
      if (j - i >= 2) partes.push(dois(ms[i]) + ' a ' + dois(ms[j]));
      else for (let k = i; k <= j; k++) partes.push(dois(ms[k]));
      i = j + 1;
    }
    return emLista(partes) + '/' + ano;
  }).join('; ');
}

/** Até que vencimento dá pra dizer que o DAS não foi pago: o último dia de guias lido (a ponte lê os pagamentos no dia
 *  25) ou, sem essa leitura, 10 dias antes da consulta do PGDAS. O DAS pago na véspera da consulta ainda aparece sem
 *  pagar: em 24/11/2026, 14 dos 36 avisos do dia sumiram no dia seguinte, com as guias lidas. */
export function dasLidoAte(receita) {
  const guias = dia10(receita && receita.pagamentos_ate);
  const consulta = receita && receita.pgdas_em ? diaEmBrasilia(receita.pgdas_em) : null;
  return [guias, consulta && somaDias(consulta, -ESPERA_SEM_GUIAS)].filter(Boolean).sort().pop() || null;
}

/** Os meses do DAS em aberto segundo a Receita. A regra é a do vigia (a parte `das` da vigia_regras_receita: mudou lá, mude
 *  aqui), com a espera da leitura das guias: o mês transmitido, sem pagamento no PGDAS e sem a guia paga; o que venceu
 *  antes do relatório de situação fiscal só conta com débito no relatório (o DAS que foi pra um parcelamento também
 *  aparece sem pagar), e o que venceu depois dele, ou sem relatório recente, conta sempre. */
export function dasEmAberto({ receita, pgdas, guias, hoje }) {
  const ate = dasLidoAte(receita);
  if (!ate) return [];
  const em = dia10(receita.situacao_fiscal_em), recente = !!em && diasEntre(em, hoje) <= DIAS_DO_RELATORIO;
  const comDebito = Array.isArray(receita.pendencias) && receita.pendencias.some(p => /d[eé]bito/i.test(texto(p && p.titulo)));
  return mesesSemPagamento(pgdas, guias).filter(c => prazoPgdas(c) < ate && (!recente || comDebito || prazoPgdas(c) >= em));
}

// ---------------------------------------------------------------------
// A situação de cada empresa e a lista das sem caso
// ---------------------------------------------------------------------
// O valor, do relatório mais novo que a debitos-receita leu (receita_debitos): { em, emAberto, vencidos, parcelas, aVencer,
// semValor, sobras, inteiro, antigo }. `antigo`: já há um PDF mais novo, ainda não lido. Sem leitura, null (nunca zero)
export function valorDaEmpresa(debitos, pdfEm = null) {
  const l = (debitos || []).filter(d => d && d.situacao === 'ok' && d.em_aberto != null && dia10(d.relatorio_em)).sort((a, b) => String(b.relatorio_em).localeCompare(String(a.relatorio_em)))[0];
  if (!l) return null;
  const em = dia10(l.relatorio_em), n = v => (v == null ? 0 : Number(v));
  return { em, emAberto: n(l.em_aberto), vencidos: n(l.vencidos), parcelas: n(l.parcelas), aVencer: n(l.a_vencer), semValor: n(l.sem_valor), sobras: n(l.sobras), inteiro: l.inteiro !== false, antigo: !!pdfEm && pdfEm > em };
}

/** O que a Receita mostra de uma empresa. `lida`: a ponte já leu o relatório dela (a não lida nunca é "sem pendência"). */
export function situacaoDaEmpresa({ empresa = null, receita = null, pgdas = [], guias = [], avisos = [], debitos = [] }, hoje) {
  const r = receita || {};
  const lida = Array.isArray(r.pendencias), em = lida ? dia10(r.situacao_fiscal_em) : null, pdfEm = dia10(r.situacao_fiscal_pdf_em);
  const pendencias = (lida ? r.pendencias : []).filter(p => p && texto(p.titulo)).map(p => ({
    orgao: texto(p.orgao) || 'Receita', titulo: texto(p.titulo), familia: familiaDe(p).chave,
  })).sort((a, b) => PESO.get(a.familia) - PESO.get(b.familia));
  const das = receita ? dasEmAberto({ receita, pgdas, guias, hoje }) : [];
  const familias = [...new Set(pendencias.map(p => p.familia))];
  return {
    empresa, lida, em, velho: !!em && diasEntre(em, hoje) > DIAS_DO_RELATORIO,
    pdf: linkDoRelatorio(r.situacao_fiscal_pdf_url), pdfEm, naoLido: !!pdfEm && (!lida || (!!em && pdfEm > em)),
    pendencias, familias, das, avisos, valor: valorDaEmpresa(debitos, pdfEm),
    urgente: avisos.some(a => a && a.gravidade === 'alta'),
    soDeclaracao: !das.length && familias.length > 0 && familias.every(f => NAO_E_DEBITO.includes(f)),
    temAlgo: pendencias.length > 0 || das.length > 0,
  };
}

/** "dívida ativa, parcelamento do Simples e débito na Receita": as famílias pelo nome, a que mais pesa primeiro. */
export const resumoDasPendencias = s => emLista(s.familias.map(k => (POR_PESO.find(f => f.chave === k) || OUTRA).nome));

const dataDoCaso = c => String((c && (c.atualizado_em || c.criado_em || c.data_base)) || '');
/** O caso da empresa: o que está em andamento (o mais recente) ou, sem ele, o último encerrado; null sem nenhum. */
export function casoDaEmpresa(casos, clienteId) {
  const dela = (casos || []).filter(c => c && c.cliente_id === clienteId).sort((a, b) => dataDoCaso(b).localeCompare(dataDoCaso(a)));
  return dela.find(c => CASO_ABERTO.includes(c.status)) || dela[0] || null;
}

const quanto = s => (s.valor ? s.valor.emAberto : -1);
/** As empresas com algo na Receita e sem caso em andamento, a urgente primeiro, a que só tem declaração a entregar por
 *  último; em cada parte, a que deve mais primeiro. A que já teve um caso (regularizado ou sem acordo) entra, com ele em
 *  `antes`. */
export function semCasoAberto(situacoes, casos) {
  return (situacoes || []).filter(s => s && s.temAlgo && s.empresa).map(s => ({ ...s, antes: casoDaEmpresa(casos, s.empresa.id) }))
    .filter(s => !s.antes || !CASO_ABERTO.includes(s.antes.status))
    .sort((a, b) => (Number(b.urgente) - Number(a.urgente)) || (Number(a.soDeclaracao) - Number(b.soDeclaracao)) || (quanto(b) - quanto(a)) || (b.das.length - a.das.length)
      || (b.familias.length - a.familias.length) || String(a.empresa.nome).localeCompare(String(b.empresa.nome), 'pt-BR'));
}

/** Os números de cima da lista: quantas, quanto devem (e de quantas se sabe), as urgentes, as com DAS em aberto e de quando
 *  a quando são os relatórios. */
export function numerosDaLista(lista) {
  const dias = lista.map(s => s.em).filter(Boolean).sort();
  const comValor = lista.filter(s => s.valor);
  return { empresas: lista.length, comValor: comValor.length, emAberto: somar(comValor.map(s => s.valor.emAberto)), urgentes: lista.filter(s => s.urgente).length, comDas: lista.filter(s => s.das.length).length, de: dias[0] || null, ate: dias[dias.length - 1] || null };
}

/** A busca da lista: o nome, o fantasia, o CNPJ e o que a Receita mostra ("dívida ativa"), sem acento, todas as palavras. */
export function acharNaLista(lista, busca) {
  const palavras = semAcento(texto(busca)).split(' ').filter(Boolean);
  if (!palavras.length) return lista;
  return lista.filter(s => { const alvo = (s.empresa.busca || semAcento(s.empresa.nome)) + ' ' + semAcento(resumoDasPendencias(s) + (s.das.length ? ' das' : '')); return palavras.every(p => alvo.includes(p)); });
}

// ---------------------------------------------------------------------
// As linhas do caso
// ---------------------------------------------------------------------
/** As linhas de débito que a Receita põe no caso: [{ chave, orgao, descricao, marcada, dica }]. O DAS primeiro, pelos
 *  meses; depois cada pendência do relatório, uma vez. A que pode não ser débito vem desmarcada, com o porquê; o débito
 *  do SIEF, com o DAS em aberto, também: o relatório pode estar falando do próprio DAS. */
export function linhasDoCaso(s) {
  if (!s) return [];
  const out = [], vistas = new Set();
  const por = l => { const k = semAcento(l.descricao); if (!vistas.has(k)) { vistas.add(k); out.push({ marcada: true, dica: '', ...l }); } };
  if (s.das.length) por({ chave: 'das', orgao: 'Simples Nacional', descricao: 'Simples Nacional ref. ' + mesesPorAno(s.das) });
  for (const p of s.pendencias) {
    const f = familiaDe(p), { titulo, sistema } = partesDoTitulo(p.titulo);
    const proprioDas = f.chave === 'debito' && s.das.length > 0;
    por({ chave: f.chave, orgao: f.chave === 'outra' && /pgfn/i.test(p.orgao) ? 'PGFN' : f.orgao, descricao: f.linha(sistema, titulo, s.empresa), marcada: !f.conferir && !proprioDas,
      dica: proprioDas ? 'O relatório pode estar falando do próprio DAS da linha de cima: marque só se houver outro débito.' : f.conferir || '' });
  }
  return out;
}

/** As linhas do caso com o valor, da leitura gravada (receita_debitos.dados), como as da janela "Ler relatório da Receita".
 *  O DAS que venceu depois do relatório não está nele: entra em cima, com os meses, a apurar. */
export function linhasComValor(dados, s, hoje) {
  const j = juntar({ situacao: dados }, hoje); if (!j) return [];
  const linhas = linhasDoRelatorio(j), noRelatorio = new Set(j.debitos.filter(d => d.pa && d.pa.t === 'mes' && /^simples/.test(semAcento(d.sigla))).map(d => d.pa.k));
  const depois = ((s && s.das) || []).filter(m => !noRelatorio.has(m) && prazoPgdas(m) >= j.emitido);
  if (depois.length) linhas.unshift({ chave: 'das', orgao: 'Simples Nacional', descricao: 'Simples Nacional ref. ' + mesesPorAno(depois), valor: null, marcada: true, dica: 'Venceu depois do relatório: o valor está no PGDAS.', detalhe: '' });
  return linhas;
}

/** As que vão sozinhas: as marcadas (o caso sem nenhuma linha as recebe pelo Trazer pra lista). */
export const linhasMarcadas = s => linhasDoCaso(s).filter(l => l.marcada);

// ---------------------------------------------------------------------
// O que a tela mostra (HTML já escapado)
// ---------------------------------------------------------------------
const chip = (classe, t, titulo) => '<span class="rg-mini ' + classe + '"' + (titulo ? ' title="' + esc(titulo) + '"' : '') + '>' + esc(t) + '</span>';
const linkDoPdf = (s, rotulo, empresa) => (s.pdf ? '<a class="rg-link" href="' + esc(s.pdf) + '" target="_blank" rel="noopener noreferrer"'
  + (empresa ? ' aria-label="' + esc('Abrir o relatório de situação fiscal de ' + empresa + ' (PDF)') + '"' : '') + '>' + esc(rotulo) + '</a>' : '');
const oQueDiz = s => s.pendencias.map(p => p.orgao + ', ' + partesDoTitulo(p.titulo).titulo + partesDoTitulo(p.titulo).sistema).join(' · ');
const doDas = s => 'DAS em aberto: ' + mesesPorAno(s.das);

const TITULO_SEM_VALOR = 'O relatório não diz o valor do processo fiscal nem o da inscrição na dívida ativa';
// quanto está em aberto: o botão que abre os débitos, um por um. Sem a leitura do PDF, o traço (nunca zero)
function celulaDoValor(s) {
  const v = s.valor;
  if (!v) return '<td class="num rg-sem"><span class="rg-nada" title="' + (s.pdf ? 'O sistema ainda não leu os valores deste relatório' : 'Sem o PDF do relatório no Drive') + '">—</span></td>';
  const notas = [];
  if (v.emAberto && v.semValor) notas.push('<span title="' + TITULO_SEM_VALOR + '">+ ' + esc(itensSemValor(v.semValor)) + '</span>');
  if (v.antigo) notas.push(esc('no relatório de ' + dataBR(v.em).slice(0, 5)));
  if (v.sobras || !v.inteiro) notas.push('<span title="Uma parte do relatório o sistema não reconheceu">confira no PDF</span>');
  const rotulo = v.emAberto ? reais(v.emAberto) : v.semValor ? itensSemValor(v.semValor) : 'nada vencido';
  return '<td class="num" data-rotulo="Em aberto"><button type="button" class="rg-valor' + (v.emAberto ? '' : ' sem') + '" data-ver-debitos="' + esc(s.empresa.id) + '" title="' + esc(v.emAberto ? 'Em aberto na Receita Federal em ' + dataBR(v.em) + ', com multa e juros: ver débito por débito' : 'Ver o que o relatório diz') + '" aria-label="' + esc(rotulo + ' em aberto, ' + s.empresa.nome + ': ver débito por débito') + '">' + esc(rotulo) + '</button>'
    + (notas.length ? '<small class="rg-nota-linha">' + notas.join('; ') + '</small>' : '') + '</td>';
}

/** O que a Receita mostra hoje, na linha de um caso: quanto está em aberto (o botão abre débito por débito), o caso que
 *  diz parcelado ou regularizado com o que era dele ainda em aberto (o aviso do vigia), as pendências do relatório, o DAS
 *  em aberto, ou "sem pendências". */
export function chipsDaReceita(s) {
  if (!s || (!s.lida && !s.das.length)) return '<span title="A ponte da Receita ainda não leu o relatório desta empresa">—</span>';
  const dia = s.em ? dataBR(s.em) : '', velho = s.velho ? ' (o relatório tem mais de ' + DIAS_DO_RELATORIO + ' dias)' : '';
  const out = [], v = s.valor, segue = s.avisos.find(a => a && a.regra === 'receita_caso_aberto');
  if (v && v.emAberto && s.empresa && s.empresa.id) out.push('<button type="button" class="rg-valor rg-no-caso" data-ver-debitos="' + esc(s.empresa.id) + '" title="' + esc('Em aberto na Receita Federal em ' + dataBR(v.em) + ', com multa e juros: ver débito por débito') + '">' + esc(reais(v.emAberto)) + '</button>');
  if (segue) out.push(chip('u', 'o do caso segue em aberto', segue.titulo));
  if (s.pendencias.length) out.push(chip('p', plural(s.pendencias.length, 'pendência', 'pendências'), 'Relatório de situação fiscal de ' + dia + velho + ': ' + oQueDiz(s)));
  if (s.das.length) out.push(chip('p', 'DAS: ' + plural(s.das.length, 'mês', 'meses'), doDas(s)));
  if (!out.length) out.push(s.velho || s.naoLido ? chip('n', 'relatório a conferir', 'Sem pendências no relatório de ' + dia + velho + (s.naoLido ? '; o PDF mais novo a ponte não conseguiu ler' : ''))
    : chip('ok', 'sem pendências', 'Pelo relatório de situação fiscal de ' + dia));
  return out.join('') + (dia ? '<small class="rg-dia">' + esc('em ' + dia.slice(0, 5)) + '</small>' : '');
}

/** A linha da lista das empresas sem caso. */
export function linhaSemCaso(s, rotuloDaSituacao = () => '') {
  const e = s.empresa, dia = s.em ? dataBR(s.em) : '';
  const porque = s.avisos.filter(a => a && a.gravidade === 'alta').map(a => a.titulo).filter(Boolean).join(' · ');
  const notas = [];
  if (s.soDeclaracao) notas.push('não é débito: confira antes de abrir o caso');
  if (s.velho) notas.push('o relatório tem mais de ' + DIAS_DO_RELATORIO + ' dias');
  if (s.naoLido) notas.push('o relatório mais novo a ponte não conseguiu ler: abra o PDF');
  return '<tr data-emp="' + esc(e.id) + '">'
    + '<td><a class="rg-emp" href="clientes/editar.html?id=' + encodeURIComponent(e.id) + '" title="Abrir a ficha da empresa">' + esc(e.nome) + '</a>'
    + (e.regime ? '<small class="rg-dia">' + esc(e.regime) + '</small>' : '')
    + (s.antes ? '<br><button type="button" class="rg-antes" data-ver-caso="' + esc(s.antes.id) + '">' + esc('já teve caso: ' + rotuloDaSituacao(s.antes.status) + (s.antes.campanha ? ' (' + s.antes.campanha + ')' : '')) + '</button>' : '') + '</td>'
    + '<td>' + (s.urgente ? chip('u', 'urgente', porque) : '') + (s.pendencias.length ? '<span title="' + esc(oQueDiz(s)) + '">' + esc(maiuscula(resumoDasPendencias(s))) + '</span>' : s.lida ? 'Sem pendências no relatório' : '—')
    + (notas.length ? '<small class="rg-nota-linha">' + esc(maiuscula(notas.join('; '))) + '</small>' : '') + '</td>'
    + celulaDoValor(s)
    + (s.das.length ? '<td data-rotulo="DAS em aberto"><span class="rg-das">' + esc(plural(s.das.length, 'mês', 'meses')) + '</span><small class="rg-nota-linha">' + esc(mesesPorAno(s.das)) + '</small></td>'
      : '<td class="rg-sem"><span class="rg-nada">—</span></td>')
    + (s.pdf || dia ? '<td class="rg-rel" data-rotulo="Relatório">' + (s.pdf ? linkDoPdf(s, (dia ? dia.slice(0, 5) : 'PDF') + ' (PDF)', e.nome) : esc(dia.slice(0, 5))) + '</td>'
      : '<td class="rg-rel rg-sem"><span class="rg-nada">—</span></td>')
    + '<td class="rg-acao"><button type="button" class="btn btn-ghost btn-sm" data-abrir-caso="' + esc(e.id) + '" aria-label="' + esc('Abrir caso de ' + e.nome) + '">Abrir caso</button></td></tr>';
}

/** A faixa "Na Receita" da ficha do caso; '' quando a ponte ainda não leu nada da empresa. `semLinhas`: o caso ainda não
 *  tem nenhum débito na lista, e o botão põe os da Receita (com a lista já feita pela equipe, eles repetiriam o que está
 *  lá com outras palavras). */
export function faixaDaFicha(s, semLinhas = false) {
  if (!s || (!s.lida && !s.das.length)) return '';
  const partes = [];
  if (s.lida) partes.push(s.pendencias.length ? plural(s.pendencias.length, 'pendência', 'pendências') + ' (' + oQueDiz(s) + ')' : 'sem pendências');
  if (s.valor) partes.push(fraseDoValor(s.valor));
  if (s.das.length) partes.push(doDas(s));
  const onde = s.empresa && s.empresa.id ? '<a class="rg-link" href="integracao-receita.html?empresa=' + encodeURIComponent(s.empresa.id) + '">Ver em Integrações › Receita</a>' : '';
  return '<div class="rg-rec-txt"><b>' + esc('Na Receita' + (s.em ? ', pelo relatório de ' + dataBR(s.em) : '') + ':') + '</b> ' + esc(partes.join('. ')) + '.'
    + (s.velho ? ' ' + esc('O relatório tem mais de ' + DIAS_DO_RELATORIO + ' dias.') : '') + (s.naoLido ? ' ' + esc('O relatório mais novo a ponte não conseguiu ler: abra o PDF.') : '') + '</div>'
    + '<div class="rg-rec-acoes">' + (s.valor ? '<button type="button" class="rg-valor" data-ver-debitos="' + esc(s.empresa.id) + '">Ver débito por débito</button>' : '') + linkDoPdf(s, 'Abrir o relatório (PDF)') + onde
    + (semLinhas && linhasMarcadas(s).length ? '<button type="button" class="rg-add" id="fiTrazer">+ trazer pra lista de débitos</button>' : '') + '</div>';
}

/** As linhas da Receita na janela do caso novo, cada uma com a caixa; '' sem nenhuma. */
export function escolhaDasLinhas(s) {
  const linhas = linhasDoCaso(s);
  if (!linhas.length) return '';
  return linhas.map((l, i) => '<label class="rg-escolha"><input type="checkbox" data-linha="' + i + '"' + (l.marcada ? ' checked' : '') + '>'
    + '<span><b>' + esc(l.orgao) + '</b> · ' + esc(l.descricao) + (l.dica ? '<small>' + esc(l.dica) + '</small>' : '') + '</span></label>').join('')
    + '<p class="rg-escolha-nota">' + (s.em ? esc('Do relatório de situação fiscal de ' + dataBR(s.em)) + (s.das.length ? ' e da consulta do PGDAS' : '') : 'Da consulta do PGDAS') + '. '
    + 'O valor de cada linha entra “a apurar”.' + (s.pdf ? ' ' + linkDoPdf(s, 'Abrir o relatório (PDF)') : '') + '</p>';
}

// ---------------------------------------------------------------------
// A leitura
// ---------------------------------------------------------------------
const REGRAS_DO_VIGIA = ['receita_pendencia', 'receita_pendencia_dp', 'receita_das_nao_pago', 'receita_caso_aberto'];
const DIAS_DOS_VALORES = 100;   // os últimos três relatórios: o mais novo é o que vale
const COLS_DEBITOS = 'cliente_id, relatorio_em, situacao, em_aberto, vencidos, parcelas, a_vencer, sem_valor, sobras, inteiro';
const COLS_RECEITA = 'cliente_id, pendencias, situacao_fiscal_em, situacao_fiscal_pdf_em, situacao_fiscal_pdf_url, pgdas_em, pagamentos_ate';

/** O que a Receita mostra das empresas de hoje da carteira e das dos casos (`extras`, os ids das que já saíram dela):
 *  { carteira: [situação…], por: Map(id → situação) }. Qualquer leitura que falha rejeita: a tela avisa (regra 2f). */
export async function carregarSituacoes(supabase, hoje, extras = []) {
  const empresas = await carregarCarteira(supabase, hoje);
  const ids = [...new Set([...empresas.map(e => e.id), ...extras.filter(Boolean)])];
  const [receitas, pgdas, avisos, debitos] = await Promise.all([
    lerPorClientes(supabase, 'receita_empresas', COLS_RECEITA, ids, ['cliente_id']),
    lerPorClientes(supabase, 'receita_pgdas', 'cliente_id, competencia, transmitida_em, das_pago', ids, ['cliente_id', 'competencia'], q => q.eq('das_pago', false)),
    lerPorClientes(supabase, 'vigia_achados', 'id, cliente_id, regra, titulo, gravidade', ids, ['id'], q => q.eq('situacao', 'aberto').in('regra', REGRAS_DO_VIGIA)),
    lerPorClientes(supabase, 'receita_debitos', COLS_DEBITOS, ids, ['cliente_id', 'relatorio_em'], q => q.gte('relatorio_em', somaDias(hoje, -DIAS_DOS_VALORES))),
  ]);
  // as guias pagas, com as partes (a guia de vários meses diz cada um), só de quem a Receita mostra com DAS sem pagar
  const devem = comDasSemPagar(pgdas);
  const guias = devem.length ? await lerPorClientes(supabase, 'receita_pagamentos', 'cliente_id, numero_documento, tipo_codigo, periodo_apuracao, vencimento, referencia, partes',
    devem, ['cliente_id', 'numero_documento'], q => q.eq('tipo_codigo', '9')) : [];
  const juntaPor = linhas => { const m = new Map(); for (const l of linhas) { if (!m.has(l.cliente_id)) m.set(l.cliente_id, []); m.get(l.cliente_id).push(l); } return m; };
  const rec = new Map(receitas.map(r => [r.cliente_id, r])), pg = juntaPor(pgdas), gu = juntaPor(guias), av = juntaPor(avisos), de = juntaPor(debitos), emp = new Map(empresas.map(e => [e.id, e]));
  const por = new Map(ids.map(id => [id, situacaoDaEmpresa({ empresa: emp.get(id) || { id, nome: '' }, receita: rec.get(id) || null, pgdas: pg.get(id) || [], guias: gu.get(id) || [], avisos: av.get(id) || [], debitos: de.get(id) || [] }, hoje)]));
  return { carteira: empresas.map(e => por.get(e.id)), por };
}

/** A leitura inteira do relatório mais novo de uma empresa: { em, dados }, ou null sem nenhuma. A leitura que falha rejeita. */
export async function carregarDebitos(supabase, clienteId) {
  const { data, error } = await supabase.from('receita_debitos').select('relatorio_em, dados').eq('cliente_id', clienteId).eq('situacao', 'ok').order('relatorio_em', { ascending: false }).limit(1);
  if (error) throw error;
  const l = (data || [])[0];
  return l && l.dados ? { em: dia10(l.relatorio_em), dados: l.dados } : null;
}
