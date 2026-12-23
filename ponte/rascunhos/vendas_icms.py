"""Rascunho (22/12/2026, a fila docs/FILA-CODE-2026-12-22-VENDAS-ICMS.md), fora da ponte: que parte da venda de cada
empresa do Simples tem cada tratamento do ICMS (com ICMS-ST, isenta ou diferida, base reduzida, tributada), pelo que o
fornecedor pôs na nota de compra do mesmo NCM, de 12/2025 a 11/2026, em proporção.

Só lê o Domínio, pela conexão da ponte (a classe Dominio do saidas_cfop.py), mês a mês. As empresas são as do
empresas.json da fila de 08/12 (C:\\ponte-dominio\\fiscal\\saidas-cfop\\). Tudo o que é das empresas fica lá: o
vendas-por-icms.csv de cada uma (uma linha por NCM) e, com o --guardar, os itens lidos (pra rodar de novo sem ler o
Domínio, com o --dos-guardados). Na tela, só percentuais, contagens e a posição da empresa na lista (empresa 1,
empresa 2): nunca o nome, o código, o CNPJ, um produto, um NCM, uma chave ou um valor.

    py -3 ponte\\rascunhos\\vendas_icms.py [--guardar | --dos-guardados]

Fora das horas das tarefas da ponte (6h50 às 7h20, 8h20 às 9h): dentro delas, para antes do mês seguinte (saída 1).
"""
import argparse
import collections
import datetime
import pathlib
import pickle
import sys
import time
from decimal import Decimal

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[2]))

from ponte import nfe  # noqa: E402
from ponte.rascunhos.saidas_cfop import (  # noqa: E402
    CONSULTAS, Dominio, PASTA, Parar, br_num, codigo_do_erro, com_st, dec, empresas_da_lista, escrever_csv, limites,
    meses_entre, nome_da_pasta, texto)

AQUI = pathlib.Path(__file__).resolve().parent
MESES = meses_entre('2025-12', '2026-11')
TRIMESTRES = (('12/2025 a 02/2026', ('2025-12', '2026-01', '2026-02')),
              ('03 a 05/2026', ('2026-03', '2026-04', '2026-05')),
              ('06 a 08/2026', ('2026-06', '2026-07', '2026-08')),
              ('09 a 11/2026', ('2026-09', '2026-10', '2026-11')))
MESES_XML = ('2026-10', '2026-11')          # o XML de entrada que o catálogo da Domínio ainda guarda (a fila de 08/12)
GUARDADOS = 'vendas-icms-itens.pickle'      # na pasta de cada empresa, com o --guardar
# os três últimos dígitos dos CFOPs de compra de mercadoria pra revenda ou insumo (os do ponte/consultas/compras.sql)
CFOP_COMPRA = {101, 102, 111, 113, 116, 117, 118, 120, 121, 122, 124, 125, 126, 128, 401, 403, 651, 652}
CSOSN = {101, 102, 103, 201, 202, 203, 300, 400, 500, 900}
CSOSN_ST = {201, 202, 203, 500}
CSOSN_SIMPLES = {101, 102, 103, 300, 400, 900}
CST_ST = {10, 30, 60, 70}
CST_ISENTA = {40, 41, 50}
REGIME_SIMPLES = {'S', 'P'}                 # effornece.regime_for: ME e EPP do Simples Nacional
CLASSES = ('st', 'isenta', 'reduzida', 'tributada', 'simples', 'sem_destaque')
NOMES = {'st': 'ST', 'isenta': 'isenta ou diferida', 'reduzida': 'reduzida', 'tributada': 'tributada',
         'simples': 'só de fornecedor do Simples', 'sem_destaque': 'sem destaque', 'sem_compra': 'sem compra'}
DESTINOS = {'cnpj': 'NF-e pra CNPJ', 'pf_produtor': 'NF-e pra CPF com inscrição de produtor', 'pf': 'NF-e pra CPF',
            'sem': 'NF-e sem documento do destinatário'}
ZERO = Decimal(0)
# as horas das tarefas da ponte (a fila: não rodar nada entre 6h50 e 7h20, nem entre 8h20 e 9h00)
HORARIO_PROIBIDO = ((datetime.time(6, 50), datetime.time(7, 20)), (datetime.time(8, 20), datetime.time(9, 0)))


# ================================================================================================ pedaços puros

