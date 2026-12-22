// A tela vazia (assets/js/vazio.js, 20/12/2026): o HTML (o texto escapado, o ícone pelo tipo, a primeira ação cheia),
// as frases das Tarefas de cada setor (a lista sem nada, a busca, os filtros, o período seguinte que tem algo, o "tudo
// concluído"), as do dia da Agenda (o dia livre, o filtro de setor que esconde tarefas, outra pessoa, só as rotinas), as
// das listas de todas as datas e as da busca da Agenda.
// Rodar com: node tests/vazio.test.mjs
import { htmlDoVazio, ICONES, TIPOS, emLista, PERIODOS, periodosDepois, rotuloDoPeriodo, vazioDasTarefas, vazioDoDia, vazioDoFoco, vazioDaBusca } from '../assets/js/vazio.js';

let falhas = 0;
const chk = (nome, cond, extra) => { if (!cond) falhas++; console.log((cond ? '  ✓ ' : '  ✗ ') + nome + (!cond && extra !== undefined ? ' → ' + JSON.stringify(extra) : '')); };
const acoes = v => v.acoes.map(a => a.acao);
const rotulos = v => v.acoes.map(a => a.rotulo);
const principal = v => (v.acoes.find(a => a.principal) || {}).acao;

console.log('O HTML:');
{
  const h = htmlDoVazio({ tipo: 'busca', titulo: 'Nada com "<img src=x onerror=alert(1)>"', texto: 'A & B', acoes: [{ rotulo: 'Limpar <a busca>', acao: 'limpar-busca', principal: true }, { rotulo: 'Ver "todas"', acao: 'periodo:todas' }] });
  chk('o título, o texto e o rótulo entram escapados', !h.includes('<img') && h.includes('&lt;img src=x onerror=alert(1)&gt;') && h.includes('A &amp; B') && h.includes('Limpar &lt;a busca&gt;') && h.includes('Ver &quot;todas&quot;'), h);
  chk('o tipo vai no data-tipo e escolhe o ícone', h.includes('data-tipo="busca"') && h.includes(ICONES.busca));
  chk('a ação principal é o botão cheio; a outra, o discreto', h.includes('class="btn btn-sm btn-primary" data-vazio="limpar-busca"') && h.includes('class="btn btn-sm btn-ghost" data-vazio="periodo:todas"'), h);
  chk('o título é um h3 e o texto um p; o ícone é enfeite', h.includes('<h3 class="vazio-t">') && h.includes('<p class="vazio-d">') && h.includes('<span class="vazio-ic" aria-hidden="true">'));
  const s = htmlDoVazio({ titulo: 'Só o título' });
  chk('sem texto e sem ações, nem o p nem a caixa dos botões', !s.includes('vazio-d') && !s.includes('vazio-acoes') && s.includes('data-tipo="vazio"'));
  chk('tipo que não existe vira "vazio"', htmlDoVazio({ tipo: 'qualquer', titulo: 'x' }).includes('data-tipo="vazio"'));
  chk('a ação sem rótulo ou sem ação não vira botão', !htmlDoVazio({ titulo: 'x', acoes: [{ rotulo: '', acao: 'a' }, { rotulo: 'b' }, null] }).includes('<button'));
  chk('os tipos são os cinco, cada um com o seu ícone', TIPOS.join() === 'vazio,filtro,busca,feito,livre' && TIPOS.every(t => ICONES[t].startsWith('<svg') && ICONES[t].includes('aria-hidden="true"')));
  chk('"a, b e c"', emLista(['a']) === 'a' && emLista(['a', 'b']) === 'a e b' && emLista(['a', '', 'b', 'c']) === 'a, b e c' && emLista([]) === '' && emLista(null) === '');
}

console.log('\nOs períodos das Tarefas:');
chk('a ordem em que o tempo anda', PERIODOS.join() === 'atrasadas,hoje,7dias,mes,todas');
chk('os períodos depois de cada um', periodosDepois('atrasadas').join() === 'hoje,7dias,mes,todas' && periodosDepois('mes').join() === 'todas' && periodosDepois('todas').length === 0 && periodosDepois('x').length === 0);
chk('os botões de cada período, nos dois gêneros', rotuloDoPeriodo('hoje') === 'Ver as de hoje' && rotuloDoPeriodo('hoje', false) === 'Ver os de hoje' && rotuloDoPeriodo('7dias') === 'Ver os próximos 7 dias' && rotuloDoPeriodo('mes') === 'Ver o mês' && rotuloDoPeriodo('todas') === 'Ver todas' && rotuloDoPeriodo('todas', false) === 'Ver todos' && rotuloDoPeriodo('atrasadas') === '');

