// Teste da recomendação do sistema na Reforma (assets/js/rt-triagem.js, 17/12/2026) e das janelas da opção
// (assets/js/rt-prazos.js: faseDaOpcao, textosDaFase): o que fazer em cada caso pelos três cenários do crédito das
// compras e pelas notas de venda, a confiança, o caso conferido à mão, a leitura da triagem gravada, e a fase de cada dia.
// Rodar com: node tests/rt-triagem.test.mjs — casos sintéticos (números inventados, sem dado de cliente).
import { lerTriagem, recomendacao, contarAcoes, tituloDoChip, linhasDosCenarios, comOpcaoPorFora, mil, ACOES, ORDEM_ACOES, ACOES_DO_PRAZO,
  periodoDosMeses, vendasDaFicha, textoDasVendasDaFicha, linkDaApresentacao, lerApresentacoes, APRESENTACOES_CHAVE, FOLGA_DO_CREDITO } from '../assets/js/rt-triagem.js';
import { faseDaOpcao, textosDaFase, janelasDoAno, ultimoDiaUtil, RT_PRAZO } from '../assets/js/rt-prazos.js';

let falhas = 0;
const ok = (cond, msg) => { if (!cond) { falhas++; console.error('  ✗ ' + msg); } else console.log('  ✓ ' + msg); };

const ID = n => '00000000-0000-4000-8000-' + String(n).padStart(12, '0');
const comOpcao = { status: 'opcao_registrada', decisao: 'por_fora' };
const semOpcao = { status: 'decidido', decisao: 'por_dentro' };
const tri = casos => lerTriagem({ v: 1, feito_em: '2026-12-17', notas: 'set a nov/2026', casos });
const cen = (pior, real, melhor) => ({ pior, real, melhor });

console.log('A leitura da triagem gravada:');
{
  ok(lerTriagem(null) === null && lerTriagem({ v: 2, casos: {} }) === null && lerTriagem({ v: 1 }) === null, 'fora do formato (sem v: 1 ou sem os casos): nada');
  const t = tri({
    [ID(1)]: { cn: '4712', cen: cen([1, 2, 3, 4], [5, 6, 7, 8], [9, 10, 11, 12]), lim: 1000, forn: [3, 100, 50, 50, 0], ven: [10, 1, 2, 3, 4] },
    'nao-e-uuid': { cn: '4712' },
    [ID(2)]: { cn: 47, cen: { real: ['x'] }, forn: [1, 2, 3], esp: { acao: 'apagar', conf: 'muita', motivo: '  um motivo  ', fatores: ['a', 7, ''], avisar: 3 } }
  });
  ok(t.casos.size === 2 && !t.casos.has('nao-e-uuid'), 'a chave que não é o id de um caso fica de fora');
  const d1 = t.casos.get(ID(1));
  ok(d1.cen.real.dif === 5 && d1.cen.real.pe === 6 && d1.forn.regular === 50 && d1.ven.cobertura === 4, 'os números de cada cenário, dos fornecedores e das vendas');
  const d2 = t.casos.get(ID(2));
  ok(d2.cn === '' && d2.cen === null && d2.forn === null, 'o CNAE que não é texto, o cenário sem número e os fornecedores fora do formato ficam vazios');
  ok(d2.esp.acao === null && d2.esp.conf === null && d2.esp.motivo === 'um motivo' && d2.esp.fatores.join('|') === 'a' && d2.esp.avisar === null,
    'o caso conferido à mão: a ação e a confiança que não existem ficam de fora; os textos, aparados');
  ok(t.feitoEm === '2026-12-17' && t.notasDe === 'set a nov/2026', 'quando foi feita e de que notas');
}

