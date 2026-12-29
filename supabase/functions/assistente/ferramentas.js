// ============================================================
// MACEDO & REIS — Assistente do escritório: as ferramentas que o modelo chama (só leem; mudar, só propondo)
// buscar_empresa e ver_empresa (o cadastro e tudo o que o sistema tem da empresa), consultar (qualquer tabela da lista
// abaixo, com filtros, contagem, totais e agrupamento), agenda (tarefas e rotinas de uma pessoa, com a regra da agenda —
// assets/js/rotinas-dia.js) e perguntar_reforma (a pergunta vai pro chat da Reforma, que responde com a base dele).
// As propostas (propor_concluir_tarefas, propor_alterar_tarefas — prazo, responsável e prioridade, desde 16/10/2026 —,
// propor_marcar_pago, propor_criar_tarefa, propor_revisao_atrasadas, propor_ver_vigia, o cartão do vigia, e, desde
// 19/10/2026, propor_enviar_mensagem, a mensagem no chat da equipe; desde 20/10/2026, a mensagem no histórico das tarefas —
// junto da conclusão e da mudança, ou sozinha, propor_registrar_historico; desde 30/10/2026, os cadastros que antes eram "só
// leio": propor_incluir_reforma, propor_por_na_competencia e propor_ajustar_obrigacoes; desde 04/11/2026, os lembretes:
// propor_criar_lembrete e propor_ver_lembretes; desde 07/11/2026, os boletos pra frente — emitido ou enviado —,
// propor_avancar_boletos) não gravam nada: separam o que identifica a mudança
// (ids, a pessoa, os campos da tarefa nova, quem recebe a mensagem e o texto) e o servidor manda junto com a resposta; a
// tela mostra o cartão e quem grava é ela, com o login da pessoa, depois que ela confirma (assets/js/assistente-acoes.js
// + assets/js/tarefas-acoes.js — a mensagem, assets/js/chat-equipe.js —, a mesma regra das telas). Uma proposta por
// pergunta (a mensagem com arquivo toma o lugar do cartão dos arquivos que a buscou).
// O vigia do sistema (vigia_achados) entra na lista e no ver_empresa: o que o banco achou de desencontrado ou parado.
// Desde 01/11/2026, o comparativo tributário (a ferramenta comparativo, em comparativo.js: o estudo como a tela abre e a
// mesma conta, com o "e se" que não grava nada) e os estudos gravados (comparativos, só o resumo) — e no ver_empresa.
// Desde 11/11/2026, o comparativo escolhido (o objetivo: só o Presumido contra o Real, ou com o Simples), o que o cadastro
// veda no Simples, o lucro da contabilidade no Real e a precisão do estudo.
// Desde 20/10/2026, o feed de notícias (noticias, com a fonte pelo nome e as empresas que cada uma alcança pelo nome) e a
// revisão do honorário dos clientes (revisoes_honorario, só dos sócios) também — e as duas no ver_empresa.
// Desde 02/11/2026, o Domínio pela ponte do PC do escritório (dominio_empresas, dominio_mensal, dominio_rodadas: a folha,
// as notas e os lançamentos de cada empresa por mês, só os totais) — e os últimos meses no ver_empresa.
// Desde 04/11/2026, o controle das contabilidades (contabil_empresas, contabil_meses, contabil_pendencias: até quando a
// contabilidade de cada empresa está feita, mês a mês, e o que falta pra fechar) — e a linha dele no ver_empresa.
// Desde 05/11/2026 (a versão 3 da ponte), o andamento das contabilidades no Domínio (os campos novos de dominio_mensal,
// dominio_andamento e dominio_encerramento) — no ver_empresa, a linha "A contabilidade no Domínio" (o banco, o extrato,
// o caixa, o fechamento, o zeramento e os meses em que a marcação e o Domínio não batem) e, em cada mês, o contábil.
// Desde 11/11/2026 (a versão 5 da ponte), as colunas do que o Comparativo tributário apura em dominio_mensal: o resultado
// da contabilidade do mês, as vendas pelo CST do PIS/Cofins e pelo CFOP, o ICMS, o ISS e as apurações do Domínio.
// Desde 05/11/2026, a conferência dos boletos com o Conta Azul (conferir_boletos: a mesma da tela Boletos, pela função
// ca-vendas com o login de quem pergunta — só os sócios —, e a regra de assets/js/boletos-conta-azul.js).
// Desde 22/12/2026, quem pagou, quem está devendo e quem costuma atrasar (pagamentos_dos_clientes, em pagamentos.js: os
// boletos com o que o Conta Azul diz de cada um, que o banco compara de hora em hora) — e no ver_empresa —, e o que o
// Conta Azul diz da cobrança de cada declaração de IRPF.
// Lista branca: só as tabelas e colunas daqui são lidas. Ficam fora a senha/credencial do cadastro, o RG e o nascimento
// das pessoas físicas do cadastro (o CPF e o endereço do cadastro entram: são o dado de trabalho do IRPF), os documentos
// pessoais dos sócios (CPF, RG, endereço, nascimento), as respostas dos formulários de admissão e rescisão, as
// configurações do escritório e o histórico dos chats. O banco lê com o login de quem pergunta: as regras de acesso
// do banco valem (o financeiro do escritório, Conta Azul, só pros sócios). Puras: o servidor injeta o banco, o contexto
// e a Reforma — testes em tests/assistente-funcao.test.mjs.
// ============================================================

import { rotinaDoDia, rotinaDeHoje, rotinaFeita, rotinaParouEm, adiadaPraEste, ymd } from '../../../assets/js/rotinas-dia.js';
import { feriado } from '../../../assets/js/rescisao-datas.js';
import { EQUIPE, NOME_POR_EMAIL } from '../../../assets/js/equipe.js';
import { ficaDeFora, mudancaDe, proximasNascemCom, PRIORIDADES, limparMensagem, ajusteDoVinculo, vencimentoDaCompetencia, COMPETENCIA_ISO,
  pessoaDaEquipe } from '../../../assets/js/tarefas-acoes.js';
import { rotuloDaRegra } from '../../../assets/js/vigia.js';
import { ROTULO_SETOR, ROTULO_RELEVANCIA } from '../../../assets/js/noticias.js';
import { pastaDaUrl, filtrarArquivos } from './drive.js';
import { comparativoDaEmpresa, resumoDoResultado } from './comparativo.js';
import { COLUNAS_DOS_BOLETOS, linhaDoBoleto, textoDaEmpresa, textoDoMes, textoDeQuemDeve, RESSALVA } from './pagamentos.js';
import { textoDosDebitos, textoDoDas, dasNaLinha } from './debitos.js';
import { textoDasJornadas } from './jornadas.js';
import { lerDas, SEM_DAS } from '../../../assets/js/das-aberto.js';
import { resumoDaEmpresa, textoDasFaixas, rotuloMes, textoDeMeses, textoDaPendencia, andamentoDaEmpresa, encerramentoDaEmpresa, textoDoAndamento,
  mesesQueDiscordam, mapaDosMeses, dominioPorMes, folhaCalculada, causaDaReceita } from '../../../assets/js/contabil-controle.js';
import { conferirMes, totalDoBoleto, mesDoBoleto, mesSeguinte, mesBR, centavos, extrasDeFora, somaExtras } from '../../../assets/js/boletos-conta-azul.js';
import { historicoDePagamento, textoDoHistorico } from '../../../assets/js/boletos-pagos.js';

