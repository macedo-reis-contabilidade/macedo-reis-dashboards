"""
As fixadas do Painel (assets/js/recentes.js e assets/js/busca-geral.js, 20/12/2026; o item 1 do que ficou pra depois
do "mais alegria": "cada pessoa fixa as telas que usa"). Sem login e sem banco (o mock do conferir.py; uma empresa com
o id no formato do banco e o nome com HTML entra só neste teste). O relógio fica parado em 20/12/2026, às 15h de
Brasília.

    python tests/harness/fixadas.py

Confere:
  1. o Painel com telas abertas: cada pílula da faixa com o alfinete (não pressionado), a linha diz "Recentes";
  2. o alfinete fixa: a tela vai pra "Fixadas", no começo, com o alfinete pressionado, e sai das recentes; o foco segue
     no alfinete dela; fica guardado e volta igual depois de recarregar;
  3. a ficha da empresa também se fixa, com o nome (com HTML) como texto;
  4. pelo teclado, o Enter no alfinete tira, com o foco no mesmo item;
  5. a busca geral: na tela que dá pra fixar, "fixar" acha "Fixar esta tela no Painel", o Enter fixa e avisa; depois,
     "Tirar esta tela do Painel"; sem nada digitado, as fixadas vêm primeiro; a tela que não dá pra fixar (a Agenda) não
     tem a ação;
  6. outra aba fixou: o Painel aberto acompanha;
  7. com 6 fixadas, o alfinete das recentes fica desligado e diz por quê, e a busca avisa;
  8. o celular (390 e 360): nada passa da largura, nos dois temas;
e nenhum erro de JavaScript. Termina com código 1 se alguma checagem falhar.
Pré-requisito: pip install playwright e python -m playwright install chromium
"""
import sys, json, pathlib
sys.dont_write_bytecode = True
try: sys.stdout.reconfigure(encoding='utf-8')
except Exception: pass
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from conferir import montar_site, servir

ID = '11111111-2222-4333-8444-555555555555'
EMPRESA = {'id': ID, 'nome_principal': '<img src=x onerror="window.__pego=1"> PADARIA DO TESTE LTDA', 'nome_fantasia': None, 'documento': '12345678000190',
           'tipo_pessoa': 'PJ', 'status': 'ativo', 'regime': 'simples', 'regime_tributario': 'simples', 'cidade': 'Três Coroas', 'uf': 'RS'}
SEMEAR = """
(() => {
  const E = %s;
  let db;
  Object.defineProperty(window, '__mockDb', { configurable: true, get() { return db; }, set(v) { db = v; v.clientes.push(E); } });
})();
""" % json.dumps(EMPRESA, ensure_ascii=False)
TOUR = "(() => { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).startsWith('mr_tour_') ? 'ok' : g.call(this, k); }; })()"
FIXAS = 'mr_fixas:financeiro@macedoereis.com.br'
RECENTES = 'mr_recentes:financeiro@macedoereis.com.br'

falhas = 0
def ok(cond, msg):
    global falhas
    print(('  ✓ ' if cond else '  ✗ ') + msg)
    if not cond: falhas += 1

def contexto(b, largura=1366, altura=900, tema='escuro', erros=None, antes=None):
    cx = b.new_context(viewport={'width': largura, 'height': altura}, timezone_id='America/Sao_Paulo')
    cx.add_init_script(TOUR); cx.add_init_script(SEMEAR)
    cx.add_init_script(f"try {{ localStorage.setItem('mr_tema', '{tema}') }} catch (e) {{}}")
    if antes: cx.add_init_script(antes)
    cx.route('**/cdnjs.cloudflare.com/**', lambda r: r.abort())
    if erros is not None: cx.on('page', lambda p: p.on('pageerror', lambda e: erros.append(f'{p.url}: {e}')))
    return cx

def abrir(cx, base, url, esperar=None):
    p = cx.new_page()
    p.clock.set_fixed_time('2026-12-20T18:00:00Z')
    p.goto(base + url)
    if esperar: p.wait_for_selector(esperar, timeout=8000)
    p.wait_for_timeout(300)
    return p

def faixa(p):
    """[(rótulo, ...)] na ordem da faixa: os títulos como ('t', texto) e as pílulas como ('i', caminho, nome, fixada?, pressionado, title do alfinete)"""
    return p.evaluate("""() => [...document.querySelectorAll('#pnRecentes > :not(.rec-quebra)')].map(e => e.classList.contains('rec-faixa-t') ? ['t', e.textContent]
      : ['i', (() => { const u = new URL(e.querySelector('a.rec-chip').href); return u.pathname.replace(/^\//, '') + u.search; })(),
         e.querySelector('.rec-chip-n').textContent, e.classList.contains('fixa'), e.querySelector('button.rec-fixar').getAttribute('aria-pressed'),
         e.querySelector('button.rec-fixar').title, e.querySelector('button.rec-fixar').disabled])""")

