// As sugestões do assistente (assets/js/sugestoes.js, 28/12/2026): a ação que vem do banco conferida campo a campo, quais
// valem hoje e pra quem, a ordem, o "Depois", o que a pessoa já viu, o texto do botão, e fazer, recusar, adiar e desfazer
// pelas mesmas regras das telas. Dados inventados; sem rede: o cliente do Supabase é um dublê em memória.
// Rodar com: node tests/sugestoes.test.mjs
import { limparAcao, emJogo, ehPara, valem, deAgora, quandoDe, depoisDe, lerVistas, marcarVistas, fraseDasSugestoes, proximaData, rotuloDoLigar, rotuloDoDia,
  lerSugestoes, lerItens, lerDias, recusarSugestao, adiarSugestao, mostrarAgora, fazerSugestao, desfazerSugestao, PRAZO_DESFAZER } from '../assets/js/sugestoes.js';

let falhas = 0;
const chk = (nome, cond, extra) => { if (!cond) falhas++; console.log((cond ? '  ✓ ' : '  ✗ ') + nome + (!cond && extra !== undefined ? ' → ' + JSON.stringify(extra) : '')); };
const HOJE = '2026-12-28';
const LIGAR = (o = {}) => ({ tipo: 'ligar_obrigacoes', itens: [{ cliente_id: 'c1', obrigacao_id: 'o1' }, { cliente_id: 'c2', obrigacao_id: 'o1', nota: 'A última guia foi paga em 30/11.' }],
  tarefa: { competencia: '2026-12', prazo: '2026-12-30', prioridade: 'alta' }, vencimento: null, ...o });
const S = (o = {}) => ({ id: 's1', chave: 'teste:1', para: 'Thalia', titulo: 'Guias sem tarefa', porque: 'Têm guia e nenhuma tarefa.', acao: LIGAR(), ate: null, urgente: false, ordem: 100, situacao: 'aberta',
  adiada_ate: null, resultado: null, respondida_em: null, criada_em: '2026-12-28T12:00:00Z', ...o });

console.log('A ação conferida:');
let a = limparAcao(LIGAR());
chk('ligar: os itens com a chave, marcados e com a tarefa por padrão', a.itens.map(i => i.chave).join() === 'c1|o1,c2|o1' && a.itens.every(i => i.marcada && i.tarefa) && a.itens[1].nota.startsWith('A última'), a);
chk('ligar: o repetido e o sem empresa ficam de fora', limparAcao(LIGAR({ itens: [{ cliente_id: 'c1', obrigacao_id: 'o1' }, { cliente_id: 'c1', obrigacao_id: 'o1' }, { obrigacao_id: 'o1' }, { cliente_id: 'x"><b>', obrigacao_id: 'o1' }] })).itens.length === 1);
chk('ligar: sem nenhum item que valha, nada', limparAcao(LIGAR({ itens: [] })) === null && limparAcao(LIGAR({ itens: 'c1' })) === null);
chk('ligar: a competência ou o prazo que não é data deixa sem a tarefa', limparAcao(LIGAR({ tarefa: { competencia: '2026-13', prazo: '2026-12-30' } })).tarefa === null && limparAcao(LIGAR({ tarefa: { competencia: '2026-12', prazo: '2026-02-31' } })).tarefa === null);
chk('ligar: o vencimento só com o dia e o mês de verdade', limparAcao(LIGAR({ vencimento: { obrigacao_id: 'o1', dia: 26, mes: 2 } })).vencimento.dia === 26 && limparAcao(LIGAR({ vencimento: { obrigacao_id: 'o1', dia: 40, mes: 2 } })).vencimento === null);
a = limparAcao({ tipo: 'criar_tarefa', tarefa: { titulo: '  Conferir a folha ', setor: 'dp', prazo: '2027-01-29', prioridade: 'urgente', descricao: 'x', cliente_id: 'c1' } });
chk('criar: o título sem as pontas, a prioridade que não existe vira média', a.tarefa.titulo === 'Conferir a folha' && a.tarefa.prioridade === 'media' && a.tarefa.setor === 'dp' && a.tarefa.prazo === '2027-01-29', a);
chk('criar: sem o título, nada', limparAcao({ tipo: 'criar_tarefa', tarefa: { titulo: ' ' } }) === null);
const DIAS = (itens = [{ obrigacao_id: 'o1', dia: 12, detalhe: 'Fica pronta perto do dia 18.' }, { obrigacao_id: 'o2', dia: 20, marcada: false }]) => ({ tipo: 'mudar_dia', itens });
a = limparAcao(DIAS());
chk('mudar o dia: as obrigações com o dia, marcadas por padrão', a.itens.map(i => i.chave + ' ' + i.dia + ' ' + i.marcada).join() === 'o1 12 true,o2 20 false' && a.itens[0].detalhe.startsWith('Fica pronta'), a);
chk('mudar o dia: o dia fora de 1 a 31, a repetida e a sem obrigação ficam de fora; sem nenhuma, nada',
  limparAcao(DIAS([{ obrigacao_id: 'o1', dia: 0 }, { obrigacao_id: 'o1', dia: 32 }, { obrigacao_id: 'o1', dia: 9 }, { obrigacao_id: 'o1', dia: 5 }, { dia: 3 }, { obrigacao_id: 'o2', dia: 'dez' }])).itens.map(i => i.dia).join() === '9'
  && limparAcao(DIAS([])) === null && limparAcao(DIAS([{ obrigacao_id: 'o1', dia: 40 }])) === null);
