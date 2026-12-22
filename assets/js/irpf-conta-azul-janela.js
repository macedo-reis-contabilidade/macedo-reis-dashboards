// ============================================================================
// MACEDO & REIS — IRPF: conferir com o Conta Azul · a janela (22/12/2026). A cobrança das declarações acompanha o Conta Azul
// sozinha quando a venda está no nome da pessoa; aqui, só os sócios dizem de quem é a venda que está em outro nome (a empresa
// que pagou a do sócio, o casal que paga junto, o nome escrito de outro jeito). As pistas são de irpf-conta-azul.js; os
// sócios de cada empresa vêm do cadastro e, sem eles lá, do quadro da Receita (a consulta pública do CNPJ, uma por vez).
//
// Duas entradas: abrirConferencia (todas as vendas sem declaração, do botão do alto da tela) e abrirDeclaracao (a venda de uma
// declaração, da linha embaixo da cobrança). Ligar grava só quem paga (ca_pessoa_id, ca_pessoa_nome, ca_ligado_por); a
// cobrança quem muda é o banco (irpf_seguir_conta_azul), chamado na hora. O "Desfazer" volta tudo como estava.
// Tudo que vem do banco e da Receita entra escapado. Carregada só no clique.
// ============================================================================
import { sugerir, vendasPraDeclaracao, acharDeclaracoes, acharVendas, somaDasMarcadas, textoDaVenda, textoDaDeclaracao, comoLigou, reais } from './irpf-conta-azul.js';
import { semRejeitar, avisoDaLeitura, ouvirTentar } from './leitura-falha.js';
import { erroEmPortugues } from './erro-banco.js';
import { htmlDoVazio, emLista } from './vazio.js';
import { carregarCadastro } from './cliente-cadastro.js';
import { precisaDeSocios, lerQsaDaReceita } from './cadastro-faltas.js';
import { nomeBase } from './precificacao-carteira.js';

const esc = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const plural = (n, um, varios) => (n === 1 ? um : varios.replace('#', n));
const nomeDe = l => String((l && l.nome) || '').trim();

