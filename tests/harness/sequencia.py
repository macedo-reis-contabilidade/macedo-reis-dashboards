"""A sequência de dias zerados (20/12/2026, assets/js/sequencia.js): na coluna "Seu dia" da Agenda e no Painel central,
quantos dias seguidos a pessoa zerou o dia. As contas têm teste próprio (tests/sequencia.test.mjs); aqui, as telas.
Sem login e sem banco: o mock do conferir.py, com o relógio parado numa sexta-feira (18/12/2026) e as tarefas dos dias
que passaram inventadas (as do Samuel e as de "Ambos": 14 dias zerados de 16/11 a 03/12, o dia 04/12 com uma concluída
só no dia seguinte, e 9 dias zerados de 07/12 a 17/12 — o dia 09 sem tarefa e o sábado 12 com uma feita no dia).

    python tests/harness/sequencia.py

Confere:
  1. a Agenda do Samuel: "9 dias zerados seguidos", desde 07/12, "Zere hoje e são 10." e o recorde recente (14);
  2. o Painel central: o número "9 dias zerados seguidos", que leva à Agenda, com o porquê no title;
  3. zerar o dia pela Agenda (as duas tarefas e a rotina que faltam): a sequência vai a 10 na hora, sem ler o banco, o fogo
     pula, o "Dia zerado." diz "São 10 dias zerados seguidos." e a carinha comemora com a sequência;
  4. a Thalia: os 4 dias dela, sem o recorde (é o mesmo); no Painel, o número dela;
  5. o Samuel com o filtro na Thalia: a sequência dela, sem "zere" (é de outra pessoa);
  6. a Adaini, sem sequência: o convite ("Comece uma sequência"), o fogo apagado e, no Painel, nenhum número;
  7. as cores leem nos dois temas (o número no champanhe e o texto sobre o fundo do bloco), e no celular nada passa da tela;
e nenhum erro de JavaScript. Termina com código 1 se alguma checagem falhar.
Pré-requisito: pip install playwright e python -m playwright install chromium
"""
import sys, json, pathlib, datetime
sys.dont_write_bytecode = True
try: sys.stdout.reconfigure(encoding='utf-8')
except Exception: pass
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from conferir import montar_site, servir

SAMUEL, THALIA, ADAINI = 'financeiro@macedoereis.com.br', 'fiscal@macedoereis.com.br', 'contabil@macedoereis.com.br'
SEXTA = '2026-12-18T15:00:00'
TOUR = "(() => { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).startsWith('mr_tour_') ? 'ok' : g.call(this, k); }; })()"

def dias(de, ate, pular=()):
    d, fim, out = datetime.date.fromisoformat(de), datetime.date.fromisoformat(ate), []
    while d <= fim:
        if d.weekday() < 5 and d.isoformat() not in pular: out.append(d.isoformat())
        d += datetime.timedelta(days=1)
    return out

# as tarefas dos dias que passaram (a hora da conclusão com o fuso de Brasília escrito)
PASSADAS = []
def P(i, dia, resp, feita_em):
    PASSADAS.append({'id': 'sq%d' % i, 'titulo': 'Tarefa de %s (teste)' % dia, 'setor': 'gestao', 'responsavel': resp, 'prazo': dia, 'status': 'concluida' if feita_em else 'pendente',
                     'prioridade': 'media', 'cliente_id': None, 'proposta_id': None, 'hora': None, 'transicao_id': None, 'posicao': 10, 'clientes': None,
                     'concluida_em': feita_em, 'concluida_por': 'financeiro@macedoereis.com.br' if feita_em else None})
k = 0
for d in dias('2026-11-16', '2026-12-03'):                                   # 14 dias zerados: o recorde recente
    k += 1; P(k, d, 'Samuel' if k % 3 else 'Ambos', d + 'T10:00:00-03:00')
k += 1; P(k, '2026-12-04', 'Samuel', '2026-12-05T09:00:00-03:00')           # concluída só no dia seguinte: quebra
for d in dias('2026-12-07', '2026-12-17', pular={'2026-12-09'}) + ['2026-12-12']:   # 9 dias zerados (o 09 sem tarefa, o sábado 12 com)
    k += 1; P(k, d, 'Ambos' if d == '2026-12-15' else 'Samuel', d + 'T16:30:00-03:00')
for d in ['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17']:          # os 4 da Thalia
    k += 1; P(k, d, 'Thalia', d + 'T11:00:00-03:00')

