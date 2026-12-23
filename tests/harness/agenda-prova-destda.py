"""A conta da SEDIF/DeSTDA na tarefa, na Agenda (23/12/2026, assets/js/destda-prova.js). Sem login e sem banco: o mock do conferir.py,
entrando como a Thalia, com o relógio parado na quarta (23/12/2026), e as tarefas, as notas e as empresas inventadas.

    python tests/harness/agenda-prova-destda.py [--fotos]

Confere:
  1. o grupo das tarefas do dia diz, sem cor, quantas têm DIFAL, ICMS-ST e nada a recolher e, em amarelo, quantas esperam uma nota;
     cada tarefa diz a conta da empresa, a mesma da tela;
  2. o editor: a linha, a nota com o dia da lista da Domínio e o caminho pra conferência, no mês e na empresa;
  3. nenhum botão de concluir em lote por causa da conta (ela não prova que a declaração foi entregue), fora o das que o RS dispensa: as
     sem nenhuma nota de fora do RS no mês, com o porquê no histórico de cada uma; a com nota de fora a 12% não entra;
  4. a tela da conferência pelo endereço da tarefa: a empresa com DIFAL aberta, na tela e com o foco; a sem nada a recolher, na lista
     dela; a que não está na conferência, a tela como sempre;
  5. a leitura que falha deixa a Agenda como era; a que demora não segura a lista e chega depois;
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

QUARTA = '2026-12-23T10:00:00'
TOUR = "(() => { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).startsWith('mr_tour_') ? 'ok' : g.call(this, k); }; })()"
DESTDA = 'SEDIF/DESTDA - SIMPLES NACIONAL'
NOMES = {'e1': 'ALFA (teste) LTDA', 'e2': 'BETA (teste) LTDA', 'e3': 'GAMA (teste) LTDA', 'e4': 'DELTA (teste) LTDA', 'e5': 'ÉPSILON (teste) LTDA',
         'e6': 'ZETA (teste) LTDA', 'e7': 'ETA (teste) LTDA'}
DOC = {k: str(i + 1) * 8 + '0001' + str(i + 1) * 2 for i, k in enumerate(NOMES)}

def T(id, titulo, prazo, cli, prioridade='media', **extra):
    t = {'id': id, 'titulo': titulo, 'setor': 'fiscal', 'responsavel': 'Thalia', 'prazo': prazo, 'status': 'pendente', 'prioridade': prioridade,
         'cliente_id': 'c-' + id, 'clientes': {'nome_principal': cli, 'documento': DOC.get(id, '00000000000000')}, 'origem': 'recorrente', 'obrigacao_id': 'o-destda',
         'competencia_fiscal': '11/2026', 'proposta_id': None, 'hora': None, 'transicao_id': None, 'posicao': 500, 'concluida_em': None, 'concluida_por': None}
    t.update(extra)
    return t
TAREFAS = [T('a1', 'Uma tarefa qualquer', '2026-12-23', 'OUTRA (teste) LTDA', 'alta', obrigacao_id=None)] + [T(k, DESTDA, '2026-12-23', v) for k, v in NOMES.items()]

def N(id, emp, uf, **extra):
    n = {'id': id, 'cliente_id': 'c-' + emp, 'chave': 'CH' + id, 'modelo': '55', 'tipo': 'entrada', 'status': 'autorizada', 'emit_uf': uf, 'emit_doc': '99999999000199', 'emit_nome': 'FORNECEDOR (teste) SA',
         'dest_doc': DOC[emp], 'data_emissao': '2026-11-10', 'numero': id[1:], 'data_entrada': '2026-11-12', 'entrada_origem': 'dominio', 'entrada_por': 'ponte', 'entrada_em': '2026-11-13T10:00:00Z'}
    n.update(extra)
    return n
NOTAS = [N('n1', 'e1', 'SP'), N('n2', 'e2', 'RS'), N('n3', 'e3', 'SC'), N('n5', 'e5', 'PR'), N('n6', 'e6', 'RS'), N('n7', 'e7', 'SP')]
def I(nota, ncm, desc, base, aliq):
    return {'documento_id': nota, 'n_item': 1, 'ncm': ncm, 'cest': None, 'descricao': desc, 'cfop': '6102', 'valor_total': base, 'icms_base': base, 'icms_aliquota': aliq, 'icms_valor': round(base * aliq / 100, 2), 'icms_st_base': None, 'icms_st_valor': 0}
ITENS = [I('n1', '39269090', 'PEÇA PLÁSTICA', 1000, 4), I('n3', '23091000', 'RAÇÃO CÃO ADULTO', 1000, 12), I('n5', '39269090', 'PEÇA PLÁSTICA', 300, 12), I('n7', '39269090', 'PEÇA PLÁSTICA', 700, 12)]
REGRAS = [{'id': 'r1', 'nome': 'Ração pet', 'ncm': '23091000', 'ufs': ['SC'], 'ativo': True, 'observacao': None, 'nomes_entram': [], 'nomes_fora': []}]
LISTA = [{'cliente_id': 'c-e5', 'chave': '41261199999999000199550010000000771000000770', 'entrada': '2026-11-20', 'visto_em': '2026-12-22T10:05:00Z', 'saiu_em': None}]
CLIENTES = [{'id': 'c-' + k, 'nome_principal': v, 'nome_fantasia': None, 'documento': DOC[k], 'regime_tributario': 'Simples Nacional', 'tipo_pessoa': 'PJ', 'status': 'ativo'} for k, v in NOMES.items()]
CARTEIRA = [{'cliente_id': 'c-' + k, 'entrada': '2025-01-01', 'saida': None} for k in NOMES]
SEMEAR = """
(() => {
  window.__mockEmail = 'fiscal@macedoereis.com.br';
  const S = %s;
  let db;
  Object.defineProperty(window, '__mockDb', { configurable: true, get() { return db; }, set(v) {
    db = v;
    // só as daqui contam como da Thalia
    v.tarefas = v.tarefas.filter(t => t.responsavel !== 'Thalia').concat(S.tarefas.map(t => ({ ...t })));
    ['nf_documentos', 'nf_itens', 'destda_regras_st', 'nf_entradas_dominio', 'carteira_info'].forEach(k => { v[k] = S[k].map(l => ({ ...l })); });
    v.destda_sem_notas = [];
    // a ZETA e a ETA ligadas à Domínio: só com elas a conferência garante que não falta nota de fora do RS
    v.dominio_empresas = [{ codigo: 906, cliente_id: 'c-e6' }, { codigo: 907, cliente_id: 'c-e7' }];
    v.dominio_mensal = v.dominio_empresas.map(d => ({ codigo: d.codigo, cliente_id: d.cliente_id, competencia: '2026-11', notas_entrada: 4, notas_saida: 30, compras: 900, ativo_e_consumo: 0, outras_entradas: 0, devolucoes_de_venda: 0, icms_st_saidas: 0 }));
    v.obrigacoes_fiscais = (v.obrigacoes_fiscais || []).filter(o => !/destda/i.test(o.nome || '')).concat([{ id: 'o-destda', nome: 'SEDIF/DESTDA - SIMPLES NACIONAL', ativo: true }]);
    v.cliente_obrigacoes = S.clientes.map((c, i) => ({ id: 'v' + i, cliente_id: c.id, obrigacao_id: 'o-destda', ativo: true, responsavel: 'Thalia' }));
    v.clientes = S.clientes.map(l => ({ ...l }));
  } });
})();
""" % json.dumps({'tarefas': TAREFAS, 'nf_documentos': NOTAS, 'nf_itens': ITENS, 'destda_regras_st': REGRAS, 'nf_entradas_dominio': LISTA, 'carteira_info': CARTEIRA, 'clientes': CLIENTES}, ensure_ascii=False)

GRUPO = """() => { const x = [...document.querySelectorAll('main .ag-lote')].find(l => l.querySelector('[data-taskid="e1"]')); if (!x) return null;
  return { neutras: [...x.querySelectorAll('.ag-lote-cab .t-cobrar')].map(c => c.textContent), falta: [...x.querySelectorAll('.ag-lote-cab .st-pend')].map(c => c.textContent), provadas: !!x.querySelector('[data-lote-provadas]'),
    itens: Object.fromEntries([...x.querySelectorAll('.ag-item')].map(i => [i.dataset.taskid, [...i.querySelectorAll('.t-cobrar, .st-pend, .st-ok')].map(c => (c.classList.contains('st-pend') ? '! ' : '') + c.textContent).join('|')])),
    verdes: [...x.querySelectorAll('.ag-lote-cab .st-ok')].map(c => c.textContent), botao: [...x.querySelectorAll('[data-lote-provadas]')].map(c => c.textContent.trim()) }; }"""
FICHA = """() => { const w = document.getElementById('dProvaWrap');
  return { t: w.hidden ? null : w.childNodes[0].textContent, neutra: w.classList.contains('cobrar') && !w.classList.contains('pend'), nota: (w.querySelector('small') || {}).textContent || '',
    links: [...w.querySelectorAll('a')].map(a => [a.textContent, a.getAttribute('href')]) }; }"""
# a empresa do endereço, na conferência: a marcada, se está à vista abaixo da barra do alto e onde está o foco
PEDIDA = """() => { const x = document.querySelector('.ds-pedida'); if (!x) return null; const r = x.getBoundingClientRect(), topo = document.querySelector('.topbar').getBoundingClientRect().bottom;
  return { id: x.dataset.empresa || x.dataset.de, aberta: x.classList.contains('is-open'), corpo: (x.querySelector('.ds-emp-corpo') || x).innerText.replace(/\\s+/g, ' ').trim(), vista: r.top >= topo - 1 && r.top < innerHeight,
    foco: x === document.activeElement || x.contains(document.activeElement), quantas: document.querySelectorAll('.ds-pedida').length, abertas: document.querySelectorAll('.ds-emp.is-open').length }; }"""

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
            p.clock.set_fixed_time(QUARTA)
            p.add_init_script(TOUR)
            p.add_init_script(SEMEAR)
            if antes: p.add_init_script(antes)
            p.on('pageerror', lambda e: erros.append(str(e)))
            return p
        COM_FOCO = "() => { const x = document.querySelector('.ds-pedida'); return x && x.contains(document.activeElement); }"
        COM_ETIQUETA = "() => document.querySelector('main .ag-lote-cab .t-cobrar')"

        p = nova()
        p.goto(base + 'agenda.html')
        p.wait_for_function(COM_ETIQUETA, timeout=10000)
        print('1. O grupo do dia')
        g = p.evaluate(GRUPO)
        ok(g is not None and set(g['itens']) == set(NOMES), f'o grupo, com as 7 empresas ({g and list(g["itens"])})')
        if g:
            ok(g['neutras'] == ['1 com DIFAL', '1 com ICMS-ST', '2 sem nada a recolher'] and g['falta'] == ['2 a importar ou conferir'], f'quantas de cada, e em amarelo as que esperam uma nota ({g["neutras"]}, {g["falta"]})')
            ok(g['itens'] == {'e1': 'DIFAL R$ 130,00', 'e2': 'Nada a recolher', 'e3': 'ICMS-ST R$ 50,00', 'e4': '! Sem as notas de entrada do mês', 'e5': '! 1 nota a importar', 'e6': '✓ Dispensada: sem compra de fora', 'e7': 'Nada a recolher'}, f'cada uma com a conta dela ({g["itens"]})')
            ok(g['verdes'] == ['✓ 1 dispensada, sem compra de fora do RS'] and g['botao'] == ['Concluir essa'], f'só as que o RS dispensa têm o botão de concluir ({g["verdes"]}, {g["botao"]})')
        if fotos: p.screenshot(path=str(fotos / 'agenda-destda-dia.png'))

        print('2. O editor')
        p.evaluate("() => document.querySelector('main [data-taskid=\"e1\"] [data-abrir], main [data-abrir=\"e1\"]').click()")
        p.wait_for_selector('#detOverlay.is-open', timeout=5000)
        p.wait_for_timeout(200)
        e = p.evaluate(FICHA)
        ok(e['t'] == 'Na conferência de 11/2026, DIFAL de R$ 130,00 (1 nota de fora do RS a 4%).' and e['neutra'], f'a linha, sem cor ({e["t"]!r})')
        ok(e['nota'].startswith('É a conta da Conferência SEDIF/DeSTDA, pelas notas de entrada que estão no sistema e pela lista da Domínio de 22/12/2026: confira nela antes de declarar.') and 'a apuração assistida do Simples (ASN), no e-CAC da Receita Estadual, transmitida até o dia 28, vale no lugar da DeSTDA do mês.' in e['nota'], f'de onde vem a conta, e a ASN no lugar da DeSTDA ({e["nota"]!r})')
        ok(e['links'] == [['Abrir na conferência\u00a0→', 'fiscal-destda.html?mes=2026-11&empresa=c-e1']], f'o caminho, no mês e na empresa ({e["links"]})')
        if fotos: p.screenshot(path=str(fotos / 'agenda-destda-ficha.png'))

        print('3. As que o RS dispensa')
        p.evaluate("() => document.querySelector('#detOverlay [data-janela-fechar], #detOverlay .fa-modal-close, #dFechar')?.click()")
        p.keyboard.press('Escape')
        p.wait_for_timeout(200)
        p.evaluate("() => document.querySelector('main [data-taskid=\"e6\"] [data-abrir], main [data-abrir=\"e6\"]').click()")
        p.wait_for_selector('#detOverlay.is-open', timeout=5000)
        p.wait_for_timeout(200)
        e = p.evaluate(FICHA)
        ok(e['t'].startswith('✓ Nenhuma nota de entrada de fora do RS em 11/2026: ') or e['t'].startswith('Nenhuma nota de entrada de fora do RS em 11/2026: '), f'o editor diz por quê, com a base ({e["t"]!r})')
        ok('IN DRP 45/1998' in e['t'] and ': confira nela antes de concluir. Abrir' in e['nota'] and 'ASN' not in e['nota'], f'e manda conferir antes de concluir ({e["nota"]!r})')
        if fotos: p.screenshot(path=str(fotos / 'agenda-destda-dispensada.png'))
        p.keyboard.press('Escape')
        p.wait_for_timeout(200)
        if p.locator('main .ag-lote.aberto [data-lote-provadas]').count() == 0: p.click('main .ag-lote-t')   # com mais de 5, o grupo abre fechado
        p.click('main .ag-lote [data-lote-provadas]')
        p.wait_for_function("() => getComputedStyle(document.getElementById('loOverlay')).display !== 'none'", timeout=5000)
        obs = p.input_value('#loObs')
        ok(obs == 'Dispensada: sem compra de fora do RS em 11/2026 (IN DRP 45/1998, item 1.1.1, da IN RE 71/2023).', f'a janela já vem com o porquê pro histórico ({obs!r})')
        ok(p.inner_text('#loTitulo') == 'Concluir 1 tarefa', f'e é só a dispensada ({p.inner_text("#loTitulo")!r})')
        if fotos: p.screenshot(path=str(fotos / 'agenda-destda-lote.png'))
        p.click('#loConfirmar')
        p.wait_for_function("() => (window.__mockDb.tarefas.find(t => t.id === 'e6') || {}).status === 'concluida'", timeout=5000)
        p.wait_for_function("() => window.__mockDb.tarefa_historico.some(h => h.tarefa_id === 'e6')", timeout=5000)
        d = p.evaluate("() => ({ outras: window.__mockDb.tarefas.filter(t => /^e[1-57]$/.test(t.id)).every(t => t.status === 'pendente'), hist: window.__mockDb.tarefa_historico.filter(h => h.tarefa_id === 'e6').map(h => h.descricao) })")
        ok(d['outras'] and len(d['hist']) == 1 and d['hist'][0].endswith('Dispensada: sem compra de fora do RS em 11/2026 (IN DRP 45/1998, item 1.1.1, da IN RE 71/2023).'), f'conclui só ela, com o porquê no histórico ({d})')
        p.wait_for_timeout(400)
        p.keyboard.press('Escape')
        p.wait_for_timeout(200)
        p.evaluate("() => document.querySelector('main [data-taskid=\"e1\"] [data-abrir], main [data-abrir=\"e1\"]').click()")
        p.wait_for_selector('#detOverlay.is-open', timeout=5000)

        print('4. A conferência pelo endereço da tarefa')
        p.click('#dProvaWrap a')
        p.wait_for_selector('.ds-pedida', timeout=10000)
        p.wait_for_function(COM_FOCO, timeout=5000)
        d = p.evaluate(PEDIDA)
        ok(d['id'] == 'c-e1' and d['aberta'] and d['abertas'] == 1 and d['quantas'] == 1 and '130,00' in d['corpo'], f'a empresa com o DIFAL, aberta, e só ela ({d})')
        ok(d['vista'] and d['foco'], 'à vista, abaixo da barra do alto, e com o foco')
        if fotos: p.screenshot(path=str(fotos / 'destda-pedida.png'))
        p.close()
        for alvo, trecho in (('e2', 'BETA (teste) LTDA'), ('e4', 'DELTA (teste) LTDA'), ('e6', 'DeSTDA dispensada: nenhuma nota de fora do RS no mês')):
            p = nova(1200, 500)
            p.goto(base + 'fiscal-destda.html?mes=2026-11&empresa=c-' + alvo)
            p.wait_for_selector('.ds-pedida', timeout=10000)
            p.wait_for_function(COM_FOCO, timeout=5000)
            d = p.evaluate(PEDIDA)
            ok(d['id'] == 'c-' + alvo and trecho in d['corpo'] and d['vista'] and d['foco'] and d['abertas'] == 0, f'{trecho}: na lista em que ela está, à vista e com o foco ({d})')
            if alvo == 'e6':
                bloco = p.evaluate("() => [...document.querySelectorAll('.ds-vazio')].map(x => x.textContent).join(' ')")
                ok('Uma sem operação que a DeSTDA declara: nenhuma nota de fora do RS no mês' in bloco and 'O Estado dispensa a declaração do mês (IN DRP 45/1998, item 1.1.1, da IN RE 71/2023)' in bloco, f'e embaixo da lista, por que o Estado dispensa ({bloco[:260]!r})')
                if fotos: p.screenshot(path=str(fotos / 'destda-dispensada.png'), full_page=True)
            p.close()
        p = nova()
        p.goto(base + 'fiscal-destda.html?mes=2026-11&empresa=nao-existe')
        p.wait_for_selector('#lista .ds-emp', timeout=10000)
        ok(p.evaluate(PEDIDA) is None and p.locator('.ds-emp.is-open').count() == 0, 'a que não está na conferência: a tela como sempre, recolhida')
        p.close()

        print('5. A leitura que falha e a que demora')
        p = nova(antes="window.__mockErroTabela = { nf_itens: 'permission denied for table nf_itens' };")
        p.goto(base + 'agenda.html')
        p.wait_for_selector('main .ag-lote', timeout=10000)
        p.wait_for_timeout(600)
        g = p.evaluate(GRUPO)
        ok(g is not None and not g['neutras'] and not g['falta'] and not g['botao'] and len(g['itens']) == 7 and not any(g['itens'].values()), f'a que falha: a Agenda como era ({g})')
        p.close()
        p = nova()
        p.route('**/assets/js/destda-prova.js', lambda rota: rota.fulfill(content_type='text/javascript', body=(pathlib.Path(__file__).resolve().parents[2] / 'assets/js/destda-prova.js').read_text('utf-8')
                .replace('export async function carregarProvasDestda(supabase, tarefas, { hoje, agora = Date.now() } = {}) {', 'export async function carregarProvasDestda(supabase, tarefas, { hoje, agora = Date.now() } = {}) {\n  await new Promise(r => setTimeout(r, 1800));')))
        p.goto(base + 'agenda.html')
        p.wait_for_selector('main .ag-lote', timeout=10000)
        antes = p.evaluate("() => document.querySelectorAll('main .ag-lote-cab .t-cobrar').length")
        p.wait_for_function(COM_ETIQUETA, timeout=8000)
        ok(antes == 0, 'a que demora não segura a lista, e as etiquetas chegam depois')
        p.close()

        print('6. No celular')
        p = nova(390, 844)
        p.goto(base + 'agenda.html')
        p.wait_for_function(COM_ETIQUETA, timeout=10000)
        w = p.evaluate("() => [document.documentElement.scrollWidth, innerWidth]")
        ok(w[0] <= w[1], f'sem rolar de lado ({w})')
        if fotos: p.screenshot(path=str(fotos / 'agenda-destda-celular.png'), full_page=True)
        p.close()
        b.close()
    srv.shutdown()
    ok(not erros, f'nenhum erro de JavaScript ({erros[:3]})')
    print('TUDO OK' if not falhas else f'{falhas} FALHA(S)')
    return 1 if falhas else 0

if __name__ == '__main__':
    sys.exit(main())
