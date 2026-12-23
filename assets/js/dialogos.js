// =====================================================================
// MACEDO & REIS — As perguntas e os avisos do sistema (23/12/2026)
// As perguntas de sim ou não ("Excluir esta tarefa?"), os campos de uma linha ("Nome da rotina") e os avisos ("Escreva
// o andamento.") saíam na janela do navegador, com o endereço do site em cima e os botões "OK" e "Cancelar" pra tudo.
// Aqui elas têm a cara do sistema, nos dois temas e no celular, e o botão diz o que ele faz ("Excluir", "Fechar sem
// salvar", "Só deste mês").
//
//   if (!(await perguntar('Excluir esta tarefa?', { sim: 'Excluir', perigo: true }))) return;
//   const nome = await pedirTexto('Nova rotina', { rotulo: 'Nome da rotina', sim: 'Criar' });   // null = desistiu
//   const qual = await escolher('Remover deste mês?', [{ valor: 'mes', rotulo: 'Só deste mês' }, …]);   // null = desistiu
//   alert('Escolha a data.');   // o auth-guard liga o aviso: as telas seguem chamando o alert de sempre
//
// O Enter confirma, o Esc desiste e o foco volta pra onde estava. Um de cada vez: o que chega com outro aberto espera.
// A do navegador segura a tela inteira até a resposta; esta não. Por isso as três primeiras são sempre com o await (o
// tests/dialogos.test.mjs confere), e o aviso que vem antes de trocar de tela usa o await avisarNaTela(…).
// O texto entra sempre como texto (textContent): o nome de um cliente nunca vira HTML.
// =====================================================================

const temTela = typeof window !== 'undefined' && typeof document !== 'undefined';
const alertaDoNavegador = temTela && window.alert ? window.alert.bind(window) : () => {};

// sem o <dialog> (navegador muito antigo) e nos testes de tela, que respondem às janelas do navegador, valem as de lá
const asDoNavegador = () => temTela && (window.__dialogosDoNavegador === true
  || typeof HTMLDialogElement === 'undefined' || typeof HTMLDialogElement.prototype.showModal !== 'function');

