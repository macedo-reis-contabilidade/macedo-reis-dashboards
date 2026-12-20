// =====================================================================
// MACEDO & REIS — A busca geral (19/12/2026)
// O item 2 do que ficou pra depois do "mais alegria" (13/11/2026; no Projeto, gestao/layout-alegria.md): "digitar o nome
// da tela ou do cliente e ir". Feita nas melhorias gerais que o Samuel pediu em 19/12/2026 ("olhe pra todo sistema e
// pense no que e como melhorar"): são umas 90 telas e perto de mil empresas, e o caminho até uma tela era o Painel,
// Setores, o setor e o card.
//   - o botão Buscar no alto de toda tela com login (quem monta é o auth-guard.js) e o atalho Ctrl+K (⌘K no Mac);
//   - as telas: as do Painel central e as dos painéis (assets/js/modulos.js), pelo nome do card, pelo painel e por umas
//     palavras a mais (PALAVRAS: o que a equipe digita e o nome do card não diz, como "difal" ou "inter");
//   - as empresas: o cadastro e a carteira (assets/js/cliente-cadastro.js: o nome, o fantasia ou o CNPJ, as da carteira
//     primeiro), e a empresa abre na ficha;
//   - sem nada digitado, as telas e as fichas abertas por último neste navegador (assets/js/recentes.js);
//   - com algo digitado, a última linha é sempre "Procurar … na Ajuda" (ajuda.html?q=…, linkDaAjuda), que abre a Ajuda
//     com a busca dela feita: o "como troco a senha" que não é tela nem empresa tem onde ir;
//   - as ações (20/12/2026, ACOES): a tarefa nova sem sair da tela (o formulário de sempre, nova-tarefa.js, com o setor
//     da tela; criada, o aviso embaixo e o "mr:tarefas-mudaram"), as atrasadas e os avisos do vigia (o assistente), o chat
//     da equipe, o tema e a senha. A tarefa nova também aparece sem nada digitado, depois das abertas por último;
//   - as fixadas (20/12/2026, recentes.js): sem nada digitado, as telas e as fichas fixadas no Painel vêm primeiro; e a
//     ação "Fixar esta tela no Painel" (ou "Tirar", ou "esta empresa", na ficha), achada por "fixar", "atalho", "painel".
// As setas andam, o Enter abre (com o Ctrl, em outra aba), o Esc fecha; o clique é um link de verdade (o botão do meio e
// o Ctrl+clique abrem em outra aba). A busca só lê: quem grava é o formulário da tarefa nova. O que vem do banco (o nome da
// empresa) entra como texto.
// A janela nasce no primeiro clique: a tela que nunca abre a busca não tem nada além do botão.
// Testes: tests/busca-geral.test.mjs e tests/harness/busca-geral.py.
// =====================================================================

import { PAINEIS } from './modulos.js';
import { lerRecentes, FICHA, textoDoQuando, paginaDe, lerFixas, alternarFixa, telaDaFaixa, chaveDoItem, MAX_FIXAS } from './recentes.js';
import { acharNoCadastro, detalheDoCadastro, nomeDoCadastro, carregarCadastro } from './cliente-cadastro.js';
import { nomePorEmail } from './equipe.js';

const RAIZ = new URL('../../', import.meta.url);   // a raiz do site (este arquivo mora em assets/js/)

// as telas do Painel central que não estão dentro de um painel
export const TELAS_DO_PAINEL = [
  ['index.html', 'Painel central', 'inicio'],
  ['agenda.html', 'Agenda', 'tarefas rotinas hoje atrasadas'],
  ['clientes/index.html', 'Cadastro de clientes', 'clientes empresas base mestre'],
  ['setores.html', 'Setores', ''],
  ['atendimento.html', 'Atendimento', 'whatsapp conversas'],
  ['noticias.html', 'Notícias', ''],
  ['integracoes.html', 'Integrações', 'pontes'],
  ['ajuda.html', 'Ajuda', 'manual novidades'],
];

