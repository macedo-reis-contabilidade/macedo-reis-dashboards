"""`py -3 -m ponte nfse rodar` — as NFS-e tomadas (08/12/2026) e as prestadas (09/12/2026) das empresas da carteira, do
Ambiente Nacional pro sistema.
Roda também no fim do `py -3 -m ponte rodar` (etapa()), no mesmo modo, depois das notas de entrada da SEDIF/DeSTDA.

O pedido da Thalia: as NFS-e de serviços tomados das empresas, sem baixar uma por uma no Emissor Nacional, separadas por
empresa e competência, com o aviso das que chegam depois do mês e das que têm retenção. A ponte pede ao sistema a lista
(as empresas de hoje na carteira, PJ, do Simples, do Presumido ou do Real, com a procuração da Receita de cada uma, e a
competência mais antiga que vai) e pergunta à API de distribuição da NFS-e Nacional (o ADN, `GET
https://adn.nfse.gov.br/contribuintes/DFe/{NSU}?cnpjConsulta=…&lote=true`) em TLS mútuo, com o certificado de quem tem a
procuração eletrônica do cliente: o e-CNPJ do escritório ([integra] certificado) ou o e-CPF do procurador ([integra]
procurador_*) — o que a procuração da Receita indica primeiro e, recusado, o outro. Cada chamada traz até 50 documentos
depois do último NSU lido, na ordem em que o ADN os recebeu; sem documento novo, a API pede 1 hora antes de outra
pergunta pela mesma empresa. Cada documento é lido como o importador dos XMLs do sistema lê (ponte/nfse_xml.py), e vão
as notas que a empresa TOMOU e, desde 09/12/2026 (o pedido da Thalia, "mesmo padrão"), as que ela EMITIU (as prestadas,
na mesma leitura: o tomador pode ser empresa, pessoa física, do exterior ou não identificado), da competência da lista em
diante, com os cancelamentos delas. O sistema grava como a importação grava (a função `ponte`, nfse.js, e o banco,
nf_gravar_nfse_tomadas e nf_gravar_nfse_prestadas): a nota nova num lote da ponte, com a competência e as retenções; a que
já estava ganha a competência e as retenções; o cancelamento muda a situação; e a cobertura de cada empresa (alcançada,
sem a procuração ou com erro) fica pra tela.

O XML de cada nota vai pro Drive da empresa (09/12/2026, o pedido da Thalia e o "vai" do Samuel): depois que o sistema
recebeu as notas, a ponte guarda o XML delas em C:\\ponte-dominio\\nfse\\xml e, no fim da rodada, manda, de uma empresa
por pedido; a função os põe na pasta da empresa no Drive › FISCAL › NFS-E TOMADAS (a prestada, NFS-E PRESTADAS) › o mês
da emissão (a cancelada em CANCELADAS), e o que ela confirmou sai do PC (ponte/nfse_drive.py; `py -3 -m ponte nfse xml`
manda os que esperam, sem perguntar ao ADN). Um erro nisso não muda o código de saída. A ponte 0.10.0 lê de novo cada
empresa desde o NSU 0, uma vez (a marca "xml" do estado), pra arquivar também as notas que já tinham ido e mandar as
prestadas, que a de antes não mandava.

O que já foi: C:\\ponte-dominio\\nfse\\estado.json — de cada empresa (o CNPJ), o último NSU lido, o certificado que o ADN
aceitou, quando a leitura chegou ao fim (a regra da 1 hora), as chaves das tomadas e das prestadas mandadas, com o mês da
competência (pra mandar o cancelamento delas e não mandar a mesma nota duas vezes), e quantos documentos a ponte não soube
ler, nada mais. O NSU só anda depois que o sistema recebeu as notas lidas até ele.

O documento que a ponte não sabe ler não some em silêncio (29/12/2026: na noite de 08/12 o portal pôs no ar o leiaute 1.02,
com letras na chave da nota, e a ponte pulou as emitidas no site dele por três semanas; quem percebeu foi a Thalia): o log diz
quantos e por quê, e a cobertura da empresa os leva (nao_lidos), que a tela mostra. Quando o leitor passa a ler o que recusava
(nfse_xml.CHAVES), cada empresa é lida de novo desde o NSU 0, uma vez, e vão só as notas que faltavam. A nota que o sistema
recusa entra na mesma conta, e não fica como mandada.

    --sem-enviar   pede a lista, pergunta ao ADN, lê e conta; não manda nem grava o estado
    --falso        o ADN de mentira (o cenário do PONTE_NFSE_FALSO, um JSON); manda só pra um sistema local
    --tudo         lê de novo desde o NSU 0 e manda de novo as notas da janela, mesmo as que já foram
    --empresa ID   só a empresa cujo id no sistema começa assim (os 8 do log, entre colchetes, bastam), lida de novo
                   desde o NSU 0: as notas dela vão de novo (o sistema as tem: "já estavam") e o XML de cada uma volta
                   pro Drive, o que já estava lá fica (10/12/2026: os 25 XML que um 409 do Cloudflare tirou do PC);
                   o estado das outras não muda

O log, pela posição da empresa na lista (nunca o CNPJ, um nome, uma chave ou um valor): o que o ADN respondeu, as tomadas
e as prestadas que vão, as de antes da janela e as ilegíveis; e o que o sistema respondeu. O contrato:
supabase/functions/ponte/nfse.js e docs/FILA-CODE-2026-12-08-NFSE.md.
Código de saída: 0 (foi, ou nada a mandar, ou --sem-enviar) · 1 (a lista não veio, o ADN fora, o envio não foi: vai na
próxima rodada) · 2 (configuração, chave recusada, pacote recusado).
"""
import base64
import collections
import datetime
import gzip
import http.client
import json
import os
import pathlib
import re
import socket
import time
import traceback
import urllib.error
import urllib.request
import uuid

from . import VERSAO, config, envio, nfse_xml
from .log import Registro
from .notas.xml import Ilegivel

OK, TENTAR_DE_NOVO, NAO_ADIANTA = 0, 1, 2
ADN = 'https://adn.nfse.gov.br/contribuintes/DFe/'
LOTE = 50                           # a API traz até 50 documentos por chamada
LOTES_MAX = 200                     # por empresa numa rodada (10 mil documentos): o resto vem na próxima
PAUSA = 1.0                         # segundos entre as chamadas ao ADN
PRAZO = 60                          # segundos por chamada
UMA_HORA = 3600                     # sem documento novo, a API pede 1 hora antes de perguntar de novo pela mesma empresa
FORA_SEGUIDAS = 3                   # empresas seguidas sem resposta do ADN: a rodada para de perguntar
LIMITE_NOTAS = 300                  # o da função (LIMITES_NFSE.notas)
LIMITE_EVENTOS = 3000               # o da função (LIMITES_NFSE.eventos)
LIMITE_EMPRESAS = 300               # o da função (LIMITES_NFSE.empresas)
LIMITE_BYTES = 4 * 1024 * 1024      # cada pacote; a função recebe até 16 MB
GUARDA_XML = 1                      # a ponte guarda o XML das notas pro Drive e manda as prestadas (0.10.0): o estado sem
                                    # esta marca lê de novo desde o NSU 0, uma vez, pra arquivar também as tomadas que já
                                    # tinham ido e mandar as prestadas de antes
