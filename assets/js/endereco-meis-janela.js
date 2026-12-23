// =====================================================================
// MACEDO & REIS — Os MEIs com o endereço do escritório: a janela (23/12/2026)
// Cadastro de clientes › Puxar dados da Receita › "achar os MEIs com o endereço do escritório", ou o atalho da tarefa
// (clientes/index.html?endereco=escritorio&tarefa=<id>). Consulta na Receita (a BrasilAPI, a mesma do lote) o endereço de
// cada MEI ativo do cadastro, um por um, e mostra quem está com o do escritório, com a lista pronta: copiar, ou pôr na
// tarefa como ☐. Dá pra parar e continuar. Só lê: nada muda no cadastro; a única gravação é a da lista na tarefa, no
// clique da pessoa. As regras ficam em endereco-meis.js. Carregada só quando precisa. Teste: tests/harness/endereco-meis.py.
// =====================================================================
import { ENDERECO, REPETIDO, itensDaLista, lerMei, meisDoCadastro, semResposta, separar, tempoPrevisto } from './endereco-meis.js';
import { acrescentarItens, itensDoChecklist } from './checklist.js';
import { erroEmPortugues } from './erro-banco.js';
import { semRejeitar } from './leitura-falha.js';
import { formatDocumento } from './utils.js';

const $ = id => document.getElementById(id);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const RAIZ = new URL('../../', import.meta.url).href;
const espera = ms => new Promise(r => setTimeout(r, ms));
const PAUSA_DO_LIMITE = 30000, VEZES_NO_LIMITE = 4, FALHAS_SEGUIDAS = 5;

const CSS = `
.em-ov{position:fixed;inset:0;z-index:950;display:none;align-items:center;justify-content:center;padding:20px;background:var(--overlay)}
.em-ov.aberta{display:flex}
.em-cx{width:100%;max-width:640px;background:var(--surface);border:1px solid var(--fill-3);border-radius:16px;overflow:hidden;box-shadow:var(--shadow-lg)}
.em-topo{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:18px 22px;border-bottom:1px solid var(--line)}
.em-topo h3{margin:0;font-size:18px;color:var(--text)}
.em-x{background:none;border:0;color:var(--text-muted);font-size:26px;line-height:1;cursor:pointer;padding:0 4px}
.em-x:hover{color:var(--text)}
.em-corpo{padding:20px 22px;font-size:14px;line-height:1.6;color:var(--text)}
.em-corpo p{margin:0 0 8px}
.em-nota{font-size:13px;color:var(--text-muted)}
.em-anda{margin-top:12px}
.em-barra{height:8px;border-radius:6px;background:var(--line);overflow:hidden}
.em-barra i{display:block;height:100%;width:0;border-radius:6px;background:var(--brand-primary);transition:width .25s}
.em-conta{margin-top:8px;font-size:13px;color:var(--text-muted)}
.em-conta b{color:var(--text)}
.em-grupo{margin-top:18px}
.em-grupo h4{margin:0 0 6px;font-size:15px;font-weight:600;color:var(--text)}
.em-grupo h4:focus{outline:none}
.em-lista{margin:0;padding:0;list-style:none;border:1px solid var(--line);border-radius:10px;overflow:hidden}
.em-lista li{display:flex;flex-wrap:wrap;gap:2px 10px;align-items:baseline;padding:8px 14px;font-size:13px}
.em-lista li+li{border-top:1px solid var(--line)}
.em-lista a{font-weight:600;color:var(--text);overflow-wrap:anywhere}
.em-lista span{color:var(--text-muted)}
.em-lista .em-marca{color:var(--warn)}
.em-det{margin-top:12px;border:1px solid var(--line);border-radius:10px}
.em-det>summary{padding:10px 14px;cursor:pointer;font-size:13.5px;font-weight:600;color:var(--text)}
.em-det[open]>summary{border-bottom:1px solid var(--line)}
.em-det .em-lista{border:0;border-radius:0}
.em-det>p{margin:8px 14px;font-size:13px;color:var(--text-muted)}
.em-det h5{margin:0;padding:10px 14px 2px;font-size:13px;font-weight:600;color:var(--text)}
.em-pe{display:flex;flex-wrap:wrap;align-items:center;justify-content:flex-end;gap:10px;padding:14px 22px;border-top:1px solid var(--line)}
.em-msg{flex:1 1 100%;min-width:0;font-size:13px;color:var(--text-muted)}
.em-msg:empty{display:none}
.em-msg.erro{color:var(--err)}
.em-msg a{color:var(--accent);font-weight:600}
.em-ov .btn[hidden],.em-ov [hidden]{display:none}
`;

