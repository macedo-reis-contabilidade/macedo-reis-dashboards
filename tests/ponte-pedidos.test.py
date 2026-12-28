"""Teste do pedido de leitura do Domínio fora da hora (ponte/pedidos.py, 30/11/2026: o botão "Ler o Domínio agora") —
sem a Domínio, sem o sistema e sem internet. Precisa do Python 3.11+ e do node (o validarPedido de verdade, de
supabase/functions/ponte/pedido.js, confere cada corpo que a ponte manda).

    python tests/ponte-pedidos.test.py

Um sistema de mentira responde como a função `ponte` (o pedido: olhar, pegar e fim, com a regra do banco — um pedido por
vez, "lendo" depois de pego; o pacote do Domínio; as listas das etapas das notas, vazias), numa thread, porta 0. A
leitura é a de verdade (`ponte rodar`), com o Domínio de mentira (--falso). Cada caso usa uma pasta temporária em
PONTE_PASTA; a hora do PC vem de PONTE_AGORA, e as outras tarefas da ponte, de PONTE_TAREFAS_RODANDO.

  1. as horas em que o pedido não começa e a conta das outras tarefas rodando (sem processo nenhum)
  2. sem pedido: uma pergunta (olhar), nada no log, nada lido
  3. nas horas das outras tarefas: nem pergunta
  4. com pedido e outra tarefa da ponte rodando: espera (não pega), e o aviso vai pro log uma vez por hora
  5. com pedido e tudo livre: pega, lê (o pacote do Domínio chega), diz o fim com a rodada do pacote e o código 0
  6. a leitura não vai até o fim (o sistema fora no pacote): o fim diz o código 1 e o porquê, sem dado de cliente
  7. o fim que falha na primeira tenta de novo; o recusado (4xx) não
  8. o sistema fora ou a chave recusada no olhar: 1 ou 2, e o aviso uma vez por hora; voltou, o próximo aviso sai na hora
  9. o pedido já atendido por outra leitura: nada a ler
 10. a configuração: sem o [sistema], não olha (e avisa uma vez); --falso só com endereço local
 11. nada da chave da ponte no log nem na tela
Termina com código 1 se alguma checagem falhar.
"""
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
import uuid

sys.dont_write_bytecode = True
try:
    sys.stdout.reconfigure(encoding='utf-8')
except Exception:
    pass
RAIZ = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(RAIZ))
NODE = shutil.which('node')
if not NODE:
    print('O teste do pedido de leitura precisa do node (o validarPedido da função, em JavaScript).')
    sys.exit(1)
PEDIDO_JS = RAIZ / 'supabase' / 'functions' / 'ponte' / 'pedido.js'

from ponte import pedidos as ped  # noqa: E402

CHAVE_PONTE = 'SEGREDO-DA-PONTE-DOS-PEDIDOS'
IMPRESSAO = hashlib.sha256(CHAVE_PONTE.encode('utf-8')).hexdigest()
CHAVE_PUBLICA = 'chave-publica-de-teste'
FORA_DA_HORA = '2026-11-30T21:30'

PASTAS = []
falhas = 0


def ok(cond, msg):
    global falhas
    print(('  ✓ ' if cond else '  ✗ ') + msg)
    if not cond:
        falhas += 1


def titulo(t):
    print(f'\n{t}')


def pasta_nova():
    p = pathlib.Path(tempfile.mkdtemp(prefix='ponte-pedidos-teste-'))
    PASTAS.append(p)
    return p


# ---------------------------------------------------------------- o node: o validarPedido de verdade

VALIDADOR = None


def validar_no_node(corpo):
    r = subprocess.run([NODE, str(VALIDADOR)], input=json.dumps(corpo, ensure_ascii=False), capture_output=True,
                       encoding='utf-8', errors='replace', timeout=60)
    if r.returncode != 0:
        raise RuntimeError('o validarPedido (node) quebrou: ' + (r.stderr or '')[-500:])
    return json.loads(r.stdout)


