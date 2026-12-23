// O que falta no Domínio desde 16/12/2026 (assets/js/jornada-virada.js, 22/12/2026): a regra de cada dia, o que cada turma
// ainda precisa, o resumo do escritório, as frases do quadro, os filtros e o passo a passo. As contas à mão estão no
// comentário de cada caso; as turmas são de mentira.
// Rodar com: node tests/jornada-virada.test.mjs
import {
  GUIA_DOMINIO, PERGUNTAS_ESOCIAL, JORNADAS_ESOCIAL, PAGAR_DEZEMBRO, FOCOS_DA_VIRADA,
  regraDeHoje, acertoDaTurma, acertosDaEmpresa, envioDaEmpresa, resumoDaVirada, guiaDaVirada, passosNoDominio, saiAntesDoPrazo,
  horaDepois, horaAntesPorEmpresa, esocialPorEmpresa, contasDoEnvio, fraseDaHora
} from '../assets/js/jornada-virada.js';
import { DATA_42, DATA_40, ESOCIAL } from '../assets/js/jornada-6x1.js';

let falhas = 0;
const chk = (nome, cond, extra) => { if (!cond) falhas++; console.log((cond ? '  ✓ ' : '  ✗ ') + nome + (!cond && extra !== undefined ? ' → ' + extra : '')); };
const igual = (nome, obtido, esperado) => chk(nome, JSON.stringify(obtido) === JSON.stringify(esperado), JSON.stringify(obtido) + ' (esperado ' + JSON.stringify(esperado) + ')');

const HOJE = '2026-12-22', R = regraDeHoje(HOJE);
const g = extra => ({ codigo: 1, jornada: 10, tipo_escala: 0, semana: 'TTTTTTF', min_semana: 2640, min_maior_dia: 440, horas_semana: 44, horas_mes: 220, forma: 1, controle: 1, categoria: 101, unidade: 5, empregados: 1, ...extra });
const seis = g({ empregados: 5 });                                                                    // 6 dias de 7h20, por mês
const horista = g({ jornada: 11, semana: 'TTTTTCF', min_maior_dia: 528, unidade: 1, empregados: 3 }); // o sábado compensado, por hora
const nova = g({ jornada: 20, semana: 'TTTTTFF', min_semana: 2520, min_maior_dia: 504, horas_semana: 42, horas_mes: 210, empregados: 4 }); // 5 × 8h24
const soHoras = { ...nova, jornada: 21, horas_semana: 44, horas_mes: 220, empregados: 2 };             // trocou a jornada, não as horas
const soContrato = { ...seis, jornada: 22, horas_semana: 42, horas_mes: 210, empregados: 2 };          // trocou as horas, não a jornada
const parcial = g({ jornada: 23, semana: 'TTTTTTF', min_semana: 1800, min_maior_dia: 300, horas_semana: 30, horas_mes: 150, empregados: 1 });
const doze = g({ jornada: 24, tipo_escala: 1, semana: null, min_semana: null, min_maior_dia: null, horas_semana: 42, horas_mes: 180, empregados: 2 });

console.log('A regra de cada dia:');
igual('até 15/12/2026, nenhuma: a tela segue como era', [regraDeHoje('2026-12-15'), regraDeHoje(''), regraDeHoje(null)], [null, null, null]);
igual('em 16/12/2026: 42 horas por semana e 210 no mês', regraDeHoje('2026-12-16'), { desde: DATA_42, horas: 42, horasMes: 210 });
igual('até 15/12/2027, a mesma; em 16/12/2027: 40 e 200', [regraDeHoje('2027-12-15').horas, regraDeHoje('2027-12-16')], [42, { desde: DATA_40, horas: 40, horasMes: 200 }]);
// janeiro de 2027: 01/01 é feriado (sexta) e o sábado conta (IN MTb 1/1989): 02 (sáb), 04, 05, 06 e 07 → o 5º é 07/01
igual('a folha de dezembro, no máximo no 5º dia útil de janeiro: 07/01/2027', PAGAR_DEZEMBRO, '2027-01-07');

