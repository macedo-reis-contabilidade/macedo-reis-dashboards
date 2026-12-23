// ============================================================
// MACEDO & REIS — As abas dos Alvarás (11/12/2026, pedido da Adaini, pelo Samuel). Regra pura, sem banco e sem tela,
// pra tela dos Alvarás (societario-alvaras.html), o recado do assistente nela (assistente-escritorio.js) e os testes
// (tests/alvaras-abas.test.mjs):
//  • os dos Bombeiros: o escritório não encaminha a renovação, só avisa o cliente quando sabe o vencimento. Ficam numa aba
//    só deles, fora do Todos e dos outros números do alto, pra não misturar com os de localização e sanitário, que o
//    escritório encaminha;
//  • o primeiro alvará da empresa, encaminhado e ainda não emitido (status 'encaminhado'): a aba Encaminhados (1ª vez).
//    Não é vigente nem vencido (ainda não saiu), e sai dela pelo "Alvará emitido", com o número e o vencimento.
// ============================================================
const semAcento = s => String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** O alvará é dos Bombeiros: pelo tipo (Bombeiros, AVCB, APPCI, PPCI, CLCB) ou pelo órgão emissor (Bombeiros, CBMRS). */
export function ehDosBombeiros(a) {
  if (!a) return false;
  const tipo = semAcento(a.tipo), orgao = semAcento(a.orgao);
  return /bombeir|\b(avcb|appci|ppci|clcb|cbmrs)\b/.test(tipo) || /bombeir|\bcbmrs\b/.test(orgao);
}

/** Os status da tela, com o nome que aparece. */
export const STATUS = { vigente: 'Vigente', em_renovacao: 'Em renovação', encaminhado: 'Encaminhado (1ª vez)', a_confirmar: 'A confirmar' };

const dia = v => String(v || '').slice(0, 10);
export const aConfirmar = a => !!a && a.status === 'a_confirmar';
export const emRenovacao = a => !!a && a.status === 'em_renovacao';
export const encaminhado = a => !!a && a.status === 'encaminhado';
/** Vencido: o vencimento antes de hoje ('AAAA-MM-DD'), fora o "a confirmar" e o encaminhado (o primeiro alvará ainda não saiu). */
export const vencido = (a, hoje) => !!a && !aConfirmar(a) && !encaminhado(a) && !!a.vencimento && dia(a.vencimento) < hoje;
export const vigente = (a, hoje) => !!a && !aConfirmar(a) && !emRenovacao(a) && !encaminhado(a) && !vencido(a, hoje);
/** Vigente e vencendo até a data (inclusive). */
export const venceAte = (a, hoje, ate) => vigente(a, hoje) && !!a.vencimento && dia(a.vencimento) <= ate;

/** As abas do alto, na ordem da tela. As do escritório não contam os dos Bombeiros; a dos Bombeiros só tem eles. */
export const ABAS = ['vencidos', 'prox30', 'vigentes', 'renovacao', 'encaminhados', 'aconfirmar', 'todos', 'bombeiros'];

/** O alvará está na aba? datas = { hoje, em30 } ('AAAA-MM-DD'). */
export function naAba(a, aba, { hoje, em30 }) {
  if (aba === 'bombeiros') return ehDosBombeiros(a);
  if (!a || ehDosBombeiros(a)) return false;
  switch (aba) {
    case 'vencidos': return vencido(a, hoje);
    case 'prox30': return venceAte(a, hoje, em30);
    case 'vigentes': return vigente(a, hoje);
    case 'renovacao': return emRenovacao(a);
    case 'encaminhados': return encaminhado(a);
    case 'aconfirmar': return aConfirmar(a);
    case 'todos': return true;
    default: return false;
  }
}

/** Quantos em cada aba: { vencidos: n, …, todos: n, bombeiros: n }. */
export function contarAbas(lista, datas) {
  const c = Object.fromEntries(ABAS.map(x => [x, 0]));
  (lista || []).forEach(a => ABAS.forEach(x => { if (naAba(a, x, datas)) c[x]++; }));
  return c;
}

/** A situação que a linha mostra: { chave, texto } — vencido, encaminhado, a confirmar, em renovação ou vigente. */
export function situacaoDaLinha(a, hoje) {
  if (vencido(a, hoje)) return { chave: 'vencido', texto: 'Vencido' };
  if (encaminhado(a)) return { chave: 'encaminhado', texto: STATUS.encaminhado };
  if (aConfirmar(a)) return { chave: 'a_confirmar', texto: STATUS.a_confirmar };
  if (emRenovacao(a)) return { chave: 'em_renovacao', texto: STATUS.em_renovacao };
  return { chave: 'vigente', texto: STATUS.vigente };
}

/** As etiquetas da linha, na ordem: a situação e, no vencido que já está em renovação, também o "Em renovação"
 *  (11/12/2026, pedido da Adaini: ver de relance o vencido que já está sendo renovado, ao lado do "Vencido"). Com o em30,
 *  o vigente que vence até essa data diz em quantos dias, no lugar do "Vigente" (23/12/2026). */
export function etiquetasDaLinha(a, hoje, em30) {
  const sit = situacaoDaLinha(a, hoje);
  if (em30 && venceAte(a, hoje, em30)) {
    const n = Math.round((Date.parse(dia(a.vencimento)) - Date.parse(hoje)) / 86400000);
    return [{ chave: 'vencendo', texto: n === 0 ? 'Vence hoje' : n === 1 ? 'Vence amanhã' : 'Vence em ' + n + ' dias' }];
  }
  return sit.chave === 'vencido' && emRenovacao(a) ? [sit, { chave: 'em_renovacao', texto: STATUS.em_renovacao }] : [sit];
}
