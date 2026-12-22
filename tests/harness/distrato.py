"""
O distrato do contrato (a ficha da empresa, 11/12/2026, pedido do Samuel: "só apertar um botão e sair, inclusive com os
valores devidos pela empresa conforme o conta azul") — sem login e sem banco (o mock do conferir.py, com as empresas, os
sócios, a carteira, a Receita e o espelho do Conta Azul semeados só neste teste; nomes e números inventados). O relógio
fica parado em 11/12/2026; a BrasilAPI e o jsPDF do CDN são dublês.

    python tests/harness/distrato.py

Confere:
  1. quem não é sócio não vê o botão (os honorários vêm do Conta Azul, que só os sócios leem);
  2. a janela abre com o término e o início da Carteira, a data do documento no término, o regime, o motivo (falta de
     pagamento, com algo vencido), os dois sócios administradores do cadastro (o nome, o CPF, Sr./Sra.), a filial pela
     raiz do CNPJ, as pendências do relatório de situação fiscal e a exclusão do Simples pela Receita;
  3. o Conta Azul: as pessoas da empresa pelo nome e pela venda que o sistema lançou; a relação do que venceu até o
     término, sem a parcela perdida e a paga, o saldo da paga em parte, o total; o que vence depois (o dezembro, que segue
     devido) e o contrato que segue ativo lá, fora da relação;
  4. o PDF: o nome do arquivo e o texto (as partes, a filial, a falta de pagamento, a cláusula 2.4, o total por extenso, a
     tabela, os devedores solidários, a data e as assinaturas), sem o dezembro;
  5. desmarcar um item e mudar o texto de outro: o total e o PDF acompanham;
  6. procurar outra pessoa no Conta Azul e incluir; o nome com <img onerror> entra como texto;
  7. trocar o término: a data do documento e a relação acompanham;
  8. a empresa sem sócio no cadastro: o quadro de sócios da Receita; sem nada no Conta Azul, só sai com a confirmação, e o
     texto não dá quitação de nada;
  9. o Conta Azul que não deu pra ler: o distrato não sai; o "Tentar de novo";
 10. o cliente pessoa física: ele assina, sem devedor solidário, a declaração do IRPF na relação;
 11. no celular (390 px), a janela cabe na largura, sem rolagem de lado;
 12. o link da tarefa (?distrato=1, 22/12/2026): a janela abre sozinha, uma vez só (sai do endereço, e recarregar não
     abre de novo); quem não é sócio fica na ficha, com o porquê;
e nenhum erro de JavaScript. Termina com código 1 se alguma checagem falhar.
Pré-requisito: pip install playwright e python -m playwright install chromium
"""
import sys, json, pathlib
sys.dont_write_bytecode = True
try: sys.stdout.reconfigure(encoding='utf-8')
except Exception: pass
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from conferir import montar_site, servir

