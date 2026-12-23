"""A jornada na tarefa da folha, na Agenda (23/12/2026, assets/js/jornada-prova.js). Sem login e sem banco: o mock do conferir.py,
entrando como a Vitória, com o relógio parado na quinta da folha de dezembro (07/01/2027), e as tarefas e as empresas inventadas.

    python tests/harness/agenda-prova-jornada.py [--fotos]

Confere:
  1. o grupo das tarefas da folha diz, em amarelo, em quantas empresas alguém ainda está acima das 42 horas no Domínio, e cada tarefa
     diz quantos; a que já está nas 42 e a que não tem a jornada no Domínio, sem etiqueta;
  2. o editor: a linha, o que acertar antes de calcular, o dia da leitura e o caminho pra empresa na Escala 6x1;
  3. nenhum botão de concluir em lote por causa da etiqueta;
  4. a Escala 6x1 pelo endereço da tarefa: a ficha da empresa aberta;
  5. a leitura que falha deixa a Agenda como era, e a que demora chega depois;
  6. no celular, sem rolar de lado;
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
FOLHA = 'FOLHA DE PAGAMENTO (SOLICITAÇÃO INFORMAÇÕES E ENVIO)'
NOMES = {'e1': 'ALFA (teste) LTDA', 'e2': 'BETA (teste) LTDA', 'e3': 'GAMA (teste) LTDA', 'e4': 'DELTA (teste) LTDA'}
DOC = {k: str(i + 1) * 8 + '0001' + str(i + 1) * 2 for i, k in enumerate(NOMES)}

def T(id, titulo, cli, prioridade='media', **extra):
    t = {'id': id, 'titulo': titulo, 'setor': 'dp', 'responsavel': 'Vitória', 'prazo': '2027-01-07', 'status': 'pendente', 'prioridade': prioridade,
         'cliente_id': 'c-' + id, 'clientes': {'nome_principal': cli, 'documento': DOC.get(id, '00000000000000')}, 'origem': 'recorrente', 'obrigacao_id': None,
         'competencia_fiscal': '12/2026', 'proposta_id': None, 'hora': None, 'transicao_id': None, 'posicao': 500, 'concluida_em': None, 'concluida_por': None}
    t.update(extra)
    return t
TAREFAS = [T('a1', 'Uma tarefa qualquer', 'OUTRA (teste) LTDA', 'alta', origem='avulsa')] + [T(k, FOLHA, v) for k, v in NOMES.items()]

def G(emp, codigo, jornada, **extra):
    g = {'codigo': codigo, 'cliente_id': 'c-' + emp, 'jornada': jornada, 'tipo': 1, 'tipo_escala': None, 'semana': 'TTTTTTF', 'min_semana': 2640, 'min_maior_dia': 480, 'ciclo_dias': None, 'ciclo_trabalho': None,
         'horas_semana': 44, 'horas_mes': 220, 'forma': 1, 'controle': 1, 'categoria': 101, 'unidade': 5, 'empregados': 6, 'afastados': 0, 'compensa_sabado': 0, 'superior': 0, 'superior_teto': 0, 'salarios': None, 'dados_ate': '2027-01-07'}
    g.update(extra)
    return g
NOVA = {'semana': 'TTTTTFF', 'min_semana': 2520, 'min_maior_dia': 504, 'horas_semana': 42, 'horas_mes': 210}
JORNADAS = [G('e1', 1, 1), G('e1', 1, 2, **NOVA, empregados=2), G('e2', 2, 1, **NOVA, empregados=3), G('e4', 4, 1, unidade=1, empregados=1)]
CLIENTES = [{'id': 'c-' + k, 'nome_principal': v, 'nome_fantasia': None, 'documento': DOC[k], 'regime_tributario': 'Simples Nacional', 'tipo_pessoa': 'PJ', 'status': 'ativo', 'cidade': 'Três Coroas', 'uf': 'RS'} for k, v in NOMES.items()]
CARTEIRA = [{'cliente_id': 'c-' + k, 'entrada': '2025-01-01', 'saida': None} for k in NOMES]
SEMEAR = """
(() => {
  window.__mockEmail = 'rh@macedoereis.com.br';
  const S = %s;
  let db;
  Object.defineProperty(window, '__mockDb', { configurable: true, get() { return db; }, set(v) {
    db = v;
    // só as daqui contam como da Vitória
    v.tarefas = v.tarefas.filter(t => t.responsavel !== 'Vitória').concat(S.tarefas.map(t => ({ ...t })));
    ['dominio_jornadas', 'clientes', 'carteira_info'].forEach(k => { v[k] = S[k].map(l => ({ ...l })); });
    v.jornada_planos = []; v.dominio_mensal = [];
  } });
})();
""" % json.dumps({'tarefas': TAREFAS, 'dominio_jornadas': JORNADAS, 'clientes': CLIENTES, 'carteira_info': CARTEIRA}, ensure_ascii=False)

GRUPO = """() => { const x = [...document.querySelectorAll('main .ag-lote')].find(l => l.querySelector('[data-taskid="e1"]')); if (!x) return null;
  return { cab: [...x.querySelectorAll('.ag-lote-cab .st-pend')].map(c => c.textContent), provadas: !!x.querySelector('[data-lote-provadas]'),
    itens: Object.fromEntries([...x.querySelectorAll('.ag-item')].map(i => [i.dataset.taskid, [...i.querySelectorAll('.t-cobrar, .st-pend')].map(c => (c.classList.contains('st-pend') ? '! ' : '') + c.textContent).join('|')])) }; }"""
FICHA = """() => { const w = document.getElementById('dProvaWrap');
  return { t: w.hidden ? null : w.childNodes[0].textContent, pend: w.classList.contains('pend'), nota: (w.querySelector('small') || {}).textContent || '', links: [...w.querySelectorAll('a')].map(a => [a.textContent, a.getAttribute('href')]) }; }"""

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
        def nova(largura=1440, altura=1000, antes=''):
            p = b.new_page()
            p.set_viewport_size({'width': largura, 'height': altura})
            p.clock.set_fixed_time(QUINTA)
            p.add_init_script(TOUR)
            p.add_init_script(SEMEAR)
            if antes: p.add_init_script(antes)
            p.on('pageerror', lambda e: erros.append(str(e)))
            return p
        COM_ETIQUETA = "() => [...document.querySelectorAll('main .ag-lote-cab .st-pend')].some(x => /acima de 42 h/.test(x.textContent))"

        p = nova()
        p.goto(base + 'agenda.html')
        p.wait_for_function(COM_ETIQUETA, timeout=10000)
        print('1. O grupo da folha')
        g = p.evaluate(GRUPO)
        ok(g is not None and set(g['itens']) == set(NOMES), f'o grupo, com as 4 empresas ({g and list(g["itens"])})')
        if g:
            ok(g['cab'] == ['2 com jornada acima de 42 h'], f'em quantas alguém ainda está acima ({g["cab"]})')
            ok(g['itens'] == {'e1': '! 6 acima de 42 h', 'e2': '', 'e3': '', 'e4': '! 1 acima de 42 h'}, f'quantos de cada, e nada nas outras duas ({g["itens"]})')
            ok(not g['provadas'], 'sem o "Concluir essas"')
        if fotos: p.screenshot(path=str(fotos / 'agenda-jornada-dia.png'))

        print('2. O editor')
        p.evaluate("() => document.querySelector('main [data-taskid=\"e4\"] [data-abrir], main [data-abrir=\"e4\"]').click()")
        p.wait_for_selector('#detOverlay.is-open', timeout=5000)
        p.wait_for_timeout(200)
        e = p.evaluate(FICHA)
        ok(e['t'] == 'No Domínio, o funcionário segue com mais de 42 horas por semana, o limite desde 16/12/2026.' and e['pend'], f'a linha, em amarelo ({e["t"]!r})')
        ok(e['nota'].startswith('Antes de calcular a folha, acerte lá, na mesma data, a jornada nova, as 210 horas no mês e o valor da hora de quem recebe por hora.') and 'Pela leitura de 07/01' in e['nota'], f'o que acertar, e o dia da leitura ({e["nota"]!r})')
        ok(e['links'] == [['Abrir na Escala 6x1\u00a0→', 'dp-jornada.html?empresa=c-e4']], f'o caminho ({e["links"]})')
        if fotos: p.screenshot(path=str(fotos / 'agenda-jornada-ficha.png'))

        print('4. A Escala 6x1 pelo endereço da tarefa')
        p.click('#dProvaWrap a')
        p.wait_for_url('**/dp-jornada.html?empresa=c-e4', timeout=10000)
        p.wait_for_function("() => { const f = document.querySelector('.j6-ov.on, .rg-ov.on, [role=\"dialog\"]'); return document.body.innerText.includes('DELTA (teste) LTDA') && f; }", timeout=10000)
        ok('O que acertar no Domínio' in p.evaluate("() => document.body.innerText"), 'a ficha da empresa, com o que acertar no Domínio')
        p.close()

        print('5. A leitura que falha e a que demora')
        p = nova(antes="window.__mockErroTabela = { dominio_jornadas: 'permission denied for table dominio_jornadas' };")
        p.goto(base + 'agenda.html')
        p.wait_for_selector('main .ag-lote', timeout=10000)
        p.wait_for_timeout(600)
        g = p.evaluate(GRUPO)
        ok(g is not None and not g['cab'] and len(g['itens']) == 4 and not any(g['itens'].values()), f'a que falha: a Agenda como era ({g})')
        p.close()
        p = nova()
        p.route('**/assets/js/jornada-virada.js', lambda rota: rota.fulfill(content_type='text/javascript', body='await new Promise(r => setTimeout(r, 1800));\n' + (pathlib.Path(__file__).resolve().parents[2] / 'assets/js/jornada-virada.js').read_text('utf-8')))
        p.goto(base + 'agenda.html')
        p.wait_for_selector('main .ag-lote', timeout=10000)
        antes = p.evaluate("() => document.querySelectorAll('main .ag-lote-cab .st-pend').length")
        p.wait_for_function(COM_ETIQUETA, timeout=8000)
        ok(antes == 0, 'a que demora não segura a lista, e a etiqueta chega depois')
        p.close()

        print('6. No celular')
        p = nova(390, 844)
        p.goto(base + 'agenda.html')
        p.wait_for_function(COM_ETIQUETA, timeout=10000)
        w = p.evaluate("() => [document.documentElement.scrollWidth, innerWidth]")
        ok(w[0] <= w[1], f'sem rolar de lado ({w})')
        p.close()
        b.close()
    srv.shutdown()
    ok(not erros, f'nenhum erro de JavaScript ({erros[:3]})')
    print('TUDO OK' if not falhas else f'{falhas} FALHA(S)')
    return 1 if falhas else 0

if __name__ == '__main__':
    sys.exit(main())
