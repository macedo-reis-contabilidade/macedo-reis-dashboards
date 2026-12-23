"""Teste da Carteira de clientes (comercial-carteira.html): quem está na carteira sem a data de entrada ou sem o regime no
cadastro (23/12/2026: uma empresa atendida desde janeiro passou o ano sem a data, e outra entrou sem o regime — as pontes,
as Integrações, as obrigações e os avisos do vigia, que escolhem as empresas por esses dois campos, não olhavam pra elas).
Sem login e sem banco: o mock do conferir.py com a carteira de tests/harness/supabase.mock.js e as empresas daqui, todas
inventadas. O relógio fica parado em 23/12/2026, 9h de Brasília.

    python tests/harness/carteira-faltas.py [--fotos]

Confere:
  1. uma empresa sem a data: o aviso no alto com o nome (o que vem do banco, como texto), por que importa e o mês em que o
     movimento dela começa no Domínio; a linha dela com "sem a data"; quem já saiu sem a entrada não conta;
  2. o "Pôr a data" abre o campo da linha, mesmo com um filtro que a escondia; a data grava só ela e o aviso some;
  3. o link ?cliente=<id>&entrada=1 (ou &regime=1) já abre o campo;
  4. duas ou mais: o aviso diz quantas, e o "Mostrar" deixa só elas na lista, com a volta;
  5. sem o regime no cadastro: o aviso dele, o "Pôr o regime", que abre a escolha e grava no cadastro; os dois juntos;
  6. o Domínio que não se lê, ou com movimento desde o primeiro mês lido: o aviso sem o mês;
  7. todas com a data e o regime: sem aviso; e o celular, sem rolar de lado.
Com --fotos, grava em .harness/fotos/carteira-faltas-*.png. Termina com código 1 se alguma checagem falhar.
Pré-requisito: pip install playwright e python -m playwright install chromium
"""
import sys, re, json, pathlib
sys.dont_write_bytecode = True
try: sys.stdout.reconfigure(encoding='utf-8')   # o ✓/✗ não passa no console padrão do Windows
except Exception: pass
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from conferir import montar_site, servir, FOTOS

falhas = 0
def ok(cond, msg):
    global falhas
    print(('  ✓ ' if cond else '  ✗ ') + msg)
    if not cond: falhas += 1

TIRAR = '--fotos' in sys.argv
HOJE = '2026-12-23T09:00:00'
TEMA = "localStorage.setItem('mr_tema', '%s'); (() => { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).startsWith('mr_tour_') ? 'ok' : g.call(this, k); }; })()"
MES = lambda cid, comp, receita=0, notas=0, func=0, codigo=901: {'codigo': codigo, 'cliente_id': cid, 'competencia': comp, 'receita_bruta': receita, 'notas_saida': notas, 'funcionarios_ativos': func}
MAU = 'NEBLINA <img src=x onerror="window.__furou=1"> DE TESTE LTDA'
# id, nome, entrada, saída, regime
SN = 'Simples Nacional'
UMA = [['s1', MAU, None, None, SN], ['s2', 'SAIU SEM ENTRADA DE TESTE LTDA', None, '2026-05-31', None], ['s3', 'EM DIA DE TESTE LTDA', '2026-02-01', None, SN]]
DUAS = UMA + [['s4', 'OUTRA SEM A DATA DE TESTE LTDA', None, None, SN]]
SEM_REGIME = [UMA[1], UMA[2], ['s5', 'NOVA SEM REGIME DE TESTE LTDA', '2026-10-01', None, None]]
DOMINIO = [MES('s1', '2025-11'), MES('s1', '2025-12'), MES('s1', '2026-01', 1000), MES('s1', '2026-02', 900, 4, 2)]

def semear(novas, dominio, mais=''):
    return """(() => {
  const NOVAS = %s, DOM = %s;
  let db;
  Object.defineProperty(window, '__mockDb', { configurable: true, get() { return db; }, set(v) {
    db = v;
    // as da carteira do mock ficam com a data e o regime, pra só as daqui contarem
    v.carteira_info.forEach(r => { if (!r.entrada) r.entrada = '2020-01-01'; if (r.clientes && !r.clientes.regime_tributario) r.clientes.regime_tributario = 'Simples Nacional'; });
    v.carteira_info.push(...NOVAS.map(([id, nome, entrada, saida, regime], i) => ({ cliente_id: id, entrada, saida, motivo_saida: saida ? 'FECHOU' : null, segmento: 'COMÉRCIO', sistemas: null, contato: null, ramo: null,
      inadimplente_desde: null, entrada_registrada_em: null, saida_registrada_em: null,
      clientes: { id, nome_principal: nome, nome_fantasia: null, regime_tributario: regime, cidade: 'Três Coroas', uf: 'RS', status: 'ativo', documento: '1000000000' + String(3000 + i), drive_folder_url: null } })));
    v.dominio_mensal = DOM;
    v.clientes.push(...NOVAS.map(([id, nome, , , regime]) => ({ id, nome_principal: nome, nome_fantasia: null, regime_tributario: regime, cidade: 'Três Coroas', status: 'ativo', tipo_pessoa: 'PJ' })));
  } });
  window.__gravou = [];
  window.__mockAntesDeMudar = (t, r, era, veio) => { if (t === 'carteira_info') { window.__gravou.push([r.cliente_id, veio]); r.entrada_registrada_em = new Date().toISOString(); } else if (t === 'clientes') window.__gravou.push([r.id, veio]); };
  %s
})();""" % (json.dumps(novas, ensure_ascii=False), json.dumps(dominio), mais)

