// O campo Cliente que busca no cadastro (assets/js/cliente-cadastro.js, 14/12/2026, pedido do Samuel: "assim com em todos
// os serviços da vitrine, permite que colocar o nome busque o cadastro da empresa em nosso sistema"). O nome do cadastro
// (sem o CNPJ e o CPF que o nome do MEI traz), quem é pessoa (a mensagem fala pelo primeiro nome) e quem é sociedade
// ("Oi! Tudo bem?"), o nome do arquivo, a busca (as palavras sem acento e sem pontuação, o CNPJ e o CPF, a ordem: a
// carteira primeiro) e a linha de cada empresa na lista. E o que as janelas fazem com isso: a mensagem e o nome dos
// arquivos dos produtos do societário, dos honorários e dos planos do MEI.
// As empresas daqui são inventadas.
// Rodar com: node tests/cliente-cadastro.test.mjs
import { readFileSync } from 'node:fs';
import { COLS_CADASTRO, nomeDoCadastro, ehPessoa, saudacaoDoCadastro, rotuloDoArquivo, acharNoCadastro, detalheDoCadastro, semAcento } from '../assets/js/cliente-cadastro.js';
import { PRODUTOS, mensagemDoProduto, nomeDoArquivo, dadosDoOrcamento } from '../assets/js/societario-produtos.js';
import { mensagemDosHonorarios, linkDaProposta } from '../assets/js/honorarios-contabeis.js';
import { nomeDoArquivo as nomeDosPlanos } from '../assets/js/mei-planos-janela.js';

let falhas = 0;
const chk = (nome, cond, extra) => { if (!cond) falhas++; console.log((cond ? '  ✓ ' : '  ✗ ') + nome + (!cond && extra !== undefined ? ' → ' + JSON.stringify(extra) : '')); };
const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// o cadastro inventado: sociedades, um MEI com o CNPJ na frente do nome, um MEI antigo com o CPF no fim, um empresário
// individual, uma pessoa física, uma inativa e uma em transição
const LTDA = { id: 'a1', nome_principal: 'PADARIA BOM GRÃO LTDA', nome_fantasia: 'BOM GRÃO', documento: '11222333000181', cidade: 'Três Coroas', uf: 'RS', status: 'ativo', tipo_pessoa: 'PJ', regime_tributario: 'Simples Nacional', natureza_juridica: 'Sociedade Empresária Limitada' };
const LTDA2 = { id: 'a2', nome_principal: 'A.B. INDÚSTRIA DE MALHAS LTDA', nome_fantasia: 'AB MALHAS', documento: '22333444000172', cidade: 'Igrejinha', uf: 'RS', status: 'ativo', tipo_pessoa: 'PJ', regime_tributario: 'Simples Nacional', natureza_juridica: '206-2 - Sociedade Empresária Limitada' };
const SEM_FANT = { id: 'a3', nome_principal: 'COMERCIO DE PECAS SERRA EIRELI', nome_fantasia: '', documento: '33444555000163', cidade: '', uf: '', status: 'ativo', tipo_pessoa: 'PJ', regime_tributario: 'Lucro Presumido', natureza_juridica: '' };
const MEI = { id: 'm1', nome_principal: '12.345.678 FULANA DE TAL', nome_fantasia: 'DOCES DA FULANA', documento: '12345678000195', cidade: 'Taquara', uf: 'RS', status: 'ativo', tipo_pessoa: 'PJ', regime_tributario: 'MEI', natureza_juridica: 'Empresário (Individual)' };
const MEI_CPF = { id: 'm2', nome_principal: 'CICRANO DA SILVA 12345678909', nome_fantasia: '', documento: '98765432000110', cidade: 'Três Coroas', uf: 'RS', status: 'ativo', tipo_pessoa: 'PJ', regime_tributario: 'MEI', natureza_juridica: '' };
const INDIV = { id: 'e1', nome_principal: 'BELTRANO SOUZA', nome_fantasia: '45.678.901 BELTRANO SOUZA', documento: '45678901000123', cidade: 'Três Coroas', uf: 'RS', status: 'ativo', tipo_pessoa: 'PJ', regime_tributario: 'Simples Nacional', natureza_juridica: '213-5 - Empresário (Individual)' };
const PF = { id: 'p1', nome_principal: 'BELTRANA DE SOUZA', nome_fantasia: '', documento: '11144477735', cidade: 'Três Coroas', uf: 'RS', status: 'ativo', tipo_pessoa: 'PF', regime_tributario: null, natureza_juridica: null };
const INATIVA = { id: 'i1', nome_principal: 'PADARIA BOM SABOR LTDA', nome_fantasia: '', documento: '44555666000154', cidade: 'Parobé', uf: 'RS', status: 'inativo', tipo_pessoa: 'PJ', regime_tributario: 'Simples Nacional', natureza_juridica: 'Sociedade Empresária Limitada' };
const TRANS = { id: 't1', nome_principal: 'PADARIA DO VALE LTDA', nome_fantasia: '', documento: '55666777000145', cidade: 'Taquara', uf: 'RS', status: 'em_transicao', tipo_pessoa: 'PJ', regime_tributario: 'Simples Nacional', natureza_juridica: 'Sociedade Empresária Limitada' };
const LISTA = [LTDA, LTDA2, SEM_FANT, MEI, MEI_CPF, INDIV, PF, INATIVA, TRANS];
const CARTEIRA = new Set(['a2', 'm1', 't1']);

