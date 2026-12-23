"""A empresa que é sócia de outra (23/12/2026, assets/js/socio-empresa.js): o lote "Puxar dados da Receita" da Base mestre
e os sócios da ficha. Sem login e sem banco (o mock do conferir.py) e com a BrasilAPI de mentira; pessoas, empresas e
CNPJs inventados.

    python tests/harness/socio-empresa.py [--fotos]

Confere:
  1. o lote: no fim, quem da carteira tem outra empresa no quadro da Receita (também quem já tem os sócios no cadastro),
     com o nome e o CNPJ da sócia, o e-BEF com o prazo e, só na do Simples, o "confira"; a de fora da carteira e a
     só com pessoas ficam de fora; o nome com HTML é texto; e nada disso grava nada;
  2. o Incluir leva o CNPJ da sócia empresa, e a pessoa segue sem documento; rodando de novo, o quadro das sócias volta
     (o foco vai nele, sem a lista de incluir) e não repete ninguém;
  3. a ficha: o aviso com o e-BEF (no Simples, também o impedimento), o "CNPJ" no lugar do "CPF"; sem empresa sócia, nada;
  4. o lápis: abrir e salvar mantém o CNPJ inteiro (até 23/12/2026, cortava em 11 números), o CNPJ com letras entra, e o
     documento pela metade não grava, com o porquê;
  5. o kit de boas-vindas não oferece a empresa como quem assina;
  6. no celular, nada passa da borda; nenhum erro de JavaScript.
Termina com código 1 se alguma checagem falhar. Com --fotos, grava as telas em .harness/fotos/socio-empresa-*.png.
Pré-requisito: pip install playwright e python -m playwright install chromium
"""
import sys, json, pathlib
sys.dont_write_bytecode = True
try: sys.stdout.reconfigure(encoding='utf-8')
except Exception: pass
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from conferir import montar_site, servir, FOTOS

QUARTA = '2026-12-23T10:00:00'
TOUR = "(() => { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).startsWith('mr_tour_') ? 'ok' : g.call(this, k); }; })()"
SOCIA = '11222333000181'

CHEIO = {'tipo_pessoa': 'PJ', 'status': 'ativo', 'email_principal': 'contato@teste.teste', 'telefone_principal': '51999990000', 'cep': '95660000', 'logradouro': 'RUA INVENTADA',
         'numero': '1', 'complemento': None, 'bairro': 'CENTRO', 'cidade': 'TRES COROAS', 'uf': 'RS', 'cnae_principal': '4712-1/00', 'cnaes_secundarios': '4711-3/02', 'natureza_juridica': '206-2 - Sociedade Empresária Limitada',
         'nome_fantasia': 'INVENTADA', 'data_abertura': '2020-01-10', 'capital_social': 10000, 'porte_empresa': 'ME', 'drive_folder_url': 'https://drive.google.com/drive/folders/teste', 'created_at': '2026-01-10T10:00:00Z'}
def C(id, nome, doc, regime): return {**CHEIO, 'id': id, 'nome_principal': nome, 'documento': doc, 'regime_tributario': regime}
DADOS = {
    'clientes': [C('e1', 'PADARIA INVENTADA LTDA', '11000000000101', 'Simples Nacional'), C('e2', 'OFICINA <i>INVENTADA</i> LTDA', '12000000000102', 'Lucro Presumido'),
                 C('e3', 'MERCADO SÓ DE GENTE LTDA', '13000000000103', 'Simples Nacional'), C('e4', 'FORA DA CARTEIRA LTDA', '14000000000104', 'Simples Nacional')],
    'carteira_info': [{'cliente_id': i, 'entrada': '2024-01-01', 'saida': None} for i in ('e1', 'e2', 'e3')] + [{'cliente_id': 'e4', 'entrada': '2023-01-01', 'saida': '2026-06-30'}],
    'socios': [{'id': 's1', 'cliente_id': 'e2', 'nome': 'PARTICIPAÇÕES INVENTADAS LTDA', 'cpf': SOCIA, 'participacao_percentual': 50, 'qualificacao': 'Sócio', 'eh_administrador': False},
               {'id': 's2', 'cliente_id': 'e2', 'nome': 'ZULMIRA INVENTADA', 'cpf': '00000000191', 'participacao_percentual': 50, 'qualificacao': 'Sócio-Administrador', 'eh_administrador': False},
               {'id': 's3', 'cliente_id': 'e3', 'nome': 'NOEMIA INVENTADA', 'cpf': None, 'participacao_percentual': 100, 'qualificacao': 'Sócio-Administrador', 'eh_administrador': True}],
    'vigia_achados': [], 'certificados_digitais': [], 'alvaras': [], 'receita_empresas': [], 'contabil_empresas': [], 'contabil_meses': [], 'transicao_empresas': [],
}
SEMEAR = """
(() => {
  const X = %s;
  let db;
  Object.defineProperty(window, '__mockDb', { configurable: true, get() { return db; }, set(v) { db = v;
    for (const [t, linhas] of Object.entries(X)) v[t] = linhas.map(l => JSON.parse(JSON.stringify(l)));
  } });
})();
""" % json.dumps(DADOS, ensure_ascii=False)

