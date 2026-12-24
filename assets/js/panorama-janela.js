// ============================================================================
// MACEDO & REIS — Panorama da empresa · a janela (22/12/2026). Aberta pelo "Panorama" do alto da ficha da empresa
// (clientes/editar.html): o material da reunião com o cliente, montado com o que o sistema já tem dela. As imagens
// (panorama-imagem.js), cada uma com o Copiar e o Baixar, o "Baixar em PDF" (todas num arquivo só, uma por página) e a
// mensagem pronta pro WhatsApp. Quem prepara a reunião escolhe o período, tira o que não vai mostrar e escreve os próximos
// passos (já vêm os que o sistema sugere). Em cima, o que conferir antes de mandar: só na janela, nunca nas imagens. A
// janela é a de janela-whats.js, a mesma das outras apresentações. Só lê; nada é gravado.
// ============================================================================
import { TITULO, FONTES, panorama, mensagemDoPanorama, nomeDoArquivo, nomeDoPdf, textoDosPassos } from './panorama.js';
import { imagensDoPanorama } from './panorama-imagem.js';
import { criarJanelaWhats, ROTULO, esc, carregarJsPdf, pdfDeImagens } from './janela-whats.js';
import { semRejeitar } from './leitura-falha.js';
import { carregarDasDe } from './das-aberto.js';   // o DAS em aberto, uma regra só no banco (22/12/2026)

const $ = id => document.getElementById(id);
const CAMPO = 'display:flex; flex-direction:column; gap:4px; min-width:0;';
const CAIXA = 'display:flex; align-items:flex-start; gap:8px; font-size:13px; line-height:1.45; cursor:pointer; min-width:0;';

// ---------- a leitura ----------
const LEITURAS = {
  dominio: 'competencia, codigo, notas_saida, notas_entrada, lancamentos, funcionarios_ativos, admissoes, desligamentos, pro_labore, receita_bruta, receita_simples, rbt12, meses_rbt12, compras, servicos_tomados, salarios, decimo_terceiro, pro_labore_valor, fgts, inss_empresa, inss_rat, inss_terceiros',
  pgdas: 'competencia, transmitida_em, das_pago, receita_mes, receita_12_meses',
  guias: 'numero_documento, tipo_codigo, tipo, periodo_apuracao, arrecadado_em, vencimento, receita_codigo, receita, referencia, valor_total, valor_principal, valor_multa, valor_juros, saldo_total, partes',
  debitos: 'relatorio_em, em_aberto, sem_valor',
  receita: 'autorizacao, autorizacao_ate, pgdas_em, pendencias, situacao_fiscal_em, situacao_fiscal_pdf_em, pagamentos_desde, pagamentos_ate, pagamentos_em',
  certificados: 'id, titular, validade, acompanhar',
  alvaras: 'id, tipo, orgao, vencimento, status',
  carteira: 'entrada, saida',
  contabil: 'faz, inicio, fim',
  contabilMeses: 'competencia, situacao, feita_em',
  emitidas: 'id, descricao, status, executado_em, criado_em',
  vinculos: 'obrigacao_id, ativo',
  obrigacoes: 'id, nome, meses_vencimento, ativo'
};
/** O que o sistema tem da empresa pro panorama: { mensal, pgdas, guias, das, receita, certificados, alvaras, carteira, contabil,
 *  emitidas, obrigacoes, falhas }. A leitura que falha entra em `falhas` (os ids de FONTES): vira aviso e a parte dela fica de fora, nunca zero
 *  (a regra 2f). */