def main():
    from playwright.sync_api import sync_playwright
    montar_site(); FOTOS.mkdir(parents=True, exist_ok=True)
    srv, porta = servir(); base = f'http://127.0.0.1:{porta}/'
    erros = []
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        def abrir(novas=UMA, dominio=DOMINIO, caminho='comercial-carteira.html', tema='escuro', largura=1366, altura=820, mais=''):
            cx = b.new_context(viewport={'width': largura, 'height': altura}, timezone_id='America/Sao_Paulo')
            p = cx.new_page(); p.clock.set_fixed_time(HOJE)
            p.on('pageerror', lambda e: erros.append(str(e))); p.on('dialog', lambda d: (erros.append('pergunta: ' + d.message), d.dismiss()))
            p.route(re.compile(r'https://cdnjs\.cloudflare\.com/.*'), lambda r: r.fulfill(status=200, content_type='text/javascript', body='/* fora do teste */'))
            p.add_init_script(TEMA % tema); p.add_init_script(semear(novas, dominio, mais))
            p.goto(base + caminho); p.wait_for_selector('#ctBody tr', timeout=8000); p.wait_for_timeout(250)
            return p
        def aviso(p, q='entrada'):
            s = f'#ctFaltas [data-falta="{q}"] span'
            return p.inner_text(s) if p.locator(s).count() else None
        botao = lambda p, q='entrada': p.inner_text(f'#ctFaltas [data-por="{q}"]')
        clicar = lambda p, q='entrada': p.click(f'#ctFaltas [data-por="{q}"]')
        linha = lambda p, cid: p.locator(f'#ctBody tr:has([data-ed="entrada"][data-cid="{cid}"])')
        def foto(p, nome):
            if TIRAR: p.screenshot(path=str(FOTOS / f'carteira-faltas-{nome}.png'))

        print('1. Uma empresa sem a data de entrada')
        for tema in ('escuro', 'claro'):
            p = abrir(tema=tema); a = aviso(p) or ''
            ok('NEBLINA <img src=x' in a and 'sem a data de entrada (no Domínio, o movimento começa em 01/2026)' in a and 'fica fora das consultas da Receita, das notas de serviço e de quase todos os avisos do vigia' in a and botao(p) == 'Pôr a data', f'{tema}: o aviso com o nome, o porquê e o começo no Domínio ({a!r})')
            ok(linha(p, 's1').locator('[data-ed="entrada"]').inner_text() == 'sem a data' and linha(p, 's3').locator('[data-ed="entrada"]').inner_text() == '01/02/2026', f'{tema}: a linha dela diz que falta; as outras, a data')
            ok(not p.evaluate('() => window.__furou'), f'{tema}: o nome entra como texto')
            foto(p, tema); p.context.close()

        print('2. Pôr a data')
        p = abrir(); p.fill('#fBusca', 'em dia'); p.wait_for_function("() => document.querySelectorAll('#ctBody tr').length === 1")
        p.select_option('#fMun', index=1)
        clicar(p); p.wait_for_selector('#ctBody input.input-inline[type="date"]')
        ok(p.evaluate("() => document.activeElement.closest('[data-ed]')?.dataset.cid") == 's1' and p.input_value('#fMun') == '', 'o campo abre na linha dela, com os filtros que a escondiam fora do caminho')
        p.fill('#ctBody input.input-inline[type="date"]', '2026-01-01'); p.keyboard.press('Enter'); p.wait_for_function("() => window.__gravou.length === 1")
        g = p.evaluate('() => window.__gravou')
        ok(g[0][0] == 's1' and g[0][1].get('entrada') == '2026-01-01' and set(g[0][1]) == {'entrada', 'atualizado_em'}, f'grava só a data dela ({g})')
        p.wait_for_function("() => !document.querySelector('#ctFaltas [data-falta]')")
        ok(aviso(p) is None and linha(p, 's1').locator('[data-ed="entrada"]').inner_text() == '01/01/2026', 'o aviso some e a linha mostra a data')
        p.context.close()

        print('3. O link que pede a data')
        p = abrir(caminho='comercial-carteira.html?cliente=s1&entrada=1'); p.wait_for_selector('#ctBody input.input-inline[type="date"]')
        ok(p.locator('#ctBody tr').count() == 1 and p.evaluate("() => document.activeElement.type") == 'date', 'abre na empresa, com o cursor no campo da data')
        p.keyboard.press('Escape'); p.wait_for_function("() => !document.querySelector('#ctBody input.input-inline')")
        ok(p.evaluate('() => window.__gravou.length') == 0 and aviso(p) is not None, 'o Esc sai sem gravar, e o aviso fica')
        p.context.close()
        p = abrir(caminho='comercial-carteira.html?cliente=s3&entrada=1'); p.wait_for_timeout(200)
        ok(p.locator('#ctBody tr').count() == 1 and not p.locator('#ctBody input.input-inline').count(), 'a que já tem a data só aparece, sem abrir o campo'); p.context.close()

        print('4. Duas ou mais')
        p = abrir(novas=DUAS); a = aviso(p) or ''
        ok(a.startswith('⚠ 2 clientes estão na carteira sem a data de entrada.') and botao(p) == 'Mostrar', f'o aviso diz quantas ({a!r})')
        antes = p.locator('#ctBody tr').count(); clicar(p)
        ok(p.locator('#ctBody tr').count() == 2 and linha(p, 's1').count() == 1 and linha(p, 's4').count() == 1 and botao(p) == 'Mostrar todos', 'o Mostrar deixa só elas; quem saiu sem a entrada fica de fora')
        clicar(p); ok(p.locator('#ctBody tr').count() == antes and botao(p) == 'Mostrar', 'e o Mostrar todos volta'); p.context.close()

        print('5. Sem o regime no cadastro')
        p = abrir(novas=SEM_REGIME); a = aviso(p, 'regime') or ''
        ok(a == '⚠ NOVA SEM REGIME DE TESTE LTDA está na carteira sem o regime no cadastro. Sem ele, a empresa fica fora das consultas da Receita, das notas de serviço e de quase todos os avisos do vigia.' and aviso(p) is None and botao(p, 'regime') == 'Pôr o regime', f'o aviso do regime ({a!r})')
        ok(p.inner_text('#ctBody [data-reg="s5"]') == 'sem o regime', 'a linha dela diz que falta'); foto(p, 'regime')
        clicar(p, 'regime'); p.wait_for_selector('#ctBody [data-reg="s5"] select')
        p.select_option('#ctBody [data-reg="s5"] select', 'Simples Nacional'); p.wait_for_function("() => window.__gravou.length === 1 && !document.querySelector('#ctFaltas [data-falta]')")
        ok(p.evaluate('() => window.__gravou') == [['s5', {'regime_tributario': 'Simples Nacional'}]] and p.inner_text('#ctBody [data-reg="s5"]') == 'Simples Nacional', 'o Pôr o regime abre a escolha, grava no cadastro e o aviso some'); p.context.close()
        p = abrir(novas=UMA + [SEM_REGIME[2]]); ok(aviso(p) is not None and aviso(p, 'regime') is not None and p.locator('#ctFaltas [data-falta]').count() == 2, 'os dois faltando: um aviso pra cada'); p.context.close()
        p = abrir(novas=SEM_REGIME, caminho='comercial-carteira.html?cliente=s5&regime=1'); p.wait_for_selector('#ctBody [data-reg="s5"] select'); ok(p.evaluate("() => document.activeElement.tagName") == 'SELECT', 'o link que pede o regime abre a escolha'); p.context.close()

        print('6. Sem o mês do começo')
        p = abrir(mais="window.__mockErroTabela = { dominio_mensal: 'Failed to fetch' };"); a = aviso(p) or ''
        ok('sem a data de entrada. Sem ela' in a and 'Domínio' not in a, f'o Domínio que não se lê: o aviso sem o mês ({a!r})'); p.context.close()
        p = abrir(dominio=[MES('s1', '2025-11', 50), MES('s1', '2025-12', 60)]); a = aviso(p) or ''
        ok('sem a data de entrada. Sem ela' in a, 'com movimento desde o primeiro mês lido, não dá pra dizer quando começou'); p.context.close()

        print('7. Todas com a data, e o celular')
        p = abrir(novas=[UMA[1], UMA[2]]); ok(not p.locator('#ctFaltas [data-falta]').count(), 'sem ninguém faltando, sem aviso (quem já saiu não conta)'); p.context.close()
        p = abrir(largura=390, altura=844, tema='claro'); r = p.evaluate("() => { const a = document.querySelector('#ctFaltas [data-falta]').getBoundingClientRect(); return [document.documentElement.scrollWidth, Math.round(a.left), Math.round(a.right)]; }")
        ok(r[0] == 390 and r[1] >= 0 and r[2] <= 390, f'no celular, o aviso cabe na tela ({r})'); foto(p, 'celular'); p.context.close()
        b.close()
    srv.shutdown()
    ok(not erros, f'nenhum erro de JavaScript nem pergunta ({erros})')
    print('\n' + (f'{falhas} falha(s)' if falhas else 'Tudo certo.')); sys.exit(1 if falhas else 0)

if __name__ == '__main__': main()
