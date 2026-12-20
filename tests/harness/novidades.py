"""
As novidades da Ajuda desde a última visita (assets/js/novidades.js, 19/12/2026): o número no card da Ajuda do Painel
central, as marcas "Novo" na Ajuda e a visita guardada no navegador. Sem login e sem banco (o mock do conferir.py); as
Novidades da cópia do site são trocadas por seis cards inventados, pra conta não mudar a cada novidade de verdade.

    python tests/harness/novidades.py

Confere:
  1. a primeira vez (sexta, 19/12/2026, à tarde): no Painel, "4 novidades" (as dos últimos 7 dias), com o número na
     frente; na Ajuda, as 4 primeiras com o Novo e a frase em cima; a visita guardada;
  2. de volta ao Painel: sem o número;
  3. um card novo no mesmo dia, no topo: "1 novidade" no Painel e só ele marcado na Ajuda;
  4. dois dias depois, com mais dois cards: "2 novidades";
  5. a Ajuda pelo teclado: Tab até a pergunta, Enter abre e o espaço fecha (o aria-expanded junto); a busca abre as
     que batem;
  6. a página da Ajuda que não abre: o Painel sem o número e sem erro;
  7. o celular (360 px): o número no card e nada passa da largura;
e nenhum erro de JavaScript. Termina com código 1 se alguma checagem falhar.
Pré-requisito: pip install playwright e python -m playwright install chromium
"""
import sys, json, pathlib, datetime
sys.dont_write_bytecode = True
try: sys.stdout.reconfigure(encoding='utf-8')
except Exception: pass
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from conferir import montar_site, servir, SITE

TZ = datetime.timezone(datetime.timedelta(hours=-3))
SEXTA = datetime.datetime(2026, 12, 19, 15, 30, tzinfo=TZ)
DOMINGO = datetime.datetime(2026, 12, 21, 9, 0, tzinfo=TZ)
EMAIL = 'financeiro@macedoereis.com.br'
CHAVE = 'mr_ajuda_visto:' + EMAIL
TOUR = "(() => { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).startsWith('mr_tour_') ? 'ok' : g.call(this, k); }; })()"

falhas = 0
def ok(cond, msg):
    global falhas
    print(('  ✓ ' if cond else '  ✗ ') + msg)
    if not cond: falhas += 1

CAB = '<div class="hp-sec"><h2>🆕 Novidades</h2>'
def card(q, a='O que mudou.'):
    return f'<div class="hp-item"><div class="hp-q">{q}</div><div class="hp-a">{a}</div></div>'

def novidades(*titulos):
    # troca os cards das Novidades da cópia do site pelos inventados (o resto da página, a busca e o script, ficam)
    p = SITE / 'ajuda.html'
    t = p.read_text(encoding='utf-8')
    a = t.index(CAB) + len(CAB)
    b = t.index('<div class="hp-sec">', a)
    p.write_text(t[:a] + '\n        '.join(card(q) for q in titulos) + '\n        </div>\n\n        ' + t[b:], encoding='utf-8')

SEIS = ['19/12 · Novidade A', '19/12 · Novidade B', '18/12 · Novidade C', '15/12 · Novidade D', '10/12 · Novidade E', '01/12 · Novidade F']

def selo_ajuda(p):
    # espera o Painel acabar de contar (a Ajuda é lida por último) e devolve o número do card da Ajuda
    p.wait_for_function("() => window.__ajudaLida === true", timeout=10000)
    p.wait_for_timeout(300)
    return p.evaluate("""() => { const st = document.querySelector('a.dashboard-card[href="ajuda.html"] .card-status');
      return st ? { texto: st.textContent.trim(), b: st.querySelector('b') ? st.querySelector('b').textContent : null, classe: st.className } : null; }""")

# o Painel avisa quando acabou de ler a Ajuda (o fetch da página): o teste espera por isso, sem adivinhar o tempo
ESPIAO = """
(() => {
  const f = window.fetch;
  window.__ajudaLida = false;
  window.fetch = async function (u, o) {
    const ehAjuda = /\\/ajuda\\.html$/.test(String(u && u.url || u));
    try { return await f.apply(this, arguments); }
    finally { if (ehAjuda) setTimeout(() => { window.__ajudaLida = true; }, 150); }
  };
})();
"""

