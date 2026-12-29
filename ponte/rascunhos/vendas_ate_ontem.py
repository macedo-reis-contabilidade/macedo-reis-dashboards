"""Rascunho (29/12/2026, a fila docs/FILA-CODE-2026-12-28-VENDAS-ATE-ONTEM.md), fora da ponte: a venda do mês até ontem de
cada empresa pelo catálogo da Domínio Atendimento, sem esperar a importação das notas pra escrita fiscal.

O catálogo não guarda o valor da nota nem a hora em que ela entrou: o valor, a situação e o que diz se é venda saem do
XML guardado no próprio servidor, só um pedaço depois de cada marca (o vendas_ate_ontem_notas.sql), e a data de entrada é
a do download do XML (o DATA_BAIXADO, só o dia). A conta das 68 empresas das filas de 23/12 (a lista do numeracao.py, as
mesmas posições): em 10 e 11/2026, a venda do catálogo ÷ a receita de mercadorias da escrita (o faturamento.sql da
ponte, antes de tirar as devoluções), e o tempo que a nota leva pra chegar. A nota de outubro que o catálogo já não tem
com o XML vale pela escrita, pela chave (o vendas_ate_ontem_escrita.sql). E o vendas_ate_ontem.sql, a consulta que
rodaria todo dia na ponte, é medida num mês e numa semana do escritório inteiro e conferida com esta conta.

Só lê o Domínio, pela conexão da ponte (a classe Dominio do saidas_cfop.py, com a volta da conexão do notas_fora.py). Tudo
o que é das empresas fica em C:\\ponte-dominio\\fiscal\\vendas-ate-ontem\\: o indice.html, um <código>.csv por empresa e o
que foi lido (leitura.pickle, gravado antes da conta, pra rodar de novo sem o Domínio, com o --dos-guardados). A pasta
C:\\ponte-dominio\\fiscal\\numeracao\\ só é lida (a lista das empresas e, pra conferir o valor, o XML que o notas_fora.py
guardou). Na tela, só contagens, percentuais, dias e meses: nunca o nome, o código, o CNPJ, uma nota, uma chave ou um
valor em reais.

    py -3 ponte\\rascunhos\\vendas_ate_ontem.py [--dos-guardados] [--hoje AAAA-MM-DD]

Fora das horas das tarefas da ponte (6h50 às 7h20, 8h20 às 9h): dentro delas, para antes da próxima consulta (saída 1).
"""
import argparse
import collections
import datetime
import html
import pathlib
import pickle
import re
import statistics
import sys
import time
from decimal import Decimal

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[2]))

from ponte.rascunhos import notas_fora as NF  # noqa: E402
from ponte.rascunhos import numeracao as N  # noqa: E402
from ponte.rascunhos.saidas_cfop import Dominio, Parar, br_data, br_num, dec, escrever_csv, limites  # noqa: E402

AQUI = pathlib.Path(__file__).resolve().parent
CONSULTAS = AQUI.parent / 'consultas'
PASTA = pathlib.Path(r'C:\ponte-dominio\fiscal\vendas-ate-ontem')
GUARDADOS = PASTA / 'leitura.pickle'
PARCIAL = PASTA / 'leitura-parcial.pickle'
MESES = ('2026-10', '2026-11')        # o item 3
DEZEMBRO = '2026-12'
DIAS_RITMO = 14                       # o ritmo dos últimos 14 dias (o item 5)
SEMANA = 7
ZERO = Decimal(0)
CENTAVO = Decimal('0.01')
AUTORIZADA = NF.AUTORIZADA
VENDA = NF.VENDA
BATE = (Decimal(99), Decimal(101))
PERTO = (Decimal(95), Decimal(105))


# ================================================================================================ pedaços puros

def pedaco(v, padrao):
    """O que vem antes do '<' no pedaço do XML; None quando o pedaço não é o da marca (o LOCATE deu 0)."""
    m = re.match(padrao, str(v or ''))
    return m.group(1) if m else None


def valor_do_vnf(v):
    s = pedaco(v, r'^\s*(\d+(?:\.\d+)?)\s*</vNF>')
    return Decimal(s) if s is not None else None


def ler_nota(l):
    """A linha do vendas_ate_ontem_notas.sql vira {tipo, cancelada, emissao, baixado, com_xml, valor, autorizada, venda,
    lida}: lida = o XML estava lá e os pedaços se leram."""
    em, bx = l.get('emissao'), l.get('baixado')
    em = em.date() if isinstance(em, datetime.datetime) else em
    bx = bx.date() if isinstance(bx, datetime.datetime) else bx
    com_xml = int(l.get('com_xml') or 0) == 1 and int(l.get('excluido') or 0) == 0
    out = {'tipo': int(l.get('tipo') or 0), 'cancelada': int(l.get('cancelada') or 0) == 1, 'emissao': em,
           'baixado': bx, 'com_xml': com_xml, 'valor': None, 'autorizada': None, 'venda': None, 'lida': False}
    if not com_xml or out['tipo'] != 2:
        return out
    valor = valor_do_vnf(l.get('vnf'))
    cstat = pedaco(l.get('cstat'), r'^(\d{3})<')
    tpnf = pedaco(l.get('tpnf'), r'^([0-9])<')
    fin = pedaco(l.get('finnfe'), r'^([0-9])<')
    cfop = pedaco(l.get('cfop'), r'^(\d{4})<')
    out['valor'] = valor
    out['lida'] = valor is not None and cstat is not None
    out['autorizada'] = cstat in AUTORIZADA if cstat is not None else None
    out['tpnf'], out['fin'], out['cfop'] = tpnf, fin, cfop
    return out


def e_venda(n, modelo):
    """A regra sem o XML: autorizada e, na NF-e, tpNF 1, finNFe 1 e o primeiro CFOP de venda (a NFC-e é sempre venda)."""
    if not n['lida'] or not n['autorizada']:
        return False
    if modelo == '65':
        return True
    return n.get('tpnf') == '1' and n.get('fin') == '1' and n.get('cfop') is not None and int(n['cfop']) % 1000 in VENDA