console.log('O nome do cadastro');
chk('a razão social como está no cadastro', nomeDoCadastro(LTDA) === 'PADARIA BOM GRÃO LTDA' && nomeDoCadastro(LTDA2) === 'A.B. INDÚSTRIA DE MALHAS LTDA');
chk('sem o CNPJ que o nome do MEI traz na frente', nomeDoCadastro(MEI) === 'FULANA DE TAL', nomeDoCadastro(MEI));
chk('sem o CPF que o nome do MEI antigo traz no fim', nomeDoCadastro(MEI_CPF) === 'CICRANO DA SILVA', nomeDoCadastro(MEI_CPF));
chk('sem razão social, o fantasia; sem nada, vazio', nomeDoCadastro({ nome_principal: '', nome_fantasia: 'LOJA X' }) === 'LOJA X' && nomeDoCadastro({}) === '' && nomeDoCadastro(null) === '');
chk('os espaços sobrando saem', nomeDoCadastro({ nome_principal: '  LOJA   DO  ZE  ' }) === 'LOJA DO ZE');

console.log('Pessoa ou sociedade');
chk('a pessoa física, o MEI e o empresário individual são pessoas', ehPessoa(PF) && ehPessoa(MEI) && ehPessoa(INDIV) && ehPessoa(MEI_CPF));
chk('a natureza do empresário individual, de todo jeito que o cadastro guarda', ['Empresário (Individual)', '213-5 - Empresário (Individual)', '2135', 'EMPRESARIO INDIVIDUAL']
  .every(n => ehPessoa({ tipo_pessoa: 'PJ', natureza_juridica: n })));
chk('a sociedade não é pessoa (a natureza decide, mesmo com o regime MEI no cadastro)', !ehPessoa(LTDA) && !ehPessoa(LTDA2) && !ehPessoa(INATIVA)
  && !ehPessoa({ tipo_pessoa: 'PJ', regime_tributario: 'MEI', natureza_juridica: 'Sociedade Empresária Limitada' })
  && !ehPessoa({ tipo_pessoa: 'PJ', natureza_juridica: '2062' }) && !ehPessoa({ tipo_pessoa: 'PJ', natureza_juridica: 'Associação Privada' }));
chk('sem a natureza, o regime MEI decide; sem nada, sociedade', ehPessoa({ tipo_pessoa: 'PJ', regime_tributario: 'MEI' }) && !ehPessoa(SEM_FANT) && !ehPessoa({}) && !ehPessoa(null));
chk('a saudação: o nome da pessoa; a sociedade, nenhum', saudacaoDoCadastro(MEI) === 'FULANA DE TAL' && saudacaoDoCadastro(PF) === 'BELTRANA DE SOUZA'
  && saudacaoDoCadastro(INDIV) === 'BELTRANO SOUZA' && saudacaoDoCadastro(LTDA) === '' && saudacaoDoCadastro(SEM_FANT) === '');

console.log('O nome no arquivo');
chk('a sociedade, pelo fantasia', rotuloDoArquivo(LTDA) === 'BOM GRÃO' && rotuloDoArquivo(LTDA2) === 'AB MALHAS');
chk('sem fantasia, a razão social sem o tipo', rotuloDoArquivo(SEM_FANT) === 'COMERCIO DE PECAS SERRA' && rotuloDoArquivo(INATIVA) === 'PADARIA BOM SABOR'
  && rotuloDoArquivo({ nome_principal: 'ALFA SERVICOS - ME' }) === 'ALFA SERVICOS' && rotuloDoArquivo({ nome_principal: 'BETA COMERCIO S/A' }) === 'BETA COMERCIO'
  && rotuloDoArquivo({ nome_principal: 'GAMA LTDA EPP' }) === 'GAMA' && rotuloDoArquivo({ nome_principal: 'DELTA TECNOLOGIA SLU' }) === 'DELTA TECNOLOGIA');
chk('a palavra que só começa igual fica (MERCADO não perde o ME)', rotuloDoArquivo({ nome_principal: 'SUPERMERCADO' }) === 'SUPERMERCADO'
  && rotuloDoArquivo({ nome_principal: 'ALFA MERCADO' }) === 'ALFA MERCADO');
