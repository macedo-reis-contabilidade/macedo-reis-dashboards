"""O nome de quem entrou no alto de todas as telas (20/12/2026, assets/js/nome-da-conta.js).

As contas do escritório são de setor (fiscal@, financeiro@…) e nenhuma tem o full_name no cadastro do login: a barra do
alto da maior parte das telas mostrava "fiscal", "financeiro", e a Agenda, "Thalia". O getCurrentUser passou a trazer o
nome da equipe pelo e-mail. Sem login e sem banco (o mock do conferir.py, sem o full_name, como as contas de verdade).

    python tests/harness/nome-no-alto.py               # todas as telas
    python tests/harness/nome-no-alto.py dp.html       # só as que você disser

Confere, em cada tela com a barra do alto (as da raiz e as de clientes/), entrando como a Thalia: o nome no alto é
"Thalia" e a inicial, "T" — fora o Reuniões, congelado, que pergunta quem entrou do jeito antigo. E nenhum erro de
JavaScript. Termina com código 1 se alguma checagem falhar. Tela nova entra sozinha.
Pré-requisito: pip install playwright e python -m playwright install chromium
"""
import sys, pathlib
sys.dont_write_bytecode = True
try: sys.stdout.reconfigure(encoding='utf-8')
except Exception: pass
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from conferir import montar_site, servir, RAIZ

THALIA = 'fiscal@macedoereis.com.br'
CONGELADAS = {'comercial-reunioes.html'}   # o Reuniões, aprovado e congelado: segue com o supabase.auth.getUser
TOUR = "(() => { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).startsWith('mr_tour_') ? 'ok' : g.call(this, k); }; })()"

falhas = 0
def ok(cond, msg):
    global falhas
    if not cond:
        print('  ✗ ' + msg); falhas += 1
    return cond

def main():
    from playwright.sync_api import sync_playwright
    telas = [a for a in sys.argv[1:] if not a.startswith('--')]
    if not telas:
        telas = sorted(p.name for p in RAIZ.glob('*.html')) + sorted('clientes/' + p.name for p in (RAIZ / 'clientes').glob('*.html'))
    montar_site()
    srv, porta = servir(); base = f'http://127.0.0.1:{porta}/'
    erros = []
    com_nome = 0
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        ctx = b.new_context(viewport={'width': 1280, 'height': 800})
        ctx.add_init_script(TOUR)
        ctx.add_init_script("window.__mockEmail = '%s'" % THALIA)
        for t in telas:
            p = ctx.new_page()
            p.on('pageerror', lambda e, t=t: erros.append(f'{t}: {e}'))
            p.goto(base + t, wait_until='load')
            try:
                p.wait_for_function("() => { const u = document.getElementById('userName'); return !u || u.textContent.trim() !== 'Carregando…'; }", timeout=4000)
            except Exception:
                pass
            p.wait_for_timeout(300)
            r = p.evaluate("""() => { const u = document.getElementById('userName'), a = document.getElementById('userAvatar');
              return u ? { nome: u.textContent.trim(), inicial: a ? a.textContent.trim() : null } : null; }""")
            if r is not None and t not in CONGELADAS:
                com_nome += 1
                ok(r['nome'] == 'Thalia', f"{t}: o alto mostra {r['nome']!r} no lugar de 'Thalia'")
                if r['inicial'] is not None:
                    ok(r['inicial'] == 'T', f"{t}: a inicial no alto é {r['inicial']!r}, não 'T'")
            p.close()
        ctx.close()
        b.close()
    srv.shutdown()
    ok(not erros, 'nenhum erro de JavaScript' + ('' if not erros else ': ' + ' | '.join(erros[:5])))
    print(f'  {com_nome} telas com a barra do alto conferidas')
    if falhas:
        print(f'\n{falhas} checagem(ns) falharam'); sys.exit(1)
    print('\nTudo certo.')

if __name__ == '__main__':
    main()
