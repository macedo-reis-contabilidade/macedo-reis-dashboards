// A busca geral (assets/js/busca-geral.js, 19/12/2026): o catálogo das telas (o Painel central e os painéis de
// assets/js/modulos.js), a busca pelas telas e as abertas por último. As empresas são as do cliente-cadastro.js, com o
// teste dele (tests/cliente-cadastro.test.mjs); a tela, no tests/harness/busca-geral.py.
// Rodar com: node tests/busca-geral.test.mjs
import { readFileSync, existsSync } from 'node:fs';
import { catalogoDeTelas, acharTelas, recentesDaBusca, normalizar, TELAS_DO_PAINEL, PALAVRAS, ACOES, acharAcoes, setorDaPagina, textoDoCriado, acaoDeFixar, fixasDaBusca,
  acharTarefas, linhaDaTarefa, textoDoPrazo, hojeEmBrasilia, MIN_TAREFA, anotarDaBusca, textoDoDia, linhaDoAnotar, textoDoAnotado, MIN_PALAVRAS_ANOTAR,
  perguntaDaBusca, linhaDaPergunta, acharNaEmpresa } from '../assets/js/busca-geral.js';
import { TELAS_NA_EMPRESA, JANELAS_NA_EMPRESA, janelaNaEmpresa } from '../assets/js/atalhos-tarefa.js';
import { PAINEIS } from '../assets/js/modulos.js';

const RAIZ = new URL('../', import.meta.url);
let falhas = 0;
const chk = (nome, cond, extra) => { if (!cond) falhas++; console.log((cond ? '  ✓ ' : '  ✗ ') + nome + (!cond && extra !== undefined ? ' → ' + JSON.stringify(extra) : '')); };
const hrefs = lista => lista.map(t => t.href);
// a linha da ficha que diz as janelas que o endereço abre (janelaDoEndereco, clientes/editar.html)
const fichaAbre = (readFileSync(new URL('clientes/editar.html', RAIZ), 'utf8').match(/const qual = \[[^\]]+\]\.find\(/) || [''])[0];

console.log('normalizar');
chk('sem maiúscula, sem acento e sem pontuação', normalizar('Conferência SEDIF/DeSTDA') === 'conferencia sedif destda', normalizar('Conferência SEDIF/DeSTDA'));
chk('o ordinal vira letra (13º → 13o)', normalizar('13º salário') === '13o salario', normalizar('13º salário'));
chk('vazio e nulo', normalizar('  ') === '' && normalizar(null) === '');

console.log('o catálogo');
const cat = catalogoDeTelas();
const porHref = new Map(cat.map(t => [t.href, t]));
chk('cada tela uma vez', porHref.size === cat.length, cat.length - porHref.size);
const dosPaineis = new Set(Object.values(PAINEIS).flatMap(p => p.modulos.map(m => m[0])));
chk('toda tela dos painéis está na busca', [...dosPaineis].every(h => porHref.has(h)), [...dosPaineis].filter(h => !porHref.has(h)));
chk('as telas do Painel central também', TELAS_DO_PAINEL.every(([h]) => porHref.has(h)));
chk('todo endereço da busca é um arquivo do site', cat.every(t => existsSync(new URL(t.href, RAIZ))), cat.filter(t => !existsSync(new URL(t.href, RAIZ))).map(t => t.href));
chk('as palavras a mais são de telas da busca (tela que muda de nome não deixa palavra órfã)', Object.keys(PALAVRAS).every(h => porHref.has(h)), Object.keys(PALAVRAS).filter(h => !porHref.has(h)));
// os cards do Painel central são as telas do Painel na busca: card novo no Painel, entra aqui
const doPainel = [...readFileSync(new URL('index.html', RAIZ), 'utf8').matchAll(/<a href="([^"]+)" class="dashboard-card/g)].map(m => m[1]);
chk('os cards do Painel central estão na busca', doPainel.length >= 6 && doPainel.every(h => TELAS_DO_PAINEL.some(([x]) => x === h)), doPainel.filter(h => !TELAS_DO_PAINEL.some(([x]) => x === h)));
chk('o Painel central não diz onde fica, as outras telas dele dizem', porHref.get('index.html').onde === '' && porHref.get('agenda.html').onde === 'Painel central');
chk('o painel tem o nome do card que o mostra (dp.html, o "Departamento pessoal" de Setores)', porHref.get('dp.html').nome === 'Departamento pessoal' && porHref.get('dp.html').onde === 'Setores');
chk('a tela de dentro diz o painel pelo nome longo (as Tarefas do DP)', porHref.get('dp-tarefas.html').onde === 'Departamento pessoal');
chk('as telas do Financeiro dizem "Financeiro"', porHref.get('financeiro-boletos.html').onde === 'Financeiro');
chk('a tela de dois painéis fica no primeiro e é achada pelo segundo (o Fator R)', porHref.get('fator-r.html').onde === 'Departamento pessoal'
  && hrefs(acharTelas(cat, 'fator fiscal'))[0] === 'fator-r.html');
