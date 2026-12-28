"""
Os Relatórios Vivos › Previsão do Mês (03/12/2026, o "pode prosseguir com a parte do sistema" do Samuel, 19h23): a aba
com a previsão da semana que vai pro grupo do WhatsApp com o Diego toda segunda, o PDF pela impressão do navegador, o
resumo pra colar junto e o Atualizar. Sem login e sem banco (o mock do conferir.py; a função relatorio_previsao_dados
responde por window.__mockRpc, com números e nomes inventados). O relógio parado em 03/12/2026, ao meio-dia. Entra como
o Samuel.

    python tests/harness/previsao.py

Confere:
  1. a estante tem a Previsão, e ela abre a mais recente (sem mês: a função escolhe), com o título e a semana, as
     páginas e o resumo da função;
  2. o nome com HTML, no relatório e no resumo, sai como texto;
  3. as páginas: cada uma cabe na folha (nada cortado), e cada seção começa numa folha nova;
  4. o Baixar o PDF: o título da tela é o nome do PDF na hora de imprimir (com a semana), e volta depois; na impressão
     só vão as folhas, e o PDF sai com o mesmo número de páginas, em A4;
  5. o Copiar o resumo;
  6. o Atualizar: lê de novo e monta com os números novos, sem os botões enquanto lê;
  7. o banco que demora: tenta de novo sozinho uma vez; demorando de novo, diz em português, com o "Tentar de novo";
  8. quem não é sócio: a frase da função, em português;
  9. o endereço do botão do aviso (#previsao) e a troca com o Fechamento, na mesma vista (cada um com o seu alto);
 10. sair da aba: nada mais vai pra impressão;
e nenhum erro de JavaScript. Termina com código 1 se alguma checagem falhar.
"""
import io, sys, json, pathlib
sys.dont_write_bytecode = True
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from conferir import montar_site, servir

HOJE = '2026-12-03T12:00:00'
ESTRANHO = '<img src=x onerror="window.__xss=1">'
RESUMO = ('*Previsão de dezembro de 2026* (números de teste)\n_Semana de 01/12 a 06/12_\n\n'
          '*Receitas previstas:* R$ 60.000,00 (subiram 3,4%, +R$ 2.000,00 desde o começo do mês)\n'
          'O cliente <b>Teste</b> segue em aberto.')
