// Os MEIs com o endereço do escritório na Receita (assets/js/endereco-meis.js, 23/12/2026): quem entra na consulta, a sala
// do complemento, o endereço daqui escrito de vários jeitos, a outra sala do prédio, os endereços que se repetem, o baixado
// e quem não é mais MEI, a lista da tarefa e o tempo previsto. As pessoas e os CNPJs são inventados.
// Rodar com: node tests/endereco-meis.test.mjs
import { ENDERECO, REPETIDO, chaveDoEndereco, enderecoEscrito, itensDaLista, lerMei, meisDoCadastro, ondeFica, semResposta, separar, tempoPrevisto, unidadeDe } from '../assets/js/endereco-meis.js';
import { readFileSync } from 'node:fs';

let falhas = 0;
const chk = (nome, cond, extra) => { if (!cond) falhas++; console.log((cond ? '  ✓ ' : '  ✗ ') + nome + (!cond && extra !== undefined ? ' → ' + JSON.stringify(extra) : '')); };
const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);

console.log('Quem entra na consulta');
const cad = (id, nome, documento, mais = {}) => ({ id, nome_principal: nome, documento, tipo_pessoa: 'PJ', status: 'ativo', regime_tributario: 'MEI', porte_empresa: null, ...mais });
const CLIENTES = [
  cad('m1', 'ZULMIRA INVENTADA 00000000191', '11.000.000/0001-01'), cad('m2', '12.000.000 ANA INVENTADA', '12000000000102'),
  cad('m3', 'INATIVO INVENTADO', '13000000000103', { status: 'inativo' }), cad('m4', 'SIMPLES INVENTADO LTDA', '14000000000104', { regime_tributario: 'Simples Nacional' }),
  cad('m5', 'PELO PORTE INVENTADO', '15000000000105', { regime_tributario: null, porte_empresa: 'MEI' }), cad('m6', 'PESSOA INVENTADA', '00000000191', { tipo_pessoa: 'PF' }),
  cad('m7', 'SEM CNPJ INVENTADO', ''), cad('m8', 'ANA REPETIDA', '12.000.000/0001-02'), cad('m9', 'CNPJ COM LETRA', '1A.BCD.234/0001-05', { status: 'em_transicao' }),
];
const meis = meisDoCadastro(CLIENTES);
chk('o MEI ativo ou em transição, pelo regime ou pelo porte, com o CNPJ, sem repetir, por nome', igual(meis.map(c => c.id), ['m2', 'm9', 'm5', 'm1']), meis.map(c => c.id));
chk('sem ninguém, a lista vazia', igual(meisDoCadastro(null), []) && igual(meisDoCadastro([null]), []));

console.log('A sala do complemento');
const sala = s => { const u = unidadeDe(s); return u ? u.tipo + ' ' + u.numero : null; };
const salas = { 'SALA 02': 'sala 2', 'SALA: 2;': 'sala 2', 'SL 2': 'sala 2', 'SALA02': 'sala 2', 'SALA Nº 2': 'sala 2', 'SALA N 12': 'sala 12', '2 ANDAR SALA 5': 'sala 5', '2º ANDAR': null, 'LOJA 1': 'loja 1',
  'APTO 201': 'apartamento 201', 'AP 201': 'apartamento 201', 'CONJ 3': 'conjunto 3', 'BOX 4': 'box 4', 'CASA': null, 'FUNDOS': null, '': null, 'SALA COMERCIAL': null };
for (const [de, para] of Object.entries(salas)) chk(`"${de}" → ${para}`, sala(de) === para, sala(de));
chk('sem complemento nenhum', unidadeDe(null) === null && unidadeDe(undefined) === null);

console.log('O endereço daqui');
const J = { descricao_situacao_cadastral: 'ATIVA', opcao_pelo_mei: true, descricao_tipo_de_logradouro: 'RUA', logradouro: 'DOZE DE MAIO', numero: '483', complemento: 'SALA 2', bairro: 'CENTRO', municipio: 'TRES COROAS', uf: 'RS', cep: '95660000' };
const onde = mais => ondeFica({ ...J, ...mais });
chk('a rua por extenso, na sala 2', onde({}) === 'escritorio');
chk('a rua com o número (12 DE MAIO), a sala com zero e sem sala nenhuma', onde({ logradouro: '12 DE MAIO' }) === 'escritorio' && onde({ complemento: 'SALA 02' }) === 'escritorio' && onde({ complemento: '' }) === 'escritorio' && onde({ complemento: null }) === 'escritorio');
chk('o tipo da rua dentro do nome', onde({ descricao_tipo_de_logradouro: '', logradouro: 'RUA DOZE DE MAIO' }) === 'escritorio');
chk('a sala escrita no número', onde({ numero: '483 SALA 2', complemento: '' }) === 'escritorio' && onde({ numero: '483 SALA 4', complemento: '' }) === 'predio');
chk('outra sala, a loja e o apartamento do prédio são "noutra sala"', onde({ complemento: 'SALA 4' }) === 'predio' && onde({ complemento: 'LOJA 2' }) === 'predio' && onde({ complemento: 'APTO 2' }) === 'predio');
chk('outro número, outra rua e outra cidade não são daqui', onde({ numero: '4830' }) === 'outro' && onde({ numero: '48' }) === 'outro' && onde({ logradouro: 'TREZE DE MAIO' }) === 'outro' && onde({ municipio: 'TAQUARA' }) === 'outro');
chk('a consulta sem endereço', ondeFica({}) === 'outro' && ondeFica(null) === 'outro');
chk('o endereço escrito', enderecoEscrito(J) === 'Rua Doze de Maio, 483, Sala 2, Centro, Tres Coroas/RS', enderecoEscrito(J));
chk('e é o do contrato do kit de boas-vindas', ENDERECO === 'Rua Doze de Maio, 483, Sala 2' && readFileSync(new URL('../clientes/editar.html', import.meta.url), 'utf8').includes(ENDERECO + ' - Centro - Três Coroas/RS'));

