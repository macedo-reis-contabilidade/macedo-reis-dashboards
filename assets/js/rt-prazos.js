// ============================================================
// MACEDO & REIS — Reforma Tributária · prazos da opção IBS/CBS no Simples Nacional
// Fonte ÚNICA das datas que a tela, a análise técnica, o comunicado e a agenda mostram — quando o CGSN mudar
// um prazo, muda aqui e em rt_casos.prazo_opcao (o banco guarda o prazo de cada caso).
//
// Resolução CGSN 186/2026, alterada pela Resolução CGSN 194/2026 (DOU de 28/09/2026); nota da Receita Federal
// de 29/09/2026 ("Simples Nacional 2027: entenda os novos prazos"):
//   · opção pelo regime regular de IBS/CBS ("por fora"): 01/09 a 30/10/2026, efeitos a partir de 01/01/2027;
//   · opção pelo Simples Nacional para 2027: 01/09 a 15/10/2026;
//   · cancelamento das opções: 03/11 a 20/12/2026 — o cancelamento é irretratável.
// Até a 194 eram 30/09 (opção) e "até 30/11" (cancelamento). Próximas janelas (Res. CGSN 190/2026, art. 40-D,
// efeitos a partir de 2027): março (efeito em 1º/jul) e setembro (efeito em 1º/jan seguinte).
// ============================================================
export const RT_PRAZO = {
  opcaoFim: '2026-10-30',          // último dia da opção pelo regime regular de IBS/CBS com efeito em 01/01/2027
  opcao: '30/10/2026',
  opcaoDM: '30/10',
  simples: '15/10/2026',           // opção pelo Simples Nacional para 2027
  cancelaDe: '03/11/2026',
  cancelaAte: '20/12/2026',
  cancelaAteDM: '20/12',
  cancelamento: 'de 03/11 a 20/12/2026',
  norma: 'Resolução CGSN 186/2026, alterada pela 194/2026',
  proxima: 'março/2027',
  proximaEfeito: 'julho/2027'
};

// ============================================================
// O INÍCIO DA COBRANÇA E AS NOTAS (28/12/2026). A CBS, o IBS novo e o Imposto Seletivo são cobrados a partir de 01/03/2027:
// o acordo do governo federal com o Comitê Gestor e as confederações, que o ministro relator homologou no STF em 21/12/2026 (ADI 8.053
// e 8.071; já vale, e o Plenário ainda vai confirmar, sem data), e o comunicado conjunto da Receita e do Comitê Gestor de
// 23/12/2026. Até 28/02/2027 seguem o PIS, a Cofins e o IPI, e o destaque da CBS e do IBS na nota é teste, sem recolher. O
// efeito da opção por dentro ou por fora e as tabelas novas do DAS seguem em 01/01/2027.
// As notas do optante do Simples: o Ato Conjunto RFB/CGIBS nº 4/2026, art. 1º, § 1º, na redação do Ato Conjunto nº 27/2026
// (DOU de 23/12/2026) — quem NÃO optou pelo regime regular, a partir de 01/03/2027, em todos os documentos; quem optou por
// fora não está nessa dispensa e segue o calendário geral das empresas, que já começou (leitura do escritório): com a opção
// valendo desde 01/01/2027, destaca desde então. Pelo Ato nº 7 (de 13/11 a 22/12/2026), a NFS-e de serviço era em 01/01/2027
// e o resto em 01/03/2027, pros dois. "Manter" não dispensa a adequação do emissor.
// A análise técnica, o comunicado, a apresentação, o relatório do Analisador de notas e a tela leem daqui; as regras
// INICIO-COBRANCA-2027 e OPC-JANELA da Base legal dizem o mesmo. Mudou a data (o Plenário, um ato novo), mude aqui e lá.
// ============================================================
export const RT_COBRANCA = {
  inicio: '01/03/2027',
  mes: 'março de 2027',
  testeAte: '28/02/2027',
  norma: 'decisão do STF de 21/12/2026 nas ADI 8.053 e 8.071 e comunicado conjunto da Receita Federal e do Comitê Gestor do IBS de 23/12/2026',
  ressalva: 'a decisão já vale, e o Plenário do STF ainda vai confirmar',
  // o simulador mostra seis meses cheios de cobrança; em 2027, o primeiro semestre tem quatro
  meses2027: 'no primeiro semestre de 2027 são quatro meses, de março a junho'
};
export const RT_NOTAS = {
  dentro: '01/03/2027',
  fora: '01/01/2027',
  norma: 'Ato Conjunto RFB/CGIBS nº 4/2026, art. 1º, § 1º, na redação do Ato Conjunto nº 27/2026',
  texto: 'para quem paga tudo no DAS, a partir de 01/03/2027, em todos os documentos (NFS-e, NF-e, NFC-e, CT-e e os demais); para quem optou por pagar a CBS e o IBS por fora, desde 01/01/2027, com o destaque só como teste até 28/02/2027'
};
// o texto gravado antes do adiamento (o fundamento de um caso) dizia "do primeiro semestre de 2027": a conta é a mesma, de
// seis meses cheios de cobrança
export const semOSemestre = t => String(t == null ? '' : t).replace(/\b(do|no) primeiro semestre de 2027/g, (_, p) => (p === 'do' ? 'de' : 'em') + ' seis meses de cobrança');

