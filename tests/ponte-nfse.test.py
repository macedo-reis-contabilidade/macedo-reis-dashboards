"""Teste da ponte das NFS-e tomadas (ponte/nfse.py e ponte/nfse_xml.py, 08/12/2026) — sem o Ambiente Nacional, sem o
sistema e sem internet. Precisa do Python 3.11+ e do node (o validarPacoteNfse e o tomadasDasEmpresas de verdade, de
supabase/functions/ponte/nfse.js).

    python tests/ponte-nfse.test.py

O ADN de mentira (AdnFalso) lê o cenário de cada caso de um JSON (PONTE_NFSE_FALSO: os documentos de cada empresa, o
certificado que ele aceita) e anota as chamadas (PONTE_NFSE_CHAMADAS: a empresa, o NSU e o certificado); um sistema de
mentira responde como a função `ponte` (a lista das empresas e o pacote, conferido no node), numa thread, porta 0. Cada
caso usa uma pasta temporária em PONTE_PASTA. Empresas, prestadores e notas inventados (os CNPJs com o dígito verificador
errado de propósito).

  1. a primeira vez: o certificado que a procuração indica e, recusado, o outro; a empresa sem a procuração e a com erro
     na cobertura; só as tomadas da janela vão (com a competência e as retenções), e o cancelamento de uma delas; de fora,
     contadas: a de antes da janela, a prestada, a de outro tomador, a ilegível, a repetida e os outros eventos; os dois
     lotes de uma empresa com mais de 50; o pacote passa pelo validarPacoteNfse e pelo tomadasDasEmpresas sem recusa
  2. de novo, logo depois: a empresa lida até o fim há menos de 1 hora não é perguntada (a regra da API)
  3. uma hora depois: pergunta do NSU onde parou, e o cancelamento de uma tomada mandada antes vai
  4. --tudo lê de novo desde o NSU 0; --sem-enviar não manda nem grava o estado
  5. o sistema fora: o NSU não anda; o pacote recusado; o ADN fora em 3 empresas seguidas para a rodada
  6. os pacotes: até 300 notas cada, a empresa nunca duas vezes no mesmo, o NSU só anda depois da última parte
  7. o `ponte rodar` roda a etapa no fim, no mesmo modo, e um erro nela não muda a rodada dos totais
  8. nada de CNPJ, chave, nome ou valor no log, na tela ou no estado (o estado guarda as chaves das tomadas: é o PC)
Termina com código 1 se alguma checagem falhar.
"""
import base64
import copy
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
    print('O teste da ponte das NFS-e tomadas precisa do node (o validarPacoteNfse da função, em JavaScript).')
    sys.exit(1)
NFSE_JS = RAIZ / 'supabase' / 'functions' / 'ponte' / 'nfse.js'

from ponte import nfse, nfse_xml  # noqa: E402

CHAVE_PONTE = 'SEGREDO-DA-PONTE-DAS-NFSE'
IMPRESSAO = hashlib.sha256(CHAVE_PONTE.encode('utf-8')).hexdigest()
CHAVE_PUBLICA = 'chave-publica-de-teste'
HOJE = datetime.date.today().isoformat()
DESDE = '2026-01-01'
EMP = {'A': '22333444000100', 'B': '33444555000100', 'C': '44555666000100', 'D': '55666777000100', 'E': '66777888000100',
       'F': '77888999000100', 'G': '88999000000100'}
CLI = {k: f'1a2b3c4d-0000-4000-8000-0000000000{i:02d}' for i, k in enumerate(EMP, 1)}
PREST = '99000111000100'
OUTRO = '11000222000100'
NOMES = ('PRESTADOR DE TESTE LTDA', 'EMPRESA TOMADORA TESTE', 'SERVICO DE CONSULTORIA TESTE')
VALORES = ('1234.56', '98.76')

PASTAS, SEGREDOS = [], set(EMP.values()) | {PREST, OUTRO, *NOMES, *VALORES}
falhas = 0


def ok(cond, msg):
    global falhas
    print(('  ✓ ' if cond else '  ✗ ') + msg)
    if not cond:
        falhas += 1


def titulo(t):
    print(f'\n{t}')


def pasta_nova():
    p = pathlib.Path(tempfile.mkdtemp(prefix='ponte-nfse-teste-'))
    PASTAS.append(p)
    return p


def chave(n, emit=PREST):
    ch = '432150122' + emit + str(n).rjust(27, '0')
    SEGREDOS.add(ch)
    return ch


