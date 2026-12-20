// O que falta no cadastro da empresa (assets/js/cadastro-faltas.js, 20/12/2026): quem precisa de sócios (a sociedade,
// pela natureza jurídica; o MEI, o empresário individual e a associação, não), o que falta e em que ordem, as frases, as
// contas da Base mestre e o quadro de sócios da Receita (a BrasilAPI, com um fetch de mentira).
// Rodar com: node tests/cadastro-faltas.test.mjs
import {
  precisaDeSocios, faltasNoCadastro, textoDasFaltas, fraseDasFaltas, contarFaltas, textoDasContas, sociosDoQsa,
  lerQsaDaReceita, textoDoErroDaReceita, ITENS, juntar
} from '../assets/js/cadastro-faltas.js';

let falhas = 0;
const chk = (nome, cond, extra) => { if (!cond) falhas++; console.log((cond ? '  ✓ ' : '  ✗ ') + nome + (!cond && extra !== undefined ? ' → ' + extra : '')); };
const igual = (nome, obtido, esperado) => chk(nome, JSON.stringify(obtido) === JSON.stringify(esperado), JSON.stringify(obtido) + ' (esperado ' + JSON.stringify(esperado) + ')');

console.log('Quem precisa de sócios:');
const pj = (natureza, regime) => ({ tipo_pessoa: 'PJ', natureza_juridica: natureza, regime_tributario: regime });
igual('a sociedade limitada, pelo nome, pelo código e pelo código com o nome',
  [precisaDeSocios(pj('Sociedade Empresária Limitada')), precisaDeSocios(pj('2062')), precisaDeSocios(pj('206-2 - Sociedade Empresária Limitada'))], [true, true, true]);
igual('a unipessoal (a limitada e a de advocacia) tem o sócio',
  [precisaDeSocios(pj('Sociedade Limitada Unipessoal')), precisaDeSocios(pj('Sociedade Unipessoal de Advocacia')), precisaDeSocios(pj('232-1 - Sociedade Unipessoal de Advocacia'))], [true, true, true]);
igual('o empresário individual e o MEI não (o titular está no nome)',
  [precisaDeSocios(pj('Empresário (Individual)', 'MEI')), precisaDeSocios(pj('2135', 'Simples Nacional')), precisaDeSocios(pj('Empresário (Individual)', 'Simples Nacional'))], [false, false, false]);
igual('a associação e a entidade sindical não (têm dirigentes)',
  [precisaDeSocios(pj('Associação Privada', 'Imune')), precisaDeSocios(pj('Entidade Sindical', 'Imune')), precisaDeSocios(pj('399-9 - Associação Privada'))], [false, false, false]);
igual('sem a natureza, pelo regime: o MEI, o imune e o isento não; o resto sim',
  [precisaDeSocios(pj(null, 'MEI')), precisaDeSocios(pj('', 'Imune')), precisaDeSocios(pj(null, 'Isento')), precisaDeSocios(pj(null, 'Lucro Presumido')), precisaDeSocios(pj(null, null))],
  [false, false, false, true, true]);
igual('a pessoa física, nunca', precisaDeSocios({ tipo_pessoa: 'PF', natureza_juridica: 'Sociedade Empresária Limitada' }), false);
igual('sem a empresa, não', precisaDeSocios(null), false);

console.log('O que falta:');
const COMPLETA = { tipo_pessoa: 'PJ', natureza_juridica: 'Sociedade Empresária Limitada', email_principal: 'a@b.c', telefone_principal: '51999990000',
  logradouro: 'Rua X', cidade: 'Três Coroas', regime_tributario: 'Simples Nacional', cnae_principal: '4712-1/00', drive_folder_url: 'https://drive.google.com/drive/folders/x' };
