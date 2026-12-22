"""
A virada do ano (22/12/2026, a primeira do sistema): o que as telas dizem quando o número do ano novo ainda não saiu, e a
campanha do IRPF que começa vazia. Sem login e sem banco (o mock do conferir.py, com funcionários e declarações inventados
só neste teste). O relógio do navegador fica em 04/01/2099, um ano que nunca vai estar em assets/js/tabelas-do-ano.js: em
janeiro, pôr a linha do ano novo lá não quebra o teste (o esperado sai do próprio módulo, lido na página).

    python tests/harness/virada-do-ano.py

Confere:
  1. a Folha (dp-folha.html), no ano sem o salário mínimo: o grau da insalubridade no cadastro diz de qual ano é a conta e
     avisa; no recibo do mês, o aviso embaixo das linhas e o ano na sugestão; sem o grau, o aviso sai, e volta com ele; o
     recibo de quem não tem insalubridade não avisa nada; no mês de um ano que está na tabela, nada muda;
  2. o Custo do funcionário (dp-custo.html): em 2026, os campos com o salário mínimo e a tabela do INSS do módulo, o título
     do Avançado com o ano, sem aviso; em 2099, o aviso à vista, os campos com os do último ano e a conta feita; o celular;
  3. as Declarações do IRPF (irpf-declaracoes.html): abre na campanha do ano de hoje; vazia, diz que a campanha não começou
     e traz os do ano anterior num clique (o clique duplo não repete; o desvinculado não vem; o isento segue isento); ver a
     campanha anterior; a gravação que falha avisa e deixa tentar de novo; o filtro que esconde todos, com o limpar; o ano
     sem ninguém, com o adicionar;
e nenhum erro de JavaScript. Termina com código 1 se alguma checagem falhar.
Pré-requisito: pip install playwright e python -m playwright install chromium
"""
import sys, json, pathlib
sys.dont_write_bytecode = True
try: sys.stdout.reconfigure(encoding='utf-8')
except Exception: pass
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from conferir import montar_site, servir

ANO = 2099
def F(i, nome, insal):
    return {'id': i, 'cliente_id': 'c1', 'nome': nome, 'funcao': None, 'admissao': '2098-01-01', 'saida': None, 'tipo_valor': 'mes', 'valor': 2000,
            'horas_semana': 44, 'insalubridade': insal, 'observacao': None}
FUNCS = [F('f1', 'COM INSALUBRIDADE DE TESTE', 20), F('f2', 'SEM INSALUBRIDADE DE TESTE', 0)]
def D(i, nome, situacao, cobranca, valor):
    return {'id': i, 'ano': ANO - 1, 'nome': nome, 'canal': 'whatsapp', 'situacao': situacao, 'cobranca': cobranca, 'valor': valor,
            'data_contato': None, 'data_entrega': None, 'obs': None}
IRPF = [D('i1', 'PESSOA UM DE TESTE', 'entregue', 'pago', 250), D('i2', 'PESSOA DOIS DE TESTE', 'entregue', 'isento', None),
        D('i3', 'PESSOA QUE SAIU DE TESTE', 'desvinculado', 'nao_cobrar', None)]
SEMEAR = """
(() => {
  const F = %s, D = %s;
  let db;
  Object.defineProperty(window, '__mockDb', { configurable: true, get() { return db; }, set(v) {
    db = v; v.folha_funcionarios = F; v.folha_recibos = []; v.irpf_declaracoes = D;
  } });
})();
""" % (json.dumps(FUNCS, ensure_ascii=False), json.dumps(IRPF, ensure_ascii=False))
TOUR = "(() => { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).startsWith('mr_tour_') ? 'ok' : g.call(this, k); }; })()"
# o que o módulo dá pro ano sem número: o ano usado, o valor e os avisos
TABELAS = """async ano => {
  const m = await import(new URL('assets/js/tabelas-do-ano.js', location.href).href);
  const sm = m.doAno(m.SALARIO_MINIMO, ano), inss = m.doAno(m.INSS_EMPREGADO, ano);
  return { ano: sm.ano, minimo: sm.valor, inssAno: inss.ano, inss: inss.valor, avisoMinimo: m.avisoDoMinimo(ano), avisoTabelas: m.avisoDasTabelas(ano) };
}"""

