"""
Os Relatórios Vivos › Fechamento do Mês (03/12/2026, o "Vai" do Samuel às 14h11): a aba com o fechamento que vai pro
grupo do WhatsApp com o Diego, o PDF pela impressão do navegador e o resumo pra colar junto. Sem login e sem banco (o
mock do conferir.py; a função relatorio_fechamento_dados responde por window.__mockRpc, com números e nomes
inventados). O relógio parado em 03/12/2026, ao meio-dia. Entra como o Samuel.

    python tests/harness/fechamento.py

Confere:
  1. a estante tem o Fechamento, e ele abre no mês passado (novembro), com as páginas, o resumo e o mês certo no seletor;
  2. o nome com HTML, no relatório e no resumo, sai como texto;
  3. as páginas: cada uma cabe na folha (nada cortado), e cada seção começa numa folha nova;
  4. o Baixar o PDF: o título da tela é o nome do PDF na hora de imprimir, e volta depois; na impressão só vão as
     folhas, e o PDF sai com o mesmo número de páginas, em A4;
  5. o Copiar o resumo, e sem a área de transferência, o resumo selecionado pra copiar à mão;
  6. o endereço do botão do aviso (#fechamento-2026-10) e o seletor e as setas do mês;
  7. a lista grande quebra entre as folhas, com todos os clientes uma vez só;
  8. o banco que demora: tenta de novo sozinho uma vez; demorando de novo, diz em português, com o "Tentar de novo";
  9. quem não é sócio e o mês sem números;
 10. sair da aba: nada mais vai pra impressão;
e nenhum erro de JavaScript. Termina com código 1 se alguma checagem falhar.
"""
import io, sys, json, pathlib
sys.dont_write_bytecode = True
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from conferir import montar_site, servir

HOJE = '2026-12-03T12:00:00'
ESTRANHO = '<img src=x onerror="window.__xss=1">'
RESUMO = ('*Fechamento de novembro/2026* (números de teste)\n\n'
          'Lucro da operação: R$ 10.000,00\n'
          'O cliente <b>Teste</b> segue em aberto.')
