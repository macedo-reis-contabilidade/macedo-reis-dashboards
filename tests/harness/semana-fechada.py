"""A semana fechada (20/12/2026, assets/js/semana-fechada.js): uma vez por semana, a carinha do assistente diz como foi a
semana de quem entrou — de sexta às 15h até domingo, "Semana fechando: …"; na segunda, "Na semana passada …". As contas
e os textos têm teste próprio (tests/semana-fechada.test.mjs); aqui, a tela. Sem login e sem banco: o mock do
conferir.py, com o relógio parado e as tarefas inventadas (as da Thalia, de 07/12 a 21/12/2026, e algumas da Vitória e do
Samuel, pro total do escritório).

    python tests/harness/semana-fechada.py

Confere:
  1. a sexta às 16h, a Thalia: a primeira tela é a saudação do dia (sem a semana, e sem nada pra hoje: "Nada pra hoje, mas
     você tem 1 atrasada. Ela já foi feita?", no lugar do "Hoje você tem 0 tarefas"); a segunda tela, a semana fechando, com
     o que ela concluiu, quanto a mais que na passada, os dias zerados, o escritório e o "Bom fim de semana!"; a carinha
     pula (a semana passou a passada); a chave da semana fica gravada e a semana não volta (a mesma tela de novo, outra tela);
  2. a sexta às 14h59 com a Agenda aberta: nada; às 15h01, a semana chega sozinha (o relógio que passa das 15h);
  3. a segunda às 9h: a segunda tela diz "Na semana passada …", com a semana inteira (o sábado entra, a segunda não);
  4. a terça: nada, e nenhuma chave;
  5. a Adaini (nada concluído na semana: as férias): sem recado da semana, e a chave gravada (não lê de novo a cada tela);
  6. a leitura que falha: sem recado e sem a chave (a tela seguinte tenta de novo);
e nenhum erro de JavaScript. Termina com código 1 se alguma checagem falhar.
Pré-requisito: pip install playwright e python -m playwright install chromium
"""
import sys, json, pathlib, datetime
sys.dont_write_bytecode = True
try: sys.stdout.reconfigure(encoding='utf-8')
except Exception: pass
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from conferir import montar_site, servir

THALIA, ADAINI = 'fiscal@macedoereis.com.br', 'contabil@macedoereis.com.br'
BR = datetime.timezone(datetime.timedelta(hours=-3))
SEXTA = datetime.datetime(2026, 12, 18, 16, 0, tzinfo=BR)
SEXTA_ANTES = datetime.datetime(2026, 12, 18, 14, 59, 30, tzinfo=BR)
SEXTA_DEPOIS = datetime.datetime(2026, 12, 18, 15, 1, tzinfo=BR)
SEGUNDA = datetime.datetime(2026, 12, 21, 9, 0, tzinfo=BR)
TERCA = datetime.datetime(2026, 12, 22, 10, 0, tzinfo=BR)
TOUR = "(() => { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).startsWith('mr_tour_') ? 'ok' : g.call(this, k); }; })()"
PULOS = "(() => { const a = DOMTokenList.prototype.add; window.__pulos = 0; DOMTokenList.prototype.add = function (...c) { if (c.includes('as-pulo')) window.__pulos++; return a.apply(this, c); }; })()"
CHAVE = 'mr_semana_fechada:%s:2026-12-14'

k = 0
def tarefa(**c):
    global k; k += 1
    t = {'id': 'sf%d' % k, 'titulo': 'Tarefa %d (teste)' % k, 'setor': 'fiscal', 'responsavel': 'Vitória', 'prazo': '2026-11-02', 'status': 'concluida',
         'prioridade': 'media', 'cliente_id': None, 'proposta_id': None, 'hora': None, 'transicao_id': None, 'posicao': 10, 'clientes': None,
         'concluida_em': None, 'concluida_por': None}
    t.update(c); return t
def feita(quando, por=THALIA):   # concluída por alguém, de uma tarefa antiga da Vitória (não aparece no dia da Thalia)
    return tarefa(concluida_em=quando, concluida_por=por)
def da_thalia(prazo, quando):    # uma tarefa da Thalia com prazo na semana; quando = a hora da conclusão (None = aberta)
    return tarefa(responsavel='Thalia', prazo=prazo, status='concluida' if quando else 'pendente', concluida_em=quando, concluida_por=THALIA if quando else None)

# os dias da Thalia: 14 zerado (duas no dia), 15 feita só no dia 16, 16 zerado, 17 aberta, 18 feita no dia (conta na segunda)
DIAS = [da_thalia('2026-12-14', '2026-12-14T10:00:00-03:00'), da_thalia('2026-12-14', '2026-12-14T16:00:00-03:00'),
        da_thalia('2026-12-15', '2026-12-16T09:00:00-03:00'), da_thalia('2026-12-16', '2026-12-16T11:00:00-03:00'),
        da_thalia('2026-12-17', None), da_thalia('2026-12-18', '2026-12-18T11:00:00-03:00')]
