"""Teste do parser de notas (assets/js/importar-xml.js) — dentro do Chromium do harness, que tem DOMParser.

    python tests/harness/importar-xml.py

Antes este teste era `tests/importar-xml.test.mjs` e vivia pulado: o Node não tem DOMParser e o CLAUDE.md
não permite npm (o `linkedom` nunca vai estar instalado). Aqui ele roda de verdade, no mesmo navegador
que o `conferir.py` usa, com os mesmos XMLs inventados (repositório público — nada de nota de cliente).

Confere: NF-e autorizada (chave, emitente/destinatário, status, CFOP, valor, item), a base e a alíquota do ICMS e a base da
ST de cada item (27/10/2026, a Conferência SEDIF/DeSTDA), NF-e rejeitada,
evento de cancelamento (homologado e não homologado), NFS-e do padrão nacional (e a do leiaute 1.02, com letras no código da
chave, desde 08/12/2026), CNPJ alfanumérico na chave e
nos documentos (IN RFB 2.229/2024), DPS solta, CT-e e MDF-e (inclusive os que citam a NF-e transportada) e XML mal
formado. Termina com código 1 se alguma checagem falhar.
Pré-requisito: pip install playwright e python -m playwright install chromium
"""
import sys, pathlib
sys.dont_write_bytecode = True
try: sys.stdout.reconfigure(encoding='utf-8')   # o ✓/✗ não passa no console padrão do Windows
except Exception: pass
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from conferir import montar_site, servir, SITE

CHAVE = ('43260900000000000000550010000012345000012345'.ljust(44, '0'))[:44]
CHAVE_NFSE = '4321501' + '2' * 43

NFE = f'''<?xml version="1.0"?><nfeProc xmlns="http://www.portalfiscal.inf.br/nfe" versao="4.00">
<NFe><infNFe Id="NFe{CHAVE}" versao="4.00">
<ide><cUF>43</cUF><nNF>12345</nNF><serie>1</serie><dhEmi>2026-07-10T10:00:00-03:00</dhEmi><tpNF>1</tpNF><finNFe>1</finNFe></ide>
<emit><CNPJ>11111111000111</CNPJ><xNome>EMPRESA TESTE LTDA</xNome><enderEmit><UF>RS</UF><cMun>4321501</cMun></enderEmit><CRT>1</CRT></emit>
<dest><CNPJ>22222222000122</CNPJ><xNome>CLIENTE TESTE SA</xNome><enderDest><UF>SP</UF></enderDest></dest>
<det nItem="1"><prod><cProd>1</cProd><xProd>PECA</xProd><NCM>84129000</NCM><CFOP>6102</CFOP><uCom>UN</uCom><qCom>2</qCom><vUnCom>50.00</vUnCom><vProd>100.00</vProd></prod><imposto></imposto></det>
<total><ICMSTot><vProd>100.00</vProd><vNF>100.00</vNF></ICMSTot></total>
</infNFe></NFe>
<protNFe><infProt><chNFe>{CHAVE}</chNFe><cStat>100</cStat></infProt></protNFe></nfeProc>'''