// o que a equipe digita e o nome do card não diz
export const PALAVRAS = {
  'dp-folha.html': 'folha de pagamento recibos cartao ponto',
  'dp-decimo-terceiro.html': 'decimo terceiro',
  'dp-convencoes.html': 'sindicato coletiva',
  'dp-jornada.html': 'jornada 40 horas',
  'dp-custo.html': 'funcionario simulador contratar',
  'dp-admissoes.html': 'admissao funcionario',
  'dp-rescisoes.html': 'rescisao demissao',
  'fiscal-reforma.html': 'ibs cbs opcao por fora',
  'fiscal-comparativo.html': 'simples presumido real regime',
  'fiscal-analisador.html': 'cclasstrib classtrib credito ncm',
  'fiscal-regularizacao.html': 'parcelamento debitos divida',
  'fiscal-obrigacoes.html': 'pgdas dctf efd guias',
  'fiscal-destda.html': 'difal icms st',
  'fiscal-nfse-tomadas.html': 'nfse nota servico',
  'fiscal-nfse-prestadas.html': 'nfse nota servico',
  'contabil-controle.html': 'contabilidade fechamento',
  'contabil-dre.html': 'demonstrativo resultado',
  'societario-alvaras.html': 'alvara bombeiros prefeitura',
  'societario-certificados.html': 'certificado a1 a3',
  'comercial-carteira.html': 'clientes entradas saidas inadimplentes',
  'comercial-precificacao.html': 'proposta orcamento honorarios planos mei',
  'comercial-transicao.html': 'entrada saida cnpj novo',
  'comercial-servicos.html': 'produtos whatsapp abertura alteracao transformacao extincao',
  'comercial-consultorias.html': 'sessao pauta',
  'financeiro-boletos.html': 'cobranca inter adicional anual',
  'financeiro-faturaveis.html': 'cobranca',
  'relatorios-vivos.html': 'dre caixa fechamento previsao conta azul emprestimos',
  'irpf-declaracoes.html': 'imposto de renda',
  'integracao-dominio.html': 'ponte',
  'integracao-receita.html': 'integra contador serpro procuracao pgdas das',
};

// pra comparar: sem maiúscula, sem acento ("13º" vira "13o") e sem pontuação
export const normalizar = t => String(t == null ? '' : t).toLowerCase().normalize('NFKD')
  .replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

// as telas da busca, na ordem do Painel e dos painéis: { href, nome, onde, chave, palavras }. O nome de um painel é o do
// card que o mostra (dp.html é o "Departamento pessoal" de Setores); a tela de dois painéis (o Fator R) entra uma vez, no
// primeiro, e é achada pelo nome dos dois
export function catalogoDeTelas(paineis = PAINEIS) {
  const nomeLongo = new Map();
  for (const p of Object.values(paineis)) for (const [h, n] of p.modulos) if (paineis[h] && !nomeLongo.has(h)) nomeLongo.set(h, n);
  const porHref = new Map();
  const por = (href, nome, onde, extra) => {
    const ja = porHref.get(href);
    if (ja) { ja.extra.push(onde, extra); return; }
    porHref.set(href, { href, nome, onde, extra: [extra] });
  };
  // o Painel central não diz onde fica; as outras telas dele dizem "Painel central"
  for (const [h, n, extra] of TELAS_DO_PAINEL) por(h, n, h === 'index.html' ? '' : 'Painel central', extra);
  for (const [chave, p] of Object.entries(paineis)) {
    const onde = nomeLongo.get(chave) || p.nome;
    for (const [h, n] of p.modulos) por(h, nomeLongo.get(h) || n, onde, p.nome);
  }
  return [...porHref.values()].map(t => ({
    href: t.href, nome: t.nome, onde: t.onde, chave: normalizar(t.nome),
    palavras: normalizar([t.nome, t.onde, ...t.extra, PALAVRAS[t.href] || ''].join(' ')).split(' ').filter(Boolean),
  }));
}