PERIGO = '<img src=x onerror="window.__pego=1"> QUALQUER'
CLIENTES = [
    {'id': 'c1', 'nome_principal': 'PADARIA EXEMPLO LTDA', 'nome_fantasia': 'PADARIA EXEMPLO', 'documento': '12345678000195', 'tipo_pessoa': 'PJ',
     'regime_tributario': 'Simples Nacional', 'natureza_juridica': 'Sociedade Empresária Limitada', 'logradouro': 'Rua das Flores', 'numero': '10',
     'complemento': None, 'bairro': 'Centro', 'cidade': 'Cidade de Teste', 'uf': 'RS', 'cep': '95660000', 'status': 'inativo', 'data_inicio_cliente': '2025-01-01'},
    {'id': 'c5', 'nome_principal': 'PADARIA EXEMPLO LTDA (FILIAL 01)', 'nome_fantasia': 'PADARIA EXEMPLO', 'documento': '12345678000276', 'tipo_pessoa': 'PJ',
     'regime_tributario': 'Simples Nacional', 'cidade': 'Outra Cidade', 'uf': 'RS', 'status': 'ativo'},
    {'id': 'c2', 'nome_principal': 'EMPRESA EXEMPLO LTDA', 'documento': '11111111000111', 'tipo_pessoa': 'PJ', 'regime_tributario': 'Lucro Presumido',
     'natureza_juridica': 'Sociedade Empresária Limitada', 'logradouro': 'Avenida Teste', 'numero': '100', 'bairro': 'Bairro Teste', 'cidade': 'Cidade de Teste',
     'uf': 'RS', 'cep': '95660000', 'status': 'ativo'},
    {'id': 'c7', 'nome_principal': 'FULANA DE TESTE', 'documento': '52998224725', 'tipo_pessoa': 'PF', 'logradouro': 'Rua das Pedras', 'numero': '5',
     'bairro': 'Centro', 'cidade': 'Cidade de Teste', 'uf': 'RS', 'cep': '95660000', 'status': 'ativo'},
]
SOCIOS = [
    {'id': 's1', 'cliente_id': 'c1', 'nome': 'SÓCIO ADMIN DE TESTE', 'cpf': '52998224725', 'eh_administrador': True, 'participacao_percentual': 50},
    {'id': 's2', 'cliente_id': 'c1', 'nome': 'SÓCIA DE TESTE', 'cpf': None, 'eh_administrador': True, 'participacao_percentual': 50},
]
CARTEIRA = [{'cliente_id': 'c1', 'entrada': '2025-01-07', 'saida': '2026-11-30'}]
RECEITA = [{'cliente_id': 'c1', 'autorizacao': 'ativa', 'situacao_fiscal_em': '2026-11-03',
            'pendencias': [{'orgao': 'Receita', 'titulo': 'Pendência - Débito (SIEF)'}, {'orgao': 'PGFN', 'titulo': 'Inscrição em Dívida Ativa'}]}]
def P(id, pessoa, nome, venc, comp, cat, total, pago=0, status='OVERDUE', desc='Venda'):
    return {'id': id, 'natureza': 'receita', 'fornecedor_cliente_id': pessoa, 'fornecedor_cliente_nome': nome, 'data_vencimento': venc, 'data_competencia': comp,
            'categorias': [{'id': 'k', 'nome': cat}], 'total': total, 'pago': pago, 'nao_pago': total - pago, 'status': status, 'descricao': desc}
