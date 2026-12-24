// O caminho do ano (assets/js/panorama-ano.js, 24/12/2026): a última imagem do Panorama da empresa, com o que o escritório vai
// fazer por ela. O ano, o trabalho que corre o ano todo pelas obrigações ligadas, o que tem data em cada mês, o que muda na
// lei, o que sai com o tempo, quem fica sem a imagem e o tom formal. As empresas são inventadas.
// Rodar com: node tests/panorama-ano.test.mjs
import { readFileSync } from 'node:fs';
import { caminhoDoAno, anoDoCaminho, MUDANCAS, MINIMO_COM_DATA, MINIMO_DO_ANO_TODO } from '../assets/js/panorama-ano.js';
import { panorama, mensagemDoPanorama } from '../assets/js/panorama.js';
import { SALARIO_MINIMO } from '../assets/js/tabelas-do-ano.js';

let falhas = 0;
const ok = (cond, nome, extra) => { if (!cond) falhas++; console.log((cond ? '  ✓ ' : '  ✗ ') + nome + (!cond && extra !== undefined ? ' → ' + (typeof extra === 'string' ? extra : JSON.stringify(extra)) : '')); };

const TODO = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
const ob = (nome, ...meses) => ({ nome, meses: meses.length ? meses : TODO });
const SIMPLES = [ob('PGDAS'), ob('SEDIF/DESTDA - SIMPLES NACIONAL'), ob('DEISS - EXEMPLO'), ob('GUIA DE IMPOSTOS - WHATS'), ob('DEFIS - DECLARAÇÃO DE INFORMAÇÕES SOCIOECONÔMICAS E FISCAIS', 3),
  ob('SITUAÇÃO FISCAL - FEDERAL', 3, 7, 11), ob('RECADASTRAMENTO SEFAZ RS - SIMPLES/MEI', 9)];
const mes = (c, m = {}) => ({ competencia: c, codigo: 1, notas_saida: 90, notas_entrada: 12, funcionarios_ativos: 4, salarios: 9000, pro_labore: 1, pro_labore_valor: 1621, ...m });
const domi = (m = {}) => new Map(['2026-09', '2026-10', '2026-11'].map(c => [c, mes(c, m)]));
const base = { hoje: '2026-12-24', uf: '2026-11', regime: 'simples', porMes: domi(), obrigacoes: SIMPLES, carteira: { entrada: '2020-05-11', saida: null }, contabil: { faz: true, fim: null } };
const c = caminhoDoAno(base);
const doMes = (x, m) => ((x.meses.find(y => y.mes === m) || {}).linhas || []).map(l => (l.tipo === 'lei' ? '◆ ' : '') + l.texto + (l.quando ? ' (' + l.quando + ')' : ''));
const sempre = x => x.sempre.map(s => s.texto);

console.log('O ano:');
ok(anoDoCaminho('2026-12-24') === 2027 && anoDoCaminho('2026-11-01') === 2027 && anoDoCaminho('2026-10-31') === 2026 && anoDoCaminho('2027-01-15') === 2027, 'de novembro em diante, o ano que vem');
ok(c.ano === 2027, 'em dezembro de 2026, o caminho é o de 2027');

console.log('O ano todo, pelas obrigações ligadas:');
ok(sempre(c).join(' | ') === 'Apuração do Simples Nacional | Escrituração das notas fiscais | Folha de pagamento e pró-labore | Declarações do ICMS e do ISS | Envio das guias por WhatsApp | Escrituração contábil | Conferência da situação fiscal', 'a empresa do Simples com funcionários', sempre(c));
const geral = caminhoDoAno({ ...base, regime: 'presumido', obrigacoes: [ob('MIT'), ob('EFD CONTRIBUIÇÕES'), ob('IRPJ E CSLL - TRIMESTRAL', 1, 4, 7, 10), ob('GIA - DÉBITO PRÓPRIO, ICMS ST E CRÉDITOS'), ob('EFD REINF - MENSAL'), ob('EMISSÃO DA GUIA DE PARCELAMENTOS - ECAC'),
  ob('GUIA DE IMPOSTOS - E-MAIL'), ob('NFS-E EMPRESA DO EXEMPLO'), ob('ECD - ESCRITURAÇÃO CONTÁBIL DIGITAL', 6), ob('ECF - ESCRITURAÇÃO CONTABIL FISCAL', 7)] });
