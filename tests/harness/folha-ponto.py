"""
O leitor dos cartões ponto na Folha de pagamento (DP, 10/12/2026, pedido do Samuel: "um leitor de cartões ponto [...] importar
por imagem ou arquivos compactados também precisam funcionar"). Sem login e sem banco (o mock do conferir.py; os
funcionários, os cartões e os comprovantes inventados). A leitura com IA (a função extract-document, modo cartao_ponto)
responde pelo window.__mockInvoke, pelo nome do arquivo de cada pedaço; o JSZip é o de verdade (tests/harness/vendor) e o
pdf.js e o SheetJS do CDN entram como dublês. O relógio fica parado em 10/12/2026.

    python tests/harness/folha-ponto.py

Confere:
  1. o botão abre o leitor; um ZIP (com o lixo do Mac), um PDF de 2 páginas e uma planilha viram os pedaços da leitura, cada
     um com o modo cartao_ponto: a foto em JPEG, a página do PDF em imagem, a aba da planilha em texto (a hora do Excel em
     texto);
  2. a revisão: o funcionário achado pelo nome (o inteiro do cartão contra o primeiro nome do cadastro), a soma dos dias
     contra os totais, a competência e o período tirados dos cartões (01/12 a 10/12, dezembro), o comprovante no cartão de
     quem o trouxe, o cartão sem funcionário e o que não fecha desmarcados, o que não é cartão ponto à parte;
  3. "Ver os dias": as marcações (a manual com *), os valores de cada coluna e a linha dos totais;
  4. o descanso: o do cartão ou o de todo domingo e feriado do período;
  5. "+ Cadastrar quem está no cartão": a janela do funcionário com o nome e a admissão do cartão; gravado, vira o da linha;
  6. "Abrir o recibo": o editor de sempre com as linhas do cartão;
  7. "Criar os recibos": os recibos da folha mensal gravados com as horas do cartão e a origem na observação; a lista vai pro
     mês deles e a linha diz que já tem a folha mensal;
  8. a função de antes (sem o modo do cartão ponto) não lê nada e avisa;
  9. texto de fora entra como texto (o nome com <img onerror>);
 10. a planilha de frios do DP: a lista de agora (sem as antigas), o que acontece com cada um (o valor muda, já igual,
     novo, sem o valor), o valor preenchido na tela, importar grava os novos e o valor novo; a planilha de outra empresa
     (pelo CNPJ) não importa, e "Abrir … e importar lá" troca de empresa;
 11. a foto de lado: a leitura diz em que lado está o topo, a tela gira a imagem (aquele lado pra cima) e lê de novo; ainda
     de lado depois de 2 giros, o aviso pra tirar a foto de novo (e fora do "Ler de novo");
 12. a leitura que falha (a função devolve erro) tenta de novo sozinha, uma vez; a que falha de novo fica com o aviso e
     o botão "Ler de novo", que manda só o que falhou, sem soltar os arquivos outra vez; e a recusa com o porquê no
     corpo da resposta (20/12/2026) aparece com ele, não como "não respondeu";
e nenhum erro de JavaScript. Termina com código 1 se alguma checagem falhar.
Pré-requisito: pip install playwright e python -m playwright install chromium
"""
import sys, pathlib, io, zipfile, base64, json, zlib, struct
sys.dont_write_bytecode = True
try: sys.stdout.reconfigure(encoding='utf-8')
except Exception: pass
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from conferir import montar_site, servir

VENDOR = pathlib.Path(__file__).resolve().parent / 'vendor'   # jszip.min.js 3.10.1, o mesmo do CDN da página
PNG = base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==')
def png_deitado(w=40, h=20):
    # a "foto de lado": a metade esquerda vermelha e a direita azul, pra conferir pra que lado a tela girou
    raw = b''.join(b'\x00' + b''.join((b'\xff\x00\x00' if x < w // 2 else b'\x00\x00\xff') for x in range(w)) for y in range(h))
    def chunk(t, d): return struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)
    return b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 2, 0, 0, 0)) + chunk(b'IDAT', zlib.compress(raw)) + chunk(b'IEND', b'')