console.log('O que fazer, caso a caso:');
{
  const t = tri({
    // varejo: por fora R$ 8 mil mais caro, só compensaria com 85% das vendas pra empresa (o consumidor compra)
    [ID(1)]: { cn: '4712', cen: cen([15000, 90, 15, 15], [8000, 85, 60, 20], [7000, 80, 70, 100]), vmin: 7500, vmax: 9000, lim: 1500, forn: [50, 100000, 80, 20, 0] },
    // empate: abaixo do limiar
    [ID(2)]: { cn: '4712', cen: cen([5000, 90, 15, 15], [1200, 70, 60, 20], [900, 60, 70, 100]), vmin: 800, vmax: 1600, lim: 1500 },
    // serviço com as NFS-e: 100% das vendas pra empresas, acima do limite de 60%
    [ID(3)]: { cn: '7020', cen: cen([6000, 70, null, 15], [5000, 60, null, 15], [5000, 60, null, 100]), vmin: 4800, vmax: 5200, lim: 1000, ven: [20000, 100, 0, 0, 90] },
    // serviço com as NFS-e: 30% pra empresas, abaixo do limite de 60%
    [ID(4)]: { cn: '7020', cen: cen([6000, 70, null, 15], [5000, 60, null, 15], [5000, 60, null, 100]), vmin: 4800, vmax: 5200, lim: 1000, ven: [20000, 30, 70, 0, 90] },
    // indústria: por fora mais barato em todos os cenários
    [ID(5)]: { cn: '2539', cen: cen([-1000, null, 15, 15], [-9000, null, 90, 50], [-10000, null, 99, 100]), vmin: -12000, vmax: -6000, lim: 1500 },
    // por fora mais barato com os fornecedores de hoje, mas mais caro com todos no Simples por dentro
    [ID(6)]: { cn: '2539', cen: cen([3000, 90, 15, 15], [-4000, null, 90, 50], [-5000, null, 99, 100]), vmin: -6000, vmax: -2000, lim: 1500 },
    // por fora mais barato, mas a vantagem some nas variações
    [ID(7)]: { cn: '4711', cen: cen([16000, 83, 11, 15], [-2000, null, 70, 60], [-2200, null, 77, 100]), vmin: -2700, vmax: 3200, lim: 1000 },
    // restaurante: o cliente não ganha crédito (pe null)
    [ID(8)]: { cn: '5611', cen: cen([7000, null, 13, 15], [5000, null, 80, 20], [4900, null, 86, 100]), vmin: 4900, vmax: 5300, lim: 1000 },
    // B2B sem as notas de venda (não é varejo): confiança média, e o que falta é a parte das vendas pra empresa
    [ID(9)]: { cn: '3299', cen: cen([33000, 93, 15, 15], [22000, 62, 85, 21], [19000, 55, 99, 100]), vmin: 21000, vmax: 24000, lim: 1300 },
    // com os fornecedores do Simples optando por fora, a diferença cai pra baixo do limiar: a confiança cai um nível
    [ID(10)]: { cn: '4759', cen: cen([4900, 87, 15, 15], [4450, 79, 15, 66], [870, 15, 100, 100]), vmin: 4370, vmax: 4520, lim: 1000, forn: [30, 66000, 3, 96, 1] }
  });
  const r = (n, c = comOpcao) => recomendacao({ id: ID(n), ...c }, t.casos.get(ID(n)));
  const r1 = r(1);
  ok(r1.acao === 'cancelar' && r1.lado === 'dentro' && r1.conf === 'alta' && r1.motivo.includes('R$ 8 mil a mais') && r1.motivo.includes('o consumidor'),
    'varejo com a opção, R$ 8 mil mais caro por fora: cancelar, confiança alta, quem compra é o consumidor');
  ok(r1.fatores.some(f => f.includes('80% do regime regular, 20% do Simples e 0% MEI')) && r1.fatores.some(f => f.startsWith('Crédito das compras nos três cenários')),
    'o porquê: os fornecedores por regime e os três cenários');
  ok(r1.fatores.some(f => f.includes('notas de venda não estão no sistema')), 'sem as notas de venda, o porquê diz que elas ficam na Domínio');
  const r2 = r(2);
  ok(r2.acao === 'cancelar' && r2.conf === 'baixa' && r2.motivo.startsWith('Empate'), 'empate abaixo do limiar: cancelar, confiança baixa');
  const r3 = r(3);
  ok(r3.acao === 'conferir' && r3.lado === 'depende' && r3.conf === 'media' && r3.padrao === 'cancelar' && r3.falta.some(f => f.includes('regime dos maiores clientes')),
    'as NFS-e dão 100% pra empresas, acima do limite: conferir o regime dos clientes; sem a resposta, cancelar');
  ok(r3.fatores.some(f => f.includes('100% para empresas, 0% para pessoas')), 'o porquê mostra as vendas pelas NFS-e (com "para", não "pra")');
  const r4 = r(4);
  ok(r4.acao === 'cancelar' && r4.conf === 'alta' && r4.motivo.includes('pelas notas, são 30%'), 'as NFS-e dão 30% pra empresas, longe dos 60%: cancelar, confiança alta');
  const r5 = r(5);
  ok(r5.acao === 'manter' && r5.lado === 'fora' && r5.conf === 'alta', 'por fora mais barato em todos os cenários: manter por fora, confiança alta');
  const r6 = r(6);
  ok(r6.acao === 'manter' && r6.conf === 'media' && r6.fatores.some(f => f.includes('depende de seguir comprando do regime regular')),
    'por fora mais barato só com os fornecedores de hoje: manter, confiança média, depende de seguir comprando do regime regular');
  const r7 = r(7);
  ok(r7.acao === 'cancelar' && r7.lado === 'dentro' && r7.conf === 'baixa' && r7.motivo.includes('a vantagem some'), 'a vantagem de por fora some nas variações: por dentro (cancelar), confiança baixa');
  const r8 = r(8);
  ok(r8.acao === 'cancelar' && r8.conf === 'alta' && r8.motivo.includes('LC 214, art. 276'), 'restaurante: o cliente não ganha crédito (LC 214, art. 276)');
  const r9 = r(9);
  ok(r9.acao === 'cancelar' && r9.conf === 'media' && r9.falta.some(f => f.includes('as notas de venda estão na Domínio')), 'B2B sem as notas de venda: cancelar, confiança média, falta a parte das vendas pra empresa');
  const r10 = r(10, semOpcao);
  ok(r10.acao === 'nada' && r10.conf === 'media' && r10.fatores.some(f => f.includes('cai para R$ 870')) && r10.falta.some(f => f.includes('optar por fora')),
    'sem a opção, por dentro: nada a fazer; com os fornecedores do Simples por fora, a diferença cai e a confiança desce um nível');
  ok(r(5, semOpcao).acao === 'avaliar', 'sem a opção e por fora mais barato: avaliar na próxima janela');
  ok(r(1, { status: 'decidido', decisao: 'por_fora' }).acao === 'cancelar', 'decidido por fora (sem a opção marcada como registrada) também conta como a opção');
  ok(recomendacao({ id: ID(99), ...comOpcao }, undefined) === null, 'sem a triagem do caso: nenhuma recomendação');
  ok(contarAcoes([r1, r2, r3, r5, r10, null]).cancelar === 2 && contarAcoes([r1, r2, r3, r5, r10]).nada === 1 && ORDEM_ACOES[0] === 'cancelar', 'a contagem por ação, na ordem do prazo');
  ok(tituloDoChip(r3).endsWith('Sem a resposta até o prazo, cancelar.') && !tituloDoChip(r1).includes('Sem a resposta'), 'o título do chip: o "sem a resposta, cancelar" só no conferir');
  const linhas = linhasDosCenarios(r1);
  ok(linhas.length === 3 && linhas[0].rotulo === 'Todos os fornecedores no Simples por dentro' && linhas[1].texto === 'R$ 8 mil a mais' && linhas[1].limite === 'acima de 85% das vendas'
    && linhas[2].bens === '70%' && linhas[2].servicos === '100%', 'as três linhas dos cenários');
  ok(linhasDosCenarios(r5)[1].limite === 'por fora já compensa' && linhasDosCenarios(r8)[1].limite === 'não compensa (o cliente não ganha crédito)', 'o limite em palavras quando por fora já compensa e quando o cliente não ganha crédito');
  ok(mil(84700) === 'R$ 84,7 mil' && mil(-850) === 'R$ 850' && mil(1000) === 'R$ 1 mil', 'os valores em mil');
  ok(comOpcaoPorFora({ status: 'opcao_registrada', decisao: 'por_dentro' }) && !comOpcaoPorFora({ status: 'decidido', decisao: 'por_dentro' }), 'a opção registrada conta mesmo com a decisão por dentro (falta cancelar)');
}

