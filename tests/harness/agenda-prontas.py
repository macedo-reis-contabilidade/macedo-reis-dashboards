"""As tarefas que parecem prontas, no alto da Agenda, e a janela do lote com a lista (23/12/2026, assets/js/prontas.js).
Sem login e sem banco: o mock do conferir.py, entrando como a Vitória, com o relógio parado numa terça-feira (22/12/2026),
as tarefas, as linhas do dominio_mensal e as do receita_pgdas inventadas.

    python tests/harness/agenda-prontas.py [--fotos]

Confere:
  1. a seção "Parecem prontas", depois do "Comece por aqui" e antes do resto do dia: quantas, de onde vem a prova, uma linha
     por tipo de tarefa, com as competências e quantas; fora dela, a sem prova, a do futuro, a de outra pessoa, a que está no
     "Comece por aqui" e o "Faturar";
  2. "Conferir e concluir": a janela com a lista marcada (a empresa e a competência de cada uma), o que o Domínio não mostra,
     o porquê já escrito e o foco no botão; o título e o botão seguem as marcadas; "Desmarcar todas" e "Marcar todas";
  3. confirmada, só as marcadas são concluídas, com a linha no histórico; o aviso tem o "Desfazer", que traz as de volta;
  4. a que outra pessoa concluiu no meio do caminho fica com o nome dela, e o aviso diz;
  5. "Agora não": a seção some, segue escondida ao recarregar, volta pelo "Desfazer" e no dia seguinte;
  6. noutro dia da semana, com uma provada só, e pro sócio sem filtro (com as da equipe na tela): sem a seção; o sócio com o
     filtro na Vitória vê as dela;
  7. as listas de todas as datas: o lote mostra a lista (com o título, quando são de mais de um tipo); com uma só, diz qual é;
     o andamento registrado só nas marcadas, com o aviso;
  8. no celular (390 e 360 px), nada rola de lado, e a janela cabe;
e nenhum erro de JavaScript. Termina com código 1 se alguma checagem falhar.
Pré-requisito: pip install playwright e python -m playwright install chromium
"""
import sys, json, pathlib
sys.dont_write_bytecode = True
try: sys.stdout.reconfigure(encoding='utf-8')
except Exception: pass
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from conferir import montar_site, servir

FOTOS = pathlib.Path(__file__).resolve().parents[2] / '.harness' / 'fotos'
TERCA, QUARTA = '2026-12-22T10:00:00', '2026-12-23T10:00:00'
TOUR = "(() => { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).startsWith('mr_tour_') ? 'ok' : g.call(this, k); }; })()"
PL = 'CÁLCULO PRÓ LABORE, ENVIO ESOCIAL E EMISSÃO GUIA'
OBS_PL = 'O pró-labore estava calculado no Domínio (a leitura da ponte de 17/12/2026).'
NOTA_PL = 'O Domínio mostra o cálculo. O envio do eSocial e a guia não aparecem aqui. Desmarque as que ainda faltam.'

def T(id, titulo, prazo, cli, cliente, comp='11/2026', origem='recorrente', **extra):
    t = {'id': id, 'titulo': titulo, 'setor': 'dp', 'responsavel': 'Vitória', 'prazo': prazo, 'status': 'pendente', 'prioridade': 'media',
         'cliente_id': cliente, 'clientes': {'nome_principal': cli, 'documento': '00000000000000'}, 'origem': origem, 'competencia_fiscal': comp,
         'proposta_id': None, 'hora': None, 'transicao_id': None, 'posicao': 500, 'concluida_em': None, 'concluida_por': None}
    t.update(extra)
    return t