def nfse_doc(ch, toma, prest=PREST, comp='2026-10-01', emissao='2026-10-20', tp_iss='1', iss='', irrf='', pcc='', tp_pcc='',
             total='', valor=VALORES[0]):
    trib_fed = (f'<tribFed><piscofins><CST>01</CST><vPis>6.50</vPis><vCofins>30.00</vCofins>'
                + (f'<tpRetPisCofins>{tp_pcc}</tpRetPisCofins>' if tp_pcc != '' else '') + '</piscofins>'
                + (f'<vRetIRRF>{irrf}</vRetIRRF>' if irrf else '') + (f'<vRetCSLL>{pcc}</vRetCSLL>' if pcc else '') + '</tribFed>')
    return (f'<?xml version="1.0" encoding="UTF-8"?><NFSe xmlns="http://www.sped.fazenda.gov.br/nfse" versao="1.01">'
            f'<infNFSe Id="NFS{ch}"><xLocEmi>PAROBE</xLocEmi><xTribNac>Consultoria</xTribNac><nNFSe>{int(ch[-27:])}</nNFSe>'
            f'<dhProc>{emissao}T10:00:00-03:00</dhProc><emit><CNPJ>{prest}</CNPJ><xNome>{NOMES[0]}</xNome><enderNac>'
            f'<cMun>4314050</cMun><UF>RS</UF></enderNac></emit><valores><vBC>{valor}</vBC>'
            + (f'<vISSQN>{iss}</vISSQN>' if iss else '') + (f'<vTotalRet>{total}</vTotalRet>' if total else '')
            + f'<vLiq>{valor}</vLiq></valores><DPS versao="1.01"><infDPS Id="DPS1"><dhEmi>{emissao}T09:00:00-03:00</dhEmi>'
            f'<serie>900</serie><nDPS>1</nDPS><dCompet>{comp}</dCompet><prest><CNPJ>{prest}</CNPJ><regTrib>'
            f'<opSimpNac>3</opSimpNac></regTrib></prest><toma><CNPJ>{toma}</CNPJ><xNome>{NOMES[1]}</xNome><end><endNac>'
            f'<cMun>4321501</cMun></endNac></end></toma><serv><cServ><cTribNac>010101</cTribNac><xDescServ>{NOMES[2]}'
            f'</xDescServ></cServ></serv><valores><vServPrest><vServ>{valor}</vServ></vServPrest><trib><tribMun>'
            f'<tribISSQN>1</tribISSQN><tpRetISSQN>{tp_iss}</tpRetISSQN></tribMun>{trib_fed}</trib></valores>'
            f'</infDPS></DPS></infNFSe></NFSe>')


def evento_doc(ch, tipo='101101'):
    return (f'<evento xmlns="http://www.sped.fazenda.gov.br/nfse" versao="1.00"><infEvento Id="EVT{ch}">'
            f'<nSeqEvento>1</nSeqEvento><dhProc>2026-11-15T10:00:00-03:00</dhProc><pedRegEvento><infPedReg>'
            f'<chNFSe>{ch}</chNFSe><e{tipo}><xDesc>Evento</xDesc></e{tipo}></infPedReg></pedRegEvento></infEvento></evento>')


# ---------------------------------------------------------------- o node: o validarPacoteNfse de verdade

VALIDADOR = None


def validar_no_node(p, lista):
    r = subprocess.run([NODE, str(VALIDADOR), HOJE], input=json.dumps({'p': p, 'lista': lista}, ensure_ascii=False),
                       capture_output=True, encoding='utf-8', errors='replace', timeout=120)
    if r.returncode != 0:
        raise RuntimeError('o validarPacoteNfse (node) quebrou: ' + (r.stderr or '')[-500:])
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
                if not isinstance(corpo, dict) or corpo.get('versao') != 1 or corpo.get('tipo') != 'nfse':
                    return self._enviar(422, {'erro': 'Nada pra fazer com este pacote.'})
                if corpo.get('pedir') == 'empresas':
                    with dono.trava:
                        dono.listas += 1
                        return self._enviar(200, {'empresas': copy.deepcopy(dono.empresas), 'desde': DESDE})
                with dono.trava:
                    dono.pacotes.append(corpo)
                    fila = dono.respostas.pop(0) if dono.respostas else None
                    lista = copy.deepcopy(dono.empresas)
                if fila is not None:
                    return self._enviar(fila[0], {'erro': fila[1]})
                r = validar_no_node(corpo, lista)
                with dono.trava:
                    dono.validacoes.append(r)
                v = r['v']
                if not v['ok']:
                    return self._enviar(422, {'erro': f"Pacote das NFS-e tomadas recusado: {v['erro']} ({v['campo']})."})
                recusadas = list(v['recusadas']) + list(r['g']['recusadas'])
                notas = sum(len(e['notas']) for e in r['g']['empresas'])
                return self._enviar(200, {'ok': True, 'gravado': True, 'empresas': len(r['g']['empresas']),
                                          'coberturas': sum(1 for e in r['g']['empresas'] if e['cobertura']),
                                          'recebidas': notas, 'novas': notas, 'ja_na_base': 0, 'itens': notas,
                                          'completadas': 0, 'canceladas': sum(len(e['eventos']) for e in r['g']['empresas']),
                                          'eventos_sem_nota': 0, 'recusadas': recusadas, 'total_recusadas': len(recusadas)})

        self.srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), H)
        threading.Thread(target=self.srv.serve_forever, daemon=True).start()
        self.url = f'http://127.0.0.1:{self.srv.server_address[1]}/functions/v1/ponte'

    def zerar(self, empresas=(), respostas=()):
        with self.trava:
            self.empresas = [{'cliente_id': CLI[k], 'documento': EMP[k], 'via': via} for k, via in empresas]
            self.respostas = list(respostas)
            self.pacotes, self.validacoes, self.listas = [], [], 0

    def blocos(self):
        with self.trava:
            return [e for p in self.pacotes for e in p['empresas']]

    def fechar(self):
        self.srv.shutdown()


