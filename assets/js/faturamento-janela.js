// =====================================================================
// MACEDO & REIS — A janela do faturamento dos 12 meses (23/12/2026)
// Aberta da ficha da empresa (a seção Domínio, ou o ?faturamento=1), da transição de saída e do atalho da tarefa que pede o
// faturamento, o totalizador das entradas ou os parcelamentos pro novo escritório. Dois papéis: a relação dos 12 meses e a
// declaração de faturamento, com as assinaturas, que o banco pede. Mostra os meses antes de abrir o papel, com o que conferir
// (o mês em fechamento, o que o PGDAS declarou diferente, os meses de antes de a empresa vir pra cá). Só lê, nada é gravado.
// As contas e o papel em faturamento-doze.js. Carregada no clique. Teste de tela: tests/harness/faturamento-doze.py.
// =====================================================================
import { avisosDoFaturamento, COLS_EMPRESA, COLS_MENSAL, COLS_PGDAS, faixaCurta, finaisPossiveis, FORA, htmlDoFaturamento, linhasDosMeses, montarFaturamento, reais, rotulo, textoDoFaturamento, ultimoFechado } from './faturamento-doze.js';
import { ESCRITORIO } from './imagens-whats.js';
import { avisoDaLeitura, ouvirTentar, semRejeitar } from './leitura-falha.js';
import { brDe, documentoEscrito } from './situacao-pdf.js';

const $ = id => document.getElementById(id);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const [CASA_NOME, ...CASA_LINHAS] = ESCRITORIO.split(' · ');
const CASA = { nome: CASA_NOME, linhas: CASA_LINHAS, logo: new URL('../logo-mr.png', import.meta.url).href };
const PAPEIS = { relacao: ['Relação dos 12 meses', 'Pro novo escritório ou pra própria empresa'], declaracao: ['Declaração, com assinaturas', 'A que o banco pede: a empresa e o contador assinam'] };

const CSS = `
#ovFat12 { display:none; position:fixed; inset:0; background:var(--overlay); z-index:120; align-items:flex-start; justify-content:center; overflow:auto; padding:32px 16px; }
#ovFat12.on { display:flex; }
.f12-caixa { background:var(--surface); border:1px solid var(--fill-3); border-radius:16px; padding:18px 22px; max-width:640px; width:100%; min-width:0; max-height:100%; overflow-y:auto; overscroll-behavior:contain; }
.f12-topo { top:-18px; display:flex; align-items:center; justify-content:space-between; gap:12px; margin:-18px -22px 6px; padding:18px 22px 8px; border-radius:16px 16px 0 0; }
.f12-topo h3 { margin:0; font-size:17px; }
.f12-x { background:none; border:0; color:var(--text-muted); font-size:24px; cursor:pointer; line-height:1; padding:2px 6px; }
.f12-pe { bottom:-18px; display:flex; gap:10px; align-items:center; justify-content:flex-end; flex-wrap:wrap; margin:16px -22px -18px; padding:12px 22px 18px; border-radius:0 0 16px 16px; }
.f12-msg { margin-right:auto; font-size:12.5px; color:var(--text-dim); }
.f12-emp { margin:0; font-size:13px; color:var(--text-muted); }
.f12-emp b { color:var(--text); font-size:14.5px; }
.f12-escolha { display:flex; flex-wrap:wrap; gap:8px; margin:0 0 12px; }
.f12-escolha[hidden] { display:none; }
.f12-escolha button { padding:7px 13px; border:1px solid var(--line); border-radius:999px; background:none; color:var(--text-muted); font:inherit; font-size:13px; cursor:pointer; text-align:left; }
.f12-escolha button:hover { color:var(--text); border-color:var(--text-dim); }
.f12-escolha button[aria-pressed="true"] { background:var(--fill-2); border-color:var(--brand-primary); color:var(--text); font-weight:600; }
.f12-op { display:flex; flex-wrap:wrap; gap:10px 18px; align-items:center; margin:12px 0; font-size:13.5px; }
.f12-op label { display:inline-flex; align-items:center; gap:7px; }
.f12-op select { width:auto; padding:6px 10px; }
.f12-aviso { margin:0 0 10px; padding:9px 13px; border-left:3px solid var(--warn); border-radius:0 8px 8px 0; background:var(--fill-1); font-size:12.8px; line-height:1.5; }
.f12-aviso p { margin:0 0 4px; } .f12-aviso p:last-child { margin:0; }
.f12-t { width:100%; border-collapse:collapse; font-size:13.5px; }
.f12-t th { text-align:left; font-size:11.5px; font-weight:600; color:var(--text-dim); padding:5px 8px; border-bottom:1px solid var(--line); }
.f12-t td { padding:5px 8px; border-bottom:1px solid var(--line); }
.f12-t th.f12-n, .f12-t td.f12-n { text-align:right; white-space:nowrap; font-variant-numeric:tabular-nums; }
.f12-t .f12-fora { color:var(--text-dim); }
.f12-t tfoot td { font-weight:700; border-bottom:0; }
.f12-t tfoot tr + tr td { font-weight:400; color:var(--text-muted); padding-top:0; }
.f12-nota { margin:10px 0 0; font-size:12.5px; color:var(--text-muted); line-height:1.5; }
.f12-copia { width:100%; min-height:120px; margin-top:10px; }
@media (max-width:480px) { .f12-caixa { padding:18px 14px; } .f12-topo, .f12-pe { margin-left:-14px; margin-right:-14px; padding-left:14px; padding-right:14px; } .f12-t { font-size:12.5px; } .f12-t th, .f12-t td { padding:5px 4px; } }`;

