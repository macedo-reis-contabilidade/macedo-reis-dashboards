// ============================================================
// MACEDO & REIS — O analisador de notas (17/12/2026, o pedido do Diego, com o "pode começar" do Samuel): as regras,
// puras (sem tela e sem banco), que a tela fiscal-analisador.html usa.
//   · as vendas: cada item ganha o CST e o cClassTrib sugeridos pela tabela oficial da Receita (rt_cclasstrib, carregada
//     da calculadora de código aberto da Receita), com a redução e o que precisa conferir;
//   · as compras: o crédito de CBS e IBS que cada item pode dar a partir de 2027, pelo regime do fornecedor (o regular dá o
//     crédito cheio; o do Simples, só a parte do DAS — a convenção do escritório, 15% do cheio, rt_regras CRED-ENTRADAS —;
//     o MEI, nenhum; a pessoa física, nenhum, com o aviso do crédito presumido), na base sem o ICMS (CRED-DESTACADO).
// A tabela oficial reconhece a redução pelo NCM com a regra dela (NcmAplicavelService da calculadora): o código do vínculo
// é o começo do NCM; a exceção de um vínculo que cobre o NCM o tira, salvo se outro vínculo sem exceção nenhuma também o
// cobre; e a classificação com anexo só vale com o NCM de 8 dígitos. A tabela do curso não entra aqui (é licenciada).
// ============================================================

// 2027: a CBS aplicada (a referência de 10,5% da Resolução do Senado nº 61/2026, menos 0,1 ponto — ADCT, art. 127) e o
// IBS de 0,1%. A tela troca pelo rt_parametros.aliq_ref_2027 (aliquotasDe).
export const ALIQ_PADRAO = { cbs: 10.4, ibs: 0.1 };
// o fornecedor do Simples (sem a opção pelo regime regular) passa só o que pagou no DAS: a convenção do escritório
export const FRACAO_SIMPLES = 0.15;
export const DIA_PADRAO = '2027-01-01';

const dig = s => String(s ?? '').replace(/\D/g, '');
const num = v => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
const r2 = v => Math.round((v + Number.EPSILON) * 100) / 100;
const semAcento = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export const DFE_DO_MODELO = { '55': 'NF-e', '65': 'NFC-e', nfse: 'NFS-e' };

// as classificações que dependem de quem compra ou de quem vende (a administração pública, a Zona Franca, o produtor
// rural, a cooperativa, a emergência de saúde): nunca a sugestão, só a alternativa
export const CONDICIONAIS = new Set(['200002', '200005', '200006', '200008', '200010', '200011', '200012', '200015', '200020',
  '200022', '200023', '200024', '200040', '200043', '200054', '515001']);
// as de serviço que sempre pedem conferência: dependem de requisitos além do código do serviço
export const SERVICO_SEMPRE_CONFERIR = new Set(['200052', '200045', '200046', '200026', '200027', '200048', '200051',
  '820007', '200039', '200044', '200016', '200041', '200042', '200037']);

// as palavras do texto do anexo que dizem que a redução depende do produto, não só do NCM. Ficam de fora o "exceto" (a
// tabela oficial já traz como exceção do vínculo o que se separa pelo NCM) e o "em conformidade com os requisitos da
// legislação específica" (o texto padrão dos alimentos: o produto vendido como alimento cumpre)
const PALAVRAS_DE_CONDICAO = /destinad|desde que|sem adicao|apenas|comumente denominad|uso veterinario|exclusivament|registrad|quando |nos termos/;

/** As alíquotas de 2027 a partir do rt_parametros.aliq_ref_2027 ({ cbs, cbs_aplicada, ibs }). */
export function aliquotasDe(valor) {
  const v = valor && typeof valor === 'object' ? valor : {};
  const cbs = Number.isFinite(Number(v.cbs_aplicada)) ? Number(v.cbs_aplicada)
    : Number.isFinite(Number(v.cbs)) ? r2(Number(v.cbs) - 0.1) : ALIQ_PADRAO.cbs;
  const ibs = Number.isFinite(Number(v.ibs)) ? Number(v.ibs) : ALIQ_PADRAO.ibs;
  return { cbs, ibs };
}

/** Prepara as linhas de rt_cclasstrib pra consulta: só as que valem no dia (2027 por padrão). */
export function prepararTabela(linhas, { dia = DIA_PADRAO } = {}) {
  const vale = l => l && /^\d{6}$/.test(String(l.codigo || '')) && (!l.inicio || String(l.inicio) <= dia) && (!l.fim || String(l.fim) >= dia);
  const rows = (linhas || []).filter(vale);
  const porCodigo = new Map(rows.map(l => [l.codigo, l]));
  const comNcm = rows.filter(l => Array.isArray(l.ncm) && l.ncm.length);
  const lc = new Map();
  rows.forEach(l => (Array.isArray(l.lc116) ? l.lc116 : []).forEach(x => {
    if (!x || !x.lc) return;
    if (!lc.has(x.lc)) lc.set(x.lc, []);
    lc.get(x.lc).push({ codigo: l.codigo, n: Math.max(1, Math.round(num(x.n) || (Array.isArray(x.nbs) ? x.nbs.length : 1))) });
  }));
  const versao = rows.find(l => l.base_versao)?.base_versao || '';
  const data = rows.find(l => l.base_data)?.base_data || '';
  return { porCodigo, comNcm, lc, versao, data, dia };
}

/** A regra da tabela oficial pra um NCM (8 dígitos) contra os vínculos de uma classificação ([{ c, a, x }]).
 *  Devolve null (não cabe) ou { link, tam }: o vínculo mais específico que vale, pra mostrar o item do anexo. */
export function ncmCabe(ncm, links) {
  const n = dig(ncm);
  if (n.length !== 8 || !Array.isArray(links)) return null;
  const cobre = links.filter(v => v && v.c && n.startsWith(String(v.c)));
  if (!cobre.length) return null;
  const excecao = v => (Array.isArray(v.x) ? v.x : []).some(e => e && n.startsWith(String(e)));
  const temExcecao = cobre.some(excecao);
  const semExcecaoNenhuma = cobre.filter(v => !(Array.isArray(v.x) && v.x.length));
  if (temExcecao && !semExcecaoNenhuma.length) return null;
  const valem = temExcecao ? semExcecaoNenhuma : cobre;
  const link = valem.reduce((a, b) => (String(b.c).length > String(a.c).length ? b : a));
  return { link, tam: String(link.c).length };
}

/** O texto curto do tratamento de uma classificação: "Tributação integral", "Redução de 60%", "Alíquota zero"… */
export function tratamento(l) {
  if (!l) return '';
  const cst = String(l.cst || '');
  const rc = num(l.reducao_cbs), ri = num(l.reducao_ibs);
  if (cst === '000') return 'Tributação integral';
  if (cst.startsWith('2')) {
    if (rc === 100 && ri === 100) return 'Alíquota zero';
    if (rc === ri) return `Redução de ${String(rc).replace('.', ',')}%`;
    return `Redução de ${String(rc).replace('.', ',')}% da CBS e ${String(ri).replace('.', ',')}% do IBS`;
  }
  if (cst === '400') return 'Isenção';
  if (cst === '410') return 'Sem incidência';
  if (cst.startsWith('5')) return cst === '550' ? 'Suspensão' : 'Diferimento';
  if (cst === '620') return 'Tributação monofásica';
  if (cst === '800' || cst === '810' || cst === '820') return 'Sem destaque (regime próprio)';
  return String(l.cst_descricao || cst);
}

/** Em que faixa o item entra na conta das vendas por tratamento. */
export function faixaDoTratamento(l) {
  if (!l) return 'conferir';
  const cst = String(l.cst || '');
  if (cst === '000') return 'integral';
  if (cst.startsWith('2')) {
    const rc = num(l.reducao_cbs);
    if (rc === 100 && num(l.reducao_ibs) === 100) return 'zero';
    return 'reducao';
  }
  if (cst === '410' || cst === '400') return 'sem';
  return 'outra';
}

function resumoDaLinha(l, extra = {}) {
  return {
    codigo: l.codigo,
    cst: String(l.cst || ''),
    descricao: l.descricao || '',
    reducao: { cbs: num(l.reducao_cbs), ibs: num(l.reducao_ibs) },
    credito: !!(l.credito_cbs || l.credito_ibs),
    tratamento: tratamento(l),
    faixa: faixaDoTratamento(l),
    ...extra
  };
}

