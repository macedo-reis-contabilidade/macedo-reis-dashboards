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
// Juntar com outra empresa (23/12/2026: a Thalia quis a apresentação "consolidada" de duas empresas dos mesmos sócios): as
// dos mesmos sócios vêm na lista, e a busca acha qualquer outra do cadastro. O estudo de cada uma é o gravado, senão o dos
// números do sistema, no mesmo comparativo (lerOutra, da página); a apresentação é a de comparativo-apresentacao-grupo.js.
// A empresa excluída do Simples (29/12/2026, o caso que a Thalia trouxe, pelo Samuel: "o objetivo nesse caso específico é
// mostrar como vai ficar e não qual opção é melhor"): com a marca do estudo (conta.semSimples), as cinco imagens são as de
// como ficam os impostos fora dele (comparativo-como-fica.js e -imagem.js), sem recomendar regime. A marca também está aqui
// (a caixa, com o que a Receita mostra): muda o estudo, na página, e refaz as imagens.
// ============================================================================
import { TITULO, IMAGENS, apresentacaoDoEstudo, faltasDoEstudo, comprasAltas, mensagemDaApresentacao, nomeDoArquivo, nomeDoPdf } from './comparativo-apresentacao.js';
import { apresentacaoDoGrupo, mensagemDoGrupo, nomeDasEmpresas, IMAGENS_DO_GRUPO } from './comparativo-apresentacao-grupo.js';
import { imagensDaApresentacao } from './comparativo-apresentacao-imagem.js';
import { comoFicaDoEstudo, mensagemDoComoFica, IMAGENS_COMO_FICA } from './comparativo-como-fica.js';
import { imagensDoComoFica } from './comparativo-como-fica-imagem.js';
import { criarJanelaWhats, ROTULO, esc, carregarJsPdf, pdfDeImagens } from './janela-whats.js';
import { ligarBuscaNoCadastro } from './cliente-cadastro.js';

const $ = id => document.getElementById(id);
const CAMPO = 'display:flex; flex-direction:column; gap:4px;';
export { LARGURA_PDF } from './janela-whats.js';

const juntar = l => (l.length <= 1 ? (l[0] || '') : l.slice(0, -1).join(', ') + ' e ' + l[l.length - 1]);

// o PDF: uma página por imagem, do tamanho dela (a regra é a do janela-whats.js, com o título do estudo)
export function pdfDasImagens(JsPDF, canvases, { empresa = '', titulo = TITULO } = {}) {
  return pdfDeImagens(JsPDF, canvases, { titulo, empresa });
}

function mensagem(s) {
  const st = s.st;
  if (!st.ap) return '';
  return (st.ap.comoFica ? mensagemDoComoFica : st.ap.grupo ? mensagemDoGrupo : mensagemDaApresentacao)(st.ap, { cliente: st.cliente, quem: st.quem });
}

// ---------- as empresas juntas ----------
export const MAX_EMPRESAS = 6;
const juntas = st => st.outras.filter(o => o.marcada && o.lida);
const itensDe = st => [{ conta: st.conta, empresa: st.dela, serie: st.serie }, ...juntas(st).map(o => ({ conta: o.lida.conta, empresa: o.lida.empresa, serie: o.lida.serie }))];
// a de uma empresa só: a do estudo, ou a de como fica fora do Simples, com a marca
const deUma = (conta, empresa, st, serie) => (conta && conta.semSimples ? comoFicaDoEstudo : apresentacaoDoEstudo)({ conta, empresa, hoje: st.hoje, serie });
function montarAp(st) {
  const itens = itensDe(st);
  return itens.length > 1 ? apresentacaoDoGrupo({ itens, nome: st.empresa, hoje: st.hoje }) : deUma(st.conta, st.empresa, st, st.serie);
}
const dia = iso => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('pt-BR'); };

