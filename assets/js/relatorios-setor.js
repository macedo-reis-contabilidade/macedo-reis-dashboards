// =====================================================================
// MACEDO & REIS — Relatório de tarefas por setor
// Um módulo só pra todos os setores — decisão do Samuel (29/09/2026): "os setores seguem a mesma lógica".
// Nasceu das 7 cópias de *-relatorios.html, que mudavam só o texto do setor; cada setor tem agora uma
// página curtinha que chama initRelatoriosSetor({ setor, nomeSetor, hub, rotuloVazio }).
//
// Lista o que o setor executou (tabela tarefas), com filtro de busca, competência e situação,
// e um cabeçalho que só aparece na impressão ("Emitir PDF" = imprimir a página).
// =====================================================================
import { supabase, getCurrentUser, signOut } from './supabase.js';
import { formatDate, hojeLocal } from './utils.js';
import { avisoDaLeitura, ouvirTentar } from './leitura-falha.js';
import { quemFez } from './nome-da-conta.js';

const CSS = `
    .fa-focus { display:grid; grid-template-columns:repeat(4,1fr); gap:12px; margin-bottom:22px; }
    .fa-focus-card { background:var(--fill-1); border:1px solid var(--line); border-radius:14px; padding:14px 16px; display:flex; flex-direction:column; gap:4px; }
    .fc-num { font-size:24px; font-weight:700; color:var(--text); line-height:1; }
    .fc-lbl { font-size:12px; color:var(--text-muted); }
    .fc-ok .fc-num { color:var(--ok); }
    .fc-pend .fc-num { color:var(--warn); }
    .fc-danger .fc-num { color:var(--err); }

    .fa-sel { max-width:220px; }
    .toolbar-filters { display:flex; flex-wrap:wrap; gap:12px; align-items:center; flex:1 1 auto; }
    .toolbar-filters .input-search { flex:1 1 220px; min-width:180px; max-width:320px; }

    .sit { display:inline-block; padding:3px 10px; border-radius:999px; font-size:12px; font-weight:600; white-space:nowrap; }
    .sit-concluida { background:rgba(63,176,122,.15); color:var(--ok); }
    .sit-pendente { background:var(--line); color:var(--brand-pale); }
    .sit-atrasada { background:rgba(224,108,108,.15); color:var(--err); }

    @media (max-width:720px){ .fa-focus { grid-template-columns:repeat(2,1fr); } }

    .print-only { display:none; }
    @media print {
      .topbar, .fa-subnav, .toolbar, .page-header, .btn { display:none !important; }
      body, .app-shell, .content { background:#fff !important; color:#000 !important; }
      .print-only { display:block !important; margin-bottom:16px; }
      .print-logo { font-size:13px; font-weight:700; color:#000; letter-spacing:.02em; }
      .print-title { font-size:22px; font-weight:700; margin:2px 0 6px; color:#000; }
      .print-filtros { font-size:13px; color:#222; }
      .print-data { font-size:11px; color:#666; margin-top:2px; }
      .fa-focus { display:grid !important; grid-template-columns:repeat(4,1fr) !important; gap:10px; margin-bottom:16px; }
      .fa-focus-card { background:#f5f5f5 !important; border:1px solid #ccc !important; }
      .fc-num { color:#000 !important; }
      .fc-lbl { color:#333 !important; }
      .fc-ok .fc-num { color:#1a7a47 !important; }
      .fc-pend .fc-num { color:#8a6d10 !important; }
      .fc-danger .fc-num { color:#b03a3a !important; }
      .table-wrap { background:#fff !important; border:none !important; box-shadow:none !important; }
      .table, .table th, .table td { color:#000 !important; }
      .table th, .table td { border-bottom:1px solid #bbb !important; padding:6px 8px !important; }
      .table thead th { border-bottom:2px solid #000 !important; }
      .sit { background:#fff !important; border:1px solid #999; }
      .sit-concluida { color:#1a7a47 !important; border-color:#1a7a47 !important; }
      .sit-pendente { color:#333 !important; }
      .sit-atrasada { color:#b03a3a !important; border-color:#b03a3a !important; }
      .empty-state { color:#000 !important; }
      @page { margin:1.4cm; }
    }
`;

const SIT_LABELS = { concluida: 'Concluída', pendente: 'Pendente', atrasada: 'Atrasada' };

