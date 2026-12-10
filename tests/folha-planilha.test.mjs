// A planilha de frios do DP no cadastro da Folha de pagamento (assets/js/folha-planilha.js, 10/12/2026): o jeito da planilha
// da Vitória (a aba FUNCIONÁRIOS com a lista de agora em cima e as antigas embaixo; o nome e o CNPJ da empresa no alto dos
// recibos). Nomes, valores e CNPJ inventados.
// Rodar com: node tests/folha-planilha.test.mjs
import { valorDaCelula, tipoPeloValor, empresaDaPlanilha, lerPlanilhaDeFrios, planoDaImportacao } from '../assets/js/folha-planilha.js';

let falhas = 0;
const chk = (nome, cond, extra) => { if (!cond) falhas++; console.log((cond ? '  ✓ ' : '  ✗ ') + nome + (!cond && extra !== undefined ? ' → ' + extra : '')); };

const FUNCIONARIOS = {
  nome: 'FUNCIONÁRIOS',
  linhas: [
    ['Nº', 'FUNCIONÁRIOS', 'SALÁRIO', 'COMPETÊNCIA'], [], ['', '', '', ''],
    ['', 'ANA', 11, '12/2026'], ['', 'BRUNO LIMA', '8,50', ''], ['', 'CARLA', 9.5, ''], ['', 'ana', 12, ''], ['', 'DIEGO SOUZA', 2610, ''],
    [], [],
    ['', 'ANA', 8.15, '08/2025'], ['', 'ZECA', 10, '09/2025'], ['', 'ANTIGO', 2350, ''],
    [44], [45, '', 5],
  ],
};
const RECIBOS = { nome: 'RECIBOS', linhas: [[], ['', 'EMPRESA DE TESTE LTDA - ME', '', '', '', '', '', 'Folha     Mensal'], ['', 'CNPJ: 11.222.333/0001-81'], [], ['', 'FUNCIONÁRIO', '', 16]] };

console.log('Os valores:');
chk('o número do Excel, o texto com vírgula, com milhar e com R$', valorDaCelula(11) === 11 && valorDaCelula('8,50') === 8.5 && valorDaCelula('1.234,56') === 1234.56 && valorDaCelula('R$ 9,50') === 9.5 && valorDaCelula('9.5') === 9.5);
chk('o vazio e o texto não são valor', valorDaCelula('') === null && valorDaCelula('a combinar') === null && valorDaCelula(null) === null);
chk('acima de R$ 100, é o salário do mês; até lá, a hora', tipoPeloValor(2610) === 'mes' && tipoPeloValor(12) === 'hora' && tipoPeloValor(100) === 'hora');

console.log('A planilha:');
chk('a empresa pelo CNPJ no alto dos recibos, com o nome da linha de cima', JSON.stringify(empresaDaPlanilha([FUNCIONARIOS, RECIBOS])) === JSON.stringify({ cnpj: '11222333000181', nome: 'EMPRESA DE TESTE LTDA - ME' }));
const r = lerPlanilhaDeFrios([RECIBOS, FUNCIONARIOS]);
chk('acha a aba dos funcionários (mesmo sendo a segunda) e a lista de agora', r.aba === 'FUNCIONÁRIOS' && r.funcionarios.map(f => f.nome).join() === 'ANA,BRUNO LIMA,CARLA,DIEGO SOUZA', JSON.stringify(r.funcionarios));
chk('o valor e o jeito de receber de cada um', r.funcionarios.map(f => f.valor + '/' + f.tipo_valor).join() === '11/hora,8.5/hora,9.5/hora,2610/mes');
chk('o nome repetido na lista fica com o primeiro, e é dito', r.repetidos.length === 1 && r.repetidos[0].nome === 'ana' && r.repetidos[0].linha === 7);
chk('as listas antigas, depois da linha em branco, ficam de fora e são contadas', r.antigas === 3, r.antigas);
chk('a empresa vem junto', r.empresa && r.empresa.cnpj === '11222333000181');
chk('sem a aba com as colunas do nome e do valor: o porquê', /Não achei a lista/.test(lerPlanilhaDeFrios([RECIBOS]).erro) && /Não achei/.test(lerPlanilhaDeFrios([]).erro));
const outra = lerPlanilhaDeFrios([{ nome: 'Planilha1', linhas: [['Nome', 'Valor da hora'], ['FULANO', 10]] }]);
chk('outro jeito de planilha: "Nome" e "Valor da hora" numa aba qualquer', outra.funcionarios && outra.funcionarios.length === 1 && outra.funcionarios[0].valor === 10);

console.log('O plano:');
const EXIST = [
  { id: 'a', nome: 'ANA PAULA DE TESTE', valor: 11, tipo_valor: 'hora', saida: null },
  { id: 'b', nome: 'BRUNO LIMA', valor: 8, tipo_valor: 'hora', saida: null },
  { id: 'x', nome: 'XAVIER', valor: 10, tipo_valor: 'hora', saida: null },
  { id: 'y', nome: 'YARA', valor: 10, tipo_valor: 'hora', saida: '2026-10-31' },
];
const p = planoDaImportacao(r.funcionarios, EXIST);
const acao = n => p.itens.find(i => i.nome === n);
chk('quem já está com o mesmo valor: igual, desmarcado (o primeiro nome da planilha acha o nome inteiro do cadastro)', acao('ANA').acao === 'igual' && acao('ANA').func.id === 'a' && !acao('ANA').marcado);
chk('o valor mudou: atualizar, marcado', acao('BRUNO LIMA').acao === 'atualizar' && acao('BRUNO LIMA').func.id === 'b' && acao('BRUNO LIMA').marcado);
chk('quem não está: novo, marcado', acao('CARLA').acao === 'novo' && acao('CARLA').marcado && acao('DIEGO SOUZA').acao === 'novo');
chk('quem está no cadastro e não na planilha (sem saída): aparece à parte', p.fora.map(f => f.id).join() === 'x');
const d = planoDaImportacao([{ nome: 'JOAO', valor: 9, tipo_valor: 'hora' }], [{ id: 'j1', nome: 'JOAO SILVA', valor: 9, tipo_valor: 'hora' }, { id: 'j2', nome: 'JOAO SOUZA', valor: 9, tipo_valor: 'hora' }]);
chk('parecido com dois: escolher na tela, desmarcado', d.itens[0].acao === 'duvida' && d.itens[0].candidatos.length === 2 && !d.itens[0].marcado);
const sv = planoDaImportacao([{ nome: 'SEM VALOR', valor: null, tipo_valor: 'hora' }], []);
chk('sem o valor na planilha: não entra sozinho', sv.itens[0].acao === 'sem_valor' && !sv.itens[0].marcado);

console.log(falhas ? '\n' + falhas + ' falha(s).' : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
