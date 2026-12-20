"""
A conexão que cai (assets/js/sem-internet.js, 20/12/2026). Antes, com o computador sem internet, a tela seguia igual e só o
salvar que falhava dizia, em inglês. Agora toda tela com login avisa na hora, embaixo à esquerda, e diz quando a conexão
volta. Sem login e sem banco (o mock do conferir.py); a internet cai pelo Playwright (context.set_offline).

    python tests/harness/sem-internet.py

Confere, no Painel central e na Agenda, no computador (1366 × 768) e no celular (390 × 700):
  1. com a internet, o aviso não aparece;
  2. sem a internet, o aviso aparece ("Sem internet." e "pode não ser gravado"), com o role="status", dentro da tela, sem
     rolagem de lado e sem cobrir o balão do assistente;
  3. com a internet de volta, "A internet voltou." e, depois, o aviso some sozinho;
  4. a internet que cai de novo traz o aviso de novo;
e nenhum erro de JavaScript. Termina com código 1 se alguma checagem falhar.
Pré-requisito: pip install playwright e python -m playwright install chromium
"""
import sys, pathlib
sys.dont_write_bytecode = True
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from conferir import montar_site, servir

falhas = 0
def ok(cond, msg):
    global falhas
    print(('  ✓ ' if cond else '  ✗ ') + msg)
    if not cond: falhas += 1

ESTADO = """() => {
  const el = document.getElementById('mrConexao');
  if (!el) return { existe: false };
  const r = el.getBoundingClientRect();
  const bal = document.querySelector('.as-lancador');
  const b = bal ? bal.getBoundingClientRect() : null;
  const cobre = !!(b && !el.hidden && r.right > b.left && r.left < b.right && r.bottom > b.top && r.top < b.bottom);
  return { existe: true, visivel: !el.hidden && r.width > 0 && r.height > 0, texto: el.textContent, papel: el.getAttribute('role'),
           tipo: el.dataset.tipo || '', dentro: r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight && r.top >= 0,
           deLado: document.documentElement.scrollWidth > document.documentElement.clientWidth, cobre, temBalao: !!bal };
}"""

def main():
    from playwright.sync_api import sync_playwright
    montar_site()
    srv, porta = servir(); base = f'http://127.0.0.1:{porta}/'
    erros = []
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        for nome, vp in (('computador', {'width': 1366, 'height': 768}), ('celular', {'width': 390, 'height': 700})):
            for pagina in ('index.html', 'agenda.html'):
                ctx = b.new_context(viewport=vp)
                ctx.add_init_script("window.__conexaoVoltouMs = 400;")
                ctx.add_init_script("(() => { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).startsWith('mr_tour_') ? 'ok' : g.call(this, k); }; })()")
                p = ctx.new_page()
                p.on('pageerror', lambda e: erros.append(str(e)))
                onde = f'{pagina} ({nome})'
                p.goto(base + pagina)
                p.wait_for_function("() => !!document.getElementById('mrConexao') && !!document.querySelector('.as-lancador')", timeout=8000)
                e = p.evaluate(ESTADO)
                ok(e['existe'] and not e['visivel'], f'1. {onde}: com a internet, o aviso não aparece')

                ctx.set_offline(True)
                p.wait_for_function("() => { const el = document.getElementById('mrConexao'); return el && !el.hidden; }", timeout=4000)
                e = p.evaluate(ESTADO)
                ok('Sem internet.' in e['texto'] and 'pode não ser gravado' in e['texto'] and e['tipo'] == 'sem', f'2. {onde}: sem a internet, o aviso diz ({e["texto"][:70]})')
                ok(e['papel'] == 'status', f'2. {onde}: o aviso é lido pelo leitor de tela (role="status")')
                ok(e['dentro'] and not e['deLado'], f'2. {onde}: o aviso cabe na tela, sem rolagem de lado')
                ok(e['temBalao'] and not e['cobre'], f'2. {onde}: o aviso não cobre o balão do assistente')

                ctx.set_offline(False)
                p.wait_for_function("() => (document.getElementById('mrConexao').textContent || '').includes('A internet voltou')", timeout=4000)
                e = p.evaluate(ESTADO)
                ok(e['visivel'] and e['tipo'] == 'voltou', f'3. {onde}: com a internet de volta, "A internet voltou."')
                p.wait_for_function("() => document.getElementById('mrConexao').hidden", timeout=4000)
                ok(True, f'3. {onde}: o aviso some sozinho depois')

                ctx.set_offline(True)
                p.wait_for_function("() => { const el = document.getElementById('mrConexao'); return el && !el.hidden && el.dataset.tipo === 'sem'; }", timeout=4000)
                ok(True, f'4. {onde}: a internet que cai de novo traz o aviso de novo')
                ctx.set_offline(False)
                ctx.close()
        b.close()
    srv.shutdown()
    ok(not erros, 'nenhum erro de JavaScript' + (': ' + ' | '.join(erros[:3]) if erros else ''))
    print('\n' + ('TUDO OK' if not falhas else f'{falhas} FALHA(S)'))
    sys.exit(1 if falhas else 0)

if __name__ == '__main__':
    main()
