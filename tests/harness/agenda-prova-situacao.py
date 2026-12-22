"""A situação fiscal segundo a Receita na Agenda (20/12/2026, assets/js/situacao-prova.js). Sem login e sem banco: o mock
do conferir.py, entrando como a Thalia, com o relógio parado numa terça-feira (22/12/2026), as tarefas da SITUAÇÃO FISCAL
- FEDERAL de novembro e as linhas do receita_empresas inventadas.

    python tests/harness/agenda-prova-situacao.py

Confere:
  1. nas que ficaram pra trás, o grupo da situação fiscal diz quantas estão sem pendências na Receita (verde, com o ✓) e
     quantas têm pendências ou o relatório a conferir (amarelo, sem o ✓); cada tarefa sem pendências tem a etiqueta verde
     "Receita: sem pendências", a com pendências a amarela "Receita: 2 pendências", a do PDF mais novo que a ponte não leu
     "Receita: relatório a conferir", e a sem o relatório nenhuma; a barra do grupo diz "2 de 5" e tem o "Concluir essas 2";
  2. a tarefa da situação fiscal estadual não tem a etiqueta, mesmo com o relatório federal sem pendências;
  3. o editor da com pendências diz quais, em amarelo, com o link do PDF no Drive (em aba nova) e o do perfil da empresa
     em Integrações › Receita; o da sem pendências, em verde, com o ✓; o da sem relatório não diz nada;
  4. "Concluir essas 2": a janela de concluir com as 2 e o porquê já escrito; confirmada, só as duas são concluídas, com
     a linha no histórico; as com pendências ficam, com o aviso amarelo, e sem a prova verde;
  5. a leitura do receita_empresas que falha deixa a Agenda como era, sem a etiqueta e sem erro; a do valor em aberto
     (receita_debitos, 22/12/2026: na etiqueta, no aviso do grupo com a soma e no editor, com o caminho pra relação
     débito por débito) que falha deixa a etiqueta só com as pendências;
  6. no celular, o grupo aberto com os avisos não faz a tela rolar de lado;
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
SF = 'SITUAÇÃO FISCAL - FEDERAL'
PDF = 'https://drive.google.com/file/d/abcdefghijklmnopq/view'

def T(id, titulo, prazo, cli, obrig='o-sit', comp='11/2026', **extra):
    t = {'id': id, 'titulo': titulo, 'setor': 'fiscal', 'responsavel': 'Thalia', 'prazo': prazo, 'status': 'pendente', 'prioridade': 'media',
         'cliente_id': 'c-' + id, 'clientes': {'nome_principal': cli, 'documento': '00000000000000'}, 'origem': 'recorrente', 'obrigacao_id': obrig,
         'competencia_fiscal': comp, 'proposta_id': None, 'hora': None, 'transicao_id': None, 'posicao': 500, 'concluida_em': None, 'concluida_por': None}
    t.update(extra)
    return t

TAREFAS = [
    T('s1', SF, '2026-12-18', 'ALFA (teste) LTDA'),
    T('s2', SF, '2026-12-18', 'BETA (teste) LTDA'),
    T('s3', SF, '2026-12-18', 'GAMA (teste) LTDA'),
    T('s4', SF, '2026-12-18', 'DELTA (teste) LTDA'),
    T('s5', SF, '2026-12-18', 'ÉPSILON (teste) LTDA'),
    # a estadual, da empresa com o relatório federal sem pendências
    T('e1', 'SITUAÇÃO FISCAL - ESTADUAL', '2026-12-17', 'ALFA (teste) LTDA', obrig='o-est', cliente_id='c-s1'),
]
RECEITA = [
    {'id': 'r1', 'cliente_id': 'c-s1', 'pendencias': [], 'situacao_fiscal_em': '2026-12-07', 'situacao_fiscal_pdf_em': '2026-12-07', 'situacao_fiscal_pdf_url': PDF},
    {'id': 'r2', 'cliente_id': 'c-s2', 'pendencias': [], 'situacao_fiscal_em': '2026-12-08', 'situacao_fiscal_pdf_em': '2026-12-08', 'situacao_fiscal_pdf_url': PDF},
    {'id': 'r3', 'cliente_id': 'c-s3', 'pendencias': [{'orgao': 'Receita', 'titulo': 'DCTFWeb não entregue (teste)'}, {'orgao': 'PGFN', 'titulo': 'Inscrição em dívida ativa (teste)'}],
     'situacao_fiscal_em': '2026-12-07', 'situacao_fiscal_pdf_em': '2026-12-07', 'situacao_fiscal_pdf_url': PDF},
    {'id': 'r5', 'cliente_id': 'c-s5', 'pendencias': [], 'situacao_fiscal_em': '2026-11-05', 'situacao_fiscal_pdf_em': '2026-12-07', 'situacao_fiscal_pdf_url': PDF},
]
# a leitura do valor: a do mesmo relatório vale, a do mês anterior não entra
DEBITOS = [{'cliente_id': 'c-s3', 'relatorio_em': '2026-12-07', 'situacao': 'ok', 'em_aberto': '12345.67', 'sem_valor': 1},
           {'cliente_id': 'c-s3', 'relatorio_em': '2026-11-05', 'situacao': 'ok', 'em_aberto': '99000.10', 'sem_valor': 0}]
OBRIG = [
    {'id': 'o-sit', 'nome': SF, 'periodicidade': 'quadrimestral', 'meses_vencimento': [3, 7, 11], 'dia_prazo': 6, 'gatilho_dias_antes': 0, 'ativo': True, 'regimes_aplicaveis': []},
    {'id': 'o-est', 'nome': 'SITUAÇÃO FISCAL - ESTADUAL', 'periodicidade': 'quadrimestral', 'meses_vencimento': [3, 7, 11], 'dia_prazo': 15, 'gatilho_dias_antes': 0, 'ativo': True, 'regimes_aplicaveis': []},
]
SEMEAR = """
(() => {
  window.__mockEmail = 'fiscal@macedoereis.com.br';
  try { localStorage.setItem('mr_agenda_atras', '1'); } catch (e) {}
  const EXTRA = %s, REC = %s, OBR = %s, DEB = %s;
  let db;
  Object.defineProperty(window, '__mockDb', { configurable: true, get() { return db; }, set(v) {
    db = v;
    // só as daqui contam como da Thalia
    v.tarefas = v.tarefas.filter(t => t.responsavel !== 'Thalia').concat(EXTRA.map(t => ({ ...t })));
    v.receita_empresas = REC.map(l => ({ ...l }));
    v.receita_debitos = DEB.map(l => ({ ...l }));
    v.obrigacoes_fiscais = (v.obrigacoes_fiscais || []).concat(OBR.map(o => ({ ...o })));
  } });
})();
""" % (json.dumps(TAREFAS, ensure_ascii=False), json.dumps(RECEITA, ensure_ascii=False), json.dumps(OBRIG, ensure_ascii=False), json.dumps(DEBITOS, ensure_ascii=False))

GRUPOS = """() => [...document.querySelectorAll('#agAtrasLista .ag-lote')].map(x => ({
  tit: x.querySelector('.ag-lote-cab .ag-card-titulo').textContent,
  chip: (x.querySelector('.ag-lote-cab .st-ok') || {}).textContent || '',
  aviso: [...x.querySelectorAll('.ag-lote-cab .st-pend')].map(c => c.textContent).join(' | '),
  avisoTitle: (x.querySelector('.ag-lote-cab .st-pend') || { getAttribute: () => '' }).getAttribute('title') || '',
  barra: (x.querySelector('.ag-lote-prova > span') || {}).textContent || '',
  botao: (x.querySelector('[data-lote-provadas]') || {}).textContent || '',
  botaoAria: (x.querySelector('[data-lote-provadas]') || { getAttribute: () => '' }).getAttribute('aria-label') || '',
  itens: [...x.querySelectorAll('.ag-item')].map(i => ({ id: i.dataset.taskid,
    ok: (i.querySelector('.st-ok') || {}).textContent || '', pend: (i.querySelector('.st-pend') || {}).textContent || '',
    pendTitle: (i.querySelector('.st-pend') || { getAttribute: () => '' }).getAttribute('title') || '' })),
}))"""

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
        def nova(largura=1440, altura=1000, erro_receita=False, erro_valor=False):
            p = b.new_page()
            p.set_viewport_size({'width': largura, 'height': altura})
            p.clock.set_fixed_time(TERCA)
            p.add_init_script(TOUR)
            p.add_init_script(SEMEAR)
            if erro_receita:
                p.add_init_script("window.__mockErroTabela = { receita_empresas: 'permission denied for table receita_empresas' };")
            if erro_valor:
                p.add_init_script("window.__mockErroTabela = { receita_debitos: 'permission denied for table receita_debitos' };")
            p.on('pageerror', lambda e: erros.append(str(e)))
            return p

        p = nova()
        p.goto(base + 'agenda.html')
        p.wait_for_selector('#agAtrasLista .ag-lote', timeout=10000)
        p.wait_for_function("() => document.querySelector('#agAtrasLista .ag-lote-cab .st-ok')", timeout=8000)
        g = p.evaluate(GRUPOS)

        print('1. O grupo da situação fiscal nas que ficaram pra trás')
        grupo = next((x for x in g if {i['id'] for i in x['itens']} == {'s1', 's2', 's3', 's4', 's5'}), None)
        ok(grupo is not None, f'o grupo, com as 5 empresas ({[x["tit"] for x in g]})')
        if grupo:
            ok(grupo['chip'] == '✓ 2 sem pendências na Receita', f'o grupo diz quantas estão sem pendências ({grupo["chip"]!r})')
            ok(grupo['aviso'] == '1 com pendências na Receita | R$ 12.345,67 em aberto | 1 relatório a conferir', f'e, em amarelo, as que pedem atenção, um chip por caso, com a soma do que está em aberto ({grupo["aviso"]!r})')
            ok(grupo['avisoTitle'] == 'Das 5 que faltam, 1 com pendências na Receita, R$ 12.345,67 em aberto e 1 relatório a conferir.', f'com o porquê no título ({grupo["avisoTitle"]!r})')
            it = {i['id']: i for i in grupo['itens']}
            ok(it['s1']['ok'] == '✓ Receita: sem pendências' and it['s2']['ok'] == '✓ Receita: sem pendências', f'as sem pendências têm a etiqueta verde ({it["s1"]}, {it["s2"]})')
            ok(it['s3']['pend'] == 'Receita: 2 pendências, R$ 12.345,67' and not it['s3']['ok'], f'a com pendências, a amarela sem o ✓, com quanto está em aberto ({it["s3"]})')
            ok('DCTFWeb não entregue (teste)' in it['s3']['pendTitle'] and 'PGFN, Inscrição em dívida ativa (teste)' in it['s3']['pendTitle'], f'com as pendências no título ({it["s3"]["pendTitle"]!r})')
            ok(it['s5']['pend'] == 'Receita: relatório a conferir', f'a do PDF mais novo que a ponte não leu ({it["s5"]})')
            ok(not it['s4']['ok'] and not it['s4']['pend'], 'a sem o relatório, nenhuma')
            ok(grupo['barra'] == '✓ 2 de 5 sem pendências na Receita', f'a barra do grupo ({grupo["barra"]!r})')
            ok(grupo['botao'].strip() == 'Concluir essas 2' and grupo['botaoAria'] == 'Concluir as 2 sem pendências na Receita: ' + SF,
               f'o botão de concluir só essas ({grupo["botao"]!r}, {grupo["botaoAria"]!r})')

        print('2. A situação fiscal estadual')
        e1 = p.evaluate("() => { const x = document.querySelector('#agAtrasLista [data-taskid=\"e1\"]'); return x ? { ok: true, chip: !!x.querySelector('.st-ok, .t-prova, .st-pend, .t-pend') } : null; }")
        ok(e1 is not None and not e1['chip'], f'na lista, sem a etiqueta ({e1})')

        print('3. O editor')
        p.click('#agAtrasLista [data-abrir="s3"]', force=True)
        p.wait_for_selector('#detOverlay.is-open #dProvaWrap:not([hidden])', timeout=5000)
        pv = p.evaluate("""() => { const w = document.getElementById('dProvaWrap'); const as = [...w.querySelectorAll('a')];
          return { t: w.childNodes[0].textContent, pend: w.classList.contains('pend'), cor: getComputedStyle(w).color, nota: (w.querySelector('small') || {}).textContent || '',
            links: as.map(a => [a.textContent, a.getAttribute('href'), a.getAttribute('target') || '', a.getAttribute('rel') || '']) }; }""")
        ok(pv['t'] == '2 pendências pelo relatório de situação fiscal de 07/12/2026: Receita, DCTFWeb não entregue (teste) · PGFN, Inscrição em dívida ativa (teste). Em aberto na Receita: R$ 12.345,67, com multa e juros até esse dia, e 1 item sem valor.', f'a linha, com o valor ({pv["t"]!r})')
        ok(pv['pend'], 'em amarelo (a classe pend)')
        ok('A ponte da Receita lê o relatório todo mês, no dia 5' in pv['nota'], f'a nota ({pv["nota"]!r})')
        ok(pv['links'] == [['Abrir o relatório (PDF)', PDF, '_blank', 'noopener noreferrer'], ['Ver débito por débito →', 'fiscal-regularizacao.html?debitos=c-s3', '', '']],
           f'o PDF no Drive, em aba nova, e a relação do que está em aberto ({pv["links"]})')
        p.click('#detClose')
        p.wait_for_selector('#detOverlay:not(.is-open)', state='attached', timeout=5000)
        p.click('#agAtrasLista [data-abrir="s1"]', force=True)
        p.wait_for_selector('#detOverlay.is-open #dProvaWrap:not([hidden])', timeout=5000)
        pv1 = p.evaluate("() => { const w = document.getElementById('dProvaWrap'); return { t: w.childNodes[0].textContent, pend: w.classList.contains('pend') }; }")
        ok(pv1['t'] == '✓ Sem pendências na Receita e na PGFN, pelo relatório de situação fiscal de 07/12/2026.' and not pv1['pend'], f'a sem pendências, verde com o ✓ ({pv1})')
        p.click('#detClose')
        p.wait_for_selector('#detOverlay:not(.is-open)', state='attached', timeout=5000)
        p.click('#agAtrasLista [data-abrir="s5"]', force=True)
        p.wait_for_selector('#detOverlay.is-open #dProvaWrap:not([hidden])', timeout=5000)
        pv5 = p.evaluate("() => { const w = document.getElementById('dProvaWrap'); return { nota: (w.querySelector('small') || {}).textContent || '', a: (w.querySelector('a') || {}).textContent || '' }; }")
        ok(pv5['nota'].startswith('O relatório de 07/12/2026 a ponte não conseguiu ler') and pv5['a'] == 'Abrir o relatório de 07/12 (PDF)', f'a do PDF que a ponte não leu ({pv5})')
        p.click('#detClose')
        p.wait_for_selector('#detOverlay:not(.is-open)', state='attached', timeout=5000)
        p.click('#agAtrasLista [data-abrir="s4"]', force=True)
        p.wait_for_selector('#detOverlay.is-open', timeout=5000)
        p.wait_for_timeout(300)
        ok(p.evaluate("() => document.getElementById('dProvaWrap').hidden"), 'a tarefa sem o relatório: nada')
        p.click('#detClose')
        p.wait_for_selector('#detOverlay:not(.is-open)', state='attached', timeout=5000)

        print('4. Concluir essas 2')
        p.evaluate("""() => { const x = [...document.querySelectorAll('#agAtrasLista .ag-lote')].find(l => l.querySelector('[data-taskid="s1"]')); x.querySelector('[data-lote-provadas]').click(); }""")
        p.wait_for_function("() => document.getElementById('loOverlay').style.display === 'flex'", timeout=5000)
        jan = p.evaluate("() => ({ t: document.getElementById('loTitulo').textContent, obs: document.getElementById('loObs').value, b: document.getElementById('loConfirmar').textContent })")
        ok(jan['t'] == 'Concluir 2 tarefas' and jan['b'] == 'Concluir 2', f'a janela com as 2 ({jan["t"]!r}, {jan["b"]!r})')
        OBS = 'O relatório de situação fiscal não tinha pendências na Receita e na PGFN (o mais recente, de 08/12/2026).'
        ok(jan['obs'] == OBS, f'o porquê já escrito ({jan["obs"]!r})')
        p.click('#loConfirmar')
        p.wait_for_function("() => document.getElementById('loOverlay').style.display === 'none'", timeout=5000)
        st = p.evaluate("""() => Object.fromEntries(window.__mockDb.tarefas.filter(t => /^s\\d$/.test(t.id)).map(t => [t.id, t.status]))""")
        ok(st == {'s1': 'concluida', 's2': 'concluida', 's3': 'pendente', 's4': 'pendente', 's5': 'pendente'}, f'só as duas concluídas ({st})')
        hist = p.evaluate("""() => (window.__mockDb.tarefa_historico || []).filter(h => ['s1','s2'].includes(h.tarefa_id)).map(h => h.descricao)""")
        ok(len(hist) == 2 and all('Tarefa concluída em lote pela Agenda (2 tarefas). ' + OBS == h for h in hist), f'a linha no histórico das duas ({hist})')
        p.wait_for_function("() => [...document.querySelectorAll('#agAtrasLista .ag-lote')].some(x => x.querySelectorAll('.ag-item').length === 3 && x.querySelector('[data-taskid=\"s3\"]'))", timeout=5000)
        g2 = p.evaluate(GRUPOS)
        resto = next((x for x in g2 if {i['id'] for i in x['itens']} == {'s3', 's4', 's5'}), None)
        ok(resto is not None and not resto['chip'] and not resto['barra'] and resto['aviso'] == '1 com pendências na Receita | R$ 12.345,67 em aberto | 1 relatório a conferir',
           f'o grupo fica com as outras três, sem a prova verde e com o aviso amarelo ({resto})')
        p.close()

        print('5. A leitura da Receita que falha')
        p = nova(erro_receita=True)
        p.goto(base + 'agenda.html')
        p.wait_for_selector('#agAtrasLista .ag-lote', timeout=10000)
        p.wait_for_timeout(500)
        sem = p.evaluate("() => ({ chips: document.querySelectorAll('#agAtrasLista .st-ok, #agAtrasLista .t-prova, #agAtrasLista .st-pend, #agAtrasLista .t-pend').length, barra: document.querySelectorAll('.ag-lote-prova').length, itens: document.querySelectorAll('#agAtrasLista .ag-item, #agAtrasLista .ag-card[data-taskid]').length })")
        ok(sem['chips'] == 0 and sem['barra'] == 0 and sem['itens'] >= 6, f'a Agenda como era, sem a etiqueta ({sem})')
        p.close()
        p = nova(erro_valor=True)
        p.goto(base + 'agenda.html')
        p.wait_for_function("() => document.querySelector('#agAtrasLista .ag-lote-cab .st-ok')", timeout=10000)
        gv = next(x for x in p.evaluate(GRUPOS) if any(i['id'] == 's3' for i in x['itens']))
        s3 = next(i for i in gv['itens'] if i['id'] == 's3')
        ok(s3['pend'] == 'Receita: 2 pendências' and gv['aviso'] == '1 com pendências na Receita | 1 relatório a conferir', f'a leitura do valor que falha: a etiqueta só com as pendências ({s3["pend"]!r}, {gv["aviso"]!r})')
        p.close()

        print('6. No celular')
        p = nova(largura=390, altura=800)
        p.goto(base + 'agenda.html')
        p.wait_for_selector('#agAtrasLista .ag-lote-cab .st-pend', timeout=10000)
        p.evaluate("""() => { const x = [...document.querySelectorAll('#agAtrasLista .ag-lote')].find(l => l.querySelector('[data-taskid="s1"]'));
          const bt = x.querySelector('[data-lote-alternar]'); if (bt.getAttribute('aria-expanded') !== 'true') bt.click(); }""")
        p.wait_for_selector('#agAtrasLista .ag-lote-prova', timeout=5000)
        larg = p.evaluate("""() => ({ doc: document.documentElement.scrollWidth, win: window.innerWidth,
          aviso: Math.max(...[...document.querySelectorAll('#agAtrasLista .st-pend')].map(e => e.getBoundingClientRect().right)) })""")
        ok(larg['doc'] <= larg['win'] and larg['aviso'] <= larg['win'] + 0.5, f'a tela não rola de lado com os avisos ({larg})')
        p.close()

        b.close()
    srv.shutdown()
    ok(not erros, f'sem erro de JavaScript ({erros[:3]})')
    print('\nTudo certo.' if not falhas else f'\n{falhas} falha(s).')
    sys.exit(1 if falhas else 0)

if __name__ == '__main__':
    main()