def fora_do_horario(agora=None):
    """True quando dá pra consultar o Domínio (fora das horas das tarefas da ponte)."""
    h = (agora or datetime.datetime.now()).time()
    return not any(a <= h < b for a, b in HORARIO_PROIBIDO)


def cfop3(v):
    try:
        return int(v) % 1000
    except (TypeError, ValueError):
        return None


def ncm_de(v):
    d = ''.join(c for c in str(v or '') if c.isdigit())
    return d if len(d) == 8 else None


def cst_de(v):
    """(tipo, código) da situação tributária guardada: ('csosn', 102), ('cst', 60) ou (None, None). O CST com a origem
    na frente (160, 260…) perde a origem; 300, 400 e 500 são lidos como CSOSN (o CST 00 com a origem 3, 4 ou 5 dá o mesmo
    número: o script conta quantos são de fornecedor do regime normal)."""
    if v is None:
        return None, None
    try:
        n = int(v)
    except (TypeError, ValueError):
        return None, None
    if n in CSOSN:
        return 'csosn', n
    if 0 <= n < 1000:
        return 'cst', n % 100
    return None, None


def classe_pela_cst(tipo, cst, icms, st):
    """A classe do item pela situação tributária (o item 1 da fila)."""
    if st > 0 or (tipo == 'cst' and cst in CST_ST) or (tipo == 'csosn' and cst in CSOSN_ST):
        return 'st'
    if tipo == 'csosn':
        return 'simples'
    if tipo == 'cst':
        if cst == 20:
            return 'reduzida'
        if cst in CST_ISENTA or (cst == 51 and icms <= 0):
            return 'isenta'
        if cst in (0, 51) or icms > 0:
            return 'tributada'
    return 'tributada' if icms > 0 else 'sem_destaque'


def classe_pelo_icms(valor, base, icms, st):
    """A classe do item pelo ICMS dele, quando a situação tributária guardada é a do livro (o item 1 da fila)."""
    if st > 0:
        return 'st'
    if icms > 0:
        return 'reduzida' if base > 0 and base < valor * Decimal('0.9') else 'tributada'
    return 'sem_destaque'


def pcts(c, chaves):
    """Os percentuais inteiros de cada chave sobre a soma delas (vazio quando a soma é zero)."""
    tot = sum((c.get(k, ZERO) for k in chaves), ZERO)
    if tot <= 0:
        return None
    return {k: int((c.get(k, ZERO) * 100 / tot).quantize(Decimal(1), rounding='ROUND_HALF_UP')) for k in chaves}


def linha_pct(p, chaves):
    if p is None:
        return '—'
    return ' · '.join(f'{NOMES.get(k, k)} {p[k]}%' for k in chaves)


def aliquota_de(l):
    a = dec(l.get('aliquota_icms'))
    if a > 0:
        return a
    b, v = dec(l.get('base_icms')), dec(l.get('valor_icms'))
    return (v * 100 / b).quantize(Decimal('0.01')) if b > 0 else ZERO


# ================================================================================================ a leitura

def ler_empresa(dom, e):
    """Os itens de compra e de venda dos 12 meses e o XML das entradas de 10 e 11/2026, de todos os códigos."""
    compras, vendas, xml = {}, {}, {}
    for mes in MESES:
        if not fora_do_horario():
            raise Parar(f'parei antes de {mes} da empresa {e["posicao"]}: o horário das tarefas da ponte (6h50 às 7h20, '
                        f'8h20 às 9h); rode de novo depois')
        ini, fim = limites(mes)
        compras[mes], vendas[mes] = [], []
        for cod in e['codigos']:
            for l in dom.rodar(AQUI / 'vendas_icms_compras.sql', [cod, ini, fim], 'compras'):
                l['codigo'] = cod
                compras[mes].append(l)
            for l in dom.rodar(AQUI / 'vendas_icms_vendas.sql', [cod, ini, fim], 'vendas'):
                l['codigo'] = cod
                vendas[mes].append(l)
        if mes in MESES_XML:
            for cod in e['codigos']:
                for l in dom.rodar(CONSULTAS / 'notas_xml.sql', [cod, ini, fim], 'xml'):
                    ch = str(l.get('chave') or '').strip()
                    if len(ch) == 44 and ch not in xml:
                        xml[ch] = l.get('conteudo')
        print(f'empresa {e["posicao"]}: {mes} lido', flush=True)
    return {'compras': compras, 'vendas': vendas, 'xml': xml}


# ================================================================================================ as contas

