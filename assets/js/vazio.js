// ============================================================
// MACEDO & REIS — A tela vazia (20/12/2026, o item das telas vazias do "mais alegria", gestao/layout-alegria.md no
// Projeto: "uma frase e o botão do que fazer"). Quando a lista não tem nada, a tela diz por quê (a busca, o filtro, a
// lista que está em dia, o dia livre) e o que fazer, com o botão: ver o próximo período que tem algo, limpar a busca,
// limpar os filtros, criar a primeira, ver o próximo dia. Aqui só o HTML (o texto entra escapado) e as frases de cada
// lista; quem liga os botões é a tela, pelo data-vazio="<ação>". O estilo é o .vazio-caixa do style.css (não .vazio: várias telas já usam a palavra como estado, e a
// regra pegava a célula vazia da Carteira, 20/12/2026).
// Nunca pra leitura que falhou: aí é o aviso de assets/js/leitura-falha.js (a regra 2f do CLAUDE.md).
// ============================================================
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ico = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
export const ICONES = {
  vazio: ico('<path d="M3 13l3-8h12l3 8"/><path d="M3 13v5a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-5"/><path d="M3 13h5l1.5 2.5h5L16 13h5"/>'),
  filtro: ico('<path d="M4 5h16l-6 7.5V19l-4 1.5v-8z"/>'),
  busca: ico('<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2"/>'),
  feito: ico('<circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.8 2.8L16.5 9.5"/>'),
  livre: ico('<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>'),
};
export const TIPOS = Object.keys(ICONES);

// o bloco: { tipo, titulo, texto, acoes: [{ rotulo, acao, principal }] } → HTML. O título é um h3 (a lista é parte da
// página, abaixo do h1 e dos h2 da tela); o ícone é enfeite (aria-hidden), o título diz tudo
export function htmlDoVazio({ tipo = 'vazio', titulo = '', texto = '', acoes = [] } = {}) {
  const t = TIPOS.includes(tipo) ? tipo : 'vazio';
  const botoes = (acoes || []).filter(a => a && a.rotulo && a.acao)
    .map(a => `<button type="button" class="btn btn-sm ${a.principal ? 'btn-primary' : 'btn-ghost'}" data-vazio="${esc(a.acao)}">${esc(a.rotulo)}</button>`).join('');
  return `<div class="vazio-caixa" data-tipo="${t}"><span class="vazio-ic" aria-hidden="true">${ICONES[t]}</span>`
    + `<h3 class="vazio-t">${esc(titulo)}</h3>` + (texto ? `<p class="vazio-d">${esc(texto)}</p>` : '')
    + (botoes ? `<div class="vazio-acoes">${botoes}</div>` : '') + '</div>';
}

// "a, b e c"
export const emLista = xs => { const v = (xs || []).filter(Boolean); return v.length <= 1 ? (v[0] || '') : v.slice(0, -1).join(', ') + ' e ' + v[v.length - 1]; };
const curta = (s, n = 40) => { const x = String(s || '').replace(/\s+/g, ' ').trim(); return x.length > n ? x.slice(0, n - 1).trimEnd() + '…' : x; };
// a primeira ação é a principal (o botão cheio); as outras, discretas
const comPrincipal = acoes => acoes.map((a, i) => ({ ...a, principal: i === 0 }));
const plural = (n, um, varios) => (n === 1 ? um : varios.replace('#', n));

