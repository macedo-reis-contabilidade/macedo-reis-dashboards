"""Os planos de contabilidade de 2027 na Precificação (18/12/2026, a Fase 1 dos planos do Diego): a pergunta E3 é o plano
(Essencial +, Gestão 2.0, Insight 360), o peso de cada um fica nos Parâmetros (P14) e o adicional anual, em % da
mensalidade (P17); o painel da Simulação mostra o preço da empresa em cada plano (comercial-precificacao.html, o motor em
assets/js/precificacao-motor.js). Sem login e sem banco: o mock do conferir.py, com perguntas e parâmetros inventados
semeados em window.__mockDb.

    python tests/harness/precificacao-planos.py

Confere:
  1. sem plano: o honorário do motor, e o painel com os três planos (o preço de cada um e o adicional anual: a mensalidade
     inteira no Essencial + e 70% nos outros), nenhum escolhido; a pergunta E3 no questionário, sem a etiqueta do peso;
  2. clicar num plano escolhe (o total passa a ser o dele, com o rótulo e a linha do peso no cálculo, a pergunta E3
     acompanha, o foco fica no botão) e clicar de novo volta ao honorário do motor;
  3. escolher pela pergunta E3 muda o painel;
  4. o MEI: sem a pergunta e sem os planos (tem a aba MEI);
  5. salvar a proposta grava o plano nas respostas e o honorário dele;
  6. o orçamento do cliente: a linha do honorário com o nome do plano e o adicional anual com o valor;
  7. os Parâmetros: o P14 e o P17 com os títulos novos;
e nenhum erro de JavaScript. Termina com código 1 se alguma checagem falhar.
Pré-requisito: pip install playwright e python -m playwright install chromium
"""
import sys, json, pathlib
sys.dont_write_bytecode = True
try: sys.stdout.reconfigure(encoding='utf-8')
except Exception: pass
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from conferir import montar_site, servir

def Q(id, bloco, tipo, pergunta, opcoes=None, ordem=0):
    return {'id': id, 'bloco': bloco, 'tipo': tipo, 'pergunta': pergunta, 'opcoes': opcoes, 'ajuda': '', 'externa': False, 'ativo': True, 'ordem': ordem}
A, C, E = 'A. DADOS GERAIS', 'C. FOLHA', 'E. QUALIDADE E NÍVEL DE SERVIÇO'
QUESTOES = [Q('A1', A, 'texto', 'Nome da empresa / cliente', ordem=1), Q('A2M', A, 'numero', 'Faturamento mensal médio (R$)', ordem=2),
    Q('A4', A, 'select', 'Tipo societário', ['MEI', 'LTDA'], 3), Q('A10', A, 'select', 'Regime tributário', ['Simples Nacional', 'Lucro Presumido'], 4),
    Q('C1', C, 'numero', 'Funcionários registrados (ativos)', ordem=5),
    Q('E2', E, 'select', 'Qualidade da organização dos documentos recebidos', ['Ótima', 'Regular'], 6),
    Q('E3', E, 'select', 'Plano de contabilidade (2027)', ['Essencial +', 'Gestão 2.0', 'Insight 360'], 7)]
PARAMS = [['p01_x', '0', 400, 0, 1], ['p01_x', '200000', 600, 200000, 2], ['p02_x', 'Simples Nacional', 1, None, 1], ['p02_x', 'Lucro Presumido', 1.5, None, 2],
    ['p08_x', 'Valor por funcionário registrado', 20, None, 1], ['p13_x', 'Regular', 0.1, None, 1], ['p13_x', 'Ótima', -0.1, None, 2],
    ['p14_nivel_de_servico_multiplicador', 'Essencial +', 1, None, 1], ['p14_nivel_de_servico_multiplicador', 'Gestão 2.0', 1.3, None, 2],
    ['p14_nivel_de_servico_multiplicador', 'Insight 360', 2.5, None, 3],
    ['p17_adicional_anual_por_plano', 'Essencial +', 100, None, 1], ['p17_adicional_anual_por_plano', 'Gestão 2.0', 70, None, 2],
    ['p17_adicional_anual_por_plano', 'Insight 360', 70, None, 3], ['p16_x', 'Arredondar honorário final para múltiplo de (R$)', 10, None, 1]]
