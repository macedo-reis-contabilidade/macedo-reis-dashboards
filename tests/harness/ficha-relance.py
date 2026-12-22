"""A empresa num relance (20/12/2026, assets/js/ficha-relance.js): a faixa do alto da ficha da empresa, com o que está
atrasado, vencendo ou pedindo atenção nela em todo o sistema, cada chip com o caminho pra tela dele. Sem login e sem
banco: o mock do conferir.py, com o relógio parado numa terça-feira (22/12/2026) e os dados inventados.

    python tests/harness/ficha-relance.py

Confere:
  1. a empresa com de tudo: os chips na ordem (o vermelho, o amarelo, a informação) e os textos — a tarefa atrasada, os
     avisos do vigia, o alvará vencido, o certificado que vence, o dos Bombeiros, quanto está em aberto na Receita, a
     contabilidade do ano passado aberta, a carteira e a transição;
  2. os links levam à tela de cada um, já na empresa (o certificado, o alvará, o Controle, a transição);
  3. as ações: a tarefa abre o Histórico, o vigia abre o cartão do vigia só com os avisos desta empresa, a Receita
     leva à seção dela, aqui embaixo, com o foco no título, e o que falta no cadastro leva aos sócios;
  4. a empresa sem nada: só o verde "Nada atrasado nem vencendo";
  5. a leitura que falha: sem o verde, o aviso do que não veio e o Tentar de novo, que lê de novo;
  6. a tela dos Alvarás com ?a=<id> abre o alvará (o link da faixa);
  7. no celular (390 px), a faixa quebra em linhas, sem rolar a página de lado;
  8. as compras do ano acima de 80% do faturamento, no Simples (22/12/2026): o chip amarelo, com o caminho pro perfil da
     empresa no Domínio; e a leitura delas que falha, no aviso;
e nenhum erro de JavaScript. Termina com código 1 se alguma checagem falhar. --fotos grava a faixa nos dois temas em
.harness/fotos/.
Pré-requisito: pip install playwright e python -m playwright install chromium
"""
import sys, json, pathlib
sys.dont_write_bytecode = True
try: sys.stdout.reconfigure(encoding='utf-8')
except Exception: pass
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from conferir import montar_site, servir

TERCA = '2026-12-22T10:00:00'
TOUR = "(() => { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).startsWith('mr_tour_') ? 'ok' : g.call(this, k); }; })()"
FOTOS = '--fotos' in sys.argv

def T(id, titulo, cliente, prazo, **extra):
    t = {'id': id, 'titulo': titulo, 'setor': 'fiscal', 'responsavel': 'Thalia', 'prazo': prazo, 'status': 'pendente', 'prioridade': 'media',
         'cliente_id': cliente, 'proposta_id': None, 'hora': None, 'transicao_id': None, 'posicao': 10, 'clientes': None,
         'concluida_em': None, 'concluida_por': None}
    t.update(extra)
    return t

def A(i, regra, titulo, grav, cliente, ref=None):
    return {'id': 'vg-' + i, 'chave': regra + ':' + i, 'regra': regra, 'titulo': titulo, 'detalhe': 'Detalhe do aviso (teste).', 'setor': 'societario',
            'responsavel': 'Adaini', 'gravidade': grav, 'so_socios': False, 'cliente_id': cliente, 'link': 'societario-alvaras.html', 'prazo': None,
            'situacao': 'aberto', 'primeiro_visto': '2026-12-20T10:00:00Z', 'ultimo_visto': '2026-12-22T12:40:00Z', 'ignorado_em': None, 'ignorado_por': None,
            'ref_tabela': None, 'ref_id': ref}