ESTA = [feita('2026-12-%02dT%02d:20:00-03:00' % (d, h)) for d, h in [(14, 9), (15, 10), (15, 14), (16, 15), (17, 9), (17, 11), (18, 10)]]
PASSADA = [feita('2026-12-%02dT%02d:00:00-03:00' % (d, h)) for d, h in [(7, 9), (8, 9), (8, 15), (9, 10), (10, 11), (11, 9), (11, 16)]] \
          + [feita('2026-12-13T23:59:00-03:00')]                 # domingo 23h59: da passada
OUTRAS = [feita('2026-12-15T10:00:00-03:00', 'rh@macedoereis.com.br') for _ in range(5)] \
         + [feita('2026-12-16T10:00:00-03:00', 'financeiro@macedoereis.com.br') for _ in range(3)]
ANTES = [feita('2026-12-06T23:59:00-03:00')]                     # antes da passada: fora
DEPOIS = [feita('2026-12-19T10:00:00-03:00'), feita('2026-12-21T08:00:00-03:00')]   # o sábado (entra na segunda) e a segunda (não)

def instante(s): return datetime.datetime.fromisoformat(s)
def contar(lista, de, ate=None, por=THALIA):
    return sum(1 for t in lista if t['status'] == 'concluida' and t['concluida_em'] and (t['concluida_por'] == por if por else str(t['concluida_por']).endswith('@macedoereis.com.br'))
               and instante(t['concluida_em']) >= de and (ate is None or instante(t['concluida_em']) < ate))
SEG14, SEG07, SEG21 = (datetime.datetime(2026, 12, d, 0, 0, tzinfo=BR) for d in (14, 7, 21))
SEXTA_LISTA = DIAS + ESTA + PASSADA + OUTRAS + ANTES
SEGUNDA_LISTA = SEXTA_LISTA + DEPOIS

def frase(tipo, n, p, z, todos):
    qual = 'na anterior' if tipo == 'fechada' else 'na passada'
    t = ('Na semana passada você concluiu ' if tipo == 'fechada' else 'Semana fechando: você concluiu ') + '%d tarefas, %d a mais que %s, e zerou %d dias.' % (n, n - p, qual, z)
    return t + ' O escritório todo concluiu %d.' % todos + (' Bom fim de semana!' if tipo == 'fechando' else '')
N_SEXTA, P_SEXTA, T_SEXTA = contar(SEXTA_LISTA, SEG14), contar(SEXTA_LISTA, SEG07, SEG14), contar(SEXTA_LISTA, SEG14, por=None)
N_SEG, P_SEG, T_SEG = contar(SEGUNDA_LISTA, SEG14, SEG21), contar(SEGUNDA_LISTA, SEG07, SEG14), contar(SEGUNDA_LISTA, SEG14, SEG21, por=None)
TEXTO_SEXTA, TEXTO_SEGUNDA = frase('fechando', N_SEXTA, P_SEXTA, 2, T_SEXTA), frase('fechada', N_SEG, P_SEG, 3, T_SEG)

def semear(lista):
    return """
(() => {
  const SO = %s;
  let db;
  Object.defineProperty(window, '__mockDb', { configurable: true, get() { return db; }, set(v) { db = v; v.tarefas = SO.map(t => ({ ...t })); } });
})();
""" % json.dumps(lista, ensure_ascii=False)

falhas = 0
def ok(cond, msg):
    global falhas
    print(('  ✓ ' if cond else '  ✗ ') + msg)
    if not cond: falhas += 1

RECADO = "() => { const r = document.querySelector('.as-recado'); return r && !r.hidden ? (document.querySelector('.as-recado-txt') || {}).textContent || '' : null; }"

