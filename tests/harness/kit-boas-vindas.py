"""
O kit de boas-vindas na ficha da empresa (clientes/editar.html, 22/12/2026, o "é sobre o sistema ser inteligente e gerar
atalhos pra gente" do Samuel: o kit a um clique da tarefa, com o que o sistema já sabe) — sem login e sem banco (o mock do
conferir.py, com as empresas, os sócios, a base de boletos e as propostas semeadas só neste teste; nomes e números
inventados). A BrasilAPI e o jsPDF do CDN são dublês.

    python tests/harness/kit-boas-vindas.py [--fotos]

Confere:
  1. o MEI sem ninguém em Sócios: assina o titular, pelo nome da empresa, com o CPF que o nome traz; o honorário e o dia
     vêm da base de boletos, com a nota de onde saíram; os três PDFs, com a linha em branco no que falta;
  2. o empresário individual sem o CPF no nome (e com o "- ME" do nome antigo): o titular sem o ME, o CPF em branco no
     PDF; o honorário da proposta fechada, sem a base; o que a pessoa digitou fica ao abrir de novo;
  3. a sociedade sem sócio: em vez do aviso que não levava a lugar nenhum, a seção Sócios com o porquê e o foco no
     "Trazer o quadro de sócios da Receita"; incluídos, o "Continuar o kit" abre com eles;
  4. a associação sem ninguém: o porquê e o foco no "Adicionar sócio";
  5. a sociedade com dois administradores: os dois assinam, como sempre, sem ir atrás do nome da empresa;
  6. o ?kit=1 (o atalho da tarefa) abre a janela uma vez só: sai do endereço, e recarregar não abre de novo; na sociedade
     sem sócio, leva aos Sócios, com o foco no lugar também quando a ficha é lida antes de a tela aparecer;
  7. sem honorário no sistema, a nota diz pra digitar; a leitura que falha não vira "sem honorário";
  8. no celular (390 px), a janela cabe na largura;
e nenhum erro de JavaScript. Termina com código 1 se alguma checagem falhar.
Pré-requisito: pip install playwright e python -m playwright install chromium
"""
import sys, json, time, pathlib
sys.dont_write_bytecode = True
try: sys.stdout.reconfigure(encoding='utf-8')
except Exception: pass
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from conferir import montar_site, servir

