"""Teste das conversas fixadas no alto e das marcadas como não lidas no chat da equipe (assets/js/chat-equipe.js, 20/12/2026,
o que ficou pra depois do "mais alegria"; sem DDL): pelo menu ⋯ da conversa, "Fixar no alto da lista" põe a conversa antes
de todas, com o alfinete (a fixada por último primeiro), até 3 (a quarta não entra, com o porquê), e "Tirar do alto da lista"
a devolve ao lugar dela; "Marcar como não lida" fecha a conversa, volta pra lista com o foco na linha dela, põe o ponto no
lugar do número e soma 1 no balão e no título da aba, sem mexer no lido do banco (quem mandou segue com o "Visto"); com
mensagem nova, vale o número; abrir de novo tira a marca. As duas listas ficam neste navegador (mr_chat_fixadas:<e-mail>,
mr_chat_marcadas:<e-mail>): recarregar mantém, a outra aba acompanha na hora (o evento storage), e a conversa que não é mais
da pessoa (saiu do grupo) sai das listas. No celular, a linha com o alfinete e o ponto cabe. O banco do chat entra como
dublê, como no chat-equipe.py. Quem está na tela é o Samuel (financeiro@).

    python tests/harness/chat-fixar.py

Termina com código 1 se alguma checagem falhar.
Pré-requisito: pip install playwright e python -m playwright install chromium
"""
import sys, json, pathlib, datetime
sys.dont_write_bytecode = True
try: sys.stdout.reconfigure(encoding='utf-8')
except Exception: pass
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from conferir import montar_site, servir

AGORA = datetime.datetime.now(datetime.timezone.utc)
T = lambda minutos: (AGORA - datetime.timedelta(minutes=minutos)).isoformat().replace('+00:00', 'Z')
EU, TH, VI, AD = 'financeiro@macedoereis.com.br', 'fiscal@macedoereis.com.br', 'rh@macedoereis.com.br', 'contabil@macedoereis.com.br'
CONVERSAS = [
    {'id': 'c-th', 'tipo': 'direta', 'titulo': None, 'chave': EU + '|' + TH, 'criada_por': TH, 'criada_em': T(2000), 'ultima_em': T(5)},
    {'id': 'c-g1', 'tipo': 'grupo', 'titulo': 'Fiscal e DP', 'chave': None, 'criada_por': VI, 'criada_em': T(1000), 'ultima_em': T(20)},
    {'id': 'c-esc', 'tipo': 'grupo', 'titulo': 'Escritório', 'chave': 'escritorio', 'criada_por': EU, 'criada_em': T(3000), 'ultima_em': T(90)},
    {'id': 'c-av', 'tipo': 'grupo', 'titulo': 'Avisos do sistema', 'chave': 'avisos|' + EU, 'criada_por': 'sistema', 'criada_em': T(4000), 'ultima_em': T(200)}]
MEMBROS = [{'conversa_id': 'c-esc', 'email': e, 'lido_ate': T(80), 'silenciada': False} for e in (EU, TH, VI, AD)] + [
    {'conversa_id': 'c-th', 'email': EU, 'lido_ate': T(30), 'silenciada': False}, {'conversa_id': 'c-th', 'email': TH, 'lido_ate': T(5), 'silenciada': False},
    {'conversa_id': 'c-g1', 'email': EU, 'lido_ate': T(10), 'silenciada': False}, {'conversa_id': 'c-g1', 'email': VI, 'lido_ate': T(20), 'silenciada': False},
    {'conversa_id': 'c-av', 'email': EU, 'lido_ate': T(100), 'silenciada': False}]
M = lambda i, conv, autor, texto, minutos, **x: {'id': i, 'conversa_id': conv, 'autor': autor, 'texto': texto, 'anexos': [], 'criada_em': T(minutos), 'apagada_em': None, 'responde_a': None, 'acao': None, **x}
MENSAGENS = [
    M('m1', 'c-th', EU, 'Thalia, já saiu a DCTFWeb da padaria?', 40), M('m2', 'c-th', TH, 'Saiu sim, te mando a guia.', 10),
    M('m3', 'c-th', TH, 'manda a guia da Adega?', 5), M('m4', 'c-esc', VI, 'Reunião às 15h na sala.', 90),
    M('m5', 'c-g1', VI, 'Folha da padaria fechada.', 20), M('a1', 'c-av', 'sistema', 'Thalia te passou uma tarefa.', 200)]
