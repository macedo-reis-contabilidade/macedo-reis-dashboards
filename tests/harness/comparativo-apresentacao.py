"""
A apresentação do estudo tributário pro cliente (Comparativo tributário, 29/11/2026, pedido do Samuel: "um local onde
possamos clicar pra gerar uma apresentação do estudo, gostaria de algo objetivo, de simples entendimento para o cliente e
de forma bem ilustrada, com imagens") — sem login e sem banco (o mock do conferir.py, com os dados semeados só neste
teste; nomes e números inventados). O relógio fica parado em 29/11/2026. O jsPDF é um dublê, que guarda as páginas.

    python tests/harness/comparativo-apresentacao.py

Confere:
  1. sem resultado (a empresa sem a receita), o botão não aparece;
  2. com o resultado provisório (a empresa do Simples, sem a folha), o botão "Apresentação pro cliente" no alto do
     resultado abre a janela: o aviso do estudo provisório (o que ainda pode virar o resultado), as cinco imagens (1080 px
     de largura, todas da mesma altura, no máximo 1600) com as legendas, a empresa pelo nome fantasia e a mensagem (quem
     manda, o regime e o aviso do estudo preliminar);
  3. o cliente muda só a mensagem (as imagens ficam); a empresa refaz as imagens, e o nome com <img onerror> entra como
     texto;
  4. baixar uma imagem e o PDF (o dublê do jsPDF: uma página por imagem, em pé, e o nome do arquivo com a empresa); o PDF
     que não monta avisa;
  5. Esc fecha a janela, e o foco volta pro botão;
  6. com o estudo pronto (a folha e o crescimento conferido), o botão aparece também no veredito; a janela abre sem o
     aviso, e a mensagem sem o "preliminar";
  7. duas empresas juntas (23/12/2026): a dos mesmos sócios vem na lista; marcada, as seis imagens (com a "cada empresa"),
     o nome e a mensagem das duas, o aviso de qual estudo é provisório; a leitura que falha e a empresa sem o resultado não
     entram, dizendo por quê; a busca do cadastro junta outra; desmarcar volta às cinco; o PDF com as seis;
e nenhum erro de JavaScript. Termina com código 1 se alguma checagem falhar.
Pré-requisito: pip install playwright e python -m playwright install chromium
"""
import sys, pathlib, json
sys.dont_write_bytecode = True
try: sys.stdout.reconfigure(encoding='utf-8')
except Exception: pass
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from conferir import montar_site, servir

# o caso da Reforma da empresa do Simples: 100 mil por mês, as compras em 60% da receita, o PGDAS de agosto
SIM_OBS = json.dumps({ 'v': 1, 'input': { 'anexo': 'I', 'receita': 100000, 'rbt12': 1200000, 'pctComprasMercadorias': 60, 'pctComprasDespesas': 0,
  'mixCheia': 100, 'mixRed60': 0, 'mixRed40': 0, 'mixRed30': 0, 'mixZero': 0 },
  'dominio': { 'pgdas': { 'competencia': '2026-08', 'aliquotaEfetiva': 8.83, 'dasTotal': 8830 } } })
