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
//     ação "Fixar esta tela no Painel" (ou "Tirar", ou "esta empresa", na ficha), achada por "fixar", "atalho", "painel";
//   - as tarefas abertas (20/12/2026, acharTarefas): pelo título, pela empresa e por quem cuida, sem acento, com 3 letras
//     ou mais; as de quem entrou primeiro, depois pelo prazo; o clique abre a tarefa na Agenda (agenda.html?tarefa=);
//   - anotar (20/12/2026, anotarDaBusca): o texto de duas palavras ou mais vira a linha "Anotar: …", uma tarefa de quem
//     entrou, no setor da tela, pra hoje ou pro dia escrito no fim (data-no-texto.js: "Ligar pro contador sexta" vai pra
//     sexta). Vem depois de tudo o que a busca achou e antes da Ajuda: sem nada achado, é a primeira, e o Enter anota.
//     Enquanto o cadastro e as tarefas estão lendo, ela não aparece (o Enter não anota o nome da empresa que ia aparecer).
//     Anotada, o aviso embaixo tem o "Abrir" (a tarefa na Agenda) e o "Desfazer" (tira a tarefa que segue pendente).
//   - a empresa e a tela juntas (21/12/2026, acharNaEmpresa; o pedido do Samuel: "é sobre o sistema ser inteligente e
//     gerar atalhos pra gente"): "padaria boletos" abre os Boletos já na padaria. As palavras que nomeiam uma das telas
//     que abrem numa empresa (TELAS_NA_EMPRESA de atalhos-tarefa.js) vão pra tela, e o resto acha a empresa; sem nada
//     achado com tudo junto, é a primeira linha, e o Enter abre. As janelas da ficha entram junto (JANELAS_NA_EMPRESA,
//     23/12/2026): "padaria faturamento" abre o papel dos 12 meses dela;
//   - perguntar (20/12/2026, perguntaDaBusca): o que tem cara de pergunta (o "?" no fim, ou começa por qual, quais,
//     quanto, quem, quando, onde, como, por que, o que, cadê) vira a linha "Perguntar ao assistente: …", no lugar do
//     anotar ("quais boletos vencem amanhã" não é uma tarefa): o Enter abre o balão do assistente na aba dele e manda a
//     pergunta (o evento "mr:perguntar", que o assistente-escritorio.js atende). E a ação "Perguntar ao assistente", achada
//     por "assistente" e "perguntar", só abre o balão.
// As setas andam, o Enter abre (com o Ctrl, em outra aba), o Esc fecha; o clique é um link de verdade (o botão do meio e
// o Ctrl+clique abrem em outra aba). A busca só lê, fora a tarefa que ela anota; o resto, quem grava é o formulário da
// tarefa nova. O que vem do banco (o nome da empresa) entra como texto.
// A janela nasce no primeiro clique: a tela que nunca abre a busca não tem nada além do botão.
// Testes: tests/busca-geral.test.mjs e tests/harness/busca-geral.py.
// =====================================================================

import { PAINEIS } from './modulos.js';
import { lerRecentes, FICHA, textoDoQuando, paginaDe, lerFixas, alternarFixa, telaDaFaixa, chaveDoItem, MAX_FIXAS } from './recentes.js';
import { acharNoCadastro, detalheDoCadastro, nomeDoCadastro, carregarCadastro } from './cliente-cadastro.js';
import { nomePorEmail, SOCIOS } from './equipe.js';
import { dataNoFim, comMaiuscula } from './data-no-texto.js';
import { noAplicativo, pedirInstalacao, comoInstalar, navegadorDoApp } from './aplicativo.js';   // o sistema como aplicativo (20/12/2026)
import { TELAS_NA_EMPRESA, telaNaEmpresa, JANELAS_NA_EMPRESA, janelaNaEmpresa } from './atalhos-tarefa.js';   // a empresa e a tela juntas (21/12/2026)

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
  'fiscal-regularizacao.html': 'parcelamento debitos divida pendencias',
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