PARAMS = [{'id': 'pp' + str(i), 'grupo': g, 'chave': k, 'valor': v, 'limite_inferior': li, 'ordem': o} for i, (g, k, v, li, o) in enumerate(PARAMS)]
SEMEAR = """
(() => {
  const X = %s;
  let db;
  Object.defineProperty(window, '__mockDb', { configurable: true, get() { return db; }, set(v) {
    db = v;
    v.precificacao_questoes = X.QUESTOES; v.precificacao_parametros = X.PARAMS; v.precificacao_obrigacoes = [];
    v.mei_planos = []; v.mei_servicos = []; v.mei_plano_servicos = []; v.precificacoes = [];
  } });
})();
""" % json.dumps({'QUESTOES': QUESTOES, 'PARAMS': PARAMS}, ensure_ascii=False)
TOUR = "(() => { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).startsWith('mr_tour_') ? 'ok' : g.call(this, k); }; })()"
# o jsPDF de mentira: guarda os textos e o nome do arquivo (qualquer outro método devolve o próprio documento)
JSPDF = """
window.jspdf = { jsPDF: function () {
  window.__pdf = { textos: [], arquivo: null };
  const doc = new Proxy({}, { get(_, k) {
    if (k === 'text') return (t) => { window.__pdf.textos.push(Array.isArray(t) ? t.join(' ') : String(t)); return doc; };
    if (k === 'splitTextToSize') return (t) => [String(t)];
    if (k === 'save') return (n) => { window.__pdf.arquivo = n; };
    if (k === 'internal') return { pageSize: { getWidth: () => 595, getHeight: () => 842 } };
    return () => doc;
  } });
  return doc;
} };
"""

falhas = 0
def ok(cond, msg):
    global falhas
    print(('  ✓ ' if cond else '  ✗ ') + msg)
    if not cond: falhas += 1
br = lambda t: (t or '').replace('\xa0', ' ')
def espera(p, js, ms=8000):
    try:
        p.wait_for_function(js, timeout=ms); return True
    except Exception:
        return False

PLANOS = "() => [...document.querySelectorAll('#prPlanos [data-plano]')].map(b => b.innerText.replace(/\\u00a0/g, ' ').replace(/\\s+/g, ' ').trim() + ' |' + b.getAttribute('aria-pressed'))"

def responder(p, qid, valor):
    sel = f'#prQuestionario [data-q="{qid}"]'
    if p.evaluate(f"() => document.querySelector('{sel}').tagName") == 'SELECT':
        p.select_option(sel, valor)
        p.dispatch_event(sel, 'input')
    else:
        p.fill(sel, str(valor))

