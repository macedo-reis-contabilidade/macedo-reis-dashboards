// As guias dos parcelamentos do Simples e do MEI na função ponte (supabase/functions/ponte/parcelas.js, 19/12/2026): a
// família de cada obrigação, a lista que a ponte pede, o pacote conferido, os textos do andamento e as duas rotas, com um
// banco e um Google de mentira (o PDF na pasta da empresa em FISCAL › PARCELAMENTOS, o registro em guias_arquivadas e a
// linha no andamento da tarefa do mês). Dados inventados (CNPJ com o dígito verificador errado).
// Rodar com: node tests/ponte-parcelas.test.mjs
import { createHash } from 'node:crypto';
import { FAMILIAS, MODALIDADES, TIPOS_AVISO, LIMITES_GUIAS, AUTOR, SEM_OBRIGACAO, SEM_PASTA_GUIA, mesAntes, mesBr, competenciaDaGuia, brl,
  familiaDaObrigacao, empresasDosParcelamentos, nomeDaGuia, pastaParcelamentos, textoDaGuia, textoDoAviso, textoSemPasta, validarGuias } from '../supabase/functions/ponte/parcelas.js';
import { SEM_CADASTRO, SEM_DRIVE, DRIVE_FORA } from '../supabase/functions/ponte/relatorio.js';
import { criarServidor } from '../supabase/functions/ponte/servidor.js';

let falhas = 0;
const chk = (nome, cond, extra) => { if (!cond) falhas++; console.log((cond ? '  ✓ ' : '  ✗ ') + nome + (!cond && extra !== undefined ? ' → ' + JSON.stringify(extra) : '')); };

const OBR_SN = { id: 'obr-sn', nome: 'EMISSÃO DA GUIA DE PARCELAMENTO - SIMPLES NACIONAL' };
const OBR_MEI = { id: 'obr-mei', nome: 'EMISSÃO DA GUIA DE PARCELAMENTO - MEI' };
const OBR_ICMS = { id: 'obr-icms', nome: 'EMISSÃO DA GUIA DE PARCELAMENTO - ICMS' };
const OBR_ECAC = { id: 'obr-ecac', nome: 'EMISSÃO DA GUIA DE PARCELAMENTO - E-CAC' };
const OBR_PGFN = { id: 'obr-pgfn', nome: 'EMISSÃO DA GUIA DE PARCELAMENTO - PGFN/REGULARIZE' };

console.log('A família de cada obrigação e as contas:');
chk('a guia de parcelamento do Simples e a do MEI; a do ICMS, a do e-CAC e a da PGFN, não',
  familiaDaObrigacao(OBR_SN.nome) === 'simples' && familiaDaObrigacao(OBR_MEI.nome) === 'mei' && familiaDaObrigacao(OBR_ICMS.nome) === null
  && familiaDaObrigacao(OBR_ECAC.nome) === null && familiaDaObrigacao(OBR_PGFN.nome) === null
  && familiaDaObrigacao('PGDAS-D') === null && familiaDaObrigacao('DAS MEI') === null && familiaDaObrigacao(null) === null
  && familiaDaObrigacao('Emissão da guia de parcelamentos - simples nacional') === 'simples');
chk('as modalidades: quatro por família, a ordinária primeiro, cada uma com o nome',
  FAMILIAS.simples.modalidades.join() === 'PARCSN,PARCSN-ESP,PERTSN,RELPSN' && FAMILIAS.mei.modalidades.join() === 'PARCMEI,PARCMEI-ESP,PERTMEI,RELPMEI'
  && [...FAMILIAS.simples.modalidades, ...FAMILIAS.mei.modalidades].every(m => MODALIDADES[m]));
chk('o mês de antes, o mês na escrita da equipe e a competência do registro da guia',
  mesAntes('2026-01') === '2025-12' && mesAntes('2026-12', 36) === '2023-12' && mesAntes('x') === null
  && mesBr('2026-12') === '12/2026' && competenciaDaGuia('2026-12') === '12-2026' && competenciaDaGuia('12/2026') === null);
chk('o valor em reais, sem o espaço especial do toLocaleString', brl(53.8) === 'R$ 53,80' && brl(1234567.891) === 'R$ 1.234.567,89'
  && brl(0) === 'R$ 0,00' && brl(null) === null && brl('x') === null);

