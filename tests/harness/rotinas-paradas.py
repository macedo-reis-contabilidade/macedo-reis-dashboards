"""As rotinas que não somem, fora da Agenda (23/12/2026; a Agenda é o tests/harness/agenda-grade.py): em janeiro de 2027,
quatro das rotinas mensais caíam em fim de semana ou em 01/01 e não apareciam em dia nenhum, e a que passava do dia dela sem
ninguém marcar sumia no dia seguinte. A regra é uma só (assets/js/rotinas-dia.js). Sem login e sem banco: o mock do
conferir.py, com o relógio parado na terça-feira 22/12/2026 e as rotinas inventadas.

    python tests/harness/rotinas-paradas.py

Confere:
  1. nas rotinas do setor (gestao-rotinas.html): a mensal do dia 18 (que ninguém marcou) em "Rotinas de hoje", com o "desde
     18/12", e em "A fazer"; a do dia 25 (feriado) e a da sexta (o Natal), agendadas pro dia 24; adiar abre no próximo dia
     útil, avisa quando a data não tem expediente e a rotina sai de hoje; marcar feita e desmarcar devolve o "desde";
  2. na segunda seguinte (28/12), a adiada pro feriado aparece como "adiada pra hoje";
  3. o Painel conta a que ficou pra trás no que falta hoje, e os cards de Setores contam pela mesma regra (a adiada pra
     frente não conta);
  4. na Nova tarefa, a rotina (sem empresa) diz o que acontece no fim de semana e no feriado, e com empresa, o de sempre;
  5. a rotina de uma vez por ano pede o dia e o mês ("15/01"), e o dia que não existe avisa com o foco no campo;
e nenhum erro de JavaScript. Termina com código 1 se alguma checagem falhar.
Pré-requisito: pip install playwright e python -m playwright install chromium
"""
import sys, json, pathlib
sys.dont_write_bytecode = True
try: sys.stdout.reconfigure(encoding='utf-8')
except Exception: pass
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from conferir import montar_site, servir

TERCA, SEGUNDA = '2026-12-22T10:00:00-03:00', '2026-12-28T10:00:00-03:00'
TOUR = "(() => { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).startsWith('mr_tour_') ? 'ok' : g.call(this, k); }; })()"
def R(id, titulo, **x):
    return {'id': id, 'titulo': titulo, 'setor': 'gestao', 'responsavel': 'Samuel', 'ativo': True, 'ordem': 1, 'ultima_execucao': None, 'ultima_por': None, 'adiada_para': None, 'link': None, **x}
ROTINAS = [
    R('rp1', 'Boletos do mês (teste)', periodicidade='mensal', dia_mes=18, dia_util=False, ultima_execucao='2026-11-18', ultima_por='Samuel'),
    R('rp2', 'Do dia 25 (teste)', periodicidade='mensal', dia_mes=25, dia_util=False, ultima_execucao='2026-11-25'),
    R('rp3', 'Da sexta (teste)', periodicidade='semanal', dia_semana=5, ultima_execucao='2026-12-18'),
    R('rp4', 'Conferir o caixa (teste)', periodicidade='diaria', ultima_execucao='2026-12-21'),
    R('rp5', 'Diária adiada (teste)', periodicidade='diaria', adiada_para='2026-12-23'),
]
def semear(rotinas):
    return """(() => { const R = %s; let db;
      Object.defineProperty(window, '__mockDb', { configurable: true, get() { return db; }, set(v) { db = v; v.rotinas = R.map(x => ({ ...x })); } }); })();""" % json.dumps(rotinas, ensure_ascii=False)

falhas = 0
def ok(cond, msg):
    global falhas
    print(('  ✓ ' if cond else '  ✗ ') + msg)
    if not cond: falhas += 1

ERROS = []
def nova(b, quando=TERCA, rotinas=ROTINAS):
    p = b.new_page(viewport={'width': 1440, 'height': 1000})
    p.clock.set_fixed_time(quando)
    p.on('pageerror', lambda e: ERROS.append(str(e)))
    p.add_init_script(TOUR); p.add_init_script(semear(rotinas))
    return p
FAIXA = "() => [...document.querySelectorAll('#teRotFaixa .te-rot-nome')].map(e => e.innerText.replace(/\\s+/g, ' ').trim())"
# cada rotina da lista: a seção em que está e a linha de baixo
LISTA = """() => { let sec = ''; const r = {}; for (const e of document.querySelectorAll('#grupos .rt-sec-title, #grupos .rt-item')) {
  if (e.classList.contains('rt-sec-title')) sec = e.textContent.trim(); else r[e.querySelector('.rt-titulo').textContent.trim()] = [sec, e.querySelector('.rt-meta').textContent.replace(/\\s+/g, ' ').trim()]; } return r; }"""

