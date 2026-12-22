"""O menu do nome, no alto de toda tela com login (22/12/2026, assets/js/menu-nome.js): a barra só com a marca, os
atalhos, a busca e o nome; o menu com o tema, a senha, os atalhos do teclado, a Ajuda, o tour da tela, o Instalar e o
Sair; o teclado, o celular e, sem o arquivo do menu, a barra como era.

Uso: python tests/harness/menu-nome.py
"""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
from conferir import montar_site, servir
from atalhos import semear, LISTA, esperar_atalhos

falhas = 0
def ok(cond, msg):
    global falhas
    print(('  ✓ ' if cond else '  ✗ ') + msg)
    if not cond: falhas += 1

TOUR = """try { localStorage.setItem('mr_tour_agenda_v2::financeiro@macedoereis.com.br', 'ok');
  localStorage.setItem('mr_tour_agenda_novidades_2012::financeiro@macedoereis.com.br', 'ok');
  localStorage.setItem('mr_tour_agenda_painel_2112::financeiro@macedoereis.com.br', 'ok'); } catch (e) {}"""
SEMEAR = semear(LISTA[:4])
CHIP = '.topbar .user-chip'
def item(m): return f'.tb-menu [data-m="{m}"]'
def visivel(p, s): return p.evaluate("s => { const e = document.querySelector(s); if (!e) return false; const r = e.getBoundingClientRect(); return r.width > 1 && r.height > 1 && getComputedStyle(e).visibility !== 'hidden'; }", s)
def aberto(p): return p.evaluate("() => { const m = document.getElementById('tbMenu'); return !!m && !m.hidden; }")
def foco(p): return p.evaluate("() => document.activeElement && (document.activeElement.dataset.m || document.activeElement.className || document.activeElement.id)")
def itens(p): return p.evaluate("() => [...document.querySelectorAll('.tb-menu [data-m]')].map(b => b.dataset.m)")
def sem_rolar(p): return p.evaluate('() => document.documentElement.scrollWidth <= innerWidth')