// as telas que batem com o que foi digitado: cada palavra digitada é o começo de uma palavra do nome, do painel ou das
// palavras a mais. Primeiro o nome igual, depois o nome que começa com o texto, depois o que tem tudo no nome; no empate,
// a ordem do catálogo
export function acharTelas(catalogo, digitado, limite = 6) {
  const q = normalizar(digitado);
  if (!q) return [];
  const qs = q.split(' ');
  const achadas = [];
  catalogo.forEach((t, i) => {
    if (!qs.every(p => t.palavras.some(w => w.startsWith(p)))) return;
    const doNome = t.chave.split(' ');
    const ponto = t.chave === q ? 4 : t.chave.startsWith(q) ? 3 : qs.every(p => doNome.some(w => w.startsWith(p))) ? 2 : 1;
    achadas.push({ t, ponto, i });
  });
  return achadas.sort((a, b) => (b.ponto - a.ponto) || (a.i - b.i)).slice(0, limite).map(x => x.t);
}

// as ações (20/12/2026, nas melhorias que o Samuel pediu): o que se faz de qualquer tela, sem ir até a tela certa — a
// tarefa nova (o formulário de sempre, nova-tarefa.js), as atrasadas e os avisos do vigia (o assistente), o chat da equipe,
// o tema e a senha. Achadas como as telas (cada palavra digitada é o começo de uma palavra do nome ou das palavras a mais),
// com duas letras ou mais. O href é o caminho de quem abre em outra aba (o Ctrl+clique); sem ele, a própria tela
export const ACOES = [
  { id: 'nova-tarefa', nome: 'Nova tarefa', det: 'criar uma tarefa sem sair desta tela', palavras: 'criar adicionar incluir lembrete afazer pendencia', href: 'agenda.html' },
  { id: 'atrasadas', nome: 'Revisar as minhas atrasadas', det: 'com o assistente, uma por uma', palavras: 'atrasos vencidas pendentes', href: 'agenda.html' },
  { id: 'vigia', nome: 'Os meus avisos do vigia', det: 'o que o sistema achou pra você conferir', palavras: 'alertas achados pendencias', href: 'index.html?vigia=meus' },
  { id: 'chat', nome: 'Chat da equipe', det: 'as conversas do escritório', palavras: 'mensagens conversas recado beep', href: '' },
  { id: 'tema', nome: '', det: 'as cores do sistema, neste navegador', palavras: 'tema cores claro escuro modo noturno', href: '' },
  { id: 'senha', nome: 'Trocar a minha senha', det: 'a senha de entrar no sistema', palavras: 'mudar alterar', href: '' },
  // só na tela que pode ser fixada (fixarAqui): o nome e o que acontece vêm de acaoDeFixar
  { id: 'fixar', nome: '', det: '', palavras: 'fixar fixa atalho atalhos painel favorito favoritos tirar desafixar soltar', href: '' },
];
// a ação de fixar a tela aberta no Painel (as fixadas do Painel central, recentes.js): o nome e o que acontece.
// `fixar`: { ficha, fixada, cheia }, de fixarAqui; sem ele, a tela não pode ser fixada e a ação não aparece
export function acaoDeFixar(fixar) {
  if (!fixar) return null;
  const o = fixar.ficha ? 'esta empresa' : 'esta tela';
  if (fixar.fixada) return { nome: 'Tirar ' + o + ' do Painel', det: 'sai das fixadas do Painel central' };
  if (fixar.cheia) return { nome: 'Fixar ' + o + ' no Painel', det: 'já são ' + MAX_FIXAS + ' fixadas: tire uma no Painel antes' };
  return { nome: 'Fixar ' + o + ' no Painel', det: 'fica no alto do Painel central, até você tirar' };
}
const nomeDaAcao = (a, tema, fixar) => a.id === 'tema' ? (tema === 'claro' ? 'Tema escuro' : 'Tema claro') : a.id === 'fixar' ? acaoDeFixar(fixar).nome : a.nome;
export function acharAcoes(digitado, { tema = 'escuro', fixar = null } = {}) {
  const q = normalizar(digitado);
  if (q.replace(/ /g, '').length < 2) return [];
  const qs = q.split(' ');
  return ACOES.filter(a => a.id !== 'fixar' || fixar).map(a => ({ a, nome: nomeDaAcao(a, tema, fixar) }))
    .filter(({ a, nome }) => { const ws = normalizar(nome + ' ' + a.palavras).split(' '); return qs.every(p => ws.some(w => w.startsWith(p))); })
    .map(({ a, nome }) => ({ id: a.id, nome, det: a.id === 'fixar' ? acaoDeFixar(fixar).det : a.det, href: a.href }));
}
// o setor da tarefa nova pela tela de onde ela é criada (a regra do assistente, setorDaTela): os Boletos dão "financeiro";
// a Agenda e o Painel, "geral"
export function setorDaPagina(p) {
  const c = String(p || '');
  if (c.startsWith('clientes/')) return 'clientes';
  if (c === 'fator-r.html') return 'contabil';
  const m = /^(dp|fiscal|contabil|financeiro|comercial|societario|irpf|gestao)[-.]/.exec(c);
  return m ? m[1] : 'geral';
}
// o aviso de quando a tarefa nova foi criada
export function textoDoCriado(tipo, n) {
  const k = Math.max(1, Math.round(Number(n) || 1));
  if (tipo === 'rotina') return 'Rotina criada.';
  if (tipo === 'recorrente') return k === 1 ? 'Tarefa recorrente criada.' : k + ' tarefas recorrentes criadas, uma por empresa.';
  return k === 1 ? 'Tarefa criada.' : k + ' tarefas criadas, uma por empresa.';
}