FOTOS = '--fotos' in sys.argv
END = {'logradouro': 'Rua das Flores', 'numero': '10', 'bairro': 'Centro', 'cidade': 'Cidade de Teste', 'uf': 'RS', 'cep': '95660000', 'status': 'ativo', 'tipo_pessoa': 'PJ'}
CLIENTES = [
    {'id': 'k1', 'nome_principal': '12.345.678 FULANO DE TESTE 52998224725', 'nome_fantasia': 'OFICINA DO TESTE', 'documento': '12345678000195',
     'regime_tributario': 'MEI', 'natureza_juridica': 'Empresário (Individual)', **END},
    {'id': 'k2', 'nome_principal': 'BELTRANA DE TESTE - ME', 'documento': '22333444000181', 'regime_tributario': 'Simples Nacional', 'natureza_juridica': '2135', **END},
    {'id': 'k3', 'nome_principal': 'PADARIA EXEMPLO LTDA', 'documento': '11111111000111', 'regime_tributario': 'Simples Nacional', 'natureza_juridica': 'Sociedade Empresária Limitada', **END},
    {'id': 'k4', 'nome_principal': 'ASSOCIAÇÃO DE TESTE', 'documento': '44555666000181', 'regime_tributario': 'Imune', 'natureza_juridica': 'Associação Privada', **END},
    {'id': 'k5', 'nome_principal': 'MERCADO EXEMPLO LTDA', 'documento': '55666777000181', 'regime_tributario': 'Lucro Presumido', 'natureza_juridica': 'Sociedade Empresária Limitada', **END},
]
SOCIOS = [
    {'id': 's1', 'cliente_id': 'k5', 'nome': 'SÓCIO UM DE TESTE', 'cpf': '52998224725', 'rg': '1234567890', 'eh_administrador': True, 'estado_civil': 'casado(a)',
     'data_nascimento': '1980-02-10', 'endereco_residencial': 'Rua Um, 1', 'profissao': 'comerciante', 'nacionalidade': 'brasileiro'},
    {'id': 's2', 'cliente_id': 'k5', 'nome': 'SÓCIA DOIS DE TESTE', 'cpf': None, 'eh_administrador': True},
    {'id': 's3', 'cliente_id': 'k5', 'nome': 'SÓCIO TRÊS DE TESTE', 'cpf': None, 'eh_administrador': False},
]
BASE = [
    {'id': 'b1', 'cliente_id': 'k1', 'ativo': True, 'valor_base': 180, 'dia_vencimento': 15},
    {'id': 'b5', 'cliente_id': 'k5', 'ativo': False, 'valor_base': 1250.5, 'dia_vencimento': 25},
]
PROPOSTAS = [
    {'id': 'p2', 'cliente_id': 'k2', 'cliente_nome': 'BELTRANA', 'status': 'fechada', 'honorario': 430, 'atualizado_em': '2026-12-01T12:00:00Z'},
    {'id': 'p1', 'cliente_id': 'k1', 'cliente_nome': 'FULANO', 'status': 'fechada', 'honorario': 999, 'atualizado_em': '2026-12-01T12:00:00Z'},
]
SEMEAR = """
(() => {
  let db;
  Object.defineProperty(window, '__mockDb', { configurable: true, get() { return db; }, set(v) {
    db = v;
    const meus = new Set(%(CLIENTES)s.map(c => c.id));
    v.clientes = (v.clientes || []).filter(c => !meus.has(c.id)).concat(%(CLIENTES)s);
    v.socios = %(SOCIOS)s;
    v.cobrancas_config = %(BASE)s;
    v.precificacoes = %(PROPOSTAS)s;
  } });
})();
""" % {k: json.dumps(v, ensure_ascii=False) for k, v in (('CLIENTES', CLIENTES), ('SOCIOS', SOCIOS), ('BASE', BASE), ('PROPOSTAS', PROPOSTAS))}
# o jsPDF de mentira guarda o texto e o nome de cada documento
DUBLE_PDF = r"""
window.__pdfs = [];
(() => {
  class Doc {
    constructor(){ this.textos = []; this.paginas = 1; }
    text(t){ (Array.isArray(t) ? t : [t]).forEach(s => this.textos.push(String(s))); return this; }
    splitTextToSize(t){ return [String(t)]; }
    getTextWidth(t){ return String(t).length * 4.6; }
    addPage(){ this.paginas++; return this; }
    getNumberOfPages(){ return this.paginas; }
    save(nome){ window.__pdfs.push({ nome, texto: this.textos.join('\n') }); return this; }
  }
  for (const m of ['rect', 'line', 'setFont', 'setFontSize', 'setTextColor', 'setDrawColor', 'setFillColor', 'setLineWidth', 'setPage'])
    Doc.prototype[m] = function () { return this; };
  Object.defineProperty(window, 'jspdf', { value: { jsPDF: Doc }, writable: false });
})();
"""
TOUR = "(() => { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).startsWith('mr_tour_') ? 'ok' : g.call(this, k); }; })()"
RECEITA_API = {'11111111000111': {'cnpj': '11111111000111', 'qsa': [{'nome_socio': 'GILDA QSA DE TESTE', 'qualificacao_socio': 'Sócio-Administrador'},
                                                                   {'nome_socio': 'HUGO QSA DE TESTE', 'qualificacao_socio': 'Sócio'}]}}

falhas = 0
def ok(cond, msg):
    global falhas
    print(('  ✓ ' if cond else '  ✗ ') + msg)
    if not cond: falhas += 1