/** O texto em duas partes: a pergunta (ou a primeira frase), em destaque, e o resto, embaixo. */
export function partesDoTexto(texto) {
  const t = String(texto == null ? '' : texto).trim().replace(/^(⚠\uFE0F?|[✓✔])\s*/u, '');   // o sinal ao lado já diz
  const quebra = t.indexOf('\n');
  let titulo = quebra < 0 ? t : t.slice(0, quebra).trim();
  let resto = quebra < 0 ? '' : t.slice(quebra + 1).trim();
  // "Excluir esta tarefa? Esta ação não pode ser desfeita." e "Não consegui salvar. O texto ficou no campo." (o ponto de uma
  // sigla no nome da empresa, "J. P. Silva", e o do "Sr." não cortam; a linha que é uma pergunta só fica inteira)
  const m = titulo.match(/^(.{3,}?\?)\s+(\S.*)$/su) || (!titulo.endsWith('?') && titulo.match(/^(.*?[\p{L}\d)"”]{3}[.!])\s+(\p{Lu}.*)$/su));
  if (m) { titulo = m[1]; resto = m[2] + (resto ? '\n\n' + resto : ''); }
  return { titulo, resto };
}

/** O sinal do aviso: o que falhou em vermelho, o que ficou pela metade em amarelo, o que deu certo em verde, o resto
 *  neutro. */
export function tomDoAviso(texto) {
  const t = String(texto == null ? '' : texto).trim();
  if (/^(erro\b|não consegui|não deu|não salvou|não foi possível|falh(a|ou)\b)/i.test(t)) return 'erro';
  if (/^⚠|^atenção\b|, mas\b|só não foi possível/iu.test(t)) return 'cuidado';   // "O caso foi criado, mas …"
  if (/^(✓|✔|pronto\b|alterações salvas|tarefa recorrente criada|\d+ regras? recorrentes? criadas?)/i.test(t)) return 'ok';
  return 'aviso';
}

const SINAL = { pergunta: '?', escrever: '✎', cuidado: '!', perigo: '!', erro: '!', aviso: 'i', ok: '✓' };

let ocupado = false;
const fila = [];
let contador = 0;

function enfileirar(pedido) {
  return new Promise(resolver => { fila.push({ ...pedido, resolver }); andar(); });
}

function andar() {
  if (ocupado || !fila.length) return;
  ocupado = true;
  const p = fila.shift();
  const abrir = () => mostrar(p, valor => { ocupado = false; p.resolver(valor); andar(); });
  // o aviso abre depois do que vem na mesma vez: "alert('Escreva o andamento.'); campo.focus();" põe o foco no campo, e
  // é pra ele que o foco volta quando o aviso fecha
  if (p.tipo === 'aviso') setTimeout(abrir, 0); else abrir();
}

const el = (tag, classe, texto) => {
  const e = document.createElement(tag);
  if (classe) e.className = classe;
  if (texto != null) e.textContent = texto;
  return e;
};

function mostrar(p, fim) {
  const n = ++contador, abertoEm = Date.now();
  const { titulo, resto } = partesDoTexto(p.texto);
  const tom = p.tipo === 'aviso' ? tomDoAviso(p.texto) : p.perigo ? 'perigo' : /^\s*⚠/u.test(p.texto) ? 'cuidado'
    : p.tipo === 'texto' && !/\?$/.test(titulo) ? 'escrever' : 'pergunta';
  let valor = p.tipo === 'aviso' ? true : null;   // o Esc e o Cancelar: desistiu

  const d = el('dialog', 'dl' + (p.opcoes && p.opcoes.length > 1 ? ' dl-larga' : ''));
  d.setAttribute('role', 'alertdialog');
  d.tabIndex = -1;   // o clique no texto deixa o foco aqui dentro
  d.setAttribute('aria-labelledby', 'dlTitulo' + n);
  const caixa = el(p.tipo === 'texto' ? 'form' : 'div', 'dl-caixa');
  if (p.tipo === 'texto') caixa.noValidate = true;

  const meio = el('div', 'dl-meio');
  const sinal = el('span', 'dl-sinal dl-' + tom, SINAL[tom]);
  sinal.setAttribute('aria-hidden', 'true');
  const miolo = el('div', 'dl-miolo');
  const t = el('p', 'dl-titulo' + (titulo.length > 160 ? ' dl-comprido' : ''), titulo);
  t.id = 'dlTitulo' + n;
  miolo.append(t);
  if (resto) {
    const r = el('p', 'dl-texto', resto);
    r.id = 'dlTexto' + n;
    d.setAttribute('aria-describedby', r.id);
    miolo.append(r);
  }

  let campo = null;
  if (p.tipo === 'texto') {
    const rotulo = el('label', 'dl-rotulo', p.rotulo || '');
    campo = el(p.longo ? 'textarea' : 'input', (p.longo ? 'textarea' : 'input') + ' dl-campo');
    campo.id = 'dlCampo' + n;
    if (p.longo) campo.rows = 7; else campo.type = p.campo || 'text';
    if (p.limite) campo.maxLength = p.limite;
    campo.value = p.valor == null ? '' : String(p.valor);
    campo.autocomplete = 'off';
    campo.setAttribute('autofocus', '');
    rotulo.htmlFor = campo.id;
    if (!p.rotulo) campo.setAttribute('aria-labelledby', t.id);
    if (p.rotulo) miolo.append(rotulo);
    miolo.append(campo);
  }
  meio.append(sinal, miolo);

  const pe = el('div', 'dl-pe');
  const fechar = v => { valor = v; if (d.open) d.close(); };
  // o clique que abriu a pergunta não responde a ela: um clique duplo no "Excluir" cairia no botão daqui
  const cedo = e => e.detail > 0 && Date.now() - abertoEm < 250;
  if (p.nao) {
    const b = el('button', 'btn btn-ghost', p.nao);
    b.type = 'button';
    b.dataset.dl = 'nao';
    b.addEventListener('click', e => { if (!cedo(e)) fechar(null); });
    pe.append(b);
  }
  // a primeira opção é a do Enter e fica na ponta, onde fica o botão que confirma em todas
  const opcoes = p.opcoes || [{ valor: true, rotulo: p.sim, perigo: p.perigo }];
  opcoes.map((o, i) => [o, i]).reverse().forEach(([o, i]) => {
    const b = el('button', 'btn ' + (i > 0 ? (o.perigo ? 'btn-danger' : 'btn-ghost') : o.perigo ? 'btn-danger-solid dl-forte' : 'btn-primary'), o.rotulo);
    b.type = p.tipo === 'texto' ? 'submit' : 'button';
    b.dataset.dl = opcoes.length > 1 ? String(o.valor) : 'sim';
    if (!campo && i === 0) b.setAttribute('autofocus', '');
    if (p.tipo !== 'texto') b.addEventListener('click', e => { if (!cedo(e)) fechar(o.valor); });
    pe.append(b);
  });
  if (p.tipo === 'texto') caixa.addEventListener('submit', e => { e.preventDefault(); fechar(campo.value); });

  caixa.append(meio, pe);
  d.append(caixa);

  // o que se digita e se clica aqui fica aqui: nada de os atalhos da tela de trás agirem (o Ctrl+K da busca, a "?"), nem o
  // Esc fechar também a janela que está embaixo (janelas.js), nem a lista aberta lá sumir com o clique
  d.addEventListener('keydown', e => {
    if (e.key === 'Enter' && e.repeat) e.preventDefault();   // a tecla segurada que abriu a pergunta não responde a ela
    else if (e.key === 'Enter' && e.target === d) { e.preventDefault(); const b = d.querySelector('.dl-pe [autofocus], .dl-pe [type="submit"]'); if (b) b.click(); }
    e.stopPropagation();
  });
  const barrar = e => {
    if (d.contains(e.target) && !((e.ctrlKey || e.metaKey) && /^k$/i.test(e.key))) return;
    if (e.key !== 'Escape') e.preventDefault();   // o Esc segue valendo: é o navegador que fecha o diálogo
    e.stopImmediatePropagation();
  };
  window.addEventListener('keydown', barrar, true);
  for (const ev of ['keyup', 'keypress', 'mousedown', 'mouseup', 'pointerdown', 'pointerup', 'touchstart']) d.addEventListener(ev, e => e.stopPropagation());
  d.addEventListener('click', e => {
    e.stopPropagation();
    if (e.target === d && p.tipo === 'aviso' && !cedo(e)) fechar(true);   // o clique fora fecha o aviso; a pergunta, não
  });
  d.addEventListener('close', () => { window.removeEventListener('keydown', barrar, true); d.remove(); fim(valor); }, { once: true });

  document.body.append(d);
  d.showModal();
  if (campo) { campo.focus(); if (campo.select && campo.type !== 'date') campo.select(); }
}

/** Sim ou não: true só no botão que confirma. */
export async function perguntar(texto, { sim = 'Confirmar', nao = 'Cancelar', perigo = false } = {}) {
  if (asDoNavegador()) return window.confirm(texto);
  return (await enfileirar({ tipo: 'pergunta', texto, sim, nao, perigo })) === true;
}

/** Um campo: o texto (ou a data, com campo: 'date'), ou null em quem desistiu. longo = a caixa grande; nao: '' = sem o
 *  Cancelar. */
export async function pedirTexto(texto, { valor = '', rotulo = '', campo = 'text', limite = 0, longo = false, sim = 'Salvar', nao = 'Cancelar', perigo = false } = {}) {
  if (asDoNavegador()) return window.prompt(texto + (rotulo ? '\n' + rotulo : ''), valor);
  return enfileirar({ tipo: 'texto', texto, valor, rotulo, campo, limite, longo, sim, nao, perigo });
}

/** Mais de um caminho: o valor da opção escolhida, ou null em quem desistiu. A primeira é a do Enter. */
export async function escolher(texto, opcoes, { nao = 'Cancelar' } = {}) {
  if (asDoNavegador()) {
    if (!window.confirm(texto)) return null;
    for (const o of opcoes.slice(1)) if (window.confirm(o.rotulo + '?')) return o.valor;
    return opcoes[0].valor;
  }
  return enfileirar({ tipo: 'pergunta', texto, opcoes, nao });
}

/** O aviso com o "Entendi". A promessa termina quando a pessoa fecha: é o await antes de trocar de tela. */
export async function avisarNaTela(texto) {
  if (asDoNavegador()) { alertaDoNavegador(texto); return; }
  await enfileirar({ tipo: 'aviso', texto, sim: 'Entendi', nao: '' });
}

/** O alert das telas passa a ser o aviso daqui (o auth-guard chama, em toda tela com login). */
export function ligarAvisos() {
  if (!temTela || window.__avisosDoSistema) return;
  window.__avisosDoSistema = true;
  window.alert = texto => { avisarNaTela(texto === undefined ? '' : String(texto)); };
}
