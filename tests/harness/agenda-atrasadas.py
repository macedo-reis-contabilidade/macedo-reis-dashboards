"""As que ficaram pra trás, no dia de hoje da Agenda (20/12/2026, nas melhorias que o Samuel pediu: na semana de 14/12,
794 prazos mudaram pelo lote da Agenda, quase todos das atrasadas pra hoje). Sem login e sem banco: o mock do
conferir.py, entrando como a Thalia, com o relógio parado numa terça-feira (22/12/2026) e as tarefas inventadas.

    python tests/harness/agenda-atrasadas.py

Confere:
  1. o dia de hoje tem a seção "Ficaram pra trás", recolhida, depois do resto do dia: quantas são (as da Thalia: a da
     Vitória e a concluída, não), quando venceram, o "Trazer pra hoje" e o "Mostrar";
  2. "Mostrar": a prioridade primeiro, depois a que venceu antes; as de mesmo título num grupo, com quando venceram
     (sem conta de feitas), a data em cada linha quando elas variam; a escolha fica no navegador; o título com
     HTML sai como texto;
  3. o círculo conclui na hora, com o "Desfazer" (que devolve);
  4. "Passar pra amanhã" leva pro próximo dia útil (e ela aparece nele em "Pela frente"), com o "Desfazer";
  5. o grupo pede a confirmação (a janela de concluir), sem concluir na hora;
  6. arrastar: passando por cima de uma linha do dia, ela não troca de lugar; solta em hoje, no calendário, vem pra hoje;
  7. "Trazer pra hoje": a janela de mudar o prazo já em hoje, com todas marcadas; desmarcada uma, as outras vêm pro dia
     e a seção fica só com ela; o "Desfazer" da janela devolve;
  8. o filtro de setor vale; noutro dia e na Semana, a seção não aparece;
  9. hoje sem nada marcado: a tela vazia diz que ficaram pra trás, e o botão abre a seção com o foco nela;
 10. no celular, a seção aberta não faz a tela rolar de lado;
e nenhum erro de JavaScript, nem o código do título inventado rodando. Termina com código 1 se alguma checagem falhar.
Pré-requisito: pip install playwright e python -m playwright install chromium
"""
import sys, json, pathlib
sys.dont_write_bytecode = True
try: sys.stdout.reconfigure(encoding='utf-8')
except Exception: pass
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from conferir import montar_site, servir

TERCA = '2026-12-22T10:00:00'
HOJE, QUARTA = '2026-12-22', '2026-12-23'
TOUR = "(() => { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).startsWith('mr_tour_') ? 'ok' : g.call(this, k); }; })()"
XSS_T = '<img src=x onerror="window.__xss=1">Atrasada com HTML (teste)'

def T(id, titulo, prazo, prio='media', cli=None, setor='fiscal', resp='Thalia', **extra):
    t = {'id': id, 'titulo': titulo, 'setor': setor, 'responsavel': resp, 'prazo': prazo, 'status': 'pendente', 'prioridade': prio,
         'cliente_id': ('c-' + id) if cli else None, 'clientes': {'nome_principal': cli, 'documento': '00000000000000'} if cli else None,
         'proposta_id': None, 'hora': None, 'transicao_id': None, 'posicao': 500, 'concluida_em': None, 'concluida_por': None}
    t.update(extra)
    return t

