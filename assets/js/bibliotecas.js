// =====================================================================
// MACEDO & REIS — As bibliotecas de fora, só na hora de usar (23/12/2026)
// O gerador de PDF (jsPDF), o de planilha (SheetJS), o leitor de PDF (pdf.js) e o de ZIP (JSZip) vêm da cdnjs. Treze telas
// os pediam em toda abertura e esperavam por eles antes de aparecer, por causa de um botão que quase nunca se usa (o
// Excel, o Importar): no dia em que a cdnjs demorasse, Clientes, os Boletos e a Folha demoravam junto. Agora cada um vem
// no clique de quem precisa, uma vez por tela aberta, e o navegador guarda o arquivo pra próxima.
//   if (!(await biblioteca('pdf'))) { alert(naoVeio('pdf')); return; }
//   const { jsPDF } = window.jspdf;
// Enquanto ela vem, o botão clicado fica desligado. O que vai no arquivo a tela junta ANTES da espera: quem troca de empresa
// enquanto o gerador vem não pode ter o nome de uma no recibo da outra.
// Tela nova não põe <script src="https://…">: pede por aqui. Testes: tests/bibliotecas.test.mjs.
// =====================================================================

const CDNJS = 'https://cdnjs.cloudflare.com/ajax/libs/', g = globalThis;
/** Cada uma: o endereço, com a versão exata; se já está na tela; e como ela se chama numa frase. */
export const BIBLIOTECAS = Object.freeze({
  pdf: { url: CDNJS + 'jspdf/2.5.1/jspdf.umd.min.js', pronta: () => !!(g.jspdf && g.jspdf.jsPDF), nome: 'o gerador de PDF' },
  planilha: { url: CDNJS + 'xlsx/0.18.5/xlsx.full.min.js', pronta: () => !!g.XLSX, nome: 'o gerador de planilha' },
  leitorDePdf: { url: CDNJS + 'pdf.js/3.11.174/pdf.min.js', pronta: () => !!g.pdfjsLib, nome: 'o leitor de PDF' },
  zip: { url: CDNJS + 'jszip/3.10.1/jszip.min.js', pronta: () => !!g.JSZip, nome: 'o leitor de ZIP' }
});

/** O pdf.js lê num trabalhador à parte: quem usa o leitor diz o endereço (pdfjsLib.GlobalWorkerOptions.workerSrc). */
export const PDFJS_WORKER = CDNJS + 'pdf.js/3.11.174/pdf.worker.min.js';

const vindo = {};
function trazer(qual, b) {
  return new Promise(pronto => {
    const s = document.createElement('script');
    s.src = b.url;
    s.onload = () => { delete vindo[qual]; pronto(b.pronta()); };
    s.onerror = () => { delete vindo[qual]; s.remove(); pronto(false); };
    document.head.appendChild(s);
  });
}
/** Traz a biblioteca, se ainda não veio. true = pronta; false = não deu (a internet, a cdnjs fora): o próximo pedido tenta de novo. */
export async function biblioteca(qual) {
  const b = BIBLIOTECAS[qual];
  if (!b) throw new Error('biblioteca desconhecida: ' + qual);
  if (b.pronta()) return true;
  if (typeof document === 'undefined') return false;
  // enquanto ela vem, o botão que a pediu fica desligado: dois cliques na espera fariam dois arquivos
  const foco = document.activeElement, botao = foco && foco.tagName === 'BUTTON' && !foco.disabled ? foco : null;
  if (botao) botao.disabled = true;
  try { return await (vindo[qual] || (vindo[qual] = trazer(qual, b))); }
  finally { if (botao) { botao.disabled = false; if (document.activeElement === document.body) botao.focus(); } }
}

/** A frase pra tela quando ela não vem. */
export const naoVeio = qual => 'Não consegui carregar ' + BIBLIOTECAS[qual].nome + ' agora. Confira a internet e tente de novo.';
