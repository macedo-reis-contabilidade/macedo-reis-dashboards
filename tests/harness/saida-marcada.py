"""
A saída marcada pra frente (30/11/2026, pedido do Samuel: "registrei saídas em dezembro da nossa carteira, mas preciso que
eles continuem aparecendo enquanto não chegar a data de registro de saída, não faz sentido sumirem da carteira antes
disso") — sem login e sem banco (dados inventados), com o relógio parado.

    python tests/harness/saida-marcada.py

Confere:
  1. Carteira (comercial-carteira.html), em 30/11/2026: quem tem a saída marcada pra dezembro segue na lista, com a marca
     "sai em dd/mm/aaaa", e conta nos ativos; quem saiu hoje, ou antes, só aparece com o "incluir saídas"; a Análise, o PDF
     e o Excel contam os de saída marcada como ativos de novembro, e dezembro mostra quem sai;
  2. registrar uma saída à frente não pergunta se inativa o cadastro (avisa que o cliente segue na carteira até o dia; no
     cadastro já inativo, manda reativar se ele ainda é atendido); a data de hoje, ou uma que já passou, pergunta como
     sempre e tira da lista; "Limpar saída" volta o "Registrar";
  3. Comercial (comercial.html): o card da Carteira conta os de saída marcada pra frente;
  4. Boletos (financeiro-boletos.html), em 02/12/2026: gerar novembro traz quem saiu no fim de novembro e quem sai em
     dezembro (com a marca na linha, e o aviso de quem está no último boleto) e pula só quem saiu até o dia 1º do mês; gerar dezembro traz quem sai em
     dezembro e pula quem saiu em novembro; sem conseguir ler as saídas, a geração para, sem gravar nada;
  5. Controle das contabilidades (contabil-controle.html): o aviso de quem tem a saída marcada pra frente diz "Sai da
     carteira em…" (com o botão de encerrar o controle no mês da saída); o de quem já saiu segue "Saiu da carteira em…".
Nos temas escuro e claro. Fotos em .harness/fotos/saida-marcada-*.png. Termina com código 1 se alguma checagem falhar.
Pré-requisito: pip install playwright e python -m playwright install chromium
"""
import sys, re, json, pathlib
sys.dont_write_bytecode = True
try: sys.stdout.reconfigure(encoding='utf-8')   # o ✓/✗ não passa no console padrão do Windows
except Exception: pass
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from conferir import montar_site, servir, FOTOS

falhas = 0
def ok(cond, msg):
    global falhas
    print(('  ✓ ' if cond else '  ✗ ') + msg)
    if not cond: falhas += 1

INIT_TEMA = "localStorage.setItem('mr_tema', '%s'); (() => { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).startsWith('mr_tour_') ? 'ok' : g.call(this, k); }; })()"

# ---------- a Carteira ----------
# além dos 13 ativos e do que saiu em março do banco falso: uma com a saída marcada pra dezembro, uma que sai hoje e uma
# com a saída marcada e o cadastro já inativo (o que a pergunta "Inativar também no cadastro?" fazia antes)
HOJE_CARTEIRA = '2026-11-30T14:00:00'      # segunda-feira
NOVAS = [
    ['kf', 'FUTURA DE TESTE LTDA', '10000000000115', 'Simples Nacional', 'Três Coroas', '2024-01-10', 'COMÉRCIO', '2026-12-31', 'OUTRO ESCRITÓRIO', 'ativo'],
    ['kh', 'HOJE DE TESTE LTDA', '10000000000116', 'Simples Nacional', 'Igrejinha', '2023-05-05', 'SERVIÇO', '2026-11-30', 'INADIMPLÊNCIA', 'ativo'],
    ['ki', 'INATIVA DE TESTE LTDA', '10000000000117', 'Lucro Presumido', 'Gramado', '2022-08-08', 'SERVIÇO', '2026-12-20', 'FECHOU', 'inativo'],
]
SEMEAR_CARTEIRA = """(() => {
  const NOVAS = %s;
  let db;
  Object.defineProperty(window, '__mockDb', { configurable: true, get() { return db; }, set(v) {
    db = v;
    v.carteira_info.push(...NOVAS.map(([id, nome, doc, regime, cidade, entrada, segmento, saida, motivo, status]) => ({
      cliente_id: id, entrada, saida, motivo_saida: motivo, segmento, sistemas: null, contato: null, ramo: null, inadimplente_desde: null,
      clientes: { id, nome_principal: nome, nome_fantasia: null, regime_tributario: regime, cidade, uf: 'RS', status, documento: doc, drive_folder_url: null } })));
  } });
})();""" % json.dumps(NOVAS, ensure_ascii=False)

