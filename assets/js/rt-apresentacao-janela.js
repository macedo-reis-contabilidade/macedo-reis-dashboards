// ============================================================================
// MACEDO & REIS — Reforma Tributária · a janela da apresentação pro cliente (18/12/2026, no lugar do relatório do cliente).
// Aberta pelo "Apresentação pro cliente" da ficha de cada empresa (fiscal-reforma.html), com o caso e a simulação gravada
// (o motor rodado de novo na entrada dela): as imagens (rt-apresentacao-imagem.js), cada uma com o Copiar e o Baixar, a
// mensagem pronta pro WhatsApp e o "Baixar em PDF", todas num arquivo só, uma por página. Em cima, o que conferir antes de
// mandar (avisosDoCaso: a decisão diferente do portal, a simulação que diz o contrário, a que falta). A empresa (o nome nas
// imagens) refaz as imagens; o cliente (o nome de quem recebe) muda só a mensagem. A janela é a de janela-whats.js, a mesma
// da apresentação do Comparativo e dos produtos da Vitrine. Nada é gravado.
// ============================================================================
import { TITULO, apresentacaoDoCaso, avisosDoCaso, mensagemDaApresentacao, nomeDoArquivo, nomeDoPdf } from './rt-apresentacao.js';
import { imagensDaApresentacao } from './rt-apresentacao-imagem.js';
import { criarJanelaWhats, ROTULO, esc, carregarJsPdf, pdfDeImagens } from './janela-whats.js';

const $ = id => document.getElementById(id);
const CAMPO = 'display:flex; flex-direction:column; gap:4px;';

function mensagem(s) {
  const st = s.st;
  return st.ap ? mensagemDaApresentacao(st.ap, { cliente: st.cliente, quem: st.quem }) : '';
}
const montar = st => apresentacaoDoCaso({ empresa: st.empresa, caso: st.caso, sim: st.sim, hoje: st.hoje });
// a legenda de cada imagem é a da apresentação desenhada por último (com os números, quatro; sem eles, três)
let atual = null;

async function baixarPdf(s, j) {
  if (s.st.montandoPdf) return;
  s.st.montandoPdf = true;
  const botao = $('rtaPdf');
  if (botao) botao.disabled = true;
  s.aviso('Montando o PDF…');
  try {
    const J = await carregarJsPdf();
    if (!s.ativa()) return;
    const cs = s.canvases.slice();
    const doc = pdfDeImagens(J, cs, { titulo: TITULO, empresa: s.st.empresa });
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
  id: 'rta', ov: 'ovRtApresentacao', titulo: 'Apresentação pro cliente', foco: 'rtaEmpresa',
  campos: `
      <div id="rtaAvisos" role="note" hidden style="margin-bottom:12px; padding:10px 14px; border-radius:10px; border:1px solid rgba(230,180,80,.55); background:rgba(230,180,80,.10); color:var(--text); font-size:13px; line-height:1.5;"></div>
      <div style="display:flex; flex-wrap:wrap; gap:12px 18px; align-items:flex-end; margin-bottom:12px;">
        <label style="${CAMPO} flex:3 1 260px; min-width:0;"><span style="${ROTULO}">A empresa (o nome que vai nas imagens)</span><input id="rtaEmpresa" class="input" maxlength="90" autocomplete="off"></label>
        <label style="${CAMPO} flex:2 1 220px; min-width:0;"><span style="${ROTULO}">Cliente (pra mensagem)</span><input id="rtaCliente" class="input" maxlength="120" placeholder="o nome de quem recebe" autocomplete="off"></label>
      </div>`,
  instrucao: 'No WhatsApp: copie a imagem 1, cole na conversa (Ctrl+V) e mande; depois as outras, na ordem, e a mensagem por último. Pra mandar por e-mail ou mostrar na reunião, o "Baixar em PDF" junta as imagens num arquivo só, uma por página.',
  legenda: i => (atual && atual.imagens[i]) || '',
  nomeDoArquivo: (s, i, n) => nomeDoArquivo(s.st.ap, i, n),
  botoes: [{ id: 'Pdf', rotulo: 'Baixar em PDF', titulo: 'As imagens num arquivo só, uma por página: pra mandar por e-mail ou mostrar na reunião', acao: baixarPdf }],
  ligar(j) {
    $('rtaEmpresa').addEventListener('input', () => {
      const s = j.sessao();
      if (!s) return;
      s.st.empresa = $('rtaEmpresa').value;
      j.redesenharDepois();
    });
    $('rtaCliente').addEventListener('input', () => {
      const s = j.sessao();
      if (!s) return;
      s.st.cliente = $('rtaCliente').value;
      if (s.st.ap) $('rtaMsg').value = mensagem(s);
    });
  },
  iniciar(s, { caso = null, sim = null, empresa = '', cliente = '', quem = '', hoje = null, avisos = [] }) {
    s.st = { caso, sim, empresa: String(empresa || ''), cliente: String(cliente || ''), quem: String(quem || ''), hoje, ap: null };
    $('rtaEmpresa').value = s.st.empresa;
    $('rtaCliente').value = s.st.cliente;
    // os avisos da tela (a conta que não foi gravada) vêm antes dos do caso
    const av = [...(Array.isArray(avisos) ? avisos.map(String) : []), ...avisosDoCaso({ caso, sim, hoje })];
    const box = $('rtaAvisos');
    box.innerHTML = av.length ? '<b>Antes de mandar:</b><ul style="margin:4px 0 0; padding-left:18px;">' + av.map(t => '<li>' + esc(t) + '</li>').join('') + '</ul>' : '';
    box.hidden = !av.length;
  },
  preparar(s) {
    if (montar(s.st)) return true;
    s.aviso('Sem o caso, não há o que apresentar: feche e abra a ficha de novo.', 'var(--err)');
    return false;
  },
  async gerar(s) {
    const st = s.st;
    st.ap = montar(st);
    if (!st.ap) throw new Error('sem o caso');
    atual = st.ap;
    const canvases = await imagensDaApresentacao(st.ap, { logo: s.logo });
    return { canvases, mensagem: mensagem(s) };
  }
});

// abre a janela. opc: { caso (a linha de rt_casos), sim ({ ent, r, conclusao } ou null), empresa (o nome que vai nas
// imagens), cliente (o nome de quem recebe), quem (o nome de quem manda), hoje ('AAAA-MM-DD'), avisos (os da tela, texto
// puro, antes dos do caso), logo (Image; sem ela, carrega assets/logo-mr.png) }
export function abrirApresentacaoDoCaso(opc = {}) {
  return janela.abrir(opc);
}
