// ============================================================
// MACEDO & REIS — O leitor dos cartões ponto (DP › Folha de pagamento, 10/12/2026)
// Pedido do Samuel: "um leitor de cartões ponto, que possa ler PDF e planilha [...] importar por imagem ou arquivos
// compactados também precisam funcionar". Quem lê o cartão é a função extract-document (modo cartao_ponto: uma foto, uma
// página do PDF ou o texto de uma aba da planilha por chamada); aqui fica o que a tela faz com a resposta, sem rede e sem
// DOM: confere cada coluna (a soma dos dias contra a linha dos totais), tira as horas do recibo (as normais, as extras de
// 50% e de 100%, o descanso, o atestado), acha o funcionário do cadastro pelo nome (o cartão traz o nome inteiro, às vezes
// cortado; a planilha da Vitória, o primeiro nome) e liga os comprovantes ao cartão de quem os trouxe.
// A regra do escritório pros comprovantes: o atestado médico paga a hora; a declaração de comparecimento e o comprovante,
// não (as horas ficam como faltas, como o cartão já mostra).
// ============================================================

import { feriado, isoValida } from './rescisao-datas.js';

const semAcento = t => String(t ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '');
const pad = n => String(n).padStart(2, '0');
const MEIO_MINUTO = 0.5 / 60;

// ---------- as horas ----------
// "09:40" → 9,667; "-01:30" → −1,5 (o saldo do banco de horas); "0:05" → 0,083. O vazio e o ilegível voltam null.
export function horasDe(txt) {
  if (typeof txt === 'number') return isFinite(txt) ? txt : null;
  const m = /^\s*(-)?\s*(\d{1,4})\s*[:hH]\s*([0-5]\d)\s*$/.exec(String(txt ?? ''));
  if (!m) return null;
  const h = Number(m[2]) + Number(m[3]) / 60;
  return m[1] ? -h : h;
}
// a marcação do relógio: "6:22" → "06:22"; o resto, null
export function marcacao(txt) {
  const m = /^\s*(\d{1,2})\s*[:hH]\s*([0-5]\d)\s*\*?\s*$/.exec(String(txt ?? ''));
  if (!m || Number(m[1]) > 23) return null;
  return pad(Number(m[1])) + ':' + m[2];
}
// as horas de volta em h:mm ("73:00", "40:25")
export function hhmm(h) {
  if (h == null || !isFinite(h)) return '';
  const neg = h < 0, min = Math.round(Math.abs(h) * 60);
  return (neg ? '-' : '') + Math.floor(min / 60) + ':' + pad(min % 60);
}

// ---------- o que é cada coluna do cartão ----------
// Os sistemas de ponto dão nomes diferentes às mesmas horas: NORMAIS, Horas normais, HN; EXTRAS, HE 50%, Ex100%; DSR,
// D.S.R.; FALTAS; ATRAS.; Abono; Ad. Not.; Banco… O papel é o que a folha faz com ela.
export function papelDaColuna(nome) {
  const t = semAcento(nome).toLowerCase().replace(/[^a-z0-9% ]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!t) return null;
  if (/\bnot/.test(t)) return 'noturno';
  if (/banco|saldo|\bbh\b|credito|debito/.test(t)) return 'banco';
  if (/\bd ?s ?r\b|descanso|repouso/.test(t)) return 'dsr';
  if (/atest|abon|justif/.test(t)) return 'atestado';
  if (/falta/.test(t)) return 'faltas';
  if (/atras/.test(t)) return 'atrasos';
  if (/saida|antecip/.test(t)) return 'saidas';
  const extra = /extra|\bhe\b|\bh ?e\b|\bex\b|^he|^ex /.test(t) || /^(he|ex)\s?\d/.test(t);
  if (extra && /100/.test(t)) return 'extras100';
  if (extra && /\b50|50 ?%/.test(t)) return 'extras50';
  if (extra) return 'extras';
  if (/trabalh/.test(t)) return 'trabalhadas';
  if (/normal|normais|\bhn\b|^horas$/.test(t)) return 'normais';
  return null;
}
export const NOME_DO_PAPEL = {
  normais: 'normais', extras: 'extras', extras50: 'extras 50%', extras100: 'extras 100%', dsr: 'descanso', faltas: 'faltas',
  atrasos: 'atrasos', atestado: 'abonadas', noturno: 'adicional noturno', banco: 'banco de horas', saidas: 'saídas antecipadas', trabalhadas: 'trabalhadas',
};

