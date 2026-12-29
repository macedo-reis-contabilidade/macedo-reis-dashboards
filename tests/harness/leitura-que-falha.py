"""
As telas quando a leitura do banco falha (19/12/2026, nas melhorias gerais que o Samuel pediu) — sem login e sem banco
(o mock do conferir.py; a falha pelo window.__mockErroTabela, as tarefas inventadas por uma armadilha em window.__mockDb).
Antes, a leitura que voltava com erro virava uma lista vazia, e a tela dizia "Nada marcado pra hoje", "Dia zerado",
"Em dia", "Nenhuma rotina ainda" ou "Nenhuma transição ainda", como se não houvesse nada.

    python tests/harness/leitura-que-falha.py

Confere:
  1. as tarefas que não chegam: o aviso "Não consegui ler a Agenda agora." com o "Tentar de novo", e nada de
     "Nada marcado" nem de "está feito"; o calendário sem os pontos e sem o "Pela frente"; a visão Lista diz o mesmo, não
     "Nenhuma atrasada";
  2. "Tentar de novo" com o banco de volta: as tarefas aparecem, o aviso some e os pontos do calendário voltam;
  3. a releitura que falha depois (o assistente mudou tarefas): as tarefas que estavam ficam, com o aviso "Não consegui
     atualizar a Agenda agora."; com o banco de volta, o "Tentar de novo" tira o aviso;
  4. as rotinas que não chegam com as tarefas do dia feitas: nada de "O que era de hoje está feito", e o aviso;
  5. a busca que falha diz que falhou, e não "nada encontrado"; com o banco de volta, o "Tentar de novo" busca de novo;
  6. a internet que volta (o evento "online") tenta de novo sozinha;
  7. o Painel central e a tela Setores: sem as tarefas, os cards ficam com o traço, nunca com o "Em dia";
  8. as Tarefas recorrentes (a aba das Tarefas do DP): "Não consegui ler as tarefas recorrentes agora.", não "Nenhuma
     rotina ainda."; com o banco de volta, o "Tentar de novo" traz a lista;
  9. a Transição: "Não consegui ler as transições agora.", não "Nenhuma transição ainda"; o "Tentar de novo" traz a lista;
 10. a Reforma Tributária: "Não consegui ler os casos agora.", não "Nenhum cliente neste filtro";
 11. as Tarefas de um setor (a do Fiscal): os números com o traço, não com zero, e o aviso com o "Tentar de novo"; com o
     banco de volta, a lista e os números; a releitura que falha depois deixa a lista, com o aviso;
 12. o Atendimento: "Não consegui ler as conversas agora.", e os números das abas com o traço, não "Minhas 0";
 13. as Admissões, as Rescisões e as aberturas de MEI: o aviso com o "Tentar de novo" e os números com o traço;
 14. os painéis dos setores: o card da leitura que falhou fica com o traço, nunca com o zero, e os outros seguem; o card que
     não tem número (os Relatórios, o Custo do funcionário…) fica com o "Acessar →" à vista, sem traço; e o dos Alvarás diz os
     vencidos, ou os que vencem em 30 dias, sem os dos Bombeiros;
 15. os números dos painéis vêm todos juntos, não um depois do outro (o Fiscal tinha 10 idas ao banco em fila);
 16. a Precificação: as Propostas dizem que não conseguiram ler, não "Nenhuma proposta salva ainda"; sem o questionário,
     o aviso e o total com o traço, não "R$ 0";
 17. o Fator R: o aviso, e não os zeros dos cards e "Nenhuma empresa cadastrada ainda";
 18. a Carteira de clientes: o aviso, e não a tabela vazia;
 19. as rotinas: nas Tarefas de um setor, o aviso na faixa das rotinas de hoje, com a lista das tarefas no lugar; na
     tela só das rotinas (a da direção), o aviso na lista;
 20. os Boletos: o mês que não abre não mostra o mês de antes nem "Nenhuma cobrança", o Gerar mês espera a lista, e o
     cadastro que não vem nunca vira "(cliente removido)";
 21 a 26. as Obrigações fiscais, os Alvarás, os Certificados digitais, os Relatórios dos setores (e, com 1.500 tarefas,
     o relatório lê todas), as Convenções, a Reforma e a Regularização: o aviso e os números com o traço, nunca zero;
 27. mais de mil tarefas (o banco entrega no máximo mil por leitura): a Agenda, as Tarefas de um setor e o card de
     Setores no Painel contam todas, não as mil primeiras;
 28. a Escala 6x1: o aviso com o "Tentar de novo" no lugar da lista, e não a mensagem do banco;
 29 a 34. a Base mestre, os clientes da Análise fiscal, a Gestão, as declarações do IRPF, os Faturáveis e o DRE do cliente:
     o aviso com o "Tentar de novo", e não a mensagem do banco, a janela de alerta, "Nenhum cliente cadastrado", "Não
     analisado" pra todo mundo, "Sem pautas" ou os números do funil com zero; no IRPF, o "Gerar ano" espera a lista;
 35. as empresas que o Fator R acompanha sozinho: o aviso com o "Tentar de novo", e não a mensagem do banco;
 36. a ficha da empresa: sem os setores contratados (ou os sócios, os contatos, a empresa), o aviso no lugar da ficha, e
     não a ficha pela metade (os setores desmarcados, que o Salvar seguinte apagava) nem "Cliente não encontrado";
 37. os Recibos dos frios: sem o cadastro ou a carteira, o aviso embaixo da busca (antes, a busca não achava nada, calada);
 38. o Comparativo tributário: o mesmo aviso embaixo da busca;
 39. a Análise fiscal de uma empresa: a análise que não vem não é "ainda não tem análise", e o Gerar espera a leitura;
 40. a sala de guerra da Transição: sem as tarefas dela, não abre pela metade (o Editar criava de novo as do kit), e o
     aviso fica em cima da lista;
 41. o Controle das contabilidades: o aviso com o "Tentar de novo" no lugar da grade, e não a mensagem do banco, sem os
     números dos focos;
 42. as NFS-e tomadas (e as prestadas, a mesma tela): o aviso no lugar da lista, os números com o traço, e a busca
     digitada não diz "Nada com essa busca";
 43. o 13º salário e 44. as Férias: o aviso no lugar da lista, sem os números e o guia (antes, "Recarregue a página");
     e, nas Férias, a carteira que não vem também avisa (antes, as empresas sumiam caladas);
 45. a Conferência SEDIF/DeSTDA: sem as empresas da conferência, o aviso, com os números das abas com o traço;
 46. as Notícias, 47. as Consultorias: o aviso com o "Tentar de novo" (antes, "Recarregue a página");
 48. os Relatórios Vivos: sem o espelho do Conta Azul, o aviso em cima da estante, e o relatório do endereço (#dre) não
     abre zerado; com o banco de volta, ele abre;
e nenhum erro de JavaScript. Termina com código 1 se alguma checagem falhar.
Pré-requisito: pip install playwright e python -m playwright install chromium
"""
import sys, pathlib
sys.dont_write_bytecode = True
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from conferir import montar_site, servir

try: sys.stdout.reconfigure(encoding='utf-8')
except Exception: pass

# as tarefas do Samuel hoje (além das do mock); com ZERAR, todas as de hoje dele concluídas
SEMEAR = """
(() => {
  const ZERAR = %s;
  const d = n => { const x = new Date(); x.setDate(x.getDate() + n); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); };
  const T = (id, titulo, prazo, prio) => ({ id, titulo, setor: 'fiscal', responsavel: 'Samuel', prazo, status: 'pendente', prioridade: prio, cliente_id: null,
    proposta_id: null, hora: null, transicao_id: null, posicao: 500, clientes: null, concluida_em: null, concluida_por: null });
  let db;
  Object.defineProperty(window, '__mockDb', { configurable: true, get() { return db; }, set(v) {
    db = v;
    v.tarefas.push(T('fa1', 'Conferir a folha do mês (teste)', d(0), 'alta'), T('fa2', 'Mandar a guia do ISS (teste)', d(0), 'media'),
                   T('fa3', 'Responder o cliente atrasado (teste)', d(-3), 'media'));
    if (ZERAR) v.tarefas.forEach(t => { if (t.prazo === d(0) && ['samuel', 'ambos'].includes(String(t.responsavel).toLowerCase()) && t.status !== 'concluida') {
      t.status = 'concluida'; t.concluida_em = new Date().toISOString(); t.concluida_por = 'financeiro@macedoereis.com.br'; } });
  } });
})();
"""

