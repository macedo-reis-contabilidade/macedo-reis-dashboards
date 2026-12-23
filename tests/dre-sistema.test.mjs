// A DRE do cliente com os números que o sistema já tem (assets/js/dre-sistema.js, 23/12/2026): node tests/dre-sistema.test.mjs
// As empresas e os números são INVENTADOS; as contas, feitas à mão nos comentários.
import * as M from '../assets/js/dre-sistema.js';

let falhas = 0;
const chk = (msg, cond, visto) => { console.log((cond ? '  ✓ ' : '  ✗ ') + msg + (cond ? '' : ' → ' + JSON.stringify(visto))); if (!cond) falhas++; };
const igual = (msg, veio, quero) => chk(msg, JSON.stringify(veio) === JSON.stringify(quero), veio);
const HOJE = '2026-12-23';
const linha = (r, id) => r.linhas.find(l => l.id === id) || null;
const valor = (r, id) => (linha(r, id) || {}).valor;

// um mês do Domínio: as vendas (mercadoria, serviço, devolução), as compras e a folha
const D = (competencia, x = {}) => ({ codigo: 501, competencia, receita_mercadorias: 0, receita_servicos: 0, devolucoes: 0, compras: 0, servicos_tomados: 0, ativo_e_consumo: 0, salarios: 0, decimo_terceiro: 0, pro_labore_valor: 0, fgts: 0,
  inss_empresa: 0, inss_rat: 0, inss_terceiros: 0, ...x, receita_bruta: x.receita_bruta ?? (x.receita_mercadorias || 0) + (x.receita_servicos || 0) - (x.devolucoes || 0) });
// o DAS de um mês, pago no mês seguinte
const das = (c, principal, x = {}) => { const [a, m] = c.split('-').map(Number), venc = (m === 12 ? a + 1 : a) + '-' + String(m === 12 ? 1 : m + 1).padStart(2, '0') + '-20';
  return { numero_documento: 'd' + c, tipo_codigo: '9', tipo: 'DAS', referencia: null, periodo_apuracao: c + '-01', vencimento: venc, arrecadado_em: venc, valor_principal: principal, valor_multa: 0, valor_juros: 0, valor_total: principal, partes: [], ...x }; };
const SEM = { em: null, abertos: [], valor: 0, fora: [], esperando: [], pagosDepois: [] };
const base = (x = {}) => ({ mensal: [], guias: [], lidas: { de: '2025-01-01', ate: '2026-11-24' }, boletos: [], das: SEM, falhas: [], ...x });

console.log('Os períodos:');
{
  const pm = M.mesesDoDominio([D('2026-03', { receita_mercadorias: 100 }), D('2026-11', { receita_mercadorias: 100 })]);
  const p = M.periodosDaDre(HOJE, pm);
  igual('os meses: do último fechado ao primeiro com números', [p.meses[0].id, p.meses[p.meses.length - 1].id, p.meses.length], ['2026-11', '2026-03', 9]);
  igual('vários: o ano e os últimos meses', p.varios.map(v => v.id), ['ano', 'm12', 'm6', 'm4', 'm3']);
  igual('abre no ano, no fim de dezembro', [M.periodoInicial(HOJE, pm).id, M.periodoInicial(HOJE, pm).ate], ['ano', '2026-11']);
  igual('a empresa que chegou no último mês fechado abre nele', M.periodoInicial(HOJE, M.mesesDoDominio([D('2026-11', { compras: 10 })])).id, '2026-11');
  igual('o texto do período', [M.textoDoPeriodo('2026-01', '2026-11', true), M.textoDoPeriodo('2026-01', '2026-11', false), M.textoDoPeriodo('2026-11', '2026-11', true)], ['Janeiro a novembro de 2026 (média por mês)', 'Janeiro a novembro de 2026', 'Novembro de 2026']);
  igual('dois códigos no mesmo mês: o maior de cada número', M.mesesDoDominio([D('2026-11', { compras: 10, salarios: 5 }), D('2026-11', { compras: 7, salarios: 9 })]).get('2026-11').salarios, 9);
}

