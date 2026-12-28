"""
Teste do "Desligar num clique" da saída (28/12/2026): o quadro "Encerrar no escritório" da Transição pede ao assistente, que mostra
o que segue ligado em quem foi pra outro escritório, cria a tarefa que ainda é nossa e desliga o resto — sem login e sem banco
(o mock do conferir.py).

    python tests/harness/transicao-desligar.py [--fotos]

O relógio parado em 04/01/2027, com duas transições de saída inventadas: uma com duas empresas que já saíram (30/11 e 31/12) e
outra que só sai em 31/01:
  1. a que já saiu tem o botão; a que ainda não saiu diz a partir de quando;
  2. o cartão abre no balão, uma empresa por linha, e o botão diz o que vai acontecer; "Agora não" não muda nada;
  3. o clique desliga as obrigações, as recorrentes e o aviso do certificado, passa a empresa pra inativa no cadastro, cria as
     tarefas que ainda são nossas e tira da agenda a que já não é; o quadro da transição se refaz; a cobrança e o alvará ficam
     na tela deles;
  4. o "Desfazer" devolve tudo, e o quadro volta;
  5. a pergunta de concluir a saída diz o caminho; no celular nada passa da borda;
  6. no cartão do vigia, o grupo de quem saiu tem o mesmo clique, só com as que foram pra outro escritório e só no setor dele;
  e sem erro de JavaScript. Termina com código 1 se alguma checagem falhar.
"""
import sys, json, pathlib
sys.dont_write_bytecode = True
try: sys.stdout.reconfigure(encoding='utf-8')
except Exception: pass
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from conferir import montar_site, servir

FOTOS = '--fotos' in sys.argv
C = ['9a1b2c3d-0000-4000-8000-00000000000%d' % i for i in range(4)]
O_MES, O_ANO = '5a1b2c3d-0000-4000-8000-000000000001', '5a1b2c3d-0000-4000-8000-000000000002'
NOME = {C[0]: 'PADARIA DE TESTE LTDA', C[1]: 'OFICINA DE TESTE LTDA', C[2]: 'LOJA DE TESTE LTDA', C[3]: 'FECHANDO DE TESTE LTDA'}
def tr(i, titulo): return {'id': i, 'titulo': titulo, 'tipo': 'saida', 'status': 'em_andamento', 'inicio': '2026-12-01', 'previsao_fim': '2026-12-31', 'contato': None, 'tera_funcionarios': True, 'motivo': None, 'criado_em': '2026-12-01T12:00:00+00:00', 'concluida_em': None}
def tarefa(i, cliente, titulo, setor, comp, prazo, obr=None, regra=None): return {'id': i, 'cliente_id': cliente, 'setor': setor, 'titulo': titulo, 'status': 'pendente', 'prazo': prazo, 'competencia': comp, 'obrigacao_id': obr, 'regra_id': regra,
    'faturavel': False, 'responsavel': 'Vitória', 'prioridade': 'media', 'concluida_em': None, 'concluida_por': None, 'transicao_id': None, 'fase': None, 'descricao': None, 'hora': None, 'origem': 'recorrente', 'tipo': 'tarefa', 'posicao': 0, 'proposta_id': None}
ACHADOS = [{'id': '7a1b2c3d-0000-4000-8000-00000000000%d' % i, 'chave': 'recorrente_ex_cliente:r%d' % i, 'regra': 'recorrente_ex_cliente', 'titulo': 'Tarefa recorrente ativa de ex-cliente: FOLHA DE TESTE', 'detalhe': NOME[c] + ' saiu da carteira.',
            'setor': 'dp', 'responsavel': 'Vitória', 'gravidade': 'media', 'so_socios': False, 'cliente_id': c, 'ref_tabela': 'tarefas_recorrentes', 'ref_id': 'r%d' % i, 'link': 'dp-regras.html', 'prazo': None, 'situacao': 'aberto',
            'primeiro_visto': '2027-01-02T12:00:00+00:00', 'ultimo_visto': '2027-01-04T11:10:00+00:00', 'ignorado_em': None, 'ignorado_por': None} for i, c in ((0, C[0]), (1, C[1]), (3, C[3]))]