// a janela de 2026 está aberta? (hojeISO = 'AAAA-MM-DD' no fuso local)
export const janelaAberta = hojeISO => String(hojeISO || '') <= RT_PRAZO.opcaoFim;

// ============================================================
// AS JANELAS, ANO A ANO, E EM QUE FASE ESTAMOS (17/12/2026: o painel da tela dizia "encerrado" desde 31/10, com o prazo
// da opção de 2026). Em 2026, a Res. CGSN 186/2026, art. 2º, na redação da 194/2026: a opção de 01/09 a 30/10 e o
// cancelamento de 03/11 a 20/12, com efeito em 01/01/2027. De 2027 em diante, a Res. CGSN 140, art. 40-D (redação da
// 190/2026; o § 2º, da 196/2026): a opção pelo regime regular, ou a renúncia a ele, em março (efeito em 01/07) e em
// setembro (efeito em 01/01 do ano seguinte); o cancelamento da de março de 01 a 31/05 e o da de setembro de 01 a 30/11.
// O cancelamento é irretratável, e cancelada a opção não há outra pro mesmo semestre. As regras OPC-JANELA e
// OPC-MANUTENCAO da Base legal dizem o mesmo; mudou o CGSN, mude aqui e lá.
// ============================================================
import { diaUtil, diasEntre, somaDias, fmtData, diaSemana, feriado, isoValida } from './rescisao-datas.js';

export function janelasDoAno(ano) {
  if (ano === 2026) return [
    { tipo: 'opcao', ano, de: '2026-09-01', ate: '2026-10-30', efeito: '2027-01-01', mes: null },
    { tipo: 'cancelamento', ano, de: '2026-11-03', ate: '2026-12-20', efeito: '2027-01-01', mes: null }
  ];
  if (!(ano > 2026)) return [];
  return [
    { tipo: 'opcao', ano, de: ano + '-03-01', ate: ano + '-03-31', efeito: ano + '-07-01', mes: 'março' },
    { tipo: 'cancelamento', ano, de: ano + '-05-01', ate: ano + '-05-31', efeito: ano + '-07-01', mes: 'março' },
    { tipo: 'opcao', ano, de: ano + '-09-01', ate: ano + '-09-30', efeito: (ano + 1) + '-01-01', mes: 'setembro' },
    { tipo: 'cancelamento', ano, de: ano + '-11-01', ate: ano + '-11-30', efeito: (ano + 1) + '-01-01', mes: 'setembro' }
  ];
}

// o último dia útil até a data (o prazo que cai no fim de semana ou no feriado: o trabalho fecha no dia útil antes)
export function ultimoDiaUtil(iso) {
  let d = iso;
  for (let i = 0; i < 10 && !diaUtil(d); i++) d = somaDias(d, -1);
  return d;
}

// a fase de hoje: a janela aberta (com o último dia útil dela e quantos dias faltam) ou, fechada, a próxima
//   { fase: 'opcao' | 'cancelamento' | 'fechada', janela, ate (o dia em que o trabalho fecha: o último dia útil, ou o fim
//     legal quando hoje já passou dele, no fim de semana do prazo), dias (até o ate; na fechada, até a próxima abrir),
//     proxima (a próxima janela), proximaOpcao (a próxima janela de opção) }
export function faseDaOpcao(hoje) {
  if (!isoValida(hoje)) return null;
  const ano = +hoje.slice(0, 4);
  const todas = [...janelasDoAno(ano - 1), ...janelasDoAno(ano), ...janelasDoAno(ano + 1)].sort((a, b) => (a.de < b.de ? -1 : a.de > b.de ? 1 : 0));
  const futuras = todas.filter(j => j.de > hoje);
  const proximaOpcao = futuras.find(j => j.tipo === 'opcao') || null;
  const janela = todas.find(j => hoje >= j.de && hoje <= j.ate);
  if (janela) {
    const util = ultimoDiaUtil(janela.ate);
    const ate = hoje > util ? janela.ate : util;
    return { fase: janela.tipo, janela, ate, dias: diasEntre(hoje, ate), proxima: futuras[0] || null, proximaOpcao };
  }
  const proxima = futuras[0] || null;
  return { fase: 'fechada', janela: null, ate: null, dias: proxima ? diasEntre(hoje, proxima.de) : null, proxima, proximaOpcao };
}

