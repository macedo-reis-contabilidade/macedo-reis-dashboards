"""As guias dos parcelamentos do Simples Nacional e do MEI (19/12/2026, o "pode escrever" do Samuel: a ponte emite a
parcela do mês, o PDF vai pra pasta da empresa no Drive e o link pro andamento da tarefa da Thalia).

    py -3 -m ponte receita parcelas [--demonstracao | --falso] [--sem-enviar] [--empresas N]

A lista vem do sistema ({"tipo": "parcelamentos", "pedir": "empresas"}): as empresas com a obrigação "EMISSÃO DA GUIA DE
PARCELAMENTO" (a do Simples Nacional ou a do MEI) ligada em Obrigações fiscais, de hoje na carteira, com a tarefa do mês
aberta (ou ainda sem ela). De cada uma, a ponte pergunta à Receita, pelo Integra Contador, as parcelas que há pra emitir
em cada modalidade (o parcelamento ordinário, o especial, o Pert e o Relp: o PARCELASPARAGERAR de cada uma) e emite a
guia da parcela do mês (o GERARDAS). O PDF vai pra função do sistema, que o põe na pasta da empresa no Drive (FISCAL ›
PARCELAMENTOS), registra a guia (a lista das guias da empresa em Obrigações fiscais, com o Enviar pelo WhatsApp) e escreve
o link no andamento da tarefa do mês. O que a Receita avisa (as parcelas em atraso, o parcelamento que não existe ou que
acaba, a guia que só sai no portal) vai como uma linha no andamento. As guias do ICMS, do e-CAC e da PGFN não entram.

A resposta da Receita é lida pelo texto da mensagem, não pelo número do código: o mesmo número quer dizer coisas
diferentes de uma modalidade pra outra (o ER_N009 do RELPSN é "não existe parcelamento", e o do RELPMEI, "não será
possível utilizar o IC") — os textos são os das tabelas de mensagens do Serpro, na cópia da documentação da biblioteca
pública MarlonSantosDev/serpro_integra_contador_api (bk.cursor/rules/, conferida em 19/12/2026). A produção não segue a
tabela em tudo: na primeira rodada de verdade (21/12/2026), as modalidades que a empresa não tem responderam "Não há
parcelamento especial ativo para o contribuinte." (e "… PERT-SN ativo …", "… RELP-SN ativo …"), com o nome da
modalidade no meio da frase da tabela, e a 0.5.0 lia isso como erro (a descoberta não fechava e a empresa voltava a ser
consultada todo dia). Desde a 0.5.2, a regra 'nenhum' acha a frase com o nome no meio, e, desde a 0.5.3, a modalidade
já resolvida no mês (a guia emitida) conta como parcelamento da empresa: o "não há" das outras não vira o aviso "sem
parcelamento" (a conferência da 0.5.2, no PC, deu esse aviso pra empresa que tinha a guia do PARCSN emitida no mesmo
dia). E, desde a 0.5.1, a resposta boa
que não traz nada (o 'dados' vazio e nenhuma mensagem além da de sucesso) também é "sem parcelamento nessa modalidade",
e a resposta sem a lista com outra coisa segue erro; as duas vão pro log com o formato do que veio (as mensagens sem os
números e as chaves do 'dados', sem valores), pra a regra certa entrar.

Cada consulta e cada emissão é uma chamada paga (o teto_mes vale). Pra gastar pouco:
  - a empresa resolvida no mês (a guia de cada modalidade ativa emitida, ou o aviso dela) não é consultada de novo;
  - as modalidades ativas de cada empresa ficam no parcelas.json: as quatro são consultadas na primeira vez, em janeiro,
    abril, julho e outubro, e quando nenhuma das conhecidas responde ativa; nos outros meses, só as conhecidas e a
    ordinária;
  - a parcela do mês que a Receita ainda não mostra é procurada de novo nos dias seguintes (3 dias ao todo) e depois
    vira o aviso ("ela pode já estar paga");
  - "o DAS da parcela do mês corrente só pode ser emitido a partir do dia X": nada até o dia X;
  - o erro do Serpro em 3 dias do mês: a empresa fica pra guia à mão neste mês (o log diz; com a guia de uma modalidade
    já emitida, só as que deram erro).

No dia a dia, isto roda no fim da rodada de produção (receita rodar, sem o --so e sem o --empresas), depois dos
relatórios de situação fiscal; um erro aqui não muda o código de saída da rodada. O comando à parte serve pra conferir:
--demonstracao usa o ambiente de demonstração do Serpro (sem custo; nada vai pro sistema: as parcelas do trial são de
anos atrás, e a "parcela do mês" é a mais nova da lista), --falso o Serpro de mentira (só manda pra um sistema local) e
--sem-enviar consulta e emite (em produção, as chamadas contam) sem mandar e sem lembrar nada.

O que fica no PC (C:\\ponte-dominio\\receita\\): o parcelas.json (por empresa e família: as modalidades ativas, o que já
foi resolvido no mês e a fila do que ainda não foi pro sistema) e os PDFs em parcelas\\ (até irem pro sistema, e 45 dias
depois). O pacote que não chegou à tarefa (a empresa sem a pasta do Drive no cadastro, a tarefa do mês que ainda não
existe, o sistema fora) vai de novo na rodada seguinte, sem chamar a Receita; o do mês anterior vai até o mês acabar; o
da empresa que saiu da lista (a tarefa do mês concluída à mão) fica pra trás.

O pacote, uma empresa e família por pedido: {"versao": 1, "tipo": "parcelamentos", "documento", "familia", "mes",
"ambiente", "guias": [{"modalidade", "parcela", "valor", "pdf"}], "avisos": [{"tipo", "modalidade"?, "parcelas"?}]} — o
contrato é o validarGuias de supabase/functions/ponte/parcelas.js.
"""
import base64
import datetime
import json
import re
import time
import unicodedata

from .. import envio
from . import VERSAO, estado as est_mod, servicos, sistema

