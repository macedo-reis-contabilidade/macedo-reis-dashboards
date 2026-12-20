"""
As telas quando a leitura do banco falha (19/12/2026, nas melhorias gerais que o Samuel pediu) — sem login e sem banco
(o mock do conferir.py; a falha pelo window.__mockErroTabela, as tarefas inventadas por uma armadilha em window.__mockDb).
Antes, a leitura que voltava com erro virava uma lista vazia, e a tela dizia "Nada marcado pra hoje", "Dia zerado",
"Em dia", "Nenhuma rotina ainda" ou "Nenhuma transição ainda", como se não houvesse nada.

    python tests/harness/leitura-que-falha.py

Confere:
  1. as tarefas que não chegam: o aviso "Não consegui ler a Agenda agora." com o "Tentar de novo", e nada de
     "Nada marcado" nem "Dia zerado"; as listas de todas as datas com o traço, não com zero; a frase do alto diz que não
     conseguiu e a tira dos dias sai; a lista das atrasadas diz o mesmo, não "Nada aqui";
  2. "Tentar de novo" com o banco de volta: as tarefas aparecem, o aviso some e os números voltam;
  3. a releitura que falha depois (o assistente mudou tarefas): as tarefas que estavam ficam, com o aviso "Não consegui
     atualizar a Agenda agora."; com o banco de volta, o "Tentar de novo" tira o aviso;
  4. as rotinas que não chegam com as tarefas do dia feitas: nada de "Dia zerado", e o aviso;
  5. a busca que falha diz que falhou, e não "nada encontrado"; com o banco de volta, o "Tentar de novo" busca de novo;
  6. a internet que volta (o evento "online") tenta de novo sozinha;
  7. o Painel central e a tela Setores: sem as tarefas, os cards ficam com o traço, nunca com o "Em dia";
  8. as Tarefas recorrentes (a aba das Tarefas do DP): "Não consegui ler as tarefas recorrentes agora.", não "Nenhuma
     rotina ainda."; com o banco de volta, o "Tentar de novo" traz a lista;
  9. a Transição: "Não consegui ler as transições agora.", não "Nenhuma transição ainda"; o "Tentar de novo" traz a lista;
 10. a Reforma Tributária: "Não consegui ler os casos agora.", não "Nenhum cliente neste filtro";
e nenhum erro de JavaScript. Termina com código 1 se alguma checagem falhar.
Pré-requisito: pip install playwright e python -m playwright install chromium
"""
import sys, pathlib
sys.dont_write_bytecode = True
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from conferir import montar_site, servir

try: sys.stdout.reconfigure(encoding='utf-8')
except Exception: pass

# as tarefas do Samuel hoje (além das do mock); com ZERAR, todas as de hoje dele concluídas
SEMEAR = """
(() => {
  const ZERAR = %s;
  const d = n => { const x = new Date(); x.setDate(x.getDate() + n); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); };
  const T = (id, titulo, prazo, prio) => ({ id, titulo, setor: 'fiscal', responsavel: 'Samuel', prazo, status: 'pendente', prioridade: prio, cliente_id: null,
    proposta_id: null, hora: null, transicao_id: null, posicao: 500, clientes: null, concluida_em: null, concluida_por: null });
  let db;
  Object.defineProperty(window, '__mockDb', { configurable: true, get() { return db; }, set(v) {
    db = v;
    v.tarefas.push(T('fa1', 'Conferir a folha do mês (teste)', d(0), 'alta'), T('fa2', 'Mandar a guia do ISS (teste)', d(0), 'media'),
                   T('fa3', 'Responder o cliente atrasado (teste)', d(-3), 'media'));
    if (ZERAR) v.tarefas.forEach(t => { if (t.prazo === d(0) && ['samuel', 'ambos'].includes(String(t.responsavel).toLowerCase()) && t.status !== 'concluida') {
      t.status = 'concluida'; t.concluida_em = new Date().toISOString(); t.concluida_por = 'financeiro@macedoereis.com.br'; } });
  } });
})();
"""