console.log('O que falta em cada turma:');
const tipo = (x, regra = R) => acertoDaTurma(x, regra).tipo;
igual('acima das 42 horas: a jornada nova e as horas', [tipo(seis), tipo(horista)], ['horas', 'horas']);
igual('a jornada nova já com duas folgas, e as horas do contrato nas de antes', tipo(soHoras), 'carga');
igual('as horas do contrato já em 42, e o horário da jornada somando 44', tipo(soContrato), 'horario');
igual('dentro das horas com uma folga só, e com o sábado compensado', [tipo(parcial), tipo(g({ semana: 'TTTTTCF', min_semana: 2400, min_maior_dia: 480, horas_semana: 40, horas_mes: 200 }))], ['folgas', 'folgas']);
igual('42 horas em 5 dias com duas folgas: só a Jornada eSocial nova', tipo(nova), 'esocial');
igual('a 12x36, quem está fora do controle e o turno seguem', [tipo(doze), tipo({ ...seis, controle: 2 }), tipo({ ...seis, controle: 6 })], ['segue', 'segue', 'segue']);
igual('sem as horas do contrato ou sem os dias da semana: a conferir', [tipo(g({ horas_semana: null, min_semana: null })), tipo(g({ semana: null }))], ['conferir', 'conferir']);
igual('em 16/12/2027, as 42 horas de duas folgas passam das 40', tipo(nova, regraDeHoje('2027-12-16')), 'horas');
// os minutos: 5 dias de 8h24 dão 2.520; o Domínio que arredonda pra 2.525 (42h05) não vira "horário acima"
igual('cinco minutos a mais no horário não acusam', tipo({ ...nova, min_semana: 2525 }), 'esocial');

console.log('O texto de cada turma:');
const texto = (x, regra = R) => acertoDaTurma(x, regra).texto;
igual('por mês: as horas do mês de 220 pra 210, sem mexer no salário', texto(seis), 'de 44 h pra até 42 h por semana ("Horas mês" de 220 pra 210), com a jornada nova de duas folgas; o salário do mês não muda');
// 220 ÷ 210 = 1,047619…: a hora sobe 4,76%
igual('por hora: a hora × 220 ÷ 210, mais 4,76%', texto(horista), 'de 44 h pra até 42 h por semana ("Horas mês" de 220 pra 210), com a jornada nova de duas folgas; recebem por hora: a hora × 220 ÷ 210 (mais 4,76%), na mesma data');
igual('o fator vai junto', [acertoDaTurma(horista, R).fator, acertoDaTurma(seis, R).fator], [1.047619, null]);
igual('sem as horas do mês no Domínio, a semana × 5 (44 × 5 = 220)', acertoDaTurma({ ...horista, horas_mes: null }, R).horasMes, 220);
// em 2027, das 210 pras 200: 1,05
igual('em 2027, a hora × 210 ÷ 200, mais 5%', acertoDaTurma({ ...nova, unidade: 1 }, regraDeHoje('2027-12-16')).fator, 1.05);
chk('trocada só a jornada, falta o "Horas mês" com a mesma data', /falta o "Horas mês" em 210, com a mesma data da jornada; o salário do mês não muda$/.test(texto(soHoras)), texto(soHoras));
igual('trocadas só as horas, falta a jornada', texto(soContrato), 'o contrato já está em 42 h, mas o horário da jornada soma 44 h: troque a jornada pela nova');
igual('o sábado compensado vira folga', texto(g({ semana: 'TTTTTCF', min_semana: 2400, min_maior_dia: 480, horas_semana: 40, horas_mes: 200 })), 'as horas cabem (40 h): falta a jornada nova, com duas folgas (o sábado compensado vira folga)');
// os dias que o escritório informou no plano não escondem o que falta no cadastro de lá
igual('42 horas com duas folgas: falta a Jornada eSocial, e com o S-2206 enviado, nada', [texto(nova), acertoDaTurma(nova, R, true).texto], ['as horas (42 h) e as folgas já cabem: falta só a Jornada eSocial nova', 'as horas (42 h) e as folgas já cabem']);
igual('os dias informados aqui não mudam o que falta no Domínio', tipo({ ...seis, semana: 'TTTTTTT', min_semana: null, informado: { semana: 'TTTTTFF', dias: 5 } }), 'horas');

