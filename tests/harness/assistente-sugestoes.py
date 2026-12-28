"""Teste das sugestões do assistente (assets/js/sugestoes.js + o cartão "sugestoes" de assistente-acoes.js, 28/12/2026): o que
o assistente preparou pra quem entrou aparece na saudação do dia, no recado, no Painel, no alto do cartão do vigia e no cartão
próprio, e se resolve num clique — com o "Desfazer". Sem login e sem banco: o mock do conferir.py; o gatilho do banco (quem
respondeu e quando) entra por window.__mockAntesDeMudar; as empresas e as obrigações são inventadas. O relógio fica parado
em 28/12/2026, uma segunda.

    python tests/harness/assistente-sugestoes.py [--fotos]

Confere:
  1. o Painel e a saudação: quantas são de quem entrou (a adiada, a vencida e a de outra pessoa não contam) e o botão na frente;
  2. o cartão: a urgente primeiro e aberta, o porquê, as empresas marcadas (a que já tem fica sem caixa), quem cuida, o prazo e
     o botão que diz o que faz; desmarcar muda o botão;
  3. ligar: o vínculo novo e o religado, a tarefa do mês com o prazo e a nota, o histórico, a sugestão "feita" com quem e
     quando, o aviso às telas; o "Desfazer" volta tudo;
  4. a obrigação anual: a data em que a tarefa vence muda na obrigação e volta no "Desfazer", sem criar tarefa agora;
  5. "Não é o caso" (com o motivo), "Depois" (o próximo dia útil) e "Mostrar agora";
  6. a sugestão de tarefa: criada com quem cuida e o prazo, com o link pra ela; a que só abre a tela, com o "Já resolvi";
  7. no cartão do vigia, as sugestões em cima; o sócio vê também as da equipe; o ?sugestoes=1 abre e sai do endereço;
  8. a sugestão nova depois da saudação avisa uma vez só; a leitura que falha não vira "nenhuma"; a que outra pessoa já
     respondeu não faz de novo; o texto de fora entra como texto; no celular nada passa da borda;
  9. o dia da obrigação: o de hoje embaixo do nome, o novo ao lado, o digitado marca a linha, o dia muda na obrigação, a tela
     Obrigações fiscais fica sabendo e o "Desfazer" devolve;
 10. quem foi pra outro escritório: o que segue ligado, empresa por empresa; um clique cria a tarefa que ainda é nossa, desliga
     o resto e tira da agenda a que já não é, e o "Desfazer" devolve; a empresa que voltou não aparece, e o que já está
     desligado diz isso;
  e sem erro de JavaScript.
Termina com código 1 se alguma checagem falhar.
"""
import sys, json, pathlib
sys.dont_write_bytecode = True
try: sys.stdout.reconfigure(encoding='utf-8')
except Exception: pass
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from conferir import montar_site, servir

FOTOS = '--fotos' in sys.argv
SEGUNDA = '2026-12-28T11:30:00'
C = ['9a1b2c3d-0000-4000-8000-00000000000%d' % i for i in range(6)]
O_GUIA, O_WHATS, O_DASN = '5a1b2c3d-0000-4000-8000-000000000001', '5a1b2c3d-0000-4000-8000-000000000002', '5a1b2c3d-0000-4000-8000-000000000003'
CLIENTES = [{'id': C[i], 'nome_principal': n, 'nome_fantasia': None, 'documento': '1000000000%04d' % i, 'status': 'ativo', 'tipo_pessoa': 'PJ'}
            for i, n in enumerate(['PADARIA DO TESTE LTDA', 'OFICINA DE TESTE LTDA', 'MERCADO DE TESTE LTDA', 'LOJA DE TESTE LTDA', 'ALFA <img src=x onerror="window.__xss=1"> DE TESTE LTDA'])]
OBRIG = [{'id': O_GUIA, 'nome': 'PARCELAMENTO DE TESTE', 'periodicidade': 'mensal', 'dia_prazo': 13, 'meses_vencimento': list(range(1, 13)), 'competencia_offset_meses': 1, 'competencia_formato': 'MM/AAAA', 'ativo': True},
         {'id': O_WHATS, 'nome': 'GUIA PELO WHATS DE TESTE', 'periodicidade': 'mensal', 'dia_prazo': 13, 'meses_vencimento': list(range(1, 13)), 'competencia_offset_meses': 1, 'competencia_formato': 'MM/AAAA', 'ativo': True},
         {'id': O_DASN, 'nome': 'DECLARAÇÃO ANUAL DE TESTE', 'periodicidade': 'anual', 'dia_prazo': 31, 'meses_vencimento': [5], 'competencia_offset_meses': 1, 'competencia_formato': 'AAAA', 'ativo': True}]
VINC = [{'id': 'vv3', 'cliente_id': C[2], 'obrigacao_id': O_GUIA, 'responsavel': 'Thalia', 'dia_prazo_override': None, 'ativo': True},
        {'id': 'vv4', 'cliente_id': C[3], 'obrigacao_id': O_WHATS, 'responsavel': 'Adaini', 'dia_prazo_override': None, 'ativo': False}]
def S(i, para, titulo, porque, acao, **x):
    s = {'id': 'sg-%d' % i, 'chave': 'teste:%d' % i, 'para': para, 'setor': 'fiscal', 'titulo': titulo, 'porque': porque, 'acao': acao, 'link': None, 'ate': None, 'urgente': False, 'ordem': 100,
         'so_socios': False, 'situacao': 'aberta', 'adiada_ate': None, 'motivo': None, 'resultado': None, 'respondida_em': None, 'respondida_por': None, 'criada_por': 'claude', 'criada_em': '2026-12-28T10:0%d:00+00:00' % (i % 10)}
    s.update(x); return s
