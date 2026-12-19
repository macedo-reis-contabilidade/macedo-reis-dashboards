// ============================================================
// MACEDO & REIS — Edge Function ponte: as guias dos parcelamentos do Simples e do MEI (19/12/2026, o "pode escrever" do
// Samuel; o pedido da Thalia de 17/12: ela emitia à mão, todo mês, a guia de cada parcelamento)
// A ponte da Receita, no PC do escritório, pergunta quais empresas têm a obrigação EMISSÃO DA GUIA DE PARCELAMENTO do
// Simples Nacional ou do MEI (o vínculo ativo em Obrigações fiscais, de hoje na carteira, com a tarefa do mês ainda
// aberta ou sem tarefa), emite pelo Integra Contador a guia da parcela do mês de cada parcelamento ativo (o ordinário, o
// especial, o Pert e o Relp) e manda o PDF, um pacote por empresa. A função põe o PDF na pasta da empresa no Drive, em
// FISCAL › PARCELAMENTOS, registra a guia em guias_arquivadas (a mesma lista da tela Obrigações fiscais, com o Enviar) e
// escreve no andamento da tarefa do mês o link e o que a Receita avisou (as parcelas em atraso, o parcelamento que
// acabou, a parcela que já foi paga…). Só a guia e o aviso: nada além disso da Receita fica no sistema.
// Aqui, as regras puras: a família de cada obrigação, a lista que a ponte pede, o pacote conferido, o nome do arquivo,
// a pasta e os textos do andamento. Testes no node em tests/ponte-parcelas.test.mjs.
// ============================================================
import { documento } from './receita.js';
import { escolherPasta, nomeNormal } from './relatorio.js';

// as modalidades de cada família, na ordem de consulta (a primeira é a ordinária, a mais comum)
export const FAMILIAS = {
  simples: { nome: 'do Simples Nacional', modalidades: ['PARCSN', 'PARCSN-ESP', 'PERTSN', 'RELPSN'] },
  mei: { nome: 'do MEI', modalidades: ['PARCMEI', 'PARCMEI-ESP', 'PERTMEI', 'RELPMEI'] }
};
export const MODALIDADES = {
  PARCSN: 'Parcelamento do Simples Nacional',
  'PARCSN-ESP': 'Parcelamento especial do Simples Nacional',
  PERTSN: 'Pert-SN',
  RELPSN: 'Relp do Simples Nacional',
  PARCMEI: 'Parcelamento do MEI',
  'PARCMEI-ESP': 'Parcelamento especial do MEI',
  PERTMEI: 'Pert-MEI',
  RELPMEI: 'Relp do MEI'
};
// o que a Receita avisou, que vira uma linha no andamento da tarefa do mês
export const TIPOS_AVISO = ['em_atraso', 'sem_parcelamento', 'sem_parcela_do_mes', 'encerrando', 'primeira_parcela', 'so_no_portal', 'sem_autorizacao'];
// uma guia de parcela tem uns 50 KB: 2 MB cada sobra; 4 guias em base64 cabem no corpo de 16 MB da função
export const LIMITES_GUIAS = { guias: 4, avisos: 8, pdf: 2 * 1024 * 1024, parcelas: 36, meses: 36 };
export const PASTA_PARCELAMENTOS = 'PARCELAMENTOS';
export const AUTOR = 'ponte da Receita';
export const SEM_OBRIGACAO = 'A obrigação da guia de parcelamento dessa família não está no cadastro de Obrigações fiscais.';
export const SEM_PASTA_GUIA = 'A empresa não tem a pasta do Drive no cadastro (ou a pasta não abre): a guia fica no PC e vai de novo na próxima rodada.';

const MES = /^(\d{4})-(0[1-9]|1[0-2])$/;
export const mesDe = dia => String(dia || '').slice(0, 7);
/** O mês n meses antes ('2026-01', 1 → '2025-12'). */
export function mesAntes(mes, n = 1) {
  const m = MES.exec(String(mes || ''));
  if (!m) return null;
  const t = Number(m[1]) * 12 + Number(m[2]) - 1 - n;
  return Math.floor(t / 12) + '-' + String((t % 12) + 1).padStart(2, '0');
}
/** '2026-12' → '12/2026' (como a equipe escreve). */
export const mesBr = mes => { const m = MES.exec(String(mes || '')); return m ? m[2] + '/' + m[1] : String(mes || ''); };
/** A competência do registro da guia, como a tela Obrigações fiscais grava: '2026-12' → '12-2026'. */
export const competenciaDaGuia = mes => { const m = MES.exec(String(mes || '')); return m ? m[2] + '-' + m[1] : null; };