# dublês do jsPDF e do SheetJS: anotam o que a tela manda escrever (o CDN fica fora do teste)
DUBLES = r"""
window.__pdfTextos = []; window.__pdfSalvo = null; window.__xls = { abas: [], salvo: null };
(() => {
  class Doc {
    constructor(){ this._fs = 10; }
    text(t){ window.__pdfTextos.push(String(t)); return this; }
    getTextWidth(t){ return String(t).length * this._fs * 0.5; }
    setFontSize(n){ this._fs = n; return this; }
    save(nome){ window.__pdfSalvo = nome; return this; }
  }
  for (const m of ['setFont', 'setTextColor', 'setDrawColor', 'setLineWidth', 'line', 'roundedRect', 'addPage'])
    Doc.prototype[m] = function () { return this; };
  Object.defineProperty(window, 'jspdf', { value: { jsPDF: Doc }, writable: false });
  const XLSX = {
    utils: {
      book_new: () => ({ abas: [] }),
      json_to_sheet: (linhas) => ({ __linhas: linhas }),
      aoa_to_sheet: (aoa) => ({ __aoa: aoa }),
      book_append_sheet: (wb, ws, nome) => { window.__xls.abas.push({ nome, ...ws }); },
    },
    writeFile: (wb, nome) => { window.__xls.salvo = nome; },
  };
  Object.defineProperty(window, 'XLSX', { value: XLSX, writable: false });
})();
"""

def nomes_da_lista(p):
    return p.eval_on_selector_all('#ctBody td.ct-emp > a[href^="clientes/editar.html"]', 'els => els.map(a => a.textContent.trim())')

def linha_da_carteira(p, nome):
    return p.locator('#ctBody tr', has=p.locator('td.ct-emp > a', has_text=nome))

AVISO = "[...document.body.children].filter(e => e.tagName === 'DIV' && e.getAttribute('role') === 'status' && e.style.position === 'fixed')"
def avisos(p):
    # o aviso de baixo (toastDrive): um <div> solto no body, com a posição no próprio estilo
    return p.evaluate("() => " + AVISO + ".map(e => e.textContent)")

def aviso_livre(p):
    # o aviso mais novo cabe na tela e não fica por baixo do balão do assistente nem do "?" do tour
    return p.evaluate("""() => { const t = """ + AVISO + """.pop(); if (!t) return null;
      const a = t.getBoundingClientRect();
      const bate = s => { const e = document.querySelector(s); if (!e) return false; const b = e.getBoundingClientRect(); if (!b.width) return false;
        return !(b.right <= a.left || b.left >= a.right || b.bottom <= a.top || b.top >= a.bottom); };
      return { balao: bate('.as-lancador'), ajuda: bate('.mrt-help'), dentro: a.left >= 0 && a.right <= innerWidth && a.top >= 0 && a.bottom <= innerHeight, largura: Math.round(a.width) }; }""")

def saida_no_banco(p, cid):
    return p.evaluate("c => (window.__mockDb.carteira_info.find(r => r.cliente_id === c) || {}).saida", cid)

def registrar(p, nome, data=None, motivo=None):
    linha_da_carteira(p, nome).locator('[data-sai]').click()
    p.wait_for_selector('#saiOverlay.is-open')
    antes = { 'data': p.input_value('#saiData'), 'dica': p.inner_text('#saiDica') if p.locator('#saiDica').is_visible() else '' }
    if data is not None: p.fill('#saiData', data)
    if motivo: p.select_option('#saiMotivo', motivo)
    p.click('#saiSalvar')
    p.wait_for_function("() => !document.getElementById('saiOverlay').classList.contains('is-open')")
    p.wait_for_timeout(250)
    return antes

