"""
A carteira primeiro, nas listas do cadastro inteiro (23/12/2026): a Base mestre (clientes/index.html) e a Análise por
cliente (fiscal-clientes.html). Sem login e sem banco (o mock do conferir.py; os clientes e a carteira entram por uma
armadilha em window.__mockDb, só neste teste; nomes inventados).

    python tests/harness/carteira-primeiro.py [--fotos]

Confere, nas duas telas:
  1. as empresas da carteira vêm primeiro, com o título e quantas são; as de fora ficam recolhidas, com quantas são e o
     "Mostrar" (a que saiu e a que nunca entrou; a com a saída marcada pra frente segue na carteira);
  2. o "Mostrar" pelo teclado abre os de fora embaixo, o foco fica no botão, e a escolha vale ao abrir de novo;
  3. a busca acha uma de fora com as palavras em qualquer ordem e sem acento, com os dois lados à vista e sem o botão;
  4. o nome é um link: o clique com o Ctrl abre a ficha noutra aba, e a lista fica onde estava; o clique na linha abre nela;
  5. a leitura da carteira que falha: a lista inteira, sem os títulos;
  6. a 390 px, o título e o botão inteiros, o nome e o fantasia um embaixo do outro, sem rolagem de lado;
e, só na Base mestre, 7. o filtro "sem pasta do Drive" mostra os dois lados; e nenhum erro de JavaScript.
Termina com código 1 se alguma checagem falhar.
"""
import sys, json, pathlib
sys.dont_write_bytecode = True
try: sys.stdout.reconfigure(encoding='utf-8')
except Exception: pass
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from conferir import montar_site, servir, FOTOS

def cli(id, nome, fantasia, doc, **o):
    return {**{'id': id, 'nome_principal': nome, 'nome_fantasia': fantasia, 'documento': doc, 'tipo_pessoa': 'PJ', 'status': 'ativo', 'regime_tributario': 'Simples Nacional',
      'cidade': 'Três Coroas', 'uf': 'RS', 'cnae_principal': None, 'cnaes_secundarios': None, 'drive_folder_id': 'p' + id, 'drive_folder_url': 'https://drive.google.com/drive/folders/' + 'A' * 20 + id,
      'natureza_juridica': None, 'credenciais': None}, **o}
CLI = [
  cli('z1', 'ALAMEDA PRODUTOS DE TESTE LTDA', None, '10000000000201'),
  cli('z2', 'BOSQUE <i>TESTE</i> LTDA', 'Bosque', '10000000000202'),
  cli('z3', 'CAMPINA SERVICOS DE TESTE LTDA', None, '10000000000203'),
  cli('z4', 'DUNA COMERCIO DE TESTE LTDA', None, '10000000000204', drive_folder_id=None, drive_folder_url=None),
  cli('z5', 'ENSEADA PADARIA E CONFEITARIA DE TESTE LTDA', 'Padaria Enseada', '10000000000205', drive_folder_id=None, drive_folder_url=None),
]
# z2 e z4 na carteira (a z4 com a saída marcada pra frente); a z3 saiu, a z1 nunca entrou e a z5 está sem a entrada
CART = [
  {'cliente_id': 'z2', 'entrada': '2024-01-01', 'saida': None}, {'cliente_id': 'z4', 'entrada': '2024-01-01', 'saida': '2099-12-31'},
  {'cliente_id': 'z3', 'entrada': '2024-01-01', 'saida': '2026-01-31'}, {'cliente_id': 'z5', 'entrada': None, 'saida': None},
]
SEMEAR = """
(() => {
  const CLI = %s, CART = %s;
  let db;
  Object.defineProperty(window, '__mockDb', { configurable: true, get() { return db; }, set(v) {
    db = v; v.clientes = CLI; v.carteira_info = CART; v.fiscal_analises = []; } });
  const g = Storage.prototype.getItem;
  Storage.prototype.getItem = function (k) { return String(k).startsWith('mr_tour_') ? 'ok' : g.call(this, k); };
})();
""" % (json.dumps(CLI, ensure_ascii=False), json.dumps(CART))
TELAS = [('Base mestre', 'clientes/index.html', '#searchInput', 'clientes/editar.html?id='), ('Análise por cliente', 'fiscal-clientes.html', '#searchInput', 'fiscal-analise.html?id=')]

falhas = 0
def ok(cond, msg):
    global falhas
    print(('  ✓ ' if cond else '  ✗ ') + msg)
    if not cond: falhas += 1

