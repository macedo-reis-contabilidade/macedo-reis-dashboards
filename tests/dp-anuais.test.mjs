// O 13º salário e as férias do DP (assets/js/dp-anuais.js, 15/12/2026): os prazos, as tarefas da Agenda, o Domínio, os
// frios e os recibos do 13º em lote. Dados inventados.
// Rodar com: node tests/dp-anuais.test.mjs
import { fmtDia, fmtDiaCurto, diaDaSemana, diaEmBrasilia, diaUtilAteOuAntes, quandoTexto, partesDaDescricao, parteDaTarefa, parteOpcional,
  tudoMarcadoSemConcluir, prazosDoDecimo, anoDoDecimo, RX_SEGUNDA, RX_INSS, tipoDaTarefaDecimo, anoDaTarefa, dominioPorCliente, doAno,
  mesesDeDecimo, decimoDoFrio, loteDoDecimo, lerMeses, contaDoLote, linhaParaGravar, empresasDoDecimo, nomeDaEmpresa, FOCOS_DECIMO,
  FOCOS_EXTRAS_DECIMO, contarFocos, filtrarEmpresas, guiaDoDecimo, ehFimDeAno, ehSobreFerias, temporadaDoFimDeAno, periodoDoTexto,
  pagamentoDasFerias, fimDeAnoDaTarefa, prazosDeFerias, textosDosPrazos, feriasDoFrio, aConceder, empresasDeFerias, FOCOS_FERIAS,
  FOCOS_EXTRAS_FERIAS, guiaDeFerias, linkDaTarefa, linkDaFolha, VOLTAS, totalDoRecibo } from '../assets/js/dp-anuais.js';
import { tipoDoRecibo, PARCELA_UNICA, TIPOS } from '../assets/js/folha-recibos.js';

let falhas = 0;
const chk = (nome, cond, extra) => { if (!cond) falhas++; console.log((cond ? '  ✓ ' : '  ✗ ') + nome + (!cond && extra !== undefined ? ' → ' + JSON.stringify(extra) : '')); };
const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);

console.log('As datas:');
chk('o dia por extenso curto e o dia da semana', fmtDia('2026-12-18') === '18/12/2026' && fmtDia('lixo') === '' && fmtDiaCurto('2026-12-18') === '18/12' && diaDaSemana('2026-12-18') === 'sexta');
chk('o dia em Brasília de um instante do banco (01h30 em UTC ainda é o dia de antes)', diaEmBrasilia('2026-12-15T01:30:00+00:00') === '2026-12-14'
  && diaEmBrasilia('2026-12-15T13:00:00Z') === '2026-12-15' && diaEmBrasilia('2026-12-15') === '2026-12-15' && diaEmBrasilia(null) === null && diaEmBrasilia('lixo') === null);
chk('o prazo que não cai em dia útil volta pro dia útil anterior: o domingo, o Natal, o Ano-Novo e o 20 de setembro (RS)',
  diaUtilAteOuAntes('2026-12-20') === '2026-12-18' && diaUtilAteOuAntes('2026-12-25') === '2026-12-24' && diaUtilAteOuAntes('2027-01-01') === '2026-12-31'
  && diaUtilAteOuAntes('2027-09-20') === '2027-09-17' && diaUtilAteOuAntes('2026-12-16') === '2026-12-16' && diaUtilAteOuAntes('lixo') === null);
chk('quando, em palavras', quandoTexto('2026-12-15', '2026-12-15') === 'hoje' && quandoTexto('2026-12-15', '2026-12-16') === 'amanhã' && quandoTexto('2026-12-15', '2026-12-14') === 'ontem'
  && quandoTexto('2026-12-15', '2026-12-18') === 'em 3 dias' && quandoTexto('2026-12-15', '2026-12-05') === 'há 10 dias' && quandoTexto('2026-12-15', null) === '');

console.log('A descrição das tarefas:');
const p = partesDaDescricao('Obs.: A folha é feita por outra pessoa.\n☑ 2ª parcela · 14/12/2026\n☐ INSS\n\n');
chk('as observações e os itens, com o rótulo e a nota depois do " · "', igual(p.notas, ['Obs.: A folha é feita por outra pessoa.'])
  && p.itens.length === 2 && p.itens[0].rotulo === '2ª parcela' && p.itens[0].nota === '14/12/2026' && p.itens[0].feito === true
  && p.itens[1].rotulo === 'INSS' && p.itens[1].nota === '' && p.itens[1].feito === false, p);
