"""
A cobrança do IRPF pelo Conta Azul (irpf-declaracoes.html e a janela irpf-conta-azul-janela.js, 22/12/2026): o que o Conta
Azul diz de cada declaração, a tela que relê sozinha e a conferência das vendas que o nome não ligou. Sem login e sem banco
(o mock do conferir.py, com pessoas e empresas inventadas só neste teste; as duas funções do banco e a consulta da Receita
são de mentira); o relógio do navegador fica em 22/12/2026.

    python tests/harness/irpf-conta-azul.py            (--fotos grava as telas em .harness/fotos/)

Confere:
  1. a tela do sócio: a linha embaixo da cobrança (paga, a vencer, vencida, perdida, fora), o que falta receber, o cartão
     "Fora do Conta Azul", a faixa com quantas vendas faltam ligar e as opções a mais do filtro;
  2. a conferência: os três grupos, as que já vêm marcadas, ligar todas num clique (grava só quem paga) e o Desfazer;
  3. escolher: a busca, a soma contra a venda e a declaração que é de uma venda só;
  4. os sócios da empresa que pagou, do cadastro e da Receita, sem mexer no cartão em que a pessoa está;
  5. a venda de uma declaração: tirar a errada e escolher a certa;
  6. a releitura sozinha: o que mudou no banco aparece, a linha em que alguém escreve e a que não salvou ficam como estão;
  7. salvar manda só o campo mudado: a cobrança que o Conta Azul pôs com a tela aberta fica;
  8. a equipe: a linha é só texto, sem a faixa nem o cartão, e as vendas nem são lidas;
  8b. a comparação na hora: o sócio que abre a tela a pede uma vez, e o que mudou aparece; a equipe não a pede;
  9. a leitura que falha: a tela segue sem a faixa, e a janela diz e tenta de novo;
  10. o celular: sem rolagem de lado, e a janela cabe;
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
ID = lambda n: f'00000000-0000-4000-8000-{n:012d}'
P = {k: ID(900 + i) for i, k in enumerate(['ana', 'beto', 'clara', 'dora', 'nereu', 'padaria', 'oficina', 'hugo', 'mercado', 'loja'])}

def D(n, nome, valor=180, cobranca='lancado_ca', situacao='entregue', entrega='2026-05-10', obs=None, **ca):
    r = {'id': ID(n), 'ano': 2026, 'nome': nome, 'canal': 'whatsapp', 'situacao': situacao, 'cobranca': cobranca, 'valor': valor, 'data_contato': None,
         'data_entrega': entrega if situacao == 'entregue' else None, 'obs': obs, 'ca_pessoa_id': None, 'ca_pessoa_nome': None, 'ca_ligado_por': None, 'ca_situacao': None,
         'ca_total': None, 'ca_vencimento': None, 'ca_pago_em': None, 'ca_vendas': None, 'ca_cobranca': None, 'ca_mudou_em': None}
    r.update(ca); return r
LINHAS = [
    D(1, 'ANA DE TESTE', cobranca='pago', ca_pessoa_id=P['ana'], ca_pessoa_nome='ANA DE TESTE', ca_ligado_por='nome', ca_situacao='pago', ca_total=180, ca_pago_em='2026-05-12', ca_vendas='1901', ca_cobranca='pago'),
    D(2, 'BETO DE TESTE', ca_pessoa_id=P['beto'], ca_pessoa_nome='BETO DE TESTE', ca_ligado_por='nome', ca_situacao='aberto', ca_total=180, ca_vencimento='2027-01-10', ca_vendas='1902', ca_cobranca='lancado_ca'),
    D(3, 'CLARA DE TESTE', ca_pessoa_id=P['clara'], ca_pessoa_nome='CLARA DE TESTE', ca_ligado_por='nome', ca_situacao='aberto', ca_total=180, ca_vencimento='2026-06-10', ca_vendas='1903', ca_cobranca='lancado_ca'),
    D(4, 'DORA DE TESTE', ca_pessoa_id=P['dora'], ca_pessoa_nome='DORA DE TESTE', ca_ligado_por='nome', ca_situacao='perdida', ca_total=180, ca_vendas='1904'),
    D(5, 'EVA DE TESTE', cobranca='isento'),
    D(6, 'NEREU ALVES MARTINES', valor=170),
    D(7, 'LUIZA FARIAS', valor=150, cobranca='a_cobrar'),
    D(8, 'MARCO ANTONIO REAL', valor=200, cobranca='a_cobrar'),
    D(9, 'HUGO PEDRO CARDOSO', valor=160), D(10, 'HUGO ANTONIO CARDOSO', valor=160),
    D(11, 'IVO PRADO', valor=190, cobranca='pago'),
    D(12, 'JULIA PRADO', valor=None, cobranca='a_cobrar', situacao='a_contatar'),
    {**D(20, 'JULIA PRADO', cobranca='pago', entrega='2025-05-10', ca_pessoa_id=P['padaria'], ca_pessoa_nome='PADARIA PAO DE TESTE LTDA', ca_ligado_por='financeiro@macedoereis.com.br', ca_situacao='pago'), 'ano': 2025},
]
V = lambda quem, pessoa, total, aberto=0, venc=None, pago='2026-05-20', vendas='1900', perdida=False: {'pessoa_id': P[quem], 'pessoa': pessoa, 'total': total, 'aberto': aberto, 'perdida': perdida, 'parcelas': 1, 'vendas': vendas,
    'competencia': '2026-05-12', 'vencimento': venc, 'pago_em': pago if not aberto else None}
VENDAS = [
    V('ana', 'ANA DE TESTE', 180, vendas='1901', pago='2026-05-12'), V('beto', 'BETO DE TESTE', 180, 180, '2027-01-10', vendas='1902'), V('clara', 'CLARA DE TESTE', 180, 180, '2026-06-10', vendas='1903'),
    V('dora', 'DORA DE TESTE', 180, vendas='1904', perdida=True),
    V('nereu', 'NEREU MARTINEZ', 170, vendas='1905'), V('padaria', 'PADARIA PAO DE TESTE LTDA', 150, vendas='1906'), V('oficina', 'OFICINA <img src=x onerror="window.__furou=1"> LTDA', 200, 200, '2027-01-15', vendas='1907'),
    V('hugo', 'HUGO CARDOSO', 160, vendas='1908'), V('mercado', 'MERCADO SEM PISTA LTDA', 380, vendas='1909'),
]
CLIENTES = [
    {'id': ID(501), 'nome_principal': 'PADARIA PAO DE TESTE LTDA', 'nome_fantasia': None, 'documento': '11222333000181', 'tipo_pessoa': 'PJ', 'regime_tributario': 'Simples Nacional', 'natureza_juridica': '206-2 - Sociedade Empresária Limitada', 'status': 'ativo'},
    {'id': ID(502), 'nome_principal': 'OFICINA DO TESTE LTDA', 'nome_fantasia': None, 'documento': '11444777000161', 'tipo_pessoa': 'PJ', 'regime_tributario': 'Simples Nacional', 'natureza_juridica': '206-2 - Sociedade Empresária Limitada', 'status': 'ativo'},
]
SEMEAR = """
(() => {
  const T = %s;
  let db;
  Object.defineProperty(window, '__mockDb', { configurable: true, get() { return db; }, set(v) { db = v; Object.assign(v, JSON.parse(JSON.stringify(T))); } });
  window.__vendas = %s; window.__chamou = []; window.__gravou = [];
  window.__mockAntesDeMudar = (tabela, r, era, veio) => { if (tabela === 'irpf_declaracoes') window.__gravou.push({ nome: r.nome, veio: JSON.parse(JSON.stringify(veio)) }); };
  // as duas funções do banco, no que a tela precisa delas
  window.__mockRpc = async (nome, args) => {
    window.__chamou.push(nome);
    if (window.__rpcFora) return { data: null, error: { message: 'Failed to fetch' } };
    if (nome === 'irpf_vendas_ca') return { data: JSON.parse(JSON.stringify(args.p_ano === 2026 ? window.__vendas : [])), error: null };
    if (nome === 'irpf_seguir_conta_azul') {
      for (const r of db.irpf_declaracoes) {
        const v = window.__vendas.find(x => x.pessoa_id === r.ca_pessoa_id), s = !v ? null : v.perdida ? 'perdida' : v.aberto ? 'aberto' : 'pago';
        if (!v && !r.ca_situacao && !r.ca_cobranca) continue;
        const nova = s === 'pago' ? 'pago' : s === 'aberto' && r.cobranca === 'a_cobrar' ? 'lancado_ca' : !s && r.cobranca === r.ca_cobranca ? 'a_cobrar' : r.cobranca;
        Object.assign(r, { ca_cobranca: nova !== r.cobranca ? (nova === 'a_cobrar' ? null : nova) : r.cobranca === r.ca_cobranca ? r.ca_cobranca : null, cobranca: nova, ca_situacao: s,
          ca_total: v ? v.total : null, ca_vencimento: s === 'aberto' ? v.vencimento : null, ca_pago_em: s === 'pago' ? v.pago_em : null, ca_vendas: v ? v.vendas : null });
      }
      return { data: { ligadas: 0, mudaram: 1 }, error: null };
    }
    return { data: [], error: null };
  };
})();
""" % (json.dumps({'irpf_declaracoes': LINHAS, 'clientes': CLIENTES, 'carteira_info': [], 'ca_vendas_lancadas': [{'ca_cliente_id': P['oficina'], 'cliente_id': ID(502)}], 'socios': [{'id': 's1', 'cliente_id': ID(501), 'nome': 'LUIZA DE FARIAS MOTA'}]}, ensure_ascii=False), json.dumps(VENDAS, ensure_ascii=False))
TOUR = "(() => { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).startsWith('mr_tour_') ? 'ok' : g.call(this, k); }; })()"

falhas = 0
def ok(cond, msg):
    global falhas
    print(('  ✓ ' if cond else '  ✗ ') + msg)
    if not cond: falhas += 1

def main():
    from playwright.sync_api import sync_playwright
    montar_site()
    srv, porta = servir()
    base = f'http://127.0.0.1:{porta}/'
    erros, receita = [], []
    pasta = pathlib.Path('.harness/fotos')
    if FOTOS: pasta.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        def pagina(largura=1366, altura=900, quem=None, espera=None, segura=False, url='irpf-declaracoes.html?ano=2026', n=12, tema=None, antes=None):
            p = b.new_page(viewport={'width': largura, 'height': altura})
            p.on('pageerror', lambda e: erros.append(str(e)))
            p.clock.set_fixed_time('2026-12-22T13:00:00Z')
            p.add_init_script(TOUR); p.add_init_script(SEMEAR)
            if antes: p.add_init_script(antes)
            if quem: p.add_init_script(f"window.__mockEmail = '{quem}'")
            if espera: p.add_init_script(f'window.__irpfEsperaMs = {espera}')
            if tema: p.add_init_script(f"localStorage.setItem('mr_tema', '{tema}')")
            def cnpj(rota):
                receita.append(rota.request.url)
                if segura: p.wait_for_timeout(500)
                rota.fulfill(status=200, content_type='application/json', headers={'access-control-allow-origin': '*'}, body=json.dumps({'qsa': [{'nome_socio': 'MARCO ANTONIO REAL', 'qualificacao_socio': '49-Sócio-Administrador'}]}))
            p.route('https://brasilapi.com.br/**', cnpj)
            p.goto(base + url)
            p.wait_for_function(f"() => document.querySelectorAll('#tbody tr').length === {n} && document.documentElement.style.visibility === 'visible'", timeout=8000)
            return p
        def linha(p, nome): return p.evaluate("""n => { const tr = [...document.querySelectorAll('#tbody tr')].find(t => t.querySelector('.nome').value === n), c = tr.querySelector('.ir-ca');
            return { cob: tr.querySelector('[data-f="cobranca"]').value, ca: c ? c.textContent : '', tom: c ? c.className.replace('ir-ca ir-ca-', '') : '', tag: c ? c.tagName : '', dica: c ? c.title : '' }; }""", nome)
        def no_banco(p, nome): return p.evaluate("n => window.__mockDb.irpf_declaracoes.find(d => d.nome === n && d.ano === 2026)", nome)
        def foto(p, nome):
            if FOTOS: p.evaluate("() => document.querySelector('.as-raiz')?.style.setProperty('display', 'none')"); p.screenshot(path=str(pasta / f'irpf-ca-{nome}.png'))
        def cartoes(p): return p.evaluate("""() => [...document.querySelectorAll('#icaMeio .ica-grupo')].map(g => ({ grupo: g.querySelector('h4').textContent, vendas: [...g.querySelectorAll('[data-venda]')].map(v => ({
            quem: v.querySelector('.ica-quem b').textContent, marcadas: [...v.querySelectorAll('[data-linha]:checked')].map(i => i.parentElement.querySelector('b').textContent), opcoes: v.querySelectorAll('[data-linha]').length,
            soma: v.querySelector('.ica-soma').textContent, busca: !!v.querySelector('[data-procurar]') })) }))""")
        def cartao(p, quem): return p.locator('#icaMeio [data-venda]', has=p.locator('.ica-quem b', has_text=quem))
        def fecha(p): p.keyboard.press('Escape'); p.wait_for_selector('#icaOv', state='detached', timeout=3000)
        SOCIO = 'financeiro@macedoereis.com.br'

        print('1. A tela do sócio')
        p = pagina()
        p.wait_for_selector('#irCa:not([hidden])', timeout=5000)
        esperado = {'ANA DE TESTE': ('paga em 12/05', 'pago'), 'BETO DE TESTE': ('vence 10/01/2027', 'aberta'), 'CLARA DE TESTE': ('venceu 10/06', 'vencida'), 'DORA DE TESTE': ('perdida no Conta Azul', 'perdida'),
                    'EVA DE TESTE': ('', ''), 'LUIZA FARIAS': ('fora do Conta Azul', 'fora'), 'JULIA PRADO': ('em 2025: PADARIA PAO DE TESTE LTDA', 'antes')}
        for nome, (t, tom) in esperado.items():
            l = linha(p, nome); ok((l['ca'], l['tom']) == (t, tom), f'{nome}: {l["ca"] or "nada"!r}')
        l = linha(p, 'ANA DE TESTE'); ok(l['tag'] == 'BUTTON' and l['dica'].endswith('Ligada pelo nome.'), f'pro sócio, um botão, com a dica ({l["dica"][:60]}…)')
        ok(linha(p, 'JULIA PRADO')['tag'] == 'SPAN', 'a lembrança do ano passado é só texto')
        ok(p.locator('#cards .fa-focus-card').count() == 7 and p.inner_text('#cards [data-foco="fora_ca"] .fc-num') == '6', f'o sétimo cartão conta as fora do Conta Azul ({p.inner_text("#cards [data-foco=fora_ca] .fc-num")})')
        ok('R$ 1.030,00 a receber' in p.inner_text('#cards [data-foco="recebidos"] .fc-lbl').replace('\u00a0', ' '), f'o que falta receber ({p.inner_text("#cards [data-foco=recebidos] .fc-lbl")})')
        ok(p.is_visible('#irCaTexto'), 'o alto diz que a cobrança acompanha o Conta Azul')
        ok(p.inner_text('#irCaN') == '5 vendas de IRPF no Conta Azul ainda sem a declaração daqui. Já dá pra ligar 1 num clique.', f'a faixa ({p.inner_text("#irCaN")!r})')
        p.click('#cards [data-foco="fora_ca"]')
        ok(p.locator('#tbody tr').count() == 6 and 'foco=fora_ca' in p.evaluate('() => location.search'), 'o cartão filtra e fica no endereço')
        p.click('#cards [data-foco="fora_ca"]')
        ok(p.eval_on_selector_all('#fCob option', 'o => o.map(x => x.value)')[-2:] == ['ca_vencida', 'ca_perdida'], 'o filtro da cobrança ganha a vencida e a perdida')
        p.select_option('#fCob', 'ca_vencida'); ok(p.eval_on_selector_all('#tbody .nome', 'e => e.map(x => x.value)') == ['CLARA DE TESTE'], 'e acha a vencida')
        p.select_option('#fCob', '')
        larg = p.evaluate("() => [...document.querySelectorAll('.ir-ca')].every(e => e.getBoundingClientRect().width <= 139)")
        ok(larg, 'a linha não alarga a coluna')
        foto(p, 'tela')

        print('2. A conferência')
        p.click('#btnCa'); p.wait_for_selector('#icaMeio .ica-grupo', timeout=5000)
        ok(p.evaluate("() => document.activeElement.hasAttribute('data-janela-fechar')"), 'o foco entra na janela')
        p.wait_for_function("() => document.querySelectorAll('#icaMeio [data-linha]:checked').length === 3", timeout=5000)
        g = cartoes(p)
        ok([x['grupo'] for x in g] == ['Já dá pra ligar (1)', 'De quem é? (1)', 'Sem pista pelo nome (3)'], f'os três grupos ({[x["grupo"] for x in g]})')
        ok(g[0]['vendas'][0]['marcadas'] == ['NEREU ALVES MARTINES'] and g[0]['vendas'][0]['soma'] == 'É o valor da venda.', 'a do nome escrito de outro jeito já vem marcada, com a soma certa')
        ok(g[1]['vendas'][0]['quem'] == 'HUGO CARDOSO' and g[1]['vendas'][0]['marcadas'] == [] and g[1]['vendas'][0]['opcoes'] == 2, 'as duas possíveis aparecem sem marcar')
        porquem = {v['quem']: v for v in g[2]['vendas']}
        ok(porquem['PADARIA PAO DE TESTE LTDA']['marcadas'] == ['LUIZA FARIAS'], 'a empresa com o sócio no cadastro: a dele marcada')
        ok([v['marcadas'] for q, v in porquem.items() if q.startswith('OFICINA')] == [['MARCO ANTONIO REAL']] and len(receita) == 1, f'a sem sócio no cadastro: pela Receita, uma consulta ({len(receita)})')
        ok(porquem['MERCADO SEM PISTA LTDA']['busca'] and not porquem['MERCADO SEM PISTA LTDA']['opcoes'], 'a sem pista nenhuma já vem com a busca')
        ok(not p.evaluate('() => window.__furou') and p.locator('#icaMeio img').count() == 0, 'o HTML no nome de quem pagou sai como texto')
        ok(p.inner_text('#icaLigar') == 'Ligar as 3 marcadas', f'o botão conta ({p.inner_text("#icaLigar")!r})')
        foto(p, 'janela')
        p.evaluate('() => { window.__gravou = []; window.__chamou = []; }')
        p.click('#icaLigar'); p.wait_for_selector('#icaMsg [data-desfazer]', timeout=5000)
        gravou = p.evaluate('() => window.__gravou')
        ok(all(sorted(x['veio']) == ['ca_ligado_por', 'ca_pessoa_id', 'ca_pessoa_nome'] for x in gravou) and len(gravou) == 3 and gravou[0]['veio']['ca_ligado_por'] == SOCIO, 'grava só quem paga, com quem ligou')
        ok('irpf_seguir_conta_azul' in p.evaluate('() => window.__chamou'), 'e pede ao banco a cobrança na hora')
        ok(p.inner_text('#icaMsg').startswith('3 declarações ligadas: 2 pagas e 1 em aberto no Conta Azul.'), f'diz como ficou ({p.inner_text("#icaMsg")!r})')
        ok(p.evaluate("() => document.activeElement.id") == 'icaMsg', 'o foco vai pro recado (um Enter a mais não desfaz)')
        ok([x['grupo'] for x in cartoes(p)] == ['De quem é? (1)', 'Sem pista pelo nome (1)'], 'e a lista fica só com as que faltam')
        l = linha(p, 'NEREU ALVES MARTINES'); ok(l['cob'] == 'pago' and l['ca'] == 'paga em 20/05' and l['dica'].endswith('Ligada por Samuel.'), f'a tela atrás já mudou ({l["cob"]}, {l["ca"]!r})')
        ok(linha(p, 'MARCO ANTONIO REAL')['cob'] == 'lancado_ca' and linha(p, 'MARCO ANTONIO REAL')['ca'] == 'vence 15/01/2027', 'a em aberto vira “Lançado Conta Azul”, com o vencimento')
        ok('2 vendas' in p.inner_text('#irCaN'), 'a faixa acompanha')
        p.click('[data-desfazer]'); p.wait_for_function("() => /Desfeito/.test(document.getElementById('icaMsg').textContent)", timeout=5000)
        d = no_banco(p, 'NEREU ALVES MARTINES'), no_banco(p, 'MARCO ANTONIO REAL')
        ok(d[0]['cobranca'] == 'lancado_ca' and d[1]['cobranca'] == 'a_cobrar' and all(x[k] is None for x in d for k in ('ca_pessoa_id', 'ca_pessoa_nome', 'ca_ligado_por', 'ca_situacao', 'ca_total', 'ca_pago_em', 'ca_vendas', 'ca_cobranca')), 'o Desfazer volta tudo como estava')
        ok(p.inner_text('#icaMsg') == 'Desfeito: as 3 voltaram como estavam.', f'e diz ({p.inner_text("#icaMsg")!r})')

        print('3. Escolher')
        c = cartao(p, 'MERCADO SEM PISTA')
        c.locator('[data-procurar]').fill('prad')
        ok(c.locator('[data-achadas] b').all_inner_texts() == ['IVO PRADO', 'JULIA PRADO'], 'a busca acha pelo começo do nome')
        c.locator('[data-procurar]').fill('zzz'); ok('Nenhuma declaração sem venda' in c.inner_text(), 'sem achar, diz')
        c.locator('[data-procurar]').fill('ivo'); c.locator('[data-achadas] [data-linha]').click()
        ok(c.locator('.ica-soma').inner_text() == 'R$ 190,00 dos R$ 380,00 da venda: tem mais alguém nela?', f'a soma diz o que falta ({c.locator(".ica-soma").inner_text()!r})')
        ok(c.locator('[data-procurar]').input_value() == '' and c.locator('[data-linha]:checked').count() == 1, 'a escolhida entra nas opções, marcada, e a busca limpa')
        c.locator('[data-procurar]').fill('julia'); c.locator('[data-achadas] [data-linha]').click()
        ok(c.locator('.ica-soma').inner_text() == 'A de JULIA PRADO está sem o honorário aqui.', 'a sem honorário é avisada')
        # a mesma declaração em outra venda: sai da primeira
        h = cartao(p, 'HUGO CARDOSO'); h.locator('[data-abrir-busca]').click()
        ok(p.evaluate("() => 'procurar' in document.activeElement.dataset"), 'o "Procurar outra declaração" abre a busca com o cursor nela')
        h.locator('[data-procurar]').fill('ivo'); h.locator('[data-achadas] [data-linha]').click()
        ok(h.locator('[data-linha]:checked').count() == 1 and c.locator('[data-linha]:checked').count() == 1, 'marcada noutra venda, sai da primeira: a declaração é de uma só')
        fecha(p); ok(p.evaluate('() => document.activeElement.id') == 'btnCa', 'fechada pelo Esc, o foco volta pro botão')
        p.close()

        print('4. Os sócios chegam sem mexer em quem está escolhendo')
        receita.clear(); p = pagina(segura=True); p.wait_for_selector('#irCa:not([hidden])'); p.click('#btnCa')
        p.wait_for_selector('#icaMeio .ica-grupo', timeout=5000)
        o = cartao(p, 'OFICINA'); o.locator('[data-procurar]').fill('ev')
        p.wait_for_timeout(1200)
        ok(o.locator('[data-procurar]').input_value() == 'ev' and o.locator('[data-linha]:checked').count() == 0, 'o cartão em que a pessoa está escrevendo não muda')
        p.close()

        print('5. A venda de uma declaração')
        p = pagina(); p.wait_for_selector('#irCa:not([hidden])')
        abre = lambda nome: p.evaluate("n => [...document.querySelectorAll('#tbody tr')].find(t => t.querySelector('.nome').value === n).querySelector('[data-ca]').click()", nome)
        abre('ANA DE TESTE'); p.wait_for_selector('#icaMeio .ica-venda', timeout=5000)
        ok(p.inner_text('#icaTitulo') == 'ANA DE TESTE' and 'paga em 12/05/2026 · venda 1901' in p.inner_text('#icaMeio') and 'Ligada pelo nome.' in p.inner_text('#icaMeio'), 'a ligada mostra a venda e como foi ligada')
        foto(p, 'uma')
        p.click('#icaLigar'); p.wait_for_selector('[data-procurar-venda]', timeout=5000)
        a = no_banco(p, 'ANA DE TESTE')
        ok(a['ca_pessoa_id'] is None and a['ca_ligado_por'] == SOCIO and a['cobranca'] == 'a_cobrar', f'tirada, a cobrança que o Conta Azul tinha posto volta pra a cobrar, e o banco não liga de novo pelo nome ({a["cobranca"]})')
        ok(p.evaluate("() => 'procurarVenda' in document.activeElement.dataset"), 'e já dá pra procurar a certa')
        p.fill('[data-procurar-venda]', 'merc'); p.check('[data-achadas] [data-pessoa]')
        ok(p.is_enabled('#icaLigar') and p.inner_text('#icaLigar') == 'Ligar a esta venda', 'escolhida, o botão liga')
        p.click('#icaLigar'); p.wait_for_selector('#icaMsg [data-desfazer]', timeout=5000)
        ok(no_banco(p, 'ANA DE TESTE')['ca_pessoa_nome'] == 'MERCADO SEM PISTA LTDA' and 'Não é a venda dela' == p.inner_text('#icaLigar'), 'ligada à outra venda')
        fecha(p)
        ok(p.evaluate("() => document.activeElement.closest('tr')?.querySelector('.nome').value") == 'ANA DE TESTE', 'o foco volta pra linha dela')
        abre('HUGO PEDRO CARDOSO'); p.wait_for_selector('#icaMeio [data-pessoa]', timeout=5000)
        ok(p.locator('#icaMeio [data-pessoa]').count() == 1 and 'Pode ser uma destas' in p.inner_text('#icaMeio') and p.is_disabled('#icaLigar'), 'a fora do Conta Azul mostra as vendas parecidas, sem escolher por ninguém')
        fecha(p); p.close()

        print('6. A tela relê sozinha')
        p = pagina(espera=400); p.wait_for_selector('#irCa:not([hidden])')
        p.evaluate("() => window.addEventListener('mr:comemorar', e => { window.__festa = e.detail.texto; })")
        muda = lambda nome, mais: p.evaluate("([n, m]) => Object.assign(window.__mockDb.irpf_declaracoes.find(d => d.nome === n && d.ano === 2026), m)", [nome, mais])
        muda('BETO DE TESTE', {'cobranca': 'pago', 'ca_cobranca': 'pago', 'ca_situacao': 'pago', 'ca_pago_em': '2026-12-22', 'ca_vencimento': None})
        p.wait_for_function("() => [...document.querySelectorAll('.ir-ca')].some(e => e.textContent === 'paga em 22/12')", timeout=5000)
        ok(linha(p, 'BETO DE TESTE')['cob'] == 'pago', 'a paga no Conta Azul vira “Pago” sem recarregar')
        ok(p.inner_text('#msg') == 'BETO DE TESTE: paga no Conta Azul.' and p.evaluate('() => window.__festa') == 'BETO DE TESTE: paga no Conta Azul.', 'com o recado e a comemoração')
        # quem está escrevendo não perde a linha
        p.evaluate("() => { const tr = [...document.querySelectorAll('#tbody tr')].find(t => t.querySelector('.nome').value === 'CLARA DE TESTE'); tr.querySelector('[data-f=obs]').focus(); window.__campo = document.activeElement; }")
        muda('CLARA DE TESTE', {'cobranca': 'pago', 'ca_cobranca': 'pago', 'ca_situacao': 'pago', 'ca_pago_em': '2026-12-21', 'ca_vencimento': None}); muda('LUIZA FARIAS', {'obs': 'de outra pessoa'})
        p.wait_for_function("() => [...document.querySelectorAll('[data-f=obs]')].some(e => e.value === 'de outra pessoa')", timeout=5000)
        ok(p.evaluate('() => window.__campo.isConnected && document.activeElement === window.__campo') and linha(p, 'CLARA DE TESTE')['cob'] == 'lancado_ca', 'a linha em que alguém está fica como está, e as outras mudam')
        p.keyboard.type('ligou dia 20'); p.wait_for_timeout(1300)
        c3 = no_banco(p, 'CLARA DE TESTE')
        ok(c3['obs'] == 'ligou dia 20' and c3['cobranca'] == 'pago', f'7. salvar manda só o campo mudado: o “Pago” do Conta Azul fica ({c3["cobranca"]})')
        ok(p.evaluate("() => Object.keys(window.__gravou.filter(g => g.nome === 'CLARA DE TESTE').at(-1).veio)") == ['obs'], 'e só ele')
        p.evaluate('() => document.activeElement.blur()')
        p.wait_for_function("() => { const tr = [...document.querySelectorAll('#tbody tr')].find(t => t.querySelector('.nome').value === 'CLARA DE TESTE'); return tr.querySelector('[data-f=cobranca]').value === 'pago'; }", timeout=5000)
        ok(True, 'fora da linha, ela acompanha')
        p.evaluate("() => { window.__mockDb.irpf_declaracoes.push({ ...window.__mockDb.irpf_declaracoes[4], id: 'nova', nome: 'ZILDA QUE ENTROU' }); }")
        p.wait_for_function("() => document.querySelectorAll('#tbody tr').length === 13", timeout=5000)
        ok(True, 'a que outra pessoa incluiu entra')
        p.focus('#cards [data-foco="entregues"]'); muda('LUIZA FARIAS', {'obs': 'mudou de novo'})
        p.wait_for_function("() => [...document.querySelectorAll('[data-f=obs]')].some(e => e.value === 'mudou de novo')", timeout=5000)
        ok(p.evaluate('() => document.activeElement.dataset.foco') == 'entregues', 'o foco no cartão do alto não se perde')
        p.close()

        print('8. A equipe')
        p = pagina(quem='fiscal@macedoereis.com.br'); p.wait_for_timeout(400)
        l = linha(p, 'ANA DE TESTE')
        ok(l['ca'] == 'paga em 12/05' and l['tag'] == 'SPAN', 'vê se foi paga e o dia, sem botão')
        ok(p.is_hidden('#irCa') and p.locator('#cards .fa-focus-card').count() == 6 and 'irpf_vendas_ca' not in p.evaluate('() => window.__chamou'), 'sem a faixa e sem o cartão, e as vendas nem são pedidas')
        p.close()
        p = pagina(quem='fiscal@macedoereis.com.br', url='irpf-declaracoes.html?ano=2026&foco=fora_ca')
        ok('foco' not in p.evaluate('() => location.search'), 'o link do cartão que ela não tem abre a lista toda')
        p.close()

        print('8b. A comparação na hora em que o sócio abre a tela')
        PAGOU = "Object.assign(window.__vendas.find(v => v.pessoa === 'BETO DE TESTE'), { aberto: 0, vencimento: null, pago_em: '2026-12-21' })"
        pedidas = lambda p: p.evaluate("() => window.__chamou.filter(n => n === 'irpf_seguir_conta_azul').length")
        voltar = lambda p: (p.evaluate("() => document.dispatchEvent(new Event('visibilitychange'))"), p.wait_for_timeout(400))
        p = pagina(antes=PAGOU)
        p.wait_for_function("() => document.querySelector('#msg').textContent.includes('BETO DE TESTE: paga no Conta Azul.')", timeout=5000)
        l = linha(p, 'BETO DE TESTE')
        ok(l['cob'] == 'pago' and l['ca'] == 'paga em 21/12' and pedidas(p) == 1, f'o que ele acabou de lançar aparece ao abrir, sem esperar a hora cheia ({l}, {pedidas(p)})')
        voltar(p)
        ok(pedidas(p) == 1, 'voltar pra aba logo depois não pede de novo')
        p.clock.set_fixed_time('2026-12-22T13:11:00Z'); voltar(p)
        ok(pedidas(p) == 2, 'depois de 10 minutos, pede')
        p.close()
        p = pagina(quem='fiscal@macedoereis.com.br', antes=PAGOU); p.wait_for_timeout(600)
        ok(pedidas(p) == 0 and linha(p, 'BETO DE TESTE')['cob'] == 'lancado_ca', 'a equipe não pede: pra ela, vale a conferência de hora em hora')
        p.close()

        print('9. A leitura que falha')
        p = pagina(); p.wait_for_selector('#irCa:not([hidden])')
        p.evaluate('() => { window.__rpcFora = true; }'); p.click('#btnCa'); p.wait_for_selector('#icaMeio .leitura-falha', timeout=5000)
        ok('Não consegui ler as vendas do Conta Azul agora.' in p.inner_text('#icaMeio') and p.is_hidden('#icaPe'), 'a janela diz, sem o botão de ligar')
        p.evaluate('() => { window.__rpcFora = false; }'); p.click('#icaMeio [data-tentar-leitura]'); p.wait_for_selector('#icaMeio .ica-grupo', timeout=5000)
        ok(True, 'e o "Tentar de novo" lê')
        p.evaluate("() => { window.__mockErroTabela = { irpf_declaracoes: 'Failed to fetch' }; }"); p.click('#icaLigar')
        p.wait_for_function("() => /Não consegui ligar/.test(document.getElementById('icaMsg').textContent)", timeout=5000)
        ok('a internet ou o sistema não respondeu' in p.inner_text('#icaMsg') and p.locator('[data-desfazer]').count() == 0, f'a gravação que falha também ({p.inner_text("#icaMsg")!r})')
        p.close()

        print('10. O celular')
        for largura in (390, 360):
            p = pagina(largura, 740); p.wait_for_selector('#irCa:not([hidden])')
            ok(p.evaluate('() => document.documentElement.scrollWidth <= innerWidth'), f'{largura} px: a tela não rola de lado')
            p.click('#btnCa'); p.wait_for_selector('#icaMeio .ica-grupo', timeout=5000); p.wait_for_timeout(300)
            m = p.evaluate("""() => { const b = document.querySelector('.ica-box').getBoundingClientRect(), t = document.querySelector('.ica-topo').getBoundingClientRect(), pe = document.getElementById('icaPe').getBoundingClientRect(), meio = document.getElementById('icaMeio');
                return { cabe: b.top >= 0 && b.bottom <= innerHeight + 1 && b.left >= 0 && b.right <= innerWidth + 1, topo: t.top >= 0, pe: pe.bottom <= innerHeight + 1, lado: meio.scrollWidth <= meio.clientWidth + 1, rola: meio.scrollHeight > meio.clientHeight }; }""")
            ok(all(m.values()), f'{largura} px: a janela cabe, o meio rola e o título e o botão ficam à vista ({m})')
            foto(p, f'celular-{largura}'); p.close()
        if FOTOS:
            p = pagina(tema='claro'); p.wait_for_selector('#irCa:not([hidden])'); foto(p, 'tela-claro'); p.click('#btnCa'); p.wait_for_selector('#icaMeio .ica-grupo'); p.wait_for_timeout(500); foto(p, 'janela-claro'); p.close()

        ok(not erros, f'nenhum erro de JavaScript ({erros[:3]})')
        b.close()
    srv.shutdown()
    print('\n' + (f'{falhas} falha(s).' if falhas else 'Tudo certo.'))
    return 1 if falhas else 0

if __name__ == '__main__':
    sys.exit(main())
