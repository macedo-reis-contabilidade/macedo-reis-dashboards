// ============================================================
// MACEDO & REIS — Chat da Reforma: a conversa com o modelo (Messages API da Anthropic) e o laço das ferramentas
// O modelo pede ferramenta → o servidor roda → devolve o resultado → … até a resposta final (no máximo 6 rodadas ou o
// prazo do servidor, 70 s; na última, sem ferramenta e, quando as consultas acabaram no meio, com o recado de responder com
// o que já tem — RECADO_ULTIMA). Cada chamada à API tem prazo próprio (a que começa perto do fim
// ainda tem 30 s): a pergunta inteira cabe no limite de tempo da Edge Function. O contexto fixo (instruções, índice, Base
// legal, sínteses) e a conversa até a última mensagem vão com cache. Puro: o "chamar" é injetado (testes roteirizados).
// Também é o laço do assistente do escritório (função assistente). Quem chama passa a descrição das próprias ferramentas
// ("descrever": o texto da etapa na tela) e uma ferramenta pode encerrar a pergunta com a resposta pronta ({ final: true, texto }) — é o
// perguntar_reforma, que devolve a resposta do chat da Reforma direto ao usuário.
// ============================================================

export const MODELOS = ['claude-sonnet-5-5', 'claude-sonnet-4-6'];
const API = 'https://api.anthropic.com/v1/messages';

// erro com o tipo (sobrecarga, tempo, rede, api): o servidor escolhe a mensagem em português por ele
export function erroDoChat(tipo, mensagem) { const e = new Error(mensagem); e.tipo = tipo; return e; }

