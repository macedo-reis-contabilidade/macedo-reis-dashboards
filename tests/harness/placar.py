"""O placar da semana (20/12/2026, assets/js/placar.js): na coluna "Seu dia" da Agenda (embaixo da sequência) e no anel do
Painel central, quantas tarefas quem entrou concluiu nesta semana e na passada. As contas e os textos têm teste próprio
(tests/placar.test.mjs); aqui, as telas. Sem login e sem banco: o mock do conferir.py, com o relógio parado numa
sexta-feira (18/12/2026) e as conclusões da Thalia inventadas (28 nesta semana, de tarefas da Vitória, e 30 na passada).

    python tests/harness/placar.py

Confere:
  1. a Agenda da Thalia: "28 concluídas nesta semana" e "Faltam 3 pra passar as 30 da semana passada.", embaixo da
     sequência, com o rótulo pro leitor de tela;
  2. concluir pelo círculo sobe na hora (29, 30: "Falta 1…"); a 31ª passa a semana passada: "Mais que as 30…", a taça
     pula e a carinha comemora, uma vez só; o banco confere depois e o número fica; desfazer desce, e concluir de novo
     não comemora outra vez;
  3. a atrasada que era a última: concluída, a carinha diz "Nenhuma atrasada sua…" (e o placar sobe);
  4. o Samuel: o dele (1 concluída), sem a passada; com o filtro na Thalia, nenhum placar (é pessoal); de volta, o dele;
     num dia de outra semana, nenhum;
  5. o Painel central: "28 concluídas nesta semana · 30 na passada" embaixo do anel, e no rótulo do anel;
  6. as cores leem nos dois temas, e no celular nada passa da tela;
e nenhum erro de JavaScript. Termina com código 1 se alguma checagem falhar.
Pré-requisito: pip install playwright e python -m playwright install chromium
"""
import sys, json, pathlib
sys.dont_write_bytecode = True
try: sys.stdout.reconfigure(encoding='utf-8')
except Exception: pass
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from conferir import montar_site, servir

SAMUEL, THALIA = 'financeiro@macedoereis.com.br', 'fiscal@macedoereis.com.br'
SEXTA = '2026-12-18T15:00:00'
TOUR = "(() => { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).startsWith('mr_tour_') ? 'ok' : g.call(this, k); }; })()"

# as conclusões da Thalia (de tarefas da Vitória, de um prazo antigo: não aparecem na Agenda dela), com o fuso escrito
FEITAS = []
def F(i, quando):
    FEITAS.append({'id': 'pl%d' % i, 'titulo': 'Tarefa concluída (teste %d)' % i, 'setor': 'dp', 'responsavel': 'Vitória', 'prazo': '2026-11-02',
                   'status': 'concluida', 'prioridade': 'media', 'cliente_id': None, 'proposta_id': None, 'hora': None, 'transicao_id': None,
                   'posicao': 10, 'clientes': None, 'concluida_em': quando, 'concluida_por': THALIA})
k = 0
for dia, n in [('2026-12-14', 7), ('2026-12-15', 8), ('2026-12-16', 6), ('2026-12-17', 7)]:   # 28 nesta semana
    for _ in range(n):
        k += 1; F(k, dia + 'T%02d:30:00-03:00' % (8 + k % 9))
for dia, n in [('2026-12-07', 6), ('2026-12-08', 6), ('2026-12-09', 6), ('2026-12-10', 6), ('2026-12-11', 5)]:   # 29 na passada
    for _ in range(n):
        k += 1; F(k, dia + 'T%02d:30:00-03:00' % (8 + k % 9))
k += 1; F(k, '2026-12-13T23:59:00-03:00')    # domingo, 23h59: ainda da passada (30)
k += 1; F(k, '2026-12-06T23:59:00-03:00')    # antes da passada: fora
# uma atrasada da Thalia (a única), pro "Nenhuma atrasada sua"
ATRASADA = {'id': 'plAtr', 'titulo': 'Conferir a DCTFWeb (teste)', 'setor': 'fiscal', 'responsavel': 'Thalia', 'prazo': '2026-12-16', 'status': 'pendente',
            'prioridade': 'alta', 'cliente_id': None, 'proposta_id': None, 'hora': None, 'transicao_id': None, 'posicao': 5, 'clientes': None,
            'concluida_em': None, 'concluida_por': None}

def semear(atrasada=False):
    extra = FEITAS + ([ATRASADA] if atrasada else [])
    return """
(() => {
  const EXTRA = %s;
  let db;
  Object.defineProperty(window, '__mockDb', { configurable: true, get() { return db; }, set(v) { db = v; v.tarefas = v.tarefas.concat(EXTRA.map(t => ({ ...t }))); } });
  window.__eventos = [];
  window.addEventListener('mr:comemorar', e => window.__eventos.push(e.detail));
})();
""" % json.dumps(extra, ensure_ascii=False)

falhas = 0
def ok(cond, msg):
    global falhas
    print(('  ✓ ' if cond else '  ✗ ') + msg)
    if not cond: falhas += 1

