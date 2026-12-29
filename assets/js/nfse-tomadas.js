// As NFS-e tomadas (08/12/2026, o pedido da Thalia, com o "Vai" do Samuel) e, desde 09/12/2026 (o mesmo pedido, "mesmo
// padrão"), as prestadas: as notas de serviço que as empresas da carteira tomaram e as que elas emitiram, que a ponte busca
// no Ambiente Nacional da NFS-e (o ADN) todo dia, na mesma leitura (ponte/nfse.py → a função `ponte` →
// nf_gravar_nfse_tomadas e nf_gravar_nfse_prestadas), por empresa e competência, com as retenções. As regras das duas
// telas (fiscal-nfse-tomadas.html e fiscal-nfse-prestadas.html, que o assets/js/nfse-tela.js desenha), puras (testadas no
// node: tests/nfse-tomadas.test.mjs). O que muda de uma pra outra fica em TELAS: o tipo da nota (a tomada é a de entrada,
// a prestada a de saída), a outra parte (o prestador da tomada, o tomador da prestada) e a pasta do XML.
//
// A competência é a da nota (o dCompet da DPS, `data_competencia`); a nota importada antes, sem ela, vale pela emissão
// (`porEmissao`). As retenções são as que a nota diz (o ausente fica nulo, nunca zero): o ISS retido pelo tomador ou pelo
// intermediário, o IRRF, a contribuição previdenciária (o INSS) e o PIS, a Cofins e a CSLL retidos — somados num valor só
// desde a NT SE/CGNFS-e 007/2026 (`ret_pcc`), com o tipo dizendo quais (`ret_pcc_tipo`) — e o total (`ret_total`).
//
// O XML de cada nota fica no Drive da empresa (09/12/2026, o "vai" do Samuel: a Thalia confere a quantidade com o Emissor
// Nacional sem baixar de lá): a ponte 0.10.0 manda o XML e a função `ponte` põe na pasta da empresa do cadastro, em
// FISCAL › NFS-E TOMADAS (ou NFS-E PRESTADAS) › o mês da EMISSÃO (AAAA-MM), a cancelada numa pasta CANCELADAS dentro do
// mês, e grava onde ficou em `nf_documentos.xml_drive` ({ id, pasta, mes, pasta_mes, cancelada, em }). A tela mostra o
// caminho: o link de cada XML e, por empresa, a pasta do mês com quantas notas foram emitidas nele (o número que se
// compara com o Emissor).

import { formatDocumento } from './utils.js';

/** As duas telas: o tipo da nota no banco, a outra parte da nota e a pasta dos XML no Drive. */
export const TELAS = {
  tomadas: { id: 'tomadas', tipo: 'entrada', titulo: 'NFS-e tomadas', pasta: 'NFS-E TOMADAS', lado: 'emit', parte: 'Prestador',
    nota: 'tomada', notas: 'tomadas' },
  prestadas: { id: 'prestadas', tipo: 'saida', titulo: 'NFS-e prestadas', pasta: 'NFS-E PRESTADAS', lado: 'dest', parte: 'Tomador',
    nota: 'prestada', notas: 'prestadas' }
};
/** A tela pelo nome (o que não é uma delas vale como a das tomadas). */
export const telaDe = id => TELAS[id] || TELAS.tomadas;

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
/** O foco da conferência de cada tela (23/12/2026, assets/js/nfse-conferencia.js), antes do "sem a leitura": nas prestadas,
 *  a empresa em que as notas e os serviços do Domínio não batem (`g.difere`); nas tomadas, a que reteve INSS, IR ou
 *  contribuições e não tem o pagamento na Receita ou a EFD-Reinf ligada (`g.retencoes.pendente`). */
const DA_CONFERENCIA = {
  prestadas: { id: 'dominio', rotulo: 'Diferente do Domínio', aviso: true },
  tomadas: { id: 'recolher', rotulo: 'Retenção a conferir', aviso: true }
};
/** Os focos de uma tela, na ordem dos cartões. */
export const focosDe = id => [...FOCOS.slice(0, 3), DA_CONFERENCIA[telaDe(id).id], FOCOS[3]];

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

const RX_NAO_LIDOS = /^não lidos: (\d+)(?: até (\d{4}-\d{2}-\d{2}))?(?: \((.*)\))?$/;
/** Os documentos que a ponte achou no Ambiente Nacional e não soube ler (29/12/2026: na noite de 08/12 o portal mudou a chave das
 *  notas, e as emitidas no site dele ficaram três semanas de fora sem ninguém saber). A função `ponte` escreve na coluna `erro` da
 *  leitura que deu certo: "não lidos: 2 até 2026-12-10 (chave da NFS-e inválida)". → { quantos, ate, porque } ou null. */