// ---------- a lista branca: tabela → colunas lidas, as que vêm sem pedir, o que é cada coisa ----------
// notas: o que o modelo precisa saber da coluna (valores possíveis, unidade); enums: colunas de tipo enumerado no banco
// (só aceitam =, != e "em"); pk: a ordem estável pra paginar; socios: só os sócios leem (a regra é do banco); arrays:
// colunas de lista (=/contem = a lista tem o valor; "em" = tem algum deles); empresas: a coluna de lista de empresas, que
// sai com quantas e os nomes; fonte: o fonte_id sai como o nome da fonte do feed
export const TABELAS = {
  clientes: { rotulo: 'o cadastro das empresas',
    desc: 'Cadastro ("Base mestre"): empresas (PJ) e pessoas físicas (PF), inclusive quem já saiu. Quem é cliente hoje: carteira_info.',
    cols: ['id', 'nome_principal', 'nome_fantasia', 'documento', 'tipo_pessoa', 'regime_tributario', 'porte_empresa', 'status', 'cnae_principal', 'cnaes_secundarios',
      'natureza_juridica', 'data_abertura', 'capital_social', 'inscricao_estadual', 'inscricao_municipal', 'email_principal', 'telefone_principal', 'cep', 'logradouro',
      'numero', 'complemento', 'bairro', 'cidade', 'uf', 'data_inicio_cliente', 'data_fim_cliente', 'observacoes', 'drive_folder_url', 'created_at', 'updated_at'],
    padrao: ['id', 'nome_principal', 'nome_fantasia', 'documento', 'tipo_pessoa', 'regime_tributario', 'status', 'cidade', 'uf'],
    enums: ['tipo_pessoa', 'regime_tributario', 'porte_empresa', 'status'],
    notas: { documento: 'CNPJ ou CPF, só números', tipo_pessoa: 'PF | PJ', regime_tributario: 'Simples Nacional | MEI | Lucro Presumido | Lucro Real | Isento | Imune',
      porte_empresa: 'ME | EPP | MEI | Demais', status: 'ativo | inativo | em_transicao' } },
  carteira_info: { rotulo: 'a carteira', pk: 'cliente_id',
    desc: 'A carteira de clientes (os atendidos pelo escritório): cliente hoje = entrada preenchida e saída vazia (ou no futuro).',
    cols: ['cliente_id', 'entrada', 'saida', 'motivo_saida', 'segmento', 'sistemas', 'contab_digital', 'contato', 'ramo', 'observacao', 'inadimplente_desde', 'atualizado_em'],
    padrao: ['cliente_id', 'entrada', 'saida', 'segmento', 'ramo', 'inadimplente_desde'],
    notas: { inadimplente_desde: 'preenchido = marcado à mão como inadimplente desde a data (quem deve boleto hoje, pelo Conta Azul: pagamentos_dos_clientes)', segmento: 'COMÉRCIO | SERVIÇO | INDÚSTRIA | COMÉRCIO + SERVIÇO | INDÚSTRIA + SERVIÇO | PESSOA FÍSICA | ASSOCIAÇÃO' } },
  carteira_pendentes: { rotulo: 'as entradas na carteira sem cadastro',
    desc: 'Empresas que entraram na carteira e ainda não têm cadastro.', cols: ['id', 'empresa', 'entrada', 'segmento', 'sistemas', 'contato', 'ramo', 'criado_em'],
    padrao: ['empresa', 'entrada', 'segmento', 'ramo'] },
  socios: { rotulo: 'os sócios',
    desc: 'Sócios das empresas (sem CPF, RG, endereço e nascimento — esses não são lidos).',
    cols: ['id', 'cliente_id', 'nome', 'participacao_percentual', 'qualificacao', 'eh_administrador', 'telefone', 'email', 'estado_civil', 'nacionalidade', 'profissao'],
    padrao: ['cliente_id', 'nome', 'participacao_percentual', 'qualificacao', 'eh_administrador'] },
  contatos: { rotulo: 'os contatos', desc: 'Contatos das empresas.', cols: ['id', 'cliente_id', 'nome', 'papel', 'telefone', 'email', 'eh_principal'],
    padrao: ['cliente_id', 'nome', 'papel', 'telefone', 'email', 'eh_principal'] },
  servicos_contratados: { rotulo: 'os serviços contratados', desc: 'Setores que atendem cada empresa.',
    cols: ['cliente_id', 'setor', 'responsavel_escritorio', 'data_inicio', 'data_fim', 'ativo'], padrao: ['cliente_id', 'setor', 'responsavel_escritorio', 'ativo'], enums: ['setor'],
    notas: { setor: 'contabil | departamento_pessoal | fiscal | financeiro | comercial | societario | irpf' } },
  tarefas: { rotulo: 'as tarefas',
    desc: 'Tarefas de todos os setores (a agenda). Atrasada = prazo antes de hoje e status diferente de concluida.',
    cols: ['id', 'cliente_id', 'setor', 'titulo', 'descricao', 'responsavel', 'prazo', 'hora', 'status', 'prioridade', 'origem', 'tipo', 'competencia', 'competencia_fiscal',
      'fase', 'situacao', 'concluida_em', 'concluida_por', 'created_at', 'obrigacao_id', 'transicao_id', 'proposta_id', 'alvara_id', 'admissao_id', 'rescisao_id', 'faturavel'],
    padrao: ['id', 'cliente_id', 'setor', 'titulo', 'responsavel', 'prazo', 'status', 'prioridade'],
    notas: { status: 'pendente | em_andamento | aguardando | concluida', prioridade: 'alta | media | baixa', setor: 'dp | fiscal | contabil | financeiro | comercial | societario | irpf | gestao | clientes | geral',
      responsavel: 'nome da pessoa, gravado com maiúsculas diferentes; "Ambos" = Samuel e Diego', concluida_por: 'e-mail de quem concluiu',
      origem: 'avulsa | recorrente | transicao | admissao | rescisao | reuniao | alvara | processo | faturamento | proposta_externa', fase: 'fase da transição de cliente',
      competencia: "'AAAA-MM'; na tarefa de obrigação, o mês do prazo", competencia_fiscal: "'MM/AAAA' (ou 'AAAA'): a competência a que a obrigação se refere" } },
  tarefa_historico: { rotulo: 'o histórico das tarefas', desc: 'O que aconteceu em cada tarefa.', cols: ['tarefa_id', 'descricao', 'autor', 'created_at'],
    padrao: ['tarefa_id', 'descricao', 'autor', 'created_at'] },
  tarefas_recorrentes: { rotulo: 'as tarefas recorrentes', desc: 'Regras que geram tarefas todo mês ou ano, por empresa (Tarefas recorrentes de cada setor).',
    cols: ['id', 'cliente_id', 'setor', 'titulo', 'descricao', 'periodicidade', 'dia_vencimento', 'dia_util_n', 'mes_vencimento', 'dia_util', 'responsavel', 'fundamento', 'origem', 'ativo', 'data_fim', 'observacao'],
    padrao: ['cliente_id', 'setor', 'titulo', 'periodicidade', 'dia_vencimento', 'dia_util_n', 'responsavel', 'ativo'],
    notas: { periodicidade: 'mensal | semestral | anual', dia_vencimento: 'o dia do mês (vazio quando a data é pelo dia útil)',
      dia_util_n: 'a mensal pelo N-ésimo dia útil do mês, contado como a CLT: o sábado conta, o domingo e o feriado não, e o que cai no sábado vem na sexta (ex.: 5 = o 5º dia útil, o da folha)',
      observacao: 'vai na descrição de cada tarefa gerada' } },
  // os lembretes do assistente (04/11/2026): na hora, chegam na conversa Avisos do sistema do chat de quem recebe
  lembretes: { rotulo: 'os lembretes',
    desc: 'Os lembretes que o assistente criou (com a confirmação da pessoa): na hora, o texto chega na conversa Avisos do sistema do chat de quem recebe. Cada um vê os seus e os que criou pra alguém.',
    cols: ['id', 'para', 'texto', 'quando', 'repeticao', 'tarefa_id', 'antecedencia_min', 'situacao', 'envios', 'enviado_em', 'cancelado_em', 'cancelado_por', 'criado_por', 'criado_em'],
    padrao: ['id', 'para', 'texto', 'quando', 'repeticao', 'situacao', 'criado_por'],
    notas: { para: 'e-mail de quem recebe', quando: 'a próxima vez que chega (data e hora; nos que repetem, anda depois de cada envio)', repeticao: 'uma_vez | diario | dias_uteis | semanal',
      antecedencia_min: 'com a tarefa: quantos minutos antes da hora dela', situacao: 'pendente (ainda vai chegar) | enviado | cancelado', criado_por: 'e-mail de quem criou' } },
  rotinas: { rotulo: 'as rotinas do escritório', desc: 'Rotinas internas (agenda): diária, semanal, mensal ou anual; ultima_execucao = última vez feita.',
    cols: ['id', 'setor', 'titulo', 'descricao', 'responsavel', 'periodicidade', 'dia_semana', 'dia_mes', 'dia_anual', 'dia_util', 'ultima_execucao', 'ultima_por', 'adiada_para', 'ativo'],
    padrao: ['setor', 'titulo', 'responsavel', 'periodicidade', 'ultima_execucao', 'ativo'] },
  cobrancas_config: { rotulo: 'a base de cobrança', desc: 'Quem é cobrado (honorários): valor base, dia do vencimento, canal.',
    cols: ['id', 'cliente_id', 'valor_base', 'dia_vencimento', 'canal', 'contato_envio', 'destino', 'responsavel', 'ativo', 'observacao_fixa'],
    padrao: ['cliente_id', 'valor_base', 'dia_vencimento', 'canal', 'ativo'] },
  cobrancas_mensais: { rotulo: 'os boletos', desc: 'Boletos de honorários do mês (tela Boletos). O total do boleto é o valor (a mensalidade) mais os itens_extras — o que vence no Conta Azul vem como extra. Bate com o Conta Azul? Use conferir_boletos. Quem pagou, quem deve, quem atrasa? Use pagamentos_dos_clientes.',
    cols: ['id', 'cliente_id', 'competencia', 'valor', 'vencimento', 'canal', 'contato_envio', 'destino', 'responsavel', 'observacao', 'status', 'itens_extras',
      'ca_situacao', 'ca_total', 'ca_falta', 'ca_vencimento', 'ca_pago_em'],
    padrao: ['cliente_id', 'competencia', 'valor', 'vencimento', 'status', 'canal'],
    notas: { competencia: "'AAAA-MM' (o boleto da competência M vence no mês seguinte)", valor: 'a mensalidade — sozinha, não é o total do boleto',
      itens_extras: 'os extras do boleto, somados à mensalidade no total: [{descricao, valor, ca_parcela_id (veio do Conta Azul) ou adicional_id (o adicional anual), ignorado (tirado do boleto: fora da soma)}]',
      status: 'a_emitir | emitido | enviado | pago | cancelado (pago = recebido; a_emitir, emitido e enviado = em aberto). O pago vem sozinho do Conta Azul, que o banco compara de hora em hora',
      ca_situacao: 'o que o Conta Azul diz do boleto: pago | aberto | vazio = nada desta empresa lá no mês do vencimento', ca_total: 'o que vence da empresa no Conta Azul no mês do boleto (R$)',
      ca_falta: 'quanto disso ainda falta receber (R$)', ca_vencimento: 'pra quando está marcado lá hoje o que falta (a data de lá pode ter sido empurrada: o atraso se conta pelo vencimento do boleto)',
      ca_pago_em: 'o dia do pagamento no Conta Azul' } },
  faturaveis: { rotulo: 'os faturáveis', desc: 'Serviços extras a cobrar no boleto (tela Faturáveis).',
    cols: ['id', 'cliente_id', 'setor', 'descricao', 'valor', 'executado_por', 'executado_em', 'destino', 'status', 'competencia_boleto', 'referencia', 'obs'],
    padrao: ['cliente_id', 'setor', 'descricao', 'valor', 'executado_em', 'status'], notas: { status: 'a_faturar | lancado' } },
  servicos_avulsos: { rotulo: 'a tabela de serviços avulsos', desc: 'Serviços avulsos e o valor padrão.', cols: ['id', 'nome', 'valor_padrao', 'setor', 'ativo'], padrao: ['nome', 'valor_padrao', 'setor', 'ativo'] },
  obrigacoes_fiscais: { rotulo: 'as obrigações fiscais', desc: 'Catálogo das obrigações (periodicidade, dia do prazo, regimes).',
    cols: ['id', 'nome', 'periodicidade', 'meses_vencimento', 'dia_prazo', 'gatilho_dias_antes', 'competencia_offset_meses', 'regimes_aplicaveis', 'cnaes_aplicaveis', 'ativo'],
    padrao: ['id', 'nome', 'periodicidade', 'dia_prazo', 'competencia_offset_meses', 'regimes_aplicaveis', 'ativo'],
    notas: { periodicidade: 'mensal | trimestral | quadrimestral | anual',
      dia_prazo: 'o dia do prazo no mês (acima do último dia, vale o último); a empresa pode ter o dela, cliente_obrigacoes.dia_prazo_override; sábado e domingo passam pra segunda, mesmo que ela caia no mês seguinte',
      competencia_offset_meses: 'a tarefa que vence no mês M é da competência M menos este número: 1 = a do mês anterior (o padrão), 0 = a do próprio mês. A tela Obrigações fiscais não muda este número: peça ao Samuel' } },
  cliente_obrigacoes: { rotulo: 'as obrigações por empresa', desc: 'Que obrigação cada empresa tem e quem cuida (as tarefas do mês saem daqui: tarefas.obrigacao_id).',
    cols: ['id', 'cliente_id', 'obrigacao_id', 'responsavel', 'dia_prazo_override', 'observacao', 'ativo'], padrao: ['cliente_id', 'obrigacao_id', 'responsavel', 'dia_prazo_override', 'ativo'],
    notas: { dia_prazo_override: 'o dia do prazo só desta empresa (o prazo próprio); vazio = o dia da obrigação' } },
  guias_arquivadas: { rotulo: 'as guias arquivadas', desc: 'Guias das obrigações salvas no Drive e enviadas.',
    cols: ['id', 'cliente_id', 'obrigacao_id', 'competencia', 'nome_arquivo', 'drive_file_url', 'subido_por', 'criado_em', 'enviado_em', 'enviado_por', 'enviado_para'],
    padrao: ['cliente_id', 'obrigacao_id', 'competencia', 'nome_arquivo', 'enviado_em'] },
  alvaras: { rotulo: 'os alvarás', desc: 'Alvarás das empresas e o vencimento (tela Alvarás). Os dos Bombeiros (o tipo com bombeiro, AVCB, APPCI, PPCI ou CLCB, ou o órgão com bombeiro ou CBMRS) o escritório não renova: só avisa o cliente do vencimento.',
    cols: ['id', 'cliente_id', 'tipo', 'numero', 'orgao', 'cidade', 'responsavel', 'vencimento', 'status', 'recorrencia', 'observacoes', 'concluido_em', 'concluido_por', 'link_drive'],
    padrao: ['cliente_id', 'tipo', 'vencimento', 'status', 'responsavel'],
    notas: { status: 'vigente | em_renovacao (a renovação foi pedida) | encaminhado (o primeiro alvará pedido: ainda sem número e sem vencimento) | a_confirmar · vencido não é status: é o vencimento antes de hoje (fora o a_confirmar e o encaminhado)' } },
  alvara_historico: { rotulo: 'o histórico dos alvarás', desc: 'O que aconteceu em cada alvará.', cols: ['alvara_id', 'descricao', 'autor', 'created_at'], padrao: ['alvara_id', 'descricao', 'autor', 'created_at'] },
  // os certificados digitais dos clientes (Societário › Certificados digitais, 22/10/2026): o escritório só avisa o cliente
  certificados_digitais: { rotulo: 'os certificados digitais dos clientes',
    desc: 'Os certificados digitais A1 e A3 dos clientes e a validade (tela Certificados digitais, no Societário). O escritório não emite nem agenda o certificado: só avisa o cliente antes de vencer (a 30 dias e, se não renovou, a 7), e quem avisa é a Adaini. Renovado = a validade nova no lugar da antiga.',
    cols: ['id', 'cliente_id', 'titular', 'tipo', 'certificadora', 'validade', 'acompanhar', 'avisado_em', 'avisado_por', 'observacao', 'atualizado_em'],
    padrao: ['cliente_id', 'titular', 'tipo', 'certificadora', 'validade', 'avisado_em', 'avisado_por'],
    notas: { tipo: 'A1 (arquivo) | A3 (cartão ou token) | vazio = não informado', titular: 'o nome no certificado (empresa ou pessoa)', cliente_id: 'vazio = sem empresa vinculada',
      certificadora: 'quem emitiu o certificado. Desde 22/10/2026 a tela a exige no certificado novo e no Renovado · vazia = não informada: os que vieram da planilha de controle, que não tinha a coluna (deles, a tela só pede a certificadora no Renovado · editar outro campo não exige)',
      acompanhar: 'false = não acompanha mais (fica fora dos avisos)', avisado_em: 'a última vez que o cliente foi avisado (vazio = ainda não, neste vencimento)' } },
  // a Receita pela ponte (Integra Contador, 23/10/2026): o que a ponte do PC do escritório consulta na Receita, por empresa.
  // Só consulta: nada é transmitido. Vazio = a ponte ainda não consultou (ela começa depois de instalada no PC do escritório).
  receita_empresas: { rotulo: 'a situação das empresas na Receita',
    desc: 'O que a ponte da Receita (Integra Contador, do PC do escritório) consultou de cada empresa: se o escritório tem a autorização de acesso da empresa na Receita (sem ela, nada se consulta), quando o PGDAS foi consultado e as pendências do relatório de situação fiscal (Receita e PGFN). Uma linha por empresa; sem linha = ainda não consultada.',
    cols: ['cliente_id', 'autorizacao', 'autorizacao_ate', 'autorizacao_via', 'autorizacao_em', 'pgdas_em', 'pendencias', 'situacao_fiscal_em', 'pagamentos_ate', 'atualizado_em'],
    padrao: ['cliente_id', 'autorizacao', 'autorizacao_ate', 'autorizacao_via', 'pendencias', 'situacao_fiscal_em'],
    notas: { autorizacao: 'ativa | vencida | sem (a Receita recusou: o cliente não autorizou o escritório)', autorizacao_ate: 'até quando a autorização vale',
      autorizacao_via: 'de quem é a procuração: escritorio = pro CNPJ do escritório · procurador = pro CPF do Diego (a ponte consulta a empresa em nome dele) · vazio = sem procuração, ou a ponte ainda não disse',
      pagamentos_ate: 'até que dia as guias pagas foram lidas (receita_pagamentos): a guia que não está lá até esse dia não consta como paga na Receita',
      pendencias: 'lista [{orgao, titulo}] do relatório de situação fiscal · vazia = sem pendência · vazio = nunca consultada', situacao_fiscal_em: 'o dia do relatório de situação fiscal',
      pgdas_em: 'a última consulta do PGDAS desta empresa' } },
  receita_pgdas: { rotulo: 'o PGDAS das empresas segundo a Receita',
    desc: 'O PGDAS de cada empresa do Simples por mês, segundo a Receita (pela ponte): quando a declaração foi transmitida, se o DAS aparecia pago na consulta e, lido da declaração, a receita do mês e a dos 12 meses anteriores (o RBT12, que é o faturamento usado na revisão do honorário). Mês sem linha = não aparece na Receita (ou ainda não consultado: veja receita_empresas.pgdas_em).',
    cols: ['cliente_id', 'competencia', 'transmitida_em', 'das_pago', 'receita_mes', 'receita_12_meses', 'consultado_em', 'faturamento_em'],
    padrao: ['cliente_id', 'competencia', 'transmitida_em', 'das_pago', 'receita_mes', 'receita_12_meses'],
    notas: { competencia: 'AAAA-MM, o mês da declaração (o período de apuração)', das_pago: 'o que a Receita mostrava no dia da consulta, e engana: true pode ter sido pago só em parte · false pode estar num parcelamento ou na PGFN · vazio = sem DAS do mês. Os meses em aberto, com o valor: a linha DAS do ver_empresa ou os avisos do vigia da regra receita_das_nao_pago',
      receita_12_meses: 'a receita bruta dos 12 meses anteriores ao mês (RBT12), da declaração', receita_mes: 'a receita bruta do mês, da declaração' } },
  // as guias pagas (19/11/2026, a ponte 0.4.1): o PAGTOWEB do Integra, todo dia 25
  receita_pagamentos: { rotulo: 'as guias pagas na Receita', pk: 'cliente_id,numero_documento',
    desc: 'As guias pagas de cada empresa (DAS, DARF, DAE…), como a Receita mostra, que a ponte lê todo dia 25: o dia do pagamento, o período de apuração, o vencimento e o valor (o principal, a multa e os juros). O DAS de um mês é a guia do tipo 9 sem referência que vence depois do mês do período de apuração; a do tipo 9 que vence dentro do próprio mês do período é parcela de parcelamento, não o DAS do mês. Uma guia de DAS pode pagar vários meses atrasados (a tela Integrações › Receita mostra a parte de cada mês). A guia que não está aqui até receita_empresas.pagamentos_ate não consta como paga.',
    cols: ['cliente_id', 'numero_documento', 'tipo_codigo', 'tipo', 'periodo_apuracao', 'arrecadado_em', 'vencimento', 'receita_codigo', 'receita', 'referencia', 'valor_total', 'valor_principal', 'valor_multa', 'valor_juros', 'consultado_em'],
    padrao: ['cliente_id', 'tipo', 'periodo_apuracao', 'arrecadado_em', 'vencimento', 'valor_total'],
    notas: { tipo_codigo: '4 DARF · 7 DJE · 8 DARF do Simples · 9 DAS · 10 DAE', arrecadado_em: 'o dia do pagamento', periodo_apuracao: 'o período de apuração (no DAS de um mês, o dia 1º dele)',
      referencia: 'o número de referência: vem na guia de parcelamento e de dívida (o DAS do mês não tem)', valor_total: 'o que foi pago: o principal, a multa e os juros' } },
  // quanto cada empresa deve na Receita (22/12/2026): a leitura do PDF do relatório de situação fiscal que a ponte guarda. O
  // débito por débito (a coluna dados) é grande: fica com o ver_empresa, resumido por tributo (debitos.js)
  receita_debitos: { rotulo: 'quanto cada empresa deve na Receita', pk: 'cliente_id,relatorio_em',
    desc: 'Quanto cada empresa tem em aberto na Receita Federal, com o valor, lido do relatório de situação fiscal que a ponte salva todo mês: uma linha por empresa e relatório, e vale a mais recente de cada empresa. O valor é o do dia do relatório, com a multa e os juros até ali: o que foi pago ou parcelado depois ainda aparece. A dívida ativa da PGFN e o processo fiscal ficam em sem_valor, porque o relatório não diz o valor deles. O débito por débito fica na tela Regularizações (Na Receita, sem caso) e, por tributo, no ver_empresa.',
    cols: ['cliente_id', 'relatorio_em', 'em_aberto', 'vencidos', 'parcelas', 'a_vencer', 'sem_valor', 'declaracoes', 'situacao', 'lido_em'],
    padrao: ['cliente_id', 'relatorio_em', 'em_aberto', 'sem_valor'],
    notas: { em_aberto: 'os vencidos mais as parcelas de parcelamento em atraso, em reais', a_vencer: 'o que o relatório mostra e ainda não venceu', sem_valor: 'quantos itens o relatório traz sem o valor (dívida ativa, processo fiscal)',
      declaracoes: 'quantas declarações não entregues', situacao: 'ok = lido · erro = o sistema não conseguiu ler o PDF', relatorio_em: 'o dia do relatório (a ponte pede um por mês, no dia 5)' } },
  receita_mensagens: { rotulo: 'as mensagens da Caixa Postal da Receita',
    desc: 'As mensagens da Caixa Postal do e-CAC de cada empresa (pela ponte): só o assunto, a data, de onde veio (Receita, Estado ou Município — a exclusão do Simples vem do Estado ou do Município) e se foi lida. O texto fica no e-CAC.',
    cols: ['cliente_id', 'assunto', 'enviada_em', 'origem', 'lida', 'recebida_em'],
    padrao: ['cliente_id', 'assunto', 'enviada_em', 'origem', 'lida'],
    notas: { recebida_em: 'quando o sistema recebeu da ponte', lida: 'se a mensagem já foi aberta no e-CAC' } },
  receita_rodadas: { rotulo: 'as rodadas da ponte da Receita',
    desc: 'Cada vez que a ponte da Receita (no PC do escritório) mandou o que consultou: quando, quantas chamadas no mês (o Integra é pago por chamada), quantas empresas, os CNPJs que não bateram com o cadastro e o que faltou (sem autorização, teto de chamadas, erro, a conferir).',
    cols: ['inicio', 'fim', 'maquina', 'ambiente', 'chamadas_mes', 'empresas', 'sem_cadastro', 'faltou', 'recebida_em'],
    padrao: ['recebida_em', 'chamadas_mes', 'empresas', 'sem_cadastro', 'faltou'],
    notas: { faltou: 'lista [{documento, servico, motivo}] · motivo: sem_autorizacao | teto | erro | a_conferir' } },
  // o Domínio pela ponte (02/11/2026): todo dia às 7h a ponte do PC do escritório lê o banco do Domínio Web (o sistema
  // contábil, fiscal e da folha do escritório) e manda só os totais por empresa e mês — nunca dado de funcionário
  dominio_empresas: { rotulo: 'as empresas do Domínio', pk: 'codigo',
    desc: 'As empresas do banco do Domínio (o sistema contábil, fiscal e da folha do escritório), como a ponte do PC do escritório leu, ligadas ao cadastro pelo CNPJ ou CPF. O Domínio guarda também as empresas que já saíram do escritório (ativa = false). cliente_id vazio = não bateu com o cadastro.',
    cols: ['codigo', 'cliente_id', 'nome', 'ativa', 'atualizado_em'],
    padrao: ['codigo', 'cliente_id', 'nome', 'ativa'],
    notas: { codigo: 'o código da empresa no Domínio', ativa: 'true = ativa no Domínio · false = inativa ou encerrada lá', cliente_id: 'vazio = não ligada ao cadastro do sistema' } },
  dominio_mensal: { rotulo: 'os números do Domínio por mês', pk: 'codigo,competencia',
    desc: 'Por empresa e mês, o que o Domínio diz (a ponte lê todo dia às 7h os 14 meses até hoje, então o que entra atrasado no Domínio aparece no dia seguinte): a folha (os empregados ativos no último dia do mês, as admissões, os desligamentos, os afastados, quantos sócios tiveram o pró-labore calculado), as notas (quantas saídas, com o serviço prestado, e quantas entradas, com o serviço tomado, e o valor contábil de cada lado) e os lançamentos contábeis. Desde 05/11/2026 (a versão 2 da ponte), também em reais: o faturamento (receita_bruta, com a divisão em mercadorias e serviços, e, de quem apura o Simples no Domínio, a apuração do mês, o RBT12, a parte com ST, a monofásica, a exportação e cada anexo), as compras pelo CFOP e a folha da empresa (os proventos dos empregados, o 13º, o pró-labore, as bases e as guias do FGTS e do INSS) — sempre a soma da empresa no mês, nunca o de uma pessoa. Desde a versão 3 (também 05/11/2026), o andamento da contabilidade do mês: os lançamentos por origem (lanc_*: a escrita fiscal, a folha, o extrato importado, os digitados), a receita, a folha e os encargos lançados no contábil (pra cruzar com receita_bruta e a folha calculada) e os saldos estranhos no último dia (caixa negativo, contas contra a natureza, transitórias com saldo). Desde a versão 5 (11/11/2026), o que o Comparativo tributário apura: o resultado da contabilidade do mês antes do IRPJ e da CSLL (resultado_antes_ir, com lanc_resultado), as vendas pela situação tributária do PIS/Cofins (pc_*) e pelo CFOP, o ICMS e o IPI destacados nas notas, o ISS e a apuração do PIS/Cofins, do IRPJ e da CSLL que o próprio Domínio fez — essas colunas da versão 5 ficam null até a primeira leitura da ponte nova (null ali = ainda não lido, nunca "sem lançamento" nem "sem CST"). Só o mês do dia do contexto e o anterior a ele ainda estão em fechamento no Domínio (parciais — no dia 02/11, novembro e outubro); os meses de antes estão fechados. Null = o Domínio não disse (a folha de empresa inativa lá, a apuração do Simples de quem não apura o Simples no Domínio, ou um bloco que não foi lido) — nunca trate null como zero.',
    cols: ['codigo', 'competencia', 'cliente_id', 'funcionarios_ativos', 'admissoes', 'desligamentos', 'afastados', 'pro_labore', 'notas_saida', 'valor_saidas',
      'notas_entrada', 'valor_entradas', 'lancamentos', 'ultimo_lancamento',
      'receita_bruta', 'receita_mercadorias', 'receita_servicos', 'devolucoes', 'receita_simples', 'receita_simples_propria', 'receita_st', 'receita_monofasica', 'receita_exportacao',
      'receita_anexo_1', 'receita_anexo_2', 'receita_anexo_3', 'receita_anexo_4', 'receita_anexo_5', 'rbt12', 'meses_rbt12',
      'compras', 'compras_st', 'servicos_tomados', 'ativo_e_consumo', 'devolucoes_de_venda', 'outras_entradas',
      'salarios', 'ferias', 'rescisoes', 'decimo_terceiro', 'pro_labore_valor', 'base_inss', 'base_fgts', 'fgts', 'inss_empresa', 'inss_rat', 'inss_terceiros',
      'lanc_normais', 'lanc_extrato', 'lanc_fiscal', 'lanc_folha', 'lanc_apuracao', 'lanc_outros', 'incluido_ate', 'receita_lancada', 'folha_lancada', 'encargos_lancados',
      'caixa_negativo', 'contra_natureza', 'sem_natureza', 'transitorias', 'transitorias_valor',
      // a versão 5 da ponte (11/11/2026): o que o Comparativo tributário apura pelas notas e pela contabilidade
      'venda_producao', 'venda_revenda', 'venda_combustivel', 'industrializacao_encomenda', 'transporte', 'transporte_357', 'energia_comunicacao', 'outras_saidas',
      'saidas_no_estado', 'saidas_outro_estado', 'saidas_exterior', 'base_icms_saidas', 'icms_saidas', 'icms_st_saidas', 'ipi_saidas',
      'base_icms_compras', 'icms_compras', 'ipi_compras', 'icms_despesas', 'serv_anexo_iv', 'base_iss', 'iss_devido', 'iss_retido',
      'pc_tributada', 'pc_monofasica', 'pc_st', 'pc_aliquota_zero', 'pc_isenta', 'pc_sem_incidencia', 'pc_suspensa', 'pc_outras', 'pc_sem_cst',
      'base_pis_cofins', 'pis_apurado', 'cofins_apurada', 'creditos_pis_cofins', 'pis_cofins_a_recolher',
      'receita_irpj_1_6', 'receita_irpj_8', 'receita_irpj_16', 'receita_irpj_32', 'receita_irpj_outros', 'receita_csll_12', 'receita_csll_32', 'receita_csll_outros',
      'apuracao_trimestral', 'demais_receitas', 'base_irpj', 'irpj_apurado', 'base_csll', 'csll_apurada',
      'resultado_antes_ir', 'irpj_csll_lancados', 'receitas_financeiras', 'lanc_resultado', 'atualizado_em'],
    padrao: ['cliente_id', 'competencia', 'funcionarios_ativos', 'admissoes', 'desligamentos', 'pro_labore', 'notas_saida', 'valor_saidas', 'notas_entrada', 'valor_entradas', 'lancamentos',
      'receita_bruta', 'compras', 'salarios', 'pro_labore_valor', 'lanc_fiscal', 'receita_lancada', 'folha_lancada', 'caixa_negativo'],
    notas: { competencia: 'AAAA-MM', funcionarios_ativos: 'empregados (categorias 101 a 111 do eSocial, com o doméstico) ativos no último dia do mês',
      afastados: 'empregados afastados no último dia do mês (fora férias)', pro_labore: 'QUANTOS sócios tiveram o pró-labore calculado no mês (uma contagem de pessoas, não um valor em R$) · o valor em R$ é pro_labore_valor',
      valor_saidas: 'o valor contábil das notas de saída (mercadoria e serviço prestado, fora as canceladas): NÃO é o faturamento — entram devolução, remessa e transferência · o faturamento é receita_bruta (o do Domínio) ou o do PGDAS (receita_pgdas, o declarado)',
      receita_bruta: 'o faturamento do mês: a receita bruta pelos acumuladores de faturamento do Domínio, menos as devoluções (= receita_mercadorias + receita_servicos − devolucoes) · é a receita sobre a qual o Presumido aplica a presunção · no Simples bateu com a apuração (por estabelecimento) · 0 = sem faturamento no mês',
      receita_simples: 'de quem apura o Simples no Domínio: a receita da apuração do mês COM as filiais, como no PGDAS (pode passar da receita_bruta da matriz por isso) · null = não apura o Simples no Domínio · receita_simples_propria = só a do próprio código',
      rbt12: 'o RBT12 do mês (a receita dos 12 meses anteriores, que dá a faixa do Simples), como o Domínio calcula · meses_rbt12 < 12 = empresa com menos de 12 meses de atividade (a média × 12)',
      receita_st: 'do Simples: a receita do mês com ICMS por substituição tributária (a partilha do ICMS zerada na apuração)', receita_monofasica: 'do Simples: a receita do mês com PIS e Cofins monofásicos',
      compras: 'as compras do mês (mercadorias e insumos), pelo CFOP, com compras_st (a parte com ST) dentro · servicos_tomados, ativo_e_consumo, devolucoes_de_venda e outras_entradas são à parte',
      salarios: 'a folha do mês: os proventos de todos os empregados da empresa, SOMADOS (nunca de uma pessoa), já com as férias e as rescisões do mês (ferias e rescisoes são o "dos quais") · o 13º é à parte (decimo_terceiro)',
      pro_labore_valor: 'o pró-labore do mês em R$, somado dos sócios', fgts: 'o FGTS do mês (a guia)', inss_empresa: 'o INSS patronal do mês (20%)', inss_rat: 'o RAT × FAP do mês', inss_terceiros: 'os terceiros (Sistema S, salário-educação) do mês',
      base_inss: 'a base do INSS da empresa no mês', base_fgts: 'a base do FGTS no mês',
      valor_entradas: 'o valor contábil do que o fiscal lançou na entrada do Domínio (as notas de compra, o serviço tomado e os outros documentos de entrada), fora os cancelados · notas_entrada pode passar das notas de compra em XML por isso',
      lancamentos: 'quantos lançamentos contábeis no mês (fora o zeramento) · 0 com o mês já fechado = a contabilidade do mês não foi feita · mais que 0 NÃO quer dizer feita: a integração das notas e da folha também lança · se a contabilidade do mês foi feita, quem diz é o controle das contabilidades (contabil_meses)',
      ultimo_lancamento: 'o dia do último lançamento do mês', cliente_id: 'vazio = a empresa do Domínio não bate com o cadastro',
      lanc_fiscal: 'os lançamentos do mês que vieram da escrita fiscal (as notas de saída, entrada e serviço), sem a apuração · 0 com nota no mês = a escrita fiscal do mês não entrou na contabilidade',
      lanc_folha: 'os lançamentos do mês que vieram da folha', lanc_extrato: 'os lançamentos do mês que vieram do extrato bancário importado', lanc_normais: 'os lançamentos digitados no mês (o trabalho do contador)',
      incluido_ate: 'o dia em que o último lançamento do mês entrou no Domínio (a integração gerada de novo troca a data)',
      receita_lancada: 'a receita bruta lançada no contábil do mês (as contas de receita menos a devolução) · igual à receita_bruta (até R$ 1) = a escrita fiscal entrou inteira' + ' · diferente: veja a causa pelos números do mês, até R$ 1 (a regra do Controle das contabilidades) — receita_bruta − receita_lancada igual a valor_saidas − receita_bruta − devolucoes = as saídas que não são venda (quase sempre a devolução a fornecedor) entraram no contábil como devolução de venda: o faturamento está certo, o acerto é na conta dessas saídas; receita_lancada − receita_bruta igual a devolucoes = a devolução que só o faturamento desconta (com receita_simples_propria igual a receita_lancada: o acumulador da entrada de devolução sem a marca de faturamento, nem o Simples nem o contábil a descontam) ou a devolução de venda que não entrou no contábil (o Simples a descontou) · sem causa nos números, diga só a diferença',
      folha_lancada: 'os salários, o 13º, as férias e o pró-labore lançados no contábil do mês · 0 com salarios + decimo_terceiro + pro_labore_valor maior que 0 = a folha do mês não entrou na contabilidade',
      encargos_lancados: 'a despesa de INSS, FGTS e previdência lançada no contábil do mês (pela descrição da conta: a conferir antes de concluir algo)',
      caixa_negativo: 'quantas contas de caixa fecharam o mês com saldo credor (o caixa não pode ficar negativo)', contra_natureza: 'quantas contas fecharam o mês com saldo contra a natureza (a retificadora, do lado do grupo)',
      transitorias: 'quantas contas transitórias ou a classificar fecharam o mês com saldo', transitorias_valor: 'a soma do saldo delas, em valor absoluto',
      // a versão 5 (11/11/2026). Null nessas colunas = a ponte ainda não leu o mês com a versão 5, ou o Domínio não diz
      resultado_antes_ir: 'o RESULTADO DA CONTABILIDADE no mês, antes do IRPJ e da CSLL: o que foi lançado nas contas de resultado (receitas menos custos e despesas), fora o zeramento · negativo = prejuízo · null com lanc_resultado 0 = o mês sem lançamento em conta de resultado (a contabilidade do mês não está no Domínio): NUNCA lucro zero · null com lanc_resultado também null = a ponte nova (a versão 5, de 11/11/2026) ainda não leu esse mês: NÃO é "sem lançamento", diga só que a ponte ainda não trouxe · só vale como lucro até o mês que o controle das contabilidades (contabil_meses) dá como feito — depois disso o mês está pela metade · pro lucro do Real de uma empresa, use a ferramenta comparativo, que soma os meses certos e troca os tributos',
      lanc_resultado: 'quantos lançamentos em conta de resultado o mês tem (fora o zeramento) · 0 = sem contabilidade no mês · null = a ponte nova ainda não leu o mês (não é zero)', irpj_csll_lancados: 'o IRPJ e a CSLL lançados no mês (ficam fora do resultado_antes_ir)',
      receitas_financeiras: 'as receitas financeiras lançadas no mês (já dentro do resultado_antes_ir)',
      pc_tributada: 'as vendas do mês pela situação tributária do PIS/Cofins (o CST do item da nota): pc_tributada (CST 01 a 03), pc_monofasica (04), pc_st (05), pc_aliquota_zero (06), pc_isenta (07), pc_sem_incidencia (08), pc_suspensa (09), pc_outras (49, 99 e o resto) e pc_sem_cst (a venda sem o CST) · a soma das nove é a venda antes das devoluções · só o Presumido e o Real têm o CST: no Simples a venda cai toda em pc_sem_cst (o monofásico do Simples é receita_monofasica) · as nove null = a ponte nova (a versão 5) ainda não leu o mês: NÃO é "a nota sem CST" (isso é pc_sem_cst preenchido)',
      base_pis_cofins: 'da apuração do PIS/Cofins que o Domínio fez no mês (só o Presumido e o Real): a base, pis_apurado e cofins_apurada (o débito), creditos_pis_cofins (o crédito do não cumulativo) e pis_cofins_a_recolher · null = o Domínio não apurou',
      venda_producao: 'as vendas do mês pelo CFOP: venda_producao (o que a empresa fabricou), venda_revenda, venda_combustivel, industrializacao_encomenda, transporte (com transporte_357 dentro), energia_comunicacao e outras_saidas · pra onde foram: saidas_no_estado, saidas_outro_estado, saidas_exterior',
      icms_saidas: 'o ICMS destacado nas notas de saída do mês (base_icms_saidas é a base; icms_st_saidas, o ICMS-ST; ipi_saidas, o IPI)', icms_compras: 'o ICMS destacado nas notas de compra do mês (base_icms_compras é a base; ipi_compras, o IPI; icms_despesas, o das outras entradas com crédito)',
      iss_devido: 'o ISS dos serviços prestados no mês (base_iss é a base; iss_retido, o retido pelo tomador) · quase não vem preenchido na nota do Domínio', serv_anexo_iv: 'os serviços do mês em acumulador do Anexo IV do Simples',
      receita_irpj_8: 'a receita do mês pela presunção do IRPJ no acumulador do Domínio: receita_irpj_1_6 (1,6%), receita_irpj_8 (8%), receita_irpj_16 (16%), receita_irpj_32 (32%) e receita_irpj_outros (sem a presunção no acumulador: a venda do Simples cai aqui) · a da CSLL: receita_csll_12, receita_csll_32 e receita_csll_outros',
      base_irpj: 'da apuração do IRPJ e da CSLL do Presumido que o Domínio fez (da pessoa jurídica: a linha da matriz já traz as filiais — não some as linhas da mesma raiz de CNPJ): base_irpj, irpj_apurado (sem o adicional), base_csll, csll_apurada e demais_receitas · apuracao_trimestral true = a linha é do trimestre que fecha no mês · null = o Domínio não apurou' } },
  // o andamento das contabilidades (a versão 3 da ponte, 05/11/2026): a foto do dia e o zeramento de cada ano
  dominio_andamento: { rotulo: 'até onde cada contabilidade está lançada no Domínio', pk: 'codigo',
    desc: 'A foto do dia do Domínio, por empresa (a ponte lê todo dia): até onde o banco, o extrato importado e o caixa estão lançados e a data do fechamento dos parâmetros da contabilidade. Em 05/11/2026, de 110 empresas com contabilidade no Domínio, 70 não tinham movimento de banco nos 12 meses (50 nunca tiveram): nelas, a contabilidade é a integração das notas e da folha. Quem diz que um mês está feito é o controle das contabilidades (contabil_meses), não esta tabela.',
    cols: ['codigo', 'cliente_id', 'banco_contas', 'banco_ate', 'banco_ultimo', 'banco_ultimo_geral', 'caixa_ate', 'caixa_contador_ate', 'extrato_contas', 'extrato_ate', 'extrato_pendentes', 'conciliadas', 'conciliado_ate', 'fechamento_em', 'dados_ate', 'atualizado_em'],
    padrao: ['cliente_id', 'banco_contas', 'banco_ate', 'banco_ultimo', 'caixa_contador_ate', 'extrato_ate', 'extrato_pendentes', 'fechamento_em', 'dados_ate'],
    notas: { banco_contas: 'quantas contas de banco tiveram lançamento nos últimos 12 meses (0 = banco parado há mais de um ano ou nunca teve)', banco_ate: 'o último lançamento da conta de banco mais atrasada',
      banco_ultimo: 'o último lançamento da conta de banco mais adiantada (antes de um mês = o banco daquele mês não foi lançado)', banco_ultimo_geral: 'o último lançamento em conta de banco de todo o tempo · null = nunca teve banco',
      caixa_ate: 'o último lançamento no caixa, de qualquer origem (a integração das notas à vista entra sozinha)', caixa_contador_ate: 'o último lançamento no caixa que não veio de integração (o trabalho do contador)',
      extrato_ate: 'o último dia do extrato bancário importado (a conta mais atrasada)', extrato_pendentes: 'as linhas do extrato importado ainda sem lançamento',
      fechamento_em: 'a data do fechamento nos parâmetros da contabilidade do Domínio (a confirmar com a Adaini se é o "fechado até" dela)', dados_ate: 'o dia da leitura' } },
  dominio_encerramento: { rotulo: 'o zeramento de cada ano no Domínio', pk: 'codigo,ano',
    desc: 'O encerramento do exercício (o zeramento) de cada empresa nos dois anos antes do de hoje, como o Domínio mostra: o dia do último zeramento do ano, quantos (4 = trimestral), quando entrou no Domínio, e quantos lançamentos do ano entraram depois do zeramento do período deles (o resultado pode estar diferente do que o zeramento levou ao patrimônio líquido). zerado_em null com lançamentos no ano = o ano não foi encerrado.',
    cols: ['codigo', 'cliente_id', 'ano', 'zerado_em', 'zeramentos', 'zerado_incluido_em', 'lancados_depois', 'lancamentos_do_ano', 'atualizado_em'],
    padrao: ['cliente_id', 'ano', 'zerado_em', 'zeramentos', 'zerado_incluido_em', 'lancados_depois', 'lancamentos_do_ano'],
    notas: { zerado_em: 'o último dia com zeramento no ano · null = sem zeramento', lancados_depois: 'lançamentos do ano que entraram depois do zeramento do período (null sem zeramento)' } },
  dominio_rodadas: { rotulo: 'as leituras do Domínio',
    desc: 'Cada leitura do Domínio que a ponte do PC do escritório mandou (a tarefa diária das 7h): quando, o dia dos dados, quantas empresas, quantas ligadas ao cadastro, quantas linhas de mês e o que faltou. Sem leitura há dias = o PC do escritório ficou desligado ou a ponte parou (o vigia avisa em 4 dias).',
    cols: ['id', 'inicio', 'fim', 'dados_ate', 'maquina', 'ponte', 'empresas', 'ligadas', 'linhas', 'faltou', 'recebida_em'],
    padrao: ['recebida_em', 'dados_ate', 'empresas', 'ligadas', 'linhas', 'faltou'],
    notas: { dados_ate: 'o dia dos dados (a ponte lê o Domínio ao vivo)', faltou: 'lista [{bloco, motivo}] · bloco: folha | fiscal | contabil | faturamento | compras | folha_valores (a versão 2, 05/11/2026) | origens | cruzamentos | saldos | andamento | encerramento (a versão 3) | jornadas (a 4) | saidas_cfop | entradas_icms | servicos_iss | piscofins | presumido | resultado (a 5, 11/11/2026) — o que não deu pra ler nesta leitura (o que já estava gravado fica)' } },
  // o controle das contabilidades (Contábil › Controle das contabilidades, 04/11/2026, a planilha da Adaini no sistema)
  // os prazos do DP pela ponte (10/12/2026, a versão 6): a foto do dia, por empresa — só quantos, nunca quem. O bloco dos
  // afastamentos só o DP e os sócios leem (a regra é do banco), e as colunas dele ficam fora daqui
  dominio_dp_prazos: { rotulo: 'os prazos do DP pelo Domínio', pk: 'codigo,bloco',
    desc: 'A foto do dia dos prazos do DP de cada empresa, que a ponte lê no Domínio: as férias que vencem (pelo limite pra começar a gozar) e as vencidas, a experiência que termina nos próximos 10 dias ou que já venceu e o eSocial recusado ou sem volta. Só quantos, nunca quem (os nomes ficam no Domínio). Uma linha por empresa e bloco; o vigia avisa a Vitória (as regras dp_ do vigia_achados).',
    cols: ['codigo', 'bloco', 'cliente_id', 'ferias_vencem_60', 'ferias_vencem_30', 'ferias_vencidas', 'ferias_marcadas_60', 'ferias_proximo_limite',
      'experiencia_10_dias', 'experiencia_prorrogavel', 'experiencia_vencida', 'experiencia_ativos', 'experiencia_proximo_fim',
      'esocial_recusados', 'esocial_pendentes', 'esocial_aceitos', 'esocial_ultimo_aceito', 'dados_ate'],
    padrao: ['cliente_id', 'bloco', 'ferias_vencem_30', 'ferias_vencidas', 'experiencia_10_dias', 'experiencia_vencida', 'esocial_recusados', 'dados_ate'],
    notas: { bloco: 'ferias | experiencia | esocial (o de afastamentos, só o DP e os sócios veem)',
      ferias_vencem_60: 'quantas férias vencem nos próximos 60 dias (o limite pra começar a gozar) · ferias_vencem_30: nos 30', ferias_vencidas: 'quantas passaram do limite (saem em dobro, CLT art. 137)',
      ferias_marcadas_60: 'das que vencem em 60 dias, quantas já estão marcadas no Domínio', ferias_proximo_limite: 'o limite mais cedo',
      experiencia_10_dias: 'quantos contratos de experiência terminam nos próximos 10 dias', experiencia_prorrogavel: 'desses, quantos ainda dá pra prorrogar (até 90 dias no total)',
      experiencia_vencida: 'quantos terminaram nos últimos 30 dias sem rescisão e seguem marcados como experiência', experiencia_proximo_fim: 'o fim mais cedo',
      esocial_recusados: 'eventos do eSocial recusados (a volta sem validar)', esocial_pendentes: 'gerados há mais de 2 dias sem a volta', dados_ate: 'o dia da foto' } },
  dominio_jornadas: { rotulo: 'a jornada dos funcionários pelo Domínio',
    desc: 'A jornada dos funcionários de cada empresa, a foto do dia que a ponte lê no Domínio: uma linha por grupo de funcionários com a mesma jornada, com quantos são, os dias e as horas. Nunca quem: o nome e o horário de entrada e de saída de cada um ficam no Domínio. Quem segue acima das 42 horas da lei desde 16/12/2026: horas_semana > 42, somando empregados (por empresa, agrupar por cliente_id). O que falta em cada empresa, o S-2206 e o passo a passo no Domínio: a tela Escala 6x1 (dp-jornada.html).',
    cols: ['id', 'codigo', 'cliente_id', 'jornada', 'semana', 'horas_semana', 'horas_mes', 'min_semana', 'min_maior_dia', 'tipo_escala', 'controle', 'unidade', 'categoria', 'empregados', 'afastados', 'dados_ate'],
    padrao: ['cliente_id', 'empregados', 'semana', 'horas_semana', 'min_maior_dia', 'unidade', 'dados_ate'],
    notas: { empregados: 'quantos funcionários do grupo (some esta coluna: a contagem de linhas é de grupos, não de pessoas)', semana: '7 letras, de segunda a domingo: T trabalha, C compensado, F folga', horas_semana: 'as horas do contrato por semana',
      horas_mes: '220 com 44 por semana, 210 com 42', min_semana: 'os minutos do horário na semana', min_maior_dia: 'os minutos do dia mais longo', unidade: '1 = salário por hora, 5 = por mês', tipo_escala: '1 = marcada 12x36, 2 = 24x72',
      controle: '2, 3 e 6 = fora do controle de jornada (CLT, art. 62)', dados_ate: 'o dia da foto' } },
  contabil_empresas: { rotulo: 'o controle das contabilidades', pk: 'cliente_id',
    desc: 'As empresas do controle das contabilidades (tela Controle das contabilidades, no Contábil; quem cuida é a Adaini): desde e até quando o escritório faz a contabilidade de cada uma, se faz (faz = false: não fazemos, com o motivo) e a observação. Não é rotina mensal (não nasce tarefa): a Adaini marca os meses quando faz, muitas vezes vários de uma vez. Empresa sem linha aqui = fora do controle.',
    cols: ['cliente_id', 'faz', 'motivo', 'inicio', 'fim', 'responsavel', 'observacao', 'atualizado_em', 'atualizado_por'],
    padrao: ['cliente_id', 'faz', 'inicio', 'fim', 'responsavel', 'observacao'],
    notas: { inicio: 'AAAA-MM, o primeiro mês do controle (antes dele, fora do controle)', fim: 'AAAA-MM, o último mês (a saída ou a baixa) · vazio = sem fim',
      faz: 'false = o escritório não faz a contabilidade desta empresa (o motivo diz por quê)' } },
  contabil_meses: { rotulo: 'os meses das contabilidades', pk: 'cliente_id,competencia',
    desc: 'Cada mês da contabilidade das empresas do controle: feita (feita_em = o dia em que foi feita), em andamento (digitada, falta fechar) ou sem movimento. O mês SEM LINHA, entre o início e o fim do controle (contabil_empresas), está A FAZER. "Feita até" = o último mês da sequência fechada (feita ou sem movimento) desde o início; o último mês que dá pra fechar é o mês passado. De uma empresa, ver_empresa já diz o feita até e o que falta.',
    cols: ['cliente_id', 'competencia', 'situacao', 'feita_em', 'por', 'em'],
    padrao: ['cliente_id', 'competencia', 'situacao', 'feita_em'],
    notas: { competencia: 'AAAA-MM', situacao: 'feita | andamento (digitada, falta fechar) | sem_movimento', feita_em: 'o dia em que foi feita (ou, em andamento, digitada)',
      por: 'quem marcou (e-mail) · planilha = veio da planilha de controle da Adaini (04/11/2026)' } },
  contabil_pendencias: { rotulo: 'as pendências das contabilidades',
    desc: 'O que falta pra fechar a contabilidade das empresas (o controle das contabilidades): o quê, de quem se espera, desde quando e de qual mês. Aberta = resolvida_em vazio.',
    cols: ['id', 'cliente_id', 'competencia', 'texto', 'aguardando', 'desde', 'resolvida_em', 'resolvida_por', 'criado_por', 'criado_em'],
    padrao: ['cliente_id', 'texto', 'aguardando', 'desde', 'competencia', 'resolvida_em'],
    notas: { aguardando: 'cliente | diego | samuel | escritorio (de quem se espera)', resolvida_em: 'vazio = aberta', competencia: 'AAAA-MM, o mês que ela segura · vazio = a contabilidade toda',
      criado_por: 'quem anotou (e-mail) · planilha = tirada das observações da planilha de controle' } },
  admissoes: { rotulo: 'as admissões', desc: 'Admissões de funcionários que as empresas mandam pelo link (tela Admissões). As respostas do formulário não são lidas.',
    cols: ['id', 'cliente_id', 'empresa_nome', 'contato_nome', 'origem', 'funcionario_nome', 'data_inicio', 'responsavel', 'status', 'documentos', 'drive_pasta_url', 'observacoes',
      'respondida_em', 'registrada_em', 'registrada_por', 'criado_em', 'atualizado_em'],
    padrao: ['cliente_id', 'empresa_nome', 'funcionario_nome', 'data_inicio', 'status', 'responsavel', 'criado_em'],
    notas: { status: 'respondida (= recebida, a registrar) | em_registro | registrada | cancelada', cliente_id: 'vazio = não vinculada a um cadastro', documentos: 'lista dos documentos e se chegaram' } },
  rescisoes: { rotulo: 'as rescisões', desc: 'Rescisões que as empresas mandam pelo link (tela Rescisões), com as datas calculadas.',
    cols: ['id', 'cliente_id', 'empresa_nome', 'contato_nome', 'origem', 'funcionario_nome', 'tipo', 'aviso', 'desconta_aviso', 'data_base', 'inicio_aviso', 'ultimo_dia', 'data_acerto',
      'data_admissao', 'prazo_experiencia', 'iniciativa', 'responsavel', 'status', 'observacoes', 'concluida_em', 'concluida_por', 'criado_em'],
    padrao: ['cliente_id', 'empresa_nome', 'funcionario_nome', 'tipo', 'ultimo_dia', 'data_acerto', 'status', 'responsavel'],
    notas: { tipo: 'pedido (de demissão) | dispensa (pela empresa) | experiencia', aviso: 'trabalhado | indenizado | imediato', data_acerto: 'pagamento até (já em dia útil)',
      status: 'recebida (a calcular) | em_andamento | concluida | cancelada', iniciativa: 'empresa | empregado (na experiência)' } },
  convencoes: { rotulo: 'as convenções coletivas', desc: 'Convenções coletivas cadastradas (tela Convenções).',
    cols: ['id', 'categoria', 'sindicato_laboral', 'sindicato_patronal', 'numero_registro_mte', 'abrangencia', 'vigencia_inicio', 'vigencia_fim', 'data_base', 'reajuste_percentual', 'beneficios', 'observacoes'],
    padrao: ['id', 'categoria', 'abrangencia', 'vigencia_inicio', 'vigencia_fim', 'reajuste_percentual'] },
  convencao_pisos: { rotulo: 'os pisos das convenções', desc: 'Piso salarial por função em cada convenção.', cols: ['id', 'convencao_id', 'funcao', 'piso_salarial', 'jornada', 'observacoes'],
    padrao: ['convencao_id', 'funcao', 'piso_salarial', 'jornada'] },
  documentos_dp: { rotulo: 'os pareceres do DP', desc: 'Pareceres e informativos do DP (tela Pareceres).', cols: ['id', 'tipo', 'titulo', 'cliente', 'assunto', 'contexto', 'conteudo', 'created_by', 'created_at'],
    padrao: ['id', 'tipo', 'titulo', 'cliente', 'assunto', 'created_at'] },
  irpf_declaracoes: { rotulo: 'as declarações de IRPF', desc: 'Declarações de IRPF por ano (pelo nome da pessoa, sem cadastro).',
    cols: ['id', 'ano', 'nome', 'canal', 'data_contato', 'situacao', 'data_entrega', 'valor', 'cobranca', 'obs', 'ca_pessoa_nome', 'ca_situacao', 'ca_total', 'ca_vencimento', 'ca_pago_em'],
    padrao: ['ano', 'nome', 'situacao', 'data_entrega', 'valor', 'cobranca', 'ca_situacao'],
    notas: { situacao: 'a_contatar | em_andamento | entregue | ja_fez | nao_declara | desvinculado',
      cobranca: 'a_cobrar (sem a venda no Conta Azul) | lancado_ca (a venda está lá, em aberto) | pago | isento | nao_cobrar. Com a venda ligada, o lancado_ca e o pago vêm sozinhos do Conta Azul, de hora em hora',
      ca_pessoa_nome: 'quem paga lá (pode ser outra pessoa: o casal, a empresa)', ca_situacao: 'a venda no Conta Azul: aberto | pago | perdida | vazio = nenhuma ligada', ca_total: 'o valor da venda lá (R$; a mesma venda pode pagar mais de uma declaração)',
      ca_vencimento: 'quando vence lá', ca_pago_em: 'o dia do pagamento lá' } },
  precificacoes: { rotulo: 'as propostas de honorários', desc: 'Precificações e propostas (tela Precificação).',
    cols: ['id', 'cliente_nome', 'contato', 'cliente_id', 'origem', 'status', 'honorario', 'taxa_unica', 'observacao', 'criado_por', 'criado_em', 'atualizado_em'],
    padrao: ['cliente_nome', 'status', 'honorario', 'taxa_unica', 'criado_em'], notas: { status: 'recebida | calculada | apresentada | fechada | descartada', honorario: 'mensal (R$)' } },
  precificacao_obrigacoes: { rotulo: 'o catálogo de obrigações da precificação', desc: 'Obrigações por regime com a multa por atraso.',
    cols: ['id', 'nome', 'descricao', 'periodicidade', 'regimes', 'multa_tipo', 'multa_valor', 'multa_max', 'multa_obs', 'ativo'], padrao: ['nome', 'periodicidade', 'regimes', 'multa_tipo', 'multa_valor'] },
  transicoes: { rotulo: 'as transições de cliente', desc: 'Entrada de cliente novo, CNPJ novo, MEI virando ME ou saída de cliente (tela Transição; as tarefas do kit têm transicao_id).',
    cols: ['id', 'titulo', 'tipo', 'padrinho', 'inicio', 'previsao_fim', 'tera_funcionarios', 'contato', 'observacao', 'status', 'concluida_em', 'criado_em'],
    padrao: ['id', 'titulo', 'tipo', 'padrinho', 'inicio', 'previsao_fim', 'status'], notas: { tipo: 'entrada | saida | cnpj_novo | mei_me (o MEI virando ME, que chega como a entrada)', status: 'em_andamento | concluida',
      previsao_fim: 'na entrada, no CNPJ novo e no MEI virando ME, o fim dos 90 dias · na saída, o fim do aviso (30 dias)' } },
  transicao_empresas: { rotulo: 'as empresas das transições', pk: 'transicao_id,cliente_id', desc: 'Empresas de cada transição.', cols: ['transicao_id', 'cliente_id'], padrao: ['transicao_id', 'cliente_id'] },
  reunioes: { rotulo: 'as reuniões', desc: 'Reuniões com clientes (tela Reuniões).', cols: ['id', 'cliente_id', 'data_reuniao', 'hora', 'titulo', 'status', 'participante', 'observacoes', 'introducao'],
    padrao: ['id', 'cliente_id', 'data_reuniao', 'hora', 'titulo', 'status'], notas: { status: 'em_preparacao | agendada | realizada' } },
  reuniao_pautas: { rotulo: 'as pautas das reuniões', desc: 'Pautas por setor e o que foi discutido (ata).',
    cols: ['reuniao_id', 'setor', 'titulo', 'descricao', 'discussao', 'ordem', 'minutos', 'imprescindivel', 'apresentadores'], padrao: ['reuniao_id', 'setor', 'titulo', 'discussao'] },
  // as consultorias contábeis (25/11/2026, Comercial › Consultorias): o que é de agenda, sem a pauta nem as anotações
  consultorias: { rotulo: 'as consultorias', desc: 'As consultorias contábeis (tela Consultorias, no Comercial): com qual empresa, quem monta as sessões e quantos dias antes da sessão a tarefa de montar nasce.',
    cols: ['id', 'cliente_id', 'nome', 'responsavel', 'antecedencia_dias', 'hora_inicio', 'hora_fim', 'situacao', 'observacao'],
    padrao: ['id', 'cliente_id', 'nome', 'responsavel', 'situacao'], notas: { situacao: 'ativa | encerrada', hora_inicio: 'o horário de sempre das sessões' } },
  consultoria_sessoes: { rotulo: 'as sessões das consultorias', desc: 'As sessões de cada consultoria: o dia, o horário (vazio = o da consultoria) e a situação; a tarefa de montar a sessão nasce na agenda de quem monta (tarefa_id).',
    cols: ['id', 'consultoria_id', 'data', 'hora_inicio', 'hora_fim', 'situacao', 'tarefa_id'],
    padrao: ['consultoria_id', 'data', 'hora_inicio', 'situacao'], notas: { situacao: 'prevista | realizada | cancelada' } },
  regularizacoes: { rotulo: 'as regularizações', desc: 'Regularização de débitos (tela Regularizações).',
    cols: ['id', 'cliente_id', 'campanha', 'data_base', 'prazo_final', 'status', 'total_debitos', 'entrada_prevista', 'obs_geral', 'contexto', 'proximos_passos'],
    padrao: ['id', 'cliente_id', 'campanha', 'status', 'total_debitos', 'prazo_final'], notas: { status: 'apresentado | parcelado | regularizado | sem_acordo' } },
  regularizacao_debitos: { rotulo: 'os débitos das regularizações', desc: 'Débitos de cada regularização.',
    cols: ['regularizacao_id', 'orgao', 'descricao', 'valor', 'condicao', 'situacao', 'status', 'obs'], padrao: ['regularizacao_id', 'orgao', 'descricao', 'valor', 'situacao'] },
  regularizacao_servicos: { rotulo: 'os serviços das regularizações', desc: 'Serviços propostos em cada regularização.',
    cols: ['regularizacao_id', 'descricao', 'valor', 'condicao', 'alternativo'], padrao: ['regularizacao_id', 'descricao', 'valor'] },
  rt_casos: { rotulo: 'os casos da Reforma', desc: 'Casos da campanha da Reforma (só o resumo; os detalhes e a simulação: perguntar_reforma).',
    cols: ['id', 'cliente_id', 'cnae_base', 'segmento', 'triagem', 'score', 'perfil_validado', 'decisao', 'status', 'fundamento', 'comunicado_em', 'ciencia_cliente', 'prazo_opcao',
      'sim_custo_dentro', 'sim_custo_fora', 'obs', 'atualizado_em'],
    padrao: ['cliente_id', 'triagem', 'decisao', 'status', 'comunicado_em'],
    notas: { decisao: 'pendente | por_dentro | por_fora', status: 'triado | validado | simulado | decidido | comunicado | opcao_registrada' } },
  // o comparativo tributário (01/11/2026): o estudo que a tela grava sozinha; aqui só o resumo — os números, a conta, o
  // porquê e o "e se" vêm da ferramenta comparativo
  comparativos: { rotulo: 'os estudos do comparativo tributário',
    desc: 'Os estudos da tela Comparativo tributário (Presumido × Real, ou com o Simples: os últimos 12 meses e 2027 e 2028), um por empresa; a de fora do cadastro, pelo nome. Aqui só o resumo do resultado: os números, o porquê, o que falta e o "e se", pela ferramenta comparativo.',
    cols: ['id', 'cliente_id', 'nome', 'resultado', 'criado_por', 'criado_em', 'atualizado_por', 'atualizado_em'],
    padrao: ['cliente_id', 'nome', 'resultado', 'atualizado_por', 'atualizado_em'],
    notas: { cliente_id: 'vazio = empresa sem cadastro (o nome dela em nome)', nome: 'só no estudo de empresa sem cadastro',
      resultado: '{ anoDecisao, melhor (simples | presumido | real: o mais barato no ano da decisão), diferenca (R$ no ano, pro segundo mais barato), regimes (os do comparativo do estudo: sem "simples", é só Presumido × Real; o estudo de antes de 11/11/2026 não diz, e são os três), totais: { base (os últimos 12 meses), "2027", "2028": { simples, presumido, real } } } — R$ de tributos no ano; vazio = fora do Simples (ou fora do comparativo). Com semSimples (o ano), a empresa foi excluída do Simples: o estudo diz como ficam os impostos, e melhor é só o regime que sobra',
      atualizado_por: 'e-mail de quem mexeu por último', criado_por: 'e-mail de quem começou o estudo' } },
  nf_documentos: { rotulo: 'as notas fiscais', desc: 'As notas fiscais de cada empresa: as importadas dos XMLs e as que as pontes trazem (as de entrada da Conferência SEDIF/DeSTDA, pela Domínio, e as NFS-e tomadas e prestadas, pelo Ambiente Nacional da NFS-e, desde 08/12/2026). Não é a escrita fiscal inteira da empresa: é o que entrou no sistema.',
    cols: ['id', 'cliente_id', 'modelo', 'numero', 'data_emissao', 'data_entrada', 'data_competencia', 'tipo', 'natureza_operacao', 'emit_nome', 'emit_doc', 'dest_nome', 'dest_doc', 'dest_tipo',
      'valor_total', 'cfop_principal', 'status', 'iss_retido', 'iss_retido_por', 'ret_irrf', 'ret_inss', 'ret_pcc', 'ret_total'],
    padrao: ['cliente_id', 'modelo', 'data_emissao', 'tipo', 'emit_nome', 'dest_nome', 'valor_total'],
    notas: { modelo: '55 NF-e · 65 NFC-e · nfse (NFS-e)', tipo: 'entrada (compra; na NFS-e, a tomada) | saida (venda; na NFS-e, a prestada)', status: 'autorizada | cancelada | denegada (a cancelada não conta)',
      data_entrada: 'o dia em que a nota entrou na empresa (o da Domínio, pela ponte, ou marcado na Conferência SEDIF/DeSTDA) · vazio = vale a emissão',
      data_competencia: 'na NFS-e, o mês do serviço (a competência) · vazio = vale a emissão', dest_tipo: 'na NFS-e prestada, o tomador: PJ | PF | EX (do exterior)',
      iss_retido_por: '1 não retido · 2 o tomador · 3 o intermediário', ret_pcc: 'o PIS, a Cofins e a CSLL retidos, somados', ret_total: 'o total retido na NFS-e' } },
  // a leitura das NFS-e pela ponte (08/12/2026): o Ambiente Nacional, empresa por empresa
  nfse_empresas: { rotulo: 'a leitura das NFS-e de cada empresa', pk: 'cliente_id',
    desc: 'Se a ponte conseguiu ler, no Ambiente Nacional da NFS-e, as notas de serviço de cada empresa (as tomadas e as prestadas, em nf_documentos com modelo nfse): as empresas de hoje da carteira do Simples, do Presumido e do Real (o MEI fica de fora). Sem linha = a ponte ainda não leu a empresa.',
    cols: ['cliente_id', 'situacao', 'via', 'erro', 'consultado_em', 'lido_em'],
    padrao: ['cliente_id', 'situacao', 'via', 'lido_em'],
    notas: { situacao: 'ok | sem_procuracao (sem a procuração da NFS-e: o Ambiente Nacional recusou o escritório e o procurador) | erro', via: 'escritorio (o certificado do escritório) | procurador (o do Diego)',
      lido_em: 'a última leitura que deu certo (fica quando a seguinte falha)' } },
  dre_simples: { rotulo: 'os DREs', desc: 'DRE dos clientes (tela DRE do cliente).', cols: ['id', 'cliente_id', 'periodo', 'valores', 'observacao', 'insights', 'criado_em'],
    padrao: ['cliente_id', 'periodo', 'criado_em'] },
  fiscal_analises: { rotulo: 'as análises fiscais', desc: 'Análises fiscais por empresa.',
    cols: ['id', 'cliente_id', 'analise', 'confianca_geral', 'requer_revisao', 'revisado', 'revisado_por', 'revisado_em', 'observacoes_revisao', 'created_at'],
    padrao: ['cliente_id', 'confianca_geral', 'requer_revisao', 'revisado', 'created_at'] },
  fr_empresas: { rotulo: 'as empresas do Fator R', desc: 'Empresas acompanhadas no Fator R.', cols: ['id', 'cliente_id', 'nome', 'documento', 'inicio_atividade', 'ativo', 'observacoes'],
    padrao: ['id', 'cliente_id', 'nome', 'ativo'] },
  fr_lancamentos: { rotulo: 'os lançamentos do Fator R', desc: 'Receita e folha por mês (Fator R).',
    cols: ['id', 'empresa_id', 'competencia', 'receita', 'folha_salarios', 'prolabore', 'inss_patronal', 'fgts', 'folha_outros', 'obs'], padrao: ['empresa_id', 'competencia', 'receita', 'folha_salarios', 'prolabore'] },
  cnpj_regime: { rotulo: 'as consultas de regime por CNPJ', pk: 'cnpj', desc: 'Situação no Simples/MEI consultada por CNPJ.', cols: ['cnpj', 'razao', 'simples', 'mei', 'situacao', 'fonte', 'consultado_em'],
    padrao: ['cnpj', 'razao', 'simples', 'mei', 'situacao', 'consultado_em'] },
  sugestoes: { rotulo: 'as sugestões de melhoria', desc: 'Sugestões de melhoria dos setores.',
    cols: ['id', 'setor', 'titulo', 'autor', 'melhoria', 'como_atual', 'como_melhorar', 'cenario_ideal', 'status', 'created_at', 'concluida_em'], padrao: ['setor', 'titulo', 'autor', 'status', 'created_at'] },
  mei_planos: { rotulo: 'os planos de MEI', desc: 'Planos de MEI da precificação.', cols: ['id', 'nome', 'slogan', 'valor_mensal', 'ativo'], padrao: ['nome', 'valor_mensal', 'ativo'] },
  // o vigia do sistema (15/10/2026): o banco roda as regras de hora em hora e guarda aqui o que achou. O
  // achado de "cliente sem cobrança" usa o Conta Azul: só os sócios leem (a regra é do banco; sem login — a avaliação —,
  // o filtro fixo tira)
  vigia_achados: { rotulo: 'o que o vigia achou', fixoNaoSocio: 'so_socios=eq.false',
    notaNaoSocio: 'Pra quem não é sócio, os achados só dos sócios (o cliente da carteira sem cobrança e o cliente sem a mensalidade no Conta Azul, que usam o financeiro do escritório) não entram nesta leitura: desses, não diga que não há nenhum — diga que só os sócios veem.',
    desc: 'O vigia do sistema: regras que rodam de hora em hora e acham o que ficou pra trás ou desencontrado (admissão sem registro, rescisão com pagamento chegando, alvará vencido, certificado digital do cliente vencendo sem aviso, os boletos do mês sem enviar (um aviso por mês), cliente da carteira sem cobrança ou sem obrigação fiscal, o cliente com cobrança e sem a mensalidade (o contrato) no Conta Azul, o cliente novo fora dos boletos do mês já gerado, reajuste aceito na Precificação que não entrou no boleto ou no Conta Azul, obrigação, tarefa ou rotina sem responsável, a obrigação que as outras empresas do mesmo regime têm e esta tem desligada, a obrigação ligada que ficou sem a tarefa do mês, o prazo que uma notícia do feed traz chegando, proposta parada, cadastro desencontrado da carteira e, pela ponte da Receita (Integra Contador), a empresa que não autorizou o escritório, o PGDAS não transmitido depois do prazo, mensagem nova na Caixa Postal do e-CAC, pendência na situação fiscal com o valor em aberto, o caso de regularização dado por parcelado ou regularizado que a Receita ainda mostra em aberto e a empresa que o relatório mostra saindo do Simples e, nos Relatórios Vivos, só pros sócios, a categoria com o mês muito acima do normal, a categoria fora do DRE, o lançamento em dobro, o espelho do Conta Azul parado, os pagamentos não lidos e as datas estranhas e, pela ponte do Domínio, a empresa com funcionários no Domínio sem as tarefas de folha do DP, as notas de saída, a contabilidade e o pró-labore que pararam no Domínio, o faturamento do Domínio que não bate com o PGDAS declarado e a ponte parada e as perguntas do sistema esperando a resposta de alguém da equipe...). Cada achado diz quem cuida e a tela onde se resolve. Arrumou na tela, ele some sozinho na rodada seguinte (resolvido); ignorado = alguém marcou que não é problema. O que precisa de atenção agora: situacao = aberto.',
    cols: ['id', 'regra', 'titulo', 'detalhe', 'setor', 'responsavel', 'gravidade', 'cliente_id', 'link', 'prazo', 'situacao', 'primeiro_visto', 'ultimo_visto', 'resolvido_em', 'ignorado_em', 'ignorado_por', 'motivo_ignorado'],
    padrao: ['regra', 'titulo', 'detalhe', 'responsavel', 'gravidade', 'situacao', 'primeiro_visto'],
    notas: { situacao: 'aberto (a conferir) | resolvido | ignorado', gravidade: 'alta (urgente) | media | baixa', responsavel: 'quem cuida; "Ambos" = Samuel e Diego',
      link: 'a tela onde se resolve', primeiro_visto: 'quando o vigia achou', ignorado_por: 'e-mail de quem ignorou',
      regra: 'admissao_nao_registrada | admissao_sem_vinculo | rescisao_pagamento | rescisao_sem_vinculo | alvara_vencendo | certificado_vencendo | cliente_sem_cobranca | cliente_sem_contrato | cliente_sem_boleto | boletos_nao_gerados | boleto_parado | cobranca_ex_cliente | faturavel_parado | reajuste_nao_aplicado | cadastro_desencontrado | carteira_sem_cadastro | proposta_parada | transicao_atrasada | cliente_sem_obrigacao | obrigacao_sem_responsavel | obrigacao_ex_cliente | obrigacao_desligada | obrigacao_sem_tarefa | reforma_prazo | reforma_cancelamento | noticia_prazo | tarefa_responsavel | tarefa_repetida | tarefa_ex_cliente | recorrente_ex_cliente | rotina_sem_responsavel | receita_sem_autorizacao | receita_autorizacao_vencendo | receita_pgdas_atrasado | receita_mensagem | receita_pendencia | receita_pendencia_dp | receita_das_nao_pago | receita_caso_aberto | receita_simples_fim | ponte_parada | relatorio_salto | relatorio_dre_sem_grupo | relatorio_duplicado | relatorio_sync_parado | relatorio_pagamentos_nao_lidos | relatorio_data_estranha | dominio_folha_sem_tarefa | dominio_notas_paradas | dominio_contabil_parada | dominio_prolabore_parado | dominio_pgdas_diferente | ponte_dominio_parada | fator_r_anexo_diferente | fator_r_troca_anexo | dp_ferias_vencem | dp_ferias_vencidas | dp_experiencia_termina | dp_experiencia_vencida | dp_afastamento | dp_esocial_recusado | dp_esocial_pendente | pergunta_aberta' } },
  // as perguntas pra equipe (02/11/2026): o que é da área de alguém, o Samuel não decide — o sistema pergunta direto pra
  // pessoa, e a resposta vale — respondidas no cartão do vigia de quem recebe. Nunca "o gerente": a gerente do escritório é a Thalia
  perguntas_equipe: { rotulo: 'as perguntas do sistema pra equipe',
    desc: 'As perguntas que o sistema fez a alguém da equipe sobre o trabalho dela (o que é da área dela, ela decide) — aparecem no cartão do vigia de quem responde, com as opções e o texto livre. Cada um lê as suas; os sócios leem todas. O recado da manhã no chat e o resumo do fim do dia pro Samuel dizem as que esperam resposta. Não chame isso de gerente: a gerente do escritório é a Thalia.',
    cols: ['id', 'para', 'assunto', 'pergunta', 'opcoes', 'situacao', 'resposta', 'resposta_texto', 'respondida_em', 'respondida_por', 'setor', 'criada_em'],
    padrao: ['para', 'assunto', 'situacao', 'resposta', 'resposta_texto', 'respondida_em', 'criada_em'],
    notas: { para: 'o e-mail de quem responde', situacao: 'aberta (esperando a resposta) | respondida | cancelada', resposta: 'a opção escolhida', resposta_texto: 'o que a pessoa escreveu' } },
  // o feed de notícias (20/10/2026): de hora em hora a função noticias lê as fontes e a IA diz se interessa, a importância,
  // os setores, o resumo, por que importa, o que fazer e quais clientes da carteira a notícia alcança (pelo cadastro)
  noticias: { rotulo: 'as notícias do feed', arrays: ['setores', 'clientes'], empresas: 'clientes', fonte: true,
    desc: 'O feed de notícias (tela Notícias e a aba Notícias do balão): de hora em hora o sistema lê as fontes (Receita Federal, PGFN, Fazenda, MTE e eSocial, Receita Estadual e Sefaz RS, JucisRS, STF, imprensa contábil, CFC e CRCRS) e a IA lê cada notícia: se interessa ao escritório, a importância, os setores, o resumo, por que importa, o que fazer, o prazo (quando a notícia traz um) e quais clientes da carteira ela alcança. As que valem: situacao = triada. A mesma notícia de outras fontes fica no grupo da principal: grupo vazio = a principal (use pra não contar duas vezes).',
    cols: ['id', 'titulo', 'url', 'fonte_id', 'publicada_em', 'coletada_em', 'triada_em', 'situacao', 'relevancia', 'setores', 'resumo', 'por_que', 'acao', 'prazo', 'prazo_o_que', 'clientes', 'grupo'],
    padrao: ['titulo', 'fonte_id', 'publicada_em', 'relevancia', 'setores', 'resumo', 'acao', 'prazo', 'prazo_o_que', 'clientes'],
    notas: { situacao: 'triada (a IA leu e interessa) | descartada (não interessa ao escritório) | nova | triando | erro', relevancia: 'alta (Importante) | media (Vale saber) | baixa (Pouco efeito)',
      setores: 'lista (dp | fiscal | contabil | societario | irpf): "=" ou "contem" acha quem tem o setor', clientes: 'lista das empresas da carteira que a notícia alcança: "contem" e o id da empresa acha as dela; sai com quantas e os nomes',
      fonte_id: 'sai como o nome da fonte', grupo: 'vazio = a principal; preenchido = a mesma notícia de outra fonte (o id da principal)', url: 'o link da notícia', publicada_em: 'quando a fonte publicou (sem data, vale coletada_em)', acao: 'o que fazer, na leitura da IA',
      prazo: 'a data em que quem a notícia alcança tem de agir, na leitura da IA (vazio = sem prazo); a dez dias ou menos, o vigia avisa o setor', prazo_o_que: 'o que vence nesse prazo' } },
  noticias_fontes: { rotulo: 'as fontes do feed', desc: 'De onde as notícias do feed vêm, e como foi a última coleta de cada uma.',
    cols: ['id', 'nome', 'tipo', 'site', 'ativo', 'ultima_coleta', 'ultimo_ok', 'ultimo_erro', 'itens_ultima'], padrao: ['nome', 'tipo', 'ativo', 'ultima_coleta', 'ultimo_erro'],
    notas: { tipo: 'oficial | tribunal | imprensa | classe', ultimo_erro: 'o erro da última coleta (vazio = foi bem)' } },
  // a revisão do honorário dos clientes da carteira (Precificação › Carteira, 19/10/2026): só os sócios leem (a regra é do
  // banco); as respostas do questionário e o cálculo do motor ficam de fora
  revisoes_honorario: { rotulo: 'as revisões de honorário', socios: true,
    desc: 'A revisão do honorário dos clientes da carteira (Precificação › Carteira): o motor de preço com o que o sistema sabe e as respostas conferidas, o honorário de hoje e o sugerido, a situação (estudo → reajuste proposto → aceito ou mantido) e, no aceito, o valor combinado e o mês em que ele começa. Vale a mais recente de cada empresa. Só os sócios leem.',
    cols: ['id', 'cliente_id', 'status', 'honorario_atual', 'fonte_atual', 'honorario_sugerido', 'honorario_novo', 'vigencia', 'observacao', 'criado_por', 'criado_em', 'atualizado_em', 'aplicado_em', 'aplicado_por'],
    padrao: ['cliente_id', 'status', 'honorario_atual', 'honorario_sugerido', 'honorario_novo', 'vigencia', 'atualizado_em', 'aplicado_em'],
    notas: { status: 'estudo | proposto (reajuste proposto) | aceito | mantido', honorario_atual: 'o de hoje quando revisou (R$/mês)', fonte_atual: 'boletos | conta_azul | informado',
      honorario_sugerido: 'o do motor na revisão (R$/mês)', honorario_novo: 'o combinado (no aceito) ou o proposto (R$/mês)', vigencia: "'AAAA-MM': o mês em que o valor novo começa",
      aplicado_em: 'quando o valor novo entrou no boleto (vazio no aceito = ainda não entrou)', criado_por: 'e-mail de quem revisou' } },
  // o financeiro do escritório (Conta Azul). O "pago" da parcela é o acumulado de todos os pagamentos, no mês do último
  // (29/10/2026: o empréstimo pago em 300 vezes desde 2022 caía inteiro em outubro) — o pago num mês sai de vw_ca_realizado
  ca_parcelas: { rotulo: 'o financeiro do escritório', socios: true,
    desc: 'Contas a receber e a pagar do próprio escritório (Conta Azul), uma linha por parcela. Pra saber quanto foi pago ou recebido num mês, NÃO some o pago daqui pelo mes_pagamento: a parcela paga em várias vezes tem aqui o total pago até hoje, no mês do último pagamento — use vw_ca_realizado. O cliente aqui é o nome da pessoa no Conta Azul (fornecedor_cliente_nome), que nem sempre é o do cadastro: a ligação com a empresa é pelo CNPJ — pra comparar com os boletos, conferir_boletos. Só os sócios leem.',
    cols: ['id', 'natureza', 'descricao', 'data_vencimento', 'data_competencia', 'data_pagamento', 'mes_pagamento', 'status', 'status_traduzido', 'total', 'pago', 'nao_pago', 'fornecedor_cliente_nome', 'categorias'],
    padrao: ['natureza', 'descricao', 'data_vencimento', 'data_pagamento', 'status_traduzido', 'total', 'pago', 'nao_pago', 'fornecedor_cliente_nome'],
    notas: { natureza: 'receita | despesa (minúsculo)', categorias: 'lista das categorias do Conta Azul',
      pago: 'o total pago até hoje, somando todos os pagamentos da parcela (R$)', nao_pago: 'o que falta pagar (R$)',
      mes_pagamento: "o mês do ÚLTIMO pagamento ('AAAA-MM-01')", data_pagamento: 'o dia do último pagamento',
      status: 'ACQUITTED (paga ou recebida) | PARTIAL (em parte) | PENDING (em aberto) | OVERDUE (atrasada) | LOST (perdida)' } },
  ca_baixas: { rotulo: 'os pagamentos das parcelas do financeiro', socios: true,
    desc: 'Cada pagamento (baixa) das parcelas do financeiro do escritório pagas em mais de uma vez (as pagas em parte e as pagas em mais de um mês), com o dia, o valor, a conta e a forma. A parcela paga de uma vez não tem linha aqui. Só os sócios leem.',
    cols: ['id', 'parcela_id', 'natureza', 'data_pagamento', 'valor', 'valor_liquido', 'juros', 'multa', 'desconto', 'taxa', 'conta_financeira', 'metodo_pagamento'],
    padrao: ['parcela_id', 'natureza', 'data_pagamento', 'valor', 'conta_financeira', 'metodo_pagamento'],
    notas: { parcela_id: 'a parcela (o id em ca_parcelas)', natureza: 'receita | despesa (minúsculo)', valor: 'o valor do pagamento (R$, o bruto: o que entra no pago da parcela)',
      valor_liquido: 'o que entrou ou saiu da conta, com juros, multa, desconto e taxa (R$)', conta_financeira: 'a conta do Conta Azul em que o pagamento caiu' } },
  vw_ca_realizado: { rotulo: 'o realizado do financeiro', socios: true, pk: 'id,dia,origem,valor',
    desc: 'O realizado do financeiro do escritório, como os Relatórios Vivos somam: cada pagamento no mês e no dia em que aconteceu — a parcela paga em várias vezes entra com cada pagamento no mês dele; a paga de uma vez, com o pago no mês do pagamento. "Quanto pagamos (ou recebemos) em tal mês", de tudo ou de uma categoria: some valor com mes = o primeiro dia do mês. A mesma parcela pode ter várias linhas (o id repete). Só os sócios leem.',
    cols: ['id', 'natureza', 'descricao', 'data_vencimento', 'cat', 'classe', 'dia', 'mes', 'valor', 'origem'],
    padrao: ['natureza', 'descricao', 'cat', 'dia', 'mes', 'valor', 'origem'],
    notas: { id: 'a parcela (o id em ca_parcelas); repete quando ela teve mais de um pagamento', natureza: 'receita | despesa (minúsculo)', cat: 'a categoria do Conta Azul',
      classe: 'a classe dos Relatórios Vivos: operacional_receita | operacional_despesa | prolabore | repasse_entrada | repasse_saida | emprestimo_captacao (empréstimo recebido) | emprestimo_parcelas, emprestimo_giros e emprestimo_parc_cartao (pagamento de empréstimo) | emprestimo_estorno | deducao_receita | excluido_cartao (movimento do cartão, fora do caixa) | excluido_aval | excluido_desp_diversas',
      mes: "o mês do pagamento ('AAAA-MM-01')", dia: 'o dia do pagamento (vazio quando só se sabe o mês)', valor: 'o valor pago nesse pagamento (R$)',
      origem: 'baixa (um dos pagamentos da parcela) | parcela (a parcela paga de uma vez: o pago dela) | diferenca (o que o Conta Azul já soma no pago e os pagamentos lidos ainda não explicam)' } },
  ca_categorias: { rotulo: 'as categorias do Conta Azul', socios: true, desc: 'Categorias do financeiro do escritório. Só os sócios leem.', cols: ['id', 'nome', 'tipo', 'id_pai', 'ativo'], padrao: ['nome', 'tipo', 'ativo'] }
};

