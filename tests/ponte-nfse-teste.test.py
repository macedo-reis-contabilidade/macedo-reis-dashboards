"""Teste do rascunho do teste das NFS-e (ponte/rascunhos/nfse_teste.py, 01/12/2026), com um ADN de mentira: a parte 1
(qual certificado a API aceita, o recusado e o erro que tentam o outro, a resposta sem nota), a parte 2 (os lotes até
acabar, o papel da empresa, as tomadas emitidas e chegadas depois do mês da competência, as retenções, os eventos) e
que o resumo não leva CNPJ, chave nem nome.

    py -3 tests/ponte-nfse-teste.test.py
"""
import base64
import gzip
import json
import pathlib
import re
import sys

sys.dont_write_bytecode = True
try: sys.stdout.reconfigure(encoding='utf-8')
except Exception: pass
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1]))
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1] / 'ponte' / 'rascunhos'))

import nfse_teste as T  # noqa: E402

falhas = 0
def ok(cond, msg):
    global falhas
    print(('  ✓ ' if cond else '  ✗ ') + msg)
    if not cond: falhas += 1

NS = 'http://www.sped.fazenda.gov.br/nfse'
A, B, C, D, E = '11111111000191', '22222222000191', '33333333000191', '44444444000191', '55555555000191'
FORN = '99999999000191'

def nfse(n, prest, toma, comp, emi, iss_ret=False, irrf='0.00', pc='2', interm=None):
    return f'''<?xml version="1.0" encoding="UTF-8"?>
<NFSe xmlns="{NS}" versao="1.00"><infNFSe Id="NFS4318002{n:041d}">
<xLocEmi>Cidade</xLocEmi><nNFSe>{n}</nNFSe><dhProc>{emi}T10:00:00-03:00</dhProc>
<emit><CNPJ>{prest}</CNPJ><xNome>FORNECEDOR</xNome></emit>
<valores><vLiq>100.00</vLiq>{'<vTotalRet>1.50</vTotalRet>' if irrf != '0.00' else ''}</valores>
<DPS versao="1.00"><infDPS Id="DPS{n:042d}"><dhEmi>{emi}T09:00:00-03:00</dhEmi><dCompet>{comp}</dCompet>
<prest><CNPJ>{prest}</CNPJ></prest><toma><CNPJ>{toma}</CNPJ><xNome>TOMADOR</xNome></toma>
{f'<interm><CNPJ>{interm}</CNPJ></interm>' if interm else ''}
<valores><vServPrest><vServ>100.00</vServ></vServPrest><trib><tribMun><tribISSQN>1</tribISSQN><tpRetISSQN>{'2' if iss_ret else '1'}</tpRetISSQN></tribMun>
<tribFed><piscofins><CST>01</CST><tpRetPisCofins>{pc}</tpRetPisCofins></piscofins><vRetIRRF>{irrf}</vRetIRRF></tribFed></trib></valores>
</infDPS></DPS></infNFSe></NFSe>'''

def evento(n, tipo='101101'):
    return f'''<?xml version="1.0" encoding="UTF-8"?><evento xmlns="{NS}" versao="1.00"><infEvento Id="EVT{n}">
<dhProc>2026-11-10T10:00:00-03:00</dhProc><nSeqEvento>1</nSeqEvento><pedRegEvento><infPedReg><chNFSe>{n:050d}</chNFSe><e{tipo}><xDesc>Cancelamento</xDesc></e{tipo}></infPedReg></pedRegEvento></infEvento></evento>'''

def b64(xml):
    return base64.b64encode(gzip.compress(xml.encode('utf-8'))).decode('ascii')

# os documentos de A: 120 — 100 NFS-e tomadas (10 com a competência de outubro emitidas em novembro, 5 com o ISS retido,
# 3 com IRRF), 15 em que A é a prestadora e 5 eventos de cancelamento
def docs_de_A():
    out = []
    for i in range(120):
        nsu = 1000 + i
        if i < 100:
            emi = '2026-11-03' if i < 10 else '2026-10-15'
            xml = nfse(i, FORN, A, '2026-10-01', emi, iss_ret=(10 <= i < 15), irrf='1.50' if 15 <= i < 18 else '0.00')
            gerada = '2026-11-04T08:00:00' if i < 10 else '2026-10-15T09:00:00'
        elif i < 115:
            xml, gerada = nfse(i, A, FORN, '2026-09-01', '2026-09-20'), '2026-09-20T09:00:00'
        else:
            xml, gerada = evento(i), '2026-11-10T10:00:00'
        out.append({'NSU': nsu, 'ChaveAcesso': '4' * 50, 'TipoDocumento': 'NFSE', 'ArquivoXml': b64(xml), 'DataHoraGeracao': gerada})
    return out

