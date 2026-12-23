// As tarefas que parecem prontas (23/12/2026, nas melhorias que o Samuel pediu: "produtividade e disposição pra usar o
// sistema é na base do atalho"). A Agenda já dizia, tarefa por tarefa, o que a Receita, o Domínio e as notas de entrada
// mostram (receita-prova.js, dominio-prova.js, situacao-prova.js, destda-prova.js). Só que as que ficaram pra trás moram
// numa seção recolhida, e o grupo com mais de 5 abre fechado: a tarefa já feita seguia aberta porque ninguém via o ✓ dela.
// Aqui, as da pessoa (de hoje e as que venceram) juntas, por tipo e título, pra seção "Parecem prontas", logo depois do
// "Comece por aqui".
// Fica de fora o "Faturar" que costuma sair sem cobrança à parte (faturar-dica.js): cobrar ou não é decisão, não prova.
// Puro: quem lê as provas, desenha e conclui é a agenda.html. Testes: tests/prontas.test.mjs e tests/harness/agenda-prontas.py.

// com uma só, a etiqueta da linha dela basta
export const MIN_PRONTAS = 2;

const semAcento = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
const emLista = xs => (xs.length <= 1 ? xs[0] || '' : xs.slice(0, -1).join(', ') + ' e ' + xs[xs.length - 1]);

// de onde vem cada prova, na ordem da frase
const FONTES = [['receita', 'a Receita'], ['situacao', 'a Receita'], ['dominio', 'o Domínio'], ['destda', 'as notas de entrada']];

// gruposProntos(tarefas, provaDe) → [{ tipo, titulo, tarefas }]: as que têm a prova (provaDe devolve a etiqueta da tarefa; a
// de conclui === false é aviso, não prova), cada tarefa uma vez, juntas pelo tipo da prova e pelo título, o maior grupo
// primeiro
export function gruposProntos(tarefas, provaDe) {
  const grupos = new Map(), vistas = new Set();
  for (const t of tarefas || []) {
    if (!t || t.id == null || vistas.has(String(t.id))) continue;
    vistas.add(String(t.id));
    const e = provaDe(t);
    if (!e || e.conclui === false || !FONTES.some(([tipo]) => tipo === e.tipo)) continue;
    const titulo = String(t.titulo || '').trim() || '(sem título)', k = e.tipo + '|' + semAcento(titulo);
    if (!grupos.has(k)) grupos.set(k, { tipo: e.tipo, titulo, tarefas: [] });
    grupos.get(k).tarefas.push(t);
  }
  return [...grupos.values()].sort((a, b) => b.tarefas.length - a.tarefas.length || a.titulo.localeCompare(b.titulo, 'pt-BR'));
}
export const totalDasProntas = grupos => (grupos || []).reduce((s, g) => s + g.tarefas.length, 0);

// "pelo que a Receita, o Domínio e as notas de entrada mostram"
export function fonteDasProntas(grupos) {
  const tem = new Set((grupos || []).map(g => g.tipo));
  const xs = [...new Set(FONTES.filter(([tipo]) => tem.has(tipo)).map(([, nome]) => nome))];
  return xs.length ? 'pelo que ' + emLista(xs) + (xs.length > 1 || xs[0].startsWith('as ') ? ' mostram' : ' mostra') : '';
}

// as competências do grupo, em ordem: "11/2026", "10 e 11/2026", "12/2026 e 01/2027", "2026" (a anual). A que não se
// entende fica de fora; nenhuma, ''. Mais de quatro, da primeira à última
export function mesesDoGrupo(tarefas) {
  const ms = new Map();
  for (const t of tarefas || []) {
    const c = String((t && t.competencia_fiscal) || '').trim();
    const m = /^(0[1-9]|1[0-2])\/(\d{4})$/.exec(c);
    if (m) ms.set(m[2] + m[1], { ano: m[2], mes: m[1] });
    else if (/^\d{4}$/.test(c)) ms.set(c + '00', { ano: c, mes: '' });
  }
  const l = [...ms.keys()].sort().map(k => ms.get(k)), escrito = x => (x.mes ? x.mes + '/' : '') + x.ano;
  if (!l.length) return '';
  if (l.length > 4) return escrito(l[0]) + ' a ' + escrito(l[l.length - 1]);
  // o ano só no último mês dele: "10 e 11/2026"
  return emLista(l.map((x, i) => (x.mes && l[i + 1] && l[i + 1].ano === x.ano && l[i + 1].mes ? x.mes : escrito(x))));
}

// o "Agora não" esconde a seção até o dia seguinte, neste navegador: o que se guarda é o dia
export const escondidaHoje = (guardado, hoje) => !!hoje && String(guardado || '') === String(hoje);
