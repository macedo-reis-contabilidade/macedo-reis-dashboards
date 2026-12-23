"""Rascunho (23/12/2026, a fila docs/FILA-CODE-2026-12-23-DIFAL-ATIVO.md), fora da ponte: o DIFAL das compras de fora
do RS pra uso e consumo e pro imobilizado (o CFOP de entrada 2406, 2407, 2551 e 2556), nas empresas do Simples ativas no
Domínio, de 01/01/2026 até hoje, nota a nota, com a conta por dentro da IN DRP 45/1998:

    DIFAL = ((valor da operação − ICMS da origem) ÷ (1 − 0,17)) × 0,17 − ICMS da origem

Só lê o Domínio, pela conexão da ponte (a classe Dominio do saidas_cfop.py). Tudo o que é das empresas fica em
C:\\ponte-dominio\\fiscal\\difal-ativo\\: o indice.html, um <código>.csv por empresa e, com o --guardar, o que foi lido
(leitura.pickle, pra rodar de novo sem o Domínio, com o --dos-guardados). Na tela, só contagens, faixas e meses: nunca o
nome, o código, o CNPJ, um número de nota, uma chave, um fornecedor ou um valor de uma empresa.

    py -3 ponte\\rascunhos\\difal_ativo.py [--guardar | --dos-guardados]

Fora das horas das tarefas da ponte (6h50 às 7h20, 8h20 às 9h): dentro delas, para antes da próxima consulta (saída 1).
"""
import argparse
import collections
import datetime
import html
import pathlib
import pickle
import sys
import time
from decimal import ROUND_HALF_UP, Decimal

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[2]))

from ponte.rascunhos import numeracao as N  # noqa: E402
from ponte.rascunhos.saidas_cfop import Dominio, Parar, br_data, dec, escrever_csv, limites, texto  # noqa: E402

AQUI = pathlib.Path(__file__).resolve().parent
PASTA = pathlib.Path(r'C:\ponte-dominio\fiscal\difal-ativo')
GUARDADOS = PASTA / 'leitura.pickle'
ANO = 2026
INTERNA = Decimal('0.17')
ALIQUOTAS = (4, 7, 12)
FOLGA_ALIQ = Decimal('0.5')          # a alíquota que fica a meio ponto de 4, 7 ou 12 é ela; o resto é "outra"
CONSUMO = (2551, 2556)
COM_ST = (2406, 2407)
SIMPLES = (2, 4)
FAIXAS = ((Decimal(100), 'até R$ 100'), (Decimal(500), 'de R$ 100 a R$ 500'), (Decimal(2000), 'de R$ 500 a R$ 2.000'),
          (None, 'acima de R$ 2.000'))
CENTAVO = Decimal('0.01')
ZERO = Decimal(0)

# A apuração do DIFALI (o imposto 8 do Domínio) em 2026: o saldo a recolher e o imposto das entradas de cada mês.
APURACAO = """
SELECT s.codi_emp AS codigo,
       s.data_sim AS competencia,
       SUM(s.sdev_sim) AS a_recolher,
       SUM(s.vime_sim) AS imposto_entradas
  FROM bethadba.efsdoimp s
 WHERE s.codi_imp = 8
   AND s.data_sim BETWEEN ? AND ?
 GROUP BY s.codi_emp, s.data_sim
 ORDER BY s.codi_emp, s.data_sim
"""


class SqlEmTexto:
    """Uma consulta escrita aqui, com o que a classe Dominio lê de um arquivo."""

    def __init__(self, nome, texto_sql):
        self.name, self._texto = nome, texto_sql

    def read_text(self, encoding=None):
        return self._texto


# ================================================================================================ pedaços puros

def meses_do_ano(hoje):
    return [f'{ANO}-{m:02d}' for m in range(1, 13) if datetime.date(ANO, m, 1) <= hoje]


def aliquota(base, icms, valor):
    """4, 7, 12, 'outra' ou 'sem ICMS', pelo ICMS ÷ a base (sem a base, ÷ o valor)."""
    if icms <= 0:
        return 'sem ICMS'
    den = base if base > 0 else valor
    if den <= 0:
        return 'outra'
    p = icms / den * 100
    for a in ALIQUOTAS:
        if abs(p - a) <= FOLGA_ALIQ:
            return a
    return 'outra'


