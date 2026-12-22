"""A tela vazia (20/12/2026, assets/js/vazio.js): a lista sem nada diz por quê e o que fazer, com o botão. As frases têm
teste próprio (tests/vazio.test.mjs); aqui, as telas: as Tarefas de cada setor (o motor único, tarefas-engine.js) e a
Agenda (o dia, as listas de todas as datas e a busca). Sem login e sem banco: o mock do conferir.py, com o relógio parado
numa sexta-feira (18/12/2026, 15h).

    python tests/harness/vazio.py

Confere:
  1. as Tarefas do Fiscal (a Thalia): "Nenhuma atrasada" no verde de feito, com o "Ver as de hoje", que abre a lista de
     hoje; o responsável Samuel hoje: o filtro dito, o "Ver o mês" e o "Limpar os filtros", que volta a todos; a busca
     sem nada hoje com resultado no mês: o "Buscar em todas"; a busca sem nada em lugar nenhum: o "Limpar a busca", que
     esvazia o campo e põe o cursor nele; só as concluídas: o "Limpar os filtros" volta pro "A fazer";
  2. o IRPF, com tudo concluído: "Não há nenhuma tarefa aberta." sem botão, e "Tudo concluído" em Todas;
  3. o Comercial, sem tarefa nenhuma: o título e a dica da tela, e o "Nova tarefa", que abre o formulário;
  4. a Agenda da Vitória, com o dia livre: "Nada marcado pra hoje" no champanhe, o "Ver segunda-feira" (o próximo dia
     útil), que abre a segunda, e o "Nova tarefa", que abre o formulário; as atrasadas dela: "Nenhuma atrasada sua", com o
     "Voltar ao dia";
  5. a Agenda da Adaini com o filtro no Fiscal: "Nada no setor Fiscal hoje", "Há 1 tarefa noutro setor hoje." e o "Ver
     todos os setores", que tira o filtro (e grava) e mostra a tarefa dela;
  6. a Agenda do Samuel com o filtro na Thalia, nas atrasadas: o filtro dito e o "Limpar os filtros";
  7. a busca da Agenda com tudo escondido pelo filtro: o "Buscar sem os filtros" mostra tudo só nesta busca (os filtros
     gravados ficam como estão, e a busca seguinte filtra de novo);
  8. as cores leem nos dois temas (o título, o texto e o ícone sobre o fundo), e no celular nada passa da tela;
e nenhum erro de JavaScript. Termina com código 1 se alguma checagem falhar.
Pré-requisito: pip install playwright e python -m playwright install chromium
"""
import sys, re, pathlib
sys.dont_write_bytecode = True
try: sys.stdout.reconfigure(encoding='utf-8')
except Exception: pass
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from conferir import montar_site, servir

SAMUEL, THALIA, ADAINI, VITORIA = 'financeiro@macedoereis.com.br', 'fiscal@macedoereis.com.br', 'contabil@macedoereis.com.br', 'rh@macedoereis.com.br'
SEXTA = '2026-12-18T15:00:00'
TOUR = "(() => { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).startsWith('mr_tour_') ? 'ok' : g.call(this, k); }; })()"

falhas = 0
def ok(cond, msg):
    global falhas
    print(('  ✓ ' if cond else '  ✗ ') + msg)
    if not cond: falhas += 1

