"""Teste do lote "Puxar dados da Receita" da Base mestre (clientes/index.html, 19/12/2026).
Sem login e sem banco: o mesmo mock do conferir.py, e a BrasilAPI é um dublê (page.route) com empresas inventadas.

    python tests/harness/clientes-receita.py

Confere:
  1. só as empresas PJ de hoje da carteira são consultadas: a de fora da carteira e a que saiu não vão à Receita;
  2. a empresa com o cadastro vazio ganha o nome fantasia, a data de abertura, o CNAE e o endereço (o CEP só com
     os dígitos), e o que já estava preenchido não muda;
  3. a empresa com o endereço de outra rua ganha o nome fantasia, mas não ganha nenhum pedaço do endereço da
     Receita, e o relatório avisa;
  4. a situação cadastral que não é ATIVA e o regime diferente viram aviso, sem gravar nada por isso;
  5. o que alguém preenche durante o lote não é sobrescrito (o lote lê a empresa de novo antes de gravar);
  6. a tela não dá erro de JavaScript;
  7. os sócios de uma vez (22/12/2026): das sociedades da carteira sem ninguém em Sócios, o lote junta o quadro da
     Receita e mostra no fim, tudo marcado — a que já tem sócio, o empresário individual e a de fora ficam de fora, e a
     sem quadro é dita no relatório —; nada entra antes do Incluir; o desmarcado não entra; a leitura e a gravação que
     falham deixam os marcados, com o porquê; quem ganhou sócio com a lista aberta fica de fora, dito; o clique duplo
     grava uma vez só; o nome com HTML é texto; o botão do filtro "sem os sócios" abre a janela, e a conta dele
     acompanha; e sem ler os sócios do cadastro, o lote segue sem eles, dizendo.
Termina com código 1 se alguma checagem falhar.
"""
import sys, json, pathlib
sys.dont_write_bytecode = True
try: sys.stdout.reconfigure(encoding='utf-8')
except Exception: pass
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from conferir import montar_site, servir

# CNPJs inventados (só os 14 dígitos importam aqui), empresas e endereços inventados
BASE = {
    'nome_fantasia': '', 'data_inicio_atividade': '2015-03-02', 'descricao_situacao_cadastral': 'ATIVA',
    'natureza_juridica': 'Sociedade Empresária Limitada', 'capital_social': 10000, 'porte': 'MICRO EMPRESA',
    'cnae_fiscal': 4711302, 'cnae_fiscal_descricao': 'Supermercados', 'cnaes_secundarios': [],
    'opcao_pelo_simples': True, 'opcao_pelo_mei': False,
    'descricao_tipo_de_logradouro': 'RUA', 'logradouro': 'DAS FLORES INVENTADAS', 'numero': '120', 'complemento': '',
    'bairro': 'CENTRO', 'municipio': 'TRES COROAS', 'uf': 'RS', 'cep': '95660000',
}
RECEITA = {
    '10000000000101': {**BASE, 'nome_fantasia': 'LOJA VAZIA INVENTADA'},
    '20000000000102': {**BASE, 'nome_fantasia': 'LOJA DA OUTRA RUA'},
    '30000000000103': {**BASE, 'nome_fantasia': 'NOME DA RECEITA', 'descricao_situacao_cadastral': 'INAPTA',
                       'data_situacao_cadastral': '2024-05-10', 'opcao_pelo_simples': False},
    '40000000000104': {**BASE, 'nome_fantasia': 'FORA DA CARTEIRA'},
    '50000000000105': {**BASE, 'nome_fantasia': 'JA SAIU'},
}
VAZIO = {'tipo_pessoa': 'PJ', 'status': 'ativo', 'regime_tributario': 'Simples Nacional', 'cnae_principal': None, 'cnaes_secundarios': None,
         'natureza_juridica': None, 'capital_social': None, 'porte_empresa': None, 'nome_fantasia': None, 'data_abertura': None,
         'cep': None, 'logradouro': None, 'numero': None, 'complemento': None, 'bairro': None, 'cidade': None, 'uf': None}
