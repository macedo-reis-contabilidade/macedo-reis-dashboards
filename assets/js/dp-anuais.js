// ============================================================
// MACEDO & REIS — O 13º salário e as férias do DP (15/12/2026, pedido do Samuel: "crie um módulo de 13° e outro de
// férias dentro do DP, que serão usados tanto para trazer informações das empresas (através da dominio) quanto para
// fazermos cadastros e recibos dos frios quando necessário"). As regras, sem banco e sem tela: a tela é a de
// assets/js/dp-anuais-tela.js (as páginas dp-decimo-terceiro.html e dp-ferias.html) e os testes estão em
// tests/dp-anuais.test.mjs. As contas dos recibos dos frios são as da Folha de pagamento (assets/js/folha-recibos.js).
//
// De onde vem cada coisa:
//   - as tarefas do DP com o check da Agenda: a "1ª parcela" (novembro) e a "2ª parcela e INSS" (dezembro) do 13º, e as
//     "Férias de fim de ano" (dezembro); os itens da lista na descrição (☐/☑, assets/js/checklist.js) dizem o que falta;
//   - o Domínio, pela ponte: os funcionários e o 13º calculado em dezembro (dominio_mensal) e os prazos das férias
//     (dominio_dp_prazos, a foto do dia: as vencidas, as que vencem em 30 e em 60 dias e as marcadas);
//   - os frios (folha_funcionarios e folha_recibos): quem trabalhou no ano e os recibos de 13º e de férias.
// Nada aqui grava: a tela grava os recibos do 13º em lote, e o check das tarefas é na Agenda.
// ============================================================
import { isoValida, somaDias, diasEntre, diaUtil } from './rescisao-datas.js';
import { itensDoChecklist } from './checklist.js';
import { avos13, inicioAquisitivo, avosFerias, somaMeses, linhasIniciais, calcularRecibo, itensParaGravar, jaPago,
  problemaDoRecibo, grauInsalubridade, centavos, primeiroDia, ultimoDia, tipoDoRecibo, PARCELA_UNICA } from './folha-recibos.js';

export const semAcento = t => String(t == null ? '' : t).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const plural = (n, um, varios) => n + ' ' + (n === 1 ? um : varios);

// ---------- as datas ----------
export const fmtDia = iso => (isoValida(iso) ? iso.split('-').reverse().join('/') : '');
export const fmtDiaCurto = iso => (isoValida(iso) ? iso.slice(8, 10) + '/' + iso.slice(5, 7) : '');
const SEMANA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
export const diaDaSemana = iso => (isoValida(iso) ? SEMANA[new Date(iso + 'T12:00:00Z').getUTCDay()] : '');
// o dia em Brasília de um instante gravado pelo banco ("2026-12-15T01:30:00+00:00" → "2026-12-14")
export function diaEmBrasilia(ts) {
  if (!ts) return null;
  const s = String(ts);
  if (isoValida(s)) return s;
  const d = new Date(s);
  if (isNaN(d)) return null;
  return d.toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
}
// o prazo que cai em sábado, domingo ou feriado volta pro dia útil anterior (os feriados de rescisao-datas.js)
export function diaUtilAteOuAntes(iso) {
  if (!isoValida(iso)) return null;
  let d = iso;
  for (let i = 0; i < 15 && !diaUtil(d); i++) d = somaDias(d, -1);
  return d;
}
// "hoje", "amanhã", "em 3 dias", "há 2 dias"
export function quandoTexto(hoje, iso) {
  if (!isoValida(hoje) || !isoValida(iso)) return '';
  const d = diasEntre(hoje, iso);
  if (d === 0) return 'hoje';
  if (d === 1) return 'amanhã';
  if (d === -1) return 'ontem';
  return d > 0 ? 'em ' + d + ' dias' : 'há ' + -d + ' dias';
}

// ---------- a descrição das tarefas ----------
// as linhas de texto (as observações) e os itens da lista (☐/☑), cada item com o rótulo e a nota que vem depois do " · "
// ("☑ 2ª parcela · 14/12/2026" → rótulo "2ª parcela", nota "14/12/2026")
export function partesDaDescricao(descricao) {
  const texto = String(descricao == null ? '' : descricao);
  const itens = itensDoChecklist(texto).map(i => {
    const k = i.texto.indexOf(' · ');
    return { ...i, rotulo: k >= 0 ? i.texto.slice(0, k).trim() : i.texto, nota: k >= 0 ? i.texto.slice(k + 3).trim() : '' };
  });
  const deItem = new Set(itens.map(i => i.linha));
  const notas = texto.split('\n').filter((l, n) => !deItem.has(n) && !/^\s*[☐☑]/.test(l)).map(l => l.trim()).filter(Boolean);
  return { notas, itens };
}
// a parte de uma tarefa (a 2ª parcela, o INSS): o item da lista cujo rótulo bate; a tarefa concluída vale como feita
export function parteDaTarefa(t, rx) {
  if (!t) return null;
  const { itens } = partesDaDescricao(t.descricao);
  const item = rx ? itens.find(i => rx.test(i.rotulo)) : null;
  if (t.status === 'concluida') {
    const dia = diaEmBrasilia(t.concluida_em);
    return { feito: true, nota: (item && item.nota) || (dia ? 'tarefa concluída em ' + fmtDia(dia) : 'tarefa concluída'), tarefa: t };
  }
  if (item) return { feito: item.feito, nota: item.nota, tarefa: t };
  return { feito: false, nota: '', semLista: !itens.length, tarefa: t };
}
// a parte que nem toda tarefa tem (o INSS): com a lista na descrição e sem o item, a tarefa não cuida dela
export function parteOpcional(t, rx) {
  if (!t) return null;
  const { itens } = partesDaDescricao(t.descricao);
  if (itens.length && !itens.some(i => rx.test(i.rotulo))) return null;
  return parteDaTarefa(t, rx);
}
// a lista inteira marcada e a tarefa ainda aberta na Agenda (falta concluir lá)
export function tudoMarcadoSemConcluir(t) {
  if (!t || t.status === 'concluida') return false;
  const { itens } = partesDaDescricao(t.descricao);
  return itens.length > 0 && itens.every(i => i.feito);
}