BASE = {
    'posicao': '2026-12-03T11:50:00-03:00',
    'receitas': {
        'previstas': 60000, 'prev_no_mes': 45000, 'prev_antes': 1000, 'prev_depois': 0, 'prev_aberto': 14000,
        'entraram': 50000, 'do_mes': 45000, 'atrasados': 4000, 'adiantados': 1000,
        'por_tipo': [{'nome': 'Honorários mensais', 'previsto': 40000, 'recebido': 32000, 'aberto': 8000},
                     {'nome': 'Adicional anual', 'previsto': 15000, 'recebido': 10000, 'aberto': 5000},
                     {'nome': 'Outras', 'previsto': 5000, 'recebido': 4000, 'aberto': 1000}],
        'outras': [{'nome': 'Outras receitas de teste', 'v': 3000}, {'nome': 'Comissões', 'v': 2000}]
    },
    'lucro_operacao': 10000,
    'pagas': {'total': 65000, 'operacao': 30000,
              'operacao_por_tipo': [{'nome': 'Folha dos funcionários', 'v': 12000}, {'nome': 'Aluguel', 'v': 8000}, {'nome': 'Outras', 'v': 10000}],
              'outras': [{'nome': 'Plano de saúde', 'v': 6000}, {'nome': 'Internet', 'v': 3000}], 'outras_resto_n': 5, 'outras_resto_v': 1000,
              'prolabore': 10000, 'emprestimos': 25000},
    'nao_pagas': {'despesas': 80, 'abertas': 2, 'valor': 1500, 'pagas_depois_n': 0, 'pagas_depois_v': 0,
                  'lista': [{'desc': 'Despesa Teste (3/12)', 'venc': '2026-11-09', 'v': 1000}, {'desc': 'Outra Teste', 'venc': '2026-11-20', 'v': 500}]},
    'empurradas': {'n': 1, 'valor': 400, 'pela_sequencia': True,
                   'lista': [{'desc': 'Luz Teste (2/9)', 'venceria': '2026-11-18', 'vence': '2026-12-02', 'v': 400, 'situacao': 'paga em 02/12'}]},
    'emprestimos': {
        'tomado': 20000, 'tomado_por': [{'nome': 'Banco Teste (cartão)', 'v': 15000}, {'nome': 'Aplicativo Teste', 'v': 5000}],
        'pago': 25000, 'saldo': 5000,
        'grupos': [{'id': 'gs', 'nome': 'Giros e no nome do Samuel', 'tomou': 20000, 'pagou': 18000, 'estornado': 0,
                    'partes': [{'nome': 'Giros rápidos (cartões e aplicativos)', 'v': 12000}, {'nome': 'Empréstimos no nome do Samuel', 'v': 6000}]},
                   {'id': 'escritorio', 'nome': 'Do escritório com os bancos', 'tomou': 0, 'pagou': 7000, 'estornado': 1200, 'partes': []}],
        'antes': {'valor': 2000, 'quando': 'venciam em outubro',
                  'lista': [{'desc': 'Giro Teste', 'vencia': None, 'giro': 'setembro', 'v': 2000, 'pago': '2026-11-06'}]},
        'falta': [{'grupo': 'samuel', 'nome': 'Empréstimos no nome do Samuel', 'v': 60000, 'obs': ''},
                  {'grupo': 'escritorio', 'nome': 'Do escritório com os bancos', 'v': 30000, 'obs': ''}]
    },
    'atrasados': {
        'despesas': {'valor': 9000, 'parcelas': 2, 'desde': '2026-05-19', 'grupos': [{'nome': 'Imposto Teste', 'n': 2, 'v': 9000, 'desde': '2026-05-19'}]},
        'receitas': {'valor': 2500, 'parcelas': 3, 'clientes_n': 2, 'desde': '2026-07-30',
                     'clientes': [{'cli': 'Cliente Antigo 1', 'n': 2, 'desde': '2026-07-30', 'v': 1500}, {'cli': 'Cliente Antigo 2', 'n': 1, 'desde': '2026-10-30', 'v': 1000}]}
    },
    'resumo': RESUMO
}
SEMEAR = """
(() => {
  const BASE = %s, ESTRANHO = %s;
  const MESES = ['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
  const montar = (pMes, n) => {
    const d = JSON.parse(JSON.stringify(BASE)), a = Number(pMes.slice(0, 4)), m = Number(pMes.slice(5, 7));
    Object.assign(d, { mes: pMes.slice(0, 7), ano: a, mes_nome: MESES[m - 1], mes_ant_nome: MESES[(m + 10) %% 12], mes_prox_nome: MESES[m %% 12] });
    d.inadimplentes = { clientes: Array.from({ length: n }, (_, i) => ({ cli: i === 0 ? 'Cliente ' + ESTRANHO : 'Cliente Teste ' + (i + 1), v: 100 + i, n: 1, oques: ['honorário'] })) };
    d.inadimplentes.valor = d.inadimplentes.clientes.reduce((s, c) => s + c.v, 0);
    d.inadimplentes.parcelas = n;
    return d;
  };
  window.__rpcs = [];
  window.__feModo = 'ok';
  window.__feDemoras = 0;
  window.__mockRpc = (nome, args) => {
    if (nome !== 'relatorio_fechamento_dados') return { data: [], error: null };
    window.__rpcs.push(args);
    const modo = window.__feModo;
    if (modo === 'demora' || (modo === 'demora1' && window.__feDemoras++ === 0))
      return { data: null, error: { code: '57014', message: 'canceling statement due to statement timeout' } };
    if (modo === 'socios') return { data: null, error: { code: '42501', message: 'Só os sócios veem o fechamento do mês.' } };
    if (modo === 'nulo') return { data: null, error: null };
    return { data: montar(args.p_mes, modo === 'muitos' ? 60 : 17), error: null };
  };
  window.print = () => { window.__impressoes = (window.__impressoes || 0) + 1; window.__tituloNaImpressao = document.title; };
})();
""" % (json.dumps(BASE, ensure_ascii=False), json.dumps(ESTRANHO))

UTIL_PX = 266 * 96 / 25.4   # a área útil da folha: 297 mm menos 14 em cima e 17 embaixo

falhas = 0
def ok(cond, msg):
    global falhas
    print(('  ✓ ' if cond else '  ✗ ') + msg)
    if not cond: falhas += 1

def esperar(p, padrao, ms=10000):
    p.wait_for_function("re => new RegExp(re).test(document.querySelector('#feEstado')?.innerText || '')", arg=padrao, timeout=ms)
    return p.inner_text('#feEstado')

def paginas(p, onde='#feFolhas'):
    return p.eval_on_selector_all(onde + ' .fe-pagina', 'x => x.length')

