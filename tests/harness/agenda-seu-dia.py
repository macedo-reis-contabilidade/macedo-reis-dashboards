"""
A abertura da Agenda, o calendário do mês e o "Seu dia" (as rotinas, o que vem pela frente e as notícias), no painel do dia
da tela larga — sem login e sem banco (o mock do conferir.py; as tarefas e as notícias inventadas entram por uma armadilha
em window.__mockDb, só neste teste). O painel de contagens (o anel, os dias zerados, a semana contra a passada, quantas
vencem) saiu em 29/12/2026: o Samuel, "é muito mais poluição do que informação".

    python tests/harness/agenda-seu-dia.py

Confere:
  1. a abertura: o dia em número grande, o dia da semana e o "Hoje" (o mês está no calendário); o título lido pelo leitor de
     tela é a data por extenso; e nada de contagem no painel (feitas, faltam, zerado, seguidos, a semana passada);
  2. o calendário: seis semanas, o ponto nos dias com tarefa aberta (com o "Ambos", sem as concluídas), em vermelho no dia que
     passou; hoje e o dia aberto marcados; clicar abre o dia; as setas andam os meses sem mudar o dia; o nome do mês abre a
     visão Mês; pelo teclado, as setas andam pelos dias e o Enter abre;
  3. as rotinas do dia e o que vem pela frente: os dias em ordem, com o nome e a data; as de mesmo título numa linha só, que
     abre o dia com o grupo; o resto do dia cheio; clicar numa abre o detalhe; as atrasadas da pessoa — com as de "Ambos", sem
     as concluídas e sem as dos outros — na visão Lista e em "Ficaram pra trás";
  4. "Revisar com o assistente" abre a revisão do assistente com as mesmas atrasadas (o evento mr:revisar-atrasadas);
     sem o assistente na tela, a Agenda abre a Lista nas atrasadas;
  5. os filtros: com o setor Fiscal, o calendário só com o fiscal; com a Thalia, as dela e a revisão dela; sem o filtro de
     responsável, de quem é cada uma das que vêm; o setor IRPF com tudo feito: o aviso, sem festa;
  6. "Em destaque" (as notícias): as importantes antes das que vale saber, as mais novas primeiro, até 3, sem a de pouco
     efeito, a antiga, a descartada e a repetida; quantos clientes cada uma alcança; o link pra notícia no feed; a
     Vitória (DP) só com as do DP; a Adaini sem nenhuma do setor dela: o aviso; o título com HTML como texto;
  7. no celular (390 e 360 px): o "Seu dia" vem depois da lista, as rotinas entram na lista, os dias da semana no lugar do
     calendário, com o ponto, e nada passa da largura da tela;
e nenhum erro de JavaScript, nem o código dos títulos inventados rodando. Termina com código 1 se alguma checagem falhar.
Pré-requisito: pip install playwright e python -m playwright install chromium
"""
import re, sys, json, pathlib, datetime
sys.dont_write_bytecode = True
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from conferir import montar_site, servir

try: sys.stdout.reconfigure(encoding='utf-8')
except Exception: pass

AGORA = datetime.datetime.now(datetime.timezone.utc)
def iso(**delta): return (AGORA - datetime.timedelta(**delta)).isoformat().replace('+00:00', 'Z')
HOJE = datetime.date.today()
SEG = HOJE - datetime.timedelta(days=HOJE.weekday())
# os dias da tira: de segunda a sexta da semana do dia aberto, e o sábado ou o domingo quando é ele
SEMANA_DIAS = [SEG + datetime.timedelta(days=i) for i in range(5)] + ([HOJE] if HOJE.weekday() >= 5 else [])
ONTEM = HOJE - datetime.timedelta(days=1)
SEMANA_EXTENSO = ['Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado', 'Domingo']
MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro']
def longo(d): return f'{SEMANA_EXTENSO[d.weekday()]}, {d.day} de {MESES[d.month - 1]}'

XSS_T = '<img src=x onerror="window.__xss=1">Tarefa com HTML (teste)'
XSS_C = '<img src=x onerror="window.__xss=2">CLIENTE COM HTML LTDA'
XSS_N = '<img src=x onerror="window.__xss=3">FGTS Digital muda (teste)'
XSS_A = '<img src=x onerror="window.__xss=4">Atrasada com HTML (teste)'