console.log('O comércio do Simples, de setembro a novembro:');
{
  // vendas 30.000 + 33.000 + 35.000 = 98.000; devoluções 500; DAS: setembro pago (2.000,00 de principal), outubro em aberto
  // (2.310,50) e novembro sem guia: a média (4.310,50 ÷ 62.500 de faturamento = 6,8968%) sobre 35.000 = 2.413,88
  const mensal = [
    D('2026-09', { receita_mercadorias: 30000, devolucoes: 500, compras: 18000, salarios: 4000, fgts: 320, pro_labore_valor: 1621, servicos_tomados: 300 }),
    D('2026-10', { receita_mercadorias: 32000, receita_servicos: 1000, compras: 19000, salarios: 4200, fgts: 336, pro_labore_valor: 1621, ativo_e_consumo: 900 }),
    D('2026-11', { receita_mercadorias: 35000, compras: 21000, salarios: 4000, decimo_terceiro: 2000, fgts: 480, pro_labore_valor: 1621 })
  ];
  const dados = base({ mensal, guias: [das('2026-09', 2000, { valor_multa: 100, valor_juros: 20, valor_total: 2120 })], das: { ...SEM, abertos: [{ c: '2026-10', v: 2310.5, venc: '2026-11-20', parte: false }] },
    boletos: [{ competencia: '2026-09', valor: 500, itens_extras: [], status: 'pago' }, { competencia: '2026-10', valor: 500, itens_extras: [{ descricao: 'alteração', valor: 250 }], status: 'enviado' }] });
  const r = M.numerosDoSistema({ regime: 'Simples Nacional', dados, de: '2026-09', ate: '2026-11' });
  igual('as linhas, na ordem da DRE', r.linhas.map(l => l.nome), ['C/ NOTAS', 'DEVOLUÇÕES', 'C.M.V', 'SIMPLES NACIONAL (DAS)', 'SALÁRIOS', 'FGTS', 'PRÓ-LABORE', 'HONORÁRIOS']);
  igual('as vendas, as devoluções e as compras do período', [valor(r, 'vendas'), valor(r, 'devolucoes'), valor(r, 'compras')], [98000, 500, 58000]);
  igual('o DAS: o pago sem a multa, o em aberto e o estimado', valor(r, 'das'), 6724.38);
  igual('a linha do DAS diz qual mês está em aberto e qual é estimado', [linha(r, 'das').de, linha(r, 'das').obs, linha(r, 'das').est],
    ['Receita', 'a guia de cada mês, sem a multa e os juros; outubro de 2026 em aberto na Receita, com a multa e os juros; novembro de 2026 estimado em 6,9% da venda', true]);
  igual('a folha com o 13º pago no período', [valor(r, 'salarios'), linha(r, 'salarios').obs], [14200, 'a folha, com as férias, as rescisões e o 13º pago no período']);
  igual('o FGTS e o pró-labore; sem INSS da empresa no Simples', [valor(r, 'fgts'), valor(r, 'prolabore'), linha(r, 'inss'), linha(r, 'inss_pro')], [1136, 4863, null, null]);
  igual('o honorário: o boleto com os extras, e o mês sem boleto pela mensalidade (não pelo mês com o extra)', [valor(r, 'honorarios'), linha(r, 'honorarios').obs], [1750, 'os boletos do escritório; novembro de 2026 pela mensalidade']);
  igual('os serviços de terceiros e o imobilizado viram pergunta, não linha', r.perguntas, ['As notas do período também têm R$ 300,00 de serviços de terceiros e R$ 900,00 de imobilizado e de uso e consumo: veja com o cliente em que linha entram.'.replace(/R\$ /g, 'R$ ')]);
  const m = M.numerosDoSistema({ regime: 'Simples Nacional', dados, de: '2026-09', ate: '2026-11', media: true });
  igual('a média por mês é o total dividido pelos meses', [valor(m, 'vendas'), valor(m, 'das'), valor(m, 'honorarios'), m.periodo], [32666.67, 2241.46, 583.33, 'Setembro a novembro de 2026 (média por mês)']);
  const um = M.numerosDoSistema({ regime: 'Simples Nacional', dados, de: '2026-09', ate: '2026-09' });
  igual('um mês só: o dele, sem estimar nada', [valor(um, 'vendas'), valor(um, 'das'), linha(um, 'das').est, um.periodo], [30000, 2000, undefined, 'Setembro de 2026']);
  const parte = M.numerosDoSistema({ regime: 'Simples Nacional', dados: { ...dados, das: { ...SEM, abertos: [{ c: '2026-09', v: 400, venc: '2026-10-20', parte: true }] } }, de: '2026-09', ate: '2026-09' });
  igual('o DAS pago em parte: o pago mais o que falta', valor(parte, 'das'), 2400);
  const semNada = M.numerosDoSistema({ regime: 'Simples Nacional', dados: { ...dados, guias: [], das: SEM }, de: '2026-09', ate: '2026-11' });
  chk('sem guia nenhuma, o DAS fica de fora com o aviso, nunca zero', !linha(semNada, 'das') && semNada.avisos.some(a => a.includes('DAS do período não está no sistema')), semNada.avisos);
  const irma = M.numerosDoSistema({ regime: 'Simples Nacional', dados, de: '2026-09', ate: '2026-11', irmas: 1 });
  chk('com a filial no cadastro, os impostos da empresa inteira ficam de fora, com o porquê', !linha(irma, 'das') && !linha(irma, 'parcelamentos') && irma.avisos[0].startsWith('A empresa tem outro CNPJ'), irma.avisos);
  const pelaApuracao = M.numerosDoSistema({ regime: 'Simples Nacional', dados: { ...dados, mensal: mensal.map(x => ({ ...x, receita_simples: x.receita_bruta * 2 })) }, de: '2026-09', ate: '2026-11' });
  chk('a apuração do Simples maior que a venda deste CNPJ também é filial', !linha(pelaApuracao, 'das'), pelaApuracao.linhas);
}

