"""
A tela que abre inteira, sem piscar (23/12/2026, assets/js/abrir.js e o auth-guard.js). Sem login e sem banco (o mock do
conferir.py). O servidor daqui segura um arquivo por um tempo quando o teste pede, e anota a ordem dos pedidos.

    python tests/harness/abrir.py

Confere:
  1. em oito telas (o Painel, a Agenda, um painel de setor, as de Clientes, os Boletos, a Conferência SEDIF/DeSTDA…): no
     primeiro quadro ela já está escondida; aparece uma vez só, montada (o menu do nome, o nome no lugar do "Carregando…"), e
     nada é desenhado antes disso; nenhum erro de JavaScript;
  2. o tema claro já no primeiro quadro, e o escuro sem a marca do claro;
  3. o auth-guard que não vem: passado o tempo, a tela aparece como estiver; o que vem tarde não a esconde de novo;
  4. os arquivos que toda tela pede são pedidos de uma vez, sem esperar o auth-guard chegar;
  5. o voltar do navegador mostra a tela de antes;
  6. sem login, vai pro entrar sem mostrar nada da tela, e a de entrar já nasce no tema claro de quem o usa.
Termina com código 1 se alguma checagem falhar.
Pré-requisito: pip install playwright e python -m playwright install chromium
"""
import sys, pathlib, threading, functools, time
sys.dont_write_bytecode = True
try: sys.stdout.reconfigure(encoding='utf-8')
except Exception: pass
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import conferir
from conferir import montar_site

falhas = 0
def ok(cond, nome, extra=None):
    global falhas
    if not cond: falhas += 1
    print(('  ✓ ' if cond else '  ✗ ') + nome + ('' if cond or extra is None else ' → ' + str(extra)))

SEGURAR, PEDIDOS = {}, []   # o fim do caminho → segundos; e (hora, caminho) de cada pedido
class Servidor(conferir._Quieto):
    def do_GET(self):
        cam = self.path.split('?')[0]
        PEDIDOS.append((time.monotonic(), cam))
        for fim, seg in list(SEGURAR.items()):
            if cam.endswith(fim): time.sleep(seg)
        try: super().do_GET()
        except (BrokenPipeError, ConnectionResetError): pass   # a página foi embora no meio

# a cada quadro: se está à vista, o tema e o nome no alto; e o primeiro desenho que o navegador anota
OLHAR = """
(() => {
  window.__quadros = []; let antes = '';
  const roda = () => {
    const e = document.documentElement;
    if (e && document.body) {
      const nome = document.getElementById('userName'), v = [getComputedStyle(e).visibility, e.getAttribute('data-theme') || 'escuro', nome ? nome.textContent : '', !!document.querySelector('.tb-com-menu')];
      if (JSON.stringify(v) !== antes) { antes = JSON.stringify(v); window.__quadros.push([Math.round(performance.now()), ...v]); }
    }
    requestAnimationFrame(roda);
  };
  requestAnimationFrame(roda);
  window.__desenho = null;
  new PerformanceObserver(l => l.getEntries().forEach(e => { if (e.name === 'first-contentful-paint') window.__desenho = Math.round(e.startTime); })).observe({ type: 'paint', buffered: true });
  const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).startsWith('mr_tour_') ? '1' : g.call(this, k); };
})();
"""
TELAS = ['index.html', 'agenda.html', 'dp.html', 'clientes/index.html', 'clientes/editar.html?id=c1', 'financeiro-boletos.html', 'fiscal-destda.html', 'contabil-dre.html']

