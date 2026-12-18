"""
A apresentação da Reforma pro cliente (fiscal-reforma.html, 18/12/2026, o "Pode fazer a apresentação sim" do Samuel, no
lugar do relatório do cliente: "a ideia da apresentação era já estar aparecendo no perfil de todos os clientes") e a revisão
do módulo ("ter o que precisa mas não informação demais também, sem poluição"). Sem login e sem banco: o mock do
conferir.py, com o relógio parado em 18/12/2026. As empresas e os números são inventados. O jsPDF é um dublê.

    python tests/harness/reforma-apresentacao.py

Confere:
  1. a lista sem as colunas dos sinais e do score (a triagem do começo da campanha);
  2. a ficha: o "Apresentação pro cliente" no alto, pra toda empresa; o "A · Perfil" recolhido; o bloco D sem o relatório
     do cliente;
  3. com a simulação gravada (firme): quatro imagens de 1080 px, da mesma altura (até 1600), com as legendas; nenhum aviso;
     a empresa pelo nome fantasia; a mensagem com o valor por mês, igual ao das barras;
  4. a empresa com a decisão por dentro e a opção ainda registrada no portal, sem simulação: os avisos antes de mandar (a
     decisão diferente do portal, a falta da simulação e o cancelamento até 20/12) e as três imagens sem número;
  5. a conta da tela que não foi gravada vira aviso (a apresentação usa a gravada);
  6. o nome da empresa com <img onerror> entra como texto, nas imagens e na mensagem;
  7. baixar uma imagem e o PDF (o dublê: uma página por imagem, e o nome do arquivo com a empresa);
  8. Esc fecha a apresentação e a ficha segue aberta;
e nenhum erro de JavaScript. Termina com código 1 se alguma checagem falhar.
"""
import sys, json, pathlib
sys.dont_write_bytecode = True
try: sys.stdout.reconfigure(encoding='utf-8')
except Exception: pass
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from conferir import montar_site, servir

XSS = '<img src=x onerror="window.__xss=1">'
CLIENTES = [
    {'id': 'ra1', 'nome_principal': 'LOJA FIRME DE TESTE LTDA', 'nome_fantasia': 'LOJA FIRME', 'documento': '10000000000901', 'cnae_principal': '4781-4/00', 'cidade': 'Três Coroas', 'status': 'ativo'},
    {'id': 'ra2', 'nome_principal': 'PORTAL ABERTO DE TESTE LTDA', 'nome_fantasia': None, 'documento': '10000000000902', 'cnae_principal': '4712-1/00', 'cidade': 'Igrejinha', 'status': 'ativo'},
    {'id': 'ra3', 'nome_principal': 'NOME ESTRANHO DE TESTE LTDA', 'nome_fantasia': XSS + 'Estranha', 'documento': '10000000000903', 'cnae_principal': '4781-4/00', 'cidade': 'Parobé', 'status': 'ativo'},
]
M12 = ['2025-10', '2025-11', '2025-12', '2026-01', '2026-02', '2026-03', '2026-04', '2026-05', '2026-06', '2026-07', '2026-08', '2026-09']
# a loja: tudo medido em 12 meses; vende 20% a empresas (pelas notas), longe do ponto em que a conta muda
ENT = {'anexo': 'I', 'rbt12': 600000, 'aliqEfetivaInformada': None, 'receita': 50000, 'mixCheia': 100, 'mixRed60': 0, 'mixRed40': 0, 'mixRed30': 0, 'mixZero': 0,
       'pctComprasComCredito': 100, 'pctComprasMercadorias': 50, 'pctComprasDespesas': 0, 'pctDespesasComCredito': None, 'pctImpostoEmbutido': 0, 'pctExcluidoST': 0,
       'pctReceitaMonofasica': 0, 'partilha': 15.5, 'cbs': 10.4, 'ibs': 0.1, 'pctPJ': 20, 'creditoEstoqueMes': 0}
PROC = {'receita': {'fonte': 'faturamento', 'meses': M12, 'texto': 'do Domínio: faturamento'}, 'rbt12': {'fonte': 'pgdas', 'meses': ['2026-09'], 'texto': 'do Domínio: PGDAS 2026-09'},
        'anexo': {'fonte': 'pgdas', 'meses': ['2026-09']}, 'aliqEfetiva': {'fonte': 'vazio'}, 'partilha': {'fonte': 'tabela'},
        'pctMerc': {'fonte': 'entradas', 'meses': M12, 'texto': 'do Domínio: entradas'}, 'pctDesp': {'fonte': 'manual'}, 'pctCred': {'fonte': 'notas', 'meses': M12, 'texto': 'das notas'},
        'pctEmb': {'fonte': 'notas', 'meses': M12, 'notas': 240, 'cobertura': 100, 'texto': 'das notas'},
        'pctPJ': {'fonte': 'notas', 'meses': M12, 'texto': 'das notas'}, 'mix': {'fonte': 'notas', 'meses': M12, 'texto': 'das notas'}}
