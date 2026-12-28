"""O reajuste dos honorários (22/12/2026): a vista "Reajuste" da aba Carteira da Precificação (comercial-precificacao.html,
só dos sócios; assets/js/reajuste-anual.js, as regras, e assets/js/reajuste-anual-tela.js, a tela). Sem login e sem banco: o
mock do conferir.py (quem está na tela é o Samuel, sócio), com os dados semeados por uma armadilha em window.__mockDb. O
relógio parado em 22/12/2026; as empresas e os valores são inventados.

    python tests/harness/reajuste-anual.py            (roda as checagens)
    python tests/harness/reajuste-anual.py --fotos    (grava também as telas em .harness/fotos/reajuste-*.png)

Confere:
  1. o link direto (?aba=reajuste): o quadro da meta (o total por mês, o aceito, o proposto e a sugestão, a meta que vem da
     carteira toda no motor e quanto falta), o índice do contrato e os caminhos com a conta de cada um;
  2. a linha: a última mudança do valor, o que cresceu, a régua com o de hoje, o índice e o motor, o campo e o botão; a ordem
     pelo maior ganho; o nome com HTML como texto; quem tem menos de 12 meses, o MEI e a sem honorário; as notas que o
     escritório emite sem cobrar à parte são o primeiro porquê (a cobrada à parte, não);
  3. a régua: pelo teclado, muda o campo, o percentual, o botão e o quadro sem gravar nada; pelo campo, o valor fora da
     régua a estica; o valor que não é número volta;
  4. a proposta: grava em revisoes_honorario com a marca, sem mexer no estudo; a lista da Carteira segue com o estudo e diz
     o valor proposto; arrastar depois grava o valor novo sozinho; desfazer apaga; manter e reabrir;
  5. o aceite pela janela da Carteira: a empresa vira aceita, entra em "Trocar no Conta Azul" (com a lista pra copiar) e o
     foco volta pra linha;
  6. várias de uma vez: propor as do índice, desfazer, propor de novo e marcar como aceitas (a que já tem boleto do mês fica);
  7. os detalhes: os porquês, o motor, os planos, o comunicado do índice, o convite da reunião e o copiar; acima do índice,
     só o convite; "Abrir no motor" e a tarefa da conversa;
  8. a meta e o índice de quem mexe ficam no navegador e valem na conta;
  9. a leitura que falha: sem o histórico, só o aviso com o Tentar de novo; sem o Domínio, a tela segue e diz; a gravação que
     o banco recusa avisa na linha, em português, e a régua fica;
 10. o celular (390 e 360 px) sem rolar de lado, os dois temas, e quem não é sócio não vê a aba;
e nenhum erro de JavaScript. Termina com código 1 se alguma checagem falhar.
Pré-requisito: pip install playwright e python -m playwright install chromium
"""
import sys, json, pathlib, re
sys.dont_write_bytecode = True
try: sys.stdout.reconfigure(encoding='utf-8')
except Exception: pass
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from conferir import montar_site, servir

AGORA = '2026-12-22T13:00:00Z'
FOTOS = '--fotos' in sys.argv
def mais(comp, n):
    a, m = map(int, comp.split('-')); t = a * 12 + (m - 1) + n
    return f'{t // 12:04d}-{t % 12 + 1:02d}'

def Q(id, bloco, tipo, pergunta, opcoes=None, ordem=0):
    return {'id': id, 'bloco': bloco, 'tipo': tipo, 'pergunta': pergunta, 'opcoes': opcoes, 'ajuda': '', 'externa': False, 'ativo': True, 'ordem': ordem}
A, C, E = 'A. DADOS GERAIS', 'C. FOLHA', 'E. QUALIDADE'
QUESTOES = [Q('A1', A, 'texto', 'Nome da empresa / cliente', ordem=1), Q('A2M', A, 'numero', 'Faturamento mensal médio (R$)', ordem=2),
    Q('A4', A, 'select', 'Tipo societário', ['MEI', 'EI', 'SLU', 'LTDA'], 3), Q('A5', A, 'numero', 'Número de sócios', ordem=4),
    Q('A10', A, 'select', 'Regime tributário', ['Simples Nacional', 'Lucro Presumido', 'Lucro Real'], 5),
    Q('A12B', A, 'numero', 'Qual valor de honorários contábeis paga atualmente? (R$/mês)', ordem=6), Q('C1', C, 'numero', 'Funcionários registrados (ativos)', ordem=7),
    Q('E2', E, 'select', 'Qualidade da organização dos documentos recebidos', ['Ótima', 'Boa', 'Regular', 'Ruim'], 8),
    Q('E3', E, 'select', 'Plano de contabilidade', ['Essencial +', 'Gestão 2.0', 'Insight 360'], 9)]
PARAMS = [['p01_x', '0', 80, 0, 1], ['p01_x', '200000', 160, 200000, 2], ['p02_x', 'Simples Nacional', 1, None, 1], ['p02_x', 'Lucro Presumido', 1.5, None, 2],
    ['p03_x', 'Valor por sócio adicional (além do 1º)', 30, None, 1], ['p08_x', 'Valor por funcionário registrado', 12, None, 1],
    ['p14_nivel_de_servico_multiplicador', 'Essencial +', 1, None, 1], ['p14_nivel_de_servico_multiplicador', 'Gestão 2.0', 1.3, None, 2], ['p14_nivel_de_servico_multiplicador', 'Insight 360', 2.5, None, 3],
    ['p17_adicional_anual_por_plano', 'Essencial +', 100, None, 1], ['p17_adicional_anual_por_plano', 'Gestão 2.0', 70, None, 2], ['p17_adicional_anual_por_plano', 'Insight 360', 70, None, 3],
    ['p11_x', 'Valor por parcelamento ativo', 40, None, 1],
    ['p16_x', 'Arredondar honorário final para múltiplo de (R$)', 10, None, 1]]
PARAMS = [{'id': 'pp' + str(i), 'grupo': g, 'chave': k, 'valor': v, 'limite_inferior': li, 'ordem': o} for i, (g, k, v, li, o) in enumerate(PARAMS)]

# as empresas: id, nome, regime, entrada na carteira
PAD, OFI, RES, MER, NOV, MEI, SEM, TRA, CLI, ESC, HOT = ('rj-pad', 'rj-ofi', 'rj-res', 'rj-mer', 'rj-nov', 'rj-mei', 'rj-sem', 'rj-tra', 'rj-cli', 'rj-esc', 'rj-hot')
MAU = 'MERCADO <img src=x onerror="window.__xss=1"> TESTE LTDA'
EMPRESAS = [(PAD, 'PADARIA DO TESTE LTDA', 'Simples Nacional', '2020-01-10'), (OFI, 'OFICINA DE TESTE LTDA', 'Lucro Presumido', '2021-02-01'),
    (RES, 'RESTAURANTE DE TESTE LTDA', 'Simples Nacional', '2022-03-01'), (MER, MAU, 'Simples Nacional', '2019-05-01'),
    (NOV, 'LOJA NOVA DE TESTE LTDA', 'Simples Nacional', '2026-06-01'), (MEI, 'FULANO DE TESTE 12345678901', 'MEI', '2023-05-01'),
    (SEM, 'SEM COBRANÇA TESTE LTDA', 'Simples Nacional', '2024-01-01'), (TRA, 'TRANSPORTES DE TESTE LTDA', 'Simples Nacional', '2021-08-01'),
    (CLI, 'CLÍNICA DE TESTE LTDA', 'Lucro Presumido', '2020-02-01'), (ESC, 'ESCOLA DE TESTE LTDA', 'Simples Nacional', '2020-04-01'),
    (HOT, 'HOTEL DE TESTE LTDA', 'Simples Nacional', '2018-04-01')]