FONTES = [{'id': 'fa1', 'nome': 'Receita Federal (teste)', 'tipo': 'oficial', 'site': 'https://r.exemplo', 'url': 'https://r.exemplo/rss', 'ativo': True},
          {'id': 'fa2', 'nome': 'Portal Contábil (teste)', 'tipo': 'imprensa', 'site': 'https://p.exemplo', 'url': 'https://p.exemplo/rss', 'ativo': True}]
def N(i, fonte, titulo, relevancia, setores, horas, clientes=0, situacao='triada', grupo=None):
    return {'id': i, 'fonte_id': fonte, 'url': 'https://noticia.exemplo/' + i, 'titulo': titulo, 'publicada_em': iso(hours=horas), 'coletada_em': iso(hours=horas),
            'triada_em': iso(hours=horas), 'situacao': situacao, 'relevancia': relevancia if situacao == 'triada' else None, 'setores': setores,
            'por_que': 'x', 'clientes': ['c%d' % k for k in range(clientes)], 'grupo': grupo}
NOTICIAS = [
    N('na1', 'fa1', 'eSocial muda o leiaute (teste)', 'alta', ['dp'], 2, clientes=3),
    N('na2', 'fa1', 'Prazo do PGDAS muda (teste)', 'alta', ['fiscal'], 5, clientes=1),
    N('na3', 'fa2', 'Nota técnica nova (teste)', 'media', ['fiscal'], 1),
    N('na4', 'fa2', XSS_N, 'media', ['dp'], 0.5, clientes=2),
    N('na5', 'fa2', 'Dicas de contabilidade (teste)', 'baixa', ['contabil'], 1),
    N('na6', 'fa1', 'Antiga: regra do FGTS (teste)', 'alta', ['fiscal'], 24 * 8),
    N('na7', 'fa2', 'Evento de contabilidade (teste)', None, [], 3, situacao='descartada'),
    N('na8', 'fa2', 'Portal: eSocial tem leiaute novo (teste)', 'media', ['dp'], 3, clientes=3, grupo='na1'),
]
# as tarefas: d(n) é o dia de hoje mais n (o fuso do navegador, como a tela)
SEMEAR = """
(() => {
  const F = %s, N = %s, XT = %s, XC = %s, XA = %s;
  const d = n => { const x = new Date(); x.setDate(x.getDate() + n); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); };
  const T = (id, titulo, setor, resp, prazo, prio, extra = {}) => ({ id, titulo, setor, responsavel: resp, prazo, status: 'pendente', prioridade: prio, cliente_id: null,
    proposta_id: null, hora: null, transicao_id: null, posicao: 500, clientes: extra.cli ? { nome_principal: extra.cli, documento: '00000000000000' } : null,
    concluida_em: null, concluida_por: null, ...extra });
  let db;
  Object.defineProperty(window, '__mockDb', { configurable: true, get() { return db; }, set(v) {
    db = v;
    v.noticias_fontes = F.map(x => ({ ...x })); v.noticias = N.map(x => ({ ...x })); v.noticias_visto = [];
    v.tarefas.push(
      T('sdB', XT, 'comercial', 'Samuel', d(0), 'media', { cli: XC }),
      T('sdN', 'Fiscal de hoje (teste)', 'fiscal', 'Samuel', d(0), 'media'),
      T('sdA', 'Conferir DCTFWeb (teste)', 'fiscal', 'Samuel', d(1), 'alta', { cli: 'EMPRESA EXEMPLO LTDA' }),
      T('sdC', 'Separar extratos (teste)', 'contabil', 'Samuel', d(1), 'media'),
      T('sdG', 'Reunião de sócios (teste)', 'gestao', 'Ambos', d(2), 'media'),
      T('sdH', 'Apuração da Thalia (teste)', 'fiscal', 'Thalia', d(1), 'media'),
      T('sdI', 'Já feita (teste)', 'fiscal', 'Samuel', d(2), 'media', { status: 'concluida', concluida_em: d(0) + 'T10:00:00Z' }),
      T('sdJ', 'Guia do mês (teste)', 'fiscal', 'Samuel', d(3), 'media'),
      T('sdK', XA, 'gestao', 'Ambos', d(-2), 'media'),
      T('sdL', 'Atrasada da Thalia (teste)', 'fiscal', 'Thalia', d(-2), 'alta'),
      T('sdM', 'Atrasada já feita (teste)', 'fiscal', 'Samuel', d(-4), 'media', { status: 'concluida', concluida_em: d(-1) + 'T12:00:00Z' }),
      T('sdP', 'Feita no dia (teste)', 'fiscal', 'Samuel', d(-1), 'media', { status: 'concluida', concluida_em: d(-1) + 'T12:00:00Z' }),
      // a Adaini, com um grupo e um dia cheio (o que vem pela frente)
      ...['ALFA', 'BETA', 'GAMA'].map((e, i) => T('sdQ' + i, 'Extratos do mês (teste)', 'contabil', 'Adaini', d(4), 'media', { cli: e + ' DE TESTE LTDA' })),
      ...[1, 2, 3, 4, 5, 6, 7].map(i => T('sdR' + i, 'Conferência ' + i + ' (teste)', 'contabil', 'Adaini', d(5), 'media'))
    );
  } });
})();
""" % (json.dumps(FONTES, ensure_ascii=False), json.dumps(NOTICIAS, ensure_ascii=False),
       json.dumps(XSS_T, ensure_ascii=False), json.dumps(XSS_C, ensure_ascii=False), json.dumps(XSS_A, ensure_ascii=False))

