"""O cadastro incompleto (20/12/2026, assets/js/cadastro-faltas.js): o filtro da Base mestre com as empresas de hoje da
carteira com algo faltando no cadastro, e os sócios da Receita na ficha da sociedade sem sócio. Sem login e sem banco: o
mock do conferir.py, a BrasilAPI de mentira (page.route) e os dados inventados, com o relógio parado em 22/12/2026.

    python tests/harness/cadastro-incompleto.py

Confere:
  1. a Base mestre, "Carteira: cadastro incompleto": só as empresas de hoje da carteira com algo faltando (a que sai em
     janeiro ainda está; a que saiu e o MEI sem sócio, não), cada uma com o que falta embaixo do nome, e a linha das contas;
  2. "Carteira: sem os sócios": só a sociedade (nem o MEI, nem a associação), com o como resolver; "Todo o cadastro" volta
     a lista inteira, sem a linha;
  3. a carteira que não se lê: o aviso no lugar da lista (nunca "nenhuma"), e o Tentar de novo lê de novo;
  4. a ficha da sociedade sem sócio: o chip da faixa leva ao "Trazer o quadro de sócios da Receita"; a Receita traz duas
     pessoas, marcadas; a desmarcada não entra; o banco que recusa deixa os marcados na tela, com o porquê; incluído, o
     sócio aparece na lista (sem o CPF, que a Receita mascara), o aviso diz o que fazer e o chip deixa de dizer os sócios;
  5. o MEI sem sócio: sem o botão (o titular está no nome);
  6. o CNPJ que a Receita não tem: o aviso e o Tentar de novo;
  7. no celular (390 px), a lista da Receita cabe sem rolar de lado;
  8. o filtro no endereço: ?cadastro=socios abre a lista já nele, trocar o filtro troca o endereço, a volta da ficha
     encontra a lista como estava e o endereço que não é um filtro abre todo o cadastro; e a lista do filtro sem ninguém,
     sem busca, diz que o cadastro está em dia naquilo (nunca "Nenhum resultado");
e nenhum erro de JavaScript. Termina com código 1 se alguma checagem falhar.
Pré-requisito: pip install playwright e python -m playwright install chromium
"""
import sys, json, pathlib
sys.dont_write_bytecode = True
try: sys.stdout.reconfigure(encoding='utf-8')
except Exception: pass
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from conferir import montar_site, servir

TERCA = '2026-12-22T10:00:00'
TOUR = "(() => { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).startsWith('mr_tour_') ? 'ok' : g.call(this, k); }; })()"

COMPLETO = {'tipo_pessoa': 'PJ', 'status': 'ativo', 'email_principal': 'contato@teste.teste', 'telefone_principal': '51999990000', 'logradouro': 'Rua do Teste',
            'numero': '1', 'cidade': 'Três Coroas', 'uf': 'RS', 'regime_tributario': 'Simples Nacional', 'cnae_principal': '4712-1/00',
            'drive_folder_url': 'https://drive.google.com/drive/folders/teste', 'natureza_juridica': 'Sociedade Empresária Limitada', 'created_at': '2026-01-10T10:00:00Z'}
def C(id, nome, doc, **extra):
    c = dict(COMPLETO, id=id, nome_principal=nome, nome_fantasia=None, documento=doc)
    c.update(extra)
    return c

