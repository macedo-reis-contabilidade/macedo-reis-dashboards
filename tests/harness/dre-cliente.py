"""
A DRE do cliente com os números do sistema (23/12/2026; contabil-dre.html, assets/js/dre-sistema.js, dre-resumo.js e
dre-relatorio.js) — sem login e sem banco (o mock do conferir.py, com empresas e números inventados). O relógio fica parado
em 23/12/2026.

    python tests/harness/dre-cliente.py [--fotos]

Confere:
  1. a lista com a carteira primeiro, e o ?cliente= que abre já na empresa;
  2. o Puxar do sistema: cada linha com a fonte e o valor, a média por mês e o total, o mês sozinho;
  3. na DRE, as linhas com a etiqueta da fonte, o período, o resumo ao lado (de cada R$ 100 e o ponto de equilíbrio) e o
     Desfazer; a etiqueta conta o que o número é;
  4. escrever por cima tira a etiqueta; o valor que não se entende fica marcado e não salva; o Enter e as setas andam;
  5. salvar e reabrir: as fontes voltam, e a etiqueta da DRE salva mostra o resultado;
  6. puxar outro período tira as linhas do de antes, dizendo quais; a que já tem outro número digitado vem desmarcada;
  7. trocar de cliente, abrir outra ou começar uma nova com número não salvo pergunta antes, e sair da tela também;
  8. o relatório: o resumo na primeira folha e a DRE na segunda, com as notas de onde vieram os números;
  9. a leitura que falha vira o aviso com o "Tentar de novo", nunca zero;
 10. a janela cabe na tela (1366 × 620 e 390 × 700), a página não rola de lado, e o nome com HTML sai como texto;
e nenhum erro de JavaScript.
Termina com código 1 se alguma checagem falhar. Pré-requisito: pip install playwright e python -m playwright install chromium
"""
import sys, pathlib, json, time
sys.dont_write_bytecode = True
try: sys.stdout.reconfigure(encoding='utf-8')
except Exception: pass
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from conferir import montar_site, servir, FOTOS

AGORA = '2026-12-23T12:00:00-03:00'
MESES = [f'2026-{m:02d}' for m in range(1, 12)]
def mes(cod, cli, ym, **x):
    base = {'codigo': cod, 'cliente_id': cli, 'competencia': ym, 'receita_mercadorias': 0, 'receita_servicos': 0, 'devolucoes': 0, 'compras': 0, 'servicos_tomados': 0, 'ativo_e_consumo': 0, 'salarios': 0,
            'decimo_terceiro': 0, 'pro_labore_valor': 0, 'fgts': 0, 'inss_empresa': 0, 'inss_rat': 0, 'inss_terceiros': 0, 'icms_saidas': None, 'icms_compras': None, 'pis_apurado': None, 'cofins_apurada': None,
            'pis_cofins_a_recolher': None, 'irpj_apurado': None, 'csll_apurada': None, 'apuracao_trimestral': None, **x}
    base['receita_bruta'] = base['receita_mercadorias'] + base['receita_servicos'] - base['devolucoes']; base['receita_simples'] = base['receita_bruta']
    return base
def das(ym, v):
    venc = f'2026-{int(ym[5:]) + 1:02d}-20'
    return {'cliente_id': 'c1', 'numero_documento': 'd' + ym, 'tipo_codigo': '9', 'tipo': 'DAS', 'referencia': None, 'periodo_apuracao': ym + '-01', 'vencimento': venc, 'arrecadado_em': venc,
            'receita_codigo': None, 'receita': None, 'valor_total': v, 'valor_principal': v, 'valor_multa': 0, 'valor_juros': 0, 'saldo_total': None, 'partes': []}