console.log('O Presumido:');
{
  // o PIS e a Cofins apurados em setembro e outubro (3,65% de 20.000 = 730,00 em cada um); novembro pela média: 3,65% de 30.000
  // = 1.095,00. O IRPJ e a CSLL do 3º trimestre, no mês de setembro: 1.368,00 sobre 60.000 de venda = 2,28%
  const pc = v => ({ pis_apurado: v * 0.0065, cofins_apurada: v * 0.03, pis_cofins_a_recolher: v * 0.0365 });
  const mensal = [
    D('2026-07', { receita_mercadorias: 20000, ...pc(20000) }), D('2026-08', { receita_mercadorias: 20000, ...pc(20000) }),
    D('2026-09', { receita_mercadorias: 20000, ...pc(20000), irpj_apurado: 720, csll_apurada: 648, apuracao_trimestral: true, icms_saidas: 3400, icms_compras: 1200, pro_labore_valor: 2000, inss_empresa: 1400, inss_rat: 100, inss_terceiros: 290, salarios: 5000, fgts: 400 }),
    D('2026-10', { receita_mercadorias: 20000, ...pc(20000), apuracao_trimestral: true, icms_saidas: 3400, icms_compras: 4000 }),
    D('2026-11', { receita_mercadorias: 30000, icms_saidas: 5100, icms_compras: 1000 })
  ];
  const r = M.numerosDoSistema({ regime: 'Lucro Presumido', dados: base({ mensal }), de: '2026-09', ate: '2026-11' });
  igual('o PIS e a Cofins separados, com o mês sem apuração pela média', [valor(r, 'pis'), valor(r, 'cofins'), linha(r, 'piscofins')], [455, 2100, null]);
  igual('a linha diz qual mês é estimado', linha(r, 'cofins').obs, 'a apuração do Domínio; novembro de 2026 pela média dos outros meses');
  igual('o IRPJ e a CSLL pela parte da venda da última apuração (o trimestre vale pelos três meses)', [valor(r, 'irpj'), linha(r, 'irpj').obs], [1596, '2,28% da venda, pelas últimas apurações, sem o adicional do IRPJ']);
  igual('o ICMS das vendas menos o das compras, a conferir', [valor(r, 'icms'), linha(r, 'icms').conferir], [5700, true]);
  igual('o INSS da empresa com o do pró-labore à parte (20% de 2.000)', [valor(r, 'inss'), valor(r, 'inss_pro')], [1390, 400]);
  chk('nada de DAS no Presumido', !linha(r, 'das'), r.linhas);
  const real = M.numerosDoSistema({ regime: 'Lucro Real', dados: base({ mensal: mensal.map(x => ({ ...x, pis_cofins_a_recolher: x.pis_cofins_a_recolher == null ? null : x.pis_cofins_a_recolher / 2 })) }), de: '2026-09', ate: '2026-11' });
  igual('no Real, o a recolher (já com os créditos) numa linha só, e sem o IRPJ', [valor(real, 'piscofins'), linha(real, 'pis'), linha(real, 'irpj'), real.avisos.some(a => a.startsWith('No Lucro Real'))], [1277.5, null, null, true]);
}

