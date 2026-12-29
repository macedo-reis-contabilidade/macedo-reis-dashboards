"""As notas de serviço do mês na tarefa, na Agenda (23/12/2026, assets/js/nfse-prova.js). Sem login e sem banco: o mock do
conferir.py, entrando como a Thalia, com o relógio parado na terça (22/12/2026), e as tarefas, as notas e as empresas inventadas.

    python tests/harness/agenda-prova-nfse.py [--fotos]

Confere:
  1. nas que ficaram pra trás, o grupo da DEISS diz, sem cor, quantas não têm nenhuma nota no mês e quantas retiveram o ISS; cada
     tarefa diz quantas a empresa emitiu e tomou na competência (sem a cancelada e sem a de outro mês), e a sem a leitura do
     Ambiente Nacional, nada;
  2. a EFD-Reinf que passou do dia da lei mostra o dia da lei, em amarelo, e a retenção federal que ainda não venceu, o que foi
     retido nas notas; a NFS-e de um cliente, no dia, a última nota que ele emitiu, sem o ✓; e, enquanto nenhuma nota do site do
     portal com a chave nova chega, as de dezembro ficam sem a etiqueta, e as de novembro seguem com a delas;
  3. o editor: a linha, a nota e os caminhos pras telas das NFS-e, no mês e na empresa; na Reinf, a linha das notas e a do dia
     da lei, as duas;
  4. nenhum botão de concluir em lote por causa das notas (elas não provam que a tarefa foi feita);
  5. a leitura das notas que falha deixa a Agenda como era; a que demora não segura a lista e chega depois;
  6. no celular, o grupo aberto não faz a tela rolar de lado;
e nenhum erro de JavaScript. Termina com código 1 se alguma checagem falhar.
Pré-requisito: pip install playwright e python -m playwright install chromium
"""
import sys, json, pathlib
sys.dont_write_bytecode = True
try: sys.stdout.reconfigure(encoding='utf-8')
except Exception: pass
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from conferir import montar_site, servir

TERCA = '2026-12-22T10:00:00'
TOUR = "(() => { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).startsWith('mr_tour_') ? 'ok' : g.call(this, k); }; })()"
DEISS = 'DEISS - TRES COROAS'

def T(id, titulo, prazo, cli, comp='11/2026', **extra):
    t = {'id': id, 'titulo': titulo, 'setor': 'fiscal', 'responsavel': 'Thalia', 'prazo': prazo, 'status': 'pendente', 'prioridade': 'media',
         'cliente_id': 'c-' + id, 'clientes': {'nome_principal': cli, 'documento': '00000000000000'}, 'origem': 'recorrente', 'obrigacao_id': 'o-' + titulo[:5],
         'competencia_fiscal': comp, 'proposta_id': None, 'hora': None, 'transicao_id': None, 'posicao': 500, 'concluida_em': None, 'concluida_por': None}
    t.update(extra)
    return t

TAREFAS = [
    T('d1', DEISS, '2026-12-18', 'ALFA (teste) LTDA'),
    T('d2', DEISS, '2026-12-18', 'BETA (teste) LTDA'),
    T('d3', DEISS, '2026-12-18', 'GAMA (teste) LTDA'),
    T('d4', DEISS, '2026-12-18', 'DELTA (teste) LTDA'),
    # a Reinf de novembro: a lei é 15/12, já passou
    T('r1', 'EFD REINF - MENSAL', '2026-12-21', 'ÉPSILON (teste) LTDA'),
    # as retenções de dezembro vencem em 20/01
    T('f1', 'RETENÇÕES FEDERAIS', '2026-12-22', 'ZETA (teste) LTDA', comp='12/2026'),
    T('n1', 'NFS-E ETA (TESTE)', '2026-12-22', 'ETA (teste) LTDA', comp='12/2026'),
]
seq = [0]
def N(cli, tipo, emissao, comp, valor=100, **extra):
    seq[0] += 1
    n = {'id': f'n{seq[0]}', 'cliente_id': 'c-' + cli, 'modelo': 'nfse', 'tipo': tipo, 'status': 'autorizada', 'data_emissao': emissao, 'data_competencia': comp,
         'valor_total': valor, 'iss_retido': None, 'iss_retido_por': 1, 'ret_inss': None, 'ret_irrf': None, 'ret_pcc': None}
    n.update(extra)
    return n
