// A tela do 13º salário e a das férias do DP (15/12/2026, pedido do Samuel: "crie um módulo de 13° e outro de férias
// dentro do DP, que serão usados tanto para trazer informações das empresas (através da dominio) quanto para fazermos
// cadastros e recibos dos frios quando necessário"). As páginas finas chamam initDecimo() (dp-decimo-terceiro.html) e
// initFerias() (dp-ferias.html); esta tela desenha tudo dentro do <main id="daApp">: os prazos, a leitura do Domínio,
// o "Por onde começar", os focos, a busca e a lista das empresas, cada uma com as tarefas da Agenda (o check é lá), o
// que o Domínio mostra e os frios. As regras são as de assets/js/dp-anuais.js (puras, testadas no node). O cadastro dos
// frios e o recibo de um por um são os da Folha de pagamento (dp-folha.html, pelo link com a empresa, o mês e o
// funcionário); aqui, os recibos do 13º saem em lote (a conta é a da Folha, assets/js/folha-recibos.js).

import { supabase, getCurrentUser, signOut } from './supabase.js';
import { hojeLocal, formatDocumento } from './utils.js';
import { nomePorEmail } from './equipe.js';
import { biblioteca, naoVeio } from './bibliotecas.js';
import { competenciaTexto, mudarMes, fmtValor, centavos, ordenarRecibos } from './folha-recibos.js';
import { recibosPdf, nomeDoArquivo } from './folha-recibos-pdf.js';
import { fmtDia, fmtDiaCurto, diaDaSemana, quandoTexto, diaEmBrasilia, partesDaDescricao, prazosDoDecimo, anoDoDecimo,
  dominioPorCliente, empresasDoDecimo, FOCOS_DECIMO, FOCOS_EXTRAS_DECIMO, contarFocos, filtrarEmpresas, guiaDoDecimo,
  DECIMO_DO_FRIO, loteDoDecimo, lerMeses, contaDoLote, linhaParaGravar, totalDoRecibo, nomeDaEmpresa,
  temporadaDoFimDeAno, empresasDeFerias, prazosDeFerias, textosDosPrazos, FOCOS_FERIAS, FOCOS_EXTRAS_FERIAS, guiaDeFerias,
  ESTADO_FIM_DE_ANO, aConceder, linkDaTarefa, linkDaFolha } from './dp-anuais.js';
import { montarAbasDaFolha } from './folha-abas.js';
import { avisoDaLeitura, ouvirTentar } from './leitura-falha.js';

const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const reais = c => 'R$ ' + fmtValor(c);
const brl = v => reais(centavos(v));
const guardar = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* sem armazenamento */ } };
const ler = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const COLS_F = 'id, cliente_id, nome, funcao, admissao, saida, tipo_valor, valor, horas_semana, insalubridade, observacao, criado_em, atualizado_em';
const COLS_R = 'id, cliente_id, funcionario_id, nome, tipo, competencia, periodo_de, periodo_ate, tipo_valor, valor, horas_semana, insalubridade, itens, arredondar, arredondamento, total, pagamento, observacao, criado_por, criado_em, atualizado_em';
const COLS_T = 'id, cliente_id, titulo, descricao, status, prazo, competencia, responsavel, concluida_em, concluida_por';
const CHAVE_VIAS = 'mr_folha_vias', CHAVE_ARRED = 'mr_folha_arredondar';

const ESTILO = `
  .page-header { max-width:900px; }
  .da-sec { background:var(--fill-1); border:1px solid var(--line); border-radius:14px; padding:18px 20px; margin-bottom:18px; }
  .da-topo { display:flex; align-items:flex-end; gap:16px; flex-wrap:wrap; margin-bottom:12px; }
  .da-topo label, .da-topo .da-rot { display:block; font-size:12px; color:var(--text-muted); margin-bottom:4px; }
  .da-busca { flex:1; min-width:200px; }
  .da-busca .input { width:100%; }
  .da-ano { display:flex; gap:6px; align-items:center; }
  .da-ano strong { font-size:18px; min-width:56px; text-align:center; color:var(--text); font-variant-numeric:tabular-nums; }
  .da-temporada { display:block; font-size:18px; color:var(--text); font-variant-numeric:tabular-nums; padding:3px 0; }
  .da-sr { position:absolute; width:1px; height:1px; overflow:hidden; clip:rect(0 0 0 0); white-space:nowrap; }
  .da-prazos, .da-leitura { font-size:12.5px; color:var(--text-muted); margin:0 0 6px; line-height:1.55; }
  .da-prazos b { color:var(--text); font-weight:600; }
  .da-leitura.da-warn { color:var(--warn); }
  .da-guia { border:1px solid var(--line); background:var(--surface); border-radius:12px; padding:12px 16px; margin:12px 0 14px; }
  .da-guia h2 { font-size:13px; margin:0 0 8px; color:var(--brand-light); font-weight:600; }
  .da-guia ol { margin:0; padding-left:20px; display:flex; flex-direction:column; gap:6px; }
  .da-guia li { font-size:13.5px; color:var(--text); line-height:1.5; }
  .da-guia li.da-g-aviso { color:var(--warn); }
  .da-guia li.da-g-ok { list-style:none; margin-left:-20px; color:var(--ok); }
  .da-link { background:none; border:0; padding:0; font:inherit; color:var(--brand-light); text-decoration:underline; cursor:pointer; margin-left:6px; white-space:nowrap; }
  .da-link:hover, .da-link:focus-visible { color:var(--text); outline:none; }
  .fa-focus { display:grid; grid-template-columns:repeat(var(--da-focos,5),1fr); gap:10px; }
  .fa-focus-card { background:var(--surface); border:1px solid var(--line); border-radius:12px; padding:12px; cursor:pointer; text-align:left; transition:border-color .15s, background .15s; display:flex; flex-direction:column; gap:4px; color:inherit; font:inherit; }
  .fa-focus-card:hover { border-color:rgba(138,174,200,.4); }
  .fa-focus-card.is-active { border-color:var(--brand-primary); background:rgba(91,130,166,.12); }
  .fa-focus-card:focus-visible { outline:2px solid var(--text); outline-offset:2px; }
  .fc-num { font-size:22px; font-weight:700; color:var(--text); line-height:1; font-variant-numeric:tabular-nums; }
  .fc-lbl { font-size:12px; color:var(--text-muted); }
  .fa-focus-card.fc-warn .fc-num { color:var(--warn); }
  @media (max-width:860px){ .fa-focus { grid-template-columns:1fr 1fr; } }
  .da-mostrando { margin:12px 0 0; font-size:13px; color:var(--brand-pale); }
  .da-mostrando[hidden] { display:none; }
  /* a lista das empresas: uma linha por empresa, que abre o resto */
  .da-emps { border:1px solid var(--line); border-radius:12px; background:var(--surface); }
  .da-emp-linha { display:grid; grid-template-columns:var(--da-cols); gap:14px; align-items:center; padding:10px 16px; }
  .da-emps-cab { font-size:11px; font-weight:600; color:var(--brand-light); padding-top:9px; padding-bottom:9px; border-bottom:1px solid var(--line); }
  .da-emp + .da-emp { border-top:1px solid var(--line); }
  .da-emp > .da-emp-linha { cursor:pointer; }
  .da-emp > .da-emp-linha:hover, .da-emp.is-open > .da-emp-linha { background:var(--fill-1); }
  .da-nome { min-width:0; }
  .da-nome button { all:unset; cursor:pointer; display:flex; gap:8px; align-items:baseline; font-size:14px; font-weight:600; color:var(--text); overflow-wrap:anywhere; }
  .da-nome button:focus-visible { outline:2px solid var(--text); outline-offset:2px; border-radius:4px; }
  .da-nome button::before { content:'▸'; color:var(--brand-light); display:inline-block; transition:transform .15s; }
  .da-emp.is-open .da-nome button::before { transform:rotate(90deg); }
  .da-nome small { display:block; font-size:11.5px; color:var(--text-muted); margin:2px 0 0 18px; overflow-wrap:anywhere; }
  .da-tags { margin:4px 0 0 18px; display:flex; gap:6px; flex-wrap:wrap; }
  .da-tag { font-size:11px; padding:1px 8px; border-radius:999px; border:1px solid var(--line); color:var(--text-muted); }
  .da-tag.da-t-warn { border-color:rgba(227,179,65,.5); color:var(--warn); }
  .da-tag.da-t-err { border-color:rgba(239,112,96,.55); color:var(--err); }
  .da-tag.da-t-ok { border-color:rgba(63,176,122,.5); color:var(--ok); }
  .da-cel { font-size:13px; color:var(--text); min-width:0; }
  .da-cel small { display:block; font-size:11.5px; color:var(--text-muted); overflow-wrap:anywhere; }
  .da-cel small.da-warn { color:var(--warn); }
  .da-cel small.da-err { color:var(--err); }
  .da-cel .da-num { font-variant-numeric:tabular-nums; font-weight:600; }
  .da-feito { color:var(--ok); font-weight:600; }
  .da-falta { color:var(--warn); font-weight:600; }
  .da-nada { color:var(--text-dim); }
  .da-emp-linha > a { justify-self:end; font-size:12.5px; color:var(--brand-light); white-space:nowrap; }
  .da-corpo { padding:6px 16px 16px 34px; background:var(--fill-1); border-top:1px dashed var(--line); display:flex; flex-direction:column; gap:14px; }
  .da-corpo[hidden] { display:none; }
  .da-bloco h3 { font-size:12.5px; font-weight:600; color:var(--brand-light); margin:6px 0 6px; }
  .da-bloco p { font-size:13px; color:var(--text); margin:0 0 4px; line-height:1.5; }
  .da-bloco p.da-muted { color:var(--text-muted); }
  .da-bloco p.da-warn { color:var(--warn); }
  .da-bloco ul.da-itens { list-style:none; margin:4px 0 6px; padding:0; display:flex; flex-direction:column; gap:3px; font-size:13px; }
  .da-itens li { color:var(--text); }
  .da-itens li .da-marca { display:inline-block; width:1.4em; }
  .da-itens li.da-i-feito { color:var(--text-muted); }
  .da-bloco a { color:var(--brand-light); }
  .da-acoes { display:flex; gap:8px; flex-wrap:wrap; align-items:center; margin:6px 0 4px; }
  .da-acoes [hidden], .fa-modal-foot [hidden] { display:none !important; }
  .da-nw { white-space:nowrap; }
  .da-vazio { padding:18px 16px; color:var(--text-muted); font-size:13.5px; }
  .da-err { color:var(--err); }
  @media (max-width:860px){
    .da-emp-linha { grid-template-columns:minmax(0,1fr) minmax(0,1fr); }
    .da-emps-cab { display:none; }
    .da-emp-linha .da-nome { grid-column:1 / -1; }
    .da-emp-linha .da-cel[data-col]::before { content:attr(data-col); display:block; font-size:11px; font-weight:600; color:var(--brand-light); }
    .da-emp-linha > a { grid-column:1 / -1; justify-self:start; }
    .da-corpo { padding-left:16px; }
  }
  /* as tabelas de dentro (os frios): rolam de lado no celular, fora do cartão (regra 2a) */
  .da-tab { overflow-x:auto; }
  table.da { border-collapse:collapse; width:100%; font-size:12.5px; min-width:720px; }
  table.da th { text-align:left; color:var(--brand-light); font-weight:600; font-size:11px; padding:6px 8px; border-bottom:1px solid var(--line); white-space:nowrap; vertical-align:bottom; }
  table.da td { padding:6px 8px; border-bottom:1px solid var(--line); color:var(--text); vertical-align:top; }
  table.da th.num, table.da td.num { text-align:right; font-variant-numeric:tabular-nums; white-space:nowrap; }
  table.da td small { color:var(--text-muted); display:block; }
  table.da td small.da-warn { color:var(--warn); }
  table.da tfoot td { font-weight:600; border-bottom:none; }
  table.da td a { color:var(--brand-light); white-space:nowrap; }
  /* a janela dos recibos do 13º (o padrão das janelas da Folha; o style.css faz o meio rolar) */
  .fa-modal-overlay { position:fixed; inset:0; background:var(--overlay); display:none; align-items:center; justify-content:center; padding:20px; z-index:100; }
  .fa-modal-overlay.is-open { display:flex; }
  .fa-modal { width:100%; max-width:980px; background:var(--surface); border:1px solid var(--fill-3); border-radius:16px; overflow:hidden; }
  .fa-modal-head { display:flex; align-items:center; justify-content:space-between; gap:12px; padding:18px 22px; border-bottom:1px solid var(--line); }
  .fa-modal-head h3 { margin:0; color:var(--text); font-size:18px; overflow-wrap:anywhere; }
  .fa-modal-close { background:none; border:none; color:var(--text-muted); font-size:26px; line-height:1; cursor:pointer; padding:0 4px; }
  .fa-modal-close:hover { color:var(--text); }
  .fa-modal-body { padding:18px 22px; display:flex; flex-direction:column; gap:12px; }
  .fa-modal-foot { display:flex; justify-content:flex-end; align-items:center; gap:10px; padding:14px 22px; border-top:1px solid var(--line); flex-wrap:wrap; }
  .da-campos { display:flex; gap:14px; flex-wrap:wrap; align-items:flex-end; }
  .da-campos .fa-field { display:flex; flex-direction:column; gap:4px; font-size:12px; color:var(--text-muted); }
  .da-check { display:flex; gap:7px; align-items:center; font-size:13px; color:var(--brand-pale); cursor:pointer; white-space:nowrap; }
  .da-dica { margin:0; font-size:12.5px; color:var(--text-dim); line-height:1.5; }
  .da-aviso { border-radius:10px; padding:8px 12px; font-size:13px; border:1px solid rgba(63,176,122,.4); background:rgba(63,176,122,.10); color:var(--ok); }
  .da-aviso:empty, .da-erro:empty { display:none; }
  .da-erro { color:var(--err); font-size:13px; }
  table.da-lote { min-width:760px; }
  table.da-lote input.da-meses { width:64px; text-align:right; padding:5px 8px; }
  table.da-lote tr.da-fora td { color:var(--text-muted); }
  table.da-lote tr.da-ruim input.da-meses { border-color:var(--err); }
  @media (max-width:640px){ .fa-modal-overlay { padding:8px; } .fa-modal-head, .fa-modal-body, .fa-modal-foot { padding-left:14px; padding-right:14px; } }
`;

