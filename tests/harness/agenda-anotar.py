"""Anotar uma tarefa na Agenda (20/12/2026): a linha em cima da lista do dia — escreve e o Enter grava a tarefa no dia
aberto, da pessoa do filtro de responsável, com o "Desfazer". E a Nova tarefa da Agenda, que passou a gravar sem
recarregar a página. Sem login e sem banco: o mock do conferir.py, com o relógio parado numa terça-feira (22/12/2026) e as
tarefas inventadas.

    python tests/harness/agenda-anotar.py

Confere:
  1. a linha em cima da lista, alinhada com ela, com "Anotar uma tarefa pra hoje"; o botão Anotar só com texto;
  2. o Enter grava: a tarefa no banco (hoje, de quem entrou, no setor "geral", média, pendente, com a linha no
     histórico), na lista na hora (com o contorno), o campo vazio e com o foco, e o aviso com o "Desfazer", que tira;
  3. o que está digitado e o foco ficam quando a lista se redesenha (o assistente mudou tarefas);
  4. amanhã e quinta: o texto diz o dia e a tarefa vai pra ele; no dia que passou, na Semana, nas listas de todas as
     datas e na busca, a linha some;
  5. com o filtro em outra pessoa e num setor: "Anotar uma tarefa da Vitória pra hoje", e a tarefa é dela, no setor;
  6. o Esc limpa o texto (e, vazio, tira o foco);
  7. a gravação que falha: o aviso em português e o texto fica no campo;
  8. a Nova tarefa da Agenda grava sem recarregar a página, com o aviso "Tarefa criada.", e o responsável já vem
     escolhido (a pessoa do filtro; sem filtro, quem entrou);
  9. o celular: nada passa da largura;
 10. os atalhos do teclado: o N (a linha de anotar, sem a letra no campo), as setas, o H, o S e o D, a /; a letra dentro
     de um campo é só letra; com uma janela aberta, nada; os botões dizem a tecla;
 11. a data no fim do texto: "… sexta" mostra o dia (com o feriado) e grava pra ele, com o título sem a data; o × não usa
     a data (e ela volta quando o texto muda); "as notas de sexta" não muda nada; "até o dia 28"; o Esc limpa;
e nenhum erro de JavaScript. Termina com código 1 se alguma checagem falhar.
Pré-requisito: pip install playwright e python -m playwright install chromium
"""
import sys, json, pathlib
sys.dont_write_bytecode = True
try: sys.stdout.reconfigure(encoding='utf-8')
except Exception: pass
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from conferir import montar_site, servir

TERCA = '2026-12-22T10:00:00'
TOUR = "(() => { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).startsWith('mr_tour_') ? 'ok' : g.call(this, k); }; })()"

def T(id, titulo, setor, prazo, prio, posicao, **extra):
    t = {'id': id, 'titulo': titulo, 'setor': setor, 'responsavel': 'Samuel', 'prazo': prazo, 'status': 'pendente', 'prioridade': prio,
         'cliente_id': None, 'proposta_id': None, 'hora': None, 'transicao_id': None, 'posicao': posicao, 'clientes': None,
         'concluida_em': None, 'concluida_por': None}
    t.update(extra)
    return t

TAREFAS = [
    T('an1', 'Revisar o contrato de prestação (teste)', 'comercial', '2026-12-22', 'alta', 10),
    T('an2', 'Conferir o extrato do mês (teste)', 'financeiro', '2026-12-22', 'media', 20),
]
SEMEAR = """
(() => {
  const EXTRA = %s;
  let db;
  Object.defineProperty(window, '__mockDb', { configurable: true, get() { return db; }, set(v) { db = v; v.tarefas = v.tarefas.concat(EXTRA.map(t => ({ ...t }))); } });
})();
""" % json.dumps(TAREFAS, ensure_ascii=False)

falhas = 0
def ok(cond, msg):
    global falhas
    print(('  ✓ ' if cond else '  ✗ ') + msg)
    if not cond: falhas += 1

