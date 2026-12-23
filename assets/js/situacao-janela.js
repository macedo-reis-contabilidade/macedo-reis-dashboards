// =====================================================================
// MACEDO & REIS — Ler o relatório da Receita: a janela (22/12/2026)
// Fiscal › Regularizações: solta-se o PDF da situação fiscal, o do Cadin ou os dois, e a janela mostra o que está em aberto,
// em grupos, com o que há dentro de cada linha. Daí, o resumo pra copiar, o relatório pra empresa (situacao-relatorio.js,
// neutro por padrão) e o caso de regularização com as linhas marcadas, já com o valor. O PDF é lido aqui, no navegador
// (situacao-pdf.js, com o pdf.js do cdnjs): não é enviado nem guardado. Nada vai pro banco até a pessoa abrir o caso.
// A mesma janela mostra a situação fiscal que o sistema já leu do Drive (op.lido, da receita_debitos, que a função
// debitos-receita grava): aí ela abre com o relatório dentro, e dá pra soltar o do Cadin junto.
// Carregado só no clique do botão. Teste de tela: tests/harness/regularizacao-pdf.py.
// =====================================================================
import { brDe, documentoEscrito, juntar, lerCadin, lerSituacao, linhasDoCaso, linhasDoPdf, qualRelatorio, reais, somar, tambemNoRelatorio, textoDoResumo } from './situacao-pdf.js';
import { htmlDoRelatorio } from './situacao-relatorio.js';
import { descontadoDosFuncionarios, fraseDoDescontado } from './regularizacao-receita.js';
import { semRejeitar } from './leitura-falha.js';

const $ = id => document.getElementById(id);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const PDFJS = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/';
const TITULOS = { situacao: 'Situação fiscal', cadin: 'Cadin' };
const GRUPOS = [['debito', 'Vencido, sem parcelamento', 'vencidos'], ['processo', 'Processos fiscais', 'processos'], ['cadin', 'Só no Cadin', 'cadin'], ['parcelamento', 'Parcelamentos com pendência', 'parcelas'], ['parc_pgfn', 'Parcelamentos na PGFN com pendência'],
  ['divida', 'Dívida ativa da União (PGFN)'], ['divergencia', 'A conferir'], ['declaracao', 'A conferir'], ['cadastro', 'A conferir'], ['outra', 'A conferir']];

let op = null, lidos = {}, j = null, linhas = [], empresa = null, cadastro = null, leitorNoAr = null, ligada = false, vez = 0;