// ============================================================
// O 13º SALÁRIO
// ============================================================
// os prazos de um ano: a 1ª parcela até 30/11 e a 2ª até 20/12 (Lei 4.749/1965, arts. 2º e 1º); o INSS do 13º até 20/12
// (Lei 8.620/1993, art. 7º); o FGTS da 2ª parcela na guia de dezembro do FGTS Digital, até 20/01 (Lei 8.036/1990, art. 15).
// O dia que não é útil volta pro útil anterior.
export function prazosDoDecimo(ano) {
  const a = Number(ano);
  return { primeira: diaUtilAteOuAntes(a + '-11-30'), segunda: diaUtilAteOuAntes(a + '-12-20'), inss: diaUtilAteOuAntes(a + '-12-20'),
    fgts: diaUtilAteOuAntes((a + 1) + '-01-20') };
}
// o ano que a tela abre: o de hoje; em janeiro, ainda o de antes (o FGTS da 2ª parcela vence em 20/01)
export const anoDoDecimo = hoje => { const a = Number(String(hoje).slice(0, 4)); return String(hoje).slice(5, 7) === '01' ? a - 1 : a; };

const RX_13 = /\b13\s*[°º]|d[ée]cimo[\s-]+terceiro/i;
export const RX_PRIMEIRA = /\b1\s*[°ºªa]?\s*parcela|primeira\s+parcela/i;
export const RX_SEGUNDA = /\b2\s*[°ºªa]?\s*parcela|segunda\s+parcela|parcela\s+[úu]nica/i;
export const RX_INSS = /\binss\b/i;
// qual tarefa do 13º é: a 1ª parcela, a 2ª (com o INSS), outra sobre o 13º (o recibo, a conferência) ou nenhuma
export function tipoDaTarefaDecimo(titulo) {
  const t = String(titulo || '');
  if (!RX_13.test(t)) return null;
  if (RX_SEGUNDA.test(t)) return 'segunda';
  if (RX_PRIMEIRA.test(t)) return 'primeira';
  return 'outra';
}
// o ano do 13º de uma tarefa: o da competência; sem ela, o do prazo (o prazo em janeiro ainda é do ano de antes)
export function anoDaTarefa(t) {
  const c = String((t && t.competencia) || '');
  if (/^\d{4}-\d{2}$/.test(c)) return Number(c.slice(0, 4));
  const p = String((t && t.prazo) || '');
  if (!isoValida(p)) return null;
  return p.slice(5, 7) === '01' ? Number(p.slice(0, 4)) - 1 : Number(p.slice(0, 4));
}
// das tarefas repetidas da mesma empresa, a que vale: a aberta antes da concluída, e a de prazo mais novo
const melhorTarefa = lista => [...lista].sort((a, b) => ((a.status === 'concluida') - (b.status === 'concluida')) || String(b.prazo || '').localeCompare(String(a.prazo || '')))[0] || null;

// ---------- o Domínio ----------
// os números de dominio_mensal por empresa e mês: dois códigos do Domínio na mesma empresa, o maior de cada número (a regra
// do sistema); o número que o Domínio não disse fica de fora (nunca vira zero)
export function dominioPorCliente(linhas, campos) {
  const out = new Map();
  for (const l of linhas || []) {
    if (!l || !l.cliente_id || !l.competencia) continue;
    if (!out.has(l.cliente_id)) out.set(l.cliente_id, new Map());
    const porMes = out.get(l.cliente_id);
    if (!porMes.has(l.competencia)) porMes.set(l.competencia, {});
    const m = porMes.get(l.competencia);
    for (const c of campos) {
      const v = l[c];
      if (v == null || v === '' || !isFinite(Number(v))) continue;
      m[c] = m[c] == null ? Number(v) : Math.max(m[c], Number(v));
    }
  }
  return out;
}

// ---------- os frios ----------
// quem trabalhou em algum dia do ano
export const doAno = (f, ano) => !(isoValida(f.admissao) && f.admissao > ano + '-12-31') && !(isoValida(f.saida) && f.saida < ano + '-01-01');
const recibosDo = (recibos, fid, tipo, ano) => (recibos || []).filter(r => r.funcionario_id === fid && r.tipo === tipo && String(r.competencia || '').slice(0, 4) === String(ano))
  .sort((a, b) => String(b.competencia).localeCompare(String(a.competencia)) || String(b.criado_em || '').localeCompare(String(a.criado_em || '')));