chk('abrir: o texto do botão', limparAcao({ tipo: 'abrir', rotulo: 'Abrir os Alvarás' }).rotulo === 'Abrir os Alvarás' && limparAcao({ tipo: 'abrir' }).rotulo === 'Abrir a tela');
chk('o tipo que não existe, o texto solto e o nulo: nada', [{ tipo: 'apagar_tudo' }, 'abrir', null, [], undefined].every(x => limparAcao(x) === null));

console.log('\nQuais valem, e pra quem:');
chk('aberta, e dentro do prazo (o último dia conta)', emJogo(S(), HOJE) && emJogo(S({ ate: HOJE }), HOJE) && !emJogo(S({ ate: '2026-12-27' }), HOJE));
chk('a respondida, a cancelada e a adiada pra depois não aparecem; no dia da adiada, volta', !emJogo(S({ situacao: 'feita' }), HOJE) && !emJogo(S({ situacao: 'cancelada' }), HOJE) && !emJogo(S({ adiada_ate: '2026-12-29' }), HOJE) && emJogo(S({ adiada_ate: HOJE }), HOJE));
chk('a com a ação quebrada não aparece', !emJogo(S({ acao: { tipo: 'nada' } }), HOJE));
chk('é de quem está no nome, sem acento e sem maiúscula', ehPara(S({ para: 'Vitória' }), 'vitoria') && !ehPara(S(), 'Vitória') && !ehPara(S(), null));
const lista = [S({ id: 'sem', ate: null }), S({ id: 'jan', ate: '2027-01-29' }), S({ id: 'dez', ate: '2026-12-30' }), S({ id: 'urg', ate: '2027-02-10', urgente: true }), S({ id: 'vit', para: 'Vitória' })];
chk('a urgente primeiro, depois a que vence antes, a sem prazo no fim', valem(lista, { nome: 'Thalia', hoje: HOJE }).map(s => s.id).join() === 'urg,dez,jan,sem', valem(lista, { nome: 'Thalia', hoje: HOJE }).map(s => s.id));
chk('de todos: a equipe inteira', valem(lista, { nome: 'Samuel', hoje: HOJE, todos: true }).length === 5 && valem(lista, { nome: 'Samuel', hoje: HOJE }).length === 0);
const agora = Date.parse('2026-12-28T15:00:00Z');
const resp = (min, o = {}) => S({ situacao: 'feita', respondida_em: new Date(agora - min * 60e3).toISOString(), ...o });
chk('a respondida fica à mão pelos 10 minutos do Desfazer', deAgora([resp(2), resp(9), resp(11), resp(1, { para: 'Vitória' })], { nome: 'Thalia', agora }).length === 2 && PRAZO_DESFAZER === 600000);

