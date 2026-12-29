"""Teste do leitor da NFS-e Nacional da ponte (ponte/nfse_xml.py, 08/12/2026): os mesmos XMLs no leitor do PC e no
importador do sistema (assets/js/importar-xml.js, o parseXml, dentro do Chromium do harness, que tem DOMParser) — a nota,
o item do serviço, a competência e as retenções têm de sair iguais, campo a campo, e o evento com o mesmo tipo, a mesma
chave e a mesma decisão de cancelar, pra NFS-e tomada que a ponte manda ser a que a importação dos XMLs gravaria.

    python tests/harness/nfse-leitor.py

Os XMLs são inventados (repositório público — nada de nota de cliente). Confere: as retenções pelo tomador (o ISS, o IRRF
e o PIS, a Cofins e a CSLL somados no vRetCSLL, com o tipo) e o total; o ISS retido pelo intermediário e o não retido; a
contribuição previdenciária retida; o tomador com CPF, no exterior (com e sem o NIF) e sem tomador; o CNPJ com letras; a
emissão pela competência e pelo processamento; os códigos fora da lista; os números e os textos com espaço nas pontas;
duas notas no mesmo XML; o MEI e o Simples; e os eventos (os quatro que cancelam, o indeferido que não cancela, o sem
processamento e a chave inválida); e o leiaute 1.02 (29/12/2026), com letras no código da chave. E o que o importador não grava como NFS-e Nacional (o pedido de evento, a DPS, a NF-e,
a NFS-e municipal, a chave inválida, a nota sem data, o evento de NF-e e o XML quebrado), que o leitor do PC também não lê.
Termina com código 1 se alguma checagem falhar. Pré-requisito: pip install playwright e python -m playwright install chromium
"""
import pathlib
import re
import sys

sys.dont_write_bytecode = True
try:
    sys.stdout.reconfigure(encoding='utf-8')
except Exception:
    pass
AQUI = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(AQUI))
sys.path.insert(0, str(AQUI.parents[1]))
from conferir import montar_site, servir, SITE  # noqa: E402
from ponte import nfse_xml  # noqa: E402
from ponte.notas.xml import Ilegivel  # noqa: E402

RX_CHAVE_NFSE = re.compile(r'^\d{9}[0-9A-Z]{14}\d{22}[0-9A-Z]{4}\d$')
PREST = '99000111000100'
TOMA = '22333444000100'
CNPJ_ALFA = '12ABC34501DE35'


def chave(n, emit=PREST):
    return '432150122' + emit + str(n).rjust(27, '0')


def chave_102(n, emit=PREST, codigo='A1B2'):
    """A do leiaute 1.02 (a NT 009, desde a noite de 08/12/2026): o número, o mês, a série da DPS e o código com letras."""
    return '432150122' + emit + str(n).rjust(13, '0') + '2612' + '70000' + codigo + '7'


def nfse(ch, toma=f'<toma><CNPJ>{TOMA}</CNPJ><xNome>TOMADORA TESTE LTDA</xNome><end><endNac><cMun>4321501</cMun></endNac>'
                  '</end></toma>',
         emit=f'<emit><CNPJ>{PREST}</CNPJ><xNome>PRESTADOR TESTE LTDA</xNome><enderNac><cMun>4314050</cMun><UF>RS</UF>'
              '</enderNac></emit>',
         dh='<dhEmi>2026-10-20T09:00:00-03:00</dhEmi>', comp='<dCompet>2026-10-01</dCompet>', op='3',
         serv_val='<vServPrest><vServ>1000.00</vServ></vServPrest>', trib_mun='<tpRetISSQN>1</tpRetISSQN>',
         trib_fed='', valores_nfse='<vBC>1000.00</vBC><vLiq>1000.00</vLiq>', proc='<dhProc>2026-10-20T10:00:00-03:00</dhProc>',
         ns=True):
    xmlns = ' xmlns="http://www.sped.fazenda.gov.br/nfse"' if ns else ''
    return (f'<NFSe{xmlns} versao="1.01"><infNFSe Id="NFS{ch}"><xLocEmi>PAROBE</xLocEmi><xTribNac>Consultoria</xTribNac>'
            f'<nNFSe>{int(re.sub("[^0-9]", "", ch[-27:])) % 100000}</nNFSe>{proc}{emit}<valores>{valores_nfse}</valores><DPS versao="1.01">'
            f'<infDPS Id="DPS1">{dh}<serie>900</serie><nDPS>1</nDPS>{comp}<prest><CNPJ>{PREST}</CNPJ><regTrib>'
            f'<opSimpNac>{op}</opSimpNac></regTrib></prest>{toma}<serv><cServ><cTribNac>010101</cTribNac>'
            f'<xDescServ>SERVICO DE TESTE</xDescServ></cServ></serv><valores>{serv_val}<trib><tribMun><tribISSQN>1</tribISSQN>'
            f'{trib_mun}</tribMun>{trib_fed}</trib></valores></infDPS></DPS></infNFSe></NFSe>')