// os meses de 13º do frio no ano, pela admissão do cadastro (até a saída, se saiu no ano)
export function mesesDeDecimo(f, ano) {
  const fim = isoValida(f.saida) && f.saida < ano + '-12-31' ? f.saida : ano + '-12-31';
  return avos13(f.admissao, fim);
}
// o 13º de um frio no ano: pago (a 2ª parcela ou a parcela única), só a 1ª parcela, pago na rescisão, saiu (vai na rescisão)
// ou falta
export function decimoDoFrio(f, recibos, ano) {
  const r2 = recibosDo(recibos, f.id, 'decimo2', ano)[0] || null;
  const r1 = recibosDo(recibos, f.id, 'decimo1', ano)[0] || null;
  const rr = recibosDo(recibos, f.id, 'rescisao', ano)[0] || null;
  const saiuAntes = isoValida(f.saida) && f.saida < ano + '-12-01' && f.saida >= ano + '-01-01';
  const estado = r2 ? 'pago' : rr ? 'rescisao' : saiuAntes ? 'saiu' : r1 ? 'primeira' : 'falta';
  return { f, estado, r1, r2, rr, meses: mesesDeDecimo(f, ano), unica: !!(r2 && tipoDoRecibo(r2) === PARCELA_UNICA) };
}
export const DECIMO_DO_FRIO = {
  pago: '13º pago', primeira: 'só a 1ª parcela', rescisao: 'pago na rescisão', saiu: 'saiu: vai na rescisão', falta: 'falta o recibo',
};

// ---------- os recibos do 13º em lote (os frios de uma empresa) ----------
// parcela: 'primeira' (o recibo da 1ª parcela, competência de novembro) ou 'segunda' (a 2ª parcela, ou a parcela única
// sem a 1ª, competência de dezembro). Cada funcionário que trabalhou no ano vem com os meses pela admissão do cadastro
// (a admissão do cadastro pode ser o dia em que ele entrou no sistema, não o do começo do trabalho: a tela pede pra
// conferir) e com o que impede o recibo (já tem; saiu antes do mês; entrou depois).
export function loteDoDecimo({ funcs, recibos, ano, parcela = 'segunda' }) {
  const tipo = parcela === 'primeira' ? 'decimo1' : 'decimo2';
  const comp = ano + (parcela === 'primeira' ? '-11' : '-12');
  const out = [];
  for (const f of (funcs || []).filter(x => doAno(x, ano)).sort((a, b) => String(a.nome || '').localeCompare(String(b.nome || ''), 'pt-BR'))) {
    if (isoValida(f.admissao) && f.admissao > ultimoDia(comp)) continue;   // entrou depois do mês do recibo
    const ja = recibosDo(recibos, f.id, tipo, ano)[0] || null;
    const segundaJa = parcela === 'primeira' ? recibosDo(recibos, f.id, 'decimo2', ano)[0] || null : null;
    const saiu = isoValida(f.saida) && f.saida < primeiroDia(comp);
    const pago = jaPago(recibos, f.id, comp);
    const linhas = linhasIniciais(tipo, f, comp, pago);
    const ev = tipo === 'decimo1' ? 'decimo1' : 'decimo';
    const l = linhas.find(x => x.ev === ev);
    const motivo = ja ? 'ja' : segundaJa ? 'segunda' : saiu ? 'saiu' : null;
    out.push({ f, tipo, comp, linhas, meses: l && l.q != null ? l.q : null, semAdmissao: !isoValida(f.admissao), pago: pago.decimoPago || 0,
      ja: ja || segundaJa, motivo, podeFazer: !motivo });
  }
  return out;
}
// os meses digitados: um número inteiro de 1 a 12 (vazio → null, o resto → NaN)
export function lerMeses(txt) {
  const s = String(txt == null ? '' : txt).trim();
  if (!s) return null;
  return /^\d{1,2}$/.test(s) && Number(s) >= 1 && Number(s) <= 12 ? Number(s) : NaN;
}
// a conta do recibo de um item do lote com os meses escolhidos (a do editor da Folha de pagamento)
export function contaDoLote(item, { meses, arredondar = true } = {}) {
  const f = item.f;
  const ev = item.tipo === 'decimo1' ? 'decimo1' : 'decimo';
  const itens = item.linhas.map(l => ({ ev: l.ev, q: l.ev === ev ? meses : l.q, desc: null }));
  const r = { tipo: item.tipo, tipo_valor: f.tipo_valor, valor: Number(f.valor) || 0, horas_semana: Number(f.horas_semana) || 44,
    insalubridade: grauInsalubridade(f.insalubridade), competencia: item.comp, itens, arredondar };
  const calc = calcularRecibo(r);
  const problema = meses == null || Number.isNaN(meses) ? { texto: 'Os meses vão de 1 a 12.' } : problemaDoRecibo(r, calc);
  return { r, calc, problema };
}
// a linha que vai pra folha_recibos (o mesmo formato do editor da Folha de pagamento)
export function linhaParaGravar(item, conta, { clienteId, pagamento = null, observacao = null } = {}) {
  const f = item.f, c = conta.calc;
  return { cliente_id: clienteId, funcionario_id: f.id, nome: f.nome, tipo: item.tipo, competencia: item.comp, periodo_de: null, periodo_ate: null,
    tipo_valor: f.tipo_valor, valor: Number(f.valor) || 0, horas_semana: Number(f.horas_semana) || 44, insalubridade: grauInsalubridade(f.insalubridade),
    itens: itensParaGravar(c), arredondar: conta.r.arredondar !== false, arredondamento: c.arredondamento / 100, total: c.total / 100,
    pagamento: isoValida(pagamento) ? pagamento : null, observacao };
}

