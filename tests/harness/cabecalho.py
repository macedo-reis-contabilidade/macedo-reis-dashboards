"""O cabeçalho mais baixo (20/12/2026, assets/js/cabecalho.js): depois dos primeiros dias em que a pessoa abre uma tela,
a descrição dela recolhe e o título ganha o "Sobre esta tela", que a abre e a fecha. A contagem tem teste próprio
(tests/cabecalho.test.mjs); aqui, as telas. Sem login e sem banco: o mock do conferir.py, com o relógio parado.

    python tests/harness/cabecalho.py

Confere:
  1. os Boletos, aberto em quatro dias diferentes (o relógio andando, o mesmo navegador): nos três primeiros, a descrição
     à vista e sem o botão (duas vezes no mesmo dia contam um); no quarto, a descrição recolhe, o botão fica ao lado do
     título (o h1 com o mesmo texto) e a grade sobe;
  2. o "Sobre esta tela": o clique e o Enter abrem e fecham, com o aria-expanded e o aria-controls certos, e o leitor de
     tela lê o nome do botão;
  3. outra pessoa no mesmo navegador começa do zero, e a tela que a Thalia abre pela primeira vez segue aberta;
  4. a descrição com id (a da Reforma, que a tela escreve) fica sempre à vista;
  5. a tela que desenha o cabeçalho depois (o 13º salário, as Integrações) também recolhe, e no perfil das Integrações
     o botão some junto com o título;
  6. o botão lê nos dois temas (o "i" sobre o fundo, 3:1 ou mais), e a 390 e a 360 px ele fica ao lado do título, sem
     nada passar da tela;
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
TOUR = "(() => { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).startsWith('mr_tour_') ? 'ok' : g.call(this, k); }; })()"

falhas = 0
def ok(cond, msg):
    global falhas
    print(('  ✓ ' if cond else '  ✗ ') + msg)
    if not cond: falhas += 1

# o cabeçalho como está: a descrição, o botão, o título e onde começa o que vem depois dele
CAB = """() => {
  const c = document.querySelector('.page-header');
  if (!c) return null;
  const h1 = c.querySelector('h1'), p = c.querySelector('.ph-desc') || (h1 && h1.nextElementSibling), b = c.querySelector('.ph-sobre');
  const prox = c.nextElementSibling, r = el => el ? el.getBoundingClientRect() : null;
  const rh = r(h1), rb = r(b);
  return {
    h1: h1 ? h1.textContent.trim() : null,
    desc: p && p.tagName === 'P' ? { visivel: !!(p.offsetWidth || p.offsetHeight), id: p.id, texto: p.textContent.trim().slice(0, 40) } : null,
    botao: b ? { expandido: b.getAttribute('aria-expanded'), controla: b.getAttribute('aria-controls'), nome: b.getAttribute('aria-label'),
      visivel: !!(b.offsetWidth || b.offsetHeight), logoDepoisDoH1: h1 && h1.nextElementSibling === b,
      aoLado: !!(rh && rb && rb.left >= rh.right - 1 && rb.top < rh.bottom && rb.bottom > rh.top), direita: rb.right } : null,
    recolhido: c.classList.contains('ph-recolhido'),
    abaixo: prox ? Math.round(r(prox).top) : null,
    largura: document.documentElement.scrollWidth, tela: window.innerWidth,
  };
}"""
# o contraste do "i" do botão sobre o fundo dele (as camadas com transparência, até o body)
CONTRASTE = """() => {
  const ler = c => { const n = (c.match(/-?[\\d.]+(?:e-?\\d+)?/g) || [0, 0, 0, 0]).map(Number), k = /^color\\(/.test(c) ? 1 : 255;
    return { r: n[0] / k, g: n[1] / k, b: n[2] / k, a: n[3] == null ? 1 : n[3] }; };
  const sobre = (f, b) => ({ r: f.r * f.a + b.r * (1 - f.a), g: f.g * f.a + b.g * (1 - f.a), b: f.b * f.a + b.b * (1 - f.a), a: 1 });
  const lum = c => { const [r, g, b] = [c.r, c.g, c.b].map(x => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const ct = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  const fundoDe = el => { const camadas = []; for (let e = el; e; e = e.parentElement) camadas.push(ler(getComputedStyle(e).backgroundColor));
    return camadas.reverse().reduce((b, f) => sobre(f, b), { r: 0, g: 0, b: 0, a: 1 }); };
  const b = document.querySelector('.ph-sobre');
  return { tema: document.documentElement.dataset.theme || 'escuro', icone: ct(ler(getComputedStyle(b).color), fundoDe(b)) };
}"""

def guardado(email, tela, dias, ultimo):
    chave = 'mr_cabecalho:' + email
    v = json.dumps({tela: {'d': dias, 'u': ultimo}})
    return "(() => { try { if (!localStorage.getItem(%s)) localStorage.setItem(%s, %s); } catch (e) {} })()" % (json.dumps(chave), json.dumps(chave), json.dumps(v))

def main():
    from playwright.sync_api import sync_playwright
    montar_site()
    srv, porta = servir(); base = f'http://127.0.0.1:{porta}/'
    erros = []
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        def contexto(email, largura=1440, altura=900, quando='2026-12-18T10:00:00', antes=None, tema=None):
            ctx = b.new_context(viewport={'width': largura, 'height': altura})
            p = ctx.new_page()
            p.clock.set_fixed_time(quando)
            p.add_init_script(TOUR)
            p.add_init_script("window.__mockEmail = '%s'" % email)
            if antes: p.add_init_script(antes)
            if tema == 'claro': p.add_init_script("localStorage.setItem('mr_tema', 'claro')")
            p.on('pageerror', lambda e: erros.append(str(e)))
            return ctx, p
        def abrir(p, tela, espera='.page-header h1'):
            p.goto(base + tela)
            p.wait_for_selector(espera, timeout=10000)
            p.wait_for_timeout(150)
            return p.evaluate(CAB)

        print('1. Os Boletos em quatro dias diferentes')
        ctx, p = contexto(SAMUEL, quando='2026-12-15T09:00:00')
        c1 = abrir(p, 'financeiro-boletos.html')
        ok(c1 and c1['desc'] and c1['desc']['visivel'] and not c1['botao'] and not c1['recolhido'], f'1º dia: a descrição à vista, sem o botão ({c1 and c1["desc"]})')
        c1b = abrir(p, 'financeiro-boletos.html')
        ok(c1b['desc']['visivel'] and not c1b['botao'], 'a mesma tela de novo no mesmo dia: segue igual')
        p.clock.set_fixed_time('2026-12-16T09:00:00'); c2 = abrir(p, 'financeiro-boletos.html')
        p.clock.set_fixed_time('2026-12-17T09:00:00'); c3 = abrir(p, 'financeiro-boletos.html')
        ok(c2['desc']['visivel'] and c3['desc']['visivel'] and not c2['botao'] and not c3['botao'], '2º e 3º dias: a descrição segue à vista')
        dias = p.evaluate("() => JSON.parse(localStorage.getItem('mr_cabecalho:%s'))['financeiro-boletos.html']" % SAMUEL)
        ok(dias == {'d': 3, 'u': '2026-12-17'}, f'contou três dias diferentes, não quatro aberturas ({dias})')
        p.clock.set_fixed_time('2026-12-18T09:00:00'); c4 = abrir(p, 'financeiro-boletos.html')
        ok(c4['recolhido'] and c4['desc'] and not c4['desc']['visivel'] and c4['botao'] and c4['botao']['visivel'], f'4º dia: a descrição recolhe e o botão aparece ({c4["desc"]}, {c4["botao"]})')
        ok(c4['h1'] == c1['h1'] == 'Boletos / Honorários', f'o título segue com o mesmo texto ({c4["h1"]!r})')
        ok(c4['botao']['logoDepoisDoH1'] and c4['botao']['aoLado'], 'o botão fica logo depois do título, ao lado dele')
        subiu = (c1['abaixo'] or 0) - (c4['abaixo'] or 0)
        ok(subiu >= 40, f'a grade sobe {subiu} px')

        print('2. O "Sobre esta tela"')
        bt = c4['botao']
        ok(bt['nome'] == 'Sobre esta tela' and bt['expandido'] == 'false' and bt['controla'] == c4['desc']['id'] and bt['controla'], f'o nome, o aria-expanded e o aria-controls ({bt})')
        p.click('.ph-sobre')
        c = p.evaluate(CAB)
        ok(c['desc']['visivel'] and c['botao']['expandido'] == 'true' and c['abaixo'] > c4['abaixo'], 'o clique abre a descrição, e a grade desce de novo')
        p.click('.ph-sobre')
        c = p.evaluate(CAB)
        ok(not c['desc']['visivel'] and c['botao']['expandido'] == 'false', 'o segundo clique fecha')
        p.focus('.ph-sobre'); p.keyboard.press('Enter')
        c = p.evaluate(CAB)
        ok(c['desc']['visivel'] and c['botao']['expandido'] == 'true', 'o Enter abre (é um botão de verdade)')
        p.keyboard.press(' ')
        ok(not p.evaluate(CAB)['desc']['visivel'], 'o espaço fecha')
        papel = p.evaluate("() => { const b = document.querySelector('.ph-sobre'); return b.tagName + ':' + b.type + ':' + (b.textContent.trim() === '' ) + ':' + !!b.querySelector('svg[aria-hidden=\"true\"]'); }")
        ok(papel == 'BUTTON:button:true:true', f'é um <button type="button">, o ícone só enfeite ({papel})')
        ctx.close()

        print('3. Outra pessoa, outra tela')
        ctx, p = contexto(THALIA, antes=guardado(SAMUEL, 'financeiro-boletos.html', 9, '2026-12-10'))
        c = abrir(p, 'financeiro-boletos.html')
        ok(c['desc']['visivel'] and not c['botao'], 'a Thalia no mesmo navegador: a descrição à vista (a contagem do Samuel é dele)')
        ctx.close()
        ctx, p = contexto(SAMUEL, antes=guardado(SAMUEL, 'financeiro-boletos.html', 9, '2026-12-10'))
        c = abrir(p, 'fiscal-destda.html')
        ok(c['desc']['visivel'] and not c['botao'], 'a tela que o Samuel abre pela primeira vez segue aberta')
        ctx.close()

        print('4. A descrição que a tela escreve')
        ctx, p = contexto(SAMUEL, antes=guardado(SAMUEL, 'fiscal-reforma.html', 7, '2026-12-10'))
        c = abrir(p, 'fiscal-reforma.html')
        ok(c['desc'] and c['desc']['id'] == 'rtSub' and c['desc']['visivel'] and not c['botao'], f'a da Reforma (#rtSub) fica à vista ({c["desc"]})')
        dias = p.evaluate("() => JSON.parse(localStorage.getItem('mr_cabecalho:%s'))['fiscal-reforma.html'].d" % SAMUEL)
        ok(dias == 8, f'a visita conta do mesmo jeito ({dias})')
        ctx.close()

        print('5. A tela que desenha o cabeçalho depois')
        ctx, p = contexto(SAMUEL, antes=guardado(SAMUEL, 'dp-decimo-terceiro.html', 3, '2026-12-17'))
        p.goto(base + 'dp-decimo-terceiro.html')
        p.wait_for_selector('.page-header .ph-sobre', timeout=10000)
        c = p.evaluate(CAB)
        ok(c['recolhido'] and not c['desc']['visivel'] and c['botao']['aoLado'], f'o 13º salário: recolhe depois de desenhar ({c["h1"]!r})')
        ctx.close()
        ctx, p = contexto(SAMUEL, antes=guardado(SAMUEL, 'integracao-dominio.html', 5, '2026-12-17'))
        p.goto(base + 'integracao-dominio.html')
        p.wait_for_selector('.page-header .ph-sobre', timeout=10000)
        c = p.evaluate(CAB)
        ok(c['recolhido'] and not c['desc']['visivel'] and c['botao']['visivel'], 'as Integrações: recolhe também')
        p.evaluate("() => document.body.classList.add('ig-no-perfil')")
        visivel = p.evaluate("() => { const b = document.querySelector('.ph-sobre'); return !!(b.offsetWidth || b.offsetHeight); }")
        ok(not visivel, 'no perfil de uma empresa (o título some), o botão some junto')
        ctx.close()

        print('6. Os temas e o celular')
        for tema in ('escuro', 'claro'):
            ctx, p = contexto(SAMUEL, tema=tema, antes=guardado(SAMUEL, 'financeiro-boletos.html', 3, '2026-12-17'))
            abrir(p, 'financeiro-boletos.html', espera='.page-header .ph-sobre')
            r = p.evaluate(CONTRASTE)
            ok(r['icone'] >= 3, f'{tema}: o "i" do botão a {r["icone"]:.1f}:1 sobre o fundo')
            ctx.close()
        for largura in (390, 360):
            for tela in ('financeiro-boletos.html', 'fiscal-destda.html', 'comercial-servicos.html'):
                ctx, p = contexto(SAMUEL, largura=largura, altura=800, antes=guardado(SAMUEL, tela, 3, '2026-12-17'))
                c = abrir(p, tela, espera='.page-header .ph-sobre')
                ok(c['botao']['aoLado'] and c['botao']['direita'] <= largura and c['largura'] <= c['tela'],
                   f'a {largura} px, {tela}: o botão ao lado do título, nada passa da tela ({c["botao"]["direita"]:.0f}/{largura}, {c["largura"]})')
                ctx.close()
        b.close()
    srv.shutdown()
    ok(not erros, 'sem erro de JavaScript' + ('' if not erros else ': ' + ' | '.join(erros[:5])))
    print(('\nTudo certo.' if not falhas else f'\n{falhas} FALHA(S)'))
    sys.exit(1 if falhas else 0)

if __name__ == '__main__':
    main()
