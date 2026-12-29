"""
O Comparativo da empresa excluída do Simples (29/12/2026, o caso que a Thalia trouxe, pelo Samuel: "o sentido do
comparativo é mostrar a ela como vai ser a situação ano que vem, e não mostrar qual regime é melhor") — sem login e sem banco
(o mock do conferir.py, com os dados semeados só neste teste; nomes e números inventados). O relógio fica parado em
29/12/2026. O jsPDF é um dublê, que guarda as páginas.

    python tests/harness/comparativo-como-fica.py [--fotos]

Confere:
  1. a tela da empresa do Simples: a caixa "A empresa foi excluída do Simples", com o que a Receita mostra (o último período
     do Simples no relatório de situação fiscal), sem marcar sozinha;
  2. na janela da apresentação, a mesma caixa: marcada, as cinco imagens são as de como fica (1080 px, a mesma altura, até
     1600), a mensagem diz quanto a média muda e não recomenda regime, o PDF com o nome e o título dela;
  3. a tela por trás já mudou: a frase de como fica, a tabela com o "não é opção" e o "se voltar", sem "mais barato", os
     prazos com a volta e sem a saída; o estudo gravado com a marca;
  4. "Recomeçar com os números do sistema" mantém a marca, e a empresa aberta de novo volta com ela;
  5. desmarcar na tela volta ao estudo de sempre, e a marca sai do gravado; trocar o regime de hoje tira a caixa;
  6. o Presumido × Real com a marca: a escolha é a dos dois, com o que ela paga hoje na frase;
  7. juntar com outra empresa: a apresentação das duas diz quem foi excluída e não manda comunicar a saída dela;
  8. a empresa que a Receita mostra no Simples não tem o aviso; a do Presumido não tem a caixa, nem na janela; a leitura do
     relatório que falha não diz nada;
  9. a 390 px, a tela não rola de lado com a caixa;
 10. o que muda o valor: o ICMS das vendas no padrão, com as compras quase todas com ICMS-ST no Domínio, deixa o estudo
     provisório ("Falta conferir"), com quanto ele mexe no ano e o caminho até o campo; conferido, o estudo fica pronto; e as
     vendas com ICMS-ST preenchidas também resolvem;
e nenhum erro de JavaScript. Termina com código 1 se alguma checagem falhar.
Pré-requisito: pip install playwright e python -m playwright install chromium
"""
import sys, pathlib, json
sys.dont_write_bytecode = True
try: sys.stdout.reconfigure(encoding='utf-8')
except Exception: pass
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from conferir import montar_site, servir, RAIZ

FOTOS = '--fotos' in sys.argv
ESTUDO = { 'objetivo': 'simples_presumido', 'regimeAtual': 'simples', 'atividades': [{ 'tipo': 'comercio', 'receita': 420000 }, { 'tipo': 'servico', 'receita': 60000 }],
  'compras': 180000, 'folha': 72000, 'proLabore': 19500, 'crescimentoReceita': 10, 'crescimentoFolha': 5 }
EMPRESAS = [
  { 'id': 'x1', 'nome_principal': 'OFICINA INVENTADA LTDA', 'nome_fantasia': 'OFICINA INVENTADA', 'documento': '11111111000111', 'status': 'ativo', 'regime_tributario': 'Simples Nacional', 'cnae_principal': '4789-0/99', 'cidade': 'Igrejinha', 'uf': 'RS' },
  { 'id': 'x2', 'nome_principal': 'PAPELARIA INVENTADA LTDA', 'nome_fantasia': 'PAPELARIA INVENTADA', 'documento': '22222222000122', 'status': 'ativo', 'regime_tributario': 'Simples Nacional', 'cnae_principal': '4761-0/03', 'cidade': 'Igrejinha', 'uf': 'RS' },
  { 'id': 'x3', 'nome_principal': 'DISTRIBUIDORA INVENTADA LTDA', 'nome_fantasia': None, 'documento': '33333333000133', 'status': 'ativo', 'regime_tributario': 'Lucro Presumido', 'cnae_principal': '4639-7/01', 'cidade': 'Igrejinha', 'uf': 'RS' },
  { 'id': 'x4', 'nome_principal': 'LOJA INVENTADA LTDA', 'nome_fantasia': 'LOJA INVENTADA', 'documento': '44444444000144', 'status': 'ativo', 'regime_tributario': 'Simples Nacional', 'cnae_principal': '4789-0/99', 'cidade': 'Igrejinha', 'uf': 'RS' }]