BLOCO = """() => {
  const b = document.querySelector('#sdDia .sd-placar');
  if (!b) return null;
  const t = s => { const e = b.querySelector(s); return e ? e.textContent.replace(/\\s+/g, ' ').trim() : null; };
  const seq = document.querySelector('#sdDia .sd-seq');
  return { n: t('.sd-placar-n'), num: t('.sd-placar-n b'), d: t('.sd-placar-d'), rotulo: b.getAttribute('aria-label'),
    off: b.classList.contains('off'), passou: b.classList.contains('passou'), pulo: b.classList.contains('pulo'),
    dentro: !!b.closest('.sd-semana'), depoisDaSequencia: !seq || !!(seq.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING) };
}"""
CORES = """() => {
  const ler = c => { const n = c.match(/-?[\\d.]+(?:e-?\\d+)?/g).map(Number), k = /^color\\(/.test(c) ? 1 : 255; return { r: n[0] / k, g: n[1] / k, b: n[2] / k, a: n[3] == null ? 1 : n[3] }; };
  const sobre = (f, b) => ({ r: f.r * f.a + b.r * (1 - f.a), g: f.g * f.a + b.g * (1 - f.a), b: f.b * f.a + b.b * (1 - f.a), a: 1 });
  const lum = c => { const [r, g, b] = [c.r, c.g, c.b].map(x => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const ct = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  const cs = (el, prop) => ler(getComputedStyle(el)[prop]);
  const bloco = document.querySelector('#sdDia .sd-placar'), col = document.getElementById('sdDia');
  const fundo = sobre(cs(bloco, 'backgroundColor'), sobre(cs(col, 'backgroundColor'), cs(document.body, 'backgroundColor')));
  return { tema: document.documentElement.dataset.theme || 'dark', num: ct(cs(bloco.querySelector('.sd-placar-n b'), 'color'), fundo),
    texto: ct(cs(bloco.querySelector('.sd-placar-n'), 'color'), fundo), detalhe: ct(cs(bloco.querySelector('.sd-placar-d'), 'color'), fundo) };
}"""
FESTAS = "() => window.__eventos.map(e => e.texto)"

