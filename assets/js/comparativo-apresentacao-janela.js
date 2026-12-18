// ============================================================================
// MACEDO & REIS — A janela da apresentação do estudo tributário pro cliente (29/11/2026, pedido do Samuel: "um local onde
// possamos clicar pra gerar uma apresentação do estudo, gostaria de algo objetivo, de simples entendimento para o cliente e
// de forma bem ilustrada, com imagens por exemplo, e não só coisas escritas").
// Aberta pelo botão "Apresentação pro cliente" do Comparativo tributário (fiscal-comparativo.html), com a conta que a tela
// acabou de fazer (contaDoEstudo): as cinco imagens (comparativo-apresentacao-imagem.js), cada uma com o Copiar e o Baixar,
// a mensagem pronta pro WhatsApp e o "Baixar em PDF", as cinco num arquivo só, uma por página (pra mandar por e-mail ou
// mostrar na reunião). A empresa (o nome que vai nas imagens) refaz as imagens; o cliente (o nome de quem recebe) muda só a
// mensagem. Com o estudo provisório, o aviso no alto diz o que ainda pode virar o resultado, e as imagens e a mensagem saem
// com "estudo preliminar". A janela em si é a de janela-whats.js, a mesma dos produtos da Vitrine. Nada é gravado.
// ============================================================================
import { TITULO, IMAGENS, apresentacaoDoEstudo, faltasDoEstudo, mensagemDaApresentacao, nomeDoArquivo, nomeDoPdf } from './comparativo-apresentacao.js';
import { imagensDaApresentacao } from './comparativo-apresentacao-imagem.js';
import { criarJanelaWhats, ROTULO, esc, carregarJsPdf, pdfDeImagens } from './janela-whats.js';

const $ = id => document.getElementById(id);
const CAMPO = 'display:flex; flex-direction:column; gap:4px;';
export { JSPDF_URL, LARGURA_PDF } from './janela-whats.js';

const juntar = l => (l.length <= 1 ? (l[0] || '') : l.slice(0, -1).join(', ') + ' e ' + l[l.length - 1]);

// o PDF: uma página por imagem, do tamanho dela (a regra é a do janela-whats.js, com o título do estudo)
export function pdfDasImagens(JsPDF, canvases, { empresa = '' } = {}) {
  return pdfDeImagens(JsPDF, canvases, { titulo: TITULO, empresa });
}

function mensagem(s) {
  const st = s.st;
  return st.ap ? mensagemDaApresentacao(st.ap, { cliente: st.cliente, quem: st.quem }) : '';
}

async function baixarPdf(s, j) {
  if (s.st.montandoPdf) return;
  s.st.montandoPdf = true;
  const botao = $('aprPdf');
  if (botao) botao.disabled = true;
  s.aviso('Montando o PDF…');
  try {
    const J = await carregarJsPdf();
    if (!s.ativa()) return;
    const cs = s.canvases.slice();
    const doc = pdfDasImagens(J, cs, { empresa: s.st.empresa });
    j.baixar(doc.output('blob'), nomeDoPdf(s.st.ap));
    s.aviso(`PDF baixado: as ${cs.length} imagens, uma por página.`, 'var(--ok)');
  } catch (e) {
    s.aviso('Não deu pra montar o PDF agora: tente de novo, ou baixe as imagens.', 'var(--err)');
  } finally {
    s.st.montandoPdf = false;
    if (botao) botao.disabled = false;
  }
}

