"""Teste das guias dos parcelamentos do Simples e do MEI (ponte/receita/parcelas.py, 19/12/2026) — sem o Serpro, sem o
sistema e sem internet. Precisa do Python 3.11+ e do node (o validarGuias de verdade, de supabase/functions/ponte/
parcelas.js, em JavaScript).

    python tests/ponte-parcelas.test.py

Um Serpro de mentira (a entrada e o gateway: cada modalidade de cada empresa responde a lista das parcelas, a guia em
PDF ou a mensagem da tabela do Serpro; sem nada combinado, "não há parcelamento ativo") e um sistema de mentira (a chave
pela impressão digital, a lista das empresas e cada pacote conferido pelo validarGuias de verdade, no node; a resposta
combinada na frente), os dois em http.server numa thread, porta 0. Cada caso usa uma pasta temporária em PONTE_PASTA.
Empresas, chaves e o PDF são inventados (os CNPJs das empresas com o dígito verificador errado; o do escritório, certo,
montado aqui).

  1. as regras puras: o que a Receita responde, pelo texto (o mesmo código noutra modalidade quer dizer outra coisa), a
     lista das parcelas (o mês em número e em texto, a lista vazia), a guia (o PDF; o que não é PDF), o dia de esperar
  2. a primeira rodada (21/12/2026): as quatro modalidades consultadas, a guia do mês, o aviso de atraso, sem
     parcelamento, sem procuração (sem chamar a Receita), o "só a partir do dia"; cada pacote pelo validarGuias; o PDF no
     PC; as chamadas contadas no teto
  3. de novo no mesmo dia: nenhuma chamada; o dia de esperar (antes, nada; no dia, a guia); fevereiro (só a conhecida e
     a ordinária); abril (as quatro de novo)
  4. a resposta do sistema: a tarefa que ainda não existe e a empresa sem a pasta (vai de novo, sem chamar a Receita), o
     recusado (sai da fila), o sistema fora (para e sai com 1); a empresa que saiu da lista (o pacote fica pra trás); o
     pacote do mês anterior vai no começo do mês seguinte
  5. a parcela que a Receita ainda não mostra: 3 dias, depois o aviso (no mesmo dia, conta uma vez); o erro do Serpro em
     3 dias: a guia fica pra mão; a lista vazia (N008) também é "ainda não mostra"
  6. o teto no meio da empresa: a guia emitida antes vai, o resto fica pra próxima
  7. a rodada do dia (receita rodar): as guias no fim, só sem o --so e sem o --empresas; a função de antes (422) não
     para a rodada nem muda o código de saída
  8. o --falso (o sistema local, cada pacote pelo validarGuias) e a demonstração (os corpos dos cenários, nada guardado,
     nada mandado)
  9. a produção de 21/12/2026: a modalidade que a empresa não tem — o "não há parcelamento … ativo" com o nome no meio
     (a resposta de verdade) e a resposta sem a lista e sem aviso — é sem parcelamento (a descoberta fecha; a vazia, com
     o formato no log); as quatro assim = o aviso "sem parcelamento"; o aviso que a ponte não conhece segue erro (o
     texto no log, sem os números) e, no terceiro dia, só a modalidade dele fica pra mão
 10. a guia já emitida no mês (a conferência de 21/12/2026): com a guia do PARCSN já emitida, o "não há" das outras
     modalidades não vira o aviso "sem parcelamento" e a empresa acaba o mês; fora do mês da descoberta, a conhecida que
     acabou não faz perguntar as outras duas
Termina com código 1 se alguma checagem falhar.
"""
import base64
import datetime
import hashlib
import http.server
import json
import os
import pathlib
import shutil
import subprocess
import sys
import tempfile
import threading

sys.dont_write_bytecode = True
try:
    sys.stdout.reconfigure(encoding='utf-8')
except Exception:
    pass
RAIZ = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(RAIZ))
NODE = shutil.which('node')
if not NODE:
    print('O teste das guias dos parcelamentos precisa do node (o validarGuias da função, em JavaScript).')
    sys.exit(1)
PARCELAS_JS = RAIZ / 'supabase' / 'functions' / 'ponte' / 'parcelas.js'

from ponte.receita import demonstracao, parcelas            # noqa: E402
from ponte.receita.serpro import Resposta                   # noqa: E402

CHAVE_PONTE = 'SEGREDO-DA-PONTE-DE-TESTE-PARCELAS'
IMPRESSAO = hashlib.sha256(CHAVE_PONTE.encode('utf-8')).hexdigest()
A, B, C, D, E = '11222333000100', '22333444000100', '33444555000100', '44555666000100', '55666777000100'
PASTAS = []
falhas = 0


def ok(cond, msg):
    global falhas
    print(('  ok   ' if cond else '  FALHA ') + msg)
    if not cond:
        falhas += 1


def titulo(t):
    print(f'\n{t}')


def cnpj_com_dv(base):
    nums = [int(c) for c in base]
    for pesos in ([5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2], [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]):
        resto = sum(n * p for n, p in zip(nums, pesos)) % 11
        nums.append(0 if resto < 2 else 11 - resto)
    return ''.join(map(str, nums))


CNPJ_ESCRITORIO = cnpj_com_dv('998887770001')


def pdf_de_teste(texto='DAS de teste'):
    conteudo = f'BT /F1 12 Tf 72 770 Td ({texto}) Tj ET'.encode('latin-1')
    return b'%PDF-1.4\n1 0 obj\n<< /Length ' + str(len(conteudo)).encode() + b' >>\nstream\n' + conteudo + b'\nendstream\nendobj\n%%EOF\n'


PDF = pdf_de_teste()


def msg(sistema, codigo, texto, tipo='Aviso', status=200):
    return {'status': status, 'mensagens': [{'codigo': f'[{tipo}-{sistema}-ER_{codigo}]', 'texto': texto}], 'dados': ''}


E001 = 'Não há parcelamento ativo para o contribuinte.'
N005 = 'O DAS da parcela do mês corrente só pode ser emitido a partir do dia {}.'
N008 = 'Não foram encontradas parcelas para emissão.'


# ---------------------------------------------------------------- o Serpro de mentira

class Serpro:
    """A entrada e o gateway. `modalidades[(doc, sistema)]`: {'lista': [AAAAMM, ...] ou uma resposta (dict), 'emissao':
    'pdf' ou uma resposta (dict)}; sem nada, "não há parcelamento ativo". `fila[(doc, servico)]`: respostas na frente
    (um número é o HTTP)."""

    def __init__(self):
        self.trava = threading.Lock()
        self.zerar()
        dono = self

        class H(http.server.BaseHTTPRequestHandler):
            def log_message(self, *a):
                pass

            def _enviar(self, codigo, corpo):
                bruto = json.dumps(corpo, ensure_ascii=False).encode('utf-8')
                try:
                    self.send_response(codigo)
                    self.send_header('Content-Type', 'application/json')
                    self.send_header('Content-Length', str(len(bruto)))
                    self.end_headers()
                    self.wfile.write(bruto)
                except (BrokenPipeError, ConnectionResetError, ConnectionAbortedError):
                    pass

            def do_POST(self):
                n = int(self.headers.get('Content-Length') or 0)
                bruto = self.rfile.read(n)
                if self.path.endswith('/authenticate'):
                    return self._enviar(200, {'access_token': 'ACCESS-DE-TESTE', 'jwt_token': 'JWT-DE-TESTE',
                                              'expires_in': 3000})
                pedido = json.loads(bruto.decode('utf-8'))
                pd = pedido['pedidoDados']
                sistema, servico, doc = pd['idSistema'], pd['idServico'], str(pedido['contribuinte']['numero'])
                with dono.trava:
                    dono.pedidos.append({'endpoint': self.path.rsplit('/', 1)[-1], 'sistema': sistema, 'servico': servico,
                                         'doc': doc, 'dados': pd.get('dados'), 'pedido': pedido})
                    fila = dono.fila.get((doc, servico))
                    resposta = fila.pop(0) if fila else None
                    cfg = dono.modalidades.get((doc, sistema)) or {}
                if isinstance(resposta, int):
                    return self._enviar(resposta, {'status': resposta, 'mensagens': [{'codigo': '[Erro-TESTE]',
                                                                                       'texto': f'HTTP {resposta}'}]})
                if isinstance(resposta, dict):
                    return self._enviar(200, resposta)
                if servico.startswith('PARCELASPARAGERAR'):
                    lista = cfg.get('lista')
                    if lista is None:
                        return self._enviar(200, msg(sistema, 'E001', E001))
                    if isinstance(lista, dict):
                        return self._enviar(200, lista)
                    return self._enviar(200, {'status': 200, 'mensagens': [{'codigo': f'[Sucesso-{sistema}]', 'texto': 'ok'}],
                                              'dados': json.dumps({'listaParcelas': [{'parcela': p, 'valor': 412.37} for p in lista]})})
                emissao = cfg.get('emissao', 'pdf')
                if isinstance(emissao, dict):
                    return self._enviar(200, emissao)
                return self._enviar(200, {'status': 200, 'mensagens': [{'codigo': f'[Sucesso-{sistema}]', 'texto': 'ok'}],
                                          'dados': json.dumps({'docArrecadacaoPdfB64': base64.b64encode(PDF).decode('ascii')})})

        self.srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), H)
        threading.Thread(target=self.srv.serve_forever, daemon=True).start()
        base = f'http://127.0.0.1:{self.srv.server_address[1]}'
        self.url_token = base + '/authenticate'
        self.url_gateway = base + '/integra-contador/v1/'

    def zerar(self):
        with self.trava:
            self.pedidos = []
            self.modalidades = {}
            self.fila = {}

    def de(self, doc):
        with self.trava:
            return [(p['sistema'], p['endpoint']) for p in self.pedidos if p['doc'] == doc]

    def fechar(self):
        self.srv.shutdown()


