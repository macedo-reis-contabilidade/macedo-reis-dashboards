// ============================================================
// MACEDO & REIS — Edge Function ponte: a porta de entrada dos pacotes da ponte do PC do escritório (23/10/2026)
// verify_jwt = true (regra 10): a ponte manda a chave anônima no Authorization e a chave da ponte no cabeçalho x-chave.
// A chave da ponte nasce no PC da ponte e nunca sai de lá: o sistema guarda só a impressão digital dela (SHA-256, em
// configuracoes_escritorio.ponte_chave_sha256, que só o servidor lê). Vazia = a ponte ainda não foi instalada: 503.
// Corpo:
//   { versao: 1, ping: true }                                 → 200, sem gravar (o "conferir" da ponte)
//   { versao: 1, tipo: 'receita', pedir: 'empresas' }        → os clientes de hoje da carteira que a ponte consulta
//   { versao: 1, tipo: 'receita', rodada, empresas, faltou } → o pacote da Receita, gravado pelo banco (receita_gravar);
//                                                              do ambiente de demonstração, nada é gravado; o bloco de
//                                                              uma empresa fora do contrato fica de fora sozinho e volta
//                                                              em `recusadas` (a rodada não trava por causa dele); com a
//                                                              lista `vias` (19/11/2026, a ponte 0.4.4), de quem é a
//                                                              procuração de cada empresa: a do CNPJ do escritório ou a
//                                                              do CPF do procurador
//   { versao: 1, tipo: 'receita', relatorio: 'situacao_fiscal', documento, emitido_em, ambiente, pdf }
//                                                            → o PDF do relatório de situação fiscal de uma empresa, na
//                                                              pasta dela no Drive (FISCAL › SITUAÇÃO FISCAL), e o link
//                                                              em receita_empresas, que a ficha mostra (09/11/2026,
//                                                              relatorio.js e drive.js); com teste: true, só diz o que
//                                                              faria, sem criar nem gravar nada
//   o pacote do Domínio (sem tipo: rodada, empresas, mensal, faltou)
//                                                            → gravado pelo banco (dominio_gravar), já conferido
//                                                              (dominio.js); a linha de um mês fora do contrato fica
//                                                              de fora sozinha e volta em `recusadas` (02/11/2026);
//                                                              versão 1, ou 2 com o faturamento, as compras e a
//                                                              folha em reais (05/11/2026), ou 3 com o andamento das
//                                                              contabilidades (também 05/11/2026: os lançamentos por
//                                                              origem, os cruzamentos, os saldos, a foto do dia e o
//                                                              encerramento), ou 4 com a jornada dos funcionários
//                                                              (09/11/2026), ou 5 com o que o Comparativo tributário
//                                                              apura pelas notas e pela contabilidade (11/11/2026: as
//                                                              vendas pelo CFOP, o ICMS, o ISS, o PIS/Cofins, a
//                                                              presunção e o resultado), ou 6 com os prazos do DP
//                                                              (10/12/2026: as férias, a experiência, o afastamento
//                                                              e o eSocial, fotos do dia que o vigia do DP lê)
//   { versao: 1, tipo: 'notas', pedir: 'autorizadas' }       → as empresas cujo cliente autorizou mandar as notas de
//                                                              entrada (compartilhamentos), pelo código do Domínio
//   { versao: 1, tipo: 'notas', rodada, empresa, notas }     → as notas de uma empresa, conferidas (notas.js) e mandadas
//                                                              ao destino de cada autorização ativa, só as de entrada a
//                                                              partir da data dela; nada das notas fica no sistema, só o
//                                                              registro do envio (compartilhamentos_envios) (03/11/2026)
//   { versao: 1, tipo: 'entradas', pedir: 'empresas' }       → os códigos do Domínio das empresas da SEDIF/DeSTDA e a
//                                                              janela das datas de entrada a ler (26/11/2026)
//   { versao: 1, tipo: 'entradas', rodada, empresas }        → a chave e a data de entrada de cada NF-e de compra de fora
//                                                              do RS dessas empresas, conferidas (entradas.js) e gravadas
//                                                              nas notas que já estão na base (nf_gravar_entradas): a
//                                                              Conferência SEDIF/DeSTDA põe a nota no mês da entrada,
//                                                              como a Domínio; e a lista inteira, guardada
//                                                              (nf_entradas_dominio_gravar): a Conferência mostra as que
//                                                              a Domínio tem e não estão na base
//   { versao: 1, tipo: 'sedif', rodada, empresa: { codigo }, notas: [{ chave, entrada, doc, itens }] }
//                                                            → as notas de entrada de uma empresa da SEDIF/DeSTDA, lidas
//                                                              do XML que a Domínio guarda (26/11/2026, sedif.js):
//                                                              conferidas e gravadas como a importação dos XMLs grava
//                                                              (nf_gravar_notas_entrada: a nova com os itens e a data de
//                                                              entrada; a que já estava ganha a data e os itens do XML)
//   { versao: 1, tipo: 'nfse', pedir: 'empresas' }          → as empresas da busca das NFS-e tomadas no Ambiente Nacional
//                                                              (as de hoje na carteira, PJ, do Simples, do Presumido ou
//                                                              do Real), com a procuração da Receita de cada uma, e a
//                                                              competência mais antiga que vai pro sistema (08/12/2026)
//   { versao: 1, tipo: 'nfse', rodada, empresas: [{ cliente_id, cobertura, notas, eventos, prestadas?, eventos_prestadas? }] }
//                                                            → a cobertura da busca de cada empresa e as NFS-e tomadas
//                                                              dela, lidas do XML do ADN como o importador lê (nfse.js),
//                                                              com a competência e as retenções, e os cancelamentos:
//                                                              gravadas como a importação grava (nf_gravar_nfse_tomadas);
//                                                              desde 09/12/2026, também as que ela EMITIU, com os
//                                                              cancelamentos delas (nf_gravar_nfse_prestadas, o tipo
//                                                              saida); a nota cancelada cujo XML já está no Drive vai
//                                                              pra CANCELADAS (09/12/2026)
//   { versao: 1, tipo: 'nfse', xml: 'arquivar', cliente_id, arquivos: [{ chave, xml }] }
//                                                            → os XML de uma empresa na pasta dela no Drive (FISCAL ›
//                                                              NFS-E TOMADAS, ou NFS-E PRESTADAS, › o mês da emissão;
//                                                              a cancelada em CANCELADAS), e onde cada um ficou em
//                                                              nf_documentos.xml_drive, que a tela mostra (09/12/2026)
//   { versao: 1, tipo: 'dominio', pedido: 'olhar' | 'pegar' | 'fim', … }
//                                                            → o pedido de leitura do Domínio fora da hora (30/11/2026, o
//                                                              botão "Ler o Domínio agora"): a ponte do PC olha de 5 em 5
//                                                              minutos, pega o pedido e diz o fim da leitura (pedido.js;
//                                                              no banco, dominio_pedido_pegar e dominio_pedido_fim)
//   { versao: 1, tipo: 'contabil', pedir: 'meses', ate? }    → as empresas do Controle das contabilidades de hoje na
//                                                              carteira, pelo código do Domínio, com o grupo (o banco na
//                                                              contabilidade) e os meses abertos até `ate` (sem ele, dois
//                                                              meses atrás): o PC monta os arquivos de importação no jeito
//                                                              do teste do fechamento (07/12/2026, contabil.js); só lê
//   { versao: 1, tipo: 'contabil', pedir: 'honorarios', ate? }
//                                                            → as mesmas empresas, com o que cada uma pagou ao escritório
//                                                              pelo Conta Azul (as parcelas e os pagamentos, sem nome,
//                                                              documento nem descrição): o PC lança a provisão e o
//                                                              pagamento dos honorários no dia e no valor de verdade
//                                                              (07/12/2026, honorarios.js); só lê
//   { versao: 1, tipo: 'parcelamentos', pedir: 'empresas' } → o mês e as empresas da guia de parcelamento do Simples e
//                                                              do MEI (o vínculo ativo da obrigação, de hoje na carteira,
//                                                              com a tarefa do mês aberta ou sem tarefa), [{ documento,
//                                                              familia }] (19/12/2026, parcelas.js)
//   { versao: 1, tipo: 'parcelamentos', documento, familia, mes, ambiente, guias: [{ modalidade, parcela, valor, pdf }],
//     avisos: [{ tipo, modalidade?, parcelas? }] }        → a guia do mês de cada parcelamento de uma empresa, emitida
//                                                              pela ponte da Receita: o PDF na pasta dela no Drive
//                                                              (FISCAL › PARCELAMENTOS), o registro em guias_arquivadas
//                                                              (a lista da tela Obrigações fiscais) e, no andamento da
//                                                              tarefa do mês, o link e o que a Receita avisou; com teste:
//                                                              true, só diz o que faria (19/12/2026)
//   { versao: 1, tipo: 'catalogo', pedir: 'empresas' }      → as empresas da conferência do catálogo da Domínio com a
//                                                              escrita, pelo código, e os meses fechados a ler de cada
//                                                              uma (28/12/2026, catalogo.js)
//   { versao: 1, tipo: 'catalogo', rodada, empresas: [{ codigo, meses: [{ competencia, notas, lancadas, a_importar, fora }] }] }
//                                                            → a conta de cada empresa e mês e as notas de venda que o
//                                                              catálogo tem e a escrita não, só com a chave, a emissão e
//                                                              se é venda: gravadas pelo banco (dominio_gravar_catalogo),
//                                                              que tira da lista a que entrou na escrita e deixa a
//                                                              sugestão pra quem cuida do fiscal
// Respostas que a ponte entende (ponte/envio.py): 2xx foi · 4xx recusado (não repete) · 5xx tenta de novo.
// Puro: env, banco, relógio, o envio ao destino e o Google injetados (index.ts monta). Testes: tests/ponte-funcao.test.mjs.
// ============================================================
import { validarPacote, empresasDaCarteira, hojeEmBrasilia, sha256Hex, iguais, LIMITES } from './receita.js';
import { validarPacoteDominio } from './dominio.js';
import { validarPacoteNotas, empresasAutorizadas, autorizacaoAtiva, corpoDoDestino, destinosDaConfig, respostaDoDestino,
  SEM_DESTINO, SEM_AUTORIZACAO, DESTINO_FORA, LIMITES_NOTAS } from './notas.js';