TAREFAS = [
    T('h1', 'Conferir a folha (teste)', '2026-12-22', 'ALFA (teste) LTDA', 'c-1', origem='avulsa', comp=None, prioridade='alta'),
    # novembro: duas calculadas no Domínio, uma com zero e uma sem linha
    T('p1', PL, '2026-12-11', 'BETA (teste) LTDA', 'c-2'),
    T('p2', PL, '2026-12-11', 'ALFA (teste) LTDA', 'c-1'),
    T('p3', PL, '2026-12-11', 'GAMA (teste) LTDA', 'c-3'),
    T('p4', PL, '2026-12-11', 'DELTA (teste) LTDA', 'c-4'),
    # outubro: as duas calculadas
    T('q1', PL, '2026-11-13', 'ALFA (teste) LTDA', 'c-1', comp='10/2026'),
    T('q2', PL, '2026-11-13', 'BETA (teste) LTDA', 'c-2', comp='10/2026'),
    # duas de hoje, transmitidas segundo a Receita
    T('s1', 'PGDAS (teste)', '2026-12-22', 'COMÉRCIO MODELO ME', 'c1', origem='obrigacao', obrigacao_id='o3', prioridade='baixa'),
    T('s2', 'PGDAS (teste)', '2026-12-22', 'EMPRESA EXEMPLO LTDA', 'c2', origem='obrigacao', obrigacao_id='o3', prioridade='baixa'),
    # a do futuro e a de outra pessoa, calculadas: ficam de fora
    T('n1', PL, '2026-12-28', 'ALFA (teste) LTDA', 'c-1'),
    T('x1', PL, '2026-12-11', 'ALFA (teste) LTDA', 'c-1', responsavel='Thalia'),
]
DOMINIO = [{'codigo': c, 'cliente_id': cli, 'competencia': m, 'pro_labore': n, 'atualizado_em': '2026-12-17T10:20:00Z'}
           for c, cli, m, n in [(101, 'c-1', '2026-11', 2), (102, 'c-2', '2026-11', 1), (103, 'c-3', '2026-11', 0), (101, 'c-1', '2026-10', 2), (102, 'c-2', '2026-10', 1)]]
RECEITA = [{'id': 'rp' + c, 'cliente_id': c, 'competencia': '2026-11', 'transmitida_em': '2026-12-18T13:00:00Z', 'das_pago': False, 'consultado_em': '2026-12-21T11:40:00Z'} for c in ('c1', 'c2')]

def semear(tarefas=TAREFAS, email='rh@macedoereis.com.br'):
    return """
(() => {
  window.__mockEmail = %s;
  const EXTRA = %s, DOM = %s, REC = %s;
  let db;
  Object.defineProperty(window, '__mockDb', { configurable: true, get() { return db; }, set(v) {
    db = v;
    v.tarefas = v.tarefas.filter(t => t.responsavel !== 'Vitória').concat(EXTRA.map(t => ({ ...t })));
    v.dominio_mensal = DOM.map(l => ({ ...l })); v.receita_pgdas = REC.map(l => ({ ...l }));
  } });
})();
""" % (json.dumps(email), json.dumps(tarefas, ensure_ascii=False), json.dumps(DOMINIO), json.dumps(RECEITA))

SECAO = """() => { const s = document.getElementById('agProntas'); if (!s) return null;
  const antes = s.previousElementSibling, depois = s.nextElementSibling;
  return { tit: s.querySelector('h2').textContent, n: s.querySelector('.ag-cont').textContent, nota: s.querySelector('.ag-sec-nota').textContent,
    antes: antes ? antes.className : '', depois: depois ? depois.id : '',
    linhas: [...s.querySelectorAll('.ag-pronta')].map(x => ({ t: x.querySelector('.ag-card-titulo').textContent, m: x.querySelector('.ag-card-meta').innerText.replace(/\\s+/g, ' ').trim(),
      b: x.querySelector('button').textContent.trim(), aria: x.querySelector('button').getAttribute('aria-label') })) }; }"""
JANELA = """() => ({ t: document.getElementById('loTitulo').textContent, que: document.getElementById('loDeQue').textContent, b: document.getElementById('loConfirmar').textContent, desl: document.getElementById('loConfirmar').disabled,
  nota: document.getElementById('loNota').hidden ? '' : document.getElementById('loNota').textContent, obs: document.getElementById('loObs').value,
  lista: document.getElementById('loQuais').hidden ? null : [...document.querySelectorAll('#loLista .lo-item')].map(l => [l.querySelector('input').checked, l.querySelector('span').textContent, l.querySelector('small').textContent]),
  todas: document.getElementById('loTodas').offsetParent ? document.getElementById('loTodas').textContent : '', foco: document.activeElement && document.activeElement.id })"""
