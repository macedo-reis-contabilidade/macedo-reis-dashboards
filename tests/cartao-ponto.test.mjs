// O leitor dos cartões ponto (assets/js/cartao-ponto.js, 10/12/2026): o que a tela faz com a leitura da função
// extract-document (modo cartao_ponto). Nomes, números e horários inventados.
// Rodar com: node tests/cartao-ponto.test.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  horasDe, marcacao, hhmm, papelDaColuna, limpo, lerResposta, conferirCartao, horasDasMarcacoes, horasDoCartao, nomesBatem,
  acharFuncionario, comprovantesDoCartao, atestadoDosComprovantes, textoDoComprovante, periodoDoCartao, periodoDosCartoes,
  linhasDoCartao, tipoDoArquivo, entradaUtil, abaComoTexto, giroDaResposta,
} from '../assets/js/cartao-ponto.js';
import { linhasIniciais, calcularRecibo } from '../assets/js/folha-recibos.js';

let falhas = 0;
const chk = (nome, cond, extra) => { if (!cond) falhas++; console.log((cond ? '  ✓ ' : '  ✗ ') + nome + (!cond && extra !== undefined ? ' → ' + extra : '')); };
const perto = (a, b) => a != null && b != null && Math.abs(a - b) < 1e-6;
const raiz = fileURLToPath(new URL('../', import.meta.url));

console.log('As horas:');
chk('"09:40" é 9,667 h; "-01:30" é −1,5; "0:05"; vazio e texto, null', perto(horasDe('09:40'), 9 + 40 / 60) && horasDe('-01:30') === -1.5 && perto(horasDe('0:05'), 5 / 60)
  && horasDe('') === null && horasDe('FOLGA') === null && horasDe(null) === null && horasDe('7h20') === 7 + 20 / 60);
chk('a marcação com zero à esquerda, o asterisco fora; 25:00 não é marcação', marcacao('6:22') === '06:22' && marcacao('11:30*') === '11:30' && marcacao('25:00') === null && marcacao('x') === null);
chk('h:mm de volta', hhmm(73) === '73:00' && hhmm(40 + 25 / 60) === '40:25' && hhmm(-1.5) === '-1:30' && hhmm(null) === '');

console.log('O que é cada coluna:');
const papeis = { 'NORMAIS': 'normais', 'Horas Normais': 'normais', 'FALTAS': 'faltas', 'EXTRAS': 'extras', 'HE 50%': 'extras50', 'Ex100%': 'extras100',
  'Extras 100%': 'extras100', 'DSR': 'dsr', 'D.S.R.': 'dsr', 'ATRAS.': 'atrasos', 'Abono': 'atestado', 'Ad. Not.': 'noturno', 'Banco': 'banco', 'Trabalhadas': 'trabalhadas', 'Observação': null };
chk('os nomes dos sistemas de ponto viram o papel na folha', Object.entries(papeis).every(([n, p]) => papelDaColuna(n) === p),
  Object.entries(papeis).filter(([n, p]) => papelDaColuna(n) !== p).map(([n]) => n + '=' + papelDaColuna(n)).join(', '));