import { validarRelatorio, nomeDoRelatorio, pastaFiscal, pastaSituacao, idDaPasta, linkDoArquivo, PASTA_FISCAL, PASTA_SITUACAO,
  SEM_PASTA, SEM_CADASTRO, SEM_DRIVE, DRIVE_FORA } from './relatorio.js';
import { criarDrive, ErroDrive } from './drive.js';
import { validarPacoteEntradas, janelaDasEntradas, empresasDasEntradas, notasParaGravar, clientesParaVarrer, clientesDasEntradas, LIMITES_ENTRADAS, SEM_SEDIF } from './entradas.js';
import { validarPacoteSedif, notasDaEmpresa, LIMITES_SEDIF } from './sedif.js';
import { validarPedido } from './pedido.js';
import { validarPacoteNfse, empresasDaNfse, notasDasEmpresas, DESDE_NFSE, LIMITES_NFSE, LIMITES_XML, PASTA_CANCELADAS,
  SEM_PASTA_XML, pastaDoTipo, pastaDoMes, pastaCanceladas, mesDoXml, nomeDoXml, validarXmlNfse, xmlDrive } from './nfse.js';
import { ateDoPedido, contabilidadesDaPonte } from './contabil.js';
import { honorariosDaPonte, janelaDosHonorarios, resumoDosHonorarios, ESPELHO_DESDE } from './honorarios.js';
import { validarGuias, empresasDosParcelamentos, familiaDaObrigacao, nomeDaGuia, pastaParcelamentos, competenciaDaGuia,
  textoDaGuia, textoDoAviso, textoSemPasta, mesDe, PASTA_PARCELAMENTOS, AUTOR, SEM_OBRIGACAO, SEM_PASTA_GUIA } from './parcelas.js';
import { validarPacoteCatalogo, catalogoParaGravar, mesesParaLer, LIMITES_CATALOGO } from './catalogo.js';

const CABECALHOS = { 'Content-Type': 'application/json' };
const resposta = (obj, status = 200) => new Response(JSON.stringify(obj), { status, headers: CABECALHOS });

async function empresasParaConsultar(db, agora) {
  const { data: k, error: e1 } = await db.from('carteira_info').select('cliente_id, entrada, saida').not('entrada', 'is', null);
  if (e1) throw e1;
  const ids = [...new Set((k || []).map(x => x.cliente_id).filter(Boolean))];
  const clientes = [];
  for (let i = 0; i < ids.length; i += 100) {
    const { data, error } = await db.from('clientes').select('id, documento, regime_tributario').in('id', ids.slice(i, i + 100));
    if (error) throw error;
    clientes.push(...(data || []));
  }
  return empresasDaCarteira(k, clientes, hojeEmBrasilia(agora()));
}

async function destinosConfigurados(db) {
  const { data: cfg, error } = await db.from('configuracoes_escritorio').select('valor').eq('chave', 'compartilhamentos_destinos').maybeSingle();
  if (error) throw error;
  return destinosDaConfig(cfg && cfg.valor);
}

async function autorizadasHoje(db, hoje) {
  const { data: comp, error: e1 } = await db.from('compartilhamentos').select('cliente_id, destino, escopo, notas_desde, revogado_em').eq('escopo', 'nfe_entrada');
  if (e1) throw e1;
  const ativas = (comp || []).filter(c => autorizacaoAtiva(c, hoje));
  const ids = [...new Set(ativas.map(c => c.cliente_id).filter(Boolean))];
  if (!ids.length) return [];
  const { data: emp, error: e2 } = await db.from('dominio_empresas').select('codigo, cliente_id').in('cliente_id', ids);
  if (e2) throw e2;
  const { data: cli, error: e3 } = await db.from('clientes').select('id, documento').in('id', ids);
  if (e3) throw e3;
  return empresasAutorizadas(ativas, emp, cli, hoje, await destinosConfigurados(db));
}

// as empresas das notas de entrada: as da Conferência SEDIF/DeSTDA (a mesma lista da tela: o vínculo ativo de uma obrigação
// com "destda" no nome e, desde 27/11/2026, as do Simples da carteira de hoje) e, desde 18/12/2026, as do Presumido e do
// Real da carteira de hoje (clientesDasEntradas: o Analisador de notas), pelo código do Domínio: [{ codigo, cliente_id }]
async function empresasDaSedif(db, agora) {
  const { data: ob, error: e1 } = await db.from('obrigacoes_fiscais').select('id, nome').ilike('nome', '%destda%');
  if (e1) throw e1;
  const obrigacoes = (ob || []).filter(o => /destda/i.test(o.nome || '')).map(o => o.id);
  let vinculadas = [];
  if (obrigacoes.length) {
    const { data: vs, error: e2 } = await db.from('cliente_obrigacoes').select('cliente_id').in('obrigacao_id', obrigacoes).eq('ativo', true);
    if (e2) throw e2;
    vinculadas = (vs || []).map(x => x.cliente_id).filter(Boolean);
  }
  // a carteira inteira (umas centenas de linhas): a de hoje, o Simples e o regime geral, a regra separa
  const { data: k, error: e3 } = await db.from('carteira_info').select('cliente_id, entrada, saida');
  if (e3) throw e3;
  const naCarteira = [...new Set((k || []).filter(x => x && x.entrada).map(x => x.cliente_id).filter(Boolean))];
  const clientes = [];
  for (let i = 0; i < naCarteira.length; i += 100) {
    const { data, error } = await db.from('clientes').select('id, regime_tributario, tipo_pessoa').in('id', naCarteira.slice(i, i + 100));
    if (error) throw error;
    clientes.push(...(data || []));
  }
  const ids = clientesDasEntradas(vinculadas, k, clientes, hojeEmBrasilia(agora()));
  const out = [];
  for (let i = 0; i < ids.length; i += 100) {
    const { data, error } = await db.from('dominio_empresas').select('codigo, cliente_id').in('cliente_id', ids.slice(i, i + 100));
    if (error) throw error;
    out.push(...(data || []));
  }
  return out;
}

// a contabilidade em dia (07/12/2026): as empresas do Controle das contabilidades que a contabilidade faz, de hoje na
// carteira, com os meses abertos até `ate` e o grupo; lidas de 25 em 25 empresas (os meses de 25 cabem nas 1.000 linhas)
async function contabilidadesAbertas(db, hoje, ate) {
  const { data: empresas, error: e1 } = await db.from('contabil_empresas').select('cliente_id, inicio, fim, faz').eq('faz', true);
  if (e1) throw e1;
  const ids = [...new Set((empresas || []).map(e => e && e.cliente_id).filter(Boolean))];
  const carteira = [], meses = [], dominio = [], andamentos = [];
  for (let i = 0; i < ids.length; i += 25) {
    const parte = ids.slice(i, i + 25);
    const lidas = await Promise.all([
      db.from('carteira_info').select('cliente_id, entrada, saida').in('cliente_id', parte),
      db.from('contabil_meses').select('cliente_id, competencia, situacao').in('cliente_id', parte),
      db.from('dominio_empresas').select('codigo, cliente_id').in('cliente_id', parte),
      db.from('dominio_andamento').select('cliente_id, banco_contas, extrato_contas, banco_ultimo_geral').in('cliente_id', parte)
    ]);
    for (const r of lidas) if (r.error) throw r.error;
    carteira.push(...(lidas[0].data || []));
    meses.push(...(lidas[1].data || []).filter(m => m && String(m.competencia) <= ate));
    dominio.push(...(lidas[2].data || []));
    andamentos.push(...(lidas[3].data || []));
  }
  return contabilidadesDaPonte({ empresas, meses, carteira, dominio, andamentos, hoje, ate });
}

// lê uma tabela inteira em páginas de 1.000 (o PostgREST corta aí), pela ordem de uma coluna única
async function todasAsLinhas(montar, ordem) {
  const linhas = [];
  for (let de = 0; ; de += 1000) {
    const { data, error } = await montar().order(ordem).range(de, de + 999);
    if (error) throw error;
    linhas.push(...(data || []));
    if (!data || data.length < 1000) return linhas;
  }
}