def faixa_da_chegada(dias):
    if dias is None:
        return 'sem a data'
    if dias < 0:
        return 'antes da emissão'
    if dias == 0:
        return 'no mesmo dia'
    if dias == 1:
        return 'em 1 dia'
    if dias <= 3:
        return 'em 2 a 3 dias'
    if dias <= 7:
        return 'em 4 a 7 dias'
    return 'depois disso'


FAIXAS_CHEGADA = ('no mesmo dia', 'em 1 dia', 'em 2 a 3 dias', 'em 4 a 7 dias', 'depois disso', 'antes da emissão',
                  'sem a data')


def classe_da_conta(pcts, so_catalogo=()):
    """pcts: {mês: % ou None (sem receita no mês)}; so_catalogo: os meses sem receita na escrita e com venda no catálogo
    (contam como acima). Devolve a classe da empresa no item 3. O percentual vale com uma casa, como a tela mostra."""
    vs = [v.quantize(Decimal('0.1')) for v in pcts.values() if v is not None]
    if not vs and not so_catalogo:
        return 'sem_receita'
    if not so_catalogo and all(BATE[0] <= v <= BATE[1] for v in vs):
        return 'bate' if len(vs) == len(pcts) else 'bate_um_mes'
    if not so_catalogo and all(PERTO[0] <= v <= PERTO[1] for v in vs):
        return 'perto'
    abaixo = any(v < PERTO[0] for v in vs)
    acima = bool(so_catalogo) or any(v > PERTO[1] for v in vs)
    if abaixo and acima:
        return 'misto'
    return 'abaixo' if abaixo else 'acima'


ROTULO_CONTA = {'bate': 'bate com a escrita', 'bate_um_mes': 'bate com a escrita (só um mês com receita)',
                'perto': 'conferir', 'acima': 'conferir', 'misto': 'conferir', 'abaixo': 'só parte das notas chega',
                'sem_catalogo': 'só parte das notas chega', 'sem_receita': 'conferir'}


def pct(a, b):
    return (Decimal(a) / Decimal(b) * 100) if b else None


def p1(v):
    return '—' if v is None else f'{v:.1f}'.replace('.', ',') + '%'


def esc(x):
    return html.escape(str(x))


# ================================================================================================ a leitura

def janelas(hoje):
    """As janelas de leitura: outubro e novembro inteiros e dezembro até hoje (hoje entra só pra ver até onde vai)."""
    out = []
    for m in MESES + (DEZEMBRO,):
        ini, fim = limites(m)
        out.append((m, ini, min(fim, hoje)))
    return out


def ler(dom, grupos, hoje):
    ontem = hoje - datetime.timedelta(days=1)
    L = {'catalogo': {}, 'escrita': {}, 'feitos': set(), 'faturamento': {}, 'contagem': collections.Counter(),
         'hoje': hoje}
    if PARCIAL.exists():
        with open(PARCIAL, 'rb') as f:
            velho = pickle.load(f)
        if velho.get('hoje') == hoje:      # a leitura que parou noutro dia não continua: dezembro iria até dias diferentes
            L = velho
        else:
            print('  a leitura que parou é de outro dia: começo do zero', file=sys.stderr, flush=True)
    antes = collections.Counter(L.get('tempos', {}))     # o tempo da leitura que parou e continuou

    def tempos():
        return dict(antes + collections.Counter(dom.tempos))
    if not L['faturamento']:
        for m, ini, fim in janelas(hoje):
            L['faturamento'][m] = NF.rodar(dom, CONSULTAS / 'faturamento.sql', [ini, min(fim, ontem)], 'faturamento')
    codigos = sorted({c for g in grupos.values() for c in g})
    for i, cod in enumerate(codigos, 1):
        if cod in L['feitos']:
            continue
        t = time.monotonic()
        cat, escr = [], []
        for m, ini, fim in janelas(hoje):
            ls = NF.rodar(dom, AQUI / 'vendas_ate_ontem_notas.sql', [cod, ini, fim], 'catálogo')
            L['contagem']['catálogo'] += len(ls)
            cat += ls
            ls = NF.rodar(dom, AQUI / 'vendas_ate_ontem_escrita.sql', [cod, ini, fim], 'escrita')
            L['contagem']['escrita'] += len(ls)
            escr += ls
        L['catalogo'][cod], L['escrita'][cod] = cat, escr
        L['feitos'].add(cod)
        L['tempos'] = tempos()
        with open(PARCIAL, 'wb') as f:
            pickle.dump(L, f)
        print(f'  código {i} de {len(codigos)}: {time.monotonic() - t:.0f} s', file=sys.stderr, flush=True)
    # o item 4: a consulta do escritório inteiro, num mês (01/12 até ontem) e numa semana (os 7 dias até ontem)
    ini_mes = limites(DEZEMBRO)[0]
    ini_semana = ontem - datetime.timedelta(days=SEMANA - 1)
    for nome, ini in (('agregado_mes', ini_mes), ('agregado_semana', ini_semana)):
        if nome not in L:
            t = time.monotonic()
            L[nome] = NF.rodar(dom, AQUI / 'vendas_ate_ontem.sql', [ini, ontem], nome)
            L[nome + '_s'] = time.monotonic() - t
            L['tempos'] = tempos()
            with open(PARCIAL, 'wb') as f:
                pickle.dump(L, f)
    L['tempos'] = tempos()
    return L


# ================================================================================================ a conta

def notas_da_empresa(e, codigos, L):
    """{chave: nota} das notas de venda e das outras saídas que a empresa emitiu (o CNPJ dela na chave, NF-e ou NFC-e),
    de todos os códigos com o mesmo documento ou a mesma raiz, com o cancelamento (a linha TIPO 3 ou a marca) aplicado.
    Devolve também {chave: a emissão da linha de cancelamento}."""
    notas, canc = {}, {}
    for cod in codigos:
        for l in L['catalogo'].get(cod, []):
            ch = str(l.get('chave') or '').strip().upper()
            pc = N.partes_da_chave(ch)
            if not pc or pc['cnpj'] != e['doc14'] or pc['modelo'] not in ('55', '65'):
                continue
            n = ler_nota(l)
            if n['tipo'] == 3:
                canc[ch] = n['emissao']
                continue
            if n['tipo'] != 2:
                continue
            n['modelo'], n['codigo'] = pc['modelo'], cod
            velha = notas.get(ch)
            if velha is None or (n['lida'] and not velha['lida']):
                if velha is not None:
                    n['cancelada'] = n['cancelada'] or velha['cancelada']
                notas[ch] = n
            elif n['cancelada']:
                velha['cancelada'] = True
    for ch in canc:
        if ch in notas:
            notas[ch]['cancelada'] = True
    for n in notas.values():
        n['venda'] = e_venda(n, n['modelo'])
    return notas, canc