// ---------- a resposta da leitura ----------
// O texto livre que volta da leitura passa por aqui: sem sequência longa de números (CPF, PIS, RG, inscrição — a leitura
// não devia mandar, e a folha não usa) e sem espaço sobrando.
export function limpo(t, max = 300) {
  if (typeof t !== 'string') return null;
  const s = t.replace(/\d(?:[.\- ]?\d){8,}/g, '…').replace(/\s+/g, ' ').trim().slice(0, max);
  return s || null;
}
const lista = v => (Array.isArray(v) ? v : []);
const ESPECIES = ['atestado_medico', 'declaracao_comparecimento', 'comprovante_acompanhamento', 'outro'];
export const NOME_DA_ESPECIE = {
  atestado_medico: 'Atestado médico', declaracao_comparecimento: 'Declaração de comparecimento',
  comprovante_acompanhamento: 'Comprovante de acompanhamento', outro: 'Comprovante',
};

function cartaoDe(d, origem) {
  const nome = limpo(d.nome, 120);
  if (!nome) return null;
  const colunas = [];
  const coluna = n => { const nn = limpo(n, 40); if (nn && !colunas.some(c => c.nome === nn)) colunas.push({ nome: nn, papel: papelDaColuna(nn) }); return nn; };
  lista(d.colunas).forEach(coluna);
  const totais = {};
  if (d.totais && typeof d.totais === 'object' && !Array.isArray(d.totais)) {
    for (const [k, v] of Object.entries(d.totais)) { const h = horasDe(v); if (h == null) continue; const n = coluna(k); if (n) totais[n] = h; }
  }
  const dias = [];
  for (const x of lista(d.dias)) {
    if (!x || typeof x !== 'object' || !isoValida(x.data)) continue;
    const marc = lista(x.marcacoes).map(marcacao).filter(Boolean);
    const man = lista(x.manuais).map(marcacao).filter(m => m && marc.includes(m));
    const valores = {};
    if (x.valores && typeof x.valores === 'object' && !Array.isArray(x.valores)) {
      for (const [k, v] of Object.entries(x.valores)) { const h = horasDe(v); if (h == null) continue; const n = coluna(k); if (n) valores[n] = h; }
    }
    const obs = limpo(x.obs, 80);
    const ja = dias.find(y => y.data === x.data);
    if (ja) {       // a mesma data duas vezes (a leitura repetiu a linha): junta, sem somar o mesmo valor duas vezes
      marc.forEach(m => { if (!ja.marcacoes.includes(m)) ja.marcacoes.push(m); });
      man.forEach(m => { if (!ja.manuais.includes(m)) ja.manuais.push(m); });
      for (const [k, v] of Object.entries(valores)) if (ja.valores[k] == null) ja.valores[k] = v;
      if (!ja.obs) ja.obs = obs;
      continue;
    }
    if (!marc.length && !Object.keys(valores).length && !obs) continue;
    dias.push({ data: x.data, marcacoes: marc, manuais: man, valores, obs });
  }
  dias.sort((a, b) => a.data.localeCompare(b.data));
  return {
    tipo: 'cartao', origem, empresa: limpo(d.empresa, 120), nome, nomeCortado: d.nome_cortado === true,
    numero: limpo(String(d.numero_folha ?? ''), 20), admissao: isoValida(d.admissao) ? d.admissao : null, funcao: limpo(d.funcao, 80),
    de: isoValida(d.periodo_de) ? d.periodo_de : null, ate: isoValida(d.periodo_ate) ? d.periodo_ate : null, horario: limpo(d.horario, 200),
    colunas, totais, dias, duvidas: lista(d.duvidas).map(t => limpo(t, 300)).filter(Boolean).slice(0, 10),
  };
}
function comprovanteDe(d, origem) {
  const nome = limpo(d.nome, 120);
  if (!nome) return null;
  const dias = Number(d.dias_afastamento);
  return {
    tipo: 'comprovante', origem, especie: ESPECIES.includes(d.especie) ? d.especie : 'outro', nome,
    data: isoValida(d.data) ? d.data : null, das: marcacao(d.das), ate: marcacao(d.ate),
    dias: Number.isInteger(dias) && dias > 0 && dias <= 60 ? dias : null,
    duvidas: lista(d.duvidas).map(t => limpo(t, 300)).filter(Boolean).slice(0, 5),
  };
}
// a resposta da função (o "data" dela) → { cartoes, comprovantes, outros }. origem = { arquivo, pagina } (pra tela dizer de
// onde veio cada cartão)
export function lerResposta(data, origem = {}) {
  const docs = Array.isArray(data) ? data : data && Array.isArray(data.documentos) ? data.documentos : data && typeof data === 'object' && data.tipo ? [data] : [];
  const out = { cartoes: [], comprovantes: [], outros: [] };
  for (const d of docs) {
    if (!d || typeof d !== 'object') continue;
    if (d.tipo === 'cartao_ponto') { const c = cartaoDe(d, origem); if (c) out.cartoes.push(c); }
    else if (d.tipo === 'comprovante') { const c = comprovanteDe(d, origem); if (c) out.comprovantes.push(c); }
    else out.outros.push({ origem, descricao: limpo(d.descricao, 160) || 'não é cartão ponto' });
  }
  return out;
}

