"""
NFS-e tomadas (Fiscal, 08/12/2026, o pedido da Thalia) — sem login e sem banco (o mock do conferir.py, com as notas
semeadas só neste teste; empresas, prestadores e notas inventados). O relógio fica parado em 08/12/2026, meio-dia.

    python tests/harness/nfse-tomadas.py

Confere:
  1. a tela abre na competência de novembro (o mês passado), com a última leitura do Ambiente Nacional e os números dos
     focos; a lista uma linha por empresa (só as com nota), pelo nome; a NF-e, a NFS-e de saída e a nota de outubro ficam
     de fora; o resumo do mês sem a cancelada;
  2. abrir a empresa: as notas, com a competência, a emitida depois do mês, a cancelada riscada (fora do total), as
     retenções com quem reteve o ISS e quais de PIS, Cofins e CSLL, o que a nota não separa por tributo, o serviço e a
     chave; o link da ficha da empresa;
  3. os focos: com retenção, emitidas depois do mês e sem a leitura (a sem procuração e a com erro, com o porquê);
  4. a busca pelo prestador e pelo CNPJ;
  5. trocar o mês pela seta (e o endereço acompanha); o link ?competencia=…&empresa=… abre o mês com a empresa aberta;
     a nota sem a competência (importada antes) entra pela emissão, marcada;
  6. texto de fora entra como texto (o prestador e a empresa com <img onerror>);
  7. no celular (390 px), a página não rola de lado: a tabela das notas rola dentro dela;
  8. sem nenhuma leitura do Ambiente Nacional, o aviso de que a ponte ainda não leu;
  9. o card no Fiscal: "3 notas" (sem a cancelada);
e nenhum erro de JavaScript.
Termina com código 1 se alguma checagem falhar. Pré-requisito: pip install playwright e python -m playwright install chromium
"""
import sys, pathlib
sys.dont_write_bytecode = True
try: sys.stdout.reconfigure(encoding='utf-8')
except Exception: pass
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from conferir import montar_site, servir

