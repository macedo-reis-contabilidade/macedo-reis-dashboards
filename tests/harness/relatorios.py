"""Teste do módulo único de Relatórios (assets/js/relatorios-setor.js) e dos módulos que saíram dos painéis dos setores
— sem login e sem banco (mesmo mock do conferir.py, dados inventados).

    python tests/harness/relatorios.py

Confere, nos temas escuro e claro:
  Relatórios — as 7 telas (comercial, contábil, DP, financeiro, fiscal, IRPF, societário)
    1. o nome do setor aparece no título, no caminho, no <h1> e no cabeçalho de impressão;
    2. a tabela traz só as tarefas do setor (nem uma linha a mais, nem título de outro setor);
    3. setor sem nada registrado mostra o texto do próprio setor ("no comercial", "no DP");
    4. filtrar por situação muda os contadores do topo.
  Os que saíram (15/12/2026, pedido do Samuel): as Sugestões de melhoria (contábil, DP, fiscal) e os Pareceres (DP)
    5. o painel do setor não tem mais o card deles;
    6. o endereço antigo leva pro painel do setor.
Termina com código 1 se alguma checagem falhar. Pré-requisito: pip install playwright e python -m playwright install chromium
"""
import sys, pathlib
sys.dont_write_bytecode = True
try: sys.stdout.reconfigure(encoding='utf-8')   # o ✓/✗ não passa no console padrão do Windows
except Exception: pass
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from conferir import montar_site, servir, FOTOS

# setor -> (nome que aparece na tela, hub, nome no texto de lista vazia)
RELATORIOS = [
    ('comercial',  'Comercial',             'comercial.html',  'comercial'),
    ('contabil',   'Contábil',              'contabil.html',   'contábil'),
    ('dp',         'Departamento Pessoal',  'dp.html',         'DP'),
    ('financeiro', 'Financeiro',            'financeiro.html', 'financeiro'),
    ('fiscal',     'Fiscal',                'fiscal.html',     'fiscal'),
    ('irpf',       'IRPF',                  'irpf.html',       'IRPF'),
    ('societario', 'Societário',            'societario.html', 'societário'),
]
# o endereço antigo -> o painel pra onde ele leva
SAIRAM = [
    ('contabil-sugestoes.html', 'contabil.html'),
    ('dp-sugestoes.html',       'dp.html'),
    ('fiscal-sugestoes.html',   'fiscal.html'),
    ('dp-pareceres.html',       'dp.html'),
]

falhas = 0
def ok(cond, msg):
    global falhas
    print(('  ✓ ' if cond else '  ✗ ') + msg)
    if not cond: falhas += 1

def abrir(b, base, tema, pagina, erros):
    p = b.new_page(viewport={'width': 1400, 'height': 900})
    p.on('pageerror', lambda e: erros.append(f'{tema} {pagina}: {e}'))
    dialogos = []
    p.on('dialog', lambda d: (dialogos.append(d.message), d.accept()))
    p.add_init_script(f"localStorage.setItem('mr_tema', '{tema}'); (() => {{ const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) {{ return String(k).startsWith('mr_tour_') ? 'ok' : g.call(this, k); }}; }})()")
    p.goto(base + pagina); p.wait_for_timeout(1200)
    return p, dialogos

def main():
    from playwright.sync_api import sync_playwright
    montar_site(); FOTOS.mkdir(parents=True, exist_ok=True)
    srv, porta = servir(); base = f'http://127.0.0.1:{porta}/'
    erros = []
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        for tema in ('escuro', 'claro'):
            for setor, nome, hub, vazio in RELATORIOS:
                print(f'[{tema}] Relatórios · {nome}')
                p, _ = abrir(b, base, tema, f'{setor}-relatorios.html', erros)
                ok(nome in p.title(), '1. o nome do setor está no título da aba')
                ok(p.locator(f'.breadcrumb a[href="{hub}"]').inner_text().strip() == nome, '1. caminho aponta pro hub do setor')
                ok(p.locator('h1').inner_text().strip() == nome, '1. <h1> com o nome do setor')
                ok(p.locator('.print-title').text_content().strip() == f'Relatório — {nome}', '1. cabeçalho de impressão do setor')
                minhas = p.evaluate(f"() => window.__mockDb.tarefas.filter(t => t.setor === '{setor}')")
                outras = p.evaluate(f"() => window.__mockDb.tarefas.filter(t => t.setor !== '{setor}').map(t => t.titulo)")
                corpo = p.inner_text('#tbody')
                if minhas:
                    ok(p.locator('#tbody tr').count() == len(minhas), f'2. {len(minhas)} linha(s) — uma por tarefa do setor')
                    ok(all(t['titulo'] in corpo for t in minhas), '2. todas as tarefas do setor estão na tabela')
                    ok(not any(t in corpo for t in outras if t not in [x['titulo'] for x in minhas]), '2. nenhuma tarefa de outro setor')
                    ok(p.locator('#statTotal').inner_text() == str(len(minhas)), '4. contador "No filtro" bate com a lista')
                    p.select_option('#filterSituacao', 'concluida'); p.wait_for_timeout(300)
                    concl = len([t for t in minhas if t.get('concluida_em')])
                    ok(p.locator('#statTotal').inner_text() == str(concl), f'4. filtrar por "Concluída" deixa {concl}')
                    p.click('#btnLimpar'); p.wait_for_timeout(300)
                    ok(p.locator('#statTotal').inner_text() == str(len(minhas)), '4. "Limpar filtros" volta a lista inteira')
                else:
                    ok(f'Nada registrado ainda no {vazio}' in corpo, f'3. lista vazia diz "no {vazio}"')
                    ok(f'Conforme as tarefas do {vazio} forem concluídas' in corpo, f'3. e "do {vazio}" no corpo')
                p.screenshot(path=str(FOTOS / f'relatorios-{setor}-{tema}.png'))
                p.close()

            print(f'[{tema}] Os módulos que saíram (Sugestões de melhoria e Pareceres)')
            for hub in sorted({h for _, h in SAIRAM}):
                p, _ = abrir(b, base, tema, hub, erros)
                cards = p.evaluate("() => [...document.querySelectorAll('.dashboard-grid a[href]')].map(a => a.getAttribute('href'))")
                ok(cards and not any(h.endswith('-sugestoes.html') or h == 'dp-pareceres.html' for h in cards),
                   f'5. {hub}: sem o card das Sugestões de melhoria nem o dos Pareceres')
                p.close()
            for antigo, hub in SAIRAM:
                p, _ = abrir(b, base, tema, antigo, erros)
                p.wait_for_url(f'**/{hub}', timeout=5000)
                ok(p.url.endswith('/' + hub), f'6. {antigo} leva pro {hub}')
                p.close()
        b.close()
    srv.shutdown()
    ok(not erros, 'nenhum erro de JavaScript' + (': ' + '; '.join(erros[:3]) if erros else ''))
    print('\nResultado:', 'TUDO OK' if not falhas else f'{falhas} FALHA(S)')
    sys.exit(1 if falhas else 0)

if __name__ == '__main__':
    main()