console.log('O MEI, os parcelamentos e quem o Domínio não tem:');
{
  const mei = M.numerosDoSistema({ regime: 'MEI', dados: base({ guias: [das('2026-09', 86.05), das('2026-10', 86.05)] }), de: '2026-09', ate: '2026-11' });
  igual('a guia do MEI vale também sem o Domínio, e o mês que falta é a última', [valor(mei, 'das'), linha(mei, 'das').nome, linha(mei, 'das').est], [258.15, 'DAS DO MEI', true]);
  chk('com o aviso de que as notas e a folha não estão lá', mei.avisos[0] === 'O Domínio não tem as notas nem a folha desta empresa.', mei.avisos);
  const cego = M.numerosDoSistema({ regime: 'Simples Nacional', dados: base({ guias: [das('2026-09', 900)] }), de: '2026-09', ate: '2026-11' });
  chk('no Simples sem o Domínio, faltando a guia de um mês, o DAS não sai pela metade', !linha(cego, 'das'), cego.linhas);
  // a parcela do parcelamento vence dentro do mês da apuração (não é o DAS do mês); novembro só foi lido até o dia 24
  const parcela = (dia, v) => ({ numero_documento: 'p' + dia, tipo_codigo: '9', tipo: 'DAS', referencia: null, periodo_apuracao: dia, vencimento: dia, arrecadado_em: dia, valor_total: v, valor_principal: v, valor_multa: 0, valor_juros: 0, partes: [] });
  const p = M.numerosDoSistema({ regime: 'Simples Nacional', dados: base({ mensal: [D('2026-09', { compras: 1 }), D('2026-10', { compras: 1 }), D('2026-11', { compras: 1 })], guias: [parcela('2026-09-30', 310), parcela('2026-10-31', 315)] }), de: '2026-09', ate: '2026-11' });
  igual('as parcelas pagas, e o mês ainda não lido pela última', [valor(p, 'parcelamentos'), linha(p, 'parcelamentos').obs, linha(p, 'parcelamentos').g], [940, 'as parcelas pagas à Receita e à PGFN; novembro de 2026 pela última parcela', 'dividas']);
  const novo = M.numerosDoSistema({ regime: 'Simples Nacional', dados: base({ mensal: [D('2026-10', { receita_mercadorias: 1000, compras: 1500 }), D('2026-11', { compras: 200 })] }), de: '2026-01', ate: '2026-11', media: true });
  igual('a empresa que chegou no meio: o período é do primeiro mês em diante', [novo.de, valor(novo, 'compras'), novo.periodo], ['2026-10', 850, 'Outubro a novembro de 2026 (média por mês)']);
  chk('com os avisos: de quando são os números, o mês sem venda e as compras acima das vendas', ['começam em outubro de 2026', 'Nenhuma venda em novembro de 2026', 'As compras passam das vendas'].every(t => novo.avisos.some(a => a.includes(t))), novo.avisos);
  const vazio = M.numerosDoSistema({ regime: 'Isento', dados: base(), de: '2026-01', ate: '2026-11' });
  igual('sem nada, nenhuma linha', [vazio.linhas, vazio.avisos.length], [[], 1]);
}

