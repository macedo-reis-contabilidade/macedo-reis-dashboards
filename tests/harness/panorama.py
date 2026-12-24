"""O panorama da empresa (22/12/2026, assets/js/panorama*.js): o "Panorama" do alto da ficha da empresa abre o material da
reunião com o cliente, com o que o sistema já tem dela. Sem login e sem banco: o mock do conferir.py, com o relógio parado
em 22/12/2026. As empresas e os números são inventados. O jsPDF é um dublê.

    python tests/harness/panorama.py

Confere:
  1. o botão na ficha da pessoa jurídica (na física, não) e a janela com as sete imagens, todas do mesmo tamanho (o caminho
     do ano pode ser mais alto), as legendas, o período do ano, os avisos antes de mandar e a mensagem;
  2. o período: os últimos 3 meses refazem as imagens e a mensagem;
  3. os próximos passos: os sugeridos já escritos, os da pessoa na imagem e o Voltar aos sugeridos;
  4. o que aparece: tirar uma imagem e uma linha da situação; a última imagem não sai;
  5. o PDF com uma página por imagem, o nome dos arquivos, o copiar a imagem e a mensagem com o nome do cliente;
  6. o Esc fecha e o foco volta pro botão;
  7. a leitura que falha: as outras imagens saem, o aviso diz o que faltou e o Tentar ler de novo traz, sem perder o que a
     pessoa escreveu (as notas que o escritório emite também); com tudo falhando, nenhuma imagem e o mesmo caminho;
  8. a empresa sem nada no sistema: o aviso, sem imagem;
  9. no celular (390 px): a janela cabe, com o título e os botões à vista, sem rolar de lado;
 10. o link da vista do reajuste (?panorama=1);
 11. o caminho do ano (24/12/2026): sem conseguir ler as obrigações, as outras seis saem, com o aviso, e o Tentar ler de novo
     o traz; na empresa de saída, ele não aparece;
e nenhum erro de JavaScript. Termina com código 1 se alguma checagem falhar. --fotos grava a janela nos dois temas em
.harness/fotos/.
Pré-requisito: pip install playwright e python -m playwright install chromium
"""
import sys, json, pathlib
sys.dont_write_bytecode = True
try: sys.stdout.reconfigure(encoding='utf-8')
except Exception: pass
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from conferir import montar_site, servir

AGORA = '2026-12-22T10:00:00'
TODAS = 7
FOTOS = '--fotos' in sys.argv
TOUR = "(() => { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).startsWith('mr_tour_') ? 'ok' : g.call(this, k); }; })()"

def soma(c, n):
    a, m = int(c[:4]), int(c[5:7]) - 1 + n
    return f'{a + m // 12}-{m % 12 + 1:02d}'
def meses(de, ate):
    out = []
    while de <= ate: out.append(de); de = soma(de, 1)
    return out

# a empresa inventada: as vendas de 10/2024 a 11/2026 (626 mil de janeiro a novembro de 2026, contra 581 mil em 2025), as compras em 40%, 5 funcionários
VENDA = {c: (50000 if c < '2025-10' else 55000) + (int(c[5:7]) % 5) * 1000 for c in meses('2024-10', '2026-11')}
doze = lambda c: sum(VENDA.get(soma(c, -k), 0) for k in range(1, 13))
LIDOS = meses('2025-10', '2026-11')
MENSAL = [{'cliente_id': 'cpan', 'codigo': 901, 'competencia': c, 'receita_bruta': VENDA[c], 'receita_simples': VENDA[c], 'rbt12': doze(c), 'meses_rbt12': 12,
           'notas_saida': 700, 'notas_entrada': 40, 'lancamentos': 300, 'compras': VENDA[c] * 0.4, 'servicos_tomados': VENDA[c] * 0.02, 'funcionarios_ativos': 5 if c < '2026-06' else 6, 'admissoes': 1 if c == '2026-06' else 0, 'desligamentos': 0,
           'pro_labore': 1, 'salarios': 9000, 'decimo_terceiro': 0, 'pro_labore_valor': 1621, 'fgts': 720, 'inss_empresa': 0, 'inss_rat': 0, 'inss_terceiros': 0} for c in LIDOS]
