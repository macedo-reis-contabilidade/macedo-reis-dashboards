"""Teste da conferência do catálogo da Domínio com a escrita (ponte/catalogo.py, 28/12/2026) — sem a Domínio, sem o sistema e
sem internet. Precisa do Python 3.11+ e do node (o validarPacoteCatalogo de verdade, de supabase/functions/ponte/catalogo.js).

    python tests/ponte-catalogo.test.py

A Domínio de mentira (FonteCatalogoFalsa) lê o cenário de cada caso de um JSON (PONTE_CATALOGO_FALSO), e um sistema de
mentira responde como a função `ponte` (a lista das empresas e dos meses, e o pacote conferido pelo validarPacoteCatalogo, no
node), numa thread, porta 0. Cada caso usa uma pasta temporária em PONTE_PASTA. Empresas, chaves e XML inventados (os CNPJs
são os dos exemplos da Receita).

  1. a rodada: a nota que ficou de fora, uma aqui e outra ali; só a chave, a emissão e se é venda; o que não é nota da empresa
     (a entrada, a de outro CNPJ, a cancelada, a com o dígito errado) não conta; o pacote passa sem nenhuma recusa
  2. o mês que ainda não foi importado (ou entrou em resumo) vai só com a conta, nunca nota a nota; o punhado de um modelo num
     mês em que o resto entrou é de fora; depois do prazo da apuração, a régua do "já importado" baixa
  3. a segunda procura, pela chave: a lançada com outra data, a cancelada noutro mês
  4. o XML: a não autorizada sai da conta, a remessa vai dita, a sem XML fica "não sei"
  5. a matriz e a filial: a escrita no código de uma vale pra outra, e cada uma com as notas do CNPJ dela
  6. --sem-enviar, a lista vazia, as respostas (401, 5xx, 422), a empresa cuja leitura dá erro e a recusa sem números
  7. o `ponte rodar` roda a etapa no fim, no mesmo modo, e um erro nela não muda a rodada dos totais
  8. nada de chave, CNPJ ou nome no log nem na tela
  +  as quatro consultas prontas, a conexão que cai (abre de novo e a consulta vai mais uma vez) e as contas puras
Termina com código 1 se alguma checagem falhar.
"""
import copy
import datetime
import hashlib
import http.server
import json
import os
import pathlib
import re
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
    print('O teste da conferência do catálogo precisa do node (o validarPacoteCatalogo da função, em JavaScript).')
    sys.exit(1)
CATALOGO_JS = RAIZ / 'supabase' / 'functions' / 'ponte' / 'catalogo.js'

from ponte import catalogo as cat  # noqa: E402
from ponte.entradas import dv_da_chave  # noqa: E402

CHAVE_PONTE = 'SEGREDO-DA-PONTE-DO-CATALOGO'
IMPRESSAO = hashlib.sha256(CHAVE_PONTE.encode('utf-8')).hexdigest()
HOJE = '2026-12-28'
PADARIA, FILIAL = '11222333000181', '11222333000262'      # o CNPJ dos exemplos, e a filial dele
MERCADO = '12ABC34501DE35'                                # o exemplo do CNPJ com letras
CPF = '52998224725'                                       # um CPF de exemplo
NOME = 'PADARIA DO TESTE LTDA'

PASTAS, SEGREDOS, SAIDAS = [], {PADARIA, FILIAL, MERCADO, CPF, CHAVE_PONTE, NOME}, []
falhas = 0


def ok(cond, msg):
    global falhas
    print(('  ✓ ' if cond else '  ✗ ') + msg)
    if not cond:
        falhas += 1


def titulo(t):
    print(f'\n{t}')


def pasta_nova():
    p = pathlib.Path(tempfile.mkdtemp(prefix='ponte-catalogo-teste-'))
    PASTAS.append(p)
    return p


def chave(numero, cnpj=PADARIA, aamm='2611', modelo='65'):
    base = f'43{aamm}{cnpj}{modelo}001{numero:09d}112345678'
    ch = base + str(dv_da_chave(base))
    SEGREDOS.add(ch)
    return ch