/** R$ com o ponto do milhar e a vírgula dos centavos (sem o toLocaleString, que põe um espaço especial). */
export function brl(v) {
  if (v == null || !Number.isFinite(Number(v))) return null;
  const [int, dec] = Math.abs(Number(v)).toFixed(2).split('.');
  return (Number(v) < 0 ? '-' : '') + 'R$ ' + int.replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ',' + dec;
}

/** A família de uma obrigação pelo nome: 'simples', 'mei' ou null. Só a guia de parcelamento do Simples Nacional e a
 *  do MEI: a do ICMS, a do e-CAC e a da PGFN seguem à mão. */
export function familiaDaObrigacao(nome) {
  const n = nomeNormal(nome);
  if (!/\bPARCELAMENTOS?\b/.test(n)) return null;
  if (/\b(ICMS|ECAC|E CAC|PGFN|REGULARIZE|IRPF|IPTU|INSS|ESTADUAL|MUNICIPAL|PREFEITURA)\b/.test(n)) return null;
  if (/\bSIMPLES NACIONAL\b/.test(n)) return 'simples';
  if (/\bMEI\b/.test(n)) return 'mei';
  return null;
}

/** As empresas da guia de parcelamento, pra a ponte: [{ documento, familia }], sem repetir, na ordem do documento.
 *  Entra o vínculo ativo de uma obrigação de parcelamento do Simples ou do MEI, da empresa de hoje na carteira (com a
 *  entrada e sem a saída, ou com a saída depois de hoje), com CNPJ, que não tem a tarefa do mês só concluída (a guia
 *  já foi emitida e mandada à mão). tarefas: as do mês dessas obrigações ({ cliente_id, obrigacao_id, status }). */
export function empresasDosParcelamentos({ obrigacoes, vinculos, clientes, carteira, tarefas, hoje }) {
  const familia = new Map();
  (obrigacoes || []).forEach(o => { const f = o && o.id && familiaDaObrigacao(o.nome); if (f) familia.set(o.id, f); });
  const naCarteira = new Set((carteira || []).filter(k => k && k.cliente_id && k.entrada && (!k.saida || String(k.saida) > hoje))
    .map(k => k.cliente_id));
  const concluidas = new Set(), abertas = new Set();
  (tarefas || []).forEach(t => { if (t) (t.status === 'concluida' ? concluidas : abertas).add(t.cliente_id + '|' + t.obrigacao_id); });
  const porId = new Map((clientes || []).filter(c => c && c.id).map(c => [c.id, c]));
  const vistos = new Set();
  const out = [];
  for (const v of vinculos || []) {
    if (!v || v.ativo === false) continue;
    const f = familia.get(v.obrigacao_id);
    if (!f || !naCarteira.has(v.cliente_id)) continue;
    const c = porId.get(v.cliente_id);
    const doc = c ? documento(c.documento) : null;
    if (!doc || doc.length !== 14) continue;
    const k = v.cliente_id + '|' + v.obrigacao_id;
    if (concluidas.has(k) && !abertas.has(k)) continue;
    if (vistos.has(doc + '|' + f)) continue;
    vistos.add(doc + '|' + f);
    out.push({ documento: doc, familia: f });
  }
  return out.sort((a, b) => (a.documento + a.familia).localeCompare(b.documento + b.familia));
}

/** O nome do arquivo no Drive: a modalidade e o mês (AAAA-MM, pra a pasta ficar na ordem dos meses). */
const nomeDe = m => (Object.hasOwn(MODALIDADES, m) ? MODALIDADES[m] : String(m));
export const nomeDaGuia = (modalidade, parcela) => nomeDe(modalidade) + ' - parcela ' + parcela + '.pdf';

/** A pasta das guias dentro da do fiscal: PARCELAMENTOS (a numerada e a GUIAS DE PARCELAMENTO também valem). */
export const pastaParcelamentos = filhas => escolherPasta(filhas, PASTA_PARCELAMENTOS,
  n => /^(\d+ )?(GUIAS? (DE |DOS? )?)?PARCELAMENTOS?$/.test(n));

const listaBr = itens => itens.length < 2 ? itens.join('') : itens.slice(0, -1).join(', ') + ' e ' + itens[itens.length - 1];

/** A linha do andamento da tarefa de uma guia emitida. */
export function textoDaGuia(g, link) {
  const valor = brl(g.valor);
  return 'Guia da parcela de ' + mesBr(g.parcela) + ' do ' + nomeDe(g.modalidade)
    + (valor ? ' (' + valor + ')' : '') + ' emitida pela ponte da Receita, no Drive da empresa: ' + link;
}

/** A linha do andamento da tarefa de uma guia emitida que não subiu: a empresa não tem a pasta do Drive no cadastro (ou a
 *  pasta não abre). A ponte guarda o PDF e manda de novo na rodada seguinte; a linha não se repete. */
