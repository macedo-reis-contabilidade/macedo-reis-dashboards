"""
Teste do prazo legal na hora de mudar o prazo (22/12/2026, assets/js/prazo-legal.js: o dia da lei de cada declaração, pela
competência da tarefa) — sem login e sem banco (mesmo mock do conferir.py), entrando como a Thalia, com o relógio parado na
segunda, 14/12/2026 (o dia da lei da EFD-Contribuições de 10/2026).

    python tests/harness/prazo-legal.py [--fotos]

Confere:
  1. a Agenda: o grupo da EFD-Contribuições diz "Prazo legal hoje"; a EFD-Reinf de 11/2026, "amanhã"; a de 10/2026, que já
     passou, "foi 16/11"; a que cabe (a DeSTDA) e a que não tem prazo da lei (a guia), nada; o porquê no título;
  2. o editor: a linha embaixo do prazo diz o dia da lei e muda com a data (depois dele, vermelha: "Passa do prazo legal");
     a tarefa sem prazo da lei não tem a linha;
  3. o "Mudar prazo" do lote: a data depois do dia da lei avisa, só das marcadas, sem impedir; mudar grava igual;
  4. o "Passar pra amanhã": o aviso de baixo diz que passa do prazo legal, com o "Desfazer";
  5. Obrigações fiscais, o "Mudar o prazo de 12/2026": o mesmo aviso;
  6. o cartão do assistente que muda o prazo: o aviso; dentro do prazo, nada.
Nos temas escuro e claro, e o editor e a janela a 390 px. Termina com código 1 se alguma checagem falhar.
Pré-requisito: pip install playwright e python -m playwright install chromium
"""
import sys, json, pathlib
sys.dont_write_bytecode = True
try: sys.stdout.reconfigure(encoding='utf-8')
except Exception: pass
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from conferir import montar_site, servir

HOJE = '2026-12-14'
AGORA = HOJE + 'T10:00:00-03:00'
FOTOS = pathlib.Path(__file__).resolve().parents[2] / '.harness' / 'fotos'

def tarefa(i, titulo, comp, nome, prazo=HOJE, obrig='oc', **extra):
    t = {'id': i, 'titulo': titulo, 'setor': 'fiscal', 'cliente_id': 'c-' + i, 'clientes': {'nome_principal': nome, 'documento': '00000000000000'},
         'responsavel': 'Thalia', 'prazo': prazo, 'status': 'pendente', 'prioridade': 'media', 'origem': 'recorrente', 'obrigacao_id': obrig,
         'competencia': '2026-12', 'competencia_fiscal': comp, 'descricao': None, 'hora': None, 'posicao': 0, 'proposta_id': None, 'transicao_id': None,
         'concluida_em': None, 'concluida_por': None}
    t.update(extra)
    return t
TAREFAS = [
    tarefa('e1', 'EFD CONTRIBUIÇÕES', '10/2026', 'COMÉRCIO MODELO ME'),
    tarefa('e2', 'EFD CONTRIBUIÇÕES', '10/2026', 'EMPRESA EXEMPLO LTDA'),
    tarefa('r1', 'EFD REINF - MENSAL', '10/2026', 'LOJA DE TESTE LTDA', obrig='or'),
    tarefa('r2', 'EFD REINF - MENSAL', '11/2026', 'OUTRA EMPRESA LTDA', prazo='2026-12-15', obrig='or'),
    tarefa('d1', 'SEDIF/DESTDA - SIMPLES NACIONAL', '11/2026', 'AGRO FICTÍCIA LTDA', obrig='od'),
    tarefa('g1', 'GUIA DE IMPOSTOS - WHATS', '11/2026', 'PADARIA INVENTADA LTDA', obrig='og'),
]
OBRIGACOES = [{'id': 'oc', 'nome': 'EFD CONTRIBUIÇÕES', 'periodicidade': 'mensal', 'meses_vencimento': list(range(1, 13)), 'dia_prazo': 14, 'gatilho_dias_antes': 0,
               'ativo': True, 'regimes_aplicaveis': ['Lucro Presumido'], 'competencia_offset_meses': 2, 'competencia_formato': 'mensal'}]
