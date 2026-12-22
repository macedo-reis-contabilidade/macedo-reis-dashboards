"""O que mudou na Agenda, num tour curto (20/12/2026, as melhorias da tarde, e 21/12/2026, o painel do dia): quem já tinha
visto o tour da Agenda vê uma vez só as novidades — o painel, a lupa e a Nova tarefa; e, se ainda não viu as de 20/12, o
painel e a lupa com elas (anotar direto, as que ficaram pra trás, arrastar pra outro dia, a sequência e a semana, buscar e
anotar de qualquer tela) —; quem nunca viu vê o tour inteiro, que já as mostra, e não as vê de novo depois. Sem login e sem
banco: o mock do conferir.py, entrando como a Thalia, com o relógio parado numa terça-feira (22/12/2026).

    python tests/harness/agenda-novidades.py

Confere:
  1. quem já viu o tour inteiro e não as novidades de 20/12: os 7 passos na ordem ("1 de 7" no primeiro), e o Concluir grava
     que viu as duas levas; quem já viu as de 20/12: só os 3 do painel, e na tela estreita, sem o painel, 2;
  2. o "Rever o tour desta página" (o "?" do canto) é o tour inteiro, não o das novidades;
  3. de novo na tela, nenhum tour;
  4. quem nunca viu: o tour inteiro, com o anotar no segundo passo, e as novidades ficam como vistas;
  5. sem as atrasadas, o passo delas fica de fora (6 passos);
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
HOJE = '2026-12-22'
EMAIL = 'fiscal@macedoereis.com.br'
CHAVE_V2 = 'mr_tour_agenda_v2::' + EMAIL
CHAVE_NOV = 'mr_tour_agenda_novidades_2012::' + EMAIL
CHAVE_PAINEL = 'mr_tour_agenda_painel_2112::' + EMAIL

def T(id, titulo, prazo, **extra):
    t = {'id': id, 'titulo': titulo, 'setor': 'fiscal', 'responsavel': 'Thalia', 'prazo': prazo, 'status': 'pendente', 'prioridade': 'media',
         'cliente_id': None, 'clientes': None, 'proposta_id': None, 'hora': None, 'transicao_id': None, 'posicao': 500, 'concluida_em': None, 'concluida_por': None}
    t.update(extra)
    return t

TAREFAS = [T('n1', 'PGDAS (teste)', '2026-12-18'), T('n2', 'Conferir o caixa (teste)', HOJE)]
SEMEAR = """
(() => {
  window.__mockEmail = '%s';
  const EXTRA = %s, SEM_ATRAS = %s;
  let db;
  Object.defineProperty(window, '__mockDb', { configurable: true, get() { return db; }, set(v) {
    db = v;
    // sem as atrasadas (o 5): as da Thalia que venceram passam pra hoje
    if (SEM_ATRAS) v.tarefas.forEach(t => { if (t.prazo && t.prazo < '%s' && t.status !== 'concluida') t.prazo = '%s'; });
    v.tarefas = v.tarefas.concat(EXTRA.filter(t => !SEM_ATRAS || t.prazo >= '%s').map(t => ({ ...t })));
  } });
})();
"""
def semear(sem_atras=False):
    return SEMEAR % (EMAIL, json.dumps(TAREFAS, ensure_ascii=False), 'true' if sem_atras else 'false', HOJE, HOJE, HOJE)
VIU_INTEIRO = "try { localStorage.setItem('%s', 'ok'); } catch (e) {}" % CHAVE_V2
VIU_2012 = VIU_INTEIRO + "try { localStorage.setItem('%s', 'ok'); } catch (e) {}" % CHAVE_NOV

PAINEL = ['O dia num painel só', 'A busca virou a lupa', 'A Nova tarefa mora aqui']
NOVIDADES = PAINEL[:2] + ['Anote direto aqui', 'Ficaram pra trás', 'Arraste pra outro dia', 'A sua sequência e a sua semana', 'Buscar e anotar de qualquer tela']

falhas = 0
def ok(cond, msg):
    global falhas
    print(('  ✓ ' if cond else '  ✗ ') + msg)
    if not cond: falhas += 1

def passos(p, maximo=12):
    """Os títulos do tour aberto, do primeiro ao Concluir, e o contador do primeiro passo."""
    titulos, primeiro = [], None
    for _ in range(maximo):
        if not p.query_selector('.mrt-box'): break
        titulos.append(p.text_content('.mrt-box h4'))
        if primeiro is None: primeiro = p.text_content('.mrt-box .mrt-passo')
        p.click('.mrt-box [data-a="prox"]')
        p.wait_for_timeout(150)
    return titulos, primeiro

def main():
    from playwright.sync_api import sync_playwright
    montar_site()
    srv, porta = servir(); base = f'http://127.0.0.1:{porta}/'
    erros = []
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        def pagina(*scripts, largura=1366):
            p = b.new_page(viewport={'width': largura, 'height': 900}, color_scheme='dark')
            p.clock.set_fixed_time(TERCA)
            for s in scripts: p.add_init_script(s)
            p.on('pageerror', lambda e: erros.append(str(e)))
            return p
        guardado = lambda p, k: p.evaluate('k => localStorage.getItem(k)', k)

        print('1. Quem já viu o tour inteiro: só as novidades')
        p = pagina(semear(), VIU_INTEIRO)
        p.goto(base + 'agenda.html')
        p.wait_for_selector('.mrt-box h4', timeout=15000)
        titulos, primeiro = passos(p)
        ok(titulos == NOVIDADES and primeiro == '1 de 7', f'1. os 7 passos das novidades, na ordem ({titulos}, {primeiro!r})')
        ok(guardado(p, CHAVE_NOV) == 'ok' and guardado(p, CHAVE_PAINEL) == 'ok', '1. o Concluir grava que viu as novidades (as duas levas)')

        print('2. O "Rever o tour" é o inteiro')
        p.click('.topbar .user-chip')
        p.click('.tb-menu [data-m="tour"]')
        p.wait_for_selector('.mrt-box h4', timeout=5000)
        t1 = p.text_content('.mrt-box h4')
        p.click('.mrt-box [data-a="prox"]'); p.wait_for_timeout(150)
        t2 = p.text_content('.mrt-box h4')
        ok(t1 == 'A semana num olhar' and t2 == 'Anote direto aqui', f'2. o tour inteiro, com o anotar no segundo passo ({t1!r}, {t2!r})')
        p.keyboard.press('Escape')
        p.wait_for_timeout(200)

        print('3. De novo na tela: nenhum tour')
        p.reload()
        p.wait_for_selector('.ag-dia-col', timeout=10000)
        p.wait_for_timeout(2500)
        ok(not p.query_selector('.mrt-box'), '3. nenhum tour')
        p.close()

        print('3b. Quem já viu as novidades de 20/12: só o painel')
        p = pagina(semear(), VIU_2012)
        p.goto(base + 'agenda.html')
        p.wait_for_selector('.mrt-box h4', timeout=15000)
        titulos, primeiro = passos(p)
        ok(titulos == PAINEL and primeiro == '1 de 3' and guardado(p, CHAVE_PAINEL) == 'ok', f'3b. os 3 passos do painel, uma vez ({titulos}, {primeiro!r})')
        p.reload()
        p.wait_for_selector('.ag-dia-col', timeout=10000)
        p.wait_for_timeout(2500)
        ok(not p.query_selector('.mrt-box'), '3b. de novo na tela, nenhum tour')
        p.close()
        p = pagina(semear(), VIU_2012, largura=1100)
        p.goto(base + 'agenda.html')
        p.wait_for_selector('.mrt-box h4', timeout=15000)
        titulos, primeiro = passos(p)
        ok(titulos == PAINEL[1:] and primeiro == '1 de 2', f'3b. na tela estreita, sem o painel, os outros dois ({titulos}, {primeiro!r})')
        p.close()

        print('4. Quem nunca viu: o tour inteiro')
        p = pagina(semear())
        p.goto(base + 'agenda.html')
        p.wait_for_selector('.mrt-box h4', timeout=15000)
        titulos, primeiro = passos(p)
        ok(titulos[:2] == ['A semana num olhar', 'Anote direto aqui'] and 'Ficaram pra trás' in titulos and titulos[-1] == 'Buscar e anotar de qualquer tela'
           and 'Arraste pra outro dia' not in titulos, f'4. o tour inteiro, com as novidades no meio ({titulos})')
        ok(guardado(p, CHAVE_NOV) == 'ok' and guardado(p, CHAVE_PAINEL) == 'ok' and guardado(p, CHAVE_V2) == 'ok', '4. as novidades ficam como vistas, e o tour inteiro também')
        p.reload()
        p.wait_for_selector('.ag-dia-col', timeout=10000)
        p.wait_for_timeout(2500)
        ok(not p.query_selector('.mrt-box'), '4. de novo na tela, nenhum tour (nem o das novidades)')
        p.close()

        print('5. Sem as atrasadas')
        p = pagina(semear(sem_atras=True), VIU_INTEIRO)
        p.goto(base + 'agenda.html')
        p.wait_for_selector('.mrt-box h4', timeout=15000)
        titulos, primeiro = passos(p)
        ok(titulos == [t for t in NOVIDADES if t != 'Ficaram pra trás'] and primeiro == '1 de 6', f'5. o passo das atrasadas fica de fora ({titulos}, {primeiro!r})')
        p.close()

        ok(not erros, 'nenhum erro de JavaScript' + (f' ({erros})' if erros else ''))
        b.close()
    srv.shutdown()
    print('\nTUDO OK' if not falhas else f'\n{falhas} FALHA(S)')
    sys.exit(1 if falhas else 0)

if __name__ == '__main__':
    main()
