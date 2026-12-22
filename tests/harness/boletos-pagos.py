"""
Os boletos pagos, pelo Conta Azul (financeiro-boletos.html e assets/js/boletos-pagos.js, 22/12/2026): o que o Conta Azul diz
de cada boleto, os cartões que filtram, quem está devendo e a grade aberta que acompanha o banco. Sem login e sem banco (o
mock do conferir.py, com empresas inventadas só neste teste; a função ca-vendas e as duas do banco são de mentira); o relógio
do navegador fica em 22/12/2026.

    python tests/harness/boletos-pagos.py            (--fotos grava as telas em .harness/fotos/)

Confere:
  1. o mês: a linha embaixo do status (pago, vencido, pagou parte, a vencer, fora, já pago antes de emitir, pago só aqui), os
     cartões com os valores, a barra do que entrou e o total sem o cancelado;
  2. os cartões filtram a lista, o seletor acompanha, "Empresas" mostra todas, e o filtro sem nada diz o quê;
  3. quem está devendo, de todos os meses: a que deve mais primeiro, e o mês abre o boleto dela;
  4. a tela aberta acompanha o banco: o pago aparece sozinho, com o recado; o que alguém digita fica, e a grade espera;
  5. gravar leva só o que mudou: o "Pago" que o banco pôs com a tela aberta não volta atrás;
  6. a empresa que tiraram do mês em outra tela sai desta, com o aviso;
  7. a conferência guarda quem é quem pelo CNPJ, e a tela lê de novo;
  7b. o sócio que abre a tela pede a comparação na hora, e o que mudou aparece; a equipe não a pede;
  8. sem o mês no endereço, abre no último com boletos; o mês sem nenhum tem o caminho pro último, e quem está devendo;
  9. sem as colunas no banco, a tela de antes;
  10. a leitura que falha não vira "ninguém deve";
  11. o celular: sem rolagem de lado;
  12. o card do Financeiro conta os a emitir de qualquer mês e, sem nenhum, os vencidos;
e nenhum erro de JavaScript. Termina com código 1 se alguma checagem falhar.
Pré-requisito: pip install playwright e python -m playwright install chromium
"""
import sys, json, pathlib
sys.dont_write_bytecode = True
try: sys.stdout.reconfigure(encoding='utf-8')
except Exception: pass
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from conferir import montar_site, servir

FOTOS = '--fotos' in sys.argv
CLI = [('pada', 'PADARIA PAO DE TESTE LTDA'), ('ofic', 'OFICINA <img src=x onerror="window.__furou=1"> LTDA'), ('merc', 'MERCADO DO TESTE LTDA'), ('sapa', 'SAPATARIA AMOSTRA LTDA'), ('graf', 'GRAFICA DE MENTIRA LTDA'),
       ('esto', 'ESTOFARIA AMOSTRA LTDA'), ('chav', 'CHAVEIRO INVENTADO LTDA'), ('floc', 'FLORICULTURA EXEMPLO LTDA'), ('canc', 'CANCELADA EXEMPLO LTDA')]
def B(k, comp='2026-11', venc='2026-12-10', valor=400, status='enviado', extras=(), **ca):
    r = {'id': f'b-{k}-{comp}', 'cliente_id': k, 'competencia': comp, 'valor': valor, 'vencimento': venc, 'canal': 'whatsapp', 'contato_envio': None, 'destino': None, 'responsavel': None, 'observacao': None,
         'status': status, 'itens_extras': list(extras), 'created_at': '2026-12-01T12:00:00Z', 'ca_situacao': None, 'ca_total': None, 'ca_falta': None, 'ca_vencimento': None, 'ca_pago_em': None, 'ca_status': None, 'ca_antes': None, 'ca_mudou_em': None}
    r.update(ca); return r
