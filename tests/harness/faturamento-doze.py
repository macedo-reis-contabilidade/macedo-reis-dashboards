"""
O faturamento dos 12 meses, no papel (23/12/2026; assets/js/faturamento-janela.js e faturamento-doze.js) — sem login e sem
banco (o mock do conferir.py, com empresas e números inventados). O relógio fica parado em 23/12/2026.

    python tests/harness/faturamento-doze.py [--fotos]

Confere:
  1. na ficha, o botão da seção Domínio abre a janela: a empresa, os 12 meses até 11/2026, o total e a média, o que conferir
     (o PGDAS diferente) e os parcelamentos do relatório da Receita;
  2. o "Abrir pra imprimir" abre o papel noutra aba, com o cabeçalho do escritório e o botão de imprimir, e o que está nele
     é o que a janela mostrou; a declaração, com as assinaturas e sem as entradas; as marcas de cada papel são dele;
  3. o "Até" troca os 12 meses; os números copiados; sem a área de transferência, o texto selecionado;
  4. o Esc e o × fecham e o foco volta pro botão; o ?faturamento=1 abre uma vez só;
  5. na transição de saída, as empresas dela (uma por vez): a que veio há pouco sai com os meses do escritório anterior; a sem
     o Domínio diz que não há 12 meses; o &faturamento=1 abre a janela, e o atalho da tarefa também, sem recarregar;
  6. na transição de entrada, nem o botão nem a janela;
  7. a leitura que falha vira o aviso com o "Tentar de novo", nunca zero;
  8. a janela cabe na tela (1366 × 620 e 390 × 700), com o título e os botões à vista, sem rolagem de lado;
e nenhum erro de JavaScript.
Termina com código 1 se alguma checagem falhar. Pré-requisito: pip install playwright e python -m playwright install chromium
"""
import sys, pathlib, json
sys.dont_write_bytecode = True
try: sys.stdout.reconfigure(encoding='utf-8')
except Exception: pass
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from conferir import montar_site, servir, FOTOS

AGORA = '2026-12-23T12:00:00-03:00'
def meses(de, n):
    a, m = int(de[:4]), int(de[5:7]); out = []
    for _ in range(n):
        out.append(f'{a}-{m:02d}'); m += 1
        if m == 13: a, m = a + 1, 1
    return out
def linha(cod, cli, ym, m, s, d, c, t, ativo, outras):
    return {'codigo': cod, 'cliente_id': cli, 'competencia': ym, 'receita_mercadorias': m, 'receita_servicos': s, 'devolucoes': d, 'receita_bruta': round(m + s - d, 2), 'receita_simples': round(m + s - d, 2),
            'receita_exportacao': 0, 'compras': c, 'servicos_tomados': t, 'ativo_e_consumo': ativo, 'devolucoes_de_venda': d, 'outras_entradas': outras, 'valor_entradas': round(c + t + ativo + d + outras, 2),
            'funcionarios_ativos': 2, 'admissoes': 0, 'desligamentos': 0, 'afastados': 0, 'pro_labore': 1, 'notas_saida': 40, 'valor_saidas': m + s, 'notas_entrada': 20, 'valor_entradas_nf': c,
            'lancamentos': 90, 'ultimo_lancamento': ym + '-28', 'atualizado_em': '2026-12-23T10:53:00Z'}
M14 = meses('2025-11', 14)
RELATORIO = {'nome': 'COMÉRCIO MODELO ME', 'raiz': '11222333', 'documento': '11222333000181', 'emitido': '2026-12-07', 'hora': None, 'processos': [], 'debitos': [], 'suspensos': [], 'inscricoes': [], 'simples': [], 'certidao': None,
             'declaracoes': [], 'divergencias': [], 'cadastro': [], 'outras': [], 'sobras': [], 'inteiro': True,
             'parcelamentos': [{'orgao': 'Receita Federal', 'sistema': 'PARCSN', 'suspenso': True, 'numero': '1', 'nome': 'Parcelamento do Simples Nacional', 'modalidade': '', 'emAtraso': None, 'valor': None}]}