export function textoSemPasta(g) {
  const valor = brl(g.valor);
  return 'A ponte da Receita emitiu a guia da parcela de ' + mesBr(g.parcela) + ' do ' + nomeDe(g.modalidade)
    + (valor ? ' (' + valor + ')' : '') + ', mas a empresa não tem a pasta do Drive no cadastro (ou a pasta não abre). '
    + 'Ponha o link da pasta na ficha da empresa: a ponte manda a guia de novo na próxima rodada.';
}

/** A linha do andamento da tarefa de um aviso da Receita. */
export function textoDoAviso(a, familia, mes) {
  const fam = Object.hasOwn(FAMILIAS, familia) ? FAMILIAS[familia].nome : '';
  const nome = Object.hasOwn(MODALIDADES, a.modalidade) ? MODALIDADES[a.modalidade] : 'Parcelamento ' + fam;
  switch (a.tipo) {
    case 'em_atraso': {
      const ps = (a.parcelas || []).map(mesBr);
      return (ps.length > 1 ? 'Parcelas em atraso no ' : 'Parcela em atraso no ') + nome + ', segundo a Receita: ' + listaBr(ps)
        + '. A ponte emite só a guia do mês: as atrasadas, confira com o cliente.';
    }
    case 'sem_parcelamento':
      return 'A Receita não mostra parcelamento ' + fam + ' ativo pra empresa (o ordinário, o especial, o Pert e o Relp). '
        + 'Se ele acabou, desligue esta obrigação da empresa em Obrigações fiscais.';
    case 'sem_parcela_do_mes':
      return nome + ': a Receita não mostra a parcela de ' + mesBr(mes) + ' pra emitir. Ela pode já estar paga.';
    case 'encerrando':
      return nome + ': sem saldo devedor. A Receita encerra o parcelamento no próximo processamento mensal.';
    case 'primeira_parcela':
      return nome + ': o parcelamento espera o pagamento da primeira parcela. A guia dela sai no portal do Simples Nacional (a ponte não emite).';
    case 'so_no_portal':
      return nome + ': a Receita não deixa emitir esta guia pelo Integra Contador (reconsolidação ou limite de parcelas). Emita no portal do Simples Nacional ou no e-CAC.';
    case 'sem_autorizacao':
      return 'A procuração da empresa não deixa a ponte consultar os parcelamentos ' + fam
        + ': emita a guia no portal, ou peça ao cliente pra incluir os serviços de parcelamento na procuração do e-CAC.';
    default:
      return nome + ': aviso da Receita.';
  }
}

const textoCurto = (v, max) => String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);

function pdfDe(b64Bruto, campo) {
  if (typeof b64Bruto !== 'string') return { erro: [campo, 'o PDF vai em base64'] };
  const b64 = b64Bruto.replace(/\s+/g, '');
  if (!b64 || !/^[A-Za-z0-9+/]+={0,2}$/.test(b64) || b64.length % 4 === 1) return { erro: [campo, 'o PDF não está em base64'] };
  if (Math.floor(b64.length / 4) * 3 > LIMITES_GUIAS.pdf + 3) return { erro: [campo, 'PDF grande demais (até 2 MB)'] };
  let bin;
  try { bin = atob(b64.length % 4 ? b64 + '='.repeat(4 - (b64.length % 4)) : b64); } catch { return { erro: [campo, 'o PDF não está em base64'] }; }
  if (bin.length > LIMITES_GUIAS.pdf) return { erro: [campo, 'PDF grande demais (até 2 MB)'] };
  if (!bin.startsWith('%PDF-')) return { erro: [campo, 'não é um PDF'] };
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return { bytes };
}

/** O pacote de uma empresa conferido: { ok: true, pacote: { documento, familia, mes, ambiente, guias: [{ modalidade,
 *  parcela, valor, bytes }], avisos: [{ tipo, modalidade?, parcelas? }], teste } } ou { ok: false, campo, erro }.
 *  hoje: 'AAAA-MM-DD' (Brasília). O mês é o de hoje ou o anterior (a ponte manda de novo até o mês acabar); a parcela da
 *  guia, de até 36 meses antes e não depois do mês; a modalidade, da família; pelo menos uma guia ou um aviso. */