pago = lambda em, total=400: {'status': 'pago', 'ca_status': 'pago', 'ca_antes': 'enviado', 'ca_situacao': 'pago', 'ca_total': total, 'ca_pago_em': em}
aberto = lambda falta, total=400, venc='2026-12-10': {'ca_situacao': 'aberto', 'ca_total': total, 'ca_falta': falta, 'ca_vencimento': venc}
BOLETOS = [
    B('pada', **pago('2026-12-15')), B('ofic', valor=900, **aberto(900, 900, '2026-12-30')), B('merc', valor=500, extras=[{'descricao': 'Alteração', 'valor': 200}], **aberto(200, 700)),
    B('sapa', venc='2026-12-28', **aberto(400, venc='2026-12-28')), B('graf'), B('esto', status='a_emitir', ca_situacao='pago', ca_total=400, ca_pago_em='2026-12-09'),
    B('chav', valor=100, status='pago', **aberto(100, 100)), B('canc', valor=9999, status='cancelado', **aberto(9999, 9999)),
    B('pada', '2026-10', '2026-11-10', **pago('2026-11-10')), B('merc', '2026-10', '2026-11-10', **aberto(400, venc='2026-11-10')), B('merc', '2026-09', '2026-10-09', **aberto(350, venc='2026-10-09')),
    B('floc', '2026-10', '2026-11-10', valor=1000, **aberto(1000, 1000, '2026-11-10')),
]
SEMEAR = """
(() => {
  const T = %s;
  let db;
  Object.defineProperty(window, '__mockDb', { configurable: true, get() { return db; }, set(v) {
    db = v; Object.assign(v, JSON.parse(JSON.stringify(T)));
    if (window.__semColunas) v.cobrancas_mensais.forEach(r => Object.keys(r).filter(k => k.startsWith('ca_')).forEach(k => delete r[k]));
  } });
  window.__gravou = []; window.__chamou = []; window.__comemorou = [];   // __chamou: só as duas funções dos boletos
  window.addEventListener('mr:comemorar', e => window.__comemorou.push(e.detail.texto));
  window.__mockAntesDeMudar = (tabela, r, era, veio) => { if (tabela === 'cobrancas_mensais') window.__gravou.push(JSON.parse(JSON.stringify(veio))); };
  // a função ca-vendas (o que vence no mês, com a empresa achada pelo CNPJ) e as duas do banco
  window.__mockInvoke = async (nome, op) => ({ data: nome === 'ca-vendas' && op.body.modo === 'boletos' ? { meses: op.body.meses, soltas: [], em: '2026-12-22T12:00:00Z',
    itens: [{ parcela_id: 'pg1', cliente_id: 'graf', pessoa: 'NOME ANTIGO DA GRAFICA', valor: 400, vencimento: '2026-12-10', descricao: 'Venda 190', categorias: ['HONORÁRIOS MENSAIS'], competencia: '2026-11-30' },
      { parcela_id: 'pg2', cliente_id: null, pessoa: 'SEM CADASTRO', valor: 10, vencimento: '2026-12-10', descricao: 'Venda 191', categorias: [], competencia: '2026-11-30' }] } : null, error: null });
  window.__mockRpc = async (nome, args) => {
    if (/^(ca_ligar|boletos_)/.test(nome)) window.__chamou.push({ nome, args });
    if (nome === 'ca_ligar_documentos') { window.__ligada = true; return { data: 1, error: null }; }
    if (nome === 'boletos_seguir_conta_azul') {
      const g = db.cobrancas_mensais.find(r => r.id === 'b-graf-2026-11');
      if (window.__ligada && g) Object.assign(g, { ca_situacao: 'aberto', ca_total: 400, ca_falta: 400, ca_vencimento: '2026-12-10' });
      if (window.__acabouDePagar) Object.assign(db.cobrancas_mensais.find(r => r.id === 'b-sapa-2026-11'), { status: 'pago', ca_status: 'pago', ca_antes: 'enviado', ca_situacao: 'pago', ca_falta: null, ca_vencimento: null, ca_pago_em: '2026-12-21' });
      return { data: { ligadas: 0, mudaram: 1 }, error: null };
    }
    return { data: [], error: null };
  };
})();
""" % json.dumps({'clientes': [{'id': k, 'nome_principal': n, 'documento': None, 'regime_tributario': 'Simples Nacional'} for k, n in CLI], 'cobrancas_mensais': BOLETOS,
                  'cobrancas_config': [], 'carteira_info': [], 'configuracoes_escritorio': [], 'revisoes_honorario': [], 'ca_vendas_lancadas': []}, ensure_ascii=False)