// ---------- o comum das duas telas ----------
// (desde 15/12/2026 as duas telas ficam dentro da Folha de pagamento: o caminho passa por ela, e as abas da Folha
// vêm logo depois do cabeçalho, assets/js/folha-abas.js)
function montarBase({ titulo, eyebrow, intro, topo, aba }) {
  if (!$('daCss')) { const st = document.createElement('style'); st.id = 'daCss'; st.textContent = ESTILO; document.head.appendChild(st); }
  $('daApp').innerHTML = `
    <div class="page-header">
      <div class="breadcrumb">
        <a href="index.html">Painel central</a>
        <span class="breadcrumb-sep">/</span>
        <a href="dp.html">Departamento Pessoal</a>
        <span class="breadcrumb-sep">/</span>
        <span>Folha de pagamento</span>
      </div>
      <div class="eyebrow">${esc(eyebrow)}</div>
      <h1>${esc(titulo)}</h1>
      <p>${esc(intro)}</p>
    </div>
    <section class="da-sec" aria-label="O que mostrar">
      <div class="da-topo">
        ${topo}
        <div class="da-busca">
          <label for="busca">Buscar</label>
          <input type="search" class="input" id="busca" placeholder="Empresa, CNPJ ou funcionário dos frios" autocomplete="off">
        </div>
      </div>
      <p class="da-prazos" id="prazos"></p>
      <p class="da-leitura" id="leitura" role="status"></p>
      <div class="da-guia" id="guia" aria-labelledby="guiaTit" hidden><h2 id="guiaTit">Por onde começar</h2><ol id="guiaLista"></ol></div>
      <div class="fa-focus" id="focos" role="group" aria-label="Mostrar"></div>
      <p class="da-mostrando" id="mostrando" hidden></p>
    </section>
    <div id="lista" aria-live="polite"></div>`;
  if (aba) montarAbasDaFolha(aba, $('daApp').querySelector('.page-header'));
  (async () => {
    try {
      const u = await getCurrentUser();
      if (u) {
        const n = u.user_metadata?.full_name || nomePorEmail(u.email) || u.email?.split('@')[0] || 'Usuário';
        $('userName').textContent = n; $('userAvatar').textContent = n.charAt(0).toUpperCase();
      }
    } catch (e) { /* sem o nome, a tela segue */ }
  })();
  $('btnLogout').addEventListener('click', signOut);
}

// a última leitura do Domínio (dominio_rodadas), na hora de Brasília
function textoDaLeitura(rodadas, hoje, extra) {
  const r = (rodadas || []).filter(x => x && x.inicio).sort((a, b) => String(b.inicio).localeCompare(String(a.inicio)))[0];
  if (!r) return { texto: 'A ponte do Domínio ainda não leu: os números do Domínio aparecem depois da primeira leitura (todo dia às 7h, no PC do escritório).', aviso: true };
  const dia = diaEmBrasilia(r.inicio);
  const hora = new Date(r.inicio).toLocaleTimeString('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit' }).replace(':', 'h');
  const quando = dia === hoje ? 'hoje às ' + hora : fmtDia(dia) + ' às ' + hora;
  return { texto: 'Domínio lido ' + quando + '.' + (extra ? ' ' + extra : ''), aviso: dia < hoje && Math.abs(new Date(hoje) - new Date(dia)) > 4 * 864e5 };
}

