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
  6. a tela não dá erro de JavaScript.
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

falhas = 0
def ok(cond, msg):
    global falhas
    print(('  ✓ ' if cond else '  ✗ ') + msg)
    if not cond: falhas += 1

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
        p.close(); b.close()
    srv.shutdown()
    print('\n' + ('Tudo certo.' if not falhas else f'{falhas} FALHA(S)'))
    sys.exit(1 if falhas else 0)

if __name__ == '__main__':
    main()