export function validarGuias(p, hoje) {
  const recusa = (campo, erro) => ({ ok: false, campo, erro });
  if (!p || typeof p !== 'object' || Array.isArray(p)) return recusa('pacote', 'tem que ser um objeto');
  if (p.versao !== 1) return recusa('versao', 'versão do pacote desconhecida (esta função lê a 1)');
  if (p.tipo !== 'parcelamentos') return recusa('tipo', 'não é um pacote das guias de parcelamento');
  const doc = documento(p.documento);
  if (!doc || doc.length !== 14) return recusa('documento', 'a guia é de um CNPJ');
  const familia = typeof p.familia === 'string' && Object.hasOwn(FAMILIAS, p.familia) ? p.familia : null;
  if (!familia) return recusa('familia', 'família desconhecida (simples ou mei)');
  const mes = String(p.mes || '');
  if (!MES.test(mes)) return recusa('mes', 'mês fora do formato AAAA-MM');
  const atual = mesDe(hoje);
  if (mes !== atual && mes !== mesAntes(atual)) return recusa('mes', 'só o mês de hoje ou o anterior');
  const ambiente = textoCurto(p.ambiente, 20);
  if (!ambiente) return recusa('ambiente', 'falta o ambiente');
  const modalidades = FAMILIAS[familia].modalidades;
  const maisVelho = mesAntes(mes, LIMITES_GUIAS.meses);
  if (p.guias != null && !Array.isArray(p.guias)) return recusa('guias', 'tem que ser uma lista');
  if (p.avisos != null && !Array.isArray(p.avisos)) return recusa('avisos', 'tem que ser uma lista');
  const guiasBrutas = p.guias || [], avisosBrutos = p.avisos || [];
  if (guiasBrutas.length > LIMITES_GUIAS.guias) return recusa('guias', 'no máximo ' + LIMITES_GUIAS.guias + ' guias por pacote');
  if (avisosBrutos.length > LIMITES_GUIAS.avisos) return recusa('avisos', 'no máximo ' + LIMITES_GUIAS.avisos + ' avisos por pacote');
  if (!guiasBrutas.length && !avisosBrutos.length) return recusa('guias', 'nem guia nem aviso: nada pra fazer');
  const guias = [], vistas = new Set();
  for (let i = 0; i < guiasBrutas.length; i++) {
    const g = guiasBrutas[i], campo = 'guias[' + i + ']';
    if (!g || typeof g !== 'object' || Array.isArray(g)) return recusa(campo, 'tem que ser um objeto');
    if (!modalidades.includes(g.modalidade)) return recusa(campo + '.modalidade', 'modalidade que não é ' + FAMILIAS[familia].nome);
    const parcela = String(g.parcela || '');
    if (!MES.test(parcela)) return recusa(campo + '.parcela', 'parcela fora do formato AAAA-MM');
    if (parcela > mes || parcela < maisVelho) return recusa(campo + '.parcela', 'parcela depois do mês ou de mais de ' + LIMITES_GUIAS.meses + ' meses antes');
    if (vistas.has(g.modalidade + '|' + parcela)) return recusa(campo, 'a mesma guia duas vezes');
    vistas.add(g.modalidade + '|' + parcela);
    let valor = null;
    if (g.valor != null && g.valor !== '') {
      valor = Number(g.valor);
      if (!Number.isFinite(valor) || valor < 0 || valor > 1e8) return recusa(campo + '.valor', 'valor que não é dinheiro');
      valor = Math.round(valor * 100) / 100;
    }
    const pdf = pdfDe(g.pdf, campo + '.pdf');
    if (pdf.erro) return recusa(pdf.erro[0], pdf.erro[1]);
    guias.push({ modalidade: g.modalidade, parcela, valor, bytes: pdf.bytes });
  }
  const avisos = [], vistos = new Set();
  for (let i = 0; i < avisosBrutos.length; i++) {
    const a = avisosBrutos[i], campo = 'avisos[' + i + ']';
    if (!a || typeof a !== 'object' || Array.isArray(a)) return recusa(campo, 'tem que ser um objeto');
    if (!TIPOS_AVISO.includes(a.tipo)) return recusa(campo + '.tipo', 'aviso desconhecido');
    const saida = { tipo: a.tipo };
    if (a.modalidade != null) {
      if (!modalidades.includes(a.modalidade)) return recusa(campo + '.modalidade', 'modalidade que não é ' + FAMILIAS[familia].nome);
      saida.modalidade = a.modalidade;
    }
    if (a.parcelas != null) {
      if (!Array.isArray(a.parcelas) || a.parcelas.length > LIMITES_GUIAS.parcelas) return recusa(campo + '.parcelas', 'lista de até ' + LIMITES_GUIAS.parcelas + ' meses');
      const ps = [...new Set(a.parcelas.map(String))];
      if (ps.some(x => !MES.test(x) || x > mes || x < maisVelho)) return recusa(campo + '.parcelas', 'mês fora do formato, depois do mês ou antigo demais');
      saida.parcelas = ps.sort();
    }
    if (saida.tipo === 'em_atraso' && !(saida.parcelas && saida.parcelas.length)) return recusa(campo + '.parcelas', 'o atraso diz quais parcelas');
    const chave = JSON.stringify(saida);
    if (vistos.has(chave)) continue;
    vistos.add(chave);
    avisos.push(saida);
  }
  return { ok: true, pacote: { documento: doc, familia, mes, ambiente, guias, avisos, teste: p.teste === true } };
}