# por mês: venda 40.000, compras 22.000, folha 5.000 + 400 de FGTS, pró-labore 1.621, DAS 2.400 (o de novembro ainda não foi lido:
# 6% da venda, a média) e o honorário de 600 (de janeiro a abril sem boleto no sistema)
DADOS = {
    'dominio_mensal': [mes(41, 'c1', ym, receita_mercadorias=40000, compras=22000, salarios=5000, fgts=400, pro_labore_valor=1621, servicos_tomados=250) for ym in MESES]
                    + [mes(42, 'c2', ym, receita_servicos=9000, pro_labore_valor=2000, inss_empresa=400) for ym in MESES[8:]],
    'receita_pagamentos': [das(ym, 2400) for ym in MESES[:-1]],
    'receita_empresas': [{'cliente_id': 'c1', 'pagamentos_desde': '2025-01-01', 'pagamentos_ate': '2026-11-24'}],
    'cobrancas_mensais': [{'id': 'b' + ym, 'cliente_id': 'c1', 'competencia': ym, 'valor': 600, 'itens_extras': [], 'status': 'enviado', 'vencimento': '2026-12-10'} for ym in MESES[4:]],
    'carteira_info': [{'cliente_id': 'c1', 'entrada': '2020-02-01', 'saida': None}, {'cliente_id': 'c2', 'entrada': '2026-05-04', 'saida': None}],
    'dre_simples': [], 'das_em_aberto': [],
}
SEMEAR = """
(() => {
  let db;
  Object.defineProperty(window, '__mockDb', { configurable: true, get() { return db; }, set(v) {
    db = v;
    const extra = %s;
    Object.keys(extra).forEach(k => { v[k] = JSON.parse(JSON.stringify(extra[k])); });
    Object.assign(v.clientes.find(c => c.id === 'c1'), { documento: '11222333000181', regime_tributario: 'Simples Nacional', status: 'ativo' });
    Object.assign(v.clientes.find(c => c.id === 'c2'), { documento: '44555666000199', regime_tributario: 'Isento', status: 'ativo' });
    v.clientes.push({ id: 'c3', nome_principal: 'ZÍPER <img src=x onerror=alert(1)> LTDA', documento: '77888999000111', tipo_pessoa: 'PJ', regime_tributario: 'Simples Nacional', status: 'ativo' });
  } });
  window.__dialogosDoNavegador = false;
  window.__mockAntesDeInserir = (tabela, l) => { if (tabela === 'dre_simples') l.criado_em = '2026-12-23T15:00:00Z'; };   // o banco põe a hora
})();
""" % json.dumps(DADOS)
TOUR = "(() => { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).startsWith('mr_tour_') ? 'ok' : g.call(this, k); }; })()"

falhas = 0
def ok(cond, msg):
    global falhas
    print(('  ✓ ' if cond else '  ✗ ') + msg)
    if not cond: falhas += 1
def junta(t): return ' '.join(str(t or '').replace('\xa0', ' ').split())

