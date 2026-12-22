"""Teste de falar de uma tarefa no chat e dos links do sistema na mensagem (20/12/2026, nas melhorias que o Samuel pediu;
assets/js/chat-links.js e assets/js/chat-equipe.js): na janela da tarefa (a Agenda e as Tarefas de cada setor), o
"💬 Falar com <quem cuida> no chat" abre a conversa com ela no balão do canto, com a barra "Vai junto na mensagem" (o título,
o prazo, a empresa e quem cuida) em cima da caixa; enviada, a mensagem leva o endereço da tarefa numa linha no fim, e o chat
o mostra como o link com o título e o detalhe; a barra sai; a lista das conversas diz "📋 tarefa"; a janela da tarefa fica
aberta por baixo. "Outra pessoa" abre a lista (a equipe com login, quem cuida marcado, e o grupo Escritório), as setas andam,
o Esc fecha só a lista; a tarefa de quem está na tela tem só o "Falar desta tarefa no chat". O ✕ da barra tira a tarefa da
mensagem. A mensagem que chega com o endereço da ficha de uma empresa, o de uma tarefa concluída e o de uma tarefa apagada
mostra os três pelo que são (o aviso do Windows também), e o clique abre a tarefa na mesma aba. A leitura que falha deixa o
nome curto ("Tarefa"). No celular, a linha cabe e o painel abre com a barra. As regras puras estão em
tests/chat-links.test.mjs; o banco do chat é o dublê de tests/harness/chat-equipe.py, e quem está na tela é o Samuel.

    python tests/harness/chat-links.py

Termina com código 1 se alguma checagem falhar.
Pré-requisito: pip install playwright e python -m playwright install chromium
"""
import sys, json, pathlib, importlib.util, datetime
sys.dont_write_bytecode = True
try: sys.stdout.reconfigure(encoding='utf-8')
except Exception: pass
AQUI = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(AQUI))
from conferir import montar_site, servir

_spec = importlib.util.spec_from_file_location('chat_equipe_harness', AQUI / 'chat-equipe.py')
ce = importlib.util.module_from_spec(_spec); _spec.loader.exec_module(ce)
SEMEAR_CHAT, TOUR, EU, TH, VI = ce.SEMEAR, ce.TOUR, ce.EU, ce.TH, ce.VI

# o dia de hoje em Brasília (o prazo "vence hoje")
HOJE = (datetime.datetime.now(datetime.timezone.utc) - datetime.timedelta(hours=3)).date().isoformat()
T_VI, T_MINHA, T_FEITA, T_APAGADA = ('1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4b01', '1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4b02',
                                     '1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4b03', '1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4b04')
CLI = '6ec0bd7f-11c0-43da-975e-2a8ad9ebae01'
def T(id, titulo, resp, setor, **extra):
    t = {'id': id, 'titulo': titulo, 'setor': setor, 'responsavel': resp, 'prazo': HOJE, 'status': 'pendente', 'prioridade': 'media',
         'cliente_id': CLI, 'clientes': {'nome_principal': 'PADARIA DO TESTE LTDA', 'nome_fantasia': 'Padaria Teste', 'documento': '22222222000191'},
         'descricao': '', 'origem': 'avulsa', 'obrigacao_id': None, 'competencia_fiscal': None, 'proposta_id': None, 'hora': None, 'transicao_id': None,
         'posicao': 10, 'concluida_em': None, 'concluida_por': None, 'faturavel': False, 'admissao_id': None, 'rescisao_id': None, 'alvara_id': None}
    t.update(extra)
    return t
TAREFAS = [
    T(T_VI, 'Folha de dezembro (teste)', 'Vitória', 'dp'),
    T(T_MINHA, 'Revisar o contrato (teste)', 'Samuel', 'geral'),
    T(T_FEITA, 'DCTFWeb de novembro (teste)', 'Thalia', 'fiscal', status='concluida', concluida_em='2026-12-21T02:30:00Z', concluida_por=TH),
]
CLIENTES = [{'id': CLI, 'nome_principal': 'PADARIA DO TESTE LTDA', 'nome_fantasia': 'Padaria Teste', 'cidade': 'Três Coroas', 'documento': '22222222000191',
             'status': 'ativo', 'tipo_pessoa': 'PJ', 'regime_tributario': 'Simples Nacional'}]
EXTRA = """
(() => {
  const TAR = %s, CLI = %s;
  const d = Object.getOwnPropertyDescriptor(window, '__mockDb');
  Object.defineProperty(window, '__mockDb', { configurable: true, get: d.get, set(v) {
    d.set(v);
    v.tarefas = TAR.map(t => ({ ...t }));
    v.clientes = (v.clientes || []).filter(c => !CLI.some(x => x.id === c.id)).concat(CLI.map(c => ({ ...c })));
  } });
})();
""" % (json.dumps(TAREFAS, ensure_ascii=False), json.dumps(CLIENTES, ensure_ascii=False))

