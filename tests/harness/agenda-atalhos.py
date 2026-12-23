"""Os atalhos da tarefa (21/12/2026, assets/js/atalhos-tarefa.js): as telas de que a tarefa fala, a um clique, já na
empresa e no mês dela, e o caminho de cada tela até lá (?cliente=, ?empresa=, ?obrigacao=…). Sem login e sem banco: o mock
do conferir.py, entrando como o Samuel, com o relógio parado numa terça-feira (22/12/2026) e as tarefas, as empresas e os
registros inventados.

    python tests/harness/agenda-atalhos.py [--fotos]

Confere:
  1. na Agenda, o "Comece por aqui" (a tarefa da transição, "Encerrar cobrança no Conta Azul e registrar saída na
     Carteira") tem os atalhos da Carteira (com a saída), dos Boletos e da Transição, cada um no endereço certo; a linha do
     PGDAS, os da Receita e das Guias (a obrigação, a empresa e o mês); o grupo da SEDIF/DeSTDA, o atalho da Conferência
     uma vez só, em cima ("Ir para"), e as Guias de cada empresa nos itens;
  2. o atalho é um link: o clique nele não abre a tarefa; o clique na linha, sim, e a janela da tarefa tem o "Ir para"
     com os atalhos (sem a ficha, que tem o link dela);
  3. o atalho da Carteira abre a Carteira na empresa (a busca com o nome; a que já saiu, com as saídas à mostra) e a
     janela de registrar a saída dela; o saida=1 sai do endereço;
  4. os Boletos com ?empresa=: a grade na empresa; a empresa sem boleto no mês diz qual é o último;
  5. as Obrigações fiscais com ?obrigacao=&cliente=&mes=&guias=1: o mês, a obrigação aberta, a linha da empresa em
     destaque e a central dela, com o "Abrir a ficha da empresa"; com ?cliente= sem vínculo, o "Adicionar obrigação" com
     o nome da empresa; com ?cliente= de quem tem vínculos, a visão por cliente nela;
  6. os Alvarás e os Certificados com ?empresa=: a lista na empresa; o certificado único, aberto; a janela do alvará e a
     do certificado com o "Abrir a ficha da empresa" (no certificado, ele acompanha a troca da empresa no seletor);
  7. as Tarefas do Fiscal: a janela da tarefa também tem o "Ir para";
  8. no celular, a Agenda com os atalhos não rola de lado;
 10. a ficha da empresa: o "Abrir em" abre as telas dela, por setor, cada uma já na empresa (as 17 de TELAS_NA_EMPRESA);
     as setas andam, o Esc fecha com o foco de volta no botão, o clique fora fecha; pelo teclado, o foco vai pra primeira;
 11. a tarefa de transição sem empresa (22/12/2026, empresa-da-tarefa.js): na Agenda, a linha diz a empresa da transição e
     o Distrato, o Kit de boas-vindas e o Pedir documentos abrem nela, já na janela de cada um; a transição de duas
     empresas mostra o nome dela, sem o atalho de uma empresa só; a janela da tarefa diz "(a da transição)" e leva à ficha;
     a busca acha pela empresa e pelo nome da transição; nas Tarefas do Fiscal, a coluna da empresa, a busca e a janela
     dizem o mesmo; a leitura das transições que falha deixa a tarefa só com o título, sem aviso; nada é gravado;
e nenhum erro de JavaScript. Termina com código 1 se alguma checagem falhar.
Pré-requisito: pip install playwright e python -m playwright install chromium
"""
import sys, json, pathlib
sys.dont_write_bytecode = True
try: sys.stdout.reconfigure(encoding='utf-8')
except Exception: pass
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from conferir import montar_site, servir

FOTOS = '--fotos' in sys.argv
TERCA = '2026-12-22T10:00:00'
HOJE = '2026-12-22'
TOUR = "(() => { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).startsWith('mr_tour_') ? 'ok' : g.call(this, k); }; })()"

RF = '11111111-2222-4333-8444-555555555501'    # a empresa que sai da carteira
PAD = '11111111-2222-4333-8444-555555555502'   # a do PGDAS
LOJ = '11111111-2222-4333-8444-555555555503'   # sem boleto no mês, sem vínculo de obrigação
OB = '11111111-2222-4333-8444-5555555555a1'    # o PGDAS
OB2 = '11111111-2222-4333-8444-5555555555a2'   # a SEDIF/DeSTDA
TX = '11111111-2222-4333-8444-5555555555b1'    # a transição
TE = '11111111-2222-4333-8444-5555555555b2'    # a de entrada, com uma empresa
TG = '11111111-2222-4333-8444-5555555555b3'    # a de duas empresas
NOMES = {RF: 'SAPATARIA DE TESTE LTDA', PAD: 'PADARIA DE TESTE LTDA', LOJ: 'LOJA DE TESTE LTDA'}

def T(id, titulo, cli, setor='fiscal', prio='media', **extra):
    t = {'id': id, 'titulo': titulo, 'setor': setor, 'responsavel': 'Samuel', 'prazo': HOJE, 'status': 'pendente', 'prioridade': prio,
         'cliente_id': cli, 'clientes': {'nome_principal': NOMES[cli], 'documento': '00000000000000'} if cli else None,
         'origem': 'avulsa', 'obrigacao_id': None, 'competencia': None, 'competencia_fiscal': None, 'proposta_id': None, 'hora': None,
         'transicao_id': None, 'posicao': 500, 'concluida_em': None, 'concluida_por': None, 'descricao': None}
    t.update(extra)
    return t

