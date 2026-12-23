"""Rascunho (23/12/2026, a fila docs/FILA-CODE-2026-12-23-NUMERACAO.md), fora da ponte: a numeração das NF-e (modelo
55) e das NFC-e (modelo 65) de cada empresa, por série, de 01/01 a 30/11/2026, pra achar o número que falta no meio da
sequência (a nota que está na SEFAZ e não no Domínio) e a série que parou de entrar, e juntar com as compras contra as
vendas.

Só lê o Domínio, pela conexão da ponte (a classe Dominio do saidas_cfop.py). As empresas são as que têm a
receita_mercadorias (a do ponte/consultas/faturamento.sql) maior que zero em algum mês de 01 a 11/2026, uma por
documento (todos os códigos do mesmo documento juntos), na ordem do menor código: a posição na lista é o nome dela na
tela e no registro. Tudo o que é das empresas fica em C:\\ponte-dominio\\fiscal\\numeracao\\: o indice.html, um
<código>.csv por empresa com furo e, com o --guardar, o que foi lido (pra rodar de novo sem ler o Domínio, com o
--dos-guardados). Na tela, só contagens, percentuais, meses e a posição da empresa: nunca o nome, o código, o CNPJ, um
número de nota, uma chave ou um valor.

    py -3 ponte\\rascunhos\\numeracao.py [--guardar | --dos-guardados]

Fora das horas das tarefas da ponte (6h50 às 7h20, 8h20 às 9h): dentro delas, para antes da próxima empresa (saída 1).
"""
import argparse
import bisect
import collections
import datetime
import html
import pathlib
import pickle
import re
import sys
import time
from decimal import Decimal

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[2]))

from ponte.rascunhos.saidas_cfop import (  # noqa: E402
    AQUI as RASCUNHOS, CONSULTAS, Dominio, Parar, br_data, dec, doc_limpo, escrever_csv, limites, meses_entre, texto)

AQUI = pathlib.Path(__file__).resolve().parent
PASTA = pathlib.Path(r'C:\ponte-dominio\fiscal\numeracao')
GUARDADOS = PASTA / 'leitura.pickle'
DE, ATE = datetime.date(2026, 1, 1), datetime.date(2026, 11, 30)
MESES = meses_entre('2026-01', '2026-11')
MESES_COMPRA = meses_entre('2026-06', '2026-11')      # o item 5
MESES_PAROU = ('2026-10', '2026-11')                   # o item 3: sem nenhuma nota nos dois
MESES_CATALOGO = ('2026-10', '2026-11')                # o item 4: o catálogo ainda guarda o XML
MESES_SERIES = ('2026-03', '2026-09')                  # o item 5: quantas séries de NFC-e
PULO = 5000            # o furo de mais de 5.000 números seguidos não conta como nota que falta (o item 2.3)
JUNTAR_SOLTO = 100     # o número solto logo abaixo da corrida (a data fora de ordem no primeiro) junta com vão até este
MIN_MESES_PAROU = 3    # a série com nota em 3 meses ou mais (o item 3)
SIT_FORA = {2, 3, 4, 5}    # cancelada, cancelada extemporânea, denegada, inutilizada: presentes, sem valor
REGIME_REAL = 1            # EFPARAMETRO_VIGENCIA.RFED_PAR
ZERO = Decimal(0)
HORARIO_PROIBIDO = ((datetime.time(6, 50), datetime.time(7, 20)), (datetime.time(8, 20), datetime.time(9, 0)))


# ================================================================================================ pedaços puros

def fora_do_horario(agora=None):
    """True quando dá pra consultar o Domínio (fora das horas das tarefas da ponte)."""
    h = (agora or datetime.datetime.now()).time()
    return not any(a <= h < b for a, b in HORARIO_PROIBIDO)


def doc14(doc):
    """O documento com 14 posições, como na chave (o CPF ganha os zeros da frente)."""
    d = doc_limpo(doc)
    return d.rjust(14, '0') if d else ''


def serie_de(v):
    """A série como número (a chave tem 3 dígitos: 001 e 1 são a mesma); a que não é número, como texto."""
    s = str(v if v is not None else '').strip()
    return int(s) if s.isdigit() else s.upper()


def partes_da_chave(ch):
    """{'cnpj', 'modelo', 'serie', 'numero'} da chave de 44 (o CNPJ pode ter letras); None se não é uma chave."""
    ch = str(ch or '').strip().upper()
    if len(ch) != 44 or not re.fullmatch(r'[0-9A-Z]{44}', ch) or not ch[20:34].isdigit():
        return None
    return {'cnpj': ch[6:20], 'modelo': ch[20:22], 'serie': int(ch[22:25]), 'numero': int(ch[25:34])}


def mes_de(d):
    return f'{d.year:04d}-{d.month:02d}' if d else None


def mes_seguinte(m):
    a, mm = int(m[:4]), int(m[5:7])
    return f'{a + (mm == 12):04d}-{mm % 12 + 1:02d}'


def pct(a, b):
    return (Decimal(a) / Decimal(b) * 100) if b else None


def p1(v):
    return '—' if v is None else f'{v:.1f}'.replace('.', ',') + '%'


def reais(v):
    s = f'{dec(v).quantize(Decimal("0.01")):,.2f}'
    return 'R$ ' + s.replace(',', '_').replace('.', ',').replace('_', '.')


def mm(m):
    return f'{m[5:7]}/{m[:4]}'


def lista_de_meses(meses):
    return ', '.join(m[5:7] for m in sorted(meses)) + (f'/{sorted(meses)[0][:4]}' if meses else '')


def emitir_corridas(notas):
    """As corridas de uma série, na ordem da emissão: o número que cai pra menos da metade do maior até ali e segue dali
    começa outra (o caixa trocado, a numeração reiniciada). O número baixo solto, que não segue, vai sozinho.
    notas: [(emissao, numero)]; devolve [[numero, …], …]."""
    ordem = sorted(notas)
    corridas, cur, maior, soltas = [], [], 0, []
    for i, (_, n) in enumerate(ordem):
        if cur and n < maior / 2:
            seguinte = ordem[i + 1][1] if i + 1 < len(ordem) else None
            if seguinte is None or seguinte < maior / 2:
                corridas.append(cur)
                cur, maior = [n], n
            else:
                soltas.append([n])
            continue
        cur.append(n)
        maior = max(maior, n)
    if cur:
        corridas.append(cur)
    return corridas + soltas