def main():
    from playwright.sync_api import sync_playwright
    montar_site()
    srv, porta = servir(); base = f'http://127.0.0.1:{porta}/'
    erros = []
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        for nome, tela, busca, ficha in TELAS:
            print(nome)
            ctx = b.new_context(viewport={'width': 1366, 'height': 800})
            ctx.add_init_script(SEMEAR)
            def nova(antes=None):
                p = ctx.new_page()
                p.on('pageerror', lambda e: erros.append(f'{tela}: {e}'))
                if antes: p.add_init_script(antes)
                p.goto(base + tela); p.wait_for_selector('tbody tr[data-id]', timeout=15000); p.wait_for_timeout(150)
                return p
            ids = lambda p: p.eval_on_selector_all('tbody tr[data-id]', 'rs => rs.map(r => r.dataset.id)')
            tit = lambda p: p.eval_on_selector_all('tbody tr.tab-secao', 'rs => rs.map(r => r.innerText.replace(/\\s+/g, " ").trim())')
            p = nova()
            t = tit(p)
            ok(ids(p) == ['z2', 'z4'] and t[0] == 'Na carteira hoje 2', f'1. as da carteira primeiro ({ids(p)}, {t})')
            ok(len(t) == 2 and t[1].startswith('Fora da carteira 3 cadastros') and 'Mostrar' in t[1] and 'A busca acha qualquer um deles.' in t[1], '1. as de fora recolhidas, com quantas são')
            ok(p.locator('tbody i').count() == 0 and 'BOSQUE <i>TESTE</i> LTDA' in p.inner_text('tbody'), '1. o nome do banco como texto')

            p.focus('[data-fora]'); p.keyboard.press('Enter'); p.wait_for_timeout(100)
            ok(ids(p) == ['z2', 'z4', 'z1', 'z3', 'z5'] and p.get_attribute('[data-fora]', 'aria-expanded') == 'true' and 'Recolher' in p.inner_text('[data-fora]'), f'2. o Enter no "Mostrar" abre os de fora ({ids(p)})')
            ok(p.evaluate('document.activeElement && document.activeElement.hasAttribute("data-fora")'), '2. o foco fica no botão')
            p.reload(); p.wait_for_selector('tbody tr[data-id]', timeout=15000); p.wait_for_timeout(150)
            ok(len(ids(p)) == 5, '2. ao abrir de novo, segue aberta')
            p.click('[data-fora]'); p.wait_for_timeout(100)
            ok(ids(p) == ['z2', 'z4'], '2. e o "Recolher" fecha')

            p.fill(busca, 'confeitária enseada'); p.wait_for_timeout(400)
            ok(ids(p) == ['z5'] and tit(p) == ['Fora da carteira 1'] and p.locator('[data-fora]').count() == 0, f'3. a busca acha a de fora, com as palavras noutra ordem ({ids(p)}, {tit(p)})')
            p.fill(busca, 'teste ltda'); p.wait_for_timeout(400)
            ok(ids(p) == ['z2', 'z4', 'z1', 'z3', 'z5'], '3. e, com vários, a carteira primeiro')
            p.fill(busca, ''); p.wait_for_timeout(400)

            with ctx.expect_page() as outra: p.click('tr[data-id="z4"] .table-name a', modifiers=['Control'])
            o = outra.value; o.wait_for_load_state('commit')
            ok(ficha + 'z4' in o.url and p.url.split('?')[0].endswith(tela), f'4. o Ctrl no nome abre a ficha noutra aba ({o.url})')
            o.close()
            with p.expect_navigation(timeout=15000): p.click('tr[data-id="z2"] td[data-label="Documento"]')
            ok(ficha + 'z2' in p.url, f'4. o clique na linha abre a ficha ({p.url})')
            p.close()

            p = nova("window.__mockErroTabela = { carteira_info: 'sem rede (teste)' };")
            ok(ids(p) == ['z1', 'z2', 'z3', 'z4', 'z5'] and tit(p) == [], f'5. sem a carteira lida, a lista inteira e sem os títulos ({ids(p)})')
            p.close()

            p = nova(); p.set_viewport_size({'width': 390, 'height': 780}); p.wait_for_timeout(200)
            m = p.evaluate("""() => { const b = document.querySelector('[data-fora]').getBoundingClientRect(); return { passa: document.documentElement.scrollWidth - innerWidth, esq: b.left, dir: innerWidth - b.right, alt: b.height }; }""")
            ok(m['passa'] <= 0 and m['esq'] >= 0 and m['dir'] >= 0 and m['alt'] >= 24, f'6. a 390 px, o botão inteiro e sem rolagem de lado ({m})')
            n = p.evaluate("""() => { const c = document.querySelector('tr[data-id="z2"] td[data-label="Nome"]'), a = c.querySelector('.table-name').getBoundingClientRect(), f = c.querySelector('.table-sub').getBoundingClientRect(); return { abaixo: f.top - a.bottom, dir: innerWidth - f.right }; }""")
            ok(n['abaixo'] >= 0 and n['dir'] >= 0, f'6. o fantasia embaixo do nome, dentro da tela ({n})')
            if '--fotos' in sys.argv:
                FOTOS.mkdir(parents=True, exist_ok=True); p.screenshot(path=str(FOTOS / ('carteira-primeiro-' + ('base' if 'clientes/' in tela else 'fiscal') + '-390.png')))
            p.close()

            if tela.startswith('clientes/'):
                p = nova(); p.click('#filterSemPasta'); p.wait_for_timeout(300)
                ok(ids(p) == ['z4', 'z5'] and p.locator('[data-fora]').count() == 0, f'7. o filtro mostra os dois lados ({ids(p)})')
                p.close()
            ctx.close()
        b.close()
    srv.shutdown()
    for e in erros: print('  ✗ erro de JavaScript:', e)
    total = falhas + len(erros)
    print('\n' + ('Tudo certo.' if not total else f'{total} falha(s).'))
    sys.exit(1 if total else 0)

if __name__ == '__main__':
    main()
