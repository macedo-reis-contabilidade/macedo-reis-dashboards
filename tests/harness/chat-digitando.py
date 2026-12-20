"""Teste do "digitando…" do chat da equipe (20/12/2026, assets/js/chat-equipe.js, estilo WhatsApp): quem está
escrevendo aparece na linha da conversa, no lugar da última mensagem ("digitando…" a dois; "Vitória está digitando…" no
grupo), e no topo da conversa aberta, no lugar do "online"; parou, volta o de antes; o sinal que vence sozinho (a aba de
quem escrevia fechou) sai sem presença nova. E o lado de quem escreve: o sinal na presença enquanto há texto, no máximo de
3 em 3 s, com o mesmo "desde" de sempre; parado por 4 s, enviada a mensagem ou fora da caixa, a presença sem ele.
A presença é a do banco falso (tests/harness/supabase.mock.js: window.__mockOnline com o que cada um leva e
window.__mockTracks com o que esta aba mandou); o resto do chat, o mesmo do tests/harness/chat-equipe.py (o SEMEAR dele).

    python tests/harness/chat-digitando.py

Termina com código 1 se alguma checagem falhar.
Pré-requisito: pip install playwright e python -m playwright install chromium
"""
import sys, pathlib, importlib.util
sys.dont_write_bytecode = True
try: sys.stdout.reconfigure(encoding='utf-8')
except Exception: pass
AQUI = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(AQUI))
from conferir import montar_site, servir

# o chat de mentira do teste do chat (as conversas com a Thalia, o grupo "Fiscal e DP" e o Escritório)
_spec = importlib.util.spec_from_file_location('chat_equipe_semear', AQUI / 'chat-equipe.py')
_ce = importlib.util.module_from_spec(_spec); _spec.loader.exec_module(_ce)
SEMEAR, TOUR, EU, TH, VI = _ce.SEMEAR, _ce.TOUR, _ce.EU, _ce.TH, _ce.VI

falhas = 0
def ok(cond, msg):
    global falhas
    print(('  ✓ ' if cond else '  ✗ ') + msg)
    if not cond: falhas += 1