// sem nada digitado: as telas da busca e as fichas abertas por último, sem a tela de agora (nem a ficha de agora) e sem
// as fixadas (`sem`, as chaves do chaveDoItem), que vêm antes
export function recentesDaBusca(lista, catalogo, { aqui = null, aquiId = null, n = 6, sem = null } = {}) {
  const porHref = new Map(catalogo.map(t => [t.href, t]));
  const saida = [];
  for (const r of lista || []) {
    if (saida.length >= n) break;
    if (sem && sem.has(chaveDoItem(r))) continue;
    if (r.id) {
      if (r.p === FICHA && r.nome && r.id !== aquiId) saida.push({ href: FICHA + '?id=' + r.id, nome: r.nome, onde: 'Ficha da empresa', quando: r.em });
      continue;
    }
    if (r.p === aqui) continue;
    const t = porHref.get(r.p);
    if (t) saida.push({ href: t.href, nome: t.nome, onde: t.onde, quando: r.em });
  }
  return saida;
}

// sem nada digitado, antes de tudo: as fixadas no Painel (as telas da busca e as fichas), sem a tela de agora
export function fixasDaBusca(fixas, catalogo, { aqui = null, aquiId = null } = {}) {
  const porHref = new Map(catalogo.map(t => [t.href, t]));
  const saida = [];
  for (const r of fixas || []) {
    if (r.id) {
      if (r.p === FICHA && r.nome && r.id !== aquiId) saida.push({ href: FICHA + '?id=' + r.id, nome: r.nome, onde: 'Ficha da empresa' });
      continue;
    }
    if (r.p === aqui) continue;
    const t = porHref.get(r.p);
    if (t) saida.push({ href: t.href, nome: t.nome, onde: t.onde });
  }
  return saida;
}

// ---------- na tela ----------
const ehMac = () => { try { return /Mac|iPhone|iPad/i.test(navigator.platform || navigator.userAgent || ''); } catch (e) { return false; } };
const LUPA = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.6-3.6"/></svg>';

let ui = null;   // a janela, montada no primeiro uso

function criar(tag, classe, texto) {
  const e = document.createElement(tag);
  if (classe) e.className = classe;
  if (texto != null) e.textContent = texto;
  return e;
}

/** Põe o botão Buscar no alto da tela e liga o Ctrl+K. Uma vez por tela; sem a barra do alto, nada. */
export function iniciarBusca({ supabase = null, email = '' } = {}) {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => iniciarBusca({ supabase, email }), { once: true });
    return null;
  }
  const acoes = document.querySelector('.topbar-actions');
  if (!acoes || acoes.querySelector('.tb-busca')) return null;
  const ctx = { supabase, email, catalogo: catalogoDeTelas(), dados: null, lendo: false, erro: false };
  const atalho = ehMac() ? '⌘K' : 'Ctrl K';
  const b = criar('button', 'tb-busca');
  b.type = 'button';
  b.title = 'Buscar uma tela, uma empresa ou uma ação (' + (ehMac() ? '⌘K' : 'Ctrl+K') + ')';
  b.setAttribute('aria-label', 'Buscar uma tela, uma empresa ou uma ação');
  b.setAttribute('aria-keyshortcuts', 'Control+K Meta+K');
  b.setAttribute('aria-haspopup', 'dialog');
  b.innerHTML = LUPA;
  b.append(criar('span', 'tb-busca-t', 'Buscar'), criar('kbd', null, atalho));
  b.addEventListener('click', () => abrir(ctx));
  acoes.prepend(b);
  // na captura: vale também com o foco num campo que segura as teclas
  document.addEventListener('keydown', e => {
    if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey || e.repeat || String(e.key).toLowerCase() !== 'k') return;
    e.preventDefault();
    if (ui && !ui.ov.hidden) fechar(); else abrir(ctx);
  }, true);
  // a tela que volta do histórico (o voltar do navegador) volta sem a busca aberta
  window.addEventListener('pagehide', () => { if (ui && !ui.ov.hidden) fechar(); });
  return b;
}