function alternativa(tab, codigo, quando, anexo) {
  const l = tab.porCodigo.get(codigo);
  if (!l) return null;
  const a = { codigo, cst: String(l.cst || ''), descricao: l.descricao || '', tratamento: tratamento(l), quando: quando || '' };
  if (anexo) { a.anexo = anexo; a.anexoTexto = (l.anexo_itens && l.anexo_itens[anexo]) || ''; }
  return a;
}

function resultado(tab, codigo, { situacao = 'ok', motivo = '', como = 'ncm', anexo = null, alternativas = [] } = {}) {
  const l = tab.porCodigo.get(codigo) || tab.porCodigo.get('000001');
  if (!l) return { codigo, cst: '', descricao: '', reducao: { cbs: 0, ibs: 0 }, credito: true, tratamento: '', faixa: 'conferir', situacao: 'atencao', motivo: 'A tabela oficial não foi carregada.', como, alternativas: [] };
  const anexoTexto = anexo ? ((l.anexo_itens && l.anexo_itens[anexo]) || '') : '';
  const vistos = new Set([l.codigo]);
  const alts = alternativas.filter(a => a && !vistos.has(a.codigo) && vistos.add(a.codigo));
  return resumoDaLinha(l, { situacao, motivo, como, anexo, anexoTexto, alternativas: alts });
}

// as classificações de alimento (Anexos I, XV e VII): no capítulo de alimento (01 a 24), passam na frente das de nicho
// (nutrição enteral, dispositivo médico) e dos vínculos genéricos de capítulo (as sementes do Anexo IX cobrem capítulos
// inteiros); no empate, esta ordem
const COMIDA = new Set(['200003', '200014', '200034']);
const PREFERENCIA = ['200003', '200014', '200034', '200035', '200013', '200053', '200038', '200031', '200007', '200030', '200004', '200033'];
const pref = c => { const i = PREFERENCIA.indexOf(c); return i < 0 ? 99 : i; };

/** Os candidatos da tabela oficial pra um NCM de 8 dígitos, num tipo de documento: { gerais, condicionais }, os gerais na
 *  ordem da sugestão. */
export function candidatosDoNcm(ncm, tab, dfe = 'NF-e') {
  const n = dig(ncm);
  const gerais = [], condicionais = [];
  for (const l of tab.comNcm) {
    if (dfe && Array.isArray(l.dfe) && l.dfe.length && !l.dfe.includes(dfe)) continue;
    const r = ncmCabe(n, l.ncm);
    if (!r) continue;
    const c = { codigo: l.codigo, tam: r.tam, anexo: r.link.a || null };
    (CONDICIONAIS.has(l.codigo) ? condicionais : gerais).push(c);
  }
  const alimento = Number(n.slice(0, 2)) <= 24;
  const prio = c => (alimento && COMIDA.has(c.codigo) && c.tam >= 4 ? 1 : 0);
  gerais.sort((a, b) => prio(b) - prio(a) || b.tam - a.tam || pref(a.codigo) - pref(b.codigo) || a.codigo.localeCompare(b.codigo));
  return { gerais, condicionais };
}

// o NCM de "outros" (o fim 90.90, 99.00…): o NCM cobre muita coisa, e o anexo só um produto dele (o pão francês no 1905.90.90,
// as fórmulas infantis no 2106.90.90). Ali a descrição do produto decide: sem nada em comum com o começo do texto do anexo,
// a sugestão é a tributação integral, com o anexo de alternativa.
const NCM_DE_OUTROS = /(9090|9099|9990|9999|9000|9900)$/;
const VAZIAS = new Set(['comumente', 'denominado', 'denominada', 'produtos', 'demais', 'outros', 'outras', 'mesmo', 'mesma', 'inclusive', 'classificado', 'classificados', 'classificadas']);
const raizes = s => new Set((semAcento(s).match(/[a-z]{5,}/g) || []).filter(w => !VAZIAS.has(w)).map(w => w.slice(0, 6)));
/** O começo do texto do anexo (o nome do produto, antes da primeira vírgula ou da lista dos códigos). */
export function cabecaDoAnexo(texto) {
  const s = String(texto || '');
  const i = semAcento(s).search(/,| classificad| do codigo| dos codigos| nos codigos| da posicao| das posicoes/);
  return (i > 0 ? s.slice(0, i) : s.slice(0, 80)).trim();
}
/** A descrição do produto tem alguma palavra do começo do texto do anexo? (sem o texto, ou sem palavra no começo dele: sim) */
export function descricaoConfere(descricao, textoAnexo) {
  const a = raizes(cabecaDoAnexo(textoAnexo));
  if (!a.size) return true;
  for (const w of raizes(descricao)) if (a.has(w)) return true;
  return false;
}

/** A classificação de um produto pelo NCM (a sugestão da tabela oficial). perfil: { bares } (a empresa é do grupo 56);
 *  descricao: a do item, que decide no NCM de "outros". */
export function classificarNcm(ncm, tab, { dfe = 'NF-e', perfil = {}, descricao = '' } = {}) {
  const n = dig(ncm);
  const cap = n.slice(0, 2);
  // o regime de bares e restaurantes (LC 214, arts. 273 a 276): o alimento e a bebida não alcoólica preparados no
  // estabelecimento; a bebida revendida pronta segue o NCM, e a alcoólica é tributação integral
  if (perfil.bares && (dfe === 'NF-e' || dfe === 'NFC-e') && tab.porCodigo.has('200047') && cap !== '22') {
    const pelo = n.length === 8 ? classificarNcm(n, tab, { dfe, descricao }) : null;
    const alts = [];
    if (pelo && pelo.codigo !== '200047') alts.push({ codigo: pelo.codigo, cst: pelo.cst, descricao: pelo.descricao, tratamento: pelo.tratamento, quando: 'se o produto for revendido pronto, sem preparo no estabelecimento' });
    return resultado(tab, '200047', { situacao: 'conferir', como: 'perfil', alternativas: alts,
      motivo: 'Regime de bares e restaurantes: redução de 40% para o alimento preparado no estabelecimento. O produto revendido pronto segue a classificação do NCM.' });
  }
  if (n.length !== 8 || /^0+$/.test(n)) {
    return resultado(tab, '000001', { situacao: 'atencao', como: 'padrao',
      motivo: 'O item está sem o NCM de 8 dígitos: sem ele, a tabela oficial não reconhece redução. Corrija o NCM no cadastro do produto.' });
  }
  const { gerais, condicionais } = candidatosDoNcm(n, tab, dfe);
  const altsCond = condicionais.map(c => alternativa(tab, c.codigo, 'depende de quem compra ou de quem vende', c.anexo));
  const doAnexo = (g, quando) => alternativa(tab, g.codigo, quando || 'se o produto for o descrito neste anexo', g.anexo);
  if (perfil.bares && cap === '22') {
    const alcool = /^220[3-8]/.test(n);
    const base = gerais.length ? gerais[0].codigo : '000001';
    return resultado(tab, base, { situacao: alcool ? 'ok' : 'conferir', como: 'perfil', anexo: gerais[0]?.anexo || null,
      alternativas: alcool ? altsCond : [alternativa(tab, '200047', 'se a bebida for preparada no estabelecimento (um suco natural, por exemplo)'), ...altsCond],
      motivo: alcool ? 'Bebida alcoólica: fora do regime de bares e restaurantes, tributação integral.'
        : 'Bebida revendida pronta: segue a classificação do NCM. Preparada no estabelecimento, entra no regime de bares e restaurantes (200047).' });
  }
  // o medicamento (3003 e 3004): a redução é pelo registro na Anvisa, não pelo NCM (a tabela não tem vínculo de NCM pros
  // medicamentos); os anexos que o NCM alcança ficam de alternativa
  if (/^300[34]/.test(n) && tab.porCodigo.has('200032')) {
    return resultado(tab, '200032', { situacao: 'conferir', como: 'ncm',
      alternativas: [alternativa(tab, '200009', 'se o medicamento estiver na lista da alíquota zero (Anexo XIV)'), ...gerais.map(g => doAnexo(g)),
        alternativa(tab, '000001', 'se o produto não tiver registro na Anvisa'), ...altsCond],
      motivo: 'Medicamento: redução de 60% se registrado na Anvisa (ou manipulado), e alíquota zero se estiver na lista do Anexo XIV. Confira o registro.' });
  }
  if (!gerais.length) {
    if (Number(cap) >= 1 && Number(cap) <= 14 && tab.porCodigo.has('200036')) {
      return resultado(tab, '000001', { situacao: 'conferir', como: 'ncm',
        alternativas: [alternativa(tab, '200036', 'se o produto for in natura (sem industrialização)'), ...altsCond],
        motivo: 'O NCM não está nos anexos de redução. Se o produto for agropecuário in natura, a redução é de 60% (200036).' });
    }
    return resultado(tab, '000001', { situacao: 'ok', como: 'ncm', alternativas: altsCond,
      motivo: altsCond.length ? 'Tributação integral; a tabela oficial prevê tratamento diferente só para alguns compradores.' : 'O NCM não está nos anexos de redução da tabela oficial.' });
  }
  const top = gerais[0];
  const linhaTop = tab.porCodigo.get(top.codigo);
  const textoTop = (top.anexo && linhaTop?.anexo_itens?.[top.anexo]) || '';
  // concorre o outro anexo com vínculo de 4 dígitos ou mais; o de capítulo inteiro (2 dígitos) só fica de alternativa
  const concorrentes = gerais.slice(1).filter(g => g.tam >= 4);
  const empate = concorrentes.length && concorrentes[0].tam === top.tam && !(Number(cap) <= 24 && COMIDA.has(top.codigo) && !COMIDA.has(concorrentes[0].codigo));
  const condicao = PALAVRAS_DE_CONDICAO.test(semAcento(textoTop));
  const outras = gerais.slice(1).map(g => doAnexo(g));
  // o NCM de "outros" com a descrição que não lembra o produto do anexo: tributação integral, o anexo de alternativa
  if (descricao && NCM_DE_OUTROS.test(n) && linhaTop && faixaDoTratamento(linhaTop) !== 'integral' && !descricaoConfere(descricao, textoTop)) {
    return resultado(tab, '000001', { situacao: 'conferir', como: 'ncm',
      alternativas: [doAnexo(top, `se o produto for: ${cabecaDoAnexo(textoTop)}`), ...outras, ...altsCond],
      motivo: `O NCM é de "outros" e alcança muitos produtos; a redução do anexo vale só para: ${cabecaDoAnexo(textoTop)}. A descrição do item não parece com ele: confira.` });
  }
  const alts = [...outras];
  if (condicao || concorrentes.length) alts.push(alternativa(tab, '000001', 'se o produto não for o descrito no anexo'));
  alts.push(...altsCond);
  let situacao = 'ok', motivo = top.anexo ? `NCM no anexo da redução (item ${top.anexo}).` : 'NCM na tabela oficial.';
  if (concorrentes.length) {
    situacao = 'conferir';
    motivo = empate ? 'O NCM aparece com a mesma precisão em mais de um anexo: confira qual descreve o produto.'
      : 'O NCM aparece em mais de um anexo: confira qual descreve o produto.';
  } else if (condicao) {
    situacao = 'conferir';
    motivo = 'A redução vale só para o produto descrito no anexo (o NCM sozinho não basta): confira a descrição.';
  }
  return resultado(tab, top.codigo, { situacao, motivo, como: 'ncm', anexo: top.anexo, alternativas: alts });
}

