// A conferência do catálogo da Domínio com a escrita, na função ponte (supabase/functions/ponte/catalogo.js, 28/12/2026): quais
// empresas e meses a ponte lê, o pacote conferido campo a campo, o que vai pro banco e o servidor inteiro, com o banco de
// mentira. As empresas e as chaves são inventadas. Rodar com: node tests/ponte-catalogo.test.mjs
import { createHash } from 'node:crypto';
import { mesesFechados, mesesParaLer, validarPacoteCatalogo, catalogoParaGravar, LIMITES_CATALOGO, MESES_DO_CATALOGO, MESES_COM_NOTA_FORA, SEM_CATALOGO } from '../supabase/functions/ponte/catalogo.js';
import { dvDaChave } from '../supabase/functions/ponte/notas.js';
import { criarServidor } from '../supabase/functions/ponte/servidor.js';

let falhas = 0;
const chk = (nome, cond, extra) => { if (!cond) falhas++; console.log((cond ? '  ✓ ' : '  ✗ ') + nome + (!cond && extra !== undefined ? ' → ' + JSON.stringify(extra).slice(0, 900) : '')); };

const HOJE = '2026-12-28', AGORA = Date.parse('2026-12-28T07:20:00-03:00');
const PADARIA = '11222333000181', MERCADO = '44555666000101';
let seq = 100;
const chave = (cnpj, { mes = '2611', modelo = '65', numero = ++seq } = {}) => {
  const base = '43' + mes + cnpj + modelo + '001' + String(numero).padStart(9, '0') + '1' + '12345678';
  return base + dvDaChave(base);
};

console.log('1. Os meses fechados');
chk('em 28/12: novembro, outubro e setembro', mesesFechados(HOJE).join() === '2026-11,2026-10,2026-09', mesesFechados(HOJE));
chk('em 04/01: dezembro primeiro, virando o ano', mesesFechados('2027-01-04').join() === '2026-12,2026-11,2026-10');
chk('em 31/03: o mês passado é fevereiro (o dia 31 não pula o mês)', mesesFechados('2027-03-31', 1).join() === '2027-02');
chk('três pra todo mundo, seis pra quem ainda tem nota de fora', MESES_DO_CATALOGO === 3 && MESES_COM_NOTA_FORA === 6);

console.log('2. O que ler de cada empresa');
const base = (mudar = {}) => ({
  carteira: [{ cliente_id: 'a', entrada: '2024-01-01', saida: null }, { cliente_id: 'b', entrada: '2024-01-01', saida: null }],
  clientes: [{ id: 'a', documento: PADARIA, regime_tributario: 'Simples Nacional', tipo_pessoa: 'PJ' }, { id: 'b', documento: MERCADO, regime_tributario: 'Lucro Presumido', tipo_pessoa: 'PJ' }],
  dominio: [{ codigo: 907, cliente_id: 'a' }, { codigo: 901, cliente_id: 'a' }, { codigo: 902, cliente_id: 'b' }],
  lidos: [], hoje: HOJE, agora: AGORA, ...mudar });