falhas = 0
def ok(cond, msg):
    global falhas
    print(('  ✓ ' if cond else '  ✗ ') + msg)
    if not cond: falhas += 1

LINHA = """() => { const w = document.getElementById('dChatWrap');
  return { visivel: !!w && !w.hidden && w.offsetParent !== null, botoes: w ? [...w.querySelectorAll(':scope > button')].map(b => b.textContent.trim()) : [],
    menu: w && w.querySelector('.tarefa-chat-menu') ? [...w.querySelectorAll('.tarefa-chat-menu [role="menuitem"]')].map(b => b.textContent.replace(/\\s+/g, ' ').trim()) : null }; }"""
JUNTO = """() => { const j = document.querySelector('.ch-junto'); return j && !j.hidden ? j.innerText.replace(/\\s+/g, ' ').trim() : ''; }"""
CHIPS = """() => [...document.querySelectorAll('.ch-v-conversa .ch-msgs a.ch-sis')].map(a => ({ tipo: a.dataset.sis, id: a.dataset.sisId, cls: a.className,
  nome: (a.querySelector('b') || {}).textContent || '', det: (a.querySelector('small') || {}).textContent || '', href: a.getAttribute('href'), alvo: a.getAttribute('target') }))"""

def abrir_tarefa(p, base, tid):
    p.goto(base + 'agenda.html?tarefa=' + tid)
    p.wait_for_selector('#detOverlay.is-open', timeout=8000)
    p.wait_for_function("() => { const w = document.getElementById('dChatWrap'); return w && !w.hidden; }", timeout=4000)

def abrir_equipe(p, nome):
    # o painel do balão volta aberto ao trocar de tela (a conversa fica guardada na aba): abre só se estiver fechado
    if not p.evaluate("() => !!document.querySelector('.as-aberto')"): p.click('.as-lancador')
    p.wait_for_selector('.as-abas .as-aba', timeout=3000)
    p.click('.as-aba[data-aba="equipe"]')
    if p.evaluate("() => { const v = document.querySelector('.ch-v-conversa'); return !!v && !v.hidden; }"):
        p.click('.ch-v-conversa [data-ch="voltar"]')
    p.wait_for_selector('.ch-conversas .ch-linha', timeout=3000)
    p.click('.ch-linha:has(b:text-is("' + nome + '"))')

def conversa_aberta(p, nome):
    p.wait_for_function("n => { const v = document.querySelector('.ch-v-conversa'); return v && !v.hidden && (document.querySelector('.ch-v-conversa .ch-cab-quem b') || {}).textContent === n; }", arg=nome, timeout=6000)
    p.wait_for_function("() => { const j = document.querySelector('.ch-junto'); return j && !j.hidden; }", timeout=4000)
    p.wait_for_timeout(150)

