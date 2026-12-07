"""
Teste da janela da pauta nas Reuniões com a pauta comprida (07/12/2026, pedido da Thalia: "quando o tópico é muito longo
não conseguimos rolar pra baixo … aí precisamos diminuir o tamanho da tela, mas aí não conseguimos quase enxergar") — sem
login e sem banco (mesmo mock do conferir.py, dados inventados).

    python tests/harness/reunioes-pauta-longa.py

Numa tela de notebook (1366 × 620) e no celular (390 × 700), com uma pauta de detalhe comprido e vários anexos, confere:
  1. a janela de editar a pauta cabe na tela: o título e o Salvar à vista, sem rolar a página;
  2. quem rola é o meio da janela, e o fim dele (o "+ Adicionar arquivo") chega à vista rolando; lendo o meio do Detalhe e
     mexendo o mouse, a janela fica onde está (antes, pulava);
  3. o Detalhe mostra o texto inteiro (cresce com ele, pelo autogrow.js, sem barra de rolagem dentro), e quem rola é a janela;
  4. a pauta nova (o "Adicionar pauta"), com a janela vazia, também cabe;
  5. salvar continua salvando.
Termina com código 1 se alguma checagem falhar. Pré-requisito: pip install playwright e python -m playwright install chromium
"""
import sys, pathlib
sys.dont_write_bytecode = True
try: sys.stdout.reconfigure(encoding='utf-8')
except Exception: pass
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from conferir import montar_site, servir, FOTOS

DETALHE = '\\n'.join(f'Ponto {i}: conferir o que ficou combinado com o cliente na conversa anterior e o que falta mandar.' for i in range(1, 41))

SEMEAR = """
(() => {
  let db;
  Object.defineProperty(window, '__mockDb', { configurable: true, get() { return db; }, set(v) {
    db = v;
    const hoje = new Date().toISOString().slice(0, 10);
    v.reunioes = [{ id: 'r1', cliente_id: null, participante: 'PROSPECT DE TESTE', data_reuniao: hoje, hora: '13:45:00', status: 'em_preparacao',
      titulo: 'Reunião de teste', introducao: null, introducao_minutos: null, tarefa_id: null, created_at: hoje + 'T10:00:00Z' }];
    const anexos = [1, 2, 3, 4, 5, 6].map(i => ({ path: 'r1/anexo-' + i + '.pdf', nome: 'Planilha de apoio ' + i + '.pdf', tamanho: 120000, tipo: 'application/pdf' }));
    v.reuniao_pautas = [{ id: 'pl', reuniao_id: 'r1', setor: 'fiscal', titulo: 'Pauta comprida', descricao: "__DETALHE__", ordem: 0, minutos: 30,
      imprescindivel: true, apresentadores: 'THALIA', visivel_cliente: true, imagens: [], anexos, discussao: null, created_at: hoje + 'T10:01:00Z' }];
  } });
})();
""".replace('__DETALHE__', DETALHE)

falhas = 0
def ok(cond, msg):
    global falhas
    print(('  ✓ ' if cond else '  ✗ ') + msg)
    if not cond: falhas += 1

CAIXA = "s => { const r = document.querySelector(s).getBoundingClientRect(); return { top: r.top, bottom: r.bottom, h: r.height }; }"