ACOES = {
    'Remarca as contribuições pra sexta': {'tipo': 'alterar_tarefas', 'ids': ['e1', 'e2'], 'mudar': {'prazo': '2026-12-18'}},
    'Remarca a sedif pra sexta': {'tipo': 'alterar_tarefas', 'ids': ['d1'], 'mudar': {'prazo': '2026-12-18'}},
}
SEMEAR_DE = """
(() => {
  window.__mockEmail = 'fiscal@macedoereis.com.br';
  const TAREFAS = %s, OBRIGACOES = %s, ACOES = %s;
  let db;
  Object.defineProperty(window, '__mockDb', { configurable: true, get() { return db; }, set(v) {
    db = v; v.tarefas = TAREFAS; v.rotinas = []; v.obrigacoes_fiscais.push(...OBRIGACOES); v.assistente_chat = [];
    v.cliente_obrigacoes.push({ id: 'voc1', cliente_id: 'c-e1', obrigacao_id: 'oc', responsavel: 'Thalia', dia_prazo_override: null, ativo: true, clientes: { nome_principal: 'COMÉRCIO MODELO ME' } });
  } });
  window.__mockInvoke = async (nome, opts) => {
    const ev = o => 'data: ' + JSON.stringify(o) + '\\n\\n', acao = ACOES[(opts.body || {}).pergunta] || null;
    return { data: ev({ tipo: 'resposta', texto: 'Separei: confirme no cartão.', ...(acao ? { acao } : {}) }), error: null };
  };
})();
"""
semear = lambda tarefas: SEMEAR_DE % tuple(json.dumps(x, ensure_ascii=False) for x in (tarefas, OBRIGACOES, ACOES))
SEMEAR = semear(TAREFAS)
# as parcelas dos parcelamentos (24/12/2026), na véspera do último dia útil do ano
VESPERA = '2026-12-29'
PARCELAS = [
    tarefa('p1', 'EMISSÃO DA GUIA DE PARCELAMENTO - SIMPLES NACIONAL', '11/2026', 'COMÉRCIO MODELO ME', prazo=VESPERA, obrig='op'),
    tarefa('p2', 'EMISSÃO DA GUIA DE PARCELAMENTO - SIMPLES NACIONAL', '11/2026', 'EMPRESA EXEMPLO LTDA', prazo=VESPERA, obrig='op'),
    tarefa('p3', 'EMISSÃO DA GUIA DE PARCELAMENTOS PGFN - REGULARIZE', '11/2026', 'LOJA DE TESTE LTDA', prazo=VESPERA, obrig='oq'),
    tarefa('p4', 'EMISSÃO DA GUIA DE PARCELAMENTO ICMS', '11/2026', 'PADARIA INVENTADA LTDA', prazo=VESPERA, obrig='oi'),
]
ATRASA = 'a parcela fica em atraso, e com três em atraso o parcelamento é cancelado.'

falhas = 0
def ok(cond, msg):
    global falhas
    print(('  ✓ ' if cond else '  ✗ ') + msg)
    if not cond: falhas += 1

PASSA = 'Passa do prazo legal: EFD-Contribuições de 10/2026, 14/12/2026 (segunda). Depois desse dia, tem multa.'

