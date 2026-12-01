"""Rascunho (01/12/2026), fora da ponte: o teste da busca das NFS-e das empresas da carteira na API de distribuição da
NFS-e Nacional (o ADN, `GET https://adn.nfse.gov.br/contribuintes/DFe/{NSU}?cnpjConsulta=…&lote=true`), com o
certificado do escritório (o e-CNPJ da [integra]) ou o do procurador (o e-CPF da [integra] procurador_*), em TLS mútuo.
O pedido da Thalia (01/12/2026): as NFS-e de serviços tomados das empresas, separadas por empresa e competência, com o
aviso das que chegam depois do mês (prestadores que emitem com a competência de um mês antes) e das que têm retenção.

As perguntas oficiais da NFS-e (a versão 1.4, de 18/11/2026: 17.7, 19.2, 19.3, 28.2 e 28.6) dizem que quem tem a
procuração eletrônica do serviço da NFS-e consulta a API de distribuição pelo cliente, com o próprio certificado; cada
chamada traz até 50 documentos depois do NSU informado, na ordem em que o ADN os recebeu; sem documento novo, esperar 1
hora antes de perguntar de novo pela mesma empresa. Este teste diz se isso vale pras nossas procurações.

SÓ LÊ. Nada sai do PC: as notas ficam na memória enquanto o teste conta e são descartadas (nenhum XML é gravado). A
cada empresa, grava em C:\\ponte-dominio\\nfse-teste\\ (fora do repositório) a cobertura de cada empresa (o documento,
qual certificado a API aceitou e quantos documentos vieram no primeiro lote) e, no fim, mostra na tela só os totais de
todas as empresas — nunca um CNPJ, um nome, uma chave de nota ou um valor. A conexão que o ADN fecha sem responder
ganha uma nova tentativa, como o 5xx; sem resposta em 3 empresas seguidas, a parte 1 para (e o resumo sai do que foi).

    py -3 ponte\\rascunhos\\nfse_teste.py --empresas 3 --so 1   (o ensaio: 3 empresas, só a parte 1)
    py -3 ponte\\rascunhos\\nfse_teste.py                       (a parte 1 em todas e a parte 2 nas 3 com mais notas)

Parte 1, a cobertura: uma chamada por empresa (o NSU 0, o primeiro lote), pelo certificado que a procuração da Receita
indica primeiro (o estado da ponte da Receita: a do CPF do procurador ou a do CNPJ do escritório) e, recusada, pelo
outro. Parte 2, a fundo: nas 3 empresas com mais documentos no primeiro lote, lê os lotes seguintes até acabar (no máximo
80 lotes por empresa) e conta: as notas por papel (prestador, tomador, intermediário), as tomadas por ano da
competência, as emitidas depois do fim do mês da competência (e quanto depois), as que chegaram ao ADN depois dele, as
com retenção (o ISS retido e os federais) e os eventos (o cancelamento).
"""
import argparse
import base64
import collections
import datetime
import gzip
import http.client
import json
import pathlib
import re
import sys
import time
import urllib.error
import urllib.request
import xml.etree.ElementTree as ET

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[2]))

from ponte import config  # noqa: E402
from ponte.log import Registro  # noqa: E402

ADN = 'https://adn.nfse.gov.br/contribuintes/DFe/'
LOTE = 50
LOTES_MAX = 80
PAUSA = 1.0        # segundos entre as chamadas
PRAZO = 60         # segundos por chamada
FORA_SEGUIDAS = 3  # empresas seguidas sem resposta do ADN: a parte 1 para
FAIXAS = ((5, 'até 5 dias'), (15, '6 a 15 dias'), (31, '16 a 31 dias'), (60, '32 a 60 dias'), (180, '61 a 180 dias'),
          (10 ** 6, 'mais de 180 dias'))


# ---------- a resposta ----------
def sem_numeros(texto, n=300):
    """O texto de um erro sem sequência de 6 dígitos ou mais (o CNPJ, a chave, o NSU) e numa linha só."""
    t = re.sub(r'\d[\d./-]{4,}\d', '…', str(texto or ''))
    return re.sub(r'\s+', ' ', t).strip()[:n]


def pega(d, *nomes):
    """O campo do JSON sem olhar maiúscula (a documentação e as respostas variam: LoteDFe, loteDFe…)."""
    if not isinstance(d, dict):
        return None
    baixos = {str(k).lower(): v for k, v in d.items()}
    for n in nomes:
        if n.lower() in baixos:
            return baixos[n.lower()]
    return None