DOM = {'faturamento': {'total': 600000, 'servicos': 0, 'saidas': 600000}, 'periodoRotulo': 'out/25–set/26', 'meses': [{'competencia': c, 'total': 50000} for c in M12],
       'pgdas': {'competencia': '2026-09', 'dasTotal': 3595, 'cbsNoDas': 557.23, 'aliquotaEfetiva': 7.19}}
SIM = json.dumps({'v': 1, 'input': ENT, 'veredito': 'MANTENHA', 'frase': 'A simulação…', 'calculado_em': '2026-12-10', 'procedencia': PROC, 'dominio': DOM}, ensure_ascii=False)
def caso(n, cli, **extra):
    base = {'id': 'rak' + str(n), 'cliente_id': cli, 'campanha': 'opcao_2027', 'prazo_opcao': '2026-10-30', 'cnae_base': None, 'segmento': 'comercio',
            'sinal_b2b': 0, 'sinal_entradas': 1, 'sinal_reducao': 0, 'sinal_aliquota': 0, 'score': 1, 'triagem': 'tende_por_dentro', 'perfil_validado': True,
            'decisao': 'por_dentro', 'status': 'decidido', 'comunicado_em': None, 'atualizado_em': '2026-12-10T10:00:00Z',
            'sim_custo_dentro': None, 'sim_custo_fora': None, 'sim_obs': None, 'fundamento': None, 'obs': 'Teste da apresentação.'}
    base.update(extra)
    return base
CASOS = [
    caso(1, 'ra1', status='decidido', sim_custo_dentro=21570.00, sim_custo_fora=33217.93, sim_obs=SIM),
    caso(2, 'ra2', status='opcao_registrada'),
    caso(3, 'ra3', status='decidido', sim_custo_dentro=21570.00, sim_custo_fora=33217.93, sim_obs=SIM),
]
SEMEAR = """
(() => {
  const CLIENTES = %s, CASOS = %s;
  let db;
  Object.defineProperty(window, '__mockDb', { configurable: true, get() { return db; }, set(v) {
    db = v; v.clientes.push(...CLIENTES); (v.rt_casos || (v.rt_casos = [])).push(...CASOS);
    (v.rt_parametros || (v.rt_parametros = [])).push({ chave: 'aliq_ref_2027', valor: { cbs: 10.5, cbs_aplicada: 10.4, ibs: 0.1 } });
  } });
})();
""" % (json.dumps(CLIENTES, ensure_ascii=False), json.dumps(CASOS, ensure_ascii=False))
TOUR = "(() => { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).startsWith('mr_tour_') ? 'ok' : g.call(this, k); }; })()"
# o jsPDF de mentira: guarda as páginas, as imagens e o título
JSPDF = """
window.jspdf = { jsPDF: class {
  constructor(o) { window.__pdf = { unidade: o.unit, paginas: [{ fmt: o.format, ori: o.orientation }], imagens: [], props: null }; }
  addPage(fmt, ori) { window.__pdf.paginas.push({ fmt, ori }); }
  addImage(cv, tipo, x, y, w, h) { window.__pdf.imagens.push({ largura: cv.width, altura: cv.height, tipo, x, y, w, h }); }
  setProperties(p) { window.__pdf.props = p; }
  output(t) { return new Blob(['%PDF-1.3 teste'], { type: 'application/pdf' }); }
} };
"""

falhas = 0
def ok(cond, msg):
    global falhas
    print(('  ✓ ' if cond else '  ✗ ') + msg)
    if not cond: falhas += 1
br = lambda t: (t or '').replace('\xa0', ' ')
def espera(p, js, ms=8000, arg=None):
    try:
        p.wait_for_function(js, arg=arg, timeout=ms); return True
    except Exception:
        return False
ABERTA = "() => { const o = document.getElementById('ovRtApresentacao'); return !!o && getComputedStyle(o).display === 'flex'; }"
FECHADA = "() => { const o = document.getElementById('ovRtApresentacao'); return !o || getComputedStyle(o).display === 'none'; }"
PRONTAS = "n => { const i = [...document.querySelectorAll('#rtaImagens img')]; return i.length === n && i.every(x => x.complete && x.naturalWidth > 0) && /^Pronto/.test(document.getElementById('rtaStatus').textContent); }"