CLIENTES = [{'id': i, 'nome_principal': n, 'nome_fantasia': 'PADARIA TESTE' if i == PAD else None, 'documento': f'10000{k:03d}0001{k:02d}', 'tipo_pessoa': 'PJ', 'regime_tributario': r, 'status': 'ativo',
    'natureza_juridica': '2135' if r == 'MEI' else '2062', 'cnae_principal': '1091-1/02', 'cidade': 'Cidade Teste', 'uf': 'RS'} for k, (i, n, r, _e) in enumerate(EMPRESAS, 1)]
CARTEIRA = [{'cliente_id': i, 'entrada': e, 'saida': None, 'segmento': 'COMÉRCIO', 'sistemas': '-', 'ramo': 'TESTE'} for i, _n, _r, e in EMPRESAS]

# as mensalidades do Conta Azul, uma por mês: a pessoa, de quando, até quando e o valor (o contrato já tem as de 2027)
MENSAIS = [(PAD, 'Padaria do Teste', [('2024-12', 400), ('2026-01', 450)]), (OFI, 'Oficina de Teste', [('2024-12', 1200)]), (RES, 'Restaurante de Teste', [('2024-12', 600)]),
    (MER, 'Mercado Img Teste', [('2024-12', 700)]), (NOV, 'Loja Nova de Teste', [('2026-06', 350)]), (MEI, 'Fulano de Teste', [('2024-12', 100)]),
    (TRA, 'Transportes de Teste', [('2024-12', 800)]), (CLI, 'Clínica de Teste', [('2024-12', 1300)]), (ESC, 'Escola de Teste', [('2024-12', 920), ('2027-01', 1050)]),
    (HOT, 'Hotel de Teste', [('2024-12', 500)])]
PARCELAS = []
for i, nome, faixas in MENSAIS:
    for k, (de, valor) in enumerate(faixas):
        ate = mais(faixas[k + 1][0], -1) if k + 1 < len(faixas) else '2027-03'
        c = de
        while c <= ate:
            cat = 'MEI - CONTRATOS' if i == MEI else 'HONORÁRIOS MENSAIS'
            PARCELAS.append({'id': f'p-{i}-{c}', 'natureza': 'receita', 'fornecedor_cliente_id': 'pes-' + i, 'fornecedor_cliente_nome': nome, 'descricao': 'Venda', 'total': valor,
                'status': 'PENDING', 'cat': cat, 'data_competencia': c + '-28', 'data_vencimento': mais(c, 1) + '-10', 'categorias': [{'nome': cat}]})
            c = mais(c, 1)
# a parcela perdida não é mensalidade
PARCELAS.append({**PARCELAS[0], 'id': 'p-perdida', 'data_competencia': '2026-12-28', 'data_vencimento': '2027-01-10', 'total': 9999, 'status': 'LOST'})
# a ligação pelo documento (o adicional anual): a do nome com HTML não casaria pelo nome
LIGACOES = [{'id': 'lg-' + i, 'cliente_id': i, 'ca_cliente_id': 'pes-' + i, 'situacao': 'lancada'} for i in (MER,)]
CONFIG = [{'id': 'cf-' + i, 'cliente_id': i, 'valor_base': v, 'dia_vencimento': 10, 'canal': 'whatsapp', 'contato_envio': '', 'destino': '', 'responsavel': '', 'ativo': True} for i, v in ((PAD, 450), (OFI, 1200), (CLI, 1300))]

def REV(id, cli, status, sugerido, atual, novo=None, vig=None, marca=False, em='2026-11-10T12:00:00Z'):
    resp = {'A1': cli, 'A10': 'Simples Nacional', 'A12B': atual, 'C1': 2}
    if marca: resp['_reajuste'] = {'ano': 2027, 'qual': 'selic', 'indice': 14.14, 'caminho': 'conversar', 'em': em, 'por': 'financeiro@macedoereis.com.br'}
    return {'id': id, 'cliente_id': cli, 'respostas': resp, 'resultado': None, 'honorario_sugerido': sugerido, 'honorario_atual': atual, 'fonte_atual': 'conta_azul', 'honorario_novo': novo, 'vigencia': vig,
        'status': status, 'criado_por': 'financeiro@macedoereis.com.br', 'criado_em': em, 'atualizado_em': em, 'aplicado_em': None, 'aplicado_por': None}
REVISOES = [REV('rv-pad', PAD, 'estudo', 900, 450), REV('rv-ofi', OFI, 'estudo', 1260, 1200), REV('rv-res', RES, 'estudo', 700, 600), REV('rv-mer', MER, 'estudo', 1000, 700),
    REV('rv-tra', TRA, 'estudo', 1100, 800), REV('rv-tra-p', TRA, 'proposto', 1100, 800, 1000, '2027-01', True, '2026-12-20T12:00:00Z'),
    REV('rv-cli', CLI, 'aceito', 1500, 1300, 1500, '2027-01', True, '2026-12-19T12:00:00Z'), REV('rv-esc', ESC, 'estudo', 950, 920), REV('rv-hot', HOT, 'mantido', 520, 500, None, None, True, '2026-12-18T12:00:00Z')]
# o Domínio da padaria: as vendas de 500 mil pra 700 mil e a equipe de 3 pra 7 (os 14 meses que a tela lê)
DOMINIO = [{'codigo': 1, 'cliente_id': PAD, 'competencia': c, 'rbt12': 500000 if c < '2026-06' else 700000, 'meses_rbt12': 12, 'funcionarios_ativos': 3 if c < '2026-06' else 7, 'notas_saida': 60, 'notas_entrada': 20,
    'admissoes': 0, 'desligamentos': 0, 'afastados': 0, 'pro_labore': 1} for c in [mais('2025-10', n) for n in range(15)]]