SEMEAR = """
(() => {
  let db;
  Object.defineProperty(window, '__mockDb', { configurable: true, get() { return db; }, set(v) {
    db = v;
    v.folha_funcionarios = [
      { id: 'f1', cliente_id: 'c1', nome: 'FULANA', funcao: null, admissao: '2026-09-08', saida: null, tipo_valor: 'hora', valor: 8.5, horas_semana: 44, insalubridade: 0, observacao: null },
      { id: 'f2', cliente_id: 'c1', nome: 'MENSALISTA DE TESTE', funcao: null, admissao: '2026-01-05', saida: null, tipo_valor: 'mes', valor: 2600, horas_semana: 44, insalubridade: 0, observacao: null },
      { id: 'f3', cliente_id: 'c1', nome: 'CICLANO', funcao: null, admissao: null, saida: null, tipo_valor: 'hora', valor: 10, horas_semana: 44, insalubridade: 0, observacao: null },
    ];
    v.folha_recibos = [];
  } });
})();
"""
# os dublês do pdf.js (2 páginas que "desenham" em branco) e do SheetJS (o CSV em linhas, separado por ;)
PDFJS = """
window.pdfjsLib = { GlobalWorkerOptions: {}, getDocument: () => ({ promise: Promise.resolve({ numPages: 2,
  getPage: () => Promise.resolve({ getViewport: ({ scale }) => ({ width: 600 * scale, height: 800 * scale }), render: () => ({ promise: Promise.resolve() }) }) }) }) };
"""
XLSX = """
window.XLSX = { read: (buf) => { const t = new TextDecoder().decode(new Uint8Array(buf));
    if (t.startsWith('{')) { const j = JSON.parse(t); return { SheetNames: Object.keys(j), Sheets: j }; }   // a planilha "de mentira" das abas, em JSON
    return { SheetNames: ['Ponto'], Sheets: { Ponto: t } }; },
  utils: { sheet_to_json: (ws) => Array.isArray(ws) ? ws : ws.split(/\\r?\\n/).filter(Boolean).map(l => l.split(';').map(c => /^\\d+(\\.\\d+)?$/.test(c) ? Number(c) : c)) } };
"""

def dia(data, marc, valores, manuais=None, obs=None):
    return {'data': data, 'marcacoes': marc, 'manuais': manuais or [], 'valores': valores, 'obs': obs}
CHEIO = ['06:22', '11:30', '12:55', '17:30']
def cartao(nome, totais, dias, **extra):
    c = {'tipo': 'cartao_ponto', 'empresa': 'COMERCIO MODELO ME', 'nome': nome, 'nome_cortado': False, 'numero_folha': '7', 'admissao': '2026-09-08', 'funcao': 'Auxiliar',
         'periodo_de': '2026-12-01', 'periodo_ate': '2026-12-31', 'horario': 'seg a qui 06:25-11:30 e 12:55-17:30; sex 06:25-11:45',
         'colunas': ['NORMAIS', 'FALTAS', 'EXTRAS', 'DSR', 'ATRAS.'], 'totais': totais, 'dias': dias, 'duvidas': []}
    c.update(extra); return c
SEMANA = [dia('2026-12-01', CHEIO, {'NORMAIS': '09:40'}), dia('2026-12-02', CHEIO, {'NORMAIS': '09:40'}), dia('2026-12-03', CHEIO, {'NORMAIS': '09:40'}),
          dia('2026-12-04', ['06:22', '11:45'], {'NORMAIS': '05:20'}), dia('2026-12-06', [], {'DSR': '07:20'})]
RESTO = [dia('2026-12-08', CHEIO, {'NORMAIS': '09:40'}), dia('2026-12-09', CHEIO, {'NORMAIS': '09:40'}),
         dia('2026-12-10', ['06:24', '11:30', '12:55', '17:30'], {'NORMAIS': '09:40'}, manuais=['11:30', '12:55', '17:30'])]
LEITURAS = {
    # a foto do cartão da FULANA (o nome inteiro no cartão; no cadastro, o primeiro nome): faltou a tarde de 07/12
    'foto1': {'documentos': [cartao('FULANA DE TAL TESTE', {'NORMAIS': '68:25', 'FALTAS': '04:35', 'EXTRAS': '00:00', 'DSR': '07:20', 'ATRAS.': '00:00'},
                                    SEMANA + [dia('2026-12-07', ['06:22', '11:30'], {'NORMAIS': '05:05', 'FALTAS': '04:35'})] + RESTO)]},
    # o comprovante dela: declaração de comparecimento na tarde de 07/12 (não paga a hora)
    'foto2': {'documentos': [{'tipo': 'comprovante', 'especie': 'declaracao_comparecimento', 'nome': 'Fulana de Tal', 'data': '2026-12-07', 'das': '13:50', 'ate': '14:50', 'dias_afastamento': None, 'duvidas': []}]},
    # a página 1 do PDF: o mensalista, com 1:46 de faltas
    'página 1': {'documentos': [cartao('MENSALISTA DE TESTE', {'NORMAIS': '71:14', 'FALTAS': '01:46', 'EXTRAS': '00:00', 'DSR': '07:20', 'ATRAS.': '00:00'},
                                       [dia('2026-12-01', ['06:22', '11:30', '13:45', '17:30'], {'NORMAIS': '08:50', 'FALTAS': '00:50'}), dia('2026-12-02', CHEIO, {'NORMAIS': '09:40'}),
                                        dia('2026-12-03', CHEIO, {'NORMAIS': '09:40'}), dia('2026-12-04', ['07:21', '11:45'], {'NORMAIS': '04:24', 'FALTAS': '00:56'}),
                                        dia('2026-12-06', [], {'DSR': '07:20'}), dia('2026-12-07', CHEIO, {'NORMAIS': '09:40'})] + RESTO)]},
    # a página 2: alguém que não está no cadastro, e uma foto que não é cartão ponto
    'página 2': {'documentos': [cartao('PESSOA NOVA DE TESTE', {'NORMAIS': '73:00', 'FALTAS': '00:00', 'EXTRAS': '00:00', 'DSR': '07:20', 'ATRAS.': '00:00'},
                                       SEMANA + [dia('2026-12-07', CHEIO, {'NORMAIS': '09:40'})] + RESTO, admissao='2026-11-25'),
                                {'tipo': 'outro', 'descricao': 'uma nota fiscal'}]},
    # a planilha: a leitura pulou um dia (a soma não fecha), e o nome vem com HTML
    'ponto.csv': {'documentos': [cartao('CICLANO <img src=x onerror="window.__pego=1">', {'NORMAIS': '73:00', 'FALTAS': '00:00', 'EXTRAS': '00:00', 'DSR': '07:20', 'ATRAS.': '00:00'},
                                        SEMANA + RESTO)]},
    # a foto de lado: a primeira leitura diz que o topo está à direita; girada, vem o cartão
    'deitada': [{'topo_na_imagem': 'direita'},
                {'documentos': [cartao('DEITADA DE TESTE', {'NORMAIS': '73:00', 'FALTAS': '00:00', 'EXTRAS': '00:00', 'DSR': '07:20', 'ATRAS.': '00:00'},
                                       SEMANA + [dia('2026-12-07', CHEIO, {'NORMAIS': '09:40'})] + RESTO)]}],
    # e a que segue de lado, girada ou não
    'teimosa': {'topo_na_imagem': 'esquerda'},
    # a leitura que falha (a função devolve erro): uma vez, e duas
    'falha-uma': {'__falhas': 1, 'depois': {'documentos': [cartao('UMA FALHA DE TESTE', {'NORMAIS': '73:00', 'FALTAS': '00:00', 'EXTRAS': '00:00', 'DSR': '07:20', 'ATRAS.': '00:00'},
                                                                  SEMANA + [dia('2026-12-07', CHEIO, {'NORMAIS': '09:40'})] + RESTO)]}},
    'falha-duas': {'__falhas': 2, 'depois': {'documentos': [cartao('DUAS FALHAS DE TESTE', {'NORMAIS': '73:00', 'FALTAS': '00:00', 'EXTRAS': '00:00', 'DSR': '07:20', 'ATRAS.': '00:00'},
                                                                   SEMANA + [dia('2026-12-07', CHEIO, {'NORMAIS': '09:40'})] + RESTO)]}},
}