TAREFAS = [
    T('x1', 'PGDAS (teste)', '2026-12-18', cli='ALFA (teste) LTDA'),
    T('x2', 'PGDAS (teste)', '2026-12-18', cli='BETA (teste) LTDA'),
    T('x3', 'PGDAS (teste)', '2026-12-18', cli='GAMA (teste) LTDA'),
    T('x4', 'DEISS (teste)', '2026-12-16', prio='alta', cli='DELTA (teste) LTDA'),
    T('x5', 'ICMS ST (teste)', '2026-12-10', cli='ALFA (teste) LTDA'),
    T('x6', 'ICMS ST (teste)', '2026-12-18', cli='BETA (teste) LTDA'),
    T('x7', 'Conferir o eSocial (teste)', '2026-12-15', setor='dp'),
    T('xs', XSS_T, '2026-12-21'),
    T('xv', 'Da Vitória (teste)', '2026-12-17', resp='Vitória'),
    T('xf', 'Já feita (teste)', '2026-12-17', status='concluida', concluida_em='2026-12-21T15:00:00Z', concluida_por='fiscal@macedoereis.com.br'),
    # uma de hoje, sozinha no resto do dia (a linha por cima da qual a atrasada passa no 6)
    T('h2', 'Conferir o caixa (teste)', HOJE, prio='baixa'),
]
SEMEAR = """
(() => {
  window.__mockEmail = 'fiscal@macedoereis.com.br';
  const EXTRA = %s, VAZIO = %s;
  let db;
  Object.defineProperty(window, '__mockDb', { configurable: true, get() { return db; }, set(v) {
    db = v;
    // fora as atrasadas do mock (as do Samuel e da Adaini): as daqui são as que contam
    if (VAZIO) v.tarefas.forEach(t => { if (t.prazo === '%s' && t.responsavel === 'Thalia') t.prazo = '%s'; });
    v.tarefas = v.tarefas.concat(EXTRA.filter(t => !VAZIO || t.prazo !== '%s').map(t => ({ ...t })));
  } });
})();
"""
def semear(vazio=False):
    return SEMEAR % (json.dumps(TAREFAS, ensure_ascii=False), 'true' if vazio else 'false', HOJE, QUARTA, HOJE)

# pega a origem, passa por cima de uma linha do dia e solta (ou não) no alvo: os eventos do navegador, na ordem
ARRASTA = """([src, alvo, passar]) => {
  const s = document.querySelector(src), a = document.querySelector(alvo), o = passar ? document.querySelector(passar) : null;
  if (!s || !a) return { erro: !s ? 'sem a origem' : 'sem o alvo' };
  const dt = new DataTransfer();
  s.dispatchEvent(new DragEvent('dragstart', { bubbles: true, dataTransfer: dt }));
  let ficou = null;
  if (o) { const r = o.getBoundingClientRect(); o.dispatchEvent(new DragEvent('dragover', { bubbles: true, cancelable: true, dataTransfer: dt, clientY: r.top + 2 })); ficou = !!s.closest('#agAtras'); }
  const ov = new DragEvent('dragover', { bubbles: true, cancelable: true, dataTransfer: dt });
  a.dispatchEvent(ov);
  const d = new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: dt }); a.dispatchEvent(d);
  s.dispatchEvent(new DragEvent('dragend', { bubbles: true, dataTransfer: dt }));
  return { ficou, aceita: ov.defaultPrevented, solta: d.defaultPrevented };
}"""

