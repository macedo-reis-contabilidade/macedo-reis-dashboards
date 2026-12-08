"""Rascunho (08/12/2026, a fila docs/FILA-CODE-2026-12-08-SAIDAS-CFOP.md), fora da ponte: os produtos das notas de
saída de empresas do Simples por CFOP (com ST ou sem), o XML das notas do mês (se a Domínio ainda o guardar) e os itens
da Domínio, pra Thalia conferir o CFOP de ST produto a produto.

Só lê o Domínio, pela conexão da ponte (`dominio._abrir_da_config`). Tudo o que é das empresas fica em
C:\\ponte-dominio\\fiscal\\saidas-cfop\\: a lista delas (empresas.json), uma pasta por empresa com a razão social e, nela,
os XML, os CSV e o LEIA-ME. Na tela, só contagens e a posição da empresa na lista (empresa 1, empresa 2): nunca o nome,
o código, o CNPJ, um produto, uma chave, um número de nota ou um valor.

    py -3 ponte\\rascunhos\\saidas_cfop.py --achar
        as empresas do Simples com a receita com ST de 90% ou mais nos meses 01 a 03/2026 e de 40% ou menos em cada mês
        de 05 a 09/2026 (a apuração do Simples, pelo ponte/consultas/faturamento.sql, por raiz do CNPJ), no empresas.json
    py -3 ponte\\rascunhos\\saidas_cfop.py --meses 2026-10,2026-11 --ano 2026
        as contagens do XML de saída (09 a 12/2026 nas empresas; 06 a 12/2026 no escritório inteiro) e, por empresa, os
        XML e os itens dos meses, os produtos e o resumo do ano até o último mês, e o LEIA-ME
    py -3 ponte\\rascunhos\\saidas_cfop.py --meses 2026-10,2026-11 --ano 2026 --cnpj <CNPJ ou raiz>
        o mesmo, pra outra empresa (todos os códigos da raiz), no lugar do empresas.json

Rodar de novo troca os arquivos da empresa.
"""
import argparse
import collections
import csv
import datetime
import json
import pathlib
import re
import sys
import time
import xml.etree.ElementTree as ET
import zipfile
from decimal import Decimal

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[2]))

from ponte import dominio  # noqa: E402
from ponte.dominio import coluna_pessoal, interrogacoes, problema_da_consulta  # noqa: E402
from ponte.notas.xml import Ilegivel, abrir as abrir_xml  # noqa: E402

AQUI = pathlib.Path(__file__).resolve().parent
CONSULTAS = AQUI.parent / 'consultas'
PASTA = pathlib.Path(r'C:\ponte-dominio\fiscal\saidas-cfop')
EMPRESAS = PASTA / 'empresas.json'
_COMENTARIO = re.compile(r'--[^\n]*|/\*.*?\*/', re.S)
CFOP_ST = {401, 402, 403, 404, 405}          # os três últimos dígitos do CFOP com ST
PASTA_FORA = 'fora-da-escrita'               # no zip: o XML que o catálogo tem e a escrita fiscal do mês não
CONTAR = ('2026-09', '2026-12')              # o item 2.1: os meses das contagens nas empresas
CATALOGO = ('2026-06', '2026-12')            # o item 2.2: os meses do catálogo do escritório inteiro
ACHAR_ALTO = ('2026-01', '2026-02', '2026-03')                   # a receita com ST de 90% ou mais
ACHAR_BAIXO = ('2026-05', '2026-06', '2026-07', '2026-08', '2026-09')   # de 40% ou menos
TIPOS_CATALOGO = {1: 'entrada', 2: 'saída', 3: 'cancelamento', 4: 'serviço', 5: 'outros'}
TIPOS_NOTA = {1: 'NF-e', 2: 'CT-e', 3: 'NFC-e', 4: 'CF-e', 6: 'NFS-e'}


class Parar(Exception):
    pass


# ================================================================================================ o Domínio

class Dominio:
    def __init__(self):
        con, cod = dominio._abrir_da_config(print, None)
        if con is None:
            raise Parar(f'a conexão com o Domínio não abriu (saída {cod})')
        self.con = con
        self.tempos = collections.Counter()

    def rodar(self, arquivo, params, parte):
        texto = arquivo.read_text(encoding='utf-8-sig')
        corpo = _COMENTARIO.sub(' ', texto).strip()
        problema = problema_da_consulta(corpo)
        if problema:
            raise Parar(f'{arquivo.name}: {problema}')
        if interrogacoes(corpo) != len(params):
            raise Parar(f'{arquivo.name}: a consulta espera {interrogacoes(corpo)} parâmetro(s)')
        t0 = time.monotonic()
        cur = self.con.cursor()
        try:
            cur.execute(corpo, list(params)) if params else cur.execute(corpo)
            nomes = [str(d[0]).lower() for d in (cur.description or ())]
            if any(coluna_pessoal(n) for n in nomes):
                raise Parar(f'{arquivo.name}: a consulta traria coluna de dado pessoal')
            linhas = [dict(zip(nomes, l)) for l in cur.fetchall()]
        finally:
            try:
                cur.close()
            except Exception:
                pass
        self.tempos[parte] += time.monotonic() - t0
        return linhas

    def fechar(self):
        try:
            self.con.close()
        except Exception:
            pass


# ================================================================================================ pedaços puros

