"""Teste do vigia do sistema no assistente do escritório (assets/js/vigia.js + o cartão "vigia" de assistente-acoes.js,
15/10/2026): o banco acha o que ficou pra trás ou desencontrado (vigia_achados, as regras rodam no próprio banco) e o
assistente mostra — na saudação do dia (quanto é de quem entrou, quantos urgentes), no recado de cada tela (o que é dali;
no hub do setor, o setor; na ficha da empresa, o que é dela) e no cartão, por grupo, com "Abrir" (a tela onde se resolve) e
"Ignorar" (com "Desfazer"; a aba "Ignorados" traz de volta). A função "assistente" entra como dublê, por
window.__mockInvoke (devolve o cartão do vigia como proposta); a função e as contas puras têm testes próprios
(tests/assistente-funcao.test.mjs e tests/vigia.test.mjs).
Sem login e sem banco: mesmo mock do conferir.py (quem está na tela é o Samuel, financeiro@, sócio); os achados
(inventados) entram por uma armadilha em window.__mockDb.

    python tests/harness/assistente-vigia.py

Confere:
  1. a saudação do dia diz quanto o vigia achou pra quem entrou (dos sócios, com "Ambos"), com os urgentes, e o botão
     "Ver o que o vigia achou" ao lado do "Revisar as atrasadas";
  2. o cartão: os grupos (o urgente primeiro), cada achado com o porquê, "Abrir" com o endereço da tela e "Ignorar"; a
     última olhada fica guardada (os "novos" da próxima saudação);
  3. ignorar tira da lista (no banco, só a situação) com "Desfazer"; desfazer volta;
  4. as abas: de todos (com de quem é cada um), os ignorados (quem ignorou e "Voltar a mostrar");
  5. o recado da tela (Admissões: os dois dali), "Ver quais" com o recorte e "Ver tudo"; o hub do DP; a ficha da empresa
     (o que é dela, depois do recado do resumo);
  6. o cartão proposto pela função, embaixo da resposta (o vigia no Fiscal);
  7. resolver ali mesmo (16/10/2026): quem vai cuidar da obrigação (leva a tarefa aberta junto, como em Obrigações
     fiscais), da tarefa e da rotina, descartar a proposta parada, os boletos do mês sem enviar (07/11/2026: um aviso por
     mês, com a lista do mês pra marcar como enviados) — com "Desfazer", o aviso às telas abertas e, passados os 10
     minutos, fora da lista, da saudação e dos recados até a conferência seguinte;
  8. a segunda leva: admissão registrada, rescisão concluída, a empresa da ficha sem vínculo (com a busca), o alvará
     renovado e o que é de ex-cliente (cobrança, obrigação), com o "nada voltou" quando mexeram depois;
  9. a terceira: vincular as obrigações do regime (as sugeridas marcadas), pôr na cobrança, o cadastro que segue a carteira;
 10. a quarta (20/10/2026): religar a obrigação comum desligada (quem cuida e, se ela vence no mês, a tarefa dele) e criar a
     tarefa do mês do vínculo que ficou sem — a mesma montagem da tela Obrigações fiscais —, com o "Desfazer";
 11. a quinta (31/10/2026): o cliente sem a mensalidade no Conta Azul — a função ca-vendas (dublê) confere e diz o que
     seria criado (o cadastro lá, o valor, o dia, o mês, o tipo, a conta, o vendedor), "Criar no Conta Azul" pede a
     confirmação e não tem "Desfazer"; o que já tem contrato ativo diz qual; e o cliente novo fora dos boletos do mês, posto
     no mês com o valor da base (com o "Desfazer");
 12. as perguntas pra equipe (02/11/2026): o link ?vigia=meus (o botão da cobrança no chat) abre o cartão; a pergunta de
     quem entrou tem "Responder" (as opções, o texto livre) e não tem "Ignorar"; a resposta grava a opção e o texto, com o
     "Desfazer"; a de outra pessoa (na aba de todos) diz pra quem é e espera por ela, sem "Responder";
  e sem erro de JavaScript.
Termina com código 1 se alguma checagem falhar.
Pré-requisito: pip install playwright e python -m playwright install chromium
"""
import sys, json, re, pathlib, datetime
sys.dont_write_bytecode = True
try: sys.stdout.reconfigure(encoding='utf-8')
except Exception: pass
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from conferir import montar_site, servir

HOJE = datetime.date.today()
AGORA = datetime.datetime.now(datetime.timezone.utc)
ISO = lambda dt: dt.strftime('%Y-%m-%dT%H:%M:%S+00:00')
E1, E2 = '9a1b2c3d-0000-4000-8000-0000000000f1', '9a1b2c3d-0000-4000-8000-0000000000f2'
CLIENTES = [{'id': E1, 'nome_principal': 'PADARIA DO TESTE LTDA', 'nome_fantasia': None, 'documento': '10000000000272', 'status': 'ativo', 'tipo_pessoa': 'PJ'},
            {'id': E2, 'nome_principal': 'OFICINA DE TESTE LTDA', 'nome_fantasia': None, 'documento': '10000000000353', 'status': 'ativo', 'tipo_pessoa': 'PJ'}]
def A(i, regra, titulo, detalhe, setor, resp, grav, link, **extra):
    a = {'id': 'vg-' + i, 'chave': regra + ':' + i, 'regra': regra, 'titulo': titulo, 'detalhe': detalhe, 'setor': setor, 'responsavel': resp, 'gravidade': grav,
         'so_socios': False, 'cliente_id': None, 'link': link, 'prazo': None, 'situacao': 'aberto', 'primeiro_visto': ISO(AGORA - datetime.timedelta(days=2)),
         'ultimo_visto': ISO(AGORA - datetime.timedelta(minutes=20)), 'ignorado_em': None, 'ignorado_por': None}
    a.update(extra); return a
ACHADOS = [
    A('1', 'admissao_nao_registrada', 'Admissão de FULANA DE TESTE (PADARIA DO TESTE LTDA) ainda não registrada', 'Começou a trabalhar e no sistema a admissão segue "recebida — a registrar".',
      'dp', 'Vitória', 'alta', 'dp-admissoes.html?admissao=ad-1', cliente_id=E1),
    A('2', 'admissao_sem_vinculo', 'Admissão de BELTRANO DE TESTE sem empresa vinculada', 'A empresa digitou "PADARIA TESTE" e o nome não bateu com o cadastro.', 'dp', 'Vitória', 'media', 'dp-admissoes.html?admissao=ad-2'),
    A('3', 'boleto_parado', 'Boletos de agosto/2026 sem enviar: 1 já venceu', 'Somam R$ 200,00 (o total de cada boleto, com os extras), ainda a emitir na grade. Falta: PADARIA DO TESTE.',
      'financeiro', 'Samuel', 'alta', 'financeiro-boletos.html', cliente_id=E1),
    A('4', 'cliente_sem_cobranca', 'OFICINA DE TESTE LTDA está na carteira e não tem cobrança', 'Nenhuma cobrança ativa na base de boletos.', 'financeiro', 'Samuel', 'media', 'financeiro-boletos.html', cliente_id=E2, so_socios=True),
    A('5', 'reforma_prazo', 'Opção do IBS/CBS por fora: faltam 15 dias e 3 casos estão sem decisão', 'Prazo 30/10.', 'fiscal', 'Ambos', 'media', 'fiscal-reforma.html'),
    A('6', 'tarefa_responsavel', 'Tarefa sem responsável: GIA DE TESTE', 'setor Fiscal', 'fiscal', 'Thalia', 'baixa', 'fiscal-tarefas.html'),
    A('7', 'cliente_sem_obrigacao', 'PADARIA DO TESTE LTDA sem nenhuma obrigação fiscal cadastrada', 'Cliente da carteira sem obrigação ativa.', 'fiscal', 'Thalia', 'media', 'fiscal-obrigacoes.html', cliente_id=E1),
    A('8', 'proposta_parada', 'Proposta de CLIENTE DE TESTE parada sem resposta', 'Está "apresentada" e sem mudança.', 'comercial', 'Samuel', 'baixa', 'comercial-precificacao.html',
      situacao='ignorado', ignorado_por='diego@macedoereis.com.br', ignorado_em=ISO(AGORA - datetime.timedelta(days=1))),
    A('9', 'alvara_vencendo', 'Alvará de PADARIA DO TESTE LTDA venceu', 'Já renovado.', 'societario', 'Adaini', 'alta', 'societario-alvaras.html', situacao='resolvido', cliente_id=E1)]
# o 7: os achados que se resolvem no cartão (com o registro de onde se resolve: ref_tabela/ref_id) e as linhas deles — a
# obrigação usa o vínculo sem responsável do banco falso (c1 · o1, com a tarefa aberta t71 e a repassada à mão t72) e a
# proposta, a apresentada pp1
DIA = lambda n: (HOJE + datetime.timedelta(days=n)).isoformat()
EXTRA = {
    'achados': [
        A('11', 'obrigacao_sem_responsavel', 'COMÉRCIO MODELO ME: obrigação sem responsável', 'EFD TESTE MENSAL sem ninguém da equipe.', 'fiscal', 'Thalia', 'media',
          'fiscal-obrigacoes.html', cliente_id='c1', ref_tabela='clientes', ref_id='c1'),
        A('12', 'tarefa_responsavel', 'Tarefa com responsável fora da equipe: DCTF DE TESTE', 'Está com "Fulano".', 'fiscal', 'Thalia', 'baixa', 'fiscal-tarefas.html',
          ref_tabela='tarefas', ref_id='t91'),
        A('13', 'rotina_sem_responsavel', 'Rotina sem responsável: BACKUP DE TESTE', 'Rotina da Gestão.', 'gestao', 'Ambos', 'baixa', 'gestao-rotinas.html', ref_tabela='rotinas', ref_id='r9'),
        A('14', 'proposta_parada', 'Proposta de PADARIA FICTÍCIA LTDA parada', 'Está "apresentada" e sem mudança.', 'comercial', 'Samuel', 'baixa', 'comercial-precificacao.html',
          ref_tabela='precificacoes', ref_id='pp1'),
        # os boletos do mês sem enviar (07/11/2026): um aviso por mês, sem o registro de um boleto — o mês vem no endereço
        A('15', 'boleto_parado', 'Boletos de setembro/2026 sem enviar: 1 vence em ' + '/'.join(reversed(DIA(1).split('-')))[:5],
          'Somam R$ 350,00 (o total de cada boleto, com os extras), ainda a emitir na grade. Falta: OFICINA DE TESTE. O outro do mês vence depois.',
          'financeiro', 'Samuel', 'media', 'financeiro-boletos.html?competencia=2026-09', cliente_id=E2, ref_tabela='cobrancas_mensais', ref_id=None)],
    'tabelas': {
        'tarefas': [{'id': 't91', 'titulo': 'DCTF DE TESTE', 'setor': 'fiscal', 'responsavel': 'Fulano', 'prazo': DIA(3), 'status': 'pendente', 'prioridade': 'media', 'cliente_id': None,
                     'proposta_id': None, 'hora': None, 'transicao_id': None, 'posicao': 910, 'concluida_em': None, 'concluida_por': None}],
        'rotinas': [{'id': 'r9', 'titulo': 'BACKUP DE TESTE', 'setor': 'gestao', 'responsavel': None, 'ativo': True, 'periodicidade': 'semanal', 'dia_semana': 1,
                     'ultima_execucao': None, 'adiada_para': None}],
        'cobrancas_mensais': [{'id': 'cb9', 'cliente_id': E2, 'competencia': '2026-09', 'valor': 350, 'vencimento': DIA(1), 'status': 'a_emitir', 'canal': None, 'responsavel': 'Samuel', 'itens_extras': []},
                              # o do mesmo mês que vence depois (emitido, com um extra e um tirado do boleto), o já enviado e o de outro mês: só o primeiro entra na lista
                              {'id': 'cb10', 'cliente_id': E1, 'competencia': '2026-09', 'valor': 200, 'vencimento': DIA(12), 'status': 'emitido', 'canal': None, 'responsavel': 'Samuel',
                               'itens_extras': [{'descricao': 'Honorário adicional anual', 'valor': 150}, {'descricao': 'Tirado do boleto', 'valor': 40, 'ignorado': True}]},
                              {'id': 'cb11', 'cliente_id': E1, 'competencia': '2026-09', 'valor': 90, 'vencimento': DIA(1), 'status': 'enviado', 'canal': None, 'responsavel': 'Samuel', 'itens_extras': []},
                              {'id': 'cb12', 'cliente_id': E1, 'competencia': '2026-08', 'valor': 80, 'vencimento': DIA(-20), 'status': 'a_emitir', 'canal': None, 'responsavel': 'Samuel', 'itens_extras': []}]}}
