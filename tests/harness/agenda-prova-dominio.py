"""O pró-labore e a folha segundo o Domínio na Agenda (20 e 23/12/2026, assets/js/dominio-prova.js). Sem login e sem banco: o mock do
conferir.py, entrando como a Vitória, com o relógio parado numa terça-feira (22/12/2026), as tarefas e as linhas do
dominio_mensal inventadas.

    python tests/harness/agenda-prova-dominio.py [--fotos]

Confere:
  1. nas que ficaram pra trás, o grupo do pró-labore diz quantas estão calculadas no Domínio, e cada uma dessas tem a
     etiqueta verde "Domínio: pró-labore calculado" (a da empresa sem o cálculo e a sem linha no Domínio, não); a barra
     do grupo diz "2 de 4" e tem o "Concluir essas 2";
  2. a tarefa avulsa que fala do pró-labore não tem a etiqueta, mesmo com o cálculo no Domínio;
  3. o editor diz "O pró-labore de novembro de 2026 está calculado no Domínio (2 sócios), pela leitura da ponte de
     17/12/2026.", a nota do eSocial e da guia e o link do perfil da empresa em Integrações › Domínio; o da tarefa sem o
     cálculo não diz nada;
  4. "Concluir essas 2": a janela de concluir com as 2 e o porquê já escrito; confirmada, só as duas são concluídas, com a
     linha no histórico; as outras ficam, e o grupo deixa de dizer que tem calculadas;
  5. o grupo em que todas estão calculadas: sem a barra, e o concluir do grupo já vem com o porquê;
  6. a leitura do dominio_mensal que falha deixa a Agenda como era, sem a etiqueta e sem erro;
  7. no celular, o grupo aberto com a barra não faz a tela rolar de lado;
  8. a folha (no dia do prazo dela, 07/01/2027): a calculada, verde; a pela metade, "folha começada", sem cor e sem o ✓; a
     calculada com alguém acima das 42 horas, amarela, pra conferir antes; a sem cálculo, nada; o grupo, o editor de cada
     uma, a janela de concluir com o que a prova não mostra e a seção "Parecem prontas";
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
PL = 'CÁLCULO PRÓ LABORE, ENVIO ESOCIAL E EMISSÃO GUIA'

def T(id, titulo, prazo, cli, origem='recorrente', comp='11/2026', **extra):
    t = {'id': id, 'titulo': titulo, 'setor': 'dp', 'responsavel': 'Vitória', 'prazo': prazo, 'status': 'pendente', 'prioridade': 'media',
         'cliente_id': 'c-' + id, 'clientes': {'nome_principal': cli, 'documento': '00000000000000'}, 'origem': origem, 'competencia_fiscal': comp,
         'proposta_id': None, 'hora': None, 'transicao_id': None, 'posicao': 500, 'concluida_em': None, 'concluida_por': None}
    t.update(extra)
    return t

TAREFAS = [
    T('p1', PL, '2026-12-11', 'ALFA (teste) LTDA'),
    T('p2', PL, '2026-12-11', 'BETA (teste) LTDA'),
    T('p3', PL, '2026-12-11', 'GAMA (teste) LTDA'),
    T('p4', PL, '2026-12-11', 'DELTA (teste) LTDA'),
    # outro grupo, todas calculadas (o prazo de outubro, a competência de outubro)
    T('q1', PL, '2026-11-13', 'ALFA (teste) LTDA', comp='10/2026', prioridade='alta', cliente_id='c-p1'),
    T('q2', PL, '2026-11-13', 'BETA (teste) LTDA', comp='10/2026', prioridade='alta', cliente_id='c-p2'),
    # a avulsa que fala do pró-labore, da empresa com o cálculo
    T('a1', 'Pró-labore: ajustar o valor do sócio (teste)', '2026-12-18', 'ALFA (teste) LTDA', origem='avulsa', cliente_id='c-p1'),
]
DOMINIO = [
    {'codigo': 101, 'cliente_id': 'c-p1', 'competencia': '2026-11', 'pro_labore': 2, 'atualizado_em': '2026-12-17T10:20:00Z'},
    {'codigo': 102, 'cliente_id': 'c-p2', 'competencia': '2026-11', 'pro_labore': 1, 'atualizado_em': '2026-12-17T10:20:00Z'},
    {'codigo': 103, 'cliente_id': 'c-p3', 'competencia': '2026-11', 'pro_labore': 0, 'atualizado_em': '2026-12-17T10:20:00Z'},
    {'codigo': 101, 'cliente_id': 'c-p1', 'competencia': '2026-10', 'pro_labore': 2, 'atualizado_em': '2026-12-17T10:20:00Z'},
    {'codigo': 102, 'cliente_id': 'c-p2', 'competencia': '2026-10', 'pro_labore': 1, 'atualizado_em': '2026-12-17T10:20:00Z'},
]
SEMEAR = """
(() => {
  window.__mockEmail = 'rh@macedoereis.com.br';
  try { localStorage.setItem('mr_agenda_atras', '1'); } catch (e) {}
  const EXTRA = %s, DOM = %s;
  let db;
  Object.defineProperty(window, '__mockDb', { configurable: true, get() { return db; }, set(v) {
    db = v;
    // só as daqui contam como da Vitória
    v.tarefas = v.tarefas.filter(t => t.responsavel !== 'Vitória').concat(EXTRA.map(t => ({ ...t })));
    v.dominio_mensal = DOM.map(l => ({ ...l }));
  } });
})();
""" % (json.dumps(TAREFAS, ensure_ascii=False), json.dumps(DOMINIO))

# a folha de dezembro, no dia do prazo dela
FOLHA = 'FOLHA DE PAGAMENTO (SOLICITAÇÃO INFORMAÇÕES E ENVIO)'
T_FOLHA = [{**T('z1', 'Uma tarefa qualquer', '2027-01-07', 'OUTRA (teste) LTDA', comp='12/2026'), 'prioridade': 'alta', 'origem': 'avulsa'}] + [T(k, FOLHA, '2027-01-07', n + ' (teste) LTDA', comp='12/2026') for k, n in [('f1', 'ALFA'), ('f2', 'BETA'), ('f3', 'GAMA'), ('f4', 'DELTA'), ('f5', 'EPSILON')]]
def S(k, comp, salarios, func=4, **extra):
    return {'codigo': 300 + int(k[1]), 'cliente_id': 'c-' + k, 'competencia': comp, 'salarios': salarios, 'ferias': 0, 'rescisoes': 0, 'funcionarios_ativos': func, 'pro_labore': 0, 'atualizado_em': '2027-01-07T10:20:00Z', **extra}
D_FOLHA = [S('f1', '2026-12', 9100.40), S('f1', '2026-11', 9000.10), S('f2', '2026-12', 2100.30), S('f2', '2026-11', 9000.10), S('f3', '2026-11', 9000.10), S('f3', '2026-12', 1500.20, ferias=1500.20),
           S('f4', '2026-12', 15000.70, 6), S('f4', '2026-11', 15000.70, 6), S('f5', '2026-12', 1700.90, 1)]
J_FOLHA = [{'codigo': 304, 'cliente_id': 'c-f4', 'jornada': 1, 'tipo': 1, 'tipo_escala': None, 'semana': 'TTTTTTF', 'min_semana': 2640, 'min_maior_dia': 480, 'ciclo_dias': None, 'ciclo_trabalho': None, 'horas_semana': 44,
            'horas_mes': 220, 'forma': 1, 'controle': 1, 'categoria': 101, 'unidade': 5, 'empregados': 6, 'afastados': 0, 'compensa_sabado': 0, 'superior': 0, 'superior_teto': 0, 'salarios': None, 'dados_ate': '2027-01-07'}]
SEMEAR_FOLHA = """
(() => {
  window.__mockEmail = 'rh@macedoereis.com.br';
  const S = %s;
  let db;
  Object.defineProperty(window, '__mockDb', { configurable: true, get() { return db; }, set(v) {
    db = v;
    v.tarefas = v.tarefas.filter(t => t.responsavel !== 'Vitória').concat(S.tarefas.map(t => ({ ...t })));
    v.dominio_mensal = S.mensal.map(l => ({ ...l })); v.dominio_jornadas = S.jornadas.map(l => ({ ...l })); v.jornada_planos = [];
  } });
})();
""" % json.dumps({'tarefas': T_FOLHA, 'mensal': D_FOLHA, 'jornadas': J_FOLHA}, ensure_ascii=False)
GRUPO_FOLHA = """() => { const x = [...document.querySelectorAll('main .ag-lote')].find(l => l.querySelector('[data-taskid="f1"]')); if (!x) return null;
  const cor = c => (c.classList.contains('st-ok') ? 'verde ' : c.classList.contains('st-pend') ? 'amarela ' : 'sem cor ') + c.textContent;
  return { cab: [...x.querySelectorAll('.ag-lote-cab .st-ok, .ag-lote-cab .st-pend')].map(cor), barra: (x.querySelector('.ag-lote-prova > span') || {}).textContent || '',
    itens: Object.fromEntries([...x.querySelectorAll('.ag-item')].map(i => [i.dataset.taskid, [...i.querySelectorAll('.st-ok, .st-pend, .t-cobrar')].map(cor).join('|')])) }; }"""
FICHA_FOLHA = """() => { const w = document.getElementById('dProvaWrap');
  return { t: w.hidden ? null : w.childNodes[0].textContent, cor: w.classList.contains('pend') ? 'amarela' : w.classList.contains('cobrar') ? 'sem cor' : 'verde', nota: (w.querySelector('small') || {}).textContent || '', links: [...w.querySelectorAll('a')].map(a => a.getAttribute('href')) }; }"""

GRUPOS = """() => [...document.querySelectorAll('#agAtrasLista .ag-lote')].map(x => ({
  tit: x.querySelector('.ag-lote-cab .ag-card-titulo').textContent,
  chip: (x.querySelector('.ag-lote-cab .st-ok') || {}).textContent || '',
  chipTitle: (x.querySelector('.ag-lote-cab .st-ok') || { getAttribute: () => '' }).getAttribute('title') || '',
  barra: (x.querySelector('.ag-lote-prova > span') || {}).textContent || '',
  botao: (x.querySelector('[data-lote-provadas]') || {}).textContent || '',
  botaoAria: (x.querySelector('[data-lote-provadas]') || { getAttribute: () => '' }).getAttribute('aria-label') || '',
  itens: [...x.querySelectorAll('.ag-item')].map(i => ({ id: i.dataset.taskid, chip: (i.querySelector('.st-ok') || {}).textContent || '' })),
}))"""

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
        def nova(largura=1440, altura=1000, erro_dominio=False):
            p = b.new_page()
            p.set_viewport_size({'width': largura, 'height': altura})
            p.clock.set_fixed_time(TERCA)
            p.add_init_script(TOUR)
            p.add_init_script(SEMEAR)
            if erro_dominio:
                p.add_init_script("window.__mockErroTabela = { dominio_mensal: 'permission denied for table dominio_mensal' };")
            p.on('pageerror', lambda e: erros.append(str(e)))
            return p

        p = nova()
        p.goto(base + 'agenda.html')
        p.wait_for_selector('#agAtrasLista .ag-lote', timeout=10000)
        p.wait_for_function("() => document.querySelector('#agAtrasLista .ag-lote-cab .st-ok')", timeout=8000)
        g = p.evaluate(GRUPOS)

        print('1. O grupo do pró-labore nas que ficaram pra trás')
        ok(len(g) == 2, f'dois grupos do pró-labore (o de novembro e o de outubro) ({[x["tit"] for x in g]})')
        grupo = next((x for x in g if {i['id'] for i in x['itens']} == {'p1', 'p2', 'p3', 'p4'}), None)
        ok(grupo is not None, 'o de novembro, com as 4 empresas')
        if grupo:
            ok(grupo['chip'] == '✓ 2 calculadas no Domínio', f'o grupo diz quantas estão calculadas ({grupo["chip"]!r})')
            ok(grupo['chipTitle'] == 'Das 4 que faltam, 2 calculadas no Domínio.', f'com o porquê no título ({grupo["chipTitle"]!r})')
            chips = {i['id']: i['chip'] for i in grupo['itens']}
            ok(chips.get('p1') == '✓ Domínio: pró-labore calculado' and chips.get('p2') == '✓ Domínio: pró-labore calculado',
               f'as duas calculadas têm a etiqueta ({chips})')
            ok(not chips.get('p3') and not chips.get('p4'), 'a do Domínio com zero e a sem linha no Domínio, não')
            ok(grupo['barra'] == '✓ 2 de 4 com o pró-labore calculado no Domínio', f'a barra do grupo ({grupo["barra"]!r})')
            ok(grupo['botao'].strip() == 'Concluir essas 2' and grupo['botaoAria'] == 'Concluir as 2 calculadas no Domínio: ' + PL,
               f'o botão de concluir só essas ({grupo["botao"]!r}, {grupo["botaoAria"]!r})')

        print('2. A avulsa que fala do pró-labore')
        a1 = p.evaluate("() => { const x = document.querySelector('#agAtrasLista [data-taskid=\"a1\"]'); return x ? { ok: true, chip: !!x.querySelector('.st-ok, .t-prova') } : null; }")
        ok(a1 is not None and not a1['chip'], f'na lista, sem a etiqueta ({a1})')

        print('3. O editor')
        p.click('#agAtrasLista [data-abrir="p1"]', force=True)
        p.wait_for_selector('#detOverlay.is-open #dProvaWrap:not([hidden])', timeout=5000)
        pv = p.evaluate("() => { const w = document.getElementById('dProvaWrap'); const a = w.querySelector('a'); return { t: w.childNodes[0].textContent, nota: (w.querySelector('small') || {}).textContent || '', href: a && a.getAttribute('href'), link: a && a.textContent }; }")
        ok(pv['t'] == '✓ O pró-labore de novembro de 2026 está calculado no Domínio (2 sócios), pela leitura da ponte de 17/12/2026.', f'a linha ({pv["t"]!r})')
        ok('O envio do eSocial e a guia não aparecem aqui.' in pv['nota'], f'a nota ({pv["nota"]!r})')
        ok(pv['href'] == 'integracao-dominio.html?empresa=c-p1' and pv['link'] == 'Ver no Domínio →', f'o link do perfil ({pv["href"]}, {pv["link"]})')
        p.click('#detClose')
        p.wait_for_selector('#detOverlay:not(.is-open)', state='attached', timeout=5000)
        p.click('#agAtrasLista [data-abrir="p3"]', force=True)
        p.wait_for_selector('#detOverlay.is-open', timeout=5000)
        p.wait_for_timeout(300)
        ok(p.evaluate("() => document.getElementById('dProvaWrap').hidden"), 'a tarefa sem o cálculo: nada')
        p.click('#detClose')
        p.wait_for_selector('#detOverlay:not(.is-open)', state='attached', timeout=5000)

        print('4. Concluir essas 2')
        p.click('#agAtrasLista [data-lote-provadas]')
        p.wait_for_function("() => document.getElementById('loOverlay').style.display === 'flex'", timeout=5000)
        jan = p.evaluate("() => ({ t: document.getElementById('loTitulo').textContent, obs: document.getElementById('loObs').value, b: document.getElementById('loConfirmar').textContent })")
        ok(jan['t'] == 'Concluir 2 tarefas' and jan['b'] == 'Concluir 2', f'a janela com as 2 ({jan["t"]!r}, {jan["b"]!r})')
        ok(jan['obs'] == 'O pró-labore estava calculado no Domínio (a leitura da ponte de 17/12/2026).', f'o porquê já escrito ({jan["obs"]!r})')
        p.click('#loConfirmar')
        p.wait_for_function("() => document.getElementById('loOverlay').style.display === 'none'", timeout=5000)
        st = p.evaluate("""() => Object.fromEntries(window.__mockDb.tarefas.filter(t => ['p1','p2','p3','p4'].includes(t.id)).map(t => [t.id, t.status]))""")
        ok(st == {'p1': 'concluida', 'p2': 'concluida', 'p3': 'pendente', 'p4': 'pendente'}, f'só as duas concluídas ({st})')
        hist = p.evaluate("""() => (window.__mockDb.tarefa_historico || []).filter(h => ['p1','p2'].includes(h.tarefa_id)).map(h => h.descricao)""")
        ok(len(hist) == 2 and all('Tarefa concluída em lote pela Agenda (2 tarefas). O pró-labore estava calculado no Domínio (a leitura da ponte de 17/12/2026).' == h for h in hist),
           f'a linha no histórico das duas ({hist})')
        p.wait_for_function("() => [...document.querySelectorAll('#agAtrasLista .ag-lote')].some(x => x.querySelectorAll('.ag-item').length === 2 && [...x.querySelectorAll('.ag-item')].every(i => ['p3','p4'].includes(i.dataset.taskid)))", timeout=5000)
        g2 = p.evaluate(GRUPOS)
        resto = next((x for x in g2 if {i['id'] for i in x['itens']} == {'p3', 'p4'}), None)
        ok(resto is not None and not resto['chip'] and not resto['barra'], f'o grupo fica com as outras duas, sem a etiqueta e sem a barra ({resto})')

        print('5. O grupo em que todas estão calculadas')
        todas = next((x for x in g2 if {i['id'] for i in x['itens']} == {'q1', 'q2'}), None)
        ok(todas is not None and todas['chip'] == '✓ 2 calculadas no Domínio' and not todas['barra'], f'o chip, sem a barra ({todas})')
        p.evaluate("""() => { const x = [...document.querySelectorAll('#agAtrasLista .ag-lote')].find(l => l.querySelector('[data-taskid="q1"]')); x.querySelector('.ag-lote-cab [data-lote-concluir]').click(); }""")
        p.wait_for_function("() => document.getElementById('loOverlay').style.display === 'flex'", timeout=5000)
        obs = p.evaluate("() => document.getElementById('loObs').value")
        ok(obs == 'O pró-labore estava calculado no Domínio (a leitura da ponte de 17/12/2026).', f'o concluir do grupo já vem com o porquê ({obs!r})')
        p.click('#loCancelar')
        p.close()

        print('6. A leitura do Domínio que falha')
        p = nova(erro_dominio=True)
        p.goto(base + 'agenda.html')
        p.wait_for_selector('#agAtrasLista .ag-lote', timeout=10000)
        p.wait_for_timeout(500)
        sem = p.evaluate("() => ({ chips: document.querySelectorAll('#agAtrasLista .st-ok, #agAtrasLista .t-prova').length, barra: document.querySelectorAll('.ag-lote-prova').length, itens: document.querySelectorAll('#agAtrasLista .ag-item').length })")
        ok(sem['chips'] == 0 and sem['barra'] == 0 and sem['itens'] >= 6, f'a Agenda como era, sem a etiqueta ({sem})')
        p.close()

        print('7. No celular')
        p = nova(largura=390, altura=800)
        p.goto(base + 'agenda.html')
        p.wait_for_selector('#agAtrasLista .ag-lote-prova', timeout=10000)
        larg = p.evaluate("() => ({ doc: document.documentElement.scrollWidth, win: window.innerWidth, barra: document.querySelector('.ag-lote-prova').getBoundingClientRect().right })")
        ok(larg['doc'] <= larg['win'] and larg['barra'] <= larg['win'], f'a tela não rola de lado com a barra ({larg})')
        p.close()

        print('8. A folha, no dia do prazo dela')
        p = b.new_page()
        p.set_viewport_size({'width': 1440, 'height': 1000})
        p.clock.set_fixed_time('2027-01-07T10:00:00')
        p.add_init_script(TOUR); p.add_init_script(SEMEAR_FOLHA)
        p.on('pageerror', lambda e: erros.append(str(e)))
        p.goto(base + 'agenda.html')
        p.wait_for_function("() => [...document.querySelectorAll('main .ag-lote-cab .st-ok')].some(x => /calculadas no Domínio/.test(x.textContent)) && [...document.querySelectorAll('main .ag-item .st-pend')].some(x => /acima de 42 h/.test(x.textContent))", timeout=10000)
        g = p.evaluate(GRUPO_FOLHA)
        ok(g and g['itens'] == {'f1': 'verde ✓ Domínio: folha calculada', 'f2': 'sem cor Domínio: folha começada', 'f3': '', 'f4': 'amarela Domínio: folha calculada, 6 acima de 42 h', 'f5': 'verde ✓ Domínio: folha calculada'},
           f'a calculada, a começada, a sem cálculo e a com alguém acima das 42 horas ({g and g["itens"]})')
        ok(g and g['cab'][0] == 'verde ✓ 2 calculadas no Domínio' and '✓ 2 de 5 com a folha calculada no Domínio' == g['barra'], f'o grupo e a barra ({g and g["cab"]}, {g and g["barra"]!r})')
        pr = p.evaluate("() => { const s = document.getElementById('agProntas'); return s ? s.innerText.replace(/\\s+/g, ' ') : null; }")
        ok(pr is not None and '2 calculadas no Domínio' in pr, f'as duas em "Parecem prontas" ({pr!r})')
        def ficha(k):
            p.evaluate("k => document.querySelector(`main [data-abrir=\"${k}\"]`).click()", k)
            p.wait_for_selector('#detOverlay.is-open', timeout=5000); p.wait_for_timeout(250)
            r = p.evaluate(FICHA_FOLHA)
            p.click('#detClose'); p.wait_for_selector('#detOverlay:not(.is-open)', state='attached', timeout=5000)
            return r
        e = ficha('f1')
        ok(e['t'] == '✓ A folha de dezembro de 2026 está calculada no Domínio (4 funcionários, R$ 9.100,40 em proventos), pela leitura da ponte de 07/01/2027.' and 'O envio dos recibos, o eSocial e as guias não aparecem aqui.' in e['nota'] and e['cor'] == 'verde',
           f'o editor da calculada ({e["t"]!r}, {e["cor"]})')
        e = ficha('f2')
        ok(e['t'] == 'A folha de dezembro de 2026 está começada no Domínio: R$ 2.100,30 em proventos na leitura de 07/01/2027, contra R$ 9.000,10 no mês anterior.' and e['cor'] == 'sem cor', f'o da começada ({e["t"]!r}, {e["cor"]})')
        e = ficha('f4')
        ok('está calculada no Domínio' in (e['t'] or '') and '6 funcionários seguem com mais de 42 horas por semana' in e['t'] and e['cor'] == 'amarela' and e['links'] == ['integracao-dominio.html?empresa=c-f4', 'dp-jornada.html?empresa=c-f4'],
           f'o da calculada com a jornada de antes: as duas coisas, e os dois caminhos ({e["t"]!r}, {e["links"]})')
        p.evaluate("() => { const x = [...document.querySelectorAll('main .ag-lote')].find(l => l.querySelector('[data-taskid=\"f1\"]')); x.querySelector('[data-lote-provadas]').click(); }")
        p.wait_for_function("() => document.getElementById('loOverlay').style.display === 'flex'", timeout=5000)
        jan = p.evaluate("() => ({ t: document.getElementById('loTitulo').textContent, obs: document.getElementById('loObs').value, nota: document.getElementById('loNota').textContent })")
        ok(jan['t'] == 'Concluir 2 tarefas' and jan['obs'] == 'A folha estava calculada no Domínio (a leitura da ponte de 07/01/2027).' and 'recibos' in jan['nota'] and 'Desmarque' in jan['nota'], f'a janela de concluir as duas, com o que a prova não mostra ({jan})')
        if fotos: p.click('#loCancelar'); p.wait_for_timeout(200); p.screenshot(path=str(fotos / 'agenda-folha-dominio.png'))
        p.close()

        b.close()
    srv.shutdown()
    ok(not erros, f'sem erro de JavaScript ({erros[:3]})')
    print('\nTudo certo.' if not falhas else f'\n{falhas} falha(s).')
    sys.exit(1 if falhas else 0)

if __name__ == '__main__':
    main()
