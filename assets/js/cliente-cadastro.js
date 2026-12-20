// ============================================================================
// MACEDO & REIS — O campo Cliente que busca no cadastro (14/12/2026, pedido do Samuel na janela da extinção de empresa:
// "assim com em todos os serviços da vitrine, permite que colocar o nome busque o cadastro da empresa em nosso sistema por
// favor, pra manter padronizado essa questão do nome"). Vale pras janelas do material pro WhatsApp: os produtos do
// societário (societario-produtos-janela.js), os honorários contábeis (honorarios-contabeis-janela.js) e os planos do MEI
// (mei-planos-janela.js, aberta também pela aba MEI da Precificação).
//
// Enquanto se digita, a lista das empresas do cadastro que batem (cada palavra digitada é o começo de uma palavra da razão
// social ou do fantasia, sem acento e sem pontuação; só com números, o CNPJ e o CPF; as da carteira primeiro). Escolher põe no campo o nome do
// cadastro: a razão social, sem o número do CNPJ ou do CPF que o nome do MEI traz. O nome digitado à mão, de quem ainda
// não está no cadastro, segue valendo, e mexer no nome escolhido volta a ser texto livre.
//
// Pra quem a mensagem fala: a pessoa (a pessoa física, o MEI, o empresário individual), pelo primeiro nome, como antes; a
// sociedade (a LTDA, a SLU, a associação) não tem primeiro nome, e a mensagem sai com "Oi! Tudo bem?" (o nome dela vai no
// orçamento e no nome do arquivo). Só lê o cadastro e a carteira, uma vez por página; nada é gravado. A leitura que falha
// deixa o campo como era, só com o texto livre.
// ============================================================================
import { formatDocumento, normalizarDocumento } from './utils.js';

export const COLS_CADASTRO = 'id, nome_principal, nome_fantasia, documento, cidade, uf, status, tipo_pessoa, regime_tributario, natureza_juridica';

const texto = t => String(t == null ? '' : t);
export const semAcento = t => texto(t).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ');
// pra comparar: sem acento e sem pontuação, de dois jeitos (a pontuação some, "R.F." vira "rf"; ou vira espaço, "r f")
const semPontos = t => semAcento(t).replace(/[^a-z0-9 ]+/g, '');
const pontosEspaco = t => semAcento(t).replace(/[^a-z0-9 ]+/g, ' ');

// o nome do cadastro, como vai pro orçamento: a razão social sem o CNPJ que o nome do MEI traz na frente
// ("12.345.678 FULANO DE TAL") e sem o CPF que o do MEI antigo traz no fim ("FULANO DE TAL 12345678900"); sem razão
// social, o fantasia
export function nomeDoCadastro(c) {
  return texto(c && (c.nome_principal || c.nome_fantasia))
    .replace(/^\s*\d{2}\.?\d{3}\.?\d{3}\s+/, '')
    .replace(/\s+\d{3}\.?\d{3}\.?\d{3}-?\d{2}\s*$/, '')
    .replace(/\s+/g, ' ').trim();
}

// a natureza do empresário individual (o MEI também é): "Empresário (Individual)", "213-5 - Empresário (Individual)" ou "2135"
const ehIndividual = nat => /^2135/.test(texto(nat).replace(/\D/g, '')) || /empresario\s*\(?\s*individual/.test(semAcento(nat));

// é pessoa (a mensagem fala com ela pelo primeiro nome): a pessoa física, o empresário individual e o MEI, que têm o nome do
// titular. A natureza jurídica do cadastro decide; sem ela, o regime MEI
export function ehPessoa(c) {
  if (!c) return false;
  if (texto(c.tipo_pessoa).trim().toUpperCase() === 'PF') return true;
  if (texto(c.natureza_juridica).trim()) return ehIndividual(c.natureza_juridica);
  return /(^|[^a-z])mei([^a-z]|$)/i.test(texto(c.regime_tributario));
}

// pra quem a mensagem e a imagem falam: a pessoa, pelo nome; a sociedade, ninguém ("Oi! Tudo bem?")
export const saudacaoDoCadastro = c => (ehPessoa(c) ? nomeDoCadastro(c) : '');

// o nome no arquivo das imagens: a sociedade, pelo fantasia (senão, a razão social sem o tipo: LTDA, EPP, ME...), sem o que o
// Windows recusa num nome de arquivo, até 40 letras; a pessoa, nada (o arquivo segue com o primeiro nome dela)
const TIPO_NO_FIM = /[\s,.-]+(LTDA|LIMITADA|EIRELI|EPP|ME|S\/?A|SLU)\.?\s*$/i;
export function rotuloDoArquivo(c) {
  if (!c || ehPessoa(c)) return '';
  let base = texto(c.nome_fantasia).trim() || nomeDoCadastro(c);
  for (let i = 0; i < 2 && TIPO_NO_FIM.test(base); i++) base = base.replace(TIPO_NO_FIM, '');
  return base.replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 40).trim();
}