def meses_entre(de, ate):
    a, m = int(de[:4]), int(de[5:7])
    out = []
    while f'{a:04d}-{m:02d}' <= ate:
        out.append(f'{a:04d}-{m:02d}')
        m += 1
        if m == 13:
            a, m = a + 1, 1
    return out


def limites(mes):
    a, m = int(mes[:4]), int(mes[5:7])
    ini = datetime.date(a, m, 1)
    fim = (datetime.date(a + (m == 12), m % 12 + 1, 1) - datetime.timedelta(days=1))
    return ini, fim


def doc_limpo(doc):
    return re.sub(r'[^0-9A-Za-z]', '', str(doc or '')).upper()


def raiz_do(doc, tipo):
    d = doc_limpo(doc)
    return d[:8] if len(d) == 14 and str(tipo or '1').strip() in ('1', '') else None


def dec(v):
    if v is None:
        return Decimal(0)
    return v if isinstance(v, Decimal) else Decimal(str(v))


def br_num(v, casas=None):
    if v is None or v == '':
        return ''
    d = dec(v)
    if casas is not None:
        d = d.quantize(Decimal(1).scaleb(-casas))
    s = f'{d:f}'
    if '.' in s and casas is None:
        s = s.rstrip('0').rstrip('.')
    return s.replace('.', ',')


def br_data(v):
    if not v:
        return ''
    if isinstance(v, datetime.datetime):
        v = v.date()
    if isinstance(v, datetime.date):
        return v.strftime('%d/%m/%Y')
    s = str(v)[:10]
    return f'{s[8:10]}/{s[5:7]}/{s[:4]}' if re.match(r'\d{4}-\d{2}-\d{2}', s) else s


def com_st(cfop):
    try:
        return int(cfop) % 1000 in CFOP_ST
    except (TypeError, ValueError):
        return False


def cfop_do_item(l):
    """O CFOP do item (cfop_msp); sem ele, o do segmento (codi_nat)."""
    return l.get('cfop') or l.get('cfop_segmento')


def nome_da_pasta(razao, posicao):
    s = re.sub(r'[\\/:*?"<>|\x00-\x1f]', ' ', str(razao or '')).strip().rstrip('. ')
    s = re.sub(r'\s+', ' ', s)[:120]
    return s or f'empresa {posicao}'


def texto(v):
    """O texto que o Excel não converte em número (a chave, o NCM, o CEST, a série, o código do produto): ="0402…".
    Aberto direto no Excel, o NCM perderia o zero da frente e a chave viraria 4,3E+43."""
    v = '' if v is None else str(v).strip()
    return f'="{v}"' if v else ''


def escrever_csv(caminho, cabecalho, linhas):
    caminho.parent.mkdir(parents=True, exist_ok=True)
    with open(caminho, 'w', encoding='utf-8-sig', newline='') as f:
        w = csv.writer(f, delimiter=';')
        w.writerow(cabecalho)
        w.writerows(linhas)


def local(tag):
    return tag.rsplit('}', 1)[-1]


def olhar_xml(b, chave):
    """Só em código: a raiz, o modelo (o mod do ide) e se a chave do XML (o Id do infNFe) é a da nota."""
    try:
        if re.search(rb'<!(DOCTYPE|ENTITY)', b[:2000], re.I):
            return 'ilegível', None, False
        raiz = ET.fromstring(b)
    except ET.ParseError:
        return 'ilegível', None, False
    mod, chave_xml = None, None
    for el in raiz.iter():
        nome = local(el.tag)
        if nome == 'infNFe' and chave_xml is None:
            chave_xml = re.sub(r'\D', '', el.get('Id') or '')
        elif nome == 'mod' and mod is None:
            mod = (el.text or '').strip()
    return local(raiz.tag), mod, chave_xml == chave


# ================================================================================================ o faturamento

def faturamento(dom, mes, cache):
    """As linhas do faturamento.sql da ponte num mês, guardadas no PC (o Domínio fecha os meses: o mês já lido nesta
    rodada não é lido de novo)."""
    if mes in cache:
        return cache[mes]
    ini, fim = limites(mes)
    cache[mes] = dom.rodar(CONSULTAS / 'faturamento.sql', [ini, fim], 'faturamento')
    return cache[mes]


def apuracao_por_raiz(dom, meses, raiz_de, cache):
    """{(raiz, mês): (a maior receita_simples, a maior receita_st)} entre os códigos da raiz (a matriz apura com as
    filiais)."""
    ap = {}
    for mes in meses:
        for l in faturamento(dom, mes, cache):
            rz = raiz_de.get(l['codigo'])
            if not rz:
                continue
            s, st = l.get('receita_simples'), l.get('receita_st')
            if s is None and st is None:
                continue
            a_s, a_st = ap.get((rz, mes), (None, None))
            if s is not None:
                a_s = dec(s) if a_s is None else max(a_s, dec(s))
            if st is not None:
                a_st = dec(st) if a_st is None else max(a_st, dec(st))
            ap[(rz, mes)] = (a_s, a_st)
    return ap


def as_empresas(dom):
    linhas = dom.rodar(AQUI / 'saidas_cfop_empresas.sql', [], 'empresas')
    raiz_de, codigos, dados = {}, collections.defaultdict(list), {}
    for l in linhas:
        rz = raiz_do(l.get('documento'), l.get('tipo'))
        dados[l['codigo']] = l
        if rz:
            raiz_de[l['codigo']] = rz
            codigos[rz].append(l['codigo'])
    return raiz_de, codigos, dados


