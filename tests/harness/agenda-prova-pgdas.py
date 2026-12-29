"""
A prova da Receita na tarefa do PGDAS (09/12/2026, assets/js/receita-prova.js) — sem login e sem banco (o mock do
conferir.py; as tarefas e as linhas do receita_pgdas inventadas entram por uma armadilha em window.__mockDb).

    python tests/harness/agenda-prova-pgdas.py

Confere:
  1. no resto do dia, a tarefa do PGDAS da empresa que a Receita mostra transmitida tem a etiqueta verde
     "✓ Receita: transmitido dd/mm" (o título diz que transmitido não é conferido); a da empresa sem a transmissão e a de
     outra obrigação, não;
  2. a lista "vencem hoje" mostra a mesma etiqueta;
  3. o editor da tarefa diz "Transmitido segundo a Receita em dd/mm/aaaa (a consulta da ponte de …)", o DAS na consulta e
     o link do perfil da empresa em Integrações › Receita; o da tarefa sem a transmissão não diz nada;
  4. a leitura do receita_pgdas que falha deixa a Agenda como era, sem a etiqueta e sem erro;
e nenhum erro de JavaScript. Termina com código 1 se alguma checagem falhar.
Pré-requisito: pip install playwright e python -m playwright install chromium
"""
import sys, json, pathlib, datetime
sys.dont_write_bytecode = True
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from conferir import montar_site, servir

try: sys.stdout.reconfigure(encoding='utf-8')
except Exception: pass

# o mês das tarefas (a competência fiscal) e a transmissão: datas fixas, que não dependem de hoje
SEMEAR = """
(() => {
  const d = n => { const x = new Date(); x.setDate(x.getDate() + n); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); };
  const T = (id, titulo, cli, cliId, extra = {}) => ({ id, titulo, setor: 'fiscal', responsavel: 'Samuel', prazo: d(0), status: 'pendente', prioridade: 'media',
    cliente_id: cliId, proposta_id: null, hora: null, transicao_id: null, posicao: 500, clientes: { nome_principal: cli, documento: '00000000000000' },
    concluida_em: null, concluida_por: null, origem: 'obrigacao', obrigacao_id: 'o3', competencia_fiscal: '11/2026', ...extra });
  let db;
  Object.defineProperty(window, '__mockDb', { configurable: true, get() { return db; }, set(v) {
    db = v;
    v.tarefas.push(
      T('pg1', 'PGDAS (teste)', 'COMÉRCIO MODELO ME', 'c1'),
      T('pg2', 'PGDAS (teste)', 'EMPRESA EXEMPLO LTDA', 'c2'),
      T('ef1', 'EFD (teste)', 'COMÉRCIO MODELO ME', 'c1', { obrigacao_id: 'o1' })
    );
    v.receita_pgdas = [
      { id: 'rp1', cliente_id: 'c1', competencia: '2026-11', transmitida_em: '2026-12-18T13:00:00Z', das_pago: false, consultado_em: '2026-12-21T11:40:00Z' },
      { id: 'rp2', cliente_id: 'c2', competencia: '2026-11', transmitida_em: null, das_pago: null, consultado_em: '2026-12-21T11:40:00Z' },
      { id: 'rp3', cliente_id: 'c1', competencia: '2026-10', transmitida_em: '2026-11-10T13:00:00Z', das_pago: true, consultado_em: '2026-11-21T11:40:00Z' }
    ];
  } });
})();
"""

falhas = 0
def ok(cond, msg):
    global falhas
    print(('  ✓ ' if cond else '  ✗ ') + msg)
    if not cond: falhas += 1

ERROS = []
def nova_pagina(b, erro_receita=False):
    p = b.new_page(viewport={'width': 1600, 'height': 1100})
    p.on('pageerror', lambda e: ERROS.append(str(e)))
    p.add_init_script("(() => { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).startsWith('mr_tour_') ? 'ok' : g.call(this, k); }; })()")
    p.add_init_script(SEMEAR)
    if erro_receita:
        p.add_init_script("window.__mockErroTabela = { receita_pgdas: 'permission denied for table receita_pgdas' };")
    return p

def abrir_agenda(p, base):
    p.goto(base + 'agenda.html')
    p.wait_for_selector('#agSeuDia', timeout=8000)
    p.wait_for_selector('#agResto .ag-item[data-taskid="pg1"], #agResto .ag-card[data-taskid="pg1"]', state='attached', timeout=8000)