const tAberta = { status: 'pendente', descricao: '☑ 2ª parcela · 14/12/2026\n☐ INSS' };
const s1 = parteDaTarefa(tAberta, RX_SEGUNDA), i1 = parteOpcional(tAberta, RX_INSS);
chk('a parte pelo item da lista: a 2ª parcela feita (com o dia), o INSS por fazer', s1.feito && s1.nota === '14/12/2026' && !i1.feito && i1.nota === '', { s1, i1 });
const tConc = { status: 'concluida', concluida_em: '2026-12-11T01:00:00+00:00', descricao: null };
chk('a tarefa concluída vale como feita, com o dia em Brasília', parteDaTarefa(tConc, RX_SEGUNDA).feito && parteDaTarefa(tConc, RX_SEGUNDA).nota === 'tarefa concluída em 10/12/2026', parteDaTarefa(tConc, RX_SEGUNDA));
const tSem = { status: 'pendente', descricao: 'Fazer junto com a folha.' };
chk('sem a lista, a tarefa inteira é a parte (a 2ª parcela e o INSS juntos)', !parteDaTarefa(tSem, RX_SEGUNDA).feito && parteDaTarefa(tSem, RX_SEGUNDA).semLista
  && !parteOpcional(tSem, RX_INSS).feito && parteOpcional(tSem, RX_INSS).semLista);
chk('com a lista e sem o item do INSS, a tarefa não cuida dele', parteOpcional({ status: 'pendente', descricao: '☐ 2ª parcela' }, RX_INSS) === null && parteDaTarefa(null, RX_SEGUNDA) === null);
chk('tudo marcado e a tarefa aberta: falta concluir na Agenda', tudoMarcadoSemConcluir({ status: 'pendente', descricao: '☑ a\n☑ b' })
  && !tudoMarcadoSemConcluir({ status: 'concluida', descricao: '☑ a' }) && !tudoMarcadoSemConcluir({ status: 'pendente', descricao: '☑ a\n☐ b' })
  && !tudoMarcadoSemConcluir({ status: 'pendente', descricao: 'sem lista' }) && !tudoMarcadoSemConcluir(null));

console.log('Os prazos do 13º:');
chk('2026: a 1ª parcela até 30/11; a 2ª e o INSS até 18/12 (o dia 20 cai no domingo); o FGTS até 20/01/2027',
  igual(prazosDoDecimo(2026), { primeira: '2026-11-30', segunda: '2026-12-18', inss: '2026-12-18', fgts: '2027-01-20' }), prazosDoDecimo(2026));
chk('2025: o 30/11 no domingo vai pra sexta, 28/11; o 20/12 no sábado, pra sexta, 19/12',
  igual(prazosDoDecimo(2025), { primeira: '2025-11-28', segunda: '2025-12-19', inss: '2025-12-19', fgts: '2026-01-20' }), prazosDoDecimo(2025));
chk('2027: os dois em dia útil ficam', igual(prazosDoDecimo(2027), { primeira: '2027-11-30', segunda: '2027-12-20', inss: '2027-12-20', fgts: '2028-01-20' }), prazosDoDecimo(2027));
chk('o ano que a tela abre: o de hoje; em janeiro, ainda o de antes', anoDoDecimo('2026-12-15') === 2026 && anoDoDecimo('2027-01-10') === 2026 && anoDoDecimo('2027-02-01') === 2027);

console.log('As tarefas do 13º:');
chk('qual tarefa do 13º é, pelo título', tipoDaTarefaDecimo('13° SALÁRIO 1° PARCELA (NOVEMBRO)') === 'primeira' && tipoDaTarefaDecimo('13° SALÁRIO 2° PARCELA E INSS (DEZEMBRO)') === 'segunda'
  && tipoDaTarefaDecimo('DÉCIMO TERCEIRO: PARCELA ÚNICA') === 'segunda' && tipoDaTarefaDecimo('13º 1ª parcela') === 'primeira' && tipoDaTarefaDecimo('Recibo 13°') === 'outra'
  && tipoDaTarefaDecimo('FÉRIAS DE FIM DE ANO (DEZEMBRO)') === null && tipoDaTarefaDecimo('Conferir 13 empresas') === null && tipoDaTarefaDecimo(null) === null);
chk('o ano da tarefa: a competência; sem ela, o prazo (janeiro ainda é do ano de antes)', anoDaTarefa({ competencia: '2026-12', prazo: '2027-01-05' }) === 2026
  && anoDaTarefa({ prazo: '2027-01-20' }) === 2026 && anoDaTarefa({ prazo: '2026-12-18' }) === 2026 && anoDaTarefa({}) === null);