def razao_da(rz, codigos, dados, preferido=None):
    """A razão social da matriz (o estabelecimento 0001), senão a do código que apura, senão a do primeiro código."""
    cods = sorted(codigos[rz])
    matriz = [c for c in cods if doc_limpo(dados[c].get('documento'))[8:12] == '0001']
    c = (matriz or ([preferido] if preferido in cods else []) or cods)[0]
    return str(dados[c].get('razao') or '').strip()


def achar(dom):
    raiz_de, codigos, dados = as_empresas(dom)
    cache = {}
    meses = list(ACHAR_ALTO) + ['2026-04'] + list(ACHAR_BAIXO)
    ap = apuracao_por_raiz(dom, meses, raiz_de, cache)

    def parte(rz, mes):
        s, st = ap.get((rz, mes), (None, None))
        if not s or s <= 0:
            return None
        return (st or Decimal(0)) / s

    achadas = []
    for rz in sorted(codigos):
        alto = [parte(rz, m) for m in ACHAR_ALTO]
        baixo = [parte(rz, m) for m in ACHAR_BAIXO]
        if all(p is not None and p >= Decimal('0.90') for p in alto) and \
                all(p is not None and p <= Decimal('0.40') for p in baixo):
            achadas.append(rz)
    lista = []
    for i, rz in enumerate(achadas, 1):
        apura = max(codigos[rz], key=lambda c: max((dec(l.get('receita_simples')) for m in meses
                                                    for l in cache.get(m, []) if l['codigo'] == c), default=Decimal(0)))
        lista.append({'posicao': i, 'raiz': rz, 'codigos': sorted(codigos[rz]),
                      'razao': razao_da(rz, codigos, dados, apura)})
    if len(lista) == 2:   # a fila esperava 2: com outro número, o empresas.json fica como estava
        PASTA.mkdir(parents=True, exist_ok=True)
        EMPRESAS.write_text(json.dumps({'achadas_em': agora(), 'empresas': lista}, ensure_ascii=False, indent=1),
                            encoding='utf-8')
    print(f'{len(lista)} empresas' if len(lista) != 1 else '1 empresa')
    print(f'tempo: as empresas {dom.tempos["empresas"]:.1f} s · o faturamento de 01 a 09/2026 '
          f'{dom.tempos["faturamento"]:.1f} s')
    return lista


def agora():
    return datetime.datetime.now().strftime('%d/%m/%Y %H:%M')


# ================================================================================================ o item 2 e o item 3

def contar(dom, empresa, meses, itens):
    """O item 2.1, de uma empresa: as contagens por mês, somando os códigos da raiz. As notas da escrita fiscal saem dos
    itens já lidos (a nota em vários segmentos conta uma vez); as do catálogo, do saidas_cfop_cat_mes.sql (pela emissão)
    e do saidas_cfop_cat_chave.sql (as da escrita do mês, pela chave). Só contagens: as chaves ficam na memória."""
    out = {}
    for mes in meses:
        ini, fim = limites(mes)
        c = collections.Counter()
        notas = {}
        for l in itens[mes]:
            notas.setdefault(l.get('nota'), str(l.get('modelo') or ''))
        for modelo in notas.values():
            c['escrita_55' if modelo == '55' else 'escrita_65' if modelo == '65' else 'escrita_outras'] += 1
        cat, com_xml_chave = {}, set()
        for cod in empresa['codigos']:
            for l in dom.rodar(AQUI / 'saidas_cfop_cat_mes.sql', [cod, ini, fim], 'catálogo da empresa'):
                cat[(cod, l['chave'])] = l
            for l in dom.rodar(AQUI / 'saidas_cfop_cat_chave.sql', [cod, ini, fim], 'catálogo da empresa'):
                if int(l.get('excluido') or 0) == 0 and int(l.get('na_xml_v2') or 0) == 1:
                    com_xml_chave.add((cod, l['chave']))
        for l in cat.values():
            c['catalogo'] += 1
            c['catalogo_nfe'] += int(l.get('tipo_nota') or 0) == 1
            c['catalogo_nfce'] += int(l.get('tipo_nota') or 0) == 3
            c['catalogo_com_xml'] += int(l.get('excluido') or 0) == 0 and int(l.get('na_xml_v2') or 0) == 1
        c['escrita_com_xml'] = len(com_xml_chave)
        out[mes] = c
    return out


def catalogo_do_escritorio(dom, meses):
    out = {}
    for mes in meses:
        ini, fim = limites(mes)
        out[mes] = [{k: int(v or 0) for k, v in l.items()}
                    for l in dom.rodar(AQUI / 'saidas_cfop_catalogo.sql', [ini, fim], 'catálogo')]
    return out


def itens_do_mes(dom, empresa, mes):
    ini, fim = limites(mes)
    linhas = []
    for cod in empresa['codigos']:
        for l in dom.rodar(AQUI / 'saidas_cfop_itens.sql', [cod, ini, fim], 'itens'):
            l['codigo'] = cod
            linhas.append(l)
    linhas.sort(key=lambda l: (str(l.get('dia')), dec(l.get('numero')), l.get('segmento') or 0, l.get('item') or 0))
    return linhas


