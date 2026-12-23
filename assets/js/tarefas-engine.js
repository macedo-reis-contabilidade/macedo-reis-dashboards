// ============================================================
// MACEDO & REIS — Engine única de Tarefas + Rotinas por setor
// Uma casca por setor chama initTarefas(config); tudo o que a
// financeiro-tarefas.html fazia (grupos por tipo, faixa de foco,
// detalhe com linha do tempo, geração do mês) vive aqui — mais
// as rotinas leves (ciclo por periodicidade, dia útil, adiar),
// transplantadas de financeiro-rotinas.html e da agenda.
// Rotina NÃO gera tarefa nem histórico (decisão do Samuel).
// ============================================================

import { supabase, getCurrentUser, signOut } from './supabase.js';
import { perguntar } from './dialogos.js';   // as perguntas e os avisos com a cara do sistema (23/12/2026)
import { formatDate } from './utils.js';
import { abrirNovaTarefa, FATURAVEL_SEM_EMPRESA } from './nova-tarefa.js';
// aqui o editor não troca a empresa: ela se escolhe no editor da tarefa na Agenda
const FATURAVEL_SEM_EMPRESA_AQUI = FATURAVEL_SEM_EMPRESA + ' A empresa se escolhe no editor da tarefa, na Agenda.';
import { rotinaDeHoje, rotinaFeita, rotinaParouEm, diaDaRotina, diaDoAdiamento, adiadaPraEste, avisoDoAdiamento } from './rotinas-dia.js';
import { avisarDependentes } from './tarefas-acoes.js';
import { montarChecklist, rotuloDoProgresso } from './checklist.js';
import { EQUIPE as EQUIPE_ATUAL, saiuDaEquipe } from './equipe.js';
import { corDaPessoa, inicialDaPessoa } from './cores-pessoas.js';   // cada pessoa com a sua cor (13/11/2026)
import { linkDaRotina, linkDeFora, linkParaGravar } from './rotina-link.js';   // a tela da rotina (01/12/2026)
import { pintarAndamento } from './andamento.js';   // o andamento da tarefa: quem fez, o link do Drive e a leitura que falha
import { quemFez } from './nome-da-conta.js';
import { avisoDaLeitura, ouvirTentar, semRejeitar } from './leitura-falha.js';   // a leitura que falha (19/12/2026, a regra 2f)
import { erroEmPortugues } from './erro-banco.js';   // o erro do banco em português (20/12/2026)
import { htmlDoVazio, vazioDasTarefas, periodosDepois } from './vazio.js';   // a lista vazia diz o porquê e o que fazer (20/12/2026)
import { montarFalarNoChat } from './chat-links.js';   // falar da tarefa no chat, com ela junto (20/12/2026)
import { atalhosDaTarefa, atalhosEmComum, semOsComuns, htmlDosAtalhos } from './atalhos-tarefa.js';   // as telas de que a tarefa fala, a um clique (21/12/2026)
import { carregarTransicoes, empresaNaTela, nomeNaTela, comATransicao } from './empresa-da-tarefa.js';   // a empresa da tarefa de transição (22/12/2026)

const CSS = `
  /* o visual da Agenda nova (24/11/2026): as listas em pílulas, os grupos em cartão, o progresso em champanhe e as
     etiquetas suaves. A lógica da tela é a mesma */
  :root { --te-tinta:12%; --te-hover:color-mix(in srgb, var(--surface-2) 70%, var(--surface)); }
  :root[data-theme="light"] { --te-tinta:8%; }
  .fa-focus { display:flex; flex-wrap:wrap; gap:6px; margin-bottom:22px; }
  .fa-focus-card { display:inline-flex; align-items:center; gap:6px; height:34px; padding:0 14px; border-radius:999px; border:1px solid var(--line); background:var(--fill-1); color:var(--text-muted); font:inherit; font-size:13px; font-weight:600; cursor:pointer; white-space:nowrap; text-align:left; transition:background .15s, border-color .15s, color .15s; }
  .fa-focus-card:hover { border-color:var(--line-strong); color:var(--text); }
  .fa-focus-card.is-active { background:color-mix(in srgb, var(--brand-primary) 18%, var(--surface)); border-color:var(--brand-primary); color:var(--text); }
  .fa-focus-card:focus-visible { outline:2px solid var(--brand-light); outline-offset:2px; }
  .fc-num { font-size:14px; font-weight:800; color:var(--text); line-height:1; font-variant-numeric:tabular-nums; }
  .fc-lbl { font-size:13px; }
  .fa-focus-card.fc-danger.tem .fc-num { color:var(--err); }

  .fa-sel { max-width:200px; }
  .fa-toolbar-actions { display:flex; gap:10px; align-items:center; flex-wrap:wrap; }

  .fa-grupo { background:var(--surface); border:1px solid var(--line); border-radius:16px; margin-bottom:10px; overflow:hidden; }
  .fa-grupo-head { display:flex; align-items:center; gap:12px; min-height:58px; padding:10px 18px; cursor:pointer; list-style:none; user-select:none; transition:background .15s; }
  .fa-grupo-head:hover { background:var(--te-hover); }
  .fa-grupo-head::-webkit-details-marker { display:none; }
  .fa-grupo-head:focus-visible { outline:2px solid var(--brand-light); outline-offset:-2px; border-radius:16px; }
  .fa-grupo-chev { color:var(--text-muted); transition:transform .2s; flex:none; }
  .fa-grupo[open] .fa-grupo-chev { transform:rotate(90deg); }
  .fa-grupo-nome { font-weight:600; color:var(--text); font-size:15px; line-height:1.35; }
  .fa-grupo-meta { color:var(--text-muted); font-size:13px; flex:1; }
  .fa-grupo-prog { display:inline-flex; align-items:center; gap:10px; flex:none; font-size:12.5px; font-weight:700; color:var(--text-2); font-variant-numeric:tabular-nums; white-space:nowrap; }
  .fa-grupo-prog.ok { color:var(--ok); }
  .te-segs { display:inline-flex; gap:3px; }
  .te-segs i { display:block; width:14px; height:6px; border-radius:3px; background:var(--fill-3); }
  .te-segs i.on { background:var(--sol-forte); }
  .te-minibar { display:inline-block; width:72px; height:6px; border-radius:6px; background:var(--fill-3); overflow:hidden; }
  .te-minibar i { display:block; height:100%; border-radius:6px; background:var(--sol-forte); }
  .fa-grupo-body { border-top:1px solid var(--line); padding:0; }
  .fa-grupo-body .table { margin:0; }
  .fa-grupo-body .table td { padding:12px 16px; border-bottom-color:var(--line); vertical-align:middle; }
  /* as telas de que a tarefa fala (21/12/2026): as do grupo inteiro numa faixa em cima da tabela, alinhada com as empresas;
     as de cada tarefa, na linha, depois da empresa */
  .te-ir-grupo { display:flex; align-items:center; padding:8px 16px 8px 50px; background:var(--surface-2); border-bottom:1px solid var(--line); }
  .te-ir { display:inline-block; margin-left:2px; }
  @media (max-width:768px) { .te-ir-grupo { padding-left:42px; } }
  @media (max-width:640px) { .fa-grupo-head { flex-wrap:wrap; row-gap:4px; padding:10px 14px; } .fa-grupo-meta { order:3; flex-basis:100%; padding-left:26px; } }

  .fa-atrasada { color:var(--err); font-weight:600; }
  .fa-row-done { opacity:.5; }
  /* seleção em lote dentro do grupo (.fa-chk — .fa-sel já é a classe dos selects de filtro) */
  .fa-chk-td { width:34px; padding-right:0 !important; }
  .fa-chk { width:16px; height:16px; accent-color:var(--brand-primary); cursor:pointer; vertical-align:middle; margin:0; }
  .fa-chk-head { margin-right:2px; }
  .fa-lote { display:flex; align-items:center; gap:12px; flex-wrap:wrap; padding:10px 14px; margin:10px 12px 4px; background:rgba(91,130,166,.10); border:1px solid rgba(91,130,166,.3); border-radius:10px; font-size:13px; color:var(--brand-pale); }
  .fa-lote[hidden] { display:none; } /* [hidden] perde do display:flex — mesmo pitfall do .btn[hidden] na ficha */
  .fa-lote.is-rodando ~ table tr.fa-row-proc { pointer-events:none; }
  /* no celular (24/11/2026): cada tarefa em duas linhas — a caixa, a empresa e a situação em cima; quem e o prazo embaixo —
     no lugar do cartão de rótulos da tabela; e a busca e os filtros com a largura toda */
  @media (max-width:768px){
    .fa-grupo-body .table tbody tr.fa-row-proc { display:grid; grid-template-columns:auto minmax(0,1fr) auto; grid-template-areas:"chk cli st" "chk resp prazo"; align-items:center; column-gap:12px; row-gap:6px; padding:12px 14px; border-bottom:1px solid var(--line); }
    .fa-grupo-body .table tbody tr.fa-row-proc:last-child { border-bottom:none; }
    .fa-grupo-body .table tbody tr.fa-row-proc > td { display:block; min-width:0; padding:0; border:none; }
    .fa-grupo-body .table tbody tr.fa-row-proc > td::before { content:none; display:none; }
    .fa-grupo-body .table tbody tr.fa-row-proc > td.fa-chk-td { grid-area:chk; display:flex; width:auto; }
    .fa-grupo-body .table tbody tr.fa-row-proc > td.fa-chk-td:not(:has(input)) { display:none; }
    .fa-grupo-body .table tbody tr.fa-row-proc > td.te-c-cli { grid-area:cli; font-weight:600; color:var(--text); overflow-wrap:anywhere; }
    .fa-grupo-body .table tbody tr.fa-row-proc > td.te-c-st { grid-area:st; justify-self:end; }
    .fa-grupo-body .table tbody tr.fa-row-proc > td.te-c-resp { grid-area:resp; font-size:13px; color:var(--text-muted); }
    .fa-grupo-body .table tbody tr.fa-row-proc > td.te-c-prazo { grid-area:prazo; justify-self:end; font-size:13px; color:var(--text-muted); white-space:nowrap; }
    .te-toolbar .toolbar-filters { flex:1 1 100%; }
    .te-toolbar .fa-sel { flex:1 1 140px; max-width:none; min-width:0; }
    .te-toolbar .fa-toolbar-actions { width:100%; }
  }
  .fa-lote b { color:var(--text); }
  .fa-lote .btn-ghost { border-color:var(--line-strong); }   /* "Registrar andamento": no claro a borda padrão some no fundo da barra */
  .fa-lote-aviso { flex-basis:100%; font-size:12px; color:var(--text-muted); }
  .fa-lote-resumo { margin:10px 12px 4px; padding:10px 14px; border-radius:10px; font-size:13px; line-height:1.5; }
  .fa-lote-resumo.ok { background:rgba(63,176,122,.12); border:1px solid rgba(63,176,122,.35); color:var(--ok); }
  .fa-lote-resumo.erro { background:rgba(224,108,108,.10); border:1px solid rgba(224,108,108,.35); color:var(--text); }
  .fa-lote-resumo.erro b { color:var(--err); }
  .fa-lote-msg { font-size:12.5px; color:var(--err); }   /* aviso dentro da janela do lote (andamento sem texto) */
  .fa-row-proc { cursor:pointer; transition:background .12s; }
  .det-atalhos { margin:2px 0 4px; }
  .fa-grupo-body .table tbody tr.fa-row-proc:hover { background:var(--te-hover); }
  .pill { display:inline-flex; align-items:center; height:22px; padding:0 9px; border-radius:999px; font-size:12px; font-weight:700; line-height:1; white-space:nowrap; }
  .pill-pend { color:var(--warn); background:color-mix(in srgb, var(--warn) var(--te-tinta), transparent); }
  .pill-and { color:var(--brand-light); background:color-mix(in srgb, var(--brand-light) var(--te-tinta), transparent); }
  .pill-ok { color:var(--ok); background:color-mix(in srgb, var(--ok) var(--te-tinta), transparent); }
  .det-empresa { display:flex; flex-direction:column; gap:2px; }
  .det-empresa span { font-size:13px; color:var(--brand-light); }
  .det-empresa strong { color:var(--text); font-size:15px; }
  .det-ficha { align-self:flex-start; font-size:13px; color:var(--brand-light); text-decoration:none; }
  .det-ficha:hover { text-decoration:underline; }
  .det-ficha[hidden] { display:none; }
  .alv-conc-banner { background:rgba(63,176,122,.12); border:1px solid rgba(63,176,122,.35); color:var(--ok); border-radius:10px; padding:8px 12px; font-size:13px; }
  .alv-hr { border:none; border-top:1px solid var(--line); margin:8px 0 2px; }
  .alv-tl-head { font-weight:600; color:var(--text); font-size:15px; }
  .tl { display:flex; flex-direction:column; gap:0; margin-top:8px; }
  .tl-item { position:relative; padding:0 0 16px 22px; border-left:2px solid var(--fill-3); }
  .tl-item:last-child { border-left-color:transparent; padding-bottom:2px; }
  .tl-item::before { content:''; position:absolute; left:-6px; top:3px; width:10px; height:10px; border-radius:50%; background:var(--brand-primary); border:2px solid var(--surface); }
  .tl-when { font-size:12px; color:var(--text-muted); }
  .tl-desc { color:var(--text); font-size:14px; margin-top:2px; white-space:pre-wrap; }
  .tl-autor { font-size:12px; color:var(--brand-light); margin-top:2px; }
  .tl-empty { color:var(--text-muted); font-size:13px; }

  .fa-modal-overlay { position:fixed; inset:0; background:var(--overlay); display:none; align-items:center; justify-content:center; padding:20px; z-index:100; }
  .fa-modal-overlay.is-open { display:flex; }
  #modalOverlay { z-index:110; }  /* acima do Gerenciar rotinas, que segue aberto por trás */
  .fa-modal { width:100%; max-width:520px; background:var(--surface); border:1px solid var(--fill-3); border-radius:16px; overflow:hidden; max-height:92vh; max-height:min(92vh, 100%); display:flex; flex-direction:column; }
  .fa-modal-head { display:flex; align-items:center; justify-content:space-between; padding:18px 22px; border-bottom:1px solid var(--line); }
  .fa-modal-head h3 { margin:0; color:var(--text); font-size:18px; }
  .fa-modal-close { background:none; border:none; color:var(--text-muted); font-size:26px; line-height:1; cursor:pointer; padding:0 4px; }
  .fa-modal-close:hover { color:var(--text); }
  .fa-modal-body { padding:22px; display:flex; flex-direction:column; gap:14px; overflow:auto; }
  .fa-field { display:flex; flex-direction:column; gap:6px; }
  .fa-field > span { font-size:13px; color:var(--brand-light); }
  .fa-field-row { display:grid; grid-template-columns:1fr 1fr; gap:14px; }
  .fa-checkline { display:flex; align-items:center; gap:8px; color:var(--brand-pale); font-size:14px; cursor:pointer; }
  .fa-modal-foot { display:flex; justify-content:flex-end; gap:10px; padding:16px 22px; border-top:1px solid var(--line); }
  .fa-modal textarea.input { resize:vertical; font-family:inherit; }

  /* seletor de tipo no modal Nova */
  .te-tipos { display:flex; gap:8px; padding:16px 22px 0; }
  .te-tipo { flex:1; background:var(--fill-1); border:1px solid var(--fill-3); border-radius:10px; color:var(--text-muted); padding:9px 6px; font-size:13px; cursor:pointer; font-family:inherit; text-align:center; }
  .te-tipo.is-on { background:rgba(91,130,166,.22); color:var(--text); border-color:rgba(91,130,166,.6); }

  /* faixa Rotinas de hoje */
  .te-rot-faixa { background:var(--surface); border:1px solid var(--line); border-radius:18px; padding:14px 14px 10px; margin-bottom:22px; }
  .te-rot-top { display:flex; align-items:center; gap:10px; margin:0 6px 6px; }
  .te-rot-tit { font-family:var(--font-display); font-size:17px; font-weight:600; letter-spacing:-.005em; color:var(--text); }
  .te-rot-cont { display:inline-flex; align-items:center; height:22px; padding:0 9px; border-radius:999px; background:var(--fill-3); color:var(--text-2); font-size:12px; font-weight:700; font-variant-numeric:tabular-nums; }
  .te-rot-item { display:flex; align-items:center; gap:12px; min-height:44px; padding:2px 6px 2px 8px; border-radius:12px; }
  .te-rot-item:hover { background:var(--fill-2); }
  .rt-check { flex:0 0 auto; width:26px; height:26px; border-radius:50%; border:2px solid var(--line-strong); background:none; color:transparent; display:flex; align-items:center; justify-content:center; cursor:pointer; transition:all .15s ease; }
  .rt-check:hover { border-color:var(--ok); }
  .rt-check.is-done { background:var(--ok); border-color:var(--ok); color:var(--bg); }
  .te-rot-nome { color:var(--text); font-size:14px; font-weight:600; flex:1; min-width:0; overflow-wrap:anywhere; }
  .te-rot-nome small { color:var(--text-muted); font-size:12px; font-weight:500; margin-left:8px; }
  .rt-pill { display:inline-flex; align-items:center; height:22px; padding:0 9px; border-radius:999px; font-size:12px; font-weight:700; white-space:nowrap; color:var(--text-2); background:var(--fill-3); }
  .rt-link { background:none; border:none; color:var(--brand-light); cursor:pointer; font-size:13px; padding:3px 6px; font-family:inherit; }
  .rt-link:hover { color:var(--brand-pale); text-decoration:underline; }
  .rt-del:hover { color:var(--err); }

  /* overlay Gerenciar rotinas */
  .te-rot-modal { max-width:640px; }
  .rt-item { display:flex; align-items:center; gap:14px; background:var(--fill-1); border:1px solid var(--line); border-radius:14px; padding:12px 14px; margin-bottom:8px; }
  .rt-item.is-done { background:rgba(63,176,122,.06); border-color:rgba(63,176,122,.18); }
  .rt-body { flex:1 1 auto; min-width:0; }
  .rt-titulo { color:var(--text); font-size:14.5px; font-weight:500; }
  .rt-item.is-done .rt-titulo { text-decoration:line-through; color:var(--text-muted); }
  .rt-meta { color:var(--text-muted); font-size:12.5px; margin-top:3px; }
  .rt-desc { color:var(--text-2); font-size:13px; margin-top:5px; line-height:1.5; white-space:pre-wrap; }
  .rt-acoes { display:flex; align-items:center; gap:4px; flex:0 0 auto; }
  .rt-inativa { opacity:.5; }
  .rt-sec-title { color:var(--text-muted); font-size:12.5px; text-transform:uppercase; letter-spacing:.04em; margin:18px 0 8px; }
  .rt-item.is-done .rt-pill { color:var(--ok); background:color-mix(in srgb, var(--ok) var(--te-tinta), transparent); }
  .rt-agendada { opacity:.7; }
  .rt-check-off { color:var(--text-muted); cursor:default; }
  .rt-check-off:hover { border-color:var(--line-strong); }
  .rt-mv { background:none; border:none; color:var(--text-dim); cursor:pointer; font-size:13px; padding:3px 4px; }
  .rt-mv:hover { color:var(--text); }

  /* cobrar à parte (no detalhe, antes de concluir) */
  .te-cob { background:rgba(227,179,65,.06); border:1px solid rgba(227,179,65,.22); border-radius:12px; padding:10px 14px; }
  .te-cob .fa-checkline { font-weight:600; color:var(--text); }
  .te-cob-aviso { font-size:12.5px; color:var(--text-muted); margin-top:4px; }
  .te-cob-box { display:none; flex-direction:column; gap:10px; margin-top:10px; }
  .te-cob-box.is-open { display:flex; }
  .te-cob-box .fa-field > span { font-size:12.5px; }

  @media (max-width:560px){ .rt-item { flex-wrap:wrap; } .rt-acoes { width:100%; justify-content:flex-end; margin-top:4px; } }
`;