const CSS = `
.ica-ov { position:fixed; inset:0; z-index:120; background:var(--overlay); display:flex; align-items:flex-start; justify-content:center; padding:40px 16px; }
.ica-box { background:var(--surface); border:1px solid var(--fill-3); border-radius:16px; width:100%; max-width:760px; max-height:min(100%, calc(100dvh - 80px)); display:flex; flex-direction:column; overflow:hidden; box-shadow:var(--shadow-lg); }
.ica-topo { display:flex; align-items:center; justify-content:space-between; gap:12px; padding:14px 20px; border-bottom:1px solid var(--line); }
.ica-topo h3 { margin:0; font-size:18px; font-weight:600; color:var(--text); min-width:0; overflow-wrap:anywhere; }
.ica-topo p { margin:2px 0 0; font-size:12.5px; color:var(--text-muted); }
.ica-topo .btn { flex:none; }
.ica-meio { flex:1 1 auto; min-height:0; overflow-y:auto; padding:16px 20px 20px; display:flex; flex-direction:column; gap:18px; }
.ica-meio > * { flex-shrink:0; }
.ica-pe { display:flex; align-items:center; justify-content:space-between; gap:10px 14px; flex-wrap:wrap; padding:12px 20px; border-top:1px solid var(--line); }
.ica-pe[hidden] { display:none; }
.ica-pe #icaLigar { margin-left:auto; }
.ica-msg { flex:1 1 220px; min-width:0; font-size:13px; line-height:1.45; color:var(--text-2); }
.ica-msg .btn { margin-left:8px; }
.ica-msg:focus { outline:none; }
.ica-intro { margin:0; font-size:13.5px; line-height:1.5; color:var(--text-2); }
.ica-grupo { display:flex; flex-direction:column; gap:10px; }
.ica-grupo h4 { margin:0; font-size:14.5px; font-weight:600; color:var(--text); }
.ica-grupo h4 span { color:var(--text-muted); font-weight:500; }
.ica-grupo > p { margin:-6px 0 0; font-size:12.5px; color:var(--text-muted); }
.ica-venda { border:1px solid var(--line); border-radius:12px; padding:12px 14px; background:var(--fill-1); display:flex; flex-direction:column; gap:8px; min-width:0; }
.ica-quem { display:flex; flex-wrap:wrap; justify-content:space-between; gap:2px 14px; min-width:0; }
.ica-quem b { font-size:14px; color:var(--text); overflow-wrap:anywhere; min-width:0; }
.ica-dela { font-size:12.5px; line-height:1.45; color:var(--text-muted); overflow-wrap:anywhere; }
.ica-ops { display:flex; flex-direction:column; gap:2px; }
.ica-op { display:flex; align-items:flex-start; gap:10px; padding:7px 8px; border-radius:9px; cursor:pointer; min-width:0; }
.ica-op:hover { background:var(--fill-1); }
.ica-op input { margin:2px 0 0; width:17px; height:17px; flex:none; accent-color:var(--brand-primary); }
.ica-op > span { min-width:0; display:flex; flex-direction:column; gap:1px; font-size:13px; color:var(--text); overflow-wrap:anywhere; }
.ica-op small { font-size:12.5px; color:var(--text-muted); }
.ica-op em { font-style:normal; font-size:12px; color:var(--brand-light); }
.ica-soma { font-size:12.5px; color:var(--warn); }
.ica-soma[data-tom="certo"] { color:var(--ok); }
.ica-soma:empty { display:none; }
.ica-busca .input { width:100%; }
.ica-busca .ica-nada { margin:6px 2px 0; font-size:12.5px; color:var(--text-muted); }
.ica-mais { align-self:flex-start; background:none; border:none; padding:2px 0; font:inherit; font-size:12.5px; color:var(--brand-light); cursor:pointer; text-decoration:underline; text-underline-offset:2px; }
@media (max-width:600px) { .ica-ov { padding:10px 8px; } .ica-box { max-height:min(100%, calc(100dvh - 20px)); } .ica-topo { padding:12px 14px; } .ica-meio { padding:14px; } .ica-pe { padding:10px 14px; } .ica-pe #icaLigar { width:100%; } }
`;

let aberta = null;
export const conferenciaAberta = () => !!aberta;

/** op: { supabase, email, ano, linhas: () => [as declarações da tela], rotulos, reler: async () => {}, aoFechar } */
export const abrirConferencia = op => abrir({ ...op, id: null });
/** O mesmo, com id: a declaração. */
export const abrirDeclaracao = op => abrir(op);

function abrir(op) {
  if (aberta) fechar(true);
  if (!document.getElementById('icaCss')) { const s = document.createElement('style'); s.id = 'icaCss'; s.textContent = CSS; document.head.appendChild(s); }
  const ov = document.createElement('div');
  ov.className = 'ica-ov'; ov.id = 'icaOv';
  ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-labelledby', 'icaTitulo');
  ov.innerHTML = `<div class="ica-box">
    <div class="ica-topo"><div style="min-width:0;"><h3 id="icaTitulo"></h3><p id="icaSub"></p></div><button type="button" class="btn btn-ghost btn-sm" data-janela-fechar>Fechar</button></div>
    <div class="ica-meio" id="icaMeio"></div>
    <div class="ica-pe" id="icaPe" hidden><div class="ica-msg" id="icaMsg" role="status" tabindex="-1"></div><button type="button" class="btn btn-primary btn-sm" id="icaLigar"></button></div>
  </div>`;
  document.body.appendChild(ov);
  const st = aberta = { ...op, ov, vendas: null, socios: new Map(), cartoes: new Map(), desfazer: null, ocupada: false, escolhida: null, buscaVenda: '' };
  const el = q => ov.querySelector(q);
  Object.assign(st, { meio: el('#icaMeio'), pe: el('#icaPe'), msg: el('#icaMsg'), botao: el('#icaLigar') });
  el('#icaTitulo').textContent = st.id ? nomeDe(linhaAgora(st)) : 'Conferir com o Conta Azul';
  el('#icaSub').textContent = 'Campanha de ' + st.ano;
  ov.addEventListener('click', e => aoClicar(st, e));
  ov.addEventListener('change', e => aoMarcar(st, e));
  ov.addEventListener('input', e => aoProcurar(st, e));
  ouvirTentar(st.meio, () => ler(st));
  el('[data-janela-fechar]').focus();
  ler(st);
}
function fechar(semVolta) {
  const st = aberta;
  if (!st) return;
  aberta = null; st.ov.remove();
  if (!semVolta && st.aoFechar) st.aoFechar();
}
const linhaAgora = st => st.linhas().find(l => l.id === st.id) || null;

