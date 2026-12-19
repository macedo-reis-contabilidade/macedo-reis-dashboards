// O lote "Puxar dados da Receita" da Base mestre (assets/js/receita-cadastro.js, 19/12/2026): só os campos vazios,
// o endereço só quando o que o cadastro tem dele confere com o da Receita, e os avisos do que a Receita mostra diferente.
// Rodar com: node tests/receita-cadastro.test.mjs — empresas e endereços inventados, nada de cliente.
import {
  preenchimentoPelaReceita, confrontarEndereco, enderecoDaReceita, avisosDaReceita, portePelaReceita,
  naCarteiraHoje, formatarCnae, COLUNAS_DO_LOTE, CAMPOS_ENDERECO
} from '../assets/js/receita-cadastro.js';

let falhas = 0;
const ok = (cond, rotulo) => { if (!cond) falhas++; console.log((cond ? '  ✓ ' : '  ✗ ') + rotulo); };
const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// a resposta da BrasilAPI, inventada
const RECEITA = {
  cnpj: '11222333000181', razao_social: 'EMPRESA INVENTADA LTDA', nome_fantasia: 'LOJA INVENTADA',
  cnae_fiscal: 121101, cnae_fiscal_descricao: 'Horticultura, exceto morango',
  cnaes_secundarios: [{ codigo: 4711302, descricao: 'Supermercados' }, { codigo: 0, descricao: '' }],
  natureza_juridica: 'Sociedade Empresária Limitada', capital_social: 50000, porte: 'MICRO EMPRESA',
  data_inicio_atividade: '2015-03-02', descricao_situacao_cadastral: 'ATIVA', data_situacao_cadastral: '2015-03-02',
  opcao_pelo_simples: true, opcao_pelo_mei: false,
  descricao_tipo_de_logradouro: 'RUA', logradouro: 'DAS FLORES INVENTADAS', numero: '120', complemento: 'SALA 2',
  bairro: 'CENTRO', municipio: 'TRES COROAS', uf: 'rs', cep: '95660-000'
};
const VAZIO = { id: 'x', regime_tributario: 'Simples Nacional', cnae_principal: null, cnaes_secundarios: null, natureza_juridica: '',
  capital_social: null, porte_empresa: null, nome_fantasia: null, data_abertura: null,
  cep: null, logradouro: null, numero: null, complemento: null, bairro: null, cidade: null, uf: null };

console.log('o cadastro vazio recebe tudo:');
{
  const r = preenchimentoPelaReceita(VAZIO, RECEITA);
  ok(r.upd.cnae_principal === '0121-1/01 - Horticultura, exceto morango', 'CNAE principal com o zero da frente e a descrição');
  ok(igual(r.upd.cnaes_secundarios, ['4711-3/02 - Supermercados']), 'secundários sem o item vazio');
  ok(r.upd.natureza_juridica === 'Sociedade Empresária Limitada' && r.upd.capital_social === 50000 && r.upd.porte_empresa === 'ME', 'natureza, capital e porte');
  ok(r.upd.nome_fantasia === 'LOJA INVENTADA' && r.upd.data_abertura === '2015-03-02', 'nome fantasia e data de abertura');
  ok(r.upd.cep === '95660000', 'CEP só com os dígitos, como o cadastro guarda');
  ok(r.upd.logradouro === 'RUA DAS FLORES INVENTADAS' && r.upd.numero === '120' && r.upd.complemento === 'SALA 2' && r.upd.bairro === 'CENTRO', 'rua com o tipo, número, complemento e bairro');
  ok(r.upd.cidade === 'TRES COROAS' && r.upd.uf === 'RS', 'cidade e UF (maiúscula)');
  ok(r.endereco === 'preenchido' && !r.avisos.length, 'endereço preenchido, sem aviso');
  ok(r.campos.includes('nome fantasia') && r.campos.includes('CEP'), 'os campos em palavras pro relatório');
}