def escrita_da_empresa(codigos, L):
    out = {}
    for cod in codigos:
        for l in L['escrita'].get(cod, []):
            ch = str(l.get('chave') or '').strip().upper()
            v = out.setdefault(ch, {'valor': ZERO, 'faturamento': ZERO, 'venda': ZERO})
            v['valor'] += dec(l.get('valor'))
            v['faturamento'] += dec(l.get('faturamento'))
            v['venda'] += dec(l.get('venda'))
    return out


NOME_CFOP = {'902': 'o retorno da industrialização por encomenda', '124': 'a industrialização para outra empresa',
             '125': 'a industrialização para outra empresa', '922': 'o simples faturamento (a venda pra entrega futura)',
             '929': 'a nota da operação também registrada em ECF',
             'escrita': 'sem o XML no catálogo: os segmentos da escrita sem CFOP de venda'}


def diagnostico(e, codigos, notas, L):
    """O que a escrita conta como receita de mercadorias em 10 e 11/2026 e a conta do catálogo não soma: as notas de saída
    com o faturamento na escrita que estão no catálogo e a regra não vê como venda (pelo primeiro CFOP), as que não estão
    no catálogo (por modelo: o CT-e, 57, a conta não soma) e a receita sem nenhuma nota com chave na escrita."""
    d = {'fat_nao_venda': collections.Counter(), 'fora_do_catalogo': collections.Counter(),
         'fora_do_catalogo_valor': collections.Counter(), 'com_chave': ZERO, 'outro_cnpj': collections.Counter(),
         'outro_cnpj_valor': collections.Counter(), 'outro_mes': ZERO, 'outro_mes_catalogo': ZERO, 'venda_a_mais': ZERO,
         'nao_lancada': 0, 'nao_lancada_valor': ZERO, 'sem_faturamento': 0, 'sem_faturamento_valor': ZERO,
         'cancelada': 0, 'cancelada_valor': ZERO}
    na_escrita, mes_na_escrita = {}, {}           # a escrita inteira lida (10 a 12/2026), pra achar a nota da virada
    linhas = []
    for cod in codigos:
        if cod not in e['codigos']:      # a receita é a dos códigos com o mesmo documento: a filial tem a dela
            continue
        for l in L['escrita'].get(cod, []):
            sai = l.get('saida')
            sai = sai.date() if isinstance(sai, datetime.datetime) else sai
            ch = str(l.get('chave') or '').strip().upper()
            na_escrita[ch] = na_escrita.get(ch, ZERO) + dec(l.get('faturamento'))
            mes_na_escrita.setdefault(ch, N.mes_de(sai))
            linhas.append((l, sai, ch))
    for l, sai, ch in linhas:
        if N.mes_de(sai) not in MESES:
            continue
        fat = dec(l.get('faturamento'))
        if fat <= 0:
            continue
        pc = N.partes_da_chave(ch)
        d['com_chave'] += fat
        if not pc:
            continue
        if pc['cnpj'] != e['doc14']:
            k = 'raiz' if pc['cnpj'][:8] == e['doc14'][:8] else 'outro'
            d['outro_cnpj'][(k, pc['modelo'])] += 1
            d['outro_cnpj_valor'][(k, pc['modelo'])] += fat
            continue
        n = notas.get(ch)
        emitida = N.mes_de(n['emissao']) if n is not None and n['emissao'] else NF.mes_da_chave(ch)
        if emitida != N.mes_de(sai):
            d['outro_mes'] += fat                      # emitida noutro mês (a de 30/09 com saída em 10 também)
            continue
        if n is None:
            d['fora_do_catalogo'][pc['modelo']] += 1
            d['fora_do_catalogo_valor'][pc['modelo']] += fat
        elif n['cancelada']:
            d['cancelada'] += 1
            d['cancelada_valor'] += fat
        elif n['lida'] and not n['venda']:
            d['fat_nao_venda'][(n.get('cfop') or '????')[1:]] += fat
        elif not n['lida'] and fat > dec(l.get('venda')):
            d['fat_nao_venda']['escrita'] += fat - dec(l.get('venda'))   # a nota sem o XML: os segmentos sem CFOP de venda
        elif n['lida'] and n['venda'] and n['valor'] > fat:
            d['venda_a_mais'] += n['valor'] - fat      # a nota de venda com um pedaço que a escrita não conta
    for ch, n in notas.items():                            # o que o catálogo soma e a escrita não tem como receita
        if n['cancelada'] or not n['venda'] or N.mes_de(n['emissao']) not in MESES:
            continue
        if ch not in na_escrita:
            d['nao_lancada'] += 1
            d['nao_lancada_valor'] += n['valor']
        elif mes_na_escrita[ch] != N.mes_de(n['emissao']):
            d['outro_mes_catalogo'] += n['valor']          # emitida num mês, com a saída no outro: o catálogo a põe aqui
        elif na_escrita[ch] <= 0:
            d['sem_faturamento'] += 1
            d['sem_faturamento_valor'] += n['valor']
    return d


def pela_regra(x):
    """A empresa abaixo da escrita em que a maior parte da diferença é a das notas que chegam ao catálogo e a regra do
    primeiro CFOP não conta como venda (a industrialização por encomenda, o simples faturamento): as notas chegam."""
    d = x['diag']
    regra = sum(d['fat_nao_venda'].values(), ZERO)
    resto = sum(d['fora_do_catalogo_valor'].values(), ZERO) + sum(d['outro_cnpj_valor'].values(), ZERO) + max(
        ZERO, sum(x['receita'][m] for m in MESES) - d['com_chave'])
    return regra > resto