igual('completa, nada', faltasNoCadastro(COMPLETA, [{ nome: 'S' }]), []);
igual('os sócios pelo número também', [faltasNoCadastro(COMPLETA, 1), faltasNoCadastro(COMPLETA, 0).map(f => f.chave)], [[], ['socios']]);
igual('tudo, na ordem do que mais pesa, com a chave e o alvo',
  faltasNoCadastro({ tipo_pessoa: 'PJ', natureza_juridica: '2062' }, []).map(f => [f.chave, f.alvo]),
  [['socios', 'sectionSocios'], ['email', 'email_principal'], ['telefone', 'telefone_principal'], ['endereco', 'logradouro'], ['regime', 'regime_tributario'], ['cnae', 'cnae_principal'], ['drive', 'drive_folder_url']]);
igual('o MEI sem sócio no cadastro não falta nada por isso', faltasNoCadastro({ ...COMPLETA, natureza_juridica: 'Empresário (Individual)', regime_tributario: 'MEI' }, []), []);
igual('o espaço em branco é vazio; a cidade sem a rua leva à rua, a rua sem a cidade, à cidade',
  [faltasNoCadastro({ ...COMPLETA, email_principal: '  ' }, 1).map(f => f.chave), faltasNoCadastro({ ...COMPLETA, logradouro: '' }, 1)[0].alvo, faltasNoCadastro({ ...COMPLETA, cidade: null }, 1)[0].alvo],
  [['email'], 'logradouro', 'cidade']);
igual('a pasta pelo id também vale', faltasNoCadastro({ ...COMPLETA, drive_folder_url: null, drive_folder_id: 'abc' }, 1), []);
igual('a pessoa física: só o e-mail, o telefone e o endereço', faltasNoCadastro({ tipo_pessoa: 'PF' }, []).map(f => f.chave), ['email', 'telefone', 'endereco']);
igual('sem a empresa, nada', faltasNoCadastro(null, []), []);

console.log('As frases:');
const f = chaves => chaves.map(c => ITENS.find(i => i.chave === c));
igual('juntar', [juntar([]), juntar(['a']), juntar(['a', 'b']), juntar(['a', 'b', 'c'])], ['', 'a', 'a e b', 'a, b e c']);
igual('até três pelo nome; mais, "e mais N"',
  [textoDasFaltas(f(['email'])), textoDasFaltas(f(['socios', 'email', 'endereco'])), textoDasFaltas(f(['socios', 'email', 'telefone', 'endereco']))],
  ['o e-mail', 'os sócios, o e-mail e o endereço', 'os sócios, o e-mail e mais 2']);
igual('o verbo: um no singular, os sócios no plural, vários no plural',
  [fraseDasFaltas(f(['email'])), fraseDasFaltas(f(['socios'])), fraseDasFaltas(f(['drive'])), fraseDasFaltas(f(['email', 'telefone'])), fraseDasFaltas([])],
  ['Falta o e-mail.', 'Faltam os sócios.', 'Falta a pasta do Drive.', 'Faltam o e-mail e o telefone.', '']);

console.log('As contas da Base mestre:');
const contas = contarFaltas([f(['socios', 'email']), f(['email']), [], f(['telefone', 'email'])]);
igual('quantas empresas com cada falta', contas, { socios: 1, email: 3, telefone: 1 });
igual('a frase, na ordem dos itens', textoDasContas(contas), 'os sócios faltam em 1, o e-mail em 3 e o telefone em 1');
igual('começando por um no singular', textoDasContas({ email: 67, endereco: 16 }), 'o e-mail falta em 67 e o endereço em 16');
igual('sem nada, vazio', textoDasContas({}), '');

console.log('O quadro de sócios da Receita:');
igual('o nome, a qualificação e quem administra; sem nome e o repetido ficam de fora',
  sociosDoQsa([
    { nome_socio: 'MARIA  DA SILVA', qualificacao_socio: 'Sócio-Administrador', cnpj_cpf_do_socio: '***123456**' },
    { nome_socio: 'JOÃO SOUZA', qualificacao_socio: 'Sócio' },
    { nome_socio: 'Joao Souza', qualificacao_socio: 'Sócio' },
    { nome_socio: '', qualificacao_socio: 'Sócio' },
    { nome_socio: 'PEDRO LIMA', qualificacao_socio: 'Administrador' },
    { nome_socio: 'ANA COSTA' }
  ]),
  [{ nome: 'MARIA DA SILVA', qualificacao: 'Sócio-Administrador', eh_administrador: true }, { nome: 'JOÃO SOUZA', qualificacao: 'Sócio', eh_administrador: false },
   { nome: 'PEDRO LIMA', qualificacao: 'Administrador', eh_administrador: true }, { nome: 'ANA COSTA', qualificacao: null, eh_administrador: false }]);