COMO = {('ok', 'escritorio'): 'pela procuração do escritório', ('ok', 'procurador'): 'pela procuração do procurador',
        ('sem_procuracao', None): 'sem a procuração da NFS-e', ('erro', None): 'erro na consulta'}
CONTAS = {
    'tomadas': 'tomada(s) que vão', 'prestadas': 'prestada(s) que vão', 'antes': 'nota(s) de competência antes da janela',
    'futuras': 'nota(s) de competência depois de hoje', 'sem_competencia': 'nota(s) sem a competência',
    'outras': 'nota(s) em que a empresa não é a tomadora nem a prestadora', 'cancelamentos': 'cancelamento(s) de tomada',
    'cancelamentos_prestadas': 'cancelamento(s) de prestada', 'eventos_outros': 'outro(s) evento(s)',
    'ilegiveis': 'que a ponte não leu', 'ja_mandadas': 'que já tinha(m) ido', 'repetidas': 'repetida(s)',
    'com_retencao': 'com retenção', 'depois_do_mes': 'emitida(s) depois do mês da competência',
}
DE_FORA = ('antes', 'futuras', 'sem_competencia', 'outras', 'ja_mandadas', 'ilegiveis', 'repetidas', 'eventos_outros')
# o que o ADN também distribui e não faz falta, porque não é nota nem cancelamento de nota (o TipoDocumento da API)
SEM_FALTA = ('DPS', 'PEDIDO_REGISTRO_EVENTO', 'CNC')


# ---------------------------------------------------------------- a conversa com o ADN

def sem_numeros(texto, n=300):
    """O texto sem as sequências de 6 dígitos ou mais (o CNPJ, a chave, o NSU) e numa linha só."""
    t = re.sub(r'\d[\d./-]{4,}\d', '…', str(texto or ''))
    return re.sub(r'\s+', ' ', t).strip()[:n]


def pega(d, *nomes):
    """O campo do JSON sem olhar maiúscula (a documentação e as respostas variam: LoteDFe, loteDFe…)."""
    if not isinstance(d, dict):
        return None
    baixos = {str(k).lower(): v for k, v in d.items()}
    for n in nomes:
        if n.lower() in baixos:
            return baixos[n.lower()]
    return None


def ler_json(corpo):
    try:
        return json.loads((corpo or b'').decode('utf-8'))
    except (UnicodeDecodeError, json.JSONDecodeError):
        return None


def erros_da(js):
    """Os erros que a API diz, como [(codigo, descrição sem números)]."""
    saida = []
    for chave in ('Erros', 'erros', 'Erro', 'mensagens', 'Alertas'):
        v = pega(js, chave)
        for e in (v if isinstance(v, list) else [v] if v else []):
            if isinstance(e, dict):
                saida.append((str(pega(e, 'Codigo', 'codigo', 'code') or ''),
                              sem_numeros(' '.join(str(x) for x in (pega(e, 'Descricao', 'descricao', 'mensagem', 'message'),
                                                                     pega(e, 'Complemento', 'complemento')) if x))))
            elif e:
                saida.append(('', sem_numeros(e)))
    return saida


def itens_do_lote(js):
    lote = pega(js, 'LoteDFe', 'loteDfe', 'documentos', 'Documentos')
    return [i for i in (lote if isinstance(lote, list) else []) if isinstance(i, dict)]


RECUSA = re.compile(r'procura|permiss|autoriza|não possui acesso|nao possui acesso|sem acesso|forbidden|não autorizado', re.I)
VAZIO = re.compile(r'nenhum|não (foram )?encontrad|nao (foram )?encontrad|not found', re.I)


def classificar(status, js):
    """'docs' | 'vazio' | 'recusada' | 'limite' | 'fora' (o ADN fora, ou a conexão sem resposta: status 0) | 'erro'.
    A recusa de 01/12/2026: HTTP 400, E2245, "Não há procuração da inscrição … para a inscrição …"."""
    if status == 429:
        return 'limite'
    if status == 0 or status >= 500:
        return 'fora'
    itens = itens_do_lote(js)
    if 200 <= status < 300 and itens:
        return 'docs'
    situacao = str(pega(js, 'StatusProcessamento', 'statusProcessamento', 'status') or '')
    textos = ' '.join(d for _, d in erros_da(js)) + ' ' + situacao
    if status in (401, 403) or RECUSA.search(textos):
        return 'recusada'
    if VAZIO.search(textos) or (200 <= status < 300 and not erros_da(js)) or (status == 404 and js is not None):
        return 'vazio'
    return 'erro'


def porque_fora(adn):
    """O porquê do último "fora", sem dado de empresa: o HTTP do ADN ou, sem resposta, o tipo do erro da conexão
    ('' quando não se sabe: o ADN de mentira)."""
    st = getattr(adn, 'ultimo_status', None)
    if st == 0:
        return 'sem resposta: ' + (getattr(adn, 'ultimo_erro', None) or 'a conexão caiu')
    if isinstance(st, int) and st >= 500:
        return f'HTTP {st}'
    return ''


def descompactar(b64):
    bruto = base64.b64decode(b64 or '')
    if bruto[:2] == b'\x1f\x8b':
        bruto = gzip.decompress(bruto)
    return bruto


class Adn:
    """O ADN de verdade, em TLS mútuo com o certificado de cada via."""

    def __init__(self, contextos, pausa=PAUSA, dormir=time.sleep):
        self.contextos = contextos          # {'escritorio': SSLContext, 'procurador': SSLContext}
        self.pausa, self.dormir = pausa, dormir
        self.chamadas, self.segundos = 0, 0.0
        self.ultimo_status, self.ultimo_erro = None, None   # o porquê do último "fora", pro log (porque_fora)

    @property
    def vias(self):
        return list(self.contextos)

    def _abrir(self, url, via):
        class _SemRedirecionar(urllib.request.HTTPRedirectHandler):
            def redirect_request(self, *a, **k):
                return None
        abridor = urllib.request.build_opener(urllib.request.HTTPSHandler(context=self.contextos[via]), _SemRedirecionar())
        req = urllib.request.Request(url, headers={'Accept': 'application/json'})
        self.ultimo_erro = None
        try:
            with abridor.open(req, timeout=PRAZO) as r:
                return r.status, r.read()
        except urllib.error.HTTPError as e:
            return e.code, e.read()
        except (OSError, http.client.HTTPException) as e:
            # a conexão que o ADN fecha sem responder, o tempo esgotado, a rede fora: "o ADN fora" (status 0)
            self.ultimo_erro = type(e).__name__
            return 0, b''

    def lote(self, documento, nsu, via):
        """(situação, json, itens): uma chamada, com uma nova tentativa no 429, no 5xx e na conexão sem resposta."""
        url = f'{ADN}{int(nsu)}?cnpjConsulta={documento}&lote=true'
        situacao, js = 'fora', None
        for tentativa in range(2):
            if self.chamadas:
                self.dormir(self.pausa)
            t0 = time.monotonic()
            status, corpo = self._abrir(url, via)
            self.ultimo_status = status
            self.chamadas += 1
            self.segundos += time.monotonic() - t0
            js = ler_json(corpo)
            situacao = classificar(status, js)
            if situacao in ('limite', 'fora') and tentativa == 0:
                self.dormir(60 if situacao == 'limite' else 5)
                continue
            break
        return situacao, js, itens_do_lote(js)