# a conta independente, direto do banco falso: as tarefas da pessoa (com o "Ambos" pros sócios) num dia, ou as abertas
# antes de hoje
CONTAR = """([pessoa, setor, dia, antes]) => { const norm = s => String(s || '').normalize('NFD').replace(/[\\u0300-\\u036f]/g, '').toLowerCase().trim();
  const loc = iso => { const x = new Date(iso); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); };
  const h = new Date(), hoje = loc(h);
  const socio = ['samuel', 'diego'].includes(norm(pessoa));
  const ts = window.__mockDb.tarefas.filter(t => t.prazo && (antes ? t.prazo < hoje && t.status !== 'concluida' : t.prazo === dia)
    && (!pessoa || norm(t.responsavel) === norm(pessoa) || (socio && norm(t.responsavel) === 'ambos')) && (!setor || t.setor === setor));
  const abertas = ts.filter(t => t.status !== 'concluida');
  return { ids: ts.map(t => t.id).sort(), abertas: abertas.length,
           prazos: abertas.map(t => t.prazo).sort() }; }"""

falhas = 0
def ok(cond, msg):
    global falhas
    print(('  ✓ ' if cond else '  ✗ ') + msg)
    if not cond: falhas += 1

ERROS = []
def nova_pagina(b, email=None, largura=1600, altura=1000):
    p = b.new_page(viewport={'width': largura, 'height': altura})
    p.on('pageerror', lambda e: ERROS.append(str(e)))
    p.add_init_script("(() => { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).startsWith('mr_tour_') ? 'ok' : g.call(this, k); }; })()")
    p.add_init_script(SEMEAR)
    if email: p.add_init_script("window.__mockEmail = %s;" % json.dumps(email))
    return p

def abrir_agenda(p, base):
    p.goto(base + 'agenda.html')
    p.wait_for_selector('#agSeuDia', timeout=8000)   # só aparece com as tarefas lidas
    p.wait_for_function("() => { const b = document.getElementById('sdNoticias'); return b && b.textContent && !/Carregando/.test(b.textContent); }", timeout=8000)

def calendario(p):
    return p.eval_on_selector_all('#agCalDias .ag-cal-d', """xs => xs.map(x => ({ dia: x.dataset.sddia, num: x.textContent, cls: x.className.split(' '), hoje: x.getAttribute('aria-current'), tab: x.tabIndex, rot: x.getAttribute('aria-label'), sel: x.parentElement.getAttribute('aria-selected') }))""")

def conferir_calendario(p, pessoa, setor, msg):
    """o ponto de cada dia do calendário contra a conta do banco falso"""
    ds = calendario(p)
    seg = HOJE.replace(day=1) - datetime.timedelta(days=HOJE.replace(day=1).weekday())
    ok([d['dia'] for d in ds] == [(seg + datetime.timedelta(days=i)).isoformat() for i in range(42)], f'{msg}: seis semanas, de segunda a domingo ({ds[0]["dia"]} a {ds[-1]["dia"]})')
    erradas = [d['dia'] for d in ds if (p.evaluate(CONTAR, [pessoa, setor, d['dia'], False])['abertas'] > 0) != ('tem' in d['cls'])
               or ('passado' in d['cls']) != (d['dia'] < HOJE.isoformat()) or ('com tarefa aberta' in d['rot']) != ('tem' in d['cls'])]
    ok(not erradas and any('tem' in d['cls'] for d in ds), f'{msg}: o ponto só nos dias com tarefa aberta' + (f' — errados: {erradas}' if erradas else ''))