# ---------------------------------------------------------------- o sistema de mentira

VALIDADOR = None


def validar_no_node(pacote, hoje):
    r = subprocess.run([NODE, str(VALIDADOR)], input=json.dumps({'pacote': pacote, 'hoje': hoje}), capture_output=True,
                       encoding='utf-8', errors='replace', timeout=60)
    if r.returncode != 0:
        raise RuntimeError('o validarGuias (node) quebrou: ' + (r.stderr or '')[-500:])
    return json.loads(r.stdout)


class Sistema:
    """A função `ponte` nas rotas das guias: a chave pela impressão digital (401 sem ela), a lista (`lista`, no `mes`;
    `lista_status` diferente de 200 responde esse HTTP), e cada pacote conferido pelo validarGuias de verdade (422 fora
    do contrato); a resposta, a da fila `respostas` (um número é o HTTP; um dict, o corpo do 200) ou, sem nada, a de
    quem gravou e achou a tarefa. A receita (pro teste da rodada do dia): a lista vazia e o 200."""

    def __init__(self):
        self.trava = threading.Lock()
        self.zerar()
        dono = self

        class H(http.server.BaseHTTPRequestHandler):
            def log_message(self, *a):
                pass

            def _enviar(self, codigo, corpo):
                bruto = json.dumps(corpo, ensure_ascii=False).encode('utf-8')
                try:
                    self.send_response(codigo)
                    self.send_header('Content-Type', 'application/json')
                    self.send_header('Content-Length', str(len(bruto)))
                    self.end_headers()
                    self.wfile.write(bruto)
                except (BrokenPipeError, ConnectionResetError, ConnectionAbortedError):
                    pass

            def do_POST(self):
                n = int(self.headers.get('Content-Length') or 0)
                corpo = json.loads(self.rfile.read(n).decode('utf-8'))
                if hashlib.sha256((self.headers.get('x-chave') or '').encode('utf-8')).hexdigest() != IMPRESSAO:
                    return self._enviar(401, {'erro': 'Chave da ponte recusada.'})
                if corpo.get('tipo') == 'receita':
                    with dono.trava:
                        dono.receita.append(corpo)
                    if corpo.get('pedir') == 'empresas':
                        return self._enviar(200, {'empresas': []})
                    return self._enviar(200, {'ok': True, 'gravado': True, 'empresas': 0, 'sem_cadastro': 0, 'recusadas': []})
                if corpo.get('tipo') != 'parcelamentos':
                    return self._enviar(422, {'erro': 'Nada pra fazer com este pacote.'})
                if corpo.get('pedir') == 'empresas':
                    with dono.trava:
                        dono.pedidos_lista += 1
                        status, lista, mes = dono.lista_status, list(dono.lista), dono.mes
                    if status != 200:
                        return self._enviar(status, {'erro': 'Nada pra fazer com este pacote.'})
                    return self._enviar(200, {'mes': mes, 'empresas': lista})
                v = validar_no_node(corpo, dono.hoje)
                with dono.trava:
                    dono.pacotes.append({'corpo': corpo, 'v': v})
                    fila = dono.respostas.pop(0) if dono.respostas else None
                if not v['ok']:
                    return self._enviar(422, {'erro': f"Guias de parcelamento recusadas: {v['erro']} ({v['campo']})."})
                if isinstance(fila, int):
                    return self._enviar(fila, {'erro': f'HTTP {fila} do teste'})
                if isinstance(fila, dict):
                    return self._enviar(200, fila)
                if corpo.get('ambiente') != 'producao':
                    return self._enviar(200, {'ok': True, 'gravado': False, 'motivo': 'Guia do ambiente de demonstração: nada foi gravado.'})
                return self._enviar(200, {'ok': True, 'gravado': True, 'tarefa': True,
                                          'historico': len(v['guias']) + len(v['avisos']), 'guias': []})

        self.srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), H)
        threading.Thread(target=self.srv.serve_forever, daemon=True).start()
        self.url = f'http://127.0.0.1:{self.srv.server_address[1]}/functions/v1/ponte'

    def zerar(self, lista=None, mes='2026-12', hoje='2026-12-21', lista_status=200, respostas=()):
        with self.trava:
            self.lista = [{'documento': d, 'familia': f} for d, f in (lista or [])]
            self.mes, self.hoje, self.lista_status = mes, hoje, lista_status
            self.respostas = list(respostas)
            self.pacotes, self.receita = [], []
            self.pedidos_lista = 0

    def de(self, doc):
        with self.trava:
            return [p for p in self.pacotes if p['corpo'].get('documento') == doc]

    def fechar(self):
        self.srv.shutdown()


# ---------------------------------------------------------------- ajudantes

def pasta_nova():
    p = pathlib.Path(tempfile.mkdtemp(prefix='ponte-parcelas-teste-'))
    PASTAS.append(p)
    return p


def escrever_config(pasta, sis, ambiente='producao', teto=None):
    pfx = pasta / 'escritorio.pfx'
    pfx.write_bytes(b'nao-e-usado-sem-https')        # com o Serpro de mentira em http, o certificado não é aberto
    linhas = ['[sistema]', f'url = {sis.url}', 'chave_publica = chave-publica-de-teste', f'chave_ponte = {CHAVE_PONTE}',
              '[integra]', f'ambiente = {ambiente}', 'consumer_key = KEY-DE-TESTE', 'consumer_secret = SECRET-DE-TESTE',
              f'certificado = {pfx}', 'senha_certificado = senha-de-teste-longa', f'cnpj_escritorio = {CNPJ_ESCRITORIO}']
    if teto is not None:
        linhas.append(f'teto_mes = {teto}')
    (pasta / 'config.ini').write_text('\n'.join(linhas) + '\n', encoding='utf-8')


def ponte(pasta, srp, *args, hoje='2026-12-21'):
    env = dict(os.environ, PONTE_PASTA=str(pasta), PONTE_ESPERAS='0.05,0.05,0.05', PONTE_TIMEOUT='5',
               PONTE_SERPRO_TOKEN_URL=srp.url_token, PONTE_SERPRO_GATEWAY=srp.url_gateway, PONTE_RECEITA_INTERVALO='0',
               PONTE_RECEITA_ESPERA_MAX='0', PYTHONIOENCODING='utf-8', PYTHONDONTWRITEBYTECODE='1', PONTE_HOJE=hoje)
    r = subprocess.run([sys.executable, '-m', 'ponte', *args], cwd=str(RAIZ), env=env, capture_output=True,
                       encoding='utf-8', errors='replace', timeout=300, input='')
    return r.returncode, (r.stdout or '') + (r.stderr or '')