def xml_do_mes(dom, empresa, mes):
    """Os XML de saída do mês que o catálogo ainda tem: os emitidos no mês e os da escrita fiscal do mês emitidos em
    outro mês (pela chave). Vêm compactados (o COMPRESS do servidor): o abrir da ponte das notas os descompacta."""
    ini, fim = limites(mes)
    por_chave = {}
    for cod in empresa['codigos']:
        for arq in ('saidas_cfop_xml.sql', 'saidas_cfop_xml_chave.sql'):
            for l in dom.rodar(AQUI / arq, [cod, ini, fim], 'xml'):
                ch = str(l.get('chave') or '').strip()
                if len(ch) == 44 and ch not in por_chave:
                    por_chave[ch] = l.get('conteudo')
    return por_chave


CAB_ITENS = ['código da empresa na Domínio', 'dia (saída)', 'emissão', 'modelo', 'série', 'número', 'chave',
             'CFOP do item', 'ST', 'CFOP do segmento', 'acumulador (do segmento)',
             'acumulador de faturamento (do segmento)', 'código do produto', 'descrição (cadastro)', 'NCM (cadastro)',
             'CEST (cadastro)', 'CEST (item)', 'situação tributária do ICMS ou CSOSN', 'unidade', 'quantidade',
             'valor unitário', 'valor do item', 'desconto', 'base do ICMS-ST', 'valor do ICMS-ST',
             'valor contábil do item', 'valor contábil do segmento']


def linha_do_item(l):
    cf = cfop_do_item(l)
    return [l.get('codigo') or '', br_data(l.get('dia')), br_data(l.get('emissao')), l.get('modelo') or '',
            texto(l.get('serie')), br_num(l.get('numero')), texto(l.get('chave')), cf or '',
            ('sim' if com_st(cf) else 'não') if cf else '', l.get('cfop_segmento') or '', l.get('acumulador') or '',
            'sim' if de_faturamento(l) else 'não', texto(l.get('produto')), (l.get('descricao') or '').strip(),
            texto(l.get('ncm')), texto(l.get('cest')), texto(l.get('cest_item')),
            '' if l.get('cst') is None else l.get('cst'), l.get('unidade') or '', br_num(l.get('quantidade')),
            br_num(l.get('valor_unitario')), br_num(l.get('valor_item'), 2), br_num(l.get('desconto'), 2),
            br_num(l.get('base_st'), 2), br_num(l.get('valor_st'), 2), br_num(l.get('valor_contabil_item'), 2),
            br_num(l.get('valor_contabil'), 2)]


def de_faturamento(l):
    return str(l.get('faturamento') or '').upper() == 'S'


def liquido(l):
    return dec(l.get('valor_item')) - dec(l.get('desconto'))


