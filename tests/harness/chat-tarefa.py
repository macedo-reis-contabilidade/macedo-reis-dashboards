"""Teste da mensagem do chat que vira tarefa (20/12/2026, nas melhorias que o Samuel pediu): o "Virar tarefa" da mensagem
(assets/js/chat-equipe.js) abre a Nova tarefa de sempre (assets/js/nova-tarefa.js) por cima do painel do balão, já com o
título, o prazo escrito no fim ("até sexta"), a descrição (de quem, de onde, quando e a mensagem inteira), quem cuida e o
setor; criada, a tarefa vai pro banco com a linha do histórico, as telas abertas ficam sabendo (mr:tarefas-mudaram) e a
conversa mostra o aviso com o Abrir (a tarefa na Agenda). A minha mensagem numa conversa a dois vira tarefa do outro; a
apagada não tem o botão; Esc fecha só o formulário; no celular, o formulário aparece por cima do painel, que ocupa a tela.
As regras puras estão em tests/chat-equipe.test.mjs; o banco do chat é o dublê de tests/harness/chat-equipe.py.

    python tests/harness/chat-tarefa.py

Termina com código 1 se alguma checagem falhar.
"""
import sys, pathlib, importlib.util
sys.dont_write_bytecode = True
try: sys.stdout.reconfigure(encoding='utf-8')
except Exception: pass
AQUI = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(AQUI))
from conferir import montar_site, servir

_spec = importlib.util.spec_from_file_location('chat_equipe_harness', AQUI / 'chat-equipe.py')
ce = importlib.util.module_from_spec(_spec); _spec.loader.exec_module(ce)
SEMEAR, TOUR, EU, TH = ce.SEMEAR, ce.TOUR, ce.EU, ce.TH

falhas = 0
def ok(cond, msg):
    global falhas
    print(('  ✓ ' if cond else '  ✗ ') + msg)
    if not cond: falhas += 1

# o que está por cima no meio da janela do formulário e no meio do painel do balão: o formulário, nos dois
EM_CIMA = """() => {
  const caixa = document.querySelector('#ntOverlay .fa-modal').getBoundingClientRect();
  const painel = document.querySelector('.as-painel').getBoundingClientRect();
  const no = (x, y) => { const e = document.elementFromPoint(x, y); return !!(e && e.closest('#ntOverlay')); };
  return { caixa: no(caixa.left + caixa.width / 2, caixa.top + 40), painel: no(painel.left + painel.width / 2, painel.top + painel.height / 2),
    z: getComputedStyle(document.getElementById('ntOverlay')).zIndex };
}"""
# a próxima sexta pelo relógio da tela (o dia da semana do fim do texto é o próximo, nunca hoje)
PROXIMA_SEXTA = """() => { const d = new Date(); const n = ((5 - d.getDay() + 7) % 7) || 7; d.setDate(d.getDate() + n);
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }"""
HOJE = "() => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }"

def abrir_conversa(p, base, nome='Thalia'):
    p.goto(base + 'index.html'); p.wait_for_selector('.as-lancador', timeout=6000)
    p.click('.as-lancador'); p.wait_for_selector('.as-abas .as-aba', timeout=3000)
    p.click('.as-aba[data-aba="equipe"]'); p.wait_for_selector('.ch-linha', timeout=3000)
    p.click('.ch-linha:has(b:text-is("' + nome + '"))'); p.wait_for_selector('.ch-v-conversa:not([hidden]) .ch-msg', timeout=3000)
    p.wait_for_timeout(200)

def virar(p, mid):
    p.hover('.ch-msg[data-id="' + mid + '"] .ch-bolha')
    p.click('.ch-msg[data-id="' + mid + '"] [data-ch="tarefa"]')
    p.wait_for_selector('#ntOverlay.is-open', timeout=6000); p.wait_for_timeout(150)