TAREFAS = [
    T('x1', 'Encerrar cobrança no Conta Azul e registrar saída na Carteira', RF, setor='financeiro', prio='alta', origem='transicao', transicao_id=TX),
    T('x2', 'PGDAS', PAD, origem='recorrente', obrigacao_id=OB, competencia='2026-12', competencia_fiscal='11/2026'),
    T('x3', 'SEDIF/DESTDA', PAD, origem='recorrente', obrigacao_id=OB2, competencia='2026-12', competencia_fiscal='11/2026'),
    T('x4', 'SEDIF/DESTDA', LOJ, origem='recorrente', obrigacao_id=OB2, competencia='2026-12', competencia_fiscal='11/2026'),
    # a das Tarefas do Fiscal (a tela do setor não mostra as tarefas das obrigações, que moram em Obrigações fiscais)
    T('x5', 'Conferir as retenções da DEISS', PAD, competencia_fiscal='11/2026'),
    # duas de mesmo título nas Tarefas do Fiscal: a tela de que elas falam é a mesma (sem empresa), e vai uma vez só, em cima
    T('x6', 'Estudar a Reforma Tributária', PAD),
    T('x7', 'Estudar a Reforma Tributária', LOJ),
    # a do kit da saída, sem empresa: na sala de guerra, ganha a da transição (a única)
    T('x8', 'Alvarás (localização, sanitário, bombeiros e ambiental), se houver', None, setor='societario', origem='transicao', transicao_id=TX, prazo='2026-12-28'),
    # as do kit sem empresa, fora da sala de guerra: a Agenda e as Tarefas do setor mostram a da transição
    T('y1', 'Distrato de prestação de serviços', None, setor='geral', origem='transicao', transicao_id=TX),
    T('y2', 'Contrato de prest. de serviço + carta de responsabilidade + autorização de logotipo', None, setor='geral', origem='transicao', transicao_id=TE),
    T('y3', 'Solicitação de documentos ao cliente', None, setor='geral', origem='transicao', transicao_id=TE),
    T('y4', 'Distrato e contrato', None, setor='geral', origem='transicao', transicao_id=TG),
    T('y5', 'Vínculo das obrigações fiscais no sistema', None, origem='transicao', transicao_id=TE),
]
TRANSICOES = [{'id': TX, 'titulo': NOMES[RF], 'tipo': 'saida', 'inicio': '2026-12-01', 'previsao_fim': '2026-12-31', 'tera_funcionarios': None, 'contato': None,
               'observacao': None, 'padrinho': None, 'proposta_id': None, 'status': 'em_andamento', 'concluida_em': None, 'criado_em': '2026-12-01T12:00:00Z',
               'transicao_empresas': [{'cliente_id': RF, 'clientes': {'nome_principal': NOMES[RF]}}]}]
TRANSICOES += [{**TRANSICOES[0], 'id': i, 'titulo': t, 'tipo': k, 'transicao_empresas': [{'cliente_id': c, 'clientes': {'nome_principal': NOMES[c]}} for c in cs]}
               for i, t, k, cs in ((TE, 'A LOJA QUE CHEGA', 'entrada', [LOJ]), (TG, 'GRUPO DE TESTE', 'saida', [PAD, LOJ]))]
TRANSICAO_EMPRESAS = [{'transicao_id': t, 'cliente_id': c, 'clientes': {'nome_principal': NOMES[c], 'cidade': 'Três Coroas'}} for t, c in ((TX, RF), (TE, LOJ), (TG, PAD), (TG, LOJ))]
CLIENTES = [{'id': k, 'nome_principal': v, 'nome_fantasia': None, 'documento': '0000000000000' + str(i), 'status': 'ativo', 'tipo_pessoa': 'PJ',
             'regime_tributario': 'Simples Nacional', 'cidade': 'Três Coroas', 'uf': 'RS'} for i, (k, v) in enumerate(NOMES.items())]
CARTEIRA = [
    {'cliente_id': RF, 'entrada': '2020-01-01', 'saida': '2026-12-21', 'motivo_saida': 'FECHOU', 'segmento': 'INDÚSTRIA', 'sistemas': None, 'contato': None, 'ramo': None,
     'inadimplente_desde': None, 'clientes': {'id': RF, 'nome_principal': NOMES[RF], 'nome_fantasia': None, 'regime_tributario': 'Simples Nacional',
     'cidade': 'Três Coroas', 'uf': 'RS', 'status': 'ativo', 'documento': '00000000000001', 'drive_folder_url': None}},
    {'cliente_id': PAD, 'entrada': '2021-01-01', 'saida': None, 'motivo_saida': None, 'segmento': 'COMÉRCIO', 'sistemas': None, 'contato': None, 'ramo': None,
     'inadimplente_desde': None, 'clientes': {'id': PAD, 'nome_principal': NOMES[PAD], 'nome_fantasia': None, 'regime_tributario': 'Simples Nacional',
     'cidade': 'Três Coroas', 'uf': 'RS', 'status': 'ativo', 'documento': '00000000000002', 'drive_folder_url': None}},
]
def boleto(id, cli, comp, valor):
    return {'id': id, 'cliente_id': cli, 'competencia': comp, 'valor': valor, 'vencimento': '2027-01-10', 'canal': 'whatsapp', 'contato_envio': None,
            'destino': None, 'responsavel': 'Samuel', 'observacao': None, 'status': 'a_emitir', 'itens_extras': []}
BOLETOS = [boleto('cb1', RF, '2026-12', 500), boleto('cb2', PAD, '2026-12', 300), boleto('cb3', LOJ, '2026-11', 200)]
OBRIG = [
    {'id': OB, 'nome': 'PGDAS', 'periodicidade': 'mensal', 'meses_vencimento': [], 'dia_prazo': 20, 'gatilho_dias_antes': 0, 'ativo': True, 'regimes_aplicaveis': []},
    {'id': OB2, 'nome': 'SEDIF/DESTDA', 'periodicidade': 'mensal', 'meses_vencimento': [], 'dia_prazo': 20, 'gatilho_dias_antes': 0, 'ativo': True, 'regimes_aplicaveis': []},
]
VINCULOS = [
    {'id': 'vpg', 'cliente_id': PAD, 'obrigacao_id': OB, 'responsavel': 'Thalia', 'dia_prazo_override': None, 'ativo': True, 'clientes': {'nome_principal': NOMES[PAD]}},
    {'id': 'vsd', 'cliente_id': PAD, 'obrigacao_id': OB2, 'responsavel': 'Thalia', 'dia_prazo_override': None, 'ativo': True, 'clientes': {'nome_principal': NOMES[PAD]}},
]
ALVARAS = [{'id': 'al1', 'cliente_id': RF, 'tipo': 'ALVARÁ DE LOCALIZAÇÃO', 'numero': '123', 'orgao': 'Prefeitura', 'cidade': 'Três Coroas', 'vencimento': '2027-06-30',
            'status': 'vigente', 'recorrencia': 'anual', 'clientes': {'nome_principal': NOMES[RF]}}]