SEMEAR = """
(() => {
  const PASSADAS = %s;
  let db;
  Object.defineProperty(window, '__mockDb', { configurable: true, get() { return db; }, set(v) {
    db = v;
    // as atrasadas de sempre do Samuel (de 3 e de 10 dias atrás) quebrariam a sequência dele: fora
    v.tarefas = v.tarefas.filter(t => t.id !== 't10' && t.id !== 't11').concat(PASSADAS.map(t => ({ ...t })));
  } });
  window.__eventos = [];
  window.addEventListener('mr:comemorar', e => window.__eventos.push(e.detail));
})();
""" % json.dumps(PASSADAS, ensure_ascii=False)

falhas = 0
def ok(cond, msg):
    global falhas
    print(('  ✓ ' if cond else '  ✗ ') + msg)
    if not cond: falhas += 1

BLOCO = """() => {
  const b = document.querySelector('#sdDia .sd-seq');
  if (!b) return null;
  const t = s => { const e = b.querySelector(s); return e ? e.textContent.replace(/\\s+/g, ' ').trim() : null; };
  return { n: t('.sd-seq-n'), num: t('.sd-seq-n b'), d: t('.sd-seq-d'), rotulo: b.getAttribute('aria-label'), title: b.getAttribute('title'),
    off: b.classList.contains('off'), pulo: b.classList.contains('pulo'), dentro: !!b.closest('.sd-semana') };
}"""
# o contraste de verdade do número (no champanhe) e do texto, sobre o fundo do bloco (que tem transparência), sobre o da coluna
CORES = """() => {
  const ler = c => { const n = c.match(/-?[\\d.]+(?:e-?\\d+)?/g).map(Number), k = /^color\\(/.test(c) ? 1 : 255; return { r: n[0] / k, g: n[1] / k, b: n[2] / k, a: n[3] == null ? 1 : n[3] }; };
  const sobre = (f, b) => ({ r: f.r * f.a + b.r * (1 - f.a), g: f.g * f.a + b.g * (1 - f.a), b: f.b * f.a + b.b * (1 - f.a), a: 1 });
  const lum = c => { const [r, g, b] = [c.r, c.g, c.b].map(x => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const ct = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  const cs = (el, prop) => ler(getComputedStyle(el)[prop]);
  const bloco = document.querySelector('#sdDia .sd-seq'), col = document.getElementById('sdDia');
  const fundo = sobre(cs(bloco, 'backgroundColor'), sobre(cs(col, 'backgroundColor'), cs(document.body, 'backgroundColor')));
  return { tema: document.documentElement.dataset.theme || 'dark', num: ct(cs(bloco.querySelector('.sd-seq-n b'), 'color'), fundo),
    texto: ct(cs(bloco.querySelector('.sd-seq-n'), 'color'), fundo), detalhe: ct(cs(bloco.querySelector('.sd-seq-d'), 'color'), fundo) };
}"""

