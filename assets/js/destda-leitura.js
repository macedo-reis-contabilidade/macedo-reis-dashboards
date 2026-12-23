// ============================================================
// MACEDO & REIS — A leitura do mês da Conferência SEDIF/DeSTDA (23/12/2026)
//
// Uma leitura só pra tela (fiscal-destda.html) e pra etiqueta da tarefa da SEDIF/DeSTDA na Agenda (destda-prova.js): quais
// empresas têm nota de entrada do mês na base, as notas de fora do RS com os itens, as marcadas sem notas, quem não comprou
// mercadoria pela Domínio e a lista das notas que a Domínio tem. Até aqui ela morava na tela. As regras (o que entra na conta, o
// DIFAL, o ICMS-ST, a situação da empresa) são de destda.js, puro, e quem chama passa o cliente do Supabase.
//
// Testes: tests/harness/destda.py (a tela) e tests/harness/agenda-prova-destda.py (a etiqueta).
// ============================================================
import { aplicarLista, chaveDaNota, conferirEmpresa, datasDaLista, faltamPorEmpresa, limitesDoMes, MERCADORIA_NA_DOMINIO, notaDeFora, saiuDoMes, semCompraNaDominio,
  semOperacao, situacaoDaEmpresa, viradaDoMes } from './destda.js';
import { normalizarDocumento } from './utils.js';

// a nota conta no mês em que entrou na empresa (26/11/2026, o caso da Thalia: a de 30/09 que entrou em 01/10 a Domínio
// apura em outubro): pela data de entrada, quando a nota tem (a da Domínio, pela ponte, ou a marcada na tela); sem ela, pela
// emissão. Duas leituras pra cada lista — a do mês pela entrada e a sem a entrada pela emissão.
export const COLS_NOTA = 'id, cliente_id, chave, tipo, status, emit_uf, emit_doc, emit_nome, dest_doc, data_emissao, numero, data_entrada, entrada_origem, entrada_por, entrada_em, emit_crt, valor_produtos, valor_frete';
export const COLS_ITEM = 'documento_id, n_item, ncm, cest, descricao, cfop, valor_total, icms_base, icms_aliquota, icms_valor, icms_st_base, icms_st_valor, icms_origem, csosn, desconto';
export const COLS_REGRA = 'id, nome, ncm, ufs, ativo, observacao, nomes_entram, nomes_fora';

const fatias = (lista, t) => { const out = []; for (let i = 0; i < lista.length; i += t) out.push(lista.slice(i, i + t)); return out; };

/** Os códigos do Domínio de cada empresa: Map(cliente_id → [código]); null quando a leitura falha. */
export async function lerCodigosDominio(supabase, ids) {
  const mapa = new Map();
  for (const f of fatias(ids, 60)) {
    const { data, error } = await supabase.todasLinhas(() => supabase.from('dominio_empresas').select('codigo, cliente_id').in('cliente_id', f).order('codigo'));
    if (error) return null;
    (data || []).forEach(d => { if (!mapa.has(d.cliente_id)) mapa.set(d.cliente_id, []); mapa.get(d.cliente_id).push(d.codigo); });
  }
  return mapa;
}