def furos_da_corrida(nums, pulo=PULO):
    """Os furos de uma corrida: [(do, até, quantas)] com até `pulo` números, e quantos pulos maiores."""
    s = sorted(set(nums))
    furos, pulos = [], 0
    for a, b in zip(s, s[1:]):
        q = b - a - 1
        if q <= 0:
            continue
        if q > pulo:
            pulos += 1
        else:
            furos.append((a + 1, b - 1, q))
    return furos, pulos


def juntar_corridas(corridas):
    """As corridas da mesma série cujas faixas [menor, maior] se cruzam viram uma só (a nota que entrou fora de ordem,
    os dois emissores da mesma série): a SEFAZ não aceita o mesmo número duas vezes, então a faixa que se cruza é a
    mesma numeração."""
    grupos = []
    for c in sorted((sorted(set(c)) for c in corridas if c), key=lambda c: c[0]):
        if grupos and (c[0] <= grupos[-1][-1] or (len(grupos[-1]) == 1 and c[0] - grupos[-1][-1] - 1 <= JUNTAR_SOLTO)):
            # a faixa que se cruza, ou o número solto logo abaixo da seguinte (a data fora de ordem no primeiro)
            grupos[-1] = sorted(set(grupos[-1]) | set(c))
        else:
            grupos.append(c)
    return grupos


def faixas(numeros):
    """[(do, até, quantas)] dos números seguidos."""
    s = sorted(numeros)
    out = []
    for n in s:
        if out and n == out[-1][1] + 1:
            out[-1][1] = n
        else:
            out.append([n, n])
    return [(a, b, b - a + 1) for a, b in out]


def furos_da_serie(notas, pulo=PULO):
    """Os furos de uma série (modelo e série): as corridas (emitir_corridas), as que se cruzam juntas, os vãos de até
    `pulo` números de cada uma, e deles só o número que não está em lugar nenhum da série. Devolve (furos, pulos,
    grupos): furos = [(do, até, quantas)]; pulos = os vãos maiores que `pulo`; grupos = as corridas juntas."""
    grupos = juntar_corridas(emitir_corridas(notas))
    presentes = {n for _, n in notas}
    faltam, pulos = set(), 0
    for g in grupos:
        fs, p = furos_da_corrida(g, pulo)
        pulos += p
        for a, b, _ in fs:
            faltam.update(range(a, b + 1))
    return faixas(faltam - presentes), pulos, grupos


def meses_do_furo(antes, depois):
    """Os meses que o furo atravessa: do mês da nota de antes ao da nota de depois."""
    a, b = mes_de(antes), mes_de(depois)
    if not a or not b:
        return [m for m in (a, b) if m]
    if a > b:   # a nota de antes com a data depois da de depois (fora de ordem): só os dois meses, não os do meio
        return [b, a]
    out, m = [], a
    while m <= b:
        out.append(m)
        m = mes_seguinte(m)
    return out


RESUMO_NOTAS = Decimal('0.5')     # o item 2.4: menos da metade da média de notas dos outros meses
RESUMO_RECEITA = Decimal('0.8')   # e o mesmo tanto de receita: 80% ou mais da média dos outros


def mediana(vs):
    vs = sorted(vs)
    if not vs:
        return ZERO
    k = len(vs) // 2
    return vs[k] if len(vs) % 2 else (vs[k - 1] + vs[k]) / 2


def meses_em_resumo(notas, valores, receita, meses, minimo=3):
    """O item 2.4: os (modelo, mês) lançados em resumo ou em poucos documentos. notas[modelo][mês] = as notas de venda
    (com faturamento) do modelo; valores[modelo][mês] = o faturamento delas; receita[mês] = a receita_mercadorias da
    empresa. Candidato é o modelo com menos da metade da média de notas dos outros meses (com `minimo` outros meses com
    nota, pra média dizer alguma coisa). A receita do mês que nenhuma nota 55 ou 65 explica (a outra espécie, o resumo)
    menos o costume dela vai pros candidatos; o costume é o maior entre a mediana dos outros meses e o menor dos dois
    meses normais (sem candidato) mais perto, antes e depois (a empresa aberta no meio do ano, a filial que passou a
    ser lançada nela). Fica de fora o conjunto de candidatos cujo faturamento no mês (cada modelo só até a média dele:
    a venda grande de um não cobre a falta do outro), mais essa sobra, é o mesmo tanto (80% ou mais) da média deles nos
    outros meses; com mais de um conjunto assim, o que mais se aproxima da média (a sobra é de um modelo só). A NFC-e
    que não entrou baixa as notas e a receita juntas, e fica na conta."""
    sobra = {m: max(dec(receita.get(m)) - sum((dec(valores[x].get(m)) for x in valores), ZERO), ZERO) for m in meses}
    cands, medias = {}, {}
    for m in meses:
        cand, media_v = [], {}
        for x in notas:
            outros = [k for k in meses if k != m and notas[x].get(k)]
            if len(outros) < minimo:
                continue
            media_n = Decimal(sum(notas[x][k] for k in outros)) / len(outros)
            if notas[x].get(m, 0) < media_n * RESUMO_NOTAS:
                cand.append(x)
                media_v[x] = sum((dec(valores[x].get(k)) for k in outros), ZERO) / len(outros)
        cands[m], medias[m] = cand, media_v
    normais = [m for m in meses if not cands[m]]
    fora = set()
    for m in meses:
        cand, media_v = cands[m], medias[m]
        if not cand:
            continue
        costume = mediana([sobra[k] for k in meses if k != m])
        vizinhos = [sobra[k] for k in ([k for k in normais if k < m][-1:] + [k for k in normais if k > m][:1])]
        if vizinhos:
            costume = max(costume, min(vizinhos))
        u = max(sobra[m] - costume, ZERO)
        melhor = None
        for conj in ([cand] if len(cand) == 1 else [cand] + [[x] for x in cand]):
            esperado = sum((media_v[x] for x in conj), ZERO)
            if esperado <= 0:
                continue
            tem = sum((min(dec(valores[x].get(m)), media_v[x]) for x in conj), ZERO) + u
            if tem >= esperado * RESUMO_RECEITA:
                desvio = abs(tem / esperado - 1)
                if melhor is None or desvio < melhor[0]:
                    melhor = (desvio, conj)
        if melhor:
            fora.update((x, m) for x in melhor[1])
    return fora


# ================================================================================================ a leitura

