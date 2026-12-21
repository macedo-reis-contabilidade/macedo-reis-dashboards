"""As obrigações do regime na Precificação (21/12/2026, o pedido do Samuel de 20/12: "obrigações fiscais podem ser revisadas
minuciosamente POR regime tributário, exibindo o que é obrigatório, o que é sujeito a multa, o que é facultativo"): o painel
"Obrigações do regime" da Simulação (comercial-precificacao.html) agrupado pelo que a lei exige, com a multa de cada uma e o
detalhe (quando vale, o prazo, a multa e a lei); a janela "Obrigações por regime" com os três regimes lado a lado; e o
estudo em PDF com as multas mínimas. A regra é a de assets/js/obrigacoes-regime.js. Sem login e sem banco: o mock do
conferir.py, com as perguntas, os parâmetros e a lista das obrigações semeados em window.__mockDb (inventados; a lista
tem os nomes das obrigações, como a do banco).

    python tests/harness/precificacao-obrigacoes.py

Confere:
  1. o Lucro Presumido: os grupos (Obrigatórias, Conforme a atividade), a multa de cada uma (a DCTFWeb com o mínimo de
     R$ 500,00, o MIT na DCTFWeb, a EFD-Contribuições e a ECF pela receita do questionário), o que falta responder e as
     somas das multas mínimas;
  2. a obrigatória respondida "Não" ganha o aviso; com o "Sim", a EFD-Contribuições fica fora das somas, com o quanto;
  3. a EFD ICMS/IPI e a GIA do RS entram nas somas em UPF (120 UPF cada);
  4. o nome abre o detalhe (o prazo, a multa e a lei), e ele segue aberto quando o painel se redesenha;
  5. o Simples: o PGDAS-D e a DEFIS obrigatórios, a ECD facultativa e sem multa, a DCTFWeb pelas respostas do bloco C;
  6. o estudo em PDF: a tabela das multas no texto formal e as somas das multas mínimas;
  7. a janela "Obrigações por regime": a tabela dos três regimes, o detalhe de cada uma e o MEI;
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
A, C, D = 'A. DADOS GERAIS', 'C. FOLHA', 'D. OBRIGAÇÕES'
SIM = lambda id, txt, o: Q(id, D, 'sim_nao', txt, ordem=o)
QUESTOES = [Q('A1', A, 'texto', 'Nome da empresa / cliente', ordem=1), Q('A2M', A, 'numero', 'Faturamento mensal médio (R$)', ordem=2),
    Q('A4', A, 'select', 'Tipo societário', ['MEI', 'LTDA'], 3), Q('A10', A, 'select', 'Regime tributário', ['Simples Nacional', 'Lucro Presumido', 'Lucro Real'], 4),
    Q('C1', C, 'numero', 'Funcionários registrados (ativos)', ordem=5), Q('C5', C, 'sim_nao', 'Emite pró-labore?', ordem=6),
    SIM('D1', 'EFD ICMS/IPI aplicável?', 7), SIM('D2', 'EFD-Contribuições aplicável?', 8), SIM('D3', 'ECD aplicável?', 9), SIM('D4', 'ECF aplicável?', 10),
    SIM('D6', 'EFD-Reinf aplicável?', 11), SIM('D8', 'GIA aplicável?', 12), SIM('D9', 'ISS aplicável?', 13), SIM('D14', 'DeSTDA aplicável?', 14),
    SIM('D15', 'DEISS aplicável?', 15), SIM('D16', 'DIRBI aplicável?', 16), SIM('D17', 'DMED aplicável?', 17), SIM('D18', 'DIMOB aplicável?', 18),
    SIM('D19', 'e-BEF aplicável?', 19)]
PARAMS = [['p01_x', '0', 400, 0, 1], ['p02_x', 'Simples Nacional', 1, None, 1], ['p02_x', 'Lucro Presumido', 1.5, None, 2], ['p02_x', 'Lucro Real', 2, None, 3],
    ['p16_x', 'Arredondar honorário final para múltiplo de (R$)', 10, None, 1]]
PARAMS = [{'id': 'pp' + str(i), 'grupo': g, 'chave': k, 'valor': v, 'limite_inferior': li, 'ordem': o} for i, (g, k, v, li, o) in enumerate(PARAMS)]
SN, LP, LR = 'Simples Nacional', 'Lucro Presumido', 'Lucro Real'
# a lista das obrigações como a do banco (a ordem, a periodicidade, os regimes e a pergunta de cada uma); as colunas multa_*
# ficaram sem uso, e os valores antigos vão aqui pra mostrar que a tela não os lê mais
OB = lambda i, nome, per, rgs, q, ordem: {'id': i, 'nome': nome, 'periodicidade': per, 'regimes': rgs, 'questao_id': q, 'ativo': True, 'ordem': ordem,
    'multa_tipo': 'fixa', 'multa_valor': 9999, 'multa_max': None, 'multa_obs': 'valor antigo'}
OBRIGACOES = [OB('pgdas', 'PGDAS-D', 'mensal', [SN], None, 1), OB('destda', 'DeSTDA', 'mensal', [SN], 'D14', 2), OB('efd_reinf', 'EFD-Reinf', 'mensal', [SN, LP, LR], 'D6', 3),
    OB('deiss', 'DEISS', 'mensal', [SN, LP, LR], 'D15', 4), OB('efd_contrib', 'EFD-Contribuições', 'mensal', [LP, LR], 'D2', 5), OB('mit', 'MIT', 'mensal', [LP, LR], None, 6),
    OB('efd_icms_ipi', 'EFD ICMS/IPI', 'mensal', [LP, LR], 'D1', 7), OB('gia', 'GIA', 'mensal', [LP, LR], 'D8', 8), OB('iss', 'ISS', 'mensal', [LP, LR], 'D9', 9),
    OB('dirbi', 'DIRBI', 'mensal', [LP, LR], 'D16', 10), OB('defis', 'DEFIS', 'anual', [SN], None, 11), OB('ecd', 'ECD', 'anual', [SN, LP, LR], 'D3', 12),
    OB('ecf', 'ECF', 'anual', [LP, LR], 'D4', 13), OB('dmed_sn', 'DMED', 'anual', [SN], 'D17', 14), OB('dmed_lplr', 'DMED', 'anual', [LP, LR], 'D17', 15),
    OB('dimob_sn', 'DIMOB', 'anual', [SN], 'D18', 16), OB('dimob_lplr', 'DIMOB', 'anual', [LP, LR], 'D18', 17), OB('ebef', 'e-BEF', 'anual', [LP, LR], 'D19', 18),
    OB('dctfweb', 'DCTFWeb', 'mensal', [SN, LP, LR], None, 19)]
for o in OBRIGACOES:   # o banco falso devolve a multa antiga zerada no tipo municipal, como o banco
    if o['id'] in ('deiss', 'iss'): o['multa_tipo'] = 'municipal'
SEMEAR = """
(() => {
  const X = %s;
  let db;
  Object.defineProperty(window, '__mockDb', { configurable: true, get() { return db; }, set(v) {
    db = v;
    v.precificacao_questoes = X.QUESTOES; v.precificacao_parametros = X.PARAMS; v.precificacao_obrigacoes = X.OBRIGACOES;
    v.mei_planos = []; v.mei_servicos = []; v.mei_plano_servicos = []; v.precificacoes = [];
  } });
})();
""" % json.dumps({'QUESTOES': QUESTOES, 'PARAMS': PARAMS, 'OBRIGACOES': OBRIGACOES}, ensure_ascii=False)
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
    if (k === 'getTextWidth') return (t) => String(t).length * 4;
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

def responder(p, qid, valor):
    sel = f'#prQuestionario [data-q="{qid}"]'
    if p.evaluate(f"() => document.querySelector('{sel}').tagName") == 'SELECT':
        p.select_option(sel, valor)
        p.dispatch_event(sel, 'input')
    else:
        p.fill(sel, str(valor))

# o painel, lido em linhas: [grupo, [nome, multa, situação]]
PAINEL = """() => {
  const out = []; let g = null;
  document.querySelectorAll('#prObrigacoes .pr-ob-card > *').forEach(el => {
    if (el.classList.contains('pr-ob-grupo')) { g = [el.textContent.replace(/\\s+/g, ' ').trim(), []]; out.push(g); }
    else if (el.classList.contains('pr-ob') && g) {
      const nome = el.querySelector('.nome').innerText.replace(/\\s+/g, ' ').trim();
      const m = el.querySelector('.multa');
      const multa = m.querySelector('input') ? 'input' : m.innerText.replace(/\\u00a0/g, ' ').trim();
      g[1].push([nome, multa, el.classList.contains('pend') ? 'pend' : el.classList.contains('na') ? 'na' : 'ok']);
    }
  });
  return out;
}"""
def grupo(p, nome):
    for g in p.evaluate(PAINEL):
        if g[0].startswith(nome): return g[1]
    return None
def linha(p, nome):
    for g in p.evaluate(PAINEL):
        for l in g[1]:
            if l[0].startswith(nome + ' '): return l
    return None
painel = lambda p: br(p.evaluate("() => document.getElementById('prObrigacoes').textContent.replace(/\\s+/g, ' ')"))
SOMAS = "() => [document.getElementById('obSomaM').textContent, document.getElementById('obSomaA').textContent].map(t => t.replace(/\\u00a0/g, ' '))"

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

        print('1. O Lucro Presumido: os grupos, a multa de cada uma e as somas')
        p.goto(base + 'comercial-precificacao.html')
        ok(espera(p, "() => !!document.querySelector('#prQuestionario [data-q=\"A10\"]')"), 'o questionário abre')
        responder(p, 'A1', 'EMPRESA INVENTADA LTDA'); responder(p, 'A4', 'LTDA'); responder(p, 'A2M', '100000')
        responder(p, 'A10', LP)
        ok(espera(p, "() => /Obrigações do regime — Lucro Presumido/.test(document.getElementById('prObrigacoes').textContent)"), 'o painel do Presumido')
        grupos = [g[0] for g in p.evaluate(PAINEL)]
        ok([g.split(' · ')[0] for g in grupos] == ['Obrigatórias', 'Conforme a atividade'], 'os grupos pelo que a lei exige → ' + str(grupos))
        obr = grupo(p, 'Obrigatórias')
        ok([l[0].split(' ')[0] for l in obr] == ['EFD-Contribuições', 'MIT', 'DCTFWeb', 'ECF'], 'as obrigatórias: as mensais primeiro → ' + str([l[0] for l in obr]))
        ok(linha(p, 'DCTFWeb') == ['DCTFWeb mensal', 'mín. R$ 500,00', 'ok'], 'a DCTFWeb vale e tem o mínimo de R$ 500,00 → ' + str(linha(p, 'DCTFWeb')))
        ok(linha(p, 'MIT') == ['MIT mensal', 'na DCTFWeb', 'ok'], 'o MIT: a multa é a da DCTFWeb')
        ok(linha(p, 'EFD-Contribuições') == ['EFD-Contribuições mensal (responda D2)', 'até R$ 1.000,00', 'pend'],
           'a EFD-Contribuições: falta a D2, e a multa vai até 1% da receita do mês (R$ 100 mil) → ' + str(linha(p, 'EFD-Contribuições')))
        ok(linha(p, 'ECF') == ['ECF anual (responda D4)', 'até R$ 12.000,00', 'pend'], 'a ECF: até 1% da receita do ano → ' + str(linha(p, 'ECF')))
        cond = [l[0].split(' ')[0] for l in grupo(p, 'Conforme a atividade')]
        ok(cond == ['EFD-Reinf', 'DEISS', 'EFD', 'GIA', 'ISS', 'DIRBI', 'ECD', 'DMED', 'DIMOB', 'e-BEF'], 'as que dependem da atividade → ' + str(cond))
        ok(linha(p, 'DMED')[1] == 'R$ 500,00/mês', 'a DMED do Presumido: R$ 500,00 por mês (não os R$ 1.500,00 de antes) → ' + str(linha(p, 'DMED')))
        ok(p.evaluate(SOMAS) == ['R$ 500', 'R$ 0'], 'as somas das multas mínimas: só a DCTFWeb → ' + str(p.evaluate(SOMAS)))
        ok('9.999' not in painel(p) and 'valor antigo' not in painel(p), 'nada das colunas antigas da multa')
        ok('Falta responder:' in painel(p) and 'D2 (EFD-Contribuições)' in painel(p).split('Falta responder:')[1], 'o aviso do que falta responder')

        print('2. A obrigatória respondida "Não", e depois "Sim"')
        responder(p, 'D2', 'Não')
        ok(espera(p, "() => /A lei obriga no Presumido, e a resposta diz Não: D2 \\(EFD-Contribuições\\)/.test(document.getElementById('prObrigacoes').textContent)"),
           'o aviso de que a lei obriga')
        ok(linha(p, 'EFD-Contribuições')[2] == 'na', 'a linha fica riscada (não se aplica)')
        responder(p, 'D2', 'Sim')
        ok(espera(p, "() => !/A lei obriga/.test(document.getElementById('prObrigacoes').textContent)"), 'com o "Sim", o aviso some')
        ok('Fora das somas: EFD-Contribuições (até R$ 1.000,00).' in painel(p), 'a EFD-Contribuições fica fora das somas, com o quanto')

        print('3. A EFD ICMS/IPI e a GIA do RS, em UPF')
        responder(p, 'D1', 'Sim'); responder(p, 'D8', 'Sim')
        ok(espera(p, "() => document.getElementById('obSomaM').textContent.replace(/\\u00a0/g, ' ') === 'R$ 7.298,34'"),
           'as mensais: R$ 500 + 2 × 120 UPF (R$ 3.399,17) = R$ 7.298,34 → ' + str(p.evaluate(SOMAS)))
        ok(linha(p, 'GIA')[1] == '120 UPF · R$ 3.399,17', 'a GIA: 120 UPF')

        print('4. O detalhe de cada obrigação')
        p.click('#prObrigacoes [data-ob="efd_contrib"]')
        ok(p.get_attribute('#prObrigacoes [data-ob="efd_contrib"]', 'aria-expanded') == 'true' and p.is_visible('#obd-efd_contrib'), 'o nome abre o detalhe')
        det = br(p.inner_text('#obd-efd_contrib'))
        ok(det.startswith('Obrigatória.') and 'Prazo: 10º dia útil do 2º mês seguinte.' in det and '0,02% da receita bruta do mês por dia de atraso' in det
           and 'Lei 8.218/1991, art. 12' in det, 'o detalhe: o que a lei exige, o prazo, a multa e a lei → ' + det[:160])
        responder(p, 'D4', 'Sim')
        ok(espera(p, "() => !/responda D4/.test(document.getElementById('prObrigacoes').textContent)"), 'responder outra pergunta redesenha o painel')
        ok(p.get_attribute('#prObrigacoes [data-ob="efd_contrib"]', 'aria-expanded') == 'true' and p.is_visible('#obd-efd_contrib'), 'e o detalhe segue aberto')
        p.click('#prObrigacoes [data-ob="efd_contrib"]')
        ok(not p.is_visible('#obd-efd_contrib') and p.get_attribute('#prObrigacoes [data-ob="efd_contrib"]', 'aria-expanded') == 'false', 'o segundo clique fecha')

        print('5. O Simples: o PGDAS-D, a DEFIS, a ECD facultativa e a DCTFWeb pelas respostas')
        responder(p, 'A10', SN)
        ok(espera(p, "() => /Obrigações do regime — Simples Nacional/.test(document.getElementById('prObrigacoes').textContent)"), 'o painel do Simples')
        grupos = [g[0].split(' · ')[0] for g in p.evaluate(PAINEL)]
        ok(grupos == ['Obrigatórias', 'Conforme a atividade', 'Facultativas'], 'os três grupos → ' + str(grupos))
        ok([l[0].split(' ')[0] for l in grupo(p, 'Obrigatórias')] == ['PGDAS-D', 'DEFIS'], 'o PGDAS-D e a DEFIS obrigatórios')
        ok(linha(p, 'PGDAS-D')[1] == 'mín. R$ 50,00' and linha(p, 'DEFIS')[1] == 'mín. R$ 200,00', 'os mínimos de R$ 50,00 e R$ 200,00')
        ok(linha(p, 'ECD') == ['ECD anual (responda D3)', 'sem multa', 'pend'], 'a ECD é facultativa no Simples, sem multa → ' + str(linha(p, 'ECD')))
        ok(linha(p, 'DCTFWeb') == ['DCTFWeb mensal (responda C1 e C5)', 'mín. R$ 200,00', 'pend'], 'a DCTFWeb espera a folha (C1 e C5) → ' + str(linha(p, 'DCTFWeb')))
        responder(p, 'C1', '2')
        ok(espera(p, "() => !/responda C1 e C5/.test(document.getElementById('prObrigacoes').textContent)"), 'com funcionário, a DCTFWeb vale')
        ok(p.evaluate(SOMAS) == ['R$ 250', 'R$ 200'], 'as somas: R$ 50 + R$ 200 por mês, R$ 200 no ano → ' + str(p.evaluate(SOMAS)))
        responder(p, 'C1', '0'); responder(p, 'C5', 'Não')
        ok(espera(p, "() => /DCTFWeb/.test(document.getElementById('prObrigacoes').textContent) && document.getElementById('obSomaM').textContent.replace(/\\u00a0/g, ' ') === 'R$ 50'"),
           'sem funcionário e sem pró-labore, a DCTFWeb sai das somas')
        ok(linha(p, 'DCTFWeb')[2] == 'na', 'e fica riscada')
        responder(p, 'C5', 'Sim')
        ok(espera(p, "() => document.getElementById('obSomaM').textContent.replace(/\\u00a0/g, ' ') === 'R$ 250'"), 'com o pró-labore, volta')

        print('6. O estudo em PDF')
        p.click('#prPdf')
        ok(espera(p, "() => window.__pdf && window.__pdf.arquivo"), 'o estudo sai')
        textos = [br(x) for x in p.evaluate("() => window.__pdf ? window.__pdf.textos : []")]
        ok('EXPOSIÇÃO A MULTAS (ATRASO OU OMISSÃO)' in textos, 'a tabela das multas')
        ok('mínimo de R$ 50,00' in textos and 'mínimo de R$ 200,00' in textos, 'as multas no texto formal (o PGDAS-D, a DCTFWeb e a DEFIS)')
        ok('MULTAS MÍNIMAS — OBRIGAÇÕES MENSAIS' in textos and 'R$ 250 / mês' in textos and 'R$ 200 / ano' in textos, 'as caixas das somas')
        nota = next((t for t in textos if t.startswith('Valores mínimos de cada obrigação')), '')
        ok('Nas declarações de tributos (PGDAS-D, DEFIS e DCTFWeb), a multa é de 2% ao mês sobre os tributos declarados, limitada a 20%' in nota, 'a nota dos 2% ao mês → ' + nota)
        ok(not any(' pra ' in (' ' + t + ' ') or ' pro ' in (' ' + t + ' ') for t in textos if 'mínimo' in t or 'Valores mínimos' in t), 'o texto das multas sem "pra"')
        ok('9.999' not in ' '.join(textos) and 'valor antigo' not in ' '.join(textos), 'nada das colunas antigas')

        print('7. A janela "Obrigações por regime"')
        p.click('#btnObrigRegimes')
        ok(espera(p, "() => getComputedStyle(document.getElementById('modalObrig')).display !== 'none' && !!document.querySelector('#modalObrigCorpo table')"), 'a janela abre com a tabela')
        cab = p.evaluate("() => [...document.querySelectorAll('#modalObrigCorpo thead th')].map(t => t.innerText.trim().toLowerCase())")
        ok(cab == ['obrigação', 'simples', 'presumido', 'real', 'prazo', 'multa por atraso'], 'as colunas → ' + str(cab))
        LINHA = "(n) => { const tr = [...document.querySelectorAll('#modalObrigCorpo tbody tr')].find(r => r.querySelector('th').innerText.startsWith(n + ' ')); return tr ? [...tr.children].map(c => c.innerText.replace(/\\u00a0/g, ' ').replace(/\\s+/g, ' ').trim()) : null; }"
        ok(p.evaluate("() => document.querySelectorAll('#modalObrigCorpo tbody tr').length") == 17, 'as 17 obrigações (a DMED e a DIMOB uma vez cada)')
        ecd = p.evaluate(LINHA, 'ECD')
        ok(ecd and ecd[1:4] == ['Facultativa', 'Conforme a atividade', 'Obrigatória'], 'a ECD: facultativa, conforme a empresa e obrigatória → ' + str(ecd))
        dmed = p.evaluate(LINHA, 'DMED')
        ok(dmed and dmed[5] == 'Simples e Presumido: R$ 500,00/mês · Real: R$ 1.500,00/mês', 'a multa da DMED por regime → ' + str(dmed))
        pg = p.evaluate(LINHA, 'PGDAS-D')
        ok(pg and pg[1:4] == ['Obrigatória', 'Não entrega', 'Não entrega'], 'o PGDAS-D só no Simples → ' + str(pg))
        p.click('#modalObrigCorpo [data-obm="efd_contrib"]')
        ok(espera(p, "() => document.getElementById('obm-efd_contrib').open"), 'o nome abre o detalhe dela')
        det = br(p.inner_text('#obm-efd_contrib'))
        ok('Simples' in det and 'Não entrega. O Simples não entrega.' in det and 'Obrigatória. Todo mês' in det and 'Lei 8.218/1991, art. 12' in det,
           'o detalhe: cada regime, o prazo, a multa e a lei → ' + det[:200])
        corpo = br(p.inner_text('#modalObrigCorpo'))
        ok('DASN-SIMEI' in corpo and '31 de maio' in corpo, 'o MEI, com a DASN-SIMEI')
        ok('UPF-RS de' in corpo and 'R$ 1.200.000' in corpo, 'a nota com a UPF-RS e o faturamento do questionário')
        p.click('#modalObrigX')
        ok(espera(p, "() => getComputedStyle(document.getElementById('modalObrig')).display === 'none'"), 'o ✕ fecha')

        ok(not erros, 'nenhum erro de JavaScript' + (': ' + ' | '.join(erros[:3]) if erros else ''))
        b.close()
    srv.shutdown()
    print('\n' + ('Tudo certo.' if not falhas else f'{falhas} falha(s).'))
    sys.exit(1 if falhas else 0)

if __name__ == '__main__':
    main()
