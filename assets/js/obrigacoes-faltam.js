// Quem falta em cada obrigação (23/12/2026): na tela Obrigações fiscais, as empresas de hoje da carteira que, pelo regime
// e pelo que o sistema já sabe delas, deviam ter a obrigação ligada e nunca tiveram o vínculo. Sem ele, a tarefa do mês
// não nasce e ninguém dá falta: numa noite só apareceram os 18 MEIs sem a DASN, uma empresa que passou pro Presumido sem
// o MIT, a EFD-Contribuições, o IRPJ, a CSLL e a ECF, e umas treze sem o recadastramento da Receita Estadual.
//
// É a mesma pergunta do vigia (a empresa sem a obrigação do regime), pelo outro lado: ele avisa empresa por empresa; aqui é
// a obrigação inteira, com a lista pra ligar de uma vez. O vínculo desligado fica de fora: alguém já decidiu.
//
// Puro (sem DOM, sem banco). Quem lê e grava é a tela (fiscal-obrigacoes.html), pela regra de vincular de
// assets/js/tarefas-acoes.js. O que a lei diz de cada uma vem de assets/js/obrigacoes-regime.js, num lugar só.
import { quandoNo } from './obrigacoes-regime.js';
import { nomeDoCadastro } from './cliente-cadastro.js';   // a razão social sem o CNPJ e o CPF que o nome do MEI traz

const limpo = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/\s+/g, ' ').trim();
const digitos = s => String(s ?? '').replace(/[^0-9A-Za-z]/g, '').toUpperCase();   // o CNPJ novo pode ter letra
const p2 = n => String(n).padStart(2, '0');

const MEI = 'MEI', SN = 'SIMPLES NACIONAL', LP = 'LUCRO PRESUMIDO', LR = 'LUCRO REAL', IM = 'IMUNE - ISENTA';
// o regime do cadastro, com o nome que as obrigações usam ('' = sem regime, ou outro)
export function regimeDaEmpresa(regime) {
  const r = limpo(regime);
  if (r === 'MEI') return MEI;
  if (r.startsWith('SIMPLES')) return SN;
  if (r.startsWith('LUCRO PRES')) return LP;
  if (r.startsWith('LUCRO REAL')) return LR;
  return /^(IMUN|ISENT)/.test(r) ? IM : '';
}