// chamador da API: modelo que a conta não tem (404) passa pro próximo da lista — e as chamadas seguintes já começam nele;
// sobrecarga ou limite (429, 529, 5xx) e erro de rede esperam (o retry-after, se vier) e tentam de novo, duas vezes, se
// ainda houver prazo. "ate" (ms do relógio): o fim do prazo da pergunta — a chamada é abortada nele
export function criarChamador({ fetch: f, chave, modelos = MODELOS, esperar = ms => new Promise(r => setTimeout(r, ms)), agora = () => Date.now() }) {
  let preferido = 0;
  return async function chamar(corpo, { ate = null } = {}) {
    let m = preferido, tentativas = 0;
    const resta = () => ate == null ? 90000 : ate - agora();
    for (;;) {
      if (resta() < 3000) throw erroDoChat('tempo', 'prazo esgotado antes da chamada à API');
      const modelo = modelos[m], limite = Math.min(resta(), 90000);
      let resp;
      try {
        resp = await f(API, { method: 'POST', headers: { 'x-api-key': chave, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
          body: JSON.stringify({ model: modelo, ...corpo }), signal: AbortSignal.timeout(limite) });
      } catch (e) {
        if (e && (e.name === 'TimeoutError' || e.name === 'AbortError')) throw erroDoChat('tempo', 'API sem resposta em ' + Math.round(limite / 1000) + ' s');
        if (tentativas < 2 && resta() > 2000 * (tentativas + 1) + 10000) { tentativas++; await esperar(2000 * tentativas); continue; }
        throw erroDoChat('rede', 'API inacessível: ' + ((e && e.message) || e));
      }
      if (resp.ok) { const j = await resp.json(); j._modelo = modelo; if (m > preferido) preferido = m; return j; }
      const txt = await resp.text().catch(() => '');
      if (resp.status === 404 && m < modelos.length - 1) { m++; continue; }
      if ((resp.status === 429 || resp.status === 529 || resp.status >= 500) && tentativas < 2) {
        const ra = Math.min(20, +((resp.headers && resp.headers.get && resp.headers.get('retry-after')) || 0) || 0) * 1000;
        const espera = Math.max(2500 * (tentativas + 1), ra);
        if (resta() > espera + 10000) { tentativas++; await esperar(espera); continue; }
      }
      throw erroDoChat(resp.status === 429 || resp.status === 529 ? 'sobrecarga' : 'api', 'API ' + resp.status + ': ' + txt.slice(0, 300));
    }
  };
}

// cache na última mensagem: a próxima rodada lê do cache tudo o que veio antes
export function comCache(msgs) {
  return msgs.map((m, i) => {
    if (i !== msgs.length - 1) return m;
    const blocos = typeof m.content === 'string' ? [{ type: 'text', text: m.content }] : m.content.map(b => ({ ...b }));
    blocos[blocos.length - 1] = { ...blocos[blocos.length - 1], cache_control: { type: 'ephemeral' } };
    return { role: m.role, content: blocos };
  });
}

// ============================================================
// responder({ chamar, sistema, definicoes, ferramentas, historico, mensagem, aoEtapa, descrever }) →
//   { texto, etapas, uso: { entrada, saida, cacheLeitura, cacheEscrita }, modelo, rodadas, cortada, final? }
// limites: { nome da ferramenta: caracteres } — o tamanho da saída dela, no lugar dos 14 mil (LIMITE_SAIDA)
// guardaTexto: nome => true quando a ferramenta só mostra um cartão (o texto escrito junto é a resposta: juntarResposta)
// historico: [{ pergunta, resposta }] das perguntas anteriores da conversa (só o texto)
// a ferramenta devolve texto (o modelo lê) ou { final: true, texto, cortada?, comoTexto? } (a resposta da pergunta, sem
// outra rodada, quando é a única ferramenta pedida na rodada; pedida junto com outras, o modelo lê o comoTexto — ou o texto)
// ============================================================
// o que fazer quando a saída de uma ferramenta passa do tamanho
const DICA_CORTE = { ler_material: 'leia a seção seguinte com ler_material', buscar_base: 'refine a busca', listar_casos: 'use filtro, busca ou a página seguinte (pagina)' };
// O tamanho da saída de uma ferramenta, em caracteres: 14 mil. Quem chama pode dar outro a uma ferramenta em `limites`
// ({ nome: caracteres }) — a que devolve um documento só, sem página seguinte nem busca pra afinar (12/11/2026: o estudo
// do comparativo tributário passava dos 14 mil e chegava ao modelo sem o fim — os prazos, os avisos da conta e as
// instruções da resposta).
export const LIMITE_SAIDA = 14000;
const limiteDe = (limites, nome) => { const v = limites && typeof limites === 'object' && Object.hasOwn(limites, nome) ? limites[nome] : null; return typeof v === 'number' && Number.isInteger(v) && v > 0 ? v : LIMITE_SAIDA; };

// O limite de saída de cada chamada. O Sonnet 5.5 pensa antes de responder (o pensamento adaptativo vem ligado quando o
// pedido não diz nada, no esforço alto) e o pensamento conta no max_tokens, mesmo sem aparecer na resposta. Com 2500, as
// perguntas de conta gastavam o limite pensando: a resposta saía cortada no meio, ou vazia ("Não consegui montar a
// resposta") — 8 das perguntas do Diego em 19 e 28/10/2026. 8000 dá folga pro pensamento e pra resposta; o que se paga é
// o que o modelo usa, não o limite.
export const MAX_TOKENS = 8000;

// A última rodada (o limite de rodadas ou de tempo) vai sem ferramenta — e, quando as consultas acabaram no meio do
// trabalho, com o recado de responder com o que já tem. Sem ele, o modelo que ainda queria consultar terminava sem texto
// nenhum: "Não consegui montar a resposta" depois de 9 e de 11 consultas, nas duas perguntas do Samuel de 05/11/2026 (a
// conferência dos boletos com o Conta Azul, cruzada à mão, página por página).
export const RECADO_ULTIMA = 'Acabaram as consultas desta pergunta (o limite de rodadas ou de tempo). Responda agora, só com o que as consultas já trouxeram: '
  + 'o que você conferiu e o que deu. Se não deu pra concluir, diga o que faltou e como afinar a pergunta (uma empresa, um mês). Não diga que vai consultar mais.';

// Depois de um cartão (guardaTexto), o modelo tende a escrever só o complemento, como se a pessoa já tivesse lido o que ele
// escreveu antes — ou, quando percebe que o cartão não servia, só "Ignore o cartão…" (22/12/2026, a pergunta do DAS de uma
// empresa). O recado vai junto com o resultado do cartão: a última mensagem é a resposta inteira.
export const RECADO_CARTAO = 'A pessoa só lê a sua última mensagem: o que você escreveu até aqui não aparece pra ela. Nela, responda a pergunta por inteiro '
  + '(os números, os nomes, as datas, os porquês que as consultas trouxeram) e, só no fim, uma frase sobre o cartão. Não mande ignorar o cartão nem peça desculpa por ele.';

/**
 * A resposta que o modelo escreve na mesma rodada em que pede o cartão que a acompanha (o prompt do assistente manda "responda
 * e chame propor_…"): o texto do fim costuma ser só o complemento ("Abri também o cartão do vigia…"), e até 22/12/2026 a
 * resposta se perdia. Junta as duas. Vale só o fim quando o de antes era o aviso do que ia fazer ("Vou separar as tarefas."),
 * quando o fim já diz tudo o que o de antes dizia ou quando é a resposta reescrita (as palavras, ou os números, de uma na
 * outra); sem texto no fim, vale a de antes.
 */
export function juntarResposta(antes, fim) {
  const a = String(antes || '').trim(), f = String(fim || '').trim();
  if (!a || !f) return a || f;
  if (a.length < 120 && /^(vou|deixa|deixe|estou|um momento|só um|separando|abrindo|buscando|consultando|preparando)\b/i.test(a)) return f;
  const palavras = t => [...new Set(t.toLowerCase().match(/[\p{L}\d][\p{L}\d.,/]{3,}/gu) || [])], pa = palavras(a), pf = palavras(f);
  const contido = (x, y) => (x.length ? x.filter(p => y.includes(p)).length / x.length : 1);
  // a reescrita com outras palavras: do tamanho da de antes (metade pra cima) e com os mesmos números, a partir de dois
  const numeros = t => [...new Set((t.match(/\d[\d.,/]*/g) || []).map(n => n.replace(/[.,/]+$/, '')))], na = numeros(a);
  const reescrita = f.length > a.length / 2 && (contido(pf, pa) >= 0.6 || (na.length >= 2 && contido(na, numeros(f)) >= 0.6));
  return contido(pa, pf) >= 0.6 || reescrita ? f : a + '\n\n' + f;
}

export async function responder({ chamar, sistema, definicoes, ferramentas, historico = [], mensagem, aoEtapa = () => {},
  maxRodadas = 6, prazoMs = 70000, agora = () => Date.now(), maxTokens = MAX_TOKENS, descrever = nome => String(nome), limites = null, guardaTexto = null }) {
  const inicio = agora();
  const ate = inicio + prazoMs + 30000;   // a chamada que começa perto do prazo ainda tem 30 s pra terminar
  const msgs = [];
  historico.forEach(h => { msgs.push({ role: 'user', content: h.pergunta }); msgs.push({ role: 'assistant', content: h.resposta }); });
  msgs.push({ role: 'user', content: mensagem });
  const uso = { entrada: 0, saida: 0, cacheLeitura: 0, cacheEscrita: 0 };
  const etapas = [];
  let modelo = null, antes = '';   // antes: o texto escrito junto com o pedido de um cartão (guardaTexto)
  for (let rodada = 1; ; rodada++) {
    const ultima = rodada >= maxRodadas || agora() - inicio > prazoMs;
    // as consultas acabaram no meio (a última mensagem é a dos resultados das ferramentas): o recado vai depois deles
    const noMeio = ultima && rodada > 1 && Array.isArray(msgs[msgs.length - 1].content);
    const enviar = noMeio ? [...msgs.slice(0, -1), { role: 'user', content: [...msgs[msgs.length - 1].content, { type: 'text', text: RECADO_ULTIMA }] }] : msgs;
    const corpo = { max_tokens: maxTokens, system: sistema, tools: definicoes, messages: comCache(enviar) };
    if (ultima) corpo.tool_choice = { type: 'none' };
    const r = await chamar(corpo, { ate });
    modelo = r._modelo || modelo;
    const u = r.usage || {};
    uso.entrada += u.input_tokens || 0; uso.saida += u.output_tokens || 0;
    uso.cacheLeitura += u.cache_read_input_tokens || 0; uso.cacheEscrita += u.cache_creation_input_tokens || 0;
    const blocos = r.content || [];
    const pedidos = blocos.filter(b => b.type === 'tool_use');
    if (ultima || r.stop_reason !== 'tool_use' || !pedidos.length) {
      const texto = juntarResposta(antes, blocos.filter(b => b.type === 'text').map(b => b.text).join('\n'));
      // sem texto nenhum e no limite: o pensamento gastou tudo — dividir a pergunta resolve, perguntar de outro jeito não
      const vazia = r.stop_reason === 'max_tokens' ? 'A pergunta pediu conta demais pra caber numa resposta. Divida em partes menores (uma conta por pergunta).'
        : etapas.length ? 'Não consegui fechar a resposta: as consultas desta pergunta acabaram antes de eu concluir (fiz ' + etapas.length + '). '
          + 'Pergunte de um jeito mais específico — uma empresa, um mês — ou divida em partes.'
        : 'Não consegui montar a resposta. Tente perguntar de outro jeito.';
      // "cortada" (a tela sugere pedir a continuação) só quando há o começo de uma resposta pra continuar; "vazia": por que
      // não veio texto (o motivo da parada e os blocos que vieram), pro histórico
      return { texto: texto || vazia, etapas, uso, modelo, rodadas: rodada, cortada: r.stop_reason === 'max_tokens' && !!texto,
        ...(texto ? {} : { vazia: { motivo: r.stop_reason || null, blocos: blocos.map(b => b.type), ultima } }) };
    }
    if (typeof guardaTexto === 'function' && pedidos.every(b => guardaTexto(String(b.name)))) {
      const t = blocos.filter(b => b.type === 'text').map(b => b.text).join('\n').trim();
      if (t) antes = antes ? antes + '\n\n' + t : t;
    }
    msgs.push({ role: 'assistant', content: blocos });
    const resultados = [];
    let cartao = false;
    for (const b of pedidos) {
      const entrada = b.input && typeof b.input === 'object' && !Array.isArray(b.input) ? b.input : {};
      let desc = String(b.name);
      try { desc = descrever(b.name, entrada); } catch (e) { /* entrada estranha: fica o nome */ }
      try { aoEtapa(desc); } catch (e) { /* quem pediu fechou a janela */ }
      const fn = Object.hasOwn(ferramentas, b.name) ? ferramentas[b.name] : null;
      let saida, erro = false;
      try { saida = fn ? await fn(entrada) : 'Ferramenta desconhecida: ' + b.name; erro = !fn; }
      catch (e) { saida = 'Erro na ferramenta: ' + ((e && e.message) || e); erro = true; }
      if (saida && typeof saida === 'object' && saida.final === true && pedidos.length === 1) {
        // a resposta já pronta (ex.: a do chat da Reforma), quando é a única coisa pedida na rodada: encerra aqui, sem outra
        // rodada do modelo (pedida junto com outras ferramentas, volta como texto e o modelo junta tudo)
        const texto = String(saida.texto || '').trim();
        etapas.push({ ferramenta: b.name, entrada, descricao: desc, caracteres: texto.length, erro: false, final: true });
        return { texto: texto || 'Não consegui montar a resposta. Tente perguntar de outro jeito.', etapas, uso, modelo, rodadas: rodada, cortada: !!saida.cortada, final: true };
      }
      saida = String(saida && typeof saida === 'object' ? (saida.comoTexto || saida.texto || '') : saida);
      const max = limiteDe(limites, b.name);
      if (saida.length > max) saida = saida.slice(0, max) + '\n…(cortado: a saída passou de ' + Math.round(max / 1000) + ' mil caracteres' + (DICA_CORTE[b.name] ? ' — ' + DICA_CORTE[b.name] : '') + ')';
      etapas.push({ ferramenta: b.name, entrada, descricao: desc, caracteres: saida.length, erro });
      resultados.push({ type: 'tool_result', tool_use_id: b.id, content: saida, ...(erro ? { is_error: true } : {}) });
      if (!erro && typeof guardaTexto === 'function' && guardaTexto(String(b.name))) cartao = true;
    }
    if (cartao) resultados.push({ type: 'text', text: RECADO_CARTAO });
    msgs.push({ role: 'user', content: resultados });
  }
}

// os códigos que aparecem numa fonte citada: todos os que existem na base (inclusive "[regras A e B]"); o do começo, mesmo
// que não exista (é o que a resposta quis citar)
export const CODIGO_RX = /\b[A-Z0-9]{2,}(?:-[A-Z0-9]+)+\b/g;

// as fontes citadas na resposta ([CODIGO, onde] ou [regra CODIGO]); código que não existe na base vai à parte
export function fontesDaResposta(texto, codigosMateriais, codigosRegras) {
  const achadas = new Map(), desconhecidas = new Set();
  for (const m of String(texto || '').matchAll(/\[([^\]\n]{2,240})\]/g)) {
    m[1].split(/[;·]/).forEach(parte => {
      const p = parte.trim();
      const rg = /^regras?\s+([A-Za-z0-9][A-Za-z0-9-]*)/i.exec(p);
      const ehRegra = !!rg;
      const cods = [...p.matchAll(CODIGO_RX)].map(x => x[0]);
      if (rg && !cods.includes(rg[1].toUpperCase())) cods.unshift(rg[1].toUpperCase());
      cods.forEach((cod, i) => {
        if (codigosRegras.has(cod) && (ehRegra || !codigosMateriais.has(cod))) achadas.set('regra:' + cod, { tipo: 'regra', codigo: cod });
        else if (codigosMateriais.has(cod)) achadas.set('material:' + cod, { tipo: 'material', codigo: cod });
        else if (i === 0 && (ehRegra || p.startsWith(cod))) desconhecidas.add(cod);
      });
    });
  }
  return { fontes: [...achadas.values()], desconhecidas: [...desconhecidas] };
}
