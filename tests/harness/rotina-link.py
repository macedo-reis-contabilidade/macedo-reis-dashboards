"""
A tela da rotina (01/12/2026, pedido do Samuel: "essa rotina da atualização da carteira, precisa ali mesmo ter onde
clicar pra me levar até a carteira"): a coluna rotinas.link, o "Abrir" ao lado da rotina na Agenda e nas telas de
tarefas, e o campo da tela no cartão da rotina e no formulário de editar — sem login e sem banco (o mock do conferir.py;
as rotinas inventadas entram por uma armadilha em window.__mockDb, só neste teste).

    python tests/harness/rotina-link.py

Confere:
  1. a Agenda: a rotina com a tela tem o "Abrir" ao lado do nome (a tela do sistema na mesma aba, o https numa aba nova,
     com noopener), a sem tela não tem, e o link que não passa na conferência (um javascript: que entrou no banco falso)
     não vira link; clicar no Abrir leva à Carteira;
  2. o cartão da rotina (renomear, pôr a tela, adiar): o campo mostra a tela; o endereço ruim não grava e diz por quê;
     a tela boa grava sozinha; apagar tira a tela; o endereço inteiro do sistema vira o caminho da tela; fechar logo
     depois de digitar não perde o que foi digitado;
  3. no celular (390 px): a pílula da rotina com o Abrir, sem passar da largura da tela;
  4. as telas de tarefas (Gestão › Rotinas): o "abrir" na lista; editar mostra a tela; o endereço ruim é recusado com o
     porquê e não grava; a tela boa grava;
e nenhum erro de JavaScript, nem o código do link ruim rodando. Termina com código 1 se alguma checagem falhar.
Pré-requisito: pip install playwright e python -m playwright install chromium
"""
import sys, json, pathlib
sys.dont_write_bytecode = True
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from conferir import montar_site, servir

try: sys.stdout.reconfigure(encoding='utf-8')
except Exception: pass

ROTINAS = [
    {'id': 'rl1', 'titulo': 'Atualização Carteira de Clientes (teste)', 'setor': 'clientes', 'responsavel': 'Samuel', 'ativo': True,
     'periodicidade': 'diaria', 'ultima_execucao': None, 'adiada_para': None, 'ordem': 1, 'link': 'comercial-carteira.html'},
    {'id': 'rl2', 'titulo': 'Conferir o Conta Azul (teste)', 'setor': 'gestao', 'responsavel': 'Samuel', 'ativo': True,
     'periodicidade': 'diaria', 'ultima_execucao': None, 'adiada_para': None, 'ordem': 2, 'link': 'https://app.contaazul.com/'},
    {'id': 'rl3', 'titulo': 'Rotina com link ruim (teste)', 'setor': 'gestao', 'responsavel': 'Samuel', 'ativo': True,
     'periodicidade': 'diaria', 'ultima_execucao': None, 'adiada_para': None, 'ordem': 3, 'link': 'javascript:window.__xss=1'},
]
SEMEAR = """
(() => {
  const R = %s;
  let db;
  Object.defineProperty(window, '__mockDb', { configurable: true, get() { return db; }, set(v) {
    db = v;
    v.rotinas.push(...R.map(x => ({ ...x })));
  } });
})();
""" % json.dumps(ROTINAS, ensure_ascii=False)

falhas = 0
def ok(cond, msg):
    global falhas
    print(('  ✓ ' if cond else '  ✗ ') + msg)
    if not cond: falhas += 1

ERROS = []
# o relógio parado numa terça (01/12/2026, o dia do pedido): no sábado e no domingo a Agenda não mostra rotina
# nenhuma (rotinaDoDia), e com o relógio de verdade o teste falhava todo fim de semana
HOJE = '2026-12-01T10:00:00-03:00'
def nova_pagina(b, largura=1600, altura=1000):
    p = b.new_page(viewport={'width': largura, 'height': altura})
    p.clock.set_fixed_time(HOJE)
    p.on('pageerror', lambda e: ERROS.append(str(e)))
    p.add_init_script("(() => { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).startsWith('mr_tour_') ? 'ok' : g.call(this, k); }; })()")
    p.add_init_script(SEMEAR)
    return p

def abrir_agenda(p, base):
    p.goto(base + 'agenda.html')
    p.wait_for_selector('#sdRotinas .sd-rot', timeout=8000)

def link_do_banco(p, rid):
    return p.evaluate("id => (window.__mockDb.rotinas.find(r => r.id === id) || {}).link ?? null", rid)

