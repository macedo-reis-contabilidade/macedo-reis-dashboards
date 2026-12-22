"""
O kit da transição e a lista na descrição da tarefa (16/10/2026) — sem login e sem banco (o mock do conferir.py, com o kit
de entrada do DP semeado por uma armadilha em window.__mockDb, só neste teste).

    python tests/harness/kit-transicao.py

Confere:
  1. Transição › Nova transição sem saber se terá funcionários: o DP ganha "Cadastro no Domínio", "Vínculo das rotinas",
     a tarefa "Documentos e acessos do escritório anterior" com a lista dos 8 documentos que não dependem de funcionário e
     "Confirmar se a empresa terá funcionários" — sem o "Cadastro no FGTS Digital"; o cartão mostra "☑ 0/8";
  2. Editar › "Terá funcionários" = Sim: entra o FGTS Digital, a lista ganha os 5 documentos de funcionários (13) e a
     confirmação se conclui (com a linha no histórico);
  3. a janela da tarefa da lista mostra as caixas; marcar uma grava a descrição na hora e o cartão vira "☑ 1/13";
  4. Precificação › Iniciar transição de uma proposta que diz 0 funcionários: a transição nasce "sem funcionários", sem o
     FGTS Digital nem a confirmação, e com a lista dos 8;
  5. a Agenda: o cartão da tarefa com lista mostra o progresso, a janela mostra as caixas e marcar grava (e o cartão muda);
  6. as tarefas do DP (tarefas-engine.js): a janela mostra as caixas e marcar grava;
  7. Nova transição de saída: o campo vira "Tem funcionários?"; sem saber, o DP ganha "Documentos e acessos pro novo
     escritório" com os 8 que não dependem de funcionário e "Confirmar se a empresa tem funcionários"; Editar › Sim → a
     lista ganha os 5 de funcionários (13), a confirmação se conclui e o detalhe diz "com funcionários";
  8. o kit que não se lê na criação (20/12/2026): a transição nasce, o aviso diz que as tarefas não entraram, a sala de
     guerra mostra o "Criar as tarefas do kit", que cria as tarefas uma vez só;
  9. dois cliques seguidos no Criar fazem uma transição só;
 10. Editar › Sim com o kit que não se lê: nada é salvo e a janela fica aberta; com as tarefas que não gravam: a confirmação
     fica aberta e o campo volta pro que era; salvar de novo põe as tarefas, sem repetir;
 11. Precificação › Iniciar transição com o kit que não se lê: o aviso, e a mensagem não diz que as tarefas entraram;
 12. a empresa da transição nas tarefas (22/12/2026): a Nova transição com uma empresa só cria as tarefas do kit com ela, e o
     "+ tarefa" também; no Editar, a empresa trocada leva as tarefas junto, sem empresa elas ficam sem, e a ligada depois
     entra nas que estavam sem; com duas na criação, as tarefas nascem sem empresa;
e nenhum erro de JavaScript.
Termina com código 1 se alguma checagem falhar. Pré-requisito: pip install playwright e python -m playwright install chromium
"""
import sys, json, pathlib
sys.dont_write_bytecode = True
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from conferir import montar_site, servir

DOC, F, C = 'Documentos e acessos do escritório anterior', 'Documentos e escritório anterior', 'Cadastros e sistemas'
def K(ordem, titulo, prazo, fase, func=False, grupo=None):
    return {'id': 'k%d' % ordem, 'tipo': 'entrada', 'setor': 'dp', 'titulo': titulo, 'responsavel_padrao': 'Vitória', 'prazo_dias': prazo, 'fase': fase,
            'ordem': ordem, 'ativo': True, 'so_com_funcionarios': func, 'agrupar_em': grupo}