class AdnFalso:
    """O ADN de mentira: {"empresas": {"<CNPJ>": {"aceita": ["procurador"], "fora": false, "erro": false,
    "docs": [{"nsu": 1, "tipo": "NFSE", "xml": "<NFSe …>", "gerada": "2026-11-10T10:00:00"}]}}} do arquivo do
    PONTE_NFSE_FALSO (os testes montam um por caso); sem ele, nenhuma empresa tem nota. As chamadas vão pro arquivo do
    PONTE_NFSE_CHAMADAS, se houver (o teste confere o NSU e a via de cada uma)."""

    def __init__(self):
        arq = os.environ.get('PONTE_NFSE_FALSO')
        dados = json.loads(pathlib.Path(arq).read_text(encoding='utf-8')) if arq else {'empresas': {}}
        self._empresas = dados.get('empresas') or {}
        self._chamadas = os.environ.get('PONTE_NFSE_CHAMADAS')
        self.chamadas, self.segundos = 0, 0.0
        self.vias = ['escritorio', 'procurador']

    def lote(self, documento, nsu, via):
        self.chamadas += 1
        if self._chamadas:
            with open(self._chamadas, 'a', encoding='utf-8') as f:
                f.write(json.dumps([documento, int(nsu), via]) + '\n')
        e = self._empresas.get(documento) or {}
        if e.get('limite'):
            return 'limite', None, []
        if e.get('fora'):
            return 'fora', None, []
        if e.get('erro'):
            return 'erro', {'Erros': [{'Codigo': 'E9999', 'Descricao': 'Erro na consulta 12345678'}]}, []
        aceita = e.get('aceita')            # a lista vazia = nenhum dos dois (sem a chave, os dois)
        if via not in (['escritorio', 'procurador'] if aceita is None else aceita):
            return 'recusada', {'Erros': [{'Codigo': 'E2245', 'Descricao': 'Não há procuração'}]}, []
        docs = sorted((d for d in e.get('docs') or [] if int(d['nsu']) > int(nsu)), key=lambda d: int(d['nsu']))[:LOTE]
        if not docs:
            return 'vazio', {'StatusProcessamento': 'NENHUM_DOCUMENTO_LOCALIZADO'}, []
        itens = [{'NSU': d['nsu'], 'ChaveAcesso': 'X', 'TipoDocumento': d.get('tipo', 'NFSE'),
                  'DataHoraGeracao': d.get('gerada', '2026-11-10T10:00:00'),
                  'ArquivoXml': base64.b64encode(gzip.compress(d['xml'].encode('utf-8'))).decode('ascii')} for d in docs]
        return 'docs', {'StatusProcessamento': 'DOCUMENTOS_LOCALIZADOS', 'LoteDFe': itens}, itens


def contextos(cfg, reg, pasta_tmp):
    """Os certificados que abrem: {'escritorio': ctx, 'procurador': ctx} (só os que estão na [integra])."""
    from .receita import serpro
    ctx = {}
    pfx, senha = cfg.valor('integra', 'certificado'), cfg.valor('integra', 'senha_certificado')
    if pfx:
        try:
            ctx['escritorio'] = serpro.contexto_com_certificado(pfx, senha, pasta_tmp)
        except serpro.ErroConfig as e:
            reg(f'nfse: o certificado do escritório não abriu ({e})', 'erro')
    proc, problema = cfg.procurador()
    if proc:
        try:
            ctx['procurador'] = serpro.contexto_com_certificado(proc['certificado'], proc['senha'], pasta_tmp)
        except serpro.ErroConfig as e:
            reg(f'nfse: o certificado do procurador não abriu ({e})', 'erro')
    elif problema:
        reg(f'nfse: {problema}', 'aviso')
    return ctx


# ---------------------------------------------------------------- o estado

