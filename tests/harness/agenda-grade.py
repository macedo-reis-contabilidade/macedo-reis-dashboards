"""A Semana e o Mês da Agenda (20/12/2026): as rotinas diárias deixam de encher todo dia útil (o dia que passou não tem
rotina nenhuma; as diárias, só hoje, pelo nome — desde 29/12/2026, que eram uma contagem, "1 de 2 rotinas" —; nos dias de
depois, só a que não é diária, ou a adiada pra aquele dia), a tarefa abre na janela dela com o clique ou o teclado (o resto da caixa do dia
abre o dia, e o número do dia é um botão), as abertas vêm antes das concluídas e a aberta de um dia que passou vem
como atrasada. Sem login e sem banco: o mock do conferir.py, com o relógio parado numa terça-feira (22/12/2026) e as
tarefas e as rotinas inventadas.

    python tests/harness/agenda-grade.py

Confere:
  1. a Semana: a segunda (passou) sem rotina e com a aberta dela atrasada (a classe, o title e o rótulo); hoje, as diárias
     pelo nome, a feita marcada, e as abertas antes da concluída (a alta primeiro); a quarta com a mensal pelo nome e sem as
     diárias; a quinta com a diária adiada pra ela;
  2. o clique na tarefa abre a janela dela e não sai da Semana; o clique no resto da coluna abre o dia; o Enter na
     tarefa abre a janela, e o Enter no número do dia abre o dia;
  3. o Mês: os dias que passaram sem rotina nenhuma (antes, as duas diárias em todo dia útil), nenhuma contagem de rotinas
     em hoje, a segunda seguinte com a semanal pelo nome; a aberta de um dia que passou em vermelho; o "+N mais"
     contando o resto; o clique na tarefa abre a janela;
  4. no celular (390 px), o Mês não rola de lado;
  5. as de mesmo título num item só (23/12/2026: num dia cheio eram dezenas de itens, quase todos com o mesmo nome): quantas
     empresas faltam, sem a conta das feitas nem a do dia no canto (29/12/2026); a tarefa com a empresa embaixo; o grupo do
     dia que passou, atrasado; as feitas, uma linha cada, as 5 primeiras e o "+N mais"; o clique (e o Enter) no grupo abre
     o dia com ele aberto, e no grupo das feitas, com elas à vista; o grupo arrastado pra outra coluna abre a janela de
     mudar o prazo de várias, já no dia; no Mês, o grupo com o número, e as feitas pelo nome, apagadas, no lugar que sobra;
  6. o feriado pelo nome (na Semana, no Mês, no calendário do painel e na data do dia aberto), a semana que vira o ano com os
     dois anos e o fim de semana vazio mais estreito;
  7. a rotina que ficou pra trás segue na lista de hoje, com o dia dela, até alguém marcar; a que caiu em feriado ou no fim
     de semana muda pro dia útil; adiar abre no próximo dia útil e avisa quando a data não tem expediente;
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
def semear(tarefas, rotinas, so=False):
    return """