// ---------- a foto de lado ----------
// A foto do WhatsApp chega deitada, e ler a tabela de lado erra mais. A leitura não lê a foto de lado: diz em que lado da
// imagem está o topo do documento ({"topo_na_imagem": "esquerda"}), e a tela gira a imagem e manda de novo. Os graus são no
// sentido horário (o do canvas): girar 90° leva o lado esquerdo pra cima, 270° leva o direito, 180° vira de cabeça.
export const GIRO_DO_TOPO = { esquerda: 90, direita: 270, baixo: 180 };
export function giroDaResposta(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return 0;
  return GIRO_DO_TOPO[String(data.topo_na_imagem || '').trim().toLowerCase()] || 0;
}

// ---------- a conferência: a soma dos dias contra a linha dos totais ----------
// Coluna por coluna. A leitura de foto erra (a perspectiva desloca as colunas); o total impresso pelo sistema de ponto é a
// prova. Coluna com total e sem nenhum valor nos dias também não fecha (a leitura pulou os dias).
export function conferirCartao(c) {
  const colunas = [];
  for (const col of c.colunas) {
    const total = c.totais[col.nome];
    const comValor = c.dias.filter(d => d.valores[col.nome] != null);
    const soma = comValor.reduce((s, d) => s + d.valores[col.nome], 0);
    if (total == null) { colunas.push({ ...col, total: null, soma, fecha: null }); continue; }
    colunas.push({ ...col, total, soma, fecha: Math.abs(soma - total) < MEIO_MINUTO || (total === 0 && !comValor.length) });
  }
  const comTotal = colunas.filter(x => x.fecha != null);
  return { colunas, temTotais: comTotal.length > 0, fecha: comTotal.length > 0 && comTotal.every(x => x.fecha) };
}

// ---------- as horas de cada dia pelas marcações (o cartão de papel, sem as horas calculadas) ----------
// em pares (entrada, saída); a saída antes da entrada passou da meia-noite. Número ímpar de marcações: a última fica de fora.
const minutos = m => Number(m.slice(0, 2)) * 60 + Number(m.slice(3, 5));
export function horasDasMarcacoes(marc) {
  let total = 0;
  for (let i = 0; i + 1 < marc.length; i += 2) {
    let d = minutos(marc[i + 1]) - minutos(marc[i]);
    if (d < 0) d += 24 * 60;
    total += d;
  }
  return { horas: total / 60, impar: marc.length % 2 === 1 };
}
const domingoOuFeriado = iso => new Date(iso + 'T12:00:00Z').getUTCDay() === 0 || !!feriado(iso);