class Estado:
    """{"versao": 1, "leitor": "1", "empresas": {"<CNPJ>": {"nsu": 0, "via": "procurador", "fim": "AAAA-MM-DDTHH:MM:SS",
    "tomadas": {"<chave>": "AAAA-MM"}, "prestadas": {"<chave>": "AAAA-MM"}, "fora": "AAAA-MM-DDTHH:MM:SS",
    "nao_lidos": {"porques": {"<o porquê>": 2}, "ate": "AAAA-MM-DD"}}}} — só isso de cada empresa ("fora": a última vez que o
    ADN não respondeu sobre ela, sem ler nada; ela vai pro fim da fila da rodada seguinte; "nao_lidos": os documentos desta
    empresa que a ponte não soube ler desde a última leitura do começo, e o dia do último)."""

    def __init__(self, pasta, gravar=True):
        self.arquivo = pasta / 'estado.json'
        self.pode_gravar = gravar
        self.dados = {'versao': 1, 'leitor': nfse_xml.LEITOR, 'xml': GUARDA_XML, 'empresas': {}}
        self.problema = None
        self.recomecou = False
        self.relendo = False
        try:
            lido = json.loads(self.arquivo.read_text(encoding='utf-8'))
            if isinstance(lido, dict) and isinstance(lido.get('empresas'), dict):
                self.dados = lido
            else:
                self.problema = 'o arquivo não tem o formato esperado'
        except FileNotFoundError:
            pass
        except (ValueError, UnicodeDecodeError):
            self.problema = 'o arquivo está ilegível'
        except OSError as e:
            self.problema = f'o arquivo não abriu ({type(e).__name__})'
        # o leitor mudou (o que sai da nota mudou), ou o estado é de antes de a ponte guardar o XML pro Drive: lê de novo
        # desde o começo
        if self.dados.get('leitor') != nfse_xml.LEITOR or self.dados.get('xml') != GUARDA_XML:
            self.recomecou = bool(self.dados.get('empresas'))
            self.dados = {'versao': 1, 'leitor': nfse_xml.LEITOR, 'xml': GUARDA_XML, 'empresas': {}}
        # o leitor passou a ler uma chave que recusava: o que ele pulou ficou pra trás do NSU. Cada empresa volta ao NSU 0,
        # uma vez, com as chaves já mandadas: vão só as notas que faltavam
        if self.dados.get('chaves') != nfse_xml.CHAVES:
            for e in self.dados['empresas'].values():
                if isinstance(e, dict):
                    for k in ('nsu', 'fim', 'nao_lidos'):
                        e.pop(k, None)
            self.relendo = bool(self.dados['empresas'])
            self.dados['chaves'] = nfse_xml.CHAVES

    def de(self, doc):
        e = self.dados['empresas'].get(doc)
        return e if isinstance(e, dict) else {}

    def nsu(self, doc):
        v = self.de(doc).get('nsu')
        return v if isinstance(v, int) and not isinstance(v, bool) and v >= 0 else 0

    def via(self, doc):
        v = self.de(doc).get('via')
        return v if v in ('escritorio', 'procurador') else None

    def recente(self, doc, agora):
        """A leitura desta empresa chegou ao fim há menos de 1 hora (a API pede a espera)."""
        try:
            fim = datetime.datetime.fromisoformat(str(self.de(doc).get('fim') or ''))
        except ValueError:
            return False
        return 0 <= (agora - fim).total_seconds() < UMA_HORA

    def tomadas(self, doc):
        t = self.de(doc).get('tomadas')
        return t if isinstance(t, dict) else {}

    def prestadas(self, doc):
        t = self.de(doc).get('prestadas')
        return t if isinstance(t, dict) else {}

    def nao_lidos(self, doc):
        """Os documentos que a ponte não soube ler: ({o porquê: quantos}, o dia do último ou None)."""
        n = self.de(doc).get('nao_lidos')
        p = n.get('porques') if isinstance(n, dict) else None
        if not isinstance(p, dict):
            return {}, None
        return {str(k): v for k, v in p.items() if isinstance(v, int) and not isinstance(v, bool) and v > 0}, \
            n.get('ate') if _data(n.get('ate')) else None

    def fora(self, doc):
        """Quando o ADN não respondeu sobre a empresa da última vez ('' se respondeu): a ordem da fila."""
        v = self.de(doc).get('fora')
        return v if isinstance(v, str) else ''

    def marcar_fora(self, doc, quando):
        self.dados['empresas'].setdefault(doc, {})['fora'] = quando

    def limpar_fora(self, doc):
        e = self.dados['empresas'].get(doc)
        if isinstance(e, dict):
            e.pop('fora', None)

    def marcar(self, doc, nsu, via, fim, tomadas, prestadas=None, nao_lidos=None):
        e = self.dados['empresas'].setdefault(doc, {})
        e.pop('fora', None)
        if nsu is not None:
            e['nsu'] = nsu
        if via:
            e['via'] = via
            if nao_lidos:
                e['nao_lidos'] = nao_lidos
            else:
                e.pop('nao_lidos', None)
        e['fim'] = fim
        if tomadas:
            e.setdefault('tomadas', {}).update(tomadas)
        if prestadas:
            e.setdefault('prestadas', {}).update(prestadas)

    def podar(self, docs, desde):
        """A empresa que saiu da lista some; a chave de competência antes da janela também."""
        manter = set(docs)
        for d in [d for d in self.dados['empresas'] if d not in manter]:
            del self.dados['empresas'][d]
        mes = desde[:7]
        for e in self.dados['empresas'].values():
            for lista in ('tomadas', 'prestadas'):
                t = e.get(lista)
                if isinstance(t, dict):
                    for ch in [ch for ch, m in t.items() if str(m) < mes]:
                        del t[ch]

    def gravar(self):
        if not self.pode_gravar:
            return
        self.arquivo.parent.mkdir(parents=True, exist_ok=True)
        tmp = self.arquivo.with_suffix('.tmp')
        tmp.write_text(json.dumps(self.dados, ensure_ascii=False), encoding='utf-8')
        os.replace(tmp, self.arquivo)


# ---------------------------------------------------------------- o sistema

def _data(v):
    try:
        return datetime.date.fromisoformat(str(v))
    except (TypeError, ValueError):
        return None


def agora_local():
    return datetime.datetime.now().replace(microsecond=0)


def agora():
    return datetime.datetime.now().astimezone().replace(microsecond=0).isoformat()


def pedir_empresas(cfg, reg):
    """(([{cliente_id, documento, via}], 'AAAA-MM-DD'), None) — ou (None, status HTTP ou None), com o porquê no log."""
    from .entradas import _ABRIR
    from .receita.sistema import erro_da_resposta
    chave = cfg.valor('sistema', 'chave_publica')
    cab = {'apikey': chave, 'Authorization': f'Bearer {chave}', 'x-chave': cfg.valor('sistema', 'chave_ponte'),
           'Content-Type': 'application/json'}
    corpo = json.dumps({'versao': 1, 'tipo': 'nfse', 'pedir': 'empresas'}).encode('utf-8')
    try:
        req = urllib.request.Request(cfg.valor('sistema', 'url'), data=corpo, method='POST', headers=cab)
        with _ABRIR.open(req, timeout=float(os.environ.get('PONTE_TIMEOUT') or 60)) as r:
            resposta = json.loads(r.read().decode('utf-8'))
    except urllib.error.HTTPError as e:
        try:
            detalhe = erro_da_resposta(e.read(2000))
        except Exception:
            detalhe = ''
        reg(f'nfse: o sistema não deu a lista das empresas (HTTP {e.code}' + (f' — {detalhe}' if detalhe else '') + ')', 'erro')
        return None, e.code
    except (urllib.error.URLError, http.client.HTTPException, OSError, ValueError) as e:
        reg(f'nfse: o sistema não deu a lista das empresas ({type(getattr(e, "reason", e)).__name__})', 'erro')
        return None, None
    if not isinstance(resposta, dict) or _data(resposta.get('desde')) is None:
        reg('nfse: a lista das empresas veio fora do formato', 'erro')
        return None, None
    empresas, fora, vistos = [], 0, set()
    for e in resposta.get('empresas') or []:
        if not isinstance(e, dict):
            fora += 1
            continue
        doc = str(e.get('documento') or '').upper()
        cli = str(e.get('cliente_id') or '').lower()
        if not re.fullmatch(r'[0-9A-Z]{12}[0-9]{2}', doc) or not re.fullmatch(r'[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}', cli) \
                or doc in vistos:
            fora += 1
            continue
        vistos.add(doc)
        via = e.get('via') if e.get('via') in ('escritorio', 'procurador') else None
        empresas.append({'cliente_id': cli, 'documento': doc, 'via': via})
    if fora:
        reg(f'nfse: {fora} empresa(s) da lista fora do formato ou repetida(s) ficaram de fora', 'aviso')
    return (empresas, str(resposta['desde'])), None


# ---------------------------------------------------------------- a leitura de uma empresa

def _fim_do_mes(d):
    prox = datetime.date(d.year + (d.month == 12), d.month % 12 + 1, 1)
    return prox - datetime.timedelta(days=1)


def _retencao(doc):
    return any((doc.get(k) or 0) > 0 for k in ('iss_retido', 'ret_irrf', 'ret_inss', 'ret_pcc', 'ret_total'))


def ordem_das_vias(preferida, vias):
    primeiro = preferida if preferida in vias else (vias[0] if vias else None)
    return [v for v in [primeiro] + [v for v in vias if v != primeiro] if v]


def _gerada(it):
    """O dia em que o ADN recebeu o documento ('AAAA-MM-DD'), ou None."""
    d = str(pega(it, 'DataHoraGeracao') or '')[:10]
    return d if _data(d) else None