const inativa = c => texto(c.status).toLowerCase() === 'inativo';

// as empresas do cadastro que batem com o que foi digitado: cada palavra digitada é o começo de uma palavra da razão social
// ou do fantasia ("ind" acha INDÚSTRIA, "ab" acha A.B. e não SABOR); só com números (3 ou mais), o CNPJ ou o CPF. As da
// carteira primeiro, as inativas por último, as que começam com o texto antes, e o nome em ordem
export function acharNoCadastro(lista, digitado, { naCarteira = null, limite = 8 } = {}) {
  const dig = texto(digitado).replace(/\D/g, '');
  const soNumeros = !/[a-z]/.test(semAcento(digitado));
  const t = semPontos(digitado).replace(/\s+/g, ' ').trim();
  // sem letra, o documento, com 3 números ou mais; com letra, o nome, com 2 letras ou mais
  if (soNumeros ? dig.length < 3 : t.replace(/ /g, '').length < 2) return [];
  const palavras = t.split(' ').filter(Boolean);
  const bate = c => {
    if (soNumeros) return normalizarDocumento(c.documento || '').includes(dig);
    const nomes = [c.nome_principal, c.nome_fantasia];
    const delas = nomes.map(semPontos).concat(nomes.map(pontosEspaco)).join(' ').split(' ').filter(Boolean);
    return palavras.every(p => delas.some(w => w.startsWith(p)));
  };
  const naCart = c => (naCarteira && naCarteira.has(c.id) ? 1 : 0);
  const comeca = c => (semPontos(nomeDoCadastro(c)).startsWith(t) || semPontos(c.nome_fantasia).startsWith(t) ? 1 : 0);
  return (lista || []).filter(c => c && (c.nome_principal || c.nome_fantasia) && bate(c))
    .sort((x, y) => (naCart(y) - naCart(x)) || ((inativa(x) ? 1 : 0) - (inativa(y) ? 1 : 0)) || (comeca(y) - comeca(x))
      || nomeDoCadastro(x).localeCompare(nomeDoCadastro(y), 'pt-BR'))
    .slice(0, limite);
}

// a linha de baixo de cada empresa da lista: o fantasia (quando é outro nome), o documento, a cidade e, fora da carteira,
// isso (ou a situação do cadastro)
export function detalheDoCadastro(c, naCarteira = null) {
  const nome = nomeDoCadastro(c);
  const fant = texto(c.nome_fantasia).trim();
  const partes = [];
  // o fantasia que é o mesmo nome (com o CNPJ do MEI na frente, também) não se repete
  if (fant && semPontos(nomeDoCadastro({ nome_principal: fant })) !== semPontos(nome) && semPontos(fant) !== semPontos(c.nome_principal)) partes.push(fant);
  if (c.documento) partes.push(formatDocumento(c.documento));
  if (c.cidade) partes.push(c.cidade + (c.uf ? '/' + c.uf : ''));
  if (inativa(c)) partes.push('inativa no cadastro');
  else if (texto(c.status).toLowerCase() === 'em_transicao') partes.push('em transição');
  else if (naCarteira && !naCarteira.has(c.id)) partes.push('fora da carteira');
  return partes.join(' · ');
}

