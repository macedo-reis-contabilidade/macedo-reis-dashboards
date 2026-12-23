"""Rascunho (23/12/2026, a fila docs/FILA-CODE-2026-12-23-PIS-COFINS.md), fora da ponte: o PIS e a Cofins das vendas das
empresas do Presumido e do Real, pelo NCM de cada produto, contra a regra da lei: o que foi cobrado sem precisar (a
suspensão da soja, a alíquota zero dos alimentos da lista, a bebida na revenda, o produto que o fornecedor já vende
monofásico ou por ST) e o contrário (o produto que paga, vendido sem o PIS e a Cofins), de 10/2025 a 11/2026.

Só lê o Domínio, pela conexão da ponte (a classe Dominio do saidas_cfop.py), mês a mês. As empresas são as do regime 1
(Real) ou 5 (Presumido) no EFPARAMETRO_VIGENCIA.RFED_PAR da vigência do mês, com venda nos segmentos de faturamento em
algum mês, uma por documento (todos os códigos do mesmo documento juntos), na ordem do menor código: a posição na lista
é o nome dela na tela e no registro. Os meses em que ela era do Simples ficam de fora. Tudo o que é das empresas fica em
C:\\ponte-dominio\\fiscal\\pis-cofins\\: o indice.html, um <código>.csv por empresa e, com o --guardar, o que foi lido
(pra rodar de novo sem o Domínio, com o --dos-guardados). Na tela, só contagens, percentuais, meses, a posição da
empresa e o NCM com 4 dígitos (o item 7.3): nunca o nome, o código, o CNPJ, um produto, uma nota ou um valor.

    py -3 ponte\\rascunhos\\piscofins_ncm.py [--guardar | --dos-guardados]

Fora das horas das tarefas da ponte (6h50 às 7h20, 8h20 às 9h): dentro delas, para antes da próxima consulta (saída 1).
"""
import argparse
import collections
import datetime
import html
import pathlib
import pickle
import re
import sys
import time
import unicodedata
from decimal import Decimal

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[2]))

from ponte import nfe  # noqa: E402
from ponte.rascunhos.saidas_cfop import (  # noqa: E402
    AQUI as RASCUNHOS, CONSULTAS, Dominio, Parar, dec, doc_limpo, escrever_csv, limites, meses_entre, texto)

AQUI = pathlib.Path(__file__).resolve().parent
PASTA = pathlib.Path(r'C:\ponte-dominio\fiscal\pis-cofins')
GUARDADOS = PASTA / 'leitura.pickle'
MESES = meses_entre('2025-10', '2026-11')
MESES_XML = ('2026-09', '2026-10', '2026-11')   # o XML de compra que o catálogo da Domínio ainda guarda
MES_LC224 = '2026-04'                            # desde 01/04/2026, a alíquota zero de fora da cesta paga 10%
MES_CAMPO = '2026-05'                            # o item 7.3
REGIMES = {1: 'Real', 5: 'Presumido'}
ALIQUOTA = {1: Decimal('9.25'), 5: Decimal('3.65')}   # o não cumulativo (Real) e o cumulativo (Presumido), em %
PARTE_LC224 = Decimal('0.10')
BASE_QUASE_TODA = Decimal('0.95')   # a apuração pôs na base quase toda a venda do mês: todo CST entrou na base
CST_BASE = {1, 2, 3}
CST_SEM = {4, 5, 6, 7, 8, 9}
CST_CREDITO = set(range(50, 57))
# o CST da compra que diz que o fornecedor vendeu sem o PIS e a Cofins: o 04, o 05 e o 06 do fornecedor (como a fila
# diz) e o que a Domínio guarda do lado de quem compra pra eles: 70 (sem direito a crédito), 73 (alíquota zero) e 75 (ST)
CST_FORNECEDOR = {4, 5, 6, 70, 73, 75}
CST_FORNECEDOR_XML = {'04', '05', '06'}
CST_SEM_INFO = {0, 98, 99, 49}
CST_XML_SEM_INFO = {'02', '49', '98', '99'}   # o 02 do fabricante do monofásico, o fornecedor do Simples, o 'outras'
CFOP_COMPRA = {101, 102, 111, 113, 116, 117, 118, 120, 121, 122, 124, 125, 126, 128, 401, 403, 651, 652}
CFOP_PRODUCAO = {101, 103, 105, 107, 109, 111, 113, 116, 118, 122, 124, 125, 401, 402}
ZERO = Decimal(0)
HORARIO_PROIBIDO = ((datetime.time(6, 50), datetime.time(7, 20)), (datetime.time(8, 20), datetime.time(9, 0)))

# ------------------------------------------------------------------------------------------------ as regras (o item 3)
SUSPENSA = ('1201', '12081000', '23021000', '23033000', '230400')    # Lei 12.865/2013, art. 29
ZERO_10925 = ('07133319', '07133329', '07133399', '100620', '100630', '110620', '110220', '110313', '110419', '010511',
              '11010010', '1001', '1902', '0201', '0202', '02061000', '02062', '02102000', '05069000', '05100010',
              '1502101', '0203', '02063000', '02064', '0207', '0209', '02101', '0204', '02068000', '0302', '0303',
              '0304', '0901', '21011', '17011400', '17019900', '1507', '1508', '1509', '1510', '1511', '1512', '1513',
              '1514', '04051000', '15171000', '3306', '48181000', '300242', '3808', '31')   # Lei 10.925/2004, art. 1º
# a vacina veterinária da lei (3002.30 na TIPI antiga) é a 3002.42 desde a NCM 2022, como na tabela da LC 214 do sistema
LEITE = ('0401', '0402', '0406')   # o leite e os queijos da lista: os NCMs da cesta (a CESTA_LC214); o 04.03, pelo nome
ZERO_10925_FORA = ('03029',)       # o 03.02 menos o 0302.90.00 (a 0302.91, 0302.92 e 0302.99 desde a NCM 2017)
ZERO_10865 = ('07', '08', '0407')                                       # Lei 10.865/2004, art. 28, III
BEBIDA = ('2201', '2202', '2203', '21069010')                           # Lei 13.097/2015, arts. 14 e 28
CONDICAO = ('0102', '0103', '0105', '1003', '1004', '1005', '1006', '1007', '1008')
LEIS = {'suspensa': 'Lei 12.865/2013, art. 29', 'zero': 'Lei 10.925/2004, art. 1º',
        'zero_hf': 'Lei 10.865/2004, art. 28, III', 'bebida': 'Lei 13.097/2015, arts. 14 e 28',
        'fornecedor': 'o CST do fornecedor (monofásico, ST ou alíquota zero)',
        'condicao': 'Lei 12.058/2009, art. 32; Lei 12.350/2010, art. 54; Lei 10.925/2004, arts. 8º e 9º', 'cheia': '—',
        'sem_ncm': '—'}