# o que a tela vazia mostra: o tipo, o título, o texto, os botões (rótulo e ação) e qual é o principal
VAZIO = """(sel) => {
  const v = document.querySelector((sel || '') + ' .vazio-caixa');
  if (!v) return null;
  const t = s => { const e = v.querySelector(s); return e ? e.textContent.replace(/\\s+/g, ' ').trim() : ''; };
  const bs = [...v.querySelectorAll('[data-vazio]')];
  return { tipo: v.dataset.tipo, titulo: t('.vazio-t'), texto: t('.vazio-d'), botoes: bs.map(b => b.textContent.trim()),
    acoes: bs.map(b => b.dataset.vazio), principal: (bs.find(b => b.classList.contains('btn-primary')) || {}).textContent || null,
    h3: !!v.querySelector('h3.vazio-t'), ic: !!v.querySelector('.vazio-ic[aria-hidden="true"] svg') };
}"""
# o contraste de verdade: a cor sobre o fundo que fica atrás dela (as camadas com transparência, até o body)
CORES = """(sel) => {
  const ler = c => { const n = (c.match(/-?[\\d.]+(?:e-?\\d+)?/g) || [0, 0, 0, 0]).map(Number), k = /^color\\(/.test(c) ? 1 : 255;
    return { r: n[0] / k, g: n[1] / k, b: n[2] / k, a: n[3] == null ? 1 : n[3] }; };
  const sobre = (f, b) => ({ r: f.r * f.a + b.r * (1 - f.a), g: f.g * f.a + b.g * (1 - f.a), b: f.b * f.a + b.b * (1 - f.a), a: 1 });
  const lum = c => { const [r, g, b] = [c.r, c.g, c.b].map(x => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const ct = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  const fundoDe = el => { const camadas = []; for (let e = el; e; e = e.parentElement) camadas.push(ler(getComputedStyle(e).backgroundColor));
    return camadas.reverse().reduce((b, f) => sobre(f, b), { r: 0, g: 0, b: 0, a: 1 }); };
  const v = document.querySelector((sel || '') + ' .vazio-caixa'), ic = v.querySelector('.vazio-ic');
  const fundo = fundoDe(v);
  return { tema: document.documentElement.dataset.theme || 'dark', tipo: v.dataset.tipo,
    titulo: ct(ler(getComputedStyle(v.querySelector('.vazio-t')).color), fundo),
    texto: v.querySelector('.vazio-d') ? ct(ler(getComputedStyle(v.querySelector('.vazio-d')).color), fundo) : 99,
    icone: ct(ler(getComputedStyle(ic).color), fundoDe(ic)) };
}"""

