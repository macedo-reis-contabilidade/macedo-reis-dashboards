"""Mudar a ordem do resto do dia na Agenda com os grupos (21/12/2026, o Samuel: "quando tento trocar uma linha simples
por uma com mais itens, a com itens não se move"). Até ali só a linha se arrastava, só passava por cima de outra linha, e
o grupo (as de mesmo título) ficava onde a ordem antiga dele mandava. Sem login e sem banco: o mock do conferir.py, com o
relógio parado numa terça-feira (22/12/2026) e só as tarefas inventadas deste teste.

    python tests/harness/agenda-reordenar.py

Confere:
  1. a linha passa por cima do grupo e fica depois dele: a ordem fica gravada (o grupo inteiro num lugar só) e volta
     igual quando a lista é desenhada de novo (a Semana e de volta o Dia);
  2. o grupo se arrasta pelo cabeçalho e vai pra antes de uma linha;
  3. o grupo solto noutra prioridade: as três mudam de prioridade, com o aviso e o "Desfazer";
  4. o grupo solto num dia do calendário, ao lado: os dias que recebem ficam marcados e abre a janela de mudar o prazo das três,
     já no dia; "Cancelar" não muda nada e a lista volta pra ordem de antes;
  5. o grupo das que ficaram pra trás não entra no resto do dia (só vai pra um dia);
  6. o "Comece por aqui" não sai do primeiro lugar quando a ordem da mesma prioridade muda;
  7. com o mouse de verdade (o arrastar do navegador), pegando o grupo pelo título;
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

def T(id, titulo, prazo, prio, posicao, cli=None, **extra):
    t = {'id': id, 'titulo': titulo, 'setor': 'fiscal', 'responsavel': 'Samuel', 'prazo': prazo, 'status': 'pendente', 'prioridade': prio,
         'cliente_id': ('c-' + id) if cli else None, 'proposta_id': None, 'hora': None, 'transicao_id': None, 'posicao': posicao,
         'clientes': {'nome_principal': cli, 'documento': '00000000000000'} if cli else None, 'concluida_em': None, 'concluida_por': None}
    t.update(extra)
    return t

HOJE = '2026-12-22'
TAREFAS = [
    T('a1', 'Ligar pro banco (teste)', HOJE, 'alta', None),
    T('m1', 'Revisar a proposta (teste)', HOJE, 'media', 10),
    T('m2', 'Conferir o extrato (teste)', HOJE, 'media', 30),
    T('g1', 'SEDIF (teste)', HOJE, 'media', None, 'ALFA (teste) LTDA'),
    T('g2', 'SEDIF (teste)', HOJE, 'media', None, 'BETA (teste) LTDA'),
    T('g3', 'SEDIF (teste)', HOJE, 'media', None, 'GAMA (teste) LTDA'),
    T('b1', 'Arquivar os documentos (teste)', HOJE, 'baixa', 10),
    T('d1', 'DCTF (teste)', '2026-12-18', 'media', None, 'ALFA (teste) LTDA'),
    T('d2', 'DCTF (teste)', '2026-12-18', 'media', None, 'BETA (teste) LTDA'),
]
GRUPO = ['g1', 'g2', 'g3']
SEMEAR = """
(() => {
  const SO = %s;
  let db;
  Object.defineProperty(window, '__mockDb', { configurable: true, get() { return db; }, set(v) { db = v; v.tarefas = SO.map(t => ({ ...t })); } });
})();
""" % json.dumps(TAREFAS, ensure_ascii=False)

# a ordem de uma lista do resto do dia: o id da linha, ou "grupo:<título>"
ORDEM = """p => [...document.querySelectorAll(`#agResto .ag-lista[data-prio="${p}"] > *`)].map(e =>
  e.matches('.ag-lote') ? 'grupo:' + e.querySelector('.ag-lote-t .ag-card-titulo').textContent : e.dataset.taskid)"""
# o que está no "Comece por aqui": o id da tarefa, ou "grupo:<título>"
FOCO = """() => { const c = document.querySelector('.ag-sec-foco .ag-foco-card'); if (!c) return null;
  return c.dataset.taskid || 'grupo:' + c.querySelector(':scope > .ag-foco-corpo > .ag-card-titulo').textContent; }"""
# pega a alça, passa por cima do alvo (na metade de cima ou na de baixo), solta (ou não) e larga: os eventos, na ordem
RECEBEM = [f'2026-12-{d}' for d in range(23, 32)] + [f'2027-01-{d:02d}' for d in range(1, 11)]   # o calendário de dezembro vai até 10/01
ARRASTA = """([alca, alvo, metade, soltar]) => {
  const s = document.querySelector(alca), a = document.querySelector(alvo);
  if (!s || !a) return { erro: !s ? 'sem a alça' : 'sem o alvo' };
  const dt = new DataTransfer();
  s.dispatchEvent(new DragEvent('dragstart', { bubbles: true, dataTransfer: dt }));
  const marcados = [...document.querySelectorAll('[data-pode]')].map(e => e.dataset.sddia || e.dataset.goto).sort();
  const r = a.getBoundingClientRect();
  const ov = new DragEvent('dragover', { bubbles: true, cancelable: true, dataTransfer: dt, clientX: r.left + 20, clientY: metade === 'cima' ? r.top + 3 : r.bottom - 3 });
  a.dispatchEvent(ov);
  let solta = null;
  if (soltar) { const d = new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: dt }); a.dispatchEvent(d); solta = d.defaultPrevented; }
  s.dispatchEvent(new DragEvent('dragend', { bubbles: true, dataTransfer: dt }));
  return { marcados, aceita: ov.defaultPrevented, solta };
}"""
LINHA = lambda id: f'#agResto .ag-linha[data-taskid="{id}"]'
GRUPO_CAB = '#agResto .ag-lote > .ag-lote-cab'
GRUPO_EL = '#agResto .ag-lote'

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
        p = b.new_page(viewport={'width': 1440, 'height': 1000})
        p.clock.set_fixed_time(TERCA)
        p.add_init_script(TOUR)
        p.add_init_script(SEMEAR)
        p.on('pageerror', lambda e: erros.append(str(e)))
        campo = lambda id, c: p.evaluate("([id, c]) => { const t = window.__mockDb.tarefas.find(x => x.id === id); return t ? t[c] : undefined; }", [id, c])
        pos = lambda ids: [campo(i, 'posicao') for i in ids]
        ordem = lambda prio: p.evaluate(ORDEM, prio)
        def esperar_ordem(prio, esperada, timeout=6000):
            try: p.wait_for_function(f"([p, e]) => JSON.stringify(({ORDEM})(p)) === JSON.stringify(e)", arg=[prio, esperada], timeout=timeout)
            except Exception: pass
            return ordem(prio)
        def esperar_pos(ids, esperada):
            try: p.wait_for_function("([ids, e]) => JSON.stringify(ids.map(i => window.__mockDb.tarefas.find(x => x.id === i).posicao)) === JSON.stringify(e)", arg=[ids, esperada], timeout=6000)
            except Exception: pass
            return pos(ids)
        # a lista desenhada de novo, só com o que está gravado: a Semana e de volta o Dia (o mock do banco recomeça a cada
        # carregamento da página, então recarregar não serve)
        def redesenhar():
            p.click('.ag-view-btn[data-view="semana"]')
            p.wait_for_selector('#agConteudo .ag-semana', timeout=6000)
            p.click('.ag-view-btn[data-view="dia"]')
            p.wait_for_selector('.ag-sec-foco', timeout=6000)
        def esperar_toast(comeco):
            p.wait_for_function("c => { const e = document.querySelector('#agToast.on span'); return e && e.textContent.startsWith(c); }", arg=comeco, timeout=6000)
            return ' '.join(p.text_content('#agToast span').split())

        p.goto(base + 'agenda.html')
        p.wait_for_selector(GRUPO_CAB, timeout=10000)
        ok(p.evaluate(FOCO) == 'a1', f'a tela abre com a alta no "Comece por aqui" ({p.evaluate(FOCO)})')
        o = ordem('media')
        ok(o == ['m1', 'm2', 'grupo:SEDIF (teste)'], f'a Média abre com o grupo no fim, sem lugar na ordem ({o})')
        ok(p.get_attribute(GRUPO_CAB, 'draggable') == 'true', 'o cabeçalho do grupo se arrasta')

        print('1. A linha passa por cima do grupo')
        r = p.evaluate(ARRASTA, [LINHA('m2'), GRUPO_EL, 'baixo', False])
        ok(r.get('aceita'), f'1. o grupo aceita a linha por cima dele ({r})')
        o = esperar_ordem('media', ['m1', 'grupo:SEDIF (teste)', 'm2'])
        ok(o == ['m1', 'grupo:SEDIF (teste)', 'm2'], f'1. a linha ficou depois do grupo ({o})')
        x = esperar_pos(['m1'] + GRUPO + ['m2'], [10, 20, 20, 20, 30])
        ok(x == [10, 20, 20, 20, 30], f'1. a ordem gravada: o grupo inteiro num lugar só ({x})')
        ok(not p.query_selector('#agToast.on'), '1. mudar só a ordem não dá aviso')
        redesenhar()
        o = ordem('media')
        ok(o == ['m1', 'grupo:SEDIF (teste)', 'm2'], f'1. desenhada de novo, a lista mostra a mesma ordem ({o})')

        print('2. O grupo vai pra antes de uma linha')
        r = p.evaluate(ARRASTA, [GRUPO_CAB, LINHA('m1'), 'cima', False])
        ok(r.get('aceita'), f'2. a linha aceita o grupo por cima dela ({r})')
        o = esperar_ordem('media', ['grupo:SEDIF (teste)', 'm1', 'm2'])
        ok(o == ['grupo:SEDIF (teste)', 'm1', 'm2'], f'2. o grupo foi pro primeiro lugar da Média ({o})')
        x = esperar_pos(GRUPO + ['m1', 'm2'], [10, 10, 10, 20, 30])
        ok(x == [10, 10, 10, 20, 30], f'2. a ordem gravada ({x})')

        print('3. O grupo solto noutra prioridade')
        p.evaluate(ARRASTA, [GRUPO_CAB, LINHA('b1'), 'baixo', False])
        t = esperar_toast('As 3')
        ok(t == 'As 3 foram pra prioridade baixa.' and p.is_visible('#agToastDesf'), f'3. o aviso, com o "Desfazer" ("{t}")')
        ok([campo(i, 'prioridade') for i in GRUPO] == ['baixa'] * 3, '3. as três foram pra Baixa')
        o = esperar_ordem('baixa', ['b1', 'grupo:SEDIF (teste)'])
        ok(o == ['b1', 'grupo:SEDIF (teste)'], f'3. o grupo na Baixa, depois da linha ({o})')
        hist = p.evaluate("() => window.__mockDb.tarefa_historico.filter(h => h.tarefa_id === 'g2').map(h => h.descricao)")
        ok(any('pelo atalho da Agenda' in h for h in hist), f'3. a linha no histórico ({hist})')
        p.click('#agToastDesf')
        p.wait_for_selector('#agResto .ag-lista[data-prio="media"] > .ag-lote', timeout=6000)
        ok([campo(i, 'prioridade') for i in GRUPO] == ['media'] * 3, '3. "Desfazer": as três voltaram pra Média')
        p.wait_for_function("() => !document.querySelector('#agToast.on') || !document.querySelector('#agToastDesf') || document.querySelector('#agToast span').textContent.startsWith('A prioridade voltou')", timeout=6000)

        print('4. O grupo solto num dia do calendário')
        antes = ordem('media')
        r = p.evaluate("""([alca, dia]) => {
          const s = document.querySelector(alca), dt = new DataTransfer();
          s.dispatchEvent(new DragEvent('dragstart', { bubbles: true, dataTransfer: dt }));
          const marcados = [...document.querySelectorAll('#agCalDias [data-pode]')].map(e => e.dataset.sddia).sort();
          // no caminho até o dia, o grupo passa por cima da última linha
          const l = document.querySelector('#agResto .ag-lista[data-prio="media"] > :last-child'), rl = l.getBoundingClientRect();
          l.dispatchEvent(new DragEvent('dragover', { bubbles: true, cancelable: true, dataTransfer: dt, clientY: rl.bottom - 2 }));
          const a = document.querySelector(`#agCalDias .ag-cal-d[data-sddia="${dia}"]`);
          const ov = new DragEvent('dragover', { bubbles: true, cancelable: true, dataTransfer: dt }); a.dispatchEvent(ov);
          const d = new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: dt }); a.dispatchEvent(d);
          s.dispatchEvent(new DragEvent('dragend', { bubbles: true, dataTransfer: dt }));
          return { marcados, aceita: ov.defaultPrevented, solta: d.defaultPrevented };
        }""", [GRUPO_CAB, '2026-12-24'])
        ok(r.get('marcados') == RECEBEM, f'4. os dias de quarta em diante recebem o grupo ({r.get("marcados")[:2]} a {r.get("marcados")[-1:]})')
        ok(r.get('aceita') and r.get('solta'), '4. a quinta aceita e recebe')
        p.wait_for_function("() => document.getElementById('lpOverlay').classList.contains('is-open') || getComputedStyle(document.getElementById('lpOverlay')).display !== 'none'", timeout=6000)
        ok(p.text_content('#lpTitulo') == 'Mudar o prazo de 3 tarefas' and p.input_value('#lpData') == '2026-12-24',
           f'4. abre a janela de mudar o prazo das três, já na quinta ({p.text_content("#lpTitulo")}, {p.input_value("#lpData")})')
        p.click('#lpCancelar')
        ok([campo(i, 'prazo') for i in GRUPO] == [HOJE] * 3, '4. "Cancelar": o prazo não muda')
        o = ordem('media')
        ok(o == antes, f'4. e a lista volta pra ordem de antes ({o})')

        print('5. As que ficaram pra trás')
        if p.get_attribute('#agAtrasBtn', 'aria-expanded') != 'true': p.click('#agAtrasBtn')
        p.wait_for_selector('#agAtras .ag-lote > .ag-lote-cab', timeout=6000)
        r = p.evaluate(ARRASTA, ['#agAtras .ag-lote > .ag-lote-cab', LINHA('m1'), 'cima', False])
        ok(r.get('aceita') is False, f'5. o resto do dia não aceita o grupo das atrasadas ({r})')
        ok(r.get('marcados') == ['2026-12-22'] + RECEBEM, f'5. ele só vai pra um dia, de hoje em diante ({r.get("marcados")[:2]} a {r.get("marcados")[-1:]})')
        ok(campo('d1', 'posicao') is None and campo('d1', 'prazo') == '2026-12-18', '5. e nada mudou nelas')

        print('6. O "Comece por aqui" fica no primeiro lugar')
        p.click('[data-concluir="a1"]')
        esperar_toast('Concluída')
        p.wait_for_function(f"() => ({FOCO})() !== 'a1'", timeout=6000)
        foco = p.evaluate(FOCO)
        o = ordem('media')
        ok(foco is not None and len(o) >= 2, f'6. concluída a alta, o "Comece por aqui" é da Média ({foco}; a lista: {o})')
        ultimo = o[-1]
        alca = GRUPO_CAB if ultimo.startswith('grupo:') else LINHA(ultimo)
        primeiro = o[0]
        alvo = GRUPO_EL if primeiro.startswith('grupo:') else LINHA(primeiro)
        p.evaluate(ARRASTA, [alca, alvo, 'cima', False])
        esperada = [ultimo] + o[:-1]
        o2 = esperar_ordem('media', esperada)
        ok(o2 == esperada, f'6. a última foi pro primeiro lugar da lista ({o2})')
        ok(p.evaluate(FOCO) == foco, f'6. e o "Comece por aqui" segue o mesmo ({p.evaluate(FOCO)})')
        x = esperar_pos([foco], [0])
        ok(x == [0], f'6. ele ganhou o primeiro lugar na ordem gravada ({x})')
        redesenhar()
        ok(p.evaluate(FOCO) == foco and ordem('media') == esperada, f'6. desenhada de novo, a mesma ordem e o mesmo "Comece por aqui" ({p.evaluate(FOCO)}, {ordem("media")})')

        print('7. Com o mouse de verdade, pegando o grupo pelo título')
        o = ordem('media')
        if o[0].startswith('grupo:'):
            # o grupo já está em cima: vai pra depois da última linha
            alvo, onde, esperada = LINHA(o[-1]), 'baixo', o[1:] + [o[0]]
        else:
            alvo, onde, esperada = LINHA(o[0]), 'cima', ['grupo:SEDIF (teste)'] + [x for x in o if not x.startswith('grupo:')]
        bx = p.locator(alvo).bounding_box()
        p.drag_and_drop('#agResto .ag-lote > .ag-lote-cab .ag-lote-t', alvo,
                        target_position={'x': 60, 'y': 4 if onde == 'cima' else bx['height'] - 4})
        o2 = esperar_ordem('media', esperada)
        ok(o2 == esperada, f'7. o grupo mudou de lugar ({o} → {o2})')

        p.close(); b.close()
    srv.shutdown()
    ok(not erros, 'nenhum erro de JavaScript' + (': ' + ' | '.join(erros[:3]) if erros else ''))
    print('\n' + ('TUDO OK' if not falhas else f'{falhas} FALHA(S)'))
    sys.exit(1 if falhas else 0)

if __name__ == '__main__':
    main()