console.log('A resposta da leitura:');
// um cartão no jeito do Secullum (01/12 a 31/12, lido no dia 10): seg a qui 9:40, sex 5:20, o domingo com o descanso
const dia = (data, marcacoes, valores, extra = {}) => ({ data, marcacoes, valores, manuais: [], obs: null, ...extra });
const CARTAO = {
  tipo: 'cartao_ponto', empresa: 'EMPRESA DE TESTE LTDA', nome: 'FULANA DE TAL TESTE', nome_cortado: false, numero_folha: '12', admissao: '2026-09-08',
  funcao: 'Auxiliar', periodo_de: '2026-12-01', periodo_ate: '2026-12-31', horario: 'seg a qui 06:25-11:30 e 12:55-17:30; sex 06:25-11:45',
  colunas: ['NORMAIS', 'FALTAS', 'EXTRAS', 'DSR', 'ATRAS.'],
  totais: { NORMAIS: '68:25', FALTAS: '04:35', EXTRAS: '00:00', DSR: '07:20', 'ATRAS.': '00:00' },
  dias: [
    dia('2026-12-01', ['06:22', '11:30', '12:55', '17:30'], { NORMAIS: '09:40' }),
    dia('2026-12-02', ['06:20', '11:30', '12:51', '17:30'], { NORMAIS: '09:40' }),
    dia('2026-12-03', ['06:23', '11:30', '12:54', '17:30'], { NORMAIS: '09:40' }, { manuais: ['17:30'] }),
    dia('2026-12-04', ['06:23', '11:45'], { NORMAIS: '05:20' }),
    dia('2026-12-06', [], { DSR: '07:20' }),
    dia('2026-12-07', ['06:22', '11:30'], { NORMAIS: '05:05', FALTAS: '04:35' }),
    dia('2026-12-08', ['06:22', '11:30', '12:55', '17:30'], { NORMAIS: '09:40' }),
    dia('2026-12-09', ['06:27', '11:30', '12:53', '17:30'], { NORMAIS: '09:40' }),
    dia('2026-12-10', ['06:24', '11:30', '12:55', '17:30'], { NORMAIS: '09:40' }, { manuais: ['11:30', '12:55', '17:30', '23:59'] }),
    dia('2026-12-11', [], {}),
  ],
  duvidas: ['CPF 123.456.789-09 no cabeçalho'],
};
const COMP = { tipo: 'comprovante', especie: 'declaracao_comparecimento', nome: 'Fulana de Tal', data: '2026-12-07', das: '13:50', ate: '14:50', dias_afastamento: null, duvidas: [] };
let r = lerResposta({ documentos: [CARTAO, COMP, { tipo: 'outro', descricao: 'uma nota fiscal' }, { tipo: 'cartao_ponto', nome: '' }] }, { arquivo: 'fotos.zip', pagina: 3 });
const c = r.cartoes[0];
chk('um cartão, um comprovante e o que não é cartão; o cartão sem nome fica de fora', r.cartoes.length === 1 && r.comprovantes.length === 1 && r.outros.length === 1 && r.outros[0].descricao === 'uma nota fiscal');
chk('o cartão: o nome, o número, a admissão, o período, as colunas com o papel', c.nome === 'FULANA DE TAL TESTE' && c.numero === '12' && c.admissao === '2026-09-08' && c.de === '2026-12-01' && c.ate === '2026-12-31'
  && c.colunas.map(x => x.papel).join() === 'normais,faltas,extras,dsr,atrasos' && c.origem.arquivo === 'fotos.zip', JSON.stringify(c.colunas));
chk('o dia vazio fica de fora; a marcação manual só se for do dia', c.dias.length === 9 && c.dias[8].manuais.join() === '11:30,12:55,17:30');
chk('número longo (CPF) não passa no texto livre', c.duvidas[0] === 'CPF … no cabeçalho' && limpo('PIS 123.45678.90-1 ok') === 'PIS … ok' && limpo('das 08:00 às 09:00') === 'das 08:00 às 09:00');
chk('a resposta que é uma lista ou um item só também vale; lixo não quebra', lerResposta([CARTAO]).cartoes.length === 1 && lerResposta(CARTAO).cartoes.length === 1
  && lerResposta(null).cartoes.length === 0 && lerResposta({ documentos: [null, 3, 'x'] }).outros.length === 0);
const repetido = lerResposta({ documentos: [{ ...CARTAO, dias: [...CARTAO.dias, dia('2026-12-01', ['06:22', '11:30'], { NORMAIS: '09:40' })] }] }).cartoes[0];
chk('a mesma data duas vezes vira um dia só, sem somar duas vezes', repetido.dias.filter(d => d.data === '2026-12-01').length === 1 && conferirCartao(repetido).fecha === true);

console.log('A conferência:');
let k = conferirCartao(c);
chk('a soma dos dias fecha com os totais em todas as colunas', k.fecha === true && k.temTotais && k.colunas.every(x => x.fecha), JSON.stringify(k.colunas));
// a foto em perspectiva: a leitura pôs as faltas do dia 07 no dia 08 e esqueceu as normais do 09
const torto = lerResposta({ documentos: [{ ...CARTAO, dias: CARTAO.dias.map(d => d.data === '2026-12-09' ? { ...d, valores: {} } : d) }] }).cartoes[0];
k = conferirCartao(torto);
chk('a leitura que pulou um dia não fecha, e diz a coluna', k.fecha === false && k.colunas.find(x => x.nome === 'NORMAIS').fecha === false && perto(k.colunas.find(x => x.nome === 'NORMAIS').soma, 68 + 25 / 60 - (9 + 40 / 60)));
const semTotal = lerResposta({ documentos: [{ ...CARTAO, totais: {} }] }).cartoes[0];
chk('sem a linha dos totais, não há o que conferir', conferirCartao(semTotal).temTotais === false && conferirCartao(semTotal).fecha === false);