SEMEAR = """
(() => {
  let db;
  Object.defineProperty(window, '__mockDb', { configurable: true, get() { return db; }, set(v) {
    db = v;
    v.clientes = [
      { id: 'c1', nome_principal: 'COMÉRCIO INVENTADO ME', nome_fantasia: 'LOJA INVENTADA', documento: '00000000000000', status: 'ativo', regime_tributario: 'Simples Nacional', cnae_principal: '4711-3/02', cidade: 'Três Coroas', uf: 'RS' },
      { id: 'c4', nome_principal: 'EMPRESA SEM NUMEROS LTDA', nome_fantasia: null, documento: '44444444444444', status: 'ativo', regime_tributario: 'Simples Nacional', cnae_principal: '4711-3/02', cidade: 'Igrejinha', uf: 'RS' }
    ];
    // três empresas da mesma sócia: a padaria, a confeitaria (com o estudo gravado) e a que não tem número nenhum
    v.clientes.push(
      { id: 'c6', nome_principal: 'PADARIA INVENTADA LTDA', nome_fantasia: 'PADARIA INVENTADA', documento: '66666666000166', status: 'ativo', regime_tributario: 'Simples Nacional', cnae_principal: '4711-3/02', cidade: 'Igrejinha', uf: 'RS' },
      { id: 'c7', nome_principal: 'CONFEITARIA INVENTADA LTDA', nome_fantasia: 'CONFEITARIA INVENTADA', documento: '77777777000177', status: 'ativo', regime_tributario: 'Simples Nacional', cnae_principal: '4711-3/02', cidade: 'Igrejinha', uf: 'RS' },
      { id: 'c8', nome_principal: 'QUITANDA SEM NUMEROS LTDA', nome_fantasia: null, documento: '88888888000188', status: 'ativo', regime_tributario: 'Simples Nacional', cnae_principal: '4711-3/02', cidade: 'Igrejinha', uf: 'RS' },
      { id: 'c9', nome_principal: 'MERCADO INVENTADO LTDA', nome_fantasia: null, documento: '99999999000199', status: 'ativo', regime_tributario: 'Simples Nacional', cnae_principal: '4711-3/02', cidade: 'Igrejinha', uf: 'RS' });
    v.socios = ['c6', 'c7', 'c8'].map((c, i) => ({ id: 's' + i, cliente_id: c, nome: 'SÓCIA INVENTADA', cpf: '11111111111', participacao_percentual: 100, eh_administrador: true }));
    v.comparativos = [{ id: 'e7', cliente_id: 'c7', nome: 'CONFEITARIA INVENTADA LTDA', atualizado_em: '2026-11-20T12:00:00Z', atualizado_por: 'fiscal@macedoereis.com.br', resultado: {},
      entrada: { v: 1, metodo: 2, origens: {}, conferencia: null, entrada: { objetivo: 'todos', regimeAtual: 'simples', atividades: [{ tipo: 'comercio', receita: 600000 }], compras: 510000, folha: 60000, proLabore: 20000 } } }];
    v.carteira_info = (v.carteira_info || []).concat(['c1', 'c4', 'c6', 'c7', 'c8', 'c9'].map(c => ({ cliente_id: c, saida: null })));
    v.rt_parametros = [{ chave: 'aliq_ref_2027', valor: { cbs: 11.3 } }];
    v.rt_casos = [{ id: 'rc1', cliente_id: 'c1', anexo: 'I', rbt12: 1200000, receita_mensal: 100000, sim_obs: SIM_OBS_JSON, atualizado_em: '2026-10-01T12:00:00Z' }, { id: 'rc6', cliente_id: 'c6', anexo: 'I', rbt12: 1200000, receita_mensal: 100000, sim_obs: SIM_OBS_JSON, atualizado_em: '2026-10-01T12:00:00Z' },
      { id: 'rc9', cliente_id: 'c9', anexo: 'I', rbt12: 1200000, receita_mensal: 100000, sim_obs: SIM_OBS_JSON, atualizado_em: '2026-10-01T12:00:00Z' }];
  } });
})();
""".replace('SIM_OBS_JSON', json.dumps(SIM_OBS))
TOUR = "(() => { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).startsWith('mr_tour_') ? 'ok' : g.call(this, k); }; })()"
# o jsPDF de mentira: guarda as páginas, as imagens e o título; window.__pdfFalha faz o output falhar
JSPDF = """
window.jspdf = { jsPDF: class {
  constructor(o) { window.__pdf = { unidade: o.unit, paginas: [{ fmt: o.format, ori: o.orientation }], imagens: [], props: null }; }
  addPage(fmt, ori) { window.__pdf.paginas.push({ fmt, ori }); }
  addImage(cv, tipo, x, y, w, h) { window.__pdf.imagens.push({ largura: cv.width, altura: cv.height, tipo, x, y, w, h }); }
  setProperties(p) { window.__pdf.props = p; }
  output(t) { if (window.__pdfFalha) throw new Error('o PDF falhou'); return new Blob(['%PDF-1.3 teste'], { type: 'application/pdf' }); }
} };
"""

falhas = 0
def ok(cond, msg):
    global falhas
    print(('  ✓ ' if cond else '  ✗ ') + msg)
    if not cond: falhas += 1