def main():
    from playwright.sync_api import sync_playwright
    montar_site(); FOTOS.mkdir(parents=True, exist_ok=True)
    srv, porta = servir(); base = f'http://127.0.0.1:{porta}/'
    erros = []
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        for nome, (w, h) in (('notebook', (1366, 620)), ('celular', (390, 700))):
            print(f'[{nome} {w}×{h}]')
            p = b.new_page(viewport={'width': w, 'height': h})
            p.on('pageerror', lambda e, n=nome: erros.append(f'{n}: {e}'))
            p.on('dialog', lambda d: d.accept())
            p.add_init_script("(() => { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).startsWith('mr_tour_') ? 'ok' : g.call(this, k); }; })()")
            p.add_init_script(SEMEAR)
            p.goto(base + 'comercial-reunioes.html?reuniao=r1'); p.wait_for_selector('#pautas .pauta-item', timeout=8000); p.wait_for_timeout(300)

            p.click('.pauta-item[data-id="pl"] [data-edit]'); p.wait_for_selector('#modalPauta.is-open', timeout=4000); p.wait_for_timeout(300)
            modal = p.evaluate(CAIXA, '#modalPauta .fa-modal')
            salvar = p.evaluate(CAIXA, '#mpSalvar')
            titulo = p.evaluate(CAIXA, '#mpTitulo')
            ok(modal['top'] >= 0 and modal['bottom'] <= h + 0.5, f'1. a janela cabe na tela ({modal["top"]:.0f} a {modal["bottom"]:.0f} de {h})')
            ok(titulo['top'] >= 0 and 0 < salvar['bottom'] <= h, f'1. o título e o Salvar à vista (o Salvar termina em {salvar["bottom"]:.0f})')
            rola = p.evaluate("() => { const c = document.querySelector('#modalPauta .fa-modal-body'); return { sh: c.scrollHeight, ch: c.clientHeight }; }")
            ok(rola['sh'] > rola['ch'], f'2. o meio da janela rola ({rola["sh"]} de conteúdo em {rola["ch"]})')
            p.evaluate("() => { const c = document.querySelector('#modalPauta .fa-modal-body'); c.scrollTop = c.scrollHeight; }"); p.wait_for_timeout(150)
            fim = p.evaluate(CAIXA, '#pAnxAdd')
            ok(0 <= fim['top'] and fim['bottom'] <= h, f'2. rolando, o fim da janela chega à vista (o "+ Adicionar arquivo" em {fim["top"]:.0f})')
            # lendo o meio do Detalhe e mexendo o mouse (os olhos da carinha do assistente seguem o ponteiro), a janela fica onde
            # está: o autogrow.js media de novo o Detalhe a cada mudança na tela, e a altura 'auto' da conta fazia o meio pular
            antes = p.evaluate("""() => { const c = document.querySelector('#modalPauta .fa-modal-body'), t = document.getElementById('pDescricao');
              c.scrollTop = 0; c.scrollTop = t.getBoundingClientRect().top - c.getBoundingClientRect().top + 400; return c.scrollTop; }""")
            p.wait_for_timeout(100)
            for x in range(8): p.mouse.move(40 + x * 25, 40 + x * 10); p.wait_for_timeout(40)
            p.wait_for_timeout(250)
            depois = p.evaluate("() => document.querySelector('#modalPauta .fa-modal-body').scrollTop")
            ok(antes > 100 and abs(depois - antes) <= 1, f'2. lendo o meio do Detalhe e mexendo o mouse, a janela fica onde está (rolada até {antes}, ficou em {depois})')
            ta = p.evaluate("() => { const t = document.getElementById('pDescricao'); return { h: t.offsetHeight, sh: t.scrollHeight, ch: t.clientHeight }; }")
            ok(ta['h'] > h and ta['sh'] <= ta['ch'] + 2, f'3. o Detalhe mostra o texto inteiro, sem rolar dentro dele ({ta["h"]} px), e quem rola é a janela')
            p.evaluate("() => { const c = document.querySelector('#modalPauta .fa-modal-body'); c.scrollTop = 0; }"); p.wait_for_timeout(100)
            p.click('#pDescricao'); p.keyboard.press('Control+End'); p.keyboard.type(' Mais um ponto no fim.'); p.wait_for_timeout(200)
            salvar = p.evaluate(CAIXA, '#mpSalvar')
            ok(0 < salvar['bottom'] <= h and p.input_value('#pDescricao').endswith('Mais um ponto no fim.'),
               '3. escrevendo no fim do Detalhe, o Salvar segue à vista')
            p.screenshot(path=str(FOTOS / f'reunioes-pauta-longa-{nome}.png'))
            p.fill('#pTitulo', 'Pauta comprida (revista)')
            p.click('#mpSalvar'); p.wait_for_timeout(600)
            salvo = p.evaluate("() => window.__mockDb.reuniao_pautas.find(x => x.id === 'pl')")
            ok(not p.locator('#modalPauta.is-open').count() and salvo and salvo['titulo'] == 'Pauta comprida (revista)' and len(salvo['descricao'] or '') > 3000,
               '5. salvar continua salvando, com o detalhe inteiro')

            p.click('#btnNovaPauta'); p.wait_for_selector('#modalPauta.is-open', timeout=4000); p.wait_for_timeout(200)
            modal = p.evaluate(CAIXA, '#modalPauta .fa-modal'); salvar = p.evaluate(CAIXA, '#mpSalvar')
            ok(modal['top'] >= 0 and modal['bottom'] <= h + 0.5 and 0 < salvar['bottom'] <= h, f'4. a pauta nova também cabe, com o Salvar à vista')
            alt = p.evaluate("() => document.getElementById('pDescricao').offsetHeight")
            ok(70 <= alt <= 100, f'4. com o Detalhe vazio, as 3 linhas de sempre ({alt} px)')
            p.click('#mpCancelar'); p.wait_for_timeout(200)
            p.close()
        b.close()
    srv.shutdown()
    ok(not erros, 'nenhum erro de JavaScript' + (': ' + '; '.join(erros[:3]) if erros else ''))
    print('\nResultado:', 'TUDO OK' if not falhas else f'{falhas} FALHA(S)')
    sys.exit(1 if falhas else 0)

if __name__ == '__main__':
    main()