console.log('As horas do recibo:');
let h = horasDoCartao(c);
chk('as normais e o descanso do cartão; sem extra; as faltas só pra informar', perto(h.normais, 68 + 25 / 60) && perto(h.dsr, 7 + 20 / 60) && h.he50 === 0 && h.he100 === 0 && perto(h.faltas, 4 + 35 / 60), JSON.stringify(h));
chk('os dias trabalhados, o primeiro e o último com marcação, os dias com marcação à mão', h.trabalhados === 8 && h.primeiro === '2026-12-01' && h.ultimo === '2026-12-10' && h.manuais.join() === '2026-12-03,2026-12-10');
// as extras sem percentual: no domingo e no feriado viram 100%
const comExtra = lerResposta({ documentos: [{ ...CARTAO, totais: { ...CARTAO.totais, EXTRAS: '05:00' }, dias: [...CARTAO.dias,
  dia('2026-12-05', ['07:00', '10:00'], { EXTRAS: '03:00' }), dia('2026-12-13', ['08:00', '10:00'], { EXTRAS: '02:00' })] }] }).cartoes[0];
h = horasDoCartao(comExtra);
chk('a coluna EXTRAS: o sábado vai pros 50%, o domingo pros 100%', perto(h.he50, 3) && perto(h.he100, 2), JSON.stringify(h));
const feriadoTeste = lerResposta({ documentos: [{ tipo: 'cartao_ponto', nome: 'X', colunas: ['HE 50%', 'Normais'], totais: {}, dias: [dia('2026-11-20', ['08:00', '12:00'], { 'HE 50%': '04:00' })] }] }).cartoes[0];
chk('a coluna que já diz 50% fica nos 50%, mesmo no feriado (o sistema de ponto já separou)', perto(horasDoCartao(feriadoTeste).he50, 4) && horasDoCartao(feriadoTeste).he100 === 0);
// o cartão de papel: só as marcações (a da madrugada passa da meia-noite; a ímpar avisa)
const papel = lerResposta({ documentos: [{ tipo: 'cartao_ponto', nome: 'Y', colunas: [], totais: {}, dias: [dia('2026-12-01', ['22:00', '02:00'], {}), dia('2026-12-02', ['08:00', '12:00', '13:00'], {})] }] }).cartoes[0];
h = horasDoCartao(papel);
chk('o cartão de papel: as horas pelas marcações, com a virada da meia-noite e o aviso da marcação ímpar', h.semCalculo && perto(h.normais, 8) && h.avisos.length === 2 && /ímpar em 02\/12/.test(h.avisos[1]), JSON.stringify(h));
chk('as marcações em pares', perto(horasDasMarcacoes(['06:22', '11:30', '12:55', '17:30']).horas, 5 + 8 / 60 + 4 + 35 / 60) && horasDasMarcacoes(['08:00']).impar === true);
const trab = lerResposta({ documentos: [{ tipo: 'cartao_ponto', nome: 'Z', colunas: ['Trabalhadas', 'HE 50%'], totais: { Trabalhadas: '50:00', 'HE 50%': '06:00' }, dias: [] }] }).cartoes[0];
chk('só "Trabalhadas": as normais são as trabalhadas menos as extras', perto(horasDoCartao(trab).normais, 44) && perto(horasDoCartao(trab).he50, 6));