FAMILIAS = {
    'simples': ('PARCSN', 'PARCSN-ESP', 'PERTSN', 'RELPSN'),
    'mei': ('PARCMEI', 'PARCMEI-ESP', 'PERTMEI', 'RELPMEI'),
}
ORDINARIA = {'simples': 'PARCSN', 'mei': 'PARCMEI'}
# modalidade (o idSistema) → (a consulta das parcelas pra emitir, a emissão do DAS da parcela)
SERVICOS = {
    'PARCSN': ('PARCELASPARAGERAR162', 'GERARDAS161'),
    'PARCSN-ESP': ('PARCELASPARAGERAR172', 'GERARDAS171'),
    'PERTSN': ('PARCELASPARAGERAR182', 'GERARDAS181'),
    'RELPSN': ('PARCELASPARAGERAR192', 'GERARDAS191'),
    'PARCMEI': ('PARCELASPARAGERAR202', 'GERARDAS201'),
    'PARCMEI-ESP': ('PARCELASPARAGERAR212', 'GERARDAS211'),
    'PERTMEI': ('PARCELASPARAGERAR222', 'GERARDAS221'),
    'RELPMEI': ('PARCELASPARAGERAR232', 'GERARDAS231'),
}
MESES_DESCOBERTA = (1, 4, 7, 10)    # as quatro modalidades de novo nesses meses (nos outros, as conhecidas e a ordinária)
TENTATIVAS = 3                      # dias procurando a parcela do mês que a Receita ainda não mostra, antes do aviso
ERROS = 3                           # dias com erro do Serpro na empresa, no mês, antes de deixar a guia pra mão
ARQUIVO = 'parcelas.json'
PASTA_PDFS = 'parcelas'
DIAS_PDF = 45
MAX_PDF = 2 * 1024 * 1024           # os limites do validarGuias da função
MAX_GUIAS, MAX_AVISOS, MAX_PARCELAS, MESES_ATRASO = 4, 8, 36, 36
TEMPO = 120                         # o prazo de cada envio, em segundos (a função sobe o PDF no Drive antes de responder)
MAX_POR_RODADA = 300
OK, TENTAR_DE_NOVO, NAO_ADIANTA = 0, 1, 2

# as listas fixas da demonstração (o trial responde os cenários, sem olhar o contribuinte) e do --falso
EMPRESAS_DEMONSTRACAO = [{'documento': '00000000000000', 'familia': 'simples'},
                         {'documento': '00000000000000', 'familia': 'mei'}]
EMPRESAS_FALSO = [{'documento': '11222333000100', 'familia': 'simples'},
                  {'documento': '33444555000100', 'familia': 'mei'}]

# o que a Receita diz, pelo texto da mensagem (sem acento, minúsculo); a primeira regra que aparecer decide
REGRAS = (
    ('portal', ('reconsolidacao', 'nao sera possivel utilizar o ic', 'possui o limite de', 'utilize o sistema web',
                'utilize o sistema na web')),
    ('primeira', ('primeira parcela',)),
    ('encerrando', ('nao ha mais saldo devedor',)),
    # a produção põe o nome da modalidade no meio (21/12/2026): "Não há parcelamento especial ativo para o
    # contribuinte.", "… PERT-SN ativo …", "… RELP-SN ativo …" — o nome é de uma a três palavras entre os dois
    ('nenhum', (re.compile(r'nao ha parcelamento( [a-z0-9-]+){0,3} ativo'), 'nao existe parcelamento')),
    ('esperar', ('so pode ser emitido a partir do dia',)),
    ('indisponivel', ('indisponivel para impressao',)),
    ('vazia', ('nao foram encontradas parcelas',)),
)
# a resposta boa que não traz nada (o 'dados' vazio, nenhuma mensagem além da de sucesso) — lida como 'nenhum', com o
# formato no log (a 0.5.1, antes de a conferência de 21/12/2026 mostrar que a produção manda o "não há parcelamento …
# ativo" com o nome no meio, que a regra 'nenhum' acha desde a 0.5.2)
SEM_PARCELAS = 'a resposta veio sem parcelas e sem aviso'
# o tipo da resposta → o aviso que ele vira (a modalidade resolvida no mês)
AVISO_DA_RESPOSTA = {'encerrando': 'encerrando', 'primeira': 'primeira_parcela', 'portal': 'so_no_portal'}
ATIVAS = ('ok', 'vazia', 'encerrando', 'primeira', 'portal', 'esperar', 'indisponivel')


class Parar(Exception):
    """O teto do mês chegou ou o Serpro parou de responder: as consultas param aqui (o resto fica pra próxima)."""


class Pular(Exception):
    """Sem o token do procurador nesta rodada: a empresa fica pra próxima."""


# ---------------------------------------------------------------- os meses e o texto

def mes_de(dia):
    return f'{dia:%Y-%m}'


def mes_antes(mes, n=1):
    a, m = int(mes[:4]), int(mes[5:7]) - n
    while m < 1:
        a, m = a - 1, m + 12
    return f'{a:04d}-{m:02d}'


def mes_da_parcela(valor):
    """202612, '202612' ou '2026-12' → '2026-12' (None se não for um mês)."""
    s = re.sub(r'\D', '', str(valor if valor is not None else ''))
    if len(s) != 6:
        return None
    a, m = int(s[:4]), int(s[4:])
    return f'{a:04d}-{m:02d}' if 2000 <= a <= 2100 and 1 <= m <= 12 else None


def normal(texto):
    t = unicodedata.normalize('NFKD', str(texto or ''))
    return re.sub(r'\s+', ' ', ''.join(c for c in t if not unicodedata.combining(c))).strip().lower()


def _valor(v):
    if v is None or isinstance(v, bool) or v == '':
        return None
    try:
        x = float(str(v).replace(',', '.')) if isinstance(v, str) else float(v)
    except ValueError:
        return None
    return round(x, 2) if 0 <= x <= 1e8 else None


def reais(v):
    """412.37 → 'R$ 412,37' (1234.5 → 'R$ 1.234,50'), pro log."""
    return 'R$ ' + f'{v:,.2f}'.replace(',', '#').replace('.', ',').replace('#', '.')