def links_da_lista(p, sel):
    return p.eval_on_selector_all(sel, """xs => xs.map(a => ({ id: a.dataset.rotir, href: a.getAttribute('href'), alvo: a.getAttribute('target'),
      rel: a.getAttribute('rel'), rotulo: a.getAttribute('aria-label'), texto: a.textContent.trim() }))""")

def abrir_cartao(p, rid):
    p.click(f'#sdRotinas .sd-rot-t[data-rotcard="{rid}"]')
    p.wait_for_selector('#raOverlay', state='visible', timeout=4000)

def digitar_link(p, valor):
    p.fill('#raLink', valor)
    p.wait_for_function("() => { const t = document.getElementById('raLinkStatus').textContent; return t && t !== 'digitando…'; }", timeout=5000)
    return p.text_content('#raLinkStatus')

def main():
    from playwright.sync_api import sync_playwright
    montar_site()
    srv, porta = servir(); base = f'http://127.0.0.1:{porta}/'
    with sync_playwright() as pw:
        b = pw.chromium.launch()

        print('1. A Agenda')
        p = nova_pagina(b)
        abrir_agenda(p, base)
        ls = {l['id']: l for l in links_da_lista(p, '#sdRotinas a.sd-rot-ir')}
        ok(set(ls) == {'rl1', 'rl2'}, f'1. o Abrir só nas rotinas com a tela que passa na conferência ({sorted(ls)})')
        l1, l2 = ls.get('rl1', {}), ls.get('rl2', {})
        ok(l1.get('href') == 'comercial-carteira.html' and l1.get('alvo') is None and l1.get('texto') == 'Abrir',
           f'1. a Carteira na mesma aba ({l1})')
        ok(l1.get('rotulo') == 'Abrir a tela da rotina: Atualização Carteira de Clientes (teste)', f'1. o leitor de tela lê pra onde vai ("{l1.get("rotulo")}")')
        ok(l2.get('href') == 'https://app.contaazul.com/' and l2.get('alvo') == '_blank' and l2.get('rel') == 'noopener noreferrer'
           and '(abre noutra aba)' in (l2.get('rotulo') or ''), f'1. o https numa aba nova, com noopener ({l2})')
        ok(not p.query_selector('#sdRotinas a[href^="javascript"]') and not p.evaluate('() => window.__xss'),
           '1. o javascript: que entrou no banco falso não vira link nem roda')
        ok(p.evaluate("() => [...document.querySelectorAll('#sdRotinas .sd-rot')].every(r => r.getBoundingClientRect().width <= r.parentElement.getBoundingClientRect().width + 0.5)"),
           '1. a linha da rotina com o Abrir cabe na coluna')
        p.click('#sdRotinas a.sd-rot-ir[data-rotir="rl1"]')
        p.wait_for_url('**/comercial-carteira.html', timeout=6000)
        ok(p.url.endswith('/comercial-carteira.html'), f'1. clicar no Abrir leva à Carteira ({p.url})')
        p.close()

        print('2. O cartão da rotina')
        p = nova_pagina(b)
        abrir_agenda(p, base)
        abrir_cartao(p, 'rl3')
        ok(p.input_value('#raLink') == '', '2. o link ruim do banco não aparece no campo')
        st = digitar_link(p, 'javascript:alert(1)')
        ok('Use o endereço de uma tela do sistema' in st and 'Não salvei' in st and link_do_banco(p, 'rl3') == 'javascript:window.__xss=1',
           f'2. o endereço ruim não grava e diz por quê ("{st}")')
        st = digitar_link(p, 'financeiro-boletos.html')
        ok(st.startswith('salvo ✓') and link_do_banco(p, 'rl3') == 'financeiro-boletos.html', f'2. a tela boa grava sozinha ("{st}")')
        p.click('#raCancelar')
        p.wait_for_selector('#raOverlay', state='hidden', timeout=4000)
        l3 = next((l for l in links_da_lista(p, '#sdRotinas a.sd-rot-ir') if l['id'] == 'rl3'), None)
        ok(l3 and l3['href'] == 'financeiro-boletos.html', f'2. fechado o cartão, a rotina ganha o Abrir ({l3})')

        abrir_cartao(p, 'rl1')
        ok(p.input_value('#raLink') == 'comercial-carteira.html', '2. o campo mostra a tela da rotina')
        st = digitar_link(p, '')
        ok(st.startswith('tela tirada ✓') and link_do_banco(p, 'rl1') is None, f'2. apagar tira a tela ("{st}")')
        st = digitar_link(p, base + 'comercial-carteira.html?aba=analise')
        ok(st.startswith('salvo ✓') and link_do_banco(p, 'rl1') == 'comercial-carteira.html?aba=analise' and p.input_value('#raLink') == 'comercial-carteira.html?aba=analise',
           f'2. o endereço inteiro do sistema vira o caminho da tela ({link_do_banco(p, "rl1")})')
        p.fill('#raLink', 'comercial-carteira.html')
        p.click('#raCancelar')
        p.wait_for_selector('#raOverlay', state='hidden', timeout=4000)
        p.wait_for_function("() => (window.__mockDb.rotinas.find(r => r.id === 'rl1') || {}).link === 'comercial-carteira.html'", timeout=4000)
        ok(link_do_banco(p, 'rl1') == 'comercial-carteira.html', '2. fechar logo depois de digitar não perde o que foi digitado')
        abrir_cartao(p, 'rl2')
        p.fill('#raLink', 'clientes/index.html')
        p.fill('#raData', '2099-01-02')
        p.click('#raConfirmar')
        p.wait_for_selector('#raOverlay', state='hidden', timeout=4000)
        ok(link_do_banco(p, 'rl2') == 'clientes/index.html' and p.evaluate("() => window.__mockDb.rotinas.find(r => r.id === 'rl2').adiada_para") == '2099-01-02',
           '2. adiar logo depois de digitar grava a tela e o adiamento')
        p.close()

        print('3. No celular')
        p = nova_pagina(b, 390, 844)
        p.goto(base + 'agenda.html')
        p.wait_for_selector('.ag-rot-cel .ag-pilula', timeout=8000)
        pil = links_da_lista(p, '.ag-rot-cel a.ag-pil-ir')
        ok(any(l['id'] == 'rl1' and l['href'] == 'comercial-carteira.html' for l in pil), f'3. a pílula da rotina com o Abrir ({[l["id"] for l in pil]})')
        ok(p.evaluate('() => document.documentElement.scrollWidth <= window.innerWidth'), '3. nada passa da largura da tela')
        p.close()

        print('4. As telas de tarefas')
        p = nova_pagina(b)
        dialogos = []
        def no_dialogo(d):
            dialogos.append(d.message); d.accept()
        p.on('dialog', no_dialogo)
        p.goto(base + 'gestao-rotinas.html')
        p.wait_for_selector('.rt-item', timeout=8000)
        lg = {l['id']: l for l in links_da_lista(p, '#grupos a.rt-link[data-rotir]')}
        ok('rl2' in lg and lg['rl2']['href'] == 'https://app.contaazul.com/' and lg['rl2']['alvo'] == '_blank' and 'rl3' not in lg,
           f'4. o "abrir" na lista, e o link ruim fora ({sorted(lg)})')
        faixa = links_da_lista(p, '#teRotFaixa a.rt-link[data-rotir]')
        ok(any(l['id'] == 'rl2' for l in faixa), f'4. e nas rotinas de hoje ({[l["id"] for l in faixa]})')
        p.click('.rt-link[data-act="editar"][data-id="rl2"]')
        p.wait_for_selector('#formRotina', state='visible', timeout=4000)
        ok(p.input_value('#rLink') == 'https://app.contaazul.com/', '4. editar mostra a tela da rotina')
        p.fill('#rLink', 'javascript:alert(1)')
        p.click('#btnSalvar')
        p.wait_for_timeout(300)
        ok(dialogos and dialogos[-1].startswith('Tela da rotina: Use o endereço') and link_do_banco(p, 'rl2') == 'https://app.contaazul.com/',
           f'4. o endereço ruim é recusado com o porquê e não grava ({dialogos[-1:] })')
        p.fill('#rLink', 'comercial-carteira.html')
        p.click('#btnSalvar')
        p.wait_for_function("() => (window.__mockDb.rotinas.find(r => r.id === 'rl2') || {}).link === 'comercial-carteira.html'", timeout=4000)
        ok(link_do_banco(p, 'rl2') == 'comercial-carteira.html', '4. a tela boa grava')
        p.close()

        ok(not ERROS, f'nenhum erro de JavaScript ({ERROS[:3]})')
        b.close()
    srv.shutdown()
    print('\n' + ('Tudo certo.' if not falhas else f'{falhas} falha(s).'))
    sys.exit(1 if falhas else 0)

if __name__ == '__main__':
    main()