let st = null, vez = 0;

function montar() {
  let ov = $('ovFat12');
  if (ov) return ov;
  const css = document.createElement('style'); css.id = 'f12Css'; css.textContent = CSS; document.head.appendChild(css);
  ov = document.createElement('div'); ov.id = 'ovFat12';
  ov.innerHTML = `<div class="f12-caixa" role="dialog" aria-modal="true" aria-labelledby="f12Titulo">
    <div class="janela-topo f12-topo"><h3 id="f12Titulo">Faturamento dos 12 meses</h3><button type="button" class="f12-x" id="f12Fechar" data-janela-fechar aria-label="Fechar">&times;</button></div>
    <div class="f12-escolha" id="f12Empresas" role="group" aria-label="De qual empresa" hidden></div>
    <p class="f12-emp" id="f12Empresa"></p>
    <div id="f12Tela" hidden>
      <div class="f12-op"><div class="f12-escolha" id="f12Papeis" role="group" aria-label="Qual papel" style="margin:0;">${Object.entries(PAPEIS).map(([k, [nome, dica]]) => `<button type="button" data-papel="${k}" title="${esc(dica)}">${esc(nome)}</button>`).join('')}</div></div>
      <div class="f12-op"><label>Até <select class="input" id="f12Ate"></select></label><label><input type="checkbox" id="f12Entradas"> Entradas</label><label id="f12ParcLinha"><input type="checkbox" id="f12Parc"> Parcelamentos federais</label></div>
      <div class="f12-aviso" id="f12Avisos" hidden></div>
      <div id="f12Corpo"></div>
    </div>
    <div id="f12Falha"></div>
    <div class="janela-pe f12-pe"><span class="f12-msg" id="f12Msg" role="status"></span><button type="button" class="btn btn-ghost btn-sm" id="f12Copiar">Copiar os números</button><button type="button" class="btn btn-primary btn-sm" id="f12Abrir">Abrir pra imprimir</button></div>
  </div>`;
  document.body.appendChild(ov);
  $('f12Fechar').addEventListener('click', fechar);
  $('f12Empresas').addEventListener('click', e => { const b = e.target.closest('[data-empresa]'); if (b && b.dataset.empresa !== st.id) { st.id = b.dataset.empresa; carregar(); } });
  $('f12Papeis').addEventListener('click', e => { const b = e.target.closest('[data-papel]'); if (b) { st.papel = b.dataset.papel; desenhar(); } });
  $('f12Ate').addEventListener('change', e => { st.ate = e.target.value; desenhar(); });
  $('f12Entradas').addEventListener('change', e => { st.partes[st.papel].entradas = e.target.checked; desenhar(); });
  $('f12Parc').addEventListener('change', e => { st.partes[st.papel].parcelamentos = e.target.checked; desenhar(); });
  $('f12Copiar').addEventListener('click', copiar);
  $('f12Abrir').addEventListener('click', abrirPapel);
  ouvirTentar($('f12Falha'), carregar);
  return ov;
}

function fechar() {
  if (!st) return;
  const volta = st.volta; st = null; vez++;
  $('ovFat12').classList.remove('on');
  if (volta && document.contains(volta) && volta.focus) volta.focus();
}
const dizer = (t, erro = false) => { const m = $('f12Msg'); m.textContent = t; m.style.color = erro ? 'var(--warn)' : ''; };