console.log('A lista que a ponte pede:');
{
  const hoje = '2026-12-21';
  const clientes = [
    { id: 'c1', documento: '11222333000100' }, { id: 'c2', documento: '22.333.444/0001-00' }, { id: 'c3', documento: '33444555000100' },
    { id: 'c4', documento: '12345678900' }, { id: 'c5', documento: '55666777000100' }, { id: 'c6', documento: '66777888000100' },
    { id: 'c7', documento: '77888999000100' }, { id: 'c8', documento: '11222333000100' }, { id: 'c9', documento: '99000111000100' }
  ];
  const carteira = [
    { cliente_id: 'c1', entrada: '2024-01-01', saida: null }, { cliente_id: 'c2', entrada: '2024-01-01', saida: '2026-12-31' },
    { cliente_id: 'c3', entrada: '2024-01-01', saida: '2026-11-30' }, { cliente_id: 'c4', entrada: '2024-01-01', saida: null },
    { cliente_id: 'c5', entrada: '2024-01-01', saida: null }, { cliente_id: 'c6', entrada: '2024-01-01', saida: null },
    { cliente_id: 'c7', entrada: null, saida: null }, { cliente_id: 'c8', entrada: '2024-01-01', saida: null }, { cliente_id: 'c9', entrada: '2024-01-01', saida: null }
  ];
  const vinculos = [
    { cliente_id: 'c1', obrigacao_id: 'obr-sn', ativo: true }, { cliente_id: 'c2', obrigacao_id: 'obr-mei', ativo: true },
    { cliente_id: 'c3', obrigacao_id: 'obr-sn', ativo: true }, { cliente_id: 'c4', obrigacao_id: 'obr-sn', ativo: true },
    { cliente_id: 'c5', obrigacao_id: 'obr-sn', ativo: true }, { cliente_id: 'c6', obrigacao_id: 'obr-sn', ativo: true },
    { cliente_id: 'c7', obrigacao_id: 'obr-sn', ativo: true }, { cliente_id: 'c8', obrigacao_id: 'obr-sn', ativo: true },
    { cliente_id: 'c9', obrigacao_id: 'obr-icms', ativo: true }, { cliente_id: 'c1', obrigacao_id: 'obr-mei', ativo: false }
  ];
  const tarefas = [
    { cliente_id: 'c5', obrigacao_id: 'obr-sn', status: 'concluida' },
    { cliente_id: 'c6', obrigacao_id: 'obr-sn', status: 'concluida' }, { cliente_id: 'c6', obrigacao_id: 'obr-sn', status: 'pendente' },
    { cliente_id: 'c1', obrigacao_id: 'obr-sn', status: 'pendente' }
  ];
  const lista = empresasDosParcelamentos({ obrigacoes: [OBR_SN, OBR_MEI, OBR_ICMS], vinculos, clientes, carteira, tarefas, hoje });
  chk('entra o vínculo ativo da empresa de hoje na carteira (a saída depois de hoje também), com CNPJ, a tarefa do mês aberta ou sem tarefa',
    JSON.stringify(lista) === JSON.stringify([{ documento: '11222333000100', familia: 'simples' }, { documento: '22333444000100', familia: 'mei' },
      { documento: '66777888000100', familia: 'simples' }]), lista);
  chk('fica de fora: quem saiu da carteira, o CPF, a tarefa do mês só concluída, o sem entrada, o vínculo desligado, a obrigação do ICMS e o CNPJ repetido',
    !lista.some(e => ['33444555000100', '12345678900', '55666777000100', '77888999000100', '99000111000100'].includes(e.documento))
    && lista.filter(e => e.documento === '11222333000100').length === 1);
  chk('nada de entrada: lista vazia', empresasDosParcelamentos({}).length === 0);
}