def kb(n):
    """O tamanho do PDF pro log, em KB (o PDF pequeno é 1 KB, nunca 0)."""
    return max(1, round(int(n or 0) / 1024))


# ---------------------------------------------------------------- o que a Receita respondeu

def classificar(r):
    """(tipo, texto) da resposta, pelas mensagens: negado (a procuração não deixa), portal, primeira, encerrando,
    nenhum, esperar, indisponivel, vazia — ou ok (sem mensagem que diga outra coisa) e erro."""
    if r.acesso_negado():
        return 'negado', r.resumo()
    textos = [normal(m.get('texto')) for m in r.mensagens]
    for tipo, trechos in REGRAS:
        for t in textos:
            if any((x.search(t) if isinstance(x, re.Pattern) else x in t) for x in trechos):
                return tipo, t
    if r.ok():
        return 'ok', ''
    return 'erro', r.resumo() or f'HTTP {r.http_status}'


def _limpo(texto, limite=160):
    """Um texto do Serpro pro log: numa linha, sem os números de 5 caracteres ou mais (o CNPJ, o CPF, a parcela, a data,
    o valor)."""
    t = re.sub(r'\s+', ' ', str(texto if texto is not None else '')).strip()
    return re.sub(r'\d[\d.,/\-]{3,}\d', '…', t)[:limite]


def _dados_vazios(r):
    """O 'dados' sem nada: nulo, vazio, 'null', {}, [] — ou só a listaParcelas nula."""
    bruto = r.dados_texto
    if bruto is None or (isinstance(bruto, str) and bruto.strip() in ('', 'null', '{}', '[]')):
        return True
    d = r.dados()
    if d == {} or d == []:
        return True
    return isinstance(d, dict) and set(d) == {'listaParcelas'} and d['listaParcelas'] is None


def resposta_vazia(r):
    """A resposta boa que não traz nada: o 'dados' vazio e nenhuma mensagem além da de sucesso."""
    return r.ok() and _dados_vazios(r) and all(t == 'sucesso' for t in r.tipos())


def forma_da_resposta(r):
    """O que veio, sem dado de cliente (pro log, quando a resposta não é a esperada): o HTTP, as mensagens (o código e o
    texto, sem os números) e o formato do 'dados' (vazio, as chaves, o tamanho) — nunca os valores."""
    partes = [f'HTTP {r.http_status}' + (f', status {r.status}' if r.status != r.http_status else '')]
    if r.mensagens:
        ms = [_limpo(f"{m.get('codigo', '')} {m.get('texto', '')}", 120) for m in r.mensagens[:3]]
        partes.append('mensagens: ' + ' | '.join(x for x in ms if x)
                      + (f' (e mais {len(r.mensagens) - 3})' if len(r.mensagens) > 3 else ''))
    else:
        partes.append('sem mensagens')
    bruto, d = r.dados_texto, r.dados()
    if bruto is None:
        partes.append('dados nulo')
    elif isinstance(bruto, str) and not bruto.strip():
        partes.append('dados vazio')
    elif isinstance(d, dict):
        chaves = sorted(str(k) for k in d)
        txt = ('dados com as chaves ' + ', '.join(_limpo(k, 30) for k in chaves[:8])
               + (f' e mais {len(chaves) - 8}' if len(chaves) > 8 else '')) if chaves else 'dados {}'
        if 'listaParcelas' in d and not isinstance(d['listaParcelas'], list):
            txt += ' (a listaParcelas ' + ('nula' if d['listaParcelas'] is None else f"em {type(d['listaParcelas']).__name__}") + ')'
        partes.append(txt)
    elif isinstance(d, list):
        partes.append(f'dados: uma lista de {len(d)} item(ns)')
    elif d is None:
        partes.append(f'dados: um texto de {len(str(bruto))} caractere(s) que não é JSON'
                      if not (isinstance(bruto, str) and bruto.strip() == 'null') else "dados 'null'")
    else:
        partes.append(f'dados em {type(d).__name__}')
    return '; '.join(partes)


def ler_lista(r):
    """('ok', [(mês da parcela, valor)]) — ou o tipo da classificar. A lista vazia é 'vazia'; a resposta boa sem a lista
    e sem nada dentro (resposta_vazia), 'nenhum' (a modalidade que a empresa não tem); a resposta boa sem a lista com
    outra coisa, 'erro' — os dois dizendo o que veio (forma_da_resposta), pra a regra certa entrar."""
    if r.acesso_negado():
        return 'negado', r.resumo()
    if r.ok():
        d = r.dados()
        lista = d.get('listaParcelas') if isinstance(d, dict) else None
        if isinstance(lista, list):
            itens = {}
            for x in lista:
                if not isinstance(x, dict):
                    continue
                mes = mes_da_parcela(x.get('parcela'))
                if mes:
                    itens[mes] = _valor(x.get('valor'))
            if itens:
                return 'ok', sorted(itens.items())
            if not lista:
                return 'vazia', ''
    tipo, texto = classificar(r)
    if tipo == 'ok':
        if resposta_vazia(r):
            return 'nenhum', f'{SEM_PARCELAS} ({forma_da_resposta(r)})'
        return 'erro', f'a resposta veio sem a lista das parcelas ({forma_da_resposta(r)})'
    return tipo, texto


def ler_emissao(r):
    """('pdf', os bytes do PDF) — ou o tipo da classificar (a resposta boa sem o PDF é 'erro')."""
    if r.acesso_negado():
        return 'negado', r.resumo()
    if r.ok():
        d = r.dados()
        b64 = d.get('docArrecadacaoPdfB64') if isinstance(d, dict) else None
        if isinstance(b64, str) and b64.strip():
            try:
                pdf = base64.b64decode(re.sub(r'\s+', '', b64), validate=True)
            except ValueError:
                pdf = b''
            if not pdf.startswith(b'%PDF-'):
                return 'erro', 'a guia veio num formato que não é PDF'
            if len(pdf) > MAX_PDF:
                return 'erro', 'a guia veio com mais de 2 MB'
            return 'pdf', pdf
    tipo, texto = classificar(r)
    if tipo == 'ok':
        return 'erro', 'a resposta veio sem a guia'
    return tipo, texto


