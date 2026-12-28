"""`py -3 -m ponte catalogo rodar` — as notas de venda que o catálogo da Domínio tem e a escrita fiscal não (28/12/2026).
Roda também no fim do `py -3 -m ponte rodar` (etapa()), no mesmo modo.

O estudo de 23/12/2026 (docs/FILA-CODE-2026-12-23-NOTAS-FORA.md) achou 97 cupons (NFC-e) de outubro e novembro que a
Domínio Atendimento baixou e que ficaram de fora da importação do mês, uma aqui e outra ali: falta receita na apuração, e
nada mostrava. Esta etapa faz a conta todo dia, nota a nota e pela chave. O sistema diz de quais empresas e de quais meses
fechados (o último sempre; os outros, só o que precisa); de cada um, o PC lê o catálogo (as NF-e e NFC-e que a própria
empresa emitiu, fora as canceladas) e a escrita (de todos os códigos do Domínio com a mesma raiz do CNPJ) e compara.

O mês que ainda não foi importado não é problema, e o que entrou em resumo não tem as chaves: por modelo (55 e 65), só vira
lista o que ficou pra trás num mês já importado (PARTE_LANCADA das notas na escrita; depois do prazo da apuração, basta
PARTE_DEPOIS) ou o punhado de um modelo num mês em que o resto entrou (POUCAS); o que sobra vai como "a importar", só a
conta. Antes de listar, cada nota é procurada de novo pela chave, em qualquer data (a lançada com a emissão errada, o
cancelamento de outro mês), e o XML dela é lido no PC, pra tirar a que não foi autorizada e dizer se é venda.

Só a chave, a emissão e se é venda saem do PC, e só das notas de fora: nem o valor, nem quem comprou, nem o produto. O
contrato: supabase/functions/ponte/catalogo.js.

    --sem-enviar   pede a lista, lê e conta; não manda
    --falso        a Domínio de mentira (o cenário do PONTE_CATALOGO_FALSO, um JSON); manda só pra um sistema local

O log, por empresa e pelo código (nunca a chave, um CNPJ ou um nome): quantas notas, quantas na escrita, quantas a importar
e quantas de fora. Código de saída: 0 (foi, ou nada a mandar, ou --sem-enviar) · 1 (a lista não veio, a leitura ou o envio
não foi: vai na próxima rodada) · 2 (configuração, chave recusada, pacote recusado).
"""
import collections
import datetime
import json
import os
import pathlib
import re
import socket
import time
import traceback
import uuid

from . import VERSAO, config, envio
from .entradas import _cnpj_valido, _data, _sem_numeros, agora, dv_da_chave, hoje_local, perguntar
from .fonte_dominio import limites_do_mes
from .log import Registro

OK, TENTAR_DE_NOVO, NAO_ADIANTA = 0, 1, 2
MODELOS = ('55', '65')
PARTE_LANCADA = 0.8        # o mês já importado: esta parte das notas do modelo na escrita, pela chave
PARTE_DEPOIS = 0.2         # depois do dia 21 do mês seguinte (o prazo da apuração), basta esta
DIA_DO_PRAZO = 21
POUCAS = 5                 # o punhado de um modelo que não entrou, num mês em que o resto entrou
LIMITE_FORA = 1000         # o da função (LIMITES_CATALOGO.fora): mais que isso num mês, a importação não acabou
LIMITE_XML = 200           # quantos XML a ponte lê por empresa e mês; das outras, a venda vai como "não sei"
LIMITE_EMPRESAS = 100      # por pacote (a função aceita 300)
POR_VEZ = 100              # chaves por consulta
AUTORIZADA = ('100', '150')
# o CFOP (sem o primeiro dígito) que conta como venda: a mesma lista do ponte/consultas/saidas_cfop.sql
VENDA = ({101, 103, 105, 107, 109, 111, 113, 116, 118, 122, 401, 402}                       # produção
         | {102, 104, 106, 108, 110, 112, 114, 115, 117, 119, 120, 123, 403, 404, 405}      # revenda
         | set(range(651, 657)))                                                           # combustível
_CHAVE = re.compile(r'\d{6}[0-9A-Z]{12}\d{26}')
_MES = re.compile(r'20\d{2}-(0[1-9]|1[0-2])')


# ---------------------------------------------------------------- pedaços puros