console.log('O pacote de uma empresa:');
const PDF = '%PDF-1.4\n1 0 obj << >> endobj\n%%EOF\n';
const b64 = s => Buffer.from(s, 'latin1').toString('base64');
const HOJE = '2026-12-21';
const BOA = (extra = {}) => ({ versao: 1, tipo: 'parcelamentos', documento: '11.222.333/0001-00', familia: 'simples', mes: '2026-12', ambiente: 'producao',
  guias: [{ modalidade: 'PARCSN', parcela: '2026-12', valor: 53.812, pdf: b64(PDF), extra: 'some' }],
  avisos: [{ tipo: 'em_atraso', modalidade: 'PARCSN', parcelas: ['2026-11', '2026-10', '2026-11'] }], ...extra });
{
  const v = validarGuias(BOA(), HOJE);
  const g = v.ok && v.pacote.guias[0];
  chk('o pacote do contrato passa: o CNPJ só com dígitos, o valor em centavos, o PDF em bytes, o que vem a mais fica de fora',
    v.ok && v.pacote.documento === '11222333000100' && g.valor === 53.81 && Buffer.from(g.bytes).toString('latin1') === PDF && !('extra' in g)
    && !('pdf' in g) && v.pacote.teste === false, v);
  chk('as parcelas do atraso sem repetir, em ordem', v.ok && v.pacote.avisos[0].parcelas.join() === '2026-10,2026-11', v.ok && v.pacote.avisos);
  const recusa = (mudar, campo) => { const p = BOA(); mudar(p); const r = validarGuias(p, HOJE); return !r.ok && (!campo || r.campo === campo) ? r : null; };
  chk('versão, tipo, CPF no lugar do CNPJ e família desconhecida: recusado',
    !!recusa(p => { p.versao = 2; }, 'versao') && !!recusa(p => { p.tipo = 'receita'; }, 'tipo') && !!recusa(p => { p.documento = '123.456.789-00'; }, 'documento')
    && !!recusa(p => { p.familia = 'pgfn'; }, 'familia') && !!recusa(p => { p.familia = 'constructor'; }, 'familia'));
  chk('o mês de hoje ou o anterior; outro, não', validarGuias(BOA({ mes: '2026-11', guias: [{ modalidade: 'PARCSN', parcela: '2026-11', pdf: b64(PDF) }] }), HOJE).ok
    && !!recusa(p => { p.mes = '2026-10'; }, 'mes') && !!recusa(p => { p.mes = '2027-01'; }, 'mes') && !!recusa(p => { p.mes = '12/2026'; }, 'mes')
    && validarGuias(BOA({ mes: '2025-12', guias: [{ modalidade: 'PARCSN', parcela: '2025-12', pdf: b64(PDF) }], avisos: [] }), '2026-01-02').ok);
  chk('a modalidade da outra família e a parcela depois do mês: recusado',
    !!recusa(p => { p.guias[0].modalidade = 'PARCMEI'; }, 'guias[0].modalidade') && !!recusa(p => { p.guias[0].parcela = '2027-01'; }, 'guias[0].parcela')
    && !!recusa(p => { p.guias[0].parcela = '2020-01'; }, 'guias[0].parcela') && !!recusa(p => { p.avisos[0].modalidade = 'RELPMEI'; }, 'avisos[0].modalidade'));
  chk('o que não é PDF, o base64 torto e o PDF grande demais: recusado',
    !!recusa(p => { p.guias[0].pdf = b64('<html>'); }, 'guias[0].pdf') && !!recusa(p => { p.guias[0].pdf = 'não é base64!'; }, 'guias[0].pdf')
    && !!recusa(p => { p.guias[0].pdf = b64('%PDF-' + 'x'.repeat(LIMITES_GUIAS.pdf)); }, 'guias[0].pdf'));
  chk('a mesma guia duas vezes, guias demais e nada pra fazer: recusado',
    !!recusa(p => { p.guias.push({ ...p.guias[0] }); }, 'guias[1]') && !!recusa(p => { p.guias = Array(5).fill(0).map((_, i) => ({ modalidade: 'PARCSN', parcela: '2026-0' + (i + 1), pdf: b64(PDF) })); }, 'guias')
    && !!recusa(p => { p.guias = []; p.avisos = []; }, 'guias'));
  chk('o aviso desconhecido e o atraso sem as parcelas: recusado', !!recusa(p => { p.avisos[0].tipo = 'outro'; }, 'avisos[0].tipo')
    && !!recusa(p => { delete p.avisos[0].parcelas; }, 'avisos[0].parcelas') && !!recusa(p => { p.avisos[0].parcelas = ['2027-01']; }, 'avisos[0].parcelas'));
  const so = validarGuias(BOA({ guias: [], avisos: [{ tipo: 'sem_parcelamento' }, { tipo: 'sem_parcelamento' }], teste: true }), HOJE);
  chk('só os avisos, o repetido uma vez só; o teste', so.ok && so.pacote.guias.length === 0 && so.pacote.avisos.length === 1 && so.pacote.teste === true, so);
  chk('valor vazio vira null; valor que não é dinheiro, recusado', validarGuias(BOA({ guias: [{ modalidade: 'PARCSN', parcela: '2026-12', valor: '', pdf: b64(PDF) }] }), HOJE).pacote.guias[0].valor === null
    && !!recusa(p => { p.guias[0].valor = -1; }, 'guias[0].valor'));
}

