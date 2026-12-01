"""`py -3 -m ponte dominio pedidos [--falso]` — o pedido de leitura do Domínio fora da hora (30/11/2026, o botão "Ler o
Domínio agora" de Integrações › Domínio).

A tarefa do Windows "Ponte Domínio (pedidos)" roda isto de 5 em 5 minutos, o dia todo. Quase sempre não há pedido: uma
pergunta ao sistema, nenhuma linha no log, e acabou. Com um pedido:
  1. fora das horas das outras tarefas da ponte (JANELAS: de 06h30 às 07h30, a "Ponte Domínio" das 7h; de 08h05 às
     09h00, a "Ponte Receita" das 8h30) e com elas paradas — senão o pedido espera, e a leitura que começar depois dele
     (a das 7h) já o atende, sem ler de novo (quem decide é o sistema);
  2. pega o pedido (o sistema o põe em "lendo");
  3. roda a mesma leitura das 7h (`py -3 -m ponte rodar --meses 14`, com as etapas das notas no fim);
  4. diz ao sistema como terminou: a rodada, o código de saída e, se não foi até o fim, o porquê — sem dado de cliente.

Código de saída: 0 nada a fazer, ou a leitura foi · 1 o sistema não respondeu, ou a leitura não foi até o fim (o que foi
lido vai na próxima) · 2 a configuração não deixa, ou o sistema recusou.

O mesmo aviso (o sistema fora, a configuração, a outra tarefa rodando) vai pro log no máximo uma vez por hora
(pedidos\\estado.json), pra uma queda de internet não encher o log de 5 em 5 minutos.
Pros testes: PONTE_AGORA (AAAA-MM-DDTHH:MM, a hora do PC) e PONTE_TAREFAS_RODANDO (as situações das outras tarefas,
separadas por vírgula; vazio = nenhuma).
"""
import datetime
import http.client
import json
import os
import platform
import re
import subprocess
import time
import urllib.error
import urllib.request

from . import VERSAO, config, envio
from .log import Registro

OK, TENTAR_DE_NOVO, NAO_ADIANTA = 0, 1, 2
# a leitura do pedido é a da tarefa "Ponte Domínio" (instalar.ps1: "py -3 -m ponte rodar --meses 14"), feita agora
MESES = 14
# as horas em que um pedido não começa (a leitura leva uns 15 minutos): as das outras tarefas da ponte
JANELAS = ((datetime.time(6, 30), datetime.time(7, 30)), (datetime.time(8, 5), datetime.time(9, 0)))
AVISO_A_CADA = datetime.timedelta(hours=1)
# o que o sistema mostra na tela quando a leitura não foi até o fim (sem dado de cliente: o log do PC tem o resto)
MENSAGENS = {
    TENTAR_DE_NOVO: 'A leitura não foi até o fim: o Domínio ou o sistema não responderam. O que foi lido vai na próxima leitura.',
    NAO_ADIANTA: 'A ponte do PC não conseguiu ler: a configuração ou a chave precisam ser vistas (o log do PC diz o quê).',
}


class _SemRedirecionar(urllib.request.HTTPRedirectHandler):
    """3xx não é seguido (levaria a chave da ponte pra outro endereço)."""

    def redirect_request(self, *a, **k):
        return None


_ABRIR = urllib.request.build_opener(_SemRedirecionar())


def agora():
    bruto = os.environ.get('PONTE_AGORA')          # pros testes
    if bruto:
        try:
            return datetime.datetime.fromisoformat(bruto)
        except ValueError:
            pass
    return datetime.datetime.now()


def na_janela(momento):
    h = momento.time()
    return any(ini <= h < fim for ini, fim in JANELAS)


def tarefas_rodando():
    """Quantas das outras tarefas da ponte ("Ponte Domínio", "Ponte Receita") estão rodando agora — ou None quando não deu
    pra saber (aí valem só as JANELAS). Pergunta ao Agendador de Tarefas pelo PowerShell; a própria tarefa dos pedidos
    fica de fora. A situação vem em inglês ("Running", "Ready") em qualquer Windows."""
    bruto = os.environ.get('PONTE_TAREFAS_RODANDO')
    if bruto is not None:
        situacoes = [s.strip() for s in bruto.split(',') if s.strip()]
    elif os.name != 'nt':
        return 0
    else:
        comando = ("Get-ScheduledTask -TaskName 'Ponte*' -ErrorAction SilentlyContinue | "
                   "Where-Object { $_.TaskName -notlike '*pedidos*' } | ForEach-Object { [string]$_.State }")
        try:
            r = subprocess.run(['powershell', '-NoProfile', '-NonInteractive', '-Command', comando], capture_output=True,
                               encoding='ascii', errors='replace', timeout=60, stdin=subprocess.DEVNULL)
        except (OSError, subprocess.SubprocessError):
            return None
        if r.returncode != 0:
            return None
        situacoes = [s.strip() for s in (r.stdout or '').splitlines() if s.strip()]
    return sum(1 for s in situacoes if s.lower() == 'running')


