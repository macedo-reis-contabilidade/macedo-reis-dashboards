"""Teste da Carteira de clientes (comercial-carteira.html): as entradas e saídas registradas depois do fim do mês da data
(01/12/2026, pedido do Samuel: "registrei somente agora a entrada da empresa ... mas com data de 01/10 ... preciso que
haja a informação de entradas 'retroativas' como essa ... pode valer para saídas").
Sem login e sem banco: o mock do conferir.py com a carteira inventada de tests/harness/supabase.mock.js e mais as
empresas daqui. O relógio fica parado em 01/12/2026, 9h30 de Brasília. O que o banco grava sozinho (o gatilho
carteira_quando_registrou: a hora em que a data de entrada ou a de saída mudou) o teste faz pelo
window.__mockAntesDeMudar.

    python tests/harness/carteira-retroativa.py

Confere, nos temas escuro e claro:
  0. as saídas já marcadas (01/12/2026, o mesmo pedido: "saídas futuras também acho interessante já aparecer agora"):
     em novembro, o bloco "Saídas já marcadas" com as duas de dezembro e a de janeiro (pela data, com quando foram
     registradas) e o que fica na carteira depois delas; em dezembro, o mês de hoje, cada saída uma vez só (14/12/2026, o
     Samuel: "não acha que fica meio esquisito aparecer assim como se fosse 2x a análise da carteira de dezembro?"): as
     de dezembro só na lista do mês, que vira "Saídas em 12/2026", com o "sai em" e quantos ficam, e o bloco só com a de
     janeiro ("Outras saídas já marcadas", "Com essas também, ficam N"), na tela, no PDF e no Excel; em outubro, mês
     antigo, sem o bloco;
  1. novembro: o bloco "Registrado depois, com data de mês anterior" com a entrada de 01/10 e as duas saídas de 31/10
     registradas em 01/12 (a entrada primeiro), e a conta do fim de outubro (agora × sem esses registros: +1 −2);
     a entrada de 20/11 registrada em 01/12 fica na lista de novembro, com a marca, e fora do bloco; a saída de 30/11
     registrada no mesmo dia, sem marca; o mês a mês marca outubro (1 entrada e 2 saídas depois) e novembro (1 entrada);
     a saída registrada às 23h30 do último dia do mês (01/11 em UTC) e a entrada sem a hora não contam como depois;
  2. outubro: sem o bloco (nada registrado a partir de 01/10 com data antes de outubro), e as marcas nas listas do mês;
  3. registrar uma saída de novembro hoje (o "Cancelar" da pergunta do cadastro) e mudar uma entrada na lista: a tela lê
     de volta quando o banco gravou, e a Análise marca as duas sem recarregar;
  4. o PDF e o Excel levam o bloco, as marcas das listas e o "depois" do mês a mês;
  5. nenhum erro de JavaScript.
O jsPDF e o SheetJS entram como dublês que anotam o que a tela manda escrever. Fotos em
.harness/fotos/carteira-retroativa-*.png. Termina com código 1 se alguma checagem falhar.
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

HOJE = '2026-12-01T09:30:00'
INIT_TEMA = "localStorage.setItem('mr_tema', '%s'); (() => { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).startsWith('mr_tour_') ? 'ok' : g.call(this, k); }; })()"

# id, nome, entrada, entrada registrada em (UTC), saída, motivo, saída registrada em (UTC)
NOVAS = [
    ['kg', 'ENTRADA ATRASADA DE TESTE LTDA', '2026-10-01', '2026-12-01T12:12:54Z', None, None, None],
    ['kd', 'SAIDA ATRASADA UM DE TESTE LTDA', '2022-03-03', None, '2026-10-31', 'INADIMPLÊNCIA', '2026-12-01T12:05:32Z'],
    ['kj', 'SAIDA ATRASADA DOIS DE TESTE LTDA', '2022-03-03', None, '2026-10-31', 'INADIMPLÊNCIA', '2026-12-01T12:09:34Z'],
    ['km', 'SAIDA EM DIA DE TESTE LTDA', '2025-01-07', None, '2026-11-30', 'INADIMPLÊNCIA', '2026-11-30T13:57:39Z'],
    ['kn', 'ENTRADA DE NOVEMBRO DE TESTE LTDA', '2026-11-20', '2026-12-01T11:00:00Z', None, None, None],
    ['ko', 'ENTRADA SEM HORA DE TESTE LTDA', '2026-10-15', None, None, None, None],
    # registrada às 23h30 de 31/10 em Brasília (02h30 de 01/11 em UTC): no dia, não depois
    ['kb', 'SAIDA NA VIRADA DE TESTE LTDA', '2023-06-06', None, '2026-10-31', 'FECHOU', '2026-11-01T02:30:00Z'],
    # as saídas marcadas pra frente, registradas em 30/11
    ['kf', 'FUTURA DEZEMBRO FIM DE TESTE LTDA', '2024-01-10', None, '2026-12-31', 'OUTRO ESCRITÓRIO', '2026-11-30T17:10:08Z'],
    ['kh', 'FUTURA DEZEMBRO MEIO DE TESTE LTDA', '2025-10-14', None, '2026-12-20', 'OUTRO ESCRITÓRIO', '2026-11-30T17:10:29Z'],
    # e uma pra janeiro, depois do mês de hoje
    ['kq', 'FUTURA JANEIRO DE TESTE LTDA', '2024-05-05', None, '2027-01-29', 'FECHOU', '2026-11-30T18:00:00Z'],
]
SEMEAR = """(() => {
  const NOVAS = %s;
  let db;
  Object.defineProperty(window, '__mockDb', { configurable: true, get() { return db; }, set(v) {
    db = v;
    v.carteira_info.push(...NOVAS.map(([id, nome, entrada, regEnt, saida, motivo, regSai], i) => ({
      cliente_id: id, entrada, saida, motivo_saida: motivo, segmento: 'COMÉRCIO', sistemas: null, contato: null, ramo: null,
      inadimplente_desde: null, entrada_registrada_em: regEnt, saida_registrada_em: regSai,
      clientes: { id, nome_principal: nome, nome_fantasia: null, regime_tributario: 'Simples Nacional', cidade: 'Três Coroas', uf: 'RS',
                  status: 'ativo', documento: '1000000000' + String(2000 + i), drive_folder_url: null } })));
  } });
  // o gatilho carteira_quando_registrou: a data de entrada ou a de saída que muda ganha a hora (a tirada, nenhuma)
  window.__mockAntesDeMudar = (t, r, era, patch) => {
    if (t !== 'carteira_info') return;
    const agora = new Date().toISOString();
    r.entrada_registrada_em = ('entrada' in patch && patch.entrada !== era.entrada) ? (patch.entrada ? agora : null) : (era.entrada_registrada_em ?? null);
    r.saida_registrada_em = ('saida' in patch && patch.saida !== era.saida) ? (patch.saida ? agora : null) : (era.saida_registrada_em ?? null);
  };
})();""" % json.dumps(NOVAS, ensure_ascii=False)

DUBLES = r"""
window.__pdfTextos = []; window.__pdfSalvo = null; window.__xls = { abas: [], salvo: null };
(() => {
  class Doc {
    constructor(){ this._fs = 10; }
    text(t){ window.__pdfTextos.push(String(t)); return this; }
    getTextWidth(t){ return String(t).length * this._fs * 0.5; }
    setFontSize(n){ this._fs = n; return this; }
    save(nome){ window.__pdfSalvo = nome; return this; }
  }
  for (const m of ['setFont', 'setTextColor', 'setDrawColor', 'setLineWidth', 'line', 'roundedRect', 'addPage'])
    Doc.prototype[m] = function () { return this; };
  Object.defineProperty(window, 'jspdf', { value: { jsPDF: Doc }, writable: false });
  const XLSX = {
    utils: {
      book_new: () => ({ abas: [] }),
      json_to_sheet: (linhas) => ({ __linhas: linhas }),
      aoa_to_sheet: (aoa) => ({ __aoa: aoa }),
      book_append_sheet: (wb, ws, nome) => { window.__xls.abas.push({ nome, ...ws }); },
    },
    writeFile: (wb, nome) => { window.__xls.salvo = nome; },
  };
  Object.defineProperty(window, 'XLSX', { value: XLSX, writable: false });
})();
"""

def mes(p, ym):
    p.evaluate("ym => { const i = document.getElementById('anaMes'); i.value = ym; i.dispatchEvent(new Event('change')); }", ym)
    p.wait_for_timeout(150)

def textos(p, sel):
    return p.eval_on_selector_all(sel, 'es => es.map(e => e.textContent.replace(/\\s+/g, " ").trim())')

def celula(p, ym, col):
    return p.eval_on_selector(f'#movBody tr[data-ym="{ym}"] td:nth-child({col})', 'e => e.textContent.replace(/\\s+/g, " ").trim()')

def linha_da_carteira(p, nome):
    return p.locator('#ctBody tr', has=p.locator('td.ct-emp > a', has_text=nome))

def rodar(b, base, tema, erros):
    print(f'\n[{tema}]')
    cx = b.new_context(viewport={'width': 1500, 'height': 1000}, timezone_id='America/Sao_Paulo')
    p = cx.new_page()
    p.clock.set_fixed_time(HOJE)
    p.on('pageerror', lambda e: erros.append(f'{tema}: {e}'))
    perguntas = []
    def ao_perguntar(d):
        perguntas.append(d.message); d.dismiss()   # o "Cancelar" da pergunta do cadastro
    p.on('dialog', ao_perguntar)
    p.route(re.compile(r'https://cdnjs\.cloudflare\.com/.*'), lambda r: r.fulfill(status=200, content_type='text/javascript', body='/* fora do teste */'))
    p.add_init_script(INIT_TEMA % tema)
    p.add_init_script(SEMEAR)
    p.add_init_script(DUBLES)
    p.goto(base + 'comercial-carteira.html'); p.wait_for_selector('#ctBody tr', timeout=8000)
    # 0. a célula vazia (Sistemas, Contato, Ramo) é um traço na linha, não uma caixa (20/12/2026: o .vazio das listas vazias
    # do style.css pegava o "ed vazio" daqui, e cada linha ficava com três caixas tracejadas)
    cel = p.evaluate("() => { const e = document.querySelector('#ctBody .ed.vazio'); if (!e) return null; const r = e.getBoundingClientRect(), c = getComputedStyle(e); return [Math.round(r.height), c.borderTopStyle, c.display]; }")
    ok(cel is not None and cel[0] <= 24 and cel[1] == 'none' and cel[2] == 'inline', f'0. a célula vazia é um traço, não uma caixa ({cel})')
    p.click('[data-v="ana"]'); p.wait_for_timeout(150)

    # 1. novembro
    mes(p, '2026-11')
    itens = textos(p, '#anaRetro .mov-item')
    ok(len(itens) == 3 and 'ENTRADA ATRASADA' in itens[0] and 'entrada em 01/10/2026' in itens[0] and 'registrada em 01/12/2026' in itens[0]
       and 'SAIDA ATRASADA DOIS' in itens[1] and 'saída em 31/10/2026' in itens[1] and 'INADIMPLÊNCIA' in itens[1] and 'SAIDA ATRASADA UM' in itens[2],
       f'1. novembro: o bloco com a entrada de 01/10 e as duas saídas de 31/10 registradas em 01/12, a entrada primeiro, as do mesmo dia pelo nome ({itens})')
    ok(p.eval_on_selector_all('#anaRetro [data-retro]', 'es => es.map(e => e.dataset.retro)') == ['entrada', 'saida', 'saida'], '1. cada linha diz se é entrada ou saída (a de saída em vermelho, como nas listas)')
    sub = p.inner_text('#anaRetro .ar-sub')
    ok(sub == 'Registros feitos a partir de 01/11/2026 com a data antes de novembro: contam no mês da data, não em 11/2026.', f'1. o que o bloco quer dizer ({sub!r})')
    conta = p.inner_text('#anaRetroConta')
    m = re.match(r'Ativos ao fim de 10/2026: (\d+)\. Sem esses registros \(1 entrada e 2 saídas\), eram (\d+)\.$', conta)
    ok(bool(m) and int(m.group(2)) == int(m.group(1)) + 1, f'1. a conta do fim de outubro: sem os três registros, um a mais (+1 −2) ({conta!r})')
    agora_out = p.evaluate("() => document.querySelector('#movBody tr[data-ym=\"2026-10\"] td:nth-child(5)').textContent.trim()")
    ok(bool(m) and agora_out == m.group(1), f'1. o "agora" é o da carteira de outubro no mês a mês ({agora_out})')
    entrou = textos(p, '#anaMov .ana-bloco:first-child .mov-item')
    novembro = [t for t in entrou if 'ENTRADA DE NOVEMBRO' in t]
    ok(len(novembro) == 1 and 'registrada em 01/12/2026' in novembro[0] and not any('ENTRADA DE NOVEMBRO' in t for t in itens),
       f'1. a entrada de 20/11 registrada em 01/12: em novembro, com a marca, e fora do bloco ({novembro})')
    saiu = textos(p, '#anaMov .ana-bloco:nth-child(2) .mov-item')
    em_dia = [t for t in saiu if 'SAIDA EM DIA' in t]
    ok(len(em_dia) == 1 and 'registrada em' not in em_dia[0], f'1. a saída de 30/11 registrada no mesmo dia, sem marca ({em_dia})')
    ok('· 1 depois' in celula(p, '2026-10', 2) and '· 2 depois' in celula(p, '2026-10', 3), f'1. o mês a mês marca outubro: 1 entrada e 2 saídas depois ({celula(p, "2026-10", 2)!r} · {celula(p, "2026-10", 3)!r})')
    ok('· 1 depois' in celula(p, '2026-11', 2) and 'depois' not in celula(p, '2026-11', 3), f'1. e novembro: a entrada de 20/11 ({celula(p, "2026-11", 2)!r} · {celula(p, "2026-11", 3)!r})')
    titulo = p.get_attribute('#movBody tr[data-ym="2026-10"] [data-tarde="saida"]', 'title') or ''
    ok('SAIDA ATRASADA UM DE TESTE LTDA (em 01/12/2026)' in titulo and 'SAIDA NA VIRADA' not in titulo, f'1. o título diz quem e quando; a registrada às 23h30 do dia 31 não conta ({titulo!r})')
    ok(p.evaluate("() => ['ENTRADA SEM HORA', 'SAIDA NA VIRADA'].every(n => !document.getElementById('anaRetro').textContent.includes(n))"), '1. a entrada sem a hora e a saída da virada ficam fora do bloco')
    fut = textos(p, '#anaFuturas .mov-item')
    ok(len(fut) == 3 and 'FUTURA DEZEMBRO MEIO' in fut[0] and 'sai em 20/12/2026 · OUTRO ESCRITÓRIO · registrada em 30/11/2026' in fut[0]
       and 'FUTURA DEZEMBRO FIM' in fut[1] and 'sai em 31/12/2026' in fut[1] and 'FUTURA JANEIRO' in fut[2] and 'sai em 29/01/2027 · FECHOU' in fut[2],
       f'0. novembro: as duas saídas marcadas pra dezembro e a de janeiro, pela data, com quando foram registradas ({fut})')
    ok(p.eval_on_selector('#anaFuturas h3', 'e => e.textContent.trim()') == 'Saídas já marcadas (3)', '0. o título do bloco, sem o "Outras" (nenhuma está na lista de novembro)')
    cf = p.inner_text('#anaFuturasConta')
    mf = re.match(r'Hoje são (\d+) ativos; com essas saídas, ficam (\d+)\.$', cf)
    ok(bool(mf) and int(mf.group(2)) == int(mf.group(1)) - 3, f'0. e o que fica na carteira depois delas ({cf!r})')
    ok(not any('FUTURA' in t for t in textos(p, '#anaMov .mov-item')) and not any('FUTURA' in t for t in textos(p, '#anaRetro .mov-item')),
       '0. as marcadas não entram nas saídas de novembro nem no bloco do registrado depois')
    p.locator('#anaRetro').scroll_into_view_if_needed()
    p.screenshot(path=str(FOTOS / f'carteira-retroativa-novembro-{tema}.png'), full_page=False)

    # dezembro, o mês de hoje: cada saída uma vez só
    mes(p, '2026-12')
    titulo_sai = p.eval_on_selector('#anaMov .ana-bloco:nth-child(2) h3', 'e => e.textContent.trim()')
    ok(titulo_sai == 'Saídas em 12/2026 (2)', f'0. dezembro: a lista do mês é "Saídas em", porque elas ainda vão acontecer ({titulo_sai!r})')
    sai_dez = textos(p, '#anaMov .ana-bloco:nth-child(2) .mov-item')
    ok(len(sai_dez) == 2 and 'FUTURA DEZEMBRO FIM' in sai_dez[0] and 'sai em 31/12/2026 · OUTRO ESCRITÓRIO · registrada em 30/11/2026' in sai_dez[0]
       and 'FUTURA DEZEMBRO MEIO' in sai_dez[1] and 'sai em 20/12/2026 · OUTRO ESCRITÓRIO · registrada em 30/11/2026' in sai_dez[1] and not any('dia ' in t for t in sai_dez),
       f'0. as duas de dezembro na lista do mês, com o "sai em" e quando foram registradas ({sai_dez})')
    ok(p.eval_on_selector_all('#anaMov .ana-bloco:nth-child(2) .mov-item', 'es => es.every(e => e.hasAttribute("data-futura") && e.classList.contains("vai"))')
       and p.eval_on_selector('#anaMov .ana-bloco:nth-child(2) .mov-item', 'e => getComputedStyle(e).borderLeftStyle') == 'dashed',
       '0. marcadas como as que ainda vão sair (a borda tracejada)')
    cs = p.inner_text('#anaSaidasConta')
    ms = re.match(r'Hoje são (\d+) ativos; com essas saídas, ficam (\d+)\.$', cs)
    ok(bool(ms) and bool(mf) and ms.group(1) == mf.group(1) and int(ms.group(2)) == int(ms.group(1)) - 2, f'0. e quantos ficam, embaixo da lista ({cs!r})')
    ok(bool(ms) and p.inner_text('#cAtivos') == ms.group(2) and p.inner_text('#cSaidas') == '2', f'0. o mesmo número dos ativos ao fim de dezembro ({p.inner_text("#cAtivos")})')
    fut_dez = textos(p, '#anaFuturas .mov-item')
    ok(len(fut_dez) == 1 and 'FUTURA JANEIRO' in fut_dez[0] and 'sai em 29/01/2027' in fut_dez[0], f'0. o bloco das marcadas só com a de janeiro: as de dezembro não aparecem duas vezes ({fut_dez})')
    tit_fut = p.eval_on_selector('#anaFuturas h3', 'e => e.textContent.trim()')
    cfd = p.inner_text('#anaFuturasConta')
    ok(tit_fut == 'Outras saídas já marcadas (1)' and bool(ms) and cfd == f'Com essas também, ficam {int(ms.group(1)) - 3}.', f'0. "Outras" e "também" ({tit_fut!r} · {cfd!r})')
    p.locator('#anaMov').scroll_into_view_if_needed()
    p.screenshot(path=str(FOTOS / f'carteira-retroativa-dezembro-{tema}.png'), full_page=False)
    p.evaluate("() => { window.__pdfTextos = []; }")
    p.click('#btnPdfCart'); p.wait_for_timeout(200)
    pdf_dez = p.evaluate('() => window.__pdfTextos')
    ok('SAÍDAS EM 12/2026 (2)' in pdf_dez and not any(t.startswith('SAÍRAM EM 12/2026') for t in pdf_dez)
       and any(t.startswith('• FUTURA DEZEMBRO FIM DE TESTE LTDA  (sai em 31/12/2026 · OUTRO ESCRITÓRIO · registrada em 30/11/2026)') for t in pdf_dez)
       and any(re.match(r'Hoje são \d+ ativos; com essas saídas, ficam \d+\.$', t) for t in pdf_dez), '0. o PDF de dezembro: "Saídas em", com o "sai em" e quantos ficam')
    ok('OUTRAS SAÍDAS JÁ MARCADAS (1)' in pdf_dez and any(re.match(r'Com essas também, ficam \d+\.$', t) for t in pdf_dez)
       and sum('FUTURA DEZEMBRO FIM' in t for t in pdf_dez) == 1 and sum('FUTURA DEZEMBRO MEIO' in t for t in pdf_dez) == 1, '0. e cada saída uma vez só no PDF')
    p.evaluate("() => { window.__xls = { abas: [], salvo: null }; }")
    p.click('#btnXlsCart'); p.wait_for_timeout(200)
    aoa_dez = p.evaluate("() => (window.__xls.abas.find(a => a.__aoa) || {}).__aoa || []")
    planas_dez = [' | '.join(str(c) for c in l) for l in aoa_dez]
    ok('Saídas em 12/2026 (2)' in planas_dez and 'FUTURA DEZEMBRO FIM DE TESTE LTDA | sai em 31/12/2026 | OUTRO ESCRITÓRIO | registrada em 30/11/2026' in planas_dez
       and any(l.startswith('Depois dessas saídas | ') for l in planas_dez) and 'Outras saídas já marcadas (1)' in planas_dez
       and any(l.startswith('Depois também destas | ') for l in planas_dez) and sum(l.startswith('FUTURA DEZEMBRO') for l in planas_dez) == 2,
       '0. e no Excel de dezembro também')
    p.evaluate("() => { window.__xls = { abas: [], salvo: null }; }")

    # 2. outubro
    mes(p, '2026-10')
    ok(p.inner_html('#anaRetro').strip() == '', '2. outubro: sem o bloco (nada registrado a partir de 01/10 com data antes de outubro)')
    ok(p.inner_html('#anaFuturas').strip() == '', '0. outubro, mês antigo: sem o bloco das saídas marcadas')
    ent_out = textos(p, '#anaMov .ana-bloco:first-child .mov-item')
    sai_out = textos(p, '#anaMov .ana-bloco:nth-child(2) .mov-item')
    ok(any('ENTRADA ATRASADA' in t and 'registrada em 01/12/2026' in t for t in ent_out) and any('ENTRADA SEM HORA' in t and 'registrada' not in t for t in ent_out),
       f'2. a entrada de 01/10 com a marca; a sem a hora, sem ({ent_out})')
    ok(sum('registrada em 01/12/2026' in t for t in sai_out) == 2 and any('SAIDA NA VIRADA' in t and 'registrada' not in t for t in sai_out),
       f'2. as duas saídas com a marca; a da virada, sem ({sai_out})')

    # 3. registrar e mudar: a tela lê de volta quando o banco gravou
    p.click('[data-v="cart"]'); p.wait_for_timeout(150)
    linha_da_carteira(p, 'ALFA COMÉRCIO DE TESTE LTDA').locator('[data-sai]').click()
    p.wait_for_selector('#saiOverlay.is-open'); p.fill('#saiData', '2026-11-15'); p.select_option('#saiMotivo', 'FECHOU')
    p.click('#saiSalvar'); p.wait_for_function("() => !document.getElementById('saiOverlay').classList.contains('is-open')"); p.wait_for_timeout(250)
    ok(len(perguntas) == 1 and 'também no cadastro?' in perguntas[0], f'3. a saída de hoje pergunta do cadastro, como antes ({perguntas})')
    sp = linha_da_carteira(p, 'BETA SERVIÇOS DE TESTE LTDA').locator('[data-ed="entrada"]')
    sp.click(); p.fill('#ctBody input[type="date"]', '2026-09-10'); p.keyboard.press('Enter'); p.wait_for_timeout(250)
    p.click('[data-v="ana"]'); p.wait_for_timeout(150)
    mes(p, '2026-11')
    saiu = textos(p, '#anaMov .ana-bloco:nth-child(2) .mov-item')
    alfa = [t for t in saiu if 'ALFA COMÉRCIO' in t]
    ok(len(alfa) == 1 and 'registrada em 01/12/2026' in alfa[0], f'3. a saída de 15/11 registrada hoje: em novembro, com a marca, sem recarregar ({alfa})')
    itens = textos(p, '#anaRetro .mov-item')
    ok(len(itens) == 4 and 'BETA SERVIÇOS' in itens[0] and 'entrada em 10/09/2026' in itens[0], f'3. a entrada mudada pra 10/09 entra no bloco de novembro ({[t[:60] for t in itens]})')
    ok('· 1 depois' in celula(p, '2026-09', 2) and '· 1 depois' in celula(p, '2026-11', 3), f'3. e o mês a mês marca setembro e a saída de novembro ({celula(p, "2026-09", 2)!r} · {celula(p, "2026-11", 3)!r})')

    # 4. o PDF e o Excel do mês
    p.evaluate("() => { window.__pdfTextos = []; }")
    p.click('#btnPdfCart'); p.wait_for_timeout(200)
    pdf = p.evaluate('() => window.__pdfTextos')
    ok('REGISTRADO DEPOIS, COM DATA DE MÊS ANTERIOR (4)' in pdf, '4. o PDF tem o bloco')
    ok(any(t.startswith('• ENTRADA ATRASADA DE TESTE LTDA  (entrada em 01/10/2026 · registrada em 01/12/2026)') for t in pdf), '4. o PDF diz a entrada de 01/10 e quando foi registrada')
    ok(any(re.match(r'Ativos ao fim de 10/2026: \d+\. Sem esses registros \(2 entradas e 2 saídas\), eram \d+\.$', t) for t in pdf), '4. o PDF leva a conta do fim de outubro')
    ok(any('ALFA COMÉRCIO DE TESTE LTDA' in t and 'registrada em 01/12/2026' in t for t in pdf), '4. a lista de saídas do PDF marca a registrada depois')
    ok('2 (2 depois)' in pdf or any(re.fullmatch(r'\d+ \(2 depois\)', t) for t in pdf), '4. o mês a mês do PDF diz quantas foram registradas depois')
    ok(any('(N depois) = registradas depois do fim do mês' in t for t in pdf), '4. com a legenda')
    ok('SAÍDAS JÁ MARCADAS (3)' in pdf and any(t.startswith('• FUTURA DEZEMBRO MEIO DE TESTE LTDA  (sai em 20/12/2026 · OUTRO ESCRITÓRIO · registrada em 30/11/2026)') for t in pdf)
       and any(re.match(r'Hoje são \d+ ativos; com essas saídas, ficam \d+\.$', t) for t in pdf), '4. o PDF leva as saídas já marcadas')
    p.click('#btnXlsCart'); p.wait_for_timeout(200)
    aoa = p.evaluate("() => (window.__xls.abas.find(a => a.__aoa) || {}).__aoa || []")
    planas = [' | '.join(str(c) for c in l) for l in aoa]
    ok(any(l.startswith('Registrado depois, com data de mês anterior (4)') for l in planas) and any('entrada em 01/10/2026' in l and 'registrada em 01/12/2026' in l for l in planas),
       '4. o Excel tem o bloco')
    ok(any(l.startswith('Saídas já marcadas (3)') for l in planas) and any('sai em 31/12/2026' in l and 'registrada em 30/11/2026' in l for l in planas)
       and any(l.startswith('Depois dessas saídas | ') for l in planas), '4. e o Excel também')
    cab = next((l for l in aoa if l and l[0] == 'Mês'), [])
    out = next((l for l in aoa if l and l[0] == '10/2026'), [])
    ok(cab[-1:] == ['Registradas depois do fim do mês'] and out[-1:] == ['1 entrada e 2 saídas'], f'4. e o mês a mês do Excel, a coluna do depois ({out})')
    p.screenshot(path=str(FOTOS / f'carteira-retroativa-depois-{tema}.png'), full_page=False)
    cx.close()

def main():
    from playwright.sync_api import sync_playwright
    montar_site(); FOTOS.mkdir(parents=True, exist_ok=True)
    srv, porta = servir(); base = f'http://127.0.0.1:{porta}/'
    erros = []
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        for tema in ('escuro', 'claro'):
            rodar(b, base, tema, erros)
        b.close()
    srv.shutdown()
    print()
    ok(not erros, '5. nenhum erro de JavaScript' + (f': {erros}' if erros else ''))
    print('\nTudo certo.' if not falhas else f'\n{falhas} falha(s).')
    sys.exit(1 if falhas else 0)

if __name__ == '__main__':
    main()
