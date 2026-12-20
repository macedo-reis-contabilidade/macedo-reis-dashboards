// Os links do sistema no chat da equipe e falar de uma tarefa no chat (assets/js/chat-links.js, 20/12/2026): o endereço de
// uma tela do sistema (só o do próprio site) vira o link com o nome — a tarefa, a ficha da empresa, a tela —, o que ele mostra
// (o título, o prazo, a empresa e quem cuida), o texto da lista e do aviso ("📋 tarefa"), com quem dá pra falar (a equipe com
// login, sem quem saiu e sem quem está na tela) e com quem falar primeiro (quem cuida; "Ambos", o outro sócio). E o
// linkificar do chat com a raiz. Dados inventados.
// Rodar com: node tests/chat-links.test.mjs
import {
  linkDoSistema, chaveDoLink, semLinksDoSistema, htmlDoLinkDoSistema, infoDaTarefa, infoDaFicha, infoDaTela, pessoasDoChat, quemCuida,
  linkDaTarefa, ICONE_DO_LINK
} from '../assets/js/chat-links.js';
import { linkificar, previaDaUltima, textoDoAviso, trechoDaCitada } from '../assets/js/chat-equipe.js';
import { escapeHtml } from '../assets/js/assistente.js';

let falhas = 0;
const chk = (nome, cond, extra) => { if (!cond) falhas++; console.log((cond ? '  ✓ ' : '  ✗ ') + nome + (!cond && extra !== undefined ? ' → ' + extra : '')); };
const igual = (nome, obtido, esperado) => chk(nome, JSON.stringify(obtido) === JSON.stringify(esperado), JSON.stringify(obtido) + ' (esperado ' + JSON.stringify(esperado) + ')');

const RAIZ = 'https://exemplo.github.io/sistema/';
const ID = '1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed', ID2 = '6ec0bd7f-11c0-43da-975e-2a8ad9ebae0b';

console.log('O endereço de uma tela do sistema:');
igual('a tarefa da Agenda', linkDoSistema(RAIZ + 'agenda.html?tarefa=' + ID, RAIZ), { tipo: 'tarefa', id: ID, href: RAIZ + 'agenda.html?tarefa=' + ID });
igual('o id em maiúsculas fica em minúsculas', linkDoSistema(RAIZ + 'agenda.html?tarefa=' + ID.toUpperCase(), RAIZ).id, ID);
igual('a ficha da empresa', linkDoSistema(RAIZ + 'clientes/editar.html?id=' + ID2, RAIZ), { tipo: 'ficha', id: ID2, href: RAIZ + 'clientes/editar.html?id=' + ID2 });
igual('outra tela, com o endereço inteiro', linkDoSistema(RAIZ + 'fiscal-destda.html?mes=2026-11', RAIZ), { tipo: 'tela', pagina: 'fiscal-destda.html', href: RAIZ + 'fiscal-destda.html?mes=2026-11' });
igual('a raiz é o Painel', linkDoSistema(RAIZ, RAIZ).pagina, 'index.html');
igual('a Agenda sem tarefa (ou com um id que não é id) é tela', [linkDoSistema(RAIZ + 'agenda.html', RAIZ).tipo, linkDoSistema(RAIZ + 'agenda.html?tarefa=abc', RAIZ).tipo], ['tela', 'tela']);
chk('outro site não é', linkDoSistema('https://outro.com/sistema/agenda.html?tarefa=' + ID, RAIZ) === null);
chk('outra pasta do mesmo site não é', linkDoSistema('https://exemplo.github.io/outro/agenda.html', RAIZ) === null);
chk('o que não é página .html não é (o arquivo, a imagem, o ../)', [RAIZ + 'assets/js/chat.js', RAIZ + 'assets/logo.png', RAIZ + 'a/b/c.html'].every(u => linkDoSistema(u, RAIZ) === null));
chk('javascript: e o que não é endereço não são', linkDoSistema('javascript:alert(1)', RAIZ) === null && linkDoSistema('', RAIZ) === null && linkDoSistema(null, RAIZ) === null);
chk('a chave junta a mesma tarefa', chaveDoLink(linkDoSistema(RAIZ + 'agenda.html?tarefa=' + ID, RAIZ)) === 'tarefa:' + ID
  && chaveDoLink(linkDoSistema(RAIZ + 'fiscal-tarefas.html', RAIZ)) === 'tela:fiscal-tarefas.html');
igual('o endereço da tarefa que a mensagem leva', linkDaTarefa(ID, RAIZ), RAIZ + 'agenda.html?tarefa=' + ID);