DADOS = {
    'clientes': [
        {'id': 'c9', 'nome_principal': 'EMPRESA DO RELANCE LTDA (teste)', 'documento': '22222222000191', 'status': 'ativo', 'tipo_pessoa': 'PJ', 'regime_tributario': 'Simples Nacional'},
        {'id': 'c8', 'nome_principal': 'EMPRESA TRANQUILA LTDA (teste)', 'documento': '33333333000181', 'status': 'ativo', 'tipo_pessoa': 'PJ', 'regime_tributario': 'Simples Nacional',
         'email_principal': 'contato@tranquila.teste', 'telefone_principal': '51999990000', 'logradouro': 'Rua do Teste', 'numero': '1', 'cidade': 'Três Coroas', 'uf': 'RS',
         'cnae_principal': '4712-1/00', 'drive_folder_url': 'https://drive.google.com/drive/folders/teste'},
        {'id': 'c7', 'nome_principal': 'EMPRESA QUE COMPROU MAIS LTDA (teste)', 'documento': '44444444000171', 'status': 'ativo', 'tipo_pessoa': 'PJ', 'regime_tributario': 'Simples Nacional',
         'data_abertura': '2015-05-05', 'email_principal': 'contato@comprou.teste', 'telefone_principal': '51999990001', 'logradouro': 'Rua do Teste', 'numero': '2', 'cidade': 'Três Coroas', 'uf': 'RS',
         'cnae_principal': '4712-1/00', 'drive_folder_url': 'https://drive.google.com/drive/folders/teste'},
    ],
    'dominio_mensal': [{'codigo': 7, 'cliente_id': 'c7', 'competencia': '2026-%02d' % m, 'receita_bruta': 10000.0, 'receita_simples': 10000.0, 'compras': 15000.0} for m in range(1, 12)],
    'tarefas': [T('rt1', 'Entregar a EFD (teste)', 'c9', '2026-12-15'), T('rt2', 'Conferir o PGDAS (teste)', 'c9', '2026-12-28')],
    'socios': [{'id': 'so8', 'cliente_id': 'c8', 'nome': 'SÓCIA DA TRANQUILA (teste)', 'cpf': None, 'participacao_percentual': 100, 'qualificacao': 'Sócia administradora',
                'eh_administrador': True, 'telefone': None, 'email': None},
               {'id': 'so7', 'cliente_id': 'c7', 'nome': 'SÓCIO DA QUE COMPROU (teste)', 'cpf': None, 'participacao_percentual': 100, 'qualificacao': 'Sócio administrador',
                'eh_administrador': True, 'telefone': None, 'email': None}],
    'carteira_info': [{'id': 'ci9', 'cliente_id': 'c9', 'entrada': '2024-03-01', 'saida': None}],
    'vigia_achados': [A('r1', 'alvara_vencendo', 'Alvará de Localização da EMPRESA DO RELANCE vencido (teste)', 'alta', 'c9', 'alv9'),
                      A('r2', 'receita_pendencia', 'Parcelamento em atraso na Receita da EMPRESA DO RELANCE (teste)', 'alta', 'c9'),
                      A('r4', 'receita_das_nao_pago', 'DAS sem pagar da EMPRESA DO RELANCE (teste)', 'alta', 'c9'),
                      A('r3', 'alvara_vencendo', 'Outra empresa (teste)', 'alta', 'c8x')],
    'certificados_digitais': [{'id': 'cert9', 'cliente_id': 'c9', 'titular': 'EMPRESA DO RELANCE LTDA (teste)', 'tipo': 'A1', 'validade': '2026-12-30', 'acompanhar': True,
                               'certificadora': 'TESTE', 'avisado_em': None, 'avisado_por': None, 'observacao': None, 'clientes': {'nome_principal': 'EMPRESA DO RELANCE LTDA (teste)'}}],
    'alvaras': [{'id': 'alv9', 'cliente_id': 'c9', 'tipo': 'Alvará de Localização', 'numero': '123 (teste)', 'vencimento': '2026-12-10', 'status': 'vigente', 'orgao': 'Prefeitura',
                 'responsavel': 'Adaini', 'recorrencia': 'anual', 'cidade': 'Três Coroas', 'link_drive': None, 'clientes': {'nome_principal': 'EMPRESA DO RELANCE LTDA (teste)'}},
                {'id': 'alv8', 'cliente_id': 'c9', 'tipo': 'Bombeiros (APPCI)', 'numero': '456 (teste)', 'vencimento': '2026-12-01', 'status': 'vigente', 'orgao': 'CBMRS',
                 'responsavel': 'Adaini', 'recorrencia': 'anual', 'cidade': 'Três Coroas', 'link_drive': None, 'clientes': {'nome_principal': 'EMPRESA DO RELANCE LTDA (teste)'}}],
    'receita_empresas': [{'id': 're9', 'cliente_id': 'c9', 'autorizacao': 'ativa', 'autorizacao_ate': '2027-06-01', 'autorizacao_via': 'escritorio', 'autorizacao_em': '2026-12-01',
                          'pgdas_em': '2026-12-21T11:00:00Z', 'pendencias': [{'orgao': 'RFB', 'titulo': 'DCTF não entregue (teste)'}, {'orgao': 'PGFN', 'titulo': 'Débito em dívida ativa (teste)'}],
                          'situacao_fiscal_em': '2026-12-05', 'situacao_fiscal_pdf_em': None, 'situacao_fiscal_pdf_url': None}],
    'receita_debitos': [{'cliente_id': 'c9', 'relatorio_em': '2026-12-05', 'em_aberto': 12345.6, 'sem_valor': 1, 'situacao': 'ok'}],
    'contabil_empresas': [{'cliente_id': 'c9', 'faz': True, 'inicio': '2025-01', 'fim': None, 'responsavel': 'Adaini', 'motivo': None, 'observacao': None}],
    'contabil_meses': [{'cliente_id': 'c9', 'competencia': '2025-%02d' % m, 'situacao': 'feita', 'feita_em': '2026-02-01', 'por': 'teste', 'em': '2026-02-01T10:00:00Z'} for m in range(1, 11)],
    'transicao_empresas': [{'id': 'te9', 'transicao_id': 'tx9', 'cliente_id': 'c9',
                            'transicoes': {'id': 'tx9', 'titulo': 'EMPRESA DO RELANCE (teste)', 'tipo': 'entrada', 'status': 'em_andamento', 'inicio': '2026-12-09',
                                           'previsao_fim': '2027-03-09', 'concluida_em': None}}],
}
SEMEAR = """
(() => {
  const X = %s;
  let db;
  Object.defineProperty(window, '__mockDb', { configurable: true, get() { return db; }, set(v) { db = v;
    for (const [t, linhas] of Object.entries(X)) v[t] = (t === 'clientes' || t === 'tarefas' ? (v[t] || []) : []).concat(linhas.map(l => JSON.parse(JSON.stringify(l))));
  } });
})();
""" % json.dumps(DADOS, ensure_ascii=False)