export async function lerPanorama(supabase, clienteId) {
  const da = (tabela, cols) => supabase.from(tabela).select(cols).eq('cliente_id', clienteId);
  const [mensal, pgdas, guias, receita, certificados, alvaras, carteira, contabil, contabilMeses, emitidas, debitos, vinculos, obrigacoes, das] = await Promise.all([
    semRejeitar(da('dominio_mensal', LEITURAS.dominio).order('competencia', { ascending: false }).order('codigo').limit(300)),
    semRejeitar(da('receita_pgdas', LEITURAS.pgdas).order('competencia', { ascending: false }).limit(60)),
    semRejeitar(supabase.todasLinhas(() => da('receita_pagamentos', LEITURAS.guias).order('arrecadado_em', { ascending: false }).order('numero_documento'))),
    semRejeitar(da('receita_empresas', LEITURAS.receita).limit(1)),
    semRejeitar(da('certificados_digitais', LEITURAS.certificados).order('validade').limit(50)),
    semRejeitar(da('alvaras', LEITURAS.alvaras).order('vencimento').limit(100)),
    semRejeitar(da('carteira_info', LEITURAS.carteira).limit(1)),
    semRejeitar(da('contabil_empresas', LEITURAS.contabil).limit(1)),
    semRejeitar(da('contabil_meses', LEITURAS.contabilMeses).order('competencia').limit(200)),
    // as notas que o escritório emite pela empresa: a fila dos faturáveis
    semRejeitar(supabase.todasLinhas(() => da('faturaveis', LEITURAS.emitidas).order('executado_em').order('id'))),
    // quanto está em aberto na Receita, da leitura do relatório de situação fiscal (22/12/2026)
    semRejeitar(da('receita_debitos', LEITURAS.debitos).eq('situacao', 'ok').order('relatorio_em', { ascending: false }).limit(1)),
    // o que o escritório faz pela empresa (o caminho do ano): as obrigações ligadas nela, pelo catálogo
    semRejeitar(da('cliente_obrigacoes', LEITURAS.vinculos).order('obrigacao_id').limit(200)),
    semRejeitar(supabase.from('obrigacoes_fiscais').select(LEITURAS.obrigacoes).order('nome').limit(300)),
    carregarDasDe(supabase, clienteId).catch(() => null)
  ]);
  const falhas = [], linhas = (id, r) => { if (!r || r.error) { if (!falhas.includes(id)) falhas.push(id); return []; } return r.data || []; };
  const controle = linhas('contabil', contabil)[0] || null, meses = linhas('contabil', contabilMeses);
  if (!das) falhas.push('das');
  const catalogo = new Map(linhas('obrigacoes', obrigacoes).filter(o => o.ativo !== false).map(o => [o.id, o]));
  const ligadas = linhas('obrigacoes', vinculos).filter(v => v.ativo !== false && catalogo.has(v.obrigacao_id)).map(v => catalogo.get(v.obrigacao_id));
  return {
    mensal: linhas('dominio', mensal), pgdas: linhas('pgdas', pgdas), guias: linhas('guias', guias), receita: linhas('receita', receita)[0] || null,
    debitos: linhas('receita', debitos)[0] || null, das,
    certificados: linhas('certificados', certificados), alvaras: linhas('alvaras', alvaras),
    carteira: linhas('carteira', carteira)[0] || null, contabil: controle && !falhas.includes('contabil') ? { ...controle, meses } : null, emitidas: linhas('emitidas', emitidas),
    obrigacoes: falhas.includes('obrigacoes') ? null : ligadas.map(o => ({ nome: o.nome, meses: o.meses_vencimento || [] })), falhas
  };
}

// ---------- a janela ----------
const montar = st => (st.dados ? panorama({
  empresa: st.empresa, regime: st.regime, hoje: st.hoje, dados: st.dados, periodo: st.periodo, incluir: st.incluir, linhas: st.linhas, passos: st.passos
}) : null);
// a legenda de cada imagem é a do panorama desenhado por último
let atual = null;