// As obrigações com regra. nome: o começo do nome dela, sem acento · regimes: quem entrega · texto: a frase da janela ·
// raiz: uma por CNPJ raiz (a matriz entrega pela filial) · grupo: as que são a mesma obrigação com dois nomes · só entra:
//   mercadoria — quem vendeu mercadoria no Domínio nos últimos meses, ou tem a inscrição estadual no cadastro;
//   retencao   — quem tem nota de serviço com imposto retido;
// movimento: a sem faturamento no Domínio aparece, desmarcada.
// Obrigação que não está aqui (o DEISS de cada cidade, as guias, o que é combinado do escritório) não tem lista
export const REGRAS = [
  { nome: /^DASN\b/, sigla: 'DASN-SIMEI', regimes: [MEI], texto: () => 'Todo MEI entrega, uma vez por ano, também sem faturamento.' },
  { nome: /^PGDAS\b/, sigla: 'PGDAS', regimes: [SN], raiz: true, texto: () => 'Simples Nacional. ' + quandoNo('pgdas', 'Simples Nacional') },
  { nome: /^DEFIS\b/, sigla: 'DEFIS', regimes: [SN], raiz: true, texto: () => 'Simples Nacional. ' + quandoNo('defis', 'Simples Nacional') },
  { nome: /^MIT\b/, sigla: 'MIT', regimes: [LP, LR], raiz: true, movimento: true, texto: () => 'Presumido e Real. ' + quandoNo('mit', 'Lucro Presumido') },
  { nome: /^EFD[ -]?CONTRIBUIC/, sigla: 'EFD-Contribuições', regimes: [LP, LR], raiz: true, movimento: true, texto: () => 'Presumido e Real. ' + quandoNo('efd_contrib', 'Lucro Presumido') },
  { nome: /^IRPJ E CSLL\b/, sigla: 'IRPJ e CSLL', regimes: [LP, LR], raiz: true, movimento: true, texto: () => 'Presumido e Real: a conta e a guia de cada trimestre.' },
  { nome: /^ECF\b/, sigla: 'ECF', regimes: [LP, LR, IM], raiz: true, movimento: true, texto: () => 'Presumido, Real, imunes e isentas: todo ano, fora a empresa inativa.' },
  { nome: /^ECD\b/, sigla: 'ECD', regimes: [LP, LR], raiz: true, movimento: true, texto: () => 'Real: todo ano. Presumido: ' + minuscula(quandoNo('ecd', 'Lucro Presumido')) },
  { nome: /^EFD (FISCAL )?ICMS/, sigla: 'EFD ICMS/IPI', regimes: [LP, LR], mercadoria: true, texto: () => 'Presumido e Real. ' + quandoNo('efd_icms_ipi', 'Lucro Presumido') },
  { nome: /^GIA\b/, sigla: 'GIA', regimes: [LP, LR], mercadoria: true, texto: () => 'Presumido e Real. ' + quandoNo('gia', 'Lucro Presumido') },
  { nome: /^EFD[ -]?REINF/, sigla: 'EFD-Reinf', regimes: [SN, LP, LR, IM], raiz: true, retencao: true,
    texto: () => 'Quem tem nota de serviço com INSS ou IR retido. No mês sem retenção, a empresa não entrega.' },
  { nome: /^RECADASTRAMENTO SEFAZ.*(SIMPLES|MEI)/, sigla: 'Recadastramento', regimes: [SN], mercadoria: true, grupo: 'recadastramento', texto: () => RECADASTRAMENTO },
  { nome: /^RECADASTRAMENTO SEFAZ/, sigla: 'Recadastramento (gerais)', regimes: [LP, LR, IM], mercadoria: true, grupo: 'recadastramento', texto: () => RECADASTRAMENTO },
];
const RECADASTRAMENTO = 'Quem tem inscrição estadual no RS, todo ano até 30/09. O MEI não faz.';
const minuscula = s => String(s || '').replace(/^./, c => c.toLowerCase());

export function regraDaObrigacao(nome) {
  const n = limpo(nome);
  return REGRAS.find(r => r.nome.test(n)) || null;
}

// ---- o que o sistema já sabe de cada empresa ----
export const MESES_DO_DOMINIO = 5;   // o mês de hoje e os quatro de antes: o de hoje e o passado podem não estar escriturados
export const MESES_DAS_NOTAS = 12;
export const MESES_DA_RETENCAO = 3;  // a retenção mais velha que isso aparece desmarcada
const mesDe = iso => (/^\d{4}-\d{2}/.test(String(iso || '')) ? String(iso).slice(0, 7) : null);
export const menosMeses = (am, n) => { const t = +am.slice(0, 4) * 12 + (+am.slice(5, 7) - 1) - n; return Math.floor(t / 12) + '-' + p2(t % 12 + 1); };
export const mesBR = am => (am ? am.slice(5, 7) + '/' + am.slice(0, 4) : '');

// dominio: linhas de dominio_mensal { cliente_id, competencia, receita_bruta, receita_mercadorias }; o vazio não é zero
// notas: as de serviço com retenção { cliente_id, tipo, data_competencia, data_emissao, ret_inss, ret_irrf, ret_pcc }
// → { lidas: Set, faturou: Set, mercadoria: Map id → mês, retencao: Map id → { tomou, prestou } } (cada um { mes, tributos })
export function sinaisDasEmpresas({ dominio = [], notas = [] } = {}) {
  const lidas = new Set(), faturou = new Set(), mercadoria = new Map(), retencao = new Map();
  (dominio || []).forEach(l => {
    const id = l && l.cliente_id ? String(l.cliente_id) : null;
    if (!id || l.receita_bruta === null || l.receita_bruta === undefined) return;
    lidas.add(id);
    if (Number(l.receita_bruta) > 0) faturou.add(id);
    if (Number(l.receita_mercadorias) > 0 && l.competencia > (mercadoria.get(id) || '')) mercadoria.set(id, l.competencia);
  });
  (notas || []).forEach(n => {
    const id = n && n.cliente_id ? String(n.cliente_id) : null, mes = n && (mesDe(n.data_competencia) || mesDe(n.data_emissao));
    if (!id || !mes) return;
    const saida = n.tipo === 'saida';
    // quem presta só declara o INSS que o cliente reteve; quem toma, o que ele mesmo reteve
    const tributos = [Number(n.ret_inss) > 0 && 'INSS', !saida && Number(n.ret_irrf) > 0 && 'IR', !saida && Number(n.ret_pcc) > 0 && 'PCC'].filter(Boolean);
    if (!tributos.length) return;
    const r = retencao.get(id) || {}, lado = saida ? 'prestou' : 'tomou', antes = r[lado];
    if (!antes || mes > antes.mes) r[lado] = { mes, tributos: new Set(tributos) };
    else if (mes === antes.mes) tributos.forEach(t => antes.tributos.add(t));
    retencao.set(id, r);
  });
  return { lidas, faturou, mercadoria, retencao };
}