def parcelas_cmd(pasta, srp, *args, hoje='2026-12-21'):
    return ponte(pasta, srp, 'receita', 'parcelas', *args, hoje=hoje)


def lembranca(pasta):
    try:
        return json.loads((pasta / 'receita' / 'parcelas.json').read_text(encoding='utf-8'))['empresas']
    except (FileNotFoundError, KeyError, ValueError):
        return None


def sem_autorizacao(pasta, doc):
    p = pasta / 'receita'
    p.mkdir(parents=True, exist_ok=True)
    (p / 'estado.json').write_text(json.dumps({'autorizacao': {doc: {'situacao': 'sem', 'valida_ate': None,
                                                                     'consultada_em': '2026-12-21'}}}), encoding='utf-8')


def resposta(corpo, http_status=200):
    return Resposta(http_status, corpo, {})


# ---------------------------------------------------------------- 1. as regras puras

def caso_regras():
    titulo('1. as regras puras: o que a Receita responde, a lista, a guia e o dia de esperar')
    c = lambda corpo, s=200: parcelas.classificar(resposta(corpo, s))[0]      # noqa: E731
    ok(c(msg('PARCSN-ESP', 'E001', E001)) == 'nenhum', 'o "não há parcelamento ativo" é nenhum')
    # a produção (a conferência de 21/12/2026): o nome da modalidade no meio da frase
    reais = [c(msg('PARCSN-ESP', 'E001', 'Não há parcelamento especial ativo para o contribuinte.')),
             c(msg('PERTSN', 'E001', 'Não há parcelamento PERT-SN ativo para o contribuinte.')),
             c(msg('RELPSN', 'D004', 'Não há parcelamento RELP-SN ativo para o contribuinte.')),
             c(msg('PERTMEI', 'E001', 'Não há parcelamento PERT-MEI ativo para o contribuinte.')),
             c(msg('PARCMEI-ESP', 'E001', 'Não há parcelamento especial do MEI ativo para o contribuinte.'))]
    ok(reais == ['nenhum'] * 5,
       f'"não há parcelamento especial / PERT-SN / RELP-SN ativo" (a produção, com o nome no meio) é nenhum ({reais})')
    ok(c(msg('PERTSN', 'N003', 'Não há mais saldo devedor para os débitos incluídos no parcelamento.')) == 'encerrando'
       and c(msg('PARCSN', 'X001', 'Não há parcelamento com débitos em aberto e a guia está ativa.')) != 'nenhum',
       '  e só essa frase: "não há mais saldo devedor" segue encerrando; outra frase com as duas palavras longe não é nenhum')
    # o mesmo número, outra coisa: o ER_N009 do RELPSN é "não existe", o do RELPMEI é "não será possível utilizar o IC"
    ok(c(msg('RELPSN', 'N009', 'Não existe parcelamento para o numeroParcelamento informado.')) == 'nenhum'
       and c(msg('RELPMEI', 'N009', 'Não será possível utilizar o IC para este contribuinte. Utilize o sistema web.')) == 'portal'
       and c(msg('RELPMEI', 'N014', 'Não existe parcelamento para o numeroParcelamento informado.')) == 'nenhum'
       and c(msg('RELPSN', 'N014', 'Não será possível utilizar o IC para este contribuinte. Utilize o sistema web.',
                 'EntradaIncorreta', 400), 400) == 'portal',
       'a resposta vale pelo texto: o mesmo código quer dizer outra coisa noutra modalidade')
    ok(c(msg('PERTSN', 'N003', 'Não há mais saldo devedor para os débitos incluídos no parcelamento. No próximo '
                                'processamento mensal, o parcelamento será encerrado.')) == 'encerrando'
       and c(msg('PERTSN', 'N004', 'Houve uma reconsolidação do parcelamento. Não é possível utilizar o Integra Contador '
                                   'para esta ação, que deve ser feita diretamente no portal do contribuinte ou eCac.',
                 'EntradaIncorreta', 400), 400) == 'portal'
       and c(msg('RELPSN', 'N016', 'O Integra Contador Parcelamento possui o limite de 60 parcelas e este parcelamento '
                                   'possui 145 parcelas. Utilize o sistema na WEB para obter a guia.', 'EntradaIncorreta',
                 400), 400) == 'portal',
       'sem saldo devedor = encerrando; a reconsolidação e o limite de parcelas = só no portal')
    ok(c(msg('PARCSN-ESP', 'N013', 'Há um pedido de parcelamento para o contribuinte aguardando confirmação do pagamento '
                                   'da primeira parcela.')) == 'primeira'
       and c(msg('PARCSN-ESP', 'N014', 'Informe a parcela 202612 na requisição para obter o documento de arrecadação da '
                                       'primeira parcela.')) == 'primeira',
       'a primeira parcela (aguardando o pagamento, ou "informe a parcela") = primeira')
    ok(c(msg('PARCSN', 'N005', N005.format('05/01/2027'))) == 'esperar'
       and c(msg('PARCSN', 'N006', 'A parcela 202612 está indisponível para impressão devido a um dos seguintes motivos: '
                                   '1- A parcela não existe no parcelamento; 2- Já existe pagamento para a parcela ou 3- É '
                                   'uma parcela de um mês futuro ainda não disponível.')) == 'indisponivel'
       and c(msg('PARCSN', 'N008', N008)) == 'vazia',
       '"a partir do dia" = esperar; "indisponível para impressão" = indisponivel; "não foram encontradas" = vazia')
    ok(c(msg('RELPSN', 'N001', 'Erro ao utilizar o Integra Contador Parcelamentos. Tente novamente mais tarde.', 'Erro', 500), 500) == 'erro'
       and c({'status': 403, 'mensagens': [{'codigo': '[AcessoNegado-ICGERENCIADOR-022]', 'texto': 'Procuração não encontrada.'}]}, 403) == 'negado',
       'o erro interno = erro (tenta de novo); o acesso negado = negado')
    lista = parcelas.ler_lista(resposta({'status': 200, 'mensagens': [{'codigo': '[Sucesso-RELPSN]', 'texto': 'ok'}],
                                         'dados': json.dumps({'listaParcelas': [{'parcela': '202308', 'valor': 788.26},
                                                                                {'parcela': 202310, 'valor': '788.26'},
                                                                                {'parcela': 'xx', 'valor': 1}]})}))
    ok(lista == ('ok', [('2023-08', 788.26), ('2023-10', 788.26)]),
       f'a lista: o mês em texto e em número, do mais velho pro mais novo, o que não é mês fica de fora ({lista})')
    ok(parcelas.ler_lista(resposta({'status': 200, 'mensagens': [], 'dados': '{"listaParcelas":[]}'}))[0] == 'vazia'
       and parcelas.ler_lista(resposta(msg('PARCSN', 'E001', E001)))[0] == 'nenhum',
       'a lista vazia é vazia; o aviso diz o que é')
    # a produção (21/12/2026): a modalidade que a empresa não tem vem sem a lista e sem mensagem conhecida
    sucesso = [{'codigo': '[Sucesso-PERTSN]', 'texto': 'Requisição efetuada com sucesso.'}]
    vazias = [({'status': 200, 'mensagens': [], 'dados': ''}, 200), ({'status': 200, 'mensagens': sucesso, 'dados': ''}, 200),
              ({'status': 200, 'mensagens': sucesso, 'dados': None}, 200), ({'status': 200, 'mensagens': [], 'dados': '{}'}, 200),
              ({'status': 200, 'mensagens': [], 'dados': 'null'}, 200),
              ({'status': 200, 'mensagens': sucesso, 'dados': '{"listaParcelas":null}'}, 200), ({}, 204)]
    lidas = [parcelas.ler_lista(resposta(c, s)) for c, s in vazias]
    ok(all(t == 'nenhum' and x.startswith(parcelas.SEM_PARCELAS) for t, x in lidas),
       'a resposta boa sem nada (o dados vazio, nulo, {}, "null", a listaParcelas nula, o 204; sem mensagem ou só a de '
       f'sucesso) é nenhum ({[t for t, _ in lidas]})')
    t, x = parcelas.ler_lista(resposta({'status': 200, 'mensagens': sucesso, 'dados': ''}))
    ok('HTTP 200' in x and '[Sucesso-PERTSN] Requisição efetuada com sucesso.' in x and 'dados vazio' in x,
       f'  e diz o formato do que veio ({x})')
    aviso_novo = msg('PARCSN-ESP', 'E999', 'O contribuinte 12.345.678/0001-90 não aderiu a esta modalidade desde 2023-01-05.')
    t, x = parcelas.ler_lista(resposta(aviso_novo))
    ok(t == 'erro' and 'não aderiu a esta modalidade' in x and '12.345.678' not in x and '2023' not in x and 'dados vazio' in x,
       f'o aviso que a ponte não conhece, sem a lista, segue erro, com o texto sem os números ({x})')
    t, x = parcelas.ler_lista(resposta({'status': 200, 'mensagens': [],
                                        'dados': json.dumps({'parcelamentos': [], 'valorTotal': 4420.55})}))
    ok(t == 'erro' and 'as chaves parcelamentos, valorTotal' in x and '4420' not in x,
       f'o dados com outra coisa segue erro, com as chaves e sem os valores ({x})')
    b64 = base64.b64encode(PDF).decode('ascii')
    ok(parcelas.ler_emissao(resposta({'status': 200, 'mensagens': [], 'dados': json.dumps({'docArrecadacaoPdfB64': b64})})) == ('pdf', PDF)
       and parcelas.ler_emissao(resposta({'status': 200, 'mensagens': [], 'dados': json.dumps(
           {'docArrecadacaoPdfB64': base64.b64encode(b'<html>nao</html>').decode()})}))[0] == 'erro'
       and parcelas.ler_emissao(resposta({'status': 200, 'mensagens': [], 'dados': '{}'}))[0] == 'erro',
       'a guia: o PDF; o que não é PDF e a resposta sem a guia são erro')
    hoje = datetime.date(2026, 12, 21)
    ok(parcelas.dia_de_esperar(parcelas.normal(N005.format('05/01/2027')), hoje) == datetime.date(2027, 1, 5)
       and parcelas.dia_de_esperar('so pode ser emitido a partir do dia 28.', hoje) == datetime.date(2026, 12, 28)
       and parcelas.dia_de_esperar('a partir do dia 10/12/2026', hoje) == datetime.date(2026, 12, 22)
       and parcelas.dia_de_esperar('a partir do dia {}', hoje) == datetime.date(2026, 12, 22),
       'o dia de esperar: a data inteira, o dia do mês; a que já passou e a que não dá pra ler viram amanhã')
    ok(parcelas.mes_antes('2027-01') == '2026-12' and parcelas.mes_antes('2027-03', 36) == '2024-03'
       and parcelas.mes_da_parcela(202612) == '2026-12' and parcelas.mes_da_parcela('2026-13') is None,
       'os meses: o anterior, 36 antes, a parcela em número e o mês que não existe')
    ok(all(demonstracao.corpo(s) is not None for par in parcelas.SERVICOS.values() for s in par)
       and demonstracao.corpo('GERARDAS191')['pedidoDados']['dados'] == '{ "parcelaParaEmitir": 202308 }'
       and demonstracao.corpo('PARCELASPARAGERAR212')['pedidoDados'] == {'idSistema': 'PARCMEI-ESP',
                                                                        'idServico': 'PARCELASPARAGERAR212',
                                                                        'versaoSistema': '1.0', 'dados': ''},
       'a demonstração tem o cenário de cada consulta e de cada emissão (os corpos da documentação)')