def porque_da_empresa(x):
    """Em palavras, pro índice: por que a conta do catálogo não bate com a escrita."""
    d, rec = x['diag'], sum(x['receita'][m] for m in MESES)
    if not rec:
        return ''
    partes = []
    for cf, v in d['fat_nao_venda'].most_common():
        if v / rec >= Decimal('0.01'):
            nome = (f'as notas {NOME_CFOP["escrita"]}' if cf == 'escrita' else
                    f'as notas com o primeiro CFOP x{cf} ({NOME_CFOP.get(cf, "não é venda pela regra")})')
            partes.append(f'{nome}, que a escrita conta como receita: {p1(pct(v, rec))} da receita')
    for mo, v in d['fora_do_catalogo_valor'].most_common():
        if v / rec >= Decimal('0.01'):
            nome = {'57': 'os CT-e (transporte), que esta conta não soma', '55': 'NF-e que não chegaram ao catálogo',
                    '65': 'NFC-e que não chegaram ao catálogo'}.get(mo, f'notas do modelo {mo}')
            partes.append(f'{nome}: {d["fora_do_catalogo"][mo]} nota(s), {p1(pct(v, rec))} da receita')
    for (k, mo), v in d['outro_cnpj_valor'].most_common():
        if v / rec >= Decimal('0.01'):
            quem = 'de outro estabelecimento da mesma raiz' if k == 'raiz' else 'de outro emitente (a nota avulsa, a de produtor)'
            partes.append(f'notas modelo {mo} na escrita com a chave {quem}: {d["outro_cnpj"][(k, mo)]} nota(s), '
                          f'{p1(pct(v, rec))} da receita')
    if d['nao_lancada_valor'] / rec >= Decimal('0.005'):
        partes.append(f'notas de venda no catálogo que não estão na escrita (não importadas): {d["nao_lancada"]} nota(s), '
                      f'o catálogo soma {p1(pct(d["nao_lancada_valor"], rec))} da receita a mais')
    if d['sem_faturamento_valor'] / rec >= Decimal('0.005'):
        partes.append(f'notas de venda que a escrita tem com acumulador que não é de faturamento: '
                      f'{d["sem_faturamento"]} nota(s), {p1(pct(d["sem_faturamento_valor"], rec))} da receita')
    if d['venda_a_mais'] / rec >= Decimal('0.01'):
        partes.append(f'notas de venda com uma parte que a escrita não conta como receita (outro CFOP na mesma nota, '
                      f'o IPI, o frete): o catálogo soma {p1(pct(d["venda_a_mais"], rec))} da receita a mais')
    if d['cancelada_valor'] / rec >= Decimal('0.01'):
        partes.append(f'notas canceladas no catálogo que estão na escrita: {d["cancelada"]} nota(s), '
                      f'{p1(pct(d["cancelada_valor"], rec))} da receita')
    if (d['outro_mes'] + d['outro_mes_catalogo']) / rec >= Decimal('0.01'):
        partes.append(f'notas emitidas num mês e com a saída no outro: {p1(pct(d["outro_mes"], rec))} da receita na '
                      f'escrita, {p1(pct(d["outro_mes_catalogo"], rec))} no catálogo')
    sem = rec - d['com_chave']
    if sem / rec >= Decimal('0.01'):
        partes.append(f'receita lançada sem nota com chave na escrita (em resumo, cupom ou outro documento): '
                      f'{p1(pct(sem, rec))}')
    return '; '.join(partes)


def ontem_da_conta(hoje):
    """O último dia de dezembro que a conta usa: ontem, e nunca depois de 31/12 (o rascunho mede dezembro de 2026)."""
    return min(hoje - datetime.timedelta(days=1), limites(DEZEMBRO)[1])


