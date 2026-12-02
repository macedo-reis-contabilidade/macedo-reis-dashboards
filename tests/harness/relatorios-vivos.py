"""
Os Relatórios Vivos › DRE Gerencial quando o banco falha (02/12/2026: o realizado de novembro passava dos 8 s que o
banco dá a cada consulta, e a tela ficava pra sempre em "Montando o mês…", sem dizer nada). Sem login e sem banco (o
mock do conferir.py; as linhas do DRE entram por uma armadilha em window.__mockDb, só neste teste). Entra como o Samuel.

    python tests/harness/relatorios-vivos.py

Confere:
  1. outubro abre com as linhas do DRE, e o nome de categoria com HTML sai como texto;
  2. novembro, com o realizado que estoura o tempo do banco, diz que não conseguiu, em português, com o "Tentar de novo";
  3. o PDF não leva outubro com o título de novembro;
  4. o erro com HTML sai como texto;
  5. "Tentar de novo", com o banco de volta, monta novembro;
e nenhum erro de JavaScript. Termina com código 1 se alguma checagem falhar.
"""
import sys, json, pathlib
sys.dont_write_bytecode = True
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from conferir import montar_site, servir

ESTRANHA = 'DESPESA <img src=x onerror="window.__xss=1"> (TESTE)'
DRE = []
for mes, prev, real in (('2026-10-01', 1000, 900), ('2026-11-01', 1200, 1100)):
    DRE.append({'mes': mes, 'grupo': 'receita', 'categoria': 'HONORÁRIOS MENSAIS (TESTE)', 'natureza': 'receita', 'ordem': 1, 'previsto': prev, 'realizado': real})
    DRE.append({'mes': mes, 'grupo': 'administrativo', 'categoria': ESTRANHA, 'natureza': 'despesa', 'ordem': 1, 'previsto': 200, 'realizado': 150})
SEMEAR = """
(() => {
  const DRE = %s;
  let db;
  Object.defineProperty(window, '__mockDb', { configurable: true, get() { return db; }, set(v) {
    db = v; v.vw_ca_dre_mensal = DRE; v.vw_ca_classificada = []; v.vw_ca_realizado = [];
  } });
})();
""" % json.dumps(DRE, ensure_ascii=False)

falhas = 0
def ok(cond, msg):
    global falhas
    print(('  ✓ ' if cond else '  ✗ ') + msg)
    if not cond: falhas += 1

def main():
    from playwright.sync_api import sync_playwright
    montar_site()
    srv, porta = servir(); base = f'http://127.0.0.1:{porta}/'
    erros, dialogos = [], []
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        p = b.new_page(viewport={'width': 1400, 'height': 900})
        p.on('pageerror', lambda e: erros.append(str(e)))
        p.on('dialog', lambda d: (dialogos.append(d.message), d.dismiss()))
        p.add_init_script("(() => { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).startsWith('mr_tour_') ? 'ok' : g.call(this, k); }; })()")
        p.add_init_script(SEMEAR)
        corpo = lambda: p.inner_text('#relCorpo')

        p.goto(base + 'relatorios-vivos.html#dre/2026-10-01')
        p.wait_for_function("() => /HONORÁRIOS/.test(document.querySelector('#relCorpo')?.innerText || '')", timeout=8000)
        t = corpo()
        ok('SERVIÇOS PRESTADOS' in t and '900,00' in t, '1. outubro abre com as linhas do DRE')
        ok(ESTRANHA in t and p.eval_on_selector_all('#relCorpo img', 'x => x.length') == 0, '1. o nome da categoria com HTML sai como texto')

        p.evaluate("() => { window.__mockErroTabela = { vw_ca_realizado: 'canceling statement due to statement timeout' }; location.hash = 'dre/2026-11-01'; }")
        p.wait_for_function("() => /Não consegui montar o mês/.test(document.querySelector('#relCorpo')?.innerText || '')", timeout=8000)
        t = corpo()
        ok('o banco demorou demais pra responder' in t and 'statement timeout' not in t, '2. o tempo do banco estourado, em português')
        ok('Montando o mês' not in t and p.is_visible('#dreTentar'), '2. sem o "Montando o mês…" e com o "Tentar de novo"')
        ok(p.inner_text('#relTitulo') == 'DRE Gerencial · Novembro de 2026', '2. o título é o de novembro')

        p.click('#btnPDF')
        p.wait_for_timeout(200)
        ok(dialogos == ['Abre um mes primeiro.'], f'3. o PDF não leva outubro com o título de novembro ({dialogos})')

        p.evaluate("() => { window.__mockErroTabela = { vw_ca_realizado: '<img src=x onerror=\"window.__xss=1\">' }; }")
        p.click('#dreTentar')
        p.wait_for_function("() => /<img src=x/.test(document.querySelector('#relCorpo')?.innerText || '')", timeout=8000)
        ok(p.eval_on_selector_all('#relCorpo img', 'x => x.length') == 0, '4. o erro com HTML sai como texto')

        p.evaluate("() => { window.__mockErroTabela = null; }")
        p.click('#dreTentar')
        p.wait_for_function("() => /HONORÁRIOS/.test(document.querySelector('#relCorpo')?.innerText || '')", timeout=8000)
        t = corpo()
        ok('1.100,00' in t and 'Não consegui' not in t, '5. "Tentar de novo", com o banco de volta, monta novembro')
        ok(p.evaluate('() => window.__xss') is None, '1 e 4. nenhum código do banco rodou')
        p.close(); b.close()
    srv.shutdown()
    for e in erros: print('  ✗ erro de JavaScript:', e)
    print(f'\n{falhas + len(erros)} falha(s).' if falhas or erros else '\nTudo certo.')
    sys.exit(1 if falhas or erros else 0)

if __name__ == '__main__':
    main()