def fazer_empresa(dom, empresa, meses_arq, ano_meses, cache_fat, raiz_de, rel, itens):
    """Os arquivos de uma empresa (o item 3) e o que vai pro DUVIDAS (só contagens e sim ou não). Os itens (os meses do
    ano) já vêm lidos."""
    pasta = PASTA / nome_da_pasta(empresa['razao'], empresa['posicao'])
    pasta.mkdir(parents=True, exist_ok=True)
    for velho in list(pasta.glob('notas-*.zip')) + list(pasta.glob('itens-*.csv')):
        velho.unlink()
    lida_em = agora()
    pos = empresa['posicao']
    itens = {mes: itens[mes] for mes in ano_meses}
    # 3.2: os itens dos meses pedidos
    for mes in meses_arq:
        escrever_csv(pasta / f'itens-{mes}.csv', CAB_ITENS, [linha_do_item(l) for l in itens[mes]])
    # 3.1: os XML
    xmls, xmls_fora = {}, {}
    for mes in meses_arq:
        por_chave = xml_do_mes(dom, empresa, mes)
        da_escrita = {str(l.get('chave') or '').strip() for l in itens[mes] if l.get('chave')}
        ok = fora = 0
        if por_chave:
            with zipfile.ZipFile(pasta / f'notas-{mes}.zip', 'w', zipfile.ZIP_DEFLATED) as z:
                for ch, conteudo in sorted(por_chave.items()):
                    try:
                        b = abrir_xml(conteudo)
                    except Ilegivel:
                        rel['xml_ilegivel'] += 1
                        continue
                    if ch in da_escrita:
                        z.writestr(f'{ch}.xml', b)
                        ok += 1
                    else:   # o catálogo tem e a escrita do mês não (a cancelada, a de saída em outro mês)
                        z.writestr(f'{PASTA_FORA}/{ch}.xml', b)
                        fora += 1
                    raiz, mod, mesma = olhar_xml(b, ch)
                    rel['xml_raiz'][raiz] += 1
                    rel['xml_mod'][mod or '—'] += 1
                    rel['xml_chave'][mesma] += 1
            if not ok and not fora:
                (pasta / f'notas-{mes}.zip').unlink()
        xmls[mes], xmls_fora[mes] = ok, fora
    # 3.3 e 3.4: os produtos do ano
    grupos = collections.defaultdict(lambda: {'notas': set(), 'qtd': Decimal(0), 'valor': Decimal(0)})
    prod = {}
    sem_item = 0
    for mes, ls in itens.items():
        for l in ls:
            if not l.get('produto'):
                sem_item += 1
                continue
            cf = cfop_do_item(l)
            pk = (l.get('codigo'), l['produto'])   # o produto do cadastro de um código do Domínio
            k = (mes, pk, cf, l.get('cst'), de_faturamento(l))
            g = grupos[k]
            g['notas'].add(l.get('nota'))
            g['qtd'] += dec(l.get('quantidade'))
            g['valor'] += liquido(l)
            p = prod.setdefault(pk, {'descricao': (l.get('descricao') or '').strip(), 'ncm': l.get('ncm') or '',
                                     'cest': l.get('cest') or '', 'com': Decimal(0), 'sem': Decimal(0),
                                     'mcom': set(), 'msem': set()})
            if not de_faturamento(l):   # o resumo é o da tabela do LEIA-ME: só os acumuladores de faturamento
                continue
            if com_st(cf):
                p['com'] += liquido(l)
                p['mcom'].add(mes[5:7])
            else:
                p['sem'] += liquido(l)
                p['msem'].add(mes[5:7])
    linhas = []
    for (mes, pk, cf, cst, fat), g in sorted(grupos.items(), key=lambda x: (x[0][0], str(x[0][1]), str(x[0][2]),
                                                                            str(x[0][3]), x[0][4])):
        p = prod[pk]
        linhas.append([f'{mes[5:7]}/{mes[:4]}', pk[0] or '', texto(pk[1]), p['descricao'], texto(p['ncm']),
                       texto(p['cest']), cf or '', 'sim' if com_st(cf) else 'não', '' if cst is None else cst,
                       'sim' if fat else 'não', len(g['notas']), br_num(g['qtd']), br_num(g['valor'], 2)])
    escrever_csv(pasta / f'produtos-{ano_meses[0][:4]}.csv',
                 ['mês', 'código da empresa na Domínio', 'código do produto', 'descrição (cadastro)', 'NCM (cadastro)',
                  'CEST (cadastro)', 'CFOP', 'ST', 'situação tributária do ICMS ou CSOSN',
                  'acumulador de faturamento', 'notas', 'quantidade', 'valor (menos o desconto)'], linhas)
    vendidos = {pk: p for pk, p in prod.items() if p['mcom'] or p['msem']}
    resumo = []
    for pk, p in sorted(vendidos.items(), key=lambda x: -(x[1]['com'] + x[1]['sem'])):
        resumo.append([pk[0] or '', texto(pk[1]), p['descricao'], texto(p['ncm']), texto(p['cest']),
                       br_num(p['com'], 2), br_num(p['sem'], 2), ', '.join(sorted(p['mcom'])),
                       ', '.join(sorted(p['msem'])), 'sim' if p['mcom'] and p['msem'] else 'não'])
    escrever_csv(pasta / f'resumo-{ano_meses[0][:4]}.csv',
                 ['código da empresa na Domínio', 'código do produto', 'descrição (cadastro)', 'NCM (cadastro)',
                  'CEST (cadastro)',
                  f'valor com CFOP de ST ({ano_meses[0][5:7]} a {ano_meses[-1][5:7]}/{ano_meses[0][:4]})',
                  'valor sem CFOP de ST', 'meses com ST', 'meses sem ST', 'com e sem ST'], resumo)
    rel['com_e_sem'][pos] = sum(1 for p in vendidos.values() if p['mcom'] and p['msem'])
    rel['produtos'][pos] = len(vendidos)
    # a parte com ST: pelos itens dos segmentos de faturamento x pela apuração do Simples
    ap = apuracao_por_raiz(dom, ano_meses, raiz_de, cache_fat)
    notas_mes = {mes: len({l.get('nota') for l in ls}) for mes, ls in itens.items()}
    media = (sum(notas_mes.values()) / len(notas_mes)) if notas_mes else 0
    cods = set(empresa['codigos'])
    rb = {mes: sum((dec(l.get('receita_bruta')) for l in faturamento(dom, mes, cache_fat) if l['codigo'] in cods),
                   Decimal(0)) for mes in ano_meses}   # a receita da escrita (o faturamento.sql), já lida
    media_rb = (sum(rb.values()) / len(rb)) if rb else 0
    tabela = []
    for mes in ano_meses:
        fat = [l for l in itens[mes] if str(l.get('faturamento') or '').upper() == 'S' and l.get('produto')]
        tot = sum((liquido(l) for l in fat), Decimal(0))
        st = sum((liquido(l) for l in fat if com_st(cfop_do_item(l))), Decimal(0))
        p_itens = (st / tot * 100) if tot else None
        s, sst = ap.get((empresa['raiz'], mes), (None, None))
        p_ap = (dec(sst) / s * 100) if s else None
        bate = None if p_itens is None or p_ap is None else abs(p_itens - p_ap) <= 1
        poucas = bool(media and notas_mes[mes] < media / 2)
        agrupadas = poucas and bool(media_rb) and rb[mes] >= media_rb / 2   # a receita do mês está na escrita
        poucas = poucas and not agrupadas
        com_item = collections.defaultdict(bool)
        for l in itens[mes]:
            com_item[l.get('nota')] |= bool(l.get('produto'))
        sem_nota = sum(1 for v in com_item.values() if not v)
        tabela.append((mes, p_itens, p_ap, bate, poucas, sem_nota, agrupadas))
        rel['por_mes'][(pos, mes)].update({'notas': notas_mes[mes],
                                           'itens': sum(1 for l in itens[mes] if l.get('produto')),
                                           'bate': bate, 'poucas': bool(poucas), 'sem_itens': sem_nota,
                                           'agrupadas': agrupadas})
    for mes in meses_arq:
        rel['por_mes'][(pos, mes)]['xml'] = xmls.get(mes, 0)
        rel['por_mes'][(pos, mes)]['xml_fora'] = xmls_fora.get(mes, 0)
    rel['sem_item'] += sem_item
    rel['cst'].update('vazio' if l.get('cst') is None else ('CSOSN (101 a 900)' if 101 <= int(l['cst']) <= 900
                                                             else 'CST (0 a 90)' if int(l['cst']) <= 90 else 'outro')
                      for ls in itens.values() for l in ls if l.get('produto'))
    rel['cest'].update(('cadastro' if l.get('cest') else '-') + ' · ' + ('item' if l.get('cest_item') else '-')
                       for ls in itens.values() for l in ls if l.get('produto'))
    rel['cfop_item'].update('do item' if l.get('cfop') else 'do segmento'
                            for ls in itens.values() for l in ls if l.get('produto'))
    rel['cfop_diferente'] += sum(1 for ls in itens.values() for l in ls
                                 if l.get('produto') and l.get('cfop') and l.get('cfop_segmento')
                                 and int(l['cfop']) != int(l['cfop_segmento']))
    rel['vc_item'].update('com' if l.get('valor_contabil_item') is not None else 'sem'
                          for ls in itens.values() for l in ls if l.get('produto'))
    leia_me(pasta, empresa, lida_em, meses_arq, ano_meses, xmls, xmls_fora, tabela, sem_item)