def guardadas(p):
    return json.loads(p.evaluate(f'() => localStorage.getItem({json.dumps(FIXAS)})') or '[]')

def opcoes(p):
    return p.eval_on_selector_all('#buLista .bu-op', 'els => els.map(a => [a.querySelector(".bu-n").textContent, (a.querySelector(".bu-d") || {}).textContent || ""])')

def grupos(p):
    return p.eval_on_selector_all('#buLista .bu-gt', 'els => els.map(e => e.textContent)')

def buscar(p, texto):
    if p.is_visible('#buBusca'): p.keyboard.press('Escape'); p.wait_for_timeout(80)
    p.keyboard.press('Control+k'); p.wait_for_selector('#buBusca', state='visible', timeout=4000)
    p.fill('#buBusca', texto); p.wait_for_timeout(150)

def main():
    from playwright.sync_api import sync_playwright
    montar_site()
    srv, porta = servir(); base = f'http://127.0.0.1:{porta}/'
    erros = []
    with sync_playwright() as pw:
        b = pw.chromium.launch()

        print('1. O Painel com telas abertas')
        cx = contexto(b, erros=erros)
        q = abrir(cx, base, f'clientes/editar.html?id={ID}', '#pageTitle'); q.wait_for_function("() => document.getElementById('pageTitle').textContent.includes('PADARIA')", timeout=8000); q.wait_for_timeout(400); q.close()
        for url in ('dp-folha.html', 'fiscal-destda.html', 'integracao-dominio.html'):
            q = abrir(cx, base, url); q.close()
        p = abrir(cx, base, 'index.html', '#pnRecentes .rec-chip')
        f = faixa(p)
        ok(f[0] == ['t', 'Recentes'] and [x[1] for x in f[1:]] == ['integracao-dominio.html', 'fiscal-destda.html', 'dp-folha.html', f'clientes/editar.html?id={ID}'],
           f'sem nada fixado: "Recentes" e as 4 abertas por último ({[x[1] if x[0] == "i" else x for x in f]})')
        ok(all(x[3] is False and x[4] == 'false' and x[5] == 'Fixar no Painel' and not x[6] for x in f[1:]), 'cada pílula com o alfinete, não pressionado ("Fixar no Painel")')
        lbl = p.get_attribute('#pnRecentes .rec-pilula >> nth=1 >> button.rec-fixar', 'aria-label')
        ok(lbl == 'Fixar no Painel: Conferência SEDIF/DeSTDA', f'o alfinete diz de quem é ({lbl!r})')

        print('2. O alfinete fixa')
        p.click('#pnRecentes button.rec-fixar[data-fixar="fiscal-destda.html"]')
        p.wait_for_timeout(100)
        f = faixa(p)
        ok(f[0] == ['t', 'Fixadas'] and f[1][1] == 'fiscal-destda.html' and f[1][3] is True and f[1][4] == 'true' and f[1][5] == 'Tirar do Painel',
           f'a Conferência SEDIF/DeSTDA vai pra "Fixadas", no começo, com o alfinete pressionado ({f[:2]})')
        ok(f[2] == ['t', 'Recentes'] and [x[1] for x in f[3:]] == ['integracao-dominio.html', 'dp-folha.html', f'clientes/editar.html?id={ID}'],
           f'e sai das recentes, que seguem com as outras ({[x[1] if x[0] == "i" else x[1] for x in f]})')
        ativo = p.evaluate('() => [document.activeElement.className, document.activeElement.dataset.fixar]')
        ok(ativo == ['rec-fixar', 'fiscal-destda.html'], f'o foco segue no alfinete dela ({ativo})')
        linha = p.evaluate("""() => { const t = [...document.querySelectorAll('#pnRecentes .rec-faixa-t')], i = document.querySelector('#pnRecentes .rec-pilula.fixa');
          return [Math.round(t[0].getBoundingClientRect().top), Math.round(t[1].getBoundingClientRect().top), Math.round(t[1].getBoundingClientRect().left), Math.round(t[0].getBoundingClientRect().left), Math.round(i.getBoundingClientRect().bottom)]; }""")
        ok(linha[1] > linha[4] and linha[2] == linha[3], f'as recentes começam noutra linha, alinhadas com as fixadas ({linha})')
        ok(guardadas(p) == [{'p': 'fiscal-destda.html'}], f'fica guardada neste navegador ({guardadas(p)})')
        titulo = p.get_attribute('#pnRecentes .rec-pilula.fixa a.rec-chip', 'title')
        ok(titulo == 'Fixada no Painel', f'a pílula fixada diz que é fixada, sem a hora ({titulo!r})')
        p.reload(); p.wait_for_selector('#pnRecentes .rec-pilula.fixa', timeout=8000)
        f = faixa(p)
        ok(f[0] == ['t', 'Fixadas'] and f[1][1] == 'fiscal-destda.html', 'depois de recarregar, igual')

        print('3. A ficha da empresa também')
        p.click(f'#pnRecentes button.rec-fixar[data-fixar="clientes/editar.html?id={ID}"]')
        p.wait_for_timeout(100)
        f = faixa(p)
        fix = [x for x in f if x[0] == 'i' and x[3]]
        ok([x[1] for x in fix] == ['fiscal-destda.html', f'clientes/editar.html?id={ID}'], f'a ficha entra nas fixadas, depois da primeira ({[x[1] for x in fix]})')
        ok(fix[1][2] == EMPRESA['nome_principal'] and p.evaluate('() => window.__pego === undefined'), 'o nome com HTML entra como texto')
        ok(guardadas(p)[1] == {'p': 'clientes/editar.html', 'id': ID, 'nome': EMPRESA['nome_principal']}, f'guardada com o id e o nome ({guardadas(p)[1:]})')

        print('4. Pelo teclado')
        p.focus('#pnRecentes button.rec-fixar[data-fixar="fiscal-destda.html"]')
        p.keyboard.press('Enter'); p.wait_for_timeout(100)
        f = faixa(p)
        item = [x for x in f if x[0] == 'i' and x[1] == 'fiscal-destda.html']
        ativo = p.evaluate('() => [document.activeElement.className, document.activeElement.dataset.fixar, document.activeElement.getAttribute("aria-pressed")]')
        ok(item and item[0][3] is False and ativo == ['rec-fixar', 'fiscal-destda.html', 'false'], f'o Enter no alfinete tira, e o foco fica nela, agora nas recentes ({ativo})')
        ok([x['p'] for x in guardadas(p)] == ['clientes/editar.html'], 'só a ficha segue fixada')
        p.keyboard.press('Shift+Tab')
        ok(p.evaluate('() => document.activeElement.matches("a.rec-chip") && document.activeElement.dataset.chave === "fiscal-destda.html"'), 'o Shift+Tab volta pro link da mesma pílula')

        print('5. A busca geral')
        q = abrir(cx, base, 'dp-folha.html', '.tb-busca')
        buscar(q, 'fixar')
        o = opcoes(q)
        ok(o and o[0] == ['Fixar esta tela no Painel', 'fica no alto do Painel central, até você tirar'], f'"fixar": Fixar esta tela no Painel ({o[:1]})')
        q.keyboard.press('Enter'); q.wait_for_selector('.bu-feito:not([hidden])', timeout=4000)
        ok(q.inner_text('.bu-feito').strip() == 'Tela fixada no Painel central.' and [x['p'] for x in guardadas(q)] == ['clientes/editar.html', 'dp-folha.html'],
           f'o Enter fixa e avisa ({q.inner_text(".bu-feito").strip()!r}, {[x["p"] for x in guardadas(q)]})')
        buscar(q, 'painel')
        o = opcoes(q)
        ok(any(x[0] == 'Tirar esta tela do Painel' and x[1] == 'sai das fixadas do Painel central' for x in o), f'depois, "Tirar esta tela do Painel" ({o})')
        buscar(q, '')
        g = grupos(q); o = opcoes(q)
        ok(g[:1] == ['Fixadas'] and o[0][0] == EMPRESA['nome_principal'] and o[0][1] == 'Ficha da empresa' and not any(x[0] == 'Recibos dos frios' for x in o),
           f'sem nada digitado, as fixadas primeiro, sem a tela de agora ({g}, {o[:2]})')
        q.keyboard.press('Escape'); q.close()
        q = abrir(cx, base, 'agenda.html', '.tb-busca')
        buscar(q, 'fixar')
        ok(not any(x[0].startswith('Fixar') for x in opcoes(q)), 'a Agenda (já está no Painel) não tem a ação')
        q.keyboard.press('Escape'); q.close()
        q = abrir(cx, base, f'clientes/editar.html?id={ID}', '#pageTitle'); q.wait_for_function("() => document.getElementById('pageTitle').textContent.includes('PADARIA')", timeout=8000)
        buscar(q, 'fixar')
        o = opcoes(q)
        ok(o and o[0][0] == 'Tirar esta empresa do Painel', f'na ficha fixada: Tirar esta empresa do Painel ({o[:1]})')
        q.keyboard.press('Escape'); q.close()

        print('6. Outra aba fixou')
        p.reload(); p.wait_for_selector('#pnRecentes .rec-pilula', timeout=8000)
        antes = [x[1] for x in faixa(p) if x[0] == 'i' and x[3]]
        q = abrir(cx, base, 'integracao-receita.html', '.tb-busca')
        buscar(q, 'fixar'); q.keyboard.press('Enter'); q.wait_for_selector('.bu-feito:not([hidden])', timeout=4000)
        p.wait_for_timeout(300)
        depois = [x[1] for x in faixa(p) if x[0] == 'i' and x[3]]
        ok(depois == antes + ['integracao-receita.html'], f'o Painel aberto na outra aba acompanha ({antes} → {depois})')
        q.close(); p.close(); cx.close()

        print('7. Com 6 fixadas')
        seis = [{'p': h} for h in ('dp-tarefas.html', 'dp-admissoes.html', 'dp-rescisoes.html', 'fiscal-tarefas.html', 'fiscal-obrigacoes.html', 'financeiro-boletos.html')]
        cx = contexto(b, erros=erros, antes=f"try {{ if (!sessionStorage.getItem('semeado')) {{ localStorage.setItem({json.dumps(FIXAS)}, {json.dumps(json.dumps(seis))}); localStorage.setItem({json.dumps(RECENTES)}, JSON.stringify([{{ p: 'dp-folha.html', em: Date.now() }}])); sessionStorage.setItem('semeado', '1'); }} }} catch (e) {{}}")
        p = abrir(cx, base, 'index.html', '#pnRecentes .rec-pilula')
        f = faixa(p)
        rec = [x for x in f if x[0] == 'i' and not x[3]]
        ok(len([x for x in f if x[0] == 'i' and x[3]]) == 6 and rec and rec[0][1] == 'dp-folha.html' and rec[0][6] is True and 'Já são 6 fixadas' in rec[0][5],
           f'as 6 fixadas; o alfinete da recente desligado, dizendo por quê ({rec[:1]})')
        p.close()
        q = abrir(cx, base, 'dp-folha.html', '.tb-busca')
        buscar(q, 'fixar')
        o = opcoes(q)
        ok(o and o[0][0] == 'Fixar esta tela no Painel' and 'já são 6 fixadas' in o[0][1], f'a busca diz que falta tirar uma ({o[:1]})')
        q.keyboard.press('Enter'); q.wait_for_selector('.bu-feito:not([hidden])', timeout=4000)
        ok(q.inner_text('.bu-feito').strip() == 'Já são 6 fixadas no Painel. Tire uma lá pra fixar esta tela.' and len(guardadas(q)) == 6, 'e o Enter avisa, sem fixar')
        q.close(); cx.close()

        print('8. O celular')
        for tema in ('escuro', 'claro'):
            for largura in (390, 360):
                cx = contexto(b, largura=largura, altura=800, tema=tema, erros=erros,
                              antes=f"try {{ localStorage.setItem({json.dumps(FIXAS)}, {json.dumps(json.dumps(seis[:3] + [{'p': 'clientes/editar.html', 'id': ID, 'nome': 'PADARIA DO TESTE COM UM NOME BEM COMPRIDO PRA CORTAR LTDA'}]))}); localStorage.setItem({json.dumps(RECENTES)}, JSON.stringify([{{ p: 'dp-folha.html', em: Date.now() }}, {{ p: 'fiscal-destda.html', em: Date.now() - 1000 }}])) }} catch (e) {{}}")
                p = abrir(cx, base, 'index.html', '#pnRecentes .rec-pilula')
                larg = p.evaluate('() => [document.documentElement.scrollWidth, innerWidth, Math.max(...[...document.querySelectorAll("#pnRecentes .rec-pilula")].map(e => e.getBoundingClientRect().right))]')
                ok(larg[0] <= larg[1] and larg[2] <= larg[1], f'{tema}, {largura}px: nada passa da largura ({larg})')
                if tema == 'claro' and largura == 390:
                    pin = p.evaluate("() => { const b = document.querySelector('#pnRecentes .rec-pilula.fixa button.rec-fixar'); return [getComputedStyle(b).color, getComputedStyle(b.querySelector('svg')).fill]; }")
                    ok(pin[0] == pin[1], f'o alfinete da fixada cheio, na cor dele ({pin})')
                p.close(); cx.close()

        b.close()
    srv.shutdown()
    ok(not erros, 'nenhum erro de JavaScript' + ('' if not erros else ': ' + ' | '.join(erros[:4])))
    print('\nResultado:', 'TUDO OK' if not falhas else f'{falhas} FALHA(S)')
    sys.exit(1 if falhas else 0)

if __name__ == '__main__':
    main()