const dm = iso => fmtData(iso).slice(0, 5);
// por que o fim legal não é o dia do trabalho: "um domingo", "um sábado", "feriado (Natal)"
function porQueNaoUtil(iso) {
  const s = new Date(iso + 'T12:00:00Z').getUTCDay();
  if (s === 0) return 'um domingo';
  if (s === 6) return 'um sábado';
  const f = feriado(iso);
  return f ? 'feriado (' + f + ')' : 'dia sem expediente';
}
// o que se faz na janela, em palavras
function oQueSeFaz(j) {
  if (!j) return '';
  if (j.ano === 2026) return j.tipo === 'opcao' ? 'prazo da opção' : 'cancelar a opção por fora';
  return j.tipo === 'opcao' ? 'opção ou renúncia de ' + j.mes + ' (efeito em ' + fmtData(j.efeito) + ')'
    : 'cancelar a opção ou a renúncia de ' + j.mes;
}

// os textos da tela pra fase: o subtítulo do alto, a legenda do prazo no painel, a nota do fim legal e o título do bloco
// da recomendação. Puro: a tela só põe no lugar (textContent)
export function textosDaFase(f) {
  if (!f) return null;
  const j = f.janela;
  const moveu = j && f.ate !== j.ate;
  const nota = moveu ? 'o prazo vai até ' + fmtData(j.ate) + ', ' + porQueNaoUtil(j.ate) + ': ' + fmtData(f.ate) + ' é o último dia útil' : '';
  const ateExtenso = f.ate ? diaSemana(f.ate) + ', ' + dm(f.ate) : '';
  if (f.fase === 'fechada') {
    const p = f.proxima;
    const po = f.proximaOpcao;
    const legenda = p ? 'até ' + fmtData(p.de) + ' · abre ' + (p.tipo === 'opcao' ? 'a ' + (p.ano === 2026 ? 'opção' : 'janela de ' + p.mes) : 'o cancelamento' + (p.ano === 2026 ? ' da opção' : ' da janela de ' + p.mes)) : '';
    const sub = p && p.tipo === 'cancelamento' ? 'Clientes do Simples: o cancelamento da opção' + (p.ano === 2026 ? ' por fora' : ' ou da renúncia de ' + p.mes) + ' vai de ' + dm(p.de) + ' a ' + fmtData(p.ate)
        + ', e não tem volta (' + (p.ano === 2026 ? 'Res. CGSN 194/2026' : 'Res. CGSN 140, art. 40-D, § 2º') + ').'
      : po ? 'Clientes do Simples: a próxima janela da opção por fora é de ' + dm(po.de) + ' a ' + fmtData(po.ate)
      + (po.ano === 2026 ? '' : ', a opção ou a renúncia a ela') + ', com efeito em ' + fmtData(po.efeito)
      + (po.ano === 2026 ? ' (Res. CGSN 194/2026).' : ' (Res. CGSN 140, art. 40-D).') : '';
    return { fase: f.fase, sub, legenda, nota: '', titulo: 'A recomendação do sistema', ateExtenso: '' };
  }
  const legenda = 'até ' + fmtData(f.ate) + ' · ' + oQueSeFaz(j);
  let sub;
  if (j.ano === 2026 && j.tipo === 'opcao') sub = 'Clientes do Simples com decisão até ' + dm(j.ate) + ' (Res. CGSN 194/2026): validar o perfil, simular por dentro × por fora, decidir e comunicar.';
  else if (j.ano === 2026) sub = 'Clientes do Simples: a opção por fora registrada se cancela até ' + diaSemana(f.ate) + ', ' + fmtData(f.ate)
    + (moveu ? ' (o prazo vai até ' + dm(j.ate) + ', ' + porQueNaoUtil(j.ate) + ')' : '') + ', e o cancelamento não tem volta (Res. CGSN 194/2026). Abaixo, o que o sistema recomenda em cada empresa.';
  else if (j.tipo === 'opcao') sub = 'Clientes do Simples: a janela de ' + j.mes + ' vai até ' + fmtData(f.ate) + ', a opção por fora ou a renúncia a ela, com efeito em ' + fmtData(j.efeito) + ' (Res. CGSN 140, art. 40-D).';
  else sub = 'Clientes do Simples: a opção ou a renúncia de ' + j.mes + ' se cancela até ' + fmtData(f.ate) + ', e o cancelamento não tem volta (Res. CGSN 140, art. 40-D, § 2º).';
  const titulo = j.tipo === 'cancelamento' ? 'O que fazer até ' + ateExtenso : 'A recomendação do sistema';
  return { fase: f.fase, sub, legenda, nota, titulo, ateExtenso };
}

// ---------- a entrada no Simples Nacional pra valer em 1º de janeiro de um ano ----------
// De 01 a 30/09 do ano anterior (LC 123, art. 16, na redação da LC 214) · pra 2027, e só pra ele, até 15/10/2026 (Res. CGSN
// 194/2026). Uma fonte só pro Comparativo tributário: a tela, o assistente e a apresentação pro cliente.
export const ultimoDiaDaEntrada = ano => (Number(ano) === 2027 ? RT_PRAZO.simples.split('/').reverse().join('-') : (Number(ano) - 1) + '-09-30');
export const janelaDaEntrada = ano => { const f = ultimoDiaDaEntrada(ano); return '01' + (f.slice(5, 7) === '09' ? '' : '/09') + ' a ' + fmtData(f); };