DADOS = {
    'dominio_empresas': [{'codigo': 41, 'cliente_id': 'c1', 'nome': 'COMÉRCIO MODELO ME', 'ativa': True}, {'codigo': 42, 'cliente_id': 'c2', 'nome': 'EMPRESA EXEMPLO LTDA', 'ativa': True}],
    'dominio_mensal': [linha(41, 'c1', ym, 30000 + i * 500, 1200.5, 100 if i % 4 == 0 else 0, 15000 + i * 120, 300, 80, 900 if i == 6 else 0) for i, ym in enumerate(M14)]
                    + [linha(42, 'c2', ym, *((0,) * 7 if ym < '2026-05' else (0, 8000 + i * 10, 0, 0, 150, 0, 0))) for i, ym in enumerate(M14)],
    'carteira_info': [{'cliente_id': 'c1', 'entrada': '2020-02-01', 'saida': '2026-12-31'}, {'cliente_id': 'c2', 'entrada': '2026-05-04', 'saida': '2026-12-31'}],
    'receita_pgdas': [{'cliente_id': 'c1', 'competencia': '2026-10', 'receita_mes': 36000, 'faturamento_em': '2026-11-18', 'transmitida_em': '2026-11-17', 'das_pago': True, 'consultado_em': '2026-11-23T12:00:00Z'}],
    'receita_debitos': [{'id': 'd1', 'cliente_id': 'c1', 'relatorio_em': '2026-12-07', 'situacao': 'ok', 'em_aberto': 0, 'sem_valor': 0, 'dados': RELATORIO}],
}
CLIENTES = {
    'c1': {'documento': '11222333000181', 'tipo_pessoa': 'PJ', 'regime_tributario': 'Simples Nacional', 'data_abertura': '2015-03-02', 'logradouro': 'Rua das Hortênsias', 'numero': '120', 'bairro': 'Centro', 'cidade': 'Três Coroas', 'uf': 'RS'},
    'c2': {'documento': '44555666000199', 'tipo_pessoa': 'PJ', 'regime_tributario': 'Lucro Presumido', 'data_abertura': '2018-06-01', 'cidade': 'Igrejinha', 'uf': 'RS'},
}
SEMEAR = """
(() => {
  let db;
  Object.defineProperty(window, '__mockDb', { configurable: true, get() { return db; }, set(v) {
    db = v;
    const extra = %s, clientes = %s;
    Object.keys(extra).forEach(k => { v[k] = (v[k] || []).filter(x => !extra[k].some(y => y.cliente_id && y.cliente_id === x.cliente_id)).concat(extra[k]); });
    (v.clientes || []).forEach(c => Object.assign(c, clientes[c.id] || {}));
    v.clientes.push({ id: 'c3', nome_principal: 'SEM NÚMEROS LTDA', documento: '77888999000111', tipo_pessoa: 'PJ', regime_tributario: 'Simples Nacional', status: 'ativo' });
    const T = (id, titulo, tipo) => ({ id, titulo, tipo, proposta_id: null, padrinho: null, inicio: '2026-12-01', previsao_fim: '2026-12-31', tera_funcionarios: false, contato: null, observacao: null,
      status: 'em_andamento', concluida_em: null, criado_em: '2026-12-01T12:00:00Z', transicao_empresas: [] });
    v.transicoes.push(T('00000000-0000-4000-8000-0000000000a1', 'SAEM AS TRÊS', 'saida'), T('00000000-0000-4000-8000-0000000000a2', 'CHEGA UMA', 'entrada'));
    v.transicao_empresas = [['a1', 'c1', 'COMÉRCIO MODELO ME'], ['a1', 'c2', 'EMPRESA EXEMPLO LTDA'], ['a1', 'c3', 'SEM NÚMEROS LTDA'], ['a2', 'c2', 'EMPRESA EXEMPLO LTDA']]
      .map(([t, c, n]) => ({ transicao_id: '00000000-0000-4000-8000-0000000000' + t, cliente_id: c, clientes: { nome_principal: n, cidade: 'Três Coroas' } }));
    v.tarefas.push({ id: '00000000-0000-4000-8000-0000000000b1', transicao_id: '00000000-0000-4000-8000-0000000000a1', setor: 'fiscal', titulo: 'Faturamento dos últimos 12 meses — enviar', fase: 'Entregar ao novo escritório', responsavel: 'Thalia',
      status: 'pendente', prazo: '2026-12-31', cliente_id: null, origem: 'transicao', tipo: 'tarefa', prioridade: 'media', posicao: 0, hora: null, proposta_id: null, concluida_em: null, concluida_por: null });
  } });
})();
""" % (json.dumps(DADOS), json.dumps(CLIENTES))
TOUR = "(() => { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).startsWith('mr_tour_') ? 'ok' : g.call(this, k); }; })()"
# a área de transferência de mentira; com __semCopia, ela recusa (como o navegador que não deixa)
COPIA = """
(() => {
  const area = { writeText: async t => { if (window.__semCopia) throw new Error('não'); window.__copiado = String(t); }, readText: async () => window.__copiado ?? '' };
  Object.defineProperty(navigator, 'clipboard', { configurable: true, get: () => area });
})();
"""
SAIDA, ENTRADA = '00000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-0000000000a2'