/** O item da LC 116 a partir do código de tributação nacional da NFS-e (6 dígitos: item, subitem e desdobramento). */
export function itemDaLc(codigo) {
  const c = dig(codigo);
  if (c.length !== 6) return '';
  if (c.startsWith('99')) return `99.${c.slice(2, 4)}.${c.slice(4, 6)}`;
  return `${Number(c.slice(0, 2))}.${c.slice(2, 4)}`;
}

/** A classificação de um serviço (NFS-e) pelo código de tributação nacional. */
export function classificarServico(codigo, tab) {
  const lc = itemDaLc(codigo);
  if (!lc) {
    return { ...resultado(tab, '000001', { situacao: 'atencao', como: 'padrao',
      motivo: 'A nota está sem o código de tributação nacional do serviço: sem ele, não há como achar a classificação.' }), lc: '' };
  }
  const todos = (tab.lc.get(lc) || []).filter(c => {
    const l = tab.porCodigo.get(c.codigo);
    return l && (!Array.isArray(l.dfe) || !l.dfe.length || l.dfe.includes('NFS-e'));
  });
  const gerais = todos.filter(c => !CONDICIONAIS.has(c.codigo)).sort((a, b) => b.n - a.n || (a.codigo === '000001' ? -1 : b.codigo === '000001' ? 1 : a.codigo.localeCompare(b.codigo)));
  const altsCond = todos.filter(c => CONDICIONAIS.has(c.codigo)).map(c => alternativa(tab, c.codigo, 'depende de quem contrata o serviço'));
  if (!gerais.length) {
    return { ...resultado(tab, '000001', { situacao: 'ok', como: 'servico', alternativas: altsCond,
      motivo: `O item ${lc} da LC 116 não tem tratamento diferente na tabela oficial.` }), lc };
  }
  const top = gerais[0];
  const outras = gerais.slice(1).map(g => alternativa(tab, g.codigo, 'conforme o código NBS do serviço'));
  const sempre = SERVICO_SEMPRE_CONFERIR.has(top.codigo);
  const alts = [...outras];
  if (top.codigo !== '000001' && (sempre || gerais.length > 1) && !gerais.some(g => g.codigo === '000001')) alts.push(alternativa(tab, '000001', 'se o serviço não cumprir os requisitos da redução'));
  alts.push(...altsCond);
  let situacao = 'ok';
  let motivo = top.codigo === '000001' ? `O item ${lc} da LC 116 é de tributação integral na tabela oficial.`
    : `Pela tabela oficial, o item ${lc} da LC 116 corresponde a esta classificação.`;
  // a classificação que é a de quase todos os códigos NBS do item (3 vezes a seguinte, ou mais) vale sem conferência
  const domina = gerais.length > 1 && top.n >= 3 * gerais[1].n;
  if (domina) motivo = `Na maior parte dos códigos NBS do item ${lc} da LC 116, esta é a classificação; as outras valem só para o serviço delas.`;
  if (gerais.length > 1 && !domina) {
    situacao = 'conferir';
    motivo = `O item ${lc} da LC 116 tem mais de uma classificação na tabela oficial, conforme o código NBS do serviço: confira qual é a do serviço prestado.`;
  }
  if (sempre) {
    situacao = 'conferir';
    motivo = MOTIVO_SERVICO[top.codigo] || 'A redução depende de requisitos além do código do serviço: confira.';
  }
  return { ...resultado(tab, top.codigo, { situacao, motivo, como: 'servico', alternativas: alts }), lc };
}

const MOTIVO_SERVICO = {
  '200052': 'Redução de 30% só para a sociedade de profissionais habilitados que cumpra os requisitos do art. 127 da LC 214/2025; sem eles, tributação integral.',
  '200045': 'Operação com bem imóvel em projeto de reabilitação urbana: regime específico, com requisitos próprios. Confira.',
  '200046': 'Operação com bem imóvel: regime específico (LC 214/2025, arts. 251 e seguintes), com redução e redutores próprios. Confira.',
  '200026': 'Locação de imóvel em zona reabilitada: regime específico. Confira.',
  '200027': 'Locação, cessão ou arrendamento de imóvel: regime específico, com redução própria. Confira.',
  '200048': 'Hotelaria e parques: regime específico, com redução de 40%. Confira se a empresa é desse regime.',
  '200051': 'Agência de turismo: regime específico, com redução de 40%. Confira se a empresa é desse regime.',
  '820007': 'Serviço financeiro: regime específico, sem destaque na nota. Confira.',
  '200039': 'Produção nacional artística, cultural, de eventos ou jornalística: redução de 60% com requisitos próprios. Confira.',
  '200044': 'Segurança da informação e cibernética: redução com requisitos sobre a sociedade. Confira.'
};

// ---------- as naturezas pelo CFOP ----------
const SUFIXOS_VENDA = new Set([...Array.from({ length: 25 }, (_, i) => String(101 + i)), '401', '402', '403', '405', '551',
  ...Array.from({ length: 17 }, (_, i) => String(651 + i)), '932', '933']);
// a devolução tem códigos diferentes na saída (5/6/7xxx) e na entrada (1/2/3xxx): o 1556 é compra de uso e consumo, e o
// 5556 a devolução dela
const SUFIXOS_DEVOLUCAO = new Set(['201', '202', '203', '204', '205', '206', '207', '208', '209', '210', '410', '411', '412', '413', '503', '553', '555', '556', '660', '661', '662']);
const SUFIXOS_DEVOLUCAO_ENTRADA = new Set(['201', '202', '203', '204', '205', '206', '207', '208', '209', '410', '411', '503', '504', '553', '660', '661', '662']);
const SUFIXOS_TRANSFERENCIA = new Set(['151', '152', '153', '155', '156', '157', '158', '159', '408', '409', '552', '557', '658', '659']);
const SUFIXOS_COMPRA = new Set(['101', '102', '111', '113', '116', '117', '118', '120', '121', '122', '124', '125', '126', '128',
  '401', '403', '406', '407', '551', '556', '651', '652', '653', '933']);