# ---------------------------------------------------------------- 2 a 6. a produção

def primeira_rodada(srp, sis):
    p = pasta_nova()
    escrever_config(p, sis)
    sem_autorizacao(p, D)
    srp.zerar()
    srp.modalidades = {(A, 'PARCSN'): {'lista': [202611, 202612]},
                       (C, 'PARCMEI'): {'lista': [202612]},
                       (E, 'PARCSN'): {'lista': [202612], 'emissao': msg('PARCSN', 'N005', N005.format('23/12/2026'))}}
    sis.zerar(lista=[(A, 'simples'), (B, 'simples'), (C, 'mei'), (D, 'simples'), (E, 'simples')])
    cod, saida = parcelas_cmd(p, srp)
    return p, cod, saida


def caso_primeira_rodada(srp, sis):
    titulo('2. a primeira rodada: as quatro modalidades, a guia do mês, os avisos, cada pacote pelo validarGuias')
    p, cod, saida = primeira_rodada(srp, sis)
    ok(cod == 0, f'sai com 0 (saiu {cod})')
    quatro = [('PARCSN', 'Consultar'), ('PARCSN-ESP', 'Consultar'), ('PERTSN', 'Consultar'), ('RELPSN', 'Consultar')]
    ok(srp.de(A) == quatro + [('PARCSN', 'Emitir')], f'A: as quatro consultas e a emissão do PARCSN ({srp.de(A)})')
    ok(srp.de(B) == quatro, 'B (nenhum parcelamento): as quatro consultas, nenhuma emissão')
    ok(srp.de(C) == [(s, 'Consultar') for s in parcelas.FAMILIAS['mei']] + [('PARCMEI', 'Emitir')],
       'C (o MEI): as quatro do MEI e a emissão do PARCMEI')
    ok(srp.de(D) == [], 'D (sem a procuração no estado): nenhuma chamada')
    ok(srp.de(E) == quatro + [('PARCSN', 'Emitir')], 'E ("só a partir do dia"): as consultas e a emissão recusada')
    emissao = [x for x in srp.pedidos if x['doc'] == A and x['endpoint'] == 'Emitir'][0]
    ok(json.loads(emissao['dados']) == {'parcelaParaEmitir': 202612} and emissao['pedido']['contratante']['numero'] == CNPJ_ESCRITORIO
       and [x['dados'] for x in srp.pedidos if x['endpoint'] == 'Consultar'] == ['' for x in srp.pedidos if x['endpoint'] == 'Consultar'],
       'a emissão pede a parcela do mês (202612); a consulta vai com o dados vazio (o Serpro recusa qualquer coisa nele)')
    ok(all(x['v']['ok'] for x in sis.pacotes) and len(sis.pacotes) == 4,
       f"4 pacotes (A, B, C e D), todos pelo validarGuias de verdade ({[x['v'].get('erro') for x in sis.pacotes]})")
    pa = sis.de(A)[0]
    ok(pa['corpo']['mes'] == '2026-12' and pa['corpo']['familia'] == 'simples' and pa['corpo']['ambiente'] == 'producao'
       and [(g['modalidade'], g['parcela'], g['valor']) for g in pa['corpo']['guias']] == [('PARCSN', '2026-12', 412.37)]
       and base64.b64decode(pa['corpo']['guias'][0]['pdf']) == PDF
       and pa['corpo']['avisos'] == [{'tipo': 'em_atraso', 'modalidade': 'PARCSN', 'parcelas': ['2026-11']}],
       'A: a guia de 12/2026 (o PDF inteiro, o valor) e o aviso da parcela de 11/2026 em atraso')
    ok(set(pa['corpo']) == {'versao', 'tipo', 'documento', 'familia', 'mes', 'ambiente', 'guias', 'avisos'}
       and set(pa['corpo']['guias'][0]) == {'modalidade', 'parcela', 'valor', 'pdf'},
       'o pacote leva só o contrato (nada do PC: nem o nome do arquivo nem o tamanho)')
    ok(sis.de(B)[0]['corpo']['avisos'] == [{'tipo': 'sem_parcelamento'}] and not sis.de(B)[0]['corpo']['guias'],
       'B: o aviso "sem parcelamento" (pra desligar a obrigação)')
    ok(sis.de(D)[0]['corpo']['avisos'] == [{'tipo': 'sem_autorizacao'}], 'D: o aviso "sem a procuração", sem chamar a Receita')
    ok(not sis.de(E), 'E: nada vai (a guia espera o dia)')
    m = lembranca(p) or {}
    ok(all(m.get(f'{d}|{f}', {}).get('fim') for d, f in ((A, 'simples'), (B, 'simples'), (C, 'mei'), (D, 'simples')))
       and not m.get(f'{E}|simples', {}).get('fim') and m.get(f'{E}|simples', {}).get('esperar_ate') == '2026-12-23',
       'a lembrança: A, B, C e D resolvidas no mês; E espera até 23/12')
    ok(all(not e.get('fila') for e in m.values()), 'a fila ficou vazia (tudo chegou à tarefa)')
    ok(m.get(f'{A}|simples', {}).get('modalidades') == ['PARCSN'] and m.get(f'{B}|simples', {}).get('modalidades') == []
       and m.get(f'{A}|simples', {}).get('descoberta') == '2026-12', 'as modalidades ativas lembradas (A: PARCSN; B: nenhuma)')
    pdfs = sorted(x.name for x in (p / 'receita' / 'parcelas').glob('*.pdf'))
    ok(pdfs == [f'{A}-PARCSN-202612.pdf', f'{C}-PARCMEI-202612.pdf'] and (p / 'receita' / 'parcelas' / pdfs[0]).read_bytes() == PDF,
       f'os PDFs no PC, em receita\\parcelas ({pdfs})')
    cont = json.loads((p / 'receita' / 'chamadas-2026-12.json').read_text(encoding='utf-8'))
    ok(sum(cont.values()) == len(srp.pedidos) == 19 and cont.get('GERARDAS161') == 2,
       f'as 19 chamadas contadas no teto do mês ({sum(cont.values())})')
    ok('412,37' in saida and 'chamada(s)' in saida, 'o log diz a guia (com o valor em reais) e as chamadas')
    return p