def difal(valor, icms):
    """A conta por dentro, em centavos (meio centavo pra cima); o que dá negativo (a origem acima de 17%) é zero."""
    v = ((valor - icms) / (1 - INTERNA)) * INTERNA - icms
    v = v.quantize(CENTAVO, rounding=ROUND_HALF_UP)
    return v if v > 0 else ZERO


def faixa(soma):
    for lim, rot in FAIXAS:
        if lim is None or soma <= lim:
            return rot


def chave_da_nota(l):
    ch = str(l.get('chave') or '').strip()
    if len(ch) == 44:
        return ('ch', ch)
    return ('doc', l.get('cod_fornecedor'), str(l.get('numero') or '').strip(), str(l.get('serie') or '').strip())


def esc(x):
    return html.escape(str(x if x is not None else ''))


def reais(v):
    return N.reais(v)


# ================================================================================================ a leitura

def rodar(dom, arquivo, params, parte):
    if not N.fora_do_horario():
        raise Parar('chegou a hora das tarefas da ponte: parei antes da próxima consulta')
    return dom.rodar(arquivo, params, parte)


def ler(dom, hoje):
    L = {'segmentos': {}, 'apuracao': []}
    for m in meses_do_ano(hoje):
        ini, fim = limites(m)
        fim = min(fim, hoje)
        L['segmentos'][m] = rodar(dom, AQUI / 'difal_ativo.sql', [ini, fim], 'segmentos')
    L['apuracao'] = rodar(dom, SqlEmTexto('apuracao', APURACAO), [datetime.date(ANO, 1, 1), datetime.date(ANO, 12, 31)],
                          'apuração')
    return L


# ================================================================================================ a conta

def notas_do_ano(L):
    """{(código, a chave da nota, o grupo): a nota}, só das empresas ativas do Simples na data de entrada. O grupo é
    'consumo' (2551 e 2556) ou 'st' (2406 e 2407): a nota que tem os dois vira duas, uma em cada."""
    rel = collections.Counter()
    notas = {}
    razao = {}
    for m, ls in L['segmentos'].items():
        for l in ls:
            rel['segmentos'] += 1
            if not int(l.get('ativa') or 0):
                rel['fora_inativa'] += 1
                continue
            if int(l.get('regime') or 0) not in SIMPLES:
                rel['fora_regime'] += 1
                continue
            cf = int(l['cfop'])
            g = 'consumo' if cf in CONSUMO else 'st'
            cod = l['codigo']
            razao[cod] = l.get('razao') or ''
            k = (cod, chave_da_nota(l), g)
            n = notas.setdefault(k, {'codigo': cod, 'grupo': g, 'valor': ZERO, 'base': ZERO, 'icms': ZERO,
                                     'difali': ZERO, 'cfops': set(), 'entrada': l.get('entrada'), 'numero': l.get('numero'),
                                     'serie': l.get('serie'), 'fornecedor': l.get('fornecedor'),
                                     'uf': l.get('uf_fornecedor'), 'chave': str(l.get('chave') or '').strip(),
                                     'mes': N.mes_de(l.get('entrada')), 'segmentos': 0})
            n['valor'] += dec(l.get('valor'))
            n['base'] += dec(l.get('base_icms'))
            n['icms'] += dec(l.get('icms'))
            n['difali'] += dec(l.get('difali'))
            n['cfops'].add(cf)
            n['segmentos'] += 1
            ent = l.get('entrada')
            if ent and (n['entrada'] is None or ent < n['entrada']):
                n['entrada'], n['mes'] = ent, N.mes_de(ent)
    for n in notas.values():
        n['aliq'] = aliquota(n['base'], n['icms'], n['valor'])
        n['difal'] = difal(n['valor'], n['icms']) if n['grupo'] == 'consumo' and n['aliq'] != 'sem ICMS' else None
    return notas, razao, rel