def rodar(dom, arquivo, params, parte):
    """O dom.rodar, conferindo antes de cada consulta a hora das tarefas da ponte."""
    if not fora_do_horario():
        raise Parar('chegou a hora das tarefas da ponte: parei antes da próxima consulta')
    return dom.rodar(arquivo, params, parte)


def ler(dom):
    """Tudo o que o script usa do Domínio, cru, mês a mês: as empresas, o faturamento e as compras, o regime, e as notas
    e o catálogo de cada código das empresas da lista. O tempo de cada parte vai em dom.tempos."""
    L = {'empresas': rodar(dom, RASCUNHOS / 'saidas_cfop_empresas.sql', [], 'empresas'),
         'faturamento': {}, 'compras': {}, 'notas': {}, 'catalogo': {}}
    for m in MESES:
        ini, fim = limites(m)
        L['faturamento'][m] = rodar(dom, CONSULTAS / 'faturamento.sql', [ini, fim], 'faturamento')
    for m in MESES_COMPRA:
        ini, fim = limites(m)
        L['compras'][m] = rodar(dom, CONSULTAS / 'compras.sql', [ini, fim], 'compras')
    L['regime'] = rodar(dom, AQUI / 'numeracao_regime.sql', [ATE], 'regime')
    for cod in codigos_da_lista(L):
        L['notas'][cod], L['catalogo'][cod] = [], []
        for m in MESES:
            ini, fim = limites(m)
            L['notas'][cod] += rodar(dom, AQUI / 'numeracao_notas.sql', [cod, ini, fim], 'notas')
            L['catalogo'][cod] += rodar(dom, AQUI / 'numeracao_catalogo.sql', [cod, ini, fim], 'catálogo')
    return L


def as_empresas(L):
    """[{posicao, doc, doc14, codigos, razao}] das empresas com receita_mercadorias > 0 em algum mês de 01 a 11/2026,
    uma por documento, na ordem do menor código."""
    dados = {l['codigo']: l for l in L['empresas']}
    com_merc = set()
    for ls in L['faturamento'].values():
        for l in ls:
            if dec(l.get('receita_mercadorias')) > 0:
                com_merc.add(l['codigo'])
    por_doc = collections.defaultdict(list)
    for c, l in dados.items():
        d = doc_limpo(l.get('documento'))
        por_doc[d or f'cod{c}'].append(c)
    lista = []
    for d, cods in por_doc.items():
        if any(c in com_merc for c in cods):
            cods = sorted(cods)
            lista.append({'doc': d, 'doc14': doc14(d) if not d.startswith('cod') else '', 'codigos': cods,
                          'razao': str(dados[cods[0]].get('razao') or '').strip()})
    lista.sort(key=lambda e: e['codigos'][0])
    for i, e in enumerate(lista, 1):
        e['posicao'] = i
    return lista


def codigos_da_lista(L):
    return [c for e in as_empresas(L) for c in e['codigos']]


# ================================================================================================ a análise

class Rel:
    """O que vai pro registro: só contagens."""

    def __init__(self, docs=()):
        self.c = collections.Counter()
        self.sit = collections.Counter()
        self.docs = set(docs)
        self.lancadas = {}   # doc14 -> {(modelo, série, número): emissão} lançadas no código de outra empresa da lista


def lancadas_em_outro_codigo(lista, L):
    """As notas com a chave de uma empresa da lista lançadas no código de outra (a filial na matriz): elas estão no
    Domínio, então não faltam; o registro diz quantas."""
    docs = {e['doc14'] for e in lista if e['doc14']}
    doc_do = {c: e['doc14'] for e in lista for c in e['codigos']}
    out = collections.defaultdict(dict)
    for cod, ls in L['notas'].items():
        for l in ls:
            pc = partes_da_chave(l.get('chave'))
            if l.get('livro') == 'S' and pc and pc['cnpj'] in docs and pc['cnpj'] != doc_do.get(cod):
                d = l.get('emissao')
                d = d.date() if isinstance(d, datetime.datetime) else d
                out[pc['cnpj']][(pc['modelo'], pc['serie'], pc['numero'])] = d
    return out