def pct(v):
    return '—' if v is None else f'{v:.1f}%'.replace('.', ',')


def leia_me(pasta, empresa, lida_em, meses_arq, ano_meses, xmls, xmls_fora, tabela, sem_item):
    ano = ano_meses[0][:4]
    ate = f'{ano_meses[-1][5:7]}/{ano}'
    m = [f'{x[5:7]}/{x[:4]}' for x in meses_arq]
    t = [f'{empresa["razao"]} — as notas de saída por CFOP (com ST ou sem)',
         '',
         f'De onde veio: a escrita fiscal da Domínio (as notas de saída e os itens delas) e o catálogo de notas da',
         f'Domínio Atendimento (os XML), lidos em {lida_em}. Só leitura: nada foi mudado na Domínio.',
         f'Todos os códigos da empresa na Domínio (a matriz e as filiais, pela raiz do CNPJ) entram juntos.',
         '',
         'OS ARQUIVOS',
         '']
    for mes in meses_arq:
        mm = f'{mes[5:7]}/{mes[:4]}'
        if xmls.get(mes) or xmls_fora.get(mes):
            t.append(f'- notas-{mes}.zip: os XML das notas de saída da escrita fiscal de {mm} que a Domínio ainda guarda, '
                     f'um arquivo por nota, com o nome da chave ({xmls.get(mes, 0)} notas). É a nota como foi emitida.'
                     + (f' Na pasta {PASTA_FORA}, à parte, {xmls_fora[mes]} XML que o catálogo da Domínio tem de {mm} e '
                        'a escrita do mês não (a nota cancelada, que segue no catálogo com o XML de autorizada, ou a '
                        'emitida no mês com a saída em outro): não some com as outras.' if xmls_fora.get(mes) else ''))
        else:
            t.append(f'- (sem o notas-{mes}.zip): a Domínio não guarda nenhum XML de saída de {mm} desta empresa. Os '
                     f'itens da Domínio estão no itens-{mes}.csv.')
    t += [f'- itens-AAAA-MM.csv ({", ".join(m)}): um item por linha, de toda nota de saída do mês na escrita fiscal',
          '  (fora a cancelada, denegada e inutilizada). As colunas: o código da empresa na Domínio (a matriz e as',
          '  filiais têm cada uma o seu), o dia da saída, a emissão, o modelo (55 NF-e, 65 NFC-e), a série, o número, a',
          '  chave, o CFOP do item, ST ("sim" quando os três últimos dígitos do CFOP do item são 401, 402, 403, 404 ou',
          '  405), o CFOP, o acumulador e se ele é de faturamento, os três do segmento da nota a que o item está ligado',
          '  (pode ser outro CFOP que o do item), o código do produto, a descrição, o NCM e o CEST do cadastro, o CEST do',
          '  item, a situação tributária do ICMS ou o CSOSN do item, a unidade, a quantidade, o valor unitário, o valor',
          '  do item, o desconto, a base e o valor do ICMS-ST do item, o valor contábil do item e o do segmento (a',
          '  parte da nota com aquele CFOP e acumulador: repete em cada item dela; some o do item, nunca o do segmento).',
          f'- produtos-{ano}.csv (01 a {ate}): uma linha por mês, código da empresa, produto, CFOP, situação tributária',
          '  e acumulador de faturamento (sim ou não): quantas notas, a quantidade e o valor do item menos o desconto.',
          '  Tem todos os itens, de venda ou não (a remessa, a bonificação…): a coluna do faturamento separa.',
          f'- resumo-{ano}.csv: uma linha por produto vendido (só os acumuladores de faturamento, o mesmo corte da',
          '  tabela abaixo), do maior valor no ano pro menor: o valor com CFOP de ST e o sem (o valor do item menos o',
          '  desconto), os meses em que saiu com ST e sem, e "com e sem ST" ("sim" quando, no ano, ele saiu das duas',
          '  formas).',
          '- A chave, o NCM, o CEST, a série e o código do produto saem como ="…" pro Excel não tirar os zeros da frente',
          '  (nem virar a chave em 4,3E+43). Num programa que lê o CSV, tire o =" do começo e o " do fim.',
          '',
          'A PARTE COM ST, MÊS A MÊS',
          '',
          'Pelos itens: o valor dos itens com CFOP de ST sobre o total dos itens, só dos acumuladores de faturamento',
          '(o valor do item menos o desconto). Pela apuração do Simples na Domínio: a receita com ST sobre a receita do',
          'mês (a apuração da matriz, com as filiais). Diferença de mais de 1 ponto: confira.',
          '',
          'mês      | pelos itens | pela apuração | diferença até 1 ponto']
    for mes, pi, pa, bate, poucas, _, agrupadas in tabela:
        t.append(f'{mes[5:7]}/{mes[:4]}  | {pct(pi):>11} | {pct(pa):>13} | '
                 + ('—' if bate is None else 'sim' if bate else 'NÃO')
                 + ('   (poucas notas lançadas: ver abaixo)' if poucas else '')
                 + ('   (poucas notas, com a receita do mês: ver abaixo)' if agrupadas else ''))
    poucas = [f'{x[0][5:7]}/{x[0][:4]}' for x in tabela if x[4]]
    agrupadas = [f'{x[0][5:7]}/{x[0][:4]}' for x in tabela if x[6]]
    t += ['',
          'OS CUIDADOS',
          '',
          '- A descrição, o NCM e o CEST "(cadastro)" são os do cadastro de produtos da empresa na Domínio, não os da',
          '  nota: nas notas de entrada, em 03/11/2026, 9% das descrições e 2% dos NCM já não eram os da nota. O XML é a',
          '  nota como foi emitida; o CEST "(item)" é o que a Domínio gravou no item da nota.',
          '- O CFOP é o do item na Domínio; o item sem CFOP fica com o do segmento da nota.']
    if poucas:
        t.append(f'- {", ".join(poucas)}: menos da metade das notas e da receita da média do ano — o mês ainda não '
                 'tem as notas lançadas na Domínio. Rode de novo depois.')
    if agrupadas:
        t.append(f'- {", ".join(agrupadas)}: menos da metade das notas da média do ano, mas com a receita do mês '
                 'inteiro na escrita fiscal (bate com a apuração do Simples): o mês está lançado em poucos documentos, '
                 'que levam o valor do mês, e os itens não cobrem a receita — por isso a parte com ST pelos itens não '
                 'bate. Rodar de novo não muda: confira a escrita fiscal deste mês na Domínio.')
    sem_notas = [(f'{x[0][5:7]}/{x[0][:4]}', x[5]) for x in tabela if x[5]]
    if sem_item:
        t.append(f'- {sem_item} segmento(s) de nota (a parte da nota com outro acumulador ou CFOP) sem item ligado a ele '
                 'na Domínio: a nota tem os itens em outro segmento. Estão no itens-AAAA-MM.csv numa linha só, com as '
                 'colunas do item em branco, e fora do produtos e do resumo.')
    t.append('- Notas sem nenhum item na Domínio: '
             + ('; '.join(f'{m}: {n}' for m, n in sem_notas) + ' (o valor delas não está nos itens).'
                if sem_notas else f'nenhuma, de 01 a {ate}.'))
    t += ['', 'Pra rodar de novo (no PC do escritório): py -3 ponte\\rascunhos\\saidas_cfop.py --meses '
          + ','.join(meses_arq) + f' --ano {ano}' + (f' --cnpj {empresa["raiz"]}' if empresa.get('por_cnpj') else ''),
          '']
    (pasta / 'LEIA-ME.txt').write_text('\n'.join(t), encoding='utf-8-sig')