console.log('O Domínio:');
const dom = dominioPorCliente([
  { codigo: 1, cliente_id: 'a', competencia: '2026-12', funcionarios_ativos: 3, decimo_terceiro: null },
  { codigo: 2, cliente_id: 'a', competencia: '2026-12', funcionarios_ativos: 5, decimo_terceiro: '4000.50' },
  { codigo: 1, cliente_id: 'a', competencia: '2026-11', funcionarios_ativos: 0 },
  { codigo: 3, cliente_id: null, competencia: '2026-12', funcionarios_ativos: 9 },
], ['funcionarios_ativos', 'decimo_terceiro']);
chk('dois códigos na mesma empresa: o maior de cada número; o que o Domínio não disse fica de fora (nunca zero)', dom.size === 1
  && igual(dom.get('a').get('2026-12'), { funcionarios_ativos: 5, decimo_terceiro: 4000.5 }) && igual(dom.get('a').get('2026-11'), { funcionarios_ativos: 0 }), [...dom.get('a').entries()]);

console.log('Os frios:');
const F = (id, nome, o = {}) => ({ id, cliente_id: 'loja', nome, tipo_valor: 'mes', valor: 2000, horas_semana: 44, insalubridade: 0, admissao: '2026-01-05', saida: null, ...o });
const R = (id, fid, tipo, competencia, total, itens) => ({ id, funcionario_id: fid, cliente_id: 'loja', tipo, competencia, total, itens: itens || [], criado_em: '2026-12-01T12:00:00Z' });
chk('quem trabalhou no ano', doAno(F('f', 'X'), 2026) && !doAno(F('f', 'X', { admissao: '2027-01-02' }), 2026) && !doAno(F('f', 'X', { admissao: '2024-01-01', saida: '2025-12-31' }), 2026)
  && doAno(F('f', 'X', { admissao: null }), 2026));
chk('os meses do 13º pela admissão do cadastro, até a saída no ano', mesesDeDecimo(F('f', 'X', { admissao: '2026-05-04' }), 2026) === 8
  && mesesDeDecimo(F('f', 'X', { saida: '2026-09-30' }), 2026) === 9 && mesesDeDecimo(F('f', 'X', { admissao: null }), 2026) === 12
  && mesesDeDecimo(F('f', 'X', { admissao: '2026-05-18' }), 2026) === 7);
const recibos = [R('r1', 'pago', 'decimo2', '2026-12', 1000, [{ ev: 'decimo', q: 6 }]), R('r2', 'meio', 'decimo1', '2026-11', 500),
  R('r3', 'resc', 'rescisao', '2026-08', 3000), R('r4', 'velho', 'decimo2', '2025-12', 800, [{ ev: 'decimo', q: 12 }])];
const est = id => decimoDoFrio(F(id, id, id === 'saiu' ? { saida: '2026-09-30' } : id === 'resc' ? { saida: '2026-08-20' } : id === 'dez' ? { saida: '2026-12-10' } : {}), recibos, 2026);
chk('o 13º de cada frio: pago (de uma vez), só a 1ª, na rescisão, saiu (vai na rescisão) e falta; o recibo do ano passado não conta',
  est('pago').estado === 'pago' && est('pago').unica && est('meio').estado === 'primeira' && est('resc').estado === 'rescisao' && est('saiu').estado === 'saiu'
  && est('velho').estado === 'falta' && est('dez').estado === 'falta', ['pago', 'meio', 'resc', 'saiu', 'velho', 'dez'].map(x => est(x).estado));

console.log('Os recibos do 13º em lote:');
const funcs = [F('ana', 'ANA', { admissao: '2026-05-04' }), F('bia', 'BIA', { admissao: '2026-03-10' }), F('caio', 'CAIO', { admissao: '2026-12-02' }),
  F('davi', 'DAVI', { saida: '2026-10-15' }), F('eva', 'EVA'), F('fred', 'FRED'), F('gil', 'GIL', { valor: 1000, admissao: '2024-01-01' })];
const recs = [R('re', 'eva', 'decimo1', '2026-11', 1000), R('rf', 'fred', 'decimo2', '2026-12', 2000, [{ ev: 'decimo', q: 12 }]), R('rg', 'gil', 'decimo1', '2026-11', 500)];
const l1 = loteDoDecimo({ funcs, recibos: recs, ano: 2026, parcela: 'primeira' });
const por = (lote, id) => lote.find(x => x.f.id === id);
chk('1ª parcela (novembro): quem entrou depois do mês fica de fora; já tem a 1ª, já tem a 2ª, saiu antes do mês', !por(l1, 'caio')
  && por(l1, 'eva').motivo === 'ja' && por(l1, 'fred').motivo === 'segunda' && por(l1, 'davi').motivo === 'saiu' && por(l1, 'ana').podeFazer
  && por(l1, 'bia').tipo === 'decimo1' && por(l1, 'bia').comp === '2026-11' && por(l1, 'bia').meses === 9, l1.map(x => [x.f.id, x.motivo, x.meses]));