console.log('O nome, a pasta e os textos do andamento:');
{
  chk('o nome do arquivo: a modalidade e o mês, na ordem dos meses', nomeDaGuia('PARCSN', '2026-12') === 'Parcelamento do Simples Nacional - parcela 2026-12.pdf'
    && nomeDaGuia('PERTMEI', '2027-01') === 'Pert-MEI - parcela 2027-01.pdf');
  const F = (id, name) => ({ id: id.padEnd(12, '0'), name });
  chk('a pasta: PARCELAMENTOS, com ou sem maiúscula, a numerada e a das guias; a parecida, não',
    pastaParcelamentos([F('a', 'Parcelamentos')]).name === 'Parcelamentos' && pastaParcelamentos([F('a', '02 - PARCELAMENTOS')]).name === '02 - PARCELAMENTOS'
    && pastaParcelamentos([F('a', 'GUIAS DE PARCELAMENTO')]) !== null && pastaParcelamentos([F('a', 'PARCELAMENTOS ANTIGOS'), F('b', 'PGFN')]) === null
    && pastaParcelamentos([F('a', 'Parcelamento'), F('b', 'PARCELAMENTOS')]).name === 'PARCELAMENTOS' && pastaParcelamentos(null) === null);
  const link = 'https://drive.google.com/file/d/ARQ000000001/view';
  chk('a linha da guia: o mês, a modalidade, o valor e o link', textoDaGuia({ modalidade: 'PARCSN', parcela: '2026-12', valor: 53.81 }, link)
    === 'Guia da parcela de 12/2026 do Parcelamento do Simples Nacional (R$ 53,81) emitida pela ponte da Receita, no Drive da empresa: ' + link
    && textoDaGuia({ modalidade: 'PERTMEI', parcela: '2026-12', valor: null }, link).startsWith('Guia da parcela de 12/2026 do Pert-MEI emitida'));
  chk('a linha da guia que espera a pasta do Drive: o mês, a modalidade, o valor e o que fazer',
    textoSemPasta({ modalidade: 'PARCMEI', parcela: '2026-12', valor: 1234.5 }) === 'A ponte da Receita emitiu a guia da parcela de 12/2026 do '
      + 'Parcelamento do MEI (R$ 1.234,50), mas a empresa não tem a pasta do Drive no cadastro (ou a pasta não abre). Ponha o link da pasta '
      + 'na ficha da empresa: a ponte manda a guia de novo na próxima rodada.'
    && !/\(R\$/.test(textoSemPasta({ modalidade: 'PERTSN', parcela: '2026-12', valor: null })));
  const t = a => textoDoAviso(a, 'simples', '2026-12');
  chk('o atraso diz as parcelas, no singular e no plural', t({ tipo: 'em_atraso', modalidade: 'PARCSN', parcelas: ['2026-10', '2026-11'] })
    === 'Parcelas em atraso no Parcelamento do Simples Nacional, segundo a Receita: 10/2026 e 11/2026. A ponte emite só a guia do mês: as atrasadas, confira com o cliente.'
    && t({ tipo: 'em_atraso', modalidade: 'RELPSN', parcelas: ['2026-11'] }).startsWith('Parcela em atraso no Relp do Simples Nacional, segundo a Receita: 11/2026.'));
  chk('cada aviso com o seu texto, e o do MEI fala do MEI', TIPOS_AVISO.every(tipo => t({ tipo, modalidade: 'PARCSN', parcelas: ['2026-11'] }).length > 30)
    && /parcelamento do MEI ativo/.test(textoDoAviso({ tipo: 'sem_parcelamento' }, 'mei', '2026-12'))
    && /parcela de 12\/2026 pra emitir/.test(t({ tipo: 'sem_parcela_do_mes', modalidade: 'PARCSN' }))
    && /Obrigações fiscais/.test(t({ tipo: 'sem_parcelamento' })) && /procuração/.test(t({ tipo: 'sem_autorizacao' })));
}

// ---------------------------------------------------------------- as rotas, com o banco e o Google de mentira
const H = createHash('sha256').update('segredo').digest('hex');
const ENV = { GOOGLE_OAUTH_CLIENT_ID: 'id-teste', GOOGLE_OAUTH_CLIENT_SECRET: 'segredo-teste', GOOGLE_OAUTH_REFRESH_TOKEN: 'refresh-teste' };
const nada = async () => {};
const como = p => new RegExp('^' + String(p).replace(/[.*+?^${}()|[\]\\]/g, m => (m === '*' ? '.*' : '\\' + m)).replace(/%/g, '.*').replace(/_/g, '.') + '$', 'i');

function bancoFalso(t, { erroInsert = {} } = {}) {
  const db = { t, lidas: [], inseridos: [] };
  let seq = 0;
  db.from = tabela => {
    const f = [];
    let ordem = null, limite = null;
    const passa = l => f.every(([op, c, x]) => op === 'eq' ? l[c] === x : op === 'in' ? x.includes(l[c]) : como(x).test(String(l[c] ?? '')));
    const linhas = () => {
      let ls = (t[tabela] || []).filter(passa);
      if (ordem) ls = [...ls].sort((a, b) => String(a[ordem[0]] ?? '').localeCompare(String(b[ordem[0]] ?? '')) * (ordem[1] && ordem[1].ascending === false ? -1 : 1));
      return limite ? ls.slice(0, limite) : ls;
    };
    const api = {
      select() { return api; }, eq(c, x) { f.push(['eq', c, x]); return api; }, in(c, x) { f.push(['in', c, x]); return api; },
      ilike(c, x) { f.push(['ilike', c, x]); return api; }, order(c, o) { ordem = [c, o]; return api; }, limit(n) { limite = n; return api; },
      async maybeSingle() {
        if (tabela === 'configuracoes_escritorio') return { data: { valor: H }, error: null };
        return { data: linhas()[0] || null, error: null };
      },
      insert(rows) {
        if (erroInsert[tabela]) return Promise.resolve({ error: erroInsert[tabela] });
        const lista = (Array.isArray(rows) ? rows : [rows]).map(r => ({ id: 'novo-' + (++seq), created_at: '2026-12-21T09:00:00Z', ...r }));
        (t[tabela] = t[tabela] || []).push(...lista);
        db.inseridos.push({ tabela, linhas: lista });
        return Promise.resolve({ error: null });
      },
      then(ok, erro) { db.lidas.push([tabela, ...f]); return Promise.resolve({ data: linhas(), error: null }).then(ok, erro); }
    };
    return api;
  };
  return db;
}

// o Google de mentira: o token, os metadados, a lista das pastas e dos arquivos, criar pasta e subir arquivo
function googleFalso({ falhas: queda = {} } = {}) {
  const g = { itens: new Map(), pedidos: [], tokens: 0, subidos: [], criadas: [], seq: 0 };
  g.add = (id, name, pai, pasta = true) => { g.itens.set(id, { id, name, parents: pai ? [pai] : [], mimeType: pasta ? 'application/vnd.google-apps.folder' : 'application/pdf', trashed: false }); return id; };
  const json = (x, status = 200) => new Response(JSON.stringify(x), { status, headers: { 'Content-Type': 'application/json' } });
  g.fetch = async (url, init = {}) => {
    const u = new URL(url), metodo = init.method || 'GET';
    const tipo = u.host === 'oauth2.googleapis.com' ? 'token' : u.pathname.startsWith('/upload/') ? 'subir' : metodo === 'POST' ? 'criar' : /\/files\/[^/]+$/.test(u.pathname) ? 'meta' : 'listar';
    g.pedidos.push({ tipo, url });
    if (queda[tipo] && queda[tipo].length) return json({ error: 'x' }, queda[tipo].shift());
    if (tipo === 'token') { g.tokens++; return json({ access_token: 'tok-' + g.tokens, expires_in: 3600 }); }
    if ((init.headers || {}).Authorization !== 'Bearer tok-' + g.tokens) return json({ error: 'sem token' }, 401);
    if (tipo === 'meta') { const it = g.itens.get(u.pathname.split('/').pop()); return it ? json({ id: it.id, mimeType: it.mimeType, trashed: it.trashed }) : json({ error: 'nf' }, 404); }
    if (tipo === 'listar') {
      const q = u.searchParams.get('q'), pai = /^'([^']+)' in parents/.exec(q)[1], pastas = / mimeType = /.test(q);
      return json({ files: [...g.itens.values()].filter(i => i.parents.includes(pai) && !i.trashed && (i.mimeType === 'application/vnd.google-apps.folder') === pastas).map(i => ({ id: i.id, name: i.name })) });
    }
    if (tipo === 'criar') { const b = JSON.parse(init.body); const id = g.add('PASTA' + String(++g.seq).padStart(9, '0'), b.name, b.parents[0]); g.criadas.push(b.name); return json({ id }); }
    const meta = JSON.parse(/\r\n\r\n(\{[^\r]*\})\r\n/.exec(Buffer.from(init.body).toString('utf8'))[1]);
    const conteudo = Buffer.from(init.body).toString('latin1').split('Content-Type: application/pdf\r\n\r\n')[1].split('\r\n--')[0];
    const id = g.add('ARQ' + String(++g.seq).padStart(9, '0'), meta.name, meta.parents[0], false);
    g.subidos.push({ id, nome: meta.name, pai: meta.parents[0], conteudo });
    return json({ id });
  };
  return g;
}
const caminho = (g, id) => { const nomes = []; let it = g.itens.get(id); while (it) { nomes.unshift(it.name); it = g.itens.get(it.parents[0]); } return nomes.join(' › '); };
const pedir = async (db, g, corpo, { env = ENV, agora = '2026-12-21T09:00:00-03:00' } = {}) => {
  const atender = criarServidor({ criarDb: () => db, agora: () => Date.parse(agora), env: k => env[k], google: g.fetch, esperar: nada });
  const res = await atender(new Request('http://local/ponte', { method: 'POST', headers: { 'x-chave': 'segredo' }, body: JSON.stringify(corpo) }));
  return { status: res.status, corpo: await res.json() };
};
const tabelas = () => ({
  obrigacoes_fiscais: [OBR_SN, OBR_MEI, OBR_ICMS],
  cliente_obrigacoes: [
    { cliente_id: 'c1', obrigacao_id: 'obr-sn', ativo: true }, { cliente_id: 'c2', obrigacao_id: 'obr-mei', ativo: true },
    { cliente_id: 'c3', obrigacao_id: 'obr-sn', ativo: true }, { cliente_id: 'c4', obrigacao_id: 'obr-sn', ativo: true }
  ],
  clientes: [
    { id: 'c1', documento: '11222333000100', drive_folder_id: 'RAIZ00000001' }, { id: 'c2', documento: '22333444000100', drive_folder_id: 'RAIZ00000002' },
    { id: 'c3', documento: '33444555000100', drive_folder_id: null, drive_folder_url: null }, { id: 'c4', documento: '44555666000100', drive_folder_id: 'RAIZ00000001' },
    { id: 'c0', documento: '11222333000100', drive_folder_id: 'RAIZ00000009' }
  ],
  carteira_info: [{ cliente_id: 'c1', entrada: '2024-01-01', saida: null }, { cliente_id: 'c2', entrada: '2024-01-01', saida: null },
    { cliente_id: 'c3', entrada: '2024-01-01', saida: null }, { cliente_id: 'c4', entrada: '2024-01-01', saida: null }],
  tarefas: [
    { id: 't1', cliente_id: 'c1', obrigacao_id: 'obr-sn', competencia: '2026-12', status: 'pendente', created_at: '2026-12-01T10:35:00Z' },
    { id: 't0', cliente_id: 'c1', obrigacao_id: 'obr-sn', competencia: '2026-11', status: 'concluida', created_at: '2026-11-03T14:27:00Z' },
    { id: 't4', cliente_id: 'c4', obrigacao_id: 'obr-sn', competencia: '2026-12', status: 'concluida', created_at: '2026-12-01T10:35:00Z' }
  ],
  guias_arquivadas: [],
  tarefa_historico: []
});
const montarDrive = () => { const g = googleFalso(); g.add('RAIZ00000001', 'EMPRESA TESTE', null); g.add('FISC00000001', 'Setor Fiscal', 'RAIZ00000001'); g.add('RAIZ00000002', 'MEI TESTE', null); return g; };