ok(sempre(geral).join(' | ') === 'Apuração dos tributos federais | IRPJ e CSLL, a cada trimestre | Escrituração das notas fiscais | Emissão das notas fiscais | Folha de pagamento e pró-labore | Declarações do ICMS | Retenções na fonte (EFD-Reinf) | Guias dos parcelamentos | Envio das guias por e-mail | Escrituração contábil', 'a do Presumido', sempre(geral));
ok(sempre(caminhoDoAno({ ...base, porMes: domi({ funcionarios_ativos: 0, salarios: 0 }) })).includes('Cálculo do pró-labore'), 'sem funcionário, o pró-labore');
const semNada = caminhoDoAno({ ...base, porMes: domi({ funcionarios_ativos: 0, salarios: 0, pro_labore: 0, pro_labore_valor: 0, notas_saida: 0, notas_entrada: 0 }), contabil: { faz: false }, vencimentos: [{ data: '2027-06-30', texto: 'Renovação do alvará de localização' }] });
ok(!sempre(semNada).some(t => /nota|folha|labore|contábil/i.test(t)), 'só o que a empresa tem: sem nota, folha nem contabilidade, nada disso', sempre(semNada));
ok(sempre(caminhoDoAno({ ...base, obrigacoes: [...SIMPLES, ob('NFS-E EMPRESA DO EXEMPLO')] })).includes('Emissão das notas fiscais'), 'a nota que o escritório emite todo mês, por obrigação ligada');
ok(!sempre(c).includes('Emissão das notas fiscais'), 'a emitida a pedido é avulsa e cobrada à parte: sem a obrigação, a imagem não a promete');
ok(!sempre(caminhoDoAno({ ...base, contabil: { faz: true, fim: '2026-12' } })).includes('Escrituração contábil'), 'o controle da contabilidade encerrado não promete a contabilidade');
ok(!JSON.stringify(caminhoDoAno({ ...base, obrigacoes: [...SIMPLES, ob('ENVIO DA ALÍQUOTA MENSAL - ISS E SN')] })).includes('LÍQUOTA'), 'a tarefa interna que não está na lista fica de fora');

console.log('Mês a mês:');
ok(doMes(c, 1).join(' | ') === '◆ Salário mínimo de R$ 1.743,00 (desde 01/01) | Nova jornada dos funcionários no eSocial (até 15/01)', 'janeiro', doMes(c, 1));
ok(doMes(c, 2).join() === 'Informes de rendimentos (até 26/02)', 'fevereiro: o último dia útil, não o domingo 28', doMes(c, 2));
ok(doMes(c, 3).join(' | ') === '◆ CBS e IBS em todas as notas fiscais (desde 01/03) | Declaração anual do Simples Nacional (DEFIS) (até 31/03)', 'março, no Simples: a CBS e o IBS nas notas e a DEFIS', doMes(c, 3));
ok(doMes(geral, 3).join() === '◆ Início da cobrança da CBS e do IBS (desde 01/03)', 'março, no Presumido: a cobrança', doMes(geral, 3));
ok(doMes(c, 9).join() === 'Recadastramento na Receita Estadual', 'setembro: o mês, sem inventar o dia', doMes(c, 9));
ok(doMes(c, 11).join() === '1ª parcela do 13º salário (até 30/11)' && doMes(c, 12).join(' | ') === '◆ Jornada máxima de 40 horas por semana (desde 16/12) | 2ª parcela do 13º salário (até 20/12)', 'novembro e dezembro', [doMes(c, 11), doMes(c, 12)]);
ok(doMes(geral, 6).join() === 'Escrituração Contábil Digital (ECD) (até 30/06)' && doMes(geral, 7).join() === 'Escrituração Contábil Fiscal (ECF) (até 30/07)', 'a ECD e a ECF no último dia útil (31/07/2027 é um sábado)', [doMes(geral, 6), doMes(geral, 7)]);
const semGente = caminhoDoAno({ ...base, porMes: domi({ funcionarios_ativos: 0, salarios: 0 }) });
ok(!JSON.stringify(semGente.meses).match(/13º|jornada/i) && doMes(semGente, 2).length === 1 && doMes(semGente, 1).length === 1, 'sem funcionário: nem 13º nem jornada; o salário mínimo e o informe pelo pró-labore', semGente.meses);
const mei = caminhoDoAno({ ...base, regime: 'mei', porMes: domi({ funcionarios_ativos: 0, salarios: 0, pro_labore: 0, pro_labore_valor: 0 }), contabil: null, obrigacoes: [ob('DASN - SIMEI', 5), ob('GUIA DE IMPOSTOS - WHATS'), ob('RECADASTRAMENTO SEFAZ RS - SIMPLES/MEI', 9)] });
ok(doMes(mei, 1).join() === '◆ Limite de faturamento do MEI: R$ 110 mil no ano (desde 01/01)' && doMes(mei, 5).join() === 'Declaração anual do MEI (DASN-SIMEI) (até 31/05)' && !doMes(mei, 3).length, 'o MEI: o limite novo e a declaração anual, sem a CBS', mei.meses);