# os Boletos (o 20): duas empresas inventadas na base, uma com o boleto deste mês e do mês passado; a outra sem boleto (o
# "Gerar mês" que rodasse a poria no mês)
BOLETOS = """(() => {
  const h = new Date(), mes = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
  const comp = mes(h), antes = mes(new Date(h.getFullYear(), h.getMonth() - 1, 1));
  const cob = (id, c) => ({ id, cliente_id: 'b1', competencia: c, valor: 400, vencimento: c + '-28', canal: 'whatsapp', contato_envio: '',
    destino: '', responsavel: '', observacao: null, status: 'a_emitir', itens_extras: [] });
  let db;
  Object.defineProperty(window, '__mockDb', { configurable: true, get() { return db; }, set(v) {
    db = v;
    v.clientes = [{ id: 'b1', nome_principal: 'EMPRESA DO BOLETO LTDA', documento: '11.222.333/0001-81', regime_tributario: 'SIMPLES NACIONAL' },
                  { id: 'b2', nome_principal: 'OUTRA EMPRESA LTDA', documento: '22.333.444/0001-90', regime_tributario: 'SIMPLES NACIONAL' }];
    v.cobrancas_config = ['b1', 'b2'].map(k => ({ id: 'g' + k, cliente_id: k, valor_base: 400, dia_vencimento: 10, canal: 'whatsapp', contato_envio: '', destino: '', responsavel: '', ativo: true }));
    v.cobrancas_mensais = [cob('m1', comp), cob('m0', antes)];
    v.carteira_info = []; v.revisoes_honorario = []; v.ca_vendas_lancadas = [];
  } });
  window.__mockInvoke = async () => ({ data: null, error: { message: 'fora do teste' } });
})();"""

falhas = 0
def ok(cond, msg):
    global falhas
    print(('  ✓ ' if cond else '  ✗ ') + msg)
    if not cond: falhas += 1

ERROS = []
def nova_pagina(b, erro=None, zerar=False):
    p = b.new_page(viewport={'width': 1500, 'height': 1000})
    p.on('pageerror', lambda e: ERROS.append(str(e)))
    p.add_init_script("(() => { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).startsWith('mr_tour_') ? 'ok' : g.call(this, k); }; })()")
    p.add_init_script(SEMEAR % ('true' if zerar else 'false'))
    if erro: p.add_init_script('window.__mockErroTabela = ' + erro + ';')
    p.add_init_script("""window.__eventos = []; window.addEventListener('mr:comemorar', e => window.__eventos.push(e.detail));""")
    return p

def texto(p, sel):
    el = p.query_selector(sel)
    return ' '.join((el.text_content() or '').split()) if el else ''

def conteudo(p):
    return texto(p, '#agConteudo')

def esperar_conteudo(p, trecho, timeout=6000):
    p.wait_for_function("t => (document.getElementById('agConteudo').textContent || '').includes(t)", arg=trecho, timeout=timeout)

# os dias do calendário com tarefa aberta, e o "Pela frente" (os dois vêm das tarefas lidas)
def painel(p):
    return p.evaluate("() => ({ dias: [...document.querySelectorAll('#agCalDias .tem')].map(e => e.dataset.sddia), frente: !!document.querySelector('#sdProximos') && document.querySelector('#sdProximos').offsetParent !== null })")
def lista(p, foco):
    p.click('.ag-view-btn[data-view="lista"]'); p.click(f'#agFoco [data-foco="{foco}"]'); p.wait_for_timeout(200)