console.log('A rota da lista:');
{
  const db = bancoFalso(tabelas());
  const r = await pedir(db, montarDrive(), { versao: 1, tipo: 'parcelamentos', pedir: 'empresas' });
  chk('o mês de Brasília e as empresas: a tarefa do mês aberta, sem tarefa e a do MEI; a concluída, não', r.status === 200 && r.corpo.mes === '2026-12'
    && JSON.stringify(r.corpo.empresas) === JSON.stringify([{ documento: '11222333000100', familia: 'simples' }, { documento: '22333444000100', familia: 'mei' },
      { documento: '33444555000100', familia: 'simples' }]), r);
  chk('as tarefas lidas são as do mês dessas obrigações', db.lidas.some(l => l[0] === 'tarefas' && l.some(x => x[0] === 'eq' && x[1] === 'competencia' && x[2] === '2026-12')));
  const vazio = await pedir(bancoFalso({ ...tabelas(), obrigacoes_fiscais: [OBR_ICMS] }), montarDrive(), { versao: 1, tipo: 'parcelamentos', pedir: 'empresas' });
  chk('sem a obrigação no cadastro: a lista vazia', vazio.status === 200 && vazio.corpo.empresas.length === 0 && vazio.corpo.mes === '2026-12', vazio);
  const virada = await pedir(bancoFalso(tabelas()), montarDrive(), { versao: 1, tipo: 'parcelamentos', pedir: 'empresas' }, { agora: '2027-01-01T01:00:00-03:00' });
  chk('o mês é o de Brasília (na virada, o de janeiro)', virada.corpo.mes === '2027-01', virada.corpo);
}