/** A natureza de um item de venda pelo CFOP: venda, exportacao, bonificacao, amostra, transferencia, devolucao, remessa ou outra. */
export function naturezaDaSaida(cfop, finalidade) {
  const c = dig(cfop);
  if (Number(finalidade) === 4) return 'devolucao';
  if (c.length !== 4) return 'venda';
  const s = c.slice(1);
  if (c[0] === '7') return SUFIXOS_DEVOLUCAO.has(s) ? 'devolucao' : 'exportacao';
  if (s === '910') return 'bonificacao';
  if (s === '911') return 'amostra';
  if (SUFIXOS_TRANSFERENCIA.has(s)) return 'transferencia';
  if (SUFIXOS_DEVOLUCAO.has(s)) return 'devolucao';
  if (SUFIXOS_VENDA.has(s)) return 'venda';
  if (s.startsWith('9')) return 'remessa';
  return 'outra';
}

/** O item de uma compra é compra de verdade (dá crédito)? Pelo CFOP do fornecedor (5/6xxx) ou o da nota de entrada da
 *  própria empresa (1/2/3xxx). Devolve a natureza: compra, importacao, bonificacao, devolucao, transferencia, remessa ou outra. */
export function naturezaDaCompra(cfop, finalidade) {
  const c = dig(cfop);
  if (Number(finalidade) === 4) return 'devolucao';
  if (c.length !== 4) return 'compra';
  const s = c.slice(1);
  if (c[0] === '5' || c[0] === '6') {
    const nat = naturezaDaSaida(c, finalidade);
    return nat === 'venda' ? 'compra' : nat === 'exportacao' ? 'outra' : nat === 'amostra' ? 'bonificacao' : nat;
  }
  if (c[0] === '3') return 'importacao';
  if (c[0] === '1' || c[0] === '2') {
    if (s === '910' || s === '911') return 'bonificacao';
    if (SUFIXOS_TRANSFERENCIA.has(s)) return 'transferencia';
    if (SUFIXOS_DEVOLUCAO_ENTRADA.has(s)) return 'devolucao';
    if (SUFIXOS_COMPRA.has(s)) return 'compra';
    if (s.startsWith('9')) return 'remessa';
    return 'outra';
  }
  return 'outra';
}

const ROTULO_NATUREZA = {
  venda: 'Venda', exportacao: 'Exportação', bonificacao: 'Bonificação', amostra: 'Amostra grátis', transferencia: 'Transferência',
  devolucao: 'Devolução', remessa: 'Remessa', outra: 'Outra operação', compra: 'Compra', importacao: 'Importação'
};
export const rotuloDaNatureza = n => ROTULO_NATUREZA[n] || n;

/** A classificação de um item de saída: pela natureza do CFOP e, na venda, pelo NCM. */
export function classificarSaida(item, nota, tab, { perfil = {} } = {}) {
  const dfe = DFE_DO_MODELO[String(nota.modelo || '55')] || 'NF-e';
  if (dfe === 'NFS-e') return classificarServico(item.codigo, tab);
  const nat = naturezaDaSaida(item.cfop, nota.finalidade);
  if (nat === 'exportacao') return resultado(tab, '410004', { como: 'cfop', motivo: 'Exportação: sem incidência de IBS e CBS (imunidade).' });
  if (nat === 'bonificacao') return resultado(tab, '410001', { situacao: 'conferir', como: 'cfop', alternativas: [alternativa(tab, '000001', 'se a bonificação depender de evento posterior ou não constar na nota da venda')],
    motivo: 'Bonificação sem incidência se constar na própria nota da venda e não depender de evento posterior.' });
  if (nat === 'amostra') return resultado(tab, '410003', { situacao: 'conferir', como: 'cfop', motivo: 'Amostra grátis sem contraprestação: sem incidência. Confira.' });
  if (nat === 'transferencia') return resultado(tab, '410002', { como: 'cfop', motivo: 'Transferência entre estabelecimentos da mesma empresa: sem incidência.' });
  if (nat === 'remessa' || nat === 'outra') return resultado(tab, '410999', { situacao: 'conferir', como: 'cfop', alternativas: [alternativa(tab, '000001', 'se houver fornecimento oneroso')],
    motivo: 'Remessa ou outra operação sem venda: confira se a operação tem IBS e CBS.' });
  if (nat === 'devolucao') return { ...resultado(tab, '000001', { situacao: 'ok', como: 'cfop', motivo: 'Devolução: segue a classificação da nota de origem.' }), devolucao: true };
  return classificarNcm(item.ncm, tab, { dfe, perfil, descricao: item.descricao || '' });
}

// ---------- o crédito das compras ----------
/** O regime do fornecedor de uma nota de compra: normal, simples, mei, pf ou desconhecido. */
export function regimeDoFornecedor(nota, docEmpresa) {
  const emit = dig(nota.emit_doc);
  const propria = docEmpresa && emit && (emit === dig(docEmpresa) || (emit.length === 14 && dig(docEmpresa).length === 14 && emit.slice(0, 8) === dig(docEmpresa).slice(0, 8)));
  // a nota de entrada que a própria empresa emitiu (a compra do produtor rural, por exemplo): o fornecedor é o destinatário
  const doc = propria ? dig(nota.dest_doc) : emit;
  if (doc.length === 11) return 'pf';
  // a importação (o fornecedor de fora, sem documento) e a entrada própria de uma empresa: o regime não vem na nota
  if (propria) return 'desconhecido';
  const crt = Number(nota.emit_crt);
  if (crt === 3) return 'normal';
  if (crt === 1 || crt === 2) return 'simples';
  if (crt === 4) return 'mei';
  return 'desconhecido';
}
export const ROTULO_REGIME = { normal: 'Regime normal', simples: 'Simples Nacional', mei: 'MEI', pf: 'Pessoa física', desconhecido: 'Regime não informado' };

const CAP_USO_PESSOAL = /^(71|93|97|24)|^220[3-8]/;
const COMBUSTIVEL = /^(2710|2711|220710|220720|380610)/;

/** O crédito de um item de compra. Devolve { base, cheio, estimado, maximo, semCredito, motivo, presumido, aliquota }. */
export function creditoDoItem({ item, nota, classe, aliq = ALIQ_PADRAO, regime, comercio = false }) {
  const nfse = String(nota.modelo) === 'nfse';
  const base = r2(Math.max(0, num(item.valor_total) - num(item.desconto) - (nfse ? 0 : num(item.icms_valor))));
  const zero = { base, cheio: 0, estimado: 0, maximo: 0, aliquota: 0 };
  const nat = nfse ? 'compra' : naturezaDaCompra(item.cfop, nota.finalidade);
  if (nat !== 'compra' && nat !== 'importacao') return { ...zero, semCredito: true, motivo: `${rotuloDaNatureza(nat)}: não é compra, não dá crédito.` };
  const ncm = dig(item.ncm);
  if (!nfse && (COMBUSTIVEL.test(ncm) || String(classe?.codigo || '').startsWith('620'))) {
    return { ...zero, semCredito: true, motivo: 'Combustível: o crédito segue o regime monofásico (fora da estimativa).' };
  }
  if (!nfse && !comercio && CAP_USO_PESSOAL.test(ncm)) {
    return { ...zero, semCredito: true, motivo: 'Bem de uso e consumo pessoal: só dá crédito se for revenda ou insumo da atividade (LC 214/2025, art. 57).' };
  }
  if (classe && !classe.credito) {
    return { ...zero, semCredito: true, motivo: `A venda do fornecedor não tem IBS e CBS a creditar (${(classe.tratamento || 'sem tributo').toLowerCase()}).` };
  }
  const rc = num(classe?.reducao?.cbs), ri = num(classe?.reducao?.ibs);
  const aliquota = r2(num(aliq.cbs) * (1 - rc / 100) + num(aliq.ibs) * (1 - ri / 100));
  if (aliquota <= 0) return { ...zero, semCredito: true, motivo: 'A venda do fornecedor tem alíquota zero de IBS e CBS: sem crédito.' };
  const cheio = r2(base * aliquota / 100);
  if (regime === 'mei') return { ...zero, aliquota, semCredito: true, motivo: 'Fornecedor MEI: a compra não dá crédito.' };
  if (regime === 'pf') return { ...zero, aliquota, semCredito: true, presumido: true, motivo: 'Fornecedor pessoa física: sem crédito na nota, mas pode haver crédito presumido (produtor rural, transportador autônomo, resíduos e bens usados: LC 214/2025, arts. 168 a 171).' };
  if (nat === 'importacao') return { base, cheio, estimado: cheio, maximo: cheio, aliquota, motivo: 'Importação: o crédito é o do IBS e da CBS pagos no desembaraço.' };
  if (regime === 'normal') return { base, cheio, estimado: cheio, maximo: cheio, aliquota };
  const estimado = r2(cheio * FRACAO_SIMPLES);
  return { base, cheio, estimado, maximo: cheio, aliquota, motivo: regime === 'simples'
    ? 'Fornecedor do Simples: o crédito é só a parte do IBS e da CBS paga no DAS (estimada em 15% do crédito cheio); cheio, se ele optar pelo regime regular.'
    : 'O regime do fornecedor não veio na nota: a estimativa considera o Simples; cheio, se for do regime regular.' };
}

