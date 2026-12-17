"""
O Analisador de notas (Fiscal, 17/12/2026, o pedido do Diego) — sem login e sem banco (o mock do conferir.py, com a tabela
oficial do cClassTrib, a empresa e as notas semeadas só neste teste; tudo inventado). O relógio fica parado em 17/12/2026.

    python tests/harness/analisador.py

Confere:
  1. a tela abre com a tabela oficial (quantas classificações, a data e as alíquotas de 2027) e o período padrão (os 3
     meses fechados);
  2. escolher a empresa pela busca do cadastro: o regime, o CNAE, o link da Reforma (por fora) e da ficha, e o quadro da
     importação; o Analisar liga;
  3. analisar: os números do alto (as vendas sem a cancelada e sem a de fora do período, o que conferir, as compras e o
     crédito), as vendas por tratamento e o aviso do Simples por fora;
  4. as vendas: a carne com alíquota zero (OK), o biscoito no NCM de "outros" (integral, a conferir), o detalhe com o porquê
     e as alternativas; o filtro "só o que precisa conferir" e a busca;
  5. os serviços (a NFS-e prestada pela competência: 200052, a conferir) e as outras saídas (a bonificação, 410001);
  6. as compras: as somas por regime, o fornecedor do Simples (15% do cheio), o MEI sem crédito, a pessoa física com o
     crédito presumido, o detalhe dos itens;
  7. o endereço acompanha, e o link ?empresa=…&de=…&ate=… abre a análise sozinho;
  8. o relatório pro cliente (o jsPDF como dublê): o nome do arquivo, o conteúdo, sem travessão e sem nada interno;
  9. a importação de um XML de venda: a nota entra e a análise refaz;
 10. texto de fora entra como texto (a descrição do produto com <img onerror>);
 11. no celular (390 px), a página não rola de lado;
 12. o card no Fiscal: "tabela de 26/11";
e nenhum erro de JavaScript.
Termina com código 1 se alguma checagem falhar. Pré-requisito: pip install playwright e python -m playwright install chromium
"""
import sys, pathlib
sys.dont_write_bytecode = True
try: sys.stdout.reconfigure(encoding='utf-8')
except Exception: pass
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from conferir import montar_site, servir