GRUPOS = ('suspensa', 'zero', 'bebida', 'fornecedor', 'condicao', 'cheia', 'sem_ncm')
RECUPERA = {'suspensa', 'zero', 'bebida', 'fornecedor'}

# a cópia da tabela de NCM conferida nos anexos da LC 214 (tests/operacao-xml.test.mjs, 15/10/2026), dos capítulos 01 a
# 25: o regime 'zero' pelo prefixo mais longo é a Cesta Básica Nacional e os hortícolas, as frutas e os ovos (os anexos I
# e XV), que a LC 224/2025 deixa fora da cobrança de 10% da alíquota zero
CESTA_LC214 = {
    '0101': 'reducao_60', '0102': 'reducao_60', '0103': 'reducao_60', '0104': 'reducao_60', '0105': 'reducao_60',
    '0201': 'zero', '0202': 'zero', '0203': 'zero', '0204': 'zero', '0206': 'zero', '0207': 'zero',
    '02074300': 'cheia', '02075300': 'cheia', '020910': 'zero', '02099000': 'zero', '02101': 'zero',
    '02102000': 'zero', '0210991': 'zero', '02109920': 'zero', '0302': 'zero', '03021': 'reducao_60',
    '03023': 'reducao_60', '03025100': 'reducao_60', '03025200': 'reducao_60', '03025300': 'reducao_60',
    '03029': 'reducao_60', '0303': 'zero', '03031': 'reducao_60', '03034': 'reducao_60', '03036300': 'reducao_60',
    '03036400': 'reducao_60', '03036500': 'reducao_60', '03039': 'reducao_60', '0304': 'zero', '03061': 'reducao_60',
    '030611': 'cheia', '03061500': 'cheia', '03063': 'reducao_60', '03063100': 'cheia', '03063400': 'cheia',
    '03063910': 'cheia', '03073100': 'reducao_60', '03073200': 'reducao_60', '03074200': 'reducao_60',
    '030743': 'reducao_60', '03075100': 'reducao_60', '03075200': 'reducao_60', '03079100': 'reducao_60',
    '03079200': 'reducao_60', '04011010': 'zero', '04011090': 'zero', '04012010': 'zero', '04012090': 'zero',
    '04014010': 'zero', '04015010': 'zero', '04021010': 'zero', '04021090': 'zero', '04022110': 'zero',
    '04022120': 'zero', '04022910': 'zero', '04022920': 'zero', '0403': 'reducao_60', '040510': 'zero',
    '04061010': 'zero', '04061090': 'zero', '04062000': 'zero', '04069010': 'zero', '04069020': 'zero',
    '04069030': 'zero', '04071': 'reducao_60', '04072': 'zero', '0409': 'reducao_60', '06': 'zero', '07': 'zero',
    '07095': 'reducao_60', '0711': 'cheia', '0712': 'reducao_60', '0713': 'reducao_60', '07133319': 'zero',
    '07133329': 'zero', '07133399': 'zero', '07133590': 'zero', '08': 'reducao_60', '08011': 'zero', '0802': 'cheia',
    '0803': 'zero', '0804': 'zero', '0805': 'zero', '0806': 'zero', '080620': 'reducao_60', '0807': 'zero',
    '0808': 'zero', '0809': 'zero', '0810': 'zero', '0811': 'zero', '0812': 'cheia', '0814': 'cheia', '0901': 'zero',
    '0903': 'zero', '10': 'reducao_60', '1001': 'reducao_60', '100590': 'reducao_60', '1006': 'reducao_60',
    '100620': 'zero', '100630': 'zero', '10064000': 'zero', '1101': 'reducao_60', '11010010': 'zero',
    '1102': 'reducao_60', '110220': 'zero', '1103': 'reducao_60', '11031300': 'zero', '110320': 'cheia',
    '1104': 'reducao_60', '110412': 'zero', '11041900': 'zero', '11042200': 'zero', '11042300': 'zero',
    '110430': 'cheia', '1105': 'reducao_60', '1106': 'reducao_60', '110620': 'zero', '110812': 'reducao_60',
    '1201': 'reducao_60', '1202': 'reducao_60', '1203': 'reducao_60', '1204': 'reducao_60', '1205': 'reducao_60',
    '1206': 'reducao_60', '1207': 'reducao_60', '1208': 'reducao_60', '150790': 'reducao_60', '1508': 'reducao_60',
    '1511': 'reducao_60', '1512': 'reducao_60', '1513': 'reducao_60', '15132120': 'zero', '1514': 'reducao_60',
    '1515': 'reducao_60', '151710': 'zero', '17011400': 'zero', '17019900': 'zero', '190110': 'zero',
    '19012010': 'cheia', '19012090': 'cheia', '190211': 'zero', '190219': 'zero', '190220': 'reducao_60',
    '190230': 'reducao_60', '19030000': 'zero', '19059010': 'reducao_60', '19059090': 'cheia', '2002': 'reducao_60',
    '2009': 'reducao_60', '21011': 'zero', '230990': 'reducao_60', '25010020': 'zero', '25010090': 'zero',
}


# ================================================================================================ pedaços puros

def fora_do_horario(agora=None):
    """True quando dá pra consultar o Domínio (fora das horas das tarefas da ponte)."""
    h = (agora or datetime.datetime.now()).time()
    return not any(a <= h < b for a, b in HORARIO_PROIBIDO)


def sem_acento(s):
    return ''.join(c for c in unicodedata.normalize('NFD', str(s or '').upper()) if unicodedata.category(c) != 'Mn')


