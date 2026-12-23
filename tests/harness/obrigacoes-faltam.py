"""
Teste de quem falta em cada obrigação (23/12/2026), na tela Obrigações fiscais — sem login e sem banco (mesmo mock do
conferir.py; as empresas são inventadas e o relógio está parado em 23/12/2026).

    python tests/harness/obrigacoes-faltam.py [--fotos]

A regra pura (assets/js/obrigacoes-faltam.js) tem o teste dela (tests/obrigacoes-faltam.test.mjs); aqui, a tela:
  1. a faixa embaixo da barra: uma pílula por obrigação com quem falta, a que falta em mais empresas primeiro; a etiqueta
     no título de cada obrigação e o botão na caixa dela; a obrigação sem regra (a guia) não tem nada disso;
  2. a janela da DASN: a frase da lei, as empresas marcadas, a que sai da carteira desmarcada com o porquê, a que tem o
     vínculo desligado fora da lista, quem cuida já escolhido (o que cuida da maioria), o nome com HTML como texto, sem a
     tarefa do mês (ela vence em maio) — e o Copiar a lista;
  3. ligar nas marcadas: um vínculo por empresa, com quem cuida; a pílula some (só sobra a desmarcada) e o Desfazer tira os
     vínculos e a traz de volta;
  4. o MIT, que vence no mês da tela: a matriz aparece e a filial não, a sem faturamento vem desmarcada; com a caixa da
     tarefa marcada, ela nasce no dia da obrigação, e o Desfazer a leva junto;
  5. o banco que falha no meio: diz em quantas ligou, o porquê, e a lista fica com as que faltam;
  6. o caminho: ?obrigacao=<id>&faltam=1 abre a janela, e só ?obrigacao=<id>, a caixa; ?faltam=<id>&faltam=<id> (o link do
     aviso do vigia) abre a primeira, e as outras vêm no botão Próxima;
  7. sem conseguir ler a carteira, a faixa diz e tem o Tentar de novo (nunca "não falta ninguém");
  8. a janela no celular: cabe, sem a página rolar de lado.
Nos temas escuro e claro. Termina com código 1 se alguma checagem falhar.
Pré-requisito: pip install playwright e python -m playwright install chromium
"""
import sys, pathlib
sys.dont_write_bytecode = True
try: sys.stdout.reconfigure(encoding='utf-8')
except Exception: pass
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from conferir import montar_site, servir, FOTOS

