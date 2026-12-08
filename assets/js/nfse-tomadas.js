// As NFS-e tomadas (08/12/2026, o pedido da Thalia, com o "Vai" do Samuel): as notas de serviço que as empresas da carteira
// tomaram, que a ponte busca no Ambiente Nacional da NFS-e (o ADN) todo dia (ponte/nfse.py → a função `ponte` →
// nf_gravar_nfse_tomadas), por empresa e competência, com as retenções. As regras da tela fiscal-nfse-tomadas.html, puras
// (testadas no node: tests/nfse-tomadas.test.mjs).
//
// A competência é a da nota (o dCompet da DPS, `data_competencia`); a nota importada antes, sem ela, vale pela emissão
// (`porEmissao`). As retenções são as que a nota diz (o ausente fica nulo, nunca zero): o ISS retido pelo tomador ou pelo
// intermediário, o IRRF, a contribuição previdenciária (o INSS) e o PIS, a Cofins e a CSLL retidos — somados num valor só
// desde a NT SE/CGNFS-e 007/2026 (`ret_pcc`), com o tipo dizendo quais (`ret_pcc_tipo`) — e o total (`ret_total`).

import { formatDocumento } from './utils.js';

/** O tipo da retenção do PIS, da Cofins e da CSLL (o tpRetPisCofins, NT SE/CGNFS-e 007/2026): quais foram retidos.
 *  O 1 e o 2 são os códigos de antes da NT, que ela mantém por um tempo. */
export const TIPOS_PCC = {
  0: 'nenhum retido', 1: 'PIS e Cofins (código antigo)', 2: 'PIS e Cofins não retidos (código antigo)',
  3: 'PIS, Cofins e CSLL', 4: 'PIS e Cofins', 5: 'PIS', 6: 'Cofins', 7: 'Cofins e CSLL', 8: 'CSLL', 9: 'PIS e CSLL'
};
/** Quem reteve o ISS (o tpRetISSQN): 1 não retido · 2 o tomador · 3 o intermediário. */
export const QUEM_RETEVE_ISS = { 1: 'não retido', 2: 'retido pelo tomador', 3: 'retido pelo intermediário' };

/** Os focos da tela (os cartões do alto): todas, com retenção, emitidas depois do mês, sem a leitura. */
export const FOCOS = [
  { id: 'todas', rotulo: 'Empresas com nota no mês' },
  { id: 'retencao', rotulo: 'Com retenção' },
  { id: 'depois', rotulo: 'Emitidas depois do mês' },
  { id: 'sem_leitura', rotulo: 'Sem a leitura do Ambiente Nacional' }
];

const RX_MES = /^\d{4}-(0[1-9]|1[0-2])$/;
const RX_DIA = /^\d{4}-\d{2}-\d{2}$/;

export const mesValido = s => RX_MES.test(String(s || ''));

/** A competência que a tela abre: o mês passado (a nota de serviço do mês fecha no começo do seguinte). */
export function competenciaPadrao(hoje) {
  const [a, m] = String(hoje).slice(0, 7).split('-').map(Number);
  return m === 1 ? `${a - 1}-12` : `${a}-${String(m - 1).padStart(2, '0')}`;
}

/** O primeiro e o último dia do mês 'AAAA-MM'. */
export function limitesDoMes(comp) {
  const [a, m] = comp.split('-').map(Number);
  const ultimo = new Date(Date.UTC(a, m, 0)).getUTCDate();
  return { de: `${comp}-01`, ate: `${comp}-${String(ultimo).padStart(2, '0')}` };
}