console.log('O texto da lista, da citação e do aviso:');
igual('a tarefa, a empresa e a tela pelo que são; o resto fica',
  semLinksDoSistema('Viu esta? ' + RAIZ + 'agenda.html?tarefa=' + ID + '. E ' + RAIZ + 'clientes/editar.html?id=' + ID2 + ' e ' + RAIZ + 'setores.html e https://www.gov.br/x', RAIZ),
  'Viu esta? 📋 tarefa. E 🏢 empresa e ↗ link do sistema e https://www.gov.br/x');
igual('sem texto', semLinksDoSistema(null, RAIZ), '');

console.log('O link na mensagem:');
const sis = linkDoSistema(RAIZ + 'agenda.html?tarefa=' + ID, RAIZ);
const h0 = htmlDoLinkDoSistema(sis);
chk('sem o que se sabe: "Tarefa", com o endereço, o tipo e o id (o chat lê depois)', /class="ch-sis"/.test(h0) && /data-sis="tarefa"/.test(h0) && h0.includes('data-sis-id="' + ID + '"')
  && h0.includes('href="' + RAIZ + 'agenda.html?tarefa=' + ID + '"') && /<b>Tarefa<\/b>/.test(h0) && !/target=/.test(h0), h0);
const h1 = htmlDoLinkDoSistema(sis, { nome: 'DCTF <b>da</b> "Padaria"', det: 'vence hoje · Thalia', alerta: true });
chk('o nome e o detalhe escapados, com o porquê no title', h1.includes('<b>DCTF &lt;b&gt;da&lt;/b&gt; &quot;Padaria&quot;</b>') && h1.includes('<small>vence hoje · Thalia</small>')
  && h1.includes('title="Abrir a tarefa: DCTF &lt;b&gt;da&lt;/b&gt; &quot;Padaria&quot; (vence hoje · Thalia)"') && /class="ch-sis ch-sis-alerta"/.test(h1), h1);
chk('a concluída e a que não veio, com a classe delas', /ch-sis-feita/.test(htmlDoLinkDoSistema(sis, { nome: 'x', feita: true })) && /ch-sis-falta/.test(htmlDoLinkDoSistema(sis, { nome: 'x', falta: true })));
chk('o ícone de cada tipo', ICONE_DO_LINK.tarefa === '📋' && ICONE_DO_LINK.ficha === '🏢' && ICONE_DO_LINK.tela === '↗');

console.log('O que o link mostra:');
const T = (extra = {}) => ({ id: ID, titulo: 'DCTFWeb (teste)', prazo: '2026-12-22', status: 'pendente', responsavel: 'Thalia', concluida_em: null,
  clientes: { nome_principal: '12.345.678 PADARIA DO TESTE', nome_fantasia: null }, ...extra });
igual('a aberta: o prazo, a empresa (sem o CNPJ do MEI) e quem cuida', infoDaTarefa(T(), '2026-12-22'),
  { nome: 'DCTFWeb (teste)', det: 'vence hoje · PADARIA DO TESTE · Thalia', feita: false, alerta: false });
const atr = infoDaTarefa(T({ prazo: '2026-12-10' }), '2026-12-22');
chk('a atrasada, em alerta', atr.det.startsWith('atrasada desde 10/12') && atr.alerta === true, JSON.stringify(atr));
const feita = infoDaTarefa(T({ prazo: '2026-12-10', status: 'concluida', concluida_em: '2026-12-21T02:30:00Z' }), '2026-12-22');
igual('a concluída: quando, em Brasília (23h30 do dia 20), sem alerta', [feita.det, feita.feita, feita.alerta], ['concluída em 20/12 · PADARIA DO TESTE · Thalia', true, false]);
igual('sem empresa e sem responsável', infoDaTarefa(T({ clientes: null, responsavel: '' }), '2026-12-22').det, 'vence hoje · sem responsável');
igual('sem prazo', infoDaTarefa(T({ prazo: null }), '2026-12-22').det.split(' · ')[0], 'sem prazo');
igual('a que não veio do banco', infoDaTarefa(null), { nome: 'Tarefa', det: 'não encontrada: pode ter sido apagada', falta: true });
igual('o título vazio', infoDaTarefa(T({ titulo: '  ' }), '2026-12-22').nome, '(sem título)');
igual('a ficha: o nome do cadastro (a razão social, como na busca) e a cidade', infoDaFicha({ id: ID2, nome_principal: 'PADARIA DO TESTE LTDA', nome_fantasia: 'Padaria Teste', cidade: 'Três Coroas' }),
  { nome: 'PADARIA DO TESTE LTDA', det: 'Três Coroas · ficha da empresa' });