def ler_json(corpo):
    try:
        return json.loads((corpo or b'').decode('utf-8'))
    except (UnicodeDecodeError, json.JSONDecodeError):
        return None


def erros_da(js):
    """Os erros que a API diz, como [(codigo, descricao sem números)]."""
    saida = []
    for chave in ('Erros', 'erros', 'Erro', 'mensagens', 'Alertas'):
        v = pega(js, chave)
        for e in (v if isinstance(v, list) else [v] if v else []):
            if isinstance(e, dict):
                saida.append((str(pega(e, 'Codigo', 'codigo', 'code') or ''),
                              sem_numeros(' '.join(str(x) for x in (pega(e, 'Descricao', 'descricao', 'mensagem', 'message'),
                                                                     pega(e, 'Complemento', 'complemento')) if x))))
            elif e:
                saida.append(('', sem_numeros(e)))
    return saida


def itens_do_lote(js):
    lote = pega(js, 'LoteDFe', 'loteDfe', 'documentos', 'Documentos')
    return [i for i in (lote if isinstance(lote, list) else []) if isinstance(i, dict)]


RECUSA = re.compile(r'procura|permiss|autoriza|não possui acesso|nao possui acesso|sem acesso|forbidden|não autorizado', re.I)
VAZIO = re.compile(r'nenhum|não (foram )?encontrad|nao (foram )?encontrad|not found', re.I)


def classificar(status, js):
    """'docs' | 'vazio' | 'recusada' | 'limite' | 'fora' (o ADN fora, ou a conexão sem resposta: status 0) | 'erro'."""
    if status == 429:
        return 'limite'
    if status == 0 or status >= 500:
        return 'fora'
    itens = itens_do_lote(js)
    if 200 <= status < 300 and itens:
        return 'docs'
    situacao = str(pega(js, 'StatusProcessamento', 'statusProcessamento', 'status') or '')
    textos = ' '.join(d for _, d in erros_da(js)) + ' ' + situacao
    if status in (401, 403) or RECUSA.search(textos):
        return 'recusada'
    if VAZIO.search(textos) or (200 <= status < 300 and not erros_da(js)) or (status == 404 and js is not None):
        return 'vazio'
    return 'erro'


def forma_da(status, js, tipo):
    """A forma da resposta, sem nenhum valor: o status, o tipo do conteúdo, as chaves do JSON, as do primeiro item e os
    erros (sem números) — pra saber como a API responde."""
    itens = itens_do_lote(js)
    return {
        'status': status, 'tipo': (tipo or '').split(';')[0],
        'chaves': sorted(js.keys()) if isinstance(js, dict) else None,
        'situacao': sem_numeros(pega(js, 'StatusProcessamento', 'statusProcessamento') or '', 80) if isinstance(js, dict) else None,
        'item': sorted(itens[0].keys()) if itens else None,
        'erros': erros_da(js)[:3],
    }


# ---------- o documento ----------
def descompactar(b64):
    bruto = base64.b64decode(b64 or '')
    if bruto[:2] == b'\x1f\x8b':
        bruto = gzip.decompress(bruto)
    return bruto.decode('utf-8')


def _local(tag):
    return tag.rsplit('}', 1)[-1] if isinstance(tag, str) else ''


def _acha(el, nome):
    if el is None:
        return None
    for e in el.iter():
        if _local(e.tag) == nome:
            return e
    return None


def _filho(el, nome):
    if el is None:
        return None
    for e in el:
        if _local(e.tag) == nome:
            return e
    return None


def _txt(el, nome):
    e = _acha(el, nome)
    return (e.text or '').strip() if e is not None and e.text else ''


def _doc(el):
    """O CNPJ ou o CPF de um grupo (prest, toma, interm, emit), só com letras e números."""
    for n in ('CNPJ', 'CPF'):
        e = _filho(el, n)
        if e is not None and e.text:
            return re.sub(r'[^0-9A-Za-z]', '', e.text).upper()
    return ''


def _num(t):
    try:
        return float(str(t).replace(',', '.'))
    except (TypeError, ValueError):
        return 0.0


