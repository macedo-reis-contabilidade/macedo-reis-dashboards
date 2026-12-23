"""Teste da recomendação do sistema na tela da Reforma Tributária (fiscal-reforma.html, 17/12/2026): o prazo pela fase das
janelas da opção (rt-prazos.js), o bloco "O que fazer até…" com quantas empresas em cada ação (rt-triagem.js, a triagem
gravada em rt_parametros), o filtro da lista, a coluna "Sistema recomenda", o bloco da ficha (o porquê, os três cenários
do crédito das compras e o que falta) e a opção cancelada no portal (na ficha, em massa e pela decisão da lista).
Sem login e sem banco: o mock do conferir.py, com o relógio parado em 17/12/2026. Os casos, os clientes e a triagem são
inventados e entram no banco falso por uma armadilha em window.__mockDb, só nesta página.

    python tests/harness/reforma-recomendacao.py [--fotos]

Confere:
  1. o painel no cancelamento de 2026: "1 dia" em vermelho, até 18/12/2026, a nota de que o prazo vai até 20/12 (um
     domingo) e o subtítulo do alto com o prazo do cancelamento;
  2. o bloco da recomendação: o título "O que fazer até sexta-feira, 18/12", um botão por ação com quantas e a confiança,
     na ordem do prazo, e a linha de quem saiu da carteira com a opção (o nome com HTML entra como texto);
  3. a coluna "Sistema recomenda": o chip de cada empresa com a confiança e o porquê no título, o traço de quem entrou
     depois da triagem; e, sem a triagem, a coluna e o bloco somem;
  4. clicar numa ação filtra a lista (aria-pressed), com a etapa em "Todos"; de novo, tira o filtro;
  5. a ficha: o bloco com a ação, a confiança, o motivo, o que fazer até 18/12, o porquê, o que falta, os três cenários
     (o real em destaque) e o prazo do alto "Cancelar a opção até 18/12/2026"; a ficha de "manter" e a de "conferir";
  6. "Cancelei a opção no portal": o caso fica por dentro e decidido, com o fundamento e a linha no histórico; a ficha
     passa a "nada a fazer"; e a contagem do bloco acompanha;
  7. a decisão "por dentro" na lista, com a opção registrada: "ainda não cancelei" mantém a opção registrada (segue
     "Cancelar"); "já cancelei" marca a opção cancelada;
  8. em massa: "Opção cancelada no portal" com dois selecionados;
  9. a janela fechada (21/12/2026): o prazo até a janela de março e o aviso de que a triagem foi do cancelamento de 2026;
 10. no celular (390 px): o bloco e a lista (que rola dentro dela) sem passar da tela; a lista sem os sinais e o score (fora desde 18/12/2026);
 11. a tela não dá erro de JavaScript;
 12. as vendas da ficha (o relatório de saídas do Domínio com o regime dos clientes, 17/12/2026, à tarde): a empresa com
     95% das vendas para empresas fora do Simples, acima do limite, fica em "Conferir" com a pergunta do preço, nunca
     "o regime dos clientes";
 13. a apresentação feita à mão: o link na ficha (aba nova; o título com HTML como texto; o link que não é do claude.ai
     nem do Drive fica de fora) e a etiqueta "apresentação à mão" na lista (a gerada pelo sistema, desde 18/12/2026, está
     em tests/harness/reforma-apresentacao.py);
 14. a coluna "Etapa": "Por fora registrada" (era "Opção registrada") e, depois de cancelar no portal, "Por fora cancelada".
Termina com código 1 se alguma checagem falhar.
"""
import sys, json, pathlib
sys.dont_write_bytecode = True
try: sys.stdout.reconfigure(encoding='utf-8')
except Exception: pass
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from conferir import montar_site, servir

FOTOS = '--fotos' in sys.argv
PASTA_FOTOS = pathlib.Path(__file__).resolve().parents[2] / '.harness' / 'fotos'

def uid(n): return '%08x-0000-4000-8000-%012x' % (0xabc00000 + n, n)
NOMES = {1: 'LOJA UM DE TESTE LTDA', 2: 'LOJA DOIS DE TESTE LTDA', 3: 'SERVIÇOS TRÊS DE TESTE LTDA', 4: 'INDÚSTRIA QUATRO DE TESTE LTDA',
         5: 'MERCADO CINCO DE TESTE LTDA', 6: 'NOVA SEIS DE TESTE LTDA', 7: 'PORTAL SETE DE TESTE LTDA',
         8: '<img src=x onerror="window.__xss=1"> SAIU OITO LTDA', 9: 'LOJA NOVE DE TESTE LTDA', 10: 'MATRIZES DEZ DE TESTE LTDA'}