// ---------- as Tarefas de cada setor (assets/js/tarefas-engine.js) ----------
// os períodos das listas do alto, na ordem em que o tempo anda: "todas" cabe em todos os outros
export const PERIODOS = ['atrasadas', 'hoje', '7dias', 'mes', 'todas'];
export const periodosDepois = p => { const i = PERIODOS.indexOf(p); return i < 0 ? [] : PERIODOS.slice(i + 1); };
const NO_RECORTE = { atrasadas: 'as atrasadas', hoje: 'o que vence hoje', '7dias': 'os próximos 7 dias', mes: 'este mês' };
export function rotuloDoPeriodo(p, fem = true) {
  if (p === 'hoje') return fem ? 'Ver as de hoje' : 'Ver os de hoje';
  if (p === '7dias') return 'Ver os próximos 7 dias';
  if (p === 'mes') return 'Ver o mês';
  if (p === 'todas') return fem ? 'Ver todas' : 'Ver todos';
  return '';
}
// "Nada…" não tem gênero: serve à tarefa e ao processo
const TITULOS = {
  hoje: { afazer: 'Nada aberto vence hoje', concluida: 'Nada que vence hoje foi concluído', todas: 'Nada vence hoje' },
  '7dias': { afazer: 'Nada aberto nos próximos 7 dias', concluida: 'Nada dos próximos 7 dias foi concluído', todas: 'Nada nos próximos 7 dias' },
  mes: { afazer: 'Nada aberto neste mês', concluida: 'Nada deste mês foi concluído', todas: 'Nada neste mês' },
  todas: { afazer: 'Nada aberto', concluida: 'Nada foi concluído ainda', todas: 'Nada aqui' },
};
// total = quantas o setor tem (sem filtro nenhum); periodo = a lista do alto; status = a situação (afazer, concluida,
// todas); resp e busca = os filtros; proximo = o primeiro período depois deste que tem algo com os mesmos filtros e a
// mesma busca (a tela conta; null = nenhum); item e fem = "tarefa" (fem) ou "processo"
export function vazioDasTarefas({ total = 0, periodo = 'mes', status = 'afazer', resp = '', busca = '', proximo = null, item = 'tarefa', fem = true, emptyTitulo = '', emptyDica = '', btnNova = '' } = {}) {
  if (!total) return { tipo: 'vazio', titulo: emptyTitulo || (fem ? 'Nenhuma ' : 'Nenhum ') + item + ' ainda', texto: emptyDica, acoes: btnNova ? [{ rotulo: btnNova, acao: 'nova', principal: true }] : [] };
  const b = String(busca || '').trim();
  const filtros = [resp ? 'o responsável ' + resp : '', status === 'concluida' ? (fem ? 'só as concluídas' : 'só os concluídos') : ''].filter(Boolean);
  const com = filtros.length ? 'Com ' + emLista(filtros) + '.' : '';
  const prox = PERIODOS.includes(proximo) && periodosDepois(periodo).includes(proximo) ? proximo : null;
  if (b) {
    const acoes = [];
    if (prox) acoes.push({ rotulo: fem ? 'Buscar em todas' : 'Buscar em todos', acao: 'periodo:todas' });
    acoes.push({ rotulo: 'Limpar a busca', acao: 'limpar-busca' });
    if (filtros.length) acoes.push({ rotulo: 'Limpar os filtros', acao: 'limpar-filtros' });
    const onde = NO_RECORTE[periodo] ? 'A busca olha só ' + NO_RECORTE[periodo] + '.' : 'A busca olha o título, a empresa e o responsável.';
    return { tipo: 'busca', titulo: 'Nada com "' + curta(b) + '"', texto: [onde, com].filter(Boolean).join(' '), acoes: comPrincipal(acoes) };
  }
  const acoes = [];
  if (prox) acoes.push({ rotulo: rotuloDoPeriodo(prox, fem), acao: 'periodo:' + prox });
  if (filtros.length) acoes.push({ rotulo: 'Limpar os filtros', acao: 'limpar-filtros' });
  if (periodo === 'atrasadas')
    return { tipo: filtros.length ? 'filtro' : 'feito', titulo: fem ? 'Nenhuma atrasada' : 'Nenhum atrasado', texto: com || 'Tudo o que venceu está feito.', acoes: comPrincipal(acoes) };
  // sem filtro e sem nada aberto em período nenhum: está tudo concluído
  if (!prox && !filtros.length && status === 'afazer')
    return { tipo: 'feito', titulo: periodo === 'todas' ? 'Tudo concluído' : (TITULOS[periodo] || TITULOS.todas).afazer, texto: (fem ? 'Não há nenhuma ' : 'Não há nenhum ') + item + (fem ? ' aberta.' : ' aberto.'), acoes: [] };
  const titulo = ((TITULOS[periodo] || TITULOS.todas)[status]) || TITULOS.todas.afazer;
  return { tipo: filtros.length ? 'filtro' : 'vazio', titulo, texto: com, acoes: comPrincipal(acoes) };
}