def espera(p, js, ms=8000, arg=None):
    try:
        p.wait_for_function(js, arg=arg, timeout=ms); return True
    except Exception:
        return False

ABERTA = "() => { const o = document.getElementById('ovApresentacao'); return !!o && getComputedStyle(o).display === 'flex'; }"
FECHADA = "() => { const o = document.getElementById('ovApresentacao'); return !o || getComputedStyle(o).display === 'none'; }"
PRONTAS = "(n) => { const i = [...document.querySelectorAll('#aprImagens img')]; return i.length === (n || 5) && i.every(x => x.complete && x.naturalWidth > 0) && /^Pronto/.test(document.getElementById('aprStatus').textContent); }"

def escolher(p, texto, nome, objetivo):
    p.fill('#busca', '')
    p.type('#busca', texto)
    p.wait_for_selector('#sugestoes button', timeout=3000)
    p.locator('#sugestoes button', has_text=nome).first.click()
    p.wait_for_function("n => document.querySelector('#escolhida h3') && document.querySelector('#escolhida h3').textContent === n", arg=nome, timeout=5000)
    p.wait_for_selector('#pergunta:not([hidden])', timeout=5000)
    if p.locator('#pergunta .ct-opcao').count():
        p.click(f'#pergunta .ct-opcao[data-objetivo="{objetivo}"]')
        p.wait_for_selector('#trocarObjetivo', timeout=3000)

