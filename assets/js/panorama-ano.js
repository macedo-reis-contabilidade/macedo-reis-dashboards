// ============================================================================
// MACEDO & REIS — O caminho do ano · o que vai na última imagem do Panorama da empresa (24/12/2026).
// O panorama mostrava o que o escritório fez; faltava o que ele vai fazer. A imagem junta as duas metades da conversa de
// janeiro: o trabalho que corre o ano todo e, mês a mês, o que tem data — as declarações anuais, a situação fiscal, o 13º, os
// informes, os alvarás e o certificado que vencem — com o que muda na lei naquele ano.
// Nada é digitado: o trabalho sai das obrigações ligadas à empresa (cliente_obrigacoes), da folha, das notas e do Controle das
// contabilidades; as datas, do prazo da lei (prazo-legal.js) e do 13º (dp-anuais.js). Só entra o que o escritório já faz pela
// empresa: a imagem não promete serviço que ela não tem, e o avulso é dito à parte, na nota do pé. A nota emitida a pedido é
// avulsa (vai pra fila dos faturáveis e é cobrada): só a emissão que é obrigação ligada na empresa conta como trabalho do ano.
// O tom é o das imagens: formal, sem termo de sistema (o teste confere). Puro: sem DOM e sem banco.
// Quem monta é o panorama.js; o desenho é do panorama-imagem.js. Teste: tests/panorama-ano.test.mjs.
// ============================================================================
import { prazoLegal } from './prazo-legal.js';
import { prazosDoDecimo } from './dp-anuais.js';
import { SALARIO_MINIMO } from './tabelas-do-ano.js';
import { somaDias, isoValida, fmtData } from './rescisao-datas.js';
import { RT_COBRANCA, RT_NOTAS } from './rt-prazos.js';

// com menos que isso, não há caminho pra mostrar: a estrada de um mês só não diz nada
export const MINIMO_COM_DATA = 3;
export const MINIMO_DO_ANO_TODO = 2;
export const MAX_POR_MES = 4;

const RE_MES = /^\d{4}-\d{2}$/;
const semAcento = s => String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/\s+/g, ' ').trim();
const p2 = n => String(n).padStart(2, '0');
const dia10 = v => { const s = String(v || '').slice(0, 10); return isoValida(s) ? s : null; };
const util = iso => { const d = new Date(iso + 'T12:00:00Z').getUTCDay(); return d !== 0 && d !== 6; };
const ultimoDiaDeSemana = (ano, mes) => { let d = somaDias((mes === 12 ? ano + 1 : ano) + '-' + p2(mes === 12 ? 1 : mes + 1) + '-01', -1); while (!util(d)) d = somaDias(d, -1); return d; };

/** O ano da imagem: de novembro em diante, o que vem. */
export const anoDoCaminho = hoje => { const [a, m] = String(hoje).split('-').map(Number); return m >= 11 ? a + 1 : a; };

// ---------- o que a obrigação é, nas palavras do cliente ----------
// O nome da obrigação (Obrigações fiscais) diz o trabalho. As que não estão aqui ficam de fora: são tarefas internas.
const DO_MES = [
  { id: 'simples', rx: /^PGDAS\b/ },
  { id: 'federais', rx: /^(EFD[ -]?CONTRIBUIC|MIT\b|DCTF)/ },
  { id: 'trimestre', rx: /^IRPJ E CSLL\b/ },
  { id: 'estado', rx: /DESTDA|^GIA\b|^EFD (FISCAL )?ICMS|^ICMS\b/ },
  { id: 'municipio', rx: /^DEISS\b/ },
  { id: 'retencoes', rx: /^EFD[ -]?REINF|^RETENCOES FEDERAIS/ },
  { id: 'parcelamentos', rx: /GUIAS? DE PARCELAMENTO/ },
  { id: 'emissao', rx: /^(ENVIAR )?NFS-?E\b/ },
  { id: 'situacao', rx: /^SITUACAO FISCAL - FEDERAL\b/ },
  { id: 'whats', rx: /^GUIA DE IMPOSTOS - WHATS/ },
  { id: 'email', rx: /^GUIA DE IMPOSTOS - E-?MAIL/ },
  { id: 'impressas', rx: /^GUIA DE IMPOSTOS - IMPRESSAS?/ }
];
const ANUAIS = [
  { rx: /^DEFIS\b/, texto: 'Declaração anual do Simples Nacional (DEFIS)' },
  { rx: /^DASN\b/, texto: 'Declaração anual do MEI (DASN-SIMEI)' },
  { rx: /^ECD\b/, texto: 'Escrituração Contábil Digital (ECD)' },
  { rx: /^ECF\b/, texto: 'Escrituração Contábil Fiscal (ECF)' }
];
// a que tem o mês, sem o dia da lei
const COM_MES = [{ rx: /^RECADASTRAMENTO SEFAZ\b/, texto: 'Recadastramento na Receita Estadual' }];