def dia_de_esperar(texto, hoje):
    """"…só pode ser emitido a partir do dia 05/01/2027" (ou "do dia 5") → a data; a que não deu pra ler, ou que já
    passou, vira amanhã."""
    t = str(texto or '')
    dia = None
    m = re.search(r'(\d{1,2})/(\d{1,2})/(\d{4})', t)
    if m:
        try:
            dia = datetime.date(int(m.group(3)), int(m.group(2)), int(m.group(1)))
        except ValueError:
            dia = None
    else:
        m = re.search(r'a partir do dia (\d{1,2})\b', t)
        if m:
            try:
                dia = hoje.replace(day=int(m.group(1)))
            except ValueError:
                dia = None
    amanha = hoje + datetime.timedelta(days=1)
    return dia if dia and dia > hoje else amanha


# ---------------------------------------------------------------- o que a ponte lembra (parcelas.json)

def _lista_de(v, validos=None):
    return [x for x in v if isinstance(x, str) and (validos is None or x in validos)] if isinstance(v, list) else []


def _dict_de(v):
    return dict(v) if isinstance(v, dict) else {}


class Lembranca:
    """Por empresa e família ('CNPJ|simples'): o mês, as modalidades ativas que a Receita mostrou, o mês da última
    consulta das quatro, o que já foi resolvido no mês (emitida ou aviso), as tentativas, os erros, até que dia esperar,
    se a empresa terminou o mês, e a fila dos pacotes que ainda não chegaram à tarefa. Sem pasta (a demonstração, o
    --falso), fica só na memória."""

    def __init__(self, pasta=None, gravar=False):
        self.arq = (pasta / ARQUIVO) if pasta is not None else None
        self.gravar_sim = bool(gravar and self.arq is not None)
        lido = est_mod._ler_json(self.arq, {}) if self.arq is not None else {}
        emp = lido.get('empresas') if isinstance(lido, dict) else None
        self.d = {k: v for k, v in emp.items() if isinstance(k, str) and isinstance(v, dict)} if isinstance(emp, dict) else {}

    def da(self, chave, mes):
        """A lembrança da empresa no mês — a de um mês anterior recomeça (fica a fila do mês anterior, que ainda vai)."""
        antes = self.d.get(chave) if isinstance(self.d.get(chave), dict) else {}
        mesmo = antes.get('mes') == mes
        fila = [p for p in (antes.get('fila') or []) if isinstance(p, dict) and p.get('mes') in (mes, mes_antes(mes))]
        e = {
            'mes': mes,
            'modalidades': _lista_de(antes.get('modalidades'), SERVICOS),
            'descoberta': antes.get('descoberta') if isinstance(antes.get('descoberta'), str) else None,
            'resolvidas': {k: v for k, v in _dict_de(antes.get('resolvidas')).items() if k in SERVICOS} if mesmo else {},
            'tentativas': _dict_de(antes.get('tentativas')) if mesmo else {},
            'tentou_em': _dict_de(antes.get('tentou_em')) if mesmo else {},
            'erros': int(antes.get('erros') or 0) if mesmo else 0,
            'errou_em': antes.get('errou_em') if mesmo else None,
            'atrasos': _lista_de(antes.get('atrasos'), SERVICOS) if mesmo else [],
            'negado': bool(antes.get('negado')) if mesmo else False,
            'esperar_ate': antes.get('esperar_ate') if mesmo and isinstance(antes.get('esperar_ate'), str) else None,
            'fim': bool(antes.get('fim')) if mesmo else False,
            'fila': fila,
        }
        self.d[chave] = e
        return e

    def limpar(self, mes, reg=None):
        """Os pacotes de antes do mês anterior saem da fila (a função não aceita mais), e a empresa sem nada há um ano
        sai do arquivo."""
        velhos = 0
        for chave in list(self.d):
            e = self.d[chave]
            fila = [p for p in (e.get('fila') or []) if isinstance(p, dict)]
            boa = [p for p in fila if p.get('mes') in (mes, mes_antes(mes))]
            velhos += len(fila) - len(boa)
            e['fila'] = boa
            if not boa and str(e.get('mes') or '') < mes_antes(mes, 12):
                del self.d[chave]
        if velhos and reg:
            reg(f'receita: parcelamentos — {velhos} pacote(s) de antes do mês anterior não foram pro sistema e ficaram pra '
                f'trás (a guia daquele mês, se ainda faltar, é à mão)', 'aviso')

    def gravar(self):
        if self.gravar_sim:
            est_mod._gravar_json(self.arq, {'versao': 1, 'empresas': self.d})


def pasta_pdfs(pasta):
    p = pasta / PASTA_PDFS
    p.mkdir(parents=True, exist_ok=True)
    return p


def apagar_pdfs_velhos(pasta, mem, reg, dias=DIAS_PDF):
    """Os PDFs que já foram pro sistema (fora de toda fila) e têm mais de `dias` dias."""
    p = pasta / PASTA_PDFS
    if not p.is_dir():
        return
    usados = {g.get('arquivo') for e in mem.d.values() for pac in (e.get('fila') or []) if isinstance(pac, dict)
              for g in (pac.get('guias') or []) if isinstance(g, dict)}
    limite = time.time() - dias * 86400
    for arq in p.glob('*.pdf'):
        if arq.name in usados:
            continue
        try:
            if arq.stat().st_mtime < limite:
                arq.unlink()
        except OSError as e:
            reg(f'receita: parcelamentos — não consegui apagar o PDF antigo {arq.name}: {type(e).__name__}', 'aviso')


# ---------------------------------------------------------------- as consultas e as emissões

