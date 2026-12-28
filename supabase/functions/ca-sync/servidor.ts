// ============================================================
// ca-sync — espelho do Conta Azul (ca_parcelas / ca_categorias)
// v5 — IMPLANTADA em 02/09/2026 pelo Claude web via MCP (código do Code na obra
// relatorios-vivos-acabamento).
// Base: v4 + realizado diário (passada diária 1x/hora + modo backfill_dias).
//
// O que mudou em relação à v4 implantada:
//   1. Passada de pagamentos POR DIA (marcarPagamentosDoDia/marcarDiasDePagamento):
//      a API do Conta Azul filtra por data_pagamento mas não devolve o campo —
//      o mesmo truque já usado no grão mês (mes_pagamento) agora grava também
//      ca_parcelas.data_pagamento, no grão dia.
//   2. No incremental, a janela diária cobre os últimos DIAS_REALIZADO dias
//      (pagamentos registrados com atraso maior entram pelo backfill).
//   3. Modo novo 'backfill_dias' (body: { modo: 'backfill_dias', dias_de, dias_ate,
//      máx. 31 dias por chamada — fatiar por mês }) para preencher o histórico.
//      O modo 'backfill' mensal NÃO preenche data_pagamento; só o backfill_dias.
//
// v6 — 01/10/2026 (Claude, com o ok do Samuel): limpeza das parcelas apagadas no Conta Azul.
//   A sincronização só gravava e atualizava; o que era apagado no Conta Azul ficava pra sempre
//   no espelho ("parcelas fantasmas" — em 01/10 eram 176, R$ 42.763,27, inflando o previsto dos
//   Relatórios Vivos). Agora, no modo 'backfill' (as passadas completas de domingo), DEPOIS de
//   varrer a janela inteira sem erro, as parcelas da janela que a passada não viu são conferidas
//   uma a uma na API (parcela por id) e só sai do espelho a que o Conta Azul responder 404.
//   Detalhes em limparSumidas(). Corpo { simular: true } só relata, não apaga.
//
// v7 — 29/10/2026 (Claude, com o "vai" do Samuel): os pagamentos de cada parcela (ca_baixas).
//   A lista do Conta Azul só traz o "pago" acumulado da parcela, e a passada mensal marca um mês só
//   (o do último pagamento): o empréstimo pago em 300 vezes desde 2022 caía inteiro em outubro/2026 nos
//   Relatórios Vivos (R$ 335.804,67, quando em outubro foram pagos R$ 50.000,00). Agora a rodada lê a
//   parcela por id — que traz as baixas, cada uma com o dia, o valor, a conta e a forma — das parcelas
//   pagas em mais de um pagamento: as parciais (pago e não pago ao mesmo tempo), as que as passadas
//   mensais desta rodada viram pagas em mais de um mês (ou que já estavam marcadas num mês de fora da
//   rodada — o pagamento de dezembro e o de janeiro caem em passadas diferentes no domingo) e as que já
//   têm baixas no espelho (pra acompanhar o pagamento novo e o estorno). No incremental, só as alteradas
//   na janela; no backfill de domingo, todas — as que ainda não têm baixas primeiro, depois as de leitura
//   mais antiga —, até o prazo da rodada (o resto fica pra próxima). A visão vw_ca_realizado põe cada
//   baixa no mês e no dia dela; a parcela sem baixas segue com o pago no mês do pagamento.
//   Detalhes em sincronizarBaixas(). Desde a tarde de 29/10, o incremental também relê a parcial que ficou sem os
//   pagamentos lidos (a rodada que parou no prazo), e o vigia avisa a que continua sem (vigia_regras_relatorios).
//
// v8 — 12/11/2026 (Claude, a pedido do Samuel): um ano de vencimento por pedido.
//   Em 12/11/2026, às 10h20, o Conta Azul passou a recusar (400, "O intervalo de data de vencimento excede o limite
//   máximo permitido de 365 dias") a busca de contas a receber e a pagar com mais de 365 dias entre as duas datas — e
//   o mesmo no intervalo de pagamento e no de alteração (conferido na API no mesmo dia: 365 dias de diferença passa,
//   366 não; a documentação deles não diz). A rodada pedia os vencimentos de 2024 a 2036 de uma vez, e o espelho parou.
//   Agora todo pedido vai com um ano do calendário de vencimento (janelasPorAno), PARALELO de cada vez (emParalelo), e
//   as passadas de pagamento perguntam antes, com a página mínima, em quais janelas de vencimento há pagamento no
//   período (janelasComPagamento): só essas são lidas mês a mês e dia a dia. O que a rodada grava não mudou.
//   Junto: o pedido que volta 5xx ou cai na rede é tentado de novo (com mais pedidos por rodada, o erro avulso do
//   Conta Azul derrubaria uma rodada por dia), o 429 tem limite de tentativas, o pedido sem resposta tem prazo e
//   todos saem com INTERVALO_MS entre um e outro (o limite deles é de 10 por segundo).
//   Teste: tests/ca-sync.test.mjs (este arquivo, com um Conta Azul de mentira que recusa o intervalo largo).
//
// v9 — 28/12/2026 (Claude, a pedido do Samuel): o que é apagado no Conta Azul sai do espelho na rodada de 10 em 10 minutos.
//   A apagada não aparece na busca pela alteração: ficava no espelho até a limpeza da madrugada. Naquele dia ele apagou um
//   empréstimo e o lançou de novo, e a previsão do mês mostrou os dois ("muito diferente do que realmente está no Conta
//   Azul"). Agora o incremental também lista o que vence do mês passado ao mês que vem (uns 3 pedidos) e confere, uma a uma,
//   as do espelho que não estão na lista: só sai a que o Conta Azul responder 404. Detalhes em limparRecentes(). As de
//   outros meses seguem com a limpeza da madrugada.
// ============================================================
// Este arquivo é o código da função; o index.ts, que o importa do GitHub num commit fixado, cria o cliente do banco (o
// pacote do npm fica lá). Mudou aqui: publique, troque o commit no index.ts, publique de novo e reimplante com ele.

const API = 'https://api-v2.contaazul.com';
const TOKEN_URL = 'https://auth.contaazul.com/oauth2/token';
const PAGE = 500;
const VENC_LARGA_DE = '2024-01-01';
const VENC_LARGA_ATE = '2036-12-31';
const DIAS_REALIZADO = 10; // janela diária do incremental (dias pra trás, inclusive hoje)
const PARALELO = 4; // pedidos ao Conta Azul ao mesmo tempo
const INTERVALO_MS = 125; // entre a saída de um pedido e a do seguinte: 8 por segundo (o limite deles: 10 por segundo e 600 por minuto por conta)
const CA_PRAZO_MS = 45_000; // um pedido sem resposta não segura a rodada (a função tem 150 s)
const CA_DE_NOVO = 2; // quantas vezes o pedido que voltou 5xx (ou caiu na rede) é tentado de novo
const MAX_JANELAS = 40; // anos de vencimento num pedido de backfill: acima disso, é engano no corpo do pedido