let op = null, st = null, voltar = null;
const novo = () => ({ fase: 'antes', meis: [], linhas: [], semBase: [], lidos: new Set(), msg: '', erro: false, tarefa: null, gravando: false });

function montar() {
  if ($('emOv')) return;
  if (!$('emCss')) { const s = document.createElement('style'); s.id = 'emCss'; s.textContent = CSS; document.head.appendChild(s); }
  const ov = document.createElement('div');
  ov.className = 'em-ov'; ov.id = 'emOv';
  ov.innerHTML = `<div class="fa-modal em-cx" role="dialog" aria-modal="true" aria-labelledby="emTit">
    <div class="fa-modal-head em-topo"><h3 id="emTit">MEIs com o endereço do escritório</h3><button type="button" class="em-x" id="emX" data-janela-fechar aria-label="Fechar">&times;</button></div>
    <div class="fa-modal-body em-corpo">
      <p id="emTexto"></p>
      <p class="em-nota" id="emNota"></p>
      <div class="em-anda" id="emAnda" hidden>
        <div class="em-barra" role="progressbar" aria-label="MEIs consultados" aria-valuemin="0" id="emBarra"><i id="emCheio"></i></div>
        <div class="em-conta" id="emConta"></div>
      </div>
      <div id="emResultado"></div>
    </div>
    <div class="fa-modal-foot em-pe"><span class="em-msg" id="emMsg" role="status"></span>
      <button type="button" class="btn btn-primary" id="emAcao">Iniciar</button>
      <button type="button" class="btn btn-ghost" id="emCopiar" hidden>Copiar a lista</button>
      <button type="button" class="btn btn-ghost" id="emNaTarefa" hidden>Pôr a lista na tarefa</button></div>
  </div>`;
  document.body.appendChild(ov);
  $('emX').addEventListener('click', fechar);
  ov.addEventListener('mousedown', e => { if (e.target === ov) fechar(); });
  $('emAcao').addEventListener('click', () => { if (st.fase === 'rodando') parar(); else if (st.fase === 'sem_ler') preparar(); else rodar(); });
  $('emCopiar').addEventListener('click', copiar);
  $('emNaTarefa').addEventListener('click', porNaTarefa);
}

function fechar() {
  if (st && st.fase === 'rodando') parar();
  $('emOv').classList.remove('aberta');
  if (voltar && voltar.isConnected) voltar.focus();
}

/** op: { supabase, consultar(cnpj) → { dados } | { erro }, autor (o e-mail), tarefa (o id, opcional) } */
export async function abrirEnderecoMeis(opcoes) {
  montar();
  voltar = document.activeElement;
  const mesma = op && st && st.fase !== 'antes' && op.tarefa === opcoes.tarefa;
  op = opcoes;
  $('emOv').classList.add('aberta');
  if (mesma) { desenhar(); $('emAcao').focus(); return; }   // fechou no meio: o que já foi consultado segue aqui
  st = novo();
  await preparar();
}

async function preparar() {
  st.fase = 'lendo'; dizer('Lendo os MEIs do cadastro…'); desenhar();
  const [{ data, error }, t] = await Promise.all([
    semRejeitar(op.supabase.todosClientes('id, nome_principal, nome_fantasia, documento, tipo_pessoa, status, regime_tributario, porte_empresa', q => q.eq('tipo_pessoa', 'PJ'))),
    op.tarefa ? semRejeitar(op.supabase.from('tarefas').select('id, titulo, status').eq('id', op.tarefa).maybeSingle()) : { data: null },
  ]);
  if (error) { st.fase = 'sem_ler'; dizer('Não consegui ler os MEIs do cadastro: ' + erroEmPortugues(error) + '.', true); desenhar(); return; }
  st.meis = meisDoCadastro(data);
  st.tarefa = (t && t.data) || null;
  st.fase = 'antes'; dizer(''); desenhar();
  $('emAcao').focus();
}