console.log('A leitura que falha:');
{
  const r = M.numerosDoSistema({ regime: 'Simples Nacional', dados: base({ mensal: [D('2026-11', { receita_mercadorias: 100 })], falhas: ['guias', 'boletos'] }), de: '2026-11', ate: '2026-11' });
  chk('o que depende dela fica de fora, com o aviso (nunca zero)', !linha(r, 'das') && !linha(r, 'parcelamentos') && r.avisos[0] === 'Não consegui ler as guias pagas nem os boletos do escritório agora: o que depende disso ficou de fora.', r.avisos);
  // o banco de mentira: a tabela que dá erro vira o id dela em `falhas`
  const banco = erros => { const q = t => { const o = { data: [], error: erros.includes(t) ? { message: 'x' } : null }; const c = new Proxy(() => {}, { get: (_, k) => (k === 'then' ? (f, g) => Promise.resolve(o).then(f, g) : () => c) }); return c; };
    return { from: t => ({ select: () => ({ eq: () => q(t) }) }), todasLinhas: f => f(), rpc: async () => (erros.includes('rpc') ? { data: null, error: { message: 'x' } } : { data: [], error: null }) }; };
  igual('tudo lido', (await M.lerSistema(banco([]), 'c1')).falhas, []);
  igual('cada leitura com o seu nome, sem repetir', (await M.lerSistema(banco(['dominio_mensal', 'receita_pagamentos', 'receita_empresas', 'cobrancas_mensais', 'rpc']), 'c1')).falhas, ['dominio', 'guias', 'boletos', 'das']);
}