// ---------- o que muda na lei ----------
// Só o que está publicado, com a data; o que ainda pode mudar é dito assim. `se(t)`: a quem interessa. Ano novo: a lista dele.
// 2027: a jornada de 40 horas (EC 141/2026, art. 6º) · a CBS e o IBS, de 1º de março: nas notas de quem está no Simples e na
// cobrança de quem está no Presumido ou no Real (as datas são as de rt-prazos.js) · o limite do MEI (LC 238/2026). O salário
// mínimo sai de tabelas-do-ano.js, em qualquer ano. O eSocial da nova jornada é trabalho do escritório, com o prazo da notícia
// do portal.
const isoDe = br => String(br).split('/').reverse().join('-');
export const MUDANCAS = {
  2027: [
    { data: '2027-01-01', texto: 'Limite de faturamento do MEI: R$ 110 mil no ano', se: t => t.regime === 'mei' },
    { data: isoDe(RT_NOTAS.dentro), texto: 'CBS e IBS em todas as notas fiscais', se: t => t.emite && t.regime === 'simples' },
    { data: isoDe(RT_COBRANCA.inicio), texto: 'Início da cobrança da CBS e do IBS', se: t => t.regime === 'presumido' || t.regime === 'real' },
    { data: '2027-12-16', texto: 'Jornada máxima de 40 horas por semana', se: t => t.funcionarios }
  ]
};
const DO_ANO = {
  2027: [{ data: '2027-01-15', texto: 'Nova jornada dos funcionários no eSocial', se: t => t.funcionarios }]
};

/**
 * O caminho do ano, ou null quando não há o que mostrar (a empresa fora da carteira ou de saída, as obrigações que não foram
 * lidas, menos linhas que o mínimo).
 *   hoje, uf (o último mês fechado), regime (simples/mei/presumido/real/null), porMes (Map competência → o mês do Domínio),
 *   obrigacoes: [{ nome, meses: [1..12] }], só as ligadas · carteira: { entrada, saida } · contabil: { faz, fim }
 *   vencimentos: [{ data, texto, como: 'ate' | 'em' }]
 * → { ano, sempre: [{ id, texto }], meses: [{ mes, linhas: [{ tipo: 'trabalho' | 'lei', texto, quando }] }], nota }
 */