// ---------- as horas do recibo ----------
// Do cartão: as normais, as extras (a coluna das extras sem o percentual vira 50% nos dias de semana e 100% no domingo e no
// feriado), o descanso, as faltas, os atrasos, as abonadas e o noturno. Vale o total impresso; sem ele, a soma dos dias.
// O cartão de papel (sem as horas calculadas) dá só as horas trabalhadas, pelas marcações: a separação das extras fica
// com quem confere.
export function horasDoCartao(c) {
  const doPapel = papel => c.colunas.filter(x => x.papel === papel);
  const somaDias = col => c.dias.reduce((s, d) => s + (d.valores[col.nome] || 0), 0);
  const valor = col => (c.totais[col.nome] != null ? c.totais[col.nome] : somaDias(col));
  const pega = papel => { const cols = doPapel(papel); return cols.length ? cols.reduce((s, col) => s + valor(col), 0) : null; };
  const avisos = [];
  let he50 = pega('extras50') || 0, he100 = pega('extras100') || 0;
  for (const col of doPapel('extras')) {
    const diasCom = c.dias.filter(d => d.valores[col.nome]);
    if (diasCom.length) {
      diasCom.forEach(d => { if (domingoOuFeriado(d.data)) he100 += d.valores[col.nome]; else he50 += d.valores[col.nome]; });
      const resto = c.totais[col.nome] != null ? c.totais[col.nome] - somaDias(col) : 0;
      if (Math.abs(resto) >= MEIO_MINUTO) he50 += resto;
    } else he50 += valor(col);
  }
  let normais = pega('normais');
  const trabalhadas = pega('trabalhadas');
  let semCalculo = false;
  if (normais == null && trabalhadas != null) normais = Math.max(0, trabalhadas - he50 - he100);
  if (normais == null && !c.colunas.length) {
    semCalculo = true;
    normais = c.dias.reduce((s, d) => s + horasDasMarcacoes(d.marcacoes).horas, 0);
    avisos.push('O cartão não traz as horas calculadas: as normais são todas as horas das marcações. Separe as extras no recibo.');
  }
  const impares = c.dias.filter(d => d.marcacoes.length % 2 === 1);
  if (impares.length) avisos.push('Marcação ímpar em ' + impares.map(d => d.data.slice(8, 10) + '/' + d.data.slice(5, 7)).join(', ') + ': falta uma entrada ou uma saída.');
  const comMarcacao = c.dias.filter(d => d.marcacoes.length);
  const manuais = c.dias.filter(d => d.manuais.length);
  return {
    normais: normais || 0, he50, he100, dsr: pega('dsr'), faltas: pega('faltas'), atrasos: pega('atrasos'), atestado: pega('atestado'),
    noturno: pega('noturno'), banco: pega('banco'), semCalculo,
    trabalhados: comMarcacao.length, primeiro: comMarcacao.length ? comMarcacao[0].data : null, ultimo: comMarcacao.length ? comMarcacao[comMarcacao.length - 1].data : null,
    manuais: manuais.map(d => d.data), avisos,
  };
}

