"""
O 13º salário e as Férias do DP (dp-decimo-terceiro.html e dp-ferias.html + assets/js/dp-anuais.js e dp-anuais-tela.js,
15/12/2026, pedido do Samuel) e os links da Folha de pagamento (dp-folha.html: ?novo=, ?funcionario=, ?recibo=, ?volta=).
Sem login e sem banco (o mock do conferir.py, com tarefas, números do Domínio e frios inventados só neste teste). O
relógio fica parado em 15/12/2026, às 10h de Brasília. O jsPDF do CDN fica de fora: entra um dublê que anota o texto.

    python tests/harness/dp-anuais.py

Confere:
  1. o 13º: os prazos do ano (a 2ª parcela e o INSS até 18/12, o dia 20 no domingo), a leitura do Domínio, o "Por onde
     começar" (a tarefa sem empresa, o Domínio que já calculou, o que falta até 18/12, a empresa sem a tarefa, os frios
     sem o recibo), os focos (abre em "Falta a 2ª parcela ou o INSS"), as colunas (a 1ª, a 2ª e o INSS com a nota do
     check; os funcionários e o 13º do Domínio), as etiquetas, o link "Abrir a tarefa" pra Agenda, a busca (pelo nome
     do frio), o foco do guia com o "Ver todas";
  2. a empresa aberta: a tarefa com os itens e o link da Agenda, o Domínio, os frios (os meses pela admissão do
     cadastro, pago, só a 1ª, saiu, falta) com o "Fazer na Folha" e o "Abrir na Folha";
  3. os recibos do 13º em lote: quem dá (os que saíram e os que já têm ficam de fora, com o porquê), os meses que se
     mudam e refazem o valor, o mês fora de 1 a 12 que não deixa criar, o total; criar grava os recibos (a 2ª parcela
     com a 1ª descontada; a parcela única) e imprime (o PDF com "13º salário (parcela única)" e "referente ao 13º");
  4. as férias: os focos (abre em "Fim de ano: a calcular", o pagamento vencido primeiro), o pagamento 2 dias antes do
     início no dia útil, os prazos do Domínio (vencidas, a conceder em 60 dias com a primeira até, as marcadas), as
     férias na folha, os frios (o período aquisitivo e o "Recibo de férias" pra Folha);
  5. a Folha pelos links: o cadastro do funcionário, o recibo novo de férias de um funcionário, o recibo aberto, o
     "Voltar" pra tela de onde veio (e o endereço limpo depois);
  6. o hub do DP: as linhas com os números ("4 a fazer" e "até 18/12"; "3 a fazer" e "1 pra pagar"; as convenções,
     "1 vencida"), a Folha de pagamento um card só com as quatro linhas; e as abas nas quatro telas;
  7. texto de fora entra como texto (o nome com <img onerror>); o celular (nada passa da largura; a janela cabe);
e nenhum erro de JavaScript. Termina com código 1 se alguma checagem falhar.
Pré-requisito: pip install playwright e python -m playwright install chromium
"""
import sys, json, pathlib
sys.dont_write_bytecode = True
try: sys.stdout.reconfigure(encoding='utf-8')
except Exception: pass
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from conferir import montar_site, servir

def cli(i, nome, doc, fantasia=None):
    return {'id': i, 'nome_principal': nome, 'nome_fantasia': fantasia, 'documento': doc, 'cidade': 'Três Coroas', 'uf': 'RS', 'status': 'ativo'}
CLIENTES = [cli('e1', 'PADARIA DO TESTE LTDA', '11111111000111', 'PADARIA TESTE'), cli('e2', 'OFICINA MODELO DE TESTE LTDA', '22222222000122'),
            cli('e3', 'MERCADO FICTÍCIO LTDA', '33333333000133'), cli('e4', 'LOJA DOS FRIOS LTDA', '44444444000144'),
            cli('e5', '<img src=x onerror="window.__pego=1"> COMÉRCIO', '55555555000155'), cli('e6', 'EMPRESA SEM TAREFA LTDA', '66666666000166')]
CARTEIRA = [{'cliente_id': c['id'], 'entrada': '2024-01-01', 'saida': None} for c in CLIENTES]
def T(i, cliente, titulo, descricao, status='pendente', prazo='2026-12-18', competencia='2026-12', **x):
    return {'id': i, 'setor': 'dp', 'cliente_id': cliente, 'titulo': titulo, 'descricao': descricao, 'status': status, 'prazo': prazo,
            'competencia': competencia, 'responsavel': 'Vitória', 'prioridade': 'media', 'concluida_em': x.get('concluida_em'), 'concluida_por': x.get('concluida_por'),
            'clientes': None, 'posicao': 0, 'hora': None, 'proposta_id': None, 'transicao_id': None}
