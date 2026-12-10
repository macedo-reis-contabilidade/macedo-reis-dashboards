r"""contabilidades.py — rascunho da fila de 07/12/2026 (as contabilidades dos grupos 1 e 2 no jeito da empresa do teste).
A ponte NÃO usa.

Pra cada empresa dos grupos 1 e 2 com mês aberto (a lista que a função `ponte` do sistema manda, `tipo: 'contabil'`),
faz o que as três filas do teste do fechamento fizeram numa só (17/11, 17/11 dos acertos e 24/11): lê o passado dela no
Domínio, aponta os pontos a ajustar e deixa os arquivos pra importar — o que sempre entra (`arquivo.csv`) e o que só
entra se o Domínio não lançar pela rotina (`se-nao-apurar.csv`, `se-nao-folha.csv`, `se-nao-fornecedores.csv`), e, à
parte, o serviço pessoal do sócio que a empresa pagou (`socio.csv`, a fila de 08/12 do sócio) e os honorários da empresa
sem o passado deles, na conta do padrão das outras (`honorarios.csv`, a fila de 10/12), cada um também no leiaute
37 do importador (`…-leiaute.txt`) —, a conferência, as marcas que travam a importação e o
`relatorio.html`. No fim, o `indice.html` pra quem cuida da contabilidade.

Tudo fica só no PC, em C:\ponte-dominio\fechamento\contabilidades\ (uma pasta por empresa, com o código do Domínio como
nome). Na tela, a empresa é a posição dela na lista ("empresa 12 de 68"), nunca o código, e só contagens: nenhum valor,
código de conta, CNPJ, número de guia ou dia de pagamento. Nada é importado nem gravado no Domínio.

As consultas (ponte/rascunhos/contabilidades_*.sql) rodam por uma conexão aberta uma vez, pelo módulo da ponte
(ponte/fonte_dominio.py, como o `dominio sql` abre), com a mesma trava do `dominio sql` (o `problema_da_consulta` antes e
o `coluna_pessoal` nas colunas do resultado); o código da empresa entra no lugar do marcador só no corpo, sem os
comentários, e a saída vai direto pra arquivo. O `dominio sql` não é chamado.

    py -3 ponte/rascunhos/contabilidades.py --lista              a lista do sistema (grava o lista.json; na tela, as contagens)
    py -3 ponte/rascunhos/contabilidades.py --empresa N          refaz a empresa N (a posição na lista)
    py -3 ponte/rascunhos/contabilidades.py --todas [--de N]     refaz todas (a partir da N), parando entre uma e outra
    py -3 ponte/rascunhos/contabilidades.py --indice             só o índice
    py -3 ponte/rascunhos/contabilidades.py --leiaute            só o leiaute, a partir dos .csv de todas
    py -3 ponte/rascunhos/contabilidades.py --resumo             as contagens de todas (pro DUVIDAS, sem empresa)
    py -3 ponte/rascunhos/contabilidades.py --escolher           as quatro empresas de jeitos diferentes (a posição)
    py -3 ponte/rascunhos/contabilidades.py --comparar-teste     a empresa do teste contra o teste\ (só contagens)
    py -3 ponte/rascunhos/contabilidades.py --estrutura N        o que vai nos arquivos da empresa N, sem valor nem dia
    --sem-consultar   refaz com as saídas já gravadas no PC, sem abrir o Domínio

A fila de 08/12 (os honorários pelo Conta Azul do escritório, que a função `ponte` manda):
    py -3 ponte/rascunhos/contabilidades.py --honorarios --pedir          pede os honorários (grava o honorarios.json; na
                                                                         tela, só o resumo de todas juntas)
    py -3 ponte/rascunhos/contabilidades.py --honorarios --empresa N      refaz a empresa N com eles, sem abrir o Domínio
    py -3 ponte/rascunhos/contabilidades.py --honorarios --todas [--de N] refaz todas
    py -3 ponte/rascunhos/contabilidades.py --honorarios --escolher       as quatro de jeitos diferentes (só as posições)
    py -3 ponte/rascunhos/contabilidades.py --honorarios --resumo         os totais de todas juntas (pro DUVIDAS)
    py -3 ponte/rascunhos/contabilidades.py --honorarios --padrao         a conta e o par dos honorários que a maioria das
                                                                         outras usa (a fila de 10/12: grava o
                                                                         padrao-honorarios.json; abre o Domínio só pro nome
                                                                         das duas contas)
O --empresa e o --todas sem o --honorarios (lendo o Domínio de novo) seguem com os honorários do Conta Azul quando o
honorarios.json é do mesmo período que o lista.json; com outro, os do padrão de 07/12, com o aviso.

Este arquivo fica no repositório, que é público: nele não há código de empresa, código reduzido de conta nem valor.
"""
import argparse
import collections
import csv
import datetime as dt
import html
import json
import math
import pathlib
import re
import sys
import time
import urllib.error
import urllib.request
from decimal import Decimal

AQUI = pathlib.Path(__file__).resolve().parent
RAIZ = AQUI.parents[1]
for p in (str(RAIZ), str(AQUI)):
    if p not in sys.path:
        sys.path.insert(0, p)

import teste_fechamento as tf          # noqa: E402  (os pedaços puros: meses, datas, a partida múltipla do contador)
from ponte.receita.calendario import ultimo_util   # noqa: E402  (a fila de 10/12: o fim do extrato pelo último dia útil)

BASE = pathlib.Path(r'C:\ponte-dominio\fechamento\contabilidades')
TESTE = pathlib.Path(r'C:\ponte-dominio\fechamento\teste')
GUIAS = pathlib.Path(r'C:\ponte-dominio\receita\pagamentos')
MODELO_GRUPOS = pathlib.Path(r'C:\ponte-dominio\fechamento\modelo_grupos.txt')

FISCAL = set(range(4, 10)) | {11} | set(range(21, 30))
CENTAVO = Decimal('0.01')
UM_REAL = Decimal('1.00')
PRONTO = 'pronto pra conferir'
DECISAO = 'decisão de quem cuida da contabilidade'

# Os códigos de receita do DARF da previdência pela DCTFWeb (os do teste_final.py, a fila de 24/11, menos o 1708: é o
# IRRF sobre serviços de pessoa jurídica, que a revisão de 08/12 tirou da lista e pôs nas partes de outro imposto)
PREVIDENCIA = {'1082', '1099', '1138', '1141', '1162', '1170', '1176', '1181', '1186', '1191', '1196', '1200', '1213',
               '1646', '1656', '1733'}
# As partes de outro imposto que o DARF da DCTFWeb pode trazer junto (o IRRF, o PIS, a Cofins): a guia vai marcada
# "conferir" (o código vem com ou sem o zero da frente; o 1410 é o código do próprio DARF da DCTFWeb)
NAO_PREVIDENCIA = {'0561', '561-', '561', '0588', '588-', '1708', '3208', '5952', '8109', '2172', '8301'}
# O DARF do IRPJ e da CSLL (o Presumido ou o Real): o que diz o regime do mês, junto com o DAS
IRPJ_CSLL = {'2089', '0220', '3373', '2372', '6012'}
# Os outros DARF, pela marca da conta (o filtro do contabilidades_contas.sql): o código da receita, os 4 primeiros dígitos
DARF_MARCA = {'2089': 'tem_irpj', '0220': 'tem_irpj', '3373': 'tem_irpj', '2372': 'tem_csll', '6012': 'tem_csll',
              '8109': 'tem_pispasep', '6912': 'tem_pispasep', '8301': 'tem_pispasep', '2172': 'tem_cofins',
              '5856': 'tem_cofins', '0561': 'tem_retido', '0588': 'tem_retido', '1708': 'tem_retido',
              '3208': 'tem_retido', '5952': 'tem_retido'}
ROTULO_TIPO = {
    'das': 'as guias do DAS pelo Integra', 'inss': 'as guias da previdência pelo Integra',
    'darf': 'os outros DARF pelo Integra', 'parcela': 'as parcelas de parcelamento pelo Integra',
    'fechado': 'as guias pagas em mês fechado que faltam no Domínio',
    'sem_integra': 'o DAS e a GPS sem o Integra', 'fgts': 'o FGTS', 'honorarios': 'os honorários',
    'recebimento': 'o recebimento das vendas', 'par_fixo': 'os outros pares fixos do passado',
    'apurar': 'a provisão dos impostos (se-nao-apurar)', 'folha': 'o pagamento da folha (se-nao-folha)',
    'fornecedores': 'o pagamento dos fornecedores (se-nao-fornecedores)',
    'socio': 'o serviço pessoal do sócio pago pela empresa, como despesa diversa'}
HORARIO_PROIBIDO = ((dt.time(6, 40), dt.time(7, 20)), (dt.time(8, 10), dt.time(9, 0)))   # com 10 min de folga antes


# ================================================================================================ pedaços puros

def reais(x):
    return Decimal(str(x)).quantize(CENTAVO)


def dia(s):
    return dt.date.fromisoformat(str(s)[:10])


def ref(m):
    return tf.mm_aaaa(m)


def ultimo(m):
    return tf.data_no_mes(m, 31)


def mes_seguinte(m, n=1):
    """O mês `n` meses depois de 'AAAA-MM' (o mes_antes do teste_fechamento não anda pra frente: o laço dele com n
    negativo não roda)."""
    a, mm = map(int, m.split('-'))
    t = a * 12 + mm - 1 + n
    return f'{t // 12}-{t % 12 + 1:02d}'


def mes_de(d):
    return d.strftime('%Y-%m')


def frac(x, base=1):
    try:
        return f'{float(x) / float(base):.2f}'.replace('.', ',') if base else '—'
    except ZeroDivisionError:
        return '—'


def fora_do_horario(agora=None):
    """True quando dá pra consultar o Domínio (fora das tarefas das 7h e das 8h30, com folga)."""
    h = (agora or dt.datetime.now()).time()
    return not any(a <= h < b for a, b in HORARIO_PROIBIDO)


_COMENTARIO = re.compile(r'--[^\n]*|/\*.*?\*/', re.S)


def corpo_da_consulta(texto, codigo):
    """O corpo da consulta sem os comentários, com o código da empresa no lugar do marcador (só no corpo)."""
    return _COMENTARIO.sub(' ', texto).replace('{EMPRESA}', str(int(codigo))).strip()


def ehDasDoMes(g):
    """A guia é o DAS de um mês (a regra do ehDasDoMes de assets/js/integracoes.js): o tipo 9, sem referência, sem parte
    de dívida ativa ou de parcelamento, com o vencimento depois do mês do período de apuração."""
    if not _mesmo_simples(g):
        return False
    pa, venc = str(g.get('periodo_apuracao') or '')[:7], str(g.get('vencimento') or '')[:7]
    return bool(pa) and bool(venc) and venc > pa


def ehParcelaDoSimples(g):
    if not _mesmo_simples(g):
        return False
    pa, venc = str(g.get('periodo_apuracao') or '')[:7], str(g.get('vencimento') or '')[:7]
    return bool(pa) and bool(venc) and venc <= pa


def _mesmo_simples(g):
    return (str(g.get('tipo_codigo')) == '9' and not str(g.get('referencia') or '').strip()
            and not any(re.search(r'R D Ativa|D[ií]vida Ativa|Parcelamento', str((p or {}).get('receita') or ''), re.I)
                        for p in (g.get('partes') or [])))


def tipo_da_guia(g):
    """das, parcela, das_outro, previdencia, darf ou outra (o DAE, o DJE)."""
    t = str(g.get('tipo_codigo') or '').strip()
    partes = g.get('partes') or []
    codigos = {str(g.get('receita_codigo') or '')[:4]} | {str(p.get('receita_codigo') or '')[:4] for p in partes}
    textos = ' '.join([str(g.get('receita') or '')] + [str(p.get('receita') or '') for p in partes]).upper()
    if t == '9':
        if ehDasDoMes(g):
            return 'das'
        if ehParcelaDoSimples(g) or 'PARCEL' in textos:
            return 'parcela'
        return 'das_outro'
    if t == '4':
        if 'PARCEL' in textos:
            return 'parcela'
        if codigos & PREVIDENCIA or 'PREVID' in textos:
            return 'previdencia'
        return 'darf'
    return 'outra'


def meses_da_guia(g, periodo, principal):
    """O principal de cada mês que a guia do DAS paga (a regra do centavosPorMes de assets/js/integracoes.js, pelo
    principal): a parte sem o período fica no mês da guia; sem partes, ou com um mês só, o principal da guia."""
    m = collections.defaultdict(Decimal)
    for p in g.get('partes') or []:
        if not p:
            continue
        mes = str(p.get('periodo_apuracao') or '')[:7] or periodo
        if not mes:
            continue
        if p.get('principal') is not None:
            v = reais(p['principal'])
        else:
            v = reais(p.get('valor_total') or 0) - reais(p.get('multa') or 0) - reais(p.get('juros') or 0)
        m[mes] += v
    if len(m) <= 1 or abs(sum(m.values(), Decimal(0)) - principal) > UM_REAL:
        return {periodo: principal}
    return dict(m)


class Guia:
    def __init__(self, g):
        self.tipo = tipo_da_guia(g)
        self.pago = dia(g['arrecadado_em'])
        self.periodo = str(g.get('periodo_apuracao') or '')[:7]
        self.codigo = str(g.get('receita_codigo') or '')[:4]
        self.codigos = {self.codigo} | {str(p.get('receita_codigo') or '')[:4] for p in g.get('partes') or []}
        self.codigos.discard('')
        self.total = reais(g['valor_total'])
        self.multa = reais(g.get('multa') or 0)
        self.juros = reais(g.get('juros') or 0)
        self.principal = reais(g['principal']) if g.get('principal') is not None else self.total - self.multa - self.juros
        self.fecha = abs(self.principal + self.multa + self.juros - self.total) <= CENTAVO
        self.meses = meses_da_guia(g, self.periodo, self.principal) if self.tipo == 'das' else {self.periodo: self.principal}
        # a parte da previdência do DARF da DCTFWeb com outro imposto (o contador pode lançar cada parte na conta dela)
        self.principal_prev = self.principal
        if self.tipo == 'previdencia' and self.codigos & NAO_PREVIDENCIA:
            prev = Decimal(0)
            for p in g.get('partes') or []:
                if p and str(p.get('receita_codigo') or '')[:4] in PREVIDENCIA:
                    prev += (reais(p['principal']) if p.get('principal') is not None else
                             reais(p.get('valor_total') or 0) - reais(p.get('multa') or 0) - reais(p.get('juros') or 0))
            if prev > 0:
                self.principal_prev = prev

    @property
    def ref(self):
        """O mês (ou os meses, na guia de vários meses) que a guia paga, pro histórico."""
        ms = sorted(m for m in self.meses if m)
        if len(ms) > 1:
            return f'{ref(ms[0])} A {ref(ms[-1])}'
        return ref(ms[0] if ms else self.periodo)

    @property
    def do_mes(self):
        ms = sorted(m for m in self.meses if m)
        return ms[0] if ms else self.periodo

    @property
    def acrescimos(self):
        return self.multa + self.juros

    @property
    def mes(self):
        return mes_de(self.pago)


# ================================================================================================ a lista do sistema

def chamar_funcao(pedido, prazo=90):
    """Manda o `pedido` à função `ponte` do sistema, com a configuração da ponte (nada dela na tela), e devolve a
    resposta (o dicionário) ou None, dizendo na tela só o HTTP e a mensagem da função."""
    from ponte import config
    cfg = config.carregar()
    if not cfg.existe or cfg.erro_leitura:
        print('Não achei ou não consegui ler a configuração da ponte.')
        return None
    for campo in ('url', 'chave_publica', 'chave_ponte'):
        if cfg.situacao('sistema', campo) != 'preenchido':
            print(f'A configuração da ponte está sem o [sistema] {campo}.')
            return None
    chave = cfg.valor('sistema', 'chave_publica')
    cab = {'apikey': chave, 'Authorization': f'Bearer {chave}', 'x-chave': cfg.valor('sistema', 'chave_ponte'),
           'Content-Type': 'application/json'}
    corpo = json.dumps(pedido).encode('utf-8')

    class SemRedirecionar(urllib.request.HTTPRedirectHandler):
        def redirect_request(self, *a, **k):
            return None

    abrir = urllib.request.build_opener(SemRedirecionar())
    try:
        req = urllib.request.Request(cfg.valor('sistema', 'url'), data=corpo, method='POST', headers=cab)
        with abrir.open(req, timeout=prazo) as r:
            return json.loads(r.read().decode('utf-8'))
    except urllib.error.HTTPError as e:
        try:
            from ponte.receita.sistema import erro_da_resposta
            detalhe = erro_da_resposta(e.read(2000))
        except Exception:
            detalhe = ''
        print(f'A função recusou: HTTP {e.code}' + (f' — {detalhe}' if detalhe else ''))
        return None
    except Exception as e:
        print(f'A função não respondeu ({type(getattr(e, "reason", e)).__name__}).')
        return None


def pedir_lista():
    """Pede à função `ponte` os meses abertos de cada empresa e grava o lista.json. Devolve a lista ou None."""
    resposta = chamar_funcao({'versao': 1, 'tipo': 'contabil', 'pedir': 'meses'})
    if resposta is None:
        return None
    if not isinstance(resposta, dict) or not isinstance(resposta.get('empresas'), list) \
            or not re.fullmatch(r'\d{4}-\d{2}', str(resposta.get('ate') or '')):
        print('A resposta veio fora do formato.')
        return None
    resposta['recebida_em'] = dt.datetime.now().isoformat(timespec='seconds')
    BASE.mkdir(parents=True, exist_ok=True)
    arquivo_lista().write_text(json.dumps(resposta, ensure_ascii=False, indent=1), encoding='utf-8')
    return resposta


def ler_lista():
    arq = arquivo_lista()
    if not arq.exists():
        raise SystemExit(f'Sem o {arq.name}: rode antes   py -3 ponte/rascunhos/contabilidades.py '
                         + (f'--grupo {GRUPO} ' if GRUPO in (3, 4) else '') + '--lista')
    return json.loads(arq.read_text(encoding='utf-8'))


# ================================================================================================ os honorários (08/12)
# A fila de 08/12: os honorários de cada empresa pelo Conta Azul do escritório, que a função `ponte` manda
# ({versao: 1, tipo: 'contabil', pedir: 'honorarios', ate}). O honorarios.json é o financeiro do escritório: fica só no
# PC, e na tela só o resumo de todas juntas (as empresas por `como`, as parcelas por `tipo`).

TIPOS_CA = ('mensal', 'adicional', 'extra', 'renegociacao', 'pessoal', 'repasse', 'outro')
ESPELHO_DESDE = '2024-12'   # o espelho do Conta Azul está inteiro desde esta competência
GRUPO_ADMINISTRATIVAS = '32204'   # as despesas administrativas, no plano modelo (a fila de 08/12 do sócio, a 2ª)
HON = None                  # o honorarios.json, quando o script roda com o --honorarios
PADRAO = None               # o padrao-honorarios.json (a fila de 10/12): o par dos honorários das outras contabilidades
PADRAO_FALTA = ''           # o porquê, quando há o padrao-honorarios.json, mas de outro período
MODO_PADRAO = 'padrão das outras'   # o jeito dos honorários da empresa sem o passado que ficou com o par do padrão
# A fila de 10/12: --grupo 3 (o extrato importado) e --grupo 4 (sem a foto do andamento) usam os arquivos deles
# (lista-grupo3.json e honorarios-grupo3.json): o lista.json, o honorarios.json e as pastas das 68 não mudam.
GRUPO = None


def arquivo_lista():
    return BASE / ('lista-grupo3.json' if GRUPO in (3, 4) else 'lista.json')


def arquivo_honorarios():
    return BASE / ('honorarios-grupo3.json' if GRUPO in (3, 4) else 'honorarios.json')


def pedir_honorarios(lista):
    """Pede à função os honorários de cada empresa, com o `ate` do lista.json (o mesmo período), grava o
    honorarios.json e mostra só o resumo. Devolve a resposta ou None."""
    resposta = chamar_funcao({'versao': 1, 'tipo': 'contabil', 'pedir': 'honorarios', 'ate': lista['ate']}, prazo=150)
    if resposta is None:
        return None
    if not isinstance(resposta, dict) or not isinstance(resposta.get('empresas'), list) \
            or resposta.get('ate') != lista['ate'] or not isinstance(resposta.get('resumo'), dict):
        print('A resposta veio fora do formato (ou com outro período que o do lista.json).')
        return None
    resposta['recebida_em'] = dt.datetime.now().isoformat(timespec='seconds')
    BASE.mkdir(parents=True, exist_ok=True)
    arquivo_honorarios().write_text(json.dumps(resposta, ensure_ascii=False, indent=1), encoding='utf-8')
    r = resposta['resumo']
    lig = r.get('ligadas') or {}
    print(f'os honorários pelo Conta Azul: {r.get("empresas")} empresa(s) — pelo id {lig.get("id", 0)}, pelo nome '
          f'{lig.get("nome", 0)}, ambíguas {lig.get("ambigua", 0)}, sem {lig.get("sem", 0)}')
    tipos = r.get('tipos') or {}
    print('  as parcelas por tipo: ' + (', '.join(f'{t} {tipos[t]}' for t in sorted(tipos, key=lambda t: (
        TIPOS_CA.index(t) if t in TIPOS_CA else 99, t))) or 'nenhuma'))
    print(f'  o Conta Azul lido em {resposta.get("conta_azul_lido_em") or "—"} · o espelho desde '
          f'{resposta.get("espelho_desde") or "—"}')
    return resposta


def ler_honorarios(lista):
    if not arquivo_honorarios().exists():
        raise SystemExit('Sem o honorarios.json: rode antes   py -3 ponte/rascunhos/contabilidades.py --honorarios --pedir')
    h = json.loads(arquivo_honorarios().read_text(encoding='utf-8'))
    if h.get('ate') != lista['ate']:
        raise SystemExit('O honorarios.json é de outro período que o do lista.json: peça de novo (--honorarios --pedir)')
    return h


def honorarios_da_empresa(h, item):
    """A entrada do honorarios.json da empresa (pelos códigos do Domínio) ou None."""
    cods = set(item.get('codigos') or [])
    achadas = [e for e in h.get('empresas') or [] if cods & set(e.get('codigos') or [])]
    return achadas[0] if len(achadas) == 1 else None


# A fila de 10/12 (a decisão do Samuel, às 9h07: "a conta deve ser a que for padrão às outras contabilidades"): a empresa sem
# o passado dos honorários e sem a conta única com "honor" usa o par que a maioria das outras usa.

def arquivo_padrao():
    return BASE / 'padrao-honorarios.json'


def chave_da_classificacao(s):
    """A conta pela classificação completa: o grupo (os 5 primeiros dígitos) e o número dela no grupo. O plano escreve o
    último trecho com 3, 4 ou 5 dígitos conforme a empresa (32204015 e 3220400015 são a mesma conta: nas que usam o par do
    padrão, o código reduzido é o mesmo nas duas larguras)."""
    s = str(s or '').strip()
    return (s[:5], int(s[5:])) if len(s) > 5 and s.isdigit() else None


def medir_padrao(lista):
    """O par dos honorários que a maioria usa, nas 68 com a provisão no passado (fora o plano de outra estrutura), pela
    classificação das duas contas, e o dia da provisão. Devolve o padrão e, pra ler o nome, uma das que o usam."""
    pares, reduzidos, escritas = collections.Counter(), collections.defaultdict(set), collections.defaultdict(set)
    dias, exemplo, provisao, outra, sem_chave = collections.defaultdict(collections.Counter), {}, 0, 0, 0
    for pos, item in enumerate(da_fila(lista), 1):
        cod = next((c for c in item['codigos'] if (BASE / str(c) / 'saida' / 'contas.json').exists()), None)
        if cod is None:
            continue
        e = Empresa(item, lista['ate'], BASE / str(cod), pos, None)
        e.codigo = cod
        e.ca, e.usar_ca, e.ca_lido_em = honorarios_da_empresa(HON, item), True, HON.get('conta_azul_lido_em')
        e.rodar()
        if e.hon.get('modo') != 'provisão':
            continue
        provisao += 1
        if e.d.outra_estrutura():
            outra += 1
            continue
        par = e.hon['prov_par']
        clas = tuple(e.d.contas.get(c, {}).get('classificacao', '') for c in par)
        k = tuple(chave_da_classificacao(c) for c in clas)
        if None in k:
            sem_chave += 1
            continue
        pares[k] += 1
        reduzidos[k].add(par)
        escritas[k].add(clas)
        # o dia de cada uma: o último do mês, se a maior parte das provisões dela caiu nele; senão, o dia mais comum
        ls = e.p_hon_prov.lancs if e.p_hon_prov else []
        no_fim = sum(1 for l in ls if l.dia.day == tf.ultimo_dia(l.mes))
        dias[k]['último' if ls and 2 * no_fim > len(ls) else e.hon['prov_dia']] += 1
        exemplo.setdefault(k, (e.d.contas[par[0]].get('plano'), par))
    if not pares:
        return None, None
    k, n = pares.most_common(1)[0]
    if sum(1 for v in pares.values() if v == n) > 1:
        return None, None
    ds = dias[k]
    dia_ = 31 if 2 * ds['último'] > n else min((x for x in ds if x != 'último'), key=lambda x: (-ds[x], x), default=31)
    return {'ate': lista['ate'], 'feito_em': dt.datetime.now().isoformat(timespec='seconds'), 'chave': [list(x) for x in k],
            'escritas': [sorted({c[i] for c in escritas[k]}, key=len) for i in (0, 1)], 'usam': n,
            'de': sum(pares.values()), 'provisao': provisao, 'outra_estrutura': outra, 'sem_chave': sem_chave,
            'mesmo_reduzido': len(reduzidos[k]) == 1, 'dia': dia_, 'dias': {str(x): v for x, v in ds.items()},
            'outros': [[x[0][0], x[1][0], v] for x, v in pares.items() if x != k], 'nomes': None}, exemplo[k]


# A trava (o coluna_pessoal) recusa toda coluna que começa com "nome": a nome_cta sai aqui com outro apelido de propósito, só
# pras duas contas do padrão, que o item 1.4 da fila de 10/12 autoriza. A descrição de outra conta pode ter o nome de uma
# pessoa ou o número de uma conta de banco, e segue sem sair (só nos filtros).
NOMES_DO_PADRAO = """SELECT c.codi_cta AS reduzido, TRIM(c.nome_cta) AS descricao_da_conta
  FROM bethadba.ctcontas c WHERE c.codi_emp = ? AND c.codi_cta IN (?, ?)"""


def achar_padrao(lista):
    """Mede o padrão, lê do Domínio só o nome das duas contas dele (no plano de uma das que o usam: a estrutura do plano,
    não dado de empresa), grava o padrao-honorarios.json e mostra os totais."""
    P, exemplo = medir_padrao(lista)
    if not P:
        print('o padrão dos honorários: nenhum par com a maioria')
        return 1
    tmp = BASE / 'nomes_do_padrao.json'
    dom = Dominio()
    try:
        dom.rodar('nomes_do_padrao', 0, (exemplo[0], *exemplo[1]), tmp, 'o padrão dos honorários', texto=NOMES_DO_PADRAO)
        nomes = {int(r['reduzido']): ' '.join(str(r['descricao_da_conta'] or '').split()) for r in _ler(tmp)}
    finally:
        dom.fechar()
        if tmp.exists():
            tmp.unlink()
    P['nomes'] = [nomes.get(c) or '' for c in exemplo[1]]
    arquivo_padrao().write_text(json.dumps(P, ensure_ascii=False, indent=1), encoding='utf-8')
    for i, qual in enumerate(('a despesa', 'o a pagar')):
        print(f'{qual}: {" ou ".join(P["escritas"][i])} — {P["nomes"][i]}')
    print(f'usam o par: {P["usam"]} de {P["de"]} (das {P["provisao"]} com a provisão no passado, {P["outra_estrutura"]} de '
          f'plano de outra estrutura) · os outros pares, pelos grupos: {P["outros"]} · o código reduzido é o mesmo em todas: '
          f'{"sim" if P["mesmo_reduzido"] else "não"} · o dia: {P["dia"]} ({P["dias"]})')
    return 0


def ler_padrao(lista):
    """O padrao-honorarios.json do mesmo período, ou None (a empresa sem o passado segue com a decisão). No grupo 3 e no 4,
    None: a fila de 10/12 é só das 68."""
    if GRUPO in (3, 4) or not arquivo_padrao().exists():
        return None
    P = json.loads(arquivo_padrao().read_text(encoding='utf-8'))
    return P if P.get('ate') == lista['ate'] and P.get('nomes') else None


def da_fila(lista):
    """As empresas desta fila: as dos grupos 1 e 2 com mês aberto, na ordem da lista. A posição N é o índice + 1. Com o
    --grupo 3 (a fila de 10/12), as do grupo 3 com mês aberto; com o --grupo 4, as do grupo 4 — sem as 68 de 07/12
    (a empresa que mudou de grupo depois, como a que passou a importar o extrato, segue nas 68: as pastas delas não
    mudam)."""
    if GRUPO in (3, 4):
        das_68 = codigos_das_68()
        fora = lambda e: bool({str(c) for c in e['codigos']} & das_68)
        if GRUPO == 3:
            return [e for e in lista['empresas'] if e.get('grupo') == 3 and e.get('abertos') and not fora(e)]
        return [e for e in lista['empresas'] if e.get('grupo') == 4 and not fora(e)]
    return [e for e in lista['empresas'] if e.get('grupo') in (1, 2) and e.get('abertos')]


def codigos_das_68():
    """Os códigos das 68 de 07/12 (as dos grupos 1 e 2 do lista.json) e, de reforço, os das pastas com o resumo dos
    grupos 1 e 2 (sem o g3 nem o g4): a fila de 10/12 não muda nenhuma delas."""
    out = set()
    arq = BASE / 'lista.json'
    if arq.exists():
        out |= {str(c) for e in fila_dos_grupos_1_e_2(json.loads(arq.read_text(encoding='utf-8'))) for c in e['codigos']}
    for f in BASE.glob('*/resumo.json'):
        try:
            r = json.loads(f.read_text(encoding='utf-8'))
        except (OSError, ValueError):
            continue
        if r.get('grupo') in (1, 2) and 'g3' not in r and 'g4' not in r:
            out.add(f.parent.name)
    return out


def das_68_puladas(lista):
    """Quantas do grupo 3 e do 4 da lista estão entre as 68 de 07/12 (puladas). Só a contagem."""
    das_68 = codigos_das_68()
    return sum(1 for e in lista['empresas'] if e.get('grupo') in (3, 4)
               and {str(c) for c in e['codigos']} & das_68)


def rotulo_empresa(pos, total):
    """O rótulo da tela: a posição na lista ("empresa 5 de 16 do grupo 3"), nunca o código."""
    return f'empresa {pos} de {total}' + (f' do grupo {GRUPO}' if GRUPO in (3, 4) else '')


def contagens_da_lista(lista):
    c = collections.defaultdict(lambda: [0, 0])
    for e in lista['empresas']:
        c[e.get('grupo')][0] += 1
        c[e.get('grupo')][1] += len(e.get('abertos') or [])
    return c


# ================================================================================================ o Domínio

class Recusada(Exception):
    pass


class Dominio:
    """A conexão com o Domínio, aberta uma vez pelo módulo da ponte, e as consultas com a trava do `dominio sql`."""

    def __init__(self):
        from ponte import config
        from ponte.fonte_dominio import abrir_odbc
        cfg = config.carregar()
        if not cfg.existe or cfg.erro_leitura or cfg.situacao('dominio', 'conexao') != 'preenchido':
            raise SystemExit('A configuração da ponte está sem a conexão com o Domínio.')
        self._abrir = lambda: abrir_odbc(cfg.valor('dominio', 'conexao'))
        self.con = self._abrir()
        self.reaberturas = 0

    def reabrir(self):
        """A conexão caiu: fecha a de antes e abre outra (um login a mais, só depois de uma queda). Se não abrir, a
        rodada para (ConexaoPerdida): nunca um login a cada empresa, e com usuário ou senha recusados, não tente de novo."""
        self.fechar()
        self.reaberturas += 1
        if self.reaberturas > 2:   # a conexão que cai toda hora: para a rodada (nunca um login a cada empresa)
            raise ConexaoPerdida('a conexão caiu mais de 2 vezes nesta rodada')
        time.sleep(20)
        try:
            self.con = self._abrir()
        except Exception as y:
            raise ConexaoPerdida(codigo_do_erro(y)) from None

    def fechar(self):
        try:
            self.con.close()
        except Exception:
            pass

    def rodar(self, nome, codigo, params, destino, rotulo, texto=None):
        from ponte.dominio import coluna_pessoal, interrogacoes, problema_da_consulta
        if texto is None:
            texto = (AQUI / f'contabilidades_{nome}.sql').read_text(encoding='utf-8-sig')
        corpo = corpo_da_consulta(texto, codigo)
        problema = problema_da_consulta(corpo)
        if problema:
            raise Recusada(f'{nome}: {problema}')
        if interrogacoes(corpo) != len(params):
            raise Recusada(f'{nome}: a consulta espera {interrogacoes(corpo)} parâmetro(s)')
        t0 = time.monotonic()
        for vez in (1, 2):
            try:
                nomes, linhas = self._executar(corpo, params, nome, coluna_pessoal)
                break
            except Recusada:
                raise
            except Exception as x:
                cod = codigo_do_erro(x)
                if vez == 2 and queda(x):   # abriu e caiu de novo: para a rodada (--todas --de N)
                    raise ConexaoPerdida(cod) from None
                if vez == 2 or not queda(x):
                    raise FalhaNoDominio(f'{nome}: o Domínio respondeu com erro ({cod})') from None
                print(f'  {rotulo} · {nome} · a conexão caiu ({cod}): abro outra e tento de novo')
                self.reabrir()
                t0 = time.monotonic()
        seg = time.monotonic() - t0
        rows = [dict(zip(nomes, (_para_json(v) for v in l))) for l in linhas]
        destino.parent.mkdir(parents=True, exist_ok=True)
        destino.write_text(json.dumps({'consulta': nome, 'linhas': rows, 'segundos': round(seg, 1)}, ensure_ascii=False),
                           encoding='utf-8')
        print(f'  {rotulo} · {nome}{destino.stem[len(nome):]} · {len(rows)} linha(s) · {seg:.1f} s')
        return seg


    def _executar(self, corpo, params, nome, coluna_pessoal):
        cur = self.con.cursor()
        try:
            if params:
                cur.execute(corpo, list(params))
            else:
                cur.execute(corpo)
            nomes = [str(d[0]).lower() for d in (cur.description or ())]
            pessoais = [n for n in nomes if coluna_pessoal(n)]
            if pessoais:
                raise Recusada(f'{nome}: a consulta traria coluna de dado pessoal (nada foi gravado)')
            return nomes, cur.fetchall()
        finally:
            try:
                cur.close()
            except Exception:
                pass


class FalhaNoDominio(Exception):
    pass


class ConexaoPerdida(Exception):
    pass


def queda(x):
    """O erro é a conexão que caiu (e não um erro da consulta): o estado 08 do ODBC, o tempo esgotado ou a conexão
    fechada."""
    estado = codigo_do_erro(x).split()[0]
    return estado.startswith('08') or estado in ('HYT00', 'HYT01', 'OperationalError') or 'closed' in str(x).lower()


def codigo_do_erro(x):
    """Só o estado do ODBC e o número do erro do SQL Anywhere (nunca a mensagem, que pode trazer o servidor)."""
    a = getattr(x, 'args', ()) or ()
    estado = str(a[0]) if a and re.fullmatch(r'[0-9A-Z]{5}', str(a[0])) else type(x).__name__
    num = re.search(r'\((-\d{1,5})\)', str(a[1]) if len(a) > 1 else '')
    return estado + (' ' + num.group(1) if num else '')


def _para_json(v):
    if v is None:
        return None
    if isinstance(v, (dt.datetime, dt.date)):
        return v.isoformat()[:10] if isinstance(v, dt.date) and not isinstance(v, dt.datetime) else v.isoformat()
    if isinstance(v, Decimal):
        return str(v)
    if isinstance(v, (bytes, bytearray, memoryview)):
        return None
    return v


def periodo(item, ate):
    """O período de uma empresa: os meses abertos, o primeiro, a referência (os 12 meses antes do primeiro) e a leitura."""
    abertos = sorted(item['abertos'])
    primeiro = abertos[0]
    refs = tf.meses(tf.mes_antes(primeiro, 12), tf.mes_antes(primeiro, 1))
    return abertos, primeiro, refs, tf.meses(refs[0], ate)


def consultar(dom, codigo, item, ate, pasta, rotulo):
    """Roda as consultas de uma empresa e grava cada saída em pasta/saida. Devolve os segundos."""
    abertos, primeiro, refs, leitura = periodo(item, ate)
    saida = pasta / 'saida'
    if saida.exists():
        for f in saida.glob('*.json'):
            f.unlink()
    try:
        return _consultar(dom, codigo, ate, saida, rotulo, refs, leitura, extrato=item.get('grupo') == 3)
    except BaseException:   # a leitura pela metade não fica (o --sem-consultar montaria com meses faltando)
        for f in saida.glob('*.json'):
            f.unlink()
        raise


def _consultar(dom, codigo, ate, saida, rotulo, refs, leitura, extrato=False):
    ini, fim = f'{refs[0]}-01', ultimo(ate).isoformat()
    antes = ultimo(tf.mes_antes(refs[0])).isoformat()
    seg = 0.0
    seg += dom.rodar('contas', codigo, (), saida / 'contas.json', rotulo)
    seg += dom.rodar('empresa', codigo, (), saida / 'empresa.json', rotulo)
    seg += dom.rodar('zeramento', codigo, (), saida / 'zeramento.json', rotulo)
    seg += dom.rodar('saldo_inicial', codigo, (antes, antes), saida / 'saldo_inicial.json', rotulo)
    seg += dom.rodar('contador', codigo, (ini, fim), saida / 'contador.json', rotulo)
    seg += dom.rodar('valores', codigo, (f'{tf.mes_antes(refs[0], 2)}-01', fim), saida / 'valores.json', rotulo)
    seg += dom.rodar('notas', codigo, (ini, fim), saida / 'notas.json', rotulo)
    seg += dom.rodar('lancados', codigo, (ini, fim), saida / 'lancados.json', rotulo)
    for m in leitura:
        seg += dom.rodar('dia', codigo, (f'{m}-01', ultimo(m).isoformat()), saida / f'dia_{m}.json', rotulo)
    if extrato:   # o grupo 3 (a fila de 10/12): as linhas do extrato, sem a descrição, e as importações
        seg += dom.rodar('extrato', codigo, (ini, fim), saida / 'extrato.json', rotulo)
        seg += dom.rodar('extrato_cab', codigo, (), saida / 'extrato_cab.json', rotulo)
    return seg


# ================================================================================================ os dados de uma empresa

def _ler(arq):
    return json.loads(arq.read_text(encoding='utf-8'))['linhas'] if arq.exists() else None


class Dados:
    """O que as consultas trouxeram de uma empresa, no PC."""

    def __init__(self, pasta):
        s = pasta / 'saida'
        self.titulos = {}
        if MODELO_GRUPOS.exists():
            for l in tf._texto(MODELO_GRUPOS).splitlines()[1:]:
                p = [c.strip() for c in l.split('|')]
                if len(p) == 3:
                    self.titulos[p[0]] = p[2]
        self.contas = {}
        for c in _ler(s / 'contas.json') or []:
            c['grupo'] = str(c['grupo'] or '')
            c['classificacao'] = str(c['classificacao'] or '')
            self.contas[int(c['reduzido'])] = c
        self.dia = []
        for f in sorted(s.glob('dia_*.json')):
            for r in _ler(f):
                r['debito'], r['credito'] = int(r['debito'] or 0), int(r['credito'] or 0)
                r['dia'] = dia(r['dia'])
                r['mes'] = mes_de(r['dia'])
                r['incluido'] = str(r['incluido'] or '')[:10]
                r['soma'] = float(r['soma'] or 0)
                self.dia.append(r)
        self.contador = []
        for r in _ler(s / 'contador.json') or []:
            r['debito'], r['credito'] = int(r['debito'] or 0), int(r['credito'] or 0)
            r['dia'] = dia(r['dia'])
            r['mes'] = mes_de(r['dia'])
            r['soma'] = float(r['soma'] or 0)
            r['incluido'] = str(r['incluido'] or '')[:10]
            r['tipo_lote'] = r.get('tipo_lote') or 'X'
            r['cod_historico'] = int(r.get('cod_historico') or 0)
            self.contador.append(r)
        self.valores = collections.defaultdict(dict)
        for r in _ler(s / 'valores.json') or []:
            self.valores[str(r['competencia'])][r['tipo']] = float(r['valor'])
        self.saldo_inicial = {int(r['reduzido']): float(r['saldo']) for r in _ler(s / 'saldo_inicial.json') or []}
        self.notas = {(r['tipo'], str(r['mes'])): r for r in _ler(s / 'notas.json') or []}
        self.lancados = []
        for r in _ler(s / 'lancados.json') or []:
            self.lancados.append({'dia': dia(r['dia']), 'lote': r['lote'], 'origem': r['origem'],
                                  'debito': int(r['debito'] or 0), 'credito': int(r['credito'] or 0),
                                  'valor': reais(r['valor']), 'incluido': str(r['incluido'] or '')[:10],
                                  'origem_reg': r.get('origem_reg')})
        emp = _ler(s / 'empresa.json') or []
        self.empresa = emp[0] if emp else {}
        self.zeramento = _ler(s / 'zeramento.json') or []
        # o grupo 3 (a fila de 10/12): as linhas do extrato (sem a descrição) e as importações; sem elas, vazias
        self.extrato = []
        for r in _ler(s / 'extrato.json') or []:
            self.extrato.append({'conta': int(r['conta'] or 0), 'importacao': r['importacao'],
                                 'competencia': str(r['competencia'] or '')[:7], 'item': r['item'], 'dia': dia(r['dia']),
                                 'mes': str(r['dia'])[:7], 'lado': str(r['lado'] or '').strip().upper()[:1],
                                 'valor': reais(r['valor'] or 0), 'lancado': bool(int(r['lancado'] or 0)),
                                 'conciliado': bool(int(r['conciliado'] or 0))})
        self.extrato_cab = []
        for r in _ler(s / 'extrato_cab.json') or []:
            self.extrato_cab.append({'conta': int(r['conta'] or 0), 'importacao': r['importacao'],
                                     'competencia': str(r['competencia'] or '')[:7],
                                     'saldo_inicial': reais(r['saldo_inicial'] or 0),
                                     'natureza': str(r['natureza'] or '').strip().upper()[:1],
                                     'linhas': int(r['linhas'] or 0),
                                     'primeiro_dia': dia(r['primeiro_dia']) if r.get('primeiro_dia') else None,
                                     'ultimo_dia': dia(r['ultimo_dia']) if r.get('ultimo_dia') else None,
                                     'movimento': reais(r['movimento'] or 0)})

    # -- as contas
    def grupo(self, cta):
        if not cta:
            return 'PM'
        return self.contas[cta]['grupo'] if cta in self.contas else '?'

    def titulo(self, g):
        if g == 'PM':
            return 'partida múltipla'
        return self.titulos.get(g, '(fora do plano modelo)')

    def nome_conta(self, cta):
        if not cta:
            return ''
        return f'{cta} · {self.grupo(cta)} {self.titulo(self.grupo(cta))}'

    def lado(self, cta):
        c = self.contas.get(cta)
        if not c or not c.get('natureza'):
            return None
        n = str(c['natureza']).strip().upper()[:1]
        if c.get('retificadora'):
            n = 'C' if n == 'D' else 'D'
        return n

    def marca(self, cta, f):
        return bool(self.contas.get(cta, {}).get(f))

    def honorario(self, cta):           # o teste_fechamento.Par usa
        return self.marca(cta, 'tem_honorario')

    def de_resultado(self, cta):
        g = self.grupo(cta)
        return bool(cta) and g not in ('?', 'PM') and (g[:1] in '34' or (g[:2] == '51' and g[:3] != '514'))

    def disponivel(self, cta):
        return self.grupo(cta) in ('11101', '11102')

    def outra_estrutura(self):
        """O plano de outra estrutura (a fila de 11/11/2026: nele o grupo pelos 5 dígitos não é o do modelo), pelas contas
        com lançamento: a metade ou mais delas num grupo que o plano modelo não tem, ou o grupo 3 (os custos e as
        despesas, no modelo) com a maior parte de natureza credora (o plano invertido da fila de 05/11), pela natureza
        da ctnatureza_conta, sem a inversão da retificadora: ela vem do grupo de 1 dígito, e no plano invertido as
        deduções da receita, retificadoras, também são do grupo credor. Nas 68 da fila de 07/12, o primeiro jeito separa
        4 planos (os outros têm até 26% das contas fora do modelo) e o segundo, 3 (nos outros, o grupo 3 é todo
        devedor); juntos, 5, como a fila de 11/11 contou. Sem o plano modelo no PC, todo plano conta como de outra
        estrutura (nada se escolhe pelo grupo)."""
        us = [c for c, r in self.contas.items() if r.get('usada')]
        if not self.titulos:
            return True
        if not us:
            return False
        if 2 * sum(1 for c in us if self.grupo(c) not in self.titulos) >= len(us):
            return True
        g3 = [c for c in us if self.grupo(c)[:1] == '3']
        credora = lambda c: str(self.contas[c].get('natureza') or '').strip().upper()[:1] == 'C'
        return bool(g3) and 2 * sum(1 for c in g3 if credora(c)) > len(g3)

    def analiticas(self, g=None, marca=None, usada=None, prefixo=None):
        out = []
        for c, r in sorted(self.contas.items(), key=lambda x: x[1]['classificacao']):
            if g and r['grupo'] != g:
                continue
            if prefixo and not r['grupo'].startswith(prefixo):
                continue
            if marca and not r.get(marca):
                continue
            if usada is not None and bool(r.get('usada')) != usada:
                continue
            out.append(c)
        return out

    # -- os números de cada mês
    def vendas(self, m):
        return sum(r['soma'] for r in self.dia if r['mes'] == m and r['origem'] in FISCAL
                   and self.grupo(r['credito'])[:3] == '411')

    def compras(self, m):
        return sum(r['soma'] for r in self.dia if r['mes'] == m and r['origem'] in FISCAL
                   and self.grupo(r['debito']) == '11501')

    def saldos(self, primeiro_mes, ate):
        """O saldo de cada conta (débito − crédito) no fim de cada mês, de antes de `primeiro_mes` até `ate`."""
        s = dict(self.saldo_inicial)
        out = {tf.mes_antes(primeiro_mes): dict(s)}
        mov = collections.defaultdict(lambda: collections.defaultdict(float))
        for r in self.dia:
            if r['debito']:
                mov[r['mes']][r['debito']] += r['soma']
            if r['credito']:
                mov[r['mes']][r['credito']] -= r['soma']
        for m in tf.meses(primeiro_mes, ate):
            for c, v in mov[m].items():
                s[c] = s.get(c, 0.0) + v
            out[m] = dict(s)
        return out

    def resultado(self, m):
        t = 0.0
        for r in self.dia:
            if r['mes'] != m or r['origem'] == 2:
                continue
            if self.de_resultado(r['credito']):
                t += r['soma']
            if self.de_resultado(r['debito']):
                t -= r['soma']
        return t


# ================================================================================================ os lançamentos dos arquivos

class Lanc:
    """Um lançamento dos arquivos. Na partida múltipla, uma linha por perna, com o outro lado vazio e o mesmo lote."""

    def __init__(self, data, debito, credito, valor, historico, regra, fonte, conferir='', do_mes=None, lote=None,
                 tipo=''):
        self.data, self.debito, self.credito = data, debito or '', credito or ''
        self.valor = reais(valor)
        self.historico, self.regra, self.fonte, self.conferir = historico, regra, fonte, conferir
        self.mes = mes_de(data)
        self.do_mes = do_mes or self.mes
        self.lote, self.tipo = lote, tipo


class Arquivo:
    def __init__(self, nome, quando):
        self.nome, self.quando, self.linhas, self._lote, self.ja, self.sem_lado = nome, quando, [], 0, [], 0

    def simples(self, *a, **k):
        l = Lanc(*a, **k)
        if not (l.debito and l.credito):   # a partida de um lado só não vai pro arquivo (o importador recusa)
            self.sem_lado += 1
            return False
        self.linhas.append(l)
        return True

    def multipla(self, data, debitos, credito, total, historico, regra, fonte, conferir='', do_mes=None, tipo=''):
        self._lote += 1
        for c, v in debitos:
            self.linhas.append(Lanc(data, c, '', v, historico, regra, fonte, conferir, do_mes, self._lote, tipo))
        self.linhas.append(Lanc(data, '', credito, total, historico, regra, fonte, conferir, do_mes, self._lote, tipo))

    def ordenar(self):
        self.linhas.sort(key=lambda l: (l.data, l.lote or 0, l.credito != '', str(l.debito), str(l.credito)))

    def lotes(self):
        out, vistos = [], {}
        for l in self.linhas:
            if l.lote is None:
                out.append([l])
            elif l.lote in vistos:
                vistos[l.lote].append(l)
            else:
                vistos[l.lote] = [l]
                out.append(vistos[l.lote])
        return out

    def contagem(self):
        return collections.Counter(g[0].tipo for g in self.lotes())


COLUNAS = ['mes', 'data', 'conta_debito', 'conta_credito', 'valor', 'codigo_historico', 'historico', 'regra',
           'fonte_do_valor', 'conferir', 'do_mes', 'lote']


def escrever_csv(caminho, arq):
    with open(caminho, 'w', encoding='utf-8-sig', newline='') as f:
        w = csv.writer(f, delimiter=';', quoting=csv.QUOTE_MINIMAL)
        w.writerow(COLUNAS)
        for l in arq.linhas:
            w.writerow([ref(l.mes), tf.br(l.data), l.debito, l.credito, f'{l.valor:.2f}'.replace('.', ','), '',
                        l.historico, l.regra, l.fonte, l.conferir, ref(l.do_mes), l.lote or ''])


def ascii_maiusculo(s):
    import unicodedata
    t = ''.join(c for c in unicodedata.normalize('NFD', str(s)) if unicodedata.category(c) != 'Mn')
    return t.upper().encode('ascii', 'replace').decode('ascii')


def escrever_leiaute(caminho, lotes, documento):
    """O leiaute 37 do importador (a fila de 24/11): |0000|inscrição|, e cada lançamento num |6000|tipo|||| com as
    |6100|data|débito|crédito|valor|código do histórico|histórico|usuário|filial| dele; a marca "conferir" não vai."""
    linhas = [f'|0000|{documento or ""}|']
    for grupo in lotes:
        linhas.append(f'|6000|{"C" if len(grupo) > 1 else "X"}||||')
        for l in grupo:
            linhas.append(f'|6100|{l["data"]}|{l["debito"]}|{l["credito"]}|{l["valor"]}||'
                          f'{ascii_maiusculo(l["historico"])}|||')
    caminho.write_bytes(('\r\n'.join(linhas) + '\r\n').encode('cp1252'))


def lotes_do_arquivo(arq):
    return [[{'data': tf.br(l.data), 'debito': l.debito, 'credito': l.credito,
              'valor': f'{l.valor:.2f}'.replace('.', ','), 'historico': l.historico} for l in g] for g in arq.lotes()]


def lotes_do_csv(caminho):
    """Os lotes de um .csv já gravado (pro --leiaute)."""
    with open(caminho, encoding='utf-8-sig', newline='') as f:
        linhas = list(csv.DictReader(f, delimiter=';'))
    out, vistos = [], {}
    for r in linhas:
        x = {'data': r['data'], 'debito': r['conta_debito'], 'credito': r['conta_credito'], 'valor': r['valor'],
             'historico': r['historico']}
        lote = r.get('lote') or ''
        if not lote:
            out.append([x])
        elif lote in vistos:
            vistos[lote].append(x)
        else:
            vistos[lote] = [x]
            out.append(vistos[lote])
    return out


# ================================================================================================ o passado (os pares)

TIPOS_FONTE = {'imposto_44': 'o DAS', 'inss': 'a GPS', 'fgts': 'o FGTS', 'bruto_socios': 'o pró-labore bruto',
               'liquido_socios': 'o pró-labore líquido', 'liquido_folha': 'o líquido da folha',
               'liquido_total': 'o líquido da folha e do pró-labore'}


def rotulo_fonte(t):
    if t in TIPOS_FONTE:
        return TIPOS_FONTE[t]
    if t and t.startswith('imposto_'):
        return f'o imposto {t[8:]} apurado no Domínio'
    return t or ''


class Padrao:
    """Um par de contas (débito, crédito) do contador nos meses do passado de referência."""

    def __init__(self, d, par, lancs, n_meses, limite):
        self.d, self.par, self.lancs = d, par, lancs
        self.meses = sorted({l.mes for l in lancs})
        self.n_meses = n_meses
        self.fixo = limite is not None and len(self.meses) >= limite
        self.dias = [l.dia.day for l in lancs]
        self.dia_comum = tf.moda(self.dias)
        self.um_por_mes = all(c == 1 for c in collections.Counter(l.mes for l in lancs).values())
        cods = [l.cod for l in lancs]
        self.cod = cods[0] if cods and cods[0] and all(c == cods[0] for c in cods) else 0
        self.pm = sum(1 for l in lancs if l.pm)
        self.fonte, self.tipo, self.desloc = self._fonte()

    @property
    def grupos(self):
        return self.d.grupo(self.par[0]), self.d.grupo(self.par[1])

    def _fonte(self):
        d = self.d
        n = len(self.lancs)
        cont = collections.Counter()
        desloc = collections.defaultdict(collections.Counter)
        for l in self.lancs:
            vistos = set()
            for k in (0, 1):
                comp = tf.mes_antes(l.mes, k)
                for t, v in d.valores.get(comp, {}).items():
                    if t not in TIPOS_FONTE and not t.startswith('imposto_'):
                        continue
                    if v and abs(v - l.valor) <= 1.0:
                        if t not in vistos:
                            cont[t] += 1
                            vistos.add(t)
                        desloc[t][k] += 1
        if cont:
            t, k = cont.most_common(1)[0]
            if k >= max(2, (n + 1) // 2):
                nd = 1 if desloc[t][1] >= desloc[t][0] else 0
                return rotulo_fonte(t) + (' da competência anterior' if nd else ' do mês'), t, nd
        vs = [l.valor for l in self.lancs]
        if len(vs) >= 2 and self.um_por_mes and min(vs) > 0 and max(vs) / min(vs) <= 1.01:
            return 'valor fixo', 'fixo', 0
        return 'não casou', None, 0


# ================================================================================================ uma empresa

class Empresa:
    def __init__(self, item, ate, pasta, pos=None, total=None):
        self.item, self.ate, self.pasta, self.pos, self.total = item, ate, pasta, pos, total
        self.grupo_jeito = item['grupo']
        self.abertos, self.primeiro, self.refs, self.leitura = periodo(item, ate)
        self.abertos_set = set(self.abertos)
        self.andamento = set(item.get('em_andamento') or [])
        self.inicio = item.get('inicio')
        self.d = Dados(pasta)
        self.decisao, self.avisos, self.dominio, self.cliente, self.fora = [], [], [], [], []
        self.final = Arquivo('arquivo.csv', 'sempre')
        # a fila de 08/12 do sócio: o serviço pessoal do sócio pago pela empresa, à parte (o arquivo.csv pode já ter sido
        # importado, e ele não muda)
        self.socio = Arquivo('socio.csv', 'sempre: o serviço pessoal do sócio que a empresa pagou, como despesa diversa '
                                          '(decisão do Samuel, 08/12/2026)')
        # a fila de 10/12: os honorários da empresa sem o passado, na conta do padrão das outras, também à parte
        self.hon_pad = Arquivo('honorarios.csv', 'sempre: os honorários pelo Conta Azul, na conta e no par do padrão das '
                                                 'outras contabilidades (decisão do Samuel, 10/12/2026)')
        self.se_nao = {k: Arquivo(f'se-nao-{k}.csv', q) for k, q in (
            ('apurar', 'se a apuração dos meses abertos não for rodada no Domínio'),
            ('folha', 'se a integração da folha não lançar o pagamento'),
            ('fornecedores', 'se a integração das entradas não lançar o pagamento dos fornecedores'))}
        self.resumo = {}
        self.pares_gerados, self.pares_fora, self.folha_contas, self.darf_do_passado = [], [], {}, {}
        self.hon_gerado, self.recebimento, self.fornecedores = False, None, None
        self.ca, self.usar_ca, self.ca_lido_em, self.hon = None, False, None, {}   # os honorários pelo Conta Azul (08/12)
        self.contas_impostos, self.das_prov, self.regime_muda = {}, None, []
        self.guias_fora, self.guias_ja, self.prova_guias, self.documento = collections.Counter(), 0, [], ''
        # o grupo 3 (a fila de 10/12): o banco entra pelo extrato importado
        self.g3 = item.get('grupo') == 3
        self.g3_lista, self.g3_pendente, self.g3_outra, self.g3_caminho = [], [], [], {}
        self.g3_na_conta = []   # a guia que o Domínio já tem na conta do imposto, com outra divisão (não gerada)
        self.g3_meses, self.g3_contas, self.g3_faltam, self.g3_msg = {}, {}, [], ''
        self.g3_cont, self.g3_dobro13, self.g3_saldos, self.g3_cob = collections.Counter(), [], [], {}

    def arquivos(self):
        """Todos os arquivos da empresa: o arquivo.csv, os se-nao-…, o socio.csv (a fila de 08/12 do sócio) e, só na
        que o tem, o honorarios.csv (a fila de 10/12: nas outras, nada muda, nem no relatório)."""
        return [self.final] + list(self.se_nao.values()) + [self.socio] + ([self.hon_pad] if self.hon_pad.linhas else [])

    # ------------------------------------------------------------------------------------------- o período
    def fechado_no_escritorio(self, m):
        """O mês antes do primeiro aberto que o escritório fechou (o que vem antes de 2025 o Controle não tem: conta
        como fechado, se a empresa já estava no Controle desde o começo dele)."""
        if m in self.abertos_set or m > self.ate:
            return False
        if m < '2025-01':
            return not self.inicio or self.inicio <= '2025-01'
        return bool(self.inicio) and m >= self.inicio

    def preparar(self):
        d = self.d
        self.tem_lanc = {m for m in self.leitura if any(r['mes'] == m and r['origem'] != 2 for r in d.dia)}
        self.padrao = [m for m in self.refs if self.fechado_no_escritorio(m)]
        self.padrao_com = [m for m in self.padrao if m in self.tem_lanc]
        n = len(self.padrao_com)
        if not self.padrao:
            self.situacao = 'nova'
        elif n >= 6:
            self.situacao = 'com passado'
        else:
            self.situacao = 'parcial'
        self.limite = math.ceil(10 * n / 12) if n >= 3 else None
        lancs = [l for l in tf.lancamentos_do_contador(d, self.refs[0], self.refs[-1]) if l.mes in self.padrao_com]
        por, sem_par = collections.defaultdict(list), collections.defaultdict(list)
        for l in lancs:
            (por if l.debito and l.credito else sem_par)[l.par].append(l)
        self.pm_fora = [(Padrao(d, p, ls, n, self.limite), 'partida múltipla de vários pra vários: sem par por perna')
                        for p, ls in sem_par.items()]
        self.lancs_passado = lancs
        self.pares = [Padrao(d, p, ls, n, self.limite)
                      for p, ls in sorted(por.items(), key=lambda x: (-len({l.mes for l in x[1]}), x[0]))]
        self.vab = self.media([d.vendas(m) for m in self.abertos])
        self.cab = self.media([d.compras(m) for m in self.abertos])
        self.vref = self.media([d.vendas(m) for m in self.padrao_com])
        self.S = d.saldos(self.refs[0], self.ate)

    @staticmethod
    def media(xs):
        xs = [x for x in xs if x > 0.005]
        return sum(xs) / len(xs) if xs else 0.0

    # ------------------------------------------------------------------------------------------- as contas
    def regime_por_mes(self):
        """O regime de cada mês (a revisão do fim, 08/12): o Simples pelo imposto 44 apurado no Domínio ou pela guia do
        DAS no Integra daquela competência; o Presumido (ou o Real) pelo DARF do IRPJ ou da CSLL no Integra. Só muda
        alguma coisa quando as duas aparecem (a empresa que saiu do Simples, ou entrou): aí o mês sem nenhuma das duas
        fica com o regime do mês de antes. Sem nenhuma, vale o que o Domínio apura (o self.simples de antes)."""
        d = self.d
        das_meses = {m for g in self.guias or [] if g.tipo == 'das' for m, v in g.meses.items() if m and v > 0}
        s_ev = {m for m, v in d.valores.items() if v.get('imposto_44')} | das_meses
        p_ev = {g.periodo for g in self.guias or [] if g.tipo == 'darf' and g.codigos & IRPJ_CSLL} - s_ev
        meses = sorted(set(self.leitura) | set(self.abertos) | s_ev | p_ev)
        self.regime_muda = []
        if s_ev and p_ev:
            reg, atual = {}, None
            for m in meses:
                atual = 'S' if m in s_ev else ('P' if m in p_ev else atual)
                reg[m] = atual
            primeiro = next((x for x in reg.values() if x), 'S')
            self.reg = {m: x or primeiro for m, x in reg.items()}
            dentro = [m for m in meses if m >= self.refs[0]]
            self.regime_muda = [(b, self.reg[b]) for a, b in zip(dentro, dentro[1:]) if self.reg[a] != self.reg[b]]
        else:
            base = bool(s_ev) or (self.simples and not p_ev)
            self.reg = {m: ('S' if base else 'P') for m in meses}
        antes = self.simples
        self.simples = any(self.simples_em(m) for m in self.abertos)
        self.simples_pelo_integra = self.simples and not antes
        if self.regime_muda:
            txt = ', '.join(f'{ref(m)} ({"Simples" if r == "S" else "IRPJ e CSLL"})' for m, r in self.regime_muda)
            self.avisos.append(f'o regime muda no período: {txt} — os DARF e a provisão seguem o regime de cada mês')
            self.decisao.append(f'o regime muda no período ({txt}): confirmar o regime de cada mês antes de importar')

    def simples_em(self, m):
        return getattr(self, 'reg', {}).get(m, 'S' if self.simples else 'P') == 'S'

    def meses_sem_nada(self):
        """Os meses abertos sem nada no Domínio (sem lançamento, nota, folha nem imposto apurado), sem guia paga no
        Integra nem guia do DAS ou da previdência daquela competência: provável sem movimento, a Adaini marca no Controle,
        e ficam sem arquivo (a fila, 1.1)."""
        d = self.d
        pagos = {g.mes for g in self.guias or []}
        competencias = {c for g in self.guias or [] if g.tipo in ('das', 'previdencia')
                        for c, v in g.meses.items() if c and v > 0}
        self.sem_nada = []
        for m in self.abertos:
            lanc = any(r['mes'] == m and r['origem'] != 2 for r in d.dia)
            notas = any(k[1] == m and (v.get('notas') or 0) for k, v in d.notas.items())
            folha = any(t in d.valores.get(m, {}) for t in ('bruto_socios', 'bruto_folha', 'liquido_total'))
            imposto = any(t.startswith('imposto_') and x for t, x in d.valores.get(m, {}).items())
            if not (lanc or notas or folha or imposto) and m not in pagos and m not in competencias:
                self.sem_nada.append(m)
        self.sem_nada_set = set(self.sem_nada)
        self.pulados = collections.Counter()

    def contas_chave(self):
        d = self.d
        uso = collections.Counter()
        for r in d.dia:
            for c in (r['debito'], r['credito']):
                if c:
                    uso[c] += r['linhas']
        caixas = sorted(d.analiticas('11101'), key=lambda c: (-uso[c], c))
        self.cx = caixas[0] if caixas else None
        self.bancos = [c for c in d.analiticas('11102') if uso[c]]
        if not self.cx:
            self.decisao.append('o plano não tem conta de caixa (o grupo 11101): nenhum pagamento foi gerado; quem '
                                'cuida da contabilidade escolhe a conta')
        # a conta de juros e multas: a das partidas múltiplas do contador no passado; sem ela, a analítica de despesas
        # financeiras com juros ou multa na descrição (no filtro)
        lotes = collections.defaultdict(list)
        for r in d.contador:
            if r['mes'] < self.primeiro:
                lotes[r['lote']].append(r)
        juros = [r['debito'] for rs in lotes.values() if len(rs) > 1 for r in rs
                 if r['debito'] and (d.grupo(r['debito']) == '32205' or d.marca(r['debito'], 'tem_juros'))
                 and d.de_resultado(r['debito'])]
        self.pernas_juros = collections.Counter(
            sum(1 for r in rs if r['debito'] in set(juros)) for rs in lotes.values() if len(rs) > 1)
        self.juros = tf.moda(juros)
        self.juros_de = 'a do passado' if self.juros else None
        if not self.juros:
            cand = d.analiticas('32205', 'tem_juros')
            self.juros = cand[0] if cand else None
            self.juros_de = 'a do plano (despesas financeiras com juros na descrição)' if self.juros else None
        # o regime, pelo que o Domínio apura e pelas guias
        self.simples = any('imposto_44' in v for v in d.valores.values())

    def passado_pagamento(self, tipo):
        """O par do passado (do contador) que paga o que casa com `tipo` (o DAS, a GPS, o FGTS): (débito, crédito,
        padrão) — o do par com mais meses."""
        cand = [p for p in self.pares if p.tipo == tipo and self.d.disponivel(p.par[1])]
        return cand[0] if cand else None

    def credito_da_rotina(self, origens, filtro, valor_tipo=None):
        """A conta que a rotina (as origens) credita, dentre as que passam no filtro: a que mais casa com o valor do
        Domínio (o tipo, no mesmo mês); sem o valor, a mais frequente."""
        d = self.d
        cont = collections.Counter()
        casa = collections.Counter()
        for r in d.dia:
            if r['origem'] in origens and r['credito'] and filtro(r['credito']):
                cont[r['credito']] += 1
                if valor_tipo:
                    v = d.valores.get(r['mes'], {}).get(valor_tipo)
                    if v and abs(v - r['soma']) <= 1.0:
                        casa[r['credito']] += 1
        if casa:
            return casa.most_common(1)[0][0]
        return cont.most_common(1)[0][0] if cont else None

    def unica(self, cands):
        cands = list(dict.fromkeys(cands))
        return cands[0] if len(cands) == 1 else None

    def contas_dos_impostos(self):
        d = self.d
        # o DAS
        p = self.passado_pagamento('imposto_44')
        # a conta que a apuração credita só vale pro DAS quando o Domínio apura o imposto 44 (senão é a de outro imposto)
        prov = self.credito_da_rotina({10}, lambda c: d.grupo(c)[:1] == '2', 'imposto_44') if self.simples else None
        self.das_de, self.p_das, self.das_prov = None, p, prov
        if p:
            self.conta_das, self.das_de = p.par[0], 'o passado (o par em que o contador pagava o DAS)'
            if prov and prov != p.par[0]:
                self.avisos.append(f'o DAS: em {len(p.meses)} meses do passado o contador pagava contra a conta '
                                   f'{d.grupo(p.par[0])}, e a apuração provisiona na {d.grupo(prov)}: valeu a do passado')
        elif prov:
            self.conta_das, self.das_de = prov, 'a conta que a apuração do Domínio credita'
        else:
            u = self.unica(d.analiticas('21401', 'tem_simples')) or self.unica(d.analiticas('21401'))
            self.conta_das, self.das_de = u, ('a única conta de imposto a recolher do plano (o grupo 21401)' if u else None)
        self.das_so_plano = not p and not prov
        self.das_direto = bool(self.conta_das) and d.de_resultado(self.conta_das)
        # o DAS só do plano só é pago se o se-nao-apurar puder provisionar (o par digitado do passado, ou uma conta só
        # de impostos sobre vendas, o grupo 41203)
        dig = any(pp.fixo and pp.par[1] == self.conta_das and pp.tipo == 'imposto_44' for pp in self.pares)
        self.das_provisionavel = bool(dig or self.unica(d.analiticas('41203', usada=True))
                                      or self.unica(d.analiticas('41203')))
        # a previdência
        p = self.passado_pagamento('inss')
        prov = self.credito_da_rotina({13}, lambda c: d.grupo(c) == '21502' and not d.marca(c, 'tem_fgts'))
        self.p_inss = p
        if p:
            self.conta_inss, self.inss_de = p.par[0], 'o passado (o par em que o contador pagava a guia)'
            if prov and prov != p.par[0]:
                self.avisos.append(f'a previdência: o contador pagava contra a conta {d.grupo(p.par[0])}, e a folha '
                                   f'provisiona na {d.grupo(prov)}: valeu a do passado')
        elif prov:
            self.conta_inss, self.inss_de = prov, 'a conta que a folha integrada credita'
        else:
            u = self.unica([c for c in d.analiticas('21502', 'tem_inss') if not d.marca(c, 'tem_fgts')])
            self.conta_inss, self.inss_de = u, ('a única conta de INSS do plano (o grupo 21502)' if u else None)
        self.inss_so_plano = not p and not prov
        # o FGTS
        p = self.passado_pagamento('fgts')
        prov = self.credito_da_rotina({13}, lambda c: d.grupo(c)[:3] == '215' and d.marca(c, 'tem_fgts'), 'fgts')
        self.p_fgts = p
        if p:
            self.conta_fgts, self.fgts_de = p.par[0], 'o passado'
        elif prov:
            self.conta_fgts, self.fgts_de = prov, 'a conta que a folha integrada credita'
        else:
            u = self.unica([c for c in d.analiticas(prefixo='215', marca='tem_fgts')])
            self.conta_fgts, self.fgts_de = u, ('a única conta de FGTS do plano' if u else None)
        self.fgts_so_plano = not p and not prov
        # o parcelamento: só a conta que o passado mostra (débito do contador)
        parc = [l.debito for l in self.lancs_passado if d.marca(l.debito, 'tem_parcelamento')
                and d.grupo(l.debito)[:1] == '2']
        self.conta_parcelamento = tf.moda(parc)

    # ------------------------------------------------------------------------------------------- as guias do Integra
    def ler_guias(self):
        doc = re.sub(r'\D', '', str(self.d.empresa.get('documento') or ''))
        self.documento = doc
        self.guias = None
        if len(doc) == 14 and (GUIAS / f'{doc}.json').exists():
            self.guias = [Guia(g) for g in json.loads((GUIAS / f'{doc}.json').read_text(encoding='utf-8'))
                          .get('documentos') or []]

    def no_dominio(self, conta, valor, meses, total=None, dia_=None, so_no_dia=False, outros=()):
        """O Domínio já debitou a conta com esse valor (o principal, ou o total na partida múltipla), nesses meses, com
        qualquer contrapartida? Cada lançamento do Domínio vale pra um só (o imposto de valor igual todo mês não casa
        com o pagamento de outra competência): primeiro o do mesmo dia, depois o mais perto."""
        if not hasattr(self, '_usados_dom'):
            self._usados_dom = set()
        cands = []
        for i, r in enumerate(self.d.lancados):
            if i in self._usados_dom or r['debito'] != conta or mes_de(r['dia']) not in meses or r['origem'] == 2:
                continue
            if so_no_dia and r['dia'] != dia_:
                continue
            if abs(r['valor'] - valor) <= UM_REAL or (total is not None and abs(r['valor'] - total) <= UM_REAL) \
                    or any(abs(r['valor'] - o) <= UM_REAL for o in outros):
                cands.append((0 if dia_ and r['dia'] == dia_ else 1, abs((r['dia'] - (dia_ or r['dia'])).days), i))
        if not cands:
            return False
        self._usados_dom.add(min(cands)[2])
        return True

    def conta_da_guia(self, g):
        """(conta, de onde) da guia, ou (None, porquê)."""
        d = self.d
        if g.tipo == 'das':
            if not self.conta_das:
                return None, 'sem a conta do DAS'
            if self.das_so_plano and not self.das_provisionavel:
                return None, ('sem a provisão do DAS (nem no Domínio, nem no se-nao-apurar) e sem o passado: a conta do '
                              f'plano seria a {d.grupo(self.conta_das)}')
            return self.conta_das, self.das_de
        if g.tipo == 'previdencia':
            if not self.conta_inss:
                return None, 'sem a conta do INSS'
            if self.inss_so_plano:
                return None, ('sem a provisão do INSS (a folha integrada não credita conta de INSS) e sem o passado: a '
                              f'conta do plano seria a {d.grupo(self.conta_inss)}')
            return self.conta_inss, self.inss_de
        if g.tipo == 'parcela':
            return (self.conta_parcelamento, 'a conta do parcelamento do passado') if self.conta_parcelamento else \
                (None, 'sem a conta do parcelamento no passado')
        if g.tipo == 'darf':
            if self.simples_em(g.periodo):
                if g.codigos & IRPJ_CSLL:
                    return None, 'DARF do IRPJ ou da CSLL num mês do Simples: o regime a confirmar'
                return None, 'outro DARF numa empresa do Simples'
            # pela provisão: um crédito de passivo, de uma rotina, do mesmo valor, no mês do período ou até 3 depois
            alvo = {g.periodo, mes_seguinte(g.periodo), mes_seguinte(g.periodo, 2), mes_seguinte(g.periodo, 3)}
            # pela apuração ou pela folha integrada (a fila); o retido, também pela escrita fiscal das entradas
            retido = DARF_MARCA.get(g.codigo) == 'tem_retido'
            cs = {r['credito'] for r in d.dia if r['mes'] in alvo and r['credito']
                  and (r['origem'] in (10, 13) or (retido and r['origem'] in FISCAL))
                  and d.grupo(r['credito'])[:1] == '2' and abs(r['soma'] - float(g.principal)) <= 1.0}
            if len(cs) == 1:
                return cs.pop(), 'a conta que a provisão daquele imposto credita'
            # pelo passado: o que o contador debitou na guia do mesmo código
            c = self.darf_do_passado.get(g.codigo)
            if c:
                return c, 'o passado (a guia do mesmo código)'
            marca = DARF_MARCA.get(g.codigo)
            u = self.unica(d.analiticas(prefixo='21', marca=marca)) if marca else None
            if u and any(r['origem'] == 10 and r['credito'] == u for r in d.dia):   # só a que a apuração já provisionou
                return u, 'a única conta do plano com o nome do imposto (a que a apuração do Domínio credita)'
            return None, f'sem a conta do DARF de código {g.codigo}'
        return None, 'outra guia'

    def guias_e_prova(self):
        """A prova das guias no passado (antes do arquivo: a guia paga em mês fechado só entra quando falta no Domínio)
        e as guias dos meses abertos."""
        d = self.d
        self.darf_do_passado = {}
        self.prova_guias = []          # (guia, lançamento ou None, resultado)
        if self.guias is None:
            return
        lancs = self.lancs_passado
        total = {}
        for r in d.contador:
            if r['credito'] and not r['debito']:
                total[r['lote']] = reais(r['soma'])
        contas = {c for c in (self.conta_das, self.conta_inss, self.conta_fgts) if c}
        # só as guias que o gerador geraria: o DAS e a previdência; os outros DARF fora do Simples; a parcela, só com a
        # conta do parcelamento no passado
        tipos = {'das', 'previdencia', 'darf'} | ({'parcela'} if self.conta_parcelamento else set())
        gs = [g for g in self.guias if g.tipo in tipos and g.mes in self.padrao
              and (g.tipo != 'darf' or not self.simples_em(g.periodo))]
        usados = set()
        for passo in ('dia', 'valor'):
            for g in gs:
                if id(g) in usados:
                    continue
                conta = self.conta_da_guia(g)[0] if g.tipo != 'darf' else None
                for i, l in enumerate(lancs):
                    if i in usados or not d.disponivel(l.credito) and not l.pm:
                        continue
                    if conta and l.debito != conta:
                        continue
                    if not conta and (d.grupo(l.debito)[:1] != '2' or d.disponivel(l.debito)):
                        continue
                    vale = abs(reais(l.valor) - g.principal) <= UM_REAL or (
                        l.pm and abs(total.get(l.lote, Decimal(0)) - g.total) <= UM_REAL) or (
                        g.principal_prev != g.principal and abs(reais(l.valor) - g.principal_prev) <= UM_REAL)
                    entre = abs((l.dia.year - g.pago.year) * 12 + l.dia.month - g.pago.month)
                    if vale and (l.dia == g.pago if passo == 'dia' else entre <= 1):
                        usados |= {i, id(g)}
                        k = 'no dia e no valor' if l.dia == g.pago else 'só no valor'
                        self.prova_guias.append((g, l, k))
                        if g.tipo == 'darf':
                            self.darf_do_passado.setdefault(g.codigo, l.debito)
                        break
        for g in gs:
            if id(g) not in usados:
                self.prova_guias.append((g, None, 'falta no Domínio'))
        self.guias_usados = usados

    def gerar_guias(self):
        d = self.d
        a = self.final
        self.guias_fora = collections.Counter()
        self.guias_ja = self.guias_passado_ja = 0
        if not self.cx:
            return
        separar = max(self.pernas_juros, default=1) > 1
        janela = (f'{self.primeiro}-01', ultimo(self.ate).isoformat())
        faltam = {id(g) for g, l, k in self.prova_guias if l is None}
        self.folha_inss = collections.defaultdict(Decimal)
        for r in d.dia:
            if r['origem'] == 13 and self.conta_inss and r['credito'] == self.conta_inss:
                self.folha_inss[r['mes']] += reais(r['soma'])
        self.folha_inss = dict(self.folha_inss)
        # 1) o que entra em jogo: a guia paga num mês aberto ('aberto'), a paga num mês fechado entre os abertos
        # ('entre') e a do passado de referência que a prova dá como faltando nos lançamentos do contador ('passado')
        cand, sem_conta = [], collections.defaultdict(list)
        for g in sorted(self.guias or [], key=lambda g: (g.pago, g.tipo, g.periodo)):
            dentro = janela[0] <= g.pago.isoformat() <= janela[1]
            if g.tipo in ('outra', 'das_outro'):
                if dentro:
                    self.guias_fora['outra guia (DAE, DJE ou DAS de dívida ativa)'] += 1
                continue
            do_passado = id(g) in faltam
            if not dentro and not do_passado:
                continue
            conta, de_onde = self.conta_da_guia(g)
            if not conta:
                self.guias_fora[de_onde] += 1
                if g.tipo != 'darf' or not self.simples_em(g.periodo) or g.codigos & IRPJ_CSLL:
                    sem_conta[(nome_guia(g), de_onde, sugestao(g))].append(g)
                continue
            cat = 'aberto' if dentro and g.mes in self.abertos_set else ('passado' if do_passado else 'entre')
            cand.append((g, cat, conta))
        for (nome, de_onde, sug), gs in sem_conta.items():
            ps = sorted({g.periodo for g in gs})
            self.decisao.append(f'{len(gs)} guia(s) {nome} ({ref(ps[0])}' + (f' a {ref(ps[-1])}' if len(ps) > 1 else '')
                                + f'): {de_onde} — não gerada(s); a conta sugerida pelo plano modelo: {sug}')
        # 2) o que o Domínio já tem (a regra do dobro da fila: a conta do imposto debitada com o mesmo valor, no mês do
        # pagamento ou no seguinte, com qualquer contrapartida e qualquer origem). Cada lançamento vale pra uma guia só;
        # o que a prova casou com outra guia não vale; primeiro o do mesmo dia, de todas, depois o mais perto; as guias
        # dos meses abertos antes das do passado (a do passado não toma o lançamento de uma guia de mês aberto)
        if not hasattr(self, '_usados_dom'):
            self._usados_dom = set()
        casados = {(l.dia, l.lote, l.debito) for g, l, k in self.prova_guias if l is not None}
        for i, r in enumerate(d.lancados):
            if (r['dia'], r['lote'], r['debito']) in casados:
                self._usados_dom.add(i)
        ja = set()
        for so_no_dia in (True, False):
            for cat in ('aberto', 'entre', 'passado'):
                for g, c, conta in cand:
                    if c != cat or id(g) in ja:
                        continue
                    if self.no_dominio(conta, g.principal, {g.mes, mes_seguinte(g.mes)}, g.total, g.pago,
                                       so_no_dia=so_no_dia, outros=(g.principal_prev,)):
                        ja.add(id(g))
        # 3) a guia do passado só entra quando o imposto a recolher, no fim do último mês fechado, ainda tem o saldo
        # (a provisão sem o pagamento): senão o pagamento pode ter ido junto com outro, ou noutra conta — decisão
        cobre = {}
        fim_fechado = tf.mes_antes(self.primeiro)
        sem_saldo = collections.defaultdict(list)
        for g, c, conta in cand:
            if c != 'passado' or id(g) in ja:
                continue
            if conta not in cobre:   # o saldo, menos a provisão que as guias pagas depois do último mês fechado liquidam
                pend = sum((v for g2, c2, k2 in cand if k2 == conta and c2 in ('aberto', 'entre')
                            for m2, v in g2.meses.items() if m2 and m2 <= fim_fechado), Decimal(0))
                cobre[conta] = Decimal(str(-self.S.get(fim_fechado, {}).get(conta, 0))).quantize(CENTAVO) - pend
            if g.principal <= cobre[conta] + UM_REAL:
                cobre[conta] -= g.principal
            else:
                sem_saldo[conta].append(g)
                ja.add(id(g))
        for conta, gs in sem_saldo.items():
            ps = sorted({g.periodo for g in gs})
            self.decisao.append(f'{len(gs)} guia(s) paga(s) em mês fechado que falta(m) nos lançamentos do Domínio '
                                f'({ref(ps[0])}' + (f' a {ref(ps[-1])}' if len(ps) > 1 else '') + f'): o saldo da conta '
                                f'{d.grupo(conta)} no fim de {ref(fim_fechado)} não cobre o pagamento (pode ter sido '
                                'lançado junto com outro, ou noutra conta) — não gerada(s)')
        # 4) o arquivo
        for g, c, conta in cand:
            if id(g) in ja:
                self.guias_ja += 1
                if c == 'passado':
                    self.guias_passado_ja += 1
                continue
            if c == 'aberto':
                data, tipo = g.pago, ('inss' if g.tipo == 'previdencia' else g.tipo)
                hist = f'PAGAMENTO {nome_guia(g, True)} REF {g.ref}'
                regra = 'a guia paga, no dia e no valor pagos (a consulta de pagamentos do Integra)'
            else:
                # paga em mês fechado e que falta no Domínio: no último dia do primeiro mês aberto depois dela (fora os
                # meses sem nada, que ficam sem arquivo)
                destino = next((m for m in self.abertos if m >= g.mes and m not in self.sem_nada_set), None)
                if not destino:
                    self.decisao.append(f'a guia {nome_guia(g)} de {g.ref}, paga em mês fechado e que falta no '
                                        'Domínio: nenhum mês aberto depois dela — não gerada')
                    continue
                data, tipo = ultimo(destino), 'fechado'
                hist = f'PAGAMENTO {nome_guia(g, True)} REF {g.ref} (PAGO EM {tf.br(g.pago)})'
                regra = (f'a guia paga em {g.pago.strftime("%m/%Y")}, mês fechado, que falta no Domínio: no último dia '
                         'do primeiro mês aberto depois dela')
                # a mesma guia já importada (o arquivo de uma rodada anterior): o lançamento no dia do destino
                if self.no_dominio(conta, g.principal, {destino}, g.total, data, so_no_dia=True):
                    self.guias_ja += 1
                    continue
            conf = ''
            if g.tipo == 'previdencia':
                folha = self.folha_inss.get(g.periodo)
                if g.codigos & NAO_PREVIDENCIA:
                    conf = ('conferir: a guia tem parte que não é da previdência (o IRRF ou outro imposto, pela '
                            'DCTFWeb): a conta de cada parte, e se o pagamento já foi lançado por parte')
                elif folha is None:
                    conf = 'conferir: o INSS do período não está na folha integrada'
                elif abs(folha - g.principal) > UM_REAL:
                    conf = 'conferir: o principal da guia não bate com o INSS que a folha integrou no período'
            pagamento(self, a, g, conta, data, hist, regra, tipo, separar, conf)

    # ------------------------------------------------------------------------------------------- sem o Integra, o FGTS
    def gerar_sem_integra(self):
        d = self.d
        if self.guias is not None or not self.cx:
            return
        for nome, conta, p, chave, hist in (('o DAS', self.conta_das, self.p_das, 'imposto_44', 'PAGAMENTO DAS'),
                                            ('a GPS', self.conta_inss, self.p_inss, 'inss', 'PAGAMENTO INSS')):
            if chave == 'imposto_44' and not self.simples:
                continue
            vals = {m: d.valores.get(tf.mes_antes(m), {}).get(chave) for m in self.abertos}
            if not any(vals.values()):
                continue
            if not conta:
                self.decisao.append(f'{nome} sem o Integra: sem a conta — não gerado')
                continue
            so_plano = self.inss_so_plano if chave == 'inss' else (self.das_so_plano and not self.das_provisionavel)
            if so_plano:
                self.decisao.append(f'{nome} sem o Integra: sem a provisão e sem o passado (a conta do plano seria a '
                                    f'{d.grupo(conta)}) — não gerado')
                continue
            dia_ = p.dia_comum if p else 20
            for m in self.abertos:
                v = vals[m]
                if not v:
                    continue
                if m in self.sem_nada_set:
                    self.pulados[f'{nome} sem o Integra'] += 1
                    continue
                data = tf.data_no_mes(m, dia_)
                if self.no_dominio(conta, reais(v), {m, mes_seguinte(m)}, dia_=data):
                    continue
                self.final.simples(data, conta, self.cx, v, f'{hist} REF {ref(tf.mes_antes(m))}',
                                   f'{nome} pelo valor que o Domínio apurou, sem a consulta de pagamentos do Integra',
                                   f'{nome} da competência {ref(tf.mes_antes(m))} no Domínio',
                                   'conferir: sem a consulta de pagamentos; confira no PGDAS e no e-CAC se foi pago e '
                                   'quando', do_mes=tf.mes_antes(m), tipo='sem_integra')

    def gerar_fgts(self):
        d = self.d
        vals = {m: d.valores.get(tf.mes_antes(m), {}).get('fgts') for m in self.abertos}
        if not any(vals.values()) or not self.cx:
            return
        if not self.conta_fgts:
            self.decisao.append('o FGTS: a folha tem a guia, e o plano não tem uma conta de FGTS a recolher que a folha '
                                'credite — não gerado; a conta sugerida pelo plano modelo: o grupo 21502')
            return
        if self.fgts_so_plano:
            self.decisao.append('o FGTS: a folha tem a guia, e nem a folha integrada nem o passado dizem a conta (a do '
                                f'plano seria a {d.grupo(self.conta_fgts)}) — não gerado')
            return
        dia_ = self.p_fgts.dia_comum if self.p_fgts else 20
        for m in self.abertos:
            v = vals[m]
            if v and m in self.sem_nada_set:
                self.pulados['o FGTS'] += 1
                continue
            if not v or self.no_dominio(self.conta_fgts, reais(v), {m, mes_seguinte(m)}, dia_=tf.data_no_mes(m, dia_)):
                continue
            self.final.simples(tf.data_no_mes(m, dia_), self.conta_fgts, self.cx, v, f'PAGAMENTO FGTS REF '
                               f'{ref(tf.mes_antes(m))}', 'o FGTS da competência anterior (a guia do Domínio)',
                               f'o FGTS da competência {ref(tf.mes_antes(m))} no Domínio',
                               'conferir: o dia do pagamento', do_mes=tf.mes_antes(m), tipo='fgts')

    # ------------------------------------------------------------------------------------------- os honorários
    def honorarios(self):
        d = self.d
        fixos = [p for p in self.pares if p.fixo]
        h = lambda p: d.honorario(p.par[0]) or d.honorario(p.par[1])
        self.p_hon_prov = next((p for p in fixos if h(p) and d.de_resultado(p.par[0]) and not d.disponivel(p.par[1])),
                               None)
        self.p_hon_pag = next((p for p in fixos if h(p) and not d.de_resultado(p.par[0])
                               and not d.disponivel(p.par[0]) and d.disponivel(p.par[1])), None)
        self.p_hon_dir = next((p for p in fixos if h(p) and d.de_resultado(p.par[0]) and d.disponivel(p.par[1])), None)
        return self.p_hon_prov, self.p_hon_pag, self.p_hon_dir

    def gerar_honorarios(self):
        d = self.d
        prov, pag, dire = self.honorarios()
        self.hon_gerado = False
        if not (prov or pag or dire):
            if self.situacao == 'nova':
                self.cliente_ou_lista('honorarios_nova')
            return
        if not self.cx:
            return
        fim = self.padrao_com[-1] if self.padrao_com else None
        conf = 'conferir o valor: o Claude manda os do Conta Azul'

        def ultimo_valor(p):
            ls = [l for l in p.lancs if l.mes == fim] or p.lancs
            return ls[-1].valor

        valor_prov = {}
        if prov:
            base = ultimo_valor(prov)
            for m in self.abertos:
                valor_prov[m] = base
                if m in self.sem_nada_set:
                    self.pulados['os honorários'] += 1
                    continue
                if any(r['mes'] == m and r['debito'] == prov.par[0] and r['credito'] == prov.par[1] for r in d.dia):
                    continue
                self.final.simples(tf.data_no_mes(m, prov.dia_comum), prov.par[0], prov.par[1], base,
                                   f'HONORARIOS CONTABEIS REF {ref(m)}', 'os honorários: a provisão, no par e no dia do '
                                   f'passado ({len(prov.meses)} de {prov.n_meses} meses)',
                                   'o honorário do último mês fechado', conf, tipo='honorarios')
                self.hon_gerado = True
        if pag:
            cx = self.cx
            for m in self.abertos:
                if m in self.sem_nada_set:
                    self.pulados['o pagamento dos honorários'] += 1
                    continue
                ant = tf.mes_antes(m)
                v = valor_prov.get(ant)
                if v is None:
                    vs = [r['soma'] for r in d.dia if r['mes'] == ant and prov and r['debito'] == prov.par[0]
                          and r['credito'] == prov.par[1]]
                    v = vs[0] if vs else ultimo_valor(pag)
                if any(r['mes'] == m and r['debito'] == pag.par[0] and d.disponivel(r['credito']) for r in d.dia):
                    continue
                self.final.simples(tf.data_no_mes(m, pag.dia_comum), pag.par[0], cx, v,
                                   f'PAGAMENTO HONORARIOS CONTABEIS REF {ref(ant)}', 'os honorários: o pagamento, no '
                                   f'dia do passado ({len(pag.meses)} de {pag.n_meses} meses), pelo caixa',
                                   f'a provisão de {ref(ant)}', conf, do_mes=ant, tipo='honorarios')
                self.hon_gerado = True
        if dire and not prov:
            base = ultimo_valor(dire)
            for m in self.abertos:
                if m in self.sem_nada_set:
                    self.pulados['os honorários'] += 1
                    continue
                if any(r['mes'] == m and r['debito'] == dire.par[0] and d.disponivel(r['credito']) for r in d.dia):
                    continue
                self.final.simples(tf.data_no_mes(m, dire.dia_comum), dire.par[0], self.cx, base,
                                   f'HONORARIOS CONTABEIS REF {ref(m)}', 'os honorários: a despesa paga direto, no par '
                                   f'e no dia do passado ({len(dire.meses)} de {dire.n_meses} meses), pelo caixa',
                                   'o honorário do último mês fechado', conf, tipo='honorarios')
                self.hon_gerado = True

    # ------------------------------------------------------------------------------------------- os honorários pelo Conta Azul
    def gerar_honorarios_conta_azul(self):
        """Os honorários pelo Conta Azul do escritório (a fila de 08/12, item 1): a provisão e o pagamento no dia e no
        valor de verdade, como na empresa do teste (a fila de 24/11, item 4). A empresa sem ligação, ou cuja ligação o
        passado não confirma (1.1), fica com os do padrão (o gerar_honorarios, a fila de 07/12). Tudo o que se lê do
        Conta Azul fica no relatório da empresa, no PC; no resumo, só contagens. A revisão independente de 08/12 (três
        leitores e um segundo revisor pra cada achado) acertou o dobro pelo banco, o mês fechado, o juro com desconto,
        os pagamentos que não somam o pago e a ligação sem nenhuma mensalidade."""
        d, ca = self.d, self.ca
        H = self.hon = {'como': (ca or {}).get('como'), 'fonte': 'padrão', 'modo': None, 'comp': 0, 'bate': 0,
                        'so_dominio': 0, 'linhas': collections.Counter(), 'em_aberto': [], 'pago_depois': [],
                        'nao_lancado': [], 'perdidas': [], 'dobro': 0, 'outro_valor': 0, 'sem_saldo': [],
                        'sem_mensal': [], 'pulados': [], 'depois': 0, 'desp': None, 'apagar': None, 'sem_juros': [],
                        'adiantado_depois': [], 'duas': [], 'provisionava': [], 'prov_mes': {}, 'pago_mes': {},
                        'conta_de': '', 'marcas': [], 'recuadas': 0, 'recuadas_abertas': [], 'incompletos': [],
                        'fechado_direto': 0, 'desp_direta': [], 'noutro_igual': 0}
        if not ca or ca.get('como') not in ('id', 'nome'):
            self.gerar_honorarios()
            H['fonte'] = 'padrão' if self.hon_gerado else 'sem honorários'
            return
        # as parcelas: o tipo, a competência, o total, o pago e cada pagamento (o dia, o valor e o juro e a multa da baixa)
        ps = []
        for p in ca.get('parcelas') or []:
            q = dict(p)
            q['total'], q['pago'] = reais(p.get('total') or 0), reais(p.get('pago') or 0)
            q['pgs'] = sorted(((dia(x['dia']), reais(x['valor']), reais(x.get('juros') or 0) + reais(x.get('multa') or 0))
                               for x in p.get('pagamentos') or [] if x.get('dia') and (x.get('valor') or 0) > 0),
                              key=lambda t: t[0])
            venc = dia(p['vencimento']) if p.get('vencimento') else None
            q['venc'] = venc
            # o mês do honorário: a competência; a que está no mês do próprio vencimento (os contratos de antes) é a do
            # mês antes — o honorário de um mês vence no seguinte, como a fila de 24/11 leu a empresa do teste
            q['comp'] = p.get('competencia') or (tf.mes_antes(mes_de(venc)) if venc else None)
            q['recuada'] = bool(p.get('tipo') == 'mensal' and venc and p.get('competencia')
                                and p['competencia'] == mes_de(venc))
            if q['recuada']:
                q['comp'] = tf.mes_antes(p['competencia'])
            q['acres'] = sum((a for _, _, a in q['pgs']), Decimal(0))
            q['soma_pgs'] = sum((v for _, v, _ in q['pgs']), Decimal(0))
            # os pagamentos lidos não somam o pago (o espelho sem todas as baixas, a parcela paga sem o dia, ou uma
            # baixa estornada que ainda está lá): não se confia neles sem conferir
            q['incompleto'] = q['pago'] > CENTAVO and abs(q['soma_pgs'] - q['pago']) > CENTAVO
            q['estorno'] = q['incompleto'] and q['soma_pgs'] > q['pago'] + CENTAVO
            ps.append(q)

        def vh(q):
            """O honorário da parcela: o total; paga com desconto, o principal pago (o pago sem o juro e a multa)."""
            if q['situacao'] == 'pago':
                liq = q['pago'] - q['acres']
                return q['total'] if liq >= q['total'] - CENTAVO else liq
            return q['total']

        def partes(q):
            """Cada pagamento da parcela com o principal e o acréscimo (o juro e a multa da baixa; sem eles, o que passa
            do honorário da parcela), na ordem dos dias."""
            restante, out = vh(q), []
            for x, v, ac in q['pgs']:
                ac = ac if ac > 0 else Decimal(0)
                pr = v - ac
                if pr > restante:
                    ac += pr - max(restante, Decimal(0))
                    pr = max(restante, Decimal(0))
                restante -= pr
                out.append((x, v, ac))
            return out, restante

        mensal = [q for q in ps if q['tipo'] == 'mensal' and q['situacao'] != 'perdido' and q['comp']]
        perdida_comp = {q['comp'] for q in ps if q['tipo'] == 'mensal' and q['situacao'] == 'perdido' and q['comp']}
        por_comp = collections.defaultdict(list)
        for q in mensal:
            por_comp[q['comp']].append(q)
        hon_mes = {m: sum((vh(q) for q in qs), Decimal(0)) for m, qs in por_comp.items()}
        H['duas'] = sorted(m for m, qs in por_comp.items() if len(qs) > 1 and m in self.abertos_set)
        H['recuadas'] = sum(1 for q in mensal if q['recuada'])
        H['recuadas_abertas'] = sorted({q['comp'] for q in mensal if q['recuada'] and q['comp'] in self.abertos_set})
        pago_mes, bruto_mes = collections.defaultdict(lambda: [Decimal(0), None]), collections.defaultdict(Decimal)
        for q in mensal:
            for x, v, ac in partes(q)[0]:
                t = pago_mes[mes_de(x)]
                t[0] += v - ac          # o principal (é ele que o passado lança no par do a pagar)
                t[1] = x if t[1] is None or x < t[1] else t[1]
                bruto_mes[mes_de(x)] += v
        H['prov_mes'], H['pago_mes'] = hon_mes, {m: tuple(v) for m, v in pago_mes.items()}
        # cada pagamento, bruto (a fila de 10/12: a lista dos honorários sem a conta, no grupo 3; fora do H)
        self._hon_pgs = sorted(((x, v, ac, q['comp'], q['tipo'], q['incompleto']) for q in ps
                                if q['tipo'] in ('mensal', 'adicional', 'extra') and q['situacao'] != 'perdido'
                                and not q['estorno'] for x, v, ac in partes(q)[0]), key=lambda y: (y[0], y[4]))

        # o passado: a provisão (o par e o dia), ou a despesa paga direto, ou nenhum
        prov, pag, dire = self.p_hon_prov, self.p_hon_pag, self.p_hon_dir
        prov_par, prov_dia, marca_prov = (prov.par, prov.dia_comum, '') if prov else (None, None, '')
        if not prov and pag:   # só o pagamento é do contador: a provisão pelo Domínio, de outra origem
            cnt = collections.defaultdict(list)
            for r in d.dia:
                if r['mes'] in self.padrao_com and r['origem'] != 2 and r['credito'] == pag.par[0] \
                        and d.de_resultado(r['debito']):
                    cnt[(r['debito'], r['credito'])].append(r)
            if cnt:
                par, rs = max(cnt.items(), key=lambda x: (len({r['mes'] for r in x[1]}), x[0]))
                prov_par, prov_dia = par, tf.moda([r['dia'].day for r in rs])
                marca_prov = 'conferir: a provisão do passado não é do contador (veio de outra origem do Domínio)'
        modo = H['modo'] = 'provisão' if prov_par else ('direto' if dire else 'sem passado')
        H['prov_par'], H['prov_dia'] = prov_par, prov_dia   # a fila de 10/12: o padrão sai daqui (medir_padrao)

        # 1.1: a conferência com o passado, nos meses da referência desde o espelho inteiro. O mês em que o Domínio tem e
        # o Conta Azul não (fora o da mensalidade perdida) conta à parte: sem nenhum mês comparável e com algum desses,
        # a ligação não fecha
        par_ref = prov_par or (dire.par if dire else None)
        comp = bate = so_dom = 0
        if par_ref:
            for m in self.refs:
                if m < ESPELHO_DESDE:
                    continue
                dom = sum(r['soma'] for r in d.dia if r['mes'] == m and r['debito'] == par_ref[0]
                          and r['credito'] == par_ref[1] and r['origem'] != 2)
                if not dom:
                    continue
                if modo == 'provisão':
                    vs = [hon_mes[m]] if hon_mes.get(m) else []
                else:   # a despesa paga direto: o principal ou o bruto pagos no mês
                    vs = [x for x in ((pago_mes[m][0] if m in pago_mes else None), bruto_mes.get(m)) if x]
                if not vs:
                    so_dom += m not in perdida_comp
                    continue
                comp += 1
                bate += any(abs(reais(dom) - v) <= UM_REAL for v in vs)
        H['comp'], H['bate'], H['so_dominio'] = comp, bate, so_dom
        if (comp and bate * 2 < comp) or (not comp and so_dom):
            self.decisao.append(
                f'os honorários: o Conta Azul (a empresa ligada pelo {ca["como"]}) '
                + (f'bate com o passado em só {bate} de {comp} mês(es) comparável(is), até R$ 1,00'
                   if comp else f'não tem a mensalidade de nenhum dos {so_dom} mês(es) do passado com os honorários no '
                                'Domínio')
                + ' — ficaram os do padrão, como em 07/12; conferir a ligação e o valor')
            self.gerar_honorarios()
            H['fonte'] = 'padrão' if self.hon_gerado else 'sem honorários'
            return
        H['fonte'] = 'Conta Azul'
        marcas = [marca_prov] if marca_prov else []
        if ca['como'] == 'nome' and not comp:
            marcas.append('conferir: a empresa foi ligada ao Conta Azul pelo nome')
        cx, juros = self.cx, self.juros
        if not cx:
            return
        desp = apagar = None
        arq_hon, marcas_hon, do_par, noutro_par = self.final, [], 'do passado', {}
        if modo == 'provisão':
            desp, apagar = prov_par
            H['conta_de'] = 'o par da provisão do passado' + (' (de outra origem do Domínio)' if marca_prov else '')
        elif modo == 'direto':
            desp = dire.par[0]
            H['conta_de'] = 'a despesa paga direto no passado'
        else:   # 1.2.8: sem o passado, a conta de despesa com "honor" na descrição (uma só, no filtro)
            cand = [c for c in d.analiticas(marca='tem_honorario') if d.de_resultado(c) and d.lado(c) in ('D', None)]
            if len(cand) == 1:
                desp = cand[0]
                marcas.append('conferir: sem o passado, o par saiu do plano de contas')
                H['conta_de'] = 'a única conta de despesa com "honor" na descrição'
                par_pad, porque = None, ''
            else:
                par_pad, porque = self.par_do_padrao(cand)
            if par_pad:
                # a fila de 10/12: a conta, o par e o dia do padrão das outras contabilidades, no jeito da provisão, com as
                # linhas no honorarios.csv (o arquivo.csv pode já ter sido importado, e não muda)
                desp, apagar = par_pad
                modo, prov_dia, H['modo'] = 'provisão', PADRAO['dia'], MODO_PADRAO
                arq_hon, do_par = self.hon_pad, 'do padrão das outras contabilidades'
                marcas_hon = ['conferir: sem o passado, a conta e o par do padrão das outras contabilidades'] + (
                    [] if all(d.honorario(c) for c in par_pad) else
                    ['conferir: a conta do padrão, achada pela classificação'])
                # o nome é o do padrão (o plano desta empresa não foi lido): na conta sem "honor" na descrição, diz isso
                H['conta_de'] = ('a conta do padrão das outras contabilidades: ' + ' e '.join(
                    d.contas[c]['classificacao'] + (f' {n}' if d.honorario(c) else f' (no padrão, {n}; neste plano, sem '
                                                                                   '"honor" na descrição)')
                    for c, n in zip(par_pad, PADRAO['nomes'])))
                noutro_par.update(self.honorarios_noutro_par(desp, apagar))
                H['noutro_par'] = noutro_par
            elif len(cand) != 1:
                H['sem_padrao'] = porque
                usadas = [c for c in cand if d.contas[c].get('usada')]
                self.decisao.append(
                    'os honorários: a empresa não tem o passado deles, e o plano tem '
                    + (f'{len(cand)} contas de despesa com "honor" na descrição ('
                       # a conta na frente (o código dela no plano da empresa), como na decisão do sócio
                       + '; '.join(d.nome_conta(c) + (' — com lançamento' if c in usadas else '')
                                   for c in cand) + ')' if cand else 'nenhuma conta de despesa com "honor" na descrição')
                    + (f' — nada gerado: {porque}' if porque else
                       ' — nada gerado; quem cuida da contabilidade escolhe a conta (a fila de 08/12, item 1.2.8)'))
                H['conta_de'] = f'nenhuma ({len(cand)} contas com "honor")'
        H['desp'], H['apagar'] = desp, apagar
        H['marcas'] = marcas_hon + marcas
        fim_ate = ultimo(self.ate)
        usados = self.__dict__.setdefault('_usados_dom', set())
        # a perna de crédito de cada partida múltipla do Domínio, pelo dia e o lote (a perna de débito vem com o crédito 0)
        lotes_cre = collections.defaultdict(set)
        for r in d.lancados:
            if not r['debito'] and r['credito']:
                lotes_cre[(r['dia'], r['lote'])].add(r['credito'])

        def casa_credito(r, cre):
            """O crédito do lançamento do Domínio casa com o da linha: o mesmo; num disponível, qualquer disponível (no
            grupo 2 o banco pode ter pago, e a regra do dobro cobre); a perna de débito da partida múltipla, pela perna
            de crédito do mesmo lote."""
            cs = {r['credito']} if r['credito'] else lotes_cre.get((r['dia'], r['lote']), set())
            if cre in cs:
                return True
            return bool(cre) and d.disponivel(cre) and any(d.disponivel(c) for c in cs)

        def ja_no_dominio(meses, deb, cre, valores):
            """1.2.9: o Domínio já tem o par (o débito, e o crédito como o casa_credito diz), num desses meses e no valor
            (até R$ 1,00). Cada lançamento do Domínio vale pra uma linha só."""
            for i, r in enumerate(d.lancados):
                if i in usados or r['origem'] == 2 or mes_de(r['dia']) not in meses or r['debito'] != deb \
                        or not casa_credito(r, cre):
                    continue
                if any(abs(r['valor'] - v) <= UM_REAL for v in valores):
                    usados.add(i)
                    return True
            return False

        def outro_valor_no_dominio(meses, deb, cre):
            return any(i not in usados and r['origem'] != 2 and mes_de(r['dia']) in meses and r['debito'] == deb
                       and casa_credito(r, cre) for i, r in enumerate(d.lancados))

        def destino(m):
            """O primeiro mês aberto depois de `m` que não é um mês sem nada (como o destino das guias)."""
            return next((a for a in self.abertos if a > m and a not in self.sem_nada_set), None)

        def efetiva(x):
            """O dia em que o pagamento entra: o dele, num mês aberto; num mês fechado, o último dia do primeiro mês
            aberto depois dele (a regra de 07/12); depois do `ate`, não entra."""
            if x > fim_ate:
                return None, False
            m = mes_de(x)
            if m in self.abertos_set:
                return x, False
            seg = destino(m)
            return (ultimo(seg), True) if seg else (None, False)

        def lancar(data, deb, cre, valor, hist, regra, chave, do_mes, acres=Decimal(0), extra_conf=(), real=None,
                   cobre=None, arq=None, cnt=None, hon=True, tipo='honorarios'):
            """A linha (ou a partida múltipla com o juro e a multa), se o Domínio ainda não a tem: 'gerado', 'dobro' ou,
            com `cobre` dizendo que não, 'sem saldo'. `real`: o dia de verdade do pagamento levado de um mês fechado (o
            dobro procura também no mês dele e no seguinte, como as guias). `arq`, `cnt`, `hon` e `tipo`: o serviço
            pessoal do sócio vai pro socio.csv, com os contadores dele, e não conta como honorário."""
            arq = arq or arq_hon
            cnt = H if cnt is None else cnt
            princ = valor - acres
            meses = {mes_de(data)} | ({mes_de(real), mes_seguinte(mes_de(real))} if real else set())
            if ja_no_dominio(meses, deb, cre, [princ, valor]):
                cnt['dobro'] += 1
                return 'dobro'
            if cobre is not None and not cobre():
                return 'sem saldo'
            extra = [x for x in extra_conf if x]
            if outro_valor_no_dominio(meses, deb, cre):
                cnt['outro_valor'] += 1
                extra.append('conferir: o Domínio já tem um lançamento desse par no mês, com outro valor')
            if hon and noutro_par:   # só no par do padrão: o Domínio já tem honorários noutro par de contas
                perto = {mes_de(data), do_mes, mes_seguinte(do_mes)} | ({mes_de(real)} if real else set())
                if any(abs(v - x) <= UM_REAL for m in perto for v, _ in noutro_par.get(m, ()) for x in (princ, valor)):
                    H['noutro_igual'] += 1
                    extra.append('conferir: o Domínio já tem esse valor em honorários, noutro par de contas e perto do mês '
                                 '(seria em dobro)')
                elif mes_de(data) in noutro_par:
                    extra.append('conferir: o Domínio já tem honorários no mês, noutro par de contas')
            conf = '; '.join(dict.fromkeys((marcas_hon if hon else []) + marcas + extra))
            if acres > CENTAVO and juros and princ > CENTAVO:
                arq.multipla(data, [(deb, princ), (juros, acres)], cre, valor, hist, regra, 'Conta Azul', conf, do_mes,
                             tipo=tipo)
                cnt['linhas']['com juros ou multa'] += 1
            elif acres > CENTAVO and juros:
                arq.simples(data, juros, cre, valor, hist, regra, 'Conta Azul', conf, do_mes=do_mes, tipo=tipo)
            else:
                if acres > CENTAVO:   # sem a conta de juros: o principal entra, o juro e a multa pedem decisão
                    cnt['sem_juros'].append((data, acres))
                    valor = princ
                if valor <= CENTAVO:
                    return 'gerado'
                arq.simples(data, deb, cre, valor, hist, regra, 'Conta Azul', conf, do_mes=do_mes, tipo=tipo)
            cnt['linhas'][chave] += 1
            if hon:
                self.hon_gerado = True
            return 'gerado'

        def desp_direta(m):
            """O Domínio já tem, no mês, a despesa de honorários paga direto (contra um disponível)."""
            return any(i not in usados and r['origem'] != 2 and mes_de(r['dia']) == m and r['debito'] == desp
                       and casa_credito(r, cx) for i, r in enumerate(d.lancados))

        MARCA_INCOMPLETO = 'conferir: os pagamentos que o Conta Azul tem desta parcela não somam o pago'

        def pesa(q):
            """A parcela pesa no período: a competência aberta, ou um pagamento dentro dos meses abertos."""
            return q['comp'] in self.abertos_set or any(mes_de(x) in self.abertos_set and x <= fim_ate
                                                         for x, _, _ in q['pgs'])
        MARCA_DUAS = 'conferir: duas mensalidades no mês'
        bloqueadas = set()   # as competências cuja provisão ficou de fora (o mês sem nada): o pagamento também fica
        if desp and modo == 'provisão':
            # 1.2.2: a provisão de cada mês aberto, no par e no dia do passado (pago adiantado: no dia do pagamento,
            # só o pagamento feito num mês aberto; o levado de um mês fechado não puxa a provisão)
            for m in self.abertos:
                if m not in hon_mes:
                    if m not in self.sem_nada_set and m not in perdida_comp:
                        H['sem_mensal'].append(m)
                    continue
                base = tf.data_no_mes(m, prov_dia)
                pg = [x for q in por_comp[m] for x, _, _ in q['pgs'] if mes_de(x) in self.abertos_set and x <= fim_ate]
                data = min(pg) if pg and min(pg) < base else base
                if m in self.sem_nada_set or mes_de(data) in self.sem_nada_set:
                    H['pulados'].append(m)
                    self.pulados['os honorários'] += 1
                    bloqueadas.add(m)
                    continue
                direta = desp_direta(m)
                if direta:
                    H['desp_direta'].append(m)
                lancar(data, desp, apagar, hon_mes[m], f'HONORARIOS CONTABEIS REF {ref(m)}',
                       f'os honorários: a provisão do honorário do mês pelo Conta Azul, no par e no dia {do_par}'
                       + (' (no dia do pagamento: pago adiantado)' if data != base else ''), 'provisões', m,
                       extra_conf=(MARCA_DUAS if m in H['duas'] else '',
                                   MARCA_INCOMPLETO if any(q['incompleto'] for q in por_comp[m]) else '',
                                   'conferir: o Domínio já tem a despesa de honorários paga direto no mês' if direta
                                   else ''))
            # 1.2.3: os pagamentos, no dia de cada um, contra o caixa; o de honorário de mês fechado, só com o saldo do a
            # pagar no fim do bloco de meses fechados dele (antes do primeiro aberto: o fim do último mês fechado)
            pools = {}
            H['disp_inicial'] = max(Decimal(0), -reais(self.S.get(tf.mes_antes(self.abertos[0]), {}).get(apagar, 0)))

            def fim_do_bloco(c):
                e = c
                while mes_seguinte(e) <= self.ate and mes_seguinte(e) not in self.abertos_set:
                    e = mes_seguinte(e)
                return e

            for q in sorted(mensal, key=lambda q: (q['comp'], str(q['venc'] or ''))):
                if q['estorno']:   # uma baixa estornada ainda no espelho: os pagamentos dela não entram
                    if pesa(q):
                        H['incompletos'].append((q['comp'], q['pago'], q['soma_pgs'], 'não entrou'))
                    continue
                if q['incompleto'] and pesa(q):
                    H['incompletos'].append((q['comp'], q['pago'], q['soma_pgs'], 'entrou o que foi lido'))
                c = q['comp']
                for x, v, ac in partes(q)[0]:
                    data, movido = efetiva(x)
                    if data is None:
                        H['depois'] += x > fim_ate
                        continue
                    if c > self.ate:
                        H['adiantado_depois'].append((x, c, v))
                        continue
                    if c not in self.abertos_set and movido:   # pago num mês fechado, de um mês fechado: é do passado
                        continue
                    if mes_de(data) in self.sem_nada_set or c in bloqueadas:
                        H['pulados'].append(mes_de(data))
                        self.pulados['o pagamento dos honorários'] += 1
                        continue
                    cobre = None
                    if c not in self.abertos_set:
                        e = fim_do_bloco(c)
                        if e not in pools:
                            pools[e] = max(Decimal(0), -reais(self.S.get(e, {}).get(apagar, 0)))
                            if H['modo'] == MODO_PADRAO and e > self.abertos[0]:
                                # o mês fechado entre dois abertos: só cobre o que ele mesmo provisionou (o resto do a
                                # pagar é a provisão de um mês aberto, que um honorarios.csv já importado pôs lá)
                                ini = e
                                while tf.mes_antes(ini) not in self.abertos_set:
                                    ini = tf.mes_antes(ini)
                                pools[e] = min(pools[e], sum((reais(r['soma']) for r in d.dia if r['credito'] == apagar
                                                              and r['origem'] != 2 and ini <= r['mes'] <= e), Decimal(0)))
                        cobre = (lambda e=e, pr=v - ac: pools[e] + CENTAVO >= pr)
                    st = lancar(data, apagar, cx, v, f'PAGAMENTO HONORARIOS CONTABEIS REF {ref(c)}'
                                + (f' (PAGO EM {tf.br(x)})' if movido else ''),
                                'os honorários: o pagamento pelo Conta Azul, no dia e no valor pagos, pelo caixa'
                                + (' (pago num mês fechado: no último dia do primeiro mês aberto depois dele)' if movido
                                   else '')
                                + (' — o honorário de um mês fechado, coberto pelo a pagar do fim dele'
                                   if c not in self.abertos_set else ''),
                                'pagamentos', c, ac, extra_conf=(MARCA_INCOMPLETO if q['incompleto'] else '',),
                                real=x if movido else None, cobre=cobre)
                    if st == 'sem saldo':
                        H['sem_saldo'].append((x, c, v))
                    elif c not in self.abertos_set:
                        pools[e] -= v - ac
        elif desp:
            # 1.2.8 (e a despesa paga direto no passado): a despesa contra o caixa, no dia de cada pagamento feito num
            # mês aberto (o pago num mês fechado é despesa do passado)
            for m in self.abertos:
                if m not in hon_mes and m not in self.sem_nada_set and m not in perdida_comp:
                    H['sem_mensal'].append(m)
            for q in sorted(mensal, key=lambda q: (q['comp'], str(q['venc'] or ''))):
                if q['estorno']:
                    if pesa(q):
                        H['incompletos'].append((q['comp'], q['pago'], q['soma_pgs'], 'não entrou'))
                    continue
                if q['incompleto'] and pesa(q):
                    H['incompletos'].append((q['comp'], q['pago'], q['soma_pgs'], 'entrou o que foi lido'))
                for x, v, ac in partes(q)[0]:
                    data, movido = efetiva(x)
                    if data is None:
                        H['depois'] += x > fim_ate
                        continue
                    if movido:
                        H['fechado_direto'] += 1
                        continue
                    if mes_de(data) in self.sem_nada_set:
                        H['pulados'].append(mes_de(data))
                        self.pulados['o pagamento dos honorários'] += 1
                        continue
                    lancar(data, desp, cx, v, f'HONORARIOS CONTABEIS REF {ref(q["comp"])}',
                           'os honorários: a despesa pelo Conta Azul, sem provisão, no dia e no valor pagos, pelo caixa ('
                           + ('como o passado' if modo == 'direto' else 'sem o passado') + ')', 'sem provisão',
                           q['comp'], ac, extra_conf=(MARCA_DUAS if q['comp'] in H['duas'] else '',
                                                      MARCA_INCOMPLETO if q['incompleto'] else ''))
        # 1.2.4: o que ficou em aberto no Conta Azul, e o pago depois do período
        for m in self.abertos:
            qs = por_comp.get(m) or []
            if not qs or m in bloqueadas:
                continue
            if any(q['situacao'] in ('parcial', 'aberto', 'atrasado') for q in qs):
                H['em_aberto'].append(m)
            elif any(x > fim_ate for q in qs for x, _, _ in q['pgs']):
                H['pago_depois'].append(m)

        # 1.2.6: o adicional e os extras, na despesa contra o caixa no dia do pagamento; provisionados, se o passado os
        # provisionava (a provisão do mês da competência da parcela, ou do pagamento dela, na referência, = a mensalidade
        # do mês + a parcela, até R$ 1,00)
        if desp:
            for tipo in ('adicional', 'extra'):
                qs = [q for q in ps if q['tipo'] == tipo and q['situacao'] != 'perdido']
                provisiona = False
                if prov_par:
                    for q in qs:
                        for m in {q['comp']} | {mes_de(x) for x, _, _ in q['pgs']}:
                            if not m or m < ESPELHO_DESDE or m not in self.refs or m not in hon_mes:
                                continue
                            dom = sum(r['soma'] for r in d.dia if r['mes'] == m and r['debito'] == prov_par[0]
                                      and r['credito'] == prov_par[1] and r['origem'] != 2)
                            if dom and abs(reais(dom) - hon_mes[m] - vh(q)) <= UM_REAL:
                                provisiona = True
                if provisiona:
                    H['provisionava'].append(tipo)
                for q in qs:
                    if q['estorno']:
                        if pesa(q):
                            H['incompletos'].append((q['comp'], q['pago'], q['soma_pgs'], f'{tipo}: não entrou'))
                        continue
                    for x, v, ac in partes(q)[0]:
                        data, movido = efetiva(x)
                        if data is None or movido:
                            H['depois'] += bool(data is None and x > fim_ate)
                            continue
                        if mes_de(data) in self.sem_nada_set:
                            H['pulados'].append(mes_de(data))
                            self.pulados['o adicional e os extras dos honorários'] += 1
                            continue
                        hist = (f'HONORARIO ADICIONAL ANUAL {(q["comp"] or mes_de(x))[:4]}' if tipo == 'adicional'
                                else 'SERVICOS CONTABEIS EXTRAS')
                        chave = 'adicionais' if tipo == 'adicional' else 'extras'
                        marca = (MARCA_INCOMPLETO if q['incompleto'] else '',)
                        if provisiona:
                            dp = data
                            if q['comp'] in self.abertos_set and q['comp'] not in self.sem_nada_set:
                                dp = min(data, tf.data_no_mes(q['comp'], prov_dia))
                            lancar(dp, desp, apagar, v - ac, hist, f'os honorários: o {tipo} pelo Conta Azul, '
                                   'provisionado como no passado', 'provisões do adicional e dos extras',
                                   q['comp'] if q['comp'] in self.abertos_set else mes_de(dp), extra_conf=marca)
                            lancar(data, apagar, cx, v, 'PAGAMENTO ' + hist, f'os honorários: o pagamento do {tipo} '
                                   'pelo Conta Azul, no dia e no valor pagos, pelo caixa', chave, mes_de(data), ac,
                                   extra_conf=marca)
                        else:
                            lancar(data, desp, cx, v, hist, f'os honorários: o {tipo} pelo Conta Azul, na despesa de '
                                   'honorários contra o caixa, no dia do pagamento, sem provisão', chave, mes_de(data), ac,
                                   extra_conf=marca)
        # 1.2.5 e 1.2.7: o que não entra (a parcela perdida; a renegociação, o repasse e o resto) — só no relatório, e o
        # perdido pede decisão. O serviço pessoal do sócio pago (a fila de 08/12 do sócio) vai pro socio.csv, como despesa
        # diversa, do jeito do extra sem provisão: o gerar_socio, depois de todos os outros geradores
        socio_pg = []
        for q in ps:
            no_aberto = [(x, v) for x, v, _ in q['pgs'] if mes_de(x) in self.abertos_set and x <= fim_ate]
            venc_aberto = q['venc'] and mes_de(q['venc']) in self.abertos_set
            if q['situacao'] == 'perdido' and q['tipo'] in ('mensal', 'adicional', 'extra'):
                if (q['comp'] in self.abertos_set) or venc_aberto:
                    H['perdidas'].append((q['tipo'], q['comp'] or mes_de(q['venc']), q['total'], q['pago'],
                                          [(x, v) for x, v, _ in q['pgs']]))
                continue
            if q['tipo'] == 'pessoal' and q['situacao'] != 'perdido':
                if q['estorno']:   # como no extra: os pagamentos da parcela com a baixa estornada não entram
                    if pesa(q):
                        H['incompletos'].append((q['comp'], q['pago'], q['soma_pgs'], 'pessoal: não entrou'))
                else:
                    socio_pg += [(x, v, ac, q['incompleto'], '') for x, v, ac in partes(q)[0]]
                if not no_aberto and venc_aberto and q['situacao'] != 'pago':
                    H['nao_lancado'].append((q['tipo'], q['venc'], q['total'] - q['pago'], 'em aberto'))
                continue
            if q['tipo'] in ('renegociacao', 'pessoal', 'repasse', 'outro'):
                # o pessoal só chega aqui perdido: nunca entra (a fila de 08/12 do sócio), e o pago pede decisão
                st_pg = 'pago, de parcela perdida no Conta Azul (pede decisão)' if q['tipo'] == 'pessoal' else 'pago'
                for x, v in no_aberto:
                    H['nao_lancado'].append((q['tipo'], x, v, st_pg))
                if not no_aberto and venc_aberto and q['situacao'] != 'pago':
                    H['nao_lancado'].append((q['tipo'], q['venc'], q['total'] - q['pago'], 'em aberto'))
        perdida_pessoal = sum(1 for t, x, v, st in H['nao_lancado'] if t == 'pessoal' and st.startswith('pago'))
        if perdida_pessoal:
            self.decisao.append(f'o serviço pessoal do sócio: {perdida_pessoal} pagamento(s) nos meses abertos de parcela '
                                'que o escritório deu como perdida no Conta Azul — não entrou (a parcela perdida nunca '
                                'entra); se foi a empresa que pagou, quem cuida da contabilidade decide (o dia e o valor '
                                'estão na seção dos honorários)')
        if H['perdidas']:
            em_parte = sum(1 for p in H['perdidas'] if p[3] > CENTAVO)
            self.decisao.append(f'os honorários: {len(H["perdidas"])} parcela(s) que o escritório deu como perdida(s) no '
                                'Conta Azul, nos meses abertos (' + ', '.join(sorted({ref(p[1]) for p in H['perdidas']}))
                                + '): nada delas entrou' + (f' ({em_parte} com pagamento em parte)' if em_parte else '')
                                + ' — se a empresa ainda deve, a provisão entra; o valor e os pagamentos estão na seção '
                                'dos honorários')
        teste = (TESTE / 'empresa.txt').read_text(encoding='utf-8').strip() if (TESTE / 'empresa.txt').exists() else ''
        if str(getattr(self, 'codigo', '')) == teste and (TESTE / 'arquivo-final.csv').exists():
            # a empresa do teste: o serviço extra que o teste marcou "conferir" (no Conta Azul, no nome de outra pessoa)
            # é um serviço pessoal do sócio, conferido pelo Claude em 07/12 — não é da empresa (a fila de 08/12, item
            # 2.1): vai junto com o serviço pessoal do sócio, no socio.csv (o dia e o valor de lá)
            with open(TESTE / 'arquivo-final.csv', encoding='utf-8-sig', newline='') as f:
                for r in csv.DictReader(f, delimiter=';'):
                    if r['historico'].startswith('SERVICOS CONTABEIS EXTRAS') and r['conferir']:
                        x = dt.datetime.strptime(r['data'], '%d/%m/%Y').date()
                        socio_pg.append((x, reais(r['valor'].replace('.', '').replace(',', '.')), Decimal(0), False,
                                         ''))
        self._socio = {'pagamentos': sorted(socio_pg, key=lambda t: t[0]), 'lancar': lancar, 'efetiva': efetiva,
                       'fim_ate': fim_ate}
        if H['noutro_igual']:
            self.decisao.append(f'os honorários: {H["noutro_igual"]} linha(s) do honorarios.csv com o valor que o Domínio já '
                                'tem em honorários noutro par de contas ('
                                + '; '.join(d.nome_conta(c) for c in sorted({c for v in noutro_par.values() for _, c in v}))
                                + ') — seriam em dobro: entraram marcadas "conferir"; quem cuida da contabilidade escolhe qual '
                                'fica')
        if H['sem_saldo']:
            self.decisao.append(f'os honorários: {len(H["sem_saldo"])} pagamento(s) nos meses abertos de honorário de mês '
                                'fechado (' + ', '.join(sorted({ref(c) for _, c, _ in H['sem_saldo']})) + ') que o a '
                                'pagar no fim do mês fechado não cobre — não gerado(s)')
        if H['sem_juros']:
            self.decisao.append(f'os honorários: {len(H["sem_juros"])} pagamento(s) com juro ou multa, e o plano sem a conta '
                                'de juros — entrou o principal; o juro e a multa, quem cuida da contabilidade escolhe a '
                                'conta')
        if H['incompletos']:
            self.decisao.append(f'os honorários: {len(H["incompletos"])} parcela(s) cujos pagamentos que o Conta Azul tem '
                                'não somam o pago (o espelho sem todas as baixas, ou uma baixa estornada) — '
                                + ', '.join(sorted({ref(c) for c, *_ in H['incompletos'] if c}))
                                + ': marcadas "conferir"; conferir no Conta Azul')
        if H['sem_mensal'] and H['modo'] in ('provisão', 'direto'):
            self.decisao.append('os honorários: o Conta Azul não tem a mensalidade de ' + ', '.join(ref(m) for m in
                                H['sem_mensal']) + ' — ' + ('a provisão desses meses não entrou' if modo == 'provisão'
                                                            else 'nenhuma despesa desses meses entrou')
                                + '; conferir (o contrato parado, outra pessoa pagando)')
        elif H['sem_mensal']:
            self.avisos.append('os honorários: o Conta Azul não tem a mensalidade de ' + ', '.join(ref(m) for m in
                               H['sem_mensal']) + (' — a provisão desses meses não entrou' if H['modo'] == MODO_PADRAO else
                                                   ''))
        if H['adiantado_depois']:
            self.decisao.append(f'os honorários: {len(H["adiantado_depois"])} pagamento(s) adiantado(s), dentro do período, '
                                f'de honorário de mês depois de {ref(self.ate)} — não entrou (a provisão é de depois do '
                                'período): é um adiantamento ao escritório; o dia e o valor estão na seção dos honorários')
        if H['pulados']:
            self.avisos.append('os honorários: o Conta Azul tem pagamento ou mensalidade nos meses sem nada no Domínio ('
                               + ', '.join(ref(m) for m in sorted(set(H['pulados']))) + '): se a empresa pagou, o mês '
                               'teve movimento — conferir antes de marcar o mês sem movimento no Controle')

    def honorarios_noutro_par(self, desp, apagar):
        """Os honorários que o Domínio já tem, nos meses abertos, fora do par do padrão: a despesa com "honor" contra outra
        conta (ou outra despesa com "honor"), e o pagamento de outro a pagar com "honor". {mês: [(valor, a outra conta)]}. O
        nada em dobro só enxerga o par da linha; aqui o par vem de fora, e a empresa pode usar outro. Só marca: a outra conta
        pode ser o honorário de outro profissional."""
        d, out = self.d, collections.defaultdict(list)
        for r in d.dia:
            deb, cre = r['debito'], r['credito']
            if r['origem'] == 2 or r['mes'] not in self.abertos_set or not d.honorario(deb):
                continue
            if d.de_resultado(deb):
                if (deb, cre) == (desp, apagar) or (deb == desp and not cre):
                    continue
            elif deb == apagar or not d.disponivel(cre):
                continue
            out[r['mes']].append((reais(r['soma']), deb if deb != desp else cre))
        return dict(out)

    def par_do_padrao(self, cand):
        """A despesa e o a pagar do padrão das outras contabilidades (o medir_padrao) no plano desta empresa, pela
        classificação, e o porquê de não dar (a fila de 10/12, 1.3). `cand`: as despesas com "honor" na descrição; havendo, a
        do padrão tem de ser uma delas. Sem o padrão, no grupo 3 e no plano de outra estrutura: (None, ''), e a decisão de
        08/12 fica como estava."""
        d = self.d
        if self.g3 or d.outra_estrutura():
            return None, ''
        if not PADRAO:
            return None, PADRAO_FALTA
        larg = collections.Counter(len(r['classificacao']) for r in d.contas.values() if
                                   chave_da_classificacao(r['classificacao'])).most_common(1)
        larg = larg[0][0] if larg else 8
        nome, achadas = [], []
        for (g, n), titulo in zip(PADRAO['chave'], PADRAO['nomes']):
            cs = [c for c, r in d.contas.items() if chave_da_classificacao(r['classificacao']) == (g, n)]
            achadas.append(cs)
            nome.append(f'{d.contas[cs[0]]["classificacao"] if cs else g + str(n).zfill(larg - 5)} {titulo}')
        de = 'do padrão das outras contabilidades'
        if any(len(cs) > 1 for cs in achadas):
            return None, f'mais de uma conta do plano com a classificação da conta {de}; quem cuida da contabilidade escolhe'
        if achadas[0] and cand and achadas[0][0] not in cand:
            return None, (f'a conta da despesa {de} ({nome[0]}) não é nenhuma delas: neste plano, essa classificação é de '
                          'outra conta, sem "honor" na descrição; quem cuida da contabilidade escolhe')
        faltam = [x for x, cs in zip(nome, achadas) if not cs]
        passivo = [c for c in d.analiticas(marca='tem_honorario') if d.grupo(c)[:1] == '2']
        if achadas[1] and passivo and achadas[1][0] not in passivo:
            return None, (f'a conta do a pagar {de} ({nome[1]}) é de outra conta neste plano, sem "honor" na descrição; no '
                          'passivo, com "honor", o plano tem ' + '; '.join(d.nome_conta(c) for c in passivo)
                          + '; quem cuida da contabilidade escolhe')
        if faltam:
            return None, (f'criar no plano a conta {" e a conta ".join(faltam)} {de}'
                          + (' (no passivo, com "honor" na descrição, o plano tem '
                             + '; '.join(d.nome_conta(c) for c in passivo) + ': conferir se é ela)'
                             if passivo and not achadas[1] else ''))
        return (achadas[0][0], achadas[1][0]), ''

    def gerar_socio(self):
        """O serviço pessoal do sócio pago pela empresa ao escritório (o IRPF, a declaração ou o MEI dele), como despesa
        diversa contra o caixa, no dia e no valor pagos, no socio.csv (a decisão do Samuel, 08/12/2026: a fila de 08/12
        do sócio). Do jeito do extra sem provisão: só o pagamento num mês aberto, o mês sem nada de fora. Roda depois de
        todos os outros geradores, pra não mudar nada do que eles fazem (o arquivo.csv pode já ter sido importado)."""
        S = getattr(self, '_socio', None)
        if not S or not self.cx:
            return
        d, H = self.d, self.hon
        cnt = {'dobro': 0, 'outro_valor': 0, 'sem_juros': [], 'linhas': collections.Counter()}
        H['socio'], H['socio_cnt'] = [], cnt
        cand = [c for c in d.analiticas(marca='tem_diversas') if d.de_resultado(c) and d.lado(c) in ('D', None)]
        usadas = [c for c in cand if d.contas[c].get('usada')]
        conta = cand[0] if len(cand) == 1 else (usadas[0] if len(usadas) == 1 else None)
        de = ('a única despesa com "divers" na descrição' if len(cand) == 1 else
              f'das {len(cand)} despesas com "divers" na descrição, a única com lançamento' if conta
              else 'nenhuma despesa com "divers" na descrição' if not cand
              else f'{len(cand)} despesas com "divers" na descrição, sem a única com lançamento')
        H['socio_outra_estrutura'] = False
        if not conta and cand:
            # a fila de 08/12 do sócio, a 2ª (o "Pode" do Samuel, às 9h45): a do grupo das despesas administrativas,
            # a única dele ou a única dele com lançamento — fora do plano de outra estrutura, em que o grupo é outro
            adm = [c for c in cand if d.grupo(c) == GRUPO_ADMINISTRATIVAS]
            adm_u = [c for c in adm if c in usadas]
            H['socio_outra_estrutura'] = d.outra_estrutura()
            if adm and not H['socio_outra_estrutura']:
                if len(adm) == 1:
                    conta = adm[0]
                    de = (f'das {len(cand)} despesas com "divers" na descrição, a única do grupo das despesas '
                          'administrativas')
                elif len(adm_u) == 1:
                    conta = adm_u[0]
                    de = (f'das {len(cand)} despesas com "divers" na descrição, a única com lançamento no grupo das '
                          'despesas administrativas')
        H['socio_conta'], H['socio_conta_de'] = conta, de
        sem_conta, meses_sn = [], set()
        for x, v, ac, incompleto, origem in S['pagamentos']:
            data, movido = S['efetiva'](x)
            if data is None:
                H['socio'].append((x, v, 'depois do período' if x > S['fim_ate'] else 'mês fechado (do passado)'))
                continue
            if movido:   # pago num mês fechado: a despesa é do passado
                H['socio'].append((x, v, 'mês fechado (do passado)'))
                continue
            if mes_de(data) in self.sem_nada_set:
                H['socio'].append((x, v, 'mês sem nada no Domínio'))
                self.pulados['o serviço pessoal do sócio'] += 1
                meses_sn.add(mes_de(data))
                continue
            if not conta:
                H['socio'].append((x, v, 'sem a conta' if not cand else 'mais de uma conta'))
                sem_conta.append(x)
                continue
            st = S['lancar'](data, conta, self.cx, v, 'SERVICO PESSOAL DO SOCIO PAGO PELA EMPRESA',
                             'o serviço pessoal do sócio pago pela empresa, como despesa diversa (decisão do Samuel, '
                             '08/12/2026)', 'serviço pessoal do sócio', mes_de(data), ac,
                             extra_conf=('conferir: os pagamentos que o Conta Azul tem desta parcela não somam o pago'
                                         if incompleto else '', origem),
                             arq=self.socio, cnt=cnt, hon=False, tipo='socio')
            H['socio'].append((x, v, 'entrou' if st == 'gerado' else 'em dobro'))
        if sem_conta:
            self.decisao.append(
                f'o serviço pessoal do sócio: {len(sem_conta)} pagamento(s) ao escritório (o IRPF, a declaração ou o MEI '
                'do sócio) que a empresa pagou, nos meses abertos, entram como despesa diversa (decisão do Samuel, '
                '08/12/2026), mas o plano '
                + ('não tem conta de resultado devedora com "divers" na descrição' if not cand else
                   f'tem {len(cand)} contas de resultado devedoras com "divers" na descrição ('
                   # a conta na frente (o código dela no plano da empresa): várias caem no mesmo grupo do plano modelo
                   + '; '.join(d.nome_conta(c) + (' — com lançamento' if c in usadas else '')
                               for c in cand) + '), sem a única com lançamento')
                + ' — nada gerado; quem cuida da contabilidade escolhe a conta')
        meses_sn -= set(H.get('pulados') or [])   # o mês que o aviso dos honorários já diz
        if meses_sn:
            self.avisos.append('o serviço pessoal do sócio: o Conta Azul tem pagamento da empresa nos meses sem nada no '
                               'Domínio (' + ', '.join(ref(m) for m in sorted(meses_sn)) + '): a empresa pagou, o mês teve '
                               'movimento — conferir antes de marcar o mês sem movimento no Controle')
        if cnt['sem_juros']:
            self.decisao.append(f'o serviço pessoal do sócio: {len(cnt["sem_juros"])} pagamento(s) com juro ou multa, e o '
                                'plano sem a conta de juros — entrou o principal; o juro e a multa, quem cuida da '
                                'contabilidade escolhe a conta')

    def cliente_ou_lista(self, qual):
        if qual == 'honorarios_nova' and self.usar_ca:
            self.fora.append('os honorários: a empresa é nova no escritório, sem o passado deles, e não foi ligada ao '
                             'Conta Azul (' + ('mais de uma pessoa casa com ela' if (self.ca or {}).get('como') ==
                                               'ambigua' else 'nenhuma pessoa casa com ela') + ') — quem cuida da '
                             'contabilidade diz o valor')
        elif qual == 'honorarios_nova':
            self.fora.append('os honorários: a empresa é nova no escritório e não tem o passado deles — o Claude manda '
                             'os do Conta Azul numa próxima passada')

    # ------------------------------------------------------------------------------------------- vendas e compras
    def gerar_recebimento(self):
        d = self.d
        if not self.cx:
            return
        clientes = {r['debito'] for r in d.dia if r['mes'] in self.abertos_set and r['origem'] in FISCAL
                    and d.grupo(r['debito']) == '11201'}
        self.recebimento = None
        for c in sorted(clientes):
            vend = {m: sum(r['soma'] for r in d.dia if r['mes'] == m and r['debito'] == c and r['origem'] in FISCAL)
                    for m in self.abertos}
            baixa = sum(r['soma'] for r in d.dia if r['mes'] in self.abertos_set and r['credito'] == c
                        and r['origem'] != 2)
            tot = sum(vend.values())
            if tot <= 0.005:
                continue
            if baixa > 0.01 * tot:
                self.recebimento = ('parcial', d.grupo(c), baixa / tot)
                self.avisos.append(f'clientes ({d.grupo(c)}): as vendas dos meses abertos já têm baixa em parte '
                                   f'({frac(baixa, tot)} delas) — o recebimento não foi gerado; confira')
                continue
            self.recebimento = ('gerado', d.grupo(c), 0)
            for m in self.abertos:
                if vend[m] > 0.005:
                    self.final.simples(ultimo(m), self.cx, c, vend[m], f'RECEBIMENTO DE CLIENTES REF {ref(m)}',
                                       'o recebimento das vendas do mês, no último dia (as vendas vão pra clientes e '
                                       'nada baixa)', f'as vendas de {ref(m)} em clientes', 'conferir: recebido no mês?',
                                       tipo='recebimento')

    def gerar_fornecedores(self):
        d = self.d
        arq = self.se_nao['fornecedores']
        if not self.cx:
            return
        forns = {r['credito'] for r in d.dia if r['mes'] in self.abertos_set and r['origem'] in FISCAL
                 and d.grupo(r['credito']) == '21301'}
        self.fornecedores = None
        for f in sorted(forns):
            comp = {m: sum(r['soma'] for r in d.dia if r['mes'] == m and r['credito'] == f and r['origem'] in FISCAL)
                    for m in self.abertos}
            pago = sum(r['soma'] for r in d.dia if r['mes'] in self.abertos_set and r['debito'] == f and r['origem'] != 2)
            tot = sum(comp.values())
            if tot <= 0.005:
                continue
            if pago > 0.01 * tot:
                self.fornecedores = ('parcial', d.grupo(f), pago / tot)
                continue
            self.fornecedores = ('gerado', d.grupo(f), 0)
            for m in self.abertos:
                if comp[m] > 0.005:
                    ne = float((d.notas.get(('entrada', m)) or {}).get('soma') or 0)
                    tot_m = sum(r['soma'] for r in d.dia if r['mes'] == m and r['origem'] in FISCAL
                                and d.grupo(r['credito']) == '21301')
                    conf = ('conferir: as compras lançadas em fornecedores passam do valor das notas de entrada do mês '
                            '(a entrada pode estar integrada em dobro)' if tot_m > ne + 1.0 else '')
                    arq.simples(ultimo(m), f, self.cx, comp[m], f'PAGAMENTO DE FORNECEDORES REF {ref(m)}',
                                'o pagamento dos fornecedores, com um prazo só: no mês da compra',
                                f'as compras de {ref(m)} em fornecedores', conf, tipo='fornecedores')

    # ------------------------------------------------------------------------------------------- a apuração e a folha
    def gerar_apurar(self):
        d = self.d
        arq = self.se_nao['apurar']
        self.apurar_meses = []
        # o DAS
        if self.simples and self.conta_das and not self.das_direto:
            prov = [(r['debito'], r['credito']) for r in d.dia if r['origem'] == 10 and r['credito'] == self.conta_das
                    and r['debito']]
            par = tf.moda(prov)
            dig = next((p for p in self.pares if p.fixo and p.par[1] == self.conta_das and p.tipo == 'imposto_44'
                        and d.de_resultado(p.par[0])), None)
            de = 'o par da apuração do Domínio'
            if not par and dig:
                par, de = dig.par, 'o par em que o contador provisionava o DAS'
            if not par:
                u = self.unica(d.analiticas('41203', usada=True)) or self.unica(d.analiticas('41203'))
                if u:
                    par, de = (u, self.conta_das), 'as deduções dos impostos sobre vendas (o grupo 41203) e o DAS a recolher'
            if not par:
                self.decisao.append('a provisão do DAS (o se-nao-apurar): sem o par no passado e sem uma conta só de '
                                    'impostos sobre vendas no plano (o grupo 41203) — não gerada')
            else:
                contas_ap = {self.conta_das, self.das_prov} - {None}
                ja = {r['mes'] for r in d.dia if (r['origem'] == 10 and r['credito'] in contas_ap) or (
                    dig and r['credito'] == self.conta_das and r['debito'] == dig.par[0])}
                arq.ja = sorted(ja & self.abertos_set)
                em_y = sorted({r['mes'] for r in d.dia if r['origem'] == 10 and r['credito'] == self.das_prov
                               and r['mes'] in self.abertos_set}) if self.das_prov and self.das_prov != self.conta_das else []
                if em_y:
                    self.decisao.append(f'a apuração provisiona o DAS na conta {d.grupo(self.das_prov)} e a guia é paga na '
                                        f'{d.grupo(self.conta_das)} (a do passado), em {len(em_y)} mês(es) aberto(s): '
                                        'acertar a conta da apuração no Domínio ou a do pagamento')
                for m in self.abertos:
                    if m in ja or not self.simples_em(m):
                        continue
                    v = d.valores.get(m, {}).get('imposto_44')
                    fonte = f'o DAS que o Domínio apurou pra {ref(m)} (o imposto 44)'
                    if not v and self.guias:   # a guia de vários meses paga cada mês pela parte dele
                        v = float(sum((g.meses.get(m, Decimal(0)) for g in self.guias if g.tipo == 'das'),
                                      Decimal(0))) or None
                        fonte = f'o principal do DAS de {ref(m)} pelo Integra (sem a apuração no Domínio)'
                    if not v:
                        if d.vendas(m) > 0.005:   # o mês sem venda não tem DAS
                            self.apurar_meses.append(m)
                        continue
                    arq.simples(ultimo(m), par[0], par[1], v, f'PROVISAO DAS REF {ref(m)}', f'a provisão do DAS do '
                                f'mês ({de})', fonte, tipo='apurar')
        # os outros impostos (o Presumido): o par que a apuração lançava, pelo valor do imposto no Domínio
        self.contas_impostos = {}
        if any(not self.simples_em(m) for m in self.abertos):
            mapa = {}
            for r in d.dia:
                if r['origem'] != 10 or not r['credito'] or not r['debito']:
                    continue
                for t, v in d.valores.get(r['mes'], {}).items():
                    if t.startswith('imposto_') and t != 'imposto_44' and v and abs(v - r['soma']) <= 1.0:
                        mapa.setdefault(t, collections.Counter())[(r['debito'], r['credito'])] += 1
            impostos = sorted({t for v in d.valores.values() for t in v if t.startswith('imposto_') and t != 'imposto_44'})
            sem_par = []
            for t in impostos:
                vals = {m: d.valores.get(m, {}).get(t) for m in self.abertos}
                if not any(vals.values()):
                    continue
                if t not in mapa:
                    sem_par.append(t[8:])
                    continue
                deb, cre = mapa[t].most_common(1)[0][0]
                self.contas_impostos[t] = cre
                ja = {r['mes'] for r in d.dia if r['origem'] == 10 and r['credito'] == cre}
                arq.ja = sorted(set(arq.ja) | (ja & self.abertos_set))
                for m in self.abertos:
                    if m in ja or not vals[m] or self.simples_em(m):
                        continue
                    arq.simples(ultimo(m), deb, cre, vals[m], f'PROVISAO IMPOSTO {t[8:]} REF {ref(m)}',
                                'a provisão do imposto do mês (o par da apuração do Domínio)',
                                f'o imposto {t[8:]} que o Domínio apurou pra {ref(m)}', tipo='apurar')
            if sem_par:
                self.decisao.append(f'a provisão de {len(sem_par)} imposto(s) que o Domínio apura (os códigos '
                                    f'{", ".join(sem_par)}): sem o par da apuração no passado — não gerada')
        if self.apurar_meses:
            self.decisao.append(f'a provisão do DAS de {len(self.apurar_meses)} mês(es) com venda ('
                                + ', '.join(ref(m) for m in self.apurar_meses) + '): sem o valor no Domínio (o imposto '
                                '44) nem a guia no Integra — não gerada')

    def gerar_folha(self):
        d = self.d
        arq = self.se_nao['folha']
        if not self.cx:
            return
        # as contas que o passado pagava pelo caixa ou pelo banco (a integração da folha ou o contador), e o valor
        pag = collections.defaultdict(list)
        for r in d.dia:
            if r['mes'] < self.primeiro and r['origem'] in (1, 13) and r['debito'] and d.grupo(r['debito'])[:3] == '215' \
                    and d.grupo(r['debito']) != '21502' and d.disponivel(r['credito']) \
                    and not d.honorario(r['debito']):
                pag[r['debito']].append(r)
        self.folha_contas = {}
        for c, rs in pag.items():
            cont = collections.Counter()
            for r in rs:
                for t in ('liquido_socios', 'liquido_folha', 'liquido_total'):
                    for k in (1, 0):
                        v = d.valores.get(tf.mes_antes(r['mes'], k), {}).get(t)
                        if v and abs(v - r['soma']) <= 1.0:
                            cont[(t, k)] += 1
            if cont:
                (t, k), n = cont.most_common(1)[0]
                if n >= max(1, len({r['mes'] for r in rs}) // 2):
                    self.folha_contas[c] = (t, k, tf.moda([r['dia'].day for r in rs]))
                    continue
            t = 'liquido_socios' if d.marca(c, 'tem_prolabore') else None
            if t:
                self.folha_contas[c] = (t, 1, tf.moda([r['dia'].day for r in rs]))
        for c, (t, k, _dia) in self.folha_contas.items():
            ja = {r['mes'] for r in d.dia if r['debito'] == c and d.disponivel(r['credito'])}
            arq.ja = sorted(set(arq.ja) | (ja & self.abertos_set))
            for m in self.abertos:
                if m in ja:
                    continue
                comp = tf.mes_antes(m, k)
                v = d.valores.get(comp, {}).get(t)
                if not v:
                    continue
                if m in self.sem_nada_set:
                    self.pulados['o pagamento da folha'] += 1
                    continue
                arq.simples(ultimo(m), c, self.cx, v, f'PAGAMENTO {"PRO-LABORE" if t == "liquido_socios" else "FOLHA"} '
                            f'REF {ref(comp)}', 'o pagamento da folha, como o passado tinha',
                            f'{rotulo_fonte(t)} da competência {ref(comp)}', 'conferir: o dia do pagamento',
                            do_mes=comp, tipo='folha')
        if arq.linhas:
            self.dominio.append(('folha', f'{len({l.mes for l in arq.linhas})} mês(es)', 'conferir a integração do '
                                 'pagamento da folha (que parou)', 'o pagamento pela integração, sem o se-nao-folha'))
        # a folha que provisiona nos meses abertos sem o pagamento e sem o passado dele
        prov = {r['credito'] for r in d.dia if r['mes'] in self.abertos_set and r['origem'] == 13 and r['credito']
                and d.grupo(r['credito'])[:3] == '215' and d.grupo(r['credito']) != '21502'
                and not d.marca(r['credito'], 'tem_fgts')}
        sem = [c for c in prov if c not in self.folha_contas
               and not any(r['debito'] == c and d.disponivel(r['credito']) for r in d.dia if r['mes'] in self.abertos_set)]
        if sem:
            self.dominio.append(('folha', 'os meses abertos', 'a folha provisiona e nada paga, e o passado não mostra o '
                                 'pagamento: integrar o pagamento da folha no Domínio', 'o pagamento de cada mês'))

    # ------------------------------------------------------------------------------------------- os pares fixos
    def gerar_pares_fixos(self):
        d = self.d
        if not self.cx:
            return
        impostos = {c for c in (self.conta_das, self.conta_inss, self.conta_fgts, self.conta_parcelamento) if c}
        impostos |= set(self.darf_do_passado.values())
        hon = {p.par for p in (self.p_hon_prov, self.p_hon_pag, self.p_hon_dir) if p}
        folha = set(getattr(self, 'folha_contas', {}))
        rec = {l.credito for l in self.final.linhas if l.tipo == 'recebimento'}
        forn = {l.debito for l in self.se_nao['fornecedores'].linhas}
        self.pares_fora, self.pares_gerados = list(getattr(self, 'pm_fora', [])), []
        for p in self.pares:
            if not p.fixo or p.par in hon:
                continue
            g = p.grupos
            motivo = None
            if set(p.par) & impostos or p.tipo in ('imposto_44', 'inss', 'fgts') or (p.tipo or '').startswith('imposto_'):
                motivo = 'imposto: o pagamento vem pela guia, e a provisão pela apuração'
            elif set(p.par) & folha or (p.tipo or '') in ('liquido_socios', 'liquido_folha', 'liquido_total', 'bruto_socios'):
                motivo = 'folha: o pagamento vai pelo se-nao-folha'
            elif '11501' in g or any(x[:2] == '31' for x in g) or d.marca(p.par[0], 'tem_custo') or '41204' in g:
                motivo = 'estoque ou custo das mercadorias: fica com quem cuida da contabilidade'
            elif '32205' in g or d.marca(p.par[0], 'tem_juros') or d.marca(p.par[0], 'tem_tarifa'):
                motivo = 'juros, multas ou tarifas: o valor não tem fonte'
            elif d.disponivel(p.par[0]) and d.disponivel(p.par[1]):
                motivo = 'transferência entre o caixa e o banco: fica de fora (2026 fecha pelo caixa)'
            elif set(p.par) & (rec | forn):
                motivo = 'clientes ou fornecedores: o recebimento ou o pagamento já sai pelo arquivo do mês'
            elif p.tipo is None:
                motivo = 'o valor não casou com nada do Domínio nem é fixo'
            if motivo:
                self.pares_fora.append((p, motivo))
                continue
            self.pares_gerados.append(p)
            deb, cre = p.par
            if d.disponivel(deb):
                deb = self.cx
            if d.disponivel(cre):
                cre = self.cx
            def ja_lancado(r, m):   # o mesmo par, ou o lado disponível por qualquer disponível (o caixa ou outro banco)
                ok_d = r['debito'] == p.par[0] or (d.disponivel(p.par[0]) and d.disponivel(r['debito']))
                ok_c = r['credito'] == p.par[1] or (d.disponivel(p.par[1]) and d.disponivel(r['credito']))
                return r['mes'] == m and ok_d and ok_c
            for m in self.abertos:
                if any(ja_lancado(r, m) for r in d.dia):
                    continue
                if m in self.sem_nada_set:
                    self.pulados['os pares fixos do passado'] += 1
                    continue
                if p.tipo == 'fixo':
                    v, fonte, do_mes = p.lancs[-1].valor, 'valor fixo do passado', m
                else:
                    do_mes = tf.mes_antes(m, p.desloc)
                    v = d.valores.get(do_mes, {}).get(p.tipo)
                    fonte = f'{rotulo_fonte(p.tipo)} da competência {ref(do_mes)}'
                if not v:
                    continue
                self.final.simples(tf.data_no_mes(m, p.dia_comum), deb, cre, v, f'LANCAMENTO MENSAL REF {ref(do_mes)}',
                                   f'par fixo do passado ({len(p.meses)} de {p.n_meses} meses)', fonte,
                                   'conferir: o par fixo do passado (o valor e se ainda vale)', do_mes=do_mes,
                                   tipo='par_fixo')

    # ------------------------------------------------------------------------------------------- a prova no passado
    def prova(self):
        """O mesmo gerador nos meses do passado, como se estivessem abertos, contra o que o contador lançou: as guias,
        os honorários, o FGTS e os pares fixos."""
        d = self.d
        self.prova_cont = collections.Counter()
        if self.situacao == 'nova' or not self.padrao_com:
            self.prova_taxa = None
            return
        # os pares que o gerador repete: os honorários, os pares fixos que entram no arquivo, o FGTS e, sem o Integra,
        # o DAS e a GPS pelo valor do Domínio
        gera = [p for p in (self.p_hon_prov, self.p_hon_pag, self.p_hon_dir) if p] + list(self.pares_gerados)
        if self.p_fgts:
            gera.append(self.p_fgts)
        if self.guias is None:
            gera += [p for p in (self.p_das, self.p_inss) if p]
        gera = list(dict.fromkeys(gera))
        prova_guias = self.prova_guias
        if self.g3:   # a fila de 10/12, 1.7: a prova só do que o gerador faz (o caminho do caixa)
            havia = bool(gera or prova_guias)
            gera, prova_guias = self.g3_so_pelo_caixa(gera)
            if havia and not gera and not prova_guias:
                self.prova_taxa = None
                self.g3_sem_prova = True
                return
        usados = set()
        hon_pares = [x for x in (self.p_hon_prov, self.p_hon_pag, self.p_hon_dir) if x]
        hon_ca = self.usar_ca and self.hon.get('fonte') == 'Conta Azul'
        for p in gera:
            base = p.lancs[-1].valor
            pelo_dominio = p.tipo not in (None, 'fixo') and p not in (self.p_hon_prov, self.p_hon_pag, self.p_hon_dir)
            for m in self.padrao_com:
                ls = [l for l in p.lancs if l.mes == m]
                v = d.valores.get(tf.mes_antes(m, p.desloc), {}).get(p.tipo) if pelo_dominio else base
                dia_ca = None
                if hon_ca and p in hon_pares and m >= ESPELHO_DESDE:   # a fila de 08/12: o valor do Conta Azul
                    if p is self.p_hon_prov:
                        v = self.hon['prov_mes'].get(m)
                    else:
                        v, dia_ca = self.hon['pago_mes'].get(m, (None, None))
                    v = float(v) if v else None
                if v is None:
                    self.prova_cont['sobram'] += len(ls)
                    usados |= {id(l) for l in ls}
                    continue
                dia_g = dia_ca or tf.data_no_mes(m, p.dia_comum)
                if not ls:
                    self.prova_cont['falta no Domínio'] += 1
                    continue
                certo = [l for l in ls if abs(float(v) - l.valor) <= 1.0]
                if certo:
                    l = next((x for x in certo if x.dia == dia_g), certo[0])
                    self.prova_cont['no dia e no valor' if l.dia == dia_g else 'só no valor'] += 1
                else:
                    l = ls[0]
                    self.prova_cont['valor diferente'] += 1
                usados.add(id(l))
                self.prova_cont['sobram'] += len(ls) - 1
                usados |= {id(x) for x in ls}
        for g, l, k in prova_guias:
            self.prova_cont[k] += 1
            if l is not None:
                usados.add(id(l))
        contas = {c for c in (self.conta_das, self.conta_inss, self.conta_fgts) if c} | set(self.darf_do_passado.values())
        if self.g3:   # a fila de 10/12, 1.7: só os impostos que o gerador paga pelo caixa
            contas = {c for c, k in ((self.conta_das, 'das'), (self.conta_inss, 'inss'), (self.conta_fgts, 'fgts'))
                      if c and self.g3_pelo_caixa(self.g3_chave(k, 'C', {c}), {c}, 'C')} | {
                c for c in self.darf_do_passado.values() if self.g3_pelo_caixa(self.g3_chave('darf', 'C', {c}), {c}, 'C')}
        for l in self.lancs_passado:
            if l.debito in contas and (d.disponivel(l.credito) or l.pm) and id(l) not in usados:
                self.prova_cont['sobram'] += 1
        ok = self.prova_cont['no dia e no valor'] + self.prova_cont['só no valor']
        tot = ok + self.prova_cont['valor diferente'] + self.prova_cont['falta no Domínio'] + self.prova_cont['sobram']
        self.prova_taxa = ok / tot if tot else None

    def g3_so_pelo_caixa(self, gera):
        """O grupo 3 (a fila de 10/12, 1.7): da prova, só os pares e as guias que o gerador faz pelo caixa (os pagamentos
        e os recebimentos que o passado fazia pelo banco vêm com o extrato e não são gerados; a provisão fica). Os
        honorários sem a provisão no passado não são gerados no grupo 3."""
        d = self.d
        hon = [x for x in (self.p_hon_prov, self.p_hon_pag, self.p_hon_dir) if x]
        hon_ca = self.usar_ca and self.hon.get('fonte') == 'Conta Azul'
        hon_prov = getattr(self, 'g3_hon_prov', (self.hon.get('modo') == 'provisão') if hon_ca
                           else bool(self.p_hon_prov or self.p_hon_pag))
        fica = []
        for p in gera:
            if p in hon:
                tipo = 'honorarios'
                if not hon_prov:
                    continue
            elif p is self.p_fgts:
                tipo = 'fgts'
            elif p in (self.p_das, self.p_inss):
                tipo = 'sem_integra'
            else:
                tipo = 'par_fixo'
            if d.disponivel(p.par[1]):
                contas, lado = {p.par[0]}, 'C'
            elif d.disponivel(p.par[0]):
                contas, lado = {p.par[1]}, 'D'
            else:   # a provisão: não passa pelo caixa nem pelo banco
                fica.append(p)
                continue
            if self.g3_pelo_caixa(self.g3_chave(tipo, lado, contas), contas, lado):
                fica.append(p)
        mapa = {'das': 'das', 'previdencia': 'inss', 'darf': 'darf', 'parcela': 'parcela'}
        guias = []
        for g, l, k in self.prova_guias:
            if g.tipo not in mapa:
                continue
            cs = {self.conta_da_guia(g)[0]}
            if self.g3_pelo_caixa(self.g3_chave(mapa[g.tipo], 'C', cs), cs, 'C'):
                guias.append((g, l, k))
        return fica, guias

    # ------------------------------------------------------------------------------------------- a conferência
    def conferencia(self):
        d = self.d
        todos = self.arquivos()
        mov = collections.defaultdict(lambda: collections.defaultdict(Decimal))
        for arq in todos:
            for l in arq.linhas:
                if l.debito:
                    mov[l.data][l.debito] += l.valor
                if l.credito:
                    mov[l.data][l.credito] -= l.valor
        base = self.S
        dia_cx = collections.defaultdict(Decimal)
        if self.cx:
            for r in d.dia:
                if r['mes'] >= self.primeiro and r['origem'] != 2:
                    if r['debito'] == self.cx:
                        dia_cx[r['dia']] += reais(r['soma'])
                    if r['credito'] == self.cx:
                        dia_cx[r['dia']] -= reais(r['soma'])
        cx = reais(base[tf.mes_antes(self.primeiro)].get(self.cx, 0)) if self.cx else Decimal(0)
        acum = collections.defaultdict(Decimal)
        self.saldo_fim, self.cx_menor, self.cx_neg_dias, self.cx_neg_meses = {}, None, 0, []
        d0 = dt.date.fromisoformat(f'{self.primeiro}-01')
        for i in range((ultimo(self.ate) - d0).days + 1):
            x = d0 + dt.timedelta(days=i)
            for c, v in mov.get(x, {}).items():
                acum[c] += v
            if self.cx:
                cx += dia_cx.get(x, Decimal(0)) + mov.get(x, {}).get(self.cx, Decimal(0))
                self.cx_menor = cx if self.cx_menor is None or cx < self.cx_menor else self.cx_menor
                if cx < -CENTAVO:
                    self.cx_neg_dias += 1
            m = mes_de(x)
            if x.day == tf.ultimo_dia(m) and m in self.abertos_set:
                fim = {c: reais(v) for c, v in base[m].items()}
                for c, v in acum.items():
                    fim[c] = fim.get(c, Decimal(0)) + v
                self.saldo_fim[m] = fim
                if self.cx and fim.get(self.cx, Decimal(0)) < -CENTAVO:
                    self.cx_neg_meses.append(m)
        # o que resolve o caixa negativo
        if self.cx_neg_dias and not self.cx_neg_meses and any(l.tipo == 'recebimento' for l in self.final.linhas):
            self.decisao.append(f'o caixa fica negativo em {self.cx_neg_dias} dia(s) só dentro do mês: os pagamentos '
                                'vêm antes do recebimento das vendas, que está no último dia, e o fim de todo mês fecha '
                                'positivo; a linha que resolve é o dia do recebimento (recebido ao longo do mês, ou até '
                                'o dia do primeiro pagamento), a confirmar com o cliente — decisão')
        elif self.cx_neg_dias:
            if any(l.tipo == 'recebimento' for l in self.final.linhas):
                self.decisao.append(f'o caixa fica negativo em {self.cx_neg_dias} dia(s) dos meses abertos mesmo com o '
                                    'recebimento das vendas, e no fim de ' + ', '.join(ref(m) for m in self.cx_neg_meses)
                                    + ': falta uma entrada no caixa (o saldo de abertura, o recebimento de clientes de '
                                    'antes, um aporte) — decisão')
            else:
                tem_cli = any(r['origem'] in FISCAL and d.grupo(r['debito']) == '11201' for r in d.dia
                              if r['mes'] in self.abertos_set)
                self.decisao.append(f'o caixa fica negativo em {self.cx_neg_dias} dia(s) dos meses abertos' +
                                    (': o recebimento das vendas resolveria, e as vendas em clientes já têm baixa em '
                                     'parte — decisão' if tem_cli else ': falta uma entrada no caixa — decisão'))
        # nada em dobro
        dom = collections.Counter((r['debito'], r['credito'], r['dia'], r['valor']) for r in d.lancados)
        self.dobro = {}
        for arq in todos:
            n = sum(1 for l in arq.linhas if dom.get((l.debito or 0, l.credito or 0, l.data, l.valor)))
            dentro = collections.Counter((l.debito, l.credito, l.data, l.valor, l.lote, l.historico) for l in arq.linhas)
            self.dobro[arq.nome] = (n, sum(1 for v in dentro.values() if v > 1))
        entre = collections.Counter((l.debito, l.credito, l.data, l.valor, l.historico) for arq in todos
                                    for l in arq.linhas if l.lote is None)
        self.dobro_entre = sum(1 for v in entre.values() if v > 1)
        # iguais no par, no dia e no valor, mas de guias (ou meses) diferentes: não é dobro, e o relatório diz
        iguais = collections.Counter((l.debito, l.credito, l.data, l.valor) for arq in todos for l in arq.linhas
                                     if l.lote is None)
        self.iguais_diferentes = sum(v for v in iguais.values() if v > 1)

    # ------------------------------------------------------------------------------------------- as marcas (1.5)
    def marcas(self):
        d = self.d
        anos = sorted({m[:4] for m in self.abertos})
        self.m_zeramento = sorted(str(r['ano']) for r in d.zeramento if str(r['ano']) in anos)
        fech = str(d.empresa.get('fechamento_em') or '')[:10]
        self.m_fechamento = fech if fech and fech >= f'{self.primeiro}-01' else None
        balanco = [c for c in d.contas if d.grupo(c)[:1] in '12']
        antes = self.S.get(tf.mes_antes(self.primeiro), {})
        self.m_abertura = self.situacao == 'nova' and not any(abs(antes.get(c, 0)) > 0.005 for c in balanco)
        doc = re.sub(r'\D', '', str(d.empresa.get('documento') or ''))
        self.m_filial = not self.tem_lanc and len(doc) == 14 and doc[8:12] != '0001'
        self.m_sem_lancamento = not self.tem_lanc
        est = [c for c in d.contas if d.grupo(c) == '11501']
        mov_est = any(r['mes'] in self.abertos_set and (r['debito'] in est or r['credito'] in est) for r in d.dia)
        self.m_estoque = (self.vab > 0 and self.cab >= 0.15 * self.vab) or mov_est
        if self.m_estoque:
            self.cliente.append('o estoque contado de 31/12/2025 e o de 31/12/2026 (o custo do ano entra num lançamento '
                                'só)')
        if self.grupo_jeito == 2:
            bancos = [c for c in self.bancos]
            sal = sum(self.S.get(self.ate, {}).get(c, 0) for c in bancos)
            self.cliente.append('o extrato de 31/12 de cada ano aberto (o saldo do banco vira, no fim do ano, uma '
                                'transferência entre o caixa e o banco; o valor vem do extrato)')
            self.banco_hoje = sal
        if self.m_abertura:
            self.cliente.append('o saldo de abertura (o balanço de quando a empresa entrou no escritório)')

    # ------------------------------------------------------------------------------------------- 1.1 e 1.2
    def leitura_e_pontos(self):
        d = self.d
        L = self.leitura_info = {}
        por_origem = collections.defaultdict(collections.Counter)
        for r in d.dia:
            if r['origem'] == 1:
                k = 'o contador, importado' if r.get('origem_reg') == 2 else 'o contador, digitado'
            elif r['origem'] in FISCAL:
                k = 'a escrita fiscal'
            else:
                k = {2: 'o zeramento', 10: 'a apuração', 13: 'a folha', 39: 'o extrato'}.get(r['origem'],
                                                                                         f'a origem {r["origem"]}')
            por_origem[k][r['mes']] += r['linhas']
        L['por_origem'] = por_origem
        # o que o Domínio diz dos meses abertos (os sem nada, antes dos geradores: meses_sem_nada)
        com_contador = []
        for m in self.abertos:
            n = sum(r['linhas'] for r in d.dia if r['mes'] == m and r['origem'] == 1)
            if n:
                com_contador.append((m, n))
        self.com_contador = com_contador
        # os pontos a ajustar
        self.pontos = []
        P = self.ponto
        S = self.S
        fim = self.ate
        v = self.vab or self.vref
        # 1. a conta contra a natureza
        contra = []
        for c in d.contas:
            n = d.lado(c)
            if not n:
                continue
            ms = [m for m in self.leitura if (n == 'D' and S[m].get(c, 0) < -0.005) or (n == 'C' and S[m].get(c, 0) > 0.005)]
            if len(ms) >= 3 and ms[-1] == fim:
                contra.append((c, ms))
        if contra:
            antes = [c for c, ms in contra if ms[0] == self.leitura[0]]
            P(1, 'contas do lado contrário da natureza', True,
              '; '.join(f'{d.grupo(c)} {d.titulo(d.grupo(c))}, em {len(ms)} meses (desde {ref(ms[0])}), '
                        f'{frac(abs(S[fim].get(c, 0)), v)} mês(es) de vendas' for c, ms in contra[:8]),
              'decisão' if antes else 'Domínio',
              'o que vem de antes do passado de referência fica só descrito' if antes else
              'conferir no Domínio o acumulador ou o lançamento que a deixa assim')
        else:
            P(1, 'contas do lado contrário da natureza', False, 'sem achado')
        # 2. o caixa que só sobe
        if self.cx and v:
            seq = [S[m].get(self.cx, 0) for m in self.abertos]
            sobe = sum(1 for a, b in zip(seq, seq[1:]) if b > a + 0.005)
            em_meses = S[fim].get(self.cx, 0) / v
            achou = len(seq) > 2 and sobe >= 0.8 * (len(seq) - 1) and em_meses > 2
            P(2, 'o caixa', achou, f'no fim de {ref(fim)}, {frac(em_meses)} meses de vendas; sobe em {sobe} dos '
              f'{max(0, len(seq) - 1)} meses abertos', 'lançamento' if achou else '',
              'os pagamentos que faltam (os arquivos) e, o que sobrar, a retirada do sócio (o ponto 9)')
        else:
            P(2, 'o caixa', False, 'sem vendas nos meses abertos' if self.cx else 'sem conta de caixa')
        # 3. clientes sem baixa
        rec = getattr(self, 'recebimento', None)
        P(3, 'clientes sem baixa', bool(rec), 'as vendas dos meses abertos vão pra clientes e nada baixa: o recebimento '
          'vai no arquivo' if rec and rec[0] == 'gerado' else (
              'as vendas dos meses abertos vão pra clientes e nada baixa: ' + caminho_g3(rec, 'recebia', 'recebem', 'recebimento')
              + ' (a lista "vem com o extrato")' if rec and rec[0] == 'extrato' else
              ('as vendas dos meses abertos vão pra clientes e nada baixa: o recebimento já está numa linha do extrato '
               'sem lançamento — classifique a linha (a lista "numa linha do extrato sem lançamento")'
               if rec and rec[0] == 'pendente' else
               ('baixa só em parte: o recebimento não foi gerado' if rec else 'sem achado'))),
          'lançamento' if rec and rec[0] == 'gerado' else ('Domínio' if rec and rec[0] in ('extrato', 'pendente') else
                                                           ('decisão' if rec else '')))
        # 4. fornecedores sem pagamento
        fo = getattr(self, 'fornecedores', None)
        P(4, 'fornecedores sem pagamento', bool(fo), 'a compra vai pra fornecedores e nada a paga nos meses abertos: '
          'o pagamento vai no se-nao-fornecedores' if fo and fo[0] == 'gerado' else (
              'a compra vai pra fornecedores e nada a paga nos meses abertos: ' + caminho_g3(fo, 'pagava', 'pagam', 'pagamento')
              + ' (a lista "vem com o extrato")' if fo and fo[0] == 'extrato' else
              ('a compra vai pra fornecedores e nada a paga nos meses abertos: o pagamento já está numa linha do extrato '
               'sem lançamento — classifique a linha (a lista "numa linha do extrato sem lançamento")'
               if fo and fo[0] == 'pendente' else
               ('pagamento só em parte: não gerado' if fo else 'sem achado'))),
          'lançamento' if fo and fo[0] == 'gerado' else ('Domínio' if fo and fo[0] in ('extrato', 'pendente') else
                                                          ('decisão' if fo else '')))
        if fo and fo[0] == 'gerado':
            self.dominio.append(('fornecedores', 'os meses abertos', 'conferir o acumulador das entradas (o pagamento '
                                 'do fornecedor não é integrado)', 'o pagamento pela integração, sem o se-nao'))
        # 5. o estoque e o custo
        est = [c for c in d.contas if d.grupo(c) == '11501']
        custo = [r for r in d.dia if r['origem'] in (1,) and r['credito'] in est and d.de_resultado(r['debito'])]
        meses_custo = sorted({r['mes'] for r in custo})
        sal_est = sum(S[fim].get(c, 0) for c in est)
        por_ano = collections.Counter(m[:4] for m in meses_custo)
        uma_vez = bool(meses_custo) and all(n == 1 for n in por_ano.values())
        mov_est = any(r['mes'] in self.abertos_set and (r['debito'] in est or r['credito'] in est) for r in d.dia)
        achou = mov_est and (uma_vez or not meses_custo or bool(self.cab and sal_est / self.cab > 6))
        P(5, 'o estoque e o custo das mercadorias', achou,
          (f'o custo entra de uma vez ({", ".join(ref(m) for m in meses_custo)}); ' if uma_vez else '') +
          (f'o estoque no fim de {ref(fim)}: {frac(sal_est, self.cab)} meses de compras' if self.cab else
           'sem compras de mercadorias nos meses abertos'),
          'decisão' if achou else '', 'o custo pelo inventário: o estoque contado vem do cliente (31/12)')
        # 6. o imposto: a provisão e o pagamento
        if self.simples and self.conta_das:
            prov_ab = {r['mes'] for r in d.dia if r['origem'] == 10 and r['credito'] in ({self.conta_das, self.das_prov} - {None})}
            sem = [m for m in self.abertos if m not in prov_ab and d.valores.get(m, {}).get('imposto_44')]
            das_med = self.media([d.valores.get(m, {}).get('imposto_44') or 0 for m in self.abertos])
            sal = -S[fim].get(self.conta_das, 0)
            P(6, 'o imposto (o DAS)', bool(sem) or self.das_direto,
              (f'sem a provisão da apuração em {len(sem)} dos {len(self.abertos)} meses abertos; ' if sem else '') +
              (f'o DAS a recolher no fim de {ref(fim)}: {frac(sal, das_med)} DAS' if das_med and not self.das_direto
               else '') + ('o DAS era pago direto na despesa, sem provisão' if self.das_direto else ''),
              'Domínio' if sem else '', 'rodar a apuração dos meses abertos (ou o se-nao-apurar)')
            if self.simples_pelo_integra:
                self.dominio.append(('apurar', 'o Simples', 'rodar a apuração do Simples (o Domínio não apura o DAS '
                                     'desta empresa: conferir se é feita na matriz)', 'o imposto 44 de cada mês'))
        else:
            sem = []
            meses_pres = sorted({l.mes for l in self.se_nao['apurar'].linhas})
            guias_pres = []
            for t, c in sorted(self.contas_impostos.items()):
                med = self.media([d.valores.get(m, {}).get(t) or 0 for m in self.abertos])
                if med:
                    guias_pres.append(f'o imposto {t[8:]} a recolher no fim de {ref(fim)}: {frac(-S[fim].get(c, 0), med)} '
                                      'guias')
            P(6, 'o imposto', bool(meses_pres),
              ((f'sem a provisão da apuração em {len(meses_pres)} dos {len(self.abertos)} meses abertos (os impostos que '
                'o Domínio apura): vai no se-nao-apurar' if meses_pres else
                ('sem DAS (não é do Simples) e sem imposto apurado a provisionar' if not self.simples
                 else 'sem a conta do DAS')) + ('; ' + '; '.join(guias_pres) if guias_pres else '')),
              'Domínio' if meses_pres else '', 'rodar a apuração dos meses abertos (ou o se-nao-apurar)')
        meses_ap = sorted({l.mes for l in self.se_nao['apurar'].linhas} | (
            set(sem) if self.simples and self.conta_das and not self.das_direto else set()))
        if meses_ap:
            self.dominio.append(('apurar', f'{len(meses_ap)} mês(es)', 'rodar a apuração (a provisão dos impostos)',
                                 'a provisão de cada mês no imposto a recolher'))
        # 7. a folha e o pró-labore
        inss_med = self.media([d.valores.get(m, {}).get('inss') or 0 for m in self.abertos])
        sal_inss = -S[fim].get(self.conta_inss, 0) if self.conta_inss else 0
        folha_ger = bool(self.se_nao['folha'].linhas)
        P(7, 'a folha e o pró-labore', folha_ger or (inss_med and sal_inss / inss_med > 3),
          ('o pagamento da folha parou: vai no se-nao-folha; ' if folha_ger else '') +
          (f'o INSS a recolher no fim de {ref(fim)}: {frac(sal_inss, inss_med)} guias' if inss_med else 'sem guia de INSS'),
          'lançamento' if folha_ger else '', 'conferir a integração do pagamento da folha')
        # 8. os honorários
        hp = self.p_hon_prov.par[1] if self.p_hon_prov else None
        P(8, 'os honorários', bool(self.p_hon_prov or self.p_hon_pag or self.p_hon_dir),
          ('provisão e pagamento no passado; ' if hp else '') +
          (f'a pagar no fim de {ref(fim)}: {frac(-S[fim].get(hp, 0), self.p_hon_prov.lancs[-1].valor)} honorário(s)'
           if hp else ('sem honorários no passado' if not self.p_hon_dir else 'pagos direto na despesa')),
          'lançamento' if self.hon_gerado else '',
          'pelo Conta Azul: a provisão e o pagamento no dia e no valor de verdade (a seção "Os honorários pelo Conta '
          'Azul")' if self.usar_ca and self.hon.get('fonte') == 'Conta Azul'
          else 'o valor de verdade vem do Conta Azul (o Claude manda)')
        # 9. a retirada do sócio: o caixa sem explicação depois dos arquivos
        if self.cx and self.saldo_fim.get(fim) is not None and v:
            sobra = float(self.saldo_fim[fim].get(self.cx, 0)) / v
            P(9, 'a retirada do sócio', sobra > 1.0, f'depois dos arquivos, o caixa no fim de {ref(fim)} fica com '
              f'{frac(sobra)} mês(es) de vendas sem explicação', 'decisão' if sobra > 1.0 else '',
              'só descrito: decisão de quem cuida da contabilidade com o sócio')
        else:
            P(9, 'a retirada do sócio', False, 'sem como medir')
        # 10. o que entrou em dobro ou não entrou: o valor das notas contra o lançado pela escrita fiscal
        dobro, falta, dobro_e, falta_e = [], [], [], []
        for m in self.abertos:
            ns = float((d.notas.get(('saida', m)) or {}).get('soma') or 0)
            ls = sum(r['soma'] for r in d.dia if r['mes'] == m and r['origem'] in FISCAL and d.grupo(r['credito'])[:3] == '411')
            if ns > 0.005 and ls > 1.5 * ns:
                dobro.append(m)
            if ns > 0.005 and ls < 0.005:
                falta.append(m)
            # as entradas: o crédito em fornecedores nunca passa do valor das notas de entrada; e a nota sem nada lançado
            ne = float((d.notas.get(('entrada', m)) or {}).get('soma') or 0)
            le = sum(r['soma'] for r in d.dia if r['mes'] == m and r['origem'] in FISCAL and d.grupo(r['credito']) == '21301')
            outras = any(r['mes'] == m and r['origem'] in FISCAL and d.grupo(r['credito'])[:3] != '411'
                         and d.grupo(r['debito']) != '11201' for r in d.dia)
            if le > ne + 1.0:
                dobro_e.append(m)
            if ne > 0.005 and not outras:
                falta_e.append(m)
        self.p10 = (dobro, falta, dobro_e, falta_e)   # o grupo 3 (a fila de 10/12) usa nos meses um por um
        P(10, 'o que entrou em dobro ou não entrou', bool(dobro or falta or dobro_e or falta_e),
          (f'vendas lançadas acima de 1,5 vez as notas em {", ".join(ref(m) for m in dobro)}; ' if dobro else '') +
          (f'notas de saída sem lançamento da escrita fiscal em {", ".join(ref(m) for m in falta)}; ' if falta else '') +
          (f'compras lançadas em fornecedores acima das notas de entrada em {", ".join(ref(m) for m in dobro_e)}; '
           if dobro_e else '') +
          (f'notas de entrada sem lançamento da escrita fiscal em {", ".join(ref(m) for m in falta_e)}' if falta_e else '')
          or 'sem achado', 'Domínio' if dobro or falta or dobro_e or falta_e else '',
          'integrar de novo o mês (ou excluir a integração repetida)')
        for m in falta:
            self.dominio.append(('integrar', ref(m), 'integrar a escrita fiscal do mês', 'as vendas do mês lançadas'))
        for m in falta_e:
            self.dominio.append(('integrar', ref(m), 'integrar as entradas do mês', 'as compras do mês lançadas'))
        for m in dobro_e:
            self.dominio.append(('integrar', ref(m), 'conferir as entradas integradas em dobro', 'as compras do mês uma vez só'))
        # 11. o caixa depois de tudo
        P(11, 'o caixa depois de tudo', bool(self.cx_neg_dias), f'negativo em {self.cx_neg_dias} dia(s)'
          if self.cx_neg_dias else 'não fica negativo em dia nenhum dos meses abertos', 'decisão' if self.cx_neg_dias else '')
        # 12. o que mais os saldos mostram: saldo parado desde antes da referência
        parados = [c for c in d.contas if d.grupo(c)[:1] in '12' and abs(S[fim].get(c, 0)) > 0.005
                   and not any(r['debito'] == c or r['credito'] == c for r in d.dia if r['origem'] != 2)]
        P(12, 'saldos parados desde antes da referência', bool(parados),
          ', '.join(sorted({f'{d.grupo(c)} {d.titulo(d.grupo(c))}' for c in parados})[:10]) or 'sem achado', '')

    def ponto(self, n, titulo, achado, texto, tipo='', acerto=''):
        self.pontos.append({'n': n, 'titulo': titulo, 'achado': bool(achado), 'texto': texto, 'tipo': tipo,
                            'acerto': acerto})

    # ------------------------------------------------------------------------------------------- tudo
    def rodar(self):
        self.preparar()
        self.contas_chave()
        self.contas_dos_impostos()
        self.honorarios()
        self.ler_guias()
        # o Simples também pela guia do DAS no Integra (a empresa do Simples que não apura no Domínio, ou que apura na
        # matriz): só quem é do Simples paga DAS; a guia dos últimos meses, pra não marcar quem já saiu dele
        self.regime_por_mes()
        self.guias_e_prova()
        self.meses_sem_nada()
        if self.g3:   # a fila de 10/12: o extrato, conta por conta e mês a mês
            self.g3_extrato()
        if self.tem_lanc:
            self.gerar_guias()
            self.gerar_sem_integra()
            self.gerar_fgts()
            if self.usar_ca:
                self.gerar_honorarios_conta_azul()
            else:
                self.gerar_honorarios()
            self.gerar_recebimento()
            self.gerar_apurar()
            self.gerar_folha()
            self.gerar_fornecedores()
            self.gerar_pares_fixos()
            self.gerar_socio()   # a fila de 08/12 do sócio: por último, pra não mudar o que os outros fazem
            if self.g3:   # a fila de 10/12: o que o passado pagava ou recebia pelo banco vem com o extrato
                self.g3_caminhos()
                self.g3_hon_sem_conta()
        if self.pulados:
            self.fora.append('nos meses sem nada no Domínio (' + ', '.join(ref(m) for m in self.sem_nada) + '), que '
                             'ficam sem arquivo, não entrou: ' + '; '.join(f'{k} ({v})' for k, v in self.pulados.items())
                             + (' — no grupo 3, quando o extrato chegar, rode o script de novo' if self.g3 else
                                ' — se a Adaini não marcar o mês sem movimento, rode o script de novo depois'))
        for arq in self.arquivos():
            if arq.sem_lado:
                self.decisao.append(f'{arq.sem_lado} lançamento(s) do {arq.nome} sem o débito ou sem o crédito — não '
                                    'gerado(s)')
            arq.ordenar()
        self.prova()
        self.conferencia()
        self.marcas()
        self.leitura_e_pontos()
        if self.g3:   # a fila de 10/12: os pontos 13 a 16, os meses abertos um por um e os extratos que faltam
            self.g3_pontos()
            self.g3_classificar()
            self.g3_cliente()
        datas = [l for arq in self.arquivos() for l in arq.linhas]
        assert all(l.mes in self.abertos_set for l in datas), 'lançamento em mês fechado'
        if self.guias_fora:
            self.fora.append('guias pagas nos meses abertos que não entraram: ' + '; '.join(
                f'{k}: {v}' for k, v in self.guias_fora.items()))
        if self.guias is None and len(self.documento) == 14:
            self.avisos.append('sem o arquivo das guias pagas do Integra (a empresa não deu a procuração desse '
                               'serviço, ou a ponte ainda não a consultou): o DAS e a GPS pelo valor do Domínio')
        self.resumo = self.montar_resumo()
        return self

    # ------------------------------------------------------------------------------------------- o grupo 3 (10/12)
    # O banco entra pelo extrato importado: o que o passado pagava ou recebia pelo banco vem com o extrato e não é gerado
    # (a regra de 18/11: cada coisa por um caminho só). Nada disto roda nos grupos 1 e 2.

    def g3_extrato(self):
        """O extrato, conta por conta e mês a mês (a fila de 10/12, 1.1): as contas de banco (as analíticas do 11102) com
        movimento no período lido (o passado de referência e os meses abertos); como cada uma é lançada em cada mês —
        pelo extrato (a origem 39), pelo importador de layout (a origem 1 do Imp. Layout), digitada (a origem 1 do
        sistema) ou pela integração —; até quando o extrato chegou (o Domínio não guarda o período nem o saldo final da
        importação, pelo catálogo: o último dia com linha, de todo o tempo); e o mês coberto em cada conta: o extrato vai
        até o último dia do mês (ou a conta tem linha depois dele, ou a importação daquela competência chega ao último
        dia útil do mês), nenhuma linha do mês está sem lançamento, e o mês não é um mês sem linha nenhuma do extrato: no
        meio dele, sem a importação daquela competência (mesmo com lançamento por outro caminho); ou antes da primeira
        linha, sem lançamento da conta e sem a importação. Na conta sem extrato no período, o mês está coberto quando ela
        tem lançamento até o fim dele."""
        d = self.d
        bancos = {c for c in d.contas if d.grupo(c) == '11102'}
        mov = collections.defaultdict(lambda: collections.defaultdict(collections.Counter))
        ult_lanc = {}
        for r in d.dia:
            if r['origem'] == 2:
                continue
            for c in {r['debito'], r['credito']} & bancos:
                if r['origem'] == 39:
                    k = 'extrato'
                elif r['origem'] == 1:
                    k = 'layout' if r.get('origem_reg') == 2 else 'digitada'
                else:
                    k = 'integração'
                mov[c][r['mes']][k] += r['linhas']
                ult_lanc[c] = max(ult_lanc.get(c, r['dia']), r['dia'])
        ext = collections.defaultdict(list)
        for x in d.extrato:
            if x['conta']:
                ext[x['conta']].append(x)
        chegou, comps = {}, collections.defaultdict(set)
        util_ok = collections.defaultdict(set)   # a importação da competência com linha até o último dia útil do mês
        for x in d.extrato_cab:
            if x['ultimo_dia']:
                chegou[x['conta']] = max(chegou.get(x['conta'], x['ultimo_dia']), x['ultimo_dia'])
            if x['competencia']:
                comps[x['conta']].add(x['competencia'])
                ano, mes = int(x['competencia'][:4]), int(x['competencia'][5:7])
                if x['linhas'] and x['ultimo_dia'] and x['ultimo_dia'] >= ultimo_util(ano, mes):
                    util_ok[x['conta']].add(x['competencia'])
        for c, xs in ext.items():
            for x in xs:
                chegou[c] = max(chegou.get(c, x['dia']), x['dia'])
        self.g3_contas = {}
        for c in sorted(set(mov) | set(ext)):
            if c not in d.contas:   # a conta do extrato fora do plano da empresa: fica de fora (dito no relatório)
                self.avisos.append('o extrato tem linhas numa conta que não está no plano de contas da empresa')
                continue
            xs = ext.get(c, [])
            linhas = collections.Counter(x['mes'] for x in xs)
            pend = collections.Counter(x['mes'] for x in xs if not x['lancado'])
            conc = collections.Counter(x['mes'] for x in xs if x['conciliado'])
            pend_desde = min((x['dia'] for x in xs if not x['lancado']), default=None)
            tem = bool(xs)
            ate = chegou.get(c) if tem else ult_lanc.get(c)
            # até onde o extrato cobre: o último dia com linha e, na importação da competência que chega ao último dia
            # útil do mês (os dias depois são fim de semana ou feriado), o fim do mês (a revisão de 09/12, o 12)
            cobre = ate
            pelo_util = set()
            if tem:
                for mm in sorted(util_ok.get(c, set())):
                    if cobre is None or cobre < ultimo(mm):
                        cobre = ultimo(mm)
                        pelo_util.add(mm)
            primeira = min((x['dia'] for x in xs), default=None)
            uso, cob, motivo = set(), {}, {}
            for m in self.leitura:
                janela = set(tf.meses(tf.mes_antes(m, 11), m))
                if any(mm in janela for mm in mov[c]) or any(mm in janela for mm in linhas):
                    uso.add(m)
                if tem:
                    buraco = (primeira is not None and primeira < dia(f'{m}-01') and not linhas.get(m)
                              and m not in comps.get(c, set()) and cobre is not None and cobre > ultimo(m))
                    # o mês antes da primeira linha do extrato no período, sem lançamento da conta e sem a importação
                    # daquela competência (a conta que passou a ter o extrato no meio do período: o 13)
                    antes = (primeira is not None and primeira > ultimo(m) and not mov[c].get(m)
                             and m not in comps.get(c, set()))
                    if cobre is None or cobre < ultimo(m):
                        cob[m], motivo[m] = False, 'extrato'
                    elif buraco or antes:
                        cob[m], motivo[m] = False, 'buraco'
                    elif pend.get(m):
                        cob[m], motivo[m] = False, 'pendente'
                    else:
                        cob[m], motivo[m] = True, ''
                else:
                    ok = ate is not None and ate >= ultimo(m)
                    cob[m], motivo[m] = ok, ('' if ok else 'lançamento')
            self.g3_contas[c] = {'tem_extrato': tem, 'chegou': chegou.get(c), 'ult_lanc': ult_lanc.get(c), 'ate': ate,
                                 'cobre': cobre, 'pelo_util': pelo_util,
                                 'caminhos': {m: dict(v) for m, v in mov[c].items()}, 'linhas': linhas, 'pend': pend,
                                 'conc': conc, 'pend_desde': pend_desde, 'uso': uso, 'coberto': cob, 'motivo': motivo,
                                 'competencias': comps.get(c, set())}
        self.g3_cob = {m: all(v['coberto'].get(m, False) for v in self.g3_contas.values() if m in v['uso'])
                       for m in self.leitura}
        # o mês com o extrato de verdade: coberto e com alguma conta de banco em uso (sem conta em uso, o g3_cob é True
        # sem extrato nenhum)
        self.g3_ext_mes = {m: self.g3_cob[m] and any(m in v['uso'] for v in self.g3_contas.values()) for m in self.leitura}

    def _g3_meses_por_caminho(self, contas, lado, meses):
        """Os meses (dentre `meses`) em que as `contas` foram pagas (lado 'C': a conta a débito e o crédito no caixa ou
        num banco) ou recebidas (lado 'D'), pelo caixa e por um banco: (meses pelo caixa, meses pelo banco). Pelos pares
        do dia a dia e, na partida múltipla (o lado vazio), pelas pernas do mesmo lote."""
        d = self.d
        meses = set(meses)
        cx, bc = set(), set()
        disp = lambda c: d.grupo(c) in ('11101', '11102')
        for r in d.dia:
            if r['origem'] == 2 or r['mes'] not in meses or not r['debito'] or not r['credito']:
                continue
            conta, outro = (r['debito'], r['credito']) if lado == 'C' else (r['credito'], r['debito'])
            if conta in contas and disp(outro):
                (cx if d.grupo(outro) == '11101' else bc).add(r['mes'])
        lotes = collections.defaultdict(list)
        for r in d.lancados:
            if r['origem'] != 2 and mes_de(r['dia']) in meses:
                lotes[(r['dia'], r['lote'])].append(r)
        for (x, _), rs in lotes.items():
            if all(r['debito'] and r['credito'] for r in rs):
                continue
            debs = {r['debito'] for r in rs if r['debito']}
            cres = {r['credito'] for r in rs if r['credito']}
            mine, outros = (debs, cres) if lado == 'C' else (cres, debs)
            if mine & set(contas):
                for o in outros:
                    if d.grupo(o) == '11101':
                        cx.add(mes_de(x))
                    elif d.grupo(o) == '11102':
                        bc.add(mes_de(x))
        return cx, bc

    @staticmethod
    def g3_chave(tipo, lado, contas):
        """A chave do caminho: o tipo e as contas dele (a revisão de 09/12, o 4 e o 14: cada coisa — o tipo numa conta —
        tem o caminho dela; os pares fixos, o pró-labore e os salários não se misturam)."""
        base = tipo if lado == 'C' or tipo == 'recebimento' else f'{tipo}_entrada'
        return f'{base}:' + (','.join(sorted(str(c) for c in contas if c)) or '-')

    def g3_caminho_de(self, chave, contas, lado, base_tipo=None):
        """O caminho de um tipo numa conta (a fila de 10/12, 1.3): pelo passado de referência (os mesmos 12 meses de
        07/12), o caixa ou o banco, pelo que mais meses usaram (no empate, o banco: no grupo 3, o caminho de sempre, e não
        gerar é o que muda menos); a conta sem passado segue o passado do tipo (as outras contas dele: o cliente ou o
        fornecedor novo, a fila de 10/12, 1.3, em que "sem passado" é o tipo que nunca apareceu na referência); sem
        passado do tipo, pelos meses abertos que o Domínio já tem; sem isso também, o banco."""
        if chave in self.g3_caminho:
            return self.g3_caminho[chave]
        contas = {c for c in contas if c}
        base = base_tipo or chave.partition(':')[0]
        todas = set(getattr(self, 'g3_todas', {}).get(base, set())) - {None}
        if base in ('recebimento', 'fornecedores'):   # o cliente e o fornecedor novo: as outras contas do mesmo grupo
            grupos = {self.d.grupo(c) for c in contas}
            todas |= {c for c in self.d.contas if self.d.grupo(c) in grupos}
        cx, bc = self._g3_meses_por_caminho(contas, lado, self.refs)
        de = 'o passado'
        if not cx and not bc and todas - contas:
            cx, bc = self._g3_meses_por_caminho(contas | todas, lado, self.refs)
            de = 'o passado do tipo'
        if not cx and not bc:
            cx, bc = self._g3_meses_por_caminho(contas | todas, lado, self.abertos)
            de = 'os meses abertos'
        if not cx and not bc:
            cam, de = 'banco', 'sem passado'
        else:
            cam = 'caixa' if len(cx) > len(bc) else 'banco'
        self.g3_caminho[chave] = {'caminho': cam, 'caixa': len(cx), 'banco': len(bc), 'de': de}
        return self.g3_caminho[chave]

    def _g3_linha_pendente(self, valor, lado, quando, usados):
        """A linha do extrato sem lançamento do mesmo lado (C: a saída; D: a entrada), com o mesmo valor (até R$ 1,00),
        até 5 dias de `quando`, no mês dele ou no seguinte: a mais perto, uma vez só."""
        meses = {mes_de(quando), mes_seguinte(mes_de(quando))}
        cands = []
        for x in self.d.extrato:
            k = (x['conta'], x['importacao'], x['item'])
            if x['lancado'] or k in usados or x['lado'] != lado or x['mes'] not in meses:
                continue
            if abs(x['valor'] - reais(valor)) <= UM_REAL and abs((x['dia'] - quando).days) <= 5:
                cands.append((abs((x['dia'] - quando).days), x['dia'], k, x))
        if not cands:
            return None
        c = min(cands, key=lambda t: (t[0], t[1], t[2]))
        usados.add(c[2])
        return c[3]

    def _g3_noutra_conta(self, g, conta, usados):
        """A guia paga pelo Integra que o Domínio não mostra paga na conta do imposto: uma saída do banco (e, depois, do
        caixa) do mesmo valor (o total ou o principal, até R$ 1,00), até 5 dias do pagamento, noutra conta. (onde, as
        contas que ela debitou, o dia) ou None."""
        d = self.d
        ja = getattr(self, '_usados_dom', set())
        for grupo in ('11102', '11101'):
            cands = []
            for i, r in enumerate(d.lancados):
                if i in usados or i in ja or r['origem'] == 2 or d.grupo(r['credito']) != grupo:
                    continue
                if r['debito'] == conta or abs((r['dia'] - g.pago).days) > 5:
                    continue
                if abs(r['valor'] - g.total) <= UM_REAL or abs(r['valor'] - g.principal) <= UM_REAL:
                    cands.append((abs((r['dia'] - g.pago).days), i, r))
            for _, i, r in sorted(cands, key=lambda t: (t[0], t[1])):
                if r['debito']:
                    pernas = [i]
                else:   # a partida múltipla: as pernas de débito do mesmo lote
                    pernas = [j for j, x in enumerate(d.lancados) if x['dia'] == r['dia'] and x['lote'] == r['lote']
                              and x['debito']]
                if any(j in usados or j in ja for j in pernas):   # a perna de crédito de um pagamento já casado
                    continue
                contas = sorted({d.lancados[j]['debito'] for j in pernas}) if pernas else [r['debito']]
                usados.add(i)
                usados.update(pernas)
                if conta in contas:   # já na conta do imposto, com outra divisão entre o principal e os acréscimos
                    return 'na_conta', contas, r['dia']
                return ('banco' if grupo == '11102' else 'caixa'), contas, r['dia']
        return None

    def g3_caminhos(self):
        """Os arquivos do grupo 3 (a fila de 10/12, 1.3): cada pagamento ou recebimento pelo caixa que o script de 07/12
        gerou passa pelo caminho que o passado usava — pelo caixa, fica (com a regra das linhas do extrato sem lançamento
        e a marca "conferir: o extrato do mês não traz…"); pelo banco, sai e vai pra lista "vem com o extrato". A guia
        paga pelo Integra num mês coberto pelo extrato, que o Domínio não mostra paga na conta do imposto, achada noutra
        conta (de banco ou o caixa), não é gerada (dito); não achada, no caminho do banco pede decisão, e no do caixa é
        gerada pelo caixa, com o "conferir" próprio (o caixa não vem no extrato: o mês coberto não diz nada do pagamento
        pelo caixa). A guia de mês fechado do caminho do banco: a linha do extrato sem lançamento primeiro, depois noutra
        conta (com o extrato até o dia do pagamento), e só então a decisão, com o porquê. Os honorários sem a provisão no
        passado não são gerados (o extrato lança a despesa quando ela é paga). O caminho é decidido pela conta principal
        (a do imposto ou da despesa): a perna dos juros e da multa da partida múltipla não decide. O que não passa pelo
        caixa (a provisão, o se-nao-apurar) fica como em 07/12."""
        d = self.d
        if not self.cx:
            return
        hon_ca = self.usar_ca and self.hon.get('fonte') == 'Conta Azul'
        hon_prov = (self.hon.get('modo') == 'provisão') if hon_ca else bool(self.p_hon_prov or self.p_hon_pag)
        self.g3_hon_prov = hon_prov
        itens = []
        for arq in self.arquivos():
            for g in arq.lotes():
                cred = [l for l in g if l.credito == self.cx]
                deb = [l for l in g if l.debito == self.cx]
                if not cred and not deb:
                    continue
                if cred:
                    lado = 'C'
                    outras = [l.debito for l in g if l.debito and l.debito != self.cx]
                    valor = cred[0].valor
                else:
                    lado = 'D'
                    outras = [l.credito for l in g if l.credito and l.credito != self.cx]
                    valor = deb[0].valor
                tipo = g[0].tipo
                # o caminho é o da conta principal: a perna dos juros e da multa não decide (no grupo 3 o extrato também
                # debita a conta de juros); o honorário ou o sócio só com o acréscimo segue o passado do tipo
                principais = sorted({c for c in outras if c != self.juros})
                if not principais and tipo not in ('honorarios', 'socio'):
                    principais = sorted(set(outras))   # o par fixo em que a conta é os próprios juros
                chave = self.g3_chave(tipo, lado, principais)
                gu = getattr(g[0], 'guia', None)
                # o passado do tipo: o da guia de mês fechado é o do imposto dela, não o de todas as guias fechadas
                base_tipo = chave.partition(':')[0]
                if tipo == 'fechado' and gu is not None:
                    base_tipo = {'das': 'das', 'previdencia': 'inss', 'darf': 'darf', 'parcela': 'parcela'}.get(
                        gu.tipo, base_tipo)
                itens.append({'arq': arq, 'lote': g, 'tipo': tipo, 'chave': chave, 'lado': lado,
                              'conta': outras[0] if outras else None, 'contas': outras, 'principais': principais,
                              'base_tipo': base_tipo, 'valor': valor, 'data': g[0].data, 'guia': gu})
        self.g3_todas = collections.defaultdict(set)   # as contas de cada tipo (o passado do tipo)
        for it in itens:
            self.g3_todas[it['base_tipo']] |= set(it['principais'])
        for it in itens:
            self.g3_caminho_de(it['chave'], set(it['principais']), it['lado'], base_tipo=it['base_tipo'])
        dec_cob, dec_sem_uso, dec_fech = [], [], []   # as decisões das guias, juntas no fim (uma linha de cada)
        usados_ext, usados_lanc, remover = set(), set(), set()
        self._g3_usados_ext = usados_ext
        destino = {}   # o lote tirado: pra onde foi (o sócio, o recebimento e os fornecedores)
        self.g3_cont = collections.Counter()
        conf_txt = {'C': 'conferir: o extrato do mês não traz esse pagamento?',
                    'D': 'conferir: o extrato do mês não traz esse recebimento?'}
        conf_cob = 'conferir: o extrato do mês já está no Domínio e não traz esse pagamento — foi pelo caixa?'
        for it in itens:
            cob_cx = False
            g, tipo, lado, conta = it['guia'], it['tipo'], it['lado'], it['conta']
            cam = self.g3_caminho[it['chave']]['caminho']
            if tipo == 'honorarios' and not hon_prov:
                cam = 'sem provisão'
            quando = g.pago if g is not None else it['data']
            mes_q = mes_de(quando)
            coberto = self.g3_cob.get(mes_q, False)
            nome = ROTULO_TIPO.get(tipo, tipo)
            base = {'mes': it['data'].strftime('%Y-%m'), 'dia': quando, 'tipo': tipo, 'nome': nome,
                    'valor': it['valor'], 'contas': it['contas'], 'lado': lado,
                    'historico': it['lote'][0].historico, 'caminho': cam}
            key = id(it['lote'][0])
            if g is not None and coberto:
                achado = self._g3_noutra_conta(g, conta, usados_lanc)
                if achado:
                    onde, contas_x, dia_x = achado
                    (self.g3_na_conta if onde == 'na_conta' else self.g3_outra).append(
                        dict(base, onde=onde, onde_contas=contas_x, onde_dia=dia_x))
                    self.g3_cont[(tipo, 'na conta do imposto, com outra divisão' if onde == 'na_conta' else 'noutra conta')] += 1
                    remover.add(key)
                    continue
                if cam != 'caixa':
                    em_uso = any(mes_q in v['uso'] for v in self.g3_contas.values())
                    (dec_cob if em_uso else dec_sem_uso).append(
                        f'{nome_guia(g)} de {g.ref}, paga em {tf.br(g.pago)}' + (f' (o extrato de {ref(mes_q)})'
                                                                                  if em_uso else ''))
                    self.g3_cont[(tipo, 'decisão')] += 1
                    remover.add(key)
                    continue
                cob_cx = self.g3_ext_mes.get(mes_q, False)   # o caminho do caixa: gerado, com o "conferir" próprio
            if cam != 'caixa':
                if tipo == 'fechado' and not coberto:
                    # a guia de mês fechado (a revisão do fim, o 12): a linha do extrato sem lançamento, noutra conta
                    # com o extrato até o dia do pagamento, e só então a decisão, com o porquê
                    pend = self._g3_linha_pendente(it['valor'], lado, quando, usados_ext)
                    if pend is not None:
                        aviso = (' — a linha é de mês fechado: classificá-la lança no mês já marcado no Controle'
                                 if pend['mes'] not in self.abertos_set else '')
                        self.g3_lista.append(dict(base, pendente=True, nota=(
                            f'já está numa linha do extrato sem lançamento (a conta {pend["conta"]}, em '
                            f'{tf.br(pend["dia"])}): classifique na conta {conta}' + aviso)))
                        self.g3_cont[(tipo, 'vem com o extrato')] += 1
                        remover.add(key)
                        destino[key] = (tipo, it['data'], it['valor'], 'vem com o extrato', it['chave'])
                        continue
                    em_uso = [v for v in self.g3_contas.values() if mes_q in v['uso']]
                    if any(v['cobre'] and v['cobre'] >= g.pago for v in em_uso):
                        achado = self._g3_noutra_conta(g, conta, usados_lanc)
                        if achado:
                            onde, contas_x, dia_x = achado
                            (self.g3_na_conta if onde == 'na_conta' else self.g3_outra).append(
                                dict(base, onde=onde, onde_contas=contas_x, onde_dia=dia_x))
                            self.g3_cont[(tipo, 'na conta do imposto, com outra divisão' if onde == 'na_conta' else 'noutra conta')] += 1
                            remover.add(key)
                            continue
                    if self.g3_caminho[it['chave']]['de'] == 'sem passado':
                        porque = 'sem passado do imposto (no grupo 3, o banco é o caminho de sempre)'
                    elif mes_q not in self.leitura:
                        porque = 'o mês fora do período lido (antes da referência)'
                    else:
                        mos = {v['motivo'].get(mes_q) for v in em_uso if not v['coberto'].get(mes_q)}
                        porque = ('o extrato está no Domínio com linha(s) sem lançamento, nenhuma com o valor da guia: '
                                  'classificar as linhas, ou dizer como foi pago' if mos == {'pendente'} else
                                  'a conta de banco sem extrato não tem lançamento até o fim do mês'
                                  if mos == {'lançamento'} else
                                  'o extrato daquele mês não chegou ao Domínio: importar o extrato, ou dizer como foi pago')
                    dec_fech.append((porque, f'{nome_guia(g)} de {g.ref}, paga em {tf.br(g.pago)}'))
                    self.g3_cont[(tipo, 'decisão')] += 1
                    remover.add(key)
                    continue
                pend = self._g3_linha_pendente(it['valor'], lado, quando, usados_ext)
                nota = ''
                if pend is not None:
                    nota = (f'já está numa linha do extrato sem lançamento (a conta {pend["conta"]}, em '
                            f'{tf.br(pend["dia"])}): classifique na conta {conta}')
                elif coberto:
                    nota = ('o extrato do mês já está no Domínio e não traz este lançamento nesta conta: procure a linha '
                            'classificada noutra conta')
                self.g3_lista.append(dict(base, nota=nota, pendente=pend is not None))
                self.g3_cont[(tipo, 'vem com o extrato')] += 1
                remover.add(key)
                destino[key] = (tipo, it['data'], it['valor'], 'vem com o extrato', it['chave'])
                continue
            pend = self._g3_linha_pendente(it['valor'], lado, quando, usados_ext)
            if pend is not None:
                self.g3_pendente.append(dict(base, linha_conta=pend['conta'], linha_dia=pend['dia']))
                self.g3_cont[(tipo, 'numa linha do extrato sem lançamento')] += 1
                remover.add(key)
                destino[key] = (tipo, it['data'], it['valor'], 'numa linha do extrato sem lançamento', it['chave'])
                continue
            for l in it['lote']:
                l.conferir = (l.conferir + '; ' if l.conferir else '') + (conf_cob if cob_cx else conf_txt[lado])
            self.g3_cont[(tipo, 'gerado pelo caixa (o extrato do mês sem o pagamento)' if cob_cx
                          else 'gerado pelo caixa')] += 1
        if dec_cob:
            self.decisao.append(f'{len(dec_cob)} guia(s) paga(s) pelo Integra num mês em que o extrato já está no Domínio '
                                'e não traz o pagamento, nem noutra conta de banco, nem no caixa (pago de outra conta? '
                                'pelo sócio?) — não gerada(s): ' + '; '.join(dec_cob))
        if dec_sem_uso:
            self.decisao.append(f'{len(dec_sem_uso)} guia(s) paga(s) pelo Integra num mês sem conta de banco em uso, que '
                                'não está(ão) no caixa nem noutra conta (pago de outra conta? pelo sócio?) — não '
                                'gerada(s): ' + '; '.join(dec_sem_uso))
        for porque in dict.fromkeys(x for x, _ in dec_fech):
            gs = [y for x, y in dec_fech if x == porque]
            self.decisao.append(f'{len(gs)} guia(s) paga(s) em mês fechado que falta(m) no Domínio, do caminho do banco '
                                f'({porque}) — não gerada(s): ' + '; '.join(gs))
        for arq in self.arquivos():
            arq.linhas = [l for gr in arq.lotes() if id(gr[0]) not in remover for l in gr]
        # o que dependia das linhas que saíram
        if not self.se_nao['folha'].linhas:
            self.dominio = [a for a in self.dominio if not (a[0] == 'folha' and a[2].startswith('conferir a integração'))]
        self.hon_gerado = any(l.tipo == 'honorarios' for a in self.arquivos() for l in a.linhas)
        # o serviço do sócio que saiu: a situação diz pra onde foi (no lugar do "entrou")
        H = self.hon
        for tp, x, v, onde, _ in destino.values():
            if tp != 'socio' or not H.get('socio'):
                continue
            for i, (xs, vs, st) in enumerate(H['socio']):
                if st == 'entrou' and xs == x and abs(Decimal(str(vs)) - Decimal(str(v))) <= Decimal('0.005'):
                    H['socio'][i] = (xs, vs, onde)
                    break
        self.socio_g3 = sum(1 for x in destino.values() if x[0] == 'socio')

        def estado(tp, antes, sobrou):
            if not antes or antes[0] != 'gerado' or sobrou:
                return antes
            foram = [x for x in destino.values() if x[0] == tp]
            if foram and all(x[3] == 'numa linha do extrato sem lançamento' for x in foram):
                return ('pendente', antes[1], 0)
            de = next((self.g3_caminho.get(x[4], {}).get('de') for x in foram), None)
            return ('extrato', antes[1], 0, de)
        self.recebimento = estado('recebimento', self.recebimento,
                                  any(l.tipo == 'recebimento' for l in self.final.linhas))
        self.fornecedores = estado('fornecedores', self.fornecedores, bool(self.se_nao['fornecedores'].linhas))

    def g3_hon_sem_conta(self):
        """Os honorários sem o passado e sem a conta da despesa (a decisão de 08/12, "a conta de despesa da empresa sem
        passado"): nada foi gerado, e no grupo 3 os pagamentos do Conta Azul nos meses abertos vão pra lista "vem com o
        extrato", com o dia e o valor, e a conta a decidir (a fila de 10/12, 1.3) — ou, se já estão numa linha do
        extrato sem lançamento, pra essa lista."""
        H = self.hon
        if not (self.usar_ca and H.get('fonte') == 'Conta Azul') or not self.cx or H.get('modo') != 'sem passado' \
                or H.get('desp') or self.hon_gerado:
            return
        if any(x['tipo'] == 'honorarios' for x in self.g3_lista + self.g3_pendente):
            return
        usados = getattr(self, '_g3_usados_ext', set())
        fim = ultimo(self.ate)
        hist = {'mensal': lambda c, x: f'HONORARIOS CONTABEIS REF {ref(c)}' if c else 'HONORARIOS CONTABEIS',
                'adicional': lambda c, x: f'HONORARIO ADICIONAL ANUAL {(c or mes_de(x))[:4]}',
                'extra': lambda c, x: 'SERVICOS CONTABEIS EXTRAS'}
        decidir = 'a conta da despesa: a decidir (o que pede decisão: "os honorários: a empresa não tem o passado deles")'
        for x, v, ac, comp, tp, incompleto in getattr(self, '_hon_pgs', []):
            if x > fim or mes_de(x) not in self.abertos_set:
                continue
            if mes_de(x) in self.sem_nada_set:
                self.pulados['o pagamento dos honorários'] += 1
                continue
            valor = reais(v)
            base = {'mes': mes_de(x), 'dia': x, 'tipo': 'honorarios', 'nome': ROTULO_TIPO['honorarios'], 'valor': valor,
                    'contas': [], 'lado': 'C', 'historico': hist.get(tp, hist['extra'])(comp, x),
                    'caminho': 'sem provisão', 'sem_conta': True}
            pend = self._g3_linha_pendente(valor, 'C', x, usados)
            if pend is not None:
                self.g3_pendente.append(dict(base, linha_conta=pend['conta'], linha_dia=pend['dia']))
                self.g3_cont[('honorarios', 'sem a conta: numa linha do extrato sem lançamento')] += 1
                continue
            nota = decidir
            if self.g3_ext_mes.get(mes_de(x)):
                nota += '; o extrato do mês já está no Domínio: a linha já foi classificada — confira em que conta'
            if incompleto:
                nota += '; conferir: os pagamentos que o Conta Azul tem desta parcela não somam o pago'
            self.g3_lista.append(dict(base, pendente=False, nota=nota))
            self.g3_cont[('honorarios', 'sem a conta: vem com o extrato')] += 1

    def g3_pelo_caixa(self, chave, contas, lado):
        """No grupo 3, o gerador só faz o que o passado pagava pelo caixa (a prova, 1.7)."""
        return self.g3_caminho_de(chave, contas, lado)['caminho'] == 'caixa'

    def g3_pontos(self):
        """Os pontos 13 a 16 (a fila de 10/12, 1.4)."""
        d = self.d
        P = self.ponto
        C = self.g3_contas
        # 13. o extrato e outro caminho na mesma conta e no mesmo mês
        meses13, lanc13 = [], 0
        for c, v in C.items():
            for m, cam in v['caminhos'].items():
                if cam.get('extrato') and (cam.get('layout') or cam.get('digitada')):
                    meses13.append((c, m))
                    lanc13 += (cam.get('layout') or 0) + (cam.get('digitada') or 0)
        dobro13 = []
        if meses13:
            alvo = set(meses13)
            por = collections.defaultdict(list)
            for r in d.lancados:
                if r['origem'] not in (1, 39):
                    continue
                for c, ld in ((r['debito'], 'D'), (r['credito'], 'C')):
                    if (c, mes_de(r['dia'])) in alvo:
                        por[(c, r['dia'], ld, r['valor'])].append(r['origem'])
            for k, os_ in por.items():
                n = min(os_.count(39), len(os_) - os_.count(39))
                if n:
                    dobro13.append((k, n))
        self.g3_dobro13 = dobro13
        P(13, 'o extrato e outro caminho na mesma conta e no mesmo mês', bool(meses13),
          (f'em {len(meses13)} conta(s) × mês(es), {lanc13} lançamento(s) pelo importador de layout ou digitados junto com '
           f'o extrato; {sum(n for _, n in dobro13)} se repetem pelos dois caminhos (o mesmo dia, o mesmo valor e o '
           'mesmo lado: provável dobro, a lista na seção do extrato)') if meses13 else 'sem achado',
          'Domínio' if meses13 else '', 'excluir o lançamento repetido (o do extrato ou o outro)')
        # 14. as linhas do extrato sem lançamento
        pend = [(c, m, n) for c, v in C.items() for m, n in sorted(v['pend'].items()) if n]
        desde = min((v['pend_desde'] for v in C.values() if v['pend_desde']), default=None)
        P(14, 'as linhas do extrato sem lançamento', bool(pend),
          (f'{sum(n for *_, n in pend)} linha(s), em {len({c for c, *_ in pend})} conta(s) e '
           f'{len({m for _, m, _ in pend})} mês(es); a mais antiga de {tf.br(desde)}') if pend else 'sem achado',
          'Domínio' if pend else '', 'classificar as linhas no Domínio (a configuração do extrato, ou à mão)')
        # 15. a conta de banco sem extrato
        sem = [(c, v) for c, v in C.items() if not v['tem_extrato']]
        txt = []
        for c, v in sem:
            tot = collections.Counter()
            for cam in v['caminhos'].values():
                tot.update(cam)
            txt.append(f'a conta {c}: lançada por ' + (', '.join(f'{k} ({n})' for k, n in tot.most_common()) or 'nada')
                       + (f', até {tf.br(v["ult_lanc"])}' if v['ult_lanc'] else ''))
        P(15, 'a conta de banco sem extrato', bool(sem), '; '.join(txt) or 'sem achado',
          'decisão' if sem else '', 'importar o extrato também desta conta, ou seguir como ela é lançada hoje')
        # 16. o pagamento classificado fora da conta; o saldo do banco contra o do extrato só se o Domínio guardasse o
        # saldo final da importação, e não guarda (a fila de 10/12, 1.4; a revisão de 09/12, o 6)
        self.g3_saldos = []
        P(16, 'o pagamento classificado fora da conta', bool(self.g3_outra),
          (f'{len(self.g3_outra)} guia(s) paga(s) pelo Integra que o extrato (ou o caixa) pôs noutra conta'
           if self.g3_outra else 'sem achado') + '; o saldo do banco contra o do extrato não se compara: o Domínio não '
          'guarda o saldo final do extrato (só a competência e o saldo inicial de cada importação)',
          'Domínio' if self.g3_outra else '', 'trocar a classificação da linha pra conta do imposto')

    def g3_classificar(self):
        """Os meses abertos, um por um (a fila de 10/12, 1.2): parece pronto, falta o extrato, falta outra coisa ou sem
        nada no Domínio, com o porquê."""
        d = self.d
        C = self.g3_contas
        dobro, falta, dobro_e, falta_e = getattr(self, 'p10', ([], [], [], []))
        transit = [c for c in d.contas if d.marca(c, 'transitoria')]
        gerados = collections.Counter(l.mes for a in self.arquivos() for g in a.lotes() for l in g[:1])
        caixa_dia = collections.defaultdict(Decimal)
        if self.cx:
            for r in d.dia:
                if r['origem'] != 2:
                    if r['debito'] == self.cx:
                        caixa_dia[r['dia']] += reais(r['soma'])
                    if r['credito'] == self.cx:
                        caixa_dia[r['dia']] -= reais(r['soma'])
        self.g3_meses = {}
        for m in self.abertos:
            linhas_ext = sum(v['linhas'].get(m, 0) for v in C.values())
            faltam = [(c, v['cobre'], v['motivo'].get(m)) for c, v in C.items()
                      if m in v['uso'] and not v['coberto'].get(m, False) and v['motivo'].get(m) in ('extrato', 'buraco',
                                                                                                      'lançamento')]
            outras = []
            pend = sum(v['pend'].get(m, 0) for v in C.values())
            if pend:
                outras.append(f'{pend} linha(s) do extrato sem lançamento')
            if m in falta:
                outras.append('a escrita fiscal das saídas não está integrada')
            if m in falta_e:
                outras.append('as entradas não estão integradas')
            if m in dobro or m in dobro_e:
                outras.append('a escrita fiscal pode estar integrada em dobro (conferir)')
            if any(d.valores.get(m, {}).get(t) for t in ('bruto_folha', 'bruto_socios', 'liquido_total')) and not any(
                    r['mes'] == m and r['origem'] == 13 for r in d.dia):
                outras.append('a folha calculada não está integrada')
            vendeu = d.vendas(m) > 0.005
            das_m = d.valores.get(m, {}).get('imposto_44')
            ja_ap = set(getattr(self.se_nao['apurar'], 'ja', None) or [])   # o que o gerar_apurar viu lançado
            if self.simples_em(m):
                if (das_m or vendeu) and m not in ja_ap and not any(
                        r['mes'] == m and r['origem'] == 10 and r['credito'] in ({self.conta_das, self.das_prov} - {None})
                        for r in d.dia):
                    outras.append('a apuração do DAS não está lançada' + (
                        '' if das_m else ' (o Domínio nem apurou o DAS do mês: rodar a apuração do Simples)'))
            elif vendeu or any(t.startswith('imposto_') and t != 'imposto_44' and x
                               for t, x in d.valores.get(m, {}).items()):
                if m not in ja_ap and not any(r['mes'] == m and r['origem'] == 10 for r in d.dia):
                    outras.append('a apuração dos impostos não está lançada (conferir se foi rodada)')
            if self.cx:
                sal = reais(self.S.get(tf.mes_antes(m), {}).get(self.cx, 0))
                neg = 0
                for i in range(tf.ultimo_dia(m)):
                    x = dia(f'{m}-01') + dt.timedelta(days=i)
                    sal += caixa_dia.get(x, Decimal(0))
                    if sal < -CENTAVO:
                        neg += 1
                if neg:
                    outras.append(f'o caixa fica negativo em {neg} dia(s)')
            tr = [c for c in transit if abs(self.S.get(m, {}).get(c, 0)) > 0.005]
            if tr:
                outras.append(f'{len(tr)} conta(s) transitória(s) ou "a classificar" com saldo no fim do mês')
            if gerados.get(m):
                outras.append(f'o script gerou {gerados[m]} lançamento(s) pra este mês (o que falta no Domínio)')
            for nome, xs in (('na lista "vem com o extrato", com o extrato do mês já no Domínio', [
                    x for x in self.g3_lista if x['mes'] == m and not x.get('sem_conta')
                    and self.g3_cob.get(mes_de(x['dia']))]),
                    ('guia(s) que o extrato pôs noutra conta', [x for x in self.g3_outra if mes_de(x['dia']) == m])):
                if xs:
                    outras.append(f'{len(xs)} {nome}')
            if faltam:   # sem o extrato, não dá pra dizer que não houve movimento (a revisão de 09/12, o 8)
                sit = 'falta o extrato'
            elif m in self.sem_nada_set and not linhas_ext:
                sit = 'sem nada no Domínio'
            elif outras:
                sit = 'falta outra coisa'
            else:
                sit = 'parece pronto'
            self.g3_meses[m] = {'situacao': sit, 'faltam': faltam, 'outras': outras}

    def g3_cliente(self):
        """O que pedir ao cliente (a fila de 10/12, 1.5): os extratos de cada conta de banco em uso, do dia seguinte ao
        último importado até o fim do último mês aberto (e os meses sem linha nenhuma do extrato), e a mensagem
        pronta, sem palavra de dentro do escritório e sem valor."""
        fim = ultimo(self.ate)
        # a conta em uso no último mês e a que aparece no "falta o extrato" de algum mês aberto (a que parou: a revisão
        # do fim, o 2)
        no_mes = {c for v in self.g3_meses.values() for c, _, _ in v['faltam']}
        self.g3_faltam = []
        for c, v in self.g3_contas.items():
            if self.ate not in v['uso'] and c not in no_mes:
                continue
            buracos = [m for m in self.abertos if any(cc == c and mo == 'buraco' for cc, _, mo
                                                      in self.g3_meses.get(m, {}).get('faltam', []))]
            de = (v['cobre'] + dt.timedelta(days=1)) if v['cobre'] else dia(f'{self.primeiro}-01')
            if v['cobre'] and v['cobre'] >= fim and not buracos:
                continue
            parada = None
            if self.ate not in v['uso']:
                parada = max((x for x in (v['ult_lanc'], v['chegou']) if x), default=None)
            self.g3_faltam.append({'conta': c, 'de': de if not (v['cobre'] and v['cobre'] >= fim) else None,
                                   'buracos': buracos, 'tem_extrato': v['tem_extrato'], 'parada': parada})
        if not self.g3_faltam:
            return
        datas = [x['de'] for x in self.g3_faltam if x['de']] + [dia(f'{x["buracos"][0]}-01') for x in self.g3_faltam
                                                                 if x['buracos']]
        mais_antiga = min(datas)
        self.g3_msg = (f'Olá! Pra deixarmos a contabilidade de {fim.year} em dia, precisamos dos extratos de todas as '
                       f'contas bancárias da empresa, de {tf.br(mais_antiga)} até {tf.br(fim)}. Em janeiro pedimos os de '
                       'novembro e dezembro, pro fechamento do ano. Obrigado!')
        partes = []
        for x in self.g3_faltam:
            t = f'a conta {x["conta"]}'
            if x['de']:
                t += f', de {tf.br(x["de"])} até {tf.br(fim)}'
            if x['buracos']:
                t += ' (e os meses sem linha nenhuma do extrato: ' + ', '.join(ref(m) for m in x['buracos']) + ')'
            if not x['tem_extrato']:
                t += ' — esta conta não tem extrato importado: é lançada de outro jeito (o ponto 15)'
            if x.get('parada'):
                t += (f' — sem movimento desde {tf.br(x["parada"])}: perguntar ao cliente se a conta foi encerrada (e '
                      f'quando); se não foi, os extratos até {tf.br(fim)}')
            partes.append(t)
        self.cliente.insert(0, 'os extratos das contas de banco: ' + '; '.join(partes) + '; e, em janeiro, os de '
                            'novembro e dezembro, pro fechamento do ano')

    def presumido(self):
        """O Lucro Presumido (ou o Real), pelo que se leu: sem o DAS, e com o IRPJ ou a CSLL no Integra ou outro imposto
        apurado no Domínio. As imunes (sem nada disso) ficam de fora."""
        if self.simples:
            return False
        irpj = any(g.codigo in ('2089', '2372', '0220', '6012', '3373') for g in self.guias or [])
        outros = any(t.startswith('imposto_') and t != 'imposto_44' for v in self.d.valores.values() for t in v)
        return irpj or outros

    def montar_resumo(self):
        arqs = self.arquivos()
        tipos = collections.Counter()
        for a in arqs:
            tipos.update(a.contagem())
        conferir = sum(1 for a in arqs for g in a.lotes() if g[0].conferir)
        r = {
            'grupo': self.grupo_jeito, 'situacao': self.situacao, 'abertos': len(self.abertos),
            'abertos_2025': sum(1 for m in self.abertos if m < '2026-01'), 'em_andamento': len(self.andamento),
            'padrao': len(self.padrao_com), 'simples': self.simples, 'integra': self.guias is not None,
            'presumido': self.presumido(),
            'arquivos': {a.nome: len(a.lotes()) for a in arqs if a.linhas}, 'tipos': dict(tipos), 'conferir': conferir,
            'decisao': len(self.decisao), 'decisao_textos': [re.sub(r'\d', '#', x)[:80] for x in self.decisao],
            'decisao_curtos': [x.split(':')[0][:100] for x in self.decisao],
            'cliente': len(self.cliente), 'dominio': len(self.dominio), 'avisos': len(self.avisos),
            'dominio_textos': [a[2] for a in self.dominio], 'cliente_textos': list(self.cliente),
            'prova': dict(self.prova_cont), 'prova_taxa': self.prova_taxa,
            'pontos': [p['n'] for p in self.pontos if p['achado']],
            'marcas': {'zeramento': bool(self.m_zeramento), 'fechamento': bool(self.m_fechamento),
                       'abertura': self.m_abertura, 'filial': self.m_filial, 'sem_lancamento': self.m_sem_lancamento,
                       'estoque': self.m_estoque},
            'sem_nada': len(self.sem_nada), 'com_contador': len(self.com_contador),
            'caixa_negativo_dias': self.cx_neg_dias, 'dobro': {k: v for k, v in self.dobro.items()},
            'dobro_entre': self.dobro_entre, 'guias_ja': getattr(self, 'guias_ja', 0),
            'guias_passado_ja': getattr(self, 'guias_passado_ja', 0),
            'iguais_diferentes': getattr(self, 'iguais_diferentes', 0),
            'funcionarios': any(v.get('bruto_folha') for v in self.d.valores.values()),
            'honorarios': self.fonte_dos_honorarios(), 'hon': self.resumo_dos_honorarios(),
        }
        if self.g3:
            r['g3'] = self.g3_resumo()
        return r

    def g3_resumo(self):
        """O grupo 3 (a fila de 10/12), só contagens pro DUVIDAS e o índice (as datas, só as que o índice mostra)."""
        M = self.g3_meses
        sit = collections.Counter(v['situacao'] for v in M.values())
        C = self.g3_contas
        desde = min((x['de'] for x in self.g3_faltam if x['de']), default=None)
        pend_desde = min((v['pend_desde'] for v in C.values() if v['pend_desde']), default=None)
        return {
            'meses': {k: sit.get(k, 0) for k in ('parece pronto', 'falta o extrato', 'falta outra coisa',
                                                 'sem nada no Domínio')},
            'prontos': [m for m in self.abertos if M.get(m, {}).get('situacao') == 'parece pronto'],
            'outras': dict(collections.Counter(re.sub(r'\d+', '#', o) for v in M.values() for o in v['outras'])),
            'contas': len(C), 'contas_extrato': sum(1 for v in C.values() if v['tem_extrato']),
            'contas_sem_extrato': sum(1 for v in C.values() if not v['tem_extrato']),
            'extratos_faltam': len(self.g3_faltam),
            'extratos_parados': sum(1 for x in self.g3_faltam if x.get('parada')),
            'extratos_desde': desde.isoformat() if desde else None,
            'faltam_desde_meses': sorted(mes_de(x['de']) for x in self.g3_faltam if x['de']),
            'buracos': sum(len(x['buracos']) for x in self.g3_faltam),
            'pendentes': sum(sum(v['pend'].values()) for v in C.values()),
            'pendentes_contas': sum(1 for v in C.values() if sum(v['pend'].values())),
            'pendentes_desde': pend_desde.isoformat() if pend_desde else None,
            'caminhos': dict(collections.Counter(f"{k.partition(':')[0]} · {v['caminho']} ({v['de']})"
                                                 for k, v in self.g3_caminho.items())),
            'resultado': {f'{t} · {o}': n for (t, o), n in sorted(self.g3_cont.items())},
            'lista': dict(collections.Counter(x['tipo'] for x in self.g3_lista)),
            'lista_pendente': sum(1 for x in self.g3_lista if x['pendente']),
            'lista_coberto': sum(1 for x in self.g3_lista if not x.get('sem_conta') and self.g3_cob.get(mes_de(x['dia']))),
            'lista_sem_conta': sum(1 for x in self.g3_lista + self.g3_pendente if x.get('sem_conta')),
            'pendente': dict(collections.Counter(x['tipo'] for x in self.g3_pendente)),
            'outra': dict(collections.Counter(x['tipo'] for x in self.g3_outra)),
            'outra_onde': dict(collections.Counter(x['onde'] for x in self.g3_outra)),
            'na_conta': len(self.g3_na_conta),
            'meses13': sum(1 for c, v in C.items() for m, cam in v['caminhos'].items()
                           if cam.get('extrato') and (cam.get('layout') or cam.get('digitada'))),
            'dobro13': sum(n for _, n in self.g3_dobro13),
            'pelo_util': sum(len(v['pelo_util']) for v in C.values()),
            'socio_lista': getattr(self, 'socio_g3', 0),
            'sem_prova': bool(getattr(self, 'g3_sem_prova', False)), 'hon_prov': getattr(self, 'g3_hon_prov', None),
            'mensagem': bool(self.g3_msg),
        }

    def fonte_dos_honorarios(self):
        """A coluna do índice: "Conta Azul", "padrão" ou "sem honorários" (no grupo 3, "vem com o extrato" quando os
        pagamentos foram todos pra lista)."""
        if self.g3 and not self.hon_gerado and any(x['tipo'] == 'honorarios' for x in self.g3_lista + self.g3_pendente):
            return 'vem com o extrato'
        if self.usar_ca and self.hon.get('fonte') == 'Conta Azul':
            return 'Conta Azul' if self.hon_gerado or self.hon.get('dobro') else 'sem honorários'
        return 'padrão' if self.hon_gerado else 'sem honorários'

    def resumo_dos_honorarios(self):
        """Só contagens (pro DUVIDAS de todas juntas): nada de valor nem de dia."""
        H = self.hon
        if not self.usar_ca:
            return None
        lotes = [g for a in (self.final, self.hon_pad) for g in a.lotes() if g[0].tipo == 'honorarios']
        return {'padrao': ('entrou' if H.get('modo') == MODO_PADRAO else
                           None if not (H.get('fonte') == 'Conta Azul' and self.cx and not H.get('desp')) else
                           'o plano de outra estrutura' if self.d.outra_estrutura() else
                           re.split(r' \d', H.get('sem_padrao') or 'sem o padrão')[0]),
                'como': H.get('como') or (self.ca or {}).get('como'), 'modo': H.get('modo'),
                'fonte': H.get('fonte') or 'sem lançamento no período', 'comp': H.get('comp', 0),
                'so_dominio': H.get('so_dominio', 0), 'recuadas': H.get('recuadas', 0),
                'incompletos': len(H.get('incompletos') or []), 'fechado_direto': H.get('fechado_direto', 0),
                'desp_direta': len(H.get('desp_direta') or []),
                'bate': H.get('bate', 0), 'linhas': dict(H.get('linhas') or {}), 'lotes': len(lotes),
                'conferir': sum(1 for g in lotes if g[0].conferir),
                'em_aberto': len(H.get('em_aberto') or []), 'pago_depois': len(H.get('pago_depois') or []),
                'nao_lancado': dict(collections.Counter(t for t, *_ in H.get('nao_lancado') or [])),
                'pessoal_pago': sum(1 for x, v, st in H.get('socio') or [] if st not in ('mês fechado (do passado)', 'depois do período')),
                'socio_lancamentos': len(self.socio.lotes()),
                'socio_outra_estrutura': bool(H.get('socio_outra_estrutura')),
                'socio_motivos': dict(collections.Counter(st for x, v, st in H.get('socio') or [])),
                'perdidas': len(H.get('perdidas') or []), 'dobro': H.get('dobro', 0),
                'sem_saldo': len(H.get('sem_saldo') or []), 'sem_mensal': len(H.get('sem_mensal') or []),
                'pulados': len(H.get('pulados') or []), 'depois': H.get('depois', 0),
                'sem_juros': len(H.get('sem_juros') or []), 'adiantado_depois': len(H.get('adiantado_depois') or []),
                'outro_valor': H.get('outro_valor', 0), 'noutro_par': len(H.get('noutro_par') or {}),
                'noutro_igual': H.get('noutro_igual', 0),
                'nao_lancado_aberto': dict(collections.Counter(t for t, x, v, s in H.get('nao_lancado') or []
                                                               if s == 'em aberto')),
                'sem_caixa': not self.cx,
                'decisoes': {k: 1 for k, v in (
                    ('a ligação não fecha com o passado (o padrão)', H.get('fonte') == 'padrão' and (
                        H.get('comp') or H.get('so_dominio')) and H.get('como') in ('id', 'nome')),
                    ('o honorário que o Domínio já tem noutro par de contas', H.get('noutro_igual')),
                    ('a conta de despesa da empresa sem passado', H.get('fonte') == 'Conta Azul' and self.cx
                     and not H.get('desp')),
                    ('as parcelas perdidas', H.get('perdidas')),
                    ('o serviço pessoal do sócio sem a conta diversa', any(
                        st in ('sem a conta', 'mais de uma conta') for x, v, st in H.get('socio') or [])),
                    ('o juro do serviço pessoal do sócio sem a conta', (H.get('socio_cnt') or {}).get('sem_juros')),
                    ('o serviço pessoal do sócio pago em parcela perdida', any(
                        t == 'pessoal' and st.startswith('pago') for t, x, v, st in H.get('nao_lancado') or [])),
                    ('o pagamento de mês fechado sem o saldo', H.get('sem_saldo')),
                    ('o juro sem a conta', H.get('sem_juros')),
                    ('os pagamentos que não somam o pago', H.get('incompletos')),
                    ('o mês sem a mensalidade', H.get('sem_mensal') and H.get('modo') in ('provisão', 'direto')),
                    ('o adiantado de depois do período', H.get('adiantado_depois'))) if v},
                'duas': len(H.get('duas') or []), 'provisionava': list(H.get('provisionava') or []),
                'sem_conta': bool(H.get('fonte') == 'Conta Azul' and self.cx and not H.get('desp'))}


def sem_nada_rel(e):
    """Os meses sem nada do relatório: no grupo 3, só os que o extrato cobre (a revisão de 09/12, o 8)."""
    if not e.g3:
        return list(e.sem_nada)
    return [m for m in e.sem_nada if e.g3_meses.get(m, {}).get('situacao') == 'sem nada no Domínio']


def caminho_g3(st, passado, agora, nome):
    """O texto dos pontos 3 e 4 no grupo 3 (a revisão de 09/12, o 16): de onde veio o caminho do banco."""
    de = st[3] if len(st) > 3 else None
    if de == 'os meses abertos':
        return f'os meses abertos já {agora} pelo banco, e o {nome} vem com o extrato'
    if de == 'sem passado':
        return f'sem passado: no grupo 3 o banco é o caminho de sempre, e o {nome} vem com o extrato'
    return f'o passado {passado} pelo banco, e o {nome} vem com o extrato'


def nome_guia(g, curto=False):
    if g.tipo == 'das':
        return 'DAS' if curto else 'do DAS'
    if g.tipo == 'previdencia':
        return 'INSS' if curto else 'da previdência'
    if g.tipo == 'parcela':
        return 'PARCELAMENTO' if curto else 'da parcela do parcelamento'
    return f'DARF {g.codigo}' if curto else f'do DARF {g.codigo}'


def sugestao(g):
    return {'das': 'o grupo 21401 (impostos a recolher)', 'previdencia': 'o grupo 21502 (obrigações previdenciárias)',
            'parcela': 'uma conta de parcelamento no passivo', 'darf': 'o grupo 21401 (impostos a recolher)'}.get(
        g.tipo, 'o passivo')


def pagamento(e, arq, g, conta, data, historico, regra, tipo, separar, conferir=''):
    """O pagamento de uma guia: o principal contra o caixa; com multa e juros, a partida múltipla com a perna dos juros
    pelo que falta do principal ao total (o lote fecha por construção). A que não fecha, ou com acréscimos e sem a conta
    de juros, não entra (pede decisão)."""
    fonte = f'a consulta de pagamentos do Integra (pago em {tf.br(g.pago)})'
    qual = f'a guia {nome_guia(g)} de {g.ref}'
    if not g.fecha or (not g.acrescimos and abs(g.total - g.principal) > CENTAVO):
        e.decisao.append(f'{qual}: o principal, a multa e os juros não dão o total pago — não gerada')
        return False
    n0 = len(arq.linhas)
    try:
        return _pagamento(e, arq, g, conta, data, historico, regra, tipo, separar, conferir, fonte, qual)
    finally:   # a guia fica presa às linhas dela (o grupo 3, a fila de 10/12, procura o pagamento no extrato)
        for l in arq.linhas[n0:]:
            l.guia = g


def _pagamento(e, arq, g, conta, data, historico, regra, tipo, separar, conferir, fonte, qual):
    if not g.acrescimos:
        arq.simples(data, conta, e.cx, g.total, historico, regra, fonte, conferir, do_mes=g.do_mes, tipo=tipo)
        return True
    if not e.juros:
        e.decisao.append(f'{qual}: tem multa e juros, e o plano não tem conta de juros (nem a do passado, nem a das '
                         'despesas financeiras com juros na descrição) — não gerada')
        return False
    resto = g.total - g.principal
    if separar and g.multa and g.juros:
        deb = [(conta, g.principal), (e.juros, g.multa), (e.juros, resto - g.multa)]
    else:
        deb = [(conta, g.principal), (e.juros, resto)]
    arq.multipla(data, deb, e.cx, g.total, historico, regra + ' (o principal, a multa e os juros)', fonte, conferir,
                 do_mes=g.do_mes, tipo=tipo)
    return True


# ================================================================================================ o relatório

def esc(x):
    return html.escape(str(x))


def br_reais(v):
    return tf.dinheiro(float(v))


CSS = tf.CSS + """
.passo{margin:6px 0} .marca{background:#fff4dc;border-radius:4px;padding:1px 6px} .peq{font-size:12px;color:#5b6573}
"""


def lido_em_brasilia(s):
    try:
        x = dt.datetime.fromisoformat(str(s).replace('Z', '+00:00'))
        if x.tzinfo:
            x = x.astimezone(dt.timezone(dt.timedelta(hours=-3)))
        return x.strftime('%d/%m/%Y às %H:%M')
    except (TypeError, ValueError):
        return '—'


def secao_honorarios(e):
    """A seção "Os honorários pelo Conta Azul" do relatório da empresa (a fila de 08/12, item 1.3). Só no PC."""
    d, H = e.d, e.hon
    como_ = (e.ca or {}).get('como')
    como = {'id': 'pelo <code>id</code>: a pessoa do adicional anual que o sistema lançou, pelo CNPJ dela (certa)',
            'nome': 'pelo <code>nome</code>: a razão social ou o fantasia, o documento no nome da pessoa ou o nome da '
                    'empresa dentro do dela (quase certa)',
            'ambigua': '<b>não</b>: mais de uma pessoa do Conta Azul casa com ela (ambígua), e nada veio'
            }.get(como_, '<b>não</b>: nenhuma pessoa do Conta Azul casa com ela, e nada veio')
    h = ['<h2>Os honorários pelo Conta Azul</h2>',
         f'<p>O Conta Azul do escritório lido pelo sistema em {esc(lido_em_brasilia(e.ca_lido_em))} (o espelho inteiro '
         f'desde {ref(ESPELHO_DESDE)}). A empresa foi ligada {como}.</p>']
    if not H:   # a empresa sem lançamento no período: o script não gera nada pra ela
        h.append('<p>A empresa não tem lançamento no período lido: nenhum arquivo, e nada dos honorários.</p>')
        return '\n'.join(h)
    modo = H.get('modo')
    pad = modo == MODO_PADRAO   # a fila de 10/12: sem o passado, no jeito da provisão, com o par do padrão das outras
    if H.get('comp'):
        conf = (f'o Conta Azul bateu com o passado em {H["bate"]} de {H["comp"]} mês(es) comparável(is) (até R$ 1,00, '
                f'desde {ref(ESPELHO_DESDE)}; ' + ('a provisão de cada mês contra a mensalidade daquela competência'
                                                   if modo == 'provisão' else 'a despesa paga direto contra o pago no mês')
                + ')')
    elif H.get('so_dominio'):
        conf = (f'o Domínio tem os honorários em {H["so_dominio"]} mês(es) do passado, e o Conta Azul não tem a mensalidade '
                'de nenhum deles: a ligação não fecha')
    elif pad:
        conf = 'a empresa não tem os honorários em meses bastantes do passado (ou em nenhum): nada a comparar'
    elif modo == 'sem passado':
        conf = 'a empresa não tem os honorários no passado: nada a comparar'
    elif modo:
        conf = 'nenhum mês comparável no passado desde ' + ref(ESPELHO_DESDE)
    else:
        conf = 'sem a conferência (a empresa não está ligada ao Conta Azul)'
    modo = 'provisão' if pad else modo
    fonte = H.get('fonte')
    h.append(f'<p>A conferência com o passado: {esc(conf)}. Os honorários dos arquivos: <b>'
             + ('nenhum no arquivo: os pagamentos estão na lista "vem com o extrato" (o grupo 3)'
                if e.g3 and not e.hon_gerado and any(x['tipo'] == 'honorarios' for x in e.g3_lista + e.g3_pendente)
                else 'pelo Conta Azul' if fonte == 'Conta Azul' else 'os do padrão, como em 07/12 (marcados "conferir o '
                                                                     'valor")' if e.hon_gerado else 'nenhum') + '</b>.</p>')
    if fonte == 'Conta Azul':
        contas = [('a despesa', H.get('desp')), ('o a pagar', H.get('apagar')), ('o caixa', e.cx),
                  ('os juros e a multa', e.juros)]
        h.append('<p>O jeito: <b>' + esc({'provisão': 'a provisão do mês e o pagamento, como o passado',
                                         'direto': 'a despesa no dia do pagamento, sem provisão, como o passado',
                                         'sem passado': 'a despesa no dia do pagamento, sem provisão (sem o passado)',
                                         MODO_PADRAO: 'a provisão do mês e o pagamento, no par e no dia do padrão das '
                                                      'outras contabilidades (sem o passado; decisão do Samuel, 10/12/2026)'}
                                        .get(H.get('modo'), '')) + '</b>; a conta: ' + esc(H.get('conta_de') or '—') + '. '
                 + esc(' · '.join(f'{n}: {d.nome_conta(c)}' for n, c in contas if c)) + '.</p>')
        if H.get('marcas'):
            h.append('<p>Marcadas em todas as linhas: ' + esc('; '.join(H['marcas'])) + '.</p>')
        lotes = [g for g in (e.hon_pad if pad else e.final).lotes() if g[0].tipo == 'honorarios']
        if lotes:
            linhas = []
            for g in lotes:
                cre = next((l.credito for l in g if l.credito), '')
                debs = [(l.debito, l.valor) for l in g if l.debito]
                linhas.append([esc(tf.br(g[0].data)), esc(g[0].historico),
                               esc(' + '.join(d.nome_conta(c) + (f' ({tf.dinheiro(float(v))})' if len(debs) > 1 else '')
                                              for c, v in debs)),
                               esc(d.nome_conta(cre)), br_reais(sum((l.valor for l in g if l.credito), Decimal(0))
                                                                 or sum((l.valor for l in g), Decimal(0))),
                               esc(g[0].conferir)])
            h.append(f'<p>As linhas ({len(lotes)}, no <code>{(e.hon_pad if pad else e.final).nome}</code>'
                     + (', à parte do <code>arquivo.csv</code>, que pode já ter sido importado' if pad else '') + '):</p>'
                     + tf.tabela(['dia', 'histórico', 'débito', 'crédito', 'valor', 'conferir'], linhas))
        else:
            h.append('<p>Nenhuma linha de honorários entrou.</p>')
        if 'disp_inicial' in H:
            h.append(f'<p>O a pagar dos honorários no fim de {ref(tf.mes_antes(e.abertos[0]))}, no Domínio: '
                     f'{br_reais(H["disp_inicial"])} — é o que cobre o pagamento, nos meses abertos, do honorário de mês '
                     'fechado.</p>')
    det = []
    if H.get('recuadas'):
        det.append(f'{H["recuadas"]} mensalidade(s) com a competência no mês do próprio vencimento (os contratos de '
                   'antes) foram tratadas como do mês antes: o honorário de um mês vence no seguinte'
                   + (' — nos meses abertos: ' + ', '.join(ref(m) for m in H['recuadas_abertas'])
                      if H.get('recuadas_abertas') else ''))
    if H.get('em_aberto'):
        det.append('em aberto no Conta Azul ('
                   + ('a provisão entrou, o pagamento só do que foi pago; o resto fica a pagar'
                      if modo == 'provisão' else 'sem provisão: a despesa entra quando for paga') + '): '
                   + ', '.join(ref(m) for m in H['em_aberto']) + f' — {len(H["em_aberto"])} mês(es)')
    if H.get('pago_depois'):
        det.append(f'pagos depois de {ref(e.ate)} ('
                   + ('ficam a pagar no fim do período, como deve ser' if modo == 'provisão'
                      else 'a despesa entra no mês do pagamento, depois do período') + '): '
                   + ', '.join(ref(m) for m in H['pago_depois']))
    if H.get('duas'):
        det.append('duas mensalidades na mesma competência (' + ('somadas na provisão, marcada "conferir"'
                                                                 if modo == 'provisão' else 'marcadas "conferir"') + '): '
                   + ', '.join(ref(m) for m in H['duas']))
    if H.get('sem_mensal'):
        det.append('meses abertos sem a mensalidade no Conta Azul: ' + ', '.join(ref(m) for m in H['sem_mensal']))
    if H.get('dobro'):
        det.append(f'{H["dobro"]} linha(s) que o Domínio já tem (o par, o mês e o valor, até R$ 1,00; o pagamento pelo '
                   'caixa ou pelo banco): não entraram')
    if H.get('outro_valor'):
        det.append(f'{H["outro_valor"]} linha(s) cujo par o Domínio já tem no mês com outro valor: entraram, marcadas '
                   '"conferir" (o contador pode ter lançado errado, ou a linha seria em dobro)')
    if H.get('noutro_par'):
        det.append('o Domínio já tem honorários noutro par de contas nos meses abertos: ' + '; '.join(
            f'{ref(m)} ({", ".join(sorted({d.nome_conta(c) for _, c in v}))})' for m, v in sorted(H['noutro_par'].items()))
            + ' — as linhas perto deles foram marcadas "conferir"')
    if H.get('desp_direta'):
        det.append('o Domínio já tem a despesa de honorários paga direto (contra o caixa ou o banco) em '
                   + ', '.join(ref(m) for m in H['desp_direta']) + ': a provisão desses meses entrou, marcada '
                   '"conferir" (seria a despesa em dobro)')
    if H.get('fechado_direto'):
        det.append(f'{H["fechado_direto"]} pagamento(s) feito(s) num mês fechado: a despesa é do passado, e não entrou')
    if H.get('pulados'):
        det.append('nos meses sem nada no Domínio (sem arquivo), não entrou o que o Conta Azul tem: '
                   + ', '.join(ref(m) for m in sorted(set(H['pulados']))))
    if H.get('provisionava'):
        det.append('o passado provisionava ' + ' e '.join(H['provisionava']) + ': entraram provisionados, como ele')
    if H.get('sem_juros'):
        det.append('o juro e a multa sem a conta de juros no plano (entrou o principal): ' + '; '.join(
            f'{tf.br(x)}: {tf.dinheiro(float(v))}' for x, v in H['sem_juros']))
    if det:
        h.append('<ul>' + ''.join(f'<li>{esc(x)}</li>' for x in det) + '</ul>')
    if H.get('incompletos'):
        h.append('<p>As parcelas cujos pagamentos lidos não somam o pago (pede decisão; conferir no Conta Azul):</p>'
                 + tf.tabela(['referente a', 'pago', 'soma dos pagamentos lidos', 'o que entrou'],
                             [[esc(ref(c) if c else '—'), br_reais(p), br_reais(s), esc(x)]
                              for c, p, s, x in H['incompletos']]))
    if H.get('sem_saldo'):
        h.append('<p>O pagamento de honorário de mês fechado que o a pagar não cobre (pede decisão):</p>' + tf.tabela(
            ['pago em', 'referente a', 'valor'], [[esc(tf.br(x)), esc(ref(c)), br_reais(v)] for x, c, v in H['sem_saldo']]))
    if H.get('perdidas'):
        h.append('<p>As parcelas que o escritório deu como perdidas no Conta Azul (nada entrou; pede decisão):</p>'
                 + tf.tabela(['tipo', 'mês', 'total', 'pago', 'pagamentos'],
                             [[esc(t), esc(ref(m)), br_reais(tot), br_reais(pg),
                               esc('; '.join(f'{tf.br(x)}: {tf.dinheiro(float(v))}' for x, v in pgs) or '—')]
                              for t, m, tot, pg, pgs in H['perdidas']]))
    if H.get('socio'):
        h.append('<p>O serviço pessoal do sócio que a empresa pagou ao escritório (o IRPF, a declaração ou o MEI dele), '
                 'como despesa diversa contra o caixa, no <code>socio.csv</code> (decisão do Samuel, 08/12/2026)'
                 + ('; no grupo 3, o que o passado pagava pelo banco não entra: a situação diz onde ficou'
                    if e.g3 else '') + '; a conta: '
                 + esc(H.get('socio_conta_de') or '—')
                 + (f' — {esc(d.nome_conta(H["socio_conta"]))}' if H.get('socio_conta') else '') + ':</p>'
                 + tf.tabela(['dia', 'valor', 'situação'],
                             [[esc(tf.br(x)), br_reais(v), esc(st)] for x, v, st in H['socio']]))
    if H.get('nao_lancado'):
        rot = {'renegociacao': 'renegociação', 'pessoal': 'pessoal do sócio (não entra: em aberto, a despesa é no dia '
                                                          'do pagamento; de parcela perdida, nunca)',
               'repasse': 'repasse (o que o escritório pagou pelo cliente)', 'outro': 'outro'}
        h.append('<p>Não lançado (o Conta Azul tem, mas não é honorário da empresa):</p>' + tf.tabela(
            ['tipo', 'dia', 'valor', 'situação'],
            [[esc(rot.get(t, t)), esc(tf.br(x)), br_reais(v), esc(s)] for t, x, v, s in H['nao_lancado']]))
    if H.get('adiantado_depois'):
        h.append('<p>Pagos adiantados, dentro do período, de honorário de mês depois dele (não entraram; pede decisão): '
                 + esc('; '.join(f'{tf.br(x)}, referente a {ref(c)}: {tf.dinheiro(float(v))}'
                                 for x, c, v in H['adiantado_depois'])) + '.</p>')
    return '\n'.join(h)


def leitura_do_dominio(pasta):
    """O dia e a hora da leitura do Domínio desta empresa: a saída mais antiga dela no PC (com as notas à parte,
    quando foram relidas depois)."""
    fs = [f for f in (pasta / 'saida').glob('*.json')]
    if not fs:
        return '—'
    br = lambda t: dt.datetime.fromtimestamp(t).strftime('%d/%m/%Y às %H:%M')
    outros = [f.stat().st_mtime for f in fs if f.name != 'notas.json']
    nota = [f.stat().st_mtime for f in fs if f.name == 'notas.json']
    txt = br(min(outros or nota))
    if nota and outros and nota[0] - min(outros) > 3600:
        txt += f' (as notas, relidas em {br(nota[0])})'
    return txt


def g3_comeco(e):
    """O "Por onde começar" do grupo 3 (a fila de 10/12, 1.6)."""
    M = e.g3_meses
    prontos = [m for m in e.abertos if M.get(m, {}).get('situacao') == 'parece pronto']
    arqs = e.arquivos()
    marcadas = [(a.nome, g[0]) for a in arqs for g in a.lotes() if g[0].conferir]
    por_marca = collections.Counter((n, l.conferir) for n, l in marcadas)
    pend = sum(sum(v['pend'].values()) for v in e.g3_contas.values())
    rotinas = list(e.dominio)
    h = ['<h2>Por onde começar</h2>',
         '<p class="nota">No grupo 3 o banco entra pelo extrato, não pelo caixa: comece pelos meses que parecem prontos e '
         'pelos extratos que faltam. O que o passado pagava ou recebia pelo banco não foi gerado: vem com o extrato '
         '(cada coisa por um caminho só, a regra de 18/11).</p><ol>',
         '<li class="passo"><b>Os meses que parecem prontos</b>: ' + (
             esc(', '.join(ref(m) for m in prontos)) + ' — conferir no Domínio e marcar no Controle das contabilidades '
             '(é sugestão: quem marca é quem faz a contabilidade, depois de olhar)' if prontos else
             'nenhum, pelo que se leu') + '. O porquê de cada mês está em "Os meses abertos, um por um".</li>',
         '<li class="passo"><b>Pedir os extratos que faltam</b>: ' + (
             esc('; '.join(f'a conta {x["conta"]}' + (f' desde {tf.br(x["de"])}' if x['de'] else '')
                           + (f' (e {len(x["buracos"])} mês(es) sem linha)' if x['buracos'] else '')
                           for x in e.g3_faltam)) + ' — a mensagem pronta está em "A mensagem pronta pro cliente"'
             if e.g3_faltam else 'nenhum: o extrato de todas as contas em uso chegou até o fim do período') + '.</li>',
         f'<li class="passo"><b>Quando o extrato chegar</b>: importar no Domínio, classificar as linhas sem lançamento '
         f'(hoje, {pend}) e conferir a lista "vem com o extrato" ({len(e.g3_lista)} item(ns)): cada pagamento ou recebimento '
         f'dela tem de ser classificado na conta que a lista diz.</li>',
         '<li class="passo"><b>No Domínio, as rotinas</b>: ' + (esc('; '.join(f'{a[2]} ({a[1]})' for a in rotinas))
                                                                if rotinas else 'nenhuma rotina a rodar pelo que se leu')
         + '. Depois das rotinas e do extrato, pedir que o script rode de novo nesta empresa (o Samuel pede ao Claude, que '
           'manda pro PC).</li>',
         '<li class="passo"><b>A importação</b>: o <code>arquivo-leiaute.txt</code> (o mesmo do <code>arquivo.csv</code>: '
         'só o que o passado fazia pelo caixa), no leiaute 37 do importador (Utilitários › Importação › Importador); e só os '
         '<code>se-nao-…-leiaute.txt</code> do que o Domínio não lançou pela rotina'
         + ('; e o <code>socio-leiaute.txt</code>, à parte' if e.socio.linhas else '') + '. As linhas "conferir" ('
         + str(len(marcadas)) + ') antes:<ul>'
         + (''.join(f'<li><code>{esc(n)}</code>: {k} linha(s) — {esc(c)}</li>' for (n, c), k in por_marca.items())
            or '<li>nenhuma</li>') + '</ul></li>',
         f'<li class="passo"><b>Depois</b>: conferir os saldos com o quadro da conferência, abaixo, e o que pede decisão '
         f'({len(e.decisao)}).</li></ol>']
    return '\n'.join(h)


def g3_secoes(e):
    """As seções do grupo 3 (a fila de 10/12): os meses um por um, o extrato conta por conta, as listas e a mensagem."""
    d = e.d
    h = []
    M = e.g3_meses
    h.append('<h2>Os meses abertos, um por um</h2>' + tf.tabela(
        ['mês', 'situação', 'por quê'],
        [[esc(ref(m)), f'<b>{esc(M[m]["situacao"])}</b>', esc('; '.join(
            ([f'falta o extrato da conta {c}' + (f' (chegou até {tf.br(a)})' if a else '')
              + (' — o mês sem linha nenhuma do extrato e sem a importação daquela competência' if mo == 'buraco'
                 else '')
              for c, a, mo in M[m]['faltam']])
            + M[m]['outras']) or 'tudo dentro, pelo que se leu: conferir e marcar no Controle')]
         for m in e.abertos if m in M]))
    C = e.g3_contas
    if C:
        h.append('<h2>O extrato, conta por conta</h2><p class="nota">O Domínio não guarda o período nem o saldo final '
                 'de cada importação do extrato (só a competência e o saldo inicial): o fim do extrato de cada conta é o '
                 'último dia com linha (e, na importação da competência que chega ao último dia útil do mês, o fim do '
                 'mês: os dias depois são fim de semana ou feriado — marcado "conferir"). O mês está coberto numa conta '
                 'quando o extrato vai até o fim dele, nenhuma linha dele está sem lançamento e ele não é um mês sem linha '
                 'nenhuma do extrato: no meio dele, sem a importação daquela competência (mesmo com lançamento na conta '
                 'por outro caminho: pede-se o extrato); ou antes do começo dele, sem lançamento na conta.</p>')
        linhas = []
        for c, v in C.items():
            tot = collections.Counter()
            for m, cam in v['caminhos'].items():
                if m in e.abertos_set:
                    tot.update(cam)
            linhas.append([esc(d.nome_conta(c)), 'sim' if v['tem_extrato'] else 'não',
                           esc(tf.br(v['chegou'])) if v['chegou'] else '—',
                           str(sum(v['pend'].values())) + (f' (desde {tf.br(v["pend_desde"])})' if v['pend_desde'] else ''),
                           esc(', '.join(f'{k}: {n}' for k, n in tot.most_common()) or '—'),
                           esc(tf.br(v['ult_lanc'])) if v['ult_lanc'] else '—'])
        h.append(tf.tabela(['conta', 'tem extrato no período', 'o extrato chegou até', 'linhas sem lançamento',
                            'como foi lançada nos meses abertos (linhas)', 'último lançamento'], linhas))

        def cel(v, m):
            if m not in v['uso']:
                return '—'
            if v['coberto'].get(m):
                return 'coberto' + (' (até o último dia útil: conferir)' if m in v['pelo_util'] else '')
            mo, n = v['motivo'].get(m), v['pend'].get(m, 0)
            if mo == 'pendente':
                return f'{n} sem lançamento'
            return ({'extrato': 'falta o extrato', 'buraco': 'sem linha no mês', 'lançamento': 'falta lançar'}.get(mo, '?')
                    + (f' (e {n} sem lançamento)' if n else ''))
        h.append('<h3>Cada mês, em cada conta</h3>' + tf.tabela(
            ['conta'] + [ref(m) for m in e.leitura],
            [[esc(d.nome_conta(c))] + [esc(cel(v, m)) for m in e.leitura] for c, v in C.items()]))
        h.append('<h3>Como cada conta foi lançada, mês a mês (linhas)</h3>' + tf.tabela(
            ['conta', 'caminho'] + [ref(m) for m in e.leitura],
            [[esc(d.nome_conta(c)), esc(k)] + [str(v['caminhos'].get(m, {}).get(k, '') or '') for m in e.leitura]
             for c, v in C.items() for k in ('extrato', 'layout', 'digitada', 'integração')
             if any(v['caminhos'].get(m, {}).get(k) for m in e.leitura)]))
    cam = e.g3_caminho
    if cam:
        def tipo_conta(k):
            tp, _, cs = k.partition(':')
            nome = ROTULO_TIPO.get(tp.replace('_entrada', ''), tp) + (' (entrada)' if tp.endswith('_entrada') else '')
            return nome, '; '.join(d.nome_conta(c) for c in cs.split(',') if c and c != '-') or '—'
        h.append('<h3>O caminho de cada tipo, em cada conta (o passado de referência)</h3>' + tf.tabela(
            ['o quê', 'a conta', 'caminho', 'meses pelo caixa', 'meses pelo banco', 'de onde'],
            [[esc(tipo_conta(k)[0]), esc(tipo_conta(k)[1]), esc(v['caminho']), str(v['caixa']), str(v['banco']),
              esc(v['de'])] for k, v in sorted(cam.items())]))
        if getattr(e, 'g3_hon_prov', None) is False:
            h.append('<p>Os honorários: o passado não provisionava, e no grupo 3 nada deles é gerado (o extrato lança a '
                     'despesa quando ela é paga); os pagamentos estão na lista "vem com o extrato", com a conta da '
                     'despesa.</p>')

    def contas_txt(x):
        return '; '.join(d.nome_conta(c) for c in x['contas'] if c) or ('a decidir' if x.get('sem_conta') else '')
    if e.g3_lista:
        h.append('<h2>Vem com o extrato (não gerado)</h2><p>O passado pagava ou recebia isto pelo banco: quando o extrato '
                 'chegar, a linha tem de ser classificada na conta abaixo (o pagamento a débito dela; o recebimento a '
                 'crédito).</p>' + tf.tabela(
            ['mês', 'dia', 'o quê', 'valor', 'a conta', 'histórico do script', 'nota'],
            [[esc(ref(x['mes'])), esc(tf.br(x['dia'])), esc(x['nome']), br_reais(x['valor']), esc(contas_txt(x)),
              esc(x['historico']), esc(x['nota'])] for x in sorted(e.g3_lista, key=lambda y: (y['dia'], y['nome']))]))
    if e.g3_pendente:
        h.append('<h2>Numa linha do extrato sem lançamento (não gerado)</h2><p>O pagamento ou o recebimento já está no '
                 'extrato importado, numa linha ainda sem lançamento: classifique a linha na conta abaixo.</p>' + tf.tabela(
            ['dia', 'o quê', 'valor', 'classifique na conta', 'a linha do extrato (conta, dia)'],
            [[esc(tf.br(x['dia'])), esc(x['nome']), br_reais(x['valor']), esc(contas_txt(x)),
              esc(f'{x["linha_conta"]}, {tf.br(x["linha_dia"])}')] for x in e.g3_pendente]))
    if e.g3_outra:
        h.append('<h2>O pagamento que o extrato pôs noutra conta (não gerado)</h2><p>A guia paga pelo Integra num mês em '
                 'que o extrato já está no Domínio, que não aparece paga na conta do imposto: o pagamento está noutra conta '
                 '— troque pra conta do imposto.'
                 + (' As guias pagas em mês fechado cujo pagamento está lançado num mês já marcado no Controle (a coluna '
                    '"lançado em"): trocar a classificação mexe nele — conferir com quem cuida da contabilidade antes.'
                    if any(x['tipo'] == 'fechado' and mes_de(x['onde_dia']) not in e.abertos_set for x in e.g3_outra)
                    else '') + '</p>' + tf.tabela(
            ['pago em', 'o quê', 'valor', 'a conta do imposto', 'onde está', 'lançado em', 'histórico do script'],
            [[esc(tf.br(x['dia'])), esc(x['nome']), br_reais(x['valor']), esc(contas_txt(x)),
              esc(('no banco' if x['onde'] == 'banco' else 'no caixa') + ', na conta '
                  + ', '.join(d.nome_conta(c) for c in x['onde_contas'])), esc(tf.br(x['onde_dia'])),
              esc(x['historico'])] for x in e.g3_outra]))
    if e.g3_na_conta:
        h.append('<h2>Já na conta do imposto, com outra divisão (não gerado)</h2><p>A guia paga pelo Integra que o Domínio '
                 'tem na própria conta do imposto, num lançamento com outra divisão entre o principal e os acréscimos (o '
                 'juro e a multa): conferir a divisão.</p>' + tf.tabela(
            ['pago em', 'o quê', 'valor', 'lançado em', 'as contas do lançamento', 'histórico do script'],
            [[esc(tf.br(x['dia'])), esc(x['nome']), br_reais(x['valor']), esc(tf.br(x['onde_dia'])),
              esc(', '.join(d.nome_conta(c) for c in x['onde_contas'])), esc(x['historico'])] for x in e.g3_na_conta]))
    if e.g3_dobro13:
        h.append('<h3>O provável dobro do ponto 13 (o mesmo dia, valor e lado, pelo extrato e por outro caminho)</h3>'
                 + tf.tabela(['conta', 'dia', 'lado', 'valor', 'vezes'],
                             [[esc(d.nome_conta(c)), esc(tf.br(x)), 'entrada' if ld == 'D' else 'saída', br_reais(v),
                               str(n)] for (c, x, ld, v), n in sorted(e.g3_dobro13, key=lambda y: (y[0][1], y[0][0]))]))
    if e.g3_saldos:
        h.append('<h3>O saldo do banco contra o do extrato (o ponto 16)</h3><p class="nota">O Domínio não guarda o saldo '
                 'final da importação: a comparação é a do saldo inicial do extrato da última competência importada '
                 'contra o saldo da conta no fim do mês anterior.</p>' + tf.tabela(
            ['conta', 'competência', 'saldo inicial do extrato', 'a conta no fim do mês anterior', 'diferença'],
            [[esc(d.nome_conta(c)), esc(ref(comp)), br_reais(x), br_reais(y), br_reais(x - y)]
             for c, comp, x, y in e.g3_saldos]))
    if e.g3_msg:
        h.append('<h2>A mensagem pronta pro cliente</h2><p class="nota">Pra mandar como está (sem palavra de dentro do '
                 'escritório e sem valor):</p><p><b>' + esc(e.g3_msg) + '</b></p>')
    return '\n'.join(h)


def relatorio(e, posicao):
    d = e.d
    h = [f'<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Contabilidade — empresa {posicao}'
         f'</title><style>{CSS}</style></head><body>',
         f'<h1>A contabilidade da empresa {esc(e.codigo)} no Domínio</h1>',
         f'<p class="nota">Gerado em {dt.datetime.now().strftime("%d/%m/%Y %H:%M")} pelo contabilidades.py (a fila de '
         f'07/12/2026{" e a de 08/12, com os honorários pelo Conta Azul" if e.usar_ca else ""}'
         f'{"; e a de 10/12, a do grupo 3" if e.g3 else ""}), com o que o Domínio '
         f'tinha na leitura de {leitura_do_dominio(e.pasta)}. Só no PC do escritório. Nada foi importado nem lançado no '
         f'Domínio. Grupo {e.grupo_jeito} ({"só caixa" if e.grupo_jeito == 1 else ("o extrato importado" if e.g3 else "o banco lançado até onde a contabilidade foi feita")}); '
         f'{len(e.abertos)} mês(es) aberto(s), de {ref(e.abertos[0])} a {ref(e.abertos[-1])}; a situação: '
         f'<b>{esc(e.situacao)}</b> ({len(e.padrao_com)} mês(es) do passado de referência fechados no escritório, com '
         f'lançamento).</p>']
    # por onde começar
    arqs = e.arquivos()
    teste = (TESTE / 'empresa.txt').read_text(encoding='utf-8').strip() if (TESTE / 'empresa.txt').exists() else ''
    if str(e.codigo) == teste and not (e.usar_ca and e.hon.get('fonte') == 'Conta Azul'):
        h.append('<p class="nota"><b>Esta é a empresa do teste: não importe estes arquivos.</b> Os da importação são os de '
                 '<code>C:\\ponte-dominio\\fechamento\\teste\\</code> (com os honorários do Conta Azul). Estes servem só '
                 'pra comparação (a fila de 07/12, item 2.1).</p>')
    if e.g3:
        h.append(g3_comeco(e))
    else:
        h.extend(comeco_07(e, arqs))
    h.extend(marcas_e_nota(e))
    if e.g3:
        h.append(g3_secoes(e))
    h.extend(resto_do_relatorio(e, arqs))
    return '\n'.join(h)


def comeco_07(e, arqs):
    """O "Por onde começar" dos grupos 1 e 2 (a fila de 07/12)."""
    h = ['<h2>Por onde começar</h2><ol>']
    rotinas = [x for x in e.dominio]
    h.append('<li class="passo"><b>No Domínio, antes</b>: ' + (esc('; '.join(f'{a[2]} ({a[1]})' for a in rotinas))
                                                                if rotinas else 'nenhuma rotina a rodar pelo que se leu')
             + '. Depois das rotinas, pedir que o script rode de novo nesta empresa (o Samuel pede ao Claude, que manda '
               'pro PC): os arquivos <code>se-nao-…</code> foram montados com o Domínio de antes delas.</li>')
    marcadas = [(a.nome, g[0]) for a in arqs for g in a.lotes() if g[0].conferir]
    por_marca = collections.Counter((n, l.conferir) for n, l in marcadas)
    h.append(f'<li class="passo"><b>As linhas "conferir"</b> ({len(marcadas)}): resolver antes de importar (a marca está '
             'no .csv e neste relatório, não vai no leiaute):<ul>'
             + (''.join(f'<li><code>{esc(n)}</code>: {k} linha(s) — {esc(c)}</li>' for (n, c), k in por_marca.items())
                or '<li>nenhuma</li>') + '</ul></li>')
    h.append('<li class="passo"><b>A importação</b>: o <code>arquivo-leiaute.txt</code> (o mesmo do '
             '<code>arquivo.csv</code>), no leiaute 37 do importador (Utilitários › Importação › Importador); e só os '
             '<code>se-nao-…-leiaute.txt</code> do que o Domínio não lançou pela rotina'
             + ('; e o <code>socio-leiaute.txt</code> (o mesmo do <code>socio.csv</code>: o serviço pessoal do sócio que '
                'a empresa pagou, como despesa diversa — decisão do Samuel, 08/12/2026), à parte do '
                '<code>arquivo.csv</code>, que pode já ter sido importado' if e.socio.linhas else '')
             + ('; e o <code>honorarios-leiaute.txt</code> (o mesmo do <code>honorarios.csv</code>: os honorários pelo Conta '
                'Azul, na conta do padrão das outras contabilidades — decisão do Samuel, 10/12/2026), também à parte'
                if e.hon_pad.linhas else '') + '.</li>')
    h.append('<li class="passo"><b>Depois</b>: conferir os saldos com o quadro da conferência, abaixo.</li></ol>')
    return h


def marcas_e_nota(e):
    h = []
    mk = []
    if e.m_zeramento:
        mk.append(f'o zeramento de {", ".join(e.m_zeramento)} já existe no Domínio: lançamento em conta de resultado '
                  'nesse ano pede refazer o zeramento depois de importar')
    if e.m_fechamento:
        mk.append(f'a data de fechamento da contabilidade ({tf.br(dia(e.m_fechamento))}) é depois do primeiro mês '
                  'aberto: abrir a data antes de importar (o importador recusa data anterior)')
    if e.m_abertura:
        mk.append('o saldo de abertura falta (as contas do balanço sem saldo antes do primeiro mês aberto)')
    if e.m_sem_lancamento:
        mk.append('a empresa não tem lançamento no período' + (' e é filial: a contabilidade pode estar na matriz'
                                                               if e.m_filial else '') + ' — sem arquivo')
    if e.m_estoque:
        mk.append('o estoque: pedir ao cliente o estoque contado (31/12)')
    h.append('<p><b>As marcas</b>: ' + (esc('; '.join(mk)) if mk else 'nenhuma') + '.</p>')
    h.append('<p class="nota">Pra fechar o ano, basta este bloco e o que pede decisão (mais abaixo). O resto deste '
             'relatório é pauta pras reuniões com o cliente (o objetivo do Samuel, 08/12/2026: produtividade e só o '
             'crucial).</p>')
    return h


def resto_do_relatorio(e, arqs):
    d = e.d
    h = []
    # os arquivos
    h.append('<h2>Os arquivos</h2><ul>')
    for a in arqs:
        if a.linhas:
            c = a.contagem()
            h.append(f'<li><b>{esc(a.nome)}</b> ({esc(a.quando)}): {len(a.lotes())} lançamento(s) — '
                     + esc(', '.join(f'{ROTULO_TIPO.get(k, k)}: {v}' for k, v in c.items()))
                     + (f'. Fora dele, os meses em que o Domínio já lançou: {esc(", ".join(ref(m) for m in a.ja))}'
                        if a.ja else '') + '.</li>')
    if not any(a.linhas for a in arqs):
        h.append('<li>Nenhum arquivo: nada a importar pelo que se leu.</li>')
    h.append('</ul>')
    for a in arqs:
        if not a.linhas:
            continue
        h.append(f'<h3>{esc(a.nome)}</h3>' + tf.tabela(
            ['data', 'débito', 'crédito', 'valor', 'histórico', 'do mês', 'lote', 'regra', 'de onde sai o valor', 'conferir'],
            [[esc(tf.br(l.data)), esc(d.nome_conta(l.debito)), esc(d.nome_conta(l.credito)), br_reais(l.valor),
              esc(l.historico), esc(ref(l.do_mes)), esc(l.lote or ''), esc(l.regra), esc(l.fonte), esc(l.conferir)]
             for l in a.linhas]))
    # a leitura
    h.append('<h2>A leitura</h2>')
    h.append(f'<p>O passado de referência: {ref(e.refs[0])} a {ref(e.refs[-1])}; fechados no escritório, com '
             f'lançamento: {len(e.padrao_com)} ({esc(", ".join(ref(m) for m in e.padrao_com)) or "nenhum"}). Um par do '
             f'contador é "fixo" quando aparece em {e.limite or "—"} desses meses ou mais.</p>')
    L = e.leitura_info
    ms = e.leitura
    h.append('<h3>Os lançamentos por origem e mês</h3>' + tf.tabela(
        ['de onde'] + [ref(m) for m in ms],
        [[esc(k)] + [str(L['por_origem'][k].get(m, '') or '') for m in ms] for k in sorted(L['por_origem'])]))
    h.append('<h3>O que o contador lançou no passado (os pares)</h3>' + tf.tabela(
        ['débito', 'crédito', 'meses', 'fixo', 'dia', 'de onde sai o valor', 'lançamentos', 'em partida múltipla'],
        [[esc(d.nome_conta(p.par[0])), esc(d.nome_conta(p.par[1])), str(len(p.meses)), 'sim' if p.fixo else 'não',
          esc(f'{p.dia_comum} (de {min(p.dias)} a {max(p.dias)})'), esc(p.fonte), str(len(p.lancs)), str(p.pm or '')]
         for p in e.pares]))
    integ, incl = collections.defaultdict(collections.Counter), collections.defaultdict(set)
    for r in d.dia:
        if r['origem'] in (1, 2) or r['mes'] not in set(ms):
            continue
        o = 'a escrita fiscal' if r['origem'] in FISCAL else {10: 'a apuração', 13: 'a folha', 39: 'o extrato'}.get(
            r['origem'], f'a origem {r["origem"]}')
        k = (o, r['debito'], r['credito'])
        integ[k][r['mes']] += r['linhas']
        if r.get('incluido'):
            incl[k].add(str(r['incluido'])[:10])
    chaves = sorted(integ, key=lambda k: (k[0], -sum(integ[k].values())))
    h.append('<h3>O que a integração e as rotinas lançam (por mês e par de contas, em linhas)</h3>' + tf.tabela(
        ['de onde', 'débito', 'crédito'] + [ref(m) for m in ms] + ['incluído no Domínio em'],
        [[esc(k[0]), esc(d.nome_conta(k[1])), esc(d.nome_conta(k[2]))] + [str(integ[k].get(m, '') or '') for m in ms]
         + [esc(', '.join(tf.br(dia(x)) for x in sorted(incl[k])[-3:]))] for k in chaves[:80]]))
    if len(chaves) > 80:
        h.append(f'<p>E mais {len(chaves) - 80} pares de contas, com menos linhas.</p>')
    if e.pares_fora:
        h.append('<p>Os pares fixos que não entraram no arquivo: ' + esc('; '.join(
            f'{d.grupo(p.par[0])} × {d.grupo(p.par[1])}: {m}' for p, m in e.pares_fora)) + '.</p>')
    tipos_v = sorted({t for m in ms for t in d.valores.get(m, {}) if t.startswith('imposto_') or t in TIPOS_FONTE})
    if tipos_v:
        h.append('<h3>As guias do Domínio (o que a apuração e a folha calcularam), por competência</h3>' + tf.tabela(
            ['o quê'] + [ref(m) for m in ms],
            [[esc(rotulo_fonte(t))] + [tf.dinheiro(d.valores.get(m, {}).get(t)) if d.valores.get(m, {}).get(t) else ''
                                       for m in ms] for t in tipos_v]))
    h.append('<h3>As contas usadas</h3><ul>' + ''.join(f'<li>{esc(n)}: {esc(d.nome_conta(c)) if c else "nenhuma"}'
                                                     + (f' — {esc(de)}' if de else '') + '</li>' for n, c, de in (
        [('o caixa', e.cx, '')] + ([('o DAS a recolher', e.conta_das, e.das_de)] if e.simples else []) +
        [(f'o imposto {t[8:]} a recolher', c, 'a conta que a apuração do Domínio credita')
         for t, c in sorted(e.contas_impostos.items())] +
        [('o INSS a recolher', e.conta_inss, e.inss_de), ('o FGTS a recolher', e.conta_fgts, e.fgts_de),
         ('os juros e as multas', e.juros, e.juros_de)])) + '</ul>')
    h.append('<h3>O que o Domínio diz dos meses abertos</h3><ul>'
             f'<li>Sem nada (sem lançamento, nota nem folha: provável sem movimento, a marcar no Controle): '
             f'{esc(", ".join(ref(m) for m in sem_nada_rel(e))) or "nenhum"}'
             + (esc(f' (e {", ".join(ref(m) for m in e.sem_nada if m not in sem_nada_rel(e))}, sem nada mas com o extrato '
                    'faltando: não marcar sem movimento antes de ele chegar)')
                if e.g3 and set(e.sem_nada) - set(sem_nada_rel(e)) else '') + '.</li>'
             f'<li>Com lançamento do contador (o Controle pode estar atrás: conferir se não está feito): '
             f'{esc(", ".join(f"{ref(m)} ({n})" for m, n in e.com_contador)) or "nenhum"}.</li>'
             f'<li>Marcados em andamento no Controle: {esc(", ".join(ref(m) for m in sorted(e.andamento))) or "nenhum"}.</li></ul>')
    # os saldos
    contas = [c for c in d.contas if any(abs(e.S[m].get(c, 0)) > 0.005 for m in e.leitura)]
    h.append('<h3>Os saldos no fim de cada mês, da referência aos abertos (hoje no Domínio)</h3>' + tf.tabela(
        ['conta', 'natureza'] + [ref(m) for m in e.leitura],
        [[esc(d.nome_conta(c)), esc(d.lado(c) or '?')] + [
            f'<span class="{"contra" if ((d.lado(c) == "D" and e.S[m].get(c, 0) < -0.005) or (d.lado(c) == "C" and e.S[m].get(c, 0) > 0.005)) else ""}">'
            f'{tf.dinheiro(e.S[m].get(c, 0))}</span>' for m in e.leitura]
         for c in sorted(contas, key=lambda x: d.contas[x]['classificacao'])]))
    # os pontos a ajustar
    h.append('<h2>Os pontos a ajustar</h2>')
    for p in sorted(e.pontos, key=lambda p: (not p['achado'], p['n'])):
        h.append(f'<div class="ponto"><b>{p["n"]}. {esc(p["titulo"])}</b> — {"sim" if p["achado"] else "não"}'
                 f'<br>{esc(p["texto"])}' + (f'<br><span class="peq">O acerto: {esc(p["tipo"])}. '
                                              f'{esc(p["acerto"])}</span>' if p['achado'] and p['acerto'] else '')
                 + '</div>')
    if e.dominio:
        h.append('<h3>O que fazer no Domínio</h3><ul>' + ''.join(
            f'<li>{esc(a[2])} ({esc(a[1])}): o que se espera ver depois — {esc(a[3])}</li>' for a in e.dominio) + '</ul>')
    # a conferência
    h.append('<h2>A conferência e a prova</h2>')
    chaves = [('o caixa', e.cx)] + ([('o DAS a recolher', e.conta_das)] if e.simples else []) + [
        (f'o imposto {t[8:]} a recolher', c) for t, c in sorted(e.contas_impostos.items())] + [
        ('o INSS a recolher', e.conta_inss), ('o FGTS a recolher', e.conta_fgts)]
    chaves += [(f'clientes {d.grupo(c)}', c) for c in d.analiticas('11201', usada=True)]
    chaves += [(f'fornecedores {d.grupo(c)}', c) for c in d.analiticas('21301', usada=True)]
    hp = e.hon.get('apagar') if e.usar_ca and e.hon.get('fonte') == 'Conta Azul' else (
        e.p_hon_prov.par[1] if e.p_hon_prov else None)
    if hp:
        chaves.append(('os honorários a pagar', hp))
    linhas = []
    for nome, c in chaves:
        if not c:
            continue
        linhas.append([esc(nome), esc(d.nome_conta(c))] +
                      [f'{tf.dinheiro(float(e.saldo_fim.get(m, {}).get(c, 0)))}' for m in e.abertos])
    for nome, c, chave in ([('o DAS a recolher, em guias', e.conta_das, 'imposto_44')] if e.simples else []) + [
            (f'o imposto {t[8:]} a recolher, em guias', c, t) for t, c in sorted(e.contas_impostos.items())] + [
            ('o INSS a recolher, em guias', e.conta_inss, 'inss')]:
        med = e.media([d.valores.get(m, {}).get(chave) or 0 for m in e.abertos])
        if c and med and not d.de_resultado(c):
            linhas.append([esc(nome), esc('a média da guia nos meses abertos')] +
                          [frac(-float(e.saldo_fim.get(m, {}).get(c, 0)), med) for m in e.abertos])
    if hp:   # os honorários a pagar no fim de cada mês, em meses (o honorário médio dos meses abertos)
        med = e.media([float(e.hon['prov_mes'].get(m) or 0) for m in e.abertos]) if (
            e.usar_ca and e.hon.get('fonte') == 'Conta Azul' and e.hon.get('prov_mes')) else (
            e.p_hon_prov.lancs[-1].valor if e.p_hon_prov else 0)
        if med:
            linhas.append([esc('os honorários a pagar, em meses'), esc('o honorário médio dos meses abertos')] +
                          [frac(-float(e.saldo_fim.get(m, {}).get(hp, 0)), med) for m in e.abertos])
    h.append('<p>Os saldos no fim de cada mês aberto com o <code>arquivo.csv</code>, todos os <code>se-nao-…</code>'
             + (' e o <code>socio.csv</code>' if e.socio.linhas else '')
             + (' e o <code>honorarios.csv</code>' if e.hon_pad.linhas else '')
             + ' (o caso de nada rodar no Domínio):</p>' + tf.tabela(['', 'conta'] + [ref(m) for m in e.abertos], linhas))
    h.append(f'<p>O caixa: {"negativo em " + str(e.cx_neg_dias) + " dia(s)" if e.cx_neg_dias else "nunca negativo, nem num dia"}.'
             f' Nada em dobro com o Domínio: ' + esc('; '.join(f'{k}: {v[0]} igual a um lançamento que já está lá'
                                                               for k, v in e.dobro.items())) +
             f'; repetidos entre os arquivos: {e.dobro_entre}.' +
             (f' Há {e.iguais_diferentes} lançamentos com o mesmo par, o mesmo dia e o mesmo valor, mas de guias '
              'diferentes (o histórico diz a competência de cada uma): não é dobro, são pagamentos diferentes que caíram '
              'no mesmo dia.' if getattr(e, 'guias_passado_ja', None) is not None and e.iguais_diferentes else '') +
             (f' {e.guias_passado_ja} guia(s) paga(s) em mês fechado não estão nos lançamentos do contador, mas o Domínio '
              'as tem por outro caminho (uma importação ou uma integração): ficaram de fora.' if
              getattr(e, 'guias_passado_ja', 0) else '') + '</p>')
    if e.prova_taxa is None and getattr(e, 'g3_sem_prova', False):
        h.append('<p>A prova no passado: não há — nada é gerado pelo caixa (o passado pagava e recebia pelo banco, que '
                 'vem com o extrato; a fila de 10/12, 1.7).</p>')
    elif e.prova_taxa is None:
        h.append('<p>A prova no passado: não há (a empresa não tem meses fechados no escritório com o padrão).</p>')
    else:
        h.append(f'<p>A prova no passado (o mesmo gerador nos meses fechados, contra o que foi lançado): '
                 + esc(' · '.join(f'{k}: {v}' for k, v in sorted(e.prova_cont.items())))
                 + f' — acerta {frac(e.prova_taxa * 100)}%.</p>')
        if e.prova_guias:
            h.append(tf.tabela(['resultado', 'guia', 'período', 'pago em', 'principal', 'total', 'lançado em',
                                'valor lançado'],
                               [[esc(k), esc(nome_guia(g)), esc(ref(g.periodo)), esc(tf.br(g.pago)),
                                 br_reais(g.principal), br_reais(g.total), esc(tf.br(l.dia) if l else ''),
                                 br_reais(l.valor) if l else ''] for g, l, k in e.prova_guias]))
    if e.usar_ca:
        h.append(secao_honorarios(e))
    # o que pede decisão, os avisos, o que fica de fora, o cliente
    h.append('<h2>O que pede decisão</h2><ul>' + (''.join(f'<li>{esc(x)}</li>' for x in e.decisao) or '<li>nada</li>')
             + '</ul>')
    if e.avisos or e.fora:
        h.append('<h3>Avisos e o que ficou de fora</h3><ul>' + ''.join(f'<li>{esc(x)}</li>' for x in e.avisos + e.fora)
                 + '</ul>')
    h.append('<h2>O que pedir ao cliente</h2><ul>' + (''.join(f'<li>{esc(x)}</li>' for x in e.cliente)
                                                     or '<li>nada</li>') + '</ul>')
    if e.grupo_jeito == 2:
        h.append(f'<p>O banco no Domínio hoje, no fim de {ref(e.ate)}: {br_reais(getattr(e, "banco_hoje", 0))} (a soma '
                 'das contas de banco). 2026 fecha pelo caixa: a transferência entre o caixa e o banco no fim de cada ano '
                 'aberto não foi gerada — o valor vem do extrato do cliente.</p>')
    h.append('<h2>Fora do arquivo, pra depois (o jeito simples de 18/11)</h2><ul><li>O custo das mercadorias (pelo '
             'estoque contado).</li><li>O caixa que sobra (com o cliente).</li><li>O contas a pagar do lado contrário da '
             'natureza.</li><li>A retirada do sócio.</li></ul>')
    h.append('</body></html>')
    return h


# ================================================================================================ gravar uma empresa

def gravar(e, posicao):
    arqs = e.arquivos()
    for f in list(e.pasta.glob('*.csv')) + list(e.pasta.glob('*-leiaute.txt')):
        f.unlink()
    for a in arqs:
        if a.linhas:
            escrever_csv(e.pasta / a.nome, a)
            escrever_leiaute(e.pasta / a.nome.replace('.csv', '-leiaute.txt'), lotes_do_arquivo(a), e.documento)
    (e.pasta / 'relatorio.html').write_text(relatorio(e, posicao), encoding='utf-8')
    r = dict(e.resumo)
    r['posicao'] = posicao
    r['codigo'] = e.codigo
    (e.pasta / 'resumo.json').write_text(json.dumps(r, ensure_ascii=False, indent=1), encoding='utf-8')


def escolher_codigo(dom, item, ate, rotulo):
    """O código do Domínio da empresa: o único, ou, com mais de um, o que tem mais lançamentos no período."""
    cods = item['codigos']
    if len(cods) == 1 or dom is None:
        return cods[0]
    abertos, primeiro, refs, leitura = periodo(item, ate)
    melhor, n_melhor = cods[0], -1
    for c in cods:
        tmp = BASE / '_tmp' / 'quantos.json'
        dom.rodar('quantos', c, (f'{refs[0]}-01', ultimo(ate).isoformat()), tmp, rotulo)
        n = int((_ler(tmp) or [{}])[0].get('lancamentos') or 0)
        if n > n_melhor:
            melhor, n_melhor = c, n
    return melhor


def uma(dom, lista, pos, consultar_dominio=True):
    fila = da_fila(lista)
    item = fila[pos - 1]
    rotulo = rotulo_empresa(pos, len(fila))
    t0 = time.monotonic()
    # o que a rodada anterior deixou sai antes (a empresa que dá erro fica sem arquivo, sem relatório e sem resumo)
    for c in item['codigos']:
        p = BASE / str(c)
        if p.exists():
            for f in list(p.glob('*.csv')) + list(p.glob('*-leiaute.txt')) + [p / 'relatorio.html', p / 'resumo.json']:
                if f.exists():
                    f.unlink()
    codigo = item['codigos'][0]
    if consultar_dominio:
        codigo = escolher_codigo(dom, item, lista['ate'], rotulo)
    else:
        codigo = next((c for c in item['codigos'] if (BASE / str(c) / 'saida' / 'contas.json').exists()), None)
        if codigo is None:
            print(f'{rotulo}: ainda não lida (rode sem o --sem-consultar) — a pasta dela ficou sem arquivo')
            return None
    pasta = BASE / str(codigo)
    pasta.mkdir(parents=True, exist_ok=True)
    if consultar_dominio:
        seg = consultar(dom, codigo, item, lista['ate'], pasta, rotulo)
    else:   # o tempo das consultas da última leitura, gravado com a saída de cada uma
        seg = sum(json.loads(f.read_text(encoding='utf-8')).get('segundos') or 0 for f in (pasta / 'saida').glob('*.json'))
    e = Empresa(item, lista['ate'], pasta, pos, len(fila))
    e.codigo = codigo
    if HON is not None:   # a fila de 08/12: os honorários pelo Conta Azul
        e.ca, e.usar_ca, e.ca_lido_em = honorarios_da_empresa(HON, item), True, HON.get('conta_azul_lido_em')
    e.rodar()
    gravar(e, pos)
    r = e.resumo
    r['segundos_consultas'] = round(seg, 1)
    r['segundos'] = round(time.monotonic() - t0, 1)
    rr = dict(r)
    rr['posicao'], rr['codigo'] = pos, codigo
    (pasta / 'resumo.json').write_text(json.dumps(rr, ensure_ascii=False, indent=1), encoding='utf-8')
    if HON is not None:   # os honorários do Conta Azul: nenhuma contagem por empresa na tela
        print(f'{rotulo}: feita ({r["segundos"]:.0f} s)')
        return e
    print(f'{rotulo}: grupo {r["grupo"]}, {r["situacao"]}, {r["abertos"]} mês(es) aberto(s) · arquivos: '
          + (', '.join(f'{k} {v}' for k, v in r['arquivos'].items()) or 'nenhum')
          + f' · conferir {r["conferir"]} · decisão {r["decisao"]} · prova '
          + (f'{frac((r["prova_taxa"] or 0) * 100)}%' if r['prova_taxa'] is not None else '—')
          + f' · caixa negativo em {r["caixa_negativo_dias"]} dia(s) · {r["segundos"]:.0f} s'
          + (f' · meses: {r["g3"]["meses"]["parece pronto"]} parecem prontos, {r["g3"]["meses"]["falta o extrato"]} '
             f'sem o extrato, {r["g3"]["meses"]["falta outra coisa"]} com outra coisa, '
             f'{r["g3"]["meses"]["sem nada no Domínio"]} sem nada · vem com o extrato {sum(r["g3"]["lista"].values())}'
             if r.get('g3') else ''))
    return e


# ================================================================================================ o índice

def ler_resumos(lista, fila=None):
    out = []
    for pos, item in enumerate(da_fila(lista) if fila is None else fila, 1):
        r = None
        for c in item['codigos']:
            arq = BASE / str(c) / 'resumo.json'
            if arq.exists():
                r = json.loads(arq.read_text(encoding='utf-8'))
                break
        out.append((pos, item, r))
    return out


def dificuldade(r):
    if not r:
        return (9, 9999, 9999, 0)
    return (0 if r.get('arquivos') else 1, r['decisao'], r['conferir'], -(r['prova_taxa'] or 0))


def fila_dos_grupos_1_e_2(lista):
    return [e for e in lista['empresas'] if e.get('grupo') in (1, 2) and e.get('abertos')]


def indice(lista):
    if GRUPO in (3, 4):   # a fila de 10/12: as 68 seguem do lista.json, iguais; o grupo 3 e o 4 vão embaixo
        lista = json.loads((BASE / 'lista.json').read_text(encoding='utf-8'))
    linhas = []
    res = ler_resumos(lista, fila_dos_grupos_1_e_2(lista))
    teste = (TESTE / 'empresa.txt').read_text(encoding='utf-8').strip() if (TESTE / 'empresa.txt').exists() else ''
    for pos, item, r in sorted(res, key=lambda x: dificuldade(x[2])):
        if not r:
            linhas.append([esc(item['codigos'][0]), str(item['grupo']), str(len(item['abertos'])), '—', 'erro ou não rodada',
                           '', '', '', '', '', '', '', ''])
            continue
        mk = [k for k, v in r['marcas'].items() if v]
        linhas.append([
            f'<b>{esc(r["codigo"])}</b>', str(r['grupo']),
            f'{r["abertos"]}' + (f' ({r["abertos_2025"]} de 2025)' if r['abertos_2025'] else ''), esc(r['situacao']),
            ('<b>não importe estes</b>: são a prova (a fila, item 2.1); os da importação são os de <code>teste\\</code>'
             if str(r['codigo']) == teste and r.get('honorarios') != 'Conta Azul'
             else esc('; '.join(f'{k}: {v}' for k, v in r['arquivos'].items()) or 'nenhum')),
            esc(r.get('honorarios') or '—'),
            esc('; '.join(dict.fromkeys(r.get('dominio_textos') or [])) or '—'), str(r['conferir']),
            (str(r['decisao']) + (': ' + esc('; '.join(r.get('decisao_curtos') or [x.split(':')[0] for x in
                                                                              r.get('decisao_textos') or []]))
                                  if r['decisao'] else '')),
            esc('; '.join(r.get('cliente_textos') or []) or '—'),
            (f'{frac(r["prova_taxa"] * 100)}%' if r['prova_taxa'] is not None else '—'),
            esc(', '.join(mk) or '—'), f'<a href="{esc(r["codigo"])}/relatorio.html">abrir</a>'])
    hon_ca = any(r and str(r.get('codigo')) == teste and r.get('honorarios') == 'Conta Azul' for _, _, r in res)
    com_ca = any(r and r.get('hon') for _, _, r in res)
    h = [f'<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>As contabilidades dos grupos 1 e 2'
         f'</title><style>{CSS}</style></head><body><h1>As contabilidades dos grupos 1 e 2</h1>',
         f'<p class="nota">Gerado em {dt.datetime.now().strftime("%d/%m/%Y %H:%M")} pelo contabilidades.py (a fila de '
         f'07/12/2026{" e a de 08/12, com os honorários pelo Conta Azul" if com_ca else ""}), com a lista do sistema de '
         f'{esc(lista.get("recebida_em", "")[:16].replace("T", " "))} (os meses '
         f'abertos até {ref(lista["ate"])}). Só no PC. Nada foi importado nem lançado no Domínio.</p>',
         '<ol>'
         + (f'<li><b>Comece pela empresa do teste</b> ({esc(teste)}): os arquivos dela são os da pasta dela, aqui (com os '
            'honorários do Conta Azul, a fila de 08/12; os de <code>teste\\</code> ficaram só pra comparação), e é nela '
            'que se confirma o leiaute 37 no importador (Utilitários › Importação › Importador). Se o leiaute for outro, '
            'o <code>--leiaute</code> refaz os arquivos de todas as empresas.</li>' if hon_ca else
            f'<li><b>Comece pela empresa do teste</b> ({esc(teste)}): os arquivos dela são os de <code>teste\\</code> '
            '(com os honorários do Conta Azul), e é nela que se confirma o leiaute 37 no importador (Utilitários › '
            'Importação › Importador). Se o leiaute for outro, o <code>--leiaute</code> refaz os arquivos de todas as '
            'empresas.</li>') +
         '<li>Em cada empresa, a ordem do teste: as rotinas no Domínio, as linhas "conferir", a importação, a conferência '
         'dos saldos (o relatório de cada uma diz por onde começar).</li>'
         '<li><b>Depois das rotinas no Domínio, rodar de novo o script da empresa</b> (o Samuel pede ao Claude, que manda '
         'pro PC): os <code>se-nao-…</code> foram montados com o Domínio de antes. Os honorários seguem pelo Conta Azul '
         '(o <code>honorarios.json</code>), se a lista dos meses for a mesma; com outra, peça os honorários de novo '
         '(<code>--honorarios --pedir</code>) e refaça o padrão (<code>--honorarios --padrao</code>).</li></ol>',
         '<p class="nota"><b>O objetivo</b> (o Samuel, 08/12/2026): produtividade e só o crucial. Em cada empresa, o '
         'crucial é o "Por onde começar" do relatório (as rotinas no Domínio, as linhas "conferir", a importação e a '
         'conferência dos saldos) e o que pede decisão. O resto (a leitura, os pontos a ajustar, a prova e o que pedir ao '
         'cliente) é pauta pras reuniões com o cliente: não precisa ser resolvido pra fechar o ano.</p>',
         '<p>Da mais simples pra mais difícil: menos decisões, menos linhas "conferir", a prova mais alta.</p>',
         tf.tabela(['código no Domínio', 'grupo', 'meses abertos', 'situação', 'arquivos (lançamentos)',
                    'honorários', 'rodar no Domínio antes', 'conferir', 'pede decisão', 'pedir ao cliente', 'prova',
                    'marcas', 'relatório'], linhas), '</body></html>']
    extra, n3, n4 = secoes_g3_g4()
    h = h[:-1] + extra + h[-1:]
    (BASE / 'indice.html').write_text('\n'.join(h), encoding='utf-8')
    print(f'índice: {len(linhas)} empresa(s) dos grupos 1 e 2' + (f', {n3} do grupo 3 e {n4} do grupo 4' if extra else '')
          + ', em', BASE / 'indice.html')


def dificuldade_g3(r):
    if not r or not r.get('g3'):
        return (9, 9999, 9999, 9999, 0)
    g = r['g3']
    return (r['decisao'], g['extratos_faltam'], r['conferir'], g['pendentes'], -len(g['prontos']))


def secoes_g3_g4():
    """As seções do índice do grupo 3 e do grupo 4 (a fila de 10/12, item 3), embaixo das 68."""
    arq = BASE / 'lista-grupo3.json'
    if not arq.exists():
        return [], 0, 0
    l3 = json.loads(arq.read_text(encoding='utf-8'))
    das_68 = codigos_das_68()   # a empresa que está entre as 68 não aparece duas vezes
    f3 = [e for e in l3['empresas'] if e.get('grupo') == 3 and e.get('abertos')
          and not {str(c) for c in e['codigos']} & das_68]
    f4 = [e for e in l3['empresas'] if e.get('grupo') == 4 and not {str(c) for c in e['codigos']} & das_68]
    out = [f'<h2>O grupo 3: o extrato importado</h2>',
           '<p><b>No grupo 3 o banco entra pelo extrato, não pelo caixa: comece pelos meses que parecem prontos e pelos '
           'extratos que faltam.</b></p>',
           f'<p class="nota">Pela fila de 10/12/2026, com a lista do sistema de '
           f'{esc(l3.get("recebida_em", "")[:16].replace("T", " "))} (os meses abertos até {ref(l3["ate"])}). O que o '
           'passado pagava ou recebia pelo banco não foi gerado: vem com o extrato (a lista em cada relatório). Da mais '
           'simples pra mais difícil.</p>']
    linhas = []
    for pos, item, r in sorted(ler_resumos(l3, f3), key=lambda x: dificuldade_g3(x[2])):
        if not r or not r.get('g3'):
            linhas.append([esc(item['codigos'][0]), str(item['grupo']), str(len(item['abertos'])), '—',
                           'erro ou não rodada'] + [''] * 11)
            continue
        g = r['g3']
        mk = [k for k, v in r['marcas'].items() if v]
        linhas.append([
            f'<b>{esc(r["codigo"])}</b>', str(r['grupo']),
            f'{r["abertos"]}' + (f' ({r["abertos_2025"]} de 2025)' if r['abertos_2025'] else ''), esc(r['situacao']),
            esc('; '.join(f'{k}: {v}' for k, v in r['arquivos'].items()) or 'nenhum'),
            esc(r.get('honorarios') or '—'),
            esc('; '.join(dict.fromkeys(r.get('dominio_textos') or [])) or '—'), str(r['conferir']),
            (str(r['decisao']) + (': ' + esc('; '.join(r.get('decisao_curtos') or [])) if r['decisao'] else '')),
            esc('; '.join(r.get('cliente_textos') or []) or '—'),
            (f'{frac(r["prova_taxa"] * 100)}%' if r['prova_taxa'] is not None else '—'),
            esc(', '.join(mk) or '—'),
            esc(f'{len(g["prontos"])}: ' + ', '.join(ref(m) for m in g['prontos']) if g['prontos'] else '0'),
            esc(f'{g["extratos_faltam"]} conta(s)' + (f', desde {tf.br(dia(g["extratos_desde"]))}'
                                                       if g['extratos_desde'] else '') if g['extratos_faltam'] else '0'),
            esc(str(g['pendentes']) + (f' (desde {tf.br(dia(g["pendentes_desde"]))})' if g['pendentes_desde'] else '')),
            f'<a href="{esc(r["codigo"])}/relatorio.html">abrir</a>'])
    out.append(tf.tabela(['código no Domínio', 'grupo', 'meses abertos', 'situação', 'arquivos (lançamentos)',
                          'honorários', 'rodar no Domínio antes', 'conferir', 'pede decisão', 'pedir ao cliente', 'prova',
                          'marcas', 'meses que parecem prontos', 'extratos que faltam', 'linhas do extrato sem lançamento',
                          'relatório'], linhas))
    l4 = []
    for pos, item, r in ler_resumos(l3, f4):
        if not r or not r.get('g4'):
            l4.append([esc(item['codigos'][0]), str(len(item.get('abertos') or [])), 'erro ou não rodada', ''])
            continue
        l4.append([f'<b>{esc(r["codigo"])}</b>', str(r['abertos']), esc(r['g4']['texto']),
                   f'<a href="{esc(r["codigo"])}/relatorio.html">abrir</a>'])
    if f4:
        out += ['<h2>O grupo 4: sem a foto do andamento no Domínio</h2>',
                tf.tabela(['código no Domínio', 'meses abertos', 'o que o Domínio tem', 'relatório'], l4)]
    return out, len(f3), len(f4)


# ================================================================================================ o grupo 4 (10/12)

def uma_g4(dom, lista, pos, consultar_dominio=True):
    """O grupo 4 (a fila de 10/12, item 4): uma consulta só de contagem, de todo o tempo, de cada código da empresa, e
    um relatório curto (o que o Domínio tem dela, ou que a contabilidade dela não está no Domínio neste código). Sem
    arquivo."""
    fila = da_fila(lista)
    item = fila[pos - 1]
    rotulo = rotulo_empresa(pos, len(fila))
    pasta = BASE / str(item['codigos'][0])
    pasta.mkdir(parents=True, exist_ok=True)
    for f in (pasta / 'relatorio.html', pasta / 'resumo.json'):
        if f.exists():
            f.unlink()
    saida = pasta / 'saida'
    arqs_g4 = [saida / f'g4_{i}.json' for i in range(1, len(item['codigos']) + 1)]
    if consultar_dominio:   # a leitura de antes sai (um código que saiu da lista, ou uma leitura que parou no meio)
        if saida.exists():
            for f in saida.glob('g4_*.json'):
                f.unlink()
    elif not all(f.exists() for f in arqs_g4):
        print(f'{rotulo}: ainda não lida (rode sem o --sem-consultar) — a pasta dela ficou sem relatório')
        return None
    por_codigo = []
    for i, c in enumerate(item['codigos'], 1):
        arq = arqs_g4[i - 1]
        if consultar_dominio:
            dom.rodar('g4', c, (), arq, rotulo)
        por_codigo.append((c, _ler(arq) or []))
    tot = collections.Counter()
    anos, dias = collections.Counter(), []
    for c, rs in por_codigo:
        for r in rs:
            tot[r['o_que']] += int(r['quantos'] or 0)
            if r['o_que'] == 'lancamentos':
                anos[str(r['ano'])] += int(r['quantos'] or 0)
                dias += [x for x in (r.get('primeiro_dia'), r.get('ultimo_dia')) if x]
    nada = not any(tot.values())
    if nada:
        texto = 'a contabilidade desta empresa não está no Domínio neste código: nenhum lançamento, nota ou folha em todo o tempo'
    else:
        partes = []
        if tot['lancamentos']:
            partes.append(f'{tot["lancamentos"]} lançamento(s), de {tf.br(dia(min(dias)))} a {tf.br(dia(max(dias)))} ('
                          + ', '.join(f'{a}: {n}' for a, n in sorted(anos.items())) + ')')
        else:
            partes.append('nenhum lançamento contábil')
        notas = tot['notas_saida'] + tot['notas_servico'] + tot['notas_entrada']
        partes.append(f'{notas} nota(s)' if notas else 'nenhuma nota')
        partes.append(f'a folha calculada ({tot["folha"]} linha(s) de cálculo)' if tot['folha'] else 'sem folha')
        texto = '; '.join(partes)
    h = [f'<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Contabilidade — grupo 4, empresa {pos}'
         f'</title><style>{CSS}</style></head><body>',
         f'<h1>A empresa {esc(item["codigos"][0])} no Domínio (o grupo 4)</h1>',
         f'<p class="nota">Gerado em {dt.datetime.now().strftime("%d/%m/%Y %H:%M")} pelo contabilidades.py (a fila de '
         f'10/12/2026, item 4). Só no PC do escritório. O grupo 4: o sistema não tem a foto do andamento desta empresa no '
         f'Domínio. {len(item.get("abertos") or [])} mês(es) aberto(s) no Controle. Só contagens, de todo o tempo; nenhum '
         'arquivo.</p>', f'<p><b>{esc(texto)}</b>.</p>']
    for c, rs in por_codigo:
        h.append(f'<h3>O código {esc(c)}</h3>' + (tf.tabela(
            ['o quê', 'ano', 'origem', 'quantos', 'primeiro dia', 'último dia'],
            [[esc(r['o_que']), esc(r['ano']), esc(r['origem'] if r['origem'] is not None else ''), esc(r['quantos']),
              esc(tf.br(dia(r['primeiro_dia'])) if r.get('primeiro_dia') else ''),
              esc(tf.br(dia(r['ultimo_dia'])) if r.get('ultimo_dia') else '')] for r in rs]) if rs else
            '<p>Nada.</p>'))
    h.append('</body></html>')
    (pasta / 'relatorio.html').write_text('\n'.join(h), encoding='utf-8')
    r = {'grupo': 4, 'codigo': item['codigos'][0], 'posicao': pos, 'abertos': len(item.get('abertos') or []),
         'g4': {'nada': nada, 'texto': texto, 'lancamentos': tot['lancamentos'],
                'notas': tot['notas_saida'] + tot['notas_servico'] + tot['notas_entrada'], 'folha': tot['folha'],
                'codigos': len(item['codigos'])}}
    (pasta / 'resumo.json').write_text(json.dumps(r, ensure_ascii=False, indent=1), encoding='utf-8')
    print(f'{rotulo}: ' + ('nada no Domínio em todo o tempo' if nada else 'com lançamento, nota ou folha no Domínio'))


def escolher_g3(lista):
    """As duas do grupo 3 de jeitos diferentes (a fila de 10/12, 2.2): a de mais meses abertos e uma só com o último
    mês. Só as posições."""
    fila = da_fila(lista)
    mais = max(range(len(fila)), key=lambda i: (len(fila[i]['abertos']), -i))
    so = next((i for i, e in enumerate(fila) if e['abertos'] == [lista['ate']]), None)
    print(f'a de mais meses abertos: a {mais + 1}ª do grupo 3 ({len(fila[mais]["abertos"])} meses)')
    print(f'uma só com {ref(lista["ate"])}: ' + (f'a {so + 1}ª do grupo 3' if so is not None else 'nenhuma'))


def resumo_g3(lista):
    """As contagens do grupo 3, de todas juntas (pro DUVIDAS): nada de empresa."""
    res = [r for _, _, r in ler_resumos(lista) if r and r.get('g3')]
    c = collections.Counter
    print(f'empresas com resumo: {len(res)} de {len(da_fila(lista))}')
    print('por situação:', dict(c(r['situacao'] for r in res)), '· Simples:', sum(1 for r in res if r['simples']),
          '· Presumido (ou Real):', sum(1 for r in res if r.get('presumido')), '· com o Integra:',
          sum(1 for r in res if r['integra']), '· com funcionário:', sum(1 for r in res if r.get('funcionarios')))
    meses = c()
    for r in res:
        meses.update(r['g3']['meses'])
    print('os meses abertos:', dict(meses), '· empresas com mês que parece pronto:',
          sum(1 for r in res if r['g3']['prontos']))
    print('as contas de banco:', sum(r['g3']['contas'] for r in res), '· com extrato no período:',
          sum(r['g3']['contas_extrato'] for r in res), '· sem extrato:', sum(r['g3']['contas_sem_extrato'] for r in res),
          '· empresas com conta sem extrato:', sum(1 for r in res if r['g3']['contas_sem_extrato']))
    print('os extratos que faltam:', sum(r['g3']['extratos_faltam'] for r in res), 'conta(s), em',
          sum(1 for r in res if r['g3']['extratos_faltam']), 'empresa(s); desde (o mês):',
          dict(sorted(c(m for r in res for m in r['g3']['faltam_desde_meses']).items())),
          '· meses sem linha nenhuma do extrato:', sum(r['g3']['buracos'] for r in res),
          '· contas sem movimento no último mês (a confirmar se encerradas):',
          sum(r['g3'].get('extratos_parados', 0) for r in res))
    print('as linhas do extrato sem lançamento:', sum(r['g3']['pendentes'] for r in res), 'em',
          sum(r['g3']['pendentes_contas'] for r in res), 'conta(s) de', sum(1 for r in res if r['g3']['pendentes']),
          'empresa(s); a mais antiga por ano:',
          dict(c((r['g3']['pendentes_desde'] or '')[:4] for r in res if r['g3']['pendentes_desde'])))
    cam, emp = c(), c()
    for r in res:
        for k, n in r['g3']['caminhos'].items():
            cam[k] += n
            emp[k] += 1
    print('os caminhos (tipo · caminho (de onde)): quantas contas, em quantas empresas:')
    for k, n in sorted(cam.items()):
        print('  ', k, n, emp[k])
    res_ = c()
    for r in res:
        res_.update(r['g3']['resultado'])
    print('o que aconteceu com cada lançamento pelo caixa (tipo · resultado):')
    for k, n in sorted(res_.items()):
        print('  ', k, n)
    lista_ = c()
    for r in res:
        lista_.update(r['g3']['lista'])
    print('vem com o extrato, por tipo:', dict(lista_), '· já numa linha sem lançamento:',
          sum(r['g3']['lista_pendente'] for r in res), '· com o extrato do mês já no Domínio:',
          sum(r['g3']['lista_coberto'] for r in res))
    pend_ = c()
    outra_ = c()
    onde_ = c()
    for r in res:
        pend_.update(r['g3']['pendente'])
        outra_.update(r['g3']['outra'])
        onde_.update(r['g3']['outra_onde'])
    print('numa linha do extrato sem lançamento (não gerado), por tipo:', dict(pend_),
          '· os honorários sem a conta (na lista ou numa linha sem lançamento):',
          sum(r['g3'].get('lista_sem_conta', 0) for r in res), 'em',
          sum(1 for r in res if r['g3'].get('lista_sem_conta')), 'empresa(s)')
    print('a guia noutra conta, por tipo:', dict(outra_), '· onde:', dict(onde_),
          '· já na conta do imposto, com outra divisão:', sum(r['g3'].get('na_conta', 0) for r in res))
    print('o ponto 13: empresas', sum(1 for r in res if r['g3']['meses13']), '· conta × mês',
          sum(r['g3']['meses13'] for r in res), '· provável dobro', sum(r['g3']['dobro13'] for r in res))
    print('o fim do extrato pelo último dia útil (conta × mês):', sum(r['g3'].get('pelo_util', 0) for r in res),
          '· o serviço do sócio na lista ou numa linha sem lançamento:', sum(r['g3'].get('socio_lista', 0) for r in res))
    pts = c()
    for r in res:
        pts.update(r['pontos'])
    print('os pontos a ajustar (em quantas empresas):', dict(sorted(pts.items())))
    arqs, tipos = c(), c()
    for r in res:
        arqs.update({k: 1 for k in r['arquivos']})
        tipos.update(r['tipos'])
    print('empresas com cada arquivo:', dict(arqs), '· lançamentos por tipo:', dict(tipos),
          '· sem arquivo:', sum(1 for r in res if not r['arquivos']))
    print('conferir:', sum(r['conferir'] for r in res), '· decisões:', sum(r['decisao'] for r in res))
    dec = c()
    for r in res:
        dec.update(x for x in r.get('decisao_curtos') or [])
    for k, n in dec.most_common():
        print('  ', re.sub(r'\d', '#', k)[:110], n)
    tx = [r['prova_taxa'] for r in res if r['prova_taxa'] is not None]
    print('a prova:', len(tx), 'empresas · acima de 80%:', sum(1 for x in tx if x > 0.8), '· 50 a 80%:',
          sum(1 for x in tx if 0.5 <= x <= 0.8), '· abaixo de 50%:', sum(1 for x in tx if x < 0.5),
          '· sem prova por nada pelo caixa:', sum(1 for r in res if r['g3']['sem_prova']))
    print('os honorários: com a provisão no passado', sum(1 for r in res if r['g3']['hon_prov']), '· sem',
          sum(1 for r in res if r['g3']['hon_prov'] is False), '· fonte:', dict(c(r.get('honorarios') for r in res)))
    mk = c()
    for r in res:
        mk.update(k for k, v in r['marcas'].items() if v)
    print('as marcas:', dict(mk), '· a mensagem pro cliente:', sum(1 for r in res if r['g3']['mensagem']))
    print('o tempo (s): mediana das consultas',
          sorted(r.get('segundos_consultas') or 0 for r in res)[len(res) // 2] if res else 0,
          '· a maior', max((r.get('segundos_consultas') or 0 for r in res), default=0))


def resumo_g4(lista):
    res = [r for _, _, r in ler_resumos(lista) if r and r.get('g4')]
    print(f'empresas do grupo 4 com resumo: {len(res)} de {len(da_fila(lista))} · sem nada em todo o tempo:',
          sum(1 for r in res if r['g4']['nada']), '· com lançamento:', sum(1 for r in res if r['g4']['lancamentos']),
          '· com nota:', sum(1 for r in res if r['g4']['notas']), '· com folha:', sum(1 for r in res if r['g4']['folha']))


# ================================================================================================ a tela: resumo e estrutura

def resumo_geral(lista):
    res = [r for _, _, r in ler_resumos(lista) if r]
    c = collections.Counter
    print(f'empresas com resumo: {len(res)} de {len(da_fila(lista))}')
    print('por grupo e situação:', dict(c((r['grupo'], r['situacao']) for r in res)))
    print('Simples:', sum(1 for r in res if r['simples']), '· Presumido (ou Real):',
          sum(1 for r in res if r.get('presumido')), '· outras (sem DAS nem IRPJ):',
          sum(1 for r in res if not r['simples'] and not r.get('presumido')),
          '· com o Integra:', sum(1 for r in res if r['integra']),
          '· com funcionário:', sum(1 for r in res if r.get('funcionarios')))
    arqs = c()
    tipos = c()
    for r in res:
        arqs.update({k: 1 for k in r['arquivos']})
        tipos.update(r['tipos'])
    print('empresas com cada arquivo:', dict(arqs))
    print('lançamentos por tipo (todas):', dict(tipos))
    print('lançamentos por arquivo (todas):', dict(sum((c(r['arquivos']) for r in res), c())))
    print('sem arquivo nenhum:', sum(1 for r in res if not r['arquivos']))
    tx = [r['prova_taxa'] for r in res if r['prova_taxa'] is not None]
    print('prova: acima de 80%', sum(1 for x in tx if x > 0.8), '· de 50 a 80%', sum(1 for x in tx if 0.5 <= x <= 0.8),
          '· abaixo de 50%', sum(1 for x in tx if x < 0.5), '· sem prova', len(res) - len(tx))
    print('prova somada:', dict(sum((c(r['prova']) for r in res), c())))
    pontos = c()
    for r in res:
        pontos.update(r['pontos'])
    print('pontos a ajustar (em quantas empresas cada um):', dict(sorted(pontos.items())))
    dec = c()
    for r in res:
        for x in r['decisao_textos']:
            dec[re.sub(r'#+', '#', x.split(':')[0])[:60]] += 1
    print('pede decisão, por tipo:', dict(dec.most_common(20)))
    mk = c()
    for r in res:
        mk.update(k for k, v in r['marcas'].items() if v)
    print('marcas:', dict(mk))
    print('linhas conferir (todas):', sum(r['conferir'] for r in res), '· decisões (todas):', sum(r['decisao'] for r in res))
    print('meses sem nada:', sum(r['sem_nada'] for r in res), 'em', sum(1 for r in res if r['sem_nada']), 'empresas ·',
          'meses com lançamento do contador:', sum(r['com_contador'] for r in res), 'em',
          sum(1 for r in res if r['com_contador']), 'empresas')
    print('caixa negativo em algum dia:', sum(1 for r in res if r['caixa_negativo_dias']), 'empresas')
    print('dobro com o Domínio:', sum(v[0] for r in res for v in r['dobro'].values()), '· repetidos dentro:',
          sum(v[1] for r in res for v in r['dobro'].values()), '· entre arquivos:', sum(r['dobro_entre'] for r in res),
          '· guias que o Domínio já tinha:', sum(r.get('guias_ja', 0) for r in res))
    seg = [r.get('segundos_consultas', 0) for r in res if r.get('segundos_consultas')]
    if seg:
        print(f'tempo das consultas por empresa: mediana {sorted(seg)[len(seg) // 2]:.0f} s, maior {max(seg):.0f} s, '
              f'total {sum(seg) / 60:.0f} min')
    seg = [r.get('segundos', 0) for r in res]
    print(f'tempo de montar (sem consultar): total {sum(seg):.0f} s')
    print('guias do passado que faltavam no contador e estão no Domínio por outro caminho:',
          sum(r.get('guias_passado_ja', 0) for r in res), '· lançamentos iguais no par, dia e valor de guias diferentes:',
          sum(r.get('iguais_diferentes', 0) for r in res), 'em', sum(1 for r in res if r.get('iguais_diferentes')),
          'empresas')


def resumo_honorarios(lista):
    """Os totais de todas juntas pro DUVIDAS da fila de 08/12: nada por empresa, nenhum valor nem dia. Com a fila
    incompleta, só quantas foram refeitas: com poucas empresas, os "totais" seriam os de cada uma."""
    fila = da_fila(lista)
    res = [(pos, r) for pos, _, r in ler_resumos(lista) if r]
    com = [(pos, r) for pos, r in res if r.get('hon')]
    inteira = len(com) == len(fila)
    antes = json.loads((BASE / 'antes-honorarios.json').read_text(encoding='utf-8')) \
        if (BASE / 'antes-honorarios.json').exists() else {}
    c = collections.Counter
    print(f'empresas com o resumo da fila de 08/12: {len(com)} de {len(fila)}'
          + ('' if inteira else ' — a fila não está inteira: os totais só com todas refeitas'))
    if not inteira:
        return
    print('como foram ligadas:', dict(c(r['hon']['como'] if r['hon']['como'] in ('id', 'nome') else 'sem (ou ambígua)'
                                       for _, r in com)))
    lig = [(pos, r) for pos, r in com if r['hon']['como'] in ('id', 'nome')]
    print('o passado (as ligadas):', dict(c(r['hon']['modo'] or 'sem lançamento no período' for _, r in lig)))
    conf = c()
    for _, r in lig:
        h = r['hon']
        if not h['modo']:
            conf['sem lançamento no período'] += 1
        elif h['modo'] in ('sem passado', MODO_PADRAO):
            conf['sem passado de honorários'] += 1
        elif not h['comp'] and h.get('so_dominio'):
            conf['o Domínio tem e o Conta Azul não (a ligação não fecha)'] += 1
        elif not h['comp']:
            conf['sem mês comparável'] += 1
        elif h['bate'] * 2 >= h['comp']:
            conf['bateu em metade ou mais'] += 1
        else:
            conf['bateu em menos da metade'] += 1
    print('a conferência com o passado (as ligadas):', dict(conf))
    print('os honorários dos arquivos:', dict(c(r['honorarios'] for _, r in com)))
    lin = c()
    for _, r in com:
        lin.update(r['hon']['linhas'])
    print('as linhas:', dict(lin), '· lançamentos de honorários:', sum(r['hon']['lotes'] for _, r in com),
          '(dos quais do padrão, nas que voltaram pra ele:', sum(r['hon']['lotes'] for _, r in com
                                                                if r['honorarios'] == 'padrão'), ')')
    print('as linhas "conferir" de honorários do padrão (nas que voltaram pra ele):',
          sum(r['hon']['conferir'] for _, r in com if r['honorarios'] == 'padrão'))
    soma = lambda k: sum(r['hon'].get(k) or 0 for _, r in com)
    nl = c()
    for _, r in com:
        nl.update(r['hon']['nao_lancado'])
    sm = c()
    for _, r in com:
        sm.update(r['hon'].get('socio_motivos') or {})
    print('o serviço pessoal do sócio (a fila de 08/12 do sócio): empresas com o socio.csv',
          sum(1 for _, r in res if (r.get('arquivos') or {}).get('socio.csv')), '· lançamentos nele',
          sum((r.get('arquivos') or {}).get('socio.csv', 0) for _, r in res), '· os pagamentos, por situação:', dict(sm),
          '· das com 2 ou mais despesas "divers" sem a escolha pela regra de antes (com pagamento do sócio ou não), com o '
          'plano de outra estrutura:',
          sum(1 for _, r in com if r['hon'].get('socio_outra_estrutura')))
    pad = [(pos, r) for pos, r in com if r['hon'].get('padrao')]
    if pad:   # a fila de 10/12: a conta do padrão nas que pediam a conta da despesa
        ent = [r for _, r in pad if r['hon']['padrao'] == 'entrou']
        lp = c()
        for r in ent:
            lp.update(r['hon']['linhas'])
        sp = lambda k: sum(r['hon'].get(k) or 0 for r in ent)
        print(f'a conta do padrão das outras (a fila de 10/12): {len(pad)} pediam a conta · entraram {len(ent)} · seguem com '
              'a decisão:', dict(c(r['hon']['padrao'] for _, r in pad if r['hon']['padrao'] != 'entrou')),
              '· empresas com o honorarios.csv', sum(1 for r in ent if r['arquivos'].get('honorarios.csv')),
              '· lançamentos nele', sum(r['arquivos'].get('honorarios.csv', 0) for r in ent), '· as linhas:', dict(lp))
        print('  nessas, não entrou:', {k: sp(k) for k in (
            'dobro', 'sem_saldo', 'sem_mensal', 'pulados', 'sem_juros', 'adiantado_depois', 'incompletos', 'perdidas',
            'depois') if sp(k)}, '· em aberto (meses):', sp('em_aberto'), '· pagos depois do período (meses):',
              sp('pago_depois'), '· com outro valor no Domínio (entrou, marcado):', sp('outro_valor'),
              '· meses com honorários noutro par de contas:', sp('noutro_par'), '· linhas com o mesmo valor:',
              sp('noutro_igual'))
    print('sem o passado, com a conta única e sem a provisão (08/12):',
          sum(1 for _, r in com if r['hon']['modo'] == 'sem passado' and not r['hon']['sem_conta']), 'empresa(s), das quais',
          sum(1 for _, r in com if r['hon']['modo'] == 'sem passado' and not r['hon']['sem_conta'] and r['hon']['lotes']),
          'com linhas')
    print('não entrou: perdidas', soma('perdidas'), '· não lançado', dict(nl), '· o pessoal pago nos meses abertos',
          soma('pessoal_pago'), '· em dobro com o Domínio', soma('dobro'), '· o par no mês com outro valor (entrou, '
          'marcado)', soma('outro_valor'), '· de mês fechado sem o saldo', soma('sem_saldo'), '· sem a conta de juros',
          soma('sem_juros'), '· adiantado de depois do período', soma('adiantado_depois'), '· pagos num mês fechado '
          '(despesa do passado)', soma('fechado_direto'))
    print('em aberto no Conta Azul (meses):', soma('em_aberto'), '· pagos depois do período (meses):', soma('pago_depois'),
          '· meses abertos sem a mensalidade:', soma('sem_mensal'), '· duas mensalidades no mês:', soma('duas'),
          '· nos meses sem nada (não entrou):', soma('pulados'), '· empresas sem a conta de despesa (decisão):',
          sum(1 for _, r in com if r['hon']['sem_conta']), '· o passado provisionava o adicional ou o extra:',
          sum(1 for _, r in com if r['hon']['provisionava']))
    nla = c()
    for _, r in com:
        nla.update(r['hon'].get('nao_lancado_aberto') or {})
    print('o não lançado em aberto (uma por parcela; o resto é um por pagamento):', dict(nla))
    dec = c()
    for _, r in com:
        dec.update(r['hon'].get('decisoes') or {})
    print('as empresas com cada decisão dos honorários:', dict(dec), '· sem caixa no plano:',
          sum(1 for _, r in com if r['hon'].get('sem_caixa')))
    print('as mensalidades com a competência recuada (a do mês do vencimento):', soma('recuadas'),
          '· as parcelas cujos pagamentos não somam o pago:', soma('incompletos'),
          '· meses com a despesa paga direto já no Domínio (provisão marcada):', soma('desp_direta'))
    print('as linhas "conferir" de honorários agora:', soma('conferir'))
    ca, cd = sum(a.get('conferir') or 0 for a in antes.values()), sum(r['conferir'] for _, r in res)
    da, dd = sum(a.get('decisao') or 0 for a in antes.values()), sum(r['decisao'] for _, r in res)
    ha = sum((a.get('tipos') or {}).get('honorarios', 0) for a in antes.values())
    hd = sum((r.get('tipos') or {}).get('honorarios', 0) for _, r in res)
    print(f'as linhas "conferir" de todas: em 07/12 {ca} · agora {cd}; as decisões: em 07/12 {da} · agora {dd}; os '
          f'lançamentos de honorários: em 07/12 {ha} · agora {hd}')
    print('o caixa negativo em algum dia (empresas), agora:', sum(1 for _, r in res if r['caixa_negativo_dias']),
          '(em 07/12, 17: o DUVIDAS de lá)')
    print('o tempo:', round(sum(r.get('segundos') or 0 for _, r in com), 1), 's')


def estrutura(e):
    """O que vai em cada arquivo, sem nada da empresa: o mês, as contas pelo grupo, o histórico e a regra sem datas,
    a marca, o mês a que se refere e o lote. Nenhum valor, nenhum dia."""
    d = e.d
    sem_dia = lambda s: re.sub(r'\b\d{2}/\d{2}/\d{4}\b', 'dd/mm/aaaa', str(s))
    fora = (lambda l: e.usar_ca and l.tipo in ('honorarios', 'socio'))   # o financeiro do escritório: nunca na tela
    for a in e.arquivos():
        if a is e.hon_pad:   # ele só existe em quem ficou com o par do padrão: pela posição, diria o financeiro do escritório
            continue
        ls = [l for l in a.linhas if not fora(l)]
        print(f'== {a.nome}: {len({(l.lote or id(l)) for l in ls})} lançamentos, {len(ls)} linhas'
              + (' (os honorários do Conta Azul ficam de fora: só no relatório do PC)'
                 if a in (e.final, e.socio) and e.usar_ca
                 else ''))
        for l in ls:
            print('  ', ref(l.mes), '|', d.grupo(l.debito) if l.debito else '-', '|',
                  d.grupo(l.credito) if l.credito else '-', '| valor # |', sem_dia(l.historico), '|', sem_dia(l.regra),
                  '|', sem_dia(l.conferir), '| do mês', ref(l.do_mes), '| lote', l.lote or '-', '|', l.tipo)


# ================================================================================================ a escolha e o teste

def escolher(lista):
    """As quatro de jeitos diferentes (a fila, item 2.2), pela lista e pelo que leu: a posição de cada uma."""
    res = ler_resumos(lista)
    teste = (TESTE / 'empresa.txt').read_text(encoding='utf-8').strip() if (TESTE / 'empresa.txt').exists() else ''
    cand = {'grupo 1 com passado e funcionário': None, 'grupo 1 nova': None, 'grupo 2 com 2025 aberto': None,
            'Lucro Presumido': None}
    for pos, item, r in res:
        if not r or str(r.get('codigo')) == teste or not r['arquivos']:   # a que não tem arquivo não mostra nada
            continue
        if r['grupo'] == 1 and r['situacao'] == 'com passado' and r.get('funcionarios') and not cand['grupo 1 com passado e funcionário']:
            cand['grupo 1 com passado e funcionário'] = pos
        elif r['grupo'] == 1 and r['situacao'] == 'nova' and not cand['grupo 1 nova']:
            cand['grupo 1 nova'] = pos
        elif r['grupo'] == 2 and r['abertos_2025'] and not cand['grupo 2 com 2025 aberto']:
            cand['grupo 2 com 2025 aberto'] = pos
        elif r.get('presumido') and not cand['Lucro Presumido']:
            cand['Lucro Presumido'] = pos
    for k, v in cand.items():
        print(f'{k}: empresa {v}' if v else f'{k}: nenhuma')
    return cand


def escolher_honorarios(lista):
    """As quatro de jeitos diferentes da fila de 08/12 (item 2.2), refeitas na memória, sem gravar: a posição de cada
    uma (pelo id com passado, pelo nome, com parcela em aberto, sem passado)."""
    teste = (TESTE / 'empresa.txt').read_text(encoding='utf-8').strip() if (TESTE / 'empresa.txt').exists() else ''
    cand = {'pelo id, com passado': None, 'pelo nome': None, 'com parcela em aberto': None, 'sem passado': None}
    usadas = set()
    infos = []
    for pos, item in enumerate(da_fila(lista), 1):
        cod = next((c for c in item['codigos'] if (BASE / str(c) / 'saida' / 'contas.json').exists()), None)
        if not cod or str(cod) == teste:
            continue
        e = Empresa(item, lista['ate'], BASE / str(cod), pos, None)
        e.codigo = cod
        e.ca, e.usar_ca, e.ca_lido_em = honorarios_da_empresa(HON, item), True, HON.get('conta_azul_lido_em')
        try:
            e.rodar()
        except Exception:
            continue
        H = e.hon
        if H.get('fonte') != 'Conta Azul' or not e.hon_gerado:
            continue
        infos.append((pos, H))
    for k, f in (('com parcela em aberto', lambda H: H['em_aberto']),
                 ('pelo nome', lambda H: H['como'] == 'nome' and H['modo'] == 'provisão'),
                 ('sem passado', lambda H: H['modo'] == 'sem passado' and H['como'] == 'id'),
                 ('pelo id, com passado', lambda H: H['como'] == 'id' and H['modo'] == 'provisão' and H['comp'])):
        for pos, H in infos:
            if pos not in usadas and f(H):
                cand[k] = pos
                usadas.add(pos)
                break
    (BASE / 'escolha-honorarios.json').write_text(json.dumps(cand, ensure_ascii=False, indent=1), encoding='utf-8')
    achadas = sorted(v for v in cand.values() if v)
    print(f'as quatro de jeitos diferentes (item 2.2): {len(achadas)} de 4 achadas — as posições ficam no PC, em '
          f'{BASE / "escolha-honorarios.json"}')
    return cand


def comparar_teste(lista):
    """A empresa do teste (a pasta dela aqui) contra os arquivos de teste\\ (26/11): pela chave do par, do dia e do
    valor. Só contagens."""
    cod = (TESTE / 'empresa.txt').read_text(encoding='utf-8').strip()
    aqui = BASE / cod

    def chaves(arqs):
        out = collections.Counter()
        for a in arqs:
            if not a.exists():
                continue
            with open(a, encoding='utf-8-sig', newline='') as f:
                for r in csv.DictReader(f, delimiter=';'):
                    out[(r['conta_debito'], r['conta_credito'], r['data'], r['valor'])] += 1
        return out

    pares = [('o que sempre entra', [TESTE / 'arquivo-final.csv'], [aqui / 'arquivo.csv']),
             ('a provisão (se-nao-apurar)', [TESTE / 'se-nao-apurar-das.csv'], [aqui / 'se-nao-apurar.csv']),
             ('a folha (se-nao-folha)', [TESTE / 'se-nao-integrar-pro-labore.csv'], [aqui / 'se-nao-folha.csv']),
             ('os fornecedores', [TESTE / 'se-nao-integrar-fornecedores.csv'], [aqui / 'se-nao-fornecedores.csv'])]
    def bate(ca, cb):   # com os honorários do Conta Azul: só se bate, sem as contagens da empresa
        return 'iguais ao teste' if ca == cb else f'{sum((ca - cb).values()) + sum((cb - ca).values())} diferença(s)'
    for nome, a, b in pares:
        ca, cb = chaves(a), chaves(b)
        if HON is not None:
            print(f'{nome}: {bate(ca, cb)}')
            continue
        print(f'{nome}: no teste {sum(ca.values())} · aqui {sum(cb.values())} · iguais (o par, o dia e o valor) '
              f'{sum((ca & cb).values())} · só no teste {sum((ca - cb).values())} · só aqui {sum((cb - ca).values())}')
    # o que difere, pelo histórico (sem valor nem dia)
    def por_hist(arq):
        out = collections.Counter()
        if arq.exists():
            with open(arq, encoding='utf-8-sig', newline='') as f:
                for r in csv.DictReader(f, delimiter=';'):
                    h = re.sub(r'\b\d{2}/\d{4}\b', 'MM/AAAA', re.sub(r'\(PAGO EM [^)]*\)', '(PAGO EM …)', r['historico']))
                    out[(h, (r['conta_debito'], r['conta_credito'], r['data'], r['valor']))] += 1
        return out
    a, b = por_hist(TESTE / 'arquivo-final.csv'), por_hist(aqui / 'arquivo.csv')
    so_a = collections.Counter(h for (h, k), n in a.items() if (h, k) not in b for _ in range(n))
    so_b = collections.Counter(h for (h, k), n in b.items() if (h, k) not in a for _ in range(n))
    if HON is None:
        print('só no teste, por histórico:', dict(so_a))
        print('só aqui, por histórico:', dict(so_b))
    else:
        print('o que difere, pelo histórico:', ', '.join(sorted(set(so_a) | set(so_b))) or 'nada')
    # a fila de 08/12: os honorários, pelo par, o dia e o valor, por tipo de linha (só contagens)
    def honorarios(arq):
        out = collections.defaultdict(collections.Counter)
        if arq.exists():
            with open(arq, encoding='utf-8-sig', newline='') as f:
                for r in csv.DictReader(f, delimiter=';'):
                    h = r['historico']
                    k = ('pagamento' if h.startswith('PAGAMENTO HONORARIOS') else 'provisão' if
                         h.startswith('HONORARIOS CONTABEIS') else 'adicional' if h.startswith('HONORARIO ADICIONAL')
                         else 'extra' if h.startswith('SERVICOS CONTABEIS EXTRAS') else None)
                    if k:
                        out[k][(r['conta_debito'], r['conta_credito'], r['data'], r['valor'], h)] += 1
        return out
    ht, ha = honorarios(TESTE / 'arquivo-final.csv'), honorarios(aqui / 'arquivo.csv')
    for k in ('provisão', 'pagamento', 'adicional', 'extra'):
        ca, cb = ht.get(k, collections.Counter()), ha.get(k, collections.Counter())
        if HON is not None:
            print(f'os honorários, {k} (o par, o dia, o valor e o histórico): ' + (
                'iguais ao teste' if ca == cb else f'{sum((ca - cb).values())} só no teste · '
                                                   f'{sum((cb - ca).values())} só aqui'))
            continue
        print(f'os honorários, {k}: no teste {sum(ca.values())} · aqui {sum(cb.values())} · iguais (o par, o dia, o '
              f'valor e o histórico) {sum((ca & cb).values())}')
    # a fila de 08/12 do sócio: o extra marcado "conferir" no teste está no socio.csv daqui, no dia e no valor de lá
    ext = {(r['data'], r['valor']) for r in _linhas_csv(TESTE / 'arquivo-final.csv')
           if r['historico'].startswith('SERVICOS CONTABEIS EXTRAS') and r['conferir']}
    soc = {(r['data'], r['valor']) for r in _linhas_csv(aqui / 'socio.csv')
           if r['historico'] == 'SERVICO PESSOAL DO SOCIO PAGO PELA EMPRESA'}
    print('o socio.csv tem a linha do extra marcado "conferir" no teste (o dia e o valor de lá): '
          + ('sim' if ext and ext <= soc else 'não'))


def _linhas_csv(arq):
    if not arq.exists():
        return []
    with open(arq, encoding='utf-8-sig', newline='') as f:
        return list(csv.DictReader(f, delimiter=';'))


# ================================================================================================ main

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--lista', action='store_true')
    ap.add_argument('--empresa', type=int)
    ap.add_argument('--todas', action='store_true')
    ap.add_argument('--de', type=int, default=1)
    ap.add_argument('--ate-posicao', type=int)
    ap.add_argument('--indice', action='store_true')
    ap.add_argument('--leiaute', action='store_true')
    ap.add_argument('--resumo', action='store_true')
    ap.add_argument('--escolher', action='store_true')
    ap.add_argument('--comparar-teste', action='store_true')
    ap.add_argument('--estrutura', type=int)
    ap.add_argument('--sem-consultar', action='store_true')
    ap.add_argument('--reler-notas', action='store_true')
    ap.add_argument('--honorarios', action='store_true')
    ap.add_argument('--pedir', action='store_true')
    ap.add_argument('--padrao', action='store_true')      # a fila de 10/12: com o --honorarios
    ap.add_argument('--grupo', type=int, choices=(3, 4))   # a fila de 10/12
    ap.add_argument('--base', help='outra pasta no lugar da das contabilidades (a prova das 68, a fila de 10/12, 2.1); '
                                   'o caminho solto vai pra C:\\ponte-dominio\\fechamento\\, nunca pro repositório')
    a = ap.parse_args()
    global GRUPO, BASE
    GRUPO = a.grupo
    if a.base:
        b = pathlib.Path(a.base)
        if not b.is_absolute():   # como o _destino da ponte: o caminho solto nunca cai no repositório
            b = BASE.parent / b
        r = b.resolve()
        if r == RAIZ.resolve() or RAIZ.resolve() in r.parents:
            print('o --base não pode ficar dentro do repositório (é público): use uma pasta em C:\\ponte-dominio')
            return 2
        BASE = b
    if a.honorarios and a.pedir:
        if not fora_do_horario():
            print('parei: o horário das tarefas do Domínio (6h50 às 7h20, 8h20 às 9h)')
            return 4
        return 0 if pedir_honorarios(ler_lista()) is not None else 1
    if a.lista:
        lista = pedir_lista()
        if lista is None:
            return 1
        c = contagens_da_lista(lista)
        print(f'a lista: {len(lista["empresas"])} empresa(s), os meses abertos até {ref(lista["ate"])}')
        for g in sorted(c, key=str):
            print(f'  grupo {g}: {c[g][0]} empresa(s), {c[g][1]} mês(es) aberto(s)')
        com = collections.Counter(e.get('grupo') for e in lista['empresas'] if e.get('abertos'))
        meses = collections.Counter()
        for e in lista['empresas']:
            if e.get('abertos'):
                meses[e.get('grupo')] += len(e['abertos'])
        if GRUPO in (3, 4):
            for g in (3, 4):
                print(f'  grupo {g} com mês aberto: {com[g]} empresa(s), {meses[g]} mês(es) aberto(s)')
        qual = {3: 'grupo 3 com mês aberto', 4: 'grupo 4'}.get(GRUPO, 'grupos 1 e 2 com mês aberto')
        print(f'  desta fila ({qual}): {len(da_fila(lista))}')
        return 0
    lista = ler_lista()
    global HON, PADRAO, PADRAO_FALTA
    if a.honorarios:   # a fila de 08/12: só os honorários mudam; o Domínio não é aberto (as saídas já estão no PC)
        if not fora_do_horario():
            print('parei: o horário das tarefas do Domínio (6h50 às 7h20, 8h20 às 9h)')
            return 4
        HON = ler_honorarios(lista)
        a.sem_consultar = True
    elif arquivo_honorarios().exists() and (a.empresa or a.todas or a.estrutura):
        # rodar de novo (depois das rotinas no Domínio) segue com os honorários do Conta Azul, se forem do mesmo período
        h = json.loads(arquivo_honorarios().read_text(encoding='utf-8'))
        if h.get('ate') == lista['ate']:
            HON = h
            print('os honorários: pelo Conta Azul (o honorarios.json do mesmo período)')
        else:
            print('os honorários: o honorarios.json é de outro período — ficam os do padrão; pra usar o Conta Azul, '
                  'peça de novo:   py -3 ponte/rascunhos/contabilidades.py --honorarios --pedir')
    if a.padrao:
        if not a.honorarios or GRUPO in (3, 4):
            print('o --padrao é das 68, com o --honorarios')
            return 2
        return achar_padrao(lista)
    if HON is not None and (a.empresa or a.todas or a.estrutura):
        PADRAO = ler_padrao(lista)
        if PADRAO is None and GRUPO not in (3, 4):
            if arquivo_padrao().exists():
                PADRAO_FALTA = ('falta medir de novo o padrão das outras contabilidades, com a lista dos meses de agora '
                                '(--honorarios --padrao)')
            print('a conta de honorários do padrão: sem o padrao-honorarios.json deste período — a empresa sem o passado fica '
                  'com a decisão; pra usar:   py -3 ponte/rascunhos/contabilidades.py --honorarios --padrao')
    if a.indice:
        indice(lista)
        return 0
    if a.resumo:
        if GRUPO == 3:
            resumo_g3(lista)
        elif GRUPO == 4:
            resumo_g4(lista)
        else:
            resumo_honorarios(lista) if a.honorarios else resumo_geral(lista)
        return 0
    if a.escolher:
        if GRUPO == 3:
            escolher_g3(lista)
        else:
            escolher_honorarios(lista) if a.honorarios else escolher(lista)
        return 0
    if GRUPO in (3, 4) and (a.empresa or a.todas):
        n68 = das_68_puladas(lista)
        if n68:
            print(f'{n68} empresa(s) do grupo 3 ou 4 estão entre as 68 de 07/12: puladas (as pastas delas não mudam)')
    if GRUPO == 4 and (a.empresa or a.todas):   # a fila de 10/12, item 4: só a contagem, sem arquivo
        fila = da_fila(lista)
        posicoes = [a.empresa] if a.empresa else list(range(a.de, (a.ate_posicao or len(fila)) + 1))
        dom = None
        try:
            for pos in posicoes:
                if not a.sem_consultar:
                    if not fora_do_horario():
                        print(f'parei antes da empresa {pos}: o horário das tarefas do Domínio (6h50 às 7h20, 8h20 às 9h)')
                        return 4
                    if dom is None:
                        dom = Dominio()
                try:
                    uma_g4(dom, lista, pos, not a.sem_consultar)
                except (Recusada, FalhaNoDominio) as x:
                    print(f'{rotulo_empresa(pos, len(fila))}: {x} — a pasta dela ficou sem relatório')
                except ConexaoPerdida as x:
                    print(f'parei na empresa {pos}: a conexão com o Domínio não voltou ({x})')
                    return 5
        finally:
            if dom:
                dom.fechar()
        return 0
    if a.comparar_teste:
        comparar_teste(lista)
        return 0
    if a.leiaute:
        n = 0
        for pos, item, r in ler_resumos(lista):
            if not r:
                continue
            pasta = BASE / str(r['codigo'])
            doc = re.sub(r'\D', '', str((_ler(pasta / 'saida' / 'empresa.json') or [{}])[0].get('documento') or ''))
            for f in pasta.glob('*.csv'):
                escrever_leiaute(f.with_name(f.stem + '-leiaute.txt'), lotes_do_csv(f), doc)
                n += 1
        print(f'leiaute refeito: {n} arquivo(s)')
        return 0
    if a.estrutura:
        fila = da_fila(lista)
        item = fila[a.estrutura - 1]
        cod = next((c for c in item['codigos'] if (BASE / str(c) / 'saida' / 'contas.json').exists()), None)
        if not cod:
            print('a empresa ainda não foi lida')
            return 2
        e = Empresa(item, lista['ate'], BASE / str(cod))
        e.codigo = cod
        if HON is not None:
            e.ca, e.usar_ca, e.ca_lido_em = honorarios_da_empresa(HON, item), True, HON.get('conta_azul_lido_em')
        e.rodar()
        estrutura(e)
        return 0
    if a.reler_notas:   # só a consulta das notas, de novo (a revisão do fim pôs as de serviço)
        fila = da_fila(lista)
        posicoes = [a.empresa] if a.empresa else list(range(a.de, (a.ate_posicao or len(fila)) + 1))
        dom, falhas = None, 0
        try:
            for pos in posicoes:
                if not fora_do_horario():
                    print(f'parei antes da empresa {pos}: o horário das tarefas do Domínio (6h50 às 7h20, 8h20 às 9h)')
                    return 4
                item = fila[pos - 1]
                cod = next((c for c in item['codigos'] if (BASE / str(c) / 'saida' / 'contas.json').exists()), None)
                if not cod:
                    print(f'empresa {pos} de {len(fila)}: ainda não lida')
                    continue
                if dom is None:
                    dom = Dominio()
                abertos, primeiro, refs, leitura = periodo(item, lista['ate'])
                try:
                    dom.rodar('notas', cod, (f'{refs[0]}-01', ultimo(lista['ate']).isoformat()),
                              BASE / str(cod) / 'saida' / 'notas.json', f'empresa {pos} de {len(fila)}')
                except ConexaoPerdida as x:
                    print(f'parei na empresa {pos}: a conexão com o Domínio não voltou ({x})')
                    return 5
                except (Recusada, FalhaNoDominio) as x:
                    falhas += 1
                    print(f'empresa {pos} de {len(fila)}: {x} — ficam as notas da leitura de antes')
        finally:
            if dom:
                dom.fechar()
        print(f'notas relidas: {len(posicoes) - falhas} de {len(posicoes)}')
        return 0
    if a.empresa or a.todas:
        fila = da_fila(lista)
        posicoes = [a.empresa] if a.empresa else list(range(a.de, (a.ate_posicao or len(fila)) + 1))
        dom = None
        try:
            for pos in posicoes:
                if not a.sem_consultar:
                    if not fora_do_horario():
                        print(f'parei antes da empresa {pos}: o horário das tarefas do Domínio (6h50 às 7h20, 8h20 às 9h)')
                        return 4
                    if dom is None:
                        dom = Dominio()
                try:
                    uma(dom, lista, pos, not a.sem_consultar)
                except Recusada as x:
                    print(f'empresa {pos} de {len(fila)}: recusada pela trava ({x}) — a pasta dela fica sem arquivo')
                except ConexaoPerdida as x:
                    recusado = str(x).startswith('28000') or '-103' in str(x)
                    print(f'parei na empresa {pos}: a conexão com o Domínio não voltou ({x})'
                          + (' — usuário ou senha recusados: não tente de novo' if recusado else '')
                          + f'; a pasta dela ficou sem arquivo. Pra seguir depois: --todas --de {pos}')
                    return 5
                except FalhaNoDominio as x:
                    print(f'empresa {pos} de {len(fila)}: {x} — a pasta dela ficou sem arquivo')
                except Exception as x:
                    print(f'empresa {pos} de {len(fila)}: erro no script ({type(x).__name__}) — a pasta dela ficou '
                          'sem arquivo')
                    import traceback
                    tb = traceback.extract_tb(x.__traceback__)[-1]
                    print(f'  em {pathlib.Path(tb.filename).name}, linha {tb.lineno}')
        finally:
            if dom:
                dom.fechar()
        return 0
    ap.print_help()
    return 2


if __name__ == '__main__':
    try:
        sys.exit(main())
    except Exception as x:   # nunca a mensagem (pode trazer o caminho com o código da empresa, um dia, um valor)
        import traceback
        tb = traceback.extract_tb(x.__traceback__)[-1]
        print(f'erro no script ({codigo_do_erro(x) if type(x).__module__ == "pyodbc" else type(x).__name__}) em '
              f'{pathlib.Path(tb.filename).name}, linha {tb.lineno}')
        sys.exit(3)