EMP = '11222333000181'
SEMEAR = """
(() => {
  let db;
  const L = (codigo, cst, red, o = {}) => ({ codigo, cst, cst_descricao: '', descricao: o.descricao || 'Classificação ' + codigo,
    reducao_cbs: red, reducao_ibs: red, credito_cbs: o.credito ?? (cst !== '410' && red < 100), credito_ibs: o.credito ?? (cst !== '410' && red < 100),
    dfe: o.dfe || ['NF-e', 'NFC-e'], ncm: o.ncm || [], lc116: o.lc116 || [], anexo_itens: o.anexo_itens || {},
    inicio: '2026-01-01', fim: null, base_versao: 'calculadora-rtc 1.7.3, base V0074', base_data: '2026-11-26' });
  const N = o => Object.assign({ modelo: '55', status: 'autorizada', finalidade: 1, tp_nf: 1, cliente_id: 'c5' }, o);
  Object.defineProperty(window, '__mockDb', { configurable: true, get() { return db; }, set(v) {
    db = v;
    v.rt_cclasstrib = [
      L('000001', '000', 0, { descricao: 'Situações tributadas integralmente pelo IBS e CBS.', dfe: ['NF-e', 'NFC-e', 'NFS-e'] }),
      L('200003', '200', 100, { descricao: 'Vendas de produtos destinados à alimentação humana (Anexo I)',
        ncm: [{ c: '0201', a: 'I-19' }, { c: '19059090', a: 'I-16' }, { c: '04012010', a: 'I-2' }],
        anexo_itens: { 'I-19': 'Carnes bovinas', 'I-16': 'Pão comumente denominado pão francês, de formato cilíndrico', 'I-2': 'Leite, em conformidade com os requisitos' } }),
      L('200035', '200', 60, { descricao: 'Fornecimento dos produtos de higiene pessoal e limpeza (Anexo VIII)', ncm: [{ c: '34011190', a: 'VIII-1' }], anexo_itens: { 'VIII-1': 'Sabões' } }),
      L('200052', '200', 30, { descricao: 'Prestação de serviços de profissões intelectuais', dfe: ['NFS-e'], lc116: [{ lc: '17.19', n: 3 }] }),
      L('410001', '410', 0, { descricao: 'Fornecimento de bonificações' }),
    ];
    v.rt_parametros = (v.rt_parametros || []).filter(p => p.chave !== 'aliq_ref_2027').concat([{ chave: 'aliq_ref_2027', valor: { cbs: 10.5, cbs_aplicada: 10.4, ibs: 0.1 } }]);
    v.clientes = (v.clientes || []).filter(c => c.id !== 'c5').concat([
      { id: 'c5', nome_principal: 'MERCADO INVENTADO LTDA', nome_fantasia: 'MERCADO DO TESTE', documento: '%(emp)s', status: 'ativo',
        tipo_pessoa: 'PJ', regime_tributario: 'Simples Nacional', natureza_juridica: '206-2', cnae_principal: '4711302', cidade: 'TRES COROAS', uf: 'RS' }]);
    v.rt_casos = [{ id: 'rc5', cliente_id: 'c5', decisao: 'por_fora', status: 'opcao_registrada', atualizado_em: '2026-12-17T10:00:00Z' }];
    v.nf_documentos = [
      N({ id: 'v1', tipo: 'saida', data_emissao: '2026-10-05', emit_doc: '%(emp)s', dest_doc: '44555666000177', valor_total: 4050 }),
      N({ id: 'v2', modelo: '65', tipo: 'saida', data_emissao: '2026-11-06', emit_doc: '%(emp)s', dest_doc: null, valor_total: 580 }),
      N({ id: 'v3', tipo: 'saida', status: 'cancelada', data_emissao: '2026-10-07', emit_doc: '%(emp)s', valor_total: 9999 }),
      N({ id: 'v4', tipo: 'saida', data_emissao: '2026-06-07', emit_doc: '%(emp)s', valor_total: 8888 }),
      N({ id: 's1', modelo: 'nfse', tipo: 'saida', data_emissao: '2026-12-03', data_competencia: '2026-11-30', emit_doc: '%(emp)s', dest_doc: '44555666000177', valor_total: 2000 }),
      N({ id: 'c1', tipo: 'entrada', data_emissao: '2026-09-29', data_entrada: '2026-10-02', emit_doc: '99888777000166', emit_nome: 'DISTRIBUIDORA NORMAL', emit_crt: 3, emit_uf: 'SC' }),
      N({ id: 'c2', tipo: 'entrada', data_emissao: '2026-10-10', emit_doc: '88777666000155', emit_nome: 'LOJA DO SIMPLES', emit_crt: 1, emit_uf: 'RS' }),
      N({ id: 'c3', tipo: 'entrada', data_emissao: '2026-10-11', emit_doc: '77666555000144', emit_nome: 'MEI DA ESQUINA', emit_crt: 4 }),
      N({ id: 'c4', tipo: 'entrada', tp_nf: 0, data_emissao: '2026-10-12', emit_doc: '%(emp)s', dest_doc: '12345678909', dest_nome: 'PRODUTOR INVENTADO' }),
    ];
    v.nf_itens = [
      { id: 'i1', documento_id: 'v1', codigo: 'A1', descricao: 'CARNE BOVINA KG', ncm: '02011000', cfop: '5102', valor_total: 1000, quantidade: 10 },
      { id: 'i2', documento_id: 'v1', codigo: 'A2', descricao: 'SABONETE <img src=x onerror="window.__pego=1">', ncm: '34011190', cfop: '5102', valor_total: 3000, quantidade: 100 },
      { id: 'i3', documento_id: 'v1', codigo: 'A3', descricao: 'BRINDE', ncm: '34011190', cfop: '5910', valor_total: 50, quantidade: 1 },
      { id: 'i4', documento_id: 'v2', codigo: 'A1', descricao: 'CARNE BOVINA KG', ncm: '02011000', cfop: '5102', valor_total: 500, desconto: 20, quantidade: 5 },
      { id: 'i5', documento_id: 'v2', codigo: 'A4', descricao: 'BISCOITO RECHEADO', ncm: '19059090', cfop: '5102', valor_total: 100, quantidade: 20 },
      { id: 'i6', documento_id: 'v3', codigo: 'A1', descricao: 'CARNE BOVINA KG', ncm: '02011000', cfop: '5102', valor_total: 9999 },
      { id: 'i7', documento_id: 'v4', codigo: 'A1', descricao: 'CARNE BOVINA KG', ncm: '02011000', cfop: '5102', valor_total: 8888 },
      { id: 'i8', documento_id: 's1', codigo: '171901', descricao: 'Assessoria contábil', valor_total: 2000 },
      { id: 'i9', documento_id: 'c1', codigo: 'X', descricao: 'BALANÇA', ncm: '84238190', cfop: '6102', valor_total: 2000, icms_valor: 240 },
      { id: 'i10', documento_id: 'c1', codigo: 'Y', descricao: 'CARNE', ncm: '02011000', cfop: '6102', valor_total: 800 },
      { id: 'i11', documento_id: 'c2', codigo: 'Z', descricao: 'SABONETE', ncm: '34011190', cfop: '5102', valor_total: 1000 },
      { id: 'i12', documento_id: 'c3', codigo: 'W', descricao: 'EMBALAGEM', ncm: '48191000', cfop: '5102', valor_total: 300 },
      { id: 'i13', documento_id: 'c4', codigo: 'K', descricao: 'MILHO', ncm: '10059010', cfop: '1102', valor_total: 700 },
    ];
  } });
})();
""" % {'emp': EMP}
TOUR = "(() => { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).startsWith('mr_tour_') ? 'ok' : g.call(this, k); }; })()"
# o jsPDF de mentira: guarda os textos e o nome do arquivo
JSPDF = """
window.jspdf = { jsPDF: class {
  constructor() { this.textos = []; this.paginas = 1; }
  setFont() { return this; } setFontSize() { return this; } setTextColor() { return this; } setDrawColor() { return this; }
  setLineWidth() { return this; } setFillColor() { return this; } line() { return this; } rect() { return this; }
  text(t) { this.textos.push(Array.isArray(t) ? t.join(' ') : String(t)); return this; }
  splitTextToSize(t) { return String(t).split('\\n'); } getTextWidth(t) { return String(t).length * 4; }
  addPage() { this.paginas++; return this; } getNumberOfPages() { return this.paginas; } setPage() { return this; }
  save(nome) { window.__pdf = { nome, textos: this.textos, paginas: this.paginas }; }
} };
"""
CHAVE = '43' + '2610' + EMP + '65' + '001' + '000000777' + '1' + '00000777' + '0'
XML = f'''<?xml version="1.0"?><nfeProc xmlns="http://www.portalfiscal.inf.br/nfe" versao="4.00">
<NFe><infNFe Id="NFe{CHAVE}" versao="4.00">
<ide><cUF>43</cUF><mod>65</mod><nNF>777</nNF><serie>1</serie><dhEmi>2026-10-20T10:00:00-03:00</dhEmi><tpNF>1</tpNF><finNFe>1</finNFe></ide>
<emit><CNPJ>{EMP}</CNPJ><xNome>MERCADO INVENTADO LTDA</xNome><enderEmit><UF>RS</UF><cMun>4321501</cMun></enderEmit><CRT>1</CRT></emit>
<det nItem="1"><prod><cProd>B9</cProd><xProd>LEITE UHT INTEGRAL</xProd><NCM>04012010</NCM><CFOP>5102</CFOP><uCom>UN</uCom><qCom>10</qCom><vUnCom>5.00</vUnCom><vProd>50.00</vProd></prod><imposto></imposto></det>
<total><ICMSTot><vProd>50.00</vProd><vNF>50.00</vNF></ICMSTot></total>
</infNFe></NFe>
<protNFe><infProt><chNFe>{CHAVE}</chNFe><cStat>100</cStat></infProt></protNFe></nfeProc>'''