// ---------- as empresas ----------
// Uma linha por empresa: a da carteira com funcionário no Domínio (novembro ou dezembro), a que tem tarefa do 13º no ano
// e a que tem frio no ano; a tarefa do 13º sem empresa vira uma linha só dela (pra vincular a empresa na tarefa).
export function empresasDoDecimo({ clientes = [], naCarteira = new Set(), tarefas = [], dominio = new Map(), funcs = [], recibos = [], ano }) {
  const porId = new Map(clientes.map(c => [c.id, c]));
  const tar = new Map(), semEmpresa = [];
  for (const t of tarefas) {
    const tipo = tipoDaTarefaDecimo(t.titulo);
    if (!tipo || anoDaTarefa(t) !== Number(ano)) continue;
    if (!t.cliente_id) { if (tipo !== 'outra') semEmpresa.push({ t, tipo }); continue; }
    if (!tar.has(t.cliente_id)) tar.set(t.cliente_id, { primeira: [], segunda: [], outra: [] });
    tar.get(t.cliente_id)[tipo].push(t);
  }
  const friosPor = new Map();
  for (const f of funcs) if (doAno(f, ano)) { if (!friosPor.has(f.cliente_id)) friosPor.set(f.cliente_id, []); friosPor.get(f.cliente_id).push(f); }
  const dez = ano + '-12', nov = ano + '-11';
  const ids = new Set([...tar.keys(), ...friosPor.keys()]);
  // (dezembro em fechamento: vale o maior entre ele e novembro, pra empresa entrar na lista)
  const funDe = porMes => Math.max((porMes.get(dez) || {}).funcionarios_ativos ?? 0, (porMes.get(nov) || {}).funcionarios_ativos ?? 0);
  for (const [id, porMes] of dominio) if (naCarteira.has(id) && funDe(porMes) > 0) ids.add(id);
  const linhas = [];
  for (const id of ids) {
    const c = porId.get(id) || null;
    const t = tar.get(id) || { primeira: [], segunda: [], outra: [] };
    const tP = melhorTarefa(t.primeira), tS = melhorTarefa(t.segunda);
    const porMes = dominio.get(id) || new Map();
    const d = porMes.get(dez) || {}, n = porMes.get(nov) || {};
    const dom = { funcionarios: d.funcionarios_ativos ?? n.funcionarios_ativos ?? null, mes: d.funcionarios_ativos != null ? dez : n.funcionarios_ativos != null ? nov : null,
      decimo: d.decimo_terceiro ?? null, lido: porMes.size > 0 };
    const frios = (friosPor.get(id) || []).sort((a, b) => String(a.nome || '').localeCompare(String(b.nome || ''), 'pt-BR')).map(f => decimoDoFrio(f, recibos, ano));
    // sem a lista na descrição, a tarefa inteira é a 2ª parcela e o INSS juntos
    const segunda = parteDaTarefa(tS, RX_SEGUNDA), inss = parteOpcional(tS, RX_INSS);
    linhas.push({
      id, cliente: c, naCarteira: naCarteira.has(id), semEmpresa: false,
      primeira: parteDaTarefa(tP, null), segunda, inss, tarefa: tS || tP || null, semConcluir: tudoMarcadoSemConcluir(tS),
      outras: t.outra.filter(x => x.status !== 'concluida'),
      dom, frios, friosSemRecibo: frios.filter(x => x.estado === 'falta' || x.estado === 'primeira').length,
      calculadoSemCheck: !!(dom.decimo > 0 && segunda && !segunda.feito),
      semTarefa: !tS && funDe(porMes) > 0,
    });
  }
  for (const { t, tipo } of semEmpresa) {
    linhas.push({ id: 'tarefa:' + t.id, cliente: null, naCarteira: false, semEmpresa: true, primeira: tipo === 'primeira' ? parteDaTarefa(t, null) : null,
      segunda: tipo === 'segunda' ? parteDaTarefa(t, RX_SEGUNDA) : null, inss: tipo === 'segunda' ? parteOpcional(t, RX_INSS) : null, tarefa: t,
      semConcluir: tudoMarcadoSemConcluir(t), outras: [], dom: { funcionarios: null, mes: null, decimo: null, lido: false },
      frios: [], friosSemRecibo: 0, calculadoSemCheck: false, semTarefa: false });
  }
  return linhas.sort(ordemDasEmpresas);
}
export const nomeDaEmpresa = c => (c ? String(c.nome_fantasia || c.nome_principal || '').trim() || 'Empresa sem nome' : 'Sem empresa vinculada');
// a tarefa sem empresa em cima; o resto pelo nome
function ordemDasEmpresas(a, b) {
  return (b.semEmpresa - a.semEmpresa) || semAcento(nomeDaEmpresa(a.cliente)).localeCompare(semAcento(nomeDaEmpresa(b.cliente)), 'pt-BR');
}
const aberta = p => !!(p && !p.feito);
export const FOCOS_DECIMO = [
  { id: 'falta', rotulo: 'Falta a 2ª parcela ou o INSS', teste: e => aberta(e.segunda) || aberta(e.inss) },
  { id: 'calculado', rotulo: 'O Domínio já calculou, falta o check', aviso: true, teste: e => e.calculadoSemCheck },
  { id: 'emdia', rotulo: 'Em dia', teste: e => !!(e.segunda && e.segunda.feito && (!e.inss || e.inss.feito)) },
  { id: 'frios', rotulo: 'Com frios', teste: e => e.frios.length > 0 },
  { id: 'todas', rotulo: 'Todas', teste: () => true },
];
// os que só o "Por onde começar" abre (não têm cartão)
export const FOCOS_EXTRAS_DECIMO = [
  { id: 'semtarefa', rotulo: 'Com funcionário no Domínio e sem a tarefa do 13º', teste: e => e.semTarefa },
  { id: 'semempresa', rotulo: 'Tarefas do 13º sem empresa', teste: e => e.semEmpresa },
  { id: 'friosfalta', rotulo: 'Frios sem o recibo do 13º', teste: e => e.friosSemRecibo > 0 },
];
export const contarFocos = (lista, focos) => Object.fromEntries(focos.map(f => [f.id, lista.filter(f.teste).length]));
// a busca: o nome, o fantasia, o CNPJ e os nomes dos frios; sem acento, todas as palavras
export function filtrarEmpresas(lista, foco, busca, focos) {
  const f = focos.find(x => x.id === foco) || focos.find(x => x.id === 'todas') || { teste: () => true };
  const palavras = semAcento(busca).split(/\s+/).filter(Boolean);
  const dig = String(busca || '').replace(/\D/g, '');
  return lista.filter(f.teste).filter(e => {
    if (!palavras.length) return true;
    const c = e.cliente || {};
    const alvo = semAcento([c.nome_principal, c.nome_fantasia, ...(e.frios || []).map(x => (x.f || x).nome), e.tarefa && !e.cliente ? e.tarefa.descricao : ''].join(' '));
    const docOk = dig.length >= 3 && String(c.documento || '').replace(/\D/g, '').includes(dig);
    return docOk || palavras.every(p => alvo.includes(p));
  });
}
// o "Por onde começar" do 13º: o que fazer primeiro, cada linha com o foco que mostra as empresas
export function guiaDoDecimo(lista, { ano, hoje }) {
  const pz = prazosDoDecimo(ano);
  const n = id => lista.filter((FOCOS_DECIMO.find(f => f.id === id) || FOCOS_EXTRAS_DECIMO.find(f => f.id === id)).teste).length;
  const out = [];
  const sem = n('semempresa');
  if (sem) out.push({ foco: 'semempresa', aviso: true, texto: plural(sem, 'tarefa do 13º está', 'tarefas do 13º estão') + ' sem a empresa: abra e vincule a empresa na tarefa.' });
  const calc = n('calculado');
  if (calc) out.push({ foco: 'calculado', aviso: true, texto: plural(calc, 'empresa tem', 'empresas têm') + ' o 13º calculado no Domínio em dezembro e a 2ª parcela sem o check: confira e marque na Agenda.' });
  const seg = lista.filter(e => aberta(e.segunda)).length, ins = lista.filter(e => aberta(e.inss)).length;
  if (seg || ins) {
    const prazo = pz.segunda && hoje <= pz.segunda ? ', até ' + fmtDia(pz.segunda) + ' (' + diaDaSemana(pz.segunda) + ', ' + quandoTexto(hoje, pz.segunda) + ')' : '';
    out.push({ foco: 'falta', texto: [seg ? plural(seg, 'empresa com a 2ª parcela', 'empresas com a 2ª parcela') + ' por fazer' : '', ins ? plural(ins, 'com o INSS do 13º', 'com o INSS do 13º') + ' por fazer' : ''].filter(Boolean).join(' e ') + prazo + '.' });
  }
  const st = n('semtarefa');
  if (st) out.push({ foco: 'semtarefa', texto: plural(st, 'empresa tem', 'empresas têm') + ' funcionário no Domínio e não tem a tarefa do 13º de ' + ano + ': confira se a folha é do escritório.' });
  const fr = lista.reduce((s, e) => s + e.friosSemRecibo, 0);
  if (fr) out.push({ foco: 'friosfalta', texto: plural(fr, 'funcionário', 'funcionários') + ' dos frios sem o recibo do 13º, em ' + plural(n('friosfalta'), 'empresa', 'empresas') + ': os recibos saem em "Recibos do 13º".' });
  if (!out.length) out.push({ foco: 'todas', ok: true, texto: lista.length ? 'Tudo em dia: as tarefas do 13º de ' + ano + ' estão com o check.' : 'Nenhuma empresa com o 13º de ' + ano + ' por aqui ainda.' });
  return out;
}

