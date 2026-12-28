// O reajuste dos honorários: a vista da aba Carteira da Precificação (comercial-precificacao.html, 22/12/2026, só os sócios) —
// a meta e quanto dela já está aceito, proposto ou na sugestão; o caminho de cada empresa (conversar, só o índice, menos de
// 12 meses, MEI); a régua de cada honorário, que se arrasta do de hoje até o motor; e o texto pro cliente. As regras em
// reajuste-anual.js. A proposta grava em revisoes_honorario (a tabela que só os sócios leem), com a marca do reajuste; nada
// vai pro cliente, pro boleto nem pro Conta Azul sozinho: o aceito passa pela janela "Reajuste aceito" da Carteira (ou, no
// índice, pelo "Marcar como aceitas") e entra no boleto quando o mês é gerado.
import {
  PASSO, CAMINHOS, INDICES, ESPELHO_DESDE, TETO_PADRAO, COLUNAS_DO_CRESCIMENTO, anoDaCampanha, vigenciaDe, mesMais, mesBR, indiceDoContrato, historicoPorPessoa,
  linhaDoReajuste, porquesDaLinha, textoDoUltimo, placar, cenarios, metaDoMotor, comRascunhos, fraseDoPlacar, escalaDaLinha, contarCaminhos, ordenarReajuste, lerValor,
  revisaoDaProposta, decisaoDaCampanha, praTrocarNoContaAzul, comunicadoDoReajuste, conviteDaConversa,
} from './reajuste-anual.js';
import { mensalidadesDoContaAzul, pessoasDasEmpresas } from './honorario-hoje.js';
import { COLUNAS_DO_PAGAMENTO, semAsColunas, porEmpresa, historicoDePagamento, textoDoHistorico } from './boletos-pagos.js';
import { avisoDaLeitura, ouvirTentar } from './leitura-falha.js';
import { erroEmPortugues } from './erro-banco.js';
import { htmlDoVazio } from './vazio.js';

const esc = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const dinheiro = v => { const x = Math.round(Number(v) * 100) / 100, i = Number.isInteger(x); return 'R$ ' + x.toLocaleString('pt-BR', { minimumFractionDigits: i ? 0 : 2, maximumFractionDigits: 2 }); };
const redondo = v => 'R$ ' + Math.round(Number(v)).toLocaleString('pt-BR');
const noCampo = v => { const x = Math.round(Number(v) * 100) / 100; return x.toLocaleString('pt-BR', { minimumFractionDigits: Number.isInteger(x) ? 0 : 2, maximumFractionDigits: 2 }); };
const porcento = v => Number(v).toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: 2 }) + '%';
const empresas = n => n + (n === 1 ? ' empresa' : ' empresas');
const semAcento = s => String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const LEI = 'https://www2.camara.leg.br/legin/fed/lei/2001/lei-10192-14-fevereiro-2001-365669-normaatualizada-pl.html';
const REGIME = { 'Simples Nacional': 'Simples', 'Lucro Presumido': 'Presumido', 'Lucro Real': 'Real' };