DADOS = {
    'clientes': [
        C('k1', 'SOCIEDADE SEM SÓCIO LTDA (teste)', '44556677000186', email_principal=None),
        C('k2', 'MEI DA FULANA (teste)', '55667788000186', natureza_juridica='Empresário (Individual)', regime_tributario='MEI'),
        C('k3', 'ASSOCIAÇÃO DOS TESTES (teste)', '66778899000186', natureza_juridica='Associação Privada', regime_tributario='Imune', email_principal=''),
        C('k4', 'COMPLETA LTDA (teste)', '77889900000166'),
        C('k5', 'FORA DA CARTEIRA LTDA (teste)', '88990011000107'),
        C('k6', 'SAI EM JANEIRO LTDA (teste)', '99001122000160', logradouro=None),
    ],
    'socios': [{'id': 'so4', 'cliente_id': 'k4', 'nome': 'SÓCIO DA COMPLETA (teste)', 'cpf': None, 'participacao_percentual': 100, 'qualificacao': 'Sócio-Administrador', 'eh_administrador': True},
               {'id': 'so6', 'cliente_id': 'k6', 'nome': 'SÓCIA DA SAI EM JANEIRO (teste)', 'cpf': None, 'participacao_percentual': 100, 'qualificacao': 'Sócio-Administrador', 'eh_administrador': True}],
    'carteira_info': [{'cliente_id': 'k1', 'entrada': '2024-03-01', 'saida': None}, {'cliente_id': 'k2', 'entrada': '2025-01-01', 'saida': None},
                      {'cliente_id': 'k3', 'entrada': '2025-06-01', 'saida': None}, {'cliente_id': 'k4', 'entrada': '2023-01-01', 'saida': None},
                      {'cliente_id': 'k5', 'entrada': '2023-01-01', 'saida': '2026-11-30'}, {'cliente_id': 'k6', 'entrada': '2024-01-01', 'saida': '2027-01-31'}],
    'vigia_achados': [], 'certificados_digitais': [], 'alvaras': [], 'receita_empresas': [], 'contabil_empresas': [], 'contabil_meses': [], 'transicao_empresas': [],
}
SEMEAR = """
(() => {
  const X = %s;
  let db;
  Object.defineProperty(window, '__mockDb', { configurable: true, get() { return db; }, set(v) { db = v;
    for (const [t, linhas] of Object.entries(X)) v[t] = (t === 'tarefas' ? (v[t] || []) : []).concat(linhas.map(l => JSON.parse(JSON.stringify(l))));
  } });
})();
""" % json.dumps(DADOS, ensure_ascii=False)

# a BrasilAPI de mentira: o quadro de sócios de k1 (com o CPF mascarado, que não pode entrar), e o 404 do resto
QSA_K1 = {'cnpj': '44556677000186', 'qsa': [
    {'nome_socio': 'MARIA DA SILVA TESTE', 'qualificacao_socio': 'Sócio-Administrador', 'cnpj_cpf_do_socio': '***123456**', 'identificador_de_socio': 2},
    {'nome_socio': 'JOÃO DA SILVA TESTE', 'qualificacao_socio': 'Sócio', 'cnpj_cpf_do_socio': '***654321**', 'identificador_de_socio': 2}]}
pedidos = []
def brasilapi(route):
    url = route.request.url
    pedidos.append(url)
    if url.endswith('/44556677000186'):
        route.fulfill(status=200, content_type='application/json', body=json.dumps(QSA_K1, ensure_ascii=False))
    else:
        route.fulfill(status=404, content_type='application/json', body=json.dumps({'message': 'CNPJ não encontrado'}))

falhas = 0
def ok(cond, msg):
    global falhas
    print(('  ✓ ' if cond else '  ✗ ') + msg)
    if not cond: falhas += 1

LINHAS = "() => [...document.querySelectorAll('#tbody tr.is-clickable')].map(tr => ({ id: tr.dataset.id, falta: (tr.querySelector('.cf-falta') || {}).textContent || null }))"