TOUR = "(() => { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).startsWith('mr_tour_') ? 'ok' : g.call(this, k); }; })()"

falhas = 0
def ok(cond, msg):
    global falhas
    print(('  ✓ ' if cond else '  ✗ ') + msg)
    if not cond: falhas += 1

def main():
    from playwright.sync_api import sync_playwright
    montar_site()
    srv, porta = servir()
    base = f'http://127.0.0.1:{porta}/'
    erros = []
    pasta = pathlib.Path('.harness/fotos')
    if FOTOS: pasta.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        def pagina(largura=1366, altura=900, quem=None, espera=None, url='financeiro-boletos.html?competencia=2026-11', n=8, tema=None, antes=None):
            p = b.new_page(viewport={'width': largura, 'height': altura})
            p.on('pageerror', lambda e: erros.append(str(e)))
            p.clock.set_fixed_time('2026-12-22T13:00:00Z')
            p.add_init_script(TOUR)
            if antes: p.add_init_script(antes)
            p.add_init_script(SEMEAR)
            if quem: p.add_init_script(f"window.__mockEmail = '{quem}'")
            if espera: p.add_init_script(f'window.__boletosEsperaMs = {espera}')
            if tema: p.add_init_script(f"localStorage.setItem('mr_tema', '{tema}')")
            p.goto(base + url)
            p.wait_for_function(f"() => document.querySelectorAll('#tbody tr').length === {n} && (document.querySelector('#cards .fc-num') || getComputedStyle(document.getElementById('empty')).display === 'block') && document.documentElement.style.visibility === 'visible'", timeout=8000)
            return p
        def linhas(p): return {x['nome']: x for x in p.evaluate("""() => [...document.querySelectorAll('#tbody tr')].map(tr => { const pg = tr.querySelector('.bo-pg');
            return { nome: tr.querySelector('.bo-emp').firstChild.textContent, st: tr.querySelector('[data-f="status"]').value, pg: pg ? pg.textContent : '', tom: pg ? pg.className.replace('bo-pg bo-pg-', '') : '', dica: pg ? pg.title : '' }; })""")}
        def cards(p): return p.evaluate("() => [...document.querySelectorAll('#cards .fa-focus-card')].map(c => [c.querySelector('.fc-num').textContent, c.querySelector('.fc-lbl').textContent, c.getAttribute('aria-pressed')])")
        limpo = lambda t: t.replace('\u00a0', ' ')
        def campo(p, nome, f): return p.locator('#tbody tr', has=p.locator('.bo-emp', has_text=nome)).locator(f'[data-f="{f}"]')
        def no_banco(p, k, comp='2026-11'): return p.evaluate("([k, c]) => window.__mockDb.cobrancas_mensais.find(r => r.cliente_id === k && r.competencia === c) || null", [k, comp])
        def foto(p, nome):
            if FOTOS: p.evaluate("() => document.querySelector('.as-raiz')?.style.setProperty('display', 'none')"); p.screenshot(path=str(pasta / f'boletos-pagos-{nome}.png'))
        FISCAL = 'fiscal@macedoereis.com.br'

        print('1. O mês, pelo Conta Azul')
        p = pagina(quem=FISCAL); p.wait_for_selector('#devendo details', timeout=5000)
        l = linhas(p)
        esperado = {'PADARIA PAO DE TESTE LTDA': ('pago', 'pago em 15/12', 'pago'), 'OFICINA <img src=x onerror="window.__furou=1"> LTDA': ('enviado', 'vencido há 12 dias', 'vencido'),
                    'MERCADO DO TESTE LTDA': ('enviado', 'vencido há 12 dias, faltam R$ 200,00', 'vencido'), 'SAPATARIA AMOSTRA LTDA': ('enviado', '', ''), 'GRAFICA DE MENTIRA LTDA': ('enviado', 'fora do Conta Azul', 'fora'),
                    'ESTOFARIA AMOSTRA LTDA': ('a_emitir', 'já pago no Conta Azul', 'atencao'), 'CHAVEIRO INVENTADO LTDA': ('pago', 'em aberto no Conta Azul', 'atencao'), 'CANCELADA EXEMPLO LTDA': ('cancelado', '', '')}
        for nome, (st, pg, tom) in esperado.items():
            x = l.get(nome, {}); ok((x.get('st'), limpo(x.get('pg', '')), x.get('tom')) == (st, pg, tom), f'{nome[:26]}: {limpo(x.get("pg", "")) or "nada"!r}')
        ok(l['PADARIA PAO DE TESTE LTDA']['dica'] == 'Pago no Conta Azul em 15/12/2026, 5 dias depois do vencimento.', 'a dica diz quantos dias depois')
        ok('30/12/2026' in l['OFICINA <img src=x onerror="window.__furou=1"> LTDA']['dica'], 'e a data empurrada pra frente lá, que não tira o atraso')
        c = cards(p); ok([[n, limpo(r)] for n, r, _ in c] == [['8', 'Empresas · R$ 3.300,00'], ['1', 'A emitir'], ['0', 'Emitido'], ['4', 'Enviado'], ['2', 'Pago · R$ 500,00'], ['2', 'Vencidos · R$ 1.100,00']], f'os cartões: {[n + " " + limpo(r) for n, r, _ in c]}')
        ok(limpo(p.inner_text('#total')) == 'honorários R$ 3.100,00 + extras R$ 200,00 = R$ 3.300,00', 'o total do mês não soma o cancelado')
        ok(limpo(p.inner_text('.bo-anda')) == 'R$ 500,00 recebidos de R$ 3.300,00 · 1 a vencer, R$ 400,00 · 1 fora do Conta Azul', f'o que entrou ({limpo(p.inner_text(".bo-anda"))})')
        w = p.evaluate("() => [...document.querySelectorAll('.bo-barra i')].map(i => i.dataset.parte + ' ' + i.style.width)"); ok(w == ['pago 15.2%', 'vencido 33.3%'], f'a barra ({w})')
        ok(not p.evaluate('() => window.__furou'), 'o nome com HTML entra como texto')
        foto(p, 'mes')

        print('2. Os cartões filtram')
        p.click('#cards [data-foco="vencido"]')
        ok(sorted(linhas(p)) == ['MERCADO DO TESTE LTDA', 'OFICINA <img src=x onerror="window.__furou=1"> LTDA'] and p.input_value('#fStatus') == 'vencido', 'Vencidos: só os dois, e o seletor acompanha')
        ok(p.evaluate("() => document.activeElement.dataset.foco") == 'vencido' and [x[2] for x in cards(p)] == ['false'] * 5 + ['true'], 'o cartão fica marcado e com o foco')
        foto(p, 'vencidos')
        p.click('#cards [data-foco="vencido"]'); ok(len(linhas(p)) == 8, 'clicar de novo tira o filtro')
        p.click('#cards [data-foco="emitido"]'); ok(p.locator('#tbody tr').count() == 0 and 'Nenhum boleto com o status Emitido' in p.inner_text('#semFiltro') and p.is_hidden('#empty'), 'o filtro sem nada diz o quê')
        p.click('#semFiltro [data-vazio]'); ok(len(linhas(p)) == 8 and p.is_hidden('#semFiltro'), 'e mostra todos')
        p.fill('#busca', 'xyz'); ok('Nenhuma empresa com esse nome neste mês' in p.inner_text('#semFiltro'), 'a busca sem ninguém também')
        p.click('#cards [data-foco=""]'); ok(p.input_value('#busca') == '' and len(linhas(p)) == 8, 'o cartão das empresas limpa a busca e o filtro')
        p.select_option('#fStatus', 'pago'); ok(len(linhas(p)) == 2 and p.get_attribute('#cards [data-foco="pago"]', 'aria-pressed') == 'true', 'pelo seletor, o cartão acompanha'); p.select_option('#fStatus', '')

        print('3. Quem está devendo')
        ok(limpo(p.inner_text('#devendo summary')) == '5 boletos vencidos, de 3 empresas: R$ 2.850,00, contando todos os meses', f'a faixa ({limpo(p.inner_text("#devendo summary"))})')
        ok(not p.is_visible('.bo-dev-l'), 'recolhida')
        p.click('#devendo summary')
        d = p.evaluate("() => [...document.querySelectorAll('.bo-dev-l')].map(e => [e.querySelector('a').textContent, [...e.querySelectorAll('[data-mes]')].map(b => b.textContent).join(' '), e.querySelector('.bo-dev-d').textContent, e.querySelector('.bo-dev-v').textContent])")
        ok([[a, m, q, limpo(v)] for a, m, q, v in d] == [['FLORICULTURA EXEMPLO LTDA', '10/2026', 'há 42 dias', 'R$ 1.000,00'], ['MERCADO DO TESTE LTDA', '09/2026 10/2026 11/2026', 'há 74 dias', 'R$ 950,00'], ['OFICINA <img src=x onerror="window.__furou=1"> LTDA', '11/2026', 'há 12 dias', 'R$ 900,00']], f'a que deve mais primeiro, com os meses ({d})')
        ok(p.get_attribute('.bo-dev-l a', 'href') == 'clientes/editar.html?id=floc', 'o nome leva à ficha')
        foto(p, 'devendo')
        p.click('.bo-dev-l [data-mes="2026-09"]'); p.wait_for_function("() => document.querySelectorAll('#tbody tr').length === 1 && document.getElementById('comp').value === '2026-09'", timeout=5000)
        ok(list(linhas(p)) == ['MERCADO DO TESTE LTDA'] and p.input_value('#busca') == 'MERCADO DO TESTE LTDA', 'o mês abre o boleto dela')
        ok(p.evaluate("() => document.querySelector('#devendo details').open"), 'a lista segue aberta')
        p.click('.bo-dev-l [data-mes="2026-10"][data-cliente="floc"]'); p.wait_for_function("() => document.getElementById('comp').value === '2026-10' && document.querySelectorAll('#tbody tr').length === 1", timeout=5000)
        ok(list(linhas(p)) == ['FLORICULTURA EXEMPLO LTDA'], 'e o de outra, em outro mês')
        ok(p.evaluate('() => window.__chamou.length') == 0, 'com o login da equipe, nada de quem é quem é pedido')
        p.close()

        print('4. A tela aberta acompanha o banco')
        p = pagina(quem=FISCAL, espera=250); p.wait_for_selector('#devendo details')
        paga = "k => Object.assign(window.__mockDb.cobrancas_mensais.find(r => r.cliente_id === k && r.competencia === '2026-11'), { status: 'pago', ca_status: 'pago', ca_antes: 'enviado', ca_situacao: 'pago', ca_falta: null, ca_vencimento: null, ca_pago_em: '2026-12-22' })"
        p.evaluate(paga, 'merc'); p.wait_for_function("() => document.querySelector('#cards [data-foco=\"pago\"] .fc-num').textContent === '3'", timeout=4000)
        ok(linhas(p)['MERCADO DO TESTE LTDA']['pg'] == 'pago em 22/12', 'o que foi pago lá aparece sozinho')
        ok(p.inner_text('#msg') == 'MERCADO DO TESTE LTDA pagou, pelo Conta Azul.' and p.evaluate('() => window.__comemorou') == ['MERCADO DO TESTE LTDA pagou, pelo Conta Azul.'], f'com o recado ({p.inner_text("#msg")!r})')
        p.wait_for_function("() => /^4 boletos/.test(document.querySelector('#devendo summary').textContent)", timeout=4000); ok(True, 'e ela sai da lista de quem deve, no mês dela')
        obs = campo(p, 'SAPATARIA', 'observacao'); obs.click(); obs.type('liga ant')
        p.evaluate(paga, 'ofic'); p.wait_for_function("() => document.querySelector('#cards [data-foco=\"pago\"] .fc-num').textContent === '4'", timeout=4000)
        ok(p.evaluate("() => document.activeElement.dataset.f") == 'observacao' and obs.input_value() == 'liga ant' and campo(p, 'OFICINA', 'status').input_value() == 'enviado', 'com alguém digitando, os números mudam e a grade espera')
        obs.type('es'); p.click('h1'); p.wait_for_function("() => [...document.querySelectorAll('#tbody tr')].some(t => /OFICINA/.test(t.textContent) && t.querySelector('[data-f=\"status\"]').value === 'pago')", timeout=4000)
        ok(campo(p, 'SAPATARIA', 'observacao').input_value() == 'liga antes', 'ao sair do campo, a grade acompanha, com o que foi digitado')
        p.wait_for_function("() => window.__mockDb.cobrancas_mensais.find(r => r.id === 'b-sapa-2026-11').observacao === 'liga antes'", timeout=4000); ok(True, 'que foi gravado')
        n = p.evaluate("() => { window.__quadro = document.querySelector('#tbody tr'); return window.__comemorou.length; }"); p.wait_for_timeout(900)
        ok(p.evaluate("() => window.__quadro.isConnected") and p.evaluate('() => window.__comemorou.length') == n, 'sem novidade, nada se redesenha nem se repete')
        p.close()

        print('5. Gravar leva só o que mudou')
        p = pagina(quem=FISCAL); p.evaluate(paga, 'merc')
        campo(p, 'MERCADO', 'observacao').fill('combinou pra sexta'); campo(p, 'MERCADO', 'observacao').press('Tab')
        p.wait_for_function("() => /Salvo/.test(document.getElementById('msg').textContent)", timeout=4000)
        r = no_banco(p, 'merc'); ok(r['status'] == 'pago' and r['observacao'] == 'combinou pra sexta' and p.evaluate('() => window.__gravou') == [{'observacao': 'combinou pra sexta'}], f'o “Pago” do banco fica ({p.evaluate("() => window.__gravou")})')
        campo(p, 'SAPATARIA', 'status').select_option('emitido'); p.wait_for_function("() => window.__gravou.length === 2", timeout=4000)
        ok(p.evaluate('() => window.__gravou[1]') == {'status': 'emitido'} and p.inner_text('#cards [data-foco="emitido"] .fc-num') == '1', 'mudar o status manda o status')
        v = campo(p, 'MERCADO', 'valor'); v.fill('800'); v.press('Tab'); p.wait_for_function("() => window.__gravou.length === 3", timeout=4000)
        ok(p.evaluate('() => window.__gravou[2]') == {'valor': 600}, 'o valor é a mensalidade: o total digitado, menos os extras')
        o = campo(p, 'PADARIA', 'observacao'); o.type('x'); o.fill(''); o.press('Tab'); p.wait_for_timeout(1100)
        ok(p.evaluate('() => window.__gravou.length') == 3, 'o que voltou ao que era não grava nada')

        print('6. Tiraram do mês em outra tela')
        p.evaluate("() => { const l = window.__mockDb.cobrancas_mensais; l.splice(l.findIndex(r => r.id === 'b-graf-2026-11'), 1); }")
        campo(p, 'GRAFICA', 'observacao').fill('oi'); campo(p, 'GRAFICA', 'observacao').press('Tab')
        p.wait_for_function("() => /não está mais neste mês/.test(document.getElementById('msg').textContent)", timeout=4000)
        ok('GRAFICA DE MENTIRA LTDA' not in linhas(p) and no_banco(p, 'graf') is None, f'sai da grade, e não volta pro banco ({p.inner_text("#msg")!r})')
        p.close()

        print('7. A conferência guarda quem é quem')
        p = pagina(); p.wait_for_function("() => window.__chamou.some(c => c.nome === 'ca_ligar_documentos')", timeout=6000)
        ok(p.evaluate("() => window.__chamou.find(c => c.nome === 'ca_ligar_documentos').args") == {'p': [{'parcela_id': 'pg1', 'cliente_id': 'graf'}]}, 'só a parcela com a empresa achada, e só os ids')
        p.wait_for_function("() => [...document.querySelectorAll('#tbody tr')].some(t => /GRAFICA/.test(t.textContent) && /vencido há 12 dias/.test(t.textContent))", timeout=5000); ok(True, 'o boleto dela passa a acompanhar o Conta Azul, com a tela aberta')
        p.close()

        print('7b. A comparação na hora em que o sócio abre a tela')
        pedidas = lambda p: p.evaluate("() => window.__chamou.filter(c => c.nome === 'boletos_seguir_conta_azul').length")
        p = pagina(antes='window.__acabouDePagar = true')
        p.wait_for_function("() => /SAPATARIA AMOSTRA LTDA pagou, pelo Conta Azul/.test(document.getElementById('msg').textContent)", timeout=6000)
        x = linhas(p)['SAPATARIA AMOSTRA LTDA']; ok((x['st'], x['pg']) == ('pago', 'pago em 21/12'), f'o que acabou de entrar no Conta Azul aparece ao abrir ({x["st"]}, {x["pg"]!r})')
        p.wait_for_timeout(1200); n = pedidas(p)   # a que a conferência pede, depois de guardar quem é quem, também conta
        p.evaluate("() => document.dispatchEvent(new Event('visibilitychange'))"); p.wait_for_timeout(300); ok(pedidas(p) == n, 'voltar pra aba logo depois não pede de novo')
        p.clock.set_fixed_time('2026-12-22T13:11:00Z'); p.evaluate("() => document.dispatchEvent(new Event('visibilitychange'))"); p.wait_for_timeout(300); ok(pedidas(p) == n + 1, 'depois de 10 minutos, pede')
        p.close()
        p = pagina(quem=FISCAL, antes='window.__acabouDePagar = true'); p.wait_for_timeout(700)
        ok(pedidas(p) == 0 and linhas(p)['SAPATARIA AMOSTRA LTDA']['st'] == 'enviado', 'a equipe não pede: pra ela, vale a conferência de hora em hora'); p.close()
        p = pagina(antes='window.__semColunas = true'); p.wait_for_timeout(700); ok(pedidas(p) == 0, 'sem as colunas no banco, ninguém pede'); p.close()

        print('8. O mês ainda sem boletos')
        p = pagina(quem=FISCAL, url='financeiro-boletos.html'); ok(p.input_value('#comp') == '2026-11', 'sem o mês no endereço, abre no último com boletos')
        p.fill('#comp', '2026-12'); p.wait_for_selector('#emptyAtalho button', timeout=5000); ok(p.is_visible('#empty') and p.input_value('#comp') == '2026-12', 'e o mês escolhido à mão fica, mesmo vazio'); p.close()
        p = pagina(quem=FISCAL, url='financeiro-boletos.html?competencia=2026-12', n=0); p.wait_for_selector('#emptyAtalho button', timeout=5000)
        ok(p.locator('#cards .fa-focus-card').count() == 0, 'sem os cartões zerados')
        ok(p.is_visible('#empty') and p.inner_text('#emptyAtalho button') == 'Abrir 11/2026, o último com boletos', 'o caminho pro último mês')
        ok(p.locator('#devendo details').count() == 1 and p.locator('.bo-barra').count() == 0, 'quem está devendo segue à vista')
        foto(p, 'mes-vazio')
        p.click('#emptyAtalho button'); p.wait_for_function("() => document.querySelectorAll('#tbody tr').length === 8", timeout=5000)
        ok(p.input_value('#comp') == '2026-11' and p.is_hidden('#empty') and p.locator('#emptyAtalho button').count() == 0, 'um clique abre')
        p.close()

        print('9. Sem as colunas no banco')
        p = pagina(antes='window.__semColunas = true', espera=250); p.wait_for_timeout(900)
        ok([limpo(r) for _, r, _ in cards(p)] == ['Empresas', 'Total do mês · honorários R$ 3.100,00 + extras R$ 200,00', 'A emitir', 'Emitido', 'Enviado', 'Pago'], 'os cartões de antes')
        ok(p.locator('.bo-pg').count() == 0 and p.locator('.bo-barra').count() == 0 and p.locator('#devendo details').count() == 0 and p.evaluate('() => window.__chamou.length') == 0, 'sem a linha, a barra, a faixa e as funções')
        p.close()

        print('10. A leitura que falha')
        p = pagina(quem=FISCAL, espera=250); p.wait_for_selector('#devendo details')
        p.evaluate("() => { window.__mockErroTabela = { cobrancas_mensais: 'Failed to fetch' }; }"); p.wait_for_timeout(900)
        ok(p.locator('#devendo details').count() == 1 and p.locator('#tbody tr').count() == 8, 'o que estava na tela fica')
        p.evaluate("() => { window.__mockErroTabela = null; }"); p.evaluate(paga, 'merc'); p.wait_for_function("() => document.querySelector('#cards [data-foco=\"pago\"] .fc-num').textContent === '3'", timeout=4000); ok(True, 'e a volta seguinte lê')
        p.close()

        print('11. O celular')
        for largura in (390, 360):
            p = pagina(largura, 740, quem=FISCAL); p.wait_for_selector('#devendo details'); p.click('#devendo summary'); p.wait_for_timeout(200)
            ok(p.evaluate('() => document.documentElement.scrollWidth <= innerWidth'), f'{largura} px: a tela não rola de lado')
            m = p.evaluate("() => [...document.querySelectorAll('.bo-dev-l, .bo-dev-l > *, .fa-focus-card')].every(e => { const r = e.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth + 1 && e.scrollWidth <= e.clientWidth + 1 || getComputedStyle(e).display === 'inline'; })")
            ok(m, f'{largura} px: a lista de quem deve e os cartões cabem'); foto(p, f'celular-{largura}'); p.close()
        print('12. O card do Financeiro')
        p = pagina(quem=FISCAL)
        def selo():
            p.goto(base + 'financeiro.html'); p.wait_for_function("() => { const e = document.querySelector('.card-status[data-mod=\"financeiro-boletos.html\"]'); return e && !e.classList.contains('st-load'); }", timeout=6000)
            return p.inner_text('.card-status[data-mod="financeiro-boletos.html"]')
        t = selo(); ok(t == '1 a emitir', f'o a emitir é da competência passada ({t!r})')
        p.add_init_script("(() => { const d = Object.getOwnPropertyDescriptor(window, '__mockDb'); Object.defineProperty(window, '__mockDb', { configurable: true, get: d.get, set(v) { d.set(v); v.cobrancas_mensais.forEach(r => { if (r.status === 'a_emitir') r.status = 'enviado'; }); } }); })()")
        t = selo(); ok(t == '5 vencidos', f'sem nenhum a emitir, os vencidos ({t!r})')
        p.close()
        if FOTOS:
            p = pagina(tema='claro', quem=FISCAL); p.wait_for_selector('#devendo details'); p.click('#devendo summary'); foto(p, 'claro'); p.close()

        ok(not erros, f'nenhum erro de JavaScript ({erros[:3]})')
        b.close()
    srv.shutdown()
    print('\n' + (f'{falhas} falha(s).' if falhas else 'Tudo certo.'))
    return 1 if falhas else 0

if __name__ == '__main__':
    sys.exit(main())