async function ler(st) {
  if (!st.vendas) st.meio.innerHTML = '<p class="ica-intro" role="status">Lendo as vendas de IRPF no Conta Azul…</p>';
  const { data, error } = await semRejeitar(st.supabase.rpc('irpf_vendas_ca', { p_ano: st.ano }));
  if (aberta !== st) return;
  if (error) { st.vendas = null; st.pe.hidden = true; st.meio.innerHTML = avisoDaLeitura('as vendas do Conta Azul', true); return; }
  st.vendas = data || [];
  desenhar(st);
  buscarSocios(st);
}
const desenhar = st => (st.id ? desenharUma(st) : desenharTodas(st));

// ---------- todas as vendas sem declaração ----------
const GRUPOS = [
  ['Já dá pra ligar', 'O nome, o valor ou a data dizem de quem é: vêm marcadas. Confira e ligue.'],
  ['De quem é?', 'Tem mais de uma possível, ou a pista é fraca: escolha.'],
  ['Sem pista pelo nome', 'Quase sempre a empresa que pagou a do sócio. Procure a declaração pelo nome da pessoa.']
];
function desenharTodas(st) {
  const lista = sugerir(st.vendas, st.linhas(), st.socios);
  st.cartoes = new Map(lista.map(s => [s.venda.pessoa_id, { s, marcadas: new Set(s.marcar), extras: [], busca: '', procurando: !s.opcoes.length, mexida: false, grupo: s.marcar.length ? 0 : s.opcoes.length ? 1 : 2 }]));
  if (!lista.length) {
    st.pe.hidden = !st.desfazer;
    st.meio.innerHTML = st.vendas.length
      ? htmlDoVazio({ tipo: 'feito', titulo: 'Tudo ligado em ' + st.ano, texto: 'Toda venda de IRPF do Conta Azul já tem a declaração dela aqui, e a cobrança acompanha sozinha.' })
      : htmlDoVazio({ titulo: 'Nenhuma venda de IRPF em ' + st.ano, texto: 'Quando a primeira for lançada no Conta Azul, a cobrança da declaração muda sozinha: o sistema confere de hora em hora.' });
    contar(st);
    return;
  }
  const cartoes = [...st.cartoes.values()];
  st.meio.innerHTML = '<p class="ica-intro">São as vendas de IRPF do Conta Azul que o nome sozinho não ligou. Diga de quem é cada uma: a cobrança passa a acompanhar o Conta Azul, e na próxima campanha ela já vem ligada.</p>'
    + GRUPOS.map(([titulo, texto], g) => {
      const c = cartoes.filter(x => x.grupo === g);
      return c.length ? `<section class="ica-grupo" aria-labelledby="icaG${g}"><h4 id="icaG${g}">${titulo} <span>(${c.length})</span></h4><p>${texto}</p>${c.map(htmlDoCartao).join('')}</section>` : '';
    }).join('');
  st.pe.hidden = false;
  contar(st);
}
const doCartao = (st, pid) => [...st.meio.querySelectorAll('[data-venda]')].find(el => el.dataset.venda === pid);

const opcaoHtml = (l, rotulos, porques, marcada, tipo = 'checkbox') => `<label class="ica-op"><input type="${tipo}"${tipo === 'radio' ? ' name="icaVenda"' : ''} data-linha="${esc(l.id)}"${marcada ? ' checked' : ''}>
  <span><b>${esc(nomeDe(l))}</b><small>${esc(textoDaDeclaracao(l, rotulos))}</small>${porques && porques.length ? `<em>${esc(porques.join(' · '))}</em>` : ''}</span></label>`;