def main():
    from playwright.sync_api import sync_playwright
    montar_site()
    srv, porta = servir(); base = f'http://127.0.0.1:{porta}/'
    erros = []
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        def pagina(*scripts, largura=1300, altura=950):
            p = b.new_page(viewport={'width': largura, 'height': altura}, color_scheme='dark')
            p.clock.set_fixed_time(TERCA)
            p.add_init_script(TOUR); p.add_init_script(SEMEAR)
            for s in scripts: p.add_init_script(s)
            p.route('https://brasilapi.com.br/**', brasilapi)
            p.on('pageerror', lambda e: erros.append(str(e)))
            return p
        def base_mestre(p):
            p.goto(base + 'clientes/index.html')
            p.wait_for_selector('#tbody tr.is-clickable', timeout=10000)
        def ficha(p, cli):
            p.goto(base + 'clientes/editar.html?id=' + cli)
            p.wait_for_selector('#formArea:not([hidden])', timeout=10000)
            p.wait_for_selector('#rlFaixa:not([hidden]) .rl-lista', timeout=8000)

        print('1. A Base mestre: a carteira com o cadastro incompleto')
        p = pagina()
        base_mestre(p)
        ok(p.is_hidden('#cfResumo'), '1. sem o filtro, sem a linha das contas')
        opcoes = p.eval_on_selector_all('#filterCadastro option', 'os => os.map(o => o.value + ":" + o.textContent)')
        ok(opcoes[:3] == [':Todo o cadastro', 'incompleto:Carteira: cadastro incompleto', 'socios:Carteira: sem os sócios'] and len(opcoes) == 9, f'1. as opções do filtro ({opcoes})')
        p.select_option('#filterCadastro', 'incompleto')
        p.wait_for_selector('#tbody tr.is-clickable .cf-falta', timeout=8000)
        linhas = sorted(p.evaluate(LINHAS), key=lambda l: l['id'])   # o banco falso não ordena pelo nome
        ok(linhas == [{'id': 'k1', 'falta': 'Cadastro sem os sócios e o e-mail'}, {'id': 'k3', 'falta': 'Cadastro sem o e-mail'}, {'id': 'k6', 'falta': 'Cadastro sem o endereço'}],
           f'1. só as da carteira com algo faltando, com o que falta embaixo do nome (o MEI sem sócio e a que saiu ficam de fora) ({linhas})')
        resumo = p.inner_text('#cfResumo')
        ok('3 das 5 empresas da carteira com o cadastro incompleto: os sócios faltam em 1, o e-mail em 2 e o endereço em 1.' in resumo and 'Puxar dados da Receita' in resumo,
           f'1. a linha das contas e o como resolver ({resumo!r})')

        print('2. Um item só, e de volta a tudo')
        p.select_option('#filterCadastro', 'socios')
        p.wait_for_function("() => document.querySelectorAll('#tbody tr.is-clickable').length === 1", timeout=5000)
        linhas = p.evaluate(LINHAS)
        resumo = p.inner_text('#cfResumo')
        ok(linhas == [{'id': 'k1', 'falta': 'Cadastro sem os sócios e o e-mail'}] and '1 das 5 empresas da carteira sem os sócios.' in resumo and 'Puxar dados da Receita traz os sócios de todas de uma vez' in resumo,
           f'2. sem os sócios: só a sociedade, com o como resolver ({linhas}, {resumo!r})')
        p.select_option('#filterCadastro', '')
        p.wait_for_function("() => document.querySelectorAll('#tbody tr.is-clickable').length > 1", timeout=5000)
        p.click('#tbody [data-fora]')   # as de fora da carteira ficam recolhidas (23/12/2026, carteira-primeiro.py)
        ok(p.is_hidden('#cfResumo') and p.evaluate("() => !document.querySelector('#tbody .cf-falta')") and p.evaluate("() => [...document.querySelectorAll('#tbody tr.is-clickable')].some(tr => tr.dataset.id === 'k5')"),
           '2. todo o cadastro: a lista inteira (com a que saiu), sem a linha e sem o que falta')
        p.close()

        print('3. A carteira que não se lê')
        p = pagina("window.__mockErroTabela = { carteira_info: 'permission denied' };")
        base_mestre(p)
        p.select_option('#filterCadastro', 'incompleto')
        p.wait_for_selector('#tbody .leitura-falha', timeout=8000)
        aviso = p.inner_text('#tbody')
        ok('Não consegui ler a carteira e os sócios agora' in aviso and not p.query_selector('#tbody tr.is-clickable') and 'Nenhum' not in aviso, f'3. o aviso no lugar da lista ({aviso!r})')
        p.evaluate("() => { delete window.__mockErroTabela.carteira_info; }")
        p.click('#tbody [data-tentar-leitura]')
        p.wait_for_selector('#tbody tr.is-clickable .cf-falta', timeout=8000)
        ok(len(p.evaluate(LINHAS)) == 3, '3. o Tentar de novo lê de novo, e a lista vem')
        p.close()

        print('4. A ficha da sociedade sem sócio: os sócios da Receita')
        p = pagina()
        ficha(p, 'k1')
        chip = p.text_content('#rlFaixa [data-rl="cadastro"]')
        ok(chip == 'Cadastro sem os sócios e o e-mail', f'4. o chip da faixa ({chip!r})')
        p.click('#rlFaixa [data-rl="cadastro"]')
        p.wait_for_timeout(700)
        foco = p.evaluate("() => document.activeElement && document.activeElement.dataset.sr")
        ok(foco == 'trazer' and p.is_visible('#sociosList [data-sr="trazer"]'), f'4. o chip leva ao "Trazer o quadro de sócios da Receita" ({foco!r})')
        p.click('#sociosList [data-sr="trazer"]')
        p.wait_for_selector('#sociosList .sr-painel', timeout=8000)
        titulo = p.text_content('#srTitulo')
        itens = p.eval_on_selector_all('#sociosList .sr-item', 'ls => ls.map(l => [l.querySelector(".sr-nome").textContent, (l.querySelector(".sr-qual") || {}).textContent, l.querySelector("input").checked])')
        ok(titulo == 'Na Receita, 2 pessoas no quadro de sócios e administradores' and itens == [['MARIA DA SILVA TESTE', 'Sócio-Administrador', True], ['JOÃO DA SILVA TESTE', 'Sócio', True]]
           and p.evaluate("() => document.activeElement && document.activeElement.id") == 'srTitulo' and any(u.endswith('/44556677000186') for u in pedidos),
           f'4. a Receita traz as duas pessoas, marcadas, com o foco no título ({titulo!r}, {itens})')
        p.uncheck('#sociosList [data-sr-i="1"]')
        rot = p.text_content('#sociosList [data-sr="incluir"]')
        ok(rot == 'Incluir o marcado', f'4. desmarcar muda o botão ({rot!r})')
        # o banco que recusa: os marcados ficam, com o porquê, e nada entra
        p.evaluate("() => { window.__mockErroTabela = { socios: 'permission denied' }; }")
        p.click('#sociosList [data-sr="incluir"]')
        p.wait_for_selector('#sociosList .sr-erro', timeout=8000)
        erro = p.text_content('#sociosList .sr-erro')
        ok('Não consegui incluir' in erro and 'Os marcados ficaram aqui' in erro and not p.is_checked('#sociosList [data-sr-i="1"]') and p.is_checked('#sociosList [data-sr-i="0"]')
           and p.evaluate("() => window.__mockDb.socios.filter(s => s.cliente_id === 'k1').length") == 0, f'4. o banco que recusa: nada entra, e os marcados ficam ({erro!r})')
        p.evaluate("() => { delete window.__mockErroTabela.socios; }")
        p.click('#sociosList [data-sr="incluir"]')
        p.wait_for_selector('#sociosList .sr-ok', timeout=8000)
        gravados = p.evaluate("() => window.__mockDb.socios.filter(s => s.cliente_id === 'k1').map(s => ({ nome: s.nome, qualificacao: s.qualificacao, adm: s.eh_administrador, cpf: s.cpf === undefined ? 'sem' : s.cpf }))")
        ok(gravados == [{'nome': 'MARIA DA SILVA TESTE', 'qualificacao': 'Sócio-Administrador', 'adm': True, 'cpf': 'sem'}], f'4. só a marcada entra, sem o CPF ({gravados})')
        lista = p.inner_text('#sociosList')
        aviso = p.text_content('#sociosList .sr-ok')
        ok('MARIA DA SILVA TESTE' in lista and 'Administrador' in lista and 'JOÃO' not in lista and aviso.startswith('1 sócio incluído pelo quadro da Receita.')
           and p.evaluate("() => document.activeElement && document.activeElement.classList.contains('sr-ok')"), f'4. o sócio na lista e o aviso do que fazer, com o foco ({aviso!r})')
        chip = p.text_content('#rlFaixa [data-rl="cadastro"]')
        ok(chip == 'Cadastro sem o e-mail', f'4. o chip deixa de dizer os sócios ({chip!r})')
        p.close()

        print('5. O MEI sem sócio')
        p = pagina()
        ficha(p, 'k2')
        vazio = p.inner_text('#sociosList') if p.is_visible('#sectionSocios') else ''
        ok(not p.query_selector('#sociosList [data-sr="trazer"]') and not p.query_selector('#rlFaixa [data-rl="cadastro"]'),
           f'5. sem o botão da Receita e sem o chip do cadastro (o titular está no nome) ({vazio!r})')
        p.close()

        print('6. O CNPJ que a Receita não tem')
        p = pagina()
        ficha(p, 'k5')
        p.click('#sociosList [data-sr="trazer"]')
        p.wait_for_function("() => /não encontrou/.test(document.getElementById('sociosList').textContent)", timeout=8000)
        txt = p.inner_text('#sociosList')
        ok('A Receita não encontrou este CNPJ.' in txt and p.text_content('#sociosList [data-sr="trazer"]') == 'Tentar de novo', f'6. o aviso e o Tentar de novo ({txt!r})')
        p.close()

        print('7. No celular')
        p = pagina(largura=390, altura=800)
        ficha(p, 'k1')
        p.click('#sociosList [data-sr="trazer"]')
        p.wait_for_selector('#sociosList .sr-painel', timeout=8000)
        larg = p.evaluate("() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]")
        ok(larg[0] <= larg[1], f'7. a lista da Receita cabe, sem rolar de lado ({larg})')
        p.close()

        print('8. O filtro no endereço, e a lista em dia')
        p = pagina()
        p.goto(base + 'clientes/index.html?cadastro=socios')
        p.wait_for_selector('#tbody tr.is-clickable .cf-falta', timeout=10000)
        ok(p.input_value('#filterCadastro') == 'socios' and [l['id'] for l in p.evaluate(LINHAS)] == ['k1'], '8. ?cadastro=socios abre a lista já no filtro')
        p.select_option('#filterCadastro', 'email')
        p.wait_for_function("() => document.querySelectorAll('#tbody tr.is-clickable').length === 2", timeout=5000)
        busca = p.evaluate('() => location.search')
        ok(busca == '?cadastro=email', f'8. trocar o filtro troca o endereço ({busca!r})')
        p.click('#tbody tr.is-clickable[data-id="k1"]')
        p.wait_for_url('**/clientes/editar.html?id=k1', timeout=8000)
        p.go_back()
        p.wait_for_selector('#tbody tr.is-clickable .cf-falta', timeout=10000)
        ok(p.input_value('#filterCadastro') == 'email' and sorted(l['id'] for l in p.evaluate(LINHAS)) == ['k1', 'k3'], '8. a volta da ficha encontra a lista como estava')
        p.select_option('#filterCadastro', 'telefone')
        p.wait_for_selector('#tbody .vazio-caixa', timeout=5000)
        caixa = p.inner_text('#tbody .vazio-caixa')
        ok(p.get_attribute('#tbody .vazio-caixa', 'data-tipo') == 'feito' and 'Nenhuma empresa da carteira sem o telefone' in caixa
           and 'As 5 empresas de hoje da carteira têm o telefone no cadastro.' in caixa and 'Nenhum resultado' not in caixa and p.is_hidden('#cfResumo'),
           f'8. a lista em dia diz que está em dia, sem a linha das contas em cima ({caixa!r})')
        p.fill('#searchInput', 'zzz')
        p.wait_for_function("() => /Nenhum resultado/.test(document.getElementById('tbody').textContent)", timeout=5000)
        ok(not p.query_selector('#tbody .vazio-caixa'), '8. com a busca, o "Nenhum resultado" de sempre')
        p.fill('#searchInput', '')
        p.select_option('#filterCadastro', '')
        p.wait_for_function("() => document.querySelectorAll('#tbody tr.is-clickable').length > 3", timeout=5000)
        ok(p.evaluate('() => location.search') == '', '8. todo o cadastro tira o filtro do endereço')
        p.goto(base + 'clientes/index.html?cadastro=qualquer')
        p.wait_for_selector('#tbody tr.is-clickable', timeout=10000)
        ok(p.input_value('#filterCadastro') == '' and p.is_hidden('#cfResumo'), '8. o endereço que não é um filtro abre todo o cadastro')
        p.close()

        ok(not erros, 'nenhum erro de JavaScript' + (f' ({erros})' if erros else ''))
        b.close()
    srv.shutdown()
    print('\nTUDO OK' if not falhas else f'\n{falhas} FALHA(S)')
    sys.exit(1 if falhas else 0)

if __name__ == '__main__':
    main()