# o 8: a segunda leva — a admissão registrada, a rescisão concluída, a empresa da admissão sem vínculo (com a busca), o
# alvará renovado e o que segue ativo de quem saiu da carteira; e um achado com o registro de outra tabela (sem botão)
EXTRA2 = {
    'achados': [
        A('21', 'admissao_nao_registrada', 'Admissão de CICLANA DE TESTE (PADARIA DO TESTE LTDA) ainda não registrada', 'Começou a trabalhar e segue "em registro".', 'dp', 'Vitória', 'alta',
          'dp-admissoes.html?admissao=ad21', cliente_id=E1, ref_tabela='admissoes', ref_id='ad21'),
        A('22', 'admissao_sem_vinculo', 'Admissão de BELTRANA SEM EMPRESA sem empresa vinculada', 'A empresa digitou "OFICINA TESTE" e o nome não bateu com o cadastro.', 'dp', 'Vitória', 'media',
          'dp-admissoes.html?admissao=ad22', ref_tabela='admissoes', ref_id='ad22'),
        A('23', 'rescisao_pagamento', 'Rescisão de FULANO DE TESTE (OFICINA DE TESTE LTDA): pagamento chegando', 'Faltam 2 dias.', 'dp', 'Vitória', 'media',
          'dp-rescisoes.html?rescisao=rs23', cliente_id=E2, ref_tabela='rescisoes', ref_id='rs23'),
        A('24', 'alvara_vencendo', 'Alvará de funcionamento de PADARIA DO TESTE LTDA vence logo', 'Faltam 10 dias.', 'societario', 'Adaini', 'media', 'societario-alvaras.html',
          cliente_id=E1, ref_tabela='alvaras', ref_id='al24'),
        A('25', 'cobranca_ex_cliente', 'Cobrança ativa de ex-cliente: ANTIGA DE TESTE LTDA', 'Saiu da carteira e a cobrança segue ativa.', 'financeiro', 'Samuel', 'baixa',
          'financeiro-boletos.html', ref_tabela='cobrancas_config', ref_id='cc25'),
        A('26', 'obrigacao_ex_cliente', 'Obrigação ativa de ex-cliente: EFD TESTE MENSAL de ANTIGA DE TESTE LTDA', 'Saiu da carteira e a obrigação segue ativa.', 'fiscal', 'Thalia', 'media',
          'fiscal-obrigacoes.html', ref_tabela='cliente_obrigacoes', ref_id='v9'),
        A('27', 'alvara_vencendo', 'Alvará apontando pra outra tabela', 'Registro de outra tabela.', 'societario', 'Adaini', 'media', 'societario-alvaras.html',
          ref_tabela='clientes', ref_id='c1')],
    'tabelas': {
        'admissoes': [{'id': 'ad21', 'status': 'em_registro', 'cliente_id': E1, 'empresa_nome': 'PADARIA DO TESTE', 'funcionario_nome': 'CICLANA DE TESTE', 'registrada_em': None, 'registrada_por': None},
                      {'id': 'ad22', 'status': 'respondida', 'cliente_id': None, 'empresa_nome': 'OFICINA TESTE', 'funcionario_nome': 'BELTRANA SEM EMPRESA', 'registrada_em': None, 'registrada_por': None}],
        'rescisoes': [{'id': 'rs23', 'status': 'em_andamento', 'cliente_id': E2, 'funcionario_nome': 'FULANO DE TESTE', 'concluida_em': None, 'concluida_por': None}],
        'alvaras': [{'id': 'al24', 'status': 'vigente', 'vencimento': DIA(10), 'cliente_id': E1, 'tipo': 'Alvará de funcionamento'}],
        'cobrancas_config': [{'id': 'cc25', 'cliente_id': 'c9', 'ativo': True}],
        'cliente_obrigacoes': [{'id': 'v9', 'cliente_id': 'c9', 'obrigacao_id': 'o1', 'responsavel': 'Thalia', 'ativo': True}]}}
# o 9: a terceira leva — vincular as obrigações do regime (as sugeridas marcadas), pôr na cobrança, o cadastro que segue a
# carteira. Três empresas do Simples com obrigação (s41–s43) dão a conta da sugestão: o PGDAS de teste as três têm; o DEISS
# de Três Coroas é o da cidade da NOVA; a NFS-e de um cliente só fica nas outras
EXTRA3 = {
    'achados': [
        A('31', 'cliente_sem_obrigacao', 'NOVA DE TESTE LTDA sem nenhuma obrigação fiscal cadastrada', 'Cliente da carteira (Simples Nacional) sem obrigação ativa.', 'fiscal', 'Thalia', 'media',
          'fiscal-obrigacoes.html', cliente_id='k31', ref_tabela='clientes', ref_id='k31'),
        A('32', 'cliente_sem_cobranca', 'NOVA DE TESTE LTDA está na carteira e não tem cobrança', 'Nenhuma cobrança ativa na base de boletos.', 'financeiro', 'Samuel', 'media',
          'financeiro-boletos.html', cliente_id='k31', ref_tabela='clientes', ref_id='k31', so_socios=True),
        # a obrigação do regime que falta ligar (19/12/2026): a empresa tem outra obrigação, e o link diz qual falta
        A('34', 'cliente_sem_obrigacao', 'FALTA DE TESTE LTDA: falta ligar NFS-E DE UM CLIENTE', 'Cliente da carteira (Simples Nacional) sem esta obrigação do regime em Obrigações fiscais: NFS-E DE UM CLIENTE.',
          'fiscal', 'Thalia', 'media', 'fiscal-obrigacoes.html?faltam=o43', cliente_id='k34', ref_tabela='clientes', ref_id='k34'),
        A('33', 'cadastro_desencontrado', 'ANTIGA DE TESTE LTDA saiu da carteira e o cadastro segue ativo', 'Saída em 31/05/2025 na carteira.', 'comercial', 'Samuel', 'baixa',
          'clientes/editar.html?id=k33', cliente_id='k33', ref_tabela='clientes', ref_id='k33')],
    'tabelas': {
        'clientes': [{'id': 'k31', 'nome_principal': 'NOVA DE TESTE LTDA', 'regime_tributario': 'Simples Nacional', 'cidade': 'Três Coroas', 'status': 'ativo', 'documento': '10000000000999'},
                     {'id': 'k33', 'nome_principal': 'ANTIGA DE TESTE LTDA', 'status': 'ativo', 'data_fim_cliente': None, 'documento': '10000000000888'},
                     {'id': 'k34', 'nome_principal': 'FALTA DE TESTE LTDA', 'regime_tributario': 'Simples Nacional', 'cidade': 'Igrejinha', 'status': 'ativo', 'documento': '10000000000777'},
                     *[{'id': s, 'nome_principal': 'SIMPLES ' + s, 'regime_tributario': 'Simples Nacional', 'status': 'ativo'} for s in ('s41', 's42', 's43')]],
        'obrigacoes_fiscais': [{'id': 'o41', 'nome': 'DEISS - TRES COROAS', 'periodicidade': 'mensal', 'regimes_aplicaveis': ['SIMPLES NACIONAL'], 'ativo': True},
                               {'id': 'o42', 'nome': 'PGDAS DE TESTE', 'periodicidade': 'mensal', 'regimes_aplicaveis': ['SIMPLES NACIONAL'], 'ativo': True},
                               {'id': 'o43', 'nome': 'NFS-E DE UM CLIENTE', 'periodicidade': 'mensal', 'regimes_aplicaveis': ['SIMPLES NACIONAL'], 'ativo': True}],
        'cliente_obrigacoes': [{'id': 'v4' + str(i), 'cliente_id': c, 'obrigacao_id': o, 'responsavel': 'Thalia', 'ativo': True}
                               for i, (c, o) in enumerate([('s41', 'o42'), ('s41', 'o41'), ('s42', 'o42'), ('s42', 'o43'), ('s43', 'o42'), ('k34', 'o42')])],
        'precificacoes': [{'id': 'pp9', 'cliente_id': 'k31', 'cliente_nome': 'NOVA DE TESTE LTDA', 'status': 'fechada', 'honorario': 480, 'atualizado_em': DIA(-20) + 'T12:00:00Z'}],
        'carteira_info': [{'cliente_id': 'k33', 'entrada': '2025-01-01', 'saida': '2025-05-31'}]}}
# o 10: a quarta leva — a obrigação comum desligada (religar, com ou sem a tarefa do mês) e o vínculo ligado sem a tarefa do
# mês. O PGDAS de teste vence todo mês (dia 20); a DEFIS de teste, em todos os meses menos este
MES = HOJE.month; ANO = HOJE.year
def util(d):
    while d.weekday() >= 5: d += datetime.timedelta(days=1)
    return d
PRAZO_52 = util(datetime.date(ANO, MES, 15)); PRAZO_51 = util(datetime.date(ANO, MES, 20))
MM = '%02d/%d' % (MES, ANO)
EXTRA4 = {
    'achados': [
        A('41', 'obrigacao_desligada', 'EMPRESA 51 DE TESTE LTDA: PGDAS DE TESTE 51 desligada', '2 de 3 empresas do Simples Nacional têm ela ligada · nenhuma tarefa ainda. Desligada, a tarefa do mês não nasce.',
          'fiscal', 'Thalia', 'media', 'fiscal-obrigacoes.html', cliente_id='k51', ref_tabela='cliente_obrigacoes', ref_id='v51'),
        A('42', 'obrigacao_sem_tarefa', 'EMPRESA 52 DE TESTE LTDA: PGDAS DE TESTE 51 sem a tarefa de ' + MM, 'As outras empresas já têm a tarefa deste mês; esta ficou sem.',
          'fiscal', 'Thalia', 'media', 'fiscal-obrigacoes.html', cliente_id='k52', ref_tabela='cliente_obrigacoes', ref_id='v52', prazo=datetime.date(ANO, MES, 15).isoformat()),
        A('43', 'obrigacao_desligada', 'EMPRESA 53 DE TESTE LTDA: DEFIS DE TESTE desligada', '2 de 3 empresas do Simples Nacional têm ela ligada.',
          'fiscal', 'Thalia', 'media', 'fiscal-obrigacoes.html', cliente_id='k53', ref_tabela='cliente_obrigacoes', ref_id='v53')],
    'tabelas': {
        'clientes': [{'id': k, 'nome_principal': 'EMPRESA ' + k[1:] + ' DE TESTE LTDA', 'regime_tributario': 'Simples Nacional', 'status': 'ativo'} for k in ('k51', 'k52', 'k53')],
        'obrigacoes_fiscais': [{'id': 'o51', 'nome': 'PGDAS DE TESTE 51', 'periodicidade': 'mensal', 'dia_prazo': 20, 'meses_vencimento': list(range(1, 13)), 'competencia_offset_meses': 1,
                                'competencia_formato': 'MM/AAAA', 'regimes_aplicaveis': ['SIMPLES NACIONAL'], 'ativo': True},
                               {'id': 'o52', 'nome': 'DEFIS DE TESTE', 'periodicidade': 'anual', 'dia_prazo': 31, 'meses_vencimento': [m for m in range(1, 13) if m != MES],
                                'competencia_offset_meses': 1, 'competencia_formato': 'AAAA', 'regimes_aplicaveis': ['SIMPLES NACIONAL'], 'ativo': True}],
        'cliente_obrigacoes': [{'id': 'v51', 'cliente_id': 'k51', 'obrigacao_id': 'o51', 'responsavel': None, 'dia_prazo_override': None, 'ativo': False},
                               {'id': 'v52', 'cliente_id': 'k52', 'obrigacao_id': 'o51', 'responsavel': 'Thalia', 'dia_prazo_override': 15, 'ativo': True},
                               {'id': 'v53', 'cliente_id': 'k53', 'obrigacao_id': 'o52', 'responsavel': 'Adaini', 'dia_prazo_override': None, 'ativo': False}]}}