console.log('\nOs textos e as datas:');
chk('a etiqueta do prazo', quandoDe(S({ ate: HOJE }), HOJE) === 'até hoje' && quandoDe(S({ ate: '2026-12-29' }), HOJE) === 'até amanhã' && quandoDe(S({ ate: '2027-01-29' }), HOJE) === 'até 29/01' && quandoDe(S(), HOJE) === '');
chk('o Depois: o próximo dia útil', depoisDe(S(), HOJE) === '2026-12-29' && depoisDe(S(), '2026-12-31') === '2027-01-04', [depoisDe(S(), HOJE), depoisDe(S(), '2026-12-31')]);
chk('o Depois nunca passa do último dia em que ela faz sentido', depoisDe(S({ ate: '2027-01-02' }), '2026-12-31') === '2027-01-02' && depoisDe(S({ ate: HOJE }), HOJE) === null);
chk('a frase, no singular e no plural', fraseDasSugestoes(1).startsWith('Tenho uma sugestão') && fraseDasSugestoes(3).startsWith('Tenho 3 sugestões'));
chk('a próxima data do vencimento anual', proximaData(26, 2, HOJE) === '2027-02-26' && proximaData(31, 12, HOJE) === '2026-12-31' && proximaData(31, 2, HOJE) === '2027-02-28');
const it = n => limparAcao(LIGAR({ itens: Array.from({ length: n }, (_, i) => ({ cliente_id: 'c' + i, obrigacao_id: 'o1', tarefa: i !== 1 })) }));
chk('o botão diz o que vai acontecer', rotuloDoLigar(it(3), it(3).itens) === 'Ligar nas 3 empresas e criar as 2 tarefas' && rotuloDoLigar(it(1), it(1).itens) === 'Ligar nessa empresa e criar a tarefa'
  && rotuloDoLigar(it(3), []) === 'Marque as empresas' && rotuloDoLigar(limparAcao(LIGAR({ tarefa: null })), limparAcao(LIGAR({ tarefa: null })).itens) === 'Ligar nas 2 empresas', rotuloDoLigar(it(3), it(3).itens));
chk('o botão do dia', rotuloDoDia(0) === 'Marque as obrigações' && rotuloDoDia(1) === 'Mudar o dia' && rotuloDoDia(3) === 'Mudar os 3 dias');
const guarda = (() => { const m = {}; return { getItem: k => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = v; } }; })();
marcarVistas('T@x', ['s1', 's2'], guarda); marcarVistas('t@x', ['s2', 's3'], guarda);
chk('as vistas ficam neste navegador, por pessoa', [...lerVistas('t@X', guarda)].join() === 's1,s2,s3' && lerVistas('outra@x', guarda).size === 0);
chk('sem onde guardar, ou com lixo guardado, segue sem erro', lerVistas('t@x', null).size === 0 && lerVistas('t@x', { getItem: () => '{x' }).size === 0);

// ---------- o dublê do banco ----------
function dubla(tabelas) {
  let seq = 1;
  const sb = { falhar: null, falharNo: null, from(t) {
    const rows = tabelas[t] || (tabelas[t] = []), st = { f: [], patch: null, del: false, ins: null };
    const passa = r => st.f.every(([k, c, v]) => (k === 'in' ? v.map(String).includes(String(r[c])) : k === 'gte' ? String(r[c] || '') >= v : k === 'eq' ? r[c] === v : r[c] !== v));
    const exec = () => {
      const op = st.ins ? 'insert' : st.patch ? 'update' : st.del ? 'delete' : 'select';
      if (sb.falhar === t + ':' + op) return { data: null, error: { message: 'falhou de propósito' } };
      if (st.ins) { rows.push(...st.ins); return { data: st.ins.map(r => ({ ...r })), error: null }; }
      const alvo = rows.filter(passa);
      if (st.patch) alvo.forEach(r => { Object.assign(r, st.patch); if (t === 'sugestoes_assistente' && st.patch.situacao) { const f = st.patch.situacao !== 'aberta'; r.respondida_em = f ? new Date(agora).toISOString() : null; if (!f) { r.resultado = null; r.motivo = null; r.adiada_ate = null; } } });
      if (st.del) alvo.forEach(r => rows.splice(rows.indexOf(r), 1));
      return { data: alvo.map(r => ({ ...r })), error: null };
    };
    const q = { select() { return q; }, limit() { return q; }, order() { return q; }, range() { return q; }, or() { return q; },
      in(c, v) { st.f.push(['in', c, v]); return q; }, eq(c, v) { st.f.push(['eq', c, v]); return q; }, neq(c, v) { st.f.push(['neq', c, v]); return q; }, gte(c, v) { st.f.push(['gte', c, v]); return q; }, is(c, v) { st.f.push(['eq', c, v]); return q; },
      update(p) { st.patch = p; return q; }, delete() { st.del = true; return q; }, insert(p) { st.ins = (Array.isArray(p) ? p : [p]).map(r => ({ id: 'n' + (seq++), ...r })); return q; },
      then(res, rej) { return Promise.resolve(exec()).then(res, rej); } };
    return q;
  } };
  return sb;
}
const banco = () => ({
  clientes: [{ id: 'c1', nome_principal: 'PADARIA DE TESTE' }, { id: 'c2', nome_principal: 'ALFA DE TESTE' }, { id: 'c3', nome_principal: 'LOJA DE TESTE' }],
  obrigacoes_fiscais: [{ id: 'o1', nome: 'PARCELAMENTO DE TESTE', dia_prazo: 13, meses_vencimento: [], competencia_offset_meses: 1, competencia_formato: 'MM/AAAA', gatilho_dias_antes: 0, ativo: true },
    { id: 'o2', nome: 'ANUAL DE TESTE', dia_prazo: 31, meses_vencimento: [5], competencia_offset_meses: 1, competencia_formato: 'AAAA', gatilho_dias_antes: 0, ativo: true }],
  cliente_obrigacoes: [], tarefas: [], tarefa_historico: [], sugestoes_assistente: [S()]
});
const EMAIL = 'fiscal@macedoereis.com.br';