def analisar(L, hoje):
    notas, razao, rel = notas_do_ano(L)
    por_emp = collections.defaultdict(list)
    for n in notas.values():
        por_emp[n['codigo']].append(n)
    empresas = []
    for cod, ns in por_emp.items():
        conta = [n for n in ns if n['difal'] is not None]
        soma = sum((n['difal'] for n in conta), ZERO)
        meses = collections.defaultdict(lambda: ZERO)
        for n in conta:
            meses[n['mes']] += n['difal']
        empresas.append({'codigo': cod, 'razao': razao.get(cod, ''), 'notas': ns, 'conta': conta, 'soma': soma,
                         'meses': dict(meses)})
    empresas.sort(key=lambda e: (-e['soma'], e['codigo']))
    # a apuração do DIFALI no Domínio (o imposto 8), das empresas com nota
    ap = collections.defaultdict(lambda: [ZERO, ZERO])
    for l in L['apuracao']:
        a = ap[l['codigo']]
        a[0] += dec(l.get('a_recolher'))
        a[1] += dec(l.get('imposto_entradas'))
    return empresas, rel, ap


# ================================================================================================ os arquivos (só no PC)

CSS = N.CSS + 'details summary{cursor:pointer}td.n,th.n{text-align:right}'


def linha_csv(n):
    return [br_data(n['entrada']), texto(n['numero']), texto(n['serie']), n['fornecedor'] or '', n['uf'] or '',
            ', '.join(map(str, sorted(n['cfops']))), f'{n["valor"]:.2f}'.replace('.', ','),
            f'{n["icms"]:.2f}'.replace('.', ','), str(n['aliq']) + ('%' if isinstance(n['aliq'], int) else ''),
            '' if n['difal'] is None else f'{n["difal"]:.2f}'.replace('.', ','),
            f'{n["difali"]:.2f}'.replace('.', ','),
            'com ICMS-ST (2406/2407): fora da conta' if n['grupo'] == 'st'
            else ('sem ICMS destacado: fora da conta' if n['difal'] is None else ''), texto(n['chave'])]


CABECALHO = ['entrada', 'número', 'série', 'fornecedor', 'UF', 'CFOP', 'valor contábil', 'ICMS destacado', 'alíquota',
             'DIFAL estimado', 'DIFALI no Domínio', 'obs.', 'chave']


