"""As tarefas da empresa na ficha (20/12/2026): o número de tarefas em aberto no nome da aba Histórico (em vermelho com
alguma atrasada), visto da aba Dados; no Histórico, o título leva à tarefa na Agenda e a aberta com o prazo que passou
vem em vermelho, com a conta das atrasadas em cima. Sem login e sem banco: o mock do conferir.py, com o relógio parado
numa terça-feira (22/12/2026) e as tarefas inventadas.

    python tests/harness/ficha-tarefas.py

Confere:
  1. a aba Histórico com o número das abertas da empresa (o do banco), em vermelho com atrasada, e o rótulo pro leitor
     de tela ("Histórico: 3 tarefas em aberto, 1 atrasada");
  2. no Histórico, o resumo com as atrasadas, o prazo que passou em vermelho com "atrasada", e cada título um link pra
     tarefa na Agenda; o clique abre a Agenda com a janela da tarefa;
  3. a empresa sem tarefa aberta: a aba sem número;
  4. a leitura das tarefas que falha: a aba sem número (nunca zero) e a ficha abre igual;
  5. da tarefa pra ficha: a janela da tarefa, na Agenda e nas Tarefas de cada setor (o Fiscal, na raiz, e as dos
     clientes, dentro de clientes/), com o "Abrir a ficha da empresa" que leva à ficha dela; sem empresa, sem o link;
e nenhum erro de JavaScript. Termina com código 1 se alguma checagem falhar.
Pré-requisito: pip install playwright e python -m playwright install chromium
"""
import sys, json, pathlib
sys.dont_write_bytecode = True
try: sys.stdout.reconfigure(encoding='utf-8')
except Exception: pass
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from conferir import montar_site, servir

TERCA = '2026-12-22T10:00:00'
TOUR = "(() => { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).startsWith('mr_tour_') ? 'ok' : g.call(this, k); }; })()"

def T(id, titulo, cliente, prazo, **extra):
    t = {'id': id, 'titulo': titulo, 'setor': 'fiscal', 'responsavel': 'Thalia', 'prazo': prazo, 'status': 'pendente', 'prioridade': 'media',
         'cliente_id': cliente, 'proposta_id': None, 'hora': None, 'transicao_id': None, 'posicao': 10,
         'clientes': {'nome_principal': 'EMPRESA DAS TAREFAS LTDA (teste)'} if cliente == 'c9' else None,
         'concluida_em': None, 'concluida_por': None}
    t.update(extra)
    return t

TAREFAS = [
    T('ft1', 'Entregar a EFD de novembro (teste)', 'c9', '2026-12-15'),
    T('ft2', 'Conferir o PGDAS (teste)', 'c9', '2026-12-28'),
    T('ft3', 'Sem prazo (teste)', 'c9', None),
    T('ft4', 'Já feita (teste)', 'c9', '2026-12-10', status='concluida', concluida_em='2026-12-11T10:00:00-03:00', concluida_por='fiscal@macedoereis.com.br'),
    T('ft5', 'Sem empresa (teste)', None, '2026-12-28'),
    T('ft6', 'Conferir o cadastro (teste)', 'c7', '2026-12-28', setor='clientes', clientes={'nome_principal': 'EMPRESA DO CADASTRO LTDA (teste)'}),
]
CLIENTES = [
    {'id': 'c9', 'nome_principal': 'EMPRESA DAS TAREFAS LTDA (teste)', 'documento': '22222222000191', 'status': 'ativo', 'tipo_pessoa': 'PJ', 'regime_tributario': 'Simples Nacional'},
    {'id': 'c8', 'nome_principal': 'EMPRESA SEM TAREFAS LTDA (teste)', 'documento': '33333333000181', 'status': 'ativo', 'tipo_pessoa': 'PJ', 'regime_tributario': 'Simples Nacional'},
    {'id': 'c7', 'nome_principal': 'EMPRESA DO CADASTRO LTDA (teste)', 'documento': '44444444000171', 'status': 'ativo', 'tipo_pessoa': 'PJ', 'regime_tributario': 'Simples Nacional'},
]
SEMEAR = """
(() => {
  const EXTRA = %s, CLI = %s;
  let db;
  Object.defineProperty(window, '__mockDb', { configurable: true, get() { return db; }, set(v) { db = v;
    v.tarefas = v.tarefas.concat(EXTRA.map(t => ({ ...t }))); v.clientes = (v.clientes || []).concat(CLI.map(c => ({ ...c }))); } });
})();
""" % (json.dumps(TAREFAS, ensure_ascii=False), json.dumps(CLIENTES, ensure_ascii=False))

