"""As notas do mês na tarefa da declaração, na Agenda (28/12/2026, assets/js/notas-fora.js): se as que a empresa emitiu estão na
escrita. Sem login e sem banco: o mock do conferir.py, entrando como a Thalia, com o relógio parado numa quinta de apuração
(07/01/2027), e as tarefas, as empresas e as notas inventadas.

    python tests/harness/agenda-prova-notas.py [--fotos]

Confere:
  1. o grupo do PGDAS diz em quantas falta nota na escrita (amarelo), em quantas falta importar o mês e quantas têm tudo (sem cor),
     e cada tarefa diz a dela; a sem leitura, sem etiqueta; a já transmitida, a prova da Receita — e, com nota de fora, o aviso;
  2. o "Concluir essas" deixa de fora a que saiu sem uma nota;
  3. o editor: a linha, de quando é a leitura, o que não entra na conta e o caminho pra empresa;
  4. a leitura que falha deixa a Agenda como era, e a que demora chega depois;
  5. no celular, sem rolar de lado;
e nenhum erro de JavaScript. Termina com código 1 se alguma checagem falhar.
Pré-requisito: pip install playwright e python -m playwright install chromium
"""
import sys, json, pathlib
sys.dont_write_bytecode = True
try: sys.stdout.reconfigure(encoding='utf-8')
except Exception: pass
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from conferir import montar_site, servir

QUINTA = '2027-01-07T10:00:00'
TOUR = "(() => { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).startsWith('mr_tour_') ? 'ok' : g.call(this, k); }; })()"
NOMES = {'e1': 'ALFA (teste) LTDA', 'e2': 'BETA (teste) LTDA', 'e3': 'GAMA (teste) LTDA', 'e4': 'DELTA (teste) LTDA', 'e5': 'EPSILON (teste) LTDA', 'e6': 'ZETA (teste) LTDA', 'e7': 'ETA (teste) LTDA'}

def T(id, titulo, cli, prioridade='media', **extra):
    t = {'id': id, 'titulo': titulo, 'setor': 'fiscal', 'responsavel': 'Thalia', 'prazo': '2027-01-07', 'status': 'pendente', 'prioridade': prioridade,
         'cliente_id': 'c-' + id, 'clientes': {'nome_principal': cli, 'documento': '00000000000000'}, 'origem': 'obrigacao', 'obrigacao_id': 'ob-pgdas',
         'competencia_fiscal': '12/2026', 'proposta_id': None, 'hora': None, 'transicao_id': None, 'posicao': 500, 'concluida_em': None, 'concluida_por': None}
    t.update(extra)
    return t
TAREFAS = [T('a1', 'Uma tarefa qualquer', 'OUTRA (teste) LTDA', 'alta', origem='avulsa', obrigacao_id=None)] + [T(k, 'PGDAS', v) for k, v in NOMES.items()]

LIDO = '2027-01-07T10:15:00Z'
def M(emp, notas, lancadas, importar, fora):
    return {'cliente_id': 'c-' + emp, 'competencia': '2026-12', 'notas': notas, 'lancadas': lancadas, 'a_importar': importar, 'fora': fora, 'lido_em': LIDO}
def N(emp, n, modelo='65', venda=True, saiu=None):
    return {'cliente_id': 'c-' + emp, 'chave': '43261211222333000181' + modelo + '001' + str(n).zfill(9) + '1' + '12345678' + '0', 'competencia': '2026-12', 'emissao': '2026-12-10', 'venda': venda,
            'achada_em': LIDO, 'visto_em': LIDO, 'saiu_em': saiu}
# ALFA: 2 cupons de fora · BETA: o mês a importar · GAMA: tudo na escrita (a de fora já entrou, e a outra é remessa) · DELTA: sem leitura
# EPSILON: transmitida, com tudo · ZETA: transmitida, com uma nota de fora · ETA: transmitida e sem leitura das notas
MESES = [M('e1', 103, 101, 0, 2), M('e2', 1320, 0, 1320, 0), M('e3', 41, 40, 0, 1), M('e5', 60, 60, 0, 0), M('e6', 12, 11, 0, 1)]
FORA = [N('e1', 1), N('e1', 2), N('e3', 3, venda=False), N('e3', 4, saiu=LIDO), N('e6', 5, modelo='55')]
PGDAS = [{'id': 'r-' + e, 'cliente_id': 'c-' + e, 'competencia': '2026-12', 'transmitida_em': '2027-01-05T13:00:00Z', 'das_pago': False, 'consultado_em': '2027-01-06T11:40:00Z'} for e in ('e5', 'e6', 'e7')]
SEMEAR = """
(() => {
  window.__mockEmail = 'fiscal@macedoereis.com.br';
  const S = %s;
  let db;
  Object.defineProperty(window, '__mockDb', { configurable: true, get() { return db; }, set(v) {
    db = v;
    v.tarefas = v.tarefas.filter(t => t.responsavel !== 'Thalia').concat(S.tarefas.map(t => ({ ...t })));
    v.obrigacoes_fiscais = (v.obrigacoes_fiscais || []).concat([{ id: 'ob-pgdas', nome: 'PGDAS', periodicidade: 'mensal', dia_prazo: 1, ativo: true }]);
    ['dominio_catalogo_meses', 'dominio_notas_fora', 'receita_pgdas'].forEach(k => { v[k] = S[k].map(l => ({ ...l })); });
  } });
})();
""" % json.dumps({'tarefas': TAREFAS, 'dominio_catalogo_meses': MESES, 'dominio_notas_fora': FORA, 'receita_pgdas': PGDAS}, ensure_ascii=False)