SEMEAR = r"""
(() => {
  let db;
  const cli = (id, nome, doc, regime, extra) => ({ id, nome_principal: nome, documento: doc, regime_tributario: regime, tipo_pessoa: 'PJ', status: 'ativo', ...extra });
  const semente = {
    clientes: [
      cli('m1', 'NOEMIA BORDADOS 11122233344', '41000000000101', 'MEI'), cli('m2', 'DORIVALDO FRETES <img src=x onerror="window.__xss=1">', '42000000000102', 'MEI'),
      cli('m3', 'ZULMIRA DOCES', '43000000000103', 'MEI'), cli('m4', 'QUITANDA QUE SAI', '44000000000104', 'MEI'), cli('m5', 'COSTURAS DA PRACA', '45000000000105', 'MEI'), cli('m6', 'FRETES DO MORRO', '46000000000106', 'MEI'),
      cli('p1', 'REDE MODELO LTDA', '51000000000151', 'Lucro Presumido'), cli('p2', 'REDE MODELO LTDA FILIAL', '51000000000232', 'Lucro Presumido'), cli('p3', 'HOLDING PARADA LTDA', '53000000000153', 'Lucro Presumido'),
      cli('s1', 'VENDINHA DO VALE LTDA', '61000000000161', 'Simples Nacional'),
      cli('x1', 'EMPRESA QUE JA SAIU', '71000000000171', 'MEI'),
    ],
    carteira_info: ['m1','m2','m3','m5','m6','p1','p2','p3','s1'].map(id => ({ cliente_id: id, entrada: '2025-01-01', saida: null }))
      .concat([{ cliente_id: 'm4', entrada: '2025-01-01', saida: '2026-12-31' }, { cliente_id: 'x1', entrada: '2024-01-01', saida: '2026-06-30' }]),
    obrigacoes_fiscais: [
      { id: 'dasn', nome: 'DASN-SIMEI - DECLARAÇÃO ANUAL MEI', periodicidade: 'anual', meses_vencimento: [5], dia_prazo: 31, gatilho_dias_antes: 0, ativo: true, regimes_aplicaveis: ['MEI'], competencia_offset_meses: 0, competencia_formato: 'AAAA' },
      { id: 'mit', nome: 'MIT', periodicidade: 'mensal', meses_vencimento: [1,2,3,4,5,6,7,8,9,10,11,12], dia_prazo: 31, gatilho_dias_antes: 0, ativo: true, regimes_aplicaveis: ['LUCRO PRESUMIDO'], competencia_offset_meses: 1 },
      { id: 'pgdas', nome: 'PGDAS', periodicidade: 'mensal', meses_vencimento: [1,2,3,4,5,6,7,8,9,10,11,12], dia_prazo: 1, gatilho_dias_antes: 0, ativo: true, regimes_aplicaveis: ['SIMPLES NACIONAL'], competencia_offset_meses: 1 },
      { id: 'guia', nome: 'GUIA DE IMPOSTOS - WHATS', periodicidade: 'mensal', meses_vencimento: [1,2,3,4,5,6,7,8,9,10,11,12], dia_prazo: 13, gatilho_dias_antes: 0, ativo: true, regimes_aplicaveis: ['SIMPLES NACIONAL'], competencia_offset_meses: 1 },
    ],
    cliente_obrigacoes: [
      { id: 'v1', cliente_id: 'm6', obrigacao_id: 'dasn', responsavel: 'Thalia', dia_prazo_override: null, ativo: true, clientes: { nome_principal: 'FRETES DO MORRO' } },
      { id: 'v2', cliente_id: 'm5', obrigacao_id: 'dasn', responsavel: 'Thalia', dia_prazo_override: null, ativo: false, clientes: { nome_principal: 'COSTURAS DA PRACA' } },
      { id: 'v3', cliente_id: 's1', obrigacao_id: 'pgdas', responsavel: 'Thalia', dia_prazo_override: null, ativo: true, clientes: { nome_principal: 'VENDINHA DO VALE LTDA' } },
    ],
    dominio_mensal: [
      { codigo: 1, cliente_id: 'p1', competencia: '2026-11', receita_bruta: 45000, receita_mercadorias: 45000 },
      { codigo: 2, cliente_id: 'p2', competencia: '2026-11', receita_bruta: 21000, receita_mercadorias: 21000 },
      { codigo: 3, cliente_id: 'p3', competencia: '2026-11', receita_bruta: 0, receita_mercadorias: 0 },
    ],
    nf_documentos: [], tarefas: [],
  };
  Object.defineProperty(window, '__mockDb', { configurable: true, get() { return db; }, set(v) { db = v; Object.assign(db, JSON.parse(JSON.stringify(semente))); } });
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async t => { window.__copiado = t; } } });
})();
"""
SEM_TOUR = "(() => { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).startsWith('mr_tour_') ? 'ok' : g.call(this, k); }; })();"

falhas = 0
def ok(cond, msg):
    global falhas
    print(('  ✓ ' if cond else '  ✗ ') + msg)
    if not cond: falhas += 1