igual('a ficha que não veio', infoDaFicha(null), { nome: 'Empresa', det: 'não encontrada', falta: true });
const CAT = [{ href: 'fiscal-destda.html', nome: 'Conferência SEDIF/DeSTDA', onde: 'Fiscal' }];
igual('a tela pelo nome do card e o painel', infoDaTela('fiscal-destda.html', CAT), { nome: 'Conferência SEDIF/DeSTDA', det: 'Fiscal' });
igual('a tela fora do catálogo, pelo arquivo', infoDaTela('nova-tela.html', CAT), { nome: 'nova-tela', det: 'tela do sistema' });
chk('o catálogo de verdade tem a Agenda', infoDaTela('agenda.html').nome === 'Agenda', JSON.stringify(infoDaTela('agenda.html')));

console.log('Com quem falar:');
const SAMUEL = 'financeiro@macedoereis.com.br', DIEGO = 'diego@macedoereis.com.br', THALIA = 'fiscal@macedoereis.com.br';
igual('a equipe com login, sem quem está na tela, sem a Edna e sem quem saiu', pessoasDoChat(SAMUEL).map(p => p.nome), ['Thalia', 'Vitória', 'Adaini', 'Diego']);
igual('o e-mail de cada um', pessoasDoChat(SAMUEL)[0], { nome: 'Thalia', email: THALIA });
igual('quem cuida, com ou sem o acento', [quemCuida('Thalia', SAMUEL), quemCuida('vitoria', SAMUEL)].map(p => p && p.nome), ['Thalia', 'Vitória']);
chk('quem cuida sou eu, a Edna, quem saiu ou ninguém: a tela pergunta', [quemCuida('Samuel', SAMUEL), quemCuida('Edna', SAMUEL), quemCuida('Deize', SAMUEL), quemCuida('', SAMUEL), quemCuida(null, SAMUEL)].every(x => x === null));
igual('"Ambos" pro Samuel é o Diego, e pro Diego o Samuel', [quemCuida('Ambos', SAMUEL), quemCuida('ambos', DIEGO)].map(p => p && p.nome), ['Diego', 'Samuel']);
chk('"Ambos" pra Thalia: a tela pergunta', quemCuida('Ambos', THALIA) === null);

console.log('O linkificar do chat com a raiz:');
const esc = t => escapeHtml(t);
const texto = 'Olha esta\n' + RAIZ + 'agenda.html?tarefa=' + ID + ' e https://www.gov.br/receita?a=1&b=2.';
const lf = linkificar(esc(texto), { raiz: RAIZ, info: s => (s.tipo === 'tarefa' ? { nome: 'DCTFWeb (teste)', det: 'vence hoje' } : null) });
chk('o do sistema vira o link com o nome, na mesma aba', lf.includes('data-sis="tarefa"') && lf.includes('<b>DCTFWeb (teste)</b>') && lf.includes('<small>vence hoje</small>'), lf);
chk('o de fora segue o link comum, em aba nova, com o & escapado e o ponto fora', lf.includes('<a href="https://www.gov.br/receita?a=1&amp;b=2" target="_blank" rel="noopener noreferrer">') && lf.endsWith('</a>.'), lf);
const semRaiz = linkificar(esc(texto));
chk('sem a raiz, como antes: os dois em aba nova', (semRaiz.match(/target="_blank"/g) || []).length === 2 && !semRaiz.includes('ch-sis'), semRaiz);
const comAspas = linkificar(esc('"' + RAIZ + 'agenda.html?tarefa=' + ID + '"'), { raiz: RAIZ });
chk('o endereço entre aspas: o link e as aspas escapadas fora dele', comAspas.includes('data-sis-id="' + ID + '"') && !/<a [^>]*&quot;[^>]*data-sis/.test(comAspas), comAspas);

console.log('A lista, o aviso e a citação do chat:');
const c = { tipo: 'direta', ultima_autor: THALIA, ultima_texto: 'Esta aqui:\n' + RAIZ + 'agenda.html?tarefa=' + ID, ultima_apagada: false };
igual('a prévia da lista diz "📋 tarefa"', previaDaUltima(c, SAMUEL, RAIZ), 'Esta aqui: 📋 tarefa');
igual('o aviso do Windows também', textoDoAviso({ tipo: 'direta' }, { autor: THALIA, texto: c.ultima_texto }, SAMUEL, RAIZ).corpo, 'Esta aqui: 📋 tarefa');
igual('e a citação', trechoDaCitada({ texto: c.ultima_texto }, RAIZ).texto, 'Esta aqui: 📋 tarefa');
igual('sem a raiz do site, o endereço fica (a prévia de antes)', previaDaUltima({ ...c, ultima_texto: 'https://www.gov.br/x' }, SAMUEL, RAIZ), 'https://www.gov.br/x');

console.log(falhas ? '\n' + falhas + ' falha(s).' : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