igual('sem o quadro, nada', [sociosDoQsa(null), sociosDoQsa([])], [[], []]);
chk('o CPF mascarado nunca vai', !JSON.stringify(sociosDoQsa([{ nome_socio: 'X', cnpj_cpf_do_socio: '***123456**' }])).includes('123456'));

// o fetch de mentira: as respostas em fila, e os endereços pedidos
const falso = respostas => {
  const pedidos = [];
  const buscar = async u => { pedidos.push(u); const r = respostas.shift(); if (r instanceof Error) throw r; return { status: r.status, ok: r.status >= 200 && r.status < 300, json: async () => r.corpo }; };
  return { buscar, pedidos };
};
{
  const { buscar, pedidos } = falso([{ status: 200, corpo: { qsa: [{ nome_socio: 'MARIA DA SILVA', qualificacao_socio: 'Sócio-Administrador' }] } }]);
  const r = await lerQsaDaReceita('11.222.333/0001-81', buscar);
  igual('lê o quadro pelo CNPJ só com os dígitos', [r, pedidos], [{ ok: true, socios: [{ nome: 'MARIA DA SILVA', qualificacao: 'Sócio-Administrador', eh_administrador: true }] }, ['https://brasilapi.com.br/api/cnpj/v1/11222333000181']]);
}
{
  const { buscar, pedidos } = falso([{ status: 429 }, { status: 200, corpo: { qsa: [] } }]);
  const r = await lerQsaDaReceita('11222333000181', buscar, { esperaMs: 1 });
  igual('o limite espera e tenta de novo uma vez', [r, pedidos.length], [{ ok: true, socios: [] }, 2]);
}
{
  const { buscar } = falso([{ status: 429 }, { status: 429 }]);
  igual('o limite de novo, diz', await lerQsaDaReceita('11222333000181', buscar, { esperaMs: 1 }), { ok: false, motivo: 'limite', status: 429 });
}
igual('o CNPJ que a Receita não tem', await lerQsaDaReceita('11222333000181', falso([{ status: 404 }]).buscar), { ok: false, motivo: 'nao_achou', status: 404 });
igual('a Receita fora', await lerQsaDaReceita('11222333000181', falso([{ status: 502 }]).buscar), { ok: false, motivo: 'falha', status: 502 });
igual('a internet fora', await lerQsaDaReceita('11222333000181', falso([new TypeError('Failed to fetch')]).buscar), { ok: false, motivo: 'falha', status: 0 });
{
  const { buscar, pedidos } = falso([]);
  igual('sem CNPJ, nem pergunta', [await lerQsaDaReceita('123', buscar), pedidos.length], [{ ok: false, motivo: 'falha', status: 0 }, 0]);
}
igual('as frases do erro', [textoDoErroDaReceita({ ok: false, motivo: 'nao_achou' }), textoDoErroDaReceita({ ok: false, motivo: 'limite' }), textoDoErroDaReceita({ ok: false, motivo: 'falha', status: 502 }), textoDoErroDaReceita({ ok: false, motivo: 'falha', status: 0 }), textoDoErroDaReceita({ ok: true })],
  ['A Receita não encontrou este CNPJ.', 'A consulta da Receita está no limite agora: tente de novo em instantes.', 'Não consegui consultar a Receita agora (ela respondeu 502).', 'Não consegui consultar a Receita agora.', '']);

console.log(falhas ? `\n${falhas} falha(s).` : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