const dizer = (t, erro = false, html = false) => { st.msg = html ? t : esc(t); st.erro = erro; const m = $('emMsg'); m.innerHTML = st.msg; m.classList.toggle('erro', erro); };
const faltam = () => st.meis.filter(c => !st.lidos.has(c.id));
function parar() { st.fase = 'parado'; dizer('Parei. O que já foi consultado fica aqui: clique em Continuar quando quiser.'); desenhar(); }

async function rodar() {
  if (st.fase === 'rodando' || !st.meis.length) return;
  if (!faltam().length) { st.linhas = []; st.semBase = []; st.lidos = new Set(); }   // rodar de novo, do começo
  const minha = st;
  st.fase = 'rodando'; dizer(''); desenhar();
  const cada = window.__rcvEsperaMs ?? 1100;
  let seguidas = 0;
  for (const c of faltam()) {
    if (st !== minha || st.fase !== 'rodando') return;
    let r = await op.consultar(c.documento.replace(/[^0-9A-Za-z]/g, '').toUpperCase());
    for (let vez = 1; r.erro && /limite/.test(r.erro) && vez < VEZES_NO_LIMITE && st === minha && st.fase === 'rodando'; vez++) {
      dizer('A consulta pública pediu uma pausa: continuo sozinho em meio minuto.');
      await espera(Math.min(PAUSA_DO_LIMITE, window.__rcvEsperaMs == null ? PAUSA_DO_LIMITE : window.__rcvEsperaMs));
      if (st === minha && st.fase === 'rodando') { dizer(''); r = await op.consultar(c.documento.replace(/[^0-9A-Za-z]/g, '').toUpperCase()); }
    }
    if (st !== minha || st.fase !== 'rodando') return;   // parou enquanto esta estava no ar: ela volta no Continuar
    if (r.erro && /encontrado/.test(r.erro)) {   // o CNPJ que a base pública não tem: consultar de novo não resolve
      seguidas = 0; st.lidos.add(c.id); st.semBase.push(semResposta(c));
    } else if (r.erro) {
      if (++seguidas >= FALHAS_SEGUIDAS) { st.fase = 'parado'; dizer('A consulta pública parou de responder. Espere uns minutos e clique em Continuar.', true); desenhar(); return; }
    } else { seguidas = 0; st.lidos.add(c.id); st.linhas.push(lerMei(c, r.dados)); }
    desenhar();
    if (faltam().length) await espera(cada);
  }
  if (st !== minha || st.fase !== 'rodando') return;
  st.fase = 'pronto';
  const n = separar(st.linhas).escritorio.length, resta = faltam().length;
  dizer((n ? `${n === 1 ? '1 MEI está' : n + ' MEIs estão'} com o endereço do escritório.` : 'Nenhum MEI está com o endereço do escritório.') +
    (resta ? ` De ${resta}, a consulta não respondeu.` : ''));
  desenhar();
  const h = $('emTDaqui'); if (h) h.focus();
}

const linha = l => `<li><a href="${esc(RAIZ)}clientes/editar.html?id=${encodeURIComponent(l.id)}" target="_blank" rel="noopener">${esc(l.nome)}</a><span>${esc(formatDocumento(l.documento))}</span>` +
  `${l.mostraEndereco ? `<span>${esc(l.endereco)}</span>` : ''}${l.marcas.map(m => `<span class="em-marca">${esc(m)}</span>`).join('')}</li>`;
const lista = (ls, mostraEndereco = false) => '<ul class="em-lista">' + ls.map(l => linha({ ...l, mostraEndereco })).join('') + '</ul>';
const dobra = (chave, titulo, corpo) => `<details class="em-det" data-em="${chave}"><summary>${titulo}</summary>${corpo}</details>`;