def nota_xml(ch, cstat='100', cfop='5102', tp='1'):
    """Um nfeProc curto, só com o que a leitura usa."""
    prot = f'<protNFe versao="4.00"><infProt><chNFe>{ch}</chNFe><cStat>{cstat}</cStat></infProt></protNFe>' if cstat else ''
    return ('<?xml version="1.0" encoding="UTF-8"?><nfeProc xmlns="http://www.portalfiscal.inf.br/nfe" versao="4.00">'
            f'<NFe><infNFe Id="NFe{ch}" versao="4.00"><ide><mod>{ch[20:22]}</mod><serie>1</serie><nNF>{int(ch[25:34])}</nNF>'
            f'<dhEmi>2026-11-10T10:00:00-03:00</dhEmi><tpNF>{tp}</tpNF><finNFe>1</finNFe></ide>'
            f'<emit><CNPJ>{ch[6:20]}</CNPJ><xNome>{NOME}</xNome><enderEmit><UF>RS</UF></enderEmit><CRT>1</CRT></emit>'
            f'<det nItem="1"><prod><cProd>1</cProd><xProd>PRODUTO DO TESTE</xProd><NCM>19059090</NCM><CFOP>{cfop}</CFOP>'
            '<uCom>UN</uCom><qCom>1</qCom><vUnCom>10.00</vUnCom><vProd>10.00</vProd></prod></det>'
            f'<total><ICMSTot><vNF>10.00</vNF></ICMSTot></total></infNFe></NFe>{prot}</nfeProc>')


# ---------------------------------------------------------------- o node: o validarPacoteCatalogo de verdade

VALIDADOR = None


def validar_no_node(p):
    r = subprocess.run([NODE, str(VALIDADOR), HOJE], input=json.dumps(p, ensure_ascii=False), capture_output=True,
                       encoding='utf-8', errors='replace', timeout=120)
    if r.returncode != 0:
        raise RuntimeError('o validarPacoteCatalogo (node) quebrou: ' + (r.stderr or '')[-500:])
    return json.loads(r.stdout)


# ---------------------------------------------------------------- o sistema de mentira

class Sistema:
    def __init__(self):
        self.trava = threading.Lock()
        self.todas = []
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
                with dono.trava:
                    recusar_chave = dono.recusar_chave
                if recusar_chave or hashlib.sha256((cab.get('x-chave') or '').encode('utf-8')).hexdigest() != IMPRESSAO:
                    return self._enviar(401, {'erro': 'Chave da ponte recusada.'})
                if not isinstance(corpo, dict) or corpo.get('tipo') != 'catalogo':
                    return self._enviar(422, {'erro': 'Nada pra fazer com este pacote.'})
                if corpo.get('pedir') == 'empresas':
                    with dono.trava:
                        dono.listas += 1
                        return self._enviar(200, {'empresas': copy.deepcopy(dono.empresas)})
                with dono.trava:
                    dono.pacotes.append(corpo)
                    fila = dono.respostas.pop(0) if dono.respostas else None
                if fila is not None:
                    return self._enviar(fila[0], {'erro': fila[1]})
                v = validar_no_node(corpo)
                with dono.trava:
                    dono.todas.append(v)
                if not v['ok']:
                    return self._enviar(422, {'erro': f"Pacote da conferência do catálogo recusado: {v['erro']} ({v['campo']})."})
                meses = [m for e in v['pacote']['empresas'] for m in e['meses']]
                fora = sum(len(m['fora']) for m in meses)
                recusadas = list(v['recusadas'])
                with dono.trava:
                    for ch in dono.recusar:
                        recusadas.append({'codigo': 901, 'campo': f'empresas[0] 2026-11 {ch}', 'erro': f'recusada pelo teste ({ch[6:20]})'})
                return self._enviar(200, {'ok': True, 'gravado': True, 'empresas': len(v['pacote']['empresas']), 'meses': len(meses),
                                          'fora': fora, 'novas': fora, 'sairam': 0, 'recusadas': recusadas, 'total_recusadas': len(recusadas)})

        self.srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), H)
        threading.Thread(target=self.srv.serve_forever, daemon=True).start()
        self.url = f'http://127.0.0.1:{self.srv.server_address[1]}/functions/v1/ponte'

    def zerar(self, lista=(), respostas=(), recusar=(), recusar_chave=False):
        with self.trava:
            self.empresas = [{'codigo': c, 'meses': list(m)} for c, m in lista]
            self.respostas = list(respostas)
            self.recusar = list(recusar)
            self.recusar_chave = recusar_chave
            self.pacotes, self.listas = [], 0

    def meses(self):
        """{(código, mês): o que foi mandado}"""
        with self.trava:
            return {(e['codigo'], m['competencia']): m for p in self.pacotes for e in p['empresas'] for m in e['meses']}

    def fechar(self):
        self.srv.shutdown()