chk('fora: as telas públicas e as que só redirecionam', !['admissao.html', 'rescisao.html', 'proposta.html', 'mei.html', 'empresa.html', 'login.html', 'editar.html', 'dp-regras.html', 'dp-sugestoes.html'].some(h => porHref.has(h)));

console.log('achar as telas');
const primeira = q => hrefs(acharTelas(cat, q))[0];
chk('pelo nome: "boletos"', primeira('boletos') === 'financeiro-boletos.html', hrefs(acharTelas(cat, 'boletos')));
chk('pelo começo, sem acento: "notic"', primeira('notic') === 'noticias.html');
chk('pelo número: "13" (o 13º salário)', primeira('13') === 'dp-decimo-terceiro.html', hrefs(acharTelas(cat, '13')));
chk('pela palavra a mais: "difal" (a Conferência SEDIF/DeSTDA)', primeira('difal') === 'fiscal-destda.html');
chk('pela palavra a mais: "inter" (os Boletos)', primeira('inter') === 'financeiro-boletos.html', hrefs(acharTelas(cat, 'inter')));
chk('"6x1" (a Escala 6x1)', primeira('6x1') === 'dp-jornada.html');
chk('"nfse": as duas telas das NFS-e', ['fiscal-nfse-tomadas.html', 'fiscal-nfse-prestadas.html'].every(h => hrefs(acharTelas(cat, 'nfse')).includes(h)));
chk('as Tarefas de todos os setores, cada uma com o painel', acharTelas(cat, 'tarefas', 10).filter(t => t.nome === 'Tarefas').length >= 7
  && new Set(acharTelas(cat, 'tarefas', 10).filter(t => t.nome === 'Tarefas').map(t => t.onde)).size >= 7);
chk('"tarefas fiscal": só as do Fiscal', hrefs(acharTelas(cat, 'tarefas fiscal')).join() === 'fiscal-tarefas.html', hrefs(acharTelas(cat, 'tarefas fiscal')));
chk('"tarefas dp": as do DP', primeira('tarefas dp') === 'dp-tarefas.html');
chk('o nome igual antes do resto ("relatorios vivos")', primeira('relatorios vivos') === 'relatorios-vivos.html');
chk('o nome igual antes do resto ("agenda")', primeira('agenda') === 'agenda.html');
chk('"departamento pessoal": o painel primeiro', primeira('departamento pessoal') === 'dp.html', hrefs(acharTelas(cat, 'departamento pessoal')));
chk('no máximo o limite', acharTelas(cat, 'a', 6).length <= 6 && acharTelas(cat, 'a', 3).length <= 3);
chk('nada digitado, nada', acharTelas(cat, '  ').length === 0);
chk('o que não existe, nada', acharTelas(cat, 'xyzzy').length === 0);
chk('toda palavra tem de bater ("boletos xyzzy")', acharTelas(cat, 'boletos xyzzy').length === 0);