function htmlDoCartao(c) {
  const { s } = c, v = s.venda, st = aberta, quadro = st.socios.get(v.pessoa_id);
  const linhas = [...s.opcoes.map(o => o.linha), ...c.extras.filter(l => !s.opcoes.some(o => o.linha.id === l.id))];
  const porques = id => (s.opcoes.find(o => o.linha.id === id) || {}).porques;
  const soma = somaDasMarcadas(linhas.filter(l => c.marcadas.has(l.id)), s.sobra);
  return `<div class="ica-venda" role="group" aria-label="${esc('Venda de ' + v.pessoa)}" data-venda="${esc(v.pessoa_id)}">
    <div class="ica-quem"><b>${esc(v.pessoa)}</b><span class="ica-dela">${esc(textoDaVenda(v))}</span></div>
    ${s.ligadas.length ? `<div class="ica-dela">Já está ligada à de ${esc(emLista(s.ligadas.map(nomeDe)))}. Falta dizer de quem são os outros ${esc(reais(s.sobra))}.</div>` : ''}
    ${quadro && quadro.length ? `<div class="ica-dela">Sócios: ${esc(emLista(quadro))}</div>` : ''}
    ${linhas.length ? `<div class="ica-ops">${linhas.map(l => opcaoHtml(l, st.rotulos, porques(l.id), c.marcadas.has(l.id))).join('')}</div>` : ''}
    <div class="ica-soma" aria-live="polite" data-tom="${soma ? soma.tom : ''}">${soma ? esc(soma.texto) : ''}</div>
    ${c.procurando ? `<div class="ica-busca"><input type="text" class="input" data-procurar placeholder="Procurar a declaração pelo nome…" aria-label="${esc('Procurar a declaração da venda de ' + v.pessoa)}" autocomplete="off" value="${esc(c.busca)}"><div data-achadas>${htmlDasAchadas(st, c)}</div></div>`
    : '<button type="button" class="ica-mais" data-abrir-busca>Procurar outra declaração</button>'}
  </div>`;
}
function htmlDasAchadas(st, c) {
  if (!c.busca.trim()) return '';
  const ja = new Set([...c.s.opcoes.map(o => o.linha.id), ...c.extras.map(l => l.id)]);
  const achadas = acharDeclaracoes(st.linhas(), c.busca).filter(l => !ja.has(l.id));
  return achadas.length ? '<div class="ica-ops">' + achadas.map(l => opcaoHtml(l, st.rotulos, null, false)).join('') + '</div>'
    : '<p class="ica-nada">Nenhuma declaração sem venda com esse nome em ' + esc(st.ano) + '.</p>';
}
// o cartão desenhado de novo, com o foco onde estava
function redesenhar(st, c) {
  const el = doCartao(st, c.s.venda.pessoa_id);
  if (!el) return;
  const f = el.contains(document.activeElement) ? document.activeElement : null, id = f && f.dataset.linha, busca = f && 'procurar' in f.dataset;
  const novo = document.createElement('div');
  novo.innerHTML = htmlDoCartao(c);
  el.replaceWith(novo.firstElementChild);
  const depois = doCartao(st, c.s.venda.pessoa_id);
  if (id) ([...depois.querySelectorAll('[data-linha]')].find(x => x.dataset.linha === id) || depois.querySelector('input'))?.focus();
  else if (busca) depois.querySelector('[data-procurar]')?.focus();
}
function contar(st) {
  if (st.id) return;
  const n = [...st.cartoes.values()].reduce((s, c) => s + c.marcadas.size, 0);
  st.botao.hidden = !st.cartoes.size;
  st.botao.disabled = !n || st.ocupada;
  if (!st.ocupada) st.botao.textContent = n ? plural(n, 'Ligar a marcada', 'Ligar as # marcadas') : 'Ligar as marcadas';
}