PGDAS = [{'cliente_id': 'cpan', 'competencia': c, 'transmitida_em': soma(c, 1) + '-15T12:00:00+00:00', 'das_pago': c < '2026-11', 'receita_mes': VENDA[c], 'receita_12_meses': doze(c)} for c in LIDOS]
GUIAS = [{'cliente_id': 'cpan', 'numero_documento': 'D' + c, 'tipo_codigo': 9, 'tipo': 'DAS', 'periodo_apuracao': c + '-01', 'vencimento': soma(c, 1) + '-20', 'arrecadado_em': soma(c, 1) + '-18',
          'receita_codigo': None, 'receita': 'SIMPLES NACIONAL', 'referencia': None, 'valor_total': VENDA[c] * 0.08, 'valor_principal': VENDA[c] * 0.08, 'valor_multa': 0, 'valor_juros': 0,
          'saldo_total': 0, 'partes': []} for c in LIDOS if c < '2026-11']
def cadastro(id, nome, **extra):
    return {'id': id, 'nome_principal': nome, 'nome_fantasia': None, 'documento': '22222222000191', 'status': 'ativo', 'tipo_pessoa': 'PJ', 'regime_tributario': 'Simples Nacional', **extra}
DADOS = {
    'clientes': [cadastro('cpan', 'EMPRESA DO PANORAMA LTDA (teste)', nome_fantasia='Empresa do Panorama'), cadastro('cvaz', 'EMPRESA VAZIA LTDA (teste)', documento='33333333000181'),
                 cadastro('cpf1', 'PESSOA DE TESTE', documento='11111111111', tipo_pessoa='PF', regime_tributario=None)],
    'dominio_mensal': MENSAL, 'receita_pgdas': PGDAS, 'receita_pagamentos': GUIAS,
    'receita_empresas': [{'id': 're1', 'cliente_id': 'cpan', 'autorizacao': 'ativa', 'autorizacao_ate': '2027-10-01', 'autorizacao_via': 'escritorio', 'autorizacao_em': '2026-12-01',
                          'pgdas_em': '2026-12-22T11:00:00Z', 'pendencias': [], 'situacao_fiscal_em': '2026-12-07', 'situacao_fiscal_pdf_em': '2026-12-07', 'situacao_fiscal_pdf_url': None,
                          'pagamentos_desde': '2025-01-01', 'pagamentos_ate': '2026-12-21', 'pagamentos_em': '2026-12-22T11:00:00Z'}],
    'certificados_digitais': [{'id': 'ce1', 'cliente_id': 'cpan', 'titular': 'EMPRESA DO PANORAMA', 'tipo': 'A1', 'validade': '2027-08-30', 'acompanhar': True, 'certificadora': 'TESTE',
                               'avisado_em': None, 'avisado_por': None, 'observacao': None}],
    'alvaras': [{'id': 'al1', 'cliente_id': 'cpan', 'tipo': 'Alvará Sanitário (Vigilância Sanitária)', 'numero': '1', 'vencimento': '2027-01-15', 'status': 'vigente', 'orgao': 'Prefeitura',
                 'responsavel': 'Adaini', 'recorrencia': 'anual', 'cidade': 'Três Coroas', 'link_drive': None}],
    'carteira_info': [{'id': 'ci1', 'cliente_id': 'cpan', 'entrada': '2021-03-10', 'saida': None}],
    'contabil_empresas': [{'cliente_id': 'cpan', 'faz': True, 'inicio': '2025-01', 'fim': None, 'responsavel': 'Adaini'}],
    'contabil_meses': [{'cliente_id': 'cpan', 'competencia': c, 'situacao': 'feita', 'feita_em': '2026-12-01'} for c in meses('2025-01', '2026-10')],
    # as notas que o escritório emite pela empresa (a fila dos faturáveis): 5 no período, e um recálculo, que não é nota
    'faturaveis': [{'id': f'fa{i}', 'cliente_id': 'cpan', 'descricao': d, 'status': 'lancado', 'executado_em': q, 'criado_em': q + 'T14:00:00+00:00'} for i, (q, d) in enumerate(
        [('2026-10-08', '2 EMISSÕES DE NOTAS FISCAIS'), ('2026-11-12', '3 EMISSÕES DE NOTAS FISCAIS'), ('2026-11-20', 'RECÁLCULO DE GUIA')])],
    # o que o escritório faz pela empresa: as obrigações ligadas nela (o caminho do ano)
    'obrigacoes_fiscais': [{'id': 'ob%d' % i, 'nome': n, 'periodicidade': 'mensal' if len(m) == 12 else 'anual', 'meses_vencimento': m, 'dia_prazo': 20, 'ativo': True} for i, (n, m) in enumerate(
        [('PGDAS', list(range(1, 13))), ('GUIA DE IMPOSTOS - WHATS', list(range(1, 13))), ('DEFIS - DECLARAÇÃO DE INFORMAÇÕES SOCIOECONÔMICAS E FISCAIS', [3]), ('RECADASTRAMENTO SEFAZ RS - SIMPLES/MEI', [9])])],
    'cliente_obrigacoes': [{'id': 'co%d' % i, 'cliente_id': 'cpan', 'obrigacao_id': 'ob%d' % i, 'responsavel': 'Thalia', 'ativo': True} for i in range(4)],
    'socios': [], 'tarefas': []
}
SEMEAR = """
(() => {
  const X = %s;
  let db;
  Object.defineProperty(window, '__mockDb', { configurable: true, get() { return db; }, set(v) { db = v;
    for (const [t, linhas] of Object.entries(X)) v[t] = (t === 'clientes' || t === 'tarefas' ? (v[t] || []) : []).concat(linhas.map(l => JSON.parse(JSON.stringify(l))));
  } });
})();
""" % json.dumps(DADOS, ensure_ascii=False)
# o jsPDF de mentira: guarda as páginas, as imagens e o título
JSPDF = """
window.jspdf = { jsPDF: class {
  constructor(o) { window.__pdf = { paginas: [{ fmt: o.format, ori: o.orientation }], imagens: [], props: null }; }
  addPage(fmt, ori) { window.__pdf.paginas.push({ fmt, ori }); }
  addImage(cv, tipo, x, y, w, h) { window.__pdf.imagens.push({ largura: cv.width, altura: cv.height, x, y, w, h }); }
  setProperties(p) { window.__pdf.props = p; }
  output(t) { return new Blob(['%PDF-1.3 teste'], { type: 'application/pdf' }); }
} };
"""
CLARO = "try { localStorage.setItem('mr_tema', 'claro'); } catch (e) {}"
# a área de transferência de mentira: guarda o que foi copiado
COPIA = """
window.__copiado = [];
window.ClipboardItem = class { constructor(o) { this.o = o; } };
Object.defineProperty(navigator, 'clipboard', { configurable: true, value: {
  write: async l => { window.__copiado.push(Object.keys(l[0].o)[0]); }, writeText: async t => { window.__copiado.push(t); } } });
"""