console.log('Uma empresa:');
const a = acertosDaEmpresa([nova, parcial, horista, seis, g({ jornada: 99, empregados: 0 })], R);
igual('a turma mais urgente e a maior primeiro; a vazia não entra', a.turmas.map(t => [t.jornada, t.tipo]), [[10, 'horas'], [11, 'horas'], [23, 'folgas'], [20, 'esocial']]);
igual('quantos em cada situação: 13 no todo, 8 acima (3 por hora), 1 com a jornada de antes, 4 certos', [a.vinculos, a.acima, a.porHora, a.jornada, a.conferir, a.certos], [13, 8, 3, 1, 0, 4]);
igual('sem turma, nada', acertosDaEmpresa(null, R).vinculos, 0);

console.log('O S-2206 de cada empresa:');
const envio = (x, ac = a) => { const v = envioDaEmpresa(x, ac); return [v.de, v.aceitos, v.dispensados, v.abertos, v.faltam, v.pronto]; };
igual('sem a ponte, é a data do plano: nada marcado, nada enviado; marcada, os 13', [envio({ plano: null }), envio({ plano: { esocial_em: null } }), envio({ plano: { esocial_em: '2027-01-05' } })],
  [['plano', 0, 0, 0, 13, false], ['plano', 0, 0, 0, 13, false], ['plano', 13, 0, 0, 0, true]]);
const pz = (n, velha, aceitos, abertos) => ({ esocial_jornada_nova: n, esocial_jornada_antiga: velha, esocial_s2206_aceitos: aceitos, esocial_s2206_abertos: abertos });
igual('pela ponte: 4 com a jornada nova, 3 aceitos, 1 recusado → faltam 10', envio({ esocial: pz(4, 9, 3, 1) }), ['dominio', 3, 0, 1, 10, false]);
igual('todos aceitos e nada em aberto: pronto', envio({ esocial: pz(13, 0, 13, 0) }), ['dominio', 13, 0, 0, 0, true]);
igual('a ponte manda mais que a data do plano: marcado como enviado, mas faltam 2 no Domínio', envio({ plano: { esocial_em: '2027-01-05' }, esocial: pz(13, 0, 11, 0) }), ['dominio', 11, 0, 0, 2, false]);
igual('a ponte antiga (sem os números) não conta: vale o plano', envio({ plano: { esocial_em: '2027-01-05' }, esocial: pz(null, null, null, null) }), ['plano', 13, 0, 0, 0, true]);
// 4 de 42 h e 2 de 12x36 com 42 h por semana (a Jornada eSocial 2): dos 6, os 2 não precisam do S-2206 (a pergunta 5.9)
const comDoze = acertosDaEmpresa([nova, doze], R);
igual('a 12x36 que cabe nas 42 horas não precisa: 6 pessoas, 4 aceitos, 2 dispensados, pronto', [comDoze.dispensa, envio({ esocial: pz(6, 0, 4, 0) }, comDoze)], [2, ['dominio', 4, 2, 0, 0, true]]);
igual('só dispensa quem já está na Jornada eSocial nova: com 5 na nova e 4 aceitos, 1 dispensado e 1 que falta', envio({ esocial: pz(5, 1, 4, 0) }, comDoze), ['dominio', 4, 1, 0, 1, false]);
igual('a 12x36 de 44 horas por semana precisa', acertosDaEmpresa([{ ...doze, horas_semana: 44 }], R).dispensa, 0);
igual('os números a mais que os funcionários da foto não passam deles', envio({ esocial: pz(20, 0, 20, 0) }), ['dominio', 13, 0, 0, 0, true]);
igual('os códigos do Domínio da mesma empresa somam; a linha sem os números ou sem a empresa não entra',
  [...esocialPorEmpresa([{ cliente_id: 'a', ...pz(2, 1, 1, 0) }, { cliente_id: 'a', ...pz(3, 0, 3, 1) }, { cliente_id: 'b', ...pz(null, null, null, null) }, { cliente_id: null, ...pz(9, 0, 9, 0) }])],
  [['a', pz(5, 1, 4, 1)]]);