def main():
    from playwright.sync_api import sync_playwright
    montar_site()
    srv, porta = servir(); base = f'http://127.0.0.1:{porta}/'
    fotos = pathlib.Path(__file__).resolve().parents[2] / '.harness' / 'fotos'
    erros, avisos = [], []
    def brasilapi(route):
        dado = RECEITA_API.get(route.request.url.rstrip('/').split('/')[-1])
        route.fulfill(status=200 if dado else 404, content_type='application/json', body=json.dumps(dado or {'message': 'não encontrado'}))
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        def pagina(extra='', largura=1400, altura=900):
            cx = b.new_context(viewport={'width': largura, 'height': altura}, timezone_id='America/Sao_Paulo', reduced_motion='reduce')
            cx.route('**/cdnjs.cloudflare.com/**', lambda r: r.abort())   # o CDN fica de fora: entra o dublê do jsPDF
            cx.route('https://brasilapi.com.br/**', brasilapi)
            p = cx.new_page()
            p.clock.set_fixed_time('2026-12-22T10:00:00')
            p.on('pageerror', lambda e: erros.append(str(e)))
            p.on('dialog', lambda d: (avisos.append(d.message), d.dismiss()))
            for s in (TOUR, SEMEAR, DUBLE_PDF, extra):
                if s: p.add_init_script(s)
            return p
        def abrir(p, cliente, resto=''):
            p.goto(base + f'clientes/editar.html?id={cliente}{resto}')
            p.wait_for_selector('#formArea:not([hidden])', timeout=10000)
            p.wait_for_function("() => document.documentElement.style.visibility === 'visible'", timeout=8000)
        nota_pronta = lambda p: p.wait_for_function("() => { const t = document.getElementById('kitHonorNota').textContent; return t && !/Procurando/.test(t); }", timeout=5000)
        def kit(p):
            p.click('#btnKitBoasVindas')
            p.wait_for_function("() => document.getElementById('ovKit').style.display === 'flex'", timeout=5000)
            nota_pronta(p)
        val = lambda p, s: p.input_value(s)
        def gerar(p):
            p.evaluate('() => { window.__pdfs = []; }')
            p.click('#kitGerar'); p.wait_for_timeout(200)
            return p.evaluate('() => window.__pdfs')
        foco = lambda p: p.evaluate("() => { const a = document.activeElement; return a ? (a.id || a.dataset.sr || a.tagName) : ''; }")
        def foto(p, nome):
            if FOTOS: fotos.mkdir(parents=True, exist_ok=True); p.screenshot(path=str(fotos / f'kit-{nome}.png'))

        print('1. O MEI sem ninguém em Sócios')
        p = pagina(); abrir(p, 'k1'); kit(p); foto(p, 'mei')
        ops = p.eval_on_selector_all('#kitSocio option', 'os => os.map(o => o.textContent)')
        ok(ops == ['FULANO DE TESTE (titular, pelo nome da empresa)'] and p.locator('#kitSocio2 option').count() == 2 and val(p, '#kitSocio2') == '', f'1. assina o titular, pelo nome da empresa ({ops})')
        res = p.inner_text('#kitResumoSocios')
        ok('faltam: RG, endereço residencial, estado civil, nascimento (saem em branco no PDF)' in res and 'CPF' not in res and 'inclua o titular na seção Sócios' in res and 'pelo nome da empresa: confira' in res, f'1. o que falta, sem o CPF, que o nome traz ({res!r})')
        ok((val(p, '#kitHonorario'), val(p, '#kitVencimento')) == ('180,00', '15'), f"1. o honorário e o dia da base de boletos, não os da proposta ({val(p, '#kitHonorario')}, dia {val(p, '#kitVencimento')})")
        ok(p.inner_text('#kitHonorNota') == 'No sistema: R$ 180,00, com vencimento no dia 15, pela base de boletos. Confira antes de gerar.', f"1. a nota de onde saiu ({p.inner_text('#kitHonorNota')!r})")
        ok((val(p, '#kitRegime'), val(p, '#kitData')) == ('MEI', '2026-12-22'), '1. o regime e a data de hoje')
        pdfs = gerar(p)
        ok(len(pdfs) == 3 and [x['nome'].split(' - ')[0] for x in pdfs] == ['Contrato de Prestação de Serviços', 'Carta de Responsabilidade', 'Autorização de Logomarca'], f"1. os três PDFs ({[x['nome'] for x in pdfs]})")
        c = pdfs[0]['texto'] if pdfs else ''
        ok('Sr(a). FULANO DE TESTE, brasileiro(a), empresário(a), ____________, nascido(a) em __/__/____, inscrito(a) no CPF sob nº 529.982.247-25, portador(a) da cédula de identidade nº ____________, residente e domiciliado(a) na ____' in c, '1. o contrato: o titular, o CPF do nome e as linhas em branco no que falta')
        ok('180,00' in c and 'cento e oitenta reais' in c and '15 (quinze)' in c, '1. o honorário por extenso e o dia do vencimento')
        p.context.close()

        print('2. O empresário individual sem o CPF no nome')
        p = pagina(); abrir(p, 'k2'); kit(p)
        ops = p.eval_on_selector_all('#kitSocio option', 'os => os.map(o => o.textContent)')
        ok(ops == ['BELTRANA DE TESTE (titular, pelo nome da empresa)'], f'2. o titular sem o "- ME", pelo código 2135 da natureza ({ops})')
        ok('faltam: CPF, RG' in p.inner_text('#kitResumoSocios'), '2. o CPF entre o que falta')
        ok((val(p, '#kitHonorario'), val(p, '#kitVencimento')) == ('430,00', '10') and p.inner_text('#kitHonorNota') == 'No sistema: R$ 430,00, pela proposta fechada. Confira o honorário e o dia do vencimento.', f"2. o honorário da proposta fechada, e o dia fica o de sempre ({p.inner_text('#kitHonorNota')!r})")
        pdfs = gerar(p); c = pdfs[0]['texto'] if pdfs else ''
        ok('inscrito(a) no CPF sob nº ____________, portador(a)' in c and 'portador(a) do CPF nº ____________' in pdfs[2]['texto'], '2. o CPF que falta sai com a linha em branco, no contrato e no termo')
        p.fill('#kitHonorario', '500,00'); p.fill('#kitVencimento', '20'); p.click('#kitCancelar'); kit(p)
        ok((val(p, '#kitHonorario'), val(p, '#kitVencimento')) == ('500,00', '20'), f"2. o que a pessoa digitou fica ao abrir de novo ({val(p, '#kitHonorario')}, dia {val(p, '#kitVencimento')})")
        p.context.close()

        print('3. A sociedade sem sócio no cadastro')
        p = pagina(); abrir(p, 'k3')
        p.click('#btnKitBoasVindas'); p.wait_for_selector('#sociosKit:not([hidden])', timeout=5000); p.wait_for_timeout(200); foto(p, 'sem-socio')
        ok(p.evaluate("() => document.getElementById('ovKit').style.display") != 'flex' and not avisos, f'3. a janela não abre, e nada de alerta ({avisos})')
        ok('falta quem assina pela empresa: traga os sócios da Receita, aqui embaixo, ou inclua pelo Adicionar sócio.' in p.inner_text('#sociosKit') and foco(p) == 'trazer', f"3. a seção Sócios diz o porquê, com o foco no Trazer da Receita ({p.inner_text('#sociosKit')!r}, {foco(p)})")
        ok(p.evaluate("() => { const r = document.getElementById('sociosKit').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }"), '3. à vista na tela')
        p.keyboard.press('Enter'); p.wait_for_selector('#srTitulo', timeout=5000)
        ok(p.is_visible('#sociosKit'), '3. o porquê fica enquanto a pessoa escolhe quem entra')
        p.click('[data-sr="incluir"]'); p.wait_for_selector('[data-kit-seguir]', timeout=5000); foto(p, 'socios-incluidos')
        ok('Já dá pra gerar o kit de boas-vindas.' in p.inner_text('#sociosKit'), '3. incluídos, o caminho de volta')
        p.click('[data-kit-seguir]'); p.wait_for_function("() => document.getElementById('ovKit').style.display === 'flex'", timeout=5000); nota_pronta(p)
        ops = p.eval_on_selector_all('#kitSocio option', 'os => os.map(o => o.textContent)')
        ok(ops == ['GILDA QSA DE TESTE (administrador)', 'HUGO QSA DE TESTE'] and not p.is_visible('#sociosKit'), f'3. o kit abre com os dois, e o aviso sai ({ops})')
        p.context.close()

        print('4. A associação sem ninguém')
        p = pagina(); abrir(p, 'k4')
        p.click('#btnKitBoasVindas'); p.wait_for_selector('#sociosKit:not([hidden])', timeout=5000); p.wait_for_timeout(150)
        ok('falta quem assina pela empresa: inclua a pessoa pelo Adicionar sócio.' in p.inner_text('#sociosKit') and foco(p) == 'btnAddSocio', f"4. o porquê e o foco no Adicionar sócio ({p.inner_text('#sociosKit')!r}, {foco(p)})")
        p.context.close()

        print('5. A sociedade com dois administradores')
        p = pagina(); abrir(p, 'k5'); kit(p); foto(p, 'sociedade')
        ops = p.eval_on_selector_all('#kitSocio option', 'os => os.map(o => [o.value, o.textContent])')
        ok(ops == [['s1', 'SÓCIO UM DE TESTE (administrador)'], ['s2', 'SÓCIA DOIS DE TESTE (administrador)'], ['s3', 'SÓCIO TRÊS DE TESTE']] or sorted(o[0] for o in ops) == ['s1', 's2', 's3'], f'5. os três do cadastro ({ops})')
        dois = sorted([val(p, '#kitSocio'), val(p, '#kitSocio2')])
        ok(dois == ['s1', 's2'], f'5. os dois administradores assinam ({dois})')
        ok((val(p, '#kitHonorario'), val(p, '#kitVencimento')) == ('1.250,50', '25') and 'pela base de boletos (parada)' in p.inner_text('#kitHonorNota'), f"5. a base parada é dita ({p.inner_text('#kitHonorNota')!r})")
        pdfs = gerar(p); c = pdfs[0]['texto'] if pdfs else ''
        ok('Representada, em conjunto, também por seu(a) sócio(a), Sr(a).' in c and 'SÓCIO UM DE TESTE' in c and 'SÓCIA DOIS DE TESTE' in c and 'mil duzentos e cinquenta reais e cinquenta centavos' in c, '5. o contrato com os dois e o honorário com os centavos por extenso')
        ok('sob nº ,' not in c and 'sob nº .' not in c and ', , inscrito' not in c, '5. o que falta da segunda sócia também sai em branco, sem buraco no texto')
        p.context.close()

        print('6. O link da tarefa')
        p = pagina(); abrir(p, 'k1', '&kit=1')
        p.wait_for_function("() => document.getElementById('ovKit').style.display === 'flex'", timeout=5000); nota_pronta(p)
        ok(p.url.endswith('clientes/editar.html?id=k1'), f'6. o ?kit=1 abre a janela e sai do endereço ({p.url[len(base):]})')
        p.reload(); p.wait_for_selector('#formArea:not([hidden])', timeout=10000); p.wait_for_timeout(500)
        ok(p.evaluate("() => document.getElementById('ovKit').style.display") != 'flex', '6. recarregar não abre de novo')
        abrir(p, 'k3', '&kit=1'); p.wait_for_selector('#sociosKit:not([hidden])', timeout=5000); p.wait_for_timeout(150)
        ok(foco(p) == 'trazer' and p.url.endswith('?id=k3'), f'6. na sociedade sem sócio, o link leva aos Sócios ({foco(p)})')
        # a ficha lida antes de a tela aparecer (a conferência do login demorando): o foco espera por ela, senão se perdia
        p.route('**/assets/js/recentes.js', lambda r: (time.sleep(1.5), r.continue_()))
        abrir(p, 'k3', '&kit=1'); p.wait_for_selector('#sociosKit:not([hidden])', timeout=5000); p.wait_for_timeout(150)
        ok(foco(p) == 'trazer', f'6. com a tela demorando a aparecer, o foco também chega ({foco(p)})')
        p.context.close()

        print('7. Sem honorário no sistema, e a leitura que falha')
        p = pagina(); abrir(p, 'k3')
        p.evaluate("() => { window.__mockDb.socios.push({ id: 'n1', cliente_id: 'k3', nome: 'DORA DE TESTE', cpf: null, eh_administrador: true }); }")
        abrir_de_novo = "window.__mockDb"   # o banco falso recomeça ao abrir a página: a sócia entra pela janela
        p.click('#btnAddSocio'); p.fill('#socio_nome', 'DORA DE TESTE'); p.click('#btnSocioSalvar'); p.wait_for_timeout(300)
        kit(p)
        ok(val(p, '#kitHonorario') == '' and p.inner_text('#kitHonorNota') == 'Sem honorário no sistema (nem na base de boletos, nem em proposta fechada): digite o do contrato.', f"7. a nota diz pra digitar ({p.inner_text('#kitHonorNota')!r})")
        p.context.close()
        p = pagina("window.__mockErroTabela = { cobrancas_config: 'permission denied' };"); abrir(p, 'k1'); kit(p)
        ok(val(p, '#kitHonorario') == '' and p.inner_text('#kitHonorNota') == 'Não consegui ler o honorário no sistema agora: digite o do contrato.', f"7. a leitura que falha é dita, sem virar \"sem honorário\" ({p.inner_text('#kitHonorNota')!r})")
        p.context.close()

        print('8. No celular')
        p = pagina(largura=390, altura=800); abrir(p, 'k1'); kit(p); foto(p, 'celular')
        caixa = p.evaluate("() => { const c = document.querySelector('#ovKit > div'); const r = c.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.right), c.scrollWidth - c.clientWidth]; }")
        ok(caixa[0] >= 0 and caixa[1] <= 390 and caixa[2] <= 0 and p.is_visible('#kitGerar'), f'8. a janela cabe na largura, sem rolagem de lado ({caixa})')
        p.context.close()

        ok(not avisos, f'nenhum alerta do navegador ({avisos})')
        b.close()
    srv.shutdown()
    for e in erros: print('  ✗ erro de JavaScript:', e)
    total = falhas + len(erros)
    print('\n' + ('tudo certo' if not total else f'{total} falha(s)'))
    sys.exit(1 if total else 0)

if __name__ == '__main__':
    main()