falhas = 0
def ok(cond, msg):
    global falhas
    print(('  ✓ ' if cond else '  ✗ ') + msg)
    if not cond: falhas += 1

def main():
    from playwright.sync_api import sync_playwright
    montar_site()
    srv, porta = servir(); base = f'http://127.0.0.1:{porta}/'
    erros = []
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        def pagina(*scripts):
            p = b.new_page(viewport={'width': 1300, 'height': 950})
            p.clock.set_fixed_time(TERCA)
            p.add_init_script(TOUR); p.add_init_script(SEMEAR)
            for s in scripts: p.add_init_script(s)
            p.on('pageerror', lambda e: erros.append(str(e)))
            return p

        print('1. O número na aba Histórico')
        p = pagina()
        p.goto(base + 'clientes/editar.html?id=c9')
        p.wait_for_selector('#formArea:not([hidden])', timeout=10000)
        p.wait_for_selector('#histN:not([hidden])', timeout=6000)
        n = p.text_content('#histN')
        ok(n == '3' and 'atr' in (p.get_attribute('#histN', 'class') or ''), f'1. "3", em vermelho: tem uma atrasada ({n!r})')
        rot = p.get_attribute('#tabHistorico', 'aria-label')
        ok(rot == 'Histórico: 3 tarefas em aberto, 1 atrasada' and p.get_attribute('#tabHistorico', 'title') == '3 tarefas em aberto, 1 atrasada', f'1. o rótulo ({rot!r})')

        print('2. O Histórico')
        p.click('#tabHistorico')
        p.wait_for_selector('#histLista .hist-tbl', timeout=6000)
        stats = p.evaluate("() => [...document.querySelectorAll('#histResumo .hist-stat')].map(e => e.textContent.trim())")
        ok(stats == ['4 no total', '3 em aberto', '1 atrasada', '1 concluída'], f'2. o resumo com a atrasada, no singular ({stats})')
        linhas = p.evaluate("""() => [...document.querySelectorAll('#histLista .hist-tbl tbody tr')].map(tr => {
          const a = tr.querySelector('a.hist-link'); const atr = tr.querySelector('.hist-atr');
          return { titulo: a ? a.textContent : null, href: a ? a.getAttribute('href') : null, atr: atr ? atr.textContent : null,
                   cor: atr ? getComputedStyle(atr).color : null }; })""")
        ok(len(linhas) == 4 and all(l['href'] == '../agenda.html?tarefa=' + l2 for l, l2 in zip(sorted(linhas, key=lambda x: x['href']), ['ft1', 'ft2', 'ft3', 'ft4'])),
           f'2. cada título é o link da tarefa na Agenda ({[l["href"] for l in linhas]})')
        efd = next((l for l in linhas if l['titulo'] == 'Entregar a EFD de novembro (teste)'), {})
        ok(efd.get('atr') == '15/12/2026 · atrasada', f'2. o prazo que passou diz que está atrasada ({efd.get("atr")!r})')
        err = p.evaluate("() => { const s = document.createElement('span'); s.style.color = 'var(--err)'; document.body.append(s); const c = getComputedStyle(s).color; s.remove(); return c; }")
        ok(efd.get('cor') == err, f'2. em vermelho ({efd.get("cor")})')
        ok(sum(1 for l in linhas if l['atr']) == 1, '2. só ela (a de prazo que vem e a sem prazo, não)')
        p.click('#histLista a.hist-link[href="../agenda.html?tarefa=ft1"]')
        p.wait_for_selector('#detOverlay.is-open', timeout=10000)
        ok(p.input_value('#dTituloInp') == 'Entregar a EFD de novembro (teste)', '2. o clique abre a Agenda com a janela da tarefa')
        p.close()

        q = pagina()
        q.goto(base + 'clientes/editar.html?id=c9&aba=historico')
        q.wait_for_selector('#histLista .hist-tbl', timeout=10000)
        ok(q.is_visible('#paneHistorico') and not q.is_visible('#paneDados') and 'is-active' in (q.get_attribute('#tabHistorico', 'class') or ''), '2. o link com o ?aba=historico abre a ficha já no Histórico')
        q.close()

        print('3. A empresa sem tarefa aberta')
        p = pagina()
        p.goto(base + 'clientes/editar.html?id=c8')
        p.wait_for_selector('#formArea:not([hidden])', timeout=10000)
        p.wait_for_timeout(600)
        ok(p.is_hidden('#histN') and not p.get_attribute('#tabHistorico', 'aria-label'), '3. a aba sem número')
        p.close()

        print('4. A leitura das tarefas que falha')
        p = pagina("window.__mockErroTabela = { tarefas: 'falhou (teste)' };")
        p.goto(base + 'clientes/editar.html?id=c9')
        p.wait_for_selector('#formArea:not([hidden])', timeout=10000)
        p.wait_for_timeout(600)
        ok(p.is_hidden('#histN') and p.input_value('#nome_principal') == 'EMPRESA DAS TAREFAS LTDA (teste)', '4. a aba sem número (nunca zero), e a ficha abre igual')
        p.close()

        print('5. Da tarefa pra ficha da empresa')
        p = pagina()
        p.goto(base + 'agenda.html?tarefa=ft2')
        p.wait_for_selector('#detOverlay.is-open', timeout=10000)
        href = p.get_attribute('#dFichaLink', 'href')
        ok(p.is_visible('#dFichaLink') and href == 'clientes/editar.html?id=c9', f'5. na Agenda, o link da ficha da empresa ({href!r})')
        p.click('#dFichaLink')
        p.wait_for_selector('#formArea:not([hidden])', timeout=10000)
        ok(p.input_value('#nome_principal') == 'EMPRESA DAS TAREFAS LTDA (teste)', '5. o clique abre a ficha')
        p.goto(base + 'agenda.html?tarefa=ft5')
        p.wait_for_selector('#detOverlay.is-open', timeout=10000)
        ok(p.is_hidden('#dFichaLink'), '5. na Agenda, a tarefa sem empresa fica sem o link')
        p.close()
        for tela, id_, cli, nome in (('fiscal-tarefas.html', 'ft2', 'c9', 'EMPRESA DAS TAREFAS LTDA (teste)'),
                                     ('clientes/clientes-tarefas.html', 'ft6', 'c7', 'EMPRESA DO CADASTRO LTDA (teste)')):
            p = pagina()
            p.goto(base + tela)
            p.wait_for_selector(f'tr.fa-row-proc[data-id="{id_}"]', state='attached', timeout=10000)
            p.evaluate(f"document.querySelector('tr.fa-row-proc[data-id=\"{id_}\"]').click()")
            p.wait_for_selector('#detOverlay.is-open', timeout=6000)
            href = p.get_attribute('#dFichaLink', 'href')
            ok(p.is_visible('#dFichaLink') and href == base + 'clientes/editar.html?id=' + cli, f'5. em {tela}, o link da ficha ({href!r})')
            p.click('#dFichaLink')
            p.wait_for_selector('#formArea:not([hidden])', timeout=10000)
            ok(p.input_value('#nome_principal') == nome, f'5. em {tela}, o clique abre a ficha da empresa da tarefa')
            p.close()
        p = pagina()
        p.goto(base + 'fiscal-tarefas.html')
        p.wait_for_selector('tr.fa-row-proc[data-id="ft5"]', state='attached', timeout=10000)
        p.evaluate("document.querySelector('tr.fa-row-proc[data-id=\"ft5\"]').click()")
        p.wait_for_selector('#detOverlay.is-open', timeout=6000)
        ok(p.is_hidden('#dFichaLink'), '5. nas Tarefas, a sem empresa fica sem o link')
        p.close()

        b.close()
    srv.shutdown()
    ok(not erros, 'nenhum erro de JavaScript' + (': ' + ' | '.join(erros[:3]) if erros else ''))
    print('\n' + ('TUDO OK' if not falhas else f'{falhas} FALHA(S)'))
    sys.exit(1 if falhas else 0)

if __name__ == '__main__':
    main()