// a lista: as empresas em linhas que abrem; cada tela diz as colunas, as células e o corpo
function montarLista(el, { lista, cabecalho, cols, celulas, nomeInfo, tags, link, corpo, abertas, vazio }) {
  if (!lista.length) { el.innerHTML = '<div class="da-emps"><div class="da-vazio">' + esc(vazio) + '</div></div>'; return; }
  el.innerHTML = `<div class="da-emps" role="list" style="--da-cols:${cols}"><div class="da-emp-linha da-emps-cab" aria-hidden="true">${cabecalho.map(c => `<span>${esc(c)}</span>`).join('')}</div>`
    + lista.map(e => {
      const aberta = abertas.has(e.id);
      const tg = tags(e).filter(Boolean);
      const lk = link(e);
      return `<div class="da-emp${aberta ? ' is-open' : ''}" role="listitem" data-id="${esc(e.id)}">
        <div class="da-emp-linha">
          <div class="da-nome">
            <button type="button" aria-expanded="${aberta}" aria-controls="corpo-${esc(e.id)}">${esc(e.semEmpresa ? 'Tarefa sem empresa' : nomeDaEmpresa(e.cliente))}</button>
            ${nomeInfo(e)}
            ${tg.length ? `<div class="da-tags">${tg.join('')}</div>` : ''}
          </div>
          ${celulas(e).join('')}
          ${lk ? `<a href="${esc(lk.href)}">${esc(lk.texto)}</a>` : '<span></span>'}
        </div>
        <div class="da-corpo" id="corpo-${esc(e.id)}"${aberta ? '' : ' hidden'}>${aberta ? corpo(e) : ''}</div>
      </div>`;
    }).join('') + '</div>';
}
function ligarLista(el, { abertas, achar, corpo }) {
  el.addEventListener('click', ev => {
    const linha = ev.target.closest('.da-emp-linha');
    if (!linha || linha.classList.contains('da-emps-cab') || ev.target.closest('a') || getSelection().toString()) return;
    const emp = linha.closest('.da-emp'); if (!emp) return;
    const id = emp.dataset.id, c = emp.querySelector('.da-corpo'), b = emp.querySelector('.da-nome button');
    if (abertas.has(id)) { abertas.delete(id); c.hidden = true; emp.classList.remove('is-open'); b.setAttribute('aria-expanded', 'false'); return; }
    abertas.add(id);
    const e = achar(id);
    c.innerHTML = e ? corpo(e) : '';
    c.hidden = false; emp.classList.add('is-open'); b.setAttribute('aria-expanded', 'true');
  });
}
// a leitura que falha não vira lista vazia nem fica com a lista de antes (a regra 2f): o aviso no lugar da lista, com o
// Tentar de novo, e sem o guia e os números (que seriam os do ano ou da leitura de antes)
function mostrarFalha(oque) {
  $('lista').innerHTML = avisoDaLeitura(oque, true);
  $('focos').innerHTML = '';
  $('guia').hidden = true;
  $('mostrando').hidden = true;
}
const tag = (texto, cls = '') => `<span class="da-tag${cls ? ' ' + cls : ''}">${esc(texto)}</span>`;
const docInfo = e => {
  if (e.semEmpresa) { const n = partesDaDescricao(e.tarefa && e.tarefa.descricao).notas[0]; return n ? `<small>${esc(n)}</small>` : ''; }
  const c = e.cliente || {};
  const partes = [c.documento ? formatDocumento(c.documento) : null, c.cidade || null, e.naCarteira ? null : 'fora da carteira'].filter(Boolean);
  return partes.length ? `<small>${esc(partes.join(' · '))}</small>` : '';
};
// os focos: os cartões e, pelo "Por onde começar", os que não têm cartão (com o "Ver todas" pra voltar)
function montarFocos({ lista, focos, extras, foco, aoTrocar }) {
  const n = contarFocos(lista, [...focos, ...extras]);
  $('focos').style.setProperty('--da-focos', focos.length);
  $('focos').innerHTML = focos.map(f => `<button type="button" class="fa-focus-card${f.id === foco ? ' is-active' : ''}${f.aviso && n[f.id] ? ' fc-warn' : ''}" data-foco="${f.id}" aria-pressed="${f.id === foco}"><span class="fc-num">${n[f.id]}</span><span class="fc-lbl">${esc(f.rotulo)}</span></button>`).join('');
  $('focos').querySelectorAll('[data-foco]').forEach(b => b.addEventListener('click', () => aoTrocar(b.dataset.foco)));
  const ex = extras.find(f => f.id === foco);
  $('mostrando').hidden = !ex;
  if (ex) {
    $('mostrando').innerHTML = 'Mostrando: ' + esc(ex.rotulo) + ' (' + n[ex.id] + ').<button type="button" class="da-link" data-foco-todas>Ver todas</button>';
    $('mostrando').querySelector('[data-foco-todas]').addEventListener('click', () => aoTrocar('todas'));
  }
}
function montarGuia(linhas, aoTrocar) {
  $('guia').hidden = !linhas.length;
  $('guiaLista').innerHTML = linhas.map((g, i) => `<li class="${g.ok ? 'da-g-ok' : g.aviso ? 'da-g-aviso' : ''}">${esc(g.texto)}${g.ok ? '' : `<button type="button" class="da-link" data-guia="${i}">Ver</button>`}</li>`).join('');
  $('guiaLista').querySelectorAll('[data-guia]').forEach(b => b.addEventListener('click', () => { aoTrocar(linhas[Number(b.dataset.guia)].foco); $('lista').scrollIntoView({ block: 'start', behavior: 'smooth' }); }));
}
// o primeiro foco com trabalho; sem nenhum, todas
const focoInicial = (lista, focos, ordem) => ordem.find(id => lista.some((focos.find(f => f.id === id) || {}).teste || (() => false))) || 'todas';

// a tarefa no corpo: as observações, os itens da lista (☑/☐), o prazo e quem faz, e o link da Agenda
function blocoDaTarefa(t, titulo) {
  if (!t) return '';
  const { notas, itens } = partesDaDescricao(t.descricao);
  const conc = t.status === 'concluida';
  const meta = [t.prazo ? 'prazo ' + fmtDia(t.prazo) : null, t.responsavel || null,
    conc ? 'concluída' + (t.concluida_em ? ' em ' + fmtDia(diaEmBrasilia(t.concluida_em)) : '') + (t.concluida_por ? ' por ' + (nomePorEmail(t.concluida_por) || t.concluida_por) : '') : 'aberta'].filter(Boolean).join(' · ');
  return `<div class="da-bloco"><h3>${esc(titulo)}</h3>
    <p>${esc(t.titulo || '')} <span class="da-nada">· ${esc(meta)}</span></p>
    ${notas.map(n => `<p class="da-muted">${esc(n)}</p>`).join('')}
    ${itens.length ? `<ul class="da-itens">${itens.map(i => `<li class="${i.feito ? 'da-i-feito' : ''}"><span class="da-marca" aria-hidden="true">${i.feito ? '☑' : '☐'}</span><span class="da-sr">${i.feito ? 'Feito: ' : 'A fazer: '}</span>${esc(i.texto)}</li>`).join('')}</ul>` : ''}
    <p><a href="${esc(linkDaTarefa(t.id))}">Abrir a tarefa na Agenda</a>${conc ? '' : ' <span class="da-nada">(o check é lá)</span>'}</p></div>`;
}