KIT = [K(40, 'Cadastro no Domínio', 5, C), K(41, 'Cadastro no FGTS Digital', 7, C, True), K(42, 'Vínculo das rotinas de DP no sistema', 5, C),
       K(43, 'Extrato mensal da folha desde a abertura até o mês de fechamento', 12, F, False, DOC), K(44, 'Login e senha do seguro-desemprego (Empregador Web)', 10, F, True, DOC),
       K(45, 'Ficha dos empregados com quadro de horários', 12, F, True, DOC), K(46, 'Relatório de férias com detalhamento', 12, F, True, DOC),
       K(47, 'Relatório de validados do eSocial', 12, F, False, DOC), K(48, 'Relatório de contribuintes', 12, F, False, DOC),
       K(49, 'FGTS em aberto/ativo ou pago de somente um funcionário — verificar', 12, F, True, DOC), K(50, 'Todas as GFIPs', 15, F, False, DOC),
       K(51, 'Cópia da DIRF entregue', 15, F, False, DOC), K(52, 'Cópia da RAIS', 15, F, False, DOC),
       K(53, 'Vínculo da empresa com clínica (medicina do trabalho) — verificar', 12, F, True, DOC), K(54, 'Informes de rendimentos', 15, F, False, DOC),
       K(55, 'Informações complementares que facilitem a transição', 15, F, False, DOC)]
NOVO = 'Documentos e acessos pro novo escritório'
def S(ordem, titulo, func=False):
    return {'id': 'ks%d' % ordem, 'tipo': 'saida', 'setor': 'dp', 'titulo': titulo, 'responsavel_padrao': 'Vitória', 'prazo_dias': 5 if ordem == 41 else 10, 'fase': F,
            'ordem': ordem, 'ativo': True, 'so_com_funcionarios': func, 'agrupar_em': NOVO}
KIT_SAIDA = [S(40, 'Extrato mensal da folha desde a abertura até o mês atual — enviar'), S(41, 'Login e senha do Empregador Web — enviar', True),
             S(42, 'Ficha dos empregados com quadro de horários — enviar', True), S(43, 'Relatório de férias com detalhamento — enviar', True),
             S(44, 'Relatório de dependentes com detalhamento — enviar'), S(45, 'Relatório de validados do eSocial — enviar'), S(46, 'Relatório de contribuintes — enviar'),
             S(47, 'FGTS em aberto/ativo ou pago de um funcionário — informar', True), S(48, 'Todas as GFIPs — enviar'), S(49, 'Cópia da DIRF entregue — enviar'),
             S(50, 'Cópia da RAIS — enviar'), S(51, 'Vínculo com clínica (medicina do trabalho) — informar', True),
             S(52, 'Informações complementares que facilitem a transição — enviar')]
LISTA = 'Marque cada item quando estiver resolvido.\n☑ Contrato social\n☐ Cartão CNPJ\n☐ Alvará'
SEMEAR = """
(() => {
  const KIT = %s, LISTA = %s;
  const hoje = new Date().toLocaleDateString('sv-SE');
  let db;
  Object.defineProperty(window, '__mockDb', { configurable: true, get() { return db; }, set(v) {
    db = v;
    v.transicao_kit = KIT.map(k => ({ ...k }));
    (v.precificacoes || (v.precificacoes = [])).push({ id: 'pp9', cliente_nome: 'PADARIA SEM FUNCIONÁRIOS LTDA', contato: null, cliente_id: null, origem: 'interna', status: 'apresentada',
      respostas: { A1: 'PADARIA SEM FUNCIONÁRIOS LTDA', C1: '0' }, resultado: null, honorario: 500, taxa_unica: null, observacao: null, criado_por: 'financeiro@macedoereis.com.br',
      criado_em: hoje + 'T09:00:00Z', atualizado_em: hoje + 'T09:00:00Z' });
    v.precificacoes.push({ id: 'pp10', cliente_nome: 'MERCADO DO KIT FALHO LTDA', contato: null, cliente_id: null, origem: 'interna', status: 'apresentada',
      respostas: { A1: 'MERCADO DO KIT FALHO LTDA', C1: '0' }, resultado: null, honorario: 600, taxa_unica: null, observacao: null, criado_por: 'financeiro@macedoereis.com.br',
      criado_em: hoje + 'T09:30:00Z', atualizado_em: hoje + 'T09:30:00Z' });
    v.tarefas.push({ id: 'tl1', titulo: 'Juntar documentos da abertura', setor: 'dp', responsavel: 'Samuel', prazo: hoje, status: 'pendente', prioridade: 'media',
      descricao: LISTA, cliente_id: null, proposta_id: null, hora: null, transicao_id: null, posicao: 1, competencia: null, clientes: null, concluida_em: null, concluida_por: null });
  } });
})();
""" % (json.dumps(KIT + KIT_SAIDA, ensure_ascii=False), json.dumps(LISTA, ensure_ascii=False))