DADOS = {
    'mes': '2026-12', 'mes_nome': 'dezembro', 'mes_ant_nome': 'novembro', 'mes_prox_nome': 'janeiro', 'ano': 2026,
    'hoje': '2026-12-03', 'referencia': '2026-12-07', 'semana_de': '2026-12-01', 'semana_ate': '2026-12-06',
    'posicao': '2026-12-03T11:50:00-03:00',
    'receitas': {
        'previstas': 60000, 'rec_antes': 500, 'rec_mes': 2500, 'a_receber': 57100, 'vencido': 300, 'vencido_n': 2,
        'vencidas': [{'cli': 'Cliente ' + ESTRANHO, 'v': 200, 'n': 1, 'desde': '2026-12-01'}, {'cli': 'Cliente Teste B', 'v': 100, 'n': 1, 'desde': '2026-12-02'}],
        'por_tipo': [{'nome': 'Honorários mensais', 'previsto': 50000, 'recebido': 2000, 'a_receber': 48000},
                     {'nome': 'Consultorias', 'previsto': 7000, 'recebido': 0, 'a_receber': 7000},
                     {'nome': 'Outras', 'previsto': 3000, 'recebido': 1000, 'a_receber': 2100}],
        'outras': [{'nome': 'Outras receitas de teste', 'v': 3000}],
        'entrou': 3200, 'entrou_do_mes': 2500, 'entrou_atrasados': 700, 'entrou_adiantados': 0
    },
    'despesas': {
        'previstas': 50000, 'prev_op': 40000, 'prev_pro': 10000, 'n': 60, 'pago_antes': 4000, 'pago_mes': 1000, 'a_pagar': 45000,
        'a_pagar_op': 35000, 'a_pagar_pro': 10000, 'vencido': 150, 'vencido_n': 1,
        'por_tipo': [{'nome': 'Pró-labore', 'previsto': 10000, 'pago': 0, 'a_pagar': 10000},
                     {'nome': 'Folha dos funcionários', 'previsto': 15000, 'pago': 0, 'a_pagar': 15000},
                     {'nome': 'Outras', 'previsto': 25000, 'pago': 5000, 'a_pagar': 20000}],
        'outras': [{'nome': 'Tipo Teste ' + str(i + 1), 'v': 1000 - i * 10} for i in range(7)],
        'maiores': [{'desc': 'Despesa Teste ' + str(i + 1), 'venc': '2026-12-02' if i == 1 else '2026-12-15', 'v': 3000 - i * 100, 'tipo': 'Tipo Teste'} for i in range(12)],
        'saiu': 1800, 'saiu_op': 1800, 'saiu_pro': 0, 'saiu_atrasados': 800, 'saiu_adiantados': 0
    },
    'emprestimos': {
        'pago': 50, 'estornado': 0, 'aberto_ca': 32450, 'aberto_estornado': 2500, 'estornadas': 1, 'tomado': 0, 'tomado_lista': [],
        'grupos': [{'grupo': 'giros', 'nome': 'Giros rápidos (cartões e aplicativos)', 'vence': 30000, 'pago': 0, 'aberto': 30000, 'n': 2},
                   {'grupo': 'escritorio', 'nome': 'Do escritório com os bancos', 'vence': 5000, 'pago': 50, 'aberto': 4950, 'n': 2}],
        'lista': [{'grupo': 'giros', 'desc': 'Giro ' + ESTRANHO, 'venc': '2026-12-02', 'v': 10000, 'aberto': 10000, 'estornada': False},
                  {'grupo': 'escritorio', 'desc': 'Contrato Teste (3/24)', 'venc': '2026-12-10', 'v': 2500, 'aberto': 2450, 'estornada': False},
                  {'grupo': 'escritorio', 'desc': 'Contrato Teste (4/24)', 'venc': '2026-12-20', 'v': 2500, 'aberto': 2500, 'estornada': True, 'tentativas': 9, 'ultima': '2026-12-31'},
                  {'grupo': 'giros', 'desc': 'Giro Teste B', 'venc': '2026-12-22', 'v': 20000, 'aberto': 20000, 'estornada': False}]
    },
    'semanas': [
        {'de': '2026-12-01', 'ate': '2026-12-06', 'entra': 4000, 'entra_aberto': 1000, 'sai_op': 6000, 'sai_op_aberto': 5000, 'sai_emp': 10000, 'sai_emp_aberto': 10000},
        {'de': '2026-12-07', 'ate': '2026-12-13', 'entra': 40000, 'entra_aberto': 40000, 'sai_op': 20000, 'sai_op_aberto': 20000, 'sai_emp': 2500, 'sai_emp_aberto': 2450},
        {'de': '2026-12-14', 'ate': '2026-12-20', 'entra': 10000, 'entra_aberto': 10000, 'sai_op': 20000, 'sai_op_aberto': 20000, 'sai_emp': 2500, 'sai_emp_aberto': 2500},
        {'de': '2026-12-21', 'ate': '2026-12-27', 'entra': 5000, 'entra_aberto': 5000, 'sai_op': 3000, 'sai_op_aberto': 3000, 'sai_emp': 20000, 'sai_emp_aberto': 20000},
        {'de': '2026-12-28', 'ate': '2026-12-31', 'entra': 1000, 'entra_aberto': 1000, 'sai_op': 1000, 'sai_op_aberto': 1000, 'sai_emp': 0, 'sai_emp_aberto': 0}
    ],
    'na_semana': {'entrou': 3200, 'pagou_op': 1800, 'pagou_pro': 0, 'pagou_emp': 50, 'tomou': 0},
    'comparacao': {'desde': '2026-12-01', 'base': 'refeita', 'receitas_previstas': 58000, 'despesas_previstas': 49000, 'resultado': 14000, 'emprestimos_vence': 35000},
    'numeros': {'receitas_previstas': 60000, 'despesas_previstas': 50000, 'resultado': 13500, 'emprestimos_vence': 35000},
    'resumo': RESUMO
}
SEMEAR = """
(() => {
  const DADOS = %s;
  window.__rpcs = [];
  window.__pvModo = 'ok';
  window.__pvDemoras = 0;
  window.__pvLeituras = 0;
  window.__mockRpc = (nome, args) => {
    if (nome !== 'relatorio_previsao_dados' && nome !== 'relatorio_fechamento_dados') return { data: [], error: null };
    window.__rpcs.push({ nome, args });
    if (nome === 'relatorio_fechamento_dados') return { data: null, error: null };
    const modo = window.__pvModo;
    if (modo === 'demora' || (modo === 'demora1' && window.__pvDemoras++ === 0))
      return { data: null, error: { code: '57014', message: 'canceling statement due to statement timeout' } };
    if (modo === 'socios') return { data: null, error: { code: '42501', message: 'Só os sócios veem a previsão do mês.' } };
    const d = JSON.parse(JSON.stringify(DADOS));
    // a cada leitura, um número novo nas receitas previstas: o Atualizar tem de mostrar o de agora
    d.receitas.previstas += 1000 * (window.__pvLeituras++);
    return { data: d, error: null };
  };
  window.print = () => { window.__impressoes = (window.__impressoes || 0) + 1; window.__tituloNaImpressao = document.title; };
})();
""" % json.dumps(DADOS, ensure_ascii=False)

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

        print('\n1. a estante e a previsão mais recente')
        p.goto(base + 'relatorios-vivos.html')
        p.wait_for_selector('.estante-item[data-rel="previsao"]', state='visible', timeout=8000)
        ok('Previsão do Mês' in p.inner_text('.estante-item[data-rel="previsao"]'), 'a estante tem a Previsão do Mês')
        ordem = p.eval_on_selector_all('.estante-item[data-rel]', 'x => x.map(e => e.dataset.rel)')
        ok(ordem[:2] == ['fechamento', 'previsao'], f'logo depois do Fechamento ({ordem})')
        p.click('.estante-item[data-rel="previsao"]')
        estado = esperar(p, 'Pronto:')
        n = paginas(p)
        ok(p.evaluate('location.hash') == '#previsao', 'o clique leva pra #previsao')
        ok(p.evaluate('window.__rpcs') == [{'nome': 'relatorio_previsao_dados', 'args': {}}], f'pede a mais recente, sem mês ({p.evaluate("window.__rpcs")})')
        ok(p.inner_text('#feTitulo') == 'Previsão de dezembro de 2026 · Semana de 01/12 a 06/12', f'o título com a semana ({p.inner_text("#feTitulo")!r})')
        ok(estado == f'Pronto: {n} páginas no PDF.' and n == 5 and paginas(p, '#feImpressao') == n, f'as {n} páginas na tela e na impressão ({estado})')
        ok(p.inner_text('#feResumo') == RESUMO, 'o resumo é o da função, como veio')
        ok(p.query_selector('#feMes') is None and p.is_visible('#feAtualizar') and not p.is_disabled('#feAtualizar'), 'sem seletor de mês, com o Atualizar')
        rodape = p.eval_on_selector_all('#feFolhas .fe-pagina .rodape', 'x => x.map(e => e.innerText)')
        ok(len(rodape) == n and rodape[-1].endswith(f'página {n} de {n}') and 'Previsão de dezembro de 2026' in rodape[0], 'cada página com o rodapé da previsão e o número')
        ok('clique em Atualizar' in p.inner_text('.fe-tela section'), 'a nota diz como ter os números da hora')
        ok(p.evaluate("document.body.classList.contains('fe-imprime')"), 'com a previsão aberta, a impressão é a dela')
        ok(p.eval_on_selector_all('#pvCss', 'x => x.length') == 1 and p.eval_on_selector_all('#feCss', 'x => x.length') == 1, 'o estilo do fechamento e o do gráfico das semanas, uma vez cada')

        print('\n2. o que vem do banco, como texto')
        ok(p.evaluate('window.__xss') is None and p.eval_on_selector_all('#feFolhas img[onerror], #feImpressao img[onerror]', 'x => x.length') == 0,
           'o nome com HTML não vira imagem (nem roda nada)')
        ok(('Cliente ' + ESTRANHO) in p.inner_text('#feFolhas') and ('Giro ' + ESTRANHO) in p.inner_text('#feFolhas'), 'e aparece escrito como veio')
        ok(p.eval_on_selector_all('#feResumo *', 'x => x.length') == 0 and '<b>Teste</b>' in p.inner_text('#feResumo'), 'o resumo é texto puro (o <b> aparece escrito)')

        print('\n3. as páginas')
        alturas = p.eval_on_selector_all('#feFolhas .fe-corpo', 'x => x.map(c => c.getBoundingClientRect().height)')
        ok(all(h <= UTIL_PX + 0.5 for h in alturas), f'nada passa da área útil da folha ({[round(h) for h in alturas]} ≤ {round(UTIL_PX)})')
        topo = p.eval_on_selector_all('#feFolhas .fe-pagina', 'x => x.map(pg => (pg.querySelector(".fe-bloco h1, .fe-bloco h2")?.innerText || "").trim())')
        ok(topo == ['Previsão de dezembro de 2026', 'Semana a semana', 'Receitas', 'Despesas: a operação e o pró-labore', 'Empréstimos'],
           f'cada seção começa numa folha nova ({topo})')
        texto = p.inner_text('#feFolhas')
        ok('O que mudou desde o começo do mês' in texto and 'remontada pelo Conta Azul' in texto, 'a comparação com o começo do mês, remontada, dita')
        ok('meses anteriores sem pagar' not in texto and 'Venceram antes de dezembro' not in texto, 'sem as despesas de meses anteriores (ficam com o fechamento)')
        ok(p.eval_on_selector_all('#feFolhas svg.semanas', 'x => x.length') == 1, 'o gráfico das semanas')
        plano = texto.replace('\u00a0', ' ')
        ok('faltam R$ 32.450,00 e R$ 2.500,00 que o banco estornou' in plano and 'o banco estornou 9 vezes, até 31/12' in plano,
           'a parcela que o banco debita e estorna todo dia, uma linha só, separada do que está em aberto no Conta Azul')

        print('\n4. o Baixar o PDF')
        titulo_antes = p.title()
        p.click('#fePdf')
        ok(p.evaluate('window.__impressoes') == 1 and p.evaluate('window.__tituloNaImpressao') == 'Previsão de dezembro de 2026, semana de 01.12',
           f'na hora de imprimir, o título da tela é o nome do PDF ({p.evaluate("window.__tituloNaImpressao")!r})')
        ok(p.title() == titulo_antes, f'e volta depois ({p.title()!r})')
        p.emulate_media(media='print')
        ok(p.is_visible('#feImpressao .fe-pagina') and not p.is_visible('#feFolhas') and not p.is_visible('#feTitulo'), 'na impressão, só as folhas')
        pdf = PdfReader(io.BytesIO(p.pdf(prefer_css_page_size=True, print_background=True)))
        larg, alt = float(pdf.pages[0].mediabox.width), float(pdf.pages[0].mediabox.height)
        ok(len(pdf.pages) == n, f'o PDF com as mesmas {n} páginas ({len(pdf.pages)})')
        ok(abs(larg - 595.3) < 1.5 and abs(alt - 841.9) < 1.5, f'em A4 ({larg:.1f} × {alt:.1f} pt)')
        txt = [pg.extract_text() for pg in pdf.pages]
        ok('Resumo' in txt[0] and 'Semana a semana' in txt[1] and 'Empréstimos' in txt[-1] and 'uso interno dos sócios' in txt[-1],
           'o texto está no PDF, na ordem das seções')
        p.emulate_media(media='screen')

        print('\n5. o Copiar o resumo')
        p.click('#feCopiar')
        p.wait_for_function("() => document.querySelector('#feCopiar').innerText.includes('Copiado')", timeout=4000)
        ok(p.evaluate('navigator.clipboard.readText()') == RESUMO, 'o resumo vai pra área de transferência inteiro')
        ok('é só colar no grupo' in p.inner_text('#feEstado'), 'e a tela diz o que fazer')

        print('\n6. o Atualizar')
        p.evaluate("() => { window.__rpcs = []; }")
        antes = p.inner_text('#feFolhas')
        p.click('#feAtualizar')
        esperar(p, 'Pronto:')
        ok(p.evaluate('window.__rpcs') == [{'nome': 'relatorio_previsao_dados', 'args': {}}], 'lê de novo, a mais recente')
        depois = p.inner_text('#feFolhas')
        ok('61.000,00' in depois and '61.000,00' not in antes, 'e mostra os números novos')
        ok(not p.is_disabled('#fePdf') and not p.is_disabled('#feAtualizar') and paginas(p, '#feImpressao') == 5, 'com o PDF e o Atualizar de volta')
        p.evaluate("() => { window.__pvModo = 'demora'; }")
        p.click('#feAtualizar')
        p.wait_for_function("() => document.querySelector('#feAtualizar').disabled || /Não consegui/.test(document.querySelector('#feEstado').innerText)", timeout=4000)
        ok(p.is_disabled('#fePdf') and p.is_disabled('#feCopiar'), 'enquanto lê (ou sem números), sem PDF nem resumo')

        print('\n7. o banco que demora')
        t = esperar(p, 'Não consegui montar')
        ok(t.startswith('Não consegui montar a previsão: o banco demorou demais pra responder.') and 'statement timeout' not in t, 'demorando duas vezes, diz em português')
        ok(p.is_visible('#feTentar') and not p.is_disabled('#feAtualizar'), 'com o "Tentar de novo" e o Atualizar')
        ok(not p.evaluate("document.body.classList.contains('fe-imprime')"), 'sem números, a impressão volta a ser a da tela')
        p.evaluate("() => { window.__rpcs = []; window.__pvDemoras = 0; window.__pvModo = 'demora1'; }")
        p.click('#feTentar')
        esperar(p, 'Pronto:')
        ok(len(p.evaluate('window.__rpcs')) == 2 and not p.is_disabled('#fePdf'), 'na primeira demora, tenta de novo sozinho e monta')

        print('\n8. quem não é sócio')
        p.evaluate("() => { window.__pvModo = 'socios'; }")
        p.click('#feAtualizar')
        ok('só os sócios veem a previsão do mês' in esperar(p, 'Não consegui montar'), 'a frase da função, em português')
        p.evaluate("() => { window.__pvModo = 'ok'; }")
        p.click('#feTentar')
        esperar(p, 'Pronto:')

        print('\n9. o endereço do aviso e a troca com o Fechamento')
        p.evaluate("() => { location.hash = 'fechamento'; }")
        esperar(p, 'Sem números')
        ok(p.query_selector('#feMes') is not None and p.query_selector('#feAtualizar') is None, 'o Fechamento com o seletor do mês, sem o Atualizar')
        ok(p.inner_text('#feTitulo') == 'Fechamento de novembro de 2026' and paginas(p) == 0, 'com o título e as folhas dele (sem números, nenhuma)')
        p.evaluate("() => { window.__rpcs = []; location.hash = 'previsao'; }")
        esperar(p, 'Pronto:')
        ok(p.query_selector('#feMes') is None and p.is_visible('#feAtualizar') and paginas(p) == 5, 'o #previsao do botão do aviso volta pra previsão, com o alto dela')
        ok(p.evaluate('window.__rpcs') == [{'nome': 'relatorio_previsao_dados', 'args': {}}], 'lendo a previsão de novo')

        print('\n10. sair da aba')
        p.click('#feVoltar')
        p.wait_for_selector('#vistaEstante', state='visible', timeout=8000)
        p.wait_for_function("() => !document.body.classList.contains('fe-imprime')", timeout=4000)
        ok(paginas(p, '#feImpressao') == 0, 'voltando pra estante, nada da previsão fica pra impressão')
        p.go_back()
        esperar(p, 'Pronto:')
        ok(p.evaluate("document.body.classList.contains('fe-imprime')") and paginas(p, '#feImpressao') == 5, 'o voltar do navegador abre a previsão de novo')
        p.close(); cx.close(); b.close()
    srv.shutdown()
    for e in erros: print('  ✗ erro de JavaScript:', e)
    print(f'\n{falhas + len(erros)} falha(s).' if falhas or erros else '\nTudo certo.')
    sys.exit(1 if falhas or erros else 0)

if __name__ == '__main__':
    main()