const meses = (r, codigo) => { const e = r.find(x => x.codigo === codigo); return e ? e.meses.join() : null; };
{
  const r = mesesParaLer(base());
  chk('a primeira vez: os três meses de cada uma, pelo menor código, em ordem', JSON.stringify(r) === JSON.stringify([{ codigo: 901, meses: ['2026-11', '2026-10', '2026-09'] }, { codigo: 902, meses: ['2026-11', '2026-10', '2026-09'] }]), r);
  const ontem = '2026-12-27T07:20:00-03:00', velho = '2026-12-20T07:20:00-03:00';
  const lidos = [{ cliente_id: 'a', competencia: '2026-11', lido_em: ontem, fora: 0 }, { cliente_id: 'a', competencia: '2026-10', lido_em: ontem, fora: 0 }, { cliente_id: 'a', competencia: '2026-09', lido_em: velho, fora: 0 },
    { cliente_id: 'b', competencia: '2026-11', lido_em: ontem, fora: 0 }, { cliente_id: 'b', competencia: '2026-10', lido_em: ontem, fora: 0 }, { cliente_id: 'b', competencia: '2026-09', lido_em: ontem, fora: 0 }];
  const r2 = mesesParaLer(base({ lidos }));
  chk('o último mês fechado é lido todo dia; os outros, só o lido há mais de uma semana', meses(r2, 901) === '2026-11,2026-09' && meses(r2, 902) === '2026-11', r2);
  const r3 = mesesParaLer(base({ lidos: [...lidos.map(l => ({ ...l, lido_em: ontem, fora: l.cliente_id === 'b' && l.competencia === '2026-10' ? 2 : 0 })), { cliente_id: 'b', competencia: '2026-07', lido_em: ontem, fora: 1 }, { cliente_id: 'b', competencia: '2026-05', lido_em: ontem, fora: 9 }] }));
  chk('o mês com nota de fora é lido todo dia, até seis meses atrás; mais velho que isso, não', meses(r3, 902) === '2026-11,2026-10,2026-07' && meses(r3, 901) === '2026-11', r3);
  chk('a data da leitura que não se entende conta como velha', meses(mesesParaLer(base({ lidos: [{ cliente_id: 'a', competencia: '2026-10', lido_em: 'x', fora: 0 }] })), 901) === '2026-11,2026-10,2026-09');
}
{
  const so = (k, c = {}) => mesesParaLer(base({ carteira: [{ cliente_id: 'a', entrada: '2024-01-01', saida: null, ...k }], clientes: [{ ...base().clientes[0], ...c }] }));
  chk('quem entrou em novembro só tem novembro', meses(so({ entrada: '2026-11-05' }), 901) === '2026-11');
  chk('quem saiu em 30/11 ainda tem novembro pra apurar', meses(so({ saida: '2026-11-30' }), 901) === '2026-11,2026-10,2026-09');
  chk('quem saiu em outubro, só até outubro', meses(so({ saida: '2026-10-31' }), 901) === '2026-10,2026-09');
  chk('quem saiu antes da janela não vai', so({ saida: '2026-03-31' }).length === 0);
  chk('o MEI, a pessoa física e quem está sem regime ficam de fora', [{ regime_tributario: 'MEI' }, { tipo_pessoa: 'PF' }, { regime_tributario: null }].every(c => so({}, c).length === 0));
  chk('sem o código do Domínio, ou sem a entrada na carteira, também', mesesParaLer(base({ dominio: [] })).length === 0 && so({ entrada: null }).length === 0);
  chk('sem nada, nada', mesesParaLer({ hoje: HOJE, agora: AGORA }).length === 0);
}