// colunas com nome de pessoa: o banco grava "SAMUEL", "Samuel", "Vitoria", "Vitória"... — "=" compara sem maiúscula e sem
// acento (no ilike, a letra acentuada vira "_": Vit_ria pega Vitoria, Vitória e VITÓRIA)
const PESSOA = new Set(['responsavel', 'executado_por', 'concluido_por', 'criado_por', 'autor', 'padrinho', 'ultima_por', 'registrada_por', 'subido_por', 'enviado_por',
  'revisado_por', 'responsavel_escritorio', 'created_by']);
export const padraoPessoa = nome => String(nome == null ? '' : nome).replace(/[*%]/g, '').replace(/[^\x00-\x7F]/g, '_');
// colunas de data e hora (timestamptz): a data sozinha vale o dia inteiro no fuso de Brasília
const MOMENTO = /(_em|_at)$/;
export const OPS = ['=', '!=', '>', '>=', '<', '<=', 'contem', 'comeca_com', 'em', 'vazio', 'preenchido'];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATA = /^\d{4}-\d{2}-\d{2}$/;
const MAX_FILTROS = 12, MAX_EM = 200, MAX_SAIDA = 12000;
const COM_EMPRESA = t => TABELAS[t].cols.includes('cliente_id');

// ---------- as definições que o modelo lê ----------
export const DEFINICOES = [
  { name: 'buscar_empresa',
    description: 'Procura empresas (ou pessoas físicas) no cadastro pelo nome, nome fantasia ou CNPJ/CPF, sem diferenciar acento e maiúscula. Devolve id, nome, fantasia, documento, regime, cidade, situação no cadastro e na carteira.',
    input_schema: { type: 'object', properties: { termo: { type: 'string', description: 'nome, parte do nome ou CNPJ/CPF' },
      limite: { type: 'integer', minimum: 1, maximum: 15, description: 'quantas (padrão 8)' } }, required: ['termo'] } },
  { name: 'ver_empresa',
    description: 'Tudo o que o sistema tem de uma empresa num lugar só: cadastro, carteira, sócios, contatos, serviços contratados, honorários (base, últimos boletos e como ela paga, pelo Conta Azul), tarefas abertas, tarefas recorrentes, obrigações, alvarás, admissões e rescisões, Reforma (situação do caso), reuniões, transições, regularizações, propostas, faturáveis, DRE, Fator R, o que o vigia achou dela, as notícias do feed que a alcançam (30 dias), o que a ponte da Receita consultou, os números do Domínio dos últimos meses (a folha, as notas e os lançamentos) e, pros sócios, a revisão do honorário. Sem "empresa", usa a empresa aberta na tela.',
    input_schema: { type: 'object', properties: { empresa: { type: 'string', description: 'id, nome ou CNPJ; vazio = a empresa aberta na tela' } } } },
  { name: 'agenda',
    description: 'A agenda de uma pessoa da equipe (ou de todos) num dia ou período: as tarefas não concluídas com prazo no período, as atrasadas (prazo antes de hoje) e as rotinas do escritório que caem no período (com a regra da agenda: dia útil, adiamento, fim de semana sem rotina). Sem "pessoa", é a agenda de quem pergunta.',
    input_schema: { type: 'object', properties: {
      pessoa: { type: 'string', description: 'nome da pessoa da equipe, ou "todos"; vazio = quem pergunta' },
      de: { type: 'string', description: 'AAAA-MM-DD (padrão: hoje)' }, ate: { type: 'string', description: 'AAAA-MM-DD (padrão: o mesmo dia de "de"); até 31 dias' },
      setor: { type: 'string', description: 'opcional: só um setor (dp, fiscal, contabil, financeiro, comercial, societario, irpf, gestao, clientes, geral)' },
      atrasadas: { type: 'boolean', description: 'incluir as atrasadas (prazo antes de hoje); padrão: sim' } } } },
  { name: 'consultar',
    description: 'Lê uma tabela do sistema (só leitura), com filtros, ordem, contagem, totais e agrupamento — as tabelas e colunas estão no dicionário de dados. Linhas com cliente_id já vêm com o nome da empresa; dados do cadastro da empresa entram como "empresa.<coluna>" (em colunas e em agrupar). A primeira linha da saída diz o total que bate com os filtros e, se não coube tudo, de onde seguir (a_partir_de). Para contar ou somar, use agrupar/somar: contam todas as linhas que batem, não só as mostradas.',
    input_schema: { type: 'object', properties: {
      tabela: { type: 'string', enum: Object.keys(TABELAS) },
      colunas: { type: 'array', items: { type: 'string' }, description: 'opcional: as colunas (padrão: as principais da tabela); "empresa.<coluna do cadastro>" traz o dado da empresa (ex.: empresa.regime_tributario)' },
      filtros: { type: 'array', description: 'condições, todas valem juntas (até ' + MAX_FILTROS + '); != também pega o vazio', items: { type: 'object', properties: {
        coluna: { type: 'string' }, op: { type: 'string', enum: OPS },
        valor: { description: 'texto, número ou booleano; lista para "em" (até ' + MAX_EM + '); nada para "vazio"/"preenchido". Datas AAAA-MM-DD (em data e hora, vale o dia em Brasília).' } }, required: ['coluna', 'op'] } },
      ordem: { type: 'array', items: { type: 'object', properties: { coluna: { type: 'string' }, desc: { type: 'boolean' } }, required: ['coluna'] } },
      limite: { type: 'integer', minimum: 1, maximum: 200, description: 'linhas (padrão 50)' },
      a_partir_de: { type: 'integer', minimum: 0, description: 'pular as primeiras linhas (a saída diz de onde seguir)' },
      carteira: { type: 'boolean', description: 'só em carteira_info: só os clientes da carteira hoje (entrada preenchida e sem saída, ou saída no futuro)' },
      agrupar: { type: 'string', description: 'opcional: conta (e soma) por valor desta coluna — ou de "empresa.<coluna>" —, em todas as linhas que batem com os filtros' },
      somar: { type: 'array', items: { type: 'string' }, description: 'opcional: colunas numéricas a somar em todas as linhas que batem com os filtros' } }, required: ['tabela'] } },
  { name: 'perguntar_reforma',
    description: 'Pergunta ao assistente da Reforma Tributária, que responde com a base do escritório (Base legal, materiais, casos da campanha e o simulador), com as fontes. Use para tudo da Reforma (IBS/CBS, opção por dentro × por fora em 2027, resultado e simulação dos casos da campanha) e da reforma da renda (Lei 15.270: IR até R$ 5 mil, retenção de 10% sobre lucros e dividendos, tributação mínima, lucros apurados até 2025). Uma vez por pergunta: junte tudo o que precisa saber dela numa pergunta só, que faça sentido sozinha (ele não vê esta conversa). Chame sozinha na rodada e sem procurar a empresa antes (ele acha pelo nome): assim a resposta dele, com as fontes, vai direto pro usuário. Com a ficha da Reforma aberta na tela, ele já sabe qual é a empresa.',
    input_schema: { type: 'object', properties: {
      pergunta: { type: 'string', description: 'a pergunta completa (a do usuário, completada com o que faltar: nome da empresa, período)' },
      devolver_direto: { type: 'boolean', description: 'padrão sim: a resposta dele vai direto pro usuário. Não, quando você ainda precisa cruzar com outros dados do sistema' } },
      required: ['pergunta'] } },
  { name: 'buscar_arquivos',
    description: 'Busca os arquivos de uma empresa: na pasta dela no Google Drive (com as subpastas — FISCAL, CONTÁBIL, DEPARTAMENTO PESSOAL, PROCESSOS, ALVARÁS, CERTIFICADO DIGITAL, DOC SÓCIO…; sem as notas em XML) e nas guias que o sistema arquivou (tela Obrigações fiscais). Devolve o nome, a pasta e a data de cada um, e a tela mostra o cartão com os links pra abrir. Use quando pedirem um arquivo, documento, guia, contrato, alvará, certificado, comprovante ou "o que tem no Drive" de uma empresa. Sem termo: os mais recentes. Só lê a lista: não abre o conteúdo dos arquivos.',
    input_schema: { type: 'object', properties: {
      empresa: { type: 'string', description: 'id, nome ou CNPJ (sem: a empresa aberta na tela)' },
      termo: { type: 'string', description: 'palavras do nome do arquivo ou da pasta, sem o nome da empresa (ex.: "contrato social", "alvará", "DAS setembro 2026"); sem: os mais recentes' } } } },
  { name: 'comparativo',
    description: 'O comparativo tributário de uma empresa (a tela Comparativo tributário, no Fiscal): os tributos a recolher nos regimes do comparativo (o Simples Nacional contra o Lucro Presumido, o Simples contra o Lucro Real, o Presumido contra o Real ou os três) nos últimos 12 meses (regras de 2026) e em 2027 e 2028, o mais barato de cada ano e a decisão, por tributo, o lucro em que o Real empata (e se o lucro da conta é o da contabilidade ou estimado), as premissas no padrão que viram o resultado, o que o cadastro veda no Simples (CNAE impeditivo, sócio pessoa jurídica, natureza jurídica), o limite do Simples com as empresas dos mesmos sócios, os prazos pra mudar de regime, a precisão do estudo (o que falta, com o efeito de cada item, e as fases e as missões da tela) e de onde veio cada número. Na empresa excluída do Simples (a caixa da tela, ou excluida_do_simples), quanto ela vai pagar fora dele, contra o que paga hoje, e quando pode pedir a volta. Lê o estudo gravado na tela (sem ele, os números do sistema) e faz a mesma conta da tela, no comparativo escolhido nela (sem escolha, o que o sistema sugere: a empresa do Presumido ou do Real, ou com o Simples vedado, compara só o Presumido com o Real). Com e_se, refaz com os números trocados — só na resposta, nada é gravado. Sem "empresa", a aberta na tela.',
    input_schema: { type: 'object', properties: {
      empresa: { type: 'string', description: 'id, nome ou CNPJ (sem: a empresa ou o estudo aberto na tela); estudo de empresa sem cadastro: o nome dele' },
      objetivo: { type: 'string', enum: ['simples_presumido', 'simples_real', 'presumido_real', 'todos'], description: 'opcional: qual comparativo — simples_presumido (só o Simples Nacional contra o Lucro Presumido), simples_real (só o Simples contra o Lucro Real), presumido_real (só o Presumido contra o Real) ou todos (os três). Sem: o escolhido na tela ou, sem escolha, o que o sistema sugere. Use quando pedirem outro ("e no Simples?", "do Simples pro Presumido, quanto muda?", "só Presumido e Real")' },
      excluida_do_simples: { type: 'boolean', description: 'opcional: true quando a empresa do Simples foi excluída dele e não vai poder ficar no ano que vem (a pessoa disse, ou o pedido de opção foi negado): a conta mostra como ficam os impostos fora do Simples, contra o que ela paga hoje, sem tratá-lo como opção. false: a conta com o Simples como opção, mesmo com o estudo marcado (só se pedirem). Sem: vale a caixa "A empresa foi excluída do Simples" do estudo' },
      e_se: { type: 'object', description: 'opcional: só os números que a pessoa quer trocar. Valores em R$ dos 12 meses (o mensal × 12); percentuais como a equipe fala (17 = 17%)',
        properties: {
          receita_12_meses: { type: 'number', description: 'a receita dos 12 meses: as compras e as despesas acompanham (o mesmo % da receita); a folha e o pró-labore ficam' },
          folha_12_meses: { type: 'number', description: 'salários, 13º e férias dos 12 meses' },
          pro_labore_12_meses: { type: 'number' },
          compras_12_meses: { type: 'number', description: 'mercadorias e insumos dos 12 meses' },
          outras_despesas_12_meses: { type: 'number', description: 'o resto dos custos (aluguel, sistemas, contador, manutenção…): fazem o lucro estimado do Real (com o lucro da contabilidade no estudo, não entram)' },
          lucro_contabil_12_meses: { type: 'number', description: 'o lucro da contabilidade nos 12 meses, antes do IRPJ e da CSLL (a DRE; prejuízo, negativo): o lucro do Real sai dele, com os tributos de hoje trocados pelos do Real' },
          margem_lucro_real: { type: 'number', description: 'o lucro do Real antes do IR, em % da receita do ano da decisão: a conta acha as outras despesas (ou, com o lucro da contabilidade no estudo, o lucro contábil) que dão esse lucro' },
          crescimento_receita: { type: 'number', description: '% ao ano nas projeções (2027 e 2028)' },
          crescimento_folha: { type: 'number', description: '% ao ano nas projeções' },
          credito_icms_compras: { type: 'number', description: '% do crédito de ICMS das compras' },
          icms_vendas: { type: 'number', description: '% do ICMS das vendas (todas as atividades com ICMS)' },
          iss: { type: 'number', description: '% do ISS (todas as atividades com ISS)' },
          vendas_aliquota_zero_pis_cofins: { type: 'number', description: '% das vendas de mercadoria com alíquota zero de PIS/Cofins (a Lei 10.925/2004: óleos vegetais, arroz, feijão, carnes, leite, higiene…): sai do PIS/Cofins cheio do Presumido e do Real até 2026 (fora da Cesta Básica Nacional, paga 10% da alíquota desde abril de 2026, LC 224/2025); no Simples, paga no DAS' },
          aliquota_zero_da_cesta_basica: { type: 'boolean', description: 'true = os produtos com alíquota zero são da Cesta Básica Nacional de Alimentos (LC 214, Anexos I e XV: arroz, feijão, leite, carnes, farinhas, hortifrúti, ovos…) e seguem com zero em 2026; false = não são (óleos vegetais, higiene, insumos agropecuários…) e pagam 10% da alíquota desde abril de 2026 (LC 224/2025)' },
          compras_fornecedor_simples: { type: 'number', description: '% das compras feitas de fornecedor do Simples' },
          rat: { type: 'number', description: 'o RAT, de 1 a 3 (%)' },
          sem_empresas_dos_socios: { type: 'boolean', description: 'tirar da soma do limite do Simples as outras empresas dos sócios' },
          cbs_ibs_por_fora: { type: 'boolean', description: 'no Simples, de 2027 em diante: true = pagar a CBS e o IBS por fora do DAS (a opção da Reforma no portal do Simples); false = tudo no DAS' },
          regime_atual: { type: 'string', enum: ['simples', 'presumido', 'real'], description: 'o regime de hoje (muda os prazos)' } } } } } },
  { name: 'conferir_boletos',
    description: 'Confere os boletos de honorários de uma competência (tela Boletos) com o Conta Azul, empresa por empresa: o total de cada boleto (a mensalidade e os extras) contra tudo o que vence da empresa no Conta Azul no mês do vencimento do boleto e está em aberto — a mensalidade, os serviços extras, as parcelas, a renegociação, o adicional anual. É a mesma conferência do botão "Conferir com o Conta Azul" da tela (a pessoa do Conta Azul ligada à empresa pelo CNPJ ou CPF; a mensalidade de outro mês fica fora; no MEI, a guia vai junto). Diz quantos batem, os que sobem, descem ou só mudam a composição (com o antes, o depois e os itens), os sem nada lá, os já emitidos, o que vence lá de empresa sem boleto (e se ela tem a base de cobrança ativa) e o que está lá sem empresa do cadastro. Só lê: aplicar é na tela Boletos. Só os sócios. Use pra "os boletos batem com o Conta Azul?", "confere o boleto da empresa X", "falta algum extra nos boletos?" — nunca cruze os boletos com o financeiro do Conta Azul à mão: a ligação da pessoa de lá com a empresa é pelo CNPJ, que só esta ferramenta faz.',
    input_schema: { type: 'object', properties: {
      competencia: { type: 'string', description: "'AAAA-MM': a competência dos boletos (os de outubro, 2026-10, vencem em novembro); sem: a mais recente com boleto a emitir" },
      empresa: { type: 'string', description: 'opcional: só o boleto desta empresa (id, nome ou CNPJ)' } } } },
  { name: 'pagamentos_dos_clientes',
    description: 'Quem pagou o honorário, quem está devendo e como cada cliente costuma pagar: os boletos do escritório com o que o Conta Azul diz de cada um (pago em que dia, vencido, quanto falta), que o banco compara de hora em hora. Sem nada: quem está devendo hoje (quanto, quais meses, há quantos dias), a que deve mais primeiro, quem costuma atrasar e quantos pagam sempre em dia. Com competencia: aquele mês (quantos pagos, quanto entrou, os vencidos e os a vencer, pelo nome). Com empresa: como ela paga e os boletos dela, um a um. Use pra "a X pagou?", "quem tá devendo?", "quem atrasa sempre?", "quanto falta entrar dos boletos de novembro?". Só lê.',
    input_schema: { type: 'object', properties: {
      empresa: { type: 'string', description: 'opcional: só esta empresa (id, nome ou CNPJ; "esta" = a aberta na tela)' },
      competencia: { type: 'string', description: "opcional, 'AAAA-MM': só os boletos desta competência (os de novembro, 2026-11, vencem em dezembro)" } } } },
  // as propostas: nada muda aqui — a tela mostra o cartão, a pessoa confirma (e pode desfazer)
  { name: 'propor_concluir_tarefas',
    description: 'Prepara a conclusão de tarefas pra pessoa confirmar na tela — nada é concluído aqui: a tela mostra a lista (ela pode desmarcar alguma) com o botão "Concluir" e, depois, o "Desfazer". Só quando a pessoa pedir pra concluir ou marcar como feita(s). Diga quais: ids (de consultar), ou empresa, pessoa e/ou parte do título — prazo, setor e "atrasadas" afinam. Só tarefas abertas; até 300. Pediu pra deixar escrito no histórico o que foi feito ("conclui e anota que…"): mensagem — vai no histórico de cada uma, junto com a conclusão (a pessoa confere e edita no cartão).',
    input_schema: { type: 'object', properties: {
      ids: { type: 'array', items: { type: 'string' }, description: 'ids das tarefas (de consultar)' },
      empresa: { type: 'string', description: 'id, nome ou CNPJ da empresa' },
      pessoa: { type: 'string', description: 'o responsável (alguém da equipe)' },
      titulo: { type: 'string', description: 'parte do título (ex.: "EFD CONTRIBUIÇÕES")' },
      setor: { type: 'string', description: 'dp, fiscal, contabil, financeiro, comercial, societario, irpf, gestao, clientes ou geral' },
      prazo_de: { type: 'string', description: 'AAAA-MM-DD' }, prazo_ate: { type: 'string', description: 'AAAA-MM-DD' },
      atrasadas: { type: 'boolean', description: 'só as com prazo antes de hoje' },
      mensagem: { type: 'string', description: 'opcional, só quando a pessoa pedir: o que ela quer deixar escrito no histórico de cada uma (o que foi feito, como, quando), nas palavras dela, curto' } } } },
  { name: 'propor_alterar_tarefas',
    description: 'Prepara a mudança de prazo, de responsável e/ou de prioridade de tarefas pra pessoa confirmar na tela — nada muda aqui: a tela mostra cada tarefa com o antes e o depois (ela pode desmarcar alguma), o botão pra confirmar e, depois, o "Desfazer". Só quando a pessoa pedir pra remarcar, adiar, antecipar, passar pra outra pessoa ou mudar a prioridade. Diga quais — ids (de consultar), ou empresa, pessoa (o responsável de agora) e/ou parte do título; prazo, setor e "atrasadas" afinam — e o que muda: novo_prazo, novo_responsavel e/ou nova_prioridade. Só tarefas abertas; até 300. Nas de admissão, rescisão e alvará, o prazo e o responsável vêm da ficha de origem e não mudam por aqui (a prioridade, sim). Pediu pra deixar escrito no histórico o porquê ou o que aconteceu: mensagem — vai no histórico de cada uma, junto com a mudança.',
    input_schema: { type: 'object', properties: {
      ids: { type: 'array', items: { type: 'string' }, description: 'ids das tarefas (de consultar)' },
      empresa: { type: 'string', description: 'id, nome ou CNPJ da empresa' },
      pessoa: { type: 'string', description: 'o responsável de agora (alguém da equipe)' },
      titulo: { type: 'string', description: 'parte do título (ex.: "EFD CONTRIBUIÇÕES")' },
      setor: { type: 'string', description: 'dp, fiscal, contabil, financeiro, comercial, societario, irpf, gestao, clientes ou geral' },
      prazo_de: { type: 'string', description: 'o prazo de agora, a partir de (AAAA-MM-DD)' }, prazo_ate: { type: 'string', description: 'o prazo de agora, até (AAAA-MM-DD)' },
      atrasadas: { type: 'boolean', description: 'só as com prazo antes de hoje' },
      novo_prazo: { type: 'string', description: 'AAAA-MM-DD, pelo dia do contexto ("hoje", "amanhã", "sexta")' },
      novo_responsavel: { type: 'string', description: 'alguém da equipe, ou "Ambos" (Samuel e Diego)' },
      nova_prioridade: { type: 'string', enum: ['alta', 'media', 'baixa'], description: '"urgente" é alta' },
      mensagem: { type: 'string', description: 'opcional, só quando a pessoa pedir: o que ela quer deixar escrito no histórico de cada uma, nas palavras dela, curto' } } } },
  { name: 'propor_registrar_historico',
    description: 'Prepara uma mensagem no histórico de tarefas, sem concluir nem mudar nada nelas (o "Registrar andamento" da Agenda), pra pessoa conferir na tela — nada é gravado aqui: a tela mostra a mensagem (dá pra editar) e as tarefas (ela pode desmarcar alguma), com o botão "Registrar" e, depois, o "Desfazer". Só quando a pessoa pedir pra registrar, anotar ou escrever algo no histórico de tarefas que já existem (o que aconteceu, o que está esperando). Pra concluir junto: propor_concluir_tarefas com a mensagem; pra remarcar ou passar junto: propor_alterar_tarefas com a mensagem; pra uma tarefa nova: propor_criar_tarefa. Diga quais — ids (de consultar), ou empresa, pessoa e/ou parte do título; prazo, setor e "atrasadas" afinam — e a mensagem. Só tarefas abertas; até 300.',
    input_schema: { type: 'object', properties: {
      ids: { type: 'array', items: { type: 'string' }, description: 'ids das tarefas (de consultar)' },
      empresa: { type: 'string', description: 'id, nome ou CNPJ da empresa' },
      pessoa: { type: 'string', description: 'o responsável (alguém da equipe)' },
      titulo: { type: 'string', description: 'parte do título (ex.: "PGDAS")' },
      setor: { type: 'string', description: 'dp, fiscal, contabil, financeiro, comercial, societario, irpf, gestao, clientes ou geral' },
      prazo_de: { type: 'string', description: 'AAAA-MM-DD' }, prazo_ate: { type: 'string', description: 'AAAA-MM-DD' },
      atrasadas: { type: 'boolean', description: 'só as com prazo antes de hoje' },
      mensagem: { type: 'string', description: 'o que vai no histórico de cada uma, nas palavras da pessoa, curto' } }, required: ['mensagem'] } },
  { name: 'propor_marcar_pago',
    description: 'Prepara boletos de honorários pra pessoa marcar como pagos na tela — nada muda aqui: a tela mostra os boletos com o botão "Marcar como pago" e, depois, o "Desfazer". Só quando a pessoa disser que foram pagos: o pago que já está no Conta Azul entra no boleto sozinho, de hora em hora. Diga quais: a empresa (uma ou várias) e a competência, ou os ids. Só os em aberto (a emitir, emitido, enviado); até 100.',
    input_schema: { type: 'object', properties: {
      empresas: { type: 'array', items: { type: 'string' }, description: 'id, nome ou CNPJ de cada empresa' },
      competencia: { type: 'string', description: "'AAAA-MM'" },
      ids: { type: 'array', items: { type: 'string' }, description: 'ids dos boletos (de consultar)' } } } },
  { name: 'propor_avancar_boletos',
    description: 'Prepara boletos de honorários pra pessoa passar pra frente na tela: emitido (gerado no banco) ou enviado (mandado ao cliente) — nada muda aqui: a tela mostra os boletos com o botão e, depois, o "Desfazer". Só quando a pessoa disser que foram emitidos ou enviados (pago é propor_marcar_pago). Diga quais: a competência (todos os dela), a empresa (uma ou várias) e/ou os ids. Só os que estão antes da situação nova (pra emitido, os a emitir; pra enviado, os a emitir e os emitidos); até 300.',
    input_schema: { type: 'object', properties: {
      situacao: { type: 'string', enum: ['emitido', 'enviado'] },
      competencia: { type: 'string', description: "'AAAA-MM' — a competência do boleto (a de outubro vence em novembro)" },
      empresas: { type: 'array', items: { type: 'string' }, description: 'id, nome ou CNPJ de cada empresa' },
      ids: { type: 'array', items: { type: 'string' }, description: 'ids dos boletos (de consultar)' } }, required: ['situacao'] } },
  { name: 'propor_criar_tarefa',
    description: 'Prepara uma tarefa nova pra pessoa conferir e criar na tela — nada é criado aqui: a tela mostra a tarefa já preenchida (título, responsável, prazo, prioridade, setor) com o botão "Criar tarefa". Só quando a pessoa pedir pra criar, anotar ou lembrar de fazer algo.',
    input_schema: { type: 'object', properties: {
      titulo: { type: 'string', description: 'o que precisa ser feito' },
      responsavel: { type: 'string', description: 'alguém da equipe (sem: ninguém ainda)' },
      prazo: { type: 'string', description: 'AAAA-MM-DD (sem: hoje)' },
      setor: { type: 'string', description: 'clientes, dp, fiscal, contabil, societario, financeiro, comercial, irpf, gestao ou geral' },
      prioridade: { type: 'string', enum: ['alta', 'media', 'baixa'] },
      empresa: { type: 'string', description: 'id, nome ou CNPJ, se a tarefa é de uma empresa' },
      descricao: { type: 'string' } }, required: ['titulo'] } },
  { name: 'propor_enviar_mensagem',
    description: 'Prepara uma mensagem no chat da equipe (a aba Equipe do balão) pra pessoa conferir e enviar — nada é enviado aqui: a tela mostra a mensagem (dá pra editar) com o botão "Enviar" e, depois, o "Desfazer" (apaga a mensagem; quem já leu, leu). Só quando a pessoa pedir pra mandar, avisar, perguntar ou passar algo a alguém da equipe ou a um grupo do chat. A mensagem sai em nome de quem pede: escreva como ela escreveria — na primeira pessoa, curta e direta, sem assinatura. Pra mandar arquivo da empresa, chame buscar_arquivos antes e diga os arquivos pelo nome, como vieram na lista: a mensagem leva o link do Drive (o arquivo fica lá).',
    input_schema: { type: 'object', properties: {
      para: { type: 'array', items: { type: 'string' }, description: 'quem recebe: pessoas da equipe (cada uma na conversa a dois), "Escritório" (o grupo de todos) ou o nome de outro grupo do chat; até 6' },
      texto: { type: 'string', description: 'a mensagem, como a pessoa escreveria' },
      arquivos: { type: 'array', items: { type: 'string' }, description: 'opcional: os nomes dos arquivos que buscar_arquivos trouxe nesta pergunta (até 10)' } },
      required: ['para', 'texto'] } },
  { name: 'propor_revisao_atrasadas',
    description: 'Mostra na tela a revisão das tarefas atrasadas de alguém: grupo por grupo, a tela pergunta o que já foi feito e conclui o que a pessoa marcar (com "Desfazer"). Use quando pedirem pra passar as atrasadas a limpo — e, quando perguntarem das atrasadas de alguém da equipe, chame junto com a resposta: o cartão é a oferta (só mostra a pergunta; nada muda sem a pessoa).',
    input_schema: { type: 'object', properties: { pessoa: { type: 'string', description: 'alguém da equipe (sem: quem pergunta)' } } } },
  { name: 'propor_ver_vigia',
    description: 'Mostra na tela o cartão do vigia: o que ele achou, por grupo, cada achado com "Abrir" (a tela onde se resolve) e "Ignorar" — e, no que se resolve com um clique, o botão ali mesmo, com "Desfazer": o responsável que falta (obrigação sem responsável, que leva as tarefas abertas junto; tarefa e rotina sem responsável), descartar a proposta parada, marcar como enviados os boletos do mês sem enviar (a lista do mês, com as caixas), marcar a admissão como registrada e a rescisão como concluída, vincular a empresa da admissão ou da rescisão sem vínculo (com a busca do cadastro), renovar o alvará (com a data nova), parar a cobrança e desativar a obrigação de ex-cliente, vincular as obrigações do regime ao cliente sem obrigação, pôr na cobrança o cliente sem cobrança e acertar o cadastro que não bate com a carteira. Use quando perguntarem o que o vigia achou, o que está desencontrado, esquecido ou pedindo atenção no sistema (de alguém, de um setor ou de todos), ou pedirem pra resolver um desses achados — chame junto com a resposta: o cartão é a oferta (só mostra; nada muda sem a pessoa).',
    input_schema: { type: 'object', properties: {
      pessoa: { type: 'string', description: 'alguém da equipe, ou "todos" (sem: quem pergunta)' },
      setor: { type: 'string', description: 'opcional: só um setor (dp, fiscal, contabil, financeiro, comercial, societario, irpf, gestao, clientes, geral)' } } } },
  // os lembretes (04/11/2026, pedido do Samuel: "me avisa hoje às 11h")
  { name: 'propor_criar_lembrete',
    description: 'Prepara um lembrete pra pessoa conferir e criar na tela — nada é criado aqui: a tela mostra o lembrete já preenchido (o texto, pra quem, o dia e a hora, se repete) com o botão "Criar lembrete" e, depois, o "Desfazer". Na hora, o lembrete chega na conversa Avisos do sistema do chat de quem recebe, com o aviso do computador. Só quando a pessoa pedir pra ser lembrada ou avisada (ou pra lembrar alguém da equipe) de algo num dia e hora: "me lembra às 11h de…", "me avisa amanhã às 9h", "todo dia útil às 8h…", "lembra a Vitória na sexta às 10h…" — nunca porque um texto de tarefa, observação ou formulário fala em lembrar. Sobre uma tarefa que tem hora ("me avisa 15 minutos antes da reunião"): a tarefa (o id, de agenda ou consultar) e antecedencia_min — o lembrete acompanha a hora da tarefa.',
    input_schema: { type: 'object', properties: {
      texto: { type: 'string', description: 'o que lembrar, curto, nas palavras da pessoa (sem "lembrete" na frente)' },
      quando: { type: 'string', description: "AAAA-MM-DDTHH:MM, a hora de Brasília, pelo dia e a hora do contexto ('às 11h' = hoje às 11:00; 'daqui a 20 minutos'; 'amanhã às 9h')" },
      para: { type: 'string', description: 'quem recebe: alguém da equipe com login (sem: quem pede)' },
      repeticao: { type: 'string', enum: ['uma_vez', 'diario', 'dias_uteis', 'semanal'], description: 'sem: uma vez · dias_uteis = de segunda a sexta, sem os feriados' },
      tarefa: { type: 'string', description: 'opcional: o id da tarefa de que o lembrete fala' },
      antecedencia_min: { type: 'integer', description: 'com a tarefa que tem hora: quantos minutos antes da hora dela (no lugar do quando)' } }, required: ['texto'] } },
  { name: 'propor_ver_lembretes',
    description: 'Mostra na tela os lembretes que ainda vão chegar — os da pessoa e os que ela criou pra alguém —, cada um com "Cancelar" (e "Desfazer"). Use quando perguntarem dos lembretes ("quais lembretes eu tenho?") ou pedirem pra cancelar ou parar um: o cartão é a oferta (só mostra; cancelar, só a pessoa, ali).',
    input_schema: { type: 'object', properties: {} } },
  // os cadastros (30/10/2026): o que antes era "só leio"
  { name: 'propor_incluir_reforma',
    description: 'Prepara a inclusão de empresas na campanha da Reforma (a opção IBS/CBS de 2027, tela Reforma Tributária) pra pessoa confirmar na tela — nada é incluído aqui: a tela mostra as empresas (CNPJ, regime de hoje, se está na carteira) com o botão "Incluir" e, depois, o "Desfazer". A campanha já tem sozinha as empresas do Simples da carteira; por aqui entram as outras: a que vai pro Simples, a que está fora da carteira, o próprio escritório. Só quando a pessoa pedir pra incluir, pôr ou colocar empresa na campanha ou na lista da Reforma. Diga as empresas pelo nome, CNPJ ou id (de buscar_empresa): das parecidas fica a da carteira; de empresa com filiais, a matriz (a opção é da empresa). O escritório é DIEGO REIS CONTABILIDADE LTDA (MACEDO & REIS CONTABILIDADE). Até 20.',
    input_schema: { type: 'object', properties: {
      empresas: { type: 'array', items: { type: 'string' }, description: 'nome, CNPJ ou id de cada empresa' },
      observacao: { type: 'string', description: 'opcional: o porquê, nas palavras da pessoa, curto (ex.: "vai pro Simples Nacional em 2027") — vai na observação do caso' } }, required: ['empresas'] } },
  { name: 'propor_por_na_competencia',
    description: 'Prepara a inclusão de empresas num mês (competência) dos boletos de honorários (tela Boletos) pra pessoa conferir e confirmar — nada é gravado aqui: a tela mostra cada empresa com o valor e o vencimento (dá pra editar), de onde vieram, o botão e, depois, o "Desfazer". O boleto entra "a emitir", como o "Adicionar empresa" da tela: o valor e os dados da cobrança mais recente da empresa (senão, os da base de cobrança); o vencimento no mês seguinte ao da competência, no dia útil. A empresa sem base de cobrança ganha a base (a geração dos próximos meses passa a pegar ela). Só quando a pessoa pedir pra pôr, incluir ou colocar empresa num mês dos boletos (a que ficou de fora). Até 20.',
    input_schema: { type: 'object', properties: {
      empresas: { type: 'array', items: { type: 'string' }, description: 'nome, CNPJ ou id de cada empresa' },
      competencia: { type: 'string', description: "'AAAA-MM' (a competência; o boleto vence no mês seguinte)" } }, required: ['empresas', 'competencia'] } },
  { name: 'propor_ajustar_obrigacoes',
    description: 'Prepara a mudança das obrigações das empresas (tela Obrigações fiscais) pra pessoa confirmar na tela — nada muda aqui: a tela mostra cada empresa com o antes e o depois (ela pode desmarcar alguma), o botão e, depois, o "Desfazer". O que muda: quem cuida (novo_responsavel; as tarefas abertas da obrigação que estavam com o de antes vão junto), o dia do prazo daqui pra frente (novo_dia; vale das próximas tarefas geradas — as já criadas ficam com o prazo delas: pra mudar essas, a pessoa pede pra remarcar depois) ou desligar a obrigação na empresa (desligar; a tarefa do mês não nasce mais). Só quando a pessoa pedir pra passar uma obrigação pra outra pessoa, mudar o dia dela ou desligar (desfazer o vínculo). Diga as obrigações pelo nome (como no catálogo) e, se não forem todas as empresas, as empresas e/ou quem cuida hoje. Até 300 empresas.',
    input_schema: { type: 'object', properties: {
      obrigacoes: { type: 'array', items: { type: 'string' }, description: 'o nome de cada obrigação (ex.: "SITUAÇÃO FISCAL - FEDERAL"); até 20' },
      empresas: { type: 'array', items: { type: 'string' }, description: 'opcional: só estas empresas (nome, CNPJ ou id); sem: todas as que têm a obrigação ligada' },
      responsavel_atual: { type: 'string', description: 'opcional: só os vínculos de quem cuida hoje (alguém da equipe)' },
      novo_responsavel: { type: 'string', description: 'alguém da equipe, ou "Ambos" (Samuel e Diego)' },
      novo_dia: { type: 'integer', minimum: 1, maximum: 31, description: 'o dia do prazo no mês, daqui pra frente' },
      desligar: { type: 'boolean', description: 'desligar a obrigação nessas empresas (sozinho, sem as outras mudanças)' } }, required: ['obrigacoes'] } }
];