/** Abre a janela. empresas: [{ id, nome }]; id: a que abre primeiro (a primeira, sem ele); hoje: 'AAAA-MM-DD'. */
export function abrirFaturamento({ supabase, empresas, id = null, hoje, papel = 'relacao' }) {
  const lista = (empresas || []).filter(e => e && e.id);
  if (!lista.length) return;
  montar();
  st = { supabase, empresas: lista, id: lista.some(e => e.id === id) ? id : lista[0].id, hoje, papel: PAPEIS[papel] ? papel : 'relacao', ate: null, dados: null, lidos: new Map(), volta: document.activeElement,
    partes: { relacao: { entradas: true, parcelamentos: true }, declaracao: { entradas: false, parcelamentos: false } } };
  $('ovFat12').classList.add('on');
  $('f12Fechar').focus();
  return carregar();
}

// o que o papel precisa, de uma empresa. Tudo ou o aviso: sem a entrada na carteira, o mês de antes de a empresa vir pareceria zero
async function ler(id) {
  if (st.lidos.has(id)) return st.lidos.get(id);
  const { supabase } = st, da = (tabela, cols) => supabase.from(tabela).select(cols).eq('cliente_id', id);
  const [emp, mensal, cart, pgdas, deb] = await Promise.all([
    semRejeitar(supabase.from('clientes').select(COLS_EMPRESA).eq('id', id).maybeSingle()), semRejeitar(da('dominio_mensal', COLS_MENSAL).order('competencia').order('codigo')),
    semRejeitar(da('carteira_info', 'entrada').maybeSingle()), semRejeitar(da('receita_pgdas', COLS_PGDAS)),
    semRejeitar(da('receita_debitos', 'relatorio_em, dados').eq('situacao', 'ok').order('relatorio_em', { ascending: false }).limit(1)),
  ]);
  if ([emp, mensal, cart, pgdas, deb].some(r => r.error) || !emp.data) return null;
  const doc = String(emp.data.documento || ''), raiz = doc.length === 14 ? doc.slice(0, 8) : '';
  const est = raiz ? await semRejeitar(supabase.from('clientes').select('id, documento').like('documento', raiz + '%')) : { data: [] };
  if (est.error) return null;
  const lido = { empresa: emp.data, linhas: mensal.data || [], entrada: (cart.data || {}).entrada || null, pgdas: pgdas.data || [], situacao: (deb.data || [])[0] || null,
    irmaos: (est.data || []).filter(x => x.id !== id && String(x.documento || '').length === 14 && String(x.documento).startsWith(raiz)).length };
  if (st) st.lidos.set(id, lido);
  return lido;
}

async function carregar() {
  const minha = ++vez, dela = st.empresas.find(e => e.id === st.id);
  $('f12Empresas').hidden = st.empresas.length < 2;
  $('f12Empresas').innerHTML = st.empresas.map(e => '<button type="button" data-empresa="' + esc(e.id) + '" aria-pressed="' + (e.id === st.id) + '">' + esc(e.nome) + '</button>').join('');
  $('f12Empresa').innerHTML = '<b>' + esc(dela.nome) + '</b>';
  $('f12Tela').hidden = true; $('f12Falha').innerHTML = ''; $('f12Abrir').disabled = $('f12Copiar').disabled = true; st.dados = null;
  dizer('Lendo o Domínio…');
  const lido = await ler(st.id);
  if (!st || minha !== vez) return;   // fechou, ou trocou de empresa no meio
  dizer('');
  if (!lido) { $('f12Falha').innerHTML = avisoDaLeitura('os números desta empresa', true); return; }
  const e = lido.empresa, doc = String(e.documento || '');
  $('f12Empresa').innerHTML = '<b>' + esc(e.nome_principal) + '</b><br>' + esc([(doc.length === 11 ? 'CPF ' : 'CNPJ ') + documentoEscrito(doc), e.regime_tributario].filter(Boolean).join(' · '));
  const finais = finaisPossiveis(lido.linhas, st.hoje);
  if (!finais.length) { $('f12Falha').innerHTML = '<p class="f12-nota">A ponte do Domínio não tem 12 meses desta empresa pra pôr no papel. Se ela acabou de entrar, os números chegam na leitura das 7h.</p>'; return; }
  if (!finais.some(f => f.ate === st.ate)) st.ate = (finais.find(f => f.ate === ultimoFechado(st.hoje)) || finais.find(f => !f.fechando) || finais[0]).ate;
  $('f12Ate').innerHTML = finais.map(f => '<option value="' + f.ate + '">' + rotulo(f.ate) + (f.fechando ? ' (em fechamento)' : '') + '</option>').join('');
  $('f12Tela').hidden = false;
  desenhar();
}