// a ficha da empresa, pelo endereço deste arquivo: as Tarefas dos clientes moram em clientes/ (20/12/2026)
const FICHA_DA_EMPRESA = new URL('../../clientes/editar.html', import.meta.url).href;
const SETOR_LBL = { clientes:'Clientes', dp:'DP', fiscal:'Fiscal', contabil:'Contábil', societario:'Societário', financeiro:'Financeiro', comercial:'Comercial', irpf:'IRPF', gestao:'Gestão', geral:'Geral' };
const fmtBRL = n => 'R$ ' + (Number(n) || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const SEM_NOME = { 1:'segunda', 2:'terça', 3:'quarta', 4:'quinta', 5:'sexta', 6:'sábado', 7:'domingo' };
const SEM_ABREV = { 1:'seg', 2:'ter', 3:'qua', 4:'qui', 5:'sex', 6:'sáb', 7:'dom' };
const MESES_NOME = ['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];

export function initTarefas(userCfg) {
  const C = Object.assign({
    setor: null,
    containerId: 'tarefasApp',
    gerarMes: false,
    gerarMesAvisoVazio: 'Não há regras mensais cadastradas. Crie uma pelo botão Nova → Tarefa recorrente.',
    recorrentes: false,               // oferece o tipo "Tarefa recorrente" no modal Nova
    filtroObrigacaoNull: false,       // fiscal: só tarefas fora do motor de obrigações
    item: 'tarefa',                   // rótulo singular ('tarefa' | 'processo')
    itemPluralFem: true,              // Concluídas/Todas × Concluídos/Todos
    btnNova: 'Nova tarefa',
    buscaPlaceholder: 'Buscar por tarefa ou cliente…',
    clienteLabel: 'Cliente',
    semClienteOption: '— Sem cliente (interna) —',
    semClienteDetalhe: 'Sem cliente',
    tituloLabel: 'Título *',
    tituloPlaceholder: 'Ex.: Emitir boletos de honorários',
    tituloAviso: 'Informe o título da tarefa.',
    andamentoPlaceholder: 'Ex.: Andamento registrado…',
    historicoCadastro: 'Tarefa cadastrada.',
    historicoConcluida: 'Tarefa concluída.',
    historicoReaberta: 'Tarefa reaberta.',
    confirmConcluir: 'Concluir esta tarefa?',
    confirmExcluir: 'Excluir esta tarefa e toda a sua linha do tempo? Esta ação não pode ser desfeita.',
    emptyTitulo: 'Nenhuma tarefa ainda',
    emptyDica: 'Crie uma tarefa avulsa no botão Nova tarefa.',
    grupoUnidade: ['tarefa', 'empresas'],  // [singular, plural] do meta do grupo
    modo: null,                       // 'rotinas': só a faixa de hoje + gerenciar rotinas (sem tarefas)
    restritoA: null,                  // [e-mails]: fora da lista, renderiza "Acesso restrito"
    responsaveis: null                // ['Samuel','Diego','Ambos']: select fixo no lugar do texto livre
  }, userCfg);
  if (!C.setor) throw new Error('initTarefas: informe o setor.');
  const MODO_ROTINAS = C.modo === 'rotinas';
  if (MODO_ROTINAS && !userCfg.btnNova) C.btnNova = 'Nova rotina';

  // ---------- CSS (uma fonte só, injetada) ----------
  if (!document.getElementById('tarefas-engine-css')) {
    const st = document.createElement('style');
    st.id = 'tarefas-engine-css';
    st.textContent = CSS;
    document.head.appendChild(st);
  }

  const esc = t => String(t == null ? '' : t).replace(/[&<>]/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;'}[m]));
  // o responsável com a cor da pessoa (13/11/2026, como na Agenda): a bolinha com a inicial vem do CSS (.pessoa-chip::before,
  // pelo data-i — só letra ou número), então o texto da célula continua só o nome; "Ambos" fica como texto
  const chipPessoa = nome => { const c = corDaPessoa(nome); return c ? '<span class="pessoa-chip" style="--p:' + c + '" data-i="' + esc(inicialDaPessoa(nome)) + '">' + esc(nome) + '</span>' : esc(nome); };
  const escA = t => String(t == null ? '' : t).replace(/"/g, '&quot;');
  const escF = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const $ = id => document.getElementById(id);
  const fem = C.itemPluralFem;

  // campo de responsável: texto livre (padrão) ou select fixo quando a casca informa C.responsaveis
  const campoResp = (id, placeholder) => C.responsaveis
    ? '<select id="' + id + '" class="select"><option value="">—</option>' + C.responsaveis.map(n => '<option value="' + escA(n) + '">' + esc(n) + '</option>').join('') + '</select>'
    : '<input type="text" id="' + id + '" class="input" list="teRespLista" autocomplete="off" placeholder="' + escA(placeholder) + '">';
  // as sugestões do texto livre: só a equipe de hoje (05/11/2026) — sem o autocomplete do navegador, que lembrava de quem
  // saiu (a Deize) por ter sido digitada antes
  const listaResp = '<datalist id="teRespLista">' + [...EQUIPE_ATUAL, 'Ambos'].map(n => '<option value="' + escA(n) + '">').join('') + '</datalist>';

  // ---------- esqueleto ----------
  // No modo rotinas o esqueleto é o mesmo (todos os ids continuam existindo — nada de
  // guard em cada listener); só somem a faixa de foco, os filtros, a lista de tarefas
  // e o botão Gerenciar, e a lista de rotinas passa a ser renderizada inline em #grupos.
  const raiz = $(C.containerId);
  raiz.innerHTML = `
    <div id="teRotFaixa"></div>
    ${listaResp}

    ${MODO_ROTINAS ? '' : `<div class="fa-focus">
      <button class="fa-focus-card fc-danger" data-periodo="atrasadas" aria-pressed="false"><span class="fc-num" id="cAtras">–</span><span class="fc-lbl">Atrasadas</span></button>
      <button class="fa-focus-card" data-periodo="hoje" aria-pressed="false"><span class="fc-num" id="cHoje">–</span><span class="fc-lbl">Vencem hoje</span></button>
      <button class="fa-focus-card" data-periodo="7dias" aria-pressed="false"><span class="fc-num" id="c7">–</span><span class="fc-lbl">Próximos 7 dias</span></button>
      <button class="fa-focus-card is-active" data-periodo="mes" aria-pressed="true"><span class="fc-num" id="cMes">–</span><span class="fc-lbl">Este mês</span></button>
      <button class="fa-focus-card" data-periodo="todas" aria-pressed="false"><span class="fc-num" id="cTodas">–</span><span class="fc-lbl">Todas</span></button>
    </div>`}

    <div class="toolbar te-toolbar"${MODO_ROTINAS ? ' style="justify-content:flex-end;"' : ''}>
      <div class="toolbar-filters"${MODO_ROTINAS ? ' style="display:none;"' : ''}>
        <input type="text" id="searchInput" class="input input-search" placeholder="${escA(C.buscaPlaceholder)}">
        <select id="filterStatus" class="select fa-sel">
          <option value="afazer">A fazer</option>
          <option value="concluida">${fem ? 'Concluídas' : 'Concluídos'}</option>
          <option value="todas">${fem ? 'Todas' : 'Todos'}</option>
        </select>
        <select id="filterResp" class="select fa-sel">
          <option value="">Todos os responsáveis</option>
        </select>
      </div>
      <div class="fa-toolbar-actions">
        <button class="btn btn-ghost btn-sm" id="btnRotinas"${MODO_ROTINAS ? ' style="display:none;"' : ''}>Gerenciar rotinas</button>
        <button class="btn btn-primary" id="btnNova">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
          ${esc(C.btnNova)}
        </button>
      </div>
    </div>

    <div id="grupos">
      <div class="loading-row" style="padding:40px;text-align:center;"><span class="spinner"></span>Carregando ${MODO_ROTINAS ? 'rotinas' : 'tarefas'}…</div>
    </div>

    <!-- modal Nova (tarefa / recorrente / rotina) — z-index acima do Gerenciar,
         que fica aberto por trás ao editar/criar rotina -->
    <div class="fa-modal-overlay" id="modalOverlay">
      <div class="fa-modal">
        <div class="fa-modal-head"><h3 id="nvTitulo">${esc(C.btnNova)}</h3><button class="fa-modal-close" id="modalClose">&times;</button></div>
        <div class="te-tipos" id="nvTipos">
          <button class="te-tipo is-on" data-tipo="tarefa">${C.item === 'processo' ? 'Processo' : 'Tarefa'}</button>
          ${C.recorrentes ? '<button class="te-tipo" data-tipo="recorrente">Tarefa recorrente</button>' : ''}
          <button class="te-tipo" data-tipo="rotina">Rotina</button>
        </div>
        <div class="fa-modal-body" id="formTarefa">
          <label class="fa-field"><span>${esc(C.tituloLabel)}</span><input type="text" id="fTitulo" class="input" placeholder="${escA(C.tituloPlaceholder)}"></label>
          <label class="fa-field"><span>${esc(C.clienteLabel)}</span><select id="fCliente" class="select"><option value="">${esc(C.semClienteOption)}</option></select><small class="cli-dica">Escolha um por vez — pode ser mais de um; cada cliente vira uma tarefa própria.</small></label>
          <div class="cli-chips" id="fClienteChips"></div>
          <div class="fa-field-row">
            <label class="fa-field"><span>Responsável</span>${campoResp('fResponsavel', 'Ex.: Thalia')}</label>
            <label class="fa-field"><span>Prazo</span><input type="date" id="fPrazo" class="input"></label>
          </div>
          <label class="fa-field"><span>Prioridade</span><select id="fPrioridade" class="select"><option value="media">Média</option><option value="alta">Alta</option><option value="baixa">Baixa</option></select></label>
          <label class="fa-field"><span>Descrição</span><textarea id="fDescricao" class="input" rows="3" placeholder="Detalhes (opcional)"></textarea></label>
        </div>
        <div class="fa-modal-body" id="formRecorrente" style="display:none;">
          <label class="fa-field"><span>Título / obrigação *</span><input type="text" id="qTitulo" class="input" placeholder="Ex.: Emitir boletos de honorários"></label>
          <label class="fa-field"><span>${esc(C.clienteLabel)}</span><select id="qCliente" class="select"><option value="">${esc(C.semClienteOption)}</option></select><small class="cli-dica">Escolha um por vez — pode ser mais de um; cada cliente vira uma regra própria.</small></label>
          <div class="cli-chips" id="qClienteChips"></div>
          <div class="fa-field-row">
            <label class="fa-field"><span>Periodicidade</span>
              <select id="qPeri" class="select"><option value="mensal">Mensal</option><option value="diaria">Diária</option><option value="semanal">Semanal</option><option value="anual">Anual</option></select>
            </label>
            <label class="fa-field" id="qDiaWrap"><span>Dia de vencimento</span><input type="number" id="qDia" class="input" min="1" max="31" placeholder="Ex.: 10"></label>
          </div>
          <label class="fa-field" id="qMesWrap" style="display:none;"><span>Mês de vencimento</span>
            <select id="qMes" class="select">${MESES_NOME.map((m, i) => '<option value="' + (i + 1) + '">' + m + '</option>').join('')}</select>
          </label>
          <label class="fa-field"><span>Responsável</span>${campoResp('qResp', 'Ex.: Thalia')}</label>
          <label class="fa-field"><span>Descrição</span><textarea id="qDesc" class="input" rows="2" placeholder="Detalhes (opcional)"></textarea></label>
          <p style="font-size:12px;color:var(--text-muted);margin:0;">A regra entra na base de recorrentes do setor; as tarefas nascem sozinhas, todo dia de madrugada, com a primeira já criada agora.</p>
        </div>
        <div class="fa-modal-body" id="formRotina" style="display:none;">
          <label class="fa-field"><span>Título *</span><input type="text" id="rTitulo" class="input" placeholder="Ex.: Conferir e-mails"></label>
          <label class="fa-field"><span>Responsável</span>${campoResp('rResp', 'Ex.: Thalia')}</label>
          <label class="fa-field"><span>Periodicidade</span>
            <select id="rPeri" class="select">
              <option value="diaria">Diária — todo dia</option>
              <option value="semanal">Semanal — num dia da semana</option>
              <option value="mensal">Mensal — num dia do mês</option>
              <option value="anual">Anual — numa data fixa</option>
            </select>
          </label>
          <label class="fa-field" id="campoSemana" style="display:none;"><span>Dia da semana</span>
            <select id="rDiaSemana" class="select">
              <option value="1">Segunda-feira</option><option value="2">Terça-feira</option><option value="3">Quarta-feira</option>
              <option value="4">Quinta-feira</option><option value="5">Sexta-feira</option><option value="6">Sábado</option><option value="7">Domingo</option>
            </select>
          </label>
          <label class="fa-field" id="campoMes" style="display:none;"><span>Dia do mês</span>
            <input type="number" id="rDiaMes" class="input" min="1" max="31" placeholder="Ex.: 5">
          </label>
          <div class="fa-field-row" id="campoAnual" style="display:none;">
            <label class="fa-field"><span>Dia</span><input type="number" id="rDiaAnualD" class="input" min="1" max="31" placeholder="31"></label>
            <label class="fa-field"><span>Mês</span>
              <select id="rDiaAnualM" class="select">${MESES_NOME.map((m, i) => '<option value="' + (i + 1) + '">' + m + '</option>').join('')}</select>
            </label>
          </div>
          <label class="fa-checkline" id="campoUtil" style="display:none;"><input type="checkbox" id="rDiaUtil"><span>Caindo em fim de semana ou feriado, vem no próximo dia útil (sem marcar, no dia útil antes)</span></label>
          <label class="fa-field"><span>Descrição</span><textarea id="rDesc" class="input" rows="3" placeholder="O que fazer nessa rotina (opcional)"></textarea></label>
          <label class="fa-field"><span>Tela da rotina (opcional: o “abrir” da rotina leva pra ela)</span><input type="text" id="rLink" class="input" placeholder="Ex.: comercial-carteira.html" autocomplete="off" spellcheck="false" inputmode="url" maxlength="300"></label>
          <label class="fa-checkline"><input type="checkbox" id="rAtivo" checked><span>Rotina ativa (aparece no checklist)</span></label>
        </div>
        <div class="fa-modal-foot">
          <button class="btn btn-danger" id="rExcluir" style="display:none;margin-right:auto;">Excluir</button>
          <button class="btn btn-ghost" id="btnCancelar">Cancelar</button>
          <button class="btn btn-primary" id="btnSalvar">Salvar</button>
        </div>
      </div>
    </div>

    <!-- detalhe da tarefa (linha do tempo) -->
    <div class="fa-modal-overlay" id="detOverlay">
      <div class="fa-modal" style="max-width:560px;">
        <div class="fa-modal-head"><h3 id="dTipo">Tarefa</h3><button class="fa-modal-close" id="detClose">&times;</button></div>
        <div class="fa-modal-body">
          <div class="alv-conc-banner" id="dConcBanner" style="display:none;"></div>
          <div class="det-empresa"><span>${esc(C.clienteLabel)}</span><strong id="dEmpresa"></strong><a id="dFichaLink" class="det-ficha" href="#" hidden>Abrir a ficha da empresa →</a></div>
          <div id="dAtalhos" class="det-atalhos" hidden></div>
          <div id="dChatWrap" hidden></div>
          <div class="fa-field-row">
            <label class="fa-field"><span>Responsável</span><input type="text" id="dResp" class="input" list="teRespLista" autocomplete="off"></label>
            <label class="fa-field"><span>Prazo</span><input type="date" id="dPrazo" class="input"></label>
          </div>
          <div class="fa-field-row">
            <label class="fa-field"><span>Prioridade</span><select id="dPrioridade" class="select"><option value="media">Média</option><option value="alta">Alta</option><option value="baixa">Baixa</option></select></label>
            <label class="fa-field" id="dStatusWrap"><span>Status</span><select id="dStatus" class="select"><option value="pendente">Pendente</option><option value="em_andamento">Em andamento</option></select></label>
          </div>
          <div class="fa-field-row">
            <label class="fa-field"><span>Setor <i style="font-style:normal;color:var(--text-dim);">(mudar tira a tarefa desta tela)</i></span><select id="dSetor" class="select"></select></label>
            <div class="fa-field"><span>Faturável</span><label style="display:flex;align-items:center;gap:8px;min-height:38px;cursor:pointer;color:var(--text);font-size:13px;line-height:1.35;"><input type="checkbox" id="dFaturavel" style="flex:none"> <span style="min-width:0">💰 serviço avulso — ao concluir, gera "Faturar:" pro Samuel</span></label></div>
          </div>
          <label class="fa-field"><span>Descrição</span><textarea id="dDescricao" class="input" rows="2"></textarea></label>
          <div id="dChecklist" hidden></div>
          <div><button class="btn btn-primary btn-sm" id="dSalvar">Salvar alterações</button></div>
          <div class="te-cob" id="dCob" style="display:none;">
            <label class="fa-checkline"><input type="checkbox" id="dCobChk"> Cobrar este serviço à parte</label>
            <div class="te-cob-aviso" id="dCobAviso">Serviço extra (alteração, certidão, 2ª via, parcelamento…): marque e, ao concluir, ele entra na fila de Faturáveis do Financeiro.</div>
            <div class="te-cob-box" id="dCobBox">
              <label class="fa-field"><span>Serviço</span><select id="dCobServ" class="select"></select></label>
              <label class="fa-field"><span>Descrição (vai pro boleto / lançamento)</span><input type="text" id="dCobDesc" class="input" maxlength="160"></label>
              <div class="fa-field-row">
                <label class="fa-field"><span>Valor (R$)</span><input type="number" id="dCobValor" class="input" step="0.01" min="0" placeholder="0,00"></label>
                <label class="fa-field"><span>Destino</span><select id="dCobDest" class="select"><option value="boleto">No boleto de honorários do mês</option><option value="avulso">Cobrança avulsa (Conta Azul)</option></select></label>
              </div>
            </div>
          </div>
          <hr class="alv-hr">
          <div class="alv-tl-head">Linha do tempo</div>
          <label class="fa-field"><span>Registrar andamento</span><textarea id="dNovoAnd" class="input" rows="2" placeholder="${escA(C.andamentoPlaceholder)}"></textarea></label>
          <div><button class="btn btn-primary btn-sm" id="dAddAnd">Adicionar andamento</button></div>
          <div class="tl" id="dTimeline"></div>
        </div>
        <div class="fa-modal-foot">
          <button class="btn btn-danger" id="dExcluir" style="margin-right:auto;">Excluir</button>
          <button class="btn btn-ghost" id="dBtnReabrir" style="display:none;">Reabrir</button>
          <button class="btn btn-primary" id="dBtnConcluir">Concluir ${esc(C.item)}</button>
        </div>
      </div>
    </div>

    <!-- gerenciar rotinas -->
    <div class="fa-modal-overlay" id="rotOverlay">
      <div class="fa-modal te-rot-modal">
        <div class="fa-modal-head"><h3>Rotinas do setor</h3><button class="fa-modal-close" id="rotClose">&times;</button></div>
        <div class="fa-modal-body" id="rotLista"></div>
        <div class="fa-modal-foot">
          <button class="btn btn-ghost" id="rotFechar">Fechar</button>
          <button class="btn btn-primary" id="rotNova">+ Nova rotina</button>
        </div>
      </div>
    </div>

    <!-- adiar rotina -->
    <div class="fa-modal-overlay" id="adiOverlay">
      <div class="fa-modal" style="max-width:420px;">
        <div class="fa-modal-head"><h3>Adiar rotina</h3><button class="fa-modal-close" id="adiClose">&times;</button></div>
        <div class="fa-modal-body">
          <div style="color:var(--brand-pale);font-size:14px;" id="adiNome"></div>
          <label class="fa-field"><span>Adiar para</span><input type="date" id="adiData" class="input"></label>
          <div style="font-size:12.5px;color:var(--text-muted);" id="adiQuando" role="status"></div>
          <div style="font-size:12.5px;color:var(--text-muted);" id="adiAtual"></div>
        </div>
        <div class="fa-modal-foot">
          <button class="btn btn-ghost" id="adiVoltar" style="display:none;margin-right:auto;">Voltar ao ciclo normal</button>
          <button class="btn btn-ghost" id="adiCancelar">Cancelar</button>
          <button class="btn btn-primary" id="adiConfirmar">Adiar</button>
        </div>
      </div>
    </div>

    <!-- lote: uma observação pra todas as selecionadas (concluir) ou só o andamento, sem mudar status -->
    <div class="fa-modal-overlay" id="loteOverlay">
      <div class="fa-modal" style="max-width:480px;">
        <div class="fa-modal-head"><h3 id="loteTitulo"></h3><button class="fa-modal-close" id="loteClose">&times;</button></div>
        <div class="fa-modal-body">
          <label class="fa-field"><span id="loteLabel"></span><textarea id="loteObs" class="input" rows="3" placeholder="${escA(C.andamentoPlaceholder)}"></textarea></label>
          <div class="fa-lote-msg" id="loteMsg" hidden></div>
        </div>
        <div class="fa-modal-foot">
          <button class="btn btn-ghost" id="loteCancelar">Cancelar</button>
          <button class="btn btn-primary" id="loteConfirmar"></button>
        </div>
      </div>
    </div>
  `;

  // com trava por e-mail, nada fica clicável antes do usuário ser conferido
  if (Array.isArray(C.restritoA)) raiz.style.display = 'none';

  // ---------- estado ----------
  const SETOR = C.setor;
  const elGrupos = $('grupos');
  const searchInput = $('searchInput');
  const filterStatus = $('filterStatus');
  const filterResp = $('filterResp');

  let tarefas = [];
  let rotinas = [];
  let usuarioEmail = null;
  let usuarioNome = 'Usuário';
  // falar da tarefa no chat (20/12/2026, chat-links.js): na janela da tarefa, a conversa com quem cuida, no balão do canto
  const falarNoChat = montarFalarNoChat($('dChatWrap'), { eu: () => usuarioEmail, avisar: t => alert(t) });
  // as contas são de setor (rh@, fiscal@…) sem full_name — o nome da equipe vem daqui
  const NOME_POR_EMAIL = { 'fiscal@macedoereis.com.br':'Thalia', 'rh@macedoereis.com.br':'Vitória', 'contabil@macedoereis.com.br':'Adaini', 'financeiro@macedoereis.com.br':'Samuel', 'diego@macedoereis.com.br':'Diego', 'atendimento@macedoereis.com.br':'Deize' };
  const nomePorEmail = e => NOME_POR_EMAIL[String(e || '').toLowerCase()] || null;
  let periodo = 'mes';
  let gruposAbertos = new Set();

  function pad(n){ return String(n).padStart(2,'0'); }
  function toYMD(d){ return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate()); }
  const hojeD = new Date(); hojeD.setHours(0,0,0,0);
  const hojeStr = toYMD(hojeD);
  const em7D = new Date(hojeD); em7D.setDate(em7D.getDate()+7);
  const em7Str = toYMD(em7D);
  const anoMes = hojeStr.slice(0,7);

  // a lista só aparece com quem entrou já conhecido: o concluir e o check da rotina gravam quem fez (o usuarioEmail)
  let quemConhecido;
  const esperaQuem = new Promise(r => { quemConhecido = r; });

  (async () => {
    // sem a trava da direção, a lista começa a vir junto com a leitura de quem entrou, não depois dela (19/12/2026: uma ida
    // ao banco a menos até a lista aparecer); a lista das empresas (o "Nova tarefa") vem junto com as tarefas
    const carregarTudo = () => Promise.all([carregarClientesSelect(), carregarTarefas(), carregarRotinas()]);
    const cedo = !Array.isArray(C.restritoA) && !MODO_ROTINAS ? carregarTudo() : null;
    const user = await getCurrentUser();
    if (user) {
      usuarioEmail = user.email;
      const n = user.user_metadata?.full_name || user.email?.split('@')[0] || 'Usuário';
      usuarioNome = n.charAt(0).toUpperCase() + n.slice(1);
      const un = $('userName'), ua = $('userAvatar');
      if (un) un.textContent = n;
      if (ua) ua.textContent = n.charAt(0).toUpperCase();
    }
    quemConhecido();
    // trava por e-mail (painel da direção): fora da lista, a tela vira "Acesso restrito" — mesma
    // tela de gestao.html — e nada é carregado; dentro da lista, o esqueleto (escondido até aqui) aparece
    if (Array.isArray(C.restritoA) && C.restritoA.map(e => String(e).toLowerCase()).includes(String(user?.email || '').toLowerCase())) raiz.style.display = '';
    if (Array.isArray(C.restritoA) && !C.restritoA.map(e => String(e).toLowerCase()).includes(String(user?.email || '').toLowerCase())) {
      (document.querySelector('.content') || raiz).innerHTML = '<div class="empty-state" style="padding:64px 24px;text-align:center;">'
        + '<svg width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="var(--brand-light)" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>'
        + '<h3 style="margin-top:14px;">Acesso restrito</h3>'
        + '<p>Este painel é exclusivo da direção. Se precisar de algo aqui, fale com o Samuel.</p>'
        + '<a class="btn btn-primary" href="index.html" style="margin-top:18px;display:inline-flex;">Voltar ao painel</a>'
        + '</div>';
      return;
    }
    if (MODO_ROTINAS) { await carregarRotinas(); return; }
    await (cedo || carregarTudo());
  })();

  const elLogout = $('btnLogout');
  if (elLogout) elLogout.addEventListener('click', signOut);

  document.querySelectorAll('.fa-focus-card').forEach(c => c.addEventListener('click', () => {
    periodo = c.dataset.periodo;
    document.querySelectorAll('.fa-focus-card').forEach(x => { x.classList.toggle('is-active', x === c); x.setAttribute('aria-pressed', String(x === c)); });
    render();
  }));
  // os botões da lista vazia (vazio.js): o foco vai pro controle que mudou, porque o botão some com a lista nova
  elGrupos.addEventListener('click', e => {
    const b = e.target.closest('[data-vazio]'); if (!b) return;
    const a = b.dataset.vazio;
    if (a === 'nova') { $('btnNova').click(); return; }
    if (a === 'limpar-busca') { searchInput.value = ''; render(); searchInput.focus(); return; }
    if (a === 'limpar-filtros') {
      const mudouResp = !!filterResp.value;
      filterResp.value = '';
      if (filterStatus.value === 'concluida') filterStatus.value = 'afazer';
      render(); (mudouResp ? filterResp : filterStatus).focus(); return;
    }
    if (a.startsWith('periodo:')) {
      const c = document.querySelector('.fa-focus-card[data-periodo="' + a.slice(8) + '"]');
      if (c) { c.click(); c.focus(); }
    }
  });

  // vários clientes por tarefa/regra (17/09/2026): o select só adiciona à lista de chips; ao salvar nasce uma linha por cliente
  const cliSel = { fCliente: [], qCliente: [] };
  function renderCliChips(idSel) {
    const box = $(idSel + 'Chips'); if (!box) return;
    box.innerHTML = cliSel[idSel].map(c => `<span class="chip">🏢 ${esc(c.nome)} <a href="#" data-tira="${escA(c.id)}" title="Tirar">✕</a></span>`).join('');
    box.querySelectorAll('[data-tira]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); cliSel[idSel] = cliSel[idSel].filter(c => c.id !== a.dataset.tira); renderCliChips(idSel); }));
    const btn = $('btnSalvar'); if (btn && idSel === 'fCliente' && tipoNova === 'tarefa') btn.textContent = cliSel.fCliente.length > 1 ? 'Criar ' + cliSel.fCliente.length + ' tarefas' : 'Salvar';
  }
  function limparCliSel() { cliSel.fCliente = []; cliSel.qCliente = []; renderCliChips('fCliente'); renderCliChips('qCliente'); }
  async function carregarClientesSelect() {
    const { data } = await supabase.todosClientes('id, nome_principal');
    ['fCliente', 'qCliente'].forEach(idSel => {
      const sel = $(idSel);
      if (!sel) return;
      (data || []).forEach(c => { const o = document.createElement('option'); o.value = c.id; o.textContent = c.nome_principal; sel.appendChild(o); });
      sel.addEventListener('change', () => {
        const id = sel.value; if (!id) return;
        if (!cliSel[idSel].some(c => c.id === id)) cliSel[idSel].push({ id, nome: sel.options[sel.selectedIndex].textContent });
        sel.value = ''; renderCliChips(idSel);
      });
    });
  }

  // ==================== MODAL NOVA (tarefa / recorrente / rotina) ====================
  const overlay = $('modalOverlay');
  let tipoNova = 'tarefa';
  let rotinaEditando = null;   // rotina em edição (via Gerenciar) — trava o modal no tipo rotina

  function mostrarTipo(tipo) {
    tipoNova = tipo;
    document.querySelectorAll('#nvTipos .te-tipo').forEach(b => b.classList.toggle('is-on', b.dataset.tipo === tipo));
    $('formTarefa').style.display = tipo === 'tarefa' ? 'flex' : 'none';
    const fr = $('formRecorrente'); if (fr) fr.style.display = tipo === 'recorrente' ? 'flex' : 'none';
    $('formRotina').style.display = tipo === 'rotina' ? 'flex' : 'none';
    $('nvTitulo').textContent = tipo === 'rotina' ? (rotinaEditando ? 'Editar rotina' : 'Nova rotina')
      : tipo === 'recorrente' ? 'Nova tarefa recorrente' : C.btnNova;
  }
  document.querySelectorAll('#nvTipos .te-tipo').forEach(b => b.addEventListener('click', () => { if (!rotinaEditando) mostrarTipo(b.dataset.tipo); }));

  $('btnNova').addEventListener('click', () => {
    rotinaEditando = null;
    $('rExcluir').style.display = 'none';
    if (MODO_ROTINAS) { $('nvTipos').style.display = 'none'; mostrarTipo('rotina'); overlay.classList.add('is-open'); return; }   // "Nova" cria só rotina
    // 17/09/2026: formulário único (tarefa + campo Repetir); as abas tarefa/recorrente/rotina saíram daqui. O modal interno segue só pra editar rotina.
    abrirNovaTarefa({ setor: SETOR, responsaveis: C.responsaveis || null, usuarioEmail, historico: C.historicoCadastro,
      aoSalvar: async (tipo) => { if (tipo === 'rotina') await carregarRotinas(); await carregarTarefas(); } });
  });
  $('modalClose').addEventListener('click', fecharModal);
  $('btnCancelar').addEventListener('click', fecharModal);
  overlay.addEventListener('click', e => { if (e.target === overlay) fecharModal(); });

  function fecharModal(){
    overlay.classList.remove('is-open');
    rotinaEditando = null;
    document.querySelectorAll('#rResp option[data-legado]').forEach(o => o.remove());   // opção só valia pra aquela edição
    ['fTitulo','fCliente','fResponsavel','fPrazo','fDescricao','qTitulo','qCliente','qDia','qResp','qDesc','rTitulo','rResp','rDiaMes','rDiaAnualD','rDesc','rLink'].forEach(id => { const el = $(id); if (el) el.value = ''; });
    limparCliSel();
    $('fPrioridade').value = 'media';
    const qp = $('qPeri'); if (qp) { qp.value = 'mensal'; camposRecorrente(); }
    $('rPeri').value = 'diaria';
    $('rDiaSemana').value = '1';
    const ram = $('rDiaAnualM'); if (ram) ram.value = '1';
    $('rDiaUtil').checked = false;
    $('rAtivo').checked = true;
    camposRotina();
  }

  // --- campos condicionais ---
  function camposRotina() {
    const p = $('rPeri').value;
    $('campoSemana').style.display = p === 'semanal' ? 'flex' : 'none';
    $('campoMes').style.display = p === 'mensal' ? 'flex' : 'none';
    $('campoAnual').style.display = p === 'anual' ? 'grid' : 'none';
    $('campoUtil').style.display = (p === 'mensal' || p === 'anual') ? 'flex' : 'none';
  }
  $('rPeri').addEventListener('change', camposRotina);

  function camposRecorrente() {
    const qp = $('qPeri'); if (!qp) return;
    const p = qp.value;
    const semDiaMes = (p === 'diaria' || p === 'semanal');
    $('qDiaWrap').style.display = semDiaMes ? 'none' : 'flex';
    $('qMesWrap').style.display = p === 'anual' ? 'flex' : 'none';
  }
  const qPeriEl = $('qPeri');
  if (qPeriEl) qPeriEl.addEventListener('change', camposRecorrente);

  // o Salvar fica desligado enquanto grava (20/12/2026, a regra 2h): dois cliques seguidos criavam a rotina nova duas vezes
  // (a "Nova tarefa" das telas é a janela de nova-tarefa.js, que já se guardava; esta é a das rotinas)
  $('btnSalvar').addEventListener('click', async () => {
    const b = $('btnSalvar');
    if (b.disabled) return;
    b.disabled = true;
    try {
      if (tipoNova === 'tarefa') return await salvarTarefaNova();
      if (tipoNova === 'recorrente') return await salvarRecorrenteNova();
      return await salvarRotinaForm();
    } finally { b.disabled = false; }
  });

  async function salvarTarefaNova() {
    const titulo = $('fTitulo').value.trim();
    if (!titulo) { alert(C.tituloAviso); return; }
    const base = {
      setor: SETOR, titulo,
      responsavel: $('fResponsavel').value.trim() || null,
      prazo: $('fPrazo').value || null,
      prioridade: $('fPrioridade').value,
      descricao: $('fDescricao').value.trim() || null,
      origem: 'avulsa', status: 'pendente'
    };
    const ids = cliSel.fCliente.length ? cliSel.fCliente.map(c => c.id) : [null];   // sem cliente = uma tarefa interna
    const { data: ins, error } = await supabase.from('tarefas').insert(ids.map(cliente_id => ({ ...base, cliente_id }))).select('id');
    if (error) { alert('Não consegui criar a tarefa: ' + erroEmPortugues(error) + '. O que você preencheu ficou na janela: tente de novo.'); return; }
    if (ins && ins.length) await supabase.from('tarefa_historico').insert(ins.map(t => ({ tarefa_id: t.id, descricao: C.historicoCadastro + (ids.length > 1 ? ' (lote de ' + ids.length + ' clientes)' : ''), autor: usuarioEmail })));
    fecharModal();
    await carregarTarefas();
  }

  async function salvarRecorrenteNova() {
    const titulo = $('qTitulo').value.trim();
    if (!titulo) { alert('Informe a obrigação / título.'); $('qTitulo').focus(); return; }
    const period = $('qPeri').value;
    const semDiaMes = (period === 'diaria' || period === 'semanal');
    const payload = {
      setor: SETOR, titulo, periodicidade: period,
      dia_vencimento: (!semDiaMes && $('qDia').value) ? parseInt($('qDia').value, 10) : null,
      mes_vencimento: (period === 'anual' && $('qMes').value) ? parseInt($('qMes').value, 10) : null,
      descricao: $('qDesc').value.trim() || null,
      responsavel: $('qResp').value.trim() || null,
      ativo: true, origem: 'manual'
    };
    const idsQ = cliSel.qCliente.length ? cliSel.qCliente.map(c => c.id) : [null];
    const { error } = await supabase.from('tarefas_recorrentes').insert(idsQ.map(cliente_id => ({ ...payload, cliente_id })));
    if (error) { alert('Não consegui criar a tarefa recorrente: ' + erroEmPortugues(error) + '. O que você preencheu ficou na janela: tente de novo.'); return; }
    fecharModal();
    alert((idsQ.length > 1 ? idsQ.length + ' regras recorrentes criadas (uma por cliente).' : 'Tarefa recorrente criada.') + ' As tarefas nascem sozinhas, todo dia de madrugada.');
  }

  async function salvarRotinaForm() {
    const titulo = $('rTitulo').value.trim();
    if (!titulo) { alert('Informe o título da rotina.'); $('rTitulo').focus(); return; }
    const peri = $('rPeri').value;
    const lk = linkParaGravar($('rLink').value, location.href);
    if (lk.erro) { alert('Tela da rotina: ' + lk.erro); return; }
    const campos = {
      titulo, link: lk.link,
      responsavel: $('rResp').value || null,
      descricao: $('rDesc').value.trim() || null,
      ativo: $('rAtivo').checked,
      periodicidade: peri,
      dia_semana: null, dia_mes: null, dia_anual: null,
      dia_util: (peri === 'mensal' || peri === 'anual') ? $('rDiaUtil').checked : false
    };
    if (peri === 'semanal') {
      campos.dia_semana = Number($('rDiaSemana').value);
    } else if (peri === 'mensal') {
      const dm = Number($('rDiaMes').value);
      if (!dm || dm < 1 || dm > 31) { alert('Informe o dia do mês (1 a 31).'); $('rDiaMes').focus(); return; }
      campos.dia_mes = dm;
    } else if (peri === 'anual') {
      const dd = Number($('rDiaAnualD').value);
      const mm = Number($('rDiaAnualM').value);
      if (!dd || dd < 1 || dd > 31) { alert('Informe o dia (1 a 31) para a rotina anual.'); $('rDiaAnualD').focus(); return; }
      campos.dia_anual = String(mm).padStart(2, '0') + '-' + String(dd).padStart(2, '0');
    }
    let error;
    if (rotinaEditando) {
      ({ error } = await supabase.from('rotinas').update(campos).eq('id', rotinaEditando.id));
    } else {
      ({ error } = await supabase.from('rotinas').insert({ ...campos, setor: SETOR, ordem: 999 }));
    }
    if (error) { alert('Não consegui salvar a rotina: ' + erroEmPortugues(error) + '.'); return; }
    fecharModal();
    await carregarRotinas();
    refreshGerenciar();
  }

  $('rExcluir').addEventListener('click', async () => {
    if (!rotinaEditando) return;
    if (!(await perguntar('Excluir a rotina “' + rotinaEditando.titulo + '”?', { sim: 'Excluir', perigo: true }))) return;
    const { error } = await supabase.from('rotinas').delete().eq('id', rotinaEditando.id);
    if (error) { alert('Não consegui excluir a rotina: ' + erroEmPortugues(error) + '.'); return; }
    fecharModal();
    await carregarRotinas();
    refreshGerenciar();
  });

  // ==================== GERAR TAREFAS DO MÊS ====================
  // (21/09/2026) "Gerar tarefas do mês" saiu: as recorrentes mensais e anuais nascem sozinhas pela função gerar_tarefas_recorrentes (pg_cron, diária).

  // ==================== TAREFAS: carga, filtros, render ====================
  // a leitura que falha não vira lista vazia nem zero (19/12/2026, a regra 2f do CLAUDE.md): os números ficam com o traço até
  // a primeira leitura que dá certo, e a lista que já estava na tela fica, com o aviso de que pode estar desatualizada
  let tarefasLidas = false, tarefasFalhou = false;
  const oQueSeLe = (fem ? 'as ' : 'os ') + C.item + 's';
  // a tarefa de transição sem a empresa mostra a da transição, e os atalhos já abrem nela (22/12/2026, empresa-da-tarefa.js)
  let transicoes = new Map();
  const empDe = t => nomeNaTela(t, transicoes);
  const atalhosDe = (t, op) => atalhosDaTarefa(comATransicao(t, transicoes), op);
  async function carregarTarefas() {
    if (MODO_ROTINAS) return;   // a tela só das rotinas não tem a lista das tarefas (o aviso do assistente, mr:tarefas-mudaram, chega aqui também)
    // todas as do setor, de mil em mil (20/12/2026): o banco entrega no máximo mil por leitura, e a lista de uma vez
    // parava nas mil primeiras pelo prazo, sem avisar — as mais novas sumiam (o DP já tem 742)
    const montar = () => {
      let q = supabase.from('tarefas').select('*, clientes(nome_principal)').eq('setor', SETOR);
      if (C.filtroObrigacaoNull) q = q.is('obrigacao_id', null);
      return q.order('prazo', { ascending: true, nullsFirst: false }).order('id');
    };
    const [{ data, error }, trs] = await Promise.all([semRejeitar(supabase.todasLinhas(montar)), carregarTransicoes(supabase).catch(() => null)]);
    if (trs) transicoes = trs;   // a que falha deixa a de antes: é só o nome a mais na linha
    await esperaQuem;
    if (error) { tarefasFalhou = true; render(); return; }
    tarefasFalhou = false; tarefasLidas = true;
    tarefas = data || [];
    // quem saiu do escritório não vira opção (as tarefas antigas dela continuam na lista, com o nome)
    const resps = [...new Set(tarefas.map(t => t.responsavel).filter(r => r && !saiuDaEquipe(r)))].sort();
    const cur = filterResp.value;
    filterResp.innerHTML = '<option value="">Todos os responsáveis</option>' + resps.map(r => '<option value="'+escA(r)+'">'+esc(r)+'</option>').join('');
    filterResp.value = cur;
    render();
  }

  function noPeriodoDe(t, p){
    if (p === 'todas') return true;
    if (p === 'atrasadas') return t.prazo && t.prazo < hojeStr && t.status !== 'concluida';
    if (p === 'hoje') return t.prazo === hojeStr;
    if (p === '7dias') return t.prazo && t.prazo >= hojeStr && t.prazo <= em7Str;
    if (p === 'mes') return !t.prazo || t.prazo.slice(0,7) === anoMes;
    return true;
  }
  function noPeriodo(t){ return noPeriodoDe(t, periodo); }
  function noStatus(t){
    const v = filterStatus.value;
    if (v === 'concluida') return t.status === 'concluida';
    if (v === 'todas') return true;
    return t.status !== 'concluida';
  }
  function noResp(t){ const v = filterResp.value; return !v || t.responsavel === v; }
  function noBusca(t){ const s = searchInput.value.toLowerCase().trim(); if(!s) return true; return (t.titulo+' '+empDe(t)+' '+(t.responsavel||'')).toLowerCase().includes(s); }

  function atualizarFoco(){
    if (!tarefasLidas) {
      ['cAtras', 'cHoje', 'c7', 'cMes', 'cTodas'].forEach(id => { $(id).textContent = '–'; });
      $('cAtras').parentElement.classList.remove('tem');
      return;
    }
    const af = tarefas.filter(t => t.status !== 'concluida');
    const nAtras = af.filter(t => t.prazo && t.prazo < hojeStr).length;
    $('cAtras').textContent = nAtras;
    $('cAtras').parentElement.classList.toggle('tem', nAtras > 0);   // o número vermelho só quando há atrasada
    $('cHoje').textContent = af.filter(t => t.prazo === hojeStr).length;
    $('c7').textContent = af.filter(t => t.prazo && t.prazo >= hojeStr && t.prazo <= em7Str).length;
    $('cMes').textContent = af.filter(t => !t.prazo || t.prazo.slice(0,7) === anoMes).length;
    $('cTodas').textContent = af.length;
  }

  function render() {
    atualizarFoco();
    if (!tarefasLidas) {   // nada chegou ainda: com a falha, o aviso; sem ela, segue o "Carregando"
      if (tarefasFalhou) elGrupos.innerHTML = avisoDaLeitura(oQueSeLe, true);
      return;
    }
    desenharGrupos();
    if (tarefasFalhou) elGrupos.insertAdjacentHTML('afterbegin', avisoDaLeitura(oQueSeLe, false));
  }
  // o "Tentar de novo"; e a internet que volta, ou a tela que volta pra frente, tentam sozinhas
  ouvirTentar(elGrupos, () => MODO_ROTINAS ? carregarRotinas() : carregarTarefas());
  ouvirTentar($('teRotFaixa'), () => carregarRotinas());
  if (!MODO_ROTINAS) ouvirTentar($('rotLista'), () => carregarRotinas());
  const tentarSozinha = () => {
    if (document.hidden) return;
    if (tarefasFalhou && !loteRodando) carregarTarefas();
    if (rotinasErro) carregarRotinas();
  };
  window.addEventListener('online', tentarSozinha);
  document.addEventListener('visibilitychange', tentarSozinha);

  function desenharGrupos() {
    const vis = tarefas.filter(t => noPeriodo(t) && noStatus(t) && noResp(t) && noBusca(t));

    if (vis.length === 0) {
      // a lista vazia diz por quê e o que fazer (20/12/2026): o primeiro período depois deste que tem algo, com os mesmos
      // filtros e a mesma busca, vira o botão "Ver…" (o "todas" cabe em todos, então sem ele não há nada em lugar nenhum)
      const proximo = periodosDepois(periodo).find(p => tarefas.some(t => noPeriodoDe(t, p) && noStatus(t) && noResp(t) && noBusca(t))) || null;
      elGrupos.innerHTML = htmlDoVazio(vazioDasTarefas({
        total: tarefas.length, periodo, status: filterStatus.value, resp: filterResp.value, busca: searchInput.value, proximo,
        item: C.item, fem: C.itemPluralFem, emptyTitulo: C.emptyTitulo, emptyDica: C.emptyDica, btnNova: C.btnNova }));
      return;
    }

    // competência (obrigações do fiscal): grupos separados por mês — "DCTFWeb · comp. 08/2026"
    const grupos = {};
    vis.forEach(t => { const k = t.titulo + (t.competencia_fiscal ? ' · comp. ' + t.competencia_fiscal : ''); (grupos[k] = grupos[k] || []).push(t); });
    const ordenados = Object.keys(grupos).sort((a,b) => {
      const pa = menorPrazo(grupos[a]), pb = menorPrazo(grupos[b]);
      if (!pa) return 1; if (!pb) return -1; return pa < pb ? -1 : 1;
    });

    elGrupos.innerHTML = ordenados.map(titulo => {
      const itens = grupos[titulo];
      const total = itens.length;
      const concl = itens.filter(t => t.status === 'concluida').length;
      const prazos = [...new Set(itens.map(t => t.prazo).filter(Boolean))];
      let prazoLbl = '';
      if (prazos.length === 1) prazoLbl = '· vence ' + formatDate(prazos[0]);
      else if (prazos.length > 1) prazoLbl = '· vários prazos';
      const aberto = gruposAbertos.has(titulo) ? 'open' : '';
      const abertas = itens.filter(t => t.status !== 'concluida').length;
      // as telas de que a tarefa fala (21/12/2026): o que vale pro grupo inteiro (a mesma tela, no mesmo recorte) vai uma
      // vez só, em cima da tabela; em cada linha, só o dela (a tela já na empresa da linha), até 2
      const irDe = new Map(itens.map(t => [t.id, atalhosDe(t)]));
      const abertasDoGrupo = itens.filter(t => t.status !== 'concluida');
      const irComuns = abertasDoGrupo.length > 1 ? atalhosEmComum(abertasDoGrupo.map(t => irDe.get(t.id))) : [];
      const irDoGrupo = htmlDosAtalhos(irComuns, { max: 4, rotulo: 'Ir para' });
      const linhas = itens.map(t => {
        const atrasada = t.prazo && t.prazo < hojeStr && t.status !== 'concluida';
        const cli = empDe(t) ? esc(empDe(t)) : '<span style="color:var(--text-dim)">Interna</span>';
        const ir = htmlDosAtalhos(semOsComuns(irDe.get(t.id), irComuns), { max: 2 });
        // caixa só em linha aberta: concluída não entra no lote
        const caixa = t.status === 'concluida' ? '' : '<input type="checkbox" class="fa-chk" data-sel="'+t.id+'" aria-label="Selecionar">';
        return '<tr class="fa-row-proc '+(t.status==='concluida'?'fa-row-done':'')+'" data-id="'+t.id+'">'+
          '<td class="fa-chk-td" data-label="">'+caixa+'</td>'+
          '<td class="te-c-cli" data-label="'+escA(C.clienteLabel)+'">'+(t.faturavel ? '<span title="Faturável: ao concluir, gera a tarefa Faturar: pro Samuel">💰</span> ' : '')+cli+(rotuloDoProgresso(t.descricao) ? ' <small style="color:var(--text-muted);white-space:nowrap" title="Itens da lista feitos">'+rotuloDoProgresso(t.descricao)+'</small>' : '')+(ir ? ' <span class="te-ir">'+ir+'</span>' : '')+'</td>'+
          '<td class="te-c-resp" data-label="Responsável">'+(t.responsavel?chipPessoa(t.responsavel):'—')+'</td>'+
          '<td class="te-c-prazo" data-label="Prazo">'+(t.prazo?'<span class="'+(atrasada?'fa-atrasada':'')+'">'+formatDate(t.prazo)+'</span>':'—')+'</td>'+
          '<td class="te-c-st" data-label="Status">'+statusPill(t.status)+'</td></tr>';
      }).join('');
      return '<details class="fa-grupo" '+aberto+' data-titulo="'+escA(titulo)+'">'+
        '<summary class="fa-grupo-head">'+
          '<svg class="fa-grupo-chev" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>'+
          (abertas ? '<input type="checkbox" class="fa-chk fa-chk-head" data-sel-todas aria-label="Selecionar tod'+(C.itemPluralFem?'as':'os')+' do grupo" title="Marcar/desmarcar tod'+(C.itemPluralFem?'as as':'os os')+' '+escA(C.item)+'s abert'+(C.itemPluralFem?'as':'os')+' do grupo">' : '')+
          '<span class="fa-grupo-nome">'+esc(titulo)+'</span>'+
          '<span class="fa-grupo-meta">'+total+(total>1?' '+esc(C.grupoUnidade[1])+' ':' '+esc(C.grupoUnidade[0])+' ')+prazoLbl+'</span>'+
          '<span class="fa-grupo-prog'+(concl === total ? ' ok' : '')+'" title="'+concl+' de '+total+' '+(C.itemPluralFem ? 'concluídas' : 'concluídos')+'">'+progresso(concl, total)+concl+' de '+total+'</span>'+
        '</summary>'+
        '<div class="fa-grupo-body">'+(irDoGrupo ? '<div class="te-ir-grupo">'+irDoGrupo+'</div>' : '')+'<div class="fa-lote" data-lote hidden></div><table class="table"><tbody>'+linhas+'</tbody></table></div>'+
      '</details>';
    }).join('');

    elGrupos.querySelectorAll('details.fa-grupo').forEach(d => {
      d.addEventListener('toggle', () => { if (d.open) gruposAbertos.add(d.dataset.titulo); else gruposAbertos.delete(d.dataset.titulo); });
      ligarLote(d);
    });
    elGrupos.querySelectorAll('tr.fa-row-proc').forEach(tr => {
      // o atalho da linha vai pra tela dele, sem abrir a tarefa
      tr.addEventListener('click', ev => { if (ev.target.closest('a')) return; abrirDetalhe(tr.dataset.id); });
    });
  }

  // ==================== CONCLUIR EM LOTE (seleção por grupo) ====================
  // gênero acompanha o rótulo do setor: "tarefa" (fem.) × "processo" (masc.)
  const rotuloItens = n => n + ' ' + (n === 1 ? esc(C.item) : esc(C.item) + 's');
  const concl = n => (C.itemPluralFem ? 'concluída' : 'concluído') + (n === 1 ? '' : 's');
  const fmtSel = n => n + ' selecionad' + (C.itemPluralFem ? 'a' : 'o') + (n === 1 ? '' : 's');
  function ligarLote(det) {
    const barra = det.querySelector('[data-lote]');
    const caixaTodas = det.querySelector('[data-sel-todas]');
    const caixas = () => [...det.querySelectorAll('input[data-sel]')];
    const marcadas = () => caixas().filter(c => c.checked).map(c => c.dataset.sel);
    const atualizar = () => {
      const n = marcadas().length;
      if (caixaTodas) { const tot = caixas().length; caixaTodas.checked = tot > 0 && n === tot; caixaTodas.indeterminate = n > 0 && n < tot; }
      if (!n) { barra.hidden = true; barra.innerHTML = ''; return; }
      barra.hidden = false;
      barra.innerHTML = '<b data-lote-cont>' + fmtSel(n) + '</b>'
        + '<button class="btn btn-primary btn-sm" data-lote-ok>Concluir ' + rotuloItens(n) + '</button>'
        + '<button class="btn btn-ghost btn-sm" data-lote-and title="Anota o mesmo texto no histórico de tod' + (C.itemPluralFem ? 'as as selecionadas' : 'os os selecionados') + ', sem concluir">Registrar andamento</button>'
        + '<button class="rt-link" data-lote-limpar>Limpar seleção</button>'
        + '<span class="fa-lote-aviso">O lote não gera cobrança à parte — para isso, conclua ' + (C.itemPluralFem ? 'a ' : 'o ') + esc(C.item) + ' individualmente.</span>';
      barra.querySelector('[data-lote-limpar]').addEventListener('click', () => { caixas().forEach(c => { c.checked = false; }); atualizar(); });
      barra.querySelector('[data-lote-ok]').addEventListener('click', () => abrirLote('concluir', det, marcadas(), barra));
      barra.querySelector('[data-lote-and]').addEventListener('click', () => abrirLote('andamento', det, marcadas(), barra));
    };
    // a caixa fica dentro da linha clicável (abre o detalhe) e do <summary> (abre/fecha o grupo):
    // o clique precisa parar nela
    caixas().forEach(c => {
      c.addEventListener('click', e => e.stopPropagation());
      c.addEventListener('change', atualizar);
    });
    if (caixaTodas) {
      caixaTodas.addEventListener('click', e => e.stopPropagation());
      caixaTodas.addEventListener('change', () => { const on = caixaTodas.checked; caixas().forEach(c => { c.checked = on; }); atualizar(); });
    }
  }

  // Conclusão simples, uma a uma, sem cobrança à parte (decisão do Samuel): update + histórico,
  // erro checado em cada passo; falha numa não interrompe as outras; resumo honesto no fim.
  let loteRodando = false;
  // o assistente do escritório concluiu, criou ou desfez tarefas: a lista se atualiza (no meio de um lote, ele recarrega no fim)
  window.addEventListener('mr:tarefas-mudaram', () => { if (!loteRodando) carregarTarefas(); });
  async function concluirLote(det, ids, barra, obs) {   // confirmação e observação vêm da janela do lote
    if (!ids.length) return;
    if (loteRodando) { alert('Já tem um lote em andamento — espere ele terminar.'); return; }
    const btn = barra.querySelector('[data-lote-ok]');
    const limpar = barra.querySelector('[data-lote-limpar]');
    if (!btn) return;   // barra esvaziada (seleção desfeita por trás da janela): sem isso o lote ficava preso
    loteRodando = true;
    btn.disabled = true; if (limpar) limpar.disabled = true;
    barra.classList.add('is-rodando');
    // enquanto roda, nada que re-renderize a lista (busca, filtros, faixa de foco, caixas de outros grupos):
    // um render() no meio descartaria a barra de progresso e devolveria caixas em cima de dados velhos
    const travados = [searchInput, filterStatus, filterResp, ...document.querySelectorAll('.fa-focus-card'), ...elGrupos.querySelectorAll('input.fa-chk'), ...elGrupos.querySelectorAll('[data-lote-ok],[data-lote-and],[data-lote-limpar]')];
    travados.forEach(el => { if (el !== btn && el !== limpar) { el.dataset.loteTrava = el.disabled ? '1' : ''; el.disabled = true; } });
    const nomeDe = id => { const t = tarefas.find(x => x.id === id); return t ? (empDe(t) || t.titulo || 'sem cliente') : id; };
    const descricao = C.historicoConcluida + (obs ? ' ' + obs : '');
    // dependências entre tarefas do mesmo processo (best-effort: falha aqui não desfaz a conclusão)
    const avisarDependentes = async (tarefa) => { try { await _avisarDependentes(tarefa); } catch (e) { console.warn('dependentes', e); } };
    let feitas = 0; const falhas = [], semHist = [], jaEstavam = [];
    const titulo = det.dataset.titulo;
    try {
      for (let i = 0; i < ids.length; i++) {
        const id = ids[i];
        btn.innerHTML = '<span class="spinner spinner-sm"></span>Concluindo ' + (i + 1) + ' de ' + ids.length + '…';
        // só conclui quem ainda está aberto: se outra pessoa concluiu (ou excluiu) entre a seleção e o
        // clique, o update não pega linha nenhuma — e não sobrescreve a conclusão dela
        const { data: up, error } = await supabase.from('tarefas').update({ status:'concluida', concluida_em:new Date().toISOString(), concluida_por:usuarioEmail })
          .eq('id', id).neq('status', 'concluida').select('id');
        if (error) { falhas.push(nomeDe(id) + ' (' + (/faturaveis/.test(error.message || '') ? '💰 faturável sem empresa: escolha a empresa na Agenda' : erroEmPortugues(error)) + ')'); continue; }
        if (!up || !up.length) { jaEstavam.push(nomeDe(id)); continue; }
        const { error: eHist } = await supabase.from('tarefa_historico').insert({ tarefa_id:id, descricao, autor:usuarioEmail });
        feitas++;   // a conclusão valeu mesmo sem o registro — o histórico é avisado à parte
        await avisarDependentes(tarefas.find(x => x.id === id));
        if (eHist) semHist.push(nomeDe(id) + ' (' + erroEmPortugues(eHist) + ')');
      }
      // a trava só sai depois da recarga: antes dela, o botão vizinho da barra (ou uma caixa reaberta)
      // deixaria começar outro lote em cima da barra que o render() está pra descartar
      await carregarTarefas();   // re-renderiza; o resumo entra no grupo pelo título
      if (feitas) window.dispatchEvent(new CustomEvent('mr:feito', { detail: { n: feitas } }));   // o assistente comemora
    } finally {
      loteRodando = false;
      travados.forEach(el => { if (el.isConnected && el !== btn && el !== limpar) { el.disabled = el.dataset.loteTrava === '1'; delete el.dataset.loteTrava; } });
    }
    const grupo = [...elGrupos.querySelectorAll('details.fa-grupo')].find(d => d.dataset.titulo === titulo);
    const alvo = grupo ? grupo.querySelector('.fa-grupo-body') : null;
    const problemas = falhas.length || semHist.length;
    const resumo = document.createElement('div');
    resumo.className = 'fa-lote-resumo ' + (problemas ? 'erro' : 'ok');
    let txt = (grupo ? '' : '<b>' + esc(titulo) + '</b> — ') + (problemas ? feitas + ' ' + concl(feitas) + '.' : '✓ ' + rotuloItens(feitas) + ' ' + concl(feitas) + '.');
    if (falhas.length) txt += ' <b>' + falhas.length + ' não ' + (falhas.length === 1 ? 'foi ' : 'foram ') + concl(falhas.length) + ':</b> ' + falhas.map(esc).join('; ') + '.';
    if (semHist.length) txt += ' <b>' + semHist.length + ' sem registro no histórico</b> (' + concl(semHist.length) + ' mesmo assim): ' + semHist.map(esc).join('; ') + '.';
    if (jaEstavam.length) txt += ' ' + jaEstavam.length + ' já ' + (jaEstavam.length === 1 ? 'estava ' : 'estavam ') + concl(jaEstavam.length) + ' por outra pessoa: ' + jaEstavam.map(esc).join('; ') + '.';
    resumo.innerHTML = txt;
    if (alvo) { grupo.open = true; gruposAbertos.add(titulo); alvo.prepend(resumo); }
    // grupo sumiu da lista (todas concluídas e a faixa "A fazer" as esconde): o resumo fica
    // acima da lista, fora do #grupos — que o render() reescreve inteiro
    else elGrupos.insertAdjacentElement('beforebegin', resumo);
    if (!problemas && !jaEstavam.length) setTimeout(() => resumo.remove(), 6000);
  }

  // Registrar andamento em lote (mesmo comportamento da Agenda): o mesmo texto no histórico de cada
  // selecionada, uma a uma — o status NÃO muda. Mesmas travas de tela e resumo honesto do concluir.
  async function andamentoLote(det, ids, barra, obs) {
    if (!ids.length || !obs) return;
    if (loteRodando) { alert('Já tem um lote em andamento — espere ele terminar.'); return; }
    const btn = barra.querySelector('[data-lote-and]');
    const limpar = barra.querySelector('[data-lote-limpar]');
    if (!btn) return;   // barra esvaziada (seleção desfeita por trás da janela): sem isso o lote ficava preso
    loteRodando = true;
    btn.disabled = true; if (limpar) limpar.disabled = true;
    barra.classList.add('is-rodando');
    const travados = [searchInput, filterStatus, filterResp, ...document.querySelectorAll('.fa-focus-card'), ...elGrupos.querySelectorAll('input.fa-chk'), ...elGrupos.querySelectorAll('[data-lote-ok],[data-lote-and],[data-lote-limpar]')];
    travados.forEach(el => { if (el !== btn && el !== limpar) { el.dataset.loteTrava = el.disabled ? '1' : ''; el.disabled = true; } });
    const nomeDe = id => { const t = tarefas.find(x => x.id === id); return t ? (empDe(t) || t.titulo || 'sem cliente') : id; };
    const descricao = obs + ' (registrado em lote, ' + rotuloItens(ids.length) + ')';
    let feitas = 0; const falhas = [];
    const titulo = det.dataset.titulo;
    try {
      for (let i = 0; i < ids.length; i++) {
        const id = ids[i];
        btn.innerHTML = '<span class="spinner spinner-sm"></span>Registrando ' + (i + 1) + ' de ' + ids.length + '…';
        const { error } = await supabase.from('tarefa_historico').insert({ tarefa_id:id, descricao, autor:usuarioEmail });
        if (error) { falhas.push(nomeDe(id) + ' (' + erroEmPortugues(error) + ')'); continue; }
        feitas++;
      }
      await carregarTarefas();   // re-renderiza (a seleção some junto); a trava só sai depois, como no concluir
    } finally {
      loteRodando = false;
      travados.forEach(el => { if (el.isConnected && el !== btn && el !== limpar) { el.disabled = el.dataset.loteTrava === '1'; delete el.dataset.loteTrava; } });
    }
    const grupo = [...elGrupos.querySelectorAll('details.fa-grupo')].find(d => d.dataset.titulo === titulo);
    const alvo = grupo ? grupo.querySelector('.fa-grupo-body') : null;
    const resumo = document.createElement('div');
    resumo.className = 'fa-lote-resumo ' + (falhas.length ? 'erro' : 'ok');
    let txt = (grupo ? '' : '<b>' + esc(titulo) + '</b> — ') + (falhas.length ? 'Andamento registrado em ' + rotuloItens(feitas) + '.' : '✓ Andamento registrado em ' + rotuloItens(feitas) + '.');
    if (falhas.length) txt += ' <b>' + falhas.length + ' sem o registro:</b> ' + falhas.map(esc).join('; ') + '.';
    resumo.innerHTML = txt;
    if (alvo) { grupo.open = true; gruposAbertos.add(titulo); alvo.prepend(resumo); }
    else elGrupos.insertAdjacentElement('beforebegin', resumo);
    if (!falhas.length) setTimeout(() => resumo.remove(), 6000);
  }

  // ---------- janela do lote (no lugar do confirm do navegador) ----------
  // Concluir: observação opcional, vai junto no histórico de cada uma. Registrar andamento: texto
  // obrigatório. Cancelar, × ou clique fora fecham sem gravar nada.
  const loteOverlay = $('loteOverlay');
  let lotePend = null;   // { modo, det, ids, barra } da janela aberta
  const deCada = 'vai pro histórico de ' + (C.itemPluralFem ? 'cada uma' : 'cada um');
  function abrirLote(modo, det, ids, barra) {
    if (!ids.length) return;
    if (loteRodando) { alert('Já tem um lote em andamento — espere ele terminar.'); return; }
    lotePend = { modo, det, ids: [...ids], barra };
    const n = ids.length;
    $('loteTitulo').innerHTML = modo === 'concluir' ? 'Concluir ' + rotuloItens(n) : 'Registrar andamento em ' + rotuloItens(n);
    $('loteLabel').textContent = (modo === 'concluir' ? 'Observação (opcional) — ' : 'O que aconteceu — ') + deCada;
    $('loteConfirmar').textContent = modo === 'concluir' ? 'Concluir ' + n : 'Registrar em ' + n;
    $('loteObs').placeholder = modo === 'concluir' ? 'Ex.: Feito e cliente avisado pelo WhatsApp.' : C.andamentoPlaceholder;
    $('loteObs').value = '';
    $('loteMsg').hidden = true;
    loteOverlay.classList.add('is-open');
    setTimeout(() => $('loteObs').focus(), 50);
  }
  function fecharLote() { loteOverlay.classList.remove('is-open'); lotePend = null; $('loteObs').value = ''; $('loteMsg').hidden = true; }
  $('loteCancelar').addEventListener('click', fecharLote);
  $('loteClose').addEventListener('click', fecharLote);
  // clique fora só fecha se também começou fora (arrastar a seleção do texto até o fundo não perde o que foi
  // escrito) e não conta o 2º clique de um duplo clique no botão da barra que abriu a janela
  let loteDownFora = false;
  loteOverlay.addEventListener('mousedown', e => { loteDownFora = e.target === loteOverlay; });
  loteOverlay.addEventListener('click', e => { if (e.target === loteOverlay && loteDownFora && e.detail < 2) fecharLote(); });
  $('loteConfirmar').addEventListener('click', () => {
    if (!lotePend) return;
    const { modo, det, ids, barra } = lotePend;
    const aviso = t => { const m = $('loteMsg'); m.textContent = t; m.hidden = false; $('loteObs').focus(); };
    if (!barra.isConnected || !barra.querySelector(modo === 'concluir' ? '[data-lote-ok]' : '[data-lote-and]')) {
      aviso('A seleção mudou enquanto a janela estava aberta — cancele e marque de novo.');
      return;
    }
    const obs = $('loteObs').value.trim();
    if (modo === 'andamento' && !obs) { aviso('Escreve o que aconteceu — é isso que vai pro histórico.'); return; }
    fecharLote();   // o andamento do lote aparece na própria barra do grupo ("Concluindo 1 de N…")
    if (modo === 'concluir') concluirLote(det, ids, barra, obs);
    else andamentoLote(det, ids, barra, obs);
  });

  // o progresso do grupo, como na Agenda: um pedaço por tarefa (até 12) ou a barrinha
  function progresso(feitos, total){
    if (total > 12) return '<span class="te-minibar" aria-hidden="true"><i style="width:' + Math.round(feitos / total * 100) + '%"></i></span>';
    return '<span class="te-segs" aria-hidden="true">' + Array.from({ length: total }, (_, i) => '<i' + (i < feitos ? ' class="on"' : '') + '></i>').join('') + '</span>';
  }
  function menorPrazo(itens){ const ps = itens.map(t=>t.prazo).filter(Boolean).sort(); return ps[0] || ''; }
  const STATUS_LBL = { pendente:'Pendente', em_andamento:'Em andamento', concluida:'Concluído' };
  function statusPill(s){
    if (s==='concluida') return '<span class="pill pill-ok">Concluído</span>';
    if (s==='em_andamento') return '<span class="pill pill-and">Em andamento</span>';
    return '<span class="pill pill-pend">Pendente</span>';
  }
  function fmtDataHora(iso){ if(!iso) return ''; const d=new Date(iso); return d.toLocaleDateString('pt-BR')+' '+d.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'}); }

  // ==================== DETALHE DA TAREFA ====================
  const detOverlay = $('detOverlay');
  let procAtual = null;
  $('detClose').addEventListener('click', fecharDetalhe);
  detOverlay.addEventListener('click', e => { if (e.target === detOverlay) fecharDetalhe(); });
  $('dAddAnd').addEventListener('click', addAndamento);
  // desligado enquanto grava, como na Agenda: dois cliques seguidos gravavam a mudança e a linha do histórico duas vezes
  $('dSalvar').addEventListener('click', async () => {
    const b = $('dSalvar'); if (b.disabled) return;
    b.disabled = true;
    try { await salvarDetalhe(); } finally { b.disabled = false; }
  });
  $('dBtnConcluir').addEventListener('click', concluirProc);
  $('dBtnReabrir').addEventListener('click', reabrirProc);
  $('dExcluir').addEventListener('click', excluirProc);

  // ---------- cobrar à parte (serviço extra → fila de Faturáveis) ----------
  let catalogoServ = null;   // servicos_avulsos ativos, carregado uma vez por sessão
  async function carregarCatalogo(){
    if (catalogoServ) return catalogoServ;
    const { data, error } = await supabase.from('servicos_avulsos').select('id, nome, valor_padrao, setor').eq('ativo', true).order('nome');
    if (error) { console.warn('Catálogo de serviços avulsos indisponível: ' + error.message); return []; }
    catalogoServ = data || [];
    return catalogoServ;
  }
  function montarSelectServ(lista){
    const sel = $('dCobServ');
    const doSetor = lista.filter(s => s.setor === SETOR);
    const outros = lista.filter(s => s.setor !== SETOR);
    const opt = s => '<option value="'+escA(s.id)+'" data-valor="'+escA(s.valor_padrao ?? '')+'" data-nome="'+escA(s.nome)+'">'+esc(s.nome)+(s.valor_padrao != null ? ' — '+fmtBRL(s.valor_padrao) : '')+'</option>';
    sel.innerHTML =
      (doSetor.length ? '<optgroup label="'+escA(SETOR_LBL[SETOR] || SETOR)+'">'+doSetor.map(opt).join('')+'</optgroup>' : '') +
      (outros.length ? '<optgroup label="Outros setores">'+outros.map(opt).join('')+'</optgroup>' : '') +
      '<option value="">Outro (descrever)</option>';
    sel.value = '';
  }
  // faturável vivo (não descartado) já ligado à tarefa — evita cobrar duas vezes o mesmo serviço
  async function faturavelDaTarefa(id){
    const { data } = await supabase.from('faturaveis').select('id, descricao, valor, status, competencia_boleto')
      .eq('tarefa_id', id).neq('status', 'descartado').order('criado_em', { ascending: false }).limit(1).maybeSingle();
    return data || null;
  }
  const FAT_STATUS_LBL = f => f.status === 'no_boleto' ? 'no boleto de ' + String(f.competencia_boleto || '').split('-').reverse().join('/')
    : f.status === 'lancado' ? 'lançado no Conta Azul' : 'na fila de Faturáveis';
  function prepararCobranca(t, fatExist){
    const bloco = $('dCob'), chk = $('dCobChk'), aviso = $('dCobAviso'), box = $('dCobBox');
    chk.checked = false; box.classList.remove('is-open');
    $('dCobDesc').value = ''; $('dCobValor').value = ''; $('dCobDest').value = 'boleto';
    if ($('dCobServ').options.length) $('dCobServ').value = '';
    if (t.status === 'concluida') { bloco.style.display = 'none'; return; }
    bloco.style.display = 'block';
    if (!t.cliente_id) {
      chk.disabled = true;
      aviso.textContent = 'Tarefa sem cliente — vincule um cliente pra poder cobrar à parte.';
    } else if (fatExist) {
      chk.disabled = true;
      aviso.textContent = 'Já cobrado à parte: ' + fatExist.descricao + ' · ' + fmtBRL(fatExist.valor) + ' (' + FAT_STATUS_LBL(fatExist) + '). Outro serviço nesta tarefa? Use o + Faturável manual em Financeiro → Faturáveis.';
    } else {
      chk.disabled = false;
      aviso.textContent = 'Serviço extra (alteração, certidão, 2ª via, parcelamento…): marque e, ao concluir, ele entra na fila de Faturáveis do Financeiro.';
    }
  }
  $('dCobChk').addEventListener('change', async () => {
    const on = $('dCobChk').checked;
    $('dCobBox').classList.toggle('is-open', on);
    if (!on) return;
    // monta o select uma vez só: remarcar a caixa não pode descartar o serviço escolhido
    if (!$('dCobServ').options.length) montarSelectServ(await carregarCatalogo());
    if (!$('dCobDesc').value.trim()) $('dCobDesc').value = (procAtual && procAtual.titulo) || '';
    $('dCobValor').focus();
  });
  $('dCobServ').addEventListener('change', () => {
    const o = $('dCobServ').selectedOptions[0];
    if (!o || !o.value) return;
    $('dCobDesc').value = o.dataset.nome || $('dCobDesc').value;
    if (o.dataset.valor !== '') $('dCobValor').value = Number(o.dataset.valor).toFixed(2);
  });
  // devolve null (não cobrar), um objeto (cobrar) ou false (inválido — já avisou)
  function lerCobranca(t){
    if (!$('dCobChk').checked) return null;
    if (!t.cliente_id) { alert('Esta tarefa não tem cliente — não dá pra cobrar à parte.'); return false; }
    const valor = Number($('dCobValor').value);
    const descricao = $('dCobDesc').value.trim();
    if (!(valor > 0)) { alert('Informe o valor do serviço cobrado à parte (maior que zero).'); $('dCobValor').focus(); return false; }
    if (!descricao) { alert('Descreva o serviço cobrado à parte.'); $('dCobDesc').focus(); return false; }
    return {
      cliente_id: t.cliente_id, tarefa_id: t.id, servico_id: $('dCobServ').value || null,
      setor: SETOR, descricao, valor, executado_por: nomePorEmail(usuarioEmail) || usuarioNome, executado_em: hojeStr,
      destino: $('dCobDest').value === 'avulso' ? 'avulso' : 'boleto', status: 'a_faturar'
    };
  }

  function fecharDetalhe(){ detOverlay.classList.remove('is-open'); procAtual = null; $('dNovoAnd').value = ''; $('dCobChk').checked = false; $('dCobBox').classList.remove('is-open'); }

  async function abrirDetalhe(id){
    const t = tarefas.find(x => x.id === id);
    if (!t) return;
    procAtual = t;
    const concl = t.status === 'concluida';
    falarNoChat.mostrar(t);
    $('dTipo').textContent = t.titulo || 'Tarefa';
    // sem a empresa na tarefa, a única da transição (22/12/2026): a ficha e os atalhos abrem nela
    const e = empresaNaTela(t, transicoes), daTransicao = e?.de === 'transicao', fichaDe = t.cliente_id || (daTransicao ? e.id : null);
    $('dEmpresa').textContent = (daTransicao ? e.nome + ' (a da transição)' : t.clientes?.nome_principal || C.semClienteDetalhe) + (t.competencia_fiscal ? ' · competência ' + t.competencia_fiscal : '');
    // a ficha da empresa da tarefa, a um clique (20/12/2026: a regra 2d)
    $('dFichaLink').hidden = !fichaDe;
    if (fichaDe) $('dFichaLink').href = FICHA_DA_EMPRESA + '?id=' + encodeURIComponent(fichaDe);
    // as telas de que a tarefa fala, já na empresa e no mês dela (21/12/2026, o Samuel: "é sobre o sistema ser inteligente e
    // gerar atalhos pra gente"; assets/js/atalhos-tarefa.js); a ficha já tem o link de cima
    { const ir = atalhosDe(t, { sem: ['ficha'] }); $('dAtalhos').innerHTML = htmlDosAtalhos(ir, { rotulo: 'Ir para' }); $('dAtalhos').hidden = !ir.length; }
    $('dResp').value = t.responsavel || '';
    $('dPrazo').value = t.prazo ? String(t.prazo).slice(0,10) : '';
    $('dPrioridade').value = t.prioridade || 'media';
    $('dFaturavel').checked = !!t.faturavel;
    { const ds = $('dSetor'); ds.innerHTML = Object.keys(SETOR_LBL).map(x => '<option value="'+x+'">'+SETOR_LBL[x]+'</option>').join(''); if (t.setor && !SETOR_LBL[t.setor]) ds.insertAdjacentHTML('beforeend', '<option value="'+escA(t.setor)+'">'+esc(t.setor)+'</option>'); ds.value = t.setor || 'geral'; }
    $('dStatus').value = concl ? 'em_andamento' : (t.status || 'pendente');
    $('dDescricao').value = t.descricao || '';
    // a lista da descrição (☐/☑, checklist.js): cada marcação grava na hora, sem precisar do Salvar
    montarChecklist($('dChecklist'), { area: $('dDescricao'), salvar: async v => {
      const descricao = v.trim() || null;
      const { error } = await supabase.from('tarefas').update({ descricao }).eq('id', t.id);
      if (error) throw error;
      t.descricao = descricao;
      render();
    } });
    const banner = $('dConcBanner');
    banner.style.display = concl ? 'block' : 'none';
    if (concl) banner.textContent = 'Concluído em ' + fmtDataHora(t.concluida_em) + (t.concluida_por ? ' por ' + quemFez(t.concluida_por) : '');
    $('dStatusWrap').style.display = concl ? 'none' : 'flex';
    $('dBtnConcluir').style.display = concl ? 'none' : 'inline-flex';
    $('dBtnReabrir').style.display = concl ? 'inline-flex' : 'none';
    prepararCobranca(t, null);
    detOverlay.classList.add('is-open');
    // tarefa reaberta que já tem cobrança: trava a caixa assim que a consulta voltar
    if (!concl && t.cliente_id) faturavelDaTarefa(id).then(f => { if (f && procAtual && procAtual.id === id) prepararCobranca(t, f); });
    await renderTimeline(id);
  }

  function renderTimeline(id){
    return pintarAndamento($('dTimeline'), { quando: fmtDataHora,
      ler: () => supabase.from('tarefa_historico').select('*').eq('tarefa_id', id).order('created_at', { ascending: false }) });
  }

  async function addAndamento(){
    if (!procAtual) return;
    const id = procAtual.id;
    const inp = $('dNovoAnd');
    const txt = inp.value.trim();
    if (!txt) { alert('Escreva o andamento.'); inp.focus(); return; }
    const btn = $('dAddAnd'); btn.disabled = true; btn.textContent = 'Salvando…';
    const { error } = await supabase.from('tarefa_historico').insert({ tarefa_id: id, descricao: txt, autor: usuarioEmail });
    btn.disabled = false; btn.textContent = 'Adicionar andamento';
    if (error) { alert('Não consegui adicionar o andamento: ' + erroEmPortugues(error) + '. O texto ficou no campo: tente de novo.'); return; }
    inp.value = '';
    if (procAtual && procAtual.id === id) await renderTimeline(id);
  }

  async function salvarDetalhe(){
    if (!procAtual) return;
    const id = procAtual.id;
    const concl = procAtual.status === 'concluida';
    const novoStatus = $('dStatus').value;
    const patch = {
      responsavel: $('dResp').value.trim() || null,
      prazo: $('dPrazo').value || null,
      prioridade: $('dPrioridade').value,
      setor: $('dSetor').value,
      faturavel: $('dFaturavel').checked,
      descricao: $('dDescricao').value.trim() || null
    };
    const setorMudou = patch.setor !== (procAtual.setor || 'geral');
    // 💰 faturável sem empresa não concluiria (a cobrança vai pra empresa da tarefa): barra antes de gravar
    if (!concl && patch.faturavel && !procAtual.cliente_id) { alert(FATURAVEL_SEM_EMPRESA_AQUI); return; }
    if (!concl) patch.status = novoStatus;
    const statusMudou = !concl && procAtual.status !== novoStatus;
    const { error } = await supabase.from('tarefas').update(patch).eq('id', id);
    if (error) { alert('Não consegui salvar a tarefa: ' + erroEmPortugues(error) + '. O que você mudou ficou na tela: tente de novo.'); return; }
    if (statusMudou) await supabase.from('tarefa_historico').insert({ tarefa_id: id, descricao: 'Status alterado para: ' + STATUS_LBL[novoStatus] + '.', autor: usuarioEmail });
    if (setorMudou) await supabase.from('tarefa_historico').insert({ tarefa_id: id, descricao: 'Setor alterado de ' + (SETOR_LBL[procAtual.setor] || procAtual.setor || 'Geral') + ' para ' + SETOR_LBL[patch.setor] + '.', autor: usuarioEmail });
    if (!concl && $('dCobChk').checked) {
      // a cobrança à parte só vira faturável no Concluir — não fechar nem zerar o que foi preenchido
      Object.assign(procAtual, patch);
      await carregarTarefas();
      alert('Alterações salvas. A cobrança à parte só entra na fila quando você clicar em Concluir.');
      return;
    }
    fecharDetalhe();
    await carregarTarefas();
  }

  async function concluirProc(){
    if (!procAtual) return;
    const btn = $('dBtnConcluir');
    if (btn.disabled) return;      // reentrada: já está concluindo
    const t = procAtual;           // fecharDetalhe() zera procAtual — segurar a referência
    const id = t.id;
    if (t.faturavel && !t.cliente_id) { alert(FATURAVEL_SEM_EMPRESA_AQUI); return; }
    const cob = lerCobranca(t);    // valida ANTES do confirm: valor zerado não conclui
    if (cob === false) return;
    if (!(await perguntar(cob ? C.confirmConcluir + '\n\nO serviço vai pra fila de Faturáveis: ' + cob.descricao + ' · ' + fmtBRL(cob.valor) + '.' : C.confirmConcluir, { sim: 'Concluir' }))) return;
    btn.disabled = true;           // travado até o FIM da cadeia — reclique gerava faturável em dobro
    try {
      const { error } = await supabase.from('tarefas').update({ status:'concluida', concluida_em:new Date().toISOString(), concluida_por:usuarioEmail }).eq('id', id);
      if (error){ alert('Não consegui concluir a tarefa: ' + erroEmPortugues(error) + '.'); return; }
      window.dispatchEvent(new CustomEvent('mr:feito', { detail: { n: 1 } }));   // o assistente comemora
      await supabase.from('tarefa_historico').insert({ tarefa_id:id, descricao:C.historicoConcluida, autor:usuarioEmail });
      try { await _avisarDependentes(t); } catch (e) { console.warn('dependentes', e); }
      if (cob) {
        const ja = await faturavelDaTarefa(id);
        if (ja) {
          alert('Esta tarefa já tem cobrança à parte (' + ja.descricao + ' · ' + fmtBRL(ja.valor) + ', ' + FAT_STATUS_LBL(ja) + ') — não criei outra.');
        } else {
          // a conclusão já valeu; se a fila falhar, o caminho de recuperação é o + Faturável manual
          const { error: eFat } = await supabase.from('faturaveis').insert(cob);
          if (eFat) alert('Tarefa concluída, mas a cobrança à parte NÃO entrou na fila: ' + erroEmPortugues(eFat) + '.\nRegistre pelo "+ Faturável manual" em Financeiro → Faturáveis.');
          else await supabase.from('tarefa_historico').insert({ tarefa_id:id, descricao:'Marcada como cobrável: ' + cob.descricao + ' · ' + fmtBRL(cob.valor), autor:usuarioEmail });
        }
      }
      fecharDetalhe();
      await carregarTarefas();
    } finally {
      btn.disabled = false;
    }
  }

  // tarefa reaberta/excluída: cobrança ainda na fila é cancelada (o serviço "executado" deixou de valer);
  // cobrança que já foi pro boleto ou pro Conta Azul fica — e a pessoa é avisada pra conferir no Financeiro
  async function tratarFaturavelAoDesfazer(id, motivo){
    const f = await faturavelDaTarefa(id);
    if (!f) return;
    if (f.status === 'a_faturar') {
      const { error } = await supabase.from('faturaveis').update({ status:'descartado', obs: motivo, atualizado_em: new Date().toISOString() }).eq('id', f.id).eq('status', 'a_faturar');
      if (!error) await supabase.from('tarefa_historico').insert({ tarefa_id:id, descricao:'Cobrança à parte cancelada (' + motivo.toLowerCase() + '): ' + f.descricao + ' · ' + fmtBRL(f.valor), autor:usuarioEmail });
    } else {
      alert('Atenção: a cobrança à parte desta tarefa (' + f.descricao + ' · ' + fmtBRL(f.valor) + ') já está ' + FAT_STATUS_LBL(f) + ' — confira em Financeiro → Faturáveis.');
    }
  }

  async function reabrirProc(){
    if (!procAtual) return;
    const id = procAtual.id;
    const { error } = await supabase.from('tarefas').update({ status:'em_andamento', concluida_em:null, concluida_por:null }).eq('id', id);
    if (error){ alert('Não consegui reabrir a tarefa: ' + erroEmPortugues(error) + '.'); return; }
    await supabase.from('tarefa_historico').insert({ tarefa_id:id, descricao:C.historicoReaberta, autor:usuarioEmail });
    await tratarFaturavelAoDesfazer(id, 'Tarefa reaberta');
    fecharDetalhe();
    await carregarTarefas();
  }

  async function excluirProc(){
    if (!procAtual) return;
    const id = procAtual.id;
    const f = procAtual.cliente_id ? await faturavelDaTarefa(id) : null;
    const extra = f ? '\n\nAtenção: esta tarefa tem cobrança à parte (' + f.descricao + ' · ' + fmtBRL(f.valor) + ', ' + FAT_STATUS_LBL(f) + ').' + (f.status === 'a_faturar' ? ' Ela será cancelada junto.' : ' Ela continua no Financeiro.') : '';
    if (!(await perguntar(C.confirmExcluir + extra, { sim: 'Excluir', perigo: true }))) return;
    if (f && f.status === 'a_faturar') await tratarFaturavelAoDesfazer(id, 'Tarefa excluída');
    const { error } = await supabase.from('tarefas').delete().eq('id', id);
    if (error){ alert('Não consegui excluir a tarefa: ' + erroEmPortugues(error) + '.'); return; }
    fecharDetalhe();
    await carregarTarefas();
  }

  searchInput.addEventListener('input', render);
  filterStatus.addEventListener('change', render);
  filterResp.addEventListener('change', render);

  // ==================== ROTINAS ====================
  // Ciclo transplantado da agenda (dia útil + adiada_para) e da
  // financeiro-rotinas.html (feitaNoPeriodo, CRUD, seções).
  function periDe(r){ return r.periodicidade || 'diaria'; }

  // a regra do ciclo e do "feita" mora em assets/js/rotinas-dia.js (a mesma da agenda e do assistente do escritório)
  function feitaNoPeriodo(r){ return rotinaFeita(r, hojeD); }
  function dataGatilho(r){ return diaDaRotina(r, hojeD) || hojeD; }   // o dia dela neste período, já no dia útil
  function gatilhoChegou(r){ return periDe(r) === 'diaria' ? true : dataGatilho(r) <= hojeD; }
  const adiadaPraFrente = r => !!r.adiada_para && diaDoAdiamento(r.adiada_para) > hojeD;
  function pillTexto(r){
    const p = periDe(r);
    if (p === 'semanal') return 'Semanal · ' + (SEM_ABREV[r.dia_semana] || 'seg');
    if (p === 'mensal') return 'Mensal · dia ' + (r.dia_mes || 1) + (r.dia_util ? ' útil' : '');
    if (p === 'anual') { const a = String(r.dia_anual || '01-01').split('-').map(Number); return 'Anual · ' + pad(a[1] || 1) + '/' + pad(a[0] || 1) + (r.dia_util ? ' útil' : ''); }
    return 'Diária';
  }
  function fmtDia(d){ return d.toLocaleDateString('pt-BR', { day:'2-digit', month:'2-digit' }); }

  // devidas hoje = a lista de hoje da agenda (sem expediente zera; adiada_para manda; a que passou do dia dela sem ninguém
  // marcar segue nela, com o dia em que devia ter sido feita)
  function rotinasDevidasHoje(){ return rotinas.filter(r => r.ativo && rotinaDeHoje(r, hojeD)); }

  let rotinasErro = null;
  // a leitura que falha (19/12/2026, a regra 2f): o aviso com o Tentar de novo, e as rotinas que já estavam na tela ficam
  let rotinasLidas = false;
  async function carregarRotinas(){
    const { data, error } = await semRejeitar(supabase.from('rotinas').select('*').eq('setor', SETOR)
      .order('ordem', { ascending: true }).order('titulo', { ascending: true }));
    await esperaQuem;   // o check da rotina grava quem fez
    rotinasErro = !!error;
    if (error) {
      if (rotinasLidas) renderRotinasFaixa(); else $('teRotFaixa').innerHTML = '';
      // nas Tarefas, o aviso vai na faixa das rotinas de hoje; a lista (a tela só das rotinas, ou a janela de gerenciar aberta)
      // diz o mesmo
      if (!MODO_ROTINAS) $('teRotFaixa').insertAdjacentHTML('afterbegin', avisoDaLeitura('as rotinas', !rotinasLidas));
      refreshGerenciar();
      return;
    }
    rotinasLidas = true;
    rotinas = data || [];
    renderRotinasFaixa();
    refreshGerenciar();
  }
  // a lista de gerenciar re-renderiza quando está visível: modal aberto (setores) ou inline (modo rotinas)
  function refreshGerenciar(){ if (MODO_ROTINAS || $('rotOverlay').classList.contains('is-open')) renderRotinasGerenciar(); }

  // o Abrir da rotina com a tela dela (rotinas.link, 01/12/2026): só o endereço que passa na conferência vira link
  function irDaRotina(r){
    const href = linkDaRotina(r.link);
    if (!href) return '';
    const fora = linkDeFora(href);
    return '<a class="rt-link" style="text-decoration:none;" href="' + escF(href) + '"' + (fora ? ' target="_blank" rel="noopener noreferrer"' : '')
      + ' data-rotir="' + escF(r.id) + '" aria-label="' + escF('Abrir a tela da rotina: ' + (r.titulo || '') + (fora ? ' (abre noutra aba)' : '')) + '">abrir ↗</a>';
  }
  function renderRotinasFaixa(){
    const box = $('teRotFaixa');
    const pendentes = rotinasDevidasHoje().filter(r => !feitaNoPeriodo(r));
    if (!pendentes.length) { box.innerHTML = ''; return; }
    box.innerHTML = '<div class="te-rot-faixa">'
      + '<div class="te-rot-top"><span class="te-rot-tit">Rotinas de hoje</span><span class="te-rot-cont">' + (pendentes.length === 1 ? '1 pendente' : pendentes.length + ' pendentes') + '</span></div>'
      + pendentes.map(r =>
        '<div class="te-rot-item">'
        + '<button class="rt-check" data-marca="' + r.id + '" title="Marcar feita"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg></button>'
        + '<span class="te-rot-nome">' + escF(r.titulo)
          + (adiadaPraEste(r, hojeD) ? ' <small>↪ adiada pra hoje</small>' : rotinaParouEm(r, hojeD) ? ' <small style="color:var(--warn);">desde ' + fmtDia(rotinaParouEm(r, hojeD)) + '</small>' : '')
          + (r.responsavel ? ' <small>' + escF(r.responsavel) + '</small>' : '') + '</span>'
        + '<span class="rt-pill">' + pillTexto(r) + '</span>'
        + irDaRotina(r)
        + '<button class="rt-link" data-adia="' + r.id + '">adiar</button>'
        + '</div>').join('')
      + '</div>';
    box.querySelectorAll('[data-marca]').forEach(b => b.addEventListener('click', () => marcarRotina(b.dataset.marca)));
    box.querySelectorAll('[data-adia]').forEach(b => b.addEventListener('click', () => abrirAdiar(b.dataset.adia)));
  }

  // o que a rotina tinha antes de ser marcada: desmarcar devolve (com o vazio no lugar, a que ficou pra trás sairia de hoje)
  const rotinaAntes = new Map();
  function aoMarcar(r){
    rotinaAntes.set(String(r.id), { ultima_execucao: r.ultima_execucao || null, ultima_por: r.ultima_por || null, adiada_para: r.adiada_para || null });
    return { ultima_execucao: hojeStr, ultima_por: usuarioNome, adiada_para: null };
  }
  function aoDesmarcar(r){
    const antes = rotinaAntes.get(String(r.id));
    rotinaAntes.delete(String(r.id));
    return antes || { ultima_execucao: null, ultima_por: null };
  }
  async function marcarRotina(id){
    const r = rotinas.find(x => String(x.id) === String(id));
    if (!r) return;
    const patch = aoMarcar(r);
    Object.assign(r, patch);   // atualização otimista
    renderRotinasFaixa();
    refreshGerenciar();        // a lista (inline ou modal aberto) acompanha na hora — antes só depois do round-trip
    const { error } = await supabase.from('rotinas').update(patch).eq('id', r.id);
    if (error) { alert('Não consegui salvar a rotina: ' + erroEmPortugues(error) + '.'); await carregarRotinas(); }
    else window.dispatchEvent(new CustomEvent('mr:feito', { detail: { n: 1 } }));   // o assistente comemora
    refreshGerenciar();
  }

  // --- adiar ---
  let rotAdiando = null;
  const adiOverlay = $('adiOverlay');
  function abrirAdiar(id){
    const r = rotinas.find(x => String(x.id) === String(id));
    if (!r) return;
    rotAdiando = r;
    $('adiNome').textContent = r.titulo || '';
    const amanha = new Date(hojeD.getFullYear(), hojeD.getMonth(), hojeD.getDate() + 1);
    $('adiData').value = r.adiada_para || toYMD(diaDoAdiamento(toYMD(amanha)));   // o próximo dia útil
    $('adiQuando').textContent = avisoDoAdiamento($('adiData').value);
    $('adiAtual').textContent = r.adiada_para ? ('Adiada pra ' + r.adiada_para.split('-').reverse().join('/') + '.') : '';
    $('adiVoltar').style.display = r.adiada_para ? 'inline-flex' : 'none';
    adiOverlay.classList.add('is-open');
  }
  async function salvarAdiar(valor){
    if (!rotAdiando) return;
    const { error } = await supabase.from('rotinas').update({ adiada_para: valor }).eq('id', rotAdiando.id);
    if (error) { alert('Não consegui adiar a rotina: ' + erroEmPortugues(error) + '.'); return; }
    rotAdiando.adiada_para = valor;
    adiOverlay.classList.remove('is-open');
    rotAdiando = null;
    renderRotinasFaixa();
    refreshGerenciar();
  }
  $('adiConfirmar').addEventListener('click', () => {
    const v = $('adiData').value;
    if (!v) { alert('Escolha a data.'); $('adiData').focus(); return; }
    salvarAdiar(v);
  });
  $('adiVoltar').addEventListener('click', () => salvarAdiar(null));
  $('adiData').addEventListener('input', () => { $('adiQuando').textContent = avisoDoAdiamento($('adiData').value); });
  $('adiCancelar').addEventListener('click', () => { adiOverlay.classList.remove('is-open'); rotAdiando = null; });
  $('adiClose').addEventListener('click', () => { adiOverlay.classList.remove('is-open'); rotAdiando = null; });
  adiOverlay.addEventListener('click', e => { if (e.target === adiOverlay) { adiOverlay.classList.remove('is-open'); rotAdiando = null; } });

  // --- gerenciar (CRUD transplantado de financeiro-rotinas.html) ---
  const rotOverlay = $('rotOverlay');
  $('btnRotinas').addEventListener('click', () => { renderRotinasGerenciar(); rotOverlay.classList.add('is-open'); });
  $('rotClose').addEventListener('click', () => rotOverlay.classList.remove('is-open'));
  $('rotFechar').addEventListener('click', () => rotOverlay.classList.remove('is-open'));
  rotOverlay.addEventListener('click', e => { if (e.target === rotOverlay) rotOverlay.classList.remove('is-open'); });
  $('rotNova').addEventListener('click', () => {
    rotinaEditando = null;
    $('nvTipos').style.display = 'none';
    $('rExcluir').style.display = 'none';
    mostrarTipo('rotina');
    overlay.classList.add('is-open');
  });

  function cardRotina(r, estado, idx, total){
    const done = estado === 'feita';
    const agendada = estado === 'agendada';
    const partes = [];
    if (r.responsavel) partes.push(escF(r.responsavel));
    if (done) {
      const u = r.ultima_execucao ? new Date(String(r.ultima_execucao).slice(0,10) + 'T00:00:00') : null;
      partes.push('feito' + (u ? ' em ' + fmtDia(u) : '') + (r.ultima_por ? ' por ' + escF(r.ultima_por) : ''));
    } else if (agendada) {
      if (adiadaPraFrente(r)) partes.push('adiada pra ' + r.adiada_para.split('-').reverse().join('/'));
      else partes.push('abre ' + (periDe(r) === 'semanal' ? SEM_NOME[dataGatilho(r).getDay() || 7] : fmtDia(dataGatilho(r))));
    } else {
      const g = rotinaParouEm(r, hojeD) || dataGatilho(r);
      if (periDe(r) !== 'diaria' && g < hojeD) partes.push('desde ' + fmtDia(g));
      if (r.adiada_para) partes.push('adiada pra ' + r.adiada_para.split('-').reverse().join('/'));
    }
    const meta = '<span class="rt-pill">' + pillTexto(r) + '</span>' + (partes.length ? ' · ' + partes.join(' · ') : '');
    const check = agendada
      ? '<span class="rt-check rt-check-off" title="Abre depois"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><polyline points="12 8 12 12 14 14"/></svg></span>'
      : '<button class="rt-check' + (done ? ' is-done' : '') + '" data-tg="' + r.id + '" title="' + (done ? 'Desmarcar' : 'Marcar feito') + '"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg></button>';
    const setas = '<button class="rt-mv" data-mv="-1" data-id="' + r.id + '" title="Subir"' + (idx === 0 ? ' disabled' : '') + '>↑</button>'
      + '<button class="rt-mv" data-mv="1" data-id="' + r.id + '" title="Descer"' + (idx === total - 1 ? ' disabled' : '') + '>↓</button>';
    return '<div class="rt-item' + (done ? ' is-done' : '') + (agendada ? ' rt-agendada' : '') + '">'
      + check
      + '<div class="rt-body"><div class="rt-titulo">' + escF(r.titulo) + '</div>'
        + '<div class="rt-meta">' + meta + '</div>'
        + (r.descricao ? '<div class="rt-desc">' + escF(r.descricao) + '</div>' : '') + '</div>'
      + '<div class="rt-acoes">' + setas
        + irDaRotina(r)
        + '<button class="rt-link" data-act="editar" data-id="' + r.id + '">Editar</button>'
        + (C.recorrentes && periDe(r) === 'mensal' ? '<button class="rt-link" data-act="converter" data-id="' + r.id + '" title="Cria a tarefa recorrente equivalente e desativa a rotina">→ recorrente</button>' : '')
        + '<button class="rt-link" data-act="desativar" data-id="' + r.id + '">Pausar</button>'
        + '<button class="rt-link rt-del" data-act="excluir" data-id="' + r.id + '">Excluir</button>'
      + '</div></div>';
  }
  function cardRotinaInativa(r){
    return '<div class="rt-item rt-inativa">'
      + '<div class="rt-body"><div class="rt-titulo">' + escF(r.titulo) + '</div>'
        + '<div class="rt-meta"><span class="rt-pill">' + pillTexto(r) + '</span>' + (r.responsavel ? ' · ' + escF(r.responsavel) : '') + '</div></div>'
      + '<div class="rt-acoes">'
        + '<button class="rt-link" data-act="reativar" data-id="' + r.id + '">Reativar</button>'
        + '<button class="rt-link rt-del" data-act="excluir" data-id="' + r.id + '">Excluir</button>'
      + '</div></div>';
  }

  function renderRotinasGerenciar(){
    const box = MODO_ROTINAS ? $('grupos') : $('rotLista');   // inline no modo rotinas, modal nos setores
    if (rotinasErro && !rotinasLidas) { box.innerHTML = avisoDaLeitura('as rotinas', true); return; }
    const ativas = rotinas.filter(r => r.ativo);
    const inativas = rotinas.filter(r => !r.ativo);
    const desatualizada = () => { if (rotinasErro) box.insertAdjacentHTML('afterbegin', avisoDaLeitura('as rotinas', false)); };
    if (!ativas.length && !inativas.length) {
      box.innerHTML = MODO_ROTINAS
        ? htmlDoVazio({ titulo: 'Nenhuma rotina ainda', texto: 'A rotina volta sozinha todo dia, semana ou mês, e aparece na faixa de hoje.', acoes: [{ rotulo: C.btnNova, acao: 'nova', principal: true }] })
        : '<div class="tl-empty" style="padding:16px 4px;">Nenhuma rotina no setor ainda — crie a primeira no botão abaixo.</div>';
      desatualizada();
      return;
    }
    const feitas = [], aFazer = [], agendadas = [];
    ativas.forEach(r => {
      if (feitaNoPeriodo(r)) feitas.push(r);
      // adiada pra depois de hoje: some da faixa, então aqui também sai de "A fazer" (vira agendada)
      else if (adiadaPraFrente(r)) agendadas.push(r);
      else if (gatilhoChegou(r) || adiadaPraEste(r, hojeD) || rotinaParouEm(r, hojeD)) aFazer.push(r);
      else agendadas.push(r);
    });
    let html = '';
    const bloco = (titulo, lista, estado) => {
      if (!lista.length) return;
      html += '<div class="rt-sec-title">' + titulo + '</div>';
      html += lista.map(r => cardRotina(r, estado, ativas.indexOf(r), ativas.length)).join('');
    };
    bloco('A fazer', aFazer, 'afazer');
    bloco('Feitas no período', feitas, 'feita');
    bloco('Agendadas', agendadas, 'agendada');
    if (inativas.length) { html += '<div class="rt-sec-title">Pausadas</div>'; html += inativas.map(cardRotinaInativa).join(''); }
    box.innerHTML = html;
    desatualizada();

    box.querySelectorAll('[data-tg]').forEach(b => b.addEventListener('click', () => toggleFeitoGerenciar(b.dataset.tg)));
    box.querySelectorAll('[data-mv]').forEach(b => b.addEventListener('click', () => moverRotina(b.dataset.id, Number(b.dataset.mv))));
    box.querySelectorAll('.rt-link[data-act]').forEach(b => b.addEventListener('click', () => acaoRotina(b.dataset.act, b.dataset.id)));
  }

  async function toggleFeitoGerenciar(id){
    const r = rotinas.find(x => String(x.id) === String(id));
    if (!r) return;
    const done = feitaNoPeriodo(r);
    const patch = done ? aoDesmarcar(r) : aoMarcar(r);
    Object.assign(r, patch);
    renderRotinasGerenciar();
    renderRotinasFaixa();
    const { error } = await supabase.from('rotinas').update(patch).eq('id', r.id);
    if (error) { alert('Não consegui salvar a rotina: ' + erroEmPortugues(error) + '.'); await carregarRotinas(); renderRotinasGerenciar(); }
    else if (!done) window.dispatchEvent(new CustomEvent('mr:feito', { detail: { n: 1 } }));   // o assistente comemora
  }

  async function moverRotina(id, dir){
    const ativas = rotinas.filter(r => r.ativo);
    const i = ativas.findIndex(r => String(r.id) === String(id));
    if (i < 0) return;
    const j = i + dir;
    if (j < 0 || j >= ativas.length) return;
    [ativas[i], ativas[j]] = [ativas[j], ativas[i]];
    // reindexa a ordem de todas as ativas do setor (lista pequena)
    for (let k = 0; k < ativas.length; k++) {
      if (ativas[k].ordem !== k + 1) {
        ativas[k].ordem = k + 1;
        const { error } = await supabase.from('rotinas').update({ ordem: k + 1 }).eq('id', ativas[k].id);
        if (error) { alert('Não consegui mudar a ordem das rotinas: ' + erroEmPortugues(error) + '.'); await carregarRotinas(); renderRotinasGerenciar(); return; }
      }
    }
    rotinas.sort((a, b) => (a.ordem || 999) - (b.ordem || 999) || (a.titulo || '').localeCompare(b.titulo || ''));
    renderRotinasGerenciar();
    renderRotinasFaixa();
  }

  async function acaoRotina(act, id){
    const r = rotinas.find(x => String(x.id) === String(id));
    if (!r) return;
    if (act === 'editar') {
      rotinaEditando = r;
      $('nvTipos').style.display = 'none';
      mostrarTipo('rotina');
      $('rTitulo').value = r.titulo || '';
      // com select fixo, um responsável antigo fora da lista ganha a própria opção — editar não pode apagá-lo em silêncio
      if (C.responsaveis && r.responsavel && ![...$('rResp').options].some(o => o.value === r.responsavel)) {
        const o = document.createElement('option'); o.value = r.responsavel; o.textContent = r.responsavel; o.dataset.legado = '1'; $('rResp').appendChild(o);
      }
      $('rResp').value = r.responsavel || '';
      $('rDesc').value = r.descricao || '';
      $('rLink').value = linkDaRotina(r.link) || '';
      $('rAtivo').checked = !!r.ativo;
      $('rPeri').value = periDe(r);
      $('rDiaSemana').value = String(r.dia_semana || 1);
      $('rDiaMes').value = r.dia_mes || '';
      if (r.dia_anual) { const a = String(r.dia_anual).split('-'); $('rDiaAnualM').value = String(Number(a[0])); $('rDiaAnualD').value = String(Number(a[1])); }
      else { $('rDiaAnualM').value = '1'; $('rDiaAnualD').value = ''; }
      $('rDiaUtil').checked = !!r.dia_util;
      camposRotina();
      $('rExcluir').style.display = 'inline-flex';
      overlay.classList.add('is-open');
      return;
    }
    if (act === 'desativar') { await mutRotina({ ativo: false }, id); return; }
    if (act === 'reativar') { await mutRotina({ ativo: true }, id); return; }
    if (act === 'converter') { await converterEmRecorrente(r); return; }
    if (act === 'excluir') {
      if (!(await perguntar('Excluir a rotina “' + r.titulo + '”?', { sim: 'Excluir', perigo: true }))) return;
      const { error } = await supabase.from('rotinas').delete().eq('id', id);
      if (error) { alert('Não consegui excluir a rotina: ' + erroEmPortugues(error) + '.'); return; }
      await carregarRotinas();
      renderRotinasGerenciar();
    }
  }

  async function mutRotina(patch, id){
    const { error } = await supabase.from('rotinas').update(patch).eq('id', id);
    if (error) { alert('Não consegui salvar a rotina: ' + erroEmPortugues(error) + '.'); return; }
    await carregarRotinas();
    renderRotinasGerenciar();
  }

  // nice-to-have: rotina MENSAL → tarefa recorrente equivalente (nunca o inverso).
  // Só mensal: a geração do mês materializa apenas regras mensais — converter
  // outra periodicidade criaria regra morta e sumiria com o trabalho.
  async function converterEmRecorrente(r){
    if (!['mensal', 'anual'].includes(periDe(r))) { alert('Só rotinas mensais ou anuais viram tarefa recorrente — diárias e semanais continuam como rotina.'); return; }
    if (!(await perguntar('Converter “' + r.titulo + '” em tarefa recorrente? A recorrente equivalente é criada na base de regras e a rotina fica pausada.', { sim: 'Converter' }))) return;
    const payload = {
      setor: SETOR, titulo: r.titulo, descricao: r.descricao || null,
      responsavel: r.responsavel || null, periodicidade: periDe(r),
      dia_vencimento: periDe(r) === 'anual' ? (parseInt(String(r.dia_anual || '').slice(3), 10) || null) : (r.dia_mes || null),
      mes_vencimento: periDe(r) === 'anual' ? (parseInt(String(r.dia_anual || '').slice(0, 2), 10) || null) : null,
      dia_util: r.dia_util !== false,
      cliente_id: null, ativo: true, origem: 'manual'
    };
    const { error } = await supabase.from('tarefas_recorrentes').insert(payload);
    if (error) { alert('Não consegui criar a tarefa recorrente: ' + erroEmPortugues(error) + '.'); return; }
    const { error: e2 } = await supabase.from('rotinas').update({ ativo: false }).eq('id', r.id);
    if (e2) { alert('A tarefa recorrente foi criada, mas a rotina não pôde ser pausada: ' + erroEmPortugues(e2) + '.'); }
    await carregarRotinas();
    renderRotinasGerenciar();
    alert('Tarefa recorrente criada; a rotina foi pausada.');
  }
}

// ---- dependências entre tarefas geradas pelo mesmo processo ----
// A regra mora em tarefas-acoes.js (o assistente do escritório, ao concluir, usa a mesma)
async function _avisarDependentes(t) { return avisarDependentes(supabase, t); }