function mostrarAvisos(lista, tentar) {
  const box = $('panAvisos');
  box.innerHTML = lista.length ? '<b>Antes de mandar:</b><ul style="margin:4px 0 0; padding-left:18px;">' + lista.map(t => '<li>' + esc(t) + '</li>').join('') + '</ul>'
    + (tentar ? '<button type="button" id="panTentar" class="btn btn-ghost btn-sm" style="margin-top:8px;">Tentar ler de novo</button>' : '') : '';
  box.hidden = !lista.length;
}
// os campos que dependem do que foi lido: o período, o que entra e os passos sugeridos. Só reescreve o que mudou, pra não
// tirar o foco nem o cursor de quem está mexendo
function pintarOpcoes(s) {
  const st = s.st, p = st.p, sel = $('panPeriodo');
  const lista = p.periodos.map(x => x.id + ':' + x.rotulo).join('|');
  if (sel.dataset.lista !== lista) {
    sel.innerHTML = p.periodos.map(x => `<option value="${esc(x.id)}">${esc(x.rotulo)}</option>`).join('');
    sel.dataset.lista = lista;
  }
  if (p.periodo.id && sel.value !== p.periodo.id) sel.value = p.periodo.id;
  sel.disabled = false;
  const caixas = (id, itens, atributo, marcado) => {
    const el = $(id), html = itens.map(i => `<label style="${CAIXA}"><input type="checkbox" ${atributo}="${esc(i.id)}"${marcado(i.id) ? ' checked' : ''} style="margin-top:3px; flex:none;"><span style="min-width:0;">${esc(i.nome)}</span></label>`).join('');
    const chave = itens.map(i => i.id + ':' + i.nome).join('|');
    if (el.dataset.chave !== chave) { el.innerHTML = html; el.dataset.chave = chave; }
  };
  caixas('panImagensLista', p.disponiveis.map(d => ({ id: d.id, nome: d.titulo })), 'data-pan-imagem', id => st.incluir[id] !== false);
  caixas('panLinhasLista', p.todasAsLinhas.map(l => ({ id: l.id, nome: l.texto })), 'data-pan-linha', id => st.linhas[id] !== false);
  $('panLinhasBloco').hidden = !p.todasAsLinhas.length;
  $('panOpcoes').hidden = false;
  const fora = p.disponiveis.length - p.imagens.length + (p.todasAsLinhas.length - p.situacao.length);
  $('panOpcoesN').textContent = fora ? (fora === 1 ? ' · 1 de fora' : ` · ${fora} de fora`) : '';
  const ta = $('panPassos');
  if (st.passos == null && document.activeElement !== ta) ta.value = textoDosPassos(p.sugeridos);
  $('panSugerido').hidden = st.passos == null;
  mostrarAvisos(p.avisos, st.dados.falhas.length > 0);
}

async function baixarPdf(s, j) {
  if (s.st.montandoPdf) return;
  s.st.montandoPdf = true;
  const botao = $('panPdf');
  if (botao) botao.disabled = true;
  s.aviso('Montando o PDF…');
  try {
    const J = await carregarJsPdf();
    if (!s.ativa()) return;
    const cs = s.canvases.slice();
    const doc = pdfDeImagens(J, cs, { titulo: TITULO, empresa: s.st.empresa });
    j.baixar(doc.output('blob'), nomeDoPdf(s.st.p));
    s.aviso(cs.length === 1 ? 'PDF baixado.' : `PDF baixado: as ${cs.length} imagens, uma por página.`, 'var(--ok)');
  } catch (e) {
    s.aviso('Não deu pra montar o PDF agora: tente de novo, ou baixe as imagens.', 'var(--err)');
  } finally {
    s.st.montandoPdf = false;
    if (botao) botao.disabled = false;
  }
}