def analisar_empresa(e, L, rel):
    cods = set(e['codigos'])
    # o faturamento, as compras e o regime da empresa
    receita_mes = {m: sum((dec(l.get('receita_mercadorias')) for l in L['faturamento'][m] if l['codigo'] in cods), ZERO)
                   for m in MESES}
    bruta = sum((dec(l.get('receita_bruta')) for m in MESES for l in L['faturamento'][m] if l['codigo'] in cods), ZERO)
    compras_mes = {m: sum((dec(l.get('compras')) for l in L['compras'][m] if l['codigo'] in cods), ZERO)
                   for m in MESES_COMPRA}
    regimes = {l['codigo']: l.get('regime') for l in L['regime']}
    maior = max(e['codigos'], key=lambda c: sum((dec(l.get('receita_mercadorias')) for m in MESES
                                                 for l in L['faturamento'][m] if l['codigo'] == c), ZERO))
    e['regime'] = regimes.get(maior)

    # as notas: uma por (modelo, série, número)
    notas = {}
    for cod in e['codigos']:
        for l in L['notas'].get(cod, []):
            pc = partes_da_chave(l.get('chave'))
            rel.c['linhas'] += 1
            if pc and e['doc14'] and pc['cnpj'] != e['doc14']:
                rel.c['chave_de_outro_cnpj'] += 1
                rel.c['outro_cnpj_mesma_raiz'] += pc['cnpj'][:8] == e['doc14'][:8]
                rel.c['outro_cnpj_na_lista'] += pc['cnpj'] in rel.docs
                if l['livro'] == 'E':
                    rel.c['entrada_propria_outro_cnpj'] += 1
                continue
            modelo = str(l.get('modelo') or '').strip()
            serie, numero = serie_de(l.get('serie')), int(dec(l.get('numero')))
            if not pc and numero <= 0:   # sem a chave e sem o número: não entra na sequência
                rel.c['sem_chave_sem_numero'] += 1
                continue
            if pc:
                rel.c['com_chave'] += 1
                if pc['modelo'] != modelo:
                    rel.c['modelo_diferente'] += 1
                if pc['serie'] != serie or pc['numero'] != numero:
                    rel.c['serie_numero_diferente'] += 1
                modelo, serie, numero = pc['modelo'], pc['serie'], pc['numero']
            else:
                rel.c['sem_chave'] += 1
            emissao = l.get('emissao')
            if isinstance(emissao, datetime.datetime):
                emissao = emissao.date()
            sit = int(l.get('situacao') or 0)
            canc = str(l.get('cancelada') or 'N').upper() == 'S'
            fim = l.get('numero_final')
            nums = [numero]
            venda = l['livro'] == 'S' and sit not in SIT_FORA and not canc
            if fim is not None and int(dec(fim)) > numero:
                rel.c['faixa_venda' if venda else 'faixa_outra'] += 1
                nums = list(range(numero, int(dec(fim)) + 1))
            for n in nums:
                k = (modelo, serie, n)
                nt = notas.get(k)
                if nt is None:
                    nt = notas[k] = {'emissao': emissao, 'livros': set(), 'sits': set(), 'valor': ZERO,
                                     'faixa': False, 'venda': False, 'chave': False}
                nt['faixa'] = nt['faixa'] or (venda and len(nums) > 1)
                nt['chave'] = nt['chave'] or bool(pc)
                nt['emissao'] = min(nt['emissao'], emissao) if nt['emissao'] and emissao else (nt['emissao'] or emissao)
                nt['livros'].add(l['livro'])
                nt['sits'].add('canc' if canc else sit)
                if venda:
                    nt['valor'] += dec(l.get('valor_faturamento')) / len(nums)
                    nt['venda'] = True
    # a nota sem a chave: a série que não é número (em branco, U) vai pra série com chave do mesmo modelo cuja faixa a
    # cobre, quando é uma só, senão fica fora (dita); a com o número fora da faixa das notas com chave da mesma série e
    # sem vizinho (digitado errado) fica fora, dita; a que só continua a numeração fica
    com_chave = collections.defaultdict(list)
    for (mo, se, n), nt in notas.items():
        if nt['chave']:
            com_chave[(mo, se)].append(n)
    faixa_cc = {k: (min(v), max(v)) for k, v in com_chave.items()}
    for k in [k for k, nt in notas.items() if not nt['chave'] and not isinstance(k[1], int)]:
        if not any(sk[0] == k[0] for sk in faixa_cc):   # o modelo sem série com chave: fica como a série dela
            continue
        alvo = [sk for sk, (a, b) in faixa_cc.items() if sk[0] == k[0] and a - PULO <= k[2] <= b + PULO]
        nt = notas.pop(k)
        if len(alvo) == 1 and (alvo[0] + (k[2],)) not in notas:
            notas[alvo[0] + (k[2],)] = nt
            rel.c['sem_chave_serie_texto_ligada'] += 1
        else:
            rel.c['sem_chave_serie_texto_fora'] += 1
    for k in [k for k, nt in notas.items() if not nt['chave']]:
        ab = faixa_cc.get(k[:2])
        if ab and not (ab[0] <= k[2] <= ab[1]) and (k[0], k[1], k[2] - 1) not in notas \
                and (k[0], k[1], k[2] + 1) not in notas:
            del notas[k]
            rel.c['sem_chave_fora_da_faixa'] += 1
    # a série sem nenhuma nota de saída (só a NF-e de entrada própria) não é numeração de venda: fica de fora, dita
    com_saida = {k[:2] for k, nt in notas.items() if nt['venda']}   # uma saída que é venda
    so_entrada = collections.defaultdict(list)
    for k in [k for k in notas if k[:2] not in com_saida]:
        so_entrada[k[:2]].append(k[2])
        del notas[k]
    e['series_so_entrada'] = len(so_entrada)
    e['notas_so_entrada'] = sum(len(v) for v in so_entrada.values())
    e['faltam_so_entrada'] = sum(q for ns in so_entrada.values() for _, _, q in furos_da_corrida(ns)[0])
    # a nota desta empresa lançada no código de outra da lista: presente (está no Domínio), dita
    for k, d in rel.lancadas.get(e['doc14'], {}).items():
        if k not in notas and k[:2] in com_saida:
            notas[k] = {'emissao': d, 'livros': {'X'}, 'sits': set(), 'valor': ZERO, 'faixa': False, 'venda': False,
                        'chave': True}
            rel.c['lancada_no_codigo_de_outra'] += 1
    rel.c['series_so_entrada'] += e['series_so_entrada']
    rel.c['notas_so_entrada'] += e['notas_so_entrada']
    rel.c['faltam_so_entrada'] += e['faltam_so_entrada']
    e['notas'] = len(notas)
    por_modelo = collections.Counter(k[0] for k in notas)
    e['notas_modelo'] = por_modelo
    for nt in notas.values():
        for s in nt['sits']:
            rel.sit[s] += 1
        rel.c['notas'] += 1
        if 'E' in nt['livros']:
            rel.c['entradas_proprias'] += 1
            if 'S' in nt['livros']:
                rel.c['entrada_e_saida_mesmo_numero'] += 1
    # as entradas próprias na sequência do 55: a série com saída também, e o número dentro da faixa das saídas
    saidas_por_serie = collections.defaultdict(list)
    for (mo, se, n), nt in notas.items():
        if 'S' in nt['livros']:
            saidas_por_serie[(mo, se)].append(n)
    for (mo, se, n), nt in notas.items():
        if nt['livros'] == {'E'}:
            s = saidas_por_serie.get((mo, se))
            if s:
                rel.c['entrada_propria_serie_das_saidas'] += 1
                if min(s) < n < max(s):
                    rel.c['entrada_propria_dentro_das_saidas'] += 1

    # o mês em resumo (o item 2.4): (modelo, mês), pelas notas de venda com faturamento e a receita da empresa
    n_mod = collections.defaultdict(collections.Counter)
    v_mod = collections.defaultdict(lambda: collections.defaultdict(Decimal))
    for k, nt in notas.items():
        if nt['venda'] and nt['valor'] > 0:
            n_mod[k[0]][mes_de(nt['emissao'])] += 1
        if nt['venda']:
            v_mod[k[0]][mes_de(nt['emissao'])] += nt['valor']
    for mo in n_mod:
        v_mod[mo]
    e['meses_fora'] = meses_em_resumo(n_mod, v_mod, receita_mes, MESES)
    for k, nt in notas.items():
        if nt['faixa']:
            e['meses_fora'].add((k[0], mes_de(nt['emissao'])))

    # o catálogo: (cnpj, modelo, série, número) -> o que se sabe
    cat = {}
    for cod in e['codigos']:
        for l in L['catalogo'].get(cod, []):
            pc = partes_da_chave(l.get('chave'))
            if not pc or (e['doc14'] and pc['cnpj'] != e['doc14']):
                continue
            k = (pc['modelo'], pc['serie'], pc['numero'])
            c = cat.setdefault(k, {'xml': False, 'cancelada': False, 'importada': False})
            tipo = int(l.get('tipo') or 0)
            rel.c[f'catalogo_tipo_{tipo}'] += 1
            if tipo == 3 or int(l.get('nota_cancelada') or 0) == 1:
                c['cancelada'] = True
            if tipo in (1, 2) and int(l.get('excluido') or 0) == 0 and int(l.get('na_xml_v2') or 0) == 1:
                c['xml'] = True
            if int(l.get('importada') or 0) == 1:
                c['importada'] = True
    e['tem_catalogo'] = bool(cat)

    # as séries, as corridas e os furos
    series = collections.defaultdict(list)
    for (mo, se, n), nt in notas.items():
        series[(mo, se)].append((nt['emissao'] or DE, n))
    valor_mes = collections.defaultdict(lambda: [ZERO, 0])   # (modelo, série, mês) -> [soma, notas]
    for (mo, se, n), nt in notas.items():
        if nt['venda']:
            v = valor_mes[(mo, se, mes_de(nt['emissao']))]
            v[0] += nt['valor']
            v[1] += 1
    furos, e['pulos'], e['corridas'] = [], 0, []
    for (mo, se), ns in series.items():
        emissao_de = {n: d for d, n in ns}
        fs_serie, pulos_serie, grupos = furos_da_serie(ns)
        e['pulos'] += pulos_serie
        rel.c['corridas'] += len(grupos)
        rel.c['series'] += 1
        corridas_da_serie = []
        for i, g in enumerate(grupos, 1):
            datas = [emissao_de[n] for n in g if emissao_de.get(n)]
            corridas_da_serie.append({'modelo': mo, 'serie': se, 'corrida': i, 'presentes': len(g),
                                      'menor': g[0], 'maior': g[-1], 'de': min(datas) if datas else None,
                                      'ate': max(datas) if datas else None, 'pulos': furos_da_corrida(g)[1]})
        pres_ord = sorted(emissao_de)
        for a, b, q in fs_serie:
            k_a, k_d = bisect.bisect_left(pres_ord, a) - 1, bisect.bisect_right(pres_ord, b)
            antes = emissao_de.get(pres_ord[k_a]) if k_a >= 0 else None
            depois = emissao_de.get(pres_ord[k_d]) if k_d < len(pres_ord) else None
            m = mes_de(antes)
            span = meses_do_furo(antes, depois)
            no_cat = sum(1 for n in range(a, b + 1) if (mo, se, n) in cat)
            com_xml = sum(1 for n in range(a, b + 1) if cat.get((mo, se, n), {}).get('xml'))
            canc = sum(1 for n in range(a, b + 1) if cat.get((mo, se, n), {}).get('cancelada'))
            imp = sum(1 for n in range(a, b + 1) if cat.get((mo, se, n), {}).get('importada'))
            media = valor_mes.get((mo, se, m))
            if not media or not media[1]:
                tot = [v for (a2, b2, _), v in valor_mes.items() if (a2, b2) == (mo, se)]
                media = [sum((t[0] for t in tot), ZERO), sum(t[1] for t in tot)]
            vm = (media[0] / media[1]) if media[1] else ZERO
            furos.append({'modelo': mo, 'serie': se, 'de': a, 'ate': b, 'quantas': q, 'antes': antes,
                          'depois': depois, 'mes': m, 'meses': span, 'no_catalogo': no_cat, 'com_xml': com_xml,
                          'canceladas': canc, 'importadas': imp, 'estimativa': vm * q,
                          'fora': any((mo, x) in e['meses_fora'] for x in span)})
        for c in corridas_da_serie:
            fs_c = [f for f in furos if (f['modelo'], f['serie']) == (mo, se) and c['menor'] < f['de']
                    and f['ate'] < c['maior']]
            c['furos'] = sum(1 for f in fs_c if not f['fora'])
            c['faltam'] = sum(f['quantas'] for f in fs_c if not f['fora'])
            c['fora'] = sum(f['quantas'] for f in fs_c if f['fora'])
            e['corridas'].append(c)
    e['furos'] = furos
    conta = [f for f in furos if not f['fora']]
    e['faltam'] = sum(f['quantas'] for f in conta)
    e['faltam_modelo'] = collections.Counter()
    for f in conta:
        e['faltam_modelo'][f['modelo']] += f['quantas']
    e['faltam_fora'] = sum(f['quantas'] for f in furos if f['fora'])
    e['parte'] = pct(e['faltam'], e['notas'] + e['faltam'])
    e['estimativa'] = sum((f['estimativa'] for f in conta), ZERO)
    e['receita'] = sum(receita_mes.values(), ZERO)
    e['receita_bruta'] = bruta
    e['meses_furo'] = sorted({f['mes'] for f in conta if f['mes']})
    # o catálogo dos que faltam (10 e 11/2026) e dos presentes dos mesmos meses
    # o furo entra no item 4 quando atravessa 10 ou 11/2026 (o furo que começa no dia 1º tem o mês de antes)
    falta_cat = [f for f in conta if set(f['meses']) & set(MESES_CATALOGO) and f['mes'] and f['mes'] >= '2026-09']
    e['cat_faltam'] = sum(f['quantas'] for f in falta_cat)
    e['cat_faltam_xml'] = sum(f['com_xml'] for f in falta_cat)
    e['cat_faltam_so'] = sum(f['no_catalogo'] - f['com_xml'] for f in falta_cat)
    e['cat_faltam_canc'] = sum(f['canceladas'] for f in falta_cat)
    e['cat_faltam_importadas'] = sum(f['importadas'] for f in falta_cat)
    pres = [k for k, nt in notas.items() if mes_de(nt['emissao']) in MESES_CATALOGO and 'X' not in nt['livros']]
    e['cat_presentes'] = len(pres)
    e['cat_presentes_no'] = sum(1 for k in pres if k in cat)
    e['cat_presentes_xml'] = sum(1 for k in pres if cat.get(k, {}).get('xml'))

    # a série que parou (o item 3)
    meses_serie = {k: {mes_de(d) for d, _ in v} for k, v in series.items()}
    primeiro = {k: min(v) for k, v in meses_serie.items()}
    pararam = []
    for k, ms in meses_serie.items():
        if len(ms) >= MIN_MESES_PAROU and not (ms & set(MESES_PAROU)):
            ultimo = max(ms)
            trocou = any(k2 != k and k2[0] == k[0] and primeiro[k2] in (ultimo, mes_seguinte(ultimo))
                         and primeiro[k2] > MESES[0] for k2 in meses_serie)
            depois = [m for m in MESES if m > ultimo]
            em_resumo = bool(depois) and all((k[0], m) in e['meses_fora'] for m in depois)
            pararam.append({'modelo': k[0], 'serie': k[1], 'ultimo': ultimo, 'trocou': trocou, 'em_resumo': em_resumo})
    e['pararam'] = sorted(pararam, key=lambda p: (p['ultimo'], p['modelo'], str(p['serie'])))
    e['sem_nota_no_fim'] = not any(meses_serie[k] & set(MESES_PAROU) for k in meses_serie)
    e['series_65'] = {m: len({k for k, ms in meses_serie.items() if k[0] == '65' and m in ms}) for m in MESES_SERIES}

    # as compras contra as vendas (o item 5)
    venda6 = sum((receita_mes[m] for m in MESES_COMPRA), ZERO)
    compra6 = sum(compras_mes.values(), ZERO)
    e['compra_venda'] = pct(compra6, venda6)
    e['compra_sem_venda'] = venda6 <= 0 and compra6 > 0    # o caso extremo de compra maior que a venda
    e['compra_maior'] = e['compra_sem_venda'] or (e['compra_venda'] is not None and e['compra_venda'] > 100)
    e['compra_maior_todo_mes'] = all(compras_mes[m] > receita_mes[m] for m in MESES_COMPRA)
    e['parou'] = [p for p in e['pararam'] if not p['em_resumo']]   # a que passou a entrar em resumo não conta
    e['a_conferir'] = bool((e['parte'] is not None and e['parte'] >= 1) or e['faltam'] >= 20 or e['parou'])
    return e