def main():
    from playwright.sync_api import sync_playwright
    montar_site()
    srv, porta = servir(); base = f'http://127.0.0.1:{porta}/'
    erros = []
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        def pagina(largura=1366, altura=900, tema=None, antes=''):
            cx = b.new_context(viewport={'width': largura, 'height': altura}, timezone_id='America/Sao_Paulo')
            p = cx.new_page(); p.on('pageerror', lambda e: erros.append(str(e)))
            p.add_init_script(TOUR); p.add_init_script(SEMEAR)
            if tema: p.add_init_script(f"localStorage.setItem('mr_tema', '{tema}')")
            if antes: p.add_init_script(antes)
            p.clock.set_fixed_time(AGORA)
            return p
        def abrir(p, extra=''):
            p.goto(base + 'contabil-dre.html' + extra)
            p.wait_for_function("() => document.documentElement.style.visibility === 'visible' && document.querySelectorAll('#selCliente option').length > 1", timeout=10000)
        def puxar(p):
            p.click('#btnPuxar'); p.wait_for_selector('#dpsCorpo .dps-l, #dpsCorpo .dps-quem, #dpsCorpo .leitura-falha', timeout=8000)
        def linhas(p): return p.evaluate("() => [...document.querySelectorAll('#dpsCorpo .dps-l')].map(l => [l.querySelector('b').textContent, l.querySelector('.dps-v').textContent.replace(/\\u00a0/g, ' '), l.querySelector('input').checked])")
        campo = lambda p, nome: p.locator(f'.dre-in[aria-label="Valor de {nome}"]')
        def fonte(p, nome): return p.evaluate("n => { const i = document.querySelector('.dre-in[aria-label=\"Valor de ' + n + '\"]'), f = i && i.closest('tr').querySelector('.dre-fonte'); return f ? f.textContent : null; }", nome)
        dialogo = 'dialog[open]'
        # com o relógio parado, o clique do mouse cai sempre dentro da guarda do clique duplo (dialogos.js): a resposta vai sem ele
        def responder(p, rotulo): p.locator(f'{dialogo} button', has_text=rotulo).evaluate('b => b.click()'); p.wait_for_selector(dialogo, state='detached', timeout=5000); p.wait_for_timeout(100)

        # a resposta chega na tela um instante depois de a pergunta fechar (com a máquina cheia, mais de 0,1 s)
        def quando(p, cond, s=5):
            fim = time.time() + s
            while not cond():
                if time.time() > fim: return False
                p.wait_for_timeout(50)
            return True

        print('1. A lista de clientes')
        p = pagina(); abrir(p)
        g = p.evaluate("() => [...document.querySelectorAll('#selCliente optgroup')].map(o => [o.label, o.children.length])")
        ok(g[0] == ['Na carteira hoje', 2] and g[1][0] == 'Fora da carteira' and g[1][1] >= 1, f'a carteira primeiro ({g})')
        ok(p.is_hidden('#dreResumo'), 'sem número, sem o resumo')
        p.click('#btnPuxar'); p.wait_for_selector(dialogo, timeout=5000)
        ok('Selecione o cliente.' in junta(p.inner_text(dialogo)), 'puxar sem cliente pede o cliente'); p.keyboard.press('Escape')
        abrir(p, '?cliente=c1')
        ok(p.input_value('#selCliente') == 'c1', 'o ?cliente= abre já na empresa')

        print('2. Puxar do sistema')
        puxar(p)
        ls = linhas(p)
        ok(ls == [['C/ NOTAS', 'R$ 40.000,00', True], ['C.M.V', 'R$ 22.000,00', True], ['SIMPLES NACIONAL (DAS)', 'R$ 2.400,00', True], ['SALÁRIOS', 'R$ 5.000,00', True], ['FGTS', 'R$ 400,00', True],
                  ['PRÓ-LABORE', 'R$ 1.621,00', True], ['HONORÁRIOS', 'R$ 600,00', True]], f'a média por mês do ano, linha a linha ({ls})')
        t = junta(p.inner_text('#dpsCorpo'))
        ok('Receita: a guia de cada mês, sem a multa e os juros; novembro de 2026 estimado em 6% da venda' in t and 'Boletos: os boletos do escritório; janeiro a abril de 2026 pela mensalidade' in t, 'cada uma com a fonte e o que ela é')
        ok('R$ 250,00 de serviços de terceiros por mês' in t, 'o que não tem linha vira pergunta pro cliente')
        ok(p.input_value('#dpsPeriodo') == 'ano' and p.inner_text('#dpsPor') == 'Pôr na DRE (7)', 'o período do ano, e o botão diz quantas')
        p.click('#dpsModo [data-media="0"]')
        ok(linhas(p)[0][1] == 'R$ 440.000,00' and p.get_attribute('#dpsModo [data-media="0"]', 'aria-pressed') == 'true', 'o total do período')
        p.select_option('#dpsPeriodo', '2026-10')
        ok(linhas(p)[0][1] == 'R$ 40.000,00' and p.is_hidden('#dpsModo') and 'estimado' not in junta(p.inner_text('#dpsCorpo')), 'um mês só: sem a média, e nada estimado')
        p.select_option('#dpsPeriodo', 'ano'); p.click('#dpsModo [data-media="1"]')
        p.keyboard.press('Escape'); p.wait_for_timeout(100)
        ok(not p.is_visible('#ovPuxar') and p.evaluate("document.activeElement.id") == 'btnPuxar', 'o Esc fecha, e o foco volta pro botão')

        print('3. Na DRE')
        puxar(p); p.click('#dpsPor'); p.wait_for_timeout(150)
        ok(campo(p, 'C/ NOTAS').input_value() == '40.000,00' and campo(p, 'SIMPLES NACIONAL (DAS)').input_value() == '2.400,00', 'os valores entram')
        ok([fonte(p, 'C/ NOTAS'), fonte(p, 'SIMPLES NACIONAL (DAS)'), fonte(p, 'HONORÁRIOS'), fonte(p, 'ENERGIA')] == ['Domínio', 'Receita · estimado', 'Boletos · estimado', None], 'com a etiqueta de onde vieram')
        ok(p.input_value('#inPeriodo') == 'Janeiro a novembro de 2026 (média por mês)', f'o período ({p.input_value("#inPeriodo")!r})')
        r = junta(p.inner_text('#dreResumo'))
        ok('De cada R$ 100,00 vendidos, sobram R$ 19,95.' in r and 'Mercadoria vendida R$ 55,00' in r and 'Resultado R$ 19,95' in r, f'o resumo ao lado ({r[:160]})')
        ok('Ponto de equilíbrio: R$ 19.541' in r and 'R$ 20.459 acima desse ponto' in r, 'o ponto de equilíbrio: 7.621 de custos fixos ÷ 39% de margem')
        ok(junta(p.inner_text('#v_resultado')) == 'R$ 7.979,00', 'o resultado')
        p.click('.dre-fonte >> nth=1'); p.wait_for_selector(dialogo, timeout=5000)
        ok('C.M.V: R$ 22.000,00, do Domínio. As compras do período: o estoque o sistema não tem.' in junta(p.inner_text(dialogo)), 'a etiqueta conta o que o número é'); p.keyboard.press('Escape')
        if '--fotos' in sys.argv: FOTOS.mkdir(parents=True, exist_ok=True); p.screenshot(path=str(FOTOS / 'dre-cliente.png'))
        ok('7 linhas do sistema' in junta(p.inner_text('#drePuxou')), 'o aviso diz quantas vieram')
        p.click('#dreDesfazer')
        ok(campo(p, 'C/ NOTAS').input_value() == '' and campo(p, 'SIMPLES NACIONAL (DAS)').count() == 0 and p.input_value('#inPeriodo') == '', 'o Desfazer volta a DRE de antes')

        print('4. Digitar')
        puxar(p); p.click('#dpsPor'); p.wait_for_timeout(100)
        campo(p, 'SALÁRIOS').fill('R$ 5.500'); campo(p, 'SALÁRIOS').press('Tab')
        ok(campo(p, 'SALÁRIOS').input_value() == '5.500,00' and fonte(p, 'SALÁRIOS') is None and junta(p.inner_text('#v_resultado')) == 'R$ 7.479,00', 'escrever por cima tira a etiqueta e refaz a conta')
        campo(p, 'ENERGIA').fill('trezentos')
        ok(campo(p, 'ENERGIA').get_attribute('aria-invalid') == 'true' and junta(p.inner_text('#v_desp_adm')) == 'R$ 600,00', 'o que não é um valor fica marcado e não entra na conta')
        p.click('#btnSalvar'); p.wait_for_selector(dialogo, timeout=5000)
        ok('Há um valor que não consegui ler' in junta(p.inner_text(dialogo)) and p.evaluate("window.__mockDb.dre_simples.length") == 0, 'e não salva assim'); p.keyboard.press('Escape'); p.wait_for_timeout(100)
        campo(p, 'ENERGIA').fill('300,5'); campo(p, 'ENERGIA').press('Enter')
        ok(p.evaluate("document.activeElement.getAttribute('aria-label')") == 'Valor de ÁGUA' and campo(p, 'ENERGIA').input_value() == '300,50', 'o Enter vai pro valor de baixo')
        p.keyboard.press('ArrowUp')
        ok(p.evaluate("document.activeElement.getAttribute('aria-label')") == 'Valor de ENERGIA', 'e a seta pra cima, pro de cima')
        p.click('[data-add="desp_adm"]'); p.keyboard.type('ALUGUEL'); p.keyboard.press('Enter'); p.keyboard.type('1500')
        ok(junta(p.inner_text('#v_desp_adm')) == 'R$ 2.400,50', 'a linha nova: o nome, o Enter e o valor')

        print('5. Salvar e reabrir')
        p.click('#btnSalvar'); p.wait_for_function("() => window.__mockDb.dre_simples.length === 1 && document.querySelector('#salvos button')", timeout=5000)
        d = p.evaluate("() => window.__mockDb.dre_simples[0]")
        das_ = d['valores']['grupos']['desp_var'][0]
        ok(das_ == {'nome': 'SIMPLES NACIONAL (DAS)', 'extra': True, 'valor': 2400, 'de': 'Receita', 'obs': 'a guia de cada mês, sem a multa e os juros; novembro de 2026 estimado em 6% da venda', 'est': True}, f'a linha guarda de onde veio ({das_})')
        ok(d['cliente_id'] == 'c1' and d['valores']['versao'] == 2 and d['valores']['grupos']['equipe'][0] == {'nome': 'SALÁRIOS', 'valor': 5500}, 'e a digitada, só o valor')
        ok('R$ 5.678,50 · 23/12/2026' in junta(p.inner_text('#salvos')), f'a salva mostra o resultado, não zero ({junta(p.inner_text("#salvos"))})')
        abrir(p, '?cliente=c1')
        # a tela nova parte de um banco de mentira novo: a DRE salva volta com ela
        p.evaluate("d => { window.__mockDb.dre_simples.push(d); }", d); p.select_option('#selCliente', 'c2'); p.select_option('#selCliente', 'c1')
        p.wait_for_selector('#salvos button', timeout=5000); p.click('#salvos button'); p.wait_for_timeout(150)
        ok(campo(p, 'C/ NOTAS').input_value() == '40.000,00' and fonte(p, 'SIMPLES NACIONAL (DAS)') == 'Receita · estimado' and fonte(p, 'SALÁRIOS') is None and campo(p, 'ALUGUEL').input_value() == '1.500,00', 'reaberta, com as fontes')

        print('6. Puxar outro período')
        puxar(p); p.select_option('#dpsPeriodo', '2026-10')
        ls = linhas(p); t = junta(p.inner_text('#dpsCorpo'))
        ok(['SALÁRIOS', 'R$ 5.000,00', False] in ls and 'Na DRE hoje: R$ 5.500,00, digitado. Marque pra trocar.' in t, 'a que já tem outro número digitado vem desmarcada')
        p.evaluate("() => { window.__mockDb.receita_pagamentos = []; window.__mockDb.cobrancas_mensais = []; }")
        p.keyboard.press('Escape'); puxar(p); p.select_option('#dpsPeriodo', '2026-10')
        ok('Da puxada de antes, saem da DRE: SIMPLES NACIONAL (DAS) (R$ 2.400,00), HONORÁRIOS (R$ 600,00).' in junta(p.inner_text('#dpsCorpo')), 'as de outro período saem, e a janela diz quais')
        p.click('#dpsPor'); p.wait_for_timeout(100)
        ok(campo(p, 'SIMPLES NACIONAL (DAS)').count() == 0 and campo(p, 'HONORÁRIOS').input_value() == '' and campo(p, 'ENERGIA').input_value() == '300,50' and p.input_value('#inPeriodo') == 'Outubro de 2026', 'e o digitado fica')

        print('7. O que não foi salvo')
        sai = "() => { const e = new Event('beforeunload', { cancelable: true }); window.dispatchEvent(e); return e.defaultPrevented; }"
        ok(p.evaluate(sai), 'sair da tela com número não salvo pergunta')
        p.select_option('#selCliente', 'c2'); p.wait_for_selector(dialogo, timeout=5000)
        t = junta(p.inner_text(dialogo))
        ok('COMÉRCIO MODELO ME' in t and 'não foram salvos' in t and 'Começar em branco' in t and 'Manter os números' in t, f'trocar de cliente pergunta o que fazer ({t[:150]})')
        responder(p, 'Voltar')
        ok(quando(p, lambda: p.input_value('#selCliente') == 'c1' and campo(p, 'ENERGIA').input_value() == '300,50'), 'o Voltar fica como estava')
        p.select_option('#selCliente', 'c2'); p.wait_for_selector(dialogo, timeout=5000); responder(p, 'Começar em branco')
        ok(quando(p, lambda: p.input_value('#selCliente') == 'c2' and campo(p, 'ENERGIA').input_value() == '' and p.input_value('#inPeriodo') == '' and not p.evaluate(sai)), 'começar em branco não leva os números de uma empresa pra outra')
        p.select_option('#selCliente', 'c1'); p.wait_for_selector('#salvos button', timeout=5000)
        campo(p, 'ENERGIA').fill('80'); p.click('#salvos button'); p.wait_for_selector(dialogo, timeout=5000)
        ok('Os números da tela não foram salvos.' in junta(p.inner_text(dialogo)), 'abrir uma salva por cima do que se digitou também pergunta')
        responder(p, 'Voltar')
        p.click('#btnNovo'); p.wait_for_selector(dialogo, timeout=5000); responder(p, 'Começar em branco')
        ok(quando(p, lambda: campo(p, 'ENERGIA').input_value() == ''), 'a Nova, também')

        print('8. O relatório')
        p.evaluate("d => { window.__mockDb.receita_pagamentos = d.g; window.__mockDb.cobrancas_mensais = d.b; }", {'g': DADOS['receita_pagamentos'], 'b': DADOS['cobrancas_mensais']})
        puxar(p); p.click('#dpsPor'); p.wait_for_timeout(100); campo(p, 'ENERGIA').fill('300')
        with p.expect_popup() as pop: p.click('#btnRelatorio')
        q = pop.value; q.wait_for_selector('.folha', timeout=5000)
        fs = [junta(x) for x in q.locator('.folha').all_inner_texts()]
        ok(len(fs) == 2 and 'O resultado em resumo' in fs[0] and 'De cada R$ 100,00 vendidos, sobram R$ 19,20.' in fs[0] and 'Ponto de equilíbrio' in fs[0], f'a primeira folha é o resumo ({fs[0][:200]})')
        ok('SIMPLES NACIONAL (DAS) * R$ 2.400,00' in fs[1] and 'ENERGIA R$ 300,00' in fs[1] and 'ÁGUA' not in fs[1], 'a segunda, a DRE, sem as linhas em branco')
        ok('Os valores das notas fiscais, da folha de pagamento, dos impostos e dos honorários contábeis são dos registros do escritório; os demais foram informados pelo cliente.' in fs[1]
           and 'O C.M.V. corresponde às compras do período: a variação do estoque não foi considerada.' in fs[1] and '* Inclui meses estimados' in fs[1], 'com as notas de onde vieram os números')
        pdf = q.pdf(prefer_css_page_size=True, print_background=True)
        ok(pdf.count(b'/Type /Page\n') + pdf.count(b'/Type /Page ') == 2 or pdf.count(b'/Type /Page') - pdf.count(b'/Type /Pages') == 2, 'no papel, duas folhas')
        if '--fotos' in sys.argv: q.set_viewport_size({'width': 900, 'height': 1200}); q.screenshot(path=str(FOTOS / 'dre-cliente-relatorio.png'), full_page=True)
        q.close()

        print('9. A leitura que falha')
        f = pagina(antes="window.__mockErroTabela = { dominio_mensal: 'fora do ar' };"); abrir(f, '?cliente=c1'); puxar(f)
        ok('Não consegui ler os números da empresa agora.' in junta(f.inner_text('#dpsCorpo')) and f.is_disabled('#dpsPor'), 'sem o Domínio, o aviso no lugar das linhas')
        f.evaluate("() => { window.__mockErroTabela = { receita_pagamentos: 'fora do ar' }; }"); f.click('#dpsCorpo [data-tentar-leitura]'); f.wait_for_selector('#dpsCorpo .dps-l', timeout=5000)
        t = junta(f.inner_text('#dpsCorpo'))
        ok('Não consegui ler as guias pagas agora: o que depende disso ficou de fora.' in t and 'SIMPLES NACIONAL' not in t and 'C/ NOTAS' in t, 'sem as guias, só o DAS e os parcelamentos ficam de fora, com o aviso')
        f.evaluate("() => { window.__mockErroTabela = {}; }"); f.click('#dpsReler'); f.wait_for_function("() => document.querySelectorAll('#dpsCorpo .dps-l').length === 7", timeout=5000)
        ok('SIMPLES NACIONAL (DAS)' in junta(f.inner_text('#dpsCorpo')), 'o Ler de novo traz tudo')
        f.keyboard.press('Escape')
        f.evaluate("() => { window.__mockErroTabela = { dre_simples: 'fora do ar' }; }"); f.select_option('#selCliente', 'c2'); f.wait_for_selector('#salvos .leitura-falha', timeout=5000)
        ok('Não consegui ler as DREs salvas agora.' in junta(f.inner_text('#salvos')), 'as salvas que não vieram também avisam')

        print('10. Na tela')
        for larg, alt, tema in ((1366, 620, 'escuro'), (390, 700, 'claro')):
            c = pagina(larg, alt, tema); abrir(c, '?cliente=c1'); puxar(c); c.wait_for_timeout(150)
            m = c.evaluate("""() => { const v = e => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight + 1 && r.left >= 0 && r.right <= innerWidth + 1; }, co = document.querySelector('#ovPuxar .fa-modal-body');
              const t = document.getElementById('dpsTitulo'), a = document.getElementById('dpsPor'), antes = v(t) && v(a); co.scrollTop = co.scrollHeight;
              const u = [...document.querySelectorAll('#dpsCorpo .dps-l')].pop().getBoundingClientRect(), pe = document.querySelector('#ovPuxar .fa-modal-foot').getBoundingClientRect();
              return { antes, depois: v(t) && v(a), fim: u.bottom <= pe.top + 1, lado: co.scrollWidth - co.clientWidth, pagina: document.documentElement.scrollWidth - innerWidth }; }""")
            ok(m['antes'] and m['depois'] and m['fim'] and m['lado'] <= 0 and m['pagina'] <= 0, f'{larg} × {alt}: o título e o botão à vista, o fim alcançável e nada de lado ({m})')
            if '--fotos' in sys.argv: c.screenshot(path=str(FOTOS / f'dre-cliente-janela-{larg}-{tema}.png'))
            c.click('#dpsPor'); c.wait_for_timeout(150)
            ok(c.evaluate('document.documentElement.scrollWidth - innerWidth') <= 0 and c.is_visible('#dreResumo'), f'{larg}: a DRE preenchida não faz a página rolar de lado')
            cortados = c.evaluate("() => [...document.querySelectorAll('.dre-nome')].filter(i => i.scrollWidth > i.clientWidth + 1 || i.scrollHeight > i.clientHeight + 1).map(i => i.value)")
            tabela = c.evaluate("() => { const w = document.querySelector('.dre-wrap'); return w.scrollWidth - w.clientWidth; }")
            ok(not cortados and tabela <= 0, f'{larg}: nenhum nome de conta cortado, e a tabela cabe ({cortados}, {tabela})')
            if '--fotos' in sys.argv: c.screenshot(path=str(FOTOS / f'dre-cliente-{larg}-{tema}.png'), full_page=True)
        z = pagina(); abrir(z, '?cliente=c3'); puxar(z)
        ok('ZÍPER <img src=x onerror=alert(1)> LTDA' in junta(z.inner_text('#dpsQuem')) and z.locator('#dpsQuem img').count() == 0, 'o nome com HTML sai como texto')
        ok('O Domínio não tem as notas nem a folha desta empresa.' in junta(z.inner_text('#dpsCorpo')) and z.is_disabled('#dpsPor'), 'a empresa sem números diz que não há')

        ok(not erros, f'nenhum erro de JavaScript ({erros[:3]})')
        b.close()
    srv.shutdown()
    print('\n' + ('Tudo certo.' if not falhas else f'{falhas} falha(s).'))
    sys.exit(1 if falhas else 0)

if __name__ == '__main__':
    main()