def etiqueta(p, sel):
    return p.evaluate("""s => { const el = document.querySelector(s); if (!el) return null;
      const c = el.querySelector('.st-ok, .t-prova'); return c ? { t: c.textContent.trim(), title: c.getAttribute('title') } : ''; }""", sel)

def main():
    from playwright.sync_api import sync_playwright
    montar_site()
    srv, porta = servir(); base = f'http://127.0.0.1:{porta}/'
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        p = nova_pagina(b)
        abrir_agenda(p, base)

        print('1. O resto do dia')
        e1 = etiqueta(p, '#agResto [data-taskid="pg1"]')
        ok(e1 and e1['t'] == '✓ Receita: transmitido 18/12', f'1. a do PGDAS transmitido tem a etiqueta ({e1})')
        ok(e1 and e1['title'].startswith('Transmitido segundo a Receita em 18/12/2026 (a consulta da ponte de 21/12/2026).')
           and 'não que os números estão certos' in e1['title'], f'1. e o título diz de onde veio e que transmitido não é conferido ({e1 and e1["title"]})')
        ok(etiqueta(p, '#agResto [data-taskid="pg2"]') == '', '1. a do PGDAS sem a transmissão, não')
        ok(etiqueta(p, '#agResto [data-taskid="ef1"]') == '', '1. a de outra obrigação da mesma empresa, não')

        print('2. A visão Lista, em Hoje')
        p.click('.ag-view-btn[data-view="lista"]')
        p.click('#agFoco [data-foco="hoje"]')
        p.wait_for_selector('#agConteudo [data-bstask="pg1"]', timeout=5000)
        e2 = etiqueta(p, '#agConteudo [data-bstask="pg1"]')
        ok(e2 and e2['t'] == '✓ Receita: transmitido 18/12', f'2. a mesma etiqueta na lista ({e2})')
        ok(etiqueta(p, '#agConteudo [data-bstask="pg2"]') == '', '2. e nada na sem transmissão')
        p.click('.ag-view-btn[data-view="dia"]')

        print('3. O editor')
        p.evaluate("() => document.querySelector('#agResto [data-taskid=\"pg1\"] [data-abrir], #agResto [data-taskid=\"pg1\"]').click()")
        p.wait_for_selector('#detOverlay.is-open', timeout=5000)
        p.wait_for_selector('#dProvaWrap:not([hidden])', timeout=5000)
        txt = ' '.join(p.text_content('#dProvaWrap').split())
        ok(txt.startswith('✓ Transmitido segundo a Receita em 18/12/2026 (a consulta da ponte de 21/12/2026).'), f'3. a linha da Receita ("{txt}")')
        ok('O DAS estava sem pagar na consulta (pode ter sido pago depois).' in txt, '3. com o DAS na consulta')
        ok(p.get_attribute('#dProvaWrap a', 'href') == 'integracao-receita.html?empresa=c1', f'3. e o link do perfil da empresa ({p.get_attribute("#dProvaWrap a", "href")})')
        p.click('#detClose')
        p.evaluate("() => document.querySelector('#agResto [data-taskid=\"pg2\"] [data-abrir], #agResto [data-taskid=\"pg2\"]').click()")
        p.wait_for_selector('#detOverlay.is-open', timeout=5000)
        p.wait_for_timeout(300)
        ok(p.evaluate("() => document.getElementById('dProvaWrap').hidden"), '3. o da tarefa sem a transmissão não diz nada')
        p.close()

        print('4. A leitura que falha')
        p = nova_pagina(b, erro_receita=True)
        abrir_agenda(p, base)
        p.wait_for_timeout(400)
        ok(etiqueta(p, '#agResto [data-taskid="pg1"]') == '', '4. sem a etiqueta, e a Agenda abre como era')
        ok(p.is_visible('#agResto [data-taskid="pg2"]'), '4. com as tarefas na tela')
        p.close()

        b.close()
    srv.shutdown()
    for e in ERROS: print('  ✗ erro de JavaScript:', e)
    print(f'\n{falhas + len(ERROS)} falha(s).' if falhas or ERROS else '\nTudo certo.')
    sys.exit(1 if falhas or ERROS else 0)

if __name__ == '__main__':
    main()