# ================================================================================================ os arquivos (só no PC)

def nome_furo(f):
    return 'mês lançado em resumo ou em poucos documentos: não conta' if f['fora'] else 'furo'


def cat_furo(f):
    if not f['no_catalogo']:
        return 'não'
    if f['no_catalogo'] == f['quantas']:
        s = 'sim'
    else:
        s = f'em parte ({f["no_catalogo"]} de {f["quantas"]})'
    extras = []
    if f['com_xml']:
        extras.append(f'{f["com_xml"]} com o XML')
    if f['canceladas']:
        extras.append(f'{f["canceladas"]} cancelada(s) segundo o catálogo')
    return s + (f' · {", ".join(extras)}' if extras else '')


def escrever_csv_empresa(e):
    linhas = []
    for f in sorted(e['furos'], key=lambda f: (f['modelo'], str(f['serie']), f['de'])):
        linhas.append([f['modelo'], texto(f['serie']), f['de'], f['ate'], f['quantas'],
                       f'{br_data(f["antes"])} a {br_data(f["depois"])}', cat_furo(f), nome_furo(f),
                       mm(f['mes']) if f['mes'] else ''])
    escrever_csv(PASTA / f'{e["codigos"][0]}-series.csv',
                 ['modelo', 'série', 'corrida (a numeração reiniciada é outra)', 'números presentes', 'o menor',
                  'o maior', 'a primeira emissão', 'a última emissão', 'furos', 'números que faltam',
                  'em mês de resumo (não contam)', f'pulos de mais de {PULO} números (não contam)'],
                 [[c['modelo'], texto(c['serie']), c['corrida'], c['presentes'], c['menor'], c['maior'],
                   br_data(c['de']), br_data(c['ate']), c['furos'], c['faltam'], c['fora'], c['pulos']]
                  for c in sorted(e['corridas'], key=lambda c: (c['modelo'], str(c['serie']), c['corrida']))])
    escrever_csv(PASTA / f'{e["codigos"][0]}.csv',
                 ['modelo', 'série', 'do número', 'até o número', 'quantas', 'entre que dias (emissão)',
                  'no catálogo', 'o que é', 'mês'], linhas)