def ncm8(v):
    d = re.sub(r'\D', '', str(v or ''))
    return d if len(d) == 8 else None


def comeca(ncm, prefixos):
    return any(ncm.startswith(p) for p in prefixos)


def na_cesta(ncm):
    """O regime da LC 214 pelo prefixo mais longo da tabela é 'zero' (os anexos I e XV)."""
    melhor = None
    for p, r in CESTA_LC214.items():
        if ncm.startswith(p) and (melhor is None or len(p) > len(melhor[0])):
            melhor = (p, r)
    return bool(melhor and melhor[1] == 'zero')


def cfop3(v):
    try:
        return int(v) % 1000
    except (TypeError, ValueError):
        return None


def pao_comum(ncm, desc):
    d = sem_acento(desc)
    if re.search(r'TORRAD|RECHE|CHAPA', d):
        return False
    if ncm == '19059090':
        return bool(re.search(r'\bCACETINHOS?\b', d)
                    or re.search(r'\bPA(O|ES|OZINHOS?|EZINHOS?)\b.*\b(FRANC\w*|DE SAL|COMUM|MASSINHA)\b', d))
    if ncm.startswith('190120'):
        return bool(re.search(r'\bMISTURA\b', d) and re.search(r'\bPAO\b', d))
    return False


SEMEADURA = ('10011100', '10019100', '10021000', '10031000', '10041000', '10051000', '10061010', '10071000', '10082100',
             '12023000', '12040010', '12051010', '12059010', '12060010', '12072100', '12073010', '12074010', '12075010',
             '12076010', '12077010')   # os subitens que a própria NCM chama de "para semeadura"


def semente_ou_muda(ncm, d):
    """A semente e a muda pra semeadura e plantio (Lei 10.925/2004, art. 1º, III): a 12.09 e a 06.02, ou o nome com
    semente ou muda e com plantio ou semeadura."""
    return ncm.startswith(('1209', '0602') + SEMEADURA) or bool(re.search(r'\b(SEMENTES?|MUDAS?)\b', d)
                                                     and re.search(r'PLANTIO|SEMEADURA', d))


def leite_da_lista(ncm, d):
    if ncm.startswith(LEITE):
        return na_cesta(ncm)
    return ncm.startswith('04032') or (ncm.startswith('0403') and bool(re.search(r'FERMENTAD|IOG|BEB\.? ?LACT', d)))


def grupo_do_item(ncm, desc, cfop, fornecedor):
    """(grupo, a lei) do item, pela primeira regra que servir. fornecedor: o produto entra no grupo 'fornecedor'."""
    if not ncm:
        return ('fornecedor', LEIS['fornecedor']) if fornecedor else ('sem_ncm', LEIS['sem_ncm'])
    d = sem_acento(desc)
    if comeca(ncm, SUSPENSA):
        return 'suspensa', LEIS['suspensa']
    if (comeca(ncm, ZERO_10925) and not comeca(ncm, ZERO_10925_FORA)) or leite_da_lista(ncm, d) \
            or pao_comum(ncm, desc) or semente_ou_muda(ncm, d) \
            or (ncm.startswith('25') and any(p in d for p in ('CALCARIO', 'CORRETIVO', 'GESSO AGRIC'))):
        return 'zero', LEIS['zero']
    if comeca(ncm, ZERO_10865):
        return 'zero', LEIS['zero_hf']
    if comeca(ncm, BEBIDA) and cfop3(cfop) not in CFOP_PRODUCAO:
        return 'bebida', LEIS['bebida']
    if fornecedor:
        return 'fornecedor', LEIS['fornecedor']
    if comeca(ncm, CONDICAO):
        return 'condicao', LEIS['condicao']
    return 'cheia', LEIS['cheia']


GRUPOS_PC = ('pc_tributada', 'pc_monofasica', 'pc_st', 'pc_aliquota_zero', 'pc_isenta', 'pc_sem_incidencia',
             'pc_suspensa', 'pc_outras')


def grupo_pc(cst):
    """O grupo do piscofins.sql pelo CST do PIS do item (o 0 e o vazio ficam no pc_sem_cst)."""
    if not cst:
        return 'pc_sem_cst'
    return {1: 'pc_tributada', 2: 'pc_tributada', 3: 'pc_tributada', 4: 'pc_monofasica', 5: 'pc_st',
            6: 'pc_aliquota_zero', 7: 'pc_isenta', 8: 'pc_sem_incidencia', 9: 'pc_suspensa'}.get(cst, 'pc_outras')


def pct(a, b):
    return (Decimal(a) / Decimal(b) * 100) if b else None


def p1(v):
    return '—' if v is None else f'{v:.1f}'.replace('.', ',') + '%'


def reais(v):
    s = f'{dec(v).quantize(Decimal("0.01")):,.2f}'
    return 'R$ ' + s.replace(',', '_').replace('.', ',').replace('_', '.')


def mm(m):
    return f'{m[5:7]}/{m[:4]}'


def esc(x):
    return html.escape(str(x))


# ================================================================================================ a leitura

class SqlEmTexto:
    """Uma consulta em texto pro Dominio.rodar (que lê o arquivo pelo read_text e o nome pelo name)."""

    def __init__(self, nome, texto):
        self.name, self._texto = nome, texto

    def read_text(self, encoding=None):
        return self._texto


# o piscofins.sql da ponte, com os apelidos das colunas sem a palavra "pis" (a trava do dado pessoal dos rascunhos não
# deixa: pela ponte, ela não vale). A consulta é a mesma; os nomes voltam no PC.
APELIDOS_PISCOFINS = {'base_pis_cofins': 'base_pc', 'pis_apurado': 'debito_p', 'cofins_apurada': 'debito_c',
                      'creditos_pis_cofins': 'credito_pc', 'pis_cofins_a_recolher': 'saldo_pc'}


def piscofins_sem_pis():
    t = (CONSULTAS / 'piscofins.sql').read_text(encoding='utf-8-sig')
    for a, b in APELIDOS_PISCOFINS.items():
        assert t.count(f'AS {a}') == 1, a
        t = t.replace(f'AS {a}', f'AS {b}')
    return SqlEmTexto('piscofins.sql (com os apelidos sem "pis")', t)


