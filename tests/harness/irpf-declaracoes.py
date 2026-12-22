"""
As Declarações do IRPF (irpf-declaracoes.html, 22/12/2026): os números do alto filtram a lista, o ano e o filtro ficam no
endereço, e quem ainda não entregou mostra o que ficou do ano passado (a situação que não terminou em entrega e a
observação). Sem login e sem banco (o mock do conferir.py, com pessoas inventadas só neste teste); o relógio do navegador
fica em 04/03/2026.

    python tests/harness/irpf-declaracoes.py

Confere:
  1. os cartões: o "Entregues a cobrar" mostra só as entregues com a cobrança em aberto, com o aria-pressed e o foco nele, e
     o endereço acompanha; o segundo clique volta pra todos; "Pendentes", "Entregues" e "Pago / lançado"; os Honorários
     previstos são só o número; o filtro soma com a busca e com os seletores; mudar a linha não a tira da tela na hora;
  2. o endereço: ?ano=2025&foco=a_cobrar abre já no ano e no filtro; o foco que não existe e o ano sem sentido são ignorados;
  3. a lista vazia de cada cartão diz o que ele quer dizer, com o "Ver todos os clientes";
  4. o ano passado: na pendente, a situação e a observação de antes, como texto (o HTML escapado); na entregue, não; o
     "Gerar ano" traz a observação de antes à vista;
  5. o adicionar com um filtro ligado: a pessoa nova aparece;
  6. o celular (390 e 360 px): sem rolagem de lado;
e nenhum erro de JavaScript. Termina com código 1 se alguma checagem falhar.
Pré-requisito: pip install playwright e python -m playwright install chromium
"""
import sys, json, pathlib
sys.dont_write_bytecode = True
try: sys.stdout.reconfigure(encoding='utf-8')
except Exception: pass
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from conferir import montar_site, servir

n = [0]
def D(ano, nome, situacao, cobranca, valor=None, obs=None):
    n[0] += 1
    return {'id': f'd{n[0]:03d}', 'ano': ano, 'nome': nome, 'canal': 'whatsapp', 'situacao': situacao, 'cobranca': cobranca, 'valor': valor,
            'data_contato': None, 'data_entrega': None, 'obs': obs}