def evento(ch, tipo='101101', proc='<dhProc>2026-11-15T10:00:00-03:00</dhProc><nSeqEvento>1</nSeqEvento>'):
    return (f'<evento xmlns="http://www.sped.fazenda.gov.br/nfse" versao="1.00"><infEvento Id="EVT1">{proc}<pedRegEvento>'
            f'<infPedReg><chNFSe>{ch}</chNFSe><e{tipo}><xDesc>Evento</xDesc></e{tipo}></infPedReg></pedRegEvento>'
            f'</infEvento></evento>')


FED = ('<tribFed><piscofins><CST>01</CST><vPis>6.50</vPis><vCofins>30.00</vCofins><tpRetPisCofins>3</tpRetPisCofins>'
       '</piscofins><vRetIRRF>15.00</vRetIRRF><vRetCSLL>46.50</vRetCSLL></tribFed>')
CASOS = {
    # as retenções pelo tomador: o ISS (o vISSQN da nota), o IRRF, o PIS, a Cofins e a CSLL somados no vRetCSLL, o total
    'retenções pelo tomador': nfse(chave(1), trib_mun='<tpRetISSQN>2</tpRetISSQN>', trib_fed=FED,
                                   valores_nfse='<vBC>1000.00</vBC><vISSQN>50.00</vISSQN><vTotalRet>111.50</vTotalRet>'
                                                '<vLiq>888.50</vLiq>'),
    # o ISS pelo intermediário, sem a federal; o emitente só com o município (a UF pelo IBGE); o não optante
    'ISS pelo intermediário': nfse(chave(2), trib_mun='<tpRetISSQN>3</tpRetISSQN>', op='1',
                                   emit=f'<emit><CNPJ>{PREST}</CNPJ><xNome>P</xNome><enderNac><cMun>4205407</cMun>'
                                        '</enderNac></emit>',
                                   valores_nfse='<vBC>1000.00</vBC><vISSQN>20.00</vISSQN><vLiq>980.00</vLiq>'),
    # o tomador com CPF, o ISS não retido (zero, mesmo com o vISSQN), a contribuição previdenciária retida e o MEI
    'tomador CPF e INSS': nfse(chave(3), op='2',
                               toma='<toma><CPF>529.982.247-25</CPF><xNome> FULANO DE TAL </xNome></toma>',
                               trib_fed='<tribFed><vRetCP>110.00</vRetCP><vRetIRRF>0.00</vRetIRRF></tribFed>',
                               valores_nfse='<vBC>1000.00</vBC><vISSQN>30.00</vISSQN><vLiq>890.00</vLiq>'),
    # o tomador no exterior, com o NIF e sem ele
    'exterior com NIF': nfse(chave(4), toma='<toma><NIF>AB-123</NIF><xNome>FOREIGN</xNome><end><endExt><cPais>US</cPais>'
                                            '</endExt></end></toma>'),
    'exterior sem NIF': nfse(chave(5), toma='<toma><cNaoNIF>1</cNaoNIF><xNome>FOREIGN</xNome></toma>'),
    # sem o tomador; sem o namespace
    'sem tomador': nfse(chave(6), toma='', ns=False),
    # o CNPJ com letras no prestador, na chave e no tomador
    'CNPJ com letras': nfse(chave(7, CNPJ_ALFA),
                            emit=f'<emit><CNPJ>{CNPJ_ALFA[:2]}.{CNPJ_ALFA[2:5]}.{CNPJ_ALFA[5:8]}/{CNPJ_ALFA[8:12]}-'
                                 f'{CNPJ_ALFA[12:]}</CNPJ><xNome>ALFA</xNome><enderNac><UF>SP</UF></enderNac></emit>',
                            toma=f'<toma><CNPJ>{CNPJ_ALFA.lower()}</CNPJ></toma>'),
    # a emissão pela competência (sem o dhEmi) e pelo processamento (sem os dois); a competência, nula
    'sem dhEmi': nfse(chave(8), dh=''),
    'só o processamento': nfse(chave(9), dh='', comp=''),
    # os códigos fora da lista, e o código com espaço
    'códigos fora da lista': nfse(chave(10), trib_mun='<tpRetISSQN>9</tpRetISSQN>',
                                  trib_fed='<tribFed><piscofins><CST>01</CST><tpRetPisCofins>12</tpRetPisCofins></piscofins>'
                                           '</tribFed>', valores_nfse='<vISSQN>5.00</vISSQN>'),
    'código com espaço': nfse(chave(11), trib_mun='<tpRetISSQN> 2 </tpRetISSQN>',
                              trib_fed='<tribFed><piscofins><tpRetPisCofins> 0 </tpRetPisCofins></piscofins></tribFed>',
                              valores_nfse='<vISSQN> 7.25 </vISSQN><vTotalRet>abc</vTotalRet>'),
    # o leiaute 1.02: a chave com letras no código, a DPS da série do Emissor Web e os campos que mudaram de lugar (o
    # ajuste da base no lugar da dedução, o destinatário fora do IBSCBS), que o importador não lê
    'leiaute 1.02': nfse(chave_102(16), trib_mun='<tpRetISSQN>2</tpRetISSQN>', trib_fed=FED,
                         valores_nfse='<vAjusteBC>0.00</vAjusteBC><vBC>1000.00</vBC><vISSQN>30.00</vISSQN>'
                                      '<vTotalRet>91.50</vTotalRet><vLiq>908.50</vLiq>').replace('versao="1.01"', 'versao="1.02"'),
    'leiaute 1.02, CNPJ com letras': nfse(chave_102(17, CNPJ_ALFA, 'ZZZZ')),
    # os números com espaço, os descontos e o texto com espaço nas pontas
    'descontos e espaços': nfse(chave(12),
                                serv_val='<vServPrest><vServ> 1000.50 </vServ></vServPrest><vDescCondIncond><vDescIncond>'
                                         '100.25</vDescIncond><vDescCond> 50 </vDescCond></vDescCondIncond>'),
}
# duas notas no mesmo XML
DUAS = (f'<lote>{nfse(chave(13))}{nfse(chave(14), trib_mun="<tpRetISSQN>2</tpRetISSQN>", valores_nfse="<vISSQN>9.00</vISSQN>")}'
        '</lote>')