def carteira(b, base, tema, erros):
    print(f'\n[{tema}] 1. a Carteira em 30/11/2026')
    cx = b.new_context(viewport={'width': 1500, 'height': 1000}, timezone_id='America/Sao_Paulo')
    p = cx.new_page()
    p.clock.set_fixed_time(HOJE_CARTEIRA)
    p.on('pageerror', lambda e: erros.append(f'{tema} (carteira): {e}'))
    perguntas, responder = [], {'aceitar': True}
    def ao_perguntar(d):
        perguntas.append(d.message)
        d.accept() if responder['aceitar'] else d.dismiss()
    p.on('dialog', ao_perguntar)
    p.route(re.compile(r'https://cdnjs\.cloudflare\.com/.*'), lambda r: r.fulfill(status=200, content_type='text/javascript', body='/* fora do teste */'))
    p.add_init_script(INIT_TEMA % tema)
    p.add_init_script(DUBLES)
    p.add_init_script(SEMEAR_CARTEIRA)
    p.goto(base + 'comercial-carteira.html'); p.wait_for_timeout(1500)

    nomes = nomes_da_lista(p)
    ok(len(nomes) == 15, f'1. a lista mostra os 13 de sempre e as 2 com a saída marcada pra dezembro (mostrou {len(nomes)})')
    ok('FUTURA DE TESTE LTDA' in nomes and 'INATIVA DE TESTE LTDA' in nomes, '1. quem sai em dezembro segue na lista')
    ok('HOJE DE TESTE LTDA' not in nomes and 'MI SAIU DE TESTE LTDA' not in nomes, '1. quem sai hoje e quem saiu em março não aparecem')
    cont = p.inner_text('#ctCont')
    ok(cont == '15 de 15 ativos · 2 com saída marcada', f'1. o contador: "{cont}"')
    futura = linha_da_carteira(p, 'FUTURA DE TESTE LTDA')
    chip = futura.locator('[data-marcada]')
    ok(chip.count() == 1 and chip.inner_text().strip() == 'sai em 31/12/2026', '1. a marca "sai em 31/12/2026" na coluna da saída')
    ok('c-ama' in (chip.get_attribute('class') or '') and 'OUTRO ESCRITÓRIO' in (chip.get_attribute('title') or '') and 'segue na carteira' in (chip.get_attribute('title') or ''),
       '1. a marca é amarela e diz o motivo e que ela segue na carteira: ' + str(chip.get_attribute('title')))
    ok('opacity' not in (futura.get_attribute('style') or ''), '1. a linha de quem ainda está na carteira não fica apagada')
    inativa = linha_da_carteira(p, 'INATIVA DE TESTE LTDA')
    ok('inativo no cadastro' in inativa.inner_text() and 'sai em 20/12/2026' in inativa.inner_text(), '1. a de cadastro inativo aparece com as duas marcas')
    ok(not p.locator('#ctAlerta.is-on').count(), '1. o aviso de "inativo no cadastro sem saída" não acende pra quem tem a saída marcada')
    p.screenshot(path=str(FOTOS / f'saida-marcada-carteira-{tema}.png'))

    p.check('#fSaidas'); p.wait_for_timeout(200)
    nomes = nomes_da_lista(p)
    ok(len(nomes) == 17 and 'HOJE DE TESTE LTDA' in nomes and 'MI SAIU DE TESTE LTDA' in nomes, f'1. com "incluir saídas", entram quem saiu hoje e quem saiu em março ({len(nomes)})')
    hoje = linha_da_carteira(p, 'HOJE DE TESTE LTDA')
    ok(hoje.locator('[data-sai]').inner_text().strip() == '✕ 30/11/2026' and not hoje.locator('[data-marcada]').count() and 'opacity' in (hoje.get_attribute('style') or ''),
       '1. quem sai hoje já está fora: "✕ 30/11/2026", linha apagada')
    ok(p.inner_text('#ctCont') == '17 de 15 ativos · 2 com saída marcada (+saídas)', '1. o contador com as saídas: "' + p.inner_text('#ctCont') + '"')
    p.uncheck('#fSaidas'); p.wait_for_timeout(200)

    # a Análise: o retrato de hoje e o mês
    p.click('#ctSeg button[data-v="ana"]'); p.wait_for_timeout(400)
    ok(p.input_value('#anaMes') == '2026-11', '1. a Análise abre em 11/2026')
    ok(p.inner_text('#cAtivos') == '15' and p.inner_text('#cSaidas') == '1', f'1. novembro: 15 ativos ao fim do mês e 1 saída ({p.inner_text("#cAtivos")}, {p.inner_text("#cSaidas")})')
    soma = lambda sel: sum(int(x) for x in p.eval_on_selector_all(sel + ' .barra .bn', 'els => els.map(e => e.textContent.trim())'))
    ok(soma('#dRegime') == 15 and soma('#dMun') == 15 and soma('#dSeg') == 15, f'1. as distribuições somam os 15 ativos de hoje ({soma("#dRegime")}, {soma("#dMun")}, {soma("#dSeg")})')
    p.fill('#anaMes', '2026-12'); p.dispatch_event('#anaMes', 'change'); p.wait_for_timeout(300)
    mov = re.sub(r'\s+', ' ', p.text_content('#anaMov') or '')   # o texto do banco, não o do CSS (o título sai em maiúsculas)
    ok(p.inner_text('#cAtivos') == '13' and p.inner_text('#cSaidas') == '2', f'1. dezembro: 13 ativos ao fim do mês e 2 saídas ({p.inner_text("#cAtivos")}, {p.inner_text("#cSaidas")})')
    ok('Saídas em 12/2026 (2)' in mov and 'FUTURA DE TESTE LTDA' in mov and 'INATIVA DE TESTE LTDA' in mov
       and 'sai em 31/12/2026 · OUTRO ESCRITÓRIO' in mov and 'sai em 20/12/2026 · FECHOU' in mov, '1. dezembro lista quem sai, com o nome e o "sai em": ainda não saíram')
    ok(p.inner_html('#anaFuturas').strip() == '', '1. e elas não aparecem de novo no bloco das saídas já marcadas (cada saída uma vez só)')
    p.fill('#anaMes', '2026-11'); p.dispatch_event('#anaMes', 'change'); p.wait_for_timeout(300)

    p.click('#btnPdfCart'); p.wait_for_timeout(400)
    textos = p.evaluate('window.__pdfTextos')
    ok('15 clientes ativos ao fim do mês' in textos and 'FUTURA DE TESTE LTDA' in textos and 'HOJE DE TESTE LTDA' not in textos, '1. o PDF de novembro leva os 15, com a de saída marcada e sem a que saiu hoje')
    p.click('#btnXlsCart'); p.wait_for_timeout(400)
    xls = p.evaluate('window.__xls')
    empresas = [l.get('Empresa') for l in ((xls.get('abas') or [{}])[0].get('__linhas') or [])]
    ok(len(empresas) == 15 and 'FUTURA DE TESTE LTDA' in empresas and 'INATIVA DE TESTE LTDA' in empresas and 'HOJE DE TESTE LTDA' not in empresas,
       f'1. a relação do Excel de novembro tem os 15 ({len(empresas)})')
    resumo = (xls.get('abas') or [{}, {}])[1].get('__aoa') or []
    i = next((n for n, l in enumerate(resumo) if l and l[0] == 'Por regime (carteira atual)'), -1)
    por_regime = 0
    for l in resumo[i + 1:] if i >= 0 else []:
        if not l: break
        por_regime += l[1]
    ok(por_regime == 15, f'1. o "Por regime (carteira atual)" do Excel soma 15 ({por_regime})')
    p.click('#ctSeg button[data-v="cart"]'); p.wait_for_timeout(300)

    print(f'[{tema}] 2. registrar a saída')
    antes = registrar(p, 'ALFA COMÉRCIO DE TESTE LTDA', '2026-12-15', 'OUTRO ESCRITÓRIO')
    ok(antes['data'] == '2026-11-30', '2. a janela abre com o dia de hoje')
    ok(antes['dica'] == 'Pode ser um dia à frente: até lá, o cliente segue na carteira.', '2. a janela diz que a data pode ser à frente: ' + antes['dica'])
    ok(not perguntas, '2. a saída à frente não pergunta se inativa o cadastro' + (f': {perguntas}' if perguntas else ''))
    alfa = linha_da_carteira(p, 'ALFA COMÉRCIO DE TESTE LTDA')
    ok(alfa.count() == 1 and alfa.locator('[data-marcada]').inner_text().strip() == 'sai em 15/12/2026', '2. a empresa segue na lista, com "sai em 15/12/2026"')
    ok(saida_no_banco(p, 'k1') == '2026-12-15', '2. a data foi gravada: ' + str(saida_no_banco(p, 'k1')))
    ok('inativo no cadastro' not in alfa.inner_text(), '2. o cadastro segue ativo')
    av = avisos(p)
    ok(any('Saída marcada pra 15/12/2026: até lá, ALFA COMÉRCIO DE TESTE LTDA segue na carteira.' == a for a in av), '2. o aviso: ' + ' | '.join(av))
    ok(p.inner_text('#ctCont') == '15 de 15 ativos · 3 com saída marcada', '2. o contador: "' + p.inner_text('#ctCont') + '"')
    livre = aviso_livre(p)
    ok(bool(livre) and livre['dentro'] and not livre['balao'] and not livre['ajuda'], '2. o aviso cabe na tela, fora do balão do assistente e do "?": ' + json.dumps(livre))
    p.screenshot(path=str(FOTOS / f'saida-marcada-registrada-{tema}.png'))

    # a de cadastro já inativo: mudar a data marcada avisa pra reativar, se ela ainda é atendida
    linha_da_carteira(p, 'INATIVA DE TESTE LTDA').locator('[data-marcada]').click()
    p.wait_for_selector('#saiOverlay.is-open')
    ok(p.input_value('#saiData') == '2026-12-20' and p.locator('#saiLimpar').is_visible(), '2. clicar na marca abre a janela com a data marcada e o "Limpar saída"')
    p.fill('#saiData', '2026-12-22'); p.click('#saiSalvar')
    p.wait_for_function("() => !document.getElementById('saiOverlay').classList.contains('is-open')"); p.wait_for_timeout(250)
    av = avisos(p)
    ok(any('Saída marcada pra 22/12/2026' in a and 'O cadastro está inativo: se ele ainda é atendido, reative na ficha do cliente.' in a for a in av), '2. no cadastro inativo, o aviso manda reativar: ' + ' | '.join(av[-1:]))
    ok(not perguntas and linha_da_carteira(p, 'INATIVA DE TESTE LTDA').locator('[data-marcada]').inner_text().strip() == 'sai em 22/12/2026', '2. … sem pergunta, e a marca muda pra 22/12/2026')

    # a data de hoje: a saída vale, a tela pergunta do cadastro e a empresa sai da lista
    registrar(p, 'BETA SERVIÇOS DE TESTE LTDA')
    ok(len(perguntas) == 1 and 'Inativar BETA SERVIÇOS DE TESTE LTDA também no cadastro?' in perguntas[0], '2. com a data de hoje, pergunta se inativa o cadastro: ' + ' | '.join(perguntas))
    nomes = nomes_da_lista(p)
    ok('BETA SERVIÇOS DE TESTE LTDA' not in nomes and len(nomes) == 14, f'2. … e a empresa sai da lista ({len(nomes)})')
    ok(p.inner_text('#ctCont') == '14 de 14 ativos · 3 com saída marcada', '2. o contador: "' + p.inner_text('#ctCont') + '"')

    # uma data que já passou, sem inativar o cadastro: sai da lista do mesmo jeito
    responder['aceitar'] = False
    registrar(p, 'GAMA INDÚSTRIA DE TESTE LTDA', '2026-11-10')
    ok(len(perguntas) == 2 and 'GAMA INDÚSTRIA DE TESTE LTDA' in perguntas[1], '2. a data que já passou também pergunta')
    ok('GAMA INDÚSTRIA DE TESTE LTDA' not in nomes_da_lista(p) and p.inner_text('#ctCont') == '13 de 13 ativos · 3 com saída marcada', '2. … e tira da lista: "' + p.inner_text('#ctCont') + '"')
    responder['aceitar'] = True

    # limpar a saída marcada
    linha_da_carteira(p, 'FUTURA DE TESTE LTDA').locator('[data-marcada]').click()
    p.wait_for_selector('#saiOverlay.is-open'); p.click('#saiLimpar')
    p.wait_for_function("() => !document.getElementById('saiOverlay').classList.contains('is-open')"); p.wait_for_timeout(250)
    futura = linha_da_carteira(p, 'FUTURA DE TESTE LTDA')
    ok(saida_no_banco(p, 'kf') is None and futura.locator('button[data-sai]').inner_text().strip() == 'Registrar' and not futura.locator('[data-marcada]').count(),
       '2. "Limpar saída" tira a marca e volta o "Registrar"')
    ok(p.inner_text('#ctCont') == '13 de 13 ativos · 2 com saída marcada', '2. o contador: "' + p.inner_text('#ctCont') + '"')

    # na tela do celular, o aviso sobe pra cima do balão
    p.set_viewport_size({'width': 400, 'height': 800}); p.wait_for_timeout(6200)   # os avisos de antes somem em 6 s
    registrar(p, 'DELTA LOJA DE TESTE LTDA', '2026-12-10')
    livre = aviso_livre(p)
    ok(bool(livre) and livre['dentro'] and not livre['balao'] and not livre['ajuda'], '2. no celular (400 px), o aviso cabe na tela, fora do balão e do "?": ' + json.dumps(livre))
    p.screenshot(path=str(FOTOS / f'saida-marcada-celular-{tema}.png'))
    cx.close()