SEMEAR = """
(() => {
  const CONV = %s, MEMB = %s, MSGS = %s;
  const EU = '%s', PESSOAS = %s;
  let db;
  // "saí do grupo" (o teste marca antes de recarregar): a minha participação no Fiscal e DP some do banco
  const saiu = (() => { try { return sessionStorage.getItem('teste_saiu_g1') === '1'; } catch (e) { return false; } })();
  Object.defineProperty(window, '__mockDb', { configurable: true, get() { return db; }, set(v) {
    db = v; v.chat_conversas = CONV; v.chat_mensagens = MSGS;
    v.chat_membros = saiu ? MEMB.filter(m => !(m.conversa_id === 'c-g1' && m.email === EU)) : MEMB;
  } });
  const agora = () => new Date().toISOString();
  window.__mockAntesDeInserir = (t, r) => {
    if (t !== 'chat_mensagens') return;
    r.autor = EU; r.criada_em = agora(); r.apagada_em = null; r.anexos = r.anexos || []; r.acao = null;
    const c = db.chat_conversas.find(x => x.id === r.conversa_id); if (c) c.ultima_em = r.criada_em;
    const m = db.chat_membros.find(x => x.conversa_id === r.conversa_id && x.email === EU); if (m) m.lido_ate = r.criada_em;
  };
  window.__rpcs = []; window.__lidos = [];
  const resumo = () => db.chat_membros.filter(m => m.email === EU).map(eu => {
    const c = db.chat_conversas.find(x => x.id === eu.conversa_id);
    const ms = db.chat_mensagens.filter(m => m.conversa_id === c.id).sort((a, b) => a.criada_em.localeCompare(b.criada_em)), u = ms[ms.length - 1];
    return { conversa_id: c.id, tipo: c.tipo, titulo: c.titulo, chave: c.chave, ultima_em: u ? u.criada_em : c.ultima_em, lido_ate: eu.lido_ate, silenciada: !!eu.silenciada,
      nao_lidas: ms.filter(m => m.autor !== EU && !m.apagada_em && m.criada_em > eu.lido_ate).length, membros: db.chat_membros.filter(o => o.conversa_id === c.id).map(o => o.email).sort(),
      ultima_autor: u ? u.autor : null, ultima_texto: u ? u.texto : null, ultima_anexos: u ? (u.anexos || []).length : 0, ultima_apagada: u ? !!u.apagada_em : false };
  });
  window.__mockRpc = (nome, a) => {
    window.__rpcs.push({ nome, a: JSON.parse(JSON.stringify(a || {})) });
    if (nome === 'chat_preparar') return { data: 'c-esc', error: null };
    if (nome === 'chat_resumo') return { data: resumo(), error: null };
    if (nome === 'chat_pessoas') return { data: PESSOAS, error: null };
    return { data: [], error: null };
  };
  window.__avisos = []; addEventListener('mr:chat-aviso', e => window.__avisos.push(e.detail));
  window.__notificacoes = [];
  window.Notification = class { constructor(t, o) { window.__notificacoes.push({ titulo: t, ...o }); } close() {} static get permission() { return 'granted'; } static async requestPermission() { return 'granted'; } };
  window.__naFrente = true; document.hasFocus = () => window.__naFrente;
})();
""" % (json.dumps(CONVERSAS, ensure_ascii=False), json.dumps(MEMBROS, ensure_ascii=False), json.dumps(MENSAGENS, ensure_ascii=False), EU, json.dumps(sorted([EU, TH, VI, AD])))
TOUR = "(() => { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).startsWith('mr_tour_') ? 'ok' : g.call(this, k); }; })()"
FIX, MARC = 'mr_chat_fixadas:' + EU, 'mr_chat_marcadas:' + EU

falhas = 0
def ok(cond, msg):
    global falhas
    print(('  ✓ ' if cond else '  ✗ ') + msg)
    if not cond: falhas += 1