def com_os_nomes(linhas):
    volta = {b: a for a, b in APELIDOS_PISCOFINS.items()}
    return [{volta.get(k, k): v for k, v in l.items()} for l in linhas]


def rodar(dom, arquivo, params, parte):
    if not fora_do_horario():
        raise Parar('chegou a hora das tarefas da ponte: parei antes da próxima consulta')
    return dom.rodar(arquivo, params, parte)


def ler(dom):
    L = {'empresas': rodar(dom, RASCUNHOS / 'saidas_cfop_empresas.sql', [], 'empresas'),
         'faturamento': {}, 'piscofins': {}, 'regime': {}, 'vendas': {}, 'compras': {}, 'xml': {}}
    for m in MESES:
        ini, fim = limites(m)
        L['faturamento'][m] = rodar(dom, CONSULTAS / 'faturamento.sql', [ini, fim], 'faturamento')
        L['piscofins'][m] = com_os_nomes(rodar(dom, piscofins_sem_pis(), [ini, fim], 'piscofins'))
        L['regime'][m] = rodar(dom, AQUI / 'piscofins_ncm_regime.sql', [fim], 'regime')
    for e in as_empresas(L):
        for cod in e['codigos']:
            L['vendas'][cod], L['compras'][cod], L['xml'][cod] = {}, {}, {}
            for m in MESES:
                ini, fim = limites(m)
                L['vendas'][cod][m] = rodar(dom, AQUI / 'piscofins_ncm_vendas.sql', [cod, ini, fim], 'vendas')
                L['compras'][cod][m] = rodar(dom, AQUI / 'piscofins_ncm_compras.sql', [cod, ini, fim], 'compras')
                if m in MESES_XML:
                    for l in rodar(dom, CONSULTAS / 'notas_xml.sql', [cod, ini, fim], 'xml'):
                        ch = str(l.get('chave') or '').strip()
                        if len(ch) == 44:
                            L['xml'][cod].setdefault(ch, l.get('conteudo'))
    return L


def as_empresas(L):
    """[{posicao, doc, codigos, razao, meses: {mês: regime}}] das empresas do regime 1 ou 5 com venda nos segmentos de
    faturamento em algum mês em que eram desse regime, uma por documento, na ordem do menor código."""
    dados = {l['codigo']: l for l in L['empresas']}
    regime = {m: {l['codigo']: l.get('regime') for l in L['regime'][m]} for m in MESES}
    venda = {m: {l['codigo'] for l in L['faturamento'][m] if dec(l.get('receita_mercadorias')) > 0} for m in MESES}
    por_doc = collections.defaultdict(list)
    for c, l in dados.items():
        por_doc[doc_limpo(l.get('documento')) or f'cod{c}'].append(c)
    lista = []
    for d, cods in por_doc.items():
        cods = sorted(cods)
        meses = {}
        for m in MESES:
            rs = {regime[m].get(c) for c in cods if regime[m].get(c) in REGIMES}
            if rs and any(c in venda[m] for c in cods):
                meses[m] = 1 if 1 in rs else 5
        if meses:
            lista.append({'doc': d, 'codigos': cods, 'razao': str(dados[cods[0]].get('razao') or '').strip(),
                          'meses': meses})
    lista.sort(key=lambda e: e['codigos'][0])
    for i, e in enumerate(lista, 1):
        e['posicao'] = i
        rs = collections.Counter(e['meses'].values())
        e['regime'] = rs.most_common(1)[0][0]
        e['regimes'] = sorted(rs)
    return lista


# ================================================================================================ a análise

class Rel:
    def __init__(self):
        self.c = collections.Counter()


def fornecedores_da_empresa(e, L, rel):
    """Os produtos do grupo 'fornecedor': na maior parte das notas de compra (CFOP de compra) do produto nos 14 meses,
    o fornecedor vendeu sem o PIS e a Cofins (o CST 04, 05 ou 06 do XML do fornecedor, quando a Domínio ainda o tem;
    senão o CST da compra na Domínio: 04, 05, 06, 70, 73 ou 75). A nota com o CST que não diz nada (98, 99, 49, vazio) e
    sem o XML fica fora da conta. E o crédito de cada produto por mês (as compras com o CST 50 a 56)."""
    xml_cst = {}
    for cod in e['codigos']:
        for ch, bruto in L['xml'].get(cod, {}).items():
            try:
                n = nfe.ler(bruto)
            except Exception:
                rel.c['xml_ilegivel'] += 1
                continue
            for it in n.get('itens') or []:
                xml_cst[(ch, it.get('n_item'))] = (str(it.get('pis_cst') or '').strip(), ncm8(it.get('ncm')))
    regime_do = {m: {l['codigo']: l.get('regime') for l in L['regime'][m]} for m in MESES}
    votos = collections.defaultdict(lambda: [0, 0, 0])  # produto -> [sem o PIS, com informação, de alíquota zero]
    sem_info = collections.Counter()
    credito = collections.defaultdict(Decimal)          # (produto, mês) -> o crédito do PIS e da Cofins
    vistas = set()
    for cod in e['codigos']:
        for m in MESES:
            for l in L['compras'].get(cod, {}).get(m, []):
                if cfop3(l.get('cfop') or l.get('cfop_segmento')) not in CFOP_COMPRA or not l.get('produto'):
                    continue
                prod = (cod, l['produto'])
                cst = l.get('cst_p')
                if cst is not None and int(cst) in CST_CREDITO:
                    credito[(prod, m)] += dec(l.get('valor_p')) + dec(l.get('valor_c'))
                k = (l.get('nota'), prod)
                if k in vistas:
                    continue
                vistas.add(k)
                xx = xml_cst.get((str(l.get('chave') or '').strip(), l.get('item')))
                if xx and xx[1] and ncm8(l.get('ncm')) and xx[1][:4] != ncm8(l.get('ncm'))[:4]:
                    rel.c['xml_ncm_diferente'] += 1
                    xx = None
                x = xx[0] if xx else None
                reg = regime_do[m].get(cod)
                ci = int(cst) if cst is not None else None
                if x and x not in CST_XML_SEM_INFO:
                    rel.c['compra_pelo_xml'] += 1
                    sim, zero_ = x in CST_FORNECEDOR_XML, x == '06'
                elif ci is not None and ci not in CST_SEM_INFO and reg in REGIMES and not (ci == 70 and reg != 1):
                    rel.c['compra_pela_dominio'] += 1
                    sim, zero_ = ci in CST_FORNECEDOR, ci in (6, 73)
                else:
                    rel.c['compra_sem_informacao'] += 1
                    sem_info[prod] += 1
                    continue
                votos[prod][0] += sim
                votos[prod][1] += 1
                votos[prod][2] += sim and zero_
    forn = {p for p, (s, t, z) in votos.items() if t and s * 2 > t}
    forn_zero = {p for p in forn if votos[p][2] * 2 > votos[p][0]}   # a maior parte do "sem o PIS" é alíquota zero
    return forn, forn_zero, credito, set(sem_info) - set(votos)