# ---------------------------------------------------------------- o cenário e a ponte

class Cenario:
    def __init__(self, empresas):
        self.d = {'empresas': {str(c): x for c, x in empresas.items()}, 'catalogo': {}, 'escrita': {}, 'xml': {}, 'erro': []}

    def nota(self, codigo, ch, dia='2026-11-10', na_escrita=True, escrita_em=None, no_codigo=None, tipo=2, cancelada=0, xml=True):
        self.d['catalogo'].setdefault(str(codigo), []).append({'chave': ch, 'tipo': tipo, 'cancelada': cancelada, 'emissao': dia})
        if na_escrita:
            self.d['escrita'].setdefault(str(no_codigo or codigo), []).append({'chave': ch, 'emissao': escrita_em or dia})
        if xml:
            self.d['xml'][ch] = xml if isinstance(xml, str) else nota_xml(ch)
        return ch

    def varias(self, codigo, de, ate, **k):
        chave_de = {x: k.pop(x) for x in ('cnpj', 'aamm', 'modelo') if x in k}
        return [self.nota(codigo, chave(n, **chave_de), **k) for n in range(de, ate + 1)]

    def gravar(self, pasta):
        arq = pasta / 'cenario.json'
        arq.write_text(json.dumps(self.d, ensure_ascii=False), encoding='utf-8')
        return arq


def config_ini(pasta, sis):
    (pasta / 'config.ini').write_text(f'[sistema]\nurl = {sis.url}\nchave_publica = publica\nchave_ponte = {CHAVE_PONTE}\n', encoding='utf-8')


def ponte(pasta, *args, arq=None, hoje=HOJE):
    env = dict(os.environ, PONTE_PASTA=str(pasta), PONTE_ESPERAS='0.05,0.05,0.05', PONTE_TIMEOUT='5', PONTE_HOJE=hoje,
               PONTE_IP_URL='http://127.0.0.1:9/sem-ip', PYTHONIOENCODING='utf-8', PYTHONDONTWRITEBYTECODE='1')
    if arq:
        env['PONTE_CATALOGO_FALSO'] = str(arq)
    r = subprocess.run([sys.executable, '-m', 'ponte', *args], cwd=str(RAIZ), env=env, capture_output=True,
                       encoding='utf-8', errors='replace', timeout=300, stdin=subprocess.DEVNULL)
    saida = (r.stdout or '') + (r.stderr or '')
    SAIDAS.append(saida)
    return r.returncode, saida


def catalogo(pasta, *args, **k):
    return ponte(pasta, 'catalogo', 'rodar', '--falso', *args, **k)


def logs(pasta):
    p = pasta / 'logs'
    return '\n'.join(a.read_text(encoding='utf-8') for a in sorted(p.glob('*.log'))) if p.is_dir() else ''