function resultado() {
  if (!st.linhas.length && !st.semBase.length) return '';
  const s = separar(st.linhas), n = s.escritorio.length;
  let h = `<div class="em-grupo"><h4 id="emTDaqui" tabindex="-1">Com o endereço do escritório (${n})</h4>` +
    (n ? lista(s.escritorio, true) : `<p class="em-nota">${st.fase === 'pronto' ? 'Nenhum.' : 'Nenhum até aqui.'}</p>`) + '</div>';
  if (s.predio.length) h += dobra('predio', `Noutra sala do prédio (${s.predio.length})`, lista(s.predio, true));
  if (s.repetidos.length) {
    const total = s.repetidos.reduce((q, g) => q + g.linhas.length, 0);
    h += dobra('repetidos', `Outros endereços com ${REPETIDO} MEIs ou mais (${s.repetidos.length === 1 ? '1 endereço' : s.repetidos.length + ' endereços'}, ${total} MEIs)`,
      '<p>Um endereço antigo do escritório, ou o de outro contador, aparece aqui.</p>' + s.repetidos.map(g => `<h5>${esc(g.endereco)}</h5>` + lista(g.linhas)).join(''));
  }
  if (s.naoSaoMei.length) h += dobra('naosaomei', `Não são mais MEI na Receita (${s.naoSaoMei.length})`, '<p>No cadastro daqui seguem como MEI. Quem saiu do MEI e ficou no Simples entrega o PGDAS todo mês.</p>' + lista(s.naoSaoMei));
  if (s.baixadas.length) h += dobra('baixadas', `Baixados na Receita (${s.baixadas.length})`, '<p>No cadastro daqui seguem ativos.</p>' + lista(s.baixadas));
  if (st.semBase.length) h += dobra('sembase', `Sem dados na base pública (${st.semBase.length})`, '<p>Ela é atualizada uma vez por mês: o CNPJ novo ainda não aparece.</p>' + lista(st.semBase));
  return h;
}

function desenhar() {
  const total = st.meis.length, feitos = st.lidos.size, rodando = st.fase === 'rodando';
  const lendo = st.fase === 'lendo' || st.fase === 'sem_ler';
  $('emTexto').innerHTML = `A Receita diz o endereço de cada CNPJ. Aqui ela é consultada, um por um, ${lendo ? 'pros MEIs ativos' : total === 1 ? 'pro <b>único MEI ativo</b>' : `pros <b>${total} MEIs ativos</b>`} do cadastro, e aparece quem está com o do escritório: <b>${esc(ENDERECO)}</b>.`;
  $('emNota').textContent = 'Só lê: nada muda no cadastro.' + (lendo || !total ? '' : ` Leva ${tempoPrevisto(total)}, com esta aba aberta. Dá pra parar e continuar.`);
  $('emAnda').hidden = st.fase === 'antes' || lendo;
  const b = $('emBarra'); b.setAttribute('aria-valuemax', total); b.setAttribute('aria-valuenow', feitos);
  $('emCheio').style.width = total ? Math.round(feitos / total * 100) + '%' : '0';
  const s = separar(st.linhas);
  $('emConta').innerHTML = `Consultados <b>${feitos} de ${total}</b>, <b>${s.escritorio.length}</b> com o endereço do escritório`;
  // as listas que a pessoa abriu seguem abertas, e a rolagem não pula enquanto a consulta anda
  const el = $('emResultado'), abertas = new Set([...el.querySelectorAll('details[open]')].map(d => d.dataset.em));
  const corpo = el.closest('.em-corpo'), rolagem = corpo.scrollTop;
  const html = resultado();
  if (el._html !== html) { el._html = html; el.innerHTML = html; el.querySelectorAll('details').forEach(d => { d.open = abertas.has(d.dataset.em); }); corpo.scrollTop = rolagem; }
  const a = $('emAcao'), acabou = st.fase === 'pronto', temFalta = acabou && faltam().length;
  a.textContent = rodando ? 'Parar' : lendo ? (st.fase === 'sem_ler' ? 'Tentar de novo' : 'Iniciar') : st.fase === 'parado' ? 'Continuar' : temFalta ? 'Consultar os que faltaram' : acabou ? 'Rodar de novo' : 'Iniciar';
  a.disabled = st.fase === 'lendo' || (!lendo && !total) || st.gravando;
  const temLista = !rodando && s.escritorio.length > 0;
  const c = $('emCopiar'), t = $('emNaTarefa'), cor = (el, forte) => { el.classList.toggle('btn-primary', forte); el.classList.toggle('btn-ghost', !forte); };
  c.hidden = !temLista;
  t.hidden = !temLista || !st.tarefa || st.tarefa.status === 'concluida';
  t.disabled = st.gravando; t.textContent = st.gravando ? 'Gravando…' : 'Pôr a lista na tarefa';
  // o botão forte é o próximo passo: consultar, até acabar; depois, a lista na tarefa (ou copiada, sem a tarefa)
  cor(a, !acabou || !!temFalta || !temLista); cor(t, acabou && !temFalta); cor(c, acabou && !temFalta && t.hidden);
  if (!lendo && !total && st.fase === 'antes') dizer('Nenhum MEI ativo no cadastro.');
}