# a base e a alíquota do ICMS e a base da ST de cada item (27/10/2026, a Conferência SEDIF/DeSTDA): compra de SC com um
# item a 4% (importado), um a 12% com ST e um de fornecedor do Simples (sem alíquota no XML)
CHAVE_ICMS = '42' + '2609' + '33333333000133' + '55' + '001' + '000000777' + '1' + '00000777' + '0'
assert len(CHAVE_ICMS) == 44
NFE_ICMS = f'''<?xml version="1.0"?><nfeProc xmlns="http://www.portalfiscal.inf.br/nfe" versao="4.00">
<NFe><infNFe Id="NFe{CHAVE_ICMS}" versao="4.00">
<ide><cUF>42</cUF><nNF>777</nNF><serie>1</serie><dhEmi>2026-09-10T10:00:00-03:00</dhEmi><tpNF>1</tpNF><finNFe>1</finNFe></ide>
<emit><CNPJ>33333333000133</CNPJ><xNome>FORNECEDOR TESTE SA</xNome><enderEmit><UF>SC</UF></enderEmit><CRT>3</CRT></emit>
<dest><CNPJ>22222222000122</CNPJ><xNome>CLIENTE TESTE SA</xNome><enderDest><UF>RS</UF></enderDest></dest>
<det nItem="1"><prod><cProd>1</cProd><xProd>SECADOR</xProd><NCM>85163100</NCM><CFOP>6102</CFOP><uCom>UN</uCom><qCom>10</qCom><vUnCom>100.00</vUnCom><vProd>1000.00</vProd></prod>
<imposto><ICMS><ICMS00><orig>1</orig><CST>00</CST><modBC>3</modBC><vBC>1000.00</vBC><pICMS>4.0000</pICMS><vICMS>40.00</vICMS></ICMS00></ICMS></imposto></det>
<det nItem="2"><prod><cProd>2</cProd><xProd>RACAO</xProd><NCM>23091000</NCM><CFOP>6403</CFOP><uCom>UN</uCom><qCom>5</qCom><vUnCom>100.00</vUnCom><vProd>500.00</vProd></prod>
<imposto><ICMS><ICMS10><orig>0</orig><CST>10</CST><modBC>3</modBC><vBC>500.00</vBC><pICMS>12.00</pICMS><vICMS>60.00</vICMS><modBCST>4</modBCST><pMVAST>40.00</pMVAST><vBCST>700.00</vBCST><pICMSST>17.00</pICMSST><vICMSST>59.00</vICMSST></ICMS10></ICMS></imposto></det>
<det nItem="3"><prod><cProd>3</cProd><xProd>CAIXA</xProd><NCM>48191000</NCM><CFOP>6102</CFOP><uCom>UN</uCom><qCom>1</qCom><vUnCom>20.00</vUnCom><vProd>20.00</vProd></prod>
<imposto><ICMS><ICMSSN102><orig>0</orig><CSOSN>102</CSOSN></ICMSSN102></ICMS></imposto></det>
<total><ICMSTot><vBC>1500.00</vBC><vICMS>100.00</vICMS><vBCST>700.00</vBCST><vST>59.00</vST><vProd>1520.00</vProd><vNF>1579.00</vNF></ICMSTot></total>
</infNFe></NFe>
<protNFe><infProt><chNFe>{CHAVE_ICMS}</chNFe><cStat>100</cStat></infProt></protNFe></nfeProc>'''

EVENTO = f'''<procEventoNFe xmlns="http://www.portalfiscal.inf.br/nfe" versao="1.00"><evento><infEvento><chNFe>{CHAVE}</chNFe><tpEvento>110111</tpEvento></infEvento></evento><retEvento><infEvento><cStat>135</cStat></infEvento></retEvento></procEventoNFe>'''

NFSE = f'''<?xml version="1.0"?><NFSe xmlns="http://www.sped.fazenda.gov.br/nfse" versao="1.00"><infNFSe Id="NFS{CHAVE_NFSE}">
<xLocEmi>PAROBE</xLocEmi><nNFSe>500</nNFSe><dhProc>2026-08-05T09:00:00-03:00</dhProc>
<emit><CNPJ>11111111000111</CNPJ><xNome>EMPRESA TESTE LTDA</xNome><enderNac><UF>RS</UF></enderNac></emit>
<DPS><infDPS><dhEmi>2026-08-05T09:00:00-03:00</dhEmi><prest><CNPJ>11111111000111</CNPJ></prest><toma><CNPJ>22222222000122</CNPJ><xNome>CLIENTE TESTE SA</xNome><end><endNac><UF>SP</UF></endNac></end></toma>
<serv><xDescServ>MANUTENCAO</xDescServ></serv><valores><vServPrest><vServ>1500.00</vServ></vServPrest></valores></infDPS></DPS>
<valores><vLiq>1500.00</vLiq></valores></infNFSe></NFSe>'''

