"""Teste do chat da equipe (assets/js/chat-equipe.js, a aba "Equipe" do balão do canto, 16/10/2026): a lista das conversas
(as não lidas, quem está online, quem ainda não tem conversa), abrir e ler (o "visto"), enviar e receber na hora (o tempo
real), o aviso só no computador (com a tela na frente, o recado e o bipe; atrás, o bipe e o aviso do Windows, sempre com o
som dele — 26/10/2026; silenciada, nada; no celular, nada), o painel "Avisos deste computador" do sininho do rodapé (o que
está ligado, o "Testar o aviso" e o que fazer pela resposta, o bipe que liga e desliga só ali) e a ligação ao vivo que volta
sozinha quando o servidor a encerra (26/10/2026), arquivos e imagens (a pasta "chat"), apagar a própria mensagem, grupo novo, pôr alguém no grupo, a busca nas
mensagens, as duas colunas com o painel aumentado, o que fica guardado ao recarregar e os emojis (20/10/2026: o botão da
carinha abre o painel, clicar põe no lugar do cursor, os usados por último, Esc e clicar fora fecham, a mensagem só de emoji
sai maior) e a resposta (20/10/2026, estilo WhatsApp: o "Responder" põe a barra "Respondendo a…" em cima da caixa, Esc e o ✕
desistem, a enviada leva a citação com quem e o trecho, clicar nela leva até a original, a resposta a uma mensagem que não
está na tela busca o trecho no banco e a original apagada vira "Mensagem apagada"), o painel de emojis do WhatsApp com a busca
(07/12/2026) e as reações (07/12/2026: o "Reagir" abre os sete de sempre e o "+", a reação embaixo do balão com quantos e
quem, trocar e tirar, a de outra pessoa pelo tempo real, o "+" com o painel e a busca, pelo teclado, e o erro que desfaz).
O banco do chat entra como dublê, no
window.__mockRpc (as funções chat_*) e nas tabelas do banco falso (tests/harness/supabase.mock.js, que entrega o que muda
nelas aos canais de tempo real); o SQL do chat tem teste próprio (Postgres local) e as regras puras, em
tests/chat-equipe.test.mjs. Quem está na tela é o Samuel (financeiro@).

    python tests/harness/chat-equipe.py
    python tests/harness/chat-equipe.py --fotos    # e as fotos das reações e do painel de emojis em .harness/fotos/chat-*.png

Termina com código 1 se alguma checagem falhar.
Pré-requisito: pip install playwright e python -m playwright install chromium
"""
import sys, json, pathlib, datetime, base64
sys.dont_write_bytecode = True
try: sys.stdout.reconfigure(encoding='utf-8')
except Exception: pass
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from conferir import montar_site, servir, SITE

FOTOS = SITE.parent / 'fotos'
AGORA = datetime.datetime.now(datetime.timezone.utc)
T = lambda minutos: (AGORA - datetime.timedelta(minutes=minutos)).isoformat().replace('+00:00', 'Z')
EU, TH, VI, AD, DI = 'financeiro@macedoereis.com.br', 'fiscal@macedoereis.com.br', 'rh@macedoereis.com.br', 'contabil@macedoereis.com.br', 'diego@macedoereis.com.br'
CONVERSAS = [
    {'id': 'c-esc', 'tipo': 'grupo', 'titulo': 'Escritório', 'chave': 'escritorio', 'criada_por': EU, 'criada_em': T(3000), 'ultima_em': T(90)},
    {'id': 'c-th', 'tipo': 'direta', 'titulo': None, 'chave': EU + '|' + TH, 'criada_por': TH, 'criada_em': T(2000), 'ultima_em': T(5)},
    {'id': 'c-g1', 'tipo': 'grupo', 'titulo': 'Fiscal e DP', 'chave': None, 'criada_por': VI, 'criada_em': T(1000), 'ultima_em': T(20)}]
MEMBROS = [{'conversa_id': 'c-esc', 'email': e, 'lido_ate': T(80), 'silenciada': False} for e in (EU, TH, VI, AD, DI)] + [
    {'conversa_id': 'c-th', 'email': EU, 'lido_ate': T(30), 'silenciada': False}, {'conversa_id': 'c-th', 'email': TH, 'lido_ate': T(5), 'silenciada': False},
    {'conversa_id': 'c-g1', 'email': EU, 'lido_ate': T(60), 'silenciada': True}, {'conversa_id': 'c-g1', 'email': TH, 'lido_ate': T(20), 'silenciada': False},
    {'conversa_id': 'c-g1', 'email': VI, 'lido_ate': T(20), 'silenciada': False}]
M = lambda i, conv, autor, texto, minutos, **x: {'id': i, 'conversa_id': conv, 'autor': autor, 'texto': texto, 'anexos': [], 'criada_em': T(minutos), 'apagada_em': None, **x}
MENSAGENS = [
    M('m1', 'c-th', EU, 'Thalia, já saiu a DCTFWeb da padaria?', 40), M('m2', 'c-th', TH, 'Saiu sim, te mando a guia.', 10),
    M('m3', 'c-th', TH, 'manda a guia da Adega?', 5), M('m4', 'c-esc', VI, 'Reunião às 15h na sala.', 90),
    M('m5', 'c-g1', VI, 'Folha da padaria fechada.', 20)]