# ---------------------------------------------------------------- o sistema de mentira

class Sistema:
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
                cab = {k.lower(): v for k, v in self.headers.items()}
                try:
                    corpo = json.loads(bruto.decode('utf-8'))
                except (ValueError, UnicodeDecodeError):
                    corpo = None
                if hashlib.sha256((cab.get('x-chave') or '').encode('utf-8')).hexdigest() != IMPRESSAO:
                    return self._enviar(401, {'erro': 'Chave da ponte recusada.'})
                if not isinstance(corpo, dict):
                    return self._enviar(400, {'erro': 'O corpo não é um objeto.'})
                if corpo.get('tipo') == 'dominio' and corpo.get('pedido') is not None:
                    return self._pedido(corpo)
                if corpo.get('tipo') is None and isinstance(corpo.get('mensal'), list):
                    with dono.trava:
                        dono.pacotes.append(corpo)
                        status = dono.status_do_pacote
                    if status != 200:
                        return self._enviar(status, {'erro': 'Não gravei agora. A ponte tenta de novo.'})
                    return self._enviar(200, {'ok': True, 'gravado': True, 'empresas': len(corpo.get('empresas') or []),
                                              'linhas': len(corpo['mensal'])})
                if corpo.get('tipo') == 'notas' and corpo.get('pedir') == 'autorizadas':
                    return self._enviar(200, {'empresas': []})
                if corpo.get('tipo') == 'entradas' and corpo.get('pedir') == 'empresas':
                    return self._enviar(200, {'empresas': [], 'desde': '2026-09-01', 'ate': '2026-11-30'})
                if corpo.get('tipo') == 'catalogo' and corpo.get('pedir') == 'empresas':
                    return self._enviar(200, {'empresas': []})
                return self._enviar(422, {'erro': 'Nada pra fazer com este pacote.'})

            def _pedido(self, corpo):
                acao = corpo.get('pedido')
                with dono.trava:
                    dono.conversas.append(corpo)
                    fila = dono.falhas.get(acao) or []
                    falha = fila.pop(0) if fila else None
                if falha is not None:
                    return self._enviar(falha, {'erro': 'falha de teste'})
                v = validar_no_node(corpo)
                with dono.trava:
                    dono.validados.append(v)
                if not v['ok']:
                    return self._enviar(422, {'erro': f"Pedido de leitura recusado: {v['erro']} ({v['campo']})."})
                with dono.trava:
                    p = dono.pedido
                    if acao in ('olhar', 'pegar'):
                        if dono.atendido and p and p['situacao'] == 'pedido':
                            p['situacao'] = 'feito'
                            return self._enviar(200, {'ok': True, 'pedido': None, 'atendido': True})
                        if not p or p['situacao'] != 'pedido':
                            return self._enviar(200, {'ok': True, 'pedido': None})
                        if acao == 'pegar':
                            p['situacao'] = 'lendo'
                        resp = {'ok': True, 'pedido': {'id': p['id'], 'pedido_em': p['pedido_em']}}
                        if acao == 'olhar':
                            resp['olhar'] = True
                        return self._enviar(200, resp)
                    # fim
                    if not p or p['id'] != v['p']['id'] or p['situacao'] != 'lendo':
                        return self._enviar(200, {'ok': True, 'pedido': None})
                    p['situacao'] = 'feito' if v['p']['ok'] else 'erro'
                    p['fim'] = v['p']
                    return self._enviar(200, {'ok': True, 'pedido': {'id': p['id'], 'situacao': p['situacao']}})

        self.srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), H)
        threading.Thread(target=self.srv.serve_forever, daemon=True).start()
        self.url = f'http://127.0.0.1:{self.srv.server_address[1]}/functions/v1/ponte'

    def zerar(self, pedido=False, falhas=None, status_do_pacote=200, atendido=False):
        with self.trava:
            self.pedido = ({'id': str(uuid.uuid4()), 'pedido_em': '2026-11-30T21:20:05.123456+00:00', 'situacao': 'pedido'}
                           if pedido else None)
            self.falhas = {k: list(v) for k, v in (falhas or {}).items()}
            self.status_do_pacote = status_do_pacote
            self.atendido = atendido
            self.conversas, self.validados, self.pacotes = [], [], []

    def acoes(self):
        with self.trava:
            return [c.get('pedido') for c in self.conversas]

    def fechar(self):
        self.srv.shutdown()