def rodar(sis, c, lista, *args, **k):
    pasta = pasta_nova()
    config_ini(pasta, sis)
    sis.zerar(lista=lista)
    cod, out = catalogo(pasta, *args, arq=c.gravar(pasta), **k)
    return cod, out, pasta


# ---------------------------------------------------------------- os casos

def caso_rodada(sis):
    titulo('1. a rodada: a nota que ficou de fora, uma aqui e outra ali')
    c = Cenario({901: PADARIA, 902: MERCADO, 903: '11222333444'})
    c.varias(901, 1, 100)
    fora = [c.nota(901, chave(201), '2026-11-03', na_escrita=False), c.nota(901, chave(202), '2026-11-30', na_escrita=False)]
    c.nota(901, chave(301), na_escrita=False, cancelada=1)                                    # cancelada pela marca
    c.nota(901, chave(302), na_escrita=False)                                                 # e pelo evento do mês
    c.nota(901, chave(302), dia='2026-11-11', tipo=3, na_escrita=False)
    c.nota(901, chave(303, cnpj=MERCADO), na_escrita=False)                                   # de outro emitente
    c.nota(901, chave(304, modelo='57'), na_escrita=False)                                    # não é NF-e nem NFC-e
    ruim = chave(305)
    c.nota(901, ruim[:43] + str((int(ruim[43]) + 1) % 10), na_escrita=False)                  # o dígito verificador errado
    c.varias(902, 1, 20, cnpj=MERCADO, modelo='55')
    cod, out, pasta = rodar(sis, c, [(901, ['2026-11', '2026-10']), (902, ['2026-11']), (903, ['2026-11']), (904, ['2026-11'])])
    m = sis.meses()
    ok(cod == 0 and sis.listas == 1 and len(sis.pacotes) == 1, f'pediu a lista e mandou um pacote (saiu {cod}, {len(sis.pacotes)})')
    nov = m.get((901, '2026-11')) or {}
    ok(nov.get('notas') == 102 and nov.get('lancadas') == 100 and nov.get('a_importar') == 0 and [n['chave'] for n in nov.get('fora', [])] == fora,
       f'novembro da 901: 102 notas dela, 100 na escrita e as 2 de fora, pela emissão ({ {k: v for k, v in nov.items() if k != "fora"} })')
    ok(all(set(n) == {'chave', 'emissao', 'venda'} and n['venda'] is True for n in nov.get('fora', [])) and nov['fora'][0]['emissao'] == '2026-11-03',
       'só a chave, a emissão e se é venda, que veio do XML')
    ok(m.get((901, '2026-10')) == {'competencia': '2026-10', 'notas': 0, 'lancadas': 0, 'a_importar': 0, 'fora': []}, 'o mês sem nenhuma nota vai com zero')
    ok((m.get((902, '2026-11')) or {}).get('lancadas') == 20 and (902, '2026-11') in m, 'a empresa do CNPJ com letras também')
    ok(not any(k[0] in (903, 904) for k in m) and 'catalogo 903: sem o CNPJ no Domínio' in logs(pasta) and 'catalogo 904: sem o CNPJ no Domínio' in logs(pasta),
       'a empresa sem CNPJ no Domínio (ou o código que não existe) fica de fora, dita no log')
    ok('catalogo 901: 2026-11: 102 nota(s), 100 na escrita, 2 DE FORA' in logs(pasta) and 'e 2 de fora (2 de venda)' in logs(pasta)
       and '3 mês(es) de 2 empresa(s) gravado(s); de fora da escrita, 2 nota(s), 2 nova(s)' in logs(pasta), 'o log: só o código e os números')
    p = sis.pacotes[0]
    ok(p['versao'] == 1 and set(p['rodada']) == {'id', 'inicio', 'maquina', 'ponte'} and p['rodada']['ponte'] == cat.VERSAO, 'a rodada do pacote')