D2 = '13° SALÁRIO 2° PARCELA E INSS (DEZEMBRO)'
D1 = '13° SALÁRIO 1° PARCELA (NOVEMBRO)'
FE = 'FÉRIAS DE FIM DE ANO (DEZEMBRO)'
TAREFAS = [
    T('d2e1', 'e1', D2, '☑ 2ª parcela · 14/12/2026\n☐ INSS'),
    T('d2e2', 'e2', D2, '☐ 2ª parcela\n☐ INSS'),
    T('d2e3', 'e3', D2, '☑ 2ª parcela · 11/12/2026\n☑ INSS · 11/12/2026', status='concluida', concluida_em='2026-12-11T18:00:00+00:00', concluida_por='rh@macedoereis.com.br'),
    T('d2e5', 'e5', D2, '☐ 2ª parcela\n☐ INSS'),
    T('d2sem', None, D2, 'Na planilha está só FULANA: vincule a empresa nesta tarefa.\n☑ 2ª parcela · 10/12/2026\n☐ INSS'),
    T('d1e1', 'e1', D1, None, status='concluida', prazo='2026-11-16', competencia='2026-11', concluida_em='2026-11-14T13:00:00+00:00'),
    T('d1e2', 'e2', D1, None, status='concluida', prazo='2026-11-16', competencia='2026-11', concluida_em='2026-11-14T13:00:00+00:00'),
    T('rec13', 'e4', 'Recibo 13°', 'Conferir os recibos dos frios', prazo='2026-12-16', competencia=None),
    T('fee1', 'e1', FE, 'De 16/12/2026 a 04/01/2027, volta em 05/01/2027 (20 dias).\n☑ Confirmar com a empresa se vai ter férias no fim do ano: de quem e de quando a quando\n☐ Calcular e enviar (começa em 16/12: o pagamento era até 14/12)'),
    T('fee2', 'e2', FE, '☐ Confirmar com a empresa se vai ter férias no fim do ano: de quem e de quando a quando\n☐ Calcular e enviar (o pagamento é até 2 dias antes do início)'),
    T('fee3', 'e3', FE, 'Não vai ter férias no fim do ano.\n☑ Confirmar com a empresa se vai ter férias no fim do ano: de quem e de quando a quando', status='concluida', concluida_em='2026-12-10T12:00:00+00:00'),
    T('fee6', 'e6', FE, 'De 22/12/2026 a 03/01/2027, volta em 04/01/2027 (13 dias).\n☑ Confirmar com a empresa se vai ter férias no fim do ano: de quem e de quando a quando\n☐ Calcular e enviar (o pagamento é até 18/12)'),
]
def M(codigo, cliente, comp, fun, dec=None, fer=None):
    return {'codigo': codigo, 'cliente_id': cliente, 'competencia': comp, 'funcionarios_ativos': fun, 'decimo_terceiro': dec, 'ferias': fer}
DOMINIO = [M(1, 'e1', '2026-12', 5, 8000, 0), M(1, 'e1', '2026-11', 5, 0, 1200), M(2, 'e2', '2026-12', 3, 5000), M(3, 'e3', '2026-12', 2, 4000),
           M(6, 'e6', '2026-12', 4, None), M(5, 'e5', '2026-12', 1, None)]
PRAZOS = [{'codigo': 2, 'bloco': 'ferias', 'cliente_id': 'e2', 'ferias_vencem_60': 2, 'ferias_vencem_30': 1, 'ferias_vencidas': 1, 'ferias_marcadas_60': 1,
           'ferias_proximo_limite': '2027-01-07', 'dados_ate': '2026-12-15', 'atualizado_em': '2026-12-15T10:20:00Z'},
          {'codigo': 6, 'bloco': 'ferias', 'cliente_id': 'e6', 'ferias_vencem_60': 1, 'ferias_vencem_30': 1, 'ferias_vencidas': 0, 'ferias_marcadas_60': 0,
           'ferias_proximo_limite': '2026-12-20', 'dados_ate': '2026-12-15', 'atualizado_em': '2026-12-15T10:20:00Z'}]
def F(i, nome, tipo_valor, valor, admissao, saida=None):
    return {'id': i, 'cliente_id': 'e4', 'nome': nome, 'funcao': None, 'admissao': admissao, 'saida': saida, 'tipo_valor': tipo_valor, 'valor': valor,
            'horas_semana': 44, 'insalubridade': 0, 'observacao': None}