class Contexto:
    def __init__(self, cli, est, hoje, mes, pasta, reg, guardar=False, demonstracao=False):
        self.cli, self.est, self.hoje, self.mes, self.pasta, self.reg = cli, est, hoje, mes, pasta, reg
        self.guardar = guardar               # grava o PDF no PC e a fila no parcelas.json (só a produção de verdade)
        self.demonstracao = demonstracao     # a "parcela do mês" é a mais nova da lista (as do trial são de anos atrás)
        self.chamadas = 0
        self.proc_avisado = False

    def autor(self, doc):
        cli, est = self.cli, self.est
        return 'procurador' if est is not None and cli.tem_procurador() and est.via_procurador(doc) else None


def _chamar(ctx, doc, mod, servico, endpoint, dados, autor):
    """A Resposta — ou a Falta, quando o erro é só deste pedido. O teto e o Serpro fora levantam Parar; sem o token do
    procurador, Pular."""
    try:
        r = servicos.consultar(ctx.cli, endpoint, mod, servico, doc, dados, versao='1.0', autor=autor)
        ctx.chamadas += 1
        return r
    except servicos.Falta as f:
        if f.motivo == 'teto':
            raise Parar(f'o teto de {ctx.cli.contador.teto} chamadas do mês chegou')
        if getattr(f, 'procurador', False):
            raise Pular(f.detalhe)
        if ctx.cli.fora:
            raise Parar('o Serpro parou de responder')
        return f


def _empresa(ctx, doc, fam, e):
    """As consultas e as emissões de uma empresa e família no mês. Devolve (guias, avisos, parada) desta rodada: a
    parada é None, ou a Parar/Pular que interrompeu a empresa no meio — o que já tinha sido emitido volta do mesmo jeito
    (a guia emitida nunca se perde). A lembrança (e) é atualizada aqui."""
    hoje, mes = ctx.hoje, ctx.mes
    dia = hoje.isoformat()
    mods = FAMILIAS[fam]
    guias, avisos, erros, mods_erro = [], [], [], []
    autor = ctx.autor(doc)

    def aviso(tipo, m=None, parcelas=None):
        a = {'tipo': tipo}
        if m:
            a['modalidade'] = m
        if parcelas:
            a['parcelas'] = parcelas
        if a not in avisos:
            avisos.append(a)

    def resolver(m, como):
        e['resolvidas'][m] = como

    def falta_do_mes(m):
        # a parcela do mês que a Receita ainda não mostra: de novo nos dias seguintes, até TENTATIVAS dias
        if e['tentou_em'].get(m) == dia:
            return
        e['tentou_em'][m] = dia
        n = int(e['tentativas'].get(m) or 0) + 1
        e['tentativas'][m] = n
        if n >= TENTATIVAS or ctx.demonstracao:
            aviso('sem_parcela_do_mes', m)
            resolver(m, 'aviso')

    def esperar(m, texto, ref):
        espera = dia_de_esperar(texto, hoje).isoformat()
        e['esperar_ate'] = max(e['esperar_ate'] or espera, espera)
        ctx.reg(f'receita: parcelamentos — {m} de {doc}: a Receita só emite a parcela de {ref} a partir de {espera} '
                f'(a ponte espera)')

    respostas = {}
    try:
        conhecidas = [m for m in e['modalidades'] if m in mods]
        completa = not e['descoberta'] or (int(mes[5:]) in MESES_DESCOBERTA and e['descoberta'] != mes)
        alvo = list(mods) if completa else [m for m in mods if m in conhecidas or m == ORDINARIA[fam]]
        # as modalidades já resolvidas neste mês (a guia emitida, o aviso dado) não são perguntadas de novo, mas existem:
        # a empresa tem parcelamento, e o "não há" das outras não vira o aviso "sem parcelamento" (21/12/2026: com a guia
        # do PARCSN emitida às 17h13, as outras três responderam "não há" na conferência da 0.5.2, e a empresa ganhava o
        # aviso, que iria pro andamento da tarefa ao lado da guia)
        ja_no_mes = [m for m in mods if m in e['resolvidas']]

        def listar(lista):
            for m in lista:
                if m in respostas or m in e['resolvidas']:
                    continue
                r = _chamar(ctx, doc, m, SERVICOS[m][0], 'Consultar', '', autor)
                respostas[m] = ('erro', r.detalhe or r.motivo) if isinstance(r, servicos.Falta) else ler_lista(r)

        listar(alvo)
        if not completa and respostas and not ja_no_mes and all(t == 'nenhum' for t, _ in respostas.values()):
            listar(mods)            # nenhuma das conhecidas respondeu ativa, nem foi resolvida no mês: as quatro, nesta
            completa = True         # mesma rodada
        vazias = [m for m in mods if m in respostas and respostas[m][0] == 'nenhum'
                  and str(respostas[m][1]).startswith(SEM_PARCELAS)]
        if vazias:
            ctx.reg(f'receita: parcelamentos — {doc} ({fam}): {", ".join(vazias)}: {respostas[vazias[0]][1]} — lido como '
                    f'sem parcelamento nessa(s) modalidade(s)')
        pendentes = [m for m in mods if m not in e['resolvidas']]
        if completa and all(m in respostas and respostas[m][0] != 'erro' for m in pendentes):
            e['descoberta'] = mes
        for m, (t, _) in respostas.items():
            if t == 'nenhum' and m in e['modalidades']:
                e['modalidades'].remove(m)
            elif t in ATIVAS and m not in e['modalidades']:
                e['modalidades'].append(m)

        tipos = {m: t for m, (t, _) in respostas.items()}
        for m, t in tipos.items():
            if t == 'erro':
                erros.append(f'{m}: {respostas[m][1]}')
                mods_erro.append(m)
        negadas = [m for m, t in tipos.items() if t == 'negado']
        ativas = [m for m in mods if tipos.get(m) in ATIVAS]
        if tipos and not ativas and not erros and not ja_no_mes:
            if negadas:
                # a procuração não deixa consultar (nenhuma modalidade respondeu ativa): o aviso, e o mês acaba aqui
                e['negado'] = True
                aviso('sem_autorizacao')
            else:
                aviso('sem_parcelamento')
            e['fim'] = True
        elif negadas:
            # uma modalidade negada e outra ativa: a procuração tem só uma parte dos serviços — só o log
            ctx.reg(f'receita: parcelamentos — {doc}: a procuração não deixa consultar {", ".join(negadas)} '
                    f'(as outras modalidades seguem)', 'aviso')
            for m in negadas:
                resolver(m, 'aviso')

        for m in ativas:
            t, x = respostas[m]
            if t in AVISO_DA_RESPOSTA:
                aviso(AVISO_DA_RESPOSTA[t], m)
                resolver(m, 'aviso')
                continue
            if t == 'esperar':
                esperar(m, x, mes)
                continue
            if t == 'indisponivel':
                aviso('sem_parcela_do_mes', m)
                resolver(m, 'aviso')
                continue
            if t == 'vazia':
                falta_do_mes(m)
                continue
            itens = x                                     # [(mês da parcela, valor)], do mais velho pro mais novo
            ref = itens[-1][0] if ctx.demonstracao else mes
            atrasadas = [p for p, _ in itens if mes_antes(ref, MESES_ATRASO) <= p < ref][-MAX_PARCELAS:]
            if atrasadas and m not in e['atrasos']:
                aviso('em_atraso', m, atrasadas)
                e['atrasos'].append(m)
            do_mes = [v for p, v in itens if p == ref]
            if not do_mes:
                falta_do_mes(m)
                continue
            r = _chamar(ctx, doc, m, SERVICOS[m][1], 'Emitir', {'parcelaParaEmitir': int(ref.replace('-', ''))}, autor)
            if isinstance(r, servicos.Falta):
                erros.append(f'{m} (a emissão): {r.detalhe or r.motivo}')
                mods_erro.append(m)
                continue
            t2, x2 = ler_emissao(r)
            if t2 == 'pdf':
                guia = {'modalidade': m, 'parcela': ref, 'valor': do_mes[0], 'tamanho': len(x2)}
                if ctx.guardar:
                    nome = f"{doc}-{m}-{ref.replace('-', '')}.pdf"
                    (pasta_pdfs(ctx.pasta) / nome).write_bytes(x2)
                    guia['arquivo'] = nome
                else:
                    guia['_pdf'] = x2
                guias.append(guia)
                resolver(m, 'emitida')
            elif t2 == 'esperar':
                esperar(m, x2, ref)
            elif t2 == 'indisponivel':
                aviso('sem_parcela_do_mes', m)
                resolver(m, 'aviso')
            elif t2 in AVISO_DA_RESPOSTA:
                aviso(AVISO_DA_RESPOSTA[t2], m)
                resolver(m, 'aviso')
            elif t2 == 'negado':
                ctx.reg(f'receita: parcelamentos — {doc}: a procuração não deixa emitir a guia do {m}', 'aviso')
                if not e['negado']:
                    e['negado'] = True
                    aviso('sem_autorizacao')
                resolver(m, 'aviso')
            else:
                erros.append(f'{m} (a emissão): {x2}')
                mods_erro.append(m)
    except (Parar, Pular) as p:
        return guias, avisos, p

    if erros:
        ctx.reg(f'receita: parcelamentos — {doc} ({fam}): ' + '; '.join(erros)[:900], 'aviso')
        if e.get('errou_em') != dia:
            e['errou_em'] = dia
            e['erros'] = int(e['erros'] or 0) + 1
        if e['erros'] >= ERROS:
            e['fim'] = True
            emitidas = [m for m in mods if e['resolvidas'].get(m) == 'emitida']
            if emitidas:
                # a guia que já saiu não fica pra mão: só as modalidades que deram erro
                ctx.reg(f'receita: parcelamentos — {doc} ({fam}): o Serpro deu erro em {e["erros"]} dias deste mês em '
                        f'{", ".join(dict.fromkeys(mods_erro))}; essa(s) ficam pra mão neste mês (a guia do '
                        f'{", ".join(emitidas)} já foi emitida)', 'erro')
            else:
                ctx.reg(f'receita: parcelamentos — {doc} ({fam}): o Serpro deu erro em {e["erros"]} dias deste mês; a '
                        f'guia desta empresa fica pra mão neste mês', 'erro')
    elif e['modalidades'] and all(m in e['resolvidas'] for m in e['modalidades'] if m in mods):
        e['fim'] = True
    return guias, avisos, None