def _dia(t):
    m = re.match(r'(\d{4})-(\d{2})-(\d{2})', str(t or ''))
    if not m:
        return None
    try:
        return datetime.date(int(m.group(1)), int(m.group(2)), int(m.group(3)))
    except ValueError:
        return None


def fim_do_mes(d):
    prox = datetime.date(d.year + (d.month == 12), d.month % 12 + 1, 1)
    return prox - datetime.timedelta(days=1)


def analisar(xml, documento):
    """O que o teste conta de um documento: {tipo: 'nfse' | 'evento' | 'outro', papel, competencia (date), emissao
    (date), retencoes (set), tpRetISSQN, tpRetPisCofins, evento}."""
    raiz = ET.fromstring(xml)
    inf = _acha(raiz, 'infNFSe')
    if inf is not None:
        dps = _acha(inf, 'infDPS')
        papeis = []
        if _doc(_acha(dps, 'prest')) == documento or _doc(_filho(inf, 'emit')) == documento:
            papeis.append('prestador')
        if _doc(_acha(dps, 'toma')) == documento:
            papeis.append('tomador')
        if _doc(_acha(dps, 'interm')) == documento:
            papeis.append('intermediario')
        ret = set()
        tp_iss = _txt(dps, 'tpRetISSQN')
        if tp_iss in ('2', '3'):
            ret.add('ISS')
        for campo, nome in (('vRetCP', 'INSS'), ('vRetIRRF', 'IRRF'), ('vRetCSLL', 'CSLL')):
            if _num(_txt(dps, campo)) > 0:
                ret.add(nome)
        tp_pc = _txt(dps, 'tpRetPisCofins')
        if tp_pc == '1':
            ret.add('PIS/Cofins')
        if _num(_txt(_filho(inf, 'valores'), 'vTotalRet')) > 0:
            ret.add('total retido')
        return {'tipo': 'nfse', 'papel': '+'.join(papeis) or 'outro', 'competencia': _dia(_txt(dps, 'dCompet')),
                'emissao': _dia(_txt(dps, 'dhEmi')) or _dia(_txt(inf, 'dhProc')), 'retencoes': ret,
                'tpRetISSQN': tp_iss or '-', 'tpRetPisCofins': tp_pc or '-'}
    if _acha(raiz, 'infEvento') is not None or _local(raiz.tag).lower() == 'evento':
        tipo = next((_local(e.tag)[1:] for e in raiz.iter() if re.fullmatch(r'e\d{6}', _local(e.tag))), '')
        return {'tipo': 'evento', 'evento': tipo or '?'}
    return {'tipo': 'outro', 'raiz': _local(raiz.tag)}


# ---------- a conversa com o ADN ----------
class Adn:
    def __init__(self, contextos, abrir=None, pausa=PAUSA, dormir=time.sleep):
        self.contextos = contextos          # {'escritorio': SSLContext, 'procurador': SSLContext}
        self.abrir = abrir or self._abrir
        self.pausa, self.dormir = pausa, dormir
        self.chamadas, self.segundos = 0, 0.0
        self.formas = collections.OrderedDict()   # (status, situação, erros) → a forma, uma vez

    def _abrir(self, url, via):
        class _SemRedirecionar(urllib.request.HTTPRedirectHandler):
            def redirect_request(self, *a, **k):
                return None
        abridor = urllib.request.build_opener(urllib.request.HTTPSHandler(context=self.contextos[via]), _SemRedirecionar())
        req = urllib.request.Request(url, headers={'Accept': 'application/json'})
        try:
            with abridor.open(req, timeout=PRAZO) as r:
                return r.status, r.read(), r.headers.get('Content-Type', '')
        except urllib.error.HTTPError as e:
            return e.code, e.read(), e.headers.get('Content-Type', '') if e.headers else ''
        except (OSError, http.client.HTTPException) as e:
            # a conexão que o ADN fecha sem responder (01/12/2026, na 21ª empresa: RemoteDisconnected, que derrubava o
            # teste inteiro), o tempo esgotado, a rede fora: vira "o ADN fora" (status 0), que ganha uma nova tentativa,
            # com o nome do erro no lugar do tipo do conteúdo (nada da empresa)
            return 0, b'', f'(sem resposta: {type(e).__name__})'

    def lote(self, documento, nsu, via):
        """(situação, json, itens): uma chamada, com uma nova tentativa no 429, no 5xx e na conexão sem resposta."""
        url = f'{ADN}{int(nsu)}?cnpjConsulta={documento}&lote=true'
        for tentativa in range(2):
            if self.chamadas:
                self.dormir(self.pausa)
            t0 = time.monotonic()
            status, corpo, tipo = self.abrir(url, via)
            self.chamadas += 1
            self.segundos += time.monotonic() - t0
            js = ler_json(corpo)
            situacao = classificar(status, js)
            f = forma_da(status, js, tipo)
            chave = (f['status'], f['situacao'], json.dumps(f['erros'], ensure_ascii=False), situacao)
            if chave not in self.formas:
                self.formas[chave] = dict(f, classe=situacao, via=via)
            if situacao in ('limite', 'fora') and tentativa == 0:
                self.dormir(60 if situacao == 'limite' else 5)
                continue
            return situacao, js, itens_do_lote(js)
        return situacao, js, itens_do_lote(js)