IRPF = [
    D(2026, 'ANA DE TESTE', 'entregue', 'a_cobrar', 150), D(2026, 'BETO DE TESTE', 'entregue', 'pago', 200),
    D(2026, 'CLARA DE TESTE', 'entregue', 'lancado_ca', 180), D(2026, 'DORA DE TESTE', 'em_andamento', 'a_cobrar', 120),
    D(2026, 'EVA DE TESTE', 'a_contatar', 'a_cobrar'), D(2026, 'FELIPE DE TESTE', 'entregue', 'a_cobrar', 100), D(2026, 'GILDA DE TESTE', 'nao_declara', 'nao_cobrar'),
    D(2025, 'ANA DE TESTE', 'nao_declara', 'nao_cobrar', None, 'nota da entregue'), D(2025, 'DORA DE TESTE', 'entregue', 'pago', 110, 'pede o recibo por e-mail'),
    D(2025, 'EVA DE TESTE', 'ja_fez', 'nao_cobrar', None, 'NÃO FAZER <img src=x onerror="window.__furou=1">'), D(2025, 'HUGO DE TESTE', 'entregue', 'pago', 90),
]
SEMEAR = """
(() => {
  const D = %s;
  let db;
  Object.defineProperty(window, '__mockDb', { configurable: true, get() { return db; }, set(v) { db = v; v.irpf_declaracoes = JSON.parse(JSON.stringify(D)); } });
})();
""" % json.dumps(IRPF, ensure_ascii=False)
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
    erros = []
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        def pagina(largura=1366, altura=900):
            p = b.new_page(viewport={'width': largura, 'height': altura})
            p.on('pageerror', lambda e: erros.append(str(e)))
            p.clock.set_fixed_time('2026-03-04T15:00:00Z')
            p.add_init_script(TOUR); p.add_init_script(SEMEAR)
            return p
        def nomes(p): return [x.split(' ')[0] for x in p.eval_on_selector_all('#tbody .nome', 'els => els.map(e => e.value)')]
        def apertados(p): return p.eval_on_selector_all('#cards [aria-pressed="true"]', 'els => els.map(e => e.dataset.foco)')
        def cartao(p, f): p.click(f'#cards [data-foco="{f}"]')
        def endereco(p): return p.evaluate('() => location.search')

        print('1. Os cartões filtram')
        p = pagina(); p.goto(base + 'irpf-declaracoes.html')
        p.wait_for_function("() => document.querySelectorAll('#tbody tr').length === 7", timeout=5000)
        ok(apertados(p) == [''], f'começa em todos ({apertados(p)})')
        ok(p.locator('#cards button').count() == 5 and p.locator('#cards .fa-focus-card').count() == 6, 'cinco cartões filtram; os Honorários previstos são só o número')
        cartao(p, 'a_cobrar')
        ok(nomes(p) == ['ANA', 'FELIPE'], f'"Entregues a cobrar": só as duas ({nomes(p)})')
        ok(apertados(p) == ['a_cobrar'] and p.evaluate('() => document.activeElement.dataset.foco') == 'a_cobrar', 'apertado, com o foco nele')
        ok('foco=a_cobrar' in endereco(p) and 'ano=2026' in endereco(p), f'o endereço acompanha ({endereco(p)})')
        # mudar a cobrança: o número desce na hora, a linha fica até o filtro ser refeito
        p.select_option('#tbody tr:nth-child(1) [data-f="cobranca"]', 'pago')
        ok(nomes(p) == ['ANA', 'FELIPE'] and p.inner_text('#cards [data-foco="a_cobrar"] .fc-num') == '1', 'marcada como paga, a linha segue na tela e o número desce')
        p.wait_for_function("() => window.__mockDb.irpf_declaracoes.find(d => d.nome === 'ANA DE TESTE' && d.ano === 2026).cobranca === 'pago'", timeout=3000)
        cartao(p, 'a_cobrar')
        ok(len(nomes(p)) == 7 and apertados(p) == [''] and 'foco' not in endereco(p), 'o segundo clique volta pra todos')
        ok(p.evaluate('() => document.activeElement.dataset.foco') == 'a_cobrar', 'com o foco no cartão clicado')
        cartao(p, 'pendentes'); ok(nomes(p) == ['DORA', 'EVA'], f'"Pendentes de entrega" ({nomes(p)})')
        cartao(p, 'entregues'); ok(nomes(p) == ['ANA', 'BETO', 'CLARA', 'FELIPE'], f'"Entregues" ({nomes(p)})')
        cartao(p, 'recebidos'); ok(nomes(p) == ['ANA', 'BETO', 'CLARA'], f'"Pago / lançado", já com a que virou paga ({nomes(p)})')
        p.fill('#busca', 'beto'); ok(nomes(p) == ['BETO'], 'soma com a busca')
        p.fill('#busca', ''); p.select_option('#fCob', 'lancado_ca'); ok(nomes(p) == ['CLARA'], 'e com os seletores')
        p.fill('#busca', 'ninguem'); ok(p.text_content('#empty .vazio-t') == 'Ninguém com essa busca ou esses filtros', 'sem ninguém com tudo junto, a frase de sempre')
        p.click('#empty [data-vazio="limpar"]')
        ok(len(nomes(p)) == 7 and apertados(p) == [''] and 'foco' not in endereco(p), 'o limpar tira também o cartão')
        p.close()

        print('2. O endereço')
        p = pagina(); p.goto(base + 'irpf-declaracoes.html?ano=2025&foco=recebidos')
        p.wait_for_function("() => document.querySelectorAll('#tbody tr').length > 0", timeout=5000)
        ok(p.input_value('#ano') == '2025' and nomes(p) == ['DORA', 'HUGO'] and apertados(p) == ['recebidos'], f'abre no ano e no filtro do link ({nomes(p)})')
        p.close()
        p = pagina(); p.goto(base + 'irpf-declaracoes.html?ano=abc&foco=constructor')
        p.wait_for_function("() => document.querySelectorAll('#tbody tr').length === 7", timeout=5000)
        ok(p.input_value('#ano') == '2026' and apertados(p) == [''], 'o ano sem sentido e o foco que não existe são ignorados')
        p.close()

        print('3. A lista vazia de cada cartão')
        p = pagina(); p.goto(base + 'irpf-declaracoes.html?ano=2027')
        p.wait_for_selector('#empty .vazio-caixa', timeout=5000)
        p.click('#empty [data-vazio="trazer"]')
        p.wait_for_function("() => document.querySelectorAll('#tbody tr').length === 7", timeout=5000)
        cartao(p, 'a_cobrar')
        ok(p.text_content('#empty .vazio-t') == 'Nada entregue a cobrar em 2027' and p.locator('#tbody tr').count() == 0, f'sem entregue a cobrar, diz ({p.text_content("#empty .vazio-t")!r})')
        cartao(p, 'entregues'); ok(p.text_content('#empty .vazio-t') == 'Nenhuma entregue em 2027', 'sem entregue, diz')
        cartao(p, 'recebidos'); ok(p.text_content('#empty .vazio-t') == 'Nada pago nem lançado em 2027', 'sem pago, diz')
        p.click('#empty [data-vazio="limpar"]'); ok(len(nomes(p)) == 7, 'o "Ver todos os clientes" volta')
        ok(p.evaluate("() => [...document.querySelectorAll('.ir-obs-ant')].length") == 0, 'e a campanha que nasce de um ano sem observação não mostra nada a mais')
        p.close()

        print('4. O que ficou do ano passado')
        p = pagina(); p.goto(base + 'irpf-declaracoes.html')
        p.wait_for_function("() => document.querySelectorAll('#tbody tr').length === 7", timeout=5000)
        linha = lambda nome: p.evaluate("""n => { const tr = [...document.querySelectorAll('#tbody tr')].find(t => t.querySelector('.nome').value.startsWith(n));
            return { sit: tr.querySelector('.ir-sit-ant')?.textContent || '', obs: tr.querySelector('.ir-obs-ant')?.textContent || '', dica: tr.querySelector('.ir-obs-ant')?.title || '', img: tr.querySelectorAll('img').length }; }""", nome)
        e = linha('EVA')
        ok(e['sit'] == 'já fez por fora' and e['obs'].startswith('em 2025: NÃO FAZER <img') and e['dica'].startswith('NÃO FAZER'), f'na pendente, a situação e a observação de antes ({e["sit"]!r}, {e["obs"][:30]!r})')
        ok(e['img'] == 0 and not p.evaluate('() => window.__furou'), 'o HTML da observação sai como texto')
        d = linha('DORA'); ok(d['sit'] == '' and d['obs'] == 'em 2025: pede o recibo por e-mail', f'a entregue do ano passado, só a observação ({d["obs"]!r})')
        larg = p.evaluate("() => { const c = document.querySelector('.ir-obs-ant').closest('td'), i = c.querySelector('input'), o = c.querySelector('.ir-obs-ant'); return [Math.round(o.getBoundingClientRect().width), Math.round(i.getBoundingClientRect().width), document.querySelector('#tbl').scrollWidth <= document.querySelector('.bo-tablewrap').clientWidth]; }")
        ok(abs(larg[0] - larg[1]) <= 1 and larg[2], f'a observação de antes tem a largura do campo e não alarga a tabela ({larg})')
        a = linha('ANA'); ok(a['sit'] == '' and a['obs'] == '', 'na entregue deste ano, nada do ano passado')
        p.close()

        print('5. O adicionar com um filtro ligado')
        p = pagina(); p.goto(base + 'irpf-declaracoes.html?foco=a_cobrar')
        p.wait_for_function("() => document.querySelectorAll('#tbody tr').length === 2", timeout=5000)
        p.click('#btnAdd'); p.fill('#ovNome', 'Zeca de Teste'); p.press('#ovNome', 'Enter')
        ok('Zeca' in nomes(p) and apertados(p) == [''] and 'foco' not in endereco(p), f'a pessoa nova aparece ({nomes(p)[-1]!r})')
        p.wait_for_function("() => window.__mockDb.irpf_declaracoes.some(d => d.nome === 'Zeca de Teste' && d.ano === 2026)", timeout=3000)
        ok(True, 'e fica gravada')
        p.close()

        print('6. O celular')
        for largura in (390, 360):
            p = pagina(largura, 800); p.goto(base + 'irpf-declaracoes.html')
            p.wait_for_function("() => document.querySelectorAll('#tbody tr').length === 7", timeout=5000)
            ok(p.evaluate('() => document.documentElement.scrollWidth <= innerWidth'), f'{largura} px: a tela não rola de lado')
            p.close()

        ok(not erros, f'nenhum erro de JavaScript ({erros[:3]})')
        b.close()
    srv.shutdown()
    print('\n' + (f'{falhas} falha(s).' if falhas else 'Tudo certo.'))
    return 1 if falhas else 0

if __name__ == '__main__':
    sys.exit(main())