console.log('\nFazer:');
let db = banco(), sb = dubla(db);
let itens = (await lerItens(sb, limparAcao(LIGAR()))).itens;
chk('as empresas pelo nome, em ordem, com a obrigação', itens.map(i => i.nome).join() === 'ALFA DE TESTE,PADARIA DE TESTE' && itens[0].obrigacao === 'PARCELAMENTO DE TESTE' && !itens[0].ligada, itens);
let r = await fazerSugestao(sb, db.sugestoes_assistente[0], { chaves: ['c1|o1', 'c2|o1'], responsavel: 'Thalia', prazo: '2026-12-29' }, { email: EMAIL });
chk('liga nas duas e cria as duas tarefas deste mês, no prazo escolhido', !r.erro && db.cliente_obrigacoes.length === 2 && db.cliente_obrigacoes.every(v => v.ativo && v.responsavel === 'Thalia')
  && db.tarefas.length === 2 && db.tarefas.every(t => t.prazo === '2026-12-29' && t.prioridade === 'alta' && t.competencia === '2026-12' && t.responsavel === 'Thalia'), [r, db.tarefas]);
chk('a nota vai na descrição, com a competência fiscal', db.tarefas.some(t => t.descricao === 'Competência 11/2026 · A última guia foi paga em 30/11.') && db.tarefa_historico.length === 2 && db.tarefa_historico[0].autor === EMAIL, db.tarefas.map(t => t.descricao));
chk('a sugestão fica feita, com o que mudou guardado', db.sugestoes_assistente[0].situacao === 'feita' && db.sugestoes_assistente[0].resultado.desfazer.tarefas.length === 2 && r.texto === 'Ligada em 2 empresas, com Thalia, e 2 tarefas criadas pra 29/12.', r.texto);
r = await fazerSugestao(sb, db.sugestoes_assistente[0], { chaves: ['c1|o1'], responsavel: 'Thalia' }, { email: EMAIL });
chk('a respondida não faz de novo', r.jaFoi === true && db.tarefas.length === 2, r);
r = await desfazerSugestao(sb, db.sugestoes_assistente[0]);
chk('desfazer: as tarefas saem, os vínculos novos também, e ela volta pra lista', !r.erro && db.tarefas.length === 0 && db.cliente_obrigacoes.filter(v => v.ativo).length === 0 && db.sugestoes_assistente[0].situacao === 'aberta', [r, db.cliente_obrigacoes]);