def main():
    from playwright.sync_api import sync_playwright
    montar_site()
    srv, porta = servir(); base = f'http://127.0.0.1:{porta}/'
    with sync_playwright() as pw:
        b = pw.chromium.launch()

        print('1. As tarefas que não chegam')
        p = nova_pagina(b, erro="{ tarefas: 'sem rede (teste)' }")
        p.goto(base + 'agenda.html')
        esperar_conteudo(p, 'Não consegui ler a Agenda agora.')
        c = conteudo(p)
        ok(p.is_visible('.ag-falha [data-ag-tentar]'), '1. o aviso com o "Tentar de novo"')
        ok(p.get_attribute('.ag-falha', 'role') == 'alert', '1. o aviso é lido pelo leitor de tela (role="alert")')
        ok('Nada marcado' not in c and 'está feito' not in c and 'Nenhuma tarefa' not in c, f'1. nem "Nada marcado" nem "O que era de hoje está feito" ({c[:120]})')
        ok(painel(p) == {'dias': [], 'frente': False}, f'1. o calendário sem os pontos, e o painel sem o "Pela frente" ({painel(p)})')
        c = conteudo(p); p.click('.ag-view-btn[data-view="lista"]'); p.wait_for_timeout(200); c = conteudo(p)
        ok('Não consegui ler a Agenda agora.' in c and 'Nenhuma' not in c, f'1. a visão Lista diz que não conseguiu, não "Nenhuma atrasada" ({c[:100]})')
        p.click('.ag-view-btn[data-view="dia"]')
        p.wait_for_timeout(150)

        print('2. "Tentar de novo" com o banco de volta')
        p.evaluate('() => { window.__mockErroTabela = null; }')
        p.click('.ag-falha [data-ag-tentar]')
        esperar_conteudo(p, 'Conferir a folha do mês (teste)')
        c = conteudo(p)
        ok(not p.query_selector('.ag-falha'), '2. o aviso some')
        ok('Mandar a guia do ISS (teste)' in c, '2. as tarefas do dia aparecem')
        n = painel(p)
        hj = p.evaluate("() => document.querySelector('#agCalDias .hoje').dataset.sddia")
        ok(hj in n['dias'], f'2. os pontos do calendário voltam ({n})')

        print('3. A releitura que falha depois')
        p.evaluate("() => { window.__mockErroTabela = { tarefas: 'sem rede (teste)' }; window.dispatchEvent(new CustomEvent('mr:tarefas-mudaram')); }")
        esperar_conteudo(p, 'Não consegui atualizar a Agenda agora.')
        c = conteudo(p)
        ok('Conferir a folha do mês (teste)' in c and 'Mandar a guia do ISS (teste)' in c, '3. as tarefas que estavam ficam na tela')
        ok('O que está na tela pode estar desatualizado.' in c, '3. e o aviso diz que podem estar desatualizadas')
        n2 = painel(p)
        ok(n2 == n, f'3. o calendário e o "Pela frente" de antes ficam ({n2})')
        p.evaluate('() => { window.__mockErroTabela = null; }')
        p.click('.ag-falha [data-ag-tentar]')
        p.wait_for_function("() => !document.querySelector('.ag-falha')", timeout=6000)
        ok('Conferir a folha do mês (teste)' in conteudo(p), '3. com o banco de volta, o "Tentar de novo" tira o aviso')
        p.close()

        print('4. As rotinas que não chegam, com as tarefas do dia feitas')
        p = nova_pagina(b, erro="{ rotinas: 'sem rede (teste)' }", zerar=True)
        p.goto(base + 'agenda.html')
        esperar_conteudo(p, 'Não consegui ler a Agenda agora.')
        c = conteudo(p)
        ok('está feito' not in c and 'estão feitas' not in c, f'4. nada de "O que era de hoje está feito" ({c[:100]})')
        ok(not p.evaluate('() => window.__eventos.length'), '4. e a carinha não comemora')
        p.evaluate('() => { window.__mockErroTabela = null; }')
        p.click('.ag-falha [data-ag-tentar]')
        p.wait_for_function("() => !document.querySelector('.ag-falha')", timeout=6000)
        ok(not p.query_selector('.ag-falha'), '4. com as rotinas de volta, o aviso some')
        p.close()

        print('5. A busca que falha')
        p = nova_pagina(b)
        p.goto(base + 'agenda.html')
        esperar_conteudo(p, 'Conferir a folha do mês (teste)')
        p.evaluate("() => { window.__mockErroTabela = { tarefas: 'sem rede (teste)' }; }")
        p.fill('#agBusca', 'guia do ISS')
        esperar_conteudo(p, 'Não consegui buscar agora.')
        c = conteudo(p)
        ok('Nenhuma' not in c and 'nada encontrado' not in c.lower(), f'5. a busca diz que falhou, e não que nada foi encontrado ({c[:120]})')
        p.evaluate('() => { window.__mockErroTabela = null; }')
        p.click('.ag-falha [data-ag-tentar]')
        esperar_conteudo(p, 'Mandar a guia do ISS (teste)')
        ok(not p.query_selector('.ag-falha'), '5. com o banco de volta, o "Tentar de novo" busca de novo e acha')
        p.close()

        print('6. A internet que volta')
        p = nova_pagina(b, erro="{ tarefas: 'sem rede (teste)' }")
        p.goto(base + 'agenda.html')
        esperar_conteudo(p, 'Não consegui ler a Agenda agora.')
        p.evaluate("() => { window.__mockErroTabela = null; window.dispatchEvent(new Event('online')); }")
        esperar_conteudo(p, 'Conferir a folha do mês (teste)')
        ok(not p.query_selector('.ag-falha'), '6. a Agenda tenta de novo sozinha e o aviso some')
        p.close()

        print('7. O Painel central e a tela Setores')
        p = nova_pagina(b, erro="{ tarefas: 'sem rede (teste)' }")
        p.goto(base + 'index.html')
        # os cards que contam tarefas (a Agenda, o Cadastro de clientes e Setores); os outros leem outras tabelas. Cada um pinta no
        # seu tempo: espera os três saírem do ponto de "carregando"
        p.wait_for_function('''() => ['agenda.html', 'clientes/index.html', 'setores.html'].every(h => { const s = document.querySelector('a.dashboard-card[href="' + h + '"] .card-status'); return s && s.textContent.trim() !== '·'; })''', timeout=8000)
        cards = p.evaluate('''() => ['agenda.html', 'clientes/index.html', 'setores.html'].map(h => (document.querySelector('a.dashboard-card[href="' + h + '"] .card-status') || {}).textContent)''')
        ok(cards == ['—', '—', '—'], f'7. os cards do Painel que contam tarefas ficam com o traço, nunca com o "Em dia" ({cards})')
        ok(p.get_attribute('a.dashboard-card[href="setores.html"] .card-status', 'title') == 'Não consegui ler as tarefas agora.', '7. o card de Setores diz por quê, no título')
        ok(not p.query_selector('a.dashboard-card[href="setores.html"] .badge-hoje'), '7. e sem o "N hoje", que sairia pela metade')
        p.goto(base + 'setores.html')
        p.wait_for_function("() => [...document.querySelectorAll('.dashboard-card .card-status')].some(s => s.textContent.trim() === '—')", timeout=8000)
        cards = p.eval_on_selector_all('.dashboard-card .card-status', 'xs => xs.map(x => x.textContent.trim())')
        ok('Em dia' not in cards, f'7. nenhum card de Setores diz "Em dia" ({cards})')
        p.close()

        print('8. As Tarefas recorrentes')
        p = nova_pagina(b, erro="{ rotinas_modelo: 'sem rede (teste)' }")
        p.goto(base + 'dp-tarefas.html?aba=recorrentes')
        p.wait_for_function("() => (document.getElementById('rvRotinas') || {}).textContent && document.getElementById('rvRotinas').textContent.includes('Não consegui')", timeout=8000)
        t = texto(p, '#rvRotinas')
        ok('Não consegui ler as tarefas recorrentes agora.' in t and 'Nenhuma rotina ainda' not in t, f'8. o aviso, não "Nenhuma rotina ainda" ({t[:100]})')
        p.evaluate('() => { window.__mockErroTabela = null; }')
        p.click('#rvRotinas [data-rv-tentar]')
        p.wait_for_function("() => document.querySelector('#rvRotinas [data-r]')", timeout=6000)
        ok('Não consegui' not in texto(p, '#rvRotinas'), f'8. com o banco de volta, o "Tentar de novo" traz a lista ({texto(p, "#rvRotinas")[:80]})')
        p.close()

        print('9. A Transição')
        p = nova_pagina(b, erro="{ transicoes: 'sem rede (teste)' }")
        p.goto(base + 'comercial-transicao.html')
        p.wait_for_function("() => { const v = document.getElementById('listaVazia'); return v && v.style.display === 'block' && v.textContent.includes('Não consegui'); }", timeout=8000)
        t = texto(p, '#listaVazia')
        ok('Não consegui ler as transições agora.' in t and 'Nenhuma transição ainda' not in t, f'9. o aviso, não "Nenhuma transição ainda" ({t[:90]})')
        p.evaluate('() => { window.__mockErroTabela = null; }')
        p.click('#trTentar')
        p.wait_for_function("() => document.querySelector('#lista .tr-card')", timeout=6000)
        ok(p.eval_on_selector('#listaVazia', 'v => v.style.display') == 'none', '9. com o banco de volta, o "Tentar de novo" traz a lista e o aviso some')
        p.close()

        print('10. A Reforma Tributária')
        p = nova_pagina(b, erro="{ rt_casos: 'sem rede (teste)' }")
        p.goto(base + 'fiscal-reforma.html')
        p.wait_for_function("() => { const v = document.getElementById('rtVazio'); return v && !v.hidden; }", timeout=8000)
        t = texto(p, '#rtVazio')
        ok(t.startswith('Não consegui ler os casos agora.'), f'10. o aviso, não "Nenhum cliente neste filtro" ({t[:90]})')
        p.close()

        print('11. As Tarefas de um setor (a do Fiscal)')
        p = nova_pagina(b, erro="{ tarefas: 'sem rede (teste)' }")
        p.goto(base + 'fiscal-tarefas.html')
        p.wait_for_selector('#grupos .leitura-falha', timeout=8000)
        t = texto(p, '#grupos')
        ok('Não consegui ler as tarefas agora.' in t and 'Nenhuma tarefa' not in t, f'11. o aviso, não "Nenhuma tarefa ainda" ({t[:90]})')
        nums = [texto(p, '#' + i) for i in ('cAtras', 'cHoje', 'c7', 'cMes', 'cTodas')]
        ok(nums == ['–'] * 5, f'11. os números com o traço, não com zero ({nums})')
        ok(p.get_attribute('#grupos .leitura-falha', 'role') == 'alert', '11. o aviso é lido pelo leitor de tela')
        p.evaluate('() => { window.__mockErroTabela = null; }')
        p.click('#grupos [data-tentar-leitura]')
        p.wait_for_selector('#grupos details.fa-grupo', timeout=8000)
        nums = [texto(p, '#' + i) for i in ('cAtras', 'cHoje', 'c7', 'cMes', 'cTodas')]
        ok(all(x.isdigit() for x in nums) and not p.query_selector('#grupos .leitura-falha'), f'11. com o banco de volta, a lista e os números ({nums})')
        antes = texto(p, '#grupos')
        p.evaluate("() => { window.__mockErroTabela = { tarefas: 'sem rede (teste)' }; window.dispatchEvent(new CustomEvent('mr:tarefas-mudaram')); }")
        p.wait_for_selector('#grupos .leitura-falha', timeout=6000)
        t = texto(p, '#grupos')
        ok('Não consegui atualizar a lista agora.' in t and p.query_selector('#grupos details.fa-grupo') is not None, '11. a releitura que falha deixa a lista, com o aviso')
        nums2 = [texto(p, '#' + i) for i in ('cAtras', 'cHoje', 'c7', 'cMes', 'cTodas')]
        ok(nums2 == nums, f'11. e os números de antes ({nums2})')
        p.evaluate("() => { window.__mockErroTabela = null; window.dispatchEvent(new Event('online')); }")
        p.wait_for_function("() => !document.querySelector('#grupos .leitura-falha')", timeout=6000)
        ok(True, '11. a internet que volta tenta de novo sozinha e o aviso some')
        p.close()

        print('12. O Atendimento')
        p = nova_pagina(b, erro="{ atend_conversas: 'sem rede (teste)' }")
        p.goto(base + 'atendimento.html')
        p.wait_for_selector('#falha .leitura-falha', timeout=8000)
        t = texto(p, '#falha')
        ok('Não consegui ler as conversas agora.' in t, f'12. o aviso ({t[:80]})')
        nums = [texto(p, '#' + i) for i in ('nMinhas', 'nFila', 'nTodas')]
        ok(nums == ['–'] * 3, f'12. os números das abas com o traço, não "Minhas 0" ({nums})')
        ok(p.eval_on_selector('#vazio', 'v => v.hidden'), '12. e nada de "Nenhuma conversa"')
        p.evaluate('() => { window.__mockErroTabela = null; }')
        p.click('#falha [data-tentar-leitura]')
        p.wait_for_function("() => !document.querySelector('#falha .leitura-falha')", timeout=6000)
        nums = [texto(p, '#' + i) for i in ('nMinhas', 'nFila', 'nTodas')]
        ok(all(x.isdigit() for x in nums), f'12. com o banco de volta, os números ({nums})')
        p.close()

        print('13. As Admissões, as Rescisões e as aberturas de MEI')
        for tela, tabela, lugar, oque, ids in (('dp-admissoes.html', 'admissoes', '#adFalha', 'as admissões', ('fAbe', 'fRec', 'fTod')),
                                               ('dp-rescisoes.html', 'rescisoes', '#rsFalha', 'as rescisões', ('fAbe', 'fRec', 'fTod')),
                                               ('societario-mei.html', 'aberturas_mei', '#lista', 'os pedidos', ('cAfazer', 'cAberta', 'cTodos'))):
            p = nova_pagina(b, erro="{ " + tabela + ": 'sem rede (teste)' }")
            p.goto(base + tela)
            p.wait_for_selector(lugar + ' .leitura-falha', timeout=8000)
            t = texto(p, lugar)
            ok(('Não consegui ler ' + oque + ' agora.') in t and 'sem rede' not in t, f'13. {tela}: o aviso, sem o erro do banco ({t[:80]})')
            nums = [texto(p, '#' + i) for i in ids]
            ok(nums == ['–'] * 3, f'13. {tela}: os números com o traço, não com zero ({nums})')
            p.evaluate('() => { window.__mockErroTabela = null; }')
            p.click(lugar + ' [data-tentar-leitura]')
            p.wait_for_function("l => !document.querySelector(l + ' .leitura-falha')", arg=lugar, timeout=6000)
            nums = [texto(p, '#' + i) for i in ids]
            ok(all(x.isdigit() for x in nums), f'13. {tela}: com o banco de volta, os números ({nums})')
            p.close()

        print('14. Os painéis dos setores')
        p = nova_pagina(b, erro="{ tarefas: 'sem rede (teste)', precificacoes: 'sem rede (teste)' }")
        espera_selo = "h => { const s = document.querySelector('.card-status[data-mod=\"' + h + '\"]'); return s && !s.classList.contains('st-load'); }"
        for tela, sel in (('dp.html', 'dp-tarefas.html'), ('fiscal.html', 'fiscal-tarefas.html'), ('comercial.html', 'comercial-tarefas.html')):
            p.goto(base + tela)
            p.wait_for_function(espera_selo, arg=sel, timeout=8000)
            ok(texto(p, '.card-status[data-mod="' + sel + '"]') == '—', f'14. {tela}: o card das tarefas com o traço, não "0 abertas" ({texto(p, ".card-status[data-mod=\"" + sel + "\"]")})')
            ok(not p.query_selector('a[href="' + sel + '"] .badge-hoje'), f'14. {tela}: e sem o "N hoje"')
        p.wait_for_function(espera_selo, arg='comercial-precificacao.html', timeout=8000)
        ok(texto(p, '.card-status[data-mod="comercial-precificacao.html"]') == '—', '14. comercial.html: a Precificação com o traço, não "0 em aberto"')
        p.wait_for_function(espera_selo, arg='comercial-carteira.html', timeout=8000)
        cart = texto(p, '.card-status[data-mod="comercial-carteira.html"]')
        ok(cart.endswith('ativos') or cart.endswith('ativo'), f'14. comercial.html: a Carteira, que leu, segue com o número ({cart})')
        p.close()
        # 22/12/2026: o traço diz só "não consegui ler" — o cartão que não tem número (os Relatórios, o Custo do funcionário…)
        # fica com o "Acessar →" à vista, e o dos Alvarás ganhou o número
        SEM_NUMERO = {'dp.html': ('dp-relatorios.html', 'dp-custo.html'), 'fiscal.html': ('fiscal-clientes.html', 'fiscal-relatorios.html'),
                      'contabil.html': ('contabil-relatorios.html',), 'comercial.html': ('comercial-relatorios.html', 'comercial-reunioes.html'),
                      'societario.html': ('societario-relatorios.html',), 'financeiro.html': ('financeiro-relatorios.html',),
                      'irpf.html': ('irpf-declaracoes.html', 'irpf-relatorios.html')}
        p = nova_pagina(b)
        for tela, cards in SEM_NUMERO.items():
            p.goto(base + tela)
            p.wait_for_function("() => [...document.querySelectorAll('.card-status')].every(s => !s.classList.contains('st-load'))", timeout=12000)
            v = p.evaluate("""hs => hs.map(h => { const c = document.querySelector('.dashboard-card[href="' + h + '"] .dashboard-card-footer');
                return c ? [c.textContent.trim(), Number(getComputedStyle(c.querySelector('span')).opacity) > 0.5] : null; })""", list(cards))
            ok(all(x and x[0] == 'Acessar →' and x[1] for x in v), f'14. {tela}: o cartão sem número, com o "Acessar →" à vista, sem traço ({v})')
        p.close()

        ALVARAS = """(() => {
          const d = n => { const x = new Date(); x.setDate(x.getDate() + n); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); };
          const A = (id, tipo, status, venc) => ({ id, cliente_id: 'c1', tipo, orgao: null, status, vencimento: venc, numero: id });
          const TODOS = [A('v1', 'Localização', 'vigente', d(-3)), A('v2', 'Sanitário', 'em_renovacao', d(-40)), A('v3', 'Bombeiros', 'vigente', d(-9)),
                         A('v4', 'Localização', 'a_confirmar', d(-5)), A('p1', 'Localização', 'vigente', d(30)), A('p2', 'Bombeiros', 'vigente', d(5)),
                         A('l1', 'Localização', 'vigente', d(31)), A('l2', 'Localização', 'encaminhado', null)];
          const quais = '%s'.split(' ');
          let db; Object.defineProperty(window, '__mockDb', { configurable: true, get() { return db; }, set(v) { db = v; v.alvaras = TODOS.filter(a => quais.includes(a.id)); } });
        })();"""
        SELO = '.card-status[data-mod="societario-alvaras.html"]'
        for quais, quer, dia in (('v1 v2 v3 v4 p1 p2 l1 l2', '2 vencidos', False), ('v1 l1', '1 vencido', False), ('v3 v4 p1 p2 l1 l2', '1 vence em 30 dias', False),
                                 ('p2 l1 l2', 'Em dia', True)):
            p = b.new_page(viewport={'width': 1500, 'height': 1000}); p.on('pageerror', lambda e: ERROS.append(str(e)))
            p.add_init_script(ALVARAS % quais)
            p.goto(base + 'societario.html')
            p.wait_for_function(espera_selo, arg='societario-alvaras.html', timeout=8000)
            t = texto(p, SELO)
            ok(t == quer and p.evaluate("s => document.querySelector(s).classList.contains('st-clear')", SELO) == dia,
               f'14. societario.html: os Alvarás, "{quer}", sem os dos Bombeiros, o a confirmar e o encaminhado ({t})')
            p.close()
        p = nova_pagina(b, erro="{ alvaras: 'sem rede (teste)' }")
        p.goto(base + 'societario.html')
        p.wait_for_function(espera_selo, arg='societario-alvaras.html', timeout=8000)
        ok(texto(p, SELO) == '—', f'14. societario.html: sem ler os alvarás, o traço, não "Em dia" ({texto(p, SELO)})')
        p.close()

        print('15. Os números dos painéis vêm juntos')
        p = b.new_page(viewport={'width': 1500, 'height': 1000})
        p.on('pageerror', lambda e: ERROS.append(str(e)))
        p.add_init_script("(() => { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).startsWith('mr_tour_') ? 'ok' : g.call(this, k); }; })()")
        # cada consulta ao banco falso demora 150 ms; o getter anota quando cada uma saiu
        p.add_init_script("window.__saidas = []; Object.defineProperty(window, '__mockDelay', { configurable: true, get() { window.__saidas.push(performance.now()); return 150; }, set(v) {} });")
        for tela in ('fiscal.html', 'dp.html', 'comercial.html'):
            p.goto(base + tela)
            p.wait_for_function("() => [...document.querySelectorAll('.card-status')].every(s => !s.classList.contains('st-load'))", timeout=12000)
            p.wait_for_timeout(400)
            saidas = p.evaluate('() => window.__saidas.slice().sort((a, b) => a - b)')
            ondas, ini = 0, -1e9
            for x in saidas:
                if x >= ini + 135: ondas += 1; ini = x
            ok(ondas <= 5, f'15. {tela}: os números vêm em {ondas} {"ida" if ondas == 1 else "idas"} ao banco (antes, um depois do outro: o Fiscal levava 10)')
        p.close()

        print('16. A Precificação')
        p = nova_pagina(b, erro="{ precificacoes: 'sem rede (teste)' }")
        p.goto(base + 'comercial-precificacao.html')
        p.wait_for_selector('#prSeg button[data-v="props"]', timeout=8000)
        p.wait_for_function("() => !/Carregando/.test(document.getElementById('prQuestionario').textContent)", timeout=8000)
        p.click('#prSeg button[data-v="props"]')
        p.wait_for_selector('#prPropsFalha .leitura-falha', timeout=8000)
        t = texto(p, '#prPropsFalha')
        ok('Não consegui ler as propostas agora.' in t, f'16. as Propostas: o aviso ({t[:70]})')
        ok(p.evaluate("() => getComputedStyle(document.getElementById('prPropsVazio')).display") == 'none', '16. e não "Nenhuma proposta salva ainda"')
        p.evaluate('() => { window.__mockErroTabela = null; }')
        p.click('#prPropsFalha [data-tentar-leitura]')
        p.wait_for_function("() => !document.querySelector('#prPropsFalha .leitura-falha')", timeout=8000)
        n = p.locator('#prProps tr.prop').count()
        vazio = p.evaluate("() => getComputedStyle(document.getElementById('prPropsVazio')).display") != 'none'
        ok(n > 0 or vazio, f'16. com o banco de volta, a lista ({n} propostas)')
        p.close()
        p = nova_pagina(b, erro="{ precificacao_parametros: 'sem rede (teste)' }")
        p.goto(base + 'comercial-precificacao.html')
        p.wait_for_selector('#prQuestionario .leitura-falha', timeout=8000)
        t = texto(p, '#prQuestionario')
        ok('Não consegui ler o questionário e os parâmetros agora.' in t, f'16. sem os parâmetros, o aviso no lugar do questionário ({t[:60]})')
        ok(texto(p, '#prTotal') == '—', f'16. e o total com o traço, não "R$ 0" ({texto(p, "#prTotal")})')
        p.close()

        print('17. O Fator R')
        p = nova_pagina(b, erro="{ fr_empresas: 'sem rede (teste)' }")
        dialogos = []
        p.on('dialog', lambda d: (dialogos.append(d.message), d.dismiss()))
        p.goto(base + 'fator-r.html')
        p.wait_for_selector('#frFalha .leitura-falha', timeout=8000)
        t = texto(p, '#frFalha')
        ok('Não consegui ler as empresas do Fator R agora.' in t, f'17. o aviso ({t[:60]})')
        ok('Nenhuma empresa' not in texto(p, '#painelCorpo') and not p.query_selector('#painelCards .fr-card'), '17. e não os zeros dos cards nem "Nenhuma empresa cadastrada ainda"')
        ok(not dialogos, f'17. sem a janela de alerta ({dialogos[:1]})')
        p.evaluate('() => { window.__mockErroTabela = null; }')
        p.click('#frFalha [data-tentar-leitura]')
        p.wait_for_selector('#painelCards .fr-card', timeout=8000)
        ok(not p.query_selector('#frFalha .leitura-falha'), '17. com o banco de volta, os cards, e o aviso some')
        p.close()

        print('18. A Carteira de clientes')
        p = nova_pagina(b, erro="{ carteira_info: 'sem rede (teste)' }")
        dialogos = []
        p.on('dialog', lambda d: (dialogos.append(d.message), d.dismiss()))
        p.goto(base + 'comercial-carteira.html')
        p.wait_for_selector('#ctFalha .leitura-falha', timeout=8000)
        t = texto(p, '#ctFalha')
        ok('Não consegui ler a carteira agora.' in t, f'18. o aviso ({t[:60]})')
        ok(p.locator('#ctBody tr').count() == 0 and texto(p, '#ctCont') == '—', f'18. a tabela sem linhas e o número com o traço ({texto(p, "#ctCont")})')
        ok(not dialogos, f'18. sem a janela de alerta ({dialogos[:1]})')
        p.evaluate('() => { window.__mockErroTabela = null; }')
        p.click('#ctFalha [data-tentar-leitura]')
        p.wait_for_function("() => document.querySelectorAll('#ctBody tr').length > 0", timeout=8000)
        ok(not p.query_selector('#ctFalha .leitura-falha'), f'18. com o banco de volta, a carteira ({p.locator("#ctBody tr").count()} linhas), e o aviso some')
        p.close()

        print('19. As rotinas')
        p = nova_pagina(b, erro="{ rotinas: 'sem rede (teste)' }")
        p.goto(base + 'fiscal-tarefas.html')
        p.wait_for_selector('#teRotFaixa .leitura-falha', timeout=8000)
        t = texto(p, '#teRotFaixa')
        ok('Não consegui ler as rotinas agora.' in t and 'Erro ao carregar' not in t, f'19. nas Tarefas, o aviso na faixa das rotinas ({t[:60]})')
        p.wait_for_selector('#grupos details.fa-grupo', timeout=8000)
        ok(not p.query_selector('#grupos .leitura-falha'), '19. e a lista das tarefas no lugar')
        p.evaluate('() => { window.__mockErroTabela = null; }')
        p.click('#teRotFaixa [data-tentar-leitura]')
        p.wait_for_function("() => !document.querySelector('#teRotFaixa .leitura-falha')", timeout=8000)
        ok(True, '19. com o banco de volta, o aviso some')
        p.close()
        p = nova_pagina(b, erro="{ rotinas: 'sem rede (teste)' }")
        p.goto(base + 'gestao-rotinas.html')
        p.wait_for_selector('#grupos .leitura-falha', timeout=8000)
        t = texto(p, '#grupos')
        ok('Não consegui ler as rotinas agora.' in t and 'Nenhuma rotina' not in t, f'19. na tela só das rotinas, o aviso, não "Nenhuma rotina ainda" ({t[:60]})')
        p.evaluate('() => { window.__mockErroTabela = null; }')
        p.click('#grupos [data-tentar-leitura]')
        p.wait_for_function("() => !document.querySelector('#grupos .leitura-falha') && document.getElementById('grupos').textContent.trim().length > 0", timeout=8000)
        ok(True, '19. com o banco de volta, a lista das rotinas')
        p.close()

        print('20. Os Boletos')
        def pagina_boletos(erro):
            q = b.new_page(viewport={'width': 1500, 'height': 1000})
            q.on('pageerror', lambda e: ERROS.append(str(e)))
            q.add_init_script("(() => { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).startsWith('mr_tour_') ? 'ok' : g.call(this, k); }; })()")
            q.add_init_script(BOLETOS)
            if erro: q.add_init_script('window.__mockErroTabela = ' + erro + ';')
            return q
        p = pagina_boletos("{ cobrancas_mensais: 'sem rede (teste)' }")
        p.goto(base + 'financeiro-boletos.html')
        p.wait_for_selector('#boFalha .leitura-falha', timeout=8000)
        comp = p.input_value('#comp')
        t = texto(p, '#boFalha')
        ok(f'Não consegui ler os boletos de {comp[5:7]}/{comp[:4]} agora.' in t, f'20. o aviso, com o mês ({t[:70]})')
        ok(p.locator('#tbody tr').count() == 0 and not p.is_visible('#empty'), '20. sem linhas e sem o "Nenhuma cobrança nessa competência"')
        ok(texto(p, '#total') == '—' and not p.query_selector('#cards .fa-focus-card'), f'20. o total com o traço e sem os cards com zero ({texto(p, "#total")})')
        p.click('#btnGerar')
        p.wait_for_function("() => (document.getElementById('msg').textContent || '').includes('A lista do mês não abriu')", timeout=5000)
        ok(p.evaluate('() => window.__mockDb.cobrancas_mensais.length') == 2, '20. o "Gerar mês" não gera com a lista que não abriu')
        p.evaluate('() => { window.__mockErroTabela = null; }')
        p.click('#boFalha [data-tentar-leitura]')
        p.wait_for_function("() => document.querySelectorAll('#tbody tr').length > 0", timeout=8000)
        ok(not p.query_selector('#boFalha .leitura-falha') and texto(p, '#total') != '—', f'20. com o banco de volta, a grade ({p.locator("#tbody tr").count()} linha), e o aviso some')
        p.evaluate("() => { window.__mockErroTabela = { cobrancas_mensais: 'sem rede (teste)' }; }")
        p.click('#btnGerar')
        p.wait_for_function("() => (document.getElementById('msg').textContent || '').includes('Não consegui gerar o mês')", timeout=5000)
        ok(p.evaluate('() => window.__mockDb.cobrancas_mensais.length') == 2, '20. sem ler os boletos do banco, o "Gerar mês" para, e não gera com os valores da base')
        p.evaluate("() => { window.__mockErroTabela = { cobrancas_mensais: 'sem rede (teste)' }; const c = document.getElementById('comp'); const [a, m] = c.value.split('-').map(Number); const d = new Date(a, m - 2, 1); c.value = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); c.dispatchEvent(new Event('change')); }")
        p.wait_for_selector('#boFalha .leitura-falha', timeout=8000)
        ok(p.locator('#tbody tr').count() == 0 and texto(p, '#total') == '—', '20. trocando pro mês que não abre, as linhas do mês de antes saem (não ficam como se fossem dele)')
        p.close()
        p = pagina_boletos("{ clientes: 'sem rede (teste)' }")
        p.goto(base + 'financeiro-boletos.html')
        p.wait_for_selector('#boFalha .leitura-falha', timeout=8000)
        t = texto(p, '#boFalha')
        ok('Não consegui ler o cadastro e a base de cobrança agora.' in t, f'20. sem o cadastro, o aviso ({t[:70]})')
        ok('cliente removido' not in texto(p, '#tbody') and p.locator('#tbody tr').count() == 0, '20. e nunca "(cliente removido)" nas linhas')
        p.evaluate('() => { window.__mockErroTabela = null; }')
        p.click('#boFalha [data-tentar-leitura]')
        p.wait_for_function("() => (document.getElementById('tbody').textContent || '').includes('EMPRESA DO BOLETO')", timeout=8000)
        ok(not p.query_selector('#boFalha .leitura-falha'), '20. com o banco de volta, o cadastro e a grade com o nome')
        p.close()

        # 21 a 26: a tela que não lê diz que não leu, com os números com o traço (nunca zero), e o "Tentar de novo" lê
        def sem_ler(n, nome, pagina, erro, falha, frase, numeros, depois):
            q = nova_pagina(b, erro=erro)
            dialogos = []
            q.on('dialog', lambda d: (dialogos.append(d.message), d.dismiss()))
            q.goto(base + pagina)
            q.wait_for_selector(falha + ' .leitura-falha', timeout=8000)
            t = texto(q, falha)
            ok(frase in t, f'{n}. {nome}: o aviso ({t[:60]})')
            nums = [texto(q, '#' + i) for i in numeros]
            ok(all(x == '—' for x in nums), f'{n}. os números com o traço, não zero ({nums})')
            ok(not dialogos, f'{n}. sem a janela de alerta ({dialogos[:1]})')
            q.evaluate('() => { window.__mockErroTabela = null; }')
            q.click(falha + ' [data-tentar-leitura]')
            q.wait_for_function("s => !document.querySelector(s + ' .leitura-falha')", arg=falha, timeout=8000)
            nums = [texto(q, '#' + i) for i in numeros]
            ok(all(x != '—' for x in nums) and depois(q), f'{n}. com o banco de volta, o aviso some e os números voltam ({nums})')
            return q

        print('21. As Obrigações fiscais')
        q = sem_ler(21, 'Obrigações fiscais', 'fiscal-obrigacoes.html', "{ obrigacoes_fiscais: 'sem rede (teste)' }", '#obFalha',
                    'Não consegui ler as obrigações e os vínculos agora.', ['qRegras', 'qVinculos', 'qClientes'],
                    lambda q: q.eval_on_selector('#listaObr', 'el => el.textContent.trim().length > 0'))
        q.close()
        q = nova_pagina(b, erro="{ tarefas: 'sem rede (teste)' }")
        q.goto(base + 'fiscal-obrigacoes.html')
        q.wait_for_selector('#obFalha .leitura-falha', timeout=8000)
        ok(texto(q, '#qGeradas') == '—', f'21. sem as tarefas do mês, o aviso, e as geradas com o traço ({texto(q, "#qGeradas")})')
        q.close()

        print('22. Os Alvarás')
        q = sem_ler(22, 'Alvarás', 'societario-alvaras.html', "{ alvaras: 'sem rede (teste)' }", '#alFalha',
                    'Não consegui ler os alvarás agora.', ['cVenc', 'cProx', 'cVig', 'cTodos', 'cBomb'], lambda q: True)
        q.close()

        print('23. Os Certificados digitais')
        q = sem_ler(23, 'Certificados', 'societario-certificados.html', "{ certificados_digitais: 'sem rede (teste)' }", '#cdFalha',
                    'Não consegui ler os certificados agora.', ['cAvisar', 'cProx', 'cVenc', 'cEmDia', 'cTodos'], lambda q: True)
        q.close()

        print('24. Os Relatórios dos setores')
        q = sem_ler(24, 'Relatórios', 'fiscal-relatorios.html', "{ tarefas: 'sem rede (teste)' }", '#relFalha',
                    'Não consegui ler as tarefas do setor agora.', ['statTotal', 'statOk', 'statPend', 'statAtr'],
                    lambda q: 'Nada registrado' not in texto(q, '#relFalha'))
        q.close()
        # mais de mil tarefas: o relatório lê todas, em lotes (antes, parava nas mil de prazo mais recente)
        q = b.new_page(viewport={'width': 1400, 'height': 900})
        q.on('pageerror', lambda e: ERROS.append(str(e)))
        q.add_init_script("""(() => { let db; Object.defineProperty(window, '__mockDb', { configurable: true, get() { return db; }, set(v) { db = v;
          v.tarefas = Array.from({ length: 1500 }, (_, i) => ({ id: 't' + i, setor: 'fiscal', titulo: 'Tarefa ' + i, competencia: i < 1200 ? '11/2026' : '01/2025',
            prazo: i < 1200 ? '2026-12-10' : '2025-02-10', concluida_em: '2026-12-01T12:00:00Z', concluida_por: 'Thalia', cliente_id: null })); } }); })();""")
        q.goto(base + 'fiscal-relatorios.html')
        q.wait_for_function("() => document.getElementById('statTotal').textContent === '1500'", timeout=8000)
        comps = q.eval_on_selector_all('#filterCompetencia option', 'os => os.map(o => o.value)')
        ok('01/2025' in comps, f'24. com 1.500 tarefas, o relatório lê todas, com as competências antigas ({comps})')
        q.close()

        print('25. As Convenções')
        q = sem_ler(25, 'Convenções', 'dp-convencoes.html', "{ convencoes: 'sem rede (teste)' }", '#cvFalha',
                    'Não consegui ler as convenções agora.', ['cTodas', 'cVig', 'cVenc60', 'cVenc'], lambda q: True)
        q.close()

        print('26. A Reforma e a Regularização, sem os casos')
        q = nova_pagina(b, erro="{ rt_casos: 'sem rede (teste)' }")
        q.goto(base + 'fiscal-reforma.html')
        q.wait_for_function("() => (document.getElementById('rtVazio').textContent || '').includes('Não consegui ler os casos')", timeout=8000)
        nums = [texto(q, '#' + i) for i in ('fTri', 'fDec', 'fTod', 'pnPend', 'pnSim')]
        ok(all(x == '—' for x in nums) and not q.is_visible('#pnDecLeg'), f'26. na Reforma, os números com o traço, nunca "0 sem decisão" ({nums})')
        q.close()
        q = nova_pagina(b, erro="{ regularizacoes: 'sem rede (teste)' }")
        q.goto(base + 'fiscal-regularizacao.html')
        q.wait_for_function("() => (document.getElementById('rgVazio').textContent || '').includes('Não consegui ler os casos')", timeout=8000)
        nums = [texto(q, '#' + i) for i in ('fLev', 'fTod')]
        ok(all(x == '—' for x in nums) and 'R$ 0,00' not in texto(q, '#rgResumo'), f'26. na Regularização, o traço e sem "R$ 0,00 débitos levantados" ({nums})')
        q.close()
        # o caso que vem, sem os débitos dele: a lista não abre pela metade (a ficha sem débitos gravava o total do caso como zero)
        UM_CASO = """(() => { const ant = Object.getOwnPropertyDescriptor(window, '__mockDb'); let db;
          Object.defineProperty(window, '__mockDb', { configurable: true, get() { return db; }, set(v) { if (ant && ant.set) ant.set(v); db = v;
            v.regularizacoes = [{ id: 'rg1', cliente_id: 'c1', campanha: 'Teste', status: 'levantamento', total_debitos: 1234.5, entrada_prevista: null,
              prazo_final: null, data_base: null, obs_geral: null, contexto: null, proximos_passos: null }];
          } }); })();"""
        q = nova_pagina(b, erro="{ regularizacao_debitos: 'sem rede (teste)' }"); q.add_init_script(UM_CASO)
        q.goto(base + 'fiscal-regularizacao.html')
        q.wait_for_function("() => (document.getElementById('rgVazio').textContent || '').includes('Não consegui ler os casos')", timeout=8000)
        ok(not q.query_selector('#rgLista [data-id], #rgLista tr[data-id]'), '26. sem os débitos, o caso não abre pela metade (a lista espera a leitura inteira)')
        q.close()

        print('27. Mais de mil tarefas')
        # 1.200 tarefas abertas do DP pra hoje, do Samuel, além das do mock: o banco falso, como o de verdade, entrega no
        # máximo mil por leitura (antes, a Agenda, as Tarefas do setor e o card de Setores paravam nas mil primeiras)
        MUITAS = """(() => { const ant = Object.getOwnPropertyDescriptor(window, '__mockDb'); let db;
          Object.defineProperty(window, '__mockDb', { configurable: true, get() { return db; }, set(v) { if (ant && ant.set) ant.set(v); db = v;
            const x = new Date(), h = x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0');
            for (let i = 0; i < 1200; i++) v.tarefas.push({ id: 'mm' + i, titulo: 'Tarefa em massa ' + i, setor: 'dp', responsavel: 'Samuel', prazo: h,
              status: 'pendente', prioridade: 'media', cliente_id: null, proposta_id: null, hora: null, transicao_id: null, posicao: 500, clientes: null,
              concluida_em: null, concluida_por: null, obrigacao_id: null, origem: null });
          } }); })();"""
        num = lambda t: int(''.join(c for c in t if c.isdigit()) or 0)
        q = nova_pagina(b); q.add_init_script(MUITAS)
        q.goto(base + 'agenda.html')
        q.wait_for_selector('#agResto [data-taskid]', timeout=15000)
        n = q.evaluate("() => new Set([...document.querySelectorAll('#agConteudo [data-taskid]')].map(e => e.dataset.taskid)).size")
        ok(n >= 1202, f'27. o dia da Agenda mostra todas as que vencem hoje, não as mil primeiras ({n})')
        lista(q, 'hoje'); q.wait_for_selector('.ag-lote-ck[data-lote]', timeout=15000)
        n = q.evaluate("() => new Set([...document.querySelectorAll('.ag-lote-ck[data-lote]')].map(e => e.dataset.lote)).size")
        ok(n >= 1202, f'27. e a visão Lista também ({n})')
        q.close()
        q = nova_pagina(b); q.add_init_script(MUITAS)
        q.goto(base + 'dp-tarefas.html')
        q.wait_for_function("() => /^[0-9]+$/.test((document.getElementById('cHoje') || {}).textContent || '')", timeout=15000)
        n = num(texto(q, '#cHoje'))
        ok(n >= 1200, f'27. as Tarefas do DP contam todas as de hoje ({n})')
        q.close()
        q = nova_pagina(b); q.add_init_script(MUITAS)
        q.goto(base + 'index.html')
        q.wait_for_function("() => /abert/.test(document.querySelector('a.dashboard-card[href=\"setores.html\"] .card-status')?.textContent || '')", timeout=15000)
        t = texto(q, 'a.dashboard-card[href="setores.html"] .card-status')
        ok(num(t) >= 1200, f'27. o card de Setores no Painel conta todas as abertas ({t})')
        q.close()

        print('28. A Escala 6x1')
        q = nova_pagina(b, erro="{ dominio_mensal: 'sem rede (teste)' }")
        q.goto(base + 'dp-jornada.html')
        q.wait_for_selector('#lista .leitura-falha', timeout=8000)
        t = texto(q, '#lista')
        ok('Não consegui ler as empresas e as jornadas agora.' in t and 'sem rede' not in t, f'28. o aviso, e não a mensagem do banco ({t[:70]})')
        nums = [texto(q, '#focos [data-foco="' + f + '"] .fc-num') for f in ('seis', 'horas', 'todas')]
        ok(all(x == '—' for x in nums), f'28. os números com o traço ({nums})')
        q.evaluate('() => { window.__mockErroTabela = null; }')
        q.click('#lista [data-tentar-leitura]')
        q.wait_for_function("() => !document.querySelector('#lista .leitura-falha')", timeout=8000)
        ok(texto(q, '#focos [data-foco="todas"] .fc-num').isdigit(), '28. com o banco de volta, a lista e os números')
        q.close()

        # 29 a 34: o aviso com o "Tentar de novo" (sem janela de alerta), e, com o banco de volta, a tela
        def avisa(n, nome, pagina, erro, onde, frase, antes=None, depois=None):
            q = nova_pagina(b, erro=erro)
            dialogos = []
            q.on('dialog', lambda d: (dialogos.append(d.message), d.dismiss()))
            q.goto(base + pagina)
            q.wait_for_selector(onde + ' .leitura-falha', timeout=8000)
            t = texto(q, onde)
            ok(frase in t and 'sem rede' not in t, f'{n}. {nome}: o aviso, e não a mensagem do banco ({t[:70]})')
            ok(not dialogos, f'{n}. sem a janela de alerta ({dialogos[:1]})')
            if antes: antes(q)
            q.evaluate('() => { window.__mockErroTabela = null; }')
            q.click(onde + ' [data-tentar-leitura]')
            q.wait_for_function("s => !document.querySelector(s + ' .leitura-falha')", arg=onde, timeout=8000)
            ok(depois(q) if depois else True, f'{n}. com o banco de volta, o aviso some e a tela aparece')
            q.close()

        # nestas duas, as de fora da carteira vêm recolhidas atrás do "Mostrar" (23/12/2026)
        def lista_aparece(q):
            if q.locator('#tbody [data-fora]').count(): q.click('#tbody [data-fora]')
            return q.locator('#tbody tr.is-clickable').count() > 0

        print('29. A Base mestre')
        def base_antes(q):
            q.fill('#searchInput', 'empresa')
            q.wait_for_timeout(150)
            t = texto(q, '#tbody')
            ok('Nenhum cliente cadastrado' not in t and 'Não consegui ler os clientes agora.' in t, f'29. a busca digitada não diz "Nenhum cliente cadastrado" ({t[:60]})')
            q.fill('#searchInput', '')
        avisa(29, 'Base mestre', 'clientes/index.html', "{ clientes: 'sem rede (teste)' }", '#tbody', 'Não consegui ler os clientes agora.',
              base_antes, lista_aparece)

        print('30. Os clientes da Análise fiscal')
        avisa(30, 'Análise fiscal', 'fiscal-clientes.html', "{ fiscal_analises: 'sem rede (teste)' }", '#tbody',
              'Não consegui ler os clientes e as análises agora.', None, lista_aparece)

        print('31. A Gestão')
        def gestao_antes(q):
            q.click('.fa-tab[data-modo="tarefa"]')
            q.wait_for_timeout(150)
            t = texto(q, '#lista')
            ok('Sem tarefas' not in t and 'Não consegui ler' in t, f'31. trocar de aba não diz "Sem tarefas" ({t[:60]})')
            q.click('.fa-tab[data-modo="pauta"]')
        avisa(31, 'Gestão', 'gestao.html', "{ tarefas: 'sem rede (teste)' }", '#lista', 'Não consegui ler as pautas e as tarefas agora.', gestao_antes,
              lambda q: 'Não consegui' not in texto(q, '#lista'))

        print('32. As declarações do IRPF')
        def irpf_antes(q):
            q.click('#btnGerar')
            q.wait_for_timeout(200)
            ok('A lista do ano não abriu' in texto(q, '#msg'), f'32. o "Gerar ano" espera a lista ({texto(q, "#msg")[:60]})')
            ok(not q.evaluate("() => (window.__mockDb.irpf_declaracoes || []).length"), '32. e não grava nada')
        avisa(32, 'IRPF', 'irpf-declaracoes.html', "{ irpf_declaracoes: 'sem rede (teste)' }", '#irFalha', 'Não consegui ler os clientes de', irpf_antes,
              lambda q: q.is_visible('#empty') and texto(q, '#cards') != '')

        print('33. Os Faturáveis')
        def fat_antes(q):
            nums = [texto(q, '#' + i) for i in ('nAf', 'nNb', 'nLa', 'nDe', 'nTo')]
            ok(all(x == '—' for x in nums), f'33. os números do funil com o traço, não zero ({nums})')
            ok(not q.is_visible('#empty'), '33. e não "A fila está vazia"')
        avisa(33, 'Faturáveis', 'financeiro-faturaveis.html', "{ faturaveis: 'sem rede (teste)' }", '#ftFalha', 'Não consegui ler a fila dos faturáveis agora.', fat_antes,
              lambda q: texto(q, '#nTo').isdigit())

        print('34. O DRE do cliente')
        avisa(34, 'DRE do cliente', 'contabil-dre.html', "{ clientes: 'sem rede (teste)' }", '#drFalha', 'Não consegui ler os clientes agora.', None,
              lambda q: q.locator('#selCliente option').count() > 1)

        print('35. As empresas que o Fator R acompanha')
        avisa(35, 'Fator R, as acompanhadas', 'fator-r.html', "{ clientes: 'sem rede (teste)' }", '#frMonitor',
              'Não consegui ler as empresas acompanhadas pelo sistema agora.', None,
              lambda q: 'Não consegui' not in texto(q, '#frMonitor') and 'Carregando' not in texto(q, '#frMonitor'))

        print('36. A ficha da empresa')
        def ficha_antes(q):
            ok(not q.is_visible('#formArea'), '36. a ficha não abre pela metade (os setores desmarcados)')
            ok('não encontrado' not in texto(q, '#loader'), '36. e não diz "Cliente não encontrado"')
        avisa(36, 'ficha da empresa', 'clientes/editar.html?id=c1', "{ servicos_contratados: 'sem rede (teste)' }", '#loader',
              'Não consegui ler a ficha da empresa agora.', ficha_antes, lambda q: q.is_visible('#formArea'))

        print('37. Os Recibos dos frios')
        avisa(37, 'Recibos dos frios', 'dp-folha.html', "{ carteira_info: 'sem rede (teste)' }", '#fpFalha',
              'Não consegui ler as empresas agora.', None, lambda q: texto(q, '#fpFalha') == '')

        print('38. O Comparativo tributário')
        avisa(38, 'Comparativo tributário', 'fiscal-comparativo.html', "{ carteira_info: 'sem rede (teste)' }", '#ctFalha',
              'Não consegui ler as empresas agora.', None, lambda q: texto(q, '#ctFalha') == '')

        print('39. A Análise fiscal de uma empresa')
        def analise_antes(q):
            ok('ainda não tem análise' not in texto(q, '#resultado'), '39. não diz que a empresa ainda não tem análise')
            ok(q.is_disabled('#btnGerar'), '39. e o Gerar espera a leitura (não chama a IA sem saber)')
        avisa(39, 'Análise fiscal', 'fiscal-analise.html?id=c1', "{ fiscal_analises: 'sem rede (teste)' }", '#resultado',
              'Não consegui ler a análise desta empresa agora.', analise_antes,
              lambda q: 'Não consegui' not in texto(q, '#resultado') and not q.is_disabled('#btnGerar'))

        print('40. A sala de guerra da Transição')
        def transicao_antes(q):
            ok(not q.is_visible('#painelDetalhe'), '40. a sala de guerra não abre pela metade')
        avisa(40, 'sala de guerra da Transição', 'comercial-transicao.html?transicao=tx1', "{ tarefas: 'sem rede (teste)' }", '#trDetFalha',
              'Não consegui ler a transição agora.', transicao_antes, lambda q: q.is_visible('#painelDetalhe'))

        print('41. O Controle das contabilidades')
        def contabil_antes(q):
            ok(q.locator('#focos .fa-focus-card').count() == 0, '41. sem os números dos focos (não zero)')
        avisa(41, 'Controle das contabilidades', 'contabil-controle.html', "{ contabil_meses: 'sem rede (teste)' }", '#gradeWrap',
              'Não consegui ler as contabilidades agora.', contabil_antes, lambda q: q.locator('#focos .fa-focus-card').count() > 0)

        print('42. As NFS-e tomadas')
        def nfse_antes(q):
            todos = q.eval_on_selector_all('#focos .fc-num', 'els => els.map(e => e.textContent.trim())')
            ok(todos and all(x == '—' for x in todos), f'42. os números com o traço, não zero ({todos})')
            q.fill('#busca', 'empresa')
            q.wait_for_timeout(150)
            t = texto(q, '#lista')
            ok('Nada com essa busca' not in t and 'Não consegui ler' in t, f'42. a busca digitada não diz "Nada com essa busca" ({t[:60]})')
            q.fill('#busca', '')
        avisa(42, 'NFS-e tomadas', 'fiscal-nfse-tomadas.html?competencia=2026-11', "{ nf_documentos: 'sem rede (teste)' }", '#lista',
              'Não consegui ler as notas de novembro de 2026 agora.', nfse_antes,
              lambda q: all(x != '—' for x in q.eval_on_selector_all('#focos .fc-num', 'els => els.map(e => e.textContent.trim())')))

        focos_da = lambda q: q.locator('#focos .fa-focus-card').count()
        print('43. O 13º salário')
        avisa(43, '13º salário', 'dp-decimo-terceiro.html', "{ tarefas: 'sem rede (teste)' }", '#lista', 'Não consegui ler o 13º de',
              lambda q: ok(focos_da(q) == 0 and not q.is_visible('#guia'), '43. sem os números e o guia'), lambda q: focos_da(q) > 0)

        print('44. As Férias')
        avisa(44, 'Férias', 'dp-ferias.html', "{ carteira_info: 'sem rede (teste)' }", '#lista', 'Não consegui ler as férias agora.',
              lambda q: ok(focos_da(q) == 0, '44. sem os números'), lambda q: focos_da(q) > 0)

        print('45. A Conferência SEDIF/DeSTDA')
        abas_ds = lambda q: q.eval_on_selector_all('#abas .fc-num', 'els => els.map(e => e.textContent.trim())')
        avisa(45, 'Conferência SEDIF/DeSTDA', 'fiscal-destda.html', "{ destda_regras_st: 'sem rede (teste)' }", '#lista',
              'Não consegui ler as empresas da conferência agora.',
              lambda q: ok(all(x == '—' for x in abas_ds(q)), f'45. os números das abas com o traço ({abas_ds(q)})'),
              lambda q: 'Não consegui' not in texto(q, '#lista'))

        print('46. As Notícias')
        avisa(46, 'Notícias', 'noticias.html', "{ noticias: 'sem rede (teste)' }", '#fdLista', 'Não consegui ler as notícias agora.', None,
              lambda q: 'Não consegui' not in texto(q, '#fdLista'))

        print('47. As Consultorias')
        avisa(47, 'Consultorias', 'comercial-consultorias.html', "{ consultorias: 'sem rede (teste)' }", '#lista',
              'Não consegui ler as consultorias agora.', None, lambda q: 'Não consegui' not in texto(q, '#lista'))

        print('48. Os Relatórios Vivos')
        def vivos_antes(q):
            q.evaluate("() => { location.hash = 'dre'; }")
            q.wait_for_timeout(250)
            ok('hidden' in (q.get_attribute('#vistaRelatorio', 'class') or ''), '48. o #dre não abre o relatório zerado sem o espelho')
        avisa(48, 'Relatórios Vivos', 'relatorios-vivos.html', "{ vw_ca_inadimplencia_mensal: 'sem rede (teste)' }", '#espelhoFalha',
              'Não consegui ler o espelho do Conta Azul agora.', vivos_antes,
              lambda q: 'hidden' not in (q.get_attribute('#vistaRelatorio', 'class') or ''))
        b.close()
    srv.shutdown()

    print('JavaScript')
    ok(not ERROS, f'nenhum erro de JavaScript ({ERROS[:3]})')
    print('Tudo certo.' if not falhas else f'{falhas} checagem(ns) falharam.')
    sys.exit(1 if falhas else 0)

if __name__ == '__main__':
    main()