// os honorários de cada contabilidade (07/12/2026): as mesmas empresas da contabilidade em dia, com as parcelas de receita
// do Conta Azul na janela (pelo vencimento) e os pagamentos de cada uma; a pessoa de cada empresa pelo adicional anual que
// o sistema lançou e, sem ele, pelo nome, contra o cadastro inteiro (honorarios.js). O nome só serve pra ligar: não sai.
async function honorariosDasEmpresas(db, hoje, ate) {
  const { data: empresas, error: e1 } = await db.from('contabil_empresas').select('cliente_id, faz').eq('faz', true);
  if (e1) throw e1;
  const ids = [...new Set((empresas || []).map(e => e && e.cliente_id).filter(Boolean))];
  const carteira = [], dominio = [];
  for (let i = 0; i < ids.length; i += 100) {
    const parte = ids.slice(i, i + 100);
    const lidas = await Promise.all([
      db.from('carteira_info').select('cliente_id, entrada, saida').in('cliente_id', parte),
      db.from('dominio_empresas').select('codigo, cliente_id').in('cliente_id', parte)
    ]);
    for (const r of lidas) if (r.error) throw r.error;
    carteira.push(...(lidas[0].data || []));
    dominio.push(...(lidas[1].data || []));
  }
  const j = janelaDosHonorarios(ate);
  const [cadastro, lancadas, parcelas, baixas, sync] = await Promise.all([
    todasAsLinhas(() => db.from('clientes').select('id, nome_principal, nome_fantasia, documento'), 'id'),
    todasAsLinhas(() => db.from('ca_vendas_lancadas').select('id, cliente_id, ca_cliente_id'), 'id'),
    todasAsLinhas(() => db.from('ca_parcelas')
      .select('id, fornecedor_cliente_id, fornecedor_cliente_nome, categorias, data_competencia, data_vencimento, data_pagamento, status, total, pago, nao_pago')
      .eq('natureza', 'receita').gte('data_vencimento', j.desde).lte('data_vencimento', j.ate), 'id'),
    todasAsLinhas(() => db.from('ca_baixas').select('id, parcela_id, data_pagamento, valor, juros, multa, desconto').eq('natureza', 'receita'), 'id'),
    db.from('ca_sync_log').select('concluido_em').eq('sucesso', true).order('concluido_em', { ascending: false }).limit(1)
  ]);
  if (sync.error) throw sync.error;
  const lista = honorariosDaPonte({ empresas, carteira, dominio, cadastro, lancadas, parcelas, baixas, hoje });
  return {
    vencimentos: { de: j.desde, ate: j.ate }, espelho_desde: ESPELHO_DESDE,
    conta_azul_lido_em: (sync.data && sync.data[0] && sync.data[0].concluido_em) || null,
    resumo: resumoDosHonorarios(lista), empresas: lista
  };
}

// as datas de entrada (26/11/2026): só das empresas da lista, gravadas em partes; o banco grava só nas notas de entrada
// que já estão na base, e só o que mudou (a ponte manda a janela inteira todo dia)
async function gravarEntradas(db, v, hoje, agora) {
  const empresas = await empresasDaSedif(db, agora);
  const g = notasParaGravar(v.pacote, empresas);
  const recusadas = [...v.recusadas, ...g.recusadas];
  const total = { recebidas: 0, achadas: 0, atualizadas: 0 };
  for (let i = 0; i < g.notas.length; i += LIMITES_ENTRADAS.porVez) {
    const { data, error } = await db.rpc('nf_gravar_entradas', { p: { notas: g.notas.slice(i, i + LIMITES_ENTRADAS.porVez) } });
    if (error) throw error;
    for (const k of Object.keys(total)) total[k] += Number((data || {})[k]) || 0;
  }
  const lista = await gravarLista(db, v.pacote.rodada.inicio, g.notas, clientesParaVarrer(v.pacote, empresas, recusadas), janelaDasEntradas(hoje));
  return resposta({ ok: true, gravado: true, empresas: v.pacote.empresas.length, notas: g.notas.length, ...total, ...lista,
    recusadas: recusadas.slice(0, LIMITES_ENTRADAS.recusadas), total_recusadas: recusadas.length });
}

// a lista da Domínio (26/11/2026, o "vai" do Samuel): as notas de fora do RS que ela tem, de cada empresa, pra Conferência
// SEDIF/DeSTDA mostrar as que não estão na base (nf_entradas_dominio). Em partes, com o início da rodada como a marca de
// quando a nota foi vista; depois, das empresas que vieram inteiras, o que a Domínio não listou mais na janela sai da
// lista (saiu_em). O erro aqui não muda as datas, já gravadas: volta em lista_erro, e a rodada seguinte manda tudo de novo
const NUMEROS_LISTA = ['listadas', 'novas', 'mudaram', 'sairam'];
async function gravarLista(db, visto, notas, varrer, janela) {
  const lista = Object.fromEntries(NUMEROS_LISTA.map(k => [k, 0]));
  const somar = data => { for (const k of NUMEROS_LISTA) lista[k] += Number((data || {})[k]) || 0; };
  try {
    for (let i = 0; i < notas.length; i += LIMITES_ENTRADAS.porVez) {
      const { data, error } = await db.rpc('nf_entradas_dominio_gravar', { p: { visto, notas: notas.slice(i, i + LIMITES_ENTRADAS.porVez) } });
      if (error) throw error;
      somar(data);
    }
    if (varrer.length) {
      const { data, error } = await db.rpc('nf_entradas_dominio_gravar', { p: { visto, notas: [], varrer: { clientes: varrer, desde: janela.desde, ate: janela.ate } } });
      if (error) throw error;
      somar(data);
    }
    return { lista };
  } catch (e) {
    console.error('ponte: a lista das notas da Domínio', e);
    return { lista_erro: 'Não gravei a lista das notas da Domínio agora (as datas de entrada foram); vai na próxima rodada.' };
  }
}

// as notas de entrada de uma empresa da SEDIF/DeSTDA (26/11/2026): o código do Domínio tem de ser de uma empresa da lista,
// e cada nota, de entrada dela (o destinatário é o documento do cadastro); o banco grava como a importação dos XMLs grava
const NUMEROS_SEDIF = ['recebidas', 'novas', 'ja_na_base', 'itens', 'itens_completados', 'datas'];
async function gravarNotasSedif(db, v, agora) {
  const { empresa } = v.pacote;
  const ligada = (await empresasDaSedif(db, agora)).find(e => e.codigo === empresa.codigo && e.cliente_id);
  if (!ligada) return resposta({ erro: SEM_SEDIF }, 422);
  const { data: cli, error } = await db.from('clientes').select('id, documento').eq('id', ligada.cliente_id);
  if (error) throw error;
  const g = notasDaEmpresa(v.pacote, cli && cli[0] && cli[0].documento);
  const recusadas = [...v.recusadas, ...g.recusadas];
  const total = Object.fromEntries(NUMEROS_SEDIF.map(k => [k, 0]));
  if (g.notas.length) {
    const { data, error: e2 } = await db.rpc('nf_gravar_notas_entrada', { p: { cliente_id: ligada.cliente_id, notas: g.notas } });
    if (e2) throw e2;
    for (const k of NUMEROS_SEDIF) total[k] = Number((data || {})[k]) || 0;
  }
  return resposta({ ok: true, gravado: true, notas: g.notas.length, ...total,
    recusadas: recusadas.slice(0, LIMITES_SEDIF.recusadas), total_recusadas: recusadas.length });
}

// a conferência do catálogo com a escrita (28/12/2026): a carteira, o cadastro, os códigos do Domínio e, pra decidir o que
// ler, os meses que já foram lidos
async function baseDoCatalogo(db, { comLidos = false } = {}) {
  const { data: carteira, error } = await db.from('carteira_info').select('cliente_id, entrada, saida').not('entrada', 'is', null);
  if (error) throw error;
  const ids = [...new Set((carteira || []).map(x => x.cliente_id).filter(Boolean))];
  const base = { carteira: carteira || [], clientes: [], dominio: [], lidos: [] };
  for (let i = 0; i < ids.length; i += 100) {
    const parte = ids.slice(i, i + 100);
    const lidas = await Promise.all([
      db.from('clientes').select('id, documento, regime_tributario, tipo_pessoa').in('id', parte),
      db.from('dominio_empresas').select('codigo, cliente_id').in('cliente_id', parte),
      ...(comLidos ? [db.from('dominio_catalogo_meses').select('cliente_id, competencia, lido_em, fora').in('cliente_id', parte)
        .order('competencia', { ascending: false }).limit(1000)] : [])
    ]);
    for (const r of lidas) if (r.error) throw r.error;
    base.clientes.push(...(lidas[0].data || []));
    base.dominio.push(...(lidas[1].data || []));
    if (comLidos) base.lidos.push(...(lidas[2].data || []));
  }
  return base;
}

const NUMEROS_CATALOGO = ['empresas', 'meses', 'fora', 'novas', 'sairam'];
async function gravarCatalogo(db, v) {
  const g = catalogoParaGravar(v.pacote, await baseDoCatalogo(db));
  const recusadas = [...v.recusadas, ...g.recusadas];
  const total = Object.fromEntries(NUMEROS_CATALOGO.map(k => [k, 0]));
  if (g.empresas.length) {
    const { data, error } = await db.rpc('dominio_gravar_catalogo', { p: { visto: v.pacote.rodada.inicio, empresas: g.empresas } });
    if (error) throw error;
    for (const k of NUMEROS_CATALOGO) total[k] = Number((data || {})[k]) || 0;
  }
  return resposta({ ok: true, gravado: true, ...total, recusadas: recusadas.slice(0, LIMITES_CATALOGO.recusadas), total_recusadas: recusadas.length });
}