falhas = 0
def ok(cond, msg):
    global falhas
    print(('  ✓ ' if cond else '  ✗ ') + msg)
    if not cond: falhas += 1

CHIPS = "() => [...document.querySelectorAll('#rlFaixa .rl-chip')].map(c => ({ tom: [...c.classList].find(x => x.startsWith('rl-') && x !== 'rl-chip'), texto: c.textContent, href: c.getAttribute('href'), acao: c.dataset.rlAcao || null, tag: c.tagName }))"

def main():
    from playwright.sync_api import sync_playwright
    montar_site()
    srv, porta = servir(); base = f'http://127.0.0.1:{porta}/'
    erros = []
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        def pagina(*scripts, largura=1300, altura=950, tema=None):
            p = b.new_page(viewport={'width': largura, 'height': altura}, color_scheme=tema or 'dark')
            p.clock.set_fixed_time(TERCA)
            p.add_init_script(TOUR); p.add_init_script(SEMEAR)
            for s in scripts: p.add_init_script(s)
            p.on('pageerror', lambda e: erros.append(str(e)))
            return p
        def abrir(p, cli):
            p.goto(base + 'clientes/editar.html?id=' + cli)
            p.wait_for_selector('#formArea:not([hidden])', timeout=10000)
            p.wait_for_selector('#rlFaixa:not([hidden]) .rl-lista', timeout=8000)

        print('1. A empresa com de tudo')
        p = pagina()
        abrir(p, 'c9')
        chips = p.evaluate(CHIPS)
        txt = [c['tom'] + ': ' + c['texto'] for c in chips]
        esperado = ['rl-err: 1 tarefa atrasada', 'rl-err: 1 aviso do vigia', 'rl-err: Alvará de Localização vencido', 'rl-err: R$ 12.345,60 em aberto na Receita',
                    'rl-warn: Certificado A1 vence em 8 dias', 'rl-warn: Alvará dos Bombeiros vencido',
                    'rl-warn: Contabilidade de 2025 ainda aberta', 'rl-info: Na carteira desde 03/2024', 'rl-info: Transição (Entrada): dia 14 de 90',
                    'rl-info: Cadastro sem os sócios, o e-mail e mais 4']
        ok(txt == esperado, f'1. os chips na ordem: o vermelho, o amarelo e a informação; o aviso do vigia que outro chip já mostra sai da conta, e o urgente das pendências deixa o chip vermelho ({txt})')
        tv = p.get_attribute('#rlFaixa [data-rl="vigia"]', 'title') or ''
        ok('DAS sem pagar, segundo a Receita' in tv and 'Alvarás' not in tv, f'1. o título do vigia diz a regra que sobrou ({tv!r})')
        ok('Fora os que já estão nesta faixa.' in tv, '1. e que os outros já estão na faixa')
        ok(not p.query_selector('#rlFaixa .rl-ok') and not p.query_selector('#rlFaixa .rl-falha'), '1. sem o verde e sem aviso de falha')
        cor = p.evaluate("() => { const c = document.querySelector('#rlFaixa .rl-err'); const b = getComputedStyle(c, '::before').backgroundColor; const s = document.createElement('span'); s.style.color = 'var(--err)'; document.body.append(s); const e = getComputedStyle(s).color; s.remove(); return [b, e]; }")
        ok(cor[0] == cor[1], f'1. o ponto do vermelho é o --err ({cor})')
        ok(p.get_attribute('#rlFaixa', 'aria-label') == 'A empresa num relance', '1. a faixa tem o nome pro leitor de tela')
        bomb = p.get_attribute('#rlFaixa .rl-chip[href*="a=alv8"]', 'title') or ''
        ok('só avisa o cliente' in bomb, f'1. o dos Bombeiros diz que só se avisa ({bomb!r})')

        rec = (p.get_attribute('#rlFaixa [data-rl="pendencias"]', 'title') or '').replace('\u00a0', ' ')
        ok(rec.startswith('2 pendências na Receita no relatório de situação fiscal de 05/12/2026, com multa e juros até esse dia, fora 1 item sem valor.'),
           f'1. a Receita diz quanto está em aberto e, no título, quantas pendências e de qual relatório ({rec!r})')

        print('2. Os links')
        hrefs = {c['texto']: c['href'] for c in chips if c['href']}
        ok(hrefs.get('Certificado A1 vence em 8 dias') == '../societario-certificados.html?c=cert9', '2. o certificado abre a ficha dele')
        ok(hrefs.get('Alvará de Localização vencido') == '../societario-alvaras.html?a=alv9', '2. o alvará abre o alvará')
        ok(hrefs.get('Contabilidade de 2025 ainda aberta') == '../contabil-controle.html?empresa=c9', '2. a contabilidade abre a empresa no Controle')
        ok(hrefs.get('Transição (Entrada): dia 14 de 90') == '../comercial-transicao.html?transicao=tx9', '2. a transição abre a sala de guerra dela')
        ok(all(c['tag'] == 'SPAN' for c in chips if c['texto'].startswith('Na carteira')), '2. a carteira é só informação (sem link)')

        print('3. As ações')
        p.click('#rlFaixa button[data-rl-acao="historico"]')
        p.wait_for_selector('#histLista .hist-tbl', timeout=6000)
        ok(p.is_visible('#paneHistorico') and not p.is_visible('#paneDados'), '3. a tarefa abre o Histórico')
        p.click('#rlFaixa button[data-rl-acao="receita"]')
        p.wait_for_timeout(900)
        foco = p.evaluate("() => document.activeElement && document.activeElement.closest('#sectionReceita') ? document.activeElement.textContent : null")
        topo = p.evaluate("() => document.getElementById('sectionReceita').getBoundingClientRect().top")
        ok(p.is_visible('#paneDados') and foco == 'Receita' and 0 <= topo < 200, f'3. a Receita volta pros Dados e leva à seção, com o foco no título ({foco!r}, topo {topo:.0f})')
        p.click('#rlFaixa button[data-rl-acao="cadastro"]')
        p.wait_for_timeout(900)
        foco = p.evaluate("() => document.activeElement && document.activeElement.closest('#sectionSocios') ? document.activeElement.textContent.trim() : null")
        ok(foco == '🔎 Trazer o quadro de sócios da Receita' and 'Faltam os sócios, o e-mail, o telefone, o endereço, o CNAE e a pasta do Drive.' in (p.get_attribute('#rlFaixa [data-rl="cadastro"]', 'title') or ''),
           f'3. o cadastro leva à seção dos sócios, no "Trazer o quadro de sócios da Receita", com tudo o que falta no título ({foco!r})')
        p.click('#rlFaixa button[data-rl-acao="vigia"]')
        p.wait_for_selector('.as-cartao-vigia li.as-vigia-item', timeout=8000)
        itens = p.eval_on_selector_all('.as-cartao-vigia li.as-vigia-item', 'ls => ls.map(l => l.textContent)')
        ok(len(itens) == 3 and all('RELANCE' in i for i in itens), f'3. o vigia abre o cartão só com os avisos desta empresa, todos ({len(itens)})')
        ok('O que o vigia achou desta empresa:' in p.inner_text('.as-lista'), '3. o cartão diz que é desta empresa')
        if FOTOS:
            pathlib.Path('.harness/fotos').mkdir(parents=True, exist_ok=True)
        p.close()
        if FOTOS:
            for tema in ('escuro', 'claro'):
                f = pagina("try { localStorage.setItem('mr_tema', '%s'); } catch (e) {}" % tema)
                abrir(f, 'c9')
                f.locator('#rlFaixa').screenshot(path=f'.harness/fotos/ficha-relance-{tema}.png')
                f.close()

        print('4. A empresa sem nada')
        p = pagina()
        abrir(p, 'c8')
        chips = p.evaluate(CHIPS)
        ok([c['tom'] + ': ' + c['texto'] for c in chips] == ['rl-ok: Nada atrasado nem vencendo'], f'4. só o verde ({chips})')
        p.close()

        print('5. A leitura que falha')
        p = pagina("window.__mockErroTabela = { vigia_achados: 'falhou (teste)' };")
        abrir(p, 'c8')
        ok(not p.query_selector('#rlFaixa .rl-ok'), '5. sem o verde (nunca "nada" do que não veio)')
        aviso = p.inner_text('#rlFaixa .rl-falha') if p.query_selector('#rlFaixa .rl-falha') else ''
        ok('Não consegui ler o vigia agora.' in aviso and p.get_attribute('#rlFaixa .rl-falha', 'role') == 'alert', f'5. o aviso do que não veio ({aviso!r})')
        p.evaluate("() => { delete window.__mockErroTabela; }")
        p.click('#rlFaixa [data-rl-acao="tentar"]')
        p.wait_for_selector('#rlFaixa .rl-ok', timeout=6000)
        ok(not p.query_selector('#rlFaixa .rl-falha'), '5. o Tentar de novo lê de novo, e o verde aparece')
        p.close()

        print('6. A tela dos Alvarás com ?a=')
        p = pagina()
        p.goto(base + 'societario-alvaras.html?a=alv9')
        p.wait_for_selector('#ovDet.is-open', timeout=10000)
        ok(p.text_content('#dTipo') == 'Alvará de Localização' and p.input_value('#dNumero') == '123 (teste)', '6. abre o alvará do link')
        p.close()

        print('7. No celular')
        p = pagina(largura=390, altura=800)
        abrir(p, 'c9')
        larg = p.evaluate("() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]")
        dentro = p.evaluate("() => [...document.querySelectorAll('#rlFaixa .rl-chip')].every(c => { const r = c.getBoundingClientRect(); return r.left >= 0 && r.right <= document.documentElement.clientWidth + 0.5; })")
        ok(larg[0] <= larg[1] and dentro, f'7. a faixa quebra em linhas, sem rolar de lado ({larg})')
        p.close()

        print('8. As compras do ano acima de 80% do faturamento')
        p = pagina()
        abrir(p, 'c7')
        chips = p.evaluate(CHIPS)
        ok([[c['tom'], c['texto'], c['href']] for c in chips] == [['rl-warn', 'Compras a 150% do faturamento em 2026', '../integracao-dominio.html?empresa=c7']],
           f'8. o chip amarelo, com o caminho pro perfil dela no Domínio, e sem o verde ({chips})')
        tc = p.get_attribute('#rlFaixa [data-rl="compras"]', 'title') or ''
        ok('de 01/2026 a 11/2026' in tc and 'A lei do Simples aceita até 80% no ano' in tc and 'LC 123, art. 29, X' in tc, f'8. o título diz o período, o limite e a lei ({tc!r})')
        p.close()
        p = pagina("window.__mockErroTabela = { dominio_mensal: 'falhou (teste)' };")
        abrir(p, 'c8')
        aviso = p.inner_text('#rlFaixa .rl-falha') if p.query_selector('#rlFaixa .rl-falha') else ''
        ok(not p.query_selector('#rlFaixa .rl-ok') and 'Não consegui ler as compras do ano agora.' in aviso, f'8. a leitura que falha entra no aviso, sem o verde ({aviso!r})')
        p.close()

        b.close()
    srv.shutdown()
    ok(not erros, 'nenhum erro de JavaScript' + (': ' + ' | '.join(erros[:3]) if erros else ''))
    print('\n' + ('TUDO OK' if not falhas else f'{falhas} FALHA(S)'))
    sys.exit(1 if falhas else 0)

if __name__ == '__main__':
    main()