SUGESTOES = [
    S(2, 'Thalia', 'Ligar a declaração anual nas empresas de teste', 'Sem a obrigação ligada, a tarefa não nasce.\nO prazo da lei é 31/05.', {'tipo': 'ligar_obrigacoes', 'itens': [
        {'cliente_id': C[0], 'obrigacao_id': O_DASN}, {'cliente_id': C[1], 'obrigacao_id': O_DASN}], 'vencimento': {'obrigacao_id': O_DASN, 'dia': 26, 'mes': 2}}, link='fiscal-obrigacoes.html'),
    S(1, 'Thalia', 'Guias deste mês sem tarefa', 'Estas empresas têm guia este mês e nenhuma tarefa. <b>Confira.</b>', {'tipo': 'ligar_obrigacoes', 'itens': [
        {'cliente_id': C[0], 'obrigacao_id': O_GUIA, 'detalhe': 'última paga em 30/11'}, {'cliente_id': C[4], 'obrigacao_id': O_GUIA, 'nota': 'Vence no último dia útil do mês.'},
        {'cliente_id': C[2], 'obrigacao_id': O_GUIA}, {'cliente_id': C[3], 'obrigacao_id': O_WHATS, 'nota': 'DAS de 11/2026.'}],
        'tarefa': {'competencia': '2026-12', 'prazo': '2026-12-30', 'prioridade': 'alta'}}, urgente=True, ate='2026-12-30', link='fiscal-obrigacoes.html'),
    S(3, 'Vitória', 'Conferir o salário mínimo de teste na folha', 'Muda em janeiro.', {'tipo': 'criar_tarefa', 'tarefa': {'titulo': 'Conferir o salário mínimo na folha', 'setor': 'dp', 'prazo': '2027-01-29',
        'prioridade': 'alta', 'descricao': '☐ PADARIA DO TESTE LTDA\n☐ OFICINA DE TESTE LTDA'}}, setor='dp'),
    S(4, 'Thalia', 'Adiada pra amanhã', 'x', {'tipo': 'abrir'}, adiada_ate='2026-12-29'),
    S(5, 'Thalia', 'Já venceu', 'x', {'tipo': 'abrir'}, ate='2026-12-27'),
    S(6, 'Thalia', 'Conferir a tela de teste', 'Só pra olhar.', {'tipo': 'abrir', 'rotulo': 'Abrir as notas'}, link='fiscal-destda.html'),
    S(7, 'Thalia', 'De um tipo que a tela não conhece', 'x', {'tipo': 'apagar_tudo'})]
SEMEAR = """
(() => {
  const D = %s;
  let db;
  Object.defineProperty(window, '__mockDb', { configurable: true, get() { return db; }, set(v) {
    const X = window.__sugExtra || {};
    db = v; v.clientes.push(...D.clientes); v.obrigacoes_fiscais.push(...D.obrig); v.cliente_obrigacoes.push(...D.vinc); v.assistente_chat = []; v.vigia_achados = X.achados || [];
    v.sugestoes_assistente = JSON.parse(JSON.stringify(D.sugestoes)).filter(s => !(X.fora || []).includes(s.id));
    (X.mudar || []).forEach(([id, m]) => Object.assign(v.sugestoes_assistente.find(s => s.id === id), m));
    Object.entries(X.mais || {}).forEach(([t, l]) => { v[t] = (v[t] || []).concat(l); });
  } });
  // o gatilho sugestoes_assistente_antes do banco: quem respondeu e quando; de volta à lista, limpa a resposta
  window.__mockAntesDeMudar = (tabela, r, era) => {
    if (tabela !== 'sugestoes_assistente' || r.situacao === era.situacao) return;
    if (r.situacao === 'aberta') Object.assign(r, { respondida_em: null, respondida_por: null, motivo: null, resultado: null });
    else Object.assign(r, { respondida_em: new Date().toISOString(), respondida_por: window.__mockEmail || 'financeiro@macedoereis.com.br', motivo: String(r.motivo || '').trim() || null });
  };
  window.__eventos = [];
  ['mr:tarefas-mudaram', 'mr:obrigacoes-mudaram', 'mr:sugestoes-mudaram'].forEach(n => window.addEventListener(n, e => window.__eventos.push([n, e.detail])));
})();
""" % json.dumps({'clientes': CLIENTES, 'obrig': OBRIG, 'vinc': VINC, 'sugestoes': SUGESTOES}, ensure_ascii=False)
TOUR = "(() => { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).startsWith('mr_tour_') ? 'ok' : g.call(this, k); }; })()"
CARD = '.as-lista .as-cartao-sug'

falhas = 0
def ok(cond, msg, extra=None):
    global falhas
    print(('  ✓ ' if cond else '  ✗ ') + msg + ('' if cond or extra is None else ' → ' + repr(extra)[:600]))
    if not cond: falhas += 1