CNAE = {1: '4712', 2: '4712', 3: '7020', 4: '2539', 5: '4711', 6: '4729', 7: '8219', 8: '4789', 9: '4712', 10: '2539'}
CLIENTES = [{'id': 'cl%d' % i, 'nome_principal': NOMES[i], 'nome_fantasia': None, 'documento': '2000000000%04d' % (400 + i),
             'cnae_principal': CNAE[i], 'cidade': 'Três Coroas', 'status': 'ativo'} for i in NOMES]
CARTEIRA = [{'cliente_id': 'cl8', 'saida': '2026-11-30'}]

def caso(i, status='opcao_registrada', decisao='por_fora'):
    return {'id': uid(i), 'cliente_id': 'cl%d' % i, 'campanha': 'opcao_2027', 'prazo_opcao': '2026-10-30', 'cnae_base': CNAE[i], 'segmento': 'comercio',
            'sinal_b2b': 1, 'sinal_entradas': 1, 'sinal_reducao': 0, 'sinal_aliquota': 1, 'triagem': 'simular', 'perfil_validado': True,
            'decisao': decisao, 'status': status, 'comunicado_em': None, 'fundamento': 'Fundamento antigo (teste).',
            'sim_custo_dentro': None, 'sim_custo_fora': None, 'sim_obs': None, 'obs': 'Teste da recomendação.'}

CASOS = [caso(1), caso(2), caso(3), caso(4), caso(5, 'decidido', 'por_dentro'), caso(6), caso(7, 'triado', 'pendente'), caso(8), caso(9), caso(10)]
# 10: a ficha tem o relatório de saídas do Domínio com o regime dos clientes conferido na Receita (95% para empresas fora
# do Simples, 99% do valor conferido), sem a simulação gravada
CASOS[-1]['sim_obs'] = json.dumps({'dominio': {'vendas': {'nPJ': 7, 'meses': [{'competencia': '2026-0%d' % m, 'total': 1000} for m in range(1, 9)]},
                                               'clientesRegime': {'regularPct': 90, 'pjRegularPct': 95, 'cobertura': 99}}})

TRIAGEM = {'v': 1, 'feito_em': '2026-12-17', 'notas': 'set a nov/2026', 'casos': {
    # 1: varejo, por fora custa R$ 8 mil a mais → cancelar, confiança alta
    uid(1): {'cn': '4712', 'cen': {'pior': [15000, 90, 15, 15], 'real': [8000, 85, 60, 20], 'melhor': [7000, 80, 70, 100]}, 'vmin': 7500, 'vmax': 9000, 'lim': 1500, 'rec6': 500000, 'forn': [50, 100000, 80, 20, 0]},
    # 2: empate (R$ 1,2 mil, abaixo do limiar) → cancelar, confiança baixa
    uid(2): {'cn': '4712', 'cen': {'pior': [5000, 90, 15, 15], 'real': [1200, 70, 60, 20], 'melhor': [900, 60, 70, 100]}, 'vmin': 800, 'vmax': 1600, 'lim': 1500, 'rec6': 300000, 'forn': [30, 60000, 70, 30, 0]},
    # 3: serviço, as NFS-e de venda dizem 100% pra empresas, acima do limite de 60% → conferir
    uid(3): {'cn': '7020', 'cen': {'pior': [6000, 70, None, 15], 'real': [5000, 60, None, 15], 'melhor': [5000, 60, None, 100]}, 'vmin': 4800, 'vmax': 5200, 'lim': 1000, 'rec6': 120000, 'forn': [5, 3000, 40, 60, 0], 'ven': [20000, 100, 0, 0, 90]},
    # 4: indústria, por fora mais barato em todos os cenários → manter por fora
    uid(4): {'cn': '2539', 'cen': {'pior': [-1000, None, 15, 15], 'real': [-9000, None, 90, 50], 'melhor': [-10000, None, 99, 100]}, 'vmin': -12000, 'vmax': -6000, 'lim': 1500, 'rec6': 900000, 'forn': [80, 400000, 95, 5, 0]},
    # 5: decidido por dentro, sem a opção → nada a fazer
    uid(5): {'cn': '4711', 'cen': {'pior': [9000, None, 10, 15], 'real': [4000, None, 50, 20], 'melhor': [3500, None, 60, 100]}, 'vmin': 3800, 'vmax': 4200, 'lim': 1500, 'rec6': 400000},
    # 7: sem simulação, conferido à mão: conferir no portal
    uid(7): {'cn': '8219', 'esp': {'acao': 'portal', 'lado': 'dentro', 'conf': 'media', 'motivo': 'Entrou na campanha sem simulação: confira no portal do Simples se há opção por fora registrada.'}},
    # 8: saiu da carteira com a opção → avisar o cliente
    uid(8): {'cn': '4789', 'cen': {'pior': [20000, 95, 10, 15], 'real': [12000, 90, 40, 20], 'melhor': [11000, 88, 50, 100]}, 'vmin': 11500, 'vmax': 12500, 'lim': 2000, 'rec6': 600000, 'esp': {'avisar': 'Saiu da carteira em 30/11/2026: avise o cliente.'}},
    # 9: como o 1 → cancelar, confiança alta (pra a marcação em massa)
    uid(9): {'cn': '4712', 'cen': {'pior': [15000, 90, 15, 15], 'real': [8000, 85, 60, 20], 'melhor': [7000, 80, 70, 100]}, 'vmin': 7500, 'vmax': 9000, 'lim': 1500, 'rec6': 500000},
    # 10: por fora R$ 30 mil mais caro, compensa acima de 60% das vendas; a ficha mostra 95% para empresas fora do Simples → conferir o preço
    uid(10): {'cn': '2539', 'cen': {'pior': [36000, 72, 15, 15], 'real': [30000, 60, 85, 21], 'melhor': [27000, 54, 99, 100]}, 'vmin': 28000, 'vmax': 32000, 'lim': 1500, 'rec6': 800000},
}}
# as apresentações pro cliente: a da Loja Um (o título com HTML, pra conferir que entra como texto) e um link que não vale
APRESENTACOES = {'v': 1, 'casos': {uid(1): [{'titulo': 'Reforma 2027 · <b>Loja Um</b>', 'url': 'https://claude.ai/artifact/teste123', 'em': '2026-12-17'},
                                              {'titulo': 'Link que não vale', 'url': 'javascript:window.__xss=2'}]}}