function montar(ctx) {
  const ov = criar('div', 'bu-ov');
  ov.hidden = true;
  const caixa = criar('div', 'bu-caixa');
  caixa.setAttribute('role', 'dialog');
  caixa.setAttribute('aria-modal', 'true');
  caixa.setAttribute('aria-label', 'Buscar uma tela, uma empresa ou uma ação');
  const topo = criar('div', 'bu-topo');
  const lupa = criar('span', 'bu-lupa');
  lupa.innerHTML = LUPA;
  const input = criar('input');
  input.type = 'search';
  input.id = 'buBusca';
  input.placeholder = 'Uma tela, uma empresa ou uma ação (nova tarefa, tema, senha…)';
  input.autocomplete = 'off';
  input.spellcheck = false;
  input.setAttribute('role', 'combobox');
  input.setAttribute('aria-autocomplete', 'list');
  input.setAttribute('aria-expanded', 'true');
  input.setAttribute('aria-controls', 'buLista');
  input.setAttribute('aria-label', 'Buscar uma tela, uma empresa ou uma ação');
  const fecharB = criar('button', 'bu-fechar', 'Fechar');
  fecharB.type = 'button';
  fecharB.setAttribute('data-janela-fechar', '');
  fecharB.setAttribute('aria-label', 'Fechar a busca');
  topo.append(lupa, input, fecharB);
  const lista = criar('div', 'bu-lista');
  lista.id = 'buLista';
  lista.setAttribute('role', 'listbox');
  lista.setAttribute('aria-label', 'Resultados da busca');
  const nota = criar('div', 'bu-nota');
  nota.setAttribute('aria-live', 'polite');
  const pe = criar('div', 'bu-pe');
  for (const t of ['↑ ↓ escolhe', 'Enter abre', (ehMac() ? '⌘' : 'Ctrl') + '+Enter abre em outra aba', 'Esc fecha']) pe.append(criar('span', null, t));
  caixa.append(topo, lista, nota, pe);
  ov.append(caixa);
  document.body.append(ov);

  const u = { ov, input, lista, nota, itens: [], ativo: -1, antes: null };
  input.addEventListener('input', () => desenhar(ctx));
  input.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!u.itens.length) return;
      const passo = e.key === 'ArrowDown' ? 1 : -1;
      marcar((u.ativo + passo + u.itens.length) % u.itens.length, true);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const i = u.ativo >= 0 ? u.ativo : 0;
      if (u.itens[i]) ir(u.itens[i], e.ctrlKey || e.metaKey, ctx);
    } else if (e.key === 'Escape') {
      e.preventDefault();   // o janelas.js respeita: fecha só a busca
      fechar();
    } else if (e.key === 'Tab') {
      e.preventDefault();   // o foco fica no campo: as setas é que andam pela lista
    }
  });
  fecharB.addEventListener('click', fechar);
  ov.addEventListener('mousedown', e => { if (e.target === ov) { e.preventDefault(); fechar(); } });
  lista.addEventListener('pointermove', e => {
    const a = e.target.closest && e.target.closest('.bu-op');
    if (a) marcar(Number(a.dataset.i), false);
  });
  lista.addEventListener('click', e => {
    const a = e.target.closest && e.target.closest('.bu-op');
    if (!a) return;
    const outraAba = e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0;
    // a ação sem tela própria (o tema, o chat) acontece aqui mesmo, com ou sem o Ctrl
    if (a.dataset.acao && (!outraAba || a.dataset.semLink === '1')) { e.preventDefault(); fazer(a.dataset.acao, ctx); return; }
    if (outraAba) return;   // outra aba: o navegador cuida
    fechar(false);
  });
  return u;
}