const janela = criarJanelaWhats({
  id: 'pan', ov: 'ovPanorama', titulo: 'Panorama da empresa', foco: 'panEmpresa',
  campos: `
      <p style="margin:0 0 12px; font-size:13px; color:var(--text-muted); line-height:1.5;">O material da reunião com o cliente, com o que o sistema já tem da empresa. Escolha o período, tire o que não vai mostrar e escreva os próximos passos.</p>
      <div id="panAvisos" role="note" hidden style="margin-bottom:12px; padding:10px 14px; border-radius:10px; border:1px solid rgba(230,180,80,.55); background:rgba(230,180,80,.10); color:var(--text); font-size:13px; line-height:1.5;"></div>
      <div style="display:flex; flex-wrap:wrap; gap:12px 18px; align-items:flex-end; margin-bottom:12px;">
        <label style="${CAMPO} flex:3 1 240px;"><span style="${ROTULO}">A empresa (o nome que vai nas imagens)</span><input id="panEmpresa" class="input" maxlength="90" autocomplete="off"></label>
        <label style="${CAMPO} flex:2 1 230px;"><span style="${ROTULO}">O período</span><select id="panPeriodo" class="select" style="width:100%;"></select></label>
        <label style="${CAMPO} flex:2 1 200px;"><span style="${ROTULO}">Cliente (pra mensagem)</span><input id="panCliente" class="input" maxlength="120" placeholder="o nome de quem recebe" autocomplete="off"></label>
      </div>
      <div style="margin-bottom:12px;">
        <div style="display:flex; flex-wrap:wrap; align-items:center; gap:4px 12px; margin-bottom:4px;">
          <label for="panPassos" style="${ROTULO}">Os próximos passos (um por linha, com a data antes dos dois-pontos)</label>
          <button type="button" id="panSugerido" class="btn btn-ghost btn-sm" hidden>Voltar aos sugeridos</button>
        </div>
        <textarea id="panPassos" class="input" rows="3" maxlength="900" style="width:100%;" placeholder="Até 20/01: definir o pró-labore de 2027"></textarea>
      </div>
      <details id="panOpcoes" hidden style="margin-bottom:14px; border:1px solid var(--line); border-radius:10px; padding:8px 14px;">
        <summary style="cursor:pointer; font-size:13px; color:var(--text);">Escolher o que aparece<span id="panOpcoesN" style="color:var(--text-dim);"></span></summary>
        <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(min(100%, 260px), 1fr)); gap:12px 24px; margin:10px 0 4px;">
          <div role="group" aria-labelledby="panImagensT" style="min-width:0;"><div id="panImagensT" style="${ROTULO} margin-bottom:6px;">As imagens</div><div id="panImagensLista" style="display:grid; gap:6px;"></div></div>
          <div role="group" aria-labelledby="panLinhasT" id="panLinhasBloco" style="min-width:0;"><div id="panLinhasT" style="${ROTULO} margin-bottom:6px;">As linhas da situação</div><div id="panLinhasLista" style="display:grid; gap:6px;"></div></div>
        </div>
      </details>`,
  instrucao: 'Na reunião, mostre o PDF: são as imagens num arquivo só, uma por página. No WhatsApp, copie a imagem 1, cole na conversa (Ctrl+V) e mande; depois as outras, na ordem, e a mensagem por último.',
  legenda: i => (atual && atual.imagens[i] && atual.imagens[i].titulo) || '',
  nomeDoArquivo: (s, i, n) => nomeDoArquivo(s.st.p, i, n),
  botoes: [{ id: 'Pdf', rotulo: 'Baixar em PDF', titulo: 'As imagens num arquivo só, uma por página: pra mostrar na reunião ou mandar por e-mail', acao: baixarPdf }],
  ligar(j) {
    const sessao = f => e => { const s = j.sessao(); if (s) f(s, e); };
    $('panEmpresa').addEventListener('input', sessao(s => { s.st.empresa = $('panEmpresa').value; j.redesenharDepois(); }));
    $('panCliente').addEventListener('input', sessao(s => {
      s.st.cliente = $('panCliente').value;
      if (s.st.p) $('panMsg').value = mensagemDoPanorama(s.st.p, s.st);
    }));
    $('panPeriodo').addEventListener('change', sessao(s => {
      s.st.periodo = (s.st.p && s.st.p.periodos.find(x => x.id === $('panPeriodo').value)) || null;
      j.redesenhar();
    }));
    $('panPassos').addEventListener('input', sessao(s => { s.st.passos = $('panPassos').value; $('panSugerido').hidden = false; j.redesenharDepois(); }));
    $('panSugerido').addEventListener('click', sessao(s => {
      s.st.passos = null;
      $('panPassos').value = textoDosPassos(s.st.p ? s.st.p.sugeridos : []);
      $('panPassos').focus();
      j.redesenhar();
    }));
    $('panOpcoes').addEventListener('change', sessao((s, e) => {
      const img = e.target.closest('[data-pan-imagem]'), linha = e.target.closest('[data-pan-linha]');
      if (img) {
        const id = img.getAttribute('data-pan-imagem');
        // a última não sai: sem nenhuma, não há o que mandar
        if (!img.checked && !$('panImagensLista').querySelector('input:checked')) { img.checked = true; s.aviso('Deixe ao menos uma imagem.', 'var(--warn)'); return; }
        s.st.incluir[id] = img.checked;
      } else if (linha) s.st.linhas[linha.getAttribute('data-pan-linha')] = linha.checked;
      else return;
      j.redesenharDepois();
    }));
    $('panAvisos').addEventListener('click', e => {
      const b = e.target.closest('#panTentar'), s = j.sessao();
      if (b && s) lerDeNovo(s, j, b);
    });
  },
  iniciar(s, { supabase = null, clienteId = null, regime = null, empresa = '', cliente = '', quem = '', hoje = null, dados = null }) {
    s.st = { supabase, clienteId, regime, empresa: String(empresa || ''), cliente: String(cliente || ''), quem: String(quem || ''), hoje, dados,
      periodo: null, incluir: {}, linhas: {}, passos: null, p: null };
    atual = null;
    $('panEmpresa').value = s.st.empresa; $('panCliente').value = s.st.cliente; $('panPassos').value = '';
    const sel = $('panPeriodo');
    sel.innerHTML = ''; sel.dataset.lista = ''; sel.disabled = true;
    ['panImagensLista', 'panLinhasLista'].forEach(id => { $(id).innerHTML = ''; $(id).dataset.chave = ''; });
    $('panOpcoes').hidden = true; $('panOpcoes').open = false; $('panOpcoesN').textContent = ''; $('panSugerido').hidden = true;
    mostrarAvisos([]);
  },
  async preparar(s) {
    if (!s.st.dados) {
      s.aviso('Lendo o que o sistema tem da empresa…');
      const lidos = await lerPanorama(s.st.supabase, s.st.clienteId);
      if (!s.ativa()) return false;
      s.st.dados = lidos;
    }
    if (montar(s.st)) return true;
    semNada(s);
    return false;
  },
  async gerar(s) {
    const st = s.st;
    st.p = montar(st);
    if (!st.p) throw new Error('sem o que mostrar');
    atual = st.p;
    pintarOpcoes(s);
    const canvases = await imagensDoPanorama(st.p, { logo: s.logo });
    return {
      canvases, mensagem: mensagemDoPanorama(st.p, st),
      pronto: canvases.length === 1 ? 'Pronto: 1 imagem.' : `Pronto: ${canvases.length} imagens, ${st.p.periodo.texto}.`
    };
  }
});