DADOS = {
    'clientes': [{'id': k, 'nome_principal': n, 'nome_fantasia': None, 'documento': '1000000000%04d' % i, 'status': 'ativo', 'tipo_pessoa': 'PJ', 'cidade': 'Três Coroas'} for i, (k, n) in enumerate(NOME.items())],
    'carteira_info': [{'cliente_id': C[0], 'entrada': '2025-01-01', 'saida': '2026-11-30'}, {'cliente_id': C[1], 'entrada': '2025-01-01', 'saida': '2026-12-31'}, {'cliente_id': C[2], 'entrada': '2025-01-01', 'saida': '2027-01-31'},
                      {'cliente_id': C[3], 'entrada': '2025-01-01', 'saida': '2026-11-20'}],
    'transicoes': [tr('tr-1', 'DUAS QUE SAÍRAM'), tr('tr-2', 'A QUE AINDA VAI SAIR')],
    'transicao_empresas': [{'transicao_id': t, 'cliente_id': c, 'clientes': {'nome_principal': NOME[c], 'cidade': 'Três Coroas'}} for t, c in (('tr-1', C[0]), ('tr-1', C[1]), ('tr-2', C[2]))],
    'obrigacoes_fiscais': [{'id': O_MES, 'nome': 'APURAÇÃO DE TESTE', 'dia_prazo': 14, 'meses_vencimento': list(range(1, 13)), 'competencia_offset_meses': 1, 'competencia_formato': 'MM/AAAA', 'ativo': True},
                           {'id': O_ANO, 'nome': 'DECLARAÇÃO ANUAL DE TESTE', 'dia_prazo': 26, 'meses_vencimento': [3], 'competencia_offset_meses': 1, 'competencia_formato': 'AAAA', 'ativo': True}],
    'cliente_obrigacoes': [{'id': 'v%d%s' % (i, k), 'cliente_id': c, 'obrigacao_id': o, 'responsavel': 'Thalia', 'dia_prazo_override': None, 'ativo': True} for i, c in enumerate(C[:3]) for k, o in (('m', O_MES), ('a', O_ANO))],
    'tarefas_recorrentes': [{'id': 'r%d' % i, 'cliente_id': c, 'setor': 'dp', 'titulo': 'FOLHA DE TESTE', 'periodicidade': 'mensal', 'mes_vencimento': None, 'data_fim': None, 'ativo': True} for i, c in enumerate(C[:2])],
    'tarefas': [tarefa('t0', C[0], 'FOLHA DE TESTE', 'dp', '2027-01', '2027-01-07', regra='r0'), tarefa('t1', C[1], 'FOLHA DE TESTE', 'dp', '2027-01', '2027-01-07', regra='r1')],
    'certificados_digitais': [{'id': 'ce1', 'cliente_id': C[1], 'titular': 'OFICINA DE TESTE', 'validade': '2027-05-10', 'acompanhar': True}],
    'alvaras': [{'id': 'al1', 'cliente_id': C[0], 'tipo': 'Sanitário', 'numero': '1', 'vencimento': '2027-03-01', 'status': 'vigente'}],
    'cobrancas_config': [{'cliente_id': C[0], 'ativo': True, 'valor_base': 100}], 'cobrancas_mensais': [], 'tarefa_historico': [], 'assistente_chat': [], 'vigia_achados': ACHADOS, 'sugestoes_assistente': []}
SEMEAR = """
(() => {
  const D = %s;
  let db;
  Object.defineProperty(window, '__mockDb', { configurable: true, get() { return db; }, set(v) { db = v; Object.assign(v, JSON.parse(JSON.stringify(D))); } });
  const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).startsWith('mr_tour_') ? 'ok' : g.call(this, k); };
})();
""" % json.dumps(DADOS, ensure_ascii=False)
CARD = '.as-lista .as-cartao-sug'
TELA = 'comercial-transicao.html?transicao='

falhas = 0
def ok(cond, msg, extra=None):
    global falhas
    print(('  ✓ ' if cond else '  ✗ ') + msg + ('' if cond or extra is None else ' → ' + repr(extra)[:700]))
    if not cond: falhas += 1