def main():
    from playwright.sync_api import sync_playwright
    montar_site()
    srv, porta = servir(); base = f'http://127.0.0.1:{porta}/'
    erros = []
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        def pagina(email, largura=1440, altura=1000):
            p = b.new_page(viewport={'width': largura, 'height': altura})
            p.clock.set_fixed_time(SEXTA)
            p.add_init_script(TOUR)
            p.add_init_script("window.__mockEmail = '%s'" % email)
            p.on('pageerror', lambda e: erros.append(str(e)))
            return p
        def vazio(p, sel='', espera=True):
            if espera: p.wait_for_selector((sel + ' ' if sel else '') + '.vazio-caixa', timeout=8000)
            return p.evaluate(VAZIO, sel)
        def foco(p):
            return p.evaluate("() => { const e = document.activeElement; return e ? (e.id || e.dataset.periodo || e.dataset.foco || e.tagName) : null; }")
        def tarefas(p, pagina_):
            p.goto(base + pagina_)
            p.wait_for_function("() => document.getElementById('grupos') && !document.getElementById('grupos').textContent.includes('Carregando')", timeout=10000)
            p.wait_for_timeout(200)

        print('1. As Tarefas do Fiscal')
        p = pagina(THALIA)
        tarefas(p, 'fiscal-tarefas.html')
        ok(p.locator('#grupos details.fa-grupo').count() > 0 and p.locator('#grupos .vazio-caixa').count() == 0, 'o mês com tarefas: os grupos, sem a tela vazia')
        p.click('.fa-focus-card[data-periodo="atrasadas"]')
        v = vazio(p, '#grupos')
        ok(v and v['tipo'] == 'feito' and v['titulo'] == 'Nenhuma atrasada' and v['texto'] == 'Tudo o que venceu está feito.', f'nenhuma atrasada, no verde de feito ({v})')
        ok(v and v['botoes'] == ['Ver as de hoje'] and v['principal'] == 'Ver as de hoje' and v['h3'] and v['ic'], f'o botão leva às de hoje ({v and v["botoes"]})')
        p.click('#grupos [data-vazio="periodo:hoje"]')
        ok(p.get_attribute('.fa-focus-card[data-periodo="hoje"]', 'aria-pressed') == 'true' and p.locator('#grupos details.fa-grupo').count() > 0 and foco(p) == 'hoje',
           'abre a lista de hoje, com o foco no cartão dela')
        p.select_option('#filterResp', 'Samuel')
        v = vazio(p, '#grupos')
        ok(v and v['tipo'] == 'filtro' and v['titulo'] == 'Nada aberto vence hoje' and v['texto'] == 'Com o responsável Samuel.', f'o Samuel hoje: o filtro dito ({v})')
        ok(v and v['botoes'] == ['Ver o mês', 'Limpar os filtros'] and v['principal'] == 'Ver o mês', f'o mês (onde estão as dele) e o limpar ({v and v["botoes"]})')
        p.click('#grupos [data-vazio="limpar-filtros"]')
        ok(p.input_value('#filterResp') == '' and p.locator('#grupos details.fa-grupo').count() > 0 and foco(p) == 'filterResp', 'o "Limpar os filtros" volta a todos, com o foco no responsável')
        p.fill('#searchInput', 'RECADASTRAMENTO')
        v = vazio(p, '#grupos')
        ok(v and v['tipo'] == 'busca' and v['titulo'] == 'Nada com "RECADASTRAMENTO"' and v['texto'] == 'A busca olha só o que vence hoje.', f'a busca sem nada hoje ({v})')
        ok(v and v['botoes'] == ['Buscar em todas', 'Limpar a busca'] and v['principal'] == 'Buscar em todas', f'com resultado noutro período, o "Buscar em todas" primeiro ({v and v["botoes"]})')
        p.click('#grupos [data-vazio="periodo:todas"]')
        nomes = p.eval_on_selector_all('#grupos .fa-grupo-nome', 'els => els.map(e => e.textContent)')
        ok(p.get_attribute('.fa-focus-card[data-periodo="todas"]', 'aria-pressed') == 'true' and nomes and all('RECADASTRAMENTO' in n for n in nomes) and p.input_value('#searchInput') == 'RECADASTRAMENTO',
           f'busca em todas, com o mesmo termo ({nomes})')
        p.fill('#searchInput', 'zzz inexistente')
        v = vazio(p, '#grupos')
        ok(v and v['titulo'] == 'Nada com "zzz inexistente"' and v['texto'] == 'A busca olha o título, a empresa e o responsável.' and v['botoes'] == ['Limpar a busca'], f'a busca sem nada em lugar nenhum ({v})')
        p.click('#grupos [data-vazio="limpar-busca"]')
        ok(p.input_value('#searchInput') == '' and foco(p) == 'searchInput' and p.locator('#grupos details.fa-grupo').count() > 0, 'o "Limpar a busca" esvazia o campo e põe o cursor nele')
        p.click('.fa-focus-card[data-periodo="hoje"]')
        p.select_option('#filterStatus', 'concluida')
        v = vazio(p, '#grupos')
        ok(v and v['titulo'] == 'Nada que vence hoje foi concluído' and v['texto'] == 'Com só as concluídas.' and v['botoes'] == ['Limpar os filtros'], f'só as concluídas, sem nada ({v})')
        p.click('#grupos [data-vazio="limpar-filtros"]')
        ok(p.input_value('#filterStatus') == 'afazer' and foco(p) == 'filterStatus' and p.locator('#grupos details.fa-grupo').count() > 0, 'o "Limpar os filtros" volta pro "A fazer"')
        p.close()

        print('2. O IRPF, com tudo concluído')
        p = pagina(SAMUEL)
        tarefas(p, 'irpf-tarefas.html')
        v = vazio(p, '#grupos')
        ok(v and v['tipo'] == 'feito' and v['titulo'] == 'Nada aberto neste mês' and v['texto'] == 'Não há nenhuma tarefa aberta.' and v['botoes'] == [], f'nada aberto em lugar nenhum, sem botão ({v})')
        p.click('.fa-focus-card[data-periodo="todas"]')
        v = vazio(p, '#grupos')
        ok(v and v['titulo'] == 'Tudo concluído' and v['tipo'] == 'feito', f'em Todas, "Tudo concluído" ({v and v["titulo"]})')
        p.close()

        print('3. O Comercial, sem tarefa nenhuma')
        p = pagina(SAMUEL)
        tarefas(p, 'comercial-tarefas.html')
        v = vazio(p, '#grupos')
        ok(v and v['titulo'] == 'Nenhuma tarefa ainda' and v['texto'] == 'Crie uma tarefa avulsa ou gere as recorrentes do mês.' and v['botoes'] == ['Nova tarefa'], f'o título e a dica da tela, e o botão ({v})')
        p.click('#grupos [data-vazio="nova"]')
        p.wait_for_selector('#ntTitulo', state='visible', timeout=5000)
        ok(True, 'o "Nova tarefa" abre o formulário')
        p.close()

        print('4. A Agenda da Vitória, com o dia livre')
        p = pagina(VITORIA)
        p.goto(base + 'agenda.html')
        v = vazio(p, '#agConteudo')
        ok(v and v['tipo'] == 'livre' and v['titulo'] == 'Nada marcado pra hoje' and v['texto'] == 'Dia livre pra adiantar a semana.', f'o dia livre, no champanhe ({v})')
        ok(v and v['botoes'] == ['Ver segunda-feira', 'Nova tarefa'] and v['principal'] == 'Ver segunda-feira', f'o próximo dia útil (sexta → segunda) e a Nova tarefa ({v and v["botoes"]})')
        p.click('#agConteudo [data-vazio="proximo"]')
        p.wait_for_function("() => document.querySelector('#agSemana .ag-wk.sel')?.dataset.sddia === '2026-12-21'", timeout=8000)
        v = vazio(p, '#agConteudo')
        ok(v and v['tipo'] == 'vazio' and v['titulo'] == 'Nada marcado neste dia' and v['botoes'] == ['Ver terça-feira', 'Nova tarefa'], f'abre a segunda, que também está livre ({v})')
        p.click('#agConteudo [data-vazio="nova"]')
        p.wait_for_selector('#ntTitulo', state='visible', timeout=5000)
        ok(True, 'o "Nova tarefa" abre o formulário')
        p.goto(base + 'agenda.html'); vazio(p, '#agConteudo')
        ok(p.is_hidden('#agFoco [data-foco="atrasadas"]') and p.is_hidden('#agFoco [data-foco="hoje"]') and p.is_visible('#agFoco [data-foco="mes"]'),
           'sem nenhuma atrasada e sem nada vencendo hoje, as duas listas não aparecem no alto')
        # a que esvazia com a lista aberta: a última atrasada concluída por outra pessoa (o evento do assistente relê)
        p.evaluate("""() => { window.__mockDb.tarefas.push({ id: 'vzA', titulo: 'Conferir o ponto (teste)', setor: 'dp', responsavel: 'Vitória', prazo: '2026-12-10', status: 'pendente', prioridade: 'media',
          cliente_id: null, clientes: null, proposta_id: null, hora: null, transicao_id: null, posicao: 10, concluida_em: null, concluida_por: null });
          window.dispatchEvent(new CustomEvent('mr:tarefas-mudaram')); }""")
        p.wait_for_selector('#agFoco [data-foco="atrasadas"]', timeout=6000)
        p.click('#agFoco [data-foco="atrasadas"]')
        p.wait_for_selector('#agConteudo [data-bstask="vzA"]', timeout=6000)
        p.evaluate("""() => { const t = window.__mockDb.tarefas.find(x => x.id === 'vzA'); t.status = 'concluida'; t.concluida_em = new Date().toISOString(); t.concluida_por = 'rh@macedoereis.com.br';
          window.dispatchEvent(new CustomEvent('mr:tarefas-mudaram')); }""")
        p.wait_for_function("() => document.querySelector('#agConteudo .vazio-caixa')?.textContent.includes('atrasada')", timeout=6000)
        v = vazio(p, '#agConteudo')
        ok(v and v['tipo'] == 'feito' and v['titulo'] == 'Nenhuma atrasada sua' and v['texto'] == 'Tudo o que venceu está feito.' and v['botoes'] == ['Voltar ao dia'], f'as atrasadas dela ({v})')
        p.click('#agConteudo [data-vazio="voltar-ao-dia"]')
        v = vazio(p, '#agConteudo')
        ok(v and v['tipo'] == 'livre' and p.is_hidden('#agFoco [data-foco="atrasadas"]'), 'o "Voltar ao dia" volta ao dia livre, e a lista em zero sai do alto')
        p.close()

        print('5. A Agenda da Adaini, com o filtro no Fiscal')
        p = pagina(ADAINI)
        p.goto(base + 'agenda.html')
        p.wait_for_selector('#agConteudo .ag-foco, #agConteudo .ag-sec, #agConteudo .vazio-caixa', timeout=8000)
        p.select_option('#fSetor', 'fiscal')
        v = vazio(p, '#agConteudo')
        ok(v and v['tipo'] == 'filtro' and v['titulo'] == 'Nada no setor Fiscal hoje' and v['texto'] == 'Há 1 tarefa noutro setor hoje.', f'o filtro escondendo a tarefa dela ({v})')
        ok(v and v['botoes'] == ['Ver todos os setores', 'Ver segunda-feira', 'Nova tarefa'] and v['principal'] == 'Ver todos os setores', f'o "Ver todos os setores" primeiro ({v and v["botoes"]})')
        p.click('#agConteudo [data-vazio="todos-setores"]')
        p.wait_for_function("() => !document.querySelector('#agConteudo .vazio-caixa') && document.getElementById('agConteudo').textContent.includes('Balancete do trimestre')", timeout=6000)
        salvo = p.evaluate("() => JSON.parse(localStorage.getItem('ag_filtros::contabil@macedoereis.com.br') || '{}')")
        ok(p.input_value('#fSetor') == '' and salvo.get('setor') == '' and salvo.get('resp') == 'Adaini' and foco(p) == 'fSetor', f'tira o filtro de setor (e grava), fica o dela; mostra a tarefa dela ({salvo})')
        p.close()

        print('6. A Agenda do Samuel, com o filtro na Thalia')
        p = pagina(SAMUEL)
        p.goto(base + 'agenda.html')
        p.wait_for_selector('#agConteudo .ag-sec, #agConteudo .vazio-caixa, #agConteudo .ag-zerado', timeout=8000)
        p.select_option('#fResp', '')   # as dele não têm nenhuma: a lista (que em zero não aparece) abre com as de todos
        p.click('#agFoco [data-foco="atrasadas"]')
        p.wait_for_selector('#agConteudo [data-bstask]', timeout=6000)
        p.select_option('#fResp', 'Thalia')
        v = vazio(p, '#agConteudo')
        ok(v and v['tipo'] == 'filtro' and v['titulo'] == 'Nenhuma atrasada' and v['texto'] == 'Com o responsável Thalia.', f'as atrasadas da Thalia: o filtro dito ({v})')
        ok(v and v['botoes'] == ['Limpar os filtros', 'Voltar ao dia'] and v['principal'] == 'Limpar os filtros', f'o limpar primeiro ({v and v["botoes"]})')
        p.click('#agConteudo [data-vazio="limpar-filtros"]')
        p.wait_for_function("() => !document.querySelector('#agConteudo .vazio-caixa') && document.querySelectorAll('#agConteudo [data-bstask]').length > 0", timeout=6000)
        ok(p.input_value('#fResp') == '' and p.get_attribute('#agFoco [data-foco="atrasadas"]', 'aria-pressed') == 'true', 'tira o filtro e fica nas atrasadas, agora de todos')
        p.close()

        print('7. A busca da Agenda, com tudo escondido pelo filtro')
        p = pagina(THALIA)
        p.goto(base + 'agenda.html')
        p.wait_for_selector('#agConteudo .ag-sec, #agConteudo .vazio-caixa, #agConteudo .ag-zerado', timeout=8000)
        p.select_option('#fSetor', 'dp')
        p.fill('#agBusca', 'teste')
        p.wait_for_selector('#agBuscaNota', timeout=6000)
        v = vazio(p, '#agConteudo')
        m = re.match(r'Há (\d+) resultados noutros setores ou responsáveis\.$', v['texto'] if v else '')
        ok(v and v['tipo'] == 'filtro' and v['titulo'] == 'Nada com "teste" no filtro de agora' and m, f'tudo escondido pelo filtro ({v})')
        ok(v and v['botoes'] == ['Buscar sem os filtros', 'Limpar a busca'] and v['principal'] == 'Buscar sem os filtros', f'o "Buscar sem os filtros" primeiro ({v and v["botoes"]})')
        total = int(m.group(1)) if m else -1
        p.click('#agConteudo [data-vazio="busca-sem-filtro"]')
        p.wait_for_function("() => document.querySelectorAll('#agConteudo [data-bstask]').length > 0", timeout=6000)
        n = p.locator('#agConteudo [data-bstask]').count()
        nota = p.text_content('#agBuscaNota')
        salvo = p.evaluate("() => JSON.parse(localStorage.getItem('ag_filtros::fiscal@macedoereis.com.br') || '{}')")
        ok(n == total and 'sem os filtros da Agenda (só nesta busca)' in nota and p.input_value('#fSetor') == 'dp' and p.input_value('#fResp') == 'Thalia' and salvo.get('setor') == 'dp',
           f'mostra os {total}, só nesta busca: os filtros (e o gravado) ficam ({n}, "{nota}", {salvo})')
        p.click('#agBuscaLimpar')
        p.fill('#agBusca', 'teste')
        p.wait_for_selector('#agConteudo .vazio-caixa', timeout=6000)
        ok(p.locator('#agConteudo [data-bstask]').count() == 0, 'a busca seguinte filtra de novo')
        p.close()

        print('8. As cores e o celular')
        for tema in ('escuro', 'claro'):
            p = pagina(VITORIA)
            if tema == 'claro': p.add_init_script("localStorage.setItem('mr_tema', 'claro')")
            p.goto(base + 'agenda.html'); vazio(p, '#agConteudo')
            c = p.evaluate(CORES, '#agConteudo')
            ok(c['tema'] == ('light' if tema == 'claro' else 'dark') and c['titulo'] >= 4.5 and c['texto'] >= 4.5 and c['icone'] >= 3,
               f'no {tema}, o dia livre lê (o título {c["titulo"]:.1f}, o texto {c["texto"]:.1f}, o ícone {c["icone"]:.1f})')
            # a lista dela está em zero e não aparece no alto: abre com as de todos e volta pra ela
            p.select_option('#fResp', ''); p.click('#agFoco [data-foco="atrasadas"]')
            p.wait_for_selector('#agConteudo [data-bstask]', timeout=6000)
            p.select_option('#fResp', 'Vitória')
            p.wait_for_function("() => document.querySelector('#agConteudo .vazio-caixa')?.dataset.tipo === 'feito'", timeout=6000)
            c = p.evaluate(CORES, '#agConteudo')
            ok(c['titulo'] >= 4.5 and c['texto'] >= 4.5 and c['icone'] >= 3, f'no {tema}, o "tudo feito" lê (o título {c["titulo"]:.1f}, o texto {c["texto"]:.1f}, o ícone {c["icone"]:.1f})')
            p.close()
            p = pagina(THALIA)
            if tema == 'claro': p.add_init_script("localStorage.setItem('mr_tema', 'claro')")
            tarefas(p, 'fiscal-tarefas.html')
            p.select_option('#filterResp', 'Samuel'); p.click('.fa-focus-card[data-periodo="hoje"]')
            vazio(p, '#grupos')
            c = p.evaluate(CORES, '#grupos')
            ok(c['tipo'] == 'filtro' and c['titulo'] >= 4.5 and c['texto'] >= 4.5 and c['icone'] >= 3, f'no {tema}, a tela vazia das Tarefas lê (o título {c["titulo"]:.1f}, o texto {c["texto"]:.1f}, o ícone {c["icone"]:.1f})')
            p.close()
        for largura in (390, 360):
            p = pagina(VITORIA, largura=largura, altura=800)
            p.goto(base + 'agenda.html'); vazio(p, '#agConteudo')
            cabe = p.evaluate("""() => { const v = document.querySelector('#agConteudo .vazio-caixa').getBoundingClientRect();
              const bs = [...document.querySelectorAll('#agConteudo .vazio-caixa [data-vazio]')].every(b => { const r = b.getBoundingClientRect(); return r.left >= 0 && r.right <= window.innerWidth; });
              return document.documentElement.scrollWidth <= window.innerWidth && v.left >= 0 && v.right <= window.innerWidth && bs; }""")
            ok(cabe, f'a {largura} px, a Agenda: a tela vazia e os botões cabem, e nada passa da tela')
            p.close()
            p = pagina(THALIA, largura=largura, altura=800)
            tarefas(p, 'fiscal-tarefas.html')
            p.fill('#searchInput', 'um termo de busca bem comprido que não acha nada em lugar nenhum')
            vazio(p, '#grupos')
            cabe = p.evaluate("""() => { const v = document.querySelector('#grupos .vazio-caixa').getBoundingClientRect();
              return document.documentElement.scrollWidth <= window.innerWidth && v.left >= 0 && v.right <= window.innerWidth; }""")
            ok(cabe, f'a {largura} px, as Tarefas com o termo comprido: cabe')
            p.close()
        b.close()
    srv.shutdown()
    ok(not erros, 'sem erro de JavaScript' + ('' if not erros else ': ' + ' | '.join(erros[:5])))
    print(('\nTudo certo.' if not falhas else f'\n{falhas} FALHA(S)'))
    sys.exit(1 if falhas else 0)

if __name__ == '__main__':
    main()