console.log('\nAs Tarefas de cada setor:');
{
  const base = { total: 12, periodo: 'mes', status: 'afazer', item: 'tarefa', fem: true, emptyTitulo: 'Nenhuma tarefa ainda', emptyDica: 'Crie uma tarefa avulsa no botão Nova tarefa.', btnNova: 'Nova tarefa' };
  const V = o => vazioDasTarefas({ ...base, ...o });
  let v = V({ total: 0 });
  chk('o setor sem tarefa nenhuma: o título e a dica da tela, e o botão de criar', v.titulo === 'Nenhuma tarefa ainda' && v.texto === base.emptyDica && acoes(v).join() === 'nova' && rotulos(v)[0] === 'Nova tarefa' && v.tipo === 'vazio', v);
  v = vazioDasTarefas({ total: 0, item: 'processo', fem: false, btnNova: 'Novo processo' });
  chk('sem o título da tela, pelo item e o gênero', v.titulo === 'Nenhum processo ainda' && rotulos(v)[0] === 'Novo processo', v);

  v = V({ periodo: 'atrasadas', proximo: 'hoje' });
  chk('nenhuma atrasada: o verde de "feito", e o botão leva às de hoje', v.tipo === 'feito' && v.titulo === 'Nenhuma atrasada' && v.texto === 'Tudo o que venceu está feito.' && acoes(v).join() === 'periodo:hoje' && rotulos(v)[0] === 'Ver as de hoje' && principal(v) === 'periodo:hoje', v);
  v = V({ periodo: 'atrasadas', proximo: 'mes', item: 'processo', fem: false });
  chk('no processo, "Nenhum atrasado" e "Ver o mês"', v.titulo === 'Nenhum atrasado' && rotulos(v)[0] === 'Ver o mês', v);
  v = V({ periodo: 'atrasadas', resp: 'Thalia', proximo: 'hoje' });
  chk('nenhuma atrasada da Thalia: diz o filtro, e o ícone do filtro (não "tudo feito")', v.tipo === 'filtro' && v.texto === 'Com o responsável Thalia.' && acoes(v).join() === 'periodo:hoje,limpar-filtros', v);

  v = V({ periodo: 'hoje', proximo: '7dias' });
  chk('nada aberto hoje: o próximo período que tem algo', v.titulo === 'Nada aberto vence hoje' && v.tipo === 'vazio' && acoes(v).join() === 'periodo:7dias' && rotulos(v)[0] === 'Ver os próximos 7 dias', v);
  v = V({ periodo: 'hoje', proximo: 'todas' });
  chk('o próximo pode pular os vazios (só as de outros meses ou as atrasadas: "Ver todas")', acoes(v).join() === 'periodo:todas' && rotulos(v)[0] === 'Ver todas', v);
  v = V({ periodo: 'hoje', proximo: 'atrasadas' });
  chk('um "próximo" pra trás não vale', !acoes(v).some(a => a.startsWith('periodo:')), v);
  v = V({ periodo: 'mes', proximo: null });
  chk('nada aberto em período nenhum, sem filtro: tudo concluído, sem botão', v.tipo === 'feito' && v.titulo === 'Nada aberto neste mês' && v.texto === 'Não há nenhuma tarefa aberta.' && v.acoes.length === 0, v);
  v = V({ periodo: 'todas', proximo: null });
  chk('em "Todas": "Tudo concluído"', v.titulo === 'Tudo concluído' && v.tipo === 'feito', v);
  v = V({ periodo: 'todas', proximo: null, item: 'processo', fem: false });
  chk('no processo: "Não há nenhum processo aberto."', v.texto === 'Não há nenhum processo aberto.', v);

  v = V({ periodo: 'mes', status: 'concluida', proximo: 'todas' });
  chk('só as concluídas do mês, sem nada: o filtro dito e o caminho pra tirar', v.titulo === 'Nada deste mês foi concluído' && v.tipo === 'filtro' && v.texto === 'Com só as concluídas.' && acoes(v).join() === 'periodo:todas,limpar-filtros', v);
  v = V({ periodo: '7dias', status: 'todas', resp: 'Vitória', proximo: null });
  chk('as duas situações, com o responsável: só o "limpar os filtros"', v.titulo === 'Nada nos próximos 7 dias' && v.texto === 'Com o responsável Vitória.' && acoes(v).join() === 'limpar-filtros' && principal(v) === 'limpar-filtros', v);
  v = V({ periodo: 'hoje', status: 'concluida', resp: 'Adaini', proximo: null, fem: false, item: 'processo' });
  chk('os dois filtros juntos, no processo', v.texto === 'Com o responsável Adaini e só os concluídos.' && v.titulo === 'Nada que vence hoje foi concluído', v);

  v = V({ busca: '  Padaria  ', proximo: 'todas' });
  chk('a busca sem nada no mês, com resultado em outros períodos: "Buscar em todas" primeiro', v.tipo === 'busca' && v.titulo === 'Nada com "Padaria"' && v.texto === 'A busca olha só este mês.' && acoes(v).join() === 'periodo:todas,limpar-busca' && rotulos(v)[0] === 'Buscar em todas' && principal(v) === 'periodo:todas', v);
  v = V({ busca: 'Padaria', periodo: 'todas', proximo: null, resp: 'Thalia' });
  chk('a busca em "Todas" sem nada: o que ela olha, o filtro e os dois botões', v.texto === 'A busca olha o título, a empresa e o responsável. Com o responsável Thalia.' && acoes(v).join() === 'limpar-busca,limpar-filtros' && principal(v) === 'limpar-busca', v);
  v = V({ busca: 'x'.repeat(80), periodo: 'atrasadas' });
  chk('o termo comprido sai cortado em 40 letras; nas atrasadas, "olha só as atrasadas"', v.titulo === 'Nada com "' + 'x'.repeat(39) + '…"' && v.texto === 'A busca olha só as atrasadas.', v.titulo);
}

