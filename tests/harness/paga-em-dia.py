"""
Quem paga em dia e quem deve boleto, pelo Conta Azul (assets/js/boletos-pagos.js, 22/12/2026), nas telas que usam os boletos
da tela Boletos: a Carteira (comercial-carteira.html), o Reajuste (a aba da Precificação) e a faixa do alto da ficha da
empresa. Sem login e sem banco (o mock do conferir.py; os dados do Reajuste e da ficha são os de reajuste-anual.py e de
ficha-relance.py, com boletos inventados por cima); o relógio parado em 22/12/2026.

    python tests/harness/paga-em-dia.py            (--fotos grava as telas em .harness/fotos/)

Confere:
  1. a Carteira: a marca de quem deve (o vencido há mais de 5 dias), com o caminho pro mês do mais antigo e sem o valor; a
     conta no alto; o "só inadimplentes" junta a marca à mão e a do Conta Azul;
  2. registrar a saída de quem deve: a janela diz o que falta receber, antes de salvar;
  3. o campo aberto na lista não se perde quando a leitura chega; a leitura que falha é dita, com o Tentar de novo; sem as
     colunas no banco, a tela de antes;
  4. o Reajuste: na linha e nos detalhes, quem deve (com o valor: só os sócios veem), quem paga em dia e quem atrasa; a
     mensagem pro cliente não fala disso; a leitura que falha é dita e o resto da vista segue;
  5. a ficha: o chip vermelho com o caminho, e sem ele em quem está em dia;
e nenhum erro de JavaScript. Termina com código 1 se alguma checagem falhar.
Pré-requisito: pip install playwright e python -m playwright install chromium
"""
import sys, json, pathlib, importlib.util
sys.dont_write_bytecode = True
try: sys.stdout.reconfigure(encoding='utf-8')
except Exception: pass
AQUI = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(AQUI))
from conferir import montar_site, servir

def modulo(nome):   # os dados inventados dos outros dois testes
    spec = importlib.util.spec_from_file_location(nome.replace('-', '_'), AQUI / (nome + '.py'))
    m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m); return m
REAJ, FICHA = modulo('reajuste-anual'), modulo('ficha-relance')
FOTOS = '--fotos' in sys.argv
AGORA = '2026-12-22T13:00:00Z'

def B(cli, comp, venc, **ca):
    r = {'id': f'pd-{cli}-{comp}', 'cliente_id': cli, 'competencia': comp, 'valor': 400, 'vencimento': venc, 'status': 'enviado', 'itens_extras': [],
         'ca_situacao': 'aberto', 'ca_total': 400, 'ca_falta': 400, 'ca_vencimento': venc, 'ca_pago_em': None, 'ca_status': None}
    r.update(ca); return r
P = lambda cli, comp, venc, em: B(cli, comp, venc, status='pago', ca_situacao='pago', ca_status='pago', ca_falta=None, ca_vencimento=None, ca_pago_em=em)
def com_boletos(linhas, a_mao=()):   # por cima do que o teste já semeia; a_mao: as empresas com a marca de inadimplente posta à mão
    return """(() => {
      const L = %s, MAO = %s, antes = Object.getOwnPropertyDescriptor(window, '__mockDb');
      let db;
      Object.defineProperty(window, '__mockDb', { configurable: true, get: () => (antes && antes.get ? antes.get() : db),
        set(v) { if (antes && antes.set) antes.set(v); else db = v; v.cobrancas_mensais = JSON.parse(JSON.stringify(L));
          (v.carteira_info || []).forEach(r => { if (MAO.includes(r.cliente_id)) r.inadimplente_desde = '2026-05-10'; }); } });
    })();""" % (json.dumps(linhas, ensure_ascii=False), json.dumps(list(a_mao)))
TOUR = REAJ.TOUR

falhas = 0
def ok(cond, msg):
    global falhas
    print(('  ✓ ' if cond else '  ✗ ') + msg)
    if not cond: falhas += 1