console.log('O caso conferido à mão:');
{
  const t = tri({
    [ID(1)]: { cn: '8219', esp: { acao: 'portal', lado: 'dentro', conf: 'media', motivo: 'Sem simulação: confira no portal.' } },
    [ID(2)]: { cn: '4712', cen: cen([15000, 90, 15, 15], [8000, 85, 60, 20], [7000, 80, 70, 100]), lim: 1500, esp: { avisar: 'Sai da carteira em 31/12: avise o cliente.' } },
    [ID(3)]: { cn: '4711', cen: cen([82000, 83, 15, 15], [-8800, null, null, 10], [-10500, null, null, 100]), vmin: -16000, vmax: 12000, lim: 3500, esp: { acao: 'manter', lado: 'fora', conf: 'media', motivo: 'Por fora mais barato pela cesta básica.', falta: ['O NCM dos mais vendidos.'] } },
    [ID(4)]: { cn: '8211', esp: { acao: 'nada', lado: 'dentro', conf: 'alta', motivo: 'Empresa baixada: nada a cancelar.' } }
  });
  const r = (n, c) => recomendacao({ id: ID(n), ...c }, t.casos.get(ID(n)));
  ok(r(1, { status: 'triado', decisao: 'pendente' }).acao === 'portal', 'conferir no portal: com a decisão pendente');
  ok(r(1, { status: 'decidido', decisao: 'por_fora' }).acao === 'portal', 'conferir no portal: decidido por fora sem a opção marcada');
  ok(r(1, { status: 'decidido', decisao: 'por_dentro' }).acao === 'nada', 'conferido e gravado por dentro: nada a fazer');
  ok(r(1, comOpcao).acao === 'cancelar', 'a opção estava registrada: cancelar');
  const a = r(2, comOpcao);
  ok(a.acao === 'avisar' && a.fatores[0].startsWith('Sai da carteira'), 'quem sai da carteira: avisar o cliente, com o porquê em primeiro');
  ok(r(2, semOpcao).acao === 'nada', 'sem a opção, nada a avisar');
  const m = r(3, comOpcao);
  ok(m.acao === 'manter' && m.conf === 'media' && m.motivo === 'Por fora mais barato pela cesta básica.' && m.falta.join('|') === 'O NCM dos mais vendidos.', 'manter, com o motivo e o que falta do caso conferido');
  ok(r(3, semOpcao).acao === 'avaliar', 'o caso conferido como "manter", sem a opção: avaliar na próxima janela');
  ok(r(4, comOpcao).acao === 'nada', 'a empresa baixada: nada a fazer, mesmo com a opção');
  ok(ACOES_DO_PRAZO.join() === 'cancelar,conferir,portal,avisar' && Object.keys(ACOES).length === ORDEM_ACOES.length, 'as ações do prazo e a lista das ações');
}