// ---------------------------------------------------------------------
// O pdf.js, só na primeira leitura
// ---------------------------------------------------------------------
function leitor() {
  if (window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
  if (!leitorNoAr) leitorNoAr = new Promise((ok, erro) => {
    const s = document.createElement('script'); s.src = PDFJS + 'pdf.min.js';
    s.onload = () => (window.pdfjsLib ? ok(window.pdfjsLib) : erro(new Error('pdf.js'))); s.onerror = () => erro(new Error('pdf.js'));
    document.head.appendChild(s);
  }).then(lib => { lib.GlobalWorkerOptions.workerSrc = PDFJS + 'pdf.worker.min.js'; return lib; }, e => { leitorNoAr = null; throw e; });
  return leitorNoAr;
}

// ---------------------------------------------------------------------
// Os arquivos
// ---------------------------------------------------------------------
const dizer = (t, erro = false) => { $('rpMsg').textContent = t || ''; $('rpMsg').classList.toggle('erro', !!erro); };
async function receber(arquivos) {
  const lista = [...(arquivos || [])]; if (!lista.length) return;
  const minha = ++vez, avisos = [];
  dizer(lista.length === 1 ? 'Lendo o relatório…' : 'Lendo os relatórios…'); aviso('');
  let lib;
  try { lib = await leitor(); } catch (e) { if (minha === vez) dizer('Não consegui carregar o leitor de PDF. Confira a internet e solte o arquivo de novo.', true); return; }
  for (const f of lista) {
    let ls = null;
    try { ls = await linhasDoPdf(lib, new Uint8Array(await f.arrayBuffer())); } catch (e) { avisos.push('Não consegui abrir “' + f.name + '”: confira se é um PDF e se não tem senha.'); continue; }
    const tipo = qualRelatorio(ls);
    if (!ls.length) avisos.push('“' + f.name + '” não tem texto, parece foto ou digitalização: baixe o relatório da Receita em PDF.');
    else if (!tipo) avisos.push('“' + f.name + '” não é o relatório de situação fiscal nem o do Cadin.');
    else lidos[tipo] = { arquivo: f.name, dados: tipo === 'cadin' ? lerCadin(ls) : lerSituacao(ls) };
  }
  if (minha !== vez) return;
  montar();
  if (j && j.outraEmpresa) avisos.push('Os dois relatórios são de empresas diferentes (' + lidos.situacao.dados.nome + ' e ' + lidos.cadin.dados.nome + '): aqui embaixo está só o de situação fiscal. Tire um dos dois.');
  dizer(avisos.join(' '), avisos.length > 0);
}
function montar() {
  const s = lidos.situacao, c = lidos.cadin;
  j = s || c ? juntar({ situacao: s && s.dados, cadin: c && c.dados }, op.hoje) : null;
  linhas = j ? linhasDoCaso(j) : [];
  empresa = null;
  $('rpLista').innerHTML = Object.keys(TITULOS).filter(t => lidos[t]).map(t => '<span class="rp-arquivo"><b>' + TITULOS[t] + '</b> ' + esc(lidos[t].arquivo) + '<button type="button" data-tirar="' + t + '" aria-label="' + esc('Tirar o relatório: ' + TITULOS[t]) + '">×</button></span>').join('');
  $('rpSolta').classList.toggle('tem', !!j);
  $('rpSoltaTitulo').textContent = !j ? 'Solte aqui o PDF da situação fiscal, o do Cadin ou os dois' : !s ? 'Solte também o da situação fiscal' : !c ? 'Solte também o do Cadin, se houver: é ele que diz o valor dos processos fiscais' : 'Solte outros pra trocar';
  desenhar();
  if (j) acharEmpresa();
}

// ---------------------------------------------------------------------
// O que os relatórios dizem
// ---------------------------------------------------------------------
function linhaHtml(l, i) {
  const pe = [l.detalhe, l.dica].filter(Boolean);
  return '<label class="rg-escolha rp-linha"><input type="checkbox" data-rp="' + i + '"' + (l.marcada ? ' checked' : '') + '><span class="rp-txt">' + esc(l.descricao) + pe.map(t => '<small>' + esc(t) + '</small>').join('') + '</span>'
    + '<span class="rp-valor' + (l.valor == null ? ' sem' : '') + '">' + (l.valor == null ? (l.marcada ? 'a apurar' : '') : esc(reais(l.valor))) + '</span></label>';
}
function desenhar() {
  const alvo = $('rpResultado'), tem = !!j;
  alvo.hidden = !tem; ['rpCopiar', 'rpPapel', 'rpCaso'].forEach(id => { $(id).hidden = !tem; });
  if (!tem) { alvo.innerHTML = ''; return; }
  const doc = documentoEscrito(j.documento || j.raiz), grupos = [];
  for (const [chave, titulo, total] of GRUPOS) {
    const suas = linhas.map((l, i) => ({ l, i })).filter(x => x.l.chave === chave); if (!suas.length) continue;
    const u = grupos.find(g => g.titulo === titulo); if (u) u.linhas.push(...suas); else grupos.push({ titulo, valor: total ? j.totais[total] : 0, linhas: suas });
  }
  const quando = [j.temSituacao && 'Situação fiscal de ' + brDe(j.emitido) + (j.hora ? ', ' + j.hora : ''), j.temCadin && 'Cadin de ' + brDe(j.cadinDe)].filter(Boolean).join(' · '), tambem = tambemNoRelatorio(j);
  if (j.incluidoEm) tambem.unshift('Inscrita no Cadin desde ' + brDe(j.incluidoEm) + '.');
  const falta = [fraseDoDescontado(descontadoDosFuncionarios(j.debitos))].filter(Boolean);
  if (!j.inteiro) falta.push('O fim do relatório não apareceu na leitura: o PDF pode estar cortado.');
  if (j.sobras.length) falta.push((j.sobras.length === 1 ? 'Uma linha do relatório não foi reconhecida' : j.sobras.length + ' linhas do relatório não foram reconhecidas') + ' e está fora daqui. Confira no PDF: ' + j.sobras.slice(0, 6).join(' | ') + (j.sobras.length > 6 ? ' | e mais ' + (j.sobras.length - 6) : ''));
  alvo.innerHTML = '<div class="rp-cab"><div class="rp-quem"><strong>' + esc(j.nome) + '</strong><span>' + esc(doc) + '</span><span id="rpCadastro"></span><span>' + esc(quando) + '</span></div>'
    + '<div class="rp-total"><b>' + esc(reais(j.total)) + '</b><span>' + (j.total ? 'em aberto na Receita Federal' + (j.semValor ? ', fora o que vem sem valor' : ', com multa e juros') : 'nada vencido com valor na Receita') + '</span></div></div>'
    + falta.map(t => '<p class="rp-falta">' + esc(t) + '</p>').join('')
    + (grupos.length ? grupos.map(g => '<div class="rp-grupo"><div class="rg-sec">' + esc(g.titulo) + (g.valor ? '<span>' + esc(reais(g.valor)) + '</span>' : '') + '</div>' + g.linhas.map(x => linhaHtml(x.l, x.i)).join('') + '</div>').join('')
      : '<p class="rg-escolha-nota">O relatório não aponta débito nem pendência.</p>')
    + (tambem.length ? '<div class="rp-grupo"><div class="rg-sec">Também no relatório</div><ul class="rp-tambem">' + tambem.map(t => '<li>' + esc(t) + '</li>').join('') + '</ul></div>' : '')
    + '<div class="rp-papel"><b>No relatório para a empresa:</b><label><input type="checkbox" id="rpDetalhe" checked> débito por débito</label><label><input type="checkbox" id="rpCasa"> com o nome do escritório</label></div>'
    + '<textarea class="rg-obs" id="rpTexto" readonly hidden aria-label="Resumo para copiar"></textarea>';
  contarMarcadas();
}
const marcadas = () => linhas.filter((l, i) => { const cx = $('rpResultado').querySelector('[data-rp="' + i + '"]'); return !!(cx && cx.checked); });
function contarMarcadas() {
  const m = marcadas(), v = somar(m.map(l => l.valor)), caso = empresa && op.casoAberto(empresa.id);
  $('rpCaso').textContent = caso ? 'Pôr no caso em andamento' : 'Abrir caso com o marcado';
  $('rpCaso').disabled = !m.length || !empresa || !op.casosLidos();   // sem os casos lidos, não dá pra dizer se já há um
  $('rpCaso').title = !empresa ? 'O caso precisa da empresa no cadastro' : !op.casosLidos() ? 'Os casos desta tela ainda não foram lidos' : m.length ? (m.length === 1 ? '1 linha' : m.length + ' linhas') + (v ? ', ' + reais(v) : '') : 'Marque pelo menos uma linha';
}
const aviso = (t, erro = false) => { $('rpAviso').textContent = t || ''; $('rpAviso').style.color = erro ? 'var(--err)' : 'var(--ok)'; };

// ---------------------------------------------------------------------
// A empresa do cadastro: pelo CNPJ inteiro ou, sem ele no relatório, pela raiz (a matriz primeiro)
// ---------------------------------------------------------------------
const soDoc = d => String(d || '').toUpperCase().replace(/[^0-9A-Z]/g, '');
export function empresaDoDocumento(lista, documento, raiz) {
  const cs = (lista || []).map(c => ({ c, d: soDoc(c.documento) }));
  const inteiro = documento && cs.find(x => x.d === documento); if (inteiro) return inteiro.c;
  const r = String(raiz || ''); if (r.length !== 8) return null;
  const iguais = cs.filter(x => x.d.length === 14 && x.d.startsWith(r)).sort((a, b) => Number(b.d.slice(8, 12) === '0001') - Number(a.d.slice(8, 12) === '0001') || a.d.localeCompare(b.d));
  return iguais.length ? iguais[0].c : null;
}
async function acharEmpresa() {
  const lugar = $('rpCadastro'), minha = j; if (!lugar) return;
  // a que veio com a leitura do sistema já se sabe de quem é; o PDF solto, de qualquer empresa, procura no cadastro
  const dela = op.lido && op.lido.empresa, conhecida = dela && soDoc(dela.documento).slice(0, 8) === String(j.raiz || '').slice(0, 8);
  if (!conhecida && !cadastro) {
    lugar.textContent = 'Procurando no cadastro…';
    const { data, error } = await semRejeitar(op.supabase.todosClientes('id, nome_principal, documento, status'));
    if (error) { if (minha === j) { lugar.innerHTML = 'Não consegui ler o cadastro agora. <button type="button" class="rg-antes" id="rpDeNovo">Tentar de novo</button>'; $('rpDeNovo').onclick = acharEmpresa; } return; }
    cadastro = data || [];
  }
  if (minha !== j) return;
  empresa = conhecida ? dela : empresaDoDocumento(cadastro, j.documento, j.raiz);
  const caso = empresa && op.casoAberto(empresa.id);
  lugar.innerHTML = empresa ? '<a class="rg-link" href="clientes/editar.html?id=' + encodeURIComponent(empresa.id) + '" target="_blank" rel="noopener">Abrir a ficha da empresa</a>' + (empresa.status && empresa.status !== 'ativo' ? ' (' + esc(empresa.status === 'inativo' ? 'inativa no cadastro' : 'em transição') + ')' : '')
    + (caso ? ' · caso em andamento: ' + esc(op.rotuloDoStatus(caso.status)) : '')
    : 'Fora do cadastro: pra abrir um caso, <a class="rg-link" href="clientes/novo.html" target="_blank" rel="noopener">cadastre a empresa</a> antes.';
  contarMarcadas();
}

// ---------------------------------------------------------------------
// Copiar, imprimir e abrir o caso
// ---------------------------------------------------------------------
async function copiar() {
  if (!j) return;
  const t = textoDoResumo(j), caixa = $('rpTexto');
  try { await navigator.clipboard.writeText(t); caixa.hidden = true; aviso('✓ Resumo copiado.'); }
  catch (e) { caixa.value = t; caixa.hidden = false; caixa.style.minHeight = '180px'; caixa.focus(); caixa.select(); aviso('Não consegui copiar sozinho: o resumo está selecionado, aperte Ctrl+C.', true); }
}
function imprimir() {
  if (!j) return;
  const w = window.open('', '_blank');
  if (!w) { aviso('O navegador bloqueou a aba do relatório: libere as janelas deste site e clique de novo.', true); return; }
  w.document.write(htmlDoRelatorio(j, { detalhado: $('rpDetalhe').checked, escritorio: $('rpCasa').checked ? op.escritorio : null })); w.document.close();
}
function pronto() {
  const m = marcadas(); if (!m.length || !empresa) return;
  const caso = op.casoAberto(empresa.id), dela = { id: empresa.id, nome: empresa.nome_principal }, ls = m.map(l => ({ orgao: l.orgao, descricao: l.descricao, valor: l.valor }));
  fechar();
  if (caso) op.porNoCaso(caso, ls); else op.abrirCaso({ empresa: dela, linhas: ls, base: j.emitido });
}
function fechar() { vez++; $('ovRelatorio').classList.remove('on'); }

function ligar() {
  if (ligada) return; ligada = true;
  const solta = $('rpSolta'), campo = $('rpArquivos');
  solta.addEventListener('click', () => campo.click());
  solta.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); campo.click(); } });
  // solta-se em qualquer lugar da janela: o arquivo que cai fora do quadro não abre no navegador, no lugar da tela
  const ov = $('ovRelatorio');
  ['dragenter', 'dragover'].forEach(ev => ov.addEventListener(ev, e => { e.preventDefault(); solta.classList.add('is-over'); }));
  ['dragleave', 'drop'].forEach(ev => ov.addEventListener(ev, e => { e.preventDefault(); solta.classList.remove('is-over'); }));
  ov.addEventListener('drop', e => receber(e.dataTransfer && e.dataTransfer.files));
  campo.addEventListener('change', async () => { const fs = [...campo.files]; campo.value = ''; await receber(fs); });
  $('rpLista').addEventListener('click', e => { const b = e.target.closest('[data-tirar]'); if (!b) return; delete lidos[b.dataset.tirar]; dizer(''); aviso(''); montar(); solta.focus(); });
  $('rpResultado').addEventListener('change', e => { if (e.target.matches('[data-rp]')) contarMarcadas(); });
  $('rpFechar').addEventListener('click', () => { fechar(); if (op.voltarPara) op.voltarPara.focus(); });
  $('rpCopiar').addEventListener('click', copiar); $('rpPapel').addEventListener('click', imprimir); $('rpCaso').addEventListener('click', pronto);
}

/** Abre a janela: vazia, ou com a situação fiscal que o sistema já leu (`lido`: { arquivo, dados, empresa: { id, nome_principal,
 *  documento, status } }). op: { supabase, hoje, casosLidos(), casoAberto(clienteId), rotuloDoStatus, abrirCaso({ empresa, linhas,
 *  base }), porNoCaso(caso, linhas), escritorio, voltarPara, lido }. */
export function abrirLeitor(opcoes) {
  op = opcoes; ligar();
  lidos = op.lido ? { situacao: { arquivo: op.lido.arquivo, dados: op.lido.dados } } : {}; dizer(''); aviso(''); montar();
  $('rpTitulo').textContent = op.lido ? 'O que está em aberto na Receita' : 'Ler o relatório da Receita';
  $('ovRelatorio').classList.add('on');
  if (op.lido) { $('ovRelatorio').querySelector('.rg-card').scrollTop = 0; $('rpFechar').focus({ preventScroll: true }); return; }   // já lida: o leitor de PDF só vem se soltarem outro
  $('rpSolta').focus();
  leitor().catch(() => {});   // o leitor começa a vir; se não vier, a leitura avisa
}
