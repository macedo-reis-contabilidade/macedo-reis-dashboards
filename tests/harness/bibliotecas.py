"""
As bibliotecas de fora, só na hora de usar (23/12/2026, assets/js/bibliotecas.js): o gerador de PDF, o de planilha, o leitor
de PDF e o de ZIP. Sem login e sem banco (o mock do conferir.py); a cdnjs é daqui, com dublês e com a demora que o teste pede.

    python tests/harness/bibliotecas.py

Confere:
  1. as catorze telas que usam alguma delas abrem sem pedir nada à cdnjs e sem erro de JavaScript;
  2. na Carteira, o Excel busca o gerador no clique: enquanto ele vem o botão fica desligado, dois cliques fazem um arquivo só,
     e da segunda vez não busca de novo;
  3. o gerador que não vem: a frase diz o que faltou, nada baixa, e o clique seguinte tenta de novo e funciona;
  4. o recibo da Folha sai com o nome da empresa do clique, mesmo que se troque de empresa enquanto o gerador vem.
Termina com código 1 se alguma checagem falhar.
Pré-requisito: pip install playwright e python -m playwright install chromium
"""
import sys, pathlib, time
sys.dont_write_bytecode = True
try: sys.stdout.reconfigure(encoding='utf-8')
except Exception: pass
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from conferir import montar_site, servir

falhas = 0
def ok(cond, nome, extra=None):
    global falhas
    if not cond: falhas += 1
    print(('  ✓ ' if cond else '  ✗ ') + nome + ('' if cond or extra is None else ' → ' + str(extra)))

TELAS = ['clientes/index.html', 'clientes/editar.html?id=c1', 'comercial-carteira.html', 'comercial-precificacao.html', 'relatorios-vivos.html',
         'fiscal-reforma.html', 'fiscal-comparativo.html', 'fiscal-destda.html', 'fiscal-xml.html', 'fiscal-analisador.html', 'financeiro-boletos.html',
         'dp-folha.html', 'dp-jornada.html', 'dp-decimo-terceiro.html']
QUIETO = "(() => { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).startsWith('mr_tour_') ? '1' : g.call(this, k); }; })();"
XLSX = """window.__planilhas = window.__planilhas || [];
window.XLSX = { utils: { book_new: () => ({}), json_to_sheet: () => ({}), aoa_to_sheet: () => ({}), book_append_sheet() {} }, writeFile: (wb, nome) => window.__planilhas.push(nome) };"""
PDF = """window.__pdfs = window.__pdfs || [];
(() => { class Doc { constructor() { this.t = []; this.internal = { pageSize: { getWidth: () => 595, getHeight: () => 842 } }; }
  text(t) { this.t.push([].concat(t).join(' ')); return this; } getTextWidth(t) { return String(t).length * 5; } splitTextToSize(t) { return [String(t)]; }
  getNumberOfPages() { return 1; } save(nome) { window.__pdfs.push({ nome, textos: this.t }); } }
  window.jspdf = { jsPDF: new Proxy(Doc, { construct(D, a) { return new Proxy(new D(...a), { get: (o, k) => k in o ? o[k] : () => o }); } }) }; })();"""