def hub(b, base, erros):
    print('\n3. o card da Carteira no Comercial')
    cx = b.new_context(viewport={'width': 1400, 'height': 900}, timezone_id='America/Sao_Paulo')
    p = cx.new_page()
    p.clock.set_fixed_time(HOJE_CARTEIRA)
    p.on('pageerror', lambda e: erros.append(f'comercial: {e}'))
    p.add_init_script(INIT_TEMA % 'escuro')
    p.add_init_script('window.__mockOr = true;')   # o banco falso passa a aplicar o "or" simples (sem isso ele ignora)
    p.add_init_script(SEMEAR_CARTEIRA)
    p.goto(base + 'comercial.html')
    sel = '.card-status[data-mod="comercial-carteira.html"]'
    p.wait_for_function("s => { const e = document.querySelector(s); return e && !e.classList.contains('st-load'); }", arg=sel, timeout=5000)
    texto = p.inner_text(sel).strip()
    total = p.evaluate('() => window.__mockDb.carteira_info.length')
    ok(texto == '15 ativos', f'3. o card diz "{texto}" (das {total} linhas da carteira: 13 sem saída e 2 com a saída depois de hoje; a de hoje e a de março, fora)')
    cx.close()

# ---------- os Boletos ----------
HOJE_BOLETOS = '2026-12-02T10:00:00'       # quarta-feira: hora de gerar novembro
EMPRESAS = [   # id, nome, saída na Carteira, base ativa
    ('ba', 'AAA QUE FICA DE TESTE LTDA', None, True),
    ('bb', 'BBB SAIU EM OUTUBRO DE TESTE LTDA', '2026-10-20', True),
    ('bc', 'CCC SAIU NO FIM DE NOVEMBRO DE TESTE LTDA', '2026-11-30', True),
    ('bd', 'DDD SAI EM DEZEMBRO DE TESTE LTDA', '2026-12-31', True),
    ('be', 'EEE SAIU NO DIA PRIMEIRO DE TESTE LTDA', '2026-11-01', True),
    ('bf', 'FFF COM BOLETO DEPOIS DA SAÍDA DE TESTE LTDA', '2026-09-15', False),
]
CLIENTES = [{'id': k, 'nome_principal': n, 'documento': '20.000.000/0001-%02d' % i, 'regime_tributario': 'Simples Nacional'} for i, (k, n, s, a) in enumerate(EMPRESAS)]
BASES = [{'id': 'g' + k, 'cliente_id': k, 'valor_base': 500 + 100 * i, 'dia_vencimento': 10, 'canal': 'whatsapp', 'contato_envio': '', 'destino': '', 'responsavel': '', 'ativo': a}
         for i, (k, n, s, a) in enumerate(EMPRESAS)]