console.log('3. O pacote conferido');
const N1 = chave(PADARIA), N2 = chave(PADARIA), N3 = chave(PADARIA, { modelo: '55' });
const BOM = () => ({ versao: 1, tipo: 'catalogo', rodada: { id: '9D0C5C56-1111-4A2B-9C3D-000000000009', inicio: '2026-12-28T07:15:00-03:00', maquina: 'PC-PONTE', ponte: '0.13.0', extra: 'some' },
  empresas: [{ codigo: 901, nome: 'NÃO DEVIA IR', meses: [
    { competencia: '2026-11', notas: 103, lancadas: 100, a_importar: 0, fora: [{ chave: N1, emissao: '2026-11-03', venda: true, valor: 99 }, { chave: N2.toLowerCase(), emissao: '2026-11-30', venda: null }, { chave: N3, emissao: '2026-11-04', venda: false }] },
    { competencia: '2026-10', notas: 40, lancadas: 0, a_importar: 40, fora: [] }] }] });
{
  const v = validarPacoteCatalogo(BOM(), HOJE), e = v.ok && v.pacote.empresas[0];
  chk('o pacote do contrato passa', v.ok && v.recusadas.length === 0, v);
  chk('só o que o contrato prevê (nem o nome, nem o valor da nota, nem o campo a mais da rodada)', e && !('nome' in e) && !('valor' in e.meses[0].fora[0]) && !('extra' in v.pacote.rodada));
  chk('a chave em maiúscula, a emissão e se é venda (nulo é "não sei")', e && e.meses[0].fora[1].chave === N2 && e.meses[0].fora[1].venda === null && e.meses[0].fora[2].venda === false && e.meses[0].fora[0].emissao === '2026-11-03');
  chk('o mês que ainda não foi importado vai só com a conta', e && e.meses[1].a_importar === 40 && e.meses[1].fora.length === 0);
}
const inteiro = (mudar, campo) => { const p = BOM(); mudar(p); const r = validarPacoteCatalogo(p, HOJE); return !r.ok && r.campo === campo; };
chk('o que é do pacote recusa tudo: a versão, o tipo, a rodada sem uuid, a hora sem o fuso, a lista', inteiro(p => { p.versao = 2; }, 'versao') && inteiro(p => { p.tipo = 'notas'; }, 'tipo') && inteiro(p => { p.rodada.id = 'x'; }, 'rodada.id')
  && inteiro(p => { p.rodada.inicio = '2026-12-28 07:15'; }, 'rodada.inicio') && inteiro(p => { p.empresas = {}; }, 'empresas') && inteiro(p => { p.empresas = Array(LIMITES_CATALOGO.empresas + 1).fill({}); }, 'empresas'));
const deFora = (mudar, campo) => { const p = BOM(); mudar(p.empresas[0].meses[0], p.empresas[0], p); const r = validarPacoteCatalogo(p, HOJE);
  return r.ok && r.recusadas.length === 1 && r.recusadas[0].campo === campo && r.recusadas[0].codigo === 901 && r.pacote.empresas.length === 1 && r.pacote.empresas[0].meses.map(m => m.competencia).join() === '2026-10'; };
const M = 'empresas[0].meses[0]';
chk('o mês fora do contrato fica de fora sozinho: a competência fora da janela', deFora(m => { m.competencia = '2026-12'; }, M + '.competencia') && deFora(m => { m.competencia = '2026-04'; }, M + '.competencia') && deFora(m => { m.competencia = '11/2026'; }, M + '.competencia'));
chk('  a conta que não fecha, o número negativo ou quebrado, a lista que não é lista', deFora(m => { m.notas = 104; }, M + '.notas') && deFora(m => { m.lancadas = -1; }, M + '.lancadas') && deFora(m => { m.a_importar = 1.5; }, M + '.a_importar') && deFora(m => { m.fora = null; }, M + '.fora'));
chk('  a chave com o dígito errado, a de outro modelo, a repetida', deFora(m => { m.fora[0].chave = N1.slice(0, 43) + ((+N1[43] + 1) % 10); }, M + '.fora[0].chave')
  && deFora(m => { m.fora[0].chave = chave(PADARIA, { modelo: '57' }); }, M + '.fora[0].chave') && deFora(m => { m.fora[1].chave = N1; }, M + '.fora[1].chave'));