console.log('As vendas da ficha (o relatório de saídas do Domínio no bloco B) e a folga do crédito:');
{
  const meses = ['2026-01', '2026-02', '2026-03', '2026-04', '2026-05', '2026-06', '2026-07', '2026-08'];
  ok(periodoDosMeses(meses) === 'jan a ago/2026' && periodoDosMeses(['2026-09']) === 'set/2026' && periodoDosMeses(['2026-02', '2025-11']) === 'nov/2025 a fev/2026'
    && periodoDosMeses(['2026-13', 'x']) === null && periodoDosMeses(null) === null, 'o período dos meses em palavras (na ordem, com o ano quando muda; o mês que não existe fica de fora)');
  const sim = o => JSON.stringify(o);
  const vendas = { nPJ: 12, meses: meses.map(competencia => ({ competencia, total: 1000 })).concat([{ competencia: '2026-09', total: 0 }]) };
  const comRegime = { sim_obs: sim({ dominio: { vendas, clientesRegime: { regularPct: 80, pjRegularPct: 88.4, cobertura: 97 } } }), pct_clientes_pj: 100 };
  const f1 = vendasDaFicha(comRegime);
  ok(f1 && f1.regime && f1.pj === 88.4 && f1.cobertura === 97 && f1.periodo === 'jan a ago/2026' && f1.clientes === 12,
    'com o regime dos clientes conferido na Receita: a parte das vendas para empresas fora do Simples, o período (sem o mês sem venda) e quantos clientes');
  ok(textoDasVendasDaFicha(f1) === 'Vendas pelo relatório de saídas do Domínio, na ficha (jan a ago/2026, 12 clientes empresa): 88% para empresas fora do Simples, que aproveitam o crédito cheio (o regime conferido na Receita para 97% do valor).',
    'a linha do porquê com o regime');
  const poucoConferido = { sim_obs: sim({ dominio: { vendas, clientesRegime: { pjRegularPct: 88.4, cobertura: 30 } }, procedencia: { pctPJ: { fonte: 'saidas', meses: ['2026-09'] } } }), pct_clientes_pj: 70 };
  const f2 = vendasDaFicha(poucoConferido);
  ok(f2 && !f2.regime && f2.pj === 70 && f2.periodo === 'set/2026', 'o regime conferido em menos de metade do valor não vale: fica o % de clientes empresa do relatório, sem o regime');
  ok(textoDasVendasDaFicha(f2).endsWith('70% para empresas, sem o regime delas conferido.'), 'a linha do porquê sem o regime');
  ok(vendasDaFicha({ sim_obs: sim({ procedencia: { pctPJ: { fonte: 'manual' } } }), pct_clientes_pj: 60 }) === null, 'o % digitado à mão na ficha não conta como medido');
  ok(vendasDaFicha({ sim_obs: '{não é json', pct_clientes_pj: 60 }) === null && vendasDaFicha({}) === null && vendasDaFicha(null) === null, 'a simulação que não se lê, ou nenhuma: nada');
  ok(vendasDaFicha({ sim_obs: sim({ dominio: { clientesRegime: { pjRegularPct: 140, cobertura: 120 } } }) }).pj === 100, 'o % fora da faixa vai pra 0 a 100');

  // a mesma conta (por fora R$ 30 mil mais caro, compensa acima de 60% das vendas), com o que a ficha mede
  const t = tri({ [ID(1)]: { cn: '2539', cen: cen([36000, 72, 15, 15], [30000, 60, 85, 21], [27000, 54, 99, 100]), vmin: 28000, vmax: 32000, lim: 1500 } });
  const comFicha = (pj, cobertura) => recomendacao({ id: ID(1), ...comOpcao, sim_obs: sim({ dominio: { vendas, clientesRegime: { pjRegularPct: pj, cobertura } } }) }, t.casos.get(ID(1)));
  const longe = comFicha(90, 99);
  ok(longe.acao === 'conferir' && longe.lado === 'depende' && longe.conf === 'media' && longe.padrao === 'cancelar'
    && longe.motivo.includes('cerca de R$ 45 mil de crédito a mais (90% das vendas vão para empresas fora do Simples, pelo relatório de saídas do Domínio; o limite é 60%)'),
    'com o regime conferido e as vendas bem acima do limite (90% contra 60%): conferir, e o crédito que os clientes ganhariam (R$ 30 mil ÷ 60 × 90 = R$ 45 mil)');
  ok(longe.falta.length === 1 && longe.falta[0].startsWith('Se os principais clientes aceitam pagar mais') && !longe.falta.some(f => f.includes('regime')),
    'com o regime conhecido, o que falta é só se o preço sobe (nunca "o regime dos clientes")');
  ok(longe.fatores.some(f => f.startsWith('Vendas pelo relatório de saídas do Domínio, na ficha')) && !longe.fatores.some(f => f.includes('notas de venda não estão no sistema')),
    'o porquê mostra as vendas da ficha, e não diz que as notas de venda faltam');
  const raspando = comFicha(62, 99);
  ok(62 < 60 * FOLGA_DO_CREDITO && raspando.acao === 'cancelar' && raspando.conf === 'media' && raspando.motivo.includes('quase o mesmo valor')
    && raspando.motivo.includes('cerca de R$ 31 mil'), 'as vendas medidas até 10% acima do limite (62% contra 60%): o crédito dos clientes é quase o imposto a mais, cancelar com confiança média');
  const abaixo = comFicha(20, 99);
  ok(abaixo.acao === 'cancelar' && abaixo.conf === 'alta' && abaixo.motivo.endsWith('pelo relatório de saídas do Domínio, são 20% para empresas fora do Simples.'),
    'as vendas para empresas fora do Simples longe do limite (20% contra 60%): cancelar, confiança alta');
  // as NFS-e (sem o regime) e a ficha com o regime: vale a ficha
  const t2 = tri({ [ID(2)]: { cn: '7020', cen: cen([6000, 70, null, 15], [5000, 60, null, 15], [5000, 60, null, 100]), vmin: 4800, vmax: 5200, lim: 1000, ven: [20000, 100, 0, 0, 90] } });
  const r2 = recomendacao({ id: ID(2), ...comOpcao, sim_obs: sim({ dominio: { vendas, clientesRegime: { pjRegularPct: 30, cobertura: 95 } } }) }, t2.casos.get(ID(2)));
  ok(r2.acao === 'cancelar' && r2.conf === 'alta' && r2.motivo.includes('são 30% para empresas fora do Simples'),
    'as NFS-e dão 100% pra empresas, mas a ficha mostra que só 30% das vendas são para empresas fora do Simples: vale a ficha, cancelar');
  // sem o regime, pelas notas, as vendas pouco acima do limite: o crédito é o do melhor caso
  const t3 = tri({ [ID(3)]: { cn: '7020', cen: cen([6000, 95, null, 15], [5000, 92, null, 15], [5000, 92, null, 100]), vmin: 4800, vmax: 5200, lim: 1000, ven: [20000, 100, 0, 0, 90] } });
  const r3 = recomendacao({ id: ID(3), ...comOpcao }, t3.casos.get(ID(3)));
  ok(r3.acao === 'cancelar' && r3.conf === 'media' && r3.motivo.includes('até R$ 5,4 mil de crédito a mais (100% das vendas vão para empresas, pelas notas, se todas forem do Lucro Presumido ou Real): quase o mesmo valor, no melhor caso'),
    'pelas notas, sem o regime, 100% contra o limite de 92%: o crédito dos clientes no melhor caso é quase o imposto a mais, cancelar');
}