CLIENTES = [
    {**VAZIO, 'id': 'r1', 'nome_principal': 'EMPRESA VAZIA INVENTADA LTDA', 'documento': '10000000000101'},
    {**VAZIO, 'id': 'r2', 'nome_principal': 'EMPRESA DA OUTRA RUA LTDA', 'documento': '20000000000102',
     'cidade': 'Três Coroas', 'uf': 'RS', 'logradouro': 'Avenida Principal Inventada', 'numero': '7'},
    {**VAZIO, 'id': 'r3', 'nome_principal': 'EMPRESA INAPTA INVENTADA LTDA', 'documento': '30000000000103',
     'nome_fantasia': 'NOME DO CADASTRO', 'cnae_principal': '4711-3/02 - Supermercados', 'cnaes_secundarios': ['1111-1/11 - X'],
     'natureza_juridica': 'EI', 'capital_social': 1, 'porte_empresa': 'ME', 'data_abertura': '2015-03-02',
     'cep': '95660000', 'logradouro': 'Rua das Flores Inventadas', 'numero': '120', 'complemento': 'casa', 'bairro': 'Centro', 'cidade': 'Três Coroas', 'uf': 'RS'},
    {**VAZIO, 'id': 'r4', 'nome_principal': 'EMPRESA FORA DA CARTEIRA LTDA', 'documento': '40000000000104'},
    {**VAZIO, 'id': 'r5', 'nome_principal': 'EMPRESA QUE JA SAIU LTDA', 'documento': '50000000000105'},
]
CARTEIRA = [
    {'cliente_id': 'r1', 'entrada': '2020-01-01', 'saida': None},
    {'cliente_id': 'r2', 'entrada': '2021-06-01', 'saida': '2099-12-31'},
    {'cliente_id': 'r3', 'entrada': '2019-02-01', 'saida': None},
    {'cliente_id': 'r5', 'entrada': '2018-01-01', 'saida': '2020-12-31'},
]

# 7. os sócios de uma vez: pessoas e empresas inventadas
def socio(nome, qual): return {'nome_socio': nome, 'qualificacao_socio': qual, 'cnpj_cpf_do_socio': '***456789**'}
LTDA = {**VAZIO, 'natureza_juridica': '206-2 - Sociedade Empresária Limitada'}
CLIENTES_S = [
    {**VAZIO, 'id': 's1', 'nome_principal': 'PADARIA INVENTADA LTDA', 'documento': '11000000000101'},
    {**LTDA, 'id': 's2', 'nome_principal': 'MERCADO INVENTADO LTDA', 'documento': '12000000000102'},
    {**LTDA, 'id': 's3', 'nome_principal': 'OFICINA COM SOCIO LTDA', 'documento': '13000000000103'},
    {**VAZIO, 'id': 's4', 'nome_principal': 'FULANO INVENTADO', 'documento': '14000000000104', 'natureza_juridica': '213-5 - Empresário (Individual)'},
    {**LTDA, 'id': 's5', 'nome_principal': 'LOJA SEM QUADRO LTDA', 'documento': '15000000000105'},
    {**LTDA, 'id': 's6', 'nome_principal': 'FORA DA CARTEIRA LTDA', 'documento': '16000000000106'},
]
CARTEIRA_S = [{'cliente_id': f's{i}', 'entrada': '2020-01-01', 'saida': None} for i in range(1, 6)]
SOCIOS_S = [{'id': 'so1', 'cliente_id': 's3', 'nome': 'JOSE DO CADASTRO', 'eh_administrador': True}]
RECEITA_S = {
    '11000000000101': {**BASE, 'qsa': [socio('MARIA INVENTADA DA SILVA', 'Sócio-Administrador'),
                                       socio('PEDRO <img src=x onerror="window.__xss=1"> INVENTADO', 'Sócio')]},
    '12000000000102': {**BASE, 'qsa': [socio('ANA  INVENTADA', 'Sócio-Administrador'), socio('Ana Inventada', 'Sócio')]},
    '13000000000103': {**BASE, 'qsa': [socio('JOSE DA RECEITA', 'Sócio-Administrador')]},
    '14000000000104': {**BASE, 'natureza_juridica': 'Empresário (Individual)', 'qsa': [socio('FULANO INVENTADO', 'Titular')]},
    '15000000000105': {**BASE, 'qsa': []},
}

falhas = 0
def ok(cond, msg):
    global falhas
    print(('  ✓ ' if cond else '  ✗ ') + msg)
    if not cond: falhas += 1