# as notas que o escritório emite (a fila dos faturáveis): as 12 do restaurante, sem venda avulsa nenhuma no Conta Azul, e as
# 12 da oficina, uma por dia, cada uma com a venda de R$ 40 no dia em que saiu da fila (é ela que dá o preço da nota)
DOMINIO += [{'codigo': 2, 'cliente_id': RES, 'competencia': c, 'notas_saida': 6, 'notas_entrada': 10, 'funcionarios_ativos': 2, 'admissoes': 0, 'desligamentos': 0, 'afastados': 0, 'pro_labore': 1} for c in [mais('2025-10', n) for n in range(15)]]
FILA = lambda id, cli, dia, texto: {'id': id, 'cliente_id': cli, 'descricao': texto, 'status': 'lancado', 'executado_em': dia, 'criado_em': dia + 'T14:00:00+00:00', 'atualizado_em': dia + 'T18:00:00+00:00'}
DIAS_OFI = [f'2026-{m}-{d:02d}' for m in ('10', '11') for d in range(5, 11)]
FATURAVEIS = [FILA('fr1', RES, '2026-10-08', '6 EMISSÕES DE NOTAS FISCAIS'), FILA('fr2', RES, '2026-11-12', '6 EMISSÕES DE NOTAS FISCAIS'), FILA('fr3', RES, '2026-11-20', 'RECÁLCULO DE GUIA')] \
    + [FILA('fo-' + d, OFI, d, 'EMISSÃO DE NOTA FISCAL') for d in DIAS_OFI]
PARCELAS += [{'id': 'av-' + d, 'natureza': 'receita', 'fornecedor_cliente_id': 'pes-' + OFI, 'fornecedor_cliente_nome': 'Oficina de Teste', 'descricao': 'Venda avulsa', 'total': 40, 'status': 'ACQUITTED',
    'cat': 'SERVIÇOS EXTRAS', 'data_competencia': d, 'data_vencimento': d, 'data_criacao': d + 'T15:00:00+00:00', 'categorias': [{'nome': 'SERVIÇOS EXTRAS'}]} for d in DIAS_OFI]
# o que está em aberto na padaria (o 7b, os detalhes)
EM_ABERTO = {'tarefas': [{'id': 'ab1', 'titulo': 'GUIA DE TESTE', 'cliente_id': PAD, 'setor': 'fiscal', 'status': 'pendente', 'prazo': '2026-12-10', 'responsavel': 'Thalia'},
        {'id': 'ab2', 'titulo': 'OUTRA GUIA DE TESTE', 'cliente_id': PAD, 'setor': 'fiscal', 'status': 'pendente', 'prazo': '2026-12-30', 'responsavel': 'Thalia'}],
    'vigia_achados': [{'id': 'vg1', 'cliente_id': PAD, 'regra': 'cliente_sem_obrigacao', 'gravidade': 'media', 'situacao': 'aberto', 'ref_id': None, 'titulo': 'Aviso de teste', 'so_socios': False}],
    'certificados_digitais': [{'id': 'cd1', 'cliente_id': PAD, 'titular': 'PADARIA DO TESTE LTDA', 'tipo': 'A1', 'validade': '2026-12-31', 'acompanhar': True}],
    'alvaras': [{'id': 'al1', 'cliente_id': PAD, 'tipo': 'Alvará Sanitário', 'vencimento': '2026-11-30', 'status': 'vigente', 'orgao': 'Município'}],
    'receita_empresas': [{'cliente_id': PAD, 'autorizacao': 'ativa', 'autorizacao_ate': '2028-01-01', 'pendencias': [{'orgao': 'Receita', 'titulo': 'A'}, {'orgao': 'PGFN', 'titulo': 'B'}], 'situacao_fiscal_em': '2026-12-07'}],
    'receita_debitos': [{'cliente_id': PAD, 'relatorio_em': '2026-12-07', 'em_aberto': 4321.09, 'sem_valor': 0, 'situacao': 'ok'}],
    'contabil_empresas': [{'cliente_id': PAD, 'faz': True, 'inicio': '2026-01', 'fim': None}], 'contabil_meses': [{'cliente_id': PAD, 'competencia': f'2026-{m:02d}', 'situacao': 'feita'} for m in range(1, 7)], 'transicao_empresas': []}