const CSS = `
.ra-sr { position:absolute; width:1px; height:1px; overflow:hidden; clip:rect(0 0 0 0); white-space:nowrap; }
.ra-placar { position:relative; overflow:hidden; display:grid; grid-template-columns:minmax(250px, 300px) minmax(0, 1fr); gap:6px 38px; align-items:center; margin:0 0 14px; padding:20px 26px 18px; border-radius:18px; color:#fff; background:linear-gradient(118deg, #16294A 0%, #21457A 62%, #2F63A3 100%); box-shadow:var(--shadow); }
.ra-placar::after { content:''; position:absolute; right:-90px; top:-150px; width:380px; height:380px; border-radius:50%; background:radial-gradient(circle, rgba(242,183,126,.28), rgba(242,183,126,0) 68%); pointer-events:none; }
.ra-placar > * { position:relative; z-index:1; }
.ra-eyebrow { font-size:12.5px; font-weight:600; color:#F2C89B; }
.ra-grande { font-family:var(--font-display); font-weight:600; font-size:46px; line-height:1.05; letter-spacing:-.01em; margin:2px 0 4px; font-variant-numeric:tabular-nums; }
.ra-grande small { white-space:nowrap; font-family:var(--font-body); font-size:15px; font-weight:500; color:rgba(255,255,255,.82); letter-spacing:0; }
.ra-frase { font-size:14px; color:rgba(255,255,255,.88); }
.ra-meta { display:inline-flex; align-items:center; gap:8px; margin-top:12px; font-size:13px; color:rgba(255,255,255,.82); }
.ra-meta-c { display:inline-flex; align-items:center; gap:6px; font-size:15px; font-weight:700; color:#fff; }
.ra-meta input { width:96px; padding:5px 10px; border-radius:9px; border:1px solid rgba(255,255,255,.34); background:rgba(255,255,255,.1); color:#fff; font:inherit; font-size:15px; font-weight:700; text-align:right; font-variant-numeric:tabular-nums; }
.ra-meta input:focus { outline:2px solid #F2C89B; outline-offset:1px; }
.ra-pista { position:relative; margin:28px 0 0; height:24px; border-radius:12px; background:rgba(255,255,255,.13); }
.ra-pista-seg { position:absolute; inset:0; border-radius:12px; overflow:hidden; display:flex; }
.ra-pista-seg i { display:block; height:100%; transition:width .25s ease; }
.ra-s-aceito { background:#F2B77E; } .ra-s-proposto { background:rgba(255,255,255,.82); }
.ra-s-sugestao { background:repeating-linear-gradient(-55deg, rgba(255,255,255,.44) 0 6px, rgba(255,255,255,.24) 6px 12px); }
.ra-bandeira { position:absolute; top:-26px; width:22px; height:50px; margin-left:-3px; color:#F2B77E; }
.ra-tiques { position:relative; height:34px; margin-top:6px; font-size:11.5px; color:rgba(255,255,255,.8); }
.ra-tique { position:absolute; top:0; padding-left:7px; border-left:1.5px solid rgba(255,255,255,.55); line-height:1.35; white-space:nowrap; }
.ra-tique.fim { padding:0 7px 0 0; border-left:0; border-right:1.5px solid rgba(255,255,255,.55); transform:translateX(-100%); text-align:right; }
.ra-tique b { color:#fff; font-weight:700; }
.ra-legenda { display:grid; grid-template-columns:repeat(3, minmax(0, 1fr)); gap:10px; margin-top:8px; }
.ra-leg { display:flex; gap:10px; align-items:flex-start; text-align:left; padding:7px 12px 8px; border-radius:12px; border:1px solid rgba(255,255,255,.18); background:rgba(255,255,255,.07); color:#fff; font:inherit; cursor:pointer; }
.ra-leg:hover { background:rgba(255,255,255,.13); } .ra-leg[aria-pressed="true"] { background:rgba(255,255,255,.2); border-color:#F2C89B; }
.ra-leg:focus-visible { outline:2px solid #F2C89B; outline-offset:2px; }
.ra-leg i { flex:none; width:14px; height:14px; border-radius:4px; margin-top:3px; }
.ra-leg b { display:block; font-size:16px; line-height:1.35; font-variant-numeric:tabular-nums; } .ra-leg span { font-size:12.5px; line-height:1.35; color:rgba(255,255,255,.84); }
.ra-indice { display:flex; flex-wrap:wrap; gap:6px 14px; align-items:baseline; margin:0 0 14px; font-size:13.5px; color:var(--text-muted); line-height:1.55; }
.ra-indice b { color:var(--text); } .ra-indice a { color:var(--brand-light); }
.ra-link { background:none; border:0; padding:2px 0; font:inherit; font-size:13px; color:var(--brand-light); cursor:pointer; text-decoration:underline; text-underline-offset:3px; }
.ra-link:hover { color:var(--text); } .ra-link:focus-visible { outline:2px solid var(--accent); outline-offset:3px; border-radius:4px; }
.ra-ajuste { display:flex; flex-wrap:wrap; gap:12px 18px; align-items:flex-end; margin:-4px 0 16px; padding:14px 16px; border:1px solid var(--border-soft); border-radius:12px; background:var(--fill-1); font-size:12.5px; color:var(--text-muted); }
.ra-ajuste[hidden] { display:none; } .ra-ajuste label { display:flex; flex-direction:column; gap:4px; } .ra-ajuste .input { width:120px; padding:7px 10px; font-size:14px; }
.ra-ajuste p { flex:1 1 280px; margin:0; line-height:1.5; }
.ra-barra { display:flex; flex-wrap:wrap; gap:10px 14px; align-items:center; margin:0 0 12px; }
.ra-focos { display:flex; flex-wrap:wrap; gap:8px; flex:1 1 560px; }
.ra-foco { display:inline-flex; align-items:baseline; gap:7px; padding:8px 14px; border-radius:999px; border:1px solid var(--border); background:var(--surface); color:var(--text-2); font:inherit; font-size:13.5px; cursor:pointer; }
.ra-foco b { color:var(--text); font-variant-numeric:tabular-nums; } .ra-foco small { color:var(--text-muted); font-size:12px; font-variant-numeric:tabular-nums; }
.ra-foco:hover { background:var(--surface-hover); } .ra-foco[aria-pressed="true"] { background:var(--brand-dark); border-color:var(--brand-dark); color:#fff; }
.ra-foco[aria-pressed="true"] b, .ra-foco[aria-pressed="true"] small { color:#fff; } .ra-foco:focus-visible { outline:2px solid var(--accent); outline-offset:2px; }
.ra-barra .input { flex:0 1 220px; min-width:150px; padding:8px 12px; font-size:13.5px; }
.ra-varias { display:flex; flex-wrap:wrap; gap:8px 14px; align-items:center; margin:0 0 12px; font-size:13.5px; color:var(--text-muted); }
.ra-varias p { margin:0; flex:1 1 320px; line-height:1.5; } .ra-varias:empty { display:none; }
.ra-lista { display:flex; flex-direction:column; gap:8px; }
.ra-linha { display:grid; grid-template-columns:minmax(0, 1.15fr) minmax(0, 1.25fr) 132px 178px; gap:6px 26px; align-items:center; padding:14px 18px; border:1px solid var(--border-soft); border-left:3px solid transparent; border-radius:14px; background:var(--surface); }
.ra-linha[data-estado="proposto"] { border-left-color:var(--brand-primary); } .ra-linha[data-estado="aceito"], .ra-linha[data-estado="feito"] { border-left-color:var(--ok); }
.ra-linha[data-estado="mantido"] { border-left-color:var(--border); }
.ra-nome { display:flex; flex-wrap:wrap; gap:4px 8px; align-items:center; font-weight:700; font-size:14.5px; line-height:1.3; }
.ra-nome a { color:var(--text); text-decoration:none; overflow-wrap:anywhere; } .ra-nome a:hover { text-decoration:underline; }
.ra-ult { font-size:12.5px; color:var(--text-muted); margin-top:3px; }
.ra-pqs { display:flex; flex-wrap:wrap; gap:5px 12px; margin-top:6px; font-size:12.5px; color:var(--text-2); }
.ra-pq::before { content:'▲'; font-size:9px; margin-right:5px; color:var(--sol); vertical-align:1px; } .ra-pq.desce { color:var(--text-muted); } .ra-pq.desce::before { content:'▼'; color:var(--text-dim); }
.ra-pq.faz::before { content:'●'; font-size:8px; }
.ra-pg::before { content:''; display:inline-block; width:8px; height:8px; margin-right:6px; border-radius:50%; background:var(--text-dim); vertical-align:1px; }
.ra-pg.ok::before { background:var(--ok); } .ra-pg.warn::before { background:var(--warn); } .ra-pg.err::before { background:var(--err); } .ra-pg.err { color:var(--err); font-weight:600; }
.ra-regua { position:relative; --t:20px; padding:19px 0 20px; min-width:0; }
.ra-regua input[type="range"] { -webkit-appearance:none; appearance:none; display:block; width:100%; height:20px; margin:0; background:transparent; cursor:grab; }
.ra-regua input[type="range"]:active { cursor:grabbing; }
.ra-regua input[type="range"]::-webkit-slider-runnable-track { height:8px; border-radius:4px; background:linear-gradient(90deg, var(--brand-primary) 0, var(--brand-primary) calc(var(--v) * (100% - var(--t)) + var(--t) / 2), var(--fill-3) 0); }
.ra-regua input[type="range"]::-webkit-slider-thumb { -webkit-appearance:none; appearance:none; width:20px; height:20px; margin-top:-6px; border-radius:50%; border:3px solid var(--surface); background:var(--sol-forte); box-shadow:0 1px 4px rgba(0,0,0,.45); }
.ra-regua input[type="range"]::-moz-range-track { height:8px; border-radius:4px; background:var(--fill-3); } .ra-regua input[type="range"]::-moz-range-progress { height:8px; border-radius:4px; background:var(--brand-primary); }
.ra-regua input[type="range"]::-moz-range-thumb { width:14px; height:14px; border-radius:50%; border:3px solid var(--surface); background:var(--sol-forte); }
.ra-regua input[type="range"]:focus-visible { outline:2px solid var(--accent); outline-offset:4px; border-radius:10px; }
.ra-mk { position:absolute; left:calc(var(--p) * (100% - var(--t)) + var(--t) / 2); font-size:11.5px; line-height:15px; color:var(--text-muted); white-space:nowrap; pointer-events:none; transform:translateX(-50%); }
.ra-mk::after { content:''; position:absolute; left:50%; width:1.5px; height:7px; background:var(--text-dim); }
.ra-mk.cima { top:0; } .ra-mk.cima::after { top:15px; } .ra-mk.baixo { bottom:0; } .ra-mk.baixo::after { bottom:15px; }
.ra-mk.comeco { left:0; transform:none; } .ra-mk.comeco::after { left:calc(var(--t) / 2); } .ra-mk.ponta { left:auto; right:0; transform:none; } .ra-mk.ponta::after { left:auto; right:calc(var(--t) / 2); }
.ra-mk b { color:var(--text-2); font-weight:600; }
.ra-sem { font-size:13px; color:var(--text-muted); line-height:1.5; }
.ra-vai { display:flex; align-items:center; gap:12px; font-size:15px; font-variant-numeric:tabular-nums; color:var(--text-muted); } .ra-vai b { font-size:19px; color:var(--text); }
.ra-campo { display:flex; align-items:center; gap:6px; font-size:13px; color:var(--text-muted); } .ra-campo .input { width:100%; padding:7px 10px; font-size:16px; font-weight:700; text-align:right; font-variant-numeric:tabular-nums; }
.ra-mais { display:block; margin-top:4px; text-align:right; font-size:12.5px; color:var(--text-muted); font-variant-numeric:tabular-nums; }
.ra-acoes { display:flex; flex-direction:column; align-items:stretch; gap:6px; } .ra-acoes .btn { justify-content:center; white-space:nowrap; }
.ra-acoes-l { display:flex; flex-wrap:wrap; justify-content:center; gap:2px 12px; font-size:12.5px; } .ra-acoes-l .ra-link { font-size:12.5px; }
.ra-selo { display:block; text-align:center; font-size:13px; font-weight:700; color:var(--text-2); line-height:1.35; } .ra-selo.ok { color:var(--ok); } .ra-selo small { display:block; font-weight:500; color:var(--text-muted); font-size:12px; }
.ra-erro { grid-column:1 / -1; font-size:12.5px; color:var(--err); } .ra-erro:empty { display:none; }
.ra-det { grid-column:1 / -1; display:grid; grid-template-columns:minmax(0, 1fr) minmax(0, 1fr); gap:14px 26px; margin-top:8px; padding-top:14px; border-top:1px solid var(--border-soft); font-size:13.5px; line-height:1.55; color:var(--text-2); }
.ra-det h4 { margin:0 0 6px; font-size:13px; color:var(--text); } .ra-det ul { margin:0; padding-left:18px; } .ra-det li { margin:3px 0; }
.ra-antes { grid-column:1 / -1; display:flex; flex-wrap:wrap; gap:8px; align-items:center; } .ra-det .ra-antes h4 { margin:0 4px 0 0; }
.ra-ch { display:inline-flex; align-items:center; gap:7px; max-width:100%; padding:4px 11px 4px 9px; border-radius:999px; border:1px solid var(--border); background:var(--surface); color:var(--text); font:inherit; font-size:12.5px; line-height:1.4; text-align:left; text-decoration:none; }
.ra-ch::before { content:''; flex:none; width:8px; height:8px; border-radius:50%; background:var(--text-dim); } .ra-ch.err::before { background:var(--err); } .ra-ch.warn::before { background:var(--warn); } .ra-ch.ok::before { background:var(--ok); }
.ra-ch.ok { color:var(--ok); font-weight:600; } a.ra-ch, button.ra-ch { cursor:pointer; } a.ra-ch:hover, button.ra-ch:hover { background:var(--surface-hover); } .ra-ch:focus-visible { outline:2px solid var(--accent); outline-offset:2px; }
.ra-det textarea { width:100%; min-height:190px; font-size:13px; line-height:1.5; } .ra-det-b { display:flex; flex-wrap:wrap; gap:8px 12px; align-items:center; margin-top:8px; }
.ra-ca { margin:18px 0 0; padding:14px 18px; border:1px solid var(--border-soft); border-radius:14px; background:var(--fill-1); font-size:13.5px; color:var(--text-2); } .ra-ca h3 { margin:0 0 4px; font-size:15px; font-family:var(--font-body); }
.ra-ca ul { margin:8px 0; padding-left:18px; } .ra-ca li { margin:3px 0; font-variant-numeric:tabular-nums; } .ra-ca:empty { display:none; }
.ra-fita { position:sticky; top:var(--ra-topo, 70px); z-index:20; height:0; } .ra-fita[hidden] { display:none; }
.ra-fita-d { display:flex; align-items:center; gap:14px; padding:9px 18px; border-radius:0 0 14px 14px; color:#fff; background:linear-gradient(118deg, #16294A, #21457A 62%, #2F63A3); box-shadow:var(--shadow-lg); font-size:13.5px; font-variant-numeric:tabular-nums; }
.ra-fita-d b { font-size:15px; } .ra-fita-p { position:relative; flex:1; height:10px; border-radius:5px; background:rgba(255,255,255,.16); overflow:hidden; display:flex; } .ra-fita-p i { height:100%; transition:width .2s ease; }
.ra-aviso { position:fixed; left:50%; bottom:22px; transform:translateX(-50%); z-index:60; display:flex; gap:14px; align-items:center; width:max-content; max-width:min(92vw, 640px); padding:11px 18px; border-radius:12px; background:var(--pop); border:1px solid var(--border); color:var(--text); box-shadow:var(--shadow-lg); font-size:14px; } .ra-aviso[hidden] { display:none; }
@media (max-width: 980px) { .ra-placar { grid-template-columns:minmax(0, 1fr); } }
@media (max-width: 1080px) { .ra-linha { grid-template-columns:minmax(0, 1fr) 132px 178px; } .ra-regua, .ra-meio { grid-column:1 / -1; grid-row:2; } }
@media (max-width: 720px) { .ra-placar { padding:18px 16px 16px; } .ra-grande { font-size:36px; } .ra-legenda { gap:8px; } .ra-leg { flex-direction:column; gap:4px; padding:8px 9px; } .ra-leg i { margin:0; } .ra-leg b { font-size:14px; } .ra-leg span { font-size:11.5px; } .ra-linha { grid-template-columns:minmax(0, 1fr) minmax(0, 1fr); padding:14px; } .ra-emp { grid-column:1 / -1; } .ra-regua, .ra-meio { grid-row:auto; } .ra-det { grid-template-columns:minmax(0, 1fr); } .ra-barra .input { flex:1 1 100%; } .ra-focos { flex:1 1 100%; } .ra-tiques { height:66px; font-size:11px; } .ra-tique + .ra-tique { padding-top:32px; } .ra-mk.aperta { display:none; } }
@media (prefers-reduced-motion: reduce) { .ra-pista-seg i, .ra-fita-p i { transition:none; } }
`;