CH = lambda n: '432150122' + '99000111000100' + str(n).rjust(27, '0')
# c1: duas tomadas de novembro (uma com as retenções e o que a nota não separa; uma emitida depois do mês) e uma cancelada;
# c2: uma tomada de novembro pela emissão (sem a competência) e uma de outubro; c3: uma com o prestador "perigoso".
# Fora: a NF-e e a NFS-e de saída. As leituras: c1 pelo escritório, c2 pelo procurador, c3 sem a procuração, c4 com erro.
SEMEAR = """
(() => {
  let db;
  const N = (o) => Object.assign({ modelo: 'nfse', tipo: 'entrada', serie: '900', status: 'autorizada', emit_uf: 'RS', emit_municipio: 'PAROBE',
    iss_retido: null, iss_retido_por: null, ret_irrf: null, ret_inss: null, ret_pcc: null, ret_pcc_tipo: null, ret_total: null }, o);
  Object.defineProperty(window, '__mockDb', { configurable: true, get() { return db; }, set(v) {
    db = v;
    if (window.__semLeitura) { v.nfse_empresas = []; } else {
    v.nfse_empresas = [
      { cliente_id: 'c1', situacao: 'ok', via: 'escritorio', erro: null, consultado_em: '2026-12-08T10:05:00Z', lido_em: '2026-12-08T10:05:00Z' },
      { cliente_id: 'c2', situacao: 'ok', via: 'procurador', erro: null, consultado_em: '2026-12-08T10:06:00Z', lido_em: '2026-12-08T10:06:00Z' },
      { cliente_id: 'c3', situacao: 'sem_procuracao', via: null, erro: null, consultado_em: '2026-12-08T10:07:00Z', lido_em: null },
      { cliente_id: 'c4', situacao: 'erro', via: null, erro: 'E9999 a API respondeu com erro', consultado_em: '2026-12-08T10:08:00Z', lido_em: '2026-12-01T10:00:00Z' },
    ]; }
    v.clientes = (v.clientes || []).filter(c => !['c3', 'c4'].includes(c.id)).concat([
      { id: 'c3', nome_principal: 'LOJA <img src=x onerror="window.__pego=1">', nome_fantasia: null, documento: '44555666000100', status: 'ativo' },
      { id: 'c4', nome_principal: 'OFICINA INVENTADA LTDA', nome_fantasia: null, documento: '55666777000100', status: 'ativo' },
    ]);
    v.nf_documentos = [
      N({ id: 'd1', cliente_id: 'c1', chave: '%(c1)s', numero: '101', data_emissao: '2026-11-10', data_competencia: '2026-11-01',
          emit_doc: '99000111000100', emit_nome: 'CONSULTORIA ZETA LTDA', valor_total: 1000, iss_retido: 50, iss_retido_por: 2,
          ret_irrf: 15, ret_pcc: 46.5, ret_pcc_tipo: 3, ret_total: 161.5 }),
      N({ id: 'd2', cliente_id: 'c1', chave: '%(c2)s', numero: '102', data_emissao: '2026-12-02', data_competencia: '2026-11-15',
          emit_doc: '99000111000100', emit_nome: 'CONSULTORIA ZETA LTDA', valor_total: 500, iss_retido: 0, iss_retido_por: 1 }),
      N({ id: 'd3', cliente_id: 'c1', chave: '%(c3)s', numero: '103', data_emissao: '2026-11-12', data_competencia: '2026-11-12',
          emit_doc: '88000222000100', emit_nome: 'LIMPEZA ALFA', valor_total: 300, status: 'cancelada', ret_inss: 33 }),
      N({ id: 'd4', cliente_id: 'c2', chave: '%(c4)s', numero: '7', data_emissao: '2026-11-20', data_competencia: null,
          emit_doc: '77000333000100', emit_nome: 'ADVOCACIA BETA', valor_total: 2000 }),
      N({ id: 'd5', cliente_id: 'c2', chave: '%(c5)s', numero: '6', data_emissao: '2026-10-20', data_competencia: '2026-10-01',
          emit_doc: '77000333000100', emit_nome: 'ADVOCACIA BETA', valor_total: 2000, ret_irrf: 30, ret_total: 30 }),
      N({ id: 'd6', cliente_id: 'c3', chave: '%(c6)s', numero: '1', data_emissao: '2026-11-03', data_competencia: '2026-11-01',
          emit_doc: '66000444000100', emit_nome: 'PRESTADOR <img src=x onerror="window.__pego=2">', valor_total: 80 }),
      { id: 'd7', cliente_id: 'c1', modelo: '55', tipo: 'entrada', chave: '4'.repeat(44), numero: '9', data_emissao: '2026-11-10', data_competencia: null,
        emit_doc: '11000555000100', emit_nome: 'NF-E DE COMPRA', valor_total: 999, status: 'autorizada' },
      N({ id: 'd8', cliente_id: 'c1', tipo: 'saida', chave: '%(c8)s', numero: '55', data_emissao: '2026-11-10', data_competencia: '2026-11-01',
          emit_doc: '22333444000100', emit_nome: 'A PRÓPRIA', valor_total: 777 }),
    ];
    v.nf_itens = [
      { documento_id: 'd1', codigo: '010101', descricao: 'CONSULTORIA EM GESTÃO' },
      { documento_id: 'd2', codigo: '010101', descricao: 'CONSULTORIA EM GESTÃO' },
      { documento_id: 'd6', codigo: '140101', descricao: '<b>conserto</b>' },
    ];
  } });
})();
""" % {f'c{i}': CH(i) for i in range(1, 9)}
TOUR = "(() => { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).startsWith('mr_tour_') ? 'ok' : g.call(this, k); }; })()"

falhas = 0
def ok(cond, msg):
    global falhas
    print(('  ✓ ' if cond else '  ✗ ') + msg)
    if not cond: falhas += 1

def empresas(p):
    return p.eval_on_selector_all('#lista .nt-emp', 'els => els.map(e => e.dataset.id)')

def focos(p):
    return p.evaluate("() => Object.fromEntries([...document.querySelectorAll('#focos [data-foco]')].map(b => [b.dataset.foco, b.querySelector('.fc-num').textContent]))")