SECAO = """() => {
  const s = document.getElementById('agAtras');
  if (!s) return null;
  const l = document.getElementById('agAtrasLista'), b = document.getElementById('agAtrasBtn');
  const itens = [...l.children].map(x => x.classList.contains('ag-lote')
    ? { lote: x.querySelector('.ag-lote-cab .ag-card-titulo').textContent, tag: x.querySelector('.ag-lote-cab .ag-tag').textContent,
        quando: (x.querySelector('.ag-lote-cab .st-atras') || {}).textContent || '', prog: /\\d+ de \\d+|feita/.test(x.querySelector('.ag-lote-cab').textContent),
        itens: [...x.querySelectorAll('.ag-item')].map(i => i.dataset.taskid), chips: [...x.querySelectorAll('.ag-item .st-atras')].map(c => c.textContent) }
    : { id: x.dataset.taskid, t: x.querySelector('.ag-card-titulo').firstChild.textContent, quando: (x.querySelector('.st-atras') || {}).textContent || '' });
  const secs = [...document.querySelectorAll('.ag-dia-col > section, .ag-dia-col > .vazio-caixa')].map(x => x.id || x.className.split(' ')[0]);
  return { n: s.querySelector('.ag-cont').textContent, nota: s.querySelector('.ag-sec-nota').textContent, h2: s.querySelector('h2').textContent,
           escondida: l.hidden, expandido: b.getAttribute('aria-expanded'), botao: b.textContent.trim(), hoje: !!document.getElementById('agAtrasHoje'),
           itens, secs };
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
        def nova(vazio=False, largura=1440, altura=1000, contexto=None):
            p = contexto.new_page() if contexto else b.new_page()
            p.set_viewport_size({'width': largura, 'height': altura})
            p.clock.set_fixed_time(TERCA)
            p.add_init_script(TOUR)
            p.add_init_script(semear(vazio))
            p.on('pageerror', lambda e: erros.append(str(e)))
            return p
        ctx = b.new_context()
        p = nova(contexto=ctx)
        tarefa = lambda id: p.evaluate("id => { const t = window.__mockDb.tarefas.find(x => x.id === id); return t ? { prazo: t.prazo, status: t.status } : null; }", id)
        def toast():
            p.wait_for_selector('#agToast.on', timeout=5000)
            return ' '.join(p.text_content('#agToast span').split())
        def esperar_toast(comeco):
            p.wait_for_function("c => { const e = document.querySelector('#agToast.on span'); return e && e.textContent.startsWith(c); }", arg=comeco, timeout=6000)
            return toast()
        secao = lambda: p.evaluate(SECAO)

        p.goto(base + 'agenda.html')
        p.wait_for_selector('#agAtras', timeout=10000)

        print('1. A seção, recolhida, no dia de hoje')
        s = secao()
        ok(s['h2'] == 'Ficaram pra trás' and s['n'] == '8', f'1. "Ficaram pra trás", com as 8 da Thalia (a da Vitória e a concluída, não) ({s["n"]})')
        ok(s['nota'] == 'venceram de 10/12 a 21/12', f'1. quando venceram, da mais antiga à mais nova ("{s["nota"]}")')
        ok(s['escondida'] and s['expandido'] == 'false' and s['botao'] == 'Mostrar' and s['hoje'], '1. recolhida, com o "Mostrar" e o "Trazer pra hoje"')
        secs = s['secs']
        ok('agResto' in secs and secs.index('agAtras') == secs.index('agResto') + 1, f'1. logo depois do resto do dia ({secs})')

        print('2. Mostrar')
        p.click('#agAtrasBtn')
        s = secao()
        ok(not s['escondida'] and s['expandido'] == 'true' and s['botao'] == 'Esconder', '2. aberta, com o "Esconder"')
        it = s['itens']
        ok(it[0].get('id') == 'x4' and it[0].get('quando') == 'venceu 16/12', f'2. a de prioridade alta primeiro, com a data em que venceu ({it[0]})')
        ordem = [x.get('lote') or x.get('id') for x in it]
        ok(ordem == ['x4', 'ICMS ST (teste)', 'x7', 'PGDAS (teste)', 'xs'], f'2. depois, pela que venceu antes ({ordem})')
        pg = next(x for x in it if x.get('lote') == 'PGDAS (teste)')
        ok(pg['tag'] == '3 empresas' and pg['quando'] == 'venceram 18/12' and not pg['prog'] and pg['chips'] == [], f'2. o grupo: "3 empresas", "venceram 18/12", sem conta de feitas e sem a data em cada uma ({pg})')
        ic = next(x for x in it if x.get('lote') == 'ICMS ST (teste)')
        ok(ic['quando'] == 'venceram de 10/12 a 18/12' and ic['chips'] == ['venceu 10/12', 'venceu 18/12'], f'2. com as datas variando, a data em cada linha ({ic})')
        ok(p.evaluate("() => localStorage.getItem('mr_agenda_atras')") == '1', '2. a escolha fica no navegador')
        xs = next(x for x in it if x.get('id') == 'xs')
        ok(xs['t'].startswith('<img src=x') and p.evaluate('() => window.__xss') is None, '2. o título com HTML sai como texto')
        p.reload(); p.wait_for_selector('#agAtras', timeout=10000)
        ok(not secao()['escondida'], '2. recarregada, segue aberta')

        print('3. O círculo conclui na hora')
        p.click('#agAtras [data-concluir="x4"]')
        t = esperar_toast('Concluída')
        ok(t.startswith('Concluída: DEISS (teste)') and tarefa('x4')['status'] == 'concluida', f'3. concluída, com o aviso ("{t}")')
        ok(secao()['n'] == '7' and not p.query_selector('#agAtras [data-taskid="x4"]'), '3. saiu da seção (7)')
        p.click('#agToastDesf')
        p.wait_for_selector('#agAtras [data-taskid="x4"]', timeout=6000)
        ok(tarefa('x4')['status'] != 'concluida' and secao()['n'] == '8', '3. "Desfazer": voltou')

        print('4. Passar pra amanhã')
        p.wait_for_function("() => !document.querySelector('#agToastDesf') || !document.querySelector('#agToast.on')", timeout=8000)
        vem = lambda dia: p.evaluate("""d => { const c = [...document.querySelectorAll('#sdProximos .sd-prox > div')].find(x => x.querySelector('.sd-dia-t').dataset.sddia === d);
          return c ? [...c.querySelectorAll('.sd-tf')].map(x => x.dataset.abrir || x.querySelector('.sd-tf-t').textContent) : []; }""", dia)
        p.click('#agAtras [data-adiar="x7"]')
        t = esperar_toast('Passou')
        ok(t == 'Passou pra amanhã.' and tarefa('x7')['prazo'] == QUARTA, f'4. foi pra quarta ("{t}")')
        ok(not p.query_selector('#agAtras [data-taskid="x7"]'), '4. saiu da seção')
        p.wait_for_function("() => document.querySelector('#sdProximos [data-abrir=\"x7\"]')", timeout=6000)
        ok('x7' in vem(QUARTA), f'4. e está na quarta, em "Pela frente" ({vem(QUARTA)})')
        p.click('#agToastDesf')
        p.wait_for_selector('#agAtras [data-taskid="x7"]', timeout=6000)
        ok(tarefa('x7')['prazo'] == '2026-12-15', '4. "Desfazer": voltou pro prazo de antes')

        print('5. O grupo pede a confirmação')
        p.click('#agAtras .ag-lote [data-lote-concluir]')
        p.wait_for_function("() => document.getElementById('loOverlay').style.display === 'flex'", timeout=5000)
        ok(p.text_content('#loTitulo') == 'Concluir 2 tarefas' and all(tarefa(i)['status'] == 'pendente' for i in ('x5', 'x6')),
           f'5. a janela de concluir as 2 do grupo abriu, e nada foi concluído na hora ("{p.text_content("#loTitulo")}")')
        p.click('#loCancelar'); p.wait_for_timeout(200)

        print('6. Arrastar')
        r = p.evaluate(ARRASTA, ['#agAtras .ag-linha[data-taskid="x7"]', f'#agCalDias .ag-cal-d[data-sddia="{HOJE}"]', '#agResto .ag-linha[data-taskid="h2"]'])
        ok(r.get('ficou') is True, f'6. passando por cima de uma linha do dia, ela não troca de lugar ({r})')
        ok(r.get('aceita') and r.get('solta'), '6. hoje, no calendário, recebe')
        t = esperar_toast('Foi pra')
        ok(t == 'Foi pra hoje.' and tarefa('x7')['prazo'] == HOJE, f'6. veio pra hoje ("{t}")')
        p.wait_for_selector('#agResto [data-taskid="x7"]', timeout=6000)
        ok(not p.query_selector('#agAtras [data-taskid="x7"]'), '6. e está no resto do dia')
        p.click('#agToastDesf')
        p.wait_for_selector('#agAtras [data-taskid="x7"]', timeout=6000)
        ok(tarefa('x7')['prazo'] == '2026-12-15', '6. "Desfazer": voltou')

        print('7. Trazer pra hoje')
        p.wait_for_function("() => !document.querySelector('#agToastDesf') || !document.querySelector('#agToast.on')", timeout=8000)
        p.click('#agAtrasHoje')
        p.wait_for_selector('#lpOverlay.is-open', timeout=5000)
        marcadas = p.evaluate("() => [...document.querySelectorAll('#lpLista input:checked')].map(c => c.dataset.id).sort()")
        ok(p.input_value('#lpData') == HOJE and marcadas == sorted(['x1', 'x2', 'x3', 'x4', 'x5', 'x6', 'x7', 'xs']), f'7. a janela já em hoje, com as 8 marcadas ({marcadas})')
        ok(p.get_attribute(f'#lpCorpo .lp-atalho[data-lp-dia="{HOJE}"]', 'aria-pressed') == 'true', '7. o "Hoje" marcado')
        p.uncheck('#lpLista input[data-id="x5"]')
        ok(p.inner_text('#lpAplicar') == 'Mudar 7 prazos', '7. desmarcada uma, "Mudar 7 prazos"')
        p.click('#lpAplicar')
        p.wait_for_selector('#lpDesfazer', timeout=6000)
        ok(all(tarefa(i)['prazo'] == HOJE for i in ('x1', 'x2', 'x3', 'x4', 'x6', 'x7', 'xs')) and tarefa('x5')['prazo'] == '2026-12-10', '7. as 7 vieram pra hoje; a desmarcada ficou')
        p.wait_for_function("() => { const s = document.getElementById('agAtras'); return s && s.querySelector('.ag-cont').textContent === '1'; }", timeout=6000)
        ok(secao()['n'] == '1' and p.query_selector('#agAtras [data-taskid="x5"]') is not None, '7. a seção ficou só com ela')
        ok(p.query_selector('.ag-dia-col [data-taskid="x4"]') is not None and p.query_selector('#agResto [data-taskid="x1"]') is not None, '7. e as outras estão no dia')
        p.click('#lpDesfazer')
        p.wait_for_function("() => { const s = document.getElementById('agAtras'); return s && s.querySelector('.ag-cont').textContent === '8'; }", timeout=6000)
        ok(tarefa('x1')['prazo'] == '2026-12-18' and tarefa('xs')['prazo'] == '2026-12-21', '7. o "Desfazer" da janela devolve')
        p.click('#lpCancelar'); p.wait_for_timeout(200)

        print('8. O filtro de setor, outro dia e a Semana')
        p.select_option('#fSetor', 'fiscal'); p.wait_for_timeout(300)
        s = secao()
        ok(s['n'] == '7' and not p.query_selector('#agAtras [data-taskid="x7"]'), f'8. com o setor Fiscal, a do DP sai ({s["n"]})')
        p.select_option('#fSetor', ''); p.wait_for_timeout(300)
        p.click('#agNext'); p.wait_for_timeout(400)
        ok(not p.query_selector('#agAtras'), '8. noutro dia, sem a seção')
        p.click('#agHoje'); p.wait_for_selector('#agAtras', timeout=6000)
        p.click('.ag-view-btn[data-view="semana"]'); p.wait_for_timeout(500)
        ok(not p.query_selector('#agAtras'), '8. na Semana, sem a seção')
        p.click('.ag-view-btn[data-view="dia"]'); p.wait_for_selector('#agAtras', timeout=6000)
        p.close()

        print('9. Hoje sem nada marcado')
        ctx2 = b.new_context()
        p = nova(vazio=True, contexto=ctx2)
        p.goto(base + 'agenda.html')
        p.wait_for_selector('.vazio-caixa', timeout=10000)
        v = p.evaluate("() => { const c = document.querySelector('.ag-dia-col .vazio-caixa'); return c ? { t: c.querySelector('.vazio-t').textContent, d: (c.querySelector('.vazio-d') || {}).textContent || '', b: [...c.querySelectorAll('[data-vazio]')].map(x => x.textContent), tipo: c.dataset.tipo } : null; }")
        ok(v and v['t'] == 'Nada marcado pra hoje' and v['d'] == 'Mas 8 ficaram pra trás: estão logo abaixo.' and v['tipo'] == 'vazio', f'9. a tela vazia diz que ficaram pra trás ({v})')
        ok(v and v['b'][0] == 'Ver as que ficaram pra trás', '9. o botão principal leva a elas')
        ok(p.evaluate("() => document.getElementById('agAtrasLista').hidden"), '9. a seção começa recolhida')
        p.click('[data-vazio="ver-atrasadas"]')
        p.wait_for_timeout(300)
        ok(not p.evaluate("() => document.getElementById('agAtrasLista').hidden") and p.evaluate("() => document.activeElement && document.activeElement.id") == 'agAtrasBtn',
           '9. o botão abre a seção, com o foco nela')

        print('10. No celular')
        cel = nova(largura=390, altura=800, contexto=ctx2)
        cel.goto(base + 'agenda.html')
        cel.wait_for_selector('#agAtras', timeout=10000)
        ok(not cel.evaluate("() => document.getElementById('agAtrasLista').hidden"), '10. aberta (a escolha do navegador)')
        larg = cel.evaluate("() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]")
        ok(larg[0] <= larg[1], f'10. sem rolar de lado ({larg})')
        cel.close(); p.close()

        ok(not erros, f'nenhum erro de JavaScript ({erros[:3]})')
        b.close()
    srv.shutdown()
    print('\nResultado: ' + ('TUDO OK' if not falhas else f'{falhas} FALHA(S)'))
    sys.exit(1 if falhas else 0)

if __name__ == '__main__':
    main()