def main():
    from playwright.sync_api import sync_playwright
    montar_site()
    srv, porta = servir(); base = f'http://127.0.0.1:{porta}/'
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        erros = []
        def pagina(email, extra=None, recados=False, largura=1400, tema=None):
            p = b.new_page(viewport={'width': largura, 'height': 900})
            p.on('pageerror', lambda e: erros.append(str(e)))
            p.clock.set_fixed_time(SEGUNDA)
            p.add_init_script('window.__mockEmail = %s; window.__sugExtra = %s;' % (json.dumps(email), json.dumps(extra or {}, ensure_ascii=False)))
            p.add_init_script(TOUR); p.add_init_script(SEMEAR)
            if recados: p.add_init_script('window.__assistenteRecados = true')
            if tema: p.add_init_script("try { localStorage.setItem('mr_tema', %s) } catch (e) {}" % json.dumps(tema))
            return p
        def abrir_cartao(p, tela='index.html'):
            p.goto(base + tela + '?sugestoes=1'); p.wait_for_selector(CARD + ' .as-cartao-tit', timeout=8000)
        sug = lambda p, i: p.evaluate('id => window.__mockDb.sugestoes_assistente.find(s => s.id === id)', 'sg-%d' % i)
        bloco = lambda t: CARD + ' details.as-sug:has(summary:has-text("' + t + '"))'
        tit = lambda p: p.inner_text(CARD + ' .as-cartao-tit')
        def foto(p, nome):
            if FOTOS:
                d = pathlib.Path('.harness/fotos'); d.mkdir(parents=True, exist_ok=True); p.wait_for_timeout(700); p.screenshot(path=str(d / (nome + '.png')))

        T, V, SA = 'fiscal@macedoereis.com.br', 'rh@macedoereis.com.br', 'financeiro@macedoereis.com.br'
        print('1) o Painel e a saudação do dia')
        p = pagina(T, recados=True)
        p.goto(base + 'index.html'); p.wait_for_selector('.as-recado:not([hidden])', timeout=8000)
        sauda = p.inner_text('.as-recado-txt'); botoes = p.eval_on_selector_all('.as-recado .as-chip-acao', 'bs => bs.map(b => b.textContent)')
        ok('Tenho 3 sugestões prontas pra você: é só conferir e clicar.' in sauda and botoes and botoes[0] == 'Ver as sugestões', 'a saudação diz quantas e o botão vem na frente', (sauda, botoes))
        p.wait_for_selector('#pnSugestoes', timeout=5000)
        ok(p.inner_text('#pnSugestoes').split() == ['3', 'sugestões', 'pra', 'você'], 'o Painel tem o número delas', p.inner_text('#pnSugestoes'))
        p.click('.as-recado .as-chip-acao:has-text("Ver as sugestões")')
        p.wait_for_selector(CARD + ' .as-sug-corpo .as-cartao-lista', timeout=8000)

        print('2) o cartão')
        resumos = p.eval_on_selector_all(CARD + ' details.as-sug > summary', 'ss => ss.map(s => s.textContent)')
        ok(tit(p) == 'Sugestões pra você: 3' and resumos == ['Guias deste mês sem tarefaaté 30/12', 'Ligar a declaração anual nas empresas de teste', 'Conferir a tela de teste'],
           'as três de quem entrou, a urgente primeiro (a adiada, a vencida, a de outra pessoa e a do tipo desconhecido não aparecem)', (tit(p), resumos))
        g = bloco('Guias deste mês')
        itens = p.eval_on_selector_all(g + ' .as-cartao-item', 'ls => ls.map(l => [l.querySelector("b").textContent, (l.querySelector("small") || {}).textContent || "", l.querySelector("input").checked])')
        ok(len(itens) == 3 and itens[2] == ['PADARIA DO TESTE LTDA', 'PARCELAMENTO DE TESTE · última paga em 30/11', True] and all(i[2] for i in itens) and 'MERCADO DE TESTE LTDA já tem.' in p.inner_text(g),
           'as empresas marcadas, com a obrigação e o detalhe; a que já tem fica fora da lista', itens)
        ok('<b>Confira.</b>' in p.inner_text(g) and '<img src=x' in p.inner_text(g) and not p.evaluate('() => window.__xss'), 'o texto de fora entra como texto')
        pri = g + ' .as-botao-pri'
        ok(p.inner_text(pri) == 'Ligar nas 3 empresas e criar as 3 tarefas' and p.input_value(g + ' select') == 'Thalia' and p.input_value(g + ' input[type=date]') == '2026-12-30',
           'o botão diz o que faz; quem cuida e o prazo já vêm escolhidos', p.inner_text(g))
        foto(p, 'sugestoes-cartao')
        p.uncheck(g + ' .as-cartao-item:has-text("PADARIA") input')
        ok(p.inner_text(pri) == 'Ligar nas 2 empresas e criar as 2 tarefas', 'desmarcar uma muda o botão', p.inner_text(pri))

        print('3) ligar e desfazer')
        p.click(pri)
        p.wait_for_selector(CARD + ' .as-cartao-feito', timeout=8000)
        feito = p.inner_text(CARD + ' .as-cartao-feito')
        novo = p.evaluate("() => window.__mockDb.cliente_obrigacoes.filter(v => v.obrigacao_id.startsWith('5a1b2c3d') && v.id !== 'vv3')")
        tar = p.evaluate("() => window.__mockDb.tarefas.filter(t => String(t.obrigacao_id || '').startsWith('5a1b2c3d'))")
        ok('Guias deste mês sem tarefa: Ligada em 2 empresas, com Thalia, e 2 tarefas criadas pra 30/12.' in feito and 'Desfazer' in feito, 'diz o que fez, com o "Desfazer"', feito)
        ok(len(novo) == 2 and all(v['ativo'] and v['responsavel'] == 'Thalia' for v in novo) and any(v['id'] == 'vv4' for v in novo), 'o vínculo novo e o desligado que voltou, com quem cuida', novo)
        ok(len(tar) == 2 and all(t['prazo'] == '2026-12-30' and t['competencia'] == '2026-12' and t['competencia_fiscal'] == '11/2026' and t['prioridade'] == 'alta' and t['responsavel'] == 'Thalia' and t['status'] == 'pendente' for t in tar)
           and sorted(t['descricao'] for t in tar) == ['Competência 11/2026 · DAS de 11/2026.', 'Competência 11/2026 · Vence no último dia útil do mês.'], 'as tarefas do mês, com o prazo da sugestão e a nota', tar)
        hist = p.evaluate("ids => window.__mockDb.tarefa_historico.filter(h => ids.includes(h.tarefa_id)).map(h => [h.descricao, h.autor])", [t['id'] for t in tar])
        s1 = sug(p, 1)
        ok(len(hist) == 2 and hist[0] == ['Tarefa criada pela sugestão do assistente.', T], 'a linha no histórico de cada tarefa', hist)
        ok(s1['situacao'] == 'feita' and s1['respondida_por'] == T and s1['resultado']['desmarcadas'] == [C[0] + '|' + O_GUIA] and s1['resultado']['desfazer']['tipo'] == 'ligar', 'a sugestão respondida, com o que ficou de fora', s1)
        ev = p.evaluate('() => window.__eventos.map(e => e[0])')
        ok(all(n in ev for n in ('mr:obrigacoes-mudaram', 'mr:tarefas-mudaram', 'mr:sugestoes-mudaram')), 'as telas abertas ficam sabendo', ev)
        p.wait_for_function("() => { const e = document.getElementById('pnSugestoes'); return e && e.textContent.trim().startsWith('2'); }", timeout=5000)
        ok(True, 'o número do Painel acompanha')
        p.click(CARD + ' .as-cartao-feito button:has-text("Desfazer")')
        p.wait_for_selector(bloco('Guias deste mês') + ' .as-cartao-lista', timeout=8000)
        d = p.evaluate("() => ({ v: window.__mockDb.cliente_obrigacoes.filter(v => v.obrigacao_id.startsWith('5a1b2c3d')).map(v => [v.id, v.ativo, v.responsavel]), t: window.__mockDb.tarefas.filter(t => String(t.obrigacao_id || '').startsWith('5a1b2c3d')).length })")
        ok(d['t'] == 0 and sorted(d['v']) == [['vv3', True, 'Thalia'], ['vv4', False, 'Adaini']] and sug(p, 1)['situacao'] == 'aberta' and sug(p, 1)['resultado'] is None and tit(p) == 'Sugestões pra você: 3',
           'desfazer: as tarefas saem, os vínculos voltam ao que eram e a sugestão volta pra lista', (d, sug(p, 1)))

        print('4) a obrigação anual')
        a = bloco('Ligar a declaração anual')
        p.click(a + ' > summary'); p.wait_for_selector(a + ' .as-cartao-lista', timeout=5000)
        ok(p.input_value(a + ' input[type=date]') == '2027-02-26' and p.inner_text(a + ' .as-botao-pri') == 'Ligar nas 2 empresas' and 'O prazo da lei é 31/05.' in p.inner_text(a), 'a data em que a tarefa vence vem escolhida', p.inner_text(a))
        p.fill(a + ' input[type=date]', '2027-03-12'); p.dispatch_event(a + ' input[type=date]', 'change')
        p.select_option(a + ' select', 'Adaini')
        p.click(a + ' .as-botao-pri'); p.wait_for_selector(CARD + ' .as-cartao-feito', timeout=8000)
        ob = p.evaluate("id => window.__mockDb.obrigacoes_fiscais.find(o => o.id === id)", O_DASN)
        ok(ob['dia_prazo'] == 12 and ob['meses_vencimento'] == [3] and 'Ligada em 2 empresas, com Adaini. A tarefa vence em 12/03.' in p.inner_text(CARD + ' .as-cartao-feito')
           and p.evaluate("id => window.__mockDb.tarefas.filter(t => t.obrigacao_id === id).length", O_DASN) == 0, 'a obrigação passa a vencer na data escolhida; nenhuma tarefa nasce agora', (ob['dia_prazo'], ob['meses_vencimento'], p.inner_text(CARD + ' .as-cartao-feito')))
        p.click(CARD + ' .as-cartao-feito button:has-text("Desfazer")')
        p.wait_for_function("id => window.__mockDb.sugestoes_assistente.find(s => s.id === 'sg-2').situacao === 'aberta'", timeout=5000)
        ob = p.evaluate("id => window.__mockDb.obrigacoes_fiscais.find(o => o.id === id)", O_DASN)
        ok(ob['dia_prazo'] == 31 and ob['meses_vencimento'] == [5] and p.evaluate("id => window.__mockDb.cliente_obrigacoes.filter(v => v.obrigacao_id === id).length", O_DASN) == 0, 'desfazer: a data da obrigação volta', ob)

        print('5) não é o caso, depois')
        g = bloco('Guias deste mês')
        p.wait_for_selector(g + ' button:has-text("Não é o caso")', timeout=5000)
        p.click(g + ' button:has-text("Não é o caso")')
        p.fill(g + ' input[type=text]', '  o cliente emite por conta '); p.click(g + ' button:has-text("Tirar da lista")')
        p.wait_for_selector(CARD + ' .as-cartao-feito', timeout=5000)
        ok(sug(p, 1)['situacao'] == 'recusada' and sug(p, 1)['motivo'] == 'o cliente emite por conta' and 'Guias deste mês sem tarefa: tirada da lista.' in p.inner_text(CARD + ' .as-cartao-feito') and tit(p) == 'Sugestões pra você: 2',
           'não é o caso: sai da lista com o motivo', sug(p, 1))
        p.click(CARD + ' .as-cartao-feito button:has-text("Desfazer")')
        p.wait_for_selector(g + ' button:has-text("Depois")', timeout=5000)
        p.click(g + ' button:has-text("Depois")')
        p.wait_for_selector(CARD + ' .as-cartao-feito:has-text("volto a lembrar em 29/12/2026")', timeout=5000)
        ok(sug(p, 1)['adiada_ate'] == '2026-12-29' and sug(p, 1)['situacao'] == 'aberta' and tit(p) == 'Sugestões pra você: 2', 'depois: volta no próximo dia útil', sug(p, 1))
        p.click(CARD + ' button:has-text("Mostrar agora")')
        p.wait_for_function("() => document.querySelector('.as-lista .as-cartao-sug .as-cartao-tit').textContent === 'Sugestões pra você: 3'", timeout=5000)
        ok(sug(p, 1)['adiada_ate'] is None, 'mostrar agora: volta na hora')
        x = bloco('Conferir a tela de teste')
        p.click(x + ' > summary')
        ok(p.get_attribute(x + ' a.as-botao-pri', 'href') == base + 'fiscal-destda.html' and p.inner_text(x + ' a.as-botao-pri') == 'Abrir as notas', 'a que só abre a tela leva até ela')
        p.click(x + ' button:has-text("Já resolvi")'); p.wait_for_selector(CARD + ' .as-cartao-feito', timeout=5000)
        ok(sug(p, 6)['situacao'] == 'feita', '"Já resolvi" tira da lista')

        print('6) a sugestão de tarefa')
        q = pagina(V); abrir_cartao(q)
        t = bloco('Conferir o salário mínimo')
        ok('sugestoes' not in q.url and tit(q) == 'Sugestões pra você: 1' and q.input_value(t + ' select') == 'Vitória' and q.input_value(t + ' input[type=date]') == '2027-01-29', 'o endereço abre o cartão e sai dele; a tarefa vem preenchida', (q.url, tit(q)))
        q.click(t + ' .as-vigia-outras > summary')
        ok('☐ OFICINA DE TESTE LTDA' in q.inner_text(t), 'dá pra ver o que vai escrito nela')
        q.fill(t + ' input[type=date]', ''); q.dispatch_event(t + ' input[type=date]', 'change'); q.click(t + ' .as-botao-pri')
        ok('Escolha o prazo.' in q.inner_text(t) and sug(q, 3)['situacao'] == 'aberta', 'sem o prazo, não cria')
        q.fill(t + ' input[type=date]', '2027-01-15'); q.dispatch_event(t + ' input[type=date]', 'change'); q.click(t + ' .as-botao-pri')
        q.wait_for_selector(CARD + ' .as-cartao-feito a', timeout=5000)
        nt = q.evaluate("() => window.__mockDb.tarefas.find(t => t.titulo === 'Conferir o salário mínimo na folha')")
        ok(nt['prazo'] == '2027-01-15' and nt['responsavel'] == 'Vitória' and nt['setor'] == 'dp' and nt['prioridade'] == 'alta' and q.get_attribute(CARD + ' .as-cartao-feito a', 'href') == base + 'agenda.html?tarefa=' + str(nt['id']),
           'a tarefa nasce com quem cuida e o prazo escolhido, e o link abre ela', nt)
        q.click(CARD + ' .as-cartao-feito button:has-text("Desfazer")'); q.wait_for_selector(t, timeout=5000)
        ok(q.evaluate("() => !window.__mockDb.tarefas.some(t => t.titulo === 'Conferir o salário mínimo na folha')"), 'desfazer: a tarefa sai')
        q.close(); p.close()

        print('7) no cartão do vigia, o sócio e a equipe')
        v = pagina(T); v.goto(base + 'index.html?vigia=meus'); v.wait_for_selector('.as-cartao-vigia .as-cartao-dentro .as-sug', timeout=8000)
        filhos = v.eval_on_selector('.as-cartao-vigia', 'e => [...e.children].map(c => c.className)')
        ok('as-cartao-dentro' in filhos[0] and '✓ Nada pra conferir' in v.inner_text('.as-cartao-vigia'), 'as sugestões vêm em cima, no mesmo cartão', filhos)
        foto(v, 'sugestoes-no-vigia')
        v.close()
        v = pagina(V, {'fora': ['sg-3']}); v.goto(base + 'index.html?vigia=meus'); v.wait_for_selector('.as-cartao-vigia .as-cartao-tit', timeout=8000); v.wait_for_timeout(500)
        ok(not v.is_visible('.as-cartao-vigia .as-cartao-dentro'), 'sem nenhuma, o cartão do vigia fica como era')
        v.close()
        so = pagina(SA); abrir_cartao(so)
        ok('Nenhuma sugestão esperando você.' in so.inner_text(CARD) and [x.strip() for x in so.eval_on_selector_all(CARD + ' .as-vigia-abas button', 'bs => bs.map(b => b.textContent)')] == ['As minhas (0)', 'Da equipe (4)'],
           'o sócio sem nenhuma vê que não tem, e quantas são da equipe', so.inner_text(CARD))
        so.click(CARD + ' button:has-text("Da equipe")'); so.wait_for_selector(CARD + ' details.as-sug', timeout=5000)
        ok(tit(so) == 'Sugestões da equipe: 4' and ' · Vitória' in so.inner_text(CARD), 'as da equipe, com de quem é cada uma', so.inner_text(CARD))
        so.close()

        print('8) o recado da nova, a leitura que falha, a respondida por outra pessoa, o celular')
        r = pagina(T, {'fora': ['sg-1']}, recados=True)
        r.goto(base + 'index.html'); r.wait_for_selector('.as-recado:not([hidden])', timeout=8000)
        r.add_init_script("window.__sugExtra = {}"); r.reload(); r.wait_for_selector('.as-recado:not([hidden])', timeout=8000)
        rec = r.inner_text('.as-recado-txt')
        ok(rec == 'Preparei uma sugestão pra você: Guias deste mês sem tarefa.' and r.eval_on_selector_all('.as-recado .as-chip-acao', 'bs => bs.map(b => b.textContent)') == ['Ver a sugestão'], 'a que chegou depois da saudação avisa pelo nome', rec)
        r.reload(); r.wait_for_timeout(2600)
        ok(not r.is_visible('.as-recado:not([hidden])') or 'sugest' not in r.inner_text('.as-recado-txt'), 'e não repete na tela seguinte', r.inner_text('.as-recado-txt'))
        r.close()
        e = pagina(T); e.add_init_script("window.__mockErroTabela = { sugestoes_assistente: 'fora do ar' }"); e.goto(base + 'index.html?sugestoes=1')
        e.wait_for_selector(CARD + ' .as-cartao-erro', timeout=8000)
        ok('Não consegui ler as sugestões agora.' in e.inner_text(CARD) and 'Nenhuma' not in e.inner_text(CARD) and e.query_selector('#pnSugestoes') is None, 'a leitura que falha diz que falhou')
        e.evaluate('() => { window.__mockErroTabela = {}; }'); e.click(CARD + ' button:has-text("Tentar de novo")'); e.wait_for_selector(CARD + ' details.as-sug', timeout=5000)
        ok(tit(e) == 'Sugestões pra você: 3', 'o "Tentar de novo" lê')
        e.wait_for_selector(bloco('Guias deste mês') + ' .as-cartao-lista', timeout=5000)
        e.evaluate("() => { const s = window.__mockDb.sugestoes_assistente.find(x => x.id === 'sg-1'); s.situacao = 'feita'; s.respondida_em = '2026-12-28T09:00:00Z'; }")
        e.click(bloco('Guias deste mês') + ' .as-botao-pri')
        e.wait_for_function("() => document.querySelector('.as-lista .as-cartao-sug .as-cartao-tit').textContent === 'Sugestões pra você: 2'", timeout=5000)
        ok(e.evaluate("() => window.__mockDb.tarefas.filter(t => String(t.obrigacao_id || '').startsWith('5a1b2c3d')).length") == 0, 'a que outra pessoa já respondeu não faz de novo')
        e.close()
        for tema in ('escuro', 'claro'):
            c = pagina(T, largura=390, tema=tema); abrir_cartao(c); c.wait_for_selector(CARD + ' .as-cartao-lista', timeout=5000)
            passa = c.evaluate("() => { const l = document.querySelector('.as-lista'), w = l.getBoundingClientRect(); return { rola: l.scrollWidth - l.clientWidth, fora: [...l.querySelectorAll('.as-cartao-sug *')].filter(x => x.getBoundingClientRect().right > w.right + 1).length, pagina: document.documentElement.scrollWidth - innerWidth }; }")
            ok(passa['rola'] <= 0 and passa['fora'] == 0 and passa['pagina'] <= 0, 'no celular, nada passa da borda (' + tema + ')', passa)
            foto(c, 'sugestoes-celular-' + tema); c.close()
        print('9) o dia da obrigação')
        DIAS = {'tipo': 'mudar_dia', 'itens': [{'obrigacao_id': O_GUIA, 'dia': 12, 'detalhe': 'Fica pronta perto do dia 18.'}, {'obrigacao_id': O_WHATS, 'dia': 16, 'marcada': False}]}
        mudar = {'fora': ['sg-1', 'sg-2'], 'mudar': [['sg-6', {'titulo': 'O dia em que duas tarefas nascem', 'acao': DIAS, 'link': 'fiscal-obrigacoes.html'}]]}
        d = pagina(T, mudar); abrir_cartao(d)
        g = bloco('O dia em que duas tarefas'); d.wait_for_selector(g + ' .as-sug-dia', timeout=5000)
        linhas = d.eval_on_selector_all(g + ' .as-sug-dia', "ls => ls.map(l => [l.querySelector('b').textContent, [...l.querySelectorAll('small')].map(x => x.textContent).join(' | '), l.querySelector('input[type=checkbox]').checked, l.querySelector('input[type=number]').value])")
        ok(linhas == [['PARCELAMENTO DE TESTE', 'Hoje, dia 13 · 1 empresa | Fica pronta perto do dia 18.', True, '12'], ['GUIA PELO WHATS DE TESTE', 'Hoje, dia 13 · 0 empresas', False, '16']] and d.inner_text(g + ' .as-botao-pri') == 'Mudar o dia',
           'cada obrigação com o dia de hoje, quantas empresas e o dia novo', linhas)
        d.fill(g + ' .as-sug-dia:nth-child(2) input[type=number]', '17')
        ok(d.is_checked(g + ' .as-sug-dia:nth-child(2) input[type=checkbox]') and d.inner_text(g + ' .as-botao-pri') == 'Mudar os 2 dias', 'digitar o dia marca a linha')
        foto(d, 'sugestoes-dia')
        d.click(g + ' .as-botao-pri'); d.wait_for_selector(CARD + ' .as-cartao-feito', timeout=8000)
        dia = lambda o: d.evaluate("id => window.__mockDb.obrigacoes_fiscais.find(x => x.id === id).dia_prazo", o)
        ok(dia(O_GUIA) == 12 and dia(O_WHATS) == 17 and dia(O_DASN) == 31 and 'PARCELAMENTO DE TESTE no dia 12 · GUIA PELO WHATS DE TESTE no dia 17. Vale das próximas tarefas em diante.' in d.inner_text(CARD + ' .as-cartao-feito'),
           'as duas mudam, a outra não', d.inner_text(CARD + ' .as-cartao-feito'))
        ok(['mr:obrigacoes-mudaram', {'ids': [], 'obrigacoes': [O_GUIA, O_WHATS]}] in d.evaluate('() => window.__eventos'), 'a tela Obrigações fiscais fica sabendo', d.evaluate('() => window.__eventos'))
        d.click(CARD + ' .as-cartao-feito button:has-text("Desfazer")'); d.wait_for_selector(g + ' .as-sug-dia', timeout=5000)
        ok(dia(O_GUIA) == 13 and dia(O_WHATS) == 13 and sug(d, 6)['situacao'] == 'aberta', 'desfazer: os dias voltam')
        d.close()
        c = pagina(T, mudar, largura=390, tema='claro'); abrir_cartao(c); c.wait_for_selector(CARD + ' .as-sug-dia', timeout=5000)
        fora = c.evaluate("() => { const l = document.querySelector('.as-lista'), w = l.getBoundingClientRect(); return [l.scrollWidth - l.clientWidth, [...l.querySelectorAll('.as-sug-dia *')].filter(x => x.getBoundingClientRect().right > w.right + 1).length]; }")
        ok(fora[0] <= 0 and fora[1] == 0, 'no celular, o dia cabe ao lado do nome', fora)
        foto(c, 'sugestoes-dia-celular'); c.close()

        print('10) quem foi pra outro escritório')
        def tarefa(i, cliente, obr, comp, prazo, status='pendente'):
            return {'id': 'ts-%d' % i, 'cliente_id': cliente, 'setor': 'fiscal', 'titulo': next(o['nome'] for o in OBRIG if o['id'] == obr), 'status': status, 'prazo': prazo, 'competencia': comp, 'obrigacao_id': obr,
                    'regra_id': None, 'faturavel': False, 'responsavel': 'Thalia', 'prioridade': 'media', 'concluida_em': None, 'concluida_por': None}
        lig = lambda i, c, o: {'id': 'vs-%d' % i, 'cliente_id': c, 'obrigacao_id': o, 'responsavel': 'Thalia', 'dia_prazo_override': None, 'ativo': True}
        SAIU = {'tipo': 'encerrar', 'setores': ['fiscal', 'societario'], 'clientes': [{'id': C[0], 'saida': '2026-11-30'}, {'id': C[1], 'saida': '2026-12-21'}, {'id': C[2], 'saida': '2026-12-20'}]}
        saida = {'fora': ['sg-1', 'sg-2'], 'mudar': [['sg-6', {'titulo': 'Desligar o que ficou de 2 empresas que saíram', 'acao': SAIU, 'link': 'fiscal-obrigacoes.html'}]], 'mais': {
            'carteira_info': [{'cliente_id': C[0], 'entrada': '2025-01-01', 'saida': '2026-11-30'}, {'cliente_id': C[1], 'entrada': '2025-01-01', 'saida': '2026-12-21'}, {'cliente_id': C[2], 'entrada': '2025-01-01', 'saida': None}],
            'cliente_obrigacoes': [lig(1, C[0], O_GUIA), lig(2, C[0], O_WHATS), lig(3, C[1], O_WHATS)],
            'tarefas': [tarefa(1, C[0], O_GUIA, '2026-12', '2026-12-30'), tarefa(2, C[0], O_WHATS, '2026-12', '2026-12-29'), tarefa(3, C[1], O_WHATS, '2026-12', '2026-12-14', 'concluida')],
            'certificados_digitais': [{'id': 'ce-1', 'cliente_id': C[1], 'titular': 'OFICINA DE TESTE', 'validade': '2027-05-10', 'acompanhar': True}], 'alvaras': [{'id': 'al-1', 'cliente_id': C[0], 'tipo': 'Sanitário', 'numero': '1', 'vencimento': '2027-03-01', 'status': 'vigente'}]}}
        d = pagina(T, saida); abrir_cartao(d)
        g = bloco('Desligar o que ficou'); d.wait_for_selector(g + ' .as-sug-empresa', timeout=8000)
        emp = lambda n: g + ' .as-sug-empresa:has(summary:has-text("' + n + '"))'
        resumos = d.eval_on_selector_all(g + ' .as-sug-empresa > summary', 'ss => ss.map(s => [s.querySelector("b").textContent, ...[...s.querySelectorAll("small")].map(x => x.textContent)])')
        ok(resumos == [['PADARIA DO TESTE LTDA', 'Saiu em 30/11/2026 · 2 obrigações e 1 tarefa pra tirar da agenda'], ['OFICINA DE TESTE LTDA', 'Saiu em 21/12/2026 · 1 obrigação e 1 certificado']],
           'uma linha por empresa, a que saiu antes primeiro; a que voltou não aparece', resumos)
        ok(d.inner_text(g + ' .as-botao-pri') == 'Desligar os 4 itens, criar 1 tarefa e tirar 1 da agenda', 'o botão diz o que vai acontecer', d.inner_text(g + ' .as-botao-pri'))
        ok('À mão, só o alvará de PADARIA DO TESTE LTDA' in d.inner_text(g) and d.get_attribute(g + ' a:has-text("Abrir os Alvarás")', 'href') == base + 'societario-alvaras.html?empresa=' + C[0], 'o alvará fica pra resolver à mão, com o caminho')
        foto(d, 'sugestoes-saida-fechada')
        d.click(emp('PADARIA') + ' > summary'); d.click(emp('OFICINA') + ' > summary')
        itens = d.eval_on_selector_all(g + ' .as-cartao-item', 'ls => ls.map(l => [l.querySelector("b").textContent, (l.querySelector("small") || {}).textContent || ""])')
        ok(itens == [['PARCELAMENTO DE TESTE', ''], ['GUIA PELO WHATS DE TESTE', 'A de 29/12/2026, que já está na agenda, fica'], ['Tirar da agenda: PARCELAMENTO DE TESTE', 'Prazo 30/12/2026 · é de dezembro de 2026, depois da saída'],
                     ['GUIA PELO WHATS DE TESTE', 'Antes, crio a de dezembro de 2026, que ainda é nossa'], ['Certificado digital de OFICINA DE TESTE', 'Vence em 10/05/2027. Os avisos de vencimento param']], 'o que acontece com cada item', itens)
        foto(d, 'sugestoes-saida')
        d.uncheck(emp('PADARIA') + ' .as-cartao-item:has-text("GUIA PELO WHATS") input')
        ok('2 de 3 marcados' in d.inner_text(emp('PADARIA') + ' > summary') and d.inner_text(g + ' .as-botao-pri') == 'Desligar os 3 itens, criar 1 tarefa e tirar 1 da agenda', 'desmarcar muda a linha da empresa e o botão', d.inner_text(g + ' .as-botao-pri'))
        d.click(g + ' .as-botao-pri'); d.wait_for_selector(CARD + ' .as-cartao-feito', timeout=8000)
        ver = lambda: d.evaluate("() => { const D = window.__mockDb, v = id => D.cliente_obrigacoes.find(x => x.id === id).ativo; return { v: ['vs-1', 'vs-2', 'vs-3'].map(v), ce: D.certificados_digitais.find(x => x.id === 'ce-1').acompanhar, t: D.tarefas.find(x => x.id === 'ts-1').status, t2: D.tarefas.find(x => x.id === 'ts-2').status, novas: D.tarefas.filter(x => x.cliente_id && x.obrigacao_id && x.competencia === '2027-01').map(x => [x.cliente_id, x.titulo, x.competencia_fiscal, x.responsavel]) }; }")
        e10 = ver()
        ok(e10 == {'v': [False, True, False], 'ce': False, 't': 'concluida', 't2': 'pendente', 'novas': [[C[1], 'GUIA PELO WHATS DE TESTE', '12/2026', 'Thalia']]}, 'o marcado desliga, a tarefa que ainda é nossa nasce e a outra sai da agenda; o desmarcado fica', e10)
        ok('2 obrigações desligadas, 1 certificado sem aviso, 1 tarefa criada e 1 tirada da agenda.' in d.inner_text(CARD + ' .as-cartao-feito'), 'diz o que foi feito', d.inner_text(CARD + ' .as-cartao-feito'))
        ok(d.evaluate("() => window.__mockDb.tarefa_historico.some(h => h.tarefa_id === 'ts-1' && h.descricao.includes('saiu da carteira em 30/11/2026'))"), 'o porquê fica no histórico da tarefa')
        d.click(CARD + ' .as-cartao-feito button:has-text("Desfazer")'); d.wait_for_selector(g + ' .as-sug-empresa', timeout=8000)
        e10 = ver()
        ok(e10 == {'v': [True, True, True], 'ce': True, 't': 'pendente', 't2': 'pendente', 'novas': []} and sug(d, 6)['situacao'] == 'aberta', 'desfazer: volta tudo', e10)
        d.evaluate("() => { const D = window.__mockDb; D.cliente_obrigacoes.forEach(v => { if (v.id.startsWith('vs-')) v.ativo = false; }); D.certificados_digitais.forEach(c => { c.acompanhar = false; }); D.tarefas.find(x => x.id === 'ts-1').status = 'concluida'; }")
        d.close()
        parado = json.loads(json.dumps(saida)); parado['mais']['cliente_obrigacoes'] = []; parado['mais']['certificados_digitais'] = []; parado['mais']['tarefas'] = []
        d = pagina(T, parado); abrir_cartao(d); d.wait_for_selector(g + ' .as-cartao-ok', timeout=8000)
        ok('Já está tudo desligado.' in d.inner_text(g) and 'o alvará de' in d.inner_text(g), 'com tudo desligado por outro caminho, diz e oferece tirar da lista', d.inner_text(g))
        d.click(g + ' button:has-text("Tirar da lista")'); d.wait_for_selector(CARD + ' .as-cartao-feito', timeout=5000)
        ok(sug(d, 6)['situacao'] == 'recusada' and sug(d, 6)['motivo'] == 'Já estava desligado.', 'e sai da lista', sug(d, 6)); d.close()
        d = pagina(T, saida); d.add_init_script("window.__mockErroTabela = { carteira_info: 'fora do ar' }"); abrir_cartao(d)
        d.wait_for_selector(g + ' .as-cartao-erro:not([hidden])', timeout=8000)
        ok('Não consegui ler o que segue ligado agora.' in d.inner_text(g) and 'tudo desligado' not in d.inner_text(g), 'a leitura que falha é dita', d.inner_text(g))
        d.evaluate('() => { window.__mockErroTabela = {}; }'); d.click(g + ' button:has-text("Tentar de novo")'); d.wait_for_selector(g + ' .as-sug-empresa', timeout=5000); d.close()
        c = pagina(T, saida, largura=390, tema='claro'); abrir_cartao(c); c.wait_for_selector(CARD + ' .as-sug-empresa', timeout=8000)
        for n in ('PADARIA', 'OFICINA'): c.click(emp(n) + ' > summary')
        fora = c.evaluate("() => { const l = document.querySelector('.as-lista'), w = l.getBoundingClientRect(); return [l.scrollWidth - l.clientWidth, [...l.querySelectorAll('.as-sug-empresa, .as-sug-empresa *')].filter(x => x.getBoundingClientRect().right > w.right + 1).length]; }")
        ok(fora[0] <= 0 and fora[1] == 0, 'no celular, nada passa da borda', fora)
        foto(c, 'sugestoes-saida-celular'); c.close()
        ok(not erros, 'sem erro de JavaScript', erros)
        b.close()
    srv.shutdown()
    print('\nTudo certo.' if not falhas else f'\n{falhas} FALHA(S).')
    sys.exit(1 if falhas else 0)

if __name__ == '__main__':
    main()