def main():
    from playwright.sync_api import sync_playwright
    montar_site()
    srv, porta = servir(); base = f'http://127.0.0.1:{porta}/'
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        erros = []
        p = b.new_page(viewport={'width': 1400, 'height': 900})
        p.on('pageerror', lambda e: erros.append(str(e)))
        p.add_init_script(TOUR); p.add_init_script(SEMEAR_CHAT); p.add_init_script(EXTRA)
        link = lambda tid: base + 'agenda.html?tarefa=' + tid

        print('1. Na janela da tarefa da Vitória, o "Falar com Vitória no chat" abre a conversa com a tarefa junto')
        abrir_tarefa(p, base, T_VI)
        l = p.evaluate(LINHA)
        ok(l['visivel'] and l['botoes'] == ['💬 Falar com Vitória no chat', 'Outra pessoa'] and l['menu'] is None, f'a linha: falar com quem cuida e outra pessoa ({l})')
        p.click('#dChatWrap [data-tc="falar"]')
        conversa_aberta(p, 'Vitória')
        rpc = p.evaluate("() => window.__rpcs.filter(r => r.nome === 'chat_abrir_direta').map(r => r.a.outro)")
        ok(rpc == [VI], f'a conversa a dois com a Vitória, que nasceu ({rpc})')
        j = p.evaluate(JUNTO)
        ok('Vai junto na mensagem' in j and '📋 Folha de dezembro (teste)' in j and 'vence hoje · PADARIA DO TESTE LTDA · Vitória' in j, f'a barra "Vai junto": o título, o prazo, a empresa e quem cuida ({j!r})')
        foco = p.evaluate("() => document.activeElement && document.activeElement.matches('.ch-entrada textarea')")
        ok(foco, 'a caixa pronta pra escrever (com o foco)')
        ok(p.evaluate("() => document.getElementById('detOverlay').classList.contains('is-open')"), 'a janela da tarefa fica aberta, por baixo do painel')
        p.fill('.ch-entrada textarea', 'Já fechou?'); p.press('.ch-entrada textarea', 'Enter')
        p.wait_for_function("() => !document.querySelector('.ch-v-conversa .ch-msg.ch-indo')", timeout=4000)
        enviada = p.evaluate("() => { const ms = window.__mockDb.chat_mensagens; return ms[ms.length - 1].texto; }")
        ok(enviada == 'Já fechou?\n' + link(T_VI), f'a mensagem leva o texto e, na linha de baixo, o endereço da tarefa ({enviada!r})')
        ok(p.evaluate(JUNTO) == '', 'a barra sai depois de enviar')
        p.wait_for_function("() => [...document.querySelectorAll('.ch-v-conversa .ch-msgs a.ch-sis b')].some(x => x.textContent === 'Folha de dezembro (teste)')", timeout=4000)
        ch = p.evaluate(CHIPS)
        ok(len(ch) == 1 and ch[0]['tipo'] == 'tarefa' and ch[0]['id'] == T_VI and ch[0]['det'] == 'vence hoje · PADARIA DO TESTE LTDA · Vitória'
           and ch[0]['href'] == link(T_VI) and ch[0]['alvo'] is None, f'na conversa, o link da tarefa com o título e o detalhe, na mesma aba ({ch})')
        bolha = p.inner_text('.ch-v-conversa .ch-msg.eu:last-child .ch-bolha')
        ok('Já fechou?' in bolha and 'agenda.html' not in bolha, f'o endereço não aparece no balão ({bolha!r})')
        p.click('.ch-v-conversa [data-ch="voltar"]'); p.wait_for_selector('.ch-conversas .ch-linha', timeout=3000)
        prev = p.inner_text('.ch-linha:has(b:text-is("Vitória"))')
        ok('Você: Já fechou? 📋 tarefa' in prev and 'http' not in prev, f'a lista das conversas diz "📋 tarefa", não o endereço ({prev!r})')

        print('2. "Outra pessoa": a lista, as setas, o Esc só dela e o grupo Escritório; o ✕ da barra')
        # o voltar põe o foco na primeira conversa um instante depois; antes disso, o Esc seria da janela da tarefa, por baixo
        p.wait_for_function("() => document.activeElement && document.activeElement.classList.contains('ch-linha')", timeout=3000)
        p.keyboard.press('Escape'); p.wait_for_timeout(200)   # fecha o painel do balão
        if p.evaluate("() => !!document.querySelector('.as-aberto')"): p.click('.as-lancador'); p.wait_for_timeout(200)
        p.click('#dChatWrap [data-tc="menu"]'); p.wait_for_selector('.tarefa-chat-menu', timeout=2000)
        l = p.evaluate(LINHA)
        ok(l['menu'] == ['Thalia', 'Vitória quem cuida', 'Adaini', 'Diego', 'Grupo Escritório'], f'a equipe com login (sem o Samuel e a Edna), quem cuida marcado, e o Escritório ({l["menu"]})')
        f0 = p.evaluate("() => document.activeElement.textContent.trim()")
        p.keyboard.press('ArrowDown'); f1 = p.evaluate("() => document.activeElement.textContent.trim()")
        p.keyboard.press('ArrowUp'); p.keyboard.press('ArrowUp'); f2 = p.evaluate("() => document.activeElement.textContent.trim()")
        ok(f0 == 'Thalia' and f1.startswith('Vitória') and f2 == 'Grupo Escritório', f'o foco no primeiro e as setas andam, dando a volta ({f0!r}, {f1!r}, {f2!r})')
        p.keyboard.press('Escape'); p.wait_for_timeout(150)
        ok(p.evaluate(LINHA)['menu'] is None and p.evaluate("() => document.getElementById('detOverlay').classList.contains('is-open')")
           and p.evaluate("() => document.activeElement && document.activeElement.dataset.tc === 'menu'"), 'o Esc fecha só a lista (a janela da tarefa fica), e o foco volta pro botão')
        p.click('#dChatWrap [data-tc="menu"]'); p.wait_for_selector('.tarefa-chat-menu', timeout=2000)
        p.click('.tarefa-chat-menu [data-grupo="escritorio"]')
        conversa_aberta(p, 'Escritório')
        ok('📋 Folha de dezembro (teste)' in p.evaluate(JUNTO), 'o grupo Escritório, com a tarefa junto')
        p.click('.ch-junto [data-ch="sem-junto"]'); p.wait_for_timeout(100)
        ok(p.evaluate(JUNTO) == '' and p.evaluate("() => document.activeElement && document.activeElement.matches('.ch-entrada textarea')"), 'o ✕ tira a tarefa, e o foco fica na caixa')
        p.fill('.ch-entrada textarea', 'Bom dia!'); p.press('.ch-entrada textarea', 'Enter')
        p.wait_for_function("() => !document.querySelector('.ch-v-conversa .ch-msg.ch-indo')", timeout=4000)
        enviada = p.evaluate("() => { const ms = window.__mockDb.chat_mensagens; return ms[ms.length - 1].texto; }")
        ok(enviada == 'Bom dia!', f'sem a tarefa, a mensagem vai só com o texto ({enviada!r})')

        print('3. A tarefa de quem está na tela: só o "Falar desta tarefa no chat", que abre a lista')
        abrir_tarefa(p, base, T_MINHA)
        l = p.evaluate(LINHA)
        ok(l['botoes'] == ['💬 Falar desta tarefa no chat'] and l['menu'] is None, f'um botão só ({l["botoes"]})')
        p.click('#dChatWrap [data-tc="menu"]'); p.wait_for_selector('.tarefa-chat-menu', timeout=2000)
        l = p.evaluate(LINHA)
        ok(l['menu'] == ['Thalia', 'Vitória', 'Adaini', 'Diego', 'Grupo Escritório'], f'a lista, sem ninguém marcado como quem cuida ({l["menu"]})')
        p.click('body', position={'x': 5, 'y': 5}); p.wait_for_timeout(150)
        ok(p.evaluate(LINHA)['menu'] is None, 'o clique fora fecha a lista')

        print('4. A mensagem que chega com a ficha de uma empresa, uma tarefa concluída e uma apagada')
        p.goto(base + 'index.html'); p.wait_for_selector('.as-lancador', timeout=8000)
        # o chat pronto (a lista lida e o tempo real ligado) antes de a mensagem chegar
        p.wait_for_function("() => (window.__rpcs || []).some(r => r.nome === 'chat_resumo')", timeout=6000); p.wait_for_timeout(500)
        p.evaluate('() => { window.__naFrente = false; }')
        texto = ('Olha a ficha ' + base + 'clientes/editar.html?id=' + CLI + ' e a ' + link(T_FEITA) + ', e esta: ' + link(T_APAGADA))
        linha = {'id': 'm-links', 'conversa_id': 'c-th', 'autor': TH, 'texto': texto, 'anexos': [], 'criada_em': datetime.datetime.now(datetime.timezone.utc).isoformat().replace('+00:00', 'Z'), 'apagada_em': None}
        p.evaluate('l => { window.__mockDb.chat_mensagens.push(l); window.__mockDb.chat_conversas.find(c => c.id === l.conversa_id).ultima_em = l.criada_em; }', linha)
        p.evaluate('([t, e, l]) => window.__mockEmitir(t, e, l)', ['chat_mensagens', 'INSERT', linha])
        try: p.wait_for_function('() => window.__notificacoes.length > 0', timeout=4000)
        except Exception: pass
        nots = p.evaluate('() => window.__notificacoes.map(n => n.body)')
        ok(any('Olha a ficha 🏢 empresa e a 📋 tarefa, e esta: 📋 tarefa' in (n or '') for n in nots), f'o aviso do Windows diz o que cada link é ({nots})')
        p.evaluate('() => { window.__naFrente = true; }')
        abrir_equipe(p, 'Thalia')
        p.wait_for_function("() => document.querySelectorAll('.ch-v-conversa a.ch-sis').length === 3 && [...document.querySelectorAll('.ch-v-conversa a.ch-sis b')].some(x => x.textContent === 'PADARIA DO TESTE LTDA')", timeout=5000)
        ch = {c['tipo'] + ':' + c['id'][-2:]: c for c in p.evaluate(CHIPS)}
        fi, fe, ap = ch.get('ficha:01', {}), ch.get('tarefa:03', {}), ch.get('tarefa:04', {})
        ok(fi.get('nome') == 'PADARIA DO TESTE LTDA' and fi.get('det') == 'Três Coroas · ficha da empresa' and fi.get('href') == base + 'clientes/editar.html?id=' + CLI,
           f'a ficha da empresa pelo nome e a cidade ({fi})')
        ok(fe.get('nome') == 'DCTFWeb de novembro (teste)' and fe.get('det', '').startswith('concluída em 20/12') and 'ch-sis-feita' in fe.get('cls', ''),
           f'a tarefa concluída: quando, em verde ({fe})')
        ok(ap.get('nome') == 'Tarefa' and ap.get('det', '').startswith('não encontrada') and 'ch-sis-falta' in ap.get('cls', ''), f'a apagada: "não encontrada" ({ap})')
        p.click('.ch-v-conversa a.ch-sis[data-sis-id="' + T_FEITA + '"]')
        p.wait_for_selector('#detOverlay.is-open', timeout=8000)
        ok(p.url == link(T_FEITA) and p.inner_text('#dTipo') == 'DCTFWeb de novembro (teste)', f'o clique abre a tarefa na Agenda, na mesma aba ({p.url})')

        print('5. A leitura que falha deixa o nome curto')
        p.goto(base + 'index.html'); p.wait_for_selector('.as-lancador', timeout=8000)
        p.evaluate("() => { window.__mockErroTabela = { tarefas: 'Failed to fetch' }; }")
        linha2 = {**linha, 'id': 'm-links2', 'texto': 'E esta? ' + link(T_VI), 'criada_em': datetime.datetime.now(datetime.timezone.utc).isoformat().replace('+00:00', 'Z')}
        p.evaluate('l => { window.__mockDb.chat_mensagens.push(l); }', linha2)
        p.evaluate('([t, e, l]) => window.__mockEmitir(t, e, l)', ['chat_mensagens', 'INSERT', linha2]); p.wait_for_timeout(300)
        abrir_equipe(p, 'Thalia')
        p.wait_for_function("() => !!document.querySelector('.ch-v-conversa a.ch-sis[data-sis-id=\"" + T_VI + "\"]')", timeout=5000)
        p.wait_for_timeout(400)
        c5 = [c for c in p.evaluate(CHIPS) if c['id'] == T_VI]
        ok(c5 and c5[0]['nome'] == 'Tarefa' and c5[0]['det'] == '' and c5[0]['href'] == link(T_VI), f'"Tarefa", com o link certo ({c5})')
        p.evaluate("() => { window.__mockErroTabela = null; }")

        print('6. Nas Tarefas do DP, a mesma linha na janela da tarefa')
        p.goto(base + 'dp-tarefas.html')
        p.wait_for_selector(f'tr.fa-row-proc[data-id="{T_VI}"]', state='attached', timeout=10000)
        p.evaluate(f"document.querySelector('tr.fa-row-proc[data-id=\"{T_VI}\"]').click()")
        p.wait_for_function("() => { const w = document.getElementById('dChatWrap'); return w && !w.hidden; }", timeout=4000)
        l = p.evaluate(LINHA)
        ok(l['botoes'] == ['💬 Falar com Vitória no chat', 'Outra pessoa'], f'falar com quem cuida ({l["botoes"]})')
        p.click('#dChatWrap [data-tc="falar"]')
        conversa_aberta(p, 'Vitória')
        ok('📋 Folha de dezembro (teste)' in p.evaluate(JUNTO), 'a conversa com a Vitória, com a tarefa junto')

        print('7. No celular: a linha cabe, e o painel abre com a barra')
        m = b.new_page(viewport={'width': 390, 'height': 800}, is_mobile=True, has_touch=True)
        m.on('pageerror', lambda e: erros.append(str(e)))
        m.add_init_script(TOUR); m.add_init_script(SEMEAR_CHAT); m.add_init_script(EXTRA)
        abrir_tarefa(m, base, T_VI)
        larg = m.evaluate("() => ({ pagina: document.documentElement.scrollWidth, tela: innerWidth, linha: document.getElementById('dChatWrap').getBoundingClientRect().right })")
        ok(larg['pagina'] <= larg['tela'] and larg['linha'] <= larg['tela'], f'nada passa da tela ({larg})')
        m.click('#dChatWrap [data-tc="falar"]')
        conversa_aberta(m, 'Vitória')
        pn = m.evaluate("() => { const r = document.querySelector('.as-painel').getBoundingClientRect(); return { l: r.width, a: r.height }; }")
        ok(pn['l'] >= 380 and '📋 Folha de dezembro (teste)' in m.evaluate(JUNTO), f'o painel ocupa a tela, com a barra ({pn})')
        m.close()

        ok(not erros, 'nenhum erro de JavaScript' + (f' ({erros[:3]})' if erros else ''))
        b.close()
    srv.shutdown()
    print('\n' + ('Tudo certo.' if not falhas else f'{falhas} falha(s).'))
    sys.exit(1 if falhas else 0)

if __name__ == '__main__':
    main()