def pedir(cfg, extra):
    """Uma conversa com a função `ponte`: (resposta, None, '') — ou (None, status HTTP ou None, o porquê curto)."""
    from .receita.sistema import erro_da_resposta
    chave = cfg.valor('sistema', 'chave_publica')
    cab = {'apikey': chave, 'Authorization': f'Bearer {chave}', 'x-chave': cfg.valor('sistema', 'chave_ponte'),
           'Content-Type': 'application/json'}
    corpo = json.dumps({'versao': 1, 'tipo': 'dominio', **extra}, ensure_ascii=False).encode('utf-8')
    try:
        req = urllib.request.Request(cfg.valor('sistema', 'url'), data=corpo, method='POST', headers=cab)
        with _ABRIR.open(req, timeout=float(os.environ.get('PONTE_TIMEOUT') or 60)) as r:
            resposta = json.loads(r.read().decode('utf-8'))
    except urllib.error.HTTPError as e:
        try:
            detalhe = erro_da_resposta(e.read(2000))
        except Exception:
            detalhe = ''
        return None, e.code, detalhe
    except (urllib.error.URLError, http.client.HTTPException, OSError, ValueError) as e:
        razao = getattr(e, 'reason', e)
        return None, None, razao if isinstance(razao, str) else type(razao).__name__
    if not isinstance(resposta, dict):
        return None, None, 'a resposta veio fora do formato'
    return resposta, None, ''


# ---------------------------------------------------------------- o aviso no máximo uma vez por hora

def _estado(base):
    try:
        e = json.loads((base / 'pedidos' / 'estado.json').read_text(encoding='utf-8'))
        return e if isinstance(e, dict) and isinstance(e.get('avisos'), dict) else {'avisos': {}}
    except (OSError, ValueError):
        return {'avisos': {}}


def _gravar_estado(base, estado):
    pasta = base / 'pedidos'
    try:
        pasta.mkdir(parents=True, exist_ok=True)
        tmp = pasta / 'estado.tmp'
        tmp.write_text(json.dumps(estado, ensure_ascii=False), encoding='utf-8')
        os.replace(tmp, pasta / 'estado.json')
    except OSError:
        pass


def _avisar(base, reg, chave, mensagem, nivel='aviso'):
    estado = _estado(base)
    momento = agora()
    antes = estado['avisos'].get(chave)
    try:
        recente = antes is not None and momento - datetime.datetime.fromisoformat(antes) < AVISO_A_CADA
    except (TypeError, ValueError):
        recente = False
    if recente:
        return
    reg(mensagem, nivel)
    estado['avisos'][chave] = momento.isoformat(timespec='seconds')
    _gravar_estado(base, estado)


def _esquecer_avisos(base, *chaves):
    estado = _estado(base)
    tirar = [c for c in estado['avisos'] if not chaves or c in chaves or any(c.startswith(x + ':') for x in chaves)]
    if tirar:
        for c in tirar:
            estado['avisos'].pop(c, None)
        _gravar_estado(base, estado)


# ---------------------------------------------------------------- a rodada dos pedidos

def _hora(iso):
    try:
        return datetime.datetime.fromisoformat(str(iso).replace('Z', '+00:00')).astimezone().strftime('%Hh%M')
    except (TypeError, ValueError):
        return None


def _porque(status, detalhe):
    return (f'HTTP {status}' if status else 'sem resposta') + (f' — {detalhe}' if detalhe else '')


def _codigo_da_falha(status):
    return TENTAR_DE_NOVO if status is None or status >= 500 else NAO_ADIANTA


def _mandar_fim(cfg, reg, fim):
    esperas = envio._esperas()
    for tentativa in range(len(esperas) + 1):
        resp, status, detalhe = pedir(cfg, fim)
        if resp is not None:
            return True
        if status is not None and 400 <= status < 500:
            reg(f'pedidos: o sistema recusou o fim do pedido ({_porque(status, detalhe)})', 'erro')
            return False
        if tentativa < len(esperas):
            time.sleep(esperas[tentativa])
    reg(f'pedidos: o fim do pedido não foi ({_porque(status, detalhe)}) — o sistema o dá como travado em 90 minutos',
        'erro')
    return False