console.log('Os documentos que vencem:');
const comDoc = caminhoDoAno({ ...base, vencimentos: [{ data: '2027-06-30', texto: 'Renovação do alvará de localização' }, { data: '2027-03-18', como: 'em', texto: 'Aviso do vencimento do certificado digital' },
  { data: '2028-02-01', texto: 'Renovação de outro ano' }, { data: '2026-12-28', texto: 'Renovação deste ano' }, { data: null, texto: 'Sem data' }] });
ok(doMes(comDoc, 6).join() === 'Renovação do alvará de localização (até 30/06)' && doMes(comDoc, 3)[1] === 'Aviso do vencimento do certificado digital (em 18/03)', 'na ordem do dia, no mês deles', [doMes(comDoc, 6), doMes(comDoc, 3)]);
ok(!JSON.stringify(comDoc).match(/outro ano|deste ano|Sem data/), 'só os do ano da imagem');

console.log('O que sai com o tempo:');
const jan = caminhoDoAno({ ...base, hoje: '2027-01-18' }), abr = caminhoDoAno({ ...base, hoje: '2027-04-05' });
ok(doMes(jan, 1).join() === '◆ Salário mínimo de R$ 1.743,00 (desde 01/01)', 'em 18 de janeiro, o eSocial do dia 15 saiu e o salário mínimo do mês fica', doMes(jan, 1));
ok(abr.meses[0].mes === 9 && abr.meses.length === 3, 'em abril, só o que ainda vem', abr.meses.map(m => m.mes));
ok(MUDANCAS[2028] === undefined && !JSON.stringify(caminhoDoAno({ ...base, hoje: '2027-12-01', uf: '2026-11' }).meses).includes('lei'), 'o ano sem a lista da lei: nada inventado');
ok(SALARIO_MINIMO[2027] === 1743, 'o salário mínimo é o de tabelas-do-ano.js');

console.log('Quem fica sem a imagem:');
ok(caminhoDoAno({ ...base, carteira: null }) === null && caminhoDoAno({ ...base, carteira: { entrada: null } }) === null, 'fora da carteira');
ok(caminhoDoAno({ ...base, carteira: { entrada: '2020-05-11', saida: '2027-01-31' } }) === null, 'de saída, mesmo marcada pra frente');
ok(caminhoDoAno({ ...base, obrigacoes: null }) === null && caminhoDoAno({ ...base, hoje: 'x' }) === null, 'as obrigações que não foram lidas');
ok(caminhoDoAno({ ...base, porMes: new Map(), obrigacoes: [ob('PGDAS')], contabil: null }) === null, 'com quase nada, não há caminho');
const poucas = caminhoDoAno({ ...base, regime: 'mei', porMes: new Map(), contabil: null, obrigacoes: [ob('GUIA DE IMPOSTOS - WHATS'), ob('SITUAÇÃO FISCAL - FEDERAL', 3, 7, 11), ob('RECADASTRAMENTO SEFAZ RS - SIMPLES/MEI', 9)] });
ok(poucas === null && MINIMO_COM_DATA === 3, 'com duas linhas com data, a estrada não diz nada: sem a imagem', poucas);
ok(caminhoDoAno({ ...base, obrigacoes: [ob('DEFIS', 3)], porMes: domi({ notas_saida: 0, notas_entrada: 0 }), contabil: null }) === null && MINIMO_DO_ANO_TODO === 2, 'com um trabalho só no ano todo, também');

console.log('No panorama:');
const dados = { mensal: [...domi().values()].map(m => ({ ...m, receita_bruta: 50000, receita_simples: 50000, compras: 20000 })), pgdas: [], guias: [], das: null, receita: null, certificados: [{ id: 'c1', validade: '2027-08-10', acompanhar: true }],
  alvaras: [{ id: 'a1', tipo: 'Alvará Sanitário', vencimento: '2027-05-15', status: 'vigente' }, { id: 'a2', tipo: 'Alvará dos Bombeiros (APPCI)', vencimento: '2027-05-20', status: 'vigente' }, { id: 'a3', tipo: 'Alvará de Localização (prefeitura)', vencimento: '2027-05-25', status: 'em_renovacao' }],
  carteira: { entrada: '2020-05-11', saida: null }, contabil: null, emitidas: [], obrigacoes: SIMPLES, falhas: [] };