def conferir_cst(dados):
    """A situação tributária guardada na Domínio é a da nota do fornecedor? Pelo XML das entradas de 10 e 11/2026: o
    item da Domínio (pela chave e pelo número do item, com o mesmo valor) contra o do XML. Devolve as contagens."""
    r = collections.Counter()
    xml_itens = {}
    for ch, bruto in dados['xml'].items():
        try:
            n = nfe.ler(bruto)
        except Exception:
            r['xml_ilegivel'] += 1
            continue
        for it in n.get('itens') or []:
            xml_itens[(ch, it['n_item'])] = it
    for mes in MESES_XML:
        for l in dados['compras'][mes]:
            if cfop3(l.get('cfop') or l.get('cfop_segmento')) not in CFOP_COMPRA:
                continue
            ch = str(l.get('chave') or '').strip()
            it = xml_itens.get((ch, l.get('item')))
            if it is None:
                r['sem_xml'] += 1
                continue
            if abs(dec(it.get('valor_total')) - dec(l.get('valor_item'))) > Decimal('0.01'):
                r['valor_diferente'] += 1
                continue
            r['comparados'] += 1
            tipo, cst = cst_de(l.get('cst'))
            if it.get('csosn'):
                x = ('csosn', int(it['csosn']))
            elif it.get('icms_cst'):
                x = ('cst', int(it['icms_cst']) % 100)
            else:
                x = (None, None)
            if (tipo, cst) == x:
                r['igual'] += 1
            st, icms = dec(l.get('valor_st')), dec(l.get('valor_icms'))
            if classe_pela_cst(tipo, cst, icms, st) == classe_pela_cst(x[0], x[1], dec(it.get('icms_valor')),
                                                                       dec(it.get('icms_st_valor'))):
                r['mesma_classe'] += 1
    return r


def de_compra(l):
    return cfop3(l.get('cfop') or l.get('cfop_segmento')) in CFOP_COMPRA


