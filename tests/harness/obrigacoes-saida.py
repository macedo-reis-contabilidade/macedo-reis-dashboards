"""
Teste do "Gerar rotinas do mês" de Obrigações fiscais com as empresas que foram pra outro escritório (28/12/2026): a tarefa
do mês que já não é nosso não nasce, e o plano diz quais ficaram de fora — sem login e sem banco (o mock do conferir.py).

    python tests/harness/obrigacoes-saida.py

O relógio parado em 04/01/2027, gerando janeiro, com quatro empresas inventadas ligadas às mesmas quatro obrigações (uma do mês
anterior, uma de dois meses antes, a guia de um parcelamento, do próprio mês, e a declaração do ano, em março):
  1. a que segue na carteira ganha as três de janeiro; a que saiu em 31/12, as duas da competência de dezembro pra trás; a que
     saiu em 30/11, só a de novembro; e a que está fechando (saiu sem a transição de saída), as três, como sempre;
  2. o plano diz quantas ficaram de fora, de quais empresas e com que data de saída;
  3. em março, a declaração do ano que fechou nasce pra que saiu em 31/12, e não pra que saiu em 30/11;
  4. sem conseguir ler quem saiu, nada é gerado, e a tela diz;
  5. o "Desligar o que ficou delas" do plano abre o cartão do assistente só com as duas que saíram; desligadas, as tarefas que ainda
     são nossas nascem, o plano se refaz sem elas, e o "Desfazer" traz tudo de volta;
  e sem erro de JavaScript. Termina com código 1 se alguma checagem falhar.
"""
import sys, json, pathlib
sys.dont_write_bytecode = True
try: sys.stdout.reconfigure(encoding='utf-8')
except Exception: pass
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from conferir import montar_site, servir

TODO = list(range(1, 13))
E = {'fica': 'FICA DE TESTE LTDA', 'dez': 'SAIU DEZEMBRO <b>DE</b> TESTE LTDA', 'nov': 'SAIU NOVEMBRO DE TESTE LTDA', 'fecha': 'FECHANDO DE TESTE LTDA'}
# o id de cada empresa (o cartão do assistente só aceita id de verdade)
ID = {k: '9a1b2c3d-0000-4000-8000-0000000000%s' % f for k, f in (('fica', 'f1'), ('dez', 'd1'), ('nov', 'b1'), ('fecha', 'c1'))}
SAIDA = {'fica': None, 'dez': '2026-12-31', 'nov': '2026-11-30', 'fecha': '2026-12-21'}
def obr(i, nome, off, meses=TODO, fmt='MM/AAAA'):
    return {'id': i, 'nome': nome, 'periodicidade': 'mensal', 'dia_prazo': 14, 'meses_vencimento': meses, 'competencia_offset_meses': off, 'competencia_formato': fmt, 'gatilho_dias_antes': 0, 'ativo': True, 'regimes_aplicaveis': [], 'cnaes_aplicaveis': []}
OBR = [obr('ob-mes', 'APURAÇÃO DE TESTE', 1), obr('ob-dois', 'ANTECIPAÇÃO DE TESTE', 2), obr('ob-parc', 'EMISSÃO DA GUIA DE PARCELAMENTO DE TESTE', 1), obr('ob-ano', 'DECLARAÇÃO ANUAL DE TESTE', 1, [3], 'AAAA')]
SEMEAR = """
(() => {
  const D = %s;
  let db;
  Object.defineProperty(window, '__mockDb', { configurable: true, get() { return db; }, set(v) {
    db = v; Object.assign(v, JSON.parse(JSON.stringify(D)), { tarefas: [] });
    // o vínculo com o nome da empresa, como o banco devolve
    v.cliente_obrigacoes.forEach(x => { x.clientes = { nome_principal: v.clientes.find(c => c.id === x.cliente_id).nome_principal }; });
  } });
  const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).startsWith('mr_tour_') ? 'ok' : g.call(this, k); };
})();
""" % json.dumps({
    'clientes': [{'id': ID[k], 'nome_principal': n, 'nome_fantasia': None, 'documento': '1000000000%04d' % i, 'status': 'ativo', 'tipo_pessoa': 'PJ', 'regime_tributario': 'SIMPLES NACIONAL'} for i, (k, n) in enumerate(E.items())],
    'carteira_info': [{'cliente_id': ID[k], 'entrada': '2025-01-01', 'saida': s} for k, s in SAIDA.items()],
    'transicoes': [{'id': 'tr-1', 'tipo': 'saida', 'status': 'em_andamento'}, {'id': 'tr-2', 'tipo': 'entrada', 'status': 'concluida'}],
    'transicao_empresas': [{'transicao_id': t, 'cliente_id': ID[k]} for t, k in (('tr-1', 'dez'), ('tr-1', 'nov'), ('tr-2', 'fecha'))],
    'obrigacoes_fiscais': OBR,
    'cliente_obrigacoes': [{'id': k + '-' + o['id'], 'cliente_id': ID[k], 'obrigacao_id': o['id'], 'responsavel': 'Thalia', 'dia_prazo_override': None, 'ativo': True} for k in E for o in OBR]}, ensure_ascii=False)

falhas = 0
def ok(cond, msg, extra=None):
    global falhas
    print(('  ✓ ' if cond else '  ✗ ') + msg + ('' if cond or extra is None else ' → ' + repr(extra)[:600]))
    if not cond: falhas += 1