# ================================================================================================ a linha de comando

def empresas_da_lista(args, dom):
    if args.cnpj:
        alvo = doc_limpo(args.cnpj)[:8]
        raiz_de, codigos, dados = as_empresas(dom)
        if alvo not in codigos:
            raise Parar('nenhum código do Domínio com essa raiz de CNPJ')
        return [{'posicao': 1, 'raiz': alvo, 'codigos': sorted(codigos[alvo]),
                 'razao': razao_da(alvo, codigos, dados), 'por_cnpj': True}], raiz_de
    if not EMPRESAS.exists():
        raise Parar(f'falta o {EMPRESAS.name}: rode antes com --achar (ou passe --cnpj)')
    lista = json.loads(EMPRESAS.read_text(encoding='utf-8'))['empresas']
    raiz_de = {c: e['raiz'] for e in lista for c in e['codigos']}
    return lista, raiz_de


def main():
    ap = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    ap.add_argument('--achar', action='store_true')
    ap.add_argument('--meses')
    ap.add_argument('--ano')
    ap.add_argument('--cnpj')
    args = ap.parse_args()
    if not args.achar and not args.meses:
        ap.error('use --achar ou --meses AAAA-MM[,AAAA-MM]')
    t0 = time.monotonic()
    try:
        dom = Dominio()
    except Parar as e:
        print(e)
        return 2
    try:
        if args.achar:
            lista = achar(dom)
            if len(lista) != 2:
                print('a fila esperava 2: parei no item 1 (o empresas.json ficou como estava)')
                return 3
            return 0
        meses_arq = sorted(m.strip() for m in args.meses.split(',') if m.strip())
        if not all(re.fullmatch(r'\d{4}-(0[1-9]|1[0-2])', m) for m in meses_arq):
            raise Parar('--meses: AAAA-MM, separados por vírgula')
        ano = args.ano or meses_arq[-1][:4]
        if any(m[:4] != ano for m in meses_arq):
            raise Parar('--meses: os meses têm de ser do ano do --ano (rode uma vez por ano)')
        ano_meses = meses_entre(f'{ano}-01', max(meses_arq))
        lista, raiz_de = empresas_da_lista(args, dom)
        rel = {'por_mes': collections.defaultdict(dict), 'xml_raiz': collections.Counter(),
               'xml_mod': collections.Counter(), 'xml_chave': collections.Counter(), 'xml_ilegivel': 0,
               'sem_item': 0, 'cst': collections.Counter(), 'cest': collections.Counter(),
               'cfop_item': collections.Counter(), 'com_e_sem': {}, 'produtos': {}, 'cfop_diferente': 0,
               'vc_item': collections.Counter()}
        # os itens de cada empresa, mês a mês: os do ano e os das contagens do item 2.1
        meses_itens = sorted(set(ano_meses) | set(meses_entre(*CONTAR)))
        itens = {}
        for e in lista:
            itens[e['posicao']] = {mes: itens_do_mes(dom, e, mes) for mes in meses_itens}
            print(f'empresa {e["posicao"]}: os itens de {len(meses_itens)} meses lidos', flush=True)
        # o item 2.1: as contagens nas empresas
        for e in lista:
            for mes, c in contar(dom, e, meses_entre(*CONTAR), itens[e['posicao']]).items():
                print(f'empresa {e["posicao"]} · {mes} · na escrita fiscal: NF-e {c["escrita_55"]}, NFC-e '
                      f'{c["escrita_65"]}, outras {c["escrita_outras"]} · no catálogo (saída, pela emissão): '
                      f'{c["catalogo"]} (NF-e {c["catalogo_nfe"]}, NFC-e {c["catalogo_nfce"]}), com o XML '
                      f'{c["catalogo_com_xml"]} · da escrita fiscal com o XML no catálogo: {c["escrita_com_xml"]}',
                      flush=True)
        # o item 2.2: o catálogo do escritório inteiro
        for mes, ls in catalogo_do_escritorio(dom, meses_entre(*CATALOGO)).items():
            print(f'escritório · {mes} · ' + ' · '.join(
                f'{TIPOS_CATALOGO.get(l["tipo"], l["tipo"])} {TIPOS_NOTA.get(l["tipo_nota"], l["tipo_nota"])}: '
                f'{l["notas"]} (com o XML {l["com_xml"]})' for l in ls), flush=True)
        # o item 3
        cache_fat = {}
        for e in lista:
            fazer_empresa(dom, e, meses_arq, ano_meses, cache_fat, raiz_de, rel, itens[e['posicao']])
            print(f'empresa {e["posicao"]}: feita', flush=True)
        for (pos, mes), r in sorted(rel['por_mes'].items()):
            print(f'empresa {pos} · {mes} · notas {r["notas"]} · itens {r["itens"]}'
                  + (f' · XML no zip {r["xml"]} (e {r["xml_fora"]} fora da escrita)' if 'xml' in r else '')
                  + ' · a parte com ST pelos itens bate com a da apuração (até 1 ponto): '
                  + ('—' if r['bate'] is None else 'sim' if r['bate'] else 'não')
                  + (' · poucas notas lançadas' if r['poucas'] else '')
                  + (' · poucas notas, com a receita do mês na escrita' if r.get('agrupadas') else '')
                  + (f' · notas sem nenhum item {r["sem_itens"]}' if r.get('sem_itens') else ''))
        print('os XML abertos (só em código): a raiz', dict(rel['xml_raiz']), '· o modelo', dict(rel['xml_mod']),
              '· a chave do XML é a da nota', dict(rel['xml_chave']), '· ilegíveis', rel['xml_ilegivel'])
        print('os itens: a situação tributária', dict(rel['cst']), '· o CEST (cadastro · item)', dict(rel['cest']),
              '· o CFOP', dict(rel['cfop_item']), '· o CFOP do item diferente do do segmento', rel['cfop_diferente'],
              '· o valor contábil do item', dict(rel['vc_item']), '· segmentos sem itens (a nota tem os itens em outro)',
              rel['sem_item'])
        print('produtos vendidos que saíram com e sem ST no ano:', {f'empresa {k}': v for k, v in rel['com_e_sem'].items()},
              '· produtos:', {f'empresa {k}': v for k, v in rel['produtos'].items()})
        print('tempo:', ' · '.join(f'{k} {v:.1f} s' for k, v in dom.tempos.items()),
              f'· no total {time.monotonic() - t0:.1f} s')
        return 0
    except Parar as e:
        print(e)
        return 1
    finally:
        dom.fechar()


def codigo_do_erro(x):
    """Só o estado do ODBC e o número do erro do SQL Anywhere, ou o tipo do erro (nunca a mensagem)."""
    a = getattr(x, 'args', ()) or ()
    estado = str(a[0]) if a and re.fullmatch(r'[0-9A-Z]{5}', str(a[0])) else type(x).__name__
    num = re.search(r'\((-\d{1,5})\)', str(a[1]) if len(a) > 1 else '')
    return estado + (' ' + num.group(1) if num else '')


if __name__ == '__main__':
    try:
        sys.exit(main())
    except Exception as x:   # nunca a mensagem: pode trazer o caminho com a razão social ou um dado da Domínio
        import traceback
        onde = traceback.extract_tb(x.__traceback__)[-1]
        print(f'erro no script ({codigo_do_erro(x)}), em {pathlib.Path(onde.filename).name}:{onde.lineno}')
        sys.exit(1)