console.log('nada muda no que já está preenchido:');
{
  const cheio = { ...VAZIO, cnae_principal: '9999-9/99 - Outra', cnaes_secundarios: ['1111-1/11 - X'], natureza_juridica: 'EI', capital_social: 1,
    porte_empresa: 'EPP', nome_fantasia: 'OUTRO NOME', data_abertura: '2000-01-01',
    cep: '95660000', logradouro: 'R. das Flores Inventadas', numero: '120', complemento: 'sala 2', bairro: 'Centro', cidade: 'Três Coroas', uf: 'RS' };
  const r = preenchimentoPelaReceita(cheio, RECEITA);
  ok(igual(r.upd, {}), 'nenhum campo gravado');
  ok(r.endereco === 'completo', 'o endereço confere: "R. das Flores" é "RUA DAS FLORES", e "Três Coroas" é "TRES COROAS"');
}

console.log('o endereço pela metade só ganha o que falta quando confere:');
{
  const meio = { ...VAZIO, cidade: 'Três Coroas', uf: 'RS', logradouro: 'Rua das Flores Inventadas', numero: '120' };
  const r = preenchimentoPelaReceita(meio, RECEITA);
  ok(r.endereco === 'preenchido' && r.upd.cep === '95660000' && r.upd.bairro === 'CENTRO' && r.upd.complemento === 'SALA 2', 'ganha o CEP, o bairro e o complemento');
  ok(!('logradouro' in r.upd) && !('cidade' in r.upd) && !('numero' in r.upd), 'a rua, o número e a cidade do cadastro ficam');

  const outraRua = { ...VAZIO, cidade: 'Três Coroas', logradouro: 'Avenida Principal Inventada', numero: '7' };
  const r2 = preenchimentoPelaReceita(outraRua, RECEITA);
  ok(r2.endereco === 'diferente' && r2.motivo === 'a rua do cadastro é outra', 'rua diferente: o endereço não entra');
  ok(CAMPOS_ENDERECO.every(k => !(k in r2.upd)), 'nenhum pedaço do endereço da Receita é gravado');
  ok(r2.upd.nome_fantasia === 'LOJA INVENTADA', 'o resto entra mesmo assim');

  const outraCidade = { ...VAZIO, cidade: 'Igrejinha' };
  const r3 = preenchimentoPelaReceita(outraCidade, RECEITA);
  ok(r3.endereco === 'diferente' && r3.motivo === 'a cidade do cadastro é outra' && !('cep' in r3.upd), 'outra cidade: o endereço não entra');

  const outroNumero = { ...VAZIO, logradouro: 'RUA DAS FLORES INVENTADAS', numero: '12' };
  ok(preenchimentoPelaReceita(outroNumero, RECEITA).motivo === 'o número do cadastro é outro', 'outro número: o endereço não entra');

  const outroCep = { ...VAZIO, cep: '95650-000' };
  ok(preenchimentoPelaReceita(outroCep, RECEITA).motivo === 'o CEP do cadastro é outro', 'outro CEP: o endereço não entra');

  const completoOutro = { ...VAZIO, cep: '95660000', logradouro: 'Rua Nova Inventada', numero: '5', bairro: 'Vila', complemento: 'x', cidade: 'Três Coroas', uf: 'RS' };
  const r4 = preenchimentoPelaReceita(completoOutro, RECEITA);
  ok(r4.endereco === 'diferente' && igual(Object.keys(r4.upd).filter(k => CAMPOS_ENDERECO.includes(k)), []), 'endereço completo e diferente vira aviso, sem gravar');
}

console.log('a Receita sem endereço, os valores que não valem:');
{
  const semEnd = { ...RECEITA, descricao_tipo_de_logradouro: '', logradouro: '', numero: '', complemento: '', bairro: '', municipio: '', uf: '', cep: '' };
  const r = preenchimentoPelaReceita(VAZIO, semEnd);
  ok(r.endereco === 'sem' && !('cep' in r.upd), 'sem endereço na Receita: nada de endereço');
  const ruim = { ...RECEITA, capital_social: 0, data_inicio_atividade: '02/03/2015', nome_fantasia: '  ', cep: '9566' };
  const r2 = preenchimentoPelaReceita(VAZIO, ruim);
  ok(!('capital_social' in r2.upd), 'capital zero não entra');
  ok(!('data_abertura' in r2.upd), 'data fora do formato aaaa-mm-dd não entra');
  ok(!('nome_fantasia' in r2.upd), 'nome fantasia em branco não entra');
  ok(!('cep' in r2.upd) && r2.upd.logradouro === 'RUA DAS FLORES INVENTADAS', 'CEP sem 8 dígitos fica de fora, o resto do endereço entra');
}