# ---------- as duas partes ----------
def ordem_das_vias(via_receita, vias):
    primeiro = 'procurador' if via_receita == 'procurador' else 'escritorio'
    return [v for v in (primeiro, 'escritorio' if primeiro == 'procurador' else 'procurador') if v in vias]


def max_nsu(itens):
    nsus = [int(n) for n in (pega(i, 'NSU', 'nsu') for i in itens) if str(n or '').isdigit()]
    return max(nsus) if nsus else None


def parte1(adn, empresas, vias_receita, reg, recentes=None, ao_avancar=None):
    """A cobertura: [{documento, via, situacao, primeiro_lote, ultimo_nsu}] e o porquê de ter parado no meio ('' quando
    foi até o fim). `recentes`: o que um teste de menos de 1 hora já perguntou ({documento: resultado}); a empresa que
    respondeu sem nota, ou recusou, não é perguntada de novo (sem documento novo, a API pede 1 hora antes de outra
    consulta da mesma empresa). `ao_avancar(cobertura)`: chamado a cada empresa (o main grava o arquivo ali, pra uma
    queda no meio não perder o que já foi perguntado). O ADN sem responder em FORA_SEGUIDAS empresas seguidas para."""
    cobertura, fora_seguidas = [], 0

    def avancou():
        if ao_avancar:
            ao_avancar(cobertura)

    for i, emp in enumerate(empresas, 1):
        doc = emp['documento']
        antes = (recentes or {}).get(doc)
        if antes and antes.get('situacao') in ('vazio', 'recusada'):
            cobertura.append(dict(antes, reaproveitada=True))
            avancou()
            continue
        tentadas, res = [], None
        for via in ordem_das_vias(vias_receita.get(doc), adn.contextos):
            situacao, _js, itens = adn.lote(doc, 0, via)
            tentadas.append((via, situacao))
            if situacao == 'limite':
                reg('nfse-teste: a API mandou esperar (429) duas vezes: paro a parte 1 aqui', 'erro')
                cobertura.append({'documento': doc, 'via': None, 'situacao': 'limite', 'tentadas': tentadas})
                avancou()
                return cobertura, 'a API mandou esperar'
            # recusada, ou um erro que pode ser do certificado (a API pode conferir a raiz do CNPJ): tenta o outro
            if situacao not in ('recusada', 'erro'):
                res = {'documento': doc, 'via': via if situacao in ('docs', 'vazio') else None, 'situacao': situacao,
                       'primeiro_lote': len(itens), 'ultimo_nsu': max_nsu(itens), 'tentadas': tentadas}
                break
        if res is None:   # nenhuma deu certo: recusada se alguma recusou, senão o erro
            res = {'documento': doc, 'via': None, 'primeiro_lote': 0, 'ultimo_nsu': None, 'tentadas': tentadas,
                   'situacao': 'recusada' if any(s == 'recusada' for _, s in tentadas) else 'erro'}
        cobertura.append(res)
        avancou()
        fora_seguidas = fora_seguidas + 1 if res['situacao'] == 'fora' else 0
        if fora_seguidas >= FORA_SEGUIDAS:
            reg(f'nfse-teste: o ADN não respondeu em {FORA_SEGUIDAS} empresas seguidas: paro a parte 1 aqui', 'erro')
            return cobertura, f'o ADN não respondeu em {FORA_SEGUIDAS} empresas seguidas'
        if i % 10 == 0:
            print(f'  … {i} de {len(empresas)} empresas')
    return cobertura, ''