def documento(v):
    return re.sub(r'[^0-9A-Z]', '', str(v or '').upper())


def chave_da_empresa(bruta, cnpj):
    """A chave, se é de uma NF-e ou NFC-e emitida por este CNPJ (o dígito verificador confere) — senão, None."""
    ch = str(bruta or '').strip().upper()
    if not _CHAVE.fullmatch(ch) or ch[6:20] != cnpj or ch[20:22] not in MODELOS or dv_da_chave(ch[:43]) != int(ch[43]):
        return None
    return ch


def notas_do_catalogo(linhas, cnpj, ini, fim):
    """{chave: emissão (date)} das notas de saída da empresa no mês, sem as canceladas (a marca ou o evento do mês)."""
    notas, canceladas = {}, set()
    for l in linhas:
        ch = chave_da_empresa(l.get('chave'), cnpj)
        if ch is None:
            continue
        tipo = int(l.get('tipo') or 0)
        if tipo == 3 or str(l.get('cancelada') or '0').strip() in ('1', 'S', 'True'):
            canceladas.add(ch)
        if tipo == 2:
            em = _data(l.get('emissao'))
            if em is not None and ini <= em <= fim:
                notas[ch] = em
    return {ch: em for ch, em in notas.items() if ch not in canceladas}


def importado(mes, hoje):
    """A parte das notas do modelo que tem de estar na escrita pro mês contar como já importado."""
    ano, m = (int(x) for x in mes.split('-'))
    prazo = datetime.date(ano + (m == 12), m % 12 + 1, DIA_DO_PRAZO)
    return PARTE_DEPOIS if hoje > prazo else PARTE_LANCADA


def separar(notas, escrita, parte):
    """As notas que não estão na escrita, em dois conjuntos: (as que ficaram pra trás, as que esperam a importação)."""
    total, faltam = collections.Counter(), collections.defaultdict(set)
    for ch in notas:
        total[ch[20:22]] += 1
        if ch not in escrita:
            faltam[ch[20:22]].add(ch)
    n_total = sum(total.values())
    geral = n_total > 0 and (n_total - sum(len(x) for x in faltam.values())) / n_total >= parte
    fora, espera = set(), set()
    for modelo, chs in faltam.items():
        lancada = (total[modelo] - len(chs)) / total[modelo]
        if (lancada >= parte and lancada > 0) or (len(chs) <= POUCAS and geral):
            fora |= chs
        else:
            espera |= chs
    if len(fora) > LIMITE_FORA:      # nota demais pra trás: a importação ainda não acabou
        return set(), fora | espera
    return fora, espera


def classificar(bruto, chave):
    """True (venda), False (outra saída), None (não dá pra saber) ou 'nao_vale' (não autorizada ou cancelada: não é nota)."""
    from . import nfe
    from .notas.xml import abrir
    try:
        b = abrir(bruto)
    except Exception:
        return None
    m = re.search(rb'<(?:\w+:)?protNFe\b.*?<(?:\w+:)?cStat>\s*(\d+)\s*<', b, re.S)
    cstat = m.group(1).decode() if m else None
    try:
        n = nfe.ler(b)
    except Exception:
        return 'nao_vale' if cstat and cstat not in AUTORIZADA else None
    if str(n.get('chave') or '').upper() != chave:
        return None                  # o XML ligado ao catálogo é de outra nota
    d = n.get('doc') or {}
    if cstat is not None and cstat not in AUTORIZADA or d.get('status') in ('cancelada', 'denegada'):
        return 'nao_vale'
    if cstat is None:
        return None
    cfops = [int(i['cfop']) for i in n.get('itens') or [] if str(i.get('cfop') or '').isdigit()]
    return d.get('tp_nf') in (1, None) and any(c % 1000 in VENDA for c in cfops)


def pacotes(empresas, rodada):
    return [{'versao': 1, 'tipo': 'catalogo', 'rodada': rodada, 'empresas': empresas[i:i + LIMITE_EMPRESAS]}
            for i in range(0, len(empresas), LIMITE_EMPRESAS)]


# ---------------------------------------------------------------- a Domínio

