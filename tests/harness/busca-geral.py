"""
A busca geral (assets/js/busca-geral.js, 19/12/2026): o botão Buscar no alto de toda tela com login e o Ctrl+K, as telas
pelo nome, as empresas do cadastro e as abertas por último. Sem login e sem banco (o mock do conferir.py; uma empresa com
o id no formato do banco e o nome com HTML entra só neste teste).

    python tests/harness/busca-geral.py

Confere:
  1. o botão no alto, antes do tema, com o atalho; o Ctrl+K abre a janela com o foco no campo; sem nada aberto antes,
     o convite;
  2. digitar: os Boletos primeiro, marcados; a seta pra baixo anda; o Enter abre a tela marcada;
  3. na tela nova, o botão abre a busca com as abertas por último (o Painel central, sem a tela de agora, com a hora);
  4. uma empresa pelo nome (o nome com HTML entra como texto) e pelo CNPJ; o clique abre a ficha dela;
 4c. a empresa e a tela juntas (21/12/2026): "padaria boletos" põe em primeiro "Boletos · <a empresa>", marcada, com o
     nome como texto, e o Enter abre os Boletos já nela (?empresa=); "13 padaria", o 13º salário nela; a empresa ou a
     tela sozinha, sem a linha; o Enter dado enquanto o cadastro ainda lê (o banco lento) espera e abre os Boletos, não
     a Ajuda; e o Enter dado assim num texto que só anota não anota sozinho;
  5. o Esc fecha e o foco volta pro botão; o Esc com o foco fora do campo (o do janelas.js) e o clique fora também
     fecham; o Ctrl+K com a busca aberta fecha;
  6. o cadastro que não lê: as telas seguem, com o aviso;
  7. a última linha procura o que foi digitado na Ajuda (ajuda.html?q=): a Ajuda abre com a busca feita, cada palavra em
     qualquer ordem; até 6 achadas, as respostas abertas, mais que isso a lista e o número;
  8. o celular (390 px): o botão só com a lupa, a janela cabe na tela e nada passa da largura, nos dois temas;
  9. as ações (20/12/2026): "nova" acha a tarefa nova, o Enter abre o formulário com o setor da tela (o DP), criada a
     tarefa, o aviso embaixo e o "mr:tarefas-mudaram"; "tema" troca o tema e volta; "senha" leva à troca, com a volta
     pra esta tela; "chat" pede a aba Equipe do balão;
 10. anotar daqui (20/12/2026, com o relógio na terça, 22/12/2026): enquanto o cadastro e as tarefas leem, a linha não
     aparece; "ligar pro contador sexta" vira a linha "Anotar: Ligar pro contador", pra sexta (feriado), no DP, antes da
     Ajuda e marcada (nada mais foi achado, e a nota diz que o Enter anota); o Enter grava a tarefa (de quem entrou, do
     DP, média, com a linha no histórico), fecha a busca, avisa as telas e mostra o aviso com o Abrir (a tarefa na
     Agenda) e o Desfazer, que tira a tarefa; uma palavra só, sem a linha; a gravação que falha abre a busca de novo, com
     o texto e o porquê;
e nenhum erro de JavaScript. Termina com código 1 se alguma checagem falhar.
Pré-requisito: pip install playwright e python -m playwright install chromium
"""
import sys, json, pathlib
sys.dont_write_bytecode = True
try: sys.stdout.reconfigure(encoding='utf-8')
except Exception: pass
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from conferir import montar_site, servir

ID = '11111111-2222-4333-8444-555555555555'
EMPRESA = {'id': ID, 'nome_principal': '<img src=x onerror="window.__pego=1"> PADARIA DO TESTE LTDA', 'nome_fantasia': None, 'documento': '12345678000190',
           'tipo_pessoa': 'PJ', 'status': 'ativo', 'regime': 'simples', 'regime_tributario': 'simples', 'cidade': 'Três Coroas', 'uf': 'RS'}
SEMEAR = """
(() => {
  const E = %s;
  let db;
  Object.defineProperty(window, '__mockDb', { configurable: true, get() { return db; }, set(v) { db = v; v.clientes.push(E); } });
})();
""" % json.dumps(EMPRESA, ensure_ascii=False)
TOUR = "(() => { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).startsWith('mr_tour_') ? 'ok' : g.call(this, k); }; })()"

falhas = 0
def ok(cond, msg):
    global falhas
    print(('  ✓ ' if cond else '  ✗ ') + msg)
    if not cond: falhas += 1

def contexto(b, largura=1366, altura=900, tema='escuro', erros=None, antes=None):
    cx = b.new_context(viewport={'width': largura, 'height': altura}, timezone_id='America/Sao_Paulo')
    cx.add_init_script(TOUR); cx.add_init_script(SEMEAR)
    cx.add_init_script(f"try {{ localStorage.setItem('mr_tema', '{tema}') }} catch (e) {{}}")
    if antes: cx.add_init_script(antes)
    cx.route('**/cdnjs.cloudflare.com/**', lambda r: r.abort())
    if erros is not None: cx.on('page', lambda p: p.on('pageerror', lambda e: erros.append(f'{p.url}: {e}')))
    return cx

def abrir(cx, base, url):
    p = cx.new_page()
    p.goto(base + url)
    p.wait_for_selector('.topbar-actions .tb-busca', timeout=8000)
    p.wait_for_timeout(250)
    return p

def opcoes(p):
    return p.eval_on_selector_all('#buLista .bu-op', 'els => els.map(a => [a.querySelector(".bu-n").textContent, (a.querySelector(".bu-d") || {}).textContent || "", a.getAttribute("aria-selected"), new URL(a.href).pathname.split("/").slice(-2).join("/") + new URL(a.href).search])')

def grupos(p):
    return p.eval_on_selector_all('#buLista .bu-gt', 'els => els.map(e => e.textContent)')

