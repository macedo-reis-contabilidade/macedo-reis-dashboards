// Assistente do escritório — a função (supabase/functions/assistente): a lista branca (o que é lido e o que nunca é),
// a montagem das consultas, as ferramentas (buscar e ver empresa, consultar com contagem/soma/agrupamento, agenda com a
// regra das rotinas, a pergunta repassada à Reforma) e o servidor (login, limite contado antes, o id da pergunta vindo
// da tela, o fluxo de eventos, a pergunta que segue quando a tela fecha, o login de quem pergunta nas consultas, a
// avaliação sem login) e a trava do commit fixado. Sem rede: banco, Auth, Reforma e modelo são dublês.
// Rodar com: node tests/assistente-funcao.test.mjs
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { posix } from 'node:path';
import { fileURLToPath } from 'node:url';
import { TABELAS, OPS, DEFINICOES, filtroUrl, montarConsulta, criarFerramentas, descreverEtapa, normalizarBusca, textoDoDominio, mesAntes, textoDaContabilidade } from '../supabase/functions/assistente/ferramentas.js';
import { montarSistema, preambulo, dicionario, INSTRUCOES, ESCALA_TXT, marcaOutroDia } from '../supabase/functions/assistente/prompt.js';
import { PERGUNTAS as PERGUNTAS_DA_ESCALA, PERGUNTAS_MTE } from '../assets/js/jornada-perguntas.js';
import { criarServidor, limparContexto, limparPagina, limparHistorico, diaBR, LIMITE_DIA, LIMITES_DE_SAIDA } from '../supabase/functions/assistente/servidor.js';
import { responder, erroDoChat, LIMITE_SAIDA } from '../supabase/functions/reforma-chat/agente.js';
import { criarDrive, filtrarArquivos, palavrasDe, pastaDaUrl } from '../supabase/functions/assistente/drive.js';
import { resumoDoResultado, textoDoComparativo, estudoDaPergunta, LIMITE_DO_TEXTO } from '../supabase/functions/assistente/comparativo.js';
import { contaDoEstudo } from '../assets/js/comparativo-estudo.js';
import { OBJETIVOS } from '../assets/js/comparativo-motor.js';
import { textoDasJornadas, diasDaSemana, limiteDaSemana, acimaDoLimite } from '../supabase/functions/assistente/jornadas.js';

const raiz = fileURLToPath(new URL('..', import.meta.url));
let falhas = 0;
const chk = (nome, cond, extra) => { if (!cond) falhas++; console.log((cond ? '  ✓ ' : '  ✗ ') + nome + (!cond && extra !== undefined ? ' → ' + extra : '')); };
const erroDe = fn => { try { fn(); return null; } catch (e) { return e.message; } };
const erroAsync = async fn => { try { await fn(); return null; } catch (e) { return e.message; } };

console.log('A lista branca:');
const SENSIVEIS = { clientes: ['credenciais', 'rg', 'data_nascimento'], socios: ['cpf', 'rg', 'endereco_residencial', 'data_nascimento'],
  admissoes: ['respostas', 'token', 'envio_chave', 'envio_expira', 'contato_whatsapp'], rescisoes: ['respostas'] };
chk('o que nunca é lido: credenciais, documentos pessoais e as respostas dos formulários', Object.entries(SENSIVEIS).every(([t, cs]) => cs.every(c => !TABELAS[t].cols.includes(c))));
chk('tabelas fora: configurações, chats, tokens e o backup pessoal', ['configuracoes_escritorio', 'rt_chat', 'assistente_chat', 'ca_tokens', 'financeiro_backup', 'ca_sync_log'].every(t => !TABELAS[t]));
chk('as colunas que vêm sem pedir estão entre as lidas', Object.values(TABELAS).every(T => T.padrao.every(c => T.cols.includes(c))));
chk('o financeiro do escritório marcado como só dos sócios', ['ca_parcelas', 'ca_categorias', 'ca_baixas', 'vw_ca_realizado'].every(t => TABELAS[t] && TABELAS[t].socios === true));
chk('o pago num mês sai do realizado: o pago da parcela é o acumulado, no mês do último pagamento (29/10/2026)',
  /use vw_ca_realizado/.test(TABELAS.ca_parcelas.desc) && /ÚLTIMO pagamento/.test(TABELAS.ca_parcelas.notas.mes_pagamento)
  && /some valor com mes = o primeiro dia do mês/.test(TABELAS.vw_ca_realizado.desc) && TABELAS.vw_ca_realizado.pk === 'id,dia,origem,valor');
chk('as revisões de honorário só dos sócios, sem as respostas do questionário e o cálculo do motor', TABELAS.revisoes_honorario.socios === true
  && !['respostas', 'resultado'].some(c => TABELAS.revisoes_honorario.cols.includes(c)));
chk('as notícias do feed: sem os critérios, o trecho e o custo da triagem; setores e clientes como listas', TABELAS.noticias && !['criterios', 'trecho', 'tokens_entrada', 'erro', 'modelo'].some(c => TABELAS.noticias.cols.includes(c))
  && JSON.stringify(TABELAS.noticias.arrays) === '["setores","clientes"]' && TABELAS.noticias.empresas === 'clientes' && !TABELAS.noticias_fontes.cols.includes('filtro'));
chk('o prompt: as notícias (triadas, a principal do grupo, a leitura da IA a conferir) e as revisões só dos sócios',
  /as que valem são as triadas \(situacao = triada\)/.test(INSTRUCOES) && /consultar noticias com clientes contem o id dela/.test(INSTRUCOES) && /são a leitura da IA do feed/.test(INSTRUCOES)
  && /as revisões de honorário são só dos sócios/.test(INSTRUCOES));
chk('o dicionário do prompt lista as tabelas e não tem credenciais', Object.keys(TABELAS).every(t => dicionario().includes('## ' + t + ' ')) && !/credenciais/.test(dicionario()));
chk('as definições: as nove de ler e as catorze propostas, consultar só com as tabelas da lista', DEFINICOES.map(d => d.name).join() === 'buscar_empresa,ver_empresa,agenda,consultar,perguntar_reforma,buscar_arquivos,comparativo,conferir_boletos,pagamentos_dos_clientes,propor_concluir_tarefas,propor_alterar_tarefas,propor_registrar_historico,propor_marcar_pago,propor_avancar_boletos,propor_criar_tarefa,propor_enviar_mensagem,propor_revisao_atrasadas,propor_ver_vigia,propor_criar_lembrete,propor_ver_lembretes,propor_incluir_reforma,propor_por_na_competencia,propor_ajustar_obrigacoes'
  && JSON.stringify(DEFINICOES.find(d => d.name === 'consultar').input_schema.properties.tabela.enum) === JSON.stringify(Object.keys(TABELAS)));