class FonteCatalogoDominio:
    """As consultas catalogo_*.sql e a empresas.sql, pela conexão ODBC da ponte. A conexão que o servidor encerra (o -308 do
    SQL Anywhere, na leitura longa de 23/12/2026) é aberta de novo e a consulta vai mais uma vez."""

    def __init__(self, conexao, pasta_consultas=None, conectar=None):
        from .fonte_dominio import PASTA_CONSULTAS, abrir_odbc
        self._conexao = conexao
        self._pasta = pathlib.Path(pasta_consultas or PASTA_CONSULTAS)
        self._conectar = conectar or abrir_odbc
        self._con = None

    def _uma_vez(self, texto, params):
        if self._con is None:
            self._con = self._conectar(self._conexao)
        cur = self._con.cursor()
        try:
            cur.execute(texto, params) if params else cur.execute(texto)
            nomes = [str(d[0]).lower() for d in (cur.description or ())]
            return [dict(zip(nomes, l)) for l in cur.fetchall()]
        finally:
            try:
                cur.close()
            except Exception:
                pass

    def _rodar(self, arquivo, params=(), chaves=0):
        from .fonte_dominio import a_conferir
        texto = (self._pasta / arquivo).read_text(encoding='utf-8-sig')
        if a_conferir(texto) or not texto.strip():
            raise RuntimeError(f'a consulta {arquivo} ainda está a conferir')
        if chaves:
            texto = texto.replace('__CHAVES__', ', '.join('?' * chaves))
        try:
            return self._uma_vez(texto, list(params))
        except Exception:
            self.fechar()
            return self._uma_vez(texto, list(params))

    def documentos(self):
        """{código: documento} de todas as empresas do Domínio."""
        return {l['codigo']: documento(l.get('documento')) for l in self._rodar('empresas.sql') if l.get('codigo') is not None}

    def catalogo(self, codigo, ini, fim):
        return self._rodar('catalogo_saidas.sql', (codigo, ini, fim))

    def escrita(self, codigo, ini, fim):
        return [l.get('chave') for l in self._rodar('catalogo_escrita.sql', (codigo, ini, fim))]

    def chaves(self, codigo, chs):
        """[(onde, chave)]: S e E = na escrita, com outra data; C = o cancelamento, de qualquer dia."""
        return [(str(l.get('onde') or '').strip(), l.get('chave')) for l in
                self._rodar('catalogo_chaves.sql', (codigo, *chs, *chs, *chs), chaves=len(chs))]

    def xml(self, codigo, chs):
        return [(l.get('chave'), l.get('conteudo')) for l in self._rodar('catalogo_xml.sql', (codigo, *chs), chaves=len(chs))]

    def fechar(self):
        if self._con is not None:
            try:
                self._con.close()
            except Exception:
                pass
            self._con = None


class FonteCatalogoFalsa:
    """A Domínio de mentira, do arquivo do PONTE_CATALOGO_FALSO (os testes montam um por caso):
    {"empresas": {"901": "11222333000181"}, "catalogo": {"901": [{chave, tipo, cancelada?, emissao}]},
     "escrita": {"901": [{chave, emissao}]}, "xml": {"<chave>": "<nfeProc…"}, "erro": ["902"]}"""

    def __init__(self):
        arq = os.environ.get('PONTE_CATALOGO_FALSO')
        d = json.loads(pathlib.Path(arq).read_text(encoding='utf-8')) if arq else {}
        self._d, self._erro = d, {int(x) for x in d.get('erro') or []}

    def _linhas(self, parte, codigo):
        if codigo in self._erro:
            raise RuntimeError('a Domínio de mentira caiu')
        return (self._d.get(parte) or {}).get(str(codigo)) or []

    def documentos(self):
        return {int(k): documento(v) for k, v in (self._d.get('empresas') or {}).items()}

    def catalogo(self, codigo, ini, fim):
        return [l for l in self._linhas('catalogo', codigo) if ini <= _data(l.get('emissao')) <= fim]

    def escrita(self, codigo, ini, fim):
        return [l.get('chave') for l in self._linhas('escrita', codigo) if ini <= _data(l.get('emissao')) <= fim]

    def chaves(self, codigo, chs):
        quais = set(chs)
        return ([('S', l['chave']) for l in self._linhas('escrita', codigo) if l['chave'] in quais]
                + [('C', l['chave']) for l in self._linhas('catalogo', codigo) if l.get('tipo') == 3 and l['chave'] in quais])

    def xml(self, codigo, chs):
        x = self._d.get('xml') or {}
        do_codigo = {l['chave'] for l in self._linhas('catalogo', codigo) if l.get('tipo') == 2}
        return [(ch, x[ch]) for ch in chs if ch in x and ch in do_codigo]

    def fechar(self):
        pass