// ---------- o cadastro e a carteira, lidos uma vez por página ----------
// (exportada como carregarCadastro: a busca geral, assets/js/busca-geral.js, lê pela mesma, e a leitura é uma só por tela)
let leitura = null, falhouEm = 0;
const hojeLocal = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
export { carregar as carregarCadastro };
function carregar(sb) {
  // a leitura que falhou não se repete a cada letra: tenta de novo depois de 30 segundos
  if (!leitura && Date.now() - falhouEm < 30000) return Promise.reject(new Error('cadastro'));
  if (!leitura) {
    leitura = (async () => {
      const [rc, rk] = await Promise.all([
        typeof sb.todosClientes === 'function' ? sb.todosClientes(COLS_CADASTRO)
          : sb.from('clientes').select(COLS_CADASTRO).order('nome_principal').limit(3000),
        sb.from('carteira_info').select('cliente_id, saida')
      ]);
      if (!rc || rc.error) throw new Error('cadastro');
      const hoje = hojeLocal();
      // na carteira: sem a saída, ou com a saída marcada pra frente (até o dia, segue cliente); a leitura da carteira que
      // falha só tira a ordem dela
      const naCarteira = new Set(((rk && !rk.error && rk.data) || [])
        .filter(k => !k.saida || texto(k.saida).slice(0, 10) > hoje).map(k => k.cliente_id));
      return { lista: rc.data || [], naCarteira };
    })();
    leitura.catch(() => { leitura = null; falhouEm = Date.now(); });
  }
  return leitura;
}

const esc = t => texto(t).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
let contador = 0;