def main():
    from playwright.sync_api import sync_playwright
    montar_site()
    srv, porta = servir(); base = f'http://127.0.0.1:{porta}/'
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        rot = lambda p, id: p.evaluate("id => { const r = window.__mockDb.rotinas.find(x => x.id === id); return [r.ultima_execucao, r.ultima_por, r.adiada_para]; }", id)

        print('1. As rotinas do setor')
        p = nova(b); p.goto(base + 'gestao-rotinas.html'); p.wait_for_selector('#teRotFaixa .te-rot-item', timeout=10000)
        fx = p.evaluate(FAIXA)
        ok(fx == ['Boletos do mês (teste) desde 18/12 Samuel', 'Conferir o caixa (teste) Samuel'], f'1. em hoje, a que passou do dia 18 e a diária; a adiada pra amanhã, não ({fx})')
        l = p.evaluate(LISTA)
        ok(l['Boletos do mês (teste)'][0] == 'A fazer' and 'desde 18/12' in l['Boletos do mês (teste)'][1], f'1. na lista, em "A fazer", com o dia dela ({l["Boletos do mês (teste)"]})')
        ok(l['Do dia 25 (teste)'][0] == 'Agendadas' and 'abre 24/12' in l['Do dia 25 (teste)'][1] and l['Da sexta (teste)'][0] == 'Agendadas' and 'abre quinta' in l['Da sexta (teste)'][1],
           f'1. a do feriado e a da sexta de Natal abrem na quinta ({l["Do dia 25 (teste)"]}, {l["Da sexta (teste)"]})')
        p.click('#teRotFaixa [data-marca="rp1"]')
        p.wait_for_function("() => window.__mockDb.rotinas.find(r => r.id === 'rp1').ultima_execucao === '2026-12-22'", timeout=5000)
        p.wait_for_function("() => ![...document.querySelectorAll('#teRotFaixa .te-rot-nome')].some(e => e.textContent.includes('Boletos'))", timeout=5000)
        ok(p.evaluate(LISTA)['Boletos do mês (teste)'][0] == 'Feitas no período', '1. marcada, sai de hoje e vai pras feitas')
        p.click('#grupos [data-tg="rp1"]')
        p.wait_for_function("() => window.__mockDb.rotinas.find(r => r.id === 'rp1').ultima_execucao === '2026-11-18'", timeout=5000)
        ok(rot(p, 'rp1') == ['2026-11-18', 'Samuel', None] and p.evaluate(FAIXA)[0].startswith('Boletos do mês (teste) desde 18/12'), f'1. desmarcada, volta como era ({rot(p, "rp1")})')
        p.click('#teRotFaixa [data-adia="rp1"]'); p.wait_for_selector('#adiOverlay.is-open', timeout=4000)
        abre = p.input_value('#adiData'), p.text_content('#adiQuando')
        p.fill('#adiData', '2026-12-26'); sab = p.text_content('#adiQuando')
        p.fill('#adiData', '2026-12-25'); nat = p.text_content('#adiQuando')
        ok(abre == ('2026-12-23', '') and sab == 'É sábado: a rotina aparece na segunda-feira, 28/12.' and nat == 'É feriado (Natal): a rotina aparece na segunda-feira, 28/12.',
           f'1. adiar abre no próximo dia útil e avisa do sábado e do feriado ({abre}, {sab!r}, {nat!r})')
        p.click('#adiConfirmar')
        p.wait_for_function("() => window.__mockDb.rotinas.find(r => r.id === 'rp1').adiada_para === '2026-12-25'", timeout=5000)
        p.wait_for_function("() => ![...document.querySelectorAll('#teRotFaixa .te-rot-nome')].some(e => e.textContent.includes('Boletos'))", timeout=5000)
        ok(p.evaluate(LISTA)['Boletos do mês (teste)'][0] == 'Agendadas', '1. adiada, sai de hoje')
        p.close()

        print('2. Na segunda seguinte')
        p = nova(b, SEGUNDA, [{**ROTINAS[0], 'adiada_para': '2026-12-25'}, ROTINAS[3]])
        p.goto(base + 'gestao-rotinas.html'); p.wait_for_selector('#teRotFaixa .te-rot-item', timeout=10000)
        fx = p.evaluate(FAIXA)
        ok(fx[0] == 'Boletos do mês (teste) ↪ adiada pra hoje Samuel', f'2. a adiada pro feriado vem no dia útil depois ({fx})')
        p.close()

        print('3. O Painel e os Setores')
        p = nova(b); p.goto(base + 'index.html')
        p.wait_for_function("() => document.querySelector('#pnHoje b')", timeout=10000)
        n = int(p.text_content('#pnHoje b'))
        ts = p.evaluate("""() => window.__mockDb.tarefas.filter(t => t.prazo === '2026-12-22' && t.status !== 'concluida' && /^(samuel|ambos)$/i.test(t.responsavel || '')).length""")
        ok(n == ts + 2, f'3. o "pra hoje" do Painel conta a que ficou pra trás e a diária ({n}, {ts} tarefas)')
        p.close()
        p = nova(b); p.goto(base + 'setores.html')
        p.wait_for_selector('.dashboard-card[data-painel="administracao.html"] .badge-hoje', timeout=10000)
        selo = p.text_content('.dashboard-card[data-painel="administracao.html"] .badge-hoje').strip()
        tarefas = p.evaluate("""() => window.__mockDb.tarefas.filter(t => ['gestao', 'financeiro'].includes(t.setor) && t.prazo === '2026-12-22' && t.status !== 'concluida' && /samuel/i.test(t.responsavel || '')).length""")
        ok(selo == f'{tarefas + 2} hoje', f'3. o card da Administração conta as duas rotinas de hoje, sem a adiada pra amanhã ({selo}, {tarefas} tarefa(s))')
        p.close()

        print('4. A Nova tarefa')
        p = nova(b); p.goto(base + 'agenda.html'); p.wait_for_selector('#agConteudo [data-taskid], #agConteudo .ag-vazio', timeout=10000)
        p.click('.ag-view-btn[data-view="semana"]'); p.wait_for_selector('#agConteudo .ag-semana', timeout=6000); p.click('#btnNovaAv')
        p.wait_for_selector('#ntRep', state='visible', timeout=5000); p.select_option('#ntRep', 'mensal')
        ok(p.text_content('#ntUtilTx') == 'Caindo em fim de semana ou feriado, vem no próximo dia útil (sem marcar, no dia útil antes)', f'4. a rotina diz o que acontece ({p.text_content("#ntUtilTx")!r})')
        p.fill('#ntCliBusca', 'EMPRESA EXEMPLO'); p.wait_for_function("() => /EMPRESA EXEMPLO/.test(document.querySelector('#ntCliRes').textContent)", timeout=5000)
        p.evaluate("() => { const e = [...document.querySelectorAll('#ntCliRes *')].filter(x => /EMPRESA EXEMPLO/.test(x.textContent)).pop(); e.click(); }")
        p.wait_for_function("() => /EMPRESA EXEMPLO/.test(document.querySelector('#ntCliChips').textContent)", timeout=4000)
        ok(p.text_content('#ntUtilTx') == 'Se cair no fim de semana, vale o próximo dia útil', f'4. e com empresa, que nasce no banco, o de sempre ({p.text_content("#ntUtilTx")!r})')
        p.close()

        print('5. A rotina de uma vez por ano, com o dia e o mês (23/12/2026: o campo pedia "MM-DD")')
        p = nova(b); avisos = []; p.on('dialog', lambda d: (avisos.append(d.message), d.accept()))
        p.goto(base + 'agenda.html'); p.wait_for_selector('#agConteudo [data-taskid], #agConteudo .ag-vazio', timeout=10000)
        p.click('.ag-view-btn[data-view="semana"]'); p.wait_for_selector('#agConteudo .ag-semana', timeout=6000); p.click('#btnNovaAv')
        p.wait_for_selector('#ntRep', state='visible', timeout=5000); p.fill('#ntTitulo', 'Renovar o seguro da sala'); p.select_option('#ntRep', 'anual')
        ok(p.get_attribute('#ntAnual', 'placeholder') == 'dd/mm', '5. o campo pede o dia e o mês')
        p.fill('#ntAnual', '31/02'); p.click('#ntSalvar'); p.wait_for_timeout(300)
        ok(avisos == ['Informe o dia e o mês. Por exemplo: 15/01.'] and p.evaluate("() => document.activeElement.id") == 'ntAnual' and not p.evaluate("() => window.__mockDb.rotinas.some(r => r.titulo === 'Renovar o seguro da sala')"),
           f'5. o dia que não existe avisa, com o foco no campo, e nada é criado ({avisos})')
        p.fill('#ntAnual', '15/01'); p.click('#ntSalvar')
        p.wait_for_function("() => window.__mockDb.rotinas.some(r => r.titulo === 'Renovar o seguro da sala')", timeout=5000)
        r = p.evaluate("() => { const r = window.__mockDb.rotinas.find(r => r.titulo === 'Renovar o seguro da sala'); return [r.periodicidade, r.dia_anual, r.dia_mes]; }")
        ok(r == ['anual', '01-15', None], f'5. "15/01" vira 15 de janeiro ({r})')
        p.close()

        ok(not ERROS, 'nenhum erro de JavaScript' + (': ' + ' | '.join(ERROS[:3]) if ERROS else ''))
        b.close()
    srv.shutdown()
    print('\n' + ('TUDO OK' if not falhas else f'{falhas} FALHA(S)'))
    sys.exit(1 if falhas else 0)

if __name__ == '__main__':
    main()