// o mês de cada empresa na Domínio (27/11/2026, as do Simples todas na conferência): as que ela diz que não compraram
// mercadoria no mês — as saídas do mês lá e as compras, o ativo e o uso e consumo, as outras entradas e as devoluções de
// venda zeradas (semCompraNaDominio) — e as que têm ICMS-ST nas saídas do mês (23/12/2026: a substituta declara o que reteve).
// { semCompra: Set(cliente_id), stNaSaida: Set(cliente_id) }; a leitura que falha devolve os vazios (a conferência segue como era)
export async function lerMesNaDominio(supabase, comp, codigos) {
  const semCompra = new Set(), stNaSaida = new Set(), nada = () => ({ semCompra: new Set(), stNaSaida: new Set() });
  if (!codigos || !codigos.size) return nada();
  const doCliente = new Map();
  codigos.forEach((cods, id) => cods.forEach(c => doCliente.set(c, id)));
  const linhas = new Map();
  const cols = 'codigo, competencia, notas_entrada, notas_saida, icms_st_saidas, ' + MERCADORIA_NA_DOMINIO.join(', ');
  for (const f of fatias([...doCliente.keys()], 150)) {
    const { data, error } = await supabase.todasLinhas(() => supabase.from('dominio_mensal').select(cols).eq('competencia', comp).in('codigo', f).order('codigo'));
    if (error) return nada();
    (data || []).forEach(l => { const id = doCliente.get(l.codigo); if (!linhas.has(id)) linhas.set(id, []); linhas.get(id).push(l); });
  }
  // a empresa com dois códigos e um sem a linha do mês: a Domínio não disse do outro, então não diz
  linhas.forEach((ls, id) => {
    if (ls.length === (codigos.get(id) || []).length && semCompraNaDominio(ls)) semCompra.add(id);
    if (ls.some(l => Number(l.icms_st_saidas) > 0)) stNaSaida.add(id);
  });
  return { semCompra, stNaSaida };
}

// a lista das NF-e de fora do RS que a Domínio tem (26/11/2026, o "vai" do Samuel; a ponte manda todo dia às 7h): as
// do mês pela data de entrada da Domínio, as datas das notas da base que ainda não têm a dela, as notas da base que só
// a lista põe neste mês (extras) e as que não estão na base (faltam). A leitura que falha não para a conferência: sem a
// lista, ela segue como era. lidas: as notas da base já lidas
export async function lerLista(supabase, ids, lim, lidas) {
  const vazio = erro => ({ erro, lista: [], datas: new Map(), extras: [], faltam: new Map(), visto: null });
  const ler = q => supabase.todasLinhas(() => q().order('cliente_id').order('chave'));
  const COLS = 'cliente_id, chave, entrada, visto_em';
  const lidaMes = await ler(() => supabase.from('nf_entradas_dominio').select(COLS).in('cliente_id', ids).is('saiu_em', null).gte('entrada', lim.de).lte('entrada', lim.ate));
  if (lidaMes.error) return vazio(true);
  const lista = lidaMes.data || [];
  const linhas = [...lista];
  // a data da Domínio das notas lidas que ainda não têm a dela (a do fim do mês anterior, a emitida neste mês)
  const semData = [...new Set(lidas.filter(d => !d.data_entrada && d.chave).map(d => d.chave))];
  for (const f of fatias(semData, 60)) {
    const r = await ler(() => supabase.from('nf_entradas_dominio').select(COLS).in('cliente_id', ids).is('saiu_em', null).in('chave', f));
    if (r.error) return vazio(true);
    linhas.push(...(r.data || []));
  }
  // as da lista que não foram lidas: estão na base (noutro mês, ou sem a data) ou faltam
  const lidasK = new Set(lidas.map(d => chaveDaNota(d.cliente_id, d.chave)));
  const naBase = new Set(lidasK), extras = [];
  for (const f of fatias([...new Set(lista.filter(l => !lidasK.has(chaveDaNota(l.cliente_id, l.chave))).map(l => l.chave))], 60)) {
    const r = await supabase.todasLinhas(() => supabase.from('nf_documentos').select(COLS_NOTA).in('cliente_id', ids).in('chave', f).order('id'));
    if (r.error) return vazio(true);
    (r.data || []).forEach(d => {
      naBase.add(chaveDaNota(d.cliente_id, d.chave));
      if (d.tipo === 'entrada' && d.emit_uf !== 'RS') extras.push(d);
    });
  }
  const visto = lista.reduce((m, l) => (l.visto_em && (!m || l.visto_em > m) ? l.visto_em : m), null);
  return { erro: false, lista, datas: datasDaLista(linhas), extras, faltam: faltamPorEmpresa(lista, naBase), visto };
}