def ler_empresa(adn, emp, est, desde, hoje, tudo=False):
    """Lê do ADN o que há de novo de uma empresa. → (bloco, novo, resumo): o bloco do pacote ({cliente_id, cobertura,
    notas, eventos, prestadas, eventos_prestadas}), o que o estado ganha depois que o sistema receber ({nsu, via, fim,
    tomadas, prestadas}) e as contagens. resumo['parou']: 'fora' ou 'limite' quando o ADN parou de responder (o resto da
    rodada não pergunta)."""
    doc = emp['documento']
    conta = collections.Counter()
    resumo = {'conta': conta, 'lotes': 0, 'situacao': None, 'parou': None, 'xmls': {}, 'porques': collections.Counter()}
    nsu = 0 if tudo else est.nsu(doc)
    # o que a ponte não soube ler desta empresa: a leitura que começa do NSU 0 conta de novo, a do dia soma com o de antes
    porques, ate = ({}, None) if nsu == 0 else est.nao_lidos(doc)

    def nao_leu(it, porque):
        nonlocal ate
        conta['ilegiveis'] += 1
        gerada = _gerada(it)
        if str(pega(it, 'TipoDocumento') or '').upper() in SEM_FALTA or (gerada and gerada < desde):
            return                    # não é nota, ou é de antes da janela: não faz falta
        resumo['porques'][porque] += 1
        porques[porque] = porques.get(porque, 0) + 1
        if gerada and (ate is None or gerada > ate):
            ate = gerada

    ja = {} if tudo else est.tomadas(doc)
    ja_p = {} if tudo else est.prestadas(doc)
    vias = ordem_das_vias(est.via(doc) or emp.get('via'), adn.vias)
    via, situacao, erro, fim = None, None, None, False
    notas, eventos, tomadas, vistas = [], [], {}, set()
    prestadas, eventos_p, prestadas_m = [], [], {}
    while resumo['lotes'] < LOTES_MAX:
        if via is None:   # a primeira chamada: o certificado que a procuração indica e, recusado, o outro
            tentadas = []
            for v in vias:
                situacao, js, itens = adn.lote(doc, nsu, v)
                tentadas.append(situacao)
                if situacao not in ('recusada', 'erro'):
                    via = v if situacao in ('docs', 'vazio') else None
                    break
            if via is None:
                if situacao not in ('fora', 'limite'):
                    situacao = 'recusada' if 'recusada' in tentadas else 'erro'
                    if situacao == 'erro':
                        erro = '; '.join(f'{c} {d}'.strip() for c, d in erros_da(js)) or 'a API respondeu com erro'
                break
        else:
            situacao, js, itens = adn.lote(doc, nsu, via)
        resumo['lotes'] += 1
        if situacao == 'vazio':
            fim = True
            break
        if situacao != 'docs':
            break
        maior = nsu
        for it in itens:
            n = pega(it, 'NSU', 'nsu')
            n = int(n) if str(n or '').isdigit() else None
            if n is not None and n > maior:
                maior = n
            try:
                bruto = descompactar(pega(it, 'ArquivoXml', 'arquivoXml', 'xml'))
                lido = nfse_xml.ler(bruto)
            except (Ilegivel, ValueError, OSError, EOFError) as e:
                nao_leu(it, sem_numeros(e, 80) if isinstance(e, Ilegivel) else 'não abriu')
                continue
            if lido['tipo'] == 'evento':
                ch = lido['chave']
                cancela = lido['cancela'] and lido['homologado']
                if cancela and not ch:
                    nao_leu(it, 'cancelamento com a chave da NFS-e inválida')
                    continue
                if cancela and (ch in ja or ch in tomadas):
                    eventos.append({'chave': ch, 'tipo': lido['evento']})
                    conta['cancelamentos'] += 1
                elif cancela and (ch in ja_p or ch in prestadas_m):
                    eventos_p.append({'chave': ch, 'tipo': lido['evento']})
                    conta['cancelamentos_prestadas'] += 1
                else:
                    conta['eventos_outros'] += 1
                continue
            for nota in lido['notas']:
                d = nota['doc']
                prestada = d['emit_doc'] == doc          # a empresa emitiu (a prestada); senão, só a que ela tomou
                if not prestada and d['dest_doc'] != doc:
                    conta['outras'] += 1
                    continue
                comp = d.get('data_competencia')
                if not comp:
                    conta['sem_competencia'] += 1
                    continue
                if comp < desde:
                    conta['antes'] += 1
                    continue
                if comp > hoje.isoformat():
                    conta['futuras'] += 1
                    continue
                if nota['chave'] in ja or nota['chave'] in ja_p:
                    conta['ja_mandadas'] += 1          # o sistema já recebeu esta (a NFS-e não muda; o que muda é evento)
                    continue
                if nota['chave'] in vistas:
                    conta['repetidas'] += 1
                    continue
                vistas.add(nota['chave'])
                if prestada:
                    conta['prestadas'] += 1
                    prestadas_m[nota['chave']] = comp[:7]
                    prestadas.append({'chave': nota['chave'], 'doc': d, 'itens': nota['itens']})
                else:
                    conta['tomadas'] += 1
                    if _retencao(d):
                        conta['com_retencao'] += 1
                    if d['data_emissao'] > _fim_do_mes(datetime.date.fromisoformat(comp)).isoformat():
                        conta['depois_do_mes'] += 1
                    tomadas[nota['chave']] = comp[:7]
                    notas.append({'chave': nota['chave'], 'doc': d, 'itens': nota['itens']})
                resumo['xmls'][nota['chave']] = bruto      # o XML vai pro Drive depois que o sistema receber a nota
        if maior <= nsu:      # o lote não andou: pra não perguntar o mesmo NSU de novo
            fim = True
            break
        nsu = maior
        if len(itens) < LOTE:
            fim = True        # o lote veio incompleto: acabou (não pergunta de novo: a regra da 1 hora)
            break
    resumo['situacao'] = situacao
    if situacao in ('fora', 'limite') and via is None:
        resumo['parou'] = situacao
        return None, None, resumo          # nada de novo desta empresa: a cobertura fica a de antes
    if situacao in ('fora', 'limite'):
        resumo['parou'] = situacao         # leu parte: manda o que leu, com o NSU até onde leu
    if via:
        cob = {'situacao': 'ok', 'via': via}
        if porques:
            cob['nao_lidos'] = {'quantos': sum(porques.values()), 'ate': ate, 'porque': max(sorted(porques), key=porques.get)}
    elif situacao == 'recusada':
        cob = {'situacao': 'sem_procuracao', 'via': None, 'erro': 'o ADN recusou os dois certificados (sem a procuração da NFS-e)'}
    else:
        cob = {'situacao': 'erro', 'via': None, 'erro': sem_numeros(erro or 'a API respondeu com erro')}
    bloco = {'cliente_id': emp['cliente_id'], 'cobertura': cob, 'notas': notas, 'eventos': eventos, 'prestadas': prestadas,
             'eventos_prestadas': eventos_p}
    novo = {'nsu': nsu if via else None, 'via': via, 'fim': agora_local().isoformat() if (fim or not via) else None,
            'tomadas': tomadas, 'prestadas': prestadas_m, 'nao_lidos': {'porques': porques, 'ate': ate} if porques else None}
    return bloco, novo, resumo


