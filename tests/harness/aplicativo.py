"""Teste do sistema como aplicativo (20/12/2026, assets/js/aplicativo.js, manifest.webmanifest e o theme.js): o link do
manifesto em toda tela com login e no login, e não nas telas públicas; a cor da barra de título que acompanha o tema; o
número das mensagens novas do chat no ícone do aplicativo (a API de selo do navegador, aqui um dublê); o item "O sistema
como aplicativo" do painel dos avisos do chat (o menu do navegador, o Instalar quando o navegador oferece o pedido, e já
no aplicativo); a ação da busca geral (o Instalar e, sem o pedido, o aviso de onde fica no menu); e o atalho do chat
(?chat=1, o botão direito no ícone). O pedido de instalar do navegador (beforeinstallprompt) entra como dublê: o Chromium
dos testes não oferece.

    python tests/harness/aplicativo.py

Termina com código 1 se alguma checagem falhar.
Pré-requisito: pip install playwright e python -m playwright install chromium
"""
import sys, json, pathlib, datetime
sys.dont_write_bytecode = True
try: sys.stdout.reconfigure(encoding='utf-8')
except Exception: pass
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from conferir import montar_site, servir

EU, TH = 'financeiro@macedoereis.com.br', 'fiscal@macedoereis.com.br'
AGORA = datetime.datetime.now(datetime.timezone.utc)
T = lambda minutos: (AGORA - datetime.timedelta(minutes=minutos)).isoformat().replace('+00:00', 'Z')
RESUMO = [{'conversa_id': 'c-th', 'tipo': 'direta', 'titulo': None, 'chave': EU + '|' + TH, 'ultima_em': T(5), 'lido_ate': T(60), 'silenciada': False,
           'nao_lidas': 3, 'membros': [EU, TH], 'ultima_autor': TH, 'ultima_texto': 'Me manda a guia?', 'ultima_anexos': 0, 'ultima_apagada': False}]