def main():
    from playwright.sync_api import sync_playwright
    montar_site()
    srv, porta = servir(); base = f'http://127.0.0.1:{porta}/'
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        erros = []
        cx = b.new_context(viewport={'width': 1366, 'height': 820})
        cx.add_init_script(TOUR); cx.add_init_script(SEMEAR)
        cx.add_init_script("window.__eventos = []; addEventListener('mr:tarefas-mudaram', e => window.__eventos.push(e.detail || null));")
        p = cx.new_page(); p.on('pageerror', lambda e: erros.append(str(e)))

        print('1. A mensagem da Thalia pra mim vira tarefa minha')
        abrir_conversa(p, base)
        ok(p.locator('.ch-msg[data-id="m3"] [data-ch="tarefa"]').count() == 1 and p.get_attribute('.ch-msg[data-id="m3"] [data-ch="tarefa"]', 'aria-label') == 'Virar tarefa: criar uma tarefa com esta mensagem',
           'a mensagem tem o "Virar tarefa", com o rótulo pro leitor de tela')
        op0 = p.evaluate("() => getComputedStyle(document.querySelector('.ch-msg[data-id=\"m3\"] .ch-tarefa')).opacity")
        p.hover('.ch-msg[data-id="m3"] .ch-bolha'); p.wait_for_timeout(250)
        op1 = p.evaluate("() => getComputedStyle(document.querySelector('.ch-msg[data-id=\"m3\"] .ch-tarefa')).opacity")
        ok(op0 == '0' and op1 == '1', f'aparece com o mouse em cima, como o Responder ({op0} → {op1})')
        virar(p, 'm3')
        cima = p.evaluate(EM_CIMA)
        ok(cima['caixa'] and cima['painel'] and cima['z'] == '8550', f'o formulário abre por cima do painel do balão ({cima})')
        hoje = p.evaluate(HOJE)
        v = p.evaluate("() => ({ t: document.getElementById('ntTitulo').value, r: document.getElementById('ntResp').value, s: document.getElementById('ntSetor').value, "
                       "d: document.getElementById('ntDesc').value, pz: document.getElementById('ntPrazo').value, foco: document.activeElement && document.activeElement.id, "
                       "cur: document.getElementById('ntTitulo').selectionStart })")
        ok(v['t'] == 'Manda a guia da Adega?' and v['r'] == 'Samuel' and v['s'] == 'geral' and v['pz'] == hoje, f'já preenchido: o título, eu, o setor da tela e hoje ({v})')
        ok(v['d'].startswith('Mensagem de Thalia no chat, em ') and v['d'].endswith(':\nmanda a guia da Adega?'), f'a descrição: de quem, quando e a mensagem ({v["d"]!r})')
        ok(v['foco'] == 'ntTitulo' and v['cur'] == len(v['t']), f'o foco no título, com o cursor no fim ({v["foco"]}, {v["cur"]})')
        p.click('#ntSalvar')
        p.wait_for_selector('.ch-feito:not([hidden])', timeout=6000)
        t = p.evaluate("() => window.__mockDb.tarefas.filter(x => x.titulo === 'Manda a guia da Adega?')")
        ok(len(t) == 1 and t[0]['responsavel'] == 'Samuel' and t[0]['setor'] == 'geral' and t[0]['status'] == 'pendente' and t[0]['prazo'] == hoje
           and t[0]['descricao'].startswith('Mensagem de Thalia no chat'), f'a tarefa no banco ({[{k: x.get(k) for k in ("responsavel", "setor", "status", "prazo")} for x in t]})')
        tid = t[0]['id'] if t else None
        h = p.evaluate("id => (window.__mockDb.tarefa_historico || []).filter(x => x.tarefa_id === id).map(x => [x.descricao, x.autor])", tid)
        ok(h == [['Tarefa criada de uma mensagem do chat.', EU]], f'a linha do histórico diz de onde veio ({h})')
        feito = p.inner_text('.ch-feito').replace('\n', ' ').strip()
        href = p.get_attribute('.ch-feito .ch-feito-a', 'href') or ''
        ok(feito == 'Virou tarefa pra hoje. Abrir' and p.get_attribute('.ch-feito', 'role') == 'status' and href.endswith('agenda.html?tarefa=' + str(tid)),
           f'o aviso na conversa, com o Abrir da tarefa na Agenda ({feito!r}, {href})')
        ok(p.evaluate('() => window.__eventos.length') >= 1, 'as telas abertas ficam sabendo (mr:tarefas-mudaram)')
        ok(p.is_hidden('#ntOverlay') and p.is_visible('.as-painel') and p.is_visible('.ch-v-conversa'), 'o formulário fecha e a conversa segue aberta')

        print('2. A minha mensagem pra Thalia vira tarefa dela, no fiscal')
        virar(p, 'm1')
        v = p.evaluate("() => ({ t: document.getElementById('ntTitulo').value, r: document.getElementById('ntResp').value, s: document.getElementById('ntSetor').value, d: document.getElementById('ntDesc').value })")
        ok(v['r'] == 'Thalia' and v['s'] == 'fiscal' and v['t'] == 'Thalia, já saiu a DCTFWeb da padaria?' and v['d'].startswith('Mensagem de Samuel no chat, na conversa com Thalia, em '),
           f'é o pedido que eu fiz a ela: dela, no setor dela ({v})')
        p.keyboard.press('Escape'); p.wait_for_timeout(250)
        ok(p.is_hidden('#ntOverlay') and p.is_visible('.as-painel') and p.is_visible('.ch-v-conversa'), 'o Esc fecha só o formulário (o painel e a conversa ficam)')
        ok(p.evaluate("() => window.__mockDb.tarefas.filter(x => x.titulo === 'Thalia, já saiu a DCTFWeb da padaria?').length") == 0, 'e nada foi criado')

        print('3. A data escrita no fim vira o prazo; a apagada não vira tarefa')
        ce_chegar = lambda i, texto: (p.evaluate("l => { window.__mockDb.chat_mensagens.push(l); window.__mockDb.chat_conversas.find(c => c.id === l.conversa_id).ultima_em = l.criada_em; window.__mockEmitir('chat_mensagens', 'INSERT', l); }",
                                                   {'id': i, 'conversa_id': 'c-th', 'autor': TH, 'texto': texto, 'anexos': [], 'criada_em': p.evaluate('() => new Date().toISOString()'), 'apagada_em': None}), p.wait_for_timeout(300))
        ce_chegar('mt1', 'Ver a guia do DAS da padaria até sexta')
        virar(p, 'mt1')
        sexta = p.evaluate(PROXIMA_SEXTA)
        v = p.evaluate("() => ({ t: document.getElementById('ntTitulo').value, pz: document.getElementById('ntPrazo').value })")
        ok(v['t'] == 'Ver a guia do DAS da padaria' and v['pz'] == sexta, f'"até sexta": o título sem a data e o prazo na sexta ({v}, {sexta})')
        p.click('#ntSalvar'); p.wait_for_selector('.ch-feito:not([hidden])', timeout=6000); p.wait_for_timeout(100)
        feito = p.inner_text('.ch-feito').replace('\n', ' ').strip()
        fer = p.evaluate("async d => { const m = await import('/assets/js/rescisao-datas.js'); return !!m.feriado(d); }", sexta)
        ok(feito.startswith('Virou tarefa pra ') and feito.endswith('. Abrir') and 'hoje' not in feito and ((', que é feriado' in feito) == fer), f'o aviso diz o dia, e se é feriado ({feito!r})')
        p.evaluate("() => { const m = window.__mockDb.chat_mensagens.find(x => x.id === 'mt1'); m.apagada_em = new Date().toISOString(); m.texto = null; window.__mockEmitir('chat_mensagens', 'UPDATE', m); }")
        p.wait_for_timeout(300)
        ok(p.locator('.ch-msg[data-id="mt1"] [data-ch="tarefa"]').count() == 0 and p.locator('.ch-msg[data-id="mt1"].ch-apagada').count() == 1, 'a mensagem apagada não tem o "Virar tarefa"')
        p.click('.ch-voltar >> nth=0') if p.is_visible('.ch-v-conversa .ch-voltar') else None
        ok(not erros, f'sem erro de JavaScript ({erros[:3]})')
        cx.close()

        print('4. No celular, o formulário aparece por cima do painel, que ocupa a tela')
        errosc = []
        cc = b.new_context(viewport={'width': 390, 'height': 800}, is_mobile=True, has_touch=True, device_scale_factor=1)
        cc.add_init_script(TOUR); cc.add_init_script(SEMEAR)
        c = cc.new_page(); c.on('pageerror', lambda e: errosc.append(str(e)))
        abrir_conversa(c, base)
        op = c.evaluate("() => getComputedStyle(document.querySelector('.ch-msg[data-id=\"m3\"] .ch-tarefa')).opacity")
        ok(op == '1', f'na tela de toque, o "Virar tarefa" fica à vista ({op})')
        c.locator('.ch-msg[data-id="m3"] [data-ch="tarefa"]').tap()
        c.wait_for_selector('#ntOverlay.is-open', timeout=6000); c.wait_for_timeout(200)
        cima = c.evaluate(EM_CIMA)
        ok(cima['caixa'] and cima['painel'], f'o formulário por cima do painel ({cima})')
        larg = c.evaluate('() => [document.documentElement.scrollWidth, innerWidth]')
        ok(larg[0] <= larg[1], f'sem rolar de lado ({larg})')
        c.click('#ntCancelar'); c.wait_for_timeout(200)
        ok(c.is_hidden('#ntOverlay') and c.is_visible('.ch-v-conversa'), 'o Cancelar volta pra conversa')
        ok(not errosc, f'sem erro de JavaScript no celular ({errosc[:3]})')
        cc.close()
        b.close()
    srv.shutdown()
    print('\n' + ('Tudo certo.' if not falhas else f'{falhas} falha(s).'))
    sys.exit(1 if falhas else 0)

if __name__ == '__main__':
    main()