def pessoa(nome, qual): return {'nome_socio': nome, 'qualificacao_socio': qual, 'cnpj_cpf_do_socio': '***000001**', 'identificador_de_socio': 2}
def empresa(nome, cnpj): return {'nome_socio': nome, 'qualificacao_socio': 'Sócio', 'cnpj_cpf_do_socio': cnpj, 'identificador_de_socio': 1}
RECEITA = {'razao_social': 'X', 'descricao_situacao_cadastral': 'ATIVA', 'natureza_juridica': 'Sociedade Empresária Limitada', 'codigo_natureza_juridica': 2062}
QUADROS = {
    '11000000000101': [pessoa('DORIVALDO INVENTADO', 'Sócio-Administrador'), empresa('HOLDING <img src=x onerror="window.__xss=1"> LTDA', SOCIA)],
    '12000000000102': [pessoa('ZULMIRA INVENTADA', 'Sócio-Administrador'), empresa('PARTICIPAÇÕES INVENTADAS LTDA', SOCIA)],
    '13000000000103': [pessoa('NOEMIA INVENTADA', 'Sócio-Administrador')],
    '14000000000104': [empresa('NÃO PODE APARECER LTDA', SOCIA)],
}

falhas = 0
def ok(cond, msg):
    global falhas
    print(('  ✓ ' if cond else '  ✗ ') + msg)
    if not cond: falhas += 1

