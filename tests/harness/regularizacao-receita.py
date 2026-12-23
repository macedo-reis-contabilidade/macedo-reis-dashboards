"""
Regularizações: o que a Receita mostra (22/12/2026) — sem login e sem banco (o mock do conferir.py, com empresas, casos e a
situação fiscal inventados, semeados por uma armadilha em window.__mockDb; o relógio parado na terça, 22/12/2026).

    python tests/harness/regularizacao-receita.py [--fotos]

Confere:
  1. a tela dos casos segue como era, com a coluna "Na Receita hoje" e o número das empresas sem caso; o prazo só conta com
     caso sem acordo;
  2. a lista das sem caso: quem entra e a ordem (a urgente primeiro, a que só tem declaração por último), os meses do DAS
     em aberto (os da função das_em_aberto do banco, com o valor na dica), o relatório no Drive e o caso de antes;
  3. a busca (o nome e o que a Receita mostra), com o "Limpar a busca";
  4. o "Abrir caso": as linhas da Receita pra marcar, e o caso nasce com as marcadas ("a apurar"), os serviços de sempre e a
     data do relatório; dois cliques no Criar fazem um caso só;
  5. o "+ Novo caso": as linhas acompanham a empresa escolhida, e a que já tem caso em andamento avisa;
  6. a faixa da ficha: o que a Receita mostra hoje e o "trazer pra lista de débitos" no caso sem nenhum; só grava no Salvar;
  7. o status que não grava volta como era, com o porquê; o caso regularizado com pendência volta pra lista;
  8. o que vem de fora entra como texto (o nome, a pendência e a campanha com <img onerror> não viram imagem);
  9. a leitura da Receita que falha: os casos seguem, o traço no número, o aviso com o Tentar de novo;
  10. o link de fora (?cliente=): o caso em andamento, a lista da Receita, o último caso e a empresa sem nada;
  11. as linhas que não entram com o caso criado: o aviso diz qual parte não deu;
  12. no celular: cartões, sem rolar de lado;
  13. o valor em aberto, do relatório que o sistema já leu (receita_debitos, com a leitura de um relatório inventado): a
      coluna, a ordem e a soma; o clique abre débito por débito; o caso nasce com os valores; a ficha, com o que foi
      digitado e não salvo de pé; o link ?debitos=; a leitura que falha;
  14. o valor na coluna "Na Receita hoje" dos casos: o botão abre a relação sem abrir a ficha, e o caso parcelado que a
      Receita ainda mostra em aberto (o aviso do vigia) diz o porquê;
e nenhum erro de JavaScript.
Termina com código 1 se alguma checagem falhar. Pré-requisito: pip install playwright e python -m playwright install chromium
"""
import sys, json, pathlib
sys.dont_write_bytecode = True
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from conferir import montar_site, servir

RAIZ = pathlib.Path(__file__).resolve().parents[2]
FOTOS = '--fotos' in sys.argv
PDF = 'https://drive.google.com/file/d/ARQteste00001/view'
MAU = '<img src=x onerror="window.__furou=1">'

def E(id, nome, doc, regime='Simples Nacional'):
    return {'id': id, 'nome_principal': nome, 'nome_fantasia': None, 'documento': doc, 'tipo_pessoa': 'PJ', 'status': 'ativo', 'regime_tributario': regime, 'cidade': 'Três Coroas', 'uf': 'RS'}
EMPRESAS = [
    E('e1', 'PADARIA PÃO QUENTE LTDA (TESTE)', '11222333000181'), E('e2', 'CALÇADOS SERRA AZUL LTDA (TESTE)', '11222333000262'),
    E('e3', 'MERCADO ' + MAU + ' LTDA (TESTE)', '11222333000343'), E('e4', 'OFICINA DO VALE LTDA (TESTE)', '11222333000424'),
    E('e5', 'STUDIO BELA VISTA LTDA (TESTE)', '11222333000505', 'Lucro Presumido'), E('e6', 'TRANSPORTES RIO CLARO LTDA (TESTE)', '11222333000696'),
    E('e7', 'FLORICULTURA PRIMAVERA LTDA (TESTE)', '11222333000777'), E('e8', 'BAZAR SEM NADA LTDA (TESTE)', '11222333000858'),
    E('e9', 'SAIU DA CARTEIRA LTDA (TESTE)', '11222333000939'), E('e10', 'NUNCA LIDA LTDA (TESTE)', '11222333001064'),
]
P = lambda titulo, orgao='Receita': {'orgao': orgao, 'titulo': titulo}
def R(id, pend, **mais):
    return {'cliente_id': id, 'autorizacao': 'ativa', 'pendencias': pend, 'situacao_fiscal_em': '2026-12-07', 'situacao_fiscal_pdf_em': '2026-12-07', 'situacao_fiscal_pdf_url': PDF, **mais}
RECEITA = [
    R('e1', [P('Pendência - Débito (SIEF)'), P('Pendência - Inscrição (SIDA)', 'PGFN'), P('Pendência - Parcelamento (PARCSN/PARCMEI)')]),
    R('e2', [P('Pendência - Débito (SIEF)')]),
    R('e3', [P('Pendência – Parcelamento (SIEFPAR)'), P('Aviso novo ' + MAU)]),
    R('e4', [P('Pendência - Débito (SIEF)')], situacao_fiscal_em='2026-11-03', situacao_fiscal_pdf_em='2026-11-03'),
    R('e5', [P('Omissão de ECF')]),
    R('e6', [P('Pendência - Débito (SIEF)'), P('Pendência - Inscrição (Sistema DIVIDA)', 'PGFN')]),
    R('e7', [P('Pendência - Débito (SIEF)')]),
    R('e8', []),
    R('e9', [P('Pendência - Débito (SIEF)')]),
]
# o DAS em aberto, como a função das_em_aberto do banco devolve: na padaria, o de 07 foi pago depois do relatório e o de 11
# espera a leitura das guias; na transportadora, pago em parte
def D(id, meses, valor=410.25, parte=False, **mais):
    return {'cliente_id': id, 'relatorio_em': '2026-12-07', 'abertos': [{'c': c, 'v': valor, 'venc': None, 'parte': parte} for c in meses], 'fora': [], 'esperando': [], 'pagos_depois': [], **mais}
