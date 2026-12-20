// =====================================================================
// MACEDO & REIS — A semana fechada (20/12/2026)
// A terceira peça do "jogo" que o Samuel pediu ("transformar as tarefas quase que em um game seria interessante", 18/12;
// "melhorias, nem q fossem visuais", 20/12), depois da sequência de dias zerados (sequencia.js) e do placar da semana
// (placar.js): uma vez por semana, a carinha do assistente diz como foi a semana de quem entrou —
//   · de sexta, às 15h, até domingo: "Semana fechando: você concluiu 42 tarefas, 12 a mais que na passada, e zerou 3
//     dias. O escritório todo concluiu 484. Bom fim de semana!";
//   · quem não viu até domingo vê na segunda, com a semana inteira: "Na semana passada você concluiu 45 tarefas…".
// O que conta: as tarefas que a pessoa concluiu (o `concluida_por`, de qualquer setor e de qualquer responsável, a conta do
// placar), contra a semana de antes; os dias da semana que ela zerou (as tarefas dela daquele dia todas concluídas até o
// fim do dia, a conta da sequência; hoje não entra, porque ainda não acabou); e o escritório todo (as tarefas concluídas
// por quem entra com o e-mail do escritório: o total, sem ranking — ninguém é comparado com ninguém).
// Quando: no recado do dia de uma tela (assistente-escritorio.js), no lugar do recado dela, uma vez por semana neste
// navegador (localStorage mr_semana_fechada:<e-mail>:<a segunda da semana contada>). A leitura são contagens do banco
// (só o número) e as tarefas da pessoa daquela semana; a que falha devolve null e nada aparece (nunca "0 concluídas"), e
// a tela seguinte tenta de novo. A semana sem nada concluído pela pessoa (as férias) não tem recado.
// Regras puras em cima (tests/semana-fechada.test.mjs), a leitura embaixo.
// =====================================================================
import { segundaDaSemana, inicioDoDia } from './placar.js';
import { somarDias, diasComTarefa, lerSequencia } from './sequencia.js';

export const HORA_DA_SEXTA = 15;   // a partir dessa hora (de Brasília) da sexta, a semana está fechando
export const EMAIL_DO_ESCRITORIO = '%@macedoereis.com.br';   // quem conta no total do escritório (sem a planilha e o sistema)

const plural = (n, um, varios) => n + ' ' + (n === 1 ? um : varios);

// o momento da semana de um instante, em Brasília (UTC−3 o ano todo, sem horário de verão desde 2019):
//   · sexta a partir das 15h, sábado e domingo → { tipo: 'fechando', segunda: a desta semana, hoje, sexta };
//   · segunda → { tipo: 'fechada', segunda: a da semana que acabou, hoje };
//   · de terça a sexta antes das 15h → null.
export function momentoDaSemana(agora = new Date()) {
  const t = agora instanceof Date ? agora.getTime() : Date.parse(agora);
  if (!Number.isFinite(t)) return null;
  const br = new Date(t - 3 * 3600 * 1000);
  const hoje = br.toISOString().slice(0, 10), dow = br.getUTCDay(), hora = br.getUTCHours();
  const seg = segundaDaSemana(hoje);
  if (!seg) return null;
  if (dow === 1) return { tipo: 'fechada', segunda: somarDias(seg, -7), hoje };
  if ((dow === 5 && hora >= HORA_DA_SEXTA) || dow === 6 || dow === 0) return { tipo: 'fechando', segunda: seg, hoje, sexta: dow === 5 };
  return null;
}

// a chave do "já mostrei" desta pessoa e desta semana (neste navegador)
export const chaveDaSemana = (email, segunda) => 'mr_semana_fechada:' + String(email || '').trim().toLowerCase() + ':' + segunda;

// os dias zerados da semana, antes de hoje: as tarefas lidas da pessoa (prazo na semana), pela regra da sequência
export function diasZerados(tarefas, { pessoa, hoje } = {}) {
  if (!Array.isArray(tarefas)) return null;
  return diasComTarefa(tarefas, { pessoa, ate: hoje }).filter(x => x.zerado).length;
}

// o texto do recado: { texto, melhor } — melhor = a semana passou a anterior (a carinha pula); sem nada concluído, null
export function textoDaSemanaFechada(d) {
  if (!d || typeof d.semana !== 'number' || d.semana < 1) return null;
  const fechada = d.tipo === 'fechada';
  const n = d.semana, p = Math.max(0, Number(d.passada) || 0), z = Math.max(0, Number(d.zerados) || 0);
  const qual = fechada ? 'na anterior' : 'na passada';
  const comp = !p ? ''
    : n > p ? ', ' + (n - p) + ' a mais que ' + qual
    : n === p ? ', o mesmo tanto ' + (fechada ? 'da anterior' : 'da passada')
    : ' (' + qual + ', ' + p + ')';
  const zer = !z ? '' : (comp.startsWith(',') ? ', e zerou ' : ' e zerou ') + plural(z, 'dia', 'dias');
  let texto = (fechada ? 'Na semana passada você concluiu ' : 'Semana fechando: você concluiu ') + plural(n, 'tarefa', 'tarefas') + comp + zer + '.';
  if (typeof d.todos === 'number' && d.todos > n) texto += ' O escritório todo concluiu ' + d.todos + '.';
  if (!fechada && d.sexta) texto += ' Bom fim de semana!';
  return { texto, melhor: p > 0 && n > p };
}

// ---------- a leitura ----------
// As contagens (só o número, `head`): as da pessoa na semana e na de antes, e as do escritório na semana; e as tarefas da
// pessoa com prazo na semana, até ontem (os dias zerados). A semana que fecha (sexta a domingo) conta até agora; a fechada
// (segunda), a semana inteira. O instante da conclusão é comparado ao começo do dia de Brasília (inicioDoDia). As da
// pessoa que falham: null (nada aparece); o total do escritório e os dias zerados que falham só saem do texto.
export async function lerSemanaFechada(supabase, { email, pessoa, momento } = {}) {
  const em = String(email || '').trim().toLowerCase();
  if (!em || !momento || !momento.segunda || !momento.hoje) return null;
  const seg = momento.segunda, antes = somarDias(seg, -7), ate = momento.tipo === 'fechada' ? somarDias(seg, 7) : null;
  const ontem = somarDias(momento.hoje, -1);
  if (!antes || !ontem) return null;
  const conta = (de, fim, todos) => {
    let q = supabase.from('tarefas').select('id', { count: 'exact', head: true }).eq('status', 'concluida');
    q = todos ? q.ilike('concluida_por', EMAIL_DO_ESCRITORIO) : q.eq('concluida_por', em);
    q = q.gte('concluida_em', inicioDoDia(de));
    if (fim) q = q.lt('concluida_em', inicioDoDia(fim));
    return q;
  };
  const numero = async montar => { try { const r = await montar(); return r && !r.error && typeof r.count === 'number' ? r.count : null; } catch (e) { return null; } };
  const [semana, passada, todos, tarefas] = await Promise.all([
    numero(() => conta(seg, ate)), numero(() => conta(antes, seg)), numero(() => conta(seg, ate, true)),
    pessoa && ontem >= seg ? lerSequencia(supabase, { pessoa, hoje: ontem, desde: seg }).catch(() => null) : Promise.resolve(null)
  ]);
  if (semana == null || passada == null) return null;
  return { tipo: momento.tipo, segunda: seg, sexta: !!momento.sexta, semana, passada, todos, zerados: diasZerados(tarefas, { pessoa, hoje: momento.hoje }) };
}