CRI = 'PADARIA EXEMPLO LTDA'
PARCELAS = [
    P('a1', 'p1', CRI, '2026-09-25', '2026-08-31', 'HONORÁRIOS MENSAIS', 650, desc='Venda 900000001 / NFS-e:4411 - RPS:4411'),
    P('a2', 'p1', CRI, '2026-09-25', '2025-12-31', 'HONORÁRIOS MENSAIS', 180, desc='2/4 - Venda 900000002 2/4'),
    P('a3', 'p1', CRI, '2026-11-25', '2026-11-05', 'HONORÁRIO ADICIONAL ANUAL', 650, desc='Venda 900000003'),
    P('a4', 'p1', CRI, '2026-11-25', '2026-07-28', 'SERVIÇOS EXTRAS', 300, pago=100, status='PARTIAL', desc='3/3 - Venda 900000004 3/3'),
    P('a5', 'p1', CRI, '2026-12-10', '2026-11-30', 'HONORÁRIOS MENSAIS', 650, status='PENDING', desc='Venda 900000005 / NFS-e:77 - RPS:2203'),
    P('a6', 'p1', CRI, '2027-01-12', '2026-12-31', 'HONORÁRIOS MENSAIS', 650, status='PENDING'),
    P('a7', 'p1', CRI, '2026-10-26', '2026-09-30', 'HONORÁRIOS MENSAIS', 650, status='LOST', desc='Venda 900000007'),
    P('a8', 'p1', CRI, '2026-08-31', '2026-07-31', 'HONORÁRIOS MENSAIS', 650, pago=650, status='ACQUITTED', desc='Venda 900000010'),
    P('b1', 'p4', 'NOME ANTIGO DE TESTE ME', '2026-10-26', '2026-09-30', 'HONORÁRIOS MENSAIS', 500, desc='Venda 900000006 / NFS-e:4502 - RPS:4502'),
    P('j1', 'p2', 'JOÃO DA OFICINA', '2026-10-15', '2026-10-15', 'SERVIÇOS EXTRAS', 400, desc='Venda 900000008'),
    P('q1', 'p3', PERIGO, '2026-10-01', '2026-10-01', 'SERVIÇOS EXTRAS', 100, desc='Venda 900000011'),
    P('f1', 'p5', 'FULANA DE TESTE', '2026-05-29', '2026-05-29', 'IRPF ', 300, desc='Venda 900000009 / NFS-e:700 - RPS:700'),
]
VENDAS = [{'id': 'v1', 'ca_cliente_id': 'p4', 'cliente_id': 'c1', 'cliente_nome': 'NOME ANTIGO DE TESTE ME', 'situacao': 'lancada'}]
SEMEAR = """
(() => {
  let db;
  Object.defineProperty(window, '__mockDb', { configurable: true, get() { return db; }, set(v) {
    db = v;
    const fora = new Set(['c1', 'c2', 'c5', 'c7']);
    v.clientes = (v.clientes || []).filter(c => !fora.has(c.id)).concat(%(CLIENTES)s);
    v.socios = %(SOCIOS)s;
    v.carteira_info = (v.carteira_info || []).filter(c => !fora.has(c.cliente_id)).concat(%(CARTEIRA)s);
    v.receita_empresas = %(RECEITA)s;
    v.ca_parcelas = %(PARCELAS)s;
    v.ca_vendas_lancadas = %(VENDAS)s;
  } });
})();
""" % {k: json.dumps(v, ensure_ascii=False) for k, v in (('CLIENTES', CLIENTES), ('SOCIOS', SOCIOS), ('CARTEIRA', CARTEIRA), ('RECEITA', RECEITA), ('PARCELAS', PARCELAS), ('VENDAS', VENDAS))}
DUBLE_PDF = r"""
window.__pdfTextos = []; window.__pdfSalvo = null;
(() => {
  class Doc {
    constructor(){ window.__pdfTextos = []; this.paginas = 1; }
    text(t){ (Array.isArray(t) ? t : [t]).forEach(s => window.__pdfTextos.push(String(s))); return this; }
    splitTextToSize(t){ return [String(t)]; }
    getTextWidth(t){ return String(t).length * 4.6; }
    addPage(){ this.paginas++; return this; }
    getNumberOfPages(){ return this.paginas; }
    save(nome){ window.__pdfSalvo = nome; return this; }
  }
  for (const m of ['rect', 'line', 'setFont', 'setFontSize', 'setTextColor', 'setDrawColor', 'setFillColor', 'setLineWidth', 'setPage'])
    Doc.prototype[m] = function () { return this; };
  Object.defineProperty(window, 'jspdf', { value: { jsPDF: Doc }, writable: false });
})();
"""
TOUR = "(() => { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).startsWith('mr_tour_') ? 'ok' : g.call(this, k); }; })()"
RECEITA_API = {
    '12345678000195': {'cnpj': '12345678000195', 'opcao_pelo_simples': True, 'data_exclusao_do_simples': '2026-12-31',
                       'qsa': [{'nome_socio': 'NOME DA RECEITA', 'qualificacao_socio': 'Sócio-Administrador'}]},
    '11111111000111': {'cnpj': '11111111000111', 'opcao_pelo_simples': False, 'data_exclusao_do_simples': None,
                       'qsa': [{'nome_socio': 'BELTRANA QSA DE TESTE', 'qualificacao_socio': 'Sócio'}, {'nome_socio': 'FULANO QSA DE TESTE', 'qualificacao_socio': 'Sócio-Administrador'}]},
}

falhas = 0
def ok(cond, msg):
    global falhas
    print(('  ✓ ' if cond else '  ✗ ') + msg)
    if not cond: falhas += 1