def contas(e, dados, pela_cst):
    """Tudo o que vai pro registro, de uma empresa, e as linhas do CSV."""
    out = {'posicao': e['posicao']}
    # ---- as compras
    comp_mes = {m: collections.Counter() for m in MESES}
    por_ncm = collections.defaultdict(collections.Counter)
    icms_nao_st, valor_nao_st = ZERO, ZERO
    icms_nao_st_ns, valor_nao_st_ns = ZERO, ZERO
    rs = collections.Counter()
    cst_dist = collections.Counter()
    n_itens = n_fora = n_cfop_dif = n_sem_ncm = n_csosn_normal = 0
    for mes in MESES:
        for l in dados['compras'][mes]:
            if not de_compra(l):
                n_fora += 1
                continue
            if l.get('cfop') and l.get('cfop_segmento') and cfop3(l['cfop']) != cfop3(l['cfop_segmento']):
                n_cfop_dif += 1
            n_itens += 1
            valor = dec(l.get('valor_item')) - dec(l.get('desconto'))
            icms, st, base = dec(l.get('valor_icms')), dec(l.get('valor_st')), dec(l.get('base_icms'))
            tipo, cst = cst_de(l.get('cst'))
            cst_dist[f'{tipo or "—"} {"" if cst is None else cst}'.strip()] += 1
            if tipo == 'csosn' and cst in (300, 400, 500) and str(l.get('regime') or '').upper() not in REGIME_SIMPLES:
                n_csosn_normal += 1
            k = classe_pela_cst(tipo, cst, icms, st) if pela_cst else classe_pelo_icms(valor, base, icms, st)
            comp_mes[mes][k] += valor
            ncm = ncm_de(l.get('ncm'))
            if ncm is None:
                n_sem_ncm += 1
            else:
                por_ncm[ncm][k] += valor
            if k != 'st':
                icms_nao_st += icms
                valor_nao_st += valor
                if k != 'simples':
                    icms_nao_st_ns += icms
                    valor_nao_st_ns += valor
            if k == 'tributada' and str(l.get('uf') or '').strip().upper() == 'RS':
                if (tipo == 'cst' and cst == 51) or dec(l.get('icms_diferido')) > 0:
                    rs['diferimento'] += valor
                else:
                    a = aliquota_de(l)
                    rs[{Decimal(12): 'a12', Decimal(17): 'a17', Decimal(25): 'a25'}.get(a.normalize() if a else a,
                                                                                          'outra')] += valor
    out['compras_itens'] = n_itens
    out['compras_fora'] = n_fora
    out['compras_cfop_dif'] = n_cfop_dif
    out['compras_sem_ncm'] = n_sem_ncm
    out['csosn_normal'] = n_csosn_normal
    out['cst_dist'] = cst_dist
    ano = collections.Counter()
    for m in MESES:
        ano.update(comp_mes[m])
    out['compras_ano'] = pcts(ano, CLASSES)
    out['compras_tri'] = [(n, pcts(sum((comp_mes[m] for m in ms), collections.Counter()), CLASSES))
                          for n, ms in TRIMESTRES]
    out['icms_nao_st'] = (icms_nao_st * 100 / valor_nao_st).quantize(Decimal('0.1')) if valor_nao_st > 0 else None
    out['icms_nao_st_ns'] = ((icms_nao_st_ns * 100 / valor_nao_st_ns).quantize(Decimal('0.1'))
                             if valor_nao_st_ns > 0 else None)
    out['rs'] = pcts(rs, ('a12', 'a17', 'a25', 'diferimento', 'outra'))
    # a proporção das classes de cada NCM comprado (sem o "fornecedor do Simples", salvo quando só há ele)
    prop = {}
    for ncm, c in por_ncm.items():
        sem_simples = {k: v for k, v in c.items() if k != 'simples' and v > 0}
        base = sem_simples if sum(sem_simples.values(), ZERO) > 0 else {k: v for k, v in c.items() if v > 0}
        tot = sum(base.values(), ZERO)
        if tot > 0:
            prop[ncm] = {k: v / tot for k, v in base.items()}
    # ---- as vendas
    notas_mes = {m: set() for m in MESES}
    for m in MESES:
        for l in dados['vendas'][m]:
            if str(l.get('faturamento') or '').upper() == 'S':
                notas_mes[m].add((l.get('codigo'), l.get('nota')))
    media = sum(len(v) for v in notas_mes.values()) / len(MESES)
    fora = [m for m in MESES if len(notas_mes[m]) < media / 2]
    out['meses_venda'] = len(MESES) - len(fora)
    out['meses_fora'] = fora
    # os meses lançados em poucos produtos (menos da metade da mediana dos meses que entram): o tratamento pelo NCM vale
    # menos neles; a conta da fila os mantém, e uma linha à parte diz como fica sem eles
    produtos_mes = {m: len({(l.get('codigo'), (l.get('descricao') or '').strip()) for l in dados['vendas'][m]
                            if str(l.get('faturamento') or '').upper() == 'S'}) for m in MESES if m not in fora}
    qtd = sorted(produtos_mes.values())
    mediana = qtd[len(qtd) // 2] if qtd else 0
    poucos = [m for m, q in produtos_mes.items() if q < mediana / 2]
    out['produtos_mes'] = produtos_mes
    out['meses_poucos_produtos'] = poucos
    venda_mes = {m: collections.Counter() for m in MESES}
    venda_ncm = collections.Counter()
    desc_ncm = collections.defaultdict(collections.Counter)
    destino = collections.Counter()
    clientes_nfce = set()
    st_decl = ZERO
    total = ZERO
    n_vitens = n_vsem_ncm = 0
    for m in MESES:
        if m in fora:
            continue
        for l in dados['vendas'][m]:
            if str(l.get('faturamento') or '').upper() != 'S':
                continue
            n_vitens += 1
            v = dec(l.get('valor_item')) - dec(l.get('desconto'))
            total += v
            ncm = ncm_de(l.get('ncm'))
            if ncm is None:
                n_vsem_ncm += 1
            p = prop.get(ncm) if ncm else None
            if p is None:
                venda_mes[m]['sem_compra'] += v
            else:
                for k, f in p.items():
                    venda_mes[m][k] += v * f
            if ncm:
                venda_ncm[ncm] += v
                desc_ncm[ncm][(l.get('descricao') or '').strip()] += v
            # a NFC-e vai pro cliente genérico do consumidor (um só cadastro, com documento): é a venda sem destinatário
            modelo = str(l.get('modelo') or '').strip()
            if modelo == '65':
                destino['sem destinatário (NFC-e)'] += v
                clientes_nfce.add((l.get('codigo'), str(l.get('nota') or '').rsplit('|', 1)[-1]))
            else:
                destino[DESTINOS.get(l.get('destino'), 'outro')] += v
            tipo, cst = cst_de(l.get('cst'))
            if com_st(l.get('cfop') or l.get('cfop_segmento')) or (tipo == 'csosn' and cst == 500):
                st_decl += v
    out['vendas_itens'] = n_vitens
    out['vendas_sem_ncm'] = n_vsem_ncm
    cls_venda = CLASSES + ('sem_compra',)
    ano_v = collections.Counter()
    for m in MESES:
        ano_v.update(venda_mes[m])
    out['vendas_ano'] = pcts(ano_v, cls_venda)
    out['vendas_tri'] = [(n, pcts(sum((venda_mes[m] for m in ms if m not in fora), collections.Counter()),
                                  cls_venda)) for n, ms in TRIMESTRES]
    out['destino'] = pcts(destino, sorted(destino))
    out['clientes_nfce'] = len(clientes_nfce)
    sem_poucos = collections.Counter()
    for m in MESES:
        if m not in poucos:
            sem_poucos.update(venda_mes[m])
    out['vendas_sem_poucos'] = pcts(sem_poucos, cls_venda) if poucos else None
    out['st_declarado'] = int((st_decl * 100 / total).quantize(Decimal(1), rounding='ROUND_HALF_UP')) if total else None
    out['st_pelas_compras'] = out['vendas_ano']['st'] if out['vendas_ano'] else None
    # ---- os NCM com mais de uma classe nas compras (a menor com 10% ou mais do valor do NCM)
    mistos = {n for n, p in prop.items() if sum(1 for f in p.values() if f >= Decimal('0.1')) >= 2}
    vendidos = set(venda_ncm)
    out['ncm_vendidos'] = len(vendidos)
    out['ncm_mistos'] = len(vendidos & mistos)
    tot_ncm = sum(venda_ncm.values(), ZERO)
    out['venda_mistos'] = (int((sum((venda_ncm[n] for n in vendidos & mistos), ZERO) * 100 / tot_ncm)
                               .quantize(Decimal(1), rounding='ROUND_HALF_UP')) if tot_ncm else None)
    out['ncm_sem_compra'] = len(vendidos - set(prop))
    # ---- o CSV
    linhas = []
    for ncm, v in sorted(venda_ncm.items(), key=lambda x: -x[1]):
        p = prop.get(ncm)
        desc = desc_ncm[ncm].most_common(1)[0][0] if desc_ncm[ncm] else ''
        cols = []
        for k in cls_venda:
            if p is None:
                f = 100 if k == 'sem_compra' else 0
            else:
                f = int((p.get(k, ZERO) * 100).quantize(Decimal(1), rounding='ROUND_HALF_UP')) if k != 'sem_compra' else 0
            cols.append(f)
        linhas.append([texto(ncm), desc, br_num(v, 2)] + cols)
    out['csv'] = linhas
    return out


CAB_CSV = ['NCM (cadastro)', 'descrição do produto que mais vende no NCM', 'venda de 12/2025 a 11/2026 (o item menos o '
           'desconto)'] + [f'% {NOMES[k]}' for k in CLASSES + ('sem_compra',)]


# ================================================================================================ a linha de comando

def main():
    ap = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    ap.add_argument('--guardar', action='store_true', help='guarda os itens lidos na pasta de cada empresa (no PC)')
    ap.add_argument('--dos-guardados', action='store_true', help='usa os itens guardados, sem ler o Domínio')
    args = ap.parse_args()
    t0 = time.monotonic()
    dom = None
    try:
        if not args.dos_guardados:
            dom = Dominio()
            lista, _ = empresas_da_lista(argparse.Namespace(cnpj=None), dom)
        else:
            lista, _ = empresas_da_lista(argparse.Namespace(cnpj=None), None)
        for e in sorted(lista, key=lambda x: x['posicao']):
            pasta = PASTA / nome_da_pasta(e['razao'], e['posicao'])
            g = pasta / GUARDADOS
            if args.dos_guardados:
                dados = pickle.loads(g.read_bytes())
            else:
                dados = ler_empresa(dom, e)
                if args.guardar:
                    pasta.mkdir(parents=True, exist_ok=True)
                    g.write_bytes(pickle.dumps(dados))
            conf = conferir_cst(dados)
            dist = collections.Counter()
            for m in MESES:
                for l in dados['compras'][m]:
                    if de_compra(l):
                        dist[l.get('cst')] += 1
            maior = max(dist.values()) / sum(dist.values()) if dist else 0
            # a situação tributária vale quando ela é a da nota: o mesmo número do XML em 90% ou mais dos itens comparados
            # (a do livro, sempre a mesma pro Simples, não bateria com a da nota do fornecedor)
            pela_cst = conf['comparados'] > 0 and conf['igual'] / conf['comparados'] >= 0.9
            r = contas(e, dados, pela_cst)
            escrever_csv(pasta / 'vendas-por-icms.csv', CAB_CSV, r['csv'])
            p = e['posicao']
            print(f'\n=== empresa {p}')
            print(f'a situação tributária da entrada: {conf["comparados"]} itens de 10 e 11/2026 comparados com o XML, '
                  f'a mesma situação em {conf["igual"]}, a mesma classe em {conf["mesma_classe"]} '
                  f'(sem o XML {conf["sem_xml"]}, valor diferente {conf["valor_diferente"]}, XML ilegível '
                  f'{conf["xml_ilegivel"]}); o número mais comum é {round(maior * 100)}% dos itens; '
                  f'a conta usa {"a situação tributária do item" if pela_cst else "o ICMS do item (a situação é a do livro)"}')
            print('as situações dos itens de compra (contagem):',
                  ' · '.join(f'{k} {v}' for k, v in sorted(r['cst_dist'].items(), key=lambda x: -x[1])))
            print(f'os itens de compra: {r["compras_itens"]} (fora do corte do CFOP: {r["compras_fora"]}; o CFOP do item '
                  f'diferente do do segmento: {r["compras_cfop_dif"]}; sem NCM: {r["compras_sem_ncm"]}; '
                  f'300, 400 ou 500 de fornecedor do regime normal: {r["csosn_normal"]})')
            print(f'os itens de venda: {r["vendas_itens"]} (sem NCM {r["vendas_sem_ncm"]}); os meses que entraram: '
                  f'{r["meses_venda"]} de 12' + (f' (fora: {", ".join(r["meses_fora"])})' if r['meses_fora'] else ''))
            cv = CLASSES + ('sem_compra',)
            print('1. as vendas, no ano:', linha_pct(r['vendas_ano'], cv))
            for n, x in r['vendas_tri']:
                print(f'   {n}:', linha_pct(x, cv))
            if r['meses_poucos_produtos']:
                print(f'   os meses lançados em poucos produtos ({", ".join(sorted(r["meses_poucos_produtos"]))}: de '
                      f'{min(r["produtos_mes"][m] for m in r["meses_poucos_produtos"])} a '
                      f'{max(r["produtos_mes"][m] for m in r["meses_poucos_produtos"])} produtos distintos no mês; nos '
                      f'outros, de {min(q for m, q in r["produtos_mes"].items() if m not in r["meses_poucos_produtos"])} a '
                      f'{max(r["produtos_mes"].values())}); o ano sem eles:', linha_pct(r['vendas_sem_poucos'], cv))
            print('2. as compras, no ano:', linha_pct(r['compras_ano'], CLASSES))
            for n, x in r['compras_tri']:
                print(f'   {n}:', linha_pct(x, CLASSES))
            print(f'3. o ICMS destacado ÷ as compras que não são ST: {br_num(r["icms_nao_st"], 1)}% '
                  f'(sem as de fornecedor do Simples: {br_num(r["icms_nao_st_ns"], 1)}%)')
            print('4. a tributada comprada no RS:',
                  '—' if r['rs'] is None else ' · '.join(f'{k} {v}%' for k, v in r['rs'].items()))
            print('5. a quem vende:', '—' if r['destino'] is None else
                  ' · '.join(f'{k} {v}%' for k, v in r['destino'].items()),
                  f'(a NFC-e vai pra {r["clientes_nfce"]} cadastro(s) de cliente)')
            print(f'6. o ST declarado (CFOP de ST ou CSOSN 500): {r["st_declarado"]}% · o ST pelas compras: '
                  f'{r["st_pelas_compras"]}%')
            print(f'7. NCM vendidos {r["ncm_vendidos"]} · com mais de uma classe nas compras {r["ncm_mistos"]} '
                  f'({r["venda_mistos"]}% da venda) · sem compra no período {r["ncm_sem_compra"]}')
        if dom is not None:
            print('\ntempo:', ' · '.join(f'{k} {v:.1f} s' for k, v in dom.tempos.items()),
                  f'· no total {time.monotonic() - t0:.1f} s')
        return 0
    except Parar as x:
        print(x)
        return 1
    except Exception as x:
        print('erro:', codigo_do_erro(x), 'na linha', getattr(x.__traceback__, 'tb_lineno', '?'))
        return 1
    finally:
        if dom is not None:
            dom.fechar()


if __name__ == '__main__':
    sys.exit(main())