def analisar_empresa(e, L, rel):
    cods = set(e['codigos'])
    forn, forn_zero, credito, sem_info = fornecedores_da_empresa(e, L, rel)
    e['produtos_fornecedor'] = len(forn)
    # a apuração e o faturamento do mês
    ap = {m: {} for m in MESES}
    for m in MESES:
        for l in L['piscofins'][m]:
            if l['codigo'] in cods:
                a = ap[m]
                for k in ('base_pis_cofins', 'pis_apurado', 'cofins_apurada', 'pc_tributada', 'pc_monofasica', 'pc_st',
                          'pc_aliquota_zero', 'pc_isenta', 'pc_sem_incidencia', 'pc_suspensa', 'pc_outras',
                          'pc_sem_cst'):
                    a[k] = a.get(k, ZERO) + dec(l.get(k))
    merc = {m: sum((dec(l.get('receita_mercadorias')) for l in L['faturamento'][m] if l['codigo'] in cods), ZERO)
            for m in MESES}
    serv = {m: sum((dec(l.get('receita_servicos')) for l in L['faturamento'][m] if l['codigo'] in cods), ZERO)
            for m in MESES}

    venda_grupo = collections.Counter()
    venda_mes = collections.Counter()
    cobrado = collections.defaultdict(Decimal)        # mês -> o cobrado sem precisar
    cobrado_prod = collections.defaultdict(Decimal)   # (produto, mês) -> o cobrado, antes do crédito
    conferir = collections.defaultdict(Decimal)
    conferir_venda = collections.defaultdict(Decimal)
    contrario = collections.defaultdict(Decimal)
    contrario_lc224 = collections.defaultdict(Decimal)
    por_cst = collections.defaultdict(Decimal)   # o grupo de CST do piscofins.sql -> a soma dos itens (o item 2)
    pc_cst = collections.defaultdict(Decimal)    # e a do piscofins.sql
    apurado = ZERO
    linhas_csv = collections.defaultdict(lambda: {'venda': ZERO, 'icms': ZERO, 'cobrado': ZERO, 'desc': collections.Counter(),
                                                   'grupo': None, 'lei': None})
    campo = collections.defaultdict(lambda: {'venda': ZERO, 'cst': collections.Counter(), 'destino': collections.Counter()})
    campo_mes = collections.defaultdict(Decimal)
    comparar = []
    itens_base = itens_base_com_valor = 0
    razoes = []
    for m in MESES:
        regime = e['meses'].get(m)
        if regime is None:
            continue
        aliq = ALIQUOTA[regime] / 100
        a = ap[m]
        apurado += a.get('pis_apurado', ZERO) + a.get('cofins_apurada', ZERO)
        tot_pc = sum((a.get(k, ZERO) for k in ('pc_tributada', 'pc_monofasica', 'pc_st', 'pc_aliquota_zero',
                                                 'pc_isenta', 'pc_sem_incidencia', 'pc_suspensa', 'pc_outras',
                                                 'pc_sem_cst')), ZERO)
        tributos = sum((dec(l.get('icms')) + dec(l.get('icms_st')) + dec(l.get('ipi')) for cod in e['codigos']
                        for l in L['vendas'].get(cod, {}).get(m, []) if l.get('item') is not None), ZERO)
        liq = tot_pc - serv[m] - tributos
        base_toda = liq > 0 and a.get('base_pis_cofins', ZERO) - serv[m] >= liq * BASE_QUASE_TODA
        rel.c['meses_base_toda'] += base_toda
        soma_itens = soma_seg = ZERO
        segs = set()
        for cod in e['codigos']:
            for l in L['vendas'].get(cod, {}).get(m, []):
                if (cod, l['segmento']) not in segs:
                    segs.add((cod, l['segmento']))
                    soma_seg += dec(l.get('valor_segmento'))
                if l.get('item') is None:
                    continue
                valor = dec(l.get('valor'))
                icms = dec(l.get('icms'))
                soma_itens += valor
                ncm = ncm8(l.get('ncm'))
                prod = (cod, l.get('produto'))
                cfop = l.get('cfop') or l.get('cfop_segmento')
                g, lei = grupo_do_item(ncm, l.get('descricao'), cfop, prod in forn)
                if g == 'cheia' and prod in sem_info:
                    rel.c['venda_cheia_sem_info_da_compra'] += 1
                venda_grupo[g] += valor
                venda_mes[m] += valor
                cst = l.get('cst_p')
                cst = int(cst) if cst is not None else None
                if not serv[m]:
                    por_cst[grupo_pc(cst)] += valor
                em_base = cst in CST_BASE or (base_toda and cst not in CST_SEM)
                vp = dec(l.get('valor_p')) + dec(l.get('valor_c'))
                if cst in CST_BASE:
                    itens_base += 1
                    if vp > 0:
                        itens_base_com_valor += 1
                        bp = dec(l.get('base_p'))
                        if valor > 0 and bp > 0:
                            razoes.append((bp / valor, bp / (valor - icms) if valor - icms > 0 else None))
                liq_item = max(valor - icms - dec(l.get('icms_st')) - dec(l.get('ipi')), ZERO)
                base = dec(l.get('base_p')) if dec(l.get('base_p')) > 0 else liq_item
                cesta = bool(ncm) and (na_cesta(ncm) or (ncm == '19059090' and pao_comum(ncm, l.get('descricao'))))
                zero_fora = (g == 'zero' or (g == 'fornecedor' and prod in forn_zero)) and m >= MES_LC224 and not cesta
                cob = ZERO
                if em_base and (g in RECUPERA or (g == 'condicao' and l.get('destino') == 'cnpj')):
                    cob = vp if vp > 0 else liq_item * aliq
                    if zero_fora:
                        cob = max(cob - base * aliq * PARTE_LC224, ZERO)
                    if g == 'condicao':
                        conferir[m] += cob
                        conferir_venda[m] += valor
                        cob = ZERO
                    else:
                        cobrado_prod[(prod, m)] += cob
                if g == 'cheia' and cst in CST_SEM:
                    contrario[m] += valor
                if g == 'zero' and zero_fora and cst in (6, 7):
                    contrario_lc224[m] += valor
                k = (m, ncm or '', cst, l.get('destino'), g)
                lc = linhas_csv[k]
                lc['venda'] += valor
                lc['icms'] += icms
                lc['cobrado'] += cob
                lc['desc'][(l.get('descricao') or '').strip()] += 1
                lc['grupo'], lc['lei'] = g, lei
                if regime == 5 and ncm and '01' <= ncm[:2] <= '14' and cfop3(cfop) in CFOP_PRODUCAO:
                    rel.c['campo_itens'] += 1
                    e['venda_campo'] = e.get('venda_campo', ZERO) + valor
                if regime == 5:
                    e['venda_presumido'] = e.get('venda_presumido', ZERO) + valor
                    if m == MES_CAMPO:
                        campo_mes[MES_CAMPO] += valor
                if ncm and regime == 5:
                    c4 = campo[(ncm[:4], 'todo')]
                    c4['venda'] += valor
                    c4['cst'][cst] += 1
                    c4['destino'][l.get('destino')] += 1
                    if m == MES_CAMPO:
                        c5 = campo[(ncm[:4], MES_CAMPO)]
                        c5['venda'] += valor
                        c5['cst'][cst] += 1
                        c5['destino'][l.get('destino')] += 1
        comparar.append((m, soma_itens, soma_seg, merc[m], tot_pc - serv[m]))
        if not serv[m]:
            for k in GRUPOS_PC:
                pc_cst[k] += a.get(k, ZERO)
    # o crédito das compras do mesmo produto (só no não cumulativo): no período, produto a produto, e o que sobra repartido
    # nos meses pelo cobrado de cada um
    cob_real = collections.defaultdict(Decimal)
    for (prod, m), v in cobrado_prod.items():
        if e['meses'].get(m) == 1:
            cob_real[prod] += v
        else:
            cobrado[m] += v
    cred_real = collections.defaultdict(Decimal)
    reg_cod = {m: {l['codigo']: l.get('regime') for l in L['regime'][m]} for m in MESES}
    for (prod, m), v in credito.items():
        if reg_cod[m].get(prod[0]) == 1:
            cred_real[prod] += v
    e['credito_descontado'] = ZERO
    for (prod, m), v in cobrado_prod.items():
        if e['meses'].get(m) == 1 and cob_real[prod] > 0:
            liquido = max(cob_real[prod] - cred_real.get(prod, ZERO), ZERO)
            parte = v * liquido / cob_real[prod]
            cobrado[m] += parte
            e['credito_descontado'] += v - parte
    e['venda_grupo'] = venda_grupo
    e['venda'] = sum(venda_grupo.values(), ZERO)
    e['cobrado'] = dict(cobrado)
    e['cobrado_total'] = sum(cobrado.values(), ZERO)
    e['conferir'] = sum(conferir.values(), ZERO)
    e['contrario'] = dict(contrario)
    e['contrario_total'] = sum(contrario.values(), ZERO)
    e['contrario_lc224'] = dict(contrario_lc224)
    e['contrario_lc224_total'] = sum(contrario_lc224.values(), ZERO)
    e['conferir_venda'] = sum(conferir_venda.values(), ZERO)
    e['por_cst'], e['pc_cst'] = por_cst, pc_cst
    e['apurado'] = apurado
    e['comparar'] = comparar
    e['linhas_csv'] = linhas_csv
    e['campo'] = campo
    e['campo_mes'] = campo_mes
    rel.c['itens_base'] += itens_base
    rel.c['itens_base_com_valor'] += itens_base_com_valor
    rel.razoes = getattr(rel, 'razoes', []) + razoes
    return e