// ---------- as ações ----------
const temaAgora = () => document.documentElement.getAttribute('data-theme') === 'light' ? 'claro' : 'escuro';
function hrefDaAcao(a) {
  if (a.id === 'senha') {
    const u = new URL('login.html', RAIZ);
    u.searchParams.set('trocar', '1');
    u.searchParams.set('redirect', location.pathname + location.search);
    return u.href;
  }
  return a.href ? new URL(a.href, RAIZ).href : location.href;
}
// pede ao assistente (o balão de toda tela com login); sem ele, o endereço de sempre
function pedir(evento, detail, senao) {
  const d = { ...detail };
  try { window.dispatchEvent(new CustomEvent(evento, { detail: d })); } catch (e) { /* segue */ }
  if (!d.atendido && senao) window.location.href = new URL(senao, RAIZ).href;
}
let avisoEl = null, avisoTimer = null;
function avisarFeito(texto) {
  if (!avisoEl) {
    avisoEl = criar('div', 'bu-feito');
    avisoEl.setAttribute('role', 'status');
    avisoEl.hidden = true;
    document.body.append(avisoEl);
  }
  avisoEl.textContent = texto;
  avisoEl.hidden = false;
  clearTimeout(avisoTimer);
  avisoTimer = setTimeout(() => { avisoEl.hidden = true; }, 5000);
}
async function fazer(id, ctx) {
  fechar(id === 'tema');   // o tema devolve o foco pra onde estava; as outras levam o foco pra onde abrem
  if (id === 'tema') { try { (await import('./theme.js')).alternarTema(); } catch (e) { /* sem o tema */ } return; }
  if (id === 'senha') { window.location.href = hrefDaAcao({ id }); return; }
  if (id === 'atrasadas') return pedir('mr:revisar-atrasadas', {}, 'agenda.html');
  if (id === 'vigia') return pedir('mr:ver-vigia', {}, 'index.html?vigia=meus');
  if (id === 'chat') return pedir('mr:abrir-aba', { aba: 'equipe' }, null);
  if (id === 'fixar') {
    const f = fixarAqui(ctx);
    if (!f) return;
    const o = f.ficha ? 'Empresa' : 'Tela';
    if (!f.fixada && f.cheia) { avisarFeito('Já são ' + MAX_FIXAS + ' fixadas no Painel. Tire uma lá pra fixar ' + (f.ficha ? 'esta empresa' : 'esta tela') + '.'); return; }
    const r = alternarFixa(ctx.email, f.item);
    if (!r.ok) { avisarFeito('Não consegui guardar a fixada neste navegador.'); return; }
    avisarFeito(r.fixada ? o + ' fixada no Painel central.' : o + ' tirada do Painel central.');
    return;
  }
  if (id === 'nova-tarefa') {
    try {
      const { abrirNovaTarefa } = await import('./nova-tarefa.js');
      abrirNovaTarefa({ setor: setorDaPagina(onde().aqui), responsavel: nomePorEmail(ctx.email || ''), usuarioEmail: ctx.email || null, historico: 'Tarefa criada pela busca geral.',
        aoSalvar: async (tipo, n) => {
          avisarFeito(textoDoCriado(tipo, n));
          try { window.dispatchEvent(new CustomEvent('mr:tarefas-mudaram')); } catch (e) { /* segue */ }
        } });
    } catch (e) { window.location.href = new URL('agenda.html', RAIZ).href; }
  }
}

function abrir(ctx) {
  if (!ui) ui = montar(ctx);
  if (!ui.ov.hidden) { ui.input.focus(); return; }
  ui.antes = document.activeElement;
  ui.input.value = '';
  ui.ov.hidden = false;
  document.documentElement.classList.add('com-busca');
  desenhar(ctx);
  ui.input.focus();
  lerEmpresas(ctx);
}