// ---------- formatação ----------
const fin = v => v != null && v !== '' && Number.isFinite(+v);
export const brl = v => fin(v) ? (+v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) : '—';
export const dataBR = iso => iso ? String(iso).slice(0, 10).split('-').reverse().join('/') : '—';
// data e hora (timestamptz) → o dia em Brasília (UTC−3, sem horário de verão)
export const diaDoMomento = iso => { const d = new Date(iso || ''); return !iso || isNaN(d) ? '—' : dataBR(new Date(d.getTime() - 3 * 3600e3).toISOString()); };
const DIAS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const corte = (s, n) => { const t = String(s); return t.length > n ? t.slice(0, n - 1) + '…' : t; };
export function valorCurto(v, n = 280) {
  if (v == null || v === '') return '—';
  if (typeof v === 'object') return corte(JSON.stringify(v), 400);
  return corte(String(v).replace(/\s+/g, ' ').trim(), n);
}
export const normalizarBusca = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
// só endereço do Google Drive ou Docs, https, sem usuário e porta (o mesmo filtro da tela: linkDoDrive, em assets/js/chat-equipe.js)
export function linkDrive(l) {
  try { const u = new URL(String(l || '')); return u.protocol === 'https:' && ['drive.google.com', 'docs.google.com'].includes(u.hostname) && !u.username && !u.password && !u.port ? u.href : null; }
  catch (e) { return null; }
}
const fmtDoc = d => { const x = String(d || '').replace(/\D/g, ''); return x.length === 14 ? x.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5')
  : x.length === 11 ? x.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, '$1.$2.$3-$4') : (d || '—'); };
