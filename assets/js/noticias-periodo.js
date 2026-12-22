// ============================================================
// As notícias da página, sem corte (22/12/2026)
// O banco entrega no máximo mil linhas por leitura, e o lerNoticias de noticias.js (a aba do balão, o recado da carinha, o
// Seu dia da Agenda) lê de uma vez só. Na página isso cortava calado: em dezembro de 2026, os "Últimos 90 dias" iam só até
// 18/11, as descartadas dos 30 dias, até a metade, e o link do aviso de prazo do vigia (noticias.html?n=) dizia "não está
// mais no feed" pra notícia que estava. A página lê por aqui:
//   lerPeriodo  o período inteiro, de mil em mil, no mesmo formato do lerNoticias
//   lerUma      a do link, pelo id, de qualquer data: a principal do grupo dela, com as outras em .tambem
// Só leitura. Mora à parte porque o noticias.js vai junto na função assistente, num commit fixado.
// ============================================================
import { agrupar, ordenar, JANELA_DIAS } from './noticias.js';

const CAMPOS = 'id, fonte_id, url, titulo, publicada_em, coletada_em, triada_em, situacao, relevancia, setores, resumo, por_que, acao, clientes, grupo, prazo, prazo_o_que';
const comFonte = (linhas, fontes) => { const porId = new Map((fontes || []).map(f => [f.id, f])); return (linhas || []).map(n => ({ ...n, fonte: porId.get(n.fonte_id) || null })); };

// o período inteiro (e, com descartadas, as que a IA descartou, pra conferir) → { noticias, fontes, ultimaColeta }; a leitura
// que falha rejeita, e a tela avisa
export async function lerPeriodo(supabase, { dias = JANELA_DIAS, descartadas = false } = {}) {
  const desde = new Date(Date.now() - dias * 864e5).toISOString();
  const [r1, r2] = await Promise.all([
    supabase.todasLinhas(() => {
      const q = supabase.from('noticias').select(CAMPOS).gte('coletada_em', desde);
      return (descartadas ? q.in('situacao', ['triada', 'descartada']) : q.eq('situacao', 'triada')).order('coletada_em', { ascending: false }).order('id');
    }),
    supabase.from('noticias_fontes').select('id, nome, tipo, site, url, ativo, ultima_coleta, ultimo_ok, ultimo_erro, itens_ultima'),
  ]);
  if (r1.error) throw r1.error;
  const fontes = (r2.data || []).sort((a, b) => String(a.nome).localeCompare(String(b.nome), 'pt-BR'));
  const todas = comFonte(r1.data, fontes);
  // a descartada não entra no grupo de uma triada (e vice-versa), como no lerNoticias
  const triadas = agrupar(todas.filter(n => n.situacao === 'triada'));
  const fora = todas.filter(n => n.situacao === 'descartada').map(n => ({ ...n, tambem: [] }));
  return { noticias: ordenar([...triadas, ...fora]), fontes, ultimaColeta: fontes.reduce((m, f) => (f.ultima_coleta && f.ultima_coleta > m ? f.ultima_coleta : m), '') || null };
}

// a notícia do link, de qualquer data. A repetida leva à principal do grupo (a corrente vai até a raiz, como no agrupar).
// Null = não está no feed (o id que não existe, o que não é um id, a que a IA ainda não leu); a leitura que falha rejeita
export async function lerUma(supabase, id, fontes = []) {
  const ler = async q => { const { data, error } = await q; if (error) throw error; return data || []; };
  const pelaChave = async x => (await ler(supabase.from('noticias').select(CAMPOS).eq('id', x)))[0] || null;
  let n;
  try { n = await pelaChave(id); } catch (e) { if (e && e.code === '22P02') return null; throw e; }
  if (!n || (n.situacao !== 'triada' && n.situacao !== 'descartada')) return null;
  if (n.situacao === 'descartada') return { ...comFonte([n], fontes)[0], tambem: [] };
  const linhas = [n];
  for (let i = 0; n.grupo && n.grupo !== n.id && i < 6; i++) {
    const acima = await pelaChave(n.grupo);
    if (!acima || acima.situacao !== 'triada') break;
    n = acima; linhas.push(n);
  }
  linhas.push(...await ler(supabase.from('noticias').select(CAMPOS).eq('grupo', n.id).eq('situacao', 'triada').order('publicada_em').order('id')));
  const semRepetir = [...new Map(linhas.map(x => [x.id, x])).values()];
  return agrupar(comFonte(semRepetir, fontes)).find(x => x.id === n.id) || null;
}