DAS = [D('e1', ['2026-%02d' % m for m in (4, 5, 6, 8, 9, 10)], esperando=['2026-11'], pagos_depois=['2026-07']), D('e2', ['2026-08', '2026-09']), D('e6', ['2026-10'], 900, True)]
AVISOS = [{'id': 'v1', 'cliente_id': 'e2', 'regra': 'receita_pendencia', 'titulo': 'Receita: parcelamento em atraso', 'gravidade': 'alta', 'situacao': 'aberto', 'so_socios': False, 'setor': 'fiscal', 'responsavel': 'Thalia'}]
def C(id, cli, status, campanha='Exclusão Simples 2026', total=0, **mais):
    return {'id': id, 'cliente_id': cli, 'campanha': campanha, 'data_base': '2026-10-19', 'prazo_final': '2026-10-30', 'status': status, 'total_debitos': total, 'entrada_prevista': 0,
            'obs_geral': None, 'contexto': None, 'proximos_passos': None, 'criado_em': '2026-10-19T10:00:00Z', 'atualizado_em': '2026-10-30T10:00:00Z', **mais}
CASOS = [C('rg6', 'e6', 'parcelado', total=48077.49), C('rg7', 'e7', 'levantamento', prazo_final='2027-01-08', criado_em='2026-10-25T10:00:00Z'), C('rg4', 'e4', 'regularizado', total=12500)]
DEBITOS = [{'id': 'd1', 'regularizacao_id': 'rg6', 'ordem': 1, 'orgao': 'PGFN', 'descricao': 'Inscrições de 2025', 'valor': 48077.49, 'condicao': '60x', 'situacao': None, 'status': 'parcelado', 'obs': None,
            'nao_soma': False, 'junto_anterior': False, 'entrada': 5324.06}]
SEMEAR = """
(() => {
  let db;
  Object.defineProperty(window, '__mockDb', { configurable: true, get() { return db; }, set(v) {
    db = v;
    const D = %s;
    v.clientes = (v.clientes || []).concat(D.empresas);
    v.carteira_info = D.empresas.map(c => ({ cliente_id: c.id, entrada: '2025-01-01', saida: c.id === 'e9' ? '2026-06-30' : null, clientes: c }));
    v.receita_empresas = D.receita; v.das_em_aberto = D.das; v.vigia_achados = D.avisos;
    v.regularizacoes = D.casos; v.regularizacao_debitos = D.debitos; v.regularizacao_servicos = [];
    if (window.__debitos) v.receita_debitos = window.__debitos;
    if (window.__avisosMais) v.vigia_achados = (v.vigia_achados || []).concat(window.__avisosMais);
  } });
})();
""" % json.dumps({'empresas': EMPRESAS, 'receita': RECEITA, 'das': DAS, 'avisos': AVISOS, 'casos': CASOS, 'debitos': DEBITOS}, ensure_ascii=False)
TOUR = "(() => { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).startsWith('mr_tour_') ? 'ok' : g.call(this, k); }; })()"

falhas = 0
def ok(cond, msg):
    global falhas
    print(('  ✓ ' if cond else '  ✗ ') + msg)
    if not cond: falhas += 1