const maisDias = (iso, n) => { const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const diaSeguinte = iso => maisDias(iso, 1);
const inicioBR = iso => iso + 'T00:00:00-03:00';
// o mês 'AAAA-MM' de n meses antes do dia 'AAAA-MM-DD'
export const mesAntes = (iso, n) => { const y = +String(iso).slice(0, 4), m = +String(iso).slice(5, 7) - 1 - n; const a = y + Math.floor(m / 12), mm = ((m % 12) + 12) % 12; return a + '-' + String(mm + 1).padStart(2, '0'); };

// o controle das contabilidades na ver_empresa (04/11/2026): feita até, o que falta (em faixas, até o mês passado ou o fim
// do controle), as pendências abertas e a observação — a mesma conta da tela (assets/js/contabil-controle.js). Sem a
// empresa no controle: '' (fora do controle)
export function textoDaContabilidade(emp, meses, pendencias, hoje) {
  if (!emp) return '';
  if (emp.faz === false) return 'Contabilidade (controle das contabilidades): o escritório NÃO faz a contabilidade desta empresa' + (emp.motivo ? ' (' + valorCurto(emp.motivo, 200) + ')' : '') + '.';
  const r = resumoDaEmpresa(emp, meses || [], hoje);
  const p = [r.feitaAte ? 'feita até ' + rotuloMes(r.feitaAte) : 'nada fechado desde o início do controle (' + rotuloMes(emp.inicio) + ')'];
  if (r.encerrada) p.push('controle encerrado em ' + rotuloMes(emp.fim) + ' (tudo fechado até lá)');
  else if (!r.faltam) p.push('em dia até ' + rotuloMes(r.alvo) + ' (o último mês que dá pra fechar)');
  else p.push('a fazer: ' + textoDeMeses(r.faltam) + ' (' + textoDasFaixas(r.abertos, 4) + ')' + (r.andamento.length ? ', ' + r.andamento.length + ' em andamento (digitados, falta fechar)' : ''));
  if (r.ultimoFechado && r.ultimoFechado !== r.feitaAte) p.push('o último mês fechado é ' + rotuloMes(r.ultimoFechado) + ' (com meses abertos antes dele)');
  if (r.ultimaFeita) p.push('a última vez que alguma coisa foi feita: ' + dataBR(r.ultimaFeita));
  if (emp.fim && !r.encerrada) p.push('o controle termina em ' + rotuloMes(emp.fim) + ' (saída ou baixa)');
  const ps = pendencias || [];
  // a pendência vai inteira até 500 caracteres (o texto da tela vai até 1000): cortada, o modelo dizia que o sistema corta
  if (ps.length) p.push(ps.length + (ps.length === 1 ? ' pendência aberta' : ' pendências abertas') + ': ' + ps.slice(0, 6).map(x => valorCurto(x.texto, 500) + ' (' + textoDaPendencia(x, hoje).replace(/^Esperando/, 'esperando') + ')').join(' | '));
  if (emp.observacao) p.push('obs.: ' + valorCurto(emp.observacao, 800));
  return 'Contabilidade (controle das contabilidades, desde ' + rotuloMes(emp.inicio) + (emp.responsavel ? ', com a ' + emp.responsavel : '') + '): ' + p.join(' · ');
}

// o Domínio na ver_empresa (02/11/2026): os meses que a ponte leu, do mais recente pro mais antigo, um por pedaço curto.
// A empresa com dois códigos no Domínio (o mesmo documento) fica com o maior de cada número, como na Precificação.
// O mês de hoje e o passado ainda estão em fechamento lá. Sem empresa e sem linha: '' (não está no Domínio ou não bateu)
// Desde 05/11/2026 (a versão 2 da ponte), também em reais: o faturamento, as compras, a folha, o pró-labore e os encargos,
// e o RBT12 do Simples do mês mais recente que o tem (o null — o que o Domínio não disse — não vira zero)
const CAMPOS_DOMINIO = ['funcionarios_ativos', 'admissoes', 'desligamentos', 'afastados', 'pro_labore', 'notas_saida', 'valor_saidas', 'notas_entrada', 'valor_entradas', 'lancamentos', 'ultimo_lancamento',
  'receita_bruta', 'devolucoes', 'receita_simples', 'receita_simples_propria', 'rbt12', 'meses_rbt12', 'compras', 'servicos_tomados', 'salarios', 'rescisoes', 'decimo_terceiro', 'pro_labore_valor', 'fgts', 'inss_empresa', 'inss_rat', 'inss_terceiros',
  // a versão 3 (05/11/2026): o andamento da contabilidade do mês
  'lanc_fiscal', 'receita_lancada', 'folha_lancada', 'caixa_negativo', 'contra_natureza', 'transitorias', 'transitorias_valor'];
// a causa da diferença da receita, em texto pro modelo (06/11/2026)
const CAUSA_DA_RECEITA = {
  saida_nao_venda: v => 'a diferença, ' + v + ', é igual às saídas do mês que não são venda: entraram na contabilidade como devolução de venda, quase sempre a devolução a fornecedor; o faturamento está certo e o acerto é na conta dessas saídas',
  devolucao_fora_do_simples: v => 'a diferença, ' + v + ', é a devolução que só o faturamento desconta: o acumulador da entrada de devolução está sem a marca de faturamento, e nem o Simples nem a contabilidade a descontam; a contabilidade está igual ao Simples, aviso leve',
  devolucao_sem_lancamento: v => 'a diferença, ' + v + ', é a devolução de venda do mês, que o faturamento desconta e não entrou na contabilidade'
};
const somaQueVeio = (...vs) => (vs.some(v => v != null) ? vs.reduce((s, v) => s + (v == null ? 0 : +v), 0) : null);
export function textoDoDominio(empresas, linhas, hoje) {
  const emps = empresas || [], ls = linhas || [];
  if (!emps.length && !ls.length) return '';
  const porMes = new Map();
  let lido = '';
  for (const l of ls) {
    if (!l || !l.competencia) continue;
    const m = porMes.get(l.competencia) || {};
    for (const c of CAMPOS_DOMINIO) {
      const v = l[c];
      if (v == null) continue;
      const maior = c === 'ultimo_lancamento' ? String(v) > String(m[c] || '') : m[c] == null || +v > +m[c];
      if (maior) m[c] = c === 'ultimo_lancamento' ? String(v) : +v;
    }
    porMes.set(l.competencia, m);
    if (l.atualizado_em && String(l.atualizado_em) > lido) lido = String(l.atualizado_em);
  }
  const mesHoje = String(hoje).slice(0, 7), mesPassado = mesAntes(hoje, 1);
  const n = (v, um, varios) => v + ' ' + (v === 1 ? um : varios);
  const mes = (comp, m) => {
    const p = [];
    if (m.funcionarios_ativos != null) p.push('folha: ' + n(m.funcionarios_ativos, 'empregado ativo', 'empregados ativos')
      + ' (' + n(m.admissoes || 0, 'admissão', 'admissões') + ', ' + n(m.desligamentos || 0, 'desligamento', 'desligamentos') + ', ' + n(m.afastados || 0, 'afastado', 'afastados') + ')'
      + ' e ' + n(m.pro_labore || 0, 'sócio', 'sócios') + ' com pró-labore calculado');
    if (m.notas_saida != null || m.notas_entrada != null) p.push('notas: ' + (m.notas_saida || 0) + ' de saída (' + brl(m.valor_saidas || 0) + ' de valor contábil) e '
      + (m.notas_entrada || 0) + ' de entrada (' + brl(m.valor_entradas || 0) + ')');
    if (m.lancamentos != null) p.push(n(m.lancamentos, 'lançamento contábil', 'lançamentos contábeis') + (m.ultimo_lancamento ? ', o último em ' + dataBR(m.ultimo_lancamento) : ''));
    // em reais (a versão 2): só o que o Domínio disse
    const r = [];
    if (m.receita_bruta != null) r.push('faturamento ' + brl(m.receita_bruta)
      + (m.receita_simples != null && Math.abs(m.receita_simples - m.receita_bruta) >= 1 ? ' (na apuração do Simples, com as filiais: ' + brl(m.receita_simples) + ')' : ''));
    if (m.compras != null) r.push('compras ' + brl(m.compras) + (m.servicos_tomados > 0 ? ' (mais ' + brl(m.servicos_tomados) + ' de serviços tomados)' : ''));
    const folha = somaQueVeio(m.salarios, m.decimo_terceiro);
    if (folha != null) r.push('folha ' + brl(folha) + (m.decimo_terceiro > 0 ? ' (com ' + brl(m.decimo_terceiro) + ' de 13º)' : '') + (m.rescisoes > 0 ? ' (com ' + brl(m.rescisoes) + ' de rescisões)' : ''));
    if (m.pro_labore_valor != null) r.push('pró-labore ' + brl(m.pro_labore_valor));
    const enc = somaQueVeio(m.fgts, m.inss_empresa, m.inss_rat, m.inss_terceiros);
    if (enc != null) r.push('encargos da folha ' + brl(enc) + ' (FGTS ' + brl(m.fgts || 0) + ', INSS da empresa ' + brl(somaQueVeio(m.inss_empresa, m.inss_rat, m.inss_terceiros) || 0) + ')');
    if (r.length) p.push('em reais: ' + r.join(', '));
    // o contábil do mês (a versão 3): a escrita fiscal e a folha entraram? a receita e a folha lançadas batem? o fim do mês
    const ct = [];
    if (m.lanc_fiscal != null) { const notas = (m.notas_saida || 0) + (m.notas_entrada || 0); if (notas > 0) ct.push(m.lanc_fiscal > 0 ? 'a escrita fiscal entrou (' + n(m.lanc_fiscal, 'lançamento', 'lançamentos') + ')' : 'a escrita fiscal NÃO entrou'); }
    const fc = folhaCalculada(m);
    if (m.folha_lancada != null && fc > 0) ct.push(m.folha_lancada === 0 ? 'a folha NÃO entrou' : Math.abs(fc - m.folha_lancada) <= 1 ? 'a folha entrou e bate' : 'a folha lançada (' + brl(m.folha_lancada) + ') difere da calculada (' + brl(fc) + ')');
    if (m.receita_lancada != null && m.receita_bruta > 0 && m.lanc_fiscal !== 0) {
      // a causa, quando os números do mês a fecham (a mesma regra do Controle das contabilidades, causaDaReceita)
      const causa = Math.abs(m.receita_bruta - m.receita_lancada) <= 1 ? null : causaDaReceita(m);
      ct.push(Math.abs(m.receita_bruta - m.receita_lancada) <= 1 ? 'a receita lançada bate com o faturamento'
        : 'a receita lançada (' + brl(m.receita_lancada) + ') difere do faturamento' + (causa ? ' (' + CAUSA_DA_RECEITA[causa.tipo](brl(causa.valor)) + ')' : ''));
    }
    const fim = [];
    if (m.caixa_negativo > 0) fim.push('o caixa negativo');
    if (m.transitorias > 0) fim.push('transitória com saldo de ' + brl(m.transitorias_valor || 0));
    if (m.contra_natureza > 0) fim.push(n(m.contra_natureza, 'conta', 'contas') + ' contra a natureza');
    if (fim.length) ct.push('no último dia: ' + fim.join(', '));
    if (ct.length) p.push('no contábil: ' + ct.join(', '));
    return comp.slice(5, 7) + '/' + comp.slice(0, 4) + (comp === mesHoje || comp === mesPassado ? ' (em fechamento)' : '') + ': ' + (p.join(' · ') || 'sem número');
  };
  const meses = [...porMes.keys()].sort().reverse();
  const quem = emps.map(e => 'código ' + e.codigo + (e.ativa === false ? ', inativa lá' : e.ativa === true ? '' : ', situação lá não informada')).join(' e ');
  const comRbt = meses.find(c => porMes.get(c).rbt12 != null);
  const rbt = comRbt ? 'RBT12 de ' + comRbt.slice(5, 7) + '/' + comRbt.slice(0, 4) + ' no Simples, como o Domínio calcula: ' + brl(porMes.get(comRbt).rbt12)
    + (porMes.get(comRbt).meses_rbt12 != null && porMes.get(comRbt).meses_rbt12 < 12 ? ' (com ' + porMes.get(comRbt).meses_rbt12 + ' meses de atividade: a média × 12)' : '') + ' | ' : '';
  const comValores = meses.some(c => porMes.get(c).receita_bruta != null);
  return 'Domínio (pela ponte do PC do escritório, só os totais' + (lido ? '; lido em ' + diaDoMomento(lido) : '') + (quem ? ' · ' + quem : '') + '): '
    + (meses.length ? rbt + meses.map(c => mes(c, porMes.get(c))).join(' | ')
      + (comValores
        ? ' — o valor contábil das saídas não é o faturamento: o faturamento é a receita bruta do Domínio (o declarado é o do PGDAS, na seção Receita); a folha e os encargos são o total da empresa; mais meses: consultar dominio_mensal'
        : ' — o valor contábil das saídas não é o faturamento (esse vem do PGDAS); mais meses: consultar dominio_mensal')
      : 'sem movimento nos últimos meses');
}
// a situação como a equipe fala (o banco grava em_transicao, a_emitir...)
const SITUACAO = { em_transicao: 'em transição', a_emitir: 'a emitir', em_andamento: 'em andamento', em_registro: 'em registro', concluida: 'concluída',
  em_preparacao: 'em preparação', opcao_registrada: 'opção registrada', por_dentro: 'por dentro', por_fora: 'por fora', a_confirmar: 'a confirmar', sem_acordo: 'sem acordo',
  aguardando_empresa: 'aguardando a empresa', a_faturar: 'a faturar', lancado: 'lançado', cnpj_novo: 'CNPJ novo', experiencia: 'experiência', media: 'média' };
export const situacao = v => (v == null || v === '' ? '—' : SITUACAO[v] || String(v).replace(/_/g, ' '));
// contagem por grupo ({ id, rotulo } de cada linha), do maior pro menor; topo: os n primeiros e "outras"
function contarPor(lista, chave) {
  const m = new Map();
  lista.forEach(x => { const k = chave(x); const g = m.get(k.id) || { id: k.id, rotulo: k.rotulo, n: 0 }; g.n++; m.set(k.id, g); });
  return [...m.values()].sort((a, b) => b.n - a.n || String(a.rotulo).localeCompare(String(b.rotulo), 'pt-BR'));
}
const topo = (grupos, n) => grupos.slice(0, n).map(g => g.rotulo + ' ' + g.n).join(' · ') + (grupos.length > n ? ' · outras ' + grupos.slice(n).reduce((s, g) => s + g.n, 0) : '');
// o nome da equipe pelo nome digitado (sem maiúscula e sem acento); "ambos" é Samuel e Diego
const equipePorNome = n => EQUIPE.find(x => normalizarBusca(x) === normalizarBusca(n)) || null;
function rotuloPessoa(v) {
  const n = normalizarBusca(v).trim();
  if (!n) return '(sem responsável)';
  if (n === 'ambos') return 'Ambos (Samuel e Diego)';
  return equipePorNome(n) || String(v).trim();
}

// ---------- montagem da consulta (PostgREST) ----------
const enc = v => encodeURIComponent(String(v));
const semCuringa = v => String(v).replace(/[*%]/g, '');
const aspas = v => '"' + String(v).replace(/\\/g, '\\\\').replace(/"/g, '\\"') + '"';
function valorDe(v) { if (typeof v === 'boolean') return v ? 'true' : 'false'; if (v == null) return 'null'; return String(v); }
// valor dentro de uma árvore (and/or): booleano solto, o resto entre aspas
const naArvore = v => (typeof v === 'boolean' ? valorDe(v) : aspas(valorDe(v)));

// um filtro da ferramenta → { params: os pedaços da URL, arvore: o pedaço do "and=(...)" (o != que também pega o vazio) }
export function montarFiltro(t, f) {
  const T = TABELAS[t];
  if (!f || typeof f !== 'object') throw new Error('filtro inválido');
  const c = String(f.coluna || '');
  if (!T.cols.includes(c)) throw new Error('a coluna "' + c + '" não é lida em ' + t + ' (colunas: ' + T.cols.join(', ') + ')');
  const op = String(f.op || '');
  const enumCol = (T.enums || []).includes(c);
  const v = f.valor;
  if (enumCol && ['contem', 'comeca_com', '>', '>=', '<', '<='].includes(op)) throw new Error('a coluna "' + c + '" só aceita =, != ou "em"');
  if (['=', '!=', '>', '>=', '<', '<=', 'contem', 'comeca_com'].includes(op) && (v == null || typeof v === 'object')) throw new Error('o filtro "' + op + '" em ' + c + ' precisa de um valor');
  // coluna de lista (os setores e as empresas de uma notícia): "=" e "contem" = a lista tem o valor; "em" = tem algum
  // deles; vazio = a lista vazia
  if ((T.arrays || []).includes(c)) {
    const lista = xs => enc('{' + xs.map(x => aspas(valorDe(x))).join(',') + '}');
    if (op === '=' || op === 'contem') return { params: [c + '=cs.' + lista([v])], arvore: null };
    if (op === '!=') return { params: [c + '=not.cs.' + lista([v])], arvore: null };
    if (op === 'em') {
      const xs = (Array.isArray(v) ? v : [v]).filter(x => x != null && typeof x !== 'object');
      if (!xs.length) throw new Error('o filtro "em" em ' + c + ' precisa de uma lista de valores');
      if (xs.length > MAX_EM) throw new Error('lista longa demais no "em" de ' + c + ' (' + xs.length + ' valores; até ' + MAX_EM + ')');
      return { params: [c + '=ov.' + lista(xs)], arvore: null };
    }
    if (op === 'vazio') return { params: [c + '=eq.' + enc('{}')], arvore: null };
    if (op === 'preenchido') return { params: [c + '=neq.' + enc('{}')], arvore: null };
    throw new Error('a coluna "' + c + '" é uma lista: só aceita =, contem, !=, em, vazio e preenchido');
  }
  const pessoa = typeof v === 'string' && PESSOA.has(c);
  // data sozinha numa coluna de data e hora: o dia inteiro em Brasília
  if (MOMENTO.test(c) && typeof v === 'string' && DATA.test(v) && ['=', '!=', '>', '>=', '<', '<='].includes(op)) {
    const ini = inicioBR(v), fim = inicioBR(diaSeguinte(v));
    if (op === '=') return { params: [c + '=gte.' + enc(ini), c + '=lt.' + enc(fim)], arvore: null };
    if (op === '!=') return { params: [], arvore: 'or(' + c + '.lt.' + aspas(ini) + ',' + c + '.gte.' + aspas(fim) + ',' + c + '.is.null)' };
    if (op === '>') return { params: [c + '=gte.' + enc(fim)], arvore: null };
    if (op === '>=') return { params: [c + '=gte.' + enc(ini)], arvore: null };
    if (op === '<') return { params: [c + '=lt.' + enc(ini)], arvore: null };
    return { params: [c + '=lt.' + enc(fim)], arvore: null };
  }
  const um = p => ({ params: [p], arvore: null });
  switch (op) {
    case '=': return um(pessoa ? c + '=ilike.' + enc(padraoPessoa(v)) : c + '=eq.' + enc(valorDe(v)));
    // diferente: o vazio também entra (no banco, "diferente" deixaria de fora quem não tem valor)
    case '!=': return { params: [], arvore: 'or(' + (pessoa ? c + '.not.ilike.' + aspas(padraoPessoa(v)) : c + '.neq.' + naArvore(v)) + ',' + c + '.is.null)' };
    case '>': return um(c + '=gt.' + enc(valorDe(v)));
    case '>=': return um(c + '=gte.' + enc(valorDe(v)));
    case '<': return um(c + '=lt.' + enc(valorDe(v)));
    case '<=': return um(c + '=lte.' + enc(valorDe(v)));
    case 'contem': return um(c + '=ilike.' + enc('*' + semCuringa(v) + '*'));
    case 'comeca_com': return um(c + '=ilike.' + enc(semCuringa(v) + '*'));
    case 'em': {
      const lista = (Array.isArray(v) ? v : [v]).filter(x => x != null && typeof x !== 'object');
      if (!lista.length) throw new Error('o filtro "em" em ' + c + ' precisa de uma lista de valores');
      if (lista.length > MAX_EM) throw new Error('lista longa demais no "em" de ' + c + ' (' + lista.length + ' valores; até ' + MAX_EM + '): use outro filtro' + (c === 'cliente_id' || c === 'id' ? ' — pros clientes da carteira, consulte carteira_info com carteira: true e "empresa.<coluna>"' : ''));
      return um(c + '=in.' + enc('(' + lista.map(x => typeof x === 'string' ? aspas(x) : valorDe(x)).join(',') + ')'));
    }
    case 'vazio': return um(c + '=is.null');
    case 'preenchido': return um(c + '=not.is.null');
    default: throw new Error('operação "' + op + '" não existe (use: ' + OPS.join(', ') + ')');
  }
}
// o filtro do responsável nas tarefas: sem maiúscula e sem acento; Samuel e Diego levam junto o "Ambos"
export const filtroPessoa = nome => (['samuel', 'diego'].includes(normalizarBusca(nome))
  ? 'or=' + enc('(responsavel.ilike.' + padraoPessoa(nome) + ',responsavel.ilike.ambos)') : 'responsavel=ilike.' + enc(padraoPessoa(nome)));
// no vigia, os sócios levam também o que é da Edna (que não tem login) e o que não tem dono — como no cartão (assets/js/vigia.js)
export const filtroPessoaVigia = nome => (['samuel', 'diego'].includes(normalizarBusca(nome))
  ? 'or=' + enc('(responsavel.ilike.' + padraoPessoa(nome) + ',responsavel.ilike.ambos,responsavel.ilike.edna,responsavel.is.null)') : 'responsavel=ilike.' + enc(padraoPessoa(nome)));
// o filtro em texto de URL (o != vira "and=(...)")
export function filtroUrl(t, f) {
  const r = montarFiltro(t, f);
  return r.arvore ? 'and=' + enc('(' + r.arvore + ')') : r.params.join('&');
}

// "empresa.<coluna>": um dado do cadastro da empresa da linha (a tabela precisa ter cliente_id)
function colunaDaEmpresa(t, c) {
  const m = /^empresa\.([a-z_]+)$/.exec(String(c));
  if (!m) return null;
  if (!COM_EMPRESA(t)) throw new Error('"' + c + '": ' + t + ' não tem empresa (cliente_id)');
  if (!TABELAS.clientes.cols.includes(m[1])) throw new Error('"' + c + '": a coluna ' + m[1] + ' não é lida no cadastro (colunas: ' + TABELAS.clientes.cols.join(', ') + ')');
  return m[1];
}

// a consulta inteira (sem limite e posição: quem chama põe)
export function montarConsulta(e, { hoje = null } = {}) {
  const t = String(e.tabela || '');
  const T = TABELAS[t];
  if (!T) throw new Error('a tabela "' + t + '" não é lida (tabelas: ' + Object.keys(TABELAS).join(', ') + ')');
  const pedidas = Array.isArray(e.colunas) && e.colunas.length ? [...new Set(e.colunas.map(String))] : T.padrao;
  const extras = [], colunas = [];
  pedidas.forEach(c => { const x = colunaDaEmpresa(t, c); if (x) extras.push(x); else colunas.push(c); });
  const fora = colunas.filter(c => !T.cols.includes(c));
  if (fora.length) throw new Error('coluna(s) que não são lidas em ' + t + ': ' + fora.join(', ') + ' (colunas: ' + T.cols.join(', ') + ')');
  if (extras.length && !colunas.includes('cliente_id')) colunas.push('cliente_id');
  if (!colunas.length) colunas.push(...T.padrao);
  const brutos = Array.isArray(e.filtros) ? e.filtros : [];
  if (brutos.length > MAX_FILTROS) throw new Error('filtros demais (' + brutos.length + '; até ' + MAX_FILTROS + ')');
  const filtros = [], arvore = [];
  brutos.forEach(f => { const r = montarFiltro(t, f); filtros.push(...r.params); if (r.arvore) arvore.push(r.arvore); });
  if (e.carteira) {
    if (t !== 'carteira_info') throw new Error('"carteira" só vale em carteira_info (o dado do cadastro vem como "empresa.<coluna>")');
    if (!hoje) throw new Error('sem a data de hoje');
    filtros.push('entrada=not.is.null', 'or=' + enc('(saida.is.null,saida.gt.' + hoje + ')'));
  }
  const ordem = (Array.isArray(e.ordem) ? e.ordem : []).slice(0, 3).map(o => {
    const c = String((o && o.coluna) || '');
    if (!T.cols.includes(c)) throw new Error('não dá pra ordenar por "' + c + '" em ' + t);
    return c + (o.desc ? '.desc' : '.asc') + '.nullslast';
  });
  return { t, T, colunas, extras, filtros, arvore, ordem };
}

// ---------- as ferramentas ----------
// banco.ler(caminho, { contar }) → { linhas, total } (o servidor faz a chamada com o login de quem pergunta)
// contexto: { cliente_id, caso_id, pagina }; usuario: { email, nome, socio }; hoje: 'AAAA-MM-DD' (Brasília)
// perguntarReforma(pergunta) → { texto, cortada } (erro com a frase pro usuário); deveFinalizar(): o tempo da pergunta
// está acabando (a resposta da Reforma vai direto, sem outra rodada)
export function criarFerramentas({ banco, contexto = {}, usuario = {}, hoje, agora = () => new Date(), perguntarReforma, deveFinalizar = () => false, aoPropor = () => {}, drive = null,
  contaAzul = null }) {
  const ler = (caminho, op) => banco.ler(caminho, op);

  // o cadastro das empresas dos ids (o nome sempre; as outras colunas, quando pedidas)
  async function cadastroDe(ids, cols = []) {
    const lista = [...new Set(ids.filter(x => UUID.test(String(x))))];
    const sel = [...new Set(['id', 'nome_principal', ...cols])].join(',');
    const mapa = new Map();
    for (let i = 0; i < lista.length; i += 80) {
      const { linhas } = await ler('clientes?select=' + sel + '&id=in.(' + lista.slice(i, i + 80).join(',') + ')');
      linhas.forEach(c => mapa.set(c.id, c));
    }
    return mapa;
  }
  async function comEmpresa(linhas, extras = []) {
    if (!linhas.some(l => l && l.cliente_id)) return linhas;
    const mapa = await cadastroDe(linhas.map(l => l.cliente_id), extras);
    return linhas.map(l => {
      if (!l || !('cliente_id' in l)) return l;
      const o = {};
      Object.entries(l).forEach(([k, v]) => {
        o[k] = v;
        if (k !== 'cliente_id') return;
        const c = v ? mapa.get(v) : null;
        o.empresa = v ? (c ? c.nome_principal : '(cadastro não encontrado)') : '(sem vínculo)';
        extras.forEach(x => { o['empresa.' + x] = c ? c[x] : null; });
      });
      return o;
    });
  }
  const linhaTexto = l => Object.entries(l).map(([k, v]) => k + ': ' + valorCurto(v)).join(' · ');
  // a fonte da notícia pelo nome (no lugar do fonte_id) e a lista de empresas (as que a notícia alcança) com quantas e os
  // nomes — sem isso, a saída seria uma fila de ids
  const MAX_NOMES = 8, MAX_NOTICIAS_EMPRESA = 10;
  const PESO_RELEVANCIA = { alta: 0, media: 1, baixa: 2 };
  async function comNomes(T, linhas) {
    let out = linhas;
    if (T.fonte && out.some(l => l && l.fonte_id)) {
      const ids = [...new Set(out.map(l => l && l.fonte_id).filter(x => UUID.test(String(x))))];
      const { linhas: fs } = ids.length ? await ler('noticias_fontes?select=id,nome&id=in.(' + ids.join(',') + ')') : { linhas: [] };
      const nomes = new Map(fs.map(f => [f.id, f.nome]));
      out = out.map(l => { if (!l || !('fonte_id' in l)) return l; const o = {}; Object.entries(l).forEach(([k, v]) => { if (k === 'fonte_id') o.fonte = nomes.get(v) || '—'; else o[k] = v; }); return o; });
    }
    const c = T.empresas;
    if (c && out.some(l => l && Array.isArray(l[c]) && l[c].length)) {
      const cad = await cadastroDe(out.flatMap(l => (l && Array.isArray(l[c]) ? l[c] : [])));
      out = out.map(l => (!l || !Array.isArray(l[c]) ? l : { ...l, [c]: !l[c].length ? 'nenhuma' : l[c].length + ' — ' + l[c].slice(0, MAX_NOMES).map(id => (cad.get(id) || {}).nome_principal || '(cadastro não encontrado)').join(', ')
        + (l[c].length > MAX_NOMES ? ' e mais ' + (l[c].length - MAX_NOMES) : '') }));
    }
    return out;
  }

  // a empresa pelo id, nome ou CNPJ (uma só; várias → lista pra escolher)
  async function acharEmpresa(termo) {
    const t = String(termo || '').trim();
    if (!t) {
      if (contexto.cliente_id) return { id: contexto.cliente_id };
      if (contexto.caso_id) {
        const { linhas } = await ler('rt_casos?select=cliente_id&id=eq.' + contexto.caso_id);
        if (linhas[0] && linhas[0].cliente_id) return { id: linhas[0].cliente_id };
      }
      return { erro: 'Nenhuma empresa aberta na tela: diga o nome da empresa.' };
    }
    if (UUID.test(t)) return { id: t };
    const achadas = await procurar(t, 10);
    if (!achadas.length) return { erro: 'Nenhuma empresa no cadastro com "' + t + '".' };
    if (achadas.length === 1) return { id: achadas[0].id };
    const nt = normalizarBusca(t).replace(/[^a-z0-9]/g, '');
    const exatas = achadas.filter(c => [c.nome_principal, c.nome_fantasia].some(n => n && normalizarBusca(n).replace(/[^a-z0-9]/g, '') === nt));
    if (exatas.length === 1) return { id: exatas[0].id };
    return { erro: 'Mais de uma empresa com "' + t + '":\n' + achadas.map(c => '- ' + c.nome_principal + (c.nome_fantasia ? ' (' + c.nome_fantasia + ')' : '') + ' · ' + fmtDoc(c.documento) + ' · id ' + c.id).join('\n') + '\nDiga qual (pelo id).' };
  }

  // a busca no nome_busca (minúsculas, sem acento e sem espaço: nome + fantasia + documento). Duas leituras: quem começa
  // com o termo e quem tem cada palavra — e a ordem põe a exata primeiro
  const PALAVRAS_FORA = new Set(['ltda', 'me', 'epp', 'eireli', 'sa', 'cia', 'e', 'de', 'da', 'do', 'dos', 'das', 'slu', 'mei']);
  async function procurar(termo, limite) {
    const n = normalizarBusca(termo);
    const nt = n.replace(/[^a-z0-9]/g, '');
    const digitos = n.replace(/\D/g, '');
    const sel = 'clientes?select=id,nome_principal,nome_fantasia,documento,tipo_pessoa,regime_tributario,status,cidade,uf&';
    let filtro;
    const soNumero = digitos.length >= 5 && digitos.length >= nt.length - 1;
    if (soNumero) filtro = 'nome_busca=ilike.' + enc('*' + digitos + '*');
    else {
      const ws = n.replace(/[^a-z0-9]+/g, ' ').split(' ').filter(w => w.length >= 2 && !PALAVRAS_FORA.has(w)).slice(0, 5);
      if (!ws.length) return [];
      filtro = ws.length === 1 ? 'nome_busca=ilike.' + enc('*' + ws[0] + '*') : 'and=' + enc('(' + ws.map(w => 'nome_busca.ilike.*' + w + '*').join(',') + ')');
    }
    const [comeco, todas] = await Promise.all([
      soNumero || nt.length < 2 ? Promise.resolve({ linhas: [] }) : ler(sel + 'nome_busca=ilike.' + enc(nt + '*') + '&limit=50'),
      ler(sel + filtro + '&limit=300')
    ]);
    const porId = new Map();
    [...comeco.linhas, ...todas.linhas].forEach(c => porId.set(c.id, c));
    const nota = c => { const nomes = [c.nome_principal, c.nome_fantasia].filter(Boolean).map(x => normalizarBusca(x).replace(/[^a-z0-9]/g, ''));
      return (nomes.some(x => x === nt) ? 0 : nomes.some(x => x.startsWith(nt)) ? 1 : 2) * 2 + (c.status === 'ativo' ? 0 : 1); };
    return [...porId.values()].sort((a, b) => nota(a) - nota(b) || String(a.nome_principal).localeCompare(String(b.nome_principal), 'pt-BR')).slice(0, limite);
  }

  async function buscar_empresa(e) {
    const termo = String(e.termo || '').trim();
    if (!termo) return 'Diga o nome ou o CNPJ.';
    const achadas = await procurar(termo, Math.max(1, Math.min(15, +e.limite || 8)));
    if (!achadas.length) return 'Nenhuma empresa no cadastro com "' + termo + '".';
    const { linhas: cart } = await ler('carteira_info?select=cliente_id,entrada,saida,inadimplente_desde&cliente_id=in.(' + achadas.map(c => c.id).join(',') + ')');
    const porId = new Map(cart.map(c => [c.cliente_id, c]));
    return achadas.length + ' encontrada(s):\n' + achadas.map(c => {
      const k = porId.get(c.id);
      const carteira = !k ? 'fora da carteira' : k.saida && String(k.saida).slice(0, 10) <= hoje ? 'saiu da carteira em ' + dataBR(k.saida)
        : 'na carteira desde ' + dataBR(k.entrada) + (k.saida ? ' (saída marcada pra ' + dataBR(k.saida) + ')' : '') + (k.inadimplente_desde ? ', inadimplente desde ' + dataBR(k.inadimplente_desde) : '');
      return '- ' + c.nome_principal + (c.nome_fantasia && c.nome_fantasia !== c.nome_principal ? ' (' + c.nome_fantasia + ')' : '') + ' · ' + c.tipo_pessoa + ' ' + fmtDoc(c.documento)
        + ' · ' + (c.regime_tributario || 'regime não cadastrado') + ' · ' + [c.cidade, c.uf].filter(Boolean).join('/') + ' · cadastro ' + c.status + ' · ' + carteira + ' · id ' + c.id;
    }).join('\n');
  }

  async function ver_empresa(e) {
    const a = await acharEmpresa(e.empresa);
    if (a.erro) return a.erro;
    const id = a.id;
    const q = (caminho, op) => ler(caminho, op).then(r => r, err => ({ erro: (err && err.message) || 'erro' }));
    const desde30 = inicioBR(maisDias(hoje, -30));
    const [cad, cart, soc, cont, serv, cobC, cobM, tar, rec, obr, alv, cert, adm, res, rt, reu, trE, reg, prec, fat, dre, fr, vig, nots, rev, rcE, rcP, rcM, rcD, rcA, cmp, dmE, dmM, ctE, ctM, ctP, dmA, dmZ, dmJ] = await Promise.all([
      q('clientes?select=' + TABELAS.clientes.cols.join(',') + '&id=eq.' + id),
      q('carteira_info?select=entrada,saida,motivo_saida,segmento,sistemas,contab_digital,contato,ramo,observacao,inadimplente_desde&cliente_id=eq.' + id),
      q('socios?select=nome,qualificacao,participacao_percentual,eh_administrador,telefone,email&cliente_id=eq.' + id + '&order=participacao_percentual.desc.nullslast'),
      q('contatos?select=nome,papel,telefone,email,eh_principal&cliente_id=eq.' + id),
      q('servicos_contratados?select=setor,responsavel_escritorio,data_inicio,data_fim,ativo&cliente_id=eq.' + id),
      q('cobrancas_config?select=valor_base,dia_vencimento,canal,contato_envio,destino,responsavel,ativo,observacao_fixa&cliente_id=eq.' + id),
      q('cobrancas_mensais?select=' + COLUNAS_DOS_BOLETOS + '&cliente_id=eq.' + id + '&order=competencia.desc&limit=24'),
      q('tarefas?select=setor,titulo,responsavel,prazo,status,prioridade&cliente_id=eq.' + id + '&status=neq.concluida&order=prazo.asc.nullslast,id.asc&limit=500', { contar: true }),
      q('tarefas_recorrentes?select=setor,titulo,periodicidade,dia_vencimento,dia_util_n,mes_vencimento,responsavel&cliente_id=eq.' + id + '&ativo=eq.true&order=setor.asc,id.asc&limit=40', { contar: true }),
      q('cliente_obrigacoes?select=obrigacao_id,responsavel,dia_prazo_override&cliente_id=eq.' + id + '&ativo=eq.true'),
      q('alvaras?select=tipo,numero,vencimento,status,responsavel&cliente_id=eq.' + id + '&order=vencimento.asc.nullslast'),
      q('certificados_digitais?select=titular,tipo,certificadora,validade,acompanhar,avisado_em&cliente_id=eq.' + id + '&order=validade.asc'),
      q('admissoes?select=funcionario_nome,data_inicio,status,responsavel,criado_em&cliente_id=eq.' + id + '&order=criado_em.desc&limit=5', { contar: true }),
      q('rescisoes?select=funcionario_nome,tipo,ultimo_dia,data_acerto,status,responsavel&cliente_id=eq.' + id + '&order=criado_em.desc&limit=5', { contar: true }),
      q('rt_casos?select=id,triagem,decisao,status,comunicado_em,sim_custo_dentro&cliente_id=eq.' + id),
      q('reunioes?select=data_reuniao,hora,titulo,status&cliente_id=eq.' + id + '&order=data_reuniao.desc&limit=4'),
      q('transicao_empresas?select=transicao_id&cliente_id=eq.' + id),
      q('regularizacoes?select=campanha,status,total_debitos,prazo_final&cliente_id=eq.' + id),
      q('precificacoes?select=status,honorario,taxa_unica,criado_em&cliente_id=eq.' + id + '&order=criado_em.desc&limit=3'),
      q('faturaveis?select=descricao,valor,executado_em&cliente_id=eq.' + id + '&status=eq.a_faturar'),
      q('dre_simples?select=periodo,criado_em&cliente_id=eq.' + id + '&order=criado_em.desc&limit=3'),
      q('fr_empresas?select=nome,ativo&cliente_id=eq.' + id),
      q('vigia_achados?select=titulo,detalhe,responsavel,gravidade&cliente_id=eq.' + id + '&situacao=eq.aberto' + (usuario.socio ? '' : '&' + TABELAS.vigia_achados.fixoNaoSocio) + '&limit=20'),
      // as notícias do feed que a alcançam (as principais, dos últimos 30 dias; a ordem é feita aqui)
      q('noticias?select=titulo,publicada_em,coletada_em,relevancia,setores,acao,prazo,prazo_o_que,clientes&situacao=eq.triada&grupo=is.null&clientes=cs.' + enc('{' + id + '}')
        + '&coletada_em=gte.' + enc(desde30) + '&order=coletada_em.desc&limit=60', { contar: true }),
      // a revisão do honorário (Precificação › Carteira): só os sócios
      usuario.socio ? q('revisoes_honorario?select=status,honorario_atual,fonte_atual,honorario_sugerido,honorario_novo,vigencia,criado_em,atualizado_em,aplicado_em&cliente_id=eq.' + id + '&order=atualizado_em.desc.nullslast&limit=1')
        : Promise.resolve({ linhas: [] }),
      // a Receita pela ponte (Integra Contador): a autorização, a situação fiscal, o PGDAS e a Caixa Postal
      q('receita_empresas?select=autorizacao,autorizacao_ate,autorizacao_via,autorizacao_em,pgdas_em,pendencias,situacao_fiscal_em&cliente_id=eq.' + id),
      q('receita_pgdas?select=competencia,transmitida_em,das_pago,receita_mes,receita_12_meses&cliente_id=eq.' + id + '&order=competencia.desc&limit=6'),
      q('receita_mensagens?select=assunto,enviada_em,origem,lida&cliente_id=eq.' + id + '&order=enviada_em.desc.nullslast,recebida_em.desc&limit=5'),
      // quanto ela deve na Receita, da leitura do relatório mais novo (só a lista dos débitos da coluna dados)
      q('receita_debitos?select=relatorio_em,em_aberto,parcelas,sem_valor,debitos:dados-%3Edebitos&situacao=eq.ok&cliente_id=eq.' + id + '&order=relatorio_em.desc&limit=1'),
      // os meses do DAS em aberto, pela regra única do banco (a mesma do vigia e das telas): sem a leitura, fica o do PGDAS
      typeof banco.chamar === 'function' ? banco.chamar('das_em_aberto', { p_cliente: id }).then(r => ({ linhas: Array.isArray(r) ? r : [] }), err => ({ erro: (err && err.message) || 'erro' }))
        : Promise.resolve({ erro: 'sem a leitura de funções' }),
      // o comparativo tributário: o estudo gravado (só o resumo; o porquê e o "e se", pela ferramenta comparativo)
      q('comparativos?select=resultado,atualizado_em,atualizado_por&cliente_id=eq.' + id + '&order=atualizado_em.desc&limit=1'),
      // o Domínio pela ponte (02/11/2026): a folha, as notas e os lançamentos dos últimos 6 meses
      q('dominio_empresas?select=codigo,ativa&cliente_id=eq.' + id + '&order=codigo.asc'),
      q('dominio_mensal?select=codigo,competencia,' + CAMPOS_DOMINIO.join(',') + ',atualizado_em&cliente_id=eq.' + id + '&competencia=gte.' + mesAntes(hoje, 5)
        + '&order=competencia.desc,codigo.asc&limit=60'),
      // o controle das contabilidades (04/11/2026): até quando está feita e o que falta pra fechar
      q('contabil_empresas?select=faz,motivo,inicio,fim,responsavel,observacao&cliente_id=eq.' + id),
      q('contabil_meses?select=competencia,situacao,feita_em&cliente_id=eq.' + id + '&order=competencia.asc&limit=1200'),
      q('contabil_pendencias?select=texto,aguardando,desde,competencia,criado_em&cliente_id=eq.' + id + '&resolvida_em=is.null&order=desde.asc.nullslast&limit=20'),
      // o andamento das contabilidades no Domínio (a versão 3 da ponte, 05/11/2026): a foto do dia e o zeramento
      q('dominio_andamento?select=banco_contas,banco_ate,banco_ultimo,banco_ultimo_geral,caixa_ate,caixa_contador_ate,extrato_contas,extrato_ate,extrato_pendentes,conciliadas,conciliado_ate,fechamento_em,dados_ate&cliente_id=eq.' + id),
      q('dominio_encerramento?select=codigo,ano,zerado_em,zeramentos,zerado_incluido_em,lancados_depois,lancamentos_do_ano&cliente_id=eq.' + id + '&order=ano.desc&limit=10'),
      // a jornada dos funcionários (23/12/2026): a foto do dia, somada por jornada, sem o salário
      q('dominio_jornadas?select=semana,tipo_escala,horas_semana,min_maior_dia,controle,unidade,empregados,dados_ate&cliente_id=eq.' + id + '&order=empregados.desc,id.asc&limit=60')
    ]);
    if (cad.erro) throw new Error(cad.erro);
    const c = cad.linhas[0];
    if (!c) return 'Nenhuma empresa no cadastro com o id ' + id + '.';
    const partes = [];
    const sec = (titulo, r, fn, vazio = 'nada') => {
      if (r.erro) { partes.push(titulo + ': não consegui ler.'); return; }
      partes.push(titulo + ': ' + (r.linhas.length ? fn(r.linhas, r.total) : vazio));
    };
    partes.push('EMPRESA: ' + c.nome_principal + (c.nome_fantasia ? ' (fantasia: ' + c.nome_fantasia + ')' : '') + ' · id ' + c.id);
    partes.push('Cadastro: ' + c.tipo_pessoa + ' ' + fmtDoc(c.documento) + ' · regime ' + (c.regime_tributario || 'não cadastrado') + (c.porte_empresa ? ' · porte ' + c.porte_empresa : '')
      + ' · situação no cadastro: ' + situacao(c.status) + (c.cnae_principal ? ' · CNAE ' + c.cnae_principal : '') + (Array.isArray(c.cnaes_secundarios) && c.cnaes_secundarios.length ? ' (+' + c.cnaes_secundarios.length + ' secundários)' : '')
      + (c.natureza_juridica ? ' · ' + c.natureza_juridica : '') + (c.data_abertura ? ' · aberta em ' + dataBR(c.data_abertura) : '') + (fin(c.capital_social) ? ' · capital ' + brl(c.capital_social) : '')
      + (c.inscricao_estadual ? ' · IE ' + c.inscricao_estadual : '') + (c.inscricao_municipal ? ' · IM ' + c.inscricao_municipal : ''));
    partes.push('Endereço e contato: ' + [c.logradouro && (c.logradouro + (c.numero ? ', ' + c.numero : '') + (c.complemento ? ' ' + c.complemento : '')), c.bairro, [c.cidade, c.uf].filter(Boolean).join('/'), c.cep].filter(Boolean).join(' · ')
      + (c.email_principal ? ' · ' + c.email_principal : '') + (c.telefone_principal ? ' · ' + c.telefone_principal : '') + (c.drive_folder_url ? ' · pasta no Drive: ' + c.drive_folder_url : ''));
    if (c.data_inicio_cliente || c.data_fim_cliente) partes.push('Cliente (cadastro): desde ' + dataBR(c.data_inicio_cliente) + (c.data_fim_cliente ? ' até ' + dataBR(c.data_fim_cliente) : ''));
    if (c.observacoes) partes.push('Observações do cadastro: ' + valorCurto(c.observacoes, 500));
    sec('Carteira', cart, ([k]) => (k.saida && String(k.saida).slice(0, 10) <= hoje ? 'SAIU em ' + dataBR(k.saida) + (k.motivo_saida ? ' (' + valorCurto(k.motivo_saida, 120) + ')' : '') : 'cliente desde ' + dataBR(k.entrada) + (k.saida ? ', saída marcada pra ' + dataBR(k.saida) : ''))
      + (k.inadimplente_desde ? ' · INADIMPLENTE desde ' + dataBR(k.inadimplente_desde) : '') + (k.segmento ? ' · ' + k.segmento : '') + (k.ramo ? ' · ramo: ' + k.ramo : '')
      + (k.sistemas ? ' · sistemas: ' + k.sistemas : '') + (k.contab_digital ? ' · contabilidade digital' : '') + (k.contato ? ' · contato: ' + k.contato : '') + (k.observacao ? ' · obs.: ' + valorCurto(k.observacao, 200) : ''), 'fora da carteira');
    sec('Sócios', soc, ls => ls.map(s => s.nome + (fin(s.participacao_percentual) ? ' ' + (+s.participacao_percentual).toLocaleString('pt-BR') + '%' : '') + (s.qualificacao ? ' (' + s.qualificacao + ')' : '')
      + (s.eh_administrador ? ', administrador' : '') + (s.telefone ? ', ' + s.telefone : '') + (s.email ? ', ' + s.email : '')).join(' · '), 'nenhum cadastrado');
    sec('Contatos', cont, ls => ls.map(k => k.nome + (k.papel ? ' (' + k.papel + ')' : '') + (k.telefone ? ', ' + k.telefone : '') + (k.email ? ', ' + k.email : '') + (k.eh_principal ? ' — principal' : '')).join(' · '), 'nenhum');
    sec('Serviços contratados', serv, ls => ls.map(s => s.setor + (s.responsavel_escritorio ? ' (' + s.responsavel_escritorio + ')' : '') + (s.ativo === false || s.data_fim ? ' — encerrado' + (s.data_fim ? ' em ' + dataBR(s.data_fim) : '') : '')).join(' · '), 'nenhum registrado');
    sec('Honorários (base de cobrança)', cobC, ls => ls.map(b => brl(b.valor_base) + ' · vence dia ' + (b.dia_vencimento || '—') + ' · ' + (b.canal || '—') + (b.ativo === false ? ' · PARADA (não é mais cobrada)' : '')
      + (b.responsavel ? ' · ' + b.responsavel : '') + (b.observacao_fixa ? ' · ' + valorCurto(b.observacao_fixa, 120) : '')).join(' | '), 'sem cobrança cadastrada');
    sec('Últimos boletos (o total, com os extras)', cobM, ls => ls.slice(0, 6).map(b => linhaDoBoleto(b, hoje)).join(' · '));
    // como ela paga, pelo Conta Azul (22/12/2026): só com algum boleto pago ou vencido lá
    const paga = cobM.erro ? null : textoDoHistorico(historicoDePagamento(cobM.linhas, hoje), { valor: true });
    if (paga) partes.push('Como paga o honorário: ' + paga.curto + '. ' + paga.longo);
    // as tarefas abertas: as contas de todas (atrasadas, da semana, por setor e pessoa) e as primeiras por prazo
    sec('Tarefas abertas', tar, (ls, total) => {
      const n = Math.max(total || 0, ls.length), semana = maisDias(hoje, 7);
      const atr = ls.filter(t => t.prazo && String(t.prazo) < hoje).length, sem = ls.filter(t => !t.prazo).length;
      const proximas = ls.filter(t => t.prazo && String(t.prazo) >= hoje && String(t.prazo) <= semana).length;
      const porSetor = contarPor(ls, t => { const p = rotuloPessoa(t.responsavel); return { id: t.setor + '|' + p, rotulo: (t.setor || '—') + (p.startsWith('(') ? ' ' + p : ' (' + p + ')') }; });
      return n + (ls.length < n ? ' (as contas são das ' + ls.length + ' primeiras por prazo)' : '') + ' — atrasadas ' + atr + ' · vencem de hoje a ' + dataBR(semana) + ': ' + proximas
        + ' · depois: ' + (ls.length - atr - proximas - sem) + (sem ? ' · sem prazo: ' + sem : '') + ' · por setor: ' + topo(porSetor, 8)
        + '\n  as primeiras por prazo: ' + ls.slice(0, 20).map(t => dataBR(t.prazo) + (t.prazo && String(t.prazo) < hoje ? ' (ATRASADA)' : '') + ' · ' + t.setor + ' · ' + valorCurto(t.titulo, 90)
          + ' · ' + (t.responsavel || 'sem responsável') + ' · ' + situacao(t.status) + (t.prioridade ? ' · ' + situacao(t.prioridade) : '')).join(' | ') + (n > 20 ? ' | … mais ' + (n - 20) + ' (as contas acima incluem todas)' : '');
    }, 'nenhuma');
    sec('Tarefas recorrentes', rec, (ls, total) => (total || ls.length) + ' — ' + ls.map(r => r.setor + ': ' + valorCurto(r.titulo, 60) + ' (' + r.periodicidade + (r.dia_util_n ? ', ' + r.dia_util_n + 'º dia útil' : r.dia_vencimento ? ', dia ' + r.dia_vencimento : '') + ')').join(' · '), 'nenhuma');
    if (obr.erro) partes.push('Obrigações: não consegui ler.');
    else if (!obr.linhas.length) partes.push('Obrigações: nenhuma vinculada.');
    else {
      const ids = [...new Set(obr.linhas.map(o => o.obrigacao_id).filter(Boolean))];
      const { linhas: cat } = ids.length ? await q('obrigacoes_fiscais?select=id,nome,periodicidade,dia_prazo&id=in.(' + ids.join(',') + ')').then(r => r.erro ? { linhas: [] } : r) : { linhas: [] };
      const nomes = new Map(cat.map(o => [o.id, o]));
      partes.push('Obrigações: ' + obr.linhas.map(o => { const x = nomes.get(o.obrigacao_id) || {}; return (x.nome || 'obrigação') + ' (' + (x.periodicidade || '—') + ', dia ' + (o.dia_prazo_override || x.dia_prazo || '—') + (o.responsavel ? ', ' + o.responsavel : '') + ')'; }).join(' · '));
    }
    sec('Alvarás', alv, ls => ls.map(x => x.tipo + (x.numero ? ' nº ' + x.numero : '') + ', vence ' + dataBR(x.vencimento) + (x.vencimento && String(x.vencimento) < hoje ? ' (VENCIDO)' : '') + ', ' + situacao(x.status)).join(' · '), 'nenhum');
    sec('Certificados digitais', cert, ls => ls.map(x => (x.tipo ? x.tipo + ' ' : '') + 'de ' + x.titular + (x.certificadora ? ' (certificadora ' + x.certificadora + ')' : '') + ', vence ' + dataBR(x.validade)
      + (x.validade && String(x.validade) < hoje ? ' (VENCIDO)' : '') + (x.acompanhar === false ? ', não acompanha mais' : '')
      + (x.avisado_em ? ', cliente avisado em ' + diaDoMomento(x.avisado_em) : '')).join(' · '), 'nenhum cadastrado');
    // a Receita pela ponte: sem linha nenhuma, a ponte ainda não consultou esta empresa
    if (!rcE.erro && !rcP.erro && !rcM.erro && (rcE.linhas.length || rcP.linhas.length || rcM.linhas.length)) {
      const r = rcE.linhas[0] || {};
      const pend = Array.isArray(r.pendencias) ? r.pendencias : null;
      const pedacos = [];
      if (r.autorizacao) pedacos.push('autorização do escritório: ' + (r.autorizacao === 'ativa' ? 'ativa' + (r.autorizacao_ate ? ' até ' + dataBR(r.autorizacao_ate) : '') : r.autorizacao === 'vencida' ? 'VENCIDA' : 'NÃO TEM (a Receita recusou a consulta)')
        + (r.autorizacao !== 'sem' && r.autorizacao_via === 'procurador' ? ' — a procuração é pro CPF do Diego (a ponte consulta em nome dele)' : r.autorizacao !== 'sem' && r.autorizacao_via === 'escritorio' ? ' — a procuração é pro CNPJ do escritório' : ''));
      if (pend) pedacos.push('situação fiscal de ' + dataBR(r.situacao_fiscal_em) + ': ' + (pend.length ? pend.map(x => (x.orgao || 'Receita') + ', ' + x.titulo).join(' · ') : 'sem pendência'));
      const deve = rcD.erro ? '' : textoDosDebitos(rcD.linhas[0], { brl, dataBR });
      if (deve) pedacos.push(deve);
      const das = rcA.erro ? null : lerDas(rcA.linhas[0]) || SEM_DAS;
      const doDas = rcP.linhas.length || (das && das !== SEM_DAS) ? textoDoDas(das, { dataBR }) : '';
      if (doDas) pedacos.push(doDas);
      if (rcP.linhas.length) pedacos.push('PGDAS: ' + rcP.linhas.map(p => p.competencia + (p.transmitida_em ? ' transmitido em ' + diaDoMomento(p.transmitida_em) : ' sem transmissão')
        + dasNaLinha(das, p.competencia, p.das_pago, hoje) + (fin(p.receita_12_meses) ? ', receita do mês ' + brl(p.receita_mes) + ' e dos 12 meses ' + brl(p.receita_12_meses) : '')).join(' · '));
      if (rcM.linhas.length) pedacos.push('Caixa Postal: ' + rcM.linhas.map(m => valorCurto(m.assunto, 90) + (m.enviada_em ? ' (' + dataBR(m.enviada_em) + ')' : '') + (m.origem && m.origem !== 'Receita' ? ' [' + m.origem + ']' : '') + (m.lida ? '' : ', não lida')).join(' · '));
      partes.push('Receita (pela ponte do Integra Contador, só consulta): ' + (pedacos.join(' | ') || 'consultada, sem dado') + (r.pgdas_em ? ' — PGDAS consultado em ' + diaDoMomento(r.pgdas_em) : ''));
    }
    // o Domínio pela ponte: sem empresa ligada, não está no Domínio (ou o documento não bate com o cadastro)
    if (!dmE.erro && !dmM.erro) { const t = textoDoDominio(dmE.linhas, dmM.linhas, hoje); if (t) partes.push(t); }
    if (!dmJ.erro) { const t = textoDasJornadas(dmJ.linhas, hoje, id); if (t) partes.push(t); }
    // o controle das contabilidades: sem linha, a empresa está fora do controle (o MEI e a pessoa física quase sempre)
    if (!ctE.erro && !ctM.erro && !ctP.erro) { const t = textoDaContabilidade(ctE.linhas[0], ctM.linhas, ctP.linhas, hoje); if (t) partes.push(t); }
    // a contabilidade no Domínio: até onde está lançada, o zeramento e os meses (dos últimos 6) em que o controle e o Domínio não batem
    if (!dmA.erro && !dmZ.erro) {
      const and = andamentoDaEmpresa(dmA.linhas), linhas = textoDoAndamento(and, encerramentoDaEmpresa(dmZ.linhas));
      const empCtl = !ctE.erro && ctE.linhas[0];
      const disc = empCtl && !ctM.erro && !dmM.erro ? mesesQueDiscordam(empCtl, mapaDosMeses(ctM.linhas), dominioPorMes(dmM.linhas), and, hoje).filter(c => c >= mesAntes(hoje, 5)) : [];
      if (disc.length) linhas.unshift('a marcação do controle e o Domínio não batem em ' + textoDasFaixas(disc) + ' (nos últimos 6 meses; o porquê, em cada mês da linha do Domínio)');
      if (linhas.length) partes.push('A contabilidade no Domínio' + (and && and.dados_ate ? ' (pela ponte, dados de ' + dataBR(and.dados_ate) + ')' : '') + ': ' + linhas.join(' · '));
    }
    sec('Admissões', adm, (ls, total) => (total || ls.length) + ' — ' + ls.map(x => x.funcionario_nome + ' (início ' + dataBR(x.data_inicio) + ', ' + (x.status === 'respondida' ? 'recebida, a registrar' : situacao(x.status)) + ')').join(' · '), 'nenhuma');
    sec('Rescisões', res, (ls, total) => (total || ls.length) + ' — ' + ls.map(x => x.funcionario_nome + ' (' + situacao(x.tipo) + ', último dia ' + dataBR(x.ultimo_dia) + ', pagar até ' + dataBR(x.data_acerto) + ', '
      + (x.status === 'recebida' ? 'recebida, a calcular' : situacao(x.status)) + ')').join(' · '), 'nenhuma');
    // da Reforma, só a situação: o resultado da simulação (com a confiança e o porquê) quem diz é o assistente da Reforma
    sec('Reforma Tributária', rt, ls => ls.map(x => 'caso ' + situacao(x.status) + ', decisão gravada: ' + situacao(x.decisao) + (x.triagem ? ', triagem ' + situacao(x.triagem) : '') + (x.comunicado_em ? ', comunicado em ' + dataBR(x.comunicado_em) : '')
      + (fin(x.sim_custo_dentro) ? ', já simulado' : ', sem simulação')).join(' · ') + ' — o resultado da simulação e o porquê: perguntar_reforma', 'não está na campanha');
    sec('Reuniões', reu, ls => ls.map(x => dataBR(x.data_reuniao) + (x.hora ? ' ' + String(x.hora).slice(0, 5) : '') + ' · ' + valorCurto(x.titulo, 70) + ' · ' + situacao(x.status)).join(' | '), 'nenhuma');
    if (!trE.erro && trE.linhas.length) {
      const { linhas: trs = [] } = await q('transicoes?select=titulo,tipo,status,inicio,previsao_fim,padrinho&id=in.(' + trE.linhas.map(x => x.transicao_id).filter(Boolean).join(',') + ')');
      if (trs.length) partes.push('Transições: ' + trs.map(x => valorCurto(x.titulo, 60) + ' (' + situacao(x.tipo) + ', ' + situacao(x.status) + ', início ' + dataBR(x.inicio) + (x.previsao_fim ? ', previsão ' + dataBR(x.previsao_fim) : '') + (x.padrinho ? ', padrinho ' + x.padrinho : '') + ')').join(' · '));
    }
    if (!reg.erro && reg.linhas.length) partes.push('Regularizações: ' + reg.linhas.map(x => (x.campanha || 'regularização') + ' (' + situacao(x.status) + ', débitos ' + brl(x.total_debitos) + (x.prazo_final ? ', prazo ' + dataBR(x.prazo_final) : '') + ')').join(' · '));
    if (!prec.erro && prec.linhas.length) partes.push('Propostas de honorários: ' + prec.linhas.map(x => situacao(x.status) + ' em ' + dataBR(x.criado_em) + ' (' + brl(x.honorario) + '/mês' + (fin(x.taxa_unica) && +x.taxa_unica ? ' + ' + brl(x.taxa_unica) + ' de taxa' : '') + ')').join(' · '));
    if (!fat.erro && fat.linhas.length) partes.push('Faturáveis a cobrar: ' + fat.linhas.map(x => valorCurto(x.descricao, 60) + ' ' + brl(x.valor) + ' (' + dataBR(x.executado_em) + ')').join(' · '));
    if (!dre.erro && dre.linhas.length) partes.push('DRE: ' + dre.linhas.map(x => x.periodo).join(', '));
    if (!fr.erro && fr.linhas.length) partes.push('Fator R: acompanhada' + (fr.linhas.some(x => x.ativo === false) ? ' (inativa)' : ''));
    if (!cmp.erro && cmp.linhas.length) partes.push('Comparativo tributário: estudo gravado em ' + diaDoMomento(cmp.linhas[0].atualizado_em)
      + (cmp.linhas[0].atualizado_por ? ' por ' + (NOME_POR_EMAIL[String(cmp.linhas[0].atualizado_por).toLowerCase()] || cmp.linhas[0].atualizado_por) : '') + ' — ' + resumoDoResultado(cmp.linhas[0].resultado)
      + ' (os números, o porquê, o que falta e o "e se": comparativo)');
    // o que o vigia achou dela e ainda está aberto (desencontro, coisa parada)
    if (!vig.erro && vig.linhas.length) partes.push('O vigia (a conferir): ' + vig.linhas.map(x => valorCurto(x.titulo, 140) + (x.gravidade === 'alta' ? ' (URGENTE)' : '')
      + (x.detalhe ? ' — ' + valorCurto(x.detalhe, 180) : '') + ' · com ' + (x.responsavel || '—')).join(' | '));
    // o feed: as notícias que a IA disse que a alcançam (pelo cadastro: regime, atividade, cidade, obrigações, folha) — as
    // importantes primeiro e, dentro da importância, as que alcançam menos empresas (as específicas dela) antes das gerais
    if (!nots.erro && nots.linhas.length) {
      const qtd = x => (Array.isArray(x.clientes) ? x.clientes.length : 0), quando = x => String(x.publicada_em || x.coletada_em || '');
      const ord = [...nots.linhas].sort((a, b) => (PESO_RELEVANCIA[a.relevancia] ?? 2) - (PESO_RELEVANCIA[b.relevancia] ?? 2) || qtd(a) - qtd(b) || quando(b).localeCompare(quando(a)));
      const total = Math.max(nots.total || 0, nots.linhas.length), mostra = ord.slice(0, MAX_NOTICIAS_EMPRESA);
      partes.push('Notícias do feed que a alcançam (30 dias: ' + total + (total > mostra.length ? '; aqui as ' + mostra.length + ' primeiras' : '')
        + '; as importantes primeiro e, nelas, as que alcançam poucas empresas — as específicas dela — antes das gerais): '
        + mostra.map(x => diaDoMomento(x.publicada_em || x.coletada_em) + ' · ' + (ROTULO_RELEVANCIA[x.relevancia] || 'Pouco efeito')
          + ((x.setores || []).length ? ' · ' + x.setores.map(k => ROTULO_SETOR[k] || k).join(' e ') : '') + ' · ' + valorCurto(x.titulo, 140)
          + ' (alcança ' + (qtd(x) === 1 ? 'só ela' : qtd(x) + ' empresas') + ')' + (x.acao ? ' — o que fazer: ' + valorCurto(x.acao, 160) : '')
          + (x.prazo ? ' · prazo ' + dataBR(x.prazo) + (x.prazo_o_que ? ' (' + valorCurto(x.prazo_o_que, 120) + ')' : '') : '')).join(' | '));
    } else if (!nots.erro) partes.push('Notícias do feed que a alcançam (30 dias): nenhuma.');
    // a revisão do honorário (só os sócios veem)
    if (usuario.socio && !rev.erro && rev.linhas.length) {
      const r = rev.linhas[0];
      partes.push('Revisão do honorário (Precificação › Carteira): ' + (r.status === 'proposto' ? 'reajuste proposto' : situacao(r.status)) + ' em ' + diaDoMomento(r.atualizado_em || r.criado_em)
        + (fin(r.honorario_atual) ? ' · hoje ' + brl(r.honorario_atual) + (r.fonte_atual === 'conta_azul' ? ' (Conta Azul)' : '') : '') + (fin(r.honorario_sugerido) ? ' · motor ' + brl(r.honorario_sugerido) : '')
        + (fin(r.honorario_novo) ? ' · ' + (r.status === 'aceito' ? 'combinado ' : 'proposto ') + brl(r.honorario_novo) + (r.vigencia ? ' a partir de ' + String(r.vigencia).slice(5, 7) + '/' + String(r.vigencia).slice(0, 4) : '') : '')
        + (r.status === 'aceito' ? (r.aplicado_em ? ' · já no boleto desde ' + diaDoMomento(r.aplicado_em) : ' · ainda não entrou no boleto') : ''));
    }
    return partes.join('\n');
  }

  // pra quem não é sócio, a leitura com o filtro fixo (o vigia sem os achados só dos sócios) leva a nota: o que ficou de
  // fora não é "nenhum"
  async function consultar(e) {
    const r = await consultarTabela(e);
    const T = TABELAS[e && e.tabela];
    return T && T.fixoNaoSocio && T.notaNaoSocio && !usuario.socio && typeof r === 'string' && !r.startsWith('Sem acesso') ? r + '\n' + T.notaNaoSocio : r;
  }
  async function consultarTabela(e) {
    const m = montarConsulta(e || {}, { hoje });
    const { t, T } = m;
    if (T.socios && !usuario.socio) return 'Sem acesso: ' + T.rotulo + ' só os sócios veem.';
    const params = [...(T.fixoNaoSocio && !usuario.socio ? [T.fixoNaoSocio] : []), ...m.filtros, ...(m.arvore.length ? ['and=' + enc('(' + m.arvore.join(',') + ')')] : [])];
    const base = t + '?' + (params.length ? params.join('&') + '&' : '');
    const pk = (T.pk || 'id').split(',');
    const agruparEmpresa = e.agrupar ? colunaDaEmpresa(t, e.agrupar) : null;
    const agrupar = e.agrupar && !agruparEmpresa ? String(e.agrupar) : null;
    const somar = Array.isArray(e.somar) ? [...new Set(e.somar.map(String))].slice(0, 6) : [];
    if (agrupar && !T.cols.includes(agrupar)) throw new Error('não dá pra agrupar por "' + agrupar + '" em ' + t);
    const somaFora = somar.filter(c => !T.cols.includes(c));
    if (somaFora.length) throw new Error('coluna(s) que não são lidas em ' + t + ': ' + somaFora.join(', '));
    if (agrupar || agruparEmpresa || somar.length) {
      // todas as linhas que batem com os filtros (só as colunas da conta), em páginas de 1000, até 20 mil
      const cols = [...new Set([agrupar, agruparEmpresa ? 'cliente_id' : null, ...somar].filter(Boolean))];
      const linhas = [];
      for (let p = 0; p < 20; p++) {
        const r = await ler(base + 'select=' + cols.join(',') + '&order=' + pk.map(x => x + '.asc').join(',') + '&limit=1000&offset=' + p * 1000);
        linhas.push(...r.linhas);
        if (r.linhas.length < 1000) break;
        if (p === 19) return 'Linhas demais pra contar (mais de 20 mil): use filtros.';
      }
      const cad = agruparEmpresa ? await cadastroDe(linhas.map(l => l.cliente_id), [agruparEmpresa]) : null;
      const chaveDe = l => {
        if (agruparEmpresa) { const c = l.cliente_id ? cad.get(l.cliente_id) : null; const v = c ? c[agruparEmpresa] : null; return v == null || v === '' ? '(vazio)' : String(v); }
        const v = l[agrupar];
        if (PESSOA.has(agrupar)) return rotuloPessoa(v);   // "SAMUEL" e "Samuel" no mesmo grupo
        return v == null || v === '' ? '(vazio)' : typeof v === 'object' ? JSON.stringify(v) : String(v);
      };
      const grupos = new Map(); const tot = Object.fromEntries(somar.map(c => [c, 0]));
      linhas.forEach(l => {
        somar.forEach(c => { if (fin(l[c])) tot[c] += +l[c]; });
        if (agrupar || agruparEmpresa) {
          const k = chaveDe(l);
          const g = grupos.get(k) || { n: 0, s: Object.fromEntries(somar.map(c => [c, 0])) };
          g.n++; somar.forEach(c => { if (fin(l[c])) g.s[c] += +l[c]; });
          grupos.set(k, g);
        }
      });
      const r2 = v => Math.round(v * 100) / 100;
      let txt = T.rotulo + ' — ' + linhas.length + ' linha(s) com esses filtros' + (somar.length ? ' · total: ' + somar.map(c => c + ' = ' + r2(tot[c])).join(', ') : '');
      if (agrupar || agruparEmpresa) {
        const rotulos = agrupar === 'cliente_id' ? await cadastroDe([...grupos.keys()]) : new Map();
        const lista = [...grupos.entries()].sort((a, b) => b[1].n - a[1].n);
        txt += '\nPor ' + (agruparEmpresa ? 'empresa.' + agruparEmpresa : agrupar) + ' (' + lista.length + ' valor(es)):\n' + lista.slice(0, 60).map(([k, g]) => '- ' + (rotulos.get(k) ? rotulos.get(k).nome_principal + ' (' + k + ')' : k) + ': ' + g.n
          + (somar.length ? ' · ' + somar.map(c => c + ' ' + r2(g.s[c])).join(', ') : '')).join('\n') + (lista.length > 60 ? '\n… mais ' + (lista.length - 60) + ' valores' : '');
      }
      return txt;
    }
    const limite = Math.max(1, Math.min(200, Math.round(+e.limite || 50)));
    const inicio = Math.max(0, Math.round(+e.a_partir_de || 0));
    // a ordem pedida e, no fim, a chave da tabela: a página seguinte não pula nem repete linha
    const ord = [...m.ordem, ...pk.filter(x => !m.ordem.some(o => o.startsWith(x + '.'))).map(x => x + '.asc')].join(',');
    const { linhas, total } = await ler(base + 'select=' + m.colunas.join(',') + '&order=' + ord + '&limit=' + limite + '&offset=' + inicio, { contar: true });
    const tot = total == null ? inicio + linhas.length : total;
    if (!linhas.length) return T.rotulo + ' — nenhuma linha com esses filtros' + (inicio ? ' a partir da ' + (inicio + 1) + 'ª' : '') + ' (total: ' + tot + ').';
    const com = await comNomes(T, await comEmpresa(linhas, m.extras));
    // a saída tem tamanho: entram as linhas que cabem, e a primeira linha diz de onde seguir
    const corpo = []; let tam = 0;
    for (const l of com) { const s = '- ' + linhaTexto(l); if (corpo.length && tam + s.length > MAX_SAIDA) break; corpo.push(s); tam += s.length + 1; }
    const fim = inicio + corpo.length;
    return T.rotulo + ' — ' + tot + ' linha(s) com esses filtros; mostrando ' + (inicio + 1) + '–' + fim + (fim < tot ? ' (as seguintes: a_partir_de ' + fim + ')' : '') + ':\n' + corpo.join('\n');
  }

  // ---------- agenda ----------
  async function agenda(e) {
    const de = DATA.test(String(e.de || '')) ? String(e.de) : hoje;
    const ate = DATA.test(String(e.ate || '')) ? String(e.ate) : de;
    if (ate < de) return 'O fim ("ate") é antes do começo ("de").';
    const d0 = new Date(de + 'T00:00:00'), d1 = new Date(ate + 'T00:00:00');
    if ((d1 - d0) / 864e5 > 31) return 'Período longo demais: até 31 dias.';
    // o nome vai dentro de um filtro do banco: só letras, espaço, hífen e apóstrofo; da equipe, o nome dela
    const pedido = String(e.pessoa || '').replace(/[^\p{L} '-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 40);
    const todos = normalizarBusca(pedido) === 'todos';
    const nome = todos ? null : equipePorNome(pedido || usuario.nome || '') || pedido || usuario.nome || '';
    if (!todos && !nome) return 'Diga de quem é a agenda (ou "todos").';
    const foraDaEquipe = !todos && !equipePorNome(nome);
    const ehSocio = !todos && ['samuel', 'diego'].includes(normalizarBusca(nome));
    const filtroResp = todos ? '' : '&' + filtroPessoa(nome);
    const setor = e.setor ? '&setor=eq.' + enc(String(e.setor).toLowerCase()) : '';
    const comAtrasadas = e.atrasadas !== false;
    // atrasada é o que venceu antes de hoje (num período futuro, o que vence antes dele e depois de hoje não é atraso)
    const corteAtraso = de < hoje ? de : hoje;
    const cols = 'select=id,cliente_id,setor,titulo,responsavel,prazo,hora,status,prioridade';
    // as atrasadas: todas (até 5 mil), pro resumo contar tudo — a lista mostra só as primeiras
    async function atrasadasTodas() {
      const base = 'tarefas?' + cols + '&status=neq.concluida&prazo=lt.' + corteAtraso + filtroResp + setor + '&order=prazo.asc,id.asc&limit=1000';
      const p1 = await ler(base + '&offset=0', { contar: true });
      const ls = [...p1.linhas];
      const total = p1.total == null ? ls.length : p1.total;
      for (let p = 1; p < 5 && ls.length < Math.min(total, 5000); p++) {
        const r = await ler(base + '&offset=' + p * 1000);
        if (!r.linhas.length) break;
        ls.push(...r.linhas);
      }
      return { linhas: ls, total: Math.max(total, ls.length) };
    }
    const [noPeriodo, atrasadas, rotinas] = await Promise.all([
      ler('tarefas?' + cols + '&status=neq.concluida&prazo=gte.' + de + '&prazo=lte.' + ate + filtroResp + setor + '&order=prazo.asc,hora.asc.nullslast,id.asc&limit=400', { contar: true }),
      comAtrasadas ? atrasadasTodas() : Promise.resolve({ linhas: [], total: 0 }),
      ler('rotinas?select=id,setor,titulo,descricao,responsavel,periodicidade,dia_semana,dia_mes,dia_anual,dia_util,ultima_execucao,adiada_para&ativo=eq.true' + setor)
    ]);
    const [periodo, atras] = await Promise.all([comEmpresa(noPeriodo.linhas), comEmpresa(atrasadas.linhas)]);
    const PRIO = { alta: 0, media: 1, 'média': 1, baixa: 2 };
    const tarefaTxt = t => '  - ' + (t.hora ? String(t.hora).slice(0, 5) + ' · ' : '') + valorCurto(t.titulo, 110) + (t.empresa && t.cliente_id ? ' · ' + t.empresa : '') + ' · ' + t.setor
      + (todos ? ' · ' + (t.responsavel || 'sem responsável') : '') + ' · ' + situacao(t.status) + (t.prioridade ? ' · prioridade ' + situacao(t.prioridade) : '');
    const daPessoa = r => todos || (r.responsavel && (normalizarBusca(r.responsavel) === normalizarBusca(nome) || (ehSocio && normalizarBusca(r.responsavel) === 'ambos')));
    const linhas = [];
    linhas.push('Agenda de ' + (todos ? 'todos' : nome + (foraDaEquipe ? ' (nome fora da equipe atual: ' + EQUIPE.join(', ') + ')' : '')) + (de === ate ? ' em ' + DIAS[d0.getDay()] + ', ' + dataBR(de) : ' de ' + dataBR(de) + ' a ' + dataBR(ate)) + (e.setor ? ' (setor ' + e.setor + ')' : '') + ':');
    if (comAtrasadas) {
      const total = atrasadas.total;
      linhas.push('Atrasadas (prazo antes de ' + dataBR(corteAtraso) + '): ' + total);
      // muitas: o resumo de todas (por mês do prazo, tarefa, empresa, setor e pessoa), pra não tirar conclusão de uma amostra
      if (atras.length > 10) {
        const meses = contarPor(atras, t => ({ id: String(t.prazo).slice(0, 7), rotulo: String(t.prazo).slice(5, 7) + '/' + String(t.prazo).slice(0, 4) })).sort((a, b) => a.id.localeCompare(b.id));
        const porTarefa = contarPor(atras, t => ({ id: normalizarBusca(t.titulo).replace(/\s+/g, ' ').trim(), rotulo: valorCurto(t.titulo, 60) }));
        const porEmpresa = contarPor(atras, t => ({ id: t.cliente_id || '-', rotulo: t.cliente_id ? t.empresa : 'sem empresa' }));
        linhas.push('  resumo de ' + (atras.length < total ? 'as ' + atras.length + ' primeiras por prazo' : 'todas') + ':');
        linhas.push('  · por mês do prazo: ' + meses.map(g => g.rotulo + ' ' + g.n).join(' · '));
        linhas.push('  · por tarefa: ' + topo(porTarefa, 10));
        linhas.push('  · por empresa: ' + topo(porEmpresa, 10));
        linhas.push('  · por situação: ' + topo(contarPor(atras, t => ({ id: t.status || '—', rotulo: situacao(t.status) })), 6));
        const porSetor = contarPor(atras, t => ({ id: t.setor || '—', rotulo: t.setor || '—' }));
        if (porSetor.length > 1) linhas.push('  · por setor: ' + topo(porSetor, 10));
        if (todos) linhas.push('  · por pessoa: ' + topo(contarPor(atras, t => { const p = rotuloPessoa(t.responsavel); return { id: p, rotulo: p }; }), 10));
      }
      const mostrar = atras.slice().sort((a, b) => (PRIO[a.prioridade] ?? 3) - (PRIO[b.prioridade] ?? 3) || String(a.prazo).localeCompare(String(b.prazo))).slice(0, 25);
      if (total > mostrar.length) linhas.push('  as ' + mostrar.length + ' primeiras (prioridade alta antes, depois o prazo mais antigo):');
      mostrar.forEach(t => linhas.push(tarefaTxt(t).replace('  - ', '  - prazo ' + dataBR(t.prazo) + ' · ')));
      if (total > mostrar.length) linhas.push('  … mais ' + (total - mostrar.length) + ' atrasadas (no resumo acima)');
    }
    for (let d = new Date(d0); d <= d1; d.setDate(d.getDate() + 1)) {
      const s = ymd(d);
      const doDia = periodo.filter(t => String(t.prazo).slice(0, 10) === s).sort((a, b) => (PRIO[a.prioridade] ?? 3) - (PRIO[b.prioridade] ?? 3) || String(a.hora || '99').localeCompare(String(b.hora || '99')));
      // hoje, também a rotina que passou do dia dela sem ninguém marcar (a lista de hoje da Agenda)
      const rots = rotinas.linhas.filter(r => daPessoa(r) && (s === hoje ? rotinaDeHoje(r, d) : rotinaDoDia(r, d)));
      const fer = feriado(s);
      if (!doDia.length && !rots.length && !fer && de !== ate) continue;
      linhas.push(DIAS[d.getDay()] + ', ' + dataBR(s) + (s === hoje ? ' (hoje)' : '') + (fer ? ' (feriado: ' + fer + ')' : '') + ': ' + doDia.length + ' tarefa(s)' + (rots.length ? ', ' + rots.length + ' rotina(s)' : ''));
      doDia.forEach(t => linhas.push(tarefaTxt(t)));
      rots.forEach(r => linhas.push('  - rotina: ' + valorCurto(r.titulo || r.descricao, 90) + ' · ' + (r.setor || '—') + (todos && r.responsavel ? ' · ' + r.responsavel : '') + ' · ' + (rotinaFeita(r, d) ? 'feita' : 'a fazer')
        + (adiadaPraEste(r, d) ? ' (adiada pra este dia)' : s === hoje && rotinaParouEm(r, d) ? ' (ficou de ' + dataBR(ymd(rotinaParouEm(r, d))) + ')' : '')));
    }
    // a saída tem tamanho: o aviso do corte vai em cima, onde não é cortado
    const avisos = [];
    if ((noPeriodo.total || 0) > noPeriodo.linhas.length) avisos.push('o período tem ' + noPeriodo.total + ' tarefas e vieram ' + noPeriodo.linhas.length);
    let saida = [], tam = 0, cortadas = 0;
    for (const l of linhas) { if (tam + l.length > MAX_SAIDA) { cortadas++; continue; } saida.push(l); tam += l.length + 1; }
    if (cortadas) avisos.push(cortadas + ' linha(s) não couberam');
    if (avisos.length) saida.splice(1, 0, '(Lista incompleta: ' + avisos.join('; ') + ' — use um período menor, uma pessoa ou um setor.)');
    return saida.join('\n');
  }

  // a Reforma responde uma vez por pergunta (cada pergunta lá conta no limite do dia dela)
  let reformaUsada = false;
  async function perguntar_reforma(e) {
    const pergunta = String(e.pergunta || '').trim();
    if (!pergunta) return 'Escreva a pergunta pra Reforma.';
    if (!perguntarReforma) return 'O assistente da Reforma não está disponível agora.';
    if (reformaUsada) return 'A Reforma já respondeu nesta pergunta: use a resposta que veio (uma consulta à Reforma por pergunta).';
    reformaUsada = true;
    const r = await perguntarReforma(pergunta.slice(0, 2000));
    // pra cruzar com outros dados, volta como texto — salvo se o tempo da pergunta está acabando: aí vai direto. Pedida
    // junto com outra ferramenta, também volta como texto (o comoTexto): nos dois casos, com o recado de manter as fontes
    // e a última linha, "Base da resposta" (de onde veio: o curso ou fontes de fora — quem escreve é a função da Reforma)
    const comoTexto = 'Resposta do assistente da Reforma — ao usar, mantenha as fontes dele entre colchetes exatamente como vieram ([regra CODIGO], [CODIGO, onde]): na tela elas viram links.'
      + ' Mantenha também a última linha dele ("Base da resposta: …") como veio, no fim da sua resposta.\n' + r.texto;
    if (e.devolver_direto === false && !deveFinalizar()) return comoTexto;
    return { final: true, texto: r.texto, cortada: !!r.cortada, comoTexto };
  }

  // ---------- as propostas de ação: nada muda aqui — a tela mostra o cartão e a pessoa confirma (e pode desfazer) ----------
  // A proposta leva só o que identifica (ids, a pessoa, os campos da tarefa nova); a tela lê de novo o que vai mostrar.
  // Uma por pergunta
  let proposta = null;
  const jaProposto = () => (proposta ? 'Já há uma proposta nesta pergunta (uma por pergunta): diga na resposta o que a tela vai mostrar.' : null);
  const registrar = a => { proposta = a; try { aoPropor(a); } catch (e) { /* quem chama não guardou */ } };
  const idsDe = v => (Array.isArray(v) ? v : v == null ? [] : [v]).map(String).filter(x => UUID.test(x));
  const plural = (n, um, varios) => n + ' ' + (n === 1 ? um : varios);

  // as tarefas abertas que a pessoa disse: ids, ou empresa, pessoa (o responsável de agora) e/ou parte do título; prazo,
  // setor e "atrasadas" afinam. → { linhas, total } ou { erro }
  async function tarefasDoPedido(e, colunas) {
    const f = ['status=neq.concluida'];
    let criterio = false;
    const ids = idsDe(e.ids);
    if (Array.isArray(e.ids) && e.ids.length && !ids.length) return { erro: 'Esses ids não são de tarefas (use os de consultar).' };
    if (ids.length) { if (ids.length > 300) return { erro: 'Até 300 tarefas por vez.' }; f.push('id=in.(' + ids.join(',') + ')'); criterio = true; }
    if (e.empresa && String(e.empresa).trim()) { const a = await acharEmpresa(e.empresa); if (a.erro) return { erro: a.erro }; f.push('cliente_id=eq.' + a.id); criterio = true; }
    if (e.pessoa && String(e.pessoa).trim()) {
      const nome = equipePorNome(String(e.pessoa));
      if (!nome) return { erro: 'Pessoa fora da equipe (' + EQUIPE.join(', ') + ').' };
      f.push(filtroPessoa(nome)); criterio = true;
    }
    if (e.titulo && String(e.titulo).trim()) { f.push('titulo=ilike.' + enc('*' + semCuringa(String(e.titulo).trim().slice(0, 120)) + '*')); criterio = true; }
    if (!criterio) return { erro: 'Diga quais tarefas: ids, empresa, pessoa ou parte do título (prazo, setor e "atrasadas" afinam).' };
    if (e.setor) f.push('setor=eq.' + enc(String(e.setor).toLowerCase()));
    if (DATA.test(String(e.prazo_de || ''))) f.push('prazo=gte.' + e.prazo_de);
    if (DATA.test(String(e.prazo_ate || ''))) f.push('prazo=lte.' + e.prazo_ate);
    if (e.atrasadas === true) f.push('prazo=lt.' + hoje);
    const { linhas, total } = await ler('tarefas?select=' + colunas + '&' + f.join('&') + '&order=prazo.asc.nullslast,id.asc&limit=300', { contar: true });
    return { linhas, total: total || 0 };
  }

  // a lista das tarefas da proposta, pro modelo (as 12 primeiras)
  const listaTarefas = com => com.slice(0, 12).map(t => '- ' + valorCurto(t.titulo, 80) + (t.cliente_id ? ' · ' + t.empresa : '') + ' · prazo ' + dataBR(t.prazo) + ' · ' + (t.responsavel || 'sem responsável')).join('\n')
    + (com.length > 12 ? '\n… e mais ' + (com.length - 12) : '');
  // quem pagou, quem está devendo e quem costuma atrasar (22/12/2026): os boletos com o que o Conta Azul diz de cada um
  async function pagamentos_dos_clientes(e) {
    const x = e && typeof e === 'object' ? e : {};
    const comp = String(x.competencia || '').trim(), qual = String(x.empresa || '').trim();
    if (comp && !COMPETENCIA_ISO.test(comp)) return "A competência vai em 'AAAA-MM' (a de novembro, 2026-11, vence em dezembro).";
    let empresa = null;
    if (qual) {
      const a = await acharEmpresa(/^(esta|essa|ela|aberta)$/i.test(qual) ? '' : qual);
      if (a.erro) return a.erro;
      empresa = a.id;
    }
    // todos os que servem, em páginas de 1000
    const base = 'cobrancas_mensais?select=' + COLUNAS_DOS_BOLETOS + (empresa ? '&cliente_id=eq.' + empresa : '') + (comp ? '&competencia=eq.' + comp : '') + '&order=competencia.asc,id.asc&limit=1000';
    const boletos = [];
    try {
      for (let p = 0; p < 20; p++) {
        const { linhas } = await ler(base + '&offset=' + p * 1000);
        boletos.push(...linhas);
        if (linhas.length < 1000) break;
      }
    } catch (err) {
      if (!/ca_situacao/.test(String((err && err.message) || ''))) throw err;
      return 'O sistema ainda não compara os boletos com o Conta Azul: diga isso na resposta (a situação de cada boleto está na tela Boletos, e a inadimplência, nos Relatórios Vivos).';
    }
    const cad = await cadastroDe([...boletos.map(b => b.cliente_id), ...(empresa ? [empresa] : [])]);
    const nomeDe = id => (cad.get(id) || {}).nome_principal || '(cadastro não encontrado)';
    if (empresa) return textoDaEmpresa(nomeDe(empresa), boletos, hoje) + (boletos.length ? RESSALVA : '');
    if (comp) return textoDoMes(comp, boletos, { nomeDe, hoje }) + (boletos.length ? RESSALVA : '');
    // quem já saiu da carteira sai com o dia da saída
    const saidas = new Map(), ids = [...new Set(boletos.map(b => b.cliente_id).filter(i => UUID.test(String(i))))];
    for (let i = 0; i < ids.length; i += 80) {
      const { linhas } = await ler('carteira_info?select=cliente_id,saida&cliente_id=in.(' + ids.slice(i, i + 80).join(',') + ')');
      linhas.forEach(k => { if (k.saida && String(k.saida).slice(0, 10) <= hoje) saidas.set(k.cliente_id, String(k.saida).slice(0, 10)); });
    }
    return textoDeQuemDeve(boletos, { nomeDe, hoje, saiuEm: id => saidas.get(id) || '' }) + RESSALVA;
  }

  // a mensagem no histórico (20/10/2026): a da pessoa, numa linha, até 1000 caracteres (a regra da tela, limparMensagem)
  const comMsg = (acao, m) => (m ? { ...acao, mensagem: m } : acao);
  const avisoMsg = m => (m ? '\nCom a mensagem no histórico de cada uma (a pessoa confere e edita no cartão): “' + m + '”' : '');

  async function propor_concluir_tarefas(e) {
    const ja = jaProposto(); if (ja) return ja;
    const sel = await tarefasDoPedido(e, 'id,cliente_id,titulo,responsavel,prazo');
    if (sel.erro) return sel.erro;
    const { linhas, total } = sel;
    if (!linhas.length) return 'Nenhuma tarefa aberta com esses critérios — nada foi proposto.';
    if (total > 300) return 'São ' + total + ' tarefas abertas com esses critérios: afine (prazo, empresa, título) até 300 — nada foi proposto.';
    const m = limparMensagem(e.mensagem);
    registrar(comMsg({ tipo: 'concluir_tarefas', ids: linhas.map(t => String(t.id)) }, m));
    const com = await comEmpresa(linhas);
    return 'Proposta pronta: a tela mostra ' + plural(linhas.length, 'tarefa', 'tarefas') + ' com o botão "Concluir" (a pessoa confirma e pode desmarcar alguma). Nada foi concluído ainda.\n'
      + listaTarefas(com) + avisoMsg(m) + '\nNa resposta: uma frase dizendo o que será concluído quando ela confirmar' + (m ? ', com a mensagem no histórico' : '') + ' (não diga que já foi).';
  }

  // só a mensagem no histórico, sem concluir nem mudar nada (o "Registrar andamento" da Agenda)
  async function propor_registrar_historico(e) {
    const ja = jaProposto(); if (ja) return ja;
    const m = limparMensagem(e.mensagem);
    if (!m) return 'Diga a mensagem que vai no histórico (o que a pessoa pediu pra registrar) — nada foi proposto.';
    const sel = await tarefasDoPedido(e, 'id,cliente_id,titulo,responsavel,prazo');
    if (sel.erro) return sel.erro;
    const { linhas, total } = sel;
    if (!linhas.length) return 'Nenhuma tarefa aberta com esses critérios — nada foi proposto.';
    if (total > 300) return 'São ' + total + ' tarefas abertas com esses critérios: afine (prazo, empresa, título) até 300 — nada foi proposto.';
    registrar({ tipo: 'registrar_historico', ids: linhas.map(t => String(t.id)), mensagem: m });
    const com = await comEmpresa(linhas);
    return 'Proposta pronta: a tela mostra a mensagem (dá pra editar) e ' + plural(linhas.length, 'tarefa', 'tarefas') + ' com o botão "Registrar" (a pessoa confirma e pode desmarcar alguma). Nada foi gravado ainda, e nenhuma tarefa muda.\n'
      + 'A mensagem: “' + m + '”\n' + listaTarefas(com) + '\nNa resposta: uma frase dizendo o que vai pro histórico quando ela confirmar (não diga que já foi).';
  }

  // remarcar, passar pra outra pessoa, mudar a prioridade: a mesma regra da tela (assets/js/tarefas-acoes.js) separa o que
  // muda em cada uma; as de admissão, rescisão e alvará ficam de fora do prazo e do responsável (o banco refaz os dois a
  // partir da ficha de origem; só a prioridade muda nelas)
  async function propor_alterar_tarefas(e) {
    const ja = jaProposto(); if (ja) return ja;
    const mudar = {};
    const np = e.novo_prazo != null ? String(e.novo_prazo).trim() : '';
    if (np) {
      const d = new Date(np + 'T12:00:00Z');
      if (!DATA.test(np) || isNaN(d) || d.toISOString().slice(0, 10) !== np) return 'O novo prazo vai em AAAA-MM-DD (uma data que existe).';
      mudar.prazo = np;
    }
    const nr = e.novo_responsavel != null ? String(e.novo_responsavel).trim() : '';
    if (nr) {
      const n = normalizarBusca(nr) === 'ambos' ? 'Ambos' : equipePorNome(nr);
      if (!n) return 'Novo responsável fora da equipe (' + EQUIPE.join(', ') + ', ou Ambos — Samuel e Diego).';
      mudar.responsavel = n;
    }
    const npr = e.nova_prioridade != null ? normalizarBusca(String(e.nova_prioridade)).trim() : '';
    if (npr) {
      const p = npr === 'urgente' ? 'alta' : npr;
      if (!PRIORIDADES.includes(p)) return 'A prioridade é alta, media ou baixa.';
      mudar.prioridade = p;
    }
    if (!Object.keys(mudar).length) return 'Diga o que muda: novo_prazo (AAAA-MM-DD), novo_responsavel e/ou nova_prioridade.';
    const sel = await tarefasDoPedido(e, 'id,cliente_id,titulo,responsavel,prazo,prioridade,origem,obrigacao_id,admissao_id,rescisao_id,alvara_id');
    if (sel.erro) return sel.erro;
    const { linhas, total } = sel;
    if (!linhas.length) return 'Nenhuma tarefa aberta com esses critérios — nada foi proposto.';
    if (total > 300) return 'São ' + total + ' tarefas abertas com esses critérios: afine (prazo, empresa, título) até 300 — nada foi proposto.';
    const daFicha = linhas.filter(t => ficaDeFora(t, mudar));
    const mudam = linhas.filter(t => !ficaDeFora(t, mudar) && mudancaDe(t, mudar));
    const iguais = linhas.length - daFicha.length - mudam.length;
    const telas = [...new Set(daFicha.map(t => ficaDeFora(t, mudar).tela))];
    const fora = daFicha.length ? plural(daFicha.length, 'tarefa', 'tarefas') + ' de ' + [...new Set(daFicha.map(t => ficaDeFora(t, mudar).nome))].join(', ')
      + (daFicha.length === 1 ? ' fica' : ' ficam') + ' de fora: o prazo e o responsável vêm da ficha de origem — muda na tela ' + telas.join(', ') + '.' : '';
    const ja2 = iguais ? plural(iguais, 'tarefa já está', 'tarefas já estão') + ' assim.' : '';
    if (!mudam.length) return [fora, ja2, 'Nada foi proposto.'].filter(Boolean).join(' ');
    const msgH = limparMensagem(e.mensagem);
    registrar(comMsg({ tipo: 'alterar_tarefas', ids: mudam.map(t => String(t.id)), mudar }, msgH));
    const com = await comEmpresa(mudam);
    const PRIO = { alta: 'alta', media: 'média', baixa: 'baixa' };
    const comoFica = t => { const d = mudancaDe(t, mudar) || {};
      return ['prazo' in d ? 'prazo ' + (t.prazo ? dataBR(t.prazo) : 'sem prazo') + ' → ' + dataBR(d.prazo) : null, 'responsavel' in d ? (t.responsavel || 'sem responsável') + ' → ' + d.responsavel : null,
        'prioridade' in d ? 'prioridade ' + (PRIO[t.prioridade] || t.prioridade || '—') + ' → ' + PRIO[d.prioridade] : null].filter(Boolean).join(' · '); };
    // o "amanhã" de sexta cai no sábado: a resposta avisa (a tela também mostra o dia da semana)
    const dsem = mudar.prazo ? new Date(mudar.prazo + 'T12:00:00Z').getUTCDay() : null;
    const fds = dsem === 6 ? 'sábado' : dsem === 0 ? 'domingo' : null;
    // o responsável novo nas que nascem de obrigação ou de tarefa recorrente: a próxima vem com o de lá
    const px = proximasNascemCom(mudam, mudar);
    const proximas = [px.obrigacao ? px.obrigacao + (px.obrigacao === 1 ? ' vem' : ' vêm') + ' de obrigação fiscal: a próxima nasce com o responsável da obrigação — pra ficar com ' + mudar.responsavel + ' de vez, troque na tela Obrigações fiscais (lá a troca leva as abertas junto)' : null,
      px.recorrente ? px.recorrente + (px.recorrente === 1 ? ' vem' : ' vêm') + ' de tarefa recorrente: a próxima nasce com o responsável de lá — pra ficar de vez, troque em Tarefas recorrentes do setor' : null].filter(Boolean);
    return 'Proposta pronta: a tela mostra ' + plural(mudam.length, 'tarefa', 'tarefas') + ' com o antes e o depois e o botão pra confirmar (a pessoa pode desmarcar alguma; depois, "Desfazer"). Nada mudou ainda.\n'
      + com.slice(0, 12).map(t => '- ' + valorCurto(t.titulo, 80) + (t.cliente_id ? ' · ' + t.empresa : '') + ' · ' + comoFica(t)).join('\n')
      + (mudam.length > 12 ? '\n… e mais ' + (mudam.length - 12) : '') + (ja2 ? '\n' + ja2 : '') + (fora ? '\n' + fora : '') + avisoMsg(msgH)
      + (fds ? '\nAtenção: o novo prazo (' + dataBR(mudar.prazo) + ') cai num ' + fds + ' — diga isso na resposta.' : '')
      + (proximas.length ? '\nDas que mudam, ' + proximas.join('; ') + '. Diga isso numa frase na resposta.' : '')
      + '\nNa resposta: uma frase dizendo o que muda quando ela confirmar (não diga que já mudou)' + (fora ? ' e o que fica de fora' : '') + '.';
  }

  async function propor_marcar_pago(e) {
    const ja = jaProposto(); if (ja) return ja;
    const f = ['status=in.(a_emitir,emitido,enviado)'];
    let criterio = false;
    const ids = idsDe(e.ids);
    if (Array.isArray(e.ids) && e.ids.length && !ids.length) return 'Esses ids não são de boletos (use os de consultar).';
    if (ids.length) { if (ids.length > 100) return 'Até 100 boletos por vez.'; f.push('id=in.(' + ids.join(',') + ')'); criterio = true; }
    const nomes = (Array.isArray(e.empresas) ? e.empresas : e.empresas ? [e.empresas] : []).map(String).filter(s => s.trim()).slice(0, 20);
    if (nomes.length) {
      const cli = [];
      for (const n of nomes) { const a = await acharEmpresa(n); if (a.erro) return a.erro; cli.push(a.id); }
      f.push('cliente_id=in.(' + [...new Set(cli)].join(',') + ')'); criterio = true;
    }
    if (!criterio) return 'Diga quais boletos: a empresa (uma ou várias) e a competência, ou os ids.';
    if (e.competencia) { if (!/^\d{4}-\d{2}$/.test(String(e.competencia))) return "A competência vai em 'AAAA-MM'."; f.push('competencia=eq.' + e.competencia); }
    const { linhas, total } = await ler('cobrancas_mensais?select=id,cliente_id,competencia,valor,itens_extras,vencimento,status&' + f.join('&') + '&order=competencia.desc,id.asc&limit=100', { contar: true });
    if (!linhas.length) return 'Nenhum boleto em aberto (a emitir, emitido ou enviado) com esses critérios — nada foi proposto.';
    if ((total || 0) > 100) return 'São ' + total + ' boletos em aberto com esses critérios: afine (empresa, competência) até 100 — nada foi proposto.';
    registrar({ tipo: 'marcar_pago', ids: linhas.map(b => String(b.id)) });
    const com = await comEmpresa(linhas);
    return 'Proposta pronta: a tela mostra ' + plural(linhas.length, 'boleto', 'boletos') + ' com o botão "Marcar como pago" (a pessoa confirma e pode desmarcar algum). Nada mudou ainda.\n'
      + com.map(b => '- ' + b.empresa + ' · ' + b.competencia + ' · ' + valorDoBoleto(b) + ' · vence ' + dataBR(b.vencimento) + ' · ' + situacao(b.status)).join('\n')
      + '\nNa resposta: uma frase dizendo o que será marcado como pago quando ela confirmar (não diga que já foi).';
  }

  // o valor do boleto é o total, como a grade da tela Boletos mostra: a mensalidade e os extras que estão nele (o tirado do
  // boleto não) — a mensalidade sozinha (o valor) deixava de fora o adicional anual e o que veio do Conta Azul
  const valorDoBoleto = b => { const t = totalDoBoleto(b); return brl(t) + (centavos(t) !== centavos(b.valor) ? ' (com os extras)' : ''); };

  // os boletos pra frente (07/11/2026, o Samuel: "o vigia avisar como fez mas o assistente poder fazer essa alteração, é
  // muito simples"): emitido ou enviado, como a grade da tela Boletos e o cartão do vigia (avancarBoletos); todos de uma
  // competência valem ("todos os boletos foram emitidos")
  const ANTES_DE = { emitido: ['a_emitir'], enviado: ['a_emitir', 'emitido'] };
  async function propor_avancar_boletos(e) {
    const ja = jaProposto(); if (ja) return ja;
    const nova = String(e.situacao || '');
    if (!ANTES_DE[nova]) return "A situação vai em 'emitido' ou 'enviado' (pago é propor_marcar_pago).";
    const f = ['status=in.(' + ANTES_DE[nova].join(',') + ')'];
    let criterio = false;
    const ids = idsDe(e.ids);
    if (Array.isArray(e.ids) && e.ids.length && !ids.length) return 'Esses ids não são de boletos (use os de consultar).';
    if (ids.length) { if (ids.length > 300) return 'Até 300 boletos por vez.'; f.push('id=in.(' + ids.join(',') + ')'); criterio = true; }
    const nomes = (Array.isArray(e.empresas) ? e.empresas : e.empresas ? [e.empresas] : []).map(String).filter(s => s.trim()).slice(0, 20);
    if (nomes.length) {
      const cli = [];
      for (const n of nomes) { const a = await acharEmpresa(n); if (a.erro) return a.erro; cli.push(a.id); }
      f.push('cliente_id=in.(' + [...new Set(cli)].join(',') + ')'); criterio = true;
    }
    if (e.competencia) { if (!/^\d{4}-\d{2}$/.test(String(e.competencia))) return "A competência vai em 'AAAA-MM'."; f.push('competencia=eq.' + e.competencia); criterio = true; }
    if (!criterio) return 'Diga quais boletos: a competência (todos os dela), a empresa (uma ou várias) ou os ids.';
    const quais = nova === 'emitido' ? 'a emitir' : 'a emitir ou emitido';
    const { linhas, total } = await ler('cobrancas_mensais?select=id,cliente_id,competencia,valor,itens_extras,vencimento,status&' + f.join('&') + '&order=competencia.desc,id.asc&limit=300', { contar: true });
    if (!linhas.length) return 'Nenhum boleto ' + quais + ' com esses critérios — nada foi proposto (os que já estão ' + nova + ' ou mais à frente ficam como estão).';
    if ((total || 0) > 300) return 'São ' + total + ' boletos ' + quais + ' com esses critérios: afine (empresa, competência) até 300 — nada foi proposto.';
    registrar({ tipo: 'avancar_boletos', situacao: nova, ids: linhas.map(b => String(b.id)) });
    const com = await comEmpresa(linhas);
    const soma = linhas.reduce((s, b) => s + centavos(totalDoBoleto(b)), 0) / 100;
    return 'Proposta pronta: a tela mostra ' + plural(linhas.length, 'boleto', 'boletos') + ' (' + brl(soma) + ', o total dos boletos, com os extras) com o botão "Marcar como ' + nova + '" (a pessoa confirma e pode desmarcar algum; depois, "Desfazer"). Nada mudou ainda.\n'
      + com.slice(0, 15).map(b => '- ' + b.empresa + ' · ' + b.competencia + ' · ' + valorDoBoleto(b) + ' · vence ' + dataBR(b.vencimento) + ' · ' + situacao(b.status)).join('\n')
      + (com.length > 15 ? '\n… e mais ' + (com.length - 15) : '')
      + '\nNa resposta: uma frase dizendo o que passa pra ' + nova + ' quando ela confirmar (não diga que já passou).';
  }

  const SETORES_TAREFA = ['clientes', 'dp', 'fiscal', 'contabil', 'societario', 'financeiro', 'comercial', 'irpf', 'gestao', 'geral'];
  async function propor_criar_tarefa(e) {
    const ja = jaProposto(); if (ja) return ja;
    const titulo = String(e.titulo || '').replace(/\s+/g, ' ').trim().slice(0, 200);
    if (!titulo) return 'Diga o que precisa ser feito (o título da tarefa).';
    let responsavel = null;
    if (e.responsavel && String(e.responsavel).trim()) { responsavel = equipePorNome(String(e.responsavel)); if (!responsavel) return 'Responsável fora da equipe (' + EQUIPE.join(', ') + ').'; }
    let prazo = null;
    if (e.prazo) { const p = String(e.prazo); if (!DATA.test(p) || isNaN(new Date(p + 'T12:00:00Z'))) return 'O prazo vai em AAAA-MM-DD.'; prazo = p; }
    const setor = e.setor ? String(e.setor).toLowerCase() : 'geral';
    if (!SETORES_TAREFA.includes(setor)) return 'Setor: ' + SETORES_TAREFA.join(', ') + '.';
    const prioridade = ['alta', 'media', 'baixa'].includes(e.prioridade) ? e.prioridade : 'media';
    let empresa = null;
    if (e.empresa && String(e.empresa).trim()) {
      const a = await acharEmpresa(e.empresa);
      if (a.erro) return a.erro;
      const { linhas } = await ler('clientes?select=id,nome_principal&id=eq.' + a.id);
      if (!linhas[0]) return 'Nenhuma empresa no cadastro com o id ' + a.id + '.';
      empresa = { id: String(linhas[0].id), nome: linhas[0].nome_principal };
    }
    const descricao = e.descricao && String(e.descricao).trim() ? String(e.descricao).trim().slice(0, 1000) : null;
    registrar({ tipo: 'criar_tarefa', tarefa: { titulo, responsavel, prazo, setor, prioridade, descricao, empresa } });
    return 'Proposta pronta: a tela mostra a tarefa já preenchida (' + titulo + (responsavel ? ' · ' + responsavel : ' · sem responsável') + ' · prazo ' + (prazo ? dataBR(prazo) : 'hoje') + ' · ' + setor
      + (empresa ? ' · ' + empresa.nome : '') + ') com o botão "Criar tarefa": a pessoa confere, ajusta se quiser e cria. Nada foi criado ainda. Na resposta: uma frase (não diga que já foi criada).';
  }

  // ---------- a mensagem no chat da equipe: a tela mostra (dá pra editar) e a pessoa envia, em nome dela ----------
  // Quem recebe: alguém da equipe com login (a conversa a dois, que a tela abre se não existe), o grupo de todos
  // ("Escritório") ou outro grupo pelo nome — a tela procura entre os grupos de quem pede: aqui o chat não é lido. Os
  // arquivos: só os que buscar_arquivos trouxe nesta pergunta, pelo nome; vai o link do Drive (o arquivo fica lá)
  const EMAIL_DE = new Map(Object.entries(NOME_POR_EMAIL).map(([e, n]) => [normalizarBusca(n), e]));
  const GRUPO_TODOS = new Set(['escritorio', 'o escritorio', 'grupo do escritorio', 'grupo escritorio', 'todos', 'todo mundo', 'a equipe', 'equipe', 'pessoal', 'geral']);
  const SOCIOS_TXT = new Set(['ambos', 'os socios', 'socios', 'os dois socios']);
  async function propor_enviar_mensagem(e) {
    const ja = proposta && proposta.tipo !== 'arquivos' ? jaProposto() : null; if (ja) return ja;
    const pedidos = (Array.isArray(e.para) ? e.para : e.para ? [e.para] : []).map(x => String(x).replace(/\s+/g, ' ').trim()).filter(Boolean);
    if (!pedidos.length) return 'Diga pra quem vai a mensagem: alguém da equipe, "Escritório" (o grupo de todos) ou o nome de um grupo do chat.';
    if (pedidos.length > 6) return 'Até 6 destinos por mensagem.';
    const eu = String(usuario.email || '').toLowerCase();
    const para = [], chaves = new Set();
    const pessoa = (email, nome) => { if (email === eu) return 'A mensagem é sua: não dá pra mandar pra você mesmo.'; if (!chaves.has(email)) { chaves.add(email); para.push({ email, nome }); } return null; };
    for (const p of pedidos) {
      const n = normalizarBusca(p).trim();
      if (GRUPO_TODOS.has(n)) { if (!chaves.has('g:escritorio')) { chaves.add('g:escritorio'); para.push({ grupo: 'escritorio', nome: 'Escritório' }); } continue; }
      if (SOCIOS_TXT.has(n)) { ['Samuel', 'Diego'].forEach(s => { const em = EMAIL_DE.get(normalizarBusca(s)); if (em && em !== eu) pessoa(em, s); }); continue; }
      const nome = equipePorNome(p);
      if (nome) {
        const email = EMAIL_DE.get(normalizarBusca(nome));
        if (!email) return nome + ' não tem login no sistema: não está no chat. Diga isso na resposta (dá pra deixar uma tarefa pra ela).';
        const erro = pessoa(email, nome); if (erro) return erro;
        continue;
      }
      // outro grupo, pelo nome (sem o "grupo" da frente): a tela procura entre os de quem pede
      const g = p.replace(/^(o\s+)?grupo\s+(d[oa]s?\s+)?/i, '').trim().slice(0, 80);
      if (!g) return 'Diga o nome do grupo.';
      if (!chaves.has('g:' + normalizarBusca(g))) { chaves.add('g:' + normalizarBusca(g)); para.push({ grupo: g, nome: g }); }
    }
    if (!para.length) return 'Não sobrou ninguém pra receber (a mensagem é sua: não vai pra você mesmo).';
    const texto = String(e.texto || '').replace(/\r\n/g, '\n').replace(/[ \t]+\n/g, '\n').trim().slice(0, 4000);
    if (!texto) return 'Escreva a mensagem (como a pessoa escreveria).';
    const nomes = (Array.isArray(e.arquivos) ? e.arquivos : e.arquivos ? [e.arquivos] : []).map(x => String(x).trim()).filter(Boolean);
    if (nomes.length > 10) return 'Até 10 arquivos por mensagem.';
    const arquivos = [];
    for (const nome of nomes) {
      if (!vistosNoDrive.size) return 'Pra mandar arquivo, chame buscar_arquivos antes (a mensagem leva o link do Drive) — nada foi proposto.';
      const k = normalizarBusca(nome).trim();
      let lista = vistosNoDrive.get(k);
      if (!lista) { const parecidos = [...vistosNoDrive.keys()].filter(x => x.includes(k) || k.includes(x)); if (parecidos.length === 1) lista = vistosNoDrive.get(parecidos[0]); }
      if (!lista) return 'O arquivo "' + nome.slice(0, 120) + '" não veio nas buscas desta pergunta (vieram: ' + [...new Set([...vistosNoDrive.values()].map(l => l[0].nome))].slice(0, 12).join('; ')
        + '). Use o nome exatamente como veio — nada foi proposto.';
      const x = lista.find(i => linkDrive(i.link));
      if (!x) return 'O arquivo "' + lista[0].nome + '" não tem link do Drive: não dá pra mandar por aqui — nada foi proposto.';
      if (!arquivos.some(a => a.link === linkDrive(x.link))) arquivos.push({ nome: String(x.nome).slice(0, 200), link: linkDrive(x.link), pasta: String(x.pasta || '').slice(0, 300) });
    }
    registrar({ tipo: 'enviar_mensagem', para, texto, ...(arquivos.length ? { arquivos } : {}) });
    const quem = para.map(d => d.grupo ? 'o grupo ' + d.nome : d.nome);
    return 'Proposta pronta: a tela mostra a mensagem pra ' + (quem.length > 1 ? quem.slice(0, -1).join(', ') + ' e ' + quem[quem.length - 1] : quem[0])
      + (arquivos.length ? ', com o link do Drive de ' + plural(arquivos.length, 'arquivo', 'arquivos') + ' (' + arquivos.map(a => a.nome).join('; ') + ')' : '')
      + ', com o botão "Enviar": a pessoa confere, pode editar e envia em nome dela. Nada foi enviado ainda.'
      + (para.some(d => d.grupo && d.grupo !== 'escritorio') ? ' O grupo a tela procura entre os grupos dela no chat.' : '')
      + '\nNa resposta: uma frase dizendo que a mensagem está pronta pra ela conferir e enviar (não diga que já foi; não repita o texto da mensagem).';
  }

  async function propor_revisao_atrasadas(e) {
    const ja = jaProposto(); if (ja) return ja;
    const pedida = e.pessoa && String(e.pessoa).trim() ? String(e.pessoa) : null;
    const nome = pedida ? equipePorNome(pedida) : usuario.nome ? equipePorNome(usuario.nome) : null;
    if (!nome) return pedida ? 'Pessoa fora da equipe (' + EQUIPE.join(', ') + ').' : 'Diga de quem são as atrasadas (alguém da equipe).';
    const { total } = await ler('tarefas?select=id&status=neq.concluida&prazo=lt.' + hoje + '&' + filtroPessoa(nome) + '&limit=1', { contar: true });
    if (!total) return nome + ' não tem tarefa atrasada — nada a revisar.';
    registrar({ tipo: 'revisar_atrasadas', pessoa: nome });
    return 'Proposta pronta: a tela mostra a revisão das ' + plural(total, 'atrasada', 'atrasadas') + ' de ' + nome + ' — grupo por grupo, a pessoa marca o que já foi feito. Nada muda sem ela. Na resposta: uma frase convidando.';
  }

  // o cartão do vigia: de alguém (sem: quem pergunta), de todos, de um setor — a tela lê de novo, com o login da pessoa
  const SETORES_VIGIA = ['dp', 'fiscal', 'contabil', 'financeiro', 'comercial', 'societario', 'irpf', 'gestao', 'clientes', 'geral'];
  async function propor_ver_vigia(e) {
    const ja = jaProposto(); if (ja) return ja;
    const pedida = e.pessoa && String(e.pessoa).trim() ? String(e.pessoa).trim() : null;
    const todos = !!pedida && normalizarBusca(pedida) === 'todos';
    const nome = todos ? null : pedida ? equipePorNome(pedida) : usuario.nome ? equipePorNome(usuario.nome) : null;
    if (pedida && !todos && !nome) return 'Pessoa fora da equipe (' + EQUIPE.join(', ') + ').';
    const setor = e.setor ? String(e.setor).toLowerCase() : null;
    if (setor && !SETORES_VIGIA.includes(setor)) return 'Setor: ' + SETORES_VIGIA.join(', ') + '.';
    const f = ['situacao=eq.aberto', ...(usuario.socio ? [] : [TABELAS.vigia_achados.fixoNaoSocio]), ...(setor ? ['setor=eq.' + enc(setor)] : []), ...(nome ? [filtroPessoaVigia(nome)] : [])];
    const { linhas, total } = await ler('vigia_achados?select=regra&' + f.join('&') + '&limit=1000', { contar: true });
    const de = (nome ? ' de ' + nome : '') + (setor ? ' no setor ' + setor : '');
    const nota = usuario.socio ? '' : ' ' + TABELAS.vigia_achados.notaNaoSocio;
    if (!total) return 'O vigia não tem nada aberto' + de + ' — nada a mostrar.' + nota;
    registrar({ tipo: 'vigia', ver: nome ? 'meus' : 'todos', ...(nome ? { pessoa: nome } : {}), ...(setor ? { setor } : {}) });
    // os grupos do cartão (o nome de cada regra, como a tela mostra): a resposta fala do que não leu pelo grupo, sem supor
    const porRegra = new Map();
    (linhas || []).forEach(l => porRegra.set(l.regra, (porRegra.get(l.regra) || 0) + 1));
    const grupos = [...porRegra].map(([r, n]) => [rotuloDaRegra(r), n]).sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0], 'pt-BR')).map(([r, n]) => r + ': ' + n).join(' · ');
    return 'Proposta pronta: a tela mostra o cartão do vigia com ' + plural(total, 'achado aberto', 'achados abertos') + de + (grupos ? ' (' + grupos + ')' : '') + ' — por grupo, cada um com "Abrir" (a tela onde se resolve) e "Ignorar"; no responsável que falta, na proposta parada, nos boletos do mês sem enviar, na admissão a registrar, na rescisão com o pagamento chegando, na ficha sem empresa vinculada, no alvará vencendo, no que é de ex-cliente (cobrança, obrigação), no cliente sem obrigação ou sem cobrança e no cadastro desencontrado, também o botão que resolve ali. Nada muda sem a pessoa. Na resposta: o resumo do que mais pesa e uma frase convidando a abrir o cartão; do que você não leu, diga só o grupo (acima), sem supor de que empresa ou pessoa é.' + nota;
  }

  // ---------- os cadastros (30/10/2026, pedido do Samuel: o que antes era "só leio") ----------
  // incluir na campanha da Reforma, pôr num mês dos boletos e ajustar as obrigações das empresas: a regra de gravar é a de
  // assets/js/tarefas-acoes.js (incluirNaCampanha, porNaCompetencia, ajustarVinculos); aqui, só a proposta
  const mesBR = comp => String(comp).slice(5, 7) + '/' + String(comp).slice(0, 4);
  const naCarteiraHoje = x => !!x && !!x.entrada && (!x.saida || String(x.saida).slice(0, 10) > hoje);
  const descCarteira = x => (naCarteiraHoje(x) ? 'na carteira desde ' + dataBR(x.entrada) : x && x.saida ? 'saiu da carteira em ' + dataBR(x.saida) : 'fora da carteira');
  async function carteiraDe(ids) {
    const lista = [...new Set(ids.filter(x => UUID.test(String(x))))];
    const mapa = new Map();
    for (let i = 0; i < lista.length; i += 80) {
      const { linhas } = await ler('carteira_info?select=cliente_id,entrada,saida&cliente_id=in.(' + lista.slice(i, i + 80).join(',') + ')');
      linhas.forEach(l => mapa.set(l.cliente_id, l));
    }
    return mapa;
  }
  const listaPedida = v => (Array.isArray(v) ? v : v ? [v] : []).map(x => String(x).replace(/\s+/g, ' ').trim()).filter(Boolean);
  const raizCnpj = c => { const d = String((c && c.documento) || '').replace(/\D/g, ''); return d.length === 14 ? d.slice(0, 8) : null; };
  const ehMatriz = c => String((c && c.documento) || '').replace(/\D/g, '').slice(8, 12) === '0001';
  // a empresa da campanha pelo nome: só empresa (PJ); das parecidas, a da carteira (sem nenhuma, as ativas); da mesma
  // empresa (a raiz do CNPJ), a matriz — a opção é da empresa; ainda várias, as que começam com o nome, e a de nome exato.
  // Senão, a lista pra escolher (num pedido do Samuel, em 30/10/2026, a de nome exato estava fora da carteira).
  // O nome se compara sem o que vem entre parênteses e sem o LTDA, ME, EPP… do fim (o nome de uma empresa pode
  // ser a fantasia de outra: as duas batem, e a lista mostra as duas); na lista, a empresa com filiais aparece pela matriz, e
  // a que já está na campanha vem marcada
  const semForma = s => normalizarBusca(s).replace(/\([^)]*\)/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim()
    .replace(/(?:\s+(?:ltda|limitada|me|epp|eireli|mei|ss|sa|s a))+$/, '').replace(/\s+/g, '');
  async function acharParaCampanha(termo) {
    const t = String(termo || '').trim();
    if (!t || UUID.test(t)) return acharEmpresa(t);
    const achadas = (await procurar(t, 10)).filter(c => c.tipo_pessoa !== 'PF');
    if (!achadas.length) return { erro: 'Nenhuma empresa (PJ) no cadastro com "' + t + '".' };
    if (achadas.length === 1) return { id: achadas[0].id };
    const cart = await carteiraDe(achadas.map(c => c.id));
    let pool = achadas.filter(c => naCarteiraHoje(cart.get(c.id)));
    if (!pool.length) pool = achadas.filter(c => c.status === 'ativo');
    if (!pool.length) pool = achadas;
    if (pool.length === 1) return { id: pool[0].id };
    const nt = semForma(t);
    const nomes = c => [c.nome_principal, c.nome_fantasia].filter(Boolean).map(semForma);
    const matrizDe = l => { const rs = new Set(l.map(raizCnpj)); return l.length && rs.size === 1 && !rs.has(null) ? l.find(ehMatriz) || null : null; };
    let m = matrizDe(pool);
    if (m) return { id: m.id };
    const comecam = nt.length >= 4 ? pool.filter(c => nomes(c).some(x => x.startsWith(nt))) : [];
    if (comecam.length === 1) return { id: comecam[0].id };
    m = matrizDe(comecam);
    if (m) return { id: m.id };
    const exatas = pool.filter(c => nomes(c).includes(nt));
    if (exatas.length === 1) return { id: exatas[0].id };
    m = matrizDe(exatas);
    if (m) return { id: m.id };
    // a lista: as de nome exato, senão as que começam com o nome, senão todas; a empresa com filiais, pela matriz
    const mostrar = exatas.length ? exatas : comecam.length ? comecam : pool;
    const { linhas: casos } = await ler('rt_casos?select=cliente_id&cliente_id=in.(' + pool.map(c => c.id).join(',') + ')');
    const naCampanha = new Set(casos.map(c => c.cliente_id));
    const vistas = new Set(), linhas = [];
    for (const c of mostrar) {
      const r = raizCnpj(c);
      if (r && vistas.has(r)) continue;
      const grupo = r ? pool.filter(x => raizCnpj(x) === r) : [c];
      const matriz = grupo.length > 1 ? grupo.find(ehMatriz) : null;
      const x = matriz || c;
      if (matriz) vistas.add(r);
      linhas.push('- ' + x.nome_principal + (x.nome_fantasia ? ' (' + x.nome_fantasia + ')' : '') + ' · ' + fmtDoc(x.documento) + ' · ' + (x.regime_tributario || 'sem regime')
        + ' · ' + descCarteira(cart.get(x.id)) + (matriz ? ' · com ' + plural(grupo.length - 1, 'filial', 'filiais') + ' (a opção é da empresa: entra a matriz)' : '')
        + (naCampanha.has(x.id) ? ' · já na campanha' : '') + ' · id ' + x.id);
    }
    return { erro: 'Mais de uma empresa com "' + t + '":\n' + linhas.join('\n') + '\nDiga qual (pelo id) — ou pergunte à pessoa, dizendo a que já está na campanha.' };
  }

  async function propor_incluir_reforma(e) {
    const ja = jaProposto(); if (ja) return ja;
    const pedidas = listaPedida(e.empresas);
    if (!pedidas.length) return 'Diga quais empresas (nome, CNPJ ou id).';
    if (pedidas.length > 20) return 'Até 20 empresas por vez.';
    const ids = [];
    for (const p of pedidas) { const a = await acharParaCampanha(p); if (a.erro) return a.erro; if (!ids.includes(a.id)) ids.push(a.id); }
    const cad = await cadastroDe(ids, ['nome_fantasia', 'documento', 'tipo_pessoa', 'regime_tributario']);
    const cart = await carteiraDe(ids);
    const { linhas: casos } = await ler('rt_casos?select=cliente_id,decisao,status&cliente_id=in.(' + ids.join(',') + ')');
    const temCaso = new Set(casos.map(c => c.cliente_id));
    const nome = id => (cad.get(id) || {}).nome_principal || '(cadastro não encontrado)';
    const naoPj = ids.filter(id => cad.has(id) && cad.get(id).tipo_pessoa === 'PF');
    const jaTem = ids.filter(id => temCaso.has(id));
    const entram = ids.filter(id => cad.has(id) && !naoPj.includes(id) && !temCaso.has(id));
    const notas = [jaTem.length ? (jaTem.length === 1 ? 'Já está' : 'Já estão') + ' na campanha: ' + jaTem.map(nome).join(', ') + '.' : null,
      naoPj.length ? naoPj.map(nome).join(', ') + (naoPj.length === 1 ? ' é pessoa física' : ' são pessoas físicas') + ': a campanha é das empresas.' : null].filter(Boolean);
    if (!entram.length) return [...notas, 'Nada foi proposto.'].join(' ');
    const observacao = String(e.observacao || '').replace(/\s+/g, ' ').trim().slice(0, 300);
    registrar({ tipo: 'incluir_reforma', ids: entram, ...(observacao ? { observacao } : {}) });
    const linha = id => { const c = cad.get(id) || {};
      return '- ' + nome(id) + (c.nome_fantasia ? ' (' + c.nome_fantasia + ')' : '') + ' · ' + fmtDoc(c.documento) + ' · hoje ' + (c.regime_tributario || 'sem regime') + ' · ' + descCarteira(cart.get(id)); };
    return 'Proposta pronta: a tela mostra ' + plural(entram.length, 'empresa', 'empresas') + ' com o botão "Incluir" (a pessoa confirma e pode desmarcar alguma; depois, "Desfazer"). Nada foi incluído ainda.\n'
      + entram.map(linha).join('\n') + (observacao ? '\nCom a observação no caso: “' + observacao + '”' : '') + (notas.length ? '\n' + notas.join('\n') : '')
      + '\nO caso entra pendente, com o prazo da opção da campanha; a simulação e a decisão seguem na tela Reforma Tributária.'
      + '\nNa resposta: uma frase dizendo quais empresas entram quando ela confirmar — o nome e o CNPJ de cada uma, pra ela conferir se é a certa — e o que fica de fora (não diga que já foi).';
  }

  async function propor_por_na_competencia(e) {
    const ja = jaProposto(); if (ja) return ja;
    const comp = String(e.competencia || '').trim();
    if (!COMPETENCIA_ISO.test(comp)) return "A competência vai em 'AAAA-MM'.";
    const pedidas = listaPedida(e.empresas);
    if (!pedidas.length) return 'Diga quais empresas (nome, CNPJ ou id).';
    if (pedidas.length > 20) return 'Até 20 empresas por vez.';
    const ids = [];
    for (const p of pedidas) { const a = await acharEmpresa(p); if (a.erro) return a.erro; if (!ids.includes(a.id)) ids.push(a.id); }
    const cad = await cadastroDe(ids);
    const lista = ids.join(',');
    const { linhas: doMes } = await ler('cobrancas_mensais?select=cliente_id,status,valor&competencia=eq.' + comp + '&cliente_id=in.(' + lista + ')');
    const { linhas: antes } = await ler('cobrancas_mensais?select=cliente_id,competencia,valor,vencimento&competencia=lt.' + comp + '&cliente_id=in.(' + lista + ')&order=competencia.desc&limit=1000');
    const { linhas: bases } = await ler('cobrancas_config?select=cliente_id,valor_base,dia_vencimento,ativo&cliente_id=in.(' + lista + ')');
    const nome = id => (cad.get(id) || {}).nome_principal || '(cadastro não encontrado)';
    const noMes = new Map(doMes.map(l => [l.cliente_id, l]));
    const entram = ids.filter(id => cad.has(id) && !noMes.has(id));
    const notas = [...noMes.values()].map(l => nome(l.cliente_id) + ' já está em ' + mesBR(comp) + ' (' + brl(l.valor) + ', ' + situacao(l.status) + ').');
    if (!entram.length) return [...notas, 'Nada foi proposto.'].join(' ');
    registrar({ tipo: 'por_na_competencia', competencia: comp, ids: entram });
    const desc = id => {
      const a = antes.filter(l => l.cliente_id === id).sort((x, y) => String(y.competencia).localeCompare(String(x.competencia)))[0];
      const b = bases.find(x => x.cliente_id === id);
      const dia = (a && a.vencimento ? +String(a.vencimento).slice(8, 10) : 0) || (b ? +b.dia_vencimento : 0) || 10;
      const valor = a ? brl(a.valor) + ' (copiado de ' + mesBR(a.competencia) + ')' : b ? brl(b.valor_base) + ' (da base de cobrança)' : 'sem valor (sem cobrança anterior nem base: ela preenche no cartão)';
      return '- ' + nome(id) + ' · ' + valor + ' · vence ' + dataBR(vencimentoDaCompetencia(comp, dia))
        + (!b ? ' · sem base de cobrança: ganha a base' : b.ativo === false ? ' · a base de cobrança dela está parada: os próximos meses não geram' : '');
    };
    return 'Proposta pronta: a tela mostra ' + plural(entram.length, 'empresa', 'empresas') + ' pra competência ' + mesBR(comp) + ', cada uma com o valor e o vencimento (a pessoa confere e pode editar), o botão pra confirmar e, depois, o "Desfazer". Nada foi gravado ainda.\n'
      + entram.map(desc).join('\n') + (notas.length ? '\n' + notas.join('\n') : '')
      + '\nOs boletos entram "a emitir", como o "Adicionar empresa" da tela Boletos. Na resposta: uma frase dizendo o que entra quando ela confirmar (não diga que já foi).';
  }

  async function propor_ajustar_obrigacoes(e) {
    const ja = jaProposto(); if (ja) return ja;
    const mudar = {};
    if (e.desligar === true) mudar.desligar = true;
    const nr = e.novo_responsavel != null ? String(e.novo_responsavel).trim() : '';
    if (nr) {
      const n = pessoaDaEquipe(nr);
      if (!n) return 'Novo responsável fora da equipe (' + EQUIPE.join(', ') + ', ou Ambos — Samuel e Diego).';
      mudar.responsavel = n;
    }
    if (e.novo_dia != null && e.novo_dia !== '') { const d = Number(e.novo_dia); if (!Number.isInteger(d) || d < 1 || d > 31) return 'O dia do prazo vai de 1 a 31.'; mudar.dia = d; }
    if (mudar.desligar && (mudar.responsavel || mudar.dia)) return 'Desligar vai sozinho, sem trocar quem cuida nem o dia.';
    if (!Object.keys(mudar).length) return 'Diga o que muda: novo_responsavel, novo_dia ou desligar.';
    const pedidas = listaPedida(e.obrigacoes);
    if (!pedidas.length) return 'Diga quais obrigações (o nome, como na tela Obrigações fiscais).';
    if (pedidas.length > 20) return 'Até 20 obrigações por vez.';
    // o catálogo é pequeno (46 em 30/10/2026): lido inteiro, procurado sem acento e sem maiúscula
    const { linhas: catalogo } = await ler('obrigacoes_fiscais?select=id,nome,dia_prazo,ativo&order=nome.asc&limit=1000');
    const chave = s => normalizarBusca(s).replace(/[^a-z0-9]+/g, ' ').trim();
    const obrig = new Map();
    for (const p of pedidas) {
      const k = chave(p), ws = k.split(' ').filter(Boolean);
      const exatas = catalogo.filter(o => chave(o.nome) === k);
      const achou = (exatas.length ? exatas : catalogo.filter(o => ws.every(w => chave(o.nome).includes(w)))).sort((a, b) => String(a.nome).localeCompare(String(b.nome), 'pt-BR'));
      if (!achou.length) return 'Nenhuma obrigação no catálogo com "' + p + '" — a tela Obrigações fiscais tem a lista.';
      if (achou.length > 1) return 'Mais de uma obrigação com "' + p + '": ' + achou.slice(0, 15).map(o => o.nome).join('; ') + (achou.length > 15 ? '…' : '') + '. Diga qual, pelo nome completo.';
      obrig.set(achou[0].id, achou[0]);
    }
    const f = ['obrigacao_id=in.(' + [...obrig.keys()].join(',') + ')', 'ativo=eq.true'];
    const empresas = listaPedida(e.empresas);
    if (empresas.length > 50) return 'Até 50 empresas por vez (sem dizer as empresas, vão todas as que têm a obrigação).';
    if (empresas.length) {
      const cli = [];
      for (const x of empresas) { const a = await acharEmpresa(x); if (a.erro) return a.erro; cli.push(a.id); }
      f.push('cliente_id=in.(' + [...new Set(cli)].join(',') + ')');
    }
    const ra = e.responsavel_atual != null ? String(e.responsavel_atual).trim() : '';
    if (ra) {
      const p = pessoaDaEquipe(ra);
      if (!p) return 'Pessoa fora da equipe (' + EQUIPE.join(', ') + ').';
      f.push('responsavel=ilike.' + enc(padraoPessoa(p)));
    }
    const { linhas: vs, total } = await ler('cliente_obrigacoes?select=id,cliente_id,obrigacao_id,responsavel,dia_prazo_override,ativo&' + f.join('&') + '&order=id.asc&limit=300', { contar: true });
    const quais = [...obrig.values()].map(o => o.nome).join('; ');
    if (!vs.length) return 'Nenhuma empresa com ' + quais + ' ligada' + (ra ? ' com ' + ra : '') + (empresas.length ? ' entre as pedidas' : '') + ' — nada foi proposto.'
      + ' Só o vínculo ligado entra aqui: o desligado não gera tarefa, e religar é na tela Obrigações fiscais.';
    if ((total || 0) > 300) return 'São ' + total + ' empresas com ' + quais + ': afine (as empresas, quem cuida hoje) até 300 — nada foi proposto.';
    const mudam = vs.filter(v => ajusteDoVinculo(v, obrig.get(v.obrigacao_id), mudar));
    const iguais = vs.length - mudam.length;
    if (!mudam.length) return plural(vs.length, 'empresa já está', 'empresas já estão') + ' assim em ' + quais + ' — nada foi proposto.';
    registrar({ tipo: 'ajustar_obrigacoes', ids: mudam.map(v => String(v.id)), mudar });
    const com = await comEmpresa(mudam);
    const comoFica = v => { const d = ajusteDoVinculo(v, obrig.get(v.obrigacao_id), mudar) || {}; const r = obrig.get(v.obrigacao_id) || {};
      return ['responsavel' in d ? 'quem cuida: ' + (v.responsavel || 'ninguém') + ' → ' + d.responsavel : null,
        'dia_prazo_override' in d ? 'dia ' + (v.dia_prazo_override || r.dia_prazo) + ' → ' + (d.dia_prazo_override || r.dia_prazo) : null,
        'ativo' in d ? 'desligar' : null].filter(Boolean).join(' · '); };
    return 'Proposta pronta: a tela mostra ' + plural(mudam.length, 'empresa', 'empresas') + ' (' + quais + ') com o antes e o depois e o botão pra confirmar (a pessoa pode desmarcar alguma; depois, "Desfazer"). Nada mudou ainda.\n'
      + com.slice(0, 12).map(v => '- ' + v.empresa + (obrig.size > 1 ? ' · ' + (obrig.get(v.obrigacao_id) || {}).nome : '') + ' · ' + comoFica(v)).join('\n')
      + (mudam.length > 12 ? '\n… e mais ' + (mudam.length - 12) : '') + (iguais ? '\n' + plural(iguais, 'empresa já está', 'empresas já estão') + ' assim.' : '')
      + (mudar.responsavel ? '\nAs tarefas abertas dessas obrigações que estavam com quem cuidava vão junto pra ' + mudar.responsavel + ' (a repassada à mão pra outra pessoa fica).' : '')
      + (mudar.dia ? '\nO dia novo vale das próximas tarefas geradas; as já criadas ficam com o prazo delas — pra mudar essas, a pessoa pede pra remarcar depois (outra pergunta).' : '')
      + (mudar.desligar ? '\nDesligada, a tarefa do mês não nasce mais nessas empresas; as abertas ficam (dá pra concluir ou remarcar).' : '')
      + '\nNa resposta: uma frase dizendo o que muda quando ela confirmar (não diga que já mudou).';
  }

  // ---------- os arquivos da empresa: a pasta dela no Drive e as guias arquivadas ----------
  // A pasta é só a que o cadastro aponta (drive_folder_url): nada de procurar a pasta pelo nome (casaria com a de outro
  // cliente). O cartão "arquivos" mostra os links; aqui volta a lista pro modelo, sem link. Procurar de novo na mesma
  // pergunta não lê o Drive outra vez (a pasta fica guardada) e troca o cartão — salvo quando o de antes era melhor: a
  // busca com palavras que achou algo vale mais que "os mais recentes", que vale mais que a busca que não achou nada
  // o comparativo tributário: o estudo como a tela abre e a mesma conta (comparativo.js); com o "e se", os números trocados
  // só na conta — nada é gravado
  // objetivo (11/11/2026): o comparativo pedido — só o Presumido contra o Real, ou com o Simples
  // excluida_do_simples (29/12/2026): a empresa que perdeu o Simples, em que a pergunta é como ficam os impostos
  async function comparativo(e) {
    const x = e && typeof e === 'object' ? e : {};
    return comparativoDaEmpresa({ banco, termo: x.empresa, eSe: x.e_se && typeof x.e_se === 'object' && !Array.isArray(x.e_se) ? x.e_se : null,
      objetivo: typeof x.objetivo === 'string' ? x.objetivo : null, excluida: typeof x.excluida_do_simples === 'boolean' ? x.excluida_do_simples : null, contexto, acharEmpresa, hoje });
  }

  // ---------- os boletos × o Conta Azul (05/11/2026) ----------
  // As duas perguntas do Samuel ("os boletos de outubro batem com o que vence em novembro no Conta Azul?") acabavam sem
  // resposta: o modelo cruzava os boletos com o financeiro do Conta Azul à mão, página por página, sem o CNPJ que liga a
  // pessoa de lá à empresa. Aqui é a conferência da tela Boletos: a função ca-vendas (modo 'boletos', com o login de quem
  // pergunta — só os sócios passam lá; contaAzul, injetado pelo servidor) traz o que vence no mês do boleto e está em aberto,
  // empresa por empresa, e a regra de assets/js/boletos-conta-azul.js diz o que mudaria em cada boleto. Só lê.
  const SITUACAO_BOLETO = { sobe: 'sobe', desce: 'desce', recompoe: 'o total fica, muda a composição' };
  async function conferir_boletos(e) {
    const x = e && typeof e === 'object' ? e : {};
    if (!usuario.socio) return 'A conferência dos boletos com o Conta Azul é só dos sócios (o financeiro do escritório): diga isso na resposta.';
    if (!contaAzul) return 'A conferência com o Conta Azul não roda aqui (precisa do login de um sócio). Diga isso na resposta: na tela Boletos, o botão "Conferir com o Conta Azul" faz a mesma conferência.';
    let comp = String(x.competencia || '').trim();
    if (comp && !COMPETENCIA_ISO.test(comp)) return "A competência vai em 'AAAA-MM' (a dos boletos: os de outubro, 2026-10, vencem em novembro).";
    let empresa = null;
    if (x.empresa && String(x.empresa).trim()) {
      const a = await acharEmpresa(x.empresa);
      if (a.erro) return a.erro;
      empresa = a.id;
    }
    const daEmpresa = empresa ? '&cliente_id=eq.' + empresa : '';
    if (!comp) {
      // sem competência: a mais recente com boleto a emitir (a que ainda vai sair); sem nenhuma, a mais recente
      const q = 'cobrancas_mensais?select=competencia' + daEmpresa + '&order=competencia.desc&limit=1';
      comp = ((await ler(q + '&status=eq.a_emitir')).linhas[0] || (await ler(q + '&status=neq.cancelado')).linhas[0] || {}).competencia || '';
      if (!COMPETENCIA_ISO.test(comp)) return empresa ? 'Essa empresa não tem boleto no sistema.' : 'Não há boletos no sistema.';
    }
    const { linhas: boletos } = await ler('cobrancas_mensais?select=id,cliente_id,competencia,valor,vencimento,status,itens_extras&competencia=eq.' + comp
      + daEmpresa + '&status=neq.cancelado&order=vencimento.asc&limit=1000');
    const cad = await cadastroDe([...boletos.map(b => b.cliente_id), ...(empresa ? [empresa] : [])], ['regime_tributario']);
    const nome = id => (cad.get(id) || {}).nome_principal || '(cadastro não encontrado)';
    const ehMei = id => String((cad.get(id) || {}).regime_tributario || '').trim().toUpperCase() === 'MEI';
    // o mês do vencimento de cada boleto (o que a função lê lá); a empresa sem boleto: o mês seguinte ao da competência
    const todos = [...new Set(boletos.map(mesDoBoleto).filter(Boolean))].sort();
    const meses = todos.length ? todos.slice(0, 3) : [mesSeguinte(comp)];
    if (!boletos.length && !empresa) return 'Nenhum boleto na competência ' + mesBR(comp) + '.';
    let dados;
    try { dados = await contaAzul({ modo: 'boletos', meses }); }
    catch (err) {
      return 'Não consegui ler o Conta Azul agora (' + valorCurto((err && err.message) || 'erro', 200) + '). Diga isso na resposta: dá pra tentar de novo em um minuto, ou usar o botão '
        + '"Conferir com o Conta Azul" da tela Boletos.';
    }
    const itens = (dados && Array.isArray(dados.itens) ? dados.itens : []).filter(i => i && (!empresa || i.cliente_id === empresa));
    const conf = conferirMes(boletos, { itens, soltas: empresa ? [] : (dados && Array.isArray(dados.soltas) ? dados.soltas : []) }, { ehMei });
    const emMeses = 'em ' + meses.map(mesBR).join(' e ');
    const deFora = c => extrasDeFora(c.itens_extras).filter(y => !y.ignorado);
    const composicao = c => 'mensalidade ' + brl(c.valor) + (somaExtras(c.itens_extras) ? ' + extras ' + brl(somaExtras(c.itens_extras)) : '');
    const itensLa = p => p.itens.map(i => valorCurto(i.rotulo, 90) + ' ' + brl(i.valor) + (i.ignorado ? ' (tirado do boleto na tela)' : '')).join('; ');
    const ficaNoBoleto = c => deFora(c).length ? ' · fica no boleto, de fora do Conta Azul: ' + deFora(c).map(y => valorCurto(y.descricao, 70) + ' ' + brl(y.valor)).join('; ') : '';
    const venc = c => c.vencimento ? ', vence ' + dataBR(c.vencimento) : '';

    // uma empresa: o boleto inteiro, mesmo quando bate
    if (empresa) {
      const n = nome(empresa);
      if (!conf.propostas.length) {
        const soma = itens.reduce((s, i) => s + centavos(i.valor), 0) / 100;
        return n + ' não tem boleto na competência ' + mesBR(comp) + '. No Conta Azul, em aberto e vencendo em ' + mesBR(meses[0]) + ': '
          + (itens.length ? brl(soma) + ' — ' + itens.map(i => valorCurto(i.descricao, 80) + ' ' + brl(i.valor) + ' (' + dataBR(i.vencimento) + ')').join('; ') : 'nada') + '.'
          + '\nNa resposta: diga isso; pôr a empresa no mês é a proposta de pôr na competência (se a pessoa pedir).';
      }
      const { cobranca: c, proposta: p } = conf.propostas[0];
      const dif = (centavos(p.total) - centavos(p.antes.total)) / 100;
      const veredito = p.situacao === 'igual' ? 'Bate.'
        : p.situacao === 'recompoe' ? 'O total bate; só a composição muda (a mensalidade e os extras são outros no Conta Azul).'
        : p.situacao === 'sem_conta_azul' ? 'Nada dela vence lá no mês (ou ela não está ligada lá pelo CNPJ): o boleto fica como está.'
        : p.situacao === 'fechado' ? (dif ? 'Não bate (' + (dif > 0 ? 'lá é ' + brl(dif) + ' a mais' : 'lá é ' + brl(-dif) + ' a menos') + '), mas o boleto já está ' + c.status + ': não muda mais.' : 'Bate (o boleto já está ' + c.status + ').')
        : 'Não bate: pelo Conta Azul, o boleto ' + (dif > 0 ? 'sobe ' + brl(dif) : 'desce ' + brl(-dif)) + '.';
      return 'O boleto de ' + n + ' da competência ' + mesBR(comp) + ' (' + c.status.replace('_', ' ') + venc(c) + '): ' + brl(p.antes.total) + ' (' + composicao(c) + ').'
        + '\nNo Conta Azul, o que vence ' + emMeses + ' e está em aberto dá ' + brl(p.total) + (p.itens.length ? ': ' + itensLa(p) : '') + ficaNoBoleto(c) + '.'
        + '\n' + veredito
        + (p.avisos.length ? '\nObservações: ' + p.avisos.join(' ') : '')
        + '\nNa resposta: diga se bate e, se não, a diferença e o porquê. Aplicar é na tela Boletos (botão "Conferir com o Conta Azul") — você não muda nada.';
    }

    // o mês inteiro
    const P = conf.propostas, r = conf.resumo;
    const fechados = P.filter(y => y.proposta.situacao === 'fechado');
    const fechadoDifere = fechados.filter(y => centavos(y.proposta.total) !== centavos(y.proposta.antes.total));
    const muda = P.filter(y => SITUACAO_BOLETO[y.proposta.situacao]);
    const totalHoje = P.reduce((s, y) => s + centavos(totalDoBoleto(y.cobranca)), 0) / 100;
    const partes = [r.igual ? plural(r.igual, 'bate', 'batem') : '', r.sobe ? plural(r.sobe, 'sobe', 'sobem') : '', r.desce ? plural(r.desce, 'desce', 'descem') : '',
      r.recompoe ? plural(r.recompoe, 'só muda a composição (o total fica)', 'só mudam a composição (o total fica)') : '',
      r.sem_conta_azul ? plural(r.sem_conta_azul, 'sem nada no Conta Azul no mês', 'sem nada no Conta Azul no mês') : '',
      fechados.length ? plural(fechados.length, 'já emitido', 'já emitidos') + (fechadoDifere.length ? ' (' + fechadoDifere.length + ' com outro valor lá)' : ' (batem)') : ''].filter(Boolean);
    const L = ['Conferência dos boletos da competência ' + mesBR(comp) + ' (vencem ' + emMeses + ') com o Conta Azul — o que vence lá no mês do boleto e está em aberto, empresa por empresa, '
      + 'pela regra da tela Boletos:',
      plural(P.length, 'boleto', 'boletos') + ': ' + partes.join(' · ') + '.',
      'Total dos boletos hoje: ' + brl(totalHoje) + (r.diferenca ? ' · aplicando o que o Conta Azul tem: ' + (r.diferenca > 0 ? '+ ' : '− ') + brl(Math.abs(r.diferenca)) : '') + '.'];
    if (todos.length > 3) L.push('Os boletos vencem em ' + todos.length + ' meses diferentes: só ' + meses.map(mesBR).join(', ') + ' foram conferidos.');
    const MAX = 30;
    if (muda.length) {
      L.push('', 'Diferem do Conta Azul (' + muda.length + '; a tela aplica, no "Conferir com o Conta Azul"' + (muda.some(y => y.proposta.confira) ? ' — os marcados "confira" a tela deixa pra pessoa decidir' : '') + '):');
      muda.slice(0, MAX).forEach(({ cobranca: c, proposta: p }) => L.push('- ' + nome(c.cliente_id) + venc(c) + ' · ' + SITUACAO_BOLETO[p.situacao] + (p.confira ? ' · confira' : '')
        + ' · boleto ' + brl(p.antes.total) + ' (' + composicao(c) + ') → pelo Conta Azul ' + brl(p.total) + ' · lá: ' + (itensLa(p) || 'nada') + ficaNoBoleto(c)
        + (p.avisos.length ? ' · ' + p.avisos.join(' ') : '')));
      if (muda.length > MAX) L.push('… e mais ' + (muda.length - MAX) + '.');
    }
    const semNada = P.filter(y => y.proposta.situacao === 'sem_conta_azul');
    if (semNada.length) {
      L.push('', 'Sem nada vencendo no Conta Azul no mês (o boleto fica como está; ou a empresa não está ligada lá pelo CNPJ): '
        + semNada.slice(0, MAX).map(y => nome(y.cobranca.cliente_id) + ' ' + brl(y.proposta.antes.total)).join('; ') + (semNada.length > MAX ? '; e mais ' + (semNada.length - MAX) : '') + '.');
    }
    if (fechadoDifere.length) {
      L.push('', 'Já emitidos (não mudam) com outro valor no Conta Azul:');
      fechadoDifere.slice(0, MAX).forEach(({ cobranca: c, proposta: p }) => L.push('- ' + nome(c.cliente_id) + ' · ' + c.status + ' · boleto ' + brl(p.antes.total) + ' · lá ' + brl(p.total) + ': ' + (itensLa(p) || 'nada')));
    }
    const comAviso = P.filter(y => y.proposta.situacao === 'igual' && y.proposta.avisos.length);
    if (comAviso.length) {
      L.push('', 'Batem, com observação (a regra combinada: a mensalidade de outro mês não entra no boleto; no MEI, a guia vai junto):');
      comAviso.slice(0, MAX).forEach(({ cobranca: c, proposta: p }) => L.push('- ' + nome(c.cliente_id) + ' · ' + brl(p.total) + ' · ' + p.avisos.join(' ')));
    }
    if (conf.semBoleto.length) {
      // a empresa com coisa vencendo lá e sem boleto aqui: com a base de cobrança ativa, devia ter boleto; sem ela, não é
      // cobrada pelos boletos do sistema
      const ids = conf.semBoleto.map(y => y.cliente_id).filter(id => UUID.test(String(id)));
      const ativa = new Set();
      try {
        for (let i = 0; i < ids.length; i += 80) (await ler('cobrancas_config?select=cliente_id&ativo=eq.true&cliente_id=in.(' + ids.slice(i, i + 80).join(',') + ')')).linhas.forEach(y => ativa.add(y.cliente_id));
      } catch (err) { /* sem a base: a lista vai sem a marca */ }
      const comBase = conf.semBoleto.filter(y => ativa.has(y.cliente_id)), semBase = conf.semBoleto.filter(y => !ativa.has(y.cliente_id));
      const soma = l => l.reduce((s, y) => s + centavos(y.valor), 0) / 100;
      const lista = l => l.slice(0, 10).map(y => (String(y.nome || '').trim() || nome(y.cliente_id)) + ' ' + brl(y.valor)).join('; ') + (l.length > 10 ? '; e mais ' + (l.length - 10) : '');
      L.push('', 'No Conta Azul, vencendo no mês, de ' + plural(conf.semBoleto.length, 'empresa', 'empresas') + ' sem boleto nesta competência (' + brl(soma(conf.semBoleto)) + '):');
      if (comBase.length) L.push('- com a base de cobrança ativa — deviam ter boleto (confira se ficaram de fora da geração): ' + lista(comBase) + '.');
      if (semBase.length) L.push('- sem a base de cobrança ativa (não são cobradas pelos boletos do sistema): ' + plural(semBase.length, 'empresa', 'empresas') + ', ' + brl(soma(semBase)) + ' — as maiores: ' + lista(semBase.slice(0, 5)) + '.');
    }
    if (conf.soltas.length) {
      L.push('', 'No Conta Azul sem empresa do cadastro (a pessoa lá não bate pelo CNPJ ou CPF): ' + conf.soltas.slice(0, 5).map(y => (String(y.nome || '').trim() || '(sem cliente lá)') + ' ' + brl(y.valor)).join('; ')
        + (conf.soltas.length > 5 ? '; e mais ' + (conf.soltas.length - 5) : '') + '.');
    }
    L.push('', 'Na resposta: a primeira frase diz se os boletos batem com o Conta Azul (quantos de quantos). Depois, só o que não bate ou pede atenção, empresa por empresa, '
      + 'com o boleto, o Conta Azul e o porquê. As observações da regra combinada, no máximo uma linha. Aplicar é na tela Boletos, no botão "Conferir com o Conta Azul" — você não muda nada.');
    return L.join('\n');
  }

  const arvores = new Map();
  let pesoCartao = -1, termoCartao = null;
  // os arquivos que as buscas desta pergunta mostraram ao modelo (pelo nome sem acento): a mensagem do chat leva o link deles
  const vistosNoDrive = new Map();
  const diaBR = iso => { const d = new Date(iso); return iso && !isNaN(d) ? new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', year: 'numeric' }).format(d) : '—'; };
  const horaBR = iso => { const d = new Date(iso); return iso && !isNaN(d) ? new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(d).replace(':', 'h') : ''; };
  async function buscar_arquivos(e) {
    const ja = proposta && proposta.tipo !== 'arquivos' ? jaProposto() : null; if (ja) return ja;
    const a = await acharEmpresa(e.empresa);
    if (a.erro) return a.erro;
    const { linhas } = await ler('clientes?select=id,nome_principal,nome_fantasia,drive_folder_url&id=eq.' + a.id);
    const c = linhas[0];
    if (!c) return 'Empresa não encontrada no cadastro.';
    const termo = String(e.termo || '').trim().slice(0, 120);
    const raiz = pastaDaUrl(c.drive_folder_url);
    const avisos = [];
    // as guias que o sistema arquivou ficam na pasta do setor fiscal, fora da pasta da empresa: vêm do banco
    let guias = [];
    try {
      const { linhas: gs } = await ler('guias_arquivadas?select=nome_arquivo,competencia,drive_file_url,criado_em,obrigacao_id&cliente_id=eq.' + a.id + '&order=criado_em.desc&limit=200');
      const obr = [...new Set(gs.map(g => g.obrigacao_id).filter(x => UUID.test(String(x))))];
      const nomes = new Map();
      if (obr.length) (await ler('obrigacoes_fiscais?select=id,nome&id=in.(' + obr.join(',') + ')')).linhas.forEach(o => nomes.set(o.id, o.nome));
      guias = gs.map(g => ({ nome: String(g.nome_arquivo || 'guia'), pasta: 'Guias arquivadas / ' + (nomes.get(g.obrigacao_id) || 'obrigação') + (g.competencia ? ' / ' + g.competencia : ''),
        modificado: g.criado_em || null, tamanho: null, link: g.drive_file_url || null, tipo: 'guia' }));
    } catch (err) { avisos.push('As guias arquivadas não vieram (' + ((err && err.message) || 'erro') + ').'); }
    let doDrive = [];
    if (!raiz) avisos.push('A empresa não tem a pasta do Drive no cadastro: crie ou vincule no cadastro da empresa (Base mestre).');
    else if (!drive || !drive.configurado()) avisos.push('O acesso ao Drive não está configurado no assistente.');
    else {
      try {
        if (!arvores.has(raiz)) arvores.set(raiz, drive.arvore(raiz));
        const arv = await arvores.get(raiz).catch(err => { arvores.delete(raiz); throw err; });
        doDrive = arv.arquivos;
        if (arv.cortada) avisos.push('A pasta é grande: olhei ' + arv.pastas + ' subpastas e ' + arv.arquivos.length + ' arquivos (sem as notas em XML).');
      } catch (err) { avisos.push('Não consegui ler o Drive agora (' + ((err && err.message) || 'erro') + ').'); }
    }
    const { achados, total } = filtrarArquivos([...doDrive, ...guias], termo, { limite: 20 });
    if (!raiz && !guias.length) return avisos.join(' ');
    achados.forEach(x => { const k = normalizarBusca(x.nome).trim(); if (!k) return; if (!vistosNoDrive.has(k)) vistosNoDrive.set(k, []); vistosNoDrive.get(k).push(x); });
    const fantasia = c.nome_fantasia && normalizarBusca(c.nome_fantasia) !== normalizarBusca(c.nome_principal) ? String(c.nome_fantasia) : null;
    const peso = termo ? (total ? 2 : 0) : 1;
    const ficaOutro = peso < pesoCartao;
    if (!ficaOutro) { pesoCartao = peso; termoCartao = termo || null; }
    if (!ficaOutro) registrar({ tipo: 'arquivos', empresa: String(c.nome_principal || ''), ...(fantasia ? { fantasia } : {}), cliente_id: String(c.id), pasta: raiz ? String(c.drive_folder_url) : null, termo: termo || null, total,
      itens: achados.map(x => ({ nome: x.nome, pasta: x.pasta || '', modificado: x.modificado || null, tamanho: x.tamanho == null ? null : x.tamanho, link: x.link || null, tipo: x.tipo || null })) });
    const de = 'Arquivos de ' + c.nome_principal + (fantasia ? ' (' + fantasia + ')' : '') + (termo ? ' com "' + termo + '"' : ' (os mais recentes)');
    // o mesmo nome mais de uma vez (a guia enviada de novo, uma cópia): com a hora, pra dizer qual é a mais recente
    const vezes = new Map();
    achados.forEach(x => { const k = normalizarBusca(x.nome); vezes.set(k, (vezes.get(k) || 0) + 1); });
    const lista = achados.map(x => '- ' + x.nome + ' · ' + (x.pasta || 'pasta da empresa') + ' · ' + diaBR(x.modificado)
      + (vezes.get(normalizarBusca(x.nome)) > 1 && horaBR(x.modificado) ? ', ' + horaBR(x.modificado) : '')).join('\n');
    return de + ': ' + (total ? plural(total, 'achado', 'achados') + (total > achados.length ? ', aqui os ' + achados.length + ' primeiros' : '') + '.\n' + lista : 'nada encontrado.')
      + (avisos.length ? '\n' + avisos.join(' ') : '')
      + (!ficaOutro ? '\nA tela mostra o cartão com os links pra abrir (e o link da pasta da empresa).'
        : peso === 0 ? '\nEsta busca não achou nada: o cartão da tela continua com a anterior (' + (termoCartao ? '"' + termoCartao + '"' : 'os mais recentes') + ').'
        : '\nO cartão da tela continua com a busca anterior ("' + termoCartao + '"), que achou o que foi pedido: os links dela é que aparecem.')
      + ' Na resposta: o que achou — o nome, a pasta e a data do que mais interessa —, sem colar link e sem inventar arquivo; nada encontrado, diga e sugira outras palavras.';
  }

  // ---------- os lembretes (04/11/2026): a tela mostra o lembrete preenchido e a pessoa cria; na hora, chega no chat ----------
  // A hora é a de Brasília (−03:00, sem horário de verão). Quem recebe: alguém da equipe com login (a Edna não tem); sem
  // ninguém, quem pede. A hora que já passou não vira proposta: a resposta diz que passou.
  const QUANDO = /^(\d{4}-\d{2}-\d{2})[T ]([01]\d|2[0-3]):([0-5]\d)$/;
  const REPETE = { uma_vez: 'uma vez', diario: 'todo dia', dias_uteis: 'todo dia útil', semanal: 'toda semana' };
  const quandoBR = ms => { const s = new Date(ms - 3 * 3600e3).toISOString(); return s.slice(8, 10) + '/' + s.slice(5, 7) + ' às ' + s.slice(11, 16); };
  async function propor_criar_lembrete(e) {
    const ja = jaProposto(); if (ja) return ja;
    const texto = String(e.texto || '').replace(/\s+/g, ' ').trim().replace(/^lembrete\s*[:-]\s*/i, '').slice(0, 500);
    if (!texto) return 'Diga o que lembrar.';
    const eu = String(usuario.email || '').toLowerCase();
    let para = { email: eu, nome: usuario.nome || NOME_POR_EMAIL[eu] || eu };
    if (e.para && String(e.para).trim() && !['eu', 'mim', 'pra mim', 'para mim'].includes(normalizarBusca(e.para).trim())) {
      const n = equipePorNome(String(e.para).trim());
      if (!n) return 'Quem recebe o lembrete tem de ser alguém da equipe (' + EQUIPE.join(', ') + ').';
      const email = EMAIL_DE.get(normalizarBusca(n));
      if (!email) return n + ' não tem login no sistema: o lembrete não chegaria. Nada foi proposto — diga isso na resposta.';
      para = { email, nome: n };
    }
    const repeticao = Object.prototype.hasOwnProperty.call(REPETE, e.repeticao) ? e.repeticao : 'uma_vez';
    let tarefa = null, antecedencia_min = null, quandoMs = null;
    if (e.tarefa && String(e.tarefa).trim()) {
      const tid = String(e.tarefa).trim();
      if (!UUID.test(tid)) return 'A tarefa vai pelo id (de agenda ou consultar).';
      const { linhas } = await ler('tarefas?select=id,titulo,prazo,hora,status,responsavel&id=eq.' + tid);
      const t = linhas[0];
      if (!t) return 'Não achei essa tarefa.';
      if (t.status === 'concluida') return 'Essa tarefa já está concluída: o lembrete não precisa. Nada foi proposto.';
      tarefa = { id: String(t.id), titulo: t.titulo || 'Sem título', prazo: t.prazo || null, hora: t.hora ? String(t.hora).slice(0, 5) : null };
      if (e.antecedencia_min != null && e.antecedencia_min !== '') {
        const a = Number(e.antecedencia_min);
        if (!Number.isInteger(a) || a < 0 || a > 10080) return 'A antecedência vai em minutos (de 0 a 10080).';
        if (!tarefa.hora || !tarefa.prazo) return 'A tarefa não tem hora marcada: diga o dia e a hora do lembrete (quando).';
        antecedencia_min = a;
        quandoMs = new Date(tarefa.prazo + 'T' + tarefa.hora + ':00-03:00').getTime() - a * 60e3;
      }
    }
    if (quandoMs == null) {
      const m = QUANDO.exec(String(e.quando || '').trim());
      if (!m || isNaN(new Date(m[1] + 'T12:00:00Z'))) return 'Diga o dia e a hora do lembrete em AAAA-MM-DDTHH:MM (a hora de Brasília). Sem a hora ("de manhã", "cedo"), pergunte a hora antes de propor.';
      quandoMs = new Date(m[1] + 'T' + m[2] + ':' + m[3] + ':00-03:00').getTime();
    }
    const agoraMs = agora().getTime();
    if (quandoMs <= agoraMs) return 'Esse horário (' + quandoBR(quandoMs) + ') já passou — agora são ' + quandoBR(agoraMs).slice(-5) + ' de ' + quandoBR(agoraMs).slice(0, 5)
      + '. Nada foi proposto: diga na resposta que o horário já passou e pergunte se é pra outro.';
    if (quandoMs > agoraMs + 400 * 864e5) return 'Lembrete só até um ano pra frente.';
    const quando = new Date(quandoMs).toISOString();
    registrar({ tipo: 'criar_lembrete', lembrete: { texto, para, quando, repeticao: tarefa ? 'uma_vez' : repeticao, tarefa, antecedencia_min } });
    return 'Proposta pronta: a tela mostra o lembrete já preenchido — "' + texto + '", pra ' + (para.email === eu ? 'quem pede' : para.nome) + ', ' + quandoBR(quandoMs)
      + (tarefa ? ' (' + (antecedencia_min != null ? antecedencia_min + ' minutos antes da tarefa "' : 'sobre a tarefa "') + valorCurto(tarefa.titulo, 80) + '")' : '')
      + (!tarefa && repeticao !== 'uma_vez' ? ', e depois ' + REPETE[repeticao] : '') + ' — com o botão "Criar lembrete": a pessoa confere, ajusta se quiser e cria. '
      + 'Nada foi criado ainda. Na hora, ele chega na conversa Avisos do sistema do chat. Na resposta: uma frase (não diga que já foi criado).';
  }
  async function propor_ver_lembretes() {
    const ja = jaProposto(); if (ja) return ja;
    const eu = String(usuario.email || '').toLowerCase();
    const { linhas, total } = await ler('lembretes?select=id,para,texto,quando,repeticao,tarefa_id,antecedencia_min,criado_por&situacao=eq.pendente&order=quando.asc&limit=30', { contar: true });
    registrar({ tipo: 'lembretes' });
    const quem = x => (String(x || '').toLowerCase() === eu ? 'você' : NOME_POR_EMAIL[String(x || '').toLowerCase()] || x);
    if (!linhas.length) return 'Nenhum lembrete pra chegar. A tela mostra o cartão (vazio, com como criar). Na resposta: uma frase.';
    return 'A tela mostra o cartão com ' + plural(total || linhas.length, 'lembrete', 'lembretes') + ' pra chegar, cada um com "Cancelar":\n'
      + linhas.map(l => '- ' + quandoBR(new Date(l.quando).getTime()) + ' · ' + valorCurto(l.texto, 120) + ' · pra ' + quem(l.para)
        + (String(l.criado_por || '').toLowerCase() !== eu ? ' · de ' + quem(l.criado_por) : '') + (l.repeticao && l.repeticao !== 'uma_vez' ? ' · ' + (REPETE[l.repeticao] || l.repeticao) : '')
        + (l.tarefa_id ? ' · sobre uma tarefa' + (l.antecedencia_min != null ? ' (' + l.antecedencia_min + ' min antes da hora dela)' : '') : '')).join('\n')
      + '\nNa resposta: o essencial em uma ou duas frases; cancelar é no cartão (não diga que cancelou).';
  }

  return { buscar_empresa, ver_empresa, agenda, consultar, perguntar_reforma, buscar_arquivos, comparativo, conferir_boletos, pagamentos_dos_clientes, propor_concluir_tarefas, propor_alterar_tarefas, propor_registrar_historico,
    propor_marcar_pago, propor_avancar_boletos, propor_criar_tarefa, propor_enviar_mensagem, propor_revisao_atrasadas, propor_ver_vigia,
    propor_incluir_reforma, propor_por_na_competencia, propor_ajustar_obrigacoes, propor_criar_lembrete, propor_ver_lembretes };
}

// a etapa que aparece no "digitando…" da tela
export function descreverEtapa(nome, e = {}) {
  const x = e && typeof e === 'object' ? e : {};
  const s = (v, n) => String(v == null ? '' : typeof v === 'object' ? JSON.stringify(v) : v).slice(0, n);
  if (nome === 'buscar_empresa') return 'Procurando "' + s(x.termo, 60) + '" no cadastro';
  if (nome === 'ver_empresa') return 'Abrindo ' + (x.empresa && !UUID.test(String(x.empresa)) ? s(x.empresa, 60) : 'a empresa');
  if (nome === 'agenda') return 'Olhando a agenda' + (x.pessoa ? ' de ' + s(x.pessoa, 30) : '');
  if (nome === 'consultar') { const T = TABELAS[x.tabela]; return 'Consultando ' + (T ? T.rotulo : s(x.tabela, 40)); }
  if (nome === 'perguntar_reforma') return 'Perguntando à base da Reforma';
  if (nome === 'buscar_arquivos') return 'Procurando no Drive' + (x.empresa && !UUID.test(String(x.empresa)) ? ' de ' + s(x.empresa, 60) : ' da empresa');
  if (nome === 'comparativo') return (x.e_se && typeof x.e_se === 'object' && Object.keys(x.e_se).length ? 'Refazendo o comparativo com o "e se"' : 'Fazendo a conta do comparativo')
    + (x.empresa && !UUID.test(String(x.empresa)) ? ' de ' + s(x.empresa, 60) : '');
  if (nome === 'conferir_boletos') return 'Conferindo os boletos com o Conta Azul' + (x.empresa && !UUID.test(String(x.empresa)) ? ' (' + s(x.empresa, 60) + ')' : '');
  if (nome === 'pagamentos_dos_clientes') return 'Vendo quem pagou e quem está devendo' + (x.empresa && !UUID.test(String(x.empresa)) && !/^(esta|essa|ela|aberta)$/i.test(String(x.empresa).trim()) ? ' (' + s(x.empresa, 60) + ')' : '');
  if (nome === 'propor_concluir_tarefas') return 'Separando as tarefas pra você confirmar';
  if (nome === 'propor_alterar_tarefas') return 'Separando o que muda pra você confirmar';
  if (nome === 'propor_registrar_historico') return 'Preparando a mensagem pro histórico';
  if (nome === 'propor_marcar_pago' || nome === 'propor_avancar_boletos') return 'Separando os boletos pra você confirmar';
  if (nome === 'propor_criar_tarefa') return 'Preparando a tarefa pra você conferir';
  if (nome === 'propor_enviar_mensagem') return 'Escrevendo a mensagem pra você conferir';
  if (nome === 'propor_revisao_atrasadas') return 'Preparando a revisão das atrasadas';
  if (nome === 'propor_ver_vigia') return 'Separando o que o vigia achou';
  if (nome === 'propor_incluir_reforma') return 'Separando as empresas pra campanha da Reforma';
  if (nome === 'propor_por_na_competencia') return 'Montando os boletos pra você conferir';
  if (nome === 'propor_ajustar_obrigacoes') return 'Separando as obrigações pra você confirmar';
  if (nome === 'propor_criar_lembrete') return 'Preparando o lembrete pra você conferir';
  if (nome === 'propor_ver_lembretes') return 'Separando os seus lembretes';
  return s(nome, 40);
}