CSS = """body{font-family:Segoe UI,Arial,sans-serif;margin:24px;color:#1f2933;max-width:1400px}
h1{font-size:22px} h2{font-size:17px;margin-top:28px} table{border-collapse:collapse;width:100%;font-size:13px}
th,td{border:1px solid #d6dbe1;padding:6px 8px;vertical-align:top;text-align:left} th{background:#eef1f5}
td.n,th.n{text-align:right} .nota{color:#5b6573;font-size:13px} .marca{background:#fff4dc;border-radius:4px;padding:1px 6px}
li{margin:4px 0}"""


def esc(x):
    return html.escape(str(x))


def escrever_indice(lista, lida_em):
    def chave(e):
        return (not e['a_conferir'], -e['estimativa'], -e['faltam'], e['posicao'])
    linhas = []
    for e in sorted(lista, key=chave):
        parou = '; '.join(f'{p["modelo"]} série {p["serie"]}: a última em {mm(p["ultimo"])}'
                          + (' (outra série começou logo depois)' if p['trocou'] else '')
                          + (' (depois disso, o modelo entrou em resumo: não conta)' if p['em_resumo'] else '')
                          for p in e['pararam'])
        if e['pararam'] and e['sem_nota_no_fim']:
            parou += ' · a empresa toda sem nota em 10 e 11/2026'
        cod = esc(e['codigos'][0])
        link = (f'<a href="{cod}.csv">{cod}.csv</a> · <a href="{cod}-series.csv">as séries</a>'
                if e['furos'] or e['pulos'] or e['pararam'] else '—')
        linhas.append(
            f'<tr><td>{esc(e["razao"] or "—")}<br><span class="nota">código {esc(", ".join(map(str, e["codigos"])))}'
            f'</span></td><td class="n">{e["faltam"]}'
            + (f'<br><span class="nota">+{e["faltam_fora"]} em mês de resumo</span>' if e['faltam_fora'] else '')
            + f'</td><td class="n">{p1(e["parte"])}</td><td class="n">{reais(e["estimativa"])}</td>'
            f'<td>{esc(", ".join(mm(m) for m in e["meses_furo"]) or "—")}</td><td>{esc(parou or "—")}</td>'
            f'<td class="n">{"compra sem venda" if e["compra_sem_venda"] else p1(e["compra_venda"])}</td>'
            f'<td class="n">{e["cat_faltam_xml"]} de {e["cat_faltam"]}</td>'
            f'<td>{link}</td></tr>')
    h = ['<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>A numeração das notas de venda</title>'
         f'<style>{CSS}</style></head><body><h1>A numeração das notas de venda (NF-e e NFC-e)</h1>',
         f'<p class="nota">Gerado em {esc(lida_em)} pelo numeracao.py (a fila de 23/12/2026), com o que o Domínio tinha '
         'nesse dia: as notas emitidas de 01/01 a 30/11/2026. Só no PC. Nada foi importado nem mudado no Domínio.</p>',
         '<h2>O que é um furo e o que fazer</h2><ul>'
         '<li>A NF-e e a NFC-e saem <b>numeradas em sequência, por série</b>. O número que falta no meio é uma nota que '
         'existe na SEFAZ e <b>não está no Domínio</b> (não foi importada), ou um número cancelado ou inutilizado que '
         'também não foi lançado. A nota que falta importar é venda que não entrou na apuração.</li>'
         '<li><b>Está no catálogo com o XML</b> (a coluna "no catálogo" do CSV): é só importar pra escrita fiscal '
         '(Domínio Atendimento › o catálogo de notas da empresa).</li>'
         '<li><b>Não está no catálogo</b>: pedir o XML ao cliente ou ao sistema emissor dele.</li>'
         '<li><b>Não acha a nota em lugar nenhum</b>: conferir no portal da NF-e (ou da NFC-e, na SEFAZ RS) se o número foi '
         'inutilizado ou cancelado; se foi, lançar a inutilização ou o cancelamento, que não tem valor.</li>'
         '<li><b>A série que parou</b>: a série que tinha nota todo mês e não tem nenhuma em 10 e 11/2026. Se outra série '
         'começou logo depois, é o caixa que trocou de série (confira se a nova está entrando inteira); se não, as notas '
         'dela pararam de vir pro Domínio.</li>'
         '<li>O furo de mais de 5.000 números seguidos não conta (é série nova ou pulo do sistema emissor), nem o mês '
         'lançado em resumo ou em poucos documentos (o CSV diz quais).</li></ul>',
         '<p class="nota">A estimativa em reais é o número de notas que faltam vezes o valor médio da nota daquela série '
         'no mês: é só uma ordem de grandeza. "Compra ÷ venda" são as compras do compras.sql da ponte sobre a receita de '
         'mercadorias do faturamento.sql, de 06 a 11/2026.</p>',
         '<table><tr><th>empresa</th><th class="n">notas que faltam</th><th class="n">parte das dela</th>'
         '<th class="n">estimativa</th><th>meses com furo</th><th>série que parou</th><th class="n">compra ÷ venda '
         '(06 a 11/2026)</th><th class="n">das que faltam em 10 e 11/2026, no catálogo com o XML</th><th>CSV</th></tr>',
         *linhas, '</table></body></html>']
    (PASTA / 'indice.html').write_text('\n'.join(h), encoding='utf-8')