def _pacotes(mes, guias, avisos):
    """Os pacotes de uma rodada (no máximo 4 guias e 8 avisos em cada)."""
    saida = []
    while guias or avisos:
        saida.append({'mes': mes, 'guias': guias[:MAX_GUIAS], 'avisos': avisos[:MAX_AVISOS]})
        guias, avisos = guias[MAX_GUIAS:], avisos[MAX_AVISOS:]
    return saida


def emitir(ctx, lista, mem):
    """As consultas e as emissões das empresas da lista. Os pacotes novos vão pra fila de cada empresa (na mem, gravada
    depois de cada uma quando ctx.guardar). Devolve {'guias', 'avisos', 'empresas', 'parou'}."""
    res = {'guias': 0, 'avisos': 0, 'empresas': 0, 'parou': None}
    hoje = ctx.hoje.isoformat()
    for emp in lista:
        doc, fam = emp['documento'], emp['familia']
        e = mem.da(f'{doc}|{fam}', ctx.mes)
        if e['fim'] or (e['esperar_ate'] and hoje < e['esperar_ate']):
            continue
        res['empresas'] += 1
        if ctx.est is not None and ctx.est.sem_autorizacao(doc, ctx.hoje):
            # sem a procuração do e-CAC (ou vencida): a Receita negaria — o aviso, sem chamar
            guias, avisos = [], [{'tipo': 'sem_autorizacao'}]
            e['negado'] = e['fim'] = True
        else:
            guias, avisos, parada = _empresa(ctx, doc, fam, e)
            if isinstance(parada, Pular) and not ctx.proc_avisado:
                ctx.proc_avisado = True
                ctx.reg(f'receita: parcelamentos — sem o procurador nesta rodada ({parada}): as empresas da procuração dele '
                        f'ficam pra próxima', 'aviso')
            if isinstance(parada, Parar):
                res['parou'] = str(parada)
                ctx.reg(f'receita: parcelamentos — {parada}: as guias que faltam ficam pra próxima rodada', 'erro')
        e['fila'].extend(_pacotes(ctx.mes, guias, avisos))
        res['guias'] += len(guias)
        res['avisos'] += len(avisos)
        for g in guias:
            ctx.reg(f"receita: parcelamentos — {doc}: a guia da parcela {g['parcela']} do {g['modalidade']} foi emitida"
                    + (f" ({reais(g['valor'])})" if g.get('valor') is not None else ''))
        mem.gravar()
        if res['parou']:
            break
    return res