# ---------------------------------------------------------------- a ponte

def config_ini(pasta, url):
    (pasta / 'config.ini').write_text(
        f'[sistema]\nurl = {url}\nchave_publica = {CHAVE_PUBLICA}\nchave_ponte = {CHAVE_PONTE}\n', encoding='utf-8')


SAIDAS = []


def ponte(pasta, *args, agora=FORA_DA_HORA, rodando=''):
    vazio = pasta / 'vazio.json'
    vazio.write_text('{"empresas": {}}', encoding='utf-8')
    env = dict(os.environ, PONTE_PASTA=str(pasta), PONTE_ESPERAS='0.05,0.05,0.05', PONTE_TIMEOUT='5',
               PONTE_AGORA=agora, PONTE_TAREFAS_RODANDO=rodando, PONTE_HOJE='2026-11-30',
               PONTE_NOTAS_FALSO=str(vazio), PONTE_ENTRADAS_FALSO=str(vazio), PONTE_SEDIF_FALSO=str(vazio),
               PONTE_IP_URL='http://127.0.0.1:9/sem-ip', PYTHONIOENCODING='utf-8', PYTHONDONTWRITEBYTECODE='1')
    r = subprocess.run([sys.executable, '-m', 'ponte', 'dominio', 'pedidos', *args], cwd=str(RAIZ), env=env,
                       capture_output=True, encoding='utf-8', errors='replace', timeout=300, stdin=subprocess.DEVNULL)
    saida = (r.stdout or '') + (r.stderr or '')
    SAIDAS.append(saida)
    return r.returncode, saida


def logs(pasta):
    p = pasta / 'logs'
    return '\n'.join(a.read_text(encoding='utf-8') for a in sorted(p.glob('*.log'))) if p.is_dir() else ''


def linhas_de(pasta, trecho):
    return [ln for ln in logs(pasta).splitlines() if trecho in ln]


# ---------------------------------------------------------------- os casos

def caso_horas():
    titulo('1. as horas em que o pedido não começa e as outras tarefas rodando')
    import datetime
    em = lambda h, m: ped.na_janela(datetime.datetime(2026, 11, 30, h, m))
    ok([em(6, 29), em(6, 30), em(7, 0), em(7, 29), em(7, 30)] == [False, True, True, True, False],
       'de 06h30 às 07h29 não começa (a "Ponte Domínio" das 7h leva uns 15 minutos)')
    ok([em(8, 4), em(8, 5), em(8, 30), em(8, 59), em(9, 0), em(21, 30), em(0, 5)] == [False, True, True, True, False, False, False],
       'de 08h05 às 08h59 não começa (a "Ponte Receita" das 8h30); de noite e de madrugada, começa')
    antes = os.environ.get('PONTE_TAREFAS_RODANDO')
    try:
        os.environ['PONTE_TAREFAS_RODANDO'] = 'Ready, Running ,Disabled'
        um = ped.tarefas_rodando()
        os.environ['PONTE_TAREFAS_RODANDO'] = ''
        nenhuma = ped.tarefas_rodando()
    finally:
        if antes is None:
            os.environ.pop('PONTE_TAREFAS_RODANDO', None)
        else:
            os.environ['PONTE_TAREFAS_RODANDO'] = antes
    ok(um == 1 and nenhuma == 0, 'conta as outras tarefas em "Running" (a situação do Agendador vem em inglês)')
    ok(ped.MESES == 14 and "rodar --meses 14" in (RAIZ / 'ponte' / 'instalar.ps1').read_text(encoding='utf-8'),
       'a leitura do pedido é a da tarefa das 7h: os mesmos 14 meses')