export function naoLidos(cob) {
  const m = cob && cob.situacao === 'ok' ? RX_NAO_LIDOS.exec(String(cob.erro || '')) : null;
  return m ? { quantos: Number(m[1]), ate: m[2] || null, porque: m[3] || '' } : null;
}
/** A leitura da empresa vale pro mês ('AAAA-MM'): deu certo, e nenhum documento sem leitura pode ser dele (o que o Ambiente
 *  Nacional recebeu antes de o mês começar não é). Sem o mês, só a que leu tudo. */
export function leituraCobre(cob, comp = null) {
  if (!cob || cob.situacao !== 'ok') return false;
  const nl = naoLidos(cob);
  return !nl || (!!nl.ate && mesValido(comp) && nl.ate < comp + '-01');
}

/** O portal nacional mudou a chave das notas na noite de 08/12/2026, e a ponte de antes não trazia as emitidas no site dele. Nas
 *  competências de dezembro e de janeiro, a leitura de uma empresa só diz tudo se foi feita depois que a primeira nota dessas chegou
 *  (`chegou`, o instante, de chegadaDoPortal; null = nenhuma ainda). Nos outros meses, a regra não existe. */
const CHAVE_NOVA = { desde: '2026-12-09', meses: ['2026-12', '2027-01'] };
const MESMO_ENVIO = 2 * 60 * 1000;   // num envio da ponte, a leitura é gravada um instante antes das notas
export const mesDaChaveNova = comp => CHAVE_NOVA.meses.includes(comp);
export function semOPortal(cob, comp, chegou) {
  if (!mesDaChaveNova(comp) || !cob || cob.situacao !== 'ok') return false;
  return !(Date.parse(cob.lido_em || cob.consultado_em || '') >= Date.parse(chegou || '') - MESMO_ENVIO);
}
/** Quando chegou a primeira nota do site do portal (a série de 70000 a 79999) emitida desde 09/12/2026; null = nenhuma ainda. */
export async function chegadaDoPortal(supabase) {
  const { data, error } = await supabase.from('nf_documentos').select('serie, criado_em').eq('modelo', 'nfse').gte('data_emissao', CHAVE_NOVA.desde)
    .like('serie', '7____').order('criado_em').limit(1);
  if (error) throw error;
  return (data || []).filter(d => /^7\d{4}$/.test(String(d.serie || '')) && d.criado_em).map(d => d.criado_em).sort()[0] || null;
}
/** O aviso no alto da tela enquanto faltam essas notas: nenhuma chegou ainda, ou a leitura nova não passou por todas as empresas. */
export function avisoDoPortal(leituras, comp, chegou) {
  const n = (leituras || []).filter(l => semOPortal(l, comp, chegou)).length;
  if (!n) return '';
  return chegou ? `De ${n === 1 ? '1 empresa' : n + ' empresas'}, ainda faltam as notas emitidas no site do portal desde 08/12: elas entram na próxima leitura.`
    : 'Faltam as notas emitidas no site do portal desde 08/12: elas entram na leitura de 04/01. Até lá, confira as de dezembro no Emissor Nacional.';
}

/** A leitura da empresa no Ambiente Nacional (a linha de nfse_empresas), em palavras; com o mês da tela, o documento sem leitura
 *  que não pode ser dele não conta.
 *  → { chave: 'ok' | 'sem_procuracao' | 'erro' | 'nunca', texto } */