def main():
    from playwright.sync_api import sync_playwright
    montar_site()
    srv, porta = servir(); base = f'http://127.0.0.1:{porta}/'
    erros = []
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        cx = b.new_context(viewport={'width': 1400, 'height': 900})
        p = cx.new_page()
        p.on('pageerror', lambda e: erros.append(str(e)))
        p.add_init_script(TOUR); p.add_init_script(SEMEAR)
        p.clock.set_fixed_time('2026-12-08T12:00:00')

        print('1. A tela')
        p.goto(base + 'fiscal-nfse-tomadas.html')
        p.wait_for_selector('#lista .nt-emp', timeout=8000)
        ok(p.input_value('#mes') == '2026-11', f'abre em novembro, o mês passado ({p.input_value("#mes")})')
        lei = p.inner_text('#leitura')
        ok('Última leitura do Ambiente Nacional: 08/12/2026, 07:08' in lei and '2 de 4 empresas lidas' in lei, f'a última leitura ({lei!r})')
        f = focos(p)
        ok(f == {'todas': '3', 'retencao': '1', 'depois': '1', 'sem_leitura': '2'}, f'os números dos focos ({f})')
        ok(empresas(p) == ['c1', 'c2', 'c3'], f'uma linha por empresa com nota, pelo nome ({empresas(p)})')
        res = p.inner_text('#resumo')
        ok('4 nota(s) de 3 empresa(s)' in res and 'R$ 3.580,00' in res and '1 com retenção' in res and 'ISS retido R$ 50,00' in res
           and 'federais retidos R$ 61,50' in res and '1 emitida(s) depois do mês' in res, f'o resumo do mês, sem a cancelada ({res!r})')
        txt = p.inner_text('#lista')
        ok('NF-E DE COMPRA' not in txt and 'A PRÓPRIA' not in txt, 'a NF-e e a NFS-e de saída ficam de fora')

        print('2. Abrir a empresa')
        p.click('.nt-emp[data-id="c1"] .nt-emp-nome button')
        p.wait_for_selector('.nt-emp[data-id="c1"] table.nt', timeout=3000)
        ok(p.get_attribute('.nt-emp[data-id="c1"] .nt-emp-nome button', 'aria-expanded') == 'true', 'o botão diz que abriu')
        linhas = p.eval_on_selector_all('.nt-emp[data-id="c1"] table.nt tbody tr', 'trs => trs.map(t => t.innerText)')
        ok(len(linhas) == 3, f'as três notas, a cancelada também ({len(linhas)})')
        l1 = next((l for l in linhas if '101' in l), '')
        ok('competência 01/11/2026' in l1 and 'CONSULTORIA ZETA LTDA' in l1 and '99.000.111/0001-00' in l1 and 'CONSULTORIA EM GESTÃO' in l1
           and 'R$ 50,00' in l1 and 'retido pelo tomador' in l1 and 'R$ 15,00' in l1 and 'R$ 46,50' in l1 and 'PIS, Cofins e CSLL' in l1
           and 'R$ 161,50' in l1 and 'R$ 50,00 sem o tributo na nota' in l1 and CH(1) in l1, 'a nota com as retenções, o serviço e a chave')
        l2 = next((l for l in linhas if '102' in l), '')
        ok('emitida depois do mês' in l2 and 'não retido' in l2, 'a emitida depois do mês e o ISS não retido')
        canc = p.eval_on_selector_all('.nt-emp[data-id="c1"] table.nt tbody tr.nt-canc', 'trs => trs.length')
        ok(canc == 1 and 'cancelada' in next((l for l in linhas if '103' in l), ''), 'a cancelada riscada')
        pe = p.inner_text('.nt-emp[data-id="c1"] table.nt tfoot')
        ok('2 nota(s) (fora 1 cancelada(s))' in pe and 'R$ 1.500,00' in pe and 'R$ 161,50' in pe and 'R$ 0,00' in pe, f'o total da empresa, sem a cancelada ({pe!r})')
        ok(p.get_attribute('.nt-emp[data-id="c1"] a', 'href') == 'clientes/editar.html?id=c1', 'o link da ficha da empresa')
        p.click('.nt-emp[data-id="c1"] .nt-emp-nome button')
        ok(p.is_hidden('#corpo-c1'), 'fecha de novo')

        print('3. Os focos')
        p.click('#focos [data-foco="retencao"]')
        ok(empresas(p) == ['c1'] and p.get_attribute('#focos [data-foco="retencao"]', 'aria-pressed') == 'true', f'com retenção ({empresas(p)})')
        p.click('#focos [data-foco="depois"]')
        ok(empresas(p) == ['c1'], f'emitidas depois do mês ({empresas(p)})')
        p.click('#focos [data-foco="sem_leitura"]')
        ok(sorted(empresas(p)) == ['c3', 'c4'], f'sem a leitura: a sem procuração e a com erro ({empresas(p)})')
        t3, t4 = p.inner_text('.nt-emp[data-id="c3"]'), p.inner_text('.nt-emp[data-id="c4"]')
        ok('recusou os dois certificados' in t3 and 'a consulta deu erro' in t4 and 'E9999 a API respondeu com erro' in t4
           and 'última leitura completa foi em 01/12/2026, 07:00' in t4, 'o porquê de cada uma')
        p.click('#focos [data-foco="todas"]')

        print('4. A busca')
        p.fill('#busca', 'advocacia')
        ok(empresas(p) == ['c2'], f'pelo prestador ({empresas(p)})')
        p.fill('#busca', '44.555.666')
        ok(empresas(p) == ['c3'], f'pelo CNPJ da empresa ({empresas(p)})')
        p.fill('#busca', 'nada disso')
        ok('Nada com essa busca.' in p.inner_text('#lista'), 'a busca sem resultado diz')
        p.fill('#busca', '')

        print('5. O mês e o link')
        p.click('#mesAntes')
        p.wait_for_function("() => document.getElementById('mes').value === '2026-10' && document.querySelectorAll('#lista .nt-emp').length > 0", timeout=4000)
        ok(empresas(p) == ['c2'] and 'competencia=2026-10' in p.url, f'outubro, e o endereço acompanha ({empresas(p)}, {p.url})')
        p.goto(base + 'fiscal-nfse-tomadas.html?competencia=2026-11&empresa=c2')
        p.wait_for_selector('.nt-emp[data-id="c2"] table.nt', timeout=8000)
        l = p.inner_text('.nt-emp[data-id="c2"] table.nt tbody')
        ok('sem a competência na nota: pela emissão' in l and 'ADVOCACIA BETA' in l, 'o link abre a empresa; a nota sem a competência entra pela emissão')
        ok('1 sem a competência (pela emissão)' in p.inner_text('.nt-emp[data-id="c2"]'), 'e a marca na linha da empresa')

        print('6. Texto de fora')
        p.click('.nt-emp[data-id="c3"] .nt-emp-nome button')
        p.wait_for_selector('.nt-emp[data-id="c3"] table.nt', timeout=3000)
        ok(p.evaluate('() => window.__pego') is None and '<img src=x' in p.inner_text('.nt-emp[data-id="c3"]')
           and '<b>conserto</b>' in p.inner_text('.nt-emp[data-id="c3"] table.nt'), 'a empresa, o prestador e o serviço entram como texto')

        print('7. No celular')
        p.set_viewport_size({'width': 390, 'height': 800})
        p.wait_for_timeout(200)
        larg = p.evaluate('() => [document.documentElement.scrollWidth, innerWidth]')
        tab = p.evaluate("() => { const t = document.querySelector('.nt-emp[data-id=\"c3\"] .nt-tab'); return t ? [t.scrollWidth, t.clientWidth] : null; }")
        ok(larg[0] <= larg[1] and tab and tab[0] > tab[1], f'a página não rola de lado; a tabela rola dentro dela ({larg}, {tab})')
        p.set_viewport_size({'width': 1400, 'height': 900})

        print('8. Sem nenhuma leitura')
        p2 = cx.new_page()
        p2.on('pageerror', lambda e: erros.append(str(e)))
        p2.add_init_script(TOUR); p2.add_init_script('window.__semLeitura = true'); p2.add_init_script(SEMEAR)
        p2.clock.set_fixed_time('2026-12-08T12:00:00')
        p2.goto(base + 'fiscal-nfse-tomadas.html')
        p2.wait_for_selector('#lista .nt-emp', timeout=8000)
        ok('A ponte ainda não leu o Ambiente Nacional' in p2.inner_text('#leitura'), 'o aviso de que a ponte ainda não leu')
        p2.close()

        print('9. O card no Fiscal')
        p.goto(base + 'fiscal.html')
        p.wait_for_function("() => { const s = document.querySelector('.card-status[data-mod=\"fiscal-nfse-tomadas.html\"]'); return s && !s.classList.contains('st-load'); }", timeout=8000)
        selo = p.inner_text('.card-status[data-mod="fiscal-nfse-tomadas.html"]')
        ok(selo == '3 notas', f'o selo do card, sem a cancelada ({selo!r})')

        b.close()
    srv.shutdown()
    for e in erros:
        ok(False, 'erro de JavaScript: ' + e)
    print(f'\n{falhas} FALHA(S)' if falhas else '\nTudo certo.')
    sys.exit(1 if falhas else 0)

if __name__ == '__main__':
    main()
