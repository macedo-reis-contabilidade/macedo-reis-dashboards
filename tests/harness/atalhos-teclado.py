"""Os atalhos do teclado (assets/js/atalhos-teclado.js, 20/12/2026, o que ficou pra depois do "mais alegria", item 5): a
tecla ? abre a lista dos atalhos, com os de qualquer tela e os da tela aberta (o que ela declara no aria-keyshortcuts, com
o data-atalho dizendo o que faz). Sem login e sem banco: o mock do conferir.py, com o relógio parado numa terça-feira
(22/12/2026).

    python tests/harness/atalhos-teclado.py

Confere:
  1. no Painel central: o ? abre "Atalhos do teclado" só com os de qualquer tela (o Ctrl K, o Esc e o ?), o foco no
     fechar; o Esc fecha e o foco volta pra onde estava;
  2. na Agenda: os de qualquer tela e os desta tela (o N, o H, as setas, o D, o S, o M e a /), cada um com o que faz;
  3. dentro de um campo, o ? é só o caractere (vai pro campo); com uma janela aberta (a Nova tarefa), nada;
  4. a busca geral: "teclas" acha a ação "Atalhos do teclado", que abre a lista; clicar fora fecha;
  5. no celular: a lista cabe, sem rolar de lado;
e nenhum erro de JavaScript. Termina com código 1 se alguma checagem falhar.
Pré-requisito: pip install playwright e python -m playwright install chromium
"""
import sys, pathlib
sys.dont_write_bytecode = True
try: sys.stdout.reconfigure(encoding='utf-8')
except Exception: pass
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from conferir import montar_site, servir

