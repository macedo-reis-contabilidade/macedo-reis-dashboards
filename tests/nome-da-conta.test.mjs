// O nome de quem entrou (assets/js/nome-da-conta.js, 20/12/2026): as contas de setor ganham o nome da equipe pelo e-mail,
// a conta com o full_name fica com o dela, o e-mail de fora fica como está, e o usuário de entrada não é mexido. E quem fez
// (quemFez, 23/12/2026): o nome no lugar do e-mail gravado.
// Rodar com: node tests/nome-da-conta.test.mjs
import { comNomeDaEquipe, quemFez } from '../assets/js/nome-da-conta.js';
import { NOME_POR_EMAIL } from '../assets/js/equipe.js';

let falhas = 0;
const chk = (nome, cond, extra) => { if (!cond) falhas++; console.log((cond ? '  ✓ ' : '  ✗ ') + nome + (!cond && extra !== undefined ? ' → ' + JSON.stringify(extra) : '')); };

const sessao = { id: 'u1', email: 'financeiro@macedoereis.com.br', user_metadata: { trocar_senha: true } };
const u = comNomeDaEquipe(sessao);
chk('a conta de setor ganha o nome da equipe', u.user_metadata.full_name === 'Samuel', u);
chk('o resto do usuário e do user_metadata fica', u.id === 'u1' && u.email === sessao.email && u.user_metadata.trocar_senha === true);
chk('o usuário da sessão não é mexido (é uma cópia)', !('full_name' in sessao.user_metadata) && u !== sessao);
chk('cada conta com o seu nome', Object.entries(NOME_POR_EMAIL).every(([e, n]) => comNomeDaEquipe({ email: e }).user_metadata.full_name === n));
chk('o e-mail em maiúsculas também', comNomeDaEquipe({ email: 'Fiscal@MacedoeReis.com.br' }).user_metadata.full_name === 'Thalia');
const comNome = { email: 'rh@macedoereis.com.br', user_metadata: { full_name: 'Vitória Souza' } };
chk('a conta com o full_name fica com o dela', comNomeDaEquipe(comNome) === comNome);
chk('o full_name só com espaço não conta', comNomeDaEquipe({ email: 'rh@macedoereis.com.br', user_metadata: { full_name: '  ' } }).user_metadata.full_name === 'Vitória');
const fora = { email: 'alguem@exemplo.com', user_metadata: {} };
chk('o e-mail de fora da equipe fica como está', comNomeDaEquipe(fora) === fora && !fora.user_metadata.full_name);
chk('sem usuário, nada', comNomeDaEquipe(null) === null && comNomeDaEquipe(undefined) === undefined);
chk('sem user_metadata, ganha um', comNomeDaEquipe({ email: 'diego@macedoereis.com.br' }).user_metadata.full_name === 'Diego');

chk('quem fez: o e-mail da equipe vira o nome, também em maiúsculas e o de quem já saiu', Object.entries(NOME_POR_EMAIL).every(([e, n]) => quemFez(e) === n)
  && quemFez(' FISCAL@macedoereis.com.br ') === 'Thalia');
chk('quem fez: o e-mail de fora da equipe, só o que vem antes do @', quemFez('fulano.de.tal@exemplo.com') === 'fulano.de.tal');
chk('quem fez: o que não é e-mail fica como está', ['sistema', 'ponte da Receita', 'Claude (a pedido do Samuel)', 'Samuel', 'formulário da empresa', 'fale com ana@exemplo.com'].every(t => quemFez(t) === t));
chk('quem fez: sem nada, vazio', quemFez(null) === '' && quemFez(undefined) === '' && quemFez('  ') === '');

if (falhas) { console.log('\n' + falhas + ' falha(s)'); process.exit(1); }
console.log('\nTudo certo.');