def caso_de_novo(srp, sis, p):
    titulo('3. de novo: nenhuma chamada no mesmo dia; o dia de esperar; fevereiro e abril')
    srp.pedidos.clear()
    sis.zerar(lista=[(A, 'simples'), (B, 'simples'), (C, 'mei'), (D, 'simples'), (E, 'simples')])
    cod, _ = parcelas_cmd(p, srp)
    ok(cod == 0 and not srp.pedidos and not sis.pacotes, 'a mesma rodada de novo: nenhuma chamada, nada mandado')
    cod, _ = parcelas_cmd(p, srp, hoje='2026-12-22')
    ok(cod == 0 and not srp.pedidos, 'em 22/12, E ainda espera: nenhuma chamada')
    srp.modalidades[(E, 'PARCSN')] = {'lista': [202612]}
    sis.zerar(lista=[(E, 'simples')], hoje='2026-12-23')
    cod, _ = parcelas_cmd(p, srp, hoje='2026-12-23')
    ok(cod == 0 and srp.de(E) == [('PARCSN', 'Consultar'), ('PARCSN', 'Emitir')] and len(sis.de(E)) == 1
       and sis.de(E)[0]['v']['ok'] and [g['parcela'] for g in sis.de(E)[0]['corpo']['guias']] == ['2026-12'],
       f'em 23/12: só a modalidade conhecida (as quatro já foram no mês), a guia vai ({srp.de(E)})')
    # fevereiro (não é mês de consultar as quatro): A só a conhecida (que é a ordinária); B, que não tinha nenhuma, a
    # ordinária e, como ela não responde ativa, as quatro
    srp.pedidos.clear()
    srp.modalidades[(A, 'PARCSN')] = {'lista': [202702]}
    sis.zerar(lista=[(A, 'simples'), (B, 'simples')], mes='2027-02', hoje='2027-02-01')
    cod, _ = parcelas_cmd(p, srp, hoje='2027-02-01')
    ok(cod == 0 and srp.de(A) == [('PARCSN', 'Consultar'), ('PARCSN', 'Emitir')],
       f'fevereiro: A consulta só o PARCSN, que ela tem ({srp.de(A)})')
    ok(srp.de(B) == [('PARCSN', 'Consultar'), ('PARCSN-ESP', 'Consultar'), ('PERTSN', 'Consultar'), ('RELPSN', 'Consultar')]
       and sis.de(B) and sis.de(B)[0]['corpo']['avisos'] == [{'tipo': 'sem_parcelamento'}],
       'B: a ordinária não respondeu ativa, então as quatro, na mesma rodada; e o aviso de novo (a obrigação segue ligada)')
    ok(not sis.de(A)[0]['corpo']['avisos'] and sis.de(A)[0]['v']['ok'],
       'A: em fevereiro só a guia (a de janeiro não está na lista: nenhum atraso)')
    srp.pedidos.clear()
    srp.modalidades[(A, 'PARCSN')] = {'lista': [202704]}
    sis.zerar(lista=[(A, 'simples')], mes='2027-04', hoje='2027-04-01')
    cod, _ = parcelas_cmd(p, srp, hoje='2027-04-01')
    ok(cod == 0 and [s for s, _ in srp.de(A)] == ['PARCSN', 'PARCSN-ESP', 'PERTSN', 'RELPSN', 'PARCSN'],
       f'abril (mês de consultar as quatro): A consulta as quatro e emite ({srp.de(A)})')


def caso_respostas_do_sistema(srp, sis):
    titulo('4. a resposta do sistema: a tarefa que falta, a pasta que falta, o recusado, o sistema fora, quem saiu da lista')
    p = pasta_nova()
    escrever_config(p, sis)
    srp.zerar()
    srp.modalidades = {(A, 'PARCSN'): {'lista': [202612]}, (C, 'PARCMEI'): {'lista': [202612]}}
    sis.zerar(lista=[(A, 'simples'), (C, 'mei')],
              respostas=[{'ok': True, 'gravado': True, 'tarefa': False, 'historico': 0, 'guias': []},
                         {'ok': True, 'gravado': False, 'motivo': 'A empresa não tem a pasta do Drive no cadastro.'}])
    cod, saida = parcelas_cmd(p, srp)
    m = lembranca(p)
    ok(cod == 0 and len(sis.pacotes) == 2 and len(m[f'{A}|simples']['fila']) == 1 and len(m[f'{C}|mei']['fila']) == 1,
       'a tarefa do mês que ainda não existe e a empresa sem a pasta: o pacote fica na fila')
    ok('esperam pra ir de novo' in saida and 'pasta do Drive' in saida, 'o log diz quantos esperam e por quê')
    n = len(srp.pedidos)
    sis.zerar(lista=[(A, 'simples'), (C, 'mei')], respostas=[422])
    cod, saida = parcelas_cmd(p, srp, hoje='2026-12-22')
    m = lembranca(p)
    ok(len(srp.pedidos) == n and len(sis.pacotes) == 2, 'no dia seguinte, os dois vão de novo sem chamar a Receita')
    ok(not m[f'{A}|simples']['fila'] and not m[f'{C}|mei']['fila'],
       'o recusado (422) sai da fila; o que chegou à tarefa também')
    ok((p / 'receita' / 'parcelas' / f'{A}-PARCSN-202612.pdf').is_file(), '  e o PDF fica no PC (apagado depois de 45 dias)')
    # o sistema fora: para no primeiro, e sai com 1
    srp.modalidades[(B, 'PARCSN')] = {'lista': [202612]}
    srp.modalidades[(E, 'PARCSN')] = {'lista': [202612]}
    sis.zerar(lista=[(B, 'simples'), (E, 'simples')], respostas=[500, 500, 500, 500])
    cod, saida = parcelas_cmd(p, srp, hoje='2026-12-22')
    m = lembranca(p)
    ok(cod == 1 and len(m[f'{B}|simples']['fila']) == 1 and len(m[f'{E}|simples']['fila']) == 1
       and m[f'{B}|simples']['fim'] and m[f'{E}|simples']['fim'],
       f'o sistema fora: as guias emitidas ficam na fila, a rodada sai com 1 e não emite de novo (saiu {cod})')
    ok(len(sis.pacotes) == 1, '  um pedido só (o primeiro deu 500: o resto vai na próxima)')
    # quem saiu da lista (a tarefa concluída à mão) fica pra trás; o pacote do mês anterior vai no começo do seguinte
    sis.zerar(lista=[(E, 'simples')], mes='2027-01', hoje='2027-01-04')
    srp.modalidades[(E, 'PARCSN')] = {'lista': [202701]}
    cod, saida = parcelas_cmd(p, srp, hoje='2027-01-04')
    m = lembranca(p)
    mandados = [x['corpo']['mes'] for x in sis.de(E)]
    ok(cod == 0 and not m[f'{B}|simples']['fila'] and 'ficaram pra trás' in saida and not sis.de(B),
       'B saiu da lista: o pacote dela fica pra trás (a guia foi feita à mão)')
    ok(sorted(mandados) == ['2026-12', '2027-01'] and all(x['v']['ok'] for x in sis.de(E)) and not m[f'{E}|simples']['fila'],
       f'E: o pacote de dezembro vai no começo de janeiro (a função aceita o mês anterior), e a guia de janeiro também ({mandados})')


