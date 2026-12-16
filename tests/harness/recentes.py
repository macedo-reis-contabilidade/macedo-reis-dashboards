"""
As telas abertas por último, como atalho (assets/js/recentes.js + assets/js/modulos.js, 15/12/2026, pedido do Samuel:
"os 3 módulos de dentro com mais recente acesso … reduzir número de cliques mas mantendo a harmonia nos layouts").
Sem login e sem banco (o mock do conferir.py; uma empresa com o id no formato do banco e o nome com HTML entra só
neste teste). O relógio fica parado em 15/12/2026, às 18h de Brasília.

    python tests/harness/recentes.py

Confere:
  1. Setores sem nada aberto: todo card com as 3 primeiras telas do setor, links de verdade; a Administração (sócio)
     com a Gestão e as telas do Financeiro, que dizem "Financeiro";
  2. a tela aberta entra na lista (a mais recente primeiro, sem repetir): depois das Férias e da Conferência
     SEDIF/DeSTDA, elas vão pra cima no card do setor delas, com a hora no title; as outras linhas completam;
  3. o clique na linha abre a tela dela; o clique no resto do card abre o painel do setor; o Tab vai do título pras linhas;
  4. o Painel central: sem nada aberto, sem a linha "Recentes"; depois de abrir uma ficha (o nome com HTML entra como
     texto) e telas, a linha com as telas e a ficha, a mais recente primeiro, sem a Agenda;
  5. o que estava guardado e não é a lista (texto quebrado): a tela abre igual, com as linhas do painel;
  6. outra pessoa no mesmo navegador: a lista é de cada um; quem não é sócio não vê a Administração;
  7. o celular: nada passa da largura, nos dois temas;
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
CHAVE = 'mr_recentes:financeiro@macedoereis.com.br'

falhas = 0
def ok(cond, msg):
    global falhas
    print(('  ✓ ' if cond else '  ✗ ') + msg)
    if not cond: falhas += 1

def contexto(b, largura=1366, altura=900, tema='escuro', email=None, erros=None, antes=None):
    cx = b.new_context(viewport={'width': largura, 'height': altura}, timezone_id='America/Sao_Paulo')
    cx.add_init_script(TOUR); cx.add_init_script(SEMEAR)
    cx.add_init_script(f"try {{ localStorage.setItem('mr_tema', '{tema}') }} catch (e) {{}}")
    if email: cx.add_init_script(f"window.__mockEmail = {json.dumps(email)};")
    if antes: cx.add_init_script(antes)
    cx.route('**/cdnjs.cloudflare.com/**', lambda r: r.abort())
    if erros is not None: cx.on('page', lambda p: p.on('pageerror', lambda e: erros.append(f'{p.url}: {e}')))
    return cx

def abrir(cx, base, url, esperar=None):
    p = cx.new_page()
    p.clock.set_fixed_time('2026-12-15T21:00:00Z')
    p.goto(base + url)
    if esperar: p.wait_for_selector(esperar, timeout=8000)
    p.wait_for_timeout(300)
    return p

def linhas(p, painel):
    return p.eval_on_selector_all(f'.dashboard-card[data-painel="{painel}"] .dc-rec',
        'els => els.map(a => [new URL(a.href).pathname.split("/").pop(), a.querySelector(".dc-rec-nome").textContent, (a.querySelector(".dc-rec-onde") || {}).textContent || "", a.title])')

def main():
    from playwright.sync_api import sync_playwright
    montar_site()
    srv, porta = servir(); base = f'http://127.0.0.1:{porta}/'
    erros = []
    with sync_playwright() as pw:
        b = pw.chromium.launch()

        print('1. Setores sem nada aberto')
        cx = contexto(b, erros=erros)
        p = abrir(cx, base, 'setores.html', '.dc-rec')
        cards = p.eval_on_selector_all('.dashboard-card[data-painel]', 'els => els.filter(e => e.offsetParent).map(e => [e.dataset.painel, e.querySelectorAll(".dc-rec").length])')
        ok(len(cards) == 7 and all(n == 3 for _, n in cards), f'os 7 cards (o sócio vê a Administração), cada um com 3 linhas ({cards})')
        dp = linhas(p, 'dp.html')
        ok([l[0] for l in dp] == ['dp-tarefas.html', 'dp-admissoes.html', 'dp-rescisoes.html'] and [l[1] for l in dp] == ['Tarefas', 'Admissões', 'Rescisões'] and all(not l[3] for l in dp),
           f'o DP: as 3 primeiras do painel, sem a hora (ninguém abriu) ({dp})')
        adm = linhas(p, 'administracao.html')
        ok([l[0] for l in adm] == ['gestao.html', 'financeiro-tarefas.html', 'financeiro-boletos.html'] and [l[2] for l in adm] == ['', 'Financeiro', 'Financeiro'],
           f'a Administração: a Gestão e as do Financeiro, com o "Financeiro" ({adm})')
        ok(p.eval_on_selector('[data-painel="dp.html"] .dc-link', 'a => new URL(a.href).pathname.split("/").pop()') == 'dp.html'
           and p.eval_on_selector('[data-painel="dp.html"] .card-status', 'e => !e.classList.contains("st-load")'), 'o título é o link do painel, e o número do setor segue no rodapé')
        guardado = json.loads(p.evaluate(f'() => localStorage.getItem({json.dumps(CHAVE)})') or '[]')
        ok([r['p'] for r in guardado] == ['setores.html'], f'a tela aberta entra na lista da pessoa ({guardado})')
        p.close()

        print('2. As telas abertas vão pra cima')
        for url in ('dp-ferias.html', 'fiscal-destda.html'):
            q = abrir(cx, base, url); q.close()
        p = abrir(cx, base, 'setores.html', '.dc-rec')
        dp = linhas(p, 'dp.html'); fi = linhas(p, 'fiscal.html')
        ok([l[0] for l in dp] == ['dp-ferias.html', 'dp-tarefas.html', 'dp-admissoes.html'] and dp[0][3] == 'Aberta por último hoje, às 18h00' and not dp[1][3],
           f'o DP: as Férias em cima, com a hora; as do painel completam ({dp})')
        ok([l[0] for l in fi][:1] == ['fiscal-destda.html'] and fi[0][1] == 'Conferência SEDIF/DeSTDA' and len(fi) == 3, f'o Fiscal: a Conferência SEDIF/DeSTDA em cima ({fi})')
        guardado = [r['p'] for r in json.loads(p.evaluate(f'() => localStorage.getItem({json.dumps(CHAVE)})'))]
        ok(guardado == ['setores.html', 'fiscal-destda.html', 'dp-ferias.html'], f'a mais recente primeiro, sem repetir ({guardado})')

        print('3. Os cliques')
        p.click('[data-painel="dp.html"] .dc-rec >> nth=0')
        p.wait_for_url('**/dp-ferias.html', timeout=8000)
        ok(p.url.endswith('/dp-ferias.html'), 'a linha abre a tela dela')
        p.goto(base + 'setores.html'); p.wait_for_selector('.dc-rec')
        p.click('[data-painel="contabil.html"] p', force=True)   # o título cobre o card: o clique cai nele, como o de quem usa
        p.wait_for_url('**/contabil.html', timeout=8000)
        ok(p.url.endswith('/contabil.html'), 'o resto do card abre o painel do setor')
        p.goto(base + 'setores.html'); p.wait_for_selector('.dc-rec')
        p.focus('[data-painel="dp.html"] .dc-link'); p.keyboard.press('Tab')
        ativo = p.evaluate('() => [document.activeElement.className, document.activeElement.closest(".dashboard-card")?.dataset.painel, document.activeElement.textContent]')
        ok(ativo[0] == 'dc-rec' and ativo[1] == 'dp.html' and ativo[2] == 'Férias', f'o Tab vai do título do card pra primeira linha ({ativo})')
        p.close(); cx.close()

        print('4. O Painel central')
        cx = contexto(b, erros=erros)
        p = abrir(cx, base, 'index.html', '#pnOla')
        ok(p.locator('#pnRecentes').is_hidden(), 'sem nada aberto, sem a linha "Recentes"')
        p.close()
        q = abrir(cx, base, f'clientes/editar.html?id={ID}', '#pageTitle'); q.wait_for_function("() => document.getElementById('pageTitle').textContent.includes('PADARIA')", timeout=8000); q.wait_for_timeout(500); q.close()
        for url in ('dp-folha.html', 'integracao-dominio.html', 'agenda.html'):
            q = abrir(cx, base, url); q.close()
        p = abrir(cx, base, 'index.html', '#pnRecentes .rec-chip')
        chips = p.eval_on_selector_all('#pnRecentes .rec-chip', 'els => els.map(a => [new URL(a.href).pathname.split("/").slice(-2).join("/") + new URL(a.href).search, a.querySelector(".rec-chip-n").textContent, a.querySelector(".rec-chip-o").textContent])')
        ok(len(chips) == 3, f'3 recentes ({chips})')
        ok([c[2] for c in chips] == ['Integrações', 'DP', 'Ficha'] and chips[0][0].endswith('integracao-dominio.html') and chips[1][0].endswith('dp-folha.html')
           and chips[2][0].endswith(f'clientes/editar.html?id={ID}'), 'a mais recente primeiro: o Domínio, a Folha e a ficha (a Agenda, que já está no Painel, não)')
        ok(chips[2][1] == EMPRESA['nome_principal'] and p.evaluate('() => window.__pego === undefined'), 'o nome da empresa com HTML entra como texto')
        ok(p.inner_text('#pnRecentes .rec-faixa-t') == 'Recentes' and 'Aberta por último' in p.get_attribute('#pnRecentes .rec-chip >> nth=0', 'title'), 'a linha diz "Recentes", e cada uma a hora no title')
        p.click('#pnRecentes .rec-chip >> nth=2')
        p.wait_for_url(f'**/clientes/editar.html?id={ID}', timeout=8000)
        ok('clientes/editar.html' in p.url, 'a ficha abre num clique')
        p.close(); cx.close()

        print('5. O que estava guardado e não é a lista')
        cx = contexto(b, erros=erros, antes=f"try {{ localStorage.setItem({json.dumps(CHAVE)}, '{{quebrado') }} catch (e) {{}}")
        p = abrir(cx, base, 'setores.html', '.dc-rec')
        ok([l[0] for l in linhas(p, 'dp.html')] == ['dp-tarefas.html', 'dp-admissoes.html', 'dp-rescisoes.html'], 'a tela abre igual, com as linhas do painel')
        p.close(); cx.close()

        print('6. A lista é de cada pessoa')
        cx = contexto(b, erros=erros, email='fiscal@macedoereis.com.br',
                      antes=f"try {{ localStorage.setItem({json.dumps(CHAVE)}, JSON.stringify([{{ p: 'dp-ferias.html', em: Date.now() }}])) }} catch (e) {{}}")
        p = abrir(cx, base, 'setores.html', '.dc-rec')
        ok([l[0] for l in linhas(p, 'dp.html')][0] == 'dp-tarefas.html', 'o que o Samuel abriu não aparece pra Thalia')
        ok(p.locator('[data-painel="administracao.html"]').count() == 0, 'quem não é sócio não vê a Administração')
        guardado = p.evaluate("() => Object.keys(localStorage).filter(k => k.startsWith('mr_recentes:')).sort()")
        ok(guardado == ['mr_recentes:financeiro@macedoereis.com.br', 'mr_recentes:fiscal@macedoereis.com.br'], f'cada um na sua chave ({guardado})')
        p.close(); cx.close()

        print('7. O celular')
        for tema in ('escuro', 'claro'):
            cx = contexto(b, 390, 800, tema, erros=erros, antes=f"try {{ localStorage.setItem({json.dumps(CHAVE)}, JSON.stringify([{{ p: 'fiscal-comparativo.html', em: Date.now() }}, {{ p: 'clientes/editar.html', id: '{ID}', nome: 'UMA EMPRESA COM O NOME BEM COMPRIDO PRA CABER NA TELA DO CELULAR LTDA', em: Date.now() - 1 }}])) }} catch (e) {{}}")
            for url, sel in (('setores.html', '.dc-rec'), ('index.html', '#pnRecentes .rec-chip')):
                p = abrir(cx, base, url, sel)
                larg = p.evaluate('document.documentElement.scrollWidth')
                ok(larg <= 390, f'{url} ({tema}): nada passa da largura ({larg})')
                p.close()
            cx.close()

        ok(not erros, 'nenhum erro de JavaScript' + (f' ({erros[:3]})' if erros else ''))
        b.close()
    srv.shutdown()
    print('\nResultado:', 'TUDO OK' if not falhas else f'{falhas} FALHA(S)')
    sys.exit(1 if falhas else 0)

if __name__ == '__main__':
    main()