console.log('Quem é o funcionário:');
const FUNCS = [{ id: 'a', nome: 'FULANA' }, { id: 'b', nome: 'CICLANO DA SILVA' }, { id: 'c', nome: 'BELTRANA DE SOUZA LIMA' }, { id: 'd', nome: 'JOAO PEDRO' }, { id: 'e', nome: 'JOAO' }];
chk('o nome inteiro do cartão acha o primeiro nome do cadastro (a planilha da Vitória)', acharFuncionario('FULANA DE TAL TESTE', FUNCS).id === 'a' && acharFuncionario('FULANA DE TAL TESTE', FUNCS).como === 'parecido');
chk('o nome igual, sem acento e sem as preposições', acharFuncionario('Ciclano da Silva', FUNCS).id === 'b' && acharFuncionario('Ciclano da Silva', FUNCS).como === 'nome' && nomesBatem('JOSÉ ÁVILA', 'JOSE AVILA') === 100);
chk('o nome cortado no fim do cartão ("… L") acha o inteiro', acharFuncionario('BELTRANA DE SOUZA L', FUNCS).id === 'c' && acharFuncionario('BELTRANA DE SOUZA L', FUNCS).como === 'nome');
chk('com dois parecidos, o que bate mais (JOAO PEDRO SANTOS → JOAO PEDRO, não JOAO)', acharFuncionario('JOAO PEDRO SANTOS', FUNCS).id === 'd');
chk('nenhum parecido: ninguém; empate: escolher na tela', acharFuncionario('MARIA', FUNCS).id === null && acharFuncionario('JOAO', [{ id: 'x', nome: 'JOAO' }, { id: 'y', nome: 'JOÃO' }]).id === null
  && acharFuncionario('JOAO', [{ id: 'x', nome: 'JOAO' }, { id: 'y', nome: 'JOÃO' }]).candidatos.length === 2);
chk('sobrenome diferente não bate', nomesBatem('FULANA SOUZA', 'FULANA LIMA') === 0 && nomesBatem('', 'X') === 0);

console.log('Os comprovantes:');
chk('o comprovante é do cartão de quem o trouxe', comprovantesDoCartao(c, r.comprovantes).length === 1 && comprovantesDoCartao({ nome: 'OUTRA PESSOA' }, r.comprovantes).length === 0);
chk('a declaração de comparecimento não paga a hora', atestadoDosComprovantes(c, r.comprovantes) === 0 && /não paga a hora/.test(textoDoComprovante(r.comprovantes[0])));
const atest = lerResposta({ documentos: [{ ...COMP, especie: 'atestado_medico', data: '2026-12-07', das: null, ate: null, dias_afastamento: 1 }] }).comprovantes;
chk('o atestado médico paga as faltas do dia (a regra do escritório)', perto(atestadoDosComprovantes(c, atest), 4 + 35 / 60) && /paga a hora/.test(textoDoComprovante(atest[0])) && /07\/12/.test(textoDoComprovante(atest[0])));

console.log('O período e a competência:');
chk('o cartão do mês fechado no dia 10: de 01/12 a 10/12, em dezembro', JSON.stringify(periodoDoCartao(c)) === JSON.stringify({ de: '2026-12-01', ate: '2026-12-10', competencia: '2026-12' }));
chk('o período mais comum dos cartões', JSON.stringify(periodoDosCartoes([c, c, papel])) === JSON.stringify({ de: '2026-12-01', ate: '2026-12-10', competencia: '2026-12' }) && periodoDosCartoes([]) === null);

console.log('As linhas do recibo:');
const fh = { tipo_valor: 'hora', valor: 8.5, horas_semana: 44, admissao: '2026-09-08' };
const base = linhasIniciais('mensal', fh, '2026-12', {});
let ls = linhasDoCartao(horasDoCartao(c), fh, base);
chk('quem recebe por hora: as horas e o descanso do cartão, sem a linha das extras vazia', ls.map(l => l.ev).join() === 'horas,dsr' && perto(ls[0].q, 68 + 25 / 60) && perto(ls[1].q, 7 + 20 / 60), JSON.stringify(ls));
let calc = calcularRecibo({ tipo_valor: 'hora', valor: 8.5, horas_semana: 44, competencia: '2026-12', itens: ls, arredondar: false });
chk('o valor sai como no recibo, cada linha arredondada: 68:25 × 8,50 = 581,54 e 7:20 × 8,50 = 62,33, 643,87', calc.total === 64387, calc.total);
ls = linhasDoCartao(horasDoCartao(comExtra), fh, base, 4 + 35 / 60);
chk('com extras e o atestado: as linhas na ordem da folha', ls.map(l => l.ev).join() === 'horas,dsr,he50,he100,atestado' && perto(ls[4].q, 4 + 35 / 60), ls.map(l => l.ev).join());
const fm = { tipo_valor: 'mes', valor: 2600, horas_semana: 44, admissao: '2026-01-01' };
ls = linhasDoCartao(horasDoCartao(c), fm, linhasIniciais('mensal', fm, '2026-12', { adiantamento: 104000 }));
chk('quem recebe por mês: o salário fica, as faltas descontam, o adiantamento já pago fica', ls.map(l => l.ev).join() === 'salario,faltas,adiantamento' && perto(ls[1].q, 4 + 35 / 60) && ls[2].q === 1040, JSON.stringify(ls));