falhas = 0
def ok(cond, msg):
    global falhas
    print(('  ✓ ' if cond else '  ✗ ') + msg)
    if not cond: falhas += 1

def abrir(b, base, pagina, erros, largura=1400):
    p = b.new_page(viewport={'width': largura, 'height': 900})
    p.on('pageerror', lambda e: erros.append(f'{pagina}: {e}'))
    p.on('dialog', lambda d: d.accept())
    p.add_init_script("(() => { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).startsWith('mr_tour_') ? 'ok' : g.call(this, k); }; })()")
    p.add_init_script(SEMEAR)
    p.goto(base + pagina); p.wait_for_timeout(1500)
    return p

def tarefas_da(p, tid):
    return p.evaluate("tid => window.__mockDb.tarefas.filter(t => t.transicao_id === tid).map(t => ({ id: t.id, titulo: t.titulo, setor: t.setor, status: t.status, descricao: t.descricao || '' }))", tid)

def itens(desc):
    return [l[2:] for l in (desc or '').split('\n') if l[:1] in ('☐', '☑')]

def main():
    from playwright.sync_api import sync_playwright
    montar_site()
    srv, porta = servir(); base = f'http://127.0.0.1:{porta}/'
    erros = []
    with sync_playwright() as pw:
        b = pw.chromium.launch()

        print('1. Nova transição sem saber se terá funcionários')
        p = abrir(b, base, 'comercial-transicao.html', erros)
        p.click('#btnNova'); p.wait_for_timeout(300)
        p.fill('#nvTitulo', 'LOJA DO KIT LTDA'); p.select_option('#nvTipo', 'entrada'); p.select_option('#nvFunc', '')
        p.click('#nvCriar'); p.wait_for_timeout(1200)
        tid = p.evaluate("() => (window.__mockDb.transicoes.find(t => t.titulo === 'LOJA DO KIT LTDA') || {}).id")
        ts = tarefas_da(p, tid)
        titulos = [t['titulo'] for t in ts]
        ok(sorted(titulos) == sorted(['Cadastro no Domínio', 'Vínculo das rotinas de DP no sistema', DOC, 'Confirmar se a empresa terá funcionários']), f'1. o DP: as soltas, a lista e a confirmação, sem o FGTS Digital ({titulos})')
        lista = next((t for t in ts if t['titulo'] == DOC), {})
        ok(len(itens(lista.get('descricao'))) == 8 and 'Relatório de férias com detalhamento' not in itens(lista.get('descricao')), '1. a lista com os 8 documentos que não dependem de funcionário')
        card = p.locator(f'.tcard[data-tid="{lista.get("id")}"]')
        ok(card.count() == 1 and '☑ 0/8' in card.inner_text(), '1. o cartão mostra "☑ 0/8"')

        print('2. Marcou "Terá funcionários" = Sim')
        p.click('#btnEditar'); p.wait_for_timeout(300)
        p.select_option('#edtFunc', 'true'); p.click('#edtSalvar'); p.wait_for_timeout(1500)
        ts = tarefas_da(p, tid)
        titulos = [t['titulo'] for t in ts]
        ok('Cadastro no FGTS Digital' in titulos and titulos.count(DOC) == 1, f'2. entra o FGTS Digital, sem lista repetida ({titulos})')
        lista = next((t for t in ts if t['titulo'] == DOC), {})
        ok(len(itens(lista.get('descricao'))) == 13 and itens(lista.get('descricao'))[-1] == 'Vínculo da empresa com clínica (medicina do trabalho) — verificar', '2. a lista ganhou os 5 de funcionários (13)')
        conf = next((t for t in ts if t['titulo'] == 'Confirmar se a empresa terá funcionários'), {})
        hist = p.evaluate("id => window.__mockDb.tarefa_historico.filter(h => h.tarefa_id === id).map(h => h.descricao)", conf.get('id'))
        ok(conf.get('status') == 'concluida' and any('marcada com funcionários' in h for h in hist), f'2. a confirmação se concluiu, com a linha no histórico ({hist})')
        ok('☑ 0/13' in p.locator(f'.tcard[data-tid="{lista.get("id")}"]').inner_text(), '2. o cartão mostra "☑ 0/13"')

        print('3. A janela da tarefa da lista')
        p.click(f'.tcard[data-tid="{lista.get("id")}"]'); p.wait_for_timeout(400)
        caixas = p.locator('#edChecklist input[type="checkbox"]')
        ok(p.is_visible('#edChecklist') and caixas.count() == 13, f'3. as 13 caixas embaixo da descrição ({caixas.count()})')
        caixas.nth(0).check(); p.wait_for_timeout(500)
        desc = p.evaluate("id => window.__mockDb.tarefas.find(t => t.id === id).descricao", lista.get('id'))
        ok(itens(desc)[0] == 'Extrato mensal da folha desde a abertura até o mês de fechamento' and desc.split('\n')[1].startswith('☑'), '3. marcar grava a descrição na hora (☑ no item)')
        ok('gravado' in p.inner_text('#edChecklist') and 'Lista · 1 de 13' in p.inner_text('#edChecklist'), '3. a lista diz "gravado" e "1 de 13"')
        ok(p.evaluate("() => document.activeElement && document.activeElement.type === 'checkbox'"), '3. o foco fica na caixa (a lista não é redesenhada)')
        p.click('#edCancelar'); p.wait_for_timeout(300)
        ok('☑ 1/13' in p.locator(f'.tcard[data-tid="{lista.get("id")}"]').inner_text(), '3. o cartão vira "☑ 1/13"')
        p.close()

        print('4. Precificação › Iniciar transição de quem não tem funcionários')
        p = abrir(b, base, 'comercial-precificacao.html', erros)
        p.click('#prSeg button[data-v="props"]'); p.wait_for_timeout(700)
        p.select_option('.st-sel[data-st="pp9"]', 'fechada'); p.wait_for_timeout(900)
        p.select_option('#tpTipo', 'entrada')
        p.click('#tpConfirmar')
        p.wait_for_function("() => /Transição criada/.test(document.getElementById('tpMsg').textContent)", timeout=5000)
        tr = p.evaluate("() => window.__mockDb.transicoes.find(t => t.proposta_id === 'pp9')")
        ok(tr and tr['tera_funcionarios'] is False, f'4. a transição nasce "sem funcionários" pela proposta ({tr and tr.get("tera_funcionarios")})')
        ts = tarefas_da(p, tr['id']) if tr else []
        titulos = [t['titulo'] for t in ts]
        lista = next((t for t in ts if t['titulo'] == DOC), {})
        ok('Cadastro no FGTS Digital' not in titulos and 'Confirmar se a empresa terá funcionários' not in titulos and len(itens(lista.get('descricao'))) == 8,
           f'4. sem o FGTS Digital e sem a confirmação, com a lista dos 8 ({titulos})')
        p.close()

        print('5. Agenda')
        p = abrir(b, base, 'agenda.html', erros, largura=1500)
        card = p.locator('.ag-card', has_text='Juntar documentos da abertura').first
        ok(card.count() == 1 and '☑ 1/3' in card.inner_text(), '5. o cartão mostra "☑ 1/3"')
        card.click(); p.wait_for_timeout(900)
        caixas = p.locator('#dChecklist input[type="checkbox"]')
        ok(p.is_visible('#dChecklist') and caixas.count() == 3 and caixas.nth(0).is_checked() and not caixas.nth(1).is_checked(), '5. a janela mostra as 3 caixas, a primeira marcada')
        caixas.nth(1).check(); p.wait_for_timeout(500)
        desc = p.evaluate("() => window.__mockDb.tarefas.find(t => t.id === 'tl1').descricao")
        ok(desc == LISTA.replace('☐ Cartão CNPJ', '☑ Cartão CNPJ'), '5. marcar grava a descrição na hora')
        ok(p.input_value('#dDescricao') == desc, '5. o campo da descrição acompanha (o Salvar grava o mesmo texto)')
        p.fill('#dDescricao', desc + '\n☐ Inscrição estadual'); p.wait_for_timeout(200)
        ok(p.locator('#dChecklist input[type="checkbox"]').count() == 4, '5. digitar um ☐ novo no campo põe a caixa na lista')
        p.keyboard.press('Escape'); p.wait_for_timeout(400)
        p.close()

        print('6. Tarefas do DP')
        p = abrir(b, base, 'dp-tarefas.html', erros)
        p.evaluate("() => document.querySelectorAll('details.fa-grupo').forEach(d => d.open = true)"); p.wait_for_timeout(200)
        linha = p.locator('tr.fa-row-proc[data-id="tl1"]')
        ok(linha.count() == 1 and '☑ 1/3' in linha.inner_text(), '6. a linha mostra "☑ 1/3"')
        linha.locator('td').nth(2).click(); p.wait_for_timeout(700)
        caixas = p.locator('#dChecklist input[type="checkbox"]')
        ok(caixas.count() == 3, f'6. a janela mostra as 3 caixas ({caixas.count()})')
        caixas.nth(2).check(); p.wait_for_timeout(500)
        desc = p.evaluate("() => window.__mockDb.tarefas.find(t => t.id === 'tl1').descricao")
        ok(desc.endswith('☑ Alvará'), '6. marcar grava a descrição na hora')
        p.close()

        print('7. Nova transição de saída')
        p = abrir(b, base, 'comercial-transicao.html', erros)
        p.click('#btnNova'); p.wait_for_timeout(300)
        ok(p.inner_text('#nvFuncRot') == 'Terá funcionários?', '7. a nova transição abre como entrada: "Terá funcionários?"')
        p.fill('#nvTitulo', 'CLIENTE QUE SAI LTDA'); p.select_option('#nvTipo', 'saida')
        ok(p.inner_text('#nvFuncRot') == 'Tem funcionários?', '7. na saída o campo vira "Tem funcionários?"')
        p.select_option('#nvFunc', ''); p.click('#nvCriar'); p.wait_for_timeout(1200)
        tid = p.evaluate("() => (window.__mockDb.transicoes.find(t => t.titulo === 'CLIENTE QUE SAI LTDA') || {}).id")
        ts = tarefas_da(p, tid)
        titulos = [t['titulo'] for t in ts]
        ok(sorted(titulos) == sorted([NOVO, 'Confirmar se a empresa tem funcionários']), f'7. o DP: a lista e a confirmação, no lugar de 13 tarefas ({titulos})')
        lista = next((t for t in ts if t['titulo'] == NOVO), {})
        ok(len(itens(lista.get('descricao'))) == 8 and 'Login e senha do Empregador Web — enviar' not in itens(lista.get('descricao'))
           and 'Relatório de dependentes com detalhamento — enviar' in itens(lista.get('descricao')), '7. a lista com os 8 que não dependem de funcionário')
        ok('☑ 0/8' in p.locator(f'.tcard[data-tid="{lista.get("id")}"]').inner_text(), '7. o cartão mostra "☑ 0/8"')
        p.click('#btnEditar'); p.wait_for_timeout(300)
        ok(p.inner_text('#edtFuncRot') == 'Tem funcionários?', '7. o Editar da saída também diz "Tem funcionários?"')
        p.select_option('#edtFunc', 'true'); p.click('#edtSalvar'); p.wait_for_timeout(1500)
        ts = tarefas_da(p, tid)
        lista = next((t for t in ts if t['titulo'] == NOVO), {})
        conf = next((t for t in ts if t['titulo'] == 'Confirmar se a empresa tem funcionários'), {})
        ok(len(ts) == 2 and len(itens(lista.get('descricao'))) == 13 and itens(lista.get('descricao'))[-1] == 'Vínculo com clínica (medicina do trabalho) — informar',
           f'7. Sim: a lista ganhou os 5 de funcionários (13), sem tarefa nova ({[t["titulo"] for t in ts]})')
        ok(conf.get('status') == 'concluida', '7. a confirmação da saída se concluiu')
        ok('com funcionários' in p.inner_text('#detMeta'), '7. o detalhe diz "com funcionários"')
        p.close()

        print('8. O kit que não se lê na criação')
        p = abrir(b, base, 'comercial-transicao.html', erros)
        msgs = []
        p.on('dialog', lambda d: msgs.append(d.message))
        p.click('#btnNova'); p.wait_for_timeout(300)
        p.fill('#nvTitulo', 'LOJA SEM KIT LTDA'); p.select_option('#nvTipo', 'entrada'); p.select_option('#nvFunc', '')
        p.evaluate("() => { window.__mockErroTabela = { transicao_kit: 'TypeError: Failed to fetch' }; }")
        p.click('#nvCriar'); p.wait_for_timeout(1500)
        p.evaluate("() => { window.__mockErroTabela = null; }")
        tid = p.evaluate("() => (window.__mockDb.transicoes.find(t => t.titulo === 'LOJA SEM KIT LTDA') || {}).id")
        ok(bool(tid) and not tarefas_da(p, tid), '8. a transição nasce, sem as tarefas')
        ok(any('A transição foi criada, mas as tarefas do kit não entraram (a internet ou o sistema não respondeu)' in m for m in msgs), f'8. o aviso diz que o kit não entrou, em português ({msgs})')
        ok(p.is_visible('#trSemKit') and 'Criar as tarefas do kit' in p.inner_text('#trSemKit'), '8. a sala de guerra mostra o "Criar as tarefas do kit"')
        p.click('#trCriarKit'); p.wait_for_timeout(1500)
        ts = tarefas_da(p, tid)
        titulos = sorted(t['titulo'] for t in ts)
        ok(titulos == sorted(['Cadastro no Domínio', 'Vínculo das rotinas de DP no sistema', DOC, 'Confirmar se a empresa terá funcionários']), f'8. o botão cria as tarefas do kit ({titulos})')
        ok(not p.is_visible('#trSemKit'), '8. com as tarefas, o aviso some')
        p.evaluate("() => document.getElementById('trCriarKit').click()"); p.wait_for_timeout(800)
        ok(len(tarefas_da(p, tid)) == len(ts), '8. o botão de novo não cria tarefa repetida')
        lista = next((t for t in ts if t['titulo'] == DOC), {})
        ok(p.locator(f'.tcard[data-tid="{lista.get("id")}"]').count() == 1, '8. os cartões aparecem na sala de guerra')

        print('9. Dois cliques seguidos no Criar')
        p.click('#btnVoltar'); p.wait_for_timeout(500)
        p.click('#btnNova'); p.wait_for_timeout(300)
        p.fill('#nvTitulo', 'LOJA DOIS CLIQUES LTDA'); p.select_option('#nvTipo', 'entrada'); p.select_option('#nvFunc', 'false')
        p.evaluate("() => { window.__mockDelay = 250; }")
        p.dblclick('#nvCriar'); p.wait_for_timeout(3000)
        p.evaluate("() => { window.__mockDelay = 0; }")
        n = p.evaluate("() => window.__mockDb.transicoes.filter(t => t.titulo === 'LOJA DOIS CLIQUES LTDA').length")
        ok(n == 1, f'9. uma transição só ({n})')

        print('10. Editar › Sim com o kit que não se lê e com as tarefas que não gravam')
        p.click('#btnVoltar'); p.wait_for_timeout(500)
        p.click('#btnNova'); p.wait_for_timeout(300)
        p.fill('#nvTitulo', 'LOJA DO EDITAR LTDA'); p.select_option('#nvTipo', 'entrada'); p.select_option('#nvFunc', '')
        p.click('#nvCriar'); p.wait_for_timeout(1500)
        tid = p.evaluate("() => (window.__mockDb.transicoes.find(t => t.titulo === 'LOJA DO EDITAR LTDA') || {}).id")
        msgs.clear()
        p.click('#btnEditar'); p.wait_for_timeout(300)
        p.select_option('#edtFunc', 'true')
        p.evaluate("() => { window.__mockErroTabela = { transicao_kit: 'TypeError: Failed to fetch' }; }")
        p.click('#edtSalvar'); p.wait_for_timeout(1200)
        p.evaluate("() => { window.__mockErroTabela = null; }")
        tr = p.evaluate("tid => window.__mockDb.transicoes.find(t => t.id === tid)", tid)
        ts = tarefas_da(p, tid)
        conf = next((t for t in ts if t['titulo'] == 'Confirmar se a empresa terá funcionários'), {})
        ok(any('Não consegui ler o kit da transição' in m and 'Nada foi salvo' in m for m in msgs), f'10. o aviso: nada foi salvo ({msgs})')
        ok(tr.get('tera_funcionarios') is None and conf.get('status') != 'concluida' and 'Cadastro no FGTS Digital' not in [t['titulo'] for t in ts],
           '10. o campo não foi gravado, a confirmação segue aberta e nada entrou')
        ok(p.is_visible('#edtSalvar'), '10. a janela fica aberta, com o que foi mudado')
        msgs.clear()
        p.evaluate("() => { window.__mockErroTabela = { tarefas: 'TypeError: Failed to fetch' }; }")
        p.click('#edtSalvar'); p.wait_for_timeout(1500)
        p.evaluate("() => { window.__mockErroTabela = null; }")
        tr = p.evaluate("tid => window.__mockDb.transicoes.find(t => t.id === tid)", tid)
        ts = tarefas_da(p, tid)
        conf = next((t for t in ts if t['titulo'] == 'Confirmar se a empresa terá funcionários'), {})
        ok(any('as tarefas de funcionários do kit não entraram' in m and 'voltou pro que era' in m for m in msgs), f'10. o aviso: as tarefas não entraram e o campo voltou ({msgs})')
        ok(tr.get('tera_funcionarios') is None and conf.get('status') != 'concluida', '10. o campo voltou pro que era e a confirmação segue aberta')
        if p.locator('#trDetFalha [data-tentar-leitura]').count() and p.is_visible('#trDetFalha [data-tentar-leitura]'):
            p.click('#trDetFalha [data-tentar-leitura]'); p.wait_for_timeout(1200)
        msgs.clear()
        p.click('#btnEditar'); p.wait_for_timeout(300)
        p.select_option('#edtFunc', 'true'); p.click('#edtSalvar'); p.wait_for_timeout(1500)
        tr = p.evaluate("tid => window.__mockDb.transicoes.find(t => t.id === tid)", tid)
        ts = tarefas_da(p, tid)
        titulos = [t['titulo'] for t in ts]
        conf = next((t for t in ts if t['titulo'] == 'Confirmar se a empresa terá funcionários'), {})
        ok(tr.get('tera_funcionarios') is True and conf.get('status') == 'concluida' and titulos.count('Cadastro no FGTS Digital') == 1 and titulos.count(DOC) == 1,
           f'10. de novo: as tarefas entram, sem repetir, e a confirmação se conclui ({titulos})')
        p.close()

        print('11. Precificação › Iniciar transição com o kit que não se lê')
        p = abrir(b, base, 'comercial-precificacao.html', erros)
        msgs = []
        p.on('dialog', lambda d: msgs.append(d.message))
        p.click('#prSeg button[data-v="props"]'); p.wait_for_timeout(700)
        p.select_option('.st-sel[data-st="pp10"]', 'fechada'); p.wait_for_timeout(900)
        p.select_option('#tpTipo', 'entrada')
        p.evaluate("() => { window.__mockErroTabela = { transicao_kit: 'TypeError: Failed to fetch' }; }")
        p.click('#tpConfirmar')
        p.wait_for_function("() => /Transição criada/.test(document.getElementById('tpMsg').textContent)", timeout=5000)
        tr = p.evaluate("() => window.__mockDb.transicoes.find(t => t.proposta_id === 'pp10')")
        ok(bool(tr) and not tarefas_da(p, tr['id']), '11. a transição nasce, sem as tarefas')
        ok(any('A transição foi criada, mas as tarefas do kit não entraram' in m and 'Criar as tarefas do kit' in m for m in msgs), f'11. o aviso leva ao "Criar as tarefas do kit" ({msgs})')
        ok('tarefa(s) do kit' not in p.inner_text('#tpMsg'), '11. a mensagem não diz que as tarefas entraram')
        p.close()

        print('12. A empresa da transição nas tarefas')
        p = abrir(b, base, 'comercial-transicao.html', erros)
        msgs = []
        p.on('dialog', lambda d: msgs.append(d.message))
        def nova(titulo, empresas):
            p.click('#btnNova'); p.wait_for_timeout(300)
            p.fill('#nvTitulo', titulo); p.select_option('#nvTipo', 'entrada'); p.select_option('#nvFunc', '')
            for busca, cid in empresas:
                p.fill('#nvEmpBusca', busca); p.click(f'#nvEmpSug [data-id="{cid}"]')
            p.click('#nvCriar'); p.wait_for_timeout(1300)
            return p.evaluate("t => (window.__mockDb.transicoes.find(x => x.titulo === t) || {}).id", titulo)
        def das_tarefas():
            return p.evaluate("tid => window.__mockDb.tarefas.filter(t => t.transicao_id === tid).map(t => t.cliente_id || '')", tid)
        def editar(tirar=(), por=()):
            p.click('#btnEditar'); p.wait_for_timeout(300)
            for cid in tirar: p.click(f'#edtEmpChips [data-rm="{cid}"]')
            for busca, cid in por:
                p.fill('#edtEmpBusca', busca); p.click(f'#edtEmpSug [data-id="{cid}"]')
            p.click('#edtSalvar'); p.wait_for_timeout(1300)
        tid = nova('A EMPRESA QUE CHEGA', [('empresa exemplo', 'c2')])
        t0 = das_tarefas()
        ok(len(t0) == 4 and set(t0) == {'c2'}, f'12. as tarefas do kit nascem com a empresa ({t0})')
        p.locator('[data-add]').first.click(); p.wait_for_timeout(700)
        ok(len(das_tarefas()) == 5 and set(das_tarefas()) == {'c2'}, f'12. a do "+ tarefa" também ({das_tarefas()})')
        p.click('#edCancelar'); p.wait_for_timeout(200)
        editar(tirar=['c2'], por=[('comércio modelo', 'c1')])
        ok(set(das_tarefas()) == {'c1'}, f'12. a empresa trocada no Editar leva as tarefas ({das_tarefas()})')
        editar(tirar=['c1'])
        ok(set(das_tarefas()) == {''}, f'12. sem empresa na transição, elas ficam sem ({das_tarefas()})')
        editar(por=[('empresa exemplo', 'c2')])
        ok(set(das_tarefas()) == {'c2'}, f'12. a que é ligada depois entra nas que estavam sem ({das_tarefas()})')
        p.click('#btnVoltar'); p.wait_for_timeout(500)
        tid = nova('AS DUAS QUE CHEGAM', [('empresa exemplo', 'c2'), ('comércio modelo', 'c1')])
        ok(len(das_tarefas()) == 4 and set(das_tarefas()) == {''}, f'12. com duas, as tarefas são das duas, sem empresa ({das_tarefas()})')
        ok(not msgs, f'12. sem aviso nenhum no caminho ({msgs})')
        p.close()

        b.close()
    srv.shutdown()
    for e in erros: print('  ✗ erro de JavaScript:', e)
    print(f'\n{falhas + len(erros)} falha(s).' if falhas or erros else '\nTudo certo.')
    sys.exit(1 if falhas or erros else 0)

if __name__ == '__main__':
    main()