const l2 = loteDoDecimo({ funcs, recibos: recs, ano: 2026 });
chk('2ª parcela (dezembro, o padrão): a 1ª paga vira desconto; quem tem a 2ª fica de fora; quem entrou em dezembro entra',
  por(l2, 'gil').pago === 50000 && por(l2, 'gil').linhas.some(l => l.ev === 'decimo_pago' && l.q === 500) && por(l2, 'gil').podeFazer
  && por(l2, 'fred').motivo === 'ja' && por(l2, 'caio').podeFazer && por(l2, 'caio').meses === 1 && por(l2, 'ana').meses === 8, l2.map(x => [x.f.id, x.motivo, x.meses, x.pago]));
chk('a ordem: pelo nome', igual(l2.map(x => x.f.id), ['ana', 'bia', 'caio', 'davi', 'eva', 'fred', 'gil']));
chk('os meses digitados: de 1 a 12', lerMeses('') === null && lerMeses(' 8 ') === 8 && lerMeses('12') === 12 && Number.isNaN(lerMeses('0')) && Number.isNaN(lerMeses('13'))
  && Number.isNaN(lerMeses('8,5')) && Number.isNaN(lerMeses('abc')));
const ana = por(l2, 'ana');
const cAna = contaDoLote(ana, { meses: 8 }), cAnaSem = contaDoLote(ana, { meses: 8, arredondar: false });
chk('a conta: 2.000 ÷ 12 × 8 = 1.333,33, arredondado pro real de cima, 1.334,00', cAna.calc.total === 133400 && cAna.calc.arredondamento === 67 && cAnaSem.calc.total === 133333 && !cAna.problema,
  { com: cAna.calc.total, sem: cAnaSem.calc.total });
chk('os meses fora de 1 a 12 (ou vazios) não deixam fazer', contaDoLote(ana, { meses: NaN }).problema.texto === 'Os meses vão de 1 a 12.' && contaDoLote(ana, { meses: null }).problema.texto === 'Os meses vão de 1 a 12.');
const cGil = contaDoLote(por(l2, 'gil'), { meses: 12 });
chk('a 2ª parcela com a 1ª descontada: 1.000 − 500 = 500', cGil.calc.total === 50000, cGil.calc.total);
const lin = linhaParaGravar(ana, cAna, { clienteId: 'loja', pagamento: '2026-12-18', observacao: 'Teste.' });
chk('a linha pra gravar: o formato da Folha de pagamento, o valor em reais e os itens com o valor de cada um', lin.cliente_id === 'loja' && lin.funcionario_id === 'ana'
  && lin.tipo === 'decimo2' && lin.competencia === '2026-12' && lin.total === 1334 && lin.arredondamento === 0.67 && lin.pagamento === '2026-12-18' && lin.observacao === 'Teste.'
  && lin.itens[0].ev === 'decimo' && lin.itens[0].q === 8 && lin.itens[0].v === 133333 && lin.arredondar === true, lin);
chk('sem a 1ª parcela, o recibo é a parcela única; com ela, a 2ª parcela', tipoDoRecibo(lin) === PARCELA_UNICA
  && tipoDoRecibo(linhaParaGravar(por(l2, 'gil'), cGil, { clienteId: 'loja' })) === TIPOS.decimo2);
chk('o dia do pagamento que não é data fica vazio', linhaParaGravar(ana, cAna, { clienteId: 'loja', pagamento: '18/12' }).pagamento === null);

console.log('As empresas do 13º:');
const cli = (id, nome, documento, fantasia = null) => ({ id, nome_principal: nome, nome_fantasia: fantasia, documento });
const clientes = [cli('a', 'ALFA TESTE LTDA', '11111111000111'), cli('b', 'BETA TESTE LTDA', '22222222000122'), cli('c', 'GAMA FORA LTDA', '33333333000133'),
  cli('d', 'DELTA FRIOS LTDA', '44444444000144', 'DELTA'), cli('e', 'ÉPSILON EM DIA LTDA', '55555555000155')];
