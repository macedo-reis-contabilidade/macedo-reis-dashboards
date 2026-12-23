"""Teste das perguntas e dos avisos do sistema (assets/js/dialogos.js, 23/12/2026), no lugar das janelas do navegador —
sem login e sem banco (o mesmo mock do conferir.py, dados inventados). Nos outros testes de tela, quem responde é a janela do
navegador (o supabase.mock.js põe window.__dialogosDoNavegador = true); aqui, a do sistema.

    python tests/harness/dialogos.py

Confere, nos temas escuro e claro:
  1. Agenda, o Excluir da tarefa: a pergunta em destaque, o resto embaixo, o botão vermelho com o que ele faz e com o foco;
     nenhuma janela do navegador abre;
  2. com a pergunta aberta, a tela de trás não responde (o Ctrl+K, a "?", o clique); o Esc fecha só a pergunta: a tarefa e o
     editor ficam, e o foco volta pro botão;
  3. a tecla Enter segurada e o segundo clique de um clique duplo não respondem à pergunta; o Cancelar não exclui; o Excluir
     exclui;
  4. o aviso ("Escreva o andamento."): o Enter fecha e o foco fica no campo que falta; o clique fora também fecha;
  5. dois avisos seguidos: um de cada vez, na ordem; o await avisarNaTela só segue depois do "Entendi";
  6. a ficha com mudança (Admissões): o Esc abre a pergunta e ela fica aberta; outro Esc volta pra ficha; "Fechar sem
     salvar" fecha;
  7. Boletos, o ✕ da empresa: três caminhos num lugar só — Cancelar não muda nada, "Só deste mês" tira o boleto e deixa a
     base, "Parar de cobrar de vez" tira o boleto e desliga a base;
  8. Faturáveis, o Descartar: o motivo no próprio campo, o Cancelar não descarta, o vazio descarta sem motivo;
  9. o texto entra como texto (o nome com HTML), e o comprido rola no meio, com os botões à vista, no notebook baixo
     (1366 x 620) e no celular (390 x 700), sem a tela rolar de lado.
Fotos em .harness/fotos/dialogo-<tema>-*.png.
Termina com código 1 se alguma checagem falhar. Pré-requisito: pip install playwright e python -m playwright install chromium
"""
import sys, json, pathlib
sys.dont_write_bytecode = True
try: sys.stdout.reconfigure(encoding='utf-8')   # o ✓/✗ não passa no console padrão do Windows
except Exception: pass
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from conferir import montar_site, servir, FOTOS

falhas = 0
def ok(cond, msg):
    global falhas
    print(('  ✓ ' if cond else '  ✗ ') + msg)
    if not cond: falhas += 1

INIT = """window.__dialogosDoNavegador = false; window.__chamouAsDoNavegador = [];
for (const n of ['alert', 'confirm', 'prompt']) { const de = window[n]; window[n] = function (t) { window.__chamouAsDoNavegador.push(n + ': ' + t); return de.apply(window, arguments); }; }
localStorage.setItem('mr_tema', '%s'); (() => { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).startsWith('mr_tour_') ? 'ok' : g.call(this, k); }; })();"""
SEMENTE = {
    'tarefas': [{'id': 'dl1', 'titulo': 'Conferir o balancete', 'setor': 'contabil', 'responsavel': 'Samuel', 'status': 'pendente', 'prioridade': 'media', 'prazo': None, 'cliente_id': None, 'origem': 'manual'}],
    'tarefa_historico': [],
    'clientes': [{'id': 'd1', 'nome_principal': 'PADARIA INVENTADA LTDA', 'documento': '11222333000181', 'tipo_pessoa': 'PJ', 'status': 'ativo'},
                 {'id': 'd2', 'nome_principal': 'OFICINA INVENTADA LTDA', 'documento': '22333444000190', 'tipo_pessoa': 'PJ', 'status': 'ativo'}],
    'cobrancas_config': [{'id': 'b1', 'cliente_id': 'd1', 'valor_base': 400, 'dia_vencimento': 10, 'canal': 'whatsapp', 'ativo': True},
                         {'id': 'b2', 'cliente_id': 'd2', 'valor_base': 500, 'dia_vencimento': 15, 'canal': 'whatsapp', 'ativo': True}],
    'cobrancas_mensais': [{'id': 'm' + k, 'cliente_id': k, 'competencia': '2026-10', 'valor': v, 'vencimento': '2026-11-10', 'canal': 'whatsapp', 'status': 'a_emitir', 'itens_extras': []} for k, v in (('d1', 400), ('d2', 500))],
    'faturaveis': [{'id': 'f' + str(i), 'cliente_id': 'd1', 'descricao': d, 'valor': v, 'status': 'a_faturar', 'executado_em': '2026-12-01', 'criado_em': '2026-12-01T12:00:00Z', 'atualizado_em': '2026-12-01T12:00:00Z',
                    'clientes': {'nome_principal': 'PADARIA INVENTADA LTDA'}} for i, (d, v) in enumerate((('Declaração avulsa', 100), ('Certidão <b id="deFora">x</b>', 120)))],
    'admissoes': [{'id': 'a1', 'cliente_id': 'd1', 'empresa_nome': 'PADARIA INVENTADA LTDA', 'contato_nome': 'Noemia', 'origem': 'externa', 'funcionario_nome': 'DORIVALDO TESTE', 'data_inicio': '2026-12-28', 'responsavel': 'Vitória',
                   'status': 'respondida', 'respostas': [], 'documentos': [], 'arquivos': [], 'observacoes': '', 'criado_em': '2026-12-20T12:00:00Z', 'respondida_em': '2026-12-20T12:00:00Z'}],
    'carteira_info': [], 'configuracoes_escritorio': [], 'revisoes_honorario': [], 'ca_vendas_lancadas': [],
}
ARMADILHA = "(() => { const S = %s; let db; Object.defineProperty(window, '__mockDb', { configurable: true, get() { return db; }, set(v) { db = v; Object.assign(v, S); } }); })();" % json.dumps(SEMENTE, ensure_ascii=False)