falhas = 0
def ok(cond, msg):
    global falhas
    print(('  ✓ ' if cond else '  ✗ ') + msg)
    if not cond: falhas += 1
def espera(p, js, ms=8000, arg=None):
    try:
        p.wait_for_function(js, arg=arg, timeout=ms); return True
    except Exception:
        return False
ABERTA = "() => { const o = document.getElementById('ovPanorama'); return !!o && getComputedStyle(o).display === 'flex'; }"
FECHADA = "() => { const o = document.getElementById('ovPanorama'); return !o || getComputedStyle(o).display === 'none'; }"
# n imagens prontas e, com o texto, o status com ele (o período que mudou, por exemplo)
PRONTAS = """([n, t]) => { const i = [...document.querySelectorAll('#panImagens img')], s = document.getElementById('panStatus').textContent;
  return i.length === n && i.every(x => x.complete && x.naturalWidth > 0) && /^Pronto/.test(s) && (!t || s.includes(t)); }"""
LEGENDAS = "() => [...document.querySelectorAll('#panImagens figcaption > span')].map(s => s.textContent)"

def main():
    from playwright.sync_api import sync_playwright
    montar_site()
    srv, porta = servir(); base = f'http://127.0.0.1:{porta}/'
    erros = []
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        def pagina(*scripts, largura=1366, altura=900):
            cx = b.new_context(viewport={'width': largura, 'height': altura}, accept_downloads=True)
            cx.route('**/cdnjs.cloudflare.com/**', lambda r: r.fulfill(status=200, content_type='application/javascript', body=''))
            p = cx.new_page()
            p.clock.set_fixed_time(AGORA)
            for s in (TOUR, SEMEAR, JSPDF, COPIA, *scripts): p.add_init_script(s)
            p.on('pageerror', lambda e: erros.append(str(e)))
            return p
        def ficha(p, cli):
            p.goto(base + 'clientes/editar.html?id=' + cli)
            p.wait_for_selector('#formArea:not([hidden])', timeout=10000)
        def abrir(p, cli='cpan'):
            ficha(p, cli); p.click('#btnPanorama')
            return espera(p, ABERTA)

        print('1. O botão e as imagens')
        p = pagina()
        ficha(p, 'cpf1')
        ok(not p.is_visible('#btnPanorama'), 'na pessoa física, sem o botão')
        ok(abrir(p), 'o "Panorama" do alto da ficha abre a janela')
        ok(espera(p, PRONTAS, 20000, [TODAS, None]), 'as sete imagens ficam prontas')
        tam = p.evaluate("() => [...document.querySelectorAll('#panImagens img')].map(i => [i.naturalWidth, i.naturalHeight])")
        ok(len(tam) == TODAS and all(w == 1080 for w, h in tam) and len({h for w, h in tam[:6]}) == 1 and 1350 <= tam[0][1] <= tam[6][1] <= 1600, 'todas com 1080 px de largura e a mesma altura, de 1350 a 1600; o caminho do ano pode ser mais alto → ' + str(tam))
        leg = p.evaluate(LEGENDAS)
        ok(leg == ['1 · As vendas', '2 · De cada R$ 100 vendidos', '3 · Os impostos pagos', '4 · A equipe', '5 · O trabalho do escritório', '6 · A situação e os próximos passos', '7 · O caminho de 2027'], 'as legendas, na ordem → ' + str(leg))
        per = p.evaluate("() => { const s = document.getElementById('panPeriodo'); return [s.selectedOptions[0].textContent, s.options.length]; }")
        ok(per[0] == '2026, janeiro a novembro' and per[1] >= 4, 'o período aberto é o do ano, com os outros na lista → ' + str(per))
        ok(p.input_value('#panEmpresa') == 'Empresa do Panorama', 'a empresa pelo nome fantasia do cadastro')
        ok(not p.is_visible('#panAvisos'), 'tudo lido e certo: nenhum aviso antes de mandar → ' + p.inner_text('#panAvisos'))
        msg = p.input_value('#panMsg')
        ok('Separei o panorama da Empresa do Panorama de janeiro a novembro de 2026: R$ 626 mil em vendas, 7,7% acima do mesmo período de 2025.' in msg and 'Nas 7 imagens:' in msg and 'o que o escritório vai fazer em 2027.' in msg, 'a mensagem com as vendas e a comparação → ' + msg.split('\n')[2])
        ok(p.get_attribute('#panImg1', 'alt') == 'Imagem 1 de 7: As vendas', 'cada imagem com o nome dela pro leitor de tela')
        if FOTOS:
            p.wait_for_timeout(300); p.screenshot(path='.harness/fotos/panorama-escuro.png')
            import base64
            b64 = p.evaluate("async () => { const r = await fetch(document.getElementById('panImg5').src), v = new Uint8Array(await r.arrayBuffer()); let s = ''; for (const x of v) s += String.fromCharCode(x); return btoa(s); }")
            pathlib.Path('.harness/fotos/panorama-trabalho.png').write_bytes(base64.b64decode(b64))
            b64 = p.evaluate("async () => { const r = await fetch(document.getElementById('panImg7').src), v = new Uint8Array(await r.arrayBuffer()); let s = ''; for (const x of v) s += String.fromCharCode(x); return btoa(s); }")
            pathlib.Path('.harness/fotos/panorama-caminho.png').write_bytes(base64.b64decode(b64))

        print('2. O período')
        antes = p.get_attribute('#panImg1', 'src')
        p.select_option('#panPeriodo', 'm3')
        ok(espera(p, PRONTAS, 20000, [TODAS, 'de setembro a novembro de 2026']), 'os últimos 3 meses refazem as imagens → ' + p.inner_text('#panStatus'))
        ok(p.get_attribute('#panImg1', 'src') != antes and 'de setembro a novembro de 2026' in p.input_value('#panMsg'), 'a imagem e a mensagem são as do período novo')
        p.select_option('#panPeriodo', 'ano')
        espera(p, PRONTAS, 20000, [TODAS, 'de janeiro a novembro de 2026'])

        print('3. Os próximos passos')
        ok(p.input_value('#panPassos') == 'Até 15/01/2027: Renovar o alvará sanitário' and not p.is_visible('#panSugerido'), 'os sugeridos já vêm escritos → ' + p.input_value('#panPassos'))
        antes = p.get_attribute('#panImg6', 'src')
        p.fill('#panPassos', 'Até 20/01: definir o pró-labore de 2027\nConversar sobre as férias da equipe')
        ok(espera(p, "a => document.getElementById('panImg6') && document.getElementById('panImg6').src !== a && /^Pronto/.test(document.getElementById('panStatus').textContent)", 20000, antes), 'os escritos ali refazem a imagem')
        ok(p.is_visible('#panSugerido') and p.input_value('#panPassos').startswith('Até 20/01'), 'e o texto da pessoa fica')
        p.click('#panSugerido')
        ok(espera(p, "() => document.getElementById('panPassos').value === 'Até 15/01/2027: Renovar o alvará sanitário'") and not p.is_visible('#panSugerido'), 'o Voltar aos sugeridos traz os de antes')
        espera(p, PRONTAS, 20000, [TODAS, None])

        print('4. O que aparece')
        ok(p.is_visible('#panOpcoes') and not p.is_visible('#panImagensLista'), 'a escolha vem recolhida')
        p.click('#panOpcoes > summary')
        ok(p.is_visible('#panImagensLista') and p.locator('#panImagensLista input').count() == TODAS, 'aberta, uma caixa por imagem')
        linhas = p.evaluate("() => [...document.querySelectorAll('#panLinhasLista label')].map(l => l.textContent)")
        ok('Alvará sanitário: vence em 15/01/2027' in linhas and 'Certificado digital válido até 30/08/2027' in linhas and any(l.startswith('Nenhuma pendência na Receita Federal') for l in linhas), 'e uma por linha da situação → ' + str(linhas))
        p.uncheck('[data-pan-imagem="equipe"]')
        ok(espera(p, PRONTAS, 20000, [6, None]) and p.evaluate(LEGENDAS)[-2:] == ['5 · A situação e os próximos passos', '6 · O caminho de 2027'], 'sem a da equipe, seis imagens')
        p.uncheck('[data-pan-linha="certificado"]')
        ok(espera(p, "() => document.getElementById('panOpcoesN').textContent.includes('2 de fora')", 8000), 'a linha da situação também sai, e o título diz quantas ficaram de fora')
        for i in ('vendas', 'cem', 'impostos', 'trabalho', 'ano'): p.uncheck(f'[data-pan-imagem="{i}"]')
        p.click('[data-pan-imagem="situacao"]')
        ok(p.is_checked('[data-pan-imagem="situacao"]') and 'ao menos uma imagem' in p.inner_text('#panStatus'), 'a última não sai')
        ok(espera(p, PRONTAS, 20000, [1, None]), 'com uma só, uma imagem')
        ok('Na imagem: a situação e os próximos passos.' in p.input_value('#panMsg'), 'e a mensagem no singular')
        for i in ('vendas', 'cem', 'impostos', 'equipe', 'trabalho', 'ano'): p.check(f'[data-pan-imagem="{i}"]')
        ok(espera(p, PRONTAS, 20000, [TODAS, None]), 'marcadas de novo, voltam')

        print('5. O PDF, as cópias e a mensagem')
        with p.expect_download() as d: p.click('#panPdf')
        ok(d.value.suggested_filename == 'Panorama da empresa - Empresa do Panorama.pdf', 'o nome do PDF → ' + d.value.suggested_filename)
        pdf = p.evaluate('() => window.__pdf')
        ok(len(pdf['paginas']) == TODAS and len(pdf['imagens']) == TODAS and all(i['x'] == 0 and i['y'] == 0 and i['largura'] == 1080 for i in pdf['imagens']), 'uma página por imagem')
        ok('Empresa do Panorama' in (pdf['props'] or {}).get('title', ''), 'o título do PDF com a empresa')
        with p.expect_download() as d: p.click('[data-pan-baixar="1"]')
        ok(d.value.suggested_filename == 'Panorama da empresa - Empresa do Panorama (2 de 7).png', 'o nome da imagem → ' + d.value.suggested_filename)
        p.click('[data-pan-copiar="0"]'); p.wait_for_timeout(200)
        p.fill('#panCliente', 'Maria Souza')
        ok(p.input_value('#panMsg').startswith('Oi, Maria!'), 'a mensagem com o primeiro nome de quem recebe')
        p.click('#panCopiarMsg'); p.wait_for_timeout(200)
        cop = p.evaluate('() => window.__copiado')
        ok(cop[0] == 'image/png' and cop[1].startswith('Oi, Maria!'), 'a imagem e a mensagem copiadas')
        antes = p.get_attribute('#panImg1', 'src')
        p.fill('#panEmpresa', 'Empresa com outro nome')
        ok(espera(p, "a => document.getElementById('panImg1').src !== a && /^Pronto/.test(document.getElementById('panStatus').textContent)", 20000, antes) and 'da Empresa com outro nome' in p.input_value('#panMsg'), 'o nome da empresa refaz as imagens e a mensagem')

        print('6. Fechar')
        p.keyboard.press('Escape')
        ok(espera(p, FECHADA), 'o Esc fecha')
        ok(p.evaluate("() => document.activeElement && document.activeElement.id") == 'btnPanorama', 'o foco volta pro botão')
        p.click('#btnPanorama'); espera(p, ABERTA); espera(p, PRONTAS, 20000, [TODAS, None])   # a de antes fica desenhada até a janela abrir de novo
        ok(p.input_value('#panEmpresa') == 'Empresa do Panorama' and p.input_value('#panCliente') == '' and not p.evaluate("() => document.getElementById('panOpcoes').open"), 'aberta de novo, do começo')
        p.close()

        print('7. A leitura que falha')
        p = pagina("window.__mockErroTabela = { receita_pagamentos: 'falhou (teste)' };")
        abrir(p)
        ok(espera(p, PRONTAS, 20000, [TODAS, None]), 'as imagens saem (a dos impostos, só com o limite do Simples)')
        av = p.inner_text('#panAvisos')
        ok('Não consegui ler as guias pagas agora: o que depende disso ficou de fora.' in av and p.is_visible('#panTentar'), 'o aviso diz o que faltou → ' + av.replace('\n', ' '))
        p.fill('#panPassos', 'Rever o preço de venda'); p.wait_for_timeout(500)
        p.evaluate("() => { delete window.__mockErroTabela; }")
        p.click('#panTentar')
        ok(espera(p, "() => !document.getElementById('panTentar') && document.getElementById('panAvisos').hidden", 15000) and espera(p, PRONTAS, 20000, [TODAS, None]), 'o Tentar ler de novo traz o que faltava')
        ok(p.input_value('#panPassos') == 'Rever o preço de venda', 'sem perder o que a pessoa escreveu')
        p.close()
        p = pagina("window.__mockErroTabela = { faturaveis: 'falhou (teste)' };")
        abrir(p)
        antes = espera(p, PRONTAS, 20000, [TODAS, None]) and p.get_attribute('#panImg5', 'src')
        ok(antes and 'Não consegui ler as notas que o escritório emitiu agora' in p.inner_text('#panAvisos'), 'sem a fila dos faturáveis, as sete imagens saem, com o aviso')
        p.evaluate("() => { delete window.__mockErroTabela; }")
        p.click('#panTentar')
        ok(espera(p, "a => document.getElementById('panAvisos').hidden && document.getElementById('panImg5') && document.getElementById('panImg5').src !== a", 20000, antes), 'e o Tentar ler de novo refaz a imagem do trabalho')
        p.close()
        p = pagina("window.__mockErroTabela = { cliente_obrigacoes: 'x', obrigacoes_fiscais: 'x', dominio_mensal: 'x', receita_pgdas: 'x', receita_pagamentos: 'x', receita_empresas: 'x', certificados_digitais: 'x', alvaras: 'x', carteira_info: 'x', contabil_empresas: 'x', contabil_meses: 'x', faturaveis: 'x' };")
        abrir(p)
        ok(espera(p, "() => document.getElementById('panStatus').textContent === 'Não consegui ler os dados da empresa agora.'") and p.locator('#panImagens img').count() == 0, 'com tudo falhando, nenhuma imagem, e o aviso')
        p.evaluate("() => { delete window.__mockErroTabela; }")
        p.click('#panTentar')
        ok(espera(p, PRONTAS, 20000, [TODAS, None]) and not p.is_visible('#panAvisos'), 'e o Tentar ler de novo monta tudo')
        p.close()

        print('8. A empresa sem nada no sistema')
        p = pagina()
        abrir(p, 'cvaz')
        ok(espera(p, "() => document.getElementById('panStatus').textContent.startsWith('O sistema ainda não tem')") and p.locator('#panImagens img').count() == 0 and not p.is_visible('#panOpcoes'), 'diz que não há o que mostrar → ' + p.inner_text('#panStatus'))
        p.click('#panPdf')
        ok(p.evaluate('() => window.__pdf === undefined'), 'e o Baixar em PDF não faz nada')
        p.close()

        print('9. No celular')
        p = pagina(CLARO, largura=390, altura=700)
        abrir(p); espera(p, PRONTAS, 20000, [TODAS, None])
        m = p.evaluate("""() => { const cx = document.querySelector('#ovPanorama > div'), r = cx.getBoundingClientRect(), t = document.getElementById('panTitulo').getBoundingClientRect(), b = document.getElementById('panCopiarMsg').getBoundingClientRect();
          return { lado: cx.scrollWidth - cx.clientWidth, dentro: r.left >= 0 && r.right <= innerWidth, titulo: t.top >= 0 && t.bottom <= innerHeight, botao: b.top >= 0 && b.bottom <= innerHeight, pagina: document.documentElement.scrollWidth - document.documentElement.clientWidth }; }""")
        ok(m['lado'] <= 0 and m['dentro'] and m['pagina'] <= 0, 'sem rolar de lado → ' + str(m))
        ok(m['titulo'] and m['botao'], 'o título e os botões à vista')
        if FOTOS: p.screenshot(path='.harness/fotos/panorama-celular.png')
        p.close()
        print('10. O link da vista do reajuste')
        p = pagina()
        p.goto(base + 'clientes/editar.html?id=cpan&panorama=1')
        ok(espera(p, ABERTA, 10000), 'o ?panorama=1 abre a ficha com o panorama por cima')
        ok(p.evaluate('() => location.search') == '?id=cpan', 'e sai do endereço: recarregar não abre de novo → ' + p.evaluate('() => location.search'))
        p.close()
        p = pagina()
        p.goto(base + 'clientes/editar.html?id=cpf1&panorama=1')
        p.wait_for_selector('#formArea:not([hidden])', timeout=10000); p.wait_for_timeout(300)
        ok(not p.evaluate(ABERTA), 'na pessoa física, só a ficha')
        p.close()

        print('11. O caminho do ano')
        p = pagina("window.__mockErroTabela = { obrigacoes_fiscais: 'falhou (teste)' };")
        abrir(p)
        ok(espera(p, PRONTAS, 20000, [6, None]) and p.evaluate(LEGENDAS)[-1] == '6 · A situação e os próximos passos', 'sem as obrigações, as outras seis saem')
        ok('Não consegui ler as obrigações da empresa agora' in p.inner_text('#panAvisos'), 'com o aviso → ' + p.inner_text('#panAvisos').replace('\n', ' '))
        p.evaluate("() => { delete window.__mockErroTabela; }")
        p.click('#panTentar')
        ok(espera(p, PRONTAS, 20000, [TODAS, None]) and not p.is_visible('#panAvisos'), 'e o Tentar ler de novo traz o caminho')
        p.close()
        p = pagina()
        ficha(p, 'cpan')
        p.evaluate("() => { window.__mockDb.carteira_info.find(c => c.cliente_id === 'cpan').saida = '2027-01-31'; }")
        p.click('#btnPanorama'); espera(p, ABERTA)
        ok(espera(p, PRONTAS, 20000, [6, None]) and not any('caminho' in l for l in p.evaluate(LEGENDAS)), 'na empresa de saída, ele não aparece')
        p.close()

        if FOTOS:
            p = pagina(CLARO); abrir(p); espera(p, PRONTAS, 20000, [TODAS, None]); p.wait_for_timeout(300); p.screenshot(path='.harness/fotos/panorama-claro.png'); p.close()

        b.close()
    srv.shutdown()
    ok(not erros, 'nenhum erro de JavaScript' + (': ' + ' | '.join(erros[:3]) if erros else ''))
    print('\n' + ('TUDO OK' if not falhas else f'{falhas} FALHA(S)'))
    sys.exit(1 if falhas else 0)

if __name__ == '__main__':
    main()