def vem(p):
    """o que vem pela frente: [dia, [títulos], tem o "ver o resto"]"""
    return p.evaluate("""() => [...document.querySelectorAll('#sdProximos .sd-prox > div')].map(d => [d.querySelector('.sd-dia-t').textContent.replace(/\\s+/g, ' ').trim(),
      [...d.querySelectorAll('.sd-tf')].map(x => [x.querySelector('.sd-tf-t').textContent, (x.querySelector('small') || {}).textContent || '']), !!d.querySelector('.sd-mais')])""")
def nome_do_dia(d): return ('Amanhã' if d == HOJE + datetime.timedelta(days=1) else SEMANA_EXTENSO[d.weekday()]) + f' {d.day:02d}/{d.month:02d}'
def mais(n): return HOJE + datetime.timedelta(days=n)
SEM_CONTAGEM = re.compile(r'\d+ de \d+|zerad|falta(m)? |feitas?\b|seguidos|semana passada|passada|recorde', re.I)

def rotinas_do_dia(p):
    return p.evaluate("() => ({ n: document.querySelectorAll('#sdRotinas .sd-rot').length, feitas: document.querySelectorAll('#sdRotinas .sd-rot.on').length })")

def main():
    from playwright.sync_api import sync_playwright
    montar_site()
    srv, porta = servir(); base = f'http://127.0.0.1:{porta}/'
    with sync_playwright() as pw:
        b = pw.chromium.launch()

        print('1. A abertura')
        p = nova_pagina(b)
        abrir_agenda(p, base)
        ok(not p.query_selector('#agRadarBox, .ag-lateral, #agResumo, #resumoPainel, .ag-disco, #agFrase, .sd-seq, .sd-placar, #agCab .fa-focus-card'), '1. sem o Radar, o Resumo do dia, o anel, a sequência, o placar e as quatro contagens')
        ok(p.input_value('#fResp') == 'Samuel', '1. a Agenda abre no filtro do Samuel')
        fer = p.evaluate("async d => (await import(new URL('assets/js/rescisao-datas.js', location.href).href)).feriado(d) || ''", HOJE.isoformat())
        ok(p.text_content('#agNum') == str(HOJE.day) and p.text_content('#agDow') == SEMANA_EXTENSO[HOJE.weekday()] and p.text_content('#agMesAno') == (fer or 'Hoje'),
           f'1. o dia em número grande, o dia da semana e o "Hoje" ({p.text_content("#agNum")}, {p.text_content("#agDow")}, {p.text_content("#agMesAno")})')
        ok(p.text_content('#agPeriodo') == longo(HOJE) + (f', feriado: {fer}' if fer else ''), f'1. o leitor de tela lê a data por extenso ("{p.text_content("#agPeriodo")}")')
        painel = ' '.join(p.inner_text('#agCab').split())
        ok(not SEM_CONTAGEM.search(painel), f'1. nenhuma contagem no painel ("{painel[:120]}…")')

        print('2. O calendário')
        ok(p.text_content('#agCalMes') == f'{MESES[HOJE.month - 1]} de {HOJE.year}', f'2. o mês de hoje ("{p.text_content("#agCalMes")}")')
        conferir_calendario(p, 'Samuel', '', '2. o Samuel')
        ds = calendario(p)
        ok([d['dia'] for d in ds if d['hoje'] == 'date'] == [HOJE.isoformat()] == [d['dia'] for d in ds if d['sel'] == 'true'] == [d['dia'] for d in ds if d['tab'] == 0], '2. hoje marcado, aberto e o único na ordem do Tab')
        dia = mais(1) if mais(1).month == HOJE.month else ONTEM
        p.click(f'#agCalDias [data-sddia="{dia.isoformat()}"]')
        p.wait_for_function('t => document.getElementById("agPeriodo").textContent.startsWith(t)', arg=longo(dia), timeout=6000)
        ds = calendario(p)
        ok([d['dia'] for d in ds if d['sel'] == 'true'] == [dia.isoformat()] and [d['dia'] for d in ds if d['hoje']] == [HOJE.isoformat()], f'2. clicar num dia abre o dia, e hoje segue marcado ({longo(dia)})')
        p.click('#agCalDepois')
        prox = (HOJE.replace(day=28) + datetime.timedelta(days=7)).replace(day=1)
        ok(p.text_content('#agCalMes') == f'{MESES[prox.month - 1]} de {prox.year}' and p.text_content('#agPeriodo').startswith(longo(dia)), f'2. a seta anda o mês sem mudar o dia aberto ("{p.text_content("#agCalMes")}")')
        p.click('#agCalAntes'); p.click('#agHoje')
        p.wait_for_function('t => document.getElementById("agPeriodo").textContent.startsWith(t)', arg=longo(HOJE), timeout=6000)
        ok(p.text_content('#agCalMes') == f'{MESES[HOJE.month - 1]} de {HOJE.year}', '2. e o "Hoje" volta pra hoje')
        p.focus(f'#agCalDias [data-sddia="{HOJE.isoformat()}"]')
        p.keyboard.press('ArrowDown')
        foco = p.evaluate('() => document.activeElement.dataset.sddia')
        ok(foco == mais(7).isoformat() and p.text_content('#agPeriodo').startswith(longo(HOJE)), f'2. a seta pra baixo leva o foco pra semana que vem, sem abrir ({foco})')
        p.keyboard.press('ArrowLeft'); p.keyboard.press('Enter')
        p.wait_for_function('t => document.getElementById("agPeriodo").textContent.startsWith(t)', arg=longo(mais(6)), timeout=6000)
        ok(p.evaluate('() => document.activeElement.dataset.sddia') == mais(6).isoformat(), '2. o Enter abre o dia, e o foco fica nele')
        p.click('#agHoje')
        p.wait_for_function('t => document.getElementById("agPeriodo").textContent.startsWith(t)', arg=longo(HOJE), timeout=6000)
        p.click('#agCalMes')
        p.wait_for_selector('.ag-mes', timeout=6000)
        ok(p.get_attribute('.ag-view-btn[data-view="mes"]', 'aria-pressed') == 'true' and p.is_hidden('#agCal'), '2. o nome do mês abre a visão Mês (sem o painel)')
        p.click('.ag-view-btn[data-view="dia"]')
        p.wait_for_selector('.ag-dia-col', timeout=6000)

        print('3. As rotinas e o que vem pela frente')
        r = rotinas_do_dia(p)
        if HOJE.weekday() < 5 and not fer:
            ok(r['n'] == 2 and r['feitas'] == 1 and p.is_visible('#sdRotinas') and not p.query_selector('#sdRotinas .ag-cont'), f'3. as rotinas do Samuel, a feita riscada, sem a conta ({r})')
        else:
            ok(True, '3. (hoje sem expediente: sem a checagem das rotinas)')
        v = vem(p)
        ok([x[0] for x in v[:3]] == [nome_do_dia(mais(1)), nome_do_dia(mais(2)), nome_do_dia(mais(3))], f'3. os dias em ordem, com o nome e a data ({[x[0] for x in v]})')
        ok(v[0][1][0] == ['Conferir DCTFWeb (teste)', 'EMPRESA EXEMPLO LTDA'] and ['Separar extratos (teste)', ''] in v[0][1] and ['Reunião de sócios (teste)', ''] in v[1][1], f'3. pela prioridade, com a empresa, e a de "Ambos" também ({v[0][1]}, {v[1][1]})')
        ok(not any(t[0].startswith(('Já feita', 'Apuração da Thalia')) for x in v for t in x[1]), '3. sem a concluída e sem a da Thalia')
        p.click('#sdProximos .sd-tf[data-abrir="sdA"]')
        p.wait_for_selector('#detOverlay.is-open', timeout=4000)
        ok(p.input_value('#dTituloInp') == 'Conferir DCTFWeb (teste)', '3. clicar numa abre o detalhe dela')
        p.click('#detClose')
        p.click('#sdProximos .sd-dia-t >> nth=1')
        p.wait_for_function('t => document.getElementById("agPeriodo").textContent.startsWith(t)', arg=longo(mais(2)), timeout=6000)
        ok(vem(p)[0][0] == nome_do_dia(mais(3)), '3. o nome do dia abre o dia, e o que vem passa a ser depois dele')
        p.click('#agHoje')
        p.wait_for_function('t => document.getElementById("agPeriodo").textContent.startsWith(t)', arg=longo(HOJE), timeout=6000)
        p.select_option('#fResp', 'Adaini')
        p.wait_for_function("() => /Extratos do mês/.test(document.getElementById('sdProximos').textContent)", timeout=6000)
        v = {x[0]: x for x in vem(p)}
        g, c5 = v[nome_do_dia(mais(4))], v[nome_do_dia(mais(5))]
        ok(['Extratos do mês (teste)', '3 empresas'] in g[1] and sum(t[0] == 'Extratos do mês (teste)' for t in g[1]) == 1, f'3. as de mesmo título numa linha só ({g[1]})')
        ok(len(c5[1]) == 4 and c5[2], f'3. o dia cheio mostra as primeiras e o "ver o resto do dia" ({len(c5[1])})')
        p.click('#sdProximos [data-prox-grupo] >> nth=0')
        p.wait_for_function('t => document.getElementById("agPeriodo").textContent.startsWith(t)', arg=longo(mais(4)), timeout=6000)
        ok(p.locator('#agConteudo [data-taskid^="sdQ"]').count() == 3 and p.locator('#agConteudo [data-taskid^="sdQ"] >> nth=0').is_visible(), '3. clicar no grupo abre o dia com as três à vista')
        p.click('#sdProximos .sd-mais >> nth=0')
        p.wait_for_function('t => document.getElementById("agPeriodo").textContent.startsWith(t)', arg=longo(mais(5)), timeout=6000)
        ok(True, '3. e o "ver o resto do dia" abre o dia')
        p.click('#agHoje')
        p.select_option('#fResp', 'Samuel')
        p.wait_for_function('t => document.getElementById("agPeriodo").textContent.startsWith(t)', arg=longo(HOJE), timeout=6000)
        atr = p.evaluate(CONTAR, ['Samuel', '', None, True])
        ok(atr['ids'] == ['sdK', 't10', 't11'], f'3. as atrasadas do Samuel no banco falso: as dele e a de "Ambos", sem a concluída e sem a da Thalia ({atr["ids"]})')
        ok(p.text_content('#agAtras .ag-cont.atr') == str(atr['abertas']), '3. as mesmas em "Ficaram pra trás"')
        p.click('.ag-view-btn[data-view="lista"]')
        p.click('#agFoco [data-foco="atrasadas"]')
        p.wait_for_function("() => document.querySelector('#agFoco [data-foco=\"atrasadas\"]').getAttribute('aria-pressed') === 'true'", timeout=4000)
        lista = p.eval_on_selector_all('#agConteudo [data-bstask]', 'xs => xs.map(x => x.dataset.bstask)')
        ok(sorted(lista) == atr['ids'], f'3. a Lista nas atrasadas abre com as mesmas ({lista})')
        ok(p.is_visible('#agSeuDia') and p.is_visible('#agCal') and p.is_visible('#agConteudo [data-revisar]'), '3. o painel segue à vista com a Lista aberta, e o "Revisar com o assistente" está nela')
        ok(not re.search(r'\d', p.inner_text('#agFoco').replace('Próximos 7 dias', '')), f'3. os períodos da Lista sem número ("{" ".join(p.inner_text("#agFoco").split())}")')
        ok(XSS_A in p.inner_text('#agConteudo') and not p.query_selector('#agConteudo img, #agSeuDia img'), '3. o título com HTML como texto')
        p.click('#agConteudo [data-bstask="t10"]')
        p.wait_for_selector('#detOverlay.is-open', timeout=4000)
        ok(p.input_value('#dTituloInp') == 'Renovar alvará', '3. clicar na atrasada abre o detalhe dela')
        p.click('#detClose')
        p.click('.ag-view-btn[data-view="dia"]')
        p.wait_for_selector('.ag-dia-col', timeout=4000)

        print('4. Revisar com o assistente')
        p.wait_for_selector('.as-lancador', timeout=6000)
        p.evaluate("() => window.addEventListener('mr:revisar-atrasadas', e => { window.__pedido = { pessoa: e.detail.pessoa, atendido: e.detail.atendido }; })")
        p.click('#agAtras [data-revisar]')
        p.wait_for_selector('.as-cartao-revisao .as-cartao-cont', timeout=6000)
        ok(p.evaluate('() => window.__pedido') == {'pessoa': 'Samuel', 'atendido': True}, '4. o pedido vai pro assistente, que atende (pessoa: Samuel)')
        ok(p.is_visible('.as-painel'), '4. o painel do assistente abre')
        cab = ' '.join(p.inner_text('.as-cartao-revisao .as-cartao-tit').split())
        ok(cab.startswith('Suas atrasadas: ' + str(atr['abertas'])), f'4. a revisão mostra as mesmas {atr["abertas"]} atrasadas ("{cab}")')
        p.close()

        # sem o assistente na tela (o módulo dele não carrega): ninguém atende o pedido
        p = nova_pagina(b)
        p.route('**/assets/js/assistente-escritorio.js', lambda r: r.abort())
        abrir_agenda(p, base)
        p.wait_for_timeout(600)
        p.click('#agAtras [data-revisar]')
        p.wait_for_selector('#agFoco', timeout=4000)
        ok(p.get_attribute('#agFoco [data-foco="atrasadas"]', 'aria-pressed') == 'true' and p.get_attribute('.ag-view-btn[data-view="lista"]', 'aria-pressed') == 'true', '4. sem o assistente, a Agenda abre a Lista nas atrasadas')
        ok(p.is_hidden('.as-painel') if p.query_selector('.as-painel') else True, '4. e o painel do assistente não abre')
        p.close()

        print('5. Os filtros')
        p = nova_pagina(b)
        abrir_agenda(p, base)
        p.select_option('#fSetor', 'fiscal')
        p.wait_for_timeout(250)
        conferir_calendario(p, 'Samuel', 'fiscal', '5. com o setor Fiscal')
        ok(not any(t[0] in ('Separar extratos (teste)', 'Reunião de sócios (teste)') for x in vem(p) for t in x[1]), '5. e o que vem pela frente, só o fiscal')
        p.select_option('#fSetor', '')
        p.select_option('#fResp', 'Thalia')
        p.wait_for_timeout(250)
        conferir_calendario(p, 'Thalia', '', '5. com a Thalia')
        ok(p.text_content('#agAtras .ag-cont.atr') == '1', f'5. e a atrasada dela ({p.text_content("#agAtras .ag-cont.atr")})')
        p.click('#agAtras [data-revisar]')
        p.wait_for_selector('.as-cartao-revisao .as-cartao-cont', timeout=6000)
        cab = ' '.join(p.inner_text('.as-cartao-revisao .as-cartao-tit').split())
        ok(cab.startswith('Atrasadas de Thalia: 1'), f'5. a revisão é a da Thalia ("{cab}")')
        p.close()
        p = nova_pagina(b)
        abrir_agenda(p, base)
        p.select_option('#fResp', '')
        p.wait_for_function("() => /Apuração da Thalia/.test(document.getElementById('sdProximos').textContent)", timeout=6000)
        amanha = dict((t[0], t[1]) for t in vem(p)[0][1])
        ok(amanha.get('Apuração da Thalia (teste)') == 'Thalia' and amanha.get('Conferir DCTFWeb (teste)') == 'EMPRESA EXEMPLO LTDA · Samuel', f'5. sem o filtro de responsável, de quem é cada uma ({amanha})')
        p.select_option('#fResp', 'Samuel')
        p.select_option('#fSetor', 'irpf')
        p.wait_for_selector('#agConteudo .ag-aviso-dia', timeout=6000)
        aviso = ' '.join(p.inner_text('#agConteudo .ag-aviso-dia').split())
        ok(re.match(r'(O que era de hoje está feito|As tarefas de hoje estão feitas)\.', aviso) and not re.search(r'zerad|seguidos', aviso, re.I), f'5. com o IRPF tudo feito, o aviso, sem festa ("{aviso}")')
        p.close()

        print('6. Em destaque')
        p = nova_pagina(b)
        abrir_agenda(p, base)
        links = p.eval_on_selector_all('#sdNoticias .sd-nt', 'xs => xs.map(x => x.getAttribute("href"))')
        ok(links == ['noticias.html?n=na1', 'noticias.html?n=na2', 'noticias.html?n=na4'],
           f'6. o Samuel: as importantes antes, as mais novas primeiro, até 3, sem a de pouco efeito, a antiga, a descartada e a repetida ({links})')
        imp = p.text_content('#sdNoticias .sd-nt[href$="na1"] .m b')
        meta = ' '.join(p.text_content('#sdNoticias .sd-nt[href$="na1"] .m').split())
        # a notícia é de 2 horas atrás: "hoje, 14:10" durante o dia, "ontem" quando o teste roda entre a meia-noite e as 2h
        ok(imp == 'Importante' and re.fullmatch(r'ImportanteDP · Receita Federal \(teste\), (hoje, \d\d:\d\d|ontem)', meta) is not None,
           f'6. a linha de cima: importância, setor, fonte e quando ("{meta}")')
        alc = [p.inner_text(f'#sdNoticias .sd-nt[href$="{i}"] .c') for i in ('na1', 'na2')]
        ok(alc == ['Alcança 3 clientes da carteira', 'Alcança 1 cliente da carteira'], f'6. quantos clientes cada uma alcança ({alc})')
        ok(p.get_attribute('#sdNoticias .sd-tit a', 'href') == 'noticias.html', '6. "Ver todas" abre o feed')
        ok(p.get_attribute('#sdNoticias .sd-nt[href$="na4"]', 'class') == 'sd-nt media' and XSS_N in p.inner_text('#sdNoticias .sd-nt[href$="na4"] .t'),
           '6. a que vale saber com a cor dela, e o título com HTML como texto')
        ok(XSS_T in p.inner_text('#agConteudo') and XSS_C in p.inner_text('#agConteudo'), '6. a tarefa e a empresa com HTML, na lista, como texto')
        ok(p.evaluate('() => window.__xss') is None and not p.query_selector('#agConteudo img'), '6. nenhum código dos títulos inventados rodou')
        p.close()
        p = nova_pagina(b, email='rh@macedoereis.com.br')
        abrir_agenda(p, base)
        links = p.eval_on_selector_all('#sdNoticias .sd-nt', 'xs => xs.map(x => x.getAttribute("href"))')
        ok(links == ['noticias.html?n=na1', 'noticias.html?n=na4'], f'6. a Vitória: só as do DP ({links})')
        ok(p.input_value('#fResp') == 'Vitória' and not p.query_selector('#agAtras'), '6. e, sem nenhuma atrasada dela, sem o "Ficaram pra trás"')
        p.close()
        p = nova_pagina(b, email='contabil@macedoereis.com.br')
        abrir_agenda(p, base)
        vazio = p.inner_text('#sdNoticias .sd-vazio') if p.query_selector('#sdNoticias .sd-vazio') else ''
        ok(vazio == 'Nada importante pro seu setor nos últimos 7 dias.', f'6. a Adaini, sem nenhuma do contábil (a de pouco efeito não conta): "{vazio}"')
        p.close()

        print('7. No celular')
        for largura in (390, 360):
            p = nova_pagina(b, largura=largura, altura=844)
            abrir_agenda(p, base)
            m = p.evaluate("""() => { const col = document.querySelector('.ag-dia-col').getBoundingClientRect(), sd = document.getElementById('agSeuDia').getBoundingClientRect();
              const wk = [...document.querySelectorAll('#agSemana .ag-wk')].map(x => x.getBoundingClientRect());
              const corte = [...document.querySelectorAll('#agSemana .ag-wk > span')].filter(f => f.scrollWidth > f.clientWidth + 0.5 && getComputedStyle(f).display !== 'inline').length;
              const pontos = [...document.querySelectorAll('#agSemana .ag-wk')].map(x => [x.dataset.sddia, x.classList.contains('tem')]);
              const rotCel = document.querySelector('.ag-rot-cel');
              return { depois: sd.top >= col.bottom - 1, largura: document.documentElement.scrollWidth, vw: window.innerWidth,
                       painel: document.querySelector('main.ag').classList.contains('ag-painel'), ultimo: Math.max(...wk.map(r => r.right)), corte, pontos, cal: document.getElementById('agCal').hidden, dias: wk.length,
                       rotCel: !!rotCel && getComputedStyle(rotCel).display !== 'none', sdRot: getComputedStyle(document.getElementById('sdRotinas')).display === 'none',
                       acoes: [...document.querySelectorAll('.ag-dia-col .ag-acoes')].every(a => getComputedStyle(a).display === 'none') }; }""")
            ok(m['depois'] and not m['painel'], f'7. {largura} px: o "Seu dia" vem depois da lista (sem o painel da tela larga)')
            ok(m['largura'] <= m['vw'], f'7. {largura} px: nada passa da largura da tela ({m["largura"]} de {m["vw"]} px)')
            ok(m['cal'] and m['dias'] == len(SEMANA_DIAS) and m['ultimo'] <= m['vw'] and m['corte'] == 0, f'7. {largura} px: os dias da semana no lugar do calendário, e cabem (o último termina em {m["ultimo"]:.0f})')
            errados = [d for d, tem in m['pontos'] if (p.evaluate(CONTAR, ['Samuel', '', d, False])['abertas'] > 0) != tem]
            ok(not errados, f'7. {largura} px: o ponto só nos dias com tarefa aberta' + (f' — errados: {errados}' if errados else ''))
            if HOJE.weekday() < 5:
                ok(m['rotCel'] and m['sdRot'], f'7. {largura} px: as rotinas entram na lista (e saem da coluna)')
            ok(m['acoes'], f'7. {largura} px: a linha sem os botões do lado (tocar na linha abre a tarefa)')
            p.close()

        b.close()
    srv.shutdown()
    for e in ERROS: print('  ✗ erro de JavaScript:', e)
    print(f'\n{falhas + len(ERROS)} falha(s).' if falhas or ERROS else '\nTudo certo.')
    sys.exit(1 if falhas or ERROS else 0)

if __name__ == '__main__':
    main()