// ============================================================
// O 13º SALÁRIO (dp-decimo-terceiro.html)
// ============================================================
export async function initDecimo() {
  const HOJE = hojeLocal();
  const q = new URLSearchParams(location.search);
  let ano = /^\d{4}$/.test(q.get('ano') || '') ? Number(q.get('ano')) : anoDoDecimo(HOJE);
  montarBase({ titulo: '13º salário', eyebrow: 'Folha de pagamento', aba: 'dp-decimo-terceiro.html',
    intro: 'O 13º de cada empresa: as tarefas da 1ª parcela e da 2ª parcela com o INSS, com o check da Agenda; o que o Domínio já calculou; e, de quem tem funcionário fora do Domínio (os frios), os recibos do 13º, feitos aqui em lote.',
    topo: `<div><span class="da-rot">Ano</span><div class="da-ano"><button class="btn btn-ghost btn-sm" id="anoAntes" aria-label="Ano anterior">‹</button><strong id="ano"></strong><button class="btn btn-ghost btn-sm" id="anoDepois" aria-label="Ano seguinte">›</button></div></div>` });
  let base = { clientes: [], naCarteira: new Set(), tarefas: [], dominio: new Map(), funcs: [], recibos: [], rodadas: [] };
  let lista = [], foco = null, falhou = false;
  const abertas = new Set(q.get('empresa') ? [q.get('empresa')] : []);
  const TODOS = [...FOCOS_DECIMO, ...FOCOS_EXTRAS_DECIMO];

  async function carregar() {
    const alvo = ano;
    $('ano').textContent = String(alvo);
    $('lista').innerHTML = '<div class="da-emps"><div class="da-vazio"><span class="spinner spinner-sm"></span> Carregando o 13º de ' + alvo + '…</div></div>';
    const [rCli, rCart, rTar, rDom, rFun, rRec, rRod] = await Promise.all([
      supabase.todosClientes('id, nome_principal, nome_fantasia, documento, cidade, uf, status'),
      supabase.from('carteira_info').select('cliente_id, entrada, saida'),
      supabase.todasLinhas(() => supabase.from('tarefas').select(COLS_T).eq('setor', 'dp').ilike('titulo', '%13%').gte('prazo', alvo + '-01-01').lte('prazo', (alvo + 1) + '-01-31').order('id')),
      supabase.todasLinhas(() => supabase.from('dominio_mensal').select('codigo, cliente_id, competencia, funcionarios_ativos, decimo_terceiro').in('competencia', [alvo + '-11', alvo + '-12']).order('codigo').order('competencia')),
      supabase.from('folha_funcionarios').select(COLS_F),
      supabase.from('folha_recibos').select(COLS_R),
      supabase.from('dominio_rodadas').select('id, inicio, fim, dados_ate').order('inicio', { ascending: false }).limit(1),
    ]);
    if (alvo !== ano) return;
    // sem a carteira, as empresas da carteira sem a tarefa sumiam da lista, caladas
    const erro = (rTar && rTar.error) || (rCli && rCli.error) || (rCart && rCart.error);
    if (erro) { falhou = true; mostrarFalha('o 13º de ' + alvo); return; }
    falhou = false;
    base = {
      clientes: rCli.data || [],
      naCarteira: new Set(((rCart && rCart.data) || []).filter(c => c.cliente_id && c.entrada && (!c.saida || String(c.saida).slice(0, 10) > HOJE)).map(c => c.cliente_id)),
      tarefas: rTar.data || [],
      dominio: dominioPorCliente((rDom && !rDom.error && rDom.data) || [], ['funcionarios_ativos', 'decimo_terceiro']),
      funcs: (rFun && !rFun.error && rFun.data) || [], recibos: (rRec && !rRec.error && rRec.data) || [],
      rodadas: (rRod && !rRod.error && rRod.data) || [], erroFrios: !!((rFun && rFun.error) || (rRec && rRec.error)), erroDominio: !!(rDom && rDom.error),
    };
    refazer();
    const pz = prazosDoDecimo(alvo);
    $('prazos').innerHTML = 'Os prazos de ' + alvo + ': <b>1ª parcela até ' + esc(fmtDia(pz.primeira)) + '</b> · <b>2ª parcela até ' + esc(fmtDia(pz.segunda)) + '</b> ('
      + esc(diaDaSemana(pz.segunda)) + (pz.segunda !== alvo + '-12-20' ? ': o dia 20 cai em ' + esc(diaDaSemana(alvo + '-12-20')) : '') + ') · <b>INSS do 13º até ' + esc(fmtDia(pz.inss))
      + '</b> · FGTS da 2ª parcela na guia de dezembro do FGTS Digital, até ' + esc(fmtDia(pz.fgts)) + '. (Lei 4.749/1965, arts. 1º e 2º; Lei 8.620/1993, art. 7º; Lei 8.036/1990, art. 15.)';
    const lei = textoDaLeitura(base.rodadas, HOJE, base.erroDominio ? 'Não consegui ler os números do Domínio: a lista sai sem eles.' : 'O 13º de dezembro aparece aqui depois que a folha do 13º é calculada no Domínio e a ponte lê (todo dia às 7h).');
    $('leitura').textContent = lei.texto; $('leitura').classList.toggle('da-warn', !!lei.aviso || base.erroDominio);
    if (base.erroFrios) $('leitura').textContent += ' Não consegui ler os frios: a lista sai sem eles.';
  }
  function refazer() {
    lista = empresasDoDecimo({ ...base, ano });
    // o link de uma empresa (?empresa=, o Voltar da Folha) mostra todas, pra ela estar na lista
    if (!foco) foco = q.get('empresa') && lista.some(e => e.id === q.get('empresa')) ? 'todas' : focoInicial(lista, TODOS, ['falta']);
    desenhar();
  }
  function trocarFoco(id) { foco = id; desenhar(); }
  function desenhar() {
    if (falhou) return;   // o aviso fica até a leitura dar certo
    montarGuia(guiaDoDecimo(lista, { ano, hoje: HOJE }), trocarFoco);
    montarFocos({ lista, focos: FOCOS_DECIMO, extras: FOCOS_EXTRAS_DECIMO, foco, aoTrocar: trocarFoco });
    const vis = filtrarEmpresas(lista, foco, $('busca').value, TODOS);
    const vazio = $('busca').value.trim() ? 'Nada com essa busca.' : foco === 'falta' ? 'Nenhuma empresa com a 2ª parcela ou o INSS por fazer em ' + ano + '.'
      : foco === 'calculado' ? 'Nenhuma empresa com o 13º calculado no Domínio e a 2ª parcela sem o check.' : 'Nenhuma empresa aqui.';
    montarLista($('lista'), { lista: vis, abertas, vazio,
      cabecalho: ['Empresa', 'No Domínio', '1ª parcela', '2ª parcela', 'INSS', ''],
      cols: 'minmax(0,1fr) 150px 110px 130px 110px 110px',
      nomeInfo: docInfo,
      tags: e => [
        e.calculadoSemCheck ? tag('o Domínio já calculou: confira e marque', 'da-t-warn') : '',
        e.semConcluir ? tag('tudo marcado: falta concluir na Agenda', 'da-t-ok') : '',
        e.semTarefa ? tag('sem a tarefa do 13º de ' + ano, 'da-t-warn') : '',
        e.frios.length ? tag(e.frios.length + (e.frios.length === 1 ? ' frio' : ' frios') + (e.friosSemRecibo ? ', ' + e.friosSemRecibo + ' sem o recibo do 13º' : ''), e.friosSemRecibo ? 'da-t-warn' : '') : '',
        e.outras.length ? tag(e.outras.length + (e.outras.length === 1 ? ' outra tarefa do 13º' : ' outras tarefas do 13º')) : '',
      ],
      celulas: e => [
        `<div class="da-cel" data-col="No Domínio">${e.dom.funcionarios != null ? `<span class="da-num">${e.dom.funcionarios}</span> ${e.dom.funcionarios === 1 ? 'funcionário' : 'funcionários'}` : '<span class="da-nada">—</span>'}`
          + (e.dom.decimo > 0 ? `<small>13º de dezembro: <span class="da-nw">${esc(brl(e.dom.decimo))}</span></small>` : e.dom.lido ? '<small>13º ainda não calculado</small>' : '') + '</div>',
        celParte(e.primeira, '1ª parcela'), celParte(e.segunda, '2ª parcela'), celParte(e.inss, 'INSS'),
      ],
      link: e => (e.tarefa ? { href: linkDaTarefa(e.tarefa.id), texto: 'Abrir a tarefa' } : null),
      corpo: corpoDecimo });
  }
  function celParte(p, rot) {
    if (!p) return `<div class="da-cel" data-col="${esc(rot)}"><span class="da-nada">—</span></div>`;
    return `<div class="da-cel" data-col="${esc(rot)}">${p.feito ? '<span class="da-feito">✓ feito</span>' : '<span class="da-falta">falta</span>'}${p.nota ? `<small>${esc(p.nota)}</small>` : p.semLista && !p.feito ? '<small>a tarefa toda</small>' : ''}</div>`;
  }
  function corpoDecimo(e) {
    const c = e.cliente;
    const partes = [];
    if (e.semEmpresa) partes.push('<div class="da-bloco"><p class="da-warn">A tarefa está sem a empresa: abra na Agenda e vincule a empresa.</p></div>');
    partes.push(blocoDaTarefa(e.segunda && e.segunda.tarefa, 'A 2ª parcela e o INSS'));
    partes.push(blocoDaTarefa(e.primeira && e.primeira.tarefa, 'A 1ª parcela'));
    if (!e.semEmpresa && !e.tarefa) partes.push('<div class="da-bloco"><h3>As tarefas</h3><p class="da-muted">Nenhuma tarefa da 1ª ou da 2ª parcela do 13º de ' + ano + ' nesta empresa.' + (e.dom.funcionarios ? ' Ela tem funcionário no Domínio: confira se a folha é do escritório.' : '') + '</p></div>');
    if (e.outras.length) partes.push(`<div class="da-bloco"><h3>Outras tarefas do 13º</h3>${e.outras.map(t => `<p>${esc(t.titulo)} <span class="da-nada">· ${esc([t.prazo ? 'prazo ' + fmtDia(t.prazo) : '', t.responsavel || ''].filter(Boolean).join(' · '))}</span> <a href="${esc(linkDaTarefa(t.id))}">Abrir</a></p>${partesDaDescricao(t.descricao).notas.map(n => `<p class="da-muted">${esc(n)}</p>`).join('')}`).join('')}</div>`);
    if (!e.semEmpresa) {
      const d = e.dom;
      partes.push(`<div class="da-bloco"><h3>No Domínio</h3>${!d.lido ? '<p class="da-muted">O Domínio não tem esta empresa ligada ao cadastro (ou a ponte ainda não leu).</p>'
        : `<p>${d.funcionarios != null ? d.funcionarios + (d.funcionarios === 1 ? ' funcionário ativo' : ' funcionários ativos') + ' em ' + esc(competenciaTexto(d.mes).toLowerCase()) + (d.mes === ano + '-12' ? ' (em fechamento)' : '') + '.' : 'Sem o número de funcionários.'}
           ${d.decimo > 0 ? ' 13º calculado em dezembro: <b>' + esc(brl(d.decimo)) + '</b>' + (e.segunda && !e.segunda.feito ? ' — a 2ª parcela segue sem o check na Agenda: confira e marque.' : '.') : ' O 13º de dezembro ainda não aparece calculado.'}</p>
           <p class="da-muted">O valor é o total do 13º na folha do Domínio (os proventos, sem os descontos).</p>`}</div>`);
      partes.push(blocoDosFrios(e, c));
    }
    return partes.join('');
  }
  function blocoDosFrios(e, c) {
    if (!c) return '';
    const volta = 'dp-decimo-terceiro.html';
    const cad = linkDaFolha({ cliente: c && c.id, competencia: ano + '-12', novo: 'funcionario', volta });
    if (!e.frios.length) return `<div class="da-bloco"><h3>Os frios</h3><p class="da-muted">Nenhum funcionário fora do Domínio cadastrado nesta empresa em ${ano}.${c ? ` <a href="${esc(cad)}">Cadastrar um na Folha de pagamento</a>` : ''}</p></div>`;
    const lote = loteDoDecimo({ funcs: e.frios.map(x => x.f), recibos: base.recibos, ano, parcela: 'segunda' });
    const podem = lote.filter(i => i.podeFazer).length;
    const do13 = base.recibos.filter(r => r.cliente_id === (c && c.id) && ['decimo1', 'decimo2'].includes(r.tipo) && String(r.competencia).slice(0, 4) === String(ano));
    const linhas = e.frios.map(x => {
      const f = x.f;
      const valor = f.tipo_valor === 'mes' ? brl(f.valor) + ' por mês' : brl(f.valor) + ' por hora';
      const rec = x.r2 || x.r1 || x.rr;
      const pago = x.estado === 'pago' ? brl(x.r2.total) + (x.unica ? ' (parcela única)' : ' (2ª parcela)') + (x.r1 ? '<small>1ª parcela: ' + esc(brl(x.r1.total)) + '</small>' : '')
        : x.estado === 'primeira' ? 'só a 1ª parcela: ' + esc(brl(x.r1.total)) : x.estado === 'rescisao' ? 'na rescisão de ' + esc(competenciaTexto(x.rr.competencia).toLowerCase())
        : x.estado === 'saiu' ? 'saiu em ' + esc(fmtDia(f.saida)) + ': o 13º vai na rescisão' : '<span class="da-falta">falta</span>';
      const acao = rec ? `<a href="${esc(linkDaFolha({ cliente: f.cliente_id, competencia: rec.competencia, recibo: rec.id, volta }))}">Abrir na Folha</a>`
        : x.estado === 'falta' ? `<a href="${esc(linkDaFolha({ cliente: f.cliente_id, competencia: ano + '-12', novo: 'decimo2', funcionario: f.id, volta }))}">Fazer na Folha</a>` : '';
      return `<tr><td>${esc(f.nome)}${f.funcao ? `<small>${esc(f.funcao)}</small>` : ''}</td><td class="da-nw">${esc(valor)}</td>
        <td class="da-nw">${f.admissao ? esc(fmtDia(f.admissao)) : '<small class="da-warn">sem a admissão</small>'}</td><td class="num">${x.meses}/12</td>
        <td class="num">${pago}</td><td>${acao}</td></tr>`;
    }).join('');
    return `<div class="da-bloco"><h3>Os frios (fora do Domínio)</h3>
      <div class="da-acoes">
        <button type="button" class="btn btn-primary btn-sm" data-lote="${esc(c.id)}"${podem ? '' : ' disabled'}>Recibos do 13º${podem ? ' (' + podem + ')' : ''}</button>
        ${do13.length ? `<button type="button" class="btn btn-ghost btn-sm" data-imprimir13="${esc(c.id)}">Imprimir os recibos do 13º (${do13.length})</button>` : ''}
        <a class="btn btn-ghost btn-sm" href="${esc(cad)}">+ Funcionário</a>
        <a class="btn btn-ghost btn-sm" href="${esc(linkDaFolha({ cliente: c.id, competencia: ano + '-12', volta }))}">Abrir na Folha de pagamento</a>
      </div>
      <div class="da-tab"><table class="da"><thead><tr><th>Funcionário</th><th>Recebe</th><th>Admissão (cadastro)</th><th class="num">Meses</th><th class="num">13º de ${ano}</th><th></th></tr></thead><tbody>${linhas}</tbody></table></div>
      <p class="da-dica">Os meses saem pela admissão do cadastro da Folha, que pode ser o dia em que o funcionário entrou no sistema, não o do começo do trabalho: confira antes de criar.</p></div>`;
  }

  // ---------- os recibos do 13º em lote ----------
  document.body.insertAdjacentHTML('beforeend', `
    <div class="fa-modal-overlay" id="daLote">
      <div class="fa-modal" role="dialog" aria-modal="true" aria-labelledby="daLoteTitulo">
        <div class="fa-modal-head"><h3 id="daLoteTitulo">Recibos do 13º</h3><button type="button" class="fa-modal-close" id="daLoteX" aria-label="Fechar">&times;</button></div>
        <div class="fa-modal-body">
          <p class="da-dica" id="daLoteIntro"></p>
          <div class="da-campos">
            <label class="fa-field"><span>Parcela</span><select id="daParcela" class="input"><option value="segunda">2ª parcela ou parcela única (dezembro)</option><option value="primeira">1ª parcela (novembro)</option></select></label>
            <label class="fa-field"><span>Data do pagamento (sai no recibo)</span><input type="date" id="daPag" class="input"></label>
            <label class="da-check"><input type="checkbox" id="daArred"> Arredondar pro real de cima</label>
          </div>
          <div class="da-tab"><table class="da da-lote">
            <thead><tr><th><input type="checkbox" id="daTodos" aria-label="Marcar todos"></th><th>Funcionário</th><th>Recebe</th><th class="num">Meses</th><th class="num">1ª parcela paga</th><th class="num">Valor</th></tr></thead>
            <tbody id="daLoteLinhas"></tbody>
            <tfoot><tr><td></td><td colspan="4" id="daLoteQtd"></td><td class="num" id="daLoteTotal"></td></tr></tfoot>
          </table></div>
          <div id="daLoteAviso" class="da-aviso" role="status"></div>
          <div id="daLoteErro" class="da-erro" role="alert"></div>
        </div>
        <div class="fa-modal-foot">
          <label class="da-check" title="Cada recibo sai duas vezes: a via do empregador e a do funcionário"><input type="checkbox" id="daVias"> Duas vias</label>
          <button type="button" class="btn btn-ghost" id="daLoteFechar">Fechar</button>
          <button type="button" class="btn btn-ghost" id="daLoteImprimir" hidden>Imprimir</button>
          <button type="button" class="btn btn-primary" id="daLoteCriar">Criar os recibos</button>
        </div>
      </div>
    </div>`);
  const ov = $('daLote');
  let lote = null;   // { cliente, parcela, itens: [{ ...item, marcado, txt }], criados: [] }
  $('daVias').checked = ler(CHAVE_VIAS) === '2';
  $('daVias').addEventListener('change', () => guardar(CHAVE_VIAS, $('daVias').checked ? '2' : '1'));
  function abrirLote(clienteId) {
    const e = lista.find(x => x.id === clienteId);
    if (!e || !e.cliente) return;
    const parcela = HOJE < ano + '-12-01' && HOJE >= ano + '-01-01' ? 'primeira' : 'segunda';
    lote = { e, parcela, criados: [] };
    $('daParcela').value = parcela;
    $('daArred').checked = ler(CHAVE_ARRED) !== 'nao';
    $('daPag').value = '';
    montarItens();
    $('daLoteTitulo').textContent = 'Recibos do 13º: ' + nomeDaEmpresa(e.cliente);
    $('daLoteAviso').textContent = ''; $('daLoteErro').textContent = '';
    $('daLoteImprimir').hidden = true;
    ov.classList.add('is-open');
    setTimeout(() => { const i = ov.querySelector('input.da-meses:not([disabled])'); (i || $('daParcela')).focus(); }, 30);
  }
  function montarItens() {
    const funcs = base.funcs.filter(f => f.cliente_id === lote.e.cliente.id);
    lote.itens = loteDoDecimo({ funcs, recibos: base.recibos, ano, parcela: lote.parcela }).map(i => ({ ...i, marcado: i.podeFazer, txt: i.meses == null ? '' : String(i.meses) }));
    const pz = prazosDoDecimo(ano);
    $('daLoteIntro').textContent = (lote.parcela === 'primeira'
      ? 'A 1ª parcela (metade do 13º, pelos meses até novembro), competência de novembro de ' + ano + ', até ' + fmtDia(pz.primeira) + '.'
      : 'A 2ª parcela, competência de dezembro de ' + ano + ', até ' + fmtDia(pz.segunda) + ': com a 1ª paga por recibo daqui, ela sai descontada; sem a 1ª, o recibo é do 13º inteiro (parcela única).')
      + ' Os meses vêm pela admissão do cadastro: confira, que ela pode ser o dia em que o funcionário entrou no sistema.';
    desenharItens();
  }
  function desenharItens() {
    const arred = $('daArred').checked;
    let total = 0, qtd = 0;
    $('daLoteLinhas').innerHTML = lote.itens.map((i, k) => {
      const f = i.f;
      const valor = f.tipo_valor === 'mes' ? brl(f.valor) + ' por mês' : brl(f.valor) + ' por hora';
      if (!i.podeFazer) {
        const porque = i.motivo === 'ja' ? 'já tem o recibo: ' + brl(i.ja.total) : i.motivo === 'segunda' ? 'já tem a 2ª parcela' : 'saiu em ' + fmtDia(f.saida) + ': vai na rescisão';
        const lk = i.ja ? ` <a href="${esc(linkDaFolha({ cliente: f.cliente_id, competencia: i.ja.competencia, recibo: i.ja.id, volta: 'dp-decimo-terceiro.html' }))}">Abrir na Folha</a>` : '';
        return `<tr class="da-fora"><td><input type="checkbox" disabled aria-label="${esc(f.nome)}: ${esc(porque)}"></td><td>${esc(f.nome)}</td><td>${esc(valor)}</td><td class="num">—</td><td class="num">—</td><td class="num">${esc(porque)}${lk}</td></tr>`;
      }
      const meses = lerMeses(i.txt);
      const conta = contaDoLote(i, { meses, arredondar: arred });
      const ruim = !!conta.problema;
      if (i.marcado && !ruim) { total += conta.calc.total; qtd++; }
      const obs = i.semAdmissao ? '<small class="da-warn">sem a admissão no cadastro: o ano inteiro; confira</small>' : f.admissao ? `<small>admissão no cadastro: ${esc(fmtDia(f.admissao))}</small>` : '';
      return `<tr data-k="${k}" class="${ruim ? 'da-ruim' : ''}"><td><input type="checkbox" data-marca="${k}"${i.marcado ? ' checked' : ''} aria-label="Fazer o recibo de ${esc(f.nome)}"></td>
        <td>${esc(f.nome)}${obs}</td><td>${esc(valor)}</td>
        <td class="num"><input class="input da-meses" data-meses="${k}" inputmode="numeric" maxlength="2" value="${esc(i.txt)}" aria-label="Meses de 13º de ${esc(f.nome)}"></td>
        <td class="num">${i.pago ? esc(reais(i.pago)) : '—'}</td>
        <td class="num" data-valor="${k}">${ruim ? `<small class="da-warn">${esc(conta.problema.texto)}</small>` : esc(reais(conta.calc.total))}</td></tr>`;
    }).join('') || '<tr><td colspan="6" class="da-nada">Ninguém desta empresa trabalhou em ' + ano + '.</td></tr>';
    $('daLoteQtd').textContent = qtd ? qtd + (qtd === 1 ? ' recibo marcado' : ' recibos marcados') : 'Nenhum recibo marcado';
    $('daLoteTotal').textContent = qtd ? reais(total) : '';
    const podem = lote.itens.filter(i => i.podeFazer);
    $('daTodos').checked = podem.length > 0 && podem.every(i => i.marcado);
    $('daTodos').disabled = !podem.length;
    $('daLoteCriar').disabled = !qtd;
    $('daLoteCriar').textContent = qtd ? (qtd === 1 ? 'Criar o recibo' : 'Criar os ' + qtd + ' recibos') : 'Criar os recibos';
  }
  $('daLoteLinhas').addEventListener('change', ev => {
    const m = ev.target.closest('[data-marca]');
    if (m) { lote.itens[Number(m.dataset.marca)].marcado = m.checked; desenharItens(); }
  });
  $('daLoteLinhas').addEventListener('input', ev => {
    const m = ev.target.closest('[data-meses]');
    if (!m) return;
    const k = Number(m.dataset.meses), i = lote.itens[k];
    i.txt = m.value;
    // só a linha e os totais (o campo segue com o foco)
    const conta = contaDoLote(i, { meses: lerMeses(i.txt), arredondar: $('daArred').checked });
    const cel = $('daLoteLinhas').querySelector('[data-valor="' + k + '"]');
    cel.innerHTML = conta.problema ? `<small class="da-warn">${esc(conta.problema.texto)}</small>` : esc(reais(conta.calc.total));
    m.closest('tr').classList.toggle('da-ruim', !!conta.problema);
    let total = 0, qtd = 0;
    lote.itens.forEach(x => { if (!x.podeFazer || !x.marcado) return; const c = contaDoLote(x, { meses: lerMeses(x.txt), arredondar: $('daArred').checked }); if (!c.problema) { total += c.calc.total; qtd++; } });
    $('daLoteQtd').textContent = qtd ? qtd + (qtd === 1 ? ' recibo marcado' : ' recibos marcados') : 'Nenhum recibo marcado';
    $('daLoteTotal').textContent = qtd ? reais(total) : '';
    $('daLoteCriar').disabled = !qtd;
    $('daLoteCriar').textContent = qtd ? (qtd === 1 ? 'Criar o recibo' : 'Criar os ' + qtd + ' recibos') : 'Criar os recibos';
  });
  $('daTodos').addEventListener('change', () => { lote.itens.forEach(i => { if (i.podeFazer) i.marcado = $('daTodos').checked; }); desenharItens(); });
  $('daArred').addEventListener('change', () => { guardar(CHAVE_ARRED, $('daArred').checked ? 'sim' : 'nao'); desenharItens(); });
  $('daParcela').addEventListener('change', () => { lote.parcela = $('daParcela').value; montarItens(); });
  function fecharLote() { ov.classList.remove('is-open'); lote = null; }
  $('daLoteX').addEventListener('click', fecharLote);
  $('daLoteFechar').addEventListener('click', fecharLote);
  ov.addEventListener('click', ev => { if (ev.target === ov) fecharLote(); });
  $('daLoteCriar').addEventListener('click', async () => {
    if (!lote) return;
    const arred = $('daArred').checked, pag = $('daPag').value || null;
    const marcados = lote.itens.filter(i => i.podeFazer && i.marcado);
    const linhas = [];
    for (const i of marcados) {
      const conta = contaDoLote(i, { meses: lerMeses(i.txt), arredondar: arred });
      if (conta.problema) { $('daLoteErro').textContent = i.f.nome + ': ' + conta.problema.texto; const el = $('daLoteLinhas').querySelector('[data-meses="' + lote.itens.indexOf(i) + '"]'); if (el) el.focus(); return; }
      linhas.push(linhaParaGravar(i, conta, { clienteId: lote.e.cliente.id, pagamento: pag, observacao: 'Feito nos Recibos do 13º em ' + fmtDia(HOJE) + '.' }));
    }
    if (!linhas.length) return;
    const b = $('daLoteCriar'); b.disabled = true; b.textContent = 'Criando…';
    $('daLoteErro').textContent = '';
    const { data, error } = await supabase.from('folha_recibos').insert(linhas).select(COLS_R);
    if (error) { $('daLoteErro').textContent = 'Não consegui criar os recibos: nada foi gravado. Tente de novo em instantes.'; desenharItens(); return; }
    const criados = data || [];
    base.recibos.push(...criados);
    lote.criados.push(...criados);
    const e = lote.e;
    refazer();
    lote.e = lista.find(x => x.id === e.id) || e;
    montarItens();
    $('daLoteAviso').textContent = 'Pronto: ' + (criados.length === 1 ? '1 recibo criado' : criados.length + ' recibos criados') + ', total de ' + reais(criados.reduce((s, r) => s + totalDoRecibo(r), 0)) + '. Imprima pra assinar.';
    $('daLoteImprimir').hidden = false;
    $('daLoteImprimir').textContent = lote.criados.length === 1 ? 'Imprimir o recibo' : 'Imprimir os ' + lote.criados.length + ' recibos';
    $('daLoteImprimir').focus();
  });
  $('daLoteImprimir').addEventListener('click', () => { if (lote && lote.criados.length) imprimir(lote.criados, lote.e.cliente); });
  async function imprimir(recs, c) {
    const aviso = $('daLoteErro');
    if (!(await biblioteca('pdf'))) { aviso.textContent = naoVeio('pdf'); return false; }
    const J = window.jspdf.jsPDF;
    const ordem = ordenarRecibos(recs);
    const itens = ordem.map(r => ({ empresa: { nome: c.nome_principal, documento: c.documento, cidade: c.cidade }, funcionario: base.funcs.find(f => f.id === r.funcionario_id) || { nome: r.nome }, recibo: r }));
    const doc = recibosPdf(J, itens, { vias: $('daVias').checked ? 2 : 1 });
    doc.save(ordem.length > 1 ? nomeDoArquivo({ empresa: c.nome_fantasia || c.nome_principal, recibo: { competencia: ordem[0].competencia }, varios: true }) : nomeDoArquivo({ funcionario: ordem[0].nome, recibo: ordem[0] }));
    return true;
  }
  $('lista').addEventListener('click', ev => {
    const bl = ev.target.closest('[data-lote]');
    if (bl) { ev.stopPropagation(); abrirLote(bl.dataset.lote); return; }
    const bi = ev.target.closest('[data-imprimir13]');
    if (bi) {
      ev.stopPropagation();
      const c = base.clientes.find(x => x.id === bi.dataset.imprimir13);
      const recs = base.recibos.filter(r => r.cliente_id === bi.dataset.imprimir13 && ['decimo1', 'decimo2'].includes(r.tipo) && String(r.competencia).slice(0, 4) === String(ano));
      if (c && recs.length) imprimir(recs, c).then(foi => { if (!foi) bi.textContent = 'O gerador de PDF não veio: tente de novo'; });
    }
  }, true);

  ligarLista($('lista'), { abertas, achar: id => lista.find(x => x.id === id), corpo: corpoDecimo });
  $('busca').addEventListener('input', desenhar);
  const trocarAno = n => { ano = n; foco = null; const u = new URL(location.href); u.searchParams.set('ano', String(ano)); history.replaceState(null, '', u); carregar(); };
  $('anoAntes').addEventListener('click', () => trocarAno(ano - 1));
  $('anoDepois').addEventListener('click', () => trocarAno(ano + 1));
  // voltando da Folha pelo "Voltar" do navegador, a tela lê de novo (o recibo ou o funcionário novo)
  window.addEventListener('pageshow', ev => { if (ev.persisted) carregar(); });
  ouvirTentar($('lista'), carregar);
  window.addEventListener('online', () => { if (falhou) carregar(); });
  await carregar();
  const emp = q.get('empresa');
  if (emp) document.querySelector(`.da-emp[data-id="${CSS.escape(emp)}"]`)?.scrollIntoView({ block: 'start' });
}