FUNCS = [F('f1', 'ANA DE TESTE', 'mes', 2000, '2026-05-04'), F('f2', 'BRUNO DE TESTE', 'mes', 1700, '2025-03-10'), F('f3', 'CARLA DE TESTE', 'hora', 10, None),
         F('f4', 'DIEGO DE TESTE', 'mes', 1500, '2026-01-05', '2026-09-30'), F('f5', 'EDUARDA DE TESTE', 'mes', 1800, '2026-07-01'),
         F('f6', 'FÁBIO DE TESTE', 'mes', 1000, '2024-01-01')]
RECIBOS = [{'id': 'r5', 'cliente_id': 'e4', 'funcionario_id': 'f5', 'nome': 'EDUARDA DE TESTE', 'tipo': 'decimo2', 'competencia': '2026-12', 'periodo_de': None, 'periodo_ate': None,
            'tipo_valor': 'mes', 'valor': 1800, 'horas_semana': 44, 'insalubridade': 0, 'itens': [{'ev': 'decimo', 'q': 6, 'desc': None, 'v': 90000}], 'arredondar': True,
            'arredondamento': 0, 'total': 900, 'pagamento': None, 'observacao': None, 'criado_em': '2026-12-12T12:00:00Z'},
           {'id': 'r6', 'cliente_id': 'e4', 'funcionario_id': 'f6', 'nome': 'FÁBIO DE TESTE', 'tipo': 'decimo1', 'competencia': '2026-11', 'periodo_de': None, 'periodo_ate': None,
            'tipo_valor': 'mes', 'valor': 1000, 'horas_semana': 44, 'insalubridade': 0, 'itens': [{'ev': 'decimo1', 'q': 12, 'desc': None, 'v': 50000}], 'arredondar': True,
            'arredondamento': 0, 'total': 500, 'pagamento': None, 'observacao': None, 'criado_em': '2026-11-20T12:00:00Z'}]
RODADAS = [{'id': 'rod1', 'inicio': '2026-12-15T10:05:00Z', 'fim': '2026-12-15T10:20:00Z', 'dados_ate': '2026-12-15'}]
# as convenções (dentro da Folha de pagamento desde 15/12/2026): uma vencida, uma que vence em 60 dias e uma vigente
def CV(i, categoria, fim):
    return {'id': i, 'categoria': categoria, 'sindicato_laboral': 'SINDICATO DE TESTE', 'sindicato_patronal': None, 'abrangencia': 'Três Coroas',
            'vigencia_inicio': '2026-01-01', 'vigencia_fim': fim, 'reajuste_percentual': None, 'created_at': '2026-06-08T12:00:00Z', 'convencao_pisos': []}
CONVS = [CV('cv1', 'COMÉRCIO DE TESTE', '2026-06-30'), CV('cv2', 'INDÚSTRIA DE TESTE', '2027-01-31'), CV('cv3', 'SERVIÇOS DE TESTE', '2027-12-31')]

SEMEAR = """
(() => {
  const C = %s, K = %s, T = %s, D = %s, P = %s, F = %s, R = %s, RO = %s, CV = %s;
  let db;
  Object.defineProperty(window, '__mockDb', { configurable: true, get() { return db; }, set(v) {
    db = v;
    v.clientes.push(...C); v.carteira_info.push(...K);
    v.tarefas = v.tarefas.filter(t => t.setor !== 'dp').concat(T);
    v.dominio_mensal = D; v.dominio_dp_prazos = P; v.folha_funcionarios = F; v.folha_recibos = R; v.dominio_rodadas = RO; v.convencoes = CV;
  } });
})();
""" % tuple(json.dumps(x, ensure_ascii=False) for x in (CLIENTES, CARTEIRA, TAREFAS, DOMINIO, PRAZOS, FUNCS, RECIBOS, RODADAS, CONVS))
DUBLE_PDF = r"""
window.__pdfTextos = []; window.__pdfSalvo = null;
(() => {
  class Doc {
    constructor(){ window.__pdfTextos = []; }
    text(t){ (Array.isArray(t) ? t : [t]).forEach(s => window.__pdfTextos.push(String(s))); return this; }
    splitTextToSize(t){ return [String(t)]; }
    addPage(){ return this; }
    save(nome){ window.__pdfSalvo = nome; return this; }
  }
  for (const m of ['rect', 'line', 'setFont', 'setFontSize', 'setTextColor', 'setDrawColor', 'setLineWidth', 'setLineDashPattern'])
    Doc.prototype[m] = function () { return this; };
  Object.defineProperty(window, 'jspdf', { value: { jsPDF: Doc }, writable: false });
})();
"""
TOUR = "(() => { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).startsWith('mr_tour_') ? 'ok' : g.call(this, k); }; })()"

falhas = 0
def ok(cond, msg):
    global falhas
    print(('  ✓ ' if cond else '  ✗ ') + msg)
    if not cond: falhas += 1