# ================================================================================================ os arquivos (só no PC)

CSS = """body{font-family:Segoe UI,Arial,sans-serif;margin:24px;color:#1f2933;max-width:1400px}
h1{font-size:22px} h2{font-size:17px;margin-top:28px} table{border-collapse:collapse;width:100%;font-size:13px}
th,td{border:1px solid #d6dbe1;padding:6px 8px;vertical-align:top;text-align:left} th{background:#eef1f5}
td.n,th.n{text-align:right} .nota{color:#5b6573;font-size:13px} li{margin:4px 0}"""


def escrever_csv_empresa(e):
    linhas = []
    for (m, ncm, cst, destino, g), lc in sorted(e['linhas_csv'].items(), key=lambda x: (x[0][0], x[0][1], str(x[0][2]))):
        desc = lc['desc'].most_common(1)[0][0] if lc['desc'] else ''
        if desc[:1] in ('=', '+', '-', '@'):
            desc = "'" + desc
        linhas.append([mm(m), texto(ncm), desc, '' if cst is None else f'{cst:02d}', destino or '',
                       f'{lc["venda"]:.2f}'.replace('.', ','), f'{lc["icms"]:.2f}'.replace('.', ','), g, lc['lei'],
                       f'{lc["cobrado"]:.2f}'.replace('.', ',')])
    escrever_csv(PASTA / f'{e["codigos"][0]}.csv',
                 ['mês', 'NCM', 'a descrição mais comum', 'CST do PIS', 'destino', 'venda (valor contábil)',
                  'ICMS destacado', 'grupo', 'a lei', 'cobrado sem precisar (no Real, antes do crédito das compras)'],
                 linhas)