// ============================================================
// AS FÉRIAS
// ============================================================
export const ehFimDeAno = titulo => /f[ée]rias\s+de\s+fim\s+de\s+ano/i.test(String(titulo || ''));
export const ehSobreFerias = titulo => /f[ée]rias/i.test(String(titulo || ''));
// a temporada das férias de fim de ano: a de dezembro do ano (de julho em diante) ou a do ano passado (até junho)
export function temporadaDoFimDeAno(hoje) {
  const a = Number(String(hoje).slice(0, 4)), m = Number(String(hoje).slice(5, 7));
  const ano = m >= 7 ? a : a - 1;
  return { ano, de: ano + '-11-01', ate: (ano + 1) + '-01-31' };
}
// "De 16/12/2026 a 04/01/2027, volta em 05/01/2027" → o começo e o fim das férias
export function periodoDoTexto(texto) {
  const m = /\bde\s+(\d{2})\/(\d{2})\/(\d{4})\s+a\s+(\d{2})\/(\d{2})\/(\d{4})/i.exec(String(texto || ''));
  if (!m) return null;
  const inicio = m[3] + '-' + m[2] + '-' + m[1], fim = m[6] + '-' + m[5] + '-' + m[4];
  return isoValida(inicio) && isoValida(fim) && fim >= inicio ? { inicio, fim } : null;
}
// o pagamento das férias: até 2 dias antes do início (CLT, art. 145), no dia útil
export const pagamentoDasFerias = inicio => (isoValida(inicio) ? diaUtilAteOuAntes(somaDias(inicio, -2)) : null);
// a tarefa das férias de fim de ano: confirmar com a empresa (de quem, de quando a quando), calcular e enviar; o período
// escrito na descrição dá o pagamento
export function fimDeAnoDaTarefa(t, hoje) {
  const { notas, itens } = partesDaDescricao(t.descricao);
  const confirmar = itens.find(i => /^confirmar/i.test(i.rotulo)) || null;
  const calcular = itens.find(i => /^(calcular|enviar|pagar)/i.test(i.rotulo)) || null;
  const concluida = t.status === 'concluida';
  const per = periodoDoTexto(notas.join(' '));
  const pagarAte = per ? pagamentoDasFerias(per.inicio) : null;
  // sem a lista, a tarefa inteira fica "a calcular"; com tudo marcado e a tarefa aberta, feita (falta concluir na Agenda)
  const estado = concluida ? 'feita' : !itens.length ? 'calcular' : confirmar && !confirmar.feito ? 'confirmar'
    : calcular && !calcular.feito ? 'calcular' : itens.every(i => i.feito) ? 'feita' : 'calcular';
  let atraso = null;
  if (estado !== 'feita' && pagarAte && isoValida(hoje)) {
    const d = diasEntre(hoje, pagarAte);
    atraso = d < 0 ? 'atrasado' : d === 0 ? 'hoje' : d <= 3 ? 'perto' : null;
  }
  return { tarefa: t, notas, confirmar, calcular, estado, inicio: per ? per.inicio : null, fim: per ? per.fim : null, pagarAte, atraso,
    concluidaEm: concluida ? diaEmBrasilia(t.concluida_em) : null, semConcluir: !concluida && estado === 'feita' };
}
export const ESTADO_FIM_DE_ANO = { feita: 'feita', confirmar: 'a confirmar com a empresa', calcular: 'a calcular e enviar' };