def estudo(i, cli, entrada, digitados=('crescimentoReceita',), conferencia=None): return { 'id': i, 'cliente_id': cli, 'nome': None, 'atualizado_em': '2026-12-28T12:00:00Z', 'atualizado_por': 'fiscal@macedoereis.com.br', 'resultado': {},
  'entrada': { 'v': 1, 'metodo': 2, 'origens': { k: { 'fonte': 'digitado', 'texto': 'digitado aqui' } for k in digitados }, 'conferencia': conferencia, 'entrada': entrada } }
DADOS = { 'clientes': EMPRESAS,
  'comparativos': [estudo('e1', 'x1', ESTUDO), estudo('e2', 'x2', { **ESTUDO, 'atividades': [{ 'tipo': 'comercio', 'receita': 600000 }] }),
    estudo('e3', 'x3', { **ESTUDO, 'objetivo': 'presumido_real', 'regimeAtual': 'presumido', 'atividades': [{ 'tipo': 'comercio', 'receita': 900000 }] }),
    # a loja, já marcada, com os números da empresa digitados: só o ICMS das vendas ficou no padrão
    estudo('e4', 'x4', { **ESTUDO, 'semSimples': 2027 }, ['atividades.0.receita', 'atividades.1.receita', 'folha', 'proLabore', 'compras', 'crescimentoReceita'], { 'competencia': '2026-11', 'aliquota': 6.86 })],
  # nove décimos das compras da loja vieram com ICMS-ST (o CFOP, pela ponte do Domínio)
  'dominio_mensal': [{ 'codigo': 904, 'cliente_id': 'x4', 'competencia': '2026-%02d' % m, 'compras': 15000, 'compras_st': 13500 } for m in range(11, 0, -1)],
  # a mais nova primeiro, como o banco de verdade devolve (o falso não ordena)
  'receita_debitos': [
    { 'cliente_id': 'x1', 'relatorio_em': '2026-12-07', 'situacao': 'ok', 'simples': [{ 'de': '2024-01-01', 'ate': '2026-12-31' }], 'dados': {} },
    { 'cliente_id': 'x1', 'relatorio_em': '2026-11-05', 'situacao': 'ok', 'simples': [{ 'de': '2024-01-01', 'ate': None }], 'dados': {} },
    { 'cliente_id': 'x2', 'relatorio_em': '2026-12-07', 'situacao': 'ok', 'simples': [{ 'de': '2020-01-01', 'ate': None }], 'dados': {} }] }