// ---------- quem é o funcionário do cartão ----------
// O cartão traz o nome inteiro (e às vezes cortado no fim: "FULANA DE TAL DA SIL"); o cadastro pode ter o nome
// inteiro ou só o primeiro ("FULANA", como na planilha do DP). Vale quando as palavras de um são o começo das do
// outro, sem as preposições, e a última palavra do mais curto pode ser o começo da outra (o nome cortado).
const LIGACOES = new Set(['DE', 'DA', 'DO', 'DAS', 'DOS', 'E', 'D']);
export const chaveDoNome = t => semAcento(t).toUpperCase().replace(/[^A-Z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
const palavras = t => chaveDoNome(t).split(' ').filter(p => p && !LIGACOES.has(p));
export function nomesBatem(a, b) {
  const pa = palavras(a), pb = palavras(b);
  const [p, q] = pa.length <= pb.length ? [pa, pb] : [pb, pa];
  if (!p.length) return 0;
  const ok = p.every((t, i) => t === q[i] || (i === p.length - 1 && t.length >= 1 && q[i].startsWith(t)));
  if (!ok) return 0;
  return chaveDoNome(a) === chaveDoNome(b) ? 100 : p.length === q.length ? 90 : p.length;
}
// → { id, como: 'nome' | 'parecido' | null, candidatos }. Um só com a melhor nota; empate = escolher na tela.
export function acharFuncionario(nome, funcs) {
  const notas = (funcs || []).map(f => ({ f, n: nomesBatem(nome, f.nome) })).filter(x => x.n > 0).sort((a, b) => b.n - a.n);
  if (!notas.length) return { id: null, como: null, candidatos: [] };
  const melhores = notas.filter(x => x.n === notas[0].n);
  if (melhores.length === 1) return { id: melhores[0].f.id, como: notas[0].n >= 90 ? 'nome' : 'parecido', candidatos: notas.map(x => x.f.id) };
  return { id: null, como: null, candidatos: melhores.map(x => x.f.id) };
}

// ---------- os comprovantes ----------
// os do funcionário do cartão (pelo nome, como acima)
export const comprovantesDoCartao = (c, comps) => (comps || []).filter(x => nomesBatem(x.nome, c.nome) > 0);
// o atestado médico paga a hora (a regra do escritório): as faltas do cartão nos dias do atestado viram horas de atestado.
// A declaração de comparecimento e o comprovante, não: ficam como faltas.
export function atestadoDosComprovantes(c, comps) {
  let horas = 0;
  const datas = new Set();
  for (const x of comps || []) {
    if (x.especie !== 'atestado_medico' || !x.data) continue;
    const n = x.dias || 1;
    for (let i = 0; i < n; i++) {
      const d = new Date(Date.parse(x.data + 'T12:00:00Z') + i * 864e5).toISOString().slice(0, 10);
      if (datas.has(d)) continue;
      datas.add(d);
      const dia = c.dias.find(y => y.data === d);
      if (!dia) continue;
      for (const col of c.colunas) if (col.papel === 'faltas' && dia.valores[col.nome]) horas += dia.valores[col.nome];
    }
  }
  return horas;
}
// o comprovante numa linha: "Declaração de comparecimento em 07/12, das 08:00 às 09:00"
export function textoDoComprovante(x) {
  const dia = x.data ? ' em ' + x.data.slice(8, 10) + '/' + x.data.slice(5, 7) : '';
  const hora = x.das && x.ate ? ', das ' + x.das + ' às ' + x.ate : x.das ? ', às ' + x.das : '';
  const afast = x.dias ? ', ' + x.dias + (x.dias === 1 ? ' dia' : ' dias') + ' de afastamento' : '';
  const paga = x.especie === 'atestado_medico' ? ' (o atestado paga a hora)' : ' (comprovante não paga a hora)';
  return (NOME_DA_ESPECIE[x.especie] || 'Comprovante') + dia + hora + afast + paga;
}

// ---------- o período e a competência dos cartões ----------
// o período do recibo: do começo do cartão até o último dia com marcação (o cartão do mês fechado no meio dele, como o de
// 01/12 a 31/12 fechado em 10/12, vira 01/12 a 10/12); a competência é o mês em que o período termina
export function periodoDoCartao(c, h = horasDoCartao(c)) {
  const de = c.de || h.primeiro;
  let ate = c.ate || h.ultimo;
  if (h.ultimo && ate && h.ultimo < ate) ate = h.ultimo;
  if (!de || !ate) return null;
  return { de, ate: ate < de ? de : ate, competencia: (ate < de ? de : ate).slice(0, 7) };
}
// o mais comum entre os cartões (a tela abre a competência e o período com ele)
export function periodoDosCartoes(cartoes) {
  const conta = new Map();
  for (const c of cartoes) {
    const p = periodoDoCartao(c);
    if (!p) continue;
    const k = p.de + '|' + p.ate;
    conta.set(k, (conta.get(k) || 0) + 1);
  }
  const top = [...conta.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0];
  if (!top) return null;
  const [de, ate] = top[0].split('|');
  return { de, ate, competencia: ate.slice(0, 7) };
}

// ---------- as linhas do recibo ----------
// A folha mensal de quem recebe por hora: as horas normais, o descanso, as extras e o atestado; de quem recebe por mês, o
// salário (os dias, pelo recibo), as extras e as faltas com os atrasos. `base` são as linhas com que o recibo começa
// (linhasIniciais do folha-recibos.js: o adiantamento já pago entra ali).
export function linhasDoCartao(h, f, base = [], atestadoExtra = 0) {
  const porMes = f && f.tipo_valor === 'mes';
  const q = v => (v != null && isFinite(v) && Math.abs(v) >= MEIO_MINUTO ? v : null);
  const linhas = base.map(l => ({ ...l }));
  const poe = (ev, v, depoisDe) => {
    const i = linhas.findIndex(l => l.ev === ev);
    if (i >= 0) { linhas[i].q = v; return; }
    if (v == null) return;
    const j = depoisDe ? linhas.map(l => depoisDe.includes(l.ev)).lastIndexOf(true) : -1;
    linhas.splice(j >= 0 ? j + 1 : linhas.length, 0, { ev, q: v });
  };
  if (!porMes) {
    poe('horas', q(h.normais));
    poe('dsr', q(h.dsr), ['horas']);
  }
  poe('he50', q(h.he50), ['horas', 'dsr', 'salario', 'insalubridade']);
  poe('he100', q(h.he100), ['he50']);
  const atestado = (h.atestado || 0) + (atestadoExtra || 0);
  if (!porMes) poe('atestado', q(atestado), ['he100', 'he50', 'dsr', 'horas']);
  else {
    // quem recebe por mês: as faltas e os atrasos descontam, menos o que o atestado abonou
    const faltas = (h.faltas || 0) + (h.atrasos || 0) - atestado;
    poe('faltas', q(faltas > 0 ? faltas : null));
  }
  // a linha das extras sem hora nenhuma sai (o recibo de quem não fez extra fica sem ela)
  return linhas.filter(l => !(l.ev === 'he50' && l.q == null && !base.some(b => b.ev === 'he50' && b.q != null)));
}

// ---------- os arquivos ----------
// o que cada arquivo é, pelo nome: foto, pdf, planilha, zip ou nada
export function tipoDoArquivo(nome) {
  const n = String(nome || '').toLowerCase();
  if (/\.(jpe?g|png|webp|gif)$/.test(n)) return 'foto';
  if (/\.(heic|heif)$/.test(n)) return 'heic';
  if (/\.pdf$/.test(n)) return 'pdf';
  if (/\.(xlsx|xlsm|xls|csv|ods)$/.test(n)) return 'planilha';
  if (/\.zip$/.test(n)) return 'zip';
  return null;
}
// dentro do ZIP: os arquivos de verdade (sem as pastas, sem o lixo do Mac), em ordem de nome
export const entradaUtil = nome => !/(^|\/)(__MACOSX|\.DS_Store)(\/|$)|(^|\/)\._/.test(nome) && !/\/$/.test(nome);
// a aba da planilha em texto, pra leitura: uma linha por linha, as células separadas por " | ", sem as vazias do fim; os
// números do Excel que são hora (a fração do dia) e data (o número de série) viram texto de hora e de data
export function abaComoTexto(aba, maxLinhas = 400) {
  const cel = v => {
    if (v == null) return '';
    if (typeof v === 'number') {
      if (v > 0 && v < 1) { const min = Math.round(v * 24 * 60); return pad(Math.floor(min / 60)) + ':' + pad(min % 60); }
      if (Number.isInteger(v) && v > 20000 && v < 80000) return new Date(Date.UTC(1899, 11, 30) + v * 864e5).toISOString().slice(0, 10).split('-').reverse().join('/');
      return String(v).replace('.', ',');
    }
    return String(v).replace(/\s+/g, ' ').trim();
  };
  const linhas = [];
  for (const l of (aba.linhas || []).slice(0, maxLinhas)) {
    const cs = (Array.isArray(l) ? l : []).map(cel);
    while (cs.length && !cs[cs.length - 1]) cs.pop();
    if (cs.some(Boolean)) linhas.push(cs.join(' | '));
  }
  return linhas.length ? 'Aba "' + String(aba.nome || '') + '":\n' + linhas.join('\n') : '';
}