CERTS = [{'id': 'ce1', 'cliente_id': PAD, 'titular': NOMES[PAD], 'tipo': 'A1', 'certificadora': 'Certificadora de teste', 'validade': '2027-08-01',
          'acompanhar': True, 'avisado_em': None, 'avisado_por': None, 'observacao': None, 'atualizado_em': '2026-12-01T10:00:00Z'}]

SEMEAR = """
(() => {
  window.__mockEmail = 'financeiro@macedoereis.com.br';
  const D = %s;
  let db;
  Object.defineProperty(window, '__mockDb', { configurable: true, get() { return db; }, set(v) {
    db = v;
    v.tarefas = D.tarefas.map(t => ({ ...t }));
    v.clientes = (v.clientes || []).concat(D.clientes.map(c => ({ ...c })));
    v.carteira_info = D.carteira.map(c => ({ ...c, clientes: { ...c.clientes } }));
    v.cobrancas_mensais = D.boletos.map(b => ({ ...b }));
    v.cobrancas_config = [];
    v.obrigacoes_fiscais = D.obrig.map(o => ({ ...o }));
    v.cliente_obrigacoes = D.vinculos.map(x => ({ ...x }));
    v.alvaras = D.alvaras.map(a => ({ ...a }));
    v.certificados_digitais = D.certs.map(c => ({ ...c }));
    v.transicoes = D.transicoes.map(t => ({ ...t }));
    v.transicao_empresas = D.transicaoEmpresas.map(e => ({ ...e }));
  } });
})();
""" % json.dumps({'tarefas': TAREFAS, 'clientes': CLIENTES, 'carteira': CARTEIRA, 'boletos': BOLETOS, 'obrig': OBRIG,
                  'vinculos': VINCULOS, 'alvaras': ALVARAS, 'certs': CERTS, 'transicoes': TRANSICOES,
                  'transicaoEmpresas': TRANSICAO_EMPRESAS}, ensure_ascii=False)

# o "Abrir a ficha da empresa" de uma janela: escondido?, o endereço, o texto e se ele tem o tamanho do texto (não a
# largura toda da janela, que o clique pegaria)
FICHA = """(id) => { const a = document.getElementById(id); if (!a) return null; const r = a.getBoundingClientRect(), pai = a.parentElement.getBoundingClientRect();
  return [a.hidden, a.getAttribute('href'), a.textContent.trim(), r.width > 0 && r.width < pai.width * 0.7]; }"""

