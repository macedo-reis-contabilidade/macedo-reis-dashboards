"""
Os dois cliques (20/12/2026, a regra 2h): o botão que grava fica desligado enquanto grava, e dois cliques seguidos
gravam uma vez só — sem login e sem banco (o mock do conferir.py; cada consulta demora 200 ms, window.__mockDelay, pro
segundo clique chegar no meio da gravação, como na internet lenta do escritório).

    python tests/harness/dois-cliques.py

Confere, com um duplo clique no botão de gravar:
  1. a pauta nova da Gestão entra uma vez;
  2. a rotina nova das rotinas da Gestão (a janela das rotinas do tarefas-engine.js) entra uma vez;
  3. a situação mudada de uma tarefa nas Tarefas do Fiscal grava uma linha no histórico, não duas;
  4. o sócio e o contato novos da ficha da empresa entram uma vez cada;
  5. o serviço novo do catálogo dos Faturáveis entra uma vez;
  6. a regra nova de ICMS-ST da Conferência SEDIF/DeSTDA entra uma vez;
  7. o andamento da tarefa do mês em Obrigações fiscais entra uma vez;
  8. o "+ tarefa" da sala de guerra da Transição cria uma tarefa só;
  9. o DRE novo do cliente entra uma vez (o botão desligava só depois de ler quem entrou);
e nenhum erro de JavaScript.
Termina com código 1 se alguma checagem falhar. Pré-requisito: pip install playwright e python -m playwright install chromium
"""
import sys, pathlib
sys.dont_write_bytecode = True
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from conferir import montar_site, servir

TOUR = "(() => { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).startsWith('mr_tour_') ? 'ok' : g.call(this, k); }; })()"
# a empresa c1 do banco falso vira pessoa jurídica (a ficha só mostra os sócios da PJ)
PJ = """
(() => {
  let db;
  Object.defineProperty(window, '__mockDb', { configurable: true, get() { return db; }, set(v) {
    db = v;
    const c1 = (v.clientes || []).find(c => c.id === 'c1');
    if (c1) c1.tipo_pessoa = 'PJ';
  } });
})();
"""

falhas = 0
def ok(cond, msg):
    global falhas
    print(('  ✓ ' if cond else '  ✗ ') + msg)
    if not cond: falhas += 1

def pagina(b, base, caminho, erros, extra=None):
    p = b.new_page(viewport={'width': 1400, 'height': 950})
    p.on('pageerror', lambda e: erros.append(f'{caminho}: {e}'))
    p.on('dialog', lambda d: d.accept())
    p.add_init_script(TOUR)
    if extra: p.add_init_script(extra)
    p.goto(base + caminho)
    return p

def lento(p, sim=True):
    p.evaluate("ms => { window.__mockDelay = ms; }", 200 if sim else 0)

def conta(p, tabela, filtro):
    return p.evaluate("([t, f]) => (window.__mockDb[t] || []).filter(new Function('x', 'return ' + f)).length", [tabela, filtro])