def main():
    from playwright.sync_api import sync_playwright
    fotos = '--fotos' in sys.argv
    montar_site()
    srv, porta = servir(); base = f'http://127.0.0.1:{porta}/'
    erros, pedidos, dialogos = [], [], []
    def foto(p, nome):
        if fotos: FOTOS.mkdir(parents=True, exist_ok=True); p.screenshot(path=str(FOTOS / f'socio-empresa-{nome}.png'))
    def brasilapi(route):
        cnpj = route.request.url.rstrip('/').split('/')[-1]; pedidos.append(cnpj)
        route.fulfill(status=200 if cnpj in QUADROS else 404, content_type='application/json', body=json.dumps({'cnpj': cnpj, **RECEITA, 'qsa': QUADROS.get(cnpj, [])}, ensure_ascii=False))
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        def pagina(largura=1300, altura=950, tema='escuro'):
            p = b.new_page(viewport={'width': largura, 'height': altura})
            p.clock.set_fixed_time(QUARTA)
            p.add_init_script(TOUR); p.add_init_script(SEMEAR); p.add_init_script("window.__rcvEsperaMs = 0;")
            p.add_init_script(f"try {{ localStorage.setItem('mr_tema', '{tema}'); }} catch (e) {{}}")
            p.route('https://brasilapi.com.br/**', brasilapi)
            p.on('pageerror', lambda e: erros.append(str(e)))
            p.on('dialog', lambda d: (dialogos.append(d.message), d.accept()))
            return p
        socios = lambda p, cli: p.evaluate("cli => window.__mockDb.socios.filter(s => s.cliente_id === cli).map(s => ({ nome: s.nome, cpf: s.cpf === undefined ? 'sem' : s.cpf }))", cli)
        def rodar(p):
            p.click('#rcvAcao')
            p.wait_for_function("() => document.getElementById('rcvLog').textContent.includes('Concluído') && !document.getElementById('rcvAcao').disabled", timeout=15000)
        def ficha(p, cli):
            p.goto(base + 'clientes/editar.html?id=' + cli)
            p.wait_for_selector('#formArea:not([hidden])', timeout=10000)
            p.wait_for_selector('#sociosList .list-item', timeout=8000)
        sobra = "() => document.documentElement.scrollWidth - document.documentElement.clientWidth"

        print('1. O lote da Base mestre')
        p = pagina()
        p.goto(base + 'clientes/index.html'); p.wait_for_selector('#tbody tr.is-clickable', timeout=10000)
        p.click('#btnReceita')
        ok(p.is_hidden('#rcvEmpresas'), '1. antes do lote, nada')
        antes = p.evaluate("JSON.stringify(window.__mockDb.clientes) + JSON.stringify(window.__mockDb.socios)")
        rodar(p)
        caixa = p.inner_text('#rcvEmpresas')
        linhas = p.eval_on_selector_all('#rcvEmpresas li', 'ls => ls.map(l => l.textContent)')
        ok('2 empresas têm outra empresa como sócia' in caixa and len(linhas) == 2, f'1. as duas da carteira, também a que já tem os sócios no cadastro ({linhas})')
        ok('e-BEF' in caixa and 'vence todo ano em 31/12' in caixa and 'qualquer que seja o faturamento' in caixa, '1. o e-BEF, com o prazo')
        pad, ofi = next(l for l in linhas if 'PADARIA' in l), next(l for l in linhas if 'OFICINA' in l)
        ok('11.222.333/0001-81' in pad and 'no Simples: confira' in pad and 'no Simples' not in ofi and 'PARTICIPAÇÕES INVENTADAS LTDA (11.222.333/0001-81)' in ofi, '1. a sócia com o CNPJ, e o "confira" só na do Simples')
        ok('<img' in pad and 'OFICINA <i>INVENTADA</i> LTDA' in ofi and p.evaluate('window.__xss') is None, '1. o nome com HTML é texto')
        ok('MERCADO' not in caixa and 'NÃO PODE' not in caixa and '14000000000104' not in pedidos, '1. a só com pessoas e a de fora da carteira ficam de fora')
        ok(p.get_attribute('#rcvEmpresas li a', 'href').startswith('editar.html?id=e') and 'gov.br/receitafederal' in p.get_attribute('#rcvEmpresas p a', 'href'), '1. cada uma com o link da ficha, e o manual da Receita')
        ok(p.evaluate("JSON.stringify(window.__mockDb.clientes) + JSON.stringify(window.__mockDb.socios)") == antes, '1. e nada foi gravado')
        p.evaluate("document.getElementById('rcvEmpresas').scrollIntoView()"); foto(p, 'lote')

        print('2. O Incluir')
        ok(p.evaluate("document.activeElement.id") == 'rcvSocT' and 'PADARIA INVENTADA LTDA' in p.inner_text('#rcvSocios'), '2. a lista de incluir segue embaixo, com o foco')
        p.click('#rcvIncluir'); p.wait_for_selector('#rcvSocFeito', timeout=8000)
        s = socios(p, 'e1')
        ok(len(s) == 2 and next(x for x in s if 'HOLDING' in x['nome'])['cpf'] == SOCIA and next(x for x in s if 'DORIVALDO' in x['nome'])['cpf'] == 'sem', f'2. a sócia empresa com o CNPJ, a pessoa sem documento ({s})')
        rodar(p)
        ok(p.evaluate("document.activeElement.id") == 'rcvEmpT' and p.is_hidden('#rcvIncluir') and len(socios(p, 'e1')) == 2, '2. de novo: o quadro das sócias com o foco, sem lista pra incluir e sem repetir')
        p.close()

        print('3. A ficha')
        p = pagina(altura=1100)
        ficha(p, 'e2')
        aviso = p.inner_text('#socEmpresa')
        ok('Tem uma empresa como sócia: PARTICIPAÇÕES INVENTADAS LTDA.' in aviso and 'vence todo ano em 31/12' in aviso and 'Simples' not in aviso, f'3. no Presumido, o e-BEF ({aviso[:80]}…)')
        lista = p.inner_text('#sociosList')
        ok('CNPJ: 11.222.333/0001-81' in lista and 'CPF: 000.000.001-91' in lista, '3. o CNPJ da empresa e o CPF da pessoa, cada um com o nome dele')
        p.evaluate("document.getElementById('sectionSocios').scrollIntoView()"); foto(p, 'ficha')

        print('4. O lápis')
        p.click('[data-edit-socio="s1"]')
        ok(p.input_value('#socio_cpf') == '11.222.333/0001-81', f'4. o campo mostra o CNPJ inteiro ({p.input_value("#socio_cpf")})')
        p.fill('#socio_telefone', '51999990000'); p.click('#btnSocioSalvar'); p.wait_for_function("() => !document.getElementById('dialogSocio').open")
        ok(next(x for x in socios(p, 'e2') if 'PARTICIPAÇÕES' in x['nome'])['cpf'] == SOCIA, '4. salvar não corta o CNPJ')
        p.click('[data-edit-socio="s1"]')
        p.fill('#socio_cpf', ''); p.type('#socio_cpf', '112223330001'); p.click('#btnSocioSalvar'); p.wait_for_timeout(300)
        ok(dialogos and 'está com 12 posições' in dialogos[-1] and p.evaluate("document.getElementById('dialogSocio').open") and next(x for x in socios(p, 'e2') if 'PARTICIPAÇÕES' in x['nome'])['cpf'] == SOCIA, f'4. pela metade, não grava e diz por quê ({dialogos[-1:]})')
        p.fill('#socio_cpf', ''); p.type('#socio_cpf', '12abc34501de35'); p.click('#btnSocioSalvar'); p.wait_for_function("() => !document.getElementById('dialogSocio').open")
        ok(next(x for x in socios(p, 'e2') if 'PARTICIPAÇÕES' in x['nome'])['cpf'] == '12ABC34501DE35' and 'CNPJ: 12.ABC.345/01DE-35' in p.inner_text('#sociosList'), '4. o CNPJ com letras entra')
        p.click('[data-edit-socio="s2"]'); ok(p.input_value('#socio_cpf') == '000.000.001-91', '4. o CPF segue como era'); p.click('#btnSocioCancelar')

        print('5. Quem assina')
        p.click('#btnKitBoasVindas'); p.wait_for_selector('#ovKit', state='visible', timeout=8000)
        quem = p.eval_on_selector_all('#kitSocio option', 'os => os.map(o => o.textContent)')
        ok(quem == ['ZULMIRA INVENTADA'], f'5. no kit, só a pessoa ({quem})')
        p.close()

        print('6. Sem empresa sócia, e no celular')
        p = pagina(); ficha(p, 'e3')
        ok(p.locator('#socEmpresa').count() == 0, '6. só com pessoas, sem o aviso'); p.close()
        p = pagina(390, 844, 'claro')
        p.goto(base + 'clientes/index.html'); p.wait_for_selector('#tbody tr.is-clickable', timeout=10000)
        p.click('#btnReceita'); rodar(p)
        cabe = p.evaluate("() => { const r = document.querySelector('.rcv-emp').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth + 0.5; }")
        ok(cabe and p.evaluate(sobra) <= 0, f'6. no celular, o quadro cabe na janela (sobra {p.evaluate(sobra)})')
        p.evaluate("document.getElementById('rcvEmpresas').scrollIntoView()"); foto(p, 'celular')
        ficha(p, 'e2')
        ok(p.evaluate(sobra) <= 0 and p.is_visible('#socEmpresa'), '6. e o aviso, na ficha')
        p.close()
        ok(not erros, 'sem erro de JavaScript' + (f': {erros}' if erros else ''))
        b.close()
    srv.shutdown()
    print('\n' + ('TUDO OK' if not falhas else f'{falhas} FALHA(S)'))
    sys.exit(1 if falhas else 0)

if __name__ == '__main__':
    main()