chk('sem o que o Windows recusa num nome de arquivo, e até 40 letras', rotuloDoArquivo({ nome_principal: 'X', nome_fantasia: 'A/B: "C"*?' }) === 'A B C'
  && rotuloDoArquivo({ nome_principal: 'X', nome_fantasia: 'A'.repeat(60) }).length === 40);
chk('a pessoa não tem rótulo (o arquivo fica com o primeiro nome)', rotuloDoArquivo(MEI) === '' && rotuloDoArquivo(PF) === '' && rotuloDoArquivo(INDIV) === '' && rotuloDoArquivo(null) === '');

console.log('A busca');
const nomes = l => l.map(c => c.id);
chk('com menos de 2 letras, nada', acharNoCadastro(LISTA, '').length === 0 && acharNoCadastro(LISTA, 'p').length === 0 && acharNoCadastro(LISTA, ' . ').length === 0);
chk('o começo de uma palavra não pega o meio de outra ("ab" não acha SABOR; "dustria" não acha nada)', igual(nomes(acharNoCadastro(LISTA, 'ab')), ['a2'])
  && acharNoCadastro(LISTA, 'dustria').length === 0 && igual(nomes(acharNoCadastro(LISTA, 'sab')), ['i1']));
chk('cada palavra, em qualquer ordem, sem acento e sem maiúscula', igual(nomes(acharNoCadastro(LISTA, 'grao bom')), ['a1']) && igual(nomes(acharNoCadastro(LISTA, 'Grão')), ['a1'])
  && igual(nomes(acharNoCadastro(LISTA, 'malhas ind')), ['a2']));
chk('a pontuação não atrapalha: "ab" acha o "A.B.", e "a.b." também', igual(nomes(acharNoCadastro(LISTA, 'ab ind')), ['a2']) && igual(nomes(acharNoCadastro(LISTA, 'a.b.')), ['a2'])
  && igual(nomes(acharNoCadastro(LISTA, 'AB IND')), ['a2']));
chk('o fantasia também vale', igual(nomes(acharNoCadastro(LISTA, 'doces')), ['m1']) && igual(nomes(acharNoCadastro(LISTA, 'ab malhas')), ['a2']));
chk('só com números (3 ou mais), o CNPJ e o CPF, com ou sem pontos', igual(nomes(acharNoCadastro(LISTA, '11.222.333')), ['a1']) && igual(nomes(acharNoCadastro(LISTA, '111444')), ['p1'])
  && acharNoCadastro(LISTA, '12').length === 0);
const pad = acharNoCadastro(LISTA, 'padaria', { naCarteira: CARTEIRA });
chk('a ordem: a da carteira primeiro, a inativa por último, e o nome em ordem', igual(nomes(pad), ['t1', 'a1', 'i1']), nomes(pad));
chk('o que começa com o texto vem antes, na mesma situação', igual(nomes(acharNoCadastro([{ id: 'x', nome_principal: 'LOJA SOUZA' }, { id: 'y', nome_principal: 'SOUZA LOJA' }], 'souza')), ['y', 'x']));
chk('no máximo 8, ou o limite pedido', acharNoCadastro(Array.from({ length: 20 }, (_, i) => ({ id: 'z' + i, nome_principal: 'EMPRESA ' + i })), 'empresa').length === 8
  && acharNoCadastro(LISTA, 'padaria', { limite: 2 }).length === 2);
chk('a linha sem nome não entra, e a lista vazia não quebra', acharNoCadastro([{ id: 'v', nome_principal: '', nome_fantasia: '' }], 'ab').length === 0 && acharNoCadastro(null, 'abc').length === 0);

console.log('A linha de cada empresa na lista');
chk('o fantasia (quando é outro nome), o CNPJ e a cidade', detalheDoCadastro(LTDA2, CARTEIRA) === 'AB MALHAS · 22.333.444/0001-72 · Igrejinha/RS', detalheDoCadastro(LTDA2, CARTEIRA));
chk('fora da carteira, diz', detalheDoCadastro(LTDA, CARTEIRA) === 'BOM GRÃO · 11.222.333/0001-81 · Três Coroas/RS · fora da carteira', detalheDoCadastro(LTDA, CARTEIRA));
chk('a inativa e a em transição, a situação', detalheDoCadastro(INATIVA, CARTEIRA).endsWith('inativa no cadastro') && detalheDoCadastro(TRANS, CARTEIRA).endsWith('em transição'));
chk('o fantasia igual ao nome não se repete; a pessoa física com o CPF', detalheDoCadastro(INDIV, CARTEIRA).startsWith('45.678.901/0001-23') && detalheDoCadastro(PF, null) === '111.444.777-35 · Três Coroas/RS', detalheDoCadastro(INDIV, CARTEIRA));
chk('sem a carteira (a leitura dela falhou), não diz "fora da carteira"', !detalheDoCadastro(LTDA, null).includes('carteira'));
chk('lê as colunas que usa (com a natureza jurídica), e nenhuma credencial', ['id', 'nome_principal', 'nome_fantasia', 'documento', 'cidade', 'uf', 'status', 'tipo_pessoa', 'regime_tributario', 'natureza_juridica']
  .every(c => COLS_CADASTRO.split(/,\s*/).includes(c)) && !/credenciais|\*/.test(COLS_CADASTRO));