# ---------------------------------------------------------------- o cenário e a ponte

def cenario(pasta, empresas):
    """empresas: {letra: {'aceita': [...], 'docs': [(nsu, xml, tipo)], 'fora': bool, 'erro': bool}}."""
    arq = pasta / 'cenario.json'
    dados = {}
    for k, e in empresas.items():
        dados[EMP[k]] = {kk: vv for kk, vv in e.items() if kk != 'docs'}
        dados[EMP[k]]['docs'] = [{'nsu': n, 'xml': x, 'tipo': t} for n, x, t in e.get('docs', [])]
    arq.write_text(json.dumps({'empresas': dados}, ensure_ascii=False), encoding='utf-8')
    return arq


def config_ini(pasta, sis):
    (pasta / 'config.ini').write_text(
        f'[sistema]\nurl = {sis.url}\nchave_publica = {CHAVE_PUBLICA}\nchave_ponte = {CHAVE_PONTE}\n', encoding='utf-8')


SAIDAS = []


def ponte(pasta, *args, arq=None):
    chamadas = pasta / 'chamadas.jsonl'
    if chamadas.exists():
        chamadas.unlink()
    env = dict(os.environ, PONTE_PASTA=str(pasta), PONTE_ESPERAS='0.05,0.05,0.05', PONTE_TIMEOUT='5',
               PONTE_IP_URL='http://127.0.0.1:9/sem-ip', PYTHONIOENCODING='utf-8', PYTHONDONTWRITEBYTECODE='1',
               PONTE_NFSE_CHAMADAS=str(chamadas))
    if arq:
        env['PONTE_NFSE_FALSO'] = str(arq)
        for nome in ('PONTE_NOTAS_FALSO', 'PONTE_ENTRADAS_FALSO', 'PONTE_SEDIF_FALSO'):
            vazio = arq.parent / f'vazio-{nome}.json'
            vazio.write_text('{"empresas": {}}', encoding='utf-8')
            env[nome] = str(vazio)
    r = subprocess.run([sys.executable, '-m', 'ponte', *args], cwd=str(RAIZ), env=env, capture_output=True,
                       encoding='utf-8', errors='replace', timeout=300, stdin=subprocess.DEVNULL)
    saida = (r.stdout or '') + (r.stderr or '')
    SAIDAS.append(saida)
    feitas = [json.loads(l) for l in chamadas.read_text(encoding='utf-8').splitlines()] if chamadas.exists() else []
    return r.returncode, saida, feitas


def rodar_nfse(pasta, *args, **k):
    return ponte(pasta, 'nfse', 'rodar', '--falso', *args, **k)


def logs(pasta):
    p = pasta / 'logs'
    return '\n'.join(a.read_text(encoding='utf-8') for a in sorted(p.glob('*.log'))) if p.is_dir() else ''


def estado(pasta):
    arq = pasta / 'nfse' / 'estado.json'
    return json.loads(arq.read_text(encoding='utf-8')) if arq.exists() else None


def envelhecer(pasta, horas=2):
    """Põe o fim da última leitura de cada empresa `horas` atrás (a regra da 1 hora)."""
    arq = pasta / 'nfse' / 'estado.json'
    e = json.loads(arq.read_text(encoding='utf-8'))
    antes = (datetime.datetime.now() - datetime.timedelta(hours=horas)).replace(microsecond=0).isoformat()
    for v in e['empresas'].values():
        if v.get('fim'):
            v['fim'] = antes
    arq.write_text(json.dumps(e), encoding='utf-8')


# ---------------------------------------------------------------- os casos