# o 11: a quinta leva — o cliente sem a mensalidade no Conta Azul (a função ca-vendas entra como dublê, por
# window.__caVendas) e o cliente novo fora dos boletos do último mês gerado
MES_ATUAL = HOJE.strftime('%Y-%m')
COMP = (HOJE.replace(day=1) - datetime.timedelta(days=1)).strftime('%Y-%m')
MM_COMP = COMP[5:7] + '/' + COMP[:4]
PROX = (HOJE.replace(day=28) + datetime.timedelta(days=4)).replace(day=10)
EXTRA5 = {
    'achados': [
        A('61', 'cliente_sem_contrato', 'METALIZADORA DE TESTE LTDA não tem a mensalidade no Conta Azul', 'Na carteira desde o começo do mês e nenhuma mensalidade no Conta Azul.',
          'financeiro', 'Samuel', 'media', 'financeiro-boletos.html', cliente_id='k61', ref_tabela='clientes', ref_id='k61', so_socios=True),
        A('62', 'cliente_sem_contrato', 'MERCADO DE TESTE LTDA não tem a mensalidade no Conta Azul', 'Na carteira desde o mês passado e nenhuma mensalidade no Conta Azul.',
          'financeiro', 'Samuel', 'media', 'financeiro-boletos.html', cliente_id='k62', ref_tabela='clientes', ref_id='k62', so_socios=True),
        A('63', 'cliente_sem_boleto', 'BOLETO DE TESTE LTDA ficou fora dos boletos de ' + MM_COMP, 'Com a base de boletos ativa e sem o boleto do mês.',
          'financeiro', 'Samuel', 'alta', 'financeiro-boletos.html?competencia=' + COMP, cliente_id='k63', ref_tabela='clientes', ref_id='k63')],
    'tabelas': {
        'clientes': [{'id': 'k61', 'nome_principal': 'METALIZADORA DE TESTE LTDA', 'status': 'ativo', 'documento': '30303030000130'},
                     {'id': 'k62', 'nome_principal': 'MERCADO DE TESTE LTDA', 'status': 'ativo', 'documento': '12345678000190'},
                     {'id': 'k63', 'nome_principal': 'BOLETO DE TESTE LTDA', 'status': 'ativo', 'documento': '20202020000120'}],
        'cobrancas_config': [{'id': 'cc63', 'cliente_id': 'k63', 'valor_base': 1500, 'dia_vencimento': 10, 'canal': 'whatsapp', 'contato_envio': 'Fulano', 'destino': '51999990000',
                              'responsavel': 'Samuel', 'ativo': True}]}}
CA_VENDAS = """
(() => {
  const MES = %s;
  const modelo = { numero: 402, cliente: 'CLIENTE MODELO LTDA', servico: 'HONORÁRIOS MENSAIS' };
  window.__contratos = [];
  window.__caVendas = async body => {
    if (body.modo === 'contrato_prever') {
      const id = body.clientes[0];
      const d = new Date(), p2 = n => String(n).padStart(2, '0');
      const base = { hoje: d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()), modelo, modelos: { mensal: modelo, mei: null }, vendedor: { id: 'v2', nome: 'SAMUEL REIS' } };
      if (id === 'k62') return { data: { ...base, itens: [{ cliente_id: 'k62', nome: 'MERCADO DE TESTE LTDA', pessoa: { id: 'p62', nome: '12.345.678 FULANO DE TESTE' },
        contrato_ativo: { numero: 398, valor: 850 }, sugerido: { tipo: 'mensal', valor: 850, dia: 10, inicio: MES, faltam: [] }, modelo, conta: { id: 'c1', nome: 'BANCO INTER - CONTA CORRENTE' } }] }, error: null };
      return { data: { ...base, itens: [{ cliente_id: id, nome: 'METALIZADORA DE TESTE LTDA', pessoa: null, contrato_ativo: null,
        sugerido: { tipo: 'mensal', valor: 1500, dia: 10, inicio: MES, faltam: [], de: { valor: 'proposta', dia: 'base', inicio: 'carteira' } }, modelo,
        conta: { id: 'c1', nome: 'BANCO INTER - CONTA CORRENTE' } }] }, error: null };
    }
    if (body.modo === 'contrato') {
      window.__contratos.push(...body.itens);
      const it = body.itens[0];
      return { data: { resultados: [{ cliente_id: it.cliente_id, nome: 'METALIZADORA DE TESTE LTDA', ok: true, pessoa_criada: true, pessoa: 'p61', contrato: { id: 'k403', numero: 403, id_venda: 'v1' },
        tipo: it.tipo, valor: it.valor, dia: it.dia, inicio: it.inicio, vendedor: 'SAMUEL REIS', por: 'financeiro@macedoereis.com.br' }] }, error: null };
    }
    return { data: { erro: 'Modo desconhecido.' }, error: null };
  };
})();
""" % json.dumps(MES_ATUAL)
# o 12: as perguntas pra equipe — uma pra quem está na tela (o Samuel, financeiro@) e uma pra Vitória
EXTRA6 = {
    'achados': [
        A('71', 'pergunta_aberta', 'Pergunta pra você: De qual mês é a tarefa de teste', 'A tarefa de teste de cada mês cuida de qual mês?', 'dp', 'Samuel', 'media',
          'dp-regras.html', ref_tabela='perguntas_equipe', ref_id='pq71'),
        A('72', 'pergunta_aberta', 'Pergunta pra você: Concluir a tarefa de teste sozinho', 'Quando o sistema vir feito, pode concluir?', 'dp', 'Vitória', 'media',
          'agenda.html', ref_tabela='perguntas_equipe', ref_id='pq72')],
    'tabelas': {
        'perguntas_equipe': [
            {'id': 'pq71', 'para': 'financeiro@macedoereis.com.br', 'assunto': 'De qual mês é a tarefa de teste', 'pergunta': 'A tarefa de teste de cada mês cuida de qual mês?',
             'opcoes': ['Do mês anterior', 'Do próprio mês'], 'aceita_texto': True, 'situacao': 'aberta', 'resposta': None, 'resposta_texto': None},
            {'id': 'pq72', 'para': 'rh@macedoereis.com.br', 'assunto': 'Concluir a tarefa de teste sozinho', 'pergunta': 'Quando o sistema vir feito, pode concluir?',
             'opcoes': ['Pode', 'Não pode'], 'aceita_texto': True, 'situacao': 'aberta', 'resposta': None, 'resposta_texto': None}]}}
ACOES = {'O que o vigia achou no fiscal?': {'tipo': 'vigia', 'ver': 'todos', 'setor': 'fiscal'}, 'O que dá pra resolver do vigia?': {'tipo': 'vigia', 'ver': 'todos'}}
SEMEAR = """
(() => {
  const CLIENTES = %s, ACHADOS = %s, ACOES = %s;
  const X = window.__vigiaExtra || {};
  let db;
  Object.defineProperty(window, '__mockDb', { configurable: true, get() { return db; }, set(v) {
    db = v; v.clientes.push(...CLIENTES); v.vigia_achados = ACHADOS.concat(X.achados || []); v.assistente_chat = []; v.admissoes = [];
    Object.entries(X.tabelas || {}).forEach(([t, linhas]) => { v[t] = (v[t] || []).concat(linhas); });
  } });
  // o que o cartão avisa às telas abertas
  window.__eventos = [];
  ['mr:tarefas-mudaram', 'mr:boletos-mudaram'].forEach(n => window.addEventListener(n, e => window.__eventos.push([n, e.detail])));
  window.__chamadas = [];
  window.__mockInvoke = async (nome, opts) => {
    window.__chamadas.push({ nome, body: JSON.parse(JSON.stringify(opts.body || {})) });
    if (nome === 'ca-vendas') return window.__caVendas ? window.__caVendas(opts.body || {}) : { data: null, error: { message: 'ca-vendas fora do teste' } };
    const ev = o => 'data: ' + JSON.stringify(o) + '\\n\\n';
    const acao = ACOES[opts.body.pergunta] || null;
    return { data: ev({ tipo: 'resposta', texto: 'O vigia achou 3 coisas no Fiscal.', ...(acao ? { acao } : {}) }), error: null };
  };
})();
""" % tuple(json.dumps(x, ensure_ascii=False) for x in (CLIENTES, ACHADOS, ACOES))
TOUR = "(() => { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).startsWith('mr_tour_') ? 'ok' : g.call(this, k); }; })()"

falhas = 0
def ok(cond, msg):
    global falhas
    print(('  ✓ ' if cond else '  ✗ ') + msg)
    if not cond: falhas += 1