falhas = 0
def ok(cond, msg):
    global falhas
    print(('  ✓ ' if cond else '  ✗ ') + msg)
    if not cond: falhas += 1

def linha(p, nome):
    # pelo nome do cartão (o seletor do funcionário de cada linha lista todos os nomes do cadastro)
    return p.locator('#pLinhas tr[data-c]').filter(has=p.locator('.fp-pt-nome', has_text=nome))

def main():
    from playwright.sync_api import sync_playwright
    montar_site()
    srv, porta = servir(); base = f'http://127.0.0.1:{porta}/'
    erros, dialogos = [], []
    tmp = pathlib.Path(__file__).resolve().parents[2] / '.harness' / 'folha-ponto-arquivos'
    tmp.mkdir(parents=True, exist_ok=True)
    zbuf = io.BytesIO()
    with zipfile.ZipFile(zbuf, 'w') as z:
        z.writestr('cartoes/foto1.png', PNG); z.writestr('cartoes/foto2.png', PNG)
        z.writestr('__MACOSX/cartoes/._foto1.png', b'lixo'); z.writestr('cartoes/', b'')
    (tmp / 'pontos.zip').write_bytes(zbuf.getvalue())
    (tmp / 'cartao.pdf').write_bytes(b'%PDF-1.4 de mentira')
    (tmp / 'ponto.csv').write_text('Nome;CICLANO\n2026-12-01;0.2652777777777778;0.4791666666666667\n', encoding='utf-8')
    (tmp / 'deitada.png').write_bytes(png_deitado()); (tmp / 'teimosa.png').write_bytes(png_deitado())
    (tmp / 'falha-uma.png').write_bytes(PNG); (tmp / 'falha-duas.png').write_bytes(PNG); (tmp / 'porque-recusado.png').write_bytes(PNG)
    def frios(cnpj):
        return json.dumps({'FUNCIONÁRIOS': [['Nº', 'FUNCIONÁRIOS', 'SALÁRIO', 'COMPETÊNCIA'], [], ['', 'FULANA', 9, '12/2026'], ['', 'MENSALISTA DE TESTE', 2600, ''], ['', 'NOVA PESSOA <b>X</b>', '10,50', ''],
                                            ['', 'SEM VALOR DE TESTE', '', ''], [], ['', 'ANTIGA', 8, '08/2025'], ['', 'MAIS ANTIGA', 7, '']],
                           'RECIBOS': [[], ['', 'A EMPRESA DA PLANILHA'], ['', 'CNPJ: ' + cnpj]]}, ensure_ascii=False)
    (tmp / 'frios.xlsx').write_text(frios('00.000.000/0000-00'), encoding='utf-8')
    (tmp / 'frios-outra.xlsx').write_text(frios('11.111.111/1111-11'), encoding='utf-8')
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        cx = b.new_context(viewport={'width': 1400, 'height': 900})
        p = cx.new_page()
        p.on('pageerror', lambda e: erros.append(str(e)))
        p.on('dialog', lambda d: (dialogos.append(d.message), d.accept()))
        p.route('**/cdnjs.cloudflare.com/**', lambda r: r.abort())
        p.route('**/cdnjs.cloudflare.com/ajax/libs/jszip/**', lambda r: r.fulfill(path=str(VENDOR / 'jszip.min.js'), content_type='application/javascript'))
        p.route('**/cdnjs.cloudflare.com/ajax/libs/pdf.js/**', lambda r: r.fulfill(body=PDFJS, content_type='application/javascript'))
        p.route('**/cdnjs.cloudflare.com/ajax/libs/xlsx/**', lambda r: r.fulfill(body=XLSX, content_type='application/javascript'))
        p.add_init_script("(() => { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).startsWith('mr_tour_') ? 'ok' : g.call(this, k); }; })()")
        p.add_init_script(SEMEAR)
        p.add_init_script('window.__LEITURAS = ' + json.dumps(LEITURAS, ensure_ascii=False) + ';' + """
window.__chamadas = [];
window.__esperaLeitura = 0;
// o tamanho da imagem que chegou e a cor do quarto de cima à esquerda (a foto de lado é metade vermelha, metade azul)
async function infoDaImagem(doc) {
  if (!/^image\\//.test(doc.media_type || '')) return {};
  try {
    const bin = atob(doc.data), u = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    const bmp = await createImageBitmap(new Blob([u], { type: doc.media_type }));
    const cv = document.createElement('canvas'); cv.width = bmp.width; cv.height = bmp.height;
    const g = cv.getContext('2d'); g.drawImage(bmp, 0, 0);
    const px = g.getImageData(Math.floor(bmp.width / 4), Math.floor(bmp.height / 4), 1, 1).data;
    return { dims: bmp.width + 'x' + bmp.height, cor: px[0] > px[2] ? 'vermelho' : 'azul' };
  } catch (e) { return { dims: 'erro' }; }
}
window.__mockInvoke = async (nome, opts) => {
  const doc = (opts.body.documents || [])[0] || {};
  const info = await infoDaImagem(doc);
  window.__chamadas.push({ nome, modo: opts.body.modo, media_type: doc.media_type, filename: doc.filename, texto: doc.media_type === 'text/plain' ? doc.data : null, tamanho: String(doc.data || '').length, dims: info.dims || null, cor: info.cor || null });
  if (window.__funcaoVelha) return { data: { data: { razao_social: 'X' }, modo: 'cadastro' }, error: null };
  // a função que recusa com o porquê no corpo (o status que não é 2xx: o supabase-js põe a resposta no error.context)
  if (String(doc.filename || '').includes('porque-recusado')) return { data: null, error: { message: 'Edge Function returned a non-2xx status code',
    context: new Response(JSON.stringify({ error: 'A imagem não abriu: mande outra foto.' }), { status: 400 }) } };
  const chave = Object.keys(window.__LEITURAS).find(k => String(doc.filename || '').includes(k));
  await new Promise(r => setTimeout(r, 30));
  let leitura = chave ? window.__LEITURAS[chave] : null;
  if (leitura && leitura.__falhas != null) {
    if (window.__chamadas.filter(c => c.filename === doc.filename).length <= leitura.__falhas) return { data: null, error: { message: 'Edge Function returned a non-2xx status code' } };
    leitura = leitura.depois;
  }
  if (Array.isArray(leitura)) leitura = leitura[Math.min(window.__chamadas.filter(c => c.filename === doc.filename).length - 1, leitura.length - 1)];
  return leitura ? { data: { data: leitura, modo: 'cartao_ponto' }, error: null } : { data: { error: 'nada' }, error: null };
};""")
        p.clock.set_fixed_time('2026-12-10T12:00:00')

        print('1. Os arquivos viram os pedaços da leitura')
        p.goto(base + 'dp-folha.html?cliente=c1&competencia=2026-11')
        p.wait_for_selector('#painel:not([hidden])', timeout=8000)
        p.click('#btnPonto')
        p.wait_for_selector('#ovPonto.is-open', timeout=3000)
        ok(p.evaluate("document.activeElement && document.activeElement.id") == 'pArquivos', 'o leitor abre com o foco na escolha dos arquivos')
        p.set_input_files('#pArquivos', [str(tmp / 'pontos.zip'), str(tmp / 'cartao.pdf'), str(tmp / 'ponto.csv')])
        p.wait_for_function("() => window.__chamadas.length === 5 && !/lendo|na fila|Abrindo/.test(document.getElementById('pFila').textContent)", timeout=15000)
        ch = p.evaluate('window.__chamadas')
        nomes = sorted(c['filename'] for c in ch)
        ok(nomes == ['cartao.pdf · página 1', 'cartao.pdf · página 2', 'ponto.csv', 'pontos.zip › foto1.png', 'pontos.zip › foto2.png'], f'5 pedaços: as 2 fotos do ZIP (sem o lixo do Mac), as 2 páginas e a planilha ({nomes})')
        ok(all(c['modo'] == 'cartao_ponto' and c['nome'] == 'extract-document' for c in ch), 'cada pedaço vai pra função extract-document, no modo cartao_ponto')
        tipos = {c['filename']: c['media_type'] for c in ch}
        ok(tipos['pontos.zip › foto1.png'] == 'image/jpeg' and tipos['cartao.pdf · página 1'] == 'image/jpeg' and tipos['ponto.csv'] == 'text/plain', f'a foto e a página vão em JPEG, a planilha em texto ({tipos})')
        csv = next(c['texto'] for c in ch if c['filename'] == 'ponto.csv')
        ok('Aba "Ponto"' in csv and '06:22 | 11:30' in csv and 'CICLANO' in csv, f'a hora do Excel vira texto ({csv!r})')
        fila = p.inner_text('#pFila')
        ok('cartão de FULANA DE TAL TESTE' in fila and 'comprovante de Fulana de Tal' in fila and 'não é cartão (uma nota fiscal)' in fila, f'a fila diz o que veio de cada pedaço ({fila[:200]!r})')

        print('2. A revisão')
        ok(p.input_value('#pComp') == '2026-12' and p.input_value('#pDe') == '2026-12-01' and p.input_value('#pAte') == '2026-12-10', f'a competência e o período dos cartões ({p.input_value("#pComp")}, {p.input_value("#pDe")} a {p.input_value("#pAte")})')
        ok(p.locator('#pLinhas tr[data-c]').count() == 4, f'um cartão por linha ({p.locator("#pLinhas tr[data-c]").count()})')
        fu = linha(p, 'FULANA DE TAL TESTE')
        ok(fu.locator('[data-func]').input_value() == 'f1' and 'achado pelo nome parecido' in fu.inner_text(), 'o nome inteiro do cartão acha o primeiro nome do cadastro, com o aviso')
        ok(fu.locator('[data-marca]').is_checked() and '✓ fecha com os totais' in fu.inner_text(), 'a soma fecha: marcado pra fazer o recibo')
        tds = fu.locator('td').all_inner_texts()
        ok(tds[3].startswith('68:25') and tds[5].startswith('7:20') and tds[7].startswith('4:35'), f'as horas, o descanso e as faltas do cartão ({tds[3:8]})')
        ok(tds[9] == 'R$ 644,00', f'o total do recibo, com o arredondamento (68:25 + 7:20 a R$ 8,50 = 643,87) ({tds[9]!r})')
        me = linha(p, 'MENSALISTA DE TESTE')
        ok(me.locator('[data-func]').input_value() == 'f2' and me.locator('[data-marca]').is_checked(), 'o mensalista achado e marcado')
        pn = linha(p, 'PESSOA NOVA DE TESTE')
        ok(pn.locator('[data-func]').input_value() == '' and not pn.locator('[data-marca]').is_checked() and pn.locator('[data-marca]').is_disabled(), 'quem não está no cadastro fica sem funcionário, desmarcado')
        ci = p.locator('#pLinhas tr[data-c]').nth(3)
        ok(ci.locator('[data-func]').input_value() == 'f3' and '⚠ não fecha' in ci.inner_text() and not ci.locator('[data-marca]').is_checked(), f'a leitura que pulou um dia: não fecha, desmarcada ({ci.inner_text()[:160]!r})')
        ok('NORMAIS (dias 63:20, total 73:00)' in ci.inner_text(), 'diz a coluna e a diferença')
        ok('Não é cartão ponto' in p.inner_text('#pSoltos') and 'uma nota fiscal' in p.inner_text('#pSoltos'), 'o que não é cartão aparece à parte')
        res = p.inner_text('#pResumo')
        ok('4 cartões' in res and '3 com o funcionário achado' in res and '3 fecham' in res and '1 comprovante' in res and 'marcados: 2' in res, f'o resumo ({res!r})')
        ok(p.inner_text('#pCriar') == 'Criar os 2 recibos' and p.is_enabled('#pCriar'), 'o botão diz quantos')

        print('3. Os dias')
        fu.locator('[data-dias]').click()
        det = p.locator('#pLinhas tr.fp-pt-det').first.inner_text()
        ok('10/12 qui' in det and '11:30*' in det and 'Totais' in det and '68:25' in det, 'as marcações (a manual com *) e os totais')
        ok('Declaração de comparecimento em 07/12, das 13:50 às 14:50 (comprovante não paga a hora)' in det, 'o comprovante no cartão de quem o trouxe, com a regra do escritório')
        ok('Marcação lançada à mão (*) em 10/12' in det, 'os dias com marcação à mão')

        print('4. O descanso')
        p.select_option('#pDsr', 'sugestao')
        tds = linha(p, 'FULANA DE TAL TESTE').locator('td').all_inner_texts()
        ok(tds[5].startswith('7:20') and 'pelos domingos e feriados' in tds[5], f'todo domingo e feriado de 01/12 a 10/12: 1 domingo, 7:20 ({tds[5]!r})')
        p.select_option('#pDsr', 'cartao')

        print('5. Cadastrar quem está no cartão')
        linha(p, 'PESSOA NOVA DE TESTE').locator('[data-func]').select_option('__novo')
        p.wait_for_selector('#ovFunc.is-open', timeout=3000)
        ok(p.input_value('#fNome') == 'PESSOA NOVA DE TESTE' and p.input_value('#fAdmissao') == '2026-11-25', 'a janela do funcionário com o nome e a admissão do cartão')
        p.fill('#fValor', '9,00')
        p.click('#fSalvar')
        p.wait_for_selector('#ovFunc:not(.is-open)', state='attached', timeout=3000)
        pn = linha(p, 'PESSOA NOVA DE TESTE')
        novo = p.evaluate("window.__mockDb.folha_funcionarios.find(f => f.nome === 'PESSOA NOVA DE TESTE').id")
        ok(pn.locator('[data-func]').input_value() == novo and pn.locator('[data-marca]').is_checked(), 'gravado, vira o funcionário da linha, marcado')

        print('6. Abrir o recibo')
        linha(p, 'FULANA DE TAL TESTE').locator('[data-abrir]').click()
        p.wait_for_selector('#ovRec.is-open', timeout=3000)
        evs = p.eval_on_selector_all('#rLinhas tr[data-i]', 'els => els.map(e => e.querySelector(".fp-ev").textContent)')
        ok(evs == ['Horas normais', 'Descanso remunerado'] and p.input_value('#rLinhas [data-q="0"]') == '68:25' and p.input_value('#rLinhas [data-q="1"]') == '7:20', f'o editor com as linhas do cartão ({evs})')
        ok(p.input_value('#rComp') == '2026-12' and p.input_value('#rDe') == '2026-12-01' and p.input_value('#rAte') == '2026-12-10', 'a competência e o período do leitor')
        ok(int(p.evaluate("getComputedStyle(document.getElementById('ovRec')).zIndex")) > int(p.evaluate("getComputedStyle(document.getElementById('ovPonto')).zIndex")), 'o recibo abre por cima do leitor')
        p.click('#rCancelar')
        p.wait_for_selector('#ovRec:not(.is-open)', state='attached', timeout=3000)
        ok(p.is_visible('#ovPonto'), 'fechar o recibo volta pro leitor')

        print('7. Criar os recibos')
        ok(p.inner_text('#pCriar') == 'Criar os 3 recibos', f'três marcados ({p.inner_text("#pCriar")!r})')
        p.click('#pCriar')
        p.wait_for_function("() => window.__mockDb.folha_recibos.length === 3", timeout=5000)
        recs = p.evaluate("JSON.parse(JSON.stringify(window.__mockDb.folha_recibos))")
        r1 = next(r for r in recs if r['funcionario_id'] == 'f1')
        ok(r1['tipo'] == 'mensal' and r1['competencia'] == '2026-12' and r1['periodo_de'] == '2026-12-01' and r1['periodo_ate'] == '2026-12-10', 'a folha mensal de dezembro, de 01/12 a 10/12')
        ok([i['ev'] for i in r1['itens']] == ['horas', 'dsr'] and abs(r1['itens'][0]['q'] - (68 + 25 / 60)) < 1e-6 and r1['itens'][0]['v'] == 58154 and r1['total'] == 644,
           f'as horas e o descanso do cartão, com o valor de cada linha ({r1["itens"]}, {r1["total"]})')
        ok(r1['observacao'].startswith('Do cartão ponto (pontos.zip › foto1.png), lido em 10/12/2026'), f'a origem na observação ({r1["observacao"]!r})')
        r2 = next(r for r in recs if r['funcionario_id'] == 'f2')
        ok([i['ev'] for i in r2['itens']] == ['salario', 'faltas'] and r2['itens'][0]['q'] == 10 and abs(r2['itens'][1]['q'] - (1 + 46 / 60)) < 1e-6,
           f'o mensalista: 10 dias de salário (01/12 a 10/12) e as faltas descontadas ({r2["itens"]})')
        ok(any('Criar os 3 recibos da folha mensal de dezembro de 2026' in d for d in dialogos), 'pergunta antes de criar')
        ok(p.input_value('#competencia') == '2026-12' and p.locator('#lista .fp-chip').count() == 3, 'a lista vai pra dezembro, com os recibos')
        ok('já tem a folha mensal de dezembro de 2026' in linha(p, 'FULANA DE TAL TESTE').inner_text() and linha(p, 'FULANA DE TAL TESTE').locator('[data-marca]').is_disabled(), 'a linha diz que já tem a folha mensal')
        ok('3 recibos criados em dezembro de 2026' in p.inner_text('#pResumo'), f'o aviso do que foi feito ({p.inner_text("#pResumo")[:80]!r})')
        ok(p.inner_text('#pCriar') == 'Criar os recibos' and p.is_disabled('#pCriar'), 'nada mais marcado')

        print('8. A função de antes')
        p.click('#pFechar')
        p.reload()
        p.wait_for_selector('#painel:not([hidden])', timeout=8000)
        p.evaluate('window.__funcaoVelha = true; window.__chamadas = []')
        p.click('#btnPonto')
        p.set_input_files('#pArquivos', [str(tmp / 'pontos.zip')])
        p.wait_for_function("() => /falta publicar/.test(document.getElementById('pErro').textContent)", timeout=8000)
        ok(p.evaluate('window.__chamadas.length') <= 2 and 'cartão' not in p.inner_text('#pLinhas'), 'para na primeira resposta da função de antes, sem nenhum cartão')
        ok(p.is_hidden('#pRevisao'), 'sem revisão')

        print('9. Texto de fora')
        ok(p.evaluate('window.__pego') is None, 'o nome com <img onerror> entra como texto')

        print('10. A planilha de frios do DP')
        p.click('#pFechar')
        p.click('#btnPlanilha')
        p.wait_for_selector('#ovPlan.is-open', timeout=3000)
        ok(p.is_disabled('#iImportar'), 'sem planilha, nada a importar')
        p.set_input_files('#iArquivo', str(tmp / 'frios.xlsx'))
        p.wait_for_selector('#iRevisao:not([hidden])', timeout=5000)
        linhas = p.locator('#iLinhas tr').all_inner_texts()
        ok(len(linhas) == 4, f'a lista de agora, sem as antigas ({len(linhas)})')
        ok('O valor muda: R$ 8,50 por hora → R$ 9,00 por hora' in linhas[0] and 'no cadastro como' not in linhas[0], f'FULANA: o valor muda ({linhas[0]!r})')
        ok('Já está no cadastro' in linhas[1], 'o mensalista igual')
        ok('Entra no cadastro' in linhas[2] and p.locator('#iLinhas tr').nth(2).locator('[data-tipo]').input_value() == 'hora', 'a pessoa nova entra, por hora (R$ 10,50)')
        ok('Sem o valor na planilha' in linhas[3] and not p.locator('#iLinhas tr').nth(3).locator('[data-marca]').is_checked(), 'sem o valor: não entra sozinho')
        res = p.inner_text('#iResumo')
        ok('4 na planilha (aba FUNCIONÁRIOS)' in res and '1 novo' in res and '1 com o valor novo' in res and '1 já igual' in res and '1 sem o valor' in res and 'As 2 linhas das listas antigas' in res, f'o resumo ({res!r})')
        ok('No cadastro e não na planilha: CICLANO' in p.inner_text('#iFora'), f'quem está no cadastro e não na planilha ({p.inner_text("#iFora")!r})')
        p.locator('#iLinhas tr').nth(3).locator('[data-valor]').fill('2.000,00')
        p.locator('#iLinhas tr').nth(3).locator('[data-valor]').dispatch_event('change')
        ok('Entra no cadastro' in p.locator('#iLinhas tr').nth(3).inner_text() and p.locator('#iLinhas tr').nth(3).locator('[data-tipo]').input_value() == 'hora', 'preenchido o valor, entra')
        p.locator('#iLinhas tr').nth(3).locator('[data-tipo]').select_option('mes')
        ok(p.inner_text('#iImportar') == 'Importar 3 funcionários', f'o botão diz quantos ({p.inner_text("#iImportar")!r})')
        p.click('#iImportar')
        p.wait_for_function("() => /Pronto/.test(document.getElementById('iAviso').textContent)", timeout=5000)
        fs = p.evaluate("JSON.parse(JSON.stringify(window.__mockDb.folha_funcionarios))")
        nova = next((f for f in fs if f['nome'] == 'NOVA PESSOA <b>X</b>'), None)
        sem = next((f for f in fs if f['nome'] == 'SEM VALOR DE TESTE'), None)
        ok(nova and nova['valor'] == 10.5 and nova['tipo_valor'] == 'hora' and nova['horas_semana'] == 44 and nova['observacao'] == 'Importado da planilha frios.xlsx em 10/12/2026.', f'a pessoa nova gravada ({nova})')
        ok(sem and sem['valor'] == 2000 and sem['tipo_valor'] == 'mes', f'a do valor preenchido, por mês ({sem})')
        ok(next(f for f in fs if f['id'] == 'f1')['valor'] == 9, 'o valor novo da FULANA')
        ok(p.inner_text('#iAviso') == 'Pronto: 2 cadastrados e 1 com o valor novo.', f'o aviso ({p.inner_text("#iAviso")!r})')
        ok(all('Já está no cadastro' in t for t in p.locator('#iLinhas tr').all_inner_texts()) and p.is_disabled('#iImportar'), 'depois, tudo igual')
        ok(p.locator('#lista .fp-func').count() >= 5, 'a lista da empresa com os novos')
        ok(p.evaluate('window.__pego') is None and '<b>X</b>' in p.inner_text('#iLinhas'), 'o nome com HTML entra como texto')
        p.set_input_files('#iArquivo', str(tmp / 'frios-outra.xlsx'))
        p.wait_for_selector('#iRevisao:not([hidden])', timeout=5000)
        ok('Esta planilha é de A EMPRESA DA PLANILHA (CNPJ 11.111.111/1111-11)' in p.inner_text('#iAviso') and p.is_disabled('#iImportar'), f'a planilha de outra empresa não importa ({p.inner_text("#iAviso")!r})')
        p.click('#iAbrirOutra')
        p.wait_for_function("() => /Empresa trocada/.test(document.getElementById('iAviso').textContent)", timeout=5000)
        ok(p.inner_text('#empNome') == 'EMPRESA EXEMPLO LTDA' and 'Entra no cadastro' in p.inner_text('#iLinhas') and p.is_enabled('#iImportar'), 'abre a empresa da planilha e refaz o plano lá')
        p.click('#iFechar')

        print('11. A foto de lado')
        p.evaluate('window.__funcaoVelha = false; window.__chamadas = []')
        p.click('#btnPonto')
        p.wait_for_selector('#ovPonto.is-open', timeout=3000)
        p.set_input_files('#pArquivos', [str(tmp / 'deitada.png'), str(tmp / 'teimosa.png')])
        p.wait_for_function("() => window.__chamadas.length >= 5 && !/lendo|na fila|Abrindo/.test(document.getElementById('pFila').textContent)", timeout=15000)
        ch = p.evaluate('window.__chamadas')
        dei = [(c['dims'], c['cor']) for c in ch if c['filename'] == 'deitada.png']
        tei = [(c['dims'], c['cor']) for c in ch if c['filename'] == 'teimosa.png']
        ok(dei == [('40x20', 'vermelho'), ('20x40', 'azul')], f'de lado com o topo à direita: girada com a direita pra cima e lida de novo, de pé ({dei})')
        ok(tei == [('40x20', 'vermelho'), ('20x40', 'vermelho'), ('40x20', 'azul')], f'a que segue de lado: girada 2 vezes (a esquerda pra cima, cada vez) e não mais ({tei})')
        fila = p.inner_text('#pFila')
        ok('deitada.png: cartão de DEITADA DE TESTE' in fila, f'a girada vira o cartão ({fila!r})')
        ok('teimosa.png: a foto continua de lado depois de girada: tire a foto de novo, com o cartão de pé' in fila, 'a que segue de lado volta com o aviso')
        ok(p.locator('#pLinhas tr[data-c]').count() == 1, 'só a girada entra na revisão')
        ok(p.locator('#pFila [data-reler]').count() == 0, 'a foto que segue de lado não volta pro Ler de novo (pede outra foto)')

        print('12. A leitura que falha')
        p.evaluate('window.__chamadas = []')
        p.set_input_files('#pArquivos', [str(tmp / 'falha-uma.png'), str(tmp / 'falha-duas.png')])
        p.wait_for_function("() => window.__chamadas.length >= 4 && !/lendo|na fila|Abrindo/.test(document.getElementById('pFila').textContent)", timeout=15000)
        ch = p.evaluate('window.__chamadas')
        conta = lambda nome: len([c for c in ch if c['filename'] == nome])
        fila = p.inner_text('#pFila')
        ok(conta('falha-uma.png') == 2 and 'falha-uma.png: cartão de UMA FALHA DE TESTE' in fila, f'a que falha uma vez é lida na nova tentativa, sozinha ({conta("falha-uma.png")} chamadas)')
        ok(conta('falha-duas.png') == 2 and 'falha-duas.png: a leitura com IA não respondeu: tente de novo em instantes' in fila, f'a que falha de novo fica com o aviso, depois de uma nova tentativa só ({conta("falha-duas.png")} chamadas)')
        bt = p.locator('#pFila [data-reler]')
        ok(bt.count() == 1 and bt.inner_text() == 'Ler de novo o que não foi lido', f'o botão pra ler de novo o que falhou ({bt.all_inner_texts()})')
        bt.click()
        p.wait_for_function("() => /falha-duas.png: cartão de DUAS FALHAS DE TESTE/.test(document.getElementById('pFila').textContent)", timeout=10000)
        ch = p.evaluate('window.__chamadas')
        ok(len([c for c in ch if c['filename'] == 'falha-duas.png']) == 3 and len([c for c in ch if c['filename'] == 'falha-uma.png']) == 2, 'lê de novo só o que falhou, sem soltar os arquivos outra vez')
        ok(p.locator('#pFila [data-reler]').count() == 0, 'lido tudo, o botão sai')
        ok(linha(p, 'DUAS FALHAS DE TESTE').count() == 1 and linha(p, 'UMA FALHA DE TESTE').count() == 1, 'os dois cartões na revisão')
        p.evaluate('window.__chamadas = []')
        p.set_input_files('#pArquivos', [str(tmp / 'porque-recusado.png')])
        p.wait_for_function("() => window.__chamadas.length >= 2 && !/lendo|na fila|Abrindo/.test(document.getElementById('pFila').textContent)", timeout=15000)
        fila = p.inner_text('#pFila')
        ok('porque-recusado.png: A imagem não abriu: mande outra foto' in fila, f'a recusa com o porquê da função aparece com ele, não como "não respondeu" ({fila[-200:]!r})')
        p.click('#pFechar')

        b.close()
    srv.shutdown()
    print('\nErros de JavaScript:', 'nenhum' if not erros else '')
    for e in erros: print('  ', e)
    if erros: falhas_js = len(erros)
    else: falhas_js = 0
    total = falhas + falhas_js
    print('\n' + (str(total) + ' falha(s).' if total else 'Tudo certo.'))
    sys.exit(1 if total else 0)

if __name__ == '__main__':
    main()