def caso_primeira(sis):
    titulo('1. a primeira vez: só as tomadas da janela vão, com a competência e as retenções; a cobertura de cada empresa')
    pasta = pasta_nova()
    config_ini(pasta, sis)
    t1, t2, antiga, prestada, de_outro = chave(1), chave(2), chave(3), chave(4, EMP['A']), chave(5)
    docs_a = [
        (1, nfse_doc(t1, EMP['A'], tp_iss='2', iss='50.00', irrf='15.00', pcc='46.50', tp_pcc='3', total='111.50'), 'NFSE'),
        (2, nfse_doc(t2, EMP['A'], comp='2026-09-30', emissao='2026-10-15'), 'NFSE'),     # emitida depois do mês
        (3, nfse_doc(antiga, EMP['A'], comp='2025-12-31', emissao='2026-01-05'), 'NFSE'),  # competência antes da janela
        (4, nfse_doc(prestada, OUTRO, prest=EMP['A']), 'NFSE'),                           # a empresa prestou
        (5, nfse_doc(de_outro, OUTRO), 'NFSE'),                                           # outro tomador
        (6, evento_doc(t2, '101101'), 'EVENTO'),                                          # cancela a t2
        (7, evento_doc(t1, '105105'), 'EVENTO'),                                          # o indeferido não cancela
        (8, '<NFSe><infNFSe', 'NFSE'),                                                    # ilegível
        (9, evento_doc(prestada, '101101'), 'EVENTO'),                                    # cancela uma prestada: não vai
        (10, nfse_doc(t1, EMP['A'], tp_iss='2', iss='50.00'), 'NFSE'),                    # a t1 de novo
    ]
    docs_e = [(n, nfse_doc(chave(100 + n), EMP['E'], comp='2026-11-01'), 'NFSE') for n in range(1, 56)]
    arq = cenario(pasta, {
        'A': {'aceita': ['procurador'], 'docs': docs_a},
        'B': {'aceita': ['escritorio'], 'docs': [(1, nfse_doc(chave(20), EMP['B']), 'NFSE')]},
        'C': {'aceita': []},
        'D': {'erro': True},
        'E': {'aceita': ['procurador', 'escritorio'], 'docs': docs_e},
    })
    sis.zerar(empresas=[('A', 'procurador'), ('B', 'procurador'), ('C', None), ('D', 'escritorio'), ('E', None)])
    cod, out, feitas = rodar_nfse(pasta, arq=arq)
    ok(cod == 0 and sis.listas == 1 and len(sis.pacotes) == 1, f'pediu a lista e mandou um pacote (saiu {cod}, {len(sis.pacotes)} pacote(s))')
    val = sis.validacoes[0] if sis.validacoes else {'v': {'ok': False}, 'g': {}}
    ok(val['v']['ok'] and not val['v'].get('recusadas') and not val['g'].get('recusadas'),
       'o pacote passa pelo validarPacoteNfse e pelo tomadasDasEmpresas sem nenhuma recusa')
    b = {x['cliente_id']: x for x in sis.blocos()}
    a = b.get(CLI['A']) or {'notas': [], 'eventos': [], 'cobertura': {}}
    ok(sorted(n['chave'] for n in a['notas']) == sorted([t1, t2]) and a['eventos'] == [{'chave': t2, 'tipo': '101101'}],
       'da empresa A: as duas tomadas da janela e o cancelamento da t2 (o indeferido da t1 e o da prestada não vão)')
    n1 = next((n for n in a['notas'] if n['chave'] == t1), {'doc': {}, 'itens': []})
    d = n1['doc']
    ok(d.get('data_competencia') == '2026-10-01' and d.get('iss_retido') == 50 and d.get('iss_retido_por') == 2
       and d.get('ret_irrf') == 15 and d.get('ret_pcc') == 46.5 and d.get('ret_pcc_tipo') == 3 and d.get('ret_total') == 111.5
       and d.get('ret_inss') is None and d.get('dest_doc') == EMP['A'] and d.get('emit_doc') == PREST and d.get('modelo') == 'nfse'
       and len(n1['itens']) == 1 and n1['itens'][0].get('codigo') == '010101',
       'a nota com a competência e as retenções (o ausente, nulo) e o item do serviço, como a importação grava')
    ok(a['cobertura'] == {'situacao': 'ok', 'via': 'procurador'}
       and (b.get(CLI['B']) or {}).get('cobertura') == {'situacao': 'ok', 'via': 'escritorio'}
       and (b.get(CLI['C']) or {}).get('cobertura', {}).get('situacao') == 'sem_procuracao'
       and (b.get(CLI['D']) or {}).get('cobertura', {}).get('situacao') == 'erro'
       and '12345678' not in json.dumps((b.get(CLI['D']) or {}).get('cobertura')),
       'a cobertura: A pelo procurador, B pelo escritório (o outro recusou), C sem a procuração, D com erro (sem os números)')
    ok(len((b.get(CLI['E']) or {}).get('notas', [])) == 55, 'as 55 tomadas da empresa E, em dois lotes')
    por = {}
    for doc, nsu, via in feitas:
        por.setdefault(doc, []).append((nsu, via))
    ok(por.get(EMP['A']) == [(0, 'procurador')] and por.get(EMP['B']) == [(0, 'procurador'), (0, 'escritorio')]
       and por.get(EMP['C']) == [(0, 'escritorio'), (0, 'procurador')] and len(por.get(EMP['D'], [])) == 2
       and por.get(EMP['E']) == [(0, 'escritorio'), (50, 'escritorio')],
       f'as chamadas: o certificado da procuração primeiro e, recusado, o outro; o lote seguinte do NSU onde parou ({por})')
    est = estado(pasta) or {'empresas': {}}
    ea = est['empresas'].get(EMP['A'], {})
    ok(ea.get('nsu') == 10 and ea.get('via') == 'procurador' and ea.get('fim') and ea.get('tomadas') == {t1: '2026-10', t2: '2026-09'}
       and est['empresas'].get(EMP['E'], {}).get('nsu') == 55 and est['empresas'].get(EMP['C'], {}).get('fim')
       and 'nsu' not in est['empresas'].get(EMP['C'], {}),
       'o estado: o NSU, o certificado, o fim da leitura e as tomadas mandadas (com o mês); a sem procuração, só o fim')
    log = logs(pasta)
    ok('5 empresa(s) consultada(s): 2 pela procuração do escritório, 1 pela do procurador, 1 sem a procuração da NFS-e, 1 com erro' in log
       and '58 tomada(s) mandada(s) (1 com retenção, 1 emitida(s) depois do mês da competência), 1 cancelamento(s)' in log
       and '1 tomada(s) de competência antes da janela' in log and '1 prestada(s) (não vão)' in log
       and '1 nota(s) em que a empresa não é a tomadora' in log and '1 ilegível(is)' in log and '1 repetida(s)' in log
       and '2 outro(s) evento(s)' in log, 'o log conta o que foi e o que ficou de fora, por motivo')
    ok('o sistema recebeu 58 nota(s): 58 nova(s) na base' in log, 'e o que o sistema respondeu')
    return pasta, arq, t1, t2