DOCS = {A: docs_de_A(), B: [{'NSU': 7, 'ArquivoXml': b64(nfse(1, FORN, B, '2026-11-01', '2026-11-05'))} for _ in range(3)],
        E: [{'NSU': 500 + i, 'ArquivoXml': b64(nfse(i, FORN, E, '2026-08-01', '2026-08-10'))} for i in range(50)]}
chamadas = []

def resposta(status, corpo):
    return status, json.dumps(corpo).encode('utf-8'), 'application/json; charset=utf-8'

def abrir(url, via):
    m = re.match(r'https://adn\.nfse\.gov\.br/contribuintes/DFe/(\d+)\?cnpjConsulta=(\w+)&lote=true$', url)
    assert m, url
    nsu, doc = int(m.group(1)), m.group(2)
    chamadas.append((doc, nsu, via))
    if doc == C or (doc == A and via == 'escritorio'):
        return resposta(403, {'StatusProcessamento': 'REJEICAO', 'Erros': [{'Codigo': 'E2010', 'Descricao': f'O contribuinte {doc} não possui procuração para o certificado'}]})
    if doc == E and via == 'escritorio':
        return resposta(400, {'Erros': [{'Codigo': 'E9999', 'Descricao': f'cnpjConsulta {doc} de outra raiz'}]})
    docs = [d for d in DOCS.get(doc, []) if d['NSU'] > nsu][:50]
    if not docs:
        return resposta(404, {'StatusProcessamento': 'NENHUM_DOCUMENTO_LOCALIZADO', 'LoteDFe': []})
    return resposta(200, {'StatusProcessamento': 'DOCUMENTOS_LOCALIZADOS', 'LoteDFe': docs})

