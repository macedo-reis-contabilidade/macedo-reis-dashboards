"""Precificação › Carteira: de onde veio cada resposta da revisão, de que período, e quem mudou à mão (20/12/2026, pedido
do Samuel; assets/js/carteira-fontes.js). Sem login e sem banco: o mock do conferir.py (quem está na tela é o Samuel, sócio),
com os dados do precificacao-carteira.py e mais os das fontes novas — empresas, CNPJs e valores inventados.

    python tests/harness/carteira-fontes.py

Confere:
  1. a revisão nova da oficina (Lucro Presumido, sem os sócios no cadastro): embaixo de cada resposta do sistema, de onde veio
     e de que período — o faturamento médio do Domínio (os 12 meses) e o anual (A3) com eles; as contas de banco da
     contabilidade (B6) e a faixa do extrato importado (B7); os prestadores com retenção nas NFS-e (C7); o relatório de
     situação fiscal (D11); a filial em outra cidade (A8, A9); os sócios pelo quadro da Receita (A5, a consulta pública);
     quem emite as notas (B3), pela fila dos faturáveis contra as do Domínio, sem cobrança à parte no Conta Azul;
     o resumo das fontes no aviso de cima;
  2. mudar à mão: a etiqueta ✎ com quem, a linha com o que o sistema diz e o "Voltar ao do sistema", que devolve a resposta
     e tira a marca; a revisão gravada leva quem mudou (respostas._manuais) e o que o sistema dizia no dia (_sistema);
     de volta à carteira, a linha diz "✎ 1 mudada à mão", com quem no título;
  3. a revisão gravada antes do registro: o sistema que diz outra coisa (a etiqueta amarela, de quem é a revisão e o
     "Trocar pelo do sistema"), a resposta que a revisão não tem ("Usar o do sistema") e o sistema que mudou depois da foto
     do dia ("Trocar pelo de agora");
  4. o faturamento pelo PGDAS: o anual (A3) diz os 12 meses do RBT12;
e nenhum erro de JavaScript. Termina com código 1 se alguma checagem falhar.
Pré-requisito: pip install playwright e python -m playwright install chromium
"""
import sys, json, pathlib, importlib.util, datetime
sys.dont_write_bytecode = True
try: sys.stdout.reconfigure(encoding='utf-8')
except Exception: pass
AQUI = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(AQUI))
from conferir import montar_site, servir

# os dados da Carteira (as empresas, o questionário, os parâmetros): os do precificacao-carteira.py
_spec = importlib.util.spec_from_file_location('pc_dados', AQUI / 'precificacao-carteira.py')
pc = importlib.util.module_from_spec(_spec); _spec.loader.exec_module(pc)
Q, A, B, C, DD = pc.Q, pc.A, pc.B, pc.C, pc.DD
COMP, mais_meses, MES_BR, CB, CD, CF = pc.COMP, pc.mais_meses, pc.MES_BR, pc.CB, pc.CD, pc.CF
HOJE = datetime.date.today()

# o questionário com as perguntas que as fontes novas respondem (o banco falso não ordena: a ordem é a da lista)
QUESTOES = []
for q in pc.QUESTOES:
    QUESTOES.append(q)
    if q['id'] == 'A2M': QUESTOES.append(Q('A3', A, 'auto', 'Faturamento anual (calculado)'))
    if q['id'] == 'A5': QUESTOES += [Q('A8', A, 'numero', 'Número de filiais'), Q('A9', A, 'select', 'Filiais em município/estado diferente?', ['Sim', 'Não', 'Não se aplica'])]
    if q['id'] == 'B3': QUESTOES += [Q('B6', B, 'numero', 'Quantos bancos a empresa utiliza?'), Q('B7', B, 'select', 'Lançamentos bancários por mês', ['0-50', '51-150', '151-300', '300+'])]
    if q['id'] == 'C1': QUESTOES.append(Q('C7', C, 'numero', 'Prestadores de serviço terceirizados com retenção (INSS/ISS) / mês'))
    if q['id'] == 'D6': QUESTOES.append(Q('D11', DD, 'sim_nao', 'Possui passivos tributários em aberto?'))

# a oficina (CB) ganha outra raiz de CNPJ, com uma filial em outra cidade, ativa no cadastro e no Domínio, fora da carteira
DOC_CB, DOC_FILIAL = '20000000000180', '20000000000260'
FILIAL = {'id': 'cart-filial', 'nome_principal': 'OFICINA DE TESTE LTDA', 'nome_fantasia': None, 'documento': DOC_FILIAL, 'tipo_pessoa': 'PJ',
          'regime_tributario': 'Lucro Presumido', 'status': 'ativo', 'cidade': 'Outra Cidade', 'uf': 'RS'}