function fechar(devolverFoco = true) {
  if (!ui || ui.ov.hidden) return;
  ui.ov.hidden = true;
  document.documentElement.classList.remove('com-busca');
  const antes = ui.antes;
  ui.antes = null;
  if (devolverFoco && antes && antes.isConnected && typeof antes.focus === 'function') { try { antes.focus(); } catch (e) { /* sem foco */ } }
}

// o cadastro e a carteira, uma vez por tela (a leitura que falhou tenta de novo depois de 30 segundos)
function lerEmpresas(ctx) {
  if (ctx.dados || ctx.lendo || !ctx.supabase) return;
  ctx.lendo = true;
  carregarCadastro(ctx.supabase)
    .then(d => { ctx.dados = d; ctx.erro = false; })
    .catch(() => { ctx.erro = true; })
    .finally(() => { ctx.lendo = false; if (ui && !ui.ov.hidden) desenhar(ctx); });
}

// o item da Ajuda: a busca da Ajuda com o que foi digitado (até 80 letras no endereço)
export function linkDaAjuda(digitado) {
  const q = String(digitado == null ? '' : digitado).replace(/\s+/g, ' ').trim();
  return { href: 'ajuda.html?q=' + encodeURIComponent(q.slice(0, 80)), nome: 'Procurar "' + (q.length > 60 ? q.slice(0, 60) + '…' : q) + '" na Ajuda', det: 'como usar cada parte do sistema' };
}

function onde() {
  const p = paginaDe(location.href, RAIZ.href);
  const id = p === FICHA ? new URLSearchParams(location.search).get('id') : null;
  return { aqui: p, aquiId: id };
}

// a tela de agora pode ser fixada no Painel? As telas dos setores e das integrações (as da faixa do Painel) e a ficha da
// empresa (pelo nome que ela guardou nas abertas por último). { item, ficha, fixada, cheia } ou null
function fixarAqui(ctx) {
  const { aqui, aquiId } = onde();
  if (!ctx.email || !aqui) return null;
  const fixas = lerFixas(ctx.email);
  let item = null;
  if (aqui === FICHA) {
    if (!aquiId) return null;
    const r = [...fixas, ...lerRecentes(ctx.email)].find(x => x.id === aquiId && x.nome);
    if (!r) return null;
    item = { p: FICHA, id: aquiId, nome: r.nome };
  } else if (telaDaFaixa(aqui)) item = { p: aqui };
  else return null;
  const k = chaveDoItem(item);
  return { item, ficha: !!item.id, fixada: fixas.some(r => chaveDoItem(r) === k), cheia: fixas.length >= MAX_FIXAS };
}