# ---------------------------------------------------------------- o envio pro sistema

def _corpo(doc, fam, p, ambiente, pasta):
    """O pacote em JSON — ou (None, o porquê), quando o PDF de uma guia sumiu do PC."""
    guias = []
    for g in p.get('guias') or []:
        pdf = g.get('_pdf')
        if pdf is None:
            try:
                pdf = (pasta / PASTA_PDFS / str(g.get('arquivo'))).read_bytes()
            except OSError:
                return None, f"o PDF {g.get('arquivo')} sumiu do PC"
        guias.append({'modalidade': g['modalidade'], 'parcela': g['parcela'], 'valor': g.get('valor'),
                      'pdf': base64.b64encode(pdf).decode('ascii')})
    corpo = {'versao': 1, 'tipo': 'parcelamentos', 'documento': doc, 'familia': fam, 'mes': p['mes'],
             'ambiente': ambiente, 'guias': guias, 'avisos': p.get('avisos') or []}
    return json.dumps(corpo, ensure_ascii=False).encode('utf-8'), None


def mandar(cfg, mem, lista, mes, reg, pasta=None, ambiente='producao'):
    """Manda a fila: os pacotes das empresas da lista de hoje, do mês ou do anterior. Chegou à tarefa (gravado e com
    a tarefa do mês): sai da fila. Sem a pasta do Drive ou sem a tarefa: fica pra próxima rodada. Recusado (4xx): sai,
    com o porquê no log. A chave recusada, o sistema fora: para aqui. Devolve {'foram', 'esperam', 'recusados',
    'descartados', 'parou'}."""
    res = {'foram': 0, 'esperam': 0, 'recusados': 0, 'descartados': 0, 'parou': False}
    na_lista = {f"{x['documento']}|{x['familia']}" for x in lista}
    fila = []
    for chave in sorted(mem.d):
        e = mem.d[chave]
        pacs = [p for p in (e.get('fila') or []) if isinstance(p, dict)]
        if not pacs:
            continue
        if chave not in na_lista:
            # a empresa saiu da lista (a tarefa do mês concluída à mão, a obrigação desligada): a guia ficou pra trás
            res['descartados'] += len(pacs)
            e['fila'] = []
            continue
        fila.extend((chave, p) for p in pacs)
    mem.gravar()
    if not fila:
        return res
    env = sistema.EnvioReceita(cfg.valor('sistema', 'url'), cfg.valor('sistema', 'chave_publica'),
                               cfg.valor('sistema', 'chave_ponte'), reg)
    env.tempo = TEMPO
    esperam = []
    for i, (chave, p) in enumerate(fila[:MAX_POR_RODADA]):
        doc, fam = chave.split('|', 1)
        e = mem.d[chave]
        if p.get('mes') not in (mes, mes_antes(mes)):
            res['descartados'] += 1
            e['fila'].remove(p)
            mem.gravar()
            continue
        corpo, problema = _corpo(doc, fam, p, ambiente, pasta)
        if problema:
            reg(f'receita: parcelamentos — o pacote de {doc} ({p["mes"]}) não vai: {problema}', 'erro')
            res['descartados'] += 1
            e['fila'].remove(p)
            mem.gravar()
            continue
        resultado, status, detalhe = env.uma_vez(corpo)
        if resultado == envio.FOI:
            r = env.ultima_resposta if isinstance(env.ultima_resposta, dict) else {}
            if ambiente != 'producao' or (r.get('gravado') is True and r.get('tarefa') is True):
                res['foram'] += 1
                e['fila'].remove(p)
            else:
                res['esperam'] += 1
                porque = (r.get('motivo') if r.get('gravado') is not True else 'a tarefa do mês ainda não existe')
                esperam.append(f"{doc} ({porque or 'o sistema não gravou'})")
            mem.gravar()
            continue
        if resultado == envio.RECUSADO and status not in (401, 403):
            res['recusados'] += 1
            reg(f'receita: parcelamentos — o pacote de {doc} ({p["mes"]}) foi recusado pelo sistema (HTTP {status}'
                + (f' — {detalhe}' if detalhe else '') + ') — não vai de novo', 'erro')
            e['fila'].remove(p)
            mem.gravar()
            continue
        res['parou'] = True
        if resultado == envio.RECUSADO:
            porque = 'a chave foi recusada — confira a [sistema] chave_ponte (py -3 -m ponte chave mostra a impressão digital)'
        elif sistema.sem_chave(status, detalhe):
            porque = 'o sistema ainda não tem a chave da ponte'
        elif resultado == envio.CONFIG:
            porque = detalhe or 'a configuração não deixa mandar'
        else:
            porque = (f'HTTP {status}' if status else 'sem resposta') + (f' — {detalhe}' if detalhe else '')
        reg(f'receita: parcelamentos — o pacote de {doc} não foi ({porque}) — o resto vai na próxima rodada', 'erro')
        break
    partes = [f"{res['foram']} pacote(s) no sistema"]
    if res['esperam']:
        partes.append(f"{res['esperam']} esperam pra ir de novo: " + ', '.join(esperam[:10]) + (' …' if len(esperam) > 10 else ''))
    if res['recusados']:
        partes.append(f"{res['recusados']} recusado(s)")
    if res['descartados']:
        partes.append(f"{res['descartados']} ficaram pra trás (a empresa saiu da lista, ou o mês passou)")
    reg('receita: parcelamentos — ' + '; '.join(partes),
        'aviso' if res['esperam'] or res['recusados'] or res['parou'] else 'info')
    return res