chk('  a emissão de outro mês ou que não existe, e a venda que não é sim, não ou nulo', deFora(m => { m.fora[0].emissao = '2026-10-31'; }, M + '.fora[0].emissao') && deFora(m => { m.fora[0].emissao = '2026-11-31'; }, M + '.fora[0].emissao') && deFora(m => { m.fora[2].venda = 'sim'; }, M + '.fora[2].venda'));
chk('  notas demais na lista', deFora(m => { m.fora = Array.from({ length: LIMITES_CATALOGO.fora + 1 }, () => ({ chave: chave(PADARIA), emissao: '2026-11-05', venda: true })); m.notas = 100 + m.fora.length; }, M + '.fora'));
chk('  o mês repetido: fica o primeiro', (() => { const p = BOM(); p.empresas[0].meses[1] = { ...p.empresas[0].meses[0] }; const r = validarPacoteCatalogo(p, HOJE); return r.ok && r.pacote.empresas[0].meses.length === 1 && r.recusadas[0].campo === 'empresas[0].meses[1].competencia'; })());
{
  const p = BOM(); p.empresas.push({ codigo: 901, meses: [] }, 'x', { codigo: '902', meses: [] }, { codigo: 903, meses: Array(LIMITES_CATALOGO.meses + 1).fill({}) });
  const r = validarPacoteCatalogo(p, HOJE);
  chk('a empresa repetida, a que não é objeto, a sem código e a com meses demais ficam de fora, com o campo', r.ok && r.pacote.empresas.length === 1 && r.recusadas.map(x => x.campo).join() === 'empresas[1].codigo,empresas[2],empresas[3].codigo,empresas[4].meses', r);
  chk('na virada do mês, o pacote de ontem ainda vale (um mês de folga)', validarPacoteCatalogo({ ...BOM(), empresas: [{ codigo: 901, meses: [{ competencia: '2026-05', notas: 0, lancadas: 0, a_importar: 0, fora: [] }] }] }, HOJE).pacote.empresas.length === 1);
  const semMes = validarPacoteCatalogo({ ...BOM(), empresas: [{ codigo: 901, meses: [] }] }, HOJE);
  chk('a empresa sem mês nenhum não vai pra frente', semMes.ok && semMes.pacote.empresas.length === 0 && semMes.recusadas.length === 0);
}

console.log('4. O que vai pro banco');
{
  const p = BOM(); p.empresas.push({ codigo: 907, meses: [{ competencia: '2026-11', notas: 0, lancadas: 0, a_importar: 0, fora: [] }] }, { codigo: 999, meses: [{ competencia: '2026-11', notas: 0, lancadas: 0, a_importar: 0, fora: [] }] },
    { codigo: 902, meses: [{ competencia: '2026-11', notas: 1, lancadas: 0, a_importar: 0, fora: [{ chave: chave(PADARIA), emissao: '2026-11-09', venda: true }] }, { competencia: '2026-10', notas: 5, lancadas: 5, a_importar: 0, fora: [] }] });
  const v = validarPacoteCatalogo(p, HOJE), g = catalogoParaGravar(v.pacote, base());
  chk('cada empresa pelo cliente do código dela, com os meses', g.empresas.length === 2 && g.empresas[0].cliente_id === 'a' && g.empresas[0].meses.length === 2, g);
  chk('o outro código da mesma empresa e o código sem cadastro ficam de fora, com o porquê', g.recusadas.some(r => r.codigo === 907 && /outro código/.test(r.erro)) && g.recusadas.some(r => r.codigo === 999 && r.erro === SEM_CATALOGO), g.recusadas);
  chk('a nota de outro CNPJ tira o mês inteiro, e só ele', g.empresas[1].cliente_id === 'b' && g.empresas[1].meses.map(m => m.competencia).join() === '2026-10' && g.recusadas.some(r => r.codigo === 902 && r.campo === 'empresas[3] 2026-11'), g);
  const filial = catalogoParaGravar(validarPacoteCatalogo(BOM(), HOJE).pacote, base({ clientes: [{ id: 'a', documento: '11.222.333/0002-62' }] }));
  chk('a filial da mesma raiz vale (a escrita e o catálogo podem estar no código da matriz)', filial.empresas.length === 1);
}