def coberturas_recentes(pasta, agora=None, horas=1):
    """{documento: resultado} dos testes de menos de `horas` hora(s) (o mais novo vale)."""
    agora = agora or time.time()
    saida = {}
    for arq in sorted(pathlib.Path(pasta).glob('cobertura-*.json')):
        try:
            if agora - arq.stat().st_mtime > horas * 3600:
                continue
            for c in json.loads(arq.read_text(encoding='utf-8')):
                if isinstance(c, dict) and c.get('documento'):
                    saida[c['documento']] = c
        except (OSError, ValueError):
            continue
    return saida


def faixa(dias):
    return next(rot for teto, rot in FAIXAS if dias <= teto)


def parte2(adn, cob, reg, lotes_max=LOTES_MAX):
    """A fundo, numa empresa: os lotes até acabar. Devolve as contagens (sem nada que identifique a empresa)."""
    c = {'lotes': 0, 'documentos': 0, 'nfse': 0, 'eventos': collections.Counter(), 'outros': 0, 'ilegiveis': 0,
         'papel': collections.Counter(), 'tomadas_por_ano': collections.Counter(), 'tomadas_sem_competencia': 0,
         'emitidas_depois': collections.Counter(), 'no_adn_depois': collections.Counter(),
         'com_retencao': 0, 'retencoes': collections.Counter(), 'tpRetISSQN': collections.Counter(),
         'tpRetPisCofins': collections.Counter(), 'meses': set(), 'acabou': False, 'parou': ''}
    nsu, doc, via = 0, cob['documento'], cob['via']
    while c['lotes'] < lotes_max:
        situacao, _js, itens = adn.lote(doc, nsu, via)
        c['lotes'] += 1
        if situacao == 'vazio':
            c['acabou'] = True
            break
        if situacao != 'docs':
            c['parou'] = situacao
            break
        for it in itens:
            c['documentos'] += 1
            try:
                a = analisar(descompactar(pega(it, 'ArquivoXml', 'arquivoXml', 'xml')), doc)
            except Exception:
                c['ilegiveis'] += 1
                continue
            if a['tipo'] == 'evento':
                c['eventos'][a['evento']] += 1
                continue
            if a['tipo'] != 'nfse':
                c['outros'] += 1
                continue
            c['nfse'] += 1
            c['papel'][a['papel']] += 1
            if a['emissao']:
                c['meses'].add(a['emissao'].strftime('%Y-%m'))
            if 'tomador' not in a['papel']:
                continue
            comp = a['competencia']
            if comp is None:
                c['tomadas_sem_competencia'] += 1
            else:
                c['tomadas_por_ano'][comp.year] += 1
                fim = fim_do_mes(comp)
                if a['emissao'] and a['emissao'] > fim:
                    c['emitidas_depois'][faixa((a['emissao'] - fim).days)] += 1
                gerada = _dia(pega(it, 'DataHoraGeracao', 'dataHoraGeracao'))
                if gerada and gerada > fim:
                    c['no_adn_depois'][faixa((gerada - fim).days)] += 1
            c['tpRetISSQN'][a['tpRetISSQN']] += 1
            c['tpRetPisCofins'][a['tpRetPisCofins']] += 1
            if a['retencoes']:
                c['com_retencao'] += 1
                for r in a['retencoes']:
                    c['retencoes'][r] += 1
        proximo = max_nsu(itens)
        if len(itens) < LOTE or proximo is None or proximo <= nsu:
            c['acabou'] = True        # o lote veio incompleto: acabou (não pergunta de novo: a regra da 1 hora)
            break
        nsu = proximo
    if not c['acabou'] and not c['parou']:
        c['parou'] = f'o teto de {lotes_max} lotes'
    return c


# ---------- o certificado ----------
def contextos(cfg, reg):
    from ponte.receita import serpro
    pasta_tmp = config.pasta() / 'nfse-teste' / 'tmp'
    ctx = {}
    pfx, senha = cfg.valor('integra', 'certificado'), cfg.valor('integra', 'senha_certificado')
    if pfx:
        try:
            ctx['escritorio'] = serpro.contexto_com_certificado(pfx, senha, pasta_tmp)
        except serpro.ErroConfig as e:
            reg(f'nfse-teste: o certificado do escritório não abriu ({e})', 'erro')
    proc, problema = cfg.procurador()
    if proc:
        try:
            ctx['procurador'] = serpro.contexto_com_certificado(proc['certificado'], proc['senha'], pasta_tmp)
        except serpro.ErroConfig as e:
            reg(f'nfse-teste: o certificado do procurador não abriu ({e})', 'erro')
    elif problema:
        reg(f'nfse-teste: {problema}', 'erro')
    return ctx