// os prazos das férias no Domínio (dominio_dp_prazos, bloco ferias), por empresa: o maior de cada número e o limite mais
// cedo (a regra do vigia, vigia_regras_dp_prazos)
export function prazosDeFerias(linhas) {
  const out = new Map();
  for (const l of linhas || []) {
    if (!l || !l.cliente_id || (l.bloco && l.bloco !== 'ferias')) continue;
    const p = out.get(l.cliente_id) || { vencidas: 0, v30: 0, v60: 0, marcadas: 0, limite: null, dadosAte: null };
    p.vencidas = Math.max(p.vencidas, Number(l.ferias_vencidas) || 0);
    p.v30 = Math.max(p.v30, Number(l.ferias_vencem_30) || 0);
    p.v60 = Math.max(p.v60, Number(l.ferias_vencem_60) || 0);
    p.marcadas = Math.max(p.marcadas, Number(l.ferias_marcadas_60) || 0);
    if (isoValida(l.ferias_proximo_limite) && (!p.limite || l.ferias_proximo_limite < p.limite)) p.limite = l.ferias_proximo_limite;
    if (isoValida(l.dados_ate) && (!p.dadosAte || l.dados_ate > p.dadosAte)) p.dadosAte = l.dados_ate;
    out.set(l.cliente_id, p);
  }
  return out;
}
// as frases dos prazos (as do vigia: "Férias pra conceder" e "Férias vencidas")
export function textosDosPrazos(p, hoje) {
  if (!p) return [];
  const out = [];
  if (p.vencidas) out.push({ aviso: true, texto: plural(p.vencidas, 'funcionário com as férias vencidas', 'funcionários com as férias vencidas') + ': os dias fora do período concessivo saem em dobro (CLT, art. 137).' });
  if (p.v60) {
    const lim = p.limite ? (isoValida(hoje) && p.limite < hoje ? ', a primeira já com dias em dobro' : ', a primeira tem de começar até ' + fmtDia(p.limite)) : '';
    out.push({ aviso: p.v30 > 0, texto: 'Férias pra conceder: ' + plural(p.v60, 'funcionário', 'funcionários') + ' nos próximos 60 dias' + (p.v30 ? ' (' + p.v30 + ' nos próximos 30)' : '') + lim
      + (p.marcadas ? '; ' + plural(p.marcadas, 'já marcada', 'já marcadas') + ' no Domínio' : '') + '.' });
  }
  return out;
}