function desenhar() {
  const lido = st.lidos.get(st.id), p = st.partes[st.papel], d = st.dados = montarFaturamento({ ...lido, ate: st.ate, hoje: st.hoje });
  $('f12Papeis').querySelectorAll('[data-papel]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.papel === st.papel)));
  $('f12Ate').value = st.ate;
  $('f12Entradas').checked = p.entradas;
  $('f12Parc').checked = p.parcelamentos && !!d.parcelamentos; $('f12Parc').disabled = !d.parcelamentos;
  $('f12ParcLinha').title = d.parcelamentos ? 'Do relatório de situação fiscal de ' + brDe(d.parcelamentos.em) : 'A ponte da Receita ainda não leu o relatório desta empresa';
  const avisos = avisosDoFaturamento(d);
  $('f12Avisos').hidden = !avisos.length; $('f12Avisos').innerHTML = avisos.map(t => '<p>' + esc(t) + '</p>').join('');
  const linha = m => '<tr><td>' + esc(faixaCurta(m)) + '</td>' + (m.fora ? '<td class="f12-n f12-fora" colspan="' + (p.entradas ? 2 : 1) + '">' + FORA[m.fora] + '</td>' : '<td class="f12-n">' + reais(m.receita) + '</td>' + (p.entradas ? '<td class="f12-n">' + reais(m.entradas) + '</td>' : '')) + '</tr>';
  $('f12Corpo').innerHTML = '<table class="f12-t"><thead><tr><th>Mês</th><th class="f12-n">Receita bruta</th>' + (p.entradas ? '<th class="f12-n">Entradas</th>' : '') + '</tr></thead><tbody>' + linhasDosMeses(d).map(linha).join('') + '</tbody>'
    + (d.quantos ? '<tfoot><tr><td>Total</td><td class="f12-n">' + reais(d.total.receita) + '</td>' + (p.entradas ? '<td class="f12-n">' + reais(d.total.entradas) + '</td>' : '') + '</tr>'
      + (d.quantos > 1 ? '<tr><td>Média' + (d.quantos < 12 ? ' de ' + d.quantos + ' meses' : '') + '</td><td class="f12-n">' + reais(d.media) + '</td>' + (p.entradas ? '<td></td>' : '') + '</tr>' : '') + '</tfoot>' : '') + '</table>'
    + '<p class="f12-nota">' + (p.entradas ? 'O papel separa as vendas, os serviços e cada tipo de entrada. ' : '') + esc(notaDosParcelamentos(d, p)) + '</p>';
  $('f12Abrir').disabled = $('f12Copiar').disabled = !d.quantos;
}
function notaDosParcelamentos(d, p) {
  if (!d.parcelamentos) return st.papel === 'relacao' ? 'Os parcelamentos ficam de fora: a ponte da Receita ainda não leu o relatório desta empresa.' : '';
  if (!p.parcelamentos) return '';
  const n = d.parcelamentos.lista.linhas.length, dia = brDe(d.parcelamentos.em);
  return n ? (n === 1 ? '1 parcelamento federal vai' : n + ' parcelamentos federais vão') + ' junto, do relatório da Receita de ' + dia + '. Os do Estado e do Município não estão nele.' : 'O relatório da Receita de ' + dia + ' não aponta parcelamento, e o papel diz isso.';
}

const opcoes = () => ({ ...st.partes[st.papel], assinaturas: st.papel === 'declaracao', escritorio: CASA });
function abrirPapel() {
  if (!st || !st.dados || !st.dados.quantos) return;
  const w = window.open('', '_blank');
  if (!w) { dizer('O navegador bloqueou a aba do papel: libere as janelas deste site e clique de novo.', true); return; }
  w.document.write(htmlDoFaturamento(st.dados, opcoes())); w.document.close();
  dizer('Aberto noutra aba, com o botão de imprimir ou salvar em PDF.');
}
async function copiar() {
  if (!st || !st.dados || !st.dados.quantos) return;
  const texto = textoDoFaturamento(st.dados, { entradas: st.partes[st.papel].entradas });
  try { await navigator.clipboard.writeText(texto); dizer('Copiado.'); return; } catch (e) { /* o navegador não deixou: o texto fica à vista, selecionado */ }
  if (!st) return;
  let area = $('f12Copia');
  if (!area) { area = document.createElement('textarea'); area.id = 'f12Copia'; area.className = 'input f12-copia'; area.readOnly = true; area.setAttribute('aria-label', 'Os números pra copiar'); $('f12Corpo').appendChild(area); }
  area.value = texto; area.focus(); area.select();
  dizer('O navegador não deixou copiar: o texto está selecionado, copie com Ctrl+C.', true);
}