def main():
    from playwright.sync_api import sync_playwright
    fotos = '--fotos' in sys.argv
    if fotos: FOTOS.mkdir(parents=True, exist_ok=True)
    montar_site()
    srv, porta = servir(); base = f'http://127.0.0.1:{porta}/'
    erros = []
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        def pagina(tema, w=1400, h=950, agora=AGORA, semente=SEMEAR, **k):
            p = b.new_page(viewport={'width': w, 'height': h}, **k)
            p.clock.set_fixed_time(agora)
            p.on('pageerror', lambda e, t=tema: erros.append(f'{t}: {e}'))
            p.on('dialog', lambda d: (erros.append(f'{tema}: diálogo {d.message}'), d.accept()))
            p.add_init_script(f"localStorage.setItem('mr_tema', '{tema}'); (() => {{ const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) {{ return String(k).startsWith('mr_tour_') ? 'ok' : g.call(this, k); }}; }})()")
            p.add_init_script(semente)
            return p
        for tema in ('escuro', 'claro'):
            print(f'[{tema}]')
            p = pagina(tema)
            prazo = lambda i: p.evaluate('id => window.__mockDb.tarefas.find(t => t.id === id).prazo', i)
            p.goto(base + 'agenda.html'); p.wait_for_selector('#agConteudo [data-taskid]', timeout=8000); p.wait_for_timeout(900)

            # 1. as etiquetas da lista
            tela = p.inner_text('#agConteudo')
            grupo = p.inner_text('#agConteudo .ag-foco-card')
            ok('EFD CONTRIBUIÇÕES' in grupo and grupo.count('Prazo legal hoje') == 1, f'1. o grupo da EFD-Contribuições de 10/2026, no dia da lei: "Prazo legal hoje", uma vez só, em cima ({grupo[:140]!r})')
            ok(tela.count('Prazo legal foi 16/11') == 1, '1. a EFD-Reinf de 10/2026, que já passou: "Prazo legal foi 16/11"')
            sem = p.evaluate("""() => ['d1', 'g1'].map(id => { const e = document.querySelector('#agConteudo [data-taskid="' + id + '"]'); return e ? /Prazo legal/.test(e.innerText) : null; })""")
            ok(sem == [False, False], f'1. a DeSTDA (cabe, vence em 28/12) e a guia (sem prazo da lei): nada ({sem})')
            tit = p.evaluate("""() => { const e = [...document.querySelectorAll('#agConteudo [title]')].find(x => /Prazo legal foi/.test(x.textContent) && x.title.includes('O prazo legal de')); return e ? e.title : ''; }""")
            ok(tit == 'O prazo legal de EFD-Reinf de 10/2026 foi 16/11/2026 (segunda): dia 15 do mês seguinte, ou o primeiro dia útil depois. Se já foi feito, é só concluir.', f'1. o porquê no título ({tit!r})')
            if fotos: p.screenshot(path=str(FOTOS / f'prazo-legal-lista-{tema}.png'))

            # 2. o editor
            def abrir(i):
                p.goto(base + 'agenda.html?tarefa=' + i); p.wait_for_selector('#detOverlay.is-open', timeout=8000); p.wait_for_timeout(300)
            linha = lambda: p.inner_text('#dLegal') if p.is_visible('#dLegal') else None
            abrir('e1')
            ok(linha() == 'Prazo legal: EFD-Contribuições de 10/2026, 14/12/2026 (segunda).', f'2. o editor diz o dia da lei ({linha()!r})')
            p.fill('#dPrazo', '2026-12-18')
            cor = p.evaluate("() => [getComputedStyle(document.getElementById('dLegal')).color, (() => { const x = document.createElement('i'); x.style.color = 'var(--err)'; document.body.append(x); const c = getComputedStyle(x).color; x.remove(); return c; })()]")
            ok(linha() == PASSA and cor[0] == cor[1], f'2. a data depois dele: a linha avisa, na cor de erro ({linha()!r})')
            if fotos: p.screenshot(path=str(FOTOS / f'prazo-legal-editor-{tema}.png'))
            p.fill('#dPrazo', '2026-12-14')
            ok(linha().startswith('Prazo legal: '), '2. voltou pro dia da lei: cabe de novo')
            abrir('g1')
            ok(linha() is None, '2. a guia não tem prazo da lei: sem a linha')
            ok(not p.is_visible('#dProvaWrap'), '2. a linha da prova da Receita segue só dela')

            # 3. o lote
            p.goto(base + 'agenda.html'); p.wait_for_selector('.ag-view-btn[data-view="lista"]', timeout=8000); p.wait_for_timeout(600)
            p.click('.ag-view-btn[data-view="lista"]'); p.click('#agFoco [data-foco="hoje"]'); p.wait_for_selector('#agLotePrazo', timeout=5000)
            for i in ('e1', 'e2', 'r1', 'd1'): p.check(f'.ag-lote-ck[data-lote="{i}"]')
            p.click('#agLotePrazo'); p.wait_for_selector('#lpOverlay.is-open', timeout=5000)
            lp = lambda: p.inner_text('#lpLegal') if p.is_visible('#lpLegal') else None
            ok(lp() == 'O prazo legal já passou: EFD-Reinf de 10/2026, 16/11/2026 (segunda). Se já foi feito, é só concluir.', f'3. com a data de hoje: só a que já passou ({lp()!r})')
            p.fill('#lpData', '2026-12-18')
            ok(lp() == PASSA + ' E já passou o de EFD-Reinf de 10/2026.', f'3. a data depois do dia da lei: avisa ({lp()!r})')
            if fotos: p.screenshot(path=str(FOTOS / f'prazo-legal-lote-{tema}.png'))
            for i in ('e1', 'e2', 'r1'): p.uncheck(f'#lpLista input[data-id="{i}"]')
            ok(lp() == 'Prazo legal: DeSTDA de 11/2026, 28/12/2026 (segunda).', f'3. só das marcadas: sobrou a DeSTDA, que cabe ({lp()!r})')
            p.check('#lpLista input[data-id="e2"]')
            ok(lp() == PASSA and not p.is_disabled('#lpAplicar'), '3. avisa, sem impedir: o botão segue ligado')
            p.click('#lpAplicar'); p.wait_for_selector('#lpDesfazer', timeout=5000)
            ok([prazo(i) for i in ('e1', 'e2', 'd1')] == [HOJE, '2026-12-18', '2026-12-18'], '3. e muda as marcadas, como sempre')
            p.click('#lpDesfazer'); p.wait_for_function("() => document.getElementById('lpCorpo').innerText.startsWith('↺')", timeout=5000)
            p.keyboard.press('Escape'); p.wait_for_timeout(300)

            # 4. o "Passar pra amanhã": a tarefa sozinha no dia, com o dia da lei hoje; e o do grupo abre a janela, com a data de amanhã
            p.goto(base + 'agenda.html'); p.wait_for_selector('#agConteudo .ag-foco-card', timeout=8000); p.wait_for_timeout(600)
            p.click('#agConteudo .ag-foco-card [data-lote-adiar]'); p.wait_for_selector('#lpOverlay.is-open', timeout=5000)
            ok(p.input_value('#lpData') == '2026-12-15' and lp() == PASSA, f'4. o "Passar pra amanhã" do grupo abre a janela com o aviso ({lp()!r})')
            p.keyboard.press('Escape'); p.wait_for_timeout(200)
            p.evaluate("() => { const ts = window.__mockDb.tarefas; ts.splice(ts.findIndex(t => t.id === 'e2'), 1); dispatchEvent(new CustomEvent('mr:tarefas-mudaram', { detail: { ids: ['e2'] } })); }")
            p.wait_for_selector('#agConteudo [data-adiar="e1"]', state='attached', timeout=5000); p.wait_for_timeout(300)
            p.evaluate("() => document.querySelector('#agConteudo [data-adiar=\"e1\"]').click()"); p.wait_for_timeout(700)
            aviso = p.evaluate("() => { const a = [...document.querySelectorAll('body *')].filter(x => /^Passou pra amanhã/.test(x.textContent)).pop(); return a ? a.textContent : ''; }")
            ok(aviso.startswith('Passou pra amanhã. Passa do prazo legal, 14/12.') and prazo('e1') == '2026-12-15', f'4. e o da tarefa passa e diz, no aviso de baixo ({aviso!r})')

            # 5. Obrigações fiscais
            p.goto(base + 'fiscal-obrigacoes.html'); p.wait_for_selector('.obr-head[data-rid="oc"]', timeout=8000); p.wait_for_timeout(500)
            p.click('.obr-head[data-rid="oc"]'); p.wait_for_timeout(300)
            p.click('[data-prazo-rid="oc"]'); p.wait_for_selector('#przLista', timeout=5000)
            pr = lambda: p.inner_text('#przLegal') if p.is_visible('#przLegal') else None
            p.fill('#przData', '2026-12-14')
            ok(pr() == 'Prazo legal: EFD-Contribuições de 10/2026, 14/12/2026 (segunda).', f'5. Obrigações fiscais: o dia da lei na janela do mês ({pr()!r})')
            p.fill('#przData', '2026-12-17')
            ok(pr() == PASSA and not p.is_disabled('#przAplicar'), f'5. depois dele, avisa, sem impedir ({pr()!r})')

            # 6. o cartão do assistente
            p.goto(base + 'index.html'); p.wait_for_selector('.as-lancador', timeout=6000)
            p.click('.as-lancador'); p.wait_for_timeout(250)
            def perguntar(texto):
                p.fill('.as-entrada textarea', texto); p.press('.as-entrada textarea', 'Enter')
                p.wait_for_function("() => !document.querySelector('.as-raiz').classList.contains('as-ocupado')", timeout=6000)
                p.wait_for_selector('.as-lista .as-msg.ia:last-child .as-cartao .as-cartao-lista', timeout=5000)
                return p.inner_text('.as-lista .as-msg.ia:last-child .as-cartao')
            ok(PASSA in perguntar('Remarca as contribuições pra sexta'), '6. o cartão que remarca pra depois do dia da lei avisa')
            ok('razo legal' not in perguntar('Remarca a sedif pra sexta'), '6. dentro do prazo, o cartão não diz nada')
            p.close()

        # 7. a parcela dos parcelamentos, na véspera do dia 30/12
        print('[parcelas]')
        p = pagina('escuro', agora=VESPERA + 'T10:00:00-03:00', semente=semear(PARCELAS))
        p.goto(base + 'agenda.html'); p.wait_for_selector('#agConteudo [data-taskid]', timeout=8000); p.wait_for_timeout(900)
        cartao = p.inner_text('#agConteudo .ag-foco-card')
        ok('SIMPLES NACIONAL' in cartao and cartao.count('Prazo legal amanhã') == 1, f'7. o grupo da guia do Simples: "Prazo legal amanhã", uma vez só, em cima ({cartao[:140]!r})')
        porque = p.evaluate("""() => [...document.querySelectorAll('#agConteudo [title]')].filter(x => x.textContent.trim() === 'Prazo legal amanhã').map(x => x.title)""")
        ok(any(x == 'O dia em que ela vence pela lei: depois dele, ' + ATRASA + ' Se já foi feito, é só concluir.' for x in porque), f'7. o porquê do grupo fala da parcela, não de multa ({porque})')
        ok(any(x == 'O prazo legal da parcela da PGFN de 12/2026 é 30/12/2026 (quarta): último dia útil do mês. Depois desse dia, ' + ATRASA for x in porque), '7. a da PGFN, com o mês da parcela')
        icms = p.evaluate("""() => { const e = document.querySelector('#agConteudo [data-taskid="p4"]'); return e ? /Prazo legal/.test(e.innerText) : null; }""")
        ok(icms is False, f'7. a do ICMS, que não foi conferida: nada ({icms})')
        if fotos: p.screenshot(path=str(FOTOS / 'prazo-legal-parcelas.png'))
        p.goto(base + 'agenda.html?tarefa=p3'); p.wait_for_selector('#detOverlay.is-open', timeout=8000); p.wait_for_timeout(300)
        p.fill('#dPrazo', '2027-01-04')
        linha = p.inner_text('#dLegal')
        ok(linha == 'Passa do prazo legal: parcela da PGFN de 12/2026, 30/12/2026 (quarta). Depois desse dia, ' + ATRASA, f'7. no editor, a data depois do dia avisa ({linha!r})')
        p.close()

        # a 390 px: a linha do editor e a da janela do mês cabem
        print('[celular]')
        p = pagina('escuro', 390, 800)
        p.goto(base + 'agenda.html?tarefa=e1'); p.wait_for_selector('#detOverlay.is-open', timeout=8000); p.wait_for_timeout(300)
        p.fill('#dPrazo', '2026-12-18')
        ok(p.evaluate("() => { const r = document.getElementById('dLegal').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && document.documentElement.scrollWidth <= innerWidth; }"), 'a linha cabe na tela, sem rolar de lado')
        if fotos: p.screenshot(path=str(FOTOS / 'prazo-legal-celular.png'))
        p.close()
        b.close()
    srv.shutdown()
    ok(not erros, 'nenhum erro de JavaScript' + (': ' + '; '.join(erros[:3]) if erros else ''))
    print('\nResultado:', 'TUDO OK' if not falhas else f'{falhas} FALHA(S)')
    sys.exit(1 if falhas else 0)

if __name__ == '__main__':
    main()