EVENTOS = {
    'cancelamento': evento(chave(1), '101101'),
    'por substituição': evento(chave(1), '105102'),
    'deferido por análise fiscal': evento(chave(1), '105104'),
    'de ofício': evento(chave(1), '305101'),
    'indeferido (não cancela)': evento(chave(1), '105105'),
    'sem processamento': evento(chave(1), '101101', proc=''),
    'evento com a chave inválida': evento('123', '101101'),
    'cancelamento da nota do leiaute 1.02': evento(chave_102(16), '101101'),
    'evento com letra na série da chave': evento(chave_102(16)[:44] + 'X' + chave_102(16)[45:], '101101'),
}
FORA = {
    'pedido de evento': f'<pedRegEvento xmlns="http://www.sped.fazenda.gov.br/nfse"><infPedReg><chNFSe>{chave(1)}</chNFSe>'
                        '<e101101/></infPedReg></pedRegEvento>',
    'DPS sem a NFS-e': '<DPS xmlns="http://www.sped.fazenda.gov.br/nfse"><infDPS Id="DPS1"><dhEmi>2026-10-20</dhEmi>'
                       '</infDPS></DPS>',
    'NF-e': '<nfeProc xmlns="http://www.portalfiscal.inf.br/nfe"><NFe><infNFe Id="NFe' + '4' * 44 + '"><ide><mod>55</mod>'
            '<dhEmi>2026-10-01</dhEmi></ide></infNFe></NFe></nfeProc>',
    'NFS-e municipal (ABRASF)': '<CompNfse><Nfse><InfNfse><Numero>12</Numero><DataEmissao>2026-10-01</DataEmissao>'
                                f'<PrestadorServico><IdentificacaoPrestador><Cnpj>{PREST}</Cnpj></IdentificacaoPrestador>'
                                '</PrestadorServico></InfNfse></Nfse></CompNfse>',
    'chave inválida': nfse('4321501' + '9' * 30),
    'chave com letra na série': nfse(chave_102(18)[:44] + 'X' + chave_102(18)[45:]),
    'sem data': nfse(chave(15), dh='', comp='', proc=''),
    'evento de NF-e': '<procEventoNFe xmlns="http://www.portalfiscal.inf.br/nfe"><evento><infEvento><chNFe>'
                      + '4' * 44 + '</chNFe><tpEvento>110111</tpEvento></infEvento></evento></procEventoNFe>',
    'XML quebrado': '<NFSe><infNFSe',
}