# o chat com 3 mensagens novas da Thalia (chat_resumo), o selo do ícone (setAppBadge e clearAppBadge) e o aviso do Windows
# como dublês; o tour já visto
SEMEAR = """
(() => {
  window.__resumo = %s;
  window.__mockRpc = (nome) => {
    if (nome === 'chat_preparar') return { data: 'c-esc', error: null };
    if (nome === 'chat_resumo') return { data: window.__resumo, error: null };
    if (nome === 'chat_pessoas') return { data: ['%s', '%s'], error: null };
    return { data: [], error: null };
  };
  window.__selos = [];
  Object.defineProperty(Navigator.prototype, 'setAppBadge', { configurable: true, value: function (n) { window.__selos.push(n); return Promise.resolve(); } });
  Object.defineProperty(Navigator.prototype, 'clearAppBadge', { configurable: true, value: function () { window.__selos.push(0); return Promise.resolve(); } });
  window.__permissao = 'granted';
  window.Notification = class { constructor() {} close() {} static get permission() { return window.__permissao; } static async requestPermission() { return 'granted'; } };
  const g = Storage.prototype.getItem;
  Storage.prototype.getItem = function (k) { return String(k).startsWith('mr_tour_') ? 'ok' : g.call(this, k); };
})();
""" % (json.dumps(RESUMO, ensure_ascii=False), EU, TH)
# o pedido de instalar que o Chrome e o Edge oferecem (o evento beforeinstallprompt), com o prompt() e a escolha
PEDIDO = """(saida) => {
  window.__prompts = 0;
  const e = new Event('beforeinstallprompt', { cancelable: true });
  e.prompt = () => { window.__prompts++; return Promise.resolve(); };
  e.userChoice = Promise.resolve({ outcome: saida, platform: 'web' });
  window.dispatchEvent(e);
  return e.defaultPrevented;
}"""
# já no aplicativo: a janela própria (display-mode: standalone)
NO_APP = """
(() => {
  const mm = window.matchMedia.bind(window);
  window.matchMedia = q => /display-mode:\\s*standalone/.test(q) ? { matches: true, media: q, onchange: null, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, dispatchEvent() { return false; } } : mm(q);
})();
"""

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

        # 1) o manifesto: o link em toda tela com login (a da pasta clientes/ também aponta pra raiz) e no login; nas telas
        # públicas, não. O manifesto se lê, com o nome, os ícones e os atalhos
        print('1) o link do manifesto')
        c = b.new_context(viewport={'width': 1366, 'height': 800}); p = c.new_page()
        erros = []; p.on('pageerror', lambda e: erros.append(str(e)))
        p.add_init_script(SEMEAR)
        p.goto(base + 'index.html'); p.wait_for_selector('.as-lancador', timeout=8000)
        href = p.evaluate("() => { const l = document.querySelector('link[rel=\"manifest\"]'); return l ? l.href : null; }")
        ok(href == base + 'manifest.webmanifest', f'o Painel central tem o link do manifesto ({href})')
        man = p.evaluate("async u => (await fetch(u)).json()", href) if href else {}
        ok(man.get('name') == 'Macedo & Reis' and man.get('display') == 'standalone' and man.get('start_url') == './index.html',
           f'o manifesto se lê: o nome, a janela própria e a tela de começo ({man.get("name")!r}, {man.get("display")!r})')
        atalhos = [s.get('name') for s in man.get('shortcuts', [])]
        ok(atalhos == ['Agenda', 'Chat da equipe', 'Setores', 'Cadastro de clientes'], f'os atalhos do botão direito no ícone ({atalhos})')
        icones = p.evaluate("async m => Promise.all(m.icons.map(async i => { const r = await fetch(i.src); return r.ok && (r.headers.get('content-type') || '').includes('png'); }))", man) if man else []
        ok(icones and all(icones), f'os ícones do manifesto existem ({icones})')
        for tela in ('agenda.html', 'clientes/index.html', 'login.html'):
            q = c.new_page(); q.add_init_script(SEMEAR)
            q.goto(base + tela); q.wait_for_load_state('networkidle')
            h = q.evaluate("() => { const l = document.querySelector('link[rel=\"manifest\"]'); return l ? l.href : null; }")
            ok(h == base + 'manifest.webmanifest', f'{tela}: o link do manifesto, na raiz ({h})')
            q.close()
        for tela in ('admissao.html', 'rescisao.html', 'mei.html'):
            q = c.new_page(); q.goto(base + tela); q.wait_for_load_state('networkidle')
            ok(q.evaluate("() => !document.querySelector('link[rel=\"manifest\"]')"), f'{tela} (pública): sem o manifesto')
            q.close()

        # 2) a cor da barra de título acompanha o tema
        print('2) a cor da barra de título')
        cor = lambda: p.evaluate("() => { const m = document.querySelector('meta[name=\"theme-color\"]'); return m ? m.content : null; }")
        ok(cor() == '#0B111E', f'no tema escuro, a barra do alto escura ({cor()})')
        p.click('.topbar .user-chip'); p.click('.tb-menu [data-m="tema-claro"]'); p.wait_for_timeout(100)
        ok(cor() == '#FFFFFF', f'no tema claro, a barra branca ({cor()})')
        p.click('.tb-menu [data-m="tema-escuro"]'); p.wait_for_timeout(100); p.keyboard.press('Escape')

        # 3) o número no ícone: as 3 mensagens novas da Thalia; lidas (o chat confere de novo quando a internet volta), sai
        print('3) o número das mensagens novas no ícone')
        p.wait_for_function("() => window.__selos.includes(3)", timeout=6000)
        ok(p.evaluate("() => window.__selos[window.__selos.length - 1]") == 3 and p.title().startswith('(3) '),
           f'o ícone com 3, como o título da aba ({p.evaluate("() => window.__selos")}, {p.title()!r})')
        p.evaluate("() => { window.__resumo[0].nao_lidas = 0; window.dispatchEvent(new Event('online')); }")
        p.wait_for_function("() => window.__selos[window.__selos.length - 1] === 0", timeout=6000)
        ok(not p.title().startswith('('), 'lidas: o número sai do ícone e do título')

        # 4) o painel dos avisos do chat: o sistema como aplicativo, a escolha de cada um (a bolinha vazia); sem o pedido do
        # navegador, onde fica o Instalar no menu do Chrome; com o pedido, o botão, que abre a janela do navegador
        print('4) o painel dos avisos do chat')
        p.click('.as-lancador'); p.wait_for_selector('.as-aba[data-aba="equipe"]', timeout=4000)
        p.click('.as-aba[data-aba="equipe"]'); p.wait_for_selector('[data-ch="avisos"]', timeout=4000)
        p.click('[data-ch="avisos"]'); p.wait_for_selector('.ch-pa:not([hidden]) .ch-pa-item[data-item="app"]', timeout=3000)
        item = p.locator('.ch-pa-item[data-item="app"]')
        txt = item.inner_text()
        ok('ch-pa-opc' in item.get_attribute('class') and 'janela própria' in txt and 'No Chrome' in txt and 'Instalar' in txt and not p.query_selector('[data-ch="app-instalar"]'),
           f'sem o pedido do navegador: a escolha, com o caminho no menu do Chrome ({txt!r})')
        prevenido = p.evaluate(PEDIDO, 'accepted')
        p.wait_for_selector('[data-ch="app-instalar"]', timeout=3000)
        ok(prevenido and p.inner_text('[data-ch="app-instalar"]') == 'Instalar o aplicativo', 'o navegador ofereceu: o botão Instalar o aplicativo (e o pedido fica guardado pro botão)')
        p.click('[data-ch="app-instalar"]')
        p.wait_for_function("() => window.__prompts === 1 && !document.querySelector('[data-ch=\"app-instalar\"]')", timeout=3000)
        try: p.wait_for_function("() => (document.querySelector('.as-vivo') || {}).textContent === 'Aplicativo instalado.'", timeout=2000)
        except Exception: pass
        vivo = p.evaluate("() => (document.querySelector('.as-vivo') || {}).textContent || ''")
        ok(p.evaluate('() => window.__mrInstalar') is None and 'Aplicativo instalado.' in vivo,
           f'o clique abre a janela do navegador uma vez; instalado, o leitor de tela ouve ({vivo[-80:]!r})')
        ok(not erros, f'sem erro de JavaScript ({erros[:3]})')

        # 5) a busca geral: "aplicativo" acha a ação; sem o pedido, o aviso diz onde fica o Instalar, com a Ajuda; com o
        # pedido, o Enter abre a janela do navegador
        print('5) a busca geral')
        p.keyboard.press('Escape'); p.wait_for_timeout(150)
        p.keyboard.press('Control+k'); p.wait_for_selector('.bu-ov:not([hidden]) input', timeout=3000)
        p.fill('.bu-ov input', 'aplicativo'); p.wait_for_timeout(250)
        nomes = p.eval_on_selector_all('#buLista .bu-op', 'es => es.map(e => e.querySelector(".bu-n").textContent)')
        ok('Instalar o sistema como aplicativo' in nomes, f'"aplicativo" acha a ação ({nomes})')
        p.locator('#buLista .bu-op', has_text='Instalar o sistema como aplicativo').first.click()
        p.wait_for_selector('.bu-feito:not([hidden])', timeout=3000)
        aviso = p.inner_text('.bu-feito')
        link = p.get_attribute('.bu-feito a', 'href') or ''
        ok('No Chrome' in aviso and 'Ver na Ajuda' in aviso and 'ajuda.html?q=' in link, f'sem o pedido: onde fica o Instalar, com o Ver na Ajuda ({aviso!r}, {link})')
        p.evaluate(PEDIDO, 'dismissed')
        p.keyboard.press('Control+k'); p.wait_for_selector('.bu-ov:not([hidden]) input', timeout=3000)
        p.fill('.bu-ov input', 'instalar aplicativo'); p.wait_for_timeout(250)
        p.keyboard.press('Enter')
        p.wait_for_function('() => window.__prompts === 1', timeout=3000)
        ok(p.evaluate('() => window.__mrInstalar') is None, 'com o pedido: o Enter abre a janela do navegador (recusado, nada muda)')
        c.close()

        # 6) já no aplicativo: o painel diz, e a busca não oferece instalar de novo
        print('6) já no aplicativo')
        c = b.new_context(viewport={'width': 1366, 'height': 800}); p = c.new_page()
        p.add_init_script(SEMEAR); p.add_init_script(NO_APP)
        p.goto(base + 'index.html'); p.wait_for_selector('.as-lancador', timeout=8000)
        p.click('.as-lancador'); p.wait_for_selector('.as-aba[data-aba="equipe"]', timeout=4000)
        p.click('.as-aba[data-aba="equipe"]'); p.wait_for_selector('[data-ch="avisos"]', timeout=4000)
        p.click('[data-ch="avisos"]'); p.wait_for_selector('.ch-pa-item[data-item="app"]', timeout=3000)
        item = p.locator('.ch-pa-item[data-item="app"]')
        ok('ch-pa-ok' in item.get_attribute('class') and 'Você está no aplicativo' in item.inner_text(), f'no aplicativo: o item verde ({item.inner_text()!r})')
        p.keyboard.press('Escape'); p.wait_for_timeout(150)
        p.keyboard.press('Control+k'); p.wait_for_selector('.bu-ov:not([hidden]) input', timeout=3000)
        p.fill('.bu-ov input', 'aplicativo'); p.wait_for_timeout(250)
        nomes = p.eval_on_selector_all('#buLista .bu-op', 'es => es.map(e => e.querySelector(".bu-n").textContent)')
        ok('Instalar o sistema como aplicativo' not in nomes, f'a busca não oferece instalar de novo ({nomes})')
        c.close()

        # 7) o atalho "Chat da equipe" do ícone: ?chat=1 abre o painel na aba Equipe e sai do endereço
        print('7) o atalho do chat')
        c = b.new_context(viewport={'width': 1366, 'height': 800}); p = c.new_page()
        p.add_init_script(SEMEAR)
        p.goto(base + 'index.html?chat=1'); p.wait_for_selector('.as-lancador', timeout=8000)
        p.wait_for_function("() => { const a = document.querySelector('.as-aba[data-aba=\"equipe\"]'); return a && a.getAttribute('aria-selected') === 'true'; }", timeout=5000)
        ok(p.is_visible('.as-painel') and 'chat=' not in p.url, f'o painel aberto na aba Equipe, e o endereço sem o ?chat ({p.url})')
        c.close()
        b.close()
    srv.shutdown()
    print('\n' + ('Tudo certo.' if not falhas else f'{falhas} falha(s).'))
    sys.exit(1 if falhas else 0)

if __name__ == '__main__':
    main()