TERCA = '2026-12-22T10:00:00'
TOUR = "(() => { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).startsWith('mr_tour_') ? 'ok' : g.call(this, k); }; })()"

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
        p = b.new_page(viewport={'width': 1440, 'height': 900})
        p.clock.set_fixed_time(TERCA)
        p.add_init_script(TOUR)
        p.on('pageerror', lambda e: erros.append(str(e)))
        aberta = lambda pg=None: (pg or p).evaluate("() => { const o = document.querySelector('.tk-ov'); return !!o && !o.hidden; }")
        grupos = lambda pg=None: (pg or p).evaluate("""() => [...document.querySelectorAll('.tk-corpo .tk-gt')].map(h => [h.textContent,
          [...h.nextElementSibling.querySelectorAll('.tk-item')].map(i => [[...i.querySelectorAll('kbd')].map(k => k.textContent).join('+'), i.querySelector('dd').textContent])])""")

        print('1. No Painel central')
        p.goto(base + 'index.html'); p.wait_for_selector('.tb-busca', timeout=10000); p.wait_for_timeout(300)
        p.focus('.tb-busca')
        p.keyboard.type('?')
        p.wait_for_selector('.tk-ov:not([hidden])', timeout=3000)
        g = grupos()
        ok(p.inner_text('#tkTitulo') == 'Atalhos do teclado' and len(g) == 1 and g[0][0] == 'Em qualquer tela'
           and [x[0] for x in g[0][1]] == ['Ctrl+K', 'Esc', '?'], f'1. o ? abre a lista: só os de qualquer tela ({g})')
        ok(p.evaluate("() => document.activeElement && document.activeElement.classList.contains('tk-fechar')")
           and p.get_attribute('.tk-caixa', 'role') == 'dialog' and p.get_attribute('.tk-caixa', 'aria-modal') == 'true', '1. uma janela, com o foco no fechar')
        p.keyboard.press('Tab')
        ok(p.evaluate("() => document.activeElement.classList.contains('tk-fechar')"), '1. o Tab não sai da janela')
        p.keyboard.press('Escape')
        ok(not aberta() and p.evaluate("() => document.activeElement && document.activeElement.classList.contains('tb-busca')"), '1. o Esc fecha, e o foco volta pra onde estava')

        print('2. Na Agenda')
        p.goto(base + 'agenda.html'); p.wait_for_selector('#agAnotarLinha', timeout=10000); p.wait_for_timeout(400)
        p.evaluate("() => document.activeElement && document.activeElement.blur && document.activeElement.blur()")
        p.keyboard.type('?')
        p.wait_for_selector('.tk-ov:not([hidden])', timeout=3000)
        g = grupos()
        tela = dict(g[1][1]) if len(g) > 1 else {}
        ok(len(g) == 2 and g[1][0] == 'Nesta tela' and list(tela) == ['H', '←', '→', 'D', 'S', 'M', 'L', '/', 'N'],
           f'2. os desta tela, na ordem da página ({list(tela)})')
        ok(tela.get('H') == 'Voltar pra hoje' and tela.get('←') == 'O dia, a semana ou o mês anterior' and tela.get('S') == 'A visão Semana' and 'Lista' in tela.get('L', '')
           and tela.get('N', '').startswith('Anotar uma tarefa') and tela.get('/', '').startswith('Buscar uma tarefa'), f'2. cada um com o que faz ({tela})')
        ok('Ctrl+K' not in tela, '2. o Ctrl K fica só nos de qualquer tela (não repete em "Nesta tela")')
        p.mouse.click(5, 5)
        ok(not aberta(), '2. clicar fora fecha')

        print('3. Num campo e com uma janela aberta')
        p.click('#agBusca'); p.keyboard.type('?')
        ok(not aberta() and p.input_value('#agBusca') == '?', f'3. no campo, o ? é só o caractere ({p.input_value("#agBusca")!r})')
        p.fill('#agBusca', ''); p.press('#agBusca', 'Escape'); p.evaluate("() => document.activeElement && document.activeElement.blur && document.activeElement.blur()")
        p.wait_for_timeout(300)
        p.click('#agAnotarDet'); p.wait_for_selector('#ntOverlay.is-open', timeout=3000)
        p.evaluate("() => document.activeElement && document.activeElement.blur && document.activeElement.blur()")
        p.keyboard.type('?')
        ok(not aberta(), '3. com a Nova tarefa aberta, o ? não abre a lista')
        p.keyboard.press('Escape'); p.wait_for_timeout(200)

        print('4. Pela busca geral')
        p.keyboard.press('Control+k'); p.wait_for_selector('.bu-ov:not([hidden])', timeout=3000)
        p.keyboard.type('teclas'); p.wait_for_timeout(300)
        nomes = p.eval_on_selector_all('.bu-op .bu-n', 'ns => ns.map(n => n.textContent)')
        ok('Atalhos do teclado' in nomes, f'4. "teclas" acha a ação ({nomes})')
        p.click('.bu-op:has(.bu-n:text-is("Atalhos do teclado"))')
        p.wait_for_selector('.tk-ov:not([hidden])', timeout=3000)
        ok(aberta() and p.is_hidden('.bu-ov') and len(grupos()) == 2, '4. a ação abre a lista (a busca fecha), com os desta tela')
        p.keyboard.press('Escape')
        ok(not aberta(), '4. o Esc fecha')

        print('5. No celular')
        m = b.new_page(viewport={'width': 390, 'height': 760})
        m.clock.set_fixed_time(TERCA); m.add_init_script(TOUR); m.on('pageerror', lambda e: erros.append(str(e)))
        m.goto(base + 'agenda.html'); m.wait_for_selector('#agAnotarLinha', timeout=10000); m.wait_for_timeout(300)
        m.evaluate("() => window.dispatchEvent(new CustomEvent('mr:atalhos-teclado'))")
        m.wait_for_selector('.tk-ov:not([hidden])', timeout=3000)
        larg = m.evaluate("() => { const c = document.querySelector('.tk-caixa').getBoundingClientRect(); return [Math.round(c.left), Math.round(c.right), innerWidth, document.documentElement.scrollWidth]; }")
        ok(larg[0] >= 16 and larg[1] <= larg[2] - 16 and larg[3] <= larg[2], f'5. a lista cabe, com a margem, sem rolar de lado ({larg})')
        m.close()

        ok(not erros, f'sem erro de JavaScript ({erros[:3]})')
        b.close()
    srv.shutdown()
    print('\n' + ('Tudo certo.' if not falhas else f'{falhas} falha(s).'))
    sys.exit(1 if falhas else 0)

if __name__ == '__main__':
    main()
