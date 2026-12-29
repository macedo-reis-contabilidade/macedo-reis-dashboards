"""Os XML das NFS-e tomadas e prestadas no Drive da empresa (09/12/2026, o pedido da Thalia e o "vai" do Samuel:
"arquivar no drive dentro do setor fiscal e apenas dar o caminho no sistema").

    py -3 -m ponte nfse xml        manda agora os XML que esperam no PC — sem perguntar ao Ambiente Nacional

A rodada das NFS-e (ponte/nfse.py) guarda o XML de cada nota — a tomada e a prestada — que o sistema acabou de receber
em C:\\ponte-dominio\\nfse\\xml\\<id da empresa no sistema>\\<chave>.xml e, no fim, manda os que esperam: de uma empresa
por pedido, até 25 por pedido. A função `ponte` os põe na pasta da empresa no Drive (a do cadastro) › FISCAL › NFS-E
TOMADAS (a prestada, NFS-E PRESTADAS: o tipo da nota no sistema decide) › o mês da emissão (a cancelada em CANCELADAS) e
diz ao sistema onde cada um ficou, pra tela mostrar o caminho. O que ela
confirmou sai do PC. O que não foi (a empresa sem a pasta do Drive no cadastro, o sistema ou o Drive fora) espera a
rodada seguinte, até 60 dias; depois disso, sai do PC (o log diz quantos). Um erro aqui não muda o código de saída da
rodada.

    {"versao": 1, "tipo": "nfse", "xml": "arquivar", "cliente_id", "arquivos": [{"chave", "xml" (base64)}]}
      → 200 {"gravado": true, "feitas", "sem_nota", "recusadas"}  saem do PC as feitas, as sem nota no sistema e as recusadas
      → 200 {"gravado": false, "motivo"}                        a empresa sem a pasta do Drive: ficam, e a empresa espera
      → 4xx da função (o JSON com o `erro`)                       o pedido recusado: o lote sai do PC (o log diz quantos)
      → 5xx, sem resposta, o 4xx de quem está na frente da função (o Cloudflare: o "HTTP 409 — error code: 1001" de
        10/12/2026, que até a 0.11.0 apagava o lote)             o sistema ou o Drive fora: duas tentativas a mais e, sem
                                                                  ir, para aqui; o resto vai na próxima rodada
O log diz só os números (nunca a chave, o CNPJ, o nome ou o id da empresa inteiro).

Uma rodada das NFS-e por vez neste PC (a Trava, abaixo): a de mão, a das 7h e a de um pedido de leitura do Domínio (a
mesma etapa no fim) não rodam juntas — duas ao mesmo tempo mandariam o mesmo XML duas vezes pro Drive e gravariam o
estado uma por cima da outra. A que chega com outra rodando não roda (o log diz), e o que falta vai na próxima.
"""
import base64
import collections
import json
import os
import pathlib
import re
import time

from . import config, envio
from .nfse_xml import RX_CHAVE_NFSE

PASTA = 'xml'
POR_PEDIDO = 25                     # o da função (LIMITES_XML.arquivos)
BYTES_POR_PEDIDO = 4 * 1024 * 1024  # em base64; a função aceita até 6 MB de XML
MAX_BYTES = 1024 * 1024             # cada XML (o da função)
DIAS = 60
TEMPO = 120                         # o prazo de cada pedido: a função sobe cada XML no Drive antes de responder
MAX_PEDIDOS = 600                   # por rodada (até 15 mil XML)
RX_CLI = re.compile(r'[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}')
RX_CHAVE = RX_CHAVE_NFSE            # a do leitor (ponte/nfse_xml.py): com letras no código desde 08/12/2026

OK, TENTAR_DE_NOVO, NAO_ADIANTA = 0, 1, 2
TRAVA = 'rodando.trava'
TRAVA_VELHA = 2 * 3600              # a trava sem sinal de vida há 2 horas é de uma rodada que caiu (o PC desligou no meio)


class Ocupado(Exception):
    """Outra rodada das NFS-e está rodando neste PC."""


class Trava:
    """Uma rodada das NFS-e por vez neste PC: o arquivo nfse\\rodando.trava, criado com exclusividade. A rodada mostra que
    segue viva tocando nele (tocar(), a cada empresa, pacote e pedido dos XML); a trava sem sinal de vida há 2 horas é de
    uma rodada que caiu sem soltar, e vale de novo."""

    def __init__(self, base):
        self.arquivo = pathlib.Path(base) / 'nfse' / TRAVA
        self.presa = False

    def prender(self):
        """Prende a trava; com outra rodada viva, Ocupado."""
        self.arquivo.parent.mkdir(parents=True, exist_ok=True)
        for _ in range(2):
            try:
                fd = os.open(self.arquivo, os.O_CREAT | os.O_EXCL | os.O_WRONLY)
            except FileExistsError:
                try:
                    viva = time.time() - self.arquivo.stat().st_mtime < TRAVA_VELHA
                except OSError:
                    viva = False                # sumiu entre um passo e outro: tenta de novo
                if viva:
                    raise Ocupado()
                try:
                    self.arquivo.unlink()
                except OSError:
                    pass
                continue
            with os.fdopen(fd, 'w', encoding='utf-8') as f:
                f.write(f'{os.getpid()} {time.strftime("%Y-%m-%dT%H:%M:%S")}\n')
            self.presa = True
            return self
        raise Ocupado()

    def tocar(self):
        if self.presa:
            try:
                os.utime(self.arquivo, None)
            except OSError:
                pass

    def soltar(self):
        if self.presa:
            self.presa = False
            try:
                self.arquivo.unlink()
            except OSError:
                pass