console.log('As apresentações pro cliente:');
{
  ok(APRESENTACOES_CHAVE === 'apresentacoes_reforma', 'a chave em rt_parametros');
  ok(linkDaApresentacao('https://claude.ai/artifact/abc123') === 'https://claude.ai/artifact/abc123' && linkDaApresentacao('https://drive.google.com/file/d/x/view') !== null,
    'o endereço https do claude.ai e do Drive vira link');
  ok(linkDaApresentacao('http://claude.ai/artifact/abc') === null && linkDaApresentacao('https://claude.ai.exemplo.com/x') === null
    && linkDaApresentacao('javascript:alert(1)') === null && linkDaApresentacao('https://user:pw@claude.ai/x') === null
    && linkDaApresentacao('https://claude.ai:8443/x') === null && linkDaApresentacao('https://claude.ai/' + 'a'.repeat(300)) === null && linkDaApresentacao(7) === null,
    'o resto não: http, outro site, javascript:, usuário e senha, porta, comprido demais, o que não é texto');
  const m = lerApresentacoes({ v: 1, casos: {
    [ID(1).toUpperCase()]: [{ titulo: '  Reforma 2027 · Empresa A  ', url: 'https://claude.ai/artifact/aaa', em: '2026-12-17' }, { titulo: 'Sem link', url: 'https://outro.site/x' }, null],
    [ID(2)]: [{ titulo: '', url: 'https://claude.ai/artifact/bbb' }],
    'nao-e-uuid': [{ titulo: 'X', url: 'https://claude.ai/artifact/ccc' }],
    [ID(3)]: Array.from({ length: 7 }, (_, i) => ({ titulo: 'T' + i, url: 'https://claude.ai/artifact/d' + i, em: '17/12/2026' }))
  } });
  ok(m.size === 2 && m.get(ID(1)).length === 1 && m.get(ID(1))[0].titulo === 'Reforma 2027 · Empresa A' && m.get(ID(1))[0].em === '2026-12-17',
    'por caso (o id em minúsculas), só as com título e link que vale; o título aparado');
  ok(m.get(ID(3)).length === 5 && m.get(ID(3))[0].em === null, 'até 5 por caso; a data fora do formato fica vazia');
  ok(lerApresentacoes(null).size === 0 && lerApresentacoes({ v: 2, casos: {} }).size === 0 && lerApresentacoes({ v: 1, casos: [] }).size === 0, 'fora do formato: nenhuma');
}