def caso_importacao(sis):
    titulo('2. o mês que ainda não foi importado não é problema')
    c = Cenario({901: PADARIA, 902: MERCADO})
    c.varias(901, 1, 40, na_escrita=False)                                   # nada importado
    c.varias(901, 1001, 1070, dia='2026-10-10', aamm='2610')                 # 70 de 100: metade da importação
    c.varias(901, 1071, 1100, dia='2026-10-10', aamm='2610', na_escrita=False)
    c.varias(902, 1, 200, cnpj=MERCADO)                                      # os cupons entraram; 2 NF-e, não
    c.varias(902, 1, 2, cnpj=MERCADO, modelo='55', na_escrita=False)
    cod, out, pasta = rodar(sis, c, [(901, ['2026-11', '2026-10']), (902, ['2026-11'])], hoje='2026-12-10')
    m = sis.meses()
    ok(cod == 0 and m[901, '2026-11']['a_importar'] == 40 and m[901, '2026-11']['fora'] == [], 'nada importado: 40 a importar, nenhuma na lista')
    ok(len(m[902, '2026-11']['fora']) == 2 and m[902, '2026-11']['a_importar'] == 0,
       'o punhado de um modelo que ficou de fora, num mês em que o resto entrou, vai pra lista')
    ok(m[901, '2026-10']['a_importar'] == 0 and len(m[901, '2026-10']['fora']) == 30,
       'outubro, em 10/12, já passou do prazo da apuração: as 30 que faltam são de fora')
    cod, out, pasta = rodar(sis, c, [(901, ['2026-10'])], hoje='2026-11-10')
    m = sis.meses()
    ok(m[901, '2026-10']['a_importar'] == 30 and m[901, '2026-10']['fora'] == [], 'em 10/11, com 70% na escrita, a importação ainda está no meio: só a conta')
    ok('a importar' in logs(pasta) and 'DE FORA' not in logs(pasta), 'e o log diz')


def caso_procura(sis):
    titulo('3. a segunda procura, pela chave')
    c = Cenario({901: PADARIA})
    c.varias(901, 1, 50)
    c.nota(901, chave(60), '2026-11-30', escrita_em='2026-12-01')            # lançada com a data do dia seguinte
    c.nota(901, chave(61), '2026-11-30', na_escrita=False)                   # cancelada só em dezembro
    c.nota(901, chave(61), dia='2026-12-01', tipo=3, na_escrita=False, xml=False)
    de_fora = c.nota(901, chave(62), '2026-11-15', na_escrita=False)
    cod, out, pasta = rodar(sis, c, [(901, ['2026-11'])])
    m = sis.meses()[901, '2026-11']
    ok(cod == 0 and [n['chave'] for n in m['fora']] == [de_fora] and m['notas'] == 52 and m['lancadas'] == 51,
       f'a lançada com outra data conta como lançada, a cancelada noutro mês não é nota ({m["notas"]}, {m["lancadas"]}, {len(m["fora"])})')


def caso_xml(sis):
    titulo('4. o XML das de fora')
    c = Cenario({901: PADARIA})
    c.varias(901, 1, 50)
    c.nota(901, chave(70), na_escrita=False, xml=nota_xml(chave(70), cstat='110'))              # denegada
    c.nota(901, chave(71), na_escrita=False, xml=nota_xml(chave(71), cfop='5915'))              # remessa pra conserto
    c.nota(901, chave(72), na_escrita=False, xml=False)                                         # sem o XML
    c.nota(901, chave(73), na_escrita=False, xml=nota_xml(chave(1)))                            # o XML de outra nota
    c.nota(901, chave(74), na_escrita=False, xml='isto não é XML')
    c.nota(901, chave(75), na_escrita=False, xml=nota_xml(chave(75), cstat=None))               # sem o protocolo
    cod, out, pasta = rodar(sis, c, [(901, ['2026-11'])])
    m = sis.meses()[901, '2026-11']
    vendas = {n['chave']: n['venda'] for n in m['fora']}
    ok(cod == 0 and m['notas'] == 55 and m['lancadas'] == 50 and chave(70) not in vendas, 'a que não foi autorizada não é nota: sai da conta e da lista')
    ok(vendas == {chave(71): False, chave(72): None, chave(73): None, chave(74): None, chave(75): None},
       'a remessa vai dita (não é venda); sem o XML, com o de outra nota, ilegível ou sem o protocolo, "não sei"')