def main():
    from playwright.sync_api import sync_playwright
    montar_site()
    srv, porta = servir(); base = f'http://127.0.0.1:{porta}/'
    erros = []
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        def pagina(email=THALIA, largura=1440, altura=1000, atrasada=False):
            p = b.new_page(viewport={'width': largura, 'height': altura})
            p.clock.set_fixed_time(SEXTA)
            p.add_init_script(TOUR)
            p.add_init_script("window.__mockEmail = '%s'" % email)
            p.add_init_script(semear(atrasada))
            p.on('pageerror', lambda e: erros.append(str(e)))
            return p
        def agenda(p):
            p.goto(base + 'agenda.html')
            p.wait_for_selector('#sdDia .sd-placar', timeout=10000)
            return p.evaluate(BLOCO)
        def esperar_num(p, n):
            p.wait_for_function("n => { const e = document.querySelector('#sdDia .sd-placar-n b'); return e && e.textContent === String(n); }", arg=n, timeout=6000)
            return p.evaluate(BLOCO)
        def concluir(p, tid):
            p.wait_for_selector(f'[data-concluir="{tid}"]', timeout=6000)
            p.click(f'[data-concluir="{tid}"] >> nth=0')
            p.wait_for_function(f"() => !document.querySelector('[data-concluir=\"{tid}\"]')", timeout=6000)

        print('1. A Agenda da Thalia')
        p = pagina()
        s = agenda(p)
        ok(s and s['num'] == '28' and s['n'] == '28 concluídas nesta semana', f'"28 concluídas nesta semana" ({s and s["n"]})')
        ok(s and s['d'] == 'Faltam 3 pra passar as 30 da semana passada.', f'o que falta pra passar a passada (o domingo 23h59 conta nela) ({s and s["d"]})')
        ok(s and s['rotulo'] == 'Placar da semana: 28 concluídas nesta semana. Faltam 3 pra passar as 30 da semana passada.', f'o rótulo pro leitor de tela ({s and s["rotulo"]})')
        ok(s and s['dentro'] and s['depoisDaSequencia'] and not s['off'] and not s['passou'] and not s['pulo'], 'embaixo da sequência, aceso, sem pular ao abrir')

        print('2. Concluir pelo círculo')
        concluir(p, 't1')
        s = esperar_num(p, 29)
        ok(s['d'] == 'Faltam 2 pra passar as 30 da semana passada.', f'29 na hora ({s["d"]})')
        concluir(p, 't61')
        s = esperar_num(p, 30)
        ok(s['d'] == 'Falta 1 pra passar as 30 da semana passada.', f'30: "Falta 1" ({s["d"]})')
        ok(not p.evaluate(FESTAS), 'chegar à passada ainda não comemora')
        concluir(p, 't63')
        s = esperar_num(p, 31)
        ok(s['d'] == 'Mais que as 30 da semana passada.' and s['passou'] and s['pulo'], f'31: "Mais que as 30…", e a taça pula ({s})')
        festas = p.evaluate(FESTAS)
        ok(festas == ['Nesta semana já são 31 concluídas, mais que as 30 da passada.'], f'a carinha comemora ({festas})')
        p.wait_for_timeout(2400)   # o banco confere (1,5 s depois do último clique)
        s = p.evaluate(BLOCO)
        ok(s['num'] == '31' and not s['pulo'], f'depois da conferência do banco, segue 31, sem pular de novo ({s["num"]})')
        p.click('#agToastDesf')
        s = esperar_num(p, 30)
        ok(s['d'] == 'Falta 1 pra passar as 30 da semana passada.' and not s['passou'], f'desfazer desce na hora ({s["d"]})')
        concluir(p, 't63')
        s = esperar_num(p, 31)
        ok(len(p.evaluate(FESTAS)) == 1, 'concluir de novo não comemora outra vez')
        p.close()

        print('3. A última atrasada')
        p = pagina(atrasada=True)
        agenda(p)
        ok(p.evaluate("() => /1 atrasada sua/.test(document.getElementById('sdAtras').textContent)"), 'a Thalia tem 1 atrasada')
        p.click('#agSemana [data-sddia="2026-12-16"]')
        concluir(p, 'plAtr')
        p.wait_for_function("() => window.__eventos.length > 0", timeout=6000)
        festas = p.evaluate(FESTAS)
        ok(festas == ['Nenhuma atrasada sua: tudo o que tinha vencido está feito.'], f'a carinha diz que as atrasadas acabaram ({festas})')
        s = esperar_num(p, 29)
        ok(s is not None, 'e o placar sobe (29)')
        p.close()

        print('4. O Samuel')
        p = pagina(SAMUEL)
        s = agenda(p)
        ok(s and s['n'] == '1 concluída nesta semana' and s['d'] is None, f'o dele: 1, sem a passada ({s})')
        p.select_option('#fResp', 'Thalia')
        p.wait_for_function("() => !document.querySelector('#sdDia .sd-placar')", timeout=6000)
        ok(True, 'com o filtro na Thalia, nenhum placar (é pessoal)')
        p.select_option('#fResp', '')
        p.wait_for_selector('#sdDia .sd-placar', timeout=6000)
        ok(p.evaluate(BLOCO)['num'] == '1', 'sem o filtro, o dele de novo')
        for _ in range(3): p.click('#agNext')   # sexta → segunda da semana que vem
        p.wait_for_function("() => document.querySelector('#sdDia') && !document.querySelector('#sdDia .sd-placar')", timeout=6000)
        ok(True, 'num dia de outra semana, nenhum')
        p.close()

        print('5. O Painel central')
        p = pagina()
        p.goto(base + 'index.html')
        p.wait_for_function("() => { const w = document.getElementById('pnAnelW'); return w && !w.hidden; }", timeout=8000)
        w = p.evaluate("() => ({ t: document.getElementById('pnAnelW').textContent, rot: document.getElementById('pnAnel').getAttribute('aria-label') })")
        ok(w['t'] == '28 concluídas nesta semana · 30 na passada', f'embaixo do anel ({w["t"]})')
        ok('28 concluídas nesta semana · 30 na passada.' in w['rot'], f'e no rótulo do anel ({w["rot"]})')
        p.close()

        print('6. As cores e o celular')
        p = pagina()
        agenda(p)
        esc = p.evaluate(CORES)
        ok(esc['tema'] != 'light' and min(esc['num'], esc['texto'], esc['detalhe']) >= 4.5, f'no escuro, o número e o texto leem ({esc["num"]:.1f}, {esc["texto"]:.1f}, {esc["detalhe"]:.1f})')
        p.evaluate("() => localStorage.setItem('mr_tema', 'claro')")
        agenda(p)
        cla = p.evaluate(CORES)
        ok(cla['tema'] == 'light' and min(cla['num'], cla['texto'], cla['detalhe']) >= 4.5, f'no claro também ({cla["num"]:.1f}, {cla["texto"]:.1f}, {cla["detalhe"]:.1f})')
        p.evaluate("() => localStorage.removeItem('mr_tema')")
        p.close()
        for largura in (390, 360):
            p = pagina(largura=largura, altura=800)
            s = agenda(p)
            ok(s and s['num'] == '28' and p.evaluate("() => document.documentElement.scrollWidth <= window.innerWidth")
               and p.evaluate("() => { const b = document.querySelector('#sdDia .sd-placar').getBoundingClientRect(); return b.right <= window.innerWidth && b.left >= 0; }"),
               f'a {largura} px, o bloco cabe e nada passa da tela')
            p.close()
        b.close()
    srv.shutdown()
    ok(not erros, f'nenhum erro de JavaScript ({erros[:3]})')
    print('\n' + ('Tudo certo.' if not falhas else f'{falhas} falha(s).'))
    sys.exit(1 if falhas else 0)

if __name__ == '__main__':
    main()