def analisar(lista, grupos, L, hoje, xml_guardado=None):
    ontem = ontem_da_conta(hoje)
    rel = collections.Counter()
    tempo_chegada = collections.defaultdict(list)       # (mês, modelo): [dias]
    chegada = collections.Counter()                      # (mês, modelo, faixa)
    canc_dias = collections.Counter()                    # os dias da emissão da nota até a da linha de cancelamento
    nao_venda = collections.Counter()                    # (mês, modelo, venda|outra): quantas; e o valor
    nao_venda_valor = collections.Counter()
    empresas = []
    for e in lista:
        cods = grupos[e['posicao']]
        notas, canc = notas_da_empresa(e, cods, L)
        escrita = escrita_da_empresa(cods, L)
        for ch, em in canc.items():
            if ch in notas and notas[ch]['emissao'] and em:
                canc_dias[(em - notas[ch]['emissao']).days] += 1
        receita = {m: sum((dec(l.get('receita_mercadorias')) for l in L['faturamento'].get(m, [])
                           if l['codigo'] in set(e['codigos'])), ZERO) for m in MESES + (DEZEMBRO,)}
        por_mes = {m: {'valor': ZERO, 'notas': 0, 'pela_escrita': 0, 'valor_pela_escrita': ZERO, 'sem_valor': 0,
                       'nao_lida': 0, 'no_catalogo': 0} for m in MESES}
        dias = collections.defaultdict(lambda: {'quantas': 0, 'soma': ZERO})   # (dia, modelo) das vendas
        ultima = None
        for ch, n in notas.items():
            if n['cancelada'] or not n['emissao']:
                continue
            mes = N.mes_de(n['emissao'])
            if n['com_xml'] and not n['lida']:
                rel['xml_nao_lido'] += 1
            if n['venda']:
                ultima = max(ultima, n['emissao']) if ultima else n['emissao']
                dias[(n['emissao'], n['modelo'])]['quantas'] += 1
                dias[(n['emissao'], n['modelo'])]['soma'] += n['valor']
                if mes in ('2026-11', DEZEMBRO):
                    d = (n['baixado'] - n['emissao']).days if n['baixado'] else None
                    chegada[(mes, n['modelo'], faixa_da_chegada(d))] += 1
                    if d is not None:
                        tempo_chegada[(mes, n['modelo'])].append(d)
            if n['lida'] and n['autorizada'] and mes in ('2026-11', DEZEMBRO) and n['emissao'] <= ontem:
                k = 'venda' if n['venda'] else 'outra'
                nao_venda[(mes, n['modelo'], k)] += 1
                nao_venda_valor[(mes, n['modelo'], k)] += n['valor']
            if mes not in MESES:
                continue
            pm = por_mes[mes]
            pm['no_catalogo'] += 1
            if n['lida']:
                if n['venda']:
                    pm['valor'] += n['valor']
                    pm['notas'] += 1
                if n['venda'] and ch in escrita:
                    rel['comparadas_escrita'] += 1
                    if abs(escrita[ch]['valor'] - n['valor']) < CENTAVO:
                        rel['iguais_escrita'] += 1
            elif n['com_xml']:
                pm['nao_lida'] += 1
            elif ch in escrita:           # sem o XML: o valor dos segmentos da escrita com CFOP de venda (a mesma regra)
                if escrita[ch]['venda'] > 0:
                    pm['valor'] += escrita[ch]['venda']
                    pm['valor_pela_escrita'] += escrita[ch]['venda']
                    pm['notas'] += 1
                pm['pela_escrita'] += 1
            else:
                pm['sem_valor'] += 1
        diag = diagnostico(e, cods, notas, L)
        pcts = {m: pct(por_mes[m]['valor'], receita[m]) if receita[m] > 0 else None for m in MESES}
        so_catalogo = [m for m in MESES if receita[m] <= 0 and por_mes[m]['valor'] > 0]
        tem_catalogo = any(por_mes[m]['no_catalogo'] for m in MESES)
        classe = classe_da_conta(pcts, so_catalogo)
        if classe != 'sem_receita' and not tem_catalogo:
            classe = 'sem_catalogo'
        for m in MESES:
            rel[f'pela_escrita_{m}'] += por_mes[m]['pela_escrita']
            rel[f'sem_valor_{m}'] += por_mes[m]['sem_valor']
            rel[f'nao_lida_{m}'] += por_mes[m]['nao_lida']
            rel[f'valor_pela_escrita_{m}'] += por_mes[m]['valor_pela_escrita']
            rel[f'valor_catalogo_{m}'] += por_mes[m]['valor']
        dia_nov = datetime.date(2026, 11, min(ontem.day, 30))
        dez = sum((v['soma'] for (d, _), v in dias.items() if N.mes_de(d) == DEZEMBRO and d <= ontem), ZERO)
        dez_n = sum(v['quantas'] for (d, _), v in dias.items() if N.mes_de(d) == DEZEMBRO and d <= ontem)
        nov_mesmos = sum((v['soma'] for (d, _), v in dias.items() if N.mes_de(d) == '2026-11' and d <= dia_nov), ZERO)
        de_ritmo = ontem - datetime.timedelta(days=DIAS_RITMO - 1)
        ritmo = sum((v['soma'] for (d, _), v in dias.items() if de_ritmo <= d <= ontem), ZERO) / DIAS_RITMO
        faltam = max(0, (limites(DEZEMBRO)[1] - ontem).days)
        empresas.append({'e': e, 'pcts': pcts, 'so_catalogo': so_catalogo, 'classe': classe, 'por_mes': por_mes, 'receita': receita,
                         'dias': dias, 'ultima': ultima, 'dez': dez, 'dez_n': dez_n, 'nov_mesmos': nov_mesmos,
                         'dif': (pct(dez, nov_mesmos) - 100) if nov_mesmos else None,
                         'projecao': dez + ritmo * faltam, 'notas': notas, 'diag': diag})
    # o item 1.3: o valor do <vNF> lido no servidor contra o do XML inteiro que o notas_fora.py guardou
    conf = collections.Counter()
    if xml_guardado:
        valores, por_chave = {}, {}
        for x in empresas:
            for ch, n in x['notas'].items():
                if n['lida']:
                    valores[ch], por_chave[ch] = n['valor'], n
        for ch, b in xml_guardado.items():
            if ch not in valores:
                continue
            c = NF.classificar(b, ch)
            if c.get('situacao') == 'ilegivel' or c.get('valor') is None:
                conf['ilegivel'] += 1
                continue
            mes = NF.mes_da_chave(ch)
            conf[f'comparadas_{mes}'] += 1
            if abs(c['valor'] - valores[ch]) < CENTAVO:
                conf[f'iguais_{mes}'] += 1
            n = por_chave[ch]
            if not n['cancelada'] and c.get('situacao') == 'autorizada':
                k = (n['modelo'], 'venda' if c['venda'] else 'outra', 'venda' if n['venda'] else 'outra')
                conf[('regra',) + k] += 1
                conf[('regra_valor',) + k] += c['valor']
    return {'rel': rel, 'empresas': empresas, 'chegada': chegada, 'tempo_chegada': tempo_chegada,
            'canc': canc_dias, 'nao_venda': nao_venda, 'nao_venda_valor': nao_venda_valor, 'conf': conf}


def conferir_agregado(A, L, hoje):
    """O vendas_ate_ontem.sql (o escritório inteiro, um mês) contra a conta nota a nota destas empresas, por empresa: as
    mesmas notas e a mesma soma."""
    agg = collections.defaultdict(lambda: [0, ZERO])
    for l in L.get('agregado_mes', []):
        a = agg[l['codigo']]
        a[0] += int(l.get('quantas') or 0)
        a[1] += dec(l.get('soma'))
    ontem_ = ontem_da_conta(hoje)
    out = collections.Counter()
    for x in A['empresas']:
        q = sum(v['quantas'] for (d, _), v in x['dias'].items() if N.mes_de(d) == DEZEMBRO and d <= ontem_)
        s = sum((v['soma'] for (d, _), v in x['dias'].items() if N.mes_de(d) == DEZEMBRO and d <= ontem_), ZERO)
        aq = sum(agg[c][0] for c in x['e']['codigos'])
        as_ = sum((agg[c][1] for c in x['e']['codigos']), ZERO)
        if q == 0 and aq == 0:
            out['sem_venda_nos_dois'] += 1
        elif q == aq and abs(s - as_) < CENTAVO:
            out['iguais'] += 1
        else:
            out['diferentes'] += 1
            out['dif_notas'] += abs(q - aq)
    return out


# ================================================================================================ o PC

CSS = N.CSS + ' .bate{background:#e3f4e8} .conferir{background:#fff4dc} .parte{background:#fde2e1}'