// ---------- uma declaração ----------
function desenharUma(st) {
  const l = linhaAgora(st);
  if (!l) { fechar(); return; }
  const venda = l.ca_pessoa_id && st.vendas.find(v => v.pessoa_id === l.ca_pessoa_id);
  const dela = `<div class="ica-dela">${esc(textoDaDeclaracao(l, st.rotulos))}</div>`;
  st.pe.hidden = false;
  if (l.ca_pessoa_id) {
    const outras = st.linhas().filter(x => x.id !== l.id && x.ca_pessoa_id === l.ca_pessoa_id).map(nomeDe);
    st.meio.innerHTML = dela + `<div class="ica-venda"><div class="ica-quem"><b>${esc(l.ca_pessoa_nome || (venda && venda.pessoa) || '')}</b>${venda ? `<span class="ica-dela">${esc(textoDaVenda(venda))}</span>` : ''}</div>
      <div class="ica-dela">${esc([venda ? '' : 'A venda não está mais no Conta Azul.', comoLigou(l), outras.length ? 'É também a de ' + emLista(outras) + '.' : ''].filter(Boolean).join(' '))}</div></div>
      <p class="ica-intro">A cobrança desta declaração acompanha essa venda. Se não for a dela, tire e escolha a certa.</p>`;
    st.botao.hidden = false; st.botao.disabled = st.ocupada; st.botao.className = 'btn btn-ghost btn-sm'; st.botao.textContent = 'Não é a venda dela';
    return;
  }
  const podem = vendasPraDeclaracao(l, st.vendas, st.linhas(), st.socios);
  const achadas = acharVendas(st.vendas, st.buscaVenda).filter(v => !podem.some(p => p.venda.pessoa_id === v.pessoa_id));
  const opcao = (v, porques) => `<label class="ica-op"><input type="radio" name="icaVenda" data-pessoa="${esc(v.pessoa_id)}"${st.escolhida === v.pessoa_id ? ' checked' : ''}><span><b>${esc(v.pessoa)}</b><small>${esc(textoDaVenda(v))}</small>${porques && porques.length ? `<em>${esc(porques.join(' · '))}</em>` : ''}</span></label>`;
  st.meio.innerHTML = dela + `<p class="ica-intro">${podem.length ? 'Nenhuma venda de IRPF no nome desta declaração. Pode ser uma destas:' : 'Nenhuma venda de IRPF no nome desta declaração. Se saiu em outro nome (a empresa, quem é da família), procure por quem pagou:'}</p>
    ${podem.length ? `<div class="ica-ops" role="radiogroup" aria-label="As vendas que podem ser dela">${podem.map(p => opcao(p.venda, p.opcao.porques)).join('')}</div>` : ''}
    <div class="ica-busca"><input type="text" class="input" data-procurar-venda placeholder="${podem.length ? 'Ou procure por quem pagou…' : 'Procurar por quem pagou…'}" aria-label="Procurar a venda por quem pagou" autocomplete="off" value="${esc(st.buscaVenda)}">
    <div data-achadas>${achadasDeVendas(st, achadas, opcao)}</div></div>`;
  st.botao.hidden = false; st.botao.className = 'btn btn-primary btn-sm'; st.botao.textContent = 'Ligar a esta venda'; st.botao.disabled = !st.escolhida || st.ocupada;
}
const achadasDeVendas = (st, achadas, opcao) => (!st.buscaVenda.trim() ? '' : achadas.length ? '<div class="ica-ops">' + achadas.map(v => opcao(v)).join('') + '</div>'
  : '<p class="ica-nada">Nenhuma venda de IRPF com esse nome em ' + esc(st.ano) + '.</p>');