/** O mês antes e o mês depois ('AAAA-MM'). */
export function mesVizinho(comp, passo) {
  const [a, m] = comp.split('-').map(Number);
  const d = new Date(Date.UTC(a, m - 1 + passo, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
/** 'novembro de 2026'. */
export const mesPorExtenso = comp => MESES[Number(comp.slice(5, 7)) - 1] + ' de ' + comp.slice(0, 4);

const n = v => (v == null || v === '' || !isFinite(Number(v))) ? null : Number(v);
const centavos = v => Math.round((Number(v) || 0) * 100);

/** A competência da nota e se ela vale pela emissão (a nota sem o dCompet, importada antes de 08/12/2026). */
export function competenciaDa(doc) {
  if (RX_DIA.test(String(doc.data_competencia || ''))) return { mes: doc.data_competencia.slice(0, 7), porEmissao: false };
  return { mes: String(doc.data_emissao || '').slice(0, 7), porEmissao: true };
}

/** A nota emitida depois do último dia do mês da competência (a que chega atrasada pra apuração do mês). */
export function emitidaDepois(doc) {
  if (!RX_DIA.test(String(doc.data_competencia || '')) || !RX_DIA.test(String(doc.data_emissao || ''))) return false;
  return doc.data_emissao > limitesDoMes(doc.data_competencia.slice(0, 7)).ate;
}

/** As retenções da nota, em reais (o ausente nulo) e o que delas a nota não separa por tributo. */
export function retencoes(doc) {
  const r = { iss: n(doc.iss_retido), irrf: n(doc.ret_irrf), inss: n(doc.ret_inss), pcc: n(doc.ret_pcc), total: n(doc.ret_total) };
  const partes = centavos(r.iss) + centavos(r.irrf) + centavos(r.inss) + centavos(r.pcc);
  // o total que passa da soma dos tributos que a nota diz: tem retenção que ela não separou (mais de 1 centavo)
  r.semTributo = r.total != null && centavos(r.total) - partes > 1 ? (centavos(r.total) - partes) / 100 : 0;
  return r;
}

/** O que a nota retém ao todo: o total que ela diz ou, sem ele (ou menor), a soma dos tributos retidos. */
export function retidoDaNota(doc) {
  const r = retencoes(doc);
  const partes = centavos(r.iss) + centavos(r.irrf) + centavos(r.inss) + centavos(r.pcc);
  return Math.max(centavos(r.total), partes) / 100;
}

/** A nota tem alguma retenção (ISS, IRRF, INSS, PIS/Cofins/CSLL ou o total) acima de zero. */
export function temRetencao(doc) {
  const r = retencoes(doc);
  return [r.iss, r.irrf, r.inss, r.pcc, r.total].some(v => v != null && v > 0);
}

/** O ISS em palavras: "retido pelo tomador", "não retido"… ou nada, quando a nota não diz. */
export function textoDoIss(doc) {
  return QUEM_RETEVE_ISS[doc.iss_retido_por] || '';
}

/** Quais de PIS, Cofins e CSLL a nota diz que foram retidos (o tipo), ou nada. */
export function textoDoPcc(doc) {
  return doc.ret_pcc_tipo == null ? '' : (TIPOS_PCC[doc.ret_pcc_tipo] || '');
}

/** A nota que conta nos totais: a autorizada (a cancelada aparece, riscada, e não soma). */
export const conta = doc => doc.status !== 'cancelada';

/** Os números de uma empresa no mês. */
export function resumoDaEmpresa(notas) {
  const r = { notas: 0, canceladas: 0, valor: 0, comRetencao: 0, depois: 0, porEmissao: 0, iss: 0, irrf: 0, inss: 0, pcc: 0, total: 0, semTributo: 0, retido: 0 };
  const c = { valor: 0, iss: 0, irrf: 0, inss: 0, pcc: 0, total: 0, semTributo: 0, retido: 0 };
  for (const d of notas) {
    if (!conta(d)) { r.canceladas++; continue; }
    r.notas++;
    c.valor += centavos(d.valor_total);
    if (emitidaDepois(d)) r.depois++;
    if (competenciaDa(d).porEmissao) r.porEmissao++;
    if (temRetencao(d)) r.comRetencao++;
    const x = retencoes(d);
    c.iss += centavos(x.iss); c.irrf += centavos(x.irrf); c.inss += centavos(x.inss); c.pcc += centavos(x.pcc);
    c.total += centavos(x.total); c.semTributo += centavos(x.semTributo);
    c.retido += Math.round(retidoDaNota(d) * 100);
  }
  for (const k of Object.keys(c)) r[k] = c[k] / 100;
  return r;
}

/** A leitura da empresa no Ambiente Nacional (a linha de nfse_empresas), em palavras.
 *  → { chave: 'ok' | 'sem_procuracao' | 'erro' | 'nunca', texto } */
export function situacaoDaLeitura(cob) {
  if (!cob) return { chave: 'nunca', texto: 'ainda não consultada no Ambiente Nacional' };
  const quando = dataHora(cob.consultado_em);
  if (cob.situacao === 'ok') {
    const quem = cob.via === 'procurador' ? 'pelo certificado do procurador' : 'pelo certificado do escritório';
    return { chave: 'ok', texto: `lida ${quem}${quando ? ' em ' + quando : ''}` };
  }
  const ultima = cob.lido_em ? `; a última leitura completa foi em ${dataHora(cob.lido_em)}` : '';
  if (cob.situacao === 'sem_procuracao') {
    return { chave: 'sem_procuracao', texto: `sem a procuração da NFS-e: o Ambiente Nacional recusou os dois certificados${quando ? ' em ' + quando : ''}${ultima}` };
  }
  return { chave: 'erro', texto: `a consulta deu erro${quando ? ' em ' + quando : ''}${cob.erro ? ' (' + cob.erro + ')' : ''}${ultima}` };
}

/** 'dd/mm/aaaa, hh:mm' em Brasília (vazio, sem a data). */
export function dataHora(iso) {
  const d = new Date(iso);
  if (!iso || isNaN(d.getTime())) return '';
  const p = Object.fromEntries(new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit',
    year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(d).map(x => [x.type, x.value]));
  return `${p.day}/${p.month}/${p.year}, ${p.hour}:${p.minute}`;
}

/** 'dd/mm/aaaa' de 'AAAA-MM-DD'. */
export const dia = s => RX_DIA.test(String(s || '')) ? `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}` : '';

/** R$ 1.234,56 (sem o espaço que não quebra). */
export const brl = v => 'R$ ' + (Number(v) || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** O nome da empresa: o fantasia, senão a razão social. */
export const nomeDaEmpresa = c => (c && (c.nome_fantasia || c.nome_principal)) || 'Empresa sem cadastro';

/** O prestador: o nome e o documento formatado. */
export const prestador = d => ({ nome: d.emit_nome || 'Prestador sem nome', doc: formatDocumento(d.emit_doc || '') });

/** Junta tudo por empresa: [{ id, cliente, notas (pela emissão, depois o número), resumo, leitura }], pelo nome.
 *  Entra a empresa com nota no mês e a que tem a leitura (a lista da ponte), mesmo sem nota. */
export function porEmpresa(notas, clientes, leituras) {
  const cli = new Map((clientes || []).map(c => [c.id, c]));
  const cob = new Map((leituras || []).map(l => [l.cliente_id, l]));
  const grupos = new Map();
  const grupo = id => {
    if (!grupos.has(id)) grupos.set(id, { id, cliente: cli.get(id) || null, notas: [] });
    return grupos.get(id);
  };
  for (const d of notas || []) grupo(d.cliente_id).notas.push(d);
  for (const id of cob.keys()) grupo(id);
  const out = [...grupos.values()].map(g => {
    g.notas.sort((a, b) => String(a.data_emissao).localeCompare(String(b.data_emissao))
      || String(a.numero || '').localeCompare(String(b.numero || ''), 'pt-BR', { numeric: true }) || String(a.chave).localeCompare(String(b.chave)));
    return { ...g, resumo: resumoDaEmpresa(g.notas), leitura: situacaoDaLeitura(cob.get(g.id)) };
  });
  return out.sort((a, b) => nomeDaEmpresa(a.cliente).localeCompare(nomeDaEmpresa(b.cliente), 'pt-BR'));
}

const semAcento = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** O grupo entra no foco? */
export function noFoco(g, foco) {
  if (foco === 'retencao') return g.resumo.comRetencao > 0;
  if (foco === 'depois') return g.resumo.depois > 0;
  if (foco === 'sem_leitura') return g.leitura.chave !== 'ok';
  return g.notas.length > 0;
}

/** Os números dos cartões do alto. */
export function contarFocos(grupos) {
  return Object.fromEntries(FOCOS.map(f => [f.id, grupos.filter(g => noFoco(g, f.id)).length]));
}

/** O foco e a busca (o nome, o fantasia, o CNPJ da empresa e o nome ou o CNPJ do prestador; sem acento, todas as palavras). */
export function filtrar(grupos, foco, busca) {
  const palavras = semAcento(busca).split(/\s+/).filter(Boolean);
  return grupos.filter(g => noFoco(g, foco) && palavras.every(p => {
    const c = g.cliente || {};
    const alvo = semAcento([c.nome_principal, c.nome_fantasia, c.documento, ...g.notas.flatMap(d => [d.emit_nome, d.emit_doc])].join(' '));
    return alvo.includes(p) || alvo.replace(/[.\-/]/g, '').includes(p.replace(/[.\-/]/g, ''));
  }));
}