const itens = () => itensDaLista(separar(st.linhas).escritorio);
async function copiar() {
  const txt = itens().map(i => '☐ ' + i).join('\n');
  try { await navigator.clipboard.writeText(txt); dizer('Lista copiada.'); }
  catch (e) {
    // sem a área de transferência, a lista selecionada pra copiar à mão
    const h = $('emTDaqui').nextElementSibling, r = document.createRange(); r.selectNodeContents(h);
    const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r);
    dizer('O navegador não deixou copiar. A lista está selecionada: use o Ctrl+C.');
  }
}

async function porNaTarefa() {
  if (st.gravando || !st.tarefa) return;
  st.gravando = true; desenhar();
  const fim = (t, erro = false, html = false) => { st.gravando = false; desenhar(); dizer(t, erro, html); };
  const { data: t, error } = await semRejeitar(op.supabase.from('tarefas').select('id, titulo, descricao, status').eq('id', st.tarefa.id).maybeSingle());
  if (error) return fim('Não consegui ler a tarefa: ' + erroEmPortugues(error) + '. Nada foi gravado: tente de novo.', true);
  if (!t || t.status === 'concluida') return fim('A tarefa já foi concluída. Use o Copiar a lista.', true);
  const depois = acrescentarItens(t.descricao, itens()), novos = itensDoChecklist(depois).length - itensDoChecklist(t.descricao).length;
  const caminho = `<a href="${esc(RAIZ)}agenda.html?tarefa=${encodeURIComponent(t.id)}">Abrir a tarefa</a>`;
  if (!novos) return fim('Todos já estavam na tarefa. ' + caminho, false, true);
  // só grava se a descrição segue como foi lida (ninguém mexeu na tarefa no meio)
  let q = op.supabase.from('tarefas').update({ descricao: depois }).eq('id', t.id);
  q = t.descricao == null ? q.is('descricao', null) : q.eq('descricao', t.descricao);
  const { data: foi, error: eUp } = await semRejeitar(q.select('id'));
  if (eUp) return fim('Não consegui gravar na tarefa: ' + erroEmPortugues(eUp) + '. Tente de novo.', true);
  if (!foi || !foi.length) return fim('Alguém mexeu na tarefa agora. Nada foi gravado: clique de novo.', true);
  await semRejeitar(op.supabase.from('tarefa_historico').insert({ tarefa_id: t.id, autor: op.autor || null,
    descricao: `${novos === 1 ? '1 MEI' : novos + ' MEIs'} com o endereço do escritório na lista da tarefa, pela consulta da Receita.` }));
  fim(`${novos === 1 ? '1 MEI entrou' : novos + ' MEIs entraram'} na tarefa, um ☐ pra cada. ` + caminho, false, true);
}