OUTUBRO = [{'id': 'm' + k, 'cliente_id': k, 'competencia': '2026-10', 'valor': 500 + 100 * i, 'vencimento': '2026-11-10', 'canal': 'whatsapp', 'contato_envio': '', 'destino': '',
            'responsavel': '', 'observacao': None, 'status': 'enviado', 'itens_extras': [], 'created_at': '2026-11-03T12:00:00Z'} for i, (k, n, s, a) in enumerate(EMPRESAS)]
SAIDAS = [{'cliente_id': k, 'entrada': '2024-01-01', 'saida': s, 'motivo_saida': 'FECHOU' if s else None} for k, n, s, a in EMPRESAS]
SEMEAR_BOLETOS = """(() => {
  const CLI = %s, BAS = %s, COB = %s, SAI = %s;
  let db;
  Object.defineProperty(window, '__mockDb', { configurable: true, get() { return db; }, set(v) {
    db = v; v.clientes = CLI; v.cobrancas_config = BAS; v.cobrancas_mensais = COB; v.carteira_info = SAI;
    v.configuracoes_escritorio = []; v.revisoes_honorario = []; v.ca_vendas_lancadas = [];
  } });
  window.__mockEmail = 'fiscal@macedoereis.com.br';   // quem não é sócio: sem a conferência do Conta Azul, que tem o teste dela
})();""" % (json.dumps(CLIENTES, ensure_ascii=False), json.dumps(BASES), json.dumps(OUTUBRO), json.dumps(SAIDAS))