falhas = 0
def ok(cond, msg):
    global falhas
    print(('  ✓ ' if cond else '  ✗ ') + msg)
    if not cond: falhas += 1
def reais(v): return 'R$ ' + f'{v:,.2f}'.replace(',', '#').replace('.', ',').replace('#', '.')
limpo = lambda s: ' '.join((s or '').replace('\u00a0', ' ').split())

def main():
    from playwright.sync_api import sync_playwright
    montar_site()
    srv, porta = servir(); base = f'http://127.0.0.1:{porta}/'
    erros = []
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        def pagina(quando, largura=1366, altura=900):
            p = b.new_page(viewport={'width': largura, 'height': altura}, locale='pt-BR', timezone_id='America/Sao_Paulo')
            p.on('pageerror', lambda e: erros.append(str(e)))
            p.add_init_script(TOUR); p.add_init_script(SEMEAR)
            p.clock.set_fixed_time(quando)
            return p

        print('1. A Folha, no ano sem o salário mínimo')
        p = pagina(f'{ANO}-01-20T12:00:00Z')
        p.goto(base + f'dp-folha.html?cliente=c1&competencia={ANO}-01')
        p.wait_for_selector('#lista .fp-func', timeout=5000)
        T = p.evaluate(TABELAS, ANO)
        aviso = limpo(T['avisoMinimo'])
        ok(aviso.startswith(f'O salário mínimo de {ANO} ainda não está no sistema: a conta usa o de {T["ano"]}'), f'o aviso do módulo ({aviso!r})')
        p.click('#btnNovoFunc'); p.wait_for_selector('#ovFunc.is-open', timeout=3000)
        p.select_option('#fInsal', '20')
        dica = limpo(p.inner_text('#fInsalDica'))
        ok(dica.startswith(f'20% de {reais(T["minimo"])} (o salário mínimo de {T["ano"]}) = {reais(T["minimo"] * .2)} por mês') and dica.endswith(aviso), f'o cadastro diz de qual ano é a conta, e avisa ({dica!r})')
        p.select_option('#fInsal', '0')
        ok('ainda não está' not in p.inner_text('#fInsalDica'), 'sem o grau, sem o aviso')
        p.click('#fCancelar'); p.wait_for_selector('#ovFunc:not(.is-open)', state='attached', timeout=3000)
        p.select_option('.fp-func[data-id="f1"] select.fp-novo', 'mensal'); p.wait_for_selector('#ovRec.is-open', timeout=3000)
        ok(limpo(p.inner_text('#rAviso')) == aviso, f'o recibo do mês avisa ({limpo(p.inner_text("#rAviso"))!r})')
        linhas = limpo(p.inner_text('#rLinhas'))
        ok(f'20% do salário mínimo de {T["ano"]} ({reais(T["minimo"])})' in linhas, f'e a linha da insalubridade diz o ano ({linhas[:160]!r})')
        p.click('#rBaseMudar'); p.select_option('#rInsal', '0')
        ok(limpo(p.inner_text('#rAviso')) == '', 'sem o grau neste recibo, o aviso sai')
        p.select_option('#rInsal', '40')
        ok(limpo(p.inner_text('#rAviso')) == aviso, 'com o grau de volta, ele também')
        p.once('dialog', lambda d: d.accept())
        p.click('#rCancelar'); p.wait_for_selector('#ovRec:not(.is-open)', state='attached', timeout=3000)
        p.select_option('.fp-func[data-id="f2"] select.fp-novo', 'mensal'); p.wait_for_selector('#ovRec.is-open', timeout=3000)
        ok(limpo(p.inner_text('#rAviso')) == '', 'quem não tem insalubridade não vê aviso nenhum')
        p.click('#rCancelar'); p.wait_for_selector('#ovRec:not(.is-open)', state='attached', timeout=3000)
        p.close()
        p = pagina('2026-10-31T12:00:00Z')
        p.goto(base + 'dp-folha.html?cliente=c1&competencia=2026-10')
        p.wait_for_selector('#btnNovoFunc', timeout=5000)
        p.wait_for_function("() => document.querySelector('#lista').textContent.trim() !== ''", timeout=5000)
        p.click('#btnNovoFunc'); p.wait_for_selector('#ovFunc.is-open', timeout=3000)
        p.select_option('#fInsal', '20')
        dica = limpo(p.inner_text('#fInsalDica'))
        ok(dica == '20% de R$ 1.621,00 (o salário mínimo de 2026) = R$ 324,20 por mês, pelos dias trabalhados.', f'no ano que está na tabela, como sempre ({dica!r})')
        p.close()

        print('2. O Custo do funcionário')
        campos = "() => ['salMin', ...[1,2,3,4].flatMap(i => ['inssLim' + i, 'inssAliq' + i, 'inssParc' + i])].map(id => Number(document.getElementById(id).value))"
        p = pagina('2026-12-22T12:00:00Z')
        p.goto(base + 'dp-custo.html')
        p.wait_for_function("() => document.getElementById('ccMensal').textContent !== '—'", timeout=5000)
        ok(p.evaluate(campos) == [1621, 1621, 7.5, 0, 2902.84, 9, 24.32, 4354.27, 12, 111.4, 8475.55, 14, 198.49], f'em 2026, os campos com os números de 2026 ({p.evaluate(campos)})')
        ok(p.is_hidden('#anoAviso') and p.text_content('#advResumo') == 'Avançado: tabelas do INSS (2026) e do IRRF (Lei 15.270/2025), editáveis', f'sem aviso, e o Avançado diz o ano ({p.text_content("#advResumo")!r})')
        p.close()
        for largura in (1366, 390):
            p = pagina(f'{ANO}-01-04T12:00:00Z', largura)
            p.goto(base + 'dp-custo.html')
            p.wait_for_function("() => document.getElementById('ccMensal').textContent !== '—'", timeout=5000)
            T = p.evaluate(TABELAS, ANO)
            ok(p.is_visible('#anoAviso') and limpo(p.inner_text('#anoAviso')) == limpo(T['avisoTabelas']), f'{largura} px: em {ANO}, o aviso à vista ({limpo(p.inner_text("#anoAviso"))[:90]!r}…)')
            ok(p.evaluate(campos) == [T['minimo']] + [x for f in T['inss'] for x in f], f'{largura} px: os campos com os do último ano ({p.evaluate(campos)})')
            ok(f'({T["inssAno"]})' in p.text_content('#advResumo'), f'{largura} px: e o Avançado diz de qual ano é a tabela ({p.text_content("#advResumo")!r})')
            ok(p.evaluate('() => document.documentElement.scrollWidth <= innerWidth'), f'{largura} px: a tela não rola de lado')
            p.close()

        print('3. As Declarações do IRPF')
        p = pagina(f'{ANO}-01-04T12:00:00Z')
        p.goto(base + 'irpf-declaracoes.html')
        p.wait_for_selector('#empty .vazio-caixa', timeout=5000)
        ok(p.input_value('#ano') == str(ANO), f'abre na campanha do ano de hoje ({p.input_value("#ano")})')
        ok(p.text_content('#empty .vazio-t') == f'A campanha de {ANO} ainda não começou', f'vazia, diz por quê ({p.text_content("#empty .vazio-t")!r})')
        ok([limpo(x) for x in p.eval_on_selector_all('#empty [data-vazio]', 'els => els.map(e => e.textContent)')] == [f'Trazer os 2 clientes de {ANO - 1}', f'Ver a campanha de {ANO - 1}'], 'os dois botões (o desvinculado não conta)')
        p.click('#empty [data-vazio="anterior"]')
        p.wait_for_function("() => document.querySelectorAll('#tbody tr').length === 3", timeout=3000)
        ok(p.input_value('#ano') == str(ANO - 1) and p.is_hidden('#empty') and p.evaluate("() => document.activeElement.id") == 'ano', 'ver a campanha anterior mostra os 3 dela, com o foco no ano')
        p.fill('#busca', 'ninguem com este nome')
        ok(p.text_content('#empty .vazio-t') == 'Ninguém com essa busca ou esses filtros' and p.locator('#tbody tr').count() == 0, 'a busca que esconde todos diz por quê')
        p.select_option('#fSit', 'em_andamento')
        p.click('#empty [data-vazio="limpar"]')
        ok(p.locator('#tbody tr').count() == 3 and p.is_hidden('#empty') and p.input_value('#busca') == '' and p.input_value('#fSit') == '' and p.evaluate("() => document.activeElement.id") == 'busca', 'e o limpar traz todos de volta')
        p.fill('#ano', str(ANO)); p.press('#ano', 'Tab')
        p.wait_for_selector('#empty [data-vazio="trazer"]', timeout=3000)
        p.evaluate("() => { window.__mockErroTabela = { irpf_declaracoes: 'sem rede (teste)' }; }")
        p.click('#empty [data-vazio="trazer"]')
        p.wait_for_function("() => document.getElementById('msg').textContent.includes('Não consegui gerar o ano')", timeout=3000)
        ok(p.is_enabled('#empty [data-vazio="trazer"]') and p.is_enabled('#btnGerar'), 'a gravação que falha avisa, e os botões voltam')
        p.evaluate("() => { window.__mockErroTabela = {}; window.__mockDelay = 120; }")
        p.dblclick('#empty [data-vazio="trazer"]')
        p.wait_for_function("() => document.querySelectorAll('#tbody tr').length > 0", timeout=5000)
        p.wait_for_timeout(500)
        novos = p.evaluate(f"() => window.__mockDb.irpf_declaracoes.filter(d => d.ano === {ANO}).map(d => [d.nome, d.situacao, d.cobranca])")
        ok(sorted(novos) == [['PESSOA DOIS DE TESTE', 'a_contatar', 'isento'], ['PESSOA UM DE TESTE', 'a_contatar', 'a_cobrar']], f'traz os 2 uma vez só, mesmo com o clique duplo ({novos})')
        ok(p.is_hidden('#empty') and p.inner_text('#msg').startswith(f'2 cliente(s) trazido(s) de {ANO - 1}') and p.evaluate("() => document.activeElement.id") == 'busca', f'a lista aparece, com o recado ({p.inner_text("#msg")!r})')
        ok('250,00' in p.inner_text('#tbody'), 'o honorário do ano anterior ao lado')
        p.evaluate("() => { window.__mockDelay = 0; }")
        p.fill('#ano', '2030'); p.press('#ano', 'Tab')
        p.wait_for_function("() => (document.querySelector('#empty .vazio-t') || {}).textContent === 'Nenhum cliente em 2030'", timeout=3000)
        p.click('#empty [data-vazio="adicionar"]')
        ok(p.is_visible('#ov') and p.evaluate("() => document.activeElement.id") == 'ovNome', 'no ano sem ninguém, o adicionar abre a janela')
        p.close()

        ok(not erros, f'nenhum erro de JavaScript ({erros[:3]})')
        b.close()
    srv.shutdown()
    print('\n' + (f'{falhas} falha(s).' if falhas else 'Tudo certo.'))
    return 1 if falhas else 0

if __name__ == '__main__':
    sys.exit(main())