def caso_parcela_que_falta(srp, sis):
    titulo('5. a parcela que a Receita ainda não mostra (3 dias, depois o aviso); o erro do Serpro em 3 dias')
    p = pasta_nova()
    escrever_config(p, sis)
    srp.zerar()
    srp.modalidades = {(A, 'PARCSN'): {'lista': [202611]}, (C, 'PARCMEI'): {'lista': msg('PARCMEI', 'N008', N008)}}
    for i, dia in enumerate(('2026-12-21', '2026-12-21', '2026-12-22', '2026-12-23')):
        sis.zerar(lista=[(A, 'simples'), (C, 'mei')], hoje=dia)
        cod, _ = parcelas_cmd(p, srp, hoje=dia)
        m = lembranca(p)
        if i == 1:
            ok(m[f'{A}|simples']['tentativas'] == {'PARCSN': 1}, 'no mesmo dia, a tentativa conta uma vez')
            ok(not sis.pacotes, '  e o aviso de atraso de A foi uma vez só (no primeiro dia)')
        if i == 0:
            ok([a['tipo'] for x in sis.de(A) for a in x['corpo']['avisos']] == ['em_atraso'],
               'A, no primeiro dia: só o atraso de 11/2026 (a de 12/2026 ainda não aparece)')
    avisos = [a for x in sis.pacotes for a in x['corpo']['avisos']]
    ok(cod == 0 and {'tipo': 'sem_parcela_do_mes', 'modalidade': 'PARCSN'} in avisos
       and {'tipo': 'sem_parcela_do_mes', 'modalidade': 'PARCMEI'} in avisos and all(x['v']['ok'] for x in sis.pacotes),
       'no terceiro dia, o aviso "a Receita não mostra a parcela do mês" (a lista sem ela e a lista vazia, N008)')
    ok(m[f'{A}|simples']['fim'] and m[f'{C}|mei']['fim'], '  e as duas acabam o mês')
    # o erro do Serpro: 3 dias, e a guia fica pra mão
    p2 = pasta_nova()
    escrever_config(p2, sis)
    srp.zerar()
    srp.modalidades = {(A, 'PARCSN'): {'lista': msg('PARCSN', 'N001', 'Erro ao utilizar o Integra Contador Parcelamentos. '
                                                    'Tente novamente mais tarde.', 'Erro')}}
    for dia in ('2026-12-21', '2026-12-22', '2026-12-23'):
        sis.zerar(lista=[(A, 'simples')], hoje=dia)
        cod, saida = parcelas_cmd(p2, srp, hoje=dia)
    m = lembranca(p2)
    ok(cod == 0 and m[f'{A}|simples']['erros'] == 3 and m[f'{A}|simples']['fim'] and 'fica pra mão' in saida,
       'o erro do Serpro em 3 dias do mês: a guia fica pra mão (o log diz), sem chamar de novo')
    ok(not sis.pacotes, '  e nada vai pro sistema (não é aviso pra tarefa)')


def caso_teto(srp, sis):
    titulo('6. o teto no meio: a guia emitida antes vai, o resto fica pra próxima')
    p = pasta_nova()
    escrever_config(p, sis, teto=6)
    srp.zerar()
    srp.modalidades = {(A, 'PARCSN'): {'lista': [202612]}, (C, 'PARCMEI'): {'lista': [202612]}}
    sis.zerar(lista=[(A, 'simples'), (C, 'mei')])
    cod, saida = parcelas_cmd(p, srp)
    m = lembranca(p)
    ok(len(srp.pedidos) == 6 and len(sis.de(A)) == 1 and sis.de(A)[0]['corpo']['guias'] and not sis.de(C),
       f'teto 6: A (5 chamadas) vai inteira; C para na primeira consulta ({len(srp.pedidos)} chamadas)')
    ok(not m[f'{C}|mei']['fim'] and 'teto' in saida, '  C não acaba o mês: volta na próxima rodada (o log diz o teto)')
    # a guia emitida antes da parada, na mesma empresa, não se perde: as duas modalidades conhecidas são consultadas, a
    # do PARCSN é emitida (a 3ª chamada) e a do RELPSN para no teto
    p2 = pasta_nova()
    escrever_config(p2, sis, teto=3)
    srp.zerar()
    srp.modalidades = {(A, 'PARCSN'): {'lista': [202702]}, (A, 'RELPSN'): {'lista': [202702]}}
    sis.zerar(lista=[(A, 'simples')], mes='2027-02', hoje='2027-02-01')
    est = p2 / 'receita'
    est.mkdir(parents=True, exist_ok=True)
    (est / 'parcelas.json').write_text(json.dumps({'versao': 1, 'empresas': {f'{A}|simples': {
        'mes': '2027-01', 'modalidades': ['PARCSN', 'RELPSN'], 'descoberta': '2027-01'}}}), encoding='utf-8')
    cod, saida = parcelas_cmd(p2, srp, hoje='2027-02-01')
    m = lembranca(p2)
    ok(srp.de(A) == [('PARCSN', 'Consultar'), ('RELPSN', 'Consultar'), ('PARCSN', 'Emitir')] and len(sis.de(A)) == 1
       and [g['modalidade'] for g in sis.de(A)[0]['corpo']['guias']] == ['PARCSN'],
       f'teto 3 no meio da empresa: a guia do PARCSN, emitida antes da parada, vai ({srp.de(A)})')
    ok(m[f'{A}|simples']['resolvidas'] == {'PARCSN': 'emitida'} and not m[f'{A}|simples']['fim'],
       '  e o RELPSN fica pra próxima rodada')


# ---------------------------------------------------------------- 9. a resposta vazia da produção