// a empresa e a tela juntas (21/12/2026): "padaria boletos" vira "Boletos · PADARIA …", que abre os Boletos já nela. Pra
// cada tela que abre numa empresa (TELAS_NA_EMPRESA), as palavras digitadas que começam uma palavra do nome dela ou das
// palavras a mais (não do painel: "fiscal" é o painel de muitas) vão pra tela, e o resto acha a empresa, pela regra do
// cadastro (acharNoCadastro). Só palavra de 3 letras ou mais, ou com número ("13"), e fora as que ligam ("de", "da",
// "pra"…: "padaria de teste" não é o 13º da padaria). A que nomeia mais palavras primeiro, depois a ordem das empresas
// (as da carteira primeiro) e a do catálogo; até 3 empresas por tela e 6 no todo. Depois das telas, as janelas da ficha que
// abrem pelo endereço, pelas palavras delas (a dos sócios, só com `socio`)
const LIGA = new Set(['a', 'o', 'as', 'os', 'e', 'de', 'da', 'do', 'das', 'dos', 'em', 'na', 'no', 'nas', 'nos', 'pra', 'pro', 'para', 'com']);
const palavraDeTela = p => !LIGA.has(p) && (p.length >= 3 || (p.length >= 2 && /\d/.test(p)));
export function acharNaEmpresa(catalogo, lista, digitado, { naCarteira = null, socio = false, limite = 6, porTela = 3 } = {}) {
  const qs = normalizar(digitado).split(' ').filter(Boolean);
  if (qs.length < 2 || !lista || !lista.length) return [];
  const achados = [];
  const alvos = [...catalogo.filter(t => TELAS_NA_EMPRESA[t.href]).map(t => ({ t, palavras: t.nome + ' ' + (PALAVRAS[t.href] || ''), ir: id => telaNaEmpresa(t.href, id) })),
    ...JANELAS_NA_EMPRESA.filter(j => socio || !j.socios).map(j => ({ t: { href: 'clientes/editar.html?' + j.param, nome: j.nome }, palavras: j.palavras, ir: id => janelaNaEmpresa(j.param, id) }))];
  alvos.forEach(({ t, palavras, ir }, i) => {
    const dela = normalizar(palavras).split(' ').filter(Boolean);
    const daTela = qs.filter(p => palavraDeTela(p) && dela.some(w => w.startsWith(p)));
    const resto = qs.filter(p => !daTela.includes(p));
    if (!daTela.length || !resto.length) return;
    acharNoCadastro(lista, resto.join(' '), { naCarteira, limite: porTela })
      .forEach((c, k) => achados.push({ t, c, href: ir(c.id), peso: daTela.length, i, k }));
  });
  return achados.filter(a => a.href).sort((a, b) => (b.peso - a.peso) || (a.k - b.k) || (a.i - b.i)).slice(0, limite);
}