NOTAS = [
    N('d1', 'saida', '2026-11-10', '2026-11-10', 1500), N('d1', 'saida', '2026-12-02', '2026-11-30', 200), N('d1', 'saida', '2026-11-03', '2026-10-31', 999),
    N('d1', 'saida', '2026-11-12', '2026-11-12', 700, status='cancelada'), N('d1', 'entrada', '2026-11-05', '2026-11-05', 80),
    N('d3', 'entrada', '2026-11-20', '2026-11-20', 300, iss_retido=9.25, iss_retido_por=2),
    N('r1', 'entrada', '2026-11-08', '2026-11-08', 180, ret_inss=19.8),
    N('f1', 'entrada', '2026-12-04', '2026-11-30', 1000, ret_irrf=15, ret_pcc=46.5),
    N('n1', 'saida', '2026-11-16', '2026-10-30', 1234.5), N('n1', 'saida', '2026-10-16', '2026-09-30', 900),
    # a primeira do site do portal com a chave nova (de outra empresa): sem ela, as de dezembro ficam sem a etiqueta (o 2b)
    N('x9', 'entrada', '2026-12-10', '2026-12-10', 50, serie='70000', criado_em='2026-12-22T10:20:00Z'),
]
# a DELTA não tem a procuração da NFS-e: sem leitura
LEITURAS = [{'cliente_id': 'c-' + c, 'situacao': 'ok', 'via': 'escritorio', 'lido_em': '2026-12-22T10:20:00Z'} for c in ('d1', 'd2', 'd3', 'r1', 'f1', 'n1')] + \
           [{'cliente_id': 'c-d4', 'situacao': 'sem_procuracao', 'via': None, 'lido_em': None}]
CLIENTES = [{'id': 'c-r1', 'nome_principal': 'ÉPSILON (teste) LTDA', 'regime_tributario': 'Simples Nacional'}, {'id': 'c-f1', 'nome_principal': 'ZETA (teste) LTDA', 'regime_tributario': 'Lucro Presumido'}]
SEMEAR = """
(() => {
  window.__mockEmail = 'fiscal@macedoereis.com.br';
  try { localStorage.setItem('mr_agenda_atras', '1'); } catch (e) {}
  const EXTRA = %s, NOTAS = %s, LEI = %s, CLI = %s;
  let db;
  Object.defineProperty(window, '__mockDb', { configurable: true, get() { return db; }, set(v) {
    db = v;
    // só as daqui contam como da Thalia
    v.tarefas = v.tarefas.filter(t => t.responsavel !== 'Thalia').concat(EXTRA.map(t => ({ ...t })));
    v.nf_documentos = NOTAS.filter(l => !(window.__semPortal && l.serie === '70000')).map(l => ({ ...l }));
    v.nfse_empresas = LEI.map(l => ({ ...l }));
    v.clientes = (v.clientes || []).concat(CLI.map(l => ({ ...l })));
  } });
})();
""" % tuple(json.dumps(x, ensure_ascii=False) for x in (TAREFAS, NOTAS, LEITURAS, CLIENTES))

GRUPOS = """() => [...document.querySelectorAll('#agAtrasLista .ag-lote')].map(x => ({
  chips: [...x.querySelectorAll('.ag-lote-cab .t-cobrar')].map(c => c.textContent), pend: x.querySelectorAll('.ag-lote-cab .st-pend, .ag-lote-cab .st-ok').length,
  provadas: !!x.querySelector('[data-lote-provadas]'),
  itens: Object.fromEntries([...x.querySelectorAll('.ag-item')].map(i => [i.dataset.taskid, [...i.querySelectorAll('.t-cobrar')].map(c => c.textContent).join('|')])),
}))"""
# a etiqueta de uma tarefa, onde quer que ela esteja na tela (a lista das atrasadas, o dia, o "Comece por aqui")
ETIQUETA = """id => { const x = document.querySelector('main [data-taskid="' + id + '"]'); if (!x) return null;
  const c = x.querySelector('.t-cobrar, .st-pend, .t-pend, .st-ok, .t-prova'); return c ? { t: c.textContent, neutra: c.classList.contains('t-cobrar'), titulo: c.getAttribute('title') || '' } : { t: '' }; }"""
