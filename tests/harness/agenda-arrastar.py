"""Arrastar a tarefa pra outro dia na Agenda (20/12/2026): na visão Dia, a linha do resto do dia solta num dia do
calendário, ao lado (29/12/2026: eram os cinco dias da semana); na visão Semana, a tarefa aberta solta noutra coluna. O prazo muda na hora, com o "Desfazer", pela
regra do "Passar pra amanhã". Sem login e sem banco: o mock do conferir.py, com o relógio parado numa terça-feira
(22/12/2026, a semana do Natal) e as tarefas inventadas.

    python tests/harness/agenda-arrastar.py

Confere:
  1. a visão Dia: ao pegar a linha, os dias que recebem ficam marcados (de quarta em diante, também os de janeiro que o
     calendário mostra; nem a segunda, que passou, nem a terça, que é o dia dela); a segunda não aceita; solta na quinta,
     ela sai do dia na hora, o prazo muda, o aviso diz "Foi pra quinta-feira, 24 de dezembro." com o "Desfazer", ela
     aparece na quinta em "Pela frente", a linha no histórico diz "pelo atalho da Agenda" e a ordem da lista não muda (a
     linha passou por cima de outra antes de ir pro dia); "Desfazer" devolve; solta em 04/01, o mesmo;
  2. a sexta, 25/12, é feriado: o aviso diz;
  3. a tarefa de uma admissão: o prazo vem da ficha, o aviso diz onde mudar e ela volta pro dia;
  4. a visão Semana: a aberta se arrasta (a feita e a rotina não), com o título inteiro no title; as colunas de hoje em
     diante recebem, menos a dela; solta no sábado, ela vai pra coluna dele;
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

def T(id, titulo, setor, prazo, prio, posicao, **extra):
    t = {'id': id, 'titulo': titulo, 'setor': setor, 'responsavel': 'Samuel', 'prazo': prazo, 'status': 'pendente', 'prioridade': prio,
         'cliente_id': None, 'proposta_id': None, 'hora': None, 'transicao_id': None, 'posicao': posicao, 'clientes': None,
         'concluida_em': None, 'concluida_por': None}
    t.update(extra)
    return t

TAREFAS = [
    T('ar1', 'Revisar o contrato de prestação (teste)', 'comercial', '2026-12-22', 'media', 10),
    T('ar2', 'Conferir o extrato do mês (teste)', 'financeiro', '2026-12-22', 'media', 20),
    T('ar3', 'Registrar a admissão (teste)', 'dp', '2026-12-22', 'baixa', 5, admissao_id='adm-teste'),
    T('ar4', 'Já feita hoje (teste)', 'fiscal', '2026-12-22', 'media', 30, status='concluida',
      concluida_em='2026-12-22T09:00:00-03:00', concluida_por='financeiro@macedoereis.com.br'),
]
SEMEAR = """
(() => {
  const EXTRA = %s;
  let db;
  Object.defineProperty(window, '__mockDb', { configurable: true, get() { return db; }, set(v) { db = v; v.tarefas = v.tarefas.concat(EXTRA.map(t => ({ ...t }))); } });
})();
""" % json.dumps(TAREFAS, ensure_ascii=False)

# pega a origem, passa (se pedir) por cima de outra linha, chega no alvo e solta (ou não): os eventos do navegador, na ordem
RECEBEM = [f'2026-12-{d}' for d in range(23, 32)] + [f'2027-01-{d:02d}' for d in range(1, 11)]   # o calendário de dezembro vai até 10/01
ARRASTA = """([src, alvo, soltar, passar]) => {
  const s = document.querySelector(src), a = document.querySelector(alvo);
  if (!s || !a) return { erro: !s ? 'sem a origem' : 'sem o alvo' };
  const dt = new DataTransfer();
  s.dispatchEvent(new DragEvent('dragstart', { bubbles: true, dataTransfer: dt }));
  const marcados = [...document.querySelectorAll('[data-pode]')].map(e => e.dataset.sddia || e.dataset.goto).sort();
  const recebe = !!document.querySelector('.recebe');
  if (passar) { const o = document.querySelector(passar), r = o.getBoundingClientRect(); o.dispatchEvent(new DragEvent('dragover', { bubbles: true, cancelable: true, dataTransfer: dt, clientY: r.top + 2 })); }
  const ordemNaTela = [...document.querySelectorAll('#agResto .ag-lista[data-prio="media"] > .ag-linha')].map(e => e.dataset.taskid);
  const ov = new DragEvent('dragover', { bubbles: true, cancelable: true, dataTransfer: dt });
  a.dispatchEvent(ov);
  const alvoMarcado = a.classList.contains('alvo');
  let solta = null;
  if (soltar) { const d = new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: dt }); a.dispatchEvent(d); solta = d.defaultPrevented; }
  s.dispatchEvent(new DragEvent('dragend', { bubbles: true, dataTransfer: dt }));
  return { marcados, recebe, ordemNaTela, aceita: ov.defaultPrevented, alvoMarcado, solta,
           sobrou: !!document.querySelector('.recebe') || !!document.querySelector('[data-pode]') || !!document.querySelector('.alvo') };
}"""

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
        tarefa = lambda id: p.evaluate("id => { const t = window.__mockDb.tarefas.find(x => x.id === id); return t ? { prazo: t.prazo, posicao: t.posicao } : null; }", id)
        def toast():
            p.wait_for_selector('#agToast.on', timeout=5000)
            return ' '.join(p.text_content('#agToast span').split())
        def esperar_toast(comeco):
            p.wait_for_function("c => { const e = document.querySelector('#agToast.on span'); return e && e.textContent.startsWith(c); }", arg=comeco, timeout=6000)
            return toast()
        # as tarefas de um dia em "Pela frente"
        vem = lambda dia: p.evaluate("""d => { const c = [...document.querySelectorAll('#sdProximos .sd-prox > div')].find(x => x.querySelector('.sd-dia-t').dataset.sddia === d);
          return c ? [...c.querySelectorAll('.sd-tf')].map(x => x.dataset.abrir || x.querySelector('.sd-tf-t').textContent) : []; }""", dia)

        p.goto(base + 'agenda.html')
        p.wait_for_selector('#agResto .ag-linha[data-taskid="ar1"]', timeout=10000)

        print('1. Na visão Dia, solta num dia do calendário')
        r = p.evaluate(ARRASTA, ['#agResto .ag-linha[data-taskid="ar1"]', '#agCalDias .ag-cal-d[data-sddia="2026-12-21"]', False, None])
        ok(r.get('recebe') and r.get('marcados') == RECEBEM, f'1. ao pegar a linha, os dias de quarta em diante recebem; a segunda (passou) e a terça (o dia dela), não ({r.get("marcados")[:2]} a {r.get("marcados")[-1:]})')
        ok(r.get('aceita') is False and not r.get('alvoMarcado') and not r.get('sobrou'), '1. a segunda não aceita, e ao largar nada fica marcado')
        ok(tarefa('ar1')['prazo'] == '2026-12-22', '1. largada fora de um dia, nada muda')
        r = p.evaluate(ARRASTA, ['#agResto .ag-linha[data-taskid="ar1"]', '#agCalDias .ag-cal-d[data-sddia="2026-12-24"]', True, '#agResto .ag-linha[data-taskid="ar2"]'])
        ok(r.get('aceita') and r.get('alvoMarcado') and r.get('solta'), '1. a quinta aceita, fica marcada e recebe')
        ok(r.get('ordemNaTela', [])[:2] == ['ar1', 'ar2'], f'1. no caminho, a linha passou por cima de outra ({r.get("ordemNaTela")})')
        t = esperar_toast('Foi pra')
        ok(t == 'Foi pra quinta-feira, 24 de dezembro.' and p.is_visible('#agToastDesf'), f'1. o aviso, com o "Desfazer" ("{t}")')
        ok(tarefa('ar1')['prazo'] == '2026-12-24', '1. o prazo mudou pra quinta')
        ok(not p.query_selector('#agResto [data-taskid="ar1"]'), '1. e ela saiu do dia')
        ok('ar1' in vem('2026-12-24') and not r.get('sobrou'), f'1. e está na quinta, em "Pela frente" ({vem("2026-12-24")})')
        ok(tarefa('ar2')['posicao'] == 20 and tarefa('ar1')['posicao'] == 10, '1. a ordem da lista não mudou (o arrasto foi pro dia)')
        hist = p.evaluate("() => window.__mockDb.tarefa_historico.filter(h => h.tarefa_id === 'ar1').map(h => h.descricao)")
        ok(any('pelo atalho da Agenda' in h for h in hist), f'1. a linha no histórico ({hist})')
        p.click('#agToastDesf')
        p.wait_for_selector('#agResto [data-taskid="ar1"]', timeout=6000)
        ok(tarefa('ar1')['prazo'] == '2026-12-22' and 'ar1' not in vem('2026-12-24'), '1. "Desfazer": voltou pra terça')
        p.wait_for_function("() => !document.querySelector('#agToast.on') || !document.querySelector('#agToastDesf')", timeout=6000)
        p.evaluate(ARRASTA, ['#agResto .ag-linha[data-taskid="ar1"]', '#agCalDias .ag-cal-d[data-sddia="2027-01-04"]', True, None])
        t = esperar_toast('Foi pra segunda')
        ok(t == 'Foi pra segunda-feira, 4 de janeiro.' and tarefa('ar1')['prazo'] == '2027-01-04', f'1. um dia do mês que vem também recebe ("{t}")')
        p.click('#agToastDesf')
        p.wait_for_selector('#agResto [data-taskid="ar1"]', timeout=6000)

        print('2. A sexta é feriado')
        p.wait_for_function("() => !document.querySelector('#agToast.on') || !document.querySelector('#agToastDesf')", timeout=6000)
        p.evaluate(ARRASTA, ['#agResto .ag-linha[data-taskid="ar2"]', '#agCalDias .ag-cal-d[data-sddia="2026-12-25"]', True, None])
        t = esperar_toast('Foi pra sexta')
        ok(t == 'Foi pra sexta-feira, 25 de dezembro, que é feriado.' and tarefa('ar2')['prazo'] == '2026-12-25', f'2. o aviso diz que é feriado ("{t}")')
        p.click('#agToastDesf')
        p.wait_for_selector('#agResto [data-taskid="ar2"]', timeout=6000)
        ok(tarefa('ar2')['prazo'] == '2026-12-22', '2. "Desfazer": voltou')

        print('3. A tarefa de uma admissão')
        p.evaluate(ARRASTA, ['#agResto .ag-linha[data-taskid="ar3"]', '#agCalDias .ag-cal-d[data-sddia="2026-12-23"]', True, None])
        t = esperar_toast('O prazo')
        ok(t == 'O prazo da admissão vem da ficha: mude em Admissões.', f'3. o aviso diz onde mudar ("{t}")')
        p.wait_for_selector('#agResto [data-taskid="ar3"]', timeout=6000)
        ok(tarefa('ar3')['prazo'] == '2026-12-22', '3. e ela segue no dia')

        print('4. Na visão Semana, solta noutra coluna')
        p.click('.ag-view-btn[data-view="semana"]')
        p.wait_for_selector('#agConteudo .ag-semana .ag-wk-item[data-taskid="ar1"]', timeout=6000)
        it = p.evaluate("""() => { const a = document.querySelector('.ag-wk-item[data-taskid="ar1"]');
          const feita = [...document.querySelectorAll('.ag-wk-col[data-goto="2026-12-22"] .ag-wk-item.feita')].find(e => e.textContent.includes('Já feita hoje'));
          const rot = [...document.querySelectorAll('.ag-wk-item')].filter(e => e.textContent.includes('↻'));
          return { arrasta: a.getAttribute('draggable'), title: a.title, feita: feita ? feita.getAttribute('draggable') : 'sem a feita',
                   rotinas: rot.length, rotinaArrasta: rot.some(e => e.hasAttribute('draggable')) }; }""")
        ok(it['arrasta'] == 'true' and it['title'] == 'Revisar o contrato de prestação (teste)', f'4. a aberta se arrasta, com o título inteiro no title ({it})')
        ok(it['feita'] is None and not it['rotinaArrasta'], f'4. a feita e a rotina, não ({it["feita"]}, {it["rotinas"]} rotinas)')
        r = p.evaluate(ARRASTA, ['.ag-wk-item[data-taskid="ar1"]', '.ag-wk-col[data-goto="2026-12-26"]', True, None])
        ok(r.get('marcados') == ['2026-12-23', '2026-12-24', '2026-12-25', '2026-12-26', '2026-12-27'] and r.get('aceita') and r.get('solta'),
           f'4. de hoje em diante recebem, menos a terça dela; o sábado aceita ({r.get("marcados")})')
        t = esperar_toast('Foi pra')
        ok(t == 'Foi pra sábado, 26 de dezembro.' and tarefa('ar1')['prazo'] == '2026-12-26', f'4. o prazo mudou pro sábado ("{t}")')
        p.wait_for_selector('.ag-wk-col[data-goto="2026-12-26"] .ag-wk-item[data-taskid="ar1"]', timeout=6000)
        ok(not p.query_selector('.ag-wk-col[data-goto="2026-12-22"] .ag-wk-item[data-taskid="ar1"]') and not r.get('sobrou'), '4. e ela foi pra coluna do sábado')

        p.close(); b.close()
    srv.shutdown()
    ok(not erros, 'nenhum erro de JavaScript' + (': ' + ' | '.join(erros[:3]) if erros else ''))
    print('\n' + ('TUDO OK' if not falhas else f'{falhas} FALHA(S)'))
    sys.exit(1 if falhas else 0)

if __name__ == '__main__':
    main()