// deno-lint-ignore no-explicit-any
let sb: any; // o cliente do banco, com a chave de servidor (criarServidor)

// só pro relato da rodada: quantos pedidos ela fez ao Conta Azul
let pedidosCA = 0;

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

function spIso(d: Date): string {
  return new Date(d.getTime() - 3 * 3600 * 1000).toISOString().slice(0, 19);
}

function mesStr(d: Date): { ini: string; fim: string; ancora: string } {
  const a = d.getUTCFullYear(), m = d.getUTCMonth();
  const ini = new Date(Date.UTC(a, m, 1)).toISOString().slice(0, 10);
  const fim = new Date(Date.UTC(a, m + 1, 0)).toISOString().slice(0, 10);
  return { ini, fim, ancora: ini };
}

async function tokenValido(): Promise<string> {
  const { data: t, error } = await sb.from('ca_tokens').select('*').eq('id', 1).single();
  if (error || !t) throw new Error('ca_tokens vazia — refazer a autorização OAuth');
  const faltam = new Date(t.expires_at).getTime() - Date.now();
  if (faltam > 5 * 60 * 1000) return t.access_token;

  const basic = btoa(`${Deno.env.get('CA_CLIENT_ID')}:${Deno.env.get('CA_CLIENT_SECRET')}`);
  const resp = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'Authorization': `Basic ${basic}`, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: t.refresh_token })
  });
  if (!resp.ok) throw new Error(`Refresh do token falhou: ${resp.status} ${await resp.text()}`);
  const tok = await resp.json();
  const upd: Record<string, unknown> = {
    id: 1,
    access_token: tok.access_token,
    expires_at: new Date(Date.now() + (tok.expires_in ?? 3600) * 1000).toISOString(),
    token_type: tok.token_type ?? 'Bearer',
    atualizado_em: new Date().toISOString()
  };
  if (tok.refresh_token) upd.refresh_token = tok.refresh_token;
  const { error: e2 } = await sb.from('ca_tokens').upsert(upd);
  if (e2) throw new Error('Falha ao gravar token renovado: ' + e2.message);
  return tok.access_token;
}

const espera = (ms: number) => new Promise((r) => setTimeout(r, ms));

// A vez de cada pedido ao Conta Azul (v8): todos passam por aqui, e saem com INTERVALO_MS entre um e outro — com vários
// ao mesmo tempo e o Conta Azul respondendo rápido, a rodada passaria dos 10 por segundo.
let proximaVez = 0;
async function vez(): Promise<void> {
  const agora = Date.now();
  const quando = Math.max(agora, proximaVez);
  proximaVez = quando + INTERVALO_MS;
  pedidosCA++;
  if (quando > agora) await espera(quando - agora);
}

// Um pedido de leitura ao Conta Azul. O 429 espera e tenta de novo (até 5 vezes); o 5xx e a queda da rede, mais
// CA_DE_NOVO vezes; o que não responde em CA_PRAZO_MS falha na hora (não dá tempo de esperar outro).
async function caGet(token: string, path: string, params: Record<string, string>): Promise<any> {
  const qs = new URLSearchParams(params);
  let limite = 0, instavel = 0;
  while (true) {
    await vez();
    let resp: Response;
    try {
      resp = await fetch(`${API}${path}?${qs}`, { headers: { 'Authorization': `Bearer ${token}` }, signal: AbortSignal.timeout(CA_PRAZO_MS) });
    } catch (e) {
      const semResposta = (e as { name?: string } | null)?.name === 'TimeoutError';
      if (!semResposta && instavel++ < CA_DE_NOVO) { await espera(1000 * instavel); continue; }
      throw new Error(`${path}: ${semResposta ? 'o Conta Azul não respondeu em ' + CA_PRAZO_MS / 1000 + ' s' : 'sem conexão com o Conta Azul (' + (e instanceof Error ? e.message : String(e)) + ')'}`);
    }
    if (resp.status === 429) {
      await resp.body?.cancel();
      if (limite++ >= 5) throw new Error(`${path}: limite de requisições do Conta Azul`);
      await espera(1500 * limite);
      continue;
    }
    if (resp.status >= 500 && instavel++ < CA_DE_NOVO) { await resp.body?.cancel(); await espera(1000 * instavel); continue; }
    if (!resp.ok) throw new Error(`${path} respondeu ${resp.status}: ${(await resp.text()).slice(0, 300)}`);
    return resp.json();
  }
}

// As janelas de vencimento (v8): um ano do calendário em cada uma — 364 ou 365 dias entre as duas datas, dentro do
// limite de 365 do Conta Azul. A primeira e a última ficam do tamanho que o intervalo pedir.
type Janela = { de: string; ate: string };
const DIA_ISO = /^\d{4}-\d{2}-\d{2}$/;

function janelasPorAno(deIso: string, ateIso: string): Janela[] {
  if (!DIA_ISO.test(deIso) || !DIA_ISO.test(ateIso) || deIso > ateIso) {
    throw new Error(`intervalo de datas inválido: ${deIso} a ${ateIso} (YYYY-MM-DD, de <= ate)`);
  }
  const anoDe = Number(deIso.slice(0, 4)), anoAte = Number(ateIso.slice(0, 4));
  if (anoAte - anoDe + 1 > MAX_JANELAS) throw new Error(`intervalo de datas largo demais: ${deIso} a ${ateIso}`);
  const out: Janela[] = [];
  for (let a = anoDe; a <= anoAte; a++) {
    out.push({ de: a === anoDe ? deIso : `${a}-01-01`, ate: a === anoAte ? ateIso : `${a}-12-31` });
  }
  return out;
}

const JANELAS_LARGAS = janelasPorAno(VENC_LARGA_DE, VENC_LARGA_ATE);

// Os pedidos de uma lista, PARALELO de cada vez, com as respostas na ordem da lista. Falhou um, os que ainda não
// saíram não saem e a passada inteira falha — como antes, quando era um pedido só.
async function emParalelo<T, R>(itens: T[], fn: (item: T, i: number) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(itens.length);
  let prox = 0, falhou = false;
  const um = async () => {
    while (!falhou && prox < itens.length) {
      const i = prox++;
      try { out[i] = await fn(itens[i], i); } catch (e) { falhou = true; throw e; }
    }
  };
  await Promise.all(Array.from({ length: Math.min(PARALELO, itens.length) }, um));
  return out;
}