def main():
    from playwright.sync_api import sync_playwright
    montar_site(); srv, porta = servir(); base = f'http://127.0.0.1:{porta}/'
    erros = []
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        def tela(cx, pagina):
            p = cx.new_page(); p.on('pageerror', lambda e: erros.append(f'{pagina}: {e}')); p.add_init_script(TOUR); p.add_init_script(SEMEAR)
            p.goto(base + pagina); p.wait_for_selector(CHIP + '[aria-haspopup="menu"]', timeout=8000); p.wait_for_selector('.tb-busca', timeout=8000)
            return p
        cx = b.new_context(viewport={'width': 1400, 'height': 900})

        print('1. A barra')
        p = tela(cx, 'setores.html')
        ok(visivel(p, '.tb-busca') and visivel(p, CHIP) and not visivel(p, '.tema-btn') and not visivel(p, '#btnLogout'),
           'a busca e o nome; o tema e o Sair saíram da barra')
        alt = p.evaluate("() => document.querySelector('.topbar').getBoundingClientRect().height")
        ok(alt <= 68, f'mais baixa ({alt:.0f} px; era 82)')
        ok(p.get_attribute(CHIP, 'role') == 'button' and p.get_attribute(CHIP, 'aria-expanded') == 'false' and visivel(p, CHIP + ' .uc-seta'), 'o nome é um botão, com a setinha')
        ok(not aberto(p), 'o menu começa fechado')

        print('2. Abrir e fechar')
        p.click(CHIP)
        ok(aberto(p) and p.get_attribute(CHIP, 'aria-expanded') == 'true', 'o clique no nome abre')
        ok(p.inner_text('.tb-menu-quem b') == 'Samuel' and p.inner_text('.tb-menu-quem span') == 'financeiro@macedoereis.com.br', 'em cima, quem entrou e a conta')
        ok(itens(p) == ['tema-claro', 'tema-escuro', 'senha', 'teclado', 'ajuda', 'sair'], f'os itens, sem o tour (esta tela não tem) e sem o Instalar ({itens(p)})')
        ok(foco(p) == 'tema-escuro', 'o foco vai pro tema de agora')
        p.keyboard.press('Escape')
        ok(not aberto(p) and 'user-chip' in foco(p), 'o Esc fecha, com o foco de volta no nome')
        p.click(CHIP); p.click(CHIP)
        ok(not aberto(p), 'o segundo clique no nome fecha')
        p.click(CHIP); p.mouse.click(800, 190)
        ok(not aberto(p), 'o clique fora fecha')
        p.click(CHIP); p.keyboard.press('Control+k'); p.wait_for_timeout(200)
        ok(not aberto(p) and p.evaluate("() => document.activeElement.id") == 'buBusca', 'o Ctrl K abre a busca e fecha o menu')
        p.keyboard.press('Escape'); p.wait_for_timeout(100)

        print('3. O tema')
        p.click(CHIP); p.click(item('tema-claro')); p.wait_for_timeout(150)
        ok(p.evaluate("() => document.documentElement.getAttribute('data-theme')") == 'light' and p.get_attribute(item('tema-claro'), 'aria-checked') == 'true'
           and p.get_attribute(item('tema-escuro'), 'aria-checked') == 'false' and aberto(p), 'o Claro troca na hora, com o menu aberto')
        p.click(item('tema-claro')); p.wait_for_timeout(100)
        ok(p.evaluate("() => document.documentElement.getAttribute('data-theme')") == 'light', 'o Claro de novo não troca')
        p.reload(); p.wait_for_selector(CHIP + '[aria-haspopup="menu"]'); p.click(CHIP)
        ok(p.get_attribute(item('tema-claro'), 'aria-checked') == 'true' and foco(p) == 'tema-claro', 'fica guardado')
        p.click(item('tema-escuro')); p.wait_for_timeout(100)
        ok(p.evaluate("() => document.documentElement.getAttribute('data-theme')") is None, 'e o Escuro volta')
        p.keyboard.press('Escape')

        print('4. Pelo teclado')
        p.focus(CHIP); p.keyboard.press('Enter')
        ok(aberto(p), 'o Enter abre')
        p.keyboard.press('ArrowLeft'); a = foco(p); p.keyboard.press('ArrowRight'); c = foco(p)
        ok((a, c) == ('tema-claro', 'tema-escuro'), 'as setas pros lados andam entre os temas')
        p.keyboard.press('ArrowDown'); a = foco(p); p.keyboard.press('End'); c = foco(p); p.keyboard.press('ArrowDown'); d = foco(p); p.keyboard.press('ArrowUp'); e = foco(p); p.keyboard.press('Home'); f = foco(p)
        ok((a, c, d, e, f) == ('senha', 'sair', 'tema-claro', 'sair', 'tema-claro'), f'as setas, o Home e o End, com a volta ({(a, c, d, e, f)})')
        p.keyboard.press('Tab')
        ok(not aberto(p) and 'user-chip' not in (foco(p) or ''), 'o Tab fecha e segue pra tela')
        p.focus(CHIP); p.keyboard.press(' ')
        ok(aberto(p), 'o espaço também abre')
        p.keyboard.press('?'); p.wait_for_timeout(200)
        ok(not aberto(p) and p.locator('.tk-ov').count() == 1 and p.is_visible('.tk-ov'), 'a tecla ? fecha o menu e mostra os atalhos do teclado')
        p.keyboard.press('Escape'); p.wait_for_timeout(100)

        print('5. O que cada item faz')
        p.click(CHIP); p.click(item('teclado')); p.wait_for_timeout(200)
        ok(not aberto(p) and p.is_visible('.tk-ov'), 'os atalhos do teclado abrem a janela deles')
        p.keyboard.press('Escape'); p.wait_for_timeout(100)
        ok('user-chip' in foco(p), 'e, fechada, o foco volta pro nome')
        p.click(CHIP); p.click(item('senha')); p.wait_for_url('**/login.html?trocar=1*', timeout=8000)
        ok('redirect=%2Fsetores.html' in p.url, f'a senha vai pra tela de trocar, com a volta pra cá ({p.url})')
        p.close()
        p = tela(cx, 'clientes/index.html')
        p.click(CHIP); p.click(item('ajuda')); p.wait_for_url('**/ajuda.html', timeout=8000)
        ok('/clientes/' not in p.url, 'a Ajuda, também de dentro de uma pasta')
        p.close()
        p = tela(cx, 'setores.html')
        p.evaluate("() => document.getElementById('btnLogout').addEventListener('click', () => { window.__saiu = (window.__saiu || 0) + 1; })")
        p.click(CHIP); p.click(item('sair')); p.wait_for_timeout(100)
        ok(p.evaluate('() => window.__saiu') == 1 and not aberto(p), 'o Sair é o botão Sair da página, que encerra só neste navegador')
        p.close()
        cx.close(); cx = b.new_context(viewport={'width': 1400, 'height': 900})

        print('6. O tour e o canto da tela')
        p = tela(cx, 'agenda.html'); p.wait_for_selector('.as-lancador', timeout=8000); p.wait_for_timeout(1800)
        ok(not visivel(p, '.mrt-help'), 'na tela com tour, a "?" do canto saiu')
        baixo = p.evaluate("() => Math.round(innerHeight - document.querySelector('.as-lancador').getBoundingClientRect().bottom)")
        ok(baixo < 40, f'e o balão do assistente fica no lugar de sempre ({baixo} px do pé da tela)')
        p.click(CHIP)
        ok('tour' in itens(p), f'o menu tem o Rever o tour desta tela ({itens(p)})')
        dia = p.inner_text('#agNum')
        p.focus(item('ajuda')); p.keyboard.press('ArrowRight'); p.keyboard.press('s'); p.wait_for_timeout(150)
        ok(aberto(p) and p.inner_text('#agNum') == dia and p.get_attribute('[data-view="dia"]', 'aria-pressed') != 'false', 'com o menu aberto, as teclas da Agenda esperam')
        p.click(item('tour')); p.wait_for_selector('.mrt-box h4', timeout=5000)
        ok(not aberto(p), 'e começa o tour, com o menu fechado')
        p.keyboard.press('Escape'); p.close()

        print('7. O Instalar como aplicativo')
        p = tela(cx, 'setores.html')
        p.evaluate("() => { window.__pediu = 0; window.__mrInstalar = { prompt() { window.__pediu++; return Promise.resolve(); }, userChoice: Promise.resolve({ outcome: 'dismissed' }) }; }")
        p.click(CHIP)
        ok('aplicativo' in itens(p), 'aparece quando o navegador oferece')
        p.click(item('aplicativo')); p.wait_for_timeout(200)
        ok(p.evaluate('() => window.__pediu') == 1, 'e abre a janela do navegador')
        p.close()

        print('8. Sem o arquivo do menu')
        p = cx.new_page(); p.on('pageerror', lambda e: erros.append(f'sem o menu: {e}')); p.add_init_script(TOUR)
        p.route('**/menu-nome.js*', lambda r: r.abort())
        p.goto(base + 'agenda.html'); p.wait_for_selector(CHIP + '[role="link"]', timeout=8000); p.wait_for_selector('.tema-btn', timeout=8000); p.wait_for_timeout(1700)
        ok(visivel(p, '.tema-btn') and visivel(p, '#btnLogout') and visivel(p, '.mrt-help'), 'a barra fica como era: o tema, o Sair e a "?" do tour')
        ok(p.get_attribute(CHIP, 'title') == 'Trocar minha senha', 'e o nome abre a troca da senha')
        p.close(); cx.close()

        print('9. As larguras')
        for w in (1920, 1366, 1100, 901, 900, 768, 641, 640, 480, 390, 360):
            cx = b.new_context(viewport={'width': w, 'height': 760}); p = tela(cx, 'setores.html'); esperar_atalhos(p)
            m = p.evaluate("""() => { const r = s => { const e = document.querySelector(s); const b = e.getBoundingClientRect(); return b.width ? [b.left, b.right] : null; };
              return [r('.topbar-brand'), r('.tb-atalhos'), r('.tb-busca'), r('.topbar .user-chip')].filter(Boolean); }""")
            junto = all(m[i][1] <= m[i + 1][0] for i in range(len(m) - 1)) and m[-1][1] <= w
            p.click(CHIP); cabe = p.evaluate("() => { const r = document.querySelector('.tb-menu').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight; }")
            ok(junto and cabe and sem_rolar(p), f'{w} px: nada por cima de nada na barra, o menu cabe e a tela não rola de lado')
            p.close(); cx.close()
        b.close()
    srv.shutdown()
    ok(not erros, f'nenhum erro de JS ({erros[:3]})')
    print(f'\n{falhas} falha(s)' if falhas else '\nTudo certo.')
    return 1 if falhas else 0

if __name__ == '__main__': sys.exit(main())