# ---------------------------------------------------------------- o sistema

def pedir_lista(cfg, reg):
    """([(codigo, [mês, …])], None) — ou (None, status HTTP ou None), com o porquê no log."""
    resposta, status = perguntar(cfg, reg, {'versao': 1, 'tipo': 'catalogo', 'pedir': 'empresas'}, 'catalogo')
    if resposta is None:
        return None, status
    lista, vistos, fora = [], set(), 0
    for e in resposta.get('empresas') or []:
        codigo = e.get('codigo') if isinstance(e, dict) else None
        meses = e.get('meses') if isinstance(e, dict) else None
        if not isinstance(codigo, int) or isinstance(codigo, bool) or codigo < 1 or codigo in vistos or not isinstance(meses, list):
            fora += 1
            continue
        vistos.add(codigo)
        meses = [m for m in dict.fromkeys(meses) if isinstance(m, str) and _MES.fullmatch(m)]
        if meses:
            lista.append((codigo, meses))
    if fora:
        reg(f'catalogo: {fora} empresa(s) da lista fora do formato ou repetida(s) ficaram de fora', 'aviso')
    return lista, None


def _anotar(reg, rotulo, resp):
    """O que a função respondeu: os números, e as recusadas sem as sequências de números (a chave, um CNPJ)."""
    if not isinstance(resp, dict):
        return
    numeros = {k: resp.get(k) for k in ('empresas', 'meses', 'fora', 'novas', 'sairam')}
    if all(isinstance(v, int) and not isinstance(v, bool) for v in numeros.values()):
        reg(f'{rotulo}: {numeros["meses"]} mês(es) de {numeros["empresas"]} empresa(s) gravado(s); de fora da escrita, '
            f'{numeros["fora"]} nota(s), {numeros["novas"]} nova(s); {numeros["sairam"]} saiu(íram) da lista')
    rec = [x for x in (resp.get('recusadas') or []) if isinstance(x, dict)]
    total = resp.get('total_recusadas')
    total = total if isinstance(total, int) and not isinstance(total, bool) and total >= len(rec) else len(rec)
    if total:
        reg(f'{rotulo}: o sistema deixou de fora {total}', 'aviso')
    for x in rec[:30]:
        campo = _sem_numeros(re.sub(r'\s+', ' ', str(x.get('campo') or '')))[:120]
        erro = _sem_numeros(re.sub(r'\s+', ' ', str(x.get('erro') or '')))[:200]
        cod = x.get('codigo')
        reg(f'{rotulo}: recusada — ' + (f'{cod}: ' if isinstance(cod, int) and not isinstance(cod, bool) else '') + f'{campo}: {erro}', 'aviso')


# ---------------------------------------------------------------- a conta de uma empresa num mês

class Leitura:
    """O que já foi lido nesta rodada: a escrita e o catálogo de um código num mês servem pra matriz e pras filiais."""

    def __init__(self, fonte):
        self.fonte, self._escrita, self._catalogo = fonte, {}, {}

    def escrita(self, codigos, mes):
        chaves = set()
        for c in codigos:
            if (c, mes) not in self._escrita:
                self._escrita[c, mes] = {str(x or '').strip().upper() for x in self.fonte.escrita(c, *limites_do_mes(mes))}
            chaves |= self._escrita[c, mes]
        return chaves

    def catalogo(self, codigos, mes):
        """[(código, linha)]"""
        linhas = []
        for c in codigos:
            if (c, mes) not in self._catalogo:
                self._catalogo[c, mes] = self.fonte.catalogo(c, *limites_do_mes(mes))
            linhas += [(c, l) for l in self._catalogo[c, mes]]
        return linhas