def main():
    from playwright.sync_api import sync_playwright
    montar_site()
    srv, porta = servir(); base = f'http://127.0.0.1:{porta}/'
    erros, consultas = [], []
    def brasilapi(route):
        cnpj = route.request.url.rstrip('/').split('/')[-1]
        consultas.append(cnpj)
        dado = RECEITA_API.get(cnpj)
        route.fulfill(status=200 if dado else 404, content_type='application/json', body=json.dumps(dado or {'message': 'não encontrado'}))
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        def pagina(extra='', largura=1400):
            cx = b.new_context(viewport={'width': largura, 'height': 900}, timezone_id='America/Sao_Paulo')
            cx.route('**/cdnjs.cloudflare.com/**', lambda r: r.abort())   # o CDN fica de fora: entra o dublê do jsPDF
            cx.route('https://brasilapi.com.br/**', brasilapi)
            p = cx.new_page()
            p.clock.set_fixed_time('2026-12-11T10:00:00')
            p.on('pageerror', lambda e: erros.append(str(e)))
            for s in (TOUR, SEMEAR, DUBLE_PDF, extra):
                if s: p.add_init_script(s)
            return p
        def abrir(p, cliente):
            p.goto(base + f'clientes/editar.html?id={cliente}')
            p.wait_for_selector('#formArea:not([hidden])', timeout=10000)
            p.wait_for_selector('#btnDistrato', state='visible', timeout=5000)
            p.click('#btnDistrato')
            p.wait_for_function("() => !/Lendo/.test(document.getElementById('dsCaStatus').textContent)", timeout=8000)
            p.wait_for_timeout(150)
        textos = lambda p: p.evaluate('() => window.__pdfTextos')
        def gerar(p):
            p.evaluate('() => { window.__pdfTextos = []; window.__pdfSalvo = null; }')
            p.click('#dsGerar'); p.wait_for_timeout(200)
            return textos(p)
        val = lambda p, s: p.input_value(s)
        linhas_tabela = lambda p: p.eval_on_selector_all('#dsItens tbody tr', "trs => trs.map(tr => [tr.children[1].textContent, tr.querySelector('textarea').value, tr.children[3].textContent, tr.querySelector('input[type=checkbox]').checked])")

        print('1. Quem não é sócio não vê o botão')
        p = pagina("window.__mockEmail = 'fiscal@macedoereis.com.br';")
        p.goto(base + 'clientes/editar.html?id=c1')
        p.wait_for_selector('#formArea:not([hidden])', timeout=10000); p.wait_for_timeout(400)
        ok(not p.is_visible('#btnDistrato') and p.is_visible('#btnKitBoasVindas'), '1. o kit, sim; o distrato, não')
        p.context.close()

        print('2. A janela abre com o que o sistema sabe')
        p = pagina()
        abrir(p, 'c1')
        p.wait_for_selector('#dsExclWrap:not([hidden])', timeout=5000)
        ok(p.is_visible('#ovDistrato') and p.is_visible('#dsTitulo') and p.is_visible('#dsGerar'), '2. a janela, com o título e o botão de gerar à vista')
        ok((val(p, '#dsTermino'), val(p, '#dsData'), val(p, '#dsInicio')) == ('2026-11-30', '2026-11-30', '2025-01-07'), f"2. o término e o início da Carteira, a data no término ({val(p, '#dsTermino')}, {val(p, '#dsData')}, {val(p, '#dsInicio')})")
        ok(val(p, '#dsRegime') == 'Simples Nacional' and val(p, '#dsMotivo') == 'pagamento', f"2. o regime e o motivo ({val(p, '#dsRegime')}, {val(p, '#dsMotivo')})")
        emp = p.inner_text('#dsEmpresa')
        ok('PADARIA EXEMPLO LTDA' in emp and '12.345.678/0001-95' in emp and 'saída na Carteira em 30/11/2026' in emp, f'2. a empresa, o CNPJ e a saída ({emp!r})')
        ok((val(p, '#dsAss1'), val(p, '#dsNome1'), val(p, '#dsCpf1'), val(p, '#dsTrat1'), val(p, '#dsPapel1')) == ('s:s1', 'SÓCIO ADMIN DE TESTE', '529.982.247-25', 'm', 'administrador'),
           f"2. o assinante 1: o sócio administrador ({val(p, '#dsNome1')}, {val(p, '#dsCpf1')})")
        ok((val(p, '#dsAss2'), val(p, '#dsNome2'), val(p, '#dsTrat2')) == ('s:s2', 'SÓCIA DE TESTE', 'f'), f"2. o assinante 2: a outra administradora, Sra. ({val(p, '#dsNome2')}, {val(p, '#dsTrat2')})")
        ok(p.locator('#dsAss1 option', has_text='NOME DA RECEITA').count() == 0, '2. com sócios no cadastro, o quadro da Receita não entra')
        ok('12.345.678/0002-76' in p.inner_text('#dsFiliaisTxt') and p.is_checked('#dsFiliais'), f"2. a filial pela raiz do CNPJ ({p.inner_text('#dsFiliaisTxt')!r})")
        pend = p.inner_text('#dsPendTxt')
        ok('na Receita Federal e na Procuradoria-Geral da Fazenda Nacional' in pend and '03/11/2026' in pend and p.is_checked('#dsPend'), f'2. as pendências do relatório ({pend!r})')
        ok('01/01/2027' in p.inner_text('#dsExclTxt') and p.is_checked('#dsExcl'), f"2. a exclusão do Simples pela Receita ({p.inner_text('#dsExclTxt')!r})")
        ok(consultas == ['12345678000195'], f'2. a Receita consultada uma vez, pelo CNPJ ({consultas})')

        print('3. O Conta Azul')
        pessoas = p.eval_on_selector_all('#dsPessoas input', 'els => els.map(e => [e.dataset.dsPessoa, e.checked])')
        ok(sorted(pessoas) == [['p1', True], ['p4', True]], f'3. as pessoas: pelo nome e pela venda que o sistema lançou ({pessoas})')
        tab = linhas_tabela(p)
        esperado = [['25/09/2026', 'honorários de 08/2026 (NFS-e nº 4411)', '650,00', True], ['25/09/2026', 'parcela 2/4 do parcelamento dos honorários de 12/2025', '180,00', True],
                    ['26/10/2026', 'honorários de 09/2026 (NFS-e nº 4502)', '500,00', True],
                    ['25/11/2026', 'saldo da parcela 3/3 dos serviços extraordinários faturados em 28/07/2026', '200,00', True], ['25/11/2026', 'honorário adicional anual de 2026', '650,00', True]]
        ok(tab == esperado, f'3. o que venceu até o término, sem a perdida e a paga, com o saldo ({tab})')
        ok(p.inner_text('#dsTotal') == '2.180,00', f"3. o total ({p.inner_text('#dsTotal')})")
        dep = p.inner_text('#dsDepois')
        ok('10/12/2026 · honorários de 11/2026 (NFS-e nº 77) · R$ 650,00' in dep and 'seguem devidos' in dep, f'3. o dezembro fora da relação, seguindo devido ({dep!r})')
        ok('1 parcela de competência depois do término (R$ 650,00, vencendo até 01/2027)' in dep and 'Encerre-o no Conta Azul' in dep, '3. o contrato que segue ativo no Conta Azul')
        ok(p.is_enabled('#dsGerar'), '3. dá pra gerar')

        print('4. O PDF')
        t = gerar(p)
        tudo = '\n'.join(t)
        ok(p.evaluate('() => window.__pdfSalvo') == 'Distrato - PADARIA EXEMPLO LTDA.pdf', f"4. o nome do arquivo ({p.evaluate('() => window.__pdfSalvo')})")
        ok('PADARIA EXEMPLO LTDA, com sede na Rua das Flores, 10, Centro, no município de Cidade de Teste/RS, CEP 95660-000, inscrita no CNPJ sob o nº 12.345.678/0001-95, neste ato representada por seu sócio administrador, Sr. SÓCIO ADMIN DE TESTE, inscrito no CPF sob o nº 529.982.247-25.' in tudo, '4. a contratante')
        ok('que abrange a matriz e a filial da CONTRATANTE (CNPJ nº 12.345.678/0002-76), com término da prestação dos serviços em 30/11/2026.' in tudo
           and '1.2 O encerramento decorre da falta de pagamento dos honorários listados na cláusula 4ª.' in tudo and 'cujos serviços tiveram início em 07/01/2025' in tudo, '4. a filial, o término, o motivo e o início')
        ok('conforme o relatório de situação fiscal de 03/11/2026, e da sua exclusão do Simples Nacional a partir de 01/01/2027.' in tudo, '4. a cláusula 2.4: as pendências e a exclusão')
        ok('4.1 A CONTRATANTE reconhece dever à CONTRATADA R$ 2.180,00 (dois mil cento e oitenta reais)' in tudo, '4. o total por extenso')
        ok('Honorários de 08/2026 (NFS-e nº 4411) e parcela 2/4 do parcelamento dos honorários de 12/2025' in t and 'Saldo da parcela 3/3 dos serviços extraordinários faturados em 28/07/2026 e honorário adicional anual de 2026' in t
           and '830,00' in t and '850,00' in t and '2.180,00' in t, '4. a tabela: uma linha por vencimento')
        ok('10/12/2026' not in tudo and '12/01/2027' not in tudo and '4.2 A relação acima traz os valores vencidos até 30/11/2026.' in tudo, '4. sem o dezembro, e a 4.2 não dá quitação do resto')
        ok('4.5 Assinam este distrato, como devedores solidários e principais pagadores dos valores desta cláusula, os sócios da CONTRATANTE, SÓCIO ADMIN DE TESTE e SÓCIA DE TESTE.' in tudo, '4. os devedores solidários')
        ok('Três Coroas, 30 de Novembro de 2026.' in t and 'Por PADARIA EXEMPLO LTDA (CONTRATANTE) e por si, como devedor solidário' in t and 'Sócia da CONTRATANTE, como devedora solidária' in t, '4. a data e as assinaturas')
        ok('Distrato gerado, com R$ 2.180,00 em aberto' in p.inner_text('#dsMsg'), f"4. o aviso ({p.inner_text('#dsMsg')!r})")

        print('5. Desmarcar um item e mudar o texto de outro')
        p.locator('#dsItens tbody tr').nth(4).locator('input[type=checkbox]').uncheck()
        p.locator('#dsItens tbody tr').nth(2).locator('textarea').fill('honorários de setembro de 2026')
        ok(p.inner_text('#dsTotal') == '1.530,00', f"5. o total sem o adicional ({p.inner_text('#dsTotal')})")
        t = gerar(p); tudo = '\n'.join(t)
        ok('R$ 1.530,00 (mil quinhentos e trinta reais)' in tudo and 'Honorários de setembro de 2026' in t and 'Saldo da parcela 3/3 dos serviços extraordinários faturados em 28/07/2026' in t
           and 'adicional anual' not in tudo and '200,00' in t, '5. o PDF acompanha')

        print('6. Procurar outra pessoa no Conta Azul')
        p.fill('#dsBusca', 'joao oficina'); p.wait_for_timeout(100)
        ok(p.locator('#dsAchados [data-ds-incluir="p2"]').count() == 1, '6. achou pelo nome, sem acento')
        p.click('#dsAchados [data-ds-incluir="p2"]'); p.wait_for_timeout(300)
        ok(p.is_checked('#dsPessoas input[data-ds-pessoa="p2"]') and any(r[0] == '15/10/2026' and r[1] == 'serviços extraordinários faturados em 15/10/2026' for r in linhas_tabela(p)), '6. incluída, com o item dela')
        ok(p.inner_text('#dsTotal') == '1.930,00', f"6. o total, com o desmarcado ainda fora ({p.inner_text('#dsTotal')})")
        p.fill('#dsBusca', 'qualquer'); p.wait_for_timeout(100)
        ok('<img src=x' in p.inner_text('#dsAchados') and p.locator('#dsAchados img').count() == 0 and p.evaluate('() => window.__pego') is None, '6. o nome com <img onerror> entra como texto')
        p.fill('#dsBusca', '')

        print('7. Trocar o término')
        p.fill('#dsTermino', '2026-10-31'); p.dispatch_event('#dsTermino', 'change'); p.wait_for_timeout(150)
        datas = [r[0] for r in linhas_tabela(p)]
        ok(val(p, '#dsData') == '2026-10-31' and datas == ['25/09/2026', '25/09/2026', '15/10/2026', '26/10/2026'], f"7. a data acompanha, e a relação vai até 31/10 ({val(p, '#dsData')}, {datas})")
        ok(p.inner_text('#dsTotal') == '1.730,00', f"7. o total ({p.inner_text('#dsTotal')})")
        dep = p.inner_text('#dsDepois')
        ok('25/11/2026 · saldo da parcela 3/3 dos serviços extraordinários faturados em 28/07/2026 · R$ 200,00' in dep and '3 parcelas de competência depois do término (R$ 1.950,00, vencendo até 01/2027)' in dep, f'7. o saldo segue devido; o adicional e o resto, do contrato ({dep!r})')
        ok(p.is_visible('#dsExclWrap'), '7. a exclusão de 01/01/2027 segue depois do término')
        p.click('#dsCancelar')
        ok(not p.is_visible('#ovDistrato'), '7. o Cancelar fecha a janela')
        p.context.close()

        print('8. A empresa sem sócio no cadastro e sem nada no Conta Azul')
        p = pagina()
        abrir(p, 'c2')
        p.wait_for_selector('#dsAss1 option[value="r:0"]', state='attached', timeout=5000)
        ok((val(p, '#dsAss1'), val(p, '#dsNome1'), val(p, '#dsCpf1'), val(p, '#dsPapel1')) == ('r:0', 'FULANO QSA DE TESTE', '', 'administrador'), f"8. o administrador do quadro da Receita, sem o CPF ({val(p, '#dsNome1')})")
        ok(val(p, '#dsAss2') == '' and 'quadro de sócios da Receita' in p.inner_text('#dsAssNota'), f"8. o assinante 2 em branco e o aviso ({p.inner_text('#dsAssNota')!r})")
        ok('sem a saída na Carteira' in p.inner_text('#dsEmpresa') and val(p, '#dsTermino') == '2026-12-11' and val(p, '#dsMotivo') == 'nenhum', '8. sem a saída: o término é hoje, sem motivo')
        ok('Não achei esta empresa no Conta Azul' in p.inner_text('#dsCaStatus') and not p.is_enabled('#dsGerar'), '8. sem ninguém no Conta Azul, o botão fica desligado')
        p.check('#dsSemCaOk')
        ok(p.is_enabled('#dsGerar'), '8. com a confirmação, liga')
        t = gerar(p); tudo = '\n'.join(t)
        ok('4.1 Este distrato não dá quitação de valores devidos pelos serviços prestados até o encerramento' in tudo and '4.5' not in tudo and 'devedor' not in tudo, '8. sem a relação: não dá quitação de nada, sem devedor solidário')
        ok('como o IRPJ e a CSLL do 1º trimestre de 2027 e a ECF do ano-calendário de 2027' in tudo and 'neste ato representada por seu sócio administrador, Sr. FULANO QSA DE TESTE.' in tudo, '8. o Presumido e o sócio da Receita no texto')
        ok(not p.is_visible('#dsExclWrap') and not p.is_visible('#dsPendWrap') and not p.is_visible('#dsFiliaisWrap'), '8. sem a exclusão, as pendências e as filiais')
        p.context.close()

        print('9. O Conta Azul que não deu pra ler')
        p = pagina("window.__mockErroTabela = { ca_parcelas: 'permission denied' };")
        abrir(p, 'c1')
        ok('Não consegui ler o Conta Azul agora' in p.inner_text('#dsCaStatus') and not p.is_enabled('#dsGerar') and p.locator('#dsItens table').count() == 0, '9. o distrato não sai')
        p.evaluate('() => { delete window.__mockErroTabela; }')
        p.click('#dsCaDeNovo')
        p.wait_for_selector('#dsItens table', timeout=5000)
        ok(p.is_enabled('#dsGerar') and p.inner_text('#dsTotal') == '2.180,00', '9. o "Tentar de novo" lê e libera')
        p.context.close()

        print('10. O cliente pessoa física')
        consultas.clear()
        p = pagina()
        abrir(p, 'c7')
        ok(p.text_content('#dsAssTitulo') == 'Quem assina (o cliente)' and not p.is_visible('#dsAss2Linha') and not p.is_visible('#dsSolidariosWrap'), '10. ele assina sozinho')
        ok((val(p, '#dsNome1'), val(p, '#dsCpf1'), val(p, '#dsTrat1')) == ('FULANA DE TESTE', '529.982.247-25', 'f'), f"10. o nome, o CPF e a Sra. ({val(p, '#dsNome1')})")
        tab = linhas_tabela(p)
        ok(tab == [['29/05/2026', 'declaração do IRPF faturada em 29/05/2026 (NFS-e nº 700)', '300,00', True]], f'10. a declaração do IRPF na relação ({tab})')
        t = gerar(p); tudo = '\n'.join(t)
        ok('FULANA DE TESTE, inscrita no CPF sob o nº 529.982.247-25, residente na Rua das Pedras, 5, Centro, no município de Cidade de Teste/RS, CEP 95660-000.' in tudo
           and 'devedor' not in tudo and 'CONTRATANTE' in t, '10. a pessoa física no texto, sem devedor solidário')
        ok(consultas == [], f'10. a Receita não é consultada ({consultas})')
        p.context.close()

        print('11. No celular')
        p = pagina(largura=390)
        abrir(p, 'c1')
        caixa = p.evaluate("() => { const c = document.querySelector('#ovDistrato > [role=dialog]'); const r = c.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.right), c.scrollWidth - c.clientWidth]; }")
        ok(caixa[0] >= 0 and caixa[1] <= 390 and caixa[2] <= 0 and p.is_visible('#dsGerar'), f'11. a janela cabe na largura, sem rolagem de lado (a tabela rola na caixa dela) ({caixa})')
        p.context.close()

        print('12. O link da tarefa')
        p = pagina()
        p.goto(base + 'clientes/editar.html?id=c1&distrato=1')
        p.wait_for_function("() => document.getElementById('ovDistrato').style.display === 'flex'", timeout=10000)
        p.wait_for_function("() => !/Lendo/.test(document.getElementById('dsCaStatus').textContent)", timeout=8000)
        ok(p.url.endswith('clientes/editar.html?id=c1') and p.is_enabled('#dsGerar') and p.inner_text('#dsTotal') == '2.180,00', f"12. a janela abre pronta, e o pedido sai do endereço ({p.url[len(base):]})")
        p.reload(); p.wait_for_selector('#formArea:not([hidden])', timeout=10000); p.wait_for_timeout(500)
        ok(p.evaluate("() => document.getElementById('ovDistrato').style.display") != 'flex', '12. recarregar não abre de novo')
        p.context.close()
        p = pagina("window.__mockEmail = 'fiscal@macedoereis.com.br';")
        p.goto(base + 'clientes/editar.html?id=c1&distrato=1')
        p.wait_for_selector('#formError.is-visible', timeout=10000)
        ok('Quem gera o distrato são os sócios' in p.inner_text('#formError') and p.evaluate("() => document.getElementById('ovDistrato').style.display") != 'flex', f"12. quem não é sócio fica na ficha, com o porquê ({p.inner_text('#formError')!r})")
        p.context.close()
        b.close()
    srv.shutdown()
    for e in erros: print('  ✗ erro de JavaScript:', e)
    total = falhas + len(erros)
    print('\n' + ('tudo certo' if not total else f'{total} falha(s)'))
    sys.exit(1 if total else 0)

if __name__ == '__main__':
    main()