// liga a busca no campo do cliente de uma janela.
// input: o campo; supabase(): o cliente do Supabase da janela aberta (sem ele, nada de lista: o campo fica livre);
// aoEscolher(c): a empresa escolhida (o campo já está com nomeDoCadastro(c)).
// Devolve { limpar() }: fecha a lista e tira a marca "do cadastro" (a janela chama ao abrir de novo).
// A lista é a do padrão de combobox (as setas andam, o Enter escolhe, o Esc fecha só a lista, sem fechar a janela). O nome
// escolhido ganha a marca "✓ do cadastro" dentro do campo, com o documento e a cidade no title (pra conferir que é a
// empresa certa); dentro do campo, pra não mexer no alinhamento dos campos ao lado.
export function ligarBuscaNoCadastro(input, { supabase, aoEscolher }) {
  const id = (input.id || 'cadastro') + 'Cad' + (++contador);
  // o campo e a lista numa caixa própria, pra lista sair embaixo do campo, da largura dele
  const caixa = document.createElement('span');
  caixa.style.cssText = 'display:block; position:relative;';
  input.parentNode.insertBefore(caixa, input);
  caixa.appendChild(input);
  const ul = document.createElement('ul');
  ul.id = id + 'Lista';
  ul.setAttribute('role', 'listbox');
  ul.setAttribute('aria-label', 'Empresas do cadastro');
  ul.hidden = true;
  // por cima do que vem embaixo, e por baixo do título e dos botões presos da janela (z-index 3)
  ul.style.cssText = 'list-style:none; margin:4px 0 0; padding:4px; position:absolute; left:0; right:0; top:100%; z-index:2; background:var(--surface); border:1px solid var(--line-strong); border-radius:10px; max-height:300px; overflow:auto; box-shadow:0 10px 30px rgba(0,0,0,.3);';
  caixa.appendChild(ul);
  // a marca do nome escolhido no cadastro, no canto direito do campo (sem display no estilo: venceria o hidden)
  const marca = document.createElement('span');
  marca.id = id + 'Marca';
  marca.hidden = true;
  marca.style.cssText = 'position:absolute; right:10px; top:50%; transform:translateY(-50%); font-size:11.5px; color:var(--ok); pointer-events:none; white-space:nowrap;';
  caixa.appendChild(marca);
  input.setAttribute('role', 'combobox');
  input.setAttribute('aria-autocomplete', 'list');
  input.setAttribute('aria-expanded', 'false');
  input.setAttribute('aria-controls', ul.id);

  let itens = [], ativo = -1, dados = null, fecharDepois = null;

  function tirarMarca() {
    marca.hidden = true; marca.textContent = '';
    input.style.paddingRight = '';
    input.removeAttribute('title'); input.removeAttribute('aria-describedby');
  }

  function fechar() {
    ul.hidden = true; ul.innerHTML = ''; itens = []; ativo = -1;
    input.setAttribute('aria-expanded', 'false');
    input.removeAttribute('aria-activedescendant');
  }
  function marcar(i) {
    ativo = i;
    [...ul.children].forEach((li, k) => {
      li.setAttribute('aria-selected', k === i ? 'true' : 'false');
      li.style.background = k === i ? 'var(--fill-2)' : '';
    });
    const li = i >= 0 ? ul.children[i] : null;
    if (li) {
      input.setAttribute('aria-activedescendant', li.id);
      if (typeof li.scrollIntoView === 'function') li.scrollIntoView({ block: 'nearest' });
    } else input.removeAttribute('aria-activedescendant');
  }
  function mostrar() {
    if (!dados || document.activeElement !== input) return;
    itens = acharNoCadastro(dados.lista, input.value, { naCarteira: dados.naCarteira });
    if (!itens.length) { fechar(); return; }
    ul.innerHTML = itens.map((c, i) => {
      const det = detalheDoCadastro(c, dados.naCarteira);
      return `<li role="option" id="${esc(id)}Op${i}" data-i="${i}" aria-selected="false" style="padding:8px 10px; border-radius:8px; cursor:pointer; color:var(--text); line-height:1.3;">${esc(nomeDoCadastro(c))}${det ? `<small style="display:block; color:var(--text-muted); font-size:12px;">${esc(det)}</small>` : ''}</li>`;
    }).join('');
    ul.hidden = false;
    input.setAttribute('aria-expanded', 'true');
    marcar(-1);
  }
  function escolher(i) {
    const c = itens[i];
    if (!c) return;
    fechar();
    input.value = nomeDoCadastro(c);
    marca.textContent = '✓ do cadastro';
    marca.hidden = false;
    input.style.paddingRight = '110px';
    input.title = ['Do cadastro', c.documento ? formatDocumento(c.documento) : '', c.cidade ? c.cidade + (c.uf ? '/' + c.uf : '') : ''].filter(Boolean).join(' · ');
    input.setAttribute('aria-describedby', marca.id);
    if (aoEscolher) aoEscolher(c);
  }
  // lê o cadastro (no foco, de antemão; a lista só abre com o que se digita)
  async function preparar(eDepois) {
    if (!dados) {
      const sb = typeof supabase === 'function' ? supabase() : supabase;
      if (!sb) return;
      try { dados = await carregar(sb); } catch (e) { dados = null; return; }
    }
    if (eDepois) mostrar();
  }

  input.addEventListener('focus', () => { preparar(false); });
  input.addEventListener('input', () => {
    tirarMarca();
    preparar(true);
  });
  input.addEventListener('keydown', e => {
    if (ul.hidden || !itens.length) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); marcar(Math.min(itens.length - 1, ativo + 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); marcar(Math.max(-1, ativo - 1)); }
    else if (e.key === 'Enter') { if (ativo >= 0) { e.preventDefault(); escolher(ativo); } }
    // o Esc fecha só a lista: a janela fica aberta (o janelas.js não mexe no que já foi atendido)
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); fechar(); }
    else if (e.key === 'Tab') fechar();
  });
  // o clique na lista não tira o foco do campo
  ul.addEventListener('mousedown', e => e.preventDefault());
  ul.addEventListener('click', e => {
    e.preventDefault();
    const li = e.target.closest('li[data-i]');
    if (li) escolher(Number(li.dataset.i));
  });
  input.addEventListener('blur', () => { clearTimeout(fecharDepois); fecharDepois = setTimeout(fechar, 150); });

  return {
    limpar() { clearTimeout(fecharDepois); fechar(); tirarMarca(); }
  };
}