# ---------------------------------------------------------------- os pacotes

def _corpo(pacote):
    return json.dumps(pacote, ensure_ascii=False, separators=(',', ':')).encode('utf-8')


def partes(bloco):
    """Os pedaços de uma empresa que cabem num pacote: as notas — as tomadas e as prestadas juntas — de LIMITE_NOTAS em
    LIMITE_NOTAS (a cobertura no primeiro, os eventos das duas no último, depois das notas que eles cancelam, até
    LIMITE_EVENTOS juntos)."""
    todas = [('notas', n) for n in bloco['notas']] + [('prestadas', n) for n in bloco.get('prestadas') or []]
    fatias = [todas[i:i + LIMITE_NOTAS] for i in range(0, len(todas), LIMITE_NOTAS)] or [[]]
    ev = bloco['eventos'][:LIMITE_EVENTOS]
    ev_p = (bloco.get('eventos_prestadas') or [])[:LIMITE_EVENTOS - len(ev)]
    out = []
    for k, f in enumerate(fatias):
        ultimo = k == len(fatias) - 1
        out.append({'cliente_id': bloco['cliente_id'], 'cobertura': bloco['cobertura'] if k == 0 else None,
                    'notas': [n for t, n in f if t == 'notas'], 'eventos': ev if ultimo else [],
                    'prestadas': [n for t, n in f if t == 'prestadas'], 'eventos_prestadas': ev_p if ultimo else [],
                    '_ultimo': ultimo})
    return out


def pacotes(blocos, rodada):
    """[(pacote, [os cliente_id cuja última parte está nele])]: até LIMITE_EMPRESAS empresas, LIMITE_NOTAS notas,
    LIMITE_EVENTOS eventos e LIMITE_BYTES cada; a mesma empresa nunca duas vezes num pacote."""
    saida, atual, ids, fechadas, n_notas, n_ev, tam = [], [], set(), [], 0, 0, 0

    def fechar():
        nonlocal atual, ids, fechadas, n_notas, n_ev, tam
        if atual:
            saida.append(({'versao': 1, 'tipo': 'nfse', 'rodada': rodada, 'empresas': atual}, fechadas))
        atual, ids, fechadas, n_notas, n_ev, tam = [], set(), [], 0, 0, 0

    for b in blocos:
        for p in partes(b):
            ultimo = p.pop('_ultimo')
            t = len(_corpo(p)) + 1
            notas_p, ev_p = len(p['notas']) + len(p['prestadas']), len(p['eventos']) + len(p['eventos_prestadas'])
            if atual and (p['cliente_id'] in ids or len(atual) >= LIMITE_EMPRESAS or n_notas + notas_p > LIMITE_NOTAS
                          or n_ev + ev_p > LIMITE_EVENTOS or tam + t > LIMITE_BYTES - 4096):
                fechar()
            atual.append(p)
            ids.add(p['cliente_id'])
            n_notas += notas_p
            n_ev += ev_p
            tam += t
            if ultimo:
                fechadas.append(p['cliente_id'])
    fechar()
    return saida


def _anotar(reg, rotulo, resp, soma):
    """O que a função respondeu: os números (somados; os das prestadas com o p_ na frente), e as recusadas sem as
    sequências de números."""
    if not isinstance(resp, dict):
        return
    numeros = ('recebidas', 'novas', 'ja_na_base', 'completadas', 'canceladas', 'eventos_sem_nota', 'coberturas')
    for k in numeros:
        v = resp.get(k)
        if isinstance(v, int) and not isinstance(v, bool):
            soma[k] += v
    pres = resp.get('prestadas') if isinstance(resp.get('prestadas'), dict) else {}
    for k in numeros:
        v = pres.get(k)
        if isinstance(v, int) and not isinstance(v, bool):
            soma['p_' + k] += v
    rec = [x for x in (resp.get('recusadas') or []) if isinstance(x, dict)]
    total = resp.get('total_recusadas')
    total = total if isinstance(total, int) and not isinstance(total, bool) and total >= len(rec) else len(rec)
    if total:
        soma['recusadas'] += total
        reg(f'{rotulo}: o sistema deixou de fora {total} (não mando de novo do mesmo jeito: voltaria fora)', 'aviso')
    for x in rec[:30]:
        campo = sem_numeros(re.sub(r'\s+', ' ', str(x.get('campo') or '')), 120)
        erro = sem_numeros(re.sub(r'\s+', ' ', str(x.get('erro') or '')), 200)
        reg(f'{rotulo}: recusada — {campo}: {erro}', 'aviso')


def _recusadas(resp, pacote):
    """As notas que a função deixou de fora: {cliente_id: {chave: (o porquê, o dia da emissão)}}. Só as que têm a chave."""
    dias = {n['chave']: (n.get('doc') or {}).get('data_emissao') for e in pacote['empresas'] for n in e['notas'] + e['prestadas']}
    out = {}
    for x in (resp.get('recusadas') if isinstance(resp, dict) else None) or []:
        if isinstance(x, dict) and x.get('cliente_id') and x.get('chave') in dias:
            porque = sem_numeros(re.sub(r'\s+', ' ', str(x.get('erro') or '')).strip(), 80) or 'fora do formato'
            out.setdefault(str(x['cliente_id']), {})[x['chave']] = (porque, dias[x['chave']])
    return out


def _sem_as_recusadas(novo, fora):
    """O que o estado ganha, sem as notas que o sistema recusou: elas não contam como mandadas (a próxima leitura do começo
    tenta de novo) e entram no que a ponte não conseguiu entregar, que a tela mostra a partir da leitura seguinte."""
    if not fora:
        return novo
    nl = novo.get('nao_lidos') or {}
    porques, ate = dict(nl.get('porques') or {}), nl.get('ate')
    for porque, dia in fora.values():
        p = 'o sistema recusou: ' + porque
        porques[p] = porques.get(p, 0) + 1
        if _data(dia) and (ate is None or dia > ate):
            ate = dia
    return {**novo, 'tomadas': {k: v for k, v in novo['tomadas'].items() if k not in fora},
            'prestadas': {k: v for k, v in novo['prestadas'].items() if k not in fora},
            'nao_lidos': {'porques': porques, 'ate': ate}}


def _texto_contas(c):
    return ', '.join(f'{c[k]} {rot}' for k, rot in CONTAS.items() if c.get(k))


# ---------------------------------------------------------------- a rodada