console.log('A rota da guia:');
{
  let t = tabelas(), db = bancoFalso(t), g = montarDrive();
  let r = await pedir(db, g, BOA());
  const sub = g.subidos[0];
  chk('o PDF vai pra pasta da empresa do vínculo, em FISCAL › PARCELAMENTOS (a SETOR FISCAL que existe, a PARCELAMENTOS criada)',
    r.status === 200 && r.corpo.gravado === true && r.corpo.tarefa === true && sub && caminho(g, sub.id) === 'EMPRESA TESTE › Setor Fiscal › PARCELAMENTOS › Parcelamento do Simples Nacional - parcela 2026-12.pdf'
    && sub.conteudo === PDF && g.criadas.join() === 'PARCELAMENTOS' && r.corpo.guias[0].novo === true, { r, c: sub && caminho(g, sub.id) });
  const reg = t.guias_arquivadas[0];
  chk('o registro da guia, como a tela Obrigações fiscais grava (a competência MM-AAAA, quem subiu)', t.guias_arquivadas.length === 1 && reg.cliente_id === 'c1'
    && reg.obrigacao_id === 'obr-sn' && reg.competencia === '12-2026' && reg.nome_arquivo === 'Parcelamento do Simples Nacional - parcela 2026-12.pdf'
    && reg.drive_file_id === sub.id && reg.drive_file_url === 'https://drive.google.com/file/d/' + sub.id + '/view' && reg.subido_por === AUTOR, t.guias_arquivadas);
  chk('o andamento da tarefa do mês (a aberta): o link e o atraso, pela ponte', t.tarefa_historico.length === 2 && t.tarefa_historico.every(h => h.tarefa_id === 't1' && h.autor === AUTOR)
    && t.tarefa_historico[0].descricao.endsWith(reg.drive_file_url) && /R\$ 53,81/.test(t.tarefa_historico[0].descricao)
    && /^Parcelas em atraso no Parcelamento do Simples Nacional, segundo a Receita: 10\/2026 e 11\/2026\./.test(t.tarefa_historico[1].descricao) && r.corpo.historico === 2, t.tarefa_historico);
  r = await pedir(db, g, BOA());
  chk('mandado de novo: acha o arquivo, não sobe outro, não registra de novo nem repete o andamento', r.status === 200 && r.corpo.guias[0].novo === false
    && g.subidos.length === 1 && g.criadas.length === 1 && t.guias_arquivadas.length === 1 && t.tarefa_historico.length === 2 && r.corpo.historico === 0, r);

  t = tabelas(); t.tarefas = t.tarefas.filter(x => x.id !== 't1'); db = bancoFalso(t); g = montarDrive();
  r = await pedir(db, g, BOA());
  chk('sem a tarefa do mês: a guia fica no Drive e registrada, e a resposta diz tarefa: false (a ponte manda de novo)', r.status === 200 && r.corpo.gravado === true
    && r.corpo.tarefa === false && g.subidos.length === 1 && t.guias_arquivadas.length === 1 && t.tarefa_historico.length === 0, r);
  t.tarefas.push({ id: 't9', cliente_id: 'c1', obrigacao_id: 'obr-sn', competencia: '2026-12', status: 'pendente', created_at: '2026-12-22T10:00:00Z' });
  r = await pedir(db, g, BOA());
  chk('a tarefa criada depois: no envio seguinte, o andamento entra, sem subir de novo', r.corpo.tarefa === true && r.corpo.historico === 2
    && g.subidos.length === 1 && t.guias_arquivadas.length === 1 && t.tarefa_historico.every(h => h.tarefa_id === 't9'), r);

  t = tabelas(); db = bancoFalso(t); g = montarDrive();
  r = await pedir(db, g, BOA({ guias: [], avisos: [{ tipo: 'sem_parcelamento' }] }));
  chk('só o aviso: a linha no andamento, sem Drive nem registro de guia', r.status === 200 && r.corpo.gravado === true && t.tarefa_historico.length === 1
    && /^A Receita não mostra parcelamento do Simples Nacional ativo/.test(t.tarefa_historico[0].descricao) && !g.pedidos.length && !t.guias_arquivadas.length, r);

  t = tabelas(); t.tarefas.push({ id: 't2', cliente_id: 'c2', obrigacao_id: 'obr-mei', competencia: '2026-12', status: 'pendente', created_at: '2026-12-01T10:35:00Z' });
  db = bancoFalso(t); g = montarDrive();
  r = await pedir(db, g, BOA({ documento: '22333444000100', familia: 'mei', guias: [{ modalidade: 'PARCMEI', parcela: '2026-12', valor: 30, pdf: b64(PDF) }, { modalidade: 'PERTMEI', parcela: '2026-12', valor: 12.5, pdf: b64(PDF) }], avisos: [] }));
  chk('o MEI com duas modalidades: sem a pasta FISCAL, cria as duas; os dois PDFs, os dois registros, as duas linhas', r.status === 200 && g.criadas.join() === 'FISCAL,PARCELAMENTOS'
    && g.subidos.length === 2 && caminho(g, g.subidos[1].id) === 'MEI TESTE › FISCAL › PARCELAMENTOS › Pert-MEI - parcela 2026-12.pdf'
    && t.guias_arquivadas.length === 2 && t.guias_arquivadas.every(x => x.obrigacao_id === 'obr-mei') && t.tarefa_historico.length === 2, { r, criadas: g.criadas });

  t = tabelas(); db = bancoFalso(t); g = montarDrive();
  r = await pedir(db, g, BOA({ teste: true }));
  chk('com teste: true, só diz o que faria: nada criado, nada subido, nada no banco', r.status === 200 && r.corpo.teste === true && r.corpo.gravado === false
    && r.corpo.fiscal === 'Setor Fiscal' && r.corpo.parcelamentos === null && r.corpo.cria.join() === 'PARCELAMENTOS' && r.corpo.tarefa === true
    && r.corpo.guias[0].arquivo === 'subiria' && !g.criadas.length && !g.subidos.length && !t.guias_arquivadas.length && !t.tarefa_historico.length, r);

  t = tabelas(); g = montarDrive();
  r = await pedir(bancoFalso(t), g, BOA({ documento: '33444555000100' }));
  chk('sem a pasta no cadastro e sem a tarefa do mês: 200, nada gravado, com o porquê (a ponte manda de novo depois)', r.status === 200
    && r.corpo.gravado === false && r.corpo.motivo === SEM_PASTA_GUIA && r.corpo.tarefa === false && r.corpo.historico === 0
    && !g.pedidos.length && !t.guias_arquivadas.length && !t.tarefa_historico.length, r);
  t = tabelas(); t.tarefas.push({ id: 't3', cliente_id: 'c3', obrigacao_id: 'obr-sn', competencia: '2026-12', status: 'pendente', created_at: '2026-12-01T10:35:00Z' });
  db = bancoFalso(t); g = montarDrive();
  r = await pedir(db, g, BOA({ documento: '33444555000100' }));
  chk('sem a pasta, com a tarefa do mês: o andamento diz que a guia espera a pasta, e o atraso; nada no Drive nem registrado',
    r.status === 200 && r.corpo.gravado === false && r.corpo.motivo === SEM_PASTA_GUIA && r.corpo.tarefa === true && r.corpo.historico === 2
    && t.tarefa_historico.length === 2 && t.tarefa_historico.every(h => h.tarefa_id === 't3' && h.autor === AUTOR)
    && t.tarefa_historico[0].descricao === textoSemPasta({ modalidade: 'PARCSN', parcela: '2026-12', valor: 53.81 })
    && /^Parcelas em atraso no Parcelamento do Simples Nacional/.test(t.tarefa_historico[1].descricao)
    && !g.pedidos.length && !t.guias_arquivadas.length, { r, h: t.tarefa_historico });
  r = await pedir(db, g, BOA({ documento: '33444555000100' }));
  chk('  mandado de novo no dia seguinte (ainda sem a pasta): o andamento não repete', r.status === 200 && r.corpo.gravado === false
    && r.corpo.historico === 0 && t.tarefa_historico.length === 2, r);
  t.clientes = t.clientes.map(c => c.id === 'c3' ? { ...c, drive_folder_id: 'RAIZ00000002' } : c);
  r = await pedir(db, g, BOA({ documento: '33444555000100' }));
  chk('  com a pasta posta na ficha: a guia sobe, é registrada, e o link entra no andamento (o atraso, não de novo)', r.status === 200
    && r.corpo.gravado === true && r.corpo.historico === 1 && g.subidos.length === 1 && t.guias_arquivadas.length === 1 && t.tarefa_historico.length === 3
    && t.tarefa_historico[2].descricao.endsWith(t.guias_arquivadas[0].drive_file_url), { r, h: t.tarefa_historico });
  r = await pedir(bancoFalso(tabelas()), montarDrive(), BOA({ documento: '33444555000100', teste: true }));
  chk('sem a pasta, com teste: true: só diz o porquê, sem escrever no andamento', r.status === 200 && r.corpo.teste === true && r.corpo.gravado === false
    && r.corpo.motivo === SEM_PASTA_GUIA && r.corpo.historico === undefined, r);
  r = await pedir(bancoFalso(tabelas()), montarDrive(), BOA({ documento: '99888777000100' }));
  chk('a empresa fora do cadastro: 422', r.status === 422 && r.corpo.erro === SEM_CADASTRO, r);
  r = await pedir(bancoFalso({ ...tabelas(), obrigacoes_fiscais: [OBR_MEI] }), montarDrive(), BOA());
  chk('a obrigação da família fora do cadastro: 422', r.status === 422 && r.corpo.erro === SEM_OBRIGACAO, r);
  g = montarDrive(); t = tabelas();
  r = await pedir(bancoFalso(t), g, BOA({ ambiente: 'demonstracao' }));
  chk('do ambiente de demonstração: 200, nada no Drive nem no banco', r.status === 200 && r.corpo.gravado === false && !g.pedidos.length && !t.guias_arquivadas.length, r);
  r = await pedir(bancoFalso(tabelas()), montarDrive(), BOA(), { env: {} });
  chk('sem os segredos do Google: 503 (a ponte manda de novo)', r.status === 503 && r.corpo.erro === SEM_DRIVE, r);
  g = googleFalso({ falhas: { meta: [503, 503, 503] } }); g.add('RAIZ00000001', 'EMPRESA', null);
  r = await pedir(bancoFalso(tabelas()), g, BOA());
  chk('o Drive fora: 502', r.status === 502 && r.corpo.erro === DRIVE_FORA, r);
  g = montarDrive(); t = tabelas();
  r = await pedir(bancoFalso(t, { erroInsert: { tarefa_historico: { message: 'caiu' } } }), g, BOA());
  chk('o banco falhou depois de subir: 500 (a ponte manda de novo e acha o arquivo)', r.status === 500 && g.subidos.length === 1, r);
  r = await pedir(bancoFalso(tabelas()), montarDrive(), BOA({ guias: [{ modalidade: 'PARCSN', parcela: '2026-12', pdf: b64('nada') }] }));
  chk('o pacote fora do contrato: 422 com o campo', r.status === 422 && /\(guias\[0\]\.pdf\)/.test(r.corpo.erro), r);
  t = tabelas(); t.clientes = t.clientes.filter(c => c.id !== 'c1');
  g = montarDrive(); g.add('RAIZ00000009', 'OUTRA COM O MESMO CNPJ', null);
  r = await pedir(bancoFalso(t), g, BOA({ avisos: [] }));
  chk('o CNPJ sem o vínculo da obrigação: a empresa de menor id (a guia vai, sem tarefa)', r.status === 200 && r.corpo.tarefa === false && g.subidos.length === 1
    && caminho(g, g.subidos[0].id).startsWith('OUTRA COM O MESMO CNPJ › FISCAL › PARCELAMENTOS'), r);
}

console.log(falhas ? '\n' + falhas + ' falha(s).' : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