def caso_sem_pedido(sis):
    titulo('2. sem pedido: uma pergunta, nada no log, nada lido')
    pasta = pasta_nova()
    config_ini(pasta, sis.url)
    sis.zerar()
    cod, out = ponte(pasta, '--falso')
    ok(cod == 0 and sis.acoes() == ['olhar'] and not sis.pacotes, f'olhou uma vez e saiu com 0 ({cod}, {sis.acoes()})')
    ok(logs(pasta).strip() == '', 'nenhuma linha no log (a tarefa roda de 5 em 5 minutos)')
    c = sis.conversas[0]
    ok(c.get('versao') == 1 and c.get('tipo') == 'dominio' and c.get('ponte') == ped.VERSAO and c.get('maquina') is not None
       and all(v['ok'] for v in sis.validados), 'o corpo do olhar passa pelo validarPedido da função (a versão da ponte e a máquina)')


def caso_janela(sis):
    titulo('3. nas horas das outras tarefas: nem pergunta')
    pasta = pasta_nova()
    config_ini(pasta, sis.url)
    sis.zerar(pedido=True)
    cod1, _ = ponte(pasta, '--falso', agora='2026-11-30T07:05')
    cod2, _ = ponte(pasta, '--falso', agora='2026-12-01T08:40')
    ok(cod1 == 0 and cod2 == 0 and sis.acoes() == [] and sis.pedido['situacao'] == 'pedido',
       'às 07h05 e às 08h40, nada: o pedido espera (e a leitura das 7h, que começou depois dele, o atende)')


def caso_tarefa_rodando(sis):
    titulo('4. com pedido e outra tarefa da ponte rodando: espera')
    pasta = pasta_nova()
    config_ini(pasta, sis.url)
    sis.zerar(pedido=True)
    cod1, _ = ponte(pasta, '--falso', rodando='Running')
    cod2, _ = ponte(pasta, '--falso', rodando='Running', agora='2026-11-30T21:35')
    ok(cod1 == 0 and cod2 == 0 and sis.acoes() == ['olhar', 'olhar'] and sis.pedido['situacao'] == 'pedido' and not sis.pacotes,
       'olhou, viu a outra tarefa rodando e não pegou o pedido')
    ok(len(linhas_de(pasta, 'outra tarefa da ponte está rodando')) == 1, 'o aviso de que ele espera foi pro log uma vez só')
    cod3, _ = ponte(pasta, '--falso', rodando='Running', agora='2026-11-30T22:31')
    ok(cod3 == 0 and len(linhas_de(pasta, 'outra tarefa da ponte está rodando')) == 2, 'uma hora depois, o aviso sai de novo')


def caso_leitura(sis):
    titulo('5. com pedido e tudo livre: pega, lê e diz o fim')
    pasta = pasta_nova()
    config_ini(pasta, sis.url)
    sis.zerar(pedido=True)
    cod, out = ponte(pasta, '--falso', rodando='Ready,Ready')
    ok(cod == 0 and sis.acoes() == ['olhar', 'pegar', 'fim'], f'olhou, pegou e disse o fim ({cod}, {sis.acoes()})')
    ok(len(sis.pacotes) == 1 and len(sis.pacotes[0]['mensal']) > 0, 'a leitura de verdade (o Domínio de mentira) mandou o pacote')
    fim = sis.pedido.get('fim') or {}
    ok(sis.pedido['situacao'] == 'feito' and fim.get('ok') is True and fim.get('codigo') == 0
       and fim.get('rodada') == sis.pacotes[0]['rodada']['id'].lower() and 'erro' not in fim,
       'o fim: feito, código 0, com a rodada do pacote, sem erro')
    ok(sis.pacotes[0]['rodada']['ponte'] == ped.VERSAO, f'a rodada vai com a versão da ponte ({ped.VERSAO})')
    log = logs(pasta)
    ok('pedidos: pedido de leitura das ' in log and 'leio o Domínio agora' in log and 'pedidos: a leitura do pedido terminou' in log
       and f'rodada da ponte {ped.VERSAO}: 14 mes(es)' in log, 'o log diz o pedido (a hora), a rodada de 14 meses e o fim')