GRUPO = """() => { const x = [...document.querySelectorAll('main .ag-lote')].find(l => l.querySelector('[data-taskid="e1"]')); if (!x) return null;
  const cor = c => (c.classList.contains('st-pend') || c.classList.contains('t-pend') ? '! ' : '') + c.textContent.trim();
  return { cab: [...x.querySelectorAll('.ag-lote-cab .st-pend, .ag-lote-cab .t-cobrar, .ag-lote-cab .st-ok')].map(cor), botao: (x.querySelector('[data-lote-provadas]') || {}).textContent || '',
    itens: Object.fromEntries([...x.querySelectorAll('.ag-item')].map(i => [i.dataset.taskid, [...i.querySelectorAll('.t-cobrar, .st-pend, .t-pend, .st-ok, .t-prova')].map(cor).join('|')])) }; }"""
FICHA = """() => { const w = document.getElementById('dProvaWrap');
  return { t: w.hidden ? null : w.childNodes[0].textContent, pend: w.classList.contains('pend'), cobrar: w.classList.contains('cobrar'), nota: ((w.querySelector('small') || {}).childNodes || [{}])[0].textContent || '',
    links: [...w.querySelectorAll('a')].map(a => [a.textContent, a.getAttribute('href')]) }; }"""

falhas = 0
def ok(cond, msg):
    global falhas
    print(('  ✓ ' if cond else '  ✗ ') + msg)
    if not cond: falhas += 1