def escrever_indice(lista, lida_em):
    linhas = []
    for e in sorted(lista, key=lambda e: (-e['cobrado_total'], e['posicao'])):
        vg = ' · '.join(f'{g}: {reais(e["venda_grupo"][g])}' for g in GRUPOS if e['venda_grupo'].get(g))
        meses = ' · '.join(f'{mm(m)}: {reais(v)}' for m, v in sorted(e['cobrado'].items()) if v > 0)
        contr = ' · '.join(f'{mm(m)}: {reais(v)}' for m, v in sorted(e['contrario'].items()) if v > 0)
        cod = esc(e['codigos'][0])
        linhas.append(
            f'<tr><td>{esc(e["razao"] or "—")}<br><span class="nota">código {esc(", ".join(map(str, e["codigos"])))}'
            f'</span></td><td>{esc(" e ".join(REGIMES[r] for r in e["regimes"]))}</td><td>{esc(vg or "—")}</td>'
            f'<td class="n">{reais(e["cobrado_total"])}<br><span class="nota">{esc(meses or "—")}</span></td>'
            f'<td class="n">{reais(e["conferir"])}</td><td class="n">{reais(e["contrario_total"])}<br>'
            f'<span class="nota">{esc(contr or "—")}</span></td><td><a href="{cod}.csv">{cod}.csv</a></td></tr>')
    h = ['<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>O PIS e a Cofins das vendas pelo produto'
         f'</title><style>{CSS}</style></head><body><h1>O PIS e a Cofins das vendas do Presumido e do Real, pelo produto'
         '</h1>',
         f'<p class="nota">Gerado em {esc(lida_em)} pelo piscofins_ncm.py (a fila de 23/12/2026), com o que o Domínio '
         'tinha nesse dia: as vendas de 10/2025 a 11/2026, nos meses em que a empresa era do Presumido ou do Real. Só no '
         'PC. Nada foi importado nem mudado no Domínio.</p>',
         '<h2>As regras, e o que fazer</h2><ul>'
         '<li><b>Suspensa</b> (a soja, 12.01, e os farelos e as tortas 2302.10, 2303.30 e 2304.00): a venda sai sem o PIS e '
         'a Cofins, qualquer que seja o comprador (Lei 12.865/2013, art. 29).</li>'
         '<li><b>Alíquota zero</b>: os produtos da Lei 10.925/2004, art. 1º (o arroz, o feijão, as carnes, o leite e os '
         'queijos da lista, o café, o açúcar, os óleos, o adubo, a semente e a muda, o pão comum…) e os hortícolas, as '
         'frutas e os ovos (Lei 10.865/2004, art. 28, III). Desde 01/04/2026, o que é de fora da Cesta Básica Nacional paga '
         '10% da alíquota (LC 224/2025): aqui conta só o que passou disso.</li>'
         '<li><b>Bebida</b> (a água, o refrigerante, a cerveja e o 2106.90.10): na revenda do varejista, sem o PIS e a '
         'Cofins (Lei 13.097/2015, arts. 14 e 28).</li>'
         '<li><b>Fornecedor</b>: o produto que o fornecedor vende monofásico, por ST ou com alíquota zero (perfumaria, '
         'remédio, pneu, combustível…), pelo CST das notas de compra dele.</li>'
         '<li><b>A conferir</b>: o gado vivo, as aves e os grãos (01.02, 01.03, 01.05, 10.03 a 10.08) vendidos pra empresa: '
         'a suspensão depende de quem compra (Lei 12.058/2009, art. 32; Lei 12.350/2010, art. 54; Lei 10.925/2004, arts. 8º '
         'e 9º).</li>'
         '<li><b>O contrário</b>: o produto que paga o PIS e a Cofins vendido com o CST de quem não paga (04 a 09): o risco '
         'é ter pago a menos.</li>'
         '<li><b>O que fazer</b>: acertar o CST do produto no cadastro do Domínio; retificar a EFD-Contribuições dos meses; '
         'pedir a compensação (até 5 anos). Confira cada caso antes: a regra é pelo NCM do cadastro.</li></ul>',
         '<p class="nota">O cobrado sem precisar é o PIS e a Cofins que o próprio item levou (sem ele, a venda menos o ICMS '
         'destacado, o ICMS-ST e o IPI, vezes 3,65% no Presumido e 9,25% no Real); no Real, menos o crédito das compras do '
         'mesmo produto nos 14 meses, repartido pelos meses do cobrado. O CSV mostra o cobrado antes desse crédito.</p>',
         '<table><tr><th>empresa</th><th>regime</th><th>a venda dos 14 meses por grupo</th><th class="n">cobrado sem '
         'precisar</th><th class="n">a conferir</th><th class="n">o contrário (venda)</th><th>CSV</th></tr>',
         *linhas, '</table></body></html>']
    (PASTA / 'indice.html').write_text('\n'.join(h), encoding='utf-8')


# ================================================================================================ o registro (só contagens)