console.log('as abertas por último');
const ID = '11111111-2222-4333-8444-555555555555', ID2 = '99999999-2222-4333-8444-555555555555';
const lista = [
  { p: 'financeiro-boletos.html', em: 5 },
  { p: 'clientes/editar.html', id: ID, nome: 'PADARIA DO TESTE', em: 4 },
  { p: 'fiscal-analise.html', em: 3 },              // fora da busca (precisa da empresa): não entra
  { p: 'agenda.html', em: 2 },
  { p: 'clientes/editar.html', id: ID2, nome: 'OUTRA EMPRESA', em: 1 },
];
const r1 = recentesDaBusca(lista, cat);
chk('as telas e as fichas, na ordem, sem a tela fora da busca', r1.map(r => r.nome).join('|') === 'Boletos|PADARIA DO TESTE|Agenda|OUTRA EMPRESA', r1.map(r => r.nome));
chk('a ficha abre na empresa', r1[1].href === 'clientes/editar.html?id=' + ID && r1[1].onde === 'Ficha da empresa');
chk('a hora vai junto', r1[0].quando === 5);
chk('sem a tela de agora', recentesDaBusca(lista, cat, { aqui: 'financeiro-boletos.html' }).every(r => r.href !== 'financeiro-boletos.html'));
chk('sem a ficha de agora, com as outras fichas', (() => { const r = recentesDaBusca(lista, cat, { aqui: 'clientes/editar.html', aquiId: ID }); return !r.some(x => x.href.endsWith(ID)) && r.some(x => x.href.endsWith(ID2)); })());
chk('no máximo n', recentesDaBusca(lista, cat, { n: 2 }).length === 2);
chk('lista vazia ou nula', recentesDaBusca([], cat).length === 0 && recentesDaBusca(null, cat).length === 0);

console.log('as ações (20/12/2026)');
const ids = l => l.map(a => a.id).join('|');
chk('"nova": a tarefa nova', ids(acharAcoes('nova')) === 'nova-tarefa', acharAcoes('nova'));
chk('"criar" e "lembrete" também', ids(acharAcoes('criar')) === 'nova-tarefa' && ids(acharAcoes('lembrete')) === 'nova-tarefa');
chk('"tarefas" (o plural é das telas) não', !acharAcoes('tarefas').length, acharAcoes('tarefas'));
chk('"atrasadas": a revisão', ids(acharAcoes('atrasadas')) === 'atrasadas');
chk('"vigia", "chat", "senha"', ids(acharAcoes('vigia')) === 'vigia' && ids(acharAcoes('chat')) === 'chat' && ids(acharAcoes('senha')) === 'senha');
chk('"Trocar  a SENHA" (maiúscula, espaço a mais)', ids(acharAcoes('Trocar  a SENHA')) === 'senha');
chk('o tema diz o outro: no escuro, "Tema claro"', acharAcoes('tema')[0].nome === 'Tema claro' && acharAcoes('tema', { tema: 'claro' })[0].nome === 'Tema escuro');
chk('"escuro" acha o tema', ids(acharAcoes('escuro')) === 'tema');
chk('uma letra só, nada (a, t)', !acharAcoes('a').length && !acharAcoes(' t ').length);
chk('o que não existe, nada', !acharAcoes('xyzzy').length && !acharAcoes('').length && !acharAcoes(null).length);
console.log('fixar a tela no Painel (20/12/2026)');
chk('sem a tela que dá pra fixar, a ação não aparece', !acharAcoes('fixar').length && !acharAcoes('painel').length);
const fixarTela = acharAcoes('fixar', { fixar: { ficha: false, fixada: false, cheia: false } });
chk('"fixar": Fixar esta tela no Painel', ids(fixarTela) === 'fixar' && fixarTela[0].nome === 'Fixar esta tela no Painel' && /alto do Painel central/.test(fixarTela[0].det), fixarTela);
chk('"atalho" e "painel" também ("atalho" acha também os do teclado)', ids(acharAcoes('atalho', { fixar: { fixada: false } })) === 'teclado|fixar' && ids(acharAcoes('painel', { fixar: { fixada: false } })) === 'fixar',
  ids(acharAcoes('atalho', { fixar: { fixada: false } })));