def abrir_ficha(p, nome):
    p.click(f'#rtLista tr:has-text("{nome}")'); p.wait_for_selector('#ovFicha.on', timeout=5000); p.wait_for_timeout(300)
def fechar_ficha(p):
    p.click('#fiFechar'); p.wait_for_timeout(200)

def main():
    from playwright.sync_api import sync_playwright
    montar_site()
    srv, porta = servir(); base = f'http://127.0.0.1:{porta}/'
    erros = []
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        cx = b.new_context(viewport={'width': 1440, 'height': 900}, accept_downloads=True)
        cx.route('**/cdnjs.cloudflare.com/**', lambda r: r.fulfill(status=200, content_type='application/javascript', body=''))
        p = cx.new_page()
        p.clock.set_fixed_time('2026-12-18T10:00:00')
        p.on('pageerror', lambda e: erros.append(str(e)))
        p.add_init_script(TOUR); p.add_init_script(SEMEAR); p.add_init_script(JSPDF)
        p.goto(base + 'fiscal-reforma.html'); p.wait_for_selector('#rtLista tr', timeout=8000); p.wait_for_timeout(500)

        print('1. A lista')
        cab = p.eval_on_selector_all('.rg-tabela thead th:not([hidden])', 'ths => ths.map(t => t.textContent.trim())')
        ok(not any(t in ('Sinais', 'Score') for t in cab) and not p.query_selector('#rtLista .col-sinais'), 'sem as colunas dos sinais e do score → ' + ' | '.join(cab))
        ok(p.evaluate("[...document.querySelectorAll('#rtLista tr')].every(tr => tr.children.length === document.querySelectorAll('.rg-tabela thead th:not([hidden])').length)"),
           'cada linha com o mesmo número de colunas do cabeçalho')

        print('2. A ficha')
        abrir_ficha(p, 'LOJA FIRME DE TESTE')
        ok(p.is_visible('#fiApresentar') and 'Apresentação pro cliente' in p.inner_text('#fiApresentar'), 'o "Apresentação pro cliente" no alto da ficha')
        ok(p.evaluate("() => { const d = document.getElementById('aBloco'); return d && d.tagName === 'DETAILS' && !d.open; }") and not p.is_visible('#aValidar'),
           'o "A · Perfil" recolhido')
        p.click('#aBloco > summary'); p.wait_for_timeout(100)
        ok(p.is_visible('#aValidar'), 'e abre no clique')
        p.click('#aBloco > summary'); p.wait_for_timeout(100)
        ok(p.query_selector('#dCliente') is None and p.is_visible('#dAnalise'), 'o bloco D sem o relatório do cliente (fica a análise técnica)')

        print('3. Com a simulação gravada: quatro imagens')
        p.click('#fiApresentar')
        ok(espera(p, ABERTA), 'a janela abre')
        ok(espera(p, PRONTAS, 20000, 4), 'as quatro imagens ficam prontas')
        tam = p.evaluate("() => [...document.querySelectorAll('#rtaImagens img')].map(i => [i.naturalWidth, i.naturalHeight])")
        ok(len(tam) == 4 and all(w == 1080 for w, h in tam) and len({h for w, h in tam}) == 1 and 1300 <= tam[0][1] <= 1600,
           'todas com 1080 px de largura e a mesma altura, de 1300 a 1600 → ' + str(tam))
        leg = p.evaluate("() => [...document.querySelectorAll('#rtaImagens figcaption > span')].map(s => s.textContent.toLowerCase())")
        ok(leg == ['1 · a resposta', '2 · os dois caminhos', '3 · para quem a empresa vende', '4 · o que muda em 2027'], 'as legendas, na ordem de mandar → ' + str(leg))
        ok(not p.is_visible('#rtaAvisos'), 'tudo de acordo: nenhum aviso antes de mandar')
        ok(p.input_value('#rtaEmpresa') == 'LOJA FIRME' and p.input_value('#rtaCliente') == '', 'a empresa pelo nome fantasia; o cliente em branco')
        msg = br(p.input_value('#rtaMsg'))
        ok(msg.startswith('Oi! Tudo bem? Aqui é da Macedo & Reis Contabilidade.') or 'Aqui é' in msg.split('\n')[0], 'a mensagem começa com a saudação → ' + msg.split('\n')[0])
        ok('a CBS e o IBS seguem dentro do DAS' in msg and 'por mês a menos do que por fora' in msg and 'Nas quatro imagens:' in msg,
           'a mensagem: o caminho, o valor por mês e as imagens')
        ok('\xa0' not in p.input_value('#rtaMsg'), 'sem o espaço que não quebra na mensagem')
        p.fill('#rtaCliente', 'Maria Souza')
        ok(espera(p, "() => document.getElementById('rtaMsg').value.startsWith('Oi, Maria! Tudo bem?')"), 'o cliente: a mensagem fala com ele pelo primeiro nome')

        print('7. Baixar a imagem e o PDF')
        with p.expect_download() as d:
            p.click('[data-rta-baixar="0"]')
        ok(d.value.suggested_filename == 'A Reforma Tributária em 2027 - LOJA FIRME (1 de 4).png', 'a imagem: o nome com a empresa → ' + d.value.suggested_filename)
        with p.expect_download() as d:
            p.click('#rtaPdf')
        ok(d.value.suggested_filename == 'A Reforma Tributária em 2027 - LOJA FIRME.pdf', 'o PDF: o nome com a empresa → ' + d.value.suggested_filename)
        pdf = p.evaluate('() => window.__pdf')
        alt = tam[0][1] * 595.28 / 1080
        ok(pdf and len(pdf['paginas']) == 4 and all(abs(x['fmt'][0] - 595.28) < 0.01 and abs(x['fmt'][1] - alt) < 0.02 for x in pdf['paginas']) and len(pdf['imagens']) == 4,
           'uma página por imagem, da largura do A4 e na altura da imagem')
        ok(pdf['props'] and pdf['props']['title'] == 'A Reforma Tributária em 2027 - LOJA FIRME', 'o título do PDF → ' + json.dumps(pdf['props']))

        print('8. Esc fecha')
        p.keyboard.press('Escape')
        ok(espera(p, FECHADA), 'Esc fecha a apresentação')
        ok(p.evaluate("() => document.getElementById('ovFicha').classList.contains('on')"), 'e a ficha segue aberta')

        print('5. A conta da tela que não foi gravada')
        p.click('#bCalcular'); p.wait_for_timeout(400)
        p.click('#fiApresentar')
        ok(espera(p, ABERTA) and espera(p, PRONTAS, 20000, 4), 'a janela abre, com as quatro imagens')
        av = br(p.inner_text('#rtaAvisos')) if p.is_visible('#rtaAvisos') else ''
        ok('A conta da tela ainda não foi gravada' in av, 'o aviso: a apresentação usa a simulação gravada → ' + av[:90])
        p.keyboard.press('Escape'); espera(p, FECHADA)
        fechar_ficha(p)

        print('4. A opção ainda registrada no portal, sem simulação')
        abrir_ficha(p, 'PORTAL ABERTO DE TESTE')
        p.click('#fiApresentar')
        ok(espera(p, ABERTA) and espera(p, PRONTAS, 20000, 3), 'três imagens, sem os números')
        av = br(p.inner_text('#rtaAvisos'))
        ok('segue registrada no portal' in av and 'não tem simulação gravada' in av and 'pode ser cancelada até 20/12/2026' in av,
           'os avisos antes de mandar: o portal, a simulação que falta e o cancelamento → ' + av[:140])
        leg = p.evaluate("() => [...document.querySelectorAll('#rtaImagens figcaption > span')].map(s => s.textContent.toLowerCase())")
        ok(leg == ['1 · a resposta', '2 · como funciona a escolha', '3 · o que muda em 2027'], 'as legendas sem números → ' + str(leg))
        msg = br(p.input_value('#rtaMsg'))
        ok('passam a ser pagos por fora do DAS' in msg and 'R$' not in msg and 'Nas três imagens:' in msg, 'a mensagem: por fora (o portal), sem valor')
        p.keyboard.press('Escape'); espera(p, FECHADA)
        fechar_ficha(p)

        print('6. O nome com HTML')
        abrir_ficha(p, 'NOME ESTRANHO DE TESTE')
        p.click('#fiApresentar')
        ok(espera(p, ABERTA) and espera(p, PRONTAS, 20000, 4), 'a janela abre')
        ok(p.evaluate('() => window.__xss') is None and p.locator('#ovRtApresentacao img[src="x"]').count() == 0, 'o nome com <img onerror> não roda nada')
        ok(p.input_value('#rtaEmpresa') == XSS + 'Estranha' and (XSS + 'Estranha') in p.input_value('#rtaMsg'), 'e entra como texto no campo e na mensagem')
        p.keyboard.press('Escape'); espera(p, FECHADA)

        ok(not erros, 'nenhum erro de JavaScript' + (': ' + ' | '.join(erros[:3]) if erros else ''))
        b.close()
    srv.shutdown()
    print('\n' + ('Tudo certo.' if not falhas else f'{falhas} checagem(ns) falharam.'))
    sys.exit(1 if falhas else 0)

if __name__ == '__main__':
    main()