def caso_resposta_vazia(srp, sis):
    titulo('9. a produção de 21/12/2026: a modalidade que a empresa não tem (o nome no meio da frase, ou a resposta vazia)')
    p = pasta_nova()
    escrever_config(p, sis)
    srp.zerar()
    vazia = {'status': 200, 'mensagens': [], 'dados': ''}
    sucesso = {'status': 200, 'mensagens': [{'codigo': '[Sucesso-PARCSN]', 'texto': 'Requisição efetuada com sucesso.'}],
               'dados': ''}
    novo = msg('PARCSN-ESP', 'E999', 'O contribuinte 12.345.678/0001-90 não aderiu a esta modalidade.')
    srp.modalidades = {(A, 'PARCSN'): {'lista': [202612]}, (A, 'PARCSN-ESP'): {'lista': vazia},
                       (A, 'PERTSN'): {'lista': vazia}, (A, 'RELPSN'): {'lista': vazia},
                       (B, 'PARCSN'): {'lista': sucesso}, (B, 'PARCSN-ESP'): {'lista': sucesso},
                       (B, 'PERTSN'): {'lista': vazia}, (B, 'RELPSN'): {'lista': vazia},
                       (E, 'PARCSN'): {'lista': [202612]}, (E, 'PARCSN-ESP'): {'lista': novo},
                       (E, 'PERTSN'): {'lista': vazia}, (E, 'RELPSN'): {'lista': vazia},
                       # C (o MEI), como a produção respondeu na conferência de 21/12/2026: o nome no meio da frase
                       (C, 'PARCMEI'): {'lista': [202612]},
                       (C, 'PARCMEI-ESP'): {'lista': msg('PARCMEI-ESP', 'E001', 'Não há parcelamento especial ativo para o contribuinte.')},
                       (C, 'PERTMEI'): {'lista': msg('PERTMEI', 'E001', 'Não há parcelamento PERT-MEI ativo para o contribuinte.')},
                       (C, 'RELPMEI'): {'lista': msg('RELPMEI', 'D004', 'Não há parcelamento RELP-MEI ativo para o contribuinte.')}}
    sis.zerar(lista=[(A, 'simples'), (B, 'simples'), (C, 'mei'), (E, 'simples')])
    cod, saida = parcelas_cmd(p, srp)
    m = lembranca(p) or {}
    c1 = m.get(f'{C}|mei', {})
    ok([g['modalidade'] for x in sis.de(C) for g in x['corpo']['guias']] == ['PARCMEI'] and c1.get('fim')
       and c1.get('descoberta') == '2026-12' and c1.get('modalidades') == ['PARCMEI'] and not c1.get('erros')
       and f'{C} (mei)' not in saida,
       f'C: a resposta de verdade ("não há parcelamento … ativo", o nome no meio) = sem parcelamento, sem aviso no log ({c1})')
    a = m.get(f'{A}|simples', {})
    ok(cod == 0 and [g['modalidade'] for x in sis.de(A) for g in x['corpo']['guias']] == ['PARCSN'] and a.get('fim')
       and a.get('descoberta') == '2026-12' and a.get('modalidades') == ['PARCSN'] and not a.get('erros'),
       f'A: a guia do PARCSN e as outras três sem parcelamento; a descoberta fecha e a empresa acaba o mês ({a})')
    ok('PARCSN-ESP, PERTSN, RELPSN: a resposta veio sem parcelas e sem aviso (HTTP 200; sem mensagens; dados vazio)'
       in saida and 'lido como sem parcelamento' in saida, '  e o log diz o formato da resposta vazia')
    ok(sis.de(B) and sis.de(B)[0]['corpo']['avisos'] == [{'tipo': 'sem_parcelamento'}] and m.get(f'{B}|simples', {}).get('fim'),
       'B: as quatro vazias (com a mensagem de sucesso ou sem nada) = o aviso "sem parcelamento"')
    e1 = m.get(f'{E}|simples', {})
    ok([g['modalidade'] for x in sis.de(E) for g in x['corpo']['guias']] == ['PARCSN'] and e1.get('erros') == 1
       and not e1.get('fim') and e1.get('descoberta') is None and 'não aderiu a esta modalidade' in saida
       and '12.345.678' not in saida,
       'E: o aviso que a ponte não conhece segue erro (o texto no log, sem os números); a guia do PARCSN vai')
    # E nos dias seguintes: só as que faltam (o PARCSN já foi); no terceiro dia com erro, só a modalidade do erro fica
    # pra mão
    srp.pedidos.clear()
    for dia in ('2026-12-22', '2026-12-23'):
        sis.zerar(lista=[(A, 'simples'), (B, 'simples'), (E, 'simples')], hoje=dia)
        cod, saida = parcelas_cmd(p, srp, hoje=dia)
    m = lembranca(p) or {}
    ok(not srp.de(A) and not srp.de(B), f'A e B não são consultadas de novo no mês ({srp.de(A)}, {srp.de(B)})')
    ok(srp.de(E) == [('PARCSN-ESP', 'Consultar'), ('PERTSN', 'Consultar'), ('RELPSN', 'Consultar')] * 2,
       f'E: só as três que faltam, uma vez por dia, sem o PARCSN ({srp.de(E)})')
    ok(cod == 0 and m[f'{E}|simples']['fim']
       and 'em PARCSN-ESP; essa(s) ficam pra mão neste mês (a guia do PARCSN já foi emitida)' in saida
       and 'a guia desta empresa fica pra mão' not in saida,
       'no terceiro dia com erro: só a modalidade do erro fica pra mão (a guia do PARCSN já foi)')


# ---------------------------------------------------------------- 10. a guia já emitida no mês
DESCONHECIDO = 'Mensagem que a ponte ainda não conhece.'


def caso_ja_emitida(srp, sis):
    titulo('10. a guia já emitida no mês: o "não há" das outras modalidades não é "sem parcelamento" (a conferência de 21/12)')
    # o caso do PC em 21/12/2026: às 17h13 a guia do PARCSN saiu e as outras três deram erro (a 0.5.0 não conhecia a
    # frase); na conferência da 0.5.2, as três responderam "não há parcelamento … ativo" e a empresa ganhava o aviso
    p = pasta_nova()
    escrever_config(p, sis)
    srp.zerar()
    srp.modalidades = {(A, 'PARCSN'): {'lista': [202612]},
                       (A, 'PARCSN-ESP'): {'lista': msg('PARCSN-ESP', 'X001', DESCONHECIDO)},
                       (A, 'PERTSN'): {'lista': msg('PERTSN', 'X001', DESCONHECIDO)},
                       (A, 'RELPSN'): {'lista': msg('RELPSN', 'X001', DESCONHECIDO)}}
    sis.zerar(lista=[(A, 'simples')])
    cod, saida = parcelas_cmd(p, srp)
    a = (lembranca(p) or {}).get(f'{A}|simples', {})
    ok(cod == 0 and [g['modalidade'] for x in sis.de(A) for g in x['corpo']['guias']] == ['PARCSN']
       and a.get('resolvidas') == {'PARCSN': 'emitida'} and a.get('erros') == 1 and not a.get('fim'),
       f'o primeiro dia: a guia do PARCSN e as outras três com erro; a empresa volta no dia seguinte ({a})')
    srp.modalidades.update({(A, 'PARCSN-ESP'): {'lista': msg('PARCSN-ESP', 'E001', 'Não há parcelamento especial ativo para o contribuinte.')},
                            (A, 'PERTSN'): {'lista': msg('PERTSN', 'E001', 'Não há parcelamento PERT-SN ativo para o contribuinte.')},
                            (A, 'RELPSN'): {'lista': msg('RELPSN', 'D004', 'Não há parcelamento RELP-SN ativo para o contribuinte.')}})
    srp.pedidos.clear()
    sis.zerar(lista=[(A, 'simples')], hoje='2026-12-22')
    cod, saida = parcelas_cmd(p, srp, hoje='2026-12-22')
    a = (lembranca(p) or {}).get(f'{A}|simples', {})
    ok(cod == 0 and srp.de(A) == [('PARCSN-ESP', 'Consultar'), ('PERTSN', 'Consultar'), ('RELPSN', 'Consultar')],
       f'o segundo dia: só as três que faltam ({srp.de(A)})')
    ok(not sis.de(A) and 'sem_parcelamento' not in saida and '0 aviso(s)' in saida,
       f'  e nenhum aviso "sem parcelamento" (a guia do PARCSN já saiu no mês): nada vai pro sistema ({[x["corpo"]["avisos"] for x in sis.de(A)]})')
    ok(a.get('fim') and a.get('descoberta') == '2026-12' and a.get('modalidades') == ['PARCSN'],
       f'  a descoberta fecha e a empresa acaba o mês ({a})')
    # fora do mês da descoberta (fevereiro): o PARCSN emitido e o RELPSN, que acabou, responde "não há" — sem perguntar as
    # outras duas e sem o aviso
    p2 = pasta_nova()
    escrever_config(p2, sis)
    srp.zerar()
    srp.modalidades = {(A, 'PARCSN'): {'lista': [202701]}, (A, 'RELPSN'): {'lista': [202701]}}
    sis.zerar(lista=[(A, 'simples')], mes='2027-01', hoje='2027-01-21')
    parcelas_cmd(p2, srp, hoje='2027-01-21')
    srp.modalidades = {(A, 'PARCSN'): {'lista': [202702]}, (A, 'RELPSN'): {'lista': msg('RELPSN', 'X001', DESCONHECIDO)}}
    sis.zerar(lista=[(A, 'simples')], mes='2027-02', hoje='2027-02-22')
    parcelas_cmd(p2, srp, hoje='2027-02-22')
    srp.modalidades[(A, 'RELPSN')] = {'lista': msg('RELPSN', 'D004', 'Não há parcelamento RELP-SN ativo para o contribuinte.')}
    srp.pedidos.clear()
    sis.zerar(lista=[(A, 'simples')], mes='2027-02', hoje='2027-02-23')
    cod, saida = parcelas_cmd(p2, srp, hoje='2027-02-23')
    a = (lembranca(p2) or {}).get(f'{A}|simples', {})
    ok(cod == 0 and srp.de(A) == [('RELPSN', 'Consultar')] and not sis.de(A) and 'sem_parcelamento' not in saida,
       f'fevereiro: só o RELPSN, sem as outras duas e sem o aviso ({srp.de(A)})')
    ok(a.get('fim') and a.get('modalidades') == ['PARCSN'], f'  o RELPSN sai das conhecidas e a empresa acaba o mês ({a})')