def main():
    from playwright.sync_api import sync_playwright
    montar_site()
    srv, porta = servir(); base = f'http://127.0.0.1:{porta}/'
    erros = []
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        def pagina(quando, email=THALIA, lista=SEXTA_LISTA, extra=None):
            p = b.new_page(viewport={'width': 1366, 'height': 860})
            p.clock.set_fixed_time(quando)
            for s in (TOUR, PULOS, "window.__mockEmail = '%s'" % email, 'window.__assistenteRecados = true', 'window.__semanaFechada = true', semear(lista)) + ((extra,) if extra else ()):
                p.add_init_script(s)
            p.on('pageerror', lambda e: erros.append(str(e)))
            return p
        def recado(p, ms=9000):
            try: p.wait_for_function("() => { const r = document.querySelector('.as-recado'); return !!(r && !r.hidden && ((document.querySelector('.as-recado-txt') || {}).textContent || '').trim()); }", timeout=ms)
            except Exception: return None
            return p.evaluate(RECADO)
        def quieto(p, ms=3500):
            p.wait_for_timeout(ms); return p.evaluate(RECADO)
        chave = lambda p, email=THALIA: p.evaluate('k => localStorage.getItem(k)', CHAVE % email)

        print('1. A sexta às 16h, a Thalia')
        p = pagina(SEXTA)
        p.goto(base + 'index.html')
        s = recado(p)
        ok(s is not None and s.startswith('Boa tarde, Thalia!') and 'Semana' not in s, f'a primeira tela é a saudação do dia, sem a semana ({(s or "")[:60]})')
        ok(s is not None and s.startswith('Boa tarde, Thalia! Nada pra hoje, mas você tem 1 atrasada. Ela já foi feita?'),
           f'sem nada pra hoje, sem o "Hoje você tem 0 tarefas"; com uma atrasada só, "Ela já foi feita?" ({(s or "")[:90]})')
        p.click('.as-recado-x')
        p.goto(base + 'fiscal.html')
        s = recado(p)
        ok(s == TEXTO_SEXTA, f'a segunda tela: a semana fechando ({s!r} · esperado {TEXTO_SEXTA!r})')
        ok(p.evaluate('window.__pulos') >= 1, 'a carinha pula (a semana passou a passada)')
        ok(chave(p) == '1', 'a chave da semana fica gravada')
        p.click('.as-recado-x')
        p.reload(); s = quieto(p)
        ok(not s or 'Semana' not in s, f'a mesma tela de novo: a semana não volta ({(s or "")[:50]})')
        p.goto(base + 'dp.html'); s = quieto(p)
        ok(not s or 'Semana' not in s, f'outra tela: também não ({(s or "")[:50]})')
        p.close()

        print('2. A sexta às 14h59, com a Agenda aberta')
        hoje = "localStorage.setItem('mr_assistente_dia:%s:2026-12-18:saudacao', '1'); localStorage.setItem('mr_assistente_dia:%s:2026-12-18:agenda.html', '1'); window.__semanaEsperaMs = 6000;" % (THALIA, THALIA)
        p = pagina(SEXTA_ANTES, extra=hoje)
        p.goto(base + 'agenda.html')
        p.wait_for_selector('#agConteudo', timeout=8000)
        s = quieto(p, 3000)
        ok(s is None and chave(p) is None, f'às 14h59, nada ({s!r})')
        p.clock.set_fixed_time(SEXTA_DEPOIS)
        s = recado(p, 9000)
        ok(s == TEXTO_SEXTA, f'às 15h01, a semana chega sozinha, com a tela aberta ({s!r})')
        p.close()

        print('3. A segunda às 9h')
        p = pagina(SEGUNDA, lista=SEGUNDA_LISTA)
        p.goto(base + 'index.html')
        s = recado(p)
        ok(s is not None and s.startswith('Bom dia, Thalia!') and 'semana' not in s.lower(), f'a primeira tela é a saudação do dia ({(s or "")[:50]})')
        p.click('.as-recado-x')
        p.goto(base + 'fiscal.html')
        s = recado(p)
        ok(s == TEXTO_SEGUNDA, f'a segunda tela: a semana passada inteira ({s!r} · esperado {TEXTO_SEGUNDA!r})')
        ok(N_SEG == N_SEXTA + 1, f'o sábado entrou e a segunda não ({N_SEXTA} → {N_SEG})')
        p.close()

        print('4. A terça')
        p = pagina(TERCA, lista=SEGUNDA_LISTA)
        p.goto(base + 'index.html'); recado(p); p.click('.as-recado-x')
        p.goto(base + 'fiscal.html'); s = quieto(p)
        ok((not s or 'emana' not in s) and chave(p) is None, f'nada, e nenhuma chave ({(s or "")[:50]})')
        p.close()

        print('5. A Adaini, sem nada concluído na semana')
        p = pagina(SEXTA, email=ADAINI)
        p.goto(base + 'index.html'); recado(p)
        if p.evaluate(RECADO) is not None: p.click('.as-recado-x')
        p.goto(base + 'fiscal.html'); s = quieto(p)
        ok((not s or 'emana' not in s) and chave(p, ADAINI) == '1', f'sem recado da semana, e a chave gravada ({(s or "")[:50]} · {chave(p, ADAINI)!r})')
        p.close()

        print('6. A leitura que falha')
        p = pagina(SEXTA, extra="window.__mockErroTabela = { tarefas: 'sem rede' }")
        p.goto(base + 'index.html'); recado(p)
        if p.evaluate(RECADO) is not None: p.click('.as-recado-x')
        p.goto(base + 'fiscal.html'); s = quieto(p)
        ok((not s or 'emana' not in s) and chave(p) is None, f'sem recado e sem a chave: a tela seguinte tenta de novo ({(s or "")[:50]})')
        p.close()

        b.close()
    srv.shutdown()
    ok(not erros, f'nenhum erro de JavaScript ({erros[:2]})')
    print('\n' + ('Tudo certo.' if not falhas else f'{falhas} falha(s).'))
    sys.exit(1 if falhas else 0)

if __name__ == '__main__':
    main()