falhas = 0
def ok(cond, msg):
    global falhas
    print(('  ✓ ' if cond else '  ✗ ') + msg)
    if not cond: falhas += 1

ERROS = []
def nova_pagina(b, erro=None, zerar=False):
    p = b.new_page(viewport={'width': 1500, 'height': 1000})
    p.on('pageerror', lambda e: ERROS.append(str(e)))
    p.add_init_script("(() => { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).startsWith('mr_tour_') ? 'ok' : g.call(this, k); }; })()")
    p.add_init_script(SEMEAR % ('true' if zerar else 'false'))
    if erro: p.add_init_script('window.__mockErroTabela = ' + erro + ';')
    p.add_init_script("""window.__eventos = []; window.addEventListener('mr:comemorar', e => window.__eventos.push(e.detail));""")
    return p

def texto(p, sel):
    el = p.query_selector(sel)
    return ' '.join((el.text_content() or '').split()) if el else ''

def conteudo(p):
    return texto(p, '#agConteudo')

def esperar_conteudo(p, trecho, timeout=6000):
    p.wait_for_function("t => (document.getElementById('agConteudo').textContent || '').includes(t)", arg=trecho, timeout=timeout)

def focos(p):
    return [texto(p, '#' + i) for i in ('fcAtras', 'fcHoje', 'fc7', 'fcMes')]