console.log('os avisos:');
{
  ok(igual(avisosDaReceita(VAZIO, { ...RECEITA, descricao_situacao_cadastral: 'INAPTA', data_situacao_cadastral: '2024-05-10' }),
    ['na Receita a situação cadastral é INAPTA desde 10/05/2024']), 'situação que não é ATIVA, com a data');
  ok(igual(avisosDaReceita({ regime_tributario: 'MEI' }, { opcao_pelo_mei: false, opcao_pelo_simples: true }), ['no cadastro é MEI, e na Receita não é mais MEI']), 'MEI no cadastro, não MEI na Receita');
  ok(igual(avisosDaReceita({ regime_tributario: 'Simples Nacional' }, { opcao_pelo_mei: true }), ['no cadastro é Simples Nacional, e na Receita é MEI']), 'MEI na Receita');
  ok(igual(avisosDaReceita({ regime_tributario: 'Simples Nacional' }, { opcao_pelo_mei: false, opcao_pelo_simples: false }), ['no cadastro é do Simples, e na Receita não é optante pelo Simples']), 'fora do Simples na Receita');
  ok(igual(avisosDaReceita({ regime_tributario: 'Lucro Presumido' }, { opcao_pelo_mei: false, opcao_pelo_simples: true }), ['no cadastro é Lucro Presumido, e na Receita é optante pelo Simples']), 'Presumido no cadastro, Simples na Receita');
  ok(igual(avisosDaReceita({ regime_tributario: 'Simples Nacional' }, { opcao_pelo_mei: null, opcao_pelo_simples: null }), []), 'sem a opção na resposta, sem aviso');
  ok(igual(avisosDaReceita({ regime_tributario: 'Imune' }, { opcao_pelo_mei: false, opcao_pelo_simples: false }), []), 'imune: sem aviso de regime');
}

console.log('o porte, o CNAE e a carteira:');
{
  ok(portePelaReceita({ opcao_pelo_mei: true, porte: 'MICRO EMPRESA' }) === 'MEI', 'o MEI tem o porte MEI');
  ok(portePelaReceita({ porte: 'EMPRESA DE PEQUENO PORTE' }) === 'EPP' && portePelaReceita({ porte: 'DEMAIS' }) === 'Demais' && portePelaReceita({}) === null, 'EPP, Demais e sem porte');
  ok(formatarCnae(121101) === '0121-1/01' && formatarCnae('4711-3/02') === '4711-3/02', 'o CNAE de 6 dígitos ganha o zero');
  const hoje = '2026-12-19';
  ok(naCarteiraHoje({ entrada: '2020-01-01', saida: null }, hoje), 'com a entrada e sem a saída: na carteira');
  ok(naCarteiraHoje({ entrada: '2020-01-01', saida: '2026-12-31' }, hoje), 'com a saída marcada pra frente: ainda na carteira');
  ok(!naCarteiraHoje({ entrada: '2020-01-01', saida: '2026-12-19' }, hoje), 'no dia da saída: fora');
  ok(!naCarteiraHoje({ entrada: null, saida: null }, hoje) && !naCarteiraHoje(null, hoje), 'sem a entrada: fora');
  ok(!/credenciais/.test(COLUNAS_DO_LOTE) && /cep/.test(COLUNAS_DO_LOTE), 'o lote nunca lê as credenciais');
  ok(confrontarEndereco({ cidade: 'São Leopoldo' }, enderecoDaReceita({ municipio: 'SAO LEOPOLDO' })).confere, 'o acento não muda a cidade');
}

console.log(falhas ? '\n' + falhas + ' FALHA(S)' : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