// ---------- o que a pessoa faz ----------
function aoClicar(st, e) {
  if (e.target.closest('[data-janela-fechar]')) { fechar(); return; }
  if (e.target.closest('[data-desfazer]')) { desfazer(st); return; }
  if (e.target.closest('#icaLigar')) { if (st.id) (linhaAgora(st) || {}).ca_pessoa_id ? soltar(st) : ligarUma(st); else ligarMarcadas(st); return; }
  const mais = e.target.closest('[data-abrir-busca]');
  if (mais) {
    const c = st.cartoes.get(mais.closest('[data-venda]').dataset.venda);
    c.procurando = true; redesenhar(st, c);
    doCartao(st, c.s.venda.pessoa_id).querySelector('[data-procurar]').focus();
  }
}
function aoMarcar(st, e) {
  if (e.target.matches('[data-pessoa]')) { st.escolhida = e.target.dataset.pessoa; st.botao.disabled = st.ocupada; return; }
  if (!e.target.matches('[data-linha]')) return;
  const c = st.cartoes.get(e.target.closest('[data-venda]').dataset.venda), id = e.target.dataset.linha, marcou = e.target.checked;
  c.mexida = true;
  if (!marcou) c.marcadas.delete(id);
  else {
    // a declaração é de uma venda só: marcada aqui, sai de onde estava
    for (const o of st.cartoes.values()) if (o !== c && o.marcadas.delete(id)) { o.mexida = true; redesenhar(st, o); }
    if (!c.s.opcoes.some(o => o.linha.id === id) && !c.extras.some(l => l.id === id)) { c.extras.push(st.linhas().find(l => l.id === id)); c.busca = ''; }
    c.marcadas.add(id);
  }
  redesenhar(st, c); contar(st);
}
function aoProcurar(st, e) {
  if (e.target.matches('[data-procurar]')) {
    const c = st.cartoes.get(e.target.closest('[data-venda]').dataset.venda);
    c.busca = e.target.value; c.mexida = true;
    e.target.parentElement.querySelector('[data-achadas]').innerHTML = htmlDasAchadas(st, c);
  } else if (e.target.matches('[data-procurar-venda]')) {
    // só as achadas: o campo segue com o cursor
    st.buscaVenda = e.target.value;
    const l = linhaAgora(st), podem = vendasPraDeclaracao(l, st.vendas, st.linhas(), st.socios);
    const achadas = acharVendas(st.vendas, st.buscaVenda).filter(v => !podem.some(p => p.venda.pessoa_id === v.pessoa_id));
    e.target.parentElement.querySelector('[data-achadas]').innerHTML = achadasDeVendas(st, achadas, v => `<label class="ica-op"><input type="radio" name="icaVenda" data-pessoa="${esc(v.pessoa_id)}"${st.escolhida === v.pessoa_id ? ' checked' : ''}><span><b>${esc(v.pessoa)}</b><small>${esc(textoDaVenda(v))}</small></span></label>`);
  }
}