def escrever(empresas, ap, lida_em):
    PASTA.mkdir(parents=True, exist_ok=True)
    for velho in PASTA.glob('*.csv'):
        velho.unlink()
    corpo = []
    for e in empresas:
        ns = sorted(e['notas'], key=lambda n: (n['entrada'] or datetime.date.min, str(n['numero'])))
        escrever_csv(PASTA / f'{e["codigo"]}.csv', CABECALHO, [linha_csv(n) for n in ns])
        meses = ', '.join(f'{N.mm(m)} ({reais(v)})' for m, v in sorted(e['meses'].items())) or '—'
        a = ap.get(e['codigo'])
        dom = ('nada apurado' if not a or not (a[0] or a[1])
               else f'a recolher {reais(a[0])} · nas entradas {reais(a[1])}')
        linhas = ''.join(
            f'<tr><td>{br_data(n["entrada"])}</td><td>{esc(n["numero"])}</td><td>{esc(n["fornecedor"])}'
            f'{(" (" + esc(n["uf"]) + ")") if n["uf"] else ""}</td><td>{esc(", ".join(map(str, sorted(n["cfops"]))))}</td>'
            f'<td class="n">{reais(n["valor"])}</td><td class="n">{reais(n["icms"])}</td>'
            f'<td class="n">{esc(n["aliq"])}{"%" if isinstance(n["aliq"], int) else ""}</td>'
            f'<td class="n">{"—" if n["difal"] is None else reais(n["difal"])}</td>'
            f'<td class="n">{reais(n["difali"]) if n["difali"] else "—"}</td>'
            f'<td>{"com ICMS-ST" if n["grupo"] == "st" else ("sem ICMS destacado" if n["difal"] is None else "")}</td></tr>'
            for n in ns)
        corpo.append(
            f'<tr><td><details><summary>{esc(e["razao"] or "—")} <span class="nota">código {esc(e["codigo"])}</span>'
            f'</summary><table><tr><th>entrada</th><th>número</th><th>fornecedor</th><th>CFOP</th><th class="n">valor</th>'
            f'<th class="n">ICMS</th><th class="n">alíquota</th><th class="n">DIFAL estimado</th>'
            f'<th class="n">DIFALI no Domínio</th><th></th></tr>{linhas}</table></details></td>'
            f'<td class="n">{len(e["notas"])}<br><span class="nota">{len(e["conta"])} na conta</span></td>'
            f'<td class="n">{reais(e["soma"])}</td><td>{esc(meses)}</td><td>{esc(dom)}</td>'
            f'<td><a href="{esc(e["codigo"])}.csv">{esc(e["codigo"])}.csv</a></td></tr>')
    h = ['<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>O DIFAL do uso e consumo e do ativo</title>'
         f'<style>{CSS}</style></head><body><h1>O DIFAL das compras de fora do RS pra uso e consumo e pro imobilizado</h1>',
         f'<p class="nota">Gerado em {esc(lida_em)} pelo difal_ativo.py (a fila de 23/12/2026). Só no PC. Nada foi mudado '
         'no Domínio.</p>',
         '<h2>O que é</h2><ul>'
         '<li>A empresa do Simples que compra de fora do RS pra usar ou consumir, ou pro imobilizado (o CFOP de entrada '
         '2551 e 2556; e 2406 e 2407, com ICMS-ST), recolhe a diferença de alíquota (o DIFAL, código de receita 379) a 4%, '
         'a 7% e a 12%: a dispensa de menos de 6 pontos de diferença vale só pra mercadoria de revenda ou industrialização '
         '(LC 123/2006, art. 13, § 1º, XIII; RICMS/RS, Livro I, art. 16, I, "f").</li>'
         '<li>A conta é por dentro (IN DRP 45/1998): DIFAL = ((valor da operação − ICMS da origem) ÷ 0,83) × 0,17 − ICMS '
         'da origem. Em R$ 1.000,00 a 12%, R$ 60,24.</li>'
         '<li><b>É uma estimativa pra conferir</b>: a alíquota de dentro do RS pode ser outra pro produto (aqui é sempre '
         '17%), a empresa pode já ter recolhido, e o CFOP é o que foi escriturado. A nota sem ICMS destacado (o fornecedor '
         'do Simples, o produto isento) e a com ICMS-ST (2406 e 2407, em que o imposto pode já ter vindo retido) estão na '
         'lista e ficam fora da conta.</li>'
         '<li>"DIFALI no Domínio" é o diferencial de alíquota que o próprio Domínio calculou na entrada (o imposto 8), e '
         'a última coluna, o que a apuração do imposto 8 mostra em 2026.</li></ul>',
         '<table><tr><th>empresa (clique pra ver as notas)</th><th class="n">notas</th><th class="n">DIFAL estimado no '
         'ano</th><th>meses</th><th>a apuração do DIFALI no Domínio</th><th>CSV</th></tr>', *corpo,
         '</table></body></html>']
    (PASTA / 'indice.html').write_text('\n'.join(h), encoding='utf-8')