def semear(casos, triagem=True):
    prm = ([{'chave': 'triagem_cancelamento_2026', 'valor': TRIAGEM}] if triagem else []) + [{'chave': 'apresentacoes_reforma', 'valor': APRESENTACOES}]
    return """
(() => {
  const CLIENTES = %s, CASOS = %s, PRM = %s, CART = %s;
  let db;
  Object.defineProperty(window, '__mockDb', { configurable: true, get() { return db; }, set(v) {
    db = v; v.clientes.push(...CLIENTES); (v.rt_casos || (v.rt_casos = [])).push(...CASOS);
    (v.rt_parametros || (v.rt_parametros = [])).push(...PRM); (v.carteira_info || (v.carteira_info = [])).push(...CART);
  } });
})();
""" % tuple(json.dumps(x, ensure_ascii=False) for x in (CLIENTES, casos, prm, CARTEIRA))

falhas = 0
def ok(cond, msg):
    global falhas
    print(('  ✓ ' if cond else '  ✗ ') + msg)
    if not cond: falhas += 1

COR = "v => { const s = document.createElement('span'); s.style.color = 'var(' + v + ')'; document.body.appendChild(s); const c = getComputedStyle(s).color; s.remove(); return c; }"
def texto(p, sel): return ' '.join(p.inner_text(sel).split())
def nomes(p): return sorted(p.eval_on_selector_all('#rtLista tr td:nth-child(2) b', 'bs => bs.map(b => b.textContent.trim())'))
def botoes(p):
    return p.eval_on_selector_all('#rtRecAcoes [data-rec]', """bs => bs.map(b => ({ a: b.dataset.rec, n: b.querySelector('.n').textContent.trim(),
        r: b.querySelector('.r').textContent.trim(), c: b.querySelector('.c').textContent.trim(), p: b.getAttribute('aria-pressed') }))""")
def chip_da_lista(p, nome):
    return p.evaluate("""n => { const tr = [...document.querySelectorAll('#rtLista tr')].find(t => t.textContent.includes(n)); if (!tr) return null;
        const c = tr.querySelector('.col-rec'); return c ? { t: (c.querySelector('.tr-chip') || {}).textContent || c.textContent.trim(), conf: (c.querySelector('.tr-conf') || {}).textContent || '',
        titulo: (c.querySelector('.tr-chip') || {}).title || '' } : null; }""", nome)
def caso_no_banco(p, i):
    return p.evaluate("id => { const c = window.__mockDb.rt_casos.find(x => x.id === id); return c && { decisao: c.decisao, status: c.status, fundamento: c.fundamento, obs: c.obs }; }", uid(i))
def foto(p, nome):
    if not FOTOS: return
    PASTA_FOTOS.mkdir(parents=True, exist_ok=True)
    p.screenshot(path=str(PASTA_FOTOS / nome), full_page=False)