falhas = 0
def ok(cond, msg):
    global falhas
    print(('  ✓ ' if cond else '  ✗ ') + msg)
    if not cond: falhas += 1
def junta(t): return ' '.join(str(t or '').replace('\xa0', ' ').split())

def abrir_ficha(p, base, extra=''):
    p.goto(base + 'clientes/editar.html?id=c1' + extra)
    p.wait_for_function("() => document.documentElement.style.visibility === 'visible'", timeout=10000)

def pronta(p):
    p.wait_for_selector('#ovFat12.on', timeout=8000)
    p.wait_for_function("() => !document.getElementById('f12Tela').hidden || document.getElementById('f12Falha').textContent.trim()", timeout=8000)

def main():
    from playwright.sync_api import sync_playwright
    montar_site()
    srv, porta = servir(); base = f'http://127.0.0.1:{porta}/'
    erros = []
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        def pagina(largura=1400, altura=900, tema=None, antes=''):
            cx = b.new_context(viewport={'width': largura, 'height': altura}, timezone_id='America/Sao_Paulo')
            p = cx.new_page(); p.on('pageerror', lambda e: erros.append(str(e)))
            p.add_init_script(TOUR); p.add_init_script(SEMEAR); p.add_init_script(COPIA)
            if tema: p.add_init_script(f"localStorage.setItem('mr_tema', '{tema}')")
            if antes: p.add_init_script(antes)
            p.clock.set_fixed_time(AGORA)
            return p
        p = pagina()

        print('1. Na ficha da empresa')
        abrir_ficha(p, base)
        p.wait_for_selector('#sectionDominio:not([hidden]) #btnFat12', timeout=8000)
        p.click('#btnFat12'); pronta(p)
        emp = junta(p.inner_text('#f12Empresa'))
        ok(emp == 'COMÉRCIO MODELO ME CNPJ 11.222.333/0001-81 · Simples Nacional', f'a empresa, o CNPJ e o regime ({emp!r})')
        ok(not p.is_visible('#f12Empresas'), 'com uma empresa só, sem os botões de escolher')
        linhas = [junta(x) for x in p.locator('#f12Corpo tbody tr').all_inner_texts()]
        ok(len(linhas) == 12 and linhas[0] == '12/2025 R$ 31.700,50 R$ 15.500,00' and linhas[-1].startswith('11/2026 '), f'os 12 meses fechados, de 12/2025 a 11/2026 ({linhas[0]!r} … {linhas[-1]!r})')
        pe = [junta(x) for x in p.locator('#f12Corpo tfoot tr').all_inner_texts()]
        dela = [l for l in DADOS['dominio_mensal'] if l['cliente_id'] == 'c1' and '2025-12' <= l['competencia'] <= '2026-11']
        br = lambda v: f'{v:,.2f}'.replace(',', 'X').replace('.', ',').replace('X', '.')
        rec, ent = sum(l['receita_bruta'] for l in dela), sum(l['valor_entradas'] for l in dela)
        ok(pe == [f'Total R$ {br(rec)} R$ {br(ent)}', f'Média R$ {br(rec / 12)}'], f'o total e a média ({pe})')
        av = junta(p.inner_text('#f12Avisos'))
        out = next(l for l in dela if l['competencia'] == '2026-10')
        ok(av == f"Em 10/2026, o PGDAS declarou R$ 36.000,00 e o Domínio tem R$ {br(out['receita_bruta'])}. Confira antes de mandar.", f'o que conferir: o PGDAS diferente ({av!r})')
        nota = junta(p.inner_text('#f12Corpo .f12-nota'))
        ok('1 parcelamento federal vai junto, do relatório da Receita de 07/12/2026.' in nota, f'os parcelamentos, do relatório da Receita ({nota!r})')

        print('2. O papel')
        with p.expect_popup() as pop: p.click('#f12Abrir')
        w = pop.value; w.wait_for_selector('main.folha', timeout=8000)
        folha = junta(w.inner_text('main.folha'))
        ok(folha.startswith('Macedo & Reis Contabilidade CRC/RS 006418/O Três Coroas – RS Faturamento e entradas dos últimos 12 meses COMÉRCIO MODELO ME'), f'o cabeçalho do escritório e a empresa ({folha[:160]!r})')
        ok(f'Total' in folha and br(rec) in folha and br(ent) in folha, 'os totais são os da janela')
        ok('Parcelamento do Simples Nacional' in folha and 'Sem pendência' in folha and 'Domínio' not in folha, 'o parcelamento do relatório, sem o nome dos sistemas daqui')
        ok(w.is_visible('.barra button') and w.title() == 'Faturamento 12 meses - COMÉRCIO MODELO ME - 11.2026', f'o botão de imprimir e o nome do arquivo ({w.title()!r})')
        ok(w.evaluate("() => { const i = document.querySelector('.casa img'); return i.complete && i.naturalWidth > 0; }"), 'a logo carrega na aba do papel')
        w.close()
        p.click('[data-papel="declaracao"]')
        ok(p.get_attribute('[data-papel="declaracao"]', 'aria-pressed') == 'true' and not p.is_checked('#f12Entradas') and not p.is_checked('#f12Parc') and p.locator('#f12Corpo thead th').count() == 2, 'a declaração começa só com o faturamento')
        with p.expect_popup() as pop: p.click('#f12Abrir')
        w = pop.value; w.wait_for_selector('main.folha', timeout=8000); decl = junta(w.inner_text('main.folha'))
        ok('Declaração de faturamento Declaramos, para os devidos fins, que a empresa COMÉRCIO MODELO ME, inscrita no CNPJ sob o nº 11.222.333/0001-81, com sede em Rua das Hortênsias, 120, Centro, Três Coroas/RS,' in decl, 'a frase da declaração, com o endereço do cadastro')
        ok('Três Coroas/RS, 23 de dezembro de 2026.' in decl and decl.endswith('COMÉRCIO MODELO ME Representante legal Diego Reis Contador, CRC/RS 090018/O') and 'Entradas' not in decl, 'o dia e as duas assinaturas, sem as entradas')
        w.close()
        p.click('[data-papel="relacao"]')
        ok(p.is_checked('#f12Entradas') and p.is_checked('#f12Parc'), 'de volta à relação, as marcas dela')
        p.click('#f12Entradas'); ok(p.locator('#f12Corpo thead th').count() == 2, 'sem as entradas, a coluna sai'); p.click('#f12Entradas')

        print('3. Até que mês, e copiar')
        finais = p.locator('#f12Ate option').all_inner_texts()
        ok(finais == ['11/2026', '10/2026'], f'os finais que o Domínio tem 12 meses pra dar ({finais})')
        p.select_option('#f12Ate', '2026-10')
        ok(junta(p.locator('#f12Corpo tbody tr').first.inner_text()).startswith('11/2025 ') and junta(p.locator('#f12Corpo tbody tr').last.inner_text()).startswith('10/2026 '), 'o "Até" troca os 12 meses')
        p.select_option('#f12Ate', '2026-11')
        p.click('#f12Copiar'); p.wait_for_timeout(150)
        cop = p.evaluate('() => window.__copiado') or ''
        ok(cop.startswith('Faturamento de COMÉRCIO MODELO ME, de 12/2025 a 11/2026\n12/2025: R$ 31.700,50 (entradas: R$ 15.500,00)\n'.replace('R$ ', 'R$ ')) and len(cop.split('\n')) == 15 and p.inner_text('#f12Msg') == 'Copiado.', f'os números copiados ({cop[:90]!r})')
        p.evaluate('() => { window.__semCopia = true; }'); p.click('#f12Copiar'); p.wait_for_selector('#f12Copia', timeout=3000)
        ok(p.evaluate("() => { const a = document.getElementById('f12Copia'); return a.value.length > 100 && a.selectionEnd - a.selectionStart === a.value.length; }") and 'copie com Ctrl+C' in p.inner_text('#f12Msg'), 'sem a área de transferência, o texto fica à vista, selecionado')

        print('4. Fechar, e o link que abre')
        p.keyboard.press('Escape'); p.wait_for_timeout(150)
        ok(not p.is_visible('#ovFat12') and p.evaluate('() => document.activeElement.id') == 'btnFat12', 'o Esc fecha, e o foco volta pro botão')
        p.click('#btnFat12'); pronta(p); p.click('#f12Fechar')
        ok(not p.is_visible('#ovFat12'), 'o × fecha')
        abrir_ficha(p, base, '&faturamento=1'); pronta(p)
        ok(p.is_visible('#f12Corpo table') and p.evaluate('() => location.search') == '?id=c1', 'o ?faturamento=1 abre a janela e sai do endereço')
        ok(p.evaluate('() => document.activeElement.id') == 'f12Fechar', f"o foco entra na janela ({p.evaluate('() => document.activeElement.id')})")
        p.reload(); p.wait_for_function("() => document.documentElement.style.visibility === 'visible'", timeout=10000); p.wait_for_timeout(500)
        ok(p.locator('#ovFat12.on').count() == 0, 'recarregar não abre de novo')

        print('5. Na transição de saída')
        p.goto(base + 'comercial-transicao.html?transicao=' + SAIDA)
        p.wait_for_function("() => document.getElementById('detTitulo').textContent === 'SAEM AS TRÊS' && document.documentElement.style.visibility === 'visible'", timeout=10000)
        ok(p.is_visible('#btnFat12') and not p.is_visible('#btnPedirDocs'), 'o botão do faturamento (e não o de pedir documentos)')
        p.click('#btnFat12'); pronta(p)
        chips = p.locator('#f12Empresas button').all_inner_texts()
        ok(chips == ['COMÉRCIO MODELO ME', 'EMPRESA EXEMPLO LTDA', 'SEM NÚMEROS LTDA'], f'as três empresas da saída ({chips})')
        p.click('#f12Empresas button:nth-child(2)'); p.wait_for_function("() => document.getElementById('f12Empresa').textContent.includes('Lucro Presumido')", timeout=8000)
        l2 = [junta(x) for x in p.locator('#f12Corpo tbody tr').all_inner_texts()]
        ok(l2[0] == '12/2025 a 04/2026 escriturado por outro escritório' and l2[1].startswith('05/2026 R$ 8.060,00') and len(l2) == 8, f'a que veio em maio: os meses do escritório anterior numa linha, sem virar zero ({l2[:2]})')
        ok('A empresa veio em 05/2026: os meses de 12/2025 a 04/2026 são do escritório anterior e saem sem número.' in junta(p.inner_text('#f12Avisos')), 'e a janela avisa')
        ok('Os parcelamentos ficam de fora: a ponte da Receita ainda não leu o relatório desta empresa.' in junta(p.inner_text('#f12Corpo .f12-nota')) and p.is_disabled('#f12Parc'), 'sem o relatório da Receita, os parcelamentos ficam de fora, e a janela diz')
        p.click('#f12Empresas button:nth-child(3)'); p.wait_for_function("() => document.getElementById('f12Falha').textContent.includes('não tem 12 meses')", timeout=8000)
        ok(p.is_disabled('#f12Abrir') and p.is_disabled('#f12Copiar') and not p.is_visible('#f12Tela'), 'a sem números no Domínio: a frase, e nada pra abrir')
        p.click('#f12Empresas button:nth-child(1)'); p.wait_for_function("() => !document.getElementById('f12Tela').hidden", timeout=8000)
        ok(p.is_enabled('#f12Abrir') and p.locator('#f12Corpo tbody tr').count() == 12, 'de volta à primeira')
        p.keyboard.press('Escape'); p.wait_for_timeout(100)
        cartao = p.locator('.tcard .tf-atalho', has_text='Faturamento 12 meses')
        ok(cartao.count() == 1, 'o cartão da tarefa tem o atalho')
        p.evaluate('() => { window.__mesma = 1; }'); cartao.click(); pronta(p)
        ok(p.is_visible('#f12Corpo table') and p.evaluate('() => window.__mesma') == 1, 'que abre a janela sem recarregar a tela')
        p.keyboard.press('Escape')
        p.goto(base + 'comercial-transicao.html?transicao=' + SAIDA + '&faturamento=1'); pronta(p)
        ok(p.is_visible('#f12Corpo table') and p.evaluate('() => location.search') == '?transicao=' + SAIDA, 'o &faturamento=1 abre a janela já na transição, uma vez só')

        print('6. Na transição de entrada')
        p.goto(base + 'comercial-transicao.html?transicao=' + ENTRADA + '&faturamento=1')
        p.wait_for_function("() => document.getElementById('detTitulo').textContent === 'CHEGA UMA' && document.documentElement.style.visibility === 'visible'", timeout=10000); p.wait_for_timeout(400)
        ok(not p.is_visible('#btnFat12') and p.locator('#ovFat12.on').count() == 0, 'nem o botão nem a janela: aqui o papel vem do escritório anterior')

        print('7. A leitura que falha')
        f = pagina(antes="window.__mockErroTabela = { dominio_mensal: 'caiu' };")
        abrir_ficha(f, base, '&faturamento=1'); pronta(f)
        ok('Não consegui ler os números desta empresa agora.' in junta(f.inner_text('#f12Falha')) and f.is_disabled('#f12Abrir') and not f.is_visible('#f12Tela'), 'o aviso, sem número nenhum')
        f.evaluate('() => { window.__mockErroTabela = {}; }'); f.click('#f12Falha [data-tentar-leitura]'); f.wait_for_function("() => !document.getElementById('f12Tela').hidden", timeout=8000)
        ok(f.locator('#f12Corpo tbody tr').count() == 12 and not junta(f.inner_text('#f12Falha')), 'o "Tentar de novo" lê e mostra')
        g = pagina(antes="window.__mockErroTabela = { carteira_info: 'caiu' };")
        abrir_ficha(g, base, '&faturamento=1'); pronta(g)
        ok('Não consegui ler os números desta empresa agora.' in junta(g.inner_text('#f12Falha')), 'sem saber quando a empresa veio, também: o mês de antes pareceria zero')

        print('8. A janela cabe na tela')
        for larg, alt, tema in ((1366, 620, 'escuro'), (390, 700, 'claro')):
            c = pagina(larg, alt, tema)
            c.goto(base + 'comercial-transicao.html?transicao=' + SAIDA + '&faturamento=1'); pronta(c); c.wait_for_timeout(200)
            m = c.evaluate("""() => { const cx = document.querySelector('.f12-caixa'), v = e => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight + 1 && r.left >= 0 && r.right <= innerWidth + 1; };
              const t = document.getElementById('f12Titulo'), a = document.getElementById('f12Abrir'); const antes = v(t) && v(a); cx.scrollTop = cx.scrollHeight;
              return { antes, depois: v(t) && v(a), lado: cx.scrollWidth - cx.clientWidth, pagina: document.documentElement.scrollWidth - innerWidth,
                fim: (() => { const n = document.querySelector('#f12Corpo .f12-nota').getBoundingClientRect(), p = document.querySelector('.f12-pe').getBoundingClientRect(); return n.bottom <= p.top + 1; })() }; }""")
            ok(m['antes'] and m['depois'] and m['fim'] and m['lado'] <= 0 and m['pagina'] <= 0, f'{larg} × {alt}: o título e os botões à vista, o fim alcançável e nada de lado ({m})')
            if '--fotos' in sys.argv:
                FOTOS.mkdir(parents=True, exist_ok=True); c.evaluate("() => { document.querySelector('.f12-caixa').scrollTop = 0; }"); c.screenshot(path=str(FOTOS / f'faturamento-doze-{larg}-{tema}.png'))
        if '--fotos' in sys.argv:
            q = pagina(1400, 1000, 'escuro'); abrir_ficha(q, base, '&faturamento=1'); pronta(q); q.wait_for_timeout(200); q.screenshot(path=str(FOTOS / 'faturamento-doze-ficha.png'))
            q.keyboard.press('Escape'); q.locator('#sectionDominio').scroll_into_view_if_needed(); q.wait_for_timeout(200); q.screenshot(path=str(FOTOS / 'faturamento-doze-botao.png'))

        ok(not erros, f'nenhum erro de JavaScript ({erros[:3]})')
        b.close()
    srv.shutdown()
    print('\n' + ('Tudo certo.' if not falhas else f'{falhas} falha(s).'))
    sys.exit(1 if falhas else 0)

if __name__ == '__main__':
    main()