# mesma nota, agora com desconto incondicional (100) e condicional (50): a receita bruta cai só o
# incondicional. Faltava no teste antigo — sem desconto, trocar o sinal da conta não muda nada.
NFSE_DESC = NFSE.replace('<vServPrest><vServ>1500.00</vServ></vServPrest>',
                         '<vServPrest><vServ>1500.00</vServ></vServPrest><vDescIncond>100.00</vDescIncond><vDescCond>50.00</vDescCond>')

# CNPJ alfanumérico (IN RFB 2.229/2024, desde julho/2026): a chave de acesso carrega o CNPJ do emitente com letras
# (exemplo oficial da Receita: 12.ABC.345/01DE-35)
CNPJ_ALFA = '12ABC34501DE35'
CHAVE_ALFA = '432609' + CNPJ_ALFA + '55' + '001' + '000012345' + '1' + '00012345' + '0'
CHAVE_NFSE_ALFA = '4321501' + '2' + '1' + CNPJ_ALFA + '2' * 27
NFE_ALFA = NFE.replace(CHAVE, CHAVE_ALFA).replace('<emit><CNPJ>11111111000111</CNPJ>', '<emit><CNPJ>' + CNPJ_ALFA + '</CNPJ>')
NFSE_ALFA = NFSE.replace(CHAVE_NFSE, CHAVE_NFSE_ALFA).replace('<emit><CNPJ>11111111000111</CNPJ>', '<emit><CNPJ>' + CNPJ_ALFA + '</CNPJ>').replace('<toma><CNPJ>22222222000122</CNPJ>', '<toma><CNPJ>' + CNPJ_ALFA + '</CNPJ>')
assert len(CHAVE_ALFA) == 44 and len(CHAVE_NFSE_ALFA) == 50
# a chave do leiaute 1.02 da NFS-e Nacional (a NT 009, em produção desde a noite de 08/12/2026): o número, o mês, a série da
# DPS (a 70000 é a do Emissor Web) e o código com letras
CHAVE_NFSE_102 = '432150122' + '11111111000111' + '0000000000500' + '2612' + '70000' + 'A1B2' + '7'
assert len(CHAVE_NFSE_102) == 50
NFSE_102 = NFSE.replace(CHAVE_NFSE, CHAVE_NFSE_102).replace('versao="1.00"', 'versao="1.02"')

# CT-e de carga e MDF-e como saem de verdade: os dois listam a NF-e transportada num grupo infNFe (só com a chave,
# sem o atributo Id). O parser achava esse grupo antes de ver que era CT-e e dava "chave de acesso inválida".
CHAVE_CTE = '43' + '2609' + '11111111000111' + '57' + '004' + '000036365' + '1' + '00000001' + '0'   # cUF, AAMM, CNPJ, modelo 57, série, nCT, tpEmis, cCT, DV
assert len(CHAVE_CTE) == 44
CTE = f'''<?xml version="1.0"?><cteProc xmlns="http://www.portalfiscal.inf.br/cte" versao="4.00"><CTe><infCte Id="CTe{CHAVE_CTE}" versao="4.00">
<ide><cUF>43</cUF><CFOP>6353</CFOP><mod>57</mod><serie>4</serie><nCT>36365</nCT><dhEmi>2026-07-10T10:00:00-03:00</dhEmi><tpAmb>2</tpAmb><toma3><toma>3</toma></toma3></ide>
<emit><CNPJ>11111111000111</CNPJ><xNome>TRANSPORTADORA TESTE LTDA</xNome></emit>
<rem><CNPJ>22222222000122</CNPJ></rem><dest><CNPJ>33333333000133</CNPJ></dest>
<vPrest><vTPrest>118.00</vTPrest><vRec>118.00</vRec></vPrest>
<infCTeNorm><infCarga><vCarga>1000.00</vCarga></infCarga><infDoc><infNFe><chave>{CHAVE}</chave></infNFe></infDoc></infCTeNorm>
</infCte></CTe><protCTe><infProt><chCTe>{CHAVE_CTE}</chCTe><cStat>100</cStat></infProt></protCTe></cteProc>'''
MDFE = f'''<?xml version="1.0"?><mdfeProc xmlns="http://www.portalfiscal.inf.br/mdfe" versao="3.00"><MDFe><infMDFe Id="MDFe{CHAVE_CTE}" versao="3.00">
<ide><cUF>43</cUF><mod>58</mod><serie>1</serie><nMDF>10</nMDF><dhEmi>2026-07-10T10:00:00-03:00</dhEmi></ide>
<emit><CNPJ>11111111000111</CNPJ></emit>
<infDoc><infMunDescarga><cMunDescarga>4321501</cMunDescarga><xMunDescarga>TRES COROAS</xMunDescarga><infNFe><chNFe>{CHAVE}</chNFe></infNFe></infMunDescarga></infDoc>
</infMDFe></MDFe><protMDFe><infProt><cStat>100</cStat></infProt></protMDFe></mdfeProc>'''
EVENTO_CTE = f'''<procEventoCTe xmlns="http://www.portalfiscal.inf.br/cte" versao="4.00"><eventoCTe><infEvento><chCTe>{CHAVE_CTE}</chCTe><tpEvento>110111</tpEvento></infEvento></eventoCTe></procEventoCTe>'''

