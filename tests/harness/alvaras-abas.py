"""
As abas dos Alvarás (Societário › Alvarás, 11/12/2026, pedido da Adaini, pelo Samuel) — sem login e sem banco (o mock do
conferir.py, com os alvarás semeados só neste teste; nomes e números inventados).

    python tests/harness/alvaras-abas.py

Confere:
  1. os números do alto e o Todos sem os dos Bombeiros (o vencido dos Bombeiros fora do Vencidos), e a aba Bombeiros só
     com eles (o tipo da lista, o APPCI digitado e o pelo órgão), com o texto de que o escritório só avisa o cliente;
  2. a busca: o que está do outro lado ganha o atalho "Ver lá", nos dois sentidos;
  3. o novo encaminhado (o primeiro alvará, ainda não emitido): a Situação esconde o número, o vencimento e a leitura do
     documento; grava sem número e sem vencimento (mesmo com um número digitado antes), com a linha do tempo; aparece no
     Todos com a etiqueta e na aba Encaminhados, fora dos Vigentes;
  4. o "Alvará emitido": o aviso e os botões da janela, o número e o vencimento gravados, a linha do tempo, e ele vai pros
     Vigentes;
  5. o novo dos Bombeiros cadastrado com o Todos aberto: a tela vai pra aba dos Bombeiros, onde ele está;
  6. a janela dos Bombeiros: o aviso (o vencido, com o que fazer) e o botão "Registrar o vencimento novo";
  7. o status "Encaminhado (1ª vez)" escolhido na janela: a linha do tempo e a aba;
  8. o "Qual?" só aparece no tipo Outro;
  9. no celular (390 px): os números em duas colunas, sem rolagem de lado;
e o nome com <img onerror> entra como texto, e nenhum erro de JavaScript.
Termina com código 1 se alguma checagem falhar. Pré-requisito: pip install playwright e python -m playwright install chromium
"""
import sys, json, pathlib, datetime
sys.dont_write_bytecode = True
try: sys.stdout.reconfigure(encoding='utf-8')
except Exception: pass
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from conferir import montar_site, servir

LOC, SANIT, FUNC, AVCB = 'Alvará de Localização', 'Alvará Sanitário (Vigilância Sanitária)', 'Alvará de Funcionamento', 'Alvará do Corpo de Bombeiros (AVCB)'
PERIGO = 'SERRARIA <img src=x onerror="window.__pego=1">'
EM10 = (datetime.date.today() + datetime.timedelta(days=10)).isoformat()
SEMEAR = """
(() => {
  let db;
  const A = (id, cliente_id, nome, tipo, venc, o = {}) => ({ id, cliente_id, tipo, numero: null, orgao: 'Prefeitura de Teste', cidade: 'Cidade de Teste', responsavel: 'Adaini',
    vencimento: venc, recorrencia: 'nenhuma', link_drive: null, observacoes: null, status: 'vigente', created_at: '2026-08-01T12:00:00Z', clientes: { nome_principal: nome }, ...o });
  Object.defineProperty(window, '__mockDb', { configurable: true, get() { return db; }, set(v) {
    db = v;
    v.clientes = [...(v.clientes || []), { id: 'c3', nome_principal: 'MERCADO NOVO ME', cidade: 'Cidade de Teste' }];
    v.alvaras = [
      A('l1', 'c1', 'PADARIA EXEMPLO LTDA', %(LOC)s, null, { numero: '1001' }),
      A('l2', 'c1', 'PADARIA EXEMPLO LTDA', %(SANIT)s, '2020-01-01', { numero: '22/2019' }),
      A('l3', 'c1', 'PADARIA EXEMPLO LTDA', %(FUNC)s, %(EM10)s, { numero: '3003' }),
      A('l4', 'c2', 'EMPRESA EXEMPLO LTDA', %(LOC)s, '2026-11-01', { status: 'em_renovacao' }),
      A('l5', 'c2', 'EMPRESA EXEMPLO LTDA', %(SANIT)s, null, { status: 'a_confirmar' }),
      A('b1', 'c1', 'PADARIA EXEMPLO LTDA', %(AVCB)s, '2020-01-01', { numero: 'A0001', orgao: 'Corpo de Bombeiros' }),
      A('b2', 'c1', 'PADARIA EXEMPLO LTDA', 'APPCI', '2035-05-05', { numero: 'P-77', orgao: 'Corpo de Bombeiros' }),
      A('b3', 'c4', %(PERIGO)s, 'Certificado de prevenção', '2035-06-06', { numero: 'C-1', orgao: 'CBMRS' }),
    ];
    v.alvara_historico = [];
  } });
})();
""" % {k: json.dumps(v, ensure_ascii=False) for k, v in (('LOC', LOC), ('SANIT', SANIT), ('FUNC', FUNC), ('AVCB', AVCB), ('PERIGO', PERIGO), ('EM10', EM10))}
TOUR = "(() => { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).startsWith('mr_tour_') ? 'ok' : g.call(this, k); }; })()"