const janela = criarJanelaWhats({
  id: 'apr', ov: 'ovApresentacao', titulo: 'Apresentação do estudo pro cliente', foco: 'aprEmpresa',
  campos: `
      <div id="aprPrelim" role="note" hidden style="margin-bottom:12px; padding:10px 14px; border-radius:10px; border:1px solid rgba(230,180,80,.55); background:rgba(230,180,80,.10); color:var(--text); font-size:13px; line-height:1.5;"></div>
      <div style="display:flex; flex-wrap:wrap; gap:12px 18px; align-items:flex-end; margin-bottom:12px;">
        <label style="${CAMPO} flex:3 1 260px; min-width:0;"><span style="${ROTULO}">A empresa (o nome que vai nas imagens)</span><input id="aprEmpresa" class="input" maxlength="90" autocomplete="off"></label>
        <label style="${CAMPO} flex:2 1 220px; min-width:0;"><span style="${ROTULO}">Cliente (pra mensagem)</span><input id="aprCliente" class="input" maxlength="120" placeholder="o nome de quem recebe" autocomplete="off"></label>
      </div>`,
  instrucao: 'No WhatsApp: copie a imagem 1, cole na conversa (Ctrl+V) e mande; depois as outras, na ordem, e a mensagem por último. Pra mandar por e-mail ou mostrar na reunião, o "Baixar em PDF" junta as cinco num arquivo só, uma por página.',
  legenda: i => IMAGENS[i] || '',
  nomeDoArquivo: (s, i, n) => nomeDoArquivo(s.st.ap, i, n),
  botoes: [{ id: 'Pdf', rotulo: 'Baixar em PDF', titulo: 'As imagens num arquivo só, uma por página: pra mandar por e-mail ou mostrar na reunião', acao: baixarPdf }],
  ligar(j) {
    $('aprEmpresa').addEventListener('input', () => {
      const s = j.sessao();
      if (!s) return;
      s.st.empresa = $('aprEmpresa').value;
      j.redesenharDepois();
    });
    // o nome de quem recebe só muda a mensagem: as imagens ficam como estão
    $('aprCliente').addEventListener('input', () => {
      const s = j.sessao();
      if (!s) return;
      s.st.cliente = $('aprCliente').value;
      if (s.st.ap) $('aprMsg').value = mensagem(s);
    });
  },
  iniciar(s, { conta = null, empresa = '', cliente = '', quem = '', hoje = null, serie = null }) {
    s.st = { conta, empresa: String(empresa || ''), cliente: String(cliente || ''), quem: String(quem || ''), hoje, serie, ap: null };
    $('aprEmpresa').value = s.st.empresa;
    $('aprCliente').value = s.st.cliente;
    // o estudo provisório: o que ainda pode virar o resultado (as missões que decidem), antes de mandar
    const box = $('aprPrelim');
    if (conta && conta.roteiro && conta.roteiro.provisorio) {
      const faltas = faltasDoEstudo(conta);
      box.innerHTML = '<b>O estudo ainda é provisório.</b> ' + esc((faltas.length ? 'Pode virar o resultado: ' + juntar(faltas) + '. ' : '') +
        'As imagens e a mensagem saem como estudo preliminar; com o estudo pronto, abra a apresentação de novo.');
      box.hidden = false;
    } else { box.innerHTML = ''; box.hidden = true; }
  },
  preparar(s) {
    const st = s.st;
    if (apresentacaoDoEstudo({ conta: st.conta, empresa: st.empresa, hoje: st.hoje, serie: st.serie })) return true;
    s.aviso('Sem o resultado do estudo, não há o que apresentar: confira os números do estudo e abra de novo.', 'var(--err)');
    return false;
  },
  async gerar(s) {
    const st = s.st;
    st.ap = apresentacaoDoEstudo({ conta: st.conta, empresa: st.empresa, hoje: st.hoje, serie: st.serie });
    if (!st.ap) throw new Error('sem o resultado do estudo');
    const canvases = await imagensDaApresentacao(st.ap, { logo: s.logo });
    return { canvases, mensagem: mensagem(s) };
  }
});

// abre a janela. opc: { conta (o que contaDoEstudo devolveu), empresa (o nome que vai nas imagens), cliente (o nome de quem
// recebe), quem (o nome de quem manda), hoje ('AAAA-MM-DD'), serie (a receita datada da empresa: o período dos números),
// logo (Image da logo; sem ela, carrega assets/logo-mr.png) }
export function abrirApresentacao(opc = {}) {
  return janela.abrir(opc);
}