# ================================================================================================ o registro (só contagens)

def resumo(lista, rel, dom_tempos):
    out = []
    out.append(f'empresas na lista: {len(lista)}, uma por documento ({sum(len(e["codigos"]) for e in lista)} códigos '
               f'do Domínio; {sum(1 for e in lista if len(e["codigos"]) > 1)} com mais de um)')
    c = rel.c
    out.append(f'linhas lidas: {c["linhas"]} · com a chave {c["com_chave"]} · sem a chave {c["sem_chave"]} · '
               f'com a chave de outro CNPJ (fora) {c["chave_de_outro_cnpj"]} (da mesma raiz '
               f'{c["outro_cnpj_mesma_raiz"]}, de outra empresa da lista {c["outro_cnpj_na_lista"]}, que conta como '
               f'presente nela {c["lancada_no_codigo_de_outra"]}) '
               f'(das entradas próprias: {c["entrada_propria_outro_cnpj"]}) · lançamento por faixa: de venda '
               f'{c["faixa_venda"]}, de outra situação {c["faixa_outra"]} · sem a chave com a série em texto: ligada '
               f'{c["sem_chave_serie_texto_ligada"]}, fora {c["sem_chave_serie_texto_fora"]} · '
               f'sem a chave e sem o número {c["sem_chave_sem_numero"]} · sem a chave com o número fora da faixa da '
               f'série {c["sem_chave_fora_da_faixa"]}')
    out.append(f'chave x Domínio: modelo diferente {c["modelo_diferente"]} · série ou número diferente '
               f'{c["serie_numero_diferente"]} (vale o da chave)')
    out.append(f'notas (modelo, série, número): {c["notas"]} · situações: '
               + ', '.join(f'{k}: {v}' for k, v in sorted(rel.sit.items(), key=lambda x: str(x[0]))))
    out.append(f'entradas próprias: {c["entradas_proprias"] + c["notas_so_entrada"]} · na série das saídas '
               f'{c["entrada_propria_serie_das_saidas"]}'
               f' · dentro da faixa de números das saídas {c["entrada_propria_dentro_das_saidas"]} · com o mesmo número '
               f'de uma saída {c["entrada_e_saida_mesmo_numero"]} · séries só de entrada própria (fora da conta) '
               f'{c["series_so_entrada"]}, com {c["notas_so_entrada"]} notas e {c["faltam_so_entrada"]} números de vão')
    out.append(f'séries: {c["series"]} · corridas (as que se cruzam juntas): {c["corridas"]} · '
               f'pulos de mais de {PULO} números: '
               f'{sum(e["pulos"] for e in lista)} em {sum(1 for e in lista if e["pulos"])} empresa(s)')
    fora = [e for e in lista if e['meses_fora']]
    out.append(f'meses fora (resumo ou faixa, por modelo): {sum(len(e["meses_fora"]) for e in lista)} em {len(fora)} '
               f'empresa(s) · notas que faltariam neles: {sum(e["faltam_fora"] for e in lista)} em '
               f'{sum(1 for e in lista if e["faltam_fora"])} empresa(s) · o maior furo neles: '
               f'{max((f["quantas"] for e in lista for f in e["furos"] if f["fora"]), default=0)}')
    # 7.2
    faixas = collections.Counter()
    for e in lista:
        f = e['faltam']
        faixas['sem' if f == 0 else 'ate10' if f <= 10 else '11a100' if f <= 100 else 'mais100'] += 1
    out.append(f'furos: sem nenhum {faixas["sem"]} · até 10 {faixas["ate10"]} · de 11 a 100 {faixas["11a100"]} · '
               f'mais de 100 {faixas["mais100"]}')
    for mo in ('55', '65'):
        falt = sum(e['faltam_modelo'][mo] for e in lista)
        tot = sum(e['notas_modelo'][mo] for e in lista)
        out.append(f'modelo {mo}: faltam {falt} de {tot + falt} ({p1(pct(falt, tot + falt))}) · empresas com o modelo '
                   f'{sum(1 for e in lista if e["notas_modelo"][mo])}')
    # 7.3
    out.append('a conferir (posição | parte que falta | estimativa ÷ receita | meses | série parou | compra ÷ venda):')
    for e in sorted((e for e in lista if e['a_conferir']), key=lambda e: e['posicao']):
        parou = 'não'
        if e['pararam']:
            parou = 'sim, ' + ', '.join(sorted({mm(p['ultimo']) + (' (trocou)' if p['trocou'] else '')
                                                 + (' (em resumo depois: não conta)' if p['em_resumo'] else '')
                                                 for p in e['pararam']}))
            if e['sem_nota_no_fim']:
                parou += ' (sem nota em 10 e 11)'
        out.append(f'  {e["posicao"]} | {p1(e["parte"])} | {p1(pct(e["estimativa"], e["receita"]))} | '
                   f'{lista_de_meses(e["meses_furo"]) or "—"} | {parou} | '
                   f'{"compra sem venda" if e["compra_sem_venda"] else p1(e["compra_venda"])}')
    # 7.4: o item 4
    sem_cat = [e for e in lista if not e['tem_catalogo']]
    out.append(f'catálogo: empresas sem nenhuma nota dela no catálogo {len(sem_cat)} de {len(lista)} · linhas lidas da '
               f'empresa (pela chave): entrada própria {c["catalogo_tipo_1"]}, saída {c["catalogo_tipo_2"]}, '
               f'cancelamento {c["catalogo_tipo_3"]}')
    fal = sum(e['cat_faltam'] for e in lista)
    out.append(f'que faltam em 10 e 11/2026: {fal} · no catálogo com o XML {sum(e["cat_faltam_xml"] for e in lista)} · '
               f'no catálogo sem o XML {sum(e["cat_faltam_so"] for e in lista)} · fora do catálogo '
               f'{fal - sum(e["cat_faltam_xml"] + e["cat_faltam_so"] for e in lista)} · canceladas segundo o catálogo '
               f'{sum(e["cat_faltam_canc"] for e in lista)} · marcadas importadas no catálogo '
               f'{sum(e["cat_faltam_importadas"] for e in lista)} · nas empresas sem catálogo '
               f'{sum(e["cat_faltam"] for e in sem_cat)}')
    pr = sum(e['cat_presentes'] for e in lista)
    out.append(f'presentes de 10 e 11/2026: {pr} · no catálogo {sum(e["cat_presentes_no"] for e in lista)} '
               f'({p1(pct(sum(e["cat_presentes_no"] for e in lista), pr))}) · com o XML '
               f'{sum(e["cat_presentes_xml"] for e in lista)}')
    # o item 5
    maior = [e for e in lista if e['compra_maior']]
    sem_venda = [e for e in lista if e['compra_venda'] is None and not e['compra_sem_venda']]
    com = [e for e in maior if (e['parte'] is not None and e['parte'] >= 1) or e['parou']]
    out.append(f'compra > venda (06 a 11/2026): {len(maior)} empresa(s), {sum(e["compra_sem_venda"] for e in maior)} '
               f'delas com compra e sem venda · com furo de 1% ou mais ou série que parou {len(com)} · sem '
               f'{len(maior) - len(com)} · sem compra nem venda de mercadoria no período {len(sem_venda)}')
    reais_ = [e for e in lista if e['regime'] == REGIME_REAL and e['compra_maior_todo_mes']
              and e['receita'] > 0 and e['receita'] * 2 >= e['receita_bruta']]
    out.append(f'Lucro Real, comércio, compra > venda em todos os meses de 06 a 11/2026: {len(reais_)}')
    for e in reais_:
        out.append(f'  posição {e["posicao"]}: faltam {e["faltam"]} ({p1(e["parte"])}) · meses '
                   f'{lista_de_meses(e["meses_furo"]) or "—"} · séries que pararam '
                   + (', '.join(f'{p["modelo"]} em {mm(p["ultimo"])}' + (' (trocou)' if p['trocou'] else '')
                                + (' (em resumo depois)' if p['em_resumo'] else '') for p in e['pararam']) or 'nenhuma')
                   + f' · séries de NFC-e em 03/2026: {e["series_65"]["2026-03"]}, em 09/2026: '
                     f'{e["series_65"]["2026-09"]} · compra ÷ venda '
                     f'{"compra sem venda" if e["compra_sem_venda"] else p1(e["compra_venda"])}')
    out.append('tempo: ' + ' · '.join(f'{k} {v:.0f} s' for k, v in dom_tempos.items()))
    return out