def os_socios(b, base):
    print('\n7. os sócios de uma vez')
    erros = []
    p = b.new_page(viewport={'width': 1400, 'height': 1000})
    p.on('pageerror', lambda e: erros.append(str(e)))
    p.add_init_script("(() => { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).startsWith('mr_tour_') ? 'ok' : g.call(this, k); }; })()")
    p.add_init_script("window.__rcvEsperaMs = 0;")
    def receita(route):
        cnpj = route.request.url.rstrip('/').split('/')[-1]
        route.fulfill(status=200 if cnpj in RECEITA_S else 404, body=json.dumps({'cnpj': cnpj, **RECEITA_S.get(cnpj, {})}), content_type='application/json')
    p.route('https://brasilapi.com.br/api/cnpj/v1/*', receita)
    p.goto(base + 'clientes/index.html'); p.wait_for_timeout(1200)
    p.evaluate("([cli, cart, soc]) => { window.__mockDb.clientes = cli; window.__mockDb.carteira_info = cart; window.__mockDb.socios = soc; }", [CLIENTES_S, CARTEIRA_S, SOCIOS_S])
    gravados = lambda: p.evaluate("window.__mockDb.socios.filter(s => s.id !== 'so1' && s.id !== 'so2')")
    rotulo = lambda: p.inner_text('#rcvIncluir')
    marcas = lambda: p.evaluate("() => [...document.querySelectorAll('#rcvSocios [data-soc]')].map(c => c.checked)")
    def rodar():
        p.click('#rcvAcao')
        p.wait_for_function("document.getElementById('rcvLog').textContent.includes('Concluído')", timeout=15000)

    ok(p.is_hidden('#rcvSocios') and p.is_hidden('#rcvIncluir'), 'antes do lote, nem a lista nem o Incluir')
    p.click('#btnReceita'); rodar()
    log = p.inner_text('#rcvLog')
    caixa = p.inner_text('#rcvSocios')
    ok('Os sócios de 2 empresas, pelo quadro da Receita' in caixa and 'PADARIA INVENTADA LTDA' in caixa and 'MERCADO INVENTADO LTDA' in caixa, 'as duas sociedades sem ninguém aparecem no fim')
    ok(all(x not in caixa for x in ('OFICINA COM SOCIO', 'FULANO INVENTADO', 'LOJA SEM QUADRO', 'FORA DA CARTEIRA')), 'a que já tem sócio, o empresário individual, a sem quadro e a de fora, não')
    ok('Sem ninguém no quadro de sócios da Receita: LOJA SEM QUADRO LTDA' in log, 'a sem quadro é dita no relatório')
    ok(marcas() == [True, True, True] and rotulo() == 'Incluir 3 sócios', f'todos marcados, e a Ana, repetida na Receita, uma vez só ({marcas()}, {rotulo()})')
    ok(not gravados(), 'nada foi gravado antes do Incluir')
    ok(p.evaluate("document.activeElement && document.activeElement.id") == 'rcvSocT', 'o foco vai pro título da lista')
    ok('<img src=x' in caixa and p.evaluate("window.__xss === undefined"), 'o nome com HTML aparece como texto')
    ok('456789' not in caixa, 'o CPF mascarado da Receita não aparece')
    ok('btn-ghost' in p.get_attribute('#rcvAcao', 'class') and 'btn-primary' not in p.get_attribute('#rcvAcao', 'class').split(), 'o Incluir vira o botão principal; o Rodar de novo, o discreto')

    # desmarcar
    for i in range(3): p.uncheck(f'#rcvSocios [data-soc] >> nth={i}')
    ok(rotulo() == 'Incluir os marcados' and p.is_disabled('#rcvIncluir'), 'sem nenhum marcado, o Incluir fica desligado')
    p.check('#rcvSocios [data-soc] >> nth=0')
    ok(rotulo() == 'Incluir 1 sócio' and not p.is_disabled('#rcvIncluir'), 'com um, "Incluir 1 sócio"')
    p.check('#rcvSocios [data-soc] >> nth=2')

    # a leitura que falha antes de gravar, e a gravação que falha
    p.evaluate("window.__mockErroTabela = { socios: 'TypeError: Failed to fetch' }")
    p.click('#rcvIncluir'); p.wait_for_selector('#rcvSocios [role=alert]')
    msg = p.inner_text('#rcvSocios [role=alert]')
    ok('Não consegui conferir o cadastro' in msg and 'Failed' not in msg and marcas() == [True, False, True] and not gravados(), f'sem conseguir conferir, nada entra, e os marcados ficam ({msg})')
    p.evaluate("(() => { let n = 0; window.__mockErroTabela = new Proxy({}, { get: (_, t) => t === 'socios' && n++ > 0 ? 'permission denied for table socios' : '' }); })()")
    p.click('#rcvIncluir'); p.wait_for_function("(document.querySelector('#rcvSocios [role=alert]') || {}).textContent && document.querySelector('#rcvSocios [role=alert]').textContent.includes('incluir:')")
    msg = p.inner_text('#rcvSocios [role=alert]')
    ok('Não consegui incluir' in msg and 'denied' not in msg and marcas() == [True, False, True] and rotulo() == 'Incluir 2 sócios' and not gravados(), f'a gravação que falha também ({msg})')
    ok(p.evaluate("document.activeElement && document.activeElement.id") == 'rcvIncluir', 'com o foco de volta no Incluir')

    # alguém pôs um sócio no mercado com a lista aberta, e o clique duplo com o banco lento
    p.evaluate("() => { window.__mockErroTabela = null; window.__mockDb.socios.push({ id: 'so2', cliente_id: 's2', nome: 'ANA PELA FICHA' }); window.__mockDelay = 250; }")
    p.dblclick('#rcvIncluir')
    p.wait_for_selector('#rcvSocFeito', timeout=5000)
    p.evaluate("window.__mockDelay = 0"); p.wait_for_timeout(300)
    feito = p.inner_text('#rcvSocFeito'); g = gravados()
    ok(len(g) == 1 and g[0]['cliente_id'] == 's1' and g[0]['nome'] == 'MARIA INVENTADA DA SILVA' and g[0]['qualificacao'] == 'Sócio-Administrador' and g[0]['eh_administrador'] is True,
       f'entra só a Maria, uma vez, com a qualificação e quem administra ({[x["nome"] for x in g]})')
    ok(sorted(set(g[0]) - {'id'}) == ['cliente_id', 'eh_administrador', 'nome', 'qualificacao'] if g else False, 'e só essas colunas: o CPF e a participação ficam pra ficha')
    ok('1 sócio incluído em 1 empresa.' in feito and 'já ganharam sócio no cadastro: MERCADO INVENTADO LTDA.' in feito, f'o aviso diz quem entrou e quem ficou de fora ({feito})')
    ok(p.is_hidden('#rcvIncluir') and p.evaluate("document.activeElement && document.activeElement.id") == 'rcvSocFeito', 'o Incluir sai, e o foco vai pro aviso')
    p.click('#rcvFechar')
    ok('is-open' not in p.get_attribute('#rcvOverlay', 'class'), 'e a janela fecha')

    # o filtro "sem os sócios": a conta de agora e o botão que abre a janela
    p.select_option('#filterCadastro', 'socios'); p.wait_for_selector('#cfResumo [data-cf-rcv]')
    resumo = p.inner_text('#cfResumo')
    ok('1 das 5 empresas da carteira sem os sócios' in resumo and 'de todas de uma vez' in resumo, f'o filtro conta só a que falta ({resumo[:70]}…)')
    p.click('#cfResumo [data-cf-rcv]')
    ok('is-open' in p.get_attribute('#rcvOverlay', 'class'), 'e o botão dele abre a janela do lote')

    # com o filtro aberto, o que entra pelo lote sai da conta
    p.evaluate("() => { window.__mockDb.socios = window.__mockDb.socios.filter(s => s.cliente_id !== 's1'); }")
    rodar()
    ok(p.is_hidden('#rcvSocFeito') if p.query_selector('#rcvSocFeito') else True, 'rodar de novo tira o aviso de antes')
    p.click('#rcvIncluir'); p.wait_for_selector('#rcvSocFeito')
    ok('2 sócios incluídos em 1 empresa.' in p.inner_text('#rcvSocFeito'), 'os dois da padaria entram')
    p.wait_for_function("document.getElementById('cfResumo').textContent.includes('1 das 5')")
    ok('PADARIA' not in p.inner_text('#tbody') and 'LOJA SEM QUADRO' in p.inner_text('#tbody'), 'e a lista do filtro acompanha')

    # sem ler os sócios do cadastro, o lote segue sem eles
    p.evaluate("window.__mockErroTabela = { socios: 'TypeError: Failed to fetch' }")
    rodar()
    ok('Não consegui ler os sócios do cadastro' in p.inner_text('#rcvLog') and p.is_hidden('#rcvSocios') and p.is_hidden('#rcvIncluir'), 'sem ler os sócios do cadastro, o lote segue sem eles e diz')
    p.evaluate("window.__mockErroTabela = null")
    ok(not erros, 'sem erro de JavaScript' + (f': {erros}' if erros else ''))
    p.close()