export function situacaoDaLeitura(cob, comp = null) {
  if (!cob) return { chave: 'nunca', texto: 'ainda não consultada no Ambiente Nacional' };
  const quando = dataHora(cob.consultado_em);
  if (cob.situacao === 'ok') {
    const quem = cob.via === 'procurador' ? 'pelo certificado do procurador' : 'pelo certificado do escritório';
    const lida = `lida ${quem}${quando ? ' em ' + quando : ''}`;
    if (leituraCobre(cob, comp)) return { chave: 'ok', texto: lida };
    const nl = naoLidos(cob), um = nl.quantos === 1;
    return { chave: 'incompleta', texto: `${lida}, menos ${um ? 'um documento' : nl.quantos + ' documentos'} que o sistema não soube ler`
      + `${nl.ate ? (um ? ' (de ' : ' (o último, de ') + dia(nl.ate) + ')' : ''}: confira no Emissor Nacional` };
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

/** A outra parte da nota, com o documento formatado: o prestador da tomada; o tomador da prestada (a pessoa física, o do
 *  exterior, com o NIF, ou o não identificado, que a NFS-e Nacional permite). */
export function contraparte(d, id = 'tomadas') {
  if (telaDe(id).lado === 'emit') return { nome: d.emit_nome || 'Prestador sem nome', doc: formatDocumento(d.emit_doc || '') };
  if (d.dest_tipo === 'EX') return { nome: d.dest_nome || 'Tomador do exterior', doc: d.dest_doc ? 'NIF ' + d.dest_doc : 'do exterior' };
  return { nome: d.dest_nome || (d.dest_doc ? 'Tomador sem nome' : 'Tomador não identificado'), doc: formatDocumento(d.dest_doc || '') };
}
/** O prestador (a outra parte da tomada). */
export const prestador = d => contraparte(d, 'tomadas');

// ---------------------------------------------------------------- o XML no Drive (09/12/2026)

/** O id de um arquivo ou pasta do Drive: só letras, números, o hífen e o sublinhado (o resto não vira link). */
const RX_ID_DRIVE = /^[A-Za-z0-9_-]{10,200}$/;
export const idDoDrive = id => RX_ID_DRIVE.test(String(id || ''));
/** O link de um arquivo do Drive, ou vazio. */
export const linkDoArquivo = id => idDoDrive(id) ? `https://drive.google.com/file/d/${id}/view` : '';
/** O link de uma pasta do Drive, ou vazio. */
export const linkDaPasta = id => idDoDrive(id) ? `https://drive.google.com/drive/folders/${id}` : '';

/** O caminho dos XML dentro da pasta da empresa (o texto da tela). */
export const caminhoDoXml = id => `FISCAL › ${telaDe(id).pasta} › o mês da emissão`;
export const CAMINHO_DO_XML = caminhoDoXml('tomadas');

/** O XML da nota no Drive, como a função `ponte` gravou: { id, link, mes, pastaMes, cancelada } ou null (não está lá). */
export function xmlDaNota(doc) {
  const x = doc && doc.xml_drive;
  if (!x || typeof x !== 'object' || !idDoDrive(x.id)) return null;
  return { id: x.id, link: linkDoArquivo(x.id), mes: mesValido(x.mes) ? x.mes : null,
    pastaMes: idDoDrive(x.pasta_mes) ? x.pasta_mes : null, cancelada: x.cancelada === true };
}

/** A empresa tem a pasta do Drive no cadastro (o id, ou o endereço de uma pasta do Drive) — sem ela, o XML não vai. */
export function temPastaNoCadastro(c) {
  if (!c) return false;
  if (idDoDrive(c.drive_folder_id)) return true;
  const m = String(c.drive_folder_url || '').match(/\/folders\/([A-Za-z0-9_-]{10,200})/) || String(c.drive_folder_url || '').match(/[?&]id=([A-Za-z0-9_-]{10,200})/);
  return !!m;
}

/** Os XML de uma empresa no mês da EMISSÃO (o mês da pasta e o do Emissor Nacional), das notas dela emitidas no mês
 *  (de qualquer competência): { pasta (o link da pasta do mês, ou vazio), noDrive (na pasta do mês), canceladas (na
 *  CANCELADAS), faltam (ainda sem o XML no Drive), emitidas, semPasta (a empresa sem a pasta do Drive no cadastro) }. */
export function driveDaEmpresa(emitidas, cliente, comp) {
  const r = { pasta: '', noDrive: 0, canceladas: 0, faltam: 0, emitidas: 0, semPasta: !temPastaNoCadastro(cliente) };
  let pasta = null;
  for (const d of emitidas || []) {
    r.emitidas++;
    const x = xmlDaNota(d);
    if (!x) { r.faltam++; continue; }
    if (x.cancelada) r.canceladas++; else r.noDrive++;
    // a pasta do mês da tela (a nota cujo XML está noutro mês, que não deveria vir aqui, não manda na pasta)
    if (!pasta && x.pastaMes && (!x.mes || x.mes === comp)) pasta = x.pastaMes;
  }
  r.pasta = linkDaPasta(pasta);
  return r;
}

/** O que a linha da empresa diz do Drive → { texto, aviso, link } (texto vazio = nada a dizer: nenhuma nota emitida no mês). */
export function textoDoDrive(d, comp) {
  if (!d || !d.emitidas) return { texto: '', aviso: false, link: '' };
  const mes = mesPorExtenso(comp);
  const notas = k => k === 1 ? '1 nota emitida' : `${k} notas emitidas`;
  if (!d.noDrive && !d.canceladas) {
    const os = d.faltam === 1 ? 'O XML da nota emitida' : `Os XML das ${d.faltam} notas emitidas`;
    if (d.semPasta) return { texto: `${os} em ${mes} ${d.faltam === 1 ? 'não vai' : 'não vão'} pro Drive: a empresa está sem a pasta do Drive no cadastro.`, aviso: true, link: '' };
    return { texto: `${os} em ${mes} ainda ${d.faltam === 1 ? 'não está' : 'não estão'} no Drive.`, aviso: false, link: '' };
  }
  const partes = d.noDrive
    ? [`XML no Drive: ${notas(d.noDrive)} em ${mes}`, d.canceladas ? `, mais ${d.canceladas === 1 ? '1 cancelada' : d.canceladas + ' canceladas'} na pasta CANCELADAS` : '']
    : [`XML no Drive: ${notas(d.canceladas)} em ${mes}, ${d.canceladas === 1 ? 'cancelada' : 'todas canceladas'} (na pasta CANCELADAS)`];
  if (d.faltam) partes.push(`; ${d.faltam} ainda sem o XML`);
  return { texto: partes.join('') + '.', aviso: d.faltam > 0, link: d.pasta };
}

/** Junta tudo por empresa: [{ id, cliente, notas (pela emissão, depois o número), resumo, leitura, drive }], pelo nome.
 *  Entra a empresa com nota no mês e a que tem a leitura (a lista da ponte), mesmo sem nota. `emitidas` são as notas
 *  emitidas no mês (o XML no Drive, pela emissão); sem elas (a leitura falhou), `drive` fica null. */
export function porEmpresa(notas, clientes, leituras, { emitidas = null, comp = null } = {}) {
  const cli = new Map((clientes || []).map(c => [c.id, c]));
  const cob = new Map((leituras || []).map(l => [l.cliente_id, l]));
  const emit = new Map();
  for (const d of emitidas || []) { if (!emit.has(d.cliente_id)) emit.set(d.cliente_id, []); emit.get(d.cliente_id).push(d); }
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
    const drive = emitidas == null ? null : driveDaEmpresa(emit.get(g.id) || [], g.cliente, comp);
    return { ...g, resumo: resumoDaEmpresa(g.notas), leitura: situacaoDaLeitura(cob.get(g.id), comp), drive };
  });
  return out.sort((a, b) => nomeDaEmpresa(a.cliente).localeCompare(nomeDaEmpresa(b.cliente), 'pt-BR'));
}