(() => {
  const EXTRA = %s, ROT = %s, SO = %s;
  let db;
  Object.defineProperty(window, '__mockDb', { configurable: true, get() { return db; }, set(v) { db = v;
    v.tarefas = (SO ? [] : v.tarefas).concat(EXTRA.map(t => ({ ...t }))); v.rotinas = (SO ? [] : v.rotinas).concat(ROT.map(r => ({ ...r }))); } });
})();
""" % (json.dumps(tarefas, ensure_ascii=False), json.dumps(rotinas, ensure_ascii=False), 'true' if so else 'false')
SEMEAR = semear(TAREFAS, ROTINAS)

# 5 a 7: só estas tarefas e estas rotinas
def D(id, titulo, prazo, empresa=None, prio='media', feita=False):
    x = {'cliente_id': 'cg' + str(len(empresa)), 'clientes': {'nome_principal': empresa, 'cidade': 'Três Coroas'}} if empresa else {}
    if feita: x.update(status='concluida', concluida_em='2026-12-22T09:00:00-03:00', concluida_por='financeiro@macedoereis.com.br')
    return T(id, titulo, 'fiscal', prazo, prio, **x)
UM, DOIS, TRES, QUATRO = 'EMPRESA FICTÍCIA UM LTDA', 'EMPRESA FICTÍCIA DOIS LTDA', 'EMPRESA FICTÍCIA TRÊS E CIA LTDA', 'EMPRESA FICTÍCIA QUATRO E FILHOS LTDA'
GUIA, COBRAR, EXTRATO = 'Enviar a guia do mês (teste)', 'Cobrar o documento (teste)', 'Conferir o extrato (teste)'
EM_GRUPO = [
    D('ga0', 'Urgente da quinta (teste)', '2026-12-24', prio='alta'),
    D('ga1', GUIA, '2026-12-24', UM), D('ga2', GUIA, '2026-12-24', DOIS), D('ga3', GUIA, '2026-12-24', TRES), D('ga4', GUIA, '2026-12-24', QUATRO, feita=True), D('gs1', 'Já feita da segunda (teste)', '2026-12-21', feita=True),
    D('gb1', COBRAR, '2026-12-21', UM), D('gb2', COBRAR, '2026-12-21', DOIS),
    D('gc1', EXTRATO, '2026-12-22', UM, feita=True), D('gc2', EXTRATO, '2026-12-22', DOIS, feita=True),
    *[D(f'gf{i}', f'Feita número {i} (teste)', '2026-12-22', feita=True) for i in range(1, 7)],
    D('gh1', 'Só uma de hoje (teste)', '2026-12-22'),
    D('gd1', 'Assinar o contrato (teste) — ' + UM, '2026-12-23', UM),
]
def R(id, titulo, **x):
    return {'id': id, 'titulo': titulo, 'setor': 'financeiro', 'responsavel': 'Samuel', 'ativo': True, 'ultima_execucao': None, 'adiada_para': None, **x}
DAS_ROTINAS = [
    R('rv1', 'Boletos do mês (teste)', periodicidade='mensal', dia_mes=18, dia_util=False, ultima_execucao='2026-11-18'),
    R('rv2', 'Do dia 25 (teste)', periodicidade='mensal', dia_mes=25, dia_util=False),
    R('rv3', 'Do dia 26, no dia útil (teste)', periodicidade='mensal', dia_mes=26, dia_util=True),
    R('rv4', 'Da sexta (teste)', periodicidade='semanal', dia_semana=5),
    R('rv5', 'Conferir o caixa (teste)', periodicidade='diaria'),
]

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
  const mais = c.querySelector('.ag-mo-mais');
  return { itens, texto: c.textContent, mais: mais ? mais.textContent.trim() : null,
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
        ok(not any(i['rotina'] for i in seg['itens']) and '↻' not in ''.join(i['texto'] for i in seg['itens']),
           f'1. a segunda (passou) não tem rotina nenhuma ({[i["texto"] for i in seg["itens"]]})')
        ok(g1.get('atrasada') and g1.get('title') == 'Atrasada · Ficou pra trás (teste)' and g1.get('rotulo') == 'Abrir a tarefa: Ficou pra trás (teste) (atrasada)',
           f'1. a aberta da segunda vem como atrasada ({g1.get("title")!r}, {g1.get("rotulo")!r})')
        ok(g1.get('cor') == p.evaluate("() => { const s = document.createElement('span'); s.style.color = 'var(--err)'; document.body.append(s); const c = getComputedStyle(s).color; s.remove(); return c; }"),
           f'1. em vermelho ({g1.get("cor")})')
        ter = caixa(col('2026-12-22'))
        ids = [i['id'] for i in ter['itens'] if i['id']]
        diarias = [(i['texto'], i['title'], i['feita']) for i in ter['itens'] if i['rotina']]
        ok(sorted(diarias) == [('↻ Conferir e-mail', 'Rotina diária: Conferir e-mail', True), ('↻ Financeiro escritório: diário', 'Rotina diária: Financeiro escritório: diário', False)],
           f'1. hoje, as diárias pelo nome, a feita marcada ({diarias})')
        ok('rotinas' not in ter['texto'], '1. e nenhuma contagem de rotinas')
        feitas = [i['feita'] for i in ter['itens'] if i['id']]
        ok(ids.index('gr4') < ids.index('gr5') < ids.index('gr3') and feitas == sorted(feitas),
           f'1. as abertas antes das concluídas, a alta antes da baixa ({ids}, {feitas})')
        ok(next(i for i in ter['itens'] if i['id'] == 'gr3')['rotulo'].endswith('(concluída)'), '1. a concluída diz que está concluída')
        qua = caixa(col('2026-12-23'))
        mensal = [i for i in qua['itens'] if i['rotina'] == 'rg1']
        ok(len(mensal) == 1 and mensal[0]['title'] == 'Rotina mensal: Faturamento do mês (teste)'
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
        fundo = p.locator(col('2026-12-23')).bounding_box()
        p.click(col('2026-12-23'), position={'x': 60, 'y': fundo['height'] - 8})   # embaixo dos itens dela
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
        ok('rotinas' not in hoje['texto'] and len(hoje['itens']) >= 3 and (hoje['mais'] or '').startswith('+'), f'3. hoje, as 3 primeiras e o resto no "+N mais", sem contar rotinas ({hoje["mais"]})')
        seg28 = caixa(cel('2026-12-28'))
        ok(any(i['rotina'] == 'rg2' and i['title'] == 'Rotina semanal: Reunião da semana (teste)' for i in seg28['itens'])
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
        p.close()

        p = b.new_page(viewport={'width': 1440, 'height': 1000})
        p.clock.set_fixed_time(TERCA)
        p.add_init_script(TOUR)
        p.add_init_script(semear(EM_GRUPO, DAS_ROTINAS, so=True))
        p.on('pageerror', lambda e: erros.append(str(e)))
        p.goto(base + 'agenda.html')
        p.wait_for_selector('#agConteudo [data-taskid="gh1"]', timeout=10000)
        def abrir_semana(espera='[data-grade-grupo]'):
            p.click('.ag-view-btn[data-view="semana"]')
            p.wait_for_selector(f'#agConteudo .ag-semana {espera}', timeout=6000)
        GRUPO = '''([sel, titulo]) => {
          const g = [...document.querySelectorAll(sel + ' [data-grade-grupo]')].find(e => e.title.startsWith(titulo));
          return g ? { titulo: g.querySelector('.tt').textContent, quantas: g.querySelector('small')?.textContent || null, n: g.querySelector('.n')?.textContent || null,
            title: g.title, rotulo: g.getAttribute('aria-label'), atrasada: g.classList.contains('atrasada'), feita: g.classList.contains('feita'), arrasta: g.getAttribute('draggable') } : null; }'''

        print('5. As de mesmo título num item só')
        abrir_semana()
        qui, quiCol = p.evaluate(GRUPO, [col('2026-12-24'), GUIA]), caixa(col('2026-12-24'))
        ok(qui and qui['titulo'] == GUIA and qui['quantas'] == '3 empresas' and qui['title'] == GUIA + ' · 3 empresas'
           and [(i['id'], i['feita']) for i in quiCol['itens'] if i['id']] == [('ga0', False), ('ga4', True)],
           f'5. a quinta: as guias num item só, com quantas empresas faltam ({qui}, {[(i["id"], i["feita"]) for i in quiCol["itens"] if i["id"]]})')
        ok(qui['rotulo'] == f'Abrir o dia neste grupo: {GUIA}, 3 abertas' and qui['arrasta'] == 'true' and not qui['atrasada'], f'5. o rótulo diz o que o clique faz, e ele se arrasta ({qui["rotulo"]!r})')
        ok(not any(x in p.inner_text('#agConteudo .ag-semana') for x in ('abertas', 'atrasadas', 'zerado', 'feitas')), '5. e nenhum dia com contagem no canto')
        seg = p.evaluate(GRUPO, [col('2026-12-21'), 'Cobrar'])
        ok(seg and seg['atrasada'] and seg['quantas'] == '2 empresas', f'5. o do dia que passou, atrasado ({seg})')
        qua = p.evaluate("""() => { const e = document.querySelector('[data-grade-tarefa="gd1"]'); return [e.querySelector('.tt').textContent, e.querySelector('small').textContent, e.title]; }""")
        ok(qua == ['Assinar o contrato (teste)', UM, 'Assinar o contrato (teste) — ' + UM], f'5. a tarefa sozinha, com a empresa embaixo ({qua})')
        feitas = p.evaluate("""s => [...document.querySelectorAll(s + ' .ag-wk-feitas > *')].map(e => e.textContent.trim())""", col('2026-12-22'))
        ok(len(feitas) == 6 and any(x.startswith(EXTRATO) and x.endswith('2') for x in feitas[:5]) and feitas[5] in ('+2 mais', '+3 mais'),
           f'5. as feitas de hoje, uma linha cada, e o resto contado ({feitas})')
        doGrupo = p.evaluate("s => [...document.querySelectorAll(s + ' .ag-wk-feitas > *')].map(e => e.textContent.trim())", col('2026-12-24'))
        ok(doGrupo == [GUIA + ', ' + QUATRO], f'5. a já feita do grupo que ainda tem aberta, pelo nome e com a empresa, com as feitas do dia ({doGrupo})')

        NO_DIA = '''() => { const b = document.activeElement, l = b && b.closest('.ag-lote');
          return { dia: document.querySelector('#agNum').textContent, titulo: l ? l.querySelector('.ag-card-titulo').textContent : null, aberto: b ? b.getAttribute('aria-expanded') : null,
            itens: l ? [...l.querySelectorAll('.ag-lote-itens [data-taskid]')].filter(e => e.offsetParent).length : 0, feito: !!(l && l.closest('#agFeito')) }; }'''
        p.click(f'{col("2026-12-24")} [data-grade-grupo]')
        p.wait_for_function("() => document.activeElement && document.activeElement.closest('.ag-lote')", timeout=6000)
        d = p.evaluate(NO_DIA)
        ok(d == {'dia': '24', 'titulo': GUIA, 'aberto': 'true', 'itens': 3, 'feito': False}, f'5. o clique abre o dia, com o grupo aberto ({d})')
        abrir_semana()
        p.focus(f'{col("2026-12-22")} [data-grade-grupo]'); p.keyboard.press('Enter')
        p.wait_for_function("() => document.activeElement && document.activeElement.closest('.ag-lote')", timeout=6000)
        d = p.evaluate(NO_DIA)
        ok(d == {'dia': '22', 'titulo': EXTRATO, 'aberto': 'true', 'itens': 2, 'feito': True}, f'5. o Enter no grupo das feitas abre o dia, com elas à vista ({d})')
        abrir_semana()
        r = p.evaluate('''([de, para]) => { const s = document.querySelector(de), a = document.querySelector(para), dt = new DataTransfer(), ev = (t, e) => e.dispatchEvent(new DragEvent(t, { bubbles: true, cancelable: true, dataTransfer: dt }));
          ev('dragstart', s); const marcados = [...document.querySelectorAll('.ag-wk-col[data-pode]')].map(e => e.dataset.goto); ev('dragover', a); ev('drop', a); ev('dragend', s); return marcados; }''',
          [f'{col("2026-12-24")} [data-grade-grupo]', col('2026-12-23')])
        p.wait_for_selector('#lpOverlay.is-open #lpData', timeout=6000)
        jan = [p.text_content('#lpTitulo'), p.input_value('#lpData'), p.locator('#lpLista input:checked').count()]
        ok('2026-12-24' not in r and jan == ['Mudar o prazo de 3 tarefas', '2026-12-23', 3], f'5. arrastado pra quarta, a janela de mudar o prazo das 3, já no dia ({r}, {jan})')
        p.click('#lpCancelar'); p.wait_for_function("() => !document.querySelector('#lpOverlay.is-open')", timeout=4000)
        ok(p.evaluate("() => window.__mockDb.tarefas.filter(t => t.id.startsWith('ga')).every(t => t.prazo === '2026-12-24')"), '5. e nada muda sem confirmar')
        p.click('.ag-view-btn[data-view="mes"]'); p.wait_for_selector('#agConteudo .ag-mes [data-grade-grupo]', timeout=6000)
        mes = p.evaluate("""sels => sels.map(s => { const c = document.querySelector(s); const nome = e => e.querySelector('.t').textContent + (e.querySelector('.n') ? ' ' + e.querySelector('.n').textContent : '');
          return { chips: [...c.querySelectorAll('.ag-mo-chip:not(.feita)')].map(nome), feitas: [...c.querySelectorAll('.ag-mo-chip.feita')].map(nome), mais: c.querySelector('.ag-mo-mais')?.textContent || null }; })""", [cel('2026-12-24'), cel('2026-12-21'), cel('2026-12-22')])
        ok(mes[0]['chips'][:2] == ['Urgente da quinta (teste)', GUIA + ' 3'] and mes[1]['chips'] == [COBRAR + ' 2'], f'5. no Mês, o grupo com quantas são ({mes[0]}, {mes[1]})')
        ok(mes[1]['feitas'] == ['Já feita da segunda (teste)'] and len(mes[2]['chips']) == 3 and mes[2]['feitas'] == [], f'5. e as feitas pelo nome, só no lugar que sobra ({mes[1]}, {mes[2]})')

        print('6. O feriado, os dois anos e o singular')
        natal = p.evaluate("s => [document.querySelector(s + ' .ag-fer')?.textContent, document.querySelector(s).classList.contains('parado')]", cel('2026-12-25'))
        abrir_semana()
        natalS = p.evaluate("s => [document.querySelector(s + ' .ag-fer')?.textContent, document.querySelector(s).classList.contains('parado')]", col('2026-12-25'))
        ok(natal == ['Natal', True] and natalS == ['Natal', True], f'6. o Natal pelo nome, no Mês e na Semana ({natal}, {natalS})')
        lg = p.evaluate("() => ['2026-12-25', '2026-12-26', '2026-12-27'].map(d => Math.round(document.querySelector('.ag-wk-col[data-goto=\"' + d + '\"]').getBoundingClientRect().width))")
        ok(lg[1] < lg[0] * .6 and lg[2] == lg[1], f'6. o fim de semana sem nada fica estreito ({lg})')
        p.click('#agNext')
        p.wait_for_function("() => (document.querySelector('#agDow').textContent || '').startsWith('28')", timeout=6000)
        ok([p.text_content('#agDow'), p.text_content('#agMesAno')] == ['28 de Dezembro a 3 de Janeiro', '2026 e 2027'], f'6. a semana que vira o ano ({p.text_content("#agDow")!r}, {p.text_content("#agMesAno")!r})')
        seg28 = caixa(col('2026-12-28'))
        p.click('#agHoje'); p.click('.ag-view-btn[data-view="dia"]'); p.wait_for_selector('#agCalDias [data-sddia="2026-12-25"]', timeout=6000)
        rot = p.get_attribute('#agCalDias [data-sddia="2026-12-25"]', 'aria-label')
        p.click('#agCalDias [data-sddia="2026-12-25"]'); p.wait_for_function("() => document.querySelector('#agNum').textContent === '25'", timeout=6000)
        em = ' '.join((p.text_content('#agMesAno') or '').split())
        ok(rot == '25 de dezembro, sexta-feira, feriado (Natal)' and em == 'Natal', f'6. no calendário e na data do dia aberto ({rot!r}, {em!r})')

        print('7. As rotinas que não somem')
        abrir_semana()
        nomes = lambda c: [i['rotina'] for i in c['itens'] if i['rotina']]
        ok(nomes(caixa(col('2026-12-24'))) == ['rv2', 'rv4'] and nomes(caixa(col('2026-12-25'))) == [] and nomes(seg28) == ['rv3'],
           f'7. a do dia 25 e a da sexta vêm na quinta, e a do sábado no dia útil, na segunda ({nomes(caixa(col("2026-12-24")))}, {nomes(seg28)})')
        hj = [i for i in caixa(col('2026-12-22'))['itens'] if i['rotina']]
        ok([(i['rotina'], i['title'], i['texto']) for i in hj] == [('rv1', 'Rotina mensal, de 18/12: Boletos do mês (teste)', '↻ Boletos do mês (teste)desde 18/12'), ('rv5', 'Rotina diária: Conferir o caixa (teste)', '↻ Conferir o caixa (teste)')],
           f'7. a do dia 18, que ninguém marcou, está em hoje, com a diária ({hj})')
        p.click('.ag-view-btn[data-view="dia"]'); p.click('#agHoje'); p.wait_for_selector('.sd-rot [data-rotcard="rv1"]', timeout=6000)
        nota = lambda: p.evaluate("() => { const e = document.querySelector('.sd-rot [data-rotcard=\"rv1\"]'); return [e.querySelector('small.parou')?.textContent || null, e.closest('.sd-rot').classList.contains('on')]; }")
        ok(nota() == ['desde 18/12', False], f'7. com o dia dela embaixo do nome ({nota()})')
        p.click('.sd-rot [data-rotcard="rv1"]'); p.wait_for_selector('#raData', state='visible', timeout=4000)
        abre = p.input_value('#raData')
        p.fill('#raData', '2026-12-25')
        ok(abre == '2026-12-23' and p.text_content('#raQuando') == 'É feriado (Natal): a rotina aparece na segunda-feira, 28/12.', f'7. adiar abre no próximo dia útil e avisa do feriado ({abre}, {p.text_content("#raQuando")!r})')
        p.keyboard.press('Escape'); p.wait_for_selector('#raOverlay', state='hidden', timeout=4000)
        p.click('.sd-rot [data-rotid="rv1"]')
        p.wait_for_function("() => window.__mockDb.rotinas.find(r => r.id === 'rv1').ultima_execucao === '2026-12-22'", timeout=6000)
        p.wait_for_function("() => document.querySelector('.sd-rot [data-rotcard=\"rv1\"]').closest('.sd-rot').classList.contains('on')", timeout=6000)
        ok(nota() == [None, True], f'7. marcada, sai o "desde" ({nota()})')
        p.click('.sd-rot [data-rotid="rv1"]')
        p.wait_for_function("() => window.__mockDb.rotinas.find(r => r.id === 'rv1').ultima_execucao === '2026-11-18'", timeout=6000)
        p.wait_for_function("() => document.querySelector('.sd-rot [data-rotcard=\"rv1\"] small.parou')", timeout=6000)
        ok(nota() == ['desde 18/12', False], f'7. desmarcada, volta como era ({nota()})')

        p.close(); b.close()
    srv.shutdown()
    ok(not erros, 'nenhum erro de JavaScript' + (': ' + ' | '.join(erros[:3]) if erros else ''))
    print('\n' + ('TUDO OK' if not falhas else f'{falhas} FALHA(S)'))
    sys.exit(1 if falhas else 0)

if __name__ == '__main__':
    main()