# os parcelamentos da transportadora: duas guias por mês (28/12/2026)
OBRIGACOES = [{'id': 'ob-s', 'nome': 'EMISSÃO DA GUIA DE PARCELAMENTO - SIMPLES NACIONAL', 'ativo': True}, {'id': 'ob-p', 'nome': 'EMISSÃO DA GUIA DE PARCELAMENTOS PGFN - REGULARIZE', 'ativo': True}]
VINCULOS = [{'id': 'vi-' + o['id'], 'cliente_id': TRA, 'obrigacao_id': o['id'], 'ativo': True} for o in OBRIGACOES]
MEI_PLANOS = [{'id': 'mp1', 'nome': 'MEI ESSENCIAL (TESTE)', 'slogan': 'o básico', 'valor_mensal': 120, 'ativo': True, 'ordem': 1}]
X = {'QUESTOES': QUESTOES, 'PARAMS': PARAMS, 'CLIENTES': CLIENTES, 'CARTEIRA': CARTEIRA, 'PARCELAS': PARCELAS, 'LIGACOES': LIGACOES, 'CONFIG': CONFIG, 'REVISOES': REVISOES, 'DOMINIO': DOMINIO, 'MEI_PLANOS': MEI_PLANOS, 'FATURAVEIS': FATURAVEIS, 'OBRIGACOES': OBRIGACOES, 'VINCULOS': VINCULOS}
SEMEAR = """
(() => {
  const X = %s;
  let db;
  Object.defineProperty(window, '__mockDb', { configurable: true, get() { return db; }, set(v) {
    db = v;
    v.precificacao_questoes = X.QUESTOES; v.precificacao_parametros = X.PARAMS; v.precificacao_obrigacoes = []; v.precificacoes = [];
    v.mei_planos = X.MEI_PLANOS; v.mei_servicos = []; v.mei_plano_servicos = [];
    v.clientes = v.clientes || []; v.clientes.length = 0; v.clientes.push(...X.CLIENTES); v.carteira_info = X.CARTEIRA; v.obrigacoes_fiscais = X.OBRIGACOES; v.cliente_obrigacoes = X.VINCULOS;
    v.cobrancas_mensais = []; v.cobrancas_config = X.CONFIG; v.ca_parcelas = X.PARCELAS; v.vw_ca_classificada = X.PARCELAS; v.ca_vendas_lancadas = X.LIGACOES;
    v.revisoes_honorario = X.REVISOES; v.dominio_mensal = X.DOMINIO; v.receita_pgdas = []; v.socios = []; v.fr_empresas = []; v.regularizacoes = []; v.rt_casos = []; v.tarefas = []; v.faturaveis = X.FATURAVEIS;
  } });
  window.__copiado = null;
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async t => { window.__copiado = t; } } });
})();
""" % json.dumps(X, ensure_ascii=False)
TOUR = "(() => { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).startsWith('mr_tour_') ? 'ok' : g.call(this, k); }; })()"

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
    pasta = pathlib.Path('.harness/fotos'); pasta.mkdir(parents=True, exist_ok=True)
    montar_site(); srv, porta = servir(); base = f'http://127.0.0.1:{porta}/'
    erros = []
    with sync_playwright() as pw:
        b = pw.chromium.launch()

        def abrir(largura=1366, altura=900, tema=None, url='comercial-precificacao.html?aba=reajuste', extra='', ate='#raLista .ra-linha'):
            cx = b.new_context(viewport={'width': largura, 'height': altura}, device_scale_factor=2 if FOTOS else 1)
            p = cx.new_page()
            p.on('pageerror', lambda e: erros.append(str(e)))
            p.clock.set_fixed_time(AGORA)
            p.add_init_script(TOUR); p.add_init_script(SEMEAR)
            if tema: p.add_init_script("localStorage.setItem('mr_tema', '%s')" % tema)
            if extra: p.add_init_script(extra)
            p.goto(base + url)
            if ate: p.wait_for_selector(ate, timeout=9000)
            return p
        lin = lambda i: f'#raLista .ra-linha[data-id="{i}"]'
        texto = lambda p, s: ' '.join(p.inner_text(s).split())
        revs = lambda p, f='() => true': p.evaluate('f => window.__mockDb.revisoes_honorario.filter(eval(f))', f)
        marcadas = lambda p, i: revs(p, f"r => r.cliente_id === '{i}' && !!(r.respostas && r.respostas._reajuste)")
        estado = lambda p, i: p.get_attribute(lin(i), 'data-estado')
        ids = lambda p: p.eval_on_selector_all('#raLista .ra-linha', 'e => e.map(x => x.dataset.id)')
        ver = lambda p, f: p.click(f'#raFocos [data-foco="{f}"]')
        foto_linha = lambda p, i: p.locator(lin(i)).screenshot(path=str(pasta / f'reajuste-linha-{i}.png')) if FOTOS else None
        com_foco = lambda p, s: p.evaluate('s => { const e = document.querySelector(s); return !!e && e === document.activeElement; }', s)

        print('1. o link direto: a meta, o índice e os caminhos')
        p = abrir()
        ok(p.get_attribute('#ctVistas [data-vista="reajuste"]', 'aria-pressed') == 'true' and not p.is_visible('#ctVista') and texto(p, '#ctVistas [data-vista="reajuste"]') == 'Reajuste de 2027', 'o ?aba=reajuste abre a vista do reajuste de 2027, sem a lista da Carteira')
        t = texto(p, '#raPlacar')
        ok('Reajuste de 2027, a partir de 01/2027' in t and '+ R$ 1.120 por mês' in t and 'Com tudo aceito, faltam R$ 880 pra meta.' in t, 'o quadro: + R$ 1.120 por mês, faltam R$ 880 pra meta: ' + t[:130])
        ok([texto(p, f'.ra-leg[data-foco="{f}"]') for f in ('aceito', 'proposto', 'aberto')] == ['+ R$ 330 aceito · 2 empresas', '+ R$ 200 proposto · 1 empresa', '+ R$ 590 na sugestão · 4 empresas'], 'o aceito (com o que já está no Conta Azul), o proposto e a sugestão')
        ok(p.input_value('#raMeta') == '2.000' and 'só o índice em todas + R$ 890' in t and 'todas no motor + R$ 1.695' in t, 'sem meta digitada, vale a carteira toda no motor, e a barra marca só o índice (890) e todas no motor (1.695)')
        i = texto(p, '#raIndice')
        ok('a Selic, 14,14% nos 12 meses até 11/2026 (o IPCA deu 4,82%; vale a maior)' in i and 'no máximo 30% a mais' in i, 'o índice do contrato, com o outro e o teto: ' + i[:110])
        ok(p.eval_on_selector_all('#raFocos .ra-foco', "e => e.map(x => x.innerText.replace(/\\s+/g, ' ').trim())") == ['Conversar 3 + R$ 545', 'Só o índice 5 + R$ 575', 'Menos de 12 meses 1', 'MEI 1', 'Sem honorário 1', 'Todas 11'], 'os caminhos, com quantas e quanto em cada um')
        p.click('.ra-leg[data-foco="aceito"]')
        ok(sorted(ids(p)) == sorted([CLI, ESC]) and com_foco(p, '.ra-leg[data-foco="aceito"]'), 'o aceito do quadro mostra só as aceitas, com o foco nele')
        p.click('.ra-leg[data-foco="aceito"]')
        ok(ids(p) == [MER, TRA, PAD], 'de novo, volta pra quem conversar')

        print('2. a linha')
        ok(ids(p) == [MER, TRA, PAD], 'a que mais muda a conta vem primeiro: o mercado (+210), a transportadora (+200) e a padaria (+135)')
        t = texto(p, lin(PAD))
        ok('Última mudança em 01/2026: +12,5%' in t and 'Vendas +40%' in t and 'Equipe de 3 pra 7' in t, 'a última mudança e o que cresceu, pelo Domínio: ' + t[:120])
        ok('hoje R$ 450' in t and 'índice R$ 510' in t and 'motor R$ 900' in t and p.input_value(lin(PAD) + ' [data-valor]') == '585' and '+30% · + R$ 135' in t and 'Propor R$ 585' in t, 'a régua com o de hoje, o índice e o motor, e a sugestão no teto dos 30%')
        ok('<img src=x' in p.inner_text(lin(MER) + ' .ra-nome') and p.evaluate('window.__xss') is None, 'o nome com HTML entra como texto')
        ver(p, 'todas')
        ok(len(ids(p)) == 11 and 'O índice vale a partir de 06/2027, com os 12 meses.' in texto(p, lin(NOV)) and 'O preço do MEI é o do plano.' in texto(p, lin(MEI)) and 'O sistema não achou o honorário de hoje' in texto(p, lin(SEM)) and 'sem reajuste em 2027' in texto(p, lin(HOT)), 'em todas: a nova, o MEI, a sem honorário e a mantida dizem por quê')
        ok('✓ Já no Conta Azul' in texto(p, lin(ESC)) and 'R$ 920' in texto(p, lin(ESC)) and 'R$ 1.050' in texto(p, lin(ESC)), 'a que já tem o valor de 2027 no Conta Azul vem como feita')
        pqs = p.eval_on_selector_all(lin(RES) + ' .ra-pq', "e => e.map(x => [x.textContent, x.title.replace(/\\u00a0/g, ' '), x.className])")
        ok(pqs and pqs[0] == ['Emitimos 12 notas em 2 meses', 'O escritório emitiu todas as 12 notas de saída da empresa de 10/2026 a 11/2026, sem cobrar à parte no Conta Azul. A R$ 40,00 cada, o que as outras pagam, seriam R$ 240,00 por mês.', 'ra-pq faz'],
           f'as notas que o escritório emite sem cobrar são o primeiro porquê, com quantas e quanto daria: {pqs}')
        ok('Emitimos' not in texto(p, lin(OFI)), 'a que paga cada nota à parte, não')
        pqs = p.eval_on_selector_all(lin(TRA) + ' .ra-pq', "e => e.map(x => [x.textContent, x.title, x.className])")
        ok(pqs == [['Emitimos 2 guias de parcelamento por mês', 'Do Simples Nacional e da dívida ativa (PGFN): são 24 guias por ano. O motor já conta cada parcelamento: R$ 40,00 por mês, antes dos ajustes.', 'ra-pq faz']], 'as guias de parcelamento que o escritório emite todo mês: ' + str(pqs))
        foto_linha(p, RES)
        p.click(lin(NOV) + ' [data-forcar]')
        ok(p.is_visible(lin(NOV) + ' input[type="range"]') and com_foco(p, lin(NOV) + ' input[type="range"]') and p.is_disabled(lin(NOV) + ' [data-propor]'), 'propor mesmo assim abre a régua da nova, no valor de hoje, com o foco nela')
        p.fill('#raBusca', 'padaria')
        ok(ids(p) == [PAD], 'a busca acha pelo nome')
        p.fill('#raBusca', 'zzzz')
        ok('Nenhuma empresa com essa busca' in texto(p, '#raLista'), 'a busca sem ninguém diz')
        p.click('#raLista [data-vazio="limpar"]')
        ok(len(ids(p)) == 11 and p.input_value('#raBusca') == '', 'e limpa')

        print('3. a régua, sem gravar nada')
        antes = len(revs(p))
        r = lin(PAD) + ' input[type="range"]'
        p.focus(r); p.keyboard.press('ArrowRight')
        t = texto(p, lin(PAD))
        ok(p.input_value(lin(PAD) + ' [data-valor]') == '590' and 'Propor R$ 590' in t and '+31,1% · + R$ 140' in t and '+ R$ 1.125' in texto(p, '#raPlacar') and '590' in p.get_attribute(r, 'aria-valuetext'), 'pelo teclado, a seta anda R$ 5: o campo, o percentual, o botão, o quadro e o leitor de tela acompanham')
        ok(com_foco(p, r), 'e o foco segue na régua')
        p.fill(lin(PAD) + ' [data-valor]', '1500'); p.keyboard.press('Enter')
        ok(p.input_value(lin(PAD) + ' [data-valor]') == '1.500' and int(p.get_attribute(r, 'max')) >= 1500 and p.input_value(r) == '1500', 'o valor digitado fora da régua a estica')
        p.fill(lin(PAD) + ' [data-valor]', 'abc'); p.keyboard.press('Enter')
        ok(p.input_value(lin(PAD) + ' [data-valor]') == '1.500', 'o que não é número volta pro de antes')
        p.fill(lin(PAD) + ' [data-valor]', '585'); p.keyboard.press('Enter')
        ok(len(revs(p)) == antes and '+ R$ 1.120' in texto(p, '#raPlacar'), 'nada foi gravado')

        print('4. a proposta')
        p.click(lin(PAD) + ' [data-propor]')
        espera(p, f"document.querySelector('{lin(PAD)}').dataset.estado === 'proposto'")
        m = marcadas(p, PAD)
        ok(len(m) == 1 and m[0]['status'] == 'proposto' and m[0]['honorario_novo'] == 585 and m[0]['vigencia'] == '2027-01' and m[0]['respostas']['_reajuste']['ano'] == 2027 and m[0]['honorario_atual'] == 450, 'propor grava uma revisão à parte, com a marca do reajuste')
        ok(revs(p, "r => r.id === 'rv-pad'")[0]['status'] == 'estudo' and revs(p, "r => r.id === 'rv-pad'")[0]['honorario_novo'] is None, 'o estudo da empresa fica como estava')
        ok(com_foco(p, lin(PAD) + ' [data-aceitar]') and '+ R$ 335 proposto · 2 empresas' in texto(p, '.ra-leg[data-foco="proposto"]'), 'o foco vai pro Aceito, e o quadro conta a proposta')
        p.click('#ctVistas [data-vista="lista"]')
        c = f'#ctLista tr[data-cli="{PAD}"]'
        ok('Reajuste de 2027: R$ 585' in texto(p, c) and 'proposto' in texto(p, c) and p.eval_on_selector(c, "e => [...e.querySelectorAll('select')].some(s => s.value === 'estudo')"), 'a lista da Carteira segue com o estudo e diz a proposta: ' + texto(p, c)[-120:])
        p.click('#ctVistas [data-vista="reajuste"]'); p.wait_for_selector(r)
        p.focus(r); [p.keyboard.press('ArrowRight') for _ in range(3)]
        ok(marcadas(p, PAD)[0]['honorario_novo'] == 585, 'arrastar a proposta não grava a cada passo')
        ok(espera(p, f"window.__mockDb.revisoes_honorario.some(r => r.cliente_id === '{PAD}' && r.honorario_novo === 600)") and espera(p, f"document.querySelector('{lin(PAD)} [data-mais]').textContent.endsWith('✓')"), 'um instante depois, o valor novo (600) está gravado, com o ✓')
        p.focus(r); p.keyboard.press('ArrowRight')
        p.click('#ctVistas [data-vista="lista"]')
        ok(espera(p, f"window.__mockDb.revisoes_honorario.some(r => r.cliente_id === '{PAD}' && r.honorario_novo === 605)", 500), 'trocar de vista grava na hora o que faltava')
        p.click('#ctVistas [data-vista="reajuste"]'); p.wait_for_selector(r)
        ok('+34,4%' in texto(p, lin(PAD)) and p.input_value(lin(PAD) + ' [data-valor]') == '605', 'e, na volta, a régua está no valor gravado')
        p.click(lin(PAD) + ' [data-voltar]')
        espera(p, f"document.querySelector('{lin(PAD)}').dataset.estado === 'aberto'")
        ok(not marcadas(p, PAD) and p.input_value(lin(PAD) + ' [data-valor]') == '585' and len(revs(p)) == antes, 'desfazer apaga só a proposta, e a régua volta pra sugestão')
        p.click(lin(PAD) + ' [data-manter]')
        espera(p, f"document.querySelector('{lin(PAD)}').dataset.estado === 'mantido'")
        m = marcadas(p, PAD)
        ok(len(m) == 1 and m[0]['status'] == 'mantido' and m[0]['honorario_novo'] is None and 'R$ 450 sem reajuste em 2027' in texto(p, lin(PAD)) and com_foco(p, lin(PAD) + ' [data-voltar]'), 'manter fica guardado, com o foco no Reabrir')
        p.click(lin(PAD) + ' [data-voltar]')
        espera(p, f"document.querySelector('{lin(PAD)}').dataset.estado === 'aberto'")
        ok(not marcadas(p, PAD) and len(revs(p)) == antes, 'reabrir tira a decisão')

        print('5. o aceite, pela janela da Carteira')
        ver(p, 'conversar')
        p.click(lin(TRA) + ' [data-aceitar]')
        p.wait_for_selector('#ovAceite', state='visible')
        ok('proposta de R$ 1.000' in texto(p, '#acNome') and p.input_value('#acValor') == '1000' and p.input_value('#acMes') == '2027-01', 'a janela vem com o valor da proposta e o mês: ' + texto(p, '#acNome'))
        p.keyboard.press('Escape')
        ok(not p.is_visible('#ovAceite') and com_foco(p, lin(TRA) + ' [data-aceitar]') and estado(p, TRA) == 'proposto', 'o Esc fecha sem gravar, com o foco de volta na linha')
        p.click(lin(TRA) + ' [data-aceitar]'); p.wait_for_selector('#ovAceite', state='visible'); p.click('#acConfirmar')
        espera(p, "document.getElementById('acMsg').textContent.includes('Reajuste aceito')")
        g = revs(p, "r => r.id === 'rv-tra-p'")[0]
        ok(g['status'] == 'aceito' and g['honorario_novo'] == 1000 and g['vigencia'] == '2027-01' and estado(p, TRA) == 'aceito', 'confirmar grava o aceito, e a linha muda')
        p.click('#acCancelar')
        ok(com_foco(p, lin(TRA) + ' [data-aceitar]') and '+ R$ 530 aceito · 3 empresas' in texto(p, '.ra-leg[data-foco="aceito"]'), 'fechar devolve o foco, e o quadro soma: ' + texto(p, '.ra-leg[data-foco="aceito"]'))
        t = texto(p, '#raCa')
        ok('CLÍNICA DE TESTE LTDA: de R$ 1.300 pra R$ 1.500' in t and 'TRANSPORTES DE TESTE LTDA: de R$ 800 pra R$ 1.000' in t and 'ESCOLA' not in t, 'as aceitas entram em Trocar no Conta Azul; a que já mudou lá, não')
        p.click('#raCa [data-copiar-ca]')
        ok(espera(p, "(window.__copiado || '').includes('TRANSPORTES DE TESTE LTDA: de R$ 800 pra R$ 1.000, a partir de 01/2027')") and '✓' in texto(p, '#raCa [data-copiado]'), 'a lista copia')

        print('6. várias de uma vez')
        p = abrir()
        ver(p, 'indice')
        ok('Propor as 2 de uma vez' in texto(p, '#raVarias') and 'cláusula 11.1' in texto(p, '#raVarias'), 'só as em aberto (a oficina e o restaurante), com a condição da cláusula')
        p.click('#raVarias [data-varias="propor"]')
        ok('Guardar 2 propostas, + R$ 245 por mês?' in texto(p, '#raVarias') and com_foco(p, '#raVarias [data-varias="sim"]') and not marcadas(p, OFI), 'pergunta antes, com quantas e quanto')
        p.click('#raVarias [data-varias="nao"]')
        ok('Propor as 2 de uma vez' in texto(p, '#raVarias') and not marcadas(p, OFI), 'cancelar não grava')
        p.click('#raVarias [data-varias="propor"]'); p.click('#raVarias [data-varias="sim"]')
        espera(p, "document.getElementById('raAviso').textContent.includes('2 propostas guardadas')")
        ok(marcadas(p, OFI)[0]['honorario_novo'] == 1365 and marcadas(p, RES)[0]['honorario_novo'] == 680, 'guarda as duas com o valor do índice')
        p.click('#raAviso [data-desfazer]')
        ok(espera(p, "document.getElementById('raAviso').textContent.includes('2 propostas desfeitas')") and not marcadas(p, OFI) and not marcadas(p, RES), 'o Desfazer tira as duas')
        p.click('#raVarias [data-varias="propor"]'); p.click('#raVarias [data-varias="sim"]')
        espera(p, "document.getElementById('raVarias').textContent.includes('Marcar as 2 como aceitas')")
        p.click('#raVarias [data-varias="aceitar"]')
        ok('Marcar 2 empresas como aceitas a partir de 01/2027' in texto(p, '#raVarias'), 'com as propostas guardadas, oferece marcar as do índice como aceitas')
        p.click('#raVarias [data-varias="sim"]')
        espera(p, "document.getElementById('raAviso').textContent.includes('2 reajustes aceitos')")
        ok([marcadas(p, i)[0]['status'] for i in (OFI, RES)] == ['aceito', 'aceito'] and '+ R$ 575 aceito · 4 empresas' in texto(p, '.ra-leg[data-foco="aceito"]'), 'as duas aceitas, e o quadro soma')
        p.click('#raAviso [data-desfazer]')
        ok(espera(p, "document.getElementById('raAviso').textContent.includes('2 de volta a propostas')") and [marcadas(p, i)[0]['status'] for i in (OFI, RES)] == ['proposto', 'proposto'], 'o Desfazer volta as duas pra proposta')
        # com o boleto de janeiro já gerado, a empresa não entra no lote: o mês livre é o seguinte, pela janela
        p = abrir(extra="(() => { const d = Object.getOwnPropertyDescriptor(window, '__mockDb'); Object.defineProperty(window, '__mockDb', { configurable: true, get: d.get, set(v) { d.set(v); v.cobrancas_mensais = [{ id: 'cb-ofi', cliente_id: 'rj-ofi', competencia: '2027-01', valor: 1200, status: 'emitido', itens_extras: [] }]; } }); })();")
        ver(p, 'indice'); p.click('#raVarias [data-varias="propor"]'); p.click('#raVarias [data-varias="sim"]')
        espera(p, "document.getElementById('raAviso').textContent.includes('2 propostas guardadas')")
        ok('como aceitas' not in texto(p, '#raVarias'), 'a que já tem o boleto de janeiro não entra em Marcar como aceitas')
        p.click(lin(OFI) + ' [data-aceitar]'); p.wait_for_selector('#ovAceite', state='visible')
        ok(p.input_value('#acMes') == '2027-02', 'e, pela janela, o mês dela é o seguinte: ' + p.input_value('#acMes'))

        print('7. os detalhes')
        p = abrir()
        ver(p, 'indice'); p.click(lin(OFI) + ' [data-det]')
        t, msg = texto(p, lin(OFI) + ' .ra-det'), p.input_value(lin(OFI) + ' [data-texto]')
        ok('O valor é o mesmo em todas as mensalidades que o sistema tem do Conta Azul, desde 12/2024.' in t and 'O motor dá R$ 1.260, pela revisão gravada.' in t and 'Nos planos de contabilidade: Essencial +' in t, 'os porquês, o motor e os planos')
        ok('cláusula 11.1' in msg and 'a Selic acumulou 14,14% e o IPCA, 4,82%' in msg and 'de R$ 1.200,00 para R$ 1.365,00' in msg and 'janeiro de 2027' in msg, 'o comunicado do índice, com a cláusula, os índices e os valores')
        p.click(lin(OFI) + ' [data-msg="convite"]')
        conv = p.input_value(lin(OFI) + ' [data-texto]')
        ok('panorama de 2026' in conv and 'R$' not in conv and com_foco(p, lin(OFI) + ' [data-msg="convite"]'), 'o convite da reunião, sem valor')
        ok(not any(re.search(r'\b(pra|pro|pras|pros|você|vocês)\b', x) for x in (msg, conv)), 'os dois em linguagem formal')
        p.click(lin(OFI) + ' [data-copiar]')
        ok(espera(p, "(window.__copiado || '').includes('panorama de 2026')") and 'Copiada' in texto(p, lin(OFI) + ' [data-copiado]'), 'copiar leva a mensagem à vista')
        ver(p, 'conversar'); p.click(lin(PAD) + ' [data-det]')
        ok(not p.query_selector(lin(PAD) + ' [data-msg]') and 'panorama de 2026' in p.input_value(lin(PAD) + ' [data-texto]') and 'Acima do índice do contrato, o reajuste depende do acordo' in texto(p, lin(PAD)), 'acima do índice, só o convite, com o porquê')
        ok('De R$ 500 mil pra R$ 700 mil em 12 meses' in texto(p, lin(PAD) + ' .ra-det'), 'o que cresceu, com os números')
        ok(p.get_attribute(lin(PAD) + ' .ra-det a:text-is("Panorama da reunião")', 'href') == 'clientes/editar.html?id=' + PAD + '&panorama=1', 'o Panorama da reunião abre a ficha dela já com as imagens')
        ok(p.get_attribute(lin(PAD) + ' .ra-det a:text-is("DRE do cliente")', 'href') == 'contabil-dre.html?cliente=' + PAD, 'e a DRE do cliente abre já nela')
        p.click(lin(PAD) + ' [data-tarefa]')
        p.wait_for_selector('#ntSalvar', state='visible')
        ok(p.input_value('#ntTitulo') == 'Conversar sobre o reajuste de 2027: PADARIA DO TESTE LTDA' and 'PADARIA DO TESTE LTDA' in texto(p, '#ntCliChips') and p.input_value('#ntResp') == 'Samuel', 'a tarefa da conversa abre com o título, a empresa e quem entrou')
        p.click('#ntSalvar')
        ok(espera(p, "window.__mockDb.tarefas.length === 1") and p.evaluate('window.__mockDb.tarefas[0].cliente_id') == PAD and espera(p, "document.getElementById('raAviso').textContent.includes('Tarefa criada na agenda.')"), 'criada, fica ligada à empresa, e a tela avisa')
        p.click(lin(PAD) + ' [data-revisar]')
        ok(espera(p, "document.getElementById('vForm').style.display === 'grid' && document.getElementById('vCarteira').style.display === 'none'") and 'PADARIA DO TESTE' in p.inner_text('#vForm'), 'Abrir no motor abre a revisão dela')

        print('7b. antes da conversa: o que está em aberto na empresa')
        p = abrir()
        p.evaluate('X => Object.assign(window.__mockDb, X)', EM_ABERTO)
        p.evaluate("window.addEventListener('mr:ver-vigia', e => { window.__vv = e.detail.cliente_id; })")
        chips = lambda i: p.eval_on_selector_all(lin(i) + ' [data-antes] .ra-ch', "e => e.map(x => [x.className.replace('ra-ch ', ''), x.textContent, x.getAttribute('href')])")
        ver(p, 'conversar'); p.click(lin(PAD) + ' [data-det]')
        ok(espera(p, f"document.querySelectorAll('{lin(PAD)} [data-antes] .ra-ch').length === 6") and chips(PAD) == [['err', '1 tarefa atrasada', f'clientes/editar.html?id={PAD}&aba=historico'],
            ['err', 'Alvará Sanitário vencido', 'societario-alvaras.html?a=al1'], ['warn', '1 aviso do vigia', None], ['warn', 'Certificado A1 vence em 9 dias', 'societario-certificados.html?c=cd1'],
            ['warn', 'R$ 4.321,09 em aberto na Receita', f'fiscal-regularizacao.html?debitos={PAD}'], ['info', 'Contabilidade feita até 06/2026', f'contabil-controle.html?empresa={PAD}']], 'o que está atrasado, vencendo e pendente nela, cada um com a tela dele: ' + str(chips(PAD)))
        ok(com_foco(p, lin(PAD) + ' [data-det]'), 'e o foco segue no botão dos detalhes')
        p.click(lin(PAD) + ' [data-antes-acao="vigia"]')
        ok(p.evaluate('window.__vv') == PAD, 'o aviso do vigia abre o cartão só com os desta empresa')
        p.wait_for_selector('.as-raiz .as-painel:not([hidden])', timeout=8000); p.click('.as-raiz [data-a="fechar"]')  # o painel aberto cobriria o Detalhes das outras
        p.evaluate('window.__mockDelay = 700')
        p.click(lin(MER) + ' [data-det]')
        ok('Vendo o que está em aberto nela…' in texto(p, lin(MER) + ' [data-antes]'), 'enquanto lê, diz')
        p.fill(lin(MER) + ' [data-texto]', 'O texto que eu mudei')
        ok(espera(p, f"!!document.querySelector('{lin(MER)} [data-antes] .ra-ch')") and chips(MER) == [['ok', 'Nada atrasado nem vencendo', None]], 'sem nada pedindo atenção, o verde')
        ok(p.input_value(lin(MER) + ' [data-texto]') == 'O texto que eu mudei' and com_foco(p, lin(MER) + ' [data-texto]'), 'e a leitura que chega não apaga o que já foi digitado na mensagem, nem tira o foco')
        p.evaluate("window.__mockDelay = 0; window.__mockErroTabela = { vigia_achados: 'x', tarefas: 'x' }")
        p.click(lin(TRA) + ' [data-det]')
        ok(espera(p, f"!!document.querySelector('{lin(TRA)} [data-antes-tentar]')") and 'Não consegui ler as tarefas e o vigia agora.' in texto(p, lin(TRA) + ' [data-antes]') and chips(TRA) == [], 'a fonte que falha é dita, sem o verde')
        p.evaluate('window.__mockErroTabela = null')
        p.focus(lin(TRA) + ' [data-antes-tentar]'); p.keyboard.press('Enter')
        ok(espera(p, f"!document.querySelector('{lin(TRA)} [data-antes-tentar]')") and chips(TRA) == [['ok', 'Nada atrasado nem vencendo', None]], 'e o Tentar de novo lê')
        p.evaluate("p => window.__mockDb.tarefas.forEach(t => { if (t.cliente_id === p) t.status = 'concluida'; })", PAD)
        p.click(lin(PAD) + ' [data-det]'); p.click(lin(PAD) + ' [data-det]')
        ok(espera(p, f"document.querySelectorAll('{lin(PAD)} [data-antes] .ra-ch').length === 5") and 'atrasada' not in texto(p, lin(PAD) + ' [data-antes]'), 'abrir de novo lê de novo: a tarefa concluída sai')

        print('8. a meta e o índice ficam no navegador')
        p = abrir()
        p.fill('#raMeta', '3000'); p.keyboard.press('Enter')
        ok('faltam R$ 1.880 pra meta' in texto(p, '#raPlacar') and p.input_value('#raMeta') == '3.000', 'a meta digitada vale na hora')
        p.click('#raAjustar')
        ok(p.is_visible('#raAjuste') and com_foco(p, '#raSelic') and 'cláusula 11.1' in texto(p, '#raAjuste') and p.get_attribute('#raAjuste a', 'href').startswith('https://www2.camara.leg.br/'), 'Mudar abre o índice, com a cláusula e a lei')
        p.fill('#raSelic', '4'); p.keyboard.press('Tab')
        ok('o IPCA, 4,82%' in texto(p, '#raIndice') and 'índice R$ 470' in texto(p, lin(PAD)), 'a maior das duas é a que vale: com a Selic a 4%, o IPCA (450 vira 470)')
        p.fill('#raTeto', '10'); p.keyboard.press('Tab')
        ok(p.input_value(lin(PAD) + ' [data-valor]') == '495', 'e o teto muda a sugestão (10%: 495)')
        p.fill('#raTeto', 'abc'); p.keyboard.press('Tab')
        ok(p.input_value('#raTeto') == '10', 'o teto que não é número volta')
        p.reload(); p.wait_for_selector('#raLista .ra-linha')
        ok(p.input_value('#raMeta') == '3.000' and 'o IPCA, 4,82%' in texto(p, '#raIndice') and p.input_value(lin(PAD) + ' [data-valor]') == '495', 'na volta, a meta, o índice e o teto estão como ficaram')

        print('9. a leitura que falha')
        p = abrir(extra="window.__mockErroTabela = { vw_ca_classificada: 'TypeError: Failed to fetch' };", ate='#raVista .leitura-falha')
        ok('Não consegui ler o histórico dos honorários agora.' in texto(p, '#raVista') and not p.query_selector('#raLista'), 'sem o histórico, só o aviso, nunca a conta pela metade')
        p.evaluate('window.__mockErroTabela = {}'); p.click('#raVista [data-tentar-leitura]')
        p.wait_for_selector('#raLista .ra-linha')
        ok('+ R$ 1.120' in texto(p, '#raPlacar'), 'o Tentar de novo lê e abre')
        p = abrir(extra="window.__mockErroTabela = { dominio_mensal: 'TypeError: Failed to fetch' };")
        ok('Não consegui ler o que cresceu (o Domínio) agora.' in texto(p, '#raFalhaDom') and 'Vendas' not in texto(p, lin(PAD)) and 'Última mudança em 01/2026' in texto(p, lin(PAD)), 'sem o Domínio, a tela segue e diz o que não veio')
        p.evaluate('window.__mockErroTabela = {}'); p.click('#raFalhaDom [data-tentar-leitura]')
        ok(espera(p, f"(document.querySelector('{lin(PAD)}') || {{ textContent: '' }}).textContent.includes('Vendas +40%')") and not texto(p, '#raFalhaDom'), 'e o Tentar de novo traz')
        p.evaluate("window.__mockErroTabela = { revisoes_honorario: 'TypeError: Failed to fetch' }")
        p.click(lin(PAD) + ' [data-propor]')
        espera(p, f"document.querySelector('{lin(PAD)} .ra-erro').textContent")
        e = texto(p, lin(PAD) + ' .ra-erro')
        ok(e.startswith('Não consegui guardar a proposta: ') and 'fetch' not in e and estado(p, PAD) == 'aberto' and p.is_enabled(lin(PAD) + ' [data-propor]') and p.input_value(lin(PAD) + ' [data-valor]') == '585', 'a gravação recusada avisa na linha, em português, e a régua fica: ' + e)

        print('10. o celular, os temas e quem não é sócio')
        for larg in (390, 360):
            p = abrir(larg, 800)
            ver(p, 'todas'); p.click('#raAjustar'); p.click(lin(OFI) + ' [data-det]'); p.click(lin(NOV) + ' [data-forcar]')
            passa = p.evaluate("""() => { const w = document.documentElement.clientWidth; return [document.documentElement.scrollWidth - w, [...document.querySelectorAll('#raVista *')].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.right > w + 1 || r.left < -1); }).slice(0, 4).map(e => e.className || e.tagName)]; }""")
            ok(passa[0] <= 0 and not passa[1], f'a {larg} px, com o índice, os detalhes e todas as linhas abertas, nada passa da tela: {passa}')
        p = abrir()
        ver(p, 'todas'); p.click(lin(OFI) + ' [data-det]')
        p.evaluate('window.scrollTo(0, 900)')
        ok(espera(p, "(() => { const e = document.getElementById('raFitaD'), r = e.getBoundingClientRect(), b = document.querySelector('.topbar').getBoundingClientRect(); return r.height > 10 && Math.abs(r.top - b.bottom) <= 2; })()") and texto(p, '#raFitaD') == '+ R$ 1.120 de R$ 2.000 faltam R$ 880', 'ao rolar, a meta vai numa fita presa embaixo da barra do alto')
        p.evaluate('window.scrollTo(0, 0)')
        ok(espera(p, "document.getElementById('raFita').hidden"), 'e some na volta')
        if FOTOS:
            for nome, larg, alt, tema in (('escuro', 1366, 900, 'escuro'), ('claro', 1366, 900, 'claro'), ('celular', 390, 844, 'escuro')):
                q = abrir(larg, alt, tema)
                q.wait_for_timeout(400); q.screenshot(path=str(pasta / f'reajuste-{nome}.png'))
                if larg > 400:
                    q.click(lin(PAD) + ' [data-det]'); q.wait_for_timeout(300); q.screenshot(path=str(pasta / f'reajuste-{nome}-detalhes.png'), full_page=True)
        p = abrir(tema='claro')
        ok(p.evaluate("document.documentElement.dataset.tema || document.documentElement.getAttribute('data-theme') || localStorage.getItem('mr_tema')") is not None and '+ R$ 1.120' in texto(p, '#raPlacar'), 'no tema claro também abre')
        p = abrir(extra="window.__mockEmail = 'fiscal@macedoereis.com.br';", ate=None)
        espera(p, "document.querySelectorAll('#prSeg button').length > 0"); p.wait_for_timeout(600)
        ok(not p.is_visible('#segCarteira') and not p.is_visible('#raVista') and not p.query_selector('#raPlacar'), 'quem não é sócio não vê a aba, nem pelo link')
        b.close()
    srv.shutdown()
    ok(not erros, 'nenhum erro de JavaScript' + ('' if not erros else ': ' + ' | '.join(erros[:4])))
    print('\n' + ('FALHOU: ' + str(falhas) + ' checagem(ns)' if falhas else 'tudo certo'))
    sys.exit(1 if falhas else 0)

if __name__ == '__main__':
    main()