console.log('Os arquivos:');
chk('o que cada arquivo é', tipoDoArquivo('IMG_01.JPG') === 'foto' && tipoDoArquivo('a.heic') === 'heic' && tipoDoArquivo('x.pdf') === 'pdf' && tipoDoArquivo('ponto.xlsm') === 'planilha'
  && tipoDoArquivo('p.csv') === 'planilha' && tipoDoArquivo('tudo.zip') === 'zip' && tipoDoArquivo('nota.txt') === null);
chk('dentro do ZIP, sem as pastas e o lixo do Mac', entradaUtil('fotos/a.jpg') && !entradaUtil('__MACOSX/fotos/._a.jpg') && !entradaUtil('fotos/') && !entradaUtil('._a.jpg') && !entradaUtil('.DS_Store'));
const txt = abaComoTexto({ nome: 'Ponto', linhas: [['Nome', 'FULANA', '', ''], [46357, 0.2652777777777778, 0.4791666666666667, ''], [], ['Total', '73:00', 1.5]] });
chk('a aba em texto: a data e a hora do Excel viram texto, as células vazias do fim saem', txt === 'Aba "Ponto":\nNome | FULANA\n01/12/2026 | 06:22 | 11:30\nTotal | 73:00 | 1,5', JSON.stringify(txt));

console.log('A foto de lado:');
chk('o lado do topo vira os graus no sentido horário que deixam o documento de pé', giroDaResposta({ topo_na_imagem: 'esquerda' }) === 90
  && giroDaResposta({ topo_na_imagem: 'Direita ' }) === 270 && giroDaResposta({ topo_na_imagem: 'baixo' }) === 180);
chk('de pé, a leitura normal e o que não se entende: nada a girar', giroDaResposta({ topo_na_imagem: 'cima' }) === 0 && giroDaResposta({ documentos: [] }) === 0
  && giroDaResposta(null) === 0 && giroDaResposta([{ topo_na_imagem: 'esquerda' }]) === 0 && giroDaResposta({ topo_na_imagem: 90 }) === 0);
chk('a resposta que só pede pra girar não vira cartão nenhum', JSON.stringify(lerResposta({ topo_na_imagem: 'esquerda' })) === JSON.stringify({ cartoes: [], comprovantes: [], outros: [] }),
  JSON.stringify(lerResposta({ topo_na_imagem: 'esquerda' })));

console.log('O que a função pede:');
const srv = readFileSync(raiz + 'supabase/functions/extract-document/servidor.ts', 'utf8');
chk('o modo cartao_ponto existe, com o prompt e o limite de resposta maior', /"cartao_ponto"/.test(srv) && /SYSTEM_PROMPT_CARTAO_PONTO/.test(srv) && /modo === "cartao_ponto" \? 8192/.test(srv));
chk('o prompt manda devolver o lado do topo da foto de lado, sem ler', /"topo_na_imagem": "esquerda" \| "direita" \| "baixo"/.test(srv) && /NÃO leia: retorne só/.test(srv));
chk('o prompt manda conferir a soma e não devolver CPF, nascimento nem o que o comprovante diz da saúde',
  /CONFIRA PELA SOMA/.test(srv) && /NUNCA devolva/.test(srv) && /CPF, RG, PIS/.test(srv) && /data de nascimento/.test(srv) && /diagnóstico, CID/.test(srv));

console.log(falhas ? '\n' + falhas + ' falha(s).' : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