db = banco(); sb = dubla(db); db.cliente_obrigacoes.push({ id: 'v1', cliente_id: 'c1', obrigacao_id: 'o1', ativo: true, responsavel: 'Vitória' });
r = await fazerSugestao(sb, db.sugestoes_assistente[0], { chaves: ['c1|o1', 'c2|o1'], responsavel: 'Thalia' }, { email: EMAIL });
chk('a que já estava ligada fica como está', !r.erro && db.cliente_obrigacoes.find(v => v.id === 'v1').responsavel === 'Vitória' && db.tarefas.length === 1 && db.tarefas[0].cliente_id === 'c2', db.tarefas);
db = banco(); sb = dubla(db); db.tarefas.push({ id: 't1', cliente_id: 'c1', obrigacao_id: 'o1', competencia: '2026-12', status: 'pendente' });
r = await fazerSugestao(sb, db.sugestoes_assistente[0], { chaves: ['c1|o1'], responsavel: 'Thalia' }, { email: EMAIL });
chk('a tarefa que já existe não nasce em dobro', !r.erro && db.tarefas.length === 1 && db.cliente_obrigacoes.length === 1, db.tarefas);
chk('a desmarcada fica guardada (pra não ser sugerida de novo à toa)', db.sugestoes_assistente[0].resultado.desmarcadas.join() === 'c2|o1', db.sugestoes_assistente[0].resultado);
db = banco(); sb = dubla(db);
r = await fazerSugestao(sb, db.sugestoes_assistente[0], { chaves: [], responsavel: 'Thalia' });
const semQuem = await fazerSugestao(sb, db.sugestoes_assistente[0], { chaves: ['c1|o1'], responsavel: 'Fulana' }), ambos = await fazerSugestao(sb, db.sugestoes_assistente[0], { chaves: ['c1|o1'], responsavel: 'Ambos' });
chk('sem empresa marcada, sem quem cuide ou com "Ambos": nada muda', r.erro && semQuem.erro && ambos.erro && db.cliente_obrigacoes.length === 0 && db.sugestoes_assistente[0].situacao === 'aberta', [r, semQuem, ambos]);
sb.falhar = 'tarefas:insert';
r = await fazerSugestao(sb, db.sugestoes_assistente[0], { chaves: ['c1|o1'], responsavel: 'Thalia' }, { email: EMAIL });
chk('a tarefa que não grava avisa, com a obrigação ligada', !r.erro && /tarefa deste mês não foi criada/.test(r.aviso) && db.cliente_obrigacoes.length === 1, r);

db = banco(); sb = dubla(db);
db.sugestoes_assistente[0].acao = { tipo: 'ligar_obrigacoes', itens: [{ cliente_id: 'c1', obrigacao_id: 'o2' }, { cliente_id: 'c3', obrigacao_id: 'o2' }], tarefa: null, vencimento: { obrigacao_id: 'o2', dia: 26, mes: 2 } };
r = await fazerSugestao(sb, db.sugestoes_assistente[0], { chaves: ['c1|o2', 'c3|o2'], responsavel: 'Thalia', vencimento: { dia: 19, mes: 2 } }, { email: EMAIL });
const o2 = () => db.obrigacoes_fiscais.find(o => o.id === 'o2');
chk('a anual: liga e passa a vencer no dia que a pessoa deixou, sem tarefa agora', !r.erro && o2().dia_prazo === 19 && o2().meses_vencimento.join() === '2' && db.tarefas.length === 0 && r.texto === 'Ligada em 2 empresas, com Thalia. A tarefa vence em 19/02.', [r.texto, o2()]);
r = await desfazerSugestao(sb, db.sugestoes_assistente[0]);
chk('desfazer devolve o dia de antes', !r.erro && o2().dia_prazo === 31 && o2().meses_vencimento.join() === '5', o2());

db = banco(); sb = dubla(db);
db.sugestoes_assistente[0] = S({ para: 'Vitória', acao: { tipo: 'criar_tarefa', tarefa: { titulo: 'CONFERIR A FOLHA DE TESTE', setor: 'dp', prazo: '2027-01-29', prioridade: 'alta', descricao: '☐ Um\n☐ Dois' } } });
r = await fazerSugestao(sb, db.sugestoes_assistente[0], { responsavel: 'Vitória', prazo: '2027-01-28' }, { email: EMAIL });
chk('criar a tarefa: com quem cuida, no dia escolhido, com a lista', !r.erro && db.tarefas.length === 1 && db.tarefas[0].responsavel === 'Vitória' && db.tarefas[0].prazo === '2027-01-28' && db.tarefas[0].setor === 'dp' && db.tarefas[0].descricao.includes('☐ Dois') && r.texto === 'Tarefa criada, com Vitória, pra 28/01.', [r, db.tarefas]);
r = await desfazerSugestao(sb, db.sugestoes_assistente[0]);
chk('desfazer tira a tarefa', !r.erro && db.tarefas.length === 0 && db.sugestoes_assistente[0].situacao === 'aberta');