def resumo(empresas, rel, ap, hoje):
    out = []
    todas = [n for e in empresas for n in e['notas']]
    cons = [n for n in todas if n['grupo'] == 'consumo']
    st = [n for n in todas if n['grupo'] == 'st']
    out.append(f'segmentos lidos (2406, 2407, 2551, 2556 de 2026): {rel["segmentos"]} · fora por empresa inativa '
               f'{rel["fora_inativa"]} · fora por não ser do Simples na data de entrada {rel["fora_regime"]}')
    out.append(f'empresas do Simples com nota: {len(empresas)} · com nota de 2551/2556: '
               f'{len({n["codigo"] for n in cons})} · com nota com ICMS-ST: {len({n["codigo"] for n in st})}')
    por = collections.Counter(n['aliq'] for n in cons)
    out.append('notas de 2551/2556 por alíquota: ' + ' · '.join(f'{k}{"%" if isinstance(k, int) else ""} {por[k]}'
                                                               for k in (4, 7, 12, 'outra', 'sem ICMS')))
    por_st = collections.Counter(n['aliq'] for n in st)
    out.append(f'notas com ICMS-ST (2406/2407): {len(st)} · por alíquota do ICMS próprio: '
               + ' · '.join(f'{k}{"%" if isinstance(k, int) else ""} {por_st[k]}' for k in (4, 7, 12, 'outra', 'sem ICMS')))
    mix = sum(1 for n in todas if len(n['cfops']) > 1)
    out.append(f'notas com mais de um CFOP do grupo: {mix} · notas que são as duas coisas (consumo e ST): '
               f'{len({(n["codigo"], n["chave"] or n["numero"]) for n in cons} & {(n["codigo"], n["chave"] or n["numero"]) for n in st})}')
    fx = collections.Counter(faixa(e['soma']) for e in empresas if e['conta'])
    out.append('empresas por soma do DIFAL estimado no ano: ' + ' · '.join(f'{rot} {fx[rot]}' for _, rot in FAIXAS)
               + f' · sem nota na conta {sum(1 for e in empresas if not e["conta"])}')
    pm = collections.Counter(n['mes'] for n in todas)
    pmc = collections.Counter(n['mes'] for n in cons if n['difal'] is not None)
    out.append('notas por mês (todas · na conta): ' + ' · '.join(f'{N.mm(m)} {pm[m]} · {pmc[m]}'
                                                                 for m in meses_do_ano(hoje)))
    com_difali = [n for n in todas if n['difali'] > 0]
    out.append(f'notas com o DIFALI calculado pelo Domínio na entrada: {len(com_difali)} '
               f'(de {len({n["codigo"] for n in com_difali})} empresas) · das na conta: '
               f'{sum(1 for n in cons if n["difal"] is not None and n["difali"] > 0)}')
    if com_difali:
        bate = sum(1 for n in com_difali if n['difal'] is not None and abs(n['difal'] - n['difali']) <= CENTAVO)
        out.append(f'  delas, com o DIFAL estimado igual ao do Domínio (até 1 centavo): {bate}')
    ap_emp = {c for c, a in ap.items() if a[0] or a[1]}
    out.append(f'a apuração do DIFALI (o imposto 8, efsdoimp) com algum valor em 2026: {len(ap_emp)} empresas no '
               f'Domínio inteiro · delas, com nota nesta lista: {len(ap_emp & {e["codigo"] for e in empresas})}')
    return out


def main(argv=None):
    ap_ = argparse.ArgumentParser()
    g = ap_.add_mutually_exclusive_group()
    g.add_argument('--guardar', action='store_true')
    g.add_argument('--dos-guardados', action='store_true')
    a = ap_.parse_args(argv)
    t0 = time.monotonic()
    PASTA.mkdir(parents=True, exist_ok=True)
    hoje = datetime.date.today()
    if a.dos_guardados:
        with open(GUARDADOS, 'rb') as f:
            L = pickle.load(f)
        hoje = L.get('hoje', hoje)
    else:
        if not N.fora_do_horario():
            print('é a hora das tarefas da ponte: rode depois')
            return 1
        dom = Dominio()
        try:
            L = ler(dom, hoje)
        except Parar as ex:
            print(ex)
            return 1
        finally:
            dom.fechar()
        L['tempos'] = dict(dom.tempos)
        L['hoje'] = hoje
        L['lida_em'] = datetime.datetime.now().strftime('%d/%m/%Y %H:%M')
        if a.guardar:
            with open(GUARDADOS, 'wb') as f:
                pickle.dump(L, f)
    empresas, rel, ap = analisar(L, hoje)
    escrever(empresas, ap, L.get('lida_em', ''))
    for linha in resumo(empresas, rel, ap, hoje):
        print(linha)
    print('tempo: ' + ' · '.join(f'{k} {v:.0f} s' for k, v in L.get('tempos', {}).items()))
    print(f'tempo total: {time.monotonic() - t0:.0f} s')
    return 0


if __name__ == '__main__':
    sys.exit(main())