def main():
    from playwright.sync_api import sync_playwright
    montar_site()
    srv, porta = servir(); base = f'http://127.0.0.1:{porta}/'
    erros, falas = [], []
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        def pagina(largura=1400, tema='escuro'):
            p = b.new_page(viewport={'width': largura, 'height': 900})
            p.on('pageerror', lambda e: erros.append(str(e)))
            p.on('dialog', lambda d: (falas.append(d.message), d.dismiss()))
            p.clock.set_fixed_time('2027-01-04T09:00:00')
            p.add_init_script(SEMEAR + "try { localStorage.setItem('mr_tema', %s) } catch (e) {}" % json.dumps(tema))
            return p
        def foto(p, nome):
            if FOTOS:
                d = pathlib.Path('.harness/fotos'); d.mkdir(parents=True, exist_ok=True); p.wait_for_timeout(600); p.screenshot(path=str(d / (nome + '.png')))
        quadro = lambda p: p.eval_on_selector_all('.enc .enc-item.ligado', 'es => es.map(e => e.dataset.enc)')

        print('1) o botão, só de quem já saiu')
        p = pagina(); p.goto(base + TELA + 'tr-2'); p.wait_for_selector('[data-enc="depois"]', timeout=8000)
        ok(p.inner_text('[data-enc="depois"]') == 'A saída é em 31/01/2027: a partir de 01/02/2027, dá pra desligar tudo num clique, por aqui.' and not p.query_selector('#encDesligar'), 'a que ainda não saiu diz a partir de quando', p.inner_text('[data-enc="depois"]'))
        p.goto(base + TELA + 'tr-1'); p.wait_for_selector('#encDesligar', timeout=8000)
        antes = quadro(p)
        ok('Você confere antes, e dá pra desfazer.' in p.inner_text('[data-enc="desligar"]') and all(k in antes for k in ('obrigacoes', 'recorrentes', 'cobranca', 'alvaras', 'certificados')), 'a que já saiu tem o botão, com o que segue ligado embaixo', antes)
        p.wait_for_selector('.as-lancador', timeout=8000)
        foto(p, 'desligar-transicao')

        print('2) o cartão')
        p.click('#encDesligar'); p.wait_for_selector(CARD + ' .as-sug-empresa', timeout=8000)
        ok(p.inner_text(CARD + ' .as-cartao-tit') == 'Desligar o que ficou de 2 empresas?' and p.eval_on_selector_all(CARD + ' .as-sug-empresa > summary', 'ss => ss.map(s => s.textContent)') == [
            'PADARIA DE TESTE LTDASaiu em 30/11/2026 · 2 obrigações, 1 tarefa recorrente, 1 cadastro ativo e 1 tarefa pra tirar da agenda', 'OFICINA DE TESTE LTDASaiu em 31/12/2026 · 2 obrigações, 1 tarefa recorrente, 1 certificado e 1 cadastro ativo'],
           'uma empresa por linha, com o que segue ligado', (p.inner_text(CARD + ' .as-cartao-tit'), p.eval_on_selector_all(CARD + ' .as-sug-empresa > summary', 'ss => ss.map(s => s.textContent)')))
        pri = CARD + ' .as-botao-pri'
        ok(p.inner_text(pri) == 'Desligar os 9 itens, criar 2 tarefas e tirar 1 da agenda' and 'À mão, só o alvará de PADARIA DE TESTE LTDA' in p.inner_text(CARD), 'o botão diz o que vai acontecer; o alvará é à mão', p.inner_text(pri))
        p.click(CARD + ' .as-sug-empresa:has-text("OFICINA") > summary'); foto(p, 'desligar-cartao')
        p.click(CARD + ' button:has-text("Agora não")'); p.wait_for_selector(CARD + ':has-text("Deixei como estava.")', timeout=5000)
        ok(p.evaluate("() => window.__mockDb.cliente_obrigacoes.every(v => v.ativo)"), '"Agora não" não muda nada')

        print('3) desligar')
        p.click('#encDesligar'); p.wait_for_selector(pri, timeout=8000); p.click(pri)
        p.wait_for_selector(CARD + ' .as-cartao-feito button:has-text("Desfazer")', timeout=8000)
        ver = lambda: p.evaluate("""() => { const D = window.__mockDb; return { v: D.cliente_obrigacoes.filter(v => v.ativo).map(v => v.id), r: D.tarefas_recorrentes.filter(r => r.ativo).map(r => r.id), c: D.certificados_digitais[0].acompanhar, k: D.clientes.map(c => c.status),
            t: D.tarefas.filter(t => /^t\\d$/.test(t.id)).map(t => [t.id, t.status]), n: D.tarefas.filter(t => t.obrigacao_id).map(t => [t.cliente_id, t.titulo, t.competencia, t.competencia_fiscal, t.responsavel]).sort() }; }""")
        e = ver()
        ok(e == {'v': ['v2m', 'v2a'], 'r': [], 'c': False, 'k': ['inativo', 'inativo', 'ativo', 'ativo'], 't': [['t0', 'concluida'], ['t1', 'pendente']], 'n': [[C[1], 'APURAÇÃO DE TESTE', '2027-01', '12/2026', 'Thalia'], [C[1], 'DECLARAÇÃO ANUAL DE TESTE', '2027-03', '2026', 'Thalia']]},
           'desliga o das duas, cria o que ainda é nosso, tira o que não é, e a outra transição fica como estava', e)
        ultimo = p.locator(CARD).last.inner_text()
        ok('4 obrigações desligadas, 2 recorrentes desligadas, 1 certificado sem aviso, 2 empresas inativas no cadastro, 2 tarefas criadas e 1 tirada da agenda.' in ultimo, 'diz o que fez', ultimo)
        p.wait_for_function("() => !document.getElementById('encDesligar')", timeout=8000)
        ok(sorted(quadro(p)) == ['alvaras', 'cobranca', 'tarefas'] and 'As do mês da saída ainda são do escritório' in p.inner_text('[data-enc="tarefas"]'), 'o quadro da transição se refaz: sobram a cobrança e o alvará, que são à mão, e as tarefas que são nossas', quadro(p))
        foto(p, 'desligar-feito')

        print('4) desfazer')
        p.click(CARD + ' button:has-text("Desfazer")'); p.wait_for_selector(CARD + ':has-text("Desfeito: voltou tudo como estava.")', timeout=8000)
        p.wait_for_selector('#encDesligar', timeout=8000); e = ver()
        ok(len(e['v']) == 6 and e['r'] == ['r0', 'r1'] and e['c'] is True and e['k'] == ['ativo'] * 4 and e['t'] == [['t0', 'pendente'], ['t1', 'pendente']] and e['n'] == [] and sorted(quadro(p)) == sorted(antes), 'volta tudo, e o quadro também', (e, quadro(p)))

        print('5) concluir a saída, e o celular')
        p.click('#btnConcluir'); p.wait_for_timeout(400)
        ok(falas and 'use o "Ver e desligar" do quadro "Encerrar no escritório"' in falas[-1], 'a pergunta diz o caminho', falas)
        p.close()
        c = pagina(390, 'claro'); c.goto(base + TELA + 'tr-1'); c.wait_for_selector('#encDesligar', timeout=8000); c.wait_for_selector('.as-lancador', timeout=8000)
        larg = c.evaluate('() => document.documentElement.scrollWidth - innerWidth')
        c.locator('#encDesligar').scroll_into_view_if_needed(); foto(c, 'desligar-transicao-celular')
        c.click('#encDesligar'); c.wait_for_selector(CARD + ' .as-sug-empresa', timeout=8000)
        fora = c.evaluate("() => { const l = document.querySelector('.as-lista'), w = l.getBoundingClientRect(); return [l.scrollWidth - l.clientWidth, [...l.querySelectorAll('.as-cartao-sug *')].filter(x => x.getBoundingClientRect().right > w.right + 1).length]; }")
        ok(larg <= 0 and fora[0] <= 0 and fora[1] == 0, 'no celular, nada passa da borda', (larg, fora))
        foto(c, 'desligar-cartao-celular'); c.close()

        print('6) no cartão do vigia')
        v = pagina(); v.add_init_script("window.__mockEmail = 'rh@macedoereis.com.br';")
        v.goto(base + 'index.html?vigia=meus'); G = '.as-lista .as-cartao-vigia .as-vigia-grupo'
        v.wait_for_selector(G + ' .as-vigia-saiu button', timeout=8000)
        ok(v.inner_text(G + ' .as-vigia-saiu') == 'Ver e desligar tudo das 2 empresas' and v.locator(G + ' .as-vigia-item').count() == 3, 'o grupo tem os três achados e o clique das duas que foram pra outro escritório', v.inner_text(G))
        foto(v, 'desligar-vigia')
        v.click(G + ' .as-vigia-saiu button'); v.wait_for_selector(CARD + ' .as-sug-empresa', timeout=8000)
        ok(v.eval_on_selector_all(CARD + ' .as-sug-empresa > summary', 'ss => ss.map(s => s.textContent)') == ['PADARIA DE TESTE LTDASaiu em 30/11/2026 · 1 tarefa recorrente e 1 tarefa pra tirar da agenda', 'OFICINA DE TESTE LTDASaiu em 31/12/2026 · 1 tarefa recorrente'],
           'o cartão traz só o que é do DP', v.eval_on_selector_all(CARD + ' .as-sug-empresa > summary', 'ss => ss.map(s => s.textContent)'))
        v.click(CARD + ' .as-botao-pri'); v.wait_for_selector(CARD + ' button:has-text("Desfazer")', timeout=8000)
        ok(v.evaluate("() => window.__mockDb.tarefas_recorrentes.every(r => !r.ativo) && window.__mockDb.cliente_obrigacoes.every(x => x.ativo) && window.__mockDb.clientes.every(c => c.status === 'ativo')"), 'desliga as recorrentes, e o que é dos outros setores fica')
        v.close(); b.close()
    srv.shutdown()
    ok(not erros, 'sem erro de JavaScript', erros)
    print('\nTudo certo.' if not falhas else f'\n{falhas} FALHA(S).')
    sys.exit(1 if falhas else 0)

if __name__ == '__main__':
    main()