def aberta(p):
    return p.evaluate("() => { const o = document.querySelector('.bu-ov'); return !!o && !o.hidden && getComputedStyle(o).display !== 'none'; }")

def digitar(p, texto):
    p.fill('#buBusca', texto)
    p.wait_for_timeout(150)

def main():
    from playwright.sync_api import sync_playwright
    montar_site()
    srv, porta = servir(); base = f'http://127.0.0.1:{porta}/'
    erros = []
    with sync_playwright() as pw:
        b = pw.chromium.launch()

        print('1. O botão e o Ctrl+K')
        cx = contexto(b, erros=erros)
        p = abrir(cx, base, 'index.html')
        ordem = p.evaluate("() => [...document.querySelector('.topbar-actions').children].map(e => e.className.split(' ')[0])")
        ok(ordem[:3] == ['tb-busca', 'tema-btn', 'user-chip'], f'o botão Buscar no alto, antes do nome ({ordem[:3]})')
        ok(p.evaluate("() => { const r = document.querySelector('.tb-busca').getBoundingClientRect(); return r.width >= 380; }"), 'largo, como um campo de busca')
        txt = p.inner_text('.tb-busca')
        ok('Buscar' in txt and 'Ctrl K' in txt, f'com o nome e o atalho ({txt!r})')
        ok(p.get_attribute('.tb-busca', 'aria-keyshortcuts') == 'Control+K Meta+K', 'o atalho dito pro leitor de tela')
        ok(not p.query_selector('.bu-ov'), 'a janela só nasce no primeiro uso')
        p.keyboard.press('Control+k')
        p.wait_for_timeout(150)
        ok(aberta(p), 'o Ctrl+K abre a busca')
        ok(p.evaluate("() => document.activeElement && document.activeElement.id") == 'buBusca', 'com o foco no campo')
        ok(p.evaluate("() => document.documentElement.classList.contains('com-busca')"), 'a tela atrás não rola')
        nota = p.inner_text('.bu-nota')
        o = opcoes(p)
        ok('Digite o nome de uma tela' in nota and 'ou uma ação' in nota and [x[0] for x in o] == ['Nova tarefa'] and grupos(p) == ['Ações'],
           f'sem nada aberto antes, o convite e a tarefa nova ({nota[:50]!r}, {[x[0] for x in o]})')

        print('2. Digitar, as setas e o Enter')
        digitar(p, 'bol')
        o = opcoes(p)
        ok(o and o[0][0] == 'Boletos' and o[0][1] == 'Financeiro' and o[0][2] == 'true', f'"bol": os Boletos primeiro, marcados ({o[:2]})')
        ok(grupos(p)[:1] == ['Telas'], 'no grupo das telas')
        digitar(p, 'tarefas')
        o = opcoes(p)
        ok(len([x for x in o if x[0] == 'Tarefas']) == 7 and len({x[1] for x in o if x[0] == 'Tarefas'}) == 7, f'"tarefas": as dos sete setores, cada uma com o painel ({[x[1] for x in o]})')
        p.keyboard.press('ArrowDown')
        sel = p.evaluate("() => [document.getElementById('buBusca').getAttribute('aria-activedescendant'), [...document.querySelectorAll('#buLista .bu-op')].findIndex(a => a.getAttribute('aria-selected') === 'true')]")
        ok(sel == ['buOp1', 1], f'a seta pra baixo anda ({sel})')
        p.keyboard.press('ArrowUp'); p.keyboard.press('ArrowUp')
        sel = p.evaluate("() => [...document.querySelectorAll('#buLista .bu-op')].findIndex(a => a.getAttribute('aria-selected') === 'true')")
        ok(sel == len(opcoes(p)) - 1, 'pra cima do primeiro, vai pro último')
        digitar(p, 'boletos')
        with p.expect_navigation(timeout=8000):
            p.keyboard.press('Enter')
        p.wait_for_selector('.topbar-actions .tb-busca', timeout=8000)
        ok(p.url.endswith('financeiro-boletos.html'), f'o Enter abre a tela ({p.url.split("/")[-1]})')

        print('3. As abertas por último')
        p.wait_for_timeout(250)
        p.click('.tb-busca')
        p.wait_for_timeout(150)
        o = opcoes(p)
        ok(grupos(p) == ['Abertas por último', 'Ações'] and o[-1][0] == 'Nova tarefa', f'sem nada digitado, as abertas por último e, depois, a tarefa nova ({grupos(p)})')
        ok(o and o[0][0] == 'Painel central' and o[0][1].startswith('hoje, às'), f'o Painel central, com a hora ({o[:1]})')
        ok(not any(x[0] == 'Boletos' for x in o), 'sem a tela de agora')

        print('4. As empresas')
        digitar(p, 'padaria')
        p.wait_for_function("() => [...document.querySelectorAll('#buLista .bu-gt')].some(e => e.textContent === 'Empresas')", timeout=5000)
        o = opcoes(p)
        emp = [x for x in o if 'PADARIA' in x[0]]
        ok(emp and emp[0][0].startswith('<img'), f'pelo nome: a empresa, o nome com HTML como texto ({emp[:1]})')
        ok(p.evaluate('() => window.__pego === undefined && !document.querySelector("#buLista img")'), 'nenhum HTML do banco virou elemento')
        ok(emp and '12.345.678/0001-90' in emp[0][1], f'com o CNPJ embaixo ({emp[0][1] if emp else None!r})')
        digitar(p, '12345678')
        o = opcoes(p)
        ok(o and 'PADARIA' in o[0][0] and o[0][3] == f'clientes/editar.html?id={ID}', f'pelo CNPJ, com o link da ficha ({o[:1]})')
        with p.expect_navigation(timeout=8000):
            p.click('#buLista .bu-op')
        ok(f'clientes/editar.html?id={ID}' in p.url, 'o clique abre a ficha da empresa')
        p.close(); cx.close()

        print('4c. A empresa e a tela juntas')
        cx = contexto(b, erros=erros)
        p = abrir(cx, base, 'index.html')
        p.click('.tb-busca'); p.wait_for_timeout(150)
        digitar(p, 'padaria boletos')
        p.wait_for_function("() => [...document.querySelectorAll('#buLista .bu-gt')].some(e => e.textContent === 'Na empresa')", timeout=5000)
        o = opcoes(p)
        ok(grupos(p)[:1] == ['Na empresa'] and o and o[0][0] == 'Boletos · <img src=x onerror="window.__pego=1"> PADARIA DO TESTE LTDA' and o[0][2] == 'true'
           and o[0][3].lstrip('/') == f'financeiro-boletos.html?empresa={ID}', f'"padaria boletos": os Boletos já na empresa, em primeiro e marcados ({grupos(p)[:2]}, {o[:1]})')
        ok(o and o[0][1].startswith('já na empresa · ') and '12.345.678/0001-90' in o[0][1], f'embaixo, a empresa com o CNPJ ({o[0][1] if o else None!r})')
        ok(p.evaluate('() => window.__pego === undefined && !document.querySelector("#buLista img")'), 'o nome da empresa entra como texto')
        digitar(p, '13 padaria')
        o = opcoes(p)
        ok(o and o[0][0].startswith('13º salário · ') and o[0][3].lstrip('/') == f'dp-decimo-terceiro.html?empresa={ID}', f'"13 padaria": o 13º salário nela ({o[:1]})')
        # as janelas da ficha (23/12/2026): o papel dos 12 meses e, pros sócios, o distrato
        digitar(p, 'padaria faturamento')
        o = opcoes(p)
        ok(grupos(p)[:1] == ['Na empresa'] and o and o[0][0].startswith('Faturamento dos 12 meses · ') and o[0][3].lstrip('/') == f'clientes/editar.html?id={ID}&faturamento=1', f'"padaria faturamento": o papel dos 12 meses, na ficha dela ({o[:1]})')
        digitar(p, 'padaria distrato')
        o = opcoes(p)
        ok(o and o[0][0].startswith('Distrato · ') and o[0][3].lstrip('/') == f'clientes/editar.html?id={ID}&distrato=1', f'"padaria distrato", com o login de um sócio ({o[:1]})')
        digitar(p, 'padaria')
        ok('Na empresa' not in grupos(p) and 'Empresas' in grupos(p), f'a empresa sozinha: a ficha, sem a linha ({grupos(p)})')
        digitar(p, 'boletos')
        ok('Na empresa' not in grupos(p) and grupos(p)[:1] == ['Telas'], f'a tela sozinha: a tela, sem a linha ({grupos(p)})')
        digitar(p, 'padaria boletos')
        p.wait_for_timeout(100)
        with p.expect_navigation(timeout=8000):
            p.keyboard.press('Enter')
        p.wait_for_selector('.topbar-actions .tb-busca', timeout=8000)
        ok(p.url.endswith(f'financeiro-boletos.html?empresa={ID}'), f'o Enter abre os Boletos já na empresa ({p.url.split("/")[-1]})')
        p.close(); cx.close()
        # o banco lento: o Enter dado antes de o cadastro chegar espera por ele
        cx = contexto(b, erros=erros, antes='window.__mockDelay = 900;')
        p = abrir(cx, base, 'index.html')
        p.click('.tb-busca'); p.fill('#buBusca', 'padaria boletos')
        antes = opcoes(p)
        with p.expect_navigation(timeout=10000):
            p.keyboard.press('Enter')
        p.wait_for_selector('.topbar-actions .tb-busca', timeout=8000)
        ok([x[0] for x in antes][:1] == ['Procurar "padaria boletos" na Ajuda'] and p.url.endswith(f'financeiro-boletos.html?empresa={ID}'),
           f'o Enter dado enquanto o cadastro lê espera e abre os Boletos, não a Ajuda ({[x[0] for x in antes][:1]}, {p.url.split("/")[-1]})')
        p.click('.tb-busca'); p.wait_for_timeout(100)
        p.fill('#buBusca', 'zzqq xxww'); p.keyboard.press('Enter')
        p.wait_for_function("() => [...document.querySelectorAll('#buLista .bu-gt')].some(e => e.textContent === 'Anotar')", timeout=10000)
        p.wait_for_timeout(300)
        ficou = p.evaluate("() => [!document.querySelector('.bu-ov').hidden, location.pathname.split('/').pop(), document.querySelector('.bu-dica-enter, [data-dica-enter]') ? 1 : 0]")
        ok(ficou[0] and ficou[1] == 'financeiro-boletos.html', f'o Enter dado assim num texto que só anota não anota sozinho: a busca fica aberta, com a linha ({ficou})')
        p.close(); cx.close()

        print('5. Fechar')
        cx = contexto(b, erros=erros)
        p = abrir(cx, base, 'index.html')
        p.click('.tb-busca'); p.wait_for_timeout(150)
        p.keyboard.press('Escape'); p.wait_for_timeout(100)
        ok(not aberta(p), 'o Esc fecha')
        ok(p.evaluate("() => document.activeElement && document.activeElement.classList.contains('tb-busca')"), 'e o foco volta pro botão')
        ok(not p.evaluate("() => document.documentElement.classList.contains('com-busca')"), 'a tela volta a rolar')
        p.click('.tb-busca'); p.wait_for_timeout(150)
        p.evaluate('() => document.activeElement.blur()')
        p.keyboard.press('Escape'); p.wait_for_timeout(100)
        ok(not aberta(p), 'o Esc com o foco fora do campo também fecha (o fechar da janela, pelo janelas.js)')
        p.click('.tb-busca'); p.wait_for_timeout(150)
        p.mouse.click(10, 880); p.wait_for_timeout(100)
        ok(not aberta(p), 'o clique fora fecha')
        p.keyboard.press('Control+k'); p.wait_for_timeout(100)
        p.keyboard.press('Control+k'); p.wait_for_timeout(100)
        ok(not aberta(p), 'o Ctrl+K com a busca aberta fecha')
        p.close(); cx.close()

        print('6. O cadastro que não lê')
        cx = contexto(b, erros=erros, antes="window.__mockErroTabela = { clientes: 'permission denied for table clientes' };")
        p = abrir(cx, base, 'index.html')
        p.keyboard.press('Control+k'); p.wait_for_timeout(150)
        digitar(p, 'padaria'); p.wait_for_timeout(200)
        nota = p.inner_text('.bu-nota')
        o = opcoes(p)
        ok('Não consegui ler o cadastro' in nota and [x[0] for x in o] == ['Procurar "padaria" na Ajuda'], f'sem as empresas, o aviso, e só a linha da Ajuda ({nota!r}, {[x[0] for x in o]})')
        digitar(p, 'boletos')
        o = opcoes(p)
        ok(o and o[0][0] == 'Boletos' and 'só as telas' in p.inner_text('.bu-nota'), 'as telas seguem')
        p.close(); cx.close()

        print('7. Procurar na Ajuda')
        cx = contexto(b, erros=erros)
        p = abrir(cx, base, 'index.html')
        p.keyboard.press('Control+k'); p.wait_for_timeout(150)
        digitar(p, 'boletos')
        o = opcoes(p)
        ok(grupos(p)[-1] == 'Ajuda' and o[-1][0] == 'Procurar "boletos" na Ajuda' and o[-1][3] == '/ajuda.html?q=boletos', f'a última linha é a busca da Ajuda, com o que foi digitado ({o[-1]})')
        ok(o[0][0] == 'Boletos' and o[0][2] == 'true', 'e a tela segue em primeiro, marcada')
        digitar(p, 'Trocar  a SENHA')
        p.wait_for_timeout(300)
        o = opcoes(p)
        ok(o and o[-1][0] == 'Procurar "Trocar a SENHA" na Ajuda' and o[-1][3] == '/ajuda.html?q=Trocar%20a%20SENHA', f'os espaços a mais saem ({o[-1] if o else None})')
        nota = p.inner_text('.bu-nota') if p.is_visible('.bu-nota') else ''
        so_ajuda = [x for x in o if not x[0].startswith('Procurar ')] == []
        ok(not so_ajuda or 'Nenhuma tela, empresa ou tarefa' in nota, f'sem tela nem empresa, o aviso diz ({nota!r})')
        p.keyboard.press('ArrowUp')
        with p.expect_navigation(timeout=8000):
            p.keyboard.press('Enter')
        p.wait_for_selector('#hpBusca', timeout=8000)
        p.wait_for_timeout(300)
        ok(p.input_value('#hpBusca') == 'Trocar a SENHA', f'a Ajuda abre com a busca feita ({p.input_value("#hpBusca")!r})')
        r = p.evaluate("""() => { const n = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
          const its = [...document.querySelectorAll('.hp-item')], vis = its.filter(i => i.style.display !== 'none');
          const certos = its.filter(i => ['trocar', 'a', 'senha'].every(w => n(i.textContent).includes(w)));
          return { vis: vis.length, certos: certos.length, iguais: vis.every(i => certos.includes(i)), abertos: vis.filter(i => i.classList.contains('is-open')).length }; }""")
        ok(r['vis'] >= 1 and r['vis'] == r['certos'] and r['iguais'], f'só as que têm todas as palavras, em qualquer ordem ({r})')
        ok((r['abertos'] == r['vis']) if r['vis'] <= 6 else r['abertos'] == 0, f'até 6, abertas; mais que isso, só as perguntas ({r})')
        p.fill('#hpBusca', 'boleto')
        p.wait_for_timeout(200)
        muitos = p.evaluate("() => [[...document.querySelectorAll('.hp-item')].filter(i => i.style.display !== 'none').length, document.querySelectorAll('.hp-item.is-open').length, getComputedStyle(document.getElementById('hpVazio')).display, document.getElementById('hpVazio').textContent]")
        ok(muitos[0] > 6 and muitos[1] == 0 and muitos[2] == 'block' and muitos[3] == f'{muitos[0]} respostas com esse termo: clique na pergunta pra abrir.', f'com muitas, a lista fechada e o número ({muitos})')
        p.fill('#hpBusca', 'xyzzy palavra que não existe')
        p.wait_for_timeout(200)
        ok(p.evaluate("() => getComputedStyle(document.getElementById('hpVazio')).display === 'block' && document.getElementById('hpVazio').textContent === 'Nada encontrado com esse termo.'"), 'sem nada, o aviso de sempre')
        p.close(); cx.close()

        print('8. O celular')
        for tema in ('escuro', 'claro'):
            cx = contexto(b, largura=390, altura=700, tema=tema, erros=erros)
            p = abrir(cx, base, 'index.html')
            so = p.evaluate("() => { const b = document.querySelector('.tb-busca'); const vis = e => e && getComputedStyle(e).display !== 'none'; return [vis(b.querySelector('svg')), vis(b.querySelector('.tb-busca-t')), vis(b.querySelector('kbd'))]; }")
            ok(so == [True, False, False], f'{tema}: o botão só com a lupa ({so})')
            larg = p.evaluate('() => [document.documentElement.scrollWidth, innerWidth]')
            ok(larg[0] <= larg[1], f'{tema}: nada passa da largura com o botão ({larg})')
            p.click('.tb-busca'); p.wait_for_timeout(150)
            digitar(p, 'a')
            caixa = p.evaluate("() => { const r = document.querySelector('.bu-caixa').getBoundingClientRect(); return [r.left, r.right, r.top, r.bottom, innerWidth, innerHeight]; }")
            ok(caixa[0] >= 0 and caixa[1] <= caixa[4] and caixa[3] <= caixa[5], f'{tema}: a janela cabe na tela ({[round(x) for x in caixa]})')
            ok(p.evaluate("() => { const l = document.querySelector('#buLista'); return getComputedStyle(l).overflowY === 'auto'; }"), f'{tema}: a lista rola por dentro')
            larg = p.evaluate('() => [document.documentElement.scrollWidth, innerWidth]')
            ok(larg[0] <= larg[1], f'{tema}: nada passa da largura com a busca aberta ({larg})')
            p.close(); cx.close()

        print('8b. As tarefas abertas')
        cx = contexto(b, erros=erros)
        p = abrir(cx, base, 'index.html')
        p.keyboard.press('Control+k'); p.wait_for_timeout(150)
        digitar(p, 'conferir'); p.wait_for_timeout(250)
        g = grupos(p); o = opcoes(p)
        tar = [x for x in o if x[3].startswith('/agenda.html?tarefa=')]
        ok(any(x.startswith('Tarefas abertas') for x in g) and tar and tar[0][0] == 'Conferir boletos do dia' and tar[0][1] == 'vence hoje · Samuel',
           f'"conferir": as tarefas abertas, a de quem entrou primeiro ({g}, {tar[:2]})')
        ok(all(x[0] in ('Conferir boletos do dia', 'Conferir notas de entrada') for x in tar) and sum(1 for x in tar if x[0] == 'Conferir notas de entrada') == 3
           and any(x[1] == 'vence hoje · EMPRESA EXEMPLO LTDA · Thalia' for x in tar), f'com a empresa e quem cuida ({tar})')
        digitar(p, 'emissao extratos'); p.wait_for_timeout(150)
        tar = [x for x in opcoes(p) if x[3].startswith('/agenda.html?tarefa=')]
        ok([x[3] for x in tar] == ['/agenda.html?tarefa=t81', '/agenda.html?tarefa=t82'] and tar[0][1].startswith('atrasada desde'),
           f'sem acento, sem a concluída, a atrasada primeiro ({tar})')
        alerta = p.eval_on_selector_all('#buLista .bu-op .bu-alerta', 'els => els.map(e => [e.textContent, getComputedStyle(e).color === getComputedStyle(document.documentElement).getPropertyValue("--err").trim() || getComputedStyle(e).color])')
        ok(len(alerta) == 1 and alerta[0][0].startswith('atrasada desde'), f'o "atrasada desde" em destaque, só na atrasada ({alerta})')
        digitar(p, 'teste'); p.wait_for_timeout(150)
        g = grupos(p)
        ok(any(x.startswith('Tarefas abertas · 6 de ') for x in g), f'muitas: as 6 primeiras, e o total no título ({g})')
        digitar(p, 'agro alteracao'); p.wait_for_timeout(150)
        tar = [x for x in opcoes(p) if x[3].startswith('/agenda.html?tarefa=')]
        ok([x[3] for x in tar] == ['/agenda.html?tarefa=t64'], f'pela empresa e pelo título ({tar})')
        idx = [x[3] for x in opcoes(p)].index('/agenda.html?tarefa=t64')
        for _ in range(idx): p.keyboard.press('ArrowDown')
        with p.expect_navigation(timeout=8000):
            p.keyboard.press('Enter')
        p.wait_for_selector('#detOverlay.is-open', timeout=8000)
        ok(p.input_value('#dTituloInp') == 'Alteração contratual', f'o Enter abre a tarefa na Agenda ({p.input_value("#dTituloInp")!r})')
        p.close(); cx.close()
        # a tarefa de transição sem a empresa (22/12/2026): acha pela empresa da transição, ou pelo nome dela
        cx = contexto(b, erros=erros)
        p = abrir(cx, base, 'index.html')
        p.evaluate("""() => { const D = window.__mockDb, t = { ...D.tarefas.find(x => x.status !== 'concluida'), cliente_id: null, clientes: null, origem: 'transicao' };
          D.transicoes = [{ id: 'tb1', titulo: 'A QUE CHEGA', tipo: 'entrada', transicao_empresas: [{ cliente_id: 'c9', clientes: { nome_principal: 'FLORICULTURA INVENTADA LTDA' } }] },
            { id: 'tb2', titulo: 'GRUPO FLORIDO', tipo: 'saida', transicao_empresas: [{ cliente_id: 'c9', clientes: { nome_principal: 'UMA' } }, { cliente_id: 'c8', clientes: { nome_principal: 'OUTRA' } }] }];
          D.tarefas.push({ ...t, id: 'tbx1', titulo: 'Kit da chegada', transicao_id: 'tb1' }, { ...t, id: 'tbx2', titulo: 'Kit da saída', transicao_id: 'tb2' }); }""")
        p.keyboard.press('Control+k'); p.wait_for_timeout(150)
        digitar(p, 'floricultura kit'); p.wait_for_timeout(300)
        tar = [x for x in opcoes(p) if x[3].startswith('/agenda.html?tarefa=')]
        ok([x[3] for x in tar] == ['/agenda.html?tarefa=tbx1'] and 'FLORICULTURA INVENTADA LTDA' in tar[0][1], f'a tarefa de transição sem empresa, pela empresa da transição ({tar})')
        digitar(p, 'grupo florido'); p.wait_for_timeout(200)
        tar = [x for x in opcoes(p) if x[3].startswith('/agenda.html?tarefa=')]
        ok([x[3] for x in tar] == ['/agenda.html?tarefa=tbx2'] and 'GRUPO FLORIDO' in tar[0][1], f'e, com duas empresas, pelo nome da transição ({tar})')
        p.close(); cx.close()
        cx = contexto(b, erros=erros, antes="window.__mockErroTabela = { tarefas: 'Failed to fetch' };")
        p = abrir(cx, base, 'dp.html')
        p.keyboard.press('Control+k'); p.wait_for_timeout(150)
        digitar(p, 'conferir'); p.wait_for_timeout(300)
        nota = p.inner_text('.bu-nota') if p.is_visible('.bu-nota') else ''
        ok('Não consegui ler as tarefas' in nota and not any(x.startswith('Tarefas') for x in grupos(p)), f'as tarefas que não leem: o aviso, e nada de "nenhuma" ({nota!r})')
        digitar(p, 'boletos'); p.wait_for_timeout(150)
        ok(opcoes(p)[0][0] == 'Boletos', 'e as telas seguem')
        p.close(); cx.close()

        print('9. As ações')
        cx = contexto(b, erros=erros, antes="window.__eventosBusca = []; ['mr:tarefas-mudaram', 'mr:abrir-aba'].forEach(n => window.addEventListener(n, e => window.__eventosBusca.push({ n, d: e.detail || null })));")
        p = abrir(cx, base, 'dp.html')
        p.keyboard.press('Control+k'); p.wait_for_timeout(150)
        digitar(p, 'nova')
        o = opcoes(p)
        ok('Ações' in grupos(p) and any(x[0] == 'Nova tarefa' and x[1] == 'criar uma tarefa sem sair desta tela' for x in o), f'"nova": a tarefa nova, nas ações ({o})')
        idx = [x[0] for x in o].index('Nova tarefa')
        for _ in range(idx): p.keyboard.press('ArrowDown')
        p.keyboard.press('Enter')
        p.wait_for_selector('#ntOverlay.is-open', timeout=6000)
        ok(not aberta(p) and p.input_value('#ntSetor') == 'dp', f'o Enter abre o formulário da tarefa nova, com o setor da tela ({p.input_value("#ntSetor")})')
        p.wait_for_timeout(120)
        ok(p.evaluate("() => document.activeElement && document.activeElement.id") == 'ntTitulo', 'com o foco no título')
        p.fill('#ntTitulo', 'Ligar pro cliente sobre a folha (teste da busca)')
        p.click('#ntSalvar')
        p.wait_for_selector('.bu-feito:not([hidden])', timeout=6000)
        ok(p.inner_text('.bu-feito').strip() == 'Tarefa criada.' and p.get_attribute('.bu-feito', 'role') == 'status', f'criada: o aviso embaixo ({p.inner_text(".bu-feito")!r})')
        t = p.evaluate("() => window.__mockDb.tarefas.filter(x => x.titulo === 'Ligar pro cliente sobre a folha (teste da busca)').map(x => ({ setor: x.setor, prazo: x.prazo, status: x.status }))")
        ok(len(t) == 1 and t[0]['setor'] == 'dp', f'a tarefa no banco, do DP ({t})')
        ok(any(e['n'] == 'mr:tarefas-mudaram' for e in p.evaluate('() => window.__eventosBusca')), 'e as telas abertas ficam sabendo (mr:tarefas-mudaram)')
        cor = p.evaluate("() => { const e = document.querySelector('.bu-feito'), r = e.getBoundingClientRect(); return [Math.round(r.left + r.width / 2), innerWidth / 2, Math.round(r.bottom), innerHeight]; }")
        ok(abs(cor[0] - cor[1]) <= 2 and cor[2] <= cor[3], f'o aviso no meio, embaixo ({cor})')

        p.keyboard.press('Control+k'); p.wait_for_timeout(150)
        digitar(p, 'tema')
        o = opcoes(p)
        ok(o and o[0][0] == 'Tema claro', f'"tema" no escuro: "Tema claro" ({o[:1]})')
        p.keyboard.press('Enter'); p.wait_for_timeout(150)
        ok(p.evaluate("() => document.documentElement.getAttribute('data-theme') === 'light' && localStorage.getItem('mr_tema') === 'claro'") and not aberta(p), 'o Enter troca pro claro e fecha a busca')
        p.keyboard.press('Control+k'); p.wait_for_timeout(150)
        digitar(p, 'tema')
        ok(opcoes(p)[0][0] == 'Tema escuro', 'no claro, "Tema escuro"')
        p.keyboard.press('Enter'); p.wait_for_timeout(150)
        ok(p.evaluate("() => !document.documentElement.hasAttribute('data-theme') && localStorage.getItem('mr_tema') === 'escuro'"), 'e volta pro escuro')
        np = len(cx.pages)
        p.keyboard.press('Control+k'); p.wait_for_timeout(150)
        digitar(p, 'tema')
        p.keyboard.press('Control+Enter'); p.wait_for_timeout(300)
        ok(len(cx.pages) == np and p.evaluate("() => document.documentElement.getAttribute('data-theme') === 'light'"), 'o Ctrl+Enter no tema troca aqui mesmo, sem abrir a mesma tela noutra aba')
        p.keyboard.press('Control+k'); p.wait_for_timeout(150)
        digitar(p, 'tema')
        p.keyboard.press('Enter'); p.wait_for_timeout(150)

        p.keyboard.press('Control+k'); p.wait_for_timeout(150)
        digitar(p, 'senha')
        o = opcoes(p)
        s0 = [x for x in o if x[0] == 'Trocar a minha senha']
        ok(s0 and 'login.html?trocar=1&redirect=' in s0[0][3] and 'dp.html' in s0[0][3], f'"senha": a troca da senha, que volta pra esta tela ({s0[:1]})')
        digitar(p, 'chat')
        p.keyboard.press('Enter'); p.wait_for_timeout(300)
        ev = [e for e in p.evaluate('() => window.__eventosBusca') if e['n'] == 'mr:abrir-aba']
        ok(ev and ev[0]['d'] and ev[0]['d'].get('aba') == 'equipe' and not aberta(p), f'"chat": pede a aba Equipe do balão ({ev[:1]})')
        p.close(); cx.close()

        print('10. Anotar daqui')
        cx = contexto(b, erros=erros, antes="window.__eventosBusca = []; window.addEventListener('mr:tarefas-mudaram', () => window.__eventosBusca.push(1));")
        p = cx.new_page(); p.clock.set_fixed_time('2026-12-22T10:00:00')
        p.goto(base + 'dp.html'); p.wait_for_selector('.topbar-actions .tb-busca', timeout=8000); p.wait_for_timeout(300)
        p.evaluate('() => { window.__mockDelay = 1200; }')
        p.keyboard.press('Control+k'); p.wait_for_timeout(150)
        digitar(p, 'ligar pro contador sexta')
        ok('Anotar' not in grupos(p), f'enquanto o cadastro e as tarefas leem, a linha não aparece ({grupos(p)})')
        p.wait_for_timeout(1800)
        p.evaluate('() => { window.__mockDelay = 0; }')
        digitar(p, 'ligar pro contador sexta'); p.wait_for_timeout(200)
        g = grupos(p); o = opcoes(p)
        ok(g[-2:] == ['Anotar', 'Ajuda'] and o and o[0][0] == 'Anotar: Ligar pro contador' and o[0][2] == 'true',
           f'a linha de anotar, antes da Ajuda e marcada ({g}, {o[:1]})')
        ok(o and o[0][1] == 'uma tarefa sua pra sexta-feira, 25/12, que é feriado, no DP', f'pra sexta, feriado, no DP ({o[:1]})')
        nota = p.inner_text('.bu-nota') if p.is_visible('.bu-nota') else ''
        ok(nota.endswith('O Enter anota como tarefa sua.'), f'a nota diz que o Enter anota ({nota!r})')
        dica = p.eval_on_selector_all('.bu-pe span', 'els => els.map(e => e.textContent)')
        ok('Enter anota' in dica, f'e a dica de baixo também ({dica})')
        p.keyboard.press('Enter')
        p.wait_for_selector('.bu-feito .bu-feito-a', timeout=6000)
        txt = p.inner_text('.bu-feito .bu-feito-t')
        ok(not aberta(p) and txt == 'Anotada pra sexta-feira, 25/12, que é feriado.', f'o Enter anota, fecha a busca e avisa ({txt!r})')
        t = p.evaluate("() => window.__mockDb.tarefas.filter(x => x.titulo === 'Ligar pro contador').map(x => ({ id: x.id, setor: x.setor, prazo: x.prazo, responsavel: x.responsavel, prioridade: x.prioridade, status: x.status }))")
        ok(len(t) == 1 and t[0]['setor'] == 'dp' and t[0]['prazo'] == '2026-12-25' and t[0]['responsavel'] == 'Samuel' and t[0]['prioridade'] == 'media' and t[0]['status'] == 'pendente',
           f'a tarefa no banco: de quem entrou, do DP, pra sexta, média ({t})')
        h = p.evaluate("(id) => window.__mockDb.tarefa_historico.filter(x => String(x.tarefa_id) === String(id)).map(x => x.descricao)", t[0]['id'] if t else '')
        ok(h == ['Tarefa anotada pela busca geral.'], f'com a linha no histórico ({h})')
        ok(p.evaluate('() => window.__eventosBusca.length') >= 1, 'e as telas abertas ficam sabendo (mr:tarefas-mudaram)')
        links = p.eval_on_selector_all('.bu-feito .bu-feito-a', 'els => els.map(e => [e.tagName, e.textContent, e.getAttribute("href") ? new URL(e.href).pathname.split("/").pop() + new URL(e.href).search : null])')
        ok(len(links) == 2 and links[0][1] == 'Abrir' and t and links[0][2] == 'agenda.html?tarefa=' + str(t[0]['id']) and links[1][:2] == ['BUTTON', 'Desfazer'],
           f'o aviso com o Abrir (a tarefa na Agenda) e o Desfazer ({links})')
        larg = p.evaluate("() => { const r = document.querySelector('.bu-feito').getBoundingClientRect(); return [Math.round(r.width), innerWidth]; }")
        ok(larg[0] > 300, f'o aviso com a largura do texto, não com metade da tela ({larg})')
        p.click('.bu-feito button.bu-feito-a')
        p.wait_for_function("() => document.querySelector('.bu-feito .bu-feito-t') && document.querySelector('.bu-feito .bu-feito-t').textContent.startsWith('Tirei')", timeout=6000)
        n = p.evaluate("() => window.__mockDb.tarefas.filter(x => x.titulo === 'Ligar pro contador').length")
        ok(n == 0, f'o Desfazer tira a tarefa ({n})')
        p.keyboard.press('Control+k'); p.wait_for_timeout(150)
        digitar(p, 'contador'); p.wait_for_timeout(150)
        ok('Anotar' not in grupos(p), f'uma palavra só: sem a linha de anotar ({grupos(p)})')
        p.keyboard.press('Escape')
        p.close(); cx.close()
        cx = contexto(b, erros=erros, antes="window.__mockErroTabela = { tarefas: 'Failed to fetch' };")
        p = cx.new_page(); p.clock.set_fixed_time('2026-12-22T10:00:00')
        p.goto(base + 'index.html'); p.wait_for_selector('.topbar-actions .tb-busca', timeout=8000); p.wait_for_timeout(300)
        p.keyboard.press('Control+k'); p.wait_for_timeout(300)
        digitar(p, 'mandar o informe amanhã'); p.wait_for_timeout(200)
        o = opcoes(p)
        ok(o and o[0][0] == 'Anotar: Mandar o informe' and o[0][1] == 'uma tarefa sua pra amanhã', f'no Painel: pra amanhã, sem setor ({o[:1]})')
        p.keyboard.press('Enter')
        p.wait_for_function("() => { const o = document.querySelector('.bu-ov'); const n = document.querySelector('.bu-nota'); return o && !o.hidden && n && !n.hidden && n.textContent.startsWith('Não consegui anotar'); }", timeout=6000)
        nota = p.inner_text('.bu-nota')
        ok(p.input_value('#buBusca') == 'mandar o informe amanhã' and 'O texto ficou aqui' in nota, f'a gravação que falha abre a busca de novo, com o texto e o porquê ({nota!r})')
        p.close(); cx.close()

        print('11. Perguntar ao assistente daqui')
        RESP = """window.__chamadas = []; window.__demora = 0;
          window.__mockInvoke = async (nome, opts) => { window.__chamadas.push({ nome, body: JSON.parse(JSON.stringify(opts.body || {})) });
            await new Promise(r => setTimeout(r, window.__demora || 0));
            const ev = o => 'data: ' + JSON.stringify(o) + '\\n\\n';
            return { data: ev({ tipo: 'resposta', texto: 'Resposta pra: ' + opts.body.pergunta }), error: null }; };"""
        cx = contexto(b, erros=erros, antes=RESP)
        p = abrir(cx, base, 'financeiro-boletos.html')
        perguntas = lambda: p.evaluate("() => (window.__chamadas || []).filter(c => c.nome === 'assistente').map(c => c.body.pergunta)")
        # o balão começa na aba do chat da equipe: a pergunta volta pra aba do assistente
        p.evaluate("() => window.dispatchEvent(new CustomEvent('mr:abrir-aba', { detail: { aba: 'equipe' } }))"); p.wait_for_timeout(300)
        p.click('.as-acao[data-a="fechar"]') if p.is_visible('.as-acao[data-a="fechar"]') else None
        p.keyboard.press('Control+k'); p.wait_for_timeout(150)
        digitar(p, 'quais boletos vencem amanhã?'); p.wait_for_timeout(250)
        g = grupos(p); o = opcoes(p)
        ok('Anotar' not in g and g[-2:] == ['Perguntar', 'Ajuda'] and o and o[0][0] == 'Perguntar ao assistente: quais boletos vencem amanhã?' and o[0][2] == 'true',
           f'a pergunta vai pro assistente, no lugar do anotar, e é a marcada ({g}, {o[:1]})')
        ok(o and o[0][1] == 'ele lê o sistema e responde no balão do canto', f'com o que acontece ({o[:1]})')
        nota = p.inner_text('.bu-nota') if p.is_visible('.bu-nota') else ''
        dica = p.eval_on_selector_all('.bu-pe span', 'els => els.map(e => e.textContent)')
        ok(nota.endswith('O Enter pergunta ao assistente.') and 'Enter pergunta' in dica, f'a nota e a dica de baixo dizem que o Enter pergunta ({nota!r}, {dica})')
        p.keyboard.press('Enter')
        p.wait_for_function("() => (window.__chamadas || []).some(c => c.nome === 'assistente')", timeout=6000)
        ok(not aberta(p) and perguntas() == ['quais boletos vencem amanhã?'], f'o Enter fecha a busca e manda a pergunta ao assistente ({perguntas()})')
        p.wait_for_function("() => (document.querySelector('.as-painel:not([hidden]) .as-lista') || {}).innerText && document.querySelector('.as-painel .as-lista').innerText.includes('Resposta pra: quais boletos')", timeout=6000)
        aba = p.evaluate("() => { const a = document.querySelector('.as-aba[aria-selected=\"true\"]'); return a ? a.dataset.aba : 'assistente'; }")
        ok(aba == 'assistente', f'o balão abre na aba do assistente, com a resposta ({aba})')
        # com outra pergunta no ar, a nova fica na caixa, pra mandar depois
        p.evaluate('() => { window.__demora = 2500; }')
        p.fill('.as-entrada textarea', 'quantas tarefas eu tenho hoje'); p.press('.as-entrada textarea', 'Enter')
        p.wait_for_timeout(200)
        p.keyboard.press('Control+k'); p.wait_for_timeout(150)
        digitar(p, 'quem cuida da folha da padaria'); p.wait_for_timeout(200)
        o = opcoes(p)
        ok(o and o[0][0] == 'Perguntar ao assistente: quem cuida da folha da padaria', f'a pergunta sem o "?" também ({o[:1]})')
        p.keyboard.press('Enter'); p.wait_for_timeout(300)
        caixa = p.input_value('.as-entrada textarea')
        ok(perguntas() == ['quais boletos vencem amanhã?', 'quantas tarefas eu tenho hoje'] and caixa == 'quem cuida da folha da padaria',
           f'com outra pergunta no ar, a nova fica na caixa, sem mandar ({perguntas()}, {caixa!r})')
        p.wait_for_timeout(2600)
        p.evaluate('() => { window.__demora = 0; }')
        # a ação, achada por "assistente": só abre o balão
        p.click('.as-acao[data-a="fechar"]') if p.is_visible('.as-acao[data-a="fechar"]') else None
        p.keyboard.press('Control+k'); p.wait_for_timeout(150)
        digitar(p, 'assistente'); p.wait_for_timeout(200)
        o = opcoes(p)
        acao = [x for x in o if x[0] == 'Perguntar ao assistente']
        ok(len(acao) == 1, f'a ação "Perguntar ao assistente" ({[x[0] for x in o]})')
        n0 = len(perguntas())
        p.click('#buLista .bu-op:has(.bu-n:text-is("Perguntar ao assistente"))'); p.wait_for_timeout(300)
        ok(not aberta(p) and p.is_visible('.as-painel') and len(perguntas()) == n0, 'a ação abre o balão, sem mandar nada')
        # "como" sozinho segue achando a Ajuda; "ligar pro contador amanhã" segue anotando
        p.click('.as-acao[data-a="fechar"]') if p.is_visible('.as-acao[data-a="fechar"]') else None
        p.keyboard.press('Control+k'); p.wait_for_timeout(150)
        digitar(p, 'ligar pro contador amanhã'); p.wait_for_timeout(300)
        ok('Perguntar' not in grupos(p) and 'Anotar' in grupos(p), f'o que não é pergunta segue no anotar ({grupos(p)})')
        p.keyboard.press('Escape')
        p.close(); cx.close()

        b.close()
    srv.shutdown()
    ok(not erros, 'nenhum erro de JavaScript' + ('' if not erros else ': ' + ' | '.join(erros[:4])))
    print('\nResultado:', 'TUDO OK' if not falhas else f'{falhas} FALHA(S)')
    sys.exit(1 if falhas else 0)

if __name__ == '__main__':
    main()