def main():
    from playwright.sync_api import sync_playwright
    montar_site()
    srv, porta = servir(); base = f'http://127.0.0.1:{porta}/'
    erros = []
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        cx = b.new_context(viewport={'width': 1440, 'height': 900}, accept_downloads=True)
        cx.route('**/cdnjs.cloudflare.com/**', lambda r: r.fulfill(status=200, content_type='application/javascript', body=''))
        p = cx.new_page()
        p.on('pageerror', lambda e: erros.append(str(e)))
        p.add_init_script(TOUR); p.add_init_script(SEMEAR); p.add_init_script(JSPDF)
        p.clock.set_fixed_time('2026-11-29T09:30:00')
        txt = lambda sel: p.inner_text(sel).replace('\xa0', ' ')

        print('1. Sem resultado, sem o botão')
        p.goto(base + 'fiscal-comparativo.html')
        p.wait_for_selector('#busca', timeout=8000)
        escolher(p, 'sem numeros', 'EMPRESA SEM NUMEROS LTDA', 'todos')
        ok(espera(p, "() => /Informe a receita/.test(document.getElementById('resultado').textContent)"), 'a empresa sem a receita: a tela pede a receita')
        ok(p.get_attribute('#btnApresentacao', 'hidden') is not None and not p.is_visible('#btnApresentacao'), 'e o botão da apresentação não aparece')

        print('2. O estudo provisório: a janela')
        escolher(p, 'inventad', 'COMÉRCIO INVENTADO ME', 'todos')
        p.wait_for_selector('#resultado table.ct', timeout=5000)
        ok(p.is_visible('#btnApresentacao') and 'Apresentação pro cliente' in txt('#btnApresentacao'), 'com o resultado, o botão "Apresentação pro cliente" no alto do resultado')
        ok(p.locator('.ct-frase .ct-prov-tag').count() == 1, 'o resultado está provisório (sem a folha)')
        p.click('#btnApresentacao')
        ok(espera(p, ABERTA), 'a janela abre')
        ok(espera(p, PRONTAS, 20000), 'as cinco imagens ficam prontas')
        tam = p.evaluate("() => [...document.querySelectorAll('#aprImagens img')].map(i => [i.naturalWidth, i.naturalHeight])")
        ok(len(tam) == 5 and all(w == 1080 for w, h in tam) and len({h for w, h in tam}) == 1 and 1300 <= tam[0][1] <= 1600,
           'todas com 1080 px de largura e a mesma altura, de 1300 a 1600 → ' + str(tam))
        legendas = p.evaluate("() => [...document.querySelectorAll('#aprImagens figcaption > span')].map(s => s.textContent)")
        ok(legendas == ['1 · a resposta', '2 · o ano a ano', '3 · para onde vai o imposto', '4 · o que decide', '5 · os próximos passos'], 'as legendas, na ordem de mandar → ' + str(legendas))
        aviso = txt('#aprPrelim') if p.is_visible('#aprPrelim') else ''
        ok(aviso.startswith('O estudo ainda é provisório.') and 'a folha e o pró-labore' in aviso, 'o aviso do estudo provisório, com o que ainda pode virar o resultado → ' + aviso)
        ok(p.input_value('#aprEmpresa') == 'LOJA INVENTADA' and p.input_value('#aprCliente') == '', 'a empresa pelo nome fantasia; o cliente em branco')
        msg = p.input_value('#aprMsg')
        ok(msg.startswith('Oi! Tudo bem? Aqui é o Samuel, da Macedo & Reis Contabilidade.') and 'Segue o estudo tributário da LOJA INVENTADA' in msg,
           'a mensagem: quem manda e a empresa → ' + msg.split('\n')[0])
        ok('Em 2027, o que custa menos é seguir no Simples Nacional' in msg and 'Nas 5 imagens:' in msg and 'É um estudo preliminar' in msg,
           'a mensagem: o regime, as imagens e o aviso do estudo preliminar')
        ok(p.is_visible('#aprPdf') and txt('#aprPdf') == 'Baixar em PDF', 'o botão "Baixar em PDF" ao lado do "Baixar todas"')

        print('3. O cliente muda só a mensagem; a empresa refaz as imagens')
        src = p.get_attribute('#aprImg1', 'src')
        p.fill('#aprCliente', 'Maria Souza')
        ok(espera(p, "() => document.getElementById('aprMsg').value.startsWith('Oi, Maria! Tudo bem?')"), 'o cliente: a mensagem fala com ele pelo primeiro nome')
        p.wait_for_timeout(700)
        ok(p.get_attribute('#aprImg1', 'src') == src, 'as imagens ficam as mesmas')
        p.fill('#aprEmpresa', '<img src=x onerror="window.__pego=1">Loja')
        ok(espera(p, "s => document.getElementById('aprImg1') && document.getElementById('aprImg1').getAttribute('src') !== s && /^Pronto/.test(document.getElementById('aprStatus').textContent)", 15000, src),
           'a empresa refaz as imagens')
        ok(p.evaluate('() => window.__pego') is None and p.locator('#ovApresentacao img[src="x"]').count() == 0, 'o nome com <img onerror> não roda nada')
        ok('Segue o estudo tributário da <img src=x onerror="window.__pego=1">Loja' in p.input_value('#aprMsg'), 'e entra na mensagem como texto')
        p.fill('#aprEmpresa', 'Loja Inventada')
        ok(espera(p, "() => document.getElementById('aprMsg').value.includes('da Loja Inventada,') && /^Pronto/.test(document.getElementById('aprStatus').textContent)", 15000), 'outro nome, as imagens de novo')

        print('4. Baixar a imagem e o PDF')
        with p.expect_download() as d:
            p.click('[data-apr-baixar="0"]')
        ok(d.value.suggested_filename == 'Estudo tributário - Loja Inventada (1 de 5).png', 'a imagem: o nome com a empresa → ' + d.value.suggested_filename)
        with p.expect_download() as d:
            p.click('#aprPdf')
        ok(d.value.suggested_filename == 'Estudo tributário - Loja Inventada.pdf', 'o PDF: o nome com a empresa → ' + d.value.suggested_filename)
        pdf = p.evaluate('() => window.__pdf')
        alt = tam[0][1] * 595.28 / 1080
        ok(pdf and pdf['unidade'] == 'pt' and len(pdf['paginas']) == 5 and all(abs(x['fmt'][0] - 595.28) < 0.01 and abs(x['fmt'][1] - alt) < 0.02 and x['ori'] == 'portrait' for x in pdf['paginas']),
           'uma página por imagem, da largura do A4 e na altura da imagem, em pé → ' + json.dumps(pdf and pdf['paginas'][0]))
        ok(len(pdf['imagens']) == 5 and all(m['largura'] == 1080 and m['tipo'] == 'PNG' and m['x'] == 0 and m['y'] == 0 for m in pdf['imagens']), 'cada imagem na página inteira, em PNG')
        ok(pdf['props'] and pdf['props']['title'] == 'Estudo tributário - Loja Inventada', 'o título do PDF')
        ok(espera(p, "() => document.getElementById('aprStatus').textContent === 'PDF baixado: as 5 imagens, uma por página.'"), 'o aviso do PDF baixado')
        p.evaluate('() => { window.__pdfFalha = true; }')
        p.click('#aprPdf')
        ok(espera(p, "() => /Não deu pra montar o PDF agora/.test(document.getElementById('aprStatus').textContent)") and not p.is_disabled('#aprPdf'),
           'o PDF que não monta avisa, e o botão volta')
        p.evaluate('() => { window.__pdfFalha = false; }')

        print('5. Esc fecha')
        p.keyboard.press('Escape')
        ok(espera(p, FECHADA), 'Esc fecha a janela')
        ok(p.evaluate("() => document.activeElement && document.activeElement.id") == 'btnApresentacao', 'e o foco volta pro botão')

        print('6. O estudo pronto: o botão no veredito, sem o aviso')
        p.fill('#f_folha', '120000'); p.fill('#f_proLabore', '36000')
        p.wait_for_timeout(600)
        conferidos = 0
        for fase, missao in ((0, 'vedacoes'), (0, 'limite'), (2, 'crescimento')):
            p.click(f'#trilha button[data-fase="{fase}"]')
            bt = p.locator(f'#fase .ct-m[data-id="{missao}"][data-estado="aberta"] [data-conferir]')
            if bt.count():
                bt.first.click(); conferidos += 1
                p.wait_for_timeout(400)
        ok(espera(p, "() => document.getElementById('placar').dataset.pronto === 'sim'"), f'a folha e as missões conferidas ({conferidos}): "Pronto pra apresentar"')
        p.click('#trilha button[data-fase="3"]')
        ok(p.locator('#fase [data-apresentacao]').count() == 1 and p.locator('#fase [data-ver-resultado]').count() == 1, 'no veredito, o "Ver o resultado" e a "Apresentação pro cliente"')
        p.click('#fase [data-apresentacao]')
        ok(espera(p, ABERTA) and espera(p, PRONTAS, 20000), 'a janela abre pelo veredito')
        ok(not p.is_visible('#aprPrelim'), 'sem o aviso do estudo provisório')
        msg = p.input_value('#aprMsg')
        ok('preliminar' not in msg and 'Em 2027, o que custa menos é seguir no Simples Nacional' in msg, 'a mensagem sem o "preliminar"')
        p.click('#aprFechar')
        ok(espera(p, FECHADA), 'o × fecha')

        print('7. Duas empresas juntas')
        escolher(p, 'padaria', 'PADARIA INVENTADA LTDA', 'todos')
        p.wait_for_selector('#resultado table.ct', timeout=5000)
        p.click('#btnApresentacao')
        ok(espera(p, ABERTA) and espera(p, PRONTAS, 20000), 'a janela abre com as cinco imagens da padaria')
        ok(p.evaluate("() => document.getElementById('aprJuntar').open") and 'CONFEITARIA INVENTADA dos mesmos sócios' in txt('#aprOutras') and 'QUITANDA SEM NUMEROS LTDA dos mesmos sócios' in txt('#aprOutras') and 'PADARIA' not in txt('#aprOutras'),
           'as outras duas da mesma sócia na lista, sem a do estudo aberto → ' + ' | '.join(txt('#aprOutras').split('\n')))
        p.check('[data-apr-outra="c7"]')
        ok(espera(p, PRONTAS, 20000, 6), 'marcada a confeitaria, seis imagens')
        ok('dos mesmos sócios · estudo gravado em 20/11/2026' in txt('#aprOutras'), 'a lista diz de onde veio o estudo dela')
        legendas = p.evaluate("() => [...document.querySelectorAll('#aprImagens figcaption > span')].map(s => s.textContent)")
        ok(legendas[:3] == ['1 · a resposta', '2 · cada empresa', '3 · o ano a ano'] and len(legendas) == 6, 'as legendas, com a "cada empresa" → ' + str(legendas))
        tam = p.evaluate("() => [...document.querySelectorAll('#aprImagens img')].map(i => [i.naturalWidth, i.naturalHeight])")
        ok(all(w == 1080 for w, h in tam) and len({h for w, h in tam}) == 1 and 1300 <= tam[0][1] <= 1600, 'todas do mesmo tamanho → ' + str(tam[0]))
        ok(p.input_value('#aprEmpresa') == 'PADARIA INVENTADA e CONFEITARIA INVENTADA', 'o nome das imagens junta as duas')
        msg = p.input_value('#aprMsg')
        ok('Segue o estudo tributário das duas empresas (PADARIA INVENTADA e CONFEITARIA INVENTADA)' in msg and 'seguir no Simples Nacional nas duas empresas.' in msg and 'Nas 6 imagens:' in msg and 'cada empresa' in msg,
           'a mensagem das duas → ' + msg.split('\n')[4][:120])
        ok('Os estudos de PADARIA INVENTADA e CONFEITARIA INVENTADA ainda são provisórios.' in txt('#aprPrelim'), 'o aviso diz de quem é o estudo provisório → ' + txt('#aprPrelim')[:110])
        ok('Confira as compras. Elas dão 85% do faturamento de CONFEITARIA INVENTADA.' in txt('#aprPrelim'), 'as compras acima de 80% do faturamento, com de quem é → ' + txt('#aprPrelim')[-230:])
        with p.expect_download() as d:
            p.click('#aprPdf')
        ok(d.value.suggested_filename == 'Estudo tributário - PADARIA INVENTADA e CONFEITARIA INVENTADA.pdf' and len(p.evaluate('() => window.__pdf.imagens')) == 6, 'o PDF com as seis → ' + d.value.suggested_filename)
        p.locator('[data-apr-outra="c8"]').click()
        ok(espera(p, "() => /sem o resultado do estudo: abra a empresa no Comparativo/.test(document.getElementById('aprOutras').textContent)") and not p.is_checked('[data-apr-outra="c8"]')
           and p.locator('#aprImagens img').count() == 6, 'a empresa sem os números não entra, e a lista diz por quê')
        p.fill('#aprEmpresa', 'Grupo Inventado')
        ok(espera(p, "() => document.getElementById('aprMsg').value.includes('das duas empresas (Grupo Inventado)') && /^Pronto/.test(document.getElementById('aprStatus').textContent)", 15000), 'o nome do grupo escrito à mão vai pras imagens e pra mensagem')
        p.uncheck('[data-apr-outra="c7"]')
        ok(espera(p, PRONTAS, 20000, 5) and p.input_value('#aprEmpresa') == 'Grupo Inventado', 'desmarcada, volta às cinco; o nome escrito à mão fica')
        p.fill('#aprBusca', 'mercado inv')
        p.wait_for_selector('#aprJuntar [role="option"]', timeout=5000)
        p.locator('#aprJuntar [role="option"]', has_text='MERCADO INVENTADO').first.click()
        ok(espera(p, PRONTAS, 20000, 6) and p.is_checked('[data-apr-outra="c9"]') and 'MERCADO INVENTADO LTDA do cadastro · sem estudo gravado' in txt('#aprOutras') and p.input_value('#aprBusca') == '',
           'a busca do cadastro junta outra empresa, com o aviso de que ela não tem estudo gravado → ' + ' | '.join(txt('#aprOutras').split('\n')))
        p.fill('#aprBusca', 'padaria')
        p.wait_for_selector('#aprJuntar [role="option"]', timeout=5000)
        p.locator('#aprJuntar [role="option"]', has_text='PADARIA INVENTADA').first.click()
        ok('Essa é a empresa do estudo aberto' in txt('#aprStatus') and p.locator('[data-apr-outra="c6"]').count() == 0, 'a do próprio estudo não entra de novo')
        p.click('#aprFechar')
        ok(espera(p, FECHADA), 'o × fecha')

        ok(not erros, 'nenhum erro de JavaScript' + (': ' + ' | '.join(erros[:3]) if erros else ''))
        b.close()
    srv.shutdown()
    print('\n' + ('tudo certo' if not falhas else f'{falhas} falha(s)'))
    sys.exit(1 if falhas else 0)

if __name__ == '__main__':
    main()