// as férias de um frio, pela admissão do cadastro: o período aquisitivo em curso e o anterior completo (com o fim do período
// concessivo, CLT, art. 134), e o último recibo de férias
export function feriasDoFrio(f, recibos, hoje) {
  const deles = (recibos || []).filter(r => r.funcionario_id === f.id && r.tipo === 'ferias')
    .sort((a, b) => String(b.periodo_de || b.competencia || '').localeCompare(String(a.periodo_de || a.competencia || '')));
  const ultimo = deles[0] || null;
  if (!isoValida(f.admissao) || !isoValida(hoje) || f.admissao > hoje) return { f, semAdmissao: !isoValida(f.admissao), ultimo, inicio: null };
  const inicio = inicioAquisitivo(f.admissao, hoje);
  const fimAquisitivo = somaDias(somaMeses(inicio, 12), -1);
  const meses = avosFerias(inicio, hoje);
  let anterior = null;
  if (inicio > f.admissao) {
    const concessivoAte = somaDias(somaMeses(inicio, 12), -1);
    const gozo = deles.find(r => isoValida(r.periodo_de) && r.periodo_de >= inicio && r.periodo_de <= concessivoAte) || null;
    const limite = somaDias(concessivoAte, -29);
    // concedidas (o recibo dentro do concessivo); dobro (começando hoje, os 30 dias passam do fim do concessivo: os dias
    // depois dele saem em dobro, CLT, art. 137); prazo (ainda cabem). O concessivo deste período é o aquisitivo em curso:
    // ele não acaba antes de hoje (o período anterior a ele, se faltou, a tela não tem como saber: os recibos de férias do
    // sistema começam em novembro de 2026)
    const situacao = gozo ? 'concedidas' : limite < hoje ? 'dobro' : 'prazo';
    anterior = { de: somaMeses(inicio, -12), ate: somaDias(inicio, -1), concessivoAte, limite, recibo: gozo, situacao };
  }
  return { f, semAdmissao: false, inicio, fimAquisitivo, meses, anterior, ultimo, umAnoEm: inicio === f.admissao ? somaMeses(f.admissao, 12) : null };
}
// as que pedem atenção: o período completo sem recibo de férias dentro do concessivo
export const aConceder = x => !!(x && x.anterior && !x.anterior.recibo);