export function initRelatoriosSetor(cfg) {
  const C = { raiz: 'relRaiz', ...cfg };
  // rotuloVazio é só o nome do setor como ele aparece no meio da frase ("no fiscal", "do fiscal"):
  // 'comercial', 'contábil', 'DP', 'financeiro', 'fiscal', 'IRPF', 'societário'.
  if (!C.setor || !C.nomeSetor || !C.hub || !C.rotuloVazio) throw new Error('initRelatoriosSetor: informe setor, nomeSetor, hub e rotuloVazio');
  const SETOR = C.setor;
  const VAZIO = C.rotuloVazio;
  const TITULO_IMPRESSAO = C.tituloImpressao || C.nomeSetor;
  const HOJE = hojeLocal();   // dia no fuso local (toISOString é UTC)
  const esc = t => String(t == null ? '' : t).replace(/[&<>"]/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]));

  // ---------- estrutura da tela ----------
  if (!document.getElementById('relCss')) {
    const st = document.createElement('style'); st.id = 'relCss'; st.textContent = CSS; document.head.appendChild(st);
  }
  document.getElementById(C.raiz).innerHTML = `
      <div id="printHeader" class="print-only">
        <div class="print-logo">MACEDO &amp; REIS CONTABILIDADE — CRC/RS 006418/O</div>
        <div class="print-title">Relatório — ${esc(TITULO_IMPRESSAO)}</div>
        <div class="print-filtros" id="printFiltros"></div>
        <div class="print-data" id="printData"></div>
      </div>
      <div class="page-header">
        <div class="breadcrumb">
          <a href="index.html">Painel central</a>
          <span class="breadcrumb-sep">/</span>
          <a href="${esc(C.hub)}">${esc(C.nomeSetor)}</a>
          <span class="breadcrumb-sep">/</span>
          <span>Relatórios</span>
        </div>
        <div class="eyebrow">Controle de tarefas</div>
        <h1>${esc(C.nomeSetor)}</h1>
        <p>Relatório do que o setor executou. Filtre por competência, situação ou empresa.</p>
      </div>

      <div class="fa-focus">
        <div class="fa-focus-card"><span class="fc-num" id="statTotal">—</span><span class="fc-lbl">No filtro</span></div>
        <div class="fa-focus-card fc-ok"><span class="fc-num" id="statOk">—</span><span class="fc-lbl">Concluídas</span></div>
        <div class="fa-focus-card fc-pend"><span class="fc-num" id="statPend">—</span><span class="fc-lbl">Pendentes</span></div>
        <div class="fa-focus-card fc-danger"><span class="fc-num" id="statAtr">—</span><span class="fc-lbl">Atrasadas</span></div>
      </div>

      <div class="toolbar">
        <div class="toolbar-filters">
          <input type="text" id="searchInput" class="input input-search" placeholder="Buscar por empresa ou tarefa…">
          <select id="filterCompetencia" class="select fa-sel"><option value="">Todas as competências</option></select>
          <select id="filterSituacao" class="select fa-sel">
            <option value="">Todas as situações</option>
            <option value="concluida">Concluída</option>
            <option value="pendente">Pendente</option>
            <option value="atrasada">Atrasada</option>
          </select>
        </div>
        <div style="display:flex; gap:8px;">
          <button class="btn btn-ghost" id="btnLimpar">Limpar filtros</button>
          <button class="btn btn-primary" id="btnPDF">Emitir PDF</button>
        </div>
      </div>

      <div id="relFalha"></div>
      <div class="table-wrap">
        <table class="table">
          <thead>
            <tr>
              <th>Empresa</th>
              <th>Tarefa</th>
              <th>Competência</th>
              <th>Prazo</th>
              <th>Situação</th>
              <th>Concluída em</th>
              <th>Por quem</th>
            </tr>
          </thead>
          <tbody id="tbody">
            <tr class="loading-row"><td colspan="7"><span class="spinner"></span>Carregando…</td></tr>
          </tbody>
        </table>
      </div>`;

  const tbody = document.getElementById('tbody');
  const searchInput = document.getElementById('searchInput');
  const filterCompetencia = document.getElementById('filterCompetencia');
  const filterSituacao = document.getElementById('filterSituacao');

  let all = [];

  (async () => {
    const user = await getCurrentUser();
    if (user) {
      const n = user.user_metadata?.full_name || user.email?.split('@')[0] || 'Usuário';
      document.getElementById('userName').textContent = n;
      document.getElementById('userAvatar').textContent = n.charAt(0).toUpperCase();
    }
  })();
  document.getElementById('btnLogout').addEventListener('click', signOut);

  function compLabel(c){ if(!c) return '—'; const m = String(c).match(/^(\d{4})-(\d{2})/); return m ? `${m[2]}/${m[1]}` : c; }
  function situacao(t){
    if (t.concluida_em) return 'concluida';
    if (t.prazo && t.prazo < HOJE) return 'atrasada';
    return 'pendente';
  }

  // Todas as tarefas do setor, em lotes de mil (19/12/2026: a consulta de uma vez parava nas mil mais recentes pelo prazo, e
  // o relatório do Fiscal, com quase 3 mil, ficava sem as competências mais antigas e com os números errados). A leitura que
  // falha não vira "Nada registrado ainda" (a regra 2f): o aviso com o "Tentar de novo" e os números com o traço.
  let lidas = false;
  const relFalha = document.getElementById('relFalha');
  ouvirTentar(relFalha, () => load());
  window.addEventListener('online', () => { if (relFalha.innerHTML) load(); });
  async function load() {
    const { data, error } = await supabase.todasLinhas(() => supabase
      .from('tarefas')
      .select('id, titulo, competencia, prazo, concluida_em, concluida_por, cliente_id, clientes(nome_principal)')
      .eq('setor', SETOR)
      .order('prazo', { ascending: false, nullsFirst: false })
      .order('id'));

    if (error) {
      console.error(error);
      relFalha.innerHTML = avisoDaLeitura('as tarefas do setor', !lidas);
      if (!lidas) tbody.innerHTML = '';
      return;
    }
    relFalha.innerHTML = '';
    lidas = true;
    all = data || [];
    const comps = [...new Set(all.map(t => t.competencia).filter(Boolean))].sort().reverse();
    const atual = filterCompetencia.value;
    filterCompetencia.querySelectorAll('option[value]:not([value=""])').forEach(o => o.remove());
    comps.forEach(c => { const o = document.createElement('option'); o.value = c; o.textContent = compLabel(c); filterCompetencia.appendChild(o); });
    if (atual && comps.includes(atual)) filterCompetencia.value = atual;
    render();
  }

  function render() {
    if (!lidas) return;   // sem a leitura, o aviso fica no lugar
    const busca = searchInput.value.toLowerCase().trim();
    const comp = filterCompetencia.value;
    const sit = filterSituacao.value;

    const filtered = all.filter(t => {
      if (comp && t.competencia !== comp) return false;
      if (sit && situacao(t) !== sit) return false;
      if (busca) {
        const hay = `${t.clientes?.nome_principal || ''} ${t.titulo || ''}`.toLowerCase();
        if (!hay.includes(busca)) return false;
      }
      return true;
    });

    document.getElementById('statTotal').textContent = filtered.length;
    document.getElementById('statOk').textContent = filtered.filter(t => situacao(t) === 'concluida').length;
    document.getElementById('statPend').textContent = filtered.filter(t => situacao(t) === 'pendente').length;
    document.getElementById('statAtr').textContent = filtered.filter(t => situacao(t) === 'atrasada').length;

    if (filtered.length === 0) {
      tbody.innerHTML = `<tr><td colspan="7"><div class="empty-state"><h3>${all.length === 0 ? 'Nada registrado ainda no ' + VAZIO : 'Nenhum resultado'}</h3><p>${all.length === 0 ? 'Conforme as tarefas do ' + VAZIO + ' forem concluídas, aparecem aqui.' : 'Tente ajustar os filtros.'}</p></div></td></tr>`;
      return;
    }

    tbody.innerHTML = filtered.map(t => {
      const s = situacao(t);
      return `<tr>
          <td data-label="Empresa">${esc(t.clientes?.nome_principal || '—')}</td>
          <td data-label="Tarefa">${esc(t.titulo || '—')}</td>
          <td data-label="Competência">${esc(compLabel(t.competencia))}</td>
          <td data-label="Prazo">${t.prazo ? formatDate(t.prazo) : '—'}</td>
          <td data-label="Situação"><span class="sit sit-${s}">${SIT_LABELS[s]}</span></td>
          <td data-label="Concluída em">${t.concluida_em ? formatDate(t.concluida_em) : '—'}</td>
          <td data-label="Por quem">${esc(quemFez(t.concluida_por) || '—')}</td>
        </tr>`;
    }).join('');
  }

  searchInput.addEventListener('input', render);
  filterCompetencia.addEventListener('change', render);
  filterSituacao.addEventListener('change', render);
  document.getElementById('btnLimpar').addEventListener('click', () => {
    searchInput.value = ''; filterCompetencia.value = ''; filterSituacao.value = '';
    render();
  });

  document.getElementById('btnPDF').addEventListener('click', () => {
    const partes = [];
    if (searchInput.value.trim()) partes.push(`Empresa/tarefa: "${searchInput.value.trim()}"`);
    if (filterCompetencia.value) partes.push(`Competência: ${compLabel(filterCompetencia.value)}`);
    if (filterSituacao.value) partes.push(`Situação: ${SIT_LABELS[filterSituacao.value]}`);
    document.getElementById('printFiltros').textContent = partes.length ? 'Filtros aplicados — ' + partes.join('  •  ') : 'Sem filtros — todas as tarefas do setor';
    const agora = new Date();
    document.getElementById('printData').textContent = 'Emitido em ' + agora.toLocaleDateString('pt-BR') + ' às ' + agora.toLocaleTimeString('pt-BR', { hour:'2-digit', minute:'2-digit' });
    window.print();
  });

  load();
}