NO_NAVEGADOR = r'''
async (x) => {
  const { parseXml } = await import('/assets/js/importar-xml.js');
  const saida = {};
  for (const [nome, xml] of Object.entries(x)) {
    try { saida[nome] = parseXml(xml, 'teste.xml'); } catch (e) { saida[nome] = { kind: 'erro', motivo: e.message }; }
  }
  return saida;
}
'''

falhas = 0


def ok(cond, msg):
    global falhas
    print(('  ✓ ' if cond else '  ✗ ') + msg)
    if not cond:
        falhas += 1


def iguais(a, b):
    """O mesmo valor nos dois lados: None com None, número com número (1 e 1.0 são o mesmo), texto com texto."""
    if a is None or b is None:
        return a is None and b is None
    if isinstance(a, bool) or isinstance(b, bool):
        return a is b
    if isinstance(a, (int, float)) and isinstance(b, (int, float)):
        return a == b
    return a == b


def diferencas(js, py):
    out = []
    for k in sorted(set(js) | set(py)):
        if k not in js or k not in py:
            out.append(f'{k}: só de um lado')
        elif not iguais(js[k], py[k]):
            out.append(f'{k}: {js[k]!r} × {py[k]!r}')
    return out


def nacional(r):
    """O importador leu uma NFS-e Nacional (a chave de 50) ou um evento dela."""
    if r.get('kind') == 'nfse':
        return all(RX_CHAVE_NFSE.match(str(x['doc'].get('chave') or '')) for x in r.get('lista') or [])
    return r.get('kind') == 'evento' and r.get('modelo') == 'nfse'