// ---------- gravar ----------
const TABELA = 'irpf_declaracoes';
function ocupar(st, texto) { st.ocupada = !!texto; st.botao.disabled = true; if (texto) st.botao.textContent = texto; }
function dizer(st, texto, comDesfazer) {
  if (aberta !== st) return;
  st.pe.hidden = false;
  st.msg.textContent = texto;
  if (comDesfazer) { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn btn-ghost btn-sm'; b.dataset.desfazer = ''; b.textContent = 'Desfazer'; st.msg.appendChild(b); }
}
async function ligar(st, pares) {
  if (st.ocupada) return;
  ocupar(st, 'Ligando…'); st.desfazer = null;
  const antes = new Map(st.linhas().map(l => [l.id, { id: l.id, cobranca: l.cobranca, ligado: l.ca_ligado_por || null }]));
  const feitas = []; let erro = null;
  for (const p of pares) {
    const { data, error } = await semRejeitar(st.supabase.from(TABELA)
      .update({ ca_pessoa_id: p.venda.pessoa_id, ca_pessoa_nome: p.venda.pessoa, ca_ligado_por: st.email }).in('id', p.ids).is('ca_pessoa_id', null).select('id'));
    if (error) { erro = error; break; }
    for (const x of data || []) feitas.push({ ...antes.get(x.id), pessoa: p.venda.pessoa_id });
  }
  // a cobrança, na hora; se não der agora, o banco põe na próxima volta
  const naHora = feitas.length ? !(await semRejeitar(st.supabase.rpc('irpf_seguir_conta_azul'))).error : false;
  await st.reler();
  st.ocupada = false;
  if (aberta !== st) return;
  st.desfazer = feitas.length ? feitas : null;
  const ids = new Set(feitas.map(f => f.id)), agora = st.linhas().filter(l => ids.has(l.id));
  const pagas = agora.filter(l => l.ca_situacao === 'pago').length, abertas = agora.filter(l => l.ca_situacao === 'aberto').length;
  const partes = [pagas && plural(pagas, '1 paga', '# pagas'), abertas && plural(abertas, '1 em aberto', '# em aberto')].filter(Boolean);
  const texto = (feitas.length ? plural(feitas.length, '1 declaração ligada', '# declarações ligadas') + (partes.length ? ': ' + partes.join(' e ') + ' no Conta Azul.' : naHora ? '.' : '. A cobrança muda na próxima conferência, de hora em hora.') : '')
    + (erro ? (feitas.length ? ' As outras não gravaram: ' : 'Não consegui ligar: ') + erroEmPortugues(erro) + '. Tente de novo.' : '')
    || 'Outra pessoa ligou antes: a lista já está atualizada.';
  st.escolhida = null; st.buscaVenda = '';
  desenhar(st);
  dizer(st, texto, !!st.desfazer);
  st.msg.focus();   // o recado, e o Desfazer no Tab seguinte (nunca o foco nele: um Enter a mais desfaria)
}
const ligarMarcadas = st => ligar(st, [...st.cartoes.values()].filter(c => c.marcadas.size).map(c => ({ venda: c.s.venda, ids: [...c.marcadas] })));
const ligarUma = st => { const v = st.vendas.find(x => x.pessoa_id === st.escolhida); return v && ligar(st, [{ venda: v, ids: [st.id] }]); };

const SEM_VENDA = { ca_pessoa_id: null, ca_pessoa_nome: null, ca_situacao: null, ca_total: null, ca_vencimento: null, ca_pago_em: null, ca_vendas: null, ca_cobranca: null };
async function desfazer(st) {
  if (st.ocupada || !st.desfazer) return;
  const lote = st.desfazer; ocupar(st, 'Desfazendo…');
  const grupos = new Map();
  for (const f of lote) { const k = JSON.stringify([f.cobranca, f.ligado, f.pessoa]); grupos.set(k, [...(grupos.get(k) || []), f.id]); }
  let n = 0, erro = null;
  for (const [k, ids] of grupos) {
    const [cobranca, ligado, pessoa] = JSON.parse(k);
    // só a que segue ligada como ficou daqui
    const { data, error } = await semRejeitar(st.supabase.from(TABELA).update({ ...SEM_VENDA, ca_ligado_por: ligado, cobranca }).in('id', ids).eq('ca_pessoa_id', pessoa).select('id'));
    if (error) { erro = error; break; }
    n += (data || []).length;
  }
  await st.reler();
  st.ocupada = false;
  if (aberta !== st) return;
  if (!erro) st.desfazer = null;
  desenhar(st);
  dizer(st, erro ? 'Não consegui desfazer: ' + erroEmPortugues(erro) + '. Tente de novo.' : plural(n, 'Desfeito: a declaração voltou como estava.', 'Desfeito: as # voltaram como estavam.'), !!erro);
  st.msg.focus();
}
// "não é a venda dela": o banco não liga de novo pelo nome (fica quem tirou)
async function soltar(st) {
  if (st.ocupada) return;
  ocupar(st, 'Tirando…');
  const { error } = await semRejeitar(st.supabase.from(TABELA).update({ ca_pessoa_id: null, ca_pessoa_nome: null, ca_ligado_por: st.email }).eq('id', st.id).select('id'));
  if (!error) await semRejeitar(st.supabase.rpc('irpf_seguir_conta_azul'));
  await st.reler();
  st.ocupada = false;
  if (aberta !== st) return;
  desenhar(st);
  dizer(st, error ? 'Não consegui tirar: ' + erroEmPortugues(error) + '. Tente de novo.' : 'Tirada. Agora escolha a venda certa, se houver.');
  (st.ov.querySelector('[data-procurar-venda]') || st.ov.querySelector('[data-janela-fechar]')).focus();
}

// ---------- os sócios de quem pagou ----------
// do cadastro (a venda do adicional anual já liga a pessoa do Conta Azul à empresa; sem ela, o nome igual de uma empresa só) e,
// na conferência, do quadro da Receita. Nada disso segura a janela: o que chega entra nos cartões em que ninguém mexeu
async function buscarSocios(st) {
  const faltam = () => (st.id ? st.vendas.filter(v => !v.perdida) : [...st.cartoes.values()].filter(c => !c.marcadas.size).map(c => c.s.venda)).filter(v => !st.socios.has(v.pessoa_id));
  const vendas = faltam();
  if (!vendas.length) return;
  const [rl, cad] = await Promise.all([
    semRejeitar(st.supabase.from('ca_vendas_lancadas').select('ca_cliente_id, cliente_id').in('ca_cliente_id', vendas.map(v => v.pessoa_id))),
    Promise.resolve().then(() => carregarCadastro(st.supabase)).catch(() => null)
  ]);
  if (aberta !== st || !cad) return;
  const porId = new Map(cad.lista.map(c => [c.id, c])), porNome = new Map();
  for (const c of cad.lista) for (const k of new Set([nomeBase(c.nome_principal || ''), nomeBase(c.nome_fantasia || '')])) if (k.length >= 7) porNome.set(k, [...(porNome.get(k) || []), c]);
  const empresa = new Map();
  for (const x of rl.data || []) if (x.cliente_id && porId.has(x.cliente_id)) empresa.set(x.ca_cliente_id, porId.get(x.cliente_id));
  const raiz = c => String(c.documento || '').replace(/[^0-9A-Za-z]/g, '').slice(0, 8);
  for (const v of vendas) {
    if (empresa.has(v.pessoa_id)) continue;
    const mesmas = porNome.get(nomeBase(v.pessoa)) || [];
    // a matriz e a filial têm o mesmo nome e os mesmos sócios
    if (mesmas.length && new Set(mesmas.map(raiz)).size === 1) empresa.set(v.pessoa_id, mesmas[0]);
  }
  const ids = [...new Set([...empresa.values()].map(c => c.id))];
  if (!ids.length) return;
  const { data } = await semRejeitar(st.supabase.from('socios').select('cliente_id, nome').in('cliente_id', ids));
  if (aberta !== st) return;
  const doCadastro = new Map();
  for (const s of data || []) if (s.nome) doCadastro.set(s.cliente_id, [...(doCadastro.get(s.cliente_id) || []), String(s.nome).trim()]);
  let achou = false;
  for (const [pid, c] of empresa) if (doCadastro.has(c.id)) { st.socios.set(pid, doCadastro.get(c.id)); achou = true; }
  if (achou) comOsSocios(st);
  if (st.id) return;
  let falhas = 0;
  for (const v of faltam()) {
    const c = empresa.get(v.pessoa_id);
    if (!c || !precisaDeSocios(c)) continue;
    const r = await lerQsaDaReceita(c.documento);
    if (aberta !== st) return;
    if (r.motivo === 'limite' || (!r.ok && r.motivo === 'falha' && ++falhas > 1)) return;
    if (r.ok && r.socios.length) { st.socios.set(v.pessoa_id, r.socios.map(s => s.nome)); comOsSocios(st); }
  }
}
function comOsSocios(st) {
  if (st.ocupada) return;
  if (st.id) { if (!st.escolhida && !st.buscaVenda && !st.meio.contains(document.activeElement)) desenharUma(st); return; }
  // o cartão em que a pessoa mexeu, ou está, fica como está
  const parado = c => { const el = doCartao(st, c.s.venda.pessoa_id); return c.mexida || !el || el.contains(document.activeElement); };
  const parados = [...st.cartoes.values()].filter(parado), usadas = new Set(parados.flatMap(c => [...c.marcadas]));
  for (const s of sugerir(st.vendas, st.linhas(), st.socios)) {
    const c = st.cartoes.get(s.venda.pessoa_id);
    if (!c || parados.includes(c)) continue;
    const marcar = s.marcar.some(id => usadas.has(id)) ? [] : s.marcar;
    c.s = s; c.marcadas = new Set(marcar); if (s.opcoes.length) c.procurando = false;
    redesenhar(st, c);
  }
  contar(st);
}