# as mesmas checagens do .mjs antigo, agora rodando no navegador
CHECAGENS = r'''
async (x) => {
  const { parseXml } = await import('/assets/js/importar-xml.js');
  const saida = [];
  const ok = (c, m) => saida.push({ ok: !!c, msg: m });
  const tit = t => saida.push({ titulo: t });

  tit('NF-e autorizada:');
  const r1 = parseXml(x.nfe, 'nfe.xml');
  ok(r1.kind === 'nfe', 'reconhece como NF-e');
  if (r1.kind === 'nfe') {
    ok(r1.doc.chave === x.chave, 'lê a chave de acesso');
    ok(r1.doc.emit_doc === '11111111000111' && r1.doc.dest_doc === '22222222000122', 'emitente e destinatário');
    ok(r1.doc.status === 'autorizada', 'status autorizada pelo cStat 100');
    ok(r1.doc.cfop_principal === '6102', 'CFOP principal');
    ok(Math.abs(r1.doc.valor_total - 100) < 0.005, 'valor total');
    ok(r1.itens.length === 1 && r1.itens[0].ncm === '84129000', 'um item com NCM');
  }

  tit('A base e a alíquota do ICMS de cada item (a Conferência SEDIF/DeSTDA):');
  const ri = parseXml(x.nfeIcms, 'nfe-icms.xml');
  ok(ri.kind === 'nfe' && ri.itens.length === 3, 'a compra de SC com três itens');
  if (ri.kind === 'nfe') {
    const [a, b, c] = ri.itens;
    ok(ri.doc.emit_uf === 'SC' && ri.doc.dest_doc === '22222222000122', 'o fornecedor de SC e o destinatário');
    ok(a.icms_aliquota === 4 && a.icms_base === 1000 && Math.abs(a.icms_valor - 40) < 0.005 && a.icms_st_base === null, 'item a 4%: a alíquota, a base e o valor; sem ST, a base da ST fica vazia');
    ok(b.icms_aliquota === 12 && b.icms_base === 500 && b.icms_st_base === 700 && Math.abs(b.icms_st_valor - 59) < 0.005, 'item com ST (ICMS10): a alíquota própria e a base e o valor da ST');
    ok(c.icms_aliquota === null && c.icms_base === null && c.icms_st_base === null && c.csosn === '102', 'fornecedor do Simples (CSOSN 102): sem alíquota no XML, fica vazio (não zero)');
    ok(r1.kind === 'nfe' && r1.itens[0].icms_aliquota === null && r1.itens[0].icms_base === null, 'item sem o grupo do ICMS: vazio');
  }
  const rs = parseXml(x.nfse, 'nfse.xml');
  ok(rs.kind === 'nfse' && rs.lista[0].itens[0].icms_aliquota === null && 'icms_base' in rs.lista[0].itens[0], 'NFS-e: o item de serviço tem os campos novos, vazios');

  tit('NF-e rejeitada:');
  const r2 = parseXml(x.nfe.replace('<cStat>100</cStat>', '<cStat>204</cStat>'), 'rej.xml');
  ok(r2.kind === 'ignorado' && /cStat 204/.test(r2.motivo), 'cStat 204 é ignorada, com o motivo');

  tit('Evento de cancelamento:');
  const r3 = parseXml(x.evento, 'ev.xml');
  ok(r3.kind === 'evento' && r3.cancel && r3.homologado && r3.chave === x.chave, 'cancelamento homologado (135) com a chave');
  const r3b = parseXml(x.evento.replace('<cStat>135</cStat>', '<cStat>573</cStat>'), 'ev2.xml');
  ok(r3b.kind === 'evento' && r3b.cancel && !r3b.homologado, 'evento sem homologação não cancela');

  tit('NFS-e padrão nacional:');
  const r4 = parseXml(x.nfse, 'nfse.xml');
  ok(r4.kind === 'nfse' && r4.lista.length === 1, 'reconhece a NFS-e nacional');
  if (r4.kind === 'nfse') {
    const d = r4.lista[0].doc;
    ok(d.modelo === 'nfse', 'modelo nfse');
    ok(d.emit_doc === '11111111000111' && d.dest_doc === '22222222000122', 'prestador e tomador');
    ok(Math.abs(d.valor_total - 1500) < 0.005, 'valor do serviço');
  }
  const r5 = parseXml(x.nfseDesc, 'nfse-desc.xml');
  if (r5.kind === 'nfse') {
    const d = r5.lista[0].doc;
    ok(Math.abs(d.valor_total - 1400) < 0.005, 'com desconto: a receita bruta desconta só o incondicional (1500 − 100)');
    ok(Math.abs(d.valor_desconto - 150) < 0.005, 'com desconto: o desconto registrado soma os dois (100 + 50)');
  } else ok(false, 'com desconto: reconhece a NFS-e');

  tit('CNPJ alfanumérico:');
  const ra = parseXml(x.nfeAlfa, 'nfe-alfa.xml');
  ok(ra.kind === 'nfe' && ra.doc.chave === x.chaveAlfa, 'NF-e com letras na chave (CNPJ do emitente) é aceita');
  ok(ra.kind === 'nfe' && ra.doc.emit_doc === x.cnpjAlfa, 'emitente com CNPJ alfanumérico mantém as letras');
  const rb = parseXml(x.nfseAlfa, 'nfse-alfa.xml');
  ok(rb.kind === 'nfse' && rb.lista[0].doc.emit_doc === x.cnpjAlfa && rb.lista[0].doc.dest_doc === x.cnpjAlfa, 'NFS-e nacional: prestador e tomador com CNPJ alfanumérico');
  const rn2 = parseXml(x.nfse102, 'nfse-102.xml');
  ok(rn2.kind === 'nfse' && rn2.lista[0].doc.chave === x.chaveNfse102, 'NFS-e nacional do leiaute 1.02, com letras no código da chave, é aceita');
  let foraDoLugar = null; try { foraDoLugar = parseXml(x.nfse102.split(x.chaveNfse102).join(x.chaveNfse102.slice(0, 44) + 'X' + x.chaveNfse102.slice(45)), 'nfse-ruim.xml'); } catch (e) { foraDoLugar = { kind: 'erro', motivo: e.message }; }
  ok(foraDoLugar.kind === 'erro' && /chave da NFS-e inválida/.test(foraDoLugar.motivo), 'letra na série da DPS continua sendo chave inválida');
  let ruim = null; try { ruim = parseXml(x.nfeAlfa.split(x.chaveAlfa).join(x.chaveAlfa.slice(0, 40) + 'ABCD'), 'nfe-ruim.xml'); } catch (e) { ruim = { kind: 'erro', motivo: e.message }; }
  ok(ruim.kind === 'erro' && /chave de acesso inválida/.test(ruim.motivo), 'letra fora da posição do CNPJ continua sendo chave inválida');

  tit('Outros:');
  ok(parseXml('<DPS xmlns="http://www.sped.fazenda.gov.br/nfse"><infDPS></infDPS></DPS>', 'dps.xml').kind === 'ignorado', 'DPS solta é ignorada');
  ok(parseXml('<cteProc xmlns="http://www.portalfiscal.inf.br/cte"><CTe><infCte/></CTe></cteProc>', 'cte.xml').motivo === 'CT-e', 'CT-e é ignorado com o motivo');

  tit('CT-e e MDF-e que citam a NF-e transportada:');
  const tenta = (xml, nome) => { try { return parseXml(xml, nome); } catch (e) { return { kind: 'erro', motivo: e.message }; } };
  const rc = tenta(x.cte, 'cte-carga.xml');
  ok(rc.kind === 'ignorado' && rc.motivo === 'CT-e', 'CT-e de carga com a chave da NF-e (infDoc/infNFe) é ignorado como CT-e, não vira erro (' + rc.kind + ': ' + rc.motivo + ')');
  const rm = tenta(x.mdfe, 'mdfe.xml');
  ok(rm.kind === 'ignorado' && rm.motivo === 'MDF-e', 'MDF-e com NF-e na descarga é ignorado como MDF-e (' + rm.kind + ': ' + rm.motivo + ')');
  const rec = tenta(x.eventoCte, 'ev-cte.xml');
  ok(rec.kind === 'ignorado' && rec.motivo === 'CT-e', 'evento de CT-e é ignorado como CT-e');
  const rn = tenta(x.nfe, 'nfe-de-novo.xml');
  ok(rn.kind === 'nfe' && rn.doc.chave === x.chave, 'a NF-e continua sendo lida normalmente');
  // no navegador o DOMParser gera <parsererror> e o parser lança
  let mal = null;
  try { mal = parseXml('<a><b></a>', 'x.xml'); } catch (e) { mal = { kind: 'erro', motivo: e.message }; }
  ok(mal.kind === 'erro' && /mal formado/.test(mal.motivo), 'XML mal formado vira erro "mal formado"');
  return saida;
}
'''