falhas = 0
def ok(cond, msg):
    global falhas
    print(('  ✓ ' if cond else '  ✗ ') + msg)
    if not cond: falhas += 1

def banco(p, tabela='alvaras'):
    return p.evaluate(f"() => JSON.parse(JSON.stringify(window.__mockDb.{tabela}))")
def ids(p):
    return p.eval_on_selector_all('#lista .alv-card', 'els => els.map(e => e.dataset.id)')
def numeros(p):
    return {f: p.inner_text(f'.fa-focus-card[data-f="{f}"] .fc-num') for f in ('vencidos', 'prox30', 'vigentes', 'renovacao', 'encaminhados', 'aconfirmar', 'todos', 'bombeiros')}
def aba(p, f):
    p.click(f'.fa-focus-card[data-f="{f}"]'); p.wait_for_timeout(150)
def ativa(p):
    return p.get_attribute('.fa-focus-card.is-active', 'data-f')
def historico(p, alv):
    return [h['descricao'] for h in banco(p, 'alvara_historico') if h['alvara_id'] == alv]

def main():
    from playwright.sync_api import sync_playwright
    montar_site()
    srv, porta = servir(); base = f'http://127.0.0.1:{porta}/'
    erros, dialogos = [], []
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        p = b.new_page(viewport={'width': 1400, 'height': 1000})
        p.on('pageerror', lambda e: erros.append(str(e)))
        p.on('dialog', lambda d: (dialogos.append(d.message), d.accept()))
        p.add_init_script(TOUR); p.add_init_script(SEMEAR)

        print('1. Os dos Bombeiros fora do Todos, numa aba só deles')
        p.goto(base + 'societario-alvaras.html')
        p.wait_for_selector('#lista .alv-card', timeout=8000)
        n = numeros(p)
        ok(n == {'vencidos': '2', 'prox30': '1', 'vigentes': '2', 'renovacao': '1', 'encaminhados': '0', 'aconfirmar': '1', 'todos': '5', 'bombeiros': '3'}, f'1. os números do alto, sem os dos Bombeiros ({n})')
        etq = lambda i: p.eval_on_selector_all(f'.alv-card[data-id="{i}"] .pill', 'els => els.map(e => e.textContent)')
        ok(etq('l4') == ['Vencido', 'Em renovação'] and etq('l2') == ['Vencido'], f'1. o vencido que já está em renovação com as duas etiquetas ({etq("l4")}, {etq("l2")})')
        ok(sorted(ids(p)) == ['l1', 'l2', 'l3', 'l4', 'l5'] and ativa(p) == 'todos', f'1. o Todos só com os do escritório ({ids(p)})')
        ok(not p.is_visible('#notaAba'), '1. o Todos sem texto em cima')
        aba(p, 'vencidos')
        ok(sorted(ids(p)) == ['l2', 'l4'], f'1. o Vencidos sem o vencido dos Bombeiros ({ids(p)})')
        aba(p, 'bombeiros')
        ok(ids(p) == ['b1', 'b2', 'b3'], f'1. a aba Bombeiros: o AVCB, o APPCI digitado e o do órgão CBMRS ({ids(p)})')
        nota = p.inner_text('#notaAba')
        ok(p.is_visible('#notaAba') and 'não encaminha a renovação' in nota and 'avisar o cliente' in nota, f'1. o texto da aba ({nota!r})')
        ok(p.get_attribute('.fa-focus-card[data-f="bombeiros"]', 'aria-pressed') == 'true' and p.get_attribute('.fa-focus-card[data-f="todos"]', 'aria-pressed') == 'false', '1. a aba aberta com o aria-pressed')
        ok(p.inner_text('.alv-card[data-id="b1"] .pill') == 'Vencido', '1. o vencido dos Bombeiros com a etiqueta')
        card = p.inner_text('.alv-card[data-id="b3"] .alv-empresa')
        ok('<img src=x' in card and p.locator('#lista img').count() == 0 and p.evaluate('() => window.__pego') is None, f'1. o nome com <img onerror> entra como texto ({card!r})')

        print('2. A busca acha o que está do outro lado')
        aba(p, 'todos')
        p.fill('#searchInput', 'serraria'); p.wait_for_timeout(200)
        outra = p.inner_text('#outraAba')
        ok(ids(p) == [] and p.is_visible('#outraAba') and 'Mais 1 alvará com essa busca na aba Bombeiros' in outra, f'2. no Todos, nada, e o atalho pros Bombeiros ({outra!r})')
        p.click('#btnOutraAba'); p.wait_for_timeout(200)
        ok(ativa(p) == 'bombeiros' and ids(p) == ['b3'] and not p.is_visible('#outraAba'), f'2. "Ver lá" abre a aba dos Bombeiros com a busca ({ids(p)})')
        p.fill('#searchInput', 'padaria'); p.wait_for_timeout(200)
        outra = p.inner_text('#outraAba')
        ok(ids(p) == ['b1', 'b2'] and 'Mais 3 alvarás com essa busca na aba Todos' in outra, f'2. e o contrário: dos Bombeiros pro Todos ({outra!r})')
        p.fill('#searchInput', ''); p.wait_for_timeout(150)
        ok(not p.is_visible('#outraAba'), '2. sem busca, sem atalho')
        aba(p, 'todos')

        print('3. O primeiro alvará, encaminhado')
        p.click('#btnNovo'); p.wait_for_timeout(200)
        ok(p.input_value('#nSituacao') == 'vigente' and p.is_visible('#nNumero') and p.is_visible('#nVenc') and p.is_visible('#aBtnEscolher') and not p.is_visible('#nEncHint'), '3. o novo abre como já emitido, com tudo')
        p.select_option('#nCliente', 'c3'); p.select_option('#nTipo', LOC); p.fill('#nNumero', '999'); p.fill('#nVenc', '2030-01-01')
        p.select_option('#nSituacao', 'encaminhado'); p.wait_for_timeout(150)
        ok(not p.is_visible('#nNumero') and not p.is_visible('#nVenc') and not p.is_visible('#nRecorr') and not p.is_visible('#aBtnEscolher') and p.is_visible('#nEncHint'),
           '3. encaminhado: sem o número, o vencimento, a recorrência e a leitura do documento, e com o que fazer quando sair')
        ok('quem acompanha' in p.inner_text('#nRespDica'), '3. o responsável: quem acompanha até sair')
        p.select_option('#nResp', 'Adaini')
        antes = len(banco(p))
        p.click('#nSalvar'); p.wait_for_timeout(700)
        novo = [a for a in banco(p) if a['cliente_id'] == 'c3']
        ok(len(banco(p)) == antes + 1 and len(novo) == 1 and novo[0]['status'] == 'encaminhado' and novo[0]['numero'] is None and novo[0]['vencimento'] is None and novo[0]['recorrencia'] == 'nenhuma',
           f'3. grava encaminhado, sem número e sem vencimento, mesmo com eles digitados antes ({novo})')
        enc = novo[0]['id']
        ok(historico(p, enc) == ['Cadastrado como o primeiro alvará da empresa: encaminhado, ainda não emitido.'], f'3. a linha do tempo ({historico(p, enc)})')
        ok(ativa(p) == 'todos' and enc in ids(p), '3. aparece no Todos')
        ok(p.inner_text(f'.alv-card[data-id="{enc}"] .pill') == 'Encaminhado (1ª vez)' and 'Aguardando a emissão' in p.inner_text(f'.alv-card[data-id="{enc}"] .alv-meta'),
           '3. com a etiqueta e "Aguardando a emissão"')
        n = numeros(p)
        ok(n['encaminhados'] == '1' and n['vigentes'] == '2' and n['todos'] == '6', f'3. os números: 1 encaminhado, fora dos vigentes ({n})')
        aba(p, 'encaminhados')
        ok(ids(p) == [enc] and 'Alvará emitido' in p.inner_text('#notaAba'), f'3. a aba Encaminhados ({ids(p)})')
        p.click('#btnNovo'); p.wait_for_timeout(150)
        ok(p.input_value('#nSituacao') == 'vigente' and p.is_visible('#nNumero'), '3. o novo seguinte volta a abrir como já emitido')
        p.click('#nCancelar')

        print('4. O "Alvará emitido"')
        p.click(f'.alv-card[data-id="{enc}"]'); p.wait_for_timeout(500)
        txt = p.inner_text('#dConcBanner')
        ok(p.is_visible('#dConcBanner') and 'ainda não emitido' in txt, f'4. o aviso da janela ({txt!r})')
        ok(p.input_value('#dStatus') == 'encaminhado' and p.is_visible('#dEmitido') and not p.is_visible('#dRenovar'), '4. o status e o botão "Alvará emitido" no lugar do Renovar')
        p.fill('#dNumero', '123/2026'); p.fill('#dVenc', '2027-12-31')
        p.click('#dEmitido'); p.wait_for_timeout(700)
        linha = next(a for a in banco(p) if a['id'] == enc)
        ok(linha['status'] == 'vigente' and linha['numero'] == '123/2026' and linha['vencimento'] == '2027-12-31', f'4. grava vigente, com o número e o vencimento ({linha["status"]}, {linha["numero"]}, {linha["vencimento"]})')
        ok(historico(p, enc)[-1] == 'Alvará emitido: nº 123/2026, vence em 31/12/2027.', f'4. a linha do tempo ({historico(p, enc)[-1]!r})')
        ok(not p.is_visible('#dEmitido') and p.is_visible('#dRenovar') and p.input_value('#dStatus') == 'vigente' and not p.is_visible('#dConcBanner'), '4. a janela vira a de um vigente')
        p.click('#dClose')
        n = numeros(p)
        ok(n['encaminhados'] == '0' and n['vigentes'] == '3' and ids(p) == [], f'4. sai dos Encaminhados e vai pros Vigentes ({n})')

        print('5. O novo dos Bombeiros com o Todos aberto')
        aba(p, 'todos')
        p.click('#btnNovo'); p.wait_for_timeout(200)
        p.select_option('#nCliente', 'c3'); p.select_option('#nTipo', AVCB); p.fill('#nNumero', 'B-500'); p.fill('#nVenc', '2031-03-03'); p.select_option('#nResp', 'Adaini')
        p.click('#nSalvar'); p.wait_for_timeout(700)
        nb = next(a for a in banco(p) if a.get('numero') == 'B-500')
        ok(nb['status'] == 'vigente' and ativa(p) == 'bombeiros' and nb['id'] in ids(p), f'5. a tela vai pra aba dos Bombeiros, onde ele está ({ativa(p)}, {ids(p)})')
        ok(numeros(p)['bombeiros'] == '4' and numeros(p)['todos'] == '6', '5. os números acompanham')

        print('6. A janela dos Bombeiros')
        p.click('.alv-card[data-id="b2"]'); p.wait_for_timeout(500)
        txt = p.inner_text('#dConcBanner')
        ok('não encaminha a renovação' in txt and 'alv-enc-banner' in p.get_attribute('#dConcBanner', 'class'), f'6. o aviso ({txt!r})')
        ok(p.inner_text('#dRenovar') == 'Registrar o vencimento novo' and not p.is_visible('#dEmitido'), '6. o botão "Registrar o vencimento novo"')
        p.fill('#dVenc', '2036-05-05'); p.click('#dRenovar'); p.wait_for_timeout(700)
        ok(next(a for a in banco(p) if a['id'] == 'b2')['vencimento'] == '2036-05-05' and p.inner_text('#dRenovar') == 'Registrar o vencimento novo', '6. grava e o botão segue com o mesmo nome')
        p.click('#dClose')
        p.click('.alv-card[data-id="b1"]'); p.wait_for_timeout(500)
        txt = p.inner_text('#dConcBanner')
        ok('Vencido em 01/01/2020' in txt and 'avise o cliente' in txt and 'alv-venc-banner' in p.get_attribute('#dConcBanner', 'class'), f'6. o vencido dos Bombeiros: avisar o cliente ({txt!r})')
        p.click('#dClose')

        print('7. O status escolhido na janela')
        aba(p, 'todos')
        p.click('.alv-card[data-id="l1"]'); p.wait_for_timeout(500)
        ok(p.is_visible('#dRenovar') and not p.is_visible('#dEmitido'), '7. (um vigente: o Renovar)')
        p.select_option('#dStatus', 'encaminhado'); p.click('#dSalvar'); p.wait_for_timeout(700)
        ok(next(a for a in banco(p) if a['id'] == 'l1')['status'] == 'encaminhado' and historico(p, 'l1')[-1] == 'Status alterado para: Encaminhado (1ª vez).', f'7. grava, com a linha do tempo ({historico(p, "l1")})')
        ok(p.is_visible('#dEmitido') and not p.is_visible('#dRenovar') and 'ainda não emitido' in p.inner_text('#dConcBanner'), '7. a janela vira a do encaminhado')
        p.click('#dClose')
        ok(numeros(p)['encaminhados'] == '1', '7. e ele entra na aba Encaminhados')

        print('8. O "Qual?" só no tipo Outro')
        p.click('#btnNovo'); p.wait_for_timeout(200)
        ok(not p.is_visible('#nTipoOutro'), '8. escondido ao abrir')
        p.select_option('#nTipo', '__outro__'); p.wait_for_timeout(100)
        ok(p.is_visible('#nTipoOutro'), '8. aparece no Outro')
        p.select_option('#nTipo', LOC); p.wait_for_timeout(100)
        ok(not p.is_visible('#nTipoOutro'), '8. e some de novo')
        p.click('#nCancelar')

        print('9. No celular')
        p.set_viewport_size({'width': 390, 'height': 800}); p.wait_for_timeout(300)
        colunas = p.evaluate("() => getComputedStyle(document.querySelector('.fa-focus')).gridTemplateColumns.split(' ').length")
        largura = p.evaluate('() => document.documentElement.scrollWidth')
        ok(colunas == 2 and largura <= 390, f'9. os números em duas colunas, sem rolagem de lado ({colunas} colunas, {largura} px)')
        b.close()
    srv.shutdown()
    for e in erros: print('  ✗ erro de JavaScript:', e)
    total = falhas + len(erros)
    print('\n' + ('tudo certo' if not total else f'{total} falha(s)'))
    sys.exit(1 if total else 0)

if __name__ == '__main__':
    main()
