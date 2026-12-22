"""
O erro que ninguém conta (assets/js/erros-tela.js, 22/12/2026): o que quebra numa tela vai pro banco (a função
registrar_erro_de_tela), sem quem estava usando. Sem login e sem banco (o mock do conferir.py; a função, por window.__mockRpc).

    python tests/harness/erros-tela.py

Confere, na Agenda:
  1. o erro no começo da tela, antes de o login ser conferido, é guardado e vai quando a pessoa entra;
  2. o erro num clique e a promessa que ninguém tratou vão, com a tela, a mensagem, o lugar e o navegador;
  3. o mesmo erro de novo não vai outra vez, e no máximo 5 diferentes por tela aberta;
  4. o barulho não vai (a internet, a extensão, a imagem que falta, o arquivo de fora); o arquivo do sistema que não carrega, sim;
  5. a mensagem vai sem o e-mail, o id e o número grande;
  6. o banco que recusa ou não responde não gera outro erro nem atrapalha a tela.
Termina com código 1 se alguma checagem falhar. Pré-requisito: pip install playwright e python -m playwright install chromium
"""
import sys, pathlib
sys.dont_write_bytecode = True
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import conferir
from conferir import montar_site, servir

falhas = 0
def ok(cond, msg):
    global falhas
    print(('  ✓ ' if cond else '  ✗ ') + msg)
    if not cond: falhas += 1

INICIO = """window.__idas = [];
window.__mockRpc = (nome, args) => { if (nome !== 'registrar_erro_de_tela') return { data: [], error: null };
  window.__idas.push(args); if (window.__recusa) throw new Error('o banco recusou'); return { data: null, error: null }; };"""
QUEBRA = "(async ls => { for (const l of ls) { setTimeout(new Function(l), 0); await new Promise(r => setTimeout(r, 30)); } })"

def main():
    from playwright.sync_api import sync_playwright
    montar_site()
    # a Agenda com um erro no começo, como um arquivo que quebra ao carregar
    ag = conferir.SITE / 'agenda.html'
    s = ag.read_text(encoding='utf-8')
    marca = '<script type="module" src="assets/js/auth-guard.js"></script>'
    assert s.count(marca) == 1
    (conferir.SITE / 'agenda-quebrada.html').write_text(s.replace(marca, marca + '<script type="module">window.__cedo = 1; naoExisteNoComeco();</script>'), encoding='utf-8')
    srv, porta = servir(); base = f'http://127.0.0.1:{porta}/'
    outros = []
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        def abrir(pagina):
            p = b.new_context(viewport={'width': 1366, 'height': 768}).new_page()
            p.on('pageerror', lambda e: outros.append(str(e)))
            p.add_init_script(INICIO)
            p.goto(base + pagina); p.wait_for_function("() => document.documentElement.style.visibility === 'visible'", timeout=15000); p.wait_for_timeout(500)
            return p
        idas = lambda p: p.evaluate('window.__idas')

        p = abrir('agenda-quebrada.html')
        i = idas(p)
        ok(len(i) == 1 and i[0]['p_mensagem'] == 'ReferenceError: naoExisteNoComeco is not defined' and i[0]['p_tela'] == 'agenda-quebrada.html' and i[0]['p_onde'].startswith('agenda-quebrada.html:'),
           f'1. o erro do começo da tela vai depois do login ({i})')
        p.context.close()

        p = abrir('agenda.html')
        ok(idas(p) == [], f'a tela sem erro não manda nada ({idas(p)})')
        p.add_script_tag(content="window.quebra = () => { document.getElementById('nao-existe').value = 1; };")
        p.evaluate(QUEBRA, ['quebra()', 'quebra()', "Promise.reject({ code: '42703', message: 'column tarefas.x does not exist' })"])
        p.wait_for_timeout(200); i = idas(p)
        ok(len(i) == 2 and i[0]['p_mensagem'].startswith('TypeError: Cannot set properties of null') and i[0]['p_tela'] == 'agenda.html' and i[0]['p_navegador'].startswith('Chrome '), f'2. o erro do clique, uma vez só ({i[:1]})')
        ok(i[1]['p_mensagem'] == 'column tarefas.x does not exist', f'2. e a promessa que ninguém tratou ({i[1:]})')
        p.evaluate(QUEBRA, ["Promise.reject(new TypeError('Failed to fetch'))", "Promise.reject(new DOMException('The operation was aborted.', 'AbortError'))",
                            "const e = new TypeError('x is not a function'); e.stack = 'TypeError\\n at chrome-extension://abc/x.js:1:1'; Promise.reject(e)"])
        p.evaluate("""() => { const i = new Image(); i.src = 'assets/nao-existe.png'; document.body.appendChild(i);
          const f = document.createElement('script'); f.src = 'https://de-fora.invalid/x.js'; document.head.appendChild(f); }""")
        p.wait_for_timeout(400)
        ok(len(idas(p)) == 2, f'4. a internet, a leitura desistida, a extensão, a imagem e o arquivo de fora não vão ({idas(p)[2:]})')
        p.evaluate("() => { const f = document.createElement('script'); f.src = 'assets/js/nao-existe.js?v=2'; document.head.appendChild(f); }")
        p.wait_for_timeout(300); i = idas(p)
        ok(len(i) == 3 and i[2]['p_mensagem'] == 'não carregou o arquivo assets/js/nao-existe.js', f'4. o arquivo do sistema que não carrega, sim ({i[2:]})')
        p.evaluate(QUEBRA, ["throw new Error('a tarefa 1b2c3d4e-0000-1111-2222-333344445555 de fulana@empresa.com.br')"])
        p.wait_for_timeout(100); i = idas(p)
        ok(i[-1]['p_mensagem'] == 'a tarefa <id> de <e-mail>', f'5. sem o id e o e-mail ({i[-1]})')
        p.evaluate(QUEBRA, [f"throw new Error('mais um, o {n}')" for n in ('primeiro', 'segundo', 'terceiro', 'quarto')])
        p.wait_for_timeout(200)
        ok(len(idas(p)) == 5, f'3. no máximo 5 por tela aberta ({len(idas(p))})')
        p.context.close()

        antes = len(outros); p = abrir('agenda.html')
        p.evaluate("window.__recusa = true"); p.evaluate(QUEBRA, ["throw new Error('com o banco fora')"]); p.wait_for_timeout(300)
        ok(len(idas(p)) == 1 and outros[antes:] == ['com o banco fora'], f'6. o banco que recusa não gera outro erro ({outros[antes:]})')
        p.keyboard.press('Control+k'); p.wait_for_timeout(300)
        ok(p.locator('.bu-ov').is_visible(), '6. e a tela segue respondendo')
        b.close()
    srv.shutdown()
    print('\n' + ('TUDO OK' if not falhas else f'{falhas} FALHA(S)'))
    sys.exit(1 if falhas else 0)

if __name__ == '__main__':
    main()