def main():
    from playwright.sync_api import sync_playwright
    montar_site()
    srv, porta = servir(); base = f'http://127.0.0.1:{porta}/'
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        p = b.new_page(viewport={'width': 1400, 'height': 900})
        erros = []; p.on('pageerror', lambda e: erros.append(str(e)))
        p.add_init_script(TOUR); p.add_init_script(SEMEAR)
        linha = lambda nome: '.ch-linha:has(b:text-is("' + nome + '"))'
        baixo = lambda nome: p.inner_text(linha(nome) + ' .ch-linha-baixo small')
        # alguém escrevendo: { e-mail: conversa }, com o sinal valendo por `ms`
        def escrevendo(quem, ms=6000):
            p.evaluate("([q, ms, on]) => { const m = {}; for (const [e, c] of Object.entries(q)) m[e] = [{ desde: 'x', digitando: c, ate: Date.now() + ms }]; window.__mockOnline(on, m); }",
                       [quem, ms, [TH, VI]])
            p.wait_for_timeout(120)

        print('1) quem está escrevendo, na lista')
        p.goto(base + 'index.html'); p.wait_for_selector('.as-lancador', timeout=8000)
        p.click('.as-lancador'); p.wait_for_selector('.as-aba[data-aba="equipe"]', timeout=4000)
        p.click('.as-aba[data-aba="equipe"]'); p.wait_for_selector('.ch-linha', timeout=4000)
        p.evaluate("window.__mockOnline(['" + TH + "', '" + VI + "'])"); p.wait_for_timeout(100)
        antes_th, antes_g = baixo('Thalia'), baixo('Fiscal e DP')
        escrevendo({TH: 'c-th', VI: 'c-g1'})
        ok(baixo('Thalia') == 'digitando…' and p.query_selector(linha('Thalia') + ' small.ch-digitando') is not None,
           f'a dois: "digitando…" no lugar da última mensagem ({baixo("Thalia")!r})')
        ok(baixo('Fiscal e DP') == 'Vitória está digitando…', f'no grupo, quem ({baixo("Fiscal e DP")!r})')
        rot = p.get_attribute(linha('Thalia'), 'aria-label') or ''
        ok('digitando…' in rot, f'o leitor de tela ouve na linha ({rot[-60:]!r})')
        ok(not p.query_selector(linha('Escritório') + ' small.ch-digitando'), 'na conversa em que ninguém escreve, nada')
        p.evaluate("window.__mockOnline(['" + TH + "', '" + VI + "'])"); p.wait_for_timeout(120)
        ok(baixo('Thalia') == antes_th and baixo('Fiscal e DP') == antes_g, f'pararam: volta a última mensagem ({baixo("Thalia")!r})')

        print('2) o sinal que vence sozinho')
        escrevendo({TH: 'c-th'}, ms=800)
        ok(baixo('Thalia') == 'digitando…', 'o sinal curto aparece')
        p.wait_for_function("() => !document.querySelector('.ch-linha small.ch-digitando')", timeout=5000)
        ok(baixo('Thalia') == antes_th, 'sem presença nova, ele sai sozinho quando vence (a aba de quem escrevia fechou)')

        print('2b) o sinal renovado não desenha a lista de novo; o foco fica no lugar')
        escrevendo({TH: 'c-th'})
        p.evaluate("() => { document.querySelector('.ch-linha[data-conversa=\"c-th\"]').__marca = 1; }")
        escrevendo({TH: 'c-th'})   # o mesmo, com outro "ate" (o sinal de 3 em 3 s)
        ok(p.evaluate("() => document.querySelector('.ch-linha[data-conversa=\"c-th\"]').__marca === 1"),
           'o sinal renovado de quem já aparecia escrevendo não desenha a lista de novo')
        p.focus('.ch-linha[data-conversa="c-g1"]')
        escrevendo({TH: 'c-th', VI: 'c-g1'})   # muda o que a lista mostra: ela se desenha de novo
        foco = p.evaluate("() => document.activeElement && document.activeElement.getAttribute('data-conversa')")
        ok(foco == 'c-g1' and baixo('Fiscal e DP') == 'Vitória está digitando…',
           f'a lista desenhada de novo devolve o foco ao mesmo botão ({foco!r}, {baixo("Fiscal e DP")!r})')
        # a Adaini fica online (a lista muda) e, depois, escreve numa conversa que não é minha: nada muda aqui
        AD = 'adaini@macedoereis.com.br'
        def com_adaini(conv_ad):
            p.evaluate("""([th, vi, ad, c]) => { const ate = Date.now() + 6000, m = { [th]: [{ desde: 'x', digitando: 'c-th', ate }], [vi]: [{ desde: 'x', digitando: 'c-g1', ate }] };
              if (c) m[ad] = [{ desde: 'x', digitando: c, ate }]; window.__mockOnline([th, vi, ad], m); }""", [TH, VI, AD, conv_ad])
            p.wait_for_timeout(120)
        com_adaini(None)
        p.evaluate("() => { document.querySelector('.ch-linha[data-conversa=\"c-th\"]').__marca = 2; }")
        com_adaini('c-de-outros')
        ok(p.evaluate("() => document.querySelector('.ch-linha[data-conversa=\"c-th\"]').__marca === 2")
           and p.evaluate("() => document.querySelectorAll('.ch-linha small.ch-digitando').length") == 2,
           'quem escreve numa conversa que não é minha não muda nada aqui (a lista nem se desenha de novo)')
        p.evaluate("window.__mockOnline(['" + TH + "', '" + VI + "'])"); p.wait_for_timeout(120)

        print('3) no topo da conversa aberta')
        p.click(linha('Thalia')); p.wait_for_selector('.ch-v-conversa:not([hidden]) .ch-msg', timeout=4000)
        sub = lambda: p.inner_text('.ch-v-conversa .ch-cab-quem small')
        ok(sub() == 'online', f'antes: "online" ({sub()!r})')
        escrevendo({TH: 'c-th'})
        ok(sub() == 'digitando…' and 'ch-digitando' in (p.get_attribute('.ch-v-conversa .ch-cab-quem small', 'class') or ''), f'escrevendo: "digitando…" no lugar do "online" ({sub()!r})')
        p.evaluate("window.__mockOnline(['" + TH + "', '" + VI + "'])"); p.wait_for_timeout(120)
        ok(sub() == 'online' and 'ch-digitando' not in (p.get_attribute('.ch-v-conversa .ch-cab-quem small', 'class') or ''), f'parou: "online" de novo ({sub()!r})')

        print('4) quem escreve: o sinal na presença')
        tracks = lambda: p.evaluate('() => window.__mockTracks')
        n0 = len(tracks()); desde0 = tracks()[-1].get('desde') if tracks() else None
        p.click('.ch-entrada textarea'); p.keyboard.type('Oi, ', delay=30)
        p.wait_for_timeout(150)
        t = tracks()
        novos = t[n0:]
        ok(len(novos) == 1 and novos[0].get('digitando') == 'c-th' and novos[0].get('desde') == desde0,
           f'escrevendo: um sinal só, com a conversa e o mesmo "desde" ({novos})')
        agora = p.evaluate('() => Date.now()')
        ok(novos and 5000 <= novos[0].get('ate', 0) - agora <= 6500, f'o sinal vale uns 6 s ({novos[0].get("ate", 0) - agora if novos else None} ms)')
        p.keyboard.type('tudo bem', delay=30); p.wait_for_timeout(150)
        ok(len(tracks()) == n0 + 1, f'seguindo em menos de 3 s, nenhum sinal a mais ({len(tracks()) - n0})')
        p.wait_for_timeout(4300)
        ult = tracks()[-1]
        ok('digitando' not in ult and ult.get('desde') == desde0, f'parado por 4 s: a presença sem o sinal ({ult})')
        p.keyboard.type('?', delay=30); p.wait_for_timeout(150)
        ok(tracks()[-1].get('digitando') == 'c-th', 'voltou a escrever: o sinal de novo')
        p.keyboard.press('Enter')
        p.wait_for_function("() => window.__mockDb.chat_mensagens.some(m => m.texto === 'Oi, tudo bem?')", timeout=3000)
        p.wait_for_timeout(150)
        ok('digitando' not in tracks()[-1], f'enviou: o sinal sai na hora ({tracks()[-1]})')
        p.click('.ch-entrada textarea'); p.keyboard.type('mais uma', delay=20); p.wait_for_timeout(150)
        ok(tracks()[-1].get('digitando') == 'c-th', 'a próxima mensagem: o sinal de novo')
        p.click('.ch-v-conversa .ch-cab-quem'); p.wait_for_timeout(200)
        ok('digitando' not in tracks()[-1], f'saiu da caixa: o sinal sai ({tracks()[-1]})')
        p.fill('.ch-entrada textarea', '')
        p.click('.ch-entrada textarea'); p.keyboard.type('x', delay=20); p.keyboard.press('Backspace'); p.wait_for_timeout(200)
        ok('digitando' not in tracks()[-1], 'apagou tudo: o sinal sai')
        ok(not erros, f'sem erro de JavaScript ({erros[:3]})')
        b.close()
    srv.shutdown()
    print('\n' + ('Tudo certo.' if not falhas else f'{falhas} falha(s).'))
    sys.exit(1 if falhas else 0)

if __name__ == '__main__':
    main()