console.log('O mesmo endereço');
chk('com o tipo da rua dentro ou fora, e o número com zero', chaveDoEndereco({ ...J, logradouro: 'RUA DAS FLORES', numero: '010' }) === chaveDoEndereco({ ...J, logradouro: 'Das Flores', numero: '10' }));
chk('sem número não dá pra dizer', chaveDoEndereco({ ...J, numero: 'S/N' }) === null && chaveDoEndereco({ ...J, numero: '' }) === null && chaveDoEndereco({ ...J, numero: '0' }) === null);
chk('a mesma rua noutra cidade é outro', chaveDoEndereco(J) !== chaveDoEndereco({ ...J, municipio: 'TAQUARA' }));

console.log('O que a consulta diz de cada um');
const ler = (id, nome, mais) => lerMei(cad(id, nome, '1' + id.replace(/\D/g, '').padStart(13, '0')), { ...J, ...mais });
const daqui = ler('1', 'ANA INVENTADA 00000000191', {});
chk('o nome sem o CPF, o documento e o grupo', daqui.nome === 'ANA INVENTADA' && daqui.documento === '10000000000001' && daqui.onde === 'escritorio' && !daqui.marcas.length, daqui);
const inapta = ler('2', 'BIA INVENTADA', { descricao_situacao_cadastral: 'INAPTA', data_situacao_cadastral: '2025-03-04' });
chk('a inapta segue na lista do endereço, com a marca e a data', !inapta.baixada && igual(inapta.marcas, ['inapta desde 04/03/2025']), inapta.marcas);
const saiu = ler('3', 'CAIO INVENTADO', { opcao_pelo_mei: false });
chk('quem não é mais MEI leva a marca', saiu.naoEhMei && igual(saiu.marcas, ['não é mais MEI']));
chk('a consulta que não diz se é MEI não marca', !ler('4', 'DORA', { opcao_pelo_mei: null }).naoEhMei);
const baixado = ler('5', 'ELI INVENTADO', { descricao_situacao_cadastral: 'BAIXADA', data_situacao_cadastral: '2024-01-31', opcao_pelo_mei: false });
chk('o baixado não vira "não é mais MEI"', baixado.baixada && !baixado.naoEhMei && igual(baixado.marcas, ['baixada desde 31/01/2024']), baixado.marcas);

console.log('A separação');
const FLORES = { logradouro: 'DAS FLORES', numero: '10', complemento: '' };
const linhas = [daqui, inapta, saiu, baixado, ler('6', 'FABIO', { complemento: 'SALA 4' }), ler('7', 'GIL', FLORES), ler('8', 'HUGO', { ...FLORES, numero: '010' }), ler('9', 'IVO', { ...FLORES, complemento: 'FUNDOS' }),
  ler('10', 'JANA', { ...FLORES, numero: '11' }), ler('11', 'KEILA', { ...FLORES, numero: 'S/N' }), ler('12', 'LIA', { ...FLORES, numero: 'S/N' }), ler('13', 'NOEMIA', { ...FLORES, numero: 'S/N' })];
const s = separar(linhas);
chk('os do escritório: a inapta e quem não é mais MEI entram, o baixado não', igual(s.escritorio.map(l => l.nome), ['ANA INVENTADA', 'BIA INVENTADA', 'CAIO INVENTADO']), s.escritorio.map(l => l.nome));
chk('noutra sala, o baixado e quem não é mais MEI', igual([s.predio, s.baixadas, s.naoSaoMei].map(g => g.map(l => l.nome).join()), ['FABIO', 'ELI INVENTADO', 'CAIO INVENTADO']));
chk(`o endereço com ${REPETIDO} ou mais aparece; o sem número, não`, s.repetidos.length === 1 && igual(s.repetidos[0].linhas.map(l => l.nome), ['GIL', 'HUGO', 'IVO']) && s.repetidos[0].endereco.startsWith('Rua das Flores, 10'), s.repetidos);
chk('sem linha nenhuma, tudo vazio', Object.values(separar([])).every(g => g.length === 0) && Object.values(separar(null)).every(g => g.length === 0));

console.log('A lista e o tempo');
chk('um item por MEI, com o CNPJ escrito', igual(itensDaLista([daqui]), ['ANA INVENTADA (10.000.000/0000-01)']), itensDaLista([daqui]));
chk('o que a base pública não tem fica só com o cadastro', igual(semResposta(CLIENTES[1]), { id: 'm2', nome: 'ANA INVENTADA', documento: '12000000000102', marcas: [] }));
chk('o tempo previsto', tempoPrevisto(308) === 'uns 10 minutos' && tempoPrevisto(20) === '1 minuto' && tempoPrevisto(60) === 'uns 2 minutos' && tempoPrevisto(400) === 'uns 15 minutos', [308, 20, 60, 400].map(tempoPrevisto));

console.log(falhas ? `\n${falhas} FALHA(S)` : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