const semAcento = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** O grupo entra no foco? */
export function noFoco(g, foco) {
  if (foco === 'retencao') return g.resumo.comRetencao > 0;
  if (foco === 'depois') return g.resumo.depois > 0;
  if (foco === 'sem_leitura') return g.leitura.chave !== 'ok';
  if (foco === 'dominio') return g.difere === true;
  if (foco === 'recolher') return !!(g.retencoes && g.retencoes.pendente);
  return g.notas.length > 0;
}

/** Os números dos cartões do alto (os de FOCOS ou os da tela, focosDe). */
export function contarFocos(grupos, focos = FOCOS) {
  return Object.fromEntries(focos.map(f => [f.id, grupos.filter(g => noFoco(g, f.id)).length]));
}

/** O foco e a busca (o nome, o fantasia, o CNPJ da empresa e o nome ou o documento da outra parte — o prestador da tomada,
 *  o tomador da prestada; sem acento, todas as palavras). */
export function filtrar(grupos, foco, busca, id = 'tomadas') {
  const palavras = semAcento(busca).split(/\s+/).filter(Boolean);
  const lado = telaDe(id).lado;
  return grupos.filter(g => noFoco(g, foco) && palavras.every(p => {
    const c = g.cliente || {};
    const alvo = semAcento([c.nome_principal, c.nome_fantasia, c.documento, ...g.notas.flatMap(d => [d[lado + '_nome'], d[lado + '_doc']])].join(' '));
    return alvo.includes(p) || alvo.replace(/[.\-/]/g, '').includes(p.replace(/[.\-/]/g, ''));
  }));
}