def main():
    from playwright.sync_api import sync_playwright
    montar_site()
    srv, porta = servir(); base = f'http://127.0.0.1:{porta}/'
    erros = []
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        cx = b.new_context(viewport={'width': 1440, 'height': 900}, timezone_id='America/Sao_Paulo')
        cx.add_init_script(TOUR); cx.add_init_script(ESPIAO)
        cx.route('**/cdnjs.cloudflare.com/**', lambda r: r.abort())
        cx.on('page', lambda pg: pg.on('pageerror', lambda e: erros.append(f'{pg.url}: {e}')))
        p = cx.new_page()
        p.clock.set_fixed_time(SEXTA)

        print('1. A primeira vez')
        novidades(*SEIS)
        p.goto(base + 'index.html')
        s = selo_ajuda(p)
        ok(s == {'texto': '4 novidades', 'b': '4', 'classe': 'badge card-status st-open'}, f'no Painel, as dos últimos 7 dias no card da Ajuda, com o número na frente ({s})')
        titulo = p.get_attribute('a.dashboard-card[href="ajuda.html"]', 'title')
        ok(titulo == '4 novidades desde a sua última visita à Ajuda', f'e o porquê no title ({titulo})')
        p.goto(base + 'ajuda.html')
        p.wait_for_selector('#hpDesde', timeout=8000)
        marcas = p.eval_on_selector_all('.hp-sec:first-of-type .hp-item', 'its => its.map(i => !!i.querySelector(".hp-novo"))')
        ok(marcas == [True, True, True, True, False, False], f'na Ajuda, as 4 primeiras com o Novo ({marcas})')
        ok(p.text_content('#hpDesde') == '4 novidades nos últimos 7 dias, marcadas com Novo.', f'e a frase em cima ("{p.text_content("#hpDesde")}")')
        visto = p.evaluate(f"() => JSON.parse(localStorage.getItem('{CHAVE}'))")
        ok(visto == {'dia': '2026-12-19', 'n': 2}, f'a visita guardada neste navegador: o dia da mais nova e quantas dele ({visto})')
        cor = p.evaluate("() => { const e = document.querySelector('.hp-novo'); const c = getComputedStyle(e); return [c.backgroundColor, c.color, c.marginLeft !== '0px']; }")
        ok(cor[0] in ('rgb(242, 183, 126)', 'rgb(227, 167, 95)') and cor[2], f'o Novo no champanhe da casa (o --sol-forte), no canto da pergunta ({cor})')

        print('2. De volta ao Painel')
        p.goto(base + 'index.html')
        s = selo_ajuda(p)
        ok(s is None, f'sem o número: a pessoa já viu ({s})')
        ok(p.get_attribute('a.dashboard-card[href="ajuda.html"]', 'title') in (None, ''), 'e sem o title')

        print('3. Um card novo no mesmo dia')
        novidades('19/12 · Novidade Z', *SEIS)
        p.goto(base + 'index.html')
        s = selo_ajuda(p)
        ok(s == {'texto': '1 novidade', 'b': '1', 'classe': 'badge card-status st-open'}, f'"1 novidade", no singular ({s})')
        p.goto(base + 'ajuda.html')
        p.wait_for_selector('#hpDesde', timeout=8000)
        marcas = p.eval_on_selector_all('.hp-sec:first-of-type .hp-item', 'its => its.map(i => !!i.querySelector(".hp-novo"))')
        ok(marcas == [True] + [False] * 6, f'só ela marcada ({marcas})')
        ok(p.text_content('#hpDesde') == '1 novidade desde a sua última visita, marcada com Novo.', f'("{p.text_content("#hpDesde")}")')
        visto = p.evaluate(f"() => JSON.parse(localStorage.getItem('{CHAVE}'))")
        ok(visto == {'dia': '2026-12-19', 'n': 3}, f'a visita: agora são 3 do dia ({visto})')
        p.goto(base + 'ajuda.html')
        p.wait_for_timeout(400)
        ok(p.query_selector('#hpDesde') is None and p.query_selector('.hp-novo') is None, 'abrindo de novo, nada marcado')

        print('4. Dois dias depois')
        p.clock.set_fixed_time(DOMINGO)
        novidades('21/12 · Novidade Y', '20/12 · Novidade X', '19/12 · Novidade Z', *SEIS)
        p.goto(base + 'index.html')
        s = selo_ajuda(p)
        ok(s and s['texto'] == '2 novidades', f'"2 novidades" ({s})')

        print('5. A Ajuda pelo teclado e a busca')
        p.goto(base + 'ajuda.html')
        p.wait_for_selector('#hpDesde', timeout=8000)
        q = '.hp-sec:first-of-type .hp-item:nth-of-type(1) .hp-q'
        attrs = p.eval_on_selector(q, 'e => [e.getAttribute("role"), e.tabIndex, e.getAttribute("aria-expanded")]')
        ok(attrs == ['button', 0, 'false'], f'a pergunta é um botão que o Tab alcança ({attrs})')
        p.focus('#hpBusca')
        p.keyboard.press('Tab')
        foco = p.evaluate("() => document.activeElement.classList.contains('hp-q') && document.activeElement.textContent.startsWith('21/12')")
        ok(foco, 'do campo da busca, o Tab vai pra primeira pergunta')
        p.keyboard.press('Enter')
        aberto = p.eval_on_selector(q, 'e => [e.closest(".hp-item").classList.contains("is-open"), e.getAttribute("aria-expanded"), getComputedStyle(e.nextElementSibling).display]')
        ok(aberto == [True, 'true', 'block'], f'o Enter abre a resposta ({aberto})')
        p.keyboard.press(' ')
        fechado = p.eval_on_selector(q, 'e => [e.closest(".hp-item").classList.contains("is-open"), e.getAttribute("aria-expanded")]')
        ok(fechado == [False, 'false'], f'e o espaço fecha ({fechado})')
        ok(p.evaluate('() => window.scrollY') == 0, 'o espaço não rola a página')
        p.fill('#hpBusca', 'novidade x')
        p.wait_for_timeout(150)
        vis = p.eval_on_selector_all('.hp-item', 'its => its.filter(i => i.style.display !== "none").map(i => [i.querySelector(".hp-q").textContent.slice(0, 5), i.querySelector(".hp-q").getAttribute("aria-expanded")])')
        ok(vis == [['20/12', 'true']], f'a busca mostra e abre só a que bate, com o aria-expanded ({vis})')
        p.fill('#hpBusca', '')
        p.wait_for_timeout(150)
        ok(p.eval_on_selector_all('.hp-item.is-open', 'e => e.length') == 0, 'apagada a busca, tudo fechado de novo')

        print('6. A página da Ajuda que não abre')
        p.evaluate(f"() => localStorage.removeItem('{CHAVE}')")
        cx.route('**/ajuda.html', lambda r: r.fulfill(status=500, body='fora'))
        p.goto(base + 'index.html')
        s = selo_ajuda(p)
        ok(s is None, f'o Painel sem o número ({s})')
        cx.unroute('**/ajuda.html')
        p.close()

        print('7. No celular')
        cel = b.new_context(viewport={'width': 360, 'height': 740}, timezone_id='America/Sao_Paulo')
        cel.add_init_script(TOUR); cel.add_init_script(ESPIAO)
        cel.route('**/cdnjs.cloudflare.com/**', lambda r: r.abort())
        pc = cel.new_page(); pc.on('pageerror', lambda e: erros.append(f'celular: {e}'))
        pc.clock.set_fixed_time(SEXTA)
        novidades(*SEIS)
        pc.goto(base + 'index.html')
        s = selo_ajuda(pc)
        ok(s and s['texto'] == '4 novidades', f'o número no card ({s})')
        larg = pc.evaluate('() => [document.documentElement.scrollWidth, window.innerWidth]')
        ok(larg[0] <= larg[1], f'nada passa da largura ({larg[0]} de {larg[1]} px)')
        dentro = pc.evaluate("""() => { const c = document.querySelector('a.dashboard-card[href="ajuda.html"]').getBoundingClientRect(), s = document.querySelector('a.dashboard-card[href="ajuda.html"] .card-status').getBoundingClientRect();
          return s.left >= c.left - 1 && s.right <= c.right + 1 && s.bottom <= c.bottom + 1; }""")
        ok(dentro, 'e o número fica dentro do card')
        cel.close()

        print('8. O recado da carinha: uma vez por leva')
        rc = b.new_context(viewport={'width': 1440, 'height': 900}, timezone_id='America/Sao_Paulo')
        rc.add_init_script(TOUR); rc.add_init_script(ESPIAO)
        rc.add_init_script('window.__assistenteRecados = true; window.__novidadesAviso = true;')
        rc.route('**/cdnjs.cloudflare.com/**', lambda r: r.abort())
        pr = rc.new_page(); pr.on('pageerror', lambda e: erros.append(f'recado: {e}'))
        pr.clock.set_fixed_time(SEXTA)
        novidades(*SEIS)
        RECADO = "() => { const r = document.querySelector('.as-recado'); return r && !r.hidden ? (document.querySelector('.as-recado-txt') || {}).textContent || '' : null; }"
        def recado(ms=8000):
            try: pr.wait_for_function("() => { const r = document.querySelector('.as-recado'); return !!(r && !r.hidden && ((document.querySelector('.as-recado-txt') || {}).textContent || '').trim()); }", timeout=ms)
            except Exception: return None
            return pr.evaluate(RECADO)
        def quieto(ms=3500):
            pr.wait_for_timeout(ms); return pr.evaluate(RECADO)
        pr.goto(base + 'index.html')
        s = recado()
        ok(s is not None and s.startswith('Boa tarde') and 'novidade' not in s, f'a primeira tela do dia é a saudação, sem as novidades ({(s or "")[:60]})')
        pr.click('.as-recado-x')
        pr.goto(base + 'agenda.html')
        s = recado()
        ok(s == 'Entraram 4 novidades no sistema nos últimos 7 dias. A mais recente: Novidade A.', f'a tela seguinte: quantas entraram e a mais recente ({s!r})')
        bts = pr.eval_on_selector_all('.as-recado .as-chip-acao', 'bs => bs.map(b => b.textContent)')
        ok(bts == ['Ver as novidades'], f'com o botão ({bts})')
        lev = pr.evaluate("() => JSON.parse(localStorage.getItem('mr_novidades_avisadas:" + EMAIL + "'))")
        ok(lev == {'dia': '2026-12-19', 'n': 2}, f'a leva contada fica guardada ({lev})')
        pr.click('.as-recado .as-chip-acao')
        pr.wait_for_url('**/ajuda.html', timeout=6000); pr.wait_for_selector('#hpDesde', timeout=8000)
        ok(pr.text_content('#hpDesde') == '4 novidades nos últimos 7 dias, marcadas com Novo.', 'o botão abre a Ajuda, com as novas marcadas')
        pr.goto(base + 'fiscal.html')
        s = quieto()
        ok(not s or 'novidade' not in s, f'no mesmo dia, nada mais sobre as novidades ({s!r})')
        # o dia seguinte com mais dois cards e um terceiro no dia 19: as que entraram desde a visita
        pr.clock.set_fixed_time(DOMINGO)
        novidades('21/12 · Novidade Y', '20/12 · Novidade X', '19/12 · Novidade Z', *SEIS)
        pr.goto(base + 'index.html')
        s = recado()
        ok(s is not None and s.startswith('Bom dia'), f'outro dia, a saudação primeiro ({(s or "")[:40]})')
        pr.click('.as-recado-x')
        pr.goto(base + 'agenda.html')
        s = recado()
        ok(s == 'Desde a sua última visita à Ajuda, entraram 3 novidades no sistema. A mais recente: Novidade Y.', f'a leva nova, desde a visita ({s!r})')
        # a mesma leva não volta (a conferência do dia apagada, como no dia seguinte sem card novo)
        pr.click('.as-recado-x')
        pr.evaluate("() => { for (const k of Object.keys(localStorage)) if (k.startsWith('mr_assistente_dia:') && k.endsWith(':novidades')) localStorage.removeItem(k); }")
        pr.goto(base + 'fiscal.html')
        s = quieto()
        ok(not s or 'novidade' not in s, f'a mesma leva não volta ({s!r})')
        # um card novo, com a primeira tela do dia seguinte já passada: na Ajuda, nunca o recado
        pr.clock.set_fixed_time(DOMINGO + datetime.timedelta(days=1))
        novidades('22/12 · Novidade W', '21/12 · Novidade Y', '20/12 · Novidade X', '19/12 · Novidade Z', *SEIS)
        pr.goto(base + 'index.html'); s = recado(); pr.click('.as-recado-x') if s else None
        pr.goto(base + 'ajuda.html'); pr.wait_for_selector('#hpDesde', timeout=8000)
        s = quieto()
        ok(not s or 'novidade' not in s, f'na própria Ajuda, nunca ({s!r})')
        # e a página da Ajuda que não abre: nada, sem erro
        pr.clock.set_fixed_time(DOMINGO + datetime.timedelta(days=2))
        novidades('23/12 · Novidade V', '22/12 · Novidade W', *SEIS)
        rc.route('**/ajuda.html', lambda r: r.fulfill(status=500, body='fora'))
        pr.goto(base + 'index.html'); s = recado(); pr.click('.as-recado-x') if s else None
        pr.goto(base + 'agenda.html')
        s = quieto()
        ok(not s or 'novidade' not in s, f'a Ajuda que não abre: sem o recado ({s!r})')
        rc.unroute('**/ajuda.html')
        rc.close()
        b.close()
    srv.shutdown()
    for e in erros: print('  ✗ erro de JavaScript:', e)
    print(f'\n{falhas + len(erros)} falha(s).' if falhas or erros else '\nTudo certo.')
    sys.exit(1 if falhas or erros else 0)

if __name__ == '__main__':
    main()