// as empresas da busca das NFS-e tomadas (08/12/2026): a carteira de hoje, o cadastro e a procuração da Receita de cada uma
async function empresasDaBuscaNfse(db, agora) {
  const { data: k, error: e1 } = await db.from('carteira_info').select('cliente_id, entrada, saida').not('entrada', 'is', null);
  if (e1) throw e1;
  const ids = [...new Set((k || []).map(x => x.cliente_id).filter(Boolean))];
  const clientes = [], receita = [];
  for (let i = 0; i < ids.length; i += 100) {
    const parte = ids.slice(i, i + 100);
    const { data, error } = await db.from('clientes').select('id, documento, regime_tributario, tipo_pessoa').in('id', parte);
    if (error) throw error;
    clientes.push(...(data || []));
    const { data: r, error: e2 } = await db.from('receita_empresas').select('cliente_id, autorizacao_via').in('cliente_id', parte);
    if (e2) throw e2;
    receita.push(...(r || []));
  }
  return empresasDaNfse(k, clientes, receita, hojeEmBrasilia(agora()));
}

// as NFS-e tomadas (08/12/2026): só das empresas da lista de hoje, e cada nota tomada por ela; o banco grava a cobertura,
// as notas novas num lote da ponte, a competência e as retenções das que já estavam e os cancelamentos. E, desde
// 09/12/2026, as prestadas: cada nota emitida pela empresa, gravada do mesmo jeito, com o tipo saida
// (nf_gravar_nfse_prestadas) — só quando o pacote as traz (a ponte de antes não manda)
const NUMEROS_NFSE = ['empresas', 'coberturas', 'recebidas', 'novas', 'ja_na_base', 'itens', 'completadas', 'canceladas', 'eventos_sem_nota'];
const NUMEROS_PRESTADAS = ['empresas', 'recebidas', 'novas', 'ja_na_base', 'itens', 'completadas', 'canceladas', 'eventos_sem_nota'];
async function gravarNfse(db, drive, v, agora) {
  const g = notasDasEmpresas(v.pacote, await empresasDaBuscaNfse(db, agora));
  const recusadas = [...v.recusadas, ...g.recusadas];
  const total = Object.fromEntries(NUMEROS_NFSE.map(k => [k, 0]));
  const prestadas = Object.fromEntries(NUMEROS_PRESTADAS.map(k => [k, 0]));
  let movidas = 0;
  if (g.empresas.length) {
    const tomadas = g.empresas.map(e => ({ cliente_id: e.cliente_id, cobertura: e.cobertura, notas: e.notas, eventos: e.eventos }));
    const { data, error } = await db.rpc('nf_gravar_nfse_tomadas', { p: { empresas: tomadas } });
    if (error) throw error;
    for (const k of NUMEROS_NFSE) total[k] = Number((data || {})[k]) || 0;
    const delas = g.empresas.filter(e => e.prestadas.length || e.eventos_prestadas.length)
      .map(e => ({ cliente_id: e.cliente_id, notas: e.prestadas, eventos: e.eventos_prestadas }));
    if (delas.length) {
      const { data: dp, error: ep } = await db.rpc('nf_gravar_nfse_prestadas', { p: { empresas: delas } });
      if (ep) throw ep;
      for (const k of NUMEROS_PRESTADAS) prestadas[k] = Number((dp || {})[k]) || 0;
    }
    // a nota cancelada agora cujo XML já está no Drive vai pra CANCELADAS; o que não der (o Drive fora) fica pro
    // próximo pedido dos XML da empresa — as notas já estão gravadas, e isso não derruba o pacote
    const chaves = [...new Set(g.empresas.flatMap(e => [...e.eventos, ...e.eventos_prestadas].map(x => x.chave)))];
    if (chaves.length && drive.configurado()) {
      try { movidas = await moverCanceladasDasChaves(db, drive, chaves, agora); } catch (e) { console.error('ponte: as canceladas no Drive', e && e.message); }
    }
  }
  return resposta({ ok: true, gravado: true, ...total, prestadas, movidas, recusadas: recusadas.slice(0, LIMITES_NFSE.recusadas), total_recusadas: recusadas.length });
}

// ---------------------------------------------------------------- os XML das NFS-e tomadas no Drive (09/12/2026)

// as pastas de uma empresa, achadas (ou criadas) uma vez por pedido: FISCAL › NFS-E TOMADAS (a nota de entrada) ou NFS-E
// PRESTADAS (a de saída) › AAAA-MM › CANCELADAS; e a lista dos XML de cada pasta, com a chave da nota (pra não subir duas
// vezes o que já subiu)
function pastasDaEmpresa(drive, raiz) {
  const cache = new Map();
  const uma = (k, f) => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k); };
  const fiscal = () => uma('fiscal', async () => { const f = pastaFiscal(await drive.filhas(raiz)); return f ? f.id : drive.criarPasta(PASTA_FISCAL, raiz); });
  const doTipo = tipo => uma('tipo:' + tipo, async () => {
    const { nome, achar } = pastaDoTipo(tipo);
    const id = await fiscal(); const t = achar(await drive.filhas(id)); return t ? t.id : drive.criarPasta(nome, id);
  });
  const mes = (tipo, m) => uma('mes:' + tipo + ':' + m, async () => { const id = await doTipo(tipo); const x = pastaDoMes(await drive.filhas(id), m); return x ? x.id : drive.criarPasta(m, id); });
  const canceladasQueExiste = (tipo, m) => uma('canc?:' + tipo + ':' + m, async () => { const x = pastaCanceladas(await drive.filhas(await mes(tipo, m))); return x ? x.id : null; });
  const canceladas = (tipo, m) => uma('canc:' + tipo + ':' + m, async () => (await canceladasQueExiste(tipo, m)) || drive.criarPasta(PASTA_CANCELADAS, await mes(tipo, m)));
  const listas = new Map();
  const arquivos = async id => { if (!listas.has(id)) listas.set(id, await drive.arquivosComChave(id)); return listas.get(id); };
  const anotar = (id, arq) => { if (listas.has(id)) listas.get(id).push(arq); };
  return { mes, canceladas, canceladasQueExiste, arquivos, anotar };
}

async function gravarXmlDrive(db, id, valor) {
  const { error } = await db.from('nf_documentos').update({ xml_drive: valor }).eq('id', id);
  if (error) throw error;
}

// o XML de uma nota já arquivada vai pra CANCELADAS do mês dela; o arquivo que sumiu do Drive (apagado, na lixeira) sai
// do banco: a tela mostra que o XML não está lá
async function moverParaCanceladas(db, drive, p, n, agora) {
  const x = n.xml_drive;
  const mes = x.mes || mesDoXml(n);
  if (!mes) return false;
  const idC = await p.canceladas(n.tipo, mes);
  const ok = await drive.mover(x.id, idC);
  await gravarXmlDrive(db, n.id, ok ? xmlDrive(x.id, idC, mes, x.pasta_mes || null, true, new Date(agora()).toISOString()) : null);
  return ok;
}

const canceladaSemMover = n => n && n.status === 'cancelada' && n.xml_drive && typeof n.xml_drive === 'object' && n.xml_drive.id && !n.xml_drive.cancelada;

// as notas canceladas destas chaves cujo XML está na pasta do mês: pra CANCELADAS (até LIMITES_XML.movidas)
async function moverCanceladasDasChaves(db, drive, chaves, agora) {
  const pend = [];
  for (let i = 0; i < chaves.length && pend.length < LIMITES_XML.movidas; i += 200) {
    const { data, error } = await db.from('nf_documentos').select('id, cliente_id, chave, tipo, data_emissao, status, xml_drive')
      .eq('modelo', 'nfse').eq('status', 'cancelada').not('xml_drive', 'is', null).in('chave', chaves.slice(i, i + 200));
    if (error) throw error;
    pend.push(...(data || []).filter(canceladaSemMover));
  }
  if (!pend.length) return 0;
  const porCli = new Map();
  pend.slice(0, LIMITES_XML.movidas).forEach(n => { if (!porCli.has(n.cliente_id)) porCli.set(n.cliente_id, []); porCli.get(n.cliente_id).push(n); });
  let movidas = 0;
  for (const [cli, notas] of porCli) {
    const { data: cs, error } = await db.from('clientes').select('id, drive_folder_id, drive_folder_url').eq('id', cli).limit(1);
    if (error) throw error;
    const raiz = idDaPasta(cs && cs[0]);
    if (!raiz) continue;
    const p = pastasDaEmpresa(drive, raiz);
    for (const n of notas) if (await moverParaCanceladas(db, drive, p, n, agora)) movidas++;
  }
  return movidas;
}