def main():
    from playwright.sync_api import sync_playwright
    montar_site()
    srv, porta = servir(); base = f'http://127.0.0.1:{porta}/'
    erros = []
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        def pagina(mes, extra=''):
            p = b.new_page(viewport={'width': 1400, 'height': 900})
            p.on('pageerror', lambda e: erros.append(str(e)))
            p.clock.set_fixed_time('2027-01-04T09:00:00')
            p.add_init_script(SEMEAR + extra)
            p.goto(base + 'fiscal-obrigacoes.html?mes=' + mes); p.wait_for_selector('.obr-head', timeout=8000)
            p.click('#btnGerar'); p.wait_for_function("() => !['', 'Calculando…'].includes(document.getElementById('genPlano').textContent)", timeout=8000)
            return p
        nasceram = lambda p: p.evaluate("nomes => window.__mockDb.tarefas.map(t => [nomes[t.cliente_id], t.obrigacao_id, t.competencia_fiscal]).sort().map(x => x.join(' '))", {v: k for k, v in ID.items()})

        print('1) janeiro: só o que ainda é nosso')
        p = pagina('2027-01')
        plano = p.inner_text('#genPlano')
        p.click('#genConfirmar'); p.wait_for_selector('#genLog:has-text("Concluído")', timeout=8000)
        n = nasceram(p)
        ok(n == ['dez ob-dois 11/2026', 'dez ob-mes 12/2026', 'fecha ob-dois 11/2026', 'fecha ob-mes 12/2026', 'fecha ob-parc 12/2026', 'fica ob-dois 11/2026', 'fica ob-mes 12/2026', 'fica ob-parc 12/2026', 'nov ob-dois 11/2026'],
           'cada empresa com o que é dela', n)

        print('2) o plano diz quem ficou de fora')
        fora = p.inner_text('#genSaiu')
        ok('9 tarefas novas a criar' in plano and 'De fora, 3 tarefas de empresas que saíram, porque o mês já é do novo escritório:' in fora and 'SAIU DEZEMBRO <b>DE</b> TESTE LTDA (saiu em 31/12/2026): 1' in fora
           and 'SAIU NOVEMBRO DE TESTE LTDA (saiu em 30/11/2026): 2' in fora and 'FECHANDO' not in fora, 'quantas, de quem e desde quando; o nome entra como texto', (plano, fora))
        p.close()

        print('3) março: a declaração do ano que fechou')
        p = pagina('2027-03'); p.click('#genConfirmar'); p.wait_for_selector('#genLog:has-text("Concluído")', timeout=8000)
        n = nasceram(p)
        ok([x for x in n if 'ob-ano' in x] == ['dez ob-ano 2026', 'fecha ob-ano 2026', 'fica ob-ano 2026'] and not any(x.startswith(('dez ', 'nov ')) and 'ob-ano' not in x for x in n), 'a que saiu em 31/12 ainda entrega a de 2026; a que saiu em 30/11, não', n)
        p.close()

        print('4) a leitura que falha')
        p = pagina('2027-01', "window.__mockErroTabela = { transicoes: 'fora do ar' };")
        ok('Não consegui ler quem saiu da carteira' in p.inner_text('#genPlano') and 'Nada foi gerado' in p.inner_text('#genPlano') and p.is_disabled('#genConfirmar'), 'nada é gerado às cegas', p.inner_text('#genPlano'))
        p.close()

        print('5) desligar o que ficou delas, a partir do plano')
        p = pagina('2027-01'); p.wait_for_selector('.as-lancador', timeout=8000)
        C = '.as-lista .as-cartao-sug'
        p.click('#genDesligar'); p.wait_for_selector(C + ' .as-sug-empresa', timeout=8000)
        nomes = p.eval_on_selector_all(C + ' .as-sug-empresa > summary b', 'bs => bs.map(b => b.textContent)')
        ok(sorted(nomes) == [E['dez'], E['nov']], 'o cartão traz só as duas que saíram', nomes)
        p.click(C + ' .as-botao-pri'); p.wait_for_selector(C + ' button:has-text("Desfazer")', timeout=8000)
        p.wait_for_function("() => !document.getElementById('genSaiu') && document.getElementById('genPlano').textContent.includes('6 tarefas novas a criar')", timeout=8000)
        ligadas = lambda: p.evaluate("nomes => [...new Set(window.__mockDb.cliente_obrigacoes.filter(v => v.ativo).map(v => nomes[v.cliente_id]))].sort()", {v: k for k, v in ID.items()})
        n = nasceram(p)
        ok(ligadas() == ['fecha', 'fica'] and n == ['dez ob-ano 2026', 'dez ob-dois 11/2026', 'dez ob-dois 12/2026', 'dez ob-mes 12/2026', 'nov ob-dois 11/2026'],
           'desligadas, com as tarefas que ainda são nossas já na agenda; o plano se refaz sem elas', (ligadas(), n, p.inner_text('#genPlano')))
        p.click(C + ' button:has-text("Desfazer")'); p.wait_for_selector('#genSaiu', timeout=8000)
        ok(ligadas() == ['dez', 'fecha', 'fica', 'nov'] and nasceram(p) == [] and '9 tarefas novas a criar' in p.inner_text('#genPlano'), 'o "Desfazer" traz tudo de volta, e o plano também', (ligadas(), nasceram(p), p.inner_text('#genPlano')))
        p.close(); b.close()
    srv.shutdown()
    ok(not erros, 'sem erro de JavaScript', erros)
    print('\nTudo certo.' if not falhas else f'\n{falhas} FALHA(S).')
    sys.exit(1 if falhas else 0)

if __name__ == '__main__':
    main()