def main():
    from playwright.sync_api import sync_playwright
    montar_site()
    srv, porta = servir(); base = f'http://127.0.0.1:{porta}/'
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        ctx = b.new_context(viewport={'width': 1400, 'height': 900})
        erros = []
        p = ctx.new_page()
        p.on('pageerror', lambda e: erros.append(str(e)))
        ctx.add_init_script(TOUR); ctx.add_init_script(SEMEAR)
        local = lambda k, pg=None: (pg or p).evaluate('k => localStorage.getItem(k)', k)
        ordem = lambda pg=None: (pg or p).eval_on_selector_all('.ch-conversas .ch-linha b', 'bs => bs.map(b => b.textContent)')
        linha = lambda c: '.ch-linha[data-conversa="' + c + '"]'
        def pra_lista(pg=None):
            pg = pg or p
            if pg.is_visible('.ch-v-conversa .ch-voltar[data-ch="voltar"]'): pg.click('.ch-v-conversa .ch-voltar[data-ch="voltar"]')
        def abrir(c, pg=None):
            pg = pg or p
            pra_lista(pg); pg.click(linha(c))
            pg.wait_for_function("id => document.querySelector('.ch-v-conversa:not([hidden])') && !document.querySelector('.ch-v-conversa').hidden", arg=c, timeout=3000)
            pg.wait_for_timeout(350)
        def menu(item, pg=None):
            pg = pg or p
            pg.click('[data-ch="menu"]'); pg.wait_for_selector('.ch-menu:not([hidden])', timeout=2000)
            itens = pg.eval_on_selector_all('.ch-menu .ch-menu-item', 'bs => bs.map(b => b.textContent)')
            if item: pg.click('.ch-menu [data-ch="' + item + '"]'); pg.wait_for_timeout(250)
            return itens
        def abrir_chat(pg):
            pg.goto(base + 'index.html'); pg.wait_for_selector('.as-lancador', timeout=6000)
            pg.wait_for_function("() => !document.querySelector('.as-selo').hidden", timeout=6000)
            pg.click('.as-lancador'); pg.click('.as-aba[data-aba="equipe"]'); pg.wait_for_selector('.ch-linha', timeout=3000)

        # 1) a lista de sempre: pela última mensagem; o menu da conversa tem o fixar e o marcar como não lida
        abrir_chat(p)
        ok(ordem() == ['Thalia', 'Fiscal e DP', 'Escritório', 'Avisos do sistema', 'Adaini', 'Vitória'] and p.inner_text('.as-selo') == '2',
           f'sem nada fixado: a ordem pela última mensagem, e o balão com as 2 da Thalia ({ordem()}, {p.inner_text(".as-selo")!r})')
        abrir('c-esc')
        itens = menu(None)
        ok(itens == ['Fixar no alto da lista', 'Marcar como não lida', 'Silenciar os avisos desta conversa', 'Quem está no grupo'],
           f'o menu ⋯ da conversa: fixar, marcar como não lida, silenciar e as pessoas do grupo ({itens})')
        p.keyboard.press('Escape')

        # 2) fixar: a conversa vai pro alto, com o alfinete, e o aviso na conversa
        menu('fixar')
        ok('Fixada no alto da lista.' in p.inner_text('.ch-v-conversa .ch-feito') and json.loads(local(FIX) or '[]') == ['c-esc']
           and p.evaluate("() => document.activeElement && document.activeElement.dataset.ch") == 'menu',
           f'fixou: o aviso "Fixada no alto da lista.", guardada neste navegador, e o foco de volta no ⋯ ({local(FIX)!r})')
        pra_lista()
        rot = p.get_attribute(linha('c-esc'), 'aria-label')
        ok(ordem()[:2] == ['Escritório', 'Thalia'] and p.query_selector(linha('c-esc') + ' .ch-fixa svg') and 'fixada no alto' in rot,
           f'o Escritório no alto, antes da conversa mais recente, com o alfinete e o "fixada no alto" pro leitor de tela ({ordem()}, {rot!r})')
        abrir('c-g1'); menu('fixar'); abrir('c-av'); menu('fixar'); pra_lista()
        ok(ordem()[:4] == ['Avisos do sistema', 'Fiscal e DP', 'Escritório', 'Thalia'] and p.locator('.ch-conversas .ch-fixa').count() == 3,
           f'três fixadas: a fixada por último primeiro; a Thalia logo depois ({ordem()})')

        # 3) a quarta não entra, com o porquê; tirar devolve a conversa ao lugar dela
        abrir('c-th'); menu('fixar')
        erro = p.inner_text('.ch-v-conversa .ch-erro')
        ok('Já são 3 conversas fixadas no alto' in erro and json.loads(local(FIX)) == ['c-av', 'c-g1', 'c-esc'], f'a quarta não entra, com o porquê, e a lista fica como estava ({erro!r}, {local(FIX)!r})')
        abrir('c-esc')
        itens = menu('fixar')
        ok(itens[0] == 'Tirar do alto da lista' and 'Tirada do alto da lista.' in p.inner_text('.ch-v-conversa .ch-feito') and json.loads(local(FIX)) == ['c-av', 'c-g1'],
           f'na fixada, o menu diz "Tirar do alto da lista"; tirou ({itens[0]!r}, {local(FIX)!r})')
        pra_lista()
        ok(ordem()[:4] == ['Avisos do sistema', 'Fiscal e DP', 'Thalia', 'Escritório'] and not p.query_selector(linha('c-esc') + ' .ch-fixa'),
           f'o Escritório de volta ao lugar dele, sem o alfinete ({ordem()})')

        # 4) marcar como não lida: a conversa fecha, a lista com o ponto, o balão e o título com 1, o foco na linha; o lido do banco não muda
        abrir('c-th')
        p.wait_for_function("() => document.querySelector('.as-selo').hidden", timeout=3000)
        lido_antes = p.evaluate("() => window.__mockDb.chat_membros.find(m => m.conversa_id === 'c-th' && m.email === '" + EU + "').lido_ate")
        menu('nao-lida'); p.wait_for_timeout(200)
        lido_depois = p.evaluate("() => window.__mockDb.chat_membros.find(m => m.conversa_id === 'c-th' && m.email === '" + EU + "').lido_ate")
        rot = p.get_attribute(linha('c-th'), 'aria-label')
        ok(p.is_visible('.ch-conversas') and p.is_hidden('.ch-v-conversa') and p.query_selector(linha('c-th') + '.ch-tem-novas .ch-n.ch-n-marca')
           and 'marcada como não lida' in rot and json.loads(local(MARC) or '[]') == ['c-th'],
           f'marcou: a conversa fechou, a linha da Thalia com o ponto, guardada neste navegador ({rot!r}, {local(MARC)!r})')
        ok(p.inner_text('.as-selo') == '1' and p.title().startswith('(1) ') and lido_antes == lido_depois,
           f'o balão e o título da aba com 1; o lido no banco não mudou (quem mandou segue com o "Visto") ({p.inner_text(".as-selo")!r}, {p.title()!r})')
        ok(p.evaluate("() => document.activeElement && document.activeElement.dataset.conversa") == 'c-th', 'o foco na linha da conversa marcada')

        # 5) chega mensagem nova nela: vale o número (o ponto sai), e o balão conta a mensagem, não a marca
        linha_nova = {'id': 'm9', 'conversa_id': 'c-th', 'autor': TH, 'texto': 'Achei a guia.', 'anexos': [], 'criada_em': datetime.datetime.now(datetime.timezone.utc).isoformat().replace('+00:00', 'Z'), 'apagada_em': None, 'responde_a': None, 'acao': None}
        p.evaluate('l => { window.__mockDb.chat_mensagens.push(l); window.__mockDb.chat_conversas.find(c => c.id === l.conversa_id).ultima_em = l.criada_em; window.__mockEmitir("chat_mensagens", "INSERT", l); }', linha_nova)
        p.wait_for_selector(linha('c-th') + ' .ch-n:not(.ch-n-marca)', timeout=3000)
        ok(p.inner_text(linha('c-th') + ' .ch-n') == '1' and not p.query_selector(linha('c-th') + ' .ch-n-marca') and p.inner_text('.as-selo') == '1',
           f'mensagem nova na marcada: o número 1 no lugar do ponto, e o balão com 1 (não 2) ({p.inner_text(".as-selo")!r})')

        # 6) abrir de novo tira a marca
        abrir('c-th')
        p.wait_for_function("() => document.querySelector('.as-selo').hidden", timeout=3000)
        ok(json.loads(local(MARC) or '[]') == [] and not p.title().startswith('('), f'abriu: a marca saiu e o balão ficou sem número ({local(MARC)!r})')

        # 7) a outra aba acompanha na hora (o mesmo navegador)
        q = ctx.new_page(); q.on('pageerror', lambda e: erros.append(str(e)))
        abrir_chat(q)
        # (cada aba tem o seu banco de mentira: na outra, as 2 da Thalia seguem não lidas)
        selo_q = q.inner_text('.as-selo')
        ok(ordem(q)[:2] == ['Avisos do sistema', 'Fiscal e DP'] and selo_q == '2', f'a outra aba abre com as mesmas fixadas ({ordem(q)}, {selo_q!r})')
        abrir('c-esc'); menu('nao-lida')
        q.wait_for_selector(linha('c-esc') + ' .ch-n-marca', timeout=3000)
        ok(q.inner_text('.as-selo') == '3', f'marcou numa aba: a outra mostra o ponto e soma 1 no balão na hora ({q.inner_text(".as-selo")!r})')
        abrir('c-esc'); menu('fixar')
        q.wait_for_function("() => document.querySelector('.ch-conversas .ch-linha b').textContent === 'Escritório'", timeout=3000)
        ok(ordem(q)[:3] == ['Escritório', 'Avisos do sistema', 'Fiscal e DP'] and not q.query_selector(linha('c-esc') + ' .ch-n-marca') and q.inner_text('.as-selo') == '2',
           f'fixou e abriu numa aba: a outra põe no alto e tira o ponto na hora ({ordem(q)})')
        q.close()

        # 8) recarregar mantém; saí do grupo: a fixada dele sai da lista guardada (o banco de mentira volta ao começo ao
        # recarregar: as 2 da Thalia de novo não lidas, e o Escritório marcado, com o ponto)
        pra_lista(); abrir('c-esc'); menu('nao-lida')
        p.reload(); p.wait_for_selector('.as-lancador', timeout=6000)
        p.wait_for_function("() => !document.querySelector('.as-selo').hidden", timeout=6000)
        if p.is_hidden('.ch-conversas'):
            if not p.is_visible('.as-painel'): p.click('.as-lancador')
            if not p.is_visible('.ch-conversas'): p.click('.as-aba[data-aba="equipe"]')
        p.wait_for_selector('.ch-linha', timeout=3000); pra_lista()
        ok(ordem()[:3] == ['Escritório', 'Avisos do sistema', 'Fiscal e DP'] and p.query_selector(linha('c-esc') + ' .ch-n-marca') and p.inner_text('.as-selo') == '3',
           f'recarregou: as fixadas e a marcada continuam ({ordem()}, {p.inner_text(".as-selo")!r})')
        p.evaluate("() => sessionStorage.setItem('teste_saiu_g1', '1')")
        p.reload(); p.wait_for_selector('.as-lancador', timeout=6000)
        p.wait_for_function("k => JSON.parse(localStorage.getItem(k) || '[]').length === 2", arg=FIX, timeout=6000)
        ok(json.loads(local(FIX)) == ['c-esc', 'c-av'], f'saí do grupo: a fixada dele saiu da lista guardada ({local(FIX)!r})')
        p.evaluate("() => sessionStorage.removeItem('teste_saiu_g1')")

        # 9) no celular: a linha com o alfinete e o ponto cabe, sem rolar de lado
        c = b.new_context(viewport={'width': 390, 'height': 760}, is_mobile=True, has_touch=True, user_agent='Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148')
        c.add_init_script(TOUR); c.add_init_script(SEMEAR)
        c.add_init_script("(() => { try { localStorage.setItem('" + FIX + "', JSON.stringify(['c-esc', 'c-av', 'c-g1'])); localStorage.setItem('" + MARC + "', JSON.stringify(['c-esc'])); } catch (e) {} })()")
        m = c.new_page(); m.on('pageerror', lambda e: erros.append(str(e)))
        m.goto(base + 'index.html'); m.wait_for_selector('.as-lancador', timeout=6000)
        m.click('.as-lancador'); m.click('.as-aba[data-aba="equipe"]'); m.wait_for_selector('.ch-linha', timeout=3000)
        larg = m.evaluate("() => { const u = document.querySelector('.ch-conversas'); return [u.scrollWidth, u.clientWidth, document.documentElement.scrollWidth, innerWidth]; }")
        cab = m.evaluate("s => { const l = document.querySelector(s), r = l.getBoundingClientRect(), n = l.querySelector('.ch-n-marca').getBoundingClientRect(); return n.right <= r.right + 0.5 && n.width > 0; }", linha('c-esc'))
        ok(larg[0] <= larg[1] and larg[2] <= larg[3] and cab and ordem(m)[:3] == ['Escritório', 'Avisos do sistema', 'Fiscal e DP'],
           f'no celular, as fixadas no alto e o ponto dentro da linha, sem rolar de lado ({larg})')
        c.close()

        ok(not erros, f'sem erro de JavaScript ({erros[:3]})')
        ctx.close(); b.close()
    srv.shutdown()
    print('\n' + ('Tudo certo.' if not falhas else f'{falhas} falha(s).'))
    sys.exit(1 if falhas else 0)

if __name__ == '__main__':
    main()