chk('o prompt: a Reforma sozinha na rodada (a resposta dela vai direto, com as fontes); a tela pelo nome e a situação por extenso',
  /Chame sozinha na rodada/.test(INSTRUCOES) && /mantenha as fontes dele entre colchetes/.test(INSTRUCOES) && /não financeiro-boletos\.html/.test(INSTRUCOES) && /não em_transicao/.test(INSTRUCOES)
  && /a última linha dele \("Base da resposta: …"/.test(INSTRUCOES) && /não a escreva por conta própria/.test(INSTRUCOES));
chk('o prompt: remarcar, passar e mudar a prioridade com propor_alterar_tarefas; a tarefa da ficha de origem não muda por aqui; prazo não é mais "outra tela"',
  /remarcar, adiar ou antecipar tarefas, passar pra outra pessoa ou mudar a prioridade: propor_alterar_tarefas/.test(INSTRUCOES) && /O prazo e o responsável da tarefa de admissão, rescisão ou alvará não mudam por aqui/.test(INSTRUCOES)
  && !/ficha da empresa, prazos,/.test(INSTRUCOES) && /adiar rotina é na Agenda/.test(INSTRUCOES));
chk('o prompt: a pergunta antiga de outro dia vem com a data, e o "amanhã" dela não é erro',
  /a pergunta antiga de outro dia vem com a data e a hora em que foi feita/.test(INSTRUCOES) && /não é erro e não precisa de desculpa/.test(INSTRUCOES));
// o fim da escala 6x1 (23/12/2026): as respostas do Ministério do Trabalho, a mesma lista da tela
chk('o prompt: a escala 6x1 se responde pela seção dela, com o número da pergunta do Ministério, e o que não está lá vem dito',
  /responda pela seção O FIM DA ESCALA 6x1, só com o que está nela, e diga de onde veio/.test(INSTRUCOES) && montarSistema()[0].text.includes(ESCALA_TXT) && ESCALA_TXT.startsWith('# O FIM DA ESCALA 6x1')
  && ESCALA_TXT.includes(PERGUNTAS_MTE.fonte) && ESCALA_TXT.split('\n').filter(l => l.startsWith('- ')).length === PERGUNTAS_DA_ESCALA.length && ESCALA_TXT.length < 9000);
chk('e o que é orientação do escritório não sai como resposta do Ministério', PERGUNTAS_DA_ESCALA.filter(x => x.nosso).every(x => ESCALA_TXT.includes('Orientação do escritório, não do Ministério: ' + x.nosso)));

console.log('Montagem das consultas:');
chk('coluna fora da lista: erro com as colunas que existem', /não é lida em clientes/.test(erroDe(() => filtroUrl('clientes', { coluna: 'credenciais', op: '=', valor: 'x' }))));
chk('tabela fora da lista: erro', /não é lida/.test(erroDe(() => montarConsulta({ tabela: 'configuracoes_escritorio' }))));
chk('pedir coluna sensível em "colunas": erro', /não são lidas em socios: cpf/.test(erroDe(() => montarConsulta({ tabela: 'socios', colunas: ['nome', 'cpf'] }))));
chk('"=" em nome de pessoa não diferencia maiúscula nem acento (Vit_ria pega Vitoria e VITÓRIA)', filtroUrl('tarefas', { coluna: 'responsavel', op: '=', valor: 'Vitória' }) === 'responsavel=ilike.Vit_ria');
chk('"!=" também pega o vazio (no banco, "diferente" deixaria de fora quem não tem valor)', decodeURIComponent(filtroUrl('tarefas', { coluna: 'status', op: '!=', valor: 'concluida' })) === 'and=(or(status.neq."concluida",status.is.null))'
  && decodeURIComponent(filtroUrl('tarefas', { coluna: 'responsavel', op: '!=', valor: 'Samuel' })) === 'and=(or(responsavel.not.ilike."Samuel",responsavel.is.null))');
chk('data sozinha em coluna de data e hora: o dia inteiro em Brasília', decodeURIComponent(filtroUrl('tarefas', { coluna: 'concluida_em', op: '=', valor: '2026-10-14' })) === 'concluida_em=gte.2026-10-14T00:00:00-03:00&concluida_em=lt.2026-10-15T00:00:00-03:00'
  && decodeURIComponent(filtroUrl('tarefas', { coluna: 'concluida_em', op: '<=', valor: '2026-10-31' })) === 'concluida_em=lt.2026-11-01T00:00:00-03:00');
chk('"em" com mais de 200 valores: erro, sem cortar calado', /lista longa demais/.test(erroDe(() => filtroUrl('clientes', { coluna: 'id', op: 'em', valor: Array.from({ length: 201 }, (_, i) => 'x' + i) }))));
chk('mais de 12 filtros: erro, sem descartar calado', /filtros demais/.test(erroDe(() => montarConsulta({ tabela: 'tarefas', filtros: Array.from({ length: 13 }, () => ({ coluna: 'status', op: '=', valor: 'pendente' })) }))));
chk('"carteira": os clientes da carteira hoje, só em carteira_info', montarConsulta({ tabela: 'carteira_info', carteira: true }, { hoje: '2026-10-14' }).filtros.join('&') === 'entrada=not.is.null&or=' + encodeURIComponent('(saida.is.null,saida.gt.2026-10-14)')
  && /só vale em carteira_info/.test(erroDe(() => montarConsulta({ tabela: 'clientes', carteira: true }, { hoje: '2026-10-14' }))));
chk('"empresa.<coluna>": o dado do cadastro, só das colunas lidas e em tabela com empresa', JSON.stringify(montarConsulta({ tabela: 'carteira_info', colunas: ['entrada', 'empresa.regime_tributario'] }).extras) === '["regime_tributario"]'
  && /não é lida no cadastro/.test(erroDe(() => montarConsulta({ tabela: 'carteira_info', colunas: ['empresa.credenciais'] }))) && /não tem empresa/.test(erroDe(() => montarConsulta({ tabela: 'convencoes', colunas: ['empresa.cidade'] }))));
chk('"=" no resto é igual exato', filtroUrl('tarefas', { coluna: 'status', op: '=', valor: 'pendente' }) === 'status=eq.pendente');
chk('"contem" e "comeca_com" sem curingas do usuário', filtroUrl('tarefas', { coluna: 'titulo', op: 'contem', valor: 'DCTF*%' }) === 'titulo=ilike.' + encodeURIComponent('*DCTF*')
  && filtroUrl('tarefas', { coluna: 'titulo', op: 'comeca_com', valor: 'Envio' }) === 'titulo=ilike.' + encodeURIComponent('Envio*'));
chk('"em": lista com aspas (vírgula no texto não quebra)', filtroUrl('tarefas', { coluna: 'status', op: 'em', valor: ['pendente', 'a,b'] }) === 'status=in.' + encodeURIComponent('("pendente","a,b")'));
chk('"vazio" e "preenchido"', filtroUrl('carteira_info', { coluna: 'saida', op: 'vazio' }) === 'saida=is.null' && filtroUrl('carteira_info', { coluna: 'saida', op: 'preenchido' }) === 'saida=not.is.null');
chk('coluna de tipo enumerado não aceita "contem"', /só aceita =, != ou "em"/.test(erroDe(() => filtroUrl('clientes', { coluna: 'status', op: 'contem', valor: 'at' }))));
chk('filtro sem valor: erro claro', /precisa de um valor/.test(erroDe(() => filtroUrl('tarefas', { coluna: 'prazo', op: '<' }))));
chk('booleano vira true/false', filtroUrl('cobrancas_config', { coluna: 'ativo', op: '=', valor: false }) === 'ativo=eq.false');
chk('coluna de lista: "=" e "contem" = a lista tem o valor; "em" = tem algum; != e vazio', decodeURIComponent(filtroUrl('noticias', { coluna: 'setores', op: 'contem', valor: 'dp' })) === 'setores=cs.{"dp"}'
  && decodeURIComponent(filtroUrl('noticias', { coluna: 'setores', op: '=', valor: 'fiscal' })) === 'setores=cs.{"fiscal"}'
  && decodeURIComponent(filtroUrl('noticias', { coluna: 'setores', op: 'em', valor: ['dp', 'fiscal'] })) === 'setores=ov.{"dp","fiscal"}'
  && decodeURIComponent(filtroUrl('noticias', { coluna: 'setores', op: '!=', valor: 'dp' })) === 'setores=not.cs.{"dp"}'
  && decodeURIComponent(filtroUrl('noticias', { coluna: 'clientes', op: 'vazio' })) === 'clientes=eq.{}'
  && /só aceita =, contem, !=, em, vazio e preenchido/.test(erroDe(() => filtroUrl('noticias', { coluna: 'setores', op: 'comeca_com', valor: 'd' }))));
chk('as operações documentadas são as aceitas', OPS.every(op => { try { filtroUrl('tarefas', { coluna: 'prazo', op, valor: op === 'em' ? ['2026-10-14'] : '2026-10-14' }); return true; } catch (e) { return false; } }));

// ---------- as ferramentas, com um banco de mentira ----------
const ID_A = '11111111-1111-4111-8111-111111111111', ID_B = '22222222-2222-4222-8222-222222222222', CASO = '33333333-3333-4333-8333-333333333333';
const CLIENTES = [
  { id: ID_A, nome_principal: 'LOJA DA ESQUINA LTDA', nome_fantasia: 'ESQUINA', documento: '10000000000191', tipo_pessoa: 'PJ', regime_tributario: 'Simples Nacional', status: 'ativo', cidade: 'Três Coroas', uf: 'RS', porte_empresa: 'ME', cnae_principal: '4712-1/00' },
  { id: ID_B, nome_principal: 'ESQUINA DO PÃO LTDA', nome_fantasia: null, documento: '20000000000191', tipo_pessoa: 'PJ', regime_tributario: 'MEI', status: 'inativo', cidade: 'Igrejinha', uf: 'RS' }];
function bancoFalso({ tarefas = [], rotinas = [], extras = {} } = {}) {
  const log = [];
  const tabelas = { clientes: CLIENTES, carteira_info: [{ cliente_id: ID_A, entrada: '2025-01-10', saida: null, inadimplente_desde: '2026-09-01', segmento: 'COMÉRCIO' }],
    tarefas, rotinas, socios: [{ cliente_id: ID_A, nome: 'FULANO', participacao_percentual: 100, qualificacao: 'Sócio-Administrador', eh_administrador: true }],
    cobrancas_mensais: [{ competencia: '2026-10', valor: 450, vencimento: '2026-10-10', status: 'enviado', cliente_id: ID_A }, { competencia: '2026-10', valor: 300.5, vencimento: '2026-10-10', status: 'pago', cliente_id: ID_B }],
    rt_casos: [{ id: CASO, cliente_id: ID_A, triagem: 'simular', decisao: 'pendente', status: 'simulado', sim_custo_dentro: 1000, sim_custo_fora: 1200 }], ...extras };
  const banco = { async ler(caminho, op = {}) {
    log.push({ caminho, contar: !!op.contar });
    const [t, qs] = caminho.split('?');
    const q = new URLSearchParams(qs || '');
    let linhas = (tabelas[t] || []).slice();
    // os filtros que os testes usam (id, cliente_id, status, prazo, responsavel)
    for (const [k, v] of q.entries()) {
      if (['select', 'order', 'limit', 'offset', 'and', 'or'].includes(k)) continue;
      const [op2, ...resto] = v.split('.'); const val = resto.join('.');
      if (op2 === 'eq') linhas = linhas.filter(l => String(l[k]) === val);
      if (op2 === 'neq') linhas = linhas.filter(l => String(l[k]) !== val);
      if (op2 === 'in') { const ids = val.replace(/[()"]/g, '').split(','); linhas = linhas.filter(l => ids.includes(String(l[k]))); }
      if (op2 === 'lt') linhas = linhas.filter(l => String(l[k]) < val);
      if (op2 === 'lte') linhas = linhas.filter(l => String(l[k]) <= val);
      if (op2 === 'gte') linhas = linhas.filter(l => String(l[k]) >= val);
      if (op2 === 'is' && val === 'null') linhas = linhas.filter(l => l[k] == null);
      if (op2 === 'cs') { const xs = val.replace(/^\{|\}$/g, '').split(',').filter(Boolean).map(x => x.replace(/^"|"$/g, '')); linhas = linhas.filter(l => Array.isArray(l[k]) && xs.every(x => l[k].map(String).includes(x))); }
      if (op2 === 'ilike' && k !== 'nome_busca') {
        // como no banco: * é qualquer trecho e _ qualquer letra; sem maiúscula (e, aqui, sem acento)
        const rx = new RegExp('^' + normalizarBusca(val).replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/_/g, '.') + '$');
        linhas = linhas.filter(l => rx.test(normalizarBusca(l[k])));
      }
    }
    if (q.get('or')) { const nomes = [...q.get('or').matchAll(/responsavel\.ilike\.([^,)]+)/g)].map(m => normalizarBusca(m[1])); linhas = linhas.filter(l => nomes.includes(normalizarBusca(l.responsavel))); }
    const offset = +(q.get('offset') || 0), limit = +(q.get('limit') || 1e9);
    return { linhas: linhas.slice(offset, offset + limit), total: op.contar ? linhas.length : null };
  } };
  return { banco, log };
}
{
  const { banco, log } = bancoFalso();
  const fs = criarFerramentas({ banco, hoje: '2026-10-14', usuario: { email: 'fiscal@macedoereis.com.br', nome: 'Thalia', socio: false } });
  const r = await fs.consultar({ tabela: 'cobrancas_mensais', filtros: [{ coluna: 'competencia', op: '=', valor: '2026-10' }] });
  chk('consultar: o total e as linhas, com o nome da empresa ao lado do cliente_id', /2 linha\(s\)/.test(r) && /cliente_id: 1111.*empresa: LOJA DA ESQUINA LTDA/.test(r) && /empresa: ESQUINA DO PÃO LTDA/.test(r), r);
  const s = await fs.consultar({ tabela: 'cobrancas_mensais', filtros: [{ coluna: 'competencia', op: '=', valor: '2026-10' }], agrupar: 'status', somar: ['valor'] });
  chk('agrupar e somar: todas as linhas, por valor, com o total', /2 linha\(s\) com esses filtros · total: valor = 750.5/.test(s) && /- enviado: 1 · valor 450/.test(s) && /- pago: 1 · valor 300.5/.test(s), s);
  const g = await fs.consultar({ tabela: 'cobrancas_mensais', agrupar: 'cliente_id' });
  chk('agrupar por empresa: o nome no rótulo', /LOJA DA ESQUINA LTDA \(1111/.test(g), g);
  chk('financeiro do escritório pra quem não é sócio: sem acesso, sem consultar o banco', /só os sócios veem/.test(await fs.consultar({ tabela: 'ca_parcelas' })) && !log.some(x => x.caminho.startsWith('ca_parcelas')));
  chk('nenhuma consulta pede credenciais', !log.some(x => /credenciais/.test(x.caminho)));
}
{
  const { banco, log } = bancoFalso();
  const fs = criarFerramentas({ banco, hoje: '2026-10-14', usuario: { nome: 'Samuel', socio: true } });
  const b = await fs.buscar_empresa({ termo: 'Lója da Esquina Ltda' });
  const filtro = log.find(x => x.caminho.startsWith('clientes?') && x.caminho.includes('and='));
  chk('buscar_empresa: sem acento e sem as palavras de razão social, cada palavra no nome_busca', filtro && /and=/.test(filtro.caminho) && decodeURIComponent(filtro.caminho).includes('nome_busca.ilike.*loja*,nome_busca.ilike.*esquina*'), filtro && filtro.caminho);
  chk('buscar_empresa: a exata primeiro, com documento, regime e a carteira', b.indexOf('LOJA DA ESQUINA LTDA') < b.indexOf('ESQUINA DO PÃO') && /10\.000\.000\/0001-91/.test(b) && /na carteira desde 10\/01\/2025, inadimplente desde 01\/09\/2026/.test(b), b);
  const v = await fs.ver_empresa({ empresa: ID_A });
  chk('ver_empresa: cadastro, carteira, sócios, boletos e a Reforma num lugar só', /EMPRESA: LOJA DA ESQUINA LTDA/.test(v) && /INADIMPLENTE desde 01\/09\/2026/.test(v) && /Sócios: FULANO 100% \(Sócio-Administrador\), administrador/.test(v)
    && /Últimos boletos \(o total, com os extras\): 10\/2026: R\$\s?450,00, vence 10\/10\/2026, enviado/.test(v) && !/Como paga o honorário/.test(v) && /caso simulado, decisão gravada: pendente, triagem simular, já simulado — o resultado da simulação e o porquê: perguntar_reforma/.test(v)
    && !/1\.000|1\.200/.test(v), v);
  chk('ver_empresa lê os sócios sem CPF/RG', log.filter(x => x.caminho.startsWith('socios?')).every(x => !/cpf|rg|endereco|nascimento/.test(x.caminho)));
  const amb = await fs.ver_empresa({ empresa: 'esquin' });
  chk('ver_empresa com nome de várias: pede pra escolher, com os ids', /Mais de uma empresa com "esquin"/.test(amb) && amb.includes(ID_B), amb);
  const ctx = criarFerramentas({ banco, hoje: '2026-10-14', contexto: { caso_id: CASO } });
  chk('ver_empresa sem nome usa a empresa da ficha da Reforma aberta', /EMPRESA: LOJA DA ESQUINA LTDA/.test(await ctx.ver_empresa({})));
  chk('ver_empresa sem nome e sem nada aberto: pede o nome', /Nenhuma empresa aberta/.test(await fs.ver_empresa({})));
}
{
  // consultar: agrupar por pessoa junta as grafias; empresa.<coluna> no agrupar e nas colunas; a saída cabe e diz de onde seguir
  const tarefas = [{ id: 'a1', responsavel: 'SAMUEL', status: 'pendente', cliente_id: ID_A }, { id: 'a2', responsavel: 'Samuel', status: 'pendente', cliente_id: ID_B },
    { id: 'a3', responsavel: 'Ambos', status: 'pendente', cliente_id: ID_A }, { id: 'a4', responsavel: 'Vitoria', status: 'pendente', cliente_id: ID_A },
    { id: 'a5', responsavel: 'VITÓRIA', status: 'pendente', cliente_id: ID_A }, { id: 'a6', responsavel: null, status: 'pendente', cliente_id: null }];
  const { banco } = bancoFalso({ tarefas });
  const fs = criarFerramentas({ banco, hoje: '2026-10-14', usuario: { nome: 'Samuel', socio: true } });
  const g = await fs.consultar({ tabela: 'tarefas', agrupar: 'responsavel' });
  chk('agrupar por responsável junta "SAMUEL" e "Samuel", "Vitoria" e "VITÓRIA"; "Ambos" é dos dois', /- Samuel: 2/.test(g) && /- Vitória: 2/.test(g) && /- Ambos \(Samuel e Diego\): 1/.test(g) && /- \(sem responsável\): 1/.test(g), g);
  const ge = await fs.consultar({ tabela: 'carteira_info', agrupar: 'empresa.regime_tributario' });
  chk('agrupar pelo cadastro da empresa (empresa.regime_tributario)', /Por empresa\.regime_tributario/.test(ge) && /- Simples Nacional: 1/.test(ge), ge);
  const ce = await fs.consultar({ tabela: 'tarefas', colunas: ['responsavel', 'empresa.cidade'] });
  chk('colunas do cadastro na linha (empresa.cidade)', /empresa: LOJA DA ESQUINA LTDA · empresa\.cidade: Três Coroas/.test(ce), ce);
  const muitas = Array.from({ length: 150 }, (_, i) => ({ id: 'm' + String(i).padStart(3, '0'), titulo: 'Tarefa ' + i + ' ' + 'x'.repeat(120), status: 'pendente', setor: 'fiscal', responsavel: 'Thalia' }));
  const fsm = criarFerramentas({ banco: bancoFalso({ tarefas: muitas }).banco, hoje: '2026-10-14', usuario: {} });
  const lm = await fsm.consultar({ tabela: 'tarefas', colunas: ['id', 'titulo'], limite: 200 });
  const prim = lm.split('\n')[0], seg = /a_partir_de (\d+)/.exec(prim);
  chk('saída grande: entram as linhas que cabem, e a primeira linha diz de onde seguir', lm.length < 13500 && seg && +seg[1] === lm.split('\n').length - 1 && /150 linha\(s\)/.test(prim), prim);
  const lm2 = await fsm.consultar({ tabela: 'tarefas', colunas: ['id', 'titulo'], limite: 200, a_partir_de: +seg[1] });
  chk('e a seguinte começa onde a anterior parou', lm2.includes('id: m' + String(+seg[1]).padStart(3, '0')) && lm2.split('\n')[0].includes('mostrando ' + (+seg[1] + 1) + '–'), lm2.split('\n')[0]);
}
{
  // 14/10/2026 é quarta; 17 e 18, fim de semana
  const tarefas = [
    { id: 't1', cliente_id: ID_A, setor: 'fiscal', titulo: 'DCTF', responsavel: 'SAMUEL', prazo: '2026-10-14', status: 'pendente', prioridade: 'baixa' },
    { id: 't2', cliente_id: null, setor: 'geral', titulo: 'Ligar pro banco', responsavel: 'Ambos', prazo: '2026-10-14', hora: '09:30:00', status: 'pendente', prioridade: 'alta' },
    { id: 't3', cliente_id: ID_B, setor: 'dp', titulo: 'Folha', responsavel: 'Vitória', prazo: '2026-10-14', status: 'pendente', prioridade: 'media' },
    { id: 't4', cliente_id: ID_A, setor: 'financeiro', titulo: 'Cobrar honorário', responsavel: 'Samuel', prazo: '2026-10-09', status: 'pendente', prioridade: 'alta' },
    { id: 't5', cliente_id: ID_A, setor: 'fiscal', titulo: 'Feita', responsavel: 'Samuel', prazo: '2026-10-14', status: 'concluida', prioridade: 'alta' }];
  const rotinas = [{ id: 'r1', setor: 'gestao', titulo: 'Conferir e-mails', responsavel: 'Samuel', periodicidade: 'diaria', ultima_execucao: '2026-10-14', ativo: true },
    { id: 'r2', setor: 'gestao', titulo: 'Backup', responsavel: 'SAMUEL', periodicidade: 'semanal', dia_semana: 5, ultima_execucao: null, ativo: true },
    { id: 'r3', setor: 'dp', titulo: 'Rotina da Vitória', responsavel: 'Vitória', periodicidade: 'diaria', ativo: true }];
  const { banco, log } = bancoFalso({ tarefas, rotinas });
  const fs = criarFerramentas({ banco, hoje: '2026-10-14', usuario: { nome: 'Samuel', socio: true } });
  const a = await fs.agenda({});
  const ordem = ['Ligar pro banco', 'DCTF'].map(t => a.indexOf(t));
  chk('agenda de quem pergunta: as dele e as de "Ambos", não as dos outros nem as concluídas', /Ligar pro banco/.test(a) && /DCTF/.test(a) && !/Folha/.test(a) && !/Feita/.test(a), a);
  chk('agenda: prioridade alta antes; hora e empresa na linha', ordem[0] < ordem[1] && /09:30 · Ligar pro banco/.test(a) && /DCTF · LOJA DA ESQUINA LTDA/.test(a), a);
  chk('agenda: as atrasadas com o prazo', /Atrasadas \(prazo antes de 14\/10\/2026\): 1/.test(a) && /prazo 09\/10\/2026 · Cobrar honorário/.test(a), a);
  chk('agenda: rotinas do dia dele (feita / a fazer), não as da Vitória', /rotina: Conferir e-mails · gestao · feita/.test(a) && !/Rotina da Vitória/.test(a) && !/Backup/.test(a), a);
  chk('agenda: o filtro de pessoa vai pro banco ("Ambos" junto pros sócios)', log.some(x => x.caminho.startsWith('tarefas?') && decodeURIComponent(x.caminho).includes('or=(responsavel.ilike.Samuel,responsavel.ilike.ambos)')));
  const sem = await fs.agenda({ de: '2026-10-14', ate: '2026-10-18', pessoa: 'Samuel', atrasadas: false });
  chk('agenda da semana: a rotina semanal na sexta; sábado e domingo sem rotina', /sexta, 16\/10\/2026: 0 tarefa\(s\), 2 rotina\(s\)/.test(sem) && /rotina: Backup · gestao · a fazer/.test(sem) && !/sábado/.test(sem) && !/Atrasadas/.test(sem), sem);
  // a rotina mensal do dia 9 (sexta), que ninguém marcou, segue em hoje com o dia dela; nos outros dias, não. E o feriado vem dito
  const paradas = criarFerramentas({ banco: bancoFalso({ tarefas: [], rotinas: [{ id: 'r4', setor: 'financeiro', titulo: 'Emitir os boletos', responsavel: 'Samuel', periodicidade: 'mensal', dia_mes: 9, ultima_execucao: '2026-09-09', ativo: true }] }).banco,
    hoje: '2026-10-14', usuario: { nome: 'Samuel', socio: true } });
  const par = await paradas.agenda({ de: '2026-10-12', ate: '2026-10-16', atrasadas: false });
  chk('agenda: a rotina que passou do dia dela vem em hoje, dizendo de quando é', /quarta, 14\/10\/2026 \(hoje\): 0 tarefa\(s\), 1 rotina\(s\)/.test(par) && /rotina: Emitir os boletos · financeiro · a fazer \(ficou de 09\/10\/2026\)/.test(par) && par.split('Emitir os boletos').length === 2, par);
  chk('agenda: o feriado vem dito, mesmo sem nada no dia', /segunda, 12\/10\/2026 \(feriado: [^)]+\): 0 tarefa\(s\)/.test(par) && !/terça/.test(par), par);
  chk('agenda de todos: com o responsável em cada linha', /Folha · ESQUINA DO PÃO LTDA · dp · Vitória/.test(await fs.agenda({ pessoa: 'todos' })));
  chk('agenda: período de mais de 31 dias não vai', /até 31 dias/.test(await fs.agenda({ de: '2026-10-01', ate: '2026-12-01' })));
  const fut = await fs.agenda({ de: '2026-10-19', ate: '2026-10-23' });
  chk('agenda de um período futuro: atrasada é o que venceu antes de hoje', /Atrasadas \(prazo antes de 14\/10\/2026\)/.test(fut) && log.some(x => x.caminho.includes('prazo=lt.2026-10-14')), fut.split('\n').slice(0, 2).join(' | '));
  const vi = await fs.agenda({ pessoa: 'vitoria' });
  chk('agenda: o nome sem acento vira o da equipe (Vitória), com o filtro que pega as duas grafias', /^Agenda de Vitória/.test(vi) && log.some(x => x.caminho.includes('responsavel=ilike.Vit_ria')), vi.split('\n')[0]);
  chk('agenda de nome fora da equipe: diz', /nome fora da equipe atual/.test(await fs.agenda({ pessoa: 'Luana' })));
}
{
  // muitas atrasadas: o resumo conta todas (lidas em páginas de mil), a lista mostra as primeiras
  const muitas = Array.from({ length: 1200 }, (_, i) => ({ id: 'x' + String(i).padStart(4, '0'), cliente_id: i % 3 ? ID_A : ID_B, setor: i % 2 ? 'fiscal' : 'dp',
    titulo: i === 1100 ? 'Urgente' : i % 4 ? 'EFD CONTRIBUIÇÕES' : 'Gia', responsavel: 'Thalia', prazo: i < 200 ? '2026-08-10' : '2026-10-01', status: i === 5 ? 'em_andamento' : 'pendente',
    prioridade: i === 1100 ? 'alta' : 'media' }));
  const { banco, log } = bancoFalso({ tarefas: muitas });
  const a = await criarFerramentas({ banco, hoje: '2026-10-14', usuario: { nome: 'Thalia' } }).agenda({});
  chk('agenda com muitas atrasadas: o total e o resumo de todas (mês, tarefa, empresa, setor), lidas em páginas de mil', /Atrasadas \(prazo antes de 14\/10\/2026\): 1200/.test(a) && /resumo de todas/.test(a)
    && /por mês do prazo: 08\/2026 200 · 10\/2026 1000/.test(a) && /por tarefa: EFD CONTRIBUIÇÕES 900 · Gia 299 · Urgente 1/.test(a) && /por empresa: LOJA DA ESQUINA LTDA 800 · ESQUINA DO PÃO LTDA 400/.test(a)
    && /por setor: dp 600 · fiscal 600/.test(a) && log.filter(x => x.caminho.includes('prazo=lt.2026-10-14')).length === 2, a.split('\n').slice(0, 8).join(' | '));
  const lista = (a.split('as 25 primeiras')[1] || '').split('\n');
  chk('a lista: as 25 primeiras, a de prioridade alta na frente, e quantas faltam', /prazo 01\/10\/2026 · Urgente/.test(lista[1]) && /… mais 1175 atrasadas/.test(a), lista[1]);
  chk('a situação por extenso, no resumo e na linha (em andamento, média)', /por situação: pendente 1199 · em andamento 1/.test(a) && /em andamento · prioridade média/.test(a) && !/em_andamento/.test(a));
}
{
  // ver_empresa: as contas de todas as tarefas abertas e a situação por extenso
  const tarefas = [
    { id: 'v1', cliente_id: ID_A, setor: 'fiscal', titulo: 'DCTF', responsavel: 'THALIA', prazo: '2026-10-01', status: 'pendente', prioridade: 'media' },
    { id: 'v2', cliente_id: ID_A, setor: 'fiscal', titulo: 'GIA', responsavel: 'Thalia', prazo: '2026-10-16', status: 'em_andamento', prioridade: 'alta' },
    { id: 'v3', cliente_id: ID_A, setor: 'dp', titulo: 'Folha', responsavel: 'Vitória', prazo: '2026-11-05', status: 'pendente' },
    { id: 'v4', cliente_id: ID_A, setor: 'societario', titulo: 'Alvará', responsavel: null, prazo: null, status: 'aguardando' },
    { id: 'v5', cliente_id: ID_A, setor: 'fiscal', titulo: 'Feita', responsavel: 'Thalia', prazo: '2026-10-01', status: 'concluida' }];
  const clientes = CLIENTES.map(c => (c.id === ID_A ? { ...c, status: 'em_transicao' } : c));
  const v = await criarFerramentas({ banco: bancoFalso({ tarefas, extras: { clientes } }).banco, hoje: '2026-10-14', usuario: {} }).ver_empresa({ empresa: ID_A });
  chk('ver_empresa: as contas de todas as tarefas abertas (atrasadas, da semana, depois, sem prazo, por setor e pessoa)',
    /Tarefas abertas: 4 — atrasadas 1 · vencem de hoje a 21\/10\/2026: 1 · depois: 1 · sem prazo: 1 · por setor: fiscal \(Thalia\) 2 · dp \(Vitória\) 1 · societario \(sem responsável\) 1/.test(v), v);
  chk('ver_empresa: a situação por extenso (em transição, em andamento)', /situação no cadastro: em transição/.test(v) && /em andamento · alta/.test(v) && !/em_transicao|em_andamento/.test(v), v);
}
{
  const perguntas = [];
  const fs = criarFerramentas({ banco: bancoFalso().banco, hoje: '2026-10-14', perguntarReforma: async p => { perguntas.push(p); return { texto: 'Sim, por fora [regra X].', cortada: false }; } });
  const r = await fs.perguntar_reforma({ pergunta: 'A LOJA pode optar por fora?' });
  chk('perguntar_reforma: a resposta dela vai direto (final), com a pergunta completa', r && r.final === true && r.texto === 'Sim, por fora [regra X].' && perguntas[0] === 'A LOJA pode optar por fora?');
  chk('perguntar_reforma: o texto pra quando não encerra (pedida junto com outra) pede pra manter as fontes e a linha "Base da resposta"', /mantenha as fontes dele entre colchetes/.test(r.comoTexto)
    && /Mantenha também a última linha dele \("Base da resposta: …"\) como veio/.test(r.comoTexto) && r.comoTexto.endsWith('\nSim, por fora [regra X].'), r.comoTexto);
  chk('a Reforma responde uma vez por pergunta', /já respondeu nesta pergunta/.test(await fs.perguntar_reforma({ pergunta: 'De novo?' })) && perguntas.length === 1);
  const fs2 = criarFerramentas({ banco: bancoFalso().banco, hoje: '2026-10-14', perguntarReforma: async () => ({ texto: 'Texto da Reforma.' }) });
  chk('perguntar_reforma pra cruzar com outros dados: volta como texto', /^Resposta do assistente da Reforma/.test(await fs2.perguntar_reforma({ pergunta: 'x', devolver_direto: false })));
  const fs3 = criarFerramentas({ banco: bancoFalso().banco, hoje: '2026-10-14', perguntarReforma: async () => ({ texto: 'Texto da Reforma.' }), deveFinalizar: () => true });
  const r3 = await fs3.perguntar_reforma({ pergunta: 'x', devolver_direto: false });
  chk('com o tempo acabando, a resposta da Reforma vai direto mesmo pra cruzar', r3 && r3.final === true && r3.texto === 'Texto da Reforma.');
}
console.log('As notícias do feed e a revisão do honorário (20/10/2026):');
{
  const FONTE = '44444444-4444-4444-8444-444444444444', N1 = '55555555-5555-4555-8555-555555555555', N2 = '66666666-6666-4666-8666-666666666666', N3 = '77777777-7777-4777-8777-777777777777';
  const noticias = [
    { id: N1, titulo: 'eSocial muda o leiaute (teste)', url: 'https://noticia.exemplo/1', fonte_id: FONTE, publicada_em: '2026-10-20T02:30:00Z', coletada_em: '2026-10-20T03:00:00Z', situacao: 'triada', relevancia: 'alta',
      setores: ['dp'], resumo: 'Resumo 1', acao: 'Conferir os eventos', clientes: [ID_A, ID_B], grupo: null },
    { id: N2, titulo: 'A mesma, de outra fonte (teste)', url: 'https://noticia.exemplo/2', fonte_id: FONTE, publicada_em: '2026-10-20T04:00:00Z', coletada_em: '2026-10-20T04:00:00Z', situacao: 'triada', relevancia: 'media',
      setores: ['dp'], resumo: 'Resumo 2', acao: null, clientes: [ID_A], grupo: N1 },
    { id: N3, titulo: 'Prazo do PGDAS (teste)', url: 'https://noticia.exemplo/3', fonte_id: FONTE, publicada_em: '2026-10-19T12:00:00Z', coletada_em: '2026-10-19T12:00:00Z', situacao: 'triada', relevancia: 'media',
      setores: ['fiscal'], resumo: 'Resumo 3', acao: null, clientes: [ID_B], grupo: null }];
  const revisoes = [{ cliente_id: ID_A, status: 'aceito', honorario_atual: 450, fonte_atual: 'boletos', honorario_sugerido: 640, honorario_novo: 600, vigencia: '2026-11',
    criado_em: '2026-10-19T12:00:00Z', atualizado_em: '2026-10-20T13:00:00Z', aplicado_em: null }];
  const { banco, log } = bancoFalso({ extras: { noticias, noticias_fontes: [{ id: FONTE, nome: 'Receita Federal (teste)' }], revisoes_honorario: revisoes } });
  const thalia = criarFerramentas({ banco, hoje: '2026-10-20', usuario: { email: 'fiscal@macedoereis.com.br', nome: 'Thalia', socio: false } });
  const r = await thalia.consultar({ tabela: 'noticias', filtros: [{ coluna: 'situacao', op: '=', valor: 'triada' }, { coluna: 'grupo', op: 'vazio' }, { coluna: 'setores', op: 'contem', valor: 'dp' }] });
  chk('consultar as notícias: a principal do setor, com a fonte pelo nome e as empresas que ela alcança pelo nome (sem os ids)', /1 linha\(s\)/.test(r) && /fonte: Receita Federal \(teste\)/.test(r)
    && /clientes: 2 — LOJA DA ESQUINA LTDA, ESQUINA DO PÃO LTDA/.test(r) && !r.includes(ID_A) && !r.includes(FONTE) && !/A mesma, de outra fonte/.test(r), r);
  const v = await thalia.ver_empresa({ empresa: ID_A });
  chk('ver_empresa: as notícias que a alcançam (só a principal, com a data em Brasília, a importância, o setor, quantas empresas e o que fazer)', /Notícias do feed que a alcançam \(30 dias: 1; .*\): 19\/10\/2026 · Importante · DP · eSocial muda o leiaute \(teste\) \(alcança 2 empresas\) — o que fazer: Conferir os eventos/.test(v)
    && !/A mesma, de outra fonte/.test(v) && !/PGDAS/.test(v), v);
  chk('ver_empresa pra quem não é sócio: sem a revisão do honorário (nem consulta)', !/Revisão do honorário/.test(v) && !log.some(x => x.caminho.startsWith('revisoes_honorario')));
  chk('consultar as revisões pra quem não é sócio: sem acesso, sem consultar o banco', /só os sócios veem/.test(await thalia.consultar({ tabela: 'revisoes_honorario' })) && !log.some(x => x.caminho.startsWith('revisoes_honorario')));
  {
    const outras = [3, 40, 2].map((n, i) => ({ id: 'aaaaaaaa-aaaa-4aaa-8aaa-00000000000' + i, titulo: 'Vale saber com ' + n + ' empresas (teste)', fonte_id: FONTE, publicada_em: '2026-10-1' + (5 + i) + 'T12:00:00Z',
      coletada_em: '2026-10-1' + (5 + i) + 'T12:00:00Z', situacao: 'triada', relevancia: 'media', setores: ['fiscal'], clientes: [ID_A, ...Array.from({ length: n - 1 }, (_, k) => 'bbbbbbbb-bbbb-4bbb-8bbb-' + String(k).padStart(12, '0'))], grupo: null }));
    const vo = await criarFerramentas({ banco: bancoFalso({ extras: { noticias: [...outras, noticias[0]] } }).banco, hoje: '2026-10-20', usuario: {} }).ver_empresa({ empresa: ID_A });
    const ordem = [...vo.matchAll(/(eSocial muda o leiaute|Vale saber com \d+ empresas)/g)].map(m => m[1]);
    chk('ver_empresa: a importante primeiro; nas que vale saber, a de menos empresas (a específica) antes da geral', JSON.stringify(ordem) === '["eSocial muda o leiaute","Vale saber com 2 empresas","Vale saber com 3 empresas","Vale saber com 40 empresas"]', JSON.stringify(ordem));
  }
  const samuel = criarFerramentas({ banco, hoje: '2026-10-20', usuario: { email: 'financeiro@macedoereis.com.br', nome: 'Samuel', socio: true } });
  const vs = await samuel.ver_empresa({ empresa: ID_A });
  chk('ver_empresa pro sócio: a revisão do honorário (o de hoje, o motor, o combinado, o mês e se já entrou no boleto)',
    /Revisão do honorário \(Precificação › Carteira\): aceito em 20\/10\/2026 · hoje R\$\s?450,00 · motor R\$\s?640,00 · combinado R\$\s?600,00 a partir de 11\/2026 · ainda não entrou no boleto/.test(vs), vs);
  const sem = await samuel.ver_empresa({ empresa: ID_B });
  chk('ver_empresa: cada empresa com as dela, a importante antes; a que alcança só ela, "só ela"; sem notícia nos 30 dias, diz "nenhuma"', /Notícias do feed que a alcançam \(30 dias: 2; .*\): 19\/10\/2026 · Importante · DP · eSocial .* \| 19\/10\/2026 · Vale saber · Fiscal · Prazo do PGDAS \(teste\) \(alcança só ela\)/.test(sem)
    && /Notícias do feed que a alcançam \(30 dias\): nenhuma\./.test(await criarFerramentas({ banco: bancoFalso({ extras: { noticias: [] } }).banco, hoje: '2026-10-20', usuario: {} }).ver_empresa({ empresa: ID_A })), sem);
}

console.log('As propostas (nada muda aqui: a tela mostra e a pessoa confirma):');
{
  const U = n => '7a000000-0000-4000-8000-' + String(n).padStart(12, '0');
  const tarefas = [
    { id: U(1), cliente_id: ID_A, setor: 'fiscal', titulo: 'EFD CONTRIBUIÇÕES', responsavel: 'Thalia', prazo: '2026-09-15', status: 'pendente' },
    { id: U(2), cliente_id: ID_A, setor: 'fiscal', titulo: 'EFD CONTRIBUIÇÕES', responsavel: 'THALIA', prazo: '2026-10-14', status: 'pendente' },
    { id: U(3), cliente_id: ID_B, setor: 'fiscal', titulo: 'EFD CONTRIBUIÇÕES', responsavel: 'Thalia', prazo: '2026-09-15', status: 'concluida' },
    { id: U(4), cliente_id: ID_A, setor: 'fiscal', titulo: 'GIA', responsavel: 'Thalia', prazo: '2026-09-10', status: 'em_andamento' },
    { id: U(5), cliente_id: ID_A, setor: 'dp', titulo: 'Folha', responsavel: 'Vitória', prazo: '2026-09-05', status: 'pendente' }];
  const cobrancas_mensais = [
    { id: U(11), cliente_id: ID_A, competencia: '2026-09', valor: 450, vencimento: '2026-10-10', status: 'enviado' },
    { id: U(12), cliente_id: ID_A, competencia: '2026-09', valor: 450, vencimento: '2026-10-10', status: 'pago' },
    { id: U(13), cliente_id: ID_B, competencia: '2026-09', valor: 300, vencimento: '2026-10-10', status: 'emitido' },
    { id: U(14), cliente_id: ID_A, competencia: '2026-08', valor: 450, vencimento: '2026-09-10', status: 'enviado' }];
  const { banco, log } = bancoFalso({ tarefas, extras: { cobrancas_mensais } });
  const propostas = [];
  const nova = (usuario = { email: 'fiscal@macedoereis.com.br', nome: 'Thalia' }) => criarFerramentas({ banco, hoje: '2026-10-14', usuario, aoPropor: a => propostas.push(a) });
  const fs = nova();
  const c = await fs.propor_concluir_tarefas({ empresa: ID_A, titulo: 'efd', atrasadas: true });
  chk('concluir: só as abertas que batem (empresa, parte do título, atrasadas), com os ids; diz que nada foi concluído', propostas.length === 1 && propostas[0].tipo === 'concluir_tarefas'
    && JSON.stringify(propostas[0].ids) === JSON.stringify([U(1)]) && /a tela mostra 1 tarefa com o botão "Concluir"/.test(c) && /Nada foi concluído ainda/.test(c) && /LOJA DA ESQUINA LTDA · prazo 15\/09\/2026 · Thalia/.test(c), c);
  chk('uma proposta por pergunta', /Já há uma proposta nesta pergunta/.test(await fs.propor_marcar_pago({ empresas: [ID_A] })) && propostas.length === 1);
  const fs2 = nova();
  chk('concluir sem dizer quais: pede o critério e não propõe', /Diga quais tarefas/.test(await fs2.propor_concluir_tarefas({ atrasadas: true })) && propostas.length === 1);
  chk('concluir de alguém fora da equipe ou com ids que não são de tarefa: não propõe', /fora da equipe/.test(await fs2.propor_concluir_tarefas({ pessoa: 'Luana' }))
    && /não são de tarefas/.test(await fs2.propor_concluir_tarefas({ ids: ['x'] })) && propostas.length === 1);
  const pe = await fs2.propor_concluir_tarefas({ pessoa: 'thalia', setor: 'fiscal', prazo_ate: '2026-09-30' });
  chk('concluir pela pessoa (sem maiúscula), setor e prazo: GIA em andamento entra, a concluída não', propostas.length === 2 && JSON.stringify([...propostas[1].ids].sort()) === JSON.stringify([U(1), U(4)])
    && log.some(x => x.caminho.startsWith('tarefas?') && x.caminho.includes('responsavel=ilike.Thalia') && x.caminho.includes('prazo=lte.2026-09-30')), pe);
  const muitas = Array.from({ length: 301 }, (_, i) => ({ id: U(1000 + i), cliente_id: ID_A, setor: 'fiscal', titulo: 'PGDAS', responsavel: 'Thalia', prazo: '2026-09-20', status: 'pendente' }));
  const fsm = criarFerramentas({ banco: bancoFalso({ tarefas: muitas }).banco, hoje: '2026-10-14', usuario: { nome: 'Thalia' }, aoPropor: a => propostas.push(a) });
  chk('mais de 300: pede pra afinar e não propõe', /São 301 tarefas abertas/.test(await fsm.propor_concluir_tarefas({ titulo: 'PGDAS' })) && propostas.length === 2);
  const p = await nova().propor_marcar_pago({ empresas: ['LOJA DA ESQUINA LTDA'], competencia: '2026-09' });
  chk('marcar pago: só os em aberto da empresa e competência', propostas.length === 3 && propostas[2].tipo === 'marcar_pago' && JSON.stringify(propostas[2].ids) === JSON.stringify([U(11)])
    && /1 boleto com o botão "Marcar como pago"/.test(p) && /2026-09 · R\$\s?450,00 · vence 10\/10\/2026 · enviado/.test(p), p);
  chk('marcar pago: competência fora do formato não propõe', /'AAAA-MM'/.test(await nova().propor_marcar_pago({ empresas: [ID_A], competencia: '09/2026' })) && propostas.length === 3);
  // os boletos pra frente (07/11/2026): todos de uma competência, só os que estão antes da situação nova (numa lista à
  // parte, pra não mexer na contagem das propostas dos testes de baixo)
  const pb = [];
  const novaB = () => criarFerramentas({ banco, hoje: '2026-10-14', usuario: { email: 'financeiro@macedoereis.com.br', nome: 'Samuel' }, aoPropor: a => pb.push(a) });
  const av = await novaB().propor_avancar_boletos({ situacao: 'enviado', competencia: '2026-09' });
  chk('avançar: enviado pega os a emitir e os emitidos da competência (o enviado e o pago ficam)', pb.length === 1 && pb[0].tipo === 'avancar_boletos' && pb[0].situacao === 'enviado'
    && JSON.stringify(pb[0].ids) === JSON.stringify([U(13)]) && /1 boleto \(R\$\s?300,00, o total dos boletos, com os extras\) com o botão "Marcar como enviado"/.test(av) && /Nada mudou ainda/.test(av), av);
  chk('avançar: emitido sem nenhum a emitir não propõe e diz o porquê', /Nenhum boleto a emitir/.test(await novaB().propor_avancar_boletos({ situacao: 'emitido', competencia: '2026-09' })) && pb.length === 1);
  chk('avançar: situação fora da lista, competência fora do formato ou sem critério não propõem', /'emitido' ou 'enviado'/.test(await novaB().propor_avancar_boletos({ situacao: 'pago', competencia: '2026-09' }))
    && /'AAAA-MM'/.test(await novaB().propor_avancar_boletos({ situacao: 'enviado', competencia: '09/2026' })) && /Diga quais boletos/.test(await novaB().propor_avancar_boletos({ situacao: 'enviado' })) && pb.length === 1);
  const muitosB = Array.from({ length: 301 }, (_, i) => ({ id: U(5000 + i), cliente_id: ID_A, competencia: '2026-10', valor: 100, vencimento: '2026-11-10', status: 'a_emitir' }));
  // o valor é o total do boleto, como a grade: a mensalidade e os extras que estão nele (o tirado do boleto não)
  muitosB[0].itens_extras = [{ descricao: 'Honorário adicional anual', valor: 50 }, { descricao: 'Tirado do boleto', valor: 20, ignorado: true }];
  const fsb = criarFerramentas({ banco: bancoFalso({ tarefas: [], extras: { cobrancas_mensais: muitosB } }).banco, hoje: '2026-11-07', usuario: { nome: 'Samuel' }, aoPropor: a => pb.push(a) });
  chk('avançar: mais de 300 pede pra afinar e não propõe', /São 301 boletos a emitir/.test(await fsb.propor_avancar_boletos({ situacao: 'emitido', competencia: '2026-10' })) && pb.length === 1);
  const fs73 = criarFerramentas({ banco: bancoFalso({ tarefas: [], extras: { cobrancas_mensais: muitosB.slice(0, 73) } }).banco, hoje: '2026-11-07', usuario: { nome: 'Samuel' }, aoPropor: a => pb.push(a) });
  const av73 = await fs73.propor_avancar_boletos({ situacao: 'emitido', competencia: '2026-10' });
  chk('avançar: os 73 a emitir de outubro numa proposta só, com a soma e "e mais" na lista', pb.length === 2 && pb[1].ids.length === 73 && /73 boletos \(R\$\s?7\.350,00, o total dos boletos, com os extras\)/.test(av73) && /R\$\s?150,00 \(com os extras\) · vence/.test(av73) && /… e mais 58/.test(av73), av73);
  chk('etapa: avançar boletos também separa os boletos', descreverEtapa('propor_avancar_boletos', {}) === 'Separando os boletos pra você confirmar');
  const t = await nova().propor_criar_tarefa({ titulo: '  Ligar   pra   empresa ', responsavel: 'vitoria', prazo: '2026-10-15', setor: 'DP', prioridade: 'alta', empresa: 'LOJA DA ESQUINA LTDA', descricao: 'Sobre a admissão' });
  chk('criar: os campos arrumados (título, responsável da equipe, setor, empresa do cadastro)', propostas.length === 4 && JSON.stringify(propostas[3]) === JSON.stringify({ tipo: 'criar_tarefa',
    tarefa: { titulo: 'Ligar pra empresa', responsavel: 'Vitória', prazo: '2026-10-15', setor: 'dp', prioridade: 'alta', descricao: 'Sobre a admissão', empresa: { id: ID_A, nome: 'LOJA DA ESQUINA LTDA' } } })
    && /Nada foi criado ainda/.test(t), JSON.stringify(propostas[3]));
  chk('criar: responsável fora da equipe, prazo fora do formato e setor que não existe não propõem', /fora da equipe/.test(await nova().propor_criar_tarefa({ titulo: 'x', responsavel: 'Luana' }))
    && /AAAA-MM-DD/.test(await nova().propor_criar_tarefa({ titulo: 'x', prazo: '15/10' })) && /Setor:/.test(await nova().propor_criar_tarefa({ titulo: 'x', setor: 'compras' })) && propostas.length === 4);
  {
    // os lembretes (04/11/2026): o quando de Brasília, quem recebe, a hora que já passou, a tarefa com a antecedência
    const lp = [];
    const agora = () => new Date('2026-10-14T13:30:00Z');   // 14/10, 10:30 em Brasília
    const tLemb = [{ id: U(50), titulo: 'Reunião com o cliente', prazo: '2026-10-14', hora: '15:00:00', status: 'pendente', responsavel: 'Thalia' },
      { id: U(51), titulo: 'Sem hora', prazo: '2026-10-15', hora: null, status: 'pendente', responsavel: 'Thalia' },
      { id: U(52), titulo: 'Feita', prazo: '2026-10-15', hora: '09:00:00', status: 'concluida', responsavel: 'Thalia' }];
    const lembretes = [{ id: U(60), para: 'fiscal@macedoereis.com.br', texto: 'Ligar pro contador anterior', quando: '2026-10-15T12:00:00Z', repeticao: 'uma_vez', situacao: 'pendente', criado_por: 'financeiro@macedoereis.com.br' }];
    const bl = bancoFalso({ tarefas: tLemb, extras: { lembretes } }).banco;
    const nl = (usuario = { email: 'fiscal@macedoereis.com.br', nome: 'Thalia' }) => criarFerramentas({ banco: bl, hoje: '2026-10-14', agora, usuario, aoPropor: a => lp.push(a) });
    const l1 = await nl().propor_criar_lembrete({ texto: ' Lembrete: ligar   pro cliente ', quando: '2026-10-14T11:00' });
    chk('lembrete: o quando de Brasília vira o instante certo, pra quem pede, uma vez; diz que nada foi criado', lp.length === 1 && JSON.stringify(lp[0]) === JSON.stringify({ tipo: 'criar_lembrete',
      lembrete: { texto: 'ligar pro cliente', para: { email: 'fiscal@macedoereis.com.br', nome: 'Thalia' }, quando: '2026-10-14T14:00:00.000Z', repeticao: 'uma_vez', tarefa: null, antecedencia_min: null } })
      && /14\/10 às 11:00/.test(l1) && /Nada foi criado ainda/.test(l1), JSON.stringify(lp[0]) + ' ' + l1);
    const l2 = await nl().propor_criar_lembrete({ texto: 'bater o ponto', quando: '2026-10-15T08:00', para: 'vitoria', repeticao: 'dias_uteis' });
    chk('lembrete pra outra pessoa da equipe, todo dia útil', lp.length === 2 && lp[1].lembrete.para.email === 'rh@macedoereis.com.br' && lp[1].lembrete.para.nome === 'Vitória'
      && lp[1].lembrete.repeticao === 'dias_uteis' && /todo dia útil/.test(l2), l2);
    chk('lembrete: a hora que já passou, a Edna (sem login), alguém de fora e sem hora não propõem', /já passou — agora são 10:30 de 14\/10/.test(await nl().propor_criar_lembrete({ texto: 'x', quando: '2026-10-14T09:00' }))
      && /não tem login/.test(await nl().propor_criar_lembrete({ texto: 'x', quando: '2026-10-15T09:00', para: 'Edna' }))
      && /alguém da equipe/.test(await nl().propor_criar_lembrete({ texto: 'x', quando: '2026-10-15T09:00', para: 'Luana' }))
      && /pergunte a hora/.test(await nl().propor_criar_lembrete({ texto: 'x', quando: '2026-10-15' })) && lp.length === 2);
    const l3 = await nl().propor_criar_lembrete({ texto: 'reunião', tarefa: U(50), antecedencia_min: 15 });
    chk('lembrete sobre a tarefa com hora: a hora dela menos a antecedência, uma vez', lp.length === 3 && lp[2].lembrete.quando === '2026-10-14T17:45:00.000Z' && lp[2].lembrete.antecedencia_min === 15
      && lp[2].lembrete.tarefa.id === U(50) && lp[2].lembrete.tarefa.hora === '15:00' && /15 minutos antes da tarefa/.test(l3), JSON.stringify(lp[2]) + ' ' + l3);
    chk('lembrete: a tarefa sem hora pede o quando, a concluída não precisa', /não tem hora marcada/.test(await nl().propor_criar_lembrete({ texto: 'x', tarefa: U(51), antecedencia_min: 10 }))
      && /já está concluída/.test(await nl().propor_criar_lembrete({ texto: 'x', tarefa: U(52), antecedencia_min: 10 })) && lp.length === 3);
    const fl = nl();
    await fl.propor_criar_lembrete({ texto: 'x', quando: '2026-10-14T16:00' });
    chk('lembrete: uma proposta por pergunta', /Já há uma proposta/.test(await fl.propor_ver_lembretes({})) && lp.length === 4);
    const vl = await nl().propor_ver_lembretes({});
    chk('os lembretes: o cartão (só mostra) e a lista pra resposta, com quem criou', lp.length === 5 && lp[4].tipo === 'lembretes' && /1 lembrete pra chegar/.test(vl)
      && /15\/10 às 09:00 · Ligar pro contador anterior · pra você · de Samuel/.test(vl), vl);
    chk('os lembretes: as etapas e o prompt (com hora, o lembrete; sem hora, a tarefa)', descreverEtapa('propor_criar_lembrete') === 'Preparando o lembrete pra você conferir'
      && descreverEtapa('propor_ver_lembretes') === 'Separando os seus lembretes' && /propor_criar_lembrete, com o quando em AAAA-MM-DDTHH:MM/.test(INSTRUCOES)
      && /sem hora \("de manhã", "cedo", "amanhã"\), pergunte a hora antes/.test(INSTRUCOES) && /propor_ver_lembretes/.test(INSTRUCOES) && !!TABELAS.lembretes && TABELAS.tarefas_recorrentes.cols.includes('dia_util_n'));
  }
  const r1 = await nova().propor_revisao_atrasadas({});
  chk('revisão: sem pessoa, as de quem pergunta', propostas.length === 5 && JSON.stringify(propostas[4]) === JSON.stringify({ tipo: 'revisar_atrasadas', pessoa: 'Thalia' }) && /revisão das 2 atrasadas de Thalia/.test(r1), r1);
  chk('revisão: de outra pessoa; sem atrasadas não propõe; sem saber de quem, pergunta', JSON.stringify((await nova().propor_revisao_atrasadas({ pessoa: 'vitória' }), propostas[5])) === JSON.stringify({ tipo: 'revisar_atrasadas', pessoa: 'Vitória' })
    && /não tem tarefa atrasada/.test(await nova().propor_revisao_atrasadas({ pessoa: 'Adaini' })) && /Diga de quem/.test(await nova({}).propor_revisao_atrasadas({})) && propostas.length === 6);
  chk('etapas das propostas, em português', descreverEtapa('propor_concluir_tarefas', {}) === 'Separando as tarefas pra você confirmar' && descreverEtapa('propor_revisao_atrasadas', {}) === 'Preparando a revisão das atrasadas'
    && descreverEtapa('propor_ver_vigia', {}) === 'Separando o que o vigia achou' && descreverEtapa('propor_alterar_tarefas', {}) === 'Separando o que muda pra você confirmar');
}
{
  // remarcar, passar pra outra pessoa e mudar a prioridade (16/10/2026)
  const U = n => '7c000000-0000-4000-8000-' + String(n).padStart(12, '0');
  const tarefas = [
    { id: U(1), cliente_id: ID_A, setor: 'financeiro', titulo: 'Faturar: 2 EMISSÕES DE NOTAS FISCAIS — LOJA DA ESQUINA LTDA', responsavel: 'Samuel', prazo: '2026-10-13', status: 'pendente', prioridade: 'media' },
    { id: U(2), cliente_id: ID_A, setor: 'dp', titulo: 'Admissão de FULANA', responsavel: 'Vitória', prazo: '2026-10-10', status: 'pendente', prioridade: 'alta', admissao_id: 'a1' },
    { id: U(3), cliente_id: ID_A, setor: 'fiscal', titulo: 'EFD', responsavel: 'Thalia', prazo: '2026-10-10', status: 'pendente', prioridade: 'media', origem: 'recorrente', obrigacao_id: 'ob1' },
    { id: U(4), cliente_id: ID_A, setor: 'fiscal', titulo: 'EFD', responsavel: 'Thalia', prazo: '2026-10-14', status: 'pendente', prioridade: 'media', origem: 'recorrente' },
    { id: U(5), cliente_id: ID_B, setor: 'fiscal', titulo: 'EFD', responsavel: 'Thalia', prazo: '2026-10-09', status: 'concluida', prioridade: 'media' }];
  const propostas = [];
  const nova = () => criarFerramentas({ banco: bancoFalso({ tarefas }).banco, hoje: '2026-10-14', usuario: { email: 'financeiro@macedoereis.com.br', nome: 'Samuel', socio: true }, aoPropor: a => propostas.push(a) });
  const r1 = await nova().propor_alterar_tarefas({ titulo: 'Faturar: 2 EMISSÕES', pessoa: 'Samuel', atrasadas: true, novo_prazo: '2026-10-14' });
  chk('remarcar: a atrasada que bate, com o prazo novo; diz o antes e o depois e que nada mudou ainda', propostas.length === 1 && JSON.stringify(propostas[0]) === JSON.stringify({ tipo: 'alterar_tarefas', ids: [U(1)], mudar: { prazo: '2026-10-14' } })
    && /prazo 13\/10\/2026 → 14\/10\/2026/.test(r1) && /Nada mudou ainda/.test(r1) && /LOJA DA ESQUINA LTDA/.test(r1), r1);
  const r2 = await nova().propor_alterar_tarefas({ empresa: ID_A, novo_responsavel: 'vitoria', nova_prioridade: 'urgente' });
  chk('passar e deixar urgente: a da admissão fica de fora (vem da ficha), com a tela onde mudar', propostas.length === 2 && JSON.stringify([...propostas[1].ids].sort()) === JSON.stringify([U(1), U(3), U(4)].sort())
    && JSON.stringify(propostas[1].mudar) === JSON.stringify({ responsavel: 'Vitória', prioridade: 'alta' }) && /1 tarefa de admissão fica de fora/.test(r2) && /tela Admissões/.test(r2)
    && /Thalia → Vitória/.test(r2) && /prioridade média → alta/.test(r2), r2);
  chk('responsável novo na que nasce de obrigação e de tarefa recorrente: diz onde trocar de vez', /1 vem de obrigação fiscal: a próxima nasce com o responsável da obrigação — pra ficar com Vitória de vez, troque na tela Obrigações fiscais/.test(r2)
    && /1 vem de tarefa recorrente: a próxima nasce com o responsável de lá/.test(r2) && !/obrigação fiscal/.test(r1), r2);
  const r3 = await nova().propor_alterar_tarefas({ titulo: 'Admissão', novo_prazo: '2026-10-20' });
  chk('só a da admissão: não propõe e diz onde mudar', /fica de fora/.test(r3) && /Nada foi proposto/.test(r3) && propostas.length === 2, r3);
  await nova().propor_alterar_tarefas({ titulo: 'Admissão', nova_prioridade: 'baixa' });
  chk('só a prioridade: a da admissão entra (a ficha refaz só o prazo e o responsável)', propostas.length === 3 && JSON.stringify(propostas[2].ids) === JSON.stringify([U(2)]));
  propostas.pop();
  const r4 = await nova().propor_alterar_tarefas({ pessoa: 'Thalia', titulo: 'EFD', novo_prazo: '2026-10-14' });
  chk('a que já está com o prazo novo não entra; a concluída também não', propostas.length === 3 && JSON.stringify(propostas[2].ids) === JSON.stringify([U(3)]) && /1 tarefa já está assim/.test(r4), r4);
  chk('sem dizer o que muda, data que não existe, pessoa ou prioridade fora da lista, sem dizer quais: não propõe',
    /Diga o que muda/.test(await nova().propor_alterar_tarefas({ titulo: 'EFD' })) && /AAAA-MM-DD/.test(await nova().propor_alterar_tarefas({ titulo: 'EFD', novo_prazo: '2026-02-30' }))
    && /fora da equipe/.test(await nova().propor_alterar_tarefas({ titulo: 'EFD', novo_responsavel: 'Luana' })) && /alta, media ou baixa/.test(await nova().propor_alterar_tarefas({ titulo: 'EFD', nova_prioridade: 'máxima' }))
    && /Diga quais tarefas/.test(await nova().propor_alterar_tarefas({ novo_prazo: '2026-10-20' })) && propostas.length === 3);
  chk('prazo novo num sábado: a resposta avisa', /cai num sábado/.test(await nova().propor_alterar_tarefas({ titulo: 'EFD', pessoa: 'Thalia', novo_prazo: '2026-10-17' }))
    && !/cai num/.test(r1) && propostas.length === 4, '');
  propostas.pop();
  const r5 = await nova().propor_alterar_tarefas({ titulo: 'EFD', pessoa: 'Thalia', novo_responsavel: 'ambos' });
  chk('"Ambos" vale como responsável novo (Samuel e Diego)', propostas.length === 4 && propostas[3].mudar.responsavel === 'Ambos', r5);
  const fs = nova();
  await fs.propor_alterar_tarefas({ titulo: 'EFD', pessoa: 'Thalia', nova_prioridade: 'baixa' });
  chk('uma proposta por pergunta também aqui', /Já há uma proposta nesta pergunta/.test(await fs.propor_concluir_tarefas({ titulo: 'EFD' })) && propostas.length === 5);
  const r6 = await nova().propor_alterar_tarefas({ titulo: 'Faturar: 2 EMISSÕES', novo_prazo: '2026-10-16', mensagem: '  Cliente pediu\n prazo.  ' });
  chk('remarcar com a mensagem no histórico (20/10/2026): vai na proposta, numa linha, e a resposta diz', propostas.length === 6
    && JSON.stringify(propostas[5]) === JSON.stringify({ tipo: 'alterar_tarefas', ids: [U(1)], mudar: { prazo: '2026-10-16' }, mensagem: 'Cliente pediu prazo.' }) && /Com a mensagem no histórico de cada uma .*“Cliente pediu prazo\.”/.test(r6), r6);
}
{
  // a mensagem no histórico (20/10/2026, pedido da Thalia): junto da conclusão, ou sozinha (o "Registrar andamento" da Agenda)
  const U = n => '7d000000-0000-4000-8000-' + String(n).padStart(12, '0');
  const tarefas = [
    { id: U(1), cliente_id: ID_A, setor: 'fiscal', titulo: 'PGDAS', responsavel: 'Thalia', prazo: '2026-10-01', status: 'pendente' },
    { id: U(2), cliente_id: ID_B, setor: 'fiscal', titulo: 'PGDAS', responsavel: 'Thalia', prazo: '2026-10-01', status: 'pendente' },
    { id: U(3), cliente_id: ID_A, setor: 'fiscal', titulo: 'PGDAS', responsavel: 'Thalia', prazo: '2026-09-01', status: 'concluida' }];
  const propostas = [];
  const nova = () => criarFerramentas({ banco: bancoFalso({ tarefas }).banco, hoje: '2026-10-20', usuario: { email: 'fiscal@macedoereis.com.br', nome: 'Thalia' }, aoPropor: a => propostas.push(a) });
  const c = await nova().propor_concluir_tarefas({ empresa: ID_A, titulo: 'PGDAS', mensagem: 'DAS enviado por WhatsApp.' });
  chk('concluir com a mensagem: vai na proposta; a resposta diz que vai no histórico (e que nada foi concluído)', propostas.length === 1
    && JSON.stringify(propostas[0]) === JSON.stringify({ tipo: 'concluir_tarefas', ids: [U(1)], mensagem: 'DAS enviado por WhatsApp.' })
    && /“DAS enviado por WhatsApp\.”/.test(c) && /com a mensagem no histórico \(não diga que já foi\)/.test(c) && /Nada foi concluído ainda/.test(c), c);
  await nova().propor_concluir_tarefas({ empresa: ID_A, titulo: 'PGDAS', mensagem: '   ' });
  chk('mensagem em branco: a proposta vai sem ela', propostas.length === 2 && !('mensagem' in propostas[1]), JSON.stringify(propostas[1]));
  const r = await nova().propor_registrar_historico({ titulo: 'pgdas', atrasadas: true, mensagem: ' Aguardando o\nfaturamento ' });
  chk('registrar: as abertas que batem, com a mensagem numa linha; diz que nenhuma tarefa muda', propostas.length === 3
    && JSON.stringify(propostas[2]) === JSON.stringify({ tipo: 'registrar_historico', ids: [U(1), U(2)], mensagem: 'Aguardando o faturamento' })
    && /botão "Registrar"/.test(r) && /nenhuma tarefa muda/.test(r) && /A mensagem: “Aguardando o faturamento”/.test(r) && /LOJA DA ESQUINA LTDA · prazo 01\/10\/2026 · Thalia/.test(r), r);
  chk('registrar sem a mensagem, sem dizer quais ou sem tarefa aberta: não propõe', /Diga a mensagem/.test(await nova().propor_registrar_historico({ titulo: 'PGDAS' }))
    && /Diga quais tarefas/.test(await nova().propor_registrar_historico({ mensagem: 'x' })) && /Nenhuma tarefa aberta/.test(await nova().propor_registrar_historico({ titulo: 'GIA', mensagem: 'x' }))
    && propostas.length === 3);
  const fs = nova();
  await fs.propor_registrar_historico({ ids: [U(2)], mensagem: 'Cliente não mandou as notas.' });
  chk('uma proposta por pergunta', /Já há uma proposta nesta pergunta/.test(await fs.propor_concluir_tarefas({ ids: [U(2)] })) && propostas.length === 4);
  chk('a etapa e o prompt: junto da conclusão ou da mudança, a mensagem; sem mudar nada, o registrar; anotar uma tarefa nova é criar',
    descreverEtapa('propor_registrar_historico') === 'Preparando a mensagem pro histórico'
    && /junto da conclusão ou da mudança, vai em mensagem, na mesma proposta; sem concluir nem mudar nada, propor_registrar_historico/.test(INSTRUCOES)
    && /só com o que ela disse — sem inventar detalhe/.test(INSTRUCOES) && /Pediram pra criar uma tarefa nova \(anotar algo pra fazer num dia, sem hora pra avisar\): propor_criar_tarefa/.test(INSTRUCOES));
}
console.log('O vigia (o que o banco achou de desencontrado ou parado):');
{
  const V = n => '7b000000-0000-4000-8000-' + String(n).padStart(12, '0');
  const vigia_achados = [
    { id: V(1), regra: 'cliente_sem_obrigacao', titulo: 'LOJA DA ESQUINA LTDA sem nenhuma obrigação fiscal cadastrada', detalhe: 'Cliente da carteira (Simples Nacional) sem obrigação ativa.', setor: 'fiscal', responsavel: 'Thalia', gravidade: 'media', so_socios: false, cliente_id: ID_A, situacao: 'aberto' },
    { id: V(2), regra: 'admissao_nao_registrada', titulo: 'Admissão de FULANA (LOJA DA ESQUINA LTDA) ainda não registrada', detalhe: 'Começou a trabalhar em 01/10/2026.', setor: 'dp', responsavel: 'Vitória', gravidade: 'alta', so_socios: false, cliente_id: ID_A, situacao: 'aberto' },
    { id: V(3), regra: 'cliente_sem_cobranca', titulo: 'LOJA DA ESQUINA LTDA está na carteira e não tem cobrança', detalhe: 'Conta Azul sem receita.', setor: 'financeiro', responsavel: 'Samuel', gravidade: 'media', so_socios: true, cliente_id: ID_A, situacao: 'aberto' },
    { id: V(4), regra: 'reforma_prazo', titulo: 'Opção do IBS/CBS por fora: faltam 15 dias', detalhe: 'Prazo 30/10/2026.', setor: 'fiscal', responsavel: 'Ambos', gravidade: 'media', so_socios: false, cliente_id: null, situacao: 'aberto' },
    { id: V(5), regra: 'tarefa_responsavel', titulo: 'Tarefa sem responsável: GIA', detalhe: 'prazo 10/10/2026', setor: 'fiscal', responsavel: 'Thalia', gravidade: 'baixa', so_socios: false, cliente_id: null, situacao: 'resolvido' }];
  const { banco, log } = bancoFalso({ extras: { vigia_achados } });
  const propostas = [];
  const nova = usuario => criarFerramentas({ banco, hoje: '2026-10-15', usuario, aoPropor: a => propostas.push(a) });
  const THALIA = { email: 'fiscal@macedoereis.com.br', nome: 'Thalia', socio: false }, SAMUEL = { email: 'financeiro@macedoereis.com.br', nome: 'Samuel', socio: true };
  const r1 = await nova(THALIA).propor_ver_vigia({});
  chk('vigia: sem pessoa, o cartão de quem pergunta (só as abertas dela), sem o que é dos sócios', JSON.stringify(propostas[0]) === JSON.stringify({ tipo: 'vigia', ver: 'meus', pessoa: 'Thalia' })
    && /1 achado aberto de Thalia/.test(r1) && log.some(x => x.caminho.startsWith('vigia_achados?') && x.caminho.includes('so_socios=eq.false') && x.caminho.includes('responsavel=ilike.Thalia')), r1);
  const r2 = await nova(SAMUEL).propor_ver_vigia({});
  const filtroSocio = log.filter(x => x.caminho.startsWith('vigia_achados?')).pop().caminho;
  chk('vigia: o sócio leva o "Ambos", o da Edna e o sem dono, e vê o do Conta Azul', JSON.stringify(propostas[1]) === JSON.stringify({ tipo: 'vigia', ver: 'meus', pessoa: 'Samuel' })
    && decodeURIComponent(filtroSocio).includes('responsavel.ilike.ambos,responsavel.ilike.edna,responsavel.is.null') && !filtroSocio.includes('so_socios') && /2 achados abertos de Samuel/.test(r2), r2);
  const r3 = await nova(THALIA).propor_ver_vigia({ pessoa: 'todos', setor: 'fiscal' });
  chk('vigia: de todos num setor', JSON.stringify(propostas[2]) === JSON.stringify({ tipo: 'vigia', ver: 'todos', setor: 'fiscal' }) && /2 achados abertos no setor fiscal/.test(r3), r3);
  chk('vigia: a resposta leva os grupos do cartão (o nome de cada regra), pra falar do que não leu sem supor',
    r3.includes('(Clientes sem obrigação fiscal: 1 · Prazo da opção da Reforma: 1)') && /sem supor de que empresa ou pessoa/.test(r3), r3);
  chk('vigia: pessoa fora da equipe, setor que não existe e nada aberto não propõem', /fora da equipe/.test(await nova(THALIA).propor_ver_vigia({ pessoa: 'Luana' }))
    && /Setor:/.test(await nova(THALIA).propor_ver_vigia({ setor: 'compras' })) && /nada a mostrar/.test(await nova(THALIA).propor_ver_vigia({ pessoa: 'Adaini' })) && propostas.length === 3);
  const c = await nova(THALIA).consultar({ tabela: 'vigia_achados', filtros: [{ coluna: 'situacao', op: '=', valor: 'aberto' }] });
  chk('consultar o vigia: quem não é sócio não lê o que usa o Conta Azul (filtro fixo, mesmo sem login)', /3 linha\(s\)/.test(c) && !/não tem cobrança/.test(c), c);
  chk('consultar o vigia: e a nota de que os só dos sócios ficaram de fora (não é "nenhum"); o sócio não leva a nota', /só os sócios veem\.$/.test(c)
    && !/só os sócios veem/.test(await nova(SAMUEL).consultar({ tabela: 'vigia_achados', filtros: [{ coluna: 'situacao', op: '=', valor: 'aberto' }] }))
    && !/só os sócios veem/.test(await nova(THALIA).consultar({ tabela: 'tarefas' })), c.split('\n').pop());
  chk('o cartão do vigia pra quem não é sócio: a mesma nota', /só os sócios veem\.$/.test(r1) && /só os sócios veem\.$/.test(r3) && !/só os sócios veem/.test(r2));
  const v = await nova(SAMUEL).ver_empresa({ empresa: ID_A });
  chk('ver_empresa: o que o vigia achou dela, aberto, com o urgente marcado', /O vigia \(a conferir\): .*Admissão de FULANA .*\(URGENTE\)/.test(v) && /não tem cobrança/.test(v) && !/GIA/.test(v), v.split('\n').pop());
}
chk('etapas da tela: o que ele está fazendo, em português', descreverEtapa('consultar', { tabela: 'cobrancas_mensais' }) === 'Consultando os boletos' && descreverEtapa('agenda', { pessoa: 'Thalia' }) === 'Olhando a agenda de Thalia'
  && descreverEtapa('buscar_empresa', { termo: 'Loja' }) === 'Procurando "Loja" no cadastro' && descreverEtapa('perguntar_reforma', {}) === 'Perguntando à base da Reforma');

console.log('O laço do modelo com resposta pronta:');
{
  let chamadas = 0;
  const chamar = async () => { chamadas++; return { stop_reason: 'tool_use', content: [{ type: 'tool_use', id: 'u1', name: 'perguntar_reforma', input: { pergunta: 'p' } }], usage: { input_tokens: 5, output_tokens: 3 }, _modelo: 'm' }; };
  const etapas = [];
  const res = await responder({ chamar, sistema: [], definicoes: [], ferramentas: { perguntar_reforma: async () => ({ final: true, texto: 'Resposta da Reforma.', cortada: true }) },
    mensagem: 'oi', aoEtapa: e => etapas.push(e), descrever: n => 'etapa de ' + n });
  chk('a ferramenta com { final } encerra sem outra rodada; descrição própria da etapa', chamadas === 1 && res.final === true && res.texto === 'Resposta da Reforma.' && res.cortada === true && etapas[0] === 'etapa de perguntar_reforma');
  let n2 = 0, visto = null;
  const chamar2 = async c => { n2++; if (n2 === 1) return { stop_reason: 'tool_use', content: [{ type: 'tool_use', id: 'a', name: 'perguntar_reforma', input: {} }, { type: 'tool_use', id: 'b', name: 'agenda', input: {} }], usage: {} };
    visto = c.messages.at(-1).content.map(x => x.content).join('|'); return { stop_reason: 'end_turn', content: [{ type: 'text', text: 'Juntei as duas.' }], usage: {} }; };
  const res2 = await responder({ chamar: chamar2, sistema: [], definicoes: [], ferramentas: { perguntar_reforma: async () => ({ final: true, texto: 'Parte da Reforma.' }), agenda: async () => 'Parte da agenda.' }, mensagem: 'oi' });
  chk('pedida junto com outra ferramenta, a resposta pronta volta como texto e o modelo junta tudo', n2 === 2 && !res2.final && res2.texto === 'Juntei as duas.' && visto === 'Parte da Reforma.|Parte da agenda.', visto);
  let n3 = 0, visto3 = null;
  const chamar3 = async c => { n3++; if (n3 === 1) return { stop_reason: 'tool_use', content: [{ type: 'tool_use', id: 'a', name: 'perguntar_reforma', input: {} }, { type: 'tool_use', id: 'b', name: 'agenda', input: {} }], usage: {} };
    visto3 = c.messages.at(-1).content[0].content; return { stop_reason: 'end_turn', content: [{ type: 'text', text: 'ok' }], usage: {} }; };
  await responder({ chamar: chamar3, sistema: [], definicoes: [], mensagem: 'oi',
    ferramentas: { perguntar_reforma: async () => ({ final: true, texto: 'R [regra X].', comoTexto: 'Mantenha as fontes:\nR [regra X].' }), agenda: async () => 'A.' } });
  chk('com o comoTexto, é ele que o modelo lê (o recado de manter as fontes)', visto3 === 'Mantenha as fontes:\nR [regra X].', visto3);
}

console.log('O servidor:');
const ENV = { SUPABASE_URL: 'https://banco.teste', SUPABASE_SERVICE_ROLE_KEY: 'servico', SUPABASE_ANON_KEY: 'anon', ANTHROPIC_API_KEY: 'k' };
const AGORA = new Date('2026-10-14T15:00:00Z');
const PEDIDO = '44444444-4444-4444-8444-444444444444';
function servidorFalso({ contagem = 0, rodando = 0, reformaSse = null, avaliacao = null, caVendas = null } = {}) {
  const log = [], linhas = [];
  // a função ca-vendas (a conferência dos boletos): as respostas na ordem, [status, corpo]; sem roteiro, nada vence lá
  const caResp = caVendas ? caVendas.slice() : [];
  const json = (x, h = {}, status = 200) => new Response(JSON.stringify(x), { status, headers: { 'Content-Type': 'application/json', ...h } });
  const f = async (url, o = {}) => {
    const u = String(url), metodo = o.method || 'GET';
    log.push({ url: u, metodo, corpo: o.body ? JSON.parse(o.body) : null, headers: o.headers || {} });
    if (u.includes('/auth/v1/user')) {
      const t = (o.headers.Authorization || '').slice(7);
      return t === 'jwt-samuel' ? json({ email: 'Financeiro@macedoereis.com.br' }) : t === 'jwt-thalia' ? json({ email: 'fiscal@macedoereis.com.br' }) : t === 'jwt-fora' ? json({ email: 'x@gmail.com' }) : new Response('{}', { status: 401 });
    }
    if (u.includes('/rest/v1/assistente_chat') && metodo === 'POST') {
      const l = { ...JSON.parse(o.body), criado_em: '2026-10-14T15:00:00.1+00:00' };
      if (!l.id) l.id = '55555555-5555-4555-8555-555555555555';
      if (linhas.some(x => x.id === l.id)) return new Response('{"code":"23505"}', { status: 409 });
      linhas.push(l);
      return json([{ id: l.id, criado_em: l.criado_em }], {}, 201);
    }
    if (u.includes('/rest/v1/assistente_chat') && metodo === 'GET') {
      const n = u.includes('situacao=eq.rodando') ? rodando : contagem;
      return json([], { 'Content-Range': (n ? '0-0/' : '*/') + n });
    }
    if (u.includes('/rest/v1/assistente_chat') && metodo === 'PATCH' && JSON.parse(o.body).situacao === 'rodando') return json(avaliacao ? [avaliacao] : []);
    if (u.includes('/rest/v1/assistente_chat') && metodo === 'PATCH') {
      const id = new URL(u).searchParams.get('id').slice(3);
      const l = linhas.find(x => x.id === id) || (avaliacao && avaliacao.id === id ? avaliacao : null);
      if (l) Object.assign(l, JSON.parse(o.body));
      return new Response(null, { status: 204 });
    }
    if (u.includes('/rest/v1/rt_chat') && metodo === 'POST') return json([{ id: '66666666-6666-4666-8666-666666666666' }], {}, 201);
    if (u.includes('/functions/v1/reforma-chat')) {
      const corpo = JSON.parse(o.body);
      if (corpo.avaliacao) return json({ resposta: 'Resposta da Reforma (avaliação).' });
      const bytes = new TextEncoder().encode(reformaSse || ('data: ' + JSON.stringify({ tipo: 'etapa', texto: 'Lendo M07-RED60' }) + '\n\n' + 'data: ' + JSON.stringify({ tipo: 'resposta', texto: 'Por fora [regra X] — ação.', cortada: false }) + '\n\n'));
      return new Response(new ReadableStream({ start(c) { for (let i = 0; i < bytes.length; i += 9) c.enqueue(bytes.slice(i, i + 9)); c.close(); } }), { headers: { 'Content-Type': 'text/event-stream' } });
    }
    if (u.includes('/rest/v1/clientes')) return json(CLIENTES.filter(c => u.includes(c.id) || !u.includes('id=eq.')));
    if (u.includes('/rest/v1/rt_casos')) return json([{ id: CASO, cliente_id: ID_A }]);
    if (u.includes('/rest/v1/cobrancas_mensais')) return json([{ competencia: '2026-10', valor: 450, status: 'enviado', cliente_id: ID_A }], { 'Content-Range': '0-0/1' });
    if (u.includes('/rest/v1/ca_parcelas')) return json([{ descricao: 'Honorários', total: 100 }], { 'Content-Range': '0-0/1' });
    if (u.includes('/rest/v1/cobrancas_config')) return json([]);
    if (u.includes('/functions/v1/ca-vendas')) { const [st, corpo] = caResp.shift() || [200, { meses: ['2026-11'], itens: [], soltas: [] }]; return json(corpo, {}, st); }
    if (u.includes('/rest/v1/tarefas')) return json([{ id: '7a000000-0000-4000-8000-000000000001' }], { 'Content-Range': '0-0/3' });
    return new Response('?', { status: 404 });
  };
  return { f, log, linhas };
}
const pedido = (corpo, jwt = 'jwt-samuel', extra = {}) => new Request('https://funcao.teste/assistente', { method: 'POST',
  headers: { 'Content-Type': 'application/json', ...(jwt ? { Authorization: 'Bearer ' + jwt } : {}), origin: 'https://site.teste', ...extra }, body: JSON.stringify(corpo) });
const final = texto => async () => ({ stop_reason: 'end_turn', content: [{ type: 'text', text: texto }], usage: { input_tokens: 10, output_tokens: 5 }, _modelo: 'modelo-teste' });
const roteiro = passos => { let i = 0; return async corpo => { const p = passos[Math.min(i++, passos.length - 1)]; return typeof p === 'function' ? p(corpo) : p; }; };
const usarFerramenta = (name, input) => ({ stop_reason: 'tool_use', content: [{ type: 'tool_use', id: 'u' + name, name, input }], usage: { input_tokens: 10, output_tokens: 5 }, _modelo: 'modelo-teste' });
{
  const { f } = servidorFalso();
  const srv = criarServidor({ env: k => ENV[k], fetch: f, agora: () => AGORA, chamar: final('ok') });
  const op = await srv(new Request('https://funcao.teste/assistente', { method: 'OPTIONS', headers: { origin: 'https://site.teste' } }));
  chk('OPTIONS: CORS', op.status === 200 && op.headers.get('Access-Control-Allow-Origin') === 'https://site.teste');
  chk('sem login: 401; chave pública: 401', (await srv(pedido({ pergunta: 'oi' }, null))).status === 401 && (await srv(pedido({ pergunta: 'oi' }, 'anon'))).status === 401);
  chk('e-mail de fora do escritório: 403', (await srv(pedido({ pergunta: 'oi' }, 'jwt-fora'))).status === 403);
  chk('pergunta vazia: 400; grande demais: 413', (await srv(pedido({ pergunta: ' ' }))).status === 400 && (await srv(pedido({ pergunta: 'oi' }, 'jwt-samuel', { 'content-length': '300000' }))).status === 413);
}
{
  const { f, log, linhas } = servidorFalso();
  let corpoModelo = null;
  const chamar = roteiro([c => { corpoModelo = c; return usarFerramenta('consultar', { tabela: 'cobrancas_mensais' }); }, { stop_reason: 'end_turn', content: [{ type: 'text', text: 'Um boleto em aberto.' }], usage: { input_tokens: 10, output_tokens: 5 }, _modelo: 'modelo-teste' }]);
  const srv = criarServidor({ env: k => ENV[k], fetch: f, agora: () => AGORA, chamar });
  const r = await srv(pedido({ pergunta: 'Quais boletos estão em aberto?', pedido: PEDIDO, conversa: PEDIDO, historico: [{ pergunta: 'a', resposta: 'b' }],
    contexto: { pagina: { caminho: 'financeiro-boletos.html', nome: 'Boletos', setor: 'financeiro' }, cliente_id: ID_A } }));
  const j = await r.json();
  chk('resposta sem fluxo (JSON)', r.status === 200 && j.resposta === 'Um boleto em aberto.', JSON.stringify(j));
  const aberta = log.find(x => x.metodo === 'POST' && x.url.includes('assistente_chat'));
  chk('a linha nasce com o id que a tela mandou, a página e a empresa aberta', aberta && aberta.corpo.id === PEDIDO && aberta.corpo.situacao === 'rodando' && aberta.corpo.pagina === 'financeiro-boletos.html' && aberta.corpo.cliente_id === ID_A);
  const msg = corpoModelo.messages[corpoModelo.messages.length - 1].content.map(b => b.text).join('');
  chk('o contexto da pergunta: o dia, quem pergunta (sócio), a tela e a empresa aberta', /Hoje: quarta-feira, 14\/10\/2026, 12:00 em Brasília \(semana de 12\/10\/2026 a 18\/10\/2026\)/.test(msg) && /Quem pergunta: Samuel \(financeiro@macedoereis.com.br\), sócio/.test(msg)
    && /Tela aberta: Boletos — financeiro-boletos.html \(setor financeiro\)/.test(msg) && /Empresa aberta na tela: LOJA DA ESQUINA LTDA/.test(msg) && /Quais boletos estão em aberto\?$/.test(msg), msg);
  chk('o histórico vai antes da pergunta; o sistema vai com cache de 1 hora', corpoModelo.messages[0].content === 'a' && corpoModelo.system[0].cache_control.ttl === '1h');
  const dados = log.filter(x => x.url.includes('/rest/v1/') && !x.url.includes('assistente_chat'));
  chk('os dados são lidos com o login de quem pergunta (as regras do banco valem)', dados.length > 0 && dados.every(x => x.headers.Authorization === 'Bearer jwt-samuel' && x.headers.apikey === 'anon'));
  chk('o histórico é gravado com a chave de servidor, com a resposta, os tokens e a etapa', log.filter(x => x.url.includes('assistente_chat')).every(x => x.headers.Authorization === 'Bearer servico')
    && linhas[0].situacao === 'ok' && linhas[0].resposta === 'Um boleto em aberto.' && linhas[0].tokens_saida === 10 && linhas[0].etapas[0].ferramenta === 'consultar');
}
{
  // a conversa que passou de um dia pro outro (a aba ficou aberta): a pergunta de outro dia vai com a data em que foi feita,
  // pro modelo não tomar o "amanhã" dela por erro (16/10/2026)
  const { f } = servidorFalso();
  let corpoModelo = null;
  const srv = criarServidor({ env: k => ENV[k], fetch: f, agora: () => AGORA, chamar: async c => { corpoModelo = c; return final('Hoje é 14/10/2026.')(); } });
  const r = await srv(pedido({ pergunta: 'Que dia é hoje?', historico: [
    { pergunta: 'Coloque essa tarefa para amanhã', resposta: 'Amanhã, 13/10/2026.', em: '2026-10-13T01:44:57Z' },
    { pergunta: 'E agora?', resposta: 'Nada.', em: '2026-10-14T13:10:00Z' },
    { pergunta: 'Sem hora', resposta: 'ok' }] }));
  const ms = corpoModelo ? corpoModelo.messages : [];
  chk('pergunta anterior de outro dia: vai com a data e a hora em que foi feita (Brasília); a do mesmo dia e a sem hora, como vieram',
    r.status === 200 && ms[0].content === '[Pergunta feita em segunda-feira, 12/10/2026, às 22:44] Coloque essa tarefa para amanhã' && ms[1].content === 'Amanhã, 13/10/2026.'
    && ms[2].content === 'E agora?' && ms[4].content === 'Sem hora', JSON.stringify(ms.slice(0, 5).map(m => m.content)));
}
{
  const { f } = servidorFalso({ contagem: LIMITE_DIA + 1 });
  const r = await criarServidor({ env: k => ENV[k], fetch: f, agora: () => AGORA, chamar: final('x') })(pedido({ pergunta: 'Mais uma?' }));
  chk('limite do dia: 429, com a mensagem pro usuário', r.status === 429 && /limite de 80 perguntas por dia/.test((await r.json()).erro));
  const { f: f2 } = servidorFalso({ rodando: 3 });
  chk('perguntas demais rodando: 429', (await criarServidor({ env: k => ENV[k], fetch: f2, agora: () => AGORA, chamar: final('x') })(pedido({ pergunta: 'E essa?' }))).status === 429);
  const { f: f3, linhas } = servidorFalso();
  const srv = criarServidor({ env: k => ENV[k], fetch: f3, agora: () => AGORA, chamar: final('x') });
  await srv(pedido({ pergunta: 'Uma', pedido: PEDIDO }));
  const rep = await srv(pedido({ pergunta: 'Uma', pedido: PEDIDO }));
  chk('o mesmo id de pergunta duas vezes: 409, sem rodar de novo', rep.status === 409 && linhas.length === 1);
}
{
  // fluxo: a pergunta da Reforma vai pro chat da Reforma com o login de quem pergunta; as etapas de lá aparecem aqui
  const { f, log, linhas } = servidorFalso();
  const trabalhos = [];
  const chamar = roteiro([usarFerramenta('perguntar_reforma', { pergunta: 'A LOJA DA ESQUINA pode optar por fora?' })]);
  const srv = criarServidor({ env: k => ENV[k], fetch: f, agora: () => AGORA, chamar, aguardar: p => trabalhos.push(p) });
  const r = await srv(pedido({ pergunta: 'Ela pode optar por fora?', fluxo: true, pedido: PEDIDO,
    contexto: { pagina: { caminho: 'fiscal-reforma.html', nome: 'Reforma', setor: 'fiscal' }, caso_id: CASO, tela: { input: { anexo: 'I', receita: 1000 } } } }, 'jwt-thalia'));
  const txt = await r.text();
  const eventos = [...txt.matchAll(/data: (.*)\n\n/g)].map(m => JSON.parse(m[1]));
  chk('fluxo: a etapa nossa, a etapa da Reforma e a resposta dela, inteira', eventos.map(e => e.tipo).join() === 'etapa,etapa,resposta' && eventos[0].texto === 'Perguntando à base da Reforma'
    && eventos[1].texto === 'Lendo M07-RED60' && eventos[2].texto === 'Por fora [regra X] — ação.' && eventos[2].reforma === true, JSON.stringify(eventos));
  const ida = log.find(x => x.url.includes('/functions/v1/reforma-chat'));
  chk('o chat da Reforma recebe o login de quem pergunta, a ficha e o cálculo da tela', ida && ida.headers.Authorization === 'Bearer jwt-thalia' && ida.corpo.contexto.caso_id === CASO
    && ida.corpo.contexto.tela.input.receita === 1000 && ida.corpo.fluxo === true && ida.corpo.pergunta === 'A LOJA DA ESQUINA pode optar por fora?');
  chk('a pergunta segue no Edge Runtime (waitUntil) e a linha fecha com a resposta da Reforma', trabalhos.length === 1 && linhas[0].situacao === 'ok' && linhas[0].resposta === 'Por fora [regra X] — ação.' && linhas[0].fontes.reforma === true);
}
{
  // a proposta vai junto com a resposta (no evento e na linha do histórico); a função não grava nada nos dados
  const { f, log, linhas } = servidorFalso();
  const chamar = roteiro([usarFerramenta('propor_revisao_atrasadas', { pessoa: 'Thalia' }), { stop_reason: 'end_turn', content: [{ type: 'text', text: 'Quer passar as 3 atrasadas a limpo?' }], usage: { input_tokens: 10, output_tokens: 5 }, _modelo: 'modelo-teste' }]);
  const srv = criarServidor({ env: k => ENV[k], fetch: f, agora: () => AGORA, chamar, aguardar: p => p });
  const txt = await (await srv(pedido({ pergunta: 'Vamos ver as atrasadas da Thalia?', fluxo: true, pedido: PEDIDO }))).text();
  const ev = [...txt.matchAll(/data: (.*)\n\n/g)].map(m => JSON.parse(m[1])).find(e => e.tipo === 'resposta');
  chk('a proposta sai no evento da resposta e fica na linha (fontes.acao)', ev && JSON.stringify(ev.acao) === JSON.stringify({ tipo: 'revisar_atrasadas', pessoa: 'Thalia' })
    && JSON.stringify(linhas[0].fontes.acao) === JSON.stringify(ev.acao) && ev.texto === 'Quer passar as 3 atrasadas a limpo?', txt);
  chk('a função não grava nos dados: só lê (GET) fora do histórico', log.filter(x => x.url.includes('/rest/v1/') && !x.url.includes('assistente_chat')).every(x => x.metodo === 'GET'));
  const { f: f2 } = servidorFalso();
  const j = await (await criarServidor({ env: k => ENV[k], fetch: f2, agora: () => AGORA, chamar: final('Sem ação.') })(pedido({ pergunta: 'Oi' }))).json();
  chk('sem proposta, a resposta vai sem "acao"', j.resposta === 'Sem ação.' && !('acao' in j));
}
{
  // a tela fechou no meio (trocou de página): a pergunta segue e a resposta fica na linha
  const { f, linhas } = servidorFalso();
  const trabalhos = [];
  let solta;
  const chamar = async () => { await new Promise(r => { solta = r; }); return (await final('Chegou depois.')()); };
  const srv = criarServidor({ env: k => ENV[k], fetch: f, agora: () => AGORA, chamar, aguardar: p => trabalhos.push(p) });
  const r = await srv(pedido({ pergunta: 'Demora?', fluxo: true, pedido: PEDIDO }));
  const leitor = r.body.getReader();
  await leitor.cancel();
  await new Promise(r2 => setTimeout(r2, 10));
  solta();
  await trabalhos[0];
  chk('trocou de tela no meio: a pergunta termina e a resposta fica no histórico', linhas[0].situacao === 'ok' && linhas[0].resposta === 'Chegou depois.');
}
{
  const { f, linhas } = servidorFalso();
  const r = await criarServidor({ env: k => ENV[k], fetch: f, agora: () => AGORA, chamar: async () => { throw erroDoChat('sobrecarga', 'API 529: {"request_id":"x"}'); } })(pedido({ pergunta: 'Cheio?', fluxo: true }));
  const txt = await r.text();
  chk('erro do modelo: evento de erro em português; o detalhe e o aviso ficam na linha', /"tipo":"erro","texto":"O serviço de IA está sobrecarregado agora/.test(txt) && !/request_id/.test(txt)
    && linhas[0].situacao === 'erro' && /API 529/.test(linhas[0].erro) && /sobrecarregado/.test(linhas[0].aviso));
}
{
  // avaliação sem login: a linha "pendente" do banco; dados com a chave de servidor; sem o financeiro dos sócios
  const linhaAv = { id: '77777777-7777-4777-8777-777777777777', usuario: 'avaliacao', situacao: 'rodando', pergunta: 'E o financeiro?', pagina: 'index.html', cliente_id: null, caso_id: CASO, conversa: null };
  const { f, log } = servidorFalso({ avaliacao: linhaAv });
  const chamar = roteiro([usarFerramenta('consultar', { tabela: 'ca_parcelas' }), usarFerramenta('perguntar_reforma', { pergunta: 'E a Reforma?' })]);
  const r = await criarServidor({ env: k => ENV[k], fetch: f, agora: () => AGORA, chamar })(pedido({ avaliacao: linhaAv.id }, 'anon'));
  const j = await r.json();
  chk('avaliação: roda a linha do banco e responde', r.status === 200 && j.resposta === 'Resposta da Reforma (avaliação).' && j.reforma === true, JSON.stringify(j));
  chk('avaliação: dados com a chave de servidor, sem o financeiro dos sócios', !log.some(x => x.url.includes('ca_parcelas')) && log.filter(x => x.url.includes('/rest/v1/rt_casos')).every(x => x.headers.Authorization === 'Bearer servico'));
  chk('avaliação: a Reforma também como avaliação (linha pendente no histórico de lá)', log.some(x => x.metodo === 'POST' && x.url.includes('/rest/v1/rt_chat') && x.corpo.usuario === 'avaliacao' && x.corpo.situacao === 'pendente')
    && log.some(x => x.url.includes('/functions/v1/reforma-chat') && x.corpo.avaliacao === '66666666-6666-4666-8666-666666666666'));
  const { f: f2 } = servidorFalso({ avaliacao: null });
  chk('avaliação usada, velha ou inventada: 403', (await criarServidor({ env: k => ENV[k], fetch: f2, agora: () => AGORA, chamar: final('x') })(pedido({ avaliacao: linhaAv.id }, 'anon'))).status === 403);
}
chk('contexto: só o que a tela pode mandar', JSON.stringify(limparContexto({ pagina: { caminho: '../x.html' }, cliente_id: 'nao-uuid', caso_id: CASO, tela: { input: {} }, outro: 1 }))
  === JSON.stringify({ pagina: null, cliente_id: null, caso_id: CASO, tela: { input: {} }, comparativo_id: null }));
chk('contexto: o estudo aberto no Comparativo tributário, só com id de verdade', limparContexto({ comparativo_id: ID_A }).comparativo_id === ID_A && limparContexto({ comparativo_id: 'x' }).comparativo_id === null);
chk('página: caminho de tela do sistema, nome sem marcação, setor da lista', JSON.stringify(limparPagina({ caminho: 'clientes/editar.html', nome: 'Ficha <b>x</b>\n', setor: 'hacker' }))
  === JSON.stringify({ caminho: 'clientes/editar.html', nome: 'Ficha b x /b', setor: null }));
chk('cálculo da tela só com a ficha da Reforma', limparContexto({ tela: { input: {} } }).tela === null);
chk('histórico: até 6, cortado', limparHistorico(Array.from({ length: 9 }, () => ({ pergunta: 'p', resposta: 'r'.repeat(7000) }))).length === 6);
chk('histórico: a hora de cada pergunta, só quando é uma data ISO', (() => {
  const h = limparHistorico([{ pergunta: 'p', resposta: 'r', em: '2026-10-14T22:44:57.123Z' }, { pergunta: 'p', resposta: 'r', em: 'ontem' }, { pergunta: 'p', resposta: 'r', em: 1760000000000 },
    { pergunta: 'p', resposta: 'r', em: '2026-13-45T99:99' }, { pergunta: 'p', resposta: 'r', em: '2026-10-14T22:44:57Z' + ' '.repeat(40) }]);
  return h.length === 5 && h[0].em === '2026-10-14T22:44:57.123Z' && h.slice(1).every(x => !('em' in x)); })());
chk('marca de outro dia: de um dia anterior, com o dia da semana, a data e a hora de Brasília; do mesmo dia, de um dia adiante ou sem hora, nada',
  marcaOutroDia('2026-10-15T01:44:57Z', '2026-10-16') === '[Pergunta feita em quarta-feira, 14/10/2026, às 22:44] '
  && marcaOutroDia('2026-10-16T12:00:00Z', '2026-10-16') === '' && marcaOutroDia('2026-10-17T12:00:00Z', '2026-10-16') === ''
  && marcaOutroDia('', '2026-10-16') === '' && marcaOutroDia(undefined, '2026-10-16') === '' && marcaOutroDia('x', '2026-10-16') === '', marcaOutroDia('2026-10-15T01:44:57Z', '2026-10-16'));
chk('o dia no fuso de Brasília', diaBR(new Date('2026-10-15T02:30:00Z')) === '2026-10-14');
chk('o preâmbulo sem tela nem pessoa (avaliação)', preambulo({ hoje: '2026-10-18' }) === '[Contexto do sistema] Hoje: domingo, 18/10/2026 (semana de 12/10/2026 a 18/10/2026).\n\n');

console.log('Os arquivos da empresa (o Drive, só leitura):');
{
  chk('a pasta pelo endereço do cadastro', pastaDaUrl('https://drive.google.com/drive/folders/1AbC_def-GHIjkl?usp=sharing') === '1AbC_def-GHIjkl' && pastaDaUrl('https://exemplo.com/x') === null && pastaDaUrl(null) === null);
  chk('as palavras: sem acento, sem as miúdas (o "das" fica), o mês também pelo número', JSON.stringify(palavrasDe('Guia do DAS de Setembro')) === JSON.stringify([['guia'], ['das'], ['setembro', 'set', '09']]));
  const A = (nome, pasta, modificado) => ({ nome, pasta, modificado, link: 'https://drive.google.com/file/d/' + nome.replace(/\W/g, '') });
  const lista = [A('Contrato Social.pdf', '', '2026-03-01T10:00:00Z'), A('DAS 09-2026.pdf', 'FISCAL / 2026', '2026-10-05T10:00:00Z'), A('RG.jpg', 'DOC SÓCIO', '2026-01-10T10:00:00Z'),
    A('Alteração contratual - contrato.pdf', 'PROCESSOS', '2026-06-01T10:00:00Z'), A('Planilha.xlsx', 'CONTÁBIL / contratos', '2026-09-01T10:00:00Z')];
  const nomes = r => r.achados.map(a => a.nome).join(' | ');
  chk('a busca: sem acento e sem maiúscula; o mês por extenso acha o número', nomes(filtrarArquivos(lista, 'CONTRATO social')) === 'Contrato Social.pdf' && nomes(filtrarArquivos(lista, 'das setembro 2026')) === 'DAS 09-2026.pdf');
  chk('a busca: o caminho conta (a pasta DOC SÓCIO)', nomes(filtrarArquivos(lista, 'socio')) === 'RG.jpg');
  chk('a busca: quem tem a palavra no nome vem antes de quem só tem na pasta', nomes(filtrarArquivos(lista, 'contrato')) === 'Alteração contratual - contrato.pdf | Contrato Social.pdf | Planilha.xlsx', nomes(filtrarArquivos(lista, 'contrato')));
  chk('sem palavra: os mais recentes, até o limite', nomes(filtrarArquivos(lista, '', { limite: 2 })) === 'DAS 09-2026.pdf | Planilha.xlsx' && filtrarArquivos(lista, '').total === 5);
  // o Drive falso: a raiz com 45 subpastas (2 consultas no segundo nível), uma delas com uma sub-subpasta, arquivos e um XML
  const PASTA = 'application/vnd.google-apps.folder';
  const R = 'RAIZ_DA_EMPRESA_1', sub = i => 'SUBPASTA_' + String(i).padStart(4, '0');
  const itens = [...Array.from({ length: 45 }, (_, i) => ({ id: sub(i), name: i === 0 ? 'FISCAL' : 'PASTA ' + i, mimeType: PASTA, parents: [R] })),
    { id: 'NETA_DA_RAIZ_1', name: '2026', mimeType: PASTA, parents: [sub(0)] },
    { id: 'ARQUIVO_RAIZ_1', name: 'Contrato Social.pdf', mimeType: 'application/pdf', parents: [R], modifiedTime: '2026-03-01T10:00:00Z', size: '1200', webViewLink: 'https://drive.google.com/file/d/ARQUIVO_RAIZ_1/view' },
    { id: 'ARQUIVO_NETA_1', name: 'DAS 09-2026.pdf', mimeType: 'application/pdf', parents: ['NETA_DA_RAIZ_1'], modifiedTime: '2026-10-05T10:00:00Z', webViewLink: 'https://drive.google.com/file/d/ARQUIVO_NETA_1/view' },
    { id: 'NOTA_XML_000001', name: 'NFe123.xml', mimeType: 'text/xml', parents: ['NETA_DA_RAIZ_1'] }];
  const pedidos = [];
  const fetchFalso = async (url, op = {}) => {
    if (String(url).startsWith('https://oauth2.googleapis.com/token')) { pedidos.push({ token: true, corpo: String(op.body) }); return { ok: true, json: async () => ({ access_token: 'acesso-1', expires_in: 3600 }) }; }
    const q = new URL(url).searchParams.get('q');
    const pais = [...q.matchAll(/'([^']+)' in parents/g)].map(m => m[1]);
    const soPastas = q.includes("mimeType = '" + PASTA + "'");
    pedidos.push({ q, pais: pais.length, auth: op.headers && op.headers.Authorization });
    const files = itens.filter(x => x.parents.some(p => pais.includes(p)) && (soPastas ? x.mimeType === PASTA : x.mimeType !== PASTA && !q.includes("mimeType != '" + x.mimeType + "'")));
    return { ok: true, json: async () => ({ files }) };
  };
  const env = k => ({ GOOGLE_OAUTH_CLIENT_ID: 'cliente', GOOGLE_OAUTH_CLIENT_SECRET: 'segredo', GOOGLE_OAUTH_REFRESH_TOKEN: 'renovar' })[k];
  const dr = criarDrive({ fetch: fetchFalso, env });
  const arv = await dr.arvore(R);
  const listas = pedidos.filter(p => !p.token);
  chk('o Drive: a autorização uma vez só (o token do "Registrar processo"), o acesso em cada consulta', pedidos.filter(p => p.token).length === 1 && /refresh_token=renovar/.test(pedidos[0].corpo)
    && listas.every(p => p.auth === 'Bearer acesso-1'), JSON.stringify(pedidos.slice(0, 2)));
  chk('o Drive: as subpastas nível por nível, até 40 por consulta', listas.every(p => p.pais <= 40) && listas.filter(p => p.q.includes("mimeType = '")).length === 4 && arv.pastas === 47,
    listas.map(p => p.pais + (p.q.includes("mimeType = '") ? 'p' : 'a')).join(','));
  chk('o Drive: os arquivos com o caminho da pasta, sem as notas em XML', arv.arquivos.map(a => a.nome + '@' + (a.pasta || 'raiz')).sort().join() === 'Contrato Social.pdf@raiz,DAS 09-2026.pdf@FISCAL / 2026'
    && arv.arquivos.find(a => a.nome === 'Contrato Social.pdf').tamanho === 1200, JSON.stringify(arv.arquivos));
  chk('o Drive: sem os segredos, não está configurado; pasta inválida não consulta', !criarDrive({ fetch: fetchFalso, env: () => null }).configurado() && dr.configurado()
    && /inválida/.test(await erroAsync(() => dr.arvore("x' or 1=1"))));

  // a ferramenta: a pasta do cadastro, as guias arquivadas e o cartão
  const CL = [{ ...CLIENTES[0], drive_folder_url: 'https://drive.google.com/drive/folders/' + R }, CLIENTES[1]];
  const OBR = '44444444-4444-4444-8444-444444444444';
  const { banco } = bancoFalso({ extras: { clientes: CL, obrigacoes_fiscais: [{ id: OBR, nome: 'PGDAS' }], vigia_achados: [{ regra: 'tarefa_sem_responsavel', situacao: 'aberto', so_socios: false, responsavel: 'Thalia', setor: 'fiscal' }],
    guias_arquivadas: [{ cliente_id: ID_A, obrigacao_id: OBR, competencia: '09-2026', nome_arquivo: 'PGDAS 09-2026 LOJA.pdf', drive_file_url: 'https://drive.google.com/file/d/GUIA1/view', criado_em: '2026-10-08T12:00:00Z' }] } });
  let raizPedida = null;
  const driveFalso = { configurado: () => true, arvore: async r => { raizPedida = r; return { arquivos: arv.arquivos, pastas: 47, cortada: false }; } };
  const propostas = [];
  const nova = (extra = {}) => criarFerramentas({ banco, hoje: '2026-10-16', usuario: { email: 'fiscal@macedoereis.com.br', nome: 'Thalia', socio: false }, aoPropor: a => propostas.push(a), drive: driveFalso, ...extra });
  const t1 = await nova().buscar_arquivos({ empresa: 'Esquina', termo: 'setembro' });
  const c1 = propostas[0];
  chk('buscar arquivos: a pasta que o cadastro aponta; o arquivo do Drive e a guia arquivada, com a pasta e a data', raizPedida === R && /^Arquivos de LOJA DA ESQUINA LTDA \(ESQUINA\) com "setembro": 2 achados/.test(t1)
    && /DAS 09-2026\.pdf · FISCAL \/ 2026 · 05\/10\/2026\n/.test(t1) && /PGDAS 09-2026 LOJA\.pdf · Guias arquivadas \/ PGDAS \/ 09-2026 · 08\/10\/2026\n/.test(t1) && !/https?:/.test(t1.split('\n').slice(0, 3).join(' ')), t1);
  chk('buscar arquivos: o cartão com a empresa (e a fantasia), os links e a pasta dela', c1 && c1.tipo === 'arquivos' && c1.empresa === 'LOJA DA ESQUINA LTDA' && c1.fantasia === 'ESQUINA' && c1.itens.length === 2 && c1.total === 2
    && c1.itens.every(i => /^https:\/\/drive\.google\.com\//.test(i.link)) && c1.pasta === CL[0].drive_folder_url && c1.termo === 'setembro', JSON.stringify(c1));
  const t2 = await nova().buscar_arquivos({ empresa: ID_B });
  chk('buscar arquivos: sem a pasta no cadastro e sem guia, diz onde vincular e não mostra cartão', /não tem a pasta do Drive no cadastro/.test(t2) && propostas.length === 1, t2);
  const t3 = await nova({ drive: { configurado: () => true, arvore: async () => { throw new Error('o Drive recusou a busca (403)'); } } }).buscar_arquivos({ empresa: ID_A, termo: 'pgdas' });
  chk('buscar arquivos: o Drive fora do ar não derruba — as guias vêm e o aviso diz', /Não consegui ler o Drive agora \(o Drive recusou a busca \(403\)\)/.test(t3) && /PGDAS 09-2026 LOJA\.pdf/.test(t3) && propostas.length === 2, t3);
  // procurar de novo na mesma pergunta (outras palavras): o cartão é trocado e o Drive não é lido outra vez
  let leituras = 0;
  const fs4 = nova({ drive: { configurado: () => true, arvore: async () => { leituras++; return { arquivos: arv.arquivos, pastas: 47, cortada: false }; } } });
  const antes = propostas.length;
  const r4a = await fs4.buscar_arquivos({ empresa: ID_A, termo: 'procuração' });
  const r4b = await fs4.buscar_arquivos({ empresa: ID_A, termo: 'contrato' });
  chk('buscar arquivos: nada achado, tenta outras palavras — o último cartão vale e o Drive é lido uma vez', /nada encontrado/.test(r4a) && /Contrato Social\.pdf/.test(r4b) && leituras === 1
    && propostas.length === antes + 2 && propostas[propostas.length - 1].termo === 'contrato' && propostas[propostas.length - 1].itens.length === 1, r4a + ' || ' + r4b);
  // a guia enviada duas vezes (o mesmo nome): com a hora (de Brasília), pra dizer qual é a mais recente
  const { banco: b6 } = bancoFalso({ extras: { clientes: CL, obrigacoes_fiscais: [{ id: OBR, nome: 'PGDAS' }], guias_arquivadas: [
    { cliente_id: ID_A, obrigacao_id: OBR, competencia: '06-2026', nome_arquivo: 'PGDAS 06-2026.pdf', drive_file_url: 'https://drive.google.com/file/d/G2/view', criado_em: '2026-07-13T18:30:17Z' },
    { cliente_id: ID_A, obrigacao_id: OBR, competencia: '06-2026', nome_arquivo: 'PGDAS 06-2026.pdf', drive_file_url: 'https://drive.google.com/file/d/G1/view', criado_em: '2026-07-13T17:10:41Z' }] } });
  const t6 = await criarFerramentas({ banco: b6, hoje: '2026-10-16', usuario: {}, drive: { configurado: () => true, arvore: async () => ({ arquivos: [], pastas: 1, cortada: false }) } }).buscar_arquivos({ empresa: ID_A, termo: 'pgdas junho' });
  chk('buscar arquivos: o mesmo nome duas vezes vem com a hora', /PGDAS 06-2026\.pdf · Guias arquivadas \/ PGDAS \/ 06-2026 · 13\/07\/2026, 15h30\n- PGDAS 06-2026\.pdf · Guias arquivadas \/ PGDAS \/ 06-2026 · 13\/07\/2026, 14h10/.test(t6), t6);
  // a busca certeira não é trocada pelos "mais recentes" (nem pela que não achou nada) na mesma pergunta
  const fs7 = nova();
  const n7 = propostas.length;
  await fs7.buscar_arquivos({ empresa: ID_A, termo: 'contrato' });
  const r7b = await fs7.buscar_arquivos({ empresa: ID_A });
  const r7c = await fs7.buscar_arquivos({ empresa: ID_A, termo: 'procuração' });
  chk('buscar arquivos: o cartão fica com a busca que achou o pedido; os mais recentes e a busca vazia não o trocam', propostas.length === n7 + 1 && propostas[n7].termo === 'contrato'
    && /O cartão da tela continua com a busca anterior \("contrato"\), que achou o que foi pedido/.test(r7b) && /Esta busca não achou nada: o cartão da tela continua com a anterior \("contrato"\)/.test(r7c), r7b + ' || ' + r7c);
  const fs8 = nova();
  const n8 = propostas.length;
  await fs8.buscar_arquivos({ empresa: ID_A });
  const r8 = await fs8.buscar_arquivos({ empresa: ID_A, termo: 'procuração' });
  chk('buscar arquivos: depois dos mais recentes, a busca que não achou nada também não troca', propostas.length === n8 + 1 && propostas[n8].termo === null && /continua com a anterior \(os mais recentes\)/.test(r8), r8);
  const fs5 = nova();
  await fs5.propor_ver_vigia({});
  chk('buscar arquivos: com outra proposta já feita, uma por pergunta', /Já há uma proposta nesta pergunta/.test(await fs5.buscar_arquivos({ empresa: ID_A })) && descreverEtapa('buscar_arquivos', { empresa: 'Loja' }) === 'Procurando no Drive de Loja');
  chk('o prompt: arquivo de empresa pelo buscar_arquivos, sem colar link e sem inventar', /buscar_arquivos, com as palavras do nome do arquivo/.test(INSTRUCOES) && /sem colar link e sem inventar arquivo/.test(INSTRUCOES));

  // ---------- a mensagem no chat da equipe (19/10/2026): quem recebe, o texto e o link do Drive dos arquivos buscados ----------
  console.log('A mensagem no chat da equipe:');
  const props = [];
  const thalia = (extra = {}) => criarFerramentas({ banco, hoje: '2026-10-19', usuario: { email: 'fiscal@macedoereis.com.br', nome: 'Thalia', socio: false }, aoPropor: a => props.push(a), drive: driveFalso, ...extra });
  const m1 = await thalia().propor_enviar_mensagem({ para: ['Vitória'], texto: '  Vitória, a admissão do Fulano chegou.  ' });
  chk('pra alguém da equipe: o e-mail dela (a conversa a dois), o texto aparado e nada enviado', JSON.stringify(props[0]) === JSON.stringify({ tipo: 'enviar_mensagem', para: [{ email: 'rh@macedoereis.com.br', nome: 'Vitória' }], texto: 'Vitória, a admissão do Fulano chegou.' })
    && /Nada foi enviado ainda/.test(m1) && /não diga que já foi/.test(m1), m1);
  await thalia().propor_enviar_mensagem({ para: ['vitoria', 'Escritório', 'grupo do Fiscal e DP', 'VITÓRIA'], texto: 'Reunião às 15h.' });
  chk('o nome sem acento, o grupo de todos e outro grupo pelo nome (sem o "grupo do"), sem repetir', JSON.stringify(props[1].para) === JSON.stringify([{ email: 'rh@macedoereis.com.br', nome: 'Vitória' }, { grupo: 'escritorio', nome: 'Escritório' }, { grupo: 'Fiscal e DP', nome: 'Fiscal e DP' }]), JSON.stringify(props[1].para));
  await thalia().propor_enviar_mensagem({ para: ['os sócios'], texto: 'Fechei a DCTFWeb.' });
  chk('"os sócios": Samuel e Diego, cada um na conversa a dois', JSON.stringify(props[2].para.map(p => p.email)) === '["financeiro@macedoereis.com.br","diego@macedoereis.com.br"]');
  const samuel = criarFerramentas({ banco, hoje: '2026-10-19', usuario: { email: 'financeiro@macedoereis.com.br', nome: 'Samuel', socio: true }, aoPropor: a => props.push(a) });
  await samuel.propor_enviar_mensagem({ para: ['ambos'], texto: 'Diego, olha a proposta.' });
  chk('"Ambos" pedido pelo Samuel: só o Diego (não vai pra ele mesmo)', JSON.stringify(props[3].para) === JSON.stringify([{ email: 'diego@macedoereis.com.br', nome: 'Diego' }]), JSON.stringify(props[3].para));
  const n0 = props.length;
  const edna = await thalia().propor_enviar_mensagem({ para: ['Edna'], texto: 'oi' });
  const eu = await thalia().propor_enviar_mensagem({ para: ['Thalia'], texto: 'oi' });
  const sem = await thalia().propor_enviar_mensagem({ para: [], texto: 'oi' });
  const vazio = await thalia().propor_enviar_mensagem({ para: ['Vitória'], texto: '   ' });
  const muitos = await thalia().propor_enviar_mensagem({ para: ['a', 'b', 'c', 'd', 'e', 'f', 'g'], texto: 'oi' });
  chk('sem login (Edna), pra si mesma, sem destino, sem texto, destinos demais: nada proposto, o motivo dito', props.length === n0 && /Edna não tem login no sistema/.test(edna) && /não dá pra mandar pra você mesmo/.test(eu)
    && /Diga pra quem vai a mensagem/.test(sem) && /Escreva a mensagem/.test(vazio) && /Até 6 destinos/.test(muitos), [edna, eu, sem, vazio, muitos].join(' | '));
  const semBusca = await thalia().propor_enviar_mensagem({ para: ['Vitória'], texto: 'Segue o contrato.', arquivos: ['Contrato Social.pdf'] });
  chk('arquivo sem ter buscado: pede o buscar_arquivos antes', /chame buscar_arquivos antes/.test(semBusca) && props.length === n0, semBusca);
  // buscou o contrato e manda: a mensagem leva o link e toma o lugar do cartão dos arquivos
  const fsM = thalia();
  await fsM.buscar_arquivos({ empresa: ID_A, termo: 'contrato' });
  const nBusca = props.length;
  const naoAchou = await fsM.propor_enviar_mensagem({ para: ['Vitória'], texto: 'Segue.', arquivos: ['Procuração.pdf'] });
  chk('arquivo que a busca não trouxe: diz quais vieram e não propõe', /não veio nas buscas desta pergunta \(vieram: Contrato Social\.pdf\)/.test(naoAchou) && props.length === nBusca, naoAchou);
  const comArq = await fsM.propor_enviar_mensagem({ para: ['Vitória'], texto: 'Segue o contrato social da Esquina.', arquivos: ['contrato social.PDF'] });
  const pm = props[props.length - 1];
  chk('com o arquivo buscado: o link do Drive (o nome sem diferenciar maiúscula), a pasta, e a mensagem no lugar do cartão dos arquivos',
    props[nBusca - 1].tipo === 'arquivos' && pm.tipo === 'enviar_mensagem' && JSON.stringify(pm.arquivos) === JSON.stringify([{ nome: 'Contrato Social.pdf', link: 'https://drive.google.com/file/d/ARQUIVO_RAIZ_1/view', pasta: '' }])
    && /com o link do Drive de 1 arquivo \(Contrato Social\.pdf\)/.test(comArq), JSON.stringify(pm) + ' || ' + comArq);
  chk('depois da mensagem, outra busca na mesma pergunta já não troca o cartão (uma proposta por pergunta)', /Já há uma proposta nesta pergunta/.test(await fsM.buscar_arquivos({ empresa: ID_A, termo: 'das' })));
  // a guia arquivada com link de fora do Drive: não vai
  const { banco: bLink } = bancoFalso({ extras: { clientes: CL, obrigacoes_fiscais: [{ id: OBR, nome: 'PGDAS' }],
    guias_arquivadas: [{ cliente_id: ID_A, obrigacao_id: OBR, competencia: '09-2026', nome_arquivo: 'PGDAS 09-2026 LOJA.pdf', drive_file_url: 'http://exemplo.com/guia.pdf', criado_em: '2026-10-08T12:00:00Z' }] } });
  const fsL = criarFerramentas({ banco: bLink, hoje: '2026-10-19', usuario: { email: 'fiscal@macedoereis.com.br', nome: 'Thalia' }, aoPropor: a => props.push(a), drive: { configurado: () => true, arvore: async () => ({ arquivos: [], pastas: 1, cortada: false }) } });
  await fsL.buscar_arquivos({ empresa: ID_A, termo: 'pgdas' });
  const nL = props.length;
  const foraDrive = await fsL.propor_enviar_mensagem({ para: ['Vitória'], texto: 'Segue a guia.', arquivos: ['PGDAS 09-2026 LOJA.pdf'] });
  chk('o arquivo sem link do Google Drive: não vai, e diz', /não tem link do Drive/.test(foraDrive) && props.length === nL, foraDrive);
  const fsO = thalia();
  await fsO.propor_criar_tarefa({ titulo: 'Ligar pro cliente' });
  chk('com outra proposta já feita (a tarefa), a mensagem espera: uma por pergunta', /Já há uma proposta nesta pergunta/.test(await fsO.propor_enviar_mensagem({ para: ['Vitória'], texto: 'oi' })));
  chk('a etapa e o prompt: a mensagem sai em nome de quem pede, o arquivo pelo buscar_arquivos antes; mensagem pra cliente não', descreverEtapa('propor_enviar_mensagem') === 'Escrevendo a mensagem pra você conferir'
    && /propor_enviar_mensagem\. A mensagem sai em nome de quem pede/.test(INSTRUCOES) && /buscar_arquivos antes, e os nomes como vieram/.test(INSTRUCOES) && /mensagem pra cliente ou fora do chat da equipe/.test(INSTRUCOES));
}

console.log('Os cadastros (30/10/2026): incluir na Reforma, pôr num mês dos boletos, ajustar as obrigações:');
{
  // a campanha da Reforma: das parecidas, a da carteira; de empresa com filiais, a matriz; o escritório, fora da carteira
  const U = n => '7e000000-0000-4000-8000-' + String(n).padStart(12, '0');
  const cli = (n, nome, fantasia, doc, regime, extra = {}) => ({ id: U(n), nome_principal: nome, nome_fantasia: fantasia, documento: doc, tipo_pessoa: 'PJ', regime_tributario: regime, status: 'ativo', cidade: 'Três Coroas', uf: 'RS', ...extra });
  // os nomes e os documentos são inventados (o repositório é público): os dois casos reais de 30/10/2026 com outros nomes
  const aldeia = [cli(1, 'MERCADO ALDEIA COMERCIO DE ALIMENTOS LTDA', 'MERCADO ALDEIA', '81818181000181', 'Lucro Real'), cli(2, 'MERCADO ALDEIA COMERCIO DE ALIMENTOS LTDA (FILIAL)', 'MERCADO ALDEIA FILIAL', '81818181000262', 'Lucro Presumido'),
    cli(3, 'COMERCIO DE ALIMENTOS SUPERMERCADO ALDEIA LTDA', 'MERCADO E ACOUGUE ALDEIA', '82828282000182', 'Lucro Real')];
  const velmar = [cli(11, 'J. VELMAR COMERCIO DE MOVEIS LTDA (MATRIZ)', 'MOVEIS VELMAR', '83838383000183', 'Lucro Presumido'), cli(12, 'J. VELMAR COMERCIO DE MOVEIS LTDA (FILIAL 1)', 'MOVEIS VELMAR', '83838383000264', 'Lucro Presumido'),
    cli(13, 'J. VELMAR COMERCIO DE MOVEIS LTDA (FILIAL 2)', 'LARCASA - MOVEIS VELMAR', '83838383000345', 'Lucro Presumido'), cli(14, 'MOVEIS VELMAR LTDA', null, '84848484000184', 'Lucro Presumido'),
    { ...cli(15, 'ANTONIO SILVA AVELMARES', null, '12312312312', null), tipo_pessoa: 'PF' }];
  const escritorio = [cli(21, 'DIEGO REIS CONTABILIDADE LTDA', 'MACEDO & REIS CONTABILIDADE', '19208576000177', 'Simples Nacional'),
    cli(22, 'DIEGO REIS CONTABILIDADE LTDA - FILIAL', 'MACEDO & REIS CONTABILIDADE', '19208576000258', 'Simples Nacional', { status: 'inativo' })];
  const carteira = [{ cliente_id: U(3), entrada: '2026-01-01', saida: null }, { cliente_id: U(11), entrada: '2026-03-01', saida: null }, { cliente_id: U(12), entrada: '2026-03-02', saida: null },
    { cliente_id: U(13), entrada: '2026-03-01', saida: null }, { cliente_id: U(14), entrada: '2026-03-01', saida: null }];
  const propostas = [];
  // o banco de mentira não filtra o nome_busca: cada busca vê só as empresas daquele teste
  const comCadastro = (clientes, extras = {}) => criarFerramentas({ banco: bancoFalso({ extras: { clientes, carteira_info: carteira, rt_casos: [{ id: 'cz', cliente_id: U(14), decisao: 'pendente', status: 'triado' }], ...extras } }).banco,
    hoje: '2026-10-30', usuario: { email: 'financeiro@macedoereis.com.br', nome: 'Samuel', socio: true }, aoPropor: a => propostas.push(a) });
  const r1 = await comCadastro(aldeia).propor_incluir_reforma({ empresas: ['Mercado Aldeia'], observacao: 'vai pro Simples Nacional em 2027' });
  chk('Reforma: "Mercado Aldeia" é a da carteira (o de nome exato está fora dela); o nome, o CNPJ, o regime de hoje e a carteira vão pro modelo', propostas.length === 1
    && JSON.stringify(propostas[0]) === JSON.stringify({ tipo: 'incluir_reforma', ids: [U(3)], observacao: 'vai pro Simples Nacional em 2027' })
    && /COMERCIO DE ALIMENTOS SUPERMERCADO ALDEIA LTDA \(MERCADO E ACOUGUE ALDEIA\) · 82\.828\.282\/0001-82 · hoje Lucro Real · na carteira desde 01\/01\/2026/.test(r1) && /Nada foi incluído ainda/.test(r1), r1);
  const r2 = await comCadastro(velmar).propor_incluir_reforma({ empresas: ['J Velmar'] });
  chk('Reforma: "J Velmar" — na carteira há a matriz, as filiais e outra empresa: fica a matriz (a opção é da empresa); a pessoa física não entra', propostas.length === 2
    && JSON.stringify(propostas[1].ids) === JSON.stringify([U(11)]) && /83\.838\.383\/0001-83/.test(r2), r2);
  const r3 = await comCadastro(escritorio).propor_incluir_reforma({ empresas: ['Macedo & Reis'] });
  chk('Reforma: o escritório (fora da carteira): a matriz ativa, dita fora da carteira', propostas.length === 3 && JSON.stringify(propostas[2].ids) === JSON.stringify([U(21)]) && /fora da carteira/.test(r3), r3);
  const r4 = await comCadastro(velmar).propor_incluir_reforma({ empresas: [U(14), U(11)] });
  chk('Reforma: a que já está na campanha fica de fora, dita à parte; a outra entra', propostas.length === 4 && JSON.stringify(propostas[3].ids) === JSON.stringify([U(11)]) && /Já está na campanha: MOVEIS VELMAR LTDA/.test(r4), r4);
  chk('Reforma: só a que já está: nada proposto; mais de 20, ou nenhuma: pede', /Já está na campanha.*Nada foi proposto/.test(await comCadastro(velmar).propor_incluir_reforma({ empresas: [U(14)] }))
    && /Até 20/.test(await comCadastro(velmar).propor_incluir_reforma({ empresas: Array.from({ length: 21 }, (_, i) => 'x' + i) })) && /Diga quais empresas/.test(await comCadastro(velmar).propor_incluir_reforma({})) && propostas.length === 4);
  const amb = await comCadastro([cli(31, 'PADARIA SOL LTDA', null, '11111111000111', 'Simples Nacional'), cli(32, 'PADARIA SOL NASCENTE LTDA', null, '22222222000122', 'Lucro Presumido')]).propor_incluir_reforma({ empresas: ['Padaria'] });
  chk('Reforma: duas empresas parecidas, nenhuma na carteira: a lista pra escolher, com o regime e a carteira', /Mais de uma empresa com "Padaria"/.test(amb) && /PADARIA SOL NASCENTE LTDA · 22\.222\.222\/0001-22 · Lucro Presumido · fora da carteira · id /.test(amb) && propostas.length === 4, amb);
  // "Móveis Velmar" (o caso de 30/10/2026, com o nome inventado): o nome de uma (MOVEIS VELMAR LTDA — o LTDA não desempata) e a
  // fantasia de outra (a J. Velmar e uma filial): a lista, com a empresa das filiais pela matriz e a que já está na campanha marcada
  const mr = await comCadastro(velmar).propor_incluir_reforma({ empresas: ['Móveis Velmar'] });
  chk('Reforma: o nome que é de uma e a fantasia de outra: a lista, a das filiais pela matriz, a que já está na campanha marcada', /Mais de uma empresa com "Móveis Velmar"/.test(mr)
    && /- MOVEIS VELMAR LTDA · 84\.848\.484\/0001-84 · Lucro Presumido · na carteira desde 01\/03\/2026 · já na campanha · id /.test(mr)
    && /- J\. VELMAR COMERCIO DE MOVEIS LTDA \(MATRIZ\) \(MOVEIS VELMAR\) · 83\.838\.383\/0001-83 · Lucro Presumido · na carteira desde 01\/03\/2026 · com 2 filiais \(a opção é da empresa: entra a matriz\) · id /.test(mr)
    && !/FILIAL/.test(mr) && /dizendo a que já está na campanha/.test(mr) && propostas.length === 4, mr);
  const ltda = await comCadastro([cli(33, 'DOCES DA VO LTDA', 'DOCES DA VO', '66666666000166', 'Simples Nacional'), cli(34, 'DOCES DA VO LTDA', null, '66666666000247', 'Simples Nacional'),
    cli(35, 'DOCES DA VOVO MARIA EIRELI', null, '77777777000177', 'Simples Nacional')]).propor_incluir_reforma({ empresas: ['Doces da Vó Ltda'] });
  chk('Reforma: o LTDA digitado não atrapalha, e de nome exato a matriz e a filial: a matriz', propostas.length === 5 && JSON.stringify(propostas[4].ids) === JSON.stringify([U(33)]), ltda);

  // os boletos: pôr num mês
  const cobr = [{ id: U(51), cliente_id: U(41), competencia: '2026-08', valor: 1535, vencimento: '2026-09-25', status: 'pago' }, { id: U(52), cliente_id: U(42), competencia: '2026-09', valor: 1535, vencimento: '2026-10-26', status: 'enviado' }];
  const bases = [{ cliente_id: U(41), valor_base: 1500, dia_vencimento: 25, ativo: true }, { cliente_id: U(43), valor_base: 900, dia_vencimento: 10, ativo: false }];
  const pizz = [cli(41, 'TESTE UM PIZZARIA LTDA', null, '33333333000133', 'Simples Nacional'), cli(42, 'PIZZARIA TESTE DOIS LTDA', null, '44444444000144', 'Simples Nacional'), cli(43, 'PIZZARIA SEM BASE LTDA', null, '55555555000155', 'Simples Nacional')];
  const b1 = await comCadastro(pizz, { cobrancas_mensais: cobr, cobrancas_config: bases }).propor_por_na_competencia({ empresas: [U(41), U(42), U(43)], competencia: '2026-09' });
  chk('boletos: as que faltam no mês, com o valor copiado do mais recente (ou da base) e o vencimento no dia útil; a que já está, à parte', propostas.length === 6
    && JSON.stringify(propostas[5]) === JSON.stringify({ tipo: 'por_na_competencia', competencia: '2026-09', ids: [U(41), U(43)] })
    && /TESTE UM PIZZARIA LTDA · R\$\s?1\.535,00 \(copiado de 08\/2026\) · vence 26\/10\/2026/.test(b1) && /PIZZARIA SEM BASE LTDA · R\$\s?900,00 \(da base de cobrança\) · vence 13\/10\/2026 · a base de cobrança dela está parada/.test(b1)
    && /PIZZARIA TESTE DOIS LTDA já está em 09\/2026 \(R\$\s?1\.535,00, enviado\)/.test(b1) && /Nada foi gravado ainda/.test(b1), b1);
  chk('boletos: competência fora do formato, ou todas já no mês: não propõe', /'AAAA-MM'/.test(await comCadastro(pizz).propor_por_na_competencia({ empresas: [U(41)], competencia: '09/2026' }))
    && /Nada foi proposto/.test(await comCadastro(pizz, { cobrancas_mensais: cobr }).propor_por_na_competencia({ empresas: [U(42)], competencia: '2026-09' })) && propostas.length === 6);

  // as obrigações: quem cuida, o dia, desligar
  const OB = n => '7f000000-0000-4000-8000-' + String(n).padStart(12, '0');
  const catalogo = [{ id: OB(1), nome: 'SITUAÇÃO FISCAL - FEDERAL', dia_prazo: 20, ativo: true }, { id: OB(2), nome: 'SITUAÇÃO FISCAL - ESTADUAL', dia_prazo: 20, ativo: true },
    { id: OB(3), nome: 'NFS-E INSTALADORA TESTE', dia_prazo: 1, ativo: true }];
  const vinc = [{ id: OB(11), cliente_id: U(41), obrigacao_id: OB(1), responsavel: 'Thalia', dia_prazo_override: null, ativo: true },
    { id: OB(12), cliente_id: U(42), obrigacao_id: OB(1), responsavel: 'THALIA', dia_prazo_override: null, ativo: true },
    { id: OB(13), cliente_id: U(43), obrigacao_id: OB(1), responsavel: 'Vitória', dia_prazo_override: null, ativo: true },
    { id: OB(14), cliente_id: U(41), obrigacao_id: OB(3), responsavel: 'Vitória', dia_prazo_override: null, ativo: true }];
  const comObrig = () => comCadastro(pizz, { obrigacoes_fiscais: catalogo, cliente_obrigacoes: vinc });
  const o1 = await comObrig().propor_ajustar_obrigacoes({ obrigacoes: ['situação fiscal federal'], responsavel_atual: 'thalia', novo_responsavel: 'vitoria' });
  chk('obrigações: a de quem cuida hoje passa pra Vitória (sem acento e sem maiúscula); as tarefas abertas vão junto, e o modelo sabe', propostas.length === 7
    && JSON.stringify(propostas[6]) === JSON.stringify({ tipo: 'ajustar_obrigacoes', ids: [OB(11), OB(12)], mudar: { responsavel: 'Vitória' } })
    && /quem cuida: THALIA → Vitória/.test(o1) && /tarefas abertas dessas obrigações que estavam com quem cuidava vão junto pra Vitória/.test(o1) && /Nada mudou ainda/.test(o1), o1);
  const o2 = await comObrig().propor_ajustar_obrigacoes({ obrigacoes: ['NFS-E INSTALADORA TESTE'], novo_dia: 30 });
  chk('obrigações: o dia daqui pra frente (as já criadas ficam com o prazo delas)', propostas.length === 8 && JSON.stringify(propostas[7]) === JSON.stringify({ tipo: 'ajustar_obrigacoes', ids: [OB(14)], mudar: { dia: 30 } })
    && /dia 1 → 30/.test(o2) && /as já criadas ficam com o prazo delas/.test(o2), o2);
  const o3 = await comObrig().propor_ajustar_obrigacoes({ obrigacoes: ['SITUAÇÃO FISCAL - FEDERAL'], empresas: [U(43)], desligar: true });
  chk('obrigações: desligar numa empresa', propostas.length === 9 && JSON.stringify(propostas[8]) === JSON.stringify({ tipo: 'ajustar_obrigacoes', ids: [OB(13)], mudar: { desligar: true } }) && /desligar/.test(o3), o3);
  chk('obrigações: o nome que bate em duas pede o completo; desligar com outra mudança, pessoa fora da equipe e "já está assim" não propõem',
    /Mais de uma obrigação com "situação fiscal": SITUAÇÃO FISCAL - ESTADUAL; SITUAÇÃO FISCAL - FEDERAL/.test(await comObrig().propor_ajustar_obrigacoes({ obrigacoes: ['situação fiscal'], novo_dia: 5 }))
    && /Desligar vai sozinho/.test(await comObrig().propor_ajustar_obrigacoes({ obrigacoes: ['NFS-E INSTALADORA TESTE'], desligar: true, novo_dia: 5 }))
    && /fora da equipe/.test(await comObrig().propor_ajustar_obrigacoes({ obrigacoes: ['NFS-E INSTALADORA TESTE'], novo_responsavel: 'Luana' }))
    && /já está assim/.test(await comObrig().propor_ajustar_obrigacoes({ obrigacoes: ['NFS-E INSTALADORA TESTE'], novo_responsavel: 'Vitória' })) && propostas.length === 9);
  const desl = await comCadastro(pizz, { obrigacoes_fiscais: catalogo, cliente_obrigacoes: [{ ...vinc[0], ativo: false }] }).propor_ajustar_obrigacoes({ obrigacoes: ['SITUAÇÃO FISCAL - FEDERAL'], novo_responsavel: 'Vitória' });
  chk('obrigações: só o vínculo ligado entra — o desligado, a mensagem diz onde religar', /Nenhuma empresa com SITUAÇÃO FISCAL - FEDERAL ligada — nada foi proposto\. Só o vínculo ligado entra aqui: o desligado não gera tarefa, e religar é na tela Obrigações fiscais\./.test(desl) && propostas.length === 9, desl);
  chk('as etapas e o prompt dos cadastros', descreverEtapa('propor_incluir_reforma') === 'Separando as empresas pra campanha da Reforma' && descreverEtapa('propor_por_na_competencia') === 'Montando os boletos pra você conferir'
    && descreverEtapa('propor_ajustar_obrigacoes') === 'Separando as obrigações pra você confirmar' && /propor_incluir_reforma; o nome e o CNPJ de cada uma vão na resposta/.test(INSTRUCOES)
    && /propor_por_na_competencia/.test(INSTRUCOES) && /propor_ajustar_obrigacoes — o dia novo vale das próximas tarefas/.test(INSTRUCOES) && /incluir empresa na campanha da Reforma, pôr empresa num mês dos boletos/.test(INSTRUCOES)
    && /Nas três, chame a proposta direto, com as empresas e as obrigações como a pessoa escreveu \(sem buscar antes\)/.test(INSTRUCOES) && /se a pessoa falou de uma empresa só e são várias, pergunte qual/.test(INSTRUCOES));
}

console.log('O comparativo tributário (a mesma conta da tela, com o "e se"):');
{
  // o restaurante do RS (o caso da Reforma com o faturamento do Domínio) e a padaria do mesmo sócio (achada pelo CPF)
  const ID_R = '77777777-7777-4777-8777-777777777777', ID_P = '88888888-8888-4888-8888-888888888888', ID_PF = '99999999-9999-4999-8999-999999999999';
  const EST_SEM = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', EST_P = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
  const meses = (ini, fim) => Array.from({ length: 12 }, (_, i) => { const d = new Date(Date.UTC(2025, 7 + i, 1)); const c = d.getUTCFullYear() + '-' + String(d.getUTCMonth() + 1).padStart(2, '0');
    return { competencia: c, total: c >= '2026-01' ? fim : ini, saidas: c >= '2026-01' ? fim : ini, servicos: 0, outros: 0 }; });
  const sim = { v: 1, input: { anexo: 'I', receita: 200416.67, pctComprasMercadorias: 45, mixCheia: 8, mixRed40: 92, mixRed60: 0, mixRed30: 0, mixZero: 0, pctReceitaMonofasica: 8 },
    fontes: { mixCheia: 'seções do PGDAS 07/2026: revenda com ST (bebidas)', pctExcluidoST: 'do Domínio: PGDAS 2026-07: 14% a menos (receita com ST/monofásico e redução de 40% na base do ICMS)' },
    dominio: { meses: meses(180000, 215000), pgdas: { competencia: '2026-07', aliquotaEfetiva: 9.05, dasTotal: 19457.5 } } };
  const extras = {
    clientes: [...CLIENTES, { id: ID_R, nome_principal: 'RESTAURANTE EXEMPLO LTDA', nome_fantasia: 'EXEMPLO', documento: '44444444000144', tipo_pessoa: 'PJ', regime_tributario: 'Simples Nacional', status: 'ativo', cnae_principal: '5620-1/04', cidade: 'Três Coroas', uf: 'RS' },
      { id: ID_P, nome_principal: 'PADARIA IRMA LTDA', nome_fantasia: null, documento: '55555555000155', tipo_pessoa: 'PJ', regime_tributario: 'Simples Nacional', status: 'ativo', cnae_principal: '1091-1/02', cidade: 'Igrejinha', uf: 'RS' },
      { id: ID_PF, nome_principal: 'JOAO DA SILVA', nome_fantasia: null, documento: '12345678909', tipo_pessoa: 'PF', regime_tributario: null, status: 'ativo' }],
    socios: [{ cliente_id: ID_R, nome: 'FULANO DE TAL', cpf: '11122233344', participacao_percentual: 100 }, { cliente_id: ID_P, nome: 'FULANO DE TAL', cpf: '11122233344', participacao_percentual: 50 }],
    rt_casos: [{ id: CASO, cliente_id: ID_R, anexo: 'I', receita_mensal: 200416.67, sim_obs: JSON.stringify(sim), atualizado_em: '2026-10-01T12:00:00Z' },
      { id: 'rc-p', cliente_id: ID_P, anexo: 'II', receita_mensal: 180416.67, sim_obs: JSON.stringify({ v: 1, input: { anexo: 'II' }, dominio: { meses: meses(160000, 195000) } }), atualizado_em: '2026-10-01T12:00:00Z' }],
    rt_parametros: [{ chave: 'aliq_ref_2027', valor: { cbs: 11.3, cbs_aplicada: 11.2, ibs: 0.1 } }],
    fr_empresas: [], fr_lancamentos: [], receita_pgdas: [],
    comparativos: [{ id: EST_SEM, cliente_id: null, nome: 'PROSPECT DO DIEGO LTDA', entrada: { v: 1, entrada: { atividades: [{ tipo: 'servico', receita: 900000 }], folha: 120000, regimeAtual: 'presumido' }, origens: { folha: { fonte: 'digitado', texto: 'digitado' } } },
        resultado: null, atualizado_em: '2026-11-01T13:00:00Z', atualizado_por: 'diego@macedoereis.com.br' },
      { id: EST_P, cliente_id: ID_P, nome: null, entrada: { v: 1, entrada: { atividades: [{ tipo: 'industria', receita: 2000000 }], grupo: [] }, origens: {} },
        resultado: { anoDecisao: 2027, melhor: 'presumido', diferenca: 1234.5, totais: { base: { simples: 1, presumido: 2, real: 3 }, 2027: { simples: null, presumido: 200000, real: 201234.5 }, 2028: { simples: null, presumido: 1, real: 1 } } },
        atualizado_em: '2026-11-01T14:00:00Z', atualizado_por: 'financeiro@macedoereis.com.br' }]
  };
  const { banco, log } = bancoFalso({ extras });
  const fs = criarFerramentas({ banco, hoje: '2026-11-01', contexto: { cliente_id: ID_R }, usuario: { email: 'fiscal@macedoereis.com.br', nome: 'Thalia', socio: false } });
  const t = await fs.comparativo({});
  chk('sem empresa: a aberta na tela, com os números do sistema (sem estudo gravado)', /^COMPARATIVO TRIBUTÁRIO — RESTAURANTE EXEMPLO LTDA \(EXEMPLO\) · id 7777/.test(t) && /Ainda não há estudo gravado: os números são os que o sistema tem hoje/.test(t), t.slice(0, 300));
  chk('o resultado por ano e regime, a decisão e por tributo', /- Simples Nacional \(o regime de hoje\): últimos 12 meses R\$\s?[\d.]+,\d\d \([\d,]+% da receita\)/.test(t) && /A decisão \(2027\): Em 2027, o /.test(t)
    && /POR TRIBUTO \(R\$ no ano: últimos 12 meses · 2027 · 2028\)/.test(t) && /- Lucro Presumido: IRPJ [\d.]+,\d\d · /.test(t) && /lucro antes do IR estimado \(a receita menos as compras, a folha e as despesas\): últimos 12 meses R\$/.test(t));
  // 11/11/2026: qual comparativo (sem escolha na tela, o que o sistema sugere), os impedimentos do Simples e a precisão
  chk('qual comparativo: sem escolha na tela, o sugerido pelo regime de hoje (no Simples, os três), e como pedir os outros', t.split('\n')[3] === 'Comparativo: Simples × Presumido × Real (ainda não escolhido na tela (ela abre perguntando "Qual comparativo você quer fazer?"): o sistema sugere este — A empresa está no Simples Nacional: ficar ou sair é a pergunta.). Os outros são outra chamada, com objetivo: Simples × Presumido ("simples_presumido"), Simples × Real ("simples_real") ou Presumido × Real ("presumido_real").', t.split('\n')[3]);
  chk('os impedimentos do Simples pelo cadastro: o que o sistema olhou, o que faltou e o que ele não confere', /IMPEDIMENTOS DO SIMPLES, PELO CADASTRO: nada veda — o sistema olhou o CNAE principal \(sem secundário no cadastro\) e os sócios\.\n- Faltou no cadastro pra conferir: a natureza jurídica\.\n- O sistema não confere: sócio domiciliado no exterior \(LC 123, art\. 17, II\); /.test(t),
    (t.match(/IMPEDIMENTOS DO SIMPLES[^\n]*\n[^\n]*/) || [''])[0]);
  chk('a precisão do estudo: o nível, o que falta com o efeito (o que decide primeiro) e o que já está na conta', /PRECISÃO DO ESTUDO: falta o que pode virar o resultado\nFalta, pra ficar mais preciso \(o que decide primeiro\):\n- [^\n]* \[decide o resultado\]: /.test(t)
    && /- A folha e o pró-labore \[decide o resultado\]: sem ela o INSS patronal sai zero e o lucro estimado do Real, maior\./.test(t) && /Já está na conta: a receita dos 12 meses \(veio do caso da Reforma\)/.test(t), (t.match(/PRECISÃO DO ESTUDO[\s\S]{0,400}/) || [''])[0]);
  chk('a decisão provisória diz o que ainda pode virar, logo depois dela', /A decisão \(2027\): [^\n]*\nPROVISÓRIO, ainda pode virar — missões que faltam: [^\n]*a folha e o pró-labore/.test(t));
  chk('o lucro da contabilidade nos números: não informado, a conta estima', /- Lucro contábil antes do IRPJ e da CSLL \(a DRE\): não informado — a conta estima o lucro do Real pela receita menos as compras, a folha e as despesas \[/.test(t));
  chk('o aviso do limite: a soma com a padaria passa em dezembro e o Simples sai em 2027 — e ele abre a resposta', /ATENÇÃO, O LIMITE DO SIMPLES: .*passa do limite de R\$ 4,8 milhões em dezembro: a saída do Simples vale a partir de 01\/01\/2027/.test(t)
    && /Na resposta: o aviso do limite vem na primeira frase/.test(t));
  chk('as empresas dos sócios, com o sócio em comum pelo nome', /EMPRESAS DOS MESMOS SÓCIOS/.test(t) && /- PADARIA IRMA LTDA — sócio em comum: FULANO DE TAL: R\$\s?2\.165\.000,00 nos 12 meses \[caso da Reforma: faturamento do Domínio/.test(t));
  chk('os números e de onde veio cada um (a refeição no RS, o padrão a conferir)', /OS NÚMEROS DO ESTUDO/.test(t) && /ICMS das vendas 12% \[refeição no RS: 12% — confira\]/.test(t) && /- Folha \(salários, 13º e férias\): R\$\s?0,00 \[falta no sistema: digite\]/.test(t));
  chk('as fases e as missões, com o provisório e o que decide', /Situação: PROVISÓRIO: faltam missões que podem virar o resultado — .*a folha e o pró-labore/.test(t) && /\[falta · decide o resultado\] A folha e o pró-labore/.test(t) && /Próximo passo: /.test(t));
  chk('a missão aberta diz como cumprir na tela, o relatório primeiro', /A folha e o pró-labore: .*\(na tela: soltar o resumo da folha na caixa dos relatórios do Domínio, ou digitar a folha, ou marcar "Não tem folha nem pró-labore"\)/.test(t), (t.match(/A folha e o pró-labore: .*/) || [''])[0].slice(0, 400));
  chk('o que muda, os prazos, os avisos e o recado de como responder', /O QUE MUDA O RESULTADO/.test(t) && /\[premissa no padrão que vira o resultado\] Com o crédito de ICMS das compras em 17%/.test(t)
    && /- Sair do Simples em 2027: Comunicar a exclusão por opção no Portal do Simples até 31\/12\/2026/.test(t) && /AVISOS DA CONTA/.test(t) && /Use os números daqui, sem refazer conta: outro cenário é outra chamada, com e_se/.test(t));
  chk('o CPF casa as empresas lá dentro e não sai na resposta', log.some(x => /^socios\?select=nome,cpf/.test(x.caminho)) && !/11122233344|111\.222\.333-44/.test(t));
  chk('a CBS de 2027 do rt_parametros', log.some(x => x.caminho.startsWith('rt_parametros?select=valor&chave=eq.aliq_ref_2027')));
  const nEscritas = log.length;
  const es = await fs.comparativo({ e_se: { folha_12_meses: 480000, pro_labore_12_meses: 60000, margem_lucro_real: 6 } });
  chk('o "e se": o que mudou, nada gravado, o resultado com a mudança e o de antes', /— E SE\nSó nesta conta: nada foi gravado\. Pra valer, a pessoa muda o campo na tela Comparativo tributário\./.test(es)
    && /- Folha \(salários, 13º e férias\): R\$\s?0,00 → R\$\s?480\.000,00/.test(es) && /pra o lucro do Real antes do IR dar 6% da receita em 2027/.test(es)
    && /RESULTADO COM A MUDANÇA/.test(es) && /SEM A MUDANÇA \(o estudo\), em 2027: Simples Nacional R\$/.test(es) && /2027 R\$\s?144\.300,00/.test(es), es.slice(0, 900));
  chk('o "e se" só lê', log.slice(nEscritas).every(x => /^(clientes|rt_casos|fr_empresas|fr_lancamentos|receita_pgdas|comparativos|socios|rt_parametros|dominio_mensal|dominio_andamento|receita_empresas|receita_debitos|contabil_empresas|contabil_meses)\?/.test(x.caminho)), log.slice(nEscritas).map(x => x.caminho.split('?')[0]).join());
  chk('a leitura do cadastro pede os CNAEs secundários e a natureza jurídica (os impedimentos do Simples), e nunca as credenciais', log.some(x => /^clientes\?select=[^&]*cnae_principal,cnaes_secundarios,natureza_juridica/.test(x.caminho)) && !log.some(x => /credenciais/.test(x.caminho)));
  const fsP = criarFerramentas({ banco, hoje: '2026-11-01', contexto: {}, usuario: { socio: true } });
  const gr = await fsP.comparativo({ empresa: ID_P });
  chk('o estudo gravado vale: quem gravou e quando, e os números dele', /O estudo gravado na tela Comparativo tributário em 01\/11\/2026, 11:00 por Samuel: os números são os dele/.test(gr) && /Atividade 1: Indústria/.test(gr)
    && /EMPRESAS DOS MESMOS SÓCIOS: nenhuma na soma do limite \(a equipe tirou da soma a que o sistema achou\)/.test(gr), gr.slice(0, 400));
  chk('o sistema hoje com outra receita: diz qual, e onde recomeçar', /O SISTEMA HOJE tem números diferentes dos do estudo gravado: receita dos 12 meses R\$\s?2\.165\.000,00 \(o estudo usa R\$\s?2\.000\.000,00\)\. Na tela, "Recomeçar com os números do sistema" troca/.test(gr),
    gr.split('\n').find(l => /SISTEMA HOJE/.test(l)));
  const sc = await criarFerramentas({ banco, hoje: '2026-11-01', contexto: { comparativo_id: EST_SEM } }).comparativo({});
  chk('o estudo aberto de empresa sem cadastro (o da tela)', /^COMPARATIVO TRIBUTÁRIO — PROSPECT DO DIEGO LTDA \(empresa sem cadastro no sistema\)/.test(sc) && /por Diego/.test(sc) && /Regime de hoje: Lucro Presumido\./.test(sc), sc.slice(0, 300));
  // a empresa do Presumido: só o Presumido contra o Real (o Simples não entra no estudo: sem a linha dele no resultado, o
  // limite, as empresas dos sócios e os impedimentos — 11/11/2026, o Samuel: "pra que aparecer isso?")
  chk('no Presumido, o sugerido é só o Presumido contra o Real: sem a linha do Simples no resultado nem o bloco das empresas dos sócios', /\nComparativo: Presumido × Real \(ainda não escolhido na tela [^\n]*o sistema sugere este — A empresa está no Lucro Presumido: a escolha de todo ano é entre o Presumido e o Real\.\)\. Os outros são outra chamada, com objetivo: Simples × Presumido \("simples_presumido"\), Simples × Real \("simples_real"\) ou Simples × Presumido × Real \("todos"\)\./.test(sc)
    && !/Fora desta comparação/.test(sc) && !/\n- Simples Nacional/.test(sc) && !/EMPRESAS DOS MESMOS SÓCIOS/.test(sc) && !/POR TRIBUTO[^\n]*\n- Simples Nacional/.test(sc), (sc.match(/Comparativo: [^\n]*/) || [''])[0]);
  // serviço de R$ 900 mil no Presumido: IRPJ 15% × 32% × 900.000 = 43.200, mais o adicional de 10% sobre o que passa de R$ 60 mil
  // por trimestre (72.000 − 60.000 = 12.000 × 4 × 10% = 4.800) = 48.000; CSLL 9% × 32% × 900.000 = 25.920
  chk('os números do Presumido conferem com a conta à mão (IRPJ 48.000,00 e CSLL 25.920,00)', /- Lucro Presumido: IRPJ 48\.000,00 · 48\.000,00 · 48\.000,00; CSLL 25\.920,00 · /.test(sc), (sc.match(/- Lucro Presumido: IRPJ[^;]*;[^;]*/) || [''])[0]);
  chk('o que muda abre com a diferença entre os dois, e o recado de como responder fala da presunção contra o lucro', /O QUE MUDA O RESULTADO\n- Em 2027 o Presumido e o Real só diferem no IRPJ e na CSLL: /.test(sc)
    && /Entre o Presumido e o Real, de 2027 em diante a diferença é só o IRPJ e a CSLL \(a presunção contra o lucro\): diga o lucro em que os dois empatam e de onde veio o lucro da conta/.test(sc) && /Perguntaram o que falta pra o estudo ficar mais preciso: a precisão do estudo/.test(sc));
  chk('empresa sem cadastro, do Presumido, só com o Presumido e o Real: o Simples numa linha (sem cadastro, os impedimentos não são conferidos), o serviço sem o anexo, e a presunção nos números',
    /\nO SIMPLES NÃO ENTRA NESTE ESTUDO \(empresa do Lucro Presumido, só o Presumido contra o Real\): não fale dele na resposta, nem dos impedimentos\. Só se perguntarem: sem cadastro, o sistema não confere os impedimentos — o detalhe e a conta com ele são outra chamada, com objetivo "todos"\./.test(sc)
    && !/IMPEDIMENTOS DO SIMPLES/.test(sc) && /\n- Atividade 1: Serviços \[/.test(sc) && !/Serviços do (Anexo|fator)/.test(sc) && /presunção de 32% no IRPJ e 32% na CSLL/.test(sc), (sc.match(/- Atividade 1: [^\n]{0,80}/) || [''])[0]);
  const fsS = criarFerramentas({ banco, hoje: '2026-11-01', contexto: { comparativo_id: EST_SEM } });
  const scT = await fsS.comparativo({ objetivo: 'todos' });
  chk('o outro comparativo, pedido na pergunta: com o Simples (os impedimentos não conferidos, e o serviço com o anexo)', /\nComparativo: Simples × Presumido × Real \(pedido nesta pergunta; na tela, a escolha ainda não foi feita\)\. Os outros são outra chamada, com objetivo: [^\n]*Presumido × Real \("presumido_real"\)\./.test(scT)
    && /\n- Simples Nacional: últimos 12 meses R\$/.test(scT) && !/Fora desta comparação/.test(scT) && /Entrar no Simples/.test(scT) && !/O SIMPLES NÃO ENTRA NESTE ESTUDO/.test(scT)
    && /IMPEDIMENTOS DO SIMPLES: não conferidos \(empresa sem cadastro: o sistema não tem o CNAE, os sócios nem a natureza jurídica\)\./.test(scT) && /\n- Atividade 1: Serviços do /.test(scT), (scT.match(/- Atividade 1: [^\n]{0,80}/) || [''])[0]);
  // 28/12/2026 (a Thalia, pelo Samuel: "simular do SN para o Lucro Presumido, ao invés de já aparecer direto todos os outros
  // regimes"): o Simples contra um só. O regime de fora só aparece em três linhas: a dos outros comparativos, a do que ficou
  // de fora e o recado de não falar dele (e, na empresa que é dele hoje, no regime de hoje)
  const semAsLinhasDele = x => x.split('\n').filter(l => !/^(Comparativo: |- Fora desta comparação: |Na resposta: |Regime de hoje: )/.test(l)).join('\n');
  const DO_REAL = /\bReal\b|LALUR|\bDRE\b|lucro da contabilidade/, DO_PRESUMIDO = /Presumido|presunç/;
  for (const [quem, f] of [['o restaurante do Simples', fs], ['a empresa do Presumido', fsS]]) {
    const sp = await f.comparativo({ objetivo: 'simples_presumido' }), sr = await f.comparativo({ objetivo: 'simples_real' });
    chk('Simples × Presumido, ' + quem + ': os dois no resultado e por tributo, e nada do Real', /\nComparativo: Simples × Presumido \(pedido nesta pergunta/.test(sp) && /\n- Simples Nacional[^\n]*: últimos 12 meses /.test(sp) && /\n- Lucro Presumido[^\n]*: últimos 12 meses R\$/.test(sp)
      && /\n- Fora desta comparação: Lucro Real \(o comparativo é Simples × Presumido; com objetivo "todos", a conta põe os três\)\./.test(sp) && /O comparativo é só Simples × Presumido: não fale do Lucro Real, a não ser que perguntem\./.test(sp)
      && !DO_REAL.test(semAsLinhasDele(sp)), semAsLinhasDele(sp).split('\n').filter(l => DO_REAL.test(l)).slice(0, 4).join(' | ').slice(0, 500));
    chk('Simples × Real, ' + quem + ': o lucro decide, e nada do Presumido', /\nComparativo: Simples × Real \(pedido nesta pergunta/.test(sr) && /\n- Lucro Real[^\n]*: últimos 12 meses R\$/.test(sr) && /- Lucro contábil antes do IRPJ e da CSLL \(a DRE\): não informado/.test(sr)
      && /Entre o Simples e o Real, o que decide é o lucro da empresa \(no Simples, ele não entra na conta\): diga o lucro em que os dois empatam/.test(sr) && !DO_PRESUMIDO.test(semAsLinhasDele(sr)), semAsLinhasDele(sr).split('\n').filter(l => DO_PRESUMIDO.test(l)).slice(0, 4).join(' | ').slice(0, 500));
  }
  const spM = await fsS.comparativo({ objetivo: 'simples_presumido', e_se: { margem_lucro_real: 6 } });
  chk('o "e se" com o lucro no Simples × Presumido: diz que o lucro só faz a conta do Real, e como refazer', /- Atenção: o lucro só entra na conta do Lucro Real, que está fora deste comparativo: pra ver o efeito, refaça com objetivo "simples_real", "presumido_real" ou "todos"\./.test(spM)
    && !/o lucro só entra na conta do Lucro Real/.test(await fsS.comparativo({ objetivo: 'simples_real', e_se: { margem_lucro_real: 6 } })), spM.slice(0, 600));
  chk('o aviso do limite no Simples × Presumido: quanto dá no que sobra', /Na resposta: o aviso do limite vem na primeira frase[^\n]*diga desde quando e quanto dá no Lucro Presumido\)/.test(await fs.comparativo({ objetivo: 'simples_presumido' })));
  chk('o comparativo que não existe é ignorado (vale o sugerido)', /\nComparativo: Presumido × Real \(ainda não escolhido na tela/.test(await fsS.comparativo({ objetivo: 'constructor' })) && /\nComparativo: Presumido × Real \(ainda não escolhido na tela/.test(await fsS.comparativo({ objetivo: 7 })));
  const scL = await fsS.comparativo({ e_se: { lucro_contabil_12_meses: 100000 } });
  // a DRE de R$ 100.000 no Presumido de serviço (ISS 3% e PIS/Cofins 3,65% já descontados): em 2027 saem o PIS/Cofins e
  // entra a CBS/IBS; o "e se" fica no mesmo comparativo (Presumido × Real)
  chk('o "e se" com o lucro da contabilidade: de vazio pra R$ 100.000, no mesmo comparativo, com o lucro do Real pela contabilidade', /- Lucro contábil antes do IRPJ e da CSLL \(a DRE\): — → R\$\s?100\.000,00/.test(scL)
    && /\nComparativo: Presumido × Real \(/.test(scL) && /lucro antes do IR, o da contabilidade com os tributos de hoje trocados pelos do Real: últimos 12 meses R\$/.test(scL)
    && /SEM A MUDANÇA \(o estudo\), em 2027: Lucro Presumido R\$\s?[\d.]+,\d\d · Lucro Real R\$\s?[\d.]+,\d\d — o mais barato: /.test(scL) && !/SEM A MUDANÇA[^\n]*Simples Nacional/.test(scL), scL.slice(0, 700));
  chk('o resumo gravado, numa linha: só os regimes do comparativo do estudo (o de antes de 11/11/2026, os três)',
    /^em 2027 o mais barato é o Lucro Real \(Lucro Presumido R\$\s?20\.000,00 · Lucro Real R\$\s?18\.000,00\), R\$\s?2\.000,00 a menos que o segundo$/.test(resumoDoResultado({ anoDecisao: 2027, melhor: 'real', diferenca: 2000, regimes: ['presumido', 'real'], totais: { 2027: { simples: null, presumido: 20000, real: 18000 } } }))
    && /Simples Nacional fora · Lucro Presumido R\$\s?20\.000,00/.test(resumoDoResultado({ anoDecisao: 2027, melhor: 'real', diferenca: 2000, totais: { 2027: { simples: null, presumido: 20000, real: 18000 } } })) && resumoDoResultado(null) === 'sem resultado gravado');
  const pn = await fsP.comparativo({ empresa: 'prospect do diego' });
  chk('pelo nome, o estudo de empresa sem cadastro', /^COMPARATIVO TRIBUTÁRIO — PROSPECT DO DIEGO LTDA/.test(pn), pn.slice(0, 200));
  chk('pessoa física: o comparativo é de empresa', /JOAO DA SILVA é pessoa física \(IRPF\): o comparativo tributário é de empresa\./.test(await fsP.comparativo({ empresa: ID_PF })));
  const ve = await fsP.ver_empresa({ empresa: ID_P });
  chk('ver_empresa: o estudo gravado, numa linha, e onde ver o resto', /Comparativo tributário: estudo gravado em 01\/11\/2026 por Samuel — em 2027 o mais barato é o Lucro Presumido \(Simples Nacional fora · Lucro Presumido R\$\s?200\.000,00 · Lucro Real R\$\s?201\.234,50\), R\$\s?1\.234,50 a menos que o segundo \(os números, o porquê, o que falta e o "e se": comparativo\)/.test(ve), ve.split('\n').find(l => /Comparativo/.test(l)));
  chk('consultar: os estudos, sem a entrada', TABELAS.comparativos && !TABELAS.comparativos.cols.includes('entrada') && TABELAS.comparativos.cols.includes('resultado'));
  chk('a etapa do comparativo e a do "e se"', descreverEtapa('comparativo', {}) === 'Fazendo a conta do comparativo' && descreverEtapa('comparativo', { empresa: 'Padaria', e_se: { folha_12_meses: 1 } }) === 'Refazendo o comparativo com o "e se" de Padaria');
  chk('o prompt: a tela no mapa e quando usar o comparativo (e o "e se" que não grava)', /Comparativo tributário \(fiscal-comparativo\.html — /.test(montarSistema()[0].text) && /use comparativo\. É a mesma conta da tela Comparativo tributário/.test(INSTRUCOES)
    && /outro número é outra chamada, com e_se, que não grava nada/.test(INSTRUCOES) && /é da Reforma \(perguntar_reforma\)/.test(INSTRUCOES));
  chk('o preâmbulo com o estudo de empresa sem cadastro', /Estudo do Comparativo tributário aberto na tela: PROSPECT LTDA, empresa sem cadastro — "esta empresa" é ela/.test(preambulo({ hoje: '2026-11-01', estudo: 'PROSPECT LTDA' })));
}
{
  // 11/11/2026 — a indústria do Presumido com o Simples vedado pelo cadastro (um CNAE secundário impeditivo e uma pessoa
  // jurídica entre os sócios), os números do Domínio pela ponte e a contabilidade feita até julho
  const ID_I = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
  const mes = i => new Date(Date.UTC(2025, i, 1)).toISOString().slice(0, 7);
  const extras = {
    clientes: [...CLIENTES, { id: ID_I, nome_principal: 'INDUSTRIA DE TESTE LTDA', nome_fantasia: null, documento: '88888888000188', tipo_pessoa: 'PJ', regime_tributario: 'Lucro Presumido', status: 'ativo', cidade: 'Igrejinha', uf: 'RS',
      cnae_principal: '1091-1/02 - Fabricação de produtos de padaria e confeitaria com predominância de produção própria', cnaes_secundarios: ['4637-1/04 - Comércio atacadista de pães, bolos, biscoitos e similares', '7820-5/00 - Locação de mão-de-obra temporária'], natureza_juridica: 'Sociedade Empresária Limitada' }],
    socios: [{ cliente_id: ID_I, nome: 'SOCIA DE TESTE', cpf: '999.888.777-66', participacao_percentual: 50 }, { cliente_id: ID_I, nome: 'HOLDING INVENTADA LTDA', cpf: '12.345.678/0001-99', participacao_percentual: 50 }],
    dominio_mensal: Array.from({ length: 12 }, (_, i) => ({ codigo: 800, cliente_id: ID_I, competencia: mes(9 + i), receita_bruta: 50000, receita_mercadorias: 50000, receita_servicos: 0, receita_simples: null,
      compras: 30000, servicos_tomados: 2000, ativo_e_consumo: 0, salarios: 0, decimo_terceiro: 0, pro_labore_valor: 1621 })),
    receita_empresas: [{ cliente_id: ID_I, pendencias: [{ orgao: 'RFB', titulo: 'Débito' }], situacao_fiscal_em: '2026-11-03' }],
    contabil_empresas: [{ cliente_id: ID_I, faz: true, inicio: '2025-01', fim: null, responsavel: 'Adaini' }],
    contabil_meses: Array.from({ length: 19 }, (_, i) => ({ cliente_id: ID_I, competencia: mes(i), situacao: 'feita', feita_em: '2026-08-10' })),
    dominio_andamento: [{ cliente_id: ID_I, banco_contas: 2, banco_ate: '2026-06-11', banco_ultimo: '2026-07-31' }],
    rt_casos: [], rt_parametros: [{ chave: 'aliq_ref_2027', valor: { cbs: 11.3, cbs_aplicada: 11.2, ibs: 0.1 } }], fr_empresas: [], fr_lancamentos: [], receita_pgdas: [], comparativos: []
  };
  // o andamento da contabilidade no Domínio (a versão 3 da ponte): de maio a julho de 2026, uma conta transitória com saldo
  extras.dominio_mensal.forEach(l => { Object.assign(l, { notas_saida: 10, notas_entrada: 5, lanc_fiscal: 15, lanc_folha: 1, folha_lancada: 1621, receita_lancada: 50000, caixa_negativo: 0,
    transitorias: l.competencia >= '2026-05' ? 1 : 0, transitorias_valor: l.competencia >= '2026-05' ? 9000 : 0 }); });
  const { banco } = bancoFalso({ extras });
  const fs = criarFerramentas({ banco, hoje: '2026-11-11', contexto: { cliente_id: ID_I }, usuario: { email: 'fiscal@macedoereis.com.br', nome: 'Thalia', socio: false } });
  const t = await fs.comparativo({});
  // pedido do Samuel, 11/11/2026 (18h25): "se não estou querendo um comparativo que envolva o simples, não é de uma empresa
  // do simples, pra que aparecer isso? precisamos ser objetivos com a ferramenta" — só o Presumido contra o Real numa
  // empresa do regime geral, o Simples não entra no texto: o motivo da sugestão é o regime dela, e os impedimentos ficam
  // numa linha só, pra quando perguntarem (o detalhe vem com objetivo "todos")
  chk('a empresa do Presumido: o sugerido é só o Presumido contra o Real, e o motivo é o regime dela', /\nComparativo: Presumido × Real \(ainda não escolhido na tela [^\n]*o sistema sugere este — A empresa está no Lucro Presumido: a escolha de todo ano é entre o Presumido e o Real\.\)/.test(t), (t.match(/Comparativo: [^\n]*/) || [''])[0]);
  chk('só o Presumido contra o Real: o Simples não entra no texto — uma linha, pra quando perguntarem, sem a lista dos impedimentos', /\nO SIMPLES NÃO ENTRA NESTE ESTUDO \(empresa do Lucro Presumido, só o Presumido contra o Real\): não fale dele na resposta, nem dos impedimentos\. Só se perguntarem: hoje o cadastro veda o Simples pra ela \(CNAE secundário impeditivo: 7820-5\/00 \(Locação de mão-de-obra temporária\) · pessoa jurídica no quadro de sócios: HOLDING INVENTADA LTDA \(50% do capital\)\) — o detalhe e a conta com ele são outra chamada, com objetivo "todos"\./.test(t)
    && !/IMPEDIMENTOS DO SIMPLES/.test(t) && !/O sistema não confere/.test(t) && !/Anexo VI|Basta constar no CNPJ|A conferir: O relatório de situação fiscal/.test(t) && !/Fora desta comparação/.test(t), (t.match(/O SIMPLES NÃO ENTRA[^\n]*/) || [''])[0]);
  // o que sobra do Simples no texto: a linha do outro comparativo, a de cima e o campo das compras de fornecedor do Simples
  const doSimples = t.split('\n').filter(l => { const x = l.replace(/fornecedor do Simples/g, ''); return /simples|fator r/i.test(x) || /\bDAS\b|Anexo [IV]+\b|PGDAS/.test(x); });
  chk('fora essas duas linhas, nada do Simples (nem o anexo, nem o DAS, nem o fator r)', doSimples.length === 2 && /^Comparativo: Presumido × Real/.test(doSimples[0]) && /^O SIMPLES NÃO ENTRA NESTE ESTUDO/.test(doSimples[1]), doSimples.map(l => l.slice(0, 90)));
  chk('o documento dos sócios (o CPF e o CNPJ da sócia) não sai na resposta', !/12\.345\.678|12345678000199|999\.888\.777|99988877766/.test(t));
  // IRPJ 15% × 8% × 600.000 = 7.200; CSLL 9% × 12% × 600.000 = 6.480; o empate do Real: 13.680 ÷ 24% = 57.000 (9,5% da receita)
  chk('os números do Domínio pela ponte e a conta à mão do Presumido (IRPJ 7.200,00, CSLL 6.480,00; o empate em R$ 57.000,00)', /receita R\$\s?600\.000,00 \[Domínio, pela ponte: /.test(t) && /- Lucro Presumido: IRPJ 7\.200,00 · 7\.200,00 · 7\.200,00; CSLL 6\.480,00 · /.test(t)
    && /O Real empata com o Presumido em 2027 com lucro de R\$\s?57\.000,00 antes do IR \(9,5% da receita\)/.test(t), (t.match(/- Lucro Presumido: IRPJ[^;]*;[^;]*/) || [''])[0]);
  chk('a precisão: o lucro da contabilidade é o que falta e decide; a contabilidade feita até julho nos números e na missão', /PRECISÃO DO ESTUDO: falta o que pode virar o resultado\nFalta, pra ficar mais preciso \(o que decide primeiro\):\n- O lucro da contabilidade \[decide o resultado\]: é o número que decide entre o Presumido e o Real/.test(t)
    && /- A contabilidade, pelo Controle das contabilidades: feita até jul\/26 · quem cuida: Adaini\./.test(t)
    && /\[falta · decide o resultado\] O lucro da contabilidade: Falta o lucro da DRE, antes do IRPJ e da CSLL\. Pelo Controle das contabilidades, ela está feita até jul\/26: use a DRE de out\/25 a jul\/26 \(10 dos 12 meses da receita\): ago\/26 e set\/26 entram pela margem desses 10\./.test(t)
    && /\(na tela: digitar o lucro da DRE, ou marcar "Seguir com a estimativa"\)/.test(t) && /Já está na conta: a receita dos 12 meses \(veio do Domínio pela ponte\)/.test(t), (t.match(/PRECISÃO DO ESTUDO[\s\S]{0,300}/) || [''])[0]);
  // pedido do Samuel, 11/11/2026 (20h11): a DRE até onde a contabilidade está feita, e a confirmação de quem cuida dela,
  // com o que o Domínio mostra daqueles meses
  chk('a DRE a pedir (até julho), o que o Domínio mostra da contabilidade e a confirmação que falta', /- Lucro contábil antes do IRPJ e da CSLL \(a DRE\): não informado — [^\n]*\]\. A DRE a pedir: de out\/25 a jul\/26 \(10 dos 12 meses da receita, até onde a contabilidade está feita\); os que faltam entram pela margem dos outros/.test(t)
    && /- O que o Domínio mostra da contabilidade de out\/25 a jul\/26: conta transitória ou a classificar com saldo de mai\/26 a jul\/26 \(R\$\s?9\.000 em jul\/26\); a conta de banco mais atrasada está lançada até 11\/06\/2026 \(3 de 10 meses com problema\)\./.test(t)
    && /- A confirmação de quem cuida da contabilidade dela \(Adaini\) de que o resultado até jul\/26 é confiável: falta \(na tela, a missão "A confirmação da contabilidade", que confirma com um clique ou manda a pergunta pro vigia de quem cuida\)\./.test(t)
    && /\[a conferir · decide o resultado\] A confirmação da contabilidade: Antes de apresentar, confirme com quem cuida da contabilidade dela \(Adaini\)/.test(t)
    && /- A confirmação da contabilidade \[decide o resultado\]: o lucro errado troca o resultado entre o Presumido e o Real/.test(t), (t.match(/- O que o Domínio mostra[^\n]*\n[^\n]*/) || [''])[0]);
  chk('a resposta do Presumido contra o Real pede de onde veio o lucro (a ponte ou a DRE digitada), o mês, a confirmação e os problemas do Domínio', /de onde veio o lucro da conta — o da contabilidade \(trazido do Domínio pela ponte ou digitado da DRE: até que mês ele vai e se quem cuida da contabilidade já confirmou; se o Domínio mostra problema naqueles meses, diga quais\)/.test(t));
  chk('sem a versão 5 da ponte nesta empresa: o texto diz que o Domínio ainda não trouxe o resultado', /\n- O Domínio, pela ponte: ainda sem o resultado da contabilidade desta empresa \(o lucro, por enquanto, é digitado da DRE\)\./.test(t)
    && /Fonte: O lucro da contabilidade \[falta\] — [^\n]*A ponte do Domínio ainda não leu o resultado da contabilidade desta empresa: por enquanto, digite o lucro da DRE\./.test(t));
  chk('as fases do caminho (a receita e a presunção, o lucro do Real, o resto da conta, o veredito), sem prazo do Simples', /\n1\. A receita e a presunção — /.test(t) && /\n2\. O lucro do Real — /.test(t) && /\n3\. O resto da conta — /.test(t) && /\n4\. O veredito — /.test(t)
    && /PRAZOS PRA DECIDIR\n- Presumido ou Real em 2027: [^\n]*A escolha vale pro ano inteiro/.test(t) && !/Entrar no Simples/.test(t));
  // pedido do Samuel, 11/11/2026 (19h12): a atividade e a presunção, o próprio sistema apura pelas notas do Domínio
  chk('a presunção apurada pelas notas do Domínio: a missão cumprida, a fonte da fase e a origem da atividade, sem mandar conferir', /\[cumprida: apurado pelas notas do Domínio\] A atividade e a presunção: Nas notas do Domínio de out\/25 a set\/26, toda a receita é venda de mercadoria\. A conta usou: Indústria, 8% no IRPJ e 12% na CSLL sobre R\$\s?600\.000\./.test(t)
    && /- Fonte: A atividade de cada receita \(a presunção\) \[apurado pelas notas do Domínio, de out\/25 a set\/26\] — onde buscar: As notas de saída e de serviço do Domínio: toda a receita é venda de mercadoria\. Venda de mercadoria presume 8% no IRPJ e 12% na CSLL; serviço, 32% nos dois\. Automático: a ponte do Domínio traz todo dia/.test(t)
    && /- Atividade 1: Indústria \[Domínio, pela ponte: toda a receita das notas de out\/25 a set\/26 é venda de mercadoria\] — /.test(t) && /Já está na conta: [^\n]*a atividade e a presunção \(apurado pelas notas do Domínio\)/.test(t)
    && !/pelo CNAE do cadastro[^\n]*confira/.test(t), (t.match(/\] A atividade e a presunção: [^\n]*/) || [''])[0]);
  // o estudo gravado com a DRE de outubro a julho (R$ 40.000 em 10 dos 12 meses: R$ 48.000 nos 12) e a confirmação de quem
  // cuida da contabilidade
  {
    const gravado = { id: 'eeee1111-2222-4333-8444-555566667777', cliente_id: ID_I, nome: null, atualizado_em: '2026-11-11T23:00:00Z', atualizado_por: 'fiscal@macedoereis.com.br',
      entrada: { v: 1, entrada: { atividades: [{ tipo: 'industria', receita: 600000 }], compras: 360000, proLabore: 19452, regimeAtual: 'presumido', objetivo: 'presumido_real', lucroContabil: 40000, lucroDe: '2025-10', lucroAte: '2026-07', lucroReceita: 500000 },
        origens: { lucroContabil: { fonte: 'digitado', texto: 'digitado' }, lucroConfirmado: { fonte: 'confirmado', ate: '2026-07', nome: 'Samuel', em: '2026-11-11' } } } };
    const fsG = criarFerramentas({ banco: bancoFalso({ extras: { ...extras, comparativos: [gravado] } }).banco, hoje: '2026-11-11', contexto: { cliente_id: ID_I }, usuario: { email: 'fiscal@macedoereis.com.br', nome: 'Thalia', socio: false } });
    const tg = await fsG.comparativo({});
    chk('com a DRE de 10 dos 12 meses: o período, o lucro levado aos 12 meses e a confirmação feita', /- Lucro contábil antes do IRPJ e da CSLL \(a DRE\): R\$\s?40\.000,00 \[digitado\] — a DRE de out\/25 a jul\/26 \(10 dos 12 meses da receita\): levado aos 12 meses pela receita \(a margem dos meses que a DRE tem\), R\$\s?48\.000,00/.test(tg)
      && /- A confirmação de quem cuida da contabilidade dela \(Adaini\) de que o resultado até jul\/26 é confiável: feita por Samuel em 11\/11\/2026\./.test(tg)
      && /\[cumprida: confirmado por Samuel em 11\/11\/2026\] A confirmação da contabilidade: Samuel confirmou com quem cuida da contabilidade dela \(Adaini\) que o resultado até jul\/26 é confiável, em 11\/11\/2026\./.test(tg)
      && /\[cumprida: digitado\] O lucro da contabilidade: Lucro de R\$\s?40\.000 na DRE de out\/25 a jul\/26 \(10 dos 12 meses da receita\): com ago\/26 e set\/26 pela mesma margem, lucro de R\$\s?48\.000 nos 12 meses\./.test(tg)
      && /O lucro do Real parte do lucro da contabilidade \(R\$\s?40\.000,00 na DRE: R\$\s?48\.000,00 nos 12 meses, pela receita\)/.test(tg), (tg.match(/- Lucro contábil[^\n]*/) || [''])[0]);
    const tge = await fsG.comparativo({ e_se: { lucro_contabil_12_meses: 60000 } });
    chk('o "e se" sobre a DRE de 10 meses: o de antes é o dos 12 meses (R$ 48.000), e o novo entra como o dos 12 meses', /- Lucro contábil antes do IRPJ e da CSLL \(a DRE\): R\$\s?48\.000,00 → R\$\s?60\.000,00/.test(tge), (tge.match(/- Lucro contábil[^\n]*/) || [''])[0]);
  }
  // 11/11/2026 (22h13, o "vai" do Samuel pra versão 5 da ponte): o resultado da contabilidade chega mês a mês, e o lucro do
  // Real entra sozinho até onde o Controle dá a contabilidade como feita — o assistente diz de onde veio e o que o Domínio
  // tem hoje; a venda com alíquota zero sai do CST das notas
  {
    const v5 = (o = {}) => ({ ...extras, dominio_mensal: extras.dominio_mensal.map(l => ({ ...l, resultado_antes_ir: 3000, irpj_csll_lancados: 500, receitas_financeiras: 0, lanc_resultado: 12,
      pc_tributada: 20000, pc_monofasica: 0, pc_st: 0, pc_aliquota_zero: 30000, pc_isenta: 0, pc_sem_incidencia: 0, pc_suspensa: 0, pc_outras: 0, pc_sem_cst: 0, ...((o.linhas || {})[l.competencia] || {}) })), comparativos: o.comparativos || [] });
    const texto = async o => { const b = bancoFalso({ extras: v5(o) }); return { t: await criarFerramentas({ banco: b.banco, hoje: '2026-11-12', contexto: { cliente_id: ID_I }, usuario: { email: 'fiscal@macedoereis.com.br', nome: 'Thalia', socio: false } }).comparativo({}), pedidos: b.log.map(x => decodeURIComponent(x.caminho)) }; };
    const { t: t5, pedidos } = await texto();
    chk('a leitura do Domínio pede as colunas da versão 5 (o resultado e o CST do PIS/Cofins)', (pedidos || []).some(u => /dominio_mensal\?/.test(u) && /resultado_antes_ir/.test(u) && /lanc_resultado/.test(u) && /pc_aliquota_zero/.test(u)), (pedidos || []).filter(u => /dominio_mensal/.test(u)).map(u => u.slice(0, 80)));
    chk('o lucro veio do Domínio pela ponte: R$ 30.000 de outubro a julho, levado aos 12 meses (R$ 36.000), e o Domínio de hoje é o mesmo', /- Lucro contábil antes do IRPJ e da CSLL \(a DRE\): R\$\s?30\.000,00 \[Domínio, pela ponte: o resultado da contabilidade de out\/25 a jul\/26\] — a DRE de out\/25 a jul\/26 \(10 dos 12 meses da receita\): levado aos 12 meses pela receita \(a margem dos meses que a DRE tem\), R\$\s?36\.000,00/.test(t5)
      && /\n- O Domínio, pela ponte, hoje: o mesmo resultado do estudo, de out\/25 a jul\/26 \(lucro de R\$\s?30\.000,00; 120 lançamentos em conta de resultado; IRPJ e CSLL lançados no período, fora do resultado: R\$\s?5\.000,00\)\./.test(t5), (t5.match(/- Lucro contábil[^\n]*\n[^\n]*/) || [''])[0]);
    chk('a missão do lucro cumprida pela ponte, a confirmação de quem cuida ainda aberta, e a fonte da fase diz que é automático', /\[cumprida: veio do Domínio pela ponte\] O lucro da contabilidade: Lucro de R\$\s?30\.000 na DRE de out\/25 a jul\/26 \(10 dos 12 meses da receita\)/.test(t5)
      && /\[a conferir · decide o resultado\] A confirmação da contabilidade: /.test(t5) && /Fonte: O lucro da contabilidade \[veio do Domínio pela ponte: a DRE de out\/25 a jul\/26 \(10 de 12 meses\)\] — [^\n]*Automático: a ponte do Domínio traz o resultado de cada mês/.test(t5)
      && !/ainda sem o resultado da contabilidade/.test(t5), (t5.match(/\] O lucro da contabilidade: [^\n]{0,200}/) || [''])[0]);
    chk('a venda com alíquota zero pelo CST das notas: 60%, com a origem, e a missão do PIS/Cofins cumprida pela ponte', /vendas com alíquota zero de PIS\/Cofins 60% \[Domínio, pela ponte: 60% das vendas de mercadoria com alíquota zero de PIS\/Cofins nas notas de out\/25 a set\/26\]/.test(t5)
      && /\[cumprida: veio do Domínio pela ponte\] O PIS\/Cofins das vendas: /.test(t5), (t5.match(/vendas com alíquota zero[^;\n]*/) || [''])[0]);
    // 12/11/2026 (a primeira empresa do Comparativo): o CST das notas em 60% da venda, e a apuração do PIS/Cofins do Domínio
    // sem nada na base cheia e com 0,365% da receita sem o ICMS recolhidos desde abril de 2026 — a alíquota zero entra
    // pela apuração; e o prejuízo de R$ 20.000 por mês na contabilidade, bem além do que as notas explicam
    const ap = { linhas: Object.fromEntries(Array.from({ length: 12 }, (_, i) => [mes(9 + i), { pc_tributada: 20000, pc_aliquota_zero: 10000, pc_outras: 20000, icms_saidas: 5000, icms_st_saidas: 0, ipi_saidas: 0,
      base_pis_cofins: 0, pis_apurado: 0, cofins_apurada: 0, creditos_pis_cofins: 0, pis_cofins_a_recolher: mes(9 + i) >= '2026-04' ? 164.25 : 0, resultado_antes_ir: -20000 }])) };
    const { t: ta, pedidos: pa } = await texto(ap);
    chk('a leitura do Domínio pede a apuração do PIS/Cofins e o ICMS das saídas', pa.some(u => /dominio_mensal\?/.test(u) && /pis_cofins_a_recolher/.test(u) && /base_pis_cofins/.test(u) && /icms_saidas/.test(u)));
    chk('sem o CST em toda a venda, a alíquota zero vem da apuração do PIS/Cofins do Domínio, e a missão fica cumprida pela ponte', /vendas com alíquota zero de PIS\/Cofins 100% \[Domínio, pela ponte: pela apuração do PIS\/Cofins de out\/25 a set\/26, a venda é de alíquota zero \(ou isenta\) e recolhe 10% da alíquota desde abril de 2026 \(0,37% da receita sem o ICMS\)\] \(fora da Cesta Básica Nacional: pagam 10% da alíquota desde abril de 2026/.test(ta)
      && /\[cumprida: veio do Domínio pela ponte\] O PIS\/Cofins das vendas: /.test(ta), (ta.match(/vendas com alíquota zero[^;\n]*/) || [''])[0]);
    // o empate: R$ 57.000 (os R$ 13.680 de IRPJ e CSLL do Presumido ÷ 24%); o prejuízo de R$ 261.031,35 no Real de 2027
    // (os R$ 240.000 da DRE levada aos 12 meses, com a troca dos tributos): faltam R$ 318.031,35, 88% dos R$ 360.000 de compras.
    // Desde 09/12/2026 o ICMS das vendas é o destacado nas notas (10%, não os 17% do padrão): a CBS e o IBS de 2027 sobre
    // R$ 42.000 a mais (11,3%: R$ 4.746,00) menos o PIS/Cofins de 2026 que a DRE descontou a mais (0,365% × 9/12: R$ 114,98)
    // = R$ 4.631,02 a menos no lucro do Real (antes, R$ 313.400,33 e R$ 256.400,33)
    chk('o que muda o resultado: quanto do custo teria de ser estoque pra o Presumido passar, contra as compras', /\n- Pra o Presumido ficar mais barato que o Real em 2027, o lucro do Real teria de subir R\$\s?318\.031,35: é o quanto do custo e da despesa que a contabilidade lançou teria de ser estoque que ficou no fim do período, investimento \(que vai pro ativo\) ou lançamento de outro ano\. São 88% das compras dos 12 meses \(R\$\s?360\.000,00\)\.\n/.test(ta)
      && /com lucro de R\$\s?57\.000,00 antes do IR \(9,5% da receita\) — abaixo disso, o Real é mais barato; a conta deu prejuízo de R\$\s?261\.031,35, pela contabilidade\./.test(ta),
      (ta.match(/\n- Pra o Presumido ficar[^\n]*/) || [''])[0]);
    chk('a confirmação da contabilidade diz o custo que só ela tem, além das notas e da folha', /A contabilidade tem R\$\s?[\d.]+ de custo ou despesa além das notas e da folha \(\d+% da receita\)\./.test(ta) && /Pergunte o que é: a depreciação, os juros, o ajuste do estoque, lançamento de outro período\./.test(ta),
      (ta.match(/Pela contabilidade, o resultado no Real[^\n]{0,300}/) || [''])[0]);
    // o tamanho: o estudo é um documento só e passa dos 14 mil das outras ferramentas — o laço dá a ele o limite dele, e o
    // fim (os prazos, os avisos e as instruções da resposta) chega inteiro
    chk('o limite do texto do comparativo é o que o servidor passa ao laço, acima dos 14 mil das outras ferramentas', LIMITE_DO_TEXTO === 30000 && LIMITES_DE_SAIDA.comparativo === LIMITE_DO_TEXTO && LIMITE_SAIDA === 14000
      && /limites: LIMITES_DE_SAIDA/.test(readFileSync(raiz + 'supabase/functions/assistente/servidor.js', 'utf8')));
    chk('o estudo de verdade passa dos 14 mil caracteres e cabe no limite dele, com o fim inteiro', ta.length > LIMITE_SAIDA && ta.length < LIMITE_DO_TEXTO && /\nPRAZOS PRA DECIDIR\n/.test(ta) && /\nAVISOS DA CONTA\n/.test(ta) && /\nNa resposta: [^\n]+ Mudar o estudo é na tela Comparativo tributário\.$/.test(ta), ta.length);
    const visto = async limites => { let v = null; let n = 0;
      await responder({ chamar: async c => { if (++n === 2) v = c.messages.at(-1).content[0].content; return n === 1 ? { stop_reason: 'tool_use', content: [{ type: 'tool_use', id: 'c1', name: 'comparativo', input: {} }], usage: {} } : { stop_reason: 'end_turn', content: [{ type: 'text', text: 'Ok.' }], usage: {} }; },
        sistema: 's', definicoes: DEFINICOES, ferramentas: { comparativo: async () => ta }, mensagem: 'x', ...(limites ? { limites } : {}) });
      return v; };
    chk('pelo laço: com o limite do servidor o estudo chega inteiro ao modelo; sem ele, cortado nos 14 mil (como era)', (await visto(LIMITES_DE_SAIDA)) === ta && /…\(cortado: a saída passou de 14 mil caracteres\)$/.test(await visto(null)) && (await visto(null)).length < 14100
      && /…\(cortado: a saída passou de 15 mil caracteres\)$/.test(await visto({ comparativo: 15000 })) && (await visto({ comparativo: 'x' })).length < 14100 && (await visto({ outra: 99999 })).length < 14100);
    // o estudo que passasse do limite perde só as linhas de onde buscar cada informação: o fim segue inteiro
    {
      const b = bancoFalso({ extras: v5(ap) });
      const r = await estudoDaPergunta({ banco: b.banco, termo: null, contexto: { cliente_id: ID_I }, acharEmpresa: async () => ({ id: ID_I }) });
      const conta = contaDoEstudo({ ...r.estudo, aliq2027: { cbs: 11.3, cbs_aplicada: 11.2, ibs: 0.1 }, hoje: '2026-11-12' });
      const inteiro = textoDoComparativo({ estudo: r.estudo, conta }), curto = textoDoComparativo({ estudo: r.estudo, conta, limite: inteiro.length - 1 });
      chk('acima do limite, saem as linhas "Fonte:" (com o aviso de onde ver) e o resto fica igual', inteiro === ta && /\n   - Fonte: /.test(inteiro) && !/\n   - Fonte: /.test(curto) && curto.length < inteiro.length
        && /\n\(Pelo tamanho do estudo, ficou de fora onde buscar cada informação: a tela mostra em "O que usar nesta fase"\.\)\nPróximo passo: /.test(curto)
        && curto.split('\n').filter(l => !/^\(Pelo tamanho/.test(l)).join('\n') === inteiro.split('\n').filter(l => !/^   - Fonte: /.test(l)).join('\n'), [inteiro.length, curto.length]);
    }
    // o estudo gravado com o lucro digitado: o Domínio aparece pra comparar, com o botão da tela
    const digitado = [{ id: 'eeee1111-2222-4333-8444-555566667777', cliente_id: ID_I, nome: null, atualizado_em: '2026-11-11T23:00:00Z', atualizado_por: 'fiscal@macedoereis.com.br',
      entrada: { v: 1, entrada: { atividades: [{ tipo: 'industria', receita: 600000 }], compras: 360000, proLabore: 19452, regimeAtual: 'presumido', objetivo: 'presumido_real', lucroContabil: 40000, lucroDe: '2025-10', lucroAte: '2026-07', lucroReceita: 500000 },
        origens: { lucroContabil: { fonte: 'digitado', texto: 'digitado' } } } }];
    const td = (await texto({ comparativos: digitado })).t;
    chk('o lucro digitado no estudo e outro no Domínio: o texto diz os dois e o botão da tela', /R\$\s?40\.000,00 \[digitado\]/.test(td) && /\n- O Domínio, pela ponte, hoje: o resultado da contabilidade de out\/25 a jul\/26 é lucro de R\$\s?30\.000,00 \(antes do IRPJ e da CSLL, sem o zeramento\) — diferente do lucro digitado no estudo: na tela, "Usar o do Domínio" troca pelo dele\./.test(td)
      && /\[cumprida: digitado\] O lucro da contabilidade: [^\n]*Pelo Domínio, o resultado de out\/25 a jul\/26 é lucro de R\$\s?30\.000\./.test(td), (td.match(/- O Domínio, pela ponte[^\n]*/) || [''])[0]);
    // o lucro que veio da ponte e o Domínio já mostra outro no mesmo período: a missão reaberta
    const velho = [{ ...digitado[0], entrada: { v: 1, entrada: { ...digitado[0].entrada.entrada, lucroContabil: 30000 }, origens: { lucroContabil: { fonte: 'ponte', texto: 'Domínio, pela ponte: o resultado da contabilidade de out/25 a jul/26' } } } }];
    const tv = (await texto({ comparativos: velho, linhas: { '2026-03': { resultado_antes_ir: 8000 } } })).t;
    chk('o lucro da ponte que ficou velho: o texto avisa em maiúsculas e a missão está reaberta, com o "Atualizar pelo Domínio"', /O LUCRO DO ESTUDO VEIO DA PONTE E O DOMÍNIO JÁ MOSTRA OUTRO NÚMERO no mesmo período \(entrou lançamento depois\): na tela, "Atualizar pelo Domínio", e a missão do lucro reabriu\./.test(tv)
      && /\[a conferir · decide o resultado\] O lucro da contabilidade: [^\n]*hoje ele mostra lucro de R\$\s?35\.000\. \(na tela: clicar "Atualizar pelo Domínio"\)/.test(tv), (tv.match(/\] O lucro da contabilidade: [^\n]*/) || [''])[0].slice(-220));
    // o mês feito no Controle e sem lançamento de resultado no Domínio: nunca lucro zero
    const ts = (await texto({ linhas: { '2026-07': { lanc_resultado: 0, resultado_antes_ir: null } } })).t;
    chk('julho sem lançamento em conta de resultado: o lucro não entra, e o texto diz que não é lucro zero', /não informado — a conta estima o lucro do Real/.test(ts)
      && /\n- O Domínio, pela ponte: sem lançamento em conta de resultado em jul\/26, que o Controle das contabilidades dá como feito: o resultado desses meses não está no Domínio, e a ponte não traz o lucro \(não é lucro zero\)\./.test(ts), (ts.match(/- O Domínio, pela ponte[^\n]*/) || [''])[0]);
    // a lista branca: as colunas da versão 5 são lidas pelo consultar, com as notas do resultado e do CST
    const D = TABELAS.dominio_mensal;
    chk('a lista branca do Domínio tem as 55 colunas da versão 5, com as notas do resultado (nunca lucro zero) e do CST', ['resultado_antes_ir', 'irpj_csll_lancados', 'receitas_financeiras', 'lanc_resultado', 'pc_tributada', 'pc_aliquota_zero', 'pc_sem_cst',
      'venda_producao', 'saidas_exterior', 'icms_saidas', 'icms_compras', 'iss_devido', 'base_pis_cofins', 'pis_cofins_a_recolher', 'receita_irpj_8', 'receita_csll_12', 'apuracao_trimestral', 'base_irpj', 'csll_apurada'].every(c => D.cols.includes(c))
      && D.cols.length === new Set(D.cols).size && /NUNCA lucro zero/.test(D.notas.resultado_antes_ir) && /controle das contabilidades/.test(D.notas.resultado_antes_ir) && /no Simples a venda cai toda em pc_sem_cst/.test(D.notas.pc_tributada)
      && /a versão 5/.test(D.desc) && /resultado \(a 5, 11\/11\/2026\)/.test(TABELAS.dominio_rodadas.notas.faltou), D.cols.length);
  }
  // 11/11/2026 (21h19, o "vai" do Samuel): a pergunta da confirmação no vigia de quem cuida da contabilidade — o assistente
  // lê o estado dela pela função do banco (banco.chamar, com o login de quem pergunta) e diz onde ela está
  {
    const PG = { id: 'p1', ate: '2026-07', situacao: 'aberta', sim: false, para: 'Adaini', para_email: 'contabil@macedoereis.com.br', pedida_por: 'Samuel', criada_em: '2026-11-12T00:30:00+00:00', resposta: null, resposta_texto: null, respondida_em: null };
    const com = resp => { const b = bancoFalso({ extras }); const feitas = []; b.banco.chamar = async (nome, args) => { feitas.push({ nome, args }); if (resp instanceof Error) throw resp; return resp; }; return { ...b, feitas }; };
    const texto = async b => (await criarFerramentas({ banco: b.banco, hoje: '2026-11-12', contexto: { cliente_id: ID_I }, usuario: { email: 'fiscal@macedoereis.com.br', nome: 'Thalia', socio: false } }).comparativo({}));
    const aberta = com(PG), ta = await texto(aberta);
    chk('a pergunta aberta no vigia: lida pela função do banco, a confirmação falta e o texto diz onde a pergunta está (o dia em Brasília)', aberta.feitas.filter(x => x.nome === 'comparativo_confirmacao').length === 1 && aberta.feitas.every(x => ['comparativo_confirmacao', 'perfil_das_compras'].includes(x.nome) && x.args.p_cliente === ID_I)
      && /é confiável: falta \(na tela, a missão "A confirmação da contabilidade", que confirma com um clique ou manda a pergunta pro vigia de quem cuida\)\. A pergunta está no vigia de Adaini desde 11\/11\/2026, feita por Samuel, sem resposta\./.test(ta)
      && /\[a conferir · decide o resultado\] A confirmação da contabilidade: [^\n]*A pergunta está no vigia de Adaini desde 11\/11\/2026, sem resposta\./.test(ta), (ta.match(/- A confirmação de quem[^\n]*/) || [''])[0]);
    const ts = await texto(com({ ...PG, situacao: 'respondida', sim: true, resposta: 'Sim, pode usar até jul/26', respondida_em: '2026-11-12T13:00:00+00:00' }));
    chk('o sim de quem cuida: a confirmação feita pela resposta, e a missão cumprida pelo vigia', /é confiável: feita pela resposta de Adaini em 12\/11\/2026 à pergunta do vigia \(o resultado até jul\/26\)\./.test(ts)
      && /\[cumprida: confirmado por Adaini em 12\/11\/2026, pelo vigia\] A confirmação da contabilidade: Adaini respondeu em 12\/11\/2026 que o resultado até jul\/26 é confiável \(a pergunta do vigia, feita por Samuel\)\./.test(ts), (ts.match(/- A confirmação de quem[^\n]*/) || [''])[0]);
    const tn = await texto(com({ ...PG, situacao: 'respondida', sim: false, resposta: 'Ainda não: falta acertar (digo o quê)', resposta_texto: 'falta o extrato de julho', respondida_em: '2026-11-12T13:00:00+00:00' }));
    chk('o "ainda não": a confirmação falta, com a resposta e o que ela escreveu', /é confiável: falta \([^)]*\)\. Adaini respondeu em 12\/11\/2026 à pergunta do vigia: "Ainda não: falta acertar \(digo o quê\)" — escreveu: "falta o extrato de julho"\./.test(tn), (tn.match(/- A confirmação de quem[^\n]*/) || [''])[0]);
    // sem login (a função devolve nada), com a função fora do ar e com o que não é pergunta: o estudo segue sem ela
    const semNada = /é confiável: falta \(na tela, a missão "A confirmação da contabilidade", que confirma com um clique ou manda a pergunta pro vigia de quem cuida\)\.\n/;
    chk('sem pergunta, com erro ou com lixo na resposta da função: o texto segue como sem ela', semNada.test(await texto(com(null))) && semNada.test(await texto(com(new Error('o banco recusou a função (404)')))) && semNada.test(await texto(com([]))));
    chk('o prompt: a confirmação se faz na tela, e o assistente não manda a pergunta', /a confirmação se faz na tela, na missão "A confirmação da contabilidade": um clique de quem já falou com ela, ou o botão que manda a pergunta pro vigia dela, e a resposta volta pro estudo — você não manda essa pergunta, só diz como está/.test(INSTRUCOES));
  }
  // 22/12/2026: a opção por fora do Simples (o caso da Reforma com a opção registrada no portal) nos números e no "e se"
  {
    const casoFora = { ...extras, rt_casos: [{ id: 'k9', cliente_id: ID_I, status: 'opcao_registrada', sim_obs: null, atualizado_em: '2026-11-01T10:00:00Z' }] };
    const fb = criarFerramentas({ banco: bancoFalso({ extras: casoFora }).banco, hoje: '2026-11-12', contexto: { cliente_id: ID_I }, usuario: { email: 'fiscal@macedoereis.com.br', nome: 'Thalia', socio: false } });
    const t3 = await fb.comparativo({ objetivo: 'todos' }), tg = await fb.comparativo({ objetivo: 'presumido_real' });
    chk('a opção por fora: nos números, com a origem, e só com o Simples na comparação', /\n- CBS e IBS do Simples de 2027 em diante: POR FORA do DAS, pelo regime regular \(a opção vale por semestre; a conta supõe o ano inteiro\) \[caso da Reforma: a opção por fora está registrada no portal do Simples\]/.test(t3)
      && !/CBS e IBS do Simples/.test(tg), (t3.match(/[^\n]*CBS e IBS do Simples[^\n]*/) || [''])[0]);
    const te = await fb.comparativo({ objetivo: 'todos', e_se: { cbs_ibs_por_fora: false } });
    chk('o "e se" com tudo no DAS: a mudança vem dita', DEFINICOES.find(d => d.name === 'comparativo').input_schema.properties.e_se.properties.cbs_ibs_por_fora.type === 'boolean' && /\n- [^\n]*por fora[^\n]*: sim → não/.test(te), (te.match(/[^\n]*→ não[^\n]*/) || [''])[0]);
  }
  const tt = await fs.comparativo({ objetivo: 'todos' });
  chk('com os três, a origem da atividade leva a parte que é só do Simples (o anexo que as notas não dizem)', /- Atividade 1: Indústria \[Domínio, pela ponte: toda a receita das notas de out\/25 a set\/26 é venda de mercadoria · o anexo, pelo CNAE do cadastro \(1091-1\/02 - [^\]]*\): confira\] — /.test(tt), (tt.match(/- Atividade 1: [^\n]{0,260}/) || [''])[0]);
  chk('com os três: os impedimentos, cada um com a base (e o remédio do CNAE secundário), as pendências na Receita a conferir e o que o sistema não confere', /IMPEDIMENTOS DO SIMPLES, PELO CADASTRO: o Simples está vedado pra ela hoje\n- CNAE secundário impeditivo: 7820-5\/00 \(Locação de mão-de-obra temporária\) \(Res\. CGSN 140\/2018, art\. 8º, §1º, I, e Anexo VI\) Basta constar no CNPJ pra impedir a opção\./.test(tt)
    && /\n- Pessoa jurídica no quadro de sócios: HOLDING INVENTADA LTDA \(50% do capital\) \(LC 123, art\. 3º, §4º, I\)\n- A conferir: O relatório de situação fiscal de 03\/11\/2026 tem 1 pendência na Receita ou na PGFN/.test(tt)
    && /\n- O sistema não confere: sócio domiciliado no exterior/.test(tt) && !/O SIMPLES NÃO ENTRA NESTE ESTUDO/.test(tt) && !/12\.345\.678|12345678000199|999\.888\.777|99988877766/.test(tt), (tt.match(/IMPEDIMENTOS DO SIMPLES[\s\S]{0,500}/) || [''])[0]);
  chk('com os três, pedido na pergunta: a linha do Simples é simulação, com o mais barato sem ele, e isso abre a resposta', /ATENÇÃO, OS IMPEDIMENTOS DO SIMPLES: O Simples está vedado hoje pelo cadastro \(CNAE secundário impeditivo: 7820-5\/00 [^\n]*a linha dele vale como simulação, se a empresa tirar os impedimentos\. Sem o Simples, o mais barato em 2027 é o Lucro /.test(tt)
    && /Na resposta: o Simples está vedado hoje pelo cadastro e a linha dele é simulação: diga isso na primeira frase/.test(tt) && /\n1\. Ela pode entrar no Simples\? — /.test(tt) && /Antes, a empresa precisa tirar os impedimentos do cadastro\./.test(tt)
    && /EMPRESAS DOS MESMOS SÓCIOS/.test(tt), (tt.match(/ATENÇÃO, OS IMPEDIMENTOS[^\n]*/) || [''])[0]);
  const def = DEFINICOES.find(d => d.name === 'comparativo');
  chk('a definição da ferramenta: o comparativo pedido (os quatro nomes, os mesmos da tela) e o "e se" do lucro da contabilidade', JSON.stringify(def.input_schema.properties.objetivo.enum) === JSON.stringify(Object.keys(OBJETIVOS)) && def.input_schema.properties.e_se.properties.lucro_contabil_12_meses.type === 'number'
    && /o que o cadastro veda no Simples/.test(def.description) && /a precisão do estudo/.test(def.description));
  // as vendas com alíquota zero de PIS/Cofins (a cesta básica): nos números, com a origem; na missão; e no "e se"
  // PIS/Cofins do Presumido de 2026 da indústria de teste: 3,65% × (600.000 − 17% × 600.000 = 498.000) = 18.177
  chk('as vendas com alíquota zero de PIS/Cofins: nos números (no padrão, a conferir) e na missão do PIS/Cofins das vendas', /vendas com alíquota zero de PIS\/Cofins 0% \[padrão: nenhuma — confira\]/.test(t) && !/revenda monofásica \d/.test(t)
    && /\[a conferir · importa\] O PIS\/Cofins das vendas: No padrão, toda a venda paga PIS\/Cofins: em 2026, R\$\s?18\.177 no Presumido/.test(t) && /informe a parte das vendas com alíquota zero\./.test(t), (t.match(/O PIS\/Cofins das vendas: [^\n]{0,200}/) || [''])[0]);
  // fora da Cesta Básica Nacional (o padrão): 10% da alíquota de abril a dezembro (LC 224/2025) —
  // PIS 0,065% × 498.000 × 9/12 = 242,775; Cofins 0,3% × 498.000 × 9/12 = 1.120,50
  const tz = await fs.comparativo({ e_se: { vendas_aliquota_zero_pis_cofins: 100 } });
  chk('o "e se" com toda a venda em alíquota zero (fora da cesta básica): o PIS e a Cofins do Presumido caem pros 10% da alíquota de abril a dezembro (LC 224), e a mudança vem dita', def.input_schema.properties.e_se.properties.vendas_aliquota_zero_pis_cofins.type === 'number'
    && /\n- Vendas com alíquota zero de PIS\/Cofins: 0% das vendas → 100% das vendas/.test(tz) && /- Lucro Presumido: IRPJ 7\.200,00 · 7\.200,00 · 7\.200,00; CSLL 6\.480,00 · 6\.480,00 · 6\.480,00; PIS 242,7[78] · — · —; Cofins 1\.120,50 · — · —/.test(tz)
    && /Alíquota zero de PIS\/Cofins fora da Cesta Básica Nacional: desde 01\/04\/2026 essas vendas pagam 10% da alíquota padrão/.test(tz), (tz.match(/- Lucro Presumido: IRPJ[^\n]{0,160}/) || [''])[0] + ' | ' + (tz.match(/[^\n]*Vendas com alíquota zero[^\n]{0,160}/) || [''])[0]);
  const tc = await fs.comparativo({ e_se: { vendas_aliquota_zero_pis_cofins: 100, aliquota_zero_da_cesta_basica: true } });
  chk('o "e se" com os produtos na Cesta Básica Nacional: a alíquota zero segue, e o PIS e a Cofins do Presumido zeram', def.input_schema.properties.e_se.properties.aliquota_zero_da_cesta_basica.type === 'boolean'
    && /; PIS 0,00 · — · —; Cofins 0,00 · — · —/.test(tc) && /\n- Alíquota zero de PIS\/Cofins: os produtos são da Cesta Básica Nacional: não \(10% da alíquota desde abril de 2026\) → sim \(seguem com zero\)/.test(tc)
    && !/Alíquota zero de PIS\/Cofins fora da Cesta Básica Nacional: desde/.test(tc), (tc.match(/- Lucro Presumido: IRPJ[^\n]{0,160}/) || [''])[0] + ' | ' + (tc.match(/[^\n]*Cesta Básica Nacional[^\n]{0,200}/) || [''])[0]);
}
{
  // a empresa excluída do Simples (29/12/2026, o caso que a Thalia trouxe, pelo Samuel: "o objetivo nesse caso específico é
  // mostrar como vai ficar e não qual opção é melhor"): a loja e os números são inventados
  const ID_X = '66666666-6666-4666-8666-666666666666', COMPS = Array.from({ length: 12 }, (_, i) => { const d = new Date(Date.UTC(2025, 11 + i, 1)); return d.toISOString().slice(0, 7); });
  const digitado = { fonte: 'digitado', texto: 'digitado' };
  const entrada = o => ({ atividades: [{ tipo: 'comercio', receita: 480000, aliqIcms: 17, pctST: 0 }], compras: 240000, folha: 72000, proLabore: 18000, regimeAtual: 'simples', objetivo: 'simples_presumido', ...o });
  const estudo = o => ({ id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc', cliente_id: ID_X, nome: null, entrada: { v: 1, metodo: 2, entrada: entrada(o), origens: { 'atividades.0.receita': digitado, compras: digitado, folha: digitado, proLabore: digitado } },
    resultado: null, atualizado_em: '2026-12-29T13:00:00Z', atualizado_por: 'fiscal@macedoereis.com.br' });
  const montar = (o, x = {}) => bancoFalso({ extras: {
    clientes: [...CLIENTES, { id: ID_X, nome_principal: 'LOJA QUE SAIU LTDA', nome_fantasia: null, documento: '66666666000166', tipo_pessoa: 'PJ', regime_tributario: 'Simples Nacional', status: 'ativo', cnae_principal: '4789-0/99', natureza_juridica: '2062 - Sociedade Empresária Limitada', cidade: 'Igrejinha', uf: 'RS' }],
    socios: [], rt_casos: [], fr_empresas: [], fr_lancamentos: [], receita_pgdas: [], rt_parametros: [], comparativos: [estudo(o)],
    dominio_empresas: [{ codigo: 900, cliente_id: ID_X, ativa: true }],
    dominio_mensal: COMPS.map(c => ({ codigo: 900, cliente_id: ID_X, competencia: c, receita_bruta: 40000, receita_mercadorias: 40000, compras: 20000, compras_st: 18000 })),
    receita_debitos: [{ cliente_id: ID_X, situacao: 'ok', relatorio_em: '2026-12-07', simples: [{ de: '2019-01-01', ate: '2026-12-31' }] }], ...x } });
  const perguntar = async (b, arg = {}) => criarFerramentas({ banco: b.banco, hoje: '2026-12-29', contexto: { cliente_id: ID_X }, usuario: { email: 'fiscal@macedoereis.com.br', nome: 'Thalia', socio: false } }).comparativo(arg);
  const linha = (t, comeco) => t.split('\n').find(l => l.startsWith(comeco)) || '';

  // sem a marca: a conta de sempre, com a dica do relatório da Receita
  const b0 = montar({}), t0 = await perguntar(b0);
  chk('sem a marca: a conta com o Simples, e a dica do último período dele no relatório da Receita (a mesma da tela)', /A decisão \(2027\): Em 2027, o Simples Nacional/.test(t0)
    && linha(t0, 'ATENÇÃO, O FIM DO SIMPLES') === 'ATENÇÃO, O FIM DO SIMPLES: A Receita mostra o Simples dela só até 31/12/2026, no relatório de 07/12/2026. O relatório lido antes dessa data não diz se a opção de 2027 foi aceita: se ela não foi, o Simples não é opção, e a conta é outra chamada, com excluida_do_simples true (na tela, a caixa "A empresa foi excluída do Simples").',
    linha(t0, 'ATENÇÃO, O FIM DO SIMPLES'));
  chk('com a dica, a dúvida abre a resposta (o Simples só vale se a opção foi aceita), e sem ela a resposta é a de sempre', /Na resposta: a primeira frase é a dúvida: a Receita mostra o Simples dela só até 31\/12\/2026, e ele só é opção em 2027 se o pedido foi aceito \(quem confere é a pessoa\); logo depois, os dois casos, quanto dá no Simples se foi aceito e quanto dá no Lucro Presumido se não foi, sem dizer antes disso que o Simples é o mais barato; depois, o resultado em uma ou duas frases/.test(t0)
    && /Na resposta: o resultado em uma ou duas frases/.test(await perguntar(montar({}, { receita_debitos: [] }))) && !/a primeira frase é a dúvida/.test(await perguntar(b0, { objetivo: 'presumido_real' })), linha(t0, 'Na resposta'));
  chk('a leitura do relatório pede só o dia e os períodos do Simples, do mais novo', b0.log.some(x => x.caminho === 'receita_debitos?select=relatorio_em,simples:dados->simples&cliente_id=eq.' + ID_X + '&situacao=eq.ok&order=relatorio_em.desc&limit=1'));
  chk('com o Simples aberto na Receita, ou sem a leitura, nenhuma dica', !/O FIM DO SIMPLES/.test(await perguntar(montar({}, { receita_debitos: [{ cliente_id: ID_X, situacao: 'ok', relatorio_em: '2026-12-07', simples: [{ de: '2019-01-01', ate: null }] }] })))
    && !/O FIM DO SIMPLES/.test(await perguntar(montar({}, { receita_debitos: [] }))));

  // dito na pergunta
  const t1 = await perguntar(b0, { excluida_do_simples: true });
  chk('dito na pergunta: a linha de cima diz de onde veio e que a caixa da tela está desmarcada', linha(t1, 'A EMPRESA FOI EXCLUÍDA') === 'A EMPRESA FOI EXCLUÍDA DO SIMPLES (dito nesta pergunta; na tela, a caixa "A empresa foi excluída do Simples" ainda está desmarcada): em 2027 o Simples não é opção. O que este estudo responde é como ficam os impostos, não qual regime é melhor.'
    && /Diga também que na tela é a caixa "A empresa foi excluída do Simples" que troca a conta e a apresentação pro cliente: ela ainda está desmarcada\./.test(t1), linha(t1, 'A EMPRESA FOI EXCLUÍDA'));
  const hoje = linha(t1, '- O que ela paga hoje, no Simples: '), pres = linha(t1, '- Lucro Presumido: 2027'), volta = linha(t1, '- A volta ao Simples: ');
  chk('o resultado: o que ela paga hoje, o Presumido de 2027 e 2028 e a volta', /^- O que ela paga hoje, no Simples: R\$\s?[\d.]+,\d\d nos últimos 12 meses \([\d,]+% da receita\), R\$\s?[\d.]+,\d\d por mês em média$/.test(hoje)
    && /^- Lucro Presumido: 2027 R\$\s?[\d.]+,\d\d \([\d,]+% da receita\) · 2028 R\$\s?[\d.]+,\d\d \([\d,]+% da receita\)$/.test(pres)
    && /^- A volta ao Simples: em 2028, com o pedido de 01 a 30\/09\/2027 e as pendências que levaram à exclusão regularizadas\. Voltando, o ano de 2028 fica em R\$\s?[\d.]+,\d\d, contra R\$\s?[\d.]+,\d\d no Lucro Presumido\.$/.test(volta), [hoje, pres, volta].join(' | '));
  // o ano do Presumido é a soma dos tributos dele
  const numero = x => Number(x.replace(/\./g, '').replace(',', '.')), tributos = linha(t1, '- Lucro Presumido: IRPJ').replace(/^- Lucro Presumido: /, '').split('; ').map(x => x.split(' · ')[1]).filter(x => x && x !== '—').map(numero);
  chk('o valor de 2027 é a soma dos tributos', Math.abs(tributos.reduce((a, x) => a + x, 0) - numero(pres.match(/2027 R\$\s?([\d.]+,\d\d)/)[1])) < 0.05 && tributos.length >= 5, tributos.join('+') + ' | ' + pres);
  // nada no texto recomenda regime nem fala da saída do Simples; "o mais barato" não aparece nem na instrução
  chk('nenhum "mais barato" como resposta, nem a decisão, a saída do Simples ou o limite', !/o mais barato|A decisão|← |Sair do Simples|LIMITE DO SIMPLES|EMPRESAS DOS MESMOS SÓCIOS|vira[r]? o resultado|decide o resultado|sai do Simples/.test(t1)
    && /\nComo fica \(2027\): Em 2027, fora do Simples, a empresa fica no Lucro Presumido: /.test(t1) && /Não trate o Simples como opção de 2027 nem diga que ele sai mais barato\./.test(t1),
    (t1.match(/[^\n]*(o mais barato|A decisão|← |Sair do Simples|LIMITE DO SIMPLES|EMPRESAS DOS MESMOS|vira[r]? o resultado|decide o resultado|sai do Simples)[^\n]*/) || [''])[0].slice(0, 300));
  chk('os prazos: o Presumido e a volta, e o cadastro só pra volta', /\nPRAZOS\n- Lucro Presumido em 2027: /.test(t1) && /\n- Voltar ao Simples em 2028: O pedido vai de 01 a 30\/09\/2027/.test(t1) && /\nPRA VOLTAR AO SIMPLES: pelo cadastro, nada mais impede além das pendências que levaram à exclusão\./.test(t1));
  // o que muda o valor: o ICMS das vendas no padrão, com as compras quase todas em ICMS-ST pelo Domínio (90%)
  chk('o que falta conferir muda o valor: o ICMS das vendas, com quanto das compras vem com ICMS-ST', /\nPRELIMINAR, o valor ainda pode mudar — falta conferir: [^\n]*o ICMS das vendas \(muda os impostos de 2027 em até R\$ [\d.]+ \(\d+%\)\)/.test(t1)
    && /\[a conferir · muda o valor\] O ICMS das vendas: [^\n]*E, pelo Domínio, 90% das compras de mercadoria vêm com ICMS-ST/.test(t1) && /\nPRECISÃO DO ESTUDO: falta conferir o que muda o valor/.test(t1) && /\nSituação: PRELIMINAR: falta conferir o que muda o valor — /.test(t1),
    linha(t1, 'PRELIMINAR'));

  // marcada no estudo
  const b2 = montar({ semSimples: 2027 }), t2 = await perguntar(b2);
  chk('marcada no estudo: a mesma conta, sem mandar marcar a caixa', linha(t2, 'A EMPRESA FOI EXCLUÍDA').startsWith('A EMPRESA FOI EXCLUÍDA DO SIMPLES (marcado no estudo, a caixa "A empresa foi excluída do Simples" da tela): em 2027')
    && linha(t2, '- Lucro Presumido: 2027') === pres && linha(t2, 'Como fica (2027)') === linha(t1, 'Como fica (2027)') && !/desmarcada/.test(t2), linha(t2, 'A EMPRESA FOI EXCLUÍDA'));
  chk('marcada, com excluida_do_simples false: a conta com o Simples como opção', /A decisão \(2027\): Em 2027, o Simples Nacional/.test(await perguntar(b2, { excluida_do_simples: false })));
  chk('a marca de um ano que passou não vale', /A decisão \(2027\)/.test(await perguntar(montar({ semSimples: 2026 }))));

  // o Presumido contra o Real: a escolha é entre os dois que ela pode ter
  const t3 = await perguntar(b2, { objetivo: 'presumido_real' });
  chk('com o Presumido e o Real: qual dos dois sai mais barato, e o lucro que decide', /^- Lucro (Presumido|Real): 2027 [^\n]* ← o mais barato dos dois/m.test(t3) && /\nComo fica \(2027\): Em 2027, fora do Simples, a empresa fica no Lucro (Presumido|Real): [^\n]*É o mais barato dos dois que ela pode ter: no Lucro (Presumido|Real) seriam /.test(t3)
    && /Entre o Presumido e o Real, que são os dois que ela pode ter, diga qual sai mais barato: diga o lucro em que os dois empatam/.test(t3) && !/Fora desta comparação/.test(t3), linha(t3, 'Como fica'));

  // o "e se"
  const t4 = await perguntar(b2, { e_se: { icms_vendas: 12 } });
  chk('o "e se" na excluída: como fica antes e depois, sem o mais barato', /\nRESULTADO COM A MUDANÇA\n/.test(t4) && /- ICMS das vendas: 17% → 12%/.test(t4) && /\nComo fica \(2027\): Em 2027, fora do Simples/.test(t4) && t4.includes('SEM A MUDANÇA (o estudo), em 2027: ' + linha(t2, 'Como fica (2027): ').replace('Como fica (2027): ', ''))
    && /Na resposta: quanto muda nos impostos de 2027 com o "e se" \(no ano e por mês, antes e depois\), sem refazer conta e sem dizer qual regime é melhor/.test(t4) && !/o mais barato/.test(t4), t4.slice(0, 900));

  // a empresa que não é do Simples: o argumento não faz nada
  const t5 = await perguntar(montar({ regimeAtual: 'presumido', objetivo: 'presumido_real' }), { excluida_do_simples: true });
  chk('na empresa que não é do Simples, o argumento não muda a conta', !/EXCLUÍDA/.test(t5) && /A decisão \(2027\)/.test(t5));
  chk('o resumo gravado: excluída, e o que ela paga no regime que sobra (com os dois, os dois)',
    /^excluída do Simples: em 2027 fica no Lucro Presumido, R\$\s?100\.000,00 de tributos no ano$/.test(resumoDoResultado({ anoDecisao: 2027, melhor: 'presumido', semSimples: 2027, regimes: ['simples', 'presumido'], totais: { 2027: { simples: null, presumido: 100000, real: null } } }))
    && /^excluída do Simples: em 2027 fica no Lucro Real, R\$\s?90\.000,00 de tributos no ano \(o mais barato dos dois que ela pode ter: Lucro Presumido R\$\s?100\.000,00 · Lucro Real R\$\s?90\.000,00\)$/.test(resumoDoResultado({ anoDecisao: 2027, melhor: 'real', semSimples: 2027, totais: { 2027: { simples: null, presumido: 100000, real: 90000 } } })));
  const defX = DEFINICOES.find(d => d.name === 'comparativo');
  chk('a definição e o prompt: quando a empresa foi excluída, e a caixa da tela', defX.input_schema.properties.excluida_do_simples.type === 'boolean' && /chame com excluida_do_simples true, e diga que na tela é a caixa "A empresa foi excluída do Simples"/.test(INSTRUCOES)
    && /a caixa "A empresa foi excluída do Simples", com que o estudo e a apresentação dizem como ficam os impostos fora dele/.test(montarSistema()[0].text));
  chk('o mapa das telas: a Agenda como ela é (o calendário, as rotinas, o que vem pela frente e a Lista)', /Agenda \(agenda\.html\): [^\n]*o calendário do mês [^\n]*as rotinas, o que vem pela frente [^\n]*a visão Lista/.test(montarSistema()[0].text) && !/coluna Seu dia/.test(montarSistema()[0].text));
}
{
  // o servidor: o estudo da tela vira a empresa aberta (ou, sem cadastro, vai pelo nome no preâmbulo)
  const EST = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
  const { f } = servidorFalso();
  const f2 = async (url, o = {}) => (String(url).includes('/rest/v1/comparativos') ? new Response(JSON.stringify(String(url).includes(EST) ? [{ id: EST, cliente_id: null, nome: 'PROSPECT [LTDA]' }] : []), { status: 200, headers: { 'Content-Type': 'application/json' } }) : f(url, o));
  let corpoModelo = null;
  await criarServidor({ env: k => ENV[k], fetch: f2, agora: () => AGORA, chamar: async c => { corpoModelo = c; return final('ok')(); } })(pedido({ pergunta: 'Qual o mais barato?', contexto: { pagina: { caminho: 'fiscal-comparativo.html', nome: 'Comparativo tributário', setor: 'fiscal' }, comparativo_id: EST } }));
  const msg = corpoModelo.messages[corpoModelo.messages.length - 1].content.map(b => b.text).join('');
  chk('o servidor: o estudo sem cadastro aberto vai no preâmbulo pelo nome (sem colchete)', /Estudo do Comparativo tributário aberto na tela: PROSPECT  LTDA , empresa sem cadastro/.test(msg) && /Tela aberta: Comparativo tributário — fiscal-comparativo\.html \(setor fiscal\)/.test(msg), msg);
}
{
  // 11/11/2026 (21h19): o estado da pergunta da confirmação da contabilidade vem de uma função do banco — o servidor chama
  // pelo GET do PostgREST, com o login de quem pergunta (as regras do banco valem), e a falha dela não derruba a ferramenta
  const { f, log } = servidorFalso();
  const srv = criarServidor({ env: k => ENV[k], fetch: f, agora: () => AGORA, chamar: roteiro([usarFerramenta('comparativo', {}), final('Feito.')]) });
  const j = await (await srv(pedido({ pergunta: 'E o comparativo desta empresa?', contexto: { pagina: { caminho: 'fiscal-comparativo.html', nome: 'Comparativo tributário', setor: 'fiscal' }, cliente_id: ID_A } }, 'jwt-thalia'))).json();
  // e, desde 22/12/2026, a das notas de compra da empresa (perfil_das_compras)
  const rpc = log.filter(x => x.url.includes('/rest/v1/rpc/'));
  chk('o servidor lê as funções do banco com o login de quem pergunta: GET, a empresa no endereço, sem a chave de servidor', rpc.map(x => x.url).sort().join() === ['comparativo_confirmacao', 'perfil_das_compras'].map(n => 'https://banco.teste/rest/v1/rpc/' + n + '?p_cliente=' + ID_A).join()
    && rpc.every(x => x.metodo === 'GET' && x.headers.Authorization === 'Bearer jwt-thalia' && x.headers.apikey === 'anon' && x.corpo === null), JSON.stringify(rpc));
  chk('a função fora do ar (404) não derruba a resposta', j.resposta === 'Feito.', JSON.stringify(j).slice(0, 200));
}

{
  // o Domínio pela ponte (02/11/2026): a lista branca sem o documento, as notas do que é parcial e do que não é faturamento,
  // e os últimos meses no ver_empresa
  console.log('O Domínio:');
  chk('a lista branca: as três tabelas, sem o documento da empresa; a ordem estável pelo código e o mês',
    ['dominio_empresas', 'dominio_mensal', 'dominio_rodadas'].every(t => TABELAS[t]) && !TABELAS.dominio_empresas.cols.includes('documento')
    && TABELAS.dominio_mensal.pk === 'codigo,competencia' && TABELAS.dominio_empresas.pk === 'codigo');
  chk('as notas: o valor das saídas não é o faturamento e o pró-labore é uma contagem de sócios', /NÃO é o faturamento/.test(TABELAS.dominio_mensal.notas.valor_saidas)
    && /QUANTOS sócios/.test(TABELAS.dominio_mensal.notas.pro_labore) && /em fechamento/.test(TABELAS.dominio_mensal.desc));
  chk('o prompt diz quando usar o Domínio e o que ele não é', /Os números do Domínio/.test(INSTRUCOES) && /não o faturamento/.test(INSTRUCOES) && /nome de funcionário nem salário/.test(INSTRUCOES));
  chk('o mês de n meses antes (virando o ano)', mesAntes('2026-11-02', 0) === '2026-11' && mesAntes('2026-11-02', 5) === '2026-06' && mesAntes('2026-02-10', 3) === '2025-11' && mesAntes('2026-01-31', 13) === '2024-12');
  const L = (comp, x = {}) => ({ codigo: 7, competencia: comp, funcionarios_ativos: 6, admissoes: 1, desligamentos: 0, afastados: 0, pro_labore: 2, notas_saida: 120, valor_saidas: 300000,
    notas_entrada: 80, valor_entradas: 150000.5, lancamentos: 250, ultimo_lancamento: comp + '-28', atualizado_em: '2026-11-02T10:05:00Z', ...x });
  const t = textoDoDominio([{ codigo: 7, ativa: true }], [L('2026-11', { funcionarios_ativos: 6, admissoes: 0, notas_saida: 3, valor_saidas: 900, notas_entrada: 0, valor_entradas: 0, lancamentos: 0, ultimo_lancamento: null }),
    L('2026-10'), L('2026-09', { admissoes: 0, desligamentos: 1, afastados: 1, pro_labore: 1 })], '2026-11-02');
  chk('ver_empresa: os meses do mais recente pro mais antigo, os dois em fechamento marcados, a folha, as notas e os lançamentos',
    /^Domínio \(pela ponte do PC do escritório, só os totais; lido em 02\/11\/2026 · código 7\): 11\/2026 \(em fechamento\): /.test(t)
    && /10\/2026 \(em fechamento\): folha: 6 empregados ativos \(1 admissão, 0 desligamentos, 0 afastados\) e 2 sócios com pró-labore calculado · notas: 120 de saída \(R\$\s?300\.000,00 de valor contábil\) e 80 de entrada \(R\$\s?150\.000,50\) · 250 lançamentos contábeis, o último em 28\/10\/2026/.test(t)
    && /09\/2026: folha: 6 empregados ativos \(0 admissões, 1 desligamento, 1 afastado\) e 1 sócio com pró-labore calculado/.test(t) && !/09\/2026 \(em fechamento\)/.test(t)
    && t.indexOf('11/2026') < t.indexOf('10/2026') && t.indexOf('10/2026') < t.indexOf('09/2026') && /não é o faturamento/.test(t), t);
  const dois = textoDoDominio([{ codigo: 7, ativa: false }, { codigo: 9, ativa: true }], [L('2026-08', { codigo: 7, funcionarios_ativos: 0, notas_saida: 0 }), L('2026-08', { codigo: 9, funcionarios_ativos: 4, notas_saida: 50, valor_saidas: 1000 })], '2026-11-02');
  chk('dois códigos com o mesmo documento: o maior de cada número, e o inativo lá dito', /código 7, inativa lá e código 9/.test(dois) && /08\/2026: folha: 6 empregados ativos/.test(dois) === false
    && /08\/2026: folha: 4 empregados ativos/.test(dois) && /50 de saída \(R\$\s?300\.000,00/.test(dois), dois);
  chk('sem movimento: diz; sem empresa e sem linha: nada', /código 7\): sem movimento nos últimos meses$/.test(textoDoDominio([{ codigo: 7, ativa: true }], [], '2026-11-02')) && textoDoDominio([], [], '2026-11-02') === '');
  const semFolha = textoDoDominio([{ codigo: 7, ativa: false }], [L('2026-08', { funcionarios_ativos: null, admissoes: null, desligamentos: null, afastados: null, pro_labore: null })], '2026-11-02');
  chk('a folha que o Domínio não disse (null) não vira zero no texto', !/folha:/.test(semFolha) && /notas: 120 de saída/.test(semFolha), semFolha);
  // a versão 2 da ponte (05/11/2026): os valores em reais
  chk('a lista branca: os valores da versão 2, com as notas do faturamento, da apuração do Simples, da folha somada e do pró-labore em R$',
    ['receita_bruta', 'receita_simples', 'rbt12', 'meses_rbt12', 'compras', 'salarios', 'decimo_terceiro', 'pro_labore_valor', 'fgts', 'inss_rat', 'receita_anexo_5', 'outras_entradas'].every(c => TABELAS.dominio_mensal.cols.includes(c))
    && /menos as devoluções/.test(TABELAS.dominio_mensal.notas.receita_bruta) && /COM as filiais/.test(TABELAS.dominio_mensal.notas.receita_simples)
    && /SOMADOS \(nunca de uma pessoa\)/.test(TABELAS.dominio_mensal.notas.salarios) && /pro_labore_valor/.test(TABELAS.dominio_mensal.notas.pro_labore)
    && /nunca trate null como zero/.test(TABELAS.dominio_mensal.desc) && /folha_valores/.test(TABELAS.dominio_rodadas.notas.faltou));
  chk('o prompt: o faturamento do Domínio e o declarado do PGDAS, e o pró-labore em R$', /receita_bruta do Domínio/.test(INSTRUCOES) && /pro_labore_valor/.test(INSTRUCOES) && /nunca zero/.test(INSTRUCOES));
  const V = (comp, x = {}) => L(comp, { receita_bruta: 100000, receita_simples: 100000, rbt12: 1150000, meses_rbt12: 12, compras: 40000, servicos_tomados: 0, salarios: 18000, rescisoes: 0,
    decimo_terceiro: 0, pro_labore_valor: 3036, fgts: 1440, inss_empresa: 3600, inss_rat: 360, inss_terceiros: 1044, ...x });
  const tv = textoDoDominio([{ codigo: 7, ativa: true }], [V('2026-10', { rbt12: null }), V('2026-09', { receita_simples: 130000, servicos_tomados: 2500, decimo_terceiro: 9000 }), L('2026-08')], '2026-11-02');
  chk('ver_empresa em reais: o RBT12 do mês mais recente que o tem, o faturamento (e a apuração do Simples quando é outra), as compras, a folha com o 13º, o pró-labore e os encargos',
    /código 7\): RBT12 de 09\/2026 no Simples, como o Domínio calcula: R\$\s?1\.150\.000,00 \| 10\/2026/.test(tv)
    && /10\/2026 \(em fechamento\): .* em reais: faturamento R\$\s?100\.000,00, compras R\$\s?40\.000,00, folha R\$\s?18\.000,00, pró-labore R\$\s?3\.036,00, encargos da folha R\$\s?6\.444,00 \(FGTS R\$\s?1\.440,00, INSS da empresa R\$\s?5\.004,00\)/.test(tv)
    && /09\/2026: .* faturamento R\$\s?100\.000,00 \(na apuração do Simples, com as filiais: R\$\s?130\.000,00\), compras R\$\s?40\.000,00 \(mais R\$\s?2\.500,00 de serviços tomados\), folha R\$\s?27\.000,00 \(com R\$\s?9\.000,00 de 13º\)/.test(tv)
    && !/08\/2026: [^|]*em reais/.test(tv) && /o faturamento é a receita bruta do Domínio/.test(tv) && /não é o faturamento/.test(tv), tv);
  const { banco, log } = bancoFalso({ extras: { dominio_empresas: [{ codigo: 7, cliente_id: ID_A, ativa: true }],
    dominio_mensal: [{ ...L('2026-10'), cliente_id: ID_A }, { ...L('2026-04'), cliente_id: ID_A }, { ...L('2026-10', { codigo: 8, notas_saida: 999 }), cliente_id: ID_B }] } });
  const v = await criarFerramentas({ banco, hoje: '2026-11-02', usuario: { nome: 'Vitória', socio: false } }).ver_empresa({ empresa: ID_A });
  const linha = v.split('\n').find(x => x.startsWith('Domínio')) || '';
  chk('ver_empresa: a linha do Domínio, só os 6 meses e só desta empresa', /10\/2026 \(em fechamento\): folha: 6 empregados ativos/.test(linha) && !/04\/2026/.test(linha) && !/999/.test(linha)
    && log.some(x => x.caminho.startsWith('dominio_mensal?') && x.caminho.includes('competencia=gte.2026-06')), linha || v.slice(-400));
  const sem = await criarFerramentas({ banco: bancoFalso().banco, hoje: '2026-11-02', usuario: {} }).ver_empresa({ empresa: ID_A });
  chk('ver_empresa: a empresa fora do Domínio não ganha a linha', !/^Domínio/m.test(sem));
}

{
  // o DAS em aberto (22/12/2026): os meses e o valor saem da função do banco (a regra do vigia e das telas), nunca do "não pago"
  // do PGDAS, e a linha de cada mês não a contradiz. Tudo inventado
  console.log('O DAS em aberto:');
  const PG = (competencia, das_pago) => ({ cliente_id: ID_A, competencia, transmitida_em: competencia + '-18T12:00:00Z', das_pago, receita_mes: 1000, receita_12_meses: null });
  const extras = { receita_empresas: [{ cliente_id: ID_A, autorizacao: 'ativa', autorizacao_via: 'escritorio', pgdas_em: '2026-12-21T11:00:00Z', pendencias: [], situacao_fiscal_em: '2026-12-05' }],
    receita_pgdas: [PG('2026-10', false), PG('2026-09', true), PG('2026-04', false), PG('2026-03', true)] };
  const pediu = [];
  const com = resposta => { const { banco } = bancoFalso({ extras }); banco.chamar = async (nome, args) => { pediu.push([nome, args.p_cliente]); if (resposta instanceof Error) throw resposta; return resposta; };
    return criarFerramentas({ banco, hoje: '2026-12-22', usuario: { nome: 'Thalia', socio: false } }).ver_empresa({ empresa: ID_A }).then(t => t.split('\n').find(l => l.startsWith('Receita (')) || ''); };
  const cheia = await com([{ cliente_id: ID_A, relatorio_em: '2026-12-05', abertos: [{ c: '2026-09', v: 80.05, venc: '2026-10-20', parte: true }, { c: '2026-10', v: 120.10, venc: '2026-11-20', parte: false }], valor: 200.15, fora: ['2026-04'], esperando: [], pagos_depois: [] }]);
  chk('ver_empresa: o DAS em aberto pela função do banco, só desta empresa, com os meses, o valor e o dia do relatório', pediu.length === 1 && pediu[0][0] === 'das_em_aberto' && pediu[0][1] === ID_A
    && /DAS em aberto: 09 e 10\/2026, R\$ 200,15; um deles foi pago em parte \(pelo relatório de situação fiscal de 05\/12\/2026/.test(cheia) && /não é DAS em aberto\): 04\/2026/.test(cheia), cheia);
  chk('ver_empresa: a linha de cada mês do PGDAS diz o mesmo (o "pago" que foi em parte, o parcelado)', /2026-10 transmitido em [^,]+, DAS em aberto: R\$ 120,10/.test(cheia) && /2026-09 [^,]+, DAS pago em parte, faltam R\$ 80,05/.test(cheia)
    && /2026-04 [^,]+, DAS fora do relatório/.test(cheia) && /2026-03 [^,]+, DAS pago/.test(cheia) && !/NÃO pago/.test(cheia), cheia);
  const nada = await com([]);
  chk('ver_empresa: a empresa que a função não traz não deve DAS', /DAS: nenhum mês em aberto/.test(nada), nada);
  const caiu = await com(new Error('fora'));
  chk('ver_empresa: a função que falha não vira "nenhum em aberto": fica o que o PGDAS mostrava', !/nenhum mês em aberto|DAS em aberto/.test(caiu) && /2026-10 [^,]+, DAS sem pagar na consulta/.test(caiu), caiu);
  chk('o prompt: os meses do DAS em aberto nunca pelo das_pago; de várias, os avisos do vigia', /Nunca liste os meses pelo receita_pgdas\.das_pago/.test(INSTRUCOES) && /regra = receita_das_nao_pago/.test(INSTRUCOES) && /engana/.test(TABELAS.receita_pgdas.notas.das_pago));
}
{
  // o controle das contabilidades (04/11/2026): a lista branca e a linha do ver_empresa, com a conta da tela
  console.log('O controle das contabilidades:');
  chk('a lista branca: as três tabelas, com o que é a fazer (o mês sem linha) e o que os lançamentos do Domínio não dizem',
    ['contabil_empresas', 'contabil_meses', 'contabil_pendencias'].every(t => TABELAS[t]) && TABELAS.contabil_meses.pk === 'cliente_id,competencia'
    && /SEM LINHA, entre o início e o fim do controle \(contabil_empresas\), está A FAZER/.test(TABELAS.contabil_meses.desc) && /NÃO quer dizer feita/.test(TABELAS.dominio_mensal.notas.lancamentos));
  const emp = { faz: true, inicio: '2025-01', fim: null, responsavel: 'Adaini', observacao: 'Conferir o caixa.' };
  const meses = [...Array.from({ length: 12 }, (_, i) => ({ competencia: '2025-' + String(i + 1).padStart(2, '0'), situacao: 'feita', feita_em: '2026-01-31' })),
    { competencia: '2026-01', situacao: 'feita', feita_em: '2026-02-28' }, { competencia: '2026-02', situacao: 'andamento', feita_em: '2026-03-31' }, { competencia: '2026-05', situacao: 'feita', feita_em: '2026-10-30' }];
  const t = textoDaContabilidade(emp, meses, [{ texto: 'Extratos do Sicoob', aguardando: 'cliente', desde: '2026-10-15', competencia: '2026-02' }], '2026-11-04');
  chk('o texto: feita até, o que falta em faixas (o em andamento junto), o último fechado depois do buraco, a pendência e a observação',
    /^Contabilidade \(controle das contabilidades, desde 01\/2025, com a Adaini\): feita até 01\/2026 · a fazer: 8 meses \(02\/2026 a 04\/2026, 06\/2026 a 10\/2026\), 1 em andamento/.test(t)
    && /o último mês fechado é 05\/2026/.test(t) && /a última vez que alguma coisa foi feita: 30\/10\/2026/.test(t)
    && /1 pendência aberta: Extratos do Sicoob \(esperando o cliente, desde 15\/10\/2026 \(há 20 dias\), de 02\/2026\)/.test(t) && /obs\.: Conferir o caixa\./.test(t), t);
  chk('em dia, encerrada e não fazemos', /em dia até 10\/2026/.test(textoDaContabilidade({ faz: true, inicio: '2026-10', fim: null }, [{ competencia: '2026-10', situacao: 'sem_movimento' }], [], '2026-11-04'))
    && /controle encerrado em 06\/2026/.test(textoDaContabilidade({ faz: true, inicio: '2026-06', fim: '2026-06' }, [{ competencia: '2026-06', situacao: 'feita', feita_em: '2026-07-10' }], [], '2026-11-04'))
    && /NÃO faz a contabilidade desta empresa \(Centralizada na matriz\)/.test(textoDaContabilidade({ faz: false, motivo: 'Centralizada na matriz', inicio: '2025-01' }, [], [], '2026-11-04'))
    && textoDaContabilidade(null, [], [], '2026-11-04') === '');
  const longa = 'Extratos de 2026 das aplicações do Sicoob, pro ajuste do saldo de 2025: pedidos pelo WhatsApp em 15/07/2026. A contabilidade de 2025 está digitada, faltam só esses ajustes, e o saldo final tem de bater com o informe de rendimentos.';
  chk('a pendência de uns 250 caracteres vai inteira (cortada, o modelo dizia que o sistema corta o texto)',
    textoDaContabilidade(emp, meses, [{ texto: longa, aguardando: 'cliente', desde: '2026-07-15', competencia: '2025-12' }], '2026-11-04').includes(longa + ' (esperando o cliente'));
  const { banco, log } = bancoFalso({ extras: { contabil_empresas: [{ cliente_id: ID_A, ...emp }], contabil_meses: meses.map(m => ({ ...m, cliente_id: ID_A })),
    contabil_pendencias: [{ cliente_id: ID_A, texto: 'Extratos do Sicoob', aguardando: 'cliente', desde: '2026-10-15', competencia: null, resolvida_em: null },
      { cliente_id: ID_A, texto: 'Já resolvida', aguardando: 'diego', desde: null, competencia: null, resolvida_em: '2026-10-01T10:00:00Z' }] } });
  const v = await criarFerramentas({ banco, hoje: '2026-11-04', usuario: { nome: 'Adaini', socio: false } }).ver_empresa({ empresa: ID_A });
  const linha = v.split('\n').find(x => x.startsWith('Contabilidade')) || '';
  chk('ver_empresa: a linha da contabilidade, só com as pendências abertas', /feita até 01\/2026/.test(linha) && /Extratos do Sicoob/.test(linha) && !/Já resolvida/.test(linha)
    && log.some(x => x.caminho.startsWith('contabil_pendencias?') && x.caminho.includes('resolvida_em=is.null')), linha || v.slice(-400));
  const fora = await criarFerramentas({ banco: bancoFalso().banco, hoje: '2026-11-04', usuario: {} }).ver_empresa({ empresa: ID_A });
  chk('ver_empresa: a empresa fora do controle não ganha a linha', !/^Contabilidade/m.test(fora));
}
{
  // o andamento das contabilidades no Domínio (05/11/2026, a versão 3 da ponte): a lista branca, o contábil de cada mês
  // e a linha "A contabilidade no Domínio" do ver_empresa, com os meses em que a marcação e o Domínio não batem
  console.log('O andamento das contabilidades no Domínio:');
  chk('a lista branca: dominio_andamento e dominio_encerramento, e as colunas da versão 3 em dominio_mensal',
    TABELAS.dominio_andamento && TABELAS.dominio_encerramento && TABELAS.dominio_encerramento.pk === 'codigo,ano'
    && ['lanc_fiscal', 'folha_lancada', 'receita_lancada', 'caixa_negativo', 'contra_natureza', 'transitorias', 'incluido_ate'].every(c => TABELAS.dominio_mensal.cols.includes(c)));
  const L = (comp, o) => ({ codigo: 7, competencia: comp, atualizado_em: '2026-11-05T10:00:00Z', ...o });
  const t = textoDoDominio([{ codigo: 7, ativa: true }], [
    L('2026-08', { notas_saida: 40, notas_entrada: 12, lancamentos: 300, lanc_fiscal: 0, salarios: 4000, pro_labore_valor: 1518, folha_lancada: 0, receita_bruta: 50000, receita_lancada: 0, caixa_negativo: 1, contra_natureza: 2, transitorias: 1, transitorias_valor: 350.75 }),
    L('2026-07', { notas_saida: 38, notas_entrada: 10, lancamentos: 280, lanc_fiscal: 220, salarios: 4000, pro_labore_valor: 1518, folha_lancada: 5518, receita_bruta: 48000, receita_lancada: 48000, caixa_negativo: 0, contra_natureza: 0, transitorias: 0 }),
    L('2026-06', { notas_saida: 30, lancamentos: 200, lanc_fiscal: 150, salarios: 4000, folha_lancada: 3200, receita_bruta: 40000, receita_lancada: 39000 })], '2026-11-05');
  chk('o contábil do mês: a escrita fiscal e a folha que não entraram, o caixa negativo, a transitória e as contas contra a natureza',
    /08\/2026: [^|]*no contábil: a escrita fiscal NÃO entrou, a folha NÃO entrou, no último dia: o caixa negativo, transitória com saldo de R\$\s350,75, 2 contas contra a natureza/.test(t)
    && !/08\/2026: [^|]*a receita lançada/.test(t), t);
  chk('o mês em dia: a escrita fiscal entrou, a folha e a receita batem; o que difere, com os dois valores',
    /07\/2026: [^|]*no contábil: a escrita fiscal entrou \(220 lançamentos\), a folha entrou e bate, a receita lançada bate com o faturamento/.test(t)
    && /06\/2026: [^|]*a folha lançada \(R\$\s3\.200,00\) difere da calculada \(R\$\s4\.000,00\), a receita lançada \(R\$\s39\.000,00\) difere do faturamento/.test(t), t);
  const tc = textoDoDominio([{ codigo: 7, ativa: true }], [
    L('2025-11', { notas_saida: 356, lancamentos: 741, lanc_fiscal: 724, receita_bruta: 45521.61, devolucoes: 0, valor_saidas: 50363.73, receita_lancada: 40679.49, receita_simples_propria: 45521.61 }),
    L('2025-10', { notas_saida: 40, lanc_fiscal: 90, receita_bruta: 9000, devolucoes: 500, receita_lancada: 9500, receita_simples_propria: 9500, valor_saidas: 9500 })], '2025-12-10');
  chk('a receita que difere com a causa (a regra do Controle): as saídas que não são venda e a devolução que só o faturamento desconta',
    /11\/2025[^|]*a receita lançada \(R\$\s40\.679,49\) difere do faturamento \(a diferença, R\$\s4\.842,12, é igual às saídas do mês que não são venda/.test(tc)
    && /10\/2025[^|]*difere do faturamento \(a diferença, R\$\s500,00, é a devolução que só o faturamento desconta/.test(tc), tc);
  chk('sem a versão 3 (os campos nulos): nada de contábil', !/no contábil/.test(textoDoDominio([{ codigo: 7, ativa: true }], [L('2026-08', { notas_saida: 40, lancamentos: 300 })], '2026-11-05')));
  const emp = { faz: true, inicio: '2026-06', fim: null, responsavel: 'Adaini' };
  const { banco, log } = bancoFalso({ extras: {
    contabil_empresas: [{ cliente_id: ID_A, ...emp }],
    contabil_meses: ['2026-06', '2026-07', '2026-08'].map(c => ({ cliente_id: ID_A, competencia: c, situacao: 'feita', feita_em: '2026-10-30' })),
    contabil_pendencias: [],
    dominio_empresas: [{ codigo: 7, ativa: true, cliente_id: ID_A }],
    dominio_mensal: [L('2026-08', { cliente_id: ID_A, notas_saida: 40, notas_entrada: 12, lancamentos: 300, lanc_fiscal: 0 }),
      L('2026-07', { cliente_id: ID_A, notas_saida: 38, lancamentos: 280, lanc_fiscal: 220 })],
    dominio_andamento: [{ codigo: 7, cliente_id: ID_A, banco_contas: 2, banco_ate: '2026-08-31', banco_ultimo: '2026-09-30', caixa_contador_ate: '2026-09-30', extrato_contas: 1, extrato_ate: '2026-10-31', extrato_pendentes: 4, fechamento_em: '2026-08-31', dados_ate: '2026-11-05' }],
    dominio_encerramento: [{ codigo: 7, cliente_id: ID_A, ano: 2025, zerado_em: '2025-12-31', zeramentos: 1, zerado_incluido_em: '2026-03-10', lancados_depois: 3, lancamentos_do_ano: 3000 },
      { codigo: 7, cliente_id: ID_A, ano: 2024, zerado_em: null, zeramentos: 0, lancamentos_do_ano: 2800 }] } });
  const v = await criarFerramentas({ banco, hoje: '2026-11-05', usuario: { nome: 'Adaini', socio: false } }).ver_empresa({ empresa: ID_A });
  const linha = v.split('\n').find(x => x.startsWith('A contabilidade no Domínio')) || '';
  chk('ver_empresa: a linha da contabilidade no Domínio, com o dia da foto, o banco, o extrato, o caixa, o fechamento e o zeramento',
    /^A contabilidade no Domínio \(pela ponte, dados de 05\/11\/2026\): /.test(linha) && /Banco: 2 contas com movimento nos últimos 12 meses, lançadas até 31\/08\/2026 \(a mais atrasada\) e 30\/09\/2026 \(a mais adiantada\)/.test(linha)
    && /Extrato importado até 31\/10\/2026, com 4 linhas ainda sem lançamento/.test(linha) && /Data do fechamento nos parâmetros do Domínio: 31\/08\/2026/.test(linha)
    && /2025: zerado em 31\/12\/2025, feito em 10\/03\/2026; 3 lançamentos entraram depois do zeramento/.test(linha) && /2024: sem o zeramento \(2\.800 lançamentos no ano\)/.test(linha), linha || v.slice(-600));
  chk('ver_empresa: os meses em que a marcação e o Domínio não batem (o 08/2026 feito sem a escrita fiscal), só os dos últimos 6',
    /a marcação do controle e o Domínio não batem em 08\/2026/.test(linha) && !/não batem em [^·]*07\/2026/.test(linha), linha);
  chk('ver_empresa: as duas leituras pelo cliente', log.some(x => x.caminho.startsWith('dominio_andamento?') && x.caminho.includes('cliente_id=eq.' + ID_A))
    && log.some(x => x.caminho.startsWith('dominio_encerramento?') && x.caminho.includes('cliente_id=eq.' + ID_A)));
  const sem = await criarFerramentas({ banco: bancoFalso().banco, hoje: '2026-11-05', usuario: {} }).ver_empresa({ empresa: ID_A });
  chk('ver_empresa: sem a foto do Domínio, sem a linha', !/^A contabilidade no Domínio/m.test(sem));
}
{
  // a jornada dos funcionários pelo Domínio (23/12/2026): a Vitória pediu o horário de uma empresa e a resposta era que o
  // sistema não tinha. Só quantos, os dias e as horas: nunca o nome nem o salário.
  console.log('A jornada dos funcionários pelo Domínio:');
  chk('a lista branca: dominio_jornadas, sem a soma dos salários', TABELAS.dominio_jornadas && !TABELAS.dominio_jornadas.pk && TABELAS.dominio_jornadas.cols.includes('id')
    && ['semana', 'horas_semana', 'unidade', 'empregados'].every(c => TABELAS.dominio_jornadas.cols.includes(c)) && !TABELAS.dominio_jornadas.cols.some(c => /salario|superior/.test(c))
    && /some esta coluna/.test(TABELAS.dominio_jornadas.notas.empregados));
  chk('os dias da semana em palavras: a faixa, o dia solto, o compensado, os 7 dias e o que não diz',
    diasDaSemana('TTTTTCF') === 'de segunda a sexta, com o sábado compensado' && diasDaSemana('TTTTTTF') === 'de segunda a sábado' && diasDaSemana('FTTTTTT') === 'de terça a domingo'
    && diasDaSemana('TFTTTTF') === 'na segunda e de quarta a sábado' && diasDaSemana('TFTFTFF') === 'na segunda, quarta e sexta' && diasDaSemana('FFFFFTT') === 'no sábado e domingo'
    && diasDaSemana('TTTTTTT') === 'nos 7 dias, com a folga em rodízio' && diasDaSemana('FFFFFFF') === '' && diasDaSemana(null) === '' && diasDaSemana('TTT') === '');
  chk('o limite da semana no dia: 44, 42 desde 16/12/2026 e 40 desde 16/12/2027', limiteDaSemana('2026-12-15').horas === 44 && limiteDaSemana('2026-12-16').horas === 42 && limiteDaSemana('2027-12-15').horas === 42 && limiteDaSemana('2027-12-16').horas === 40);
  const G = (semana, horas, empregados, o = {}) => ({ semana, horas_semana: horas, min_maior_dia: 528, controle: 1, unidade: 5, tipo_escala: 0, empregados, dados_ate: '2026-12-22', ...o });
  const gs = [G('TTTTTFF', '42.00', 2, { min_maior_dia: 504 }), G('TTTTTCF', '44.00', 4, { unidade: 1 }), G('TTTTTTF', '44.00', 1, { controle: 6 }), G('-------', '44.00', 1, { tipo_escala: 1, min_maior_dia: null })];
  chk('acima do limite: fora quem não tem controle de jornada e a 12x36 (vale pela média); antes de 16/12, ninguém', acimaDoLimite(gs, '2026-12-23') === 4 && acimaDoLimite(gs, '2026-12-15') === 0 && acimaDoLimite(gs, '2027-12-16') === 6);
  const t = textoDasJornadas(gs, '2026-12-23', ID_A);
  chk('a linha: o maior grupo primeiro, os dias, as horas, o dia mais longo, quem recebe por hora, a 12x36 e o fora do controle; quantos passam e a tela',
    /^A jornada dos funcionários no Domínio \(foto de 22\/12\/2026, só quantos: o nome e o horário de cada um ficam no Domínio\): 4 de segunda a sexta, com o sábado compensado, 44 h por semana, o dia mais longo com 8h48, salário por hora · 2 de segunda a sexta, 42 h por semana, o dia mais longo com 8h24 · /.test(t)
    && /1 fora do controle de jornada \(CLT, art\. 62\), 44 h por semana/.test(t) && /1 na 12x36, 44 h por semana(?!, o dia)/.test(t)
    && /— 4 de 8 acima das 42 horas por semana que valem desde 16\/12\/2026\. /.test(t) && t.endsWith('(dp-jornada.html?empresa=' + ID_A + ')'), t);
  chk('todo mundo dentro do limite: diz; antes de 16/12, sem a frase do limite; sem ninguém, nada',
    /— nenhum acima das 42 horas por semana/.test(textoDasJornadas([G('TTTTTFF', 42, 3)], '2026-12-23')) && !/acima das/.test(textoDasJornadas(gs, '2026-12-10'))
    && textoDasJornadas([], '2026-12-23') === '' && textoDasJornadas([G('TTTTTFF', 42, 0)], '2026-12-23') === '');
  const { banco, log } = bancoFalso({ extras: { dominio_jornadas: [{ id: 1, codigo: 7, cliente_id: ID_A, ...gs[1] }] } });
  const v = await criarFerramentas({ banco, hoje: '2026-12-23', usuario: { nome: 'Vitória', socio: false } }).ver_empresa({ empresa: ID_A });
  chk('ver_empresa: a linha da jornada, lida pelo cliente e sem o salário', /^A jornada dos funcionários no Domínio .*4 de 4 acima das 42 horas/m.test(v)
    && log.some(x => x.caminho.startsWith('dominio_jornadas?') && x.caminho.includes('cliente_id=eq.' + ID_A) && !/salarios/.test(x.caminho)), v.slice(-400));
  chk('ver_empresa: sem funcionário no Domínio, sem a linha', !/A jornada dos funcionários/.test(await criarFerramentas({ banco: bancoFalso().banco, hoje: '2026-12-23', usuario: {} }).ver_empresa({ empresa: ID_A })));
  const sis = montarSistema(), txt = typeof sis === 'string' ? sis : JSON.stringify(sis);
  chk('o prompt: a Escala 6x1 diz o que falta desde 16/12, e as NFS-e, a conferência', /desde 16\/12\/2026, o que falta acertar lá/.test(txt) && /as prestadas são conferidas com os serviços do mês no Domínio/.test(txt));
}

console.log('A conferência dos boletos com o Conta Azul (05/11/2026: as perguntas que acabavam sem resposta):');
{
  // dados inventados: um boleto que sobe (o extra que vence lá), o MEI com a guia, a mensalidade de outro mês que fica
  // fora, um já emitido com outro valor, a empresa sem boleto com a base ativa e a sem base, e o que está lá sem empresa
  const C = n => 'c0000000-0000-4000-8000-00000000000' + n;
  const clientes = [['LOJA DO TESTE LTDA', 'Simples Nacional'], ['FULANO DE TAL 00000000000', 'MEI'], ['PADARIA INVENTADA LTDA', 'Simples Nacional'],
    ['OFICINA DE MENTIRA LTDA', 'Lucro Presumido'], ['MERCADO SEM BOLETO LTDA', 'Simples Nacional'], ['SALAO SEM BASE LTDA', 'Simples Nacional']]
    .map(([nome_principal, regime_tributario], i) => ({ id: C(i + 1), nome_principal, regime_tributario }));
  const cob = (n, valor, extras = [], status = 'a_emitir', vencimento = '2026-11-10', competencia = '2026-10') => ({ id: 'b' + n + competencia, cliente_id: C(n), competencia, valor, vencimento, status, itens_extras: extras });
  const cobrancas_mensais = [cob(1, 500), cob(2, 175), cob(3, 600, [{ valor: 600, descricao: 'Honorário adicional anual (venda 190400001)', adicional_id: 'ad1' }]), cob(4, 300, [], 'emitido'),
    cob(1, 500, [], 'pago', '2026-10-10', '2026-09'), cob(6, 250, [], 'cancelado')];
  const it = (n, valor, cat, desc, competencia = '2026-10-31') => ({ parcela_id: 'p' + n + desc, cliente_id: C(n), cliente_nome: clientes[n - 1].nome_principal, valor, categorias: [cat], descricao: desc, competencia, vencimento: '2026-11-10' });
  const dadosCA = { meses: ['2026-11'], itens: [it(1, 500, 'HONORÁRIOS MENSAIS', 'Venda 190400010'), it(1, 80, 'SERVIÇOS EXTRAS', 'Venda 190400011'), it(2, 87.95, 'MEI - CONTRATOS', 'Venda 190400020'),
    it(3, 600, 'HONORÁRIOS MENSAIS', 'Venda 190400030'), it(3, 600, 'HONORÁRIO ADICIONAL ANUAL', 'Venda 190400001'), it(3, 600, 'HONORÁRIOS MENSAIS', 'Venda 190399999', '2026-09-30'),
    it(4, 350, 'HONORÁRIOS MENSAIS', 'Venda 190400040'), it(5, 400, 'HONORÁRIOS MENSAIS', 'Venda 190400050'), it(6, 250, 'HONORÁRIOS MENSAIS', 'Venda 190400060')],
    soltas: [{ pessoa: null, nome: '', valor: 6000, itens: 1 }, { pessoa: 'x', nome: 'PESSOA SEM CADASTRO', valor: 50, itens: 1 }] };
  const { banco } = bancoFalso({ extras: { clientes, cobrancas_mensais, cobrancas_config: [{ cliente_id: C(5), ativo: true }, { cliente_id: C(6), ativo: false }] } });
  const chamadas = [];
  const contaAzul = async corpo => { chamadas.push(corpo); return dadosCA; };
  const samuel = (extra = {}) => criarFerramentas({ banco, hoje: '2026-11-05', usuario: { email: 'financeiro@macedoereis.com.br', nome: 'Samuel', socio: true }, contaAzul, ...extra });
  chk('a ferramenta está nas definições, com a descrição pro modelo, e o prompt manda usá-la (sem cruzar à mão)', DEFINICOES.some(d => d.name === 'conferir_boletos' && /CNPJ/.test(d.description))
    && /conferir_boletos/.test(INSTRUCOES) && /Nunca cruze os boletos com o financeiro do Conta Azul à mão/.test(INSTRUCOES));
  chk('a etapa na tela', descreverEtapa('conferir_boletos', {}) === 'Conferindo os boletos com o Conta Azul' && descreverEtapa('conferir_boletos', { empresa: 'Loja' }) === 'Conferindo os boletos com o Conta Azul (Loja)');
  const thalia = await criarFerramentas({ banco, hoje: '2026-11-05', usuario: { email: 'fiscal@macedoereis.com.br', nome: 'Thalia', socio: false }, contaAzul }).conferir_boletos({ competencia: '2026-10' });
  chk('quem não é sócio: só dos sócios, e o Conta Azul nem é lido', /só dos sócios/.test(thalia) && chamadas.length === 0, thalia);
  const semCA = await samuel({ contaAzul: null }).conferir_boletos({ competencia: '2026-10' });
  chk('sem o login de um sócio (a avaliação): diz que não roda aqui e aponta o botão da tela', /não roda aqui/.test(semCA) && /Conferir com o Conta Azul/.test(semCA), semCA);
  chk('competência fora do formato', /'AAAA-MM'/.test(await samuel().conferir_boletos({ competencia: 'outubro' })));
  const t = await samuel().conferir_boletos({});
  chk('sem competência: a mais recente com boleto a emitir; o Conta Azul lido uma vez, no mês do vencimento', JSON.stringify(chamadas) === JSON.stringify([{ modo: 'boletos', meses: ['2026-11'] }])
    && /competência 10\/2026 \(vencem em 11\/2026\)/.test(t), JSON.stringify(chamadas));
  chk('o resumo: quantos batem, sobem e já emitidos (o cancelado fica fora); o total de hoje e a diferença', /^4 boletos: 2 batem · 1 sobe · 1 já emitido \(1 com outro valor lá\)\.$/m.test(t)
    && /Total dos boletos hoje: R\$\s2\.175,00 · aplicando o que o Conta Azul tem: \+ R\$\s80,00\./.test(t), t);
  chk('o que sobe: o boleto, o Conta Azul e os itens de lá', /- LOJA DO TESTE LTDA, vence 10\/11\/2026 · sobe · boleto R\$\s500,00 \(mensalidade R\$\s500,00\) → pelo Conta Azul R\$\s580,00 · lá: Honorários · Venda 190400010 R\$\s500,00; Serviços extras · Venda 190400011 R\$\s80,00/.test(t), t);
  chk('o já emitido com outro valor: não muda, e a diferença aparece', /- OFICINA DE MENTIRA LTDA · emitido · boleto R\$\s300,00 · lá R\$\s350,00/.test(t), t);
  chk('batem com observação: a guia do MEI junto e a mensalidade de outro mês fora', /Batem, com observação/.test(t) && /FULANO DE TAL 00000000000 · R\$\s175,00 · O valor de hoje fica/.test(t)
    && /PADARIA INVENTADA LTDA · R\$\s1\.200,00 · Fica fora: Honorários de 09\/2026/.test(t), t);
  chk('sem boleto nesta competência: a com a base ativa "devia ter boleto"; a sem base, à parte', /com a base de cobrança ativa — deviam ter boleto[^\n]*MERCADO SEM BOLETO LTDA R\$\s400,00/.test(t)
    && /sem a base de cobrança ativa[^\n]*SALAO SEM BASE LTDA R\$\s250,00/.test(t), t);
  chk('o que está lá sem empresa do cadastro', /sem empresa do cadastro[^\n]*\(sem cliente lá\) R\$\s6\.000,00; PESSOA SEM CADASTRO R\$\s50,00/.test(t), t);
  chk('a resposta só lê: aplicar é na tela Boletos', /Aplicar é na tela Boletos, no botão "Conferir com o Conta Azul" — você não muda nada\./.test(t));
  const uma = await samuel().conferir_boletos({ competencia: '2026-10', empresa: C(1) });
  chk('uma empresa: o boleto, o Conta Azul e o veredito com a diferença — sem as outras', /^O boleto de LOJA DO TESTE LTDA da competência 10\/2026 \(a emitir, vence 10\/11\/2026\): R\$\s500,00 \(mensalidade R\$\s500,00\)\./.test(uma)
    && /Não bate: pelo Conta Azul, o boleto sobe R\$\s80,00\./.test(uma) && !/MERCADO|PADARIA|sem empresa do cadastro/.test(uma), uma);
  chk('uma empresa que bate', /\nBate\.\n/.test(await samuel().conferir_boletos({ competencia: '2026-10', empresa: C(2) })));
  const semBoleto = await samuel().conferir_boletos({ competencia: '2026-10', empresa: C(5) });
  chk('a empresa sem boleto na competência: o que vence dela lá', /^MERCADO SEM BOLETO LTDA não tem boleto na competência 10\/2026\. No Conta Azul, em aberto e vencendo em 11\/2026: R\$\s400,00 — Venda 190400050 R\$\s400,00 \(10\/11\/2026\)\./.test(semBoleto), semBoleto);
  const fora = await samuel({ contaAzul: async () => { throw new Error('o acesso ao Conta Azul está sendo renovado; tente de novo em um minuto'); } }).conferir_boletos({ competencia: '2026-10' });
  chk('o Conta Azul fora: o motivo, e o botão da tela como saída', /^Não consegui ler o Conta Azul agora \(o acesso ao Conta Azul está sendo renovado/.test(fora) && /Conferir com o Conta Azul/.test(fora), fora);
}
{
  // no servidor: a ca-vendas com o login de quem pergunta; o "renovando" espera e tenta de novo; quem não é sócio, nada
  const { f, log } = servidorFalso({ caVendas: [[503, { erro: 'O Conta Azul está renovando o acesso.', renovando: true }], [200, { meses: ['2026-11'], itens: [], soltas: [] }]] });
  const esperas = [];
  const srv = criarServidor({ env: k => ENV[k], fetch: f, agora: () => AGORA, esperar: async ms => { esperas.push(ms); },
    chamar: roteiro([usarFerramenta('conferir_boletos', { competencia: '2026-10' }), final('Batem.')]) });
  const r = await srv(pedido({ pergunta: 'os boletos de outubro batem com o Conta Azul?' }));
  const j = await r.json();
  const ca = log.filter(x => x.url.includes('/functions/v1/ca-vendas'));
  chk('sócio: a função do Conta Azul com o login de quem pergunta (modo boletos); o "renovando" espera e tenta de novo', r.status === 200 && j.resposta === 'Batem.' && ca.length === 2
    && ca.every(x => x.headers.Authorization === 'Bearer jwt-samuel' && x.corpo.modo === 'boletos' && x.corpo.meses[0] === '2026-11') && esperas.length === 1, JSON.stringify(ca.map(x => x.headers.Authorization)));
  const { f: f2, log: log2 } = servidorFalso();
  const srv2 = criarServidor({ env: k => ENV[k], fetch: f2, agora: () => AGORA, chamar: roteiro([usarFerramenta('conferir_boletos', {}), final('É só dos sócios.')]) });
  await (await srv2(pedido({ pergunta: 'os boletos batem com o Conta Azul?' }, 'jwt-thalia'))).json();
  chk('quem não é sócio: a função do Conta Azul nem é chamada', !log2.some(x => x.url.includes('ca-vendas')));
  const { f: f3, linhas } = servidorFalso();
  const srv3 = criarServidor({ env: k => ENV[k], fetch: f3, agora: () => AGORA, chamar: async () => ({ stop_reason: 'end_turn', content: [{ type: 'thinking', thinking: '', signature: 's' }], usage: { output_tokens: 900 } }) });
  const r3 = await (await srv3(pedido({ pergunta: 'oi' }))).json();
  chk('a resposta sem texto: o histórico guarda por quê (o motivo e os blocos)', /^Não consegui montar a resposta/.test(r3.resposta) && linhas[0] && linhas[0].fontes && linhas[0].fontes.vazia
    && linhas[0].fontes.vazia.motivo === 'end_turn' && linhas[0].fontes.vazia.blocos[0] === 'thinking', JSON.stringify(linhas[0] && linhas[0].fontes));
}

console.log('Quem pagou, quem está devendo e quem costuma atrasar (22/12/2026: os boletos com o que o Conta Azul diz de cada um):');
{
  // dados inventados, com hoje em 22/12/2026: uma que deve dois meses, uma que deve só uma parte, uma que paga em dia, uma que
  // atrasa sempre, uma que já saiu da carteira devendo, uma sem nada lá e uma a vencer
  const E = n => 'e0000000-0000-4000-8000-00000000000' + n;
  const clientes = ['LOJA DO TESTE LTDA', 'PADARIA INVENTADA LTDA', 'OFICINA DE MENTIRA LTDA', 'MERCADO FAZ DE CONTA LTDA', 'SALAO QUE SAIU LTDA', 'FULANO DE TAL 00000000000']
    .map((nome_principal, i) => ({ id: E(i + 1), nome_principal }));
  const mesDepois = c => { const [a, m] = c.split('-').map(Number); return m === 12 ? (a + 1) + '-01' : a + '-' + String(m + 1).padStart(2, '0'); };
  const bol = (n, competencia, ca, extra = {}) => ({ id: 'p' + n + competencia, cliente_id: E(n), competencia, valor: 500, itens_extras: [], vencimento: mesDepois(competencia) + '-10', status: ca && ca.pago ? 'pago' : 'enviado',
    ca_situacao: !ca ? null : ca.pago ? 'pago' : 'aberto', ca_total: ca ? 500 : null, ca_falta: !ca ? null : ca.pago ? 0 : ca.falta ?? 500, ca_vencimento: null, ca_pago_em: ca && ca.pago ? mesDepois(competencia) + '-' + ca.pago : null,
    ca_status: ca && ca.pago ? 'pago' : null, ...extra });
  const cobrancas_mensais = [bol(1, '2026-09', { pago: '10' }), bol(1, '2026-10', {}, { itens_extras: [{ descricao: 'Extra', valor: 100, ca_parcela_id: 'x' }], ca_total: 600, ca_falta: 600, ca_vencimento: '2026-12-30' }), bol(1, '2026-11', {}),
    bol(2, '2026-10', { pago: '12' }), bol(2, '2026-11', { falta: 200 }), bol(3, '2026-09', { pago: '09' }), bol(3, '2026-10', { pago: '10' }), bol(3, '2026-11', { pago: '11' }),
    bol(4, '2026-09', { pago: '25' }), bol(4, '2026-10', { pago: '20' }), bol(4, '2026-11', { pago: '10' }), bol(5, '2026-08', {}), bol(6, '2026-11', null),
    bol(3, '2026-12', {}, { vencimento: '2027-01-11' }), bol(4, '2026-08', {}, { status: 'cancelado' })];
  const carteira_info = [{ cliente_id: E(1), entrada: '2025-01-10', saida: null }, { cliente_id: E(5), entrada: '2025-01-10', saida: '2026-10-31' }, { cliente_id: E(4), entrada: '2025-01-10', saida: '2026-12-31' }];
  const { banco, log } = bancoFalso({ extras: { clientes, cobrancas_mensais, carteira_info } });
  const daThalia = (extra = {}) => criarFerramentas({ banco, hoje: '2026-12-22', usuario: { email: 'fiscal@macedoereis.com.br', nome: 'Thalia', socio: false }, ...extra });
  const r = t => t.replace(/ /g, ' ');
  chk('a ferramenta está nas definições e o prompt manda usá-la; o pago vem sozinho, e o propor_marcar_pago diz isso', DEFINICOES.some(d => d.name === 'pagamentos_dos_clientes' && /quem tá devendo/.test(d.description))
    && /pagamentos_dos_clientes, numa chamada só/.test(INSTRUCOES) && /marcar como pago aqui não dá a baixa no Conta Azul/.test(INSTRUCOES)
    && /entra no boleto sozinho, de hora em hora/.test(DEFINICOES.find(d => d.name === 'propor_marcar_pago').description));
  chk('a etapa na tela', descreverEtapa('pagamentos_dos_clientes', {}) === 'Vendo quem pagou e quem está devendo' && descreverEtapa('pagamentos_dos_clientes', { empresa: 'Loja' }) === 'Vendo quem pagou e quem está devendo (Loja)'
    && descreverEtapa('pagamentos_dos_clientes', { empresa: 'esta' }) === 'Vendo quem pagou e quem está devendo');
  const t = r(await daThalia().pagamentos_dos_clientes({}));
  chk('quem deve: a que deve mais primeiro, com os meses, há quantos dias e o total', /^Devendo hoje, pelo Conta Azul: 4 boletos vencidos, de 3 empresas: R\$ 1\.800,00\. A que deve mais primeiro:\n- LOJA DO TESTE LTDA: R\$ 1\.100,00, 2 boletos, 10\/2026, 11\/2026, o mais antigo vencido há 42 dias \(10\/11\/2026\)\n/.test(t), t);
  chk('a que já saiu da carteira sai com o dia; a parte que falta, só ela; o vencimento é o do boleto, não a data de lá', /- SALAO QUE SAIU LTDA \(saiu da carteira em 31\/10\/2026\): R\$ 500,00, o boleto de 08\/2026, vencido há 103 dias \(10\/09\/2026\)/.test(t)
    && /- PADARIA INVENTADA LTDA: R\$ 200,00, o boleto de 11\/2026, vencido há 12 dias/.test(t) && !/30\/12/.test(t), t);
  chk('quem costuma atrasar: dois ou mais, com a média (a saída marcada pra frente não é "saiu")', /Costumam atrasar[^\n]*:\n- MERCADO FAZ DE CONTA LTDA: 2 de 3 boletos, 13 dias de atraso em média\n/.test(t), t);
  chk('quantos pagam sempre em dia, e desde quando', /Pagam sempre em dia \(até 5 dias depois do vencimento\): 1 de 5 empresas, nos boletos desde 08\/2026\./.test(t), t);
  chk('o pagamento ainda não lançado lá aparece como vencido: vai no recado pro modelo', /ainda não lançado no Conta Azul aparece como vencido/.test(t));
  const m11 = r(await daThalia().pagamentos_dos_clientes({ competencia: '2026-11' }));
  chk('um mês: os pagos, os vencidos e os sem cobrança lá, pelo nome', /^Boletos da competência 11\/2026, pelo Conta Azul: 5 boletos, R\$ 2\.500,00\.\n2 pagos, R\$ 1\.000,00 · 2 vencidos, faltam R\$ 700,00 · 1 sem cobrança no Conta Azul\.\nVencidos:\n- LOJA DO TESTE LTDA: R\$ 500,00, vence 10\/12\/2026, vencido há 12 dias\n- PADARIA INVENTADA LTDA: R\$ 200,00 \(falta esta parte, de R\$ 500,00\)/.test(m11)
    && /Sem cobrança desta empresa no Conta Azul[^\n]*: FULANO DE TAL 00000000000\./.test(m11), m11);
  const m12 = r(await daThalia().pagamentos_dos_clientes({ competencia: '2026-12' }));
  chk('o mês que ainda vence: a vencer, nenhum vencido', /nenhum vencido · 1 a vencer, R\$ 500,00\.\nA vencer:\n- OFICINA DE MENTIRA LTDA: R\$ 500,00, vence 11\/01\/2027/.test(m12), m12);
  const uma = r(await daThalia().pagamentos_dos_clientes({ empresa: E(1) }));
  chk('uma empresa: como paga e os boletos, do mais novo pro mais antigo, com o total (os extras dentro)', /^LOJA DO TESTE LTDA: Deve 2 boletos, R\$ 1\.100,00\. /.test(uma)
    && /\n- 11\/2026: R\$ 500,00, vence 10\/12\/2026\. VENCIDO há 12 dias\. No Conta Azul, faltam R\$ 500,00\.\n- 10\/2026: R\$ 600,00, vence 10\/11\/2026\. VENCIDO há 42 dias\. No Conta Azul, faltam R\$ 600,00 \(lá, com a data em 30\/12\/2026\)\.\n- 09\/2026: R\$ 500,00, vence 10\/10\/2026\. Pago no Conta Azul em 10\/10\/2026\./.test(uma), uma);
  const aberta = r(await daThalia({ contexto: { cliente_id: E(3) } }).pagamentos_dos_clientes({ empresa: 'esta' }));
  chk('a aberta na tela ("esta"): paga em dia, e o a vencer', /^OFICINA DE MENTIRA LTDA: Paga em dia\. Os 3 boletos desde 09\/2026 foram pagos/.test(aberta) && /- 12\/2026: R\$ 500,00, vence 11\/01\/2027, enviado, a vencer\n/.test(aberta), aberta);
  chk('a empresa sem boleto e a competência fora do formato', /não tem boleto de honorário no sistema\.$/.test(await daThalia().pagamentos_dos_clientes({ empresa: 'e0000000-0000-4000-8000-000000000009' }))
    && /'AAAA-MM'/.test(await daThalia().pagamentos_dos_clientes({ competencia: 'novembro' })) && /^Nenhum boleto na competência 01\/2020\.$/.test(await daThalia().pagamentos_dos_clientes({ competencia: '2020-01' })));
  chk('lê em páginas, com ordem estável', log.some(l => /^cobrancas_mensais\?select=[^&]*ca_situacao[^&]*&order=competencia\.asc,id\.asc&limit=1000&offset=0$/.test(l.caminho)));
  const semColuna = { async ler() { throw new Error('column cobrancas_mensais.ca_situacao does not exist'); } };
  chk('com o banco ainda sem a ligação: diz, sem o erro técnico', /ainda não compara os boletos com o Conta Azul/.test(await criarFerramentas({ banco: semColuna, hoje: '2026-12-22', usuario: { nome: 'Samuel', socio: true } }).pagamentos_dos_clientes({}))
    && /outra coisa/.test(await erroAsync(() => criarFerramentas({ banco: { async ler() { throw new Error('outra coisa'); } }, hoje: '2026-12-22', usuario: {} }).pagamentos_dos_clientes({}))));
  const nada = r(await criarFerramentas({ banco: bancoFalso({ extras: { clientes, cobrancas_mensais: [bol(3, '2026-11', { pago: '10' })], carteira_info } }).banco, hoje: '2026-12-22', usuario: {} }).pagamentos_dos_clientes({}));
  chk('ninguém devendo: diz', /^Pelo Conta Azul, nenhum boleto de honorário vencido hoje\.\nPagam sempre em dia[^\n]*: 1 de 1 empresa,/.test(nada), nada);
  const v = r(await daThalia().ver_empresa({ empresa: E(4) }));
  chk('na ver_empresa: os últimos boletos com o pago do Conta Azul e a linha de como ela paga', /Últimos boletos \(o total, com os extras\): [^\n]*11\/2026: R\$ 500,00, vence 10\/12\/2026\. Pago no Conta Azul em 10\/12\/2026\./.test(v)
    && /Como paga o honorário: Atrasou 2 de 3 boletos, 13 dias em média\. Pago depois do vencimento, pelo Conta Azul/.test(v), v.split('\n').filter(l => /oletos|Como paga/.test(l)).join(' ¶ '));
  chk('o IRPF e os boletos na lista branca com o que o Conta Azul diz, e o que é cada coluna', ['ca_situacao', 'ca_total', 'ca_falta', 'ca_vencimento', 'ca_pago_em'].every(c => TABELAS.cobrancas_mensais.cols.includes(c) && TABELAS.cobrancas_mensais.notas[c])
    && ['ca_pessoa_nome', 'ca_situacao', 'ca_total', 'ca_vencimento', 'ca_pago_em'].every(c => TABELAS.irpf_declaracoes.cols.includes(c) && TABELAS.irpf_declaracoes.notas[c]) && /perdida/.test(TABELAS.irpf_declaracoes.notas.ca_situacao));
}

console.log('Commit fixado na função (o código cru do GitHub):');
const idx = readFileSync(raiz + 'supabase/functions/assistente/index.ts', 'utf8');
const m = /raw\.githubusercontent\.com\/macedo-reis-contabilidade\/macedo-reis-dashboards\/([0-9a-f]{40})\/supabase\/functions\/assistente\/servidor\.js/.exec(idx);
chk('index.ts importa o servidor do repositório num commit fixado, com o waitUntil', !!m && /EdgeRuntime\.waitUntil/.test(idx));
function importados(inicio) {
  const vistos = new Set(), fila = [inicio];
  while (fila.length) {
    const a = fila.shift();
    if (vistos.has(a)) continue;
    vistos.add(a);
    const fonte = readFileSync(raiz + a, 'utf8');
    for (const im of fonte.matchAll(/(?:import|export)\s[^'"]*?from\s*['"](\.{1,2}\/[^'"]+)['"]/g)) fila.push(posix.normalize(posix.join(posix.dirname(a), im[1])));
  }
  return [...vistos];
}
const ARQS = importados('supabase/functions/assistente/servidor.js');
chk('a trava segue os imports: o servidor, as ferramentas, o prompt, o laço da Reforma, as rotinas, a equipe, os eventos, os boletos × Conta Azul e quem paga', ['supabase/functions/assistente/ferramentas.js', 'supabase/functions/assistente/prompt.js',
  'supabase/functions/reforma-chat/agente.js', 'assets/js/rotinas-dia.js', 'assets/js/rescisao-datas.js', 'assets/js/equipe.js', 'assets/js/eventos-sse.js', 'assets/js/boletos-conta-azul.js', 'assets/js/boletos-pagos.js'].every(a => ARQS.includes(a)), ARQS.join(', '));
if (m) {
  const atrasados = ARQS.filter(a => {
    let noCommit = null;
    try { noCommit = execFileSync('git', ['show', m[1] + ':' + a], { cwd: raiz, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1 << 24 }); } catch (e) { noCommit = null; }
    return noCommit === null || noCommit.replace(/\r\n/g, '\n') !== readFileSync(raiz + a, 'utf8').replace(/\r\n/g, '\n');
  });
  chk('o código que a função roda é o daqui', atrasados.length === 0,
    'mudaram depois do commit ' + m[1].slice(0, 7) + ': ' + atrasados.join(', ') + ' — publique, fixe o commit novo em index.ts e reimplante a função assistente');
}
const codigo = a => readFileSync(raiz + a, 'utf8').replace(/^\s*\/\/.*$/gm, '');
chk('as consultas da função não pedem credenciais nem o backup pessoal', ['supabase/functions/assistente/ferramentas.js', 'supabase/functions/assistente/servidor.js'].every(a => !/credenciais|financeiro_backup/.test(codigo(a))));

if (falhas) { console.log('\n' + falhas + ' falha(s)'); process.exit(1); }
console.log('\nTudo certo.');