# ---------------------------------------------------------------- a rodada e o comando

def rodada(cfg, cli, est, hoje, pasta, reg):
    """No fim da rodada de produção (receita rodar): a lista do sistema, as emissões e o envio. Nunca levanta exceção
    de propósito; o que der errado fica pra próxima."""
    resp, _status = sistema.pedir_parcelamentos(cfg, reg)
    if resp is None:
        return None
    lista, mes = resp['empresas'], resp['mes'] or mes_de(hoje)
    mem = Lembranca(pasta, gravar=True)
    mem.limpar(mes, reg)
    res = {}
    if not lista:
        reg('receita: parcelamentos — nenhuma empresa com a guia do mês a emitir')
    elif cli.fora:
        reg('receita: parcelamentos — o Serpro parou de responder nesta rodada: as guias ficam pra próxima', 'aviso')
    else:
        ctx = Contexto(cli, est, hoje, mes, pasta, reg, guardar=True)
        res = emitir(ctx, lista, mem)
        reg(f"receita: parcelamentos — {len(lista)} empresa(s) na lista, {res['empresas']} consultada(s) hoje: "
            f"{res['guias']} guia(s) emitida(s), {res['avisos']} aviso(s), {ctx.chamadas} chamada(s)")
    enviado = mandar(cfg, mem, lista, mes, reg, pasta=pasta)
    apagar_pdfs_velhos(pasta, mem, reg)
    return {'emissao': res, 'envio': enviado}


def rodar(demonstracao=False, falso=False, sem_enviar=False, empresas_max=None):
    """`py -3 -m ponte receita parcelas`: o mesmo da rodada, à parte — pra conferir (a demonstração, o --falso, o
    --sem-enviar) ou pra rodar de novo fora da hora."""
    from . import rodada as rodada_mod
    from .serpro import ErroConfig
    pronto = rodada_mod.preparar(demonstracao, falso, sem_enviar)
    if isinstance(pronto, int):
        return pronto
    base, cfg, reg, hoje, ambiente = pronto
    real = ambiente == 'producao'
    teto, problema = cfg.teto()
    if problema:
        reg(problema, 'aviso')
    pasta = est_mod.pasta_receita(base)
    est = est_mod.Estado(pasta, gravar=False) if real else None
    cont = est_mod.Contador(pasta, hoje, teto, contar=real)
    rotulo = {'producao': 'produção', 'demonstracao': 'ambiente de demonstração do Serpro',
              'falso': 'Serpro de mentira'}[ambiente]
    reg(f'receita: parcelamentos — ponte {VERSAO}, {rotulo}, {hoje:%d/%m/%Y}' + (' — sem enviar' if sem_enviar else ''))
    guardar = real and not sem_enviar
    srv_falso = None
    try:
        if falso:
            from .falso import ServidorFalso
            srv_falso = ServidorFalso()
            lista, mes = [dict(x) for x in EMPRESAS_FALSO], mes_de(hoje)
        elif ambiente == 'demonstracao':
            lista, mes = [dict(x) for x in EMPRESAS_DEMONSTRACAO], mes_de(hoje)
        else:
            resp, status = sistema.pedir_parcelamentos(cfg, reg)
            if resp is None:
                return NAO_ADIANTA if status in (401, 403) or status in sistema.NAO_PUBLICADA else TENTAR_DE_NOVO
            lista, mes = resp['empresas'], resp['mes'] or mes_de(hoje)
        total = len(lista)
        if empresas_max:
            lista = lista[:empresas_max]
        reg(f'receita: parcelamentos — {total} empresa(s) na lista'
            + (f' (só a(s) {len(lista)} primeira(s): --empresas {empresas_max})' if len(lista) < total else ''))
        mem = Lembranca(pasta if real else None, gravar=guardar)
        if guardar:
            mem.limpar(mes, reg)
        cli = rodada_mod.montar_cliente(cfg, ambiente, reg, cont, pasta, hoje, srv_falso)
        if est is not None:
            est.com_procurador = cli.tem_procurador()
        ctx = Contexto(cli, est, hoje, mes, pasta, reg, guardar=guardar, demonstracao=ambiente == 'demonstracao')
        res = emitir(ctx, lista, mem) if lista else {'guias': 0, 'avisos': 0, 'empresas': 0, 'parou': None}
        reg(f"receita: parcelamentos — {res['empresas']} empresa(s) consultada(s): {res['guias']} guia(s) emitida(s), "
            f"{res['avisos']} aviso(s), {ctx.chamadas} chamada(s)")
        for chave, e in sorted(mem.d.items()):
            for p in e.get('fila') or []:
                for g in p.get('guias') or []:
                    reg(f"receita: parcelamentos —   {chave}: {g['modalidade']} {g['parcela']}, PDF de "
                        f"{kb(g.get('tamanho'))} KB")
                for a in p.get('avisos') or []:
                    reg(f"receita: parcelamentos —   {chave}: aviso {a['tipo']}"
                        + (f" ({a['modalidade']})" if a.get('modalidade') else '')
                        + (f" {', '.join(a['parcelas'])}" if a.get('parcelas') else ''))
    except ErroConfig as e:
        reg(f'receita: {e}', 'erro')
        return NAO_ADIANTA
    except FileNotFoundError as e:
        reg(f'receita: {e}', 'erro')
        return NAO_ADIANTA
    finally:
        if srv_falso:
            srv_falso.fechar()
    if sem_enviar:
        reg('receita: parcelamentos — --sem-enviar: nada foi mandado nem lembrado')
        return OK
    if ambiente == 'demonstracao':
        reg('receita: parcelamentos — na demonstração as guias não vão pro sistema (as parcelas do trial são de anos atrás)')
        return OK
    enviado = mandar(cfg, mem, lista, mes, reg, pasta=pasta, ambiente=ambiente)
    if real:
        apagar_pdfs_velhos(pasta, mem, reg)
    return TENTAR_DE_NOVO if enviado['parou'] or (res.get('parou') and ctx.cli.fora) else OK