def do_mes(p, comp):
    return p.evaluate("c => window.__mockDb.cobrancas_mensais.filter(x => x.competencia === c).map(x => x.cliente_id).sort().join()", comp)

def marca(p, nome):
    # None = a empresa não está na grade; '' = está, sem a marca
    return p.evaluate("""n => { const tr = [...document.querySelectorAll('#tbody tr')].find(t => ((t.querySelector('td.bo-emp') || {}).firstChild || {}).textContent === n);
      if (!tr) return null; const s = tr.querySelector('small[data-saida]'); return s ? s.textContent.trim() : ''; }""", nome)

def abrir_mes(p, comp, linhas):
    p.fill('#comp', comp); p.dispatch_event('#comp', 'change')
    p.wait_for_function("n => document.querySelectorAll('#tbody tr').length === n", arg=linhas, timeout=5000)
    p.wait_for_timeout(250)

def boletos(b, base, tema, erros):
    print(f'\n[{tema}] 4. os Boletos em 02/12/2026')
    cx = b.new_context(viewport={'width': 1500, 'height': 1000}, timezone_id='America/Sao_Paulo')
    p = cx.new_page()
    p.clock.set_fixed_time(HOJE_BOLETOS)
    p.on('pageerror', lambda e: erros.append(f'{tema} (boletos): {e}'))
    p.on('dialog', lambda d: d.accept())
    p.add_init_script(INIT_TEMA % tema)
    p.add_init_script(SEMEAR_BOLETOS)
    p.goto(base + 'financeiro-boletos.html?competencia=2026-11')
    p.wait_for_function('() => document.getElementById("comp").value === "2026-11"')
    p.wait_for_timeout(500)

    # sem conseguir ler as saídas, nada é gerado (senão entraria boleto de quem já saiu)
    p.evaluate("() => { window.__mockErroTabela = { carteira_info: 'permission denied for table carteira_info' }; }")
    p.click('#btnGerar')
    p.wait_for_function("() => /Não consegui gerar o mês/.test(document.getElementById('msg').textContent)", timeout=8000)
    ok(do_mes(p, '2026-11') == '' and 'saídas da carteira' in p.inner_text('#msg') and 'não tem permissão' in p.inner_text('#msg'), '4. sem ler as saídas da Carteira, a geração para sem gravar nada: ' + p.inner_text('#msg'))
    p.evaluate("() => { window.__mockErroTabela = null; }")

    p.click('#btnGerar')
    p.wait_for_function("() => window.__mockDb.cobrancas_mensais.some(c => c.competencia === '2026-11')", timeout=8000)
    p.wait_for_function("() => /adicionada/.test(document.getElementById('msg').textContent)", timeout=8000)
    p.wait_for_timeout(300)
    ok(do_mes(p, '2026-11') == 'ba,bc,bd', '4. novembro: entram quem fica, quem saiu em 30/11 e quem sai em 31/12; ficam fora quem saiu em outubro e no dia 1º/11: ' + do_mes(p, '2026-11'))
    aviso = p.inner_text('#msg')
    ok('3 empresa(s) adicionada(s)' in aviso and '2 pulada(s) por já ter saído da carteira' in aviso, '4. o aviso conta as que entraram e as puladas: ' + aviso)
    ok('1 no último boleto, pela saída registrada na carteira (CCC SAIU NO FIM DE NOVEMBRO DE TESTE LTDA, 30/11/2026): confira o valor antes de emitir' in aviso and 'DDD SAI EM DEZEMBRO' not in aviso,
       '4. … e diz quem está no último boleto, com a data (quem sai em dezembro, não: novembro não é o último dela)')
    valores = p.evaluate("() => window.__mockDb.cobrancas_mensais.filter(x => x.competencia === '2026-11').map(x => x.cliente_id + ':' + x.valor + ':' + x.status + ':' + x.vencimento + ':' + JSON.stringify(x.observacao)).sort().join(' ')")
    ok(valores == 'ba:500:a_emitir:2026-12-10:"" bc:700:a_emitir:2026-12-10:"" bd:800:a_emitir:2026-12-10:""', '4. o boleto do último mês nasce como os outros (o valor de outubro, a emitir, sem nada na mensagem do boleto): ' + valores)
    ok(marca(p, 'AAA QUE FICA DE TESTE LTDA') == '', '4. quem fica não tem marca na linha')
    ok(marca(p, 'CCC SAIU NO FIM DE NOVEMBRO DE TESTE LTDA') == 'último boleto: saiu da carteira em 30/11/2026', '4. a marca de quem saiu no mês: ' + str(marca(p, 'CCC SAIU NO FIM DE NOVEMBRO DE TESTE LTDA')))
    ok(marca(p, 'DDD SAI EM DEZEMBRO DE TESTE LTDA') == 'sai da carteira em 31/12/2026', '4. a marca de quem sai no mês que vem: ' + str(marca(p, 'DDD SAI EM DEZEMBRO DE TESTE LTDA')))
    titulo = p.get_attribute('#tbody small[data-saida="2026-12-31"]', 'title')
    ok(titulo == 'Pela data de saída da Carteira, o último mês de boleto é 12/2026.', '4. a dica da marca diz o último mês de boleto: ' + str(titulo))
    p.screenshot(path=str(FOTOS / f'saida-marcada-boletos-{tema}.png'))

    # gerar de novo não repete nem traz quem foi pulado
    p.click('#btnGerar')
    p.wait_for_function("() => /Mês já estava completo/.test(document.getElementById('msg').textContent)", timeout=8000)
    ok(do_mes(p, '2026-11') == 'ba,bc,bd' and '2 pulada(s) por já ter saído da carteira' in p.inner_text('#msg'), '4. gerar de novo não muda nada: ' + p.inner_text('#msg'))

    # dezembro (gerado antes da hora, só pra regra): quem sai em 31/12 entra, quem saiu em novembro não
    abrir_mes(p, '2026-12', 0)
    p.click('#btnGerar')
    p.wait_for_function("() => /adicionada/.test(document.getElementById('msg').textContent)", timeout=8000)
    p.wait_for_timeout(300)
    aviso = p.inner_text('#msg')
    ok(do_mes(p, '2026-12') == 'ba,bd', '4. dezembro: entram quem fica e quem sai em 31/12; quem saiu em 30/11 não entra mais: ' + do_mes(p, '2026-12'))
    ok('3 pulada(s) por já ter saído da carteira' in aviso and '1 no último boleto, pela saída registrada na carteira (DDD SAI EM DEZEMBRO DE TESTE LTDA, 31/12/2026): confira o valor antes de emitir' in aviso, '4. o aviso de dezembro: ' + aviso)
    ok(marca(p, 'DDD SAI EM DEZEMBRO DE TESTE LTDA') == 'último boleto: sai da carteira em 31/12/2026', '4. no mês da saída, a marca diz que é o último boleto: ' + str(marca(p, 'DDD SAI EM DEZEMBRO DE TESTE LTDA')))

    # janeiro: quem saiu em 31/12 não entra
    abrir_mes(p, '2027-01', 0)
    p.click('#btnGerar')
    p.wait_for_function("() => /adicionada/.test(document.getElementById('msg').textContent)", timeout=8000)
    p.wait_for_timeout(300)
    ok(do_mes(p, '2027-01') == 'ba' and '4 pulada(s) por já ter saído da carteira' in p.inner_text('#msg'), '4. janeiro: só quem fica (' + do_mes(p, '2027-01') + '): ' + p.inner_text('#msg'))

    # o mês antigo: a marca só onde ajuda
    abrir_mes(p, '2026-10', 6)
    ok(marca(p, 'BBB SAIU EM OUTUBRO DE TESTE LTDA') == 'último boleto: saiu da carteira em 20/10/2026', '4. outubro: a que saiu no mês tem a marca do último boleto')
    ok(marca(p, 'EEE SAIU NO DIA PRIMEIRO DE TESTE LTDA') == 'último boleto: saiu da carteira em 01/11/2026', '4. … a que saiu no dia 1º do mês seguinte também (o último mês é o anterior)')
    ok(marca(p, 'CCC SAIU NO FIM DE NOVEMBRO DE TESTE LTDA') == '', '4. … a que saiu depois, e já saiu, não tem marca no mês antigo')
    ok(marca(p, 'FFF COM BOLETO DEPOIS DA SAÍDA DE TESTE LTDA') == 'saiu da carteira em 15/09/2026: confira se este boleto vale', '4. … e o boleto de um mês depois da saída pede conferência: ' + str(marca(p, 'FFF COM BOLETO DEPOIS DA SAÍDA DE TESTE LTDA')))
    cx.close()