def main():
    from playwright.sync_api import sync_playwright
    montar_site()
    srv, porta = servir(); base = f'http://127.0.0.1:{porta}/'
    erros = []
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        def pagina(email=SAMUEL, largura=1440, altura=1000):
            p = b.new_page(viewport={'width': largura, 'height': altura})
            p.clock.set_fixed_time(SEXTA)
            p.add_init_script(TOUR)
            p.add_init_script("window.__mockEmail = '%s'" % email)
            p.add_init_script(SEMEAR)
            p.on('pageerror', lambda e: erros.append(str(e)))
            return p
        def agenda(p):
            p.goto(base + 'agenda.html')
            p.wait_for_selector('#sdDia .sd-seq', timeout=10000)
            return p.evaluate(BLOCO)
        def painel(p):
            p.goto(base + 'index.html')
            p.wait_for_function("() => !document.getElementById('pnChips').classList.contains('is-lendo')", timeout=8000)
            p.wait_for_timeout(900)   # a sequência chega depois dos outros números
            return p.evaluate("() => { const c = document.getElementById('pnSeq'); return c ? { texto: c.textContent.replace(/\\s+/g, ' ').trim(), b: c.querySelector('b').textContent, href: c.getAttribute('href'), title: c.title, ultimo: c === document.querySelector('#pnChips .pn-chip:last-child') } : null; }")

        print('1. A Agenda do Samuel')
        p = pagina()
        s = agenda(p)
        ok(s and s['num'] == '9' and s['n'] == '9 dias zerados seguidos', f'"9 dias zerados seguidos" ({s and s["n"]})')
        ok(s and s['d'] == 'Zere hoje e são 10. Seu recorde recente: 14 dias.', f'o que falta pra 10 e o recorde recente ({s and s["d"]})')
        ok(s and s['title'] == 'Desde 07/12.' and s['rotulo'].startswith('Sequência: 9 dias zerados seguidos, desde 07/12.'), f'o desde, no title e pro leitor de tela ({s and s["rotulo"]})')
        ok(s and s['dentro'] and not s['off'] and not s['pulo'], 'embaixo dos dias da semana, aceso, sem pular ao abrir')

        print('2. O Painel central')
        c = painel(p)
        ok(c and c['texto'] == '9 dias zerados seguidos' and c['b'] == '9' and c['href'] == 'agenda.html', f'o número "9 dias zerados seguidos", que leva à Agenda ({c})')
        ok(c and c['title'] == 'Desde 07/12. Zere hoje e são 10. Seu recorde recente: 14 dias.' and c['ultimo'], f'com o porquê no title, depois dos outros números ({c and c["title"]})')

        print('3. Zerar o dia pela Agenda')
        agenda(p)
        for tid in ['t31', 't32']:
            p.wait_for_selector(f'[data-concluir="{tid}"]', timeout=6000)
            p.click(f'[data-concluir="{tid}"] >> nth=0')
            p.wait_for_function(f"() => !document.querySelector('[data-concluir=\"{tid}\"]')", timeout=6000)
        s = p.evaluate(BLOCO)
        ok(s and s['num'] == '9' and s['d'].startswith('Zere hoje e são 10.'), f'as tarefas feitas, falta a rotina: ainda 9 ({s and s["d"]})')
        p.click('#sdRotinas .ag-rot-check[data-rotid="r3"]')
        p.wait_for_selector('#agConteudo .ag-zerado', timeout=6000)
        s = p.evaluate(BLOCO)
        ok(s and s['num'] == '10' and s['d'] == 'Hoje entrou na conta. Seu recorde recente: 14 dias.' and s['pulo'], f'na hora: 10, "Hoje entrou na conta." e o fogo pula ({s})')
        z = ' '.join(p.text_content('.ag-zerado p').split())
        ok(z.startswith('Tudo o que era de hoje está feito. São 10 dias zerados seguidos.'), f'o "Dia zerado." com a sequência ("{z}")')
        ev = p.evaluate('() => window.__eventos')
        ok(len(ev) == 1 and 'São 10 dias zerados seguidos.' in ev[0].get('texto', ''), f'a carinha comemora com a sequência ({ev})')
        p.select_option('#fSetor', 'fiscal'); p.select_option('#fSetor', '')   # a tela se desenha de novo
        s = p.evaluate(BLOCO)
        ok(s and s['num'] == '10' and not s['pulo'], 'o fogo pula uma vez só (o desenho seguinte não pula de novo)')
        p.close()

        print('4. A Thalia')
        p = pagina(THALIA)
        s = agenda(p)
        ok(s and s['n'] == '4 dias zerados seguidos' and s['d'] == 'Zere hoje e são 5.', f'os 4 dias dela, sem o recorde (é o mesmo) ({s})')
        c = painel(p)
        ok(c and c['texto'] == '4 dias zerados seguidos' and c['title'] == 'Desde 14/12. Zere hoje e são 5.', f'no Painel, o dela ({c})')
        p.close()

        print('5. O Samuel com o filtro na Thalia')
        p = pagina()
        agenda(p)
        p.select_option('#fResp', 'Thalia')
        p.wait_for_function("() => { const e = document.querySelector('#sdDia .sd-seq-n'); return e && e.textContent.includes('4 dias'); }", timeout=6000)
        s = p.evaluate(BLOCO)
        ok(s and s['d'] == 'Zerando hoje, são 5.', f'a sequência dela, sem "zere" ({s and s["d"]})')
        p.select_option('#fResp', 'Samuel')
        p.wait_for_function("() => { const e = document.querySelector('#sdDia .sd-seq-n'); return e && e.textContent.includes('9 dias'); }", timeout=6000)
        ok(True, 'e de volta ao Samuel, a dele')
        p.close()

        print('6. A Adaini, sem sequência')
        p = pagina(ADAINI)
        s = agenda(p)
        ok(s and s['off'] and s['n'] == 'Comece uma sequência' and s['d'] == 'Zere o dia de hoje e ela começa.' and s['num'] is None, f'o convite, com o fogo apagado ({s})')
        c = painel(p)
        ok(c is None, 'no Painel, nenhum número')
        p.close()

        print('7. As cores e o celular')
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
            ok(s and s['num'] == '9' and p.evaluate("() => document.documentElement.scrollWidth <= window.innerWidth")
               and p.evaluate("() => { const b = document.querySelector('#sdDia .sd-seq').getBoundingClientRect(); return b.right <= window.innerWidth && b.left >= 0; }"),
               f'a {largura} px, o bloco cabe e nada passa da tela')
            p.close()
        b.close()
    srv.shutdown()
    ok(not erros, f'nenhum erro de JavaScript ({erros[:3]})')
    print('\n' + ('Tudo certo.' if not falhas else f'{falhas} falha(s).'))
    sys.exit(1 if falhas else 0)

if __name__ == '__main__':
    main()