def main():
    from playwright.sync_api import sync_playwright
    from pypdf import PdfReader
    montar_site()
    srv, porta = servir(); base = f'http://127.0.0.1:{porta}/'
    erros = []
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        cx = b.new_context(viewport={'width': 1500, 'height': 1000}, timezone_id='America/Sao_Paulo')
        cx.grant_permissions(['clipboard-read', 'clipboard-write'], origin=base.rstrip('/'))
        p = cx.new_page()
        p.clock.set_fixed_time(HOJE)
        p.on('pageerror', lambda e: erros.append(str(e)))
        p.add_init_script("(() => { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).startsWith('mr_tour_') ? 'ok' : g.call(this, k); }; })()")
        p.add_init_script(SEMEAR)

        print('\n1. a estante e o mês passado')
        p.goto(base + 'relatorios-vivos.html')
        p.wait_for_selector('.estante-item[data-rel="fechamento"]', state='visible', timeout=8000)
        ok('Fechamento do Mês' in p.inner_text('.estante-item[data-rel="fechamento"]'), 'a estante tem o Fechamento do Mês')
        p.click('.estante-item[data-rel="fechamento"]')
        estado = esperar(p, 'Pronto:')
        n = paginas(p)
        ok(p.evaluate('location.hash') == '#fechamento', 'o clique leva pra #fechamento')
        ok(p.evaluate('window.__rpcs') == [{'p_mes': '2026-11-01'}], f'em 03/12, abre novembro ({p.evaluate("window.__rpcs")})')
        ok(p.inner_text('#feTitulo') == 'Fechamento de novembro de 2026', 'o título é o do mês')
        ok(estado == f'Pronto: {n} páginas no PDF.' and n >= 5 and paginas(p, '#feImpressao') == n, f'as {n} páginas na tela e na impressão ({estado})')
        ok(p.inner_text('#feResumo') == RESUMO, 'o resumo é o da função, como veio')
        rodape = p.eval_on_selector_all('#feFolhas .fe-pagina .rodape', 'x => x.map(e => e.innerText)')
        ok(len(rodape) == n and rodape[-1].endswith(f'página {n} de {n}') and 'Fechamento de novembro de 2026' in rodape[0], 'cada página com o rodapé e o número')
        opcoes = p.eval_on_selector_all('#feMes option', 'x => x.map(o => o.value)')
        ok(opcoes[0] == '2026-11' and opcoes[-1] == '2025-01' and p.input_value('#feMes') == '2026-11', 'o seletor: de novembro de 2026 a janeiro de 2025, em novembro')
        ok(p.is_disabled('[data-fe-nav="1"]') and not p.is_disabled('[data-fe-nav="-1"]'), 'não há mês seguinte ao último fechado; o anterior, sim')
        ok(p.evaluate("document.body.classList.contains('fe-imprime')"), 'com o mês aberto, a impressão é a do fechamento')

        print('\n2. o que vem do banco, como texto')
        ok(p.evaluate('window.__xss') is None and p.eval_on_selector_all('#feFolhas img[onerror], #feImpressao img[onerror]', 'x => x.length') == 0,
           'o nome com HTML não vira imagem (nem roda nada)')
        ok(('Cliente ' + ESTRANHO) in p.inner_text('#feFolhas'), 'e aparece escrito como veio')
        ok(p.eval_on_selector_all('#feResumo *', 'x => x.length') == 0 and '<b>Teste</b>' in p.inner_text('#feResumo'), 'o resumo é texto puro (o <b> aparece escrito)')

        print('\n3. as páginas')
        alturas = p.eval_on_selector_all('#feFolhas .fe-corpo', 'x => x.map(c => c.getBoundingClientRect().height)')
        ok(all(h <= UTIL_PX + 0.5 for h in alturas), f'nada passa da área útil da folha ({[round(h) for h in alturas]} ≤ {round(UTIL_PX)})')
        topo = p.eval_on_selector_all('#feFolhas .fe-pagina', 'x => x.map(pg => (pg.querySelector(".fe-bloco h1, .fe-bloco h2")?.innerText || "").trim())')
        ok(topo[:5] == ['Fechamento de novembro de 2026', 'Receitas', 'Inadimplentes', 'Despesas pagas em novembro', 'Empréstimos'],
           f'cada seção começa numa folha nova ({topo})')

        print('\n4. o Baixar o PDF')
        ok(p.inner_text('#fePdf') == 'Baixar o PDF', 'o botão tem o nome da tarefa da Agenda ("Baixar o PDF")')
        titulo_antes = p.title()
        p.click('#fePdf')
        ok(p.evaluate('window.__impressoes') == 1 and p.evaluate('window.__tituloNaImpressao') == 'Fechamento de novembro de 2026', 'na hora de imprimir, o título da tela é o nome do PDF')
        ok(p.title() == titulo_antes, f'e volta depois ({p.title()!r})')
        p.emulate_media(media='print')
        ok(p.is_visible('#feImpressao .fe-pagina') and not p.is_visible('#feFolhas') and not p.is_visible('#feTitulo'), 'na impressão, só as folhas')
        pdf = PdfReader(io.BytesIO(p.pdf(prefer_css_page_size=True, print_background=True)))
        larg, alt = float(pdf.pages[0].mediabox.width), float(pdf.pages[0].mediabox.height)
        ok(len(pdf.pages) == n, f'o PDF com as mesmas {n} páginas ({len(pdf.pages)})')
        ok(abs(larg - 595.3) < 1.5 and abs(alt - 841.9) < 1.5, f'em A4 ({larg:.1f} × {alt:.1f} pt)')
        # só palavras: aqui o Google Fonts não carrega, e a letra de reserva do teste (a Inter) troca os números pelos
        # tabulares, que o PDF do Chrome não traduz de volta pra texto (com a Manrope da tela de verdade, os números saem)
        txt = [pg.extract_text() for pg in pdf.pages]
        ok('Pontos de atenção' in txt[0] and txt[2].startswith('Inadimplentes') and 'Empréstimos' in txt[-1] and 'uso interno dos sócios' in txt[-1],
           'o texto está no PDF, na ordem das seções')
        p.emulate_media(media='screen')

        print('\n5. o Copiar o resumo')
        p.click('#feCopiar')
        p.wait_for_function("() => document.querySelector('#feCopiar').innerText.includes('Copiado')", timeout=4000)
        ok(p.evaluate('navigator.clipboard.readText()') == RESUMO, 'o resumo vai pra área de transferência inteiro')
        ok('é só colar no grupo' in p.inner_text('#feEstado'), 'e a tela diz o que fazer')
        p.evaluate("() => { navigator.clipboard.writeText = () => Promise.reject(new Error('sem permissão')); }")
        p.click('#feCopiar')
        esperar(p, 'Não consegui copiar sozinho')
        ok(p.evaluate('window.getSelection().toString()') == RESUMO, 'sem a área de transferência, o resumo fica selecionado pra copiar à mão')

        print('\n6. o endereço do aviso e o mês')
        p.evaluate("() => { window.__rpcs = []; location.hash = 'fechamento-2026-10'; }")
        esperar(p, 'Pronto:.*', 10000)
        p.wait_for_function("() => document.querySelector('#feTitulo').innerText.includes('outubro')", timeout=8000)
        ok(p.evaluate('window.__rpcs') == [{'p_mes': '2026-10-01'}] and p.input_value('#feMes') == '2026-10', 'o #fechamento-2026-10 do botão do aviso abre outubro')
        ok(not p.is_disabled('[data-fe-nav="1"]') and not p.is_disabled('[data-fe-nav="-1"]'), 'no meio da lista, as duas setas')
        p.click('[data-fe-nav="-1"]')
        p.wait_for_function("() => document.querySelector('#feTitulo').innerText === 'Fechamento de setembro de 2026'", timeout=8000)
        ok(p.evaluate('location.hash') == '#fechamento/2026-09', 'a seta volta um mês')
        p.select_option('#feMes', '2025-01')
        p.wait_for_function("() => document.querySelector('#feTitulo').innerText === 'Fechamento de janeiro de 2025'", timeout=8000)
        ok(p.is_disabled('[data-fe-nav="-1"]'), 'em janeiro de 2025, o primeiro mês, sem mês anterior')
        p.evaluate("() => { location.hash = 'fechamento/2023-05'; }")
        p.wait_for_function("() => document.querySelector('#feTitulo').innerText === 'Fechamento de novembro de 2026'", timeout=8000)
        ok(p.input_value('#feMes') == '2026-11', 'um mês fora da lista abre o mês passado')

        print('\n7. a lista grande')
        p.evaluate("() => { window.__feModo = 'muitos'; location.hash = 'fechamento-2026-10'; }")
        esperar(p, 'Pronto:')
        p.wait_for_function("() => document.querySelector('#feTitulo').innerText.includes('outubro')", timeout=8000)
        texto = p.inner_text('#feImpressao')
        clientes = p.eval_on_selector_all('#feImpressao td.pos + td', 'x => x.map(e => e.innerText)')
        ok(len([c for c in clientes if c.startswith('Cliente Teste') or c.startswith('Cliente <img')]) == 60, f'os 60 clientes do mês, nenhum perdido ({len(clientes)} linhas)')
        ok(all(clientes.count(f'Cliente Teste {i}') == 1 for i in range(2, 61)), 'cada um uma vez só')
        ok('Inadimplentes de outubro, continuação' in texto, 'a tabela continua na folha seguinte, dita')
        alturas = p.eval_on_selector_all('#feFolhas .fe-corpo', 'x => x.map(c => c.getBoundingClientRect().height)')
        ok(all(h <= UTIL_PX + 0.5 for h in alturas), f'e nenhuma folha passa da altura ({[round(h) for h in alturas]})')
        p.evaluate("() => { window.__feModo = 'ok'; }")

        print('\n8. o banco que demora')
        p.evaluate("() => { window.__rpcs = []; window.__feDemoras = 0; window.__feModo = 'demora1'; location.hash = 'fechamento-2026-09'; }")
        esperar(p, 'Pronto:')
        ok(len(p.evaluate('window.__rpcs')) == 2, 'na primeira demora, tenta de novo sozinho e monta')
        p.evaluate("() => { window.__rpcs = []; window.__feModo = 'demora'; location.hash = 'fechamento-2026-08'; }")
        t = esperar(p, 'Não consegui montar')
        ok(t.startswith('Não consegui montar o fechamento: o banco demorou demais pra responder.') and 'statement timeout' not in t, 'demorando de novo, diz em português')
        ok(len(p.evaluate('window.__rpcs')) == 2 and p.is_visible('#feTentar'), 'tentou duas vezes, e oferece o "Tentar de novo"')
        ok(p.is_disabled('#fePdf') and p.is_disabled('#feCopiar') and not p.evaluate("document.body.classList.contains('fe-imprime')"),
           'sem números, sem PDF nem resumo, e a impressão volta a ser a da tela')
        p.evaluate("() => { window.__feModo = 'ok'; }")
        p.click('#feTentar')
        esperar(p, 'Pronto:')
        ok(p.inner_text('#feTitulo') == 'Fechamento de agosto de 2026' and not p.is_disabled('#fePdf'), 'o "Tentar de novo", com o banco de volta, monta agosto')

        print('\n9. quem não é sócio e o mês sem números')
        p.evaluate("() => { window.__feModo = 'socios'; location.hash = 'fechamento-2026-07'; }")
        ok('só os sócios veem o fechamento do mês' in esperar(p, 'Não consegui montar'), 'quem não é sócio: o porquê, em português')
        p.evaluate("() => { window.__feModo = 'nulo'; location.hash = 'fechamento-2026-06'; }")
        ok(esperar(p, 'Sem números').startswith('Sem números do Conta Azul pra junho de 2026.'), 'sem números do mês: diz, com o "Tentar de novo"')
        p.evaluate("() => { window.__feModo = 'ok'; location.hash = 'fechamento'; }")
        esperar(p, 'Pronto:')

        print('\n10. sair da aba')
        p.click('#feVoltar')
        p.wait_for_selector('#vistaEstante', state='visible', timeout=8000)
        p.wait_for_function("() => !document.body.classList.contains('fe-imprime')", timeout=4000)
        ok(paginas(p, '#feImpressao') == 0, 'voltando pra estante, nada do fechamento fica pra impressão')
        p.emulate_media(media='print')
        ok(p.is_visible('#vistaEstante'), 'e a impressão volta a ser a da tela')
        p.emulate_media(media='screen')
        p.go_back()
        esperar(p, 'Pronto:')
        ok(p.evaluate("document.body.classList.contains('fe-imprime')") and paginas(p, '#feImpressao') >= 5, 'o voltar do navegador abre o fechamento de novo')
        p.close(); cx.close(); b.close()
    srv.shutdown()
    for e in erros: print('  ✗ erro de JavaScript:', e)
    print(f'\n{falhas + len(erros)} falha(s).' if falhas or erros else '\nTudo certo.')
    sys.exit(1 if falhas or erros else 0)

if __name__ == '__main__':
    main()