# ---------- o Controle das contabilidades ----------
CTL_CLIENTES = [{'id': 'cs', 'nome_principal': 'SAINDO DE TESTE LTDA', 'nome_fantasia': None, 'regime_tributario': 'Simples Nacional', 'status': 'ativo', 'tipo_pessoa': 'PJ'},
                {'id': 'cq', 'nome_principal': 'QUE SAIU DE TESTE LTDA', 'nome_fantasia': None, 'regime_tributario': 'Simples Nacional', 'status': 'inativo', 'tipo_pessoa': 'PJ'}]
CTL_EMPRESAS = [{'cliente_id': k, 'faz': True, 'motivo': None, 'inicio': '2026-01', 'fim': None, 'responsavel': 'Adaini', 'observacao': None,
                 'criado_por': 'planilha', 'criado_em': '2026-11-04T12:00:00Z', 'atualizado_por': None, 'atualizado_em': None} for k in ('cs', 'cq')]
CTL_CARTEIRA = [{'cliente_id': 'cs', 'entrada': '2020-01-01', 'saida': '2026-12-31'}, {'cliente_id': 'cq', 'entrada': '2020-01-01', 'saida': '2026-10-15'}]
SEMEAR_CONTROLE = """(() => {
  const T = %s; let db;
  Object.defineProperty(window, '__mockDb', { configurable: true, get() { return db; }, set(v) {
    db = v; v.clientes = T.clientes; v.contabil_empresas = T.empresas; v.carteira_info = T.carteira;
    v.contabil_meses = []; v.contabil_pendencias = []; v.dominio_empresas = []; v.dominio_mensal = []; v.dominio_andamento = [];
    v.dominio_encerramento = []; v.receita_pgdas = []; v.tarefas = [];
  } });
})();""" % json.dumps({'clientes': CTL_CLIENTES, 'empresas': CTL_EMPRESAS, 'carteira': CTL_CARTEIRA}, ensure_ascii=False)