// ---------- a análise inteira ----------
const chaveDoProduto = it => `${String(it.codigo || '').trim() || semAcento(it.descricao).trim()}|${dig(it.ncm)}`;
const ehComercio = cnae => /^(10|11|46|47|56)/.test(dig(cnae));

/** O mês (AAAA-MM) da nota pra análise: a venda pela emissão; a compra pela entrada; a NFS-e pela competência. */
export function mesDaNota(nota) {
  const d = String((nota.tipo === 'entrada' && nota.data_entrada) || (nota.modelo === 'nfse' && nota.data_competencia) || nota.data_emissao || '');
  return d.slice(0, 7);
}

/** Os meses de 'AAAA-MM' a 'AAAA-MM' (inclusive). */
export function mesesEntre(de, ate) {
  const out = [];
  if (!/^\d{4}-\d{2}$/.test(de || '') || !/^\d{4}-\d{2}$/.test(ate || '') || de > ate) return out;
  let [a, m] = de.split('-').map(Number);
  while (out.length < 60) {
    const k = `${a}-${String(m).padStart(2, '0')}`;
    out.push(k);
    if (k === ate) break;
    m++; if (m > 12) { m = 1; a++; }
  }
  return out;
}

/** O período padrão: os 3 meses fechados antes do mês de hoje ('AAAA-MM-DD'). */
export function periodoPadrao(hoje) {
  const [a, m] = String(hoje).slice(0, 7).split('-').map(Number);
  const mes = (aa, mm) => { while (mm < 1) { mm += 12; aa--; } return `${aa}-${String(mm).padStart(2, '0')}`; };
  return { de: mes(a, m - 3), ate: mes(a, m - 1) };
}

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const nomeDoMes = m => MESES[(Number(String(m).split('-')[1]) || 1) - 1];
const mesExtenso = m => `${nomeDoMes(m)} de ${Number(String(m).split('-')[0])}`;
const mesmoAno = (a, b) => a.slice(0, 4) === b.slice(0, 4);
/** O período por extenso: "outubro de 2026", "outubro e novembro de 2026", "setembro a novembro de 2026", "dezembro de 2026 a
 *  fevereiro de 2027". */
export function periodoPorExtenso(de, ate) {
  if (!de || !ate) return '';
  if (de === ate) return mesExtenso(de);
  return `${mesmoAno(de, ate) ? nomeDoMes(de) : mesExtenso(de)} ${mesesEntre(de, ate).length === 2 ? 'e' : 'a'} ${mesExtenso(ate)}`;
}
/** Os meses de uma lista, em ordem: os seguidos, como o período; com um mês de fora no meio, um por um. */
export function mesesPorExtenso(ms = []) {
  if (!ms.length) return '';
  const ult = ms[ms.length - 1];
  if (mesesEntre(ms[0], ult).length === ms.length) return periodoPorExtenso(ms[0], ult);
  const nomes = ms.map((m, i) => (i < ms.length - 1 && mesmoAno(m, ms[i + 1]) ? nomeDoMes(m) : mesExtenso(m)));
  return `${nomes.slice(0, -1).join(', ')} e ${nomes[nomes.length - 1]}`;
}

// ---------- os meses com as notas de compra inteiras (22/12/2026) ----------
// A ponte do Domínio só alcança o XML das compras dos últimos dois meses e pouco: na maior parte das empresas as notas começam
// no fim de setembro ou de outubro de 2026, e o crédito das compras dividido por todos os meses do período dava uma média por
// mês menor que a de verdade. A média passa a usar só os meses com as notas inteiras, e a tela e o relatório dizem quais.

const RX_DIA = /^\d{4}-\d{2}-\d{2}$/;
const DIA_MS = 864e5;
const diasEntre = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / DIA_MS);
const maisDias = (d, n) => new Date(Date.parse(d) + n * DIA_MS).toISOString().slice(0, 10);
const primeiroDoMes = (m, mais = 0) => { const [a, mm] = m.split('-').map(Number); return new Date(Date.UTC(a, mm - 1 + mais, 1)).toISOString().slice(0, 10); };
const fimDoMes = m => maisDias(primeiroDoMes(m, 1), -1);
const maisTarde = (a, b) => (a > b ? a : b), maisCedo = (a, b) => (a < b ? a : b);

const DIAS_PRA_SABER = 3;     // com menos dias de compra que isto, não dá pra dizer se falta nota
const DIAS_QUE_FALTAM = 5;    // até 5 dias sem as notas não deixam o mês pela metade
const TODO_MES = 31;          // quem nunca ficou mais que isto sem comprar compra todo mês: o mês vazio é nota que falta
const BURACO = { dias: 10, vao: 25, vezes: 3 };   // o mês que ficou sem importar, no meio dos outros

/**
 * Os meses do período que entram na média por mês das compras: { meses, desde, ate, vazios, emCurso }.
 *   desde / ate: o dia em que as notas de compra de mercadoria começam ou terminam, quando é no meio do período (senão, null);
 *   vazios: os dias do período sem nota nenhuma, [{ de, ate }] — o mês que ninguém importou, ou que ainda não chegou;
 *   emCurso: o primeiro mês do período que ainda não terminou (senão, null): ele e os seguintes ficam fora.
 * Quem compra de 20 em 20 dias não está com as notas pela metade porque passou 15 sem comprar: a régua é o maior intervalo entre
 * os dias de compra da própria empresa — o dobro dele pra dizer que as notas começam depois (as de antes do período também são
 * lidas), o triplo pra dizer que terminam antes. A NFS-e não conta (vem do Ambiente Nacional, desde janeiro), nem a nota de
 * entrada que a própria empresa emitiu.
 */