const T = (id, cliente_id, titulo, descricao, o = {}) => ({ id, cliente_id, titulo, descricao, status: 'pendente', prazo: '2026-12-18', competencia: '2026-12', ...o });
const tarefas = [
  T('ta', 'a', '13° SALÁRIO 2° PARCELA E INSS (DEZEMBRO)', '☐ 2ª parcela\n☐ INSS'),
  T('ta-velha', 'a', '13° SALÁRIO 2° PARCELA E INSS (DEZEMBRO)', '☑ 2ª parcela\n☑ INSS', { status: 'concluida', prazo: '2026-12-10' }),
  T('ta-2025', 'a', '13° SALÁRIO 2° PARCELA E INSS (DEZEMBRO)', '☐ 2ª parcela', { competencia: '2025-12', prazo: '2025-12-19' }),
  T('te', 'e', '13° SALÁRIO 2° PARCELA E INSS (DEZEMBRO)', '☑ 2ª parcela · 10/12/2026\n☑ INSS · 10/12/2026'),
  T('te1', 'e', '13° SALÁRIO 1° PARCELA (NOVEMBRO)', null, { status: 'concluida', competencia: '2026-11', prazo: '2026-11-16', concluida_em: '2026-11-14T13:00:00Z' }),
  T('tx', null, '13° SALÁRIO 2° PARCELA E INSS (DEZEMBRO)', 'Na planilha está só FULANA.\n☐ 2ª parcela\n☐ INSS'),
  T('to', 'd', 'Recibo 13°', 'Conferir', { competencia: null }),
  T('tf', 'a', 'FÉRIAS DE FIM DE ANO (DEZEMBRO)', '☐ Confirmar'),
];
const domin = dominioPorCliente([
  { cliente_id: 'a', competencia: '2026-12', funcionarios_ativos: 3, decimo_terceiro: 5000 },
  { cliente_id: 'b', competencia: '2026-11', funcionarios_ativos: 2 },
  { cliente_id: 'c', competencia: '2026-12', funcionarios_ativos: 4 },
  { cliente_id: 'e', competencia: '2026-12', funcionarios_ativos: 1, decimo_terceiro: 1500 },
], ['funcionarios_ativos', 'decimo_terceiro']);
const friosD = [F('d1', 'ZECA', { cliente_id: 'd' }), F('d2', 'YARA', { cliente_id: 'd' })];
const lista13 = empresasDoDecimo({ clientes, naCarteira: new Set(['a', 'b', 'd', 'e']), tarefas, dominio: domin, funcs: friosD, recibos: [], ano: 2026 });
const de = id => lista13.find(x => x.id === id);
chk('as empresas: com tarefa, com funcionário no Domínio (carteira), com frios; a de fora da carteira só pelo Domínio não entra; a tarefa sem empresa em cima',
  igual(lista13.map(x => x.id), ['tarefa:tx', 'a', 'b', 'd', 'e']), lista13.map(x => x.id));
chk('a tarefa que vale: a aberta antes da concluída; a do ano passado e a de férias ficam de fora', de('a').tarefa.id === 'ta' && de('a').segunda && !de('a').segunda.feito);
chk('o Domínio calculou e a 2ª parcela está sem o check', de('a').calculadoSemCheck && de('a').dom.decimo === 5000 && de('a').dom.mes === '2026-12' && !de('e').calculadoSemCheck);
chk('a empresa com funcionário no Domínio (novembro, dezembro ainda sem) e sem a tarefa', de('b').semTarefa && de('b').dom.funcionarios === 2 && de('b').dom.mes === '2026-11' && !de('a').semTarefa);
chk('em dia: a 2ª parcela e o INSS com o check (a tarefa ainda aberta: falta concluir na Agenda), e a 1ª concluída', de('e').segunda.feito && de('e').inss.feito && de('e').semConcluir
  && de('e').primeira.feito && de('e').primeira.nota === 'tarefa concluída em 14/11/2026');
chk('os frios e a outra tarefa do 13º', de('d').frios.length === 2 && de('d').friosSemRecibo === 2 && de('d').outras.length === 1 && de('d').frios[0].f.nome === 'YARA');
chk('a tarefa sem empresa: a linha dela, com a nota', de('tarefa:tx').semEmpresa && de('tarefa:tx').segunda && !de('tarefa:tx').segunda.feito && nomeDaEmpresa(de('tarefa:tx').cliente) === 'Sem empresa vinculada'
  && nomeDaEmpresa(clientes[3]) === 'DELTA');
const TODOS13 = [...FOCOS_DECIMO, ...FOCOS_EXTRAS_DECIMO];
chk('os focos', igual(contarFocos(lista13, TODOS13), { falta: 2, calculado: 1, emdia: 1, frios: 1, todas: 5, semtarefa: 1, semempresa: 1, friosfalta: 1 }), contarFocos(lista13, TODOS13));
chk('a busca: o nome, o CNPJ (3 dígitos ou mais), o frio e a tarefa sem empresa; o foco que não existe é "todas"',
  igual(filtrarEmpresas(lista13, 'todas', 'beta', TODOS13).map(x => x.id), ['b']) && igual(filtrarEmpresas(lista13, 'todas', '444.444', TODOS13).map(x => x.id), ['d'])
  && igual(filtrarEmpresas(lista13, 'todas', 'yara', TODOS13).map(x => x.id), ['d']) && igual(filtrarEmpresas(lista13, 'todas', 'fulana', TODOS13).map(x => x.id), ['tarefa:tx'])
  && filtrarEmpresas(lista13, 'nenhum', '', TODOS13).length === 5 && igual(filtrarEmpresas(lista13, 'falta', 'epsilon', TODOS13), []));