def caso_leitura_falhou(sis):
    titulo('6. a leitura não vai até o fim: o fim diz o código e o porquê')
    pasta = pasta_nova()
    config_ini(pasta, sis.url)
    sis.zerar(pedido=True, status_do_pacote=503)
    cod, out = ponte(pasta, '--falso')
    fim = sis.pedido.get('fim') or {}
    ok(cod == 1 and sis.pedido['situacao'] == 'erro' and fim.get('ok') is False and fim.get('codigo') == 1,
       f'o pacote não foi: o pedido fica com erro, código 1 ({cod})')
    ok(fim.get('erro') == ped.MENSAGENS[1] and fim.get('rodada') == sis.pacotes[0]['rodada']['id'].lower(),
       'o porquê é o texto da tela (sem dado de cliente), com a rodada que foi lida')
    ok('não foi até o fim (código 1)' in logs(pasta), 'o log diz que a leitura do pedido não foi até o fim')


def caso_fim(sis):
    titulo('7. o fim que falha na primeira tenta de novo; o recusado, não')
    pasta = pasta_nova()
    config_ini(pasta, sis.url)
    sis.zerar(pedido=True, falhas={'fim': [503]})
    cod, _ = ponte(pasta, '--falso')
    ok(cod == 0 and sis.acoes() == ['olhar', 'pegar', 'fim', 'fim'] and sis.pedido['situacao'] == 'feito',
       'o 503 no fim: tentou de novo e o pedido ficou feito')
    sis.zerar(pedido=True, falhas={'fim': [422, 422]})
    cod, _ = ponte(pasta, '--falso')
    ok(cod == 0 and sis.acoes() == ['olhar', 'pegar', 'fim'] and sis.pedido['situacao'] == 'lendo'
       and 'recusou o fim do pedido' in logs(pasta), 'o 422 no fim: não repete, e o log diz (o sistema o dá como travado depois)')


def caso_sistema(sis):
    titulo('8. o sistema fora ou a chave recusada no olhar')
    pasta = pasta_nova()
    config_ini(pasta, sis.url)
    sis.zerar(pedido=True, falhas={'olhar': [503, 503]})
    cod1, _ = ponte(pasta, '--falso')
    cod2, _ = ponte(pasta, '--falso', agora='2026-11-30T21:35')
    ok(cod1 == 1 and cod2 == 1 and len(linhas_de(pasta, 'o sistema não respondeu ao olhar')) == 1,
       'o 503: sai com 1, e o aviso vai pro log uma vez (não de 5 em 5 minutos)')
    sis.zerar(pedido=False)
    cod3, _ = ponte(pasta, '--falso', agora='2026-11-30T21:40')
    sis.zerar(pedido=False, falhas={'olhar': [503]})
    cod4, _ = ponte(pasta, '--falso', agora='2026-11-30T21:45')
    ok(cod3 == 0 and cod4 == 1 and len(linhas_de(pasta, 'o sistema não respondeu ao olhar')) == 2,
       'voltou a responder: o próximo aviso sai na hora')
    pasta2 = pasta_nova()
    (pasta2 / 'config.ini').write_text(
        f'[sistema]\nurl = {sis.url}\nchave_publica = {CHAVE_PUBLICA}\nchave_ponte = OUTRA-CHAVE-QUE-NAO-E-ESTA\n', encoding='utf-8')
    sis.zerar(pedido=True)
    cod5, out5 = ponte(pasta2, '--falso')
    ok(cod5 == 2 and 'HTTP 401' in logs(pasta2) and sis.pedido['situacao'] == 'pedido', 'a chave recusada: sai com 2, e o log diz o 401')
    pasta3 = pasta_nova()
    config_ini(pasta3, 'http://127.0.0.1:9/functions/v1/ponte')
    cod6, _ = ponte(pasta3, '--falso')
    ok(cod6 == 1 and 'sem resposta' in logs(pasta3), 'o sistema fora do ar (a porta fechada): sai com 1, "sem resposta"')