JANELA = [mais_meses(COMP, n) for n in range(-13, 1)]
# a oficina no Domínio: o faturamento, as notas e o extrato importado nos 14 meses
DOM_CB = [{'cliente_id': CB, 'competencia': m, 'funcionarios_ativos': 3, 'admissoes': 0, 'desligamentos': 0, 'afastados': 0, 'pro_labore': 2,
           'notas_saida': 70, 'notas_entrada': 30, 'receita_bruta': 60000, 'receita_simples': None, 'lanc_extrato': 180} for m in JANELA]
DE_NFSE = max('2026-01', mais_meses(COMP, -12)); ATE_NFSE = mais_meses(COMP, -1)
MESES_NFSE = len([m for m in (mais_meses(DE_NFSE, i) for i in range(0, 24)) if m <= ATE_NFSE])
# as NFS-e tomadas com retenção: dois prestadores em cada um dos 6 últimos meses fechados (o ISS retido pela oficina ou o INSS)
NOTAS = []
for i, n in enumerate(range(-6, 0)):
    m = mais_meses(COMP, n)
    if m < DE_NFSE: continue
    NOTAS.append({'id': f'nf{i}a', 'cliente_id': CB, 'modelo': 'nfse', 'tipo': 'entrada', 'status': 'autorizada', 'data_competencia': m + '-01', 'data_emissao': m + '-10',
                  'emit_doc': '11.111.111/0001-11', 'iss_retido_por': 2, 'ret_inss': None})
    NOTAS.append({'id': f'nf{i}b', 'cliente_id': CB, 'modelo': 'nfse', 'tipo': 'entrada', 'status': 'autorizada', 'data_competencia': m + '-01', 'data_emissao': m + '-12',
                  'emit_doc': '22222222000122', 'iss_retido_por': 1, 'ret_inss': 110})
# e uma sem retenção, que não conta
NOTAS.append({'id': 'nfz', 'cliente_id': CB, 'modelo': 'nfse', 'tipo': 'entrada', 'status': 'autorizada', 'data_competencia': ATE_NFSE + '-01', 'data_emissao': ATE_NFSE + '-05',
              'emit_doc': '33333333000133', 'iss_retido_por': 1, 'ret_inss': None})