def caso_filial(sis):
    titulo('5. a matriz e a filial')
    c = Cenario({901: PADARIA, 905: FILIAL, 906: PADARIA})
    c.varias(901, 1, 30, no_codigo=905)                                      # a escrita da matriz está no código da filial
    c.varias(905, 1, 30, cnpj=FILIAL)
    f = c.nota(905, chave(40, cnpj=FILIAL), na_escrita=False)
    n = c.nota(906, chave(41), na_escrita=False)                             # o outro código com o mesmo CNPJ da matriz
    cod, out, pasta = rodar(sis, c, [(901, ['2026-11']), (905, ['2026-11'])])
    m = sis.meses()
    ok(cod == 0 and m[901, '2026-11']['notas'] == 31 and [x['chave'] for x in m[901, '2026-11']['fora']] == [n],
       'a matriz: a escrita no código da filial vale, e a nota do outro código com o CNPJ dela entra na conta')
    ok(m[905, '2026-11']['notas'] == 31 and [x['chave'] for x in m[905, '2026-11']['fora']] == [f] and m[905, '2026-11']['fora'][0]['venda'] is True,
       'a filial: só as notas do CNPJ dela, com o XML do código em que a nota está')


def caso_respostas(sis):
    titulo('6. sem enviar, a lista vazia e as respostas')
    c = Cenario({901: PADARIA, 902: MERCADO})
    c.varias(901, 1, 10)
    c.nota(901, chave(50), na_escrita=False)
    lista = [(901, ['2026-11'])]
    cod, out, pasta = rodar(sis, c, lista, '--sem-enviar')
    ok(cod == 0 and sis.listas == 1 and not sis.pacotes and 'sem enviar' in out and '1 de fora' in out, f'--sem-enviar: lê, conta e não manda (saiu {cod})')
    cod, out, pasta = rodar(sis, c, [])
    ok(cod == 0 and not sis.pacotes and 'nenhuma empresa a conferir' in out, 'a lista vazia: nada a fazer')
    arq = c.gravar(pasta)
    sis.zerar(lista=lista, recusar_chave=True)
    cod, out = catalogo(pasta, arq=arq)
    ok(cod == 2 and 'HTTP 401' in out and not sis.pacotes, f'a chave recusada: 2 (saiu {cod})')
    sis.zerar(lista=lista, respostas=[(503, 'fora')] * 4)
    cod, out = catalogo(pasta, arq=arq)
    ok(cod == 1 and len(sis.pacotes) == 4, f'o sistema fora: as tentativas e 1 (saiu {cod}, {len(sis.pacotes)})')
    sis.zerar(lista=lista, respostas=[(422, 'Pacote da conferência do catálogo recusado: teste (rodada.id).')])
    cod, out = catalogo(pasta, arq=arq)
    ok(cod == 2 and len(sis.pacotes) == 1, f'o pacote recusado: não repete, 2 (saiu {cod})')
    sis.zerar(lista=lista, recusar=[chave(50)])
    cod, out = catalogo(pasta, arq=arq)
    ok(cod == 0 and 'recusada — 901: empresas[0] … …: recusada pelo teste (…)' in logs(pasta), 'a recusa da função no log, sem a chave e sem o CNPJ')
    c.varias(902, 1, 10, cnpj=MERCADO)
    c.d['erro'] = [902]
    cod, out, pasta = rodar(sis, c, lista + [(902, ['2026-11'])])
    ok(cod == 1 and list(sis.meses()) == [(901, '2026-11')] and 'catalogo 902: a leitura de 2026-11 deu erro (RuntimeError)' in logs(pasta),
       f'a empresa cuja leitura dá erro não para as outras, e a rodada sai com 1 (saiu {cod})')
    sis.zerar()
    with sis.trava:
        sis.empresas = [{'codigo': 901, 'meses': ['2026-11', '2026-11', 'novembro']}, {'codigo': 'x', 'meses': []}, {'codigo': 901, 'meses': ['2026-10']}, 'lixo']
    cod, out = catalogo(pasta, arq=arq)
    ok(cod == 0 and list(sis.meses()) == [(901, '2026-11')] and '3 empresa(s) da lista fora do formato' in out, 'a lista com item estranho: só o que presta')