def nova(b, base, url, largura=1400, altura=900, erros=None):
    cx = b.new_context(viewport={'width': largura, 'height': altura})
    p = cx.new_page()
    if erros is not None: p.on('pageerror', lambda e: erros.append(str(e)))
    p.on('dialog', lambda d: d.accept())
    p.route('**/cdnjs.cloudflare.com/**', lambda r: r.abort())
    p.add_init_script(TOUR); p.add_init_script(SEMEAR); p.add_init_script(DUBLE_PDF)
    p.clock.set_fixed_time('2026-12-15T13:00:00Z')
    p.goto(base + url)
    return p

def linha(p, id_):
    return p.locator(f'.da-emp[data-id="{id_}"]')
def ids(p):
    return p.eval_on_selector_all('#lista .da-emp', 'els => els.map(e => e.dataset.id)')
def focos(p):
    return p.eval_on_selector_all('#focos [data-foco]', 'els => Object.fromEntries(els.map(e => [e.dataset.foco, e.querySelector(".fc-num").textContent]))')

def main():
    from playwright.sync_api import sync_playwright
    montar_site()
    srv, porta = servir(); base = f'http://127.0.0.1:{porta}/'
    erros = []
    with sync_playwright() as pw:
        b = pw.chromium.launch()

        print('1. O 13º: o alto, o guia, os focos e a lista')
        p = nova(b, base, 'dp-decimo-terceiro.html', erros=erros)
        p.wait_for_selector('#lista .da-emp', timeout=8000)
        prazos = p.inner_text('#prazos')
        ok('2ª parcela até 18/12/2026' in prazos and 'o dia 20 cai em domingo' in prazos and 'INSS do 13º até 18/12/2026' in prazos and 'até 20/01/2027' in prazos
           and 'Lei 8.620/1993, art. 7º' in prazos, f'os prazos do ano ({prazos!r})')
        ok(p.inner_text('#ano') == '2026', 'abre em 2026')
        ok(p.inner_text('#leitura').startswith('Domínio lido hoje às 07h05.'), f'a leitura do Domínio pela hora de Brasília ({p.inner_text("#leitura")[:60]!r})')
        guia = p.inner_text('#guiaLista')
        ok('1 tarefa do 13º está sem a empresa' in guia and '1 empresa tem o 13º calculado no Domínio em dezembro e a 2ª parcela sem o check' in guia
           and '2 empresas com a 2ª parcela por fazer e 4 com o INSS do 13º por fazer, até 18/12/2026 (sexta, em 3 dias)' in guia
           and '1 empresa tem funcionário no Domínio e não tem a tarefa do 13º de 2026' in guia
           and '4 funcionários dos frios sem o recibo do 13º, em 1 empresa' in guia, f'o "Por onde começar" ({guia!r})')
        n = focos(p)
        ok(n == {'falta': '4', 'calculado': '1', 'emdia': '1', 'frios': '1', 'todas': '7'}, f'os números dos focos ({n})')
        ok(p.get_attribute('#focos [data-foco="falta"]', 'aria-pressed') == 'true', 'abre no "Falta a 2ª parcela ou o INSS"')
        ok(ids(p) == ['tarefa:d2sem', 'e5', 'e2', 'e1'], f'a tarefa sem empresa em cima, o resto pelo nome ({ids(p)})')
        l2 = linha(p, 'e2').inner_text()
        ok('o Domínio já calculou: confira e marque' in l2 and '3 funcionários' in l2 and '13º de dezembro: R$ 5.000,00' in l2, f'a empresa com o 13º no Domínio e sem o check ({l2!r})')
        l1 = linha(p, 'e1').inner_text()
        ok('✓ feito' in l1 and '14/12/2026' in l1 and 'falta' in l1 and 'tarefa concluída em 14/11/2026' in l1, f'a 1ª parcela, a 2ª com a nota e o INSS que falta ({l1!r})')
        ok(linha(p, 'e1').locator('.da-emp-linha > a').get_attribute('href') == 'agenda.html?tarefa=d2e1', '"Abrir a tarefa" leva à tarefa na Agenda')
        ok(p.evaluate('window.__pego') is None and '<img src=x' in linha(p, 'e5').inner_text(), 'o nome com <img onerror> entra como texto')
        p.click('#focos [data-foco="todas"]')
        ok(len(ids(p)) == 7 and 'sem a tarefa do 13º de 2026' in linha(p, 'e6').inner_text(), 'em "Todas", as 7, e a empresa sem a tarefa marcada')
        p.fill('#busca', 'carla')
        ok(ids(p) == ['e4'], f'a busca acha a empresa pelo nome do frio ({ids(p)})')
        p.fill('#busca', '')
        p.click('#guiaLista li:nth-child(4) [data-guia]')
        ok(ids(p) == ['e6'] and 'Mostrando: Com funcionário no Domínio e sem a tarefa do 13º (1)' in p.inner_text('#mostrando'), 'o foco do guia, com o "Mostrando"')
        p.click('#mostrando [data-foco-todas]')
        ok(p.get_attribute('#focos [data-foco="todas"]', 'aria-pressed') == 'true' and p.is_hidden('#mostrando'), '"Ver todas" volta')

        print('2. A empresa aberta')
        linha(p, 'e1').locator('.da-nome button').click()
        c1 = linha(p, 'e1').locator('.da-corpo').inner_text()
        ok('A 2ª parcela e o INSS' in c1 and '2ª parcela · 14/12/2026' in c1 and 'Abrir a tarefa na Agenda' in c1 and '13º calculado em dezembro: R$ 8.000,00' in c1
           and '5 funcionários ativos em dezembro de 2026 (em fechamento)' in c1, f'a tarefa e o Domínio ({c1[:300]!r})')
        ok(linha(p, 'e1').locator('.da-nome button').get_attribute('aria-expanded') == 'true', 'o aria-expanded')
        linha(p, 'e4').locator('.da-nome button').click()
        c4 = linha(p, 'e4').locator('.da-corpo')
        t4 = c4.inner_text()
        ok('Outras tarefas do 13º' in t4 and 'Recibo 13°' in t4, 'a outra tarefa do 13º da empresa')
        linhas = c4.locator('table.da tbody tr').all_inner_texts()
        ok(len(linhas) == 6 and '8/12' in linhas[0] and 'falta' in linhas[0] and 'sem a admissão' in linhas[2] and '12/12' in linhas[2]
           and 'saiu em 30/09/2026' in linhas[3] and 'R$ 900,00 (parcela única)' in linhas[4] and 'só a 1ª parcela: R$ 500,00' in linhas[5], f'os frios ({linhas})')
        ok(c4.locator('table.da tbody tr:nth-child(1) a').get_attribute('href') == 'dp-folha.html?cliente=e4&competencia=2026-12&novo=decimo2&funcionario=f1&volta=dp-decimo-terceiro.html',
           '"Fazer na Folha" com a empresa, o mês, o recibo e o funcionário')
        ok(c4.locator('table.da tbody tr:nth-child(5) a').get_attribute('href') == 'dp-folha.html?cliente=e4&competencia=2026-12&recibo=r5&volta=dp-decimo-terceiro.html',
           '"Abrir na Folha" com o recibo')
        ok('Recibos do 13º (4)' in c4.locator('[data-lote]').inner_text(), 'o botão dos recibos em lote, com quantos dão')

        print('3. Os recibos do 13º em lote')
        c4.locator('[data-lote]').click()
        p.wait_for_selector('#daLote.is-open', timeout=3000)
        ok(p.inner_text('#daLoteTitulo') == 'Recibos do 13º: LOJA DOS FRIOS LTDA' and p.input_value('#daParcela') == 'segunda', 'a janela abre na 2ª parcela de dezembro')
        ok(p.is_hidden('#daLoteImprimir'), 'o "Imprimir" só aparece depois de criar')
        lt = p.locator('#daLoteLinhas tr').all_inner_texts()
        ok(len(lt) == 6 and 'R$ 1.334,00' in lt[0] and 'R$ 1.700,00' in lt[1] and 'R$ 2.200,00' in lt[2] and 'saiu em 30/09/2026' in lt[3]
           and 'já tem o recibo: R$ 900,00' in lt[4] and 'R$ 500,00' in lt[5], f'os valores e os de fora ({lt})')
        ok(p.inner_text('#daLoteQtd') == '4 recibos marcados' and p.inner_text('#daLoteTotal') == 'R$ 5.734,00' and p.inner_text('#daLoteCriar') == 'Criar os 4 recibos', 'o total')
        p.fill('#daLoteLinhas [data-meses="0"]', '12')
        ok('R$ 2.000,00' in p.inner_text('#daLoteLinhas [data-valor="0"]') and p.inner_text('#daLoteTotal') == 'R$ 6.400,00', 'mudar os meses refaz o valor e o total')
        p.fill('#daLoteLinhas [data-meses="1"]', '13')
        ok('Os meses vão de 1 a 12.' in p.inner_text('#daLoteLinhas [data-valor="1"]') and p.inner_text('#daLoteQtd') == '3 recibos marcados', 'o mês fora de 1 a 12 sai da conta')
        p.click('#daLoteCriar')
        ok('BRUNO DE TESTE: Os meses vão de 1 a 12.' in p.inner_text('#daLoteErro') and p.evaluate("window.__mockDb.folha_recibos.length") == 2, 'e não deixa criar (nada gravado)')
        p.fill('#daLoteLinhas [data-meses="1"]', '12')
        p.fill('#daPag', '2026-12-18')
        p.click('#daLoteCriar')
        p.wait_for_selector('#daLoteImprimir:not([hidden])', timeout=3000)
        novos = p.evaluate("JSON.parse(JSON.stringify(window.__mockDb.folha_recibos.filter(r => !['r5','r6'].includes(r.id))))")
        porNome = {r['nome']: r for r in novos}
        ok(len(novos) == 4 and all(r['tipo'] == 'decimo2' and r['competencia'] == '2026-12' and r['pagamento'] == '2026-12-18' and r['cliente_id'] == 'e4' for r in novos),
           f'4 recibos da 2ª parcela de dezembro, com o pagamento ({[(r["nome"], r["tipo"], r["competencia"]) for r in novos]})')
        ok(porNome['ANA DE TESTE']['total'] == 2000 and porNome['FÁBIO DE TESTE']['total'] == 500
           and [i['ev'] for i in porNome['FÁBIO DE TESTE']['itens']] == ['decimo', 'decimo_pago'] and porNome['CARLA DE TESTE']['total'] == 2200,
           'os valores gravados (a 1ª parcela descontada do FÁBIO)')
        ok('Pronto: 4 recibos criados, total de R$ 6.400,00' in p.inner_text('#daLoteAviso') and p.inner_text('#daLoteImprimir') == 'Imprimir os 4 recibos', 'o aviso e o imprimir')
        ok(sum('já tem o recibo' in x for x in p.locator('#daLoteLinhas tr').all_inner_texts()) == 5, 'quem acabou de ganhar o recibo fica de fora')
        p.click('#daLoteImprimir')
        txt = ' | '.join(p.evaluate('window.__pdfTextos'))
        ok(p.evaluate('window.__pdfSalvo') == 'Recibos LOJA DOS FRIOS LTDA 2026-12.pdf' and '13º salário (parcela única)' in txt and 'referente ao 13º salário de 2026' in txt
           and '13º salário - 2ª parcela' in txt and 'referente à 2ª parcela do 13º salário de 2026' in txt, f'o PDF ({p.evaluate("window.__pdfSalvo")})')
        p.keyboard.press('Escape')
        p.wait_for_selector('#daLote:not(.is-open)', state='attached', timeout=3000)
        ok(p.is_hidden('#daLote'), 'o Esc fecha a janela')
        ok('Recibos do 13º' in linha(p, 'e4').locator('[data-lote]').inner_text() and linha(p, 'e4').locator('[data-lote]').is_disabled(), 'na lista, ninguém mais pra fazer')
        p.close()

        print('4. As férias')
        p = nova(b, base, 'dp-ferias.html', erros=erros)
        p.wait_for_selector('#lista .da-emp', timeout=8000)
        n = focos(p)
        ok(n == {'calcular': '2', 'confirmar': '1', 'vencidas': '1', 'conceder': '2', 'frios': '1', 'todas': '6'}, f'os números dos focos ({n})')
        ok(p.get_attribute('#focos [data-foco="calcular"]', 'aria-pressed') == 'true' and ids(p) == ['e1', 'e6'], f'abre em "a calcular", o pagamento vencido primeiro ({ids(p)})')
        l1 = linha(p, 'e1').inner_text()
        ok('pagamento das férias vencido' in l1 and 'a calcular e enviar' in l1 and 'começa 16/12, pagar até 14/12 (ontem)' in l1, f'a empresa com o pagamento vencido ({l1!r})')
        l6 = linha(p, 'e6').inner_text()
        ok('começa 22/12, pagar até 18/12 (em 3 dias)' in l6 and 'a 1ª até 20/12/2026' in l6, f'o pagamento até a sexta antes do domingo, e o prazo do Domínio ({l6!r})')
        guia = p.inner_text('#guiaLista')
        ok('1 empresa com as férias começando e o pagamento já vencido' in guia and '2 empresas com as férias de fim de ano a calcular e enviar' in guia
           and '1 empresa ainda sem a confirmação' in guia and '1 empresa com férias vencidas no Domínio' in guia, f'o "Por onde começar" ({guia!r})')
        p.click('#focos [data-foco="vencidas"]')
        linha(p, 'e2').locator('.da-nome button').click()
        c2 = linha(p, 'e2').locator('.da-corpo').inner_text()
        ok('1 funcionário com as férias vencidas' in c2 and 'Férias pra conceder: 2 funcionários nos próximos 60 dias (1 nos próximos 30), a primeira tem de começar até 07/01/2027; 1 já marcada no Domínio.' in c2,
           f'os prazos do Domínio ({c2[:400]!r})')
        p.click('#focos [data-foco="todas"]')
        linha(p, 'e1').locator('.da-nome button').click()
        c1 = linha(p, 'e1').locator('.da-corpo').inner_text()
        ok('Férias na folha: novembro de 2026 R$ 1.200,00' in c1 and 'o pagamento é até 14/12/2026 (segunda, ontem)' in c1, f'as férias na folha e o pagamento ({c1[:500]!r})')
        linha(p, 'e4').locator('.da-nome button').click()
        c4 = linha(p, 'e4').locator('.da-corpo')
        fr = c4.locator('table.da tbody tr').all_inner_texts()
        ok(len(fr) == 5 and 'desde 04/05/2026: 7/12' in fr[0] and 'um ano de casa em 04/05/2027' in fr[0] and 'desde 10/03/2026' in fr[1]
           and 'a conceder: as férias têm de começar até' in fr[1] and 'começando agora, os dias depois de 31/12/2026 (o fim do período concessivo) saem em dobro' in fr[4],
           f'os frios trabalhando hoje e o período aquisitivo ({fr})')
        href = c4.locator('table.da tbody tr:nth-child(1) a').last.get_attribute('href')
        ok(href == 'dp-folha.html?cliente=e4&competencia=2026-12&novo=ferias&funcionario=f1&volta=dp-ferias.html', f'o "Recibo de férias" pra Folha ({href})')

        print('5. A Folha pelos links')
        c4.locator('table.da tbody tr:nth-child(1) a').last.click()
        p.wait_for_selector('#ovRec.is-open', timeout=6000)
        ok(p.inner_text('#rTitulo') == 'Novo recibo: ANA DE TESTE' and p.input_value('#rTipo') == 'ferias', 'o recibo novo de férias do funcionário')
        ok(p.inner_text('#volta') == '← Voltar às Férias' and p.get_attribute('#volta', 'href') == 'dp-ferias.html?empresa=e4', 'o "Voltar" pra tela de onde veio, na mesma empresa')
        ok('novo=' not in p.url and 'funcionario=' not in p.url and 'volta=dp-ferias.html' in p.url and 'cliente=e4' in p.url, f'o endereço limpo, com o voltar ({p.url})')
        p.click('#rCancelar')
        p.click('#volta')
        p.wait_for_selector('#lista .da-emp', timeout=8000)
        ok(p.url.endswith('dp-ferias.html?empresa=e4'), 'o "Voltar" volta, na mesma empresa')
        ok('is-open' in (p.get_attribute('.da-emp[data-id="e4"]', 'class') or ''), 'e a empresa vem aberta')
        p.close()
        p = nova(b, base, 'dp-folha.html?cliente=e4&competencia=2026-12&novo=funcionario&volta=dp-decimo-terceiro.html', erros=erros)
        p.wait_for_selector('#ovFunc.is-open', timeout=6000)
        ok(p.inner_text('#fTitulo') == 'Novo funcionário' and p.inner_text('#volta') == '← Voltar ao 13º salário', 'o cadastro do funcionário, com o voltar ao 13º')
        p.close()
        p = nova(b, base, 'dp-folha.html?cliente=e4&competencia=2026-11&recibo=r5&volta=dp-decimo-terceiro.html', erros=erros)
        p.wait_for_selector('#ovRec.is-open', timeout=6000)
        ok(p.inner_text('#rTitulo') == 'EDUARDA DE TESTE' and p.input_value('#competencia') == '2026-12', 'o recibo aberto, no mês dele')
        chip = p.locator('.fp-func[data-id="f5"] .fp-chip').inner_text()
        ok('13º salário (parcela única)' in chip, f'o chip do 13º de uma vez ({chip!r})')
        p.close()
        p = nova(b, base, 'dp-folha.html?cliente=e4&competencia=2026-12&volta=https://exemplo.com/', erros=erros)
        p.wait_for_selector('#lista .fp-func', timeout=6000)
        ok(p.locator('#volta').count() == 0 and 'volta=' not in p.url, 'o "volta" de fora não vira link')
        p.close()

        print('6. O hub do DP')
        p = nova(b, base, 'dp.html', erros=erros)
        p.wait_for_function("() => ['dp-decimo-terceiro.html','dp-ferias.html'].every(h => { const e = document.querySelector('.card-status[data-mod=\"' + h + '\"]'); return e && !e.classList.contains('st-load'); })", timeout=8000)
        # o número chega antes de o guarda do login mostrar a tela: sem esperar ela aparecer, o inner_text volta vazio
        p.wait_for_selector('.card-status[data-mod="dp-ferias.html"]', state='visible', timeout=8000)
        s13 = p.inner_text('.card-status[data-mod="dp-decimo-terceiro.html"]'); sfe = p.inner_text('.card-status[data-mod="dp-ferias.html"]')
        p13 = p.locator('a[href="dp-decimo-terceiro.html"] .badge-hoje').inner_text(); pfe = p.locator('a[href="dp-ferias.html"] .badge-hoje').inner_text()
        ok(s13 == '4 a fazer' and p13.lower() == 'até 18/12', f'o card do 13º ({s13!r}, {p13!r})')
        ok(sfe == '3 a fazer' and pfe.lower() == '1 pra pagar', f'o card das férias ({sfe!r}, {pfe!r})')
        # 15/12/2026: o 13º, as férias e as convenções dentro da Folha de pagamento, um card só com as quatro linhas
        FOLHA = ['dp-folha.html', 'dp-decimo-terceiro.html', 'dp-ferias.html', 'dp-convencoes.html']
        subs = p.evaluate("() => [...document.querySelectorAll('.dp-folha-grupo a.dp-sub')].map(a => a.getAttribute('href'))")
        soltos = p.locator(', '.join(f'a.dashboard-card[href="{h}"]' for h in FOLHA)).count()
        ok(subs == FOLHA and soltos == 0, f'a Folha de pagamento é um card só, com os quatro dentro ({subs}, {soltos} solto)')
        ok(p.locator('.dp-folha-grupo').count() == 1 and p.locator('.dp-folha-grupo .badge-hoje').count() == 2, 'os selos do 13º e das férias ficam na linha de cada um')
        p.wait_for_function("() => !document.querySelector('.card-status[data-mod=\"dp-convencoes.html\"]').classList.contains('st-load')", timeout=8000)
        scv = p.inner_text('.card-status[data-mod="dp-convencoes.html"]')
        ok(scv == '1 vencida', f'a linha das convenções conta a vencida, como a tela ({scv!r})')
        p.close()

        print('6b. As abas da Folha')
        for url in FOLHA:
            p = nova(b, base, url, erros=erros)
            p.wait_for_selector('nav.fl-seg', timeout=8000)
            abas = p.evaluate("() => [...document.querySelectorAll('nav.fl-seg a')].map(a => [a.getAttribute('href'), a.getAttribute('aria-current')])")
            ok([h for h, _ in abas] == FOLHA and [h for h, c in abas if c == 'page'] == [url],
               f'{url}: as quatro abas, com a de agora marcada ({abas})')
            ok('Folha de pagamento' in p.inner_text('.page-header .breadcrumb'), f'{url}: o caminho passa pela Folha de pagamento')
            if url == 'dp-convencoes.html':
                p.wait_for_selector('#lista .conv-card', timeout=8000)
                ok(p.inner_text('#cTodas') == '3' and p.inner_text('#cVenc') == '1' and p.inner_text('#cVenc60') == '1' and p.inner_text('#cVig') == '1',
                   'as convenções abrem com as abas e os números de sempre (3: 1 vencida, 1 vence em 60 dias, 1 vigente)')
            p.close()

        print('7. O celular')
        for url in ('dp-decimo-terceiro.html', 'dp-ferias.html'):
            p = nova(b, base, url, 390, 700, erros=erros)
            p.wait_for_selector('#lista .da-emp', timeout=8000)
            p.click('#focos [data-foco="todas"]')
            p.locator('.da-emp[data-id="e4"] .da-nome button').click()
            larg = p.evaluate('document.documentElement.scrollWidth')
            ok(larg <= 390, f'{url}: nada passa da largura ({larg})')
            if url == 'dp-decimo-terceiro.html':
                p.reload(); p.wait_for_selector('#lista .da-emp', timeout=8000)
                p.click('#focos [data-foco="todas"]')
                p.locator('.da-emp[data-id="e4"] .da-nome button').click()
                p.locator('.da-emp[data-id="e4"] [data-lote]').click()
                p.wait_for_selector('#daLote.is-open', timeout=3000)
                cabe = p.evaluate("""() => { const h = document.querySelector('#daLote .fa-modal-head').getBoundingClientRect(), f = document.querySelector('#daLote .fa-modal-foot').getBoundingClientRect();
                  return h.top >= 0 && f.bottom <= innerHeight && document.documentElement.scrollWidth <= innerWidth; }""")
                ok(cabe, 'a janela dos recibos cabe na tela, com o título e os botões à vista')
            p.close()
        b.close()
    srv.shutdown()
    if erros: print('Erros de JavaScript:\n  ' + '\n  '.join(erros[:10]))
    ok(not erros, 'nenhum erro de JavaScript')
    print('\nResultado:', 'TUDO OK' if not falhas else f'{falhas} FALHA(S)')
    sys.exit(1 if falhas else 0)

if __name__ == '__main__':
    main()