PRESTADOR_MES = len([n for n in NOTAS if n['iss_retido_por'] == 2 or (n['ret_inss'] or 0) > 0])
C7_ESPERADO = round(PRESTADOR_MES / MESES_NFSE)
DIA = lambda n: (HOJE + datetime.timedelta(days=n)).isoformat()
# as notas que o escritório emite (22/12/2026): as 70 de cada mês fechado da oficina, sem venda avulsa; e as da "sem cobrança",
# uma por dia, com a venda de R$ 40 no dia em que saíram da fila (o preço que as outras pagam)
FECHADOS = [m for m in (mais_meses(COMP, n) for n in range(-3, 0)) if m >= '2026-10']
FILA = lambda id, cli, dia, texto: {'id': id, 'cliente_id': cli, 'descricao': texto, 'status': 'lancado', 'executado_em': dia, 'criado_em': dia + 'T14:00:00+00:00', 'atualizado_em': dia + 'T18:00:00+00:00'}
DIAS_CD = [f'{mais_meses(COMP, -1)}-{d:02d}' for d in range(3, 15)]
EXTRAS = {
    'FILA': [FILA('fb-' + m, CB, m + '-10', '70 EMISSÕES DE NOTAS FISCAIS') for m in FECHADOS] + [FILA('fd-' + d, CD, d, 'EMISSÃO DE NOTA FISCAL') for d in DIAS_CD],
    'AVULSAS': [{'id': 'av-' + d, 'natureza': 'receita', 'fornecedor_cliente_nome': 'Sem Cobrança Teste', 'descricao': 'Venda avulsa', 'total': 40, 'status': 'ACQUITTED', 'data_vencimento': d, 'data_criacao': d + 'T15:00:00+00:00',
        'categorias': [{'nome': 'SERVIÇOS EXTRAS'}]} for d in DIAS_CD] + [{'id': 'av-mens', 'natureza': 'receita', 'fornecedor_cliente_nome': 'Sem Cobrança Teste', 'descricao': 'Venda 7', 'total': 380, 'status': 'ACQUITTED',
        'data_vencimento': DIA(-12), 'data_competencia': mais_meses(COMP, -1) + '-28', 'categorias': [{'nome': 'HONORÁRIOS MENSAIS'}]}],
    'QUESTOES': QUESTOES, 'DOC_CB': DOC_CB, 'FILIAL': FILIAL, 'DOM_CB': DOM_CB, 'NOTAS': NOTAS,
    'ANDAMENTO': [{'id': 'and1', 'cliente_id': CB, 'banco_contas': 2, 'extrato_contas': 2, 'dados_ate': DIA(-1)},
                  {'id': 'and2', 'cliente_id': CF, 'banco_contas': 2, 'extrato_contas': 0, 'dados_ate': DIA(-1)}],
    'RECEITA_EMP': [{'id': 're1', 'cliente_id': CB, 'pendencias': [{'orgao': 'Receita', 'titulo': 'RECEITA DÉBITO (SIEF)'}], 'situacao_fiscal_em': DIA(-10)},
                    {'id': 're2', 'cliente_id': CF, 'pendencias': [{'orgao': 'PGFN', 'titulo': 'PGFN INSCRIÇÃO (SIDA)'}], 'situacao_fiscal_em': DIA(-10)}],
    'NFSE_EMP': [{'cliente_id': CB, 'situacao': 'ok', 'lido_em': DIA(-1) + 'T07:30:00-03:00'}],
    'DOM_EMP': [{'codigo': 501, 'documento': DOC_CB, 'ativa': True}, {'codigo': 502, 'documento': DOC_FILIAL, 'ativa': True}],
    # a revisão do mercado (CF), de antes do registro de quem muda: sem o B8 (o sistema tem), o D11 diferente do de agora e
    # o B6 igual ao que o sistema dizia no dia dela (01/11), que hoje diz outro
    'RV_F': {'A1': 'MERCADO DE TESTE LTDA', 'A10': 'Simples Nacional', 'A12B': 400, 'D11': 'Não', 'B6': 1, '_sistema': {'em': '2026-11-01', 'r': {'B6': 1}}}
}
SEMEAR_MAIS = """
(() => {
  const X = %s, CB = '%s', CF = '%s';
  const antes = Object.getOwnPropertyDescriptor(window, '__mockDb');
  Object.defineProperty(window, '__mockDb', { configurable: true, get() { return antes.get(); }, set(v) {
    antes.set(v);
    v.precificacao_questoes = X.QUESTOES;
    v.clientes.find(c => c.id === CB).documento = X.DOC_CB;
    v.clientes.push(X.FILIAL);
    v.dominio_mensal = v.dominio_mensal.concat(X.DOM_CB);
    v.dominio_andamento = X.ANDAMENTO; v.receita_empresas = X.RECEITA_EMP; v.nfse_empresas = X.NFSE_EMP; v.nf_documentos = X.NOTAS; v.dominio_empresas = X.DOM_EMP;
    v.faturaveis = X.FILA; v.ca_parcelas = v.ca_parcelas.concat(X.AVULSAS);
    Object.assign(v.revisoes_honorario.find(r => r.id === 'rv-f').respostas, X.RV_F);
  } });
})();
""" % (json.dumps(EXTRAS, ensure_ascii=False), CB, CF)

QSA = {'cnpj': DOC_CB, 'qsa': [{'nome_socio': 'SOCIO A TESTE', 'qualificacao_socio': 'Sócio-Administrador'}, {'nome_socio': 'SOCIO B TESTE', 'qualificacao_socio': 'Sócio'},
                               {'nome_socio': 'ADMINISTRADOR TESTE', 'qualificacao_socio': 'Administrador'}]}
pedidos = []
def brasilapi(route):
    pedidos.append(route.request.url)
    if route.request.url.endswith('/' + DOC_CB):
        route.fulfill(status=200, content_type='application/json', headers={'Access-Control-Allow-Origin': '*'}, body=json.dumps(QSA, ensure_ascii=False))
    else:
        route.fulfill(status=404, content_type='application/json', headers={'Access-Control-Allow-Origin': '*'}, body='{"message":"CNPJ não encontrado"}')