def main():
    dormidas = []
    adn = T.Adn({'escritorio': object(), 'procurador': object()}, abrir=abrir, dormir=dormidas.append)
    empresas = [{'documento': d} for d in (A, B, C, D, E)]
    erros = []
    cob, parou = T.parte1(adn, empresas, {B: 'escritorio'}, lambda m, n='info': erros.append(m))
    por = {c['documento']: c for c in cob}
    print('A parte 1, a cobertura:')
    ok(not parou and len(cob) == 5, 'as 5 empresas consultadas')
    ok(por[A]['situacao'] == 'docs' and por[A]['via'] == 'procurador' and por[A]['tentadas'] == [['escritorio', 'recusada'], ['procurador', 'docs']] or
       por[A]['tentadas'] == [('escritorio', 'recusada'), ('procurador', 'docs')], f'A: o escritório recusado, o procurador aceito ({por[A]["tentadas"]})')
    ok(por[A]['primeiro_lote'] == 50 and por[A]['ultimo_nsu'] == 1049, 'A: o primeiro lote cheio, até o NSU 1049')
    ok(por[B]['situacao'] == 'docs' and por[B]['via'] == 'escritorio' and len(por[B]['tentadas']) == 1, 'B: aceita pelo escritório na primeira')
    ok(por[C]['situacao'] == 'recusada' and por[C]['via'] is None and len(por[C]['tentadas']) == 2, 'C: recusada pelos dois')
    ok(por[D]['situacao'] == 'vazio' and por[D]['via'] == 'escritorio', 'D: a API respondeu sem nota (fica a via que respondeu)')
    ok(por[E]['situacao'] == 'docs' and por[E]['via'] == 'procurador' and [s for _, s in por[E]['tentadas']] == ['erro', 'docs'], 'E: o erro do escritório tenta o procurador')
    r1 = T.resumo_parte1(cob, parou)
    ok(r1[1].startswith('  com nota: 3 (o primeiro lote cheio, 50: 2)') and 'escritório: 2 · pelo do procurador: 2' in r1[3] and r1[4].endswith(': 1'), f'o resumo da parte 1 ({r1})')
    ok(all(f['erros'] == [] or all(d.find('…') >= 0 or not re.search(r'\d{6}', d) for _, d in f['erros']) for f in adn.formas.values()), 'as formas das respostas sem o CNPJ nos erros')
    ok(any(f['status'] == 403 and f['classe'] == 'recusada' for f in adn.formas.values()) and any(f['classe'] == 'vazio' for f in adn.formas.values()), 'as formas guardam a recusa e a resposta vazia, uma vez cada')

    print('A parte 2, a fundo:')
    n0 = len(chamadas)
    ca = T.parte2(adn, por[A], lambda m, n='info': None)
    ok(ca['lotes'] == 3 and ca['documentos'] == 120 and ca['acabou'] and len(chamadas) - n0 == 3, f'A: 3 lotes (50, 50 e 20), 120 documentos, sem perguntar de novo depois do lote incompleto ({ca["lotes"]}, {ca["documentos"]})')
    ok(ca['nfse'] == 115 and ca['eventos'] == {'101101': 5}, f'115 NFS-e e 5 cancelamentos ({ca["nfse"]}, {dict(ca["eventos"])})')
    ok(ca['papel'] == {'tomador': 100, 'prestador': 15}, f'o papel de A ({dict(ca["papel"])})')
    ok(ca['tomadas_por_ano'] == {2026: 100}, 'as tomadas pelo ano da competência')
    ok(ca['emitidas_depois'] == {'até 5 dias': 10}, f'10 tomadas de outubro emitidas em 03/11: até 5 dias depois do fim do mês ({dict(ca["emitidas_depois"])})')
    ok(ca['no_adn_depois'] == {'até 5 dias': 10}, 'e chegadas ao ADN em 04/11')
    ok(ca['com_retencao'] == 8 and ca['retencoes'] == {'ISS': 5, 'IRRF': 3, 'total retido': 3}, f'as retenções ({ca["com_retencao"]}, {dict(ca["retencoes"])})')
    ok(ca['tpRetISSQN'] == {'1': 95, '2': 5}, 'o tpRetISSQN das tomadas, contado')
    ce = T.parte2(adn, por[E], lambda m, n='info': None)
    ok(ce['lotes'] == 2 and ce['documentos'] == 50 and ce['acabou'], f'E: o lote cheio e depois a resposta vazia — acabou ({ce["lotes"]})')
    linhas = T.resumo_parte2('A', ca)
    texto = '\n'.join(r1 + linhas)
    ok('tomadas emitidas depois do fim do mês da competência: até 5 dias: 10' in texto and 'tomadas com retenção: 8' in texto, 'o resumo da parte 2')
    ok(not re.search(r'\d{11,}', texto) and FORN not in texto and A not in texto, 'o resumo sem CNPJ, chave ou número comprido')
    ok(len(dormidas) == len(chamadas) - 1 and set(dormidas) == {T.PAUSA}, f'uma pausa de {T.PAUSA} s entre as chamadas')

    print('O ensaio de menos de 1 hora:')
    n0 = len(chamadas)
    cob3, _ = T.parte1(adn, empresas, {B: 'escritorio'}, lambda m, n='info': None, recentes={c['documento']: c for c in cob})
    pergs = [d for d, _, _ in chamadas[n0:]]
    ok(C not in pergs and D not in pergs and A in pergs and B in pergs and E in pergs and sum(1 for c in cob3 if c.get('reaproveitada')) == 2,
       'a recusada e a sem nota do ensaio não são perguntadas de novo; as com nota, sim')
    import tempfile, os, time as _t
    with tempfile.TemporaryDirectory() as tmp:
        (pathlib.Path(tmp) / 'cobertura-20261201-0900.json').write_text(json.dumps([{'documento': D, 'situacao': 'vazio'}]), encoding='utf-8')
        velho = pathlib.Path(tmp) / 'cobertura-20261201-0700.json'
        velho.write_text(json.dumps([{'documento': C, 'situacao': 'recusada'}]), encoding='utf-8')
        os.utime(velho, (_t.time() - 7200, _t.time() - 7200))
        rec = T.coberturas_recentes(tmp)
        ok(set(rec) == {D}, f'só os testes de menos de 1 hora contam ({sorted(rec)})')

    print('O ADN que manda esperar:')
    vez = {'n': 0}
    def limite(url, via):
        vez['n'] += 1
        return resposta(429, {'Erros': [{'Descricao': 'Muitas requisições'}]})
    adn2 = T.Adn({'escritorio': object()}, abrir=limite, dormir=lambda s: None)
    msgs = []
    cob2, parou2 = T.parte1(adn2, empresas, {}, lambda m, n='info': msgs.append(m))
    ok(parou2 and len(cob2) == 1 and cob2[0]['situacao'] == 'limite' and vez['n'] == 2 and msgs, 'o 429 duas vezes para a parte 1 na primeira empresa, com o aviso')

    print('A conexão que o ADN fecha sem responder (01/12/2026, a 21ª empresa):')
    import http.client
    import urllib.request
    class _Abridor:
        def open(self, req, timeout=None):
            raise http.client.RemoteDisconnected('Remote end closed connection without response')
    original = urllib.request.build_opener
    urllib.request.build_opener = lambda *a, **k: _Abridor()
    try:
        r = T.Adn({'escritorio': None})._abrir(T.ADN + '0?cnpjConsulta=X&lote=true', 'escritorio')
    finally:
        urllib.request.build_opener = original
    ok(r == (0, b'', '(sem resposta: RemoteDisconnected)') and T.classificar(r[0], None) == 'fora',
       f'o _abrir não derruba o teste: vira "o ADN fora", com o nome do erro ({r})')
    vez3, dorm3 = {'n': 0}, []
    def cai_uma_vez(url, via):
        vez3['n'] += 1
        return (0, b'', '(sem resposta: RemoteDisconnected)') if vez3['n'] == 1 else abrir(url, via)
    adn3 = T.Adn({'escritorio': object(), 'procurador': object()}, abrir=cai_uma_vez, dormir=dorm3.append)
    sit3, _, itens3 = adn3.lote(B, 0, 'escritorio')
    ok(sit3 == 'docs' and len(itens3) == 3 and vez3['n'] == 2 and 5 in dorm3, 'a queda ganha uma nova tentativa depois de 5 s, e a segunda responde')
    gravados = []
    def mudo(url, via):
        return 0, b'', '(sem resposta: TimeoutError)'
    adn4 = T.Adn({'escritorio': object()}, abrir=mudo, dormir=lambda s: None)
    msgs4 = []
    cob4, parou4 = T.parte1(adn4, empresas, {}, lambda m, n='info': msgs4.append(m), ao_avancar=lambda c: gravados.append(len(c)))
    ok(parou4 == f'o ADN não respondeu em {T.FORA_SEGUIDAS} empresas seguidas' and len(cob4) == T.FORA_SEGUIDAS and msgs4,
       f'sem resposta em {T.FORA_SEGUIDAS} empresas seguidas, a parte 1 para, com o aviso ({parou4!r})')
    ok(gravados == list(range(1, T.FORA_SEGUIDAS + 1)), f'a cobertura vai pro arquivo a cada empresa ({gravados})')
    r4 = T.resumo_parte1(cob4, parou4)
    ok(r4[0].endswith(f'(parou no meio: o ADN não respondeu em {T.FORA_SEGUIDAS} empresas seguidas)') and r4[-1].endswith(f'o ADN fora: {T.FORA_SEGUIDAS} · limite: 0'),
       f'o resumo diz por que parou ({r4[0]})')
    gravados5 = []
    cob5, parou5 = T.parte1(adn, empresas, {B: 'escritorio'}, lambda m, n='info': None, ao_avancar=lambda c: gravados5.append(len(c)))
    ok(parou5 == '' and gravados5 == [1, 2, 3, 4, 5], 'até o fim: o porquê vazio e o arquivo gravado a cada uma das 5')
    def fora_e_volta(url, via):
        return (0, b'', '(sem resposta: OSError)') if re.search(r'cnpjConsulta=(%s|%s)&' % (A, B), url) else abrir(url, via)
    adn6 = T.Adn({'escritorio': object(), 'procurador': object()}, abrir=fora_e_volta, dormir=lambda s: None)
    cob6, parou6 = T.parte1(adn6, empresas, {}, lambda m, n='info': None)
    ok(parou6 == '' and [c['situacao'] for c in cob6][:2] == ['fora', 'fora'] and len(cob6) == 5,
       'duas empresas sem resposta e a terceira responde: segue até o fim')

    print('\nTudo certo.' if not falhas else f'\n{falhas} falha(s).')
    sys.exit(1 if falhas else 0)

if __name__ == '__main__':
    main()