def main():
    from playwright.sync_api import sync_playwright
    montar_site(); FOTOS.mkdir(parents=True, exist_ok=True)
    srv, porta = servir(); base = f'http://127.0.0.1:{porta}/'
    erros, donavegador = [], []

    with sync_playwright() as pw:
        b = pw.chromium.launch()
        def pagina(tema, end, w=1280, h=800):
            p = b.new_page(viewport={'width': w, 'height': h})
            p.on('pageerror', lambda e: erros.append(f'{tema} {end}: {e}'))
            p.on('dialog', lambda d: (donavegador.append(f'{tema} {end}: {d.message}'), d.dismiss()))
            p.add_init_script(INIT % tema); p.add_init_script(ARMADILHA)
            p.goto(base + end)
            p.wait_for_function("() => document.documentElement.style.visibility !== 'hidden'")
            return p
        aberto = lambda p: p.locator('dialog.dl[open]').count() == 1
        titulo = lambda p: p.locator('dialog.dl .dl-titulo').text_content()
        resto = lambda p: p.locator('dialog.dl .dl-texto').text_content() if p.locator('dialog.dl .dl-texto').count() else ''
        botoes = lambda p: [x.strip() for x in p.locator('dialog.dl .dl-pe button').all_text_contents()]
        foco = lambda p: p.evaluate("() => { const a = document.activeElement; return a ? (a.dataset && a.dataset.dl ? 'dl:' + a.dataset.dl : a.id || a.className || a.tagName) : ''; }")
        db = lambda p, x: p.evaluate('() => ' + x)
        def abre(p): p.wait_for_selector('dialog.dl[open]', timeout=6000); p.wait_for_timeout(320)   # o clique dos primeiros 250 ms não responde
        def fecha(p): p.wait_for_selector('dialog.dl', state='detached', timeout=6000)

        for tema in ('escuro', 'claro'):
            print(f'[{tema}] 1. a pergunta do Excluir, na Agenda')
            p = pagina(tema, 'agenda.html?tarefa=dl1')
            p.wait_for_selector('#detOverlay.is-open', timeout=9000); p.wait_for_timeout(300)
            p.click('#dExcluir'); abre(p)
            ok(titulo(p) == 'Excluir esta tarefa e toda a sua linha do tempo?' and resto(p) == 'Esta ação não pode ser desfeita.', '1. a pergunta em destaque e o resto embaixo: ' + titulo(p) + ' | ' + resto(p))
            ok(botoes(p) == ['Cancelar', 'Excluir'] and p.locator('dialog.dl .btn-danger-solid').count() == 1, '1. o botão diz o que faz, em vermelho: ' + str(botoes(p)))
            ok(foco(p) == 'dl:sim', '1. o foco no botão que confirma: ' + foco(p))
            ok(p.get_attribute('dialog.dl', 'role') == 'alertdialog' and p.evaluate("() => { const d = document.querySelector('dialog.dl'); return !!document.getElementById(d.getAttribute('aria-labelledby')) && !!document.getElementById(d.getAttribute('aria-describedby')); }"), '1. o leitor de tela lê a pergunta e o resto')
            p.screenshot(path=str(FOTOS / f'dialogo-{tema}-excluir.png'))

            print(f'[{tema}] 2. a tela de trás não responde, e o Esc fecha só a pergunta')
            p.keyboard.press('Control+k'); p.keyboard.press('Shift+?'); p.wait_for_timeout(250)
            ok(aberto(p) and p.locator('.bu-ov:visible, .tk-ov:visible').count() == 0, '2. o Ctrl+K e a "?" não abrem nada por trás')
            por_cima = p.evaluate("() => { const r = document.getElementById('dExcluir').getBoundingClientRect(); const a = document.elementFromPoint(r.left + 4, r.top + 4); return !!a && !!a.closest('dialog.dl'); }")
            ok(por_cima, '2. o clique no botão de trás cai na pergunta, e não nele')
            p.mouse.click(8, 400); p.wait_for_timeout(200)
            ok(aberto(p), '2. o clique fora não responde à pergunta')
            p.keyboard.press('Escape'); fecha(p); p.wait_for_timeout(200)
            ok(p.locator('#detOverlay.is-open').count() == 1 and db(p, "window.__mockDb.tarefas.some(t => t.id === 'dl1')"), '2. o Esc fecha só a pergunta: o editor e a tarefa ficam')
            ok(foco(p) == 'dExcluir', '2. o foco volta pro botão: ' + foco(p))

            print(f'[{tema}] 3. a tecla segurada, o clique duplo, o Cancelar e o Excluir')
            p.keyboard.down('Enter'); p.wait_for_selector('dialog.dl[open]')
            p.keyboard.down('Enter'); p.keyboard.down('Enter'); p.keyboard.up('Enter'); p.wait_for_timeout(200)
            ok(aberto(p) and db(p, "window.__mockDb.tarefas.some(t => t.id === 'dl1')"), '3. o Enter segurado abre a pergunta e não responde a ela')
            p.keyboard.press('Escape'); fecha(p)
            cedo = p.evaluate("""() => { document.getElementById('dExcluir').click(); const s = document.querySelector('dialog.dl [data-dl="sim"]');
              s.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 2 })); return !!document.querySelector('dialog.dl[open]'); }""")
            ok(cedo and db(p, "window.__mockDb.tarefas.some(t => t.id === 'dl1')"), '3. o segundo clique de um clique duplo não exclui')
            p.wait_for_timeout(320); p.click('dialog.dl [data-dl="nao"]'); fecha(p); p.wait_for_timeout(150)
            ok(db(p, "window.__mockDb.tarefas.some(t => t.id === 'dl1')"), '3. o Cancelar não exclui')

            print(f'[{tema}] 4. o aviso do campo que falta')
            p.click('#dAddAnd'); abre(p)
            ok(titulo(p) == 'Escreva o andamento.' and botoes(p) == ['Entendi'], '4. o aviso, com um botão só: ' + titulo(p) + ' ' + str(botoes(p)))
            p.screenshot(path=str(FOTOS / f'dialogo-{tema}-aviso.png'))
            p.keyboard.press('Enter'); fecha(p); p.wait_for_timeout(120)
            ok(foco(p) == 'dNovoAnd', '4. fechado, o foco fica no campo que falta: ' + foco(p))
            p.click('#dAddAnd'); abre(p); p.mouse.click(8, 400); fecha(p)
            ok(foco(p) == 'dNovoAnd' and p.locator('#detOverlay.is-open').count() == 1, '4. o clique fora também fecha o aviso, e o editor fica aberto')
            p.click('#dExcluir'); abre(p); p.click('dialog.dl [data-dl="sim"]'); fecha(p); p.wait_for_timeout(500)
            ok(not db(p, "window.__mockDb.tarefas.some(t => t.id === 'dl1')") and p.locator('#detOverlay.is-open').count() == 0, '3. o Excluir exclui e fecha o editor')

            print(f'[{tema}] 5. dois avisos seguidos, e o await')
            p.evaluate("""() => { window.__seguiu = 0; alert('Primeiro aviso. Leia este.'); alert('Não consegui o segundo.');
              import('./assets/js/dialogos.js').then(m => m.avisarNaTela('Terceiro aviso.')).then(() => { window.__seguiu = 1; }); }""")
            abre(p); vistos = []
            for _ in range(3):
                vistos.append([titulo(p), p.locator('dialog.dl .dl-sinal').get_attribute('class').split('dl-')[-1], db(p, 'window.__seguiu')])
                ok(p.locator('dialog.dl').count() == 1, '5. um de cada vez')
                atual = titulo(p); p.click('dialog.dl [data-dl="sim"]')
                p.wait_for_function("t => { const e = document.querySelector('dialog.dl .dl-titulo'); return !e || e.textContent !== t; }", arg=atual); p.wait_for_timeout(320)
            ok(vistos == [['Primeiro aviso.', 'aviso', 0], ['Não consegui o segundo.', 'erro', 0], ['Terceiro aviso.', 'aviso', 0]], '5. na ordem, o que falhou em vermelho: ' + json.dumps(vistos, ensure_ascii=False))
            ok(db(p, 'window.__seguiu') == 1 and not aberto(p), '5. o que vinha depois do await só seguiu depois do "Entendi"')
            p.close()

            print(f'[{tema}] 6. a ficha com mudança, nas Admissões')
            p = pagina(tema, 'dp-admissoes.html?admissao=a1')
            p.wait_for_selector('#ovFicha.on', timeout=9000); p.wait_for_timeout(300)
            p.fill('#fiObs', 'Falta o exame'); p.keyboard.press('Escape'); p.wait_for_timeout(500)
            ok(aberto(p) and titulo(p) == 'Fechar sem salvar as mudanças?' and botoes(p) == ['Voltar', 'Fechar sem salvar'], '6. o Esc na ficha mudada pergunta, e a pergunta fica aberta: ' + (titulo(p) + ' ' + str(botoes(p)) if aberto(p) else 'fechada'))
            p.keyboard.press('Escape'); fecha(p); p.wait_for_timeout(250)
            ok(p.locator('#ovFicha.on').count() == 1 and p.input_value('#fiObs') == 'Falta o exame', '6. outro Esc volta pra ficha, com o que foi digitado')
            p.click('#fiFechar'); abre(p); p.click('dialog.dl [data-dl="sim"]'); fecha(p); p.wait_for_timeout(200)
            ok(p.locator('#ovFicha.on').count() == 0 and not db(p, "window.__mockDb.admissoes[0].observacoes"), '6. o "Fechar sem salvar" fecha, sem gravar')
            p.close()

            print(f'[{tema}] 7. o ✕ dos Boletos')
            p = pagina(tema, 'financeiro-boletos.html?competencia=2026-10', w=1400)
            linha = lambda n: p.locator('#tbody tr', has_text=n)
            linha('PADARIA').wait_for(timeout=9000); p.wait_for_timeout(400)
            tem = lambda k: db(p, f"[window.__mockDb.cobrancas_mensais.some(c => c.cliente_id === '{k}'), window.__mockDb.cobrancas_config.find(c => c.cliente_id === '{k}').ativo]")
            linha('PADARIA').locator('.rm').click(); abre(p)
            ok(titulo(p) == 'Remover PADARIA INVENTADA LTDA deste mês?' and botoes(p) == ['Cancelar', 'Parar de cobrar de vez', 'Só deste mês'], '7. os três caminhos numa pergunta só: ' + titulo(p) + ' ' + str(botoes(p)))
            ok('ela não entra mais em nenhuma geração futura' in resto(p) and foco(p) == 'dl:mes', '7. o que o de vez faz está escrito, e o Enter é o "Só deste mês": ' + foco(p))
            linhas_dos_botoes = p.evaluate("() => new Set([...document.querySelectorAll('dialog.dl .dl-pe button')].map(x => Math.round(x.getBoundingClientRect().top))).size")
            ok(linhas_dos_botoes == 1, '7. os três botões numa linha só')
            p.screenshot(path=str(FOTOS / f'dialogo-{tema}-boleto.png'))
            p.click('dialog.dl [data-dl="nao"]'); fecha(p); p.wait_for_timeout(200)
            ok(tem('d1') == [True, True] and linha('PADARIA').count() == 1, '7. o Cancelar não tira nada')
            linha('PADARIA').locator('.rm').click(); abre(p); p.keyboard.press('Enter'); fecha(p); p.wait_for_timeout(400)
            ok(tem('d1') == [False, True] and linha('PADARIA').count() == 0, '7. "Só deste mês" tira o boleto e deixa a base: ' + str(tem('d1')))
            linha('OFICINA').locator('.rm').click(); abre(p); p.click('dialog.dl [data-dl="sempre"]'); fecha(p); p.wait_for_timeout(400)
            ok(tem('d2') == [False, False] and linha('OFICINA').count() == 0, '7. "Parar de cobrar de vez" tira o boleto e desliga a base: ' + str(tem('d2')))
            p.close()

            print(f'[{tema}] 8. o Descartar dos Faturáveis, com o motivo')
            p = pagina(tema, 'financeiro-faturaveis.html', w=1400)
            p.wait_for_selector('#tbody tr[data-id="f1"]', timeout=9000); p.wait_for_timeout(300)
            est = lambda k: db(p, f"(f => [f.status, f.obs || null])(window.__mockDb.faturaveis.find(x => x.id === '{k}'))")
            p.click('#tbody tr[data-id="f1"] [data-act="descartar"]'); abre(p)
            ok('Certidão <b id="deFora">x</b>' in titulo(p) and p.locator('#deFora').count() == 0, '9. o texto que veio de fora entra como texto: ' + titulo(p))
            ok(foco(p).startswith('dlCampo') and p.locator('dialog.dl .dl-rotulo').text_content() == 'Motivo do descarte (opcional)', '8. o motivo no próprio campo, com o foco nele: ' + foco(p))
            p.keyboard.type('Já veio na mensalidade'); p.screenshot(path=str(FOTOS / f'dialogo-{tema}-campo.png'))
            p.click('dialog.dl [data-dl="nao"]'); fecha(p); p.wait_for_timeout(250)
            ok(est('f1') == ['a_faturar', None], '8. o Cancelar não descarta, mesmo com o motivo escrito: ' + str(est('f1')))
            p.click('#tbody tr[data-id="f1"] [data-act="descartar"]'); abre(p); p.keyboard.type('Já veio na mensalidade'); p.keyboard.press('Enter'); fecha(p); p.wait_for_timeout(400)
            ok(est('f1')[0] == 'descartado' and 'Já veio na mensalidade' in str(est('f1')[1]), '8. o Enter no campo descarta com o motivo: ' + str(est('f1')))
            p.click('#tbody tr[data-id="f0"] [data-act="descartar"]'); abre(p); p.click('dialog.dl [data-dl="sim"]'); fecha(p); p.wait_for_timeout(400)
            ok(est('f0')[0] == 'descartado', '8. sem motivo, também descarta: ' + str(est('f0')))
            p.close()

            print(f'[{tema}] 9. o texto comprido, no notebook baixo e no celular')
            for w, h in ((1366, 620), (390, 700), (360, 640)):
                p = pagina(tema, 'agenda.html', w=w, h=h); p.wait_for_timeout(300)
                p.evaluate("""() => { import('./assets/js/dialogos.js').then(m => m.perguntar('Fechar o mês com estas empresas de fora?\\n' + Array.from({ length: 60 }, (_, i) => (i + 1) + '. EMPRESA INVENTADA DE NOME COMPRIDO NUMERO ' + (i + 1) + ' LTDA').join('\\n'), { sim: 'Fechar mesmo assim', nao: 'Voltar pra conferir' })); }""")
                abre(p)
                m = p.evaluate("""() => { const d = document.querySelector('dialog.dl').getBoundingClientRect(), pe = document.querySelector('.dl-pe').getBoundingClientRect(), t = document.querySelector('.dl-titulo').getBoundingClientRect(), meio = document.querySelector('.dl-meio');
                  const antes = meio.scrollTop; meio.scrollTop = 99999; const fim = document.querySelector('.dl-texto').getBoundingClientRect().bottom, corte = meio.getBoundingClientRect().bottom; const rolou = meio.scrollTop > antes; meio.scrollTop = 0;
                  return { cabe: d.top >= 0 && d.bottom <= innerHeight && d.left >= 0 && d.right <= innerWidth, pe: pe.bottom <= d.bottom + 1 && pe.height > 30, titulo: t.top >= d.top, rolou, fim: fim <= corte + 1, lado: document.documentElement.scrollWidth <= innerWidth }; }""")
                ok(all(m.values()), f'9. {w} x {h}: a pergunta cabe na tela, o título e os botões à vista, o meio rola até o fim, sem rolar de lado: ' + json.dumps(m))
                if w == 390: p.screenshot(path=str(FOTOS / f'dialogo-{tema}-celular.png'))
                p.close()
        b.close()
    srv.shutdown()
    ok(not donavegador, 'nenhuma janela do navegador abriu: ' + str(donavegador[:3]))
    ok(not erros, 'nenhum erro de JavaScript: ' + str(erros[:4]))
    print('\nTudo certo.' if not falhas else f'\n{falhas} falha(s).')
    sys.exit(1 if falhas else 0)

if __name__ == '__main__': main()