chk('o sem acento das comparações', semAcento('ÇÃO  Ée') === 'cao ee');

console.log('O que as janelas fazem com a empresa escolhida');
const E = PRODUTOS.extincao;
const msgLtda = mensagemDoProduto(E, { nome: saudacaoDoCadastro(LTDA2), quem: 'Samuel', validade: '2027-01-29' });
chk('a sociedade: a mensagem sem nome ("Oi! Tudo bem?")', msgLtda.startsWith('Oi! Tudo bem? Aqui é o Samuel, da Macedo & Reis Contabilidade.'), msgLtda.split('\n')[0]);
const msgMei = mensagemDoProduto(E, { nome: saudacaoDoCadastro(MEI), quem: 'Samuel', validade: '2027-01-29' });
chk('a pessoa: pelo primeiro nome, sem o número e sem gritar', msgMei.startsWith('Oi, Fulana! Tudo bem?'), msgMei.split('\n')[0]);
chk('o orçamento com o nome do cadastro', dadosDoOrcamento({ cliente: nomeDoCadastro(LTDA2), dia: '2026-12-14', valores: {} }).cliente === 'A.B. INDÚSTRIA DE MALHAS LTDA');
// (desde 17/12/2026, duas imagens: a apresentação, que não leva o cliente, e o orçamento, a segunda)
chk('o arquivo do orçamento: o fantasia da sociedade, o primeiro nome da pessoa', nomeDoArquivo(E, saudacaoDoCadastro(LTDA2), 1, rotuloDoArquivo(LTDA2)) === 'Orçamento - Extinção de empresa - AB MALHAS.png'
  && nomeDoArquivo(E, saudacaoDoCadastro(MEI), 1, rotuloDoArquivo(MEI)) === 'Orçamento - Extinção de empresa - Fulana.png'
  && nomeDoArquivo(E, 'Fulano de Tal', 1) === 'Orçamento - Extinção de empresa - Fulano.png' && nomeDoArquivo(E, '', 0, 'AB MALHAS') === 'Extinção de empresa.png');
const msgHc = mensagemDosHonorarios({ nome: saudacaoDoCadastro(LTDA), quem: 'Samuel', perfil: 'constituida', link: linkDaProposta('constituida', 'https://exemplo.github.io/') });
chk('os honorários: a sociedade sem nome, a pessoa pelo primeiro nome', msgHc.startsWith('Oi! Tudo bem?')
  && mensagemDosHonorarios({ nome: saudacaoDoCadastro(PF), quem: 'Samuel', perfil: 'constituida', link: '' }).startsWith('Oi, Beltrana!'), msgHc.split('\n')[0]);
chk('os planos do MEI: o arquivo com o fantasia da sociedade, ou o primeiro nome', nomeDosPlanos('', 0, 4, rotuloDoArquivo(LTDA)) === 'Planos MEI - BOM GRÃO (1 de 4).png'
  && nomeDosPlanos(saudacaoDoCadastro(MEI), 1, 4, rotuloDoArquivo(MEI)) === 'Planos MEI - Fulana (2 de 4).png' && nomeDosPlanos('', 0, 2) === 'Planos MEI (1 de 2).png');

console.log('As janelas ligam a busca');
const janelas = ['societario-produtos-janela.js', 'honorarios-contabeis-janela.js', 'mei-planos-janela.js'].map(f => [f, readFileSync(new URL('../assets/js/' + f, import.meta.url), 'utf8')]);
chk('as três janelas da Vitrine ligam a busca no campo do cliente', janelas.every(([, t]) => /ligarBuscaNoCadastro\(\$\('(sp|hc|pm)Cliente'\)/.test(t)), janelas.filter(([, t]) => !/ligarBuscaNoCadastro/.test(t)).map(([f]) => f));
const vitrine = readFileSync(new URL('../comercial-servicos.html', import.meta.url), 'utf8');
chk('a Vitrine abre cada janela com o supabase (sem ele, não há busca)', /abrirHonorarios\(\{ supabase,/.test(vitrine) && /abrirPlanosMei\(\{ supabase,/.test(vitrine)
  && (vitrine.match(/abrirProdutoSocietario\(\{ produto: '\w+', supabase,/g) || []).length === 4);

console.log(falhas ? '\n' + falhas + ' falha(s).' : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