def escrever(A, lida_em, hoje):
    ontem = ontem_da_conta(hoje)
    for velho in PASTA.glob('*.csv'):
        velho.unlink()
    linhas, rotulos = [], collections.Counter()
    for x in sorted(A['empresas'], key=lambda x: (-x['dez'], x['e']['posicao'])):
        e = x['e']
        cod = e['codigos'][0]
        rot = ROTULO_CONTA[x['classe']]
        if x['classe'] == 'abaixo' and pela_regra(x):
            rot = 'conferir'
        cls = {'bate com a escrita': 'bate', 'conferir': 'conferir'}.get(rot, 'parte')
        rotulos[rot] += 1
        porque = ' · '.join(f'{N.mm(m)}: {p1(x["pcts"][m])}' for m in MESES)
        if x['classe'] == 'sem_catalogo':
            porque = 'tem receita na escrita e nenhuma nota de venda no catálogo'
        elif x['classe'] == 'sem_receita':
            porque = 'sem receita de mercadorias na escrita em 10 e 11/2026'
        if x['classe'] not in ('bate', 'sem_receita') and porque_da_empresa(x):
            porque += ' · ' + porque_da_empresa(x)
        dias = sorted((k, v) for k, v in x['dias'].items() if datetime.date(2026, 11, 1) <= k[0] <= ontem)
        if dias:
            escrever_csv(PASTA / f'{cod}.csv', ['dia', 'modelo', 'quantas notas', 'soma'],
                         [[br_data(d), {'55': 'NF-e', '65': 'NFC-e'}[mo], v['quantas'], br_num(v['soma'], 2)]
                          for (d, mo), v in dias])
        link = f'<a href="{esc(cod)}.csv">{esc(cod)}.csv</a>' if dias else '—'
        linhas.append(
            f'<tr><td>{esc(e["razao"] or "—")}<br><span class="nota">código {esc(", ".join(map(str, e["codigos"])))}'
            f'</span></td><td class="n">{N.reais(x["dez"])}<br><span class="nota">{x["dez_n"]} nota(s)</span></td>'
            f'<td class="n">{N.reais(x["nov_mesmos"])}</td><td class="n">{p1(x["dif"])}</td>'
            f'<td class="n">{N.reais(x["receita"]["2026-11"])}</td><td class="n">{N.reais(x["projecao"])}</td>'
            f'<td class="{cls}">{esc(rot)}<br><span class="nota">{esc(porque)}</span></td>'
            f'<td>{br_data(x["ultima"]) if x["ultima"] else "—"}</td><td>{link}</td></tr>')
    dia_nov = datetime.date(2026, 11, min(ontem.day, 30))
    h = ['<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>A venda do mês até ontem</title>'
         f'<style>{CSS}</style></head><body><h1>A venda de dezembro até ontem ({br_data(ontem)}), pelo catálogo</h1>',
         f'<p class="nota">Gerado em {esc(lida_em)} pelo vendas_ate_ontem.py (a fila de 28/12/2026), com o que o Domínio '
         'tinha nessa hora. Só no PC. Nada foi importado nem mudado no Domínio.</p>',
         '<h2>O que é</h2><ul>'
         '<li>O sistema só sabe quanto uma empresa vendeu no mês depois que o Fiscal importa as notas pra escrita, já no '
         'mês seguinte. Mas as notas de venda que a empresa emite (NF-e e NFC-e) chegam ao <b>catálogo da Domínio '
         'Atendimento</b> durante o mês, quase todas no mesmo dia ou no dia seguinte. Esta lista soma essas notas: é a '
         f'venda de 01/12 até ontem, {br_data(ontem)}.</li>'
         '<li>Entra a nota que a própria empresa emitiu, autorizada, não cancelada e de venda: a NFC-e sempre; a NF-e de '
         'venda (as remessas, transferências e devoluções ficam de fora). O valor é o total da nota.</li>'
         f'<li>"Novembro nos mesmos dias" é a mesma conta, de 01/11 a {br_data(dia_nov)}. "Novembro pela escrita" é a '
         'receita de mercadorias que a escrita fiscal tem do mês inteiro. "Dezembro inteiro no ritmo" é o que já vendeu '
         f'mais a média por dia dos últimos {DIAS_RITMO} dias vezes os dias que faltam pro fim do mês.</li>'
         '<li><b>A conta vale?</b> Em outubro e novembro, a soma do catálogo foi comparada com a receita de mercadorias '
         'da escrita. "Bate com a escrita": as duas iguais (de 99% a 101%) nos meses com receita. "Conferir": perto, mas '
         'não igual (às vezes o catálogo tem mais, porque tem notas de venda que ainda não foram importadas), ou as '
         'notas chegam mas parte da receita é de uma operação que a conta não vê como venda (a industrialização por '
         'encomenda, que vem na nota do retorno; o simples faturamento), ou a empresa não teve receita de mercadorias '
         'nos dois meses. "Só parte das notas chega": o catálogo tem bem menos que a escrita (notas que não chegam ao '
         'catálogo, CT-e, nota de outro emitente, lançamento sem nota): a soma dela não é a venda inteira. Embaixo de '
         'cada uma, o porquê.</li>'
         '<li>Em outubro o catálogo já tinha apagado o XML da maior parte das notas: o valor delas veio da escrita, pela '
         'chave. De novembro em diante, tudo vem do catálogo.</li>'
         '<li>"Catálogo até" é o último dia com nota de venda no catálogo dessa empresa agora.</li></ul>',
         '<table><tr><th>empresa</th><th class="n">dezembro até ontem</th><th class="n">novembro nos mesmos dias</th>'
         '<th class="n">diferença</th><th class="n">novembro inteiro, pela escrita</th>'
         f'<th class="n">dezembro inteiro no ritmo dos últimos {DIAS_RITMO} dias</th><th>a conta vale?</th>'
         f'<th>catálogo até</th><th>CSV (de 01/11 a {br_data(ontem)}: o dia, o modelo, quantas, a soma)</th></tr>',
         *linhas, '</table></body></html>']
    (PASTA / 'indice.html').write_text('\n'.join(h), encoding='utf-8')
    return rotulos


# ================================================================================================ o registro (só contagens)