// guarda o XML de uma nota: na pasta do mês da emissão (a das tomadas ou a das prestadas, pelo tipo da nota), ou em
// CANCELADAS; o que já subiu antes (o banco falhou depois de subir) é achado pela chave nas propriedades do arquivo e não
// sobe de novo → 'novo' | 'ja' | 'movido'
async function guardarXml(db, drive, p, n, bytes, agora) {
  const cancelada = n.status === 'cancelada';
  const x = n.xml_drive && typeof n.xml_drive === 'object' ? n.xml_drive : null;
  if (x && x.id) {
    if (cancelada && !x.cancelada) return (await moverParaCanceladas(db, drive, p, n, agora)) ? 'movido' : 'ja';
    return 'ja';
  }
  const mes = mesDoXml(n);
  const idMes = await p.mes(n.tipo, mes);
  let onde = idMes, achado = (await p.arquivos(idMes)).find(f => f.chave === n.chave);
  if (!achado) {
    const idC = await p.canceladasQueExiste(n.tipo, mes);
    if (idC) { achado = (await p.arquivos(idC)).find(f => f.chave === n.chave); if (achado) onde = idC; }
  }
  const destino = cancelada ? await p.canceladas(n.tipo, mes) : idMes;
  let id;
  if (achado) {
    id = achado.id;
    if (onde !== destino && !(await drive.mover(id, destino))) achado = null;
  }
  if (!achado) {
    id = await drive.subir(destino, nomeDoXml(n), bytes, { tipo: 'application/xml', propriedades: { chave: n.chave } });
    p.anotar(destino, { id, name: nomeDoXml(n), chave: n.chave });
  }
  await gravarXmlDrive(db, n.id, xmlDrive(id, destino, mes, idMes, cancelada, new Date(agora()).toISOString()));
  return achado ? 'ja' : 'novo';
}

// os XML de uma empresa (um pedido da ponte): a empresa do cadastro, as notas dela no banco (a que não está — o pacote
// dela não passou, ou é de outra empresa — volta em sem_nota, e a ponte não manda de novo), a pasta do cadastro; sem a
// pasta, nada (200, gravado: false: a ponte guarda e manda de novo na próxima rodada); o Drive fora, 502
async function arquivarXml(db, drive, v, agora) {
  const { cliente_id: cli, arquivos } = v.pedido;
  const recusadas = v.recusadas.slice();
  const { data: cs, error: e1 } = await db.from('clientes').select('id, drive_folder_id, drive_folder_url').eq('id', cli).limit(1);
  if (e1) throw e1;
  const c = cs && cs[0];
  if (!c) return resposta({ erro: SEM_CADASTRO }, 422);
  const notas = new Map();
  const chaves = arquivos.map(a => a.chave);
  if (chaves.length) {
    const { data, error } = await db.from('nf_documentos').select('id, chave, tipo, numero, data_emissao, emit_nome, dest_nome, status, xml_drive')
      .eq('cliente_id', cli).eq('modelo', 'nfse').in('chave', chaves);
    if (error) throw error;
    (data || []).forEach(n => { if (mesDoXml(n)) notas.set(String(n.chave).toUpperCase(), { ...n, chave: String(n.chave).toUpperCase() }); });
  }
  const semNota = chaves.filter(ch => !notas.has(ch));
  if (!drive.configurado()) return resposta({ erro: SEM_DRIVE }, 503);
  try {
    const raiz = idDaPasta(c);
    if (!raiz || !(await drive.pastaAbre(raiz))) {
      return resposta({ ok: true, gravado: false, motivo: SEM_PASTA_XML, feitas: [], sem_nota: semNota, recusadas });
    }
    const p = pastasDaEmpresa(drive, raiz);
    const feitas = [];
    let novas = 0, movidas = 0;
    for (const a of arquivos) {
      const n = notas.get(a.chave);
      if (!n) continue;
      const r = await guardarXml(db, drive, p, n, a.bytes, agora);
      feitas.push(a.chave);
      if (r === 'novo') novas++;
      if (r === 'movido') movidas++;
    }
    // e as canceladas desta empresa que ficaram na pasta do mês (o Drive estava fora quando o cancelamento chegou)
    const { data: canc, error: e2 } = await db.from('nf_documentos').select('id, chave, tipo, data_emissao, status, xml_drive')
      .eq('cliente_id', cli).eq('modelo', 'nfse').eq('status', 'cancelada').not('xml_drive', 'is', null).limit(200);
    if (e2) throw e2;
    for (const n of (canc || []).filter(canceladaSemMover).slice(0, LIMITES_XML.movidas)) {
      if (await moverParaCanceladas(db, drive, p, n, agora)) movidas++;
    }
    return resposta({ ok: true, gravado: true, feitas, novas, movidas, sem_nota: semNota, recusadas });
  } catch (e) {
    if (!(e instanceof ErroDrive)) throw e;
    console.error('ponte: o Drive dos XML', e.message);
    return resposta({ erro: DRIVE_FORA }, 502);
  }
}

// as notas de uma empresa: a autorização conferida de novo aqui (o código do Domínio, o documento do cadastro e a
// autorização ativa hoje), e cada destino recebe só as de entrada a partir da data da autorização dele
async function encaminharNotas(db, v, hoje, agora, enviar) {
  const { empresa, rodada } = v.pacote;
  const { data: emp, error: e1 } = await db.from('dominio_empresas').select('codigo, cliente_id').eq('codigo', empresa.codigo);
  if (e1) throw e1;
  const clienteId = emp && emp[0] && emp[0].cliente_id;
  if (!clienteId) return resposta({ erro: SEM_AUTORIZACAO }, 403);
  const { data: cli, error: e2 } = await db.from('clientes').select('id, documento').eq('id', clienteId);
  if (e2) throw e2;
  const docCadastro = String((cli && cli[0] && cli[0].documento) || '').replace(/[^0-9A-Za-z]/g, '').toUpperCase();
  if (docCadastro !== empresa.documento) return resposta({ erro: SEM_AUTORIZACAO }, 403);
  const { data: comp, error: e3 } = await db.from('compartilhamentos').select('id, destino, escopo, notas_desde, revogado_em').eq('cliente_id', clienteId);
  if (e3) throw e3;
  const ativas = (comp || []).filter(c => autorizacaoAtiva(c, hoje));
  if (!ativas.length) return resposta({ erro: SEM_AUTORIZACAO }, 403);
  const destinos = await destinosConfigurados(db);
  if (ativas.some(c => !destinos[c.destino])) return resposta({ erro: SEM_DESTINO }, 503);

  const recusadas = v.recusadas.slice();
  let falhou = false, mandadas = 0;
  for (const c of ativas) {
    const corpoDest = corpoDoDestino(v.pacote, String(c.notas_desde).slice(0, 10), null);
    if (!corpoDest.notas.length) continue;
    const entradas = corpoDest.notas.map(n => n.entrada).sort();
    const { data: env, error: e5 } = await db.from('compartilhamentos_envios').insert({
      destino: c.destino, compartilhamento_id: c.id, cliente_id: clienteId, tipo: 'notas', rodada_id: rodada.id,
      de: entradas[0], ate: entradas[entradas.length - 1], notas: corpoDest.notas.length,
      itens: corpoDest.notas.reduce((s, n) => s + n.itens.length, 0), com_xml: corpoDest.notas.filter(n => n.origem === 'xml').length,
      situacao: 'enviando'
    }).select('id').single();
    if (e5) throw e5;
    corpoDest.envio = env.id;
    const concluir = async dados => {
      const { error } = await db.from('compartilhamentos_envios').update({ ...dados, concluido_em: new Date(agora()).toISOString() }).eq('id', env.id);
      if (error) console.error('ponte: o registro do envio', error);
    };
    let status = null, corpoResp = null, erro = null;
    try {
      const r = await enviar(destinos[c.destino].url, {
        method: 'POST', redirect: 'manual',
        headers: { 'Content-Type': 'application/json', 'x-chave': destinos[c.destino].chave },
        body: JSON.stringify(corpoDest), signal: AbortSignal.timeout(LIMITES_NOTAS.prazo)
      });
      status = r.status;
      const txt = await r.text();
      try { corpoResp = JSON.parse(txt); } catch { corpoResp = null; }
      if (status < 200 || status >= 300) erro = 'o destino respondeu ' + status + (corpoResp && corpoResp.erro ? ': ' + String(corpoResp.erro).slice(0, 200) : '');
    } catch (e) {
      erro = e && e.name === 'TimeoutError' ? 'o destino não respondeu em ' + (LIMITES_NOTAS.prazo / 1000) + ' s' : 'não consegui falar com o destino';
    }
    if (erro) {
      falhou = true;
      console.error('ponte: notas pro destino', erro);
      await concluir({ situacao: 'erro', http_status: status, erro });
      continue;
    }
    const rd = respostaDoDestino(corpoResp);
    await concluir({ situacao: 'ok', http_status: status, gravadas: rd.gravadas, repetidas: rd.repetidas, recusadas: rd.recusadas, resposta: rd.resposta });
    mandadas += corpoDest.notas.length;
    rd.recusadas.forEach(x => recusadas.push({ chave: x.chave, campo: 'destino', erro: x.motivo || 'recusada pelo destino' }));
  }
  if (falhou) return resposta({ erro: DESTINO_FORA }, 502);
  return resposta({ ok: true, notas: v.pacote.notas.length, mandadas, itens_fora: v.itensFora,
    recusadas: recusadas.slice(0, LIMITES_NOTAS.recusadas), total_recusadas: recusadas.length });
}

// As guias dos parcelamentos (19/12/2026): as obrigações de guia de parcelamento do Simples e do MEI, pelo nome
async function obrigacoesDosParcelamentos(db) {
  const { data, error } = await db.from('obrigacoes_fiscais').select('id, nome').ilike('nome', '%parcelamento%');
  if (error) throw error;
  return (data || []).filter(o => o && o.id && familiaDaObrigacao(o.nome));
}