# a Thalia reagiu 👍 à minha primeira mensagem
REACOES = [{'mensagem_id': 'm1', 'email': TH, 'conversa_id': 'c-th', 'emoji': '👍', 'em': T(35)}]
SEMEAR = """
(() => {
  const CONV = %s, MEMB = %s, MSGS = %s, REAC = %s;
  const EU = '%s', PESSOAS = %s;
  let db;
  Object.defineProperty(window, '__mockDb', { configurable: true, get() { return db; }, set(v) {
    db = v; v.chat_conversas = CONV; v.chat_membros = MEMB; v.chat_mensagens = MSGS; v.chat_reacoes = REAC;
  } });
  const agora = () => new Date().toISOString();
  // o que o banco de verdade faz sozinho na mensagem nova: quem, quando, a conversa sobe na lista e quem mandou já leu
  window.__mockAntesDeInserir = (t, r) => {
    if (t !== 'chat_mensagens') return;
    r.autor = EU; r.criada_em = agora(); r.apagada_em = null; r.anexos = r.anexos || [];
    const c = db.chat_conversas.find(x => x.id === r.conversa_id); if (c) c.ultima_em = r.criada_em;
    const m = db.chat_membros.find(x => x.conversa_id === r.conversa_id && x.email === EU); if (m) m.lido_ate = r.criada_em;
  };
  window.__rpcs = [];
  const resumo = () => db.chat_membros.filter(m => m.email === EU).map(eu => {
    const c = db.chat_conversas.find(x => x.id === eu.conversa_id);
    const ms = db.chat_mensagens.filter(m => m.conversa_id === c.id).sort((a, b) => a.criada_em.localeCompare(b.criada_em)), u = ms[ms.length - 1];
    return { conversa_id: c.id, tipo: c.tipo, titulo: c.titulo, chave: c.chave, ultima_em: u ? u.criada_em : c.ultima_em, lido_ate: eu.lido_ate, silenciada: !!eu.silenciada,
      nao_lidas: ms.filter(m => m.autor !== EU && !m.apagada_em && m.criada_em > eu.lido_ate).length, membros: db.chat_membros.filter(o => o.conversa_id === c.id).map(o => o.email).sort(),
      ultima_autor: u ? u.autor : null, ultima_texto: u ? u.texto : null, ultima_anexos: u ? (u.anexos || []).length : 0, ultima_apagada: u ? !!u.apagada_em : false };
  });
  let n = 0;
  const novaConversa = (tipo, titulo, chave, quem) => {
    const id = 'c-nova' + (++n);
    db.chat_conversas.push({ id, tipo, titulo, chave, criada_por: EU, criada_em: agora(), ultima_em: agora() });
    quem.forEach(e => db.chat_membros.push({ conversa_id: id, email: e, lido_ate: agora(), silenciada: false }));
    return id;
  };
  window.__mockRpc = (nome, a) => {
    window.__rpcs.push({ nome, a: JSON.parse(JSON.stringify(a || {})) });
    if (nome === 'chat_preparar') return { data: 'c-esc', error: null };
    if (nome === 'chat_resumo') return { data: resumo(), error: null };
    if (nome === 'chat_pessoas') return { data: PESSOAS, error: null };
    if (nome === 'chat_abrir_direta') {
      const k = [EU, a.outro].sort().join('|'), ja = db.chat_conversas.find(c => c.chave === k);
      return { data: ja ? ja.id : novaConversa('direta', null, k, [EU, a.outro]), error: null };
    }
    if (nome === 'chat_criar_grupo') return { data: novaConversa('grupo', a.titulo.trim(), null, [EU, ...a.emails]), error: null };
    if (nome === 'chat_grupo_adicionar') { db.chat_membros.push({ conversa_id: a.c, email: a.email, lido_ate: agora(), silenciada: false }); return { data: null, error: null }; }
    if (nome === 'chat_grupo_renomear') { db.chat_conversas.find(c => c.id === a.c).titulo = a.titulo.trim(); return { data: null, error: null }; }
    if (nome === 'chat_grupo_sair') { db.chat_membros = db.chat_membros.filter(m => !(m.conversa_id === a.c && m.email === EU)); return { data: null, error: null }; }
    // a reação (07/12/2026): o que a função chat_reagir faz — uma por pessoa, a mesma não muda nada, a tirada fica nula — e o
    // tempo real avisa as telas; window.__reagirErro faz a próxima falhar
    if (nome === 'chat_reagir') {
      if (window.__reagirErro) { window.__reagirErro = false; return { data: null, error: { message: 'erro de teste' } }; }
      const m = db.chat_mensagens.find(x => x.id === a.p_mensagem), e = a.p_emoji || null;
      if (!m) return { data: null, error: { message: 'mensagem fora das suas conversas' } };
      const volta = { data: { mensagem_id: m.id, conversa_id: m.conversa_id, email: EU, emoji: e }, error: null };
      let r = db.chat_reacoes.find(x => x.mensagem_id === m.id && x.email === EU);
      if (!r && !e) return volta;
      if (r && r.emoji === e) return volta;
      const nova = !r;
      if (nova) { r = { mensagem_id: m.id, email: EU, conversa_id: m.conversa_id, emoji: e, em: agora() }; db.chat_reacoes.push(r); }
      else { r.emoji = e; r.em = agora(); }
      window.__mockEmitir('chat_reacoes', nova ? 'INSERT' : 'UPDATE', r);
      return volta;
    }
    return { data: [], error: null };
  };
  // os avisos: o bipe e a notificação (o aviso do Windows) que o chat dispara, e os links de arquivo que ele abre
  window.__avisos = []; addEventListener('mr:chat-aviso', e => window.__avisos.push(e.detail));
  window.__notificacoes = [];
  window.__permissao = window.__permissao || 'granted';
  window.Notification = class { constructor(t, o) { window.__notificacoes.push({ titulo: t, ...o }); window.__ultimaNotificacao = this; }
    close() {} static get permission() { return window.__permissao; } static async requestPermission() { window.__permissao = 'granted'; return 'granted'; } };
  window.__links = []; HTMLAnchorElement.prototype.click = function () { window.__links.push(this.href); };
  // a tela na frente (o teste muda pra "atrás")
  window.__naFrente = true; document.hasFocus = () => window.__naFrente;
})();
""" % (json.dumps(CONVERSAS, ensure_ascii=False), json.dumps(MEMBROS, ensure_ascii=False), json.dumps(MENSAGENS, ensure_ascii=False), json.dumps(REACOES, ensure_ascii=False), EU, json.dumps(sorted([EU, TH, VI, AD, DI])))
TOUR = "(() => { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).startsWith('mr_tour_') ? 'ok' : g.call(this, k); }; })()"
PNG = base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==')

falhas = 0
def ok(cond, msg):
    global falhas
    print(('  ✓ ' if cond else '  ✗ ') + msg)
    if not cond: falhas += 1