def caso_rodar(sis):
    titulo('7. o `ponte rodar` roda a etapa no fim, no mesmo modo')
    c = Cenario({901: PADARIA})
    c.varias(901, 1, 10)
    pasta = pasta_nova()
    config_ini(pasta, sis)
    arq = c.gravar(pasta)
    sis.zerar(lista=[(901, ['2026-11'])])
    cod, out = ponte(pasta, 'rodar', '--falso', '--sem-enviar', arq=arq)
    ok(cod == 0 and sis.listas == 1 and 'catalogo: 10 nota(s) no catálogo, 10 na escrita' in out and 'catalogo: sem enviar' in out and not sis.pacotes,
       'lê e conta, sem mandar')
    quebrado = pasta / 'quebrado.json'
    quebrado.write_text('{isto não é json', encoding='utf-8')
    cod, out = ponte(pasta, 'rodar', '--falso', '--sem-enviar', arq=quebrado)
    ok(cod == 0 and 'a etapa da conferência do catálogo parou (JSONDecodeError)' in out and 'Traceback' not in out, 'um erro nela não muda a rodada dos totais')
    cod, out = ponte(pasta_nova(), 'rodar', '--falso', '--sem-enviar', arq=arq)
    ok(cod == 0 and 'a etapa da conferência do catálogo não roda (falta no config.ini: config.ini)' in out, 'sem o config.ini, diz que não roda')


def caso_segredos():
    titulo('8. nada de chave, CNPJ ou nome no log nem na tela')
    tudo = '\n'.join(logs(p) for p in PASTAS) + '\n'.join(SAIDAS)
    vazou = [s for s in SEGREDOS if s in tudo]
    ok(not vazou and len(SEGREDOS) > 400, f'nenhuma das {len(SEGREDOS)} chaves, CNPJs e nomes ({len(vazou)} achado(s))')


