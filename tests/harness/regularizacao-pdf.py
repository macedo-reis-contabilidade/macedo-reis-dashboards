"""
Regularizações: ler o relatório da Receita, do PDF (22/12/2026) — sem login e sem banco (o mock do conferir.py; o relógio
parado na terça, 22/12/2026). Os relatórios são INVENTADOS, no formato dos de verdade (tests/fixtures/receita-pdf/
relatorios.json), e o pdf.js é um dublê, servido no endereço do cdnjs: ele recebe o "PDF" (as linhas, em JSON) e devolve os
pedaços de texto com a posição de cada um, na página deitada, como o de verdade.

    python tests/harness/regularizacao-pdf.py [--fotos]

Confere:
  1. o botão abre a janela, vazia, com o foco no quadro de soltar; pelo teclado, o Enter abre a escolha do arquivo;
  2. a situação fiscal: a empresa achada no cadastro, o total, os grupos com a soma, o processo a apurar, o que ainda vence;
  3. com o Cadin junto: o valor dos processos, o que só ele traz e o total novo; tirar um dos dois volta ao de antes;
  4. o resumo copiado; sem a área de transferência, o texto selecionado;
  5. o relatório para a empresa, numa aba: neutro por padrão, com o nome do escritório só quando se marca, resumido ou débito
     por débito; a aba bloqueada avisa;
  6. abrir o caso: as linhas marcadas, já com o valor, a data do relatório, e o caso nasce com o total;
  7. a empresa com caso em andamento: as linhas vão pra ficha dele, a que já estava lá recebe o valor novo em vez de
     repetir, e só grava no Salvar;
  8. a empresa fora do cadastro, os dois relatórios de empresas diferentes, o PDF cortado e a linha desconhecida;
  9. o arquivo que não é um dos relatórios, o que não abre, o digitalizado, e o leitor que não carrega;
  10. a leitura do cadastro que falha, com o Tentar de novo;
  11. o que vem do PDF entra como texto (o nome com <img onerror> não vira imagem);
  12. no celular, sem rolar de lado; o Esc fecha e o foco volta pro botão;
e nenhum erro de JavaScript.
Termina com código 1 se alguma checagem falhar. Pré-requisito: pip install playwright e python -m playwright install chromium
"""
import sys, json, copy, pathlib
sys.dont_write_bytecode = True
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from conferir import montar_site, servir

RAIZ = pathlib.Path(__file__).resolve().parents[2]
FOTOS = '--fotos' in sys.argv
F = json.loads((RAIZ / 'tests/fixtures/receita-pdf/relatorios.json').read_text(encoding='utf-8'))
MAU = '<img src=x onerror="window.__furou=1">'

def pdf(nome, paginas):
    return {'name': nome, 'mimeType': 'application/pdf', 'buffer': json.dumps({'paginas': paginas}, ensure_ascii=False).encode('utf-8')}
SITUACAO, CADIN, SIMPLES, LIMPO = pdf('situacao.pdf', F['situacao']), pdf('cadin.pdf', F['cadin']), pdf('simples.pdf', F['simples']), pdf('limpo.pdf', F['limpo'])
CORTADO = pdf('cortado.pdf', F['situacao'][:2])
VAZIO, OUTRO = pdf('foto.pdf', [[]]), pdf('nota.pdf', [['NOTA FISCAL DE TESTE', 'Valor  10,00']])
QUEBRADO = {'name': 'quebrado.pdf', 'mimeType': 'application/pdf', 'buffer': b'isto nao e um pdf'}
FURADO = pdf('furado.pdf', [[l.replace('MODELO DE TESTE COMERCIAL LTDA', 'MODELO ' + MAU + ' LTDA') for l in pag] for pag in F['situacao']])

