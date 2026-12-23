"""Teste da consulta "MEIs com o endereço do escritório" (clientes/index.html, assets/js/endereco-meis-janela.js, 23/12/2026).
Sem login e sem banco: o mock do conferir.py, e a BrasilAPI é um dublê (page.route) com pessoas e endereços inventados.

    python tests/harness/endereco-meis.py [--fotos]

Confere:
  1. o endereço da tarefa (?endereco=escritorio&tarefa=<id>) abre a janela sozinha, com o foco no Iniciar, quantos MEIs e
     quanto demora; nada é consultado antes do clique;
  2. só os MEIs ativos vão à Receita, uma vez cada; os do escritório aparecem com o CNPJ, o endereço e a marca (inapta),
     e os outros grupos (noutra sala, o endereço que se repete, não é mais MEI, baixado, sem dados) ficam recolhidos;
  3. "Pôr a lista na tarefa" acrescenta um ☐ por MEI sem mexer no que já estava, com a linha no histórico; de novo, não
     repete; nada muda no cadastro; a gravação que falha diz o porquê e não grava;
  4. o Copiar leva a lista com os ☐;
  5. parar, fechar e abrir de novo guardam o que já foi consultado, e o Continuar segue de onde parou;
  6. a consulta pública que pede pausa (429) continua sozinha; a que para de responder para a janela, com o Continuar;
  7. a leitura do cadastro que falha diz o porquê, com o "Tentar de novo"; a tarefa concluída não recebe a lista;
  8. pelo botão da janela "Puxar dados da Receita", sem tarefa; o Esc fecha; o nome com HTML é texto; a janela cabe na
     tela (o notebook e o celular), com o título e os botões à vista, nos dois temas.
Termina com código 1 se alguma checagem falhar.
"""
import sys, json, pathlib
sys.dont_write_bytecode = True
try: sys.stdout.reconfigure(encoding='utf-8')
except Exception: pass
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from conferir import montar_site, servir, FOTOS

TAREFA = '00000000-0000-4000-8000-0000000000a1'
DAQUI = {'descricao_situacao_cadastral': 'ATIVA', 'opcao_pelo_mei': True, 'descricao_tipo_de_logradouro': 'RUA', 'logradouro': 'DOZE DE MAIO', 'numero': '483',
         'complemento': 'SALA 02', 'bairro': 'CENTRO', 'municipio': 'TRES COROAS', 'uf': 'RS', 'cep': '95660000'}
FORA = {**DAQUI, 'logradouro': 'DAS FLORES INVENTADAS', 'numero': '10', 'complemento': ''}
PESSOAS = [
    # id, nome no cadastro, CNPJ inventado, o que a Receita diz (None = 404)
    ('m1', 'ABELARDO INVENTADO 00000000191', '10000000000101', DAQUI),
    ('m2', '20.000.000 BEATRIZ INVENTADA', '20000000000102', {**DAQUI, 'logradouro': '12 DE MAIO', 'complemento': '', 'descricao_situacao_cadastral': 'INAPTA', 'data_situacao_cadastral': '2025-03-04'}),
    ('m3', 'CARLA <img src=x onerror="window.__xss=1"> INVENTADA', '30000000000103', {**DAQUI, 'opcao_pelo_mei': False}),
    ('m4', 'DORIVALDO INVENTADO', '40000000000104', {**DAQUI, 'complemento': 'SALA 4'}),
    ('m5', 'ELZA INVENTADA', '50000000000105', FORA), ('m6', 'FLAVIO INVENTADO', '60000000000106', FORA), ('m7', 'GILDA INVENTADA', '70000000000107', FORA),
    ('m8', 'HEITOR INVENTADO', '80000000000108', {**DAQUI, 'descricao_situacao_cadastral': 'BAIXADA', 'data_situacao_cadastral': '2024-01-31'}),
    ('m9', 'IRACEMA INVENTADA', '90000000000109', None),
]
MEI = {'tipo_pessoa': 'PJ', 'status': 'ativo', 'regime_tributario': 'MEI', 'porte_empresa': None, 'nome_fantasia': None, 'logradouro': None, 'numero': None, 'cidade': None}
CLIENTES = [{**MEI, 'id': i, 'nome_principal': n, 'documento': d} for i, n, d, _ in PESSOAS] + [
    {**MEI, 'id': 'x1', 'nome_principal': 'MEI INATIVO INVENTADO', 'documento': '11000000000111', 'status': 'inativo'},
    {**MEI, 'id': 'x2', 'nome_principal': 'SIMPLES INVENTADO LTDA', 'documento': '12000000000112', 'regime_tributario': 'Simples Nacional'}]