console.log('5. O servidor');
const CHAVE = 'chave-da-ponte-de-teste-0123456789', H = createHash('sha256').update(CHAVE).digest('hex');
function banco(t, { rpc } = {}) {
  const db = { chamadas: [], lidas: [] };
  db.from = tabela => {
    const f = [];
    const api = { select() { return api; }, eq(c, x) { f.push(l => l[c] === x); return api; }, in(c, x) { f.push(l => x.includes(l[c])); return api; }, not(c) { f.push(l => l[c] != null); return api; }, order() { return api; }, limit() { return api; },
      async maybeSingle() { return { data: { valor: H }, error: null }; },
      then(ok, erro) { db.lidas.push(tabela); return Promise.resolve(t[tabela] === 'cai' ? { data: null, error: { message: 'caiu' } } : { data: (t[tabela] || []).filter(l => f.every(g => g(l))), error: null }).then(ok, erro); } };
    return api;
  };
  db.rpc = async (nome, args) => { db.chamadas.push([nome, args]); return rpc ? rpc(nome, args) : { data: { empresas: 1, meses: 2, fora: 3, novas: 3, sairam: 0 }, error: null }; };
  return db;
}
const tabelas = () => { const b = base(); return { carteira_info: b.carteira, clientes: b.clientes, dominio_empresas: b.dominio, dominio_catalogo_meses: [{ cliente_id: 'b', competencia: '2026-10', lido_em: '2026-12-27T07:20:00-03:00', fora: 0 }] }; };
const pedir = async (db, corpo, agora = AGORA) => { const r = await criarServidor({ criarDb: () => db, agora: () => agora })(new Request('https://x/ponte', { method: 'POST', headers: { 'x-chave': CHAVE }, body: JSON.stringify(corpo) })); return { status: r.status, corpo: await r.json() }; };
{
  let db = banco(tabelas()), r = await pedir(db, { versao: 1, tipo: 'catalogo', pedir: 'empresas' });
  chk('a lista: cada empresa com os meses a ler', r.status === 200 && JSON.stringify(r.corpo) === JSON.stringify({ empresas: [{ codigo: 901, meses: ['2026-11', '2026-10', '2026-09'] }, { codigo: 902, meses: ['2026-11', '2026-09'] }] }), r);
  r = await pedir(banco(tabelas()), { versao: 1, tipo: 'catalogo', pedir: 'empresas' }, Date.parse('2027-01-01T01:00:00-03:00'));
  chk('o dia é o de Brasília: em 01/01, dezembro já é o mês fechado', r.corpo.empresas[0].meses[0] === '2026-12', r.corpo);
  r = await pedir(banco({ ...tabelas(), dominio_catalogo_meses: 'cai' }), { versao: 1, tipo: 'catalogo', pedir: 'empresas' });
  chk('sem conseguir ler, 500 (a ponte tenta de novo), nunca uma lista pela metade', r.status === 500, r);
  db = banco(tabelas()); r = await pedir(db, BOM());
  chk('o pacote vai pro banco pela função dele, com a hora da rodada', r.status === 200 && db.chamadas.length === 1 && db.chamadas[0][0] === 'dominio_gravar_catalogo' && db.chamadas[0][1].p.visto === '2026-12-28T07:15:00-03:00'
    && db.chamadas[0][1].p.empresas[0].cliente_id === 'a' && db.chamadas[0][1].p.empresas[0].meses[0].fora.length === 3, db.chamadas);
  chk('a resposta diz os números do banco e quantas ficaram de fora', r.corpo.gravado === true && r.corpo.fora === 3 && r.corpo.novas === 3 && r.corpo.total_recusadas === 0, r.corpo);
  const p = BOM(); p.empresas[0].codigo = 999; db = banco(tabelas()); r = await pedir(db, p);
  chk('sem nenhuma empresa da lista, nada é gravado', r.status === 200 && db.chamadas.length === 0 && r.corpo.total_recusadas === 1 && r.corpo.recusadas[0].erro === SEM_CATALOGO, r);
  r = await pedir(banco(tabelas()), { ...BOM(), rodada: { id: 'x' } });
  chk('o pacote fora do contrato: 422, com o campo', r.status === 422 && /rodada\.id/.test(r.corpo.erro), r);
  r = await pedir(banco(tabelas(), { rpc: async () => ({ data: null, error: { message: 'tempo esgotado' } }) }), BOM());
  chk('o banco que não grava: 500, sem o detalhe', r.status === 500 && !/tempo/.test(r.corpo.erro), r);
}

console.log(falhas ? `\n${falhas} FALHA(S)` : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