def rodar(sem_enviar=False, falso=False, tudo=False, etapa=False, registro=None, empresa=None):
    base = config.pasta()
    cfg = config.carregar()
    reg = registro or Registro(base / 'logs', segredos=cfg.segredos())

    precisa = list(config.CAMPOS_SISTEMA)
    if not cfg.existe or cfg.erro_leitura or cfg.falta(precisa):
        falta = cfg.falta(precisa) if cfg.existe and not cfg.erro_leitura else ['config.ini']
        if etapa:
            reg('nfse: a etapa das NFS-e (tomadas e prestadas) não roda (falta no config.ini: ' + ', '.join(falta) + ')')
            return OK
        reg('nfse: a configuração não deixa rodar; falta: ' + ', '.join(falta), 'erro')
        return NAO_ADIANTA
    pode_mandar = not sem_enviar
    if falso and pode_mandar and not config.endereco_local(cfg.valor('sistema', 'url')):
        if etapa:
            reg('nfse: com o ADN de mentira, as notas só vão pra um sistema de mentira (endereço local): só conto')
            pode_mandar = False
        else:
            reg('nfse: --falso só manda pra um sistema de mentira (endereço local); use --falso --sem-enviar', 'erro')
            return NAO_ADIANTA

    # uma rodada das NFS-e por vez neste PC (a de mão, a das 7h, a de um pedido de leitura do Domínio): duas juntas
    # mandariam o mesmo XML duas vezes pro Drive e gravariam o estado uma por cima da outra (nfse_drive.Trava)
    from . import nfse_drive
    trava = nfse_drive.Trava(base)
    try:
        trava.prender()
    except nfse_drive.Ocupado:
        reg('nfse: outra rodada das NFS-e está rodando neste PC — esta não roda (o que falta vai na próxima)', 'aviso')
        return OK if etapa else TENTAR_DE_NOVO
    except OSError as e:
        reg(f'nfse: a trava das NFS-e não abriu ({type(e).__name__}) — esta rodada não roda', 'erro')
        return OK if etapa else TENTAR_DE_NOVO
    try:
        return _rodada(cfg, reg, base, falso, pode_mandar, tudo, etapa, trava, empresa)
    finally:
        trava.soltar()


