"""Rascunho (23/12/2026, a fila docs/FILA-CODE-2026-12-23-NOTAS-FORA.md), fora da ponte: as NF-e e as NFC-e que cada
empresa emitiu em 10 e 11/2026 (e, à parte, de 01 a 22/12/2026), que estão no catálogo da Domínio Atendimento como saída e
não estão na escrita fiscal, nota a nota, pela chave; e, das que têm o XML, quais são venda.

Só lê o Domínio, pela conexão da ponte (a classe Dominio do saidas_cfop.py). A lista das empresas é a da fila da
numeração, tirada do que ela guardou (C:\\ponte-dominio\\fiscal\\numeracao\\leitura.pickle, as mesmas 68 posições), e o
mês em resumo é o dela (o numeracao.py). Tudo o que é das empresas fica em C:\\ponte-dominio\\fiscal\\numeracao\\: o
fora-da-escrita.html, um <código>-fora-da-escrita.csv por empresa e, com o --guardar, o que foi lido (notas-fora.pickle,
pra rodar de novo sem o Domínio, com o --dos-guardados). Na tela, só contagens, percentuais, meses e a posição da empresa:
nunca o nome, o código, o CNPJ, um número de nota, uma chave ou um valor.

    py -3 ponte\\rascunhos\\notas_fora.py [--guardar | --dos-guardados]

Atenção: o numeracao.py, rodado de novo, apaga os *.csv da pasta (os destes também).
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
from decimal import Decimal

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[2]))

from ponte import nfe  # noqa: E402
from ponte.notas.xml import abrir as abrir_xml  # noqa: E402
from ponte.rascunhos import numeracao as N  # noqa: E402
from ponte.rascunhos.saidas_cfop import (Dominio, Parar, br_data, dec, doc_limpo, escrever_csv, limites,  # noqa: E402
                                         raiz_do, texto)

AQUI = pathlib.Path(__file__).resolve().parent
PASTA = N.PASTA
GUARDADOS = PASTA / 'notas-fora.pickle'
MESES = ('2026-10', '2026-11')            # os meses da conta
DEZEMBRO = '2026-12'                      # à parte, de 01 a 22/12
FIM_DEZEMBRO = datetime.date(2026, 12, 22)
MESES_CATALOGO = ('2026-09',) + MESES + (DEZEMBRO,)   # 09 só pra achar as 96 da numeração
ESCRITA_DESDE = datetime.date(2026, 9, 1)
POR_VEZ = 100
VENDA = ({101, 103, 105, 107, 109, 111, 113, 116, 118, 122, 401, 402}                       # produção
         | {102, 104, 106, 108, 110, 112, 114, 115, 117, 119, 120, 123, 403, 404, 405}      # revenda
         | set(range(651, 657)))                                                           # combustível
AUTORIZADA = {'100', '150'}
ZERO = Decimal(0)


# ================================================================================================ pedaços puros

def mes_da_chave(ch):
    return f'20{ch[2:4]}-{ch[4:6]}'


def cstat_do(b):
    """O cStat do protNFe (o protocolo da Sefaz): None sem o protocolo."""
    m = re.search(rb'<(?:\w+:)?protNFe\b.*?<(?:\w+:)?cStat>\s*(\d+)\s*<', b, re.S)
    return m.group(1).decode() if m else None


def classificar(bruto, chave=None):
    """{'situacao': autorizada | sem_protocolo | nao_autorizada | ilegivel, 'venda': bool, 'valor', 'valor_venda',
    'natureza', 'cfops', 'emissao', 'finalidade', 'tp_nf'} do XML da nota."""
    try:
        b = abrir_xml(bruto)
    except Exception:
        return {'situacao': 'ilegivel'}
    cs = cstat_do(b)
    try:
        n = nfe.ler(b)
    except Exception:
        return {'situacao': 'nao_autorizada' if cs and cs not in AUTORIZADA else 'ilegivel'}
    if chave and str(n.get('chave') or '').upper() != chave:
        return {'situacao': 'ilegivel'}   # o XML ligado ao catálogo é de outra nota
    d = n['doc']
    if cs in AUTORIZADA:
        sit = 'autorizada'
    elif d.get('status') == 'cancelada':
        sit = 'cancelada_xml'
    else:
        sit = 'sem_protocolo' if cs is None else 'nao_autorizada'
    itens = n.get('itens') or []
    tot = sum((dec(i.get('valor_total')) for i in itens), ZERO)
    cf = [int(i['cfop']) for i in itens if str(i.get('cfop') or '').isdigit()]
    ven = sum((dec(i.get('valor_total')) for i in itens if str(i.get('cfop') or '').isdigit()
               and int(i['cfop']) % 1000 in VENDA), ZERO)
    valor = dec(d.get('valor_total'))
    e_venda = sit == 'autorizada' and d.get('tp_nf') in (1, None) and ven > 0
    return {'situacao': sit, 'venda': e_venda, 'valor': valor,
            'valor_venda': (valor * ven / tot) if e_venda and tot else ZERO,
            'natureza': d.get('natureza_operacao') or '', 'cfops': sorted(set(cf)), 'emissao': d.get('data_emissao'),
            'finalidade': d.get('finalidade'), 'tp_nf': d.get('tp_nf')}


def pct(a, b):
    return (Decimal(a) / Decimal(b) * 100) if b else None


def p1(v):
    return '—' if v is None else f'{v:.1f}'.replace('.', ',') + '%'


def pct_da_linha(ln):
    if ln['mes'] != DEZEMBRO and ln['pct'] is None and ln['soma_conta']:
        return 'sem receita de mercadorias no mês'
    return p1(ln['pct'])


def peso(ln):
    if ln['pct'] is not None:
        return ln['pct']
    return Decimal('Infinity') if ln['soma_conta'] and ln['mes'] != DEZEMBRO else ZERO


def esc(x):
    return html.escape(str(x))


# ================================================================================================ a leitura

class SqlEmTexto:
    """Uma consulta montada na hora (o IN com um ? por chave), com o que a classe Dominio lê de um arquivo."""

    def __init__(self, nome, texto):
        self.name, self._texto = nome, texto

    def read_text(self, encoding=None):
        return self._texto


def rodar(dom, arquivo, params, parte):
    """Uma consulta, com a hora das tarefas da ponte conferida antes. A conexão que o servidor encerra (o -308 do SQL
    Anywhere, às 5h59 da primeira leitura) é aberta de novo e a consulta vai mais uma vez."""
    if not N.fora_do_horario():
        raise Parar('chegou a hora das tarefas da ponte: parei antes da próxima consulta')
    try:
        return dom.rodar(arquivo, params, parte)
    except Parar:
        raise
    except Exception as ex:
        print(f'  a consulta {parte} caiu ({type(ex).__name__}): abro a conexão de novo e tento mais uma vez',
              file=sys.stderr, flush=True)
        try:
            dom.con.close()
        except Exception:
            pass
        novo = Dominio()
        dom.con = novo.con
        return dom.rodar(arquivo, params, parte)


PARCIAL = PASTA / 'notas-fora-parcial.pickle'


def grupos_de_codigos(L_num, lista):
    """{posição: os códigos do Domínio com o mesmo documento ou a mesma raiz}. A raiz é a do CNPJ (o raiz_do do
    saidas_cfop.py, pelo tipo do documento); o CPF, o CEI e o CAEPF valem pelo documento inteiro."""
    por_raiz = collections.defaultdict(set)
    tipo = {}
    for l in L_num['empresas']:
        tipo[l['codigo']] = l.get('tipo')
        d = N.doc14(doc_limpo(l.get('documento')))
        k = (raiz_do(d, l.get('tipo')) or d) if d else None
        if k:
            por_raiz[k].add(l['codigo'])
    out = {}
    for e in lista:
        k = (raiz_do(e['doc14'], tipo.get(e['codigos'][0])) or e['doc14']) if e['doc14'] else None
        out[e['posicao']] = sorted(set(e['codigos']) | por_raiz.get(k, set()))
    return out


def ler(dom, lista, grupos):
    """Código por código, o que já foi lido fica no notas-fora-parcial.pickle: a leitura que para (a hora da ponte, a
    conexão) continua de onde estava na vez seguinte."""
    L = {'escrita': {}, 'catalogo': {}, 'xml': {}, 'feitos': set(), 'xml_feitos': set()}
    if PARCIAL.exists():
        with open(PARCIAL, 'rb') as f:
            L = pickle.load(f)
    codigos = sorted({c for g in grupos.values() for c in g})
    for i, cod in enumerate(codigos, 1):
        if cod in L['feitos']:
            continue
        t = time.monotonic()
        escr, cat = [], []
        for m in MESES_CATALOGO:
            ini, fim = limites(m)
            if m == DEZEMBRO:
                fim = FIM_DEZEMBRO
            escr += rodar(dom, AQUI / 'notas_fora_escrita.sql', [cod, ini, fim], 'escrita')
            cat += rodar(dom, N.AQUI / 'numeracao_catalogo.sql', [cod, ini, fim], 'catálogo')
        L['escrita'][cod], L['catalogo'][cod] = escr, cat
        L['feitos'].add(cod)
        with open(PARCIAL, 'wb') as f:
            pickle.dump(L, f)
        print(f'  código {i} de {len(codigos)}: {time.monotonic() - t:.0f} s', file=sys.stderr, flush=True)
    modelo = (AQUI / 'notas_fora_xml.sql').read_text(encoding='utf-8-sig')
    for e in lista:
        if e['posicao'] in L['xml_feitos']:
            continue
        fora, _ = fora_da_escrita(e, grupos[e['posicao']], L)
        por_codigo = collections.defaultdict(list)
        for ch, info in fora.items():
            if info['com_xml']:
                por_codigo[info['codigo']].append(ch)
        for cod, chs in por_codigo.items():
            for i in range(0, len(chs), POR_VEZ):
                parte = chs[i:i + POR_VEZ]
                sql = SqlEmTexto('notas_fora_xml.sql', modelo.replace('__CHAVES__', ', '.join('?' * len(parte))))
                for l in rodar(dom, sql, [cod] + parte, 'xml'):
                    L['xml'][str(l.get('chave') or '').strip().upper()] = l.get('conteudo')
        L['xml_feitos'].add(e['posicao'])
        with open(PARCIAL, 'wb') as f:
            pickle.dump(L, f)
    return L


# ================================================================================================ a conta

def fora_da_escrita(e, codigos, L, motivo=None):
    """As notas da empresa (o CNPJ dela na chave, modelo 55 ou 65) que o catálogo tem como saída, emitidas em 10, 11 e
    12/2026 (e 09, só pras 96 da numeração), sem o cancelamento e fora da escrita de todos os códigos com o mesmo
    documento ou a mesma raiz. Devolve ({chave: info}, {o que se tirou: quantas})."""
    escrita = set()
    for cod in codigos:
        for l in L['escrita'].get(cod, []):
            escrita.add(str(l.get('chave') or '').strip().upper())
    cat = {}
    tirou = collections.Counter()
    for cod in codigos:
        for l in L['catalogo'].get(cod, []):
            ch = str(l.get('chave') or '').strip().upper()
            pc = N.partes_da_chave(ch)
            if not pc or pc['cnpj'] != e['doc14'] or pc['modelo'] not in ('55', '65'):
                continue
            info = cat.setdefault(ch, {'saida': False, 'cancelada': False, 'com_xml': False, 'codigo': None,
                                       'emissao': None, 'modelo': pc['modelo'], 'serie': pc['serie'],
                                       'numero': pc['numero']})
            tipo = int(l.get('tipo') or 0)
            if tipo == 3 or int(l.get('nota_cancelada') or 0) == 1:
                info['cancelada'] = True
            if tipo == 2:
                info['saida'] = True
                em = l.get('emissao')
                info['emissao'] = em.date() if isinstance(em, datetime.datetime) else em
                if int(l.get('excluido') or 0) == 0 and int(l.get('na_xml_v2') or 0) == 1:
                    info['com_xml'], info['codigo'] = True, cod
                elif info['codigo'] is None:
                    info['codigo'] = cod
    fora = {}
    for ch, info in cat.items():
        if not info['saida']:
            continue
        if info['cancelada']:
            tirou['cancelada'] += 1
            if motivo is not None:
                motivo[ch] = 'cancelada'
            continue
        if ch in escrita:
            tirou['lancada'] += 1
            if motivo is not None:
                motivo[ch] = 'ja_lancada'
            continue
        fora[ch] = info
        if motivo is not None and not info['com_xml']:
            motivo[ch] = 'xml_apagado_depois'
    if motivo is not None:
        for ch, info in cat.items():
            if not info['saida'] and not info['cancelada']:
                motivo.setdefault(ch, 'so_entrada')
    return fora, tirou


def analisar(lista, grupos, L, L_num):
    rel = collections.Counter()
    linhas = []        # o HTML
    por_empresa = {}
    for e in lista:
        fora, tirou = fora_da_escrita(e, grupos[e['posicao']], L)
        for k, v in tirou.items():
            rel[f'tirou_{k}'] += v
        cods = set(e['codigos'])
        receita = {m: sum((dec(l.get('receita_mercadorias')) for l in L_num['faturamento'].get(m, [])
                           if l['codigo'] in cods), ZERO) for m in MESES}
        notas = []
        for ch, info in fora.items():
            mes = N.mes_de(info['emissao']) if info['emissao'] else mes_da_chave(ch)
            if mes not in MESES and mes != DEZEMBRO:
                continue
            x = classificar(L['xml'][ch], ch) if ch in L['xml'] else None
            if info['com_xml'] and x is None:
                rel['xml_nao_veio'] += 1
            notas.append({'chave': ch, 'mes': mes, 'info': info, 'x': x,
                          'resumo': (info['modelo'], mes) in e['meses_fora']})
        e['fora'] = notas
        por_empresa[e['posicao']] = notas
        for mes in MESES + (DEZEMBRO,):
            ns = [n for n in notas if n['mes'] == mes]
            if not ns:
                continue
            pref = 'dez_' if mes == DEZEMBRO else ''
            rel[pref + 'fora'] += len(ns)
            rel[pref + 'fora_resumo'] += sum(1 for n in ns if n['resumo'])
            sem = [n for n in ns if n['x'] is None]
            ven = [n for n in ns if n['x'] and n['x']['venda']]
            nao = [n for n in ns if n['x'] and n['x']['situacao'] in ('nao_autorizada', 'cancelada_xml')]
            semp = [n for n in ns if n['x'] and n['x']['situacao'] == 'sem_protocolo']
            ile = [n for n in ns if n['x'] and n['x']['situacao'] == 'ilegivel']
            out = [n for n in ns if n['x'] and n['x']['situacao'] == 'autorizada' and not n['x']['venda']]
            rel[pref + 'venda'] += len(ven)
            rel[pref + 'venda_resumo'] += sum(1 for n in ven if n['resumo'])
            rel[pref + 'outra'] += len(out)
            rel[pref + 'nao_autorizada'] += len(nao)
            rel[pref + 'sem_protocolo'] += len(semp)
            rel[pref + 'ilegivel'] += len(ile)
            rel[pref + 'sem_xml'] += len(sem)
            soma = sum((n['x']['valor_venda'] for n in ven), ZERO)
            soma_conta = sum((n['x']['valor_venda'] for n in ven if not n['resumo']), ZERO)
            linhas.append({'e': e, 'mes': mes, 'venda': len(ven), 'soma': soma, 'outra': len(out), 'sem_xml': len(sem),
                           'nao': len(nao) + len(semp) + len(ile), 'resumo': sum(1 for n in ven if n['resumo']),
                           'pct': pct(soma_conta, receita.get(mes)) if mes != DEZEMBRO else None,
                           'soma_conta': soma_conta, 'venda_conta': sum(1 for n in ven if not n['resumo'])})
    return rel, linhas, por_empresa


def as_96(lista, L, L_num, grupos):
    """Os números que faltam (os furos da numeração) de 10 e 11/2026 com o XML no catálogo, o mesmo filtro do item 4 da
    numeração (o catálogo que ela leu, de entrada ou de saída), e o que cada um é pelo XML."""
    rel_n = N.Rel(e['doc14'] for e in lista)
    rel_n.lancadas = N.lancadas_em_outro_codigo(lista, L_num)
    out = collections.Counter()
    for e in lista:
        N.analisar_empresa(e, L_num, rel_n)     # põe o meses_fora e os furos na empresa
        motivo = {}
        fora_da_escrita(e, grupos[e['posicao']], L, motivo)
        cat = {}
        for cod in e['codigos']:
            for l in L_num['catalogo'].get(cod, []):
                pc = N.partes_da_chave(l.get('chave'))
                if not pc or (e['doc14'] and pc['cnpj'] != e['doc14']):
                    continue
                tipo = int(l.get('tipo') or 0)
                if tipo in (1, 2) and int(l.get('excluido') or 0) == 0 and int(l.get('na_xml_v2') or 0) == 1:
                    k = (pc['modelo'], pc['serie'], pc['numero'])
                    c = cat.setdefault(k, {'chave': str(l.get('chave')).strip().upper(), 'tipos': set()})
                    c['tipos'].add(tipo)
        conta = [f for f in e['furos'] if not f['fora']]
        for f in conta:
            if not (set(f['meses']) & set(N.MESES_CATALOGO) and f['mes'] and f['mes'] >= '2026-09'):
                continue
            for n in range(f['de'], f['ate'] + 1):
                c = cat.get((f['modelo'], f['serie'], n))
                if not c:
                    continue
                out['com_xml'] += 1
                x = classificar(L['xml'][c['chave']], c['chave']) if c['chave'] in L['xml'] else None
                if x is None:
                    out['so_entrada' if c['tipos'] == {1} else motivo.get(c['chave'], 'sem_o_xml_aqui')] += 1
                elif x['venda']:
                    out['venda'] += 1
                elif x['situacao'] == 'autorizada':
                    out['outra'] += 1
                else:
                    out['nao_autorizada' if x['situacao'] == 'cancelada_xml' else x['situacao']] += 1
    return out


def porque(linhas, L, grupos):
    """O porquê, por empresa e mês com venda fora: um modelo só, uma série só, um dia só, e se todas são depois da última
    nota da série que a escrita tem (a importação parou)."""
    out = collections.Counter()
    for ln in linhas:
        if ln['mes'] == DEZEMBRO or not ln['venda_conta']:
            continue
        e = ln['e']
        ven = [n for n in e['fora'] if n['mes'] == ln['mes'] and n['x'] and n['x']['venda'] and not n['resumo']]
        if not ven:
            continue
        fim = limites(ln['mes'])[1]
        ultima = {}
        for cod in grupos[e['posicao']]:
            for l in L['escrita'].get(cod, []):
                pc = N.partes_da_chave(l.get('chave'))
                if pc and pc['cnpj'] == e['doc14'] and l.get('livro') == 'S':
                    k = (pc['modelo'], pc['serie'])
                    em = l.get('emissao')
                    em = em.date() if isinstance(em, datetime.datetime) else em
                    if em and em <= fim and (k not in ultima or em > ultima[k]):
                        ultima[k] = em
        out['empresa_mes'] += 1
        out['um_modelo'] += len({n['info']['modelo'] for n in ven}) == 1
        out['uma_serie'] += len({(n['info']['modelo'], n['info']['serie']) for n in ven}) == 1
        out['um_dia'] += len({n['info']['emissao'] for n in ven}) == 1
        depois = all(n['info']['emissao'] and (k := (n['info']['modelo'], n['info']['serie'])) in ultima
                     and n['info']['emissao'] > ultima[k] for n in ven)
        sem_serie = all((n['info']['modelo'], n['info']['serie']) not in ultima for n in ven)
        out['depois_da_ultima'] += depois
        out['serie_sem_nota_na_escrita'] += sem_serie
        out['no_meio'] += not depois and not sem_serie
    return out


# ================================================================================================ os arquivos (só no PC)

CSS = N.CSS


def escrever(lista, linhas, lida_em):
    for e in lista:
        if not e.get('fora'):
            continue
        ls = []
        for n in sorted(e['fora'], key=lambda n: (n['info']['modelo'], n['info']['serie'], n['info']['numero'])):
            x = n['x'] or {}
            tipo = ('venda' if x.get('venda') else 'outra saída' if x.get('situacao') == 'autorizada'
                    else {'nao_autorizada': 'não autorizada', 'sem_protocolo': 'sem o protocolo da Sefaz',
                          'cancelada_xml': 'cancelada (pelo XML)', 'ilegivel': 'XML ilegível'}
                    .get(x.get('situacao'), 'sem o XML no catálogo'))
            ls.append([texto(n['info']['modelo']), texto(n['info']['serie']), texto(n['info']['numero']),
                       texto(n['chave']), br_data(n['info']['emissao']),
                       f'{dec(x.get("valor")):.2f}'.replace('.', ',') if x.get('valor') is not None else '',
                       x.get('natureza', ''), ', '.join(map(str, x.get('cfops', []))), tipo,
                       'dezembro (ainda sendo lançado)' if n['mes'] == DEZEMBRO else N.mm(n['mes']),
                       'mês lançado em resumo (fora do %)' if n['resumo'] else ''])
        escrever_csv(PASTA / f'{e["codigos"][0]}-fora-da-escrita.csv',
                     ['modelo', 'série', 'número', 'chave', 'emissão', 'valor', 'natureza da operação', 'CFOP',
                      'venda ou outra saída', 'mês', 'obs.'], ls)
    corpo = []
    for ln in sorted(linhas, key=lambda ln: (ln['mes'] == DEZEMBRO, -peso(ln), -ln['soma'])):
        e = ln['e']
        cod = esc(e['codigos'][0])
        corpo.append(
            f'<tr><td>{esc(e["razao"] or "—")}<br><span class="nota">código {esc(", ".join(map(str, e["codigos"])))}'
            f'</span></td><td>{"dezembro (até 22/12)" if ln["mes"] == DEZEMBRO else N.mm(ln["mes"])}</td>'
            f'<td class="n">{ln["venda"]}<br><span class="nota">{N.reais(ln["soma"])}</span></td>'
            f'<td class="n">{pct_da_linha(ln)}' + (f'<br><span class="nota">{ln["resumo"]} em mês de resumo, fora do %</span>'
                                                 if ln['resumo'] else '') + '</td>'
            f'<td class="n">{ln["outra"]}</td><td class="n">{ln["nao"]}</td><td class="n">{ln["sem_xml"]}</td>'
            f'<td><a href="{cod}-fora-da-escrita.csv">{cod}-fora-da-escrita.csv</a></td></tr>')
    h = ['<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>As notas fora da escrita</title>'
         f'<style>{CSS}</style></head><body><h1>As notas de venda que estão no catálogo e não foram lançadas</h1>',
         f'<p class="nota">Gerado em {esc(lida_em)} pelo notas_fora.py (a fila de 23/12/2026). Só no PC. Nada foi importado '
         'nem mudado no Domínio.</p>',
         '<h2>O que é esta lista</h2><ul>'
         '<li>Cada nota que a empresa emitiu (NF-e e NFC-e) e que a Domínio Atendimento baixou pro catálogo, mas que não '
         'está na escrita fiscal de nenhum código da empresa no Domínio, conferida nota a nota pela chave. A cancelada fica '
         'de fora.</li>'
         '<li><b>Venda</b> (o CFOP de venda de produção, revenda ou combustível): falta receita na apuração do mês. '
         '<b>O que fazer</b>: importar os XML do catálogo pra escrita fiscal e conferir a apuração do mês (no Simples, o '
         'PGDAS do mês já foi transmitido: retificar).</li>'
         '<li><b>Outra saída</b> (remessa, transferência, devolução, bonificação, conserto): não é receita, mas a nota tem '
         'de estar na escrita.</li>'
         '<li><b>Não autorizada</b>: o XML não tem o protocolo de autorização da Sefaz (rejeitada, denegada, sem o '
         'protocolo): conferir no portal da NF-e se ela existe.</li>'
         '<li>Dezembro (até 22/12) vai à parte: ainda está sendo lançado.</li></ul>',
         '<table><tr><th>empresa</th><th>mês</th><th class="n">vendas fora (quantas e a soma)</th><th class="n">÷ a receita '
         'de mercadorias do mês</th><th class="n">outra saída</th><th class="n">não autorizada</th><th class="n">sem o XML'
         '</th><th>CSV</th></tr>', *corpo, '</table></body></html>']
    (PASTA / 'fora-da-escrita.html').write_text('\n'.join(h), encoding='utf-8')


def main(argv=None):
    ap = argparse.ArgumentParser()
    g = ap.add_mutually_exclusive_group()
    g.add_argument('--guardar', action='store_true')
    g.add_argument('--dos-guardados', action='store_true')
    a = ap.parse_args(argv)
    t0 = time.monotonic()
    PASTA.mkdir(parents=True, exist_ok=True)
    with open(N.GUARDADOS, 'rb') as f:
        L_num = pickle.load(f)
    lista = N.as_empresas(L_num)
    grupos = grupos_de_codigos(L_num, lista)
    tempos = {}
    if a.dos_guardados:
        with open(GUARDADOS, 'rb') as f:
            L = pickle.load(f)
        tempos = L.get('tempos', {})
    else:
        if not N.fora_do_horario():
            print('é a hora das tarefas da ponte: rode depois')
            return 1
        dom = Dominio()
        try:
            L = ler(dom, lista, grupos)
        except Parar as ex:
            print(ex)
            return 1
        finally:
            dom.fechar()
        tempos = dict(dom.tempos)
        L['lida_em'] = datetime.datetime.now().strftime('%d/%m/%Y %H:%M')
        if PARCIAL.exists():
            PARCIAL.unlink()
        L['tempos'] = tempos
        if a.guardar:
            with open(GUARDADOS, 'wb') as f:
                pickle.dump(L, f)
    rel96 = as_96(lista, L, L_num, grupos)   # roda o numeracao.analisar_empresa (põe o meses_fora em cada empresa)
    rel, linhas, _ = analisar(lista, grupos, L, L_num)
    pq = porque(linhas, L, grupos)
    for velho in PASTA.glob('*-fora-da-escrita.csv'):
        velho.unlink()
    escrever(lista, linhas, L.get('lida_em', ''))
    print(f'empresas: {len(lista)} · códigos lidos (com os da mesma raiz): {len({c for g in grupos.values() for c in g})}')
    print(f'10 e 11/2026: no catálogo e fora da escrita {rel["fora"]} (em mês lançado em resumo {rel["fora_resumo"]}) · '
          f'venda {rel["venda"]} (em mês de resumo {rel["venda_resumo"]}) · outra saída {rel["outra"]}'
          f' · não autorizada {rel["nao_autorizada"]} · sem o protocolo {rel["sem_protocolo"]} · XML ilegível '
          f'{rel["ilegivel"]} · sem o XML {rel["sem_xml"]}')
    print(f'tiradas (de 09 a 12/2026): já lançadas pela chave {rel["tirou_lancada"]} · canceladas no catálogo '
          f'{rel["tirou_cancelada"]} · o XML que o catálogo diz ter e não veio {rel["xml_nao_veio"]}')
    print(f'dezembro (01 a 22/12; o mês em resumo não foi medido): fora {rel["dez_fora"]} · venda '
          f'{rel["dez_venda"]} · outra {rel["dez_outra"]} · não '
          f'autorizada {rel["dez_nao_autorizada"] + rel["dez_sem_protocolo"] + rel["dez_ilegivel"]} · sem o XML '
          f'{rel["dez_sem_xml"]}')
    print('com venda fora da escrita (posição | mês | quantas | ÷ a receita de mercadorias do mês | em mês de resumo):')
    for ln in sorted((ln for ln in linhas if ln['venda'] and ln['mes'] != DEZEMBRO),
                     key=lambda ln: (ln['e']['posicao'], ln['mes'])):
        print(f'  {ln["e"]["posicao"]} | {N.mm(ln["mes"])} | {ln["venda"]} | {pct_da_linha(ln)} | {ln["resumo"]}')
    print(f'as da numeração (furo de 10 e 11 com o XML no catálogo): {rel96["com_xml"]} · venda {rel96["venda"]} · '
          f'outra saída {rel96["outra"]} · não autorizada {rel96["nao_autorizada"] + rel96["sem_protocolo"]} · '
          f'ilegível {rel96["ilegivel"]} · no catálogo como entrada própria {rel96["so_entrada"]} · já lançadas agora (em '
          f'algum código da mesma raiz) {rel96["ja_lancada"]} · canceladas no catálogo agora {rel96["cancelada"]} · o XML '
          f'apagado do catálogo depois da numeração {rel96["xml_apagado_depois"]} · o XML não veio {rel96["sem_o_xml_aqui"]}')
    print(f'o porquê (empresa e mês com venda fora: {pq["empresa_mes"]}): um modelo só {pq["um_modelo"]} · uma série só '
          f'{pq["uma_serie"]} · um dia só {pq["um_dia"]} · todas depois da última nota da série na escrita '
          f'{pq["depois_da_ultima"]} · a série sem nota nenhuma na escrita {pq["serie_sem_nota_na_escrita"]} · no meio '
          f'{pq["no_meio"]}')
    print('tempo: ' + ' · '.join(f'{k} {v:.0f} s' for k, v in tempos.items()))
    print(f'tempo total: {time.monotonic() - t0:.0f} s')
    return 0


if __name__ == '__main__':
    sys.exit(main())