export function caminhoDoAno({ hoje, uf, regime = null, porMes = new Map(), obrigacoes = null, carteira = null, contabil = null, vencimentos = [] } = {}) {
  if (!isoValida(String(hoje || '')) || !Array.isArray(obrigacoes)) return null;
  if (!carteira || !dia10(carteira.entrada) || dia10(carteira.saida)) return null;
  const ano = anoDoCaminho(hoje), primeiro = String(ano) === hoje.slice(0, 4) ? +hoje.slice(5, 7) : 1;

  // o que a empresa tem, pelos três últimos meses fechados
  const tres = RE_MES.test(String(uf || '')) ? [0, 1, 2].map(k => { const t = +uf.slice(0, 4) * 12 + (+uf.slice(5, 7) - 1) - k; return Math.floor(t / 12) + '-' + p2(t % 12 + 1); }) : [];
  const algum = (...ks) => tres.some(c => ks.some(k => (+(porMes.get(c) || {})[k] || 0) > 0));
  const t = { regime, funcionarios: algum('funcionarios_ativos', 'salarios'), prolabore: algum('pro_labore', 'pro_labore_valor'), emite: algum('notas_saida'), notas: algum('notas_saida', 'notas_entrada') };

  // o ano todo
  const nomes = obrigacoes.map(o => ({ nome: semAcento(o && o.nome), meses: ((o && o.meses) || []).map(Number).filter(m => m >= 1 && m <= 12) }));
  const tem = new Set(DO_MES.filter(d => nomes.some(o => d.rx.test(o.nome))).map(d => d.id));
  const sempre = [], por = (id, texto) => sempre.push({ id, texto });
  if (tem.has('simples')) por('simples', 'Apuração do Simples Nacional');
  if (tem.has('federais')) por('federais', 'Apuração dos tributos federais');
  if (tem.has('trimestre')) por('trimestre', 'IRPJ e CSLL, a cada trimestre');
  if (t.notas) por('notas', 'Escrituração das notas fiscais');
  if (tem.has('emissao')) por('emissao', 'Emissão das notas fiscais');
  if (t.funcionarios) por('folha', t.prolabore ? 'Folha de pagamento e pró-labore' : 'Folha de pagamento');
  else if (t.prolabore) por('prolabore', 'Cálculo do pró-labore');
  if (tem.has('estado') || tem.has('municipio')) por('declaracoes', tem.has('estado') && tem.has('municipio') ? 'Declarações do ICMS e do ISS' : tem.has('estado') ? 'Declarações do ICMS' : 'Declaração do ISS');
  if (tem.has('retencoes')) por('retencoes', 'Retenções na fonte (EFD-Reinf)');
  if (tem.has('parcelamentos')) por('parcelamentos', 'Guias dos parcelamentos');
  if (tem.has('whats') || tem.has('email') || tem.has('impressas')) por('guias', tem.has('whats') ? 'Envio das guias por WhatsApp' : tem.has('email') ? 'Envio das guias por e-mail' : 'Entrega das guias impressas');
  if (contabil && contabil.faz !== false && !contabil.fim) por('contabil', 'Escrituração contábil');
  if (tem.has('situacao')) por('situacao', 'Conferência da situação fiscal');

  // mês a mês
  const linhas = [];
  const parada = (tipo, texto, { data = null, mes = null, como = 'ate' }) => {
    const d = dia10(data), m = d ? +d.slice(5, 7) : Number(mes);
    // o que muda na lei fica até o fim do mês em que começou (a conversa de janeiro fala do salário mínimo do dia 1º); o
    // trabalho com o dia vencido sai
    if (d ? d.slice(0, 4) !== String(ano) || (tipo === 'lei' ? m < primeiro : d < hoje) : !(m >= primeiro && m <= 12)) return;
    if (linhas.some(l => l.texto === texto && l.mes === m && l.data === d)) return;
    linhas.push({ tipo, texto, mes: m, data: d, quando: d ? (como === 'desde' ? 'desde ' : como === 'em' ? 'em ' : 'até ') + fmtData(d).slice(0, 5) : '' });
  };
  const minimo = SALARIO_MINIMO[ano];
  if (minimo && (t.funcionarios || t.prolabore)) parada('lei', `Salário mínimo de R$ ${minimo.toLocaleString('pt-BR')},00`, { data: ano + '-01-01', como: 'desde' });
  for (const x of DO_ANO[ano] || []) if (x.se(t)) parada('trabalho', x.texto, x);
  if (t.funcionarios || t.prolabore) parada('trabalho', 'Informes de rendimentos', { data: ultimoDiaDeSemana(ano, 2) });
  for (const a of ANUAIS) if (nomes.some(o => a.rx.test(o.nome))) {
    const legal = prazoLegal({ titulo: a.texto.replace(/^.*\(([^)]+)\)$/, '$1'), competencia_fiscal: String(ano - 1) });
    if (legal) parada('trabalho', a.texto, { data: legal.data });
  }
  for (const c of COM_MES) for (const m of [...new Set(nomes.filter(o => c.rx.test(o.nome)).flatMap(o => o.meses))]) parada('trabalho', c.texto, { mes: m });
  if (t.funcionarios) {
    const d = prazosDoDecimo(ano);
    parada('trabalho', '1ª parcela do 13º salário', { data: d.primeira });
    parada('trabalho', '2ª parcela do 13º salário', { data: d.segunda });
  }
  for (const v of vencimentos || []) if (v && v.texto) parada('trabalho', v.texto, v);
  for (const x of MUDANCAS[ano] || []) if (x.se(t)) parada('lei', x.texto, { ...x, como: 'desde' });

  if (sempre.length < MINIMO_DO_ANO_TODO || linhas.length < MINIMO_COM_DATA) return null;
  const meses = [];
  for (let m = 1; m <= 12; m++) {
    const doMes = linhas.filter(l => l.mes === m).map((l, i) => ({ l, i }))
      .sort((a, b) => (a.l.data || '9').localeCompare(b.l.data || '9') || a.i - b.i).map(x => x.l);
    if (doMes.length) meses.push({ mes: m, linhas: doMes.slice(0, MAX_POR_MES).map(({ tipo, texto, quando }) => ({ tipo, texto, quando })) });
  }
  return {
    ano, sempre, meses, comLei: linhas.some(l => l.tipo === 'lei'),
    nota: 'Os prazos podem mudar e dependem dos documentos enviados a tempo. Serviços avulsos, como alterações contratuais e o imposto de renda dos sócios, são contratados à parte.'
  };
}