def main():
    from playwright.sync_api import sync_playwright
    fotos = '--fotos' in sys.argv
    montar_site()
    srv, porta = servir(); base = f'http://127.0.0.1:{porta}/'
    erros = []
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        def abrir(tema, busca='', largura=1300, altura=900, antes=''):
            p = b.new_page(viewport={'width': largura, 'height': altura})
            p.on('pageerror', lambda e: erros.append(f'{tema}: {e}'))
            p.clock.set_fixed_time('2026-12-23T09:00:00-03:00')
            p.add_init_script(f"localStorage.setItem('mr_tema', '{tema}'); " + SEM_TOUR)
            p.add_init_script(SEMEAR)
            if antes: p.add_init_script(antes)
            p.goto(base + 'fiscal-obrigacoes.html' + busca)
            p.wait_for_selector('.obr-item', timeout=8000)
            return p
        def pilulas(p): return [x.strip() for x in p.eval_on_selector_all('#obFaltam button[data-faltam-rid]', 'l => l.map(e => e.innerText.replace(/\\s+/g, " "))')]
        def itens(p): return p.eval_on_selector_all('#fltLista .flt-item', 'l => l.map(e => [e.querySelector("input").dataset.id, e.querySelector("input").checked, e.innerText.replace(/\\s+/g, " ").trim()])')

        for tema in ('escuro', 'claro'):
            print(f'[{tema}]')
            p = abrir(tema)
            db = lambda js: p.evaluate(js)
            p.wait_for_selector('#obFaltam button[data-faltam-rid]', timeout=6000)
            if fotos: p.screenshot(path=str(FOTOS / f'obrigacoes-faltam-{tema}.png'))

            ok(p.evaluate("() => new Set([...document.querySelectorAll('.obr-toolbar > :not(.sp)')].map(e => { const r = e.getBoundingClientRect(); return Math.round((r.top + r.bottom) / 2 / 8); })).size") == 1, 'a barra numa linha só a 1300 px')

            # 1. a faixa, a etiqueta e o botão
            ok(p.inner_text('#obFaltam').startswith('Empresas da carteira sem a obrigação do regime:') and pilulas(p) == ['DASN-SIMEI 3', 'MIT 1'],
               f'1. uma pílula por obrigação, a que falta em mais empresas primeiro ({pilulas(p)})')
            ok('faltam 3 empresas' in p.inner_text('.obr-item[data-rid="dasn"] .obr-head') and 'falta 1 empresa' in p.inner_text('.obr-item[data-rid="mit"] .obr-head')
               and 'falta' not in p.inner_text('.obr-item[data-rid="guia"] .obr-head') and 'falta' not in p.inner_text('.obr-item[data-rid="pgdas"] .obr-head'), '1. a etiqueta no título, só nas que têm quem falta')
            p.click('.obr-head[data-rid="dasn"]')
            ok(p.inner_text('.obr-item[data-rid="dasn"] [data-faltam-rid]') == 'Quem falta: 4 empresas', '1. o botão na caixa conta também a desmarcada')

            # 2. a janela da DASN
            p.click('#obFaltam [data-faltam-rid="dasn"]'); p.wait_for_selector('#fltLista .flt-item', timeout=5000)
            if fotos: p.screenshot(path=str(FOTOS / f'obrigacoes-faltam-janela-{tema}.png'))
            l = itens(p); corpo = p.inner_text('#fltCorpo')
            ok('Todo MEI entrega, uma vez por ano, também sem faturamento.' in corpo and 'Prazo: dia 31 de maio' in corpo, '2. a frase da lei e o prazo da obrigação')
            ok([x[0] for x in l] == ['m2', 'm1', 'm3', 'm4'] and [x[1] for x in l] == [True, True, True, False], f'2. pelo nome, as desmarcadas no fim ({[(x[0], x[1]) for x in l]})')
            ok('sai da carteira em 31/12/2026' in l[3][2], '2. a que sai vem desmarcada, com o porquê')
            ok(not any(x[0] in ('m5', 'm6', 'x1') for x in l), '2. a ligada, a desligada e a que já saiu ficam fora')
            ok('<img src=x' in l[0][2] and not db('() => window.__xss') and l[1][2] == 'NOEMIA BORDADOS', f'2. o nome com HTML entra como texto, e o do MEI sem o CPF ({l[1][2]})')
            ok(p.input_value('#fltResp') == 'Thalia' and p.inner_text('#fltLigar') == 'Ligar nas 3 marcadas' and p.is_enabled('#fltLigar'), '2. quem cuida da maioria já vem escolhido')
            ok(not p.query_selector('#fltTarefa'), '2. a DASN não vence no mês da tela: sem a caixa da tarefa')
            p.click('#fltCopiar'); p.wait_for_timeout(100)
            ok(db('() => window.__copiado').startswith('DASN-SIMEI: 3 empresas da carteira sem a obrigação ligada\n• DORIVALDO') and p.inner_text('#fltCopiar') == '✓ Copiada', '2. o Copiar a lista leva as marcadas')
            p.select_option('#fltResp', ''); ok(p.is_disabled('#fltLigar') and 'Escolha quem cuida' in p.inner_text('#fltMsg'), '2. sem quem cuida, não liga')
            p.select_option('#fltResp', 'Adaini')
            p.click('#fltTodas'); ok(p.is_disabled('#fltLigar') and p.inner_text('#fltTodas') == 'Marcar todas', '2. sem nenhuma marcada, não liga')
            p.click('#fltTodas'); p.uncheck('#fltLista input[data-id="m4"]')
            ok(p.inner_text('#fltLigar') == 'Ligar nas 3 marcadas', '2. marcar todas e tirar uma')

            # 3. ligar e desfazer
            p.click('#fltLigar'); p.wait_for_selector('#fltDesfazer', timeout=6000)
            v = db("() => window.__mockDb.cliente_obrigacoes.filter(v => v.obrigacao_id === 'dasn' && ['m1','m2','m3'].includes(v.cliente_id)).map(v => [v.cliente_id, v.ativo, v.responsavel, v.dia_prazo_override])")
            ok(sorted(x[0] for x in v) == ['m1', 'm2', 'm3'] and all(x[1:] == [True, 'Adaini', None] for x in v), f'3. um vínculo por empresa, com quem cuida ({v})')
            ok('✓ DASN-SIMEI ligada em 3 empresas, com Adaini.' in p.inner_text('#fltCorpo') and pilulas(p) == ['MIT 1'] and not db('() => window.__mockDb.tarefas.length'), '3. o aviso; a pílula some, porque só sobra a desmarcada; nenhuma tarefa')
            ok(p.inner_text('#fltProxima') == 'Próxima: MIT (1)', '3. a próxima com quem falta, num clique')
            p.click('#fltDesfazer'); p.wait_for_function("() => document.getElementById('fltCorpo').innerText.includes('Desfeito')", timeout=6000)
            ok('NOEMIA BORDADOS 11122233344' not in p.inner_text('#fltCorpo') and '3 empresas voltaram a ficar sem a obrigação' in p.inner_text('#fltCorpo') and db("() => window.__mockDb.cliente_obrigacoes.filter(v => v.obrigacao_id === 'dasn').length") == 2 and pilulas(p) == ['DASN-SIMEI 3', 'MIT 1'], '3. o Desfazer tira os vínculos, e a pílula volta')
            p.click('#fltFechar'); ok(not p.is_visible('#fltOverlay'), '3. o Fechar')

            # 4. o MIT, com a tarefa do mês
            p.click('#obFaltam [data-faltam-rid="mit"]'); p.wait_for_selector('#fltLista .flt-item', timeout=5000)
            l = itens(p)
            ok([(x[0], x[1]) for x in l] == [('p1', True), ('p3', False)] and 'sem faturamento no Domínio' in l[1][2], f'4. a matriz marcada, a filial fora, a sem faturamento desmarcada ({l})')
            ok('Criar já a tarefa de 12/2026 (competência 11/2026, prazo 31/12/2026) de cada uma' in p.inner_text('#fltCorpo') and p.is_checked('#fltTarefa'), '4. a caixa da tarefa do mês, marcada')
            ok(p.input_value('#fltResp') == '' and p.is_disabled('#fltLigar'), '4. ninguém cuida do MIT ainda: a pessoa escolhe')
            p.select_option('#fltResp', 'Thalia'); p.click('#fltLigar'); p.wait_for_selector('#fltDesfazer', timeout=6000)
            t = db("() => window.__mockDb.tarefas.map(t => [t.cliente_id, t.obrigacao_id, t.competencia, t.prazo, t.responsavel, t.status])")
            ok(t == [['p1', 'mit', '2026-12', '2026-12-31', 'Thalia', 'pendente']] and 'e 1 tarefa criada' in p.inner_text('#fltCorpo'), f'4. a tarefa nasce com o vínculo ({t})')
            p.click('#fltDesfazer'); p.wait_for_function("() => document.getElementById('fltCorpo').innerText.includes('Desfeito')", timeout=6000)
            ok(not db('() => window.__mockDb.tarefas.length') and not db("() => window.__mockDb.cliente_obrigacoes.filter(v => v.obrigacao_id === 'mit').length"), '4. o Desfazer leva a tarefa e o vínculo')
            p.click('#fltFechar')

            # 5. o banco que falha no meio
            db("() => { window.__mockAntesDeInserir = t => { if (t === 'cliente_obrigacoes') window.__mockErroTabela = { cliente_obrigacoes: 'canceling statement due to statement timeout' }; }; }")
            p.click('#obFaltam [data-faltam-rid="dasn"]'); p.wait_for_selector('#fltLista .flt-item', timeout=5000)
            p.click('#fltLigar'); p.wait_for_selector('#fltCorpo .gen-err', timeout=6000)
            aviso = p.inner_text('#fltCorpo .gen-err')
            ok(aviso.startswith('Liguei em 1 empresa e parei: ') and 'statement timeout' not in aviso and len(itens(p)) == 3 and p.is_enabled('#fltLigar'), f'5. diz em quantas ligou e o porquê, e a lista fica com as que faltam ({aviso!r})')
            db("() => { window.__mockErroTabela = null; window.__mockAntesDeInserir = null; }")
            p.click('#fltLigar'); p.wait_for_selector('#fltDesfazer', timeout=6000)
            ok('ligada em 3 empresas' in p.inner_text('#fltCorpo'), '5. ligar de novo completa, e o aviso conta as três')
            p.close()

        # 6. o caminho
        print('[o caminho e o celular]')
        p = abrir('escuro', '?obrigacao=dasn&faltam=1'); p.wait_for_selector('#fltLista .flt-item', timeout=6000)
        ok(p.is_visible('#fltOverlay') and 'is-open' in p.get_attribute('.obr-item[data-rid="dasn"]', 'class'), '6. ?obrigacao=&faltam=1 abre a caixa e a janela')
        p.close()
        p = abrir('escuro', '?obrigacao=mit'); p.wait_for_selector('#obFaltam button', timeout=6000)
        ok(not p.is_visible('#fltOverlay') and 'is-open' in p.get_attribute('.obr-item[data-rid="mit"]', 'class'), '6. só ?obrigacao= abre a caixa')
        p.close()

        # o aviso do vigia (a empresa sem a obrigação do regime) leva as que faltam: a primeira, e as outras no Próxima
        p = abrir('escuro', '?faltam=mit&faltam=dasn'); p.wait_for_selector('#fltLista .flt-item', timeout=6000)
        ok(p.inner_text('#fltTitulo') == 'Quem falta: MIT' and all('is-open' in p.get_attribute(f'.obr-item[data-rid="{x}"]', 'class') for x in ('mit', 'dasn')), '6. o link do vigia abre quem falta na primeira')
        p.select_option('#fltResp', 'Thalia'); p.click('#fltLigar'); p.wait_for_selector('#fltProxima', timeout=6000)
        ok(p.inner_text('#fltProxima') == 'Próxima: DASN-SIMEI (3)', '6. e as outras em seguida')
        p.click('#fltProxima'); p.wait_for_selector('#fltLista .flt-item', timeout=6000)
        ok(p.inner_text('#fltTitulo').startswith('Quem falta: DASN-SIMEI') and len(itens(p)) == 4 and p.inner_text('#fltLigar') == 'Ligar nas 3 marcadas', '6. a próxima abre inteira')
        p.close()
        p = abrir('escuro', '?faltam=pgdas'); p.wait_for_selector('#fltProxima', timeout=6000)
        ok('já têm' in p.inner_text('#fltCorpo') and not p.is_visible('#fltLigar') and p.inner_text('#fltProxima') == 'Próxima: DASN-SIMEI (3)', '6. a que ninguém falta diz isso, com a próxima')
        p.close()

        # 7. sem conseguir ler
        p = abrir('escuro', antes="window.__mockErroTabela = { carteira_info: 'Failed to fetch' };"); p.wait_for_selector('#fltTentar', timeout=6000)
        ok('Não consegui conferir quem falta' in p.inner_text('#obFaltam') and not pilulas(p), '7. a leitura que falha é dita, nunca "não falta ninguém"')
        p.evaluate("() => { window.__mockErroTabela = null; }"); p.click('#fltTentar'); p.wait_for_selector('#obFaltam button[data-faltam-rid]', timeout=6000)
        ok(pilulas(p) == ['DASN-SIMEI 3', 'MIT 1'], '7. o Tentar de novo')
        p.close()
        # a leitura da carteira chega depois da tela: quem já está editando não perde o que digitou, e o destaque fica
        p = abrir('escuro', '?obrigacao=pgdas&cliente=s1', antes="window.__mockErroTabela = { carteira_info: 'Failed to fetch' };"); p.wait_for_selector('#fltTentar', timeout=6000)
        p.click('.obr-cli[data-vid="v3"] [data-edit="dia"]'); p.fill('.obr-cli[data-vid="v3"] .input-inline', '15')
        p.evaluate("() => { window.__mockErroTabela = null; document.getElementById('fltTentar').click(); }"); p.wait_for_selector('#obFaltam button[data-faltam-rid]', timeout=6000)
        m = p.evaluate("() => ({ campo: document.querySelector('.obr-cli[data-vid=\"v3\"] .input-inline')?.value, destaque: !!document.querySelector('.obr-cli[data-vid=\"v3\"].obr-destaque'), marca: document.querySelector('.obr-item[data-rid=\"dasn\"] .c-falta')?.textContent, botoes: document.querySelectorAll('.obr-item[data-rid=\"dasn\"] [data-faltam-rid]').length })")
        ok(m == {'campo': '15', 'destaque': True, 'marca': 'faltam 3 empresas', 'botoes': 1}, f'7. a leitura que chega depois não desfaz o que está sendo editado nem o destaque, e põe as marcas ({m})')
        p.close()

        # 8. o celular
        p = abrir('claro', '?obrigacao=dasn&faltam=1', 390, 700); p.wait_for_selector('#fltLista .flt-item', timeout=6000)
        if fotos: p.screenshot(path=str(FOTOS / 'obrigacoes-faltam-celular.png'))
        m = p.evaluate("""() => { const j = document.querySelector('#fltOverlay .fa-modal').getBoundingClientRect(), b = document.getElementById('fltLigar').getBoundingClientRect();
          return { lado: document.documentElement.scrollWidth - innerWidth, esq: j.left, dir: innerWidth - j.right, topo: j.top, pe: innerHeight - j.bottom, botao: innerHeight - b.bottom, corta: [...document.querySelectorAll('.flt-item')].some(e => e.scrollWidth > e.clientWidth + 1) }; }""")
        ok(m['lado'] <= 0 and min(m['esq'], m['dir'], m['topo'], m['pe'], m['botao']) >= 0 and not m['corta'], f'8. a janela cabe no celular ({m})')
        p.close(); b.close()
    srv.shutdown()
    ok(not erros, 'nenhum erro de JavaScript' + (': ' + '; '.join(erros[:3]) if erros else ''))
    print('\nResultado:', 'TUDO OK' if not falhas else f'{falhas} FALHA(S)')
    sys.exit(1 if falhas else 0)

if __name__ == '__main__':
    main()
