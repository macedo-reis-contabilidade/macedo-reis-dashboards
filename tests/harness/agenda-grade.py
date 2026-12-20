"""A Semana e o Mês da Agenda (20/12/2026): as rotinas diárias deixam de encher todo dia útil (o dia que passou não tem
rotina nenhuma; hoje, as diárias numa linha só, com quantas estão feitas; nos dias de depois, só a que não é diária, ou
a adiada pra aquele dia, pelo nome), a tarefa abre na janela dela com o clique ou o teclado (o resto da caixa do dia
abre o dia, e o número do dia é um botão), as abertas vêm antes das concluídas e a aberta de um dia que passou vem
como atrasada. Sem login e sem banco: o mock do conferir.py, com o relógio parado numa terça-feira (22/12/2026) e as
tarefas e as rotinas inventadas.

    python tests/harness/agenda-grade.py

Confere:
  1. a Semana: a segunda (passou) sem rotina e com a aberta dela atrasada (a classe, o title e o rótulo); hoje, a
     linha "↻ 1 de 2 rotinas" com os nomes no title e nenhuma diária pelo nome, as abertas antes da concluída (a alta
     primeiro); a quarta com a mensal pelo nome e sem a linha das diárias; a quinta com a diária adiada pra ela;
  2. o clique na tarefa abre a janela dela e não sai da Semana; o clique no resto da coluna abre o dia; o Enter na
     tarefa abre a janela, e o Enter no número do dia abre o dia;
  3. o Mês: os dias que passaram sem rotina nenhuma (antes, as duas diárias em todo dia útil), hoje com a linha das
     diárias, a segunda seguinte com a semanal pelo nome; a aberta de um dia que passou em vermelho; o "+N mais"
     contando o resto; o clique na tarefa abre a janela;
  4. no celular (390 px), o Mês não rola de lado;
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

def T(id, titulo, setor, prazo, prio, **extra):
    t = {'id': id, 'titulo': titulo, 'setor': setor, 'responsavel': 'Samuel', 'prazo': prazo, 'status': 'pendente', 'prioridade': prio,
         'cliente_id': None, 'proposta_id': None, 'hora': None, 'transicao_id': None, 'posicao': 10, 'clientes': None,
         'concluida_em': None, 'concluida_por': None}
    t.update(extra)
    return t

TAREFAS = [
    T('gr1', 'Ficou pra trás (teste)', 'fiscal', '2026-12-21', 'media'),
    T('gr2', 'Assinar o contrato (teste)', 'comercial', '2026-12-23', 'media'),
    T('gr3', 'Concluída hoje (teste)', 'fiscal', '2026-12-22', 'alta', status='concluida',
      concluida_em='2026-12-22T09:00:00-03:00', concluida_por='financeiro@macedoereis.com.br'),
    T('gr4', 'Urgente de hoje (teste)', 'dp', '2026-12-22', 'alta'),
    T('gr5', 'Baixa de hoje (teste)', 'dp', '2026-12-22', 'baixa'),
    # o dia 30 cheio: 4 tarefas abertas, pro "+N mais"
    T('gr6', 'Uma (teste)', 'fiscal', '2026-12-30', 'media'),
    T('gr7', 'Duas (teste)', 'fiscal', '2026-12-30', 'media'),
    T('gr8', 'Três (teste)', 'fiscal', '2026-12-30', 'media'),
    T('gr9', 'Quatro (teste)', 'fiscal', '2026-12-30', 'media'),
]
ROTINAS = [
    {'id': 'rg1', 'titulo': 'Faturamento do mês (teste)', 'setor': 'financeiro', 'responsavel': 'Samuel', 'ativo': True,
     'periodicidade': 'mensal', 'dia_mes': 23, 'dia_util': False, 'ultima_execucao': None, 'adiada_para': None},
    {'id': 'rg2', 'titulo': 'Reunião da semana (teste)', 'setor': 'gestao', 'responsavel': 'Samuel', 'ativo': True,
     'periodicidade': 'semanal', 'dia_semana': 1, 'ultima_execucao': None, 'adiada_para': None},
    {'id': 'rg3', 'titulo': 'Diária adiada (teste)', 'setor': 'gestao', 'responsavel': 'Samuel', 'ativo': True,
     'periodicidade': 'diaria', 'ultima_execucao': None, 'adiada_para': '2026-12-24'},
]
SEMEAR = """
(() => {
  const EXTRA = %s, ROT = %s;
  let db;
  Object.defineProperty(window, '__mockDb', { configurable: true, get() { return db; }, set(v) { db = v;
    v.tarefas = v.tarefas.concat(EXTRA.map(t => ({ ...t }))); v.rotinas = v.rotinas.concat(ROT.map(r => ({ ...r }))); } });
})();
""" % (json.dumps(TAREFAS, ensure_ascii=False), json.dumps(ROTINAS, ensure_ascii=False))

falhas = 0
def ok(cond, msg):
    global falhas
    print(('  ✓ ' if cond else '  ✗ ') + msg)
    if not cond: falhas += 1

# o que está numa coluna da Semana (ou numa caixa do Mês)
CAIXA = """([sel]) => {
  const c = document.querySelector(sel);
  if (!c) return null;
  const itens = [...c.querySelectorAll('[data-grade-tarefa], [data-rotina]')].map(e => ({
    id: e.dataset.gradeTarefa || null, rotina: e.dataset.rotina || null, texto: e.textContent.trim(), title: e.title,
    rotulo: e.getAttribute('aria-label'), atrasada: e.classList.contains('atrasada'), feita: e.classList.contains('feita'),
    cor: getComputedStyle(e.querySelector('.t') || e).color }));
  const rot = c.querySelector('.ag-wk-rot, .ag-mo-rot');
  const mais = c.querySelector('.ag-mo-mais');
  return { itens, rot: rot ? { texto: rot.textContent.trim(), title: rot.title } : null, mais: mais ? mais.textContent.trim() : null,
           err: getComputedStyle(document.documentElement).getPropertyValue('--err').trim() };
}"""

def main():
    from playwright.sync_api import sync_playwright
    montar_site()
    srv, porta = servir(); base = f'http://127.0.0.1:{porta}/'
    erros = []
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        p = b.new_page(viewport={'width': 1440, 'height': 1000})
        p.clock.set_fixed_time(TERCA)
        p.add_init_script(TOUR)
        p.add_init_script(SEMEAR)
        p.on('pageerror', lambda e: erros.append(str(e)))
        caixa = lambda sel: p.evaluate(CAIXA, [sel])
        col = lambda dia: f'.ag-wk-col[data-goto="{dia}"]'
        cel = lambda dia: f'.ag-mo-cell[data-goto="{dia}"]'
        def janela_aberta():
            p.wait_for_selector('#detOverlay.is-open', timeout=6000)
            return p.input_value('#dTituloInp')
        def fechar_janela():
            p.click('#detClose')
            p.wait_for_function("() => !document.querySelector('#detOverlay.is-open')", timeout=4000)

        p.goto(base + 'agenda.html')
        p.wait_for_selector('#agConteudo .ag-linha, #agConteudo .ag-foco-card', timeout=10000)

        print('1. A Semana')
        p.click('.ag-view-btn[data-view="semana"]')
        p.wait_for_selector('#agConteudo .ag-semana [data-grade-tarefa="gr1"]', timeout=6000)
        seg = caixa(col('2026-12-21'))
        g1 = next((i for i in seg['itens'] if i['id'] == 'gr1'), {})
        ok(not any(i['rotina'] for i in seg['itens']) and seg['rot'] is None and '↻' not in ''.join(i['texto'] for i in seg['itens']),
           f'1. a segunda (passou) não tem rotina nenhuma ({[i["texto"] for i in seg["itens"]]})')
        ok(g1.get('atrasada') and g1.get('title') == 'Atrasada · Ficou pra trás (teste)' and g1.get('rotulo') == 'Abrir a tarefa: Ficou pra trás (teste) (atrasada)',
           f'1. a aberta da segunda vem como atrasada ({g1.get("title")!r}, {g1.get("rotulo")!r})')
        ok(g1.get('cor') == p.evaluate("() => { const s = document.createElement('span'); s.style.color = 'var(--err)'; document.body.append(s); const c = getComputedStyle(s).color; s.remove(); return c; }"),
           f'1. em vermelho ({g1.get("cor")})')
        ter = caixa(col('2026-12-22'))
        ids = [i['id'] for i in ter['itens'] if i['id']]
        ok(ter['rot'] and ter['rot']['texto'] == '↻ 1 de 2 rotinas' and ter['rot']['title'] == 'Rotinas de hoje: Conferir e-mail (feita), Financeiro escritório: diário',
           f'1. hoje, a linha das diárias ({ter["rot"]})')
        ok(not any(i['rotina'] for i in ter['itens']), '1. e nenhuma diária pelo nome')
        feitas = [i['feita'] for i in ter['itens'] if i['id']]
        ok(ids.index('gr4') < ids.index('gr5') < ids.index('gr3') and feitas == sorted(feitas),
           f'1. as abertas antes das concluídas, a alta antes da baixa ({ids}, {feitas})')
        ok(next(i for i in ter['itens'] if i['id'] == 'gr3')['rotulo'].endswith('(concluída)'), '1. a concluída diz que está concluída')
        qua = caixa(col('2026-12-23'))
        mensal = [i for i in qua['itens'] if i['rotina'] == 'rg1']
        ok(len(mensal) == 1 and mensal[0]['title'] == 'Rotina mensal: Faturamento do mês (teste)' and qua['rot'] is None
           and not any(i['rotina'] in ('r1', 'r3') for i in qua['itens']),
           f'1. a quarta: a mensal pelo nome, e sem as diárias ({[i["texto"] for i in qua["itens"]]})')
        qui = caixa(col('2026-12-24'))
        ok(any(i['rotina'] == 'rg3' and i['title'] == 'Rotina adiada pra este dia: Diária adiada (teste)' for i in qui['itens']),
           f'1. a quinta: a diária adiada pra ela ({[i["title"] for i in qui["itens"]]})')
        ok(not any(i['rotina'] == 'rg3' for i in ter['itens'] + qua['itens']), '1. e ela não aparece antes do dia')

        print('2. O clique e o teclado')
        p.click(f'{col("2026-12-23")} [data-grade-tarefa="gr2"]')
        ok(janela_aberta() == 'Assinar o contrato (teste)', '2. o clique na tarefa abre a janela dela')
        fechar_janela()
        ok(p.is_visible('#agConteudo .ag-semana'), '2. e não sai da Semana')
        p.click(col('2026-12-23'), position={'x': 60, 'y': 130})
        p.wait_for_selector('#agConteudo .ag-dia-layout', timeout=6000)
        ok('23' in (p.text_content('#agNum') or ''), f'2. o clique no resto da coluna abre o dia ({p.text_content("#agNum")})')
        p.click('.ag-view-btn[data-view="semana"]')
        p.wait_for_selector('#agConteudo .ag-semana [data-grade-tarefa="gr1"]', timeout=6000)
        p.focus('[data-grade-tarefa="gr1"]')
        p.keyboard.press('Enter')
        ok(janela_aberta() == 'Ficou pra trás (teste)', '2. o Enter na tarefa abre a janela')
        fechar_janela()
        p.focus('.ag-grade-dia[data-grade-dia="2026-12-24"]')
        rotulo_dia = p.get_attribute('.ag-grade-dia[data-grade-dia="2026-12-24"]', 'aria-label')
        p.keyboard.press('Enter')
        p.wait_for_selector('#agConteudo .ag-dia-layout', timeout=6000)
        ok('24' in (p.text_content('#agNum') or '') and rotulo_dia == 'Abrir o dia: quinta-feira, 24 de dezembro',
           f'2. o Enter no número do dia abre o dia ({rotulo_dia!r})')

        print('3. O Mês')
        p.click('.ag-view-btn[data-view="mes"]')
        p.wait_for_selector('#agConteudo .ag-mes [data-grade-tarefa="gr1"]', timeout=6000)
        passados = p.evaluate("""() => [...document.querySelectorAll('.ag-mo-cell')].filter(c => c.dataset.goto < '2026-12-22')
          .map(c => ({ d: c.dataset.goto, rot: c.querySelectorAll('[data-rotina], .ag-mo-rot').length, seta: c.textContent.includes('↻') }))""")
        ok(passados and all(x['rot'] == 0 and not x['seta'] for x in passados), f'3. os dias que passaram sem rotina nenhuma ({len(passados)} dias)')
        hoje = caixa(cel('2026-12-22'))
        ok(hoje['rot'] and hoje['rot']['texto'] == '↻ 1 de 2 rotinas', f'3. hoje, a linha das diárias ({hoje["rot"]})')
        seg28 = caixa(cel('2026-12-28'))
        ok(any(i['rotina'] == 'rg2' and i['title'] == 'Rotina semanal: Reunião da semana (teste)' for i in seg28['itens']) and seg28['rot'] is None
           and not any(i['rotina'] in ('r1', 'r3') for i in seg28['itens']),
           f'3. a segunda seguinte: a semanal pelo nome, sem as diárias ({[i["texto"] for i in seg28["itens"]]})')
        g1m = next((i for i in caixa(cel('2026-12-21'))['itens'] if i['id'] == 'gr1'), {})
        ok(g1m.get('atrasada') and g1m.get('title', '').startswith('Atrasada · '), '3. a aberta de um dia que passou vem como atrasada')
        trinta = caixa(cel('2026-12-30'))
        ok(len(trinta['itens']) == 3 and trinta['mais'] and trinta['mais'].startswith('+'),
           f'3. o dia cheio: 3 à vista e o "+N mais" ({trinta["mais"]}, {[i["texto"] for i in trinta["itens"]]})')
        p.click(f'{cel("2026-12-23")} [data-grade-tarefa="gr2"]')
        ok(janela_aberta() == 'Assinar o contrato (teste)', '3. o clique na tarefa abre a janela dela')
        fechar_janela()
        ok(p.is_visible('#agConteudo .ag-mes'), '3. e não sai do Mês')

        print('4. No celular')
        p.set_viewport_size({'width': 390, 'height': 800})
        p.wait_for_timeout(300)
        larg = p.evaluate("() => [document.documentElement.scrollWidth, window.innerWidth]")
        ok(larg[0] <= larg[1], f'4. o Mês não rola de lado ({larg})')

        p.close(); b.close()
    srv.shutdown()
    ok(not erros, 'nenhum erro de JavaScript' + (': ' + ' | '.join(erros[:3]) if erros else ''))
    print('\n' + ('TUDO OK' if not falhas else f'{falhas} FALHA(S)'))
    sys.exit(1 if falhas else 0)

if __name__ == '__main__':
    main()