function desenhar(ctx) {
  const q = ui.input.value;
  const temTexto = !!normalizar(q);
  const grupos = [];
  const daAcao = a => ({ acao: a.id, href: hrefDaAcao(a), nome: a.nome, det: a.det, semLink: !a.href && a.id !== 'senha' });
  let recentes = 0;
  if (!temTexto) {
    // as fixadas no Painel primeiro; as abertas por último, sem elas
    const fixas = lerFixas(ctx.email);
    const fix = fixasDaBusca(fixas, ctx.catalogo, onde());
    if (fix.length) grupos.push({ titulo: 'Fixadas', itens: fix.map(r => ({ href: r.href, nome: r.nome, det: r.onde })) });
    const rec = recentesDaBusca(lerRecentes(ctx.email), ctx.catalogo, { ...onde(), n: fix.length ? 5 : 7, sem: new Set(fixas.map(chaveDoItem)) });
    recentes = rec.length + fix.length;
    if (rec.length) grupos.push({ titulo: 'Abertas por último', itens: rec.map(r => ({ href: r.href, nome: r.nome, det: [r.onde, textoDoQuando(r.quando)].filter(Boolean).join(' · ') })) });
    // a tarefa nova, depois das abertas por último: o Enter sem nada digitado segue abrindo a última tela
    grupos.push({ titulo: 'Ações', itens: [daAcao(ACOES[0])] });
  } else {
    const telas = acharTelas(ctx.catalogo, q, 8);
    if (telas.length) grupos.push({ titulo: 'Telas', itens: telas.map(t => ({ href: t.href, nome: t.nome, det: t.onde })) });
    const acoes = acharAcoes(q, { tema: temaAgora(), fixar: fixarAqui(ctx) });
    if (acoes.length) grupos.push({ titulo: 'Ações', itens: acoes.map(daAcao) });
    if (ctx.dados) {
      const emp = acharNoCadastro(ctx.dados.lista, q, { naCarteira: ctx.dados.naCarteira, limite: 6 });
      if (emp.length) grupos.push({ titulo: 'Empresas', itens: emp.map(c => ({ href: FICHA + '?id=' + c.id, nome: nomeDoCadastro(c), det: detalheDoCadastro(c, ctx.dados.naCarteira) || 'Ficha da empresa' })) });
    }
  }
  const achou = grupos.reduce((n, g) => n + g.itens.length, 0);
  // por último, sempre: o que foi digitado na busca da Ajuda (ajuda.html?q=), pra "como troco a senha" ter onde ir
  if (temTexto) grupos.push({ titulo: 'Ajuda', itens: [linkDaAjuda(q)] });
  ui.itens = [];
  const partes = [];
  grupos.forEach((g, gi) => {
    const grupo = criar('div', 'bu-grupo');
    grupo.setAttribute('role', 'group');
    const titulo = criar('div', 'bu-gt', g.titulo);
    titulo.id = 'buG' + gi;
    grupo.setAttribute('aria-labelledby', titulo.id);
    grupo.append(titulo);
    for (const it of g.itens) {
      const i = ui.itens.length;
      const a = criar('a', 'bu-op');
      a.id = 'buOp' + i;
      a.dataset.i = String(i);
      a.href = new URL(it.href, RAIZ).href;
      a.tabIndex = -1;
      a.setAttribute('role', 'option');
      a.setAttribute('aria-selected', 'false');
      if (it.acao) a.dataset.acao = it.acao;
      if (it.semLink) a.dataset.semLink = '1';
      a.append(criar('span', 'bu-n', it.nome));
      if (it.det) a.append(criar('span', 'bu-d', it.det));
      grupo.append(a);
      ui.itens.push({ ...it, url: a.href });
    }
    partes.push(grupo);
  });
  ui.lista.replaceChildren(...partes);
  ui.lista.hidden = !partes.length;
  ui.input.setAttribute('aria-expanded', partes.length ? 'true' : 'false');
  ui.ativo = -1;
  if (ui.itens.length) marcar(0, false); else ui.input.removeAttribute('aria-activedescendant');
  // o que dizer embaixo: como usar, o que ainda está lendo ou por que não achou
  let texto = '';
  if (!temTexto) {
    if (!recentes) texto = 'Digite o nome de uma tela (Boletos, 13º, Fator R…), de uma empresa (o nome, o fantasia ou o CNPJ) ou uma ação (nova tarefa, tema, senha…).';
  } else if (ctx.lendo) {
    texto = achou ? 'Ainda lendo o cadastro das empresas…' : 'Procurando…';
  } else if (ctx.erro || !ctx.supabase) {
    texto = 'Não consegui ler o cadastro das empresas agora: só as telas.' + (achou ? '' : ' Nenhuma tela com esse nome.');
  } else if (!achou) {
    texto = 'Nenhuma tela nem empresa com "' + q.trim().slice(0, 60) + '".';
  }
  ui.nota.textContent = texto;
  ui.nota.hidden = !texto;
}

function marcar(i, rolar) {
  if (!ui) return;
  const ops = ui.lista.querySelectorAll('.bu-op');
  ops.forEach((a, k) => a.setAttribute('aria-selected', k === i ? 'true' : 'false'));
  ui.ativo = i;
  const a = ops[i];
  if (a) {
    ui.input.setAttribute('aria-activedescendant', a.id);
    if (rolar && typeof a.scrollIntoView === 'function') a.scrollIntoView({ block: 'nearest' });
  }
}

function ir(item, outraAba, ctx) {
  if (item.acao && (!outraAba || item.semLink)) { fazer(item.acao, ctx); return; }
  if (outraAba) {
    window.open(item.url, '_blank', 'noopener');
    return;
  }
  fechar(false);
  window.location.href = item.url;
}