export function mesesDaMedia({ notas = [], periodo = {}, hoje = '', documento = '' } = {}) {
  const ms = mesesEntre(periodo.de, periodo.ate);
  const mesDeHoje = RX_DIA.test(hoje) ? hoje.slice(0, 7) : '9999-12';
  const fechados = ms.filter(m => m < mesDeHoje);
  const r = { meses: fechados, desde: null, ate: null, vazios: [], emCurso: ms.find(m => m >= mesDeHoje) || null };
  if (!fechados.length) return r;
  const inicio = primeiroDoMes(fechados[0]), fim = fimDoMes(fechados[fechados.length - 1]);
  const dias = [...new Set(notas.filter(n => n.tipo === 'entrada' && String(n.modelo) !== 'nfse' && !mesmaEmpresa(n.emit_doc, documento))
    .map(n => String(n.data_entrada || n.data_emissao || '').slice(0, 10)).filter(d => RX_DIA.test(d)))].sort();
  if (dias.length < DIAS_PRA_SABER) return r;

  const vaos = dias.slice(1).map((d, i) => ({ n: diasEntre(dias[i], d), de: maisDias(dias[i], 1), ate: maisDias(d, -1) })).sort((a, b) => b.n - a.n);
  // o buraco: um ou dois intervalos de quase um mês ou mais, muito maiores que os outros da empresa
  let k = 0;
  if (dias.length >= BURACO.dias) [0, 1].forEach(i => { if (vaos[i].n > BURACO.vao && vaos[i].n > BURACO.vezes * vaos[i + 1].n) k = i + 1; });
  const maior = vaos[k].n, primeira = dias[0], ultima = dias[dias.length - 1];
  const faltas = vaos.slice(0, k).map(v => ({ de: v.de, ate: v.ate, depois: maisDias(v.ate, 1) }));
  if (diasEntre(inicio, primeira) > DIAS_QUE_FALTAM && diasEntre(primeiroDoMes(fechados[0], -1), primeira) > Math.max(7, 2 * maior)) faltas.push({ de: inicio, ate: maisDias(primeira, -1), depois: primeira });
  else if (maior <= TODO_MES && primeira > fimDoMes(fechados[0])) faltas.push({ de: inicio, ate: maisDias(primeiroDoMes(primeira.slice(0, 7)), -1) });
  if (diasEntre(ultima, fim) > Math.max(10, 3 * maior)) faltas.push({ de: maisDias(ultima, 1), ate: fim, antes: ultima });
  else if (maior <= TODO_MES && ultima < primeiroDoMes(fechados[fechados.length - 1])) faltas.push({ de: primeiroDoMes(ultima.slice(0, 7), 1), ate: fim });

  // só o que cai no período; o que encosta no começo diz desde quando as notas são, e o que encosta no fim, até quando
  const noPeriodo = faltas.map(f => ({ ...f, de: maisTarde(f.de, inicio), ate: maisCedo(f.ate, fim) })).filter(f => f.de <= f.ate).sort((a, b) => (a.de < b.de ? -1 : 1));
  for (const f of noPeriodo) {
    if (f.depois && f.de === inicio && f.depois <= fim) r.desde = f.depois;
    else if (f.antes && f.antes >= inicio) r.ate = f.antes;
    else r.vazios.push({ de: f.de, ate: f.ate });
  }
  const falta = m => noPeriodo.reduce((s, f) => {
    const de = maisTarde(f.de, primeiroDoMes(m)), ate = maisCedo(f.ate, fimDoMes(m));
    return s + (de <= ate ? diasEntre(de, ate) + 1 : 0);
  }, 0);
  r.meses = fechados.filter(m => falta(m) <= DIAS_QUE_FALTAM);
  return r;
}

const diaExt = d => String(d).split('-').reverse().join('/');
/**
 * O que dizer da média por mês: na tela, no tom da casa e com o que fazer; no relatório do cliente (formal), sem isso. Vazio
 * quando as notas cobrem o período inteiro. meses: quantos meses o período tem (com um só, não há média).
 */
export function textoDaCobertura(c, { formal = false, meses = 0 } = {}) {
  if (!c || !(c.desde || c.ate || c.vazios.length || c.emCurso)) return '';
  const partes = [];
  const notas = formal ? 'As notas de compra de mercadorias analisadas' : 'As notas de compra de mercadoria';
  if (c.desde && c.ate) partes.push(`${notas} vão de ${diaExt(c.desde)} a ${diaExt(c.ate)}.`);
  else if (c.desde) partes.push(`${notas} começam em ${diaExt(c.desde)}.`);
  else if (c.ate) partes.push(`${notas} terminam em ${diaExt(c.ate)}.`);
  c.vazios.forEach(v => partes.push(formal ? `Não há notas de compra de mercadorias entre ${diaExt(v.de)} e ${diaExt(v.ate)}.` : `Não há nota de compra de mercadoria de ${diaExt(v.de)} a ${diaExt(v.ate)}.`));
  const falta = partes.length > 0;
  if (meses > 1) {
    const um = c.meses.length === 1, quais = mesesPorExtenso(c.meses);
    if (!formal && c.emCurso) partes.push(`${mesExtenso(c.emCurso).replace(/^./, x => x.toUpperCase())} ainda não terminou.`);
    if (!c.meses.length) partes.push(formal ? 'A média mensal não é apresentada, pois nenhum mês do período tem as notas completas.' : 'Nenhum mês do período tem as notas inteiras: a média por mês não aparece.');
    else if (c.meses.length < meses) {
      partes.push(formal ? `A média mensal considera apenas ${um ? 'o mês' : 'os meses'} ${falta ? 'com as notas completas' : (um ? 'já encerrado' : 'já encerrados')}: ${quais}.`
        : `A média por mês usa só ${um ? 'o mês' : 'os meses'} ${falta ? 'com as notas inteiras' : (um ? 'que já terminou' : 'que já terminaram')}: ${quais}.`);
    }
  }
  if (!formal && falta) {
    const quando = c.vazios.length ? (c.desde || c.ate ? 'nos dias que faltam' : 'nesses dias') : c.desde && c.ate ? 'fora desses dias' : c.desde ? 'antes disso' : 'depois disso';
    partes.push(`Se a empresa comprou ${quando}, importe os XML das compras.`);
  }
  return partes.join(' ');
}

// ---------- a empresa que não é cliente (18/12/2026, a Fase 2): as notas lidas dos XML na tela, sem gravar nada ----------

const raizOuDoc = d => (d.length === 14 ? d.slice(0, 8) : d);
const mesmaEmpresa = (a, b) => { const x = dig(a), y = dig(b); return !!x && !!y && (x === y || (x.length === 14 && y.length === 14 && x.slice(0, 8) === y.slice(0, 8))); };
const maisVisto = mapa => [...mapa.entries()].sort((a, b) => b[1] - a[1] || String(a[0]).localeCompare(String(b[0])))[0]?.[0];

/**
 * De quem são as notas lidas dos XML: cada empresa que aparece, como emitente ou como destinatária, com em quantas notas.
 * Num lote de XML de uma empresa, ela está em todas (vende ou compra), então a primeira da lista é a empresa das notas. O
 * CNPJ conta pela raiz (a matriz e as filiais juntas), com o documento e o nome que mais aparecem; o CPF, inteiro. O crt é
 * o das notas que ela emitiu (o regime dela). lidas: [{ doc, itens }], como o parseXml devolve (da NFS-e, cada nota).
 */
export function empresasDasNotas(lidas = []) {
  const porChave = new Map();
  const contar = (documento, nome, emitiu, crt) => {
    const d = dig(documento);
    if (d.length !== 14 && d.length !== 11) return;
    const k = raizOuDoc(d);
    const e = porChave.get(k) || { notas: 0, emitidas: 0, recebidas: 0, docs: new Map(), nomes: new Map(), crts: new Map() };
    e.notas++;
    if (emitiu) {
      e.emitidas++;
      if (crt != null && crt !== '' && Number.isFinite(Number(crt))) e.crts.set(Number(crt), (e.crts.get(Number(crt)) || 0) + 1);
    } else e.recebidas++;
    e.docs.set(d, (e.docs.get(d) || 0) + 1);
    const n = String(nome || '').trim();
    if (n) e.nomes.set(n, (e.nomes.get(n) || 0) + 1);
    porChave.set(k, e);
  };
  for (const l of lidas) {
    const n = (l && l.doc) || {};
    contar(n.emit_doc, n.emit_nome, true, n.emit_crt);
    if (!mesmaEmpresa(n.dest_doc, n.emit_doc)) contar(n.dest_doc, n.dest_nome, false, null);
  }
  return [...porChave.values()].map(e => ({ doc: maisVisto(e.docs), nome: maisVisto(e.nomes) || '', notas: e.notas, emitidas: e.emitidas,
    recebidas: e.recebidas, crt: e.crts.size ? maisVisto(e.crts) : null }))
    .sort((a, b) => b.notas - a.notas || b.emitidas - a.emitidas || String(a.doc).localeCompare(String(b.doc)));
}

/**
 * As notas lidas que são da empresa, no formato que a análise lê, como a importação gravaria: a que ela emitiu é venda (a de
 * entrada que ela mesma emitiu, tpNF 0, é compra) e a que ela recebeu é compra; a matriz e as filiais contam juntas (a raiz
 * do CNPJ). Os ids são da tela (nada é gravado), a nota repetida entra uma vez e o cancelamento lido junto vale.
 */
export function notasDaEmpresa(lidas = [], documento, cancelamentos = new Set()) {
  const notas = [], itens = [], vistas = new Set();
  let deOutra = 0, repetidas = 0;
  for (const l of lidas) {
    const doc = (l && l.doc) || {};
    const tipo = mesmaEmpresa(doc.emit_doc, documento) ? (doc.tp_nf === 0 ? 'entrada' : 'saida') : mesmaEmpresa(doc.dest_doc, documento) ? 'entrada' : null;
    if (!tipo) { deOutra++; continue; }
    const chave = String(doc.chave || '');
    if (chave && vistas.has(chave)) { repetidas++; continue; }
    if (chave) vistas.add(chave);
    const id = 'x' + (notas.length + 1);
    notas.push({ ...doc, id, tipo, status: chave && cancelamentos.has(chave) ? 'cancelada' : (doc.status || 'autorizada') });
    ((l && l.itens) || []).forEach((it, i) => itens.push({ ...it, id: id + '-' + (i + 1), documento_id: id }));
  }
  return { notas, itens, fora: { deOutra, repetidas } };
}