def caso_de_novo(sis, pasta, arq, t1, t2):
    titulo('2. de novo, logo depois: ninguém é perguntado (a regra da 1 hora)')
    sis.zerar(empresas=[('A', 'procurador'), ('B', 'procurador'), ('C', None), ('D', 'escritorio'), ('E', None)])
    cod, out, feitas = rodar_nfse(pasta, arq=arq)
    ok(cod == 0 and not feitas and not sis.pacotes and 'lida(s) até o fim há menos de 1 hora' in logs(pasta),
       f'nenhuma chamada ao ADN e nenhum pacote (saiu {cod}, {len(feitas)} chamada(s))')

    titulo('3. uma hora depois: do NSU onde parou, e o cancelamento de uma tomada mandada antes')
    dados = json.loads(arq.read_text(encoding='utf-8'))
    dados['empresas'][EMP['A']]['docs'].append({'nsu': 11, 'xml': evento_doc(t1, '105104'), 'tipo': 'EVENTO'})
    arq.write_text(json.dumps(dados), encoding='utf-8')
    envelhecer(pasta)
    sis.zerar(empresas=[('A', 'procurador'), ('B', 'procurador'), ('C', None), ('D', 'escritorio'), ('E', None)])
    cod, out, feitas = rodar_nfse(pasta, arq=arq)
    a = next((x for x in sis.blocos() if x['cliente_id'] == CLI['A']), {'notas': None, 'eventos': None})
    ok(cod == 0 and a['notas'] == [] and a['eventos'] == [{'chave': t1, 'tipo': '105104'}],
       'vai o cancelamento deferido da t1 (mandada na rodada de antes), sem nota nenhuma')
    ok([f for f in feitas if f[0] == EMP['A']] == [[EMP['A'], 10, 'procurador']]
       and [f for f in feitas if f[0] == EMP['E']] == [[EMP['E'], 55, 'escritorio']],
       'perguntou do NSU onde parou, pelo certificado que funcionou')
    ok(len(sis.blocos()) == 5 and all(x['cobertura'] for x in sis.blocos()), 'a cobertura de todas vai de novo (a hora da leitura)')