# ---------- o resumo ----------
def resumo_parte1(cob, interrompida):
    cont = collections.Counter(c['situacao'] for c in cob)
    por_via = collections.Counter(c['via'] for c in cob if c['situacao'] in ('docs', 'vazio'))
    cheios = sum(1 for c in cob if c['situacao'] == 'docs' and c.get('primeiro_lote', 0) >= LOTE)
    motivo = interrompida if isinstance(interrompida, str) else ('a API mandou esperar' if interrompida else '')
    linhas = [f'parte 1: {len(cob)} empresa(s) consultada(s)' + (f' (parou no meio: {motivo})' if motivo else ''),
              f'  com nota: {cont["docs"]} (o primeiro lote cheio, {LOTE}: {cheios})',
              f'  a API respondeu sem nota: {cont["vazio"]}',
              f'  aceitas pelo certificado do escritório: {por_via["escritorio"]} · pelo do procurador: {por_via["procurador"]}',
              f'  recusadas pelos dois (sem a procuração da NFS-e, ao que parece): {cont["recusada"]}',
              f'  erro: {cont["erro"]} · o ADN fora: {cont["fora"]} · limite: {cont["limite"]}']
    return linhas


def resumo_parte2(letra, c):
    ordem = [rot for _, rot in FAIXAS]
    fx = lambda cnt: ', '.join(f'{rot}: {cnt[rot]}' for rot in ordem if cnt.get(rot)) or 'nenhuma'
    meses = sorted(c['meses'])
    linhas = [f'empresa {letra}: {c["lotes"]} lote(s), {c["documentos"]} documento(s) — {c["nfse"]} NFS-e, '
              f'{sum(c["eventos"].values())} evento(s) ({", ".join(f"{k}: {v}" for k, v in sorted(c["eventos"].items())) or "nenhum"}), '
              f'{c["outros"]} outro(s), {c["ilegiveis"]} ilegível(is); ' + ('leu até o fim' if c['acabou'] else 'parou: ' + c['parou']),
              f'  emitidas de {meses[0]} a {meses[-1]}' if meses else '  sem data de emissão',
              '  o papel da empresa: ' + (', '.join(f'{k}: {v}' for k, v in sorted(c['papel'].items())) or 'nenhum'),
              '  tomadas por ano da competência: ' + (', '.join(f'{k}: {v}' for k, v in sorted(c['tomadas_por_ano'].items())) or 'nenhuma')
              + (f' (sem competência: {c["tomadas_sem_competencia"]})' if c['tomadas_sem_competencia'] else ''),
              '  tomadas emitidas depois do fim do mês da competência: ' + fx(c['emitidas_depois']),
              '  tomadas que chegaram ao ADN depois do fim do mês da competência: ' + fx(c['no_adn_depois']),
              f'  tomadas com retenção: {c["com_retencao"]} (' + (', '.join(f'{k}: {v}' for k, v in sorted(c['retencoes'].items())) or 'nenhuma') + ')',
              '  tpRetISSQN nas tomadas: ' + ', '.join(f'{k}: {v}' for k, v in sorted(c['tpRetISSQN'].items()))
              + ' · tpRetPisCofins: ' + ', '.join(f'{k}: {v}' for k, v in sorted(c['tpRetPisCofins'].items()))]
    return linhas