def caso_consultas():
    titulo('+ as consultas, a conexão e as contas')
    from ponte.fonte_dominio import a_conferir
    pasta = RAIZ / 'ponte' / 'consultas'
    ler = lambda n: (pasta / n).read_text(encoding='utf-8-sig')
    codigo = lambda t: '\n'.join(l.split('--', 1)[0] for l in t.splitlines())
    esperado = {'catalogo_saidas.sql': (3, 0, ('chave', 'tipo', 'cancelada', 'emissao')), 'catalogo_escrita.sql': (3, 0, ('chave',)),
                'catalogo_chaves.sql': (1, 3, ('onde', 'chave')), 'catalogo_xml.sql': (1, 1, ('chave', 'conteudo'))}
    for nome, (params, marcas, colunas) in esperado.items():
        t = ler(nome)
        k = codigo(t)
        ok(t.lstrip().startswith('--') and not a_conferir(t) and k.count('?') == params and k.count('__CHAVES__') == marcas
           and all(re.search(rf'\bAS\s+{x}\b', k, re.I) for x in colunas)
           and not re.search(r'\b(INSERT|UPDATE|DELETE|DROP|ALTER|CREATE)\b', k, re.I), f'{nome}: pronta, só leitura, {params} parâmetro(s) e as colunas da ponte')
    ok('valor' not in codigo(ler('catalogo_saidas.sql') + ler('catalogo_escrita.sql') + ler('catalogo_chaves.sql')).lower(), 'nenhuma lê valor')

    class Cursor:
        def __init__(self, con):
            self.con, self.description = con, None

        def execute(self, texto, params=()):
            self.con.feitas.append((texto, list(params)))
            if self.con.cai:
                raise RuntimeError('-308')
            self.description = [('ONDE',), ('CHAVE',)]

        def fetchall(self):
            return [('S ', 'x')]

        def close(self):
            pass

    class Conexao:
        def __init__(self, cai):
            self.cai, self.feitas, self.fechada = cai, [], False

        def cursor(self):
            return Cursor(self)

        def close(self):
            self.fechada = True

    abertas = []

    def conectar(_):
        abertas.append(Conexao(cai=len(abertas) == 0))
        return abertas[-1]

    f = cat.FonteCatalogoDominio('c', conectar=conectar)
    r = f.chaves(901, ['a', 'b'])
    ok(r == [('S', 'x')] and len(abertas) == 2 and abertas[0].fechada, 'a conexão que cai é aberta de novo, e a consulta vai mais uma vez')
    texto, params = abertas[1].feitas[0]
    ok(params == [901, 'a', 'b', 'a', 'b', 'a', 'b'] and codigo(texto).count('?') == 7 and '__CHAVES__' not in codigo(texto), 'uma interrogação por chave, três vezes')
    f.fechar()
    ok(abertas[1].fechada, 'e fecha no fim')

    d = datetime.date
    ok(cat.importado('2026-11', d(2026, 12, 21)) == 0.8 and cat.importado('2026-11', d(2026, 12, 22)) == 0.2 and cat.importado('2026-12', d(2027, 1, 22)) == 0.2,
       'o prazo da apuração: até o dia 21 do mês seguinte, 80% na escrita; depois, 20% (dezembro vira o ano)')
    muitas = {chave(n): d(2026, 11, 1) for n in range(2000, 2000 + cat.LIMITE_FORA + 1)}
    mais = {chave(n): d(2026, 11, 1) for n in range(10000, 14100)}
    fora, espera = cat.separar({**muitas, **mais}, set(mais), 0.2)
    ok(not fora and len(espera) == cat.LIMITE_FORA + 1, 'nota demais pra trás é importação pela metade: só a conta')
    ok([len(p['empresas']) for p in cat.pacotes([{'codigo': i, 'meses': []} for i in range(cat.LIMITE_EMPRESAS + 1)], {})] == [cat.LIMITE_EMPRESAS, 1] and cat.pacotes([], {}) == [],
       f'até {cat.LIMITE_EMPRESAS} empresas por pacote')


def caso_contrato(sis):
    ok(sis.todas and all(v['ok'] and not v['recusadas'] for v in sis.todas),
       f'todo pacote mandado passou pelo validarPacoteCatalogo sem nenhuma recusa ({len(sis.todas)} pacote(s))')


def main():
    global VALIDADOR
    tmp = pasta_nova()
    VALIDADOR = tmp / 'validar.mjs'
    VALIDADOR.write_text(
        f"import {{ validarPacoteCatalogo }} from '{CATALOGO_JS.resolve().as_uri()}';\n"
        "let s = ''; process.stdin.setEncoding('utf8'); process.stdin.on('data', d => s += d);\n"
        "process.stdin.on('end', () => process.stdout.write(JSON.stringify(validarPacoteCatalogo(JSON.parse(s), process.argv[2]))));\n",
        encoding='utf-8')
    sis = Sistema()
    try:
        caso_rodada(sis)
        caso_importacao(sis)
        caso_procura(sis)
        caso_xml(sis)
        caso_filial(sis)
        caso_respostas(sis)
        caso_rodar(sis)
        caso_segredos()
        caso_consultas()
        caso_contrato(sis)
    finally:
        sis.fechar()
        for p in PASTAS:
            shutil.rmtree(p, ignore_errors=True)
    print(f'\n{falhas} FALHA(S)' if falhas else '\nTudo certo.')
    sys.exit(1 if falhas else 0)


if __name__ == '__main__':
    main()
