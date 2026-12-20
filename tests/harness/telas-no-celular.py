"""
Todas as telas no celular (19/12/2026): nenhuma rola de lado inteira, e o alto mostra o nome de quem entrou, não o e-mail.

Achado na revisão geral de 19/12/2026: em 23 telas, no celular (390 px), a tela inteira rolava de lado. Em 12 delas, o
alto mostrava o e-mail de quem entrou no lugar do nome, e a barra do alto passava da tela. Nas outras, uma tabela, uma
grade ou as abas da Precificação passavam da tela em vez de rolar dentro delas. Sem login e sem banco (o mock do
conferir.py), com um nome comprido de propósito.

    python tests/harness/telas-no-celular.py               # todas as telas
    python tests/harness/telas-no-celular.py dp.html       # só as que você disser

Confere, em cada tela (as da raiz e as de clientes/), com a tela de 390 e de 360 px:
  1. a tela inteira não rola de lado (o que é largo rola dentro do que o contém);
  2. o nome no alto é o nome, não o e-mail, e não fica em "Carregando…";
e nenhum erro de JavaScript. Termina com código 1 se alguma checagem falhar. Tela nova entra sozinha.
Pré-requisito: pip install playwright e python -m playwright install chromium
"""
import sys, json, pathlib
sys.dont_write_bytecode = True
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from conferir import montar_site, servir, RAIZ

NOME = 'Samuel Macedo dos Reis Teste'
SESSAO = """
(() => {
  try {
    if (!sessionStorage.getItem('mock_auth')) sessionStorage.setItem('mock_auth', JSON.stringify(
      { logado: true, email: 'financeiro@macedoereis.com.br', meta: { full_name: %s }, senhas: {}, log: [] }));
  } catch (e) {}
  const g = Storage.prototype.getItem;
  Storage.prototype.getItem = function (k) { return String(k).startsWith('mr_tour_') ? 'ok' : g.call(this, k); };
})();
""" % json.dumps(NOME)

# o que passa da borda, pra a falha dizer onde olhar: as folhas (nenhum filho passa) fora de quem rola
OLHAR = """() => {
  const de = document.documentElement, W = de.clientWidth;
  const lado = Math.max(de.scrollWidth, document.body ? document.body.scrollWidth : 0) - W;
  const fora = [];
  if (lado > 1) {
    for (const el of document.querySelectorAll('body *')) {
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.right <= W + 1) continue;
      if (getComputedStyle(el).position === 'fixed') continue;
      let pai = el.parentElement, rola = false;
      while (pai && pai !== document.body) { if (/(auto|scroll|hidden|clip)/.test(getComputedStyle(pai).overflowX)) { rola = true; break; } pai = pai.parentElement; }
      if (rola) continue;
      if ([...el.children].some(c => c.getBoundingClientRect().right > W + 1)) continue;
      fora.push(el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (typeof el.className === 'string' && el.className.trim() ? '.' + el.className.trim().split(/\\s+/)[0] : '') + ' até ' + Math.round(r.right) + 'px');
      if (fora.length >= 4) break;
    }
  }
  const un = document.getElementById('userName');
  return { lado, fora, nome: un ? un.textContent.trim() : null, tela: location.pathname.split('/').pop() };
}"""

# a tela que só mostra o conteúdo com o endereço certo abre com ele (20/12/2026: a ficha sem o ?id= era só o "Cliente não
# encontrado", e o "Salvar alterações" que passava da tela a 390 px não aparecia aqui)
COM_ENDERECO = {'clientes/editar.html': 'clientes/editar.html?id=c1'}

falhas = 0
def ok(cond, msg):
    global falhas
    if not cond:
        print('  ✗ ' + msg); falhas += 1
    return cond

def main():
    from playwright.sync_api import sync_playwright
    telas = [a for a in sys.argv[1:] if not a.startswith('--')]
    if not telas:
        telas = sorted(p.name for p in RAIZ.glob('*.html')) + sorted('clientes/' + p.name for p in (RAIZ / 'clientes').glob('*.html'))
    montar_site()
    srv, porta = servir(); base = f'http://127.0.0.1:{porta}/'
    erros = []
    conferidas = 0
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        for largura in (390, 360):
            ctx = b.new_context(viewport={'width': largura, 'height': 780})
            ctx.add_init_script(SESSAO)
            for t in telas:
                p = ctx.new_page()
                p.on('pageerror', lambda e, t=t: erros.append(f'{t}: {e}'))
                p.goto(base + COM_ENDERECO.get(t, t), wait_until='load')
                # o nome no alto chega depois da sessão; a tela sem barra (os links públicos) não espera
                try:
                    p.wait_for_function("() => { const u = document.getElementById('userName'); return !u || u.textContent.trim() !== 'Carregando…'; }", timeout=4000)
                except Exception:
                    pass
                p.wait_for_timeout(600)
                r = p.evaluate(OLHAR)
                conferidas += 1
                ok(r['lado'] <= 1, f"{largura}px · {t}: a tela inteira rola {r['lado']}px de lado (passa da borda: {', '.join(r['fora']) or 'a barra do alto'})")
                if r['nome'] is not None:
                    ok('@' not in r['nome'], f"{largura}px · {t}: o alto mostra o e-mail ({r['nome']}) no lugar do nome")
                    ok(r['nome'] != 'Carregando…', f"{largura}px · {t}: o nome no alto ficou em Carregando…")
                p.close()
            ctx.close()
        b.close()
    srv.shutdown()
    ok(not erros, 'nenhum erro de JavaScript' + ('' if not erros else ': ' + ' | '.join(erros[:5])))
    print(f'  {conferidas} telas conferidas (390 e 360 px)')
    if falhas:
        print(f'\n{falhas} checagem(ns) falharam'); sys.exit(1)
    print('\nTudo certo.')

if __name__ == '__main__':
    main()
