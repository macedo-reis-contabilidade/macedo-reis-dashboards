"""A dica do "Faturar" na Agenda (22/12/2026, assets/js/faturar-dica.js). Sem login e sem banco: o mock do conferir.py, entrando
como o Samuel, com o relógio parado numa terça-feira (22/12/2026), as tarefas, a fila e as vendas inventadas.

    python tests/harness/agenda-faturar.py [--fotos]

Confere:
  1. o grupo "Faturar" diz quanto há a lançar ("R$ 190,00 a lançar em 2") e quantas saem sem cobrança à parte, com a barra e o
     "Concluir essas 2"; cada tarefa tem a dica dela: quanto cobrar e o vencimento do próximo boleto, pelo preço da própria
     empresa, ou o das outras; sem cobrança à parte (a que nunca teve venda); a primeira vez; e a empresa que não está no Conta
     Azul fica sem dica nenhuma;
  2. o editor: a conta inteira e de onde veio (sem cor de aviso) e, na sem cobrança, quanto daria e o link da Carteira;
  3. "Concluir essas 2": só as sem cobrança são concluídas, com a linha no histórico; as outras ficam;
  4. a leitura lenta não segura a lista: ela aparece antes, e a dica chega depois;
  5. com outro login (as vendas só os sócios leem), a Agenda não tem dica; e a leitura que falha deixa a Agenda como era;
  6. no celular, a lista com as dicas não rola de lado;
  7. o grupo diz quantas empresas há nele e, com a mesma empresa duas vezes, quantas tarefas;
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
FOTOS = '--fotos' in sys.argv
TOUR = "(() => { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).startsWith('mr_tour_') ? 'ok' : g.call(this, k); }; })()"

EMPRESAS = [('alfa', 'PADARIA ALFA (TESTE) LTDA'), ('beta', 'MOVEIS BETA (TESTE) LTDA'), ('gama', 'OFICINA GAMA (TESTE) LTDA'), ('delta', 'FLORES DELTA (TESTE) LTDA'),
            ('eps', 'TECIDOS EPSILON (TESTE) LTDA'), ('zeta', 'LAVANDERIA ZETA (TESTE) LTDA')]
NOME = dict(EMPRESAS)
def T(id, servico, emp, **extra):
    t = {'id': id, 'titulo': 'Faturar: ' + servico + ' — ' + NOME[emp], 'setor': 'financeiro', 'responsavel': 'Samuel', 'prazo': '2026-12-22', 'status': 'pendente', 'prioridade': 'media',
         'cliente_id': 'c-' + emp, 'clientes': {'nome_principal': NOME[emp], 'documento': '00000000000000'}, 'origem': 'faturamento', 'faturavel_de': 'o-' + id, 'competencia_fiscal': None,
         'proposta_id': None, 'hora': None, 'transicao_id': None, 'posicao': 500, 'concluida_em': None, 'concluida_por': None, 'descricao': 'Serviço avulso concluído (teste).'}
    t.update(extra)
    return t
TAREFAS = [
    T('f1', '3 EMISSÕES DE NOTAS FISCAIS', 'alfa'), T('f2', '2 EMISSÕES DE NOTAS FISCAIS', 'beta'), T('f3', '1 EMISSÃO DE NOTA FISCAL', 'gama'), T('f4', '4 EMISSÕES DE NOTAS FISCAIS', 'delta'),
    T('f5', '1 EMISSÃO DE NOTA FISCAL', 'eps'), T('f6', '1 EMISSÃO DE NOTA FISCAL', 'zeta'),
]
seq = 0
def item(emp, servico, dia):
    global seq; seq += 1
    return {'id': f'q{seq}', 'cliente_id': 'c-' + emp, 'descricao': servico, 'status': 'lancado', 'executado_em': dia, 'criado_em': dia + 'T12:00:00+00:00', 'atualizado_em': dia + 'T13:00:00+00:00'}
def venda(emp, total, dia, cat='SERVIÇOS EXTRAS', venc='2027-01-11'):
    global seq; seq += 1
    return {'id': f'v{seq}', 'natureza': 'receita', 'fornecedor_cliente_id': 'p-' + emp, 'fornecedor_cliente_nome': NOME[emp], 'total': total, 'status': 'PENDING', 'data_criacao': dia + 'T09:00:00+00:00',
            'data_vencimento': venc, 'categorias': [{'id': 'k', 'nome': cat}]}
N = lambda k: f'{k} EMISSÃO DE NOTA FISCAL' if k == 1 else f'{k} EMISSÕES DE NOTAS FISCAIS'
FILA = [item('alfa', N(1), '2026-12-01'), item('alfa', N(2), '2026-12-10'), item('beta', N(2), '2026-12-03'), item('gama', N(1), '2026-12-02'), item('gama', N(1), '2026-12-08'),
        item('gama', N(2), '2026-12-15'), item('delta', N(3), '2026-12-09'), item('zeta', N(1), '2026-12-09')]
PARCELAS = [venda('alfa', 40, '2026-12-01'), venda('alfa', 80, '2026-12-10'), venda('beta', 70, '2026-12-03'),
            # as mensalidades: por elas se acha quem nunca teve venda avulsa
            venda('gama', 500, '2026-08-01', 'HONORÁRIOS MENSAIS', '2026-12-10'), venda('delta', 600, '2026-08-01', 'HONORÁRIOS MENSAIS', '2026-12-10')]
BANCO = {
    'clientes': [{'id': 'c-' + k, 'nome_principal': n, 'nome_fantasia': None, 'documento': f'{i + 1:014d}', 'status': 'ativo'} for i, (k, n) in enumerate(EMPRESAS)],
    'faturaveis': FILA, 'ca_parcelas': PARCELAS, 'ca_vendas_lancadas': [],
    'carteira_info': [{'cliente_id': 'c-' + k, 'entrada': '2025-01-01', 'saida': None} for k, _ in EMPRESAS],
    'cobrancas_config': [{'id': 'g1', 'cliente_id': 'c-alfa', 'dia_vencimento': 10, 'ativo': True}, {'id': 'g2', 'cliente_id': 'c-beta', 'dia_vencimento': 15, 'ativo': True}],
    'cobrancas_mensais': [{'id': 'b1', 'cliente_id': 'c-alfa', 'competencia': '2026-11', 'vencimento': '2026-12-10', 'status': 'enviado'},
                          {'id': 'b2', 'cliente_id': 'c-beta', 'competencia': '2026-11', 'vencimento': '2026-12-15', 'status': 'enviado'}],
}
SEMEAR = lambda tarefas: """
(() => {
  const EXTRA = %s, BANCO = %s;
  let db;
  Object.defineProperty(window, '__mockDb', { configurable: true, get() { return db; }, set(v) {
    db = v;
    v.tarefas = v.tarefas.filter(t => t.responsavel !== 'Samuel').concat(EXTRA.map(t => ({ ...t })));
    v.rotinas = [];
    for (const [t, ls] of Object.entries(BANCO)) v[t] = ls.map(l => ({ ...l }));
  } });
})();
""" % (json.dumps(tarefas, ensure_ascii=False), json.dumps(BANCO, ensure_ascii=False))

GRUPO = """() => {
  const x = document.querySelector('[data-lote] [data-taskid="f1"]')?.closest('[data-lote]');
  if (!x) return null;
  const t = s => (x.querySelector(s) || {}).textContent || '';
  return { cobrar: t('.ag-foco-tags .t-cobrar') || t('.ag-lote-cab .t-cobrar'), sem: t('.ag-foco-tags .t-prova') || t('.ag-lote-cab .st-ok'),
    botao: t('[data-lote-provadas]').trim(), aria: (x.querySelector('[data-lote-provadas]') || { getAttribute: () => '' }).getAttribute('aria-label') || '',
    itens: Object.fromEntries([...x.querySelectorAll('.ag-item')].map(i => [i.dataset.taskid, [...i.querySelectorAll('.ag-chip.t-cobrar, .ag-chip.st-ok, .ag-chip.st-pend')].map(c => c.textContent).join('|')])) };
}"""

falhas = 0
def ok(cond, msg):
    global falhas
    print(('  ✓ ' if cond else '  ✗ ') + msg)
    if not cond: falhas += 1

def main():
    from playwright.sync_api import sync_playwright
    montar_site()
    srv, porta = servir(); base = f'http://127.0.0.1:{porta}/'
    erros = []
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        def nova(largura=1440, altura=1000, antes='', escala=1, tema=None, tarefas=TAREFAS):
            p = b.new_page(device_scale_factor=escala)
            p.set_viewport_size({'width': largura, 'height': altura})
            p.clock.set_fixed_time(TERCA)
            p.add_init_script(TOUR)
            if tema: p.add_init_script(f"try {{ localStorage.setItem('mr_tema', '{tema}'); }} catch (e) {{}}")
            p.add_init_script(SEMEAR(tarefas))
            if antes: p.add_init_script(antes)
            p.on('pageerror', lambda e: erros.append(str(e)))
            return p
        ESPERA = "() => { const c = document.querySelector('[data-taskid=\"f1\"] .t-cobrar'); return c && c.textContent.includes('R$'); }"

        p = nova()
        p.goto(base + 'agenda.html')
        p.wait_for_selector('[data-taskid="f1"]', timeout=10000)
        p.wait_for_function(ESPERA, timeout=8000)

        print('1. O grupo e as dicas')
        g = p.evaluate(GRUPO)
        ok(g and g['cobrar'] == 'R$ 190,00 a lançar em 2', f'quanto há a lançar ({g and g["cobrar"]!r})')
        ok(g and g['sem'] == '✓ 2 sem cobrança à parte', f'quantas saem sem cobrança ({g and g["sem"]!r})')
        ok(g and g['botao'] == 'Concluir as 2 sem cobrança à parte' or g and g['botao'] == 'Concluir essas 2', f'o botão ({g and g["botao"]!r}, {g and g["aria"]!r})')
        it = g['itens'] if g else {}
        ok(it.get('f1') == 'cobrar R$ 120,00 · vence 11/01', f'a que paga cada nota: a conta e o vencimento do próximo boleto, no dia útil ({it.get("f1")!r})')
        ok(it.get('f2') == 'cobrar R$ 70,00 · vence 15/01', f'pelo preço da própria empresa ({it.get("f2")!r})')
        ok(it.get('f3') == '✓ sem cobrança à parte' and it.get('f4') == '✓ sem cobrança à parte', f'as que nunca tiveram venda ({it.get("f3")!r}, {it.get("f4")!r})')
        ok(it.get('f5') == 'primeira vez · R$ 40,00', f'a primeira vez, com o preço das outras ({it.get("f5")!r})')
        ok(it.get('f6') == '', f'a que não está no Conta Azul: nada ({it.get("f6")!r})')
        if FOTOS:
            pathlib.Path('.harness/fotos').mkdir(parents=True, exist_ok=True)
            for tema in ('escuro', 'claro'):
                q = nova(escala=2, tema=tema); q.goto(base + 'agenda.html'); q.wait_for_function(ESPERA, timeout=8000)
                q.add_style_tag(content='.as-raiz, .mr-tour-btn { display:none !important; }')
                q.wait_for_timeout(500); q.screenshot(path=f'.harness/fotos/agenda-faturar-{tema}.png'); q.close()

        print('2. O editor')
        def editor(id):
            p.evaluate(f"() => document.querySelector('[data-abrir=\"{id}\"]') ? document.querySelector('[data-abrir=\"{id}\"]').click() : document.querySelector('[data-taskid=\"{id}\"] .ag-card-titulo').click()")
            p.wait_for_selector('#detOverlay.is-open', timeout=5000)
            p.wait_for_timeout(250)
            r = p.evaluate("() => { const w = document.getElementById('dProvaWrap'), a = w.querySelector('a'); return { oculto: w.hidden, t: w.childNodes[0] ? w.childNodes[0].textContent : '', nota: (w.querySelector('small') || {}).textContent || '', cls: w.className, href: a && a.getAttribute('href') }; }")
            p.click('#detClose'); p.wait_for_selector('#detOverlay:not(.is-open)', state='attached', timeout=5000)
            return r
        e = editor('f1')
        ok(e['t'] == 'Cobrar R$ 120,00: 3 notas a R$ 40,00, o preço que a empresa vem pagando, com vencimento em 11/01/2027, o do próximo boleto.', f'a conta inteira ({e["t"]!r})')
        ok(e['nota'] == 'As últimas 2 vezes foram cobradas no Conta Azul.' and 'cobrar' in e['cls'].split() and 'pend' not in e['cls'].split(), f'de onde veio, sem a cor de aviso ({e["nota"]!r}, {e["cls"]!r})')
        e = editor('f4')
        ok(e['t'] == '✓ Sem cobrança à parte: a última vez saiu sem venda no Conta Azul.', f'a sem cobrança ({e["t"]!r})')
        ok(e['nota'].startswith('Pelo preço das outras, seriam R$ 160,00.') and e['href'] == 'comercial-precificacao.html?aba=carteira', f'quanto daria, e o honorário na Carteira ({e["nota"]!r}, {e["href"]})')
        ok(editor('f6')['oculto'], 'a que não está no Conta Azul: nada no editor')

        print('3. Concluir as sem cobrança')
        p.evaluate("() => document.querySelector('[data-lote-provadas]').click()")
        p.wait_for_function("() => document.getElementById('loOverlay').style.display === 'flex'", timeout=5000)
        jan = p.evaluate("() => ({ t: document.getElementById('loTitulo').textContent, obs: document.getElementById('loObs').value })")
        ok(jan['t'] == 'Concluir 2 tarefas' and jan['obs'] == 'Sem cobrança à parte, como as anteriores.', f'a janela com as 2 e o porquê ({jan})')
        p.click('#loConfirmar')
        p.wait_for_function("() => document.getElementById('loOverlay').style.display === 'none'", timeout=5000)
        st = p.evaluate("() => Object.fromEntries(window.__mockDb.tarefas.filter(t => /^f\\d$/.test(t.id)).map(t => [t.id, t.status]))")
        ok([k for k, v in st.items() if v == 'concluida'] == ['f3', 'f4'], f'só as duas ({st})')
        hist = p.evaluate("() => (window.__mockDb.tarefa_historico || []).filter(h => ['f3','f4'].includes(h.tarefa_id)).map(h => h.descricao)")
        ok(len(hist) == 2 and all('Sem cobrança à parte, como as anteriores.' in h for h in hist), f'a linha no histórico ({hist})')
        p.wait_for_function("() => document.querySelectorAll('.ag-item[data-taskid^=\"f\"]').length === 4 || !document.querySelector('[data-lote-provadas]')", timeout=8000)
        g = p.evaluate(GRUPO)
        ok(g and g['cobrar'] == 'R$ 190,00 a lançar em 2' and not g['botao'], f'o grupo fica com as que faltam lançar ({g and g["cobrar"]!r}, {g and g["botao"]!r})')
        p.close()

        print('4. A leitura lenta')
        # cada consulta demora 450 ms: o histórico da dica são três passos, e a lista não espera por ela
        p = nova(antes="window.__mockDelay = 450;")
        p.goto(base + 'agenda.html')
        p.wait_for_selector('[data-taskid="f1"]', timeout=15000)
        antes = p.evaluate("() => !!document.querySelector('[data-taskid=\"f1\"] .t-cobrar')")
        ok(not antes, 'a lista aparece antes da dica')
        p.wait_for_function(ESPERA, timeout=10000)
        ok(True, 'e a dica chega depois, sozinha')
        p.close()

        print('5. Outro login e a leitura que falha')
        p = nova(antes="window.__mockEmail = 'fiscal@macedoereis.com.br'; try { localStorage.setItem('ag_filtros::fiscal@macedoereis.com.br', JSON.stringify({ setor: '', resp: 'Samuel' })); } catch (e) {}")
        p.goto(base + 'agenda.html'); p.wait_for_selector('[data-taskid="f1"]', timeout=10000); p.wait_for_timeout(1200)
        n = p.evaluate("() => document.querySelectorAll('.t-cobrar, [data-lote-provadas]').length")
        ok(n == 0, f'com o login de quem não lê o Conta Azul, sem dica ({n})')
        p.close()
        p = nova(antes="window.__mockErroTabela = { ca_parcelas: 'permission denied for table ca_parcelas' };")
        p.goto(base + 'agenda.html'); p.wait_for_selector('[data-taskid="f1"]', timeout=10000); p.wait_for_timeout(1200)
        n = p.evaluate("() => ({ dicas: document.querySelectorAll('.t-cobrar, [data-lote-provadas]').length, itens: document.querySelectorAll('.ag-item[data-taskid^=\"f\"]').length })")
        ok(n['dicas'] == 0 and n['itens'] == 6, f'a leitura que falha: a Agenda como era ({n})')
        p.close()

        print('6. No celular')
        p = nova(largura=390, altura=800)
        p.goto(base + 'agenda.html'); p.wait_for_function(ESPERA, timeout=10000)
        larg = p.evaluate("() => ({ doc: document.documentElement.scrollWidth, win: window.innerWidth, chips: Math.max(...[...document.querySelectorAll('.t-cobrar')].map(c => c.getBoundingClientRect().right)) })")
        ok(larg['doc'] <= larg['win'] and larg['chips'] <= larg['win'], f'sem rolar de lado ({larg})')
        if FOTOS: p.screenshot(path='.harness/fotos/agenda-faturar-celular.png')
        p.close()

        print('7. Quantas empresas no grupo')
        QUANTAS = "() => { const x = document.querySelector('[data-lote] [data-taskid=\"f1\"]').closest('[data-lote]'); return (x.querySelector('.ag-foco-l2') || x.querySelector('.ag-tag')).textContent.trim(); }"
        for tarefas, quer in ((TAREFAS, '6 empresas'), (TAREFAS + [T('f7', '1 RECÁLCULO DE INSS', 'alfa')], '7 tarefas')):
            p = nova(tarefas=tarefas); p.goto(base + 'agenda.html'); p.wait_for_selector('[data-taskid="f1"]', timeout=10000)
            q = p.evaluate(QUANTAS); ok(q == quer, f'{len(tarefas)} tarefas de {len({x["cliente_id"] for x in tarefas})} empresas: {quer!r} ({q!r})'); p.close()
        b.close()
    srv.shutdown()
    ok(not erros, f'sem erro de JavaScript ({erros[:3]})')
    print('\nTudo certo.' if not falhas else f'\n{falhas} falha(s).')
    sys.exit(1 if falhas else 0)

if __name__ == '__main__':
    main()