/**
 * O mês da conferência: { mes: { comp, comNotas: Set(cliente_id), docs, itens: Map(id → itens), virada, sairam, marcadas: Map(cliente_id →
 * { marcado_por, marcado_em }), semMarcas, semCompra: Set(cliente_id), stNaSaida: Set(cliente_id), naDominio: Set(cliente_id), as ligadas a ela,
 * dominio: { erro, lista, faltam: Map(cliente_id → notas), visto } } },
 * ou { erro: 'notas' | 'itens' }, ou null quando o seguir() diz que não precisa mais (a tela trocou de mês no meio).
 * soConta: só o que decide a situação de cada empresa (a etiqueta da tarefa) — sem as emitidas no mês que entraram noutro, e a
 * leitura de quem tem nota de entrada só das empresas sem nenhuma de fora do RS.
 */
export async function lerMes(supabase, { comp, ids, codigos = null, seguir = () => true, soConta = false }) {
  const lim = limitesDoMes(comp), vir = viradaDoMes(comp), nada = Promise.resolve({ data: [], error: null });
  // a NFS-e tomada (08/12/2026, a ponte do Ambiente Nacional) não é compra de mercadoria: fica fora daqui
  const entradas = (c, quais = ids) => supabase.from('nf_documentos').select(c).in('cliente_id', quais).eq('tipo', 'entrada').neq('modelo', 'nfse');
  const deFora = () => entradas(COLS_NOTA).neq('emit_uf', 'RS');
  // quais têm nota de entrada do mês na base (só a venda importada não diz nada sobre as compras)
  const cobertura = quais => Promise.all([
    supabase.todasLinhas(() => entradas('cliente_id', quais).gte('data_entrada', lim.de).lte('data_entrada', lim.ate).order('id')),
    supabase.todasLinhas(() => entradas('cliente_id', quais).is('data_entrada', null).gte('data_emissao', lim.de).lte('data_emissao', lim.ate).order('id'))
  ]);
  const [cobertas, entraram, emitidasSemData, viraLidas, emitidas, marcas, { semCompra, stNaSaida }] = await Promise.all([
    soConta ? [] : cobertura(ids),
    // as de fora do RS do mês: as que entraram nele e as sem a data de entrada emitidas nele
    supabase.todasLinhas(() => deFora().gte('data_entrada', lim.de).lte('data_entrada', lim.ate).order('data_emissao').order('id')),
    supabase.todasLinhas(() => deFora().is('data_entrada', null).gte('data_emissao', lim.de).lte('data_emissao', lim.ate).order('data_emissao').order('id')),
    // as do fim do mês anterior sem a data de entrada (podem ter entrado neste mês) e as emitidas neste mês com ela (as
    // que entraram noutro mês saem da conta daqui)
    supabase.todasLinhas(() => deFora().is('data_entrada', null).gte('data_emissao', vir.de).lte('data_emissao', vir.ate).order('data_emissao').order('id')),
    soConta ? nada : supabase.todasLinhas(() => deFora().not('data_entrada', 'is', null).gte('data_emissao', lim.de).lte('data_emissao', lim.ate).order('data_emissao').order('id')),
    // as marcadas sem notas de entrada no mês (26/11/2026, pedido da Thalia)
    supabase.todasLinhas(() => supabase.from('destda_sem_notas').select('cliente_id, marcado_por, marcado_em').eq('competencia', comp).in('cliente_id', ids).order('cliente_id')),
    // o mês de cada uma na Domínio (27/11/2026): quem não comprou mercadoria no mês. A leitura que falha também não para: sem
    // ela, a que não tem nota fica em "Falta importar", como era
    lerMesNaDominio(supabase, comp, codigos)
  ]);
  if (!seguir()) return null;
  // as marcas que não se leem não param a conferência: sem elas, quem não tem nota fica em "Falta importar", sem o botão
  if ([...cobertas, entraram, emitidasSemData, viraLidas, emitidas].some(r => r.error)) return { erro: 'notas' };
  const porId = new Map();
  [...(entraram.data || []), ...(emitidasSemData.data || [])].forEach(d => porId.set(d.id, d));
  const vira = viraLidas.data || [], saem = emitidas.data || [];
  // a lista da Domínio (26/11/2026): a nota sem a data de entrada ganha a da lista, e as do mês se arrumam por ela
  const dominio = await lerLista(supabase, ids, lim, [...porId.values(), ...vira, ...saem]);
  if (!seguir()) return null;
  const ap = aplicarLista({ docs: [...porId.values()], vira, sairam: saem.filter(d => saiuDoMes(d, comp)), extras: dominio.extras }, dominio.datas, comp);
  const comNotas = new Set([...ap.entram]);
  if (soConta) {
    ap.docs.forEach(d => comNotas.add(d.cliente_id));
    const restam = ids.filter(id => !comNotas.has(id));
    if (restam.length) {
      const cob = await cobertura(restam);
      if (!seguir()) return null;
      if (cob.some(r => r.error)) return { erro: 'notas' };
      cobertas.push(...cob);
    }
  }
  cobertas.forEach(r => (r.data || []).forEach(d => comNotas.add(d.cliente_id)));
  const itens = new Map();
  for (const f of fatias([...new Set([...ap.docs, ...ap.vira, ...ap.sairam].map(d => d.id))], 150)) {
    const { data, error } = await supabase.todasLinhas(() => supabase.from('nf_itens').select(COLS_ITEM).in('documento_id', f).order('documento_id').order('n_item'));
    if (!seguir()) return null;
    if (error) return { erro: 'itens' };
    (data || []).forEach(i => { if (!itens.has(i.documento_id)) itens.set(i.documento_id, []); itens.get(i.documento_id).push(i); });
  }
  return { mes: { comp, comNotas, docs: ap.docs, itens, virada: { ...vir, docs: ap.vira }, sairam: ap.sairam,
    marcadas: new Map((marcas.data || []).map(m => [m.cliente_id, m])), semMarcas: !!marcas.error, semCompra, stNaSaida, naDominio: new Set(codigos ? codigos.keys() : []),
    dominio: { erro: dominio.erro, lista: dominio.lista, faltam: dominio.faltam, visto: dominio.visto } } };
}