def controle(b, base, erros):
    print('\n5. o Controle das contabilidades em 30/11/2026')
    cx = b.new_context(viewport={'width': 1500, 'height': 950}, timezone_id='America/Sao_Paulo')
    p = cx.new_page()
    p.clock.set_fixed_time(HOJE_CARTEIRA)
    p.on('pageerror', lambda e: erros.append(f'controle: {e}'))
    p.add_init_script(INIT_TEMA % 'escuro')
    p.add_init_script(SEMEAR_CONTROLE)
    p.goto(base + 'contabil-controle.html?ano=2026')
    p.wait_for_selector('[data-emp="cs"]', timeout=8000); p.wait_for_timeout(300)
    chips = lambda cid: p.eval_on_selector_all(f'tr:has([data-emp="{cid}"]) .cc-chip', 'els => els.map(e => [e.textContent.trim(), e.title])')
    cs, cq = chips('cs'), chips('cq')
    ok(['Sai da carteira', 'Sai da carteira em 31/12/2026, e o controle segue sem fim.'] in cs and not any(t == 'Saiu da carteira' for t, _ in cs),
       '5. a saída marcada pra frente: "Sai da carteira", com a data: ' + json.dumps(cs, ensure_ascii=False))
    ok(['Saiu da carteira', 'Saiu da carteira em 15/10/2026, e o controle segue sem fim.'] in cq, '5. quem já saiu segue "Saiu da carteira": ' + json.dumps(cq, ensure_ascii=False))
    p.click('[data-emp="cs"]'); p.wait_for_selector('#eAvisos li', timeout=5000)
    av = re.sub(r'\s+', ' ', p.inner_text('#eAvisos'))
    ok('Sai da carteira em 31/12/2026, e o controle segue sem fim.' in av and p.locator('#eAvisos [data-encerrar="2026-12"]').inner_text().strip() == 'Encerrar em 12/2026',
       '5. na ficha, o aviso diz "Sai" e o botão encerra o controle no mês da saída: ' + av)
    cx.close()

def main():
    from playwright.sync_api import sync_playwright
    montar_site(); FOTOS.mkdir(parents=True, exist_ok=True)
    srv, porta = servir(); base = f'http://127.0.0.1:{porta}/'
    erros = []
    try:
        with sync_playwright() as pw:
            b = pw.chromium.launch()
            try:
                for tema in ('escuro', 'claro'):
                    carteira(b, base, tema, erros)
                hub(b, base, erros)
                for tema in ('escuro', 'claro'):
                    boletos(b, base, tema, erros)
                controle(b, base, erros)
            finally:
                b.close()
    finally:
        srv.shutdown()
    ok(not erros, 'sem erro de JavaScript' + ('' if not erros else ': ' + ' | '.join(erros[:3])))
    print(('\n%d falha(s).' % falhas) if falhas else '\nTudo certo.')
    sys.exit(1 if falhas else 0)

if __name__ == '__main__':
    main()