// as ações (20/12/2026, nas melhorias que o Samuel pediu): o que se faz de qualquer tela, sem ir até a tela certa — a
// tarefa nova (o formulário de sempre, nova-tarefa.js), as atrasadas e os avisos do vigia (o assistente), o chat da equipe,
// o tema e a senha. Achadas como as telas (cada palavra digitada é o começo de uma palavra do nome ou das palavras a mais),
// com duas letras ou mais. O href é o caminho de quem abre em outra aba (o Ctrl+clique); sem ele, a própria tela
export const ACOES = [
  { id: 'nova-tarefa', nome: 'Nova tarefa', det: 'criar uma tarefa sem sair desta tela', palavras: 'criar adicionar incluir lembrete afazer pendencia', href: 'agenda.html' },
  { id: 'atrasadas', nome: 'Revisar as minhas atrasadas', det: 'com o assistente, uma por uma', palavras: 'atrasos vencidas pendentes', href: 'agenda.html' },
  { id: 'sugestoes', nome: 'As minhas sugestões', det: 'o que o assistente preparou pra você, pronto pra confirmar', palavras: 'sugestao sugerido preparou', href: 'index.html?sugestoes=1' },
  { id: 'vigia', nome: 'Os meus avisos do vigia', det: 'o que o sistema achou pra você conferir', palavras: 'alertas achados pendencias', href: 'index.html?vigia=meus' },
  { id: 'chat', nome: 'Chat da equipe', det: 'as conversas do escritório', palavras: 'mensagens conversas recado beep', href: '' },
  { id: 'tema', nome: '', det: 'as cores do sistema, neste navegador', palavras: 'tema cores claro escuro modo noturno', href: '' },
  { id: 'senha', nome: 'Trocar a minha senha', det: 'a senha de entrar no sistema', palavras: 'mudar alterar', href: '' },
  // a lista dos atalhos do teclado (20/12/2026, atalhos-teclado.js; a tecla ? também abre)
  { id: 'teclado', nome: 'Atalhos do teclado', det: 'as teclas de qualquer tela e as desta (a tecla ? também abre)', palavras: 'teclas tecla atalho atalhos ajuda', href: '' },
  // o sistema como aplicativo (20/12/2026, aplicativo.js): a janela do navegador pergunta; sem o pedido dele, o aviso diz onde
  // fica o Instalar no menu. Já no aplicativo, não aparece
  { id: 'aplicativo', nome: 'Instalar o sistema como aplicativo', det: 'uma janela própria, com o número das mensagens novas no ícone da barra de tarefas', palavras: 'app aplicativo programa instalar janela icone desktop', href: '' },
  // o balão do assistente, na aba dele (20/12/2026: o assistente lê o sistema todo; a pergunta digitada aqui vai direto,
  // perguntaDaBusca)
  { id: 'assistente', nome: 'Perguntar ao assistente', det: 'ele lê o sistema e responde no balão do canto: boletos, prazos, empresas', palavras: 'assistente perguntar pergunta duvida ia carinha balao', href: '' },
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
// app: o Instalar o sistema como aplicativo aparece (false = a tela já está no aplicativo)
export function acharAcoes(digitado, { tema = 'escuro', fixar = null, app = true } = {}) {
  const q = normalizar(digitado);
  if (q.replace(/ /g, '').length < 2) return [];
  const qs = q.split(' ');
  return ACOES.filter(a => (a.id !== 'fixar' || fixar) && (a.id !== 'aplicativo' || app)).map(a => ({ a, nome: nomeDaAcao(a, tema, fixar) }))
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

// ---------- as tarefas abertas (20/12/2026) ----------
// o que se lê: as tarefas que não estão concluídas (umas 600), com a empresa, uma vez por tela (de novo depois de 5 minutos
// ou de uma tarefa mudar); procurar é aqui, sem acento, pelo começo de cada palavra
export const CAMPOS_TAREFAS = 'id, titulo, prazo, responsavel, setor, status, cliente_id, transicao_id, clientes(nome_principal, nome_fantasia)';
export const MIN_TAREFA = 3;
const TAREFAS_VALEM_MS = 5 * 60 * 1000;
// o dia de hoje em Brasília ('AAAA-MM-DD'), como o prazo das tarefas
export function hojeEmBrasilia(agora = new Date()) {
  try { return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(agora); }
  catch (e) { const d = agora; return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
}
const maisUmDia = ymd => { const d = new Date(ymd + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + 1); return d.toISOString().slice(0, 10); };
// o prazo em palavras: "atrasada desde 10/12", "vence hoje", "vence amanhã", "vence em 24/12" (com o ano, se for outro), "sem prazo"
export function textoDoPrazo(prazo, hoje) {
  const p = String(prazo || '').slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(p)) return 'sem prazo';
  const dm = p.slice(8, 10) + '/' + p.slice(5, 7) + (p.slice(0, 4) !== String(hoje).slice(0, 4) ? '/' + p.slice(0, 4) : '');
  if (p < hoje) return 'atrasada desde ' + dm;
  if (p === hoje) return 'vence hoje';
  if (p === maisUmDia(hoje)) return 'vence amanhã';
  return 'vence em ' + dm;
}
const empresaDaTarefa = t => nomeDoCadastro(t && t.clientes) || '';
// as tarefas que batem: cada palavra digitada é o começo de uma palavra do título, da empresa (a razão social e o fantasia)
// ou de quem cuida; as de quem entrou primeiro ("Ambos" é dos sócios), depois a de prazo mais antigo (a sem prazo por
// último); até `limite`, com o total
export function acharTarefas(tarefas, digitado, { eu = '', socio = false, limite = 6 } = {}) {
  const q = normalizar(digitado);
  if (q.replace(/ /g, '').length < MIN_TAREFA) return { itens: [], total: 0 };
  const qs = q.split(' ');
  const minha = t => { const r = normalizar(t.responsavel); return (eu && r === normalizar(eu)) || (socio && r === 'ambos') ? 0 : 1; };
  const achadas = (tarefas || []).filter(t => {
    if (!t || t.status === 'concluida') return false;
    const c = t.clientes || {};
    const ws = normalizar([t.titulo, c.nome_principal, c.nome_fantasia, t.responsavel].filter(Boolean).join(' ')).split(' ');
    return qs.every(p => ws.some(w => w.startsWith(p)));
  });
  achadas.sort((a, b) => minha(a) - minha(b) || (a.prazo ? 0 : 1) - (b.prazo ? 0 : 1)
    || String(a.prazo || '').localeCompare(String(b.prazo || '')) || String(a.titulo || '').localeCompare(String(b.titulo || ''), 'pt-BR'));
  return { itens: achadas.slice(0, limite), total: achadas.length };
}
// a linha da tarefa na busca: o título e, embaixo, o prazo, a empresa e quem cuida; a atrasada leva o prazo em `alerta`
// (na tela, em vermelho: é estado)
export function linhaDaTarefa(t, hoje) {
  const prazo = textoDoPrazo(t.prazo, hoje);
  return {
    href: 'agenda.html?tarefa=' + encodeURIComponent(t.id),
    nome: String(t.titulo || '(sem título)'),
    det: [prazo, empresaDaTarefa(t), t.responsavel || 'sem responsável'].filter(Boolean).join(' · '),
    alerta: prazo.startsWith('atrasada') ? prazo : '',
  };
}

// sem nada digitado: as telas da busca e as fichas abertas por último, sem a tela de agora (nem a ficha de agora) e sem
// as fixadas (`sem`, as chaves do chaveDoItem), que vêm antes
// ---------- anotar uma tarefa daqui (20/12/2026) ----------
// o texto que tem cara de tarefa (duas palavras ou mais) vira uma tarefa de quem entrou: o título é o texto sem a data do
// fim, com a primeira letra maiúscula, e o prazo é a data escrita no fim (data-no-texto.js) ou hoje. { titulo, prazo,
// trecho } ou null
export const MIN_PALAVRAS_ANOTAR = 2;
export function anotarDaBusca(digitado, hoje) {
  const texto = String(digitado == null ? '' : digitado).replace(/\s+/g, ' ').trim();
  if (texto.split(' ').filter(w => /[\p{L}\p{N}]/u.test(w)).length < MIN_PALAVRAS_ANOTAR) return null;
  const lida = dataNoFim(texto, hoje);
  return { titulo: comMaiuscula(lida ? lida.titulo : texto), prazo: lida ? lida.data : hoje, trecho: lida ? lida.trecho : null };
}
const DIA_DA_SEMANA = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
// "hoje", "amanhã", "sexta-feira, 25/12" (com o ano, quando é outro)
export function textoDoDia(ymd, hoje) {
  if (ymd === hoje) return 'hoje';
  if (ymd === maisUmDia(hoje)) return 'amanhã';
  const d = new Date(ymd + 'T12:00:00Z');
  const dia = DIA_DA_SEMANA[d.getUTCDay()] + ', ' + ymd.slice(8, 10) + '/' + ymd.slice(5, 7);
  return ymd.slice(0, 4) === String(hoje).slice(0, 4) ? dia : dia + '/' + ymd.slice(0, 4);
}
export const NOME_DO_SETOR = { clientes: 'Clientes', dp: 'DP', fiscal: 'Fiscal', contabil: 'Contábil', societario: 'Societário',
  financeiro: 'Financeiro', comercial: 'Comercial', irpf: 'IRPF', gestao: 'Gestão' };
// a linha da busca: "Anotar: Ligar pro contador" e, embaixo, "uma tarefa sua pra sexta-feira, 25/12, que é feriado, no Fiscal"
export function linhaDoAnotar(a, { hoje, setor = 'geral', feriado = null } = {}) {
  const fer = typeof feriado === 'function' && feriado(a.prazo);
  const no = NOME_DO_SETOR[setor] ? ', no ' + NOME_DO_SETOR[setor] : '';
  return { acao: 'anotar', nome: 'Anotar: ' + a.titulo, det: 'uma tarefa sua pra ' + textoDoDia(a.prazo, hoje) + (fer ? ', que é feriado' : '') + no };
}
// ---------- perguntar ao assistente daqui (20/12/2026) ----------
// o que tem cara de pergunta vai pro assistente do escritório, no lugar do anotar: o "?" no fim, ou o começo com qual,
// quais, quanto(s), quem, quando, onde, como, por que, o que ou cadê (sem acento: "porquê", "cadê"). Duas palavras ou mais.
// { pergunta } (até 500 letras) ou null
const INICIO_DE_PERGUNTA = /^(qual|quais|quant[oa]s?|quem|quando|onde|aonde|como|por ?que|o ?que|cade)( |$)/;
export function perguntaDaBusca(digitado) {
  const texto = String(digitado == null ? '' : digitado).replace(/\s+/g, ' ').trim();
  if (texto.split(' ').filter(w => /[\p{L}\p{N}]/u.test(w)).length < MIN_PALAVRAS_ANOTAR) return null;
  if (!/\?$/.test(texto) && !INICIO_DE_PERGUNTA.test(normalizar(texto))) return null;
  return { pergunta: texto.slice(0, 500) };
}
// a linha da busca: "Perguntar ao assistente: quais boletos vencem amanhã?"
export function linhaDaPergunta(p) {
  const t = String((p && p.pergunta) || '');
  return { acao: 'perguntar', nome: 'Perguntar ao assistente: ' + (t.length > 80 ? t.slice(0, 80) + '…' : t), det: 'ele lê o sistema e responde no balão do canto' };
}
// o aviso de quando foi anotada
export function textoDoAnotado(a, { hoje, feriado = null } = {}) {
  const fer = typeof feriado === 'function' && feriado(a.prazo);
  return 'Anotada pra ' + textoDoDia(a.prazo, hoje) + (fer ? ', que é feriado' : '') + '.';
}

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
  const ctx = { supabase, email, catalogo: catalogoDeTelas(), dados: null, lendo: false, erro: false,
    tarefas: null, tarefasEm: 0, lendoTarefas: false, erroTarefas: false };
  // a tarefa que muda (aqui ou noutra parte da tela) vale ler de novo na próxima busca
  window.addEventListener('mr:tarefas-mudaram', () => { ctx.tarefasEm = 0; });
  const atalho = ehMac() ? '⌘K' : 'Ctrl K';
  const b = criar('button', 'tb-busca');
  b.type = 'button';
  b.title = 'Buscar uma tela, uma empresa, uma tarefa ou uma ação (' + (ehMac() ? '⌘K' : 'Ctrl+K') + ')';
  b.setAttribute('aria-label', 'Buscar uma tela, uma empresa, uma tarefa ou uma ação');
  b.setAttribute('aria-keyshortcuts', 'Control+K Meta+K');
  b.setAttribute('aria-haspopup', 'dialog');
  b.innerHTML = LUPA;
  b.append(criar('span', 'tb-busca-t', 'Buscar tela, empresa ou tarefa'), criar('kbd', null, atalho));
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
  caixa.setAttribute('aria-label', 'Buscar uma tela, uma empresa, uma tarefa ou uma ação');
  const topo = criar('div', 'bu-topo');
  const lupa = criar('span', 'bu-lupa');
  lupa.innerHTML = LUPA;
  const input = criar('input');
  input.type = 'search';
  input.id = 'buBusca';
  input.placeholder = 'Uma tela, uma empresa, uma tarefa ou uma ação (nova tarefa, tema…)';
  input.autocomplete = 'off';
  input.spellcheck = false;
  input.setAttribute('role', 'combobox');
  input.setAttribute('aria-autocomplete', 'list');
  input.setAttribute('aria-expanded', 'true');
  input.setAttribute('aria-controls', 'buLista');
  input.setAttribute('aria-label', 'Buscar uma tela, uma empresa, uma tarefa ou uma ação');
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
  const dicas = ['↑ ↓ escolhe', 'Enter abre', (ehMac() ? '⌘' : 'Ctrl') + '+Enter abre em outra aba', 'Esc fecha'].map(t => criar('span', null, t));
  pe.append(...dicas);
  caixa.append(topo, lista, nota, pe);
  ov.append(caixa);
  document.body.append(ov);

  // o "Enter abre" diz "Enter anota" com a linha de anotar marcada (marcar)
  const u = { ov, input, lista, nota, itens: [], ativo: -1, antes: null, dicaEnter: dicas[1] };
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
      const it = u.itens[i];
      // o Enter dado enquanto o cadastro e as tarefas ainda leem, com só a Ajuda na lista, espera a leitura (21/12/2026:
      // "padaria boletos" digitado depressa não vai parar na Ajuda); enterQueEsperava abre depois o que ela trouxer
      if ((ctx.lendo || ctx.lendoTarefas) && (!it || String(it.href || '').startsWith('ajuda.html'))) {
        ctx.enterPendente = { q: input.value, outraAba: e.ctrlKey || e.metaKey };
        return;
      }
      if (it) ir(it, e.ctrlKey || e.metaKey, ctx);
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
// o aviso embaixo, por 5 segundos (com o Abrir e o Desfazer, por 10, e parado enquanto o mouse ou o foco está nele)
function avisarFeito(texto, { abrir = null, rotuloAbrir = 'Abrir', desfazer = null, ms: msPedido = 0 } = {}) {
  if (!avisoEl) {
    avisoEl = criar('div', 'bu-feito');
    avisoEl.setAttribute('role', 'status');
    avisoEl.hidden = true;
    document.body.append(avisoEl);
    const parar = () => clearTimeout(avisoTimer);
    const seguir = () => { if (!avisoEl.hidden && avisoEl.dataset.ms) { clearTimeout(avisoTimer); avisoTimer = setTimeout(() => { avisoEl.hidden = true; }, 4000); } };
    avisoEl.addEventListener('mouseenter', parar);
    avisoEl.addEventListener('focusin', parar);
    avisoEl.addEventListener('mouseleave', seguir);
    avisoEl.addEventListener('focusout', e => { if (!avisoEl.contains(e.relatedTarget)) seguir(); });
  }
  const partes = [criar('span', 'bu-feito-t', texto)];
  if (abrir) {
    const a = criar('a', 'bu-feito-a', rotuloAbrir);
    a.href = new URL(abrir, RAIZ).href;
    partes.push(a);
  }
  if (desfazer) {
    const b = criar('button', 'bu-feito-a', 'Desfazer');
    b.type = 'button';
    b.addEventListener('click', async () => {
      b.disabled = true;
      try { await desfazer(); } catch (e) { b.disabled = false; }
    });
    partes.push(b);
  }
  avisoEl.replaceChildren(...partes);
  avisoEl.hidden = false;
  const ms = msPedido || (abrir || desfazer ? 10000 : 5000);
  avisoEl.dataset.ms = abrir || desfazer ? '1' : '';
  clearTimeout(avisoTimer);
  avisoTimer = setTimeout(() => { avisoEl.hidden = true; }, ms);
}

// anota a tarefa da linha "Anotar: …" (20/12/2026): de quem entrou, no setor da tela, pela regra da Nova tarefa
// (criarTarefasAvulsas de tarefas-acoes.js), com a linha no histórico. O que não grava abre a busca de novo, com o texto
let anotandoAgora = false;
async function anotarAgora(ctx, a, digitado) {
  if (!a || anotandoAgora) return;
  if (!ctx.supabase || !ctx.email) { reabrirComErro(ctx, digitado, 'Não consegui anotar: falta o login.'); return; }
  anotandoAgora = true;
  avisarFeito('Anotando…');
  const hoje = hojeEmBrasilia();
  let r, erroEmPortugues = e => (e && e.message) || 'o sistema não respondeu';
  try {
    const [acoes, erros] = await Promise.all([import('./tarefas-acoes.js'), import('./erro-banco.js')]);
    erroEmPortugues = erros.erroEmPortugues;
    r = await acoes.criarTarefasAvulsas(ctx.supabase, { setor: setorDaPagina(onde().aqui), titulo: a.titulo, responsavel: nomePorEmail(ctx.email) || null,
      prazo: a.prazo, prioridade: 'media', autor: ctx.email, historico: 'Tarefa anotada pela busca geral.' });
    r.excluir = acoes.excluirTarefasCriadas;
  } catch (e) { r = { ids: [], erro: e }; }
  anotandoAgora = false;
  if (r.erro || !r.ids.length) { if (avisoEl) avisoEl.hidden = true; reabrirComErro(ctx, digitado, 'Não consegui anotar: ' + erroEmPortugues(r.erro) + '. O texto ficou aqui pra tentar de novo.'); return; }
  const ids = r.ids, excluir = r.excluir;
  const mudou = () => { try { window.dispatchEvent(new CustomEvent('mr:tarefas-mudaram')); } catch (e) { /* segue */ } };
  mudou();   // a Agenda e as Tarefas leem de novo; a busca também, na próxima vez que abrir
  avisarFeito(textoDoAnotado(a, { hoje, feriado: ctx.feriado }), { abrir: 'agenda.html?tarefa=' + encodeURIComponent(ids[0]), desfazer: async () => {
    const d = await excluir(ctx.supabase, ids);
    if (d.erro) { avisarFeito('Não consegui desfazer: ' + erroEmPortugues(d.erro) + '.'); return; }
    mudou();
    avisarFeito(d.excluidas.length ? 'Tirei a tarefa anotada.' : 'Ela já tinha mudado: ficou como está.');
  } });
}
// a busca de novo, com o texto e o porquê embaixo (até mudar o texto: a leitura que termina depois não apaga o porquê)
function reabrirComErro(ctx, digitado, texto) {
  abrir(ctx);
  ui.input.value = digitado || '';
  ui.erroAnotar = { q: ui.input.value, texto };
  desenhar(ctx);
}
async function fazer(id, ctx) {
  // o tema e o anotar devolvem o foco pra onde estava; as outras levam o foco pra onde abrem
  const anotar = id === 'anotar' && ui ? { a: ui.anotar, digitado: ui.input.value } : null;
  const pergunta = id === 'perguntar' && ui && ui.pergunta ? ui.pergunta.pergunta : null;
  fechar(id === 'tema' || id === 'anotar' || id === 'aplicativo');
  if (anotar) { anotarAgora(ctx, anotar.a, anotar.digitado); return; }
  // a pergunta (ou só o balão, na ação "Perguntar ao assistente"): quem atende é o assistente-escritorio.js
  if (id === 'perguntar' || id === 'assistente') {
    const d = { pergunta: pergunta || '' };
    try { window.dispatchEvent(new CustomEvent('mr:perguntar', { detail: d })); } catch (e) { /* segue */ }
    if (!d.atendido) avisarFeito('O assistente não abriu nesta tela. Recarregue a tela e tente de novo.');
    return;
  }
  if (id === 'tema') { try { (await import('./theme.js')).alternarTema(); } catch (e) { /* sem o tema */ } return; }
  if (id === 'senha') { window.location.href = hrefDaAcao({ id }); return; }
  if (id === 'atrasadas') return pedir('mr:revisar-atrasadas', {}, 'agenda.html');
  if (id === 'vigia') return pedir('mr:ver-vigia', {}, 'index.html?vigia=meus');
  if (id === 'sugestoes') return pedir('mr:ver-sugestoes', {}, 'index.html?sugestoes=1');
  if (id === 'chat') return pedir('mr:abrir-aba', { aba: 'equipe' }, null);
  if (id === 'teclado') { try { (await import('./atalhos-teclado.js')).abrirAtalhos(); } catch (e) { /* sem a lista */ } return; }
  if (id === 'aplicativo') {
    const r = await pedirInstalacao();
    if (r === 'aceito') avisarFeito('Aplicativo instalado: ele abre numa janela própria, com o número das mensagens novas no ícone.');
    else if (r === 'sem') avisarFeito(comoInstalar(navegadorDoApp(navigator.userAgent)), { abrir: 'ajuda.html?q=' + encodeURIComponent('sistema como aplicativo'), rotuloAbrir: 'Ver na Ajuda', ms: 15000 });
    return;
  }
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
  if (!ctx.feriado && !ctx.lendoFeriado) {
    ctx.lendoFeriado = true;
    import('./rescisao-datas.js').then(m => { ctx.feriado = m.feriado; if (ui && !ui.ov.hidden) desenhar(ctx); }).catch(() => { /* sem o feriado */ });
  }
  if (!ui.ov.hidden) { ui.input.focus(); return; }
  ui.antes = document.activeElement;
  ui.input.value = '';
  ui.ov.hidden = false;
  document.documentElement.classList.add('com-busca');
  desenhar(ctx);
  ui.input.focus();
  lerEmpresas(ctx);
  lerTarefas(ctx);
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
    .finally(() => { ctx.lendo = false; if (ui && !ui.ov.hidden) desenhar(ctx); enterQueEsperava(ctx); });
}

// o Enter que esperou a leitura (acima, no teclado): com o cadastro e as tarefas lidos, abre a primeira linha, se a busca
// segue aberta com o mesmo texto e a linha é uma tela, uma empresa ou uma tarefa (nunca o anotar nem o perguntar, que a
// pessoa não viu quando deu o Enter: aí fica a lista, com a dica)
function enterQueEsperava(ctx) {
  const p = ctx.enterPendente;
  if (!p || ctx.lendo || ctx.lendoTarefas) return;
  ctx.enterPendente = null;
  if (!ui || ui.ov.hidden || ui.input.value !== p.q) return;
  const it = ui.itens[ui.ativo >= 0 ? ui.ativo : 0];
  if (it && !it.acao) ir(it, p.outraAba, ctx);
}

// as tarefas abertas, uma vez por tela; de novo depois de 5 minutos ou de uma tarefa mudar (a leitura que falhou, na
// próxima vez que a busca abre)
function lerTarefas(ctx) {
  const sb = ctx.supabase;
  if (!sb || ctx.lendoTarefas || (ctx.tarefas && Date.now() - ctx.tarefasEm < TAREFAS_VALEM_MS)) return;
  ctx.lendoTarefas = true;
  const consulta = () => sb.from('tarefas').select(CAMPOS_TAREFAS).neq('status', 'concluida').order('id');
  // a tarefa de transição sem a empresa se acha pela empresa da transição, ou pelo nome dela (22/12/2026,
  // empresa-da-tarefa.js); sem essa leitura, a tarefa segue só com o título
  const transicoes = import('./empresa-da-tarefa.js').then(async m => ({ m, trs: await m.carregarTransicoes(sb) })).catch(() => null);
  Promise.all([typeof sb.todasLinhas === 'function' ? sb.todasLinhas(consulta) : consulta(), transicoes])
    .then(([r, tr]) => {
      if (!r || r.error) { ctx.erroTarefas = true; return; }
      ctx.tarefas = (r.data || []).map(t => {
        const nome = !t.clientes && tr && tr.trs ? tr.m.nomeNaTela(t, tr.trs) : '';
        return nome ? { ...t, clientes: { nome_principal: nome } } : t;
      });
      ctx.tarefasEm = Date.now(); ctx.erroTarefas = false;
    })
    .catch(() => { ctx.erroTarefas = true; })
    .finally(() => { ctx.lendoTarefas = false; if (ui && !ui.ov.hidden) desenhar(ctx); enterQueEsperava(ctx); });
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
    const acoes = acharAcoes(q, { tema: temaAgora(), fixar: fixarAqui(ctx), app: !noAplicativo() });
    if (acoes.length) grupos.push({ titulo: 'Ações', itens: acoes.map(daAcao) });
    if (ctx.dados) {
      const nc = ctx.dados.naCarteira;
      const emp = acharNoCadastro(ctx.dados.lista, q, { naCarteira: nc, limite: 6 });
      if (emp.length) grupos.push({ titulo: 'Empresas', itens: emp.map(c => ({ href: FICHA + '?id=' + c.id, nome: nomeDoCadastro(c), det: detalheDoCadastro(c, nc) || 'Ficha da empresa' })) });
      // a empresa e a tela juntas: sem nada achado com tudo junto, vem primeiro (o Enter abre); senão, depois das empresas
      const juntas = acharNaEmpresa(ctx.catalogo, ctx.dados.lista, q, { naCarteira: nc, socio: SOCIOS.includes(String(ctx.email || '').toLowerCase()) });
      if (juntas.length) {
        const g = { titulo: 'Na empresa', itens: juntas.map(a => ({ href: a.href, nome: a.t.nome + ' · ' + nomeDoCadastro(a.c), det: ['já na empresa', detalheDoCadastro(a.c, nc)].filter(Boolean).join(' · ') })) };
        if (!emp.length && !telas.length) grupos.unshift(g); else grupos.push(g);
      }
    }
    if (ctx.tarefas) {
      const tar = acharTarefas(ctx.tarefas, q, { eu: nomePorEmail(ctx.email || ''), socio: SOCIOS.includes(String(ctx.email || '').toLowerCase()), limite: 6 });
      const hoje = hojeEmBrasilia();
      if (tar.itens.length) grupos.push({ titulo: 'Tarefas abertas' + (tar.total > tar.itens.length ? ' · ' + tar.itens.length + ' de ' + tar.total : ''), itens: tar.itens.map(t => linhaDaTarefa(t, hoje)) });
    }
  }
  const achou = grupos.reduce((n, g) => n + g.itens.length, 0);
  // anotar (20/12/2026): o texto de duas palavras ou mais vira uma tarefa, depois de tudo o que foi achado; enquanto o
  // cadastro e as tarefas estão lendo, não (o Enter não anota o nome da empresa que ia aparecer)
  // perguntar (20/12/2026): o que tem cara de pergunta vai pro assistente, no lugar do anotar (sem esperar as leituras:
  // não grava nada)
  ui.anotar = null;
  ui.pergunta = temTexto && ctx.email ? perguntaDaBusca(q) : null;
  if (ui.pergunta) grupos.push({ titulo: 'Perguntar', itens: [{ ...linhaDaPergunta(ui.pergunta), href: 'index.html', semLink: true }] });
  else if (temTexto && ctx.email && ctx.supabase && !ctx.lendo && !ctx.lendoTarefas) {
    const hoje = hojeEmBrasilia();
    ui.anotar = anotarDaBusca(q, hoje);
    if (ui.anotar) grupos.push({ titulo: 'Anotar', itens: [{ ...linhaDoAnotar(ui.anotar, { hoje, setor: setorDaPagina(onde().aqui), feriado: ctx.feriado }), href: 'agenda.html', semLink: true }] });
  }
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
      if (it.det) {
        const d = criar('span', 'bu-d');
        // a parte que é estado (a tarefa atrasada) em vermelho; o resto, como sempre
        if (it.alerta && it.det.startsWith(it.alerta)) d.append(criar('span', 'bu-alerta', it.alerta), it.det.slice(it.alerta.length));
        else d.textContent = it.det;
        a.append(d);
      }
      grupo.append(a);
      ui.itens.push({ ...it, url: a.href });
    }
    partes.push(grupo);
  });
  ui.lista.replaceChildren(...partes);
  ui.lista.hidden = !partes.length;
  ui.input.setAttribute('aria-expanded', partes.length ? 'true' : 'false');
  ui.ativo = -1;
  if (ui.itens.length) marcar(0, false); else { ui.input.removeAttribute('aria-activedescendant'); if (ui.dicaEnter) ui.dicaEnter.textContent = 'Enter abre'; }
  // o que dizer embaixo: como usar, o que ainda está lendo ou por que não achou
  let texto = '';
  if (!temTexto) {
    if (!recentes) texto = 'Digite o nome de uma tela (Boletos, 13º, Fator R…), de uma empresa (o nome, o fantasia ou o CNPJ), os dois juntos ("padaria boletos" abre os Boletos já nela), uma tarefa aberta (o título, a empresa ou quem cuida) ou uma ação (nova tarefa, tema, senha…).';
  } else if (ctx.lendo || ctx.lendoTarefas) {
    texto = achou ? 'Ainda lendo o cadastro e as tarefas…' : 'Procurando…';
  } else if (ctx.erro || ctx.erroTarefas || !ctx.supabase) {
    // a leitura que falhou não vira "nenhuma": diz o que não deu pra ler, e o resto segue
    const semEmp = ctx.erro || !ctx.supabase, semTar = ctx.erroTarefas || !ctx.supabase;
    texto = 'Não consegui ler ' + (semEmp && semTar ? 'o cadastro das empresas nem as tarefas' : semEmp ? 'o cadastro das empresas' : 'as tarefas')
      + ' agora: só ' + (semEmp && semTar ? 'as telas' : semEmp ? 'as telas e as tarefas' : 'as telas e as empresas') + '.' + (achou ? '' : ' Nada com esse nome no resto.');
  } else if (!achou) {
    texto = 'Nenhuma tela, empresa ou tarefa aberta com "' + q.trim().slice(0, 60) + '".' + (ui.anotar ? ' O Enter anota como tarefa sua.' : ui.pergunta ? ' O Enter pergunta ao assistente.' : '');
  }
  if (ui.erroAnotar) { if (ui.erroAnotar.q === q) texto = ui.erroAnotar.texto; else ui.erroAnotar = null; }
  ui.nota.textContent = texto;
  ui.nota.hidden = !texto;
}

function marcar(i, rolar) {
  if (!ui) return;
  const ops = ui.lista.querySelectorAll('.bu-op');
  ops.forEach((a, k) => a.setAttribute('aria-selected', k === i ? 'true' : 'false'));
  ui.ativo = i;
  if (ui.dicaEnter) { const ac = ui.itens[i] && ui.itens[i].acao; const t = ac === 'anotar' ? 'Enter anota' : ac === 'perguntar' ? 'Enter pergunta' : 'Enter abre'; if (ui.dicaEnter.textContent !== t) ui.dicaEnter.textContent = t; }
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