// a lista que a ponte pede: as empresas com o vínculo ativo dessas obrigações, de hoje na carteira, com a tarefa do mês
// aberta ou sem tarefa (a concluída já teve a guia mandada à mão), lidas de 100 em 100
async function empresasDosParcelamentosHoje(db, agora) {
  const hoje = hojeEmBrasilia(agora());
  const mes = mesDe(hoje);
  const obrigacoes = await obrigacoesDosParcelamentos(db);
  if (!obrigacoes.length) return { mes, empresas: [] };
  const ids = obrigacoes.map(o => o.id);
  const { data: vinculos, error: e1 } = await db.from('cliente_obrigacoes').select('cliente_id, obrigacao_id, ativo').in('obrigacao_id', ids).eq('ativo', true);
  if (e1) throw e1;
  const doCliente = [...new Set((vinculos || []).map(v => v && v.cliente_id).filter(Boolean))];
  const clientes = [], carteira = [], tarefas = [];
  for (let i = 0; i < doCliente.length; i += 100) {
    const parte = doCliente.slice(i, i + 100);
    const lidas = await Promise.all([
      db.from('clientes').select('id, documento').in('id', parte),
      db.from('carteira_info').select('cliente_id, entrada, saida').in('cliente_id', parte),
      db.from('tarefas').select('cliente_id, obrigacao_id, status').in('cliente_id', parte).in('obrigacao_id', ids).eq('competencia', mes)
    ]);
    for (const r of lidas) if (r.error) throw r.error;
    clientes.push(...(lidas[0].data || []));
    carteira.push(...(lidas[1].data || []));
    tarefas.push(...(lidas[2].data || []));
  }
  return { mes, empresas: empresasDosParcelamentos({ obrigacoes, vinculos, clientes, carteira, tarefas, hoje }) };
}

// As guias de uma empresa (19/12/2026): a empresa é a do CNPJ que tem o vínculo ativo da obrigação da família (o mesmo
// CNPJ duas vezes no cadastro: a do vínculo; sem vínculo, a de menor id), e a tarefa é a do mês daquela obrigação (a
// aberta primeiro). O PDF vai pra pasta que o cadastro aponta, em FISCAL › PARCELAMENTOS (criadas se faltarem); o mesmo
// arquivo (o nome leva a modalidade e o mês) não sobe duas vezes, o registro da guia não entra duas vezes (pelo arquivo do
// Drive) e a mesma linha não entra duas vezes no andamento. Sem a tarefa do mês, a guia fica no Drive e registrada, e a
// resposta diz tarefa: false (a ponte manda de novo na rodada seguinte, pro andamento). Sem a pasta no cadastro, nada
// sobe (200, gravado: false: a ponte manda de novo), mas o andamento da tarefa já diz que a guia espera a pasta, e o que
// a Receita avisou. Com teste: true, só lê e diz o que faria.
async function guardarGuias(db, drive, g, agora) {
  if (g.ambiente !== 'producao') return resposta({ ok: true, gravado: false, motivo: 'Guia do ambiente de demonstração: nada foi gravado.' });
  const obrigacoes = (await obrigacoesDosParcelamentos(db)).filter(o => familiaDaObrigacao(o.nome) === g.familia);
  if (!obrigacoes.length) return resposta({ erro: SEM_OBRIGACAO }, 422);
  const { data: cli, error: e1 } = await db.from('clientes').select('id, drive_folder_id, drive_folder_url').ilike('documento', g.documento).order('id');
  if (e1) throw e1;
  if (!cli || !cli.length) return resposta({ erro: SEM_CADASTRO }, 422);
  const ids = obrigacoes.map(o => o.id);
  const { data: vs, error: e2 } = await db.from('cliente_obrigacoes').select('cliente_id, obrigacao_id').in('cliente_id', cli.map(c => c.id))
    .in('obrigacao_id', ids).eq('ativo', true);
  if (e2) throw e2;
  const vinculo = (vs || []).filter(v => v && cli.some(c => c.id === v.cliente_id)).sort((a, b) => String(a.cliente_id).localeCompare(String(b.cliente_id)))[0];
  const c = vinculo ? cli.find(x => x.id === vinculo.cliente_id) : cli[0];
  const obrigacao = vinculo ? vinculo.obrigacao_id : ids[0];
  const { data: ts, error: e3 } = await db.from('tarefas').select('id, status, created_at').eq('cliente_id', c.id).eq('obrigacao_id', obrigacao)
    .eq('competencia', g.mes).order('created_at', { ascending: false }).limit(5);
  if (e3) throw e3;
  const tarefa = (ts || []).find(t => t.status !== 'concluida') || (ts || [])[0] || null;
  const subidas = [];
  if (g.guias.length) {
    if (!drive.configurado()) return resposta({ erro: SEM_DRIVE }, 503);
    try {
      const raiz = idDaPasta(c);
      if (!raiz || !(await drive.pastaAbre(raiz))) {
        if (g.teste) return resposta({ ok: true, gravado: false, motivo: SEM_PASTA_GUIA, teste: true });
        // a guia não sobe; o andamento da tarefa diz o que falta (e o que a Receita avisou), uma vez só
        const linhas = [...g.guias.map(textoSemPasta), ...g.avisos.map(a => textoDoAviso(a, g.familia, g.mes))];
        const historico = tarefa ? await escreverAndamento(db, tarefa.id, linhas) : 0;
        return resposta({ ok: true, gravado: false, motivo: SEM_PASTA_GUIA, tarefa: !!tarefa, historico });
      }
      const fiscal = pastaFiscal(await drive.filhas(raiz));
      const parc = fiscal ? pastaParcelamentos(await drive.filhas(fiscal.id)) : null;
      const existentes = parc ? await drive.arquivos(parc.id) : [];
      if (g.teste) {
        return resposta({ ok: true, teste: true, gravado: false, pasta: true, fiscal: fiscal ? fiscal.name : null, parcelamentos: parc ? parc.name : null,
          cria: [!fiscal && PASTA_FISCAL, !parc && PASTA_PARCELAMENTOS].filter(Boolean), tarefa: !!tarefa,
          guias: g.guias.map(x => { const nome = nomeDaGuia(x.modalidade, x.parcela); return { nome, arquivo: existentes.some(a => a.name === nome) ? 'já está no Drive' : 'subiria' }; }) });
      }
      const idFiscal = fiscal ? fiscal.id : await drive.criarPasta(PASTA_FISCAL, raiz);
      const idParc = parc ? parc.id : await drive.criarPasta(PASTA_PARCELAMENTOS, idFiscal);
      for (const x of g.guias) {
        const nome = nomeDaGuia(x.modalidade, x.parcela);
        const ja = existentes.find(a => a.name === nome);
        const id = ja ? ja.id : await drive.subir(idParc, nome, x.bytes);
        subidas.push({ modalidade: x.modalidade, parcela: x.parcela, valor: x.valor, nome, id, link: linkDoArquivo(id), novo: !ja });
      }
    } catch (e) {
      if (!(e instanceof ErroDrive)) throw e;
      console.error('ponte: o Drive das guias de parcelamento', e.message);
      return resposta({ erro: DRIVE_FORA }, 502);
    }
  } else if (g.teste) {
    return resposta({ ok: true, teste: true, gravado: false, tarefa: !!tarefa, avisos: g.avisos.map(a => textoDoAviso(a, g.familia, g.mes)) });
  }
  // o registro da guia: o mesmo da tela Obrigações fiscais (a lista das guias da empresa, com o Enviar pelo WhatsApp)
  if (subidas.length) {
    const { data: jaReg, error: e4 } = await db.from('guias_arquivadas').select('drive_file_id').eq('cliente_id', c.id).eq('obrigacao_id', obrigacao)
      .in('drive_file_id', subidas.map(s => s.id));
    if (e4) throw e4;
    const tem = new Set((jaReg || []).map(r => r.drive_file_id));
    const novas = subidas.filter(s => !tem.has(s.id)).map(s => ({ cliente_id: c.id, obrigacao_id: obrigacao, competencia: competenciaDaGuia(g.mes),
      nome_arquivo: s.nome, drive_file_id: s.id, drive_file_url: s.link, subido_por: AUTOR }));
    if (novas.length) {
      const { error } = await db.from('guias_arquivadas').insert(novas);
      if (error) throw error;
    }
  }
  // o andamento da tarefa do mês: o link de cada guia e o que a Receita avisou (a mesma linha não entra duas vezes)
  const linhas = [...subidas.map(s => textoDaGuia(s, s.link)), ...g.avisos.map(a => textoDoAviso(a, g.familia, g.mes))];
  const historico = tarefa ? await escreverAndamento(db, tarefa.id, linhas) : 0;
  return resposta({ ok: true, gravado: true, tarefa: !!tarefa, historico,
    guias: subidas.map(s => ({ modalidade: s.modalidade, parcela: s.parcela, link: s.link, novo: s.novo })) });
}

