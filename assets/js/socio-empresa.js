// ============================================================
// MACEDO & REIS — A empresa que é sócia de outra empresa (23/12/2026, nas melhorias que o Samuel deu liberdade pra fazer).
// Puro, sem DDL. Usam:
//  • o lote "Puxar dados da Receita" (clientes/index.html): no fim, quais empresas da carteira têm outra empresa no quadro
//    de sócios, com o que isso muda;
//  • os sócios da ficha (clientes/editar.html): o aviso, o "CNPJ" no lugar do "CPF" e o campo do documento, que aceita os
//    dois (até 23/12/2026 ele cortava o CNPJ em 11 números ao salvar o sócio pelo lápis).
// O que a empresa sócia muda, conferido em 23/12/2026:
//  • o e-BEF, o formulário dos beneficiários finais: a limitada com pessoa jurídica no quadro de sócios entrega
//    "anualmente, até o último dia do respectivo ano-calendário", "independentemente do faturamento" (IN RFB 2.290/2025;
//    o manual da Receita, versão 02, p. 7, 13 e 24). Sem a entrega, depois de uma intimação de 30 dias, o CNPJ é suspenso
//    (p. 21 e 22);
//  • o Simples: a empresa "de cujo capital participe outra pessoa jurídica" não pode optar (LC 123/2006, art. 3º, § 4º, I).
// O documento do sócio fica na coluna socios.cpf: 11 dígitos no CPF, 14 posições no CNPJ (com letras ou não).
// ============================================================
import { normalizarDocumento, ehCnpj, maskCPF, maskCNPJ } from './utils.js';

/** O manual da Receita, pra quem quiser conferir a regra. */
export const MANUAL_EBEF = 'https://www.gov.br/receitafederal/pt-br/centrais-de-conteudo/publicacoes/manuais/manual-e-BEF/manual_ebef_v02_rev060426.pdf';

/** O nome de empresa do sócio cadastrado sem o documento: termina em LTDA, EIRELI, S/A ou S.A. */
const NOME_DE_EMPRESA = /(^|\s)(ltda|eireli)\.?$|\ss(\/a|\.\s?a\.?)$/i;

/** O CNPJ do sócio que é empresa; vazio no sócio pessoa física e no sem documento. */
export const cnpjDoSocio = s => (s && ehCnpj(s.cpf) ? normalizarDocumento(s.cpf) : '');

/** O sócio é uma empresa: pelo CNPJ ou, sem documento nenhum, pelo nome. */
export function socioEhEmpresa(s) {
  if (!s) return false;
  if (cnpjDoSocio(s)) return true;
  return !String(s.cpf || '').trim() && NOME_DE_EMPRESA.test(String(s.nome || '').trim());
}

/** As empresas do quadro de sócios: [{ nome, cnpj }] (o cnpj vazio quando o cadastro só tem o nome). */
export const empresasSocias = socios => (Array.isArray(socios) ? socios : []).filter(socioEhEmpresa)
  .map(s => ({ nome: String(s.nome || '').trim(), cnpj: cnpjDoSocio(s) }));

/** Quem assina um documento é gente: os sócios sem as empresas (sem nenhum que sobre, todos). */
export function sociosQueAssinam(socios) {
  const pessoas = (socios || []).filter(s => !socioEhEmpresa(s));
  return pessoas.length ? pessoas : (socios || []);
}

/** O regime em que a empresa sócia é impedimento (o Simples e, dentro dele, o MEI). */
export const impedeOSimples = regime => /^(simples nacional|mei)$/i.test(String(regime || '').trim());

/** O que muda por ter uma empresa no quadro, em frases: o e-BEF e, no Simples, o impedimento. */
export function oQueMuda(regime) {
  const l = ['O e-BEF, o formulário dos beneficiários finais, é obrigatório, qualquer que seja o faturamento, e vence todo ano em 31/12.'];
  if (impedeOSimples(regime)) l.push('E, no Simples, empresa sócia impede a opção (LC 123, art. 3º, § 4º, I): confira.');
  return l;
}

/** O campo do documento do sócio: CPF até 11 números; com mais números, ou com letra, CNPJ. */
export function mascaraDoDocumento(valor) {
  const s = String(valor == null ? '' : valor).replace(/^\s*(cpf|cnpj)\b[\s:.\-]*/i, '').toUpperCase().replace(/[^0-9A-Z]/g, '');
  return /[A-Z]/.test(s) || s.length > 11 ? maskCNPJ(s) : maskCPF(s);
}

/** O que grava em socios.cpf: só os números do CPF, ou as 14 posições do CNPJ; vazio = nulo. */
export const documentoParaGravar = valor => normalizarDocumento(valor) || null;

/** O documento que não é CPF nem CNPJ (passou dos 11 números e parou antes dos 14): a frase do porquê, ou vazio. */
export function problemaDoDocumento(valor) {
  const s = String(valor == null ? '' : valor).toUpperCase().replace(/[^0-9A-Z]/g, '');
  if (ehCnpj(s) || (s.length <= 11 && !/[A-Z]/.test(s))) return '';
  return `O documento está com ${s.length} ${s.length === 1 ? 'posição' : 'posições'}: o CPF tem 11 números, e o CNPJ, 14 posições.`;
}