def main():
    from playwright.sync_api import sync_playwright
    montar_site()
    srv, porta = servir(); base = f'http://127.0.0.1:{porta}/'
    erros = []
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        p = b.new_page(viewport={'width': 1440, 'height': 1000})
        p.clock.set_fixed_time(TERCA)
        p.add_init_script(TOUR)
        p.add_init_script(SEMEAR)
        p.on('pageerror', lambda e: erros.append(str(e)))
        def esperar_toast(comeco):
            p.wait_for_function("c => { const e = document.querySelector('#agToast.on span'); return e && e.textContent.startsWith(c); }", arg=comeco, timeout=6000)
            return ' '.join(p.text_content('#agToast span').split())
        ph = lambda: p.get_attribute('#agAnotarTxt', 'placeholder')
        visivel = lambda: p.is_visible('#agAnotarLinha')
        focado = lambda: p.evaluate("() => document.activeElement && document.activeElement.id") == 'agAnotarTxt'
        anotadas = lambda titulo: p.evaluate("t => window.__mockDb.tarefas.filter(x => x.titulo === t).map(x => ({ id: x.id, prazo: x.prazo, responsavel: x.responsavel, setor: x.setor, prioridade: x.prioridade, status: x.status }))", titulo)

        p.goto(base + 'agenda.html')
        p.wait_for_selector('#agResto .ag-linha[data-taskid="an2"]', timeout=10000)

        print('1. A linha em cima da lista')
        ok(visivel() and ph() == 'Anotar uma tarefa pra hoje' and p.get_attribute('#agAnotarTxt', 'aria-label') == 'Anotar uma tarefa pra hoje',
           f'1. "Anotar uma tarefa pra hoje" ({ph()!r})')
        geo = p.evaluate("() => { const a = document.querySelector('#agAnotar').getBoundingClientRect(), c = document.querySelector('.ag-dia-col').getBoundingClientRect(); return [Math.round(a.left), Math.round(c.left), Math.round(a.right), Math.round(c.right), Math.round(a.bottom), Math.round(c.top)]; }")
        ok(abs(geo[0] - geo[1]) <= 1 and abs(geo[2] - geo[3]) <= 1 and geo[4] < geo[5], f'1. alinhada com a lista do dia, em cima dela ({geo})')
        ok(not p.is_visible('#agAnotarOk'), '1. sem texto, sem o botão Anotar')
        # o foco esconde a tecla N; ela fica antes do Detalhes, senão o botão sairia de baixo do ponteiro no meio do clique
        det = lambda: p.evaluate("() => Math.round(document.getElementById('agAnotarDet').getBoundingClientRect().left)")
        p.evaluate("() => document.activeElement && document.activeElement.blur()")
        antes, tecla = det(), p.is_visible('.ag-anotar-tecla')
        p.click('#agAnotarTxt')
        ok(tecla and not p.is_visible('.ag-anotar-tecla') and det() == antes, f'1. com o foco na linha, o N some e o Detalhes não sai do lugar ({antes}, {det()})')
        p.keyboard.type('Ligar pro contador da padaria (teste)')
        ok(p.is_visible('#agAnotarOk'), '1. com texto, o botão Anotar')

        print('2. O Enter grava')
        p.keyboard.press('Enter')
        t = esperar_toast('Anotada')
        a = anotadas('Ligar pro contador da padaria (teste)')
        ok(t == 'Anotada pra hoje.' and p.is_visible('#agToastDesf'), f'2. o aviso, com o "Desfazer" ("{t}")')
        ok(len(a) == 1 and a[0]['prazo'] == '2026-12-22' and a[0]['responsavel'] == 'Samuel' and a[0]['setor'] == 'geral'
           and a[0]['prioridade'] == 'media' and a[0]['status'] == 'pendente', f'2. a tarefa: hoje, de quem entrou, geral, média, pendente ({a})')
        nid = a[0]['id'] if a else ''
        hist = p.evaluate("id => window.__mockDb.tarefa_historico.filter(h => String(h.tarefa_id) === String(id)).map(h => h.descricao)", nid)
        ok(hist == ['Tarefa anotada na Agenda.'], f'2. a linha no histórico ({hist})')
        ok(p.is_visible(f'#agResto [data-taskid="{nid}"]'), '2. na lista, na hora')
        ok(p.evaluate("id => !!document.querySelector(`[data-taskid=\"${id}\"].ag-recem`)", nid), '2. com o contorno de quem acabou de chegar')
        ok(p.input_value('#agAnotarTxt') == '' and focado(), '2. o campo vazio e com o foco, pra anotar a próxima')
        p.click('#agToastDesf')
        t = esperar_toast('Tirei')
        ok(t == 'Tirei a tarefa anotada.' and not anotadas('Ligar pro contador da padaria (teste)'), f'2. "Desfazer" tira a tarefa ("{t}")')
        ok(not p.query_selector(f'[data-taskid="{nid}"]'), '2. e ela sai da lista')

        print('3. O texto e o foco ficam quando a lista se redesenha')
        p.click('#agAnotarTxt')
        p.keyboard.type('Pela metade')
        p.evaluate("() => window.dispatchEvent(new CustomEvent('mr:tarefas-mudaram'))")
        p.wait_for_selector('#agResto .ag-linha[data-taskid="an2"]', timeout=6000)
        p.wait_for_timeout(200)
        ok(p.input_value('#agAnotarTxt') == 'Pela metade' and focado() and visivel(), '3. depois de a lista se refazer, o texto e o foco seguem')
        p.keyboard.press('Escape')
        ok(p.input_value('#agAnotarTxt') == '' and focado(), '6. o Esc limpa o texto')
        p.keyboard.press('Escape')
        ok(not focado(), '6. vazio, o Esc tira o foco')

        print('4. Os outros dias e as outras visões')
        p.click('#agNext')
        p.wait_for_function("() => document.querySelector('#agAnotarTxt').placeholder.endsWith('amanhã')", timeout=6000)
        ok(visivel() and ph() == 'Anotar uma tarefa pra amanhã', f'4. amanhã ({ph()!r})')
        p.click('#agNext')
        p.wait_for_function("() => document.querySelector('#agAnotarTxt').placeholder.includes('quinta')", timeout=6000)
        ok(ph() == 'Anotar uma tarefa pra quinta-feira, 24/12', f'4. quinta ({ph()!r})')
        p.fill('#agAnotarTxt', 'Mandar o informe pro cliente (teste)')
        p.press('#agAnotarTxt', 'Enter')
        t = esperar_toast('Anotada')
        a = anotadas('Mandar o informe pro cliente (teste)')
        ok(t == 'Anotada pra quinta-feira, 24/12.' and a and a[0]['prazo'] == '2026-12-24', f'4. a tarefa vai pra quinta ("{t}", {a})')
        p.click('#agHoje')
        p.wait_for_selector('#agResto .ag-linha[data-taskid="an2"]', timeout=6000)
        p.click('#agPrev')
        p.wait_for_function("() => document.querySelector('#agAnotarLinha').hidden", timeout=6000)
        ok(not visivel(), '4. no dia que passou (a segunda), a linha some')
        p.click('#agHoje')
        p.wait_for_selector('#agResto .ag-linha[data-taskid="an2"]', timeout=6000)
        ok(visivel(), '4. de volta a hoje, ela volta')
        p.click('.ag-view-btn[data-view="semana"]')
        p.wait_for_selector('.ag-semana', timeout=6000)
        ok(not visivel(), '4. na Semana, some')
        p.click('.ag-view-btn[data-view="dia"]')
        p.wait_for_selector('#agResto .ag-linha[data-taskid="an2"]', timeout=6000)
        p.click('.ag-view-btn[data-view="lista"]')
        p.wait_for_selector('#agFoco', timeout=6000)
        ok(not visivel(), '4. na Lista, some')
        p.click('.ag-view-btn[data-view="dia"]')
        p.wait_for_selector('#agResto .ag-linha[data-taskid="an2"]', timeout=6000)
        p.fill('#agBusca', 'extrato')
        p.wait_for_timeout(700)
        ok(not visivel(), '4. na busca, some')
        p.fill('#agBusca', '')
        p.press('#agBusca', 'Escape')
        p.wait_for_selector('#agResto .ag-linha[data-taskid="an2"]', timeout=6000)
        ok(visivel(), '4. sem a busca, volta')

        print('5. O filtro em outra pessoa e num setor')
        p.select_option('#fResp', 'Vitória')
        p.select_option('#fSetor', 'dp')
        p.wait_for_function("() => document.querySelector('#agAnotarTxt').placeholder.includes('Vitória')", timeout=6000)
        ok(ph() == 'Anotar uma tarefa da Vitória pra hoje', f'5. "da Vitória" ({ph()!r})')
        p.fill('#agAnotarTxt', 'Conferir o ponto de dezembro (teste)')
        p.press('#agAnotarTxt', 'Enter')
        t = esperar_toast('Anotada')
        a = anotadas('Conferir o ponto de dezembro (teste)')
        ok(t == 'Anotada pra hoje, na agenda da Vitória.' and a and a[0]['responsavel'] == 'Vitória' and a[0]['setor'] == 'dp',
           f'5. a tarefa é dela, no DP ("{t}", {a})')
        p.select_option('#fResp', 'Samuel')
        p.select_option('#fSetor', '')
        p.wait_for_function("() => document.querySelector('#agAnotarTxt').placeholder === 'Anotar uma tarefa pra hoje'", timeout=6000)

        print('7. A gravação que falha')
        p.evaluate("() => { window.__mockErroTabela = { tarefas: 'Failed to fetch' }; }")
        p.fill('#agAnotarTxt', 'Esta não grava (teste)')
        p.press('#agAnotarTxt', 'Enter')
        t = esperar_toast('Não consegui')
        ok(t.startswith('Não consegui anotar: a internet ou o sistema não respondeu.') and p.input_value('#agAnotarTxt') == 'Esta não grava (teste)'
           and not anotadas('Esta não grava (teste)'), f'7. o aviso em português, e o texto fica no campo ("{t}")')
        p.evaluate("() => { delete window.__mockErroTabela; }")
        p.fill('#agAnotarTxt', '')

        print('8. A Nova tarefa da Agenda, sem recarregar a página')
        p.evaluate("() => { window.__mesmaPagina = 1; }")
        ok(p.is_hidden('#btnNovaAv') and p.text_content('#agAnotarDet') == 'Detalhes', '8. com a linha na tela, o formulário abre pelo "Detalhes" dela (sem o botão Nova tarefa)')
        p.fill('#agAnotarTxt', 'mandar o contrato de teste amanhã')
        p.click('#agAnotarDet')
        p.wait_for_selector('#ntOverlay.is-open', timeout=6000)
        ok(p.input_value('#ntTitulo') == 'Mandar o contrato de teste' and p.input_value('#ntPrazo') == '2026-12-23',
           f'8. o que já estava escrito vai pro formulário, com a data do fim no prazo ({p.input_value("#ntTitulo")!r}, {p.input_value("#ntPrazo")})')
        p.keyboard.press('Escape')
        p.wait_for_function("() => !document.querySelector('#ntOverlay.is-open')", timeout=6000)
        ok(p.input_value('#agAnotarTxt') == 'mandar o contrato de teste amanhã', '8. desistir do formulário deixa o texto na linha')
        p.fill('#agAnotarTxt', '')
        p.click('#agAnotarDet')
        p.wait_for_selector('#ntOverlay.is-open', timeout=6000)
        ok(p.input_value('#ntTitulo') == '' and p.input_value('#ntPrazo') == '2026-12-22', '8. sem nada escrito, o formulário vazio, no dia aberto')
        p.fill('#ntTitulo', 'Criada pela Nova tarefa (teste)')
        p.click('#ntSalvar')
        t = esperar_toast('Tarefa criada')
        ok(t == 'Tarefa criada.' and p.evaluate("() => window.__mesmaPagina === 1"), f'8. o aviso, e a página não recarregou ("{t}")')
        ok(p.evaluate("() => [...document.querySelectorAll('.ag-card-titulo')].some(e => e.textContent.includes('Criada pela Nova tarefa (teste)'))"),
           '8. e a tarefa está na lista')
        a = anotadas('Criada pela Nova tarefa (teste)')
        ok(a and a[0]['responsavel'] == 'Samuel', f'8. o responsável já vinha escolhido: quem entrou ({a})')

        print('10. Os atalhos do teclado')
        periodo = lambda: p.text_content('#agPeriodo')
        p.evaluate("() => document.activeElement && document.activeElement.blur()")
        ok(p.is_visible('.ag-anotar-tecla'), '10. a tecla N aparece na linha de anotar, vazia e sem o foco')
        p.keyboard.press('n')
        ok(focado() and p.input_value('#agAnotarTxt') == '' and not p.is_visible('.ag-anotar-tecla'), '10. o N leva pra linha de anotar (e a letra não entra no campo)')
        p.keyboard.press('Escape')
        hoje = periodo()
        p.keyboard.press('ArrowRight')
        p.wait_for_function("() => document.querySelector('#agAnotarTxt').placeholder.endsWith('amanhã')", timeout=6000)
        ok(periodo() != hoje, f'10. a seta pra direita anda pro dia seguinte ({periodo()!r})')
        p.keyboard.press('h')
        p.wait_for_function("() => document.querySelector('#agAnotarTxt').placeholder.endsWith('pra hoje')", timeout=6000)
        ok(periodo() == hoje, '10. o H volta pra hoje')
        p.keyboard.press('s')
        p.wait_for_selector('.ag-semana', timeout=6000)
        ok(p.get_attribute('.ag-view-btn[data-view="semana"]', 'aria-pressed') == 'true', '10. o S abre a Semana')
        p.keyboard.press('d')
        p.wait_for_selector('#agResto .ag-linha[data-taskid="an2"]', timeout=6000)
        ok(p.get_attribute('.ag-view-btn[data-view="dia"]', 'aria-pressed') == 'true' and visivel(), '10. o D volta pro Dia')
        p.keyboard.press('/')
        ok(p.evaluate("() => document.activeElement.id") == 'agBusca' and p.input_value('#agBusca') == '', '10. a / vai pra busca, sem a barra no campo')
        p.keyboard.press('h')
        ok(p.input_value('#agBusca') == 'h' and periodo() == hoje, '10. dentro de um campo, a letra é só letra')
        p.fill('#agBusca', '')
        p.press('#agBusca', 'Escape')
        p.wait_for_selector('#agResto .ag-linha[data-taskid="an2"]', timeout=6000)
        p.click('#agAnotarDet')
        p.wait_for_selector('#ntOverlay.is-open', timeout=6000)
        p.wait_for_timeout(120)
        p.evaluate("() => document.activeElement && document.activeElement.blur()")
        p.keyboard.press('ArrowRight')
        p.keyboard.press('n')
        p.wait_for_timeout(300)
        ok(periodo() == hoje and not focado() and p.is_visible('#ntOverlay.is-open'), '10. com uma janela aberta, os atalhos não valem')
        p.keyboard.press('Escape')
        p.wait_for_function("() => !document.querySelector('#ntOverlay.is-open')", timeout=6000)
        ok(p.get_attribute('#agHoje', 'aria-keyshortcuts') == 'H' and 'tecla H' in (p.get_attribute('#agHoje', 'title') or ''), '10. os botões dizem a tecla (title e aria-keyshortcuts)')

        print('11. A data no fim do texto')
        chip = lambda: (p.text_content('#agAnotarDataTxt') or '').strip() if p.is_visible('#agAnotarData') else None
        vivo = lambda: (p.text_content('#agAnotarVivo') or '').strip()
        p.click('#agAnotarTxt')
        p.keyboard.type('Ligar pro contador de teste sexta')
        ok(chip() == 'sexta-feira, 25/12 · feriado' and vivo() == 'Vai pra sexta-feira, 25/12, que é feriado.',
           f'11. "sexta": a linha diz pra onde vai, com o feriado ({chip()!r}, {vivo()!r})')
        p.keyboard.press('Enter')
        t = esperar_toast('Anotada')
        a = anotadas('Ligar pro contador de teste')
        ok(t == 'Anotada pra sexta-feira, 25/12, que é feriado.' and len(a) == 1 and a[0]['prazo'] == '2026-12-25',
           f'11. o Enter grava pra sexta, com o título sem a data ("{t}", {a})')
        ok(p.input_value('#agAnotarTxt') == '' and chip() is None and vivo() == '', '11. o campo e a data limpos')
        p.keyboard.type('Revisar o extrato de teste amanhã')
        ok(chip() == 'amanhã', f'11. "amanhã" ({chip()!r})')
        p.click('#agAnotarSemData')
        ok(chip() is None and focado(), '11. o × tira a data, e o foco volta pro campo')
        p.keyboard.type('x')
        p.keyboard.press('Backspace')
        ok(chip() == 'amanhã', '11. mudou o texto, a data vale de novo')
        p.click('#agAnotarSemData')
        p.keyboard.press('Enter')
        t = esperar_toast('Anotada')
        a = anotadas('Revisar o extrato de teste amanhã')
        ok(t == 'Anotada pra hoje.' and len(a) == 1 and a[0]['prazo'] == '2026-12-22', f'11. sem a data, vai pra hoje com o texto inteiro ("{t}", {a})')
        p.keyboard.type('Conferir as notas de sexta')
        ok(chip() is None, '11. "as notas de sexta" é o assunto: nada muda')
        p.fill('#agAnotarTxt', '')
        p.keyboard.type('Pagar a guia de teste até o dia 28')
        ok(chip() == 'segunda-feira, 28/12', f'11. "até o dia 28" ({chip()!r})')
        p.keyboard.press('Escape')
        ok(p.input_value('#agAnotarTxt') == '' and chip() is None, '11. o Esc limpa o texto e a data')

        print('9. O celular')
        for larg in (390, 360):
            p.set_viewport_size({'width': larg, 'height': 800})
            p.wait_for_timeout(250)
            w = p.evaluate("() => [document.documentElement.scrollWidth, innerWidth, Math.round(document.querySelector('#agAnotar').getBoundingClientRect().right)]")
            ok(w[0] <= w[1] and w[2] <= w[1] and visivel(), f'9. a {larg} px, nada passa da largura ({w})')
        p.fill('#agAnotarTxt', 'Uma tarefa com um nome bem comprido pra ver se o botão cabe na linha (teste)')
        w = p.evaluate("() => { const b = document.querySelector('#agAnotarOk').getBoundingClientRect(); return [Math.round(b.right), innerWidth, document.documentElement.scrollWidth]; }")
        ok(w[0] <= w[1] and w[2] <= w[1], f'9. com texto comprido, o botão cabe ({w})')

        b.close()
    srv.shutdown()
    ok(not erros, 'nenhum erro de JavaScript' + ('' if not erros else ': ' + ' | '.join(erros[:4])))
    print('\nResultado:', 'TUDO OK' if not falhas else f'{falhas} FALHA(S)')
    sys.exit(1 if falhas else 0)

if __name__ == '__main__':
    main()