igual('sem linha nenhuma, nada', [esocialPorEmpresa(null).size, horaAntesPorEmpresa(undefined).size], [0, 0]);
igual('a frase dos envios', [contasDoEnvio({ aceitos: 0, dispensados: 0, faltam: 5, abertos: 0 }), contasDoEnvio({ aceitos: 1, dispensados: 1, faltam: 1, abertos: 1 }), contasDoEnvio({ aceitos: 7, dispensados: 2, faltam: 3, abertos: 2 }), contasDoEnvio({ aceitos: 4, dispensados: 0, faltam: 0, abertos: 0 })],
  ['nenhum aceito, faltam 5', '1 aceito, 1 que não precisa, falta 1 (1 recusado ou sem a resposta do eSocial)', '7 aceitos, 2 que não precisam, faltam 3 (2 recusados ou sem a resposta do eSocial)', '4 aceitos']);

console.log('A hora de quem recebe por hora:');
// antes: 5 pessoas a R$ 10,00 em 44 h. Em 42 h, pra o mês não cair: 10 × 44 ÷ 42 = 10,476… → R$ 10,48
const fotoAntes = { cliente_id: 'a', dados_ate: '2026-12-23', empregados: 5, com_salario: 5, hora_media: 10, horas_semana: 44 };
const deHora = (soma, extra = {}) => [g({ jornada: 30, semana: 'TTTTTFF', min_semana: 2520, min_maior_dia: 504, horas_semana: 42, horas_mes: 210, unidade: 1, empregados: 5, salarios: soma, ...extra })];
igual('subiu junto (R$ 10,48)', horaDepois(deHora(52.4), fotoAntes, R), { antes: 10, agora: 10.48, esperada: 10.48, ok: true });
igual('não subiu: a mesma hora em 42 h', horaDepois(deHora(50), fotoAntes, R), { antes: 10, agora: 10, esperada: 10.48, ok: false });
// 60% do aumento esperado: 10 + 0,476 × 0,6 = 10,2857. Com 10,28, pede conferência; com 10,29, não (a média muda com quem entra e sai)
igual('o limite: 60% do aumento esperado', [horaDepois(deHora(51.4), fotoAntes, R).ok, horaDepois(deHora(51.45), fotoAntes, R).ok], [false, true]);
igual('enquanto alguém segue nas 44 horas, não compara', horaDepois([...deHora(50), g({ unidade: 1, empregados: 1 })], fotoAntes, R), null);
igual('sem a foto de antes, com poucos salários ou com a foto já em 42 horas, não compara', [horaDepois(deHora(50), null, R), horaDepois(deHora(null), fotoAntes, R), horaDepois(deHora(50), { ...fotoAntes, com_salario: 3 }, R), horaDepois(deHora(50), { ...fotoAntes, horas_semana: 42 }, R)], [null, null, null, null]);
igual('quem recebe por mês não entra', horaDepois([{ ...deHora(50)[0], unidade: 5 }], fotoAntes, R), null);
igual('a frase: não subiu; subiu em dezembro; subiu em janeiro, com o reajuste no meio', [fraseDaHora(horaDepois(deHora(50), fotoAntes, R), '2026-12-28'), fraseDaHora(horaDepois(deHora(52.4), fotoAntes, R), '2026-12-31'), fraseDaHora(horaDepois(deHora(53.75), fotoAntes, R), '2027-01-04')],
  [{ certo: false, texto: 'Antes da mudança, a média era R$ 10,00, e agora é R$ 10,00. Pra o salário do mês não cair, ficaria perto de R$ 10,48: confira a alteração salarial.' },
    { certo: true, texto: 'Antes da mudança, a média era R$ 10,00, e agora é R$ 10,48: subiu junto com a queda das horas.' },
    { certo: null, texto: 'Antes da mudança, a média era R$ 10,00, e agora é R$ 10,75. O reajuste de janeiro também está nela: confira na folha se a hora subiu pela mudança das horas, que sozinha a levaria a R$ 10,48.' }]);