const NOMES = { INSS: 'INSS', IR: 'IR', PCC: 'PIS, Cofins e CSLL' };
const ordem = ['INSS', 'IR', 'PCC'];
const juntar = l => (l.length > 1 ? l.slice(0, -1).join(', ') + ' e ' + l[l.length - 1] : l[0] || '');
// a retenção que vale pra empresa: a do Simples não retém PIS, Cofins e CSLL (Lei 10.833/2003, art. 30, § 2º)
function retencaoDe(r, regime) {
  if (!r) return null;
  const lados = [];
  if (r.tomou) {
    const t = ordem.filter(x => r.tomou.tributos.has(x) && (x !== 'PCC' || regime === LP || regime === LR));
    if (t.length) lados.push({ mes: r.tomou.mes, texto: 'reteve ' + juntar(t.map(x => NOMES[x])) + ' de prestador em ' + mesBR(r.tomou.mes) });
  }
  if (r.prestou) lados.push({ mes: r.prestou.mes, texto: 'um cliente reteve INSS dela em ' + mesBR(r.prestou.mes) });
  if (!lados.length) return null;
  return { mes: lados.map(l => l.mes).sort().pop(), texto: lados.map(l => l.texto).join('; ') };
}

// Quem falta em cada obrigação → Map obrigacao_id → [{ id, nome, regime, motivo, aviso, marcada }], pelo nome.
//   obrigacoes: { id, nome, ativo } · vinculos: { cliente_id, obrigacao_id, ativo }, os de todas as empresas
//   clientes: o cadastro { id, nome_principal, nome_fantasia, documento, regime_tributario, tipo_pessoa, inscricao_estadual }
//   carteira: carteira_info { cliente_id, entrada, saida } · sinais: sinaisDasEmpresas(...) · hoje: 'AAAA-MM-DD'
// aviso: por que a empresa vem desmarcada (sai da carteira, sem faturamento, a retenção é antiga)
export function quemFalta({ obrigacoes, vinculos, clientes, carteira, sinais, hoje }) {
  const s = sinais || sinaisDasEmpresas();
  const cad = new Map((clientes || []).map(c => [String(c.id), c]));
  const raizDe = id => { const d = digitos((cad.get(String(id)) || {}).documento); return d.length === 14 ? d.slice(0, 8) : ''; };
  const hojeNaCarteira = (carteira || []).filter(c => c && c.entrada !== undefined && (!c.saida || String(c.saida).slice(0, 10) > hoje))
    .map(c => ({ saida: c.saida ? String(c.saida).slice(0, 10) : null, c: cad.get(String(c.cliente_id)) }))
    .filter(x => x.c && String(x.c.tipo_pessoa || 'PJ') === 'PJ');
  const comRegra = (obrigacoes || []).filter(o => o && o.ativo !== false).map(o => ({ o, g: regraDaObrigacao(o.nome) })).filter(x => x.g);
  const doGrupo = new Map();
  comRegra.forEach(({ o, g }) => { if (g.grupo) doGrupo.set(g.grupo, [...(doGrupo.get(g.grupo) || []), String(o.id)]); });
  // o que cada empresa tem: a desligada também conta (alguém decidiu); a raiz do CNPJ, só pela ligada
  const tem = new Map(), raizes = new Map();
  (vinculos || []).forEach(v => {
    const ob = String(v.obrigacao_id), id = String(v.cliente_id);
    if (!tem.has(ob)) { tem.set(ob, new Set()); raizes.set(ob, new Set()); }
    tem.get(ob).add(id);
    if (v.ativo && raizDe(id)) raizes.get(ob).add(raizDe(id));
  });
  const vazio = new Set(), out = new Map();
  for (const { o, g } of comRegra) {
    const ids = g.grupo ? doGrupo.get(g.grupo) : [String(o.id)];
    const lista = [];
    for (const { c, saida } of hojeNaCarteira) {
      const id = String(c.id), regime = regimeDaEmpresa(c.regime_tributario);
      if (!g.regimes.includes(regime) || ids.some(x => (tem.get(x) || vazio).has(id))) continue;
      const raiz = raizDe(id);
      if (g.raiz && raiz && ids.some(x => (raizes.get(x) || vazio).has(raiz))) continue;
      let motivo = '', aviso = '';
      if (g.mercadoria) {
        const m = s.mercadoria.get(id), ie = String(c.inscricao_estadual || '').trim();
        if (!m && !(ie && !/^ISENT/i.test(ie))) continue;
        motivo = m ? 'vendeu mercadoria em ' + mesBR(m) : 'com inscrição estadual no cadastro';
      }
      if (g.retencao) {
        const r = retencaoDe(s.retencao.get(id), regime);
        if (!r) continue;
        motivo = r.texto;
        if (r.mes < menosMeses(hoje.slice(0, 7), MESES_DA_RETENCAO)) aviso = 'a última faz mais de ' + MESES_DA_RETENCAO + ' meses';
      }
      if (g.movimento && s.lidas.has(id) && !s.faturou.has(id)) aviso = 'sem faturamento no Domínio nos últimos meses';
      if (saida) aviso = 'sai da carteira em ' + saida.split('-').reverse().join('/');
      lista.push({ id, nome: nomeDoCadastro(c) || 'cliente', regime, motivo, aviso, marcada: !aviso, raiz, filial: !!raiz && digitos(c.documento).slice(8, 12) !== '0001' });
    }
    // a matriz entrega pelas filiais: com as duas na lista, só a matriz (sem ela, a primeira)
    const vistas = new Set();
    const final = !g.raiz ? lista : lista.slice().sort((a, b) => Number(a.filial) - Number(b.filial)).filter(x => {
      if (!x.raiz) return true;
      if (vistas.has(x.raiz)) return false;
      vistas.add(x.raiz);
      return true;
    });
    if (final.length) out.set(String(o.id), final.sort((a, b) => Number(b.marcada) - Number(a.marcada) || a.nome.localeCompare(b.nome, 'pt-BR')));
  }
  return out;
}

// quem cuida da obrigação hoje: o responsável com mais vínculos ligados ('' = ninguém ainda)
export function quemMaisCuida(vinculos, obrigacaoId) {
  const n = new Map();
  (vinculos || []).forEach(v => { if (v.ativo && String(v.obrigacao_id) === String(obrigacaoId) && String(v.responsavel || '').trim()) { const r = String(v.responsavel).trim(); n.set(r, (n.get(r) || 0) + 1); } });
  return [...n.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'pt-BR')).map(([r]) => r)[0] || '';
}

export const nomeCurto = nome => { const r = regraDaObrigacao(nome); return r ? r.sigla : String(nome || ''); };
export const quantasEmpresas = n => n + (n === 1 ? ' empresa' : ' empresas');

// o texto do Copiar a lista: o nome e o porquê de cada uma, pra mandar pra quem cuida
export function textoDaLista(nome, lista) {
  return nomeCurto(nome) + ': ' + quantasEmpresas(lista.length) + ' da carteira sem a obrigação ligada\n'
    + lista.map(x => '• ' + x.nome + ([x.motivo, x.aviso].filter(Boolean).length ? ' (' + [x.motivo, x.aviso].filter(Boolean).join('; ') + ')' : '')).join('\n');
}