def pasta_da_fila(base):
    return base / 'nfse' / PASTA


def guardar(base, cliente_id, xmls):
    """Guarda na fila os XML de uma empresa ({chave: bytes}). → quantos guardou."""
    if not xmls or not RX_CLI.fullmatch(str(cliente_id or '')):
        return 0
    p = pasta_da_fila(base) / cliente_id
    p.mkdir(parents=True, exist_ok=True)
    n = 0
    for ch, bruto in xmls.items():
        if not RX_CHAVE.fullmatch(str(ch or '')) or not isinstance(bruto, (bytes, bytearray)) or not bruto or len(bruto) > MAX_BYTES:
            continue
        tmp = p / f'{ch}.tmp'
        tmp.write_bytes(bytes(bruto))
        os.replace(tmp, p / f'{ch}.xml')
        n += 1
    return n


def pendentes(base):
    """{cliente_id: [os arquivos, na ordem da chave]} — só as pastas e os nomes da fila."""
    raiz = pasta_da_fila(base)
    if not raiz.is_dir():
        return {}
    out = {}
    for d in sorted(raiz.iterdir()):
        if d.is_dir() and RX_CLI.fullmatch(d.name):
            arqs = sorted(a for a in d.glob('*.xml') if RX_CHAVE.fullmatch(a.stem))
            if arqs:
                out[d.name] = arqs
    return out


def _apagar(arqs):
    for a in arqs:
        try:
            a.unlink()
        except FileNotFoundError:
            pass
    for d in {a.parent for a in arqs}:
        try:
            if d.is_dir() and not any(d.iterdir()):
                d.rmdir()
        except OSError:
            pass


def apagar_velhos(base, reg, dias=DIAS):
    """O XML que espera há mais de `dias` sai do PC (a empresa que nunca ganhou a pasta do Drive no cadastro)."""
    limite = time.time() - dias * 86400
    velhos = []
    for arqs in pendentes(base).values():
        for a in arqs:
            try:
                if a.stat().st_mtime < limite:
                    velhos.append(a)
            except OSError:
                pass
    if velhos:
        _apagar(velhos)
        reg(f'nfse: {len(velhos)} XML esperavam o Drive há mais de {dias} dias e saíram do PC', 'aviso')
    return len(velhos)


def lotes(arqs):
    """Os pedidos de uma empresa: [(arquivos, [{chave, xml}])], até POR_PEDIDO e BYTES_POR_PEDIDO cada."""
    saida, atual, corpo, tam = [], [], [], 0
    for a in arqs:
        try:
            bruto = a.read_bytes()
        except OSError:
            continue
        if not bruto or len(bruto) > MAX_BYTES:
            continue
        b64 = base64.b64encode(bruto).decode('ascii')
        if atual and (len(atual) >= POR_PEDIDO or tam + len(b64) > BYTES_POR_PEDIDO):
            saida.append((atual, corpo))
            atual, corpo, tam = [], [], 0
        atual.append(a)
        corpo.append({'chave': a.stem, 'xml': b64})
        tam += len(b64)
    if atual:
        saida.append((atual, corpo))
    return saida


def _envio(cfg, reg):
    from .receita.sistema import EnvioReceita
    env = EnvioReceita(cfg.valor('sistema', 'url'), cfg.valor('sistema', 'chave_publica'), cfg.valor('sistema', 'chave_ponte'), reg)
    env.tempo = None if os.environ.get('PONTE_TIMEOUT') else TEMPO
    return env