def main():
    from playwright.sync_api import sync_playwright
    montar_site()
    srv, porta = servir(); base = f'http://127.0.0.1:{porta}/'
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        erros = []
        p = b.new_page(viewport={'width': 1400, 'height': 900})
        p.on('pageerror', lambda e: erros.append(str(e)))
        p.add_init_script(TOUR); p.add_init_script(SEMEAR); p.add_init_script('window.__assistenteRecados = true')
        achado = lambda i: p.evaluate('id => window.__mockDb.vigia_achados.find(a => a.id === id)', i)
        card = '.as-cartao-vigia'
        tit = lambda: p.inner_text(card + ' .as-cartao-tit')
        item = lambda trecho: card + ' li.as-vigia-item:has-text("' + trecho + '")'
        def limpar_dias(manter_saudacao=True):
            p.evaluate("m => { for (const k of Object.keys(localStorage)) if (k.startsWith('mr_assistente_dia:') && !(m && k.endsWith(':saudacao'))) localStorage.removeItem(k); }", manter_saudacao)

        # 1) a saudação do dia
        p.goto(base + 'index.html'); p.wait_for_selector('.as-lancador', timeout=5000)
        limpar_dias(False); p.evaluate("() => localStorage.removeItem('mr_vigia_visto:financeiro@macedoereis.com.br')")
        p.reload(); p.wait_for_selector('.as-recado:not([hidden])', timeout=6000)
        sauda = p.inner_text('.as-recado-txt')
        botoes = p.eval_on_selector_all('.as-recado .as-chip-acao', 'bs => bs.map(b => b.textContent)')
        ok('O vigia achou 3 coisas pra você conferir (1 urgente).' in sauda and botoes == ['Revisar as atrasadas', 'Ver o que o vigia achou'],
           f'a saudação diz o que o vigia achou pra quem entrou (do sócio, com "Ambos"), com o botão ({sauda[-70:]!r}, {botoes})')

        # 2) o cartão
        p.click('.as-recado .as-chip-acao:has-text("Ver o que o vigia achou")')
        p.wait_for_selector(card + ' .as-vigia-grupo', timeout=6000)
        grupos = p.eval_on_selector_all(card + ' .as-vigia-grupo > summary', 'ss => ss.map(s => s.textContent)')
        ok(tit() == 'O que o vigia achou pra você: 3' and 'O que o vigia achou pra você conferir:' in p.inner_text('.as-lista .as-msg.ia:last-child'),
           f'o cartão abre na conversa, com a conta de quem entrou ({tit()!r})')
        ok(grupos == ['Boletos sem enviar · 1urgente', 'Clientes sem cobrança · 1', 'Prazo da opção da Reforma · 1'] and p.evaluate("() => [...document.querySelectorAll('.as-cartao-vigia details')].every(d => d.open)"),
           f'os grupos, o urgente primeiro, abertos (poucos achados) ({grupos})')
        href = p.get_attribute(item('Boletos de agosto') + ' a', 'href')
        ok(href == base + 'financeiro-boletos.html' and 'Falta: PADARIA DO TESTE.' in p.inner_text(item('Boletos de agosto')) and p.is_visible(item('Boletos de agosto') + ' .as-tag'),
           f'cada achado com o porquê, "Abrir" (a tela onde se resolve) e a marca de urgente ({href})')
        ok(bool(p.evaluate("() => localStorage.getItem('mr_vigia_visto:financeiro@macedoereis.com.br')")) and 'Conferido ' in p.inner_text(card),
           'a última olhada fica guardada; o cartão diz quando o vigia conferiu')

        # 3) ignorar e desfazer
        p.click(item('Opção do IBS/CBS') + ' button:has-text("Ignorar")')
        p.wait_for_selector(item('Opção do IBS/CBS') + ' button:has-text("Desfazer")', timeout=5000)
        ok(achado('vg-5')['situacao'] == 'ignorado' and tit() == 'O que o vigia achou pra você: 2' and 'Ignorado.' in p.inner_text(item('Opção do IBS/CBS')),
           'ignorar: no banco, só a situação; o achado fica na lista com "Desfazer" e a conta baixa')
        p.click(item('Opção do IBS/CBS') + ' button:has-text("Desfazer")')
        p.wait_for_selector(item('Opção do IBS/CBS') + ' button:has-text("Ignorar")', timeout=5000)
        ok(achado('vg-5')['situacao'] == 'aberto' and tit() == 'O que o vigia achou pra você: 3', 'desfazer: volta pra lista')

        # 4) as abas
        p.click(card + ' .as-vigia-abas button:has-text("De todos")')
        p.wait_for_function("() => document.querySelector('.as-cartao-vigia .as-cartao-tit').textContent === 'O que o vigia achou: 7'", timeout=5000)
        ok('Com Vitória.' in p.inner_text(item('Admissão de FULANA')) and p.get_attribute(card + ' .as-vigia-abas button:has-text("De todos")', 'aria-pressed') == 'true',
           'de todos: os 7 abertos, com de quem é cada um (o resolvido não aparece)')
        p.click(card + ' .as-vigia-abas button:has-text("Ignorados")')
        p.wait_for_selector(item('Proposta de CLIENTE') + ' button:has-text("Voltar a mostrar")', timeout=5000)
        ontem = (HOJE - datetime.timedelta(days=1)).strftime('%d/%m/%Y')
        ok('Ignorado por Diego em ' + ontem + '.' in p.inner_text(item('Proposta de CLIENTE')), f'os ignorados: quem ignorou e quando ({p.inner_text(item("Proposta de CLIENTE"))[-60:]!r})')
        p.click(item('Proposta de CLIENTE') + ' button:has-text("Voltar a mostrar")')
        p.wait_for_function("() => document.querySelector('.as-cartao-vigia').innerText.includes('Nada ignorado.')", timeout=5000)
        ok(achado('vg-8')['situacao'] == 'aberto', '"Voltar a mostrar": o achado volta a aberto')
        # (o banco falso nasce de novo a cada página: o achado volta a ignorado)
        p.reload(); p.wait_for_selector('.as-painel:not([hidden]) ' + item('Proposta de CLIENTE'), timeout=6000)
        ok(p.get_attribute(card + ' .as-vigia-abas button:has-text("Ignorados")', 'aria-pressed') == 'true' and tit() == 'Ignorados: 1',
           f'recarregou: o cartão volta na aba em que estava, lendo o banco de novo ({tit()!r})')
        p.click('.as-acao[data-a="fechar"]'); p.wait_for_timeout(150)

        # 5) o recado da tela, o hub do setor e a ficha da empresa
        limpar_dias()
        p.goto(base + 'dp-admissoes.html'); p.wait_for_selector('.as-recado:not([hidden])', timeout=6000)
        rec = p.inner_text('.as-recado-txt')
        ok('O vigia achou 2 coisas pra conferir nesta tela (1 urgente).' in rec and p.inner_text('.as-recado .as-chip-acao') == 'Ver quais', f'o recado da tela: o que o vigia achou ali ({rec!r})')
        p.click('.as-recado .as-chip-acao'); p.wait_for_selector('.as-lista .as-msg.ia:last-child ' + card + ' .as-vigia-grupo', timeout=6000)
        ultimo = '.as-lista .as-msg.ia:last-child ' + card
        ok(p.inner_text(ultimo + ' .as-cartao-tit') == 'O que o vigia achou nesta tela: 2', f'"Ver quais": o cartão com o recorte da tela ({p.inner_text(ultimo + " .as-cartao-tit")!r})')
        p.click(ultimo + ' button:has-text("Ver tudo")')
        p.wait_for_function("u => document.querySelector(u + ' .as-cartao-tit').textContent === 'O que o vigia achou: 7'", arg=ultimo, timeout=5000)
        ok(True, '"Ver tudo" tira o recorte (os 7 abertos)')
        p.click('.as-acao[data-a="fechar"]'); p.wait_for_timeout(150)
        p.goto(base + 'dp.html'); p.wait_for_selector('.as-recado:not([hidden])', timeout=6000)
        ok('O vigia achou 2 coisas pra conferir no DP (1 urgente).' in p.inner_text('.as-recado-txt'), f'no hub do setor, o setor todo ({p.inner_text(".as-recado-txt")!r})')
        p.click('.as-recado-x')
        p.goto(base + 'clientes/editar.html?id=' + E1); p.wait_for_selector('.as-lancador', timeout=6000)
        achou, fim = None, datetime.datetime.now() + datetime.timedelta(seconds=25)
        while datetime.datetime.now() < fim and not achou:
            if p.is_visible('.as-recado'):
                t = p.inner_text('.as-recado-txt')
                if 'desta empresa' in t: achou = t; break
                p.click('.as-recado-x')   # o recado do resumo da empresa vem antes; o do vigia espera e tenta de novo
            p.wait_for_timeout(400)
        ok(achou is not None and 'O vigia achou 3 coisas pra conferir desta empresa (2 urgentes).' in achou, f'na ficha da empresa, o que é dela (o resolvido não conta) ({achou!r})')

        # 6) o cartão proposto pela função
        p.click('.as-lancador'); p.wait_for_timeout(200)
        p.fill('.as-entrada textarea', 'O que o vigia achou no fiscal?'); p.press('.as-entrada textarea', 'Enter')
        p.wait_for_selector('.as-lista .as-msg.ia:last-child ' + card + ' .as-vigia-grupo', timeout=6000)
        ok(p.inner_text('.as-lista .as-msg.ia:last-child ' + card + ' .as-cartao-tit') == 'O que o vigia achou no Fiscal: 3', 'a proposta da função: o cartão embaixo da resposta, com o recorte do setor')

        # 7) resolver ali mesmo (outra página: os achados com o registro de onde se resolvem e as linhas deles)
        p2 = b.new_page(viewport={'width': 1400, 'height': 900})
        p2.on('pageerror', lambda e: erros.append(str(e)))
        p2.add_init_script(TOUR); p2.add_init_script('window.__vigiaExtra = ' + json.dumps(EXTRA, ensure_ascii=False)); p2.add_init_script(SEMEAR)
        linha = lambda t, i: p2.evaluate('([t, i]) => window.__mockDb[t].find(x => x.id === i)', [t, i])
        historico = lambda: p2.evaluate("() => window.__mockDb.tarefa_historico.map(h => h.tarefa_id + ': ' + h.descricao)")
        guardados = lambda: p2.evaluate("() => Object.keys(JSON.parse(localStorage.getItem('mr_vigia_resolvidos:financeiro@macedoereis.com.br') || '{}'))")
        it2 = lambda trecho: card + ' li.as-vigia-item:has-text("' + trecho + '")'
        tit2 = lambda: p2.inner_text(card + ' .as-cartao-tit')
        abrir_grupos = lambda: p2.evaluate("() => document.querySelectorAll('.as-cartao-vigia details').forEach(d => { d.open = true; })")
        def clicar_e_esperar(trecho, botao, depois):
            p2.click(it2(trecho) + ' button:has-text("' + botao + '")')
            p2.wait_for_selector(it2(trecho) + ' button:has-text("' + depois + '")', timeout=5000)
        p2.goto(base + 'index.html'); p2.wait_for_selector('.as-lancador', timeout=5000)
        p2.click('.as-lancador'); p2.wait_for_timeout(200)
        p2.fill('.as-entrada textarea', 'O que dá pra resolver do vigia?'); p2.press('.as-entrada textarea', 'Enter')
        p2.wait_for_selector(card + ' .as-vigia-grupo', timeout=6000); abrir_grupos(); p2.wait_for_timeout(100)
        sel_obr = it2('COMÉRCIO MODELO ME: obrigação') + ' .as-vigia-resolver select'
        nomes = p2.eval_on_selector(sel_obr, 's => [...s.options].map(o => o.value)')
        BOL = 'Boletos de setembro/2026 sem enviar'
        boleto = p2.eval_on_selector_all(it2(BOL) + ' .as-vigia-resolver button', 'bs => bs.map(b => b.textContent)')
        ok(tit2() == 'O que o vigia achou: 12' and p2.input_value(sel_obr) == 'Thalia' and 'Ambos' not in nomes and p2.input_value(it2('BACKUP DE TESTE') + ' .as-vigia-resolver select') == 'Ambos'
           and p2.is_visible(it2('Proposta de PADARIA') + ' button:has-text("Descartar proposta")') and boleto == ['Marcar como enviados']
           and not p2.query_selector(it2('Boletos de agosto') + ' .as-vigia-resolver') and not p2.query_selector(it2('GIA DE TESTE') + ' .as-vigia-resolver'),
           f'os botões: quem vai cuidar (com o dono do setor já escolhido; na obrigação, sem "Ambos"), descartar a proposta, os boletos do mês enviados; achado sem o registro, sem botão ({tit2()!r}, {nomes}, {boleto})')

        clicar_e_esperar('COMÉRCIO MODELO ME: obrigação', 'Definir responsável', 'Desfazer')
        ok(linha('cliente_obrigacoes', 'v1')['responsavel'] == 'Thalia' and linha('tarefas', 't71')['responsavel'] == 'Thalia' and linha('tarefas', 't72')['responsavel'] == 'Adaini'
           and historico() == ['t71: Responsável definido pela obrigação: Thalia — pelo assistente do escritório (vigia).']
           and '✓ 1 obrigação passada pra Thalia (e 1 tarefa aberta).' in p2.inner_text(it2('COMÉRCIO MODELO ME: obrigação')) and tit2() == 'O que o vigia achou: 11' and guardados() == ['vg-11'],
           f'obrigação: o vínculo e a tarefa aberta dele vão pra Thalia (a repassada à mão fica), com o histórico; o achado fica resolvido, com "Desfazer", e a conta baixa ({tit2()!r}, {historico()})')
        clicar_e_esperar('COMÉRCIO MODELO ME: obrigação', 'Desfazer', 'Definir responsável')
        ok(linha('cliente_obrigacoes', 'v1')['responsavel'] is None and linha('tarefas', 't71')['responsavel'] is None and tit2() == 'O que o vigia achou: 12' and guardados() == [],
           'desfazer: o vínculo e a tarefa voltam a sem ninguém, e o achado volta pra lista')

        p2.select_option(it2('DCTF DE TESTE') + ' .as-vigia-resolver select', 'Vitória')
        clicar_e_esperar('DCTF DE TESTE', 'Definir responsável', 'Desfazer')
        ok(linha('tarefas', 't91')['responsavel'] == 'Vitória' and '✓ Tarefa passada pra Vitória.' in p2.inner_text(it2('DCTF DE TESTE'))
           and 't91: Responsável alterado de Fulano para Vitória — pelo assistente do escritório (vigia).' in historico(),
           'tarefa: com quem foi escolhido (a regra do "passar" do assistente, com o histórico)')
        clicar_e_esperar('BACKUP DE TESTE', 'Definir responsável', 'Desfazer')
        ok(linha('rotinas', 'r9')['responsavel'] == 'Ambos' and '✓ Rotina passada pra Ambos.' in p2.inner_text(it2('BACKUP DE TESTE')), 'rotina: com quem o vigia sugeriu ("Ambos")')

        data_pp1 = linha('precificacoes', 'pp1')['atualizado_em']
        clicar_e_esperar('Proposta de PADARIA', 'Descartar proposta', 'Desfazer')
        ok(linha('precificacoes', 'pp1')['status'] == 'descartada' and '✓ Proposta descartada.' in p2.inner_text(it2('Proposta de PADARIA')), 'proposta: descartada, como no seletor da Precificação')
        clicar_e_esperar('Proposta de PADARIA', 'Desfazer', 'Descartar proposta')
        ok(linha('precificacoes', 'pp1')['status'] == 'apresentada' and linha('precificacoes', 'pp1')['atualizado_em'] == data_pp1,
           'desfazer: volta a "apresentada" com a mesma data (pro vigia, parada desde o mesmo dia)')

        # os boletos do mês sem enviar: quantos faltam naquele mês e o total (o enviado e o de outro mês ficam de fora; o extra
        # tirado do boleto não soma), "Marcar os N como enviados" num clique e, no "Escolher quais", a lista com as caixas
        p2.click(it2(BOL) + ' button:has-text("Marcar como enviados")')
        p2.wait_for_selector(it2(BOL) + ' button:has-text("Escolher quais")', timeout=5000)
        txt2 = lambda sel: p2.inner_text(sel).replace('\xa0', ' ')
        ok('2 boletos de 09/2026 ainda sem enviar, R$ 700,00 no total.' in txt2(it2(BOL)) and txt2(it2(BOL) + ' .as-botao-pri') == 'Marcar os 2 como enviados'
           and not p2.query_selector(it2(BOL) + ' .as-vigia-resolver .as-cartao-lista'),
           f'o resumo do mês: quantos faltam e o total, com o botão de todos, sem a lista ({txt2(it2(BOL))[-160:]!r})')
        p2.click(it2(BOL) + ' button:has-text("Escolher quais")')
        p2.wait_for_selector(it2(BOL) + ' .as-vigia-resolver .as-cartao-lista', timeout=5000)
        lst = p2.eval_on_selector_all(it2(BOL) + ' .as-vigia-resolver .as-cartao-lista input', 'cs => cs.map(c => c.dataset.id + (c.checked ? "+" : "-"))')
        ok(lst == ['cb9+', 'cb10+'] and txt2(it2(BOL) + ' .as-botao-pri') == 'Marcar 2 como enviados (R$ 700,00)' and 'R$ 350,00 com os extras' in txt2(it2(BOL) + ' .as-vigia-resolver .as-cartao-lista')
           and not p2.query_selector(it2(BOL) + ' button:has-text("Escolher quais")'),
           f'escolher quais: a lista do mês, o primeiro a vencer em cima, todos marcados, e o botão com a soma dos totais ({lst}, {txt2(it2(BOL) + " .as-botao-pri")!r})')
        p2.uncheck(it2(BOL) + ' input[data-id="cb10"]')
        ok(txt2(it2(BOL) + ' .as-botao-pri') == 'Marcar como enviado', 'desmarcar um: o botão acompanha')
        p2.click(it2(BOL) + ' .as-botao-pri'); p2.wait_for_selector(it2(BOL) + ' button:has-text("Desfazer")', timeout=5000)
        eventos = p2.evaluate('() => window.__eventos')
        ok(linha('cobrancas_mensais', 'cb9')['status'] == 'enviado' and linha('cobrancas_mensais', 'cb10')['status'] == 'emitido'
           and linha('cobrancas_mensais', 'cb12')['status'] == 'a_emitir' and ['mr:boletos-mudaram', {'mudancas': [{'id': 'cb9', 'status': 'enviado'}]}] in eventos
           and '✓ Boleto marcado como enviado.' in p2.inner_text(it2(BOL)) and any(e[0] == 'mr:tarefas-mudaram' for e in eventos) and tit2() == 'O que o vigia achou: 9',
           f'boletos: só o marcado vira enviado; as telas abertas ficam sabendo (a grade de boletos, a Agenda) ({tit2()!r})')
        # a conferência de hora em hora roda dentro dos 10 minutos e tira o achado do banco: o "Desfazer" continua no cartão
        p2.evaluate("() => { window.__mockDb.vigia_achados.find(a => a.id === 'vg-15').situacao = 'resolvido'; }")
        p2.click(card + ' .as-vigia-abas button:has-text("De todos")'); p2.wait_for_timeout(500); abrir_grupos(); p2.wait_for_timeout(100)
        ok(p2.is_visible(it2(BOL) + ' button:has-text("Desfazer")') and tit2() == 'O que o vigia achou: 9',
           f'a conferência rodou dentro dos 10 minutos: o resolvido continua no cartão, com o "Desfazer" ({tit2()!r})')
        p2.click(it2(BOL) + ' button:has-text("Desfazer")')
        p2.wait_for_selector(it2('Desfeito. O vigia já tinha conferido'), timeout=5000)
        ok(linha('cobrancas_mensais', 'cb9')['status'] == 'a_emitir' and 'vg-15' not in guardados(),
           'desfazer depois da conferência: o boleto volta a "a emitir" e o cartão diz que o achado volta na conferência seguinte')

        # (o banco falso nasce de novo a cada página: o boleto volta aberto, como na conferência seguinte)
        p2.reload(); p2.wait_for_selector('.as-painel:not([hidden]) ' + card + ' .as-vigia-grupo', timeout=6000); abrir_grupos(); p2.wait_for_timeout(100)
        ok(p2.is_visible(it2('DCTF DE TESTE') + ' button:has-text("Desfazer")') and tit2() == 'O que o vigia achou: 10', f'recarregou: os resolvidos voltam com o "Desfazer" ({tit2()!r})')
        # passados os 10 minutos do "Desfazer" (a hora de cada um, na conversa guardada, vai 11 minutos pra trás)
        p2.evaluate("""() => { const k = 'mr_assistente:escritorio', j = JSON.parse(sessionStorage.getItem(k)), antes = new Date(Date.now() - 11 * 60e3).toISOString();
          j.msgs.forEach(m => { if (m.acao && m.acao.resolvidos) Object.values(m.acao.resolvidos).forEach(x => { x.em = antes; }); });
          sessionStorage.setItem(k, JSON.stringify(j)); }""")
        p2.reload(); p2.wait_for_selector('.as-painel:not([hidden]) ' + card + ' .as-vigia-grupo', timeout=6000); abrir_grupos(); p2.wait_for_timeout(100)
        ok(not p2.query_selector(it2('DCTF DE TESTE')) and not p2.query_selector(it2('BACKUP DE TESTE')) and p2.is_visible(it2(BOL) + ' button:has-text("Marcar como enviados")')
           and tit2() == 'O que o vigia achou: 10', f'passados os 10 minutos: os resolvidos saem da lista até a conferência seguinte (o desfeito, não) ({tit2()!r})')
        p2.click('.as-acao[data-a="fechar"]'); p2.wait_for_timeout(150)
        p2.add_init_script('window.__assistenteRecados = true')
        p2.goto(base + 'index.html'); p2.wait_for_selector('.as-recado:not([hidden])', timeout=6000)
        sauda2 = p2.inner_text('.as-recado-txt')
        ok('O vigia achou 5 coisas pra você conferir (1 urgente).' in sauda2, f'a saudação do dia também não conta o resolvido (a rotina; o boleto foi desfeito) ({sauda2[-70:]!r})')

        # 8) a segunda leva (outra página: os achados e as linhas deles)
        p3 = b.new_page(viewport={'width': 1400, 'height': 900})
        p3.on('pageerror', lambda e: erros.append(str(e)))
        p3.add_init_script(TOUR); p3.add_init_script('window.__vigiaExtra = ' + json.dumps(EXTRA2, ensure_ascii=False)); p3.add_init_script(SEMEAR)
        l3 = lambda t, i: p3.evaluate('([t, i]) => window.__mockDb[t].find(x => x.id === i)', [t, i])
        it3 = lambda trecho: card + ' li.as-vigia-item:has-text("' + trecho + '")'
        tit3 = lambda: p3.inner_text(card + ' .as-cartao-tit')
        abrir3 = lambda: p3.evaluate("() => document.querySelectorAll('.as-cartao-vigia details').forEach(d => { d.open = true; })")
        def clicar3(trecho, botao, depois):
            p3.click(it3(trecho) + ' button:has-text("' + botao + '")')
            p3.wait_for_selector(it3(trecho) + ' button:has-text("' + depois + '")', timeout=5000)
        p3.goto(base + 'index.html'); p3.wait_for_selector('.as-lancador', timeout=5000)
        p3.click('.as-lancador'); p3.wait_for_timeout(200)
        p3.fill('.as-entrada textarea', 'O que dá pra resolver do vigia?'); p3.press('.as-entrada textarea', 'Enter')
        p3.wait_for_selector(card + ' .as-vigia-grupo', timeout=6000); abrir3(); p3.wait_for_timeout(100)
        rot = lambda trecho: p3.eval_on_selector_all(it3(trecho) + ' .as-vigia-resolver button', 'bs => bs.map(b => b.textContent)')
        ok(tit3() == 'O que o vigia achou: 14' and rot('CICLANA') == ['Marcar como registrada'] and rot('FULANO DE TESTE') == ['Marcar como concluída']
           and rot('BELTRANA') == ['Vincular a empresa'] and rot('Alvará de funcionamento') == ['Renovar'] and p3.is_disabled(it3('Alvará de funcionamento') + ' button:has-text("Renovar")')
           and rot('Cobrança ativa de ex-cliente') == ['Parar a cobrança'] and rot('EFD TESTE MENSAL de ANTIGA') == ['Desativar a obrigação']
           and not p3.query_selector(it3('Alvará apontando pra outra tabela') + ' .as-vigia-resolver'),
           f'os botões da segunda leva; o achado que aponta pra outra tabela fica sem botão ({tit3()!r})')

        clicar3('CICLANA', 'Marcar como registrada', 'Desfazer')
        ad21 = l3('admissoes', 'ad21')
        ok(ad21['status'] == 'registrada' and ad21['registrada_por'] == 'financeiro@macedoereis.com.br' and bool(ad21['registrada_em'])
           and any(e[0] == 'mr:tarefas-mudaram' for e in p3.evaluate('() => window.__eventos'))
           and '✓ Admissão registrada (e a tarefa dela, concluída).' in p3.inner_text(it3('CICLANA')), 'admissão: registrada, com quando e quem (como o seletor da tela); a Agenda fica sabendo')
        clicar3('CICLANA', 'Desfazer', 'Marcar como registrada')
        ad21 = l3('admissoes', 'ad21')
        ok(ad21['status'] == 'em_registro' and ad21['registrada_por'] is None and ad21['registrada_em'] is None, 'desfazer: volta a "em registro", sem o quando e o quem')
        clicar3('FULANO DE TESTE', 'Marcar como concluída', 'Desfazer')
        ok(l3('rescisoes', 'rs23')['status'] == 'concluida' and l3('rescisoes', 'rs23')['concluida_por'] == 'financeiro@macedoereis.com.br', 'rescisão: concluída, com quando e quem')

        p3.click(it3('BELTRANA') + ' button:has-text("Vincular a empresa")')
        p3.wait_for_selector(it3('BELTRANA') + ' .as-vigia-empresa:has-text("OFICINA DE TESTE LTDA")', timeout=5000)
        busca = p3.input_value(it3('BELTRANA') + ' .as-vigia-busca input')
        p3.click(it3('BELTRANA') + ' .as-vigia-empresa:has-text("OFICINA DE TESTE LTDA")')
        p3.wait_for_selector(it3('BELTRANA') + ' button:has-text("Desfazer")', timeout=5000)
        ok(busca == 'OFICINA TESTE' and l3('admissoes', 'ad22')['cliente_id'] == E2 and '✓ Vinculada a OFICINA DE TESTE LTDA.' in p3.inner_text(it3('BELTRANA')),
           f'vínculo: a busca começa pelo nome que a empresa digitou; escolher a empresa vincula ({busca!r})')

        data_al = it3('Alvará de funcionamento') + ' input[type=date]'
        p3.fill(data_al, DIA(0)); p3.click(it3('Alvará de funcionamento') + ' button:has-text("Renovar")')
        p3.wait_for_selector(it3('Alvará de funcionamento') + ' .as-cartao-erro', timeout=5000)
        ok('depois de hoje' in p3.inner_text(it3('Alvará de funcionamento') + ' .as-cartao-erro') and p3.is_visible(it3('Alvará de funcionamento') + ' button:has-text("Renovar")')
           and l3('alvaras', 'al24')['vencimento'] == DIA(10), 'alvará: a data de hoje não renova — o erro aparece e o botão volta')
        p3.fill(data_al, DIA(20)); clicar3('Alvará de funcionamento', 'Renovar', 'Desfazer')
        guardados3 = p3.evaluate("() => Object.keys(JSON.parse(localStorage.getItem('mr_vigia_resolvidos:financeiro@macedoereis.com.br') || '{}'))")
        ok(l3('alvaras', 'al24')['vencimento'] == DIA(20) and 'o vigia continua avisando' in p3.inner_text(it3('Alvará de funcionamento')) and 'vg-24' not in guardados3,
           'alvará renovado por pouco tempo (vence em até 30 dias): o vigia continua avisando, e ele não sai desta máquina')
        clicar3('Alvará de funcionamento', 'Desfazer', 'Renovar')
        p3.fill(data_al, DIA(400)); clicar3('Alvará de funcionamento', 'Renovar', 'Desfazer')
        hist_al = p3.evaluate("() => window.__mockDb.alvara_historico.map(h => h.descricao)")
        dbr = lambda n: (HOJE + datetime.timedelta(days=n)).strftime('%d/%m/%Y')
        ok(l3('alvaras', 'al24')['vencimento'] == DIA(400) and l3('alvaras', 'al24')['status'] == 'vigente' and len(hist_al) == 3
           and hist_al[-1] == 'Renovado: vencimento ' + dbr(10) + ' → ' + dbr(400) + ' — pelo assistente do escritório (vigia).'
           and '✓ Renovado até ' + dbr(400) + '.' in p3.inner_text(it3('Alvará de funcionamento')),
           f'alvará: renovado, vigente, com a linha na linha do tempo (como o "Renovar" da tela) ({hist_al})')

        clicar3('Cobrança ativa de ex-cliente', 'Parar a cobrança', 'Desfazer')
        ok(l3('cobrancas_config', 'cc25')['ativo'] is False, 'ex-cliente: a cobrança sai da base de boletos')
        clicar3('EFD TESTE MENSAL de ANTIGA', 'Desativar a obrigação', 'Desfazer')
        ok(l3('cliente_obrigacoes', 'v9')['ativo'] is False, 'ex-cliente: a obrigação desativa')
        clicar3('EFD TESTE MENSAL de ANTIGA', 'Desfazer', 'Desativar a obrigação')
        ok(l3('cliente_obrigacoes', 'v9')['ativo'] is True, 'desfazer: a obrigação volta ativa')
        # alguém reativou a cobrança na tela de Boletos: o "Desfazer" daqui não tem o que voltar
        p3.evaluate("() => { const c = window.__mockDb.cobrancas_config.find(x => x.id === 'cc25'); c.ativo = true; }")
        p3.click(it3('Cobrança ativa de ex-cliente') + ' button:has-text("Desfazer")')
        p3.wait_for_selector(it3('Nada voltou'), timeout=5000)
        ok(l3('cobrancas_config', 'cc25')['ativo'] is True, 'desfazer depois de mexerem na tela: "nada voltou", sem gravar por cima')
        p3.click(card + ' .as-vigia-abas button:has-text("De todos")'); p3.wait_for_timeout(500); abrir3(); p3.wait_for_timeout(100)
        ok(tit3() == 'O que o vigia achou: 10' and p3.is_visible(it3('CICLANA') + ' button:has-text("Marcar como registrada")'),
           f'a conta: os resolvidos saem; os desfeitos voltam com o botão ({tit3()!r})')

        # 9) a terceira leva: vincular obrigações, pôr na cobrança, o cadastro que segue a carteira
        p4 = b.new_page(viewport={'width': 1400, 'height': 900})
        p4.on('pageerror', lambda e: erros.append(str(e)))
        p4.add_init_script(TOUR); p4.add_init_script('window.__vigiaExtra = ' + json.dumps(EXTRA3, ensure_ascii=False)); p4.add_init_script(SEMEAR)
        l4 = lambda t, i: p4.evaluate('([t, i]) => window.__mockDb[t].find(x => x.id === i)', [t, i])
        it4 = lambda trecho: card + ' li.as-vigia-item:has-text("' + trecho + '")'
        abrir4 = lambda: p4.evaluate("() => document.querySelectorAll('.as-cartao-vigia details.as-vigia-grupo').forEach(d => { d.open = true; })")
        vinc = lambda: p4.evaluate("() => window.__mockDb.cliente_obrigacoes.filter(v => v.cliente_id === 'k31').map(v => v.obrigacao_id + ':' + v.responsavel + ':' + v.ativo).sort()")
        p4.goto(base + 'index.html'); p4.wait_for_selector('.as-lancador', timeout=5000)
        p4.click('.as-lancador'); p4.wait_for_timeout(200)
        p4.fill('.as-entrada textarea', 'O que dá pra resolver do vigia?'); p4.press('.as-entrada textarea', 'Enter')
        p4.wait_for_selector(card + ' .as-vigia-grupo', timeout=6000); abrir4(); p4.wait_for_timeout(100)
        rot4 = lambda trecho: p4.eval_on_selector_all(it4(trecho) + ' .as-vigia-resolver button', 'bs => bs.map(b => b.textContent)')
        ok(rot4('sem nenhuma obrigação') == ['Vincular obrigações'] and rot4('não tem cobrança') == ['Pôr na cobrança'] and rot4('ANTIGA DE TESTE') == ['Marcar o cadastro como inativo'],
           'os botões da terceira leva: vincular obrigações, pôr na cobrança, o cadastro como inativo (saiu da carteira)')

        p4.click(it4('sem nenhuma obrigação') + ' button:has-text("Vincular obrigações")')
        p4.wait_for_selector(it4('sem nenhuma obrigação') + ' .as-vigia-busca .as-cartao-lista', timeout=5000)
        marcadas = p4.eval_on_selector_all(it4('sem nenhuma obrigação') + ' .as-vigia-busca input[type=checkbox]:checked', 'cs => cs.map(c => c.closest("label").querySelector("b").textContent).sort()')
        outras = p4.eval_on_selector_all(it4('sem nenhuma obrigação') + ' .as-vigia-outras input[type=checkbox]', 'cs => cs.map(c => c.closest("label").querySelector("b").textContent + (c.checked ? "*" : "")).sort()')
        botao_v = p4.inner_text(it4('sem nenhuma obrigação') + ' .as-vigia-busca button.as-botao-pri')
        ok(marcadas == ['DEISS - TRES COROAS', 'PGDAS DE TESTE'] and 'NFS-E DE UM CLIENTE' in outras and all(not x.endswith('*') for x in outras)
           and p4.input_value(it4('sem nenhuma obrigação') + ' .as-vigia-busca select') == 'Thalia' and botao_v == 'Vincular as 2 marcadas',
           f'vincular obrigações: as do regime, com as sugeridas marcadas (a que as empresas do Simples têm e o DEISS da cidade); as outras sem marcar ({marcadas}, {outras}, {botao_v!r})')
        p4.click(it4('sem nenhuma obrigação') + ' .as-vigia-busca button.as-botao-pri')
        p4.wait_for_selector(it4('sem nenhuma obrigação') + ' button:has-text("Desfazer")', timeout=5000)
        ok(vinc() == ['o41:Thalia:true', 'o42:Thalia:true'] and '✓ 2 obrigações vinculadas, com Thalia.' in p4.inner_text(it4('sem nenhuma obrigação')),
           f'vincular: as marcadas entram com quem cuida, como o "Vincular" da tela ({vinc()})')
        p4.click(it4('sem nenhuma obrigação') + ' button:has-text("Desfazer")')
        p4.wait_for_selector(it4('sem nenhuma obrigação') + ' button:has-text("Vincular obrigações")', timeout=5000)
        ok(vinc() == [], 'desfazer: os vínculos novos saem (ainda sem tarefa)')
        # a obrigação do regime que falta ligar (19/12/2026): o link do achado diz quais (faltam=), e o cartão já deixa marcada
        p4.click(it4('falta ligar NFS-E') + ' button:has-text("Vincular obrigações")')
        p4.wait_for_selector(it4('falta ligar NFS-E') + ' .as-vigia-busca .as-cartao-lista', timeout=5000)
        m34 = p4.eval_on_selector_all(it4('falta ligar NFS-E') + ' .as-vigia-busca input[type=checkbox]:checked', 'cs => cs.map(c => c.closest("label").querySelector("b").textContent).sort()')
        o34 = p4.eval_on_selector_all(it4('falta ligar NFS-E') + ' .as-vigia-outras input[type=checkbox]', 'cs => cs.map(c => c.closest("label").querySelector("b").textContent + (c.checked ? "*" : "")).sort()')
        ok(m34 == ['NFS-E DE UM CLIENTE'] and 'DEISS - TRES COROAS' in o34 and all(not x.endswith('*') for x in o34) and 'as que faltam ligar' in p4.inner_text(it4('falta ligar NFS-E') + ' .as-vigia-busca'),
           f'a obrigação do regime que falta ligar: a do link do achado vem marcada, mesmo sem ser a comum ({m34}, {o34})')
        p4.click(it4('falta ligar NFS-E') + ' .as-vigia-busca button:has-text("Cancelar")')

        p4.click(it4('não tem cobrança') + ' button:has-text("Pôr na cobrança")')
        p4.wait_for_selector(it4('não tem cobrança') + ' input.as-vigia-valor', timeout=5000)
        valor_sug = p4.input_value(it4('não tem cobrança') + ' input.as-vigia-valor')
        p4.fill(it4('não tem cobrança') + ' input.as-vigia-dia', '15')
        p4.click(it4('não tem cobrança') + ' .as-vigia-resolver button.as-botao-pri')
        p4.wait_for_selector(it4('não tem cobrança') + ' button:has-text("Desfazer")', timeout=5000)
        cfg = p4.evaluate("() => window.__mockDb.cobrancas_config.find(c => c.cliente_id === 'k31')")
        txt_cob = p4.inner_text(it4('não tem cobrança')).replace('\xa0', ' ')
        ok(valor_sug == '480' and cfg and cfg['valor_base'] == 480 and cfg['dia_vencimento'] == 15 and cfg['ativo'] is True and cfg['canal'] == 'whatsapp'
           and 'R$ 480,00, vencimento dia 15' in txt_cob, f'pôr na cobrança: o valor sugerido pela proposta fechada, o dia escolhido, na base de boletos ({valor_sug!r}, {cfg})')

        p4.click(it4('ANTIGA DE TESTE') + ' button:has-text("Marcar o cadastro como inativo")')
        p4.wait_for_selector(it4('ANTIGA DE TESTE') + ' button:has-text("Desfazer")', timeout=5000)
        k33 = l4('clientes', 'k33')
        ok(k33['status'] == 'inativo' and k33['data_fim_cliente'] == '2025-05-31' and '✓ Cadastro marcado como inativo (fim como cliente: 31/05/2025).' in p4.inner_text(it4('ANTIGA DE TESTE')),
           f'o cadastro segue a carteira: inativo, com o fim como cliente na data da saída ({k33})')
        p4.click(it4('ANTIGA DE TESTE') + ' button:has-text("Desfazer")')
        p4.wait_for_selector(it4('ANTIGA DE TESTE') + ' button:has-text("Marcar o cadastro como inativo")', timeout=5000)
        k33 = l4('clientes', 'k33')
        ok(k33['status'] == 'ativo' and k33['data_fim_cliente'] is None, 'desfazer: o cadastro volta como estava')

        # 10) a quarta leva: religar a obrigação desligada e criar a tarefa do mês que ficou faltando
        p5 = b.new_page(viewport={'width': 1400, 'height': 900})
        p5.on('pageerror', lambda e: erros.append(str(e)))
        p5.add_init_script(TOUR); p5.add_init_script('window.__vigiaExtra = ' + json.dumps(EXTRA4, ensure_ascii=False)); p5.add_init_script(SEMEAR)
        l5 = lambda t, i: p5.evaluate('([t, i]) => window.__mockDb[t].find(x => x.id === i)', [t, i])
        tarefas_de = lambda c: p5.evaluate('c => window.__mockDb.tarefas.filter(t => t.cliente_id === c)', c)
        it5 = lambda trecho: card + ' li.as-vigia-item:has-text("' + trecho + '")'
        abrir5 = lambda: p5.evaluate("() => document.querySelectorAll('.as-cartao-vigia details.as-vigia-grupo').forEach(d => { d.open = true; })")
        def clicar5(trecho, botao, depois):
            p5.click(it5(trecho) + ' button:has-text("' + botao + '")')
            p5.wait_for_selector(it5(trecho) + ' button:has-text("' + depois + '")', timeout=5000)
        p5.goto(base + 'index.html'); p5.wait_for_selector('.as-lancador', timeout=5000)
        p5.click('.as-lancador'); p5.wait_for_timeout(200)
        p5.fill('.as-entrada textarea', 'O que dá pra resolver do vigia?'); p5.press('.as-entrada textarea', 'Enter')
        p5.wait_for_selector(card + ' .as-vigia-grupo', timeout=6000); abrir5(); p5.wait_for_timeout(100)
        rot5 = lambda trecho: p5.eval_on_selector_all(it5(trecho) + ' .as-vigia-resolver button', 'bs => bs.map(b => b.textContent)')
        grupos5 = p5.eval_on_selector_all(card + ' .as-vigia-grupo > summary', 'ss => ss.map(s => s.textContent)')
        ok(rot5('EMPRESA 51') == ['Religar'] and rot5('EMPRESA 52') == ['Criar a tarefa de ' + MM] and rot5('EMPRESA 53') == ['Religar']
           and any(g.startswith('Obrigações comuns desligadas · 2') for g in grupos5) and any(g.startswith('Obrigações sem a tarefa do mês · 1') for g in grupos5),
           f'os botões da quarta leva, nos grupos com o nome das regras ({rot5("EMPRESA 52")}, {grupos5})')

        clicar5('EMPRESA 52', 'Criar a tarefa de ' + MM, 'Desfazer')
        t52 = tarefas_de('k52')
        ok(len(t52) == 1 and t52[0]['obrigacao_id'] == 'o51' and t52[0]['competencia'] == '%d-%02d' % (ANO, MES) and t52[0]['prazo'] == PRAZO_52.isoformat()
           and t52[0]['responsavel'] == 'Thalia' and t52[0]['origem'] == 'recorrente' and t52[0]['status'] == 'pendente'
           and '✓ Tarefa de ' + MM + ' criada pra Thalia, prazo ' + PRAZO_52.strftime('%d/%m/%Y') + '.' in p5.inner_text(it5('EMPRESA 52'))
           and any(e[0] == 'mr:tarefas-mudaram' for e in p5.evaluate('() => window.__eventos')),
           f'criar a tarefa do mês: a do vínculo (o dia dele, no dia útil), com quem cuida, e a Agenda fica sabendo ({t52})')
        clicar5('EMPRESA 52', 'Desfazer', 'Criar a tarefa de ' + MM)
        ok(tarefas_de('k52') == [], 'desfazer: a tarefa criada sai (ainda pendente)')

        p5.click(it5('EMPRESA 51') + ' button:has-text("Religar")')
        p5.wait_for_selector(it5('EMPRESA 51') + ' .as-vigia-busca select', timeout=5000)
        quem = p5.input_value(it5('EMPRESA 51') + ' .as-vigia-busca select')
        caixa_txt = p5.inner_text(it5('EMPRESA 51') + ' .as-vigia-busca')
        marcada = p5.is_checked(it5('EMPRESA 51') + ' .as-vigia-busca input[type=checkbox]')
        ok(quem == 'Thalia' and marcada and 'Criar já a tarefa de ' + MM + ' (prazo ' + PRAZO_51.strftime('%d/%m/%Y') in caixa_txt,
           f'religar: quem vai cuidar (o dono do setor) e "Criar já a tarefa do mês" marcada, com o prazo ({quem!r}, {caixa_txt!r})')
        p5.click(it5('EMPRESA 51') + ' .as-vigia-busca button:has-text("Cancelar")')
        p5.wait_for_selector(it5('EMPRESA 51') + ' .as-vigia-resolver button:has-text("Religar")', timeout=5000)
        ok(l5('cliente_obrigacoes', 'v51')['ativo'] is False, '"Cancelar" volta pro botão, sem gravar nada')
        p5.click(it5('EMPRESA 51') + ' button:has-text("Religar")')
        p5.wait_for_selector(it5('EMPRESA 51') + ' .as-vigia-busca button.as-botao-pri', timeout=5000)
        p5.click(it5('EMPRESA 51') + ' .as-vigia-busca button.as-botao-pri')
        p5.wait_for_selector(it5('EMPRESA 51') + ' button:has-text("Desfazer")', timeout=5000)
        v51, t51 = l5('cliente_obrigacoes', 'v51'), tarefas_de('k51')
        ok(v51['ativo'] is True and v51['responsavel'] == 'Thalia' and len(t51) == 1 and t51[0]['prazo'] == PRAZO_51.isoformat() and t51[0]['responsavel'] == 'Thalia'
           and '✓ Religada, com Thalia, e a tarefa de ' + MM + ' criada (prazo ' + PRAZO_51.strftime('%d/%m/%Y') + ').' in p5.inner_text(it5('EMPRESA 51')),
           f'religar: a obrigação volta a valer com quem cuida e a tarefa do mês já nasce na agenda ({v51}, {t51})')
        clicar5('EMPRESA 51', 'Desfazer', 'Religar')
        v51 = l5('cliente_obrigacoes', 'v51')
        ok(v51['ativo'] is False and v51['responsavel'] is None and tarefas_de('k51') == [], 'desfazer: desligada de novo, sem quem cuidava, e a tarefa sai')

        p5.click(it5('EMPRESA 53') + ' button:has-text("Religar")')
        p5.wait_for_selector(it5('EMPRESA 53') + ' .as-vigia-busca select', timeout=5000)
        ok(p5.input_value(it5('EMPRESA 53') + ' .as-vigia-busca select') == 'Adaini' and not p5.query_selector(it5('EMPRESA 53') + ' .as-vigia-busca input[type=checkbox]'),
           'religar a que não vence neste mês: quem cuidava antes já escolhido, sem a caixa da tarefa')
        p5.click(it5('EMPRESA 53') + ' .as-vigia-busca button.as-botao-pri')
        p5.wait_for_selector(it5('EMPRESA 53') + ' button:has-text("Desfazer")', timeout=5000)
        ok(l5('cliente_obrigacoes', 'v53')['ativo'] is True and l5('cliente_obrigacoes', 'v53')['responsavel'] == 'Adaini' and tarefas_de('k53') == []
           and '✓ Religada, com Adaini.' in p5.inner_text(it5('EMPRESA 53')), 'religada, sem tarefa (ela sai na geração do mês em que vence)')

        # 11) a quinta leva: o contrato no Conta Azul (a função ca-vendas, dublê) e o boleto do mês que ficou sem a empresa nova
        p6 = b.new_page(viewport={'width': 1400, 'height': 900})
        p6.on('pageerror', lambda e: erros.append(str(e)))
        p6.add_init_script(TOUR); p6.add_init_script('window.__vigiaExtra = ' + json.dumps(EXTRA5, ensure_ascii=False)); p6.add_init_script(SEMEAR); p6.add_init_script(CA_VENDAS)
        it6 = lambda trecho: card + ' li.as-vigia-item:has-text("' + trecho + '")'
        abrir6 = lambda: p6.evaluate("() => document.querySelectorAll('.as-cartao-vigia details.as-vigia-grupo').forEach(d => { d.open = true; })")
        texto6 = lambda trecho: p6.inner_text(it6(trecho)).replace('\xa0', ' ')
        p6.goto(base + 'index.html'); p6.wait_for_selector('.as-lancador', timeout=5000)
        p6.click('.as-lancador'); p6.wait_for_timeout(200)
        p6.fill('.as-entrada textarea', 'O que dá pra resolver do vigia?'); p6.press('.as-entrada textarea', 'Enter')
        p6.wait_for_selector(card + ' .as-vigia-grupo', timeout=6000); abrir6(); p6.wait_for_timeout(100)
        rot6 = lambda trecho: p6.eval_on_selector_all(it6(trecho) + ' .as-vigia-resolver button', 'bs => bs.map(b => b.textContent)')
        grupos6 = p6.eval_on_selector_all(card + ' .as-vigia-grupo > summary', 'ss => ss.map(s => s.textContent)')
        ok(rot6('METALIZADORA') == ['Criar no Conta Azul'] and rot6('MERCADO DE TESTE') == ['Criar no Conta Azul'] and rot6('BOLETO DE TESTE') == ['Pôr no boleto de ' + MM_COMP]
           and any(g.startswith('Clientes sem a mensalidade no Conta Azul · 2') for g in grupos6) and any(g.startswith('Clientes novos fora dos boletos do mês · 1') for g in grupos6),
           f'os botões da quinta leva, nos grupos com o nome das regras ({rot6("BOLETO DE TESTE")}, {grupos6})')

        p6.click(it6('MERCADO DE TESTE') + ' button:has-text("Criar no Conta Azul")')
        p6.wait_for_selector(it6('MERCADO DE TESTE') + ' .as-cartao-ok', timeout=5000)
        ok('Ela já tem o contrato 398 ativo no Conta Azul (R$ 850,00 por mês), em nome de 12.345.678 FULANO DE TESTE.' in texto6('MERCADO DE TESTE')
           and not p6.query_selector(it6('MERCADO DE TESTE') + ' button:has-text("Sim, criar")'),
           'a que já tem contrato ativo (com outro nome lá): diz qual, sem criar outro')

        p6.click(it6('METALIZADORA') + ' button:has-text("Criar no Conta Azul")')
        p6.wait_for_selector(it6('METALIZADORA') + ' input.as-vigia-valor', timeout=5000)
        caixa6 = texto6('METALIZADORA')
        primeira = PROX.strftime('%d/%m/%Y')
        ok(p6.input_value(it6('METALIZADORA') + ' input.as-vigia-valor') == '1500,00' and p6.input_value(it6('METALIZADORA') + ' input.as-vigia-dia') == '10'
           and p6.input_value(it6('METALIZADORA') + ' select[aria-label="Mês da primeira mensalidade"]') == MES_ATUAL
           and p6.input_value(it6('METALIZADORA') + ' select[aria-label="Tipo do contrato"]') == 'mensal'
           and 'Ainda não está no Conta Azul' in caixa6 and 'Conta: BANCO INTER - CONTA CORRENTE · vendedor: SAMUEL REIS.' in caixa6
           and 'R$ 1.500,00 por mês, vencendo dia 10, a partir de ' + HOJE.strftime('%m/%Y') + ' (a primeira em ' + primeira + ')' in caixa6
           and 'Como o contrato 402: o serviço HONORÁRIOS MENSAIS' in caixa6 and 'sai na hora' not in caixa6 and '\nnull\n' not in caixa6,
           f'o que seria criado: o cadastro lá, o valor, o dia, o mês, o tipo, a conta, o vendedor e o modelo ({caixa6!r})')
        def aviso_dia():
            loc = p6.locator(it6('METALIZADORA') + ' .as-cartao-aviso')
            return loc.first.text_content() if loc.count() and loc.first.is_visible() else None
        sem_aviso = aviso_dia()
        p6.fill(it6('METALIZADORA') + ' input.as-vigia-dia', '12')
        com_aviso = aviso_dia()
        p6.fill(it6('METALIZADORA') + ' input.as-vigia-dia', '10')
        ok(sem_aviso is None and com_aviso == 'A base de boletos dela vence no dia 10: com o dia 12 aqui, o boleto e a venda do Conta Azul vencem em dias diferentes.' and aviso_dia() is None,
           f'o dia diferente do da base de boletos avisa (o boleto e a venda venceriam em dias diferentes) e some ao voltar ({com_aviso!r})')
        p6.fill(it6('METALIZADORA') + ' input.as-vigia-valor', '1450')
        p6.click(it6('METALIZADORA') + ' button:has-text("Criar no Conta Azul")')
        p6.wait_for_selector(it6('METALIZADORA') + ' button:has-text("Sim, criar")', timeout=5000)
        conf = 'Criar o contrato no Conta Azul: R$ 1.450,00 por mês, vencendo dia 10, a partir de ' + HOJE.strftime('%m/%Y') + ' (a primeira em ' + primeira + ')? Não dá pra desfazer por aqui.'
        ok(conf in texto6('METALIZADORA') and p6.evaluate('() => window.__contratos.length') == 0,
           f'criar pede a confirmação, com o valor, o dia e o mês (nada criado ainda) ({texto6("METALIZADORA")!r})')
        p6.click(it6('METALIZADORA') + ' button:has-text("Sim, criar")')
        p6.wait_for_selector(it6('METALIZADORA') + ' .as-cartao-ok', timeout=5000)
        pedidos = p6.evaluate('() => window.__contratos')
        ok(pedidos == [{'cliente_id': 'k61', 'valor': 1450, 'dia': 10, 'inicio': MES_ATUAL, 'tipo': 'mensal'}]
           and '✓ Contrato 403 criado no Conta Azul, com o cadastro da empresa lá: R$ 1.450,00 por mês' in texto6('METALIZADORA')
           and 'Lá no contrato, ponha o local de prestação do serviço (Três Coroas), que a API do Conta Azul não preenche.' in texto6('METALIZADORA')
           and 'Pra desfazer, exclua no Conta Azul (Vendas › Contratos).' in texto6('METALIZADORA')
           and not p6.query_selector(it6('METALIZADORA') + ' button:has-text("Desfazer")'),
           f'criado: a função recebe o pedido (o valor mudado), o cartão diz o número e onde desfazer, sem o "Desfazer" ({pedidos})')

        p6.click(it6('BOLETO DE TESTE') + ' button:has-text("Pôr no boleto de ' + MM_COMP + '")')
        p6.wait_for_selector(it6('BOLETO DE TESTE') + ' input.as-vigia-valor', timeout=5000)
        venc = p6.input_value(it6('BOLETO DE TESTE') + ' input[type=date]')
        ok(p6.input_value(it6('BOLETO DE TESTE') + ' input.as-vigia-valor') == '1500,00' and venc[:7] == (datetime.date(int(COMP[:4]), int(COMP[5:]), 28) + datetime.timedelta(days=4)).strftime('%Y-%m')
           and 'O valor da base de cobrança.' in texto6('BOLETO DE TESTE'),
           f'pôr no boleto: o valor da base e o vencimento no mês seguinte ao da competência ({venc})')
        p6.click(it6('BOLETO DE TESTE') + ' .as-vigia-resolver button.as-botao-pri')
        p6.wait_for_selector(it6('BOLETO DE TESTE') + ' button:has-text("Desfazer")', timeout=5000)
        linha63 = p6.evaluate("c => window.__mockDb.cobrancas_mensais.filter(x => x.cliente_id === 'k63' && x.competencia === c)", COMP)
        evs = [e for e in p6.evaluate('() => window.__eventos') if e[0] == 'mr:boletos-mudaram']
        ok(len(linha63) == 1 and linha63[0]['valor'] == 1500 and linha63[0]['status'] == 'a_emitir' and linha63[0]['vencimento'] == venc and linha63[0]['destino'] == '51999990000'
           and '✓ No boleto de ' + MM_COMP + ': R$ 1.500,00, vence ' + '/'.join(reversed(venc.split('-'))) + ', a emitir.' in texto6('BOLETO DE TESTE')
           and any(e[1].get('competencia') == COMP for e in evs),
           f'posto no mês: a linha "a emitir" com o envio da base, e a tela Boletos fica sabendo ({linha63})')
        p6.click(it6('BOLETO DE TESTE') + ' button:has-text("Desfazer")')
        p6.wait_for_selector(it6('BOLETO DE TESTE') + ' button:has-text("Pôr no boleto de ' + MM_COMP + '")', timeout=5000)
        ok(p6.evaluate("c => window.__mockDb.cobrancas_mensais.filter(x => x.cliente_id === 'k63' && x.competencia === c).length", COMP) == 0
           and p6.evaluate("() => window.__mockDb.cobrancas_config.filter(x => x.cliente_id === 'k63').length") == 1,
           'desfazer: o boleto sai do mês (a base, que já existia, fica)')

        # 12) as perguntas pra equipe: o link do botão da cobrança abre o cartão de quem entrou; responder e desfazer
        p7 = b.new_page(viewport={'width': 1400, 'height': 900})
        p7.on('pageerror', lambda e: erros.append(str(e)))
        p7.add_init_script(TOUR); p7.add_init_script('window.__vigiaExtra = ' + json.dumps(EXTRA6, ensure_ascii=False)); p7.add_init_script(SEMEAR)
        it7 = lambda trecho: card + ' li.as-vigia-item:has-text("' + trecho + '")'
        pq = lambda i: p7.evaluate('i => window.__mockDb.perguntas_equipe.find(x => x.id === i)', i)
        p7.goto(base + 'index.html?vigia=meus'); p7.wait_for_selector('.as-painel:not([hidden]) ' + card + ' .as-vigia-grupo', timeout=6000)
        p7.evaluate("() => document.querySelectorAll('.as-cartao-vigia details.as-vigia-grupo').forEach(d => { d.open = true; })"); p7.wait_for_timeout(100)
        tit7 = p7.inner_text(card + ' .as-cartao-tit')
        grupos7 = p7.eval_on_selector_all(card + ' .as-vigia-grupo > summary', 'ss => ss.map(s => s.textContent)')
        botoes71 = p7.eval_on_selector_all(it7('tarefa de teste') + ' button', 'bs => bs.map(b => b.textContent)')
        ok(tit7 == 'O que o vigia achou pra você: 4' and any(g.startswith('Perguntas pra responder · 1') for g in grupos7) and botoes71 == ['Responder']
           and not p7.query_selector(it7('Concluir a tarefa de teste')) and 'vigia=' not in p7.url,
           f'?vigia=meus abre o cartão de quem entrou (e sai do endereço: recarregar não abre de novo); a pergunta dele com "Responder" e sem "Ignorar" ({tit7!r}, {grupos7}, {botoes71}, {p7.url})')
        p7.click(it7('De qual mês') + ' button:has-text("Responder")')
        p7.wait_for_selector(it7('De qual mês') + ' .as-pergunta', timeout=5000)
        enviar = it7('De qual mês') + ' button:has-text("Enviar a resposta")'
        chips = p7.eval_on_selector_all(it7('De qual mês') + ' .as-pergunta-opcoes .as-chip', 'bs => bs.map(b => b.textContent)')
        ok(p7.inner_text(it7('De qual mês') + ' .as-pergunta') == 'A tarefa de teste de cada mês cuida de qual mês?' and chips == ['Do mês anterior', 'Do próprio mês']
           and p7.is_visible(it7('De qual mês') + ' textarea') and p7.is_disabled(enviar),
           f'responder: a pergunta inteira, as opções e o texto, e "Enviar" só com uma resposta ({chips})')
        p7.click(it7('De qual mês') + ' .as-chip:has-text("Do mês anterior")')
        ok(p7.get_attribute(it7('De qual mês') + ' .as-chip:has-text("Do mês anterior")', 'aria-pressed') == 'true' and not p7.is_disabled(enviar), 'a opção marcada fica em destaque e libera o "Enviar"')
        p7.fill(it7('De qual mês') + ' textarea', '  a de outubro é a de setembro ')
        p7.click(enviar)
        p7.wait_for_selector(it7('De qual mês') + ' button:has-text("Desfazer")', timeout=5000)
        r71 = pq('pq71')
        ok(r71['situacao'] == 'respondida' and r71['resposta'] == 'Do mês anterior' and r71['resposta_texto'] == 'a de outubro é a de setembro'
           and '✓ Resposta enviada: Do mês anterior — “a de outubro é a de setembro”. Obrigado!' in p7.inner_text(it7('De qual mês')),
           f'enviar: grava a opção e o texto (sem espaço sobrando) e agradece, com o "Desfazer" ({r71})')
        p7.click(it7('De qual mês') + ' button:has-text("Desfazer")')
        p7.wait_for_selector(it7('De qual mês') + ' button:has-text("Responder")', timeout=5000)
        ok(pq('pq71')['situacao'] == 'aberta', 'desfazer: a pergunta volta a esperar a resposta')
        p7.click(card + ' .as-vigia-abas button:has-text("De todos")')
        p7.wait_for_selector(it7('Concluir a tarefa de teste'), timeout=5000)
        p7.evaluate("() => document.querySelectorAll('.as-cartao-vigia details.as-vigia-grupo').forEach(d => { d.open = true; })"); p7.wait_for_timeout(100)
        txt72 = p7.inner_text(it7('Concluir a tarefa de teste'))
        ok('Pergunta pra Vitória: Concluir a tarefa de teste sozinho' in txt72 and 'Esperando a resposta.' in txt72 and 'Com Vitória.' in txt72
           and not p7.query_selector(it7('Concluir a tarefa de teste') + ' button'),
           f'a pergunta de outra pessoa: diz pra quem é e espera por ela, sem "Responder" e sem "Ignorar" ({txt72!r})')

        ok(not erros, f'sem erro de JavaScript ({erros[:2]})')
        b.close()
    srv.shutdown()
    print('\n' + ('Tudo certo.' if not falhas else f'{falhas} falha(s).'))
    sys.exit(1 if falhas else 0)

if __name__ == '__main__':
    main()