// o que conferir antes de mandar: o estudo provisório, com o que ainda pode virar o resultado (as missões que decidem), e as
// compras acima de 80% do faturamento; com mais de uma empresa, de quem
function pintarPrelim(s) {
  const box = $('aprPrelim'), itens = itensDe(s.st), n = itens.length;
  const provis = itens.filter(x => x.conta && x.conta.roteiro && x.conta.roteiro.provisorio);
  const altas = itens.map(x => ({ nome: x.empresa, parte: comprasAltas(x.conta) })).filter(x => x.parte);
  // na excluída do Simples com um regime só, o que falta muda o valor, não a escolha
  const faltas = x => faltasDoEstudo(x.conta), soValor = x => !!(x.conta.semSimples && x.conta.semSimples.um);
  const dasCompras = altas.length ? '<b>Confira as compras.</b> ' + esc('Elas dão ' + juntar(altas.map(x => Math.round(x.parte * 100) + '%' + (n > 1 ? ' do faturamento de ' + x.nome : ' do faturamento')))
    + '. Obra, equipamento, compra de outra loja ou poucos meses levados a 12 inflam o número, e ele muda ' + (n === 1 && itens[0].conta.semSimples ? 'os impostos.' : 'o regime mais barato.')) : '';
  const doProvisorio = !provis.length ? '' : '<b>' + esc(n === 1 ? 'O estudo ainda é provisório.' : (provis.length === 1 ? 'O estudo de ' : 'Os estudos de ') + juntar(provis.map(x => x.empresa)) + (provis.length === 1 ? ' ainda é provisório.' : ' ainda são provisórios.')) + '</b> ' +
    esc(provis.filter(x => faltas(x).length).map(x => (soValor(x) ? 'Falta conferir' + (n > 1 ? ' em ' + x.empresa : '') : 'Pode virar o resultado' + (n > 1 ? ' de ' + x.empresa : '')) + ': ' + juntar(faltas(x)) + '. ').join('') +
      'As imagens e a mensagem saem como estudo preliminar; com o estudo pronto, abra a apresentação de novo.');
  box.innerHTML = [doProvisorio, dasCompras].filter(Boolean).join('<br>');
  box.hidden = !box.innerHTML;
}

// a caixa da empresa excluída do Simples: o que as imagens passam a mostrar e, sem a marca, o que a Receita diz
function pintarFora(s) {
  const f = s.st.fora, sim = !!(s.st.conta && s.st.conta.semSimples);
  $('aprForaW').hidden = !f;
  if (!f) return;
  $('aprFora').checked = sim;
  $('aprForaT').textContent = `A empresa foi excluída do Simples: em ${f.ano} ele não é opção`;
  $('aprForaD').textContent = sim ? 'As imagens mostram como ficam os impostos fora dele, sem dizer qual regime é melhor.'
    : f.aviso ? f.aviso + ' Se a exclusão vale, marque: senão, as imagens sugerem um regime que ela não pode escolher.'
      : 'Marque nesse caso: as imagens passam a mostrar como ficam os impostos fora dele.';
  $('aprForaD').style.color = !sim && f.aviso ? 'var(--warn)' : 'var(--text-muted)';
}

// a lista de quem dá pra juntar, com de onde veio o estudo de cada uma
function pintarOutras(s) {
  const st = s.st, box = $('aprOutras'), foco = document.activeElement && document.activeElement.getAttribute('data-apr-outra');
  box.innerHTML = st.outras.map(o => {
    const quem = o.dosSocios ? 'dos mesmos sócios' : 'do cadastro';
    const como = o.lendo ? 'lendo o estudo…' : o.erro ? o.erro : !o.lida ? '' : o.lida.gravadoEm ? 'estudo gravado em ' + dia(o.lida.gravadoEm)
      : 'sem estudo gravado: com os números que o sistema tem, confira antes de mandar';
    return `<label style="display:flex; align-items:baseline; gap:8px; font-size:13.5px; cursor:pointer; min-width:0; padding:3px 0;"><input type="checkbox" data-apr-outra="${esc(o.cliente_id)}"${o.marcada ? ' checked' : ''}${o.lendo ? ' disabled' : ''}>` +
      `<span style="min-width:0;">${esc(o.nome)} <small style="color:var(${o.erro ? '--err' : '--text-dim'});">${esc([quem, como].filter(Boolean).join(' · '))}</small></span></label>`;
  }).join('');
  box.hidden = !st.outras.length;
  if (foco) { const el = [...box.querySelectorAll('[data-apr-outra]')].find(x => x.getAttribute('data-apr-outra') === foco); if (el) el.focus(); }
}

// o nome das imagens acompanha quem está junto, enquanto ninguém o mudou à mão
function acertarNome(s) {
  const st = s.st;
  if ($('aprEmpresa').value !== st.automatico) return;
  st.empresa = st.automatico = nomeDasEmpresas(itensDe(st).map(x => x.empresa));
  $('aprEmpresa').value = st.empresa;
}