const g13 = guiaDoDecimo(lista13, { ano: 2026, hoje: '2026-12-15' }).map(x => x.foco + ': ' + x.texto);
chk('o "Por onde começar" do 13º', igual(g13, [
  'semempresa: 1 tarefa do 13º está sem a empresa: abra e vincule a empresa na tarefa.',
  'calculado: 1 empresa tem o 13º calculado no Domínio em dezembro e a 2ª parcela sem o check: confira e marque na Agenda.',
  'falta: 2 empresas com a 2ª parcela por fazer e 2 com o INSS do 13º por fazer, até 18/12/2026 (sexta, em 3 dias).',
  'semtarefa: 1 empresa tem funcionário no Domínio e não tem a tarefa do 13º de 2026: confira se a folha é do escritório.',
  'friosfalta: 2 funcionários dos frios sem o recibo do 13º, em 1 empresa: os recibos saem em "Recibos do 13º".']), g13);
chk('depois do prazo, sem a data; sem nada, "tudo em dia"', !guiaDoDecimo(lista13, { ano: 2026, hoje: '2026-12-19' }).some(x => x.texto.includes('até 18/12'))
  && guiaDoDecimo([de('e')], { ano: 2026, hoje: '2026-12-15' })[0].ok && guiaDoDecimo([], { ano: 2026, hoje: '2026-12-15' })[0].texto.startsWith('Nenhuma empresa'));

console.log('As férias de fim de ano:');
chk('o título', ehFimDeAno('FÉRIAS DE FIM DE ANO (DEZEMBRO)') && !ehFimDeAno('Férias escritório') && ehSobreFerias('Conferencia Férias') && !ehSobreFerias('13° SALÁRIO'));
chk('a temporada: de novembro a janeiro; até junho, a do ano passado', igual(temporadaDoFimDeAno('2026-12-15'), { ano: 2026, de: '2026-11-01', ate: '2027-01-31' })
  && temporadaDoFimDeAno('2027-01-10').ano === 2026 && temporadaDoFimDeAno('2027-07-01').ano === 2027);
chk('o período escrito na tarefa', igual(periodoDoTexto('De 16/12/2026 a 04/01/2027, volta em 05/01/2027 (20 dias).'), { inicio: '2026-12-16', fim: '2027-01-04' })
  && periodoDoTexto('de 31/02/2026 a 10/03/2026') === null && periodoDoTexto('De 10/01/2027 a 05/01/2027') === null && periodoDoTexto('sem datas') === null);
chk('o pagamento: 2 dias antes do início, no dia útil (CLT, art. 145)', pagamentoDasFerias('2026-12-22') === '2026-12-18' && pagamentoDasFerias('2026-12-16') === '2026-12-14'
  && pagamentoDasFerias('2027-01-04') === '2026-12-31' && pagamentoDasFerias('2026-12-28') === '2026-12-24' && pagamentoDasFerias('lixo') === null);
const F1 = (descricao, o = {}) => ({ id: 'x', titulo: 'FÉRIAS DE FIM DE ANO (DEZEMBRO)', status: 'pendente', descricao, prazo: '2026-12-18', ...o });
const CONF = '☐ Confirmar com a empresa se vai ter férias no fim do ano: de quem e de quando a quando', CONF_OK = CONF.replace('☐', '☑');
const CALC = '☐ Calcular e enviar (o pagamento é até 2 dias antes do início)', CALC_OK = CALC.replace('☐', '☑');
const fa = (d, o, hoje = '2026-12-15') => fimDeAnoDaTarefa(F1(d, o), hoje);
chk('a confirmar com a empresa', fa(CONF + '\n' + CALC).estado === 'confirmar' && fa(CONF + '\n' + CALC).pagarAte === null);
chk('a calcular, com o pagamento: perto, hoje, vencido e longe', fa('De 22/12/2026 a 03/01/2027.\n' + CONF_OK + '\n' + CALC).atraso === 'perto'
  && fa('De 22/12/2026 a 03/01/2027.\n' + CONF_OK + '\n' + CALC, {}, '2026-12-18').atraso === 'hoje'
  && fa('De 16/12/2026 a 04/01/2027.\n' + CONF_OK + '\n' + CALC).atraso === 'atrasado' && fa('De 16/12/2026 a 04/01/2027.\n' + CONF_OK + '\n' + CALC).estado === 'calcular'
  && fa('De 28/12/2026 a 08/01/2027.\n' + CONF_OK + '\n' + CALC).atraso === null && fa('De 28/12/2026 a 08/01/2027.\n' + CONF_OK + '\n' + CALC).pagarAte === '2026-12-24');