def main(fotos=False):
    from playwright.sync_api import sync_playwright
    montar_site()
    if fotos: FOTOS.mkdir(parents=True, exist_ok=True)
    srv, porta = servir(); base = f'http://127.0.0.1:{porta}/'
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        erros = []
        p = b.new_page(viewport={'width': 1400, 'height': 900})
        p.on('pageerror', lambda e: erros.append(str(e)))
        p.add_init_script(TOUR); p.add_init_script(SEMEAR)
        db = lambda js: p.evaluate('() => ' + js)
        emitir = lambda tabela, ev, linha: p.evaluate('([t, e, l]) => window.__mockEmitir(t, e, l)', [tabela, ev, linha])
        def chegar(i, conv, autor, texto, **x):
            linha = {'id': i, 'conversa_id': conv, 'autor': autor, 'texto': texto, 'anexos': [], 'criada_em': datetime.datetime.now(datetime.timezone.utc).isoformat().replace('+00:00', 'Z'), 'apagada_em': None, **x}
            p.evaluate('l => { window.__mockDb.chat_mensagens.push(l); window.__mockDb.chat_conversas.find(c => c.id === l.conversa_id).ultima_em = l.criada_em; }', linha)
            emitir('chat_mensagens', 'INSERT', linha); p.wait_for_timeout(250)
        linha_de = lambda nome: '.ch-linha:has(b:text-is("' + nome + '"))'
        def foto(nome, onde='.as-painel'):
            if not fotos: return
            p.wait_for_timeout(300)
            for tema in ('escuro', 'claro'):
                p.evaluate('t => { if (t === "claro") document.documentElement.setAttribute("data-theme", "light"); else document.documentElement.removeAttribute("data-theme"); }', tema)
                p.wait_for_timeout(150); p.locator(onde).first.screenshot(path=str(FOTOS / ('chat-' + nome + '-' + tema + '.png')))
            p.evaluate('() => document.documentElement.removeAttribute("data-theme")')

        # 1) a lista: as não lidas (a silenciada não conta no balão), quem está online e quem ainda não tem conversa
        p.goto(base + 'index.html'); p.wait_for_selector('.as-lancador', timeout=6000)
        p.wait_for_function("() => !document.querySelector('.as-selo').hidden", timeout=6000)
        ok(p.inner_text('.as-selo') == '2' and p.title().startswith('(2) '), f'o balão e o título da aba com as 2 não lidas (a do grupo silenciado não conta) ({p.inner_text(".as-selo")!r}, {p.title()!r})')
        p.click('.as-lancador'); p.wait_for_selector('.as-abas .as-aba', timeout=3000)
        abas = p.eval_on_selector_all('.as-aba', 'bs => bs.map(b => b.innerText.replace(/\\s+/g, " ").trim())')
        ok(abas == ['Assistente', 'Equipe 2', 'Notícias'], f'as abas Assistente, Equipe (com o número) e Notícias ({abas})')
        p.evaluate("window.__mockOnline(['" + TH + "'])")
        p.click('.as-aba[data-aba="equipe"]'); p.wait_for_selector('.ch-linha', timeout=3000)
        linhas = p.eval_on_selector_all('.ch-conversas .ch-linha b', 'bs => bs.map(b => b.textContent)')
        ok(linhas == ['Thalia', 'Fiscal e DP', 'Escritório', 'Adaini', 'Diego', 'Vitória'], f'a ordem: pela última mensagem; depois quem ainda não tem conversa a dois ({linhas})')
        th = p.inner_text(linha_de('Thalia'))
        ok('manda a guia da Adega?' in th and p.inner_text(linha_de('Thalia') + ' .ch-n') == '2' and p.query_selector(linha_de('Thalia') + ' .ch-online'),
           f'a linha da Thalia: a última mensagem, 2 novas e online ({th!r})')
        ok(p.query_selector(linha_de('Fiscal e DP') + ' .ch-mudo') and 'Vitória: Folha da padaria fechada.' in p.inner_text(linha_de('Fiscal e DP')),
           'o grupo silenciado mostra o sininho e quem mandou a última')
        ok(p.inner_text('.as-nome') == 'Equipe' and 'Thalia online' in p.inner_text('.as-status-txt'), f'o topo diz quem está online ({p.inner_text(".as-status-txt")!r})')

        # 2) abrir a conversa: o "Novas" antes das não lidas, e lida (o banco e o número)
        p.click(linha_de('Thalia')); p.wait_for_selector('.ch-v-conversa:not([hidden]) .ch-msg', timeout=3000)
        textos = p.eval_on_selector_all('.ch-msgs .ch-msg .ch-bolha', 'bs => bs.map(b => b.textContent)')
        ok(textos == ['Thalia, já saiu a DCTFWeb da padaria?', 'Saiu sim, te mando a guia.', 'manda a guia da Adega?'], f'as mensagens em ordem ({textos})')
        ok(p.evaluate("() => { const n = document.querySelector('.ch-novas'); return !!n && n.nextElementSibling.dataset.id === 'm2'; }"), 'o "Novas" antes da primeira não lida')
        p.wait_for_function("() => document.querySelector('.as-selo').hidden", timeout=3000)
        lido = db("window.__mockDb.chat_membros.find(m => m.conversa_id === 'c-th' && m.email === '" + EU + "').lido_ate")
        ok(lido == MENSAGENS[2]['criada_em'] and not p.title().startswith('('), f'leu: até a última (a hora do banco), o balão e o título sem número ({lido})')
        ok(p.inner_text('.ch-v-conversa .ch-cab-quem') == 'Thalia\nonline', f'o topo da conversa: quem e se está online ({p.inner_text(".ch-v-conversa .ch-cab-quem")!r})')

        # 3) enviar (Enter) e o "visto" quando ela lê
        p.fill('.ch-entrada textarea', 'Mando já, Thalia'); p.press('.ch-entrada textarea', 'Enter')
        p.wait_for_function("() => window.__mockDb.chat_mensagens.some(m => m.texto === 'Mando já, Thalia')", timeout=3000)
        p.wait_for_timeout(300)
        nova = db("window.__mockDb.chat_mensagens.find(m => m.texto === 'Mando já, Thalia')")
        ok(nova['conversa_id'] == 'c-th' and nova['autor'] == EU and p.eval_on_selector_all('.ch-msg.eu .ch-bolha', 'bs => bs.filter(b => b.textContent === "Mando já, Thalia").length') == 1,
           'enviou na conversa dela, uma vez só (a volta pelo tempo real não duplica)')
        ok(p.input_value('.ch-entrada textarea') == '' and 'Você: Mando já, Thalia' in p.inner_text(linha_de('Thalia')), 'a caixa limpa e a lista com a minha última')
        p.evaluate("([id]) => { const m = window.__mockDb.chat_membros.find(x => x.conversa_id === 'c-th' && x.email === '" + TH + "'); m.lido_ate = new Date(Date.now() + 1000).toISOString(); window.__mockEmitir('chat_membros', 'UPDATE', m); }", ['x'])
        p.wait_for_selector('.ch-visto', timeout=3000)
        ok(p.inner_text('.ch-msg.eu:last-of-type .ch-visto') == 'Visto', 'ela leu: "Visto" na minha última')

        # 3b) os emojis: o botão da carinha abre o painel; clicar põe no lugar do cursor e o painel fica; Esc fecha só ele;
        # na próxima vez, os usados por último; a mensagem só de emoji sai maior; enviar e clicar fora fecham
        caixa = '.ch-entrada textarea'
        p.fill(caixa, 'Bom dia ')
        p.click('[data-ch="emojis"]'); p.wait_for_selector('.ch-emojis:not([hidden]) .ch-emoji', timeout=2000)
        abas_e = p.eval_on_selector_all('.ch-emoji-aba', 'bs => bs.map(b => b.getAttribute("aria-label"))')
        ok(p.get_attribute('[data-ch="emojis"]', 'aria-expanded') == 'true' and p.inner_text('.ch-emoji-tit') == 'Carinhas e pessoas'
           and abas_e == ['Carinhas e pessoas', 'Animais e natureza', 'Comidas e bebidas', 'Atividades', 'Viagens e lugares', 'Objetos', 'Símbolos']
           and p.locator('.ch-emoji').count() > 400,
           f'a carinha abre os emojis nas carinhas e pessoas, com os grupos do WhatsApp (ainda sem os usados por último) ({abas_e}, {p.locator(".ch-emoji").count()})')
        p.click('.ch-emoji-aba[aria-label="Comidas e bebidas"]')
        ok(p.inner_text('.ch-emoji-tit') == 'Comidas e bebidas' and p.locator('.ch-emoji[data-emoji="🧉"]').count() == 1, 'trocar de grupo: as comidas e bebidas, com o chimarrão')
        p.click('.ch-emoji-aba[aria-label="Carinhas e pessoas"]'); p.click('.ch-emoji[data-emoji="👍"]')
        ok(p.input_value(caixa) == 'Bom dia 👍' and p.is_visible('.ch-emojis') and p.get_attribute('.ch-emoji[data-emoji="👍"]', 'aria-label') == 'joinha',
           f'clicar põe o emoji no texto e o painel continua aberto ({p.input_value(caixa)!r})')
        p.evaluate("() => { const t = document.querySelector('.ch-entrada textarea'); t.focus(); t.setSelectionRange(3, 3); }")
        p.click('.ch-emoji-aba[aria-label="Carinhas e pessoas"]'); p.click('.ch-emoji[data-emoji="😀"]')
        ok(p.input_value(caixa) == 'Bom😀 dia 👍', f'no lugar do cursor ({p.input_value(caixa)!r})')
        p.press(caixa, 'Escape')
        ok(p.is_hidden('.ch-emojis') and p.is_visible('.ch-v-conversa') and p.get_attribute('[data-ch="emojis"]', 'aria-expanded') == 'false', 'Esc fecha só os emojis (a conversa fica aberta)')
        p.press(caixa, 'Enter')
        p.wait_for_function("() => window.__mockDb.chat_mensagens.some(m => m.texto === 'Bom😀 dia 👍')", timeout=3000)
        p.click('[data-ch="emojis"]'); p.wait_for_selector('.ch-emojis:not([hidden]) .ch-emoji', timeout=2000)
        ult = p.eval_on_selector_all('.ch-emoji', 'bs => bs.map(b => b.dataset.emoji)')
        ok(p.inner_text('.ch-emoji-tit') == 'Usados por último' and ult[:2] == ['😀', '👍'] and db("localStorage.getItem('mr_chat_emojis:" + EU + "')") == json.dumps(['😀', '👍'], ensure_ascii=False).replace(', ', ','),
           f'na próxima vez abre nos usados por último, o mais recente primeiro, guardados neste navegador ({ult[:3]})')
        p.click('.ch-emoji[data-emoji="👍"]'); p.press(caixa, 'Enter')
        p.wait_for_function("() => window.__mockDb.chat_mensagens.some(m => m.texto === '👍')", timeout=3000); p.wait_for_timeout(200)
        grandes = p.eval_on_selector_all('.ch-msg.eu .ch-bolha.ch-so-emoji', 'bs => bs.map(b => b.textContent)')
        normais = p.eval_on_selector_all('.ch-msg.eu .ch-bolha:not(.ch-so-emoji)', 'bs => bs.map(b => b.textContent)')
        ok(grandes == ['👍'] and 'Bom😀 dia 👍' in normais and p.is_hidden('.ch-emojis'), f'a mensagem só de emoji sai maior (a com texto, normal); enviar fecha os emojis ({grandes})')
        p.click('[data-ch="emojis"]'); p.click('.ch-msgs')
        ok(p.is_hidden('.ch-emojis'), 'clicar fora fecha os emojis')
        p.focus('[data-ch="emojis"]'); p.keyboard.press('Enter')
        p.wait_for_selector('.ch-emojis:not([hidden])', timeout=2000)
        foco1 = p.evaluate('() => document.activeElement && document.activeElement.dataset.emoji')
        p.keyboard.press('ArrowRight'); foco2 = p.evaluate('() => document.activeElement && document.activeElement.dataset.emoji')
        p.keyboard.press('Enter')
        # os usados por último agora: o 👍 (o da mensagem grande) e o 😀
        ok(foco1 == '👍' and foco2 == '😀' and p.input_value(caixa) == '😀' and p.evaluate('() => document.activeElement.dataset.emoji') == '😀',
           f'pelo teclado: o foco entra no painel, as setas andam e o Enter põe o emoji sem tirar o foco dele ({foco1!r}, {foco2!r})')
        p.keyboard.press('Escape')
        ok(p.is_hidden('.ch-emojis') and p.evaluate('() => document.activeElement.dataset.ch') == 'emojis', 'Esc no painel fecha e o foco volta pro botão da carinha')
        p.fill(caixa, '')
        # a busca (07/12/2026): o nome em português, sem acento; o Enter põe o primeiro achado (e não envia a mensagem)
        n_antes = db('window.__mockDb.chat_mensagens.length')
        p.click('[data-ch="emojis"]'); p.wait_for_selector('.ch-emojis:not([hidden]) .ch-emoji-busca', timeout=2000)
        p.fill('.ch-emoji-busca', 'chimarrao')
        achados = p.eval_on_selector_all('.ch-emoji', 'bs => bs.map(b => b.dataset.emoji)')
        ok(achados[:1] == ['🧉'] and p.inner_text('.ch-emoji-tit') == 'Achados pra “chimarrao”' and p.eval_on_selector_all('.ch-emoji-aba[aria-pressed="true"]', 'bs => bs.length') == 0,
           f'buscar "chimarrao" (sem acento) acha o 🧉 ({achados[:3]})')
        p.press('.ch-emoji-busca', 'Enter'); p.wait_for_timeout(200)
        ok(p.input_value(caixa) == '🧉' and db('window.__mockDb.chat_mensagens.length') == n_antes and p.is_visible('.ch-emojis'),
           f'o Enter na busca põe o primeiro achado na caixa e não envia nada ({p.input_value(caixa)!r})')
        p.fill('.ch-emoji-busca', 'joinha')
        ok(p.eval_on_selector_all('.ch-emoji', 'bs => bs.map(b => b.dataset.emoji)')[:1] == ['👍'], 'buscar pelo nome do painel ("joinha")')
        p.fill('.ch-emoji-busca', 'xyzwq')
        ok(p.locator('.ch-emoji').count() == 0 and p.inner_text('.ch-emoji-tit') == 'Nenhum emoji com “xyzwq”.', 'a busca sem achado diz isso')
        p.press('.ch-emoji-busca', 'Escape')
        p.click('[data-ch="emojis"]'); p.wait_for_selector('.ch-emojis:not([hidden]) .ch-emoji', timeout=2000)
        ok(p.input_value('.ch-emoji-busca') == '' and p.inner_text('.ch-emoji-tit') == 'Usados por último', 'fechar e abrir de novo: a busca limpa, nos usados por último')
        p.press('.ch-emoji-busca', 'Escape'); p.fill(caixa, '')

        # 3b2) as reações (07/12/2026): a da Thalia embaixo da minha mensagem; o "Reagir" abre os sete e o "+"; reagir, tirar,
        # reagir igual à dela; a dela que muda pelo tempo real; o "+" com a busca; Esc; pelo teclado; o erro desfaz
        reac = lambda i: p.eval_on_selector_all('.ch-msg[data-id="' + i + '"] .ch-reac', 'bs => bs.map(b => [b.dataset.emoji, b.querySelector(".ch-reac-n").textContent, b.getAttribute("aria-pressed"), b.title])')
        ok(reac('m1') == [['👍', '1', 'false', 'Thalia']], f'a reação da Thalia embaixo da minha mensagem: o emoji, quantos e quem ({reac("m1")})')
        ok(p.locator('.ch-msg[data-id="m2"] .ch-reac').count() == 0 and p.locator('.ch-reagir-barra').count() == 0, 'sem reação, nada embaixo do balão')
        p.hover('.ch-msg[data-id="m2"]'); p.click('.ch-msg[data-id="m2"] [data-ch="reagir"]')
        barra_e = p.eval_on_selector_all('.ch-msg[data-id="m2"] .ch-reagir-barra .ch-reagir-e', 'bs => bs.map(b => b.dataset.emoji || b.textContent)')
        ok(barra_e == ['👍', '❤️', '😂', '😮', '😢', '🙏', '✅', '+'] and p.get_attribute('.ch-msg[data-id="m2"] [data-ch="reagir"]', 'aria-expanded') == 'true',
           f'o "Reagir" abre os sete de sempre e o "+" ({barra_e})')
        n_rpc = db('window.__rpcs.length')
        p.click('.ch-msg[data-id="m2"] .ch-reagir-e[data-emoji="❤️"]'); p.wait_for_timeout(200)
        rpc = db('window.__rpcs.slice(' + str(n_rpc) + ').filter(r => r.nome === "chat_reagir")')
        ok(rpc == [{'nome': 'chat_reagir', 'a': {'p_mensagem': 'm2', 'p_emoji': '❤️'}}] and reac('m2') == [['❤️', '1', 'true', 'Você']] and p.locator('.ch-reagir-barra').count() == 0
           and p.locator('.ch-msg[data-id="m2"] .ch-reac-minha').count() == 1,
           f'reagir ❤️: vai pro banco, a barra fecha e a reação aparece como minha ({rpc}, {reac("m2")})')
        p.click('.ch-msg[data-id="m2"] .ch-reac'); p.wait_for_timeout(200)
        ok(reac('m2') == [] and db('window.__mockDb.chat_reacoes.find(r => r.mensagem_id === "m2" && r.email === "' + EU + '").emoji') is None,
           'clicar na minha reação tira (no banco, o emoji fica nulo)')
        p.click('.ch-msg[data-id="m1"] .ch-reac'); p.wait_for_timeout(200)
        ok(reac('m1') == [['👍', '2', 'true', 'Thalia e você']], f'clicar na reação de outra pessoa: reajo igual ({reac("m1")})')
        emitir('chat_reacoes', 'UPDATE', {'mensagem_id': 'm1', 'email': TH, 'conversa_id': 'c-th', 'emoji': '😂', 'em': datetime.datetime.now(datetime.timezone.utc).isoformat().replace('+00:00', 'Z')})
        p.wait_for_timeout(200)
        ok(reac('m1') == [['👍', '1', 'true', 'Você'], ['😂', '1', 'false', 'Thalia']], f'a Thalia troca a dela pelo tempo real: a tela acompanha ({reac("m1")})')
        p.hover('.ch-msg[data-id="m3"]'); p.click('.ch-msg[data-id="m3"] [data-ch="reagir"]'); foto('reacoes')
        p.keyboard.press('Escape')
        emitir('chat_reacoes', 'INSERT', {'mensagem_id': 'm5', 'email': TH, 'conversa_id': 'c-g1', 'emoji': '🎉', 'em': T(0)})
        p.wait_for_timeout(150)
        ok(p.locator('.ch-reac').count() == 2 and p.is_visible('.ch-v-conversa') and not erros, 'a reação de outra conversa não mexe na que está aberta')
        # o "+": o painel inteiro pra reagir, com o foco na busca; escolher reage e fecha, sem tocar no texto da caixa
        p.fill(caixa, 'rascunho')
        p.hover('.ch-msg[data-id="m3"]'); p.click('.ch-msg[data-id="m3"] [data-ch="reagir"]'); p.click('.ch-msg[data-id="m3"] [data-ch="reagir-mais"]')
        p.wait_for_selector('.ch-emojis:not([hidden]) .ch-emoji', timeout=2000)
        ok(p.inner_text('.ch-emoji-tit').startswith('Reagir · ') and p.evaluate("() => document.activeElement === document.querySelector('.ch-emoji-busca')")
           and p.locator('.ch-reagir-barra').count() == 0 and p.get_attribute('[data-ch="emojis"]', 'aria-expanded') == 'false',
           f'o "+" abre o painel pra reagir, com o foco na busca ({p.inner_text(".ch-emoji-tit")!r})')
        foto('painel-reagir')
        p.fill('.ch-emoji-busca', 'fogo')
        ok(p.eval_on_selector_all('.ch-emoji', 'bs => bs.map(b => b.dataset.emoji)')[:1] == ['🔥'], 'buscar "fogo" acha o 🔥 primeiro')
        foto('busca-fogo')
        p.click('.ch-emoji[data-emoji="🔥"]'); p.wait_for_timeout(200)
        ok(reac('m3') == [['🔥', '1', 'true', 'Você']] and p.is_hidden('.ch-emojis') and p.input_value(caixa) == 'rascunho',
           f'escolher reage com ele, fecha o painel e não mexe no texto da caixa ({reac("m3")}, {p.input_value(caixa)!r})')
        # Esc fecha a barra e o foco volta pro "Reagir"
        p.hover('.ch-msg[data-id="m2"]'); p.click('.ch-msg[data-id="m2"] [data-ch="reagir"]'); p.keyboard.press('Escape')
        ok(p.locator('.ch-reagir-barra').count() == 0 and p.is_visible('.ch-v-conversa'), 'Esc fecha a barra (a conversa fica aberta)')
        # pelo teclado: o Enter no "Reagir" põe o foco no 👍, as setas andam, o Enter reage e o foco fica na reação
        p.focus('.ch-msg[data-id="m2"] [data-ch="reagir"]'); p.keyboard.press('Enter')
        f1 = p.evaluate('() => document.activeElement && document.activeElement.dataset.emoji')
        p.keyboard.press('ArrowRight'); f2 = p.evaluate('() => document.activeElement && document.activeElement.dataset.emoji')
        p.keyboard.press('Enter'); p.wait_for_timeout(200)
        ok(f1 == '👍' and f2 == '❤️' and reac('m2') == [['❤️', '1', 'true', 'Você']] and p.evaluate('() => document.activeElement && document.activeElement.dataset.ch') == 'reacao',
           f'pelo teclado: o foco no 👍, a seta anda pro ❤️, o Enter reage e o foco fica na reação ({f1!r}, {f2!r})')
        # o banco recusa: volta o que era, com o aviso
        p.evaluate('() => { window.__reagirErro = true; }')
        p.click('.ch-msg[data-id="m2"] .ch-reac'); p.wait_for_timeout(250)
        ok(reac('m2') == [['❤️', '1', 'true', 'Você']] and 'Não consegui reagir agora.' in p.inner_text('.ch-v-conversa .ch-erro'),
           'o banco recusou: a reação volta como era, com o aviso')
        p.fill(caixa, '')

        # 3c) responder (20/10/2026, estilo WhatsApp): o "Responder" da mensagem põe a barra em cima da caixa; Esc e o ✕ desistem;
        # a enviada leva a citação (quem e o trecho) e clicar nela leva até a original; na minha, "Respondendo à sua mensagem";
        # a resposta a uma que não está na tela busca o trecho no banco; apagaram a original: "Mensagem apagada"
        cit_de = lambda i: '.ch-msg[data-id="' + i + '"] .ch-citacao'
        p.hover('.ch-msg[data-id="m2"]'); p.click('.ch-msg[data-id="m2"] [data-ch="responder"]')
        p.wait_for_selector('.ch-respondendo:not([hidden])', timeout=2000)
        barra = p.inner_text('.ch-respondendo')
        ok('Respondendo a Thalia' in barra and 'Saiu sim, te mando a guia.' in barra and p.evaluate("() => document.activeElement === document.querySelector('.ch-entrada textarea')"),
           f'"Responder": a barra "Respondendo a Thalia" com o trecho, e o cursor na caixa ({barra!r})')
        p.press(caixa, 'Escape')
        ok(p.is_hidden('.ch-respondendo') and p.is_visible('.ch-v-conversa'), 'Esc desiste da resposta (a conversa fica aberta)')
        p.hover('.ch-msg[data-id="m2"]'); p.click('.ch-msg[data-id="m2"] [data-ch="responder"]')
        p.fill(caixa, 'Ótimo, aguardo'); p.press(caixa, 'Enter')
        p.wait_for_function("() => window.__mockDb.chat_mensagens.some(m => m.texto === 'Ótimo, aguardo')", timeout=3000); p.wait_for_timeout(300)
        resp = db("window.__mockDb.chat_mensagens.find(m => m.texto === 'Ótimo, aguardo')")
        cit = cit_de(resp['id'])
        ok(resp['responde_a'] == 'm2' and p.inner_text(cit + ' b') == 'Thalia' and p.inner_text(cit + ' span') == 'Saiu sim, te mando a guia.' and p.is_hidden('.ch-respondendo'),
           f'a resposta vai com a citada (responde_a) e mostra quem e o trecho; a barra sai ({p.inner_text(cit)!r})')
        p.click(cit)
        ok(p.wait_for_selector('.ch-msg[data-id="m2"].ch-destaque', timeout=2000) is not None, 'clicar na citação leva até a original, em destaque')
        p.hover('.ch-msg[data-id="m1"]'); p.click('.ch-msg[data-id="m1"] [data-ch="responder"]')
        ok('Respondendo à sua mensagem' in p.inner_text('.ch-respondendo'), 'na minha mensagem: "Respondendo à sua mensagem"')
        p.click('[data-ch="nao-responder"]')
        ok(p.is_hidden('.ch-respondendo'), 'o ✕ desiste')
        p.evaluate('l => window.__mockDb.chat_mensagens.push(l)', M('m0', 'c-th', EU, 'Thalia, lembra da guia da Adega amanhã?', 3000))
        chegar('m9', 'c-th', TH, 'Lembrei sim!', responde_a='m0')
        p.wait_for_function("s => { const c = document.querySelector(s); return !!c && c.innerText.includes('lembra da guia da Adega'); }", arg=cit_de('m9'), timeout=3000)
        ok(p.inner_text(cit_de('m9') + ' b') == 'Você', 'a resposta da Thalia a uma mensagem que não estava na tela: o trecho vem do banco ("Você")')
        p.evaluate("() => { const m = window.__mockDb.chat_mensagens.find(x => x.id === 'm2'); Object.assign(m, { apagada_em: new Date().toISOString(), texto: null }); window.__mockEmitir('chat_mensagens', 'UPDATE', m); }")
        p.wait_for_timeout(300)
        ok(p.inner_text(cit + ' span') == 'Mensagem apagada' and 'ch-cit-apagada' in (p.get_attribute(cit, 'class') or '') and p.locator('.ch-msg[data-id="m2"] [data-ch="responder"]').count() == 0,
           'apagaram a original: a citação diz "Mensagem apagada", e a apagada não tem "Responder"')

        # 4) chega da Thalia com a conversa aberta e a tela na frente: entra na hora, sem aviso, lida
        avisos0 = len(db('window.__avisos'))
        chegar('m10', 'c-th', TH, 'Valeu!')
        ok(p.eval_on_selector_all('.ch-msgs .ch-bolha', 'bs => bs.map(b => b.textContent)')[-1] == 'Valeu!' and len(db('window.__avisos')) == avisos0
           and p.query_selector('.as-selo').is_hidden(), 'chega na conversa aberta: aparece na hora, sem bipe nem número')

        # 5) chega no Escritório com a Thalia aberta: o número na linha e na aba, e o bipe (a tela está na frente)
        chegar('m11', 'c-esc', VI, 'Alguém viu o malote?')
        ok(p.inner_text(linha_de('Escritório') + ' .ch-n') == '1' and p.inner_text('.as-aba[data-aba="equipe"] .as-aba-n') == '1' and db('window.__avisos.slice(-1)[0].tipo') == 'bipe',
           'outra conversa: o número na linha e na aba, e o bipe')

        # 6) com o painel fechado: o recado da carinha com "Responder", que abre a conversa
        p.click('.as-acao[data-a="fechar"]')
        chegar('m12', 'c-esc', AD, 'Eu vi, está na recepção.')
        p.wait_for_selector('.as-recado:not([hidden])', timeout=3000)
        rec = p.inner_text('.as-recado')
        ok('Escritório' in rec and 'Adaini: Eu vi, está na recepção.' in rec and 'Responder' in rec and p.inner_text('.as-selo') == '2', f'painel fechado: o recado com quem e o quê, e o número no balão ({rec!r})')
        p.click('.as-recado .as-chip-acao'); p.wait_for_selector('.ch-v-conversa:not([hidden])', timeout=3000)
        p.wait_for_function("() => document.querySelector('.ch-v-conversa .ch-cab-quem b').textContent === 'Escritório'", timeout=3000)
        p.wait_for_function("() => document.querySelector('.as-selo').hidden", timeout=3000)
        ok(p.inner_text('.ch-msgs').count('Alguém viu o malote?') == 1 and 'Adaini' in p.inner_text('.ch-msgs'), '"Responder" abre o Escritório, com quem mandou cada uma, e lê')

        # 7) a tela atrás (outra janela na frente): o bipe e o aviso do Windows, com o som dele (26/10/2026: até ali ia mudo
        # quando o bipe tocava, e o bipe baixo passava batido); clicar nele abre a conversa
        p.evaluate('window.__naFrente = false')
        av7 = len(db('window.__avisos'))
        chegar('m13', 'c-th', TH, 'Mandei a guia no seu e-mail também.')
        p.wait_for_function('() => window.__notificacoes.length > 0', timeout=3000)
        n = db('window.__notificacoes.slice(-1)[0]')
        ok(n['titulo'] == 'Thalia' and n['body'] == 'Mandei a guia no seu e-mail também.' and n['tag'] == 'mr-chat-c-th', f'atrás: o aviso do Windows com quem e o texto ({n})')
        bipes7 = [a for a in db('window.__avisos')[av7:] if a.get('tipo') == 'bipe']
        ok(len(bipes7) == 1 and bipes7[0].get('som') is True and n['silent'] is False,
           f'atrás: o bipe e o aviso do Windows, com o som dele ({bipes7}, silent={n.get("silent")})')
        p.evaluate('window.__naFrente = true'); p.evaluate('window.__ultimaNotificacao.onclick()')
        p.wait_for_function("() => document.querySelector('.ch-v-conversa .ch-cab-quem b').textContent === 'Thalia'", timeout=3000)
        ok('Mandei a guia no seu e-mail também.' in p.inner_text('.ch-msgs'), 'clicar no aviso abre a conversa dela')

        # 8) silenciada: nada de aviso
        av, no = len(db('window.__avisos')), len(db('window.__notificacoes'))
        chegar('m14', 'c-g1', VI, 'Lembrete: e-Social amanhã.')
        ok(len(db('window.__avisos')) == av and len(db('window.__notificacoes')) == no and p.inner_text(linha_de('Fiscal e DP') + ' .ch-n') == '2',
           'na conversa silenciada: conta na linha, mas sem bipe nem aviso')

        # 9) arquivos: um PDF e uma imagem; o arquivo baixa pelo link assinado, a imagem aparece em miniatura
        #    (o primeiro link da miniatura vem vencido: a tela pede outro, uma vez)
        p.evaluate('window.__mockLinkVencido = 1; window.__mockAssinaturas = []')
        p.set_input_files('.ch-clipe input', files=[{'name': 'Guia DAS março.pdf', 'mimeType': 'application/pdf', 'buffer': b'%PDF-1.4 teste'},
                                                    {'name': 'print.png', 'mimeType': 'image/png', 'buffer': PNG}])
        ok(p.eval_on_selector_all('.ch-pend span', 'ss => ss.map(s => s.textContent)') == ['Guia DAS março.pdf', 'print.png'], 'os arquivos esperam embaixo, com o nome')
        p.click('.ch-enviar')
        p.wait_for_function("() => window.__mockDb.chat_mensagens.some(m => (m.anexos || []).length === 2)", timeout=4000)
        msg = db("window.__mockDb.chat_mensagens.find(m => (m.anexos || []).length === 2)")
        cams = [a['caminho'] for a in msg['anexos']]
        ok(cams[0] == 'c-th/' + msg['id'] + '/Guia DAS marco.pdf' and msg['anexos'][0]['nome'] == 'Guia DAS março.pdf' and 'chat/' + cams[0] in db('window.__mockDb.__arquivos'),
           f'os arquivos na pasta da conversa (o nome sem acento na pasta, o de verdade na mensagem) ({cams})')
        p.wait_for_selector('.ch-img img[src^="data:image/svg"]', timeout=3000)
        img_cam = cams[1]
        pedidos = [l for l in db('window.__mockAssinaturas') if img_cam in l]
        ok(len(pedidos) >= 2 and not p.eval_on_selector('.ch-img', 'b => b.classList.contains("ch-img-sem")'),
           f'a miniatura com o link vencido pede outro link e aparece ({len(pedidos)} pedidos)')
        antes = len(pedidos)
        p.evaluate('window.__mockLinkVencido = 5')
        p.evaluate('() => { document.querySelector(".ch-img img").src = "data:image/png;base64,AAAA" }')
        p.wait_for_selector('.ch-img.ch-img-sem', timeout=3000)
        p.wait_for_timeout(400)
        depois = len([l for l in db('window.__mockAssinaturas') if img_cam in l])
        ok(depois - antes <= 1 and p.eval_on_selector('.ch-img.ch-img-sem img', 'i => getComputedStyle(i).display') == 'none',
           f'a que não carrega de novo fica com o nome do arquivo, sem ficar pedindo link ({depois - antes} pedido a mais)')
        p.evaluate('window.__mockLinkVencido = 0')
        p.click('.ch-arq[data-caminho]')
        p.wait_for_function('() => window.__links.length > 0', timeout=3000)
        link = db('window.__links.slice(-1)[0]')
        ok('arquivos.teste/chat/c-th/' in link and 'download=Guia%20DAS%20mar%C3%A7o.pdf' in link, f'o PDF baixa pelo link assinado, com o nome de verdade ({link})')

        # 10) apagar a minha (o arquivo sai da pasta)
        p.hover('.ch-msg[data-id="' + msg['id'] + '"]'); p.click('.ch-msg[data-id="' + msg['id'] + '"] [data-ch="apagar"]')
        p.click('[data-ch="apagar-sim"]')
        p.wait_for_selector('.ch-msg[data-id="' + msg['id'] + '"].ch-apagada', timeout=3000)
        ok(db("window.__mockDb.chat_mensagens.find(m => m.id === '" + msg['id'] + "').apagada_em") and not any(k.startswith('chat/c-th/' + msg['id']) for k in db('window.__mockDb.__arquivos')),
           'apagar: a mensagem fica "apagada" e os arquivos saem da pasta')

        # 11) a busca nas mensagens: abre a conversa na mensagem achada
        p.click('[data-ch="voltar"]'); p.fill('.ch-busca input', 'malote')
        p.wait_for_selector('.ch-achada', timeout=3000)
        ok('Alguém viu o malote?' in p.inner_text('.ch-achadas') and 'Escritório' in p.inner_text('.ch-achadas'), 'a busca acha a mensagem e diz de qual conversa')
        p.click('.ch-achada'); p.wait_for_selector('.ch-msg.ch-destaque', timeout=3000)
        ok('malote' in p.inner_text('.ch-msg.ch-destaque'), 'abre a conversa com a mensagem achada em destaque')
        p.click('[data-ch="voltar"]'); p.fill('.ch-busca input', '')

        # 12) quem ainda não tem conversa: clicar abre (a função cria a conversa a dois)
        p.click(linha_de('Diego')); p.wait_for_function("() => document.querySelector('.ch-v-conversa .ch-cab-quem b').textContent === 'Diego'", timeout=3000)
        ok(any(r['nome'] == 'chat_abrir_direta' and r['a'] == {'outro': DI} for r in db('window.__rpcs')) and 'Nenhuma mensagem ainda' in p.inner_text('.ch-msgs'),
           'a conversa com o Diego nasce pela função e abre vazia')

        # 13) grupo novo e pôr alguém nele
        p.click('[data-ch="voltar"]'); p.click('[data-ch="novo-grupo"]')
        p.fill('[data-ch="nome-grupo"]', 'Societário'); p.check('.ch-quem-item input[value="' + AD + '"]'); p.click('[data-ch="criar-grupo"]')
        p.wait_for_function("() => document.querySelector('.ch-v-conversa .ch-cab-quem b').textContent === 'Societário'", timeout=3000)
        cg = [r for r in db('window.__rpcs') if r['nome'] == 'chat_criar_grupo'][-1]['a']
        ok(cg == {'titulo': 'Societário', 'emails': [AD]}, f'o grupo novo pela função, com o nome e quem entra ({cg})')
        p.click('[data-ch="menu"]'); p.click('.ch-menu [data-ch="pessoas"]')
        p.wait_for_selector('.ch-v-grupo:not([hidden]) .ch-membros', timeout=3000)
        p.select_option('[data-ch="quem-por"]', VI); p.click('[data-ch="por"]')
        p.wait_for_function("() => document.querySelector('.ch-membros').innerText.includes('Vitória')", timeout=3000)
        ok(any(r['nome'] == 'chat_grupo_adicionar' and r['a']['email'] == VI for r in db('window.__rpcs')), 'pôr a Vitória no grupo, e ela aparece em quem está')

        # 14) o painel aumentado: as duas colunas lado a lado
        p.click('.as-acao[data-a="largo"]'); p.wait_for_selector('.ch-raiz.ch-duas', timeout=3000)
        ok(p.is_visible('.ch-col-lista') and p.is_visible('.ch-col-conversa'), 'aumentado: a lista e a conversa lado a lado')
        p.click(linha_de('Thalia')); p.wait_for_function("() => document.querySelector('.ch-v-conversa .ch-cab-quem b').textContent === 'Thalia'", timeout=3000)
        ok(p.is_visible('.ch-col-lista') and p.query_selector('.ch-linha.ch-atual b').inner_text() == 'Thalia', 'a conversa aberta fica marcada na lista ao lado')

        # 15) recarregar: a aba Equipe e a conversa continuam abertas
        p.reload(); p.wait_for_selector('.ch-v-conversa:not([hidden]) .ch-msg', timeout=6000)
        ok(p.get_attribute('.as-aba[data-aba="equipe"]', 'aria-selected') == 'true' and p.inner_text('.ch-v-conversa .ch-cab-quem b') == 'Thalia', 'recarregou: a aba Equipe e a conversa da Thalia continuam')
        p.click('.as-aba[data-aba="assistente"]')
        ok(p.is_visible('.as-entrada textarea') and p.is_hidden('.ch-raiz'), 'a aba do assistente volta com a caixa de perguntas')
        ok(not erros, f'sem erro de JavaScript ({erros[:3]})')
        p.close()

        # 15b) a tela que ainda não recebeu nenhum clique, atrás (o navegador não deixa o bipe soar): o aviso do Windows vai
        # com o som dele
        cx = b.new_context(viewport={'width': 1400, 'height': 900})
        r = cx.new_page(); errosr = []; r.on('pageerror', lambda e: errosr.append(str(e)))
        r.add_init_script(TOUR); r.add_init_script(SEMEAR)
        # o Chromium dos testes já abre a tela "ativada" e com o som liberado; aqui ele faz como o navegador de verdade sem
        # nenhum clique: a tela sem ativação e o áudio parado
        r.add_init_script("""(() => {
          Object.defineProperty(Navigator.prototype, 'userActivation', { configurable: true, get: () => ({ hasBeenActive: false, isActive: false }) });
          if (window.AudioContext) Object.defineProperty(AudioContext.prototype, 'state', { configurable: true, get: () => 'suspended' });
        })()""")
        r.goto(base + 'index.html'); r.wait_for_selector('.as-lancador', timeout=6000)
        r.wait_for_function("() => !document.querySelector('.as-selo').hidden", timeout=6000)
        r.evaluate('window.__naFrente = false')
        r.evaluate("() => { const l = { id: 'ms1', conversa_id: 'c-esc', autor: '" + VI + "', texto: 'Chegou o malote.', anexos: [], criada_em: new Date().toISOString(), apagada_em: null }; window.__mockDb.chat_mensagens.push(l); window.__mockEmitir('chat_mensagens', 'INSERT', l); }")
        r.wait_for_function('() => window.__notificacoes.length > 0', timeout=5000)
        nr, avr = r.evaluate('window.__notificacoes.slice(-1)[0]'), r.evaluate('window.__avisos.filter(a => a.tipo === "bipe")')
        ok(r.evaluate('navigator.userActivation.hasBeenActive') is False and nr['silent'] is False and len(avr) == 1 and avr[0].get('som') is False,
           f'a tela sem nenhum clique, atrás: o bipe não soaria, e o aviso do Windows vai com o som dele ({avr}, silent={nr.get("silent")})')
        ok(not errosr, f'sem erro de JavaScript na tela sem clique ({errosr[:3]})')
        cx.close()

        # 15b) o banco ainda sem a tabela das reações (07/12/2026): a tela segue sem o "Reagir" e o canal ao vivo não se inscreve
        # nela (o Supabase recusaria a entrada do canal inteiro, e o banco falso faz o mesmo: CHANNEL_ERROR)
        cs = b.new_context(viewport={'width': 1400, 'height': 900})
        s2 = cs.new_page(); erross = []; s2.on('pageerror', lambda e: erross.append(str(e)))
        s2.add_init_script(TOUR); s2.add_init_script(SEMEAR)
        s2.add_init_script("window.__mockErroTabela = { chat_reacoes: \"Could not find the table 'public.chat_reacoes' in the schema cache\" }")
        s2.goto(base + 'index.html'); s2.wait_for_selector('.as-lancador', timeout=6000)
        s2.click('.as-lancador'); s2.click('.as-aba[data-aba="equipe"]'); s2.wait_for_selector('.ch-linha', timeout=3000)
        s2.wait_for_timeout(300)
        s2.click('[data-ch="avisos"]'); s2.wait_for_selector('.ch-pa:not([hidden]) .ch-pa-item', timeout=2000)
        lig = s2.evaluate("() => { const l = document.querySelector('.ch-pa-item[data-item=\"ligacao\"]'); return l ? l.classList.contains('ch-pa-ok') : null; }")
        ok(lig is True, f'sem a tabela das reações, o chat segue ao vivo (a ligação no painel dos avisos) ({lig})')
        s2.keyboard.press('Escape')
        s2.click(linha_de('Thalia')); s2.wait_for_selector('.ch-v-conversa:not([hidden]) .ch-msg[data-id="m1"]', timeout=3000)
        s2.wait_for_timeout(300)
        ouvem = s2.evaluate("() => window.__mockCanais.filter(c => c.nome.startsWith('chat-db:')).map(c => c.ouvintes.filter(o => o.filtro.table === 'chat_reacoes').length)")
        ok(ouvem == [0] and s2.locator('.ch-msgs [data-ch="reagir"]').count() == 0 and s2.locator('.ch-reacoes').count() == 0 and s2.locator('.ch-msgs [data-ch="responder"]').count() > 0,
           f'e sem o "Reagir", com o canal ao vivo sem ouvir a tabela ({ouvem})')
        s2.evaluate("() => { const l = { id: 'mr1', conversa_id: 'c-th', autor: '" + TH + "', texto: 'Recebeu a guia?', anexos: [], criada_em: new Date().toISOString(), apagada_em: null }; window.__mockDb.chat_mensagens.push(l); window.__mockEmitir('chat_mensagens', 'INSERT', l); }")
        s2.wait_for_selector('.ch-msg[data-id="mr1"]', timeout=3000)
        ok(s2.locator('.ch-msg[data-id="mr1"] [data-ch="reagir"]').count() == 0 and not erross, f'a mensagem chega na hora, sem o "Reagir", e sem erro de JavaScript ({erross[:3]})')
        cs.close()

        # 16) no celular: nada de aviso nem do botão de avisos
        cel = b.new_context(viewport={'width': 390, 'height': 844}, user_agent='Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148', has_touch=True)
        q = cel.new_page(); errosq = []; q.on('pageerror', lambda e: errosq.append(str(e)))
        q.add_init_script(TOUR); q.add_init_script(SEMEAR)
        q.goto(base + 'index.html'); q.wait_for_selector('.as-lancador', timeout=6000)
        q.click('.as-lancador'); q.click('.as-aba[data-aba="equipe"]'); q.wait_for_selector('.ch-linha', timeout=3000)
        ok(q.is_hidden('[data-ch="avisos"]'), 'no celular, sem o botão de avisos')
        q.evaluate("() => { const l = { id: 'mc1', conversa_id: 'c-esc', autor: '" + VI + "', texto: 'oi', anexos: [], criada_em: new Date().toISOString(), apagada_em: null }; window.__mockDb.chat_mensagens.push(l); window.__mockEmitir('chat_mensagens', 'INSERT', l); }")
        q.wait_for_timeout(700)
        ok(q.evaluate('window.__avisos.length') == 0 and q.evaluate('window.__notificacoes.length') == 0 and q.inner_text('.ch-linha:has(b:text-is("Escritório")) .ch-n') == '1',
           'no celular, a mensagem conta na lista, sem bipe nem aviso')
        ok(not errosq, f'sem erro de JavaScript no celular ({errosq[:3]})')
        cel.close()

        # 17) os avisos deste computador (26/10/2026, pedido do Samuel: "quero que funcione, com som e com aviso do windows"):
        # o sininho do rodapé abre o painel (o que está ligado e o que falta); o "Testar o aviso" toca o bipe e manda um aviso
        # do Windows de teste e, pela resposta, diz o que fazer; o bipe liga e desliga só ali (a chave velha, que um clique no
        # sininho desligava, sai); e a ligação ao vivo que o servidor encerra volta sozinha. No Chrome do Windows (o do escritório)
        WIN = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/155.0.0.0 Safari/537.36'
        cw = b.new_context(viewport={'width': 1400, 'height': 900}, user_agent=WIN)
        w = cw.new_page(); errosw = []; w.on('pageerror', lambda e: errosw.append(str(e)))
        w.add_init_script(TOUR); w.add_init_script(SEMEAR)
        w.add_init_script("localStorage.setItem('mr_chat_som:" + EU + "', 'nao')")   # o bipe desligado pela chave velha
        w.goto(base + 'index.html'); w.wait_for_selector('.as-lancador', timeout=6000)
        w.click('.as-lancador'); w.click('.as-aba[data-aba="equipe"]'); w.wait_for_selector('.ch-linha', timeout=3000)
        ok(w.evaluate("localStorage.getItem('mr_chat_som:" + EU + "')") is None and w.inner_text('.ch-avisos-txt') == 'Avisos ligados'
           and w.get_attribute('[data-ch="avisos"]', 'aria-expanded') == 'false',
           f'a chave velha do bipe (desligado por um clique no sininho) sai: o bipe volta ligado ({w.inner_text(".ch-avisos-txt")!r})')
        w.click('[data-ch="avisos"]'); w.wait_for_selector('.ch-pa:not([hidden]) .ch-pa-item', timeout=2000)
        # (o sistema como aplicativo, 20/12/2026: o quarto item, a escolha de cada um — no Chrome sem o pedido de instalar, o menu)
        itens = w.eval_on_selector_all('.ch-pa-item', 'ls => ls.map(l => l.dataset.item + ":" + (l.classList.contains("ch-pa-ok") ? "ok" : l.classList.contains("ch-pa-opc") ? "opc" : "falta"))')
        ok(itens == ['windows:ok', 'bipe:ok', 'ligacao:ok', 'app:opc'] and w.get_attribute('[data-ch="avisos"]', 'aria-expanded') == 'true' and 'Avisos deste computador' in w.inner_text('.ch-pa'),
           f'o sininho abre "Avisos deste computador": tudo ligado e ao vivo ({itens})')
        av0, no0 = len(w.evaluate('window.__avisos')), len(w.evaluate('window.__notificacoes'))
        w.click('[data-ch="avisos-testar"]'); w.wait_for_selector('[data-ch="teste-sem-aviso"]', timeout=2000)
        bip = [a for a in w.evaluate('window.__avisos')[av0:] if a.get('tipo') == 'bipe']
        nt = w.evaluate('window.__notificacoes')[no0:]
        ok(len(bip) == 1 and len(nt) == 1 and nt[0]['titulo'] == 'Teste do aviso do chat' and nt[0]['silent'] is False and 'Ouviu o bipe e viu o aviso?' in w.inner_text('.ch-pa-teste'),
           f'"Testar o aviso": o bipe e um aviso do Windows de teste, com o som dele; e pergunta o que ouviu e viu ({bip}, {nt})')
        w.click('[data-ch="teste-sem-aviso"]')
        txt = w.inner_text('.ch-pa-teste')
        ok('O Windows está escondendo os avisos do Google Chrome' in txt and 'Não incomodar' in txt and w.get_attribute('.ch-pa-teste a', 'href') == 'ms-settings:notifications'
           and w.is_visible('[data-ch="avisos-testar"]'), f'"Não vi o aviso": o que mudar no Windows, o atalho pras notificações e o "Testar de novo" ({txt!r})')
        w.click('[data-ch="avisos-testar"]'); w.click('[data-ch="teste-sem-bipe"]')
        ok('O som do Google Chrome não está saindo' in w.inner_text('.ch-pa-teste') and w.get_attribute('.ch-pa-teste a', 'href') == 'ms-settings:apps-volume', '"Não ouvi o bipe": o Mixer de volume')
        w.click('[data-ch="avisos-testar"]'); w.click('[data-ch="teste-tudo"]')
        ok('Tudo certo neste computador' in w.inner_text('.ch-pa-teste'), '"Ouvi e vi": tudo certo')
        # o bipe desliga só ali, com o nome escrito; a mensagem que chega com a tela atrás: sem bipe, e o aviso do Windows com o som dele
        w.click('[data-ch="bipe-alternar"]')
        ok(w.evaluate("localStorage.getItem('mr_chat_bipe:" + EU + "')") == 'nao' and w.inner_text('.ch-avisos-txt') == 'Avisos · sem bipe'
           and 'ch-pa-falta' in w.get_attribute('.ch-pa-item[data-item="bipe"]', 'class') and w.inner_text('[data-ch="bipe-alternar"]') == 'Ligar o bipe'
           and 'ch-falta' in w.get_attribute('[data-ch="avisos"]', 'class'), 'desligar o bipe: só no painel, e o sininho diz')
        w.evaluate('window.__naFrente = false'); av1, no1 = len(w.evaluate('window.__avisos')), len(w.evaluate('window.__notificacoes'))
        w.evaluate("() => { const l = { id: 'mw1', conversa_id: 'c-esc', autor: '" + VI + "', texto: 'Chegou o malote.', anexos: [], criada_em: new Date().toISOString(), apagada_em: null }; window.__mockDb.chat_mensagens.push(l); window.__mockEmitir('chat_mensagens', 'INSERT', l); }")
        w.wait_for_function('n => window.__notificacoes.length > n', arg=no1, timeout=4000)
        nw = w.evaluate('window.__notificacoes.slice(-1)[0]')
        ok(not [a for a in w.evaluate('window.__avisos')[av1:] if a.get('tipo') == 'bipe'] and nw['body'] == 'Vitória: Chegou o malote.' and nw['silent'] is False,
           f'sem bipe: a mensagem chega com o aviso do Windows, com o som dele ({nw})')
        w.evaluate('window.__naFrente = true'); w.click('[data-ch="bipe-alternar"]')
        ok(w.inner_text('.ch-avisos-txt') == 'Avisos ligados' and w.evaluate("localStorage.getItem('mr_chat_bipe:" + EU + "')") == 'sim', 'ligar o bipe de novo')
        w.focus('[data-ch="bipe-alternar"]'); w.keyboard.press('Escape')
        ok(w.is_hidden('.ch-pa') and w.evaluate('() => document.activeElement.dataset.ch') == 'avisos' and w.is_visible('.as-painel'),
           'Esc fecha só os avisos (o painel do balão fica) e o foco volta pro sininho')
        # a ligação que o servidor encerra (o login venceu com o computador dormindo): volta sozinha, com um canal novo
        rpcs0 = len(w.evaluate('window.__rpcs'))
        w.evaluate("window.__mockFecharCanal('chat-db:')")
        w.click('[data-ch="avisos"]'); w.wait_for_selector('.ch-pa:not([hidden])', timeout=2000)
        lig = w.inner_text('.ch-pa-item[data-item="ligacao"]')
        ok('ch-pa-falta' in w.get_attribute('.ch-pa-item[data-item="ligacao"]', 'class') and 'voltando sozinha' in lig, f'o servidor encerrou a ligação: o painel diz que está voltando ({lig!r})')
        w.wait_for_function("() => window.__mockCanais.some(c => c.nome === 'chat-db:" + EU + ":1')", timeout=6000)
        w.wait_for_function("() => document.querySelector('.ch-pa-item[data-item=\"ligacao\"]').classList.contains('ch-pa-ok')", timeout=3000)
        canais = [c for c in w.evaluate('window.__mockCanais.map(c => c.nome)') if c.startswith('chat-db:')]
        voltou = [r['nome'] for r in w.evaluate('window.__rpcs')[rpcs0:]]
        ok(canais == ['chat-db:' + EU + ':1'] and 'chat_resumo' in voltou, f'volta sozinha com um canal novo (um só) e confere o que chegou enquanto isso ({canais}, {voltou})')
        w.click('[data-ch="avisos-fechar"]')
        av2 = len(w.evaluate('window.__avisos'))
        w.evaluate("() => { const l = { id: 'mw2', conversa_id: 'c-esc', autor: '" + AD + "', texto: 'Voltei.', anexos: [], criada_em: new Date().toISOString(), apagada_em: null }; window.__mockDb.chat_mensagens.push(l); window.__mockEmitir('chat_mensagens', 'INSERT', l); }")
        w.wait_for_function('n => window.__avisos.length > n', arg=av2, timeout=3000)
        ok([a for a in w.evaluate('window.__avisos')[av2:] if a.get('tipo') == 'bipe'] and w.is_hidden('.ch-pa'), 'depois de voltar, a mensagem nova chega na hora, com o bipe')
        ok(not errosw, f'sem erro de JavaScript nos avisos ({errosw[:3]})')
        cw.close()
        b.close()
    srv.shutdown()
    print('\n' + ('Tudo certo.' if not falhas else f'{falhas} falha(s).'))
    sys.exit(1 if falhas else 0)

if __name__ == '__main__':
    main(fotos='--fotos' in sys.argv)