def main():
    from playwright.sync_api import sync_playwright
    montar_site()
    srv, porta = servir(); base = f'http://127.0.0.1:{porta}/'
    erros, dialogos = [], []
    with sync_playwright() as pw:
        b = pw.chromium.launch()

        def abrir(endereco='fiscal-regularizacao.html', largura=1366, altura=900, antes='', tema=None, espera=True):
            p = b.new_page(viewport={'width': largura, 'height': altura})
            p.on('pageerror', lambda e: erros.append(str(e)))
            p.on('dialog', lambda d: (dialogos.append(d.message), d.accept()))
            p.clock.set_fixed_time('2026-12-22T13:00:00-03:00')
            p.add_init_script(TOUR + (f"; localStorage.setItem('mr_tema', '{tema}')" if tema else ''))
            p.add_init_script(antes + SEMEAR)
            p.goto(base + endereco)
            if espera: p.wait_for_function("() => /\\d/.test(document.getElementById('fRec').textContent)", timeout=10000)
            return p
        T = lambda p, sel: (p.inner_text(sel) or '').replace('\xa0', ' ')
        linhas = lambda p: p.evaluate("() => [...document.querySelectorAll('#rgListaReceita tr')].map(tr => [...tr.children].map(td => td.innerText.replace(/\\s+/g, ' ').trim()))")
        foto = lambda p, nome: (p.wait_for_timeout(250), p.screenshot(path=str(RAIZ / '.harness' / 'fotos' / f'regularizacao-{nome}.png'))) if FOTOS else None
        if FOTOS: (RAIZ / '.harness' / 'fotos').mkdir(parents=True, exist_ok=True)

        print('1. Os casos')
        p = abrir()
        ok(T(p, '#fRec') == '5' and T(p, '#fTod') == '3' and p.get_attribute('#rgFunil [data-f="todos"]', 'aria-pressed') == 'true', f'o número das sem caso, sem mudar os outros ({T(p, "#fRec")}, {T(p, "#fTod")})')
        casos = p.evaluate("() => Object.fromEntries([...document.querySelectorAll('#rgLista tr')].map(tr => [tr.dataset.id, tr.children[4].innerText.replace(/\\s+/g, ' ').trim()]))")
        ok(casos['rg6'].startswith('2 pendências') and 'DAS: 1 mês' in casos['rg6'] and 'em 07/12' in casos['rg6'] and casos['rg7'].startswith('1 pendência'), f'a coluna "Na Receita hoje" ({casos})')
        resumo = T(p, '#rgResumo')
        ok('17 dias' in resumo and 'até o prazo (08/01/2027)'.lower() in resumo.lower() and '30/10/2026' not in resumo, f'o prazo é o do caso ainda sem acordo ({resumo!r})')
        ok(p.is_hidden('#rgTabReceita') and p.is_hidden('#rgDica'), 'a lista da Receita só no filtro dela')
        foto(p, 'casos')

        print('2. A lista das sem caso')
        p.click('#rgFunil [data-f="receita"]')
        l = linhas(p)
        nomes = [x[0] for x in l]
        ok(len(l) == 5 and [n.split(' ')[0] for n in nomes] == ['CALÇADOS', 'PADARIA', 'MERCADO', 'OFICINA', 'STUDIO'],
           f'quem entra e a ordem: a urgente, a com mais DAS em aberto, a com mais tipos de pendência e, por último, a que só tem declaração ({nomes})')
        ok(not any('SAIU' in n or 'BAZAR' in n or 'NUNCA' in n or 'TRANSPORTES' in n or 'FLORICULTURA' in n for n in nomes), 'fora: a sem pendência, a nunca lida, a que saiu da carteira e as com caso em andamento')
        por = {x[0].split(' ')[0]: x for x in l}
        ok('urgente' in por['CALÇADOS'][1] and 'Débito na Receita' in por['CALÇADOS'][1] and por['CALÇADOS'][3] == '2 meses 08 e 09/2026' and por['CALÇADOS'][2] == '—', f'a urgente do vigia e os meses do DAS ({por["CALÇADOS"]})')
        ok(por['PADARIA'][1] == 'Dívida ativa, parcelamento do Simples e débito na Receita' and por['PADARIA'][3] == '6 meses 04 a 06 e 08 a 10/2026',
           f'o que a Receita mostra, o que mais pesa primeiro; o mês pago depois do relatório (07) e o que espera a leitura das guias (11) ficam de fora ({por["PADARIA"][1:4]})')
        ok((p.get_attribute('#rgListaReceita tr:nth-child(2) .rg-das', 'title') or '').replace('\xa0', ' ') == 'DAS em aberto: 04 a 06 e 08 a 10/2026, R$ 2.461,50', 'e quanto eles somam, na dica')
        ok('Declaração não entregue' in por['STUDIO'][1] and 'Não é débito' in por['STUDIO'][1] and por['STUDIO'][3] == '—', f'a que só tem declaração diz que não é débito ({por["STUDIO"][1:4]})')
        ok('já teve caso: Regularizado (Exclusão Simples 2026)' in por['OFICINA'][0] and 'mais de 45 dias' in por['OFICINA'][1], f'o caso de antes e o relatório velho ({por["OFICINA"][:2]})')
        lk = p.evaluate("() => { const a = document.querySelector('#rgListaReceita .rg-rel a'); return [a.getAttribute('href'), a.target, a.rel, a.textContent, a.getAttribute('aria-label') || a.title]; }")
        ok(lk[0] == PDF and lk[1] == '_blank' and 'noopener' in lk[2] and lk[3] == '07/12 (PDF)', f'o relatório no Drive, numa aba nova ({lk})')
        k = T(p, '#rgResumo').lower()
        ok(k.startswith('5') and 'com aviso urgente do vigia' in k and '07/12/2026' in k and 'R$' not in k, f'os números de cima são os da lista ({k!r})')
        ok(p.is_hidden('#rgTabCasos') and p.is_hidden('#selCampanha') and p.is_visible('#rgDica') and p.get_attribute('#rgFunil [data-f="receita"]', 'aria-pressed') == 'true', 'sai a tabela dos casos e o filtro da campanha')
        foto(p, 'lista')

        print('3. A busca')
        p.fill('#searchInput', 'dívida ativa')
        ok([x[0].split(' ')[0] for x in linhas(p)] == ['PADARIA'], f'pelo que a Receita mostra ({linhas(p)})')
        p.fill('#searchInput', 'oficina')
        ok([x[0].split(' ')[0] for x in linhas(p)] == ['OFICINA'], 'pelo nome')
        p.fill('#searchInput', 'zzz')
        ok('Nenhuma empresa com essa busca' in T(p, '#rgVazio') and p.is_hidden('#rgTabReceita'), 'sem resultado, o porquê')
        p.click('#rgVazio [data-vazio="limpar"]')
        ok(p.input_value('#searchInput') == '' and len(linhas(p)) == 5 and p.evaluate("() => document.activeElement.id") == 'searchInput', 'o "Limpar a busca" volta a lista, com o foco na busca')

        print('4. O "Abrir caso"')
        p.evaluate("() => { window.__mockDelay = 60; }")
        p.click('#rgListaReceita tr:nth-child(2) [data-abrir-caso]')
        ok(p.input_value('#nvCliente') == 'e1' and p.input_value('#nvBase') == '2026-12-07' and p.input_value('#nvCampanha') == 'Regularização de impostos', 'a empresa, a data do relatório e a campanha já vêm')
        esc = p.evaluate("() => [...document.querySelectorAll('#nvReceita label')].map(l => [l.querySelector('input').checked, l.innerText.replace(/\\s+/g, ' ').trim()])")
        ok([x[0] for x in esc] == [True, True, True, False] and 'Simples Nacional ref. 04 a 06 e 08 a 10/2026' in esc[0][1] and 'PGFN' in esc[1][1] and 'marque só se houver outro débito' in esc[3][1],
           f'as linhas, com a que repete o DAS desmarcada ({esc})')
        foto(p, 'novo')
        p.uncheck('#nvReceita [data-linha="2"]')
        p.dblclick('#nvCriar')
        p.wait_for_selector('#ovFicha.on', timeout=8000)
        db = p.evaluate("() => ({ c: window.__mockDb.regularizacoes.filter(x => x.cliente_id === 'e1'), d: window.__mockDb.regularizacao_debitos, s: window.__mockDb.regularizacao_servicos })")
        novo = db['c'][0]['id'] if db['c'] else None
        ok(len(db['c']) == 1 and db['c'][0]['status'] == 'levantamento' and db['c'][0]['data_base'] == '2026-12-07' and db['c'][0]['prazo_final'] is None, f'dois cliques, um caso só, em levantamento ({db["c"]})')
        d = [x for x in db['d'] if x['regularizacao_id'] == novo]
        ok([(x['ordem'], x['orgao'], x['descricao'], x['valor'], x['status']) for x in d] == [(1, 'Simples Nacional', 'Simples Nacional ref. 04 a 06 e 08 a 10/2026', None, 'pendente'),
            (2, 'PGFN', 'Inscrições em dívida ativa da União (SIDA)', None, 'pendente')], f'só as marcadas, sem valor ({d})')
        ok(len([x for x in db['s'] if x['regularizacao_id'] == novo]) == 3, 'os serviços de sempre')
        ok('Na Receita, pelo relatório de 07/12/2026' in T(p, '#fiReceita') and 'DAS em aberto: 04 a 06 e 08 a 10/2026' in T(p, '#fiReceita') and p.locator('#fiTrazer').count() == 0 and p.locator('#fiDebitos tr').count() == 2,
           f'a ficha abre com as linhas e a faixa da Receita ({T(p, "#fiReceita")!r})')
        foto(p, 'ficha')
        p.click('#fiFechar')
        ok(T(p, '#fRec') == '4' and not any('PADARIA' in x[0] for x in linhas(p)) and T(p, '#fLev') == '1', f'a empresa sai da lista, que segue aberta pra próxima ({T(p, "#fRec")}, {T(p, "#fLev")})')

        print('5. O "+ Novo caso"')
        p.click('#btnNovo'); p.wait_for_selector('#ovNovo.on')
        ok(p.is_hidden('#nvRecBloco') and p.input_value('#nvBase') == '2026-12-22' and p.input_value('#nvCampanha') == 'Exclusão Simples 2026', f'sem empresa, a data de hoje e a campanha do último caso ({p.input_value("#nvCampanha")})')
        p.click('#nvCriar'); ok('Selecione o cliente.' in T(p, '#nvMsg'), 'sem empresa não cria')
        p.select_option('#nvCliente', 'e2')
        ok(p.locator('#nvReceita label').count() == 2 and p.input_value('#nvBase') == '2026-12-07' and p.is_hidden('#nvCaso'), 'escolhida a empresa, as linhas dela e o dia do relatório')
        p.select_option('#nvCliente', 'e8')
        ok(p.is_hidden('#nvRecBloco') and p.input_value('#nvBase') == '2026-12-22', 'a sem pendência: sem as linhas, a data de hoje')
        p.select_option('#nvCliente', 'e7')
        ok('já tem um caso em andamento: Levantamento (Exclusão Simples 2026)' in T(p, '#nvCaso'), f'a que já tem caso em andamento avisa ({T(p, "#nvCaso")!r})')
        p.fill('#nvBase', '2026-12-01'); p.select_option('#nvCliente', 'e2')
        ok(p.input_value('#nvBase') == '2026-12-01', 'a data que a pessoa mudou não é trocada')
        p.click('#nvFechar')

        print('6. A faixa da ficha')
        p.click('#rgFunil [data-f="todos"]'); p.select_option('#selCampanha', 'todas')
        p.click('#rgLista tr[data-id="rg7"]')
        ok('1 pendência' in T(p, '#fiReceita') and p.locator('#fiDebitos tr').count() == 0 and p.is_visible('#fiTrazer'), f'o caso sem débito tem o botão que os traz ({T(p, "#fiReceita")!r})')
        p.click('#fiTrazer')
        ok(p.locator('#fiDebitos tr').count() == 1 and p.locator('#fiTrazer').count() == 0 and '1 linha da Receita na lista: confira e clique em Salvar.' in T(p, '#fiMsg')
           and not p.evaluate("() => window.__mockDb.regularizacao_debitos.some(x => x.regularizacao_id === 'rg7')"), 'as linhas entram na lista, e nada é gravado ainda')
        p.click('#fiSalvar'); p.wait_for_function("() => window.__mockDb.regularizacao_debitos.some(x => x.regularizacao_id === 'rg7')", timeout=5000)
        d7 = p.evaluate("() => window.__mockDb.regularizacao_debitos.filter(x => x.regularizacao_id === 'rg7')")
        ok(len(d7) == 1 and d7[0]['orgao'] == 'Receita Federal' and d7[0]['status'] == 'pendente', f'o Salvar grava ({d7})')
        p.wait_for_timeout(300)
        if p.is_visible('#ovFicha'): p.click('#fiFechar')

        print('7. O status')
        p.evaluate("() => { window.__mockErroTabela = { regularizacoes: 'Failed to fetch' }; }")
        p.select_option('#rgLista tr[data-id="rg6"] select', 'regularizado'); p.wait_for_selector('#rgAviso:not([hidden])')
        ok(p.input_value('#rgLista tr[data-id="rg6"] select') == 'parcelado' and 'Não consegui mudar o status' in T(p, '#rgAviso') and 'fetch' not in T(p, '#rgAviso'), f'o que não grava volta como era, com o porquê ({T(p, "#rgAviso")!r})')
        p.evaluate("() => { window.__mockErroTabela = null; }")
        p.select_option('#rgLista tr[data-id="rg6"] select', 'regularizado'); p.wait_for_function("() => document.getElementById('fRec').textContent === '5'")
        ok(p.is_hidden('#rgAviso') and p.evaluate("() => window.__mockDb.regularizacoes.find(x => x.id === 'rg6').status") == 'regularizado', 'gravado, o caso encerrado com pendência na Receita volta pra lista das sem caso')
        p.close()

        print('8. O que vem de fora entra como texto')
        p = abrir(); p.click('#rgFunil [data-f="receita"]')
        ok(p.locator('#rgListaReceita img').count() == 0 and MAU.split(' ')[0] in p.inner_text('#rgListaReceita'), 'o nome na lista')
        p.click('#rgListaReceita [data-abrir-caso="e3"]')
        ok(p.locator('#ovNovo img').count() == 0 and 'Aviso novo ' + MAU in p.inner_text('#nvReceita'), f'a pendência na janela do caso novo ({p.inner_text("#nvReceita")!r})')
        p.fill('#nvCampanha', 'Campanha ' + MAU); p.click('#nvCriar'); p.wait_for_selector('#ovFicha.on')
        ok(p.locator('#ovFicha img').count() == 0 and p.locator('#rgTabReceita img, #selCampanha img').count() == 0, 'na ficha e no filtro da campanha')
        p.click('#fiFechar'); p.click('#btnNovo'); p.wait_for_selector('#ovNovo.on')
        ok(p.locator('#nvCampanhas img').count() == 0 and not p.evaluate("() => window.__furou"), 'nas sugestões de campanha, e nada rodou')
        p.close()

        print('9. A leitura da Receita que falha')
        p = abrir(antes="window.__mockErroTabela = { receita_empresas: 'Failed to fetch' };", espera=False)
        p.wait_for_function("() => document.querySelectorAll('#rgLista tr').length === 3"); p.wait_for_timeout(500)
        ok(T(p, '#fRec') == '—' and T(p, '#fTod') == '3' and p.is_hidden('#rgVazio'), 'os casos seguem, e o número da Receita é o traço')
        p.click('#rgLista tr[data-id="rg7"]'); ok(p.is_hidden('#fiReceita') and p.is_visible('#ovFicha'), 'a ficha abre sem a faixa'); p.click('#fiFechar')
        p.click('#rgFunil [data-f="receita"]')
        ok('Não consegui ler as pendências da Receita agora.' in T(p, '#rgVazio') and 'Nenhuma' not in T(p, '#rgVazio') and T(p, '#rgResumo') == '', f'o aviso no lugar da lista ({T(p, "#rgVazio")!r})')
        p.evaluate("() => { window.__mockErroTabela = null; }"); p.click('#rgVazio [data-tentar-leitura]')
        p.wait_for_function("() => document.querySelectorAll('#rgListaReceita tr').length === 5", timeout=5000)
        ok(T(p, '#fRec') == '5' and p.is_hidden('#rgVazio'), 'o Tentar de novo lê')
        p.close()

        print('10. O link de fora')
        p = abrir('fiscal-regularizacao.html?cliente=e6'); p.wait_for_selector('#ovFicha.on')
        ok('TRANSPORTES' in T(p, '#fiTitulo'), 'o caso em andamento, aberto'); p.close()
        p = abrir('fiscal-regularizacao.html?cliente=e1'); p.wait_for_function("() => document.querySelectorAll('#rgListaReceita tr').length === 1")
        ok('PADARIA' in linhas(p)[0][0] and p.is_hidden('#ovFicha'), 'sem caso: ela na lista da Receita, com o "Abrir caso"'); p.close()
        p = abrir('fiscal-regularizacao.html?cliente=e8'); p.wait_for_selector('#rgAviso:not([hidden])')
        ok('BAZAR SEM NADA LTDA (TESTE) não tem caso aqui, e o relatório da Receita de 07/12/2026 não mostra pendência dela.' in T(p, '#rgAviso'), f'sem caso e sem pendência ({T(p, "#rgAviso")!r})'); p.close()
        p = abrir('fiscal-regularizacao.html?cliente=e10'); p.wait_for_selector('#rgAviso:not([hidden])')
        ok('a ponte não leu o relatório da Receita dela' in T(p, '#rgAviso') and 'não mostra pendência' not in T(p, '#rgAviso'), f'a nunca lida não é "sem pendência" ({T(p, "#rgAviso")!r})'); p.close()
        p = abrir('fiscal-regularizacao.html?cliente=e1', antes="window.__mockErroTabela = { receita_empresas: 'Failed to fetch' };", espera=False)
        p.wait_for_selector('#rgVazio [data-tentar-leitura]'); p.evaluate("() => { window.__mockErroTabela = null; }"); p.click('#rgVazio [data-tentar-leitura]')
        p.wait_for_function("() => document.querySelectorAll('#rgListaReceita tr').length === 1", timeout=5000)
        ok('PADARIA' in linhas(p)[0][0], 'com a Receita fora, o aviso; o Tentar de novo segue o link'); p.close()

        print('11. A parte que não entra')
        dialogos.clear()
        p = abrir(); p.click('#rgFunil [data-f="receita"]'); p.click('#rgListaReceita [data-abrir-caso="e2"]')
        p.evaluate("() => { const t = window.__mockErroTabela; window.__mockErroTabela = { regularizacao_debitos: 'Failed to fetch' }; }")
        p.click('#nvCriar'); p.wait_for_timeout(700)
        ok(len(dialogos) == 1 and 'as linhas da Receita não entraram' in dialogos[0] and 'fetch' not in dialogos[0], f'o caso criado sem as linhas diz qual parte não deu ({dialogos})')
        ok(p.evaluate("() => window.__mockDb.regularizacoes.filter(x => x.cliente_id === 'e2').length") == 1, 'e o caso não é criado de novo')
        p.close()

        print('12. No celular')
        for tema in ('escuro', 'claro'):
            p = abrir(largura=390, altura=844, tema=tema); p.click('#rgFunil [data-f="receita"]'); p.wait_for_timeout(200)
            larg = p.evaluate("() => [document.documentElement.scrollWidth, getComputedStyle(document.querySelector('#rgListaReceita tr')).display]")
            ok(larg[0] == 390 and larg[1] != 'table-row', f'{tema}: cada empresa num cartão, sem rolar de lado ({larg})')
            foto(p, f'celular-{tema}')
            p.click('#rgListaReceita [data-abrir-caso="e1"]')
            cx = p.evaluate("() => { const r = document.querySelector('#ovNovo .rg-card').getBoundingClientRect(), b = document.getElementById('nvCriar').getBoundingClientRect(); return [r.left, r.right, b.top, b.bottom, innerHeight]; }")
            ok(cx[0] >= 0 and cx[1] <= 390 and cx[2] >= 0 and cx[3] <= cx[4], f'{tema}: a janela cabe, com o Criar à vista ({[round(x) for x in cx]})')
            p.close()

        print('13. O valor em aberto, do relatório que o sistema já leu')
        # a leitura de um relatório inventado, pelo leitor de verdade (assets/js/situacao-pdf.js): a CNPJ dele tem a raiz das empresas daqui
        lida = b.new_page(); lida.goto(base + 'assets/favicon.ico')
        L = lida.evaluate("""async linhas => { const m = await import('/assets/js/situacao-pdf.js'); const dados = m.lerSituacao(linhas), j = m.juntar({ situacao: dados }, '2026-12-07');
          return { dados, total: j.total, escrito: m.reais(j.total), semValor: j.semValor + j.inscricoes.length + j.parcelamentosPgfn.length, linhas: m.linhasDoCaso(j).map(l => [l.orgao, l.descricao, l.valor, l.marcada]) }; }""",
          [l for pag in json.loads((RAIZ / 'tests/fixtures/receita-pdf/relatorios.json').read_text(encoding='utf-8'))['situacao'] for l in pag])
        lida.close()
        L['escrito'] = L['escrito'].replace('\xa0', ' ')
        V = lambda id, em, valor, sem, dados=None, **mais: {'cliente_id': id, 'relatorio_em': em, 'situacao': 'ok', 'em_aberto': valor, 'vencidos': valor, 'parcelas': 0, 'a_vencer': 0, 'sem_valor': sem, 'sobras': 0, 'inteiro': True, 'dados': dados, **mais}
        # a OFICINA tem dentro do em aberto o INSS descontado dos funcionários (o 1082), em dois meses, e o do pró-labore (o 1099), que não conta
        SEGUR = [{'sigla': 'CP-SEGUR.', 'codigo': c, 'pa': {'t': 'mes', 'k': k}, 'original': v, 'saldo': v, 'multa': 0, 'juros': 0, 'valor': v, 'vencimento': '2026-09-20', 'situacao': 'DEVEDOR'} for c, k, v in (('1082-01', '2026-07', 210.4), ('1082-01', '2026-08', 189.1), ('1099-01', '2026-08', 77.0))]
        DEB = [V('e1', '2026-12-07', L['total'], L['semValor'], L['dados']), V('e1', '2026-11-03', 1, 0, L['dados']), V('e2', '2026-12-07', 0, 2, L['dados']), V('e4', '2026-10-05', 999.5, 0, {**L['dados'], 'debitos': L['dados']['debitos'] + SEGUR}, debitos=SEGUR),
               V('e5', '2026-12-07', 0, 0, L['dados']), V('e7', '2026-12-07', L['total'], L['semValor'], L['dados']), {**V('e3', '2026-12-07', None, None), 'situacao': 'erro'}]
        COM = f"window.__debitos = {json.dumps(DEB, ensure_ascii=False)};"
        p = abrir(antes=COM); p.click('#rgFunil [data-f="receita"]')
        pedidos = []; p.on('request', lambda r: pedidos.append(r.url) if 'pdf' in r.url and 'cdnjs' in r.url else None)
        l = linhas(p); por = {x[0].split(' ')[0]: x for x in l}
        ok([x[0].split(' ')[0] for x in l] == ['CALÇADOS', 'PADARIA', 'OFICINA', 'MERCADO', 'STUDIO'], f'a urgente primeiro, e as outras por quanto devem; a que só tem declaração por último ({[x[0].split(" ")[0] for x in l]})')
        ok(por['PADARIA'][2] == f"{L['escrito']} + {L['semValor']} itens sem valor" and por['CALÇADOS'][2] == '2 itens sem valor' and por['STUDIO'][2] == 'nada vencido', f'o valor com o que vem sem ele, só o que vem sem ele, nada vencido ({[por[n][2] for n in ("PADARIA", "CALÇADOS", "STUDIO")]})')
        ok(por['OFICINA'][2] == 'R$ 999,50 no relatório de 05/10' and por['MERCADO'][2] == '—', f'o valor de um relatório antes do último diz de qual; o que não deu pra ler é o traço, nunca zero ({por["OFICINA"][2]!r}, {por["MERCADO"][2]!r})')
        soma = p.evaluate("v => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })", L['total'] + 999.5).replace('\xa0', ' ')
        ok(soma in T(p, '#rgResumo') and 'em aberto na Receita, em 4 delas'.lower() in T(p, '#rgResumo').lower(), f'a soma, dizendo de quantas ({T(p, "#rgResumo")!r})')
        foto(p, 'valor-lista')
        ok('INSS dos funcionários: R$ 399,50' in por['OFICINA'][1] and sum('INSS dos funcionários' in x[1] for x in l) == 1, f'o INSS descontado dos funcionários aparece à parte, só na empresa que o tem ({por["OFICINA"][1]!r})')
        t = p.get_attribute('#rgListaReceita tr[data-emp="e4"] .rg-mini.u[title*="168-A"]', 'title') or ''
        ok('1\ncom inss dos funcionários' in T(p, '#rgResumo').lower(), f'e o número de cima ({T(p, "#rgResumo")!r})')
        ok('07 e 08/2026' in t and 'em 05/10/2026' in t, f'com os meses e o dia do relatório no título ({t!r})')
        p.fill('#searchInput', 'inss funcionarios'); p.wait_for_function("() => document.querySelectorAll('#rgListaReceita tr').length === 1")
        ok('OFICINA' in linhas(p)[0][0], 'e a busca acha por ele')
        p.click('#rgListaReceita [data-ver-debitos="e4"]'); p.wait_for_selector('#ovRelatorio.on')
        ok('R$ 399,50 do que está em aberto é INSS descontado do salário dos funcionários (07 e 08/2026)' in T(p, '#rpResultado').replace('\xa0', ' '), f'na janela, a frase com o valor e os meses ({T(p, ".rp-falta")!r})')
        foto(p, 'inss-janela'); p.keyboard.press('Escape'); p.wait_for_timeout(200); p.fill('#searchInput', ''); p.wait_for_function("() => document.querySelectorAll('#rgListaReceita tr').length === 5")
        p.click('#rgListaReceita [data-ver-debitos="e1"]'); p.wait_for_selector('#ovRelatorio.on')
        ok(T(p, '#rpTitulo') == 'O que está em aberto na Receita' and T(p, '.rp-total b') == L['escrito'] and 'de 07/12/2026, lido pelo sistema' in T(p, '#rpLista') and p.locator('#rpResultado .rp-linha').count() == len(L['linhas']),
           f'o clique no valor abre débito por débito, sem soltar PDF ({T(p, ".rp-total")!r}, {T(p, "#rpLista")!r})')
        ok('Abrir a ficha da empresa' in T(p, '#rpCadastro') and p.is_enabled('#rpCaso') and not pedidos and p.evaluate("() => document.activeElement.id") == 'rpFechar', f'a empresa já é a da lista, sem ler o cadastro nem baixar o leitor de PDF ({T(p, "#rpCadastro")!r}, {pedidos})')
        foto(p, 'valor-janela')
        p.keyboard.press('Escape'); p.wait_for_timeout(200)
        ok(p.is_hidden('#ovRelatorio') and p.evaluate("() => document.activeElement.dataset.verDebitos") == 'e1', 'o Esc fecha, com o foco de volta no valor')
        p.click('#rgListaReceita [data-abrir-caso="e1"]'); p.wait_for_selector('#ovNovo.on')
        esc = p.evaluate("() => [...document.querySelectorAll('#nvReceita label')].map(l => [l.querySelector('input').checked, l.querySelector('.rp-txt').firstElementChild.textContent, l.querySelector('.rp-valor').textContent.replace(/\\u00a0/g, ' ')])")
        quer = [[m, o, 'a apurar' if v is None else p.evaluate("v => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })", v).replace('\xa0', ' ')] for o, d, v, m in L['linhas']]
        ok([x for x in esc if x in quer] == quer and p.input_value('#nvBase') == L['dados']['emitido'], f'o "Abrir caso" traz as linhas com o valor, marcadas como na janela, e a data do relatório ({len(esc)} de {len(quer)}; {p.input_value("#nvBase")})')
        p.click('#nvCriar'); p.wait_for_selector('#ovFicha.on')
        d = p.evaluate("() => { const c = window.__mockDb.regularizacoes.find(x => x.cliente_id === 'e1'); return { total: c.total_debitos, ds: window.__mockDb.regularizacao_debitos.filter(x => x.regularizacao_id === c.id).map(x => [x.orgao, x.descricao, x.valor]) }; }")
        ok([x for x in d['ds'] if x[2] is not None] == [[o, ds, v] for o, ds, v, m in L['linhas'] if m and v is not None] and abs((d['total'] or 0) - L['total']) < 0.005, f'e o caso nasce com os valores e o total ({d["total"]}, {len(d["ds"])} linhas)')
        ok(f"{L['escrito']} em aberto na Receita Federal" in T(p, '#fiReceita') and p.locator('#fiReceita [data-ver-debitos="e1"]').count() == 1, f'a faixa da ficha diz o valor, com o caminho pra ele ({T(p, "#fiReceita")!r})')
        foto(p, 'valor-ficha'); p.click('#fiFechar')
        # a ficha com algo digitado e não salvo: a janela por cima e as linhas entrando não jogam fora
        p.click('#rgFunil [data-f="todos"]'); p.select_option('#selCampanha', 'todas'); p.click('#rgLista tr[data-id="rg7"]')
        p.fill('#fiObs', 'digitado e não salvo'); p.click('#fiReceita [data-ver-debitos="e7"]'); p.wait_for_selector('#ovRelatorio.on')
        ok(T(p, '#rpCaso') == 'Pôr no caso em andamento' and p.evaluate("() => { const r = document.getElementById('rpFechar').getBoundingClientRect(); return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2).id; }") == 'rpFechar', 'da ficha, a janela abre por cima, com o botão do caso dela')
        p.click('#rpCaso'); p.wait_for_function("() => document.querySelectorAll('#fiDebitos tr').length > 0")
        ok(p.input_value('#fiObs') == 'digitado e não salvo' and p.locator('#fiDebitos tr').count() == len([1 for x in L['linhas'] if x[3]]) and 'confira e clique em Salvar' in T(p, '#fiMsg'), f'as linhas entram, e o que foi digitado fica ({T(p, "#fiMsg")!r})')
        p.close()
        p = abrir(antes=COM); p.click('#rgFunil [data-f="todos"]'); p.select_option('#selCampanha', 'todas'); p.click('#rgLista tr[data-id="rg7"]'); p.click('#fiTrazer'); p.wait_for_function("() => document.querySelectorAll('#fiDebitos tr').length > 0")
        vals = p.evaluate("() => [...document.querySelectorAll('#fiDebitos .d-valor')].filter(x => x.value.trim()).length")
        ok(vals == len([1 for x in L['linhas'] if x[3] and x[2] is not None]) and not p.evaluate("() => window.__mockDb.regularizacao_debitos.some(x => x.regularizacao_id === 'rg7')"), f'o "trazer pra lista" também vem com o valor, sem gravar ({vals})')
        p.close()
        p = abrir('fiscal-regularizacao.html?debitos=e7', antes=COM); p.wait_for_selector('#ovRelatorio.on')
        ok(T(p, '.rp-total b') == L['escrito'] and p.is_hidden('#ovFicha'), 'o link ?debitos= já abre o que está em aberto da empresa'); p.close()
        p = abrir('fiscal-regularizacao.html?debitos=e8', antes=COM); p.wait_for_selector('#rgAviso:not([hidden])')
        ok('SEM NADA LTDA (TESTE) não tem caso aqui' in T(p, '#rgAviso') and p.is_hidden('#ovRelatorio'), 'a sem leitura segue o caminho do ?cliente='); p.close()
        p = abrir(antes=COM); p.click('#rgFunil [data-f="receita"]'); p.evaluate("() => { window.__mockErroTabela = { receita_debitos: 'Failed to fetch' }; }")
        p.click('#rgListaReceita [data-ver-debitos="e1"]'); p.wait_for_selector('#rgAviso:not([hidden])')
        ok('Não consegui ler os débitos agora' in T(p, '#rgAviso') and 'fetch' not in T(p, '#rgAviso') and p.is_hidden('#ovRelatorio') and p.is_enabled('#rgListaReceita [data-ver-debitos="e1"]'), f'a leitura que falha avisa, e dá pra tentar de novo ({T(p, "#rgAviso")!r})')
        p.click('#rgListaReceita [data-abrir-caso="e1"]'); p.wait_for_timeout(300)
        ok(p.is_hidden('#ovNovo'), 'e o "Abrir caso" não abre sem os valores que existem')
        p.close()
        for tema in ('escuro', 'claro'):
            p = abrir(largura=390, altura=844, tema=tema, antes=COM); p.click('#rgFunil [data-f="receita"]'); p.wait_for_timeout(200)
            ok(p.evaluate("() => document.documentElement.scrollWidth") == 390 and 'Em aberto' in p.evaluate("() => { const td = document.querySelector('#rgListaReceita [data-ver-debitos=e1]').closest('td'); return getComputedStyle(td, '::before').content; }"), f'{tema}: no celular, o valor com o rótulo, sem rolar de lado')
            foto(p, f'valor-celular-{tema}'); p.close()

        print('14. O valor na linha de cada caso')
        TITULO = f"Caso parcelado, e a Receita ainda mostra {L['escrito']} em aberto"
        SEGUE = {'id': 'v9', 'cliente_id': 'e6', 'regra': 'receita_caso_aberto', 'titulo': TITULO, 'gravidade': 'alta', 'situacao': 'aberto', 'so_socios': False, 'setor': 'fiscal', 'responsavel': 'Thalia'}
        DEB6 = DEB + [V('e6', '2026-12-07', L['total'], L['semValor'], L['dados'])]
        for tema in ('escuro', 'claro'):
            p = abrir(antes=f"window.__debitos = {json.dumps(DEB6, ensure_ascii=False)}; window.__avisosMais = {json.dumps([SEGUE], ensure_ascii=False)};", tema=tema)
            p.click('#rgFunil [data-f="todos"]'); p.select_option('#selCampanha', 'todas'); p.wait_for_selector('#rgLista [data-ver-debitos="e6"]')
            foto(p, f'valor-casos-{tema}')
            c6, c7, c4 = (T(p, f'#rgLista tr[data-id="{x}"]') for x in ('rg6', 'rg7', 'rg4'))
            ok(L['escrito'] in c6 and 'o do caso segue em aberto' in c6 and p.get_attribute('#rgLista tr[data-id="rg6"] .rg-mini.u', 'title') == TITULO, f'{tema}: o parcelado que a Receita ainda mostra em aberto, com o porquê no título ({c6!r})')
            ok(L['escrito'] in c7 and 'segue em aberto' not in c7 and 'R$ 999,50' in c4, f'{tema}: os outros, só com o valor ({c7!r}, {c4!r})')
            p.close()
        p = abrir(antes=f"window.__debitos = {json.dumps(DEB6, ensure_ascii=False)};"); p.click('#rgFunil [data-f="todos"]'); p.select_option('#selCampanha', 'todas'); p.wait_for_selector('#rgLista [data-ver-debitos="e6"]')
        p.click('#rgLista [data-ver-debitos="e6"]'); p.wait_for_selector('#ovRelatorio.on')
        ok(T(p, '.rp-total b') == L['escrito'] and p.is_hidden('#ovFicha'), 'o clique no valor abre a relação, sem abrir a ficha por trás')
        p.keyboard.press('Escape'); p.wait_for_timeout(200)
        ok(p.is_hidden('#ovRelatorio') and p.evaluate("() => document.activeElement.dataset.verDebitos") == 'e6', 'o Esc fecha, com o foco de volta no valor')
        p.click('#rgLista tr[data-id="rg6"] td:first-child'); p.wait_for_selector('#ovFicha.on')
        ok(p.is_visible('#ovFicha'), 'e o clique no resto da linha abre a ficha, como sempre')
        p.close()
        b.close()
    srv.shutdown()
    ok(not erros, f'nenhum erro de JavaScript ({erros[:3]})')
    print('\n' + (f'{falhas} falha(s)' if falhas else 'Tudo certo.'))
    sys.exit(1 if falhas else 0)

if __name__ == '__main__':
    main()