def main():
    from playwright.sync_api import sync_playwright
    montar_site()
    srv, porta = servir(); base = f'http://127.0.0.1:{porta}/'
    with sync_playwright() as pw:
        b = pw.chromium.launch()

        print('1. As tarefas que não chegam')
        p = nova_pagina(b, erro="{ tarefas: 'sem rede (teste)' }")
        p.goto(base + 'agenda.html')
        esperar_conteudo(p, 'Não consegui ler a Agenda agora.')
        c = conteudo(p)
        ok(p.is_visible('.ag-falha [data-ag-tentar]'), '1. o aviso com o "Tentar de novo"')
        ok(p.get_attribute('.ag-falha', 'role') == 'alert', '1. o aviso é lido pelo leitor de tela (role="alert")')
        ok('Nada marcado' not in c and 'Dia zerado' not in c, f'1. nem "Nada marcado" nem "Dia zerado" ({c[:120]})')
        ok(focos(p) == ['–', '–', '–', '–'], f'1. as listas de todas as datas com o traço, não com zero ({focos(p)})')
        ok('Não consegui ler a Agenda agora.' in texto(p, '#agFrase'), f'1. a frase do alto diz que não conseguiu ("{texto(p, "#agFrase")}")')
        ok(p.eval_on_selector('#agSemana', 'el => el.hidden'), '1. a tira dos dias sai (os números seriam zero)')
        p.click('#agFoco [data-foco="atrasadas"]')
        p.wait_for_timeout(200)
        c = conteudo(p)
        ok('Não consegui ler a Agenda agora.' in c and 'Nada aqui' not in c, f'1. a lista das atrasadas diz que não conseguiu, não "Nada aqui" ({c[:100]})')
        p.click('#agFoco [data-foco="atrasadas"]')   # volta ao dia
        p.wait_for_timeout(150)

        print('2. "Tentar de novo" com o banco de volta')
        p.evaluate('() => { window.__mockErroTabela = null; }')
        p.click('.ag-falha [data-ag-tentar]')
        esperar_conteudo(p, 'Conferir a folha do mês (teste)')
        c = conteudo(p)
        ok(not p.query_selector('.ag-falha'), '2. o aviso some')
        ok('Mandar a guia do ISS (teste)' in c, '2. as tarefas do dia aparecem')
        n = focos(p)
        ok(all(x.isdigit() for x in n) and int(n[0]) >= 1, f'2. os números voltam, com a atrasada ({n})')
        ok(not p.eval_on_selector('#agSemana', 'el => el.hidden'), '2. a tira dos dias volta')
        ok('Não consegui' not in texto(p, '#agFrase'), f'2. a frase do alto volta ao normal ("{texto(p, "#agFrase")}")')

        print('3. A releitura que falha depois')
        p.evaluate("() => { window.__mockErroTabela = { tarefas: 'sem rede (teste)' }; window.dispatchEvent(new CustomEvent('mr:tarefas-mudaram')); }")
        esperar_conteudo(p, 'Não consegui atualizar a Agenda agora.')
        c = conteudo(p)
        ok('Conferir a folha do mês (teste)' in c and 'Mandar a guia do ISS (teste)' in c, '3. as tarefas que estavam ficam na tela')
        ok('O que está na tela pode estar desatualizado.' in c, '3. e o aviso diz que podem estar desatualizadas')
        n2 = focos(p)
        ok(n2 == n, f'3. os números de antes ficam, sem zerar ({n2})')
        p.evaluate('() => { window.__mockErroTabela = null; }')
        p.click('.ag-falha [data-ag-tentar]')
        p.wait_for_function("() => !document.querySelector('.ag-falha')", timeout=6000)
        ok('Conferir a folha do mês (teste)' in conteudo(p), '3. com o banco de volta, o "Tentar de novo" tira o aviso')
        p.close()

        print('4. As rotinas que não chegam, com as tarefas do dia feitas')
        p = nova_pagina(b, erro="{ rotinas: 'sem rede (teste)' }", zerar=True)
        p.goto(base + 'agenda.html')
        esperar_conteudo(p, 'Não consegui ler a Agenda agora.')
        c = conteudo(p)
        ok('Dia zerado' not in c and 'Dia zerado' not in texto(p, '#agFrase'), f'4. nada de "Dia zerado" ({c[:100]})')
        ok(not p.evaluate('() => window.__eventos.length'), '4. e a carinha não comemora')
        p.evaluate('() => { window.__mockErroTabela = null; }')
        p.click('.ag-falha [data-ag-tentar]')
        p.wait_for_function("() => !document.querySelector('.ag-falha')", timeout=6000)
        ok(not p.query_selector('.ag-falha'), '4. com as rotinas de volta, o aviso some')
        p.close()

        print('5. A busca que falha')
        p = nova_pagina(b)
        p.goto(base + 'agenda.html')
        esperar_conteudo(p, 'Conferir a folha do mês (teste)')
        p.evaluate("() => { window.__mockErroTabela = { tarefas: 'sem rede (teste)' }; }")
        p.fill('#agBusca', 'guia do ISS')
        esperar_conteudo(p, 'Não consegui buscar agora.')
        c = conteudo(p)
        ok('Nenhuma' not in c and 'nada encontrado' not in c.lower(), f'5. a busca diz que falhou, e não que nada foi encontrado ({c[:120]})')
        p.evaluate('() => { window.__mockErroTabela = null; }')
        p.click('.ag-falha [data-ag-tentar]')
        esperar_conteudo(p, 'Mandar a guia do ISS (teste)')
        ok(not p.query_selector('.ag-falha'), '5. com o banco de volta, o "Tentar de novo" busca de novo e acha')
        p.close()

        print('6. A internet que volta')
        p = nova_pagina(b, erro="{ tarefas: 'sem rede (teste)' }")
        p.goto(base + 'agenda.html')
        esperar_conteudo(p, 'Não consegui ler a Agenda agora.')
        p.evaluate("() => { window.__mockErroTabela = null; window.dispatchEvent(new Event('online')); }")
        esperar_conteudo(p, 'Conferir a folha do mês (teste)')
        ok(not p.query_selector('.ag-falha'), '6. a Agenda tenta de novo sozinha e o aviso some')
        p.close()

        print('7. O Painel central e a tela Setores')
        p = nova_pagina(b, erro="{ tarefas: 'sem rede (teste)' }")
        p.goto(base + 'index.html')
        p.wait_for_function("() => { const s = document.querySelector('a.dashboard-card[href=\"setores.html\"] .card-status'); return s && s.textContent.trim() === '—'; }", timeout=8000)
        # os cards que contam tarefas (a Agenda, o Cadastro de clientes e Setores); os outros leem outras tabelas
        cards = p.evaluate('''() => ['agenda.html', 'clientes/index.html', 'setores.html'].map(h => (document.querySelector('a.dashboard-card[href="' + h + '"] .card-status') || {}).textContent)''')
        ok(cards == ['—', '—', '—'], f'7. os cards do Painel que contam tarefas ficam com o traço, nunca com o "Em dia" ({cards})')
        ok(p.get_attribute('a.dashboard-card[href="setores.html"] .card-status', 'title') == 'Não consegui ler as tarefas agora.', '7. o card de Setores diz por quê, no título')
        ok(not p.query_selector('a.dashboard-card[href="setores.html"] .badge-hoje'), '7. e sem o "N hoje", que sairia pela metade')
        p.goto(base + 'setores.html')
        p.wait_for_function("() => [...document.querySelectorAll('.dashboard-card .card-status')].some(s => s.textContent.trim() === '—')", timeout=8000)
        cards = p.eval_on_selector_all('.dashboard-card .card-status', 'xs => xs.map(x => x.textContent.trim())')
        ok('Em dia' not in cards, f'7. nenhum card de Setores diz "Em dia" ({cards})')
        p.close()

        print('8. As Tarefas recorrentes')
        p = nova_pagina(b, erro="{ rotinas_modelo: 'sem rede (teste)' }")
        p.goto(base + 'dp-tarefas.html?aba=recorrentes')
        p.wait_for_function("() => (document.getElementById('rvRotinas') || {}).textContent && document.getElementById('rvRotinas').textContent.includes('Não consegui')", timeout=8000)
        t = texto(p, '#rvRotinas')
        ok('Não consegui ler as tarefas recorrentes agora.' in t and 'Nenhuma rotina ainda' not in t, f'8. o aviso, não "Nenhuma rotina ainda" ({t[:100]})')
        p.evaluate('() => { window.__mockErroTabela = null; }')
        p.click('#rvRotinas [data-rv-tentar]')
        p.wait_for_function("() => document.querySelector('#rvRotinas [data-r]')", timeout=6000)
        ok('Não consegui' not in texto(p, '#rvRotinas'), f'8. com o banco de volta, o "Tentar de novo" traz a lista ({texto(p, "#rvRotinas")[:80]})')
        p.close()

        print('9. A Transição')
        p = nova_pagina(b, erro="{ transicoes: 'sem rede (teste)' }")
        p.goto(base + 'comercial-transicao.html')
        p.wait_for_function("() => { const v = document.getElementById('listaVazia'); return v && v.style.display === 'block' && v.textContent.includes('Não consegui'); }", timeout=8000)
        t = texto(p, '#listaVazia')
        ok('Não consegui ler as transições agora.' in t and 'Nenhuma transição ainda' not in t, f'9. o aviso, não "Nenhuma transição ainda" ({t[:90]})')
        p.evaluate('() => { window.__mockErroTabela = null; }')
        p.click('#trTentar')
        p.wait_for_function("() => document.querySelector('#lista .tr-card')", timeout=6000)
        ok(p.eval_on_selector('#listaVazia', 'v => v.style.display') == 'none', '9. com o banco de volta, o "Tentar de novo" traz a lista e o aviso some')
        p.close()

        print('10. A Reforma Tributária')
        p = nova_pagina(b, erro="{ rt_casos: 'sem rede (teste)' }")
        p.goto(base + 'fiscal-reforma.html')
        p.wait_for_function("() => { const v = document.getElementById('rtVazio'); return v && !v.hidden; }", timeout=8000)
        t = texto(p, '#rtVazio')
        ok(t.startswith('Não consegui ler os casos agora.'), f'10. o aviso, não "Nenhum cliente neste filtro" ({t[:90]})')
        p.close()
        b.close()
    srv.shutdown()

    print('JavaScript')
    ok(not ERROS, f'nenhum erro de JavaScript ({ERROS[:3]})')
    print('Tudo certo.' if not falhas else f'{falhas} checagem(ns) falharam.')
    sys.exit(1 if falhas else 0)

if __name__ == '__main__':
    main()