// As linhas da ponte no andamento de uma tarefa: só as que ainda não estão lá (escritas pela ponte). Devolve quantas entraram.
async function escreverAndamento(db, tarefaId, linhas) {
  const unicas = [...new Set(linhas)];
  if (!unicas.length) return 0;
  const { data: hs, error: e1 } = await db.from('tarefa_historico').select('descricao').eq('tarefa_id', tarefaId).eq('autor', AUTOR);
  if (e1) throw e1;
  const ja = new Set((hs || []).map(h => h.descricao));
  const novas = unicas.filter(t => !ja.has(t)).map(descricao => ({ tarefa_id: tarefaId, descricao, autor: AUTOR }));
  if (novas.length) {
    const { error } = await db.from('tarefa_historico').insert(novas);
    if (error) throw error;
  }
  return novas.length;
}

// O relatório de situação fiscal de uma empresa (09/11/2026): a empresa é a que o receita_gravar liga pelo documento (a
// de menor id), a pasta é a que o cadastro dela aponta, e dentro dela, FISCAL › SITUAÇÃO FISCAL (as duas criadas se
// faltarem). O mesmo arquivo (o nome leva o dia) não sobe duas vezes: a ponte que manda de novo depois de uma falha no
// banco acha o que já subiu. A ficha fica com o relatório mais novo. Sem a pasta no cadastro, ou com a pasta que não
// abre, nada é feito (200, gravado: false: a ponte manda de novo na rodada seguinte). Com teste: true, só lê: diz o que
// acharia e o que criaria, sem criar pasta, subir arquivo nem gravar no banco.
async function guardarRelatorio(db, drive, r, agora) {
  if (r.ambiente !== 'producao') return resposta({ ok: true, gravado: false, motivo: 'Relatório do ambiente de demonstração: nada foi gravado.' });
  const { data: cli, error: e1 } = await db.from('clientes').select('id, drive_folder_id, drive_folder_url').ilike('documento', r.documento).order('id').limit(1);
  if (e1) throw e1;
  const c = cli && cli[0];
  if (!c) return resposta({ erro: SEM_CADASTRO }, 422);
  if (!drive.configurado()) return resposta({ erro: SEM_DRIVE }, 503);
  const nome = nomeDoRelatorio(r.emitido_em);
  try {
    const raiz = idDaPasta(c);
    if (!raiz || !(await drive.pastaAbre(raiz))) return resposta({ ok: true, gravado: false, motivo: SEM_PASTA, ...(r.teste ? { teste: true } : {}) });
    const fiscal = pastaFiscal(await drive.filhas(raiz));
    const situacao = fiscal ? pastaSituacao(await drive.filhas(fiscal.id)) : null;
    const ja = situacao ? (await drive.arquivos(situacao.id)).find(a => a.name === nome) : null;
    if (r.teste) {
      return resposta({ ok: true, teste: true, gravado: false, pasta: true, fiscal: fiscal ? fiscal.name : null, situacao: situacao ? situacao.name : null,
        arquivo: ja ? 'já está no Drive' : 'subiria', nome, cria: [!fiscal && PASTA_FISCAL, !situacao && PASTA_SITUACAO].filter(Boolean) });
    }
    const idFiscal = fiscal ? fiscal.id : await drive.criarPasta(PASTA_FISCAL, raiz);
    const idSituacao = situacao ? situacao.id : await drive.criarPasta(PASTA_SITUACAO, idFiscal);
    const idArquivo = ja ? ja.id : await drive.subir(idSituacao, nome, r.bytes);
    const link = linkDoArquivo(idArquivo);
    // a ficha fica com o mais novo: o relatório de um dia antes do que ela já mostra só vai pro Drive
    const { data: atual, error: e2 } = await db.from('receita_empresas').select('situacao_fiscal_pdf_em').eq('cliente_id', c.id).maybeSingle();
    if (e2) throw e2;
    const naFicha = !(atual && atual.situacao_fiscal_pdf_em && String(atual.situacao_fiscal_pdf_em).slice(0, 10) > r.emitido_em);
    if (naFicha) {
      const { error: e3 } = await db.from('receita_empresas').upsert({ cliente_id: c.id, situacao_fiscal_pdf_em: r.emitido_em,
        situacao_fiscal_pdf_id: idArquivo, situacao_fiscal_pdf_url: link, atualizado_em: new Date(agora()).toISOString() }, { onConflict: 'cliente_id' });
      if (e3) throw e3;
    }
    return resposta({ ok: true, gravado: true, link, novo: !ja, ficha: naFicha });
  } catch (e) {
    if (!(e instanceof ErroDrive)) throw e;
    console.error('ponte: o Drive do relatório', e.message);
    return resposta({ erro: DRIVE_FORA }, 502);
  }
}

// O pacote do Domínio vai pro banco em partes (05/11/2026: o primeiro da versão 2, com os 14 meses de 474 empresas e os
// valores em reais, passou dos 5 MB e voltou 413): a primeira parte leva as empresas (que as linhas de mês precisam), as
// outras só as linhas; a rodada nasce na primeira (o banco não a repete: on conflict do nothing) e, no fim, fica com o
// total de linhas. Uma parte que falha devolve o erro (5xx: a ponte manda de novo, e o banco troca pelos mesmos números).
// A foto do dia e o encerramento (a versão 3) vão só na primeira parte; nas outras, as listas vazias e as marcas deles
// falsas — o banco apaga da foto a empresa que não veio, e uma parte sem a foto não pode parecer uma foto vazia.
// A jornada (a versão 4, 09/11/2026) não vai nas partes: depois delas (as empresas já gravadas, que a ligam ao cadastro
// pelo código), a foto inteira vai pra dominio_gravar_jornadas — só com a lista lida inteira e com algum grupo. Um erro
// nela não derruba a rodada: os números do mês já foram, e a foto da jornada é do dia (a de amanhã vem de novo).
// A linha do mês vai pro banco só com os campos que têm valor (11/11/2026, a versão 5: 114 campos por linha): o banco
// lê o campo que falta como null, igual ao null escrito, e cada parte fica com menos da metade do tamanho.
// Os prazos do DP (a versão 6, 10/12/2026) também não vão nas partes: depois da jornada, os blocos lidos inteiros (fora
// do `faltou`) vão pra dominio_gravar_prazos_dp, cada um a foto inteira do dia — a lista vazia de um bloco lido diz que
// ninguém tem aquele prazo hoje, e o banco zera o que tinha. Um erro nela não derruba a rodada (a de amanhã vem de novo).
export const LINHAS_POR_PARTE = 800;
const semVazios = l => Object.fromEntries(Object.entries(l).filter(([, v]) => v != null));
export async function gravarDominio(db, p) {
  const { jornadas = [], prazos_dp: prazosDp = {}, ...resto } = p;
  const total = { empresas: 0, ligadas: 0, sem_cadastro: 0, linhas: 0, andamento: 0, encerramento: 0, jornadas: 0 };
  const n = Math.max(1, Math.ceil(p.mensal.length / LINHAS_POR_PARTE));
  for (let i = 0; i < n; i++) {
    const primeira = i === 0;
    const parte = {
      ...resto,
      empresas: primeira ? p.empresas : [],
      andamento: primeira ? (p.andamento || []) : [],
      encerramento: primeira ? (p.encerramento || []) : [],
      blocos_ok: primeira ? p.blocos_ok : { ...p.blocos_ok, andamento: false, encerramento: false },
      mensal: p.mensal.slice(i * LINHAS_POR_PARTE, (i + 1) * LINHAS_POR_PARTE).map(semVazios)
    };
    const { data, error } = await db.rpc('dominio_gravar', { p: parte });
    if (error) throw error;
    const d = data || {};
    if (primeira) Object.assign(total, { empresas: d.empresas || 0, ligadas: d.ligadas || 0, sem_cadastro: d.sem_cadastro || 0, andamento: d.andamento || 0, encerramento: d.encerramento || 0 });
    total.linhas += d.linhas || 0;
  }
  if (n > 1) {
    const { error } = await db.from('dominio_rodadas').update({ linhas: total.linhas }).eq('id', p.rodada.id);
    if (error) console.error('ponte: o total de linhas da rodada', error);
  }
  if (p.blocos_ok && p.blocos_ok.jornadas === true && jornadas.length) {
    const { data, error } = await db.rpc('dominio_gravar_jornadas', { p: { rodada: p.rodada, jornadas } });
    if (error) { console.error('ponte: a jornada', error); total.jornadas_erro = 'Não gravei a jornada agora; fica a da rodada anterior.'; }
    else total.jornadas = (data && Number.isInteger(data.jornadas)) ? data.jornadas : jornadas.length;
  }
  // os blocos dos prazos do DP lidos inteiros, com o nome do bloco no banco (dp_ferias → ferias)
  const blocos = Object.fromEntries(Object.entries(prazosDp)
    .filter(([b, l]) => p.blocos_ok && p.blocos_ok[b] === true && Array.isArray(l))
    .map(([b, l]) => [b.replace(/^dp_/, ''), l]));
  if (Object.keys(blocos).length) {
    const { data, error } = await db.rpc('dominio_gravar_prazos_dp', { p: { rodada: p.rodada, blocos } });
    if (error) { console.error('ponte: os prazos do DP', error); total.prazos_dp_erro = 'Não gravei os prazos do DP agora; ficam os da rodada anterior.'; }
    else total.prazos_dp = data && typeof data === 'object' ? data : {};
  }
  return { ...total, partes: n };
}