def main():
    from playwright.sync_api import sync_playwright
    montar_site()
    srv, porta = servir(); base = f'http://127.0.0.1:{porta}/'
    erros = []
    with sync_playwright() as pw:
        b = pw.chromium.launch()

        print('1. A pauta nova da Gestão')
        p = pagina(b, base, 'gestao.html', erros)
        p.wait_for_selector('#btnNovo', state='visible', timeout=8000); p.wait_for_timeout(400)
        p.click('#btnNovo')
        p.fill('#gTitulo', 'PAUTA DO CLIQUE DUPLO (TESTE)')
        lento(p); p.dblclick('#btnSalvar')
        p.wait_for_function("() => !document.getElementById('modalOverlay').classList.contains('is-open') && !document.getElementById('btnSalvar').disabled", timeout=8000)
        lento(p, False)
        n = conta(p, 'tarefas', "x.titulo === 'PAUTA DO CLIQUE DUPLO (TESTE)'")
        ok(n == 1, f'1. dois cliques no Salvar: a pauta entra uma vez ({n})')
        p.close()

        print('2. A rotina nova das rotinas da Gestão')
        p = pagina(b, base, 'gestao-rotinas.html', erros)
        p.wait_for_selector('.rt-item', timeout=8000)
        p.click('#btnNova')
        p.wait_for_selector('#formRotina', state='visible', timeout=4000)
        p.fill('#rTitulo', 'ROTINA DO CLIQUE DUPLO (TESTE)')
        lento(p); p.dblclick('#btnSalvar')
        p.wait_for_function("() => !document.getElementById('btnSalvar').disabled", timeout=8000)
        p.wait_for_timeout(300); lento(p, False)
        n = conta(p, 'rotinas', "x.titulo === 'ROTINA DO CLIQUE DUPLO (TESTE)'")
        ok(n == 1, f'2. dois cliques no Salvar: a rotina entra uma vez ({n})')
        p.close()

        print('3. A situação de uma tarefa nas Tarefas do Fiscal')
        p = pagina(b, base, 'fiscal-tarefas.html', erros)
        p.wait_for_selector('tr.fa-row-proc[data-id="t63"]', state='attached', timeout=8000)
        p.evaluate("() => document.querySelectorAll('details.fa-grupo').forEach(d => d.open = true)"); p.wait_for_timeout(200)
        p.locator('tr.fa-row-proc[data-id="t63"] td').nth(2).click()
        p.wait_for_selector('#dStatus', state='visible', timeout=4000)
        p.select_option('#dStatus', 'em_andamento')
        lento(p); p.dblclick('#dSalvar')
        p.wait_for_function("() => !document.getElementById('dSalvar').disabled", timeout=8000)
        p.wait_for_timeout(300); lento(p, False)
        n = conta(p, 'tarefa_historico', "x.tarefa_id === 't63' && /^Status alterado para: Em andamento/.test(x.descricao || '')")
        st = p.evaluate("() => window.__mockDb.tarefas.find(t => t.id === 't63').status")
        ok(n == 1 and st == 'em_andamento', f'3. dois cliques no Salvar alterações: uma linha no histórico ({n}) e a situação gravada ({st})')
        p.close()

        print('4. O sócio e o contato novos da ficha da empresa')
        p = pagina(b, base, 'clientes/editar.html?id=c1', erros, PJ)
        p.wait_for_selector('#btnAddSocio', state='visible', timeout=8000)
        p.click('#btnAddSocio')
        p.fill('#socio_nome', 'SÓCIO DO CLIQUE DUPLO (TESTE)')
        lento(p); p.dblclick('#btnSocioSalvar')
        p.wait_for_function("() => !document.getElementById('dialogSocio').open && !document.getElementById('btnSocioSalvar').disabled", timeout=8000)
        lento(p, False)
        n = conta(p, 'socios', "x.nome === 'SÓCIO DO CLIQUE DUPLO (TESTE)'")
        ok(n == 1, f'4. dois cliques no Salvar sócio: o sócio entra uma vez ({n})')
        p.click('#btnAddContato')
        p.fill('#contato_nome', 'CONTATO DO CLIQUE DUPLO (TESTE)')
        lento(p); p.dblclick('#btnContatoSalvar')
        p.wait_for_function("() => !document.getElementById('dialogContato').open && !document.getElementById('btnContatoSalvar').disabled", timeout=8000)
        lento(p, False)
        n = conta(p, 'contatos', "x.nome === 'CONTATO DO CLIQUE DUPLO (TESTE)'")
        ok(n == 1, f'4. dois cliques no Salvar contato: o contato entra uma vez ({n})')
        p.close()

        print('5. O serviço novo do catálogo dos Faturáveis')
        p = pagina(b, base, 'financeiro-faturaveis.html', erros)
        p.wait_for_selector('#btnCatalogo', state='visible', timeout=8000); p.wait_for_timeout(300)
        p.click('#btnCatalogo')
        p.wait_for_selector('#catNome', state='visible', timeout=4000)
        p.fill('#catNome', 'SERVIÇO DO CLIQUE DUPLO (TESTE)')
        p.fill('#catValor', '150')
        lento(p); p.dblclick('#catSalvar')
        p.wait_for_function("() => /adicionado/.test(document.getElementById('catMsg').textContent) && !document.getElementById('catSalvar').disabled", timeout=8000)
        lento(p, False)
        n = conta(p, 'servicos_avulsos', "x.nome === 'SERVIÇO DO CLIQUE DUPLO (TESTE)'")
        ok(n == 1, f'5. dois cliques no Adicionar serviço: o serviço entra uma vez ({n})')
        p.close()

        print('6. A regra nova de ICMS-ST da Conferência SEDIF/DeSTDA')
        p = pagina(b, base, 'fiscal-destda.html', erros)
        p.wait_for_selector('#btnNovaRegra', state='attached', timeout=8000); p.wait_for_timeout(600)
        p.evaluate("() => { document.getElementById('secRegras').open = true; }")
        p.click('#btnNovaRegra')
        p.fill('.ds-regra[data-id=""] [data-campo="nome"]', 'REGRA DO CLIQUE DUPLO (TESTE)')
        p.fill('.ds-regra[data-id=""] [data-campo="ncm"]', '2202')
        p.fill('.ds-regra[data-id=""] [data-campo="ufs"]', 'SP')
        lento(p); p.dblclick('.ds-regra[data-id=""] [data-salvar]')
        p.wait_for_function("() => !document.querySelector('.ds-regra[data-id=\"\"]')", timeout=8000)
        p.wait_for_timeout(500); lento(p, False)
        n = conta(p, 'destda_regras_st', "x.nome === 'REGRA DO CLIQUE DUPLO (TESTE)'")
        ok(n == 1, f'6. dois cliques no Salvar da regra nova: a regra entra uma vez ({n})')
        p.close()

        print('7. O andamento da tarefa do mês em Obrigações fiscais')
        p = pagina(b, base, 'fiscal-obrigacoes.html', erros)
        p.wait_for_selector('#segFiltro button[data-f="todos"]', state='visible', timeout=8000); p.wait_for_timeout(800)
        p.click('#segFiltro button[data-f="todos"]'); p.wait_for_timeout(300)
        p.click('.obr-head[data-rid="o3"]')
        p.wait_for_selector('.obr-cli[data-vid="v4"] .nm', state='attached', timeout=8000)
        p.evaluate("() => document.querySelector('.obr-cli[data-vid=\"v4\"] .nm').click()")
        p.wait_for_selector('#utCampos', state='visible', timeout=5000)
        p.fill('#utNovoAnd', 'ANDAMENTO DO CLIQUE DUPLO (TESTE)')
        lento(p); p.dblclick('#utAddAnd')
        p.wait_for_function("() => !document.getElementById('utAddAnd').disabled && document.getElementById('utNovoAnd').value === ''", timeout=8000)
        p.wait_for_timeout(300); lento(p, False)
        n = conta(p, 'tarefa_historico', "x.descricao === 'ANDAMENTO DO CLIQUE DUPLO (TESTE)'")
        ok(n == 1, f'7. dois cliques no Adicionar andamento: o andamento entra uma vez ({n})')
        p.close()

        print('8. O "+ tarefa" da sala de guerra da Transição')
        p = pagina(b, base, 'comercial-transicao.html?transicao=tx1', erros)
        p.wait_for_selector('#raias [data-add="fiscal"]', state='visible', timeout=8000)
        antes = conta(p, 'tarefas', "x.transicao_id === 'tx1' && x.titulo === 'Nova tarefa'")
        lento(p); p.dblclick('#raias [data-add="fiscal"]')
        p.wait_for_function("() => document.getElementById('ovTarefa').classList.contains('aberto')", timeout=8000)
        p.wait_for_timeout(500); lento(p, False)
        n = conta(p, 'tarefas', "x.transicao_id === 'tx1' && x.titulo === 'Nova tarefa'") - antes
        ok(n == 1, f'8. dois cliques no "+ tarefa": nasce uma tarefa só ({n})')
        p.close()

        print('9. O DRE novo do cliente')
        p = pagina(b, base, 'contabil-dre.html', erros)
        p.wait_for_selector('#selCliente option[value="c1"]', state='attached', timeout=8000)
        p.select_option('#selCliente', 'c1'); p.wait_for_timeout(300)
        p.fill('#inPeriodo', 'Novembro/2026 (clique duplo)')
        lento(p); p.dblclick('#btnSalvar')
        p.wait_for_function("() => !document.getElementById('btnSalvar').disabled", timeout=8000)
        p.wait_for_timeout(400); lento(p, False)
        n = conta(p, 'dre_simples', "x.periodo === 'Novembro/2026 (clique duplo)'")
        ok(n == 1, f'9. dois cliques no Salvar do DRE novo: entra um só ({n})')
        p.close()

        b.close()
    srv.shutdown()
    for e in erros: print('  ✗ erro de JavaScript:', e)
    print(f'\n{falhas + len(erros)} falha(s).' if falhas or erros else '\nTudo certo.')
    sys.exit(1 if falhas or erros else 0)

if __name__ == '__main__':
    main()