SEMEAR = """
(() => {
  let db;
  const D = %s;
  Object.defineProperty(window, '__mockDb', { configurable: true, get() { return db; }, set(v) {
    db = v;
    v.clientes = D.clientes; v.comparativos = D.comparativos; v.receita_debitos = D.receita_debitos;
    v.dominio_mensal = [...(v.dominio_mensal || []).filter(r => r.cliente_id !== 'x4'), ...D.dominio_mensal];
    // a oficina e a papelaria têm a mesma sócia
    v.socios = ['x1', 'x2'].map((c, i) => ({ id: 's' + i, cliente_id: c, nome: 'SÓCIA INVENTADA', cpf: '11111111111', participacao_percentual: 100, eh_administrador: true }));
    v.carteira_info = D.clientes.map(c => ({ cliente_id: c.id, saida: null }));
    v.rt_parametros = [{ chave: 'aliq_ref_2027', valor: { cbs: 10.5, cbs_aplicada: 10.4, ibs: 0.1 } }];
    if (window.__semRelatorio) window.__mockErroTabela = { receita_debitos: { message: 'a leitura falhou' } };
  } });
})();
""" % json.dumps(DADOS, ensure_ascii=False)
TOUR = "(() => { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).startsWith('mr_tour_') ? 'ok' : g.call(this, k); }; })()"
JSPDF = """
window.jspdf = { jsPDF: class {
  constructor(o) { window.__pdf = { paginas: 1, imagens: 0, props: null }; }
  addPage() { window.__pdf.paginas++; }
  addImage() { window.__pdf.imagens++; }
  setProperties(p) { window.__pdf.props = p; }
  output() { return new Blob(['%PDF-1.3 teste'], { type: 'application/pdf' }); }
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
LEGENDAS = "() => [...document.querySelectorAll('#aprImagens figcaption > span')].map(s => s.textContent)"
COMO_FICA = ['1 · como ficam os impostos', '2 · os impostos um por um', '3 · o que muda na rotina', '4 · o ano a ano', '5 · os próximos passos']
GRAVADO = "id => { const r = (window.__mockDb.comparativos || []).find(x => x.cliente_id === id); return r ? { marca: r.entrada.entrada.semSimples ?? null, resultado: r.resultado } : null; }"

def main():
    from playwright.sync_api import sync_playwright
    montar_site()
    srv, porta = servir(); base = f'http://127.0.0.1:{porta}/'
    fotos = RAIZ / '.harness' / 'fotos'
    erros = []
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        def pagina(semear=SEMEAR, antes=None, largura=1440, altura=900):
            cx = b.new_context(viewport={'width': largura, 'height': altura}, accept_downloads=True)
            cx.route('**/cdnjs.cloudflare.com/**', lambda r: r.fulfill(status=200, content_type='application/javascript', body=''))
            p = cx.new_page()
            p.on('pageerror', lambda e: erros.append(str(e)))
            p.on('dialog', lambda d: d.accept())
            if antes: p.add_init_script(antes)
            p.add_init_script(TOUR); p.add_init_script(semear); p.add_init_script(JSPDF)
            p.clock.set_fixed_time('2026-12-29T11:30:00')
            return cx, p
        def abrir(p, cli, nome):
            p.goto(base + 'fiscal-comparativo.html?cliente=' + cli)
            p.wait_for_function("n => document.querySelector('#escolhida h3') && document.querySelector('#escolhida h3').textContent === n", arg=nome, timeout=9000)
            p.wait_for_selector('#resultado table.ct', timeout=6000)
        def foto(p, nome, alvo=None):
            if not FOTOS: return
            fotos.mkdir(parents=True, exist_ok=True)
            (p.locator(alvo) if alvo else p).screenshot(path=str(fotos / f'como-fica-{nome}.png'), **({} if alvo else {'full_page': True}))

        cx, p = pagina()
        txt = lambda sel: p.inner_text(sel).replace('\xa0', ' ')

        print('1. A caixa na tela, com o que a Receita mostra')
        abrir(p, 'x1', 'OFICINA INVENTADA LTDA')
        ok(txt('#foraDoSimples label') == 'A empresa foi excluída do Simples: em 2027 ele não é opção' and not p.is_checked('#semSimples'), 'a caixa, sem marcar sozinha → ' + txt('#foraDoSimples label'))
        ok(espera(p, "() => /^A Receita mostra o Simples dela só até 31\\/12\\/2026, no relatório de 07\\/12\\/2026\\./.test(document.getElementById('semSimplesTxt').textContent)")
           and 'ct-alerta' in (p.get_attribute('#semSimplesTxt', 'class') or ''), 'o que a Receita mostra, do relatório mais novo, em amarelo → ' + txt('#semSimplesTxt'))
        frase = txt('.ct-frase')
        ok('Em 2027, o Simples Nacional sai mais barato' in frase, 'sem a marca, o resultado de sempre → ' + frase[:90])
        foto(p, 'tela-antes')

        print('2. A mesma caixa na janela da apresentação')
        p.click('#btnApresentacao')
        ok(espera(p, ABERTA) and espera(p, PRONTAS, 20000), 'a janela abre com as cinco imagens do estudo')
        ok(p.is_visible('#aprFora') and not p.is_checked('#aprFora') and txt('#aprForaT') == 'A empresa foi excluída do Simples: em 2027 ele não é opção'
           and 'A Receita mostra o Simples dela só até 31/12/2026' in txt('#aprForaD'), 'a caixa e o aviso da Receita → ' + txt('#aprForaD'))
        ok('seguir no Simples Nacional' in p.input_value('#aprMsg'), 'sem a marca, a mensagem recomenda seguir no Simples (o caso que a Thalia trouxe)')
        p.check('#aprFora')
        ok(espera(p, "l => JSON.stringify([...document.querySelectorAll('#aprImagens figcaption > span')].map(s => s.textContent)) === JSON.stringify(l) && /^Pronto/.test(document.getElementById('aprStatus').textContent)", 20000, COMO_FICA),
           'marcada, as cinco imagens são as de como fica → ' + str(p.evaluate(LEGENDAS)))
        tam = p.evaluate("() => [...document.querySelectorAll('#aprImagens img')].map(i => [i.naturalWidth, i.naturalHeight])")
        ok(len(tam) == 5 and len({tuple(t) for t in tam}) == 1 and 1000 <= tam[0][0] <= 1080 and 1300 <= tam[0][1] <= 1600, 'todas do mesmo tamanho, até 1600 de altura → ' + str(tam[0]))
        msg = p.input_value('#aprMsg').replace('\xa0', ' ')
        ok('Segue o estudo de como ficam os impostos da OFICINA INVENTADA em 2027' in msg and 'Como a empresa foi excluída do Simples Nacional, a partir de janeiro ela paga pelo Lucro Presumido: a média vai de R$ ' in msg
           and 'pedir a volta ao Simples de 01 a 30/09/2027' in msg, 'a mensagem: como fica e a volta → ' + msg.split('\n')[4][:150])
        ok(not any(x in msg.lower() for x in ('recomend', 'mais barato', 'custa menos', 'melhor', 'econom')), 'e nenhuma recomendação de regime')
        ok(txt('#aprForaD') == 'As imagens mostram como ficam os impostos fora dele, sem dizer qual regime é melhor.', 'a caixa diz o que as imagens mostram')
        with p.expect_download() as d:
            p.click('[data-apr-baixar="1"]')
        ok(d.value.suggested_filename == 'Impostos em 2027 - OFICINA INVENTADA (2 de 5).png', 'a imagem baixada → ' + d.value.suggested_filename)
        with p.expect_download() as d:
            p.click('#aprPdf')
        pdf = p.evaluate('() => window.__pdf')
        ok(d.value.suggested_filename == 'Impostos em 2027 - OFICINA INVENTADA.pdf' and pdf['imagens'] == 5 and pdf['props']['title'] == 'Como ficam os impostos em 2027 - OFICINA INVENTADA', 'o PDF, com o nome e o título → ' + pdf['props']['title'])
        foto(p, 'janela')
        p.keyboard.press('Escape')
        ok(espera(p, FECHADA), 'Esc fecha')

        print('3. A tela por trás e o estudo gravado')
        ok(p.is_checked('#semSimples') and 'O estudo e a apresentação mostram como ficam os impostos fora dele' in txt('#semSimplesTxt') and 'ct-alerta' not in (p.get_attribute('#semSimplesTxt', 'class') or ''), 'a caixa da tela acompanha')
        frase = txt('.ct-frase')
        ok('Em 2027, fora do Simples, a empresa fica no Lucro Presumido: R$ ' in frase and 'Hoje, no Simples, são R$ ' in frase and 'mais barato' not in frase, 'a frase de como fica → ' + frase)
        linha = p.evaluate("() => [...document.querySelectorAll('#resultado table.ct:not(.ct-mini) tr')].find(t => /^Simples Nacional/.test(t.textContent)).innerText.replace(/\\u00a0/g, ' ')")
        ok('não é opção' in linha and 'se voltar: R$ ' in linha and 'fora do limite' not in linha, 'na tabela, o Simples: hoje, "não é opção" e "se voltar" → ' + ' | '.join(linha.split('\t')).replace('\n', ' '))
        ok(p.locator('#resultado .ct-tag').count() == 0, 'e nenhum "mais barato"')
        prazos = txt('.ct-prazos')
        ok('Voltar ao Simples em 2028' in prazos and '01 a 30/09/2027' in prazos and 'Sair do Simples' not in prazos, 'os prazos: a volta, sem a saída')
        ok(p.locator('#f_porFora').count() == 0, 'a opção por fora do Simples sai do formulário')
        trilha = p.eval_on_selector_all('#trilha .ct-tr-t', 'e => e.map(x => x.textContent)')
        ok(trilha == ['A receita e o Simples', 'Os números da empresa', 'As premissas', 'Como fica'], 'as fases → ' + str(trilha))
        ok(espera(p, "id => { const r = window.__mockDb.comparativos.find(x => x.cliente_id === id); return r && r.entrada.entrada.semSimples === 2027; }", 6000, 'x1'), 'a marca fica no estudo gravado')
        g = p.evaluate(GRAVADO, 'x1')
        ok(g['resultado']['semSimples'] == 2027 and g['resultado']['melhor'] == 'presumido' and g['resultado']['totais']['2027']['simples'] is None, 'e no resumo dele: ' + json.dumps({k: g['resultado'][k] for k in ('melhor', 'semSimples', 'regimes')}))
        foto(p, 'tela-depois')

        print('4. Recomeçar e abrir de novo')
        p.click('#recomecar')
        p.wait_for_timeout(700)
        ok(p.is_checked('#semSimples') and p.evaluate("() => document.getElementById('objetivoAtual').textContent") == 'Simples × Presumido', 'o "Recomeçar com os números do sistema" mantém a marca e o comparativo')

        print('5. Desmarcar volta ao estudo de sempre')
        cx.close(); cx, p = pagina(SEMEAR.replace('v.comparativos = D.comparativos;', "D.comparativos[0].entrada.entrada.semSimples = 2027; v.comparativos = D.comparativos;"))
        abrir(p, 'x1', 'OFICINA INVENTADA LTDA')
        ok(p.is_checked('#semSimples') and 'a empresa fica no Lucro Presumido' in txt('.ct-frase'), 'o estudo gravado com a marca abre com ela')
        p.uncheck('#semSimples')
        ok(espera(p, "() => /o Simples Nacional sai mais barato/.test(document.querySelector('.ct-frase').textContent)") and p.evaluate("() => document.activeElement && document.activeElement.id") == 'semSimples', 'desmarcada, o resultado de sempre, com o foco na caixa')
        ok(p.locator('#f_porFora').count() == 1 and 'Sair do Simples' in txt('.ct-prazos'), 'e a opção por fora e a saída do Simples voltam')
        ok(espera(p, "id => { const r = window.__mockDb.comparativos.find(x => x.cliente_id === id); return r && !('semSimples' in r.entrada.entrada) && !('semSimples' in r.resultado); }", 6000, 'x1'), 'a marca sai do gravado')

        p.check('#semSimples')
        ok(espera(p, "() => /fora do Simples, a empresa fica no/.test(document.querySelector('.ct-frase').textContent)"), 'marcada de novo')
        p.select_option('#regimeAtual', 'presumido')
        ok(espera(p, "() => !document.getElementById('foraDoSimples') && !/fora do Simples/.test(document.querySelector('.ct-frase').textContent)"), 'com o regime de hoje no Presumido, a caixa sai e o estudo é o de sempre → ' + txt('.ct-frase')[:80])
        p.select_option('#regimeAtual', 'simples')
        ok(espera(p, "() => { const c = document.getElementById('semSimples'); return !!c && c.checked && /fora do Simples/.test(document.querySelector('.ct-frase').textContent); }"), 'de volta ao Simples, a marca segue')
        p.uncheck('#semSimples'); p.wait_for_timeout(300)

        print('6. O Presumido × Real com a marca')
        p.click('#trocarObjetivo'); p.click('#pergunta .ct-opcao[data-objetivo="presumido_real"]')
        p.wait_for_selector('#semSimples', timeout=4000)
        p.check('#semSimples')
        ok(espera(p, "() => /fora do Simples, a empresa fica no Lucro/.test(document.querySelector('.ct-frase').textContent)"), 'a marca também vale nele')
        frase = txt('.ct-frase')
        ok('É o mais barato dos dois que ela pode ter' in frase and 'Hoje, no Simples, são R$ ' in frase, 'a escolha é a dos dois, com o que ela paga hoje → ' + frase[-190:])
        ok(p.evaluate("() => ![...document.querySelectorAll('#resultado table.ct:not(.ct-mini) td:first-child')].some(t => /^Simples/.test(t.textContent))") and p.locator('#resultado .ct-tag').count() == 2, 'a tabela só com os dois, e o mais barato de 2027 e de 2028')

        print('7. Duas empresas juntas, uma delas excluída')
        p.click('#trocarObjetivo'); p.click('#pergunta .ct-opcao[data-objetivo="simples_presumido"]')
        p.wait_for_selector('#semSimples', timeout=4000)
        ok(p.is_checked('#semSimples'), 'a marca fica ao trocar o comparativo')
        p.click('#btnApresentacao')
        ok(espera(p, ABERTA) and espera(p, PRONTAS, 20000) and p.evaluate(LEGENDAS) == COMO_FICA, 'a janela abre já com as imagens de como fica')
        p.check('[data-apr-outra="x2"]')
        ok(espera(p, PRONTAS, 20000, 6), 'com a papelaria, as seis imagens das duas')
        msg = p.input_value('#aprMsg').replace('\xa0', ' ')
        ok('OFICINA INVENTADA foi excluída do Simples Nacional: em 2027, ele não é opção pra ela.' in msg and 'comunicar a saída' not in msg.lower(), 'a mensagem diz quem foi excluída → ' + ' / '.join(l for l in msg.split('\n') if 'excluída' in l)[:330])
        foto(p, 'janela-duas')
        p.click('#aprFechar')

        print('8. Sem o aviso, sem a caixa e a leitura que falha')
        cx.close(); cx, p = pagina()
        abrir(p, 'x2', 'PAPELARIA INVENTADA LTDA'); p.wait_for_timeout(500)
        ok(txt('#semSimplesTxt').startswith('Marque nesse caso:') and 'ct-alerta' not in (p.get_attribute('#semSimplesTxt', 'class') or ''), 'a que segue no Simples, pela Receita: a caixa sem aviso → ' + txt('#semSimplesTxt'))
        abrir(p, 'x3', 'DISTRIBUIDORA INVENTADA LTDA'); p.wait_for_timeout(300)
        ok(p.locator('#foraDoSimples').count() == 0, 'a do Presumido não tem a caixa')
        p.click('#btnApresentacao')
        ok(espera(p, ABERTA) and espera(p, PRONTAS, 20000) and not p.is_visible('#aprForaW'), 'nem na janela')
        cx.close(); cx, p = pagina(antes='window.__semRelatorio = true;')
        abrir(p, 'x1', 'OFICINA INVENTADA LTDA'); p.wait_for_timeout(500)
        ok(txt('#semSimplesTxt').startswith('Marque nesse caso:') and p.is_visible('.ct-frase'), 'a leitura do relatório que falha não diz nada, e o estudo abre')

        print('9. No celular')
        cx.close(); cx, p = pagina(largura=390, altura=800)
        abrir(p, 'x1', 'OFICINA INVENTADA LTDA')
        p.check('#semSimples'); p.wait_for_timeout(500)
        ok(p.evaluate('() => document.documentElement.scrollWidth <= innerWidth'), 'a 390 px, a tela não rola de lado')
        foto(p, 'celular')

        print('10. O que muda o valor')
        cx.close(); cx, p = pagina()
        abrir(p, 'x4', 'LOJA INVENTADA LTDA')
        ICMS = '#fase li[data-id="numero:atividades.0.aliqIcms"]'
        ok(espera(p, "s => { const l = document.querySelector(s); return !!l && /das compras de mercadoria vêm com ICMS-ST/.test(l.textContent); }", 6000, ICMS), 'a missão do ICMS das vendas, com o que o Domínio mostra das compras')
        m = txt(ICMS)
        ok('Está no padrão (17%): com 12%, o ano fica em R$ ' in m and 'pelo Domínio, 90% das compras de mercadoria vêm com ICMS-ST' in m and 'preencha "Vendas com ICMS-ST"' in m, 'com o ano nos dois casos → ' + m.replace('\n', ' ')[:330])
        ok('O valor ainda pode mudar. Falta conferir: o ICMS das vendas (comércio)' in txt('#resultado') and txt('.ct-prov-tag') == 'Provisório', 'e o resultado diz que falta conferir')
        ok('Precisão do estudo: falta conferir o que muda o valor' in txt('#precisao') and 'muda os impostos de 2027 em até R$ ' in txt('#precisao'), 'com quanto ele mexe → ' + p.eval_on_selector('#precisao li', 'e => e.textContent').replace('\xa0', ' '))
        p.click(ICMS + ' [data-ir], ' + ICMS + ' button:has-text("Ir ao campo")')
        ok(espera(p, "() => !!document.activeElement && document.activeElement.id === 'f_atividades_0_pctST'") or 'pctST' in (p.evaluate("() => document.activeElement.id + ' ' + (document.activeElement.name || '') + ' ' + JSON.stringify({ ...document.activeElement.dataset })")), 'o Ir ao campo leva às vendas com ICMS-ST → ' + str(p.evaluate("() => document.activeElement.id + ' ' + JSON.stringify({ ...document.activeElement.dataset })")))
        p.click('#btnApresentacao')
        ok(espera(p, ABERTA) and espera(p, PRONTAS, 20000) and 'O estudo ainda é provisório. Falta conferir: o ICMS das vendas (comércio).' in txt('#aprPrelim'), 'a janela avisa antes de mandar → ' + txt('#aprPrelim')[:120])
        ok('É um estudo preliminar' in p.input_value('#aprMsg'), 'e a mensagem sai como estudo preliminar')
        p.click('#aprFechar')
        p.click(ICMS + ' [data-conferir]')
        ok(espera(p, "() => !!document.querySelector('.ct-pronto-tag') && !document.querySelector('.ct-prov-tag')"), 'conferido, o estudo fica pronto pra apresentar')
        cx.close(); cx, p = pagina()
        abrir(p, 'x4', 'LOJA INVENTADA LTDA')
        espera(p, "s => !!document.querySelector(s)", 6000, ICMS)
        antes = txt('.ct-frase')
        p.click(ICMS + ' [data-ir], ' + ICMS + ' button:has-text("Ir ao campo")')
        p.wait_for_timeout(200); p.keyboard.press('Control+A'); p.keyboard.type('90'); p.keyboard.press('Tab')
        ok(espera(p, "() => !document.querySelector('.ct-prov-tag')") and txt('.ct-frase') != antes, 'com as vendas com ICMS-ST preenchidas, o ano muda e a missão sai → ' + txt('.ct-frase')[:150])
        cx.close()

        ok(not erros, 'nenhum erro de JavaScript' + (': ' + ' | '.join(erros[:3]) if erros else ''))
        b.close()
    srv.shutdown()
    print('\n' + ('tudo certo' if not falhas else f'{falhas} falha(s)'))
    sys.exit(1 if falhas else 0)

if __name__ == '__main__':
    main()