// sem o que mostrar: a leitura que falhou diz qual (com o Tentar ler de novo); com tudo lido, o sistema não tem nada dela
function semNada(s) {
  const falhas = s.st.dados.falhas;
  if (falhas.length) {
    mostrarAvisos([`Não consegui ler ${falhas.map(f => FONTES[f]).join(', ')} agora.`], true);
    s.aviso('Não consegui ler os dados da empresa agora.', 'var(--err)');
  } else s.aviso('O sistema ainda não tem as vendas, as guias nem os documentos desta empresa: não há o que mostrar.', 'var(--warn)');
}
// a leitura de novo, com a janela aberta: o que a pessoa escolheu e escreveu fica
async function lerDeNovo(s, j, botao) {
  botao.disabled = true; botao.textContent = 'Lendo…';
  const lidos = await lerPanorama(s.st.supabase, s.st.clienteId);
  if (!s.ativa()) return;
  s.st.dados = lidos;
  if (!montar(s.st)) { semNada(s); return; }
  s.pronta = true;
  await j.redesenhar();
}

// abre a janela. opc: { supabase, clienteId, regime (o do cadastro), empresa (o nome que vai nas imagens), cliente (o nome de
// quem recebe), quem (o nome de quem manda), hoje ('AAAA-MM-DD'), dados (os já lidos; sem eles, lê), logoSrc }
export function abrirPanorama(opc = {}) {
  return janela.abrir(opc);
}