def mediana(vs):
    return statistics.median(vs) if vs else None


def imprimir(A, L, lista, hoje, ag):
    rel = A['rel']
    print(f'empresas: {len(lista)} · notas do catálogo lidas: {L["contagem"]["catálogo"]} · linhas da escrita: '
          f'{L["contagem"]["escrita"]}')
    t = L.get('tempos', {})
    if t.get('catálogo'):
        print(f'item 1.2: o catálogo com os pedaços do XML, {t["catálogo"]:.0f} s pra {L["contagem"]["catálogo"]} '
              f'linhas: {t["catálogo"] / max(1, L["contagem"]["catálogo"]) * 1000:.1f} s por mil')
    q = sum(int(l.get('quantas') or 0) for l in L.get('agregado_mes', []))
    if q and L.get('agregado_mes_s'):
        print(f'  a consulta do item 4 (o escritório inteiro, com os mesmos pedaços): {q} notas de venda em '
              f'{L["agregado_mes_s"]:.1f} s, {L["agregado_mes_s"] / q * 1000:.2f} s por mil')
    print(f'  o XML lá e os pedaços sem ler: {rel["xml_nao_lido"]}')
    c = A['conf']
    for m in ('2026-10', '2026-11', DEZEMBRO):
        if c[f'comparadas_{m}']:
            print(f'item 1.3 ({N.mm(m)}): o <vNF> do servidor contra o XML inteiro do notas-fora.pickle: '
                  f'{c[f"iguais_{m}"]} de {c[f"comparadas_{m}"]} iguais ao centavo')
    print(f'  ilegíveis no pickle: {c["ilegivel"]} · e contra a escrita (a venda de 10 e 11 com a chave na escrita): '
          f'{rel["iguais_escrita"]} de {rel["comparadas_escrita"]} com o valor contábil igual ao centavo')
    print('item 2: o tempo da emissão até o download do XML (o DATA_BAIXADO), das notas de venda:')
    for m in ('2026-11', DEZEMBRO):
        for mo in ('55', '65'):
            tot = sum(A['chegada'][(m, mo, f)] for f in FAIXAS_CHEGADA)
            if not tot:
                continue
            partes = ' · '.join(f'{f} {p1(pct(A["chegada"][(m, mo, f)], tot))}' for f in FAIXAS_CHEGADA
                                if A['chegada'][(m, mo, f)])
            print(f'  {N.mm(m)} {"NF-e" if mo == "55" else "NFC-e"}: {tot} notas, mediana '
                  f'{mediana(A["tempo_chegada"][(m, mo)])} dia(s) · {partes}')
    ontem = ontem_da_conta(hoje)
    ult = collections.Counter()
    sem = collections.Counter()
    for x in A['empresas']:
        u = x['ultima']
        if u is None:
            sem['nenhuma nota de venda no catálogo'] += 1
        elif N.mes_de(u) != DEZEMBRO:
            sem['nenhuma em dezembro'] += 1
        else:
            ult[u] += 1
    print('  o último dia de emissão com nota de venda no catálogo, por empresa: '
          + ' · '.join(f'{br_data(d)[:5]}: {v}' for d, v in sorted(ult.items(), reverse=True))
          + ' · ' + ' · '.join(f'{k}: {v}' for k, v in sem.items()))
    diarias = collections.Counter()
    for x in A['empresas']:
        dn = {d for (d, _) in x['dias'] if N.mes_de(d) == '2026-11'}
        if len(dn) >= 20:
            u = x['ultima']
            diarias['as que vendem 20 dias ou mais em novembro'] += 1
            diarias['a última até ontem' if u and u >= ontem else
                    'a última nos 7 dias antes de ontem' if u and (ontem - u).days <= 7 else 'a última antes disso'] += 1
    print('  ' + ' · '.join(f'{k}: {v}' for k, v in diarias.items()))
    print('  o cancelamento (a linha TIPO 3): os dias da emissão da nota até a emissão da linha: '
          + ' · '.join(f'{k}: {v}' for k, v in sorted(A['canc'].items())))
    print('item 3: as NF-e autorizadas que não são venda (o tpNF, o finNFe e o primeiro CFOP), em 11 e 12/2026:')
    for m in ('2026-11', DEZEMBRO):
        for mo in ('55', '65'):
            v, o = A['nao_venda'][(m, mo, 'venda')], A['nao_venda'][(m, mo, 'outra')]
            vv, vo = A['nao_venda_valor'][(m, mo, 'venda')], A['nao_venda_valor'][(m, mo, 'outra')]
            if v or o:
                print(f'  {N.mm(m)} {"NF-e" if mo == "55" else "NFC-e"}: venda {v}, outra {o} '
                      f'({p1(pct(vo, vv + vo))} do valor)')
    c = A['conf']
    for mo in ('55', '65'):
        ks = [k for k in c if isinstance(k, tuple) and k[0] == 'regra' and k[1] == mo]
        if ks:
            tot = sum(c[('regra_valor',) + k[1:]] for k in ks)
            print(f'  a regra sem o XML contra o XML inteiro do notas-fora.pickle, {"NF-e" if mo == "55" else "NFC-e"} '
                  '(o XML diz -> a regra diz): ' + ' · '.join(
                      f'{k[2]} -> {k[3]}: {c[k]} ({p1(pct(c[("regra_valor",) + k[1:]], tot))} do valor)' for k in sorted(ks)))
    cl = collections.Counter(x['classe'] for x in A['empresas'])
    print('item 3: a venda do catálogo ÷ a receita de mercadorias, em 10 e 11/2026, por empresa: '
          + ' · '.join(f'{k} {cl[k]}' for k in ('bate', 'bate_um_mes', 'perto', 'abaixo', 'acima', 'misto',
                                                  'sem_catalogo', 'sem_receita')))
    for m in MESES:
        vs = sorted(x['pcts'][m] for x in A['empresas'] if x['pcts'][m] is not None)
        b = collections.Counter()
        for v in vs:
            b['99-101' if BATE[0] <= v <= BATE[1] else '95-105' if PERTO[0] <= v <= PERTO[1] else
              '<95' if v < PERTO[0] else '>105'] += 1
        print(f'  {N.mm(m)}: {len(vs)} empresas com receita · ' + ' · '.join(f'{k} {b[k]}' for k in
                                                                                ('99-101', '95-105', '<95', '>105'))
              + f' · de valor pela escrita (sem o XML): {rel[f"pela_escrita_{m}"]} notas, '
              f'{p1(pct(rel[f"valor_pela_escrita_{m}"], rel[f"valor_catalogo_{m}"]))} do valor · sem valor: '
              f'{rel[f"sem_valor_{m}"]} · com o XML sem ler: {rel[f"nao_lida_{m}"]}')
    dg = collections.defaultdict(collections.Counter)
    for x in A['empresas']:
        rec = sum(x['receita'][m] for m in MESES)
        if not rec:
            continue
        d = x['diag']
        k = x['classe']
        dg[k]['receita'] += rec
        dg[k]['sem chave na escrita'] += rec - d['com_chave']
        for cf, v in d['fat_nao_venda'].items():
            dg[k]['faturamento na escrita, não venda pela regra, ' + (
                'sem o XML: segmentos sem CFOP de venda' if cf == 'escrita' else f'CFOP x{cf}')] += v
        for mo, v in d['fora_do_catalogo_valor'].items():
            dg[k][f'na escrita e fora do catálogo, modelo {mo}'] += v
            dg[k][f'(notas) na escrita e fora do catálogo, modelo {mo}'] += d['fora_do_catalogo'][mo]
        for (q, mo), v in d['outro_cnpj_valor'].items():
            dg[k][f'na escrita com a chave de outro CNPJ ({q}), modelo {mo}'] += v
            dg[k][f'(notas) na escrita com a chave de outro CNPJ ({q}), modelo {mo}'] += d['outro_cnpj'][(q, mo)]
        dg[k]['emitida num mês, saída no outro'] += d['outro_mes']
        dg[k]['venda com uma parte que a escrita não conta (o catálogo soma a mais)'] += d['venda_a_mais']
        dg[k]['venda no catálogo e fora da escrita (o catálogo soma a mais)'] += d['nao_lancada_valor']
        dg[k]['(notas) venda no catálogo e fora da escrita'] += d['nao_lancada']
        dg[k]['venda no catálogo, na escrita sem acumulador de faturamento (o catálogo soma a mais)'] += d['sem_faturamento_valor']
    print('item 3, o porquê (10 e 11/2026, por classe, em % da receita de mercadorias da classe):')
    for k in ('bate', 'bate_um_mes', 'perto', 'abaixo', 'acima', 'misto', 'sem_catalogo'):
        if dg[k]['receita']:
            print(f'  {k}: ' + ' · '.join(f'{n} {p1(pct(v, dg[k]["receita"]))}' if not n.startswith('(') else f'{n} {v}'
                                          for n, v in sorted(dg[k].items()) if n != 'receita' and v))
    print(f'item 4: o vendas_ate_ontem.sql, o escritório inteiro: um mês (01/12 até ontem) {L.get("agregado_mes_s", 0):.1f} s'
          f' ({len(L.get("agregado_mes", []))} linhas) · uma semana {L.get("agregado_semana_s", 0):.1f} s '
          f'({len(L.get("agregado_semana", []))} linhas) · sem o XML no mês: '
          f'{sum(int(l.get("sem_xml") or 0) for l in L.get("agregado_mes", []))}')
    print(f'  contra a conta nota a nota (dezembro, por empresa): iguais {ag["iguais"]} · diferentes {ag["diferentes"]} '
          f'({ag["dif_notas"]} notas de diferença) · sem venda nos dois {ag["sem_venda_nos_dois"]}')
    print('tempo: ' + ' · '.join(f'{k} {v:.0f} s' for k, v in t.items()))


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument('--guardar', action='store_true', help='(sem efeito: a leitura é guardada sempre)')
    ap.add_argument('--dos-guardados', action='store_true')
    ap.add_argument('--hoje', help='AAAA-MM-DD (pros testes; o padrão é hoje)')
    a = ap.parse_args(argv)
    try:
        sys.stdout.reconfigure(encoding='utf-8', errors='replace')   # o pipe do Windows é cp1252
        sys.stderr.reconfigure(encoding='utf-8', errors='replace')
    except Exception:
        pass
    t0 = time.monotonic()
    PASTA.mkdir(parents=True, exist_ok=True)
    with open(N.GUARDADOS, 'rb') as f:
        L_num = pickle.load(f)
    lista = N.as_empresas(L_num)
    grupos = NF.grupos_de_codigos(L_num, lista)
    if a.dos_guardados:
        with open(GUARDADOS, 'rb') as f:
            L = pickle.load(f)
        hoje = L['hoje']
    else:
        hoje = datetime.date.fromisoformat(a.hoje) if a.hoje else datetime.date.today()
        if not N.fora_do_horario():
            print('é a hora das tarefas da ponte: rode depois')
            return 1
        dom = Dominio()
        try:
            L = ler(dom, grupos, hoje)
        except Parar as ex:
            print(ex)
            return 1
        finally:
            dom.fechar()
        L['hoje'] = hoje
        L['lida_em'] = datetime.datetime.now().strftime('%d/%m/%Y %H:%M')
        with open(GUARDADOS, 'wb') as f:      # sempre, antes da conta: uma queda na conta não perde a leitura
            pickle.dump(L, f)
        if PARCIAL.exists():
            PARCIAL.unlink()
    xml = None
    if NF.GUARDADOS.exists():
        with open(NF.GUARDADOS, 'rb') as f:
            xml = pickle.load(f).get('xml')
    A = analisar(lista, grupos, L, hoje, xml)
    ag = conferir_agregado(A, L, hoje)
    rotulos = escrever(A, L.get('lida_em', ''), hoje)
    imprimir(A, L, lista, hoje, ag)
    print(f'o índice: {sum(rotulos.values())} empresas, "a conta vale?" ' + ' · '.join(f'{k}: {v}' for k, v in rotulos.items())
          + f' · CSV: {len(list(PASTA.glob("*.csv")))}')
    print(f'tempo total: {time.monotonic() - t0:.0f} s')
    return 0


if __name__ == '__main__':
    sys.exit(main())