/** Os meses das notas, do primeiro ao último, até `max` meses (os mais recentes). Sem nota com data, null. */
export function periodoDasNotas(notas = [], max = 12) {
  const ms = [...new Set(notas.map(mesDaNota).filter(m => /^\d{4}-(0[1-9]|1[0-2])$/.test(m)))].sort();
  if (!ms.length) return null;
  const ate = ms[ms.length - 1];
  let de = ms[0];
  if (mesesEntre(de, ate).length > max) {
    let [a, m] = ate.split('-').map(Number);
    m -= max - 1;
    while (m < 1) { m += 12; a--; }
    de = `${a}-${String(m).padStart(2, '0')}`;
  }
  return { de, ate };
}

/** Os regimes que a tela oferece pra empresa que não é cliente, e o dela pelo CRT das notas que ela emitiu: 1 e 2, o Simples
 *  Nacional; 4, o MEI; 3, o regime normal (o Presumido ou o Real, que a nota não separa). Sem nota emitida, vazio. */
export const REGIMES_DA_EMPRESA = ['Simples Nacional', 'MEI', 'Presumido ou Real'];
export function regimeDoCrt(crt) {
  if (crt == null || crt === '') return '';
  const c = Number(crt);
  return c === 1 || c === 2 ? 'Simples Nacional' : c === 4 ? 'MEI' : c === 3 ? 'Presumido ou Real' : '';
}

/** A empresa vende bens dos capítulos de uso pessoal (as bebidas, o fumo, as joias): a compra deles é revenda e dá crédito.
 *  Serve à empresa sem o CNAE (a que não é cliente), no lugar do ramo. */
export function vendeUsoPessoal(notas = [], itens = []) {
  const vendas = new Set(notas.filter(n => n.tipo === 'saida' && String(n.modelo) !== 'nfse').map(n => n.id));
  return itens.some(it => vendas.has(it.documento_id) && naturezaDaSaida(it.cfop) === 'venda' && CAP_USO_PESSOAL.test(dig(it.ncm)));
}

/** A análise das notas de uma empresa num período.
 *  notas: as de nf_documentos; itens: os de nf_itens; tabela: prepararTabela(...); empresa: { documento, cnae, regime }
 *  (e, na empresa sem o CNAE, comercio: se ela revende os bens de uso pessoal, vendeUsoPessoal); hoje: 'AAAA-MM-DD', pra média
 *  por mês não contar o mês que ainda não terminou (mesesDaMedia). */