# o dublê do pdf.js: cada linha vira pedaços (separados pelos dois espaços) com a posição na página deitada
DUBLE = """
window.pdfjsLib = { GlobalWorkerOptions: {}, getDocument: ({ data }) => ({ promise: (async () => {
  const ps = JSON.parse(new TextDecoder().decode(data)).paginas;
  return { numPages: ps.length, getPage: async n => ({ getViewport: () => ({ transform: [0, 1, 1, 0, 0, 0] }), getTextContent: async () => ({ items: ps[n - 1].flatMap((l, i) => {
    let x = 10; return l.split(/\\s{2,}/).map(s => { const it = { str: s, width: s.length * 5, transform: [0, 10, -10, 0, 20 + i * 12, x] }; x += s.length * 5 + 20; return it; });
  }) }) }) };
})() }) };
"""
EMPRESAS = [
    {'id': 'e1', 'nome_principal': 'MODELO DE TESTE COMERCIAL LTDA', 'nome_fantasia': None, 'documento': '11222333000181', 'tipo_pessoa': 'PJ', 'status': 'ativo', 'regime_tributario': 'Lucro Presumido'},
    {'id': 'e2', 'nome_principal': 'EXEMPLO DE TESTE NO SIMPLES LTDA', 'nome_fantasia': None, 'documento': '22333444000181', 'tipo_pessoa': 'PJ', 'status': 'ativo', 'regime_tributario': 'Simples Nacional'},
]
CASOS = [{'id': 'rg2', 'cliente_id': 'e2', 'campanha': 'Regularização de impostos', 'data_base': '2026-11-10', 'prazo_final': None, 'status': 'apresentado', 'total_debitos': 2000, 'entrada_prevista': None, 'obs_geral': None, 'contexto': None,
          'proximos_passos': None, 'criado_em': '2026-11-10T10:00:00Z', 'atualizado_em': '2026-11-10T10:00:00Z'}]