def caso_tudo_e_sem_enviar(sis):
    titulo('4. --tudo lê desde o começo; --sem-enviar não manda nem grava o estado')
    pasta = pasta_nova()
    config_ini(pasta, sis)
    t = chave(30)
    arq = cenario(pasta, {'A': {'docs': [(1, nfse_doc(t, EMP['A']), 'NFSE')]}})
    sis.zerar(empresas=[('A', None)])
    cod, out, feitas = rodar_nfse(pasta, '--sem-enviar', arq=arq)
    ok(cod == 0 and not sis.pacotes and estado(pasta) is None and sis.listas == 1 and len(feitas) == 1
       and '1 tomada(s) iriam' in logs(pasta), '--sem-enviar: pergunta e conta, não manda nem grava o estado')
    cod, out, feitas = rodar_nfse(pasta, arq=arq)
    ok(cod == 0 and len(sis.blocos()) == 1 and (estado(pasta) or {}).get('empresas', {}).get(EMP['A'], {}).get('nsu') == 1,
       'mandando: a nota vai e o NSU anda')
    sis.zerar(empresas=[('A', None)])
    cod, out, feitas = rodar_nfse(pasta, '--tudo', arq=arq)
    ok(cod == 0 and feitas == [[EMP['A'], 0, 'escritorio']] and [n['chave'] for b in sis.blocos() for n in b['notas']] == [t],
       '--tudo: pergunta do NSU 0 (sem esperar a hora) e manda de novo')


def caso_respostas(sis):
    titulo('5. o sistema fora, o pacote recusado, o ADN fora')
    pasta = pasta_nova()
    config_ini(pasta, sis)
    arq = cenario(pasta, {'A': {'docs': [(1, nfse_doc(chave(40), EMP['A']), 'NFSE')]}})
    sis.zerar(empresas=[('A', None)], respostas=[(503, 'fora'), (503, 'fora'), (503, 'fora'), (503, 'fora')])
    cod, out, feitas = rodar_nfse(pasta, arq=arq)
    ok(cod == 1 and (estado(pasta) or {}).get('empresas', {}).get(EMP['A'], {}).get('nsu') is None,
       f'o sistema fora: sai com 1 e o NSU não anda (a nota vai de novo na próxima) (saiu {cod})')
    sis.zerar(empresas=[('A', None)], respostas=[(422, 'Pacote das NFS-e tomadas recusado: teste (x).')])
    cod, out, feitas = rodar_nfse(pasta, arq=arq)
    ok(cod == 2 and 'não repito' in logs(pasta), f'o pacote recusado: sai com 2 e não repete (saiu {cod})')
    pasta2 = pasta_nova()
    config_ini(pasta2, sis)
    arq2 = cenario(pasta2, {'A': {'fora': True}, 'B': {'fora': True}, 'C': {'fora': True},
                            'D': {'docs': [(1, nfse_doc(chave(41), EMP['D']), 'NFSE')]}})
    sis.zerar(empresas=[('A', None), ('B', None), ('C', None), ('D', None)])
    cod, out, feitas = rodar_nfse(pasta2, arq=arq2)
    ok(cod == 1 and not [f for f in feitas if f[0] == EMP['D']] and not sis.pacotes
       and 'o ADN não respondeu em 3 empresas seguidas' in logs(pasta2),
       f'o ADN fora em 3 empresas seguidas: para de perguntar e sai com 1 (saiu {cod})')
    emps = ((estado(pasta2) or {}).get('empresas') or {})
    marcadas = [k for k in 'ABCD' if (emps.get(EMP[k]) or {}).get('fora')]
    ok(marcadas == ['A', 'B', 'C'], f'as 3 sem resposta ficam marcadas no estado, a que não foi perguntada não ({marcadas})')
    # a rodada seguinte: as 3 vão pro fim da fila, e a empresa D, que ficou sem perguntar, é lida antes delas
    sis.zerar(empresas=[('A', None), ('B', None), ('C', None), ('D', None)])
    cod, out, feitas = rodar_nfse(pasta2, arq=arq2)
    d = next((x for x in sis.blocos() if x['cliente_id'] == CLI['D']), {'notas': []})
    emps = ((estado(pasta2) or {}).get('empresas') or {})
    ok(cod == 1 and feitas and feitas[0][0] == EMP['D'] and len(d['notas']) == 1
       and not (emps.get(EMP['D']) or {}).get('fora') and (emps.get(EMP['D']) or {}).get('nsu') == 1
       and all((emps.get(EMP[k]) or {}).get('fora') for k in 'ABC'),
       f'a rodada seguinte começa pela que ficou sem perguntar e manda a nota dela; as 3 seguem no fim (saiu {cod}, '
       f'{len(feitas)} chamada(s), a primeira: {feitas[0][0][-4:] if feitas else "-"})')
    # o porquê do "fora" no log, sem dado de empresa: o HTTP do ADN, ou o tipo do erro da conexão
    from ponte import nfse
    class _Adn:
        ultimo_status, ultimo_erro = 0, 'TimeoutError'
    a = _Adn()
    p1 = nfse.porque_fora(a)
    a.ultimo_status, a.ultimo_erro = 502, None
    p2 = nfse.porque_fora(a)
    a.ultimo_status = 0
    p3 = nfse.porque_fora(a)
    ok((p1, p2, p3, nfse.porque_fora(object())) == ('sem resposta: TimeoutError', 'HTTP 502', 'sem resposta: a conexão caiu', ''),
       f'o porquê do "fora": {p1!r}, {p2!r}, {p3!r}')