RECEITA = {d: j for _, _, d, j in PESSOAS}
DESCRICAO = 'Ver quem está com o endereço daqui.\n☑ Um item que já estava'

falhas = 0
def ok(cond, msg):
    global falhas
    print(('  ✓ ' if cond else '  ✗ ') + msg)
    if not cond: falhas += 1

def main():
    from playwright.sync_api import sync_playwright
    fotos = '--fotos' in sys.argv
    if fotos: FOTOS.mkdir(parents=True, exist_ok=True)
    montar_site()
    srv, porta = servir(); base = f'http://127.0.0.1:{porta}/'
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        erros, pedidos, jeito = [], [], {}

        def nova(endereco='clientes/index.html', tela=(1366, 900), tema='escuro', espera=0, tarefa=None):
            p = b.new_page(viewport={'width': tela[0], 'height': tela[1]})
            p.on('pageerror', lambda e: erros.append(str(e)))
            p.add_init_script("(() => { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).startsWith('mr_tour_') ? 'ok' : g.call(this, k); }; })()")
            p.add_init_script(f"localStorage.setItem('mr_tema', '{tema}'); window.__rcvEsperaMs = {espera};"
                              "window.__copiado = null; Object.defineProperty(navigator, 'clipboard', { value: { writeText: async t => { if (window.__semCopia) throw new Error('não'); window.__copiado = t; } } });")
            dados = {'clientes': CLIENTES, 'tarefas': [tarefa or {'id': TAREFA, 'titulo': 'Alterações Domicílio Fiscal MEIs', 'descricao': DESCRICAO, 'status': 'pendente', 'setor': 'clientes'}], 'tarefa_historico': []}
            p.add_init_script("(() => { let db; const semente = " + json.dumps(dados) + "; Object.defineProperty(window, '__mockDb', { configurable: true, get: () => db, set: v => { db = v; Object.assign(db, semente); } }); })()")
            def receita(route):
                cnpj = route.request.url.rstrip('/').split('/')[-1]
                pedidos.append(cnpj)
                status = jeito['pedir'](cnpj, pedidos.count(cnpj)) if 'pedir' in jeito else None
                if status == 'cai': route.abort(); return
                if status: route.fulfill(status=status, body='{}', content_type='application/json'); return
                j = RECEITA.get(cnpj)
                route.fulfill(status=200 if j else 404, body=json.dumps(j or {}), content_type='application/json')
            p.route('https://brasilapi.com.br/api/cnpj/v1/*', receita)
            pedidos.clear()
            p.goto(base + endereco)
            return p
        PELA_TAREFA = 'clientes/index.html?endereco=escritorio&tarefa=' + TAREFA
        aberta = lambda p: p.evaluate("!!document.querySelector('#emOv.aberta')")
        texto = lambda p, s: ' '.join(p.inner_text(s).split())
        def pronta(p):
            p.wait_for_selector('#emOv.aberta', timeout=8000)
            p.wait_for_function("document.getElementById('emAcao').textContent === 'Iniciar' && !document.getElementById('emAcao').disabled", timeout=8000)
        rotulo = lambda p: texto(p, '#emAcao')
        cabe = lambda p: p.evaluate("""() => { const c = document.querySelector('.em-cx').getBoundingClientRect(), t = document.querySelector('.em-topo').getBoundingClientRect(), f = document.querySelector('.em-pe').getBoundingClientRect();
            return c.top >= 0 && c.bottom <= innerHeight + 1 && c.left >= 0 && c.right <= innerWidth + 1 && t.top >= 0 && f.bottom <= innerHeight + 1 && document.documentElement.scrollWidth <= innerWidth; }""")

        print('1. o endereço da tarefa')
        p = nova(PELA_TAREFA); pronta(p)
        ok(aberta(p) and p.evaluate("document.activeElement.id") == 'emAcao', 'a janela abre sozinha, com o foco no Iniciar')
        ok('9 MEIs ativos' in texto(p, '#emTexto') and 'Rua Doze de Maio, 483, Sala 2' in texto(p, '#emTexto') and 'Leva 1 minuto' in texto(p, '#emNota'), 'diz quantos, de qual endereço e quanto demora: ' + texto(p, '#emNota'))
        ok(not pedidos and p.is_hidden('#emNaTarefa') and p.is_hidden('#emCopiar'), 'nada é consultado antes do clique')

        print('\n2. a consulta')
        antes = p.evaluate('JSON.stringify(window.__mockDb.clientes)')
        p.click('#emAcao')
        p.wait_for_function("document.getElementById('emAcao').textContent === 'Rodar de novo'", timeout=15000)
        ok(sorted(pedidos) == sorted(RECEITA), f'os 9 MEIs ativos, uma vez cada ({len(pedidos)})')
        daqui = p.eval_on_selector_all('#emResultado > .em-grupo li', 'l => l.map(x => x.textContent)')
        ok(len(daqui) == 3 and daqui[0].startswith('ABELARDO INVENTADO10.000.000/0001-01') and 'Rua Doze de Maio, 483, Sala 02' in daqui[0], 'os do escritório, com o nome sem o CPF, o CNPJ e o endereço: ' + str(daqui))
        ok('inapta desde 04/03/2025' in daqui[1] and 'não é mais MEI' in daqui[2], 'com as marcas')
        ok(texto(p, '#emMsg') == '3 MEIs estão com o endereço do escritório.' and p.evaluate("document.activeElement.id") == 'emTDaqui', 'a frase do fim, e o foco na lista: ' + texto(p, '#emMsg'))
        grupos = p.eval_on_selector_all('#emResultado > details', 'l => l.map(d => [d.dataset.em, d.open, d.querySelector("summary").textContent, d.querySelectorAll("li").length])')
        ok([g[:2] for g in grupos] == [['predio', False], ['repetidos', False], ['naosaomei', False], ['baixadas', False], ['sembase', False]] and [g[3] for g in grupos] == [1, 3, 1, 1, 1], 'os outros grupos recolhidos: ' + str(grupos))
        ok(p.evaluate('window.__xss') is None and '<img' in daqui[2], 'o nome com HTML é texto')
        ok(p.get_attribute('#emResultado li a', 'href').endswith('/clientes/editar.html?id=m1'), 'cada nome leva à ficha')
        if fotos: p.click('[data-em="repetidos"] summary'); p.screenshot(path=str(FOTOS / 'endereco-meis.png')); p.click('[data-em="repetidos"] summary')

        print('\n3. a lista na tarefa')
        p.evaluate("window.__mockErroTabela = { tarefas: 'canceling statement due to statement timeout' }")
        p.click('#emNaTarefa'); p.wait_for_function("document.getElementById('emMsg').classList.contains('erro')")
        ok('Não consegui ler a tarefa' in texto(p, '#emMsg') and 'canceling' not in texto(p, '#emMsg'), 'sem o banco, diz em português e não grava: ' + texto(p, '#emMsg'))
        p.evaluate("window.__mockErroTabela = {}")
        p.click('#emNaTarefa'); p.wait_for_function("document.getElementById('emMsg').textContent.includes('entraram')")
        desc = p.evaluate("window.__mockDb.tarefas[0].descricao")
        ok(desc.startswith(DESCRICAO + '\n☐ ABELARDO INVENTADO (10.000.000/0001-01)\n☐ BEATRIZ INVENTADA (20.000.000/0001-02)') and desc.count('☐') == 3, 'um ☐ por MEI, depois do que já estava')
        h = p.evaluate("window.__mockDb.tarefa_historico")
        ok(len(h) == 1 and h[0]['tarefa_id'] == TAREFA and h[0]['descricao'].startswith('3 MEIs com o endereço do escritório') and h[0]['autor'] == 'financeiro@macedoereis.com.br', 'com a linha no histórico: ' + str(h))
        ok(p.get_attribute('#emMsg a', 'href').endswith('/agenda.html?tarefa=' + TAREFA), 'e o caminho de volta pra tarefa')
        p.click('#emNaTarefa'); p.wait_for_function("document.getElementById('emMsg').textContent.includes('já estavam')")
        ok(p.evaluate("window.__mockDb.tarefas[0].descricao") == desc and len(p.evaluate("window.__mockDb.tarefa_historico")) == 1, 'de novo, não repete')
        ok(p.evaluate('JSON.stringify(window.__mockDb.clientes)') == antes, 'nada muda no cadastro')

        print('\n4. copiar')
        p.click('#emCopiar'); p.wait_for_function("window.__copiado")
        ok(p.evaluate('window.__copiado').split('\n')[0] == '☐ ABELARDO INVENTADO (10.000.000/0001-01)' and p.evaluate('window.__copiado').count('☐') == 3, 'a lista com os ☐')
        p.evaluate('window.__semCopia = true'); p.click('#emCopiar'); p.wait_for_function("document.getElementById('emMsg').textContent.includes('Ctrl+C')")
        ok('ABELARDO' in p.evaluate('String(getSelection())'), 'sem a área de transferência, a lista selecionada')
        p.close()

        print('\n5. parar e continuar')
        p = nova(PELA_TAREFA, espera=250); pronta(p)
        p.click('#emAcao'); p.wait_for_function("document.querySelectorAll('#emResultado > .em-grupo li').length >= 2")
        ok(rotulo(p) == 'Parar' and p.is_hidden('#emNaTarefa'), 'enquanto roda, o botão é Parar e a lista ainda não vai pra tarefa')
        p.click('#emAcao')
        ok(rotulo(p) == 'Continuar' and 'Parei' in texto(p, '#emMsg'), 'parou: ' + texto(p, '#emMsg'))
        feitos = len(set(pedidos)); p.wait_for_timeout(600)
        ok(len(set(pedidos)) == feitos and feitos < 9, f'e nada mais é consultado ({feitos} de 9)')
        p.click('#emX'); ok(not aberta(p), 'fechou')
        p.evaluate("window.__rcvEsperaMs = 0"); p.click('#btnReceita'); p.click('#rcvMeis')   # sem tarefa: outra consulta, do começo
        pronta(p); ok(p.is_hidden('#emResultado .em-grupo'), 'pelo botão, sem a tarefa, começa outra')
        p.click('#emAcao'); p.wait_for_function("document.getElementById('emAcao').textContent === 'Rodar de novo'")
        ok(p.is_hidden('#emNaTarefa') and p.is_visible('#emCopiar'), 'e a lista só se copia')
        p.keyboard.press('Escape'); ok(not aberta(p), 'o Esc fecha')
        p.click('#btnReceita'); p.click('#rcvMeis'); p.wait_for_timeout(150)
        ok(rotulo(p) == 'Rodar de novo' and p.is_visible('#emResultado .em-grupo'), 'abrindo de novo, o que foi consultado segue ali')
        p.close()

        print('\n6. a consulta pública que falha')
        jeito['pedir'] = lambda cnpj, vez: 429 if cnpj == '20000000000102' and vez <= 2 else None
        p = nova(PELA_TAREFA); pronta(p)
        p.evaluate("(() => { const s = window.setTimeout; window.setTimeout = (f, ms, ...a) => s(f, Math.min(ms || 0, 60), ...a); })()")
        p.click('#emAcao'); p.wait_for_function("document.getElementById('emAcao').textContent === 'Rodar de novo'", timeout=15000)
        ok('3 MEIs estão' in texto(p, '#emMsg') and pedidos.count('20000000000102') == 3, 'o pedido de pausa continua sozinho')
        p.close()
        jeito['pedir'] = lambda cnpj, vez: 'cai' if cnpj != '10000000000101' and not jeito.get('voltou') else None
        p = nova(PELA_TAREFA); pronta(p)
        p.evaluate("(() => { const s = window.setTimeout; window.setTimeout = (f, ms, ...a) => s(f, Math.min(ms || 0, 60), ...a); })()")
        p.click('#emAcao'); p.wait_for_function("document.getElementById('emAcao').textContent === 'Continuar'", timeout=15000)
        ok('parou de responder' in texto(p, '#emMsg') and '1 de 9' in texto(p, '#emConta'), 'sem resposta 5 vezes seguidas, para e diz: ' + texto(p, '#emMsg'))
        jeito['voltou'] = True
        p.click('#emAcao'); p.wait_for_function("document.getElementById('emAcao').textContent === 'Rodar de novo'", timeout=15000)
        ok('9 de 9' in texto(p, '#emConta') and pedidos.count('10000000000101') == 1, 'o Continuar segue de onde parou')
        p.close(); jeito.clear()

        print('\n7. a leitura do cadastro e a tarefa concluída')
        p = nova('clientes/index.html'); p.wait_for_selector('#btnReceita'); p.wait_for_timeout(500)
        p.evaluate("window.__mockErroTabela = { clientes: 'canceling statement due to statement timeout' }")
        p.click('#btnReceita'); p.click('#rcvMeis'); p.wait_for_selector('#emOv.aberta'); p.wait_for_function("document.getElementById('emAcao').textContent === 'Tentar de novo'")
        ok('Não consegui ler os MEIs do cadastro' in texto(p, '#emMsg'), texto(p, '#emMsg'))
        p.evaluate("window.__mockErroTabela = {}"); p.click('#emAcao'); pronta(p)
        ok('9 MEIs ativos' in texto(p, '#emTexto') and texto(p, '#emMsg') == '', 'o Tentar de novo lê')
        p.close()
        p = nova(PELA_TAREFA, tarefa={'id': TAREFA, 'titulo': 'X', 'descricao': None, 'status': 'concluida', 'setor': 'clientes'}); pronta(p)
        p.click('#emAcao'); p.wait_for_function("document.getElementById('emAcao').textContent === 'Rodar de novo'")
        ok(p.is_hidden('#emNaTarefa') and p.is_visible('#emCopiar'), 'a tarefa concluída não recebe a lista')
        p.close()

        print('\n8. a janela cabe na tela')
        for nome, tela, tema in (('notebook', (1366, 620), 'claro'), ('celular', (390, 700), 'escuro')):
            p = nova(PELA_TAREFA, tela=tela, tema=tema); pronta(p)
            p.click('#emAcao'); p.wait_for_function("document.getElementById('emAcao').textContent === 'Rodar de novo'")
            for s in ('predio', 'repetidos', 'baixadas'): p.click(f'[data-em="{s}"] summary')
            ok(cabe(p) and p.evaluate("(() => { const c = document.querySelector('.em-corpo'); return c.scrollHeight > c.clientHeight && c.scrollWidth <= c.clientWidth; })()"), f'{nome}: o título e os botões à vista, e quem rola é o meio')
            if fotos: p.evaluate("document.querySelector('.em-corpo').scrollTop = 0"); p.wait_for_timeout(200); p.screenshot(path=str(FOTOS / f'endereco-meis-{nome}.png'))
            p.close()
        ok(not erros, 'sem erro de JavaScript' + (f': {erros}' if erros else ''))
        b.close()
    srv.shutdown()
    print('\n' + ('TUDO OK' if not falhas else f'{falhas} FALHA(S)'))
    sys.exit(1 if falhas else 0)

if __name__ == '__main__':
    main()