function mapParcela(it: any, natureza: 'receita' | 'despesa') {
  return {
    id: it.id,
    natureza,
    descricao: it.descricao ?? null,
    data_vencimento: it.data_vencimento ?? null,
    data_competencia: it.data_competencia ?? null,
    status: it.status ?? null,
    status_traduzido: it.status_traduzido ?? null,
    total: it.total ?? null,
    pago: it.pago ?? null,
    nao_pago: it.nao_pago ?? null,
    fornecedor_cliente_id: it.fornecedor?.id ?? it.cliente?.id ?? null,
    fornecedor_cliente_nome: it.fornecedor?.nome ?? it.cliente?.nome ?? null,
    categorias: it.categorias ?? null,
    centros_custo: it.centros_custo ?? it.centros_de_custo ?? null,
    data_criacao: it.data_criacao ?? null,
    data_alteracao: it.data_alteracao ?? null,
    dados: it,
    sincronizado_em: new Date().toISOString()
  };
}

const PATHS = {
  receita: '/v1/financeiro/eventos-financeiros/contas-a-receber/buscar',
  despesa: '/v1/financeiro/eventos-financeiros/contas-a-pagar/buscar'
};

// A varredura (v8): uma janela de vencimento por pedido, PARALELO de cada vez, cada janela com as suas páginas.
async function varrer(token: string, natureza: 'receita' | 'despesa', extra: Record<string, string>, vistas: string[] = []): Promise<number> {
  const { data_vencimento_de, data_vencimento_ate, ...resto } = extra;
  const gravadas = await emParalelo(janelasPorAno(data_vencimento_de, data_vencimento_ate), (j) =>
    varrerJanela(token, natureza, { ...resto, data_vencimento_de: j.de, data_vencimento_ate: j.ate }, vistas));
  return gravadas.reduce((soma, n) => soma + n, 0);
}

async function varrerJanela(token: string, natureza: 'receita' | 'despesa', extra: Record<string, string>, vistas: string[]): Promise<number> {
  let pagina = 1, gravadas = 0;
  while (true) {
    const res = await caGet(token, PATHS[natureza], { pagina: String(pagina), tamanho_pagina: String(PAGE), ...extra });
    const itens = res.itens ?? [];
    if (itens.length) {
      itens.forEach((it: any) => { if (it?.id) vistas.push(it.id); });
      const lote = itens.map((it: any) => mapParcela(it, natureza));
      for (let i = 0; i < lote.length; i += 500) {
        const { error } = await sb.from('ca_parcelas').upsert(lote.slice(i, i + 500));
        if (error) throw new Error(`Upsert ${natureza} falhou: ${error.message}`);
      }
      gravadas += itens.length;
    }
    if (itens.length < PAGE) break;
    pagina++;
    if (pagina > 200) throw new Error('Paginação estourou 200 páginas — abortando por segurança');
  }
  return gravadas;
}

// Limpeza das parcelas sumidas (v6). Só roda no fim de uma passada 'backfill' que varreu a janela
// inteira sem erro (se a varredura falha, a função cai no catch antes de chegar aqui).
//  • candidatas: parcelas com vencimento na janela que a passada não regravou (sincronizado_em
//    anterior ao início da passada) — as mais antigas primeiro, no máximo LIMPEZA_MAX por rodada;
//  • cada candidata é conferida na API pelo id: 404 = não existe mais no Conta Azul → sai do espelho;
//    200 = existe → fica como está (o formato da consulta por id é outro, então não é regravada);
//    qualquer outra resposta → fica, e entra no relatório como falha;
//  • o apagar repete a trava "não regravada nesta passada", então nada que o incremental tenha
//    acabado de gravar sai por engano.
const LIMPEZA_MAX = 300;
const PARCELA_POR_ID = '/v1/financeiro/eventos-financeiros/parcelas/';

async function caStatus(token: string, path: string): Promise<number> {
  for (let tentativa = 0; tentativa < 5; tentativa++) {
    await vez();
    const resp = await fetch(`${API}${path}`, { headers: { 'Authorization': `Bearer ${token}` } });
    await resp.body?.cancel();
    if (resp.status === 429) { await new Promise(r => setTimeout(r, 1500 * (tentativa + 1))); continue; }
    return resp.status;
  }
  return 429;
}

// Confere as candidatas na API, uma a uma, e tira do espelho a que o Conta Azul não tem mais (só a que respondeu 404).
async function conferirEApagar(token: string, conferir: string[], inicioPassada: string, simular: boolean) {
  const sumidas: string[] = [], vivas: string[] = [], falhas: string[] = [];
  for (let i = 0; i < conferir.length; i += 4) {
    const lote = conferir.slice(i, i + 4);
    const sts = await Promise.all(lote.map((id) => caStatus(token, PARCELA_POR_ID + id).catch(() => -1)));
    sts.forEach((st, j) => (st === 404 ? sumidas : st === 200 ? vivas : falhas).push(lote[j]));
  }
  let apagadas = 0;
  if (!simular) {
    for (let i = 0; i < sumidas.length; i += 200) {
      const { data: del, error: eDel } = await sb.from('ca_parcelas').delete()
        .in('id', sumidas.slice(i, i + 200)).lt('sincronizado_em', inicioPassada).select('id');
      if (eDel) throw new Error('apagar falhou: ' + eDel.message);
      apagadas += del?.length ?? 0;
    }
  }
  return { sumidas: sumidas.length, apagadas, vivas: vivas.length, falhas: falhas.length };
}

async function limparSumidas(token: string, deIso: string, ateIso: string, inicioPassada: string, simular: boolean) {
  const { data: cand, error } = await sb.from('ca_parcelas').select('id')
    .gte('data_vencimento', deIso).lte('data_vencimento', ateIso)
    .lt('sincronizado_em', inicioPassada)
    .order('data_vencimento', { ascending: true })
    .limit(LIMPEZA_MAX + 1);
  if (error) throw new Error('leitura das candidatas falhou: ' + error.message);
  const ids: string[] = (cand ?? []).map((r: { id: string }) => r.id);
  const conferir = ids.slice(0, LIMPEZA_MAX);
  return {
    simular, candidatas: conferir.length, sobrou_pra_proxima: ids.length > LIMPEZA_MAX,
    ...(await conferirEApagar(token, conferir, inicioPassada, simular)),
  };
}

// As apagadas, já na rodada de 10 em 10 minutos (v9). O incremental lê pela alteração, e a parcela apagada não aparece
// nela. Então ele lista os ids do que vence do mês passado ao mês que vem — a janela dos relatórios do mês, uns 3 pedidos —
// e confere uma a uma, como na madrugada, as do espelho que não estão na lista. Só sai a que responder 404: a lista que
// viesse pela metade não apaga nada, só faz conferir mais. No máximo LIMPEZA_RECENTE_MAX por rodada, as de leitura mais
// antiga primeiro; o resto fica pra seguinte (e a madrugada confere todas).
const LIMPEZA_RECENTE_MAX = 40;
const PRAZO_LIMPEZA_RECENTE = 110_000; // ms desde o começo da rodada: perto dos 150 s, fica pra seguinte