console.log('\nO dia da obrigação:');
db = banco(); sb = dubla(db);
db.sugestoes_assistente[0].acao = DIAS();
db.cliente_obrigacoes.push({ id: 'v1', cliente_id: 'c1', obrigacao_id: 'o1', ativo: true, dia_prazo_override: null }, { id: 'v2', cliente_id: 'c2', obrigacao_id: 'o1', ativo: true, dia_prazo_override: 5 }, { id: 'v3', cliente_id: 'c3', obrigacao_id: 'o1', ativo: false, dia_prazo_override: null });
db.tarefas.push({ id: 't1', obrigacao_id: 'o1', cliente_id: 'c1', prazo: '2026-12-13', status: 'pendente' });
const o1 = () => db.obrigacoes_fiscais.find(o => o.id === 'o1');
const dias = await lerDias(sb, limparAcao(DIAS()));
chk('como está agora: o nome, o dia de hoje, em quantas empresas e quantas têm o dia só delas', dias.length === 2 && dias[0].nome === 'PARCELAMENTO DE TESTE' && dias[0].hoje === 13 && dias[0].empresas === 2 && dias[0].comDiaProprio === 1 && dias[1].empresas === 0, dias);
r = await fazerSugestao(sb, db.sugestoes_assistente[0], { chaves: ['o1'], dias: { o1: 14, o2: 20 } }, { email: EMAIL });
chk('muda só a marcada, no dia que a pessoa deixou; a tarefa que já existe fica como está', !r.erro && o1().dia_prazo === 14 && o2().dia_prazo === 31 && db.tarefas[0].prazo === '2026-12-13' && db.cliente_obrigacoes[1].dia_prazo_override === 5
  && r.texto === 'PARCELAMENTO DE TESTE no dia 14. Vale das próximas tarefas em diante.' && r.obrigacoes.join() === 'o1' && db.sugestoes_assistente[0].resultado.desmarcadas.join() === 'o2', r);
r = await desfazerSugestao(sb, db.sugestoes_assistente[0]);
chk('desfazer devolve o dia', !r.erro && o1().dia_prazo === 13 && r.obrigacoes.join() === 'o1' && db.sugestoes_assistente[0].situacao === 'aberta', r);
await fazerSugestao(sb, db.sugestoes_assistente[0], { chaves: ['o1'] }, { email: EMAIL });
chk('sem a pessoa mexer no dia, vale o sugerido', o1().dia_prazo === 12);
o1().dia_prazo = 25;
await desfazerSugestao(sb, db.sugestoes_assistente[0]);
chk('o dia que alguém mudou depois não volta', o1().dia_prazo === 25);
const semMarca = await fazerSugestao(sb, db.sugestoes_assistente[0], { chaves: [] }), diaRuim = await fazerSugestao(sb, db.sugestoes_assistente[0], { chaves: ['o1'], dias: { o1: 0 } }), mesmo = await fazerSugestao(sb, db.sugestoes_assistente[0], { chaves: ['o1'], dias: { o1: 25 } });
chk('sem marcar, com o dia que não existe ou no mesmo dia: nada muda, e ela segue aberta', /pelo menos uma/.test(semMarca.erro) && /de 1 a 31/.test(diaRuim.erro) && /já estão/.test(mesmo.erro) && db.sugestoes_assistente[0].situacao === 'aberta', [semMarca, diaRuim, mesmo]);

console.log('\nNão é o caso, depois, e a leitura:');
db = banco(); sb = dubla(db);
r = await recusarSugestao(sb, 's1', '  Já pago pelo portal. ');
chk('recusar guarda o motivo, sem as pontas', !r.erro && db.sugestoes_assistente[0].situacao === 'recusada' && db.sugestoes_assistente[0].motivo === 'Já pago pelo portal.');
r = await recusarSugestao(sb, 's1', 'de novo');
chk('a já respondida diz que outra pessoa respondeu', r.jaFoi === true && db.sugestoes_assistente[0].motivo === 'Já pago pelo portal.', r);
db = banco(); sb = dubla(db);
r = await adiarSugestao(sb, 's1', '2026-12-29');
chk('adiar põe o dia; "mostrar agora" tira', !r.erro && db.sugestoes_assistente[0].adiada_ate === '2026-12-29' && !(await mostrarAgora(sb, 's1')).erro && db.sugestoes_assistente[0].adiada_ate === null);
chk('adiar sem um dia não grava', !!(await adiarSugestao(sb, 's1', null)).erro);
db.sugestoes_assistente.push(resp(3, { id: 's2' }), resp(30, { id: 's3' }));
chk('a leitura: as abertas e as respondidas há menos de 10 minutos', (await lerSugestoes(sb, { agora })).map(s => s.id).join() === 's1,s2' && (await lerSugestoes(sb, { agora, soAbertas: true })).map(s => s.id).join() === 's1');
sb.falhar = 'sugestoes_assistente:select';
let caiu = false; try { await lerSugestoes(sb, { agora }); } catch (e) { caiu = true; }
chk('a leitura que falha não vira lista vazia', caiu);

console.log(falhas ? '\n' + falhas + ' FALHA(S)' : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