console.log('\nO dia da Agenda:');
{
  let v = vazioDoDia({ ehHoje: true, proximo: 'amanhã' });
  chk('hoje sem nada, no seu filtro: o dia livre (o champanhe), "Ver amanhã" primeiro e a Nova tarefa', v.tipo === 'livre' && v.titulo === 'Nada marcado pra hoje' && v.texto === 'Dia livre pra adiantar a semana.' && acoes(v).join() === 'proximo,nova' && rotulos(v)[0] === 'Ver amanhã' && principal(v) === 'proximo', v);
  v = vazioDoDia({ ehHoje: true, outraPessoa: 'Thalia', proximo: 'segunda-feira' });
  chk('o dia de outra pessoa: sem o "dia livre"', v.tipo === 'vazio' && v.titulo === 'Nada marcado pra Thalia hoje' && v.texto === '' && rotulos(v)[0] === 'Ver segunda-feira', v);
  v = vazioDoDia({ ehHoje: false, proximo: 'quarta-feira' });
  chk('outro dia', v.titulo === 'Nada marcado neste dia' && v.tipo === 'vazio', v);
  v = vazioDoDia({ ehHoje: true, setor: 'Fiscal', ocultas: 3, proximo: 'amanhã' });
  chk('o filtro de setor escondendo 3 tarefas: o caminho é ver todos os setores', v.tipo === 'filtro' && v.titulo === 'Nada no setor Fiscal hoje' && v.texto === 'Há 3 tarefas noutros setores hoje.' && acoes(v).join() === 'todos-setores,proximo,nova' && principal(v) === 'todos-setores', v);
  v = vazioDoDia({ ehHoje: false, setor: 'DP', ocultas: 1 });
  chk('uma tarefa só, noutro dia', v.texto === 'Há 1 tarefa noutro setor neste dia.' && v.titulo === 'Nada no setor DP neste dia', v);
  v = vazioDoDia({ ehHoje: true, setor: 'Fiscal', ocultas: 0, proximo: 'amanhã' });
  chk('com o filtro de setor e nada escondido: o dia livre de sempre', v.tipo === 'livre' && !acoes(v).includes('todos-setores'), v);
  v = vazioDoDia({ ehHoje: false, rotinas: 2, proximo: 'sexta-feira' });
  chk('o dia só com as rotinas', v.titulo === 'Neste dia, só as rotinas' && v.tipo === 'vazio' && acoes(v).join() === 'proximo,nova', v);
  v = vazioDoDia({ ehHoje: false, rotinas: 1, outraPessoa: 'Vitória' });
  chk('o dia só com as rotinas, de outra pessoa', v.titulo === 'Neste dia pra Vitória, só as rotinas', v);
  v = vazioDoDia({ ehHoje: true, novaTarefa: false });
  chk('sem o próximo dia e sem a Nova tarefa, sem botão', v.acoes.length === 0, v);
  // as que ficaram pra trás (20/12/2026): hoje sem nada, com atrasadas logo abaixo, não é dia livre
  v = vazioDoDia({ ehHoje: true, proximo: 'amanhã', atrasadas: 61 });
  chk('hoje sem nada e 61 atrasadas: sem o "dia livre", o botão principal leva a elas, sem o "Ver amanhã"', v.tipo === 'vazio' && v.titulo === 'Nada marcado pra hoje' && v.texto === 'Mas 61 ficaram pra trás: estão logo abaixo.' && acoes(v).join() === 'ver-atrasadas,nova' && principal(v) === 'ver-atrasadas' && rotulos(v)[0] === 'Ver as que ficaram pra trás', v);
  v = vazioDoDia({ ehHoje: true, atrasadas: 1, outraPessoa: 'Vitória' });
  chk('uma só, de outra pessoa', v.titulo === 'Nada marcado pra Vitória hoje' && v.texto === 'Mas 1 tarefa ficou pra trás: ela está logo abaixo.', v);
  v = vazioDoDia({ ehHoje: true, rotinas: 2, atrasadas: 3 });
  chk('só as rotinas e 3 atrasadas', v.titulo === 'Hoje, só as rotinas' && v.texto === 'Mas 3 ficaram pra trás: estão logo abaixo.', v);
  v = vazioDoDia({ ehHoje: false, proximo: 'quarta-feira', atrasadas: 5 });
  chk('noutro dia, as atrasadas não entram', v.titulo === 'Nada marcado neste dia' && acoes(v).join() === 'proximo,nova', v);
  v = vazioDoDia({ ehHoje: true, setor: 'Fiscal', ocultas: 2, atrasadas: 4, proximo: 'amanhã' });
  chk('o filtro de setor escondendo as de hoje vem primeiro', v.tipo === 'filtro' && acoes(v).join() === 'todos-setores,proximo,nova', v);
}