// Uma linha por empresa: a da carteira com funcionário no Domínio (os dois últimos meses lidos) ou com o prazo de férias no
// Domínio, a que tem a tarefa das férias de fim de ano da temporada (ou outra tarefa de férias aberta) e a que tem frio
// trabalhando hoje
export function empresasDeFerias({ clientes = [], naCarteira = new Set(), tarefas = [], dominio = new Map(), prazos = new Map(), funcs = [], recibos = [], hoje, meses = [] }) {
  const porId = new Map(clientes.map(c => [c.id, c]));
  const temp = temporadaDoFimDeAno(hoje);
  const fim = new Map(), outras = new Map(), semEmpresa = [];
  for (const t of tarefas) {
    if (!ehSobreFerias(t.titulo)) continue;
    const daTemporada = ehFimDeAno(t.titulo) && isoValida(t.prazo) && t.prazo >= temp.de && t.prazo <= temp.ate;
    if (!t.cliente_id) { if (daTemporada) semEmpresa.push(t); continue; }
    if (daTemporada) { if (!fim.has(t.cliente_id)) fim.set(t.cliente_id, []); fim.get(t.cliente_id).push(t); }
    else if (t.status !== 'concluida' && !ehFimDeAno(t.titulo)) { if (!outras.has(t.cliente_id)) outras.set(t.cliente_id, []); outras.get(t.cliente_id).push(t); }
  }
  const mesHoje = String(hoje).slice(0, 7);
  const friosPor = new Map();
  for (const f of funcs) {
    const trabalha = !(isoValida(f.admissao) && f.admissao > hoje) && !(isoValida(f.saida) && f.saida < primeiroDia(mesHoje));
    if (trabalha) { if (!friosPor.has(f.cliente_id)) friosPor.set(f.cliente_id, []); friosPor.get(f.cliente_id).push(f); }
  }
  const ids = new Set([...fim.keys(), ...outras.keys(), ...friosPor.keys()]);
  for (const [id, porMes] of dominio) {
    const fun = Math.max(0, ...meses.map(m => (porMes.get(m) || {}).funcionarios_ativos ?? 0));
    if (naCarteira.has(id) && fun > 0) ids.add(id);
  }
  for (const id of prazos.keys()) if (naCarteira.has(id)) ids.add(id);
  const linhas = [];
  for (const id of ids) {
    const porMes = dominio.get(id) || new Map();
    const tf = melhorTarefa(fim.get(id) || []);
    const frios = (friosPor.get(id) || []).sort((a, b) => String(a.nome || '').localeCompare(String(b.nome || ''), 'pt-BR')).map(f => feriasDoFrio(f, recibos, hoje));
    const naFolha = meses.map(m => ({ comp: m, ferias: (porMes.get(m) || {}).ferias ?? null })).filter(x => x.ferias != null);
    linhas.push({
      id, cliente: porId.get(id) || null, naCarteira: naCarteira.has(id), semEmpresa: false,
      fimDeAno: tf ? fimDeAnoDaTarefa(tf, hoje) : null, outras: outras.get(id) || [],
      prazos: naCarteira.has(id) ? prazos.get(id) || null : null,
      funcionarios: meses.map(m => (porMes.get(m) || {}).funcionarios_ativos).find(v => v != null) ?? null,
      naFolha, frios, friosAConceder: frios.filter(aConceder).length,
    });
  }
  for (const t of semEmpresa) linhas.push({ id: 'tarefa:' + t.id, cliente: null, naCarteira: false, semEmpresa: true, fimDeAno: fimDeAnoDaTarefa(t, hoje), outras: [],
    prazos: null, funcionarios: null, naFolha: [], frios: [], friosAConceder: 0 });
  // o pagamento vencido primeiro, depois a tarefa sem empresa, depois pelo nome
  const peso = e => (e.fimDeAno && e.fimDeAno.atraso === 'atrasado' ? 0 : e.fimDeAno && e.fimDeAno.atraso === 'hoje' ? 1 : 2);
  return linhas.sort((a, b) => (peso(a) - peso(b)) || ordemDasEmpresas(a, b));
}
const fimAberto = e => !!(e.fimDeAno && e.fimDeAno.estado !== 'feita');
export const FOCOS_FERIAS = [
  { id: 'calcular', rotulo: 'Fim de ano: a calcular', teste: e => fimAberto(e) && e.fimDeAno.estado === 'calcular' },
  { id: 'confirmar', rotulo: 'Fim de ano: a confirmar', teste: e => fimAberto(e) && e.fimDeAno.estado === 'confirmar' },
  { id: 'vencidas', rotulo: 'Vencidas no Domínio', aviso: true, teste: e => !!(e.prazos && e.prazos.vencidas > 0) },
  { id: 'conceder', rotulo: 'A conceder em 60 dias', teste: e => !!(e.prazos && e.prazos.v60 > 0) },
  { id: 'frios', rotulo: 'Com frios', teste: e => e.frios.length > 0 },
  { id: 'todas', rotulo: 'Todas', teste: () => true },
];
export const FOCOS_EXTRAS_FERIAS = [
  { id: 'atrasadas', rotulo: 'Fim de ano com o pagamento vencido ou pra hoje', teste: e => fimAberto(e) && ['atrasado', 'hoje'].includes(e.fimDeAno.atraso) },
  { id: 'semempresa', rotulo: 'Tarefas de férias sem empresa', teste: e => e.semEmpresa },
  { id: 'friosconceder', rotulo: 'Frios com férias a conceder', teste: e => e.friosAConceder > 0 },
];
// o "Por onde começar" das férias
export function guiaDeFerias(lista, { hoje }) {
  const n = id => lista.filter((FOCOS_FERIAS.find(f => f.id === id) || FOCOS_EXTRAS_FERIAS.find(f => f.id === id)).teste).length;
  const out = [];
  const atr = lista.filter(e => fimAberto(e) && e.fimDeAno.atraso === 'atrasado').length, hj = lista.filter(e => fimAberto(e) && e.fimDeAno.atraso === 'hoje').length;
  if (atr || hj) out.push({ foco: 'atrasadas', aviso: true, texto: [atr ? plural(atr, 'empresa com as férias começando e o pagamento já vencido', 'empresas com as férias começando e o pagamento já vencido') : '',
    hj ? plural(hj, 'com o pagamento pra hoje', 'com o pagamento pra hoje') : ''].filter(Boolean).join(' e ') + ' (o pagamento é até 2 dias antes do início, CLT, art. 145).' });
  const sem = n('semempresa');
  if (sem) out.push({ foco: 'semempresa', aviso: true, texto: plural(sem, 'tarefa das férias de fim de ano está', 'tarefas das férias de fim de ano estão') + ' sem a empresa: abra e vincule a empresa na tarefa.' });
  const calc = n('calcular'), conf = n('confirmar');
  if (calc) out.push({ foco: 'calcular', texto: plural(calc, 'empresa com as férias de fim de ano a calcular e enviar', 'empresas com as férias de fim de ano a calcular e enviar') + '.' });
  if (conf) out.push({ foco: 'confirmar', texto: plural(conf, 'empresa', 'empresas') + ' ainda sem a confirmação das férias de fim de ano: de quem e de quando a quando.' });
  const venc = n('vencidas');
  if (venc) out.push({ foco: 'vencidas', aviso: true, texto: plural(venc, 'empresa com férias vencidas no Domínio', 'empresas com férias vencidas no Domínio') + ': os dias fora do prazo saem em dobro. Se as férias já foram dadas, lance no Domínio.' });
  const v60 = n('conceder');
  if (v60) out.push({ foco: 'conceder', texto: plural(v60, 'empresa com férias', 'empresas com férias') + ' pra conceder nos próximos 60 dias, pelo Domínio: combine com a empresa e programe no Domínio.' });
  const fr = lista.reduce((s, e) => s + e.friosAConceder, 0);
  if (fr) out.push({ foco: 'friosconceder', texto: plural(fr, 'funcionário', 'funcionários') + ' dos frios com o período de férias completo e sem recibo de férias depois dele (pela admissão do cadastro: confira).' });
  if (!out.length) out.push({ foco: 'todas', ok: true, texto: lista.length ? 'Nada pedindo atenção nas férias agora.' : 'Nenhuma empresa com férias por aqui ainda.' });
  return out;
}

// ---------- os caminhos ----------
// a Agenda abre a tarefa no editor (o check é lá)
export const linkDaTarefa = id => 'agenda.html?tarefa=' + encodeURIComponent(id);
// a Folha de pagamento já na empresa, no mês, com o cadastro do funcionário, o recibo novo ou o recibo aberto, e o
// "Voltar" pra tela de onde veio
export const VOLTAS = { 'dp-decimo-terceiro.html': 'Voltar ao 13º salário', 'dp-ferias.html': 'Voltar às Férias' };
export function linkDaFolha({ cliente, competencia, novo, funcionario, recibo, volta } = {}) {
  const q = new URLSearchParams();
  if (cliente) q.set('cliente', cliente);
  if (/^\d{4}-\d{2}$/.test(String(competencia || ''))) q.set('competencia', competencia);
  if (novo) q.set('novo', novo);
  if (funcionario) q.set('funcionario', funcionario);
  if (recibo) q.set('recibo', recibo);
  if (volta && VOLTAS[volta]) q.set('volta', volta);
  return 'dp-folha.html?' + q.toString();
}
// o total do recibo em centavos (pra somar sem erro)
export const totalDoRecibo = r => centavos(r && r.total);