igual('a foto mais nova de cada empresa', horaAntesPorEmpresa([fotoAntes, { ...fotoAntes, dados_ate: '2026-12-10', hora_media: 9 }, { ...fotoAntes, cliente_id: null }]).get('a').hora_media, 10);

console.log('O escritório inteiro:');
const e = (id, grupos, plano = null, doDominio = true) => ({ id, grupos, plano, doDominio });
const todas = [e('a', [seis, horista]), e('b', [parcial]), e('c', [nova], { esocial_em: '2026-12-22' }), e('d', [seis], null, false), e('f', [])];
igual('antes de 16/12/2026, nada', resumoDaVirada(todas, '2026-12-15'), null);
const v = resumoDaVirada(todas, HOJE);
// a: 8 pessoas; b: 1; c: 4. A digitada na tela (sem o Domínio) e a sem turma ficam fora
igual('só as empresas com a jornada no Domínio: 3, com 13 funcionários', [v.empresas, v.vinculos, [...v.linhas.keys()]], [3, 13, ['a', 'b', 'c']]);
igual('a que marcou o envio sai sem o "falta"', v.linhas.get('c').turmas[0].texto, 'as horas (42 h) e as folgas já cabem');
igual('acima, por hora, com a jornada de antes e com o envio marcado', [v.acima, v.porHora, v.jornada, v.enviadas], [{ empresas: 1, pessoas: 8 }, { empresas: 1, pessoas: 3 }, { empresas: 1, pessoas: 1 }, 1]);

console.log('As frases do quadro e os filtros:');
const guia = guiaDaVirada(v, HOJE);
igual('uma por coisa, a mais urgente primeiro, cada uma com o filtro dela', guia.map(l => l.foco), ['acima', 'hora', 'jornada', 'envio']);
igual('as horas', guia[0].texto, '8 funcionários de 1 empresa seguem acima das 42 horas no Domínio.');
igual('quem recebe por hora', guia[1].texto, '3 deles recebem por hora, em 1 empresa: a hora sobe na mesma data, porque o salário do mês não pode cair.');
igual('a jornada de antes, no singular', guia[2].texto, '1 funcionário de 1 empresa está dentro das horas, mas com a jornada de antes no Domínio (uma folga só ou o sábado compensado).');
// de 22/12 a 15/01: 24 dias
igual('o S-2206, com o prazo e quantas marcaram', guia[3].texto, 'O S-2206 dos 13 funcionários vai até 15/01/2027 (faltam 24 dias), mesmo de quem já estava no limite: 1 empresa com o envio marcado no plano, 2 sem.');
const prazo = dia => guiaDaVirada(resumoDaVirada(todas, dia), dia).find(l => l.foco === 'envio');
igual('o prazo chegando vira aviso: a 11 dias não, a 10 sim', [prazo('2027-01-04').aviso, prazo('2027-01-05').aviso], [false, true]);
chk('na véspera, no dia e depois dele', /até amanhã, 15\/01\/2027/.test(prazo('2027-01-14').texto) && /vai até hoje/.test(prazo('2027-01-15').texto) && /\(o prazo passou\)/.test(prazo('2027-01-16').texto), prazo('2027-01-14').texto);
igual('nenhuma marcada', /nenhuma empresa com o envio marcado no plano\.$/.test(guiaDaVirada(resumoDaVirada([todas[0]], HOJE), HOJE).at(-1).texto), true);
igual('tudo certo: uma frase só, verde', guiaDaVirada(resumoDaVirada([todas[2]], HOJE), HOJE), [{ ok: true, texto: 'No Domínio, todos dentro das 42 horas e com as duas folgas, com o S-2206 em dia.' }]);
igual('sem empresa nenhuma, sem quadro', [guiaDaVirada(null, HOJE), guiaDaVirada(resumoDaVirada([], HOJE), HOJE)], [[], []]);
igual('em 2027, sem o S-2206 de 15/01 e com as 40 horas', guiaDaVirada(resumoDaVirada([todas[2]], '2027-12-20'), '2027-12-20').map(l => l.texto), ['4 funcionários de 1 empresa seguem acima das 40 horas no Domínio.']);
const quem = f => [...v.linhas.values()].filter(FOCOS_DA_VIRADA[f].teste).map(l => l.id);
igual('cada filtro com as empresas da frase', ['acima', 'hora', 'jornada', 'envio'].map(quem), [['a'], ['a'], ['b'], ['a', 'b']]);
igual('a empresa fora do resumo não entra em filtro nenhum', Object.values(FOCOS_DA_VIRADA).map(f => f.teste(null)), Object.keys(FOCOS_DA_VIRADA).map(() => false));
chk('todo filtro do quadro existe', guia.every(l => FOCOS_DA_VIRADA[l.foco] && FOCOS_DA_VIRADA[l.foco].rotulo));

