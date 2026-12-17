// A mensagem da abertura de MEI pro WhatsApp (assets/js/mei-abertura-janela.js, 17/12/2026): o botão do cartão da Abertura
// de MEI na Vitrine de serviços, com o link do formulário público (mei.html) e o que a pessoa precisa ter em mãos. Confere o
// link (a partir da página aberta, com ou sem o endereço do serviço), a saudação com e sem o nome, que a mensagem cobre as
// perguntas do formulário (assets/js/mei-abertura.js), que não pede a senha do gov.br, que fala "para" (mensagem pro
// cliente) e que a Vitrine tem o botão, sem imagens (a base comum, janela-whats.js, com semImagens).
// Rodar com: node tests/mei-abertura-janela.test.mjs
import { readFileSync } from 'node:fs';
import { linkDoFormularioMei, mensagemDaAberturaMei } from '../assets/js/mei-abertura-janela.js';
import { PERGUNTAS } from '../assets/js/mei-abertura.js';

let falhas = 0;
const chk = (nome, cond, extra) => { if (!cond) falhas++; console.log((cond ? '  ✓ ' : '  ✗ ') + nome + (!cond && extra !== undefined ? ' → ' + JSON.stringify(extra) : '')); };
const ler = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');

const SITE = 'https://exemplo.test/sistema/';
console.log('O link do formulário');
chk('da Vitrine aberta num serviço, o mei.html da raiz do site', linkDoFormularioMei(SITE + 'comercial-servicos.html?s=abertura-mei#x') === SITE + 'mei.html');
chk('da raiz, o mesmo', linkDoFormularioMei(SITE) === SITE + 'mei.html');

console.log('A mensagem');
const LINK = SITE + 'mei.html';
const com = mensagemDaAberturaMei({ nome: '63.829.984 MARIA DA SILVA', link: LINK });
const sem = mensagemDaAberturaMei({ link: LINK });
chk('com o nome, a saudação pelo primeiro nome', com.startsWith('Olá, Maria! Tudo bem?'), com.split('\n')[0]);
chk('sem o nome, a saudação sem nome', sem.startsWith('Olá! Tudo bem?'), sem.split('\n')[0]);
chk('o link numa linha só, pro WhatsApp fazer o link', sem.split('\n').includes(LINK));
chk('a lista do que ter em mãos, com as caixas', (sem.match(/^☐ /gm) || []).length === 6);
const cobre = ['gov.br nível prata ou ouro', 'RG ou CNH', 'frente e verso', 'Comprovante de endereço', 'CPF, telefone e e-mail',
  'endereço residencial', 'endereço do negócio', 'o que a empresa vai fazer', 'como você vai trabalhar',
  'empresa no seu nome', 'seguro-desemprego', 'Imposto de Renda nos últimos 2 anos', 'capital social'];
chk('cobre as perguntas do formulário', cobre.every(t => sem.includes(t)), cobre.filter(t => !sem.includes(t)));
chk('o formulário segue com essas perguntas (se mudar, mude a mensagem)', ['nome', 'cpf', 'telefone', 'email', 'empresa', 'seguro', 'irpf', 'atividade', 'formas',
  'capital', 'residencial', 'mesmoEndereco', 'comercial', 'arquivos', 'obs'].every(k => PERGUNTAS[k]));
// 17/12/2026, o Samuel: o MEI não tem nome fantasia, e o formulário não pergunta mais
chk('não fala em nome fantasia', !/fantasia/i.test(sem));
chk('não pede a senha do gov.br', !/senha/i.test(sem));
chk('fala "para", não "pra" (mensagem pro cliente)', !/\bpra\b/i.test(sem) && !/\bpro\b/i.test(sem));

console.log('Na Vitrine');
const vitrine = ler('comercial-servicos.html'), base = ler('assets/js/janela-whats.js');
chk('o botão no cartão da Abertura de MEI, com o formulário na ficha', /'abertura-mei': \{ rotulo: '📲 Abertura de MEI pro WhatsApp'/.test(vitrine)
  && vitrine.includes('abrir: () => abrirAberturaMei()') && vitrine.includes('linkDoFormularioMei(location.href)'));
chk('a base comum sabe ser só a mensagem (sem a grade e sem o Baixar todas)', base.includes('def.semImagens') && /if \(def\.semImagens\) \{/.test(base));

console.log('Na Agenda');
const agenda = ler('agenda.html');
chk('a tarefa do pedido de MEI abre a ficha com as respostas', agenda.includes('id="dMeiWrap"') && agenda.includes("from('aberturas_mei').select('id').eq('tarefa_id', t.id)")
  && agenda.includes("'societario-mei.html?mei=' + encodeURIComponent(ped.id)"));

console.log(falhas ? `\n${falhas} falha(s).` : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