# os atalhos de um lugar: o texto e o endereço (a partir da raiz do site)
ATALHOS = """(sel) => [...document.querySelectorAll(sel + ' a.tf-atalho')].map(a => [a.textContent.trim(),
  a.getAttribute('href').replace(location.origin + '/', ''), a.getAttribute('target') || ''])"""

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
    fotos = pathlib.Path(__file__).resolve().parent.parent.parent / '.harness' / 'fotos'
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        def nova(largura=1440, altura=1000):
            p = b.new_page()
            p.set_viewport_size({'width': largura, 'height': altura})
            p.clock.set_fixed_time(TERCA)
            p.add_init_script(TOUR)
            p.add_init_script(SEMEAR)
            p.on('pageerror', lambda e: erros.append(str(e)))
            return p
        rel = lambda href: href  # os endereços já vêm sem a origem

        p = nova()
        p.goto(base + 'agenda.html')
        p.wait_for_selector('[data-taskid="x1"] a.tf-atalho', timeout=10000)

        print('1. Os atalhos na Agenda')
        foco = p.evaluate(ATALHOS, '[data-taskid="x1"]')
        ok([a[0] for a in foco] == ['Carteira', 'Boletos', 'Transição'], f'o "Comece por aqui" tem a Carteira, os Boletos e a Transição ({[a[0] for a in foco]})')
        ok(foco and foco[0][1] == f'comercial-carteira.html?cliente={RF}&saida=1', f'a Carteira com a empresa e a saída ({foco[0][1] if foco else None})')
        ok(len(foco) > 1 and foco[1][1] == f'financeiro-boletos.html?empresa={RF}', f'os Boletos na empresa ({foco[1][1] if len(foco) > 1 else None})')
        ok(len(foco) > 2 and foco[2][1] == f'comercial-transicao.html?transicao={TX}', 'a transição dela')
        pg = p.evaluate(ATALHOS, '[data-taskid="x2"]')
        ok([a[0] for a in pg] == ['Receita', 'Guias'], f'a linha do PGDAS: a Receita e as Guias ({[a[0] for a in pg]})')
        ok(pg and pg[0][1] == f'integracao-receita.html?empresa={PAD}', f'a Receita na empresa ({pg[0][1] if pg else None})')
        ok(len(pg) > 1 and pg[1][1] == f'fiscal-obrigacoes.html?obrigacao={OB}&cliente={PAD}&mes=2026-12&guias=1', f'as Guias da obrigação, da empresa e do mês ({pg[1][1] if len(pg) > 1 else None})')
        tit = p.evaluate("() => document.querySelector('[data-taskid=\"x2\"] a.tf-atalho').getAttribute('title')")
        ok(tit == 'Abrir PADARIA DE TESTE LTDA em Integrações › Receita', f'o atalho diz pra onde leva ({tit!r})')
        lote = p.evaluate("""() => { const x = [...document.querySelectorAll('.ag-lote')].find(l => l.querySelector('[data-taskid="x3"]'));
          if (!x) return null; const bt = x.querySelector('[data-lote-alternar]'); if (bt.getAttribute('aria-expanded') !== 'true') bt.click();
          const ir = x.querySelector('.ag-lote-ir'); return { ir: ir ? [...ir.querySelectorAll('.tf-atalhos-t, a')].map(e => e.textContent.trim()).join(' ') : '',
            hrefs: ir ? [...ir.querySelectorAll('a')].map(a => a.getAttribute('href').replace(location.origin + '/', '')) : [],
            itens: Object.fromEntries([...x.querySelectorAll('.ag-item')].map(i => [i.dataset.taskid, [...i.querySelectorAll('a.tf-atalho')].map(a => a.textContent.trim())])) }; }""")
        ok(lote is not None and lote['ir'] == 'Ir para SEDIF/DeSTDA' and lote['hrefs'] == ['fiscal-destda.html?mes=2026-11'],
           f'o grupo da SEDIF/DeSTDA: a Conferência do mês, uma vez só, em cima ({lote and (lote["ir"], lote["hrefs"])})')
        ok(lote is not None and lote['itens'] == {'x3': ['Guias'], 'x4': ['Guias']},
           f'e, nos itens, as Guias de cada empresa ({lote and lote["itens"]})')
        if FOTOS:
            fotos.mkdir(parents=True, exist_ok=True)
            p.screenshot(path=str(fotos / 'atalhos-agenda.png'), full_page=True)

        print('2. O atalho é um link; a linha abre a tarefa')
        p.evaluate("() => { window.__navegou = []; document.addEventListener('click', e => { const a = e.target.closest('a.tf-atalho'); if (a) { e.preventDefault(); window.__navegou.push(a.getAttribute('href')); } }, true); }")
        p.click('[data-taskid="x2"] a.tf-atalho >> nth=0')
        p.wait_for_timeout(300)
        aberta = p.evaluate("() => document.getElementById('detOverlay').classList.contains('is-open')")
        nav = p.evaluate("() => window.__navegou")
        ok(not aberta and len(nav) == 1, f'o clique no atalho vai pra tela, sem abrir a tarefa ({nav}, aberta={aberta})')
        p.click('[data-taskid="x2"] .ag-card-titulo')
        p.wait_for_selector('#detOverlay.is-open', timeout=5000)
        det = p.evaluate(ATALHOS, '#dAtalhos')
        rot = p.evaluate("() => { const d = document.getElementById('dAtalhos'); return { hidden: d.hidden, t: (d.querySelector('.tf-atalhos-t') || {}).textContent || '' }; }")
        ok(not rot['hidden'] and rot['t'] == 'Ir para' and [a[0] for a in det] == ['Receita', 'Guias'],
           f'a janela da tarefa tem o "Ir para", sem a ficha ({rot}, {[a[0] for a in det]})')
        p.click('#detClose')
        p.close()

        print('3. A Carteira pelo atalho')
        p = nova()
        p.goto(base + 'agenda.html')
        p.wait_for_selector('[data-taskid="x1"] a.tf-atalho', timeout=10000)
        p.click('[data-taskid="x1"] a.tf-atalho >> nth=0')
        p.wait_for_url('**/comercial-carteira.html**', timeout=10000)
        p.wait_for_selector('#saiOverlay.is-open', timeout=10000)
        cart = p.evaluate("""() => ({ titulo: document.getElementById('saiTitulo').textContent, data: document.getElementById('saiData').value,
          busca: document.getElementById('fBusca').value, saidas: document.getElementById('fSaidas').checked,
          linhas: document.querySelectorAll('#ctBody tr').length, url: location.search })""")
        ok(cart['titulo'] == 'Saída — SAPATARIA DE TESTE LTDA' and cart['data'] == '2026-12-21', f'a janela de registrar a saída, da empresa, com a data registrada ({cart["titulo"]!r}, {cart["data"]})')
        ok(cart['busca'] == 'SAPATARIA DE TESTE LTDA' and cart['saidas'] and cart['linhas'] == 1,
           f'a lista na empresa, com as saídas à mostra (ela já saiu) ({cart["busca"]!r}, {cart["saidas"]}, {cart["linhas"]} linha)')
        ok(cart['url'] == f'?cliente={RF}', f'o saida=1 saiu do endereço ({cart["url"]!r})')
        if FOTOS: p.screenshot(path=str(fotos / 'atalhos-carteira.png'))
        p.close()
        p = nova()
        p.goto(base + f'comercial-carteira.html?cliente={PAD}')
        p.wait_for_function("() => document.getElementById('fBusca').value", timeout=10000)
        c2 = p.evaluate("() => ({ busca: document.getElementById('fBusca').value, saidas: document.getElementById('fSaidas').checked, aberta: document.getElementById('saiOverlay').classList.contains('is-open'), linhas: document.querySelectorAll('#ctBody tr').length })")
        ok(c2 == {'busca': 'PADARIA DE TESTE LTDA', 'saidas': False, 'aberta': False, 'linhas': 1}, f'sem o saida=1, só a lista na empresa ({c2})')
        p.close()

        print('4. Os Boletos na empresa')
        p = nova()
        p.goto(base + f'financeiro-boletos.html?empresa={RF}')
        p.wait_for_function("() => document.getElementById('busca').value && document.querySelectorAll('#tbody tr').length", timeout=10000)
        bo = p.evaluate("() => ({ busca: document.getElementById('busca').value, comp: document.getElementById('comp').value, linhas: document.querySelectorAll('#tbody tr').length })")
        ok(bo == {'busca': 'SAPATARIA DE TESTE LTDA', 'comp': '2026-12', 'linhas': 1}, f'a grade do mês na empresa ({bo})')
        p.close()
        p = nova()
        p.goto(base + f'financeiro-boletos.html?empresa={LOJ}')
        p.wait_for_function("() => /não tem boleto/.test(document.getElementById('msg').textContent)", timeout=10000)
        m = p.evaluate("() => document.getElementById('msg').textContent")
        ok(m == 'LOJA DE TESTE LTDA não tem boleto em 12/2026: o último é de 11/2026.', f'a empresa sem boleto no mês diz qual é o último ({m!r})')
        p.close()

        print('5. As Obrigações fiscais')
        p = nova()
        p.goto(base + f'fiscal-obrigacoes.html?obrigacao={OB}&cliente={PAD}&mes=2026-12&guias=1')
        p.wait_for_selector('#guiaOverlay.is-open', timeout=10000)
        ob = p.evaluate(f"""() => ({{ mes: document.getElementById('mesRef').value, aberta: !!document.querySelector('.obr-item.is-open[data-rid="{OB}"]'),
          destaque: [...document.querySelectorAll('.obr-cli.obr-destaque')].map(x => x.dataset.vid), titulo: document.getElementById('gdTitulo').textContent, url: location.search }})""")
        ok(ob['mes'] == '2026-12' and ob['aberta'], f'o mês da tarefa e a obrigação aberta ({ob["mes"]}, {ob["aberta"]})')
        ok(ob['destaque'] == ['vpg'], f'a linha da empresa em destaque ({ob["destaque"]})')
        ok(ob['titulo'] == 'PGDAS — PADARIA DE TESTE LTDA', f'a central da obrigação dela ({ob["titulo"]!r})')
        ok('guias=1' not in ob['url'] and 'obrigacao=' in ob['url'], f'o guias=1 saiu do endereço ({ob["url"]!r})')
        fi = p.evaluate(FICHA, 'gdFicha')
        ok(fi == [False, f'clientes/editar.html?id={PAD}', 'Abrir a ficha da empresa →', True], f'a central tem o "Abrir a ficha da empresa" dela, do tamanho do texto ({fi})')
        if FOTOS: p.screenshot(path=str(fotos / 'atalhos-obrigacoes.png'))
        p.close()
        p = nova()
        p.goto(base + f'fiscal-obrigacoes.html?cliente={LOJ}')
        p.wait_for_selector('#vincOverlay.is-open', timeout=10000)
        v = p.evaluate("() => ({ t: document.getElementById('vincTitulo').textContent, visao: document.querySelector('#segVisao .is-on').dataset.v, busca: document.getElementById('busca').value })")
        ok(v == {'t': 'Adicionar obrigação — LOJA DE TESTE LTDA', 'visao': 'cliente', 'busca': 'LOJA DE TESTE LTDA'}, f'sem vínculo, o "Adicionar obrigação" com o nome dela ({v})')
        p.close()
        p = nova()
        p.goto(base + f'fiscal-obrigacoes.html?cliente={PAD}')
        p.wait_for_selector(f'.obr-item.is-open[data-rid="{PAD}"]', timeout=10000)
        v2 = p.evaluate("() => ({ visao: document.querySelector('#segVisao .is-on').dataset.v, filtro: document.querySelector('#segFiltro .is-on').dataset.f, busca: document.getElementById('busca').value, itens: document.querySelectorAll('.obr-item').length, linhas: document.querySelectorAll('.obr-item.is-open .obr-cli').length })")
        ok(v2 == {'visao': 'cliente', 'filtro': 'todos', 'busca': 'PADARIA DE TESTE LTDA', 'itens': 1, 'linhas': 2}, f'com vínculos, a visão por cliente nela, com todas as obrigações ({v2})')
        p.close()

        print('6. Os Alvarás e os Certificados')
        p = nova()
        p.goto(base + f'societario-alvaras.html?empresa={RF}')
        p.wait_for_function("() => document.getElementById('searchInput').value", timeout=10000)
        al = p.evaluate("() => document.getElementById('searchInput').value")
        ok(al == 'SAPATARIA DE TESTE LTDA', f'os Alvarás na empresa ({al!r})')
        p.close()
        p = nova()
        p.goto(base + 'societario-alvaras.html?a=al1')
        p.wait_for_selector('#ovDet.is-open', timeout=10000)
        fa = p.evaluate(FICHA, 'dFicha')
        ok(fa == [False, f'clientes/editar.html?id={RF}', 'Abrir a ficha da empresa →', True], f'a janela do alvará tem o "Abrir a ficha da empresa", do tamanho do texto ({fa})')
        if FOTOS: p.screenshot(path=str(fotos / 'atalhos-alvara.png'))
        p.close()
        p = nova()
        p.goto(base + f'societario-certificados.html?empresa={PAD}')
        p.wait_for_function("() => [...document.querySelectorAll('.fa-modal-overlay, [id$=\"Overlay\"]')].some(o => o.classList.contains('is-open'))", timeout=10000)
        ce = p.evaluate("() => { const o = [...document.querySelectorAll('.fa-modal-overlay, [id$=\"Overlay\"]')].find(o => o.classList.contains('is-open')); return o ? o.textContent.includes('PADARIA DE TESTE LTDA') : false; }")
        ok(ce, 'o certificado único da empresa, aberto')
        fc = p.evaluate(FICHA, 'dFicha')
        ok(fc == [False, f'clientes/editar.html?id={PAD}', 'Abrir a ficha da empresa →', True], f'a janela do certificado tem o "Abrir a ficha da empresa", do tamanho do texto ({fc})')
        if FOTOS: p.screenshot(path=str(fotos / 'atalhos-certificado.png'))
        p.select_option('#dCliente', '')
        sem = p.evaluate("() => [document.getElementById('dFicha').hidden, getComputedStyle(document.getElementById('dFicha')).display]")
        p.select_option('#dCliente', LOJ)
        outra = p.evaluate("() => [document.getElementById('dFicha').hidden, document.getElementById('dFicha').getAttribute('href')]")
        ok(sem == [True, 'none'] and outra == [False, f'clientes/editar.html?id={LOJ}'],
           f'o link acompanha o seletor: some sem empresa e vai pra outra ({sem}, {outra})')
        p.close()

        print('7. As Tarefas do Fiscal')
        p = nova()
        p.goto(base + 'fiscal-tarefas.html')
        p.wait_for_selector('tr.fa-row-proc[data-id="x5"]', state='attached', timeout=10000)
        p.evaluate("() => document.querySelectorAll('details.fa-grupo').forEach(d => { d.open = true; })")
        linha = p.evaluate(ATALHOS, 'tr.fa-row-proc[data-id="x5"]')
        ok(linha == [['NFS-e tomadas', f'fiscal-nfse-tomadas.html?empresa={PAD}&competencia=2026-11', '']],
           f'a linha da tarefa tem as NFS-e tomadas da empresa no mês, ao lado da empresa ({linha})')
        grupo = p.evaluate("""() => { const d = [...document.querySelectorAll('details.fa-grupo')].find(g => g.querySelector('tr[data-id="x6"]'));
          if (!d) return null; const ir = d.querySelector('.te-ir-grupo');
          return { ir: ir ? [...ir.querySelectorAll('.tf-atalhos-t, a')].map(e => e.textContent.trim()).join(' ') : '',
            hrefs: ir ? [...ir.querySelectorAll('a')].map(a => a.getAttribute('href').replace(location.origin + '/', '')) : [],
            nasLinhas: d.querySelectorAll('tr.fa-row-proc a.tf-atalho').length }; }""")
        ok(grupo is not None and grupo['ir'] == 'Ir para Reforma' and grupo['hrefs'] == ['fiscal-reforma.html'] and grupo['nasLinhas'] == 0,
           f'o grupo de mesmo título: a tela das duas uma vez só, em cima da tabela, e nada repetido nas linhas ({grupo})')
        p.evaluate("() => { window.__navegou = []; document.addEventListener('click', e => { const a = e.target.closest('a.tf-atalho'); if (a) { e.preventDefault(); window.__navegou.push(a.getAttribute('href')); } }, true); }")
        p.click('tr.fa-row-proc[data-id="x5"] a.tf-atalho')
        p.wait_for_timeout(300)
        aberta = p.evaluate("() => document.getElementById('detOverlay').classList.contains('is-open')")
        nav = p.evaluate("() => window.__navegou")
        ok(not aberta and len(nav) == 1, f'o clique no atalho da linha vai pra tela, sem abrir a tarefa ({nav}, aberta={aberta})')
        if FOTOS: p.screenshot(path=str(fotos / 'atalhos-tarefas-setor.png'), full_page=True)
        p.evaluate("() => { const tr = document.querySelector('tr.fa-row-proc[data-id=\"x5\"]'); const d = tr.closest('details'); if (d) d.open = true; tr.click(); }")
        p.wait_for_selector('#detOverlay.is-open', timeout=5000)
        te = p.evaluate(ATALHOS, '#dAtalhos')
        ok(te == [['NFS-e tomadas', f'fiscal-nfse-tomadas.html?empresa={PAD}&competencia=2026-11', '']],
           f'a janela da tarefa tem o "Ir para" com as NFS-e tomadas da empresa no mês ({te})')
        p.close()

        print('8. A sala de guerra da Transição')
        p = nova()
        p.goto(base + f'comercial-transicao.html?transicao={TX}')
        p.wait_for_selector('.tcard[data-tid="x1"]', timeout=10000)
        c1 = p.evaluate(ATALHOS, '.tcard[data-tid="x1"]')
        ok([a[0] for a in c1] == ['Carteira', 'Boletos'] and c1[0][1] == f'comercial-carteira.html?cliente={RF}&saida=1',
           f'o cartão da tarefa tem a Carteira (com a saída) e os Boletos, sem a transição, que já está aberta ({c1})')
        c8 = p.evaluate(ATALHOS, '.tcard[data-tid="x8"]')
        ok(c8 == [['Alvarás', f'societario-alvaras.html?empresa={RF}', '']], f'a tarefa do kit sem empresa ganha a da transição, a única ({c8})')
        p.evaluate("() => { window.__navegou = []; document.addEventListener('click', e => { const a = e.target.closest('a.tf-atalho'); if (a) { e.preventDefault(); window.__navegou.push(a.getAttribute('href')); } }, true); }")
        p.click('.tcard[data-tid="x1"] a.tf-atalho >> nth=0')
        p.wait_for_timeout(300)
        aberta = p.evaluate("() => document.getElementById('ovTarefa').classList.contains('aberto')")
        nav = p.evaluate("() => window.__navegou")
        ok(not aberta and len(nav) == 1, f'o clique no atalho do cartão vai pra tela, sem abrir a tarefa ({nav}, aberta={aberta})')
        p.click('.tcard[data-tid="x1"] .tt')
        p.wait_for_selector('#ovTarefa.aberto', timeout=5000)
        ok(p.input_value('#edTitulo') == TAREFAS[0]['titulo'], 'o resto do cartão abre a tarefa, como antes')
        ed = p.evaluate(ATALHOS, '#edAtalhos')
        edr = p.evaluate("() => { const d = document.getElementById('edAtalhos'); return { hidden: d.hidden, t: (d.querySelector('.tf-atalhos-t') || {}).textContent || '' }; }")
        ok(not edr['hidden'] and edr['t'] == 'Ir para' and [a[0] for a in ed] == ['Carteira', 'Boletos'],
           f'a janela da tarefa tem o "Ir para" ({edr}, {[a[0] for a in ed]})')
        if FOTOS: p.screenshot(path=str(fotos / 'atalhos-transicao.png'), full_page=True)
        p.close()

        print('9. No celular')
        p = nova(largura=390, altura=800)
        p.goto(base + 'agenda.html')
        p.wait_for_selector('[data-taskid="x2"] a.tf-atalho', timeout=10000)
        larg = p.evaluate("""() => ({ doc: document.documentElement.scrollWidth, win: window.innerWidth,
          pilula: Math.max(...[...document.querySelectorAll('a.tf-atalho')].map(e => e.getBoundingClientRect().right)) })""")
        ok(larg['doc'] <= larg['win'] and larg['pilula'] <= larg['win'] + 0.5, f'a tela não rola de lado ({larg})')
        if FOTOS: p.screenshot(path=str(fotos / 'atalhos-celular.png'), full_page=True)
        p.close()

        print('10. O "Abrir em" da ficha da empresa')
        p = nova()
        p.goto(base + f'clientes/editar.html?id={PAD}')
        p.wait_for_selector('#aeAbrir:not([hidden])', timeout=10000)
        ok(p.get_attribute('#btnAbrirEm', 'aria-expanded') == 'false' and p.is_hidden('#aeMenu'), 'o botão, fechado')
        p.click('#btnAbrirEm')
        m = p.evaluate("""() => ({ aberto: !document.getElementById('aeMenu').hidden, exp: document.getElementById('btnAbrirEm').getAttribute('aria-expanded'),
          grupos: [...document.querySelectorAll('#aeMenu .ae-gt')].map(e => e.textContent),
          links: [...document.querySelectorAll('#aeMenu a.ae-l')].map(a => [a.textContent, a.getAttribute('href').replace(location.origin + '/', '')]),
          caixa: (() => { const r = document.getElementById('aeMenu').getBoundingClientRect(); return [Math.round(r.left), Math.round(r.right), window.innerWidth]; })() })""")
        ok(m['aberto'] and m['exp'] == 'true', 'o clique abre')
        ok(m['grupos'] == ['Comercial e financeiro', 'Fiscal', 'Integrações', 'Contábil', 'Departamento pessoal', 'Societário'], f'as telas por setor ({m["grupos"]})')
        ok(len(m['links']) == 17 and all((f'?cliente={PAD}' in h or f'?empresa={PAD}' in h) for _, h in m['links']),
           f'as 17 telas, cada uma já na empresa ({m["links"][:3]}…)')
        ok(m['links'][:2] == [['Carteira de clientes', f'comercial-carteira.html?cliente={PAD}'], ['Boletos', f'financeiro-boletos.html?empresa={PAD}']]
           and ['Obrigações fiscais', f'fiscal-obrigacoes.html?cliente={PAD}'] in m['links'], f'os nomes e os endereços ({m["links"][:3]})')
        ok(m['caixa'][0] >= 0 and m['caixa'][1] <= m['caixa'][2], f'o menu cabe na tela ({m["caixa"]})')
        if FOTOS: p.wait_for_timeout(300); p.screenshot(path=str(fotos / 'atalhos-ficha.png'))
        p.click('h1#pageTitle')
        ok(p.is_hidden('#aeMenu') and p.get_attribute('#btnAbrirEm', 'aria-expanded') == 'false', 'o clique fora fecha')
        p.focus('#btnAbrirEm'); p.keyboard.press('Enter')
        foco = p.evaluate("() => document.activeElement && document.activeElement.textContent")
        p.keyboard.press('ArrowDown'); p.keyboard.press('ArrowDown')
        foco2 = p.evaluate("() => document.activeElement && document.activeElement.textContent")
        ok(foco == 'Carteira de clientes' and foco2 == 'Obrigações fiscais', f'pelo teclado, o foco na primeira, e as setas andam ({foco!r}, {foco2!r})')
        p.keyboard.press('Escape')
        ok(p.is_hidden('#aeMenu') and p.evaluate("() => document.activeElement && document.activeElement.id") == 'btnAbrirEm', 'o Esc fecha, com o foco de volta no botão')
        p.close()
        for larg in (390, 360):
            p = nova(largura=larg, altura=800)
            p.goto(base + f'clientes/editar.html?id={PAD}')
            p.wait_for_selector('#aeAbrir:not([hidden])', timeout=10000)
            p.click('#btnAbrirEm')
            cel = p.evaluate("() => { const r = document.getElementById('aeMenu').getBoundingClientRect(); return [Math.round(r.left), Math.round(r.right), window.innerWidth, document.documentElement.scrollWidth]; }")
            ok(cel[0] >= 0 and cel[1] <= cel[2] and cel[3] <= cel[2], f'a {larg} px, o menu cabe e a tela não rola de lado ({cel})')
            if FOTOS and larg == 390: p.wait_for_timeout(300); p.screenshot(path=str(fotos / 'atalhos-ficha-celular.png'))
            p.close()

        print('11. A tarefa de transição sem a empresa')
        p = nova()
        p.add_init_script("window.__mockOr = 'ilike';")   # a busca de verdade: só o que tem o texto
        p.goto(base + 'agenda.html')
        p.wait_for_selector('[data-taskid="y1"] a.tf-atalho', timeout=10000)
        emp = lambda i: p.evaluate("(i) => { const e = document.querySelector('[data-taskid=\"' + i + '\"] .ag-emp'); return e ? e.textContent.trim() : ''; }", i)
        ok([emp(i) for i in ('y1', 'y2', 'y3', 'y4')] == ['SAPATARIA DE TESTE LTDA', 'LOJA DE TESTE LTDA', 'LOJA DE TESTE LTDA', 'GRUPO DE TESTE'],
           f'a linha diz a empresa da transição e, com duas, o nome dela ({[emp(i) for i in ("y1", "y2", "y3", "y4")]})')
        ir = {i: p.evaluate(ATALHOS, f'[data-taskid="{i}"]') for i in ('y1', 'y2', 'y3', 'y4')}
        ok([a[:2] for a in ir['y1']] == [['Distrato', f'clientes/editar.html?id={RF}&distrato=1'], ['Transição', f'comercial-transicao.html?transicao={TX}']],
           f'o Distrato, na janela dele, da empresa ({ir["y1"]})')
        ok([a[:2] for a in ir['y2']] == [['Kit de boas-vindas', f'clientes/editar.html?id={LOJ}&kit=1'], ['Transição', f'comercial-transicao.html?transicao={TE}']],
           f'o Kit de boas-vindas ({ir["y2"]})')
        ok([a[:2] for a in ir['y3']] == [['Pedir documentos', f'comercial-transicao.html?transicao={TE}&pedir=1']], f'o Pedir documentos, no lugar da Transição ({ir["y3"]})')
        ok([a[:2] for a in ir['y4']] == [['Transição', f'comercial-transicao.html?transicao={TG}']], f'com duas empresas, só a Transição ({ir["y4"]})')
        if FOTOS: p.screenshot(path=str(fotos / 'atalhos-transicao-agenda.png'), full_page=True)
        p.click('[data-taskid="y1"] .ag-card-titulo')
        p.wait_for_selector('#detOverlay.is-open', timeout=5000)
        d = p.evaluate("""() => ({ emp: document.getElementById('dEmpresa').textContent, ficha: document.getElementById('dFichaLink').hidden ? '' : document.getElementById('dFichaLink').getAttribute('href') })""")
        ok(d['emp'] == 'SAPATARIA DE TESTE LTDA (a da transição)' and d['ficha'].endswith(f'clientes/editar.html?id={RF}'), f'a janela diz de onde veio a empresa e leva à ficha dela ({d})')
        det = p.evaluate(ATALHOS, '#dAtalhos')
        ok([a[0] for a in det] == ['Distrato'], f'e o "Ir para" com o Distrato (a transição tem o link dela) ({[a[0] for a in det]})')
        if FOTOS: p.screenshot(path=str(fotos / 'atalhos-transicao-janela.png'))
        p.click('#detClose')
        achadas = lambda: sorted(p.evaluate("() => [...document.querySelectorAll('[data-bstask]')].map(e => e.dataset.bstask)"))
        p.keyboard.press('/'); p.fill('#agBusca', 'loja de teste'); p.wait_for_timeout(900)
        ok(achadas() == ['x4', 'x7', 'y2', 'y3', 'y4', 'y5'], f'a busca pela empresa acha as dela e as das transições dela ({achadas()})')
        p.fill('#agBusca', 'grupo de teste'); p.wait_for_timeout(900)
        ok(achadas() == ['y4'], f'e pelo nome da transição ({achadas()})')
        ok(p.evaluate("() => window.__mockDb.tarefas.filter(t => t.id[0] === 'y').every(t => !t.cliente_id)"), 'nada foi gravado: a tarefa segue sem a empresa')
        p.close()
        p = nova()
        p.goto(base + 'fiscal-tarefas.html')
        p.wait_for_selector('tr.fa-row-proc[data-id="y5"]', state='attached', timeout=10000)
        p.evaluate("() => document.querySelectorAll('details.fa-grupo').forEach(d => { d.open = true; })")
        cel = p.evaluate("() => document.querySelector('tr.fa-row-proc[data-id=\"y5\"]').textContent.replace(/\\s+/g, ' ')")
        ok('LOJA DE TESTE LTDA' in cel and 'Interna' not in cel, f'nas Tarefas do Fiscal, a coluna da empresa ({cel.strip()[:120]!r})')
        ir5 = p.evaluate(ATALHOS, 'tr.fa-row-proc[data-id="y5"]')
        ok([a[:2] for a in ir5] == [['Obrigações', f'fiscal-obrigacoes.html?cliente={LOJ}'], ['Transição', f'comercial-transicao.html?transicao={TE}']],
           f'os atalhos, já na empresa ({ir5})')
        p.fill('#searchInput', 'loja de teste'); p.wait_for_timeout(400)
        vis = sorted(p.evaluate("() => [...document.querySelectorAll('tr.fa-row-proc')].map(t => t.dataset.id)"))
        ok(vis == ['x7', 'y5'], f'a busca da tela acha pela empresa da transição ({vis})')
        p.evaluate("() => { const tr = document.querySelector('tr.fa-row-proc[data-id=\"y5\"]'); const d = tr.closest('details'); if (d) d.open = true; tr.click(); }")
        p.wait_for_selector('#detOverlay.is-open', timeout=5000)
        d = p.evaluate("() => ({ emp: document.getElementById('dEmpresa').textContent, ficha: document.getElementById('dFichaLink').hidden ? '' : document.getElementById('dFichaLink').getAttribute('href') })")
        ok(d['emp'] == 'LOJA DE TESTE LTDA (a da transição)' and d['ficha'].endswith(f'clientes/editar.html?id={LOJ}'), f'e a janela da tarefa ({d})')
        p.close()
        p = nova()
        p.add_init_script("window.__mockErroTabela = { transicoes: 'TypeError: Failed to fetch' };")
        p.goto(base + 'agenda.html')
        p.wait_for_selector('[data-taskid="y1"]', timeout=10000); p.wait_for_timeout(400)
        sem = p.evaluate("() => ({ emp: !!document.querySelector('[data-taskid=\"y1\"] .ag-emp'), aviso: !!document.querySelector('.ag-falha') })")
        ok(sem == {'emp': False, 'aviso': False}, f'as transições que não leem: a tarefa só com o título, e a Agenda sem aviso ({sem})')
        p.close()

        b.close()
    srv.shutdown()
    ok(not erros, f'sem erro de JavaScript ({erros[:3]})')
    print('\nTudo certo.' if not falhas else f'\n{falhas} falha(s).')
    sys.exit(1 if falhas else 0)

if __name__ == '__main__':
    main()