def conferir_mes(leitura, cnpj, do_documento, da_raiz, mes, hoje):
    """{competencia, notas, lancadas, a_importar, fora: [{chave, emissao, venda}]} da empresa no mês."""
    ini, fim = limites_do_mes(mes)
    linhas = leitura.catalogo(do_documento, mes)
    notas = notas_do_catalogo([l for _, l in linhas], cnpj, ini, fim)
    escrita = leitura.escrita(da_raiz, mes) if notas else set()
    parte = importado(mes, hoje)
    fora, espera = separar(notas, escrita, parte)
    # as que iriam pra lista, e o punhado que não diz se o mês foi importado, procuradas de novo pela chave
    por_modelo = collections.Counter(ch[20:22] for ch in espera)
    duvida = sorted(fora | {ch for ch in espera if por_modelo[ch[20:22]] <= POUCAS})
    if duvida:
        achadas, canceladas = set(), set()
        for cod in da_raiz:
            for i in range(0, len(duvida), POR_VEZ):
                for onde, ch in leitura.fonte.chaves(cod, duvida[i:i + POR_VEZ]):
                    (canceladas if onde == 'C' else achadas).add(str(ch or '').strip().upper())
        if achadas or canceladas:
            escrita = escrita | achadas
            notas = {ch: em for ch, em in notas.items() if ch not in canceladas or ch in escrita}
            fora, espera = separar(notas, escrita, parte)
    # o XML das de fora: a que não foi autorizada não é nota, e a que não é venda vai dita
    venda = {}
    if fora:
        de_quem = {}
        for cod, l in linhas:
            ch = str(l.get('chave') or '').strip().upper()
            if ch in fora and int(l.get('tipo') or 0) == 2:
                de_quem.setdefault(ch, cod)
        por_codigo = collections.defaultdict(list)
        for ch in sorted(fora, key=lambda c: (notas[c], c))[:LIMITE_XML]:
            por_codigo[de_quem.get(ch, do_documento[0])].append(ch)
        for cod, chs in por_codigo.items():
            for i in range(0, len(chs), POR_VEZ):
                for ch, bruto in leitura.fonte.xml(cod, chs[i:i + POR_VEZ]):
                    ch = str(ch or '').strip().upper()
                    if ch in fora:
                        venda[ch] = classificar(bruto, ch)
        invalidas = {ch for ch, v in venda.items() if v == 'nao_vale'}
        fora -= invalidas
        notas = {ch: em for ch, em in notas.items() if ch not in invalidas}
    lista = [{'chave': ch, 'emissao': notas[ch].isoformat(), 'venda': venda.get(ch)} for ch in sorted(fora, key=lambda c: (notas[c], c))]
    return {'competencia': mes, 'notas': len(notas), 'lancadas': len(notas) - len(fora) - len(espera), 'a_importar': len(espera), 'fora': lista}


# ---------------------------------------------------------------- a rodada