D = lambda id, ordem, orgao, descricao, valor: {'id': id, 'regularizacao_id': 'rg2', 'ordem': ordem, 'orgao': orgao, 'descricao': descricao, 'valor': valor, 'condicao': None, 'situacao': None, 'status': 'pendente', 'obs': None, 'nao_soma': False, 'junto_anterior': False, 'entrada': None}
DEBITOS = [D('d1', 1, 'Simples Nacional', 'Simples Nacional ref. 03 e 04/2026', 2000), D('d2', 2, 'PGFN', 'Dívida ativa da União', None)]
SEMEAR = """
(() => {
  let db;
  Object.defineProperty(window, '__mockDb', { configurable: true, get() { return db; }, set(v) {
    db = v; const D = %s;
    v.clientes = (v.clientes || []).concat(D.empresas);
    v.carteira_info = D.empresas.map(c => ({ cliente_id: c.id, entrada: '2025-01-01', saida: null, clientes: c }));
    v.receita_empresas = []; v.receita_pgdas = []; v.receita_pagamentos = []; v.vigia_achados = [];
    v.regularizacoes = D.casos; v.regularizacao_debitos = D.debitos; v.regularizacao_servicos = [];
  } });
})();
""" % json.dumps({'empresas': EMPRESAS, 'casos': CASOS, 'debitos': DEBITOS}, ensure_ascii=False)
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
    erros, dialogos, escolhas = [], [], []
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        ctx = b.new_context(viewport={'width': 1366, 'height': 900})
        ctx.grant_permissions(['clipboard-read', 'clipboard-write'], origin=base.rstrip('/'))
        com_leitor = {'v': True}
        def rota(r):
            if not com_leitor['v']: return r.abort()
            r.fulfill(body=DUBLE if r.request.url.endswith('pdf.min.js') else '', content_type='application/javascript', headers={'Access-Control-Allow-Origin': '*'})
        ctx.route('**/cdnjs.cloudflare.com/ajax/libs/pdf.js/**', rota)

        def abrir(largura=1366, altura=900, antes='', tema=None, janela=True):
            p = ctx.new_page(); p.set_viewport_size({'width': largura, 'height': altura})
            p.on('pageerror', lambda e: erros.append(str(e)))
            p.on('filechooser', lambda fc: escolhas.append(fc))   # desde o começo: o expect_file_chooser, ligado na hora do Enter, às vezes chega depois da escolha
            p.on('dialog', lambda d: (dialogos.append(d.message), d.accept()))
            p.clock.set_fixed_time('2026-12-22T13:00:00-03:00')
            p.add_init_script(TOUR + f"; localStorage.setItem('mr_tema', '{tema or 'escuro'}')")
            p.add_init_script(antes + SEMEAR)
            p.goto(base + 'fiscal-regularizacao.html')
            p.wait_for_function("() => document.getElementById('fTod').textContent === '1'", timeout=10000)
            if janela: p.click('#btnRelatorio'); p.wait_for_selector('#ovRelatorio.on')
            return p
        T = lambda p, sel: ' '.join((p.inner_text(sel) or '').replace('\xa0', ' ').split())
        def soltar(p, *arquivos, espera="() => !/^Lendo/.test(document.getElementById('rpMsg').textContent) && !/^Procurando/.test((document.getElementById('rpCadastro') || { textContent: '' }).textContent)"):
            p.set_input_files('#rpArquivos', list(arquivos)); p.wait_for_timeout(120); p.wait_for_function(espera, timeout=8000)
        linhas = lambda p: p.evaluate("() => [...document.querySelectorAll('#rpResultado .rp-linha')].map(l => [l.querySelector('input').checked, l.querySelector('.rp-txt').firstChild.textContent, l.querySelector('.rp-valor').textContent.replace(/\\u00a0/g, ' ')])")
        grupos = lambda p: p.evaluate("() => [...document.querySelectorAll('#rpResultado .rp-grupo .rg-sec')].map(s => [s.firstChild.textContent, (s.querySelector('span') || { textContent: '' }).textContent.replace(/\\u00a0/g, ' ')])")
        foto = lambda p, nome: (p.wait_for_timeout(250), p.screenshot(path=str(RAIZ / '.harness' / 'fotos' / f'regularizacao-pdf-{nome}.png'))) if FOTOS else None
        if FOTOS: (RAIZ / '.harness' / 'fotos').mkdir(parents=True, exist_ok=True)

        print('1. A janela')
        p = abrir()
        ok('Solte aqui o PDF da situação fiscal, o do Cadin ou os dois' in T(p, '#rpSolta') and 'não é enviado nem guardado' in T(p, '#rpSolta'), 'vazia, dizendo o que soltar e que o arquivo não sai do navegador')
        ok(p.evaluate("() => document.activeElement.id") == 'rpSolta' and all(p.is_hidden(s) for s in ('#rpCopiar', '#rpPapel', '#rpCaso', '#rpResultado')), 'o foco no quadro, e os botões só depois da leitura')
        p.keyboard.press('Enter')
        for _ in range(100):
            if escolhas: break
            p.wait_for_timeout(50)
        ok(len(escolhas) == 1 and escolhas[0].is_multiple(), 'pelo teclado, o Enter abre a escolha, de mais de um arquivo')
        foto(p, 'vazia')

        print('2. A situação fiscal')
        soltar(p, SITUACAO)
        ok('MODELO DE TESTE COMERCIAL LTDA' in T(p, '.rp-quem') and '11.222.333/0001-81' in T(p, '.rp-quem') and 'Situação fiscal de 22/12/2026, 10:15' in T(p, '.rp-quem'), f'a empresa e o dia do relatório ({T(p, ".rp-quem")!r})')
        ok(p.get_attribute('#rpCadastro a', 'href') == 'clientes/editar.html?id=e1', 'achada no cadastro, com o link da ficha')
        ok(T(p, '.rp-total') == 'R$ 3.847,20 em aberto na Receita Federal, fora o que vem sem valor', f'o total, dizendo que falta valor ({T(p, ".rp-total")!r})')
        ok(grupos(p)[:4] == [['Vencido, sem parcelamento', 'R$ 3.047,20'], ['Processos fiscais', ''], ['Parcelamentos com pendência', 'R$ 800,00'], ['Parcelamentos na PGFN com pendência', '']], f'os grupos, com a soma ({grupos(p)})')
        l = linhas(p)
        ok(l[0] == [True, 'IRPJ ref. 3º trim./2026', 'R$ 1.170,00'] and [True, 'Processo fiscal nº 10100.100100/2026-10', 'a apurar'] in l and l[-1] == [False, 'Declaração não entregue: GFIP ref. 01 a 04/2020', ''], f'as linhas: o débito marcado, o processo a apurar e a declaração desmarcada ({l})')
        ok('venceu em 30/10/2026' in T(p, '#rpResultado') and 'A vencer em 24/12/2026' in T(p, '.rp-tambem') and 'Fora do Simples Nacional desde 31/12/2022' in T(p, '.rp-tambem'), 'quando venceu cada um, e o que o relatório também diz')
        ok('é ele que diz o valor dos processos fiscais' in T(p, '#rpSolta'), 'o quadro pede o Cadin')
        ok(T(p, '#rpCaso') == 'Abrir caso com o marcado' and p.is_enabled('#rpCaso') and p.get_attribute('#rpCaso', 'title') == '8 linhas, R$ 3.847,20', f'o botão do caso, com quantas linhas e a soma ({p.get_attribute("#rpCaso", "title")!r})')

        print('3. Com o Cadin')
        soltar(p, CADIN)
        ok(T(p, '.rp-total') == 'R$ 7.607,20 em aberto na Receita Federal, com multa e juros' and ['Processos fiscais', 'R$ 3.510,00'] in grupos(p) and ['Só no Cadin', 'R$ 250,00'] in grupos(p), f'o total novo, os processos com o valor e o que só ele traz ({T(p, ".rp-total")!r})')
        ok('IRPJ 2º trim./2025: R$ 1.500,00 · CSLL 2º trim./2025: R$ 900,00 · Cofins 05 e 06/2025: R$ 610,00' in T(p, '#rpResultado'), 'o que há dentro do processo')
        ok(T(p, '.rp-tambem').startswith('Inscrita no Cadin desde 03/02/2026.') and T(p, '#rpLista').count('.pdf') == 2, 'desde quando está no Cadin, e os dois arquivos na lista')
        foto(p, 'os-dois')
        p.click('[data-tirar="cadin"]')
        ok(T(p, '.rp-total').startswith('R$ 3.847,20') and T(p, '#rpLista').count('.pdf') == 1, 'tirar o Cadin volta ao de antes')
        # solto em qualquer lugar da janela, não só no quadro
        p.evaluate("""([nome, texto]) => { const d = new DataTransfer(); d.items.add(new File([texto], nome, { type: 'application/pdf' }));
          document.querySelector('#rpResultado').dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: d })); }""", ['cadin.pdf', CADIN['buffer'].decode('utf-8')])
        p.wait_for_function("() => document.querySelector('.rp-total').textContent.includes('7.607,20')", timeout=5000)
        ok(True, 'arrastado e solto no meio da janela, entra igual')

        print('4. O resumo')
        p.click('#rpCopiar'); p.wait_for_function("() => /copiado/.test(document.getElementById('rpAviso').textContent)")
        t = p.evaluate('() => navigator.clipboard.readText()')
        ok(t.startswith('*MODELO DE TESTE COMERCIAL LTDA* (CNPJ 11.222.333/0001-81)') and '*Processos fiscais: R$ 3.510,00*' in t and 'Em aberto na Receita Federal: *R$ 7.607,20*' in t, 'copiado, pronto pra colar')
        p.evaluate("() => { navigator.clipboard.writeText = () => Promise.reject(new Error('sem permissão')); }")
        p.click('#rpCopiar'); p.wait_for_selector('#rpTexto:not([hidden])')
        ok(p.evaluate("() => document.getElementById('rpTexto').selectionEnd > 300 && document.activeElement.id === 'rpTexto'") and 'Ctrl+C' in T(p, '#rpAviso'), 'sem a área de transferência, o texto fica selecionado')

        print('5. O relatório para a empresa')
        def papel():
            with ctx.expect_page() as nova: p.click('#rpPapel')
            n = nova.value; n.wait_for_selector('h1'); return n
        n = papel(); t = T(n, 'main')
        ok(t.startswith('Resumo da situação fiscal MODELO DE TESTE COMERCIAL LTDA CNPJ 11.222.333/0001-81') and 'Total em aberto na Receita Federal 7.607,20' in t and n.title() == 'Resumo da situação fiscal - MODELO DE TESTE COMERCIAL LTDA', 'numa aba, com o nome do arquivo no título')
        ok(not any(x in n.content().lower() for x in ('macedo', 'reis', 'crc', '<img')) and '2089-01' in t, 'neutro, débito por débito')
        if FOTOS: n.screenshot(path=str(RAIZ / '.harness' / 'fotos' / 'regularizacao-pdf-papel.png'), full_page=True)
        n.close()
        p.uncheck('#rpDetalhe'); p.check('#rpCasa'); n = papel()
        ok(n.query_selector('.casa img') is not None and 'Macedo & Reis Contabilidade' in T(n, '.casa') and '2089-01' not in T(n, 'main'), 'com o nome do escritório e resumido, quando se marca')
        n.close()
        p.evaluate("() => { window.__abrir = window.open; window.open = () => null; }"); p.click('#rpPapel')
        ok('bloqueou a aba' in T(p, '#rpAviso'), 'a aba bloqueada avisa')

        print('6. Abrir o caso')
        p.click('#rpResultado .rp-linha:has-text("Cofins ref. 07 e 08/2026")')
        ok(p.get_attribute('#rpCaso', 'title') == '8 linhas, R$ 6.554,00', f'desmarcada uma, a soma acompanha ({p.get_attribute("#rpCaso", "title")!r})')
        p.click('#rpCaso'); p.wait_for_selector('#ovNovo.on')
        ok(p.is_hidden('#ovRelatorio') and p.input_value('#nvCliente') == 'e1' and p.input_value('#nvBase') == '2026-12-22' and T(p, '#nvRecTitulo').lower().startswith('o que o relatório diz'), 'a janela do caso novo, com a empresa e o dia do relatório')
        nv = p.evaluate("() => [...document.querySelectorAll('#nvReceita label')].map(l => [l.querySelector('input').checked, l.querySelector('.rp-valor').textContent.replace(/\\u00a0/g, ' ')])")
        ok(len(nv) == 8 and all(x[0] for x in nv) and nv[0][1] == 'R$ 1.170,00' and nv[-1][1] == 'a apurar', f'as marcadas, com o valor ({nv})')
        foto(p, 'caso')
        p.evaluate("() => { document.getElementById('nvCriar').click(); document.getElementById('nvCriar').click(); }")
        p.wait_for_selector('#ovFicha.on')
        d = p.evaluate("() => { const c = window.__mockDb.regularizacoes.filter(x => x.cliente_id === 'e1'), ds = window.__mockDb.regularizacao_debitos.filter(x => c[0] && x.regularizacao_id === c[0].id); return [c.length, c[0].total_debitos, c[0].data_base, c[0].status, ds.map(x => [x.ordem, x.orgao, x.descricao, x.valor])]; }")
        ok(d[:4] == [1, 6554, '2026-12-22', 'levantamento'] and len(d[4]) == 8 and d[4][0] == [1, 'Receita Federal', 'IRPJ ref. 3º trim./2026', 1170] and d[4][-1][3] is None, f'dois cliques, um caso só, com o total e as linhas ({d})')
        p.close()

        print('7. Com o caso em andamento')
        p = abrir(); soltar(p, SIMPLES)
        ok('caso em andamento: Apresentado' in T(p, '#rpCadastro') and T(p, '#rpCaso') == 'Pôr no caso em andamento', f'a janela diz do caso, e o botão muda ({T(p, "#rpCadastro")!r})')
        faltas = [x.replace('\xa0', ' ') for x in p.locator('.rp-falta').all_inner_texts()]
        ok(len(faltas) == 2 and faltas[0].startswith('R$ 377,00 do que está em aberto é INSS descontado do salário dos funcionários (') and '05/2025' in faltas[0] and '13º' in faltas[0], f'o INSS descontado dos funcionários vem dito, com o do 13º ({faltas[:1]})')
        ok('LINHA NOVA QUE A LEITURA NAO CONHECE' in faltas[-1], 'a linha que a leitura não reconheceu é dita')
        foto(p, 'simples')
        p.click('#rpCaso'); p.wait_for_selector('#ovFicha.on')
        f = lambda: p.evaluate("() => [...document.querySelectorAll('#fiDebitos tr')].map(tr => [tr.querySelector('.d-desc').value, tr.querySelector('.d-valor').value])")
        ok(f()[0] == ['Simples Nacional ref. 03 e 04/2026', '2.530,00'] and len(f()) == 7 and sum(x[0].startswith('Simples Nacional ref.') for x in f()) == 1, f'a linha que já estava recebe o valor novo, sem repetir ({f()})')
        ok(T(p, '#fiMsg') == '5 linhas do relatório na lista e 1 com o valor atualizado: confira e clique em Salvar. As que já estavam sem valor podem repetir estas: tire as repetidas.', f'a ficha diz o que mudou ({T(p, "#fiMsg")!r})')
        ok(p.evaluate("() => window.__mockDb.regularizacao_debitos.length") == 2, 'nada gravado ainda')
        p.click('#fiSalvar'); p.wait_for_function("() => window.__mockDb.regularizacao_debitos.length === 7", timeout=5000)
        p.wait_for_function("() => window.__mockDb.regularizacoes.find(c => c.id === 'rg2').total_debitos === 3638.25", timeout=5000)
        ok(p.evaluate("() => window.__mockDb.regularizacao_debitos.find(d => d.id === 'd1').valor") == 2530, 'no Salvar, o valor novo na mesma linha, e o total do caso')
        if p.is_visible('#ovFicha'): p.click('#fiFechar')
        p.click('#btnRelatorio'); p.wait_for_selector('#ovRelatorio.on')
        ok(p.is_hidden('#rpResultado') and T(p, '#rpLista') == '', 'aberta de novo, a janela vem vazia')
        soltar(p, SIMPLES); p.click('#rpCaso'); p.wait_for_selector('#ovFicha.on')
        ok(T(p, '#fiMsg') == 'O que foi marcado já está na lista, com o mesmo valor.' and len(f()) == 7, f'o mesmo relatório de novo não repete nada ({T(p, "#fiMsg")!r})')
        p.close()

        print('8. O que não fecha')
        p = abrir(); soltar(p, LIMPO)
        ok('Fora do cadastro' in T(p, '#rpCadastro') and p.get_attribute('#rpCadastro a', 'href') == 'clientes/novo.html' and p.is_disabled('#rpCaso'), 'a empresa fora do cadastro: o caminho pra cadastrar, e o caso desligado')
        ok('O relatório não aponta débito nem pendência.' in T(p, '#rpResultado') and T(p, '.rp-total') == 'R$ 0,00 nada vencido com valor na Receita', 'sem pendência, diz isso')
        ok(p.is_enabled('#rpCopiar') and p.is_enabled('#rpPapel'), 'e o resumo e o relatório seguem valendo pra ela')
        p.click('[data-tirar="situacao"]')
        ok(p.is_hidden('#rpResultado') and p.is_hidden('#rpCopiar'), 'tirado o arquivo, a janela volta a vazia')
        soltar(p, SIMPLES, CADIN)
        ok('são de empresas diferentes (EXEMPLO DE TESTE NO SIMPLES LTDA e MODELO DE TESTE COMERCIAL LTDA)' in T(p, '#rpMsg') and T(p, '.rp-total').startswith('R$ 3.638,25'), f'os dois de empresas diferentes: só o da situação fiscal, com o aviso ({T(p, "#rpMsg")!r})')
        p.click('[data-tirar="cadin"]'); soltar(p, CORTADO)
        ok('o PDF pode estar cortado' in T(p, '#rpResultado'), 'o PDF cortado avisa')

        print('9. O arquivo que não serve')
        soltar(p, OUTRO); ok('“nota.pdf” não é o relatório de situação fiscal nem o do Cadin.' in T(p, '#rpMsg') and T(p, '.rp-quem').startswith('MODELO DE TESTE'), 'outro PDF: o aviso, e o que já estava lido fica')
        soltar(p, QUEBRADO, SITUACAO); ok('Não consegui abrir “quebrado.pdf”' in T(p, '#rpMsg') and 'cortado' not in T(p, '#rpResultado'), 'o que não abre avisa, e o outro da mesma vez entra')
        soltar(p, VAZIO); ok('“foto.pdf” não tem texto, parece foto ou digitalização' in T(p, '#rpMsg'), 'o digitalizado')
        p.close()
        com_leitor['v'] = False; p = abrir(); soltar(p, SITUACAO)
        ok('Não consegui carregar o leitor de PDF' in T(p, '#rpMsg') and p.is_hidden('#rpResultado'), 'o leitor que não carrega')
        com_leitor['v'] = True; soltar(p, SITUACAO); ok(T(p, '.rp-total').startswith('R$ 3.847,20'), 'e na segunda tentativa vai')
        p.close()

        print('10. O cadastro que não lê')
        p = abrir(); p.evaluate("() => { window.__mockErroTabela = { clientes: 'TypeError: Failed to fetch' }; }"); soltar(p, SITUACAO)
        ok('Não consegui ler o cadastro agora' in T(p, '#rpCadastro') and p.is_disabled('#rpCaso') and p.is_enabled('#rpCopiar'), f'avisa, sem dizer que a empresa está fora ({T(p, "#rpCadastro")!r})')
        p.evaluate("() => { window.__mockErroTabela = null; }"); p.click('#rpDeNovo'); p.wait_for_selector('#rpCadastro a')
        ok(p.is_enabled('#rpCaso'), 'o Tentar de novo acha a empresa e liga o caso')
        p.close()

        print('11. O que vem do PDF é texto')
        p = abrir(); soltar(p, FURADO); p.wait_for_timeout(200)
        with ctx.expect_page() as nova: p.click('#rpPapel')
        n = nova.value; n.wait_for_selector('h1'); n.wait_for_timeout(200)
        ok(MAU in T(p, '.rp-quem') and not p.evaluate('() => window.__furou') and not n.evaluate('() => window.__furou') and MAU in T(n, 'main'), 'o nome com HTML não roda, nem na janela nem no papel')
        n.close(); p.close()

        print('12. O celular e o teclado')
        for largura in (390, 360):
            p = abrir(largura, 780); soltar(p, SITUACAO, CADIN)
            m = p.evaluate("() => { const c = document.querySelector('#ovRelatorio .rg-card'), r = c.getBoundingClientRect(); return [document.documentElement.scrollWidth, innerWidth, c.scrollWidth, c.clientWidth, Math.round(r.left), Math.round(r.right), [...c.querySelectorAll('.janela-pe .btn')].every(b => { const x = b.getBoundingClientRect(); return x.left >= 0 && x.right <= innerWidth && x.bottom <= innerHeight; })]; }")
            ok(m[0] <= m[1] and m[2] <= m[3] and m[4] >= 0 and m[5] <= m[1] and m[6], f'a {largura} px: nada passa da borda, e os botões à vista ({m})')
            foto(p, f'celular-{largura}')
            if largura == 390:
                p.keyboard.press('Escape'); p.wait_for_function("() => !document.getElementById('ovRelatorio').classList.contains('on')")
                ok(p.evaluate('() => document.activeElement.id') == 'btnRelatorio', 'o Esc fecha, e o foco volta pro botão')
            p.close()
        if FOTOS:
            p = abrir(tema='claro'); soltar(p, SITUACAO, CADIN); foto(p, 'claro'); p.close()

        ok(not erros, f'nenhum erro de JavaScript ({erros[:3]})')
        ok(not dialogos, f'nenhum aviso inesperado ({dialogos[:2]})')
        b.close()
    srv.shutdown()
    print(f'\n{falhas} falha(s).' if falhas else '\nTudo certo.')
    sys.exit(1 if falhas else 0)

if __name__ == '__main__':
    main()