console.log('O quadro com os números da ponte:');
// a: 8 pessoas (5 por mês e 3 por hora), nada feito; b: 1, com a jornada nova e o S-2206 aceito; c: 4 na jornada nova, 3 aceitos e 1 recusado
const daPonte = [{ ...todas[0], esocial: pz(0, 8, 0, 0) }, { ...todas[1], grupos: [g({ jornada: 23, semana: 'TTTTTFF', min_semana: 1800, min_maior_dia: 360, horas_semana: 30, horas_mes: 150 })], esocial: pz(1, 0, 1, 0) }, { ...todas[2], esocial: pz(4, 0, 3, 1) }];
const vp = resumoDaVirada(daPonte, HOJE), gp = guiaDaVirada(vp, HOJE);
igual('o S-2206 contado: 4 aceitos de 13, 1 recusado', [vp.envio, vp.enviadas], [{ peloDominio: true, aceitos: 4, dispensados: 0, abertos: 1, faltam: 9 }, 1]);
igual('a frase do prazo com a conta da ponte', gp.find(l => l.foco === 'envio').texto, 'O S-2206 dos 13 funcionários vai até 15/01/2027 (faltam 24 dias), mesmo de quem já estava no limite: 4 aceitos, faltam 9 (1 recusado ou sem a resposta do eSocial).');
igual('a turma certa, com a Jornada eSocial nova em todos, não diz que ela falta', vp.linhas.get('c').turmas[0].texto, 'as horas (42 h) e as folgas já cabem');
igual('com um na jornada de antes, segue dizendo', resumoDaVirada([{ ...daPonte[2], esocial: pz(3, 1, 3, 0) }], HOJE).linhas.get('c').turmas[0].texto, 'as horas (42 h) e as folgas já cabem: falta só a Jornada eSocial nova');
const semSubir = resumoDaVirada([{ id: 'h', doDominio: true, plano: null, grupos: deHora(50), horaAntes: fotoAntes }, { id: 'i', doDominio: true, plano: null, grupos: deHora(52.4), horaAntes: fotoAntes }], HOJE);
igual('a hora que não subiu: a frase e o filtro só com a empresa dela', [semSubir.horaErrada, guiaDaVirada(semSubir, HOJE).find(l => l.foco === 'horaerrada').texto, [...semSubir.linhas.values()].filter(FOCOS_DA_VIRADA.horaerrada.teste).map(l => l.id)],
  [1, 'Em 1 empresa, as horas já caíram e a hora de quem recebe por hora não subiu: sem a alteração salarial, o salário do mês cai.', ['h']]);