# ---------------------------------------------------------------- 7. a rodada do dia

def caso_rodada_do_dia(srp, sis):
    titulo('7. a rodada do dia (receita rodar): as guias no fim, só sem o --so e sem o --empresas')
    p = pasta_nova()
    escrever_config(p, sis)
    srp.zerar()
    srp.modalidades = {(A, 'PARCSN'): {'lista': [202612]}}
    sis.zerar(lista=[(A, 'simples')])
    cod, saida = ponte(p, srp, 'receita', 'rodar')
    ok(cod == 0 and sis.pedidos_lista == 1 and len(sis.de(A)) == 1 and sis.de(A)[0]['v']['ok'],
       f'receita rodar (produção, dia útil): a lista das guias e a guia de A, no fim (saiu {cod})')
    ok(any(x.get('pedir') == 'empresas' for x in sis.receita), '  depois da rodada da Receita de sempre')
    for args in (('--empresas', '1'), ('--so', 'pgdas')):
        sis.zerar(lista=[(A, 'simples')])
        srp.pedidos.clear()
        cod, _ = ponte(p, srp, 'receita', 'rodar', *args)
        ok(cod == 0 and sis.pedidos_lista == 0 and not [x for x in srp.pedidos if x['sistema'] in parcelas.SERVICOS],
           f'receita rodar {" ".join(args)}: as guias ficam de fora')
    p2 = pasta_nova()
    escrever_config(p2, sis)
    sis.zerar(lista=[(A, 'simples')], lista_status=422)
    srp.pedidos.clear()
    cod, saida = ponte(p2, srp, 'receita', 'rodar')
    ok(cod == 0 and 'falta publicar' in saida and not srp.pedidos,
       'a função de antes (422 pro pedido das guias): a rodada segue com 0, o log diz que falta publicar, nada é consultado')
    cod, saida = parcelas_cmd(p2, srp)
    ok(cod == 2 and 'falta publicar' in saida, '  o receita parcelas, à mão, sai com 2 (repetir não adianta até publicar)')


# ---------------------------------------------------------------- 8. o --falso e a demonstração

def caso_falso_e_demonstracao(srp, sis):
    titulo('8. o --falso (o sistema local) e a demonstração (os corpos dos cenários, nada guardado nem mandado)')
    p = pasta_nova()
    escrever_config(p, sis)
    sis.zerar()
    cod, saida = parcelas_cmd(p, srp, '--falso')
    ok(cod == 0 and len(sis.pacotes) == 2 and all(x['v']['ok'] for x in sis.pacotes)
       and {x['corpo']['ambiente'] for x in sis.pacotes} == {'falso'} and sis.pedidos_lista == 0,
       f"--falso: as duas empresas de mentira, os pacotes no sistema local pelo validarGuias ({[x['v'].get('erro') for x in sis.pacotes]})")
    ok(lembranca(p) is None and not (p / 'receita' / 'parcelas').exists() and not list((p / 'receita').glob('chamadas-*.json')),
       '  sem lembrança, sem PDF no PC e sem contar no teto')
    cod, saida = parcelas_cmd(p, srp, '--falso', '--sem-enviar')
    ok(cod == 0 and len(sis.pacotes) == 2 and 'nada foi mandado' in saida, '--falso --sem-enviar: nada vai')
    p2 = pasta_nova()
    (p2 / 'config.ini').write_text(f'[sistema]\nurl = {sis.url}\nchave_publica = x\nchave_ponte = {CHAVE_PONTE}\n'
                                   f'[integra]\nambiente = demonstracao\ncnpj_escritorio = 99999999999999\n', encoding='utf-8')
    srp.zerar()
    srp.modalidades = {('00000000000000', 'PARCSN'): {'lista': [202305, 202306]}, ('00000000000000', 'PARCMEI'): {'lista': [202107]}}
    sis.zerar()
    cod, saida = parcelas_cmd(p2, srp, '--demonstracao', '--sem-enviar')
    ok(cod == 0 and srp.pedidos and all(x['pedido'] == demonstracao.corpo(x['servico']) for x in srp.pedidos),
       'a demonstração: cada pedido com o corpo do cenário do Serpro')
    ok(sorted({x['servico'] for x in srp.pedidos}) == sorted([s for par in parcelas.SERVICOS.values() for s in [par[0]]]
                                                             + ['GERARDAS161', 'GERARDAS201']),
       '  as oito consultas e a emissão de quem tem parcela')
    ok(not sis.pacotes and lembranca(p2) is None and not (p2 / 'receita' / 'parcelas').exists()
       and 'PARCSN 2023-06' in saida, '  nada mandado, nada guardado; o log diz a guia ("a parcela do mês" é a mais nova da lista)')


def main():
    global VALIDADOR
    pasta_js = pasta_nova()
    VALIDADOR = pasta_js / 'validar.mjs'
    VALIDADOR.write_text(
        f"import {{ validarGuias }} from '{PARCELAS_JS.resolve().as_uri()}';\n"
        "let s = ''; process.stdin.setEncoding('utf8'); process.stdin.on('data', d => s += d);\n"
        "process.stdin.on('end', () => { const x = JSON.parse(s); const r = validarGuias(x.pacote, x.hoje);\n"
        "  process.stdout.write(JSON.stringify({ ok: r.ok, campo: r.campo || null, erro: r.erro || null,\n"
        "    guias: r.ok ? r.pacote.guias.map(g => ({ modalidade: g.modalidade, parcela: g.parcela, valor: g.valor, bytes: g.bytes.length })) : [],\n"
        "    avisos: r.ok ? r.pacote.avisos : [] })); });\n", encoding='utf-8')
    srp, sis = Serpro(), Sistema()
    try:
        caso_regras()
        for caso in (lambda: caso_de_novo(srp, sis, caso_primeira_rodada(srp, sis)),
                     lambda: caso_respostas_do_sistema(srp, sis), lambda: caso_parcela_que_falta(srp, sis),
                     lambda: caso_teto(srp, sis), lambda: caso_rodada_do_dia(srp, sis),
                     lambda: caso_falso_e_demonstracao(srp, sis), lambda: caso_resposta_vazia(srp, sis),
                     lambda: caso_ja_emitida(srp, sis)):
            try:
                caso()
            except Exception as e:
                import traceback
                traceback.print_exc()
                ok(False, f'o caso parou com erro: {type(e).__name__}: {e}')
    finally:
        srp.fechar()
        sis.fechar()
        for p in PASTAS:
            shutil.rmtree(p, ignore_errors=True)
    print(f'\n{falhas} FALHA(S)' if falhas else '\nTudo certo.')
    sys.exit(1 if falhas else 0)


if __name__ == '__main__':
    main()