chk('os atalhos do teclado: por "teclas", "teclado" e "atalhos", em qualquer tela (20/12/2026)', ids(acharAcoes('teclas')) === 'teclado' && ids(acharAcoes('teclado')) === 'teclado'
  && ids(acharAcoes('atalhos')) === 'teclado' && acharAcoes('teclas')[0].nome === 'Atalhos do teclado', ids(acharAcoes('atalhos')));
chk('já fixada: Tirar esta tela do Painel, também por "tirar"', acharAcoes('tirar', { fixar: { fixada: true } })[0].nome === 'Tirar esta tela do Painel');
chk('na ficha: esta empresa', acaoDeFixar({ ficha: true, fixada: false }).nome === 'Fixar esta empresa no Painel' && acaoDeFixar({ ficha: true, fixada: true }).nome === 'Tirar esta empresa do Painel');
chk('cheia: diz que falta tirar uma', /já são 6 fixadas/.test(acaoDeFixar({ fixada: false, cheia: true }).det));
chk('sem o contexto, nada', acaoDeFixar(null) === null);
const fixas = [{ p: 'dp-folha.html' }, { p: 'financeiro-boletos.html' }, { p: 'clientes/editar.html', id: ID, nome: 'PADARIA' }, { p: 'naoexiste.html' }];
const fb = fixasDaBusca(fixas, cat, { aqui: 'financeiro-boletos.html' });
chk('as fixadas na busca: as telas do catálogo e as fichas, sem a tela de agora', fb.map(f => f.href).join() === 'dp-folha.html,clientes/editar.html?id=' + ID && fb[1].onde === 'Ficha da empresa', fb);
chk('sem a ficha de agora', fixasDaBusca(fixas, cat, { aqui: 'clientes/editar.html', aquiId: ID }).every(f => !f.href.endsWith(ID)));
chk('as abertas por último sem as fixadas', recentesDaBusca(lista, cat, { sem: new Set(['financeiro-boletos.html']) }).every(r => r.href !== 'financeiro-boletos.html'));
chk('cada ação com o nome e o que faz (o tema e o fixar dizem pelo estado)', ACOES.every(a => a.id && (a.id === 'fixar' || (a.det && (a.nome || a.id === 'tema')))));
chk('o endereço de outra aba é um arquivo do site', ACOES.filter(a => a.href).every(a => existsSync(new URL(a.href.split('?')[0], RAIZ))), ACOES.map(a => a.href));
console.log('o setor da tarefa nova pela tela');
chk('os Boletos: financeiro', setorDaPagina('financeiro-boletos.html') === 'financeiro');
chk('o hub do DP e as telas dele: dp', setorDaPagina('dp.html') === 'dp' && setorDaPagina('dp-folha.html') === 'dp');
chk('a ficha da empresa: clientes', setorDaPagina('clientes/editar.html') === 'clientes');
chk('o Fator R: contábil', setorDaPagina('fator-r.html') === 'contabil');
chk('a Agenda, o Painel e o resto: geral', setorDaPagina('agenda.html') === 'geral' && setorDaPagina('index.html') === 'geral' && setorDaPagina('relatorios-vivos.html') === 'geral' && setorDaPagina('') === 'geral');
// os setores do formulário, lidos do arquivo (o nova-tarefa.js importa o Supabase, que não roda aqui)
const blocoSetores = readFileSync(new URL('assets/js/nova-tarefa.js', RAIZ), 'utf8').match(/export const SETORES = \[([\s\S]*?)\];/)[1];
const validos = new Set([...blocoSetores.matchAll(/\['([a-z]+)',/g)].map(m => m[1]));
chk('todo setor que sai é um do formulário', ['financeiro-boletos.html', 'dp.html', 'clientes/index.html', 'fator-r.html', 'fiscal-reforma.html', 'comercial-carteira.html', 'societario-alvaras.html', 'irpf-declaracoes.html', 'gestao.html', 'agenda.html'].every(p => validos.has(setorDaPagina(p))));
console.log('o aviso de criada');
chk('uma tarefa', textoDoCriado('tarefa', 1) === 'Tarefa criada.');
chk('uma por empresa', textoDoCriado('tarefa', 3) === '3 tarefas criadas, uma por empresa.');
chk('a rotina e a recorrente', textoDoCriado('rotina', 1) === 'Rotina criada.' && textoDoCriado('recorrente', 1) === 'Tarefa recorrente criada.' && textoDoCriado('recorrente', 2) === '2 tarefas recorrentes criadas, uma por empresa.');
chk('sem o número, uma', textoDoCriado('tarefa') === 'Tarefa criada.');

console.log('as tarefas abertas (20/12/2026)');
const H = '2026-12-22';
chk('o prazo em palavras', textoDoPrazo('2026-12-10', H) === 'atrasada desde 10/12' && textoDoPrazo('2026-12-22', H) === 'vence hoje' && textoDoPrazo('2026-12-23', H) === 'vence amanhã'
  && textoDoPrazo('2026-12-24', H) === 'vence em 24/12' && textoDoPrazo('2027-01-05', H) === 'vence em 05/01/2027' && textoDoPrazo(null, H) === 'sem prazo' && textoDoPrazo('x', H) === 'sem prazo');
chk('amanhã na virada do ano', textoDoPrazo('2027-01-01', '2026-12-31') === 'vence amanhã');
chk('hoje em Brasília: 23h de lá ainda é o mesmo dia (2h em Londres)', hojeEmBrasilia(new Date('2026-12-23T02:00:00Z')) === '2026-12-22' && hojeEmBrasilia(new Date('2026-12-23T03:00:00Z')) === '2026-12-23');
const TT = [
  { id: 't1', titulo: 'Conferir notas de entrada', prazo: '2026-12-22', responsavel: 'Thalia', status: 'pendente', clientes: { nome_principal: 'EMPRESA EXEMPLO LTDA' } },
  { id: 't2', titulo: 'Conferir boletos do dia', prazo: '2026-12-22', responsavel: 'Samuel', status: 'pendente', clientes: null },
  { id: 't3', titulo: 'EMISSÃO DE EXTRATOS (TESTE)', prazo: '2026-12-02', responsavel: 'Adaini', status: 'em_andamento' },
  { id: 't4', titulo: 'Alteração contratual', prazo: null, responsavel: 'Ambos', status: 'pendente', clientes: { nome_principal: '12.345.678 JOÃO DA SILVA', nome_fantasia: 'AGRO JOÃO' } },
  { id: 't5', titulo: 'Conferir o que já foi', prazo: '2026-12-01', responsavel: 'Thalia', status: 'concluida' },
  { id: 't6', titulo: 'Conferir notas de saída', prazo: '2026-12-01', responsavel: 'Thalia', status: 'pendente' },
];
const ids2 = r => r.itens.map(t => t.id).join();
chk('as de quem entrou primeiro, depois pelo prazo (a concluída não)', ids2(acharTarefas(TT, 'conferir', { eu: 'Samuel' })) === 't2,t6,t1', acharTarefas(TT, 'conferir', { eu: 'Samuel' }));
chk('sem acento e pelo começo das palavras', ids2(acharTarefas(TT, 'emissao extr')) === 't3' && ids2(acharTarefas(TT, 'EXTRATOS teste')) === 't3' && !acharTarefas(TT, 'missao').total);
chk('pela empresa (a razão social e o fantasia) e por quem cuida', ids2(acharTarefas(TT, 'agro alteracao')) === 't4' && ids2(acharTarefas(TT, 'silva')) === 't4' && ids2(acharTarefas(TT, 'adaini')) === 't3');
chk('"Ambos" conta como do sócio', ids2(acharTarefas(TT.concat([{ id: 't7', titulo: 'Alteração do endereço', prazo: '2026-12-20', responsavel: 'Thalia', status: 'pendente' }]), 'alteracao', { eu: 'Samuel', socio: true })) === 't4,t7');
chk(`menos de ${MIN_TAREFA} letras: nada`, !acharTarefas(TT, 'co').total && !acharTarefas(TT, ' c o ').total && !acharTarefas(TT, '').total && !acharTarefas(null, 'conferir').total);
const lim = acharTarefas(TT, 'conferir', { limite: 2 });
chk('até o limite, com o total', lim.itens.length === 2 && lim.total === 3);
const ln = linhaDaTarefa(TT[0], H), ln4 = linhaDaTarefa(TT[3], H);
chk('a linha: abre a tarefa na Agenda, com o prazo, a empresa e quem cuida', ln.href === 'agenda.html?tarefa=t1' && ln.nome === 'Conferir notas de entrada' && ln.det === 'vence hoje · EMPRESA EXEMPLO LTDA · Thalia', ln);
chk('a empresa sem o CNPJ do MEI na frente; sem prazo', ln4.det === 'sem prazo · JOÃO DA SILVA · Ambos', ln4);
chk('a atrasada leva o prazo no alerta (o vermelho da tela); a de hoje, não', linhaDaTarefa({ id: 'x', titulo: 'T', prazo: '2026-12-01' }, H).alerta === 'atrasada desde 01/12' && ln.alerta === '' && ln4.alerta === '');
chk('sem responsável, diz', linhaDaTarefa({ id: 'x', titulo: 'T', prazo: null, responsavel: null }, H).det === 'sem prazo · sem responsável');
chk('o id vai no endereço sem quebrar', linhaDaTarefa({ id: 'a b&c', titulo: 'T' }, H).href === 'agenda.html?tarefa=a%20b%26c');

console.log('anotar daqui (20/12/2026)');
// 22/12/2026 é uma terça; 25/12, a sexta, é feriado
const fer = d => d === '2026-12-25';
const an = anotarDaBusca('ligar pro contador sexta', H);
chk('a data do fim vira o prazo, e o título fica sem ela, com a primeira letra maiúscula', an && an.titulo === 'Ligar pro contador' && an.prazo === '2026-12-25' && an.trecho === 'sexta', an);
chk('sem data, pra hoje e o texto inteiro', JSON.stringify(anotarDaBusca('  conferir   o caixa ', H)) === JSON.stringify({ titulo: 'Conferir o caixa', prazo: H, trecho: null }));
chk(`menos de ${MIN_PALAVRAS_ANOTAR} palavras: nada (a busca de uma palavra só não vira tarefa)`, anotarDaBusca('boletos', H) === null && anotarDaBusca('boletos -', H) === null && anotarDaBusca('', H) === null && anotarDaBusca(null, H) === null);
chk('o "eSocial" fica como é', anotarDaBusca('eSocial do Fulano', H).titulo === 'eSocial do Fulano');
chk('"de sexta" é o assunto, não o prazo', anotarDaBusca('as notas de sexta', H).prazo === H && anotarDaBusca('as notas de sexta', H).titulo === 'As notas de sexta');
chk('o dia em palavras: hoje, amanhã, o dia da semana, o ano quando é outro', textoDoDia(H, H) === 'hoje' && textoDoDia('2026-12-23', H) === 'amanhã'
  && textoDoDia('2026-12-25', H) === 'sexta-feira, 25/12' && textoDoDia('2027-01-04', H) === 'segunda-feira, 04/01/2027' && textoDoDia('2027-01-01', '2026-12-31') === 'amanhã');
const la = linhaDoAnotar(an, { hoje: H, setor: 'dp', feriado: fer });
chk('a linha: o título e pra quando, com o feriado e o setor', la.acao === 'anotar' && la.nome === 'Anotar: Ligar pro contador' && la.det === 'uma tarefa sua pra sexta-feira, 25/12, que é feriado, no DP', la);
chk('no Geral (a Agenda, o Painel), sem o setor; sem a conta dos feriados, sem o feriado', linhaDoAnotar(an, { hoje: H, setor: 'geral' }).det === 'uma tarefa sua pra sexta-feira, 25/12');
chk('o aviso', textoDoAnotado(an, { hoje: H, feriado: fer }) === 'Anotada pra sexta-feira, 25/12, que é feriado.' && textoDoAnotado({ prazo: H }, { hoje: H }) === 'Anotada pra hoje.');

console.log('perguntar ao assistente daqui (20/12/2026)');
const pg = t => perguntaDaBusca(t) && perguntaDaBusca(t).pergunta;
chk('o "?" no fim é pergunta', pg('tem boleto da Adega pra emitir?') === 'tem boleto da Adega pra emitir?' && pg('a DCTF de novembro foi entregue ?') === 'a DCTF de novembro foi entregue ?');
chk('o começo que pergunta, sem o "?"', ['quais boletos vencem amanhã', 'Quanto falta pagar do empréstimo', 'quantas tarefas a Thalia tem', 'quem cuida da folha', 'quando vence o DAS',
  'onde fica o relatório do Fator R', 'como troco a senha', 'por que o boleto não saiu', 'porquê ficou atrasada', 'o que tenho pra hoje', 'Cadê a guia do FGTS'].every(t => pg(t) === t));
chk('o que não é pergunta segue pro anotar', ['ligar pro contador sexta', 'conferir o caixa', 'tem que ligar pro cliente', 'quadro de sócios',
  'quantidade de notas da padaria', 'ondem de serviço', 'comoção'].every(t => pg(t) === null));
chk('uma palavra só não é pergunta (a busca de "como" acha a Ajuda)', pg('como') === null && pg('quais?') === null && pg('') === null && pg(null) === null);
chk('espaço a mais some; o texto vai até 500 letras', pg('  quais   boletos?  ') === 'quais boletos?' && pg('quais ' + 'x'.repeat(600)).length === 500);
const lp = linhaDaPergunta({ pergunta: 'quais boletos vencem amanhã?' });
chk('a linha', lp.acao === 'perguntar' && lp.nome === 'Perguntar ao assistente: quais boletos vencem amanhã?' && lp.det === 'ele lê o sistema e responde no balão do canto', lp);
chk('a pergunta comprida, cortada na linha', linhaDaPergunta({ pergunta: 'q'.repeat(90) }).nome.endsWith('q'.repeat(80) + '…'));
chk('a ação: "assistente" e "perguntar"', ids(acharAcoes('assistente')) === 'assistente' && ids(acharAcoes('perguntar')) === 'assistente' && ids(acharAcoes('ia')) === 'assistente');

console.log('a empresa e a tela juntas (21/12/2026)');
{
  const ID = n => '11111111-2222-4333-8444-' + String(n).padStart(12, '0');
  const lista = [
    { id: ID(1), nome_principal: 'PADARIA DE TESTE LTDA', nome_fantasia: 'PÃO BOM', documento: '00000000000101', status: 'ativo' },
    { id: ID(2), nome_principal: 'OFICINA DE TESTE LTDA', nome_fantasia: null, documento: '00000000000102', status: 'ativo' },
    { id: ID(3), nome_principal: 'COMERCIO DE BOLETOS LTDA', nome_fantasia: null, documento: '00000000000103', status: 'ativo' },
    { id: ID(4), nome_principal: 'PADARIA DA SERRA LTDA', nome_fantasia: null, documento: '00000000000104', status: 'ativo' },
  ];
  const nc = new Set([ID(4)]);
  const ver = q => acharNaEmpresa(cat, lista, q, { naCarteira: nc }).map(a => a.t.href + ' ' + a.c.id.slice(-1) + ' ' + a.href);
  chk('toda tela que abre numa empresa está na busca', Object.keys(TELAS_NA_EMPRESA).every(h => porHref.has(h)), Object.keys(TELAS_NA_EMPRESA).filter(h => !porHref.has(h)));
  chk('"padaria boletos": os Boletos já em cada padaria, a da carteira primeiro', JSON.stringify(ver('padaria boletos')) === JSON.stringify([
    'financeiro-boletos.html 4 financeiro-boletos.html?empresa=' + ID(4), 'financeiro-boletos.html 1 financeiro-boletos.html?empresa=' + ID(1)]), ver('padaria boletos'));
  chk('a ordem das palavras não importa', JSON.stringify(ver('boletos padaria')) === JSON.stringify(ver('padaria boletos')));
  chk('pelo fantasia e pelas palavras a mais da tela ("inter" é dos Boletos)', ver('pao bom inter').join() === 'financeiro-boletos.html 1 financeiro-boletos.html?empresa=' + ID(1), ver('pao bom inter'));
  chk('o parâmetro de cada tela (a Carteira é ?cliente=)', ver('oficina carteira').join() === 'comercial-carteira.html 2 comercial-carteira.html?cliente=' + ID(2), ver('oficina carteira'));
  chk('a palavra das duas telas ("nfse"): as duas', ver('oficina nfse').map(x => x.split(' ')[0]).join() === 'fiscal-nfse-tomadas.html,fiscal-nfse-prestadas.html', ver('oficina nfse'));
  chk('o número curto da tela ("13")', ver('oficina 13').join() === 'dp-decimo-terceiro.html 2 dp-decimo-terceiro.html?empresa=' + ID(2), ver('oficina 13'));
  chk('pelo CNPJ', ver('00000000000102 receita').join() === 'integracao-receita.html 2 integracao-receita.html?empresa=' + ID(2), ver('00000000000102 receita'));
  chk('a palavra que liga não é tela ("padaria de teste" não é o 13º nem o Domínio)', !ver('padaria de teste').length && !ver('padaria das').length, ver('padaria de teste'));
  chk('o painel não é tela ("fiscal" é o painel de muitas)', !ver('oficina fiscal').length, ver('oficina fiscal'));
  chk('a empresa sozinha, a tela sozinha ou sem empresa que bata: nada', !ver('padaria').length && !ver('boletos').length && !ver('boletos xyzabc').length);
  chk('a tela que não abre numa empresa não entra', !ver('oficina fator').length && !ver('oficina agenda').length, ver('oficina fator'));
  chk('o nome da empresa com a palavra da tela também acha', ver('comercio boletos').join() === 'financeiro-boletos.html 3 financeiro-boletos.html?empresa=' + ID(3), ver('comercio boletos'));
  // as janelas da ficha que abrem pelo endereço (23/12/2026)
  chk('"padaria faturamento": o papel dos 12 meses, na ficha de cada uma', ver('padaria faturamento').join() === ['clientes/editar.html?faturamento 4 clientes/editar.html?id=' + ID(4) + '&faturamento=1', 'clientes/editar.html?faturamento 1 clientes/editar.html?id=' + ID(1) + '&faturamento=1'].join(), ver('padaria faturamento'));
  chk('pela declaração, e o kit pelo contrato', ver('oficina declaração').join() === 'clientes/editar.html?faturamento 2 clientes/editar.html?id=' + ID(2) + '&faturamento=1' && ver('oficina contrato').join() === 'clientes/editar.html?kit 2 clientes/editar.html?id=' + ID(2) + '&kit=1', ver('oficina contrato'));
  const comoSocio = acharNaEmpresa(cat, lista, 'oficina distrato', { naCarteira: nc, socio: true });
  chk('o distrato, só pros sócios', !ver('oficina distrato').length && comoSocio.length === 1 && comoSocio[0].href === 'clientes/editar.html?id=' + ID(2) + '&distrato=1' && comoSocio[0].t.nome === 'Distrato', comoSocio);
  chk('toda janela da ficha tem o endereço que a ficha entende', JANELAS_NA_EMPRESA.every(j => fichaAbre.includes("'" + j.param + "'")) && janelaNaEmpresa('outra', ID(1)) === null && janelaNaEmpresa('kit', 'x') === null, fichaAbre);
  chk('sem o cadastro, nada', !acharNaEmpresa(cat, [], 'padaria boletos').length && !acharNaEmpresa(cat, null, 'padaria boletos').length);
  const muitas = Array.from({ length: 9 }, (_, i) => ({ id: ID(20 + i), nome_principal: 'LOJA ' + i + ' LTDA', documento: '0000000000020' + i, status: 'ativo' }));
  chk('até 3 empresas por tela e 6 no todo', acharNaEmpresa(cat, muitas, 'loja boletos').length === 3 && acharNaEmpresa(cat, muitas, 'loja nfse').length === 6);
}

console.log(falhas ? `\n${falhas} FALHA(S)` : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