def caso_atendido(sis):
    titulo('9. o pedido já atendido por outra leitura')
    pasta = pasta_nova()
    config_ini(pasta, sis.url)
    sis.zerar(pedido=True, atendido=True)
    cod, _ = ponte(pasta, '--falso')
    ok(cod == 0 and sis.acoes() == ['olhar'] and not sis.pacotes and 'já foi atendido pela leitura' in logs(pasta),
       'nada a ler de novo: o log diz que a leitura que começou depois o atendeu')


def caso_config(sis):
    titulo('10. a configuração')
    pasta = pasta_nova()
    (pasta / 'config.ini').write_text('[dominio]\nconexao = DSN=teste\n', encoding='utf-8')
    sis.zerar(pedido=True)
    cod1, _ = ponte(pasta, '--falso')
    cod2, _ = ponte(pasta, '--falso', agora='2026-11-30T21:35')
    ok(cod1 == 2 and cod2 == 2 and sis.acoes() == [] and len(linhas_de(pasta, 'a configuração não deixa olhar os pedidos')) == 1,
       'sem o [sistema]: não olha, sai com 2, e avisa uma vez só')
    pasta2 = pasta_nova()
    config_ini(pasta2, 'https://exemplo.invalid/functions/v1/ponte')
    cod3, _ = ponte(pasta2, '--falso')
    ok(cod3 == 2 and 'só fala com um sistema de mentira' in logs(pasta2), '--falso com um endereço de verdade: recusa')
    pasta3 = pasta_nova()
    cod4, out4 = ponte(pasta3)
    ok(cod4 == 2 and 'não consegui ler' in logs(pasta3) and 'Traceback' not in out4, 'sem o config.ini: sai com 2, sem quebrar')


def caso_segredos():
    titulo('11. nada da chave da ponte no log nem na tela')
    tudo = '\n'.join(SAIDAS) + '\n'.join(logs(p) for p in PASTAS)
    ok(CHAVE_PONTE not in tudo and CHAVE_PUBLICA not in tudo, 'nem a chave da ponte nem a chave pública aparecem')
    ok('Traceback' not in tudo, 'nenhum erro sem tratar')


def main():
    global VALIDADOR
    tmp = pathlib.Path(tempfile.mkdtemp(prefix='ponte-pedidos-node-'))
    PASTAS.append(tmp)
    VALIDADOR = tmp / 'validar.mjs'
    VALIDADOR.write_text(
        "import { validarPedido } from " + json.dumps(PEDIDO_JS.as_uri()) + ";\n"
        "let s = ''; process.stdin.setEncoding('utf8'); process.stdin.on('data', d => s += d);\n"
        "process.stdin.on('end', () => { process.stdout.write(JSON.stringify(validarPedido(JSON.parse(s)))); });\n",
        encoding='utf-8')
    sis = Sistema()
    try:
        caso_horas()
        caso_sem_pedido(sis)
        caso_janela(sis)
        caso_tarefa_rodando(sis)
        caso_leitura(sis)
        caso_leitura_falhou(sis)
        caso_fim(sis)
        caso_sistema(sis)
        caso_atendido(sis)
        caso_config(sis)
        caso_segredos()
    finally:
        sis.fechar()
        for p in PASTAS:
            shutil.rmtree(p, ignore_errors=True)
    print('\n' + (f'{falhas} falha(s).' if falhas else 'Tudo certo.'))
    return 1 if falhas else 0


if __name__ == '__main__':
    sys.exit(main())