def main():
    from playwright.sync_api import sync_playwright
    montar_site()
    # página vazia só pra ter uma origem http e poder importar o módulo (fica só na cópia do harness)
    (SITE / '_parser.html').write_text('<!DOCTYPE html><meta charset="utf-8"><title>parser</title>', encoding='utf-8')
    srv, porta = servir(); base = f'http://127.0.0.1:{porta}/'
    erros = []
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        p = b.new_page()
        p.on('pageerror', lambda e: erros.append(str(e)))
        p.goto(base + '_parser.html')
        linhas = p.evaluate(CHECAGENS, { 'nfe': NFE, 'nfeIcms': NFE_ICMS, 'evento': EVENTO, 'nfse': NFSE, 'nfseDesc': NFSE_DESC, 'chave': CHAVE,
                                         'nfeAlfa': NFE_ALFA, 'nfseAlfa': NFSE_ALFA, 'chaveAlfa': CHAVE_ALFA, 'cnpjAlfa': CNPJ_ALFA,
                                         'nfse102': NFSE_102, 'chaveNfse102': CHAVE_NFSE_102,
                                         'cte': CTE, 'mdfe': MDFE, 'eventoCte': EVENTO_CTE })
        b.close()
    srv.shutdown()

    falhas = 0
    for l in linhas:
        if 'titulo' in l:
            print('\n' + l['titulo'])
        else:
            print(('  ✓ ' if l['ok'] else '  ✗ ') + l['msg'])
            if not l['ok']: falhas += 1
    for e in erros:
        print('  ✗ erro de JavaScript: ' + e); falhas += 1
    print(f'\n{falhas} FALHA(S)' if falhas else '\nTudo certo.')
    sys.exit(1 if falhas else 0)

if __name__ == '__main__':
    main()