chk('tudo marcado e aberta: feita, falta concluir na Agenda; concluída: feita, com o dia; sem lista: a calcular',
  fa(CONF_OK + '\n' + CALC_OK).estado === 'feita' && fa(CONF_OK + '\n' + CALC_OK).semConcluir
  && fa(CONF_OK, { status: 'concluida', concluida_em: '2026-12-10T12:00:00Z' }).concluidaEm === '2026-12-10' && !fa(CONF_OK, { status: 'concluida' }).semConcluir
  && fa('Ver com a empresa.').estado === 'calcular' && fa('De 16/12/2026 a 04/01/2027.\n' + CONF_OK + '\n' + CALC_OK).atraso === null);

console.log('As férias no Domínio:');
const pz = prazosDeFerias([
  { cliente_id: 'a', bloco: 'ferias', ferias_vencem_60: 2, ferias_vencem_30: 1, ferias_vencidas: 0, ferias_marcadas_60: 1, ferias_proximo_limite: '2027-01-20', dados_ate: '2026-12-14' },
  { cliente_id: 'a', bloco: 'ferias', ferias_vencem_60: 1, ferias_vencem_30: 0, ferias_vencidas: 1, ferias_marcadas_60: 0, ferias_proximo_limite: '2027-01-07', dados_ate: '2026-12-15' },
  { cliente_id: 'a', bloco: 'experiencia', ferias_vencidas: 9 },
  { cliente_id: null, bloco: 'ferias', ferias_vencidas: 3 },
]);
chk('dois códigos na mesma empresa: o maior de cada número e o limite mais cedo (a regra do vigia)', pz.size === 1
  && igual(pz.get('a'), { vencidas: 1, v30: 1, v60: 2, marcadas: 1, limite: '2027-01-07', dadosAte: '2026-12-15' }), pz.get('a'));
const tx = textosDosPrazos(pz.get('a'), '2026-12-15');
chk('as frases', tx.length === 2 && tx[0].aviso && tx[0].texto === '1 funcionário com as férias vencidas: os dias fora do período concessivo saem em dobro (CLT, art. 137).'
  && tx[1].aviso && tx[1].texto === 'Férias pra conceder: 2 funcionários nos próximos 60 dias (1 nos próximos 30), a primeira tem de começar até 07/01/2027; 1 já marcada no Domínio.', tx);
chk('o limite que já passou: os dias em dobro', textosDosPrazos({ vencidas: 0, v30: 0, v60: 1, marcadas: 0, limite: '2026-12-10' }, '2026-12-15')[0].texto
  === 'Férias pra conceder: 1 funcionário nos próximos 60 dias, a primeira já com dias em dobro.' && igual(textosDosPrazos(null, '2026-12-15'), []));

console.log('As férias dos frios:');
const fb = feriasDoFrio(F('bia', 'BIA', { admissao: '2025-03-10' }), [], '2026-12-15');
chk('o período em curso e o anterior completo, com o fim do concessivo e o último dia pra começar (30 dias antes do fim)', fb.inicio === '2026-03-10' && fb.fimAquisitivo === '2027-03-09'
  && fb.meses === 9 && igual(fb.anterior, { de: '2025-03-10', ate: '2026-03-09', concessivoAte: '2027-03-09', limite: '2027-02-08', recibo: null, situacao: 'prazo' })
  && aConceder(fb) && fb.umAnoEm === null, fb);
const fg = feriasDoFrio(F('gil', 'GIL', { admissao: '2024-01-01' }), [], '2026-12-15');
chk('o último dia pra começar já passou: começando agora, os dias depois do fim do concessivo saem em dobro', fg.anterior.situacao === 'dobro'
  && fg.anterior.limite === '2026-12-02' && fg.anterior.concessivoAte === '2026-12-31' && aConceder(fg), fg.anterior);
const fbPago = feriasDoFrio(F('bia', 'BIA', { admissao: '2025-03-10' }), [{ id: 'rf', funcionario_id: 'bia', tipo: 'ferias', competencia: '2026-07', periodo_de: '2026-07-01', total: 2600 }], '2026-12-15');
chk('com o recibo de férias dentro do concessivo, concedidas', !aConceder(fbPago) && fbPago.anterior.recibo.id === 'rf' && fbPago.anterior.situacao === 'concedidas' && fbPago.ultimo.id === 'rf');
const fa1 = feriasDoFrio(F('ana', 'ANA', { admissao: '2026-05-04' }), [], '2026-12-15');
chk('no primeiro ano: os meses e quando completa um ano de casa', fa1.inicio === '2026-05-04' && fa1.meses === 7 && fa1.anterior === null && fa1.umAnoEm === '2027-05-04' && !aConceder(fa1));
chk('sem a admissão, ou admitido depois de hoje, sem período', feriasDoFrio(F('x', 'X', { admissao: null }), [], '2026-12-15').semAdmissao
  && feriasDoFrio(F('x', 'X', { admissao: '2027-01-04' }), [], '2026-12-15').inicio === null);