export function analisar({ notas = [], itens = [], tabela, aliq = ALIQ_PADRAO, empresa = {}, periodo = {}, hoje = '' }) {
  const tab = tabela;
  const perfil = { bares: /^56/.test(dig(empresa.cnae)) };
  const comercio = typeof empresa.comercio === 'boolean' && !dig(empresa.cnae) ? empresa.comercio : ehComercio(empresa.cnae);
  const meses = new Set(mesesEntre(periodo.de, periodo.ate));
  const porDoc = new Map();
  const fora = { canceladas: 0, foraDoPeriodo: 0, semItens: 0 };
  for (const n of notas) {
    if (meses.size && !meses.has(mesDaNota(n))) { fora.foraDoPeriodo++; continue; }
    if (n.status && n.status !== 'autorizada') { fora.canceladas++; continue; }
    porDoc.set(n.id, n);
  }
  const itensPorDoc = new Map();
  for (const it of itens) {
    if (!porDoc.has(it.documento_id)) continue;
    if (!itensPorDoc.has(it.documento_id)) itensPorDoc.set(it.documento_id, []);
    itensPorDoc.get(it.documento_id).push(it);
  }

  const cacheNcm = new Map(), cacheServ = new Map();
  const classeDoNcm = (ncm, dfe, p, descricao) => {
    const n = dig(ncm);
    // no NCM de "outros", a descrição do item decide: a chave leva ela
    const k = `${n}|${dfe}|${p.bares ? 1 : 0}|${NCM_DE_OUTROS.test(n) ? semAcento(descricao).trim() : ''}`;
    if (!cacheNcm.has(k)) cacheNcm.set(k, classificarNcm(ncm, tab, { dfe, perfil: p, descricao: descricao || '' }));
    return cacheNcm.get(k);
  };
  const classeDoServico = cod => { const k = dig(cod); if (!cacheServ.has(k)) cacheServ.set(k, classificarServico(cod, tab)); return cacheServ.get(k); };

  const produtos = new Map(), servicos = new Map(), outrasSaidas = new Map();
  const fornecedores = new Map();
  const vendasPara = { empresas: 0, pessoas: 0 };
  const docEmp = dig(empresa.documento);
  let notasVenda = 0, notasCompra = 0, notasMercadoria = 0;
  const creditoDoMes = new Map();   // o crédito das compras de cada mês, pra média dos meses com as notas inteiras

  for (const [id, nota] of porDoc) {
    const its = itensPorDoc.get(id) || [];
    if (!its.length) { fora.semItens++; continue; }
    const dfe = DFE_DO_MODELO[String(nota.modelo || '55')] || 'NF-e';
    const emitDoc = dig(nota.emit_doc);
    const propria = docEmp && emitDoc && (emitDoc === docEmp || (emitDoc.length === 14 && docEmp.length === 14 && emitDoc.slice(0, 8) === docEmp.slice(0, 8)));
    const venda = nota.tipo === 'saida';
    const entradaPropria = nota.tipo === 'entrada' && propria;
    // a nota de entrada que a própria empresa emitiu e que é devolução de venda (o cliente devolveu): fica de fora
    if (venda) {
      notasVenda++;
      const destDoc = dig(nota.dest_doc);
      for (const it of its) {
        const valor = r2(num(it.valor_total) - num(it.desconto));
        if (dfe === 'NFS-e') {
          const classe = classeDoServico(it.codigo);
          const k = `${dig(it.codigo)}`;
          const g = servicos.get(k) || { chave: k, codigo: dig(it.codigo), lc: classe.lc, descricao: it.descricao || '', classe, valor: 0, notas: new Set(), itens: 0 };
          g.valor = r2(g.valor + valor); g.notas.add(id); g.itens++;
          if (!g.descricao && it.descricao) g.descricao = it.descricao;
          servicos.set(k, g);
        } else {
          const nat = naturezaDaSaida(it.cfop, nota.finalidade);
          const classe = nat === 'venda' ? classeDoNcm(it.ncm, dfe, perfil, it.descricao) : classificarSaida(it, nota, tab, { perfil });
          const destino = nat === 'venda' ? produtos : outrasSaidas;
          const k = `${chaveDoProduto(it)}|${nat}`;
          const g = destino.get(k) || { chave: k, codigo: String(it.codigo || '').trim(), descricao: it.descricao || '', ncm: dig(it.ncm), natureza: nat, classe, cfops: new Set(), dfes: new Set(), valor: 0, quantidade: 0, notas: new Set(), itens: 0 };
          g.valor = r2(g.valor + valor); g.quantidade += num(it.quantidade); g.notas.add(id); g.itens++;
          if (it.cfop) g.cfops.add(dig(it.cfop)); g.dfes.add(dfe);
          destino.set(k, g);
          if (nat !== 'venda') continue;
        }
        if (destDoc.length === 14) vendasPara.empresas = r2(vendasPara.empresas + valor);
        else vendasPara.pessoas = r2(vendasPara.pessoas + valor);
      }
      continue;
    }
    // compra: a nota que outro emitiu pra empresa, ou a de entrada que a própria empresa emitiu
    notasCompra++;
    if (dfe !== 'NFS-e') notasMercadoria++;
    const mes = mesDaNota(nota), doMes = creditoDoMes.get(mes) || { estimado: 0, maximo: 0 };
    creditoDoMes.set(mes, doMes);
    const regime = regimeDoFornecedor(nota, docEmp);
    const fDoc = entradaPropria ? dig(nota.dest_doc) : emitDoc;
    const fNome = (entradaPropria ? nota.dest_nome : nota.emit_nome) || '';
    const fk = fDoc || `?${fNome}`;
    const f = fornecedores.get(fk) || { doc: fDoc, nome: fNome, regime, uf: (entradaPropria ? nota.dest_uf : nota.emit_uf) || '', notas: new Set(), valor: 0, base: 0, cheio: 0, estimado: 0, maximo: 0, semCredito: 0, presumido: false, motivos: new Map(), itens: new Map(), servico: dfe === 'NFS-e' };
    for (const it of its) {
      if (entradaPropria && naturezaDaCompra(it.cfop, nota.finalidade) === 'devolucao') continue;
      const classe = dfe === 'NFS-e' ? classeDoServico(it.codigo) : classeDoNcm(it.ncm, dfe === 'NFC-e' ? 'NFC-e' : 'NF-e', {}, it.descricao);
      const cr = creditoDoItem({ item: it, nota, classe, aliq, regime, comercio });
      const valor = r2(num(it.valor_total) - num(it.desconto));
      f.notas.add(id);
      f.valor = r2(f.valor + valor); f.base = r2(f.base + cr.base);
      f.cheio = r2(f.cheio + cr.cheio); f.estimado = r2(f.estimado + cr.estimado); f.maximo = r2(f.maximo + cr.maximo);
      doMes.estimado = r2(doMes.estimado + cr.estimado); doMes.maximo = r2(doMes.maximo + cr.maximo);
      if (cr.semCredito) f.semCredito = r2(f.semCredito + valor);
      if (cr.presumido) f.presumido = true;
      if (cr.motivo) { const m = f.motivos.get(cr.motivo) || { motivo: cr.motivo, valor: 0, itens: 0 }; m.valor = r2(m.valor + valor); m.itens++; f.motivos.set(cr.motivo, m); }
      const ik = dfe === 'NFS-e' ? `s|${dig(it.codigo)}` : chaveDoProduto(it);
      const gi = f.itens.get(ik) || { descricao: it.descricao || '', ncm: dig(it.ncm), codigo: String(it.codigo || ''), classe, valor: 0, base: 0, cheio: 0, estimado: 0, maximo: 0, aliquota: cr.aliquota, motivo: cr.motivo || '', semCredito: !!cr.semCredito, itens: 0 };
      gi.valor = r2(gi.valor + valor); gi.base = r2(gi.base + cr.base); gi.cheio = r2(gi.cheio + cr.cheio);
      gi.estimado = r2(gi.estimado + cr.estimado); gi.maximo = r2(gi.maximo + cr.maximo); gi.itens++;
      f.itens.set(ik, gi);
    }
    fornecedores.set(fk, f);
  }

  // as vendas: os produtos pelo valor, com o que precisa conferir
  const listaProdutos = [...produtos.values()].map(g => ({ ...g, cfops: [...g.cfops].sort(), dfes: [...g.dfes], notas: g.notas.size }))
    .sort((a, b) => b.valor - a.valor || a.descricao.localeCompare(b.descricao));
  const listaServicos = [...servicos.values()].map(g => ({ ...g, notas: g.notas.size })).sort((a, b) => b.valor - a.valor);
  const listaOutras = [...outrasSaidas.values()].map(g => ({ ...g, cfops: [...g.cfops].sort(), dfes: [...g.dfes], notas: g.notas.size })).sort((a, b) => b.valor - a.valor);
  const totalVendas = r2(listaProdutos.reduce((s, g) => s + g.valor, 0) + listaServicos.reduce((s, g) => s + g.valor, 0));
  const faixas = new Map();
  [...listaProdutos, ...listaServicos].forEach(g => {
    const k = g.classe.situacao === 'atencao' ? 'Sem NCM ou código' : g.classe.tratamento;
    const e = faixas.get(k) || { rotulo: k, valor: 0, itens: 0 };
    e.valor = r2(e.valor + g.valor); e.itens++;
    faixas.set(k, e);
  });
  const porTratamento = [...faixas.values()].map(e => ({ ...e, pct: totalVendas ? r2(e.valor / totalVendas * 100) : 0 })).sort((a, b) => b.valor - a.valor);
  const conferir = [...listaProdutos, ...listaServicos].filter(g => g.classe.situacao !== 'ok');

  // as compras: os fornecedores pelo crédito, e as somas por regime
  const listaForn = [...fornecedores.values()].map(f => ({ ...f, notas: f.notas.size, motivos: [...f.motivos.values()].sort((a, b) => b.valor - a.valor),
    itens: [...f.itens.values()].sort((a, b) => b.valor - a.valor) }))
    .sort((a, b) => b.maximo - a.maximo || b.valor - a.valor);
  const porRegime = {};
  for (const f of listaForn) {
    const e = porRegime[f.regime] || (porRegime[f.regime] = { regime: f.regime, rotulo: ROTULO_REGIME[f.regime], fornecedores: 0, notas: 0, valor: 0, cheio: 0, estimado: 0, maximo: 0 });
    e.fornecedores++; e.notas += f.notas; e.valor = r2(e.valor + f.valor); e.cheio = r2(e.cheio + f.cheio);
    e.estimado = r2(e.estimado + f.estimado); e.maximo = r2(e.maximo + f.maximo);
  }
  const soma = k => r2(listaForn.reduce((s, f) => s + f[k], 0));
  const totalCompras = { valor: soma('valor'), base: soma('base'), cheio: soma('cheio'), estimado: soma('estimado'), maximo: soma('maximo'), semCredito: soma('semCredito') };
  // a média por mês: do período inteiro ou, quando as notas começam no meio dele, só dos meses com elas inteiras
  const nMeses = Math.max(1, meses.size || 1);
  const cobertura = mesesDaMedia({ notas, periodo, hoje, documento: empresa.documento });
  const parcial = nMeses > 1 && cobertura.meses.length < nMeses;
  const media = k => {
    if (!parcial) return r2(totalCompras[k] / nMeses);
    return cobertura.meses.length ? r2(cobertura.meses.reduce((s, m) => s + ((creditoDoMes.get(m) || {})[k] || 0), 0) / cobertura.meses.length) : 0;
  };
  const porMes = { estimado: media('estimado'), maximo: media('maximo'), meses: parcial ? cobertura.meses : [...meses] };
  const presumido = listaForn.filter(f => f.presumido);

  const avisos = [];
  const regime = String(empresa.regime || '').toLowerCase();
  // o Simples: sem a opção pelo regime regular (por fora), não há crédito e as reduções não diminuem o DAS (rt_regras
  // CRED-ENTRADAS e RED-SO-POR-FORA); com a opção, o crédito vale a partir de 01/03/2027, quando a cobrança começa (a regra
  // INICIO-COBRANCA-2027; até 28/02 a CBS e o IBS da nota são teste, sem recolher)
  if (/simples|mei/.test(regime)) {
    avisos.push(empresa.porFora
      ? 'A empresa fez a opção pelo regime regular do IBS e da CBS (por fora) para 2027: o crédito das compras vale a partir de 01/03/2027, quando a cobrança começa, e as reduções das vendas valem no imposto que ela paga por fora.'
      : 'No Simples Nacional sem a opção pelo regime regular, a empresa não aproveita créditos de IBS e CBS: o crédito mostrado é o que ela teria no regime regular. E as reduções das vendas não diminuem o imposto do DAS.');
  }
  if (perfil.bares) avisos.push('Empresa do ramo de alimentação (CNAE 56): o regime de bares e restaurantes vale para o alimento preparado no estabelecimento.');
  if (!listaProdutos.length && !listaServicos.length) avisos.push('Sem notas de venda no período: importe os XML das vendas para a classificação.');
  const daCobertura = textoDaCobertura(cobertura, { meses: nMeses });
  if (!listaForn.length) avisos.push('Sem notas de compra no período.');
  else if (daCobertura) avisos.push(daCobertura);
  if (listaForn.length && !notasMercadoria && !cobertura.vazios.length) avisos.push('As compras do período são só de serviços (NFS-e): não há nota de compra de mercadoria. Se a empresa comprou mercadoria, importe os XML das compras.');

  return {
    vendas: { produtos: listaProdutos, servicos: listaServicos, outras: listaOutras, total: totalVendas, porTratamento, conferir: conferir.length, notas: notasVenda, para: vendasPara },
    compras: { fornecedores: listaForn, porRegime: Object.values(porRegime).sort((a, b) => b.maximo - a.maximo), total: totalCompras, meses: nMeses, porMes, cobertura, notas: notasCompra, presumido: presumido.length },
    fora, avisos, perfil, aliq
  };
}

/** O texto de dinheiro: 1.234,56. */
export const brl = v => num(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
/** O NCM com os pontos: 0000.00.00. */
export const ncmComPontos = n => { const d = dig(n); return d.length === 8 ? `${d.slice(0, 4)}.${d.slice(4, 6)}.${d.slice(6)}` : (d || ''); };