falhas = 0
def ok(cond, msg):
    global falhas
    print(('  ✓ ' if cond else '  ✗ ') + msg)
    if not cond: falhas += 1

def linhas(p):
    return p.eval_on_selector_all('#painel table.an > tbody > tr:not(.an-det)', 'trs => trs.map(t => t.innerText)')

def main():
    from playwright.sync_api import sync_playwright
    montar_site()
    srv, porta = servir(); base = f'http://127.0.0.1:{porta}/'
    erros = []
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        cx = b.new_context(viewport={'width': 1400, 'height': 900})
        p = cx.new_page()
        p.on('pageerror', lambda e: erros.append(str(e)))
        p.add_init_script(TOUR); p.add_init_script(SEMEAR); p.add_init_script(JSPDF)
        p.clock.set_fixed_time('2026-12-17T12:00:00')

        print('1. A tela')
        p.goto(base + 'fiscal-analisador.html')
        p.wait_for_function("() => /classificações/.test(document.getElementById('base').textContent)", timeout=8000)
        t = p.inner_text('#base')
        ok('5 classificações de 2027' in t and '26/11/2026' in t and 'CBS 10,4% e IBS 0,1%' in t, f'a tabela oficial e as alíquotas ({t!r})')
        ok(p.input_value('#de') == '2026-09' and p.input_value('#ate') == '2026-11', 'o período padrão: setembro a novembro')
        ok(p.is_disabled('#btnAnalisar') and p.is_hidden('#imp'), 'sem empresa, o Analisar desligado e sem a importação')

        print('2. A empresa')
        p.click('#emp'); p.keyboard.type('mercado')
        p.wait_for_selector('li[role="option"]', timeout=4000)
        p.click('li[role="option"] >> nth=0')
        p.wait_for_function("() => !document.getElementById('btnAnalisar').disabled", timeout=4000)
        info = p.inner_text('#empInfo')
        ok('Simples Nacional' in info and 'CNAE 4711302' in info and 'Reforma: regime regular (por fora) em 2027' in info and 'Ficha da empresa' in info, f'a linha da empresa ({info!r})')
        ok(p.get_attribute('#empInfo a >> nth=0', 'href') == 'fiscal-reforma.html#caso-rc5' and p.get_attribute('#empInfo a >> nth=1', 'href') == 'clientes/editar.html?id=c5', 'os links da Reforma e da ficha')
        ok(p.is_visible('#imp'), 'o quadro da importação aparece')

        print('3. A análise')
        p.click('#btnAnalisar')
        p.wait_for_selector('#res:not([hidden]) .an-card', timeout=8000)
        cards = p.eval_on_selector_all('#cards .an-card', 'els => els.map(e => e.innerText.replace(/\\n/g, " | "))')
        ok('R$ 6.580,00' in cards[0] and '3 notas' in cards[0], f'as vendas: sem a cancelada e sem a de junho ({cards[0]!r})')
        ok(cards[1].startswith('2') and 'a classificação depende' in cards[1], f'o que conferir: o biscoito e o serviço ({cards[1]!r})')
        ok('R$ 4.800,00' in cards[2] and '4 fornecedores' in cards[2], f'as compras ({cards[2]!r})')
        # o normal: (2000 - 240) x 10,5% = 184,80 (a carne, alíquota zero, nada); o Simples: 1000 x 4,2% x 15% = 6,30
        ok('R$ 191,10' in cards[3] and 'R$ 63,70 por mês' in cards[3] and 'até R$ 226,80' in cards[3], f'o crédito ({cards[3]!r})')
        mix = p.inner_text('#mix')
        ok('Alíquota zero: R$ 1.480,00' in mix and 'Redução de 60%: R$ 3.000,00' in mix and 'Para empresas: 91%' in mix, f'as vendas por tratamento ({mix!r})')
        ok('regime regular do IBS e da CBS (por fora) para 2027' in p.inner_text('#avisos') and '1 nota cancelada' in p.inner_text('#avisos'), 'o aviso do Simples por fora e a cancelada')
        ok('empresa=c5' in p.url and 'de=2026-09' in p.url and 'ate=2026-11' in p.url, f'o endereço acompanha ({p.url})')

        print('4. As vendas')
        ls = linhas(p)
        carne = next((l for l in ls if 'CARNE BOVINA' in l), '')
        bisc = next((l for l in ls if 'BISCOITO' in l), '')
        ok(len(ls) == 3 and '0201.10.00' in carne and '200003' in carne and 'Alíquota zero' in carne and 'OK' in carne and '1.480,00' in carne and '2 notas' in carne,
           f'a carne: as duas notas juntas, alíquota zero ({carne!r})')
        ok('000001' in bisc and 'Tributação integral' in bisc and 'Conferir' in bisc, f'o biscoito no NCM de "outros": integral, a conferir ({bisc!r})')
        p.click('#painel .an-abre:has-text("BISCOITO")')
        det = p.inner_text('#painel tr.an-det:not([hidden])')
        ok('"outros"' in det and 'Pão comumente denominado pão francês' in det and '200003' in det and 'Outras classificações possíveis' in det, f'o detalhe: o porquê e a alternativa ({det[:160]!r})')
        p.check('#fConferir')
        ls = linhas(p)
        ok(len(ls) == 1 and 'BISCOITO' in ls[0], f'só o que precisa conferir ({len(ls)})')
        p.uncheck('#fConferir')
        p.fill('#fBusca', 'carne')
        ls = linhas(p)
        ok(len(ls) == 1 and 'CARNE' in ls[0], f'a busca ({len(ls)})')
        p.fill('#fBusca', '')

        print('5. Os serviços e as outras saídas')
        p.click('#aba-servicos')
        ls = linhas(p)
        ok(len(ls) == 1 and '17.19' in ls[0] and '200052' in ls[0] and 'Redução de 30%' in ls[0] and 'Conferir' in ls[0] and '2.000,00' in ls[0],
           f'a NFS-e de novembro pela competência (emitida em dezembro) ({ls!r})')
        p.click('#aba-outras')
        t = p.inner_text('#painel')
        ok('BRINDE' in t and 'Bonificação' in t and '410001' in t, 'a bonificação nas outras saídas')

        print('6. As compras')
        p.click('#aba-compras')
        t = p.inner_text('#painel table.an >> nth=0')
        ok('Regime normal' in t and 'Simples Nacional' in t and 'MEI' in t and 'Pessoa física' in t and '191,10' in t and '226,80' in t, 'as somas por regime')
        ls = linhas(p)
        simp = next((l for l in ls if 'LOJA DO SIMPLES' in l), '')
        mei = next((l for l in ls if 'MEI DA ESQUINA' in l), '')
        pf = next((l for l in ls if 'PRODUTOR INVENTADO' in l), '')
        ok('6,30' in simp and '42,00' in simp, f'o Simples: 15% do cheio, e o cheio de "até" ({simp!r})')
        ok('0,00' in mei, f'o MEI sem crédito ({mei!r})')
        ok('crédito presumido possível' in pf and '123.456.789-09' in pf, f'a pessoa física com o crédito presumido ({pf!r})')
        p.click('#painel .an-abre:has-text("DISTRIBUIDORA")')
        det = p.inner_text('#painel tr.an-det:not([hidden])')
        ok('BALANÇA' in det and '1.760,00' in det and '10,5%' in det and 'alíquota zero' in det, f'o detalhe dos itens ({det[:200]!r})')

        print('7. O link')
        p.goto(base + 'fiscal-analisador.html?empresa=c5&de=2026-10&ate=2026-10')
        p.wait_for_selector('#res:not([hidden]) .an-card', timeout=8000)
        ok(p.input_value('#emp') == 'MERCADO INVENTADO LTDA' and p.input_value('#de') == '2026-10' and 'R$ 4.000,00' in p.inner_text('#cards'),
           'o link abre a empresa e o período, e analisa sozinho (só outubro)')

        print('8. O relatório pro cliente')
        p.click('#btnPdf')
        p.wait_for_function('() => window.__pdf', timeout=4000)
        pdf = p.evaluate('() => window.__pdf')
        txt = ' '.join(pdf['textos'])
        ok(pdf['nome'] == 'Análise das notas - MERCADO DO TESTE - 2026-10.pdf', f'o nome do arquivo ({pdf["nome"]!r})')
        ok('Análise das notas fiscais: IBS e CBS' in txt and 'Período analisado: outubro de 2026' in txt and 'CARNE BOVINA KG' in txt
           and '200003' in txt and 'Crédito de IBS e CBS nas compras' in txt and 'Página 1 de' in txt, 'o conteúdo')
        ok('regime regular do IBS e da CBS para 2027' in txt and '01/03/2027' in txt, 'a opção por fora e a data das notas do Simples')
        ok('\u2014' not in txt and 'convenção' not in txt and 'rt_' not in txt and 'Claude' not in txt, 'sem travessão e sem nada interno')
        ok('<img' in txt and '\u2192' not in txt, 'a descrição de fora entra como texto também no PDF')

        print('9. A importação de um XML de venda')
        p.set_input_files('#fileInput', files=[{'name': 'venda.xml', 'mimeType': 'text/xml', 'buffer': XML.encode('utf-8')}])
        ok(p.is_visible('#btnImportar') and '1 arquivo(s) na fila' in p.inner_text('#arqs'), 'o arquivo na fila')
        p.click('#btnImportar')
        p.wait_for_function("() => /nova/.test(document.getElementById('msg').textContent) || document.querySelector('#painel') && /LEITE/.test(document.body.innerText)", timeout=8000)
        p.wait_for_function("() => /LEITE UHT/.test(document.body.innerText)", timeout=8000)
        p.click('#aba-vendas')
        ls = linhas(p)
        ok(any('LEITE UHT' in l and '200003' in l for l in ls), f'a nota importada entra na análise ({[l[:40] for l in ls]})')

        print('10. Texto de fora')
        ok(p.evaluate('() => window.__pego') is None and '<img src=x' in p.inner_text('#painel'), 'a descrição com <img onerror> entra como texto')

        print('11. No celular')
        p.set_viewport_size({'width': 390, 'height': 800})
        p.wait_for_timeout(200)
        larg = p.evaluate('() => document.documentElement.scrollWidth')
        ok(larg <= 392, f'a página não rola de lado ({larg})')

        print('12. O card no Fiscal')
        p.set_viewport_size({'width': 1400, 'height': 900})
        p.goto(base + 'fiscal.html')
        p.wait_for_function("() => { const e = document.querySelector('.card-status[data-mod=\"fiscal-analisador.html\"]'); return e && !e.classList.contains('st-load'); }", timeout=8000)
        ok(p.inner_text('.card-status[data-mod="fiscal-analisador.html"]') == 'tabela de 26/11', 'o card diz a data da tabela')

        ok(not erros, 'nenhum erro de JavaScript' + (f': {erros}' if erros else ''))
        b.close()
    srv.shutdown()
    print(f'\n{falhas} falha(s)' if falhas else '\nTudo certo.')
    sys.exit(1 if falhas else 0)

if __name__ == '__main__':
    main()
