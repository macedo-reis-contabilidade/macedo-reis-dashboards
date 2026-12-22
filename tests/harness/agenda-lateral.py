"""
Teste do painel do dia da Agenda (agenda.html), à esquerda na tela larga — sem login e sem banco (mesmo mock do conferir.py).

    python tests/harness/agenda-lateral.py

21/12/2026 (o Samuel, da limpeza do topo: "quase nao vi diferença, esperava algo mais impactante"): na visão Dia, de 1240 px
pra cima, a abertura (o dia no anel, a saudação, a semana, as listas) e o "Seu dia" (as rotinas, a sequência, as notícias)
viram um painel só, preso à esquerda, e a lista fica com o resto da tela; a coluna da direita deixou de existir. Na Semana,
no Mês e abaixo de 1240 px, a abertura fica em cima, e o "Seu dia", depois da lista. Confere:
  1. de 1240 a 3440 px: o painel encostado na esquerda, logo abaixo da barra do alto e até o fim da janela, com o "Seu dia"
     dentro dele; sem o Radar, os Atalhos e o Resumo de antes;
  2. a lista (a barra, a linha de anotar e as seções) alinhada, centrada no que sobra e com no máximo 1400 px, e o balão do
     assistente do lado dela, nunca em cima;
  3. rolando até o fim, o painel fica no lugar;
  4. na Semana, sem o painel, e de volta no Dia, com ele;
  5. abaixo de 1240 px, a abertura em cima e o "Seu dia" depois da lista; a janela que muda de largura troca de um pro outro;
  6. enquanto lê, o painel e a barra já estão no lugar (a tela não pula quando as tarefas chegam);
  7. a janela baixa do notebook: o anel menor, e as listas do painel à vista;
  8. a busca é a lupa: abre no clique e na tecla /, fica aberta com texto, e volta a ser a lupa vazia e sem o foco;
  9. sem rolagem de lado e sem erro de JavaScript.
Termina com código 1 se alguma checagem falhar. Pré-requisito: pip install playwright e python -m playwright install chromium
"""
import sys, pathlib
sys.dont_write_bytecode = True
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from conferir import montar_site, servir

try: sys.stdout.reconfigure(encoding='utf-8')
except Exception: pass

falhas = 0
def ok(cond, msg):
    global falhas
    print(('  ✓ ' if cond else '  ✗ ') + msg)
    if not cond: falhas += 1

TOUR = "(() => { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).startsWith('mr_tour_') ? 'ok' : g.call(this, k); }; })()"
MEDIR = """() => { const c = s => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { esq: r.left, dir: r.right, topo: r.top, pe: r.bottom, larg: r.width, alt: r.height }; };
  const sd = document.getElementById('agSeuDia'), cab = document.getElementById('agCab');
  return { barra: c('.topbar'), painel: c('#agCab'), abre: c('.ag-abre'), tb: c('.ag-toolbar'), anotar: c('#agAnotarLinha'), lista: c('.ag-dia-col'), semana: c('.ag-semana'), disco: c('#agDisco'), foco: c('#agFoco'), bal: c('.as-lancador'), sd: c('#agSeuDia'),
           noPainel: document.querySelector('main.ag').classList.contains('ag-painel'), sdDentro: sd.parentElement === cab, sdAlt: sd.offsetHeight,
           antigos: document.querySelectorAll('.ag-lateral, #agRadarBox, #agAtalhosBox, .ag-atalho, #agResumo, .sd-anel, #sdAtras').length,
           vw: document.documentElement.clientWidth, vh: innerHeight, pagina: document.documentElement.scrollWidth }; }"""