def main():
    from playwright.sync_api import sync_playwright
    montar_site()
    srv, porta = servir(); base = f'http://127.0.0.1:{porta}/'
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        def nova(responder, relogio=None):
            pedidos, erros, avisos = [], [], []
            cx = b.new_context(viewport={'width': 1400, 'height': 900}, accept_downloads=True)
            p = cx.new_page()
            p.on('pageerror', lambda e: erros.append(str(e)))
            p.on('dialog', lambda d: (avisos.append(d.message), d.accept()))
            p.route('**/cdnjs.cloudflare.com/**', lambda r: (pedidos.append(r.request.url.split('/libs/')[1]), responder(r)))
            if relogio: p.clock.set_fixed_time(relogio)
            p.add_init_script(QUIETO)
            return p, pedidos, erros, avisos

        print('1. as telas abrem sem pedir nada de fora:')
        for tela in TELAS:
            p, pedidos, erros, _ = nova(lambda r: r.abort())
            p.goto(base + tela)
            p.wait_for_function("getComputedStyle(document.documentElement).visibility === 'visible'")
            p.wait_for_timeout(700)
            ok(not pedidos and not erros, tela, pedidos + erros)
            p.context.close()

        print('2. o Excel da Carteira, no clique:')
        def devagar(r):
            time.sleep(0.5)
            r.fulfill(status=200, content_type='application/javascript', body=XLSX if 'xlsx' in r.request.url else PDF)
        p, pedidos, erros, avisos = nova(devagar)
        p.goto(base + 'comercial-carteira.html'); p.wait_for_selector('#ctBody tr'); p.click('#ctSeg button[data-v="ana"]'); p.wait_for_selector('#btnXlsCart', state='visible')
        bt = p.locator('#btnXlsCart')
        bt.focus()
        ok(bt.evaluate('b => { b.click(); const espera = b.disabled; b.click(); return espera; }'), 'enquanto o gerador vem, o botão fica desligado')
        p.wait_for_function('window.__planilhas && window.__planilhas.length > 0'); p.wait_for_timeout(300)
        ok(p.evaluate('window.__planilhas.length') == 1, 'dois cliques, um arquivo só', p.evaluate('window.__planilhas'))
        ok(not bt.is_disabled() and p.evaluate("document.activeElement.id") == 'btnXlsCart', 'depois ele volta, com o foco')
        bt.click(); p.wait_for_function('window.__planilhas.length === 2')
        ok(pedidos == ['xlsx/0.18.5/xlsx.full.min.js'] and not avisos and not erros, 'da segunda vez, o gerador já está na tela', [pedidos, avisos, erros])
        p.context.close()

        print('3. o gerador que não vem:')
        fora = {'sim': True}
        p, pedidos, erros, avisos = nova(lambda r: r.abort() if fora['sim'] else r.fulfill(status=200, content_type='application/javascript', body=XLSX))
        p.goto(base + 'comercial-carteira.html'); p.wait_for_selector('#ctBody tr'); p.click('#ctSeg button[data-v="ana"]'); p.wait_for_selector('#btnXlsCart', state='visible')
        p.click('#btnXlsCart'); p.wait_for_timeout(300)
        ok(avisos == ['Não consegui carregar o gerador de planilha agora. Confira a internet e tente de novo.'], 'a frase diz o que faltou', avisos)
        ok(not p.evaluate('window.__planilhas'), 'nada baixa')
        fora['sim'] = False
        p.click('#btnXlsCart'); p.wait_for_function('window.__planilhas && window.__planilhas.length === 1')
        ok(len(avisos) == 1 and not erros, 'e o clique seguinte tenta de novo e funciona', [avisos, erros])
        p.context.close()

        print('4. o recibo da Folha leva a empresa do clique:')
        p, pedidos, erros, avisos = nova(devagar, '2026-11-05T09:00:00-03:00')
        p.add_init_script("""(() => { let real; Object.defineProperty(window, '__mockDb', { get: () => real, set: d => { real = d;
          d.folha_funcionarios = ['c1', 'c2'].map((c, i) => ({ id: 'f' + (i + 1), cliente_id: c, nome: i ? 'ZULMIRA DE TESTE' : 'NOEMIA DE TESTE', funcao: 'Costureira', admissao: '2026-01-05', saida: null,
            tipo_valor: 'hora', valor: 10, horas_semana: 44, insalubridade: 0, observacao: null }));
          d.folha_recibos = ['c1', 'c2'].map((c, i) => ({ id: 'r' + (i + 1), cliente_id: c, funcionario_id: 'f' + (i + 1), nome: i ? 'ZULMIRA DE TESTE' : 'NOEMIA DE TESTE', tipo: 'mensal', competencia: '2026-10',
            periodo_de: '2026-10-01', periodo_ate: '2026-10-31', tipo_valor: 'hora', valor: 10, horas_semana: 44, insalubridade: 0, itens: [{ ev: 'hn', q: 100, v: 1000 }], arredondar: false, arredondamento: 0,
            total: 1000, pagamento: '2026-11-05', observacao: null })); } }); })();""")
        p.goto(base + 'dp-folha.html?cliente=c1&competencia=2026-10'); p.wait_for_selector('#btnImprimirMes:not([disabled])')
        nome1, nome2 = p.text_content('#empNome'), 'EMPRESA EXEMPLO'
        p.locator('#btnImprimirMes').evaluate('b => b.click()')
        # enquanto o gerador vem, a pessoa abre outra empresa
        p.fill('#busca', nome2); p.locator('#sugestoes button').first.click()
        p.wait_for_function('window.__pdfs && window.__pdfs.length === 1')
        ok(nome2 in p.text_content('#empNome'), 'a tela já está na outra empresa', p.text_content('#empNome'))
        pdf = p.evaluate('window.__pdfs[0]')
        ok(any(nome1 in t for t in pdf['textos']) and not any(nome2 in t for t in pdf['textos']) and any('NOEMIA' in t for t in pdf['textos']) and not erros,
           'e o recibo é o da empresa do clique', [nome1, pdf, erros])
        p.context.close()
        b.close()
    srv.shutdown()
    print('\n' + (f'{falhas} falha(s).' if falhas else 'Tudo certo.'))
    sys.exit(1 if falhas else 0)

if __name__ == '__main__': main()