console.log('As empresas das férias:');
const tFer = [
  { id: 'f-a', cliente_id: 'a', titulo: 'FÉRIAS DE FIM DE ANO (DEZEMBRO)', status: 'pendente', prazo: '2026-12-18', descricao: 'De 16/12/2026 a 04/01/2027.\n' + CONF_OK + '\n' + CALC },
  { id: 'f-b', cliente_id: 'b', titulo: 'FÉRIAS DE FIM DE ANO (DEZEMBRO)', status: 'pendente', prazo: '2026-12-18', descricao: CONF + '\n' + CALC },
  { id: 'f-b2', cliente_id: 'b', titulo: 'Férias da Maria', status: 'pendente', prazo: '2027-03-01', descricao: null },
  { id: 'f-old', cliente_id: 'e', titulo: 'FÉRIAS DE FIM DE ANO (DEZEMBRO)', status: 'pendente', prazo: '2025-12-18', descricao: CONF },
  { id: 'f-x', cliente_id: null, titulo: 'FÉRIAS DE FIM DE ANO (DEZEMBRO)', status: 'pendente', prazo: '2026-12-18', descricao: CONF },
  { id: 'f-13', cliente_id: 'c', titulo: '13° SALÁRIO 2° PARCELA E INSS (DEZEMBRO)', status: 'pendente', prazo: '2026-12-18', descricao: null },
];
const domF = dominioPorCliente([{ cliente_id: 'e', competencia: '2026-11', funcionarios_ativos: 2, ferias: 1200 }, { cliente_id: 'c', competencia: '2026-12', funcionarios_ativos: 7 }],
  ['funcionarios_ativos', 'ferias']);
const listaF = empresasDeFerias({ clientes, naCarteira: new Set(['a', 'b', 'd', 'e']), tarefas: tFer, dominio: domF, prazos: pz, funcs: friosD, recibos: [], hoje: '2026-12-15',
  meses: ['2026-12', '2026-11', '2026-10'] });
const deF = id => listaF.find(x => x.id === id);
chk('as empresas: o pagamento vencido primeiro, depois a tarefa sem empresa, depois o nome; a de fora da carteira só pelo Domínio e a de 2025 não entram',
  igual(listaF.map(x => x.id), ['a', 'tarefa:f-x', 'b', 'd', 'e']), listaF.map(x => x.id));
chk('o que cada uma tem', deF('a').fimDeAno.estado === 'calcular' && deF('a').fimDeAno.atraso === 'atrasado' && deF('a').prazos.vencidas === 1
  && deF('b').fimDeAno.estado === 'confirmar' && deF('b').outras.length === 1 && deF('e').fimDeAno === null && deF('e').funcionarios === 2
  && igual(deF('e').naFolha, [{ comp: '2026-11', ferias: 1200 }]) && deF('d').frios.length === 2 && deF('d').friosAConceder === 0);
const TODOSF = [...FOCOS_FERIAS, ...FOCOS_EXTRAS_FERIAS];
chk('os focos das férias', igual(contarFocos(listaF, TODOSF), { calcular: 1, confirmar: 2, vencidas: 1, conceder: 1, frios: 1, todas: 5, atrasadas: 1, semempresa: 1, friosconceder: 0 }),
  contarFocos(listaF, TODOSF));
const gF = guiaDeFerias(listaF, { hoje: '2026-12-15' }).map(x => x.foco);
chk('o "Por onde começar" das férias, na ordem', igual(gF, ['atrasadas', 'semempresa', 'calcular', 'confirmar', 'vencidas', 'conceder']), gF);
chk('sem nada, a frase de "nada pedindo atenção"', guiaDeFerias([], { hoje: '2026-12-15' })[0].ok);

console.log('Os caminhos:');
chk('a tarefa na Agenda', linkDaTarefa('ab c') === 'agenda.html?tarefa=ab%20c');
chk('a Folha de pagamento: a empresa, o mês, o recibo novo do funcionário e o "Voltar" (só pras telas do 13º e das férias)',
  linkDaFolha({ cliente: 'e4', competencia: '2026-12', novo: 'decimo2', funcionario: 'f1', volta: 'dp-decimo-terceiro.html' }) === 'dp-folha.html?cliente=e4&competencia=2026-12&novo=decimo2&funcionario=f1&volta=dp-decimo-terceiro.html'
  && linkDaFolha({ cliente: 'e4', competencia: 'lixo', recibo: 'r1', volta: 'https://exemplo.com/' }) === 'dp-folha.html?cliente=e4&recibo=r1'
  && Object.keys(VOLTAS).length === 2);
chk('o total do recibo em centavos', totalDoRecibo({ total: 900 }) === 90000 && totalDoRecibo({ total: 1333.33 }) === 133333 && totalDoRecibo(null) === 0);

console.log(falhas ? `\n${falhas} falha(s).` : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