def mandar(cfg, base, reg, env=None, trava=None):
    """Manda os XML que esperam (com a Trava da rodada, se ela vier: tocada a cada pedido).
    → {'feitas', 'empresas', 'sem_pasta', 'sem_nota', 'recusadas', 'parou', 'restam'}."""
    from .receita.sistema import sem_chave
    fila = pendentes(base)
    res = collections.Counter()
    res['parou'] = 0
    if not fila:
        return res
    env = env or _envio(cfg, reg)
    esperas = envio._esperas()[:2]
    pedidos = 0
    for cli, arqs in fila.items():
        if res['parou'] or pedidos >= MAX_PEDIDOS:
            break
        rot = f'nfse: XML [{cli[:8]}]'
        foi_algum = False
        for parte, itens in lotes(arqs):
            if pedidos >= MAX_PEDIDOS:
                break
            pedidos += 1
            if trava:
                trava.tocar()
            corpo = json.dumps({'versao': 1, 'tipo': 'nfse', 'xml': 'arquivar', 'cliente_id': cli, 'arquivos': itens},
                               separators=(',', ':')).encode('utf-8')
            for tentativa in range(len(esperas) + 1):
                resultado, status, detalhe = env.uma_vez(corpo)
                if resultado != envio.FALHOU or sem_chave(status, detalhe) or tentativa >= len(esperas):
                    break
                time.sleep(esperas[tentativa])
            if resultado == envio.FOI:
                r = env.ultima_resposta if isinstance(env.ultima_resposta, dict) else {}
                if r.get('gravado') is not True:
                    res['sem_pasta'] += 1          # a empresa sem a pasta do Drive: os XML dela ficam
                    break
                feitas = {str(x) for x in (r.get('feitas') or [])}
                sem_nota = {str(x) for x in (r.get('sem_nota') or [])}
                recusadas = {str(x.get('chave')) for x in (r.get('recusadas') or []) if isinstance(x, dict) and x.get('chave')}
                _apagar([a for a in parte if a.stem in feitas | sem_nota | recusadas])
                res['feitas'] += len(feitas)
                res['sem_nota'] += len(sem_nota)
                res['recusadas'] += len(recusadas)
                foi_algum = foi_algum or bool(feitas)
                continue
            if resultado == envio.RECUSADO and status not in (401, 403):
                _apagar(parte)                      # o pedido fora do contrato: não vai de novo
                res['recusadas'] += len(parte)
                reg(f'{rot}: o sistema recusou {len(parte)} XML (HTTP {status}' + (f' — {_sem_numeros(detalhe)}' if detalhe else '')
                    + ') — saíram do PC', 'aviso')
                continue
            res['parou'] = 1
            if resultado == envio.RECUSADO:
                porque = 'a chave foi recusada — confira a [sistema] chave_ponte'
            elif sem_chave(status, detalhe):
                porque = 'o sistema ainda não tem a chave da ponte'
            elif resultado == envio.CONFIG:
                porque = detalhe or 'a configuração não deixa mandar'
            else:
                porque = (f'HTTP {status}' if status else 'sem resposta') + (f' — {_sem_numeros(detalhe)}' if detalhe else '')
            reg(f'{rot}: não foi ({porque}) — os XML que faltam vão na próxima rodada', 'erro')
            break
        if foi_algum:
            res['empresas'] += 1
    res['restam'] = sum(len(a) for a in pendentes(base).values())
    partes = [f"{res['feitas']} no Drive ({res['empresas']} empresa(s))"]
    if res['sem_pasta']:
        partes.append(f"{res['sem_pasta']} empresa(s) sem a pasta do Drive no cadastro (os XML delas esperam no PC)")
    if res['sem_nota']:
        partes.append(f"{res['sem_nota']} sem a nota no sistema (saíram do PC)")
    if res['recusadas']:
        partes.append(f"{res['recusadas']} recusado(s)")
    partes.append(f"{res['restam']} esperando no PC")
    reg('nfse: XML — ' + ', '.join(partes), 'aviso' if res['parou'] or res['sem_pasta'] or res['recusadas'] else 'info')
    return res


def _sem_numeros(texto, n=200):
    t = re.sub(r'\d[\d./-]{4,}\d', '…', str(texto or ''))
    return re.sub(r'\s+', ' ', t).strip()[:n]


def rodar():
    """`py -3 -m ponte nfse xml`: manda os XML que esperam no PC, sem perguntar ao Ambiente Nacional."""
    from .log import Registro
    base = config.pasta()
    cfg = config.carregar()
    reg = Registro(base / 'logs', segredos=cfg.segredos())
    if not cfg.existe or cfg.erro_leitura or cfg.falta(list(config.CAMPOS_SISTEMA)):
        reg('nfse: a configuração não deixa mandar os XML (o [sistema] do config.ini)', 'erro')
        return NAO_ADIANTA
    trava = Trava(base)
    try:
        trava.prender()
    except Ocupado:
        reg('nfse: outra rodada das NFS-e está rodando neste PC — os XML vão nela (ou na próxima)', 'aviso')
        return TENTAR_DE_NOVO
    except OSError as e:
        reg(f'nfse: a trava das NFS-e não abriu ({type(e).__name__}) — os XML vão na próxima rodada', 'erro')
        return TENTAR_DE_NOVO
    try:
        apagar_velhos(base, reg)
        if not pendentes(base):
            reg('nfse: nenhum XML esperando no PC')
            return OK
        res = mandar(cfg, base, reg, trava=trava)
        return TENTAR_DE_NOVO if res['parou'] else OK
    finally:
        trava.soltar()