def main():
    from playwright.sync_api import sync_playwright
    montar_site()
    import socketserver
    srv = conferir._Servidor(('127.0.0.1', 0), functools.partial(Servidor, directory=str(conferir.SITE)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    base = f'http://127.0.0.1:{srv.server_address[1]}/'
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        erros = []
        def abrir(tela, extra='', ctx=None, espera='visible'):
            p = (ctx or b.new_context(viewport={'width': 1366, 'height': 768})).new_page()
            p.on('pageerror', lambda e: erros.append(f'{tela}: {e}'))
            p.add_init_script(OLHAR + extra)
            p.goto(base + tela, wait_until='commit')
            if espera: p.wait_for_function("v => document.documentElement && document.documentElement.style.visibility === v", arg=espera, timeout=15000)
            return p

        print('1. Aparece uma vez só, montada')
        for tela in TELAS:
            p = abrir(tela); p.wait_for_timeout(700)
            q, desenho = p.evaluate('window.__quadros'), p.evaluate('window.__desenho')
            vis = [x[1] for x in q]; troca = [v for i, v in enumerate(vis) if i == 0 or v != vis[i - 1]]
            prim = next((x for x in q if x[1] == 'visible'), [0, '', '', '', False])
            ok(troca == ['hidden', 'visible'] and prim[4] and prim[3] == 'Samuel' and (desenho is None or desenho >= q[0][0]), tela + ': escondida no primeiro quadro, e aparece com o menu e o nome', (troca, prim, desenho))
            p.context.close()

        print('2. O tema, no primeiro quadro')
        for tema, marca in (('claro', 'light'), ('escuro', 'escuro')):
            p = abrir('dp.html', f"localStorage.setItem('mr_tema', '{tema}');")
            q = p.evaluate('window.__quadros')
            ok({x[2] for x in q} == {marca}, f'o {tema}, do começo ao fim', [x[2] for x in q])
            ok(p.evaluate('document.documentElement.style.colorScheme') == ('light' if tema == 'claro' else 'dark'), 'e os campos do navegador no mesmo tema')
            p.context.close()

        print('3. O auth-guard que não vem, ou vem tarde')
        SEGURAR['assets/js/auth-guard.js'] = 4.2
        p = abrir('dp.html')
        t = p.evaluate('performance.now()')
        ok(2300 < t < 4000 and p.evaluate('window.__mrAbrindo') is False and not p.query_selector('.tb-com-menu'), 'passado o tempo, a tela aparece como estiver', t)
        p.wait_for_selector('.tb-com-menu', timeout=10000); p.wait_for_timeout(300)
        q = p.evaluate('window.__quadros'); vis = [x[1] for x in q]
        ok([v for i, v in enumerate(vis) if i == 0 or v != vis[i - 1]] == ['hidden', 'visible'] and p.inner_text('#userName') == 'Samuel', 'e o que chega depois monta o alto sem esconder a tela de novo', vis)
        p.context.close()

        print('4. Os arquivos de uma vez')
        PEDIDOS.clear()
        p = abrir('dp.html')
        quando = {}
        for t, cam in PEDIDOS: quando.setdefault(cam.rsplit('/', 1)[-1], t)
        fim = quando['auth-guard.js'] + 4.2
        juntos = ['supabase.js', 'nome-da-conta.js', 'equipe.js', 'senha.js', 'recentes.js', 'modulos.js', 'cabecalho.js', 'menu-nome.js', 'aplicativo.js', 'dialogos.js']
        ok(all(n in quando and quando[n] < fim - 2 for n in juntos), 'pedidos sem esperar o auth-guard chegar', {n: round(quando.get(n, 0) - quando['auth-guard.js'], 2) for n in juntos})
        ok(sum(1 for t, cam in PEDIDOS if cam.endswith('/equipe.js')) == 1, 'e cada um uma vez só')
        p.context.close(); SEGURAR.clear()

        print('5. O voltar do navegador')
        ctx = b.new_context(viewport={'width': 1366, 'height': 768}); p = abrir('dp.html', ctx=ctx)
        p.goto(base + 'fiscal.html'); p.wait_for_function("() => document.documentElement.style.visibility === 'visible'")
        p.go_back(); p.wait_for_function("() => document.documentElement.style.visibility === 'visible' && location.pathname.endsWith('dp.html')")
        ok(p.is_visible('h1'), 'a tela de antes, à vista')
        ctx.close(); b.close()

        print('6. Sem login')
        srv.shutdown(); montar_site(sem_sessao=True)
        srv2 = conferir._Servidor(('127.0.0.1', 0), functools.partial(Servidor, directory=str(conferir.SITE)))
        threading.Thread(target=srv2.serve_forever, daemon=True).start()
        b = pw.chromium.launch(); p = b.new_page(); p.add_init_script(OLHAR.replace('window.__quadros.push(', "sessionStorage.setItem('q', (sessionStorage.getItem('q') || '') + location.pathname.split('/').pop() + ':' + getComputedStyle(e).visibility + ' '), window.__quadros.push("))
        SEGURAR['login.html'] = 0.4
        p.route('**/macedo-reis-dashboards/login.html*', lambda r: r.fulfill(status=200, content_type='text/html', body='<title>entrar</title><p>entrar</p>'))
        p.goto(f'http://127.0.0.1:{srv2.server_address[1]}/dp.html', wait_until='commit'); p.wait_for_url('**/login.html*', timeout=10000)
        ok('dp.html:visible' not in (p.evaluate("sessionStorage.getItem('q')") or '') and 'redirect=' in p.url, 'vai pro entrar sem mostrar a tela', p.evaluate("sessionStorage.getItem('q')"))
        SEGURAR.clear(); c = b.new_context(); p = c.new_page(); p.add_init_script(OLHAR + "localStorage.setItem('mr_tema', 'claro');")
        p.goto(f'http://127.0.0.1:{srv2.server_address[1]}/login.html'); p.wait_for_timeout(300)
        q = p.evaluate('window.__quadros'); ok({(x[1], x[2]) for x in q} == {('visible', 'light')}, 'a de entrar: à vista e no tema claro desde o primeiro quadro', q)
        b.close(); srv2.shutdown()
        ok(not erros, 'nenhum erro de JavaScript', erros)
    print('\n' + (f'{falhas} falha(s).' if falhas else 'Tudo certo.'))
    sys.exit(1 if falhas else 0)

if __name__ == '__main__': main()