FICHA = """() => { const w = document.getElementById('dProvaWrap'); const l = document.getElementById('dLegal') || {};
  return { t: w.hidden ? null : w.childNodes[0].textContent, neutra: w.classList.contains('cobrar') && !w.classList.contains('pend'), nota: (w.querySelector('small') || {}).textContent || '',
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
        def nova(largura=1440, altura=1000, antes=''):
            p = b.new_page()
            p.set_viewport_size({'width': largura, 'height': altura})
            p.clock.set_fixed_time(TERCA)
            p.add_init_script(TOUR)
            p.add_init_script(SEMEAR)
            if antes: p.add_init_script(antes)
            p.on('pageerror', lambda e: erros.append(str(e)))
            return p
        def abrir(p, id):
            p.evaluate("id => document.querySelector('main [data-taskid=\"' + id + '\"] [data-abrir], main [data-abrir=\"' + id + '\"]').click()", id)
            p.wait_for_selector('#detOverlay.is-open', timeout=5000)
            p.wait_for_timeout(200)
            f = p.evaluate(FICHA)
            return f
        def fechar(p):
            p.click('#detClose')
            p.wait_for_selector('#detOverlay:not(.is-open)', state='attached', timeout=5000)

        p = nova()
        p.goto(base + 'agenda.html')
        p.wait_for_function("() => document.querySelector('#agAtrasLista .ag-lote-cab .t-cobrar')", timeout=10000)
        print('1. O grupo da DEISS')
        g = next((x for x in p.evaluate(GRUPOS) if set(x['itens']) == {'d1', 'd2', 'd3', 'd4'}), None)
        ok(g is not None, 'o grupo, com as 4 empresas')
        if g:
            ok(g['chips'] == ['1 sem nenhuma nota no mês', '1 com ISS retido'], f'diz quantas não têm nota e quantas retiveram o ISS, sem cor ({g["chips"]})')
            ok(g['itens'] == {'d1': 'NFS-e: 2 emitidas · 1 tomada', 'd2': 'NFS-e: nenhuma no mês', 'd3': 'NFS-e: 1 tomada · ISS retido R$ 9,25', 'd4': ''},
               f'cada uma com a conta da competência (sem a cancelada e a de outubro), e a sem a leitura, nada ({g["itens"]})')
            ok(not g['provadas'] and g['pend'] == 0, 'sem o "Concluir essas" e sem aviso: a conta das notas não prova que a DEISS foi feita')
        d1 = p.evaluate(ETIQUETA, 'd1')
        ok(d1['titulo'].startswith('Notas de serviço de novembro de 2026: 2 emitidas (R$ 1.700,00) e 1 tomada (R$ 80,00), pela leitura do Ambiente Nacional de 22/12/2026.')
           and d1['titulo'].endswith('e a cancelada não conta.'), f'a conta inteira no título ({d1["titulo"]!r})')

        print('2. A Reinf, as retenções e a NFS-e de um cliente')
        r1, f1, n1 = (p.evaluate(ETIQUETA, x) for x in ('r1', 'f1', 'n1'))
        ok(r1 is not None and not r1['neutra'] and '15/12' in r1['t'], f'a Reinf que passou do dia da lei mostra o dia da lei ({r1})')
        ok(f1 is not None and f1['neutra'] and f1['t'] == 'Retido nas notas: IR R$ 15,00 · PIS, Cofins e CSLL R$ 46,50', f'a retenção de dezembro, o que foi retido nas notas emitidas no mês ({f1})')
        ok(n1 is not None and n1['neutra'] and n1['t'] == 'Última nota: 16/11 (comp. 10/2026)', f'a NFS-e do cliente, a última que ele emitiu, sem o ✓ ({n1})')
        if fotos: p.screenshot(path=str(fotos / 'agenda-notas-dia.png'), full_page=True)

        print('2b. Sem nenhuma nota do site do portal com a chave nova (de 08/12/2026 a 04/01/2027)')
        q = nova(antes="window.__semPortal = 1;")
        q.goto(base + 'agenda.html')
        q.wait_for_function("() => document.querySelector('#agAtrasLista .ag-lote-cab .t-cobrar')", timeout=10000)
        d1q, f1q, n1q = (q.evaluate(ETIQUETA, x) for x in ('d1', 'f1', 'n1'))
        ok(f1q == {'t': ''} and n1q == {'t': ''}, f'as de dezembro ficam sem a etiqueta: a de emitir a nota não diz qual foi a última ({f1q}, {n1q})')
        ok(d1q['t'] == 'NFS-e: 2 emitidas · 1 tomada', f'e a de novembro segue com a dela ({d1q["t"]!r})')
        q.close()

        print('3. O editor')
        e = abrir(p, 'd1')
        ok(e['t'] == 'Notas de serviço de novembro de 2026: 2 emitidas (R$ 1.700,00) e 1 tomada (R$ 80,00), pela leitura do Ambiente Nacional de 22/12/2026.' and e['neutra'], f'a linha, sem cor ({e["t"]!r})')
        ok(e['nota'].startswith('A nota que a prefeitura não mandou pro Ambiente Nacional não aparece aqui'), f'a nota ({e["nota"]!r})')
        ok(e['links'] == [['Ver as emitidas →', 'fiscal-nfse-prestadas.html?competencia=2026-11&empresa=c-d1'], ['Ver as tomadas →', 'fiscal-nfse-tomadas.html?competencia=2026-11&empresa=c-d1']],
           f'os caminhos, no mês e na empresa ({e["links"]})')
        if fotos: p.screenshot(path=str(fotos / 'agenda-notas-ficha.png'))
        fechar(p)
        e = abrir(p, 'd4')
        ok(e['t'] is None, f'a sem a leitura do Ambiente Nacional: nada ({e})')
        fechar(p)
        e = abrir(p, 'r1')
        ok(e['t'] == 'A empresa reteve R$ 19,80 de INSS em 1 nota tomada, emitida em novembro de 2026, pela leitura do Ambiente Nacional de 22/12/2026.', f'a Reinf, com a linha das notas ({e["t"]!r})')
        ok('aluguel, lucros e outros pagamentos não aparecem aqui' in e['nota'], 'e o que não vem das notas')
        ok('15/12/2026' in p.evaluate("() => document.getElementById('detOverlay').innerText"), 'junto com a do dia da lei, embaixo do prazo')
        fechar(p)
        p.close()

        print('5. A leitura que falha e a que demora')
        p = nova(antes="window.__mockErroTabela = { nf_documentos: 'permission denied for table nf_documentos' };")
        p.goto(base + 'agenda.html')
        p.wait_for_selector('#agAtrasLista .ag-lote', timeout=10000)
        p.wait_for_timeout(500)
        s = p.evaluate("() => ({ neutras: document.querySelectorAll('main .t-cobrar').length, itens: document.querySelectorAll('#agAtrasLista .ag-item').length })")
        ok(s['neutras'] == 0 and s['itens'] == 4, f'a que falha: a Agenda como era ({s})')
        p.close()
        # o atraso só da leitura das notas: a lista aparece antes, sem elas, e as etiquetas chegam depois
        p = nova()
        p.route('**/assets/js/nfse-prova.js', lambda rota: rota.fulfill(content_type='text/javascript', body=(pathlib.Path(__file__).resolve().parents[2] / 'assets/js/nfse-prova.js').read_text('utf-8')
                .replace('export async function carregarProvasNfse(supabase, tarefas) {', 'export async function carregarProvasNfse(supabase, tarefas) {\n  await new Promise(r => setTimeout(r, 1800));')))
        p.goto(base + 'agenda.html')
        p.wait_for_selector('#agAtrasLista .ag-lote', timeout=10000)
        antes = p.evaluate("() => document.querySelectorAll('main .t-cobrar').length")
        p.wait_for_function("() => document.querySelector('#agAtrasLista .ag-lote-cab .t-cobrar')", timeout=8000)
        ok(antes == 0, 'a que demora não segura a lista, e as etiquetas chegam depois')
        p.close()

        print('6. No celular')
        p = nova(390, 844)
        p.goto(base + 'agenda.html')
        p.wait_for_function("() => document.querySelector('#agAtrasLista .ag-lote-cab .t-cobrar')", timeout=10000)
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