// ---------- a Agenda (agenda.html) ----------
// o dia sem tarefa: hoje, no seu filtro, é dia livre; com o filtro de setor escondendo tarefas do dia, o caminho é ver
// todos os setores; o próximo dia útil leva pra frente (proximo: o nome dele, "amanhã", "segunda-feira")
// ehHoje; rotinas = quantas rotinas o dia tem (o dia só com elas); setor = o nome do setor do filtro; ocultas = as
// tarefas do dia que o filtro de setor esconde; outraPessoa = o filtro de responsável quando não é quem entrou
// atrasadas: as abertas com o prazo antes de hoje (com os filtros da tela), que ficam logo abaixo, em "Ficaram pra trás"
// (20/12/2026): o dia de hoje sem nada marcado não é "livre" com elas lá, e o botão principal leva a elas
export function vazioDoDia({ ehHoje = false, rotinas = 0, setor = '', ocultas = 0, outraPessoa = '', proximo = '', novaTarefa = true, atrasadas = 0 } = {}) {
  const quando = ehHoje ? 'hoje' : 'neste dia';
  const acoes = [];
  const peloSetor = !!(setor && ocultas > 0);
  const comAtrasadas = ehHoje && atrasadas > 0 && !peloSetor;
  if (peloSetor) acoes.push({ rotulo: 'Ver todos os setores', acao: 'todos-setores' });
  if (comAtrasadas) acoes.push({ rotulo: 'Ver as que ficaram pra trás', acao: 'ver-atrasadas' });
  else if (proximo) acoes.push({ rotulo: 'Ver ' + proximo, acao: 'proximo' });
  if (novaTarefa) acoes.push({ rotulo: 'Nova tarefa', acao: 'nova' });
  if (peloSetor)
    return { tipo: 'filtro', titulo: `Nada no setor ${setor} ${quando}`, texto: plural(ocultas, 'Há 1 tarefa noutro setor ' + quando + '.', 'Há # tarefas noutros setores ' + quando + '.'), acoes: comPrincipal(acoes) };
  const pra = outraPessoa ? ' pra ' + outraPessoa : '';
  if (comAtrasadas) {
    const titulo = rotinas > 0 ? `Hoje${pra}, só as rotinas` : (outraPessoa ? `Nada marcado${pra} hoje` : 'Nada marcado pra hoje');
    return { tipo: 'vazio', titulo, texto: plural(atrasadas, 'Mas 1 tarefa ficou pra trás: ela está logo abaixo.', 'Mas # ficaram pra trás: estão logo abaixo.'), acoes: comPrincipal(acoes) };
  }
  if (rotinas > 0)
    return { tipo: 'vazio', titulo: ehHoje ? `Hoje${pra}, só as rotinas` : `Neste dia${pra}, só as rotinas`, texto: '', acoes: comPrincipal(acoes) };
  const titulo = ehHoje ? (outraPessoa ? `Nada marcado${pra} hoje` : 'Nada marcado pra hoje') : `Nada marcado${pra} neste dia`;
  const livre = ehHoje && !outraPessoa;
  return { tipo: livre ? 'livre' : 'vazio', titulo, texto: livre ? 'Dia livre pra adiantar a semana.' : '', acoes: comPrincipal(acoes) };
}
// as listas de todas as datas, no alto da Agenda: a lista vazia diz o que isso quer dizer; com o filtro, o caminho é
// tirá-lo. eu = o filtro de responsável é quem entrou (as dela); filtros = o que mais restringe ("o setor Fiscal",
// "a Thalia")
const TITULOS_FOCO = {
  atrasadas: ['Nenhuma atrasada', 'Nenhuma atrasada sua'],
  hoje: ['Nada aberto vence hoje', 'Nada seu vence hoje'],
  '7dias': ['Nada aberto nos próximos 7 dias', 'Nada seu nos próximos 7 dias'],
  mes: ['Nada aberto neste mês', 'Nada seu aberto neste mês'],
};
export function vazioDoFoco({ foco = '', eu = false, filtros = [] } = {}) {
  const f = (filtros || []).filter(Boolean);
  const com = f.length ? 'Com ' + emLista(f) + '.' : '';
  const acoes = [];
  if (f.length) acoes.push({ rotulo: 'Limpar os filtros', acao: 'limpar-filtros' });
  acoes.push({ rotulo: 'Voltar ao dia', acao: 'voltar-ao-dia' });
  const titulo = (TITULOS_FOCO[foco] || ['Nada aberto', 'Nada seu aberto'])[eu ? 1 : 0];
  if (foco === 'atrasadas') return { tipo: f.length ? 'filtro' : 'feito', titulo, texto: com || 'Tudo o que venceu está feito.', acoes: comPrincipal(acoes) };
  return { tipo: f.length ? 'filtro' : 'vazio', titulo, texto: com, acoes: comPrincipal(acoes) };
}
// a busca da Agenda (em todas as datas): sem nada, ou com tudo escondido pelo filtro de setor e de responsável — aí
// o "Buscar sem os filtros" vale só pra esta busca (o filtro gravado da pessoa fica como está)
export function vazioDaBusca({ termo = '', ocultas = 0 } = {}) {
  const t = '"' + curta(termo) + '"';
  if (ocultas > 0)
    return { tipo: 'filtro', titulo: 'Nada com ' + t + ' no filtro de agora', texto: plural(ocultas, 'Há 1 resultado noutro setor ou responsável.', 'Há # resultados noutros setores ou responsáveis.'),
      acoes: comPrincipal([{ rotulo: 'Buscar sem os filtros', acao: 'busca-sem-filtro' }, { rotulo: 'Limpar a busca', acao: 'limpar-busca' }]) };
  return { tipo: 'busca', titulo: 'Nada com ' + t, texto: 'A busca olha o título, a descrição, o responsável e a empresa, em todas as datas.', acoes: comPrincipal([{ rotulo: 'Limpar a busca', acao: 'limpar-busca' }]) };
}