STATUS = "ids => Object.fromEntries(window.__mockDb.tarefas.filter(t => ids.includes(t.id)).map(t => [t.id, t.status]))"
HIST = "ids => (window.__mockDb.tarefa_historico || []).filter(h => ids.includes(h.tarefa_id)).map(h => h.descricao)"

falhas = 0
def ok(cond, msg):
    global falhas
    print(('  ✓ ' if cond else '  ✗ ') + msg)
    if not cond: falhas += 1

def main():
    from playwright.sync_api import sync_playwright
    fotos = '--fotos' in sys.argv
    if fotos: FOTOS.mkdir(parents=True, exist_ok=True)
    montar_site()
    srv, porta = servir(); base = f'http://127.0.0.1:{porta}/'
    erros, dialogos = [], []
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        def nova(largura=1440, altura=1000, quando=TERCA, tema=None, **kw):
            p = b.new_page(viewport={'width': largura, 'height': altura}, device_scale_factor=2 if fotos else 1)
            p.clock.set_fixed_time(quando)
            p.add_init_script(TOUR)
            if tema: p.add_init_script(f"try {{ localStorage.setItem('mr_tema', '{tema}'); }} catch (e) {{}}")
            p.add_init_script(semear(**kw))
            p.on('pageerror', lambda e: erros.append(str(e)))
            p.on('dialog', lambda d: (dialogos.append(d.message), d.accept()))
            return p
        def abrir(p):
            p.goto(base + 'agenda.html')
            p.wait_for_selector('.ag-dia-col', timeout=10000)
        def janela(p): p.wait_for_function("() => document.getElementById('loOverlay').style.display === 'flex'", timeout=5000)
        def fechou(p): p.wait_for_function("() => document.getElementById('loOverlay').style.display === 'none'", timeout=5000)
        def aviso(p, txt):
            p.wait_for_function("t => { const s = document.querySelector('#agToast.on span'); return s && s.textContent === t; }", arg=txt, timeout=6000)

        p = nova(); abrir(p)
        p.wait_for_selector('#agProntas', timeout=8000)
        print('1. A seção')
        s = p.evaluate(SECAO)
        ok(s['tit'] == 'Parecem prontas' and s['n'] == '6', f'"Parecem prontas", 6 ({s["tit"]!r}, {s["n"]!r})')
        ok(s['nota'] == 'pelo que a Receita e o Domínio mostram', f'de onde vem ({s["nota"]!r})')
        ok('ag-sec-foco' in s['antes'] or 'ag-rot-cel' in s['antes'], f'depois do "Comece por aqui" ({s["antes"]!r})')
        ok(s['depois'] == 'agResto', f'e antes do resto do dia ({s["depois"]!r})')
        ok([l['t'] for l in s['linhas']] == [PL, 'PGDAS (teste)'], f'uma linha por tipo, a maior primeiro ({[l["t"] for l in s["linhas"]]})')
        ok(s['linhas'][0]['m'] == '10 e 11/2026 · 4 calculadas no Domínio', f'as competências e quantas ({s["linhas"][0]["m"]!r})')
        ok(s['linhas'][1]['m'] == '11/2026 · 2 transmitidas segundo a Receita', f'as da Receita ({s["linhas"][1]["m"]!r})')
        ok(s['linhas'][0]['b'] == 'Conferir e concluir' and s['linhas'][0]['aria'] == 'Conferir e concluir: 4 calculadas no Domínio, ' + PL, f'o botão ({s["linhas"][0]["aria"]!r})')
        if fotos: p.screenshot(path=str(FOTOS / 'prontas-dia.png'))

        print('2. "Conferir e concluir"')
        p.click('#agProntas [data-prontas="0"]'); janela(p); p.wait_for_timeout(150)
        j = p.evaluate(JANELA)
        ok(j['t'] == 'Concluir 4 tarefas' and j['b'] == 'Concluir 4' and not j['desl'], f'o título e o botão ({j["t"]!r}, {j["b"]!r})')
        ok(j['que'] == PL and j['nota'] == NOTA_PL, f'o que são e o que o Domínio não mostra ({j["que"]!r}, {j["nota"]!r})')
        ok(j['lista'] == [[True, 'ALFA (teste) LTDA', 'comp. 10/2026'], [True, 'ALFA (teste) LTDA', 'comp. 11/2026'], [True, 'BETA (teste) LTDA', 'comp. 10/2026'], [True, 'BETA (teste) LTDA', 'comp. 11/2026']],
           f'a lista, pela empresa, com a competência ({j["lista"]})')
        ok(j['obs'] == OBS_PL and j['foco'] == 'loConfirmar', f'o porquê já escrito e o foco no botão ({j["obs"]!r}, {j["foco"]!r})')
        if fotos: p.screenshot(path=str(FOTOS / 'prontas-janela.png'))
        p.click('#loTodas'); j = p.evaluate(JANELA)
        ok(j['t'] == 'Concluir tarefas' and j['desl'] and j['b'] == 'Marque as que vão' and j['todas'] == 'Marcar todas', f'"Desmarcar todas": o botão desliga ({j["t"]!r}, {j["b"]!r}, {j["todas"]!r})')
        p.click('#loTodas'); j = p.evaluate(JANELA)
        ok(j['t'] == 'Concluir 4 tarefas' and all(x[0] for x in j['lista']), '"Marcar todas": as 4 de volta')
        p.uncheck('#loLista input[data-id="q1"]'); j = p.evaluate(JANELA)
        ok(j['t'] == 'Concluir 3 tarefas' and j['b'] == 'Concluir 3', f'desmarcada uma, o título e o botão seguem ({j["t"]!r}, {j["b"]!r})')

        print('3. Concluir e desfazer')
        p.click('#loConfirmar'); fechou(p); aviso(p, '3 tarefas concluídas.')
        st = p.evaluate(STATUS, ['p1', 'p2', 'q1', 'q2', 'p3'])
        ok(st == {'p1': 'concluida', 'p2': 'concluida', 'q1': 'pendente', 'q2': 'concluida', 'p3': 'pendente'}, f'só as marcadas ({st})')
        h = p.evaluate(HIST, ['p1', 'p2', 'q2', 'q1'])
        ok(h == ['Tarefa concluída em lote pela Agenda (3 tarefas). ' + OBS_PL] * 3, f'a linha no histórico das 3 ({h})')
        p.wait_for_function("() => document.querySelector('#agProntas .ag-cont') && document.querySelector('#agProntas .ag-cont').textContent === '3'", timeout=5000)
        s = p.evaluate(SECAO)
        ok([l['m'] for l in s['linhas']] == ['11/2026 · 2 transmitidas segundo a Receita', '10/2026 · 1 calculada no Domínio'], f'a seção fica com as outras ({[l["m"] for l in s["linhas"]]})')
        p.click('#agToastDesf'); aviso(p, '3 voltaram pra lista.')
        st = p.evaluate(STATUS, ['p1', 'p2', 'q2'])
        ok(set(st.values()) == {'pendente'}, f'"Desfazer": as 3 voltaram ({st})')
        p.wait_for_function("() => document.querySelector('#agProntas .ag-cont') && document.querySelector('#agProntas .ag-cont').textContent === '6'", timeout=5000)
        ok(p.evaluate(HIST, ['p1'])[-1] == 'Conclusão desfeita na Agenda.', 'e o histórico diz')

        print('4. A que outra pessoa concluiu no meio do caminho')
        p.click('#agProntas [data-prontas="0"]'); janela(p)
        p.evaluate("() => Object.assign(window.__mockDb.tarefas.find(t => t.id === 'p1'), { status: 'concluida', concluida_por: 'fiscal@macedoereis.com.br', concluida_em: '2026-12-22T12:00:00Z' })")
        p.click('#loConfirmar'); fechou(p); aviso(p, '3 tarefas concluídas. 1 já estava concluída.')
        quem = p.evaluate("() => window.__mockDb.tarefas.find(t => t.id === 'p1').concluida_por")
        ok(quem == 'fiscal@macedoereis.com.br', f'fica com o nome de quem concluiu ({quem!r})')
        ok(len([x for x in p.evaluate(HIST, ['p1']) if x.startswith('Tarefa concluída em lote')]) == 1, 'sem outra linha no histórico dela')
        p.close()

        print('5. "Agora não"')
        p = nova(); abrir(p); p.wait_for_selector('#agProntas', timeout=8000)
        p.click('#agProntasNao'); aviso(p, 'Escondidas até amanhã. Cada uma segue com a etiqueta verde na linha dela.')
        ok(p.evaluate(SECAO) is None, 'a seção some')
        p.click('#agToastDesf'); aviso(p, 'De volta.')
        ok(p.evaluate(SECAO) is not None, '"Desfazer": ela volta')
        p.click('#agProntasNao'); p.reload(); p.wait_for_selector('#agResto', timeout=10000); p.wait_for_timeout(500)
        ok(p.evaluate(SECAO) is None, 'recarregada no mesmo dia, segue escondida')
        p.clock.set_fixed_time(QUARTA); p.reload(); p.wait_for_selector('#agProntas', timeout=10000)
        ok(p.evaluate(SECAO)['n'] == '6', 'no dia seguinte, volta')
        p.click('#agCalDias [data-sddia="2026-12-24"]'); p.wait_for_timeout(300)
        ok(p.evaluate(SECAO) is None, '6. noutro dia da semana, sem a seção')
        p.close()

        print('6. Quem vê')
        p = nova(tarefas=[t for t in TAREFAS if t['id'] in ('h1', 'p1', 'p3')]); abrir(p); p.wait_for_selector('#agAtras', timeout=8000); p.wait_for_timeout(500)
        ok(p.evaluate(SECAO) is None, 'com uma provada só, sem a seção')
        p.close()
        p = nova(email='financeiro@macedoereis.com.br'); abrir(p); p.wait_for_selector('#agAtras', timeout=8000); p.wait_for_timeout(500)
        ok(p.evaluate(SECAO) is None, 'o sócio sem filtro, com as da equipe na tela: sem a seção (nenhuma é dele)')
        p.select_option('#fResp', 'Vitória'); p.wait_for_selector('#agProntas', timeout=5000)
        ok(p.evaluate(SECAO)['n'] == '6', 'com o filtro na Vitória, as dela')
        p.close()

        print('7. As listas de todas as datas')
        p = nova(); abrir(p); p.click('.ag-view-btn[data-view="lista"]'); p.click('#agFoco [data-foco="atrasadas"]'); p.wait_for_selector('.ag-lote-ck[data-lote="p3"]', timeout=5000)
        p.check('.ag-lote-ck[data-lote="p3"]'); p.click('#agLoteConcluir'); janela(p); p.wait_for_timeout(100)
        j = p.evaluate(JANELA)
        ok(j['t'] == 'Concluir 1 tarefa' and j['lista'] is None and j['que'] == PL + ' · GAMA (teste) LTDA' and not j['nota'] and j['foco'] == 'loObs', f'uma só: diz qual é, sem a lista ({j["que"]!r}, {j["foco"]!r})')
        p.keyboard.press('Escape'); fechou(p)
        p.check('.ag-lote-ck[data-lote="p4"]'); p.click('#agLoteAndamento'); janela(p); p.wait_for_timeout(100)
        j = p.evaluate(JANELA)
        ok(j['t'] == 'Registrar andamento em 2 tarefas' and j['b'] == 'Registrar em 2' and j['nota'] == '' and j['todas'] == ''
           and j['lista'] == [[True, 'DELTA (teste) LTDA', '11/12/2026'], [True, 'GAMA (teste) LTDA', '11/12/2026']], f'o andamento: a lista com o prazo ({j["lista"]})')
        p.uncheck('#loLista input[data-id="p4"]'); p.fill('#loObs', 'Esperando o sócio.'); p.click('#loConfirmar'); fechou(p); aviso(p, 'Andamento registrado.')
        ok(p.evaluate(HIST, ['p3', 'p4']) == ['Esperando o sócio. (registrado pela Agenda)'], 'a linha só na marcada')
        p.click('#agFoco [data-foco="hoje"]'); p.wait_for_selector('.ag-lote-ck[data-lote="s1"]', timeout=5000)
        p.check('.ag-lote-ck[data-lote="s1"]'); p.check('.ag-lote-ck[data-lote="h1"]'); p.click('#agLoteConcluir'); janela(p); p.wait_for_timeout(100)
        j = p.evaluate(JANELA)
        ok(j['que'] == 'Conferir a folha (teste) (1), PGDAS (teste) (1)' and [x[1] for x in j['lista']] == ['ALFA (teste) LTDA · Conferir a folha (teste)', 'COMÉRCIO MODELO ME · PGDAS (teste)'],
           f'de tipos diferentes: quantas de cada e o título em cada uma ({j["que"]!r}, {j["lista"]})')
        p.click('#loConfirmar'); fechou(p); aviso(p, '2 tarefas concluídas.')
        p.click('#agToastDesf'); aviso(p, '2 voltaram pra lista.')
        p.wait_for_selector('.ag-lote-ck[data-lote="s1"]', timeout=5000)
        ok(set(p.evaluate(STATUS, ['s1', 'h1']).values()) == {'pendente'}, 'o "Desfazer" também na lista')
        p.close()

        print('8. No celular')
        for larg in (390, 360):
            p = nova(largura=larg, altura=740); abrir(p); p.wait_for_selector('#agProntas', timeout=8000)
            m = p.evaluate("() => { const x = document.querySelector('#agProntas .ag-pronta'), bt = x.querySelector('button').getBoundingClientRect(), t = x.querySelector('.ag-card-titulo').getBoundingClientRect(); return { doc: document.documentElement.scrollWidth, win: innerWidth, bt: bt.width, abaixo: bt.top >= t.bottom, alt: bt.height }; }")
            ok(m['doc'] <= m['win'] and m['abaixo'] and m['bt'] > m['win'] * .6, f'{larg} px: a tela não rola de lado e o botão fica embaixo, da largura da linha ({m})')
            p.click('#agProntas [data-prontas="0"]'); janela(p); p.wait_for_timeout(150)
            c = p.evaluate("() => { const x = document.querySelector('#loOverlay > div').getBoundingClientRect(), bt = document.getElementById('loConfirmar').getBoundingClientRect(); return { topo: x.top, fim: x.bottom, esq: x.left, dir: x.right, bt: bt.bottom, w: innerWidth, h: innerHeight, rola: document.querySelector('#loOverlay > div').scrollWidth <= document.querySelector('#loOverlay > div').clientWidth }; }")
            ok(c['topo'] >= 0 and c['fim'] <= c['h'] and c['esq'] >= 0 and c['dir'] <= c['w'] and c['bt'] <= c['h'] and c['rola'], f'{larg} px: a janela cabe, com o botão à vista ({c})')
            if fotos: p.screenshot(path=str(FOTOS / f'prontas-janela-{larg}.png'))
            p.click('#loCancelar')
            if fotos: p.locator('#agProntas').scroll_into_view_if_needed(); p.screenshot(path=str(FOTOS / f'prontas-{larg}.png'))
            p.close()
        if fotos:
            p = nova(tema='claro'); abrir(p); p.wait_for_selector('#agProntas', timeout=8000); p.screenshot(path=str(FOTOS / 'prontas-dia-claro.png'))
            p.click('#agProntas [data-prontas="0"]'); janela(p); p.wait_for_timeout(150); p.screenshot(path=str(FOTOS / 'prontas-janela-claro.png')); p.close()
        b.close()
    srv.shutdown()
    ok(not dialogos, f'nenhuma caixa do navegador ({dialogos[:3]})')
    ok(not erros, f'sem erro de JavaScript ({erros[:3]})')
    print('\nTudo certo.' if not falhas else f'\n{falhas} falha(s).')
    sys.exit(1 if falhas else 0)

if __name__ == '__main__':
    main()