console.log('\nAs listas de todas as datas, na Agenda:');
{
  let v = vazioDoFoco({ foco: 'atrasadas', eu: true });
  chk('nenhuma atrasada sua: "tudo feito" e o "Voltar ao dia"', v.tipo === 'feito' && v.titulo === 'Nenhuma atrasada sua' && v.texto === 'Tudo o que venceu está feito.' && acoes(v).join() === 'voltar-ao-dia', v);
  v = vazioDoFoco({ foco: 'atrasadas', filtros: ['o setor Fiscal'] });
  chk('com o filtro de setor: o ícone do filtro e o "Limpar os filtros" primeiro', v.tipo === 'filtro' && v.titulo === 'Nenhuma atrasada' && v.texto === 'Com o setor Fiscal.' && acoes(v).join() === 'limpar-filtros,voltar-ao-dia' && principal(v) === 'limpar-filtros', v);
  v = vazioDoFoco({ foco: 'hoje', eu: true });
  chk('nada seu vence hoje', v.titulo === 'Nada seu vence hoje' && v.tipo === 'vazio', v);
  v = vazioDoFoco({ foco: '7dias', filtros: ['o setor DP', 'o responsável Thalia'] });
  chk('os dois filtros, de outra pessoa', v.titulo === 'Nada aberto nos próximos 7 dias' && v.texto === 'Com o setor DP e o responsável Thalia.', v);
  v = vazioDoFoco({ foco: 'mes', eu: true });
  chk('nada seu aberto neste mês', v.titulo === 'Nada seu aberto neste mês', v);
}

console.log('\nA busca da Agenda:');
{
  let v = vazioDaBusca({ termo: 'pizzaria', ocultas: 4 });
  chk('tudo escondido pelo filtro: buscar sem os filtros, só nesta busca', v.tipo === 'filtro' && v.titulo === 'Nada com "pizzaria" no filtro de agora' && v.texto === 'Há 4 resultados noutros setores ou responsáveis.' && acoes(v).join() === 'busca-sem-filtro,limpar-busca' && rotulos(v)[0] === 'Buscar sem os filtros' && principal(v) === 'busca-sem-filtro', v);
  v = vazioDaBusca({ termo: 'pizzaria', ocultas: 1 });
  chk('um resultado escondido', v.texto === 'Há 1 resultado noutro setor ou responsável.', v);
  v = vazioDaBusca({ termo: 'xyzw' });
  chk('nada em lugar nenhum: o que a busca olha, e limpar', v.tipo === 'busca' && v.titulo === 'Nada com "xyzw"' && v.texto === 'A busca olha o título, a descrição, o responsável e a empresa, em todas as datas.' && acoes(v).join() === 'limpar-busca', v);
}

if (falhas) { console.log('\n' + falhas + ' falha(s)'); process.exit(1); }
console.log('\nTudo certo.');
