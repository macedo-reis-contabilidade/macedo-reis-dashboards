"""
Teste do módulo único de tarefas recorrentes por setor (assets/js/rotinas-setor.js) — sem login e sem banco
(mesmo mock do conferir.py, dados inventados: rotinas rm1 [dp] e rm2 [contabil], vínculos tr1/tr2, avulsa tr3).

    python tests/harness/rotinas-setor.py

Confere, nos temas escuro e claro:
  Contábil (contabil-regras.html, que desde 09/11/2026 leva pra aba Recorrentes de contabil-tarefas.html)
    1. lista só as rotinas do Contábil (a do DP não aparece) + a avulsa "criada pela Nova tarefa";
    2. caminho da página aponta pro Contábil;
    3. vincular empresa grava em tarefas_recorrentes com setor 'contabil', a rotina, o título, dia e responsável;
       sem responsável não grava;
    4. "+ Rotina" cria a rotina no setor 'contabil';
    5. "transformar em rotina" (avulsa) cria a rotina no Contábil e passa o vínculo pra ela.
  DP (dp-regras.html)
    6. lista só a rotina do DP; vincular grava com setor 'dp'.
   11. pelos dias úteis (04/11/2026, a folha no 5º dia útil): "Contar pelos dias úteis" troca o campo por "Qual dia
       útil", tira a caixa do fim de semana, a dica explica a conta da CLT (o sábado conta, caiu no sábado vem na sexta)
       com a data deste mês pela conta de dias-uteis.js; grava dia_util_n sem o dia do mês, a lista mostra "5º dia útil
       de cada mês", editar abre pelos dias úteis e voltar pro dia do mês limpa o dia útil.
  Hub (contabil.html)
    7. não tem mais o card "Tarefas recorrentes" (09/11/2026: as recorrentes viraram a aba das Tarefas), e o card
       Tarefas fala da aba Recorrentes.
  Financeiro (financeiro-regras.html e financeiro.html)
    8. caminho aponta pro Financeiro; não mostra rotinas de outros setores; "+ Rotina" cria no setor 'financeiro';
       a lista de responsável começa pelo Samuel;
    9. o hub do Financeiro também: sem o card "Tarefas recorrentes", o card Tarefas fala da aba Recorrentes.
  Fiscal (fiscal-regras.html, com regras sem rotina semeadas só aqui)
   10. grupo em que todas as regras vieram da Análise fiscal (origem 'analise') sai "· da Análise fiscal"; o grupo
       misturado (Análise + Nova tarefa) continua "· criada pela Nova tarefa".
  A próxima tarefa (só no tema escuro)
   12. a regra com tarefa pendente mostra a data dela; sem ler as tarefas, o traço (não "nasce até 31 dias antes").
Termina com código 1 se alguma checagem falhar. Pré-requisito: pip install playwright e python -m playwright install chromium
"""
import sys, json, pathlib
sys.dont_write_bytecode = True
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from conferir import montar_site, servir, FOTOS

# regras do Fiscal sem rotina (avulsas): duas só da Análise fiscal e um grupo misturado — semeadas por uma armadilha em
# window.__mockDb, só no passo 10
def R(i, titulo, cli, origem):
    return {'id': 'tra%d' % i, 'modelo_id': None, 'setor': 'fiscal', 'titulo': titulo, 'cliente_id': cli, 'clientes': {'nome_principal': 'EMPRESA %d (TESTE)' % i},
            'periodicidade': 'mensal', 'dia_vencimento': 20, 'mes_vencimento': None, 'dia_util': True, 'responsavel': 'Thalia', 'observacao': None, 'origem': origem, 'ativo': True}
SEMEAR_ANALISE = """
(() => { const REGRAS = %s; let db;
  Object.defineProperty(window, '__mockDb', { configurable: true, get() { return db; }, set(v) { db = v; v.tarefas_recorrentes.push(...REGRAS); } });
})();
""" % json.dumps([R(1, 'DCTFWEB (TESTE ANÁLISE)', 'c1', 'analise'), R(2, 'DCTFWEB (TESTE ANÁLISE)', 'c2', 'analise'),
                   R(3, 'GIA (TESTE MISTA)', 'c1', 'analise'), R(4, 'GIA (TESTE MISTA)', 'c2', 'manual')], ensure_ascii=False)

falhas = 0
def ok(cond, msg):
    global falhas
    print(('  ✓ ' if cond else '  ✗ ') + msg)
    if not cond: falhas += 1