def caso_pacotes(sis):
    titulo('6. os pacotes: até 300 notas, a empresa nunca duas vezes no mesmo, o NSU só depois da última parte')
    pasta = pasta_nova()
    config_ini(pasta, sis)
    docs = [(n, nfse_doc(chave(1000 + n), EMP['F'], comp='2026-11-01'), 'NFSE') for n in range(1, 651)]
    arq = cenario(pasta, {'F': {'docs': docs}, 'G': {'docs': [(1, nfse_doc(chave(2000), EMP['G']), 'NFSE')]}})
    sis.zerar(empresas=[('F', None), ('G', None)])
    cod, out, feitas = rodar_nfse(pasta, arq=arq)
    tam = [sum(len(e['notas']) for e in p['empresas']) for p in sis.pacotes]
    ids = [[e['cliente_id'] for e in p['empresas']] for p in sis.pacotes]
    ok(cod == 0 and tam in ([300, 300, 50, 1], [300, 300, 51]), f'as notas em pacotes de até 300 ({tam})')
    ok(all(len(x) == len(set(x)) for x in ids) and sum(1 for p in sis.pacotes for e in p['empresas'] if e['cobertura']) == 2,
       'a empresa nunca duas vezes no mesmo pacote; a cobertura uma vez por empresa')
    ok(all(v['v']['ok'] and not v['v']['recusadas'] and not v['g']['recusadas'] for v in sis.validacoes),
       'todos os pacotes passam no validarPacoteNfse')
    est = (estado(pasta) or {}).get('empresas', {})
    ok(est.get(EMP['F'], {}).get('nsu') == 650 and est.get(EMP['G'], {}).get('nsu') == 1,
       'mandou tudo: o NSU das duas empresas anda até o fim')
    # a segunda parte da empresa F não chega (o sistema fora): o NSU dela fica onde estava, e a nota vai de novo
    pasta2 = pasta_nova()
    config_ini(pasta2, sis)
    arq2 = cenario(pasta2, {'F': {'docs': docs}})
    sis.zerar(empresas=[('F', None)], respostas=[None] + [(503, 'fora')] * 8)   # o 1º passa, o resto, fora
    cod, out, feitas = rodar_nfse(pasta2, arq=arq2)
    ok(cod == 1 and (estado(pasta2) or {}).get('empresas', {}).get(EMP['F'], {}).get('nsu') is None,
       f'a primeira parte foi e a segunda não: o NSU não anda (saiu {cod})')
    sis.zerar(empresas=[('F', None)])
    cod, out, feitas = rodar_nfse(pasta2, arq=arq2)
    ok(cod == 0 and feitas and feitas[0][1] == 0 and sum(len(e['notas']) for e in sis.blocos()) == 650
       and (estado(pasta2) or {}).get('empresas', {}).get(EMP['F'], {}).get('nsu') == 650,
       'na rodada seguinte, lê de novo do começo e manda as 650 (o banco não grava em dobro)')


def caso_rodar(sis):
    titulo('7. o `ponte rodar` roda a etapa no fim, no mesmo modo')
    pasta = pasta_nova()
    config_ini(pasta, sis)
    arq = cenario(pasta, {'A': {'docs': [(1, nfse_doc(chave(50), EMP['A']), 'NFSE')]}})
    sis.zerar(empresas=[('A', None)])
    cod, out, feitas = ponte(pasta, 'rodar', '--falso', '--sem-enviar', arq=arq)
    ok(cod == 0 and 'nfse: rodada' in out and 'nfse: sem enviar' in out and not sis.pacotes and len(feitas) == 1,
       '--falso --sem-enviar: a etapa pede a lista, pergunta ao ADN de mentira e não manda')
    quebrado = pasta / 'quebrado.json'
    quebrado.write_text('{isto não é json', encoding='utf-8')
    cod, out, _ = ponte(pasta, 'rodar', '--falso', '--sem-enviar', arq=quebrado)
    ok(cod == 0 and 'nfse:' in out and 'Traceback' not in out, 'um erro na etapa vai pro log e não muda o código de saída da rodada')
    pasta2 = pasta_nova()
    cod, out, _ = ponte(pasta2, 'rodar', '--falso', '--sem-enviar', arq=arq)
    ok(cod == 0 and 'a etapa das NFS-e tomadas não roda' in out, 'sem o [sistema] no config.ini: a etapa diz que não roda')