console.log('As janelas da opção e a fase de cada dia:');
{
  ok(janelasDoAno(2025).length === 0 && janelasDoAno(2026).length === 2 && janelasDoAno(2027).length === 4, '2026: a opção e o cancelamento · de 2027 em diante: março, maio, setembro e novembro');
  ok(janelasDoAno(2026)[1].de === '2026-11-03' && janelasDoAno(2026)[1].ate === RT_PRAZO.cancelaAte.split('/').reverse().join('-'), 'o cancelamento de 2026 é o do RT_PRAZO (03/11 a 20/12)');
  ok(ultimoDiaUtil('2026-12-20') === '2026-12-18' && ultimoDiaUtil('2026-12-18') === '2026-12-18' && ultimoDiaUtil('2027-11-02') === '2027-11-01', 'o último dia útil: 20/12/2026 (domingo) → 18/12; o Dia de Finados volta pro dia antes');
  const casos = [
    ['2026-09-15', 'opcao', '2026-10-30', 45, 'até 30/10/2026 · prazo da opção'],
    ['2026-11-01', 'fechada', null, 2, 'até 03/11/2026 · abre o cancelamento da opção'],
    ['2026-12-17', 'cancelamento', '2026-12-18', 1, 'até 18/12/2026 · cancelar a opção por fora'],
    ['2026-12-18', 'cancelamento', '2026-12-18', 0, 'até 18/12/2026 · cancelar a opção por fora'],
    ['2026-12-19', 'cancelamento', '2026-12-20', 1, 'até 20/12/2026 · cancelar a opção por fora'],
    ['2026-12-21', 'fechada', null, 70, 'até 01/03/2027 · abre a janela de março'],
    ['2027-03-10', 'opcao', '2027-03-31', 21, 'até 31/03/2027 · opção ou renúncia de março (efeito em 01/07/2027)'],
    ['2027-05-20', 'cancelamento', '2027-05-31', 11, 'até 31/05/2027 · cancelar a opção ou a renúncia de março'],
    ['2027-06-15', 'fechada', null, 78, 'até 01/09/2027 · abre a janela de setembro'],
    ['2027-11-20', 'cancelamento', '2027-11-30', 10, 'até 30/11/2027 · cancelar a opção ou a renúncia de setembro'],
    ['2027-12-15', 'fechada', null, 77, 'até 01/03/2028 · abre a janela de março']   // 2028 é bissexto
  ];
  for (const [dia, fase, ate, dias, legenda] of casos) {
    const f = faseDaOpcao(dia), t = textosDaFase(f);
    ok(f.fase === fase && f.ate === ate && f.dias === dias && t.legenda === legenda, dia + ': ' + fase + ', ' + dias + ' dia(s) — "' + t.legenda + '"' + (f.fase === fase && f.dias === dias && t.legenda === legenda ? '' : ' (veio ' + f.fase + ', ' + f.dias + ', "' + t.legenda + '")'));
  }
  const t17 = textosDaFase(faseDaOpcao('2026-12-17'));
  ok(t17.titulo === 'O que fazer até sexta-feira, 18/12' && t17.nota === 'o prazo vai até 20/12/2026, um domingo: 18/12/2026 é o último dia útil'
    && t17.sub.includes('sexta-feira, 18/12/2026 (o prazo vai até 20/12, um domingo)'), '17/12/2026: o título, a nota do fim legal e o subtítulo');
  const t21 = textosDaFase(faseDaOpcao('2026-12-21'));
  ok(t21.titulo === 'A recomendação do sistema' && t21.sub.includes('01/03 a 31/03/2027') && t21.sub.includes('01/07/2027') && !t21.nota, '21/12/2026: a próxima janela no subtítulo');
  ok(textosDaFase(faseDaOpcao('2026-10-01')).sub.startsWith('Clientes do Simples com decisão até 30/10 (Res. CGSN 194/2026)'), 'na opção de 2026, o subtítulo de sempre');
  ok(textosDaFase(faseDaOpcao('2026-11-02')).sub.includes('o cancelamento da opção por fora vai de 03/11 a 20/12/2026'), 'entre a opção e o cancelamento: o subtítulo diz quando o cancelamento abre');
  ok(faseDaOpcao('2026-13-01') === null && textosDaFase(null) === null, 'a data que não existe: nada');
  ok(faseDaOpcao('2026-12-17').proximaOpcao.de === '2027-03-01', 'no cancelamento, a próxima janela de opção é março/2027');
}

console.log(falhas ? '\n' + falhas + ' FALHA(S)' : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