export function criarServidor({ criarDb, agora = () => Date.now(), enviar = (url, init) => fetch(url, init), env = () => null,
  google = (url, init) => fetch(url, init), esperar }) {
  const drive = criarDrive({ fetch: google, env, agora, esperar });
  return async function atender(req) {
    if (req.method !== 'POST') return resposta({ erro: 'Use POST.' }, 405);
    const bruto = await req.text();
    if (bruto.length > LIMITES.corpo) return resposta({ erro: 'Pacote grande demais.' }, 413);
    const db = criarDb();
    // a chave da ponte: só a impressão digital fica no sistema
    const { data: cfg, error: eCfg } = await db.from('configuracoes_escritorio').select('valor').eq('chave', 'ponte_chave_sha256').maybeSingle();
    if (eCfg) { console.error('ponte: configuração', eCfg); return resposta({ erro: 'Não consegui ler a configuração agora. Tente de novo.' }, 500); }
    const esperada = String((cfg && cfg.valor) || '').trim().toLowerCase();
    if (!/^[0-9a-f]{64}$/.test(esperada)) return resposta({ erro: 'A chave da ponte ainda não foi cadastrada no sistema.' }, 503);
    const chave = req.headers.get('x-chave') || '';
    if (!chave || !iguais(await sha256Hex(chave), esperada)) return resposta({ erro: 'Chave da ponte recusada.' }, 401);

    let corpo;
    try { corpo = JSON.parse(bruto); } catch { return resposta({ erro: 'O corpo não é um JSON.' }, 400); }
    if (!corpo || typeof corpo !== 'object' || Array.isArray(corpo)) return resposta({ erro: 'O corpo não é um objeto.' }, 400);
    // as versões 2 a 6 são só do pacote do Domínio (05/11/2026: o faturamento, as compras e a folha em reais; o
    // andamento das contabilidades; 09/11/2026: a jornada dos funcionários; 11/11/2026: o que o Comparativo tributário
    // apura pelas notas e pela contabilidade; 10/12/2026: os prazos do DP); o resto lê a 1
    const doDominio = corpo.tipo == null && Array.isArray(corpo.mensal);
    if (corpo.versao !== 1 && !(doDominio && [2, 3, 4, 5, 6].includes(corpo.versao))) return resposta({ erro: 'Versão do pacote desconhecida (esta função lê a 1; o pacote do Domínio, da 1 à 6).' }, 422);
    try {
      if (corpo.ping === true) return resposta({ ok: true, ponte: 'ok' });
      if (corpo.tipo === 'receita' && corpo.pedir === 'empresas') {
        return resposta({ empresas: await empresasParaConsultar(db, agora) });
      }
      if (corpo.tipo === 'parcelamentos' && corpo.pedir === 'empresas') {
        return resposta(await empresasDosParcelamentosHoje(db, agora));
      }
      if (corpo.tipo === 'parcelamentos') {
        const v = validarGuias(corpo, hojeEmBrasilia(agora()));
        if (!v.ok) return resposta({ erro: 'Guias de parcelamento recusadas: ' + v.erro + ' (' + v.campo + ').' }, 422);
        return await guardarGuias(db, drive, v.pacote, agora);
      }
      if (corpo.tipo === 'receita' && corpo.relatorio != null) {
        const v = validarRelatorio(corpo, hojeEmBrasilia(agora()));
        if (!v.ok) return resposta({ erro: 'Relatório recusado: ' + v.erro + ' (' + v.campo + ').' }, 422);
        return await guardarRelatorio(db, drive, v.relatorio, agora);
      }
      if (corpo.tipo === 'receita') {
        const v = validarPacote(corpo);
        if (!v.ok) return resposta({ erro: 'Pacote da Receita recusado: ' + v.erro + ' (' + v.campo + ').' }, 422);
        // o que ficou de fora (um bloco de uma empresa fora do contrato) volta pra ponte anotar no log; o resto segue
        if (v.pacote.rodada.ambiente !== 'producao') {
          return resposta({ ok: true, gravado: false, motivo: 'Pacote do ambiente de demonstração: nada foi gravado.', recusadas: v.recusadas });
        }
        const { data, error } = await db.rpc('receita_gravar', { p: v.pacote });
        if (error) throw error;
        return resposta({ ok: true, gravado: true, ...(data || {}), recusadas: v.recusadas });
      }
      if (corpo.tipo === 'dominio' && corpo.pedido != null) {
        // o pedido de leitura fora da hora (30/11/2026): quem decide é o banco
        const v = validarPedido(corpo);
        if (!v.ok) return resposta({ erro: 'Pedido de leitura recusado: ' + v.erro + ' (' + v.campo + ').' }, 422);
        const { data, error } = await db.rpc(v.acao === 'fim' ? 'dominio_pedido_fim' : 'dominio_pedido_pegar', { p: v.p });
        if (error) throw error;
        return resposta({ ok: true, pedido: null, ...(data || {}) });
      }
      if (doDominio) {
        const v = validarPacoteDominio(corpo);
        if (!v.ok) return resposta({ erro: 'Pacote do Domínio recusado: ' + v.erro + ' (' + v.campo + ').' }, 422);
        const data = await gravarDominio(db, v.pacote);
        return resposta({ ok: true, gravado: true, ...data, recusadas: v.recusadas, linhas_recusadas: v.linhas_recusadas });
      }
      if (corpo.tipo === 'notas' && corpo.pedir === 'autorizadas') {
        return resposta({ empresas: await autorizadasHoje(db, hojeEmBrasilia(agora())) });
      }
      if (corpo.tipo === 'notas') {
        const v = validarPacoteNotas(corpo);
        if (!v.ok) return resposta({ erro: 'Pacote de notas recusado: ' + v.erro + ' (' + v.campo + ').' }, 422);
        return await encaminharNotas(db, v, hojeEmBrasilia(agora()), agora, enviar);
      }
      if (corpo.tipo === 'entradas' && corpo.pedir === 'empresas') {
        return resposta({ empresas: empresasDasEntradas(await empresasDaSedif(db, agora)), ...janelaDasEntradas(hojeEmBrasilia(agora())) });
      }
      if (corpo.tipo === 'entradas') {
        const v = validarPacoteEntradas(corpo, hojeEmBrasilia(agora()));
        if (!v.ok) return resposta({ erro: 'Pacote das datas de entrada recusado: ' + v.erro + ' (' + v.campo + ').' }, 422);
        return await gravarEntradas(db, v, hojeEmBrasilia(agora()), agora);
      }
      if (corpo.tipo === 'sedif') {
        const v = validarPacoteSedif(corpo, hojeEmBrasilia(agora()));
        if (!v.ok) return resposta({ erro: 'Pacote das notas de entrada recusado: ' + v.erro + ' (' + v.campo + ').' }, 422);
        return await gravarNotasSedif(db, v, agora);
      }
      if (corpo.tipo === 'nfse' && corpo.pedir === 'empresas') {
        return resposta({ empresas: await empresasDaBuscaNfse(db, agora), desde: DESDE_NFSE });
      }
      if (corpo.tipo === 'nfse' && corpo.xml != null) {
        const v = validarXmlNfse(corpo);
        if (!v.ok) return resposta({ erro: 'Pedido dos XML recusado: ' + v.erro + ' (' + v.campo + ').' }, 422);
        return await arquivarXml(db, drive, v, agora);
      }
      if (corpo.tipo === 'nfse') {
        const v = validarPacoteNfse(corpo, hojeEmBrasilia(agora()));
        if (!v.ok) return resposta({ erro: 'Pacote das NFS-e tomadas recusado: ' + v.erro + ' (' + v.campo + ').' }, 422);
        return await gravarNfse(db, drive, v, agora);
      }
      if (corpo.tipo === 'catalogo' && corpo.pedir === 'empresas') {
        const base = await baseDoCatalogo(db, { comLidos: true });
        return resposta({ empresas: mesesParaLer({ ...base, hoje: hojeEmBrasilia(agora()), agora: agora() }) });
      }
      if (corpo.tipo === 'catalogo') {
        const v = validarPacoteCatalogo(corpo, hojeEmBrasilia(agora()));
        if (!v.ok) return resposta({ erro: 'Pacote da conferência do catálogo recusado: ' + v.erro + ' (' + v.campo + ').' }, 422);
        return await gravarCatalogo(db, v);
      }
      if (corpo.tipo === 'contabil' && corpo.pedir === 'meses') {
        const hoje = hojeEmBrasilia(agora());
        const a = ateDoPedido(corpo, hoje);
        if (!a.ok) return resposta({ erro: 'Pedido recusado: ' + a.erro + ' (' + a.campo + ').' }, 422);
        return resposta({ ate: a.ate, empresas: await contabilidadesAbertas(db, hoje, a.ate) });
      }
      if (corpo.tipo === 'contabil' && corpo.pedir === 'honorarios') {
        const hoje = hojeEmBrasilia(agora());
        const a = ateDoPedido(corpo, hoje);
        if (!a.ok) return resposta({ erro: 'Pedido recusado: ' + a.erro + ' (' + a.campo + ').' }, 422);
        return resposta({ ate: a.ate, ...await honorariosDasEmpresas(db, hoje, a.ate) });
      }
      return resposta({ erro: 'Nada pra fazer com este pacote.' }, 422);
    } catch (e) {
      console.error('ponte:', e);
      return resposta({ erro: 'Não gravei agora. A ponte tenta de novo.' }, 500);
    }
  };
}