def main():
    from playwright.sync_api import sync_playwright
    montar_site()
    srv, porta = servir(); base = f'http://127.0.0.1:{porta}/'
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        cx = b.new_context(viewport={'width': 1400, 'height': 950})
        cx.route('**/cdnjs.cloudflare.com/**', lambda r: r.fulfill(status=200, content_type='application/javascript', body=''))
        erros = []
        p = cx.new_page()
        p.on('pageerror', lambda e: erros.append(str(e)))
        p.on('dialog', lambda d: (erros.append('alerta: ' + d.message), d.dismiss()))
        p.add_init_script(TOUR); p.add_init_script(SEMEAR); p.add_init_script(JSPDF)

        print('1. Sem plano: o honorário do motor e os três planos no painel')
        p.goto(base + 'comercial-precificacao.html')
        ok(espera(p, "() => !!document.querySelector('#prQuestionario [data-q=\"E3\"]')"), 'a pergunta E3 (o plano) no questionário')
        ok(p.evaluate("() => [...document.querySelectorAll('#prQuestionario [data-q=\"E3\"] option')].map(o => o.textContent).join('|')") == '|Essencial +|Gestão 2.0|Insight 360',
           'as opções da E3 são os três planos')
        responder(p, 'A1', 'EMPRESA INVENTADA LTDA'); responder(p, 'A4', 'LTDA'); responder(p, 'A2M', '10000')
        responder(p, 'A10', 'Lucro Presumido'); responder(p, 'C1', '10'); responder(p, 'E2', 'Regular')
        # o motor: 400 × 1,5 = 600 + 10 × 20 = 200 → 800 × 1,1 = 880
        ok(espera(p, "() => document.getElementById('prTotal').textContent.replace(/\\u00a0/g, ' ') === 'R$ 880'"), 'o total é o do motor: R$ 880 → ' + br(p.inner_text('#prTotal')))
        ok(br(p.inner_text('#prPainel .pr-total .lbl')).lower() == 'honorário mensal sugerido', 'o rótulo de sempre, sem plano')
        ok(p.is_visible('#prPlanos') and 'nos planos de contabilidade' in br(p.inner_text('#prPlanos')).lower(), 'o bloco dos planos aparece no painel')
        planos = p.evaluate(PLANOS)
        ok(planos == ['Essencial + R$ 880/mês adicional anual R$ 880 (uma mensalidade) |false',
                      'Gestão 2.0 R$ 1.140/mês adicional anual R$ 798 (70% da mensalidade) |false',
                      'Insight 360 R$ 2.200/mês adicional anual R$ 1.540 (70% da mensalidade) |false'],
           'o preço de cada plano (880 × 1,3 = 1.140; × 2,5 = 2.200) e o adicional anual (100%, 70%, 70%), nenhum escolhido → ' + str(planos))
        ok('Sem plano, o honorário é o do motor.' in br(p.inner_text('#prPlanos')), 'a nota diz que, sem plano, vale o motor')
        ok(p.evaluate("() => !document.querySelector('.pr-q[data-qid=\"E3\"] .pr-chip-peso') && !!document.querySelector('.pr-q[data-qid=\"E2\"] .pr-chip-peso')"),
           'a E3 não tem a etiqueta "pesa no preço" (a E2 tem)')

        print('2. Clicar num plano escolhe; clicar de novo volta ao motor')
        p.click('#prPlanos [data-plano="Gestão 2.0"]')
        ok(espera(p, "() => document.getElementById('prTotal').textContent.replace(/\\u00a0/g, ' ') === 'R$ 1.140'"), 'o total passa a ser o do Gestão 2.0: R$ 1.140')
        ok(br(p.inner_text('#prPainel .pr-total .lbl')).lower() == 'honorário mensal · plano gestão 2.0', 'o rótulo diz o plano → ' + br(p.inner_text('#prPainel .pr-total .lbl')))
        ok(p.input_value('#prQuestionario [data-q="E3"]') == 'Gestão 2.0', 'a pergunta E3 acompanha')
        ok([x.endswith('|true') for x in p.evaluate(PLANOS)] == [False, True, False], 'o Gestão 2.0 fica marcado')
        ok('Plano Gestão 2.0 (peso 1.3×)' in br(p.inner_text('#prLinhas')), 'a linha do peso no cálculo')
        ok(p.evaluate("() => document.activeElement && document.activeElement.dataset.plano") == 'Gestão 2.0', 'o foco fica no botão do plano')
        ok('O honorário acima é o do plano Gestão 2.0.' in br(p.inner_text('#prPlanos')), 'a nota diz que o total é o do plano')
        p.click('#prPlanos [data-plano="Gestão 2.0"]')
        ok(espera(p, "() => document.getElementById('prTotal').textContent.replace(/\\u00a0/g, ' ') === 'R$ 880'"), 'clicar de novo volta ao motor: R$ 880')
        ok(p.input_value('#prQuestionario [data-q="E3"]') == '' and not any(x.endswith('|true') for x in p.evaluate(PLANOS)), 'sem plano na pergunta e no painel')

        print('3. Escolher pela pergunta')
        responder(p, 'E3', 'Insight 360')
        ok(espera(p, "() => document.getElementById('prTotal').textContent.replace(/\\u00a0/g, ' ') === 'R$ 2.200'"), 'a E3 em Insight 360: o total é R$ 2.200')
        ok([x.endswith('|true') for x in p.evaluate(PLANOS)] == [False, False, True], 'o Insight 360 fica marcado no painel')

        print('4. O MEI: sem a pergunta e sem os planos')
        responder(p, 'A4', 'MEI')
        ok(espera(p, "() => document.getElementById('prPlanos').hidden"), 'o bloco dos planos some')
        ok(p.evaluate("() => !document.querySelector('#prQuestionario [data-q=\"E3\"]')"), 'a pergunta E3 some do questionário')
        responder(p, 'A4', 'LTDA')
        ok(espera(p, "() => !document.getElementById('prPlanos').hidden && document.getElementById('prTotal').textContent.replace(/\\u00a0/g, ' ') === 'R$ 2.200'"),
           'de volta à LTDA: os planos voltam, com o Insight 360 de antes')

        print('5. Salvar a proposta grava o plano')
        p.click('#prSalvar')
        ok(espera(p, "() => /Nova proposta salva/.test(document.getElementById('prSalvoMsg').textContent)"), 'a proposta é salva → ' + br(p.inner_text('#prSalvoMsg')))
        gravada = p.evaluate("() => (window.__mockDb.precificacoes || []).map(r => ({ e3: r.respostas && r.respostas.E3, h: r.honorario, plano: r.resultado && r.resultado.plano }))")
        ok(gravada == [{'e3': 'Insight 360', 'h': 2200, 'plano': 'Insight 360'}], 'nas respostas, o plano; o honorário e o resultado, os dele → ' + str(gravada))

        print('6. O orçamento do cliente')
        p.click('#prOrc')
        ok(espera(p, "() => window.__pdf && window.__pdf.arquivo"), 'o orçamento sai')
        textos = p.evaluate("() => window.__pdf ? window.__pdf.textos : []")
        ok(any(t == 'Honorário mensal — Plano Insight 360' for t in textos), 'a linha do honorário com o nome do plano')
        ok(any(t.startswith('• Honorário adicional anual de R$ 1.540 (fechamento de balanço') for t in [br(x) for x in textos]),
           'o adicional anual com o valor do plano (70% de R$ 2.200)')
        p.click('#prPlanos [data-plano="Insight 360"]')
        p.wait_for_timeout(200)
        p.click('#prOrc')
        ok(espera(p, "() => window.__pdf && window.__pdf.arquivo"), 'o orçamento sem plano sai')
        textos = [br(x) for x in p.evaluate("() => window.__pdf ? window.__pdf.textos : []")]
        ok('Honorário mensal — serviços contábeis' in textos and any(t.startswith('• Honorário adicional anual (fechamento') for t in textos),
           'sem plano: a linha e o adicional de sempre, sem valor')

        print('7. Os Parâmetros')
        p.click('#prSeg [data-v="params"]')
        ok(espera(p, "() => /P14 · Plano de contabilidade/.test(document.getElementById('prParams').innerText)"), 'o P14 com o título novo')
        ok('P17 · Plano de contabilidade → honorário adicional anual (% da mensalidade)' in br(p.inner_text('#prParams')), 'o P17 com o título')

        ok(not erros, 'nenhum erro de JavaScript' + (': ' + ' | '.join(erros[:3]) if erros else ''))
        b.close()
    srv.shutdown()
    print('\n' + ('Tudo certo.' if not falhas else f'{falhas} falha(s).'))
    sys.exit(1 if falhas else 0)

if __name__ == '__main__':
    main()