def main(argv=None):
    ap = argparse.ArgumentParser()
    g = ap.add_mutually_exclusive_group()
    g.add_argument('--guardar', action='store_true')
    g.add_argument('--dos-guardados', action='store_true')
    a = ap.parse_args(argv)
    t0 = time.monotonic()
    tempos = collections.Counter()
    if a.dos_guardados:
        with open(GUARDADOS, 'rb') as f:
            L = pickle.load(f)
    else:
        if not fora_do_horario():
            print('é a hora das tarefas da ponte: rode depois')
            return 1
        dom = Dominio()
        try:
            L = ler(dom)
        except Parar as ex:
            print(ex)
            return 1
        finally:
            dom.fechar()
        tempos = dom.tempos
        L['lida_em'] = datetime.datetime.now().strftime('%d/%m/%Y %H:%M')
        if a.guardar:
            PASTA.mkdir(parents=True, exist_ok=True)
            with open(GUARDADOS, 'wb') as f:
                pickle.dump(L, f)
    lista = as_empresas(L)
    rel = Rel(e['doc14'] for e in lista)
    rel.lancadas = lancadas_em_outro_codigo(lista, L)
    for e in lista:
        analisar_empresa(e, L, rel)
    PASTA.mkdir(parents=True, exist_ok=True)
    for velho in PASTA.glob('*.csv'):
        velho.unlink()
    for e in lista:
        if e['furos'] or e['pulos'] or e['pararam']:
            escrever_csv_empresa(e)
    escrever_indice(lista, L.get('lida_em', ''))
    for linha in resumo(lista, rel, tempos):
        print(linha)
    print(f'tempo total: {time.monotonic() - t0:.0f} s')
    return 0


if __name__ == '__main__':
    sys.exit(main())
