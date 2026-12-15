"""
As janelas cabem na tela, em todas as telas (07/12/2026, pedido da Thalia, pelo Samuel: "aquele ajuste que tu fez para o
módulo de reuniões seja feito em todos os lugares do sistema") — sem login e sem banco (o mock do conferir.py).

    python tests/harness/janelas-cabem.py            (as duas medidas)
    python tests/harness/janelas-cabem.py notebook   (ou celular)
    python tests/harness/janelas-cabem.py notebook agenda.html clientes/editar.html   (só essas telas)

Abre cada tela que tem janela, numa tela de notebook (1366 × 620) e no celular (390 × 700), e, em cada janela (uma camada
position:fixed que cobre a tela, como a janelas.js entende), põe um texto comprido no meio (os campos de texto crescem com
ele, pelo autogrow.js; sem campo, um bloco alto) e confere, pelo tests/harness/janelas-cabem.js:
  1. o título à vista quando a janela abre;
  2. o rodapé (o Salvar) à vista quando a janela abre, nas janelas que têm rodapé (o .fa-modal-foot e os parecidos, e o
     .janela-pe do style.css, que prende os botões do fim na caixa que rola por dentro);
  3. rolando, o fim do que está no meio chega à tela (acima do rodapé, abaixo do título);
  4. depois de rolar, o título e o rodapé seguem à vista, e nada do meio aparece entre a borda da janela e o título, nem
     entre o rodapé e a borda de baixo;
  5. algo muda na tela (a carinha do assistente pisca, os olhos dela seguem o mouse) e a janela fica onde está: o
     autogrow.js media de novo os campos de texto, e a janela pulava.
Quem rola é o meio da janela (o .fa-modal do style.css faz isso sozinho) ou a caixa dela, com o título e os botões do fim
presos (.janela-topo e .janela-pe). A tela entra sozinha: basta ter janela. As que a tela monta só no clique (a das imagens
pro WhatsApp) ou que abrem vazias (a ficha da Escala 6x1, montada com a empresa) têm o teste delas. Termina com código 1 se
alguma janela falhar.
Pré-requisito: pip install playwright e python -m playwright install chromium
"""
import sys, os, pathlib, re, shutil, subprocess
sys.dont_write_bytecode = True
try: sys.stdout.reconfigure(encoding='utf-8')
except Exception: pass
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from conferir import montar_site, servir, RAIZ, SITE

OLHEIRO = (pathlib.Path(__file__).resolve().parent / 'janelas-cabem.js').read_text(encoding='utf-8')
MEDIDAS = {'notebook': (1366, 620), 'celular': (390, 700)}
# a tela com janela: uma camada fixa no próprio arquivo, ou o motor que monta as janelas dela
TEM_JANELA = re.compile(r'position\s*:\s*fixed|fa-modal-overlay|initTarefas|initRotinasSetor|initSugestoesSetor|montarAbasTarefas|initDecimo', re.I)
ENDERECO = {'clientes/editar.html': 'clientes/editar.html?id=c1'}
FORA = {'editar.html'}   # só o redirecionamento pro clientes/editar.html

def telas():
    lista = sorted([p.name for p in RAIZ.glob('*.html')] + ['clientes/' + p.name for p in (RAIZ / 'clientes').glob('*.html')])
    return [t for t in lista if t not in FORA and TEM_JANELA.search((RAIZ / t).read_text(encoding='utf-8', errors='replace'))]

def as_duas(pedidas, so):
    # uma medida por processo, ao mesmo tempo, cada um com a sua cópia do site (a pasta do pai com o nome da medida): as
    # duas uma depois da outra levavam uns 8 minutos
    filhos = []
    for m in pedidas:
        env = dict(os.environ, HARNESS_SITE=str(SITE) + '-' + m, JANELAS_FILHO='1')
        filhos.append(subprocess.Popen([sys.executable, __file__, m, *so], env=env, cwd=str(RAIZ),
                                       stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, encoding='utf-8', errors='replace'))
    codigo = 0
    for p in filhos:
        saida, _ = p.communicate()
        print(saida.rstrip() + '\n')
        codigo = codigo or p.returncode
    print('Resultado das duas medidas:', 'TUDO OK' if not codigo else 'FALHOU (acima)')
    sys.exit(1 if codigo else 0)

def main():
    from playwright.sync_api import sync_playwright
    pedidas = [a for a in sys.argv[1:] if a in MEDIDAS] or list(MEDIDAS)
    so = [a for a in sys.argv[1:] if a.endswith('.html')]
    lista = [t for t in telas() if not so or t in so]
    if so and len(lista) != len(set(so)): sys.exit('Tela sem janela ou que não existe: ' + ', '.join(sorted(set(so) - set(lista))))
    if len(pedidas) > 1: return as_duas(pedidas, so)
    montar_site(); srv, porta = servir(); base = f'http://127.0.0.1:{porta}/'
    falhas, janelas, erros = [], 0, []
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        for medida in pedidas:
            w, h = MEDIDAS[medida]
            print(f'[{medida} {w}×{h}]')
            for tela in lista:
                p = b.new_page(viewport={'width': w, 'height': h})
                p.add_init_script("(() => { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).startsWith('mr_tour_') ? 'ok' : g.call(this, k); }; })()")
                p.on('dialog', lambda d: d.dismiss())
                p.on('pageerror', lambda e, t=tela, m=medida: erros.append(f'{m} {t}: {str(e)[:140]}'))
                try:
                    p.goto(base + ENDERECO.get(tela, tela), wait_until='load', timeout=20000)
                    p.wait_for_timeout(450)
                    linhas = p.evaluate(OLHEIRO)
                except Exception as e:
                    falhas.append(f'{medida} {tela}: não deu pra medir ({str(e)[:120]})'); print(f'  ✗ {tela}: não deu pra medir'); p.close(); continue
                for r in linhas:
                    janelas += 1
                    if r['ok']: continue
                    faltou = [n for n, c in (('o título ao abrir', r['tituloInicio']), ('o rodapé ao abrir', r['peInicio']),
                              ('o fim rolando', r['fim']), ('o título depois de rolar', r['tituloFim']), ('o rodapé depois de rolar', r['peFim'])) if not c]
                    msg = f"{medida} {tela} {r['janela']} > {r['caixa']} ({r['enchido']}, {r['alto']} px): " + '; '.join(
                        ([f"sem {', '.join(faltou)}"] if faltou else []) + ([r['sujo']] if r.get('sujo') else []))
                    if r.get('ondeFim'): msg += f" ({r['ondeFim']})"
                    falhas.append(msg); print('  ✗ ' + msg)
                p.close()
        b.close()
    srv.shutdown()
    if os.environ.get('JANELAS_FILHO'): shutil.rmtree(SITE, ignore_errors=True)   # a cópia do site da medida, que o pai pediu
    print(f'\n{janelas} janelas medidas.')
    if erros: print('Erros de JavaScript nas telas (não contam aqui; cada tela tem o teste dela):\n  ' + '\n  '.join(erros[:10]))
    print('Resultado:', 'TUDO OK' if not falhas else f'{len(falhas)} FALHA(S)')
    sys.exit(1 if falhas else 0)

if __name__ == '__main__':
    main()