function janelaRecente(hojeSp: string): Janela {
  const a = Number(hojeSp.slice(0, 4)), m = Number(hojeSp.slice(5, 7)) - 1;
  return {
    de: new Date(Date.UTC(a, m - 1, 1)).toISOString().slice(0, 10),
    ate: new Date(Date.UTC(a, m + 2, 0)).toISOString().slice(0, 10)
  };
}

async function idsQueVencem(token: string, natureza: 'receita' | 'despesa', j: Janela): Promise<string[]> {
  const ids: string[] = [];
  let pagina = 1;
  while (true) {
    const res = await caGet(token, PATHS[natureza], {
      pagina: String(pagina), tamanho_pagina: String(PAGE), data_vencimento_de: j.de, data_vencimento_ate: j.ate
    });
    const itens = res.itens ?? [];
    itens.forEach((it: any) => { if (it?.id) ids.push(it.id); });
    if (itens.length < PAGE) break;
    pagina++;
    if (pagina > 40) throw new Error('a lista do que vence estourou 40 páginas');
  }
  return ids;
}

async function limparRecentes(token: string, hojeSp: string, inicioPassada: string) {
  const j = janelaRecente(hojeSp);
  const naturezas: ('receita' | 'despesa')[] = ['receita', 'despesa'];
  const listas = await emParalelo(naturezas, (n) => idsQueVencem(token, n, j));
  const naLista = new Set(listas.flat());
  const cand: string[] = [];
  for (let de = 0; ; de += 1000) {
    const { data, error } = await sb.from('ca_parcelas').select('id')
      .gte('data_vencimento', j.de).lte('data_vencimento', j.ate)
      .lt('sincronizado_em', inicioPassada)
      .order('sincronizado_em', { ascending: true }).order('id').range(de, de + 999);
    if (error) throw new Error('leitura das recentes falhou: ' + error.message);
    for (const r of data ?? []) if (!naLista.has(r.id)) cand.push(r.id);
    if (!data || data.length < 1000) break;
  }
  const conferir = cand.slice(0, LIMPEZA_RECENTE_MAX);
  return {
    de: j.de, ate: j.ate, na_lista: naLista.size, candidatas: conferir.length, sobrou_pra_proxima: cand.length > LIMPEZA_RECENTE_MAX,
    ...(await conferirEApagar(token, conferir, inicioPassada, false)),
  };
}

// As baixas (v7). A parcela por id traz a lista "baixas": cada pagamento com o dia, a composição do valor
// (bruto, juros, multa, desconto, taxa, líquido), a conta financeira e a forma. O "pago" da lista de busca é a
// soma dos valores BRUTOS das baixas (conferido em 29/10/2026 com parcelas com juros, multa e desconto), então o
// ca_baixas.valor é o bruto: a soma das baixas de uma parcela fecha com o pago dela, e o realizado não muda de
// regra — só passa a cair no mês certo.
//  • só grava parcela que está no espelho (a FK) e apaga as baixas que o Conta Azul não tem mais (estorno);
//  • 404 = a parcela foi apagada no Conta Azul: fica pra limpeza do domingo;
//  • erro numa parcela não derruba a rodada: vai pro relatório (falhas) e a próxima rodada tenta de novo;
//  • para no prazo (PRAZO_BAIXAS_*, contado do começo da rodada): a função tem 150 s pra responder, e as passadas
//    do domingo já levam uns 45 s. O que não coube fica pra próxima rodada.
const BAIXAS_MAX = 400; // parcelas por rodada; o resto fica pra próxima
// v8: a varredura e a passada mensal, com um pedido por janela de vencimento, levam uns 10 s a mais antes das baixas —
// os dois prazos do incremental andaram junto, pra as baixas seguirem com o tempo que tinham
const PRAZO_BAIXAS_INCREMENTAL = 55_000; // ms desde o começo da rodada
const PRAZO_BAIXAS_COM_DIARIA = 35_000; // a rodada de hora em hora, em que a passada diária ainda vem depois
const PRAZO_BAIXAS_BACKFILL = 90_000;

async function caGetParcela(token: string, id: string): Promise<any | null> {
  for (let tentativa = 0; tentativa < 5; tentativa++) {
    await vez();
    const resp = await fetch(`${API}${PARCELA_POR_ID}${id}`, {
      headers: { 'Authorization': `Bearer ${token}` },
      signal: AbortSignal.timeout(20_000)
    });
    if (resp.status === 429) { await resp.body?.cancel(); await new Promise(r => setTimeout(r, 1500 * (tentativa + 1))); continue; }
    if (resp.status === 404) { await resp.body?.cancel(); return null; }
    if (!resp.ok) throw new Error(`parcela ${id} respondeu ${resp.status}: ${(await resp.text()).slice(0, 200)}`);
    return resp.json();
  }
  throw new Error(`parcela ${id}: limite de requisições do Conta Azul`);
}