igual('tudo aceito: a frase verde', guiaDaVirada(resumoDaVirada([{ ...daPonte[2], esocial: pz(4, 0, 4, 0) }], HOJE), HOJE).map(l => l.texto), ['No Domínio, todos dentro das 42 horas e com as duas folgas, com o S-2206 em dia.']);

console.log('Quem sai da carteira antes do prazo do S-2206:');
igual('a saída até 15/01/2027 conta; depois dela e sem a saída, não', ['2026-12-31', '2027-01-15', '2027-01-16', null, undefined].map(saiAntesDoPrazo), [true, true, false, false, false]);
const comSaida = (saidas, dia = HOJE) => { const r = resumoDaVirada(todas.map(x => ({ ...x, saida: saidas[x.id] || null })), dia); return { r, g: guiaDaVirada(r, dia) }; };
const s1 = comSaida({ a: '2026-12-31' });
igual('uma empresa, com todos os funcionários dela, por último no quadro', [s1.r.saindo, s1.g.at(-1)], [{ empresas: 1, pessoas: 8 },
  { foco: 'saindo', texto: '1 empresa, com 8 funcionários, sai da carteira até 15/01/2027: combine quem manda o S-2206, nós ou o novo escritório.' }]);
igual('duas, e a que já marcou o envio fica fora da frase', [comSaida({ a: '2026-12-31', b: '2027-01-10', c: '2026-12-31' }).g.at(-1).texto], ['2 empresas, com 9 funcionários, saem da carteira até 15/01/2027: combine quem manda o S-2206, nós ou o novo escritório.']);
igual('o filtro com as mesmas empresas', [...comSaida({ a: '2026-12-31', c: '2026-12-31' }).r.linhas.values()].filter(FOCOS_DA_VIRADA.saindo.teste).map(l => l.id), ['a']);
igual('a saída depois do prazo não muda nada', [comSaida({ a: '2027-02-01' }).g.map(l => l.foco), comSaida({ a: '2027-02-01' }).r.linhas.get('a').saida], [['acima', 'hora', 'jornada', 'envio'], null]);
igual('em 2027, sem o S-2206, a saída não entra', comSaida({ a: '2027-12-31' }, '2027-12-20').r.saindo, { empresas: 0, pessoas: 0 });

console.log('O passo a passo no Domínio:');
const passos = passosNoDominio(R), junto = passos.map(p => p.titulo + ': ' + p.texto).join(' ');
igual('seis passos, na ordem de fazer', passos.map(p => p.titulo), ['O horário de verdade', 'A jornada nova', 'Os funcionários, em lote', 'Quem recebe por hora', 'Quem já estava no limite', 'A folha de dezembro']);
// 10 × 220 ÷ 210 = 10,476… → R$ 10,48, pra cima, como no guia
chk('a hora do exemplo, pra cima: R$ 10,48', junto.includes('a hora × 220 ÷ 210 (R$ 10,00 vira R$ 10,48)'), passos[3].texto);
chk('as horas do mês, a data da alteração e o dia de pagar', junto.includes('"Horas mês" com 210,00') && junto.includes('até 16/12/2026') && junto.includes('O pagamento é até 07/01/2027'));
igual('antes da data e em 16/12/2027 (o guia dela ainda não existe), nenhum', [passosNoDominio(null), passosNoDominio(regraDeHoje('2027-12-16'))], [[], []]);
igual('as jornadas novas do eSocial: de 13 a 19, sem repetir', JORNADAS_ESOCIAL.map(j => j[0]), [13, 14, 15, 16, 17, 18, 19]);
chk('os endereços são da Domínio e do gov.br', GUIA_DOMINIO.startsWith('https://suporte.dominioatendimento.com/') && PERGUNTAS_ESOCIAL.startsWith('https://www.gov.br/esocial/') && ESOCIAL.fonte.startsWith('https://'));
chk('nenhum travessão nos textos da tela', ![junto, ...guia.map(l => l.texto), ...a.turmas.map(t => t.texto)].some(t => t.includes('—')));

console.log(falhas ? `\n${falhas} FALHA(S)` : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