FOTOS = '--fotos' in sys.argv
def foto(p, nome, sel=None):
    """--fotos: grava a tela (ou o elemento) em .harness/fotos/carteira-fontes-<nome>.png"""
    if not FOTOS: return
    pasta = AQUI.parent.parent / '.harness' / 'fotos'; pasta.mkdir(parents=True, exist_ok=True)
    alvo = pasta / f'carteira-fontes-{nome}.png'
    if sel:
        p.locator(sel).first.scroll_into_view_if_needed(); p.locator(sel).first.screenshot(path=str(alvo))
    else:
        p.screenshot(path=str(alvo))

falhas = 0
def ok(cond, msg):
    global falhas
    print(('  ✓ ' if cond else '  ✗ ') + msg)
    if not cond: falhas += 1

def espera(p, js, ms=5000):
    try:
        p.wait_for_function(js, timeout=ms); return True
    except Exception:
        return False

def main():
    from playwright.sync_api import sync_playwright
    montar_site()
    srv, porta = servir(); base = f'http://127.0.0.1:{porta}/'
    erros = []
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        p = b.new_page(viewport={'width': 1400, 'height': 950})
        p.on('pageerror', lambda e: erros.append(str(e)))
        p.add_init_script(pc.TOUR); p.add_init_script(pc.SEMEAR); p.add_init_script(SEMEAR_MAIS)
        p.route('https://brasilapi.com.br/**', brasilapi)
        db = lambda expr: p.evaluate('() => ' + expr)
        linha = lambda cli: f'#ctLista tr[data-cli="{cli}"]'
        txt = lambda sel: p.inner_text(sel).replace('\xa0', ' ')
        val = lambda q: p.input_value(f'#prQuestionario [data-q="{q}"]')
        # as marcas de uma pergunta: a etiqueta verde (a fonte), a ✎, a amarela e a linha de baixo, só as que estão à vista
        MARCAS = """d => { const t = s => { const c = d.querySelector(s); return c && !c.hidden ? c.textContent.replace(/\\u00a0/g, ' ') : null; };
          return { sis: t('.pr-chip-sis'), mao: t('.pr-chip-mao'), outro: t('.pr-chip-outro'), linha: t('.pr-orig'), botao: t('.pr-orig button') }; }"""
        marcas = lambda q: p.eval_on_selector(f'#prQuestionario .pr-q[data-qid="{q}"]', MARCAS)

        print('1. A revisão nova da oficina: de onde veio cada resposta, e de que período')
        p.goto(base + 'comercial-precificacao.html?aba=carteira'); p.wait_for_selector(linha(CB), timeout=10000)
        p.click(linha(CB) + ' [data-abrir]'); p.wait_for_selector('#prQuestionario .pr-cart-banner', timeout=5000)
        de, ate = mais_meses(COMP, -13), mais_meses(COMP, -2)
        m = marcas('A2M')
        ok(val('A2M') == '60000' and m['sis'] == 'Domínio' and m['linha'] and f'de {MES_BR(de)} a {MES_BR(ate)}' in m['linha'] and 'a média de 12 meses de faturamento no Domínio' in m['linha'],
           f'o faturamento médio: o Domínio, com os 12 meses fechados ({m})')
        m = marcas('A3')
        ok(m['linha'] == f'É a soma dos 12 meses fechados de {MES_BR(de)} a {MES_BR(ate)} no Domínio.' and 'R$ 720.000' in txt('#auto_A3'),
           f'o faturamento anual diz de que 12 meses é ({m["linha"]!r}, {txt("#auto_A3")!r})')
        m = marcas('B6')
        ok(val('B6') == '2' and m['sis'] == 'Domínio' and m['linha'] and '2 contas de banco com lançamento na contabilidade nos 12 meses até' in m['linha'],
           f'os bancos pela contabilidade: as contas com lançamento nos 12 meses ({m})')
        m = marcas('B7')
        ok(val('B7') == '151-300' and m['sis'] == 'Domínio' and m['linha'] and 'a média de 180 lançamentos do extrato importado por mês' in m['linha'],
           f'os lançamentos bancários pelo extrato importado ({m})')
        m = marcas('C7')
        ok(val('C7') == str(C7_ESPERADO) and m['sis'] == 'NFS-e' and m['linha'] and '2 prestadores com retenção' in m['linha'] and f'de {MES_BR(DE_NFSE)} a {MES_BR(ATE_NFSE)}' in m['linha'],
           f'os prestadores com retenção nas NFS-e tomadas (a sem retenção fora) ({val("C7")!r}, {m})')
        m = marcas('D11')
        ok(val('D11') == 'Sim' and m['sis'] == 'Receita (situação fiscal)' and m['linha'] and '1 pendência (Receita)' in m['linha'], f'o passivo pelo relatório de situação fiscal ({m})')
        m, n = marcas('B3'), 70 * len(FECHADOS)
        ok(val('B3') == 'O escritório contábil' and m['sis'] == 'notas que emitimos' and m['linha'] and f'o escritório emitiu todas as {n} notas de saída da empresa' in m['linha']
           and 'sem cobrar à parte no Conta Azul' in m['linha'] and 'A R$ 40,00 cada, o que as outras pagam, seriam R$ 2.800,00 por mês.' in m['linha'],
           f'quem emite as notas: o escritório, pela fila dos faturáveis e o Domínio, com o que daria cobrado à parte ({m})')
        m8, m9 = marcas('A8'), marcas('A9')
        ok(val('A8') == '1' and val('A9') == 'Sim' and m8['sis'] == 'cadastro e Domínio' and m8['linha'] and 'Outra Cidade/RS' in m8['linha'],
           f'a filial em outra cidade, fora da carteira (sem boleto próprio) ({m8}, {m9})')
        ok(espera(p, '() => document.querySelector(\'#prQuestionario [data-q="A5"]\').value === "2"'), 'os sócios pelo quadro da Receita: 2 (o administrador que não é sócio fica fora)')
        m = marcas('A5')
        ok(m['sis'] == 'Receita (sócios)' and m['linha'] and '2 sócios no quadro de sócios da Receita' in m['linha'] and any(DOC_CB in u for u in pedidos), f'com a fonte e o detalhe ({m})')
        fontes = txt('#prCartFontes')
        ok('respostas vieram do sistema: ' in fontes and 'Domínio 4' in fontes and 'NFS-e 1' in fontes, f'o resumo das fontes no aviso de cima ({fontes!r})')
        p.wait_for_timeout(1200)
        ok(db("window.__mockDb.revisoes_honorario.filter(r => r.cliente_id === '%s').length" % CB) == 0, 'abrir (com os sócios da Receita entrando) não grava nada')
        foto(p, 'aviso', '#prQuestionario .pr-cart-banner'); foto(p, 'faturamento', '#prQuestionario .pr-q[data-qid="A2M"]')

        print('2. Mudar à mão: quem mudou, e o voltar ao do sistema')
        p.fill('#prQuestionario [data-q="B6"]', '3')
        m = marcas('B6')
        ok(m['sis'] is None and m['mao'] == '✎ Samuel' and m['linha'] and m['linha'].startswith('Mudada à mão por Samuel em') and 'O sistema diz 2. Domínio: 2 contas de banco' in m['linha']
           and m['botao'] == 'Voltar ao do sistema', f'a etiqueta ✎ com quem, o que o sistema diz e o botão ({m})')
        ok('1 foi mudada à mão, por Samuel.' in txt('#prCartFontes'), 'o resumo conta a mudada à mão')
        foto(p, 'mao', '#prQuestionario .pr-q[data-qid="B6"]')
        if FOTOS:
            p.set_viewport_size({'width': 390, 'height': 800}); p.wait_for_timeout(300)
            foto(p, 'mao-celular', '#prQuestionario .pr-q[data-qid="B6"]')
            p.set_viewport_size({'width': 1400, 'height': 950}); p.wait_for_timeout(300)
        p.click('#prQuestionario .pr-q[data-qid="B6"] .pr-orig button')
        m = marcas('B6')
        ok(val('B6') == '2' and m['sis'] == 'Domínio' and m['mao'] is None and p.evaluate("() => document.activeElement && document.activeElement.dataset.q") == 'B6',
           f'o Voltar ao do sistema devolve a resposta, tira a marca e põe o foco no campo ({m})')
        p.select_option('#prQuestionario [data-q="D11"]', 'Não')
        m = marcas('D11')
        ok(m['mao'] == '✎ Samuel' and 'O sistema diz Sim' in (m['linha'] or ''), f'mudar a resposta de um select também ({m})')
        ok(espera(p, "() => window.__mockDb.revisoes_honorario.some(r => r.cliente_id === '%s')" % CB, 6000), 'a mudança grava a revisão')
        p.wait_for_timeout(900)
        rv = db("window.__mockDb.revisoes_honorario.find(r => r.cliente_id === '%s').respostas" % CB)
        man = (rv or {}).get('_manuais') or {}
        ok(list(man.keys()) == ['D11'] and man['D11'].get('por') == 'financeiro@macedoereis.com.br' and man['D11'].get('sistema') == 'Sim' and man['D11'].get('em'),
           f'a revisão gravada leva quem mudou, quando e o que o sistema dizia (o B6, que voltou, não) ({man})')
        dia = (rv or {}).get('_sistema') or {}
        ok(dia.get('em') == HOJE.isoformat() and (dia.get('r') or {}).get('B6') == 2 and (dia.get('r') or {}).get('A5') == 2,
           f'e o que o sistema dizia no dia (com os sócios da Receita) ({dia.get("em")}, B6={dia.get("r", {}).get("B6")}, A5={dia.get("r", {}).get("A5")})')
        p.click('[data-cart="sair"]'); p.wait_for_selector(linha(CB), timeout=6000)
        foto(p, 'lista', linha(CB))
        lb = txt(linha(CB))
        tit = p.get_attribute(linha(CB) + ' .ct-mao', 'title') or ''
        ok('✎ 1 mudada à mão' in lb and 'Samuel' in tit and 'Possui passivos tributários em aberto' in tit, f'de volta à carteira: a linha diz quantas foram mudadas à mão, e quem ({lb!r}, {tit!r})')

        print('3. A revisão de antes do registro de quem muda')
        p.click(linha(CF) + ' [data-abrir]'); p.wait_for_selector('#prQuestionario .pr-cart-banner', timeout=5000)
        m = marcas('D11')
        ok(val('D11') == 'Não' and m['outro'] == 'Receita (situação fiscal) diz outro' and m['linha'] and 'O sistema diz Sim' in m['linha']
           and 'a revisão foi criada por Samuel em' in m['linha'] and m['botao'] == 'Trocar pelo do sistema', f'o sistema diz outra coisa: de quem é a revisão e o trocar ({m})')
        foto(p, 'outro', '#prQuestionario .pr-q[data-qid="D11"]')
        m = marcas('B8')
        ok(val('B8') == '' and m['outro'] == 'o sistema tem' and m['botao'] == 'Usar o do sistema' and 'Esta revisão está sem a resposta.' in (m['linha'] or ''),
           f'a resposta que a revisão não tem e o sistema tem ({m})')
        m = marcas('B6')
        ok(val('B6') == '1' and m['outro'] == 'o sistema mudou' and m['botao'] == 'Trocar pelo de agora' and 'dizia em 01/11/2026. Agora ele diz 2' in (m['linha'] or ''),
           f'o sistema mudou depois da foto do dia da revisão ({m})')
        p.click('#prQuestionario .pr-q[data-qid="B8"] .pr-orig button')
        m = marcas('B8')
        ok(val('B8') == 'Possui sem integração contábil' and m['sis'] == 'carteira' and m['outro'] is None, f'o Usar o do sistema preenche, com a fonte ({m})')
        ok(espera(p, "() => { const r = window.__mockDb.revisoes_honorario.find(x => x.id === 'rv-f'); return r && r.respostas.B8 === 'Possui sem integração contábil'; }", 6000),
           'e grava na revisão')

        print('4. O faturamento pelo PGDAS: o anual diz os 12 meses do RBT12')
        p.click('[data-cart="sair"]'); p.wait_for_selector(linha(CD), timeout=6000)
        p.click(linha(CD) + ' [data-abrir]'); p.wait_for_selector('#prQuestionario .pr-cart-banner', timeout=5000)
        m, m3 = marcas('A2M'), marcas('A3')
        ok(m['sis'] == 'Receita (PGDAS)' and 'o RBT12 da declaração do PGDAS de 09/2026' in (m['linha'] or '')
           and m3['linha'] == 'É o RBT12 do PGDAS de 09/2026: os 12 meses fechados de 09/2025 a 08/2026.', f'o mensal e o anual pelo PGDAS ({m["linha"]!r}, {m3["linha"]!r})')
        p.fill('#prQuestionario [data-q="A2M"]', '45000')
        m3 = marcas('A3')
        ok(m3['linha'] == 'É o faturamento mensal médio (A2M) × 12, com o mensal desta revisão.', f'com o mensal mudado à mão, o anual diz isso ({m3["linha"]!r})')
        b.close()
    srv.shutdown()
    for e in erros: print('  ✗ erro de JavaScript:', e)
    print(f'\n{falhas + len(erros)} falha(s).' if falhas or erros else '\nTudo certo.')
    sys.exit(1 if falhas or erros else 0)

if __name__ == '__main__':
    main()