def main():
    from playwright.sync_api import sync_playwright
    montar_site()
    srv, porta = servir(); base = f'http://127.0.0.1:{porta}/'
    erros = []
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        def abrir(w, h, antes=None):
            p = b.new_page(viewport={'width': w, 'height': h})
            p.on('pageerror', lambda e: erros.append(f'{w}: {e}'))
            p.add_init_script(TOUR)
            if antes: p.add_init_script(antes)
            p.goto(base + 'agenda.html')
            return p
        def pronta(p):
            p.wait_for_selector('.ag-dia-col', timeout=8000)
            p.wait_for_selector('#agSeuDia', timeout=8000)
            p.wait_for_selector('.as-lancador', timeout=8000)
            p.wait_for_timeout(400)
            return p.evaluate(MEDIR)

        for w, h in ((1240, 800), (1366, 640), (1440, 900), (1920, 1080), (2560, 1300), (3440, 1400)):
            print(f'[{w}x{h}]')
            p = abrir(w, h)
            m = pronta(p)
            P, L = m['painel'], m['lista']
            ok(m['noPainel'] and m['sdDentro'] and m['sdAlt'] > 0 and m['antigos'] == 0, '1. o painel, com o "Seu dia" dentro, sem nada dos de antes')
            ok(P['esq'] == 0 and 330 <= P['larg'] <= 360 and abs(P['topo'] - m['barra']['pe']) <= 1 and abs(P['pe'] - m['vh']) <= 1,
               f'1. encostado na esquerda, da barra do alto ao fim da janela ({P["esq"]:.0f} a {P["dir"]:.0f}, {P["topo"]:.0f} a {P["pe"]:.0f})')
            esq, dir_ = L['esq'] - P['dir'], m['vw'] - L['dir']
            ok(all(abs(x['esq'] - L['esq']) <= 1 and abs(x['dir'] - L['dir']) <= 1 for x in (m['tb'], m['anotar'])), '2. a barra, a linha de anotar e a lista alinhadas')
            ok(L['larg'] <= 1400 and esq >= 40 and abs((esq - 44) - (dir_ - 96)) <= 2, f'2. a lista centrada no que sobra ({L["larg"]:.0f} px, com {esq:.0f} de um lado e {dir_:.0f} do outro)')
            ok(m['bal']['esq'] >= L['dir'], f'2. o balão do assistente do lado da lista (ela termina em {L["dir"]:.0f}, ele começa em {m["bal"]["esq"]:.0f})')
            ok(m['tb']['topo'] - m['barra']['pe'] <= 40, f'2. e a lista começa no alto da tela ({m["tb"]["topo"] - m["barra"]["pe"]:.0f} px abaixo da barra)')
            ok(m['pagina'] <= m['vw'], '9. sem rolagem de lado')
            if w == 1366:
                ok(m['disco']['larg'] < 150 and m['foco']['pe'] <= m['vh'], f'7. na janela baixa, o anel menor ({m["disco"]["larg"]:.0f} px) e as listas à vista (até {m["foco"]["pe"]:.0f} de {m["vh"]})')
            p.evaluate("() => scrollTo(0, document.documentElement.scrollHeight)")
            p.wait_for_timeout(200)
            f = p.evaluate(MEDIR)
            ok(abs(f['painel']['topo'] - P['topo']) <= 1 and abs(f['painel']['pe'] - m['vh']) <= 1 and p.evaluate("() => scrollY > 0 || document.documentElement.scrollHeight <= innerHeight + 1"),
               f'3. rolando até o fim, o painel fica no lugar ({f["painel"]["topo"]:.0f} a {f["painel"]["pe"]:.0f})')
            p.close()

        print('[a Semana, o Mês e a volta]')
        p = abrir(1440, 900)
        pronta(p)
        for v, alvo in (('semana', '.ag-semana'), ('mes', '.ag-mes')):
            p.click(f'.ag-view-btn[data-view="{v}"]')
            p.wait_for_selector(alvo, timeout=6000)
            m = p.evaluate(MEDIR)
            ok(not m['noPainel'] and m['abre']['pe'] <= m['tb']['topo'] and m['sdAlt'] == 0 and m['painel']['larg'] > 1000, f'4. {v}: a abertura em cima, sem o painel e sem o "Seu dia"')
            ok(p.is_visible('#btnNovaAv'), f'4. {v}: com o botão Nova tarefa (a linha de anotar é da visão Dia)')
        p.click('.ag-view-btn[data-view="dia"]')
        m = pronta(p)
        ok(m['noPainel'] and m['sdDentro'] and p.is_hidden('#btnNovaAv'), '4. de volta no Dia, o painel de novo')

        print('[a janela que muda de largura]')
        p.set_viewport_size({'width': 1239, 'height': 900}); p.wait_for_timeout(250)
        m = p.evaluate(MEDIR)
        ok(not m['noPainel'] and not m['sdDentro'] and m['sdAlt'] > 0 and m['sd']['topo'] >= m['lista']['pe'] - 1, '5. a 1239 px, a abertura em cima e o "Seu dia" depois da lista')
        p.set_viewport_size({'width': 1300, 'height': 900}); p.wait_for_timeout(250)
        m = p.evaluate(MEDIR)
        ok(m['noPainel'] and m['sdDentro'], '5. a 1300 px, o painel')
        p.close()
        for w in (1000, 700, 390):
            p = abrir(w, 900)
            m = pronta(p)
            ok(not m['noPainel'] and m['abre']['pe'] <= m['tb']['topo'] and m['sd']['topo'] >= m['lista']['pe'] - 1 and m['pagina'] <= m['vw'], f'5. aberta a {w} px: a abertura em cima, o "Seu dia" depois da lista, sem rolar de lado')
            p.close()

        print('[a lupa]')
        p = abrir(1440, 900)
        pronta(p)
        larg = lambda: p.evaluate("() => document.querySelector('.ag-busca').getBoundingClientRect().width")
        l0 = larg()
        p.click('.ag-busca'); p.wait_for_timeout(350)
        l1 = larg()
        ok(l0 <= 40 and l1 >= 300 and p.evaluate("() => document.activeElement.id") == 'agBusca', f'8. a lupa abre no clique, com o cursor nela ({l0:.0f} → {l1:.0f} px)')
        p.keyboard.type('zzz inexistente'); p.wait_for_selector('#agBuscaNota', timeout=6000)
        p.evaluate("() => document.activeElement.blur()"); p.wait_for_timeout(350)
        ok(larg() >= 300, '8. com texto, segue aberta sem o foco')
        p.fill('#agBusca', ''); p.press('#agBusca', 'Escape'); p.evaluate("() => document.activeElement && document.activeElement.blur && document.activeElement.blur()")
        p.wait_for_selector('.ag-dia-col', timeout=6000); p.wait_for_timeout(350)
        ok(larg() <= 40, '8. vazia e sem o foco, volta a ser a lupa')
        p.keyboard.press('/'); p.wait_for_timeout(350)
        ok(larg() >= 300 and p.input_value('#agBusca') == '', '8. a tecla / abre')
        p.close()
        for w in (1240, 1366, 1000, 390):
            p = abrir(w, 800)
            pronta(p)
            alto = lambda: p.evaluate("() => [document.getElementById('agConteudo').getBoundingClientRect().top + scrollY, document.querySelector('.ag-toolbar').offsetHeight]")
            a0 = alto()
            p.click('.ag-busca'); p.wait_for_timeout(350)
            a1 = alto()
            ok(a0 == a1 and (w < 1240 or a0[1] <= 40), f'8. {w} px: a busca aberta não empurra a lista: o clique nela não cai noutro lugar ({a0} → {a1})')
            p.close()

        print('[enquanto lê]')
        for w in (1440, 1000):
            p = abrir(w, 900, 'window.__mockDelay = 1500;')
            p.wait_for_function("() => document.documentElement.style.visibility === 'visible' && document.querySelector('#agAnotarLinha:not([hidden])')", timeout=8000)
            a = p.evaluate(MEDIR)
            lendo = p.evaluate("() => ({ frase: document.getElementById('agFrase').textContent, dias: [...document.querySelectorAll('#agSemana .ag-wk')].map(e => e.querySelector('.ag-wk-c').textContent.trim()), mes: document.getElementById('fcMes').textContent, num: document.getElementById('agNum').textContent })")
            ok('Lendo as tarefas' in lendo['frase'] and len(lendo['dias']) >= 5 and not any(lendo['dias']) and lendo['mes'] == '–' and lendo['num'],
               f'6. {w} px: o dia e a semana já à vista, sem número nenhum ({lendo})')
            m = pronta(p)
            folga = 1 if w >= 1240 else 30   # na tela estreita, a frase do alto pode passar pra segunda linha
            pulou = {k: [(round(a[k][x]), round(m[k][x])) for x in ('esq', 'dir', 'topo')] for k in ('painel', 'disco', 'foco', 'tb', 'anotar') if any(abs(a[k][x] - m[k][x]) > folga for x in ('esq', 'dir', 'topo'))}
            ok(a['noPainel'] == (w >= 1240) and not pulou, f'6. {w} px: quando as tarefas chegam, nada pula de lugar' + (f' ({pulou})' if pulou else ''))
            p.close()
        b.close()
    srv.shutdown()
    ok(not erros, '9. nenhum erro de JavaScript' + (': ' + '; '.join(erros[:3]) if erros else ''))
    print('\nResultado:', 'TUDO OK' if not falhas else f'{falhas} FALHA(S)')
    sys.exit(1 if falhas else 0)

if __name__ == '__main__':
    main()