def _rodada(cfg, reg, base, falso, pode_mandar, tudo, etapa, trava, empresa=None):
    if falso:
        adn = AdnFalso()
    else:
        ctx = contextos(cfg, reg, base / 'nfse' / 'tmp')
        if not ctx:
            reg('nfse: nenhum certificado da [integra] abriu — as NFS-e não são buscadas', 'aviso' if etapa else 'erro')
            return OK if etapa else NAO_ADIANTA
        adn = Adn(ctx)

    hoje = datetime.date.today()
    reg(f'nfse: rodada {VERSAO}, {hoje:%d/%m/%Y}' + (' — o ADN de mentira' if falso else '')
        + ('' if pode_mandar else ' — sem enviar') + (' — desde o começo de novo (--tudo)' if tudo else '')
        + ' — certificados: ' + ' e '.join(adn.vias))
    lista, status = pedir_empresas(cfg, reg)
    if lista is None:
        return NAO_ADIANTA if status in (401, 403) else TENTAR_DE_NOVO
    empresas, desde = lista
    if not empresas:
        reg('nfse: nenhuma empresa na lista — nada a fazer')
        return OK
    reg(f'nfse: {len(empresas)} empresa(s) na lista; as tomadas e as prestadas da competência de {_data(desde):%d/%m/%Y} em diante')

    est = Estado(base / 'nfse', gravar=pode_mandar)
    if est.problema:
        reg(f'nfse: o estado das NFS-e não abriu ({est.problema}): lê de novo desde o começo', 'aviso')
    if est.recomecou:
        reg('nfse: a ponte agora guarda o XML de cada nota no Drive da empresa e manda as prestadas: lê de novo desde o '
            'começo, uma vez, pra arquivar também as que já tinham ido')
    elif est.relendo:
        reg('nfse: a ponte passou a ler a chave com letras, a das notas emitidas no portal desde 08/12/2026: lê cada empresa de '
            'novo desde o começo, uma vez, e manda só as notas que faltavam')
    est.podar([e['documento'] for e in empresas], desde)
    if empresa:
        # só uma empresa, desde o NSU 0 (o podar acima usa a lista inteira: o estado das outras fica como está)
        so = [e for e in empresas if str(e.get('cliente_id') or '').lower().startswith(empresa)]
        if len(so) != 1:
            reg(f'nfse: --empresa [{empresa[:8]}]: ' + ('nenhuma empresa da lista tem o id começando assim' if not so else
                f'{len(so)} empresas da lista têm o id começando assim — use mais letras do id'), 'erro')
            return NAO_ADIANTA
        empresas, tudo = so, True
        reg(f'nfse: só a empresa [{empresa[:8]}], lida de novo desde o NSU 0 (--empresa)')
    # quem ficou sem resposta do ADN numa rodada vai pro fim da fila da seguinte, a mais antiga primeiro (a ordem da
    # lista fica entre as outras): uma empresa que o ADN não atende não segura as que vêm depois dela, rodada após rodada
    empresas = sorted(empresas, key=lambda e: est.fora(e['documento']))
    env = None
    if pode_mandar:
        from .notas.sistema import EnvioNotas
        env = EnvioNotas(cfg.valor('sistema', 'url'), cfg.valor('sistema', 'chave_publica'),
                         cfg.valor('sistema', 'chave_ponte'), reg)
    rodada = {'id': str(uuid.uuid4()), 'inicio': agora(), 'maquina': socket.gethostname()[:60], 'ponte': VERSAO}
    codigo, t0 = OK, time.monotonic()
    blocos, novos, xmls_de = [], {}, {}
    total, situacoes, porques = collections.Counter(), collections.Counter(), collections.Counter()
    pulos, fora_seguidas, parou = 0, 0, None
    agora_ = agora_local()
    try:
        for i, emp in enumerate(empresas, 1):
            trava.tocar()
            rot = f'nfse [{i}/{len(empresas)} {emp["cliente_id"][:8]}]'
            if not tudo and est.recente(emp['documento'], agora_):
                pulos += 1
                continue
            try:
                bloco, novo, r = ler_empresa(adn, emp, est, desde, hoje, tudo)
            except Exception as e:
                reg(f'{rot}: a leitura deu erro ({type(e).__name__})', 'erro')
                codigo = max(codigo, TENTAR_DE_NOVO)
                continue
            total.update(r['conta'])
            porques.update(r['porques'])
            if bloco is None:
                situacoes['nao_lidas'] += 1
                fora_seguidas += 1
                pq = ''
                if r['parou'] == 'fora':
                    est.marcar_fora(emp['documento'], agora_local().isoformat())
                    pq = porque_fora(adn)
                reg(f'{rot}: o ADN não respondeu ({r["parou"]}' + (f': {pq}' if pq else '') + ')', 'aviso')
            else:
                est.limpar_fora(emp['documento'])
                fora_seguidas = 0 if r['parou'] is None else fora_seguidas + 1
                situacoes[bloco['cobertura']['situacao'] + ('_' + bloco['cobertura']['via'] if bloco['cobertura']['via'] else '')] += 1
                blocos.append(bloco)
                novos[emp['cliente_id']] = (emp['documento'], novo)
                xmls_de[emp['cliente_id']] = r.get('xmls') or {}
                reg(f'{rot}: {r["lotes"]} lote(s), ' + COMO[bloco['cobertura']['situacao'], bloco['cobertura']['via']]
                    + (f'; {_texto_contas(r["conta"])}' if r['conta'] else '; nada novo'))
            if r['parou'] == 'limite' or fora_seguidas >= FORA_SEGUIDAS:
                parou = 'a API mandou esperar (429)' if r['parou'] == 'limite' else f'o ADN não respondeu em {FORA_SEGUIDAS} empresas seguidas'
                reg(f'nfse: {parou} — paro de perguntar; o resto vai na próxima rodada', 'aviso')
                codigo = max(codigo, TENTAR_DE_NOVO)
                break
        if pulos:
            reg(f'nfse: {pulos} empresa(s) lida(s) até o fim há menos de 1 hora: não perguntei de novo (a regra da API)')
        soma = collections.Counter()
        fora_de = {}
        if pode_mandar and blocos:
            lote = pacotes(blocos, rodada)
            for k, (pac, fechadas) in enumerate(lote, 1):
                trava.tocar()
                rotulo = f'nfse: pacote {k} de {len(lote)} ({len(pac["empresas"])} empresa(s), ' \
                         f'{sum(len(e["notas"]) + len(e["prestadas"]) for e in pac["empresas"])} nota(s))'
                r = env.mandar(_corpo(pac), rotulo)
                if r == envio.FOI:
                    for cli, fora in _recusadas(env.ultima_resposta, pac).items():
                        fora_de.setdefault(cli, {}).update(fora)
                    for cli in fechadas:
                        doc, novo = novos[cli]
                        novo = _sem_as_recusadas(novo, fora_de.pop(cli, None))
                        est.marcar(doc, novo['nsu'], novo['via'], novo['fim'], novo['tomadas'], novo['prestadas'], novo['nao_lidos'])
                        _guardar_xmls(base, cli, xmls_de.pop(cli, None), reg)
                    est.gravar()
                    _anotar(reg, rotulo, env.ultima_resposta, soma)
                    continue
                if r == envio.RECUSADO and env.ultimo_status not in (401, 403):
                    codigo = max(codigo, NAO_ADIANTA)      # o pacote fora do contrato: o resto vai na próxima rodada
                    break
                if r in (envio.RECUSADO, envio.CONFIG):
                    return NAO_ADIANTA
                return max(codigo, TENTAR_DE_NOVO)        # o sistema fora: o NSU não anda; tudo vai de novo depois
    except Exception as e:
        onde = traceback.extract_tb(e.__traceback__)[-1]
        reg(f'nfse: a rodada parou: {type(e).__name__} em {pathlib.Path(onde.filename).name}:{onde.lineno}', 'erro')
        return TENTAR_DE_NOVO
    finally:
        try:
            est.gravar()
        except OSError as e:
            reg(f'nfse: o estado das NFS-e não foi gravado ({type(e).__name__})', 'erro')
    lidas = sum(v for k, v in situacoes.items() if k != 'nao_lidas')
    reg(f'nfse: {lidas} empresa(s) consultada(s): {situacoes["ok_escritorio"]} pela procuração do escritório, '
        f'{situacoes["ok_procurador"]} pela do procurador, {situacoes["sem_procuracao"]} sem a procuração da NFS-e, '
        f'{situacoes["erro"]} com erro' + (f', {situacoes["nao_lidas"]} sem resposta do ADN' if situacoes['nao_lidas'] else '')
        + f'; {total["tomadas"]} tomada(s) ' + ('mandada(s)' if pode_mandar else 'iriam')
        + (f' ({total["com_retencao"]} com retenção, {total["depois_do_mes"]} emitida(s) depois do mês da competência)' if total['tomadas'] else '')
        + (f', {total["cancelamentos"]} cancelamento(s)' if total['cancelamentos'] else '')
        + f'; {total["prestadas"]} prestada(s) ' + ('mandada(s)' if pode_mandar else 'iriam')
        + (f', {total["cancelamentos_prestadas"]} cancelamento(s) delas' if total['cancelamentos_prestadas'] else '')
        + f'; {adn.chamadas} chamada(s) ao ADN em {time.monotonic() - t0:.0f} s'
        + ('; de fora: ' + _texto_contas({k: total[k] for k in DE_FORA}) if any(total[k] for k in DE_FORA) else ''))
    if porques:
        reg(f'nfse: ATENÇÃO: {sum(porques.values())} documento(s) desta rodada que a ponte não soube ler, e podem ser notas ('
            + '; '.join(f'{p}: {n}' for p, n in porques.most_common()) + ') — veja se o portal mudou o formato; a tela das NFS-e '
            'avisa em cada empresa', 'aviso')
    if pode_mandar and soma:
        reg(f'nfse: o sistema recebeu {soma["recebidas"]} tomada(s): {soma["novas"]} nova(s) na base, {soma["ja_na_base"]} já estavam '
            f'({soma["completadas"]} com a competência ou a retenção nova), {soma["canceladas"]} cancelada(s); '
            f'{soma["coberturas"]} cobertura(s) gravada(s)'
            + (f'; e {soma["p_recebidas"]} prestada(s): {soma["p_novas"]} nova(s) na base, {soma["p_ja_na_base"]} já estavam '
               f'({soma["p_completadas"]} com a competência ou a retenção nova), {soma["p_canceladas"]} cancelada(s)'
               if soma['p_recebidas'] or soma['p_canceladas'] else '')
            + (f'; {soma["recusadas"]} deixada(s) de fora' if soma['recusadas'] else ''))
    if not pode_mandar:
        reg('nfse: sem enviar — nada foi mandado nem gravado')
    else:
        # os XML no Drive: os desta rodada e os que esperavam; um erro aqui vai pro log e não muda o código de saída
        try:
            from . import nfse_drive
            nfse_drive.apagar_velhos(base, reg)
            nfse_drive.mandar(cfg, base, reg, trava=trava)
        except Exception as e:
            onde = traceback.extract_tb(e.__traceback__)[-1]
            reg(f'nfse: os XML não foram pro Drive: {type(e).__name__} em {pathlib.Path(onde.filename).name}:{onde.lineno}', 'erro')
    return codigo


def _guardar_xmls(base, cliente_id, xmls, reg):
    """Guarda no PC os XML das notas que o sistema acabou de receber (a fila do Drive); um erro aqui vai pro log."""
    if not xmls:
        return
    try:
        from . import nfse_drive
        nfse_drive.guardar(base, cliente_id, xmls)
    except OSError as e:
        reg(f'nfse: os XML de uma empresa não foram guardados no PC ({type(e).__name__}) — vão quando ela for lida de novo', 'aviso')


def etapa(falso=False, sem_enviar=False, registro=None):
    """A etapa das NFS-e (as tomadas e as prestadas) no fim do `py -3 -m ponte rodar`: um erro aqui vai pro log e não
    muda a rodada dos totais."""
    try:
        rodar(sem_enviar=sem_enviar, falso=falso, etapa=True, registro=registro)
    except Exception as e:
        if registro is not None:
            registro(f'nfse: a etapa das NFS-e parou ({type(e).__name__}) — a rodada dos totais segue como foi', 'erro')