def main():
    from playwright.sync_api import sync_playwright
    montar_site()
    (SITE / '_parser.html').write_text('<!DOCTYPE html><meta charset="utf-8"><title>parser</title>', encoding='utf-8')
    srv, porta = servir()
    erros = []
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        p = b.new_page()
        p.on('pageerror', lambda e: erros.append(str(e)))
        p.goto(f'http://127.0.0.1:{porta}/_parser.html')
        js = p.evaluate(NO_NAVEGADOR, {**CASOS, 'duas notas': DUAS, **EVENTOS, **FORA})
        b.close()
    srv.shutdown()

    print('As NFS-e que o importador grava saem iguais do leitor do PC:')
    lidos = {}
    for nome, xml in {**CASOS, 'duas notas': DUAS}.items():
        r = js[nome]
        try:
            py = nfse_xml.ler(xml.encode('utf-8'))
        except Ilegivel as e:
            ok(False, f'{nome}: o leitor do PC não leu ({e})')
            continue
        lidos[nome] = py
        if r.get('kind') != 'nfse' or py.get('tipo') != 'nfse':
            ok(False, f'{nome}: o importador "{r.get("kind")}" ({r.get("motivo")}), o leitor do PC "{py.get("tipo")}"')
            continue
        if len(r['lista']) != len(py['notas']):
            ok(False, f'{nome}: {len(r["lista"])} nota(s) no importador × {len(py["notas"])} no leitor do PC')
            continue
        for a, c in zip(r['lista'], py['notas']):
            doc_js = {k: v for k, v in a['doc'].items() if k not in ('chave', 'xml_nome')}
            dd = diferencas(doc_js, c['doc'])
            di = [] if len(a['itens']) == len(c['itens']) else [f'{len(a["itens"])} × {len(c["itens"])} itens']
            for x, y in zip(a['itens'], c['itens']):
                di += [f'item: {d}' for d in diferencas(x, y)]
            ok(c['chave'] == a['doc']['chave'] and not dd and not di,
               f'{nome}: a chave, a nota e o item' + (f' — {"; ".join((dd + di)[:6])}' if dd or di else ''))

    print('\nOs eventos saem iguais:')
    for nome, xml in EVENTOS.items():
        r = js[nome]
        try:
            py = nfse_xml.ler(xml.encode('utf-8'))
        except Ilegivel as e:
            ok(False, f'{nome}: o leitor do PC não leu ({e})')
            continue
        iguais_ev = (r.get('kind') == 'evento' and r.get('modelo') == 'nfse' and py.get('tipo') == 'evento'
                     and r.get('chave') == py.get('chave') and r.get('tpEvento') == py.get('evento')
                     and r.get('cancel') is py.get('cancela') and r.get('homologado') is py.get('homologado'))
        ok(iguais_ev, f'{nome}: a chave, o tipo, cancela {py.get("cancela")}, processado {py.get("homologado")}'
           + ('' if iguais_ev else f' — importador {r!r} × PC {py!r}'))

    print('\nO que o importador não grava como NFS-e Nacional o leitor do PC também não lê:')
    for nome, xml in FORA.items():
        r = js[nome]
        try:
            nfse_xml.ler(xml.encode('utf-8'))
            lido = True
        except Ilegivel:
            lido = False
        ok(not nacional(r) and not lido, f'{nome}: o importador "{r.get("kind")}", o leitor do PC não leu')

    print('\nO que a tela das NFS-e tomadas usa:')
    d = (lidos.get('retenções pelo tomador') or {'notas': [{'doc': {}}]})['notas'][0]['doc']
    ok(d.get('data_competencia') == '2026-10-01' and d.get('iss_retido') == 50 and d.get('iss_retido_por') == 2
       and d.get('ret_irrf') == 15 and d.get('ret_pcc') == 46.5 and d.get('ret_pcc_tipo') == 3 and d.get('ret_total') == 111.5
       and d.get('ret_inss') is None, 'as retenções pelo tomador: o ISS, o IRRF, o PIS/Cofins/CSLL com o tipo e o total')
    d = (lidos.get('tomador CPF e INSS') or {'notas': [{'doc': {}}]})['notas'][0]['doc']
    ok(d.get('iss_retido') == 0 and d.get('iss_retido_por') == 1 and d.get('ret_inss') == 110 and d.get('ret_irrf') == 0
       and d.get('dest_tipo') == 'PF' and d.get('emit_crt') == 4, 'o ISS não retido é zero; o INSS retido; o MEI')
    d = (lidos.get('códigos fora da lista') or {'notas': [{'doc': {}}]})['notas'][0]['doc']
    ok(d.get('iss_retido_por') is None and d.get('iss_retido') is None and d.get('ret_pcc_tipo') is None,
       'o código fora da lista é nulo (e o ISS retido também)')
    d = (lidos.get('só o processamento') or {'notas': [{'doc': {}}]})['notas'][0]['doc']
    ok(d.get('data_emissao') == '2026-10-20' and d.get('data_competencia') is None,
       'sem o dhEmi e sem a competência: a emissão pelo processamento, a competência nula')
    ok(nfse_xml.LEITOR == '1', 'a versão do leitor (muda quando o que sai daqui muda: a ponte manda de novo)')
    for e in erros:
        ok(False, 'erro de JavaScript: ' + e)
    print(f'\n{falhas} FALHA(S)' if falhas else '\nTudo certo.')
    sys.exit(1 if falhas else 0)


if __name__ == '__main__':
    main()