def caso_segredos():
    titulo('8. nada de CNPJ, chave, nome ou valor no log e na tela')
    tudo = '\n'.join(logs(p) for p in PASTAS) + '\n'.join(SAIDAS)
    vazou = [s for s in SEGREDOS | {CHAVE_PONTE, '<NFSe', '<infNFSe'} if s in tudo]
    ok(not vazou, f'nenhuma chave, CNPJ, nome, valor ou segredo no log e na tela ({len(vazou)} achado(s))')
    estados = [json.loads((p / 'nfse' / 'estado.json').read_text(encoding='utf-8')) for p in PASTAS
               if (p / 'nfse' / 'estado.json').exists()]
    campos = {k for e in estados for v in e['empresas'].values() for k in v}
    ok(estados and campos <= {'nsu', 'via', 'fim', 'tomadas', 'fora'} and not any(n in json.dumps(estados) for n in NOMES + VALORES),
       'o estado: só o NSU, o certificado, o fim, as chaves das tomadas e a hora do último "fora", sem nome nem valor')


def caso_leitor():
    titulo('+ o leitor: a competência, as retenções e os eventos, como o importador')
    t = chave(60)
    r = nfse_xml.ler(nfse_doc(t, EMP['A'], tp_iss='3', iss='20.00', tp_pcc='0'))
    d = r['notas'][0]['doc']
    ok(r['tipo'] == 'nfse' and d['iss_retido_por'] == 3 and d['iss_retido'] == 20 and d['ret_pcc_tipo'] == 0
       and d['ret_irrf'] is None and d['ret_total'] is None and d['emit_crt'] == 1 and d['dest_uf'] == 'RS',
       'o ISS retido pelo intermediário, o tipo da retenção federal (0, nenhuma), o ausente nulo, o prestador do Simples')
    r = nfse_xml.ler(nfse_doc(t, EMP['A'], tp_iss='1', iss='20.00'))
    ok(r['notas'][0]['doc']['iss_retido'] == 0 and r['notas'][0]['doc']['iss_retido_por'] == 1, 'o ISS não retido: zero')
    r = nfse_xml.ler(nfse_doc(t, EMP['A'], tp_iss='9'))
    ok(r['notas'][0]['doc']['iss_retido_por'] is None and r['notas'][0]['doc']['iss_retido'] is None, 'o código fora da lista: nulo')
    e = nfse_xml.ler(evento_doc(t, '305101'))
    ok(e == {'tipo': 'evento', 'chave': t, 'evento': '305101', 'cancela': True, 'homologado': True}, 'o cancelamento de ofício cancela')
    e = nfse_xml.ler(evento_doc(t, '105105'))
    ok(e['cancela'] is False, 'o cancelamento indeferido por análise fiscal não cancela')
    for ruim in ('<x', '<!DOCTYPE x [<!ENTITY a "b">]><x/>', '<nfeProc><NFe><infNFe Id="NFe1"/></NFe></nfeProc>'):
        try:
            nfse_xml.ler(ruim)
            ok(False, 'ilegível passou')
        except nfse_xml.Ilegivel:
            pass
    ok(True, 'o que não é NFS-e Nacional (a NF-e, o DOCTYPE, o XML quebrado) é ilegível')
    ok(nfse.ordem_das_vias('procurador', ['escritorio', 'procurador']) == ['procurador', 'escritorio']
       and nfse.ordem_das_vias(None, ['escritorio', 'procurador']) == ['escritorio', 'procurador']
       and nfse.ordem_das_vias('procurador', ['escritorio']) == ['escritorio'], 'a ordem dos certificados')


def main():
    global VALIDADOR
    tmp = pasta_nova()
    VALIDADOR = tmp / 'validar.mjs'
    VALIDADOR.write_text(
        f"import {{ validarPacoteNfse, tomadasDasEmpresas }} from '{NFSE_JS.resolve().as_uri()}';\n"
        "let s = ''; process.stdin.setEncoding('utf8'); process.stdin.on('data', d => s += d);\n"
        "process.stdin.on('end', () => { const x = JSON.parse(s); const v = validarPacoteNfse(x.p, process.argv[2]);\n"
        "  const g = v.ok ? tomadasDasEmpresas(v.pacote, x.lista) : { empresas: [], recusadas: [] };\n"
        "  process.stdout.write(JSON.stringify({ v, g })); });\n",
        encoding='utf-8')
    sis = Sistema()
    try:
        caso_leitor()
        r = caso_primeira(sis)
        caso_de_novo(sis, *r)
        caso_tudo_e_sem_enviar(sis)
        caso_respostas(sis)
        caso_pacotes(sis)
        caso_rodar(sis)
        caso_segredos()
    finally:
        sis.fechar()
        for p in PASTAS:
            shutil.rmtree(p, ignore_errors=True)
    print(f'\n{falhas} FALHA(S)' if falhas else '\nTudo certo.')
    sys.exit(1 if falhas else 0)


if __name__ == '__main__':
    main()