def rodar(sem_enviar=False, falso=False, etapa=False, registro=None):
    base = config.pasta()
    cfg = config.carregar()
    reg = registro or Registro(base / 'logs', segredos=cfg.segredos())

    precisa = list(config.CAMPOS_SISTEMA) + ([] if falso else list(config.CAMPOS_DOMINIO))
    if not cfg.existe or cfg.erro_leitura or cfg.falta(precisa):
        falta = cfg.falta(precisa) if cfg.existe and not cfg.erro_leitura else ['config.ini']
        if etapa:
            reg('catalogo: a etapa da conferência do catálogo não roda (falta no config.ini: ' + ', '.join(falta) + ')')
            return OK
        reg('catalogo: a configuração não deixa rodar; falta: ' + ', '.join(falta), 'erro')
        return NAO_ADIANTA
    pode_mandar = not sem_enviar
    if falso and pode_mandar and not config.endereco_local(cfg.valor('sistema', 'url')):
        if etapa:
            reg('catalogo: com a Domínio de mentira, a conferência só vai pra um sistema de mentira (endereço local): só conto')
            pode_mandar = False
        else:
            reg('catalogo: --falso só manda pra um sistema de mentira (endereço local); use --falso --sem-enviar', 'erro')
            return NAO_ADIANTA

    hoje = hoje_local()
    inicio = agora()
    reg(f'catalogo: rodada {VERSAO}, {hoje:%d/%m/%Y}' + (' — Domínio de mentira' if falso else '')
        + ('' if pode_mandar else ' — sem enviar'))
    lista, status = pedir_lista(cfg, reg)
    if lista is None:
        return NAO_ADIANTA if status in (401, 403) else TENTAR_DE_NOVO
    if not lista:
        reg('catalogo: nenhuma empresa a conferir — nada a fazer')
        return OK
    reg(f'catalogo: {len(lista)} empresa(s), {sum(len(m) for _, m in lista)} mês(es) a ler')

    fonte = FonteCatalogoFalsa() if falso else FonteCatalogoDominio(cfg.valor('dominio', 'conexao'))
    codigo, empresas = OK, []
    soma = collections.Counter()
    t_total = time.monotonic()
    try:
        docs = fonte.documentos()
        leitura = Leitura(fonte)
        for cod, meses in lista:
            cnpj = docs.get(cod) or ''
            if not _cnpj_valido(cnpj):
                reg(f'catalogo {cod}: sem o CNPJ no Domínio — fica de fora', 'aviso')
                continue
            do_documento = [cod] + sorted(c for c, d in docs.items() if d == cnpj and c != cod)
            da_raiz = [cod] + sorted(c for c, d in docs.items() if c != cod and d[:8] == cnpj[:8] and _cnpj_valido(d))
            t0, lidos = time.monotonic(), []
            for mes in meses:
                try:
                    m = conferir_mes(leitura, cnpj, do_documento, da_raiz, mes, hoje)
                except Exception as e:
                    reg(f'catalogo {cod}: a leitura de {mes} deu erro ({type(e).__name__})', 'erro')
                    codigo = max(codigo, TENTAR_DE_NOVO)
                    continue
                lidos.append(m)
                soma.update({'notas': m['notas'], 'lancadas': m['lancadas'], 'a_importar': m['a_importar'], 'fora': len(m['fora']),
                             'venda': sum(1 for n in m['fora'] if n['venda'] is True)})
            if lidos:
                empresas.append({'codigo': cod, 'meses': lidos})
                reg(f'catalogo {cod}: ' + '; '.join(f'{m["competencia"]}: {m["notas"]} nota(s), {m["lancadas"]} na escrita'
                                                    + (f', {m["a_importar"]} a importar' if m['a_importar'] else '')
                                                    + (f', {len(m["fora"])} DE FORA' if m['fora'] else '') for m in lidos)
                    + f' ({time.monotonic() - t0:.1f} s)')
    except Exception as e:
        onde = traceback.extract_tb(e.__traceback__)[-1]
        reg(f'catalogo: a rodada parou: {type(e).__name__} em {pathlib.Path(onde.filename).name}:{onde.lineno}', 'erro')
        return TENTAR_DE_NOVO
    finally:
        try:
            fonte.fechar()
        except Exception:
            pass
    reg(f'catalogo: {soma["notas"]} nota(s) no catálogo, {soma["lancadas"]} na escrita, {soma["a_importar"]} a importar e '
        f'{soma["fora"]} de fora ({soma["venda"]} de venda), em {time.monotonic() - t_total:.0f} s')
    if not pode_mandar:
        reg('catalogo: sem enviar — nada foi mandado')
        return codigo
    if not empresas:
        return codigo

    from .notas.sistema import EnvioNotas
    env = EnvioNotas(cfg.valor('sistema', 'url'), cfg.valor('sistema', 'chave_publica'), cfg.valor('sistema', 'chave_ponte'), reg)
    rodada = {'id': str(uuid.uuid4()), 'inicio': inicio, 'maquina': socket.gethostname()[:60], 'ponte': VERSAO}
    lote = pacotes(empresas, rodada)
    for k, pac in enumerate(lote, 1):
        rotulo = f'catalogo: pacote {k} de {len(lote)} ({len(pac["empresas"])} empresa(s))'
        r = env.mandar(json.dumps(pac, ensure_ascii=False, separators=(',', ':')).encode('utf-8'), rotulo)
        if r == envio.FOI:
            _anotar(reg, rotulo, env.ultima_resposta)
            continue
        return NAO_ADIANTA if r in (envio.RECUSADO, envio.CONFIG) else TENTAR_DE_NOVO
    return codigo


def etapa(falso=False, sem_enviar=False, registro=None):
    """A etapa da conferência do catálogo no fim do `py -3 -m ponte rodar`: um erro aqui vai pro log e não muda a rodada dos
    totais."""
    try:
        rodar(sem_enviar=sem_enviar, falso=falso, etapa=True, registro=registro)
    except Exception as e:
        if registro is not None:
            registro(f'catalogo: a etapa da conferência do catálogo parou ({type(e).__name__}) — a rodada dos totais segue como foi', 'erro')