def main(argv=None):
    ap = argparse.ArgumentParser(description='O teste da busca das NFS-e no ADN (só lê; nada sai do PC).')
    ap.add_argument('--empresas', type=int, default=0, help='só as N primeiras empresas da lista (o ensaio)')
    ap.add_argument('--so', choices=('1', '2'), help='só a parte 1 (a cobertura) ou a parte 2 (a fundo, depois da 1)')
    args = ap.parse_args(argv)
    try:
        sys.stdout.reconfigure(encoding='utf-8')
    except Exception:
        pass

    cfg = config.carregar()
    if not cfg.existe or cfg.erro_leitura or cfg.falta(list(config.CAMPOS_SISTEMA)):
        print('a configuração da ponte não deixa rodar (o config.ini)')
        return 2
    reg = Registro(config.pasta() / 'logs', segredos=cfg.segredos())
    ctx = contextos(cfg, reg)
    if not ctx:
        print('nenhum certificado abriu: paro aqui')
        return 2
    print('certificados: ' + ' e '.join(sorted(ctx)))

    from ponte.receita import estado as est_mod
    from ponte.receita.sistema import pedir_empresas
    lista, status = pedir_empresas(cfg, reg)
    if lista is None:
        print('o sistema não deu a lista das empresas' + (f' (HTTP {status})' if status else ''))
        return 1
    empresas = [e for e in lista if len(e['documento']) == 14]
    if args.empresas:
        empresas = empresas[:args.empresas]
    est = est_mod.Estado(est_mod.pasta_receita(config.pasta()), gravar=False)
    vias = est.vias([e['documento'] for e in empresas])
    print(f'{len(empresas)} empresa(s) com CNPJ; a procuração da Receita: '
          f'{sum(1 for v in vias.values() if v == "procurador")} pro CPF do procurador, '
          f'{sum(1 for v in vias.values() if v == "escritorio")} pro CNPJ do escritório')

    adn = Adn(ctx)
    t0 = time.monotonic()
    saida = config.pasta() / 'nfse-teste'
    saida.mkdir(parents=True, exist_ok=True)
    recentes = coberturas_recentes(saida)
    agora = datetime.datetime.now().strftime('%Y%m%d-%H%M%S')
    arq_cob = saida / f'cobertura-{agora}.json'
    parcial = []

    def guardar(cobertura):
        # a cada empresa: uma queda no meio não perde o que já foi perguntado (e a regra da 1 hora vale pra elas)
        parcial[:] = cobertura
        arq_cob.write_text(json.dumps(cobertura, ensure_ascii=False, indent=1), encoding='utf-8')

    try:
        cob, interrompida = parte1(adn, empresas, vias, reg, recentes, ao_avancar=guardar)
    except Exception as e:   # o que o rascunho não previu: o resumo sai com o que já foi perguntado
        reg(f'nfse-teste: a parte 1 parou com um erro ({type(e).__name__})', 'erro')
        cob, interrompida = list(parcial), f'um erro que o rascunho não previu ({type(e).__name__})'
    if any(c.get('reaproveitada') for c in cob):
        print(f'  {sum(1 for c in cob if c.get("reaproveitada"))} empresa(s) sem nota ou recusada(s) no ensaio de menos de 1 hora: não perguntei de novo')
    linhas = resumo_parte1(cob, interrompida)
    por_letra = {}
    if args.so != '1' and not interrompida:
        alvos = sorted([c for c in cob if c['situacao'] == 'docs'], key=lambda c: -c.get('primeiro_lote', 0))[:3]
        for letra, c in zip('ABC', alvos):
            print(f'  parte 2: empresa {letra}…')
            try:
                por_letra[letra] = parte2(adn, c, reg)
            except Exception as e:
                reg(f'nfse-teste: a parte 2 parou com um erro ({type(e).__name__})', 'erro')
                linhas.append(f'parte 2, empresa {letra}: parou com um erro que o rascunho não previu ({type(e).__name__})')
                break
            linhas += resumo_parte2(letra, por_letra[letra])
    linhas.append(f'chamadas ao ADN: {adn.chamadas}, em {adn.segundos:.0f} s de resposta ({adn.segundos / max(adn.chamadas, 1):.1f} s por chamada); '
                  f'o teste levou {time.monotonic() - t0:.0f} s')
    linhas.append('as respostas diferentes que a API deu (a forma, sem valores):')
    for f in adn.formas.values():
        linhas.append('  ' + json.dumps(f, ensure_ascii=False))

    arq_cob.write_text(json.dumps(cob, ensure_ascii=False, indent=1), encoding='utf-8')
    (saida / f'resumo-{agora}.txt').write_text('\n'.join(linhas) + '\n', encoding='utf-8')
    print('\n===== PARA O REGISTRO (só totais) =====')
    print('\n'.join(linhas))
    print(f'(a cobertura de cada empresa ficou em {saida}, fora do repositório)')
    return 0


if __name__ == '__main__':
    sys.exit(main())