// ============================================================
// AS FÉRIAS (dp-ferias.html)
// ============================================================
export async function initFerias() {
  const HOJE = hojeLocal();
  const q = new URLSearchParams(location.search);
  const temp = temporadaDoFimDeAno(HOJE);
  montarBase({ titulo: 'Férias', eyebrow: 'Folha de pagamento', aba: 'dp-ferias.html',
    intro: 'As férias de cada empresa: o que o Domínio mostra (as vencidas, as que precisam começar nos próximos 60 dias e as já marcadas), as férias de fim de ano com o check da Agenda e, dos frios (fora do Domínio), o período aquisitivo e o recibo de férias.',
    topo: `<div><span class="da-rot">Fim de ano</span><strong class="da-temporada">${esc(temp.ano + '/' + (temp.ano + 1))}</strong></div>` });
  const mesHoje = HOJE.slice(0, 7), meses = [mesHoje, mudarMes(mesHoje, -1), mudarMes(mesHoje, -2)];
  let base = { clientes: [], naCarteira: new Set(), tarefas: [], dominio: new Map(), prazos: new Map(), funcs: [], recibos: [], rodadas: [] };
  let lista = [], foco = null, falhou = false;
  const abertas = new Set(q.get('empresa') ? [q.get('empresa')] : []);
  const TODOS = [...FOCOS_FERIAS, ...FOCOS_EXTRAS_FERIAS];
  $('prazos').innerHTML = '<b>Pague até 2 dias antes do início</b> (CLT, art. 145) · avise o funcionário com 30 dias (art. 135) · não comece nos 2 dias antes de um feriado ou de uma folga (art. 134, § 3º): com o sábado e o domingo de folga, só de segunda a quarta · as férias têm de caber nos 12 meses depois do período aquisitivo (art. 134): o dia fora dele sai em dobro (art. 137).';

  async function carregar() {
    $('lista').innerHTML = '<div class="da-emps"><div class="da-vazio"><span class="spinner spinner-sm"></span> Carregando as férias…</div></div>';
    const tarefas = () => supabase.from('tarefas').select(COLS_T).eq('setor', 'dp').ilike('titulo', '%rias%');
    const [rCli, rCart, rFim, rAbe, rDom, rPz, rFun, rRec, rRod] = await Promise.all([
      supabase.todosClientes('id, nome_principal, nome_fantasia, documento, cidade, uf, status'),
      supabase.from('carteira_info').select('cliente_id, entrada, saida'),
      supabase.todasLinhas(() => tarefas().gte('prazo', temp.de).lte('prazo', temp.ate).order('id')),
      supabase.todasLinhas(() => tarefas().neq('status', 'concluida').order('id')),
      supabase.todasLinhas(() => supabase.from('dominio_mensal').select('codigo, cliente_id, competencia, funcionarios_ativos, ferias').in('competencia', meses).order('codigo').order('competencia')),
      supabase.from('dominio_dp_prazos').select('codigo, bloco, cliente_id, ferias_vencem_60, ferias_vencem_30, ferias_vencidas, ferias_marcadas_60, ferias_proximo_limite, dados_ate, atualizado_em').eq('bloco', 'ferias'),
      supabase.from('folha_funcionarios').select(COLS_F),
      supabase.from('folha_recibos').select(COLS_R).eq('tipo', 'ferias'),
      supabase.from('dominio_rodadas').select('id, inicio, fim, dados_ate').order('inicio', { ascending: false }).limit(1),
    ]);
    // sem a carteira ou as tarefas abertas de férias, empresas sumiam da lista, caladas
    const erro = (rFim && rFim.error) || (rCli && rCli.error) || (rCart && rCart.error) || (rAbe && rAbe.error);
    if (erro) { falhou = true; mostrarFalha('as férias'); return; }
    falhou = false;
    const porId = new Map();
    [...(rFim.data || []), ...((rAbe && !rAbe.error && rAbe.data) || [])].forEach(t => porId.set(t.id, t));
    base = {
      clientes: rCli.data || [],
      naCarteira: new Set(((rCart && rCart.data) || []).filter(c => c.cliente_id && c.entrada && (!c.saida || String(c.saida).slice(0, 10) > HOJE)).map(c => c.cliente_id)),
      tarefas: [...porId.values()],
      dominio: dominioPorCliente((rDom && !rDom.error && rDom.data) || [], ['funcionarios_ativos', 'ferias']),
      prazos: prazosDeFerias((rPz && !rPz.error && rPz.data) || []),
      funcs: (rFun && !rFun.error && rFun.data) || [], recibos: (rRec && !rRec.error && rRec.data) || [],
      rodadas: (rRod && !rRod.error && rRod.data) || [], erroDominio: !!((rDom && rDom.error) || (rPz && rPz.error)), erroFrios: !!((rFun && rFun.error) || (rRec && rRec.error)),
    };
    lista = empresasDeFerias({ ...base, hoje: HOJE, meses });
    if (!foco) foco = q.get('empresa') && lista.some(e => e.id === q.get('empresa')) ? 'todas' : focoInicial(lista, TODOS, ['calcular', 'confirmar', 'vencidas', 'conceder']);
    const lei = textoDaLeitura(base.rodadas, HOJE, base.erroDominio ? 'Não consegui ler os prazos do Domínio: a lista sai sem eles.' : 'Os prazos são a foto do dia do Domínio: as férias programadas lá até o limite saem do aviso na leitura seguinte.');
    $('leitura').textContent = lei.texto + (base.erroFrios ? ' Não consegui ler os frios: a lista sai sem eles.' : '');
    $('leitura').classList.toggle('da-warn', !!lei.aviso || base.erroDominio || base.erroFrios);
    desenhar();
  }
  function trocarFoco(id) { foco = id; desenhar(); }
  function desenhar() {
    if (falhou) return;   // o aviso fica até a leitura dar certo
    montarGuia(guiaDeFerias(lista, { hoje: HOJE }), trocarFoco);
    montarFocos({ lista, focos: FOCOS_FERIAS, extras: FOCOS_EXTRAS_FERIAS, foco, aoTrocar: trocarFoco });
    const vis = filtrarEmpresas(lista, foco, $('busca').value, TODOS);
    const vazio = $('busca').value.trim() ? 'Nada com essa busca.' : foco === 'calcular' ? 'Nenhuma empresa com as férias de fim de ano a calcular.'
      : foco === 'confirmar' ? 'Nenhuma empresa com as férias de fim de ano a confirmar.' : foco === 'vencidas' ? 'Nenhuma empresa com férias vencidas no Domínio.'
      : foco === 'conceder' ? 'Nenhuma empresa com férias pra conceder nos próximos 60 dias.' : 'Nenhuma empresa aqui.';
    montarLista($('lista'), { lista: vis, abertas, vazio,
      cabecalho: ['Empresa', 'Funcionários', 'Vencidas', 'A conceder (60 dias)', 'Fim de ano', ''],
      cols: 'minmax(0,1fr) 110px 100px 170px 180px 110px',
      nomeInfo: docInfo,
      tags: e => [
        e.fimDeAno && e.fimDeAno.atraso === 'atrasado' ? tag('pagamento das férias vencido', 'da-t-err') : '',
        e.fimDeAno && e.fimDeAno.atraso === 'hoje' ? tag('pagar as férias hoje', 'da-t-warn') : '',
        e.fimDeAno && e.fimDeAno.semConcluir ? tag('tudo marcado: falta concluir na Agenda', 'da-t-ok') : '',
        e.frios.length ? tag(e.frios.length + (e.frios.length === 1 ? ' frio' : ' frios') + (e.friosAConceder ? ', ' + e.friosAConceder + ' com férias a conceder' : ''), e.friosAConceder ? 'da-t-warn' : '') : '',
        e.outras.length ? tag(e.outras.length + (e.outras.length === 1 ? ' outra tarefa de férias' : ' outras tarefas de férias')) : '',
      ],
      celulas: e => {
        const p = e.prazos, lido = (base.dominio.get(e.id) || new Map()).size > 0 || !!p;
        const venc = !lido ? '<span class="da-nada">—</span>' : p && p.vencidas ? `<span class="da-num da-falta">${p.vencidas}</span>` : '<span class="da-num">0</span>';
        const conc = !lido ? '<span class="da-nada">—</span>' : p && p.v60 ? `<span class="da-num">${p.v60}</span>${p.v30 ? ` <span class="da-falta">(${p.v30} em 30)</span>` : ''}`
          + (p.limite ? `<small class="${p.limite < HOJE ? 'da-err' : p.v30 ? 'da-warn' : ''}">${p.limite < HOJE ? 'a 1ª já com dias em dobro' : 'a 1ª até ' + esc(fmtDia(p.limite))}</small>` : '') + (p.marcadas ? `<small>${p.marcadas === 1 ? '1 já marcada' : p.marcadas + ' já marcadas'}</small>` : '') : '<span class="da-num">0</span>';
        const f = e.fimDeAno;
        const fim = !f ? '<span class="da-nada">—</span>' : f.estado === 'feita' ? '<span class="da-feito">✓ feita</span>' + (f.concluidaEm ? `<small>concluída em ${esc(fmtDiaCurto(f.concluidaEm))}</small>` : '')
          : `<span class="da-falta">${esc(ESTADO_FIM_DE_ANO[f.estado])}</span>` + (f.pagarAte ? `<small class="${f.atraso === 'atrasado' ? 'da-err' : f.atraso ? 'da-warn' : ''}">começa ${esc(fmtDiaCurto(f.inicio))}, pagar até ${esc(fmtDiaCurto(f.pagarAte))} (${esc(quandoTexto(HOJE, f.pagarAte))})</small>` : '');
        return [
          `<div class="da-cel" data-col="Funcionários">${e.funcionarios != null ? `<span class="da-num">${e.funcionarios}</span>` : '<span class="da-nada">—</span>'}</div>`,
          `<div class="da-cel" data-col="Vencidas">${venc}</div>`,
          `<div class="da-cel" data-col="A conceder (60 dias)">${conc}</div>`,
          `<div class="da-cel" data-col="Fim de ano">${fim}</div>`,
        ];
      },
      link: e => (e.fimDeAno ? { href: linkDaTarefa(e.fimDeAno.tarefa.id), texto: 'Abrir a tarefa' } : e.outras[0] ? { href: linkDaTarefa(e.outras[0].id), texto: 'Abrir a tarefa' } : null),
      corpo: corpoFerias });
  }
  function corpoFerias(e) {
    const partes = [];
    if (e.semEmpresa) partes.push('<div class="da-bloco"><p class="da-warn">A tarefa está sem a empresa: abra na Agenda e vincule a empresa.</p></div>');
    if (e.fimDeAno) {
      const f = e.fimDeAno;
      partes.push(blocoDaTarefa(f.tarefa, 'As férias de fim de ano'));
      if (f.pagarAte && f.estado !== 'feita') partes.push(`<div class="da-bloco"><p class="${f.atraso === 'atrasado' ? 'da-warn' : ''}">De ${esc(fmtDia(f.inicio))} a ${esc(fmtDia(f.fim))}: o pagamento é até <b>${esc(fmtDia(f.pagarAte))}</b> (${esc(diaDaSemana(f.pagarAte))}, ${esc(quandoTexto(HOJE, f.pagarAte))}), 2 dias antes do início, no dia útil.</p></div>`);
    } else if (!e.semEmpresa) partes.push(`<div class="da-bloco"><h3>As férias de fim de ano</h3><p class="da-muted">Sem a tarefa das férias de fim de ano ${temp.ano}/${temp.ano + 1} nesta empresa.</p></div>`);
    if (e.outras.length) partes.push(`<div class="da-bloco"><h3>Outras tarefas de férias</h3>${e.outras.map(t => `<p>${esc(t.titulo)} <span class="da-nada">· ${esc([t.prazo ? 'prazo ' + fmtDia(t.prazo) : '', t.responsavel || ''].filter(Boolean).join(' · '))}</span> <a href="${esc(linkDaTarefa(t.id))}">Abrir</a></p>`).join('')}</div>`);
    if (!e.semEmpresa) {
      const txt = textosDosPrazos(e.prazos, HOJE);
      const lido = (base.dominio.get(e.id) || new Map()).size > 0 || !!e.prazos;
      const folha = e.naFolha.filter(x => x.ferias > 0);
      partes.push(`<div class="da-bloco"><h3>No Domínio</h3>${!lido ? '<p class="da-muted">O Domínio não tem esta empresa ligada ao cadastro (ou a ponte ainda não leu).</p>'
        : (txt.length ? txt.map(t => `<p class="${t.aviso ? 'da-warn' : ''}">${esc(t.texto)}</p>`).join('') : '<p>Sem férias vencidas nem pra conceder nos próximos 60 dias.</p>')
        + `<p class="da-muted">${folha.length ? 'Férias na folha: ' + esc(folha.map(x => competenciaTexto(x.comp).toLowerCase() + ' ' + brl(x.ferias)).join('; ')) + '.' : 'Sem férias calculadas na folha de ' + esc(meses.map(m => competenciaTexto(m).split(' ')[0].toLowerCase()).reverse().join(', ')) + '.'}`
        + (e.prazos && e.prazos.dadosAte ? ' Prazos lidos em ' + esc(fmtDia(e.prazos.dadosAte)) + '.' : '') + '</p>'}</div>`);
      partes.push(blocoDosFriosFerias(e));
    }
    return partes.join('');
  }
  function blocoDosFriosFerias(e) {
    const c = e.cliente, volta = 'dp-ferias.html';
    if (!c) return '';
    const cad = linkDaFolha({ cliente: c && c.id, competencia: mesHoje, novo: 'funcionario', volta });
    if (!e.frios.length) return `<div class="da-bloco"><h3>Os frios</h3><p class="da-muted">Nenhum funcionário fora do Domínio trabalhando nesta empresa.${c ? ` <a href="${esc(cad)}">Cadastrar um na Folha de pagamento</a>` : ''}</p></div>`;
    const linhas = e.frios.map(x => {
      const f = x.f;
      const atual = x.inicio ? `desde ${esc(fmtDia(x.inicio))}: ${x.meses}/12${x.umAnoEm ? `<small>um ano de casa em ${esc(fmtDia(x.umAnoEm))}</small>` : ''}` : x.semAdmissao ? '<small class="da-warn">sem a admissão no cadastro</small>' : '—';
      const a = x.anterior;
      const ant = !a ? '<span class="da-nada">—</span>'
        : `${esc(fmtDia(a.de))} a ${esc(fmtDia(a.ate))}` + (a.situacao === 'concedidas' ? `<small>concedidas: recibo de ${esc(fmtDia(a.recibo.periodo_de))}</small>`
          : a.situacao === 'dobro' ? `<small class="da-err">a conceder: começando agora, os dias depois de ${esc(fmtDia(a.concessivoAte))} (o fim do período concessivo) saem em dobro</small>`
          : `<small class="da-warn">a conceder: as férias têm de começar até ${esc(fmtDia(a.limite))} (o período concessivo vai até ${esc(fmtDia(a.concessivoAte))})</small>`);
      const ult = x.ultimo ? `${x.ultimo.periodo_de ? esc(fmtDia(x.ultimo.periodo_de)) + (x.ultimo.periodo_ate ? ' a ' + esc(fmtDia(x.ultimo.periodo_ate)) : '') : esc(competenciaTexto(x.ultimo.competencia))}<small>${esc(brl(x.ultimo.total))} · <a href="${esc(linkDaFolha({ cliente: f.cliente_id, competencia: x.ultimo.competencia, recibo: x.ultimo.id, volta }))}">Abrir</a></small>` : '<span class="da-nada">nenhum</span>';
      return `<tr><td>${esc(f.nome)}${f.funcao ? `<small>${esc(f.funcao)}</small>` : ''}</td><td class="da-nw">${f.admissao ? esc(fmtDia(f.admissao)) : '—'}</td><td>${atual}</td><td>${ant}</td><td>${ult}</td>
        <td><a href="${esc(linkDaFolha({ cliente: f.cliente_id, competencia: mesHoje, novo: 'ferias', funcionario: f.id, volta }))}">Recibo de férias</a></td></tr>`;
    }).join('');
    return `<div class="da-bloco"><h3>Os frios (fora do Domínio)</h3>
      <div class="da-acoes"><a class="btn btn-ghost btn-sm" href="${esc(cad)}">+ Funcionário</a><a class="btn btn-ghost btn-sm" href="${esc(linkDaFolha({ cliente: c.id, competencia: mesHoje, volta }))}">Abrir na Folha de pagamento</a></div>
      <div class="da-tab"><table class="da"><thead><tr><th>Funcionário</th><th>Admissão (cadastro)</th><th>Período aquisitivo em curso</th><th>Período anterior</th><th>Último recibo de férias</th><th></th></tr></thead><tbody>${linhas}</tbody></table></div>
      <p class="da-dica">Os períodos saem pela admissão do cadastro da Folha, que pode ser o dia em que o funcionário entrou no sistema, não o do começo do trabalho: confira. As férias pagas por recibo de fora do sistema (antes da Folha de pagamento, de novembro de 2026) não aparecem aqui. O recibo de férias abre na Folha de pagamento, com o funcionário, pra pôr o período e os dias.</p></div>`;
  }

  ligarLista($('lista'), { abertas, achar: id => lista.find(x => x.id === id), corpo: corpoFerias });
  $('busca').addEventListener('input', desenhar);
  window.addEventListener('pageshow', ev => { if (ev.persisted) carregar(); });
  ouvirTentar($('lista'), carregar);
  window.addEventListener('online', () => { if (falhou) carregar(); });
  await carregar();
  const emp = q.get('empresa');
  if (emp) document.querySelector(`.da-emp[data-id="${CSS.escape(emp)}"]`)?.scrollIntoView({ block: 'start' });
}