const conf = (d = {}, o = {}) => panorama({ empresa: 'Confeitaria Inventada', regime: 'Simples Nacional', hoje: '2026-12-24', dados: { ...dados, ...d }, ...o });
const p = conf();
ok(p.imagens[p.imagens.length - 1].id === 'ano' && p.imagens[p.imagens.length - 1].titulo === 'O caminho de 2027', 'é a última imagem, com o ano no nome', p.imagens);
ok(doMes(p.caminho, 5).join(' | ') === 'Renovação do alvará sanitário (até 15/05) | Aviso do vencimento do alvará dos Bombeiros (em 20/05)', 'o alvará que o escritório renova, o dos Bombeiros que ele só avisa, e o que já está em renovação de fora', doMes(p.caminho, 5));
ok(doMes(p.caminho, 8).join() === 'Aviso do vencimento do certificado digital (em 10/08)', 'o certificado: só o aviso');
ok(/o que o escritório vai fazer em 2027/.test(mensagemDoPanorama(p)), 'a mensagem fala dela', mensagemDoPanorama(p));
ok(!conf({}, { incluir: { ano: false } }).imagens.some(i => i.id === 'ano') && conf({}, { incluir: { ano: false } }).disponiveis.some(i => i.id === 'ano'), 'dá pra tirar');
ok(!conf({ obrigacoes: null, falhas: ['obrigacoes'] }).imagens.some(i => i.id === 'ano') && conf({ obrigacoes: null, falhas: ['obrigacoes'] }).avisos.some(a => /as obrigações da empresa/.test(a)), 'a leitura das obrigações que falha: sem a imagem, com o aviso');
ok(conf({ obrigacoes: SIMPLES.filter(o => !/DEFIS/.test(o.nome)) }).avisos.some(a => /Falta ligar a DEFIS/.test(a)) && !p.avisos.some(a => /Falta ligar/.test(a)), 'a anual do regime que não está ligada: o aviso antes de mandar');
const doMei = o => conf({ mensal: [], contabil: null, certificados: [], alvaras: dados.alvaras.slice(0, 1), obrigacoes: [ob('GUIA DE IMPOSTOS - WHATS'), ob('SITUAÇÃO FISCAL - FEDERAL', 3, 7, 11)] }, { regime: 'MEI', ...o });
ok(!doMei().imagens.some(i => i.id === 'ano') && doMei().avisos.some(a => /Falta ligar a declaração anual do MEI \(DASN\).*o caminho de 2027 conta com ela\./.test(a)), 'no MEI sem a anual, o aviso vem mesmo sem a imagem', doMei().avisos);
ok(!conf({ carteira: { entrada: '2020-05-11', saida: '2027-01-31' }, obrigacoes: [] }).avisos.some(a => /Falta ligar/.test(a)), 'na empresa de saída, nenhum aviso de ligar');

console.log('O tom:');
const escrito = [c, geral, mei, comDoc].flatMap(x => [...sempre(x), ...x.meses.flatMap(m => m.linhas.map(l => l.texto + ' ' + l.quando)), x.nota]);
const informal = /(^|[^\p{L}])(pra|pro|pras|pros|você|vocês|a gente|DAS|PGDAS|Domínio|ponte|vigia|tarefa|cliente)([^\p{L}]|$)|!/u;
ok(!escrito.some(t => informal.test(t)), 'nada de "pra", "você" nem palavra do sistema', escrito.filter(t => informal.test(t)));
ok(escrito.every(t => !/[—–]/.test(t)), 'sem travessão');
ok(/^Os prazos podem mudar e dependem dos documentos enviados a tempo\./.test(c.nota) && /contratados à parte/.test(c.nota), 'a nota diz que os prazos podem mudar, que dependem dos documentos e o que é à parte', c.nota);
const fonte = readFileSync(new URL('../assets/js/panorama-ano.js', import.meta.url), 'utf8');
ok(!/supabase|document\.|window\./.test(fonte), 'puro: sem banco e sem tela');

console.log(falhas ? `\n${falhas} FALHA(S)` : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