def main():
    from playwright.sync_api import sync_playwright
    montar_site(); srv, porta = servir(); base = f'http://127.0.0.1:{porta}/'
    erros = []
    pasta = pathlib.Path('.harness/fotos')
    if FOTOS: pasta.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        def pagina(url, *scripts, ate=None, largura=1400, altura=900):
            p = b.new_context(viewport={'width': largura, 'height': altura}, device_scale_factor=2 if FOTOS else 1).new_page()
            p.on('pageerror', lambda e: erros.append(str(e)))
            p.clock.set_fixed_time(AGORA)
            p.add_init_script(TOUR)
            for s in scripts: p.add_init_script(s)
            p.goto(base + url)
            if ate: p.wait_for_selector(ate, timeout=9000)
            return p
        def espera(p, js, ms=6000):
            try: p.wait_for_function(js, timeout=ms); return True
            except Exception: return False
        texto = lambda p, s: ' '.join(p.inner_text(s).split())

        print('1. a Carteira')
        CART = [B('k1', '2026-10', '2026-11-10'), B('k1', '2026-09', '2026-10-09'), P('k1', '2026-08', '2026-09-10', '2026-09-10'), P('k2', '2026-11', '2026-12-10', '2026-12-14'),
                B('k3', '2026-11', '2026-12-18'), B('k5', '2026-11', '2026-12-28')]
        linhas = "() => [...document.querySelectorAll('#ctBody tr')].map(tr => { const a = tr.querySelector('[data-deve]'); return [tr.querySelector('[data-inad]').dataset.inad, a ? a.textContent : '', a ? a.getAttribute('href') : '', a ? a.title : '']; })"
        p = pagina('comercial-carteira.html', com_boletos(CART, ['k4']), ate='#ctBody [data-deve]')
        l = {x[0]: x[1:] for x in p.evaluate(linhas)}
        ok(l['k1'][0] == 'deve 2 boletos' and l['k1'][1] == 'financeiro-boletos.html?competencia=2026-09', f'quem deve, com o caminho pro mês do mais antigo: {l["k1"][:2]}')
        ok('09/2026, desde 09/10/2026 e 10/2026, desde 10/11/2026' in l['k1'][2] and 'R$' not in l['k1'][0] + l['k1'][2], f'os meses no título, sem o valor: {l["k1"][2]}')
        ok([k for k, x in l.items() if x[0]] == ['k1'], 'o pago em dia, o vencido há 4 dias e o a vencer, sem a marca')
        ok(texto(p, '#ctCont').endswith('· 1 deve boleto'), 'a conta no alto: ' + texto(p, '#ctCont'))
        if FOTOS: p.screenshot(path=str(pasta / 'paga-em-dia-carteira.png'), clip={'x': 0, 'y': 150, 'width': 1400, 'height': 560})
        p.click('#fInad')
        ok(sorted(x[0] for x in p.evaluate(linhas)) == ['k1', 'k4'], '"só inadimplentes" junta a marca à mão e a do Conta Azul: ' + str([x[0] for x in p.evaluate(linhas)]))

        print('2. a saída de quem deve')
        p.click('#ctBody [data-sai="k1"]'); p.wait_for_selector('#saiOverlay.is-open')
        ok('Deve 2 boletos. Em aberto no Conta Azul há mais de 5 dias: 09/2026' in texto(p, '#saiDeve') and p.get_attribute('#saiDeve a', 'href') == 'financeiro-boletos.html?competencia=2026-09', 'a janela diz o que falta receber: ' + texto(p, '#saiDeve'))
        if FOTOS: p.locator('#saiOverlay .fa-modal').screenshot(path=str(pasta / 'paga-em-dia-saida.png'))
        p.click('#saiCancelar'); p.click('#fInad'); p.click('#ctBody [data-sai="k2"]'); p.wait_for_selector('#saiOverlay.is-open')
        ok(not p.is_visible('#saiDeve'), 'e nada em quem está em dia')

        print('3. a leitura')
        p = pagina('comercial-carteira.html', com_boletos(CART), 'window.__mockDelay = 900', ate='#ctBody tr')
        p.click('#ctBody [data-ed="contato"][data-cid="k2"]'); p.fill('#ctBody .input-inline', 'Falar com a Ana')
        p.wait_for_timeout(1500)
        ok(p.input_value('#ctBody .input-inline') == 'Falar com a Ana' and not p.query_selector('#ctBody [data-deve]'), 'o campo aberto fica como a pessoa deixou quando os boletos chegam')
        p.keyboard.press('Enter')
        ok(espera(p, "!!document.querySelector('#ctBody [data-deve]')") and p.evaluate("window.__mockDb.carteira_info.find(x => x.cliente_id === 'k2').contato") == 'Falar com a Ana', 'fechado o campo, ele grava e a marca aparece')
        p = pagina('comercial-carteira.html', com_boletos(CART), "window.__mockErroTabela = { cobrancas_mensais: 'TypeError: Failed to fetch' }", ate='#ctFalhaBol [data-tentar-leitura]')
        ok('Não consegui ler os boletos em atraso agora.' in texto(p, '#ctFalhaBol') and p.locator('#ctBody tr').count() > 10, 'a leitura que falha é dita, com a carteira na tela')
        p.evaluate('window.__mockErroTabela = null'); p.click('#ctFalhaBol [data-tentar-leitura]')
        ok(espera(p, "!!document.querySelector('#ctBody [data-deve]') && !document.getElementById('ctFalhaBol').textContent"), 'e o Tentar de novo lê')
        p = pagina('comercial-carteira.html', com_boletos(CART), "window.__mockErroTabela = { cobrancas_mensais: 'column cobrancas_mensais.ca_situacao does not exist' }", ate='#ctBody tr')
        p.wait_for_timeout(500)
        ok(not p.query_selector('#ctBody [data-deve]') and not texto(p, '#ctFalhaBol') and 'boleto' not in texto(p, '#ctCont'), 'sem as colunas no banco, a tela de antes, sem aviso de falha')

        print('4. o Reajuste')
        PAD, OFI, RES = REAJ.PAD, REAJ.OFI, REAJ.RES
        REA = [B(PAD, '2026-10', '2026-11-10'), B(PAD, '2026-09', '2026-10-09', ca_falta=350.5), P(PAD, '2026-08', '2026-09-10', '2026-09-10'), P(OFI, '2026-10', '2026-11-10', '2026-11-13'), P(OFI, '2026-11', '2026-12-10', '2026-12-10'),
               P(RES, '2026-09', '2026-10-09', '2026-10-19'), P(RES, '2026-10', '2026-11-10', '2026-11-24'), P(RES, '2026-11', '2026-12-10', '2026-12-10')]
        lin = lambda i: f'#raLista .ra-linha[data-id="{i}"]'
        p = pagina('comercial-precificacao.html?aba=reajuste', REAJ.SEMEAR, com_boletos(REA), ate='#raLista .ra-linha', altura=1000)
        p.click('#raFocos [data-foco="todas"]')
        pg = lambda i: p.evaluate("s => { const e = document.querySelector(s + ' .ra-pg'); return e ? [e.className, e.textContent] : null; }", lin(i))
        ok([pg(i) for i in (PAD, OFI, RES)] == [['ra-pg err', 'Deve 2 boletos, R$ 750,50'], ['ra-pg ok', 'Paga em dia'], ['ra-pg warn', 'Atrasou 2 de 3 boletos, 12 dias em média']], 'na linha: quem deve (com o valor), quem paga em dia e quem atrasa: ' + str([pg(i) for i in (PAD, OFI, RES)]))
        ok(pg(REAJ.MER) is None, 'a empresa sem boleto no sistema fica sem o sinal')
        p.click(lin(PAD) + ' [data-det]'); espera(p, f"document.querySelectorAll('{lin(PAD)} [data-antes] .ra-ch').length > 0")
        antes = p.evaluate("s => [...document.querySelectorAll(s + ' [data-antes] .ra-ch')].map(c => [c.className, c.textContent, c.getAttribute('href')])", lin(PAD))
        ok(antes == [['ra-ch err', 'Deve 2 boletos', 'financeiro-boletos.html?competencia=2026-09']], 'o que ela deve, no Antes da conversa, com o caminho: ' + str(antes))
        p.click(lin(RES) + ' [data-det]')
        ok('Atrasou 2 de 3 boletos, 12 dias em média. Pago depois do vencimento, pelo Conta Azul, desde 09/2026: 09/2026, 10 dias e 10/2026, 14 dias.' in texto(p, lin(RES) + ' .ra-det'), 'e como quem atrasa paga, no Pra conversa')
        ok('boleto' not in p.input_value(lin(PAD) + ' [data-texto]'), 'e a mensagem pro cliente não fala disso')
        if FOTOS:
            p.evaluate("document.querySelector('.as-raiz') && (document.querySelector('.as-raiz').style.display = 'none')")
            p.locator(lin(PAD)).screenshot(path=str(pasta / 'paga-em-dia-reajuste.png'))
        # a lista da Carteira também lê os boletos (o honorário de hoje): a falha entra depois dela, só na leitura do Reajuste
        p = pagina('comercial-precificacao.html?aba=carteira', REAJ.SEMEAR, com_boletos(REA), ate='#ctVista tbody tr')
        p.evaluate("window.__mockErroTabela = { cobrancas_mensais: 'TypeError: Failed to fetch' }")
        p.click('#ctVistas [data-vista="reajuste"]'); p.wait_for_selector('#raLista .ra-linha')
        ok('Não consegui ler quem paga em dia (os boletos) agora.' in texto(p, '#raFalhaDom') and not p.query_selector('#raLista .ra-pg'), 'a leitura que falha é dita, e o resto da vista segue')
        p.evaluate('window.__mockErroTabela = null'); p.click('#raFalhaDom [data-tentar-leitura]')
        ok(espera(p, "!!document.querySelector('#raLista .ra-pg') && !document.getElementById('raFalhaDom').textContent"), 'e o Tentar de novo lê')
        p = pagina('comercial-precificacao.html?aba=carteira', REAJ.SEMEAR, com_boletos(REA), ate='#ctVista tbody tr')
        p.evaluate("window.__mockErroTabela = { cobrancas_mensais: 'column cobrancas_mensais.ca_situacao does not exist' }")
        p.click('#ctVistas [data-vista="reajuste"]'); p.wait_for_selector('#raLista .ra-linha')
        ok(not texto(p, '#raFalhaDom') and not p.query_selector('#raLista .ra-pg'), 'sem as colunas no banco, a vista de antes, sem aviso')

        print('5. a ficha')
        p = pagina('clientes/editar.html?id=c9', FICHA.SEMEAR, com_boletos([B('c9', '2026-10', '2026-11-10'), P('c9', '2026-11', '2026-12-10', '2026-12-10')]), ate='#rlFaixa:not([hidden]) .rl-lista')
        c = p.evaluate("() => { const e = document.querySelector('#rlFaixa [data-rl=\"boletos\"]'); return e && [e.className, e.textContent, e.getAttribute('href')]; }")
        ok(c == ['rl-chip rl-err', 'Deve 1 boleto', '../financeiro-boletos.html?competencia=2026-10'], f'o chip vermelho, com o caminho: {c}')
        if FOTOS: p.locator('#rlFaixa').screenshot(path=str(pasta / 'paga-em-dia-ficha.png'))
        p = pagina('clientes/editar.html?id=c9', FICHA.SEMEAR, com_boletos([P('c9', '2026-11', '2026-12-10', '2026-12-12')]), ate='#rlFaixa:not([hidden]) .rl-lista')
        ok(not p.query_selector('#rlFaixa [data-rl="boletos"]'), 'e em quem está em dia, nada')
        b.close()
    srv.shutdown()
    ok(not erros, 'nenhum erro de JavaScript' + ('' if not erros else ': ' + ' | '.join(erros[:4])))
    print('\n' + ('FALHOU: ' + str(falhas) + ' checagem(ns)' if falhas else 'tudo certo'))
    sys.exit(1 if falhas else 0)

if __name__ == '__main__':
    main()