async function marcarOutra(j, id, sim) {
  const s = j.sessao(), o = s && s.st.outras.find(x => x.cliente_id === id);
  if (!o || o.lendo) return;
  o.erro = '';
  if (sim && s.st.outras.filter(x => x.marcada || x.lendo).length >= MAX_EMPRESAS - 1) { o.erro = `até ${MAX_EMPRESAS} empresas por apresentação`; o.marcada = false; pintarOutras(s); return; }
  o.marcada = sim;
  if (sim && !o.lida) {
    o.lendo = true;
    pintarOutras(s);
    s.aviso('Lendo o estudo de ' + o.nome + '…');
    let lida = null;
    try { lida = await s.st.lerOutra(id); } catch (e) { o.erro = 'não deu pra ler agora: marque de novo'; }
    if (!s.ativa()) return;
    o.lendo = false;
    if (lida && deUma(lida.conta, lida.empresa, s.st, lida.serie)) o.lida = lida;
    else { o.marcada = false; if (!o.erro) o.erro = 'sem o resultado do estudo: abra a empresa no Comparativo e confira os números'; }
    if (!o.marcada) { pintarOutras(s); s.aviso('As imagens seguem sem ' + o.nome + '.', 'var(--err)'); return; }
  }
  pintarOutras(s); acertarNome(s); pintarPrelim(s);
  j.redesenhar();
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
    const doc = pdfDasImagens(J, cs, { empresa: s.st.empresa, ...(s.st.ap.comoFica ? { titulo: s.st.ap.titulo } : {}) });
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
      <div id="aprForaW" hidden style="margin-bottom:12px; font-size:13.5px; line-height:1.5;">
        <label style="display:flex; align-items:baseline; gap:9px; cursor:pointer; font-weight:600;"><input type="checkbox" id="aprFora" aria-describedby="aprForaD" style="flex:none; transform:translateY(1px);"> <span id="aprForaT"></span></label>
        <small id="aprForaD" style="display:block; margin:2px 0 0 25px; font-size:12.5px;"></small>
      </div>
      <div id="aprPrelim" role="note" hidden style="margin-bottom:12px; padding:10px 14px; border-radius:10px; border:1px solid rgba(230,180,80,.55); background:rgba(230,180,80,.10); color:var(--text); font-size:13px; line-height:1.5;"></div>
      <div style="display:flex; flex-wrap:wrap; gap:12px 18px; align-items:flex-end; margin-bottom:12px;">
        <label style="${CAMPO} flex:3 1 260px; min-width:0;"><span style="${ROTULO}">A empresa (o nome que vai nas imagens)</span><input id="aprEmpresa" class="input" maxlength="90" autocomplete="off"></label>
        <label style="${CAMPO} flex:2 1 220px; min-width:0;"><span style="${ROTULO}">Cliente (pra mensagem)</span><input id="aprCliente" class="input" maxlength="120" placeholder="o nome de quem recebe" autocomplete="off"></label>
      </div>
      <details id="aprJuntar" hidden style="margin-bottom:14px;">
        <summary style="cursor:pointer; font-size:13.5px; color:var(--text-muted);">Juntar com outra empresa na mesma apresentação</summary>
        <div style="padding:10px 0 0; display:flex; flex-wrap:wrap; gap:12px 18px; align-items:flex-start;">
          <div id="aprOutras" role="group" aria-label="Empresas pra juntar" style="flex:3 1 260px; min-width:0;" hidden></div>
          <label style="${CAMPO} flex:2 1 220px; max-width:460px; min-width:0;"><span style="${ROTULO}">Outra empresa do cadastro</span><input id="aprBusca" class="input" maxlength="120" placeholder="o nome ou o CNPJ" autocomplete="off"></label>
        </div>
      </details>`,
  instrucao: 'No WhatsApp: copie a imagem 1, cole na conversa (Ctrl+V) e mande; depois as outras, na ordem, e a mensagem por último. Pra mandar por e-mail ou mostrar na reunião, o "Baixar em PDF" junta todas num arquivo só, uma por página.',
  legenda: (i, n, s) => (s && s.st.ap && s.st.ap.comoFica ? IMAGENS_COMO_FICA : s && s.st.ap && s.st.ap.grupo ? IMAGENS_DO_GRUPO : IMAGENS)[i] || '',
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
    // a marca muda o estudo (na página, que refaz a conta e grava) e as imagens
    $('aprFora').addEventListener('change', e => {
      const s = j.sessao();
      if (!s || !s.st.fora) return;
      const conta = s.st.fora.marcar(e.target.checked);
      if (conta) s.st.conta = conta;
      pintarFora(s); pintarPrelim(s);
      j.redesenhar();
    });
    $('aprOutras').addEventListener('change', e => {
      const id = e.target.getAttribute && e.target.getAttribute('data-apr-outra');
      if (id) marcarOutra(j, id, e.target.checked);
    });
    const busca = ligarBuscaNoCadastro($('aprBusca'), {
      supabase: () => { const s = j.sessao(); return s ? s.st.supabase : null; },
      aoEscolher: c => {
        const s = j.sessao();
        $('aprBusca').value = '';
        busca.limpar();
        if (!s) return;
        if (c.id === s.st.clienteId) { s.aviso('Essa é a empresa do estudo aberto: escolha outra.'); return; }
        if (!s.st.outras.some(o => o.cliente_id === c.id)) s.st.outras.push({ cliente_id: c.id, nome: c.nome_fantasia || c.nome_principal, dosSocios: false, marcada: false, lida: null, erro: '', lendo: false });
        const o = s.st.outras.find(x => x.cliente_id === c.id);
        if (!o.marcada) marcarOutra(j, c.id, true);
      }
    });
  },
  iniciar(s, { conta = null, empresa = '', cliente = '', quem = '', hoje = null, serie = null, outras = [], lerOutra = null, supabase = null, clienteId = null, semSimples = null }) {
    const nome = String(empresa || '');
    // dela: o nome da empresa do estudo aberto; automatico: o que o campo tem enquanto ninguém o mudou
    s.st = { conta, empresa: nome, dela: nome, automatico: nome, cliente: String(cliente || ''), quem: String(quem || ''), hoje, serie, ap: null, lerOutra, supabase, clienteId, fora: semSimples,
      outras: (lerOutra ? outras : []).map(o => ({ cliente_id: o.cliente_id, nome: o.nome, dosSocios: true, marcada: false, lida: null, erro: '', lendo: false })) };
    $('aprEmpresa').value = s.st.empresa;
    $('aprCliente').value = s.st.cliente;
    $('aprBusca').value = '';
    // com empresa dos mesmos sócios, o juntar já vem aberto; sem ela, fechado, só com a busca
    $('aprJuntar').hidden = !lerOutra;
    $('aprJuntar').open = s.st.outras.length > 0;
    pintarOutras(s);
    pintarFora(s);
    pintarPrelim(s);
  },
  preparar(s) {
    const st = s.st;
    if (deUma(st.conta, st.empresa, st, st.serie)) return true;
    s.aviso('Sem o resultado do estudo, não há o que apresentar: confira os números do estudo e abra de novo.', 'var(--err)');
    return false;
  },
  async gerar(s) {
    const st = s.st;
    st.ap = montarAp(st);
    if (!st.ap) throw new Error('sem o resultado do estudo');
    const canvases = await (st.ap.comoFica ? imagensDoComoFica : imagensDaApresentacao)(st.ap, { logo: s.logo });
    return { canvases, mensagem: mensagem(s) };
  }
});

// abre a janela. opc: { conta (o que contaDoEstudo devolveu), empresa (o nome que vai nas imagens), cliente (o nome de quem
// recebe), quem (o nome de quem manda), hoje ('AAAA-MM-DD'), serie (a receita datada da empresa: o período dos números),
// pra juntar outra empresa: clienteId (a do estudo aberto), outras ([{ cliente_id, nome }], as dos mesmos sócios), lerOutra
// (async id → { conta, empresa, serie, gravadoEm }: o estudo dela, no mesmo comparativo) e supabase (a busca do cadastro);
// da empresa que hoje é do Simples, semSimples ({ ano, aviso (o que a Receita mostra), marcar (sim → a conta refeita) });
// logo (Image da logo; sem ela, carrega assets/logo-mr.png) }
export function abrirApresentacao(opc = {}) {
  return janela.abrir(opc);
}