def rodar(falso=False):
    base = config.pasta()
    cfg = config.carregar()
    reg = Registro(base / 'logs', segredos=cfg.segredos())
    precisa = list(config.CAMPOS_SISTEMA) + ([] if falso else list(config.CAMPOS_DOMINIO))
    if not cfg.existe or cfg.erro_leitura:
        _avisar(base, reg, 'config', f'pedidos: não consegui ler {cfg.arquivo} — os pedidos de leitura esperam', 'erro')
        return NAO_ADIANTA
    falta = cfg.falta(precisa)
    if falta:
        _avisar(base, reg, 'config', 'pedidos: a configuração não deixa olhar os pedidos de leitura; falta: '
                + ', '.join(falta), 'erro')
        return NAO_ADIANTA
    if falso and not config.endereco_local(cfg.valor('sistema', 'url')):
        reg('pedidos: --falso só fala com um sistema de mentira (endereço local)', 'erro')
        return NAO_ADIANTA
    _esquecer_avisos(base, 'config')

    # nas horas das outras tarefas, nem olha: o pedido espera (e a leitura das 7h, que começa depois dele, o atende)
    if na_janela(agora()):
        return OK

    identidade = {'maquina': (platform.node() or '')[:60], 'ponte': VERSAO}
    resp, status, detalhe = pedir(cfg, {'pedido': 'olhar', **identidade})
    if resp is None:
        _avisar(base, reg, f'sistema:{status}', f'pedidos: o sistema não respondeu ao olhar os pedidos de leitura '
                f'({_porque(status, detalhe)}) — olho de novo em 5 minutos', 'aviso')
        return _codigo_da_falha(status)
    _esquecer_avisos(base, 'sistema')
    if not resp.get('pedido'):
        if resp.get('atendido'):
            reg('pedidos: o pedido de leitura já foi atendido pela leitura que começou depois dele — nada a ler de novo')
        return OK

    rodando = tarefas_rodando()
    if rodando:
        _avisar(base, reg, 'tarefas', 'pedidos: há um pedido de leitura, mas outra tarefa da ponte está rodando: ele espera '
                'ela acabar', 'info')
        return OK
    _esquecer_avisos(base, 'tarefas')

    resp, status, detalhe = pedir(cfg, {'pedido': 'pegar', **identidade})
    if resp is None:
        _avisar(base, reg, f'sistema:{status}', f'pedidos: o sistema não respondeu ao pegar o pedido de leitura '
                f'({_porque(status, detalhe)}) — olho de novo em 5 minutos', 'aviso')
        return _codigo_da_falha(status)
    ped = resp.get('pedido')
    pid = ped.get('id') if isinstance(ped, dict) else None
    if not isinstance(pid, str) or not re.fullmatch(r'[0-9a-fA-F-]{36}', pid):
        return OK          # outro pegou, ou foi cancelado no meio
    hora = _hora(ped.get('pedido_em'))
    reg('pedidos: pedido de leitura' + (f' das {hora}' if hora else '') + ': leio o Domínio agora (a mesma leitura das 7h)')

    info = {}
    try:
        from .rodada import rodar as rodar_leitura
        codigo = rodar_leitura(falso=falso, meses=MESES, info=info)
        erro = MENSAGENS.get(codigo) if codigo != OK else None
    except Exception as e:      # a rodada trata o que espera: isto é o inesperado
        codigo, erro = None, f'A ponte parou com um erro ({type(e).__name__}).'
        reg(f'pedidos: a leitura parou: {type(e).__name__}', 'erro')
    if codigo not in (None, OK, TENTAR_DE_NOVO, NAO_ADIANTA):
        erro = erro or f'A ponte terminou com o código {codigo}.'
    fim = {'pedido': 'fim', 'id': pid, 'ok': codigo == OK, 'rodada': info.get('rodada'),
           'codigo': codigo if isinstance(codigo, int) and 0 <= codigo <= 255 else None, 'erro': erro}
    foi = _mandar_fim(cfg, reg, fim)
    reg('pedidos: a leitura do pedido ' + ('terminou' if codigo == OK else f'não foi até o fim (código {codigo})')
        + ('' if foi else ' — e o sistema não ficou sabendo'), 'info' if codigo == OK else 'aviso')
    if codigo == OK:
        return OK
    return codigo if codigo in (TENTAR_DE_NOVO, NAO_ADIANTA) else TENTAR_DE_NOVO