def abrir(b, base, tema, pagina, erros, respostas=None, semear=None):
    p = b.new_page(viewport={'width': 1400, 'height': 900})
    p.on('pageerror', lambda e: erros.append(f'{tema} {pagina}: {e}'))
    dialogos = []
    def trata(d):
        dialogos.append(d.message)
        if d.type == 'prompt' and respostas: d.accept(respostas.pop(0))
        else: d.accept()
    p.on('dialog', trata)
    p.add_init_script(f"localStorage.setItem('mr_tema', '{tema}'); (() => {{ const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) {{ return String(k).startsWith('mr_tour_') ? 'ok' : g.call(this, k); }}; }})()")
    if semear: p.add_init_script(semear)
    p.goto(base + pagina); p.wait_for_timeout(1500)
    return p, dialogos

def vincular(p, busca, cliente_id, dia, resp):
    p.click('#rvVinc'); p.wait_for_timeout(300)
    p.fill('#ovCli', busca); p.wait_for_timeout(700)
    p.click(f'#ovRes button[data-id="{cliente_id}"]'); p.wait_for_timeout(200)
    p.fill('#ovDia', str(dia))
    if resp: p.select_option('#ovResp', resp)
    p.click('#ovSalvar'); p.wait_for_timeout(700)

def main():
    from playwright.sync_api import sync_playwright
    montar_site(); FOTOS.mkdir(parents=True, exist_ok=True)
    srv, porta = servir(); base = f'http://127.0.0.1:{porta}/'
    erros = []
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        for tema in ('escuro', 'claro'):
            print(f'[{tema}] Contábil')
            p, dialogos = abrir(b, base, tema, 'contabil-regras.html', erros, respostas=['BALANCETE (TESTE)'])
            itens = p.locator('.rv-item').all_inner_texts()
            ok(any('CONCILIAÇÃO BANCÁRIA (TESTE)' in t for t in itens), '1. rotina do Contábil na lista')
            ok(any('EMISSÃO DE EXTRATOS (TESTE)' in t and 'criada pela Nova tarefa' in t for t in itens), '1. avulsa "criada pela Nova tarefa" na lista')
            ok(not any('FOLHA DE PAGAMENTO' in t for t in itens), '1. a rotina do DP não aparece no Contábil')
            ok(p.locator('.breadcrumb a[href="contabil.html"]').inner_text().strip() == 'Contábil', '2. caminho aponta pro Contábil')
            p.locator('.rv-item', has_text='CONCILIAÇÃO BANCÁRIA (TESTE)').click(); p.wait_for_timeout(400)
            ok('dia 10 de cada mês' in p.inner_text('#rvPainel') and 'Adaini' in p.inner_text('#rvPainel'), '3. vínculo existente aparece (dia 10, Adaini)')
            p.screenshot(path=str(FOTOS / f'rotinas-contabil-{tema}.png'))
            antes = p.evaluate("() => window.__mockDb.tarefas_recorrentes.length")
            vincular(p, 'com', 'c1', 15, None)
            ok(p.evaluate("() => window.__mockDb.tarefas_recorrentes.length") == antes, '3. sem responsável: nada gravado')
            ok(any('Escolha o responsável' in d for d in dialogos), '3. e avisa pra escolher o responsável')
            p.select_option('#ovResp', 'Adaini'); p.click('#ovSalvar'); p.wait_for_timeout(700)
            novo = p.evaluate("() => window.__mockDb.tarefas_recorrentes.find(v => v.cliente_id === 'c1' && v.modelo_id === 'rm2')")
            ok(bool(novo) and novo['setor'] == 'contabil' and novo['titulo'] == 'CONCILIAÇÃO BANCÁRIA (TESTE)' and novo['dia_vencimento'] == 15
               and novo['responsavel'] == 'Adaini' and novo['origem'] == 'rotina' and novo['periodicidade'] == 'mensal',
               '3. vínculo gravado: setor contabil, rotina, título, dia 15, Adaini, mensal')
            p.click('#rvNova'); p.wait_for_timeout(600)
            nova = p.evaluate("() => window.__mockDb.rotinas_modelo.find(r => r.nome === 'BALANCETE (TESTE)')")
            ok(bool(nova) and nova['setor'] == 'contabil', '4. "+ Rotina" cria no setor contabil')
            p.locator('.rv-item', has_text='EMISSÃO DE EXTRATOS (TESTE)').click(); p.wait_for_timeout(400)
            ok(p.locator('#rvVinc').is_hidden() and p.locator('#rvConv').count() == 1, '5. avulsa: sem "+ Vincular", com "transformar em rotina"')
            p.click('#rvConv'); p.wait_for_timeout(700)
            conv = p.evaluate("() => { const r = window.__mockDb.rotinas_modelo.find(x => x.nome === 'EMISSÃO DE EXTRATOS (TESTE)'); const v = window.__mockDb.tarefas_recorrentes.find(x => x.id === 'tr3'); return { setor: r && r.setor, liga: !!(r && v && v.modelo_id === r.id) }; }")
            ok(conv['setor'] == 'contabil' and conv['liga'], '5. virou rotina do Contábil, com o vínculo passado pra ela')
            p.close()

            print(f'[{tema}] DP')
            p, _ = abrir(b, base, tema, 'dp-regras.html', erros)
            itens = p.locator('.rv-item').all_inner_texts()
            ok(any('FOLHA DE PAGAMENTO (TESTE)' in t for t in itens) and not any('CONCILIAÇÃO' in t or 'EXTRATOS' in t for t in itens), '6. DP lista só a rotina do DP')
            p.locator('.rv-item', has_text='FOLHA DE PAGAMENTO (TESTE)').click(); p.wait_for_timeout(400)
            vincular(p, 'emp', 'c2', 20, 'Vitória')
            novo = p.evaluate("() => window.__mockDb.tarefas_recorrentes.find(v => v.cliente_id === 'c2' && v.modelo_id === 'rm1')")
            ok(bool(novo) and novo['setor'] == 'dp' and novo['responsavel'] == 'Vitória', '6. vincular no DP grava com setor dp')
            # 11. pelos dias úteis (04/11/2026: a folha da Vitória no 5º dia útil, contado como a CLT)
            p.locator('[data-ed="tr1"]').click(); p.wait_for_timeout(300)
            ok(p.locator('#ovTipoWrap').is_visible() and p.input_value('#ovTipo') == 'dia', '11. mensal: "Contar" aparece, pelo dia do mês')
            p.select_option('#ovTipo', 'util'); p.fill('#ovDia', '5'); p.wait_for_timeout(200)
            dica = p.inner_text('#ovUtilDica')
            esperado = p.evaluate("""async () => { const { nesimoDiaUtil } = await import('./assets/js/dias-uteis.js'); const { fmtData } = await import('./assets/js/rescisao-datas.js');
              const h = new Date(), m1 = h.getFullYear() + '-' + String(h.getMonth() + 1).padStart(2, '0'); return fmtData(nesimoDiaUtil(m1, 5)); }""")
            ok('o sábado conta' in dica and 'vem na sexta' in dica and bool(esperado) and esperado in dica, f'11. a dica explica a conta da CLT e dá a data deste mês ({esperado})')
            ok(p.locator('#ovUtilWrap').is_hidden() and p.inner_text('#ovDiaRot').startswith('Qual dia útil'), '11. pelos dias úteis: sem a caixa do fim de semana, o campo vira "Qual dia útil"')
            p.screenshot(path=str(FOTOS / f'rotinas-dia-util-{tema}.png'))
            p.click('#ovSalvar'); p.wait_for_timeout(700)
            v = p.evaluate("() => window.__mockDb.tarefas_recorrentes.find(x => x.id === 'tr1')")
            ok(v.get('dia_util_n') == 5 and v.get('dia_vencimento') is None and v.get('dia_util') is True, f'11. gravou o 5º dia útil, sem o dia do mês ({v})')
            ok('5º dia útil de cada mês' in p.inner_text('#rvPainel'), '11. a lista mostra "5º dia útil de cada mês"')
            p.locator('[data-ed="tr1"]').click(); p.wait_for_timeout(300)
            ok(p.input_value('#ovTipo') == 'util' and p.input_value('#ovDia') == '5', '11. editar de novo abre pelos dias úteis, no 5')
            p.select_option('#ovTipo', 'dia'); p.fill('#ovDia', '20'); p.click('#ovSalvar'); p.wait_for_timeout(700)
            v = p.evaluate("() => window.__mockDb.tarefas_recorrentes.find(x => x.id === 'tr1')")
            ok(v.get('dia_util_n') is None and v.get('dia_vencimento') == 20, '11. de volta pro dia do mês: dia 20, sem o dia útil')
            p.close()

            print(f'[{tema}] Hub do Contábil')
            p, _ = abrir(b, base, tema, 'contabil.html', erros)
            ok(p.locator('a.dashboard-card[href="contabil-regras.html"]').count() == 0, '7. sem o card "Tarefas recorrentes" no hub do Contábil')
            card = p.locator('a.dashboard-card[href="contabil-tarefas.html"]')
            ok(card.count() == 1 and 'aba Recorrentes' in card.inner_text(), '7. o card Tarefas do Contábil fala da aba Recorrentes')
            p.screenshot(path=str(FOTOS / f'hub-contabil-{tema}.png'))
            p.close()

            print(f'[{tema}] Financeiro')
            p, _ = abrir(b, base, tema, 'financeiro-regras.html', erros, respostas=['CONFERÊNCIA DE BOLETOS (TESTE)'])
            ok(p.locator('.breadcrumb a[href="financeiro.html"]').inner_text().strip() == 'Financeiro', '8. caminho aponta pro Financeiro')
            itens = p.locator('.rv-item').all_inner_texts()
            ok(not any(x in t for t in itens for x in ('CONCILIAÇÃO', 'FOLHA', 'EXTRATOS')), '8. não mostra rotinas de outros setores')
            ok(p.evaluate("() => [...document.querySelectorAll('#ovResp option')].map(o => o.textContent)[1]") == 'Samuel', '8. lista de responsável começa pelo Samuel')
            p.click('#rvNova'); p.wait_for_timeout(600)
            nova = p.evaluate("() => window.__mockDb.rotinas_modelo.find(r => r.nome === 'CONFERÊNCIA DE BOLETOS (TESTE)')")
            ok(bool(nova) and nova['setor'] == 'financeiro', '8. "+ Rotina" cria no setor financeiro')
            p.close()
            p, _ = abrir(b, base, tema, 'financeiro.html', erros)
            ok(p.locator('a.dashboard-card[href="financeiro-regras.html"]').count() == 0, '9. sem o card "Tarefas recorrentes" no hub do Financeiro')
            card = p.locator('a.dashboard-card[href="financeiro-tarefas.html"]')
            ok(card.count() == 1 and 'aba Recorrentes' in card.inner_text(), '9. o card Tarefas do Financeiro fala da aba Recorrentes')
            p.screenshot(path=str(FOTOS / f'hub-financeiro-{tema}.png'))
            p.close()

            print(f'[{tema}] Fiscal: regras da Análise fiscal')
            p, _ = abrir(b, base, tema, 'fiscal-regras.html', erros, semear=SEMEAR_ANALISE)
            item = lambda nome: (p.locator('.rv-item', has_text=nome).all_inner_texts() or [''])[0]
            so, mista = item('DCTFWEB (TESTE ANÁLISE)'), item('GIA (TESTE MISTA)')
            ok('da Análise fiscal' in so and 'Nova tarefa' not in so, f'10. grupo só da Análise: "· da Análise fiscal" ({so!r})')
            ok('criada pela Nova tarefa' in mista and 'Análise' not in mista, f'10. grupo misturado: continua "· criada pela Nova tarefa" ({mista!r})')
            p.close()

            if tema == 'escuro':
                # 12. a próxima tarefa de cada regra (20/12/2026: lida de 150 em 150 regras, ao mesmo tempo); a que não se
                # lê sai como traço — antes, "nasce até 31 dias antes", como se a tarefa não existisse
                print(f'[{tema}] A próxima tarefa de cada regra')
                p, _ = abrir(b, base, tema, 'contabil-regras.html', erros)
                p.locator('.rv-item', has_text='CONCILIAÇÃO BANCÁRIA (TESTE)').click(); p.wait_for_timeout(400)
                esperado = p.evaluate("""() => { const t = window.__mockDb.tarefas.find(x => x.regra_id === 'tr2' && x.status === 'pendente');
                  return t.prazo.slice(0, 10).split('-').reverse().join('/'); }""")
                ok(esperado in p.inner_text('#rvPainel'), f'12. a próxima tarefa da regra aparece ({esperado})')
                p.close()
                p, _ = abrir(b, base, tema, 'contabil-regras.html', erros, semear="window.__mockErroTabela = { tarefas: 'TypeError: Failed to fetch' };")
                p.locator('.rv-item', has_text='CONCILIAÇÃO BANCÁRIA (TESTE)').click(); p.wait_for_timeout(400)
                celulas = [c.strip() for c in p.locator('#rvPainel td.dim').all_inner_texts()]
                ok('nasce até 31 dias antes' not in p.inner_text('#rvPainel') and '—' in celulas,
                   f'12. sem ler as tarefas: o traço, não "nasce até 31 dias antes" ({celulas})')
                p.close()
        b.close()
    srv.shutdown()
    ok(not erros, 'nenhum erro de JavaScript' + (': ' + '; '.join(erros[:3]) if erros else ''))
    print('\nResultado:', 'TUDO OK' if not falhas else f'{falhas} FALHA(S)')
    sys.exit(1 if falhas else 0)

if __name__ == '__main__':
    main()