console.log('As linhas dentro da DRE:');
{
  const dre = () => ({ receita: [{ nome: 'C/ NOTAS', valor: null }, { nome: 'S/ NOTAS', valor: null }], desp_var: [{ nome: 'ICMS', valor: null }, { nome: 'PIS', valor: null }], desp_adm: [{ nome: 'ENERGIA', valor: 200 }, { nome: 'Honorários', valor: 450 }], dividas: [{ nome: 'PARCELAMENTOS', valor: null }] });
  const l = (id, g, nome, valor, x = {}) => ({ id, g, nome, valor, de: 'Domínio', obs: 'x', ...x });
  const ls = [l('vendas', 'receita', 'C/ NOTAS', 1000), l('das', 'desp_var', 'SIMPLES NACIONAL (DAS)', 70, { de: 'Receita', est: true }), l('honorarios', 'desp_adm', 'HONORÁRIOS', 500), l('parcelamentos', 'dividas', 'PARCELAMENTOS', 30)];
  const antes = dre();
  igual('a que já tem outro número digitado vem desmarcada; as outras, marcadas', ls.map(x => M.vemMarcada(antes, x)), [true, true, false, true]);
  igual('e diz o que está lá', M.comoEsta(antes, ls[2]), { valor: 450, digitado: true });
  igual('a que pede conferência vem desmarcada', M.vemMarcada(antes, l('icms', 'desp_var', 'ICMS', 5, { conferir: true })), false);
  const { grupos: g, mudou } = M.porNaDre(antes, [ls[0], ls[1], ls[3]], ls);
  igual('entram as marcadas: a do modelo no lugar dela e a dos impostos em cima', [mudou, g.receita[0], g.desp_var.map(x => x.nome), g.desp_var[0]],
    [3, { nome: 'C/ NOTAS', valor: 1000, de: 'Domínio', obs: 'x' }, ['SIMPLES NACIONAL (DAS)', 'ICMS', 'PIS'], { nome: 'SIMPLES NACIONAL (DAS)', extra: true, valor: 70, de: 'Receita', obs: 'x', est: true }]);
  igual('a desmarcada e a digitada ficam como estavam, e a DRE de antes não muda', [g.desp_adm, antes.receita[0].valor], [[{ nome: 'ENERGIA', valor: 200 }, { nome: 'Honorários', valor: 450 }], null]);
  // outra puxada, de outro período, sem o DAS nem os parcelamentos: os de antes saem, pra não misturar os dois
  const outras = [l('vendas', 'receita', 'C/ NOTAS', 2000)];
  igual('a puxada seguinte diz o que sai', M.deOutraPuxada(g, outras).map(x => [x.nome, x.valor]), [['SIMPLES NACIONAL (DAS)', 70], ['PARCELAMENTOS', 30]]);
  const { grupos: h } = M.porNaDre(g, outras);
  igual('e tira: a linha do modelo fica em branco, a que o sistema pôs sai inteira', [h.receita[0].valor, h.desp_var.map(x => x.nome), h.dividas], [2000, ['ICMS', 'PIS'], [{ nome: 'PARCELAMENTOS', valor: null }]]);
  igual('puxar de novo o mesmo não repete a linha', M.porNaDre(g, ls).grupos.desp_var.map(x => x.nome), ['SIMPLES NACIONAL (DAS)', 'ICMS', 'PIS']);
  igual('escrita por cima, deixa de ser do sistema', M.digitada(g.desp_var[0], 80), { nome: 'SIMPLES NACIONAL (DAS)', valor: 80 });
  igual('do banco, volta com a fonte; o que não é número volta em branco e sem fonte', [M.lerLinha(g.desp_var[0]), M.lerLinha({ nome: 'X', valor: 'abc', de: 'Domínio' }), M.lerLinha({ nome: 'Y', valor: 0 }), M.lerLinha(null)],
    [{ nome: 'SIMPLES NACIONAL (DAS)', valor: 70, extra: true, de: 'Receita', obs: 'x', est: true }, { nome: 'X', valor: null }, { nome: 'Y', valor: 0 }, { nome: '', valor: null }]);
  igual('as notas do relatório: de onde vieram e o asterisco', M.notasDoRelatorio(g), ['Os valores das notas fiscais e dos impostos são dos registros do escritório; os demais foram informados pelo cliente.', '* Inclui meses estimados, sujeitos a ajuste.']);
  igual('tudo digitado, nenhuma nota', M.notasDoRelatorio(dre()), []);
}

console.log('O valor digitado:');
igual('com ponto, vírgula, R$ ou só o número', ['1.234,56', 'R$ 1.234', '1234.5', '1234,5', '12.345.678', '0', ' 7 '].map(M.lerValor), [1234.56, 1234, 1234.5, 1234.5, 12345678, 0, 7]);
igual('em branco é null; o que não é valor, undefined', [M.lerValor(''), M.lerValor(null), M.lerValor('12a'), M.lerValor('-5'), M.lerValor('1,2,3'), M.lerValor(',')].map(v => (v === undefined ? 'não é' : v)), [null, null, 'não é', 'não é', 'não é', 'não é']);
igual('de volta na tela', [M.mostrarValor(1234.5), M.mostrarValor(0), M.mostrarValor(null)], ['1.234,50', '0,00', '']);

console.log(falhas ? `\n${falhas} checagem(ns) falharam.` : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