const BANDEIRA = '<svg viewBox="0 0 22 50" fill="none" aria-hidden="true"><path d="M3 2v46" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><path d="M4 3.5 20 9.5 4 16z" fill="currentColor"/></svg>';

// montarReajuste(op) → { mostrar, mudou }. op: { lugar, supabase, email, hoje, carteira(), empresas(), ligacoes(), revisoes(),
// calcular(respostas), foto(l), planos(l), aceitar(l, revisao), abrirRevisao(l), tarefa(l, titulo), aoMudar(clienteId, { proposta, revisao }) }
export function montarReajuste(op) {
  const { lugar, supabase, email } = op;
  if (!document.getElementById('raCss')) { const s = document.createElement('style'); s.id = 'raCss'; s.textContent = CSS; document.head.appendChild(s); }
  const ano = anoDaCampanha(op.hoje), vigencia = vigenciaDe(ano);
  const CHAVE = 'mr_reajuste:' + ano;
  const doAno = INDICES[ano] || { selic: null, ipca: null, ate: null };
  let cfg = { selic: doAno.selic, ipca: doAno.ipca, ate: doAno.ate, teto: TETO_PADRAO, meta: null };
  try {
    const g = JSON.parse(localStorage.getItem(CHAVE) || '{}');
    ['selic', 'ipca'].forEach(k => { if (g[k] === null || (Number(g[k]) > -10 && Number(g[k]) < 100)) cfg[k] = g[k] === undefined ? cfg[k] : g[k] === null ? null : Number(g[k]); });
    if (/^\d{4}-\d{2}$/.test(String(g.ate || ''))) cfg.ate = g.ate;
    if (Number(g.teto) >= 1 && Number(g.teto) <= 300) cfg.teto = Number(g.teto);
    if (Number(g.meta) > 0) cfg.meta = Number(g.meta);
  } catch (e) { /* sem o localStorage, valem os do ano */ }
  const guardarCfg = () => { try { localStorage.setItem(CHAVE, JSON.stringify(cfg)); } catch (e) { /* só nesta tela */ } };

  const st = { lido: false, lendo: false, semDominio: false, semBoletos: false, pag: new Map(), hist: new Map(), pessoa: new Map(), mensal: new Map(), propostas: new Map(), decisoes: new Map(),
    rascunhos: new Map(), forcadas: new Set(), abertas: new Set(), antes: new Map(), msg: new Map(), linhas: [], ordem: [], filtro: 'conversar', busca: '', confirmar: null, ajuste: false };
  const linhaDe = id => st.linhas.find(x => String(x.id) === String(id));

  // ---------- a leitura: o histórico do Conta Azul e o que cresceu no Domínio ----------
  const tudo = async montar => { const { data, error } = await supabase.todasLinhas(montar); if (error) throw error; return data || []; };
  async function ler() {
    if (st.lendo) return;
    st.lendo = true;
    const clis = op.empresas(), ids = clis.map(c => c.id);
    const lotes = []; for (let i = 0; i < ids.length; i += 40) lotes.push(ids.slice(i, i + 40));
    try {
      const [parcelas, dominio, boletos] = await Promise.all([
        tudo(() => supabase.from('vw_ca_classificada').select('id, natureza, fornecedor_cliente_id, fornecedor_cliente_nome, descricao, total, status, data_vencimento, data_competencia, categorias')
          .eq('natureza', 'receita').in('cat', ['HONORÁRIOS MENSAIS', 'MEI - CONTRATOS']).gte('data_competencia', ESPELHO_DESDE + '-01').lte('data_competencia', mesMais(vigencia, 2) + '-28').order('id')),
        Promise.all(lotes.map(l => tudo(() => supabase.from('dominio_mensal').select('codigo, ' + COLUNAS_DO_CRESCIMENTO).in('cliente_id', l).gte('competencia', mesMais(String(op.hoje).slice(0, 7), -14)).order('codigo').order('competencia'))))
          .then(x => x.flat(), () => null),
        // quem paga em dia, pelo Conta Azul (22/12/2026): sem as colunas no banco, a vista fica sem isso, sem aviso
        tudo(() => supabase.from('cobrancas_mensais').select(COLUNAS_DO_PAGAMENTO).not('ca_situacao', 'is', null).order('id')).catch(e => (semAsColunas(e) ? [] : null)),
      ]);
      st.semBoletos = !boletos;
      st.pag = new Map([...porEmpresa(boletos)].map(([id, l]) => [id, textoDoHistorico(historicoDePagamento(l, op.hoje), { valor: true })]).filter(([, t]) => t));
      const mens = mensalidadesDoContaAzul(parcelas.filter(p => p.status !== 'LOST'));
      st.hist = historicoPorPessoa(mens);
      st.pessoa = pessoasDasEmpresas(clis, mens, op.ligacoes());
      st.semDominio = !dominio;
      st.mensal = new Map();
      (dominio || []).forEach(m => { const a = st.mensal.get(m.cliente_id) || []; a.push(m); st.mensal.set(m.cliente_id, a); });
      st.lido = true;
    } finally { st.lendo = false; }
  }
  function refazer() {
    const { propostas, decisoes } = op.revisoes(vigencia);
    st.propostas = propostas; st.decisoes = decisoes;
    st.linhas = op.carteira().map(montar);
    if (!contarCaminhos(st.linhas)[st.filtro] && !['todas', 'aceito', 'proposto', 'aberto'].includes(st.filtro)) st.filtro = 'todas';
  }
  function montar(l) {
    const id = l.cliente.id;
    return linhaDoReajuste(l, { vigencia, indice: indiceDoContrato(cfg), teto: cfg.teto, meses: st.hist.get(st.pessoa.get(id)) || null, mensal: st.mensal.get(id) || null,
      hoje: op.hoje, proposta: st.propostas.get(id) || null, decisao: st.decisoes.get(id) || null });
  }

  // ---------- o que está na régua ----------
  // o valor da linha agora: o rascunho (arrastado e não guardado), a proposta, a sugestão ou o de hoje
  const valorDe = x => (st.rascunhos.has(x.id) ? st.rascunhos.get(x.id) : x.estado === 'proposto' ? x.para : x.sugerida != null ? x.sugerida : x.valor);
  const mostraRegua = x => (x.estado === 'aberto' || x.estado === 'proposto') && x.valor > 0 && x.caminho !== 'mei' && (x.caminho !== 'novo' || x.estado === 'proposto' || st.forcadas.has(x.id));
  const metaDe = () => cfg.meta || metaDoMotor(cenarios(st.linhas));
  // a proposta que está sendo arrastada também conta no placar
  const linhasDoPlacar = () => comRascunhos(st.linhas, st.rascunhos).map(x => (x.estado === 'proposto' && st.rascunhos.has(x.id) ? { ...x, para: st.rascunhos.get(x.id) } : x));

  // ---------- o alto: a meta ----------
  const larguras = (p, fim) => ({ aceito: 100 * Math.max(0, p.aceito.soma) / fim, proposto: 100 * Math.max(0, p.proposto.soma) / fim, sugerido: 100 * Math.max(0, p.sugerido.soma) / fim });
  function htmlDoPlacar() {
    const p = placar(linhasDoPlacar(), metaDe()), cen = cenarios(st.linhas), fim = Math.max(p.meta, p.total, cen.motor.soma, 1), w = larguras(p, fim);
    const tique = (soma, texto) => { const q = 100 * soma / fim; return soma > 0 ? '<span class="ra-tique' + (q > 62 ? ' fim' : '') + '" style="left:' + q.toFixed(2) + '%">' + texto + '<br><b>+ ' + redondo(soma) + '</b></span>' : ''; };
    const leg = (f, classe, nome, v) => '<button type="button" class="ra-leg" data-foco="' + f + '" aria-pressed="' + (st.filtro === f) + '"><i class="' + classe + '"></i><span><b>+ ' + redondo(v.soma) + '</b>' + nome + ' · ' + empresas(v.n) + '</span></button>';
    return '<div class="ra-alto"><div class="ra-eyebrow">Reajuste de ' + ano + ', a partir de ' + mesBR(vigencia) + '</div>'
      + '<div class="ra-grande">+ ' + redondo(p.total) + ' <small>por mês</small></div><div class="ra-frase">' + esc(fraseDoPlacar(p)) + '</div>'
      + '<label class="ra-meta">A meta por mês <span class="ra-meta-c">R$ <input id="raMeta" inputmode="numeric" autocomplete="off" value="' + noCampo(p.meta) + '" title="' + esc(cfg.meta ? 'A meta que você pôs, guardada neste navegador.' : 'Sem uma meta sua, vale a carteira toda no motor. Digite a sua: fica só neste navegador.') + '"></span></label></div>'
      + '<div class="ra-trilho"><div class="ra-pista" role="img" aria-label="' + esc('Aceito ' + redondo(p.aceito.soma) + ', proposto ' + redondo(p.proposto.soma) + ' e na sugestão ' + redondo(p.sugerido.soma) + ', de uma meta de ' + redondo(p.meta) + ' por mês') + '">'
      + '<div class="ra-pista-seg"><i class="ra-s-aceito" style="width:' + w.aceito.toFixed(2) + '%"></i><i class="ra-s-proposto" style="width:' + w.proposto.toFixed(2) + '%"></i><i class="ra-s-sugestao" style="width:' + w.sugerido.toFixed(2) + '%"></i></div>'
      + '<span class="ra-bandeira" style="left:' + (100 * p.meta / fim).toFixed(2) + '%">' + BANDEIRA + '</span></div>'
      + '<div class="ra-tiques" aria-hidden="true">' + tique(cen.indice.soma, 'só o índice em todas') + tique(cen.motor.soma, 'todas no motor') + '</div>'
      + '<div class="ra-legenda">' + leg('aceito', 'ra-s-aceito', 'aceito', p.aceito) + leg('proposto', 'ra-s-proposto', 'proposto', p.proposto) + leg('aberto', 'ra-s-sugestao', 'na sugestão', p.sugerido) + '</div></div>';
  }
  // o desenho novo por cima do que está na tela, sem trocar os elementos: a barra anda e o foco fica onde está
  function igualar(a, b) {
    const x = [...a.childNodes], y = [...b.childNodes];
    if (x.length !== y.length || x.some((n, i) => n.nodeName !== y[i].nodeName)) { a.replaceChildren(...y); return; }
    x.forEach((n, i) => {
      const m = y[i];
      if (n.nodeType !== 1) { if (n.data !== m.data) n.data = m.data; return; }
      for (const at of m.attributes) if (n.getAttribute(at.name) !== at.value) n.setAttribute(at.name, at.value);
      for (const at of [...n.attributes]) if (!m.hasAttribute(at.name)) n.removeAttribute(at.name);
      if (n.nodeName === 'INPUT' && n !== document.activeElement) n.value = m.value;
      igualar(n, m);
    });
  }
  function pintarPlacar() {
    const el = lugar.querySelector('#raPlacar');
    if (!el) return;
    const novo = document.createElement('div'); novo.innerHTML = htmlDoPlacar(); igualar(el, novo);
    const p = placar(linhasDoPlacar(), metaDe()), w = larguras(p, Math.max(p.meta, p.total, 1)), fita = document.createElement('div');
    fita.innerHTML = '<span><b>+ ' + redondo(p.total) + '</b> de ' + redondo(p.meta) + '</span><span class="ra-fita-p" aria-hidden="true"><i class="ra-s-aceito" style="width:' + w.aceito.toFixed(2) + '%"></i><i class="ra-s-proposto" style="width:' + w.proposto.toFixed(2) + '%"></i><i class="ra-s-sugestao" style="width:' + w.sugerido.toFixed(2) + '%"></i></span>'
      + '<span>' + (p.falta > 0 ? 'faltam ' + redondo(p.falta) : 'a meta passa') + '</span>';
    igualar(lugar.querySelector('#raFitaD'), fita);
  }

  // ---------- o índice ----------
  function htmlDoIndice() {
    const i = indiceDoContrato(cfg);
    const outro = i && (i.qual === 'selic' ? cfg.ipca : cfg.selic) != null ? ' (' + (i.qual === 'selic' ? 'o IPCA deu ' + porcento(cfg.ipca) : 'a Selic deu ' + porcento(cfg.selic)) + '; vale a maior)' : '';
    return '<span>' + (i ? 'O índice do contrato é ' + (i.qual === 'selic' ? 'a <b>Selic, ' : 'o <b>IPCA, ') + porcento(i.pct) + '</b>' + (cfg.ate ? ' nos 12 meses até ' + mesBR(cfg.ate) : '') + outro + '.' : 'Diga a Selic e o IPCA dos 12 meses, pra conta do índice.')
      + ' A conversa vai até o motor, no máximo <b>' + porcento(cfg.teto) + '</b> a mais.</span>'
      + '<button type="button" class="ra-link" id="raAjustar" aria-expanded="' + st.ajuste + '" aria-controls="raAjuste">Mudar</button>';
  }
  function htmlDoAjuste() {
    const campo = (id, rot, v, extra) => '<label>' + rot + '<input class="input" id="' + id + '" value="' + esc(v == null ? '' : v) + '" ' + (extra || 'inputmode="decimal"') + ' autocomplete="off"></label>';
    return campo('raSelic', 'Selic, 12 meses (%)', cfg.selic == null ? '' : noCampo(cfg.selic)) + campo('raIpca', 'IPCA, 12 meses (%)', cfg.ipca == null ? '' : noCampo(cfg.ipca)) + campo('raAte', 'Até o mês', cfg.ate || '', 'type="month"') + campo('raTeto', 'No máximo a mais (%)', noCampo(cfg.teto), 'inputmode="numeric"')
      + '<p>É a cláusula 11.1 do contrato do kit de boas-vindas: em janeiro, a Selic ou o IPCA do período, a que for maior. O contrato mais antigo pode não ter essa cláusula: confira o dele antes de mandar o comunicado. A Selic e o IPCA de dezembro saem em janeiro: mude aqui, e a conta de todas acompanha. O índice só vale com 12 meses do contrato ou do último reajuste (<a href="' + LEI + '" target="_blank" rel="noopener noreferrer">Lei 10.192/2001, art. 2º</a>).</p>';
  }

  // ---------- os caminhos ----------
  function htmlDosFocos() {
    const c = contarCaminhos(st.linhas);
    const bt = (f, nome, n, soma, dica) => '<button type="button" class="ra-foco" data-foco="' + f + '" aria-pressed="' + (st.filtro === f) + '"' + (dica ? ' title="' + esc(dica) + '"' : '') + '>' + nome + ' <b>' + n + '</b>' + (soma > 0 ? '<small>+ ' + redondo(soma) + '</small>' : '') + '</button>';
    return Object.entries(CAMINHOS).filter(([k]) => c[k].n).map(([k, v]) => bt(k, v.nome, c[k].n, c[k].soma, v.dica)).join('') + bt('todas', 'Todas', st.linhas.length, 0, '');
  }
  function filtradas() {
    const b = semAcento(st.busca).trim();
    return ordenarReajuste(st.linhas.filter(x => {
      if (b) return b.split(/\s+/).every(q => semAcento(x.nome + ' ' + (x.l.cliente.nome_fantasia || '')).includes(q));
      if (st.filtro === 'todas') return true;
      if (st.filtro === 'aceito') return x.estado === 'aceito' || x.estado === 'feito';
      if (st.filtro === 'proposto') return x.estado === 'proposto';
      if (st.filtro === 'aberto') return x.estado === 'aberto' && x.sugerida != null;
      return x.caminho === st.filtro;
    }));
  }

  // ---------- várias de uma vez ----------
  // as em aberto com sugestão (as da lista à vista) e as propostas do índice, que não dependem de resposta
  const prasPropor = () => st.ordem.map(linhaDe).filter(x => x && x.estado === 'aberto' && valorDe(x) > x.valor && mostraRegua(x));
  const temBoleto = x => (x.l.boletos || []).some(b => String(b.competencia) >= vigencia);
  const prasAceitar = () => st.ordem.map(linhaDe).filter(x => x && x.estado === 'proposto' && x.caminho === 'indice' && x.indice && x.para <= x.indice && !st.rascunhos.has(x.id) && !temBoleto(x));
  const somaDe = ls => ls.reduce((s, x) => s + valorDe(x) - x.valor, 0);
  function htmlDasVarias() {
    if (st.busca.trim()) return '';
    const p = prasPropor(), a = prasAceitar();
    if (st.confirmar) {
      const ls = st.confirmar === 'propor' ? p : a;
      if (ls.length) {
        return '<p role="status">' + (st.confirmar === 'propor'
          ? 'Guardar ' + ls.length + ' propostas, + ' + redondo(somaDe(ls)) + ' por mês? Nada vai pro cliente nem pro boleto: elas ficam aqui, e cada régua segue mudando.'
          : 'Marcar ' + empresas(ls.length) + ' como aceita' + (ls.length === 1 ? '' : 's') + ' a partir de ' + mesBR(vigencia) + ', + ' + redondo(somaDe(ls)) + ' por mês? O valor entra no boleto quando o mês for gerado.') + '</p>'
          + '<button type="button" class="btn btn-primary btn-sm" data-varias="sim">' + (st.confirmar === 'propor' ? 'Guardar as ' + ls.length : 'Marcar as ' + ls.length) + '</button><button type="button" class="btn btn-ghost btn-sm" data-varias="nao">Cancelar</button>';
      }
      st.confirmar = null;
    }
    if (p.length > 1) return '<p>' + (st.filtro === 'indice' ? 'Com a cláusula 11.1 no contrato, o comunicado resolve: guarde as propostas de uma vez e copie o texto de cada uma.' : st.filtro === 'conversar' ? 'As que mais mudam a conta vêm primeiro. Arraste cada régua até o valor da conversa.' : '') + '</p>'
      + '<button type="button" class="btn btn-ghost btn-sm" data-varias="propor">Propor as ' + p.length + ' de uma vez</button>';
    if (a.length > 1) return '<p>Com a cláusula 11.1 no contrato e o comunicado enviado, o índice não depende de resposta.</p><button type="button" class="btn btn-ghost btn-sm" data-varias="aceitar">Marcar as ' + a.length + ' como aceitas</button>';
    return '';
  }

  // ---------- a linha ----------
  function htmlDaRegua(x) {
    const v = valorDe(x), e = escalaDaLinha(x, v), pos = (v - e.min) / (e.max - e.min);
    const lado = p => (p < .13 ? ' comeco' : p > .87 ? ' ponta' : '');
    const mk = (p, onde, html) => '<span class="ra-mk ' + onde + lado(p) + '" style="--p:' + p.toFixed(4) + '">' + html + '</span>';
    // o índice em cima, quando o motor está longe dele; perto, embaixo, depois do de hoje (no celular não cabem os dois: fica o de hoje)
    const motorEm = e.motor == null ? null : e.motorFora ? 1 : e.motor;
    const indice = e.indice == null || x.indice === x.valor ? '' : motorEm == null || Math.abs(motorEm - e.indice) > .35 ? mk(e.indice, 'cima', 'índice <b>' + redondo(x.indice) + '</b>') : e.indice >= .25 ? mk(e.indice, 'baixo aperta', 'índice <b>' + redondo(x.indice) + '</b>') : '';
    return '<div class="ra-regua" data-regua style="--v:' + pos.toFixed(4) + '">'
      + (motorEm != null ? mk(motorEm, 'cima', 'motor <b>' + redondo(x.motor.valor) + '</b>' + (e.motorFora ? ' →' : '')) : '')
      + '<input type="range" min="' + e.min + '" max="' + e.max + '" step="' + e.passo + '" value="' + v + '" aria-label="' + esc('Honorário proposto de ' + x.nome) + '" aria-valuetext="' + esc(falado(x, v)) + '">'
      + mk(0, 'baixo', 'hoje <b>' + dinheiro(x.valor) + '</b>') + indice + '</div>';
  }
  const falado = (x, v) => dinheiro(v) + (v > x.valor ? ', ' + Math.round((v / x.valor - 1) * 100) + '% a mais' : ', o de hoje');
  const maisTxt = (x, v) => (v > x.valor ? '+' + ((v / x.valor - 1) * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + '% · + ' + dinheiro(v - x.valor) : v < x.valor ? 'abaixo do de hoje' : 'igual ao de hoje');
  function htmlDoMeio(x) {
    if (x.estado === 'aceito' || x.estado === 'feito') return '<div class="ra-meio ra-vai"><span>' + dinheiro(x.de) + '</span><span aria-hidden="true">→</span><span class="ra-sr">pra</span><b>' + dinheiro(x.para) + '</b><span>+' + ((x.para / x.de - 1) * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + '%</span></div>';
    if (x.estado === 'mantido') return '<div class="ra-meio ra-vai"><b>' + dinheiro(x.valor) + '</b><span>sem reajuste em ' + ano + '</span></div>';
    if (mostraRegua(x)) return htmlDaRegua(x);
    if (x.caminho === 'novo') return '<div class="ra-meio ra-sem">Paga ' + dinheiro(x.valor) + '. O índice vale a partir de ' + mesBR(x.apos12) + ', com os 12 meses. <button type="button" class="ra-link" data-forcar>Propor mesmo assim</button></div>';
    if (x.caminho === 'mei') return '<div class="ra-meio ra-sem">' + (x.valor ? 'Paga ' + dinheiro(x.valor) + '. ' : '') + 'O preço do MEI é o do plano.</div>';
    return '<div class="ra-meio ra-sem">O sistema não achou o honorário de hoje: sem boleto e sem mensalidade no Conta Azul.</div>';
  }
  function htmlDoValor(x) {
    if (!mostraRegua(x)) return '<div></div>';
    const v = valorDe(x);
    return '<div><label class="ra-campo">R$ <input class="input" data-valor inputmode="decimal" autocomplete="off" value="' + noCampo(v) + '" aria-label="' + esc('Honorário proposto de ' + x.nome) + '"></label><span class="ra-mais" data-mais>' + maisTxt(x, v) + '</span></div>';
  }
  function htmlDasAcoes(x) {
    const det = '<button type="button" class="ra-link" data-det aria-expanded="' + st.abertas.has(x.id) + '">' + (st.abertas.has(x.id) ? 'Fechar' : 'Detalhes') + '</button>';
    const outros = lista => '<div class="ra-acoes-l">' + lista.join('') + det + '</div>';
    if (x.estado === 'aceito') return '<div class="ra-acoes"><span class="ra-selo ok">✓ Aceito<small>' + (x.noContaAzul ? 'já no Conta Azul' : 'a partir de ' + mesBR(x.decisao.vigencia)) + '</small></span>' + outros([x.decisao.aplicado_em ? '' : '<button type="button" class="ra-link" data-aceitar>Mudar</button>']) + '</div>';
    if (x.estado === 'feito') return '<div class="ra-acoes"><span class="ra-selo ok">✓ Já no Conta Azul<small>em ' + mesBR(vigencia) + '</small></span>' + outros([]) + '</div>';
    if (x.estado === 'mantido') return '<div class="ra-acoes"><span class="ra-selo">Mantido</span>' + outros(['<button type="button" class="ra-link" data-voltar>Reabrir</button>']) + '</div>';
    if (x.estado === 'proposto') return '<div class="ra-acoes"><button type="button" class="btn btn-primary btn-sm" data-aceitar>Aceito</button>' + outros(['<button type="button" class="ra-link" data-voltar title="Volta pra sugestão">Desfazer</button>', '<button type="button" class="ra-link" data-manter title="Fica o honorário de hoje">Manter</button>']) + '</div>';
    if (x.caminho === 'mei') return '<div class="ra-acoes"><button type="button" class="btn btn-ghost btn-sm" data-revisar>Abrir o plano</button></div>';
    if (x.caminho === 'sem_valor') return '<div class="ra-acoes"><button type="button" class="btn btn-ghost btn-sm" data-revisar>Revisar</button></div>';
    if (!mostraRegua(x)) return '<div class="ra-acoes">' + outros([]) + '</div>';
    const v = valorDe(x);
    return '<div class="ra-acoes"><button type="button" class="btn btn-ghost btn-sm" data-propor' + (v > x.valor ? '' : ' disabled') + '>' + (v > x.valor ? 'Propor ' + dinheiro(v) : 'Propor') + '</button>' + outros(['<button type="button" class="ra-link" data-manter title="Fica o honorário de hoje">Manter</button>']) + '</div>';
  }
  // antes da conversa: o que está em aberto na empresa em todo o sistema (a faixa do alto da ficha, ficha-relance.js), pra não
  // chegar na reunião sem saber. Lido quando os detalhes abrem, e de novo a cada vez; o que falha é dito, nunca "nada"
  const emLista = l => (l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' e ' + l[l.length - 1]);
  function htmlDoAntes(id) {
    const a = st.antes.get(id), titulo = '<h4>Antes da conversa</h4>';
    if (!a) return titulo + '<span class="ra-sem">Vendo o que está em aberto nela…</span>';
    return titulo + a.chips.map(c => {
      const at = 'class="ra-ch ' + esc(c.tom) + '"' + (c.titulo ? ' title="' + esc(c.titulo) + '"' : '');
      return c.href ? '<a ' + at + ' href="' + esc(c.href) + '">' + esc(c.texto) + '</a>' : c.acao ? '<button type="button" ' + at + ' data-antes-acao="' + esc(c.acao) + '">' + esc(c.texto) + '</button>' : '<span ' + at + '>' + esc(c.texto) + '</span>';
    }).join('') + (a.falhas.length ? '<span class="ra-sem">Não consegui ler ' + esc(emLista(a.falhas)) + ' agora.</span><button type="button" class="ra-link" data-antes-tentar>Tentar de novo</button>' : '');
  }
  async function verAntes(id) {
    let a;
    try {
      const { lerRelance, contarTarefas, chipsDoRelance, chipsDeFora } = await import('./ficha-relance.js');
      const [lido, tarefas] = await Promise.all([lerRelance(supabase, id, op.hoje), contarTarefas(supabase, id, op.hoje)]);
      const falhas = (tarefas ? [] : ['as tarefas']).concat(lido.falhas);
      a = { falhas, chips: chipsDeFora(chipsDoRelance({ ...lido.dados, tarefas }, { hoje: op.hoje, clienteId: id, falhas }), id) };
    } catch (e) { a = { falhas: ['o que está em aberto nela'], chips: [] }; }
    st.antes.set(id, a);
    const el = elDe(id), q = el && el.querySelector('[data-antes]');
    if (!q) return;   // fecharam os detalhes no meio
    const foco = q.contains(document.activeElement);
    q.innerHTML = htmlDoAntes(id);
    if (foco) { const b = q.querySelector('a, button'); if (b) b.focus(); }
  }
  function htmlDosDetalhes(x) {
    const v = valorDe(x), ult = textoDoUltimo(x), itens = [];
    itens.push(esc(ult.longo));
    porquesDaLinha(x).forEach(p => itens.push('<b>' + esc(p.texto) + '.</b> ' + esc(p.detalhe)));
    const pg = st.pag.get(x.id);
    if (pg && pg.tom !== 'err') itens.push('<b>' + esc(pg.curto) + '.</b> ' + esc(pg.longo));   // o que ela deve está no Antes da conversa, com o caminho
    if (x.motor) itens.push('<b>O motor dá ' + redondo(x.motor.valor) + '</b>' + (x.motor.tipo === 'piso' ? ', só com o que o sistema já sabe dela.' : ', pela revisão gravada.'));
    const planos = op.planos ? op.planos(x.l) : [];
    if (planos.length) itens.push('Nos planos de contabilidade: ' + planos.map(p => esc(p.nome) + ' ' + redondo(p.honorario)).join(' · ') + '.');
    const indice = indiceDoContrato(cfg);
    const com = v > x.valor && indice && cfg.ate ? comunicadoDoReajuste(x, { valor: v, selic: cfg.selic || 0, ipca: cfg.ipca || 0, ate: cfg.ate }) : null;
    const qual = st.msg.get(x.id) || (com ? 'comunicado' : 'convite'), texto = qual === 'comunicado' && com ? com : conviteDaConversa(x);
    return '<div class="ra-det" id="raDet-' + esc(x.id) + '"><div class="ra-antes" data-antes aria-live="polite">' + htmlDoAntes(x.id) + '</div><div><h4>Pra conversa</h4><ul>' + itens.map(t => '<li>' + t + '</li>').join('') + '</ul>'
      + '<div class="ra-det-b"><button type="button" class="ra-link" data-revisar>Abrir no motor</button><a class="ra-link" href="clientes/editar.html?id=' + encodeURIComponent(x.id) + '">Abrir a ficha</a>' + (x.l.cliente.tipo_pessoa === 'PF' ? '' : '<a class="ra-link" href="clientes/editar.html?id=' + encodeURIComponent(x.id) + '&amp;panorama=1" title="As imagens e o PDF da reunião: as vendas, os impostos, a equipe e o trabalho do escritório">Panorama da reunião</a><a class="ra-link" href="contabil-dre.html?cliente=' + encodeURIComponent(x.id) + '" title="A DRE dela, pra montar na reunião: o Puxar do sistema traz as vendas, as compras, a folha e os impostos">DRE do cliente</a>') + '<button type="button" class="ra-link" data-tarefa>Marcar a conversa na agenda</button></div></div>'
      + '<div><h4>Pro cliente</h4>' + (com ? '<div class="ra-det-b" style="margin:0 0 8px"><button type="button" class="ra-foco" data-msg="comunicado" aria-pressed="' + (qual === 'comunicado') + '">O comunicado do índice</button><button type="button" class="ra-foco" data-msg="convite" aria-pressed="' + (qual === 'convite') + '">O convite da reunião</button></div>' : '')
      + '<textarea class="textarea" data-texto aria-label="' + esc('A mensagem pra ' + x.nome) + '">' + esc(texto) + '</textarea>'
      + '<div class="ra-det-b"><button type="button" class="btn btn-ghost btn-sm" data-copiar>Copiar a mensagem</button><span data-copiado role="status"></span></div>'
      + (!com && v > x.valor && indice ? '<p class="ra-sem" style="margin:8px 0 0">Acima do índice do contrato, o reajuste depende do acordo: vai o convite, sem o valor.</p>' : '') + '</div></div>';
  }
  function htmlDaLinha(x) {
    const c = x.l.cliente, ult = textoDoUltimo(x), pg = st.pag.get(x.id);
    const sinais = porquesDaLinha(x).map(p => '<span class="ra-pq' + (p.id === 'emissoes' || p.id === 'parcelamentos' ? ' faz' : p.sobe ? '' : ' desce') + '" title="' + esc(p.detalhe) + '">' + esc(p.texto) + '</span>');
    if (pg) sinais.push('<span class="ra-pg ' + pg.tom + '" title="' + esc(pg.longo) + '">' + esc(pg.curto) + '</span>');
    return '<article class="ra-linha" data-id="' + esc(x.id) + '" data-estado="' + x.estado + '" aria-label="' + esc(x.nome) + '"><div class="ra-emp">'
      + '<div class="ra-nome"><a href="clientes/editar.html?id=' + encodeURIComponent(x.id) + '" title="Abrir a ficha da empresa">' + esc(x.nome) + '</a>' + (REGIME[c.regime_tributario] ? '<span class="chip">' + REGIME[c.regime_tributario] + '</span>' : '') + '</div>'
      + '<div class="ra-ult" title="' + esc(ult.longo) + '">' + (x.ultimo && (x.ultimo.tipo === 'aumento' || x.ultimo.tipo === 'reducao') ? 'Última mudança em ' : '') + esc(ult.curto) + '</div>'
      + (sinais.length ? '<div class="ra-pqs">' + sinais.join('') + '</div>' : '') + '</div>'
      + htmlDoMeio(x) + htmlDoValor(x) + htmlDasAcoes(x) + '<div class="ra-erro" role="alert"></div>' + (st.abertas.has(x.id) ? htmlDosDetalhes(x) : '') + '</article>';
  }
  const elDe = id => [...lugar.querySelectorAll('.ra-linha')].find(e => e.dataset.id === String(id));
  function pintarLinha(id, { foco = null } = {}) {
    const el = elDe(id), x = linhaDe(id);
    if (!el || !x) return;
    const caixa = document.createElement('div'); caixa.innerHTML = htmlDaLinha(x);
    const novo = caixa.firstElementChild;
    el.replaceWith(novo);
    if (foco) { const a = novo.querySelector(foco); if (a) a.focus(); }
  }
  function erroNaLinha(id, texto) { const el = elDe(id); if (el) el.querySelector('.ra-erro').textContent = texto || ''; }

  // ---------- a troca no Conta Azul ----------
  function htmlDoContaAzul() {
    const ls = praTrocarNoContaAzul(st.linhas).filter(x => x.l.hoje && x.l.hoje.fonte === 'conta_azul' || st.pessoa.has(x.id));
    if (!ls.length) return '';
    return '<h3>Trocar no Conta Azul</h3><p style="margin:0">' + (ls.length === 1 ? 'Um contrato aceito segue' : ls.length + ' contratos aceitos seguem') + ' com o valor de antes lá. O Conta Azul não deixa o sistema mudar contrato: troque em Vendas › Contratos, e a linha sai daqui quando o valor novo aparecer.</p><ul>'
      + ls.map(x => '<li>' + esc(x.nome) + ': de ' + dinheiro(x.de) + ' pra <b>' + dinheiro(x.para) + '</b>, a partir de ' + mesBR(x.decisao.vigencia) + '</li>').join('') + '</ul><button type="button" class="btn btn-ghost btn-sm" data-copiar-ca>Copiar a lista</button> <span data-copiado role="status"></span>';
  }

  // ---------- a tela ----------
  function desenharLista() {
    const ls = filtradas();
    st.ordem = ls.map(x => x.id);
    const q = s => lugar.querySelector(s);
    q('#raFocos').innerHTML = htmlDosFocos();
    q('#raVarias').innerHTML = htmlDasVarias();
    q('#raLista').innerHTML = ls.length ? ls.map(htmlDaLinha).join('')
      : htmlDoVazio(st.busca.trim() ? { tipo: 'busca', titulo: 'Nenhuma empresa com essa busca', texto: 'A busca olha a carteira inteira, pelo nome e pelo fantasia.', acoes: [{ acao: 'limpar', rotulo: 'Limpar a busca', principal: true }] }
        : st.filtro === 'aceito' ? { tipo: 'vazio', titulo: 'Nenhum reajuste aceito ainda', texto: 'O aceito aparece aqui com o que falta trocar no Conta Azul.', acoes: [{ acao: 'conversar', rotulo: 'Ver com quem conversar', principal: true }] }
          : st.filtro === 'proposto' ? { tipo: 'vazio', titulo: 'Nenhuma proposta guardada', texto: 'Arraste a régua de uma empresa e clique em Propor.', acoes: [{ acao: 'conversar', rotulo: 'Ver com quem conversar', principal: true }] }
            : { tipo: 'feito', titulo: 'Nada em aberto aqui', texto: 'Todas já têm uma decisão.', acoes: [{ acao: 'todas', rotulo: 'Ver todas', principal: true }] });
    q('#raCa').innerHTML = htmlDoContaAzul();
  }
  function desenhar() {
    lugar.innerHTML = '<section class="ra-placar" id="raPlacar" aria-label="A meta do reajuste"></section><div class="ra-fita" id="raFita" hidden><div class="ra-fita-d" id="raFitaD"></div></div>'
      + '<div class="ra-indice" id="raIndice">' + htmlDoIndice() + '</div><div class="ra-ajuste" id="raAjuste"' + (st.ajuste ? '' : ' hidden') + '>' + htmlDoAjuste() + '</div>'
      + '<div id="raFalhaDom">' + (st.semDominio ? avisoDaLeitura('o que cresceu (o Domínio)', true) : '') + (st.semBoletos ? avisoDaLeitura('quem paga em dia (os boletos)', true) : '') + '</div>'
      + '<div class="ra-barra"><div class="ra-focos" id="raFocos" role="group" aria-label="O caminho de cada empresa"></div><input type="search" class="input" id="raBusca" placeholder="Buscar empresa" aria-label="Buscar empresa" value="' + esc(st.busca) + '"></div>'
      + '<div class="ra-varias" id="raVarias"></div><div class="ra-lista" id="raLista"></div><div class="ra-ca" id="raCa"></div><div class="ra-aviso" id="raAviso" role="status" hidden></div>';
    pintarPlacar(); desenharLista(); vigiarAlto();
  }
  // a fita com a meta aparece quando o quadro do alto sai da tela
  let olheiro = null;
  function vigiarAlto() {
    if (olheiro) olheiro.disconnect();
    const barra = document.querySelector('.topbar'), h = barra ? Math.floor(barra.getBoundingClientRect().height) : 0;
    lugar.style.setProperty('--ra-topo', h + 'px');
    if (!('IntersectionObserver' in window)) return;
    olheiro = new IntersectionObserver(es => { const f = lugar.querySelector('#raFita'); if (f) f.hidden = es[es.length - 1].isIntersecting || lugar.hidden; }, { rootMargin: '-' + (h + 8) + 'px 0px 0px 0px' });
    olheiro.observe(lugar.querySelector('#raPlacar'));
  }
  let tempoAviso = null;
  function avisar(texto, desfazer) {
    const el = lugar.querySelector('#raAviso');
    if (!el) return;
    clearTimeout(tempoAviso);
    el.innerHTML = '<span>' + esc(texto) + '</span>' + (desfazer ? '<button type="button" class="ra-link" data-desfazer>Desfazer</button>' : '');
    el.hidden = false;
    const b = el.querySelector('[data-desfazer]');
    if (b) b.addEventListener('click', async () => { b.disabled = true; await desfazer(); });
    tempoAviso = setTimeout(() => { el.hidden = true; }, desfazer ? 15000 : 6000);
  }

  // ---------- o que grava ----------
  const agora = () => new Date().toISOString();
  function acertar(id, { proposta, decisao }) {   // a linha com o que acabou de gravar
    if (proposta !== undefined) { if (proposta) st.propostas.set(id, proposta); else st.propostas.delete(id); }
    if (decisao !== undefined) { if (decisao) st.decisoes.set(id, decisao); else st.decisoes.delete(id); }
    const i = st.linhas.findIndex(x => String(x.id) === String(id));
    if (i >= 0) st.linhas[i] = montar(st.linhas[i].l);
    if (op.aoMudar) op.aoMudar(id, { proposta: st.propostas.get(id) || null, decisao: st.decisoes.get(id) || null });
  }
  const linhaNova = (x, valor, status) => {
    const r = revisaoDaProposta(x, { valor, email, agora: agora(), indice: indiceDoContrato(cfg), sistema: op.foto ? op.foto(x.l) : null, calcular: op.calcular });
    return status === 'mantido' ? { ...r, status, honorario_novo: null, vigencia: null } : r;
  };
  async function propor(ls) {   // [[linha, valor]] → { gravadas: [id], erro }
    const novas = ls.map(([x, v]) => linhaNova(x, v)), gravadas = [];
    for (let i = 0; i < novas.length; i += 25) {
      const { data, error } = await supabase.from('revisoes_honorario').insert(novas.slice(i, i + 25)).select('*');
      if (error || !data) return { gravadas, erro: error || { message: 'o banco não devolveu as propostas' } };
      data.forEach(r => { st.rascunhos.delete(r.cliente_id); acertar(r.cliente_id, { proposta: r }); gravadas.push(r.cliente_id); });
    }
    return { gravadas, erro: null };
  }
  async function tirar(ids) {   // apaga só as propostas em aberto (as que ninguém decidiu) → quantas saíram
    const revs = ids.map(id => st.propostas.get(id)).filter(Boolean);
    if (!revs.length) return { n: 0, erro: null };
    const { data, error } = await supabase.from('revisoes_honorario').delete().in('id', revs.map(r => r.id)).eq('status', 'proposto').select('id, cliente_id');
    if (error) return { n: 0, erro: error };
    (data || []).forEach(r => acertar(r.cliente_id, { proposta: null }));
    return { n: (data || []).length, erro: null };
  }
  // a proposta guardada acompanha a régua: grava um instante depois do último arrasto, uma gravação depois da outra
  const esperas = new Map(); let fila = Promise.resolve();
  function mudarProposta(id) {
    clearTimeout(esperas.get(id));
    esperas.set(id, setTimeout(() => { esperas.delete(id); fila = fila.then(() => gravarMudanca(id)); }, 700));
  }
  async function gravarMudanca(id) {
    const x = linhaDe(id), r = st.propostas.get(id), v = st.rascunhos.get(id);
    if (!x || !r || v == null) return;
    const em = agora();
    const { data, error } = await supabase.from('revisoes_honorario').update({ honorario_novo: v, atualizado_em: em }).eq('id', r.id).eq('status', 'proposto').select('id');
    if (error || !data || !data.length) { erroNaLinha(id, 'Não consegui guardar o valor novo: ' + (error ? erroEmPortugues(error) : 'a proposta mudou noutro lugar, recarregue a tela') + '.'); return; }
    Object.assign(r, { honorario_novo: v, atualizado_em: em });
    if (st.rascunhos.get(id) === v) st.rascunhos.delete(id);
    acertar(id, { proposta: r });
    const el = elDe(id); if (el) { erroNaLinha(id, ''); const m = el.querySelector('[data-mais]'); if (m) m.textContent = maisTxt(x, v) + ' ✓'; }
    pintarPlacar(); lugar.querySelector('#raFocos').innerHTML = htmlDosFocos();
  }
  // o que faltava guardar, na hora (a aba do navegador que se esconde, a vista que troca)
  function guardarJa() { [...esperas.keys()].forEach(id => { clearTimeout(esperas.get(id)); esperas.delete(id); fila = fila.then(() => gravarMudanca(id)); }); return fila; }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') guardarJa(); });

  // ---------- os cliques ----------
  function noValor(id, v, origem) {   // o valor novo na régua, no campo e no placar, sem redesenhar a linha
    const x = linhaDe(id), el = elDe(id);
    if (!x || !el || !(v > 0)) return;
    st.rascunhos.set(x.id, v);
    const regua = el.querySelector('[data-regua]'), sl = regua && regua.querySelector('input'), campo = el.querySelector('[data-valor]');
    if (origem === 'campo' && (v > Number(sl.max) || v < Number(sl.min))) { pintarLinha(x.id, { foco: '[data-valor]' }); }
    else {
      if (sl) { if (origem !== 'regua') sl.value = v; regua.style.setProperty('--v', ((v - Number(sl.min)) / (Number(sl.max) - Number(sl.min))).toFixed(4)); sl.setAttribute('aria-valuetext', falado(x, v)); }
      if (campo && origem !== 'campo') campo.value = noCampo(v);
      const m = el.querySelector('[data-mais]'); if (m) m.textContent = maisTxt(x, v);
      const b = el.querySelector('[data-propor]'); if (b) { b.disabled = !(v > x.valor); b.textContent = v > x.valor ? 'Propor ' + dinheiro(v) : 'Propor'; }
    }
    pintarPlacar();
    if (x.estado === 'proposto') mudarProposta(x.id);
  }
  const comBotao = async (b, f) => { if (b.disabled) return; b.disabled = true; try { await f(); } finally { if (b.isConnected) b.disabled = false; } };
  const depois = (id, foco) => { pintarLinha(id, { foco }); pintarPlacar(); lugar.querySelector('#raFocos').innerHTML = htmlDosFocos(); lugar.querySelector('#raVarias').innerHTML = htmlDasVarias(); lugar.querySelector('#raCa').innerHTML = htmlDoContaAzul(); };

  async function copiar(texto, onde) {
    let ok = true;
    try { await navigator.clipboard.writeText(texto); } catch (e) { ok = false; }
    if (onde) onde.textContent = ok ? '✓ Copiada' : 'Selecione o texto e use Ctrl+C';
    return ok;
  }

  lugar.addEventListener('click', async e => {
    const alvo = s => e.target.closest(s);
    const foco = alvo('[data-foco]');
    if (foco) { st.filtro = st.filtro === foco.dataset.foco && foco.classList.contains('ra-leg') ? 'conversar' : foco.dataset.foco; st.busca = ''; st.confirmar = null; const b = lugar.querySelector('#raBusca'); b.value = ''; pintarPlacar(); desenharLista(); const n = lugar.querySelector((foco.classList.contains('ra-leg') ? '.ra-leg' : '.ra-foco') + '[data-foco="' + foco.dataset.foco + '"]'); if (n) n.focus({ preventScroll: true }); return; }
    if (alvo('#raAjustar')) { st.ajuste = !st.ajuste; lugar.querySelector('#raAjuste').hidden = !st.ajuste; alvo('#raAjustar').setAttribute('aria-expanded', st.ajuste); if (st.ajuste) lugar.querySelector('#raSelic').focus(); return; }
    const vz = alvo('[data-vazio]');
    if (vz) { if (vz.dataset.vazio === 'limpar') { st.busca = ''; lugar.querySelector('#raBusca').value = ''; } else st.filtro = vz.dataset.vazio; pintarPlacar(); desenharLista(); return; }
    const va = alvo('[data-varias]');
    if (va) {
      const q = va.dataset.varias, caixa = lugar.querySelector('#raVarias');
      if (q === 'propor' || q === 'aceitar') { st.confirmar = q; caixa.innerHTML = htmlDasVarias(); const s = caixa.querySelector('[data-varias="sim"]'); if (s) s.focus(); return; }
      if (q === 'nao') { st.confirmar = null; caixa.innerHTML = htmlDasVarias(); const s = caixa.querySelector('[data-varias]'); if (s) s.focus(); return; }
      await comBotao(va, async () => {
        const modo = st.confirmar, ls = modo === 'propor' ? prasPropor() : prasAceitar();
        st.confirmar = null;
        if (modo === 'propor') {
          const { gravadas, erro } = await propor(ls.map(x => [x, valorDe(x)]));
          pintarPlacar(); desenharLista();
          avisar(erro ? (gravadas.length ? gravadas.length + ' guardadas; as outras não: ' : 'Não consegui guardar: ') + erroEmPortugues(erro) + '.' : gravadas.length + ' propostas guardadas.',
            gravadas.length ? async () => { const t = await tirar(gravadas); pintarPlacar(); desenharLista(); avisar(t.erro ? 'Não consegui desfazer: ' + erroEmPortugues(t.erro) + '.' : t.n + ' propostas desfeitas.'); } : null);
        } else {
          const em = agora(), ids = ls.map(x => x.proposta.id);
          const { data, error } = await supabase.from('revisoes_honorario').update({ status: 'aceito', vigencia, atualizado_em: em }).in('id', ids).eq('status', 'proposto').select('id, cliente_id');
          (data || []).forEach(d => { const r = st.propostas.get(d.cliente_id); if (r) acertar(d.cliente_id, { proposta: null, decisao: Object.assign(r, { status: 'aceito', vigencia, atualizado_em: em }) }); });
          pintarPlacar(); desenharLista();
          avisar(error ? 'Não consegui marcar: ' + erroEmPortugues(error) + '.' : (data || []).length + ' reajustes aceitos a partir de ' + mesBR(vigencia) + '.', !error && (data || []).length ? async () => {
            const volta = (data || []).map(d => d.id), { data: d2, error: e2 } = await supabase.from('revisoes_honorario').update({ status: 'proposto', atualizado_em: agora() }).in('id', volta).eq('status', 'aceito').is('aplicado_em', null).select('id, cliente_id');
            (d2 || []).forEach(d => { const r = st.decisoes.get(d.cliente_id); if (r) acertar(d.cliente_id, { decisao: null, proposta: Object.assign(r, { status: 'proposto' }) }); });
            pintarPlacar(); desenharLista(); avisar(e2 ? 'Não consegui desfazer: ' + erroEmPortugues(e2) + '.' : (d2 || []).length + ' de volta a propostas.');
          } : null);
        }
      });
      return;
    }
    if (alvo('[data-copiar-ca]')) { const b = alvo('[data-copiar-ca]'); copiar(praTrocarNoContaAzul(st.linhas).map(x => x.nome + ': de ' + dinheiro(x.de) + ' pra ' + dinheiro(x.para) + ', a partir de ' + mesBR(x.decisao.vigencia)).join('\n'), b.parentNode.querySelector('[data-copiado]')); return; }
    const lin = alvo('.ra-linha'), x = lin && linhaDe(lin.dataset.id);
    if (!x) return;
    if (alvo('[data-det]')) { const abrir = !st.abertas.has(x.id); if (abrir) st.abertas.add(x.id); else st.abertas.delete(x.id); pintarLinha(x.id, { foco: '[data-det]' }); if (abrir) verAntes(x.id); return; }
    const tn = alvo('[data-antes-tentar]');
    if (tn) { tn.disabled = true; verAntes(x.id); return; }
    if (alvo('[data-antes-acao="vigia"]')) { window.dispatchEvent(new CustomEvent('mr:ver-vigia', { detail: { cliente_id: x.id } })); return; }
    if (alvo('[data-forcar]')) { st.forcadas.add(x.id); pintarLinha(x.id, { foco: 'input[type="range"]' }); return; }
    if (alvo('[data-revisar]')) { op.abrirRevisao(x.l); return; }
    if (alvo('[data-tarefa]')) { op.tarefa(x.l, 'Conversar sobre o reajuste de ' + ano + ': ' + x.nome, t => avisar(t)); return; }
    const mg = alvo('[data-msg]');
    if (mg) { st.msg.set(x.id, mg.dataset.msg); pintarLinha(x.id, { foco: '[data-msg="' + mg.dataset.msg + '"]' }); return; }
    if (alvo('[data-copiar]')) { copiar(lin.querySelector('[data-texto]').value, lin.querySelector('[data-copiado]')); return; }
    const pr = alvo('[data-propor]');
    if (pr) { await comBotao(pr, async () => { const { erro } = await propor([[x, valorDe(x)]]); if (erro) erroNaLinha(x.id, 'Não consegui guardar a proposta: ' + erroEmPortugues(erro) + '.'); else depois(x.id, '[data-aceitar]'); }); return; }
    const ac = alvo('[data-aceitar]');
    if (ac) { await comBotao(ac, async () => { await guardarJa(); const r = x.estado === 'aceito' ? x.decisao : st.propostas.get(x.id); if (r) op.aceitar(x.l, r); }); return; }
    const mn = alvo('[data-manter]');
    if (mn) {
      await comBotao(mn, async () => {
        const r = st.propostas.get(x.id); let feita = null, erro = null;
        if (r) { const em = agora(), u = await supabase.from('revisoes_honorario').update({ status: 'mantido', honorario_novo: null, vigencia: null, atualizado_em: em }).eq('id', r.id).select('id'); erro = u.error; if (!erro) feita = Object.assign(r, { status: 'mantido', honorario_novo: null, vigencia: null, atualizado_em: em }); }
        else { const u = await supabase.from('revisoes_honorario').insert([linhaNova(x, null, 'mantido')]).select('*'); erro = u.error; feita = u.data && u.data[0]; }
        if (erro || !feita) { erroNaLinha(x.id, 'Não consegui gravar: ' + erroEmPortugues(erro || { message: 'sem resposta' }) + '.'); return; }
        st.rascunhos.delete(x.id); acertar(x.id, { proposta: null, decisao: feita }); depois(x.id, '[data-voltar]');
      });
      return;
    }
    const vt = alvo('[data-voltar]');
    if (vt) {
      await comBotao(vt, async () => {
        await guardarJa();
        const mantida = x.estado === 'mantido' ? x.decisao : null;
        const q = supabase.from('revisoes_honorario').delete().eq('id', mantida ? mantida.id : (st.propostas.get(x.id) || {}).id).eq('status', mantida ? 'mantido' : 'proposto').select('id');
        const { error } = await q;
        if (error) { erroNaLinha(x.id, 'Não consegui desfazer: ' + erroEmPortugues(error) + '.'); return; }
        st.rascunhos.delete(x.id); acertar(x.id, mantida ? { decisao: null } : { proposta: null }); depois(x.id, '[data-propor]');
      });
    }
  });
  lugar.addEventListener('input', e => {
    const lin = e.target.closest('.ra-linha');
    if (lin && e.target.type === 'range') noValor(lin.dataset.id, Number(e.target.value), 'regua');
    if (e.target.id === 'raBusca') { st.busca = e.target.value; st.confirmar = null; desenharLista(); }
  });
  lugar.addEventListener('change', e => {
    const lin = e.target.closest('.ra-linha');
    if (lin && e.target.matches('[data-valor]')) {
      const x = linhaDe(lin.dataset.id), v = lerValor(e.target.value);
      if (v == null) { e.target.value = noCampo(valorDe(x)); return; }
      e.target.value = noCampo(v); noValor(x.id, v, 'campo'); return;
    }
    const n = t => { const v = String(t).trim() === '' ? null : Number(String(t).replace(/\s|%/g, '').replace(',', '.')); return v == null || Number.isFinite(v) ? v : undefined; };
    if (e.target.id === 'raMeta') { const v = lerValor(e.target.value); cfg.meta = v; guardarCfg(); pintarPlacar(); return; }
    const k = { raSelic: 'selic', raIpca: 'ipca', raTeto: 'teto', raAte: 'ate' }[e.target.id];
    if (!k) return;
    if (k === 'ate') cfg.ate = /^\d{4}-\d{2}$/.test(e.target.value) ? e.target.value : null;
    else { const v = n(e.target.value); if (v === undefined || (k === 'teto' && !(v >= 1 && v <= 300)) || (k !== 'teto' && v != null && !(v > -10 && v < 100))) { e.target.value = cfg[k] == null ? '' : noCampo(cfg[k]); return; } cfg[k] = v; }
    guardarCfg(); refazer(); lugar.querySelector('#raIndice').innerHTML = htmlDoIndice(); pintarPlacar(); desenharLista();
  });
  lugar.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('[data-valor], #raMeta')) e.target.blur(); });
  ouvirTentar(lugar, () => { st.lido = false; return mostrar(); });

  async function mostrar() {
    if (!st.lido) {
      lugar.innerHTML = '<div class="pr-vazio">Lendo o histórico dos honorários no Conta Azul e o que cresceu no Domínio…</div>';
      try { await ler(); } catch (e) { lugar.innerHTML = avisoDaLeitura('o histórico dos honorários', true); return; }
      if (!st.lido) return;   // outra leitura no ar: ela desenha
    }
    refazer(); desenhar();
  }
  return {
    mostrar, guardar: guardarJa,
    // o aceite (ou outra mudança) feito pela janela da Carteira
    mudou(id, { proposta, decisao }) { if (!st.lido) return; acertar(id, { proposta, decisao }); if (!lugar.hidden) depois(id, null); },
    // a janela do aceite fechou: o foco volta pra linha dela
    focar(id) { const el = elDe(id), b = el && (el.querySelector('[data-aceitar]') || el.querySelector('[data-det]')); if (b) b.focus(); },
  };
}