def resumo(lista, rel, tempos):
    out = [f'empresas: {len(lista)} · ' + ' · '.join(
        f'{e["posicao"]} {" e ".join(REGIMES[r] for r in e["regimes"])}' for e in lista)]
    c = rel.c
    out.append(f'itens com o CST 01 a 03: {c["itens_base"]} · com o valor do PIS ou da Cofins no item '
               f'{c["itens_base_com_valor"]} ({p1(pct(c["itens_base_com_valor"], c["itens_base"]))})')
    rz = sorted(r[0] for r in getattr(rel, 'razoes', []))
    rz2 = sorted(r[1] for r in getattr(rel, 'razoes', []) if r[1] is not None)
    if rz:
        def med(v):
            return v[len(v) // 2]
        out.append(f'a base do item ÷ o valor contábil: mediana {p1(med(rz) * 100)} · ÷ (o valor menos o ICMS): mediana '
                   f'{p1(med(rz2) * 100) if rz2 else "—"} · iguais ao valor menos o ICMS (±0,5%): '
                   f'{p1(pct(sum(1 for x in rz2 if abs(x - 1) <= Decimal("0.005")), len(rz2)))}')
    out.append(f'compras pro grupo fornecedor: pelo XML {c["compra_pelo_xml"]} · pela Domínio {c["compra_pela_dominio"]}'
               f' · sem informação (98, 99, 49) {c["compra_sem_informacao"]} · XML ilegível {c["xml_ilegivel"]} · '
               f'XML com o NCM diferente do item (fora) {c["xml_ncm_diferente"]} · '
               f'itens de venda no grupo cheia de produto só com compra sem informação '
               f'{c["venda_cheia_sem_info_da_compra"]} · meses com a base quase toda a venda {c["meses_base_toda"]}')
    out.append('a soma do mês contra o piscofins.sql (o item 2), por posição: a diferença no período entre os itens e o '
               'piscofins.sql menos os serviços · entre os segmentos e a receita_mercadorias · os meses com venda e sem '
               'item nenhum · os meses em que a diferença dos itens passa de 1%:')
    for e in lista:
        it = sum((i for _, i, _, _, _ in e['comparar']), ZERO)
        sg = sum((x for _, _, x, _, _ in e['comparar']), ZERO)
        mr = sum((x for _, _, _, x, _ in e['comparar']), ZERO)
        pc = sum((x for _, _, _, _, x in e['comparar']), ZERO)
        sem = [m for m, i, x, _, _ in e['comparar'] if x and not i]
        mais = [m for m, i, _, _, x in e['comparar'] if x and abs(i - x) > x / 100]
        out.append(f'  {e["posicao"]}: {p1(pct(abs(it - pc), pc))} · {p1(pct(abs(sg - mr), mr))} · '
                   f'{len(sem)} ({", ".join(mm(m) for m in sem) or "nenhum"}) · '
                   f'{", ".join(mm(m) for m in mais) or "nenhum"} · os itens ÷ os segmentos {p1(pct(it, sg))}')
    out.append('o item 2 por grupo de CST, nos meses sem serviço: a maior diferença entre os itens e o pc_* do '
               'piscofins.sql, por posição:')
    for e in lista:
        difs = [(k, pct(abs(e['por_cst'].get(k, ZERO) - e['pc_cst'].get(k, ZERO)), e['pc_cst'].get(k, ZERO)))
                for k in GRUPOS_PC if e['pc_cst'].get(k)]
        pior = max(difs, key=lambda x: x[1]) if difs else None
        out.append(f'  {e["posicao"]}: ' + (f'{pior[0]} {p1(pior[1])}' if pior else '—'))
    out.append('por posição (a venda por grupo | cobrado sem precisar ÷ apurado | meses de mais peso | a venda a conferir ÷ '
               'venda | contrário ÷ venda | o contrário da LC 224 ÷ venda | o crédito do Real descontado ÷ o cobrado antes '
               'dele):')
    for e in lista:
        vg = ', '.join(f'{g} {p1(pct(e["venda_grupo"][g], e["venda"]))}' for g in GRUPOS if e['venda_grupo'].get(g))
        top = sorted(((v, m) for m, v in e['cobrado'].items() if v > 0), reverse=True)[:3]
        out.append(f'  {e["posicao"]} | {vg or "—"} | {p1(pct(e["cobrado_total"], e["apurado"]))} | '
                   f'{", ".join(mm(m) for _, m in sorted(top, key=lambda x: x[1])) or "—"} | '
                   f'{p1(pct(e["conferir_venda"], e["venda"]))} | {p1(pct(e["contrario_total"], e["venda"]))}'
                   + (f' (meses {", ".join(mm(m) for m, v in sorted(e["contrario"].items()) if v > 0)})'
                      if e['contrario_total'] else '')
                   + f' | {p1(pct(e["contrario_lc224_total"], e["venda"]))} | '
                     f'{p1(pct(e["credito_descontado"], e["cobrado_total"] + e["credito_descontado"]))}')
    campo = [e for e in lista if e.get('venda_campo')]
    out.append(f'empresas do Presumido com venda de produção própria dos capítulos 01 a 14: {len(campo)}')
    for e in sorted(campo, key=lambda e: -e['venda_campo'])[:1]:
        tot = e.get('venda_presumido', ZERO)   # toda a venda do Presumido, com e sem o NCM
        tot5 = e['campo_mes'].get(MES_CAMPO, ZERO)
        out.append(f'  posição {e["posicao"]}: NCM4 | período | {mm(MES_CAMPO)} | CST | destino')
        for (n4, q), v in sorted(((k, v) for k, v in e['campo'].items() if k[1] == 'todo'), key=lambda x: -x[1]['venda']):
            if pct(v['venda'], tot) is None or pct(v['venda'], tot) < Decimal('0.5'):
                continue
            v5 = e['campo'].get((n4, MES_CAMPO))
            cst = v['cst'].most_common(1)[0][0]
            out.append(f'    {n4[:2]}.{n4[2:]} | {p1(pct(v["venda"], tot))} | '
                       f'{p1(pct(v5["venda"], tot5)) if v5 and tot5 else "—"} | '
                       f'{"" if cst is None else f"{cst:02d}"} | {v["destino"].most_common(1)[0][0]}')
    out.append('tempo: ' + ' · '.join(f'{k} {v:.0f} s' for k, v in tempos.items()))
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
        tempos = collections.Counter(L.get('tempos', {}))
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
        L['tempos'] = dict(dom.tempos)
        if a.guardar:
            PASTA.mkdir(parents=True, exist_ok=True)
            with open(GUARDADOS, 'wb') as f:
                pickle.dump(L, f)
    lista = as_empresas(L)
    rel = Rel()
    for e in lista:
        analisar_empresa(e, L, rel)
    PASTA.mkdir(parents=True, exist_ok=True)
    for velho in PASTA.glob('*.csv'):
        velho.unlink()
    for e in lista:
        escrever_csv_empresa(e)
    escrever_indice(lista, L.get('lida_em', ''))
    for linha in resumo(lista, rel, tempos):
        print(linha)
    print(f'tempo total: {time.monotonic() - t0:.0f} s')
    return 0


if __name__ == '__main__':
    sys.exit(main())