def main():
    from playwright.sync_api import sync_playwright
    fotos = pathlib.Path('.harness/fotos') if '--fotos' in sys.argv else None
    if fotos: fotos.mkdir(parents=True, exist_ok=True)
    montar_site()
    srv, porta = servir(); base = f'http://127.0.0.1:{porta}/'
    erros = []
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        def nova(largura=1440, altura=1100, antes=''):
            p = b.new_page()
            p.set_viewport_size({'width': largura, 'height': altura})
            p.clock.set_fixed_time(QUINTA)
            p.add_init_script(TOUR)
            p.add_init_script(SEMEAR)
            if antes: p.add_init_script(antes)
            p.on('pageerror', lambda e: erros.append(str(e)))
            return p
        COM_ETIQUETA = "() => [...document.querySelectorAll('main .ag-lote-cab .st-pend')].some(x => /fora da escrita/.test(x.textContent))"
        def abrir(p, id):
            p.evaluate("id => document.querySelector('main [data-taskid=\"' + id + '\"] [data-abrir], main [data-abrir=\"' + id + '\"]').click()", id)
            p.wait_for_selector('#detOverlay.is-open', timeout=5000); p.wait_for_timeout(200)
            return p.evaluate(FICHA)

        p = nova()
        p.goto(base + 'agenda.html')
        p.wait_for_function(COM_ETIQUETA, timeout=10000)
        print('1. O grupo do PGDAS')
        g = p.evaluate(GRUPO)
        ok(g is not None and set(g['itens']) == set(NOMES), f'o grupo, com as 7 empresas ({g and list(g["itens"])})')
        if g:
            ok('! 2 com nota fora da escrita' in g['cab'] and '1 com o mês a importar' in g['cab'] and '1 com as notas na escrita' in g['cab'], f'em quantas falta nota, em quantas falta o mês e quantas têm tudo; a transmitida só conta quando falta ({g["cab"]})')
            esperado = {'e1': '! 2 cupons fora da escrita', 'e2': 'Falta importar 1.320 notas', 'e3': '41 notas na escrita', 'e4': ''}
            ok({k: g['itens'][k] for k in esperado} == esperado, f'cada uma diz a dela, e a sem leitura, nada ({ {k: g["itens"][k] for k in esperado} })')
            ok(g['itens']['e5'] == '✓ Receita: transmitido 05/01' and g['itens']['e7'] == '✓ Receita: transmitido 05/01', f'a transmitida segue com a prova ({g["itens"]["e5"]!r}, {g["itens"]["e7"]!r})')
            ok(g['itens']['e6'] == '! Receita: transmitido 05/01, 1 nota fora da escrita', f'a que saiu sem uma nota, em amarelo ({g["itens"]["e6"]!r})')
            print('2. O concluir em lote')
            ok(g['botao'].strip() == 'Concluir essas 2', f'conclui só as 2 que estão com tudo ({g["botao"]!r})')
        if fotos: p.screenshot(path=str(fotos / 'agenda-notas-dia.png'))

        print('3. O editor')
        e = abrir(p, 'e1')
        ok(e['t'] == 'A Domínio baixou 2 cupons de 12/2026 que não estão na escrita fiscal: sem eles, a receita do mês sai menor.' and e['pend'], f'com nota de fora, em amarelo ({e["t"]!r})')
        ok(e['nota'].strip() == 'São as NF-e e as NFC-e, comparadas pela chave na leitura do Domínio de 07/01/2027. A nota de serviço e a que a Domínio não baixou não entram nesta conta.', f'de quando é e o que fica de fora ({e["nota"]!r})')
        ok(e['links'] == [['Ver as notas\u00a0→', 'integracao-dominio.html?empresa=c-e1']], f'o caminho ({e["links"]})')
        if fotos: p.screenshot(path=str(fotos / 'agenda-notas-ficha.png'))
        p.keyboard.press('Escape'); p.wait_for_function("() => !document.querySelector('#detOverlay.is-open')", timeout=5000)
        e = abrir(p, 'e2')
        ok(e['t'] == 'Das 1.320 notas que a empresa emitiu em 12/2026 e a Domínio baixou, 1.320 ainda não estão na escrita fiscal: falta a importação do mês.' and e['cobrar'] and not e['pend'], f'o mês a importar, sem cor de problema ({e["t"]!r})')
        p.keyboard.press('Escape'); p.wait_for_function("() => !document.querySelector('#detOverlay.is-open')", timeout=5000)
        e = abrir(p, 'e6')
        ok(e['t'].endswith('A Domínio baixou 1 nota de 12/2026 que não está na escrita fiscal: importe e confira se a declaração muda com ela.') and e['pend'] and [l[1] for l in e['links']] == ['integracao-receita.html?empresa=c-e6', 'integracao-dominio.html?empresa=c-e6'], f'a transmitida sem uma nota: o que fazer e os dois caminhos ({e["t"]!r}, {e["links"]})')
        p.click('#dProvaWrap a:nth-of-type(2)')
        p.wait_for_url('**/integracao-dominio.html?empresa=c-e6', timeout=10000)
        ok(True, 'o caminho abre a empresa em Integrações')
        p.close()

        print('4. A leitura que falha e a que demora')
        p = nova(antes="window.__mockErroTabela = { dominio_catalogo_meses: 'permission denied for table dominio_catalogo_meses' };")
        p.goto(base + 'agenda.html')
        p.wait_for_selector('main .ag-lote', timeout=10000)
        p.wait_for_timeout(700)
        g = p.evaluate(GRUPO)
        ok(g is not None and not any('escrita' in x or 'importar' in x for x in g['cab'] + list(g['itens'].values())) and g['itens']['e6'] == '✓ Receita: transmitido 05/01', f'a que falha: a Agenda como era, com a prova da Receita ({g})')
        p.close()
        p = nova()
        p.route('**/assets/js/notas-fora.js', lambda rota: rota.fulfill(content_type='text/javascript', body=(pathlib.Path(__file__).resolve().parents[2] / 'assets/js/notas-fora.js').read_text('utf-8')
            .replace('async function lerMes(supabase, mes, ids) {', 'async function lerMes(supabase, mes, ids) { await new Promise(r => setTimeout(r, 1800));')))
        p.goto(base + 'agenda.html')
        p.wait_for_selector('main .ag-lote', timeout=10000)
        antes = p.evaluate("() => [...document.querySelectorAll('main .ag-lote-cab')].some(x => /escrita/.test(x.textContent))")
        p.wait_for_function(COM_ETIQUETA, timeout=8000)
        ok(not antes, 'a que demora não segura a lista, e a etiqueta chega depois')
        p.close()

        print('5. No celular')
        p = nova(390, 844)
        p.goto(base + 'agenda.html')
        p.wait_for_function(COM_ETIQUETA, timeout=10000)
        w = p.evaluate("() => [document.documentElement.scrollWidth, innerWidth]")
        ok(w[0] <= w[1], f'sem rolar de lado ({w})')
        if fotos: p.screenshot(path=str(fotos / 'agenda-notas-celular.png'), full_page=True)
        p.close()
        b.close()
    srv.shutdown()
    ok(not erros, f'nenhum erro de JavaScript ({erros[:3]})')
    print('TUDO OK' if not falhas else f'{falhas} FALHA(S)')
    return 1 if falhas else 0

if __name__ == '__main__':
    sys.exit(main())