def main():
    from playwright.sync_api import sync_playwright
    montar_site()
    srv, porta = servir(); base = f'http://127.0.0.1:{porta}/'
    erros = []
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        def abrir(relogio='2026-12-17T10:00:00', casos=CASOS, triagem=True, viewport={'width': 1366, 'height': 900}):
            p = b.new_page(viewport=viewport)
            p.clock.set_fixed_time(relogio)
            p.on('pageerror', lambda e: erros.append(str(e)))
            p.add_init_script("(() => { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).startsWith('mr_tour_') ? 'ok' : g.call(this, k); }; })()")
            p.add_init_script(semear(casos, triagem))
            p.goto(base + 'fiscal-reforma.html'); p.wait_for_selector('#rtLista tr', timeout=8000); p.wait_for_timeout(600)
            return p
        cor = lambda p, v: p.evaluate('(' + COR + ')', v)

        p = abrir()
        foto(p, 'reforma-recomendacao-topo.png')

        # 1. o painel no cancelamento
        ok(texto(p, '#pnDias') == '1 dia', f'17/12: "1 dia" até o último dia útil ({texto(p, "#pnDias")})')
        ok(p.eval_on_selector('#pnDias', 'e => getComputedStyle(e).color') == cor(p, '--err'), 'em vermelho (var(--err)): o prazo está a 1 dia')
        ok(texto(p, '#pnPrazo') == 'até 18/12/2026 · cancelar a opção por fora', f'"até 18/12/2026 · cancelar a opção por fora" ({texto(p, "#pnPrazo")})')
        ok('20/12/2026, um domingo' in texto(p, '#pnNota') and not p.eval_on_selector('#pnNota', 'e => e.hidden'), f'a nota do fim legal: 20/12, um domingo ({texto(p, "#pnNota")})')
        sub = texto(p, '#rtSub')
        ok('sexta-feira, 18/12/2026' in sub and 'não tem volta' in sub and '30/10' not in sub, f'o subtítulo do alto diz o cancelamento, não a opção de 30/10 ({sub[:90]}…)')

        # 2. o bloco da recomendação
        ok(not p.eval_on_selector('#rtRec', 'e => e.hidden'), 'o bloco da recomendação aparece (há a triagem)')
        ok(texto(p, '#rtRecTit') == 'O que fazer até sexta-feira, 18/12', f'o título: "O que fazer até sexta-feira, 18/12" ({texto(p, "#rtRecTit")})')
        bs = botoes(p)
        por_a = {x['a']: x for x in bs}
        ok([x['a'] for x in bs] == ['cancelar', 'conferir', 'portal', 'manter', 'nada'], f'os botões na ordem do prazo, só os que têm empresa ({[x["a"] for x in bs]})')
        ok(por_a['cancelar']['n'] == '3' and por_a['cancelar']['r'] == 'Cancelar a opção por fora' and por_a['cancelar']['c'] == 'confiança 2 alta · 1 baixa',
           f'"Cancelar a opção por fora": 3, confiança 2 alta · 1 baixa ({por_a["cancelar"]})')
        ok(por_a['conferir']['n'] == '2' and por_a['manter']['n'] == '1' and por_a['nada']['n'] == '1' and por_a['portal']['n'] == '1', 'conferir 2, no portal 1, manter 1, nada 1')
        ok(all(x['p'] == 'false' for x in bs), 'nenhum filtro escolhido no começo (aria-pressed="false")')
        extra = texto(p, '#rtRecExtra')
        ok('SAIU OITO LTDA' in extra and 'avisar o cliente' in extra and '1 empresa entrou' in extra, f'a linha de baixo: quem saiu da carteira com a opção e quem entrou depois da triagem ({extra[:120]}…)')
        ok(p.evaluate('window.__xss') is None and p.query_selector('#rtRecExtra img') is None, 'o nome com HTML entra como texto (nada roda)')

        # 3. a coluna
        ok(not p.eval_on_selector('#thRec', 'e => e.hidden') and p.eval_on_selector('#thRec', 'e => e.textContent.trim()') == 'Sistema recomenda', 'a coluna "Sistema recomenda" aparece')
        c1 = chip_da_lista(p, 'LOJA UM DE TESTE')
        ok(c1 and c1['t'] == 'Cancelar' and c1['conf'] == 'confiança alta' and 'R$ 8 mil a mais' in c1['titulo'], f'Loja Um: "Cancelar", confiança alta, o porquê no título ({c1})')
        c4 = chip_da_lista(p, 'INDÚSTRIA QUATRO')
        ok(c4 and c4['t'] == 'Manter por fora' and c4['conf'] == 'confiança alta', f'Indústria Quatro: "Manter por fora" ({c4})')
        c3 = chip_da_lista(p, 'SERVIÇOS TRÊS')
        ok(c3 and c3['t'] == 'Conferir' and 'Sem a resposta até o prazo, cancelar.' in c3['titulo'], f'Serviços Três: "Conferir", e sem a resposta, cancelar ({c3 and c3["t"]})')
        c6 = chip_da_lista(p, 'NOVA SEIS')
        ok(c6 and c6['t'] == '—', f'Nova Seis, sem a triagem: o traço ({c6})')
        ok(p.evaluate("[...document.querySelectorAll('#rtLista tr')].every(tr => tr.children.length === document.querySelectorAll('.rg-tabela thead th:not([hidden])').length)"),
           'cada linha com o mesmo número de colunas do cabeçalho')
        sim6 = p.evaluate("[...document.querySelectorAll('#rtLista tr')].map(tr => (tr.querySelector('td.col-sit .rt-chip') || {}).textContent || '')")
        ok(all(s for s in sim6), 'a coluna da triagem e da simulação tem o chip em toda linha (os outros testes leem pela classe col-sit)')
        c10 = chip_da_lista(p, 'MATRIZES DEZ')
        ok(c10 and c10['t'] == 'Conferir' and 'pelo relatório de saídas do Domínio' in c10['titulo'] and 'cerca de R$ 47,5 mil de crédito a mais' in c10['titulo'],
           f'12. a ficha com 95% das vendas para empresas fora do Simples: "Conferir", com o crédito que os clientes ganhariam ({c10 and c10["t"]})')
        # 13 e 14 na lista: a etiqueta da apresentação e a etapa
        etiq = p.evaluate("[...document.querySelectorAll('#rtLista tr')].filter(tr => tr.querySelector('.rt-tem-apres')).map(tr => tr.querySelector('td:nth-child(2) b').textContent)")
        ok(etiq == [NOMES[1]], f'13. a etiqueta "apresentação" só na Loja Um ({etiq})')
        ok(p.eval_on_selector('.rg-tabela thead th:last-child', 'e => e.textContent.trim()') == 'Etapa', '14. a última coluna se chama "Etapa"')
        etapa = lambda nome: p.evaluate("n => { const tr = [...document.querySelectorAll('#rtLista tr')].find(t => t.textContent.includes(n)); return tr ? tr.lastElementChild.textContent.trim() : null; }", nome)
        ok(etapa('LOJA UM DE TESTE') == 'Por fora registrada' and etapa('MERCADO CINCO') == 'Decidido', f'14. a etapa na lista: "Por fora registrada" ({etapa("LOJA UM DE TESTE")}), "Decidido" ({etapa("MERCADO CINCO")})')
        ok(texto(p, '#rtFunil [data-f="opcao_registrada"] .fc-lbl') == 'Por fora registrada', '14. a etapa do funil também se chama "Por fora registrada"')

        # 4. o filtro
        p.click('#rtFunil [data-f="opcao_registrada"]'); p.wait_for_timeout(150)
        p.click('#rtRecAcoes [data-rec="cancelar"]'); p.wait_for_timeout(200)
        ok(nomes(p) == sorted([NOMES[1], NOMES[2], NOMES[9]]), f'"Cancelar" filtra: as 3 ({nomes(p)})')
        est = p.eval_on_selector_all('#rtFunil .fa-focus-card', 'bs => Object.fromEntries(bs.map(b => [b.dataset.f, b.getAttribute("aria-pressed")]))')
        ok(est['todos'] == 'true', 'a etapa volta pra "Todos" (o filtro da recomendação vale pra lista toda)')
        ok(p.get_attribute('#rtRecAcoes [data-rec="cancelar"]', 'aria-pressed') == 'true', 'o botão fica com aria-pressed="true"')
        ok(p.evaluate('document.activeElement && document.activeElement.dataset.rec') == 'cancelar', 'o foco fica no botão (a lista se redesenha sem tirar o foco)')
        foto(p, 'reforma-recomendacao-filtro.png')
        p.click('#rtRecAcoes [data-rec="cancelar"]'); p.wait_for_timeout(200)
        ok(len(nomes(p)) == 9 and p.get_attribute('#rtRecAcoes [data-rec="cancelar"]', 'aria-pressed') == 'false', f'clicar de novo tira o filtro: as 9 ({len(nomes(p))})')

        # 5. a ficha
        p.click('#rtLista tr:has-text("LOJA UM DE TESTE")'); p.wait_for_selector('#ovFicha.on', timeout=3000); p.wait_for_timeout(250)
        foto(p, 'reforma-recomendacao-ficha.png')
        ok(not p.eval_on_selector('#fiRec', 'e => e.hidden'), 'a ficha abre com o bloco da recomendação')
        ok(texto(p, '#fiRecChip') == 'Cancelar a opção por fora' and texto(p, '#fiRecConf') == 'confiança alta · a conta dá por dentro', f'a ação e a confiança ({texto(p, "#fiRecChip")} | {texto(p, "#fiRecConf")})')
        ok(texto(p, '#fiRecMotivo').startswith('Por fora a empresa pagaria R$ 8 mil a mais no semestre'), f'o motivo ({texto(p, "#fiRecMotivo")[:80]}…)')
        pad = texto(p, '#fiRecPadrao')
        ok('até 18/12/2026' in pad and 'não tem volta' in pad and 'março/2027' in pad, f'o que fazer: cancelar até 18/12/2026, sem volta, a opção de novo em março/2027 ({pad[:100]}…)')
        fat = p.eval_on_selector_all('#fiRecFatores li', 'ls => ls.map(l => l.textContent)')
        ok(any('80% do regime regular, 20% do Simples e 0% MEI' in f for f in fat) and any('três cenários' in f for f in fat), f'o porquê: os fornecedores por regime e os três cenários ({len(fat)} itens)')
        cen = p.eval_on_selector_all('#fiRecCen tbody tr', 'trs => trs.map(tr => [tr.className, ...[...tr.children].map(td => td.textContent.trim())])')
        ok(len(cen) == 3 and cen[1][0] == 'tot' and cen[0][1] == 'Todos os fornecedores no Simples por dentro' and cen[1][4] == 'R$ 8 mil a mais' and cen[2][5] == 'acima de 80% das vendas',
           f'os três cenários, o real em destaque ({cen})')
        ok(texto(p, '#fiPrazoRot') == 'Cancelar a opção até' and texto(p, '#fiPrazo') == '18/12/2026', f'o prazo do alto: "Cancelar a opção até: 18/12/2026" ({texto(p, "#fiPrazoRot")}: {texto(p, "#fiPrazo")})')
        ok(not p.eval_on_selector('#fiRecAcoes', 'e => e.hidden') and p.is_visible('#fiRecCancelada'), 'o botão "Cancelei a opção no portal" aparece')
        ap = p.evaluate("""() => { const el = document.getElementById('fiApres'); const as = [...el.querySelectorAll('a')];
            return { hidden: el.hidden, texto: el.textContent.replace(/\\s+/g, ' ').trim(), links: as.map(a => ({ t: a.textContent, href: a.getAttribute('href'), alvo: a.target, rel: a.rel })),
                     negrito: !!el.querySelector('a b') }; }""")
        ok(not ap['hidden'] and len(ap['links']) == 1 and ap['links'][0]['href'] == 'https://claude.ai/artifact/teste123' and ap['links'][0]['alvo'] == '_blank'
           and 'noopener' in ap['links'][0]['rel'], f'13. a ficha mostra o link da apresentação, numa aba nova; o link que não vale fica de fora ({ap["links"]})')
        ok(ap['links'][0]['t'] == 'Reforma 2027 · <b>Loja Um</b>' and not ap['negrito'] and p.evaluate('window.__xss') is None and '(17/12/2026)' in ap['texto'],
           f'13. o título com HTML entra como texto, com a data ({ap["texto"]})')
        ok(texto(p, '#fiStatus') == 'Etapa: Por fora registrada', f'14. a ficha diz "Etapa: Por fora registrada" ({texto(p, "#fiStatus")})')

        # 6. "Cancelei a opção no portal"
        p.once('dialog', lambda d: d.accept())
        p.click('#fiRecCancelada'); p.wait_for_timeout(400)
        bd = caso_no_banco(p, 1)
        ok(bd['decisao'] == 'por_dentro' and bd['status'] == 'decidido', f'o caso fica por dentro e decidido ({bd["decisao"]}, {bd["status"]})')
        ok(bd['fundamento'].startswith('A opção pelo regime regular do IBS e da CBS foi cancelada no Portal do Simples Nacional'), 'o fundamento diz que a opção foi cancelada')
        ok('Opção por fora cancelada no Portal do Simples Nacional (marcado em 17/12/2026' in bd['obs'] and 'Fundamento de antes: Fundamento antigo (teste).' in bd['obs'] and bd['obs'].startswith('Teste da recomendação.'),
           'o histórico ganha a linha, com a data e o fundamento de antes, sem perder o que tinha')
        ok(texto(p, '#fiRecChip') == 'Por dentro: nada a fazer' and 'Opção cancelada' in texto(p, '#fiRecMsg'), f'a ficha passa a "nada a fazer", com o recado ({texto(p, "#fiRecChip")} | {texto(p, "#fiRecMsg")})')
        ok(p.is_checked('input[name="cDec"][value="por_dentro"]'), 'o bloco C mostra a decisão por dentro')
        ok(texto(p, '#fiStatus') == 'Etapa: Por fora cancelada', f'14. cancelada no portal: "Etapa: Por fora cancelada" ({texto(p, "#fiStatus")})')
        p.click('#fiFechar'); p.wait_for_timeout(250)
        ok(etapa('LOJA UM DE TESTE') == 'Por fora cancelada', f'14. e na lista também ({etapa("LOJA UM DE TESTE")})')
        por_a = {x['a']: x for x in botoes(p)}
        ok(por_a['cancelar']['n'] == '2' and por_a['nada']['n'] == '2', f'o bloco acompanha: cancelar 2, nada a fazer 2 ({por_a["cancelar"]["n"]}, {por_a["nada"]["n"]})')

        # a ficha de "manter" e a de "conferir"
        p.click('#rtLista tr:has-text("INDÚSTRIA QUATRO")'); p.wait_for_selector('#ovFicha.on', timeout=3000); p.wait_for_timeout(200)
        ok(texto(p, '#fiRecChip') == 'Manter por fora' and p.eval_on_selector('#fiRecPadrao', 'e => e.hidden') and p.eval_on_selector('#fiRecAcoes', 'e => e.hidden'),
           'manter por fora: sem o que fazer até o prazo e sem o botão de cancelar')
        p.click('#fiFechar'); p.wait_for_timeout(150)
        p.click('#rtLista tr:has-text("SERVIÇOS TRÊS")'); p.wait_for_selector('#ovFicha.on', timeout=3000); p.wait_for_timeout(200)
        ok('Sem a resposta até 18/12/2026, cancelar' in texto(p, '#fiRecPadrao'), f'conferir: sem a resposta até 18/12, cancelar ({texto(p, "#fiRecPadrao")[:70]}…)')
        falta = p.eval_on_selector_all('#fiRecFalta li', 'ls => ls.map(l => l.textContent)')
        ok(any('regime dos maiores clientes' in f for f in falta) and not p.eval_on_selector('#fiRecFaltaBox', 'e => e.hidden'), f'o que falta: o regime dos maiores clientes ({falta})')
        ok(p.eval_on_selector('#fiRec', 'e => getComputedStyle(e).boxShadow').find('rgb') >= 0, 'o bloco tem o fio da cor da ação')
        ok(p.eval_on_selector('#fiApres', 'e => e.hidden'), '13. sem apresentação, a linha não aparece')
        p.click('#fiFechar'); p.wait_for_timeout(150)
        p.click('#rtLista tr:has-text("MATRIZES DEZ")'); p.wait_for_selector('#ovFicha.on', timeout=3000); p.wait_for_timeout(200)
        falta10 = p.eval_on_selector_all('#fiRecFalta li', 'ls => ls.map(l => l.textContent)')
        fat10 = p.eval_on_selector_all('#fiRecFatores li', 'ls => ls.map(l => l.textContent)')
        ok(len(falta10) == 1 and falta10[0].startswith('Se os principais clientes aceitam pagar mais') and not any('regime' in f for f in falta10),
           f'12. o que falta é só se o preço sobe, nunca "o regime dos clientes" ({falta10})')
        ok(any(f.startswith('Vendas pelo relatório de saídas do Domínio, na ficha (jan a ago/2026, 7 clientes empresa): 95% para empresas fora do Simples') for f in fat10),
           '12. o porquê mostra as vendas da ficha, com o período e quantos clientes')
        p.click('#fiFechar'); p.wait_for_timeout(150)
        p.click('#rtLista tr:has-text("NOVA SEIS")'); p.wait_for_selector('#ovFicha.on', timeout=3000); p.wait_for_timeout(200)
        ok(p.eval_on_selector('#fiRec', 'e => e.hidden'), 'sem a triagem do caso, a ficha não tem o bloco')
        p.click('#fiFechar'); p.wait_for_timeout(150)

        # 7. a decisão da lista com a opção registrada
        sel2 = f'#rtLista select.rt-dec-sel[data-id="{uid(2)}"]'
        p.once('dialog', lambda d: d.dismiss())
        p.select_option(sel2, 'por_dentro'); p.wait_for_timeout(400)
        bd = caso_no_banco(p, 2)
        ok(bd['decisao'] == 'por_dentro' and bd['status'] == 'opcao_registrada', f'"ainda não cancelei": a decisão fica por dentro e a opção segue registrada ({bd["decisao"]}, {bd["status"]})')
        c2 = chip_da_lista(p, 'LOJA DOIS')
        ok(c2 and c2['t'] == 'Cancelar', f'e a recomendação segue "Cancelar" ({c2 and c2["t"]})')

        # 8. em massa
        p.check(f'.rt-ck[data-id="{uid(2)}"]'); p.check(f'.rt-ck[data-id="{uid(9)}"]'); p.check(f'.rt-ck[data-id="{uid(5)}"]')
        p.once('dialog', lambda d: d.accept())
        p.click('#maCancelada'); p.wait_for_timeout(500)
        b2, b9, b5 = caso_no_banco(p, 2), caso_no_banco(p, 9), caso_no_banco(p, 5)
        ok(b2['status'] == 'decidido' and b9['status'] == 'decidido' and b9['decisao'] == 'por_dentro' and 'cancelada no Portal' in b9['obs'],
           'em massa: as duas com a opção ficam por dentro e decididas, com o histórico')
        ok(b5['status'] == 'decidido' and 'cancelada no Portal' not in (b5['obs'] or ''), 'a selecionada sem a opção fica de fora')
        por_a = {x['a']: x for x in botoes(p)}
        ok('cancelar' not in por_a and por_a['nada']['n'] == '4', f'nenhuma a cancelar, e 4 sem nada a fazer ({ {k: v["n"] for k, v in por_a.items()} })')
        p.close()

        # 3b. sem a triagem
        p = abrir(triagem=False)
        ok(p.eval_on_selector('#rtRec', 'e => e.hidden') and p.eval_on_selector('#thRec', 'e => e.hidden') and p.query_selector('#rtLista .col-rec') is None,
           'sem a triagem gravada, o bloco e a coluna não aparecem')
        ok(texto(p, '#pnPrazo') == 'até 18/12/2026 · cancelar a opção por fora', 'e o prazo do cancelamento segue no painel')
        p.close()

        # 9. a janela fechada
        p = abrir('2026-12-21T10:00:00')
        ok(texto(p, '#pnDias') == '70 dias' and texto(p, '#pnPrazo') == 'até 01/03/2027 · abre a janela de março', f'21/12: 70 dias até a janela de março ({texto(p, "#pnDias")} | {texto(p, "#pnPrazo")})')
        ok(p.eval_on_selector('#pnDias', 'e => getComputedStyle(e).color') == cor(p, '--text'), 'com a janela fechada, na cor do texto')
        ok(texto(p, '#rtRecTit') == 'A recomendação do sistema' and 'Foi feita para o cancelamento de 2026' in texto(p, '#rtRecSub'), 'o bloco avisa que a triagem foi do cancelamento de 2026')
        ok('01/03 a 31/03/2027' in texto(p, '#rtSub'), f'o subtítulo diz a próxima janela ({texto(p, "#rtSub")[:80]}…)')
        p.close()

        # 10. celular
        p = abrir(viewport={'width': 390, 'height': 844})
        foto(p, 'reforma-recomendacao-celular.png')
        cel = p.evaluate("""() => ({ passa: [...document.querySelectorAll('#rtRec, #rtRec *')].filter(e => e.getBoundingClientRect().right > 390.5).length,
            sinais: !document.querySelector('.col-sinais') && ![...document.querySelectorAll('.rg-tabela thead th')].some(th => /Sinais|Score/.test(th.textContent)),
            rec: getComputedStyle(document.querySelector('#rtLista .col-rec')).display !== 'none' })""")
        ok(cel['passa'] == 0, f'no celular, nada do bloco passa dos 390 px ({cel["passa"]})')
        rola = p.evaluate("() => document.documentElement.scrollWidth - document.documentElement.clientWidth")
        ok(rola == 0 and p.evaluate("() => { const t = document.querySelector('.rg-tabela'); return t.getBoundingClientRect().right <= 390.5; }"), f'e a lista rola dentro dela: a página não passa da largura ({rola})')
        ok(cel['sinais'] and cel['rec'], 'a lista não tem mais os sinais nem o score (18/12/2026), e a recomendação fica')
        p.close()

        ok(not erros, 'sem erro de JavaScript' + (f': {erros}' if erros else ''))
        b.close()
    srv.shutdown()
    print(f'\n{"Tudo certo." if not falhas else f"{falhas} checagem(ns) falharam."}')
    sys.exit(1 if falhas else 0)

if __name__ == '__main__':
    main()