def main():
    from playwright.sync_api import sync_playwright
    montar_site()
    srv, porta = servir(); base = f'http://127.0.0.1:{porta}/'
    pedidos = []
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        erros = []
        p = b.new_page(viewport={'width': 1400, 'height': 1000})
        p.on('pageerror', lambda e: erros.append(str(e)))
        p.add_init_script("(() => { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).startsWith('mr_tour_') ? 'ok' : g.call(this, k); }; })()")
        p.add_init_script("window.__rcvEsperaMs = 0;")

        def receita(route):
            cnpj = route.request.url.rstrip('/').split('/')[-1]
            pedidos.append(cnpj)
            if cnpj == '10000000000101':
                # 5. enquanto o lote consulta a primeira, alguém preenche o nome fantasia dela na ficha
                p.evaluate("() => { const c = window.__mockDb.clientes.find(x => x.id === 'r1'); if (c) c.nome_fantasia = 'NOME DIGITADO NA FICHA'; }")
            dados = RECEITA.get(cnpj)
            if dados is None: route.fulfill(status=404, body='{}', content_type='application/json')
            else: route.fulfill(status=200, body=json.dumps({'cnpj': cnpj, **dados}), content_type='application/json')
        p.route('https://brasilapi.com.br/api/cnpj/v1/*', receita)

        p.goto(base + 'clientes/index.html'); p.wait_for_timeout(1200)
        p.evaluate("([cli, cart]) => { window.__mockDb.clientes = cli; window.__mockDb.carteira_info = cart; }", [CLIENTES, CARTEIRA])

        p.click('#btnReceita')
        p.click('#rcvAcao')
        p.wait_for_function("document.getElementById('rcvLog').textContent.includes('Concluído')", timeout=15000)
        log = p.inner_text('#rcvLog')
        print('  · relatório:\n    ' + log.replace('\n', '\n    '))
        db = {c['id']: c for c in p.evaluate("window.__mockDb.clientes")}

        # 1. só a carteira de hoje
        ok(sorted(pedidos) == ['10000000000101', '20000000000102', '30000000000103'], f'só as 3 empresas da carteira foram à Receita ({", ".join(sorted(pedidos))})')
        ok(p.inner_text('#rcvCont') == '3/3', f'o contador diz 3/3 ({p.inner_text("#rcvCont")})')
        ok(db['r4'].get('cnae_principal') is None and db['r5'].get('cnae_principal') is None, 'a de fora da carteira e a que saiu ficam como estavam')

        # 2. o cadastro vazio
        r1 = db['r1']
        ok(r1.get('cep') == '95660000' and r1.get('logradouro') == 'RUA DAS FLORES INVENTADAS' and r1.get('cidade') == 'TRES COROAS' and r1.get('uf') == 'RS',
           'a empresa vazia ganha o endereço (o CEP só com os dígitos)')
        ok(r1.get('data_abertura') == '2015-03-02' and r1.get('cnae_principal', '').startswith('4711-3/02') and r1.get('porte_empresa') == 'ME',
           'e a data de abertura, o CNAE e o porte')
        # 5. o nome fantasia digitado durante o lote fica
        ok(r1.get('nome_fantasia') == 'NOME DIGITADO NA FICHA', f'o nome fantasia digitado durante o lote não foi sobrescrito ({r1.get("nome_fantasia")})')

        # 3. outra rua
        r2 = db['r2']
        ok(r2.get('nome_fantasia') == 'LOJA DA OUTRA RUA', 'a empresa da outra rua ganha o nome fantasia')
        ok(r2.get('cep') is None and r2.get('bairro') is None and r2.get('logradouro') == 'Avenida Principal Inventada', 'e nenhum pedaço do endereço da Receita')
        ok('a rua do cadastro é outra' in log, 'o relatório avisa que a rua é outra')

        # 4. os avisos
        r3 = db['r3']
        ok(r3.get('nome_fantasia') == 'NOME DO CADASTRO' and r3.get('complemento') == 'casa', 'a empresa completa não muda nada')
        ok('INAPTA desde 10/05/2024' in log and 'não é optante pelo Simples' in log, 'a situação INAPTA e o regime diferente viram aviso')
        ok(p.inner_text('#rcvAviso') == '2', f'2 empresas com aviso ({p.inner_text("#rcvAviso")})')

        ok(not erros, 'sem erro de JavaScript' + (f': {erros}' if erros else ''))
        p.close()
        os_socios(b, base)
        b.close()
    srv.shutdown()
    print('\n' + ('Tudo certo.' if not falhas else f'{falhas} FALHA(S)'))
    sys.exit(1 if falhas else 0)

if __name__ == '__main__':
    main()