/**
 * Cada empresa no mês lido, na ordem em que veio: { e, conf (conferirEmpresa), faltam, situacao (situacaoDaEmpresa), marca, semCompra, semOperacao (a do mês que
 * o RS dispensa: semOperacao de destda.js) }.
 * empresas: [{ id, documento, … }] · mes: o de lerMes · regras: destda_regras_st.
 */
export function linhasDaConferencia(empresas, mes, regras) {
  const porEmpresa = new Map();
  mes.docs.forEach(d => { if (!porEmpresa.has(d.cliente_id)) porEmpresa.set(d.cliente_id, []); porEmpresa.get(d.cliente_id).push(d); });
  // a lista da Domínio lida depois que o mês acabou: antes disso, a nota de fora ainda pode chegar
  const visto = mes.dominio.visto ? String(mes.dominio.visto).slice(0, 10) : '', lida = !mes.dominio.erro && visto > limitesDoMes(mes.comp).ate;
  return empresas.map(e => {
    const docs = porEmpresa.get(e.id) || [], doc = normalizarDocumento(e.documento), conf = conferirEmpresa(docs, mes.itens, regras, doc);
    const temNotas = mes.comNotas.has(e.id), faltam = mes.dominio.faltam.get(e.id) || [], semCompra = !temNotas && mes.semCompra.has(e.id);
    const situacao = situacaoDaEmpresa(conf, temNotas, mes.marcadas.has(e.id), faltam.length, semCompra);
    return { e, conf, faltam, situacao, marca: temNotas ? null : mes.marcadas.get(e.id) || null, semCompra,
      semOperacao: semOperacao({ situacao, deFora: docs.filter(d => notaDeFora(d, doc)).length, listaLida: lida && mes.naDominio.has(e.id), stNaSaida: mes.stNaSaida.has(e.id) }) };
  });
}
