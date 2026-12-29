"""
NFS-e tomadas (Fiscal, 08/12/2026, o pedido da Thalia) e NFS-e prestadas (09/12/2026, "mesmo padrão"), as duas páginas
finas da mesma tela (assets/js/nfse-tela.js) — sem login e sem banco (o mock do conferir.py, com as notas semeadas só neste
teste; empresas, prestadores, tomadores e notas inventados). O relógio fica parado em 08/12/2026, meio-dia.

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
  8. sem nenhuma leitura do Ambiente Nacional, o aviso de que a ponte ainda não leu; e o documento que o sistema não soube
     ler (29/12/2026): a empresa diz quantos e até quando, não conta como lida e entra no foco "Sem a leitura", só nos
     meses de que ele pode ser; e as notas do site do portal com a chave nova (de 08/12 a 04/01): enquanto nenhuma chega, ou
     enquanto a leitura de uma empresa é de antes da primeira, o aviso no alto em dezembro;
  9. o card no Fiscal: "3 notas" (sem a cancelada) nas tomadas e "3 notas" nas prestadas;
 10. o XML no Drive (09/12/2026): a linha de cada empresa com as notas emitidas no mês e o link da pasta do mês (as
     canceladas na CANCELADAS, a que falta, a empresa sem a pasta do Drive no cadastro); o link de cada XML na tabela; o
     id de arquivo estranho não vira link;
 11. as prestadas: o título, o tomador no lugar do prestador (a pessoa física com o CPF, o do exterior), a busca pelo
     tomador, o caminho NFS-E PRESTADAS, e as tomadas e a NF-e de fora;
 12. as prestadas contra o Domínio (23/12/2026, o relógio neste dia): a que bate com a marca verde, a com serviço a mais lá
     e a sem nenhuma nota no foco "Diferente do Domínio" (a que entrou depois na carteira e a sem a leitura, não), o foco no
     endereço, o mês em fechamento antes do prazo do PGDAS, a leitura do Domínio que falha sem parar a tela;
 13. o que a empresa reteve nas tomadas (23/12/2026): o INSS sem pagamento na Receita e a EFD-Reinf que falta no foco
     "Retenção a conferir", com o caminho pra ligar; a paga e a que venceu depois da última consulta, não; a tabela com os
     meses que faltam; a leitura que falha; e, no celular, os cinco cartões e a tabela sem rolar a página;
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
      { cliente_id: 'c1', situacao: 'ok', via: 'escritorio', erro: window.__naoLidos || null, consultado_em: window.__lidaEm || '2026-12-08T10:05:00Z', lido_em: window.__lidaEm || '2026-12-08T10:05:00Z' },
      { cliente_id: 'c2', situacao: 'ok', via: 'procurador', erro: null, consultado_em: window.__lidaC2 || window.__lidaEm || '2026-12-08T10:06:00Z', lido_em: window.__lidaC2 || window.__lidaEm || '2026-12-08T10:06:00Z' },
      { cliente_id: 'c3', situacao: 'sem_procuracao', via: null, erro: null, consultado_em: '2026-12-08T10:07:00Z', lido_em: null },
      { cliente_id: 'c4', situacao: 'erro', via: null, erro: 'E9999 a API respondeu com erro', consultado_em: '2026-12-08T10:08:00Z', lido_em: '2026-12-01T10:00:00Z' },
    ]; }
    v.clientes = (v.clientes || []).filter(c => !['c3', 'c4'].includes(c.id))
      .map(c => ['c1', 'c2'].includes(c.id) ? Object.assign({}, c, { drive_folder_id: 'PastaDaEmpresa_' + c.id + '_00' }) : c).concat([
      { id: 'c3', nome_principal: 'LOJA <img src=x onerror="window.__pego=1">', nome_fantasia: null, documento: '44555666000100', status: 'ativo' },
      { id: 'c4', nome_principal: 'OFICINA INVENTADA LTDA', nome_fantasia: null, documento: '55666777000100', status: 'ativo' },
    ]);
    v.nf_documentos = [
      N({ id: 'd1', cliente_id: 'c1', chave: '%(c1)s', numero: '101', data_emissao: '2026-11-10', data_competencia: '2026-11-01',
          emit_doc: '99000111000100', emit_nome: 'CONSULTORIA ZETA LTDA', valor_total: 1000, iss_retido: 50, iss_retido_por: 2,
          ret_irrf: 15, ret_pcc: 46.5, ret_pcc_tipo: 3, ret_total: 161.5,
          xml_drive: { id: 'ArquivoXml_d1_0000', pasta: 'PastaMes_c1_2026_11', mes: '2026-11', pasta_mes: 'PastaMes_c1_2026_11', cancelada: false, em: '2026-12-08T10:10:00Z' } }),
      N({ id: 'd2', cliente_id: 'c1', chave: '%(c2)s', numero: '102', data_emissao: '2026-12-02', data_competencia: '2026-11-15',
          emit_doc: '99000111000100', emit_nome: 'CONSULTORIA ZETA LTDA', valor_total: 500, iss_retido: 0, iss_retido_por: 1,
          xml_drive: { id: 'ArquivoXml_d2_0000', pasta: 'PastaMes_c1_2026_12', mes: '2026-12', pasta_mes: 'PastaMes_c1_2026_12', cancelada: false, em: '2026-12-08T10:10:00Z' } }),
      N({ id: 'd3', cliente_id: 'c1', chave: '%(c3)s', numero: '103', data_emissao: '2026-11-12', data_competencia: '2026-11-12',
          emit_doc: '88000222000100', emit_nome: 'LIMPEZA ALFA', valor_total: 300, status: 'cancelada', ret_inss: 33,
          xml_drive: { id: 'ArquivoXml_d3_0000', pasta: 'Canceladas_c1_2026_11', mes: '2026-11', pasta_mes: 'PastaMes_c1_2026_11', cancelada: true, em: '2026-12-08T10:10:00Z' } }),
      N({ id: 'd4', cliente_id: 'c2', chave: '%(c4)s', numero: '7', data_emissao: '2026-11-20', data_competencia: null,
          emit_doc: '77000333000100', emit_nome: 'ADVOCACIA BETA', valor_total: 2000 }),
      N({ id: 'd5', cliente_id: 'c2', chave: '%(c5)s', numero: '6', data_emissao: '2026-10-20', data_competencia: '2026-10-01',
          emit_doc: '77000333000100', emit_nome: 'ADVOCACIA BETA', valor_total: 2000, ret_irrf: 30, ret_total: 30 }),
      N({ id: 'd6', cliente_id: 'c3', chave: '%(c6)s', numero: '1', data_emissao: '2026-11-03', data_competencia: '2026-11-01',
          emit_doc: '66000444000100', emit_nome: 'PRESTADOR <img src=x onerror="window.__pego=2">', valor_total: 80,
          xml_drive: { id: 'x" onmouseover="window.__pego=3', mes: '2026-11', pasta_mes: 'y"><img src=x onerror="window.__pego=4">' } }),
      { id: 'd7', cliente_id: 'c1', modelo: '55', tipo: 'entrada', chave: '4'.repeat(44), numero: '9', data_emissao: '2026-11-10', data_competencia: null,
        emit_doc: '11000555000100', emit_nome: 'NF-E DE COMPRA', valor_total: 999, status: 'autorizada' },
      N({ id: 'd8', cliente_id: 'c1', tipo: 'saida', chave: '%(c8)s', numero: '55', data_emissao: '2026-11-10', data_competencia: '2026-11-01',
          emit_doc: '22333444000100', emit_nome: 'A PRÓPRIA', valor_total: 777, dest_doc: '33444555000100', dest_tipo: 'PJ',
          dest_nome: 'CLIENTE PJ TESTE LTDA', dest_uf: 'RS', iss_retido: 20, iss_retido_por: 2, ret_total: 20,
          xml_drive: { id: 'ArquivoXml_d8_0000', pasta: 'PastaPrest_c1_2026_11', mes: '2026-11', pasta_mes: 'PastaPrest_c1_2026_11', cancelada: false, em: '2026-12-08T10:10:00Z' } }),
      N({ id: 'd9', cliente_id: 'c2', tipo: 'saida', chave: '%(c9)s', numero: '12', data_emissao: '2026-11-05', data_competencia: '2026-11-05',
          emit_doc: '11111111111111', emit_nome: 'EMPRESA EXEMPLO LTDA', valor_total: 150, dest_doc: '12345678901', dest_tipo: 'PF',
          dest_nome: 'FULANA DE TESTE', dest_uf: 'RS' }),
      N({ id: 'd10', cliente_id: 'c1', tipo: 'saida', chave: '%(c10)s', numero: '56', data_emissao: '2026-11-20', data_competencia: '2026-11-20',
          emit_doc: '22333444000100', emit_nome: 'A PRÓPRIA', valor_total: 900, dest_doc: null, dest_tipo: 'EX', dest_nome: null, dest_uf: 'EX' }),
    ];
    // a primeira nota do site do portal com a chave nova (o 8c): quando ela chegou
    if (window.__doPortal) v.nf_documentos.push(N({ id: 'dp', cliente_id: 'c4', chave: '%(c11)s', serie: '70000', numero: '1', data_emissao: '2026-12-10', data_competencia: '2026-12-10',
      emit_doc: '88000222000100', emit_nome: 'LIMPEZA ALFA', valor_total: 90, criado_em: window.__doPortal }));
    v.nf_itens = [
      { documento_id: 'd1', codigo: '010101', descricao: 'CONSULTORIA EM GESTÃO' },
      { documento_id: 'd2', codigo: '010101', descricao: 'CONSULTORIA EM GESTÃO' },
      { documento_id: 'd6', codigo: '140101', descricao: '<b>conserto</b>' },
    ];
  } });
})();
""" % {f'c{i}': CH(i) for i in range(1, 12)}
# 23/12/2026: a conferência com o Domínio (prestadas) e com a Receita e a EFD-Reinf (tomadas). A c5 tem a leitura, serviço no
# Domínio e nenhuma prestada; e reteve INSS de julho a novembro, com só o de agosto pago. A c6 entrou na carteira em
# dezembro (o novembro dela é do escritório anterior). A EFD-Reinf está ligada na c1 e na c2, e desligada na c5.
CONFERIR = """
(() => {
  const antes = Object.getOwnPropertyDescriptor(window, '__mockDb');
  const T = (id, mes, o) => Object.assign({ id, cliente_id: 'c5', modelo: 'nfse', tipo: 'entrada', serie: '900', status: 'autorizada', emit_uf: 'RS', emit_municipio: 'PAROBE',
    chave: '4'.repeat(49) + mes.slice(-1), numero: String(Number(mes)), data_emissao: '2026-' + mes + '-06', data_competencia: '2026-' + mes + '-06', emit_doc: '88000222000100',
    emit_nome: 'LIMPEZA ALFA', valor_total: 300, iss_retido: null, iss_retido_por: null, ret_irrf: null, ret_inss: 33, ret_pcc: null, ret_pcc_tipo: null, ret_total: 33 }, o);
  Object.defineProperty(window, '__mockDb', { configurable: true, get: antes.get, set(v) {
    antes.set(v);
    v.nfse_empresas.push({ cliente_id: 'c5', situacao: 'ok', via: 'procurador', erro: null, consultado_em: '2026-12-23T10:05:00Z', lido_em: '2026-12-23T10:05:00Z' },
      { cliente_id: 'c6', situacao: 'ok', via: 'procurador', erro: null, consultado_em: '2026-12-23T10:05:00Z', lido_em: '2026-12-23T10:05:00Z' });
    v.clientes = v.clientes.concat([{ id: 'c5', nome_principal: 'SALAO INVENTADO LTDA', nome_fantasia: null, documento: '66777888000100', status: 'ativo', regime_tributario: 'Simples Nacional' },
      { id: 'c6', nome_principal: 'ZONA NOVA LTDA', nome_fantasia: null, documento: '77888999000100', status: 'ativo', regime_tributario: 'Simples Nacional' }]);
    v.carteira_info = (v.carteira_info || []).filter(c => !['c1', 'c2', 'c5', 'c6'].includes(c.cliente_id)).concat([
      { cliente_id: 'c1', entrada: '2020-01-01' }, { cliente_id: 'c2', entrada: '2026-11-15' }, { cliente_id: 'c5', entrada: null }, { cliente_id: 'c6', entrada: '2026-12-01' }]);
    const D = (codigo, cliente_id, servicos, competencia = '2026-11') => ({ codigo, cliente_id, competencia, receita_servicos: servicos, receita_bruta: servicos, receita_simples: null });
    v.dominio_mensal = [D(1, 'c1', 1677), D(2, 'c2', 400), D(3, 'c3', 900), D(5, 'c5', 5000), D(6, 'c6', 700), D(5, 'c5', 800, '2026-12')];
    v.nf_documentos = v.nf_documentos.concat(['07', '08', '09', '10', '11'].map((m, i) => T('r' + i, m)));
    v.obrigacoes_fiscais = [{ id: 'oPg', nome: 'PGDAS', ativo: true }, { id: 'oRe', nome: 'EFD REINF - MENSAL', ativo: true }];
    v.cliente_obrigacoes = [{ id: 'v1', cliente_id: 'c1', obrigacao_id: 'oRe', ativo: true }, { id: 'v2', cliente_id: 'c2', obrigacao_id: 'oRe', ativo: true },
      { id: 'v5', cliente_id: 'c5', obrigacao_id: 'oRe', ativo: false }];
    v.receita_empresas = ['c1', 'c2', 'c5'].map(id => ({ cliente_id: id, pagamentos_ate: '2026-11-24' }));
    v.receita_pagamentos = [
      { cliente_id: 'c5', numero_documento: 'g1', arrecadado_em: '2026-09-18', partes: [{ receita_codigo: '1162-1', periodo_apuracao: '2026-08-31', principal: 33 }, { receita_codigo: '1082-1', periodo_apuracao: '2026-07-31', principal: 33 }] },
      { cliente_id: 'c2', numero_documento: 'g2', arrecadado_em: '2026-11-19', partes: [{ receita_codigo: '1708-6', periodo_apuracao: '2026-10-31', principal: 30 }] }];
  } });
})();
"""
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
        ok(f == {'todas': '3', 'retencao': '1', 'depois': '1', 'recolher': '0', 'sem_leitura': '2'}, f'os números dos focos ({f})')
        ok(empresas(p) == ['c1', 'c2', 'c3'], f'uma linha por empresa com nota, pelo nome ({empresas(p)})')
        res = p.inner_text('#resumo')
        ok('4 notas de 3 empresas' in res and 'R$ 3.580,00' in res and '1 com retenção' in res and 'ISS retido R$ 50,00' in res
           and 'federais retidos R$ 61,50' in res and '1 emitida depois do mês' in res, f'o resumo do mês, sem a cancelada ({res!r})')
        txt = p.inner_text('#lista')
        ok('NF-E DE COMPRA' not in txt and 'A PRÓPRIA' not in txt, 'a NF-e e a NFS-e de saída ficam de fora')

        print('2. Abrir a empresa')
        p.click('.nt-emp[data-id="c1"] .nt-emp-nome button')
        p.wait_for_selector('.nt-emp[data-id="c1"] table.nt', timeout=3000)
        ok(p.get_attribute('.nt-emp[data-id="c1"] .nt-emp-nome button', 'aria-expanded') == 'true', 'o botão diz que abriu')
        linhas = p.eval_on_selector_all('.nt-emp[data-id="c1"] table.nt:not(.nt-ret) tbody tr', 'trs => trs.map(t => t.innerText)')
        ok(len(linhas) == 3, f'as três notas, a cancelada também ({len(linhas)})')
        l1 = next((l for l in linhas if '101' in l), '')
        ok('competência 01/11/2026' in l1 and 'CONSULTORIA ZETA LTDA' in l1 and '99.000.111/0001-00' in l1 and 'CONSULTORIA EM GESTÃO' in l1
           and 'R$ 50,00' in l1 and 'retido pelo tomador' in l1 and 'R$ 15,00' in l1 and 'R$ 46,50' in l1 and 'PIS, Cofins e CSLL' in l1
           and 'R$ 161,50' in l1 and 'R$ 50,00 sem o tributo na nota' in l1 and CH(1) in l1, 'a nota com as retenções, o serviço e a chave')
        l2 = next((l for l in linhas if '102' in l), '')
        ok('emitida depois do mês' in l2 and 'não retido' in l2, 'a emitida depois do mês e o ISS não retido')
        canc = p.eval_on_selector_all('.nt-emp[data-id="c1"] table.nt:not(.nt-ret) tbody tr.nt-canc', 'trs => trs.length')
        ok(canc == 1 and 'cancelada' in next((l for l in linhas if '103' in l), ''), 'a cancelada riscada')
        pe = p.inner_text('.nt-emp[data-id="c1"] table.nt tfoot')
        ok('2 notas (fora 1 cancelada)' in pe and 'R$ 1.500,00' in pe and 'R$ 161,50' in pe and 'R$ 0,00' in pe, f'o total da empresa, sem a cancelada ({pe!r})')
        ok(p.get_attribute('.nt-emp[data-id="c1"] .nt-emp-linha > a', 'href') == 'clientes/editar.html?id=c1', 'o link da ficha da empresa')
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

        print('8b. O documento que o sistema não soube ler')
        p2 = cx.new_page()
        p2.on('pageerror', lambda e: erros.append(str(e)))
        p2.add_init_script(TOUR); p2.add_init_script("window.__naoLidos = 'não lidos: 2 até 2026-11-20 (chave da NFS-e inválida)'"); p2.add_init_script(SEMEAR)
        p2.clock.set_fixed_time('2026-12-08T12:00:00')
        p2.goto(base + 'fiscal-nfse-tomadas.html')
        p2.wait_for_selector('#lista .nt-emp', timeout=8000)
        t1 = p2.inner_text('.nt-emp[data-id="c1"] .nt-emp-linha')
        ok('menos 2 documentos que o sistema não soube ler (o último, de 20/11/2026): confira no Emissor Nacional' in t1
           and p2.locator('.nt-emp[data-id="c1"] small.nt-warn').count() >= 1 and '1 de 4 empresas lidas' in p2.inner_text('#leitura'),
           f'a empresa diz quantos faltam e onde conferir, e não conta como lida ({t1!r})')
        p2.click('#focos [data-foco="sem_leitura"]')
        ok(sorted(empresas(p2)) == ['c1', 'c3', 'c4'], f'entra no foco "Sem a leitura" ({empresas(p2)})')
        p2.click('#mesDepois')
        p2.wait_for_function("() => document.getElementById('mes').value === '2026-12' && !document.querySelector('#lista .spinner')", timeout=5000)
        ok(sorted(empresas(p2)) == ['c3', 'c4'] and '2 de 4 empresas lidas' in p2.inner_text('#leitura'),
           f'em dezembro, o documento de novembro não conta ({empresas(p2)}, {p2.inner_text("#leitura")!r})')
        p2.close()

        print('8c. As notas do site do portal com a chave nova (de 08/12 a 04/01)')
        def alto(url, extra=''):
            p2 = cx.new_page()
            p2.on('pageerror', lambda e: erros.append(str(e)))
            p2.add_init_script(TOUR); p2.add_init_script("window.__lidaEm = '2026-12-29T10:05:00Z'; " + extra); p2.add_init_script(SEMEAR)
            p2.clock.set_fixed_time('2026-12-29T18:00:00')
            p2.goto(base + url)
            p2.wait_for_function("() => document.getElementById('leitura').textContent.includes('Última leitura')", timeout=8000)
            r = p2.inner_text('#leitura'), 'nt-warn' in (p2.get_attribute('#leitura', 'class') or '')
            p2.close()
            return r
        for tela in ('fiscal-nfse-tomadas.html', 'fiscal-nfse-prestadas.html'):
            texto, aviso = alto(tela + '?competencia=2026-12')
            ok('Faltam as notas emitidas no site do portal desde 08/12: elas entram na leitura de 04/01.' in texto and 'confira as de dezembro no Emissor Nacional' in texto and aviso,
               f'{tela}, em dezembro, sem nenhuma ainda, o aviso no alto ({texto!r})')
        texto, aviso = alto('fiscal-nfse-tomadas.html?competencia=2026-11')
        ok('site do portal' not in texto and not aviso, f'em novembro, não ({texto!r})')
        NOVA = "window.__doPortal = '%s';"
        texto, aviso = alto('fiscal-nfse-tomadas.html?competencia=2026-12', NOVA % '2026-12-29T10:04:00Z')
        ok('site do portal' not in texto and not aviso, f'chegaram, e a leitura das empresas é de depois: sem o aviso ({texto!r})')
        texto, aviso = alto('fiscal-nfse-tomadas.html?competencia=2026-12', NOVA % '2026-12-29T10:30:00Z')
        ok('De 2 empresas, ainda faltam as notas emitidas no site do portal desde 08/12: elas entram na próxima leitura.' in texto and aviso,
           f'chegaram, mas a leitura das empresas é de antes: diz de quantas ainda faltam ({texto!r})')
        texto, aviso = alto('fiscal-nfse-tomadas.html?competencia=2026-12', NOVA % '2026-12-29T10:30:00Z' + "window.__lidaC2 = '2026-12-29T10:31:00Z';")
        ok('De 1 empresa, ainda faltam' in texto and aviso, f'e, com uma já lida de novo, só a outra ({texto!r})')
        print('9. O card no Fiscal')
        p.goto(base + 'fiscal.html')
        p.wait_for_function("() => ['tomadas', 'prestadas'].every(t => { const s = document.querySelector('.card-status[data-mod=\"fiscal-nfse-' + t + '.html\"]'); return s && !s.classList.contains('st-load'); })", timeout=8000)
        selo = p.inner_text('.card-status[data-mod="fiscal-nfse-tomadas.html"]')
        ok(selo == '3 notas', f'o selo do card das tomadas, sem a cancelada ({selo!r})')
        selo = p.inner_text('.card-status[data-mod="fiscal-nfse-prestadas.html"]')
        ok(selo == '3 notas', f'o selo do card das prestadas ({selo!r})')

        print('10. O XML no Drive')
        p.goto(base + 'fiscal-nfse-tomadas.html')
        p.wait_for_selector('#lista .nt-emp', timeout=8000)
        d1 = p.inner_text('.nt-emp[data-id="c1"] .nt-drive')
        ok(d1 == 'XML no Drive: 1 nota emitida em novembro de 2026, mais 1 cancelada na pasta CANCELADAS. Abrir a pasta ↗',
           f'a linha da empresa: as emitidas no mês (a de dezembro, não) e a cancelada ({d1!r})')
        ok(p.get_attribute('.nt-emp[data-id="c1"] .nt-drive a', 'href') == 'https://drive.google.com/drive/folders/PastaMes_c1_2026_11'
           and p.get_attribute('.nt-emp[data-id="c1"] .nt-drive a', 'target') == '_blank'
           and 'NFS-E TOMADAS' in p.get_attribute('.nt-emp[data-id="c1"] .nt-drive a', 'title'), 'o link da pasta do mês, numa aba nova, com o caminho')
        d2 = p.inner_text('.nt-emp[data-id="c2"] .nt-drive')
        ok(d2 == 'O XML da nota emitida em novembro de 2026 ainda não está no Drive.' and not p.query_selector('.nt-emp[data-id="c2"] .nt-drive a'),
           f'a empresa com a pasta e o XML ainda não arquivado ({d2!r})')
        d3 = p.eval_on_selector('.nt-emp[data-id="c3"] .nt-drive', 'e => [e.textContent, e.classList.contains("nt-warn")]')
        ok('sem a pasta do Drive no cadastro' in d3[0] and d3[1], f'a empresa sem a pasta do Drive no cadastro, em aviso ({d3})')
        p.click('.nt-emp[data-id="c1"] .nt-emp-nome button')
        p.wait_for_selector('.nt-emp[data-id="c1"] table.nt', timeout=3000)
        links = p.eval_on_selector_all('.nt-emp[data-id="c1"] table.nt tbody td.nt-xml', 'tds => tds.map(t => [t.innerText, (t.querySelector("a") || {}).href || ""])')
        ok(['No Drive ↗', 'https://drive.google.com/file/d/ArquivoXml_d1_0000/view'] in links
           and ['No Drive ↗', 'https://drive.google.com/file/d/ArquivoXml_d2_0000/view'] in links
           and any(t.startswith('No Drive ↗') and 'na pasta CANCELADAS' in t and h.endswith('ArquivoXml_d3_0000/view') for t, h in links),
           f'o link de cada XML na tabela, a cancelada na CANCELADAS ({links})')
        ok(p.eval_on_selector_all('.nt-emp[data-id="c1"] table.nt thead th', 'ths => ths.map(t => t.textContent)')[10:12] == ['XML', 'Chave'], 'a coluna do XML antes da chave')
        p.click('.nt-emp[data-id="c3"] .nt-emp-nome button')
        p.wait_for_selector('.nt-emp[data-id="c3"] table.nt', timeout=3000)
        ok(p.inner_text('.nt-emp[data-id="c3"] table.nt tbody td.nt-xml') == '—' and not p.query_selector('.nt-emp[data-id="c3"] td.nt-xml a')
           and p.evaluate('() => window.__pego') is None, 'o id de arquivo estranho não vira link (nem roda nada)')
        ok('FISCAL › NFS-E TOMADAS › o mês da emissão' in p.inner_text('.page-header p') and 'FISCAL › NFS-E TOMADAS' in p.inner_text('.nt-emp[data-id="c1"] .nt-nota'),
           'o caminho na abertura da tela e embaixo das notas')

        print('11. As prestadas')
        p.goto(base + 'fiscal-nfse-prestadas.html')
        p.wait_for_selector('#lista .nt-emp', timeout=8000)
        ok(p.inner_text('h1') == 'NFS-e prestadas' and p.title().startswith('Fiscal — NFS-e prestadas'), f'o título ({p.inner_text("h1")!r})')
        ok(empresas(p) == ['c1', 'c2'], f'as empresas com prestada no mês ({empresas(p)})')
        f = focos(p)
        ok(f == {'todas': '2', 'retencao': '1', 'depois': '0', 'dominio': '0', 'sem_leitura': '2'}, f'os números dos focos ({f})')
        res = p.inner_text('#resumo')
        ok('3 notas de 2 empresas' in res and 'R$ 1.827,00' in res and 'ISS retido R$ 20,00' in res, f'o resumo do mês ({res!r})')
        ok('CONSULTORIA ZETA' not in p.inner_text('#lista') and 'NF-E DE COMPRA' not in p.inner_text('#lista'), 'as tomadas e a NF-e de fora')
        p.click('.nt-emp[data-id="c1"] .nt-emp-nome button')
        p.wait_for_selector('.nt-emp[data-id="c1"] table.nt', timeout=3000)
        cab = p.eval_on_selector_all('.nt-emp[data-id="c1"] table.nt thead th', 'ths => ths.map(t => t.textContent)')
        ok(cab[2] == 'Tomador', f'o tomador no lugar do prestador ({cab[2]!r})')
        t1 = p.inner_text('.nt-emp[data-id="c1"] table.nt tbody')
        ok('CLIENTE PJ TESTE LTDA' in t1 and '33.444.555/0001-00' in t1 and 'retido pelo tomador' in t1 and 'Tomador do exterior' in t1 and 'do exterior' in t1,
           'o tomador PJ com a retenção e o do exterior')
        ok(p.get_attribute('.nt-emp[data-id="c1"] td.nt-xml a', 'href') == 'https://drive.google.com/file/d/ArquivoXml_d8_0000/view', 'o link do XML da prestada')
        dp = p.inner_text('.nt-emp[data-id="c1"] .nt-drive')
        ok(dp.startswith('XML no Drive: 1 nota emitida em novembro de 2026; 1 ainda sem o XML.')
           and 'NFS-E PRESTADAS' in p.get_attribute('.nt-emp[data-id="c1"] .nt-drive a', 'title'), f'a pasta das prestadas ({dp!r})')
        ok('FISCAL › NFS-E PRESTADAS › o mês da emissão' in p.inner_text('.page-header p'), 'o caminho das prestadas na abertura')
        p.click('.nt-emp[data-id="c2"] .nt-emp-nome button')
        p.wait_for_selector('.nt-emp[data-id="c2"] table.nt', timeout=3000)
        ok('FULANA DE TESTE' in p.inner_text('.nt-emp[data-id="c2"] table.nt') and '123.456.789-01' in p.inner_text('.nt-emp[data-id="c2"] table.nt'),
           'o tomador pessoa física, com o CPF')
        p.fill('#busca', 'fulana')
        ok(empresas(p) == ['c2'], f'a busca pelo tomador ({empresas(p)})')
        p.fill('#busca', '')
        p.close()

        def nova(caminho, dia='2026-12-23T12:00:00', antes=None, largura=1400):
            q = b.new_context(viewport={'width': largura, 'height': 900}).new_page()
            q.on('pageerror', lambda e: erros.append(str(e)))
            q.add_init_script(TOUR); q.add_init_script(SEMEAR); q.add_init_script(CONFERIR)
            if antes: q.add_init_script(antes)
            q.clock.set_fixed_time(dia)
            q.goto(base + caminho)
            q.wait_for_selector('#lista .nt-emps', timeout=8000)
            return q

        print('12. As prestadas contra o Domínio')
        p = nova('fiscal-nfse-prestadas.html')
        f = focos(p)
        ok(f == {'todas': '2', 'retencao': '1', 'depois': '0', 'dominio': '2', 'sem_leitura': '2'}, f'os números dos focos ({f})')
        tag = p.locator('.nt-emp[data-id="c1"] .nt-tag-ok')
        ok(tag.count() == 1 and tag.inner_text() == '✓ bate com o Domínio' and 'R$ 1.677,00 de serviços em novembro de 2026' in tag.get_attribute('title'), 'a que bate, com a marca')
        p.click('#focos [data-foco="dominio"]')
        ok(empresas(p) == ['c2', 'c5'] and 'foco=dominio' in p.url, f'as diferentes, com a sem nota no mês, e o foco no endereço ({empresas(p)}, {p.url})')
        t2, t5 = p.inner_text('.nt-emp[data-id="c2"] .nt-conf'), p.inner_text('.nt-emp[data-id="c5"] .nt-conf')
        ok(t2 == 'O Domínio tem R$ 250,00 de serviços a mais que as notas de novembro de 2026: a que falta pode estar com a competência de outro mês.', f'o Domínio com mais ({t2!r})')
        ok(t5 == 'O Domínio tem R$ 5.000,00 de serviços em novembro de 2026 e não há nota da competência no Ambiente Nacional.', f'o Domínio com serviço e nenhuma nota ({t5!r})')
        p.reload(); p.wait_for_selector('#lista .nt-emp', timeout=8000)
        ok(empresas(p) == ['c2', 'c5'] and p.get_attribute('#focos [data-foco="dominio"]', 'aria-pressed') == 'true', 'o endereço abre no foco')
        p.click('#mesDepois')
        p.wait_for_function("() => document.getElementById('mes').value === '2026-12' && document.querySelector('#lista .nt-vazio') && !document.querySelector('#lista .spinner')", timeout=4000)
        v = p.inner_text('#lista')
        ok('Dezembro de 2026 ainda está em fechamento' in v and '20/01/2027' in v, f'o mês em fechamento diz quando a conferência começa ({v!r})')
        p.goto(base + 'fiscal-nfse-prestadas.html?competencia=2026-12&foco=sem_leitura&empresa=c3'); p.wait_for_selector('#lista .nt-emp', timeout=8000)
        ok('foco=sem_leitura' in p.url and sorted(empresas(p)) == ['c3', 'c4'], 'o link com o mês e o foco')
        p.close()
        p = nova('fiscal-nfse-prestadas.html', dia='2026-12-21T12:00:00')
        p.click('.nt-emp[data-id="c2"] .nt-emp-nome button'); p.wait_for_selector('.nt-emp[data-id="c2"] table.nt', timeout=3000)
        ok(focos(p)['dominio'] == '0' and p.locator('.nt-conf').count() == 0 and 'No Domínio, até agora, R$ 400,00 de serviços em novembro de 2026: o mês fecha com o PGDAS, até 21/12/2026.' in p.inner_text('.nt-emp[data-id="c2"] .nt-emp-corpo'),
           'no dia do prazo do PGDAS, o mês ainda não é conferido, e o Domínio de agora fica dentro da empresa')
        p.close()
        p = nova('fiscal-nfse-prestadas.html', antes="window.__mockErroTabela = { dominio_mensal: 'connection reset' };")
        ok(focos(p)['dominio'] == '—' and empresas(p) == ['c1', 'c2'] and 'Não consegui conferir as notas com o Domínio agora.' in p.inner_text('#leitura'), 'sem o Domínio, as notas ficam e a tela diz')
        p.click('#focos [data-foco="dominio"]')
        ok('Não consegui conferir as notas com o Domínio agora.' in p.inner_text('#lista'), 'e o foco não diz que está tudo certo')
        p.close()

        print('13. O que a empresa reteve nas tomadas')
        p = nova('fiscal-nfse-tomadas.html')
        f = focos(p)
        ok(f == {'todas': '4', 'retencao': '2', 'depois': '1', 'recolher': '1', 'sem_leitura': '2'}, f'os números dos focos ({f})')
        p.click('#focos [data-foco="recolher"]')
        ok(empresas(p) == ['c5'], f'só a que falta: a paga e a que venceu depois da consulta, não ({empresas(p)})')
        t = p.inner_text('.nt-emp[data-id="c5"] .nt-conf')
        ok(t == 'Retido na nota e sem pagamento na Receita até 24/11: INSS de 07, 09 e 10/2026 (R$ 99,00). Tem nota com INSS retido e não tem a EFD-Reinf ligada em Obrigações fiscais. Ligar a EFD-Reinf', f'o que falta ({t!r})')
        ok(p.get_attribute('.nt-emp[data-id="c5"] .nt-conf a', 'href') == 'fiscal-obrigacoes.html?obrigacao=oRe&faltam=1', 'o caminho pra ligar a obrigação')
        p.click('.nt-emp[data-id="c5"] .nt-emp-nome button'); p.wait_for_selector('.nt-emp[data-id="c5"] table.nt-ret', timeout=3000)
        rr = p.eval_on_selector_all('.nt-emp[data-id="c5"] table.nt-ret tbody tr', 'trs => trs.map(t => [...t.cells].map(c => c.textContent.trim()).join(" | "))')
        ok(rr == ['INSS | 07/2026 | R$ 33,00 | 20/08/2026 | Venceu em 20/08/2026, sem pagamento na Receita até 24/11/2026', 'INSS | 09/2026 | R$ 33,00 | 20/10/2026 | Venceu em 20/10/2026, sem pagamento na Receita até 24/11/2026',
           'INSS | 10/2026 | R$ 33,00 | 19/11/2026 | Venceu em 19/11/2026, sem pagamento na Receita até 24/11/2026', 'INSS | 11/2026 | R$ 33,00 | 18/12/2026 | Venceu em 18/12/2026; a consulta dos pagamentos vai até 24/11/2026, a próxima diz'],
           f'a tabela: o que falta e o do mês da tela, sem o pago ({rr})')
        p.click('#focos [data-foco="todas"]')
        p.click('.nt-emp[data-id="c1"] .nt-emp-nome button'); p.wait_for_selector('.nt-emp[data-id="c1"] table.nt-ret', timeout=3000)
        r1 = p.inner_text('.nt-emp[data-id="c1"] table.nt-ret tbody')
        ok('IR' in r1 and 'R$ 15,00' in r1 and 'R$ 46,50' in r1 and '18/12/2026' in r1, f'a do mês, na empresa sem nada a conferir ({r1!r})')
        p.close()
        p = nova('fiscal-nfse-tomadas.html', antes="window.__mockErroTabela = { receita_pagamentos: 'connection reset' };")
        ok(focos(p)['recolher'] == '—' and len(empresas(p)) == 4 and p.locator('.nt-conf').count() == 0 and 'Não consegui conferir as retenções com a Receita agora.' in p.inner_text('#leitura'), 'sem a Receita, as notas ficam e a tela diz')
        p.close()
        p = nova('fiscal-nfse-tomadas.html?foco=recolher&empresa=c5', largura=390)
        p.wait_for_selector('.nt-emp[data-id="c5"] table.nt-ret', timeout=4000)
        larg = p.evaluate('() => [document.documentElement.scrollWidth, innerWidth]')
        cartoes = p.eval_on_selector_all('#focos .fa-focus-card', 'cs => cs.map(c => Math.round(c.getBoundingClientRect().width))')
        ok(larg[0] <= larg[1] and len(cartoes) == 5 and cartoes[4] > cartoes[0] * 1.8, f'no celular, nada passa da tela e o quinto cartão ocupa a linha ({larg}, {cartoes})')
        p.close()

        b.close()
    srv.shutdown()
    for e in erros:
        ok(False, 'erro de JavaScript: ' + e)
    print(f'\n{falhas} FALHA(S)' if falhas else '\nTudo certo.')
    sys.exit(1 if falhas else 0)

if __name__ == '__main__':
    main()