function numero(v: unknown): number | null {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function mapBaixa(b: any, parcelaId: string, natureza: string) {
  const vc = b?.valor_composicao ?? b?.composicao_valor ?? {};
  const { anexos: _anexos, ...resto } = b ?? {};
  return {
    id: b.id,
    parcela_id: parcelaId,
    natureza,
    data_pagamento: String(b.data_pagamento).slice(0, 10),
    valor: numero(vc.valor_bruto) ?? 0,
    valor_liquido: numero(vc.valor_liquido),
    juros: numero(vc.juros),
    multa: numero(vc.multa),
    desconto: numero(vc.desconto),
    taxa: numero(vc.taxa),
    conta_financeira: b.conta_financeira?.nome ?? null,
    conta_financeira_id: b.conta_financeira?.id ?? null,
    metodo_pagamento: b.metodo_pagamento ?? null,
    dados: resto,
    sincronizado_em: new Date().toISOString()
  };
}

async function idsNoEspelho(ids: string[], filtro?: (q: any) => any): Promise<Map<string, string>> {
  const achados = new Map<string, string>();
  for (let i = 0; i < ids.length; i += 300) {
    let q = sb.from('ca_parcelas').select('id, natureza').in('id', ids.slice(i, i + 300));
    if (filtro) q = filtro(q);
    const { data, error } = await q;
    if (error) throw new Error('leitura das parcelas falhou: ' + error.message);
    for (const r of data ?? []) achados.set(r.id, r.natureza);
  }
  return achados;
}

async function parcelasComBaixas(ids: string[]): Promise<Set<string>> {
  const achadas = new Set<string>();
  for (let i = 0; i < ids.length; i += 300) {
    const { data, error } = await sb.from('ca_baixas').select('parcela_id').in('parcela_id', ids.slice(i, i + 300));
    if (error) throw new Error('leitura das baixas falhou: ' + error.message);
    for (const r of data ?? []) achadas.add(r.parcela_id);
  }
  return achadas;
}

// Todas as parcelas com baixas no espelho, a de leitura mais antiga primeiro (as baixas de uma parcela são
// regravadas juntas, então a mais antiga delas diz quando a parcela foi lida pela última vez).
async function parcelasComBaixasPorIdade(): Promise<string[]> {
  const vistas = new Set<string>();
  const ordem: string[] = [];
  for (let de = 0; ; de += 1000) {
    const { data, error } = await sb.from('ca_baixas').select('parcela_id')
      .order('sincronizado_em').order('id').range(de, de + 999);
    if (error) throw new Error('leitura das baixas falhou: ' + error.message);
    for (const r of data ?? []) if (!vistas.has(r.parcela_id)) { vistas.add(r.parcela_id); ordem.push(r.parcela_id); }
    if (!data || data.length < 1000) break;
  }
  return ordem;
}

async function parciaisDoEspelho(): Promise<string[]> {
  const ids: string[] = [];
  for (let de = 0; ; de += 1000) {
    const { data, error } = await sb.from('ca_parcelas').select('id').gt('pago', 0.004).gt('nao_pago', 0.004)
      .order('id').range(de, de + 999);
    if (error) throw new Error('leitura das parciais falhou: ' + error.message);
    for (const r of data ?? []) ids.push(r.id);
    if (!data || data.length < 1000) break;
  }
  return ids;
}

async function sincronizarBaixas(token: string, candidatas: string[], prazo: number) {
  const natureza = await idsNoEspelho(candidatas);
  const todas = candidatas.filter((id) => natureza.has(id));
  const conferir = todas.slice(0, BAIXAS_MAX);
  let lidas = 0, parcelas = 0, baixas = 0, apagadas = 0, falhas = 0, sumidas = 0, parouNoPrazo = false;
  for (let i = 0; i < conferir.length; i += 4) {
    if (Date.now() > prazo) { parouNoPrazo = true; break; }
    const lote = conferir.slice(i, i + 4);
    const res = await Promise.allSettled(lote.map((id) => caGetParcela(token, id)));
    lidas += lote.length;
    const lidasOk: string[] = [];
    const linhasPorId = new Map<string, ReturnType<typeof mapBaixa>>();
    lote.forEach((id, j) => {
      const r = res[j];
      if (r.status === 'rejected') {
        falhas++;
        console.warn('ca-sync baixas', id, String((r as PromiseRejectedResult).reason?.message ?? r));
        return;
      }
      if (r.value === null) { sumidas++; return; }
      lidasOk.push(id);
      (Array.isArray(r.value?.baixas) ? r.value.baixas : [])
        .filter((b: any) => b?.id && /^\d{4}-\d{2}-\d{2}/.test(String(b.data_pagamento ?? '')))
        .forEach((b: any) => linhasPorId.set(b.id, mapBaixa(b, id, natureza.get(id)!)));
    });
    if (!lidasOk.length) continue;
    // as baixas que o Conta Azul não tem mais (estornadas ou apagadas) saem do espelho
    const { data: antes, error: eAntes } = await sb.from('ca_baixas').select('id').in('parcela_id', lidasOk);
    if (eAntes) throw new Error('leitura das baixas falhou: ' + eAntes.message);
    const linhas = [...linhasPorId.values()];
    const sairam = (antes ?? []).map((x: { id: string }) => x.id).filter((x: string) => !linhasPorId.has(x));
    for (let k = 0; k < linhas.length; k += 500) {
      const { error } = await sb.from('ca_baixas').upsert(linhas.slice(k, k + 500));
      if (error) throw new Error('gravar baixas falhou: ' + error.message);
    }
    for (let k = 0; k < sairam.length; k += 200) {
      const { error } = await sb.from('ca_baixas').delete().in('id', sairam.slice(k, k + 200));
      if (error) throw new Error('apagar baixas falhou: ' + error.message);
    }
    parcelas += lidasOk.length; baixas += linhas.length; apagadas += sairam.length;
  }
  return {
    candidatas: todas.length, lidas, sobrou_pra_proxima: todas.length > lidas, parou_no_prazo: parouNoPrazo,
    parcelas, baixas, apagadas, falhas, sumidas
  };
}

// As janelas de vencimento em que alguma parcela foi paga no período (v8). A passada de pagamentos precisaria de um
// pedido por janela larga (13) pra cada mês e cada dia; esta sonda faz um pedido por janela, com a página mínima, e a
// passada lê mês a mês e dia a dia só as janelas que têm pagamento (quase sempre, o ano passado, este e o que vem).
// O período de pagamento também não passa de 365 dias por pedido: vai um ano do calendário de cada vez.
type JanelasPagas = Record<'receita' | 'despesa', Janela[]>;

async function janelasComPagamento(token: string, pagDe: string, pagAte: string): Promise<JanelasPagas> {
  const pedidos: { natureza: 'receita' | 'despesa'; janela: Janela; pag: Janela }[] = [];
  for (const natureza of ['receita', 'despesa'] as const) {
    for (const janela of JANELAS_LARGAS) for (const pag of janelasPorAno(pagDe, pagAte)) pedidos.push({ natureza, janela, pag });
  }
  const tem = await emParalelo(pedidos, async ({ natureza, janela, pag }) => {
    const res = await caGet(token, PATHS[natureza], {
      pagina: '1', tamanho_pagina: '10',
      data_vencimento_de: janela.de, data_vencimento_ate: janela.ate,
      data_pagamento_de: pag.de, data_pagamento_ate: pag.ate
    });
    return (res.itens ?? []).length > 0 || Number(res.itens_totais ?? 0) > 0;
  });
  const com: JanelasPagas = { receita: [], despesa: [] };
  pedidos.forEach((p, i) => { if (tem[i] && !com[p.natureza].includes(p.janela)) com[p.natureza].push(p.janela); });
  return com;
}

// Os ids das parcelas pagas no período, nas janelas de vencimento dadas (uma janela por pedido, com as suas páginas).
async function idsPagosNoPeriodo(
  token: string, natureza: 'receita' | 'despesa', janelas: Janela[], pagDe: string, pagAte: string, rotulo: string
): Promise<string[]> {
  const porJanela = await emParalelo(janelas, async (j) => {
    const ids: string[] = [];
    let pagina = 1;
    while (true) {
      const res = await caGet(token, PATHS[natureza], {
        pagina: String(pagina), tamanho_pagina: String(PAGE),
        data_vencimento_de: j.de, data_vencimento_ate: j.ate,
        data_pagamento_de: pagDe, data_pagamento_ate: pagAte
      });
      const itens = res.itens ?? [];
      itens.forEach((it: any) => ids.push(it.id));
      if (itens.length < PAGE) break;
      pagina++;
      if (pagina > 100) throw new Error(`${rotulo} estourou 100 páginas`);
    }
    return ids;
  });
  return [...new Set(porJanela.flat())];
}

// Passada mensal de pagamentos: zera a marca do mês e remarca com quem a API diz que foi pago nele.
// Devolve os ids pagos no mês (v7: quem aparece em mais de um mês teve mais de um pagamento → baixas) e, com os
// meses da rodada, os que já estavam marcados num mês de fora dela (pagos também naquele mês → baixas).
// v8: lê só as janelas de vencimento que a sonda da rodada achou com pagamento (janelasComPagamento).
async function marcarPagamentosDoMes(
  token: string, natureza: 'receita' | 'despesa', mes: Date, janelas: Janela[], mesesDaRodada?: Set<string>
): Promise<{ ids: string[]; deOutroMes: string[] }> {
  const { ini, fim, ancora } = mesStr(mes);
  const ids = await idsPagosNoPeriodo(token, natureza, janelas, ini, fim, 'Passada de pagamentos');
  // só uma pista pras baixas: se a leitura falhar, a marcação do mês segue igual
  const deOutroMes: string[] = [];
  if (mesesDaRodada) {
    for (let i = 0; i < ids.length; i += 300) {
      const { data, error } = await sb.from('ca_parcelas').select('id, mes_pagamento')
        .in('id', ids.slice(i, i + 300)).not('mes_pagamento', 'is', null);
      if (error) break;
      for (const r of data ?? []) if (!mesesDaRodada.has(String(r.mes_pagamento).slice(0, 10))) deOutroMes.push(r.id);
    }
  }
  const { error: eZera } = await sb.from('ca_parcelas').update({ mes_pagamento: null })
    .eq('natureza', natureza).eq('mes_pagamento', ancora);
  if (eZera) throw new Error('Zerar mes_pagamento falhou: ' + eZera.message);
  for (let i = 0; i < ids.length; i += 300) {
    const { error } = await sb.from('ca_parcelas').update({ mes_pagamento: ancora }).in('id', ids.slice(i, i + 300));
    if (error) throw new Error('Marcar mes_pagamento falhou: ' + error.message);
  }
  return { ids, deOutroMes };
}

// Passada DIÁRIA de pagamentos — a API filtra por data_pagamento mas não devolve
// o campo, então perguntamos dia a dia (v8: e janela a janela de vencimento, só nas que têm pagamento no período).
// Janela [deIso, ateIso] (inclusive): COLETA tudo primeiro (nenhuma escrita antes
// de a API responder por inteiro — a mesma ordem segura da passada mensal), e só
// então zera a janela e remarca; falha de API no meio não deixa a janela vazia.
async function marcarDiasDePagamento(token: string, deIso: string, ateIso: string): Promise<number> {
  const janelas = await janelasComPagamento(token, deIso, ateIso);
  const pedidos: { dia: string; natureza: 'receita' | 'despesa'; janela: Janela }[] = [];
  const dias: string[] = [];
  const d = new Date(deIso + 'T00:00:00Z');
  const ate = new Date(ateIso + 'T00:00:00Z');
  while (d <= ate) {
    const dia = d.toISOString().slice(0, 10);
    dias.push(dia);
    for (const natureza of ['receita', 'despesa'] as const) {
      for (const janela of janelas[natureza]) pedidos.push({ dia, natureza, janela });
    }
    d.setUTCDate(d.getUTCDate() + 1);
  }
  const lidos = await emParalelo(pedidos, (p) =>
    idsPagosNoPeriodo(token, p.natureza, [p.janela], p.dia, p.dia, 'Passada diária de pagamentos'));
  // um lote por dia, na ordem dos dias: a parcela paga em dois dias do período fica com o último, como antes
  const porDia = new Map<string, Set<string>>(dias.map((dia) => [dia, new Set<string>()]));
  pedidos.forEach((p, i) => lidos[i].forEach((id) => porDia.get(p.dia)!.add(id)));
  const lotes = dias.map((dia) => ({ dia, ids: [...porDia.get(dia)!] }));
  for (const natureza of ['receita', 'despesa'] as const) {
    const { error } = await sb.from('ca_parcelas').update({ data_pagamento: null })
      .eq('natureza', natureza).gte('data_pagamento', deIso).lte('data_pagamento', ateIso);
    if (error) throw new Error('Zerar data_pagamento falhou: ' + error.message);
  }
  let marcados = 0;
  for (const { dia, ids } of lotes) {
    for (let i = 0; i < ids.length; i += 300) {
      const { error } = await sb.from('ca_parcelas').update({ data_pagamento: dia }).in('id', ids.slice(i, i + 300));
      if (error) throw new Error('Marcar data_pagamento falhou: ' + error.message);
    }
    marcados += ids.length;
  }
  return marcados;
}

function mesesEntre(deIso: string, ateIso: string): Date[] {
  const out: Date[] = [];
  const de = new Date(deIso + 'T00:00:00Z'), ate = new Date(ateIso + 'T00:00:00Z');
  const d = new Date(Date.UTC(de.getUTCFullYear(), de.getUTCMonth(), 1));
  const limite = new Date();
  while (d <= ate && d <= limite) { out.push(new Date(d)); d.setUTCMonth(d.getUTCMonth() + 1); }
  return out;
}

async function sincronizarCategorias(token: string): Promise<number> {
  let pagina = 1, gravadas = 0;
  while (true) {
    let res: any;
    try {
      res = await caGet(token, '/v1/categorias', { pagina: String(pagina), tamanho_pagina: '200' });
    } catch (_e) {
      if (pagina === 1) { res = await caGet(token, '/v1/categorias', {}); } else throw _e;
    }
    const itens = Array.isArray(res) ? res : (res.itens ?? []);
    if (itens.length) {
      const lote = itens.map((c: any) => ({
        id: c.id,
        nome: c.nome ?? '(sem nome)',
        tipo: c.tipo ?? c.tipo_categoria ?? null,
        id_pai: c.id_pai ?? c.categoria_pai_id ?? null,
        ativo: c.ativo ?? true,
        dados: c,
        sincronizado_em: new Date().toISOString()
      }));
      const { error } = await sb.from('ca_categorias').upsert(lote);
      if (error) throw new Error('Upsert categorias falhou: ' + error.message);
      gravadas += itens.length;
    }
    if (Array.isArray(res) || itens.length < 200) break;
    pagina++;
    if (pagina > 50) break;
  }
  return gravadas;
}

export function criarServidor(cliente: any): (req: Request) => Promise<Response> {
  sb = cliente;
  return atender;
}

async function atender(req: Request): Promise<Response> {
  // Tranca (31/08/2026): só quem apresenta a chave de sincronização passa — os agendadores do banco a enviam no cabeçalho x-sync-key
  const { data: cfgKey } = await sb.from('configuracoes_escritorio').select('valor').eq('chave', 'ca_sync_key').single();
  const chaveRecebida = req.headers.get('x-sync-key') || '';
  if (!cfgKey?.valor || chaveRecebida !== cfgKey.valor) return json(401, { ok: false, motivo: 'não autorizado' });

  let body: any = {};
  try { body = await req.json(); } catch (_e) { /* corpo vazio = incremental */ }
  const modo: string = body.modo === 'backfill' ? 'backfill' : body.modo === 'backfill_dias' ? 'backfill_dias' : 'incremental';

  const { data: aberto } = await sb.from('ca_sync_log').select('id, iniciado_em').is('concluido_em', null)
    .gte('iniciado_em', new Date(Date.now() - 3 * 60 * 1000).toISOString()).limit(1);
  if (aberto && aberto.length) return json(409, { ok: false, motivo: 'sync em andamento' });
  if (modo === 'incremental') {
    const { data: ultimo } = await sb.from('ca_sync_log').select('concluido_em').eq('sucesso', true)
      .order('concluido_em', { ascending: false }).limit(1);
    if (ultimo?.[0]?.concluido_em && Date.now() - new Date(ultimo[0].concluido_em).getTime() < 2 * 60 * 1000) {
      return json(429, { ok: false, motivo: 'cooldown — último sync há menos de 2 min' });
    }
  }

  const { data: log, error: logErr } = await sb.from('ca_sync_log').insert({ tipo: modo }).select('id').single();
  if (logErr) return json(500, { ok: false, erro: 'log: ' + logErr.message });
  const logId = log.id;
  const t0 = Date.now();
  pedidosCA = 0;

  try {
    const token = await tokenValido();

    // backfill_dias: só a passada diária de pagamentos, numa janela limitada —
    // preenche data_pagamento do histórico em fatias (Claude web roda mês a mês).
    if (modo === 'backfill_dias') {
      const de = String(body.dias_de || '');
      const ate = String(body.dias_ate || '');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(de) || !/^\d{4}-\d{2}-\d{2}$/.test(ate) || de > ate) {
        throw new Error('backfill_dias exige dias_de e dias_ate (YYYY-MM-DD, de <= ate)');
      }
      const nDias = Math.round((new Date(ate + 'T00:00:00Z').getTime() - new Date(de + 'T00:00:00Z').getTime()) / 86400000) + 1;
      // 31 dias por chamada: mantém a execução dentro dos 3 minutos da tranca
      // anti-concorrência (o cron incremental de 10 em 10 min não entra junto).
      if (nDias > 31) throw new Error('backfill_dias limitado a 31 dias por chamada — fatie por mês');
      const pagamentosDia = await marcarDiasDePagamento(token, de, ate);
      await sb.from('ca_sync_log').update({
        concluido_em: new Date().toISOString(),
        janela_de: new Date(de + 'T00:00:00-03:00').toISOString(),
        janela_ate: new Date(ate + 'T23:59:59-03:00').toISOString(),
        parcelas_upsert: 0,
        categorias_upsert: 0,
        sucesso: true
      }).eq('id', logId);
      return json(200, { ok: true, modo, dias: nDias, pagamentosDia, pedidos_ca: pedidosCA, ms: Date.now() - t0 });
    }

    const extra: Record<string, string> = {};
    let janelaDe: string | null = null, janelaAte: string | null = null;
    let mesesPagamento: Date[] = [];

    if (modo === 'backfill') {
      extra.data_vencimento_de = String(body.venc_de ?? '2025-01-01');
      extra.data_vencimento_ate = String(body.venc_ate ?? '2036-12-31');
      janelasPorAno(extra.data_vencimento_de, extra.data_vencimento_ate); // as datas do pedido são conferidas antes de qualquer leitura
      janelaDe = extra.data_vencimento_de; janelaAte = extra.data_vencimento_ate;
      mesesPagamento = mesesEntre(extra.data_vencimento_de, extra.data_vencimento_ate);
    } else {
      const { data: base } = await sb.from('ca_sync_log').select('iniciado_em').eq('sucesso', true)
        .order('iniciado_em', { ascending: false }).limit(1);
      const desde = base?.[0]?.iniciado_em ? new Date(new Date(base[0].iniciado_em).getTime() - 15 * 60 * 1000) : new Date(Date.now() - 24 * 3600 * 1000);
      extra.data_vencimento_de = VENC_LARGA_DE;
      extra.data_vencimento_ate = VENC_LARGA_ATE;
      extra.data_alteracao_de = spIso(desde);
      extra.data_alteracao_ate = spIso(new Date());
      janelaDe = extra.data_alteracao_de; janelaAte = extra.data_alteracao_ate;
      const agora = new Date();
      const anterior = new Date(Date.UTC(agora.getUTCFullYear(), agora.getUTCMonth() - 1, 1));
      mesesPagamento = [anterior, agora];
    }

    const inicioPassada = new Date().toISOString();
    const vistas: string[] = [];
    const receitas = await varrer(token, 'receita', extra, vistas);
    const despesas = await varrer(token, 'despesa', extra, vistas);

    let pagamentosMarcados = 0;
    const mesesPorParcela = new Map<string, Set<string>>();
    const mesesDaRodada = new Set(mesesPagamento.map((m) => mesStr(m).ancora));
    const deOutroMes = new Set<string>();
    // v8: em quais janelas de vencimento há pagamento nos meses da rodada (do primeiro dia do primeiro mês ao último do último)
    const janelasPagas: JanelasPagas = mesesPagamento.length
      ? await janelasComPagamento(token, mesStr(mesesPagamento[0]).ini, mesStr(mesesPagamento[mesesPagamento.length - 1]).fim)
      : { receita: [], despesa: [] };
    for (const mes of mesesPagamento) {
      for (const natureza of ['receita', 'despesa'] as const) {
        const marcados = await marcarPagamentosDoMes(token, natureza, mes, janelasPagas[natureza], mesesDaRodada);
        pagamentosMarcados += marcados.ids.length;
        marcados.deOutroMes.forEach((id) => deOutroMes.add(id));
        const ancora = mesStr(mes).ancora;
        for (const id of marcados.ids) {
          let meses = mesesPorParcela.get(id);
          if (!meses) mesesPorParcela.set(id, meses = new Set());
          meses.add(ancora);
        }
      }
    }

    // As baixas (v7): as pagas em mais de um mês nas passadas desta rodada (ou já marcadas num mês de fora dela),
    // as parciais e as que já têm baixas. No backfill, todas (é a conferência da semana): as que ainda não têm
    // baixas primeiro, depois as de leitura mais antiga. No incremental, de 10 em 10 minutos, só o que pode ter
    // mudado: as alteradas na janela que são parciais, já têm baixas ou foram pagas em mais de um mês, e as pagas em
    // mais de um mês que ainda não têm baixas no espelho. Falha aqui não derruba a rodada.
    // Calibração (Claude web, 02/09/2026): a passada diária roda UMA vez por hora
    // (na rodada do cron que cai no minuto < 10), não a cada 10 min — mesma janela
    // de DIAS_REALIZADO dias, custo de API ~480 chamadas/dia em vez de ~2.880.
    const rodaDiario = new Date().getUTCMinutes() < 10;
    let baixas: Record<string, unknown> | null = null;
    try {
      const multiMes = [...new Set([
        ...[...mesesPorParcela].filter(([, meses]) => meses.size > 1).map(([id]) => id),
        ...deOutroMes
      ])];
      let candidatas: string[];
      if (modo === 'backfill') {
        const parciais = await parciaisDoEspelho();
        const comBaixas = await parcelasComBaixasPorIdade();
        const tem = new Set(comBaixas);
        candidatas = [...new Set([
          ...multiMes.filter((id) => !tem.has(id)),
          ...parciais.filter((id) => !tem.has(id)),
          ...comBaixas
        ])];
      } else {
        const alteradas = [...new Set(vistas)];
        const multiSet = new Set(multiMes);
        const parciais = await idsNoEspelho(alteradas, (q) => q.gt('pago', 0.004).gt('nao_pago', 0.004));
        const jaTem = await parcelasComBaixas([...new Set([...alteradas, ...multiMes])]);
        // as parciais que ainda não têm os pagamentos lidos (a rodada que parou no prazo, uma leitura que falhou): a cada
        // rodada, até ler — sem isso, só no domingo (e o vigia avisa: relatorio_pagamentos_nao_lidos)
        const todasParciais = await parciaisDoEspelho();
        const parciaisLidas = await parcelasComBaixas(todasParciais);
        candidatas = [...new Set([
          ...multiMes.filter((id) => !jaTem.has(id)),
          ...todasParciais.filter((id) => !parciaisLidas.has(id)),
          ...alteradas.filter((id) => parciais.has(id) || jaTem.has(id) || multiSet.has(id))
        ])];
      }
      const prazo = t0 + (modo === 'backfill' ? PRAZO_BAIXAS_BACKFILL
        : rodaDiario ? PRAZO_BAIXAS_COM_DIARIA : PRAZO_BAIXAS_INCREMENTAL);
      baixas = candidatas.length
        ? { pagas_em_mais_de_um_mes: multiMes.length, ...(await sincronizarBaixas(token, candidatas, prazo)) }
        : { candidatas: 0 };
    } catch (eB) {
      baixas = { erro: eB instanceof Error ? eB.message : String(eB) };
    }
    if (baixas && (modo === 'backfill' || Number(baixas.candidatas ?? 0) > 0 || baixas.erro)) {
      console.info('ca-sync baixas', modo, JSON.stringify(baixas));
    }

    // Realizado diário: SÓ no incremental, remarcando os últimos DIAS_REALIZADO
    // dias (datas no fuso de SP, como o resto do arquivo). O modo backfill mensal
    // NÃO roda esta passada — histórico de data_pagamento é papel do backfill_dias.
    let pagamentosDia = 0;
    if (modo === 'incremental' && rodaDiario) {
      const hojeSp = spIso(new Date()).slice(0, 10);
      const deSp = new Date(new Date(hojeSp + 'T00:00:00Z').getTime() - (DIAS_REALIZADO - 1) * 86400000).toISOString().slice(0, 10);
      pagamentosDia = await marcarDiasDePagamento(token, deSp, hojeSp);
      // Reconciliação grão dia × grão mês: se a passada mensal desmarcou o mês de
      // um pagamento antigo (estorno/mudança fora da janela diária), o dia órfão
      // não pode sobreviver contradizendo o mês.
      for (const natureza of ['receita', 'despesa'] as const) {
        const { error } = await sb.from('ca_parcelas').update({ data_pagamento: null })
          .eq('natureza', natureza).is('mes_pagamento', null).not('data_pagamento', 'is', null);
        if (error) throw new Error('Reconciliar data_pagamento falhou: ' + error.message);
      }
    }

    const categorias = modo === 'backfill' || Math.random() < 0.1 ? await sincronizarCategorias(token) : 0;

    // Limpeza das parcelas sumidas (v6): a janela inteira nas passadas completas e, no incremental, a dos relatórios do
    // mês (v9). Falha aqui não derruba a passada (o espelho já foi atualizado) — fica anotada no log e no retorno.
    let limpeza: Record<string, unknown> | null = null;
    if (modo === 'backfill' && janelaDe && janelaAte) {
      try {
        limpeza = await limparSumidas(token, janelaDe, janelaAte, inicioPassada, body.simular === true);
      } catch (eL) {
        limpeza = { erro: eL instanceof Error ? eL.message : String(eL) };
      }
      console.info('ca-sync limpeza', janelaDe, janelaAte, JSON.stringify(limpeza));
    } else if (modo === 'incremental' && Date.now() - t0 < PRAZO_LIMPEZA_RECENTE) {
      try {
        limpeza = await limparRecentes(token, spIso(new Date()).slice(0, 10), inicioPassada);
      } catch (eL) {
        limpeza = { erro: eL instanceof Error ? eL.message : String(eL) };
      }
      if (limpeza.erro || Number(limpeza.candidatas ?? 0) > 0) console.info('ca-sync limpeza recente', JSON.stringify(limpeza));
    }

    await sb.from('ca_sync_log').update({
      concluido_em: new Date().toISOString(),
      janela_de: janelaDe ? new Date(janelaDe + (janelaDe.length === 10 ? 'T00:00:00-03:00' : '-03:00')).toISOString() : null,
      janela_ate: janelaAte ? new Date(janelaAte + (janelaAte.length === 10 ? 'T23:59:59-03:00' : '-03:00')).toISOString() : null,
      parcelas_upsert: receitas + despesas,
      categorias_upsert: categorias,
      sucesso: true,
      ...(limpeza?.erro || baixas?.erro
        ? { erro: [limpeza?.erro ? 'limpeza: ' + String(limpeza.erro) : '', baixas?.erro ? 'baixas: ' + String(baixas.erro) : ''].filter(Boolean).join(' · ') }
        : {})
    }).eq('id', logId);

    const anos = (js: Janela[]) => js.map((j) => j.de.slice(0, 4));
    return json(200, {
      ok: true, modo, receitas, despesas, pagamentosMarcados, pagamentosDia, baixas, categorias, limpeza,
      janelas_pagas: { receita: anos(janelasPagas.receita), despesa: anos(janelasPagas.despesa) },
      pedidos_ca: pedidosCA, ms: Date.now() - t0
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    await sb.from('ca_sync_log').update({ concluido_em: new Date().toISOString(), sucesso: false, erro: msg }).eq('id', logId);
    return json(500, { ok: false, modo, erro: msg, pedidos_ca: pedidosCA, ms: Date.now() - t0 });
  }
}
