// O que ainda é nosso quando a empresa vai pra outro escritório (assets/js/saida-da-empresa.js, 28/12/2026): o último mês, de
// que mês é cada tarefa, o que segue ligado com o que o clique faz, e desligar e desfazer pelas mesmas regras das telas. Dados
// inventados; sem rede: o cliente do Supabase é um dublê em memória. Rodar com: node tests/saida-da-empresa.test.mjs
import { ultimoMesNosso, somaMeses, mesDaObrigacao, mesDaRecorrente, aindaNossa, saidasDe, oQueFicouLigado, resumoDosItens, rotuloDoEncerrar, lerSaidas, lerEncerrar, encerrar, desfazerEncerrar } from '../assets/js/saida-da-empresa.js';
import { limparAcao, fazerSugestao, desfazerSugestao } from '../assets/js/sugestoes.js';

let falhas = 0;
const chk = (nome, cond, extra) => { if (!cond) falhas++; console.log((cond ? '  ✓ ' : '  ✗ ') + nome + (!cond && extra !== undefined ? ' → ' + JSON.stringify(extra) : '')); };
const TODO_MES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
const OBR = [
  { id: 'pgdas', nome: 'PGDAS', dia_prazo: 1, meses_vencimento: TODO_MES, competencia_offset_meses: 1, competencia_formato: 'MM/AAAA', ativo: true },
  { id: 'icms', nome: 'ICMS - ANTECIPAÇÃO', dia_prazo: 1, meses_vencimento: TODO_MES, competencia_offset_meses: 2, competencia_formato: 'MM/AAAA', ativo: true },
  { id: 'defis', nome: 'DEFIS', dia_prazo: 31, meses_vencimento: [3], competencia_offset_meses: 1, competencia_formato: 'AAAA', ativo: true },
  { id: 'irpj', nome: 'IRPJ E CSLL - TRIMESTRAL', dia_prazo: 20, meses_vencimento: [1, 4, 7, 10], competencia_offset_meses: 1, competencia_formato: 'MM/AAAA', ativo: true },
  { id: 'sit', nome: 'SITUAÇÃO FISCAL', dia_prazo: 6, meses_vencimento: [3, 7, 11], competencia_offset_meses: 0, competencia_formato: 'MM/AAAA', ativo: true },
  { id: 'recad', nome: 'RECADASTRAMENTO', dia_prazo: 30, meses_vencimento: [9], competencia_offset_meses: 0, competencia_formato: 'AAAA', ativo: true },
  { id: 'parc', nome: 'EMISSÃO DA GUIA DE PARCELAMENTO - SIMPLES', dia_prazo: 13, meses_vencimento: TODO_MES, competencia_offset_meses: 1, competencia_formato: 'MM/AAAA', ativo: true },
];
const o = id => OBR.find(x => x.id === id), MAPA = new Map(OBR.map(x => [x.id, x]));

console.log('O último mês e de que mês é cada tarefa:');
chk('o mês da saída; no dia 1º, o mês antes; sem data, nada', ultimoMesNosso('2026-12-31') === '2026-12' && ultimoMesNosso('2026-12-10') === '2026-12' && ultimoMesNosso('2027-01-01') === '2026-12' && ultimoMesNosso(null) === null && ultimoMesNosso('31/12/2026') === null);
chk('a virada do ano na soma dos meses', somaMeses('2026-12', 1) === '2027-01' && somaMeses('2027-01', -2) === '2026-11' && somaMeses('2026-05', 0) === '2026-05');
chk('a obrigação do mês é da competência dela', mesDaObrigacao(o('pgdas'), '2027-01') === '2026-12' && mesDaObrigacao(o('icms'), '2027-02') === '2026-12' && mesDaObrigacao(o('irpj'), '2027-01') === '2026-12');
chk('a declaração do ano vai até dezembro dele; a do próprio ano, o mês em que vence', mesDaObrigacao(o('defis'), '2027-03') === '2026-12' && mesDaObrigacao(o('recad'), '2026-09') === '2026-09' && mesDaObrigacao(o('sit'), '2026-11') === '2026-11');
chk('a guia do parcelamento é a parcela do próprio mês', mesDaObrigacao(o('parc'), '2027-01') === '2027-01');
const R = (titulo, extra = {}) => ({ id: titulo.slice(0, 5), titulo, periodicidade: 'mensal', ...extra });
chk('a recorrente do mês é do mês anterior; o adiantamento e a parcela, do próprio mês', mesDaRecorrente(R('FOLHA DE PAGAMENTO'), '2027-01') === '2026-12' && mesDaRecorrente(R('ADIANTAMENTO SALARIAL'), '2027-01') === '2027-01' && mesDaRecorrente(R('GUIAS IRPF'), '2027-01') === '2027-01');
chk('o 13º é do próprio ano; o informe de rendimentos, do anterior', mesDaRecorrente(R('13° SALÁRIO', { periodicidade: 'anual' }), '2026-11') === '2026-11' && mesDaRecorrente(R('INFORME DE RENDIMENTOS', { periodicidade: 'anual' }), '2027-02') === '2026-12');
chk('ainda é nossa até o mês da saída; sem a saída, sempre', aindaNossa('2026-12', '2026-12-31') && !aindaNossa('2027-01', '2026-12-31') && !aindaNossa('2026-12', '2026-11-30') && aindaNossa('2030-01', null));
const s = saidasDe({ carteira: [{ cliente_id: 'a', saida: '2026-12-31' }, { cliente_id: 'b', saida: '2026-12-21' }, { cliente_id: 'c', saida: null }], transicoes: [{ id: 't1', tipo: 'saida' }, { id: 't2', tipo: 'entrada' }], empresas: [{ transicao_id: 't1', cliente_id: 'a' }, { transicao_id: 't2', cliente_id: 'b' }, { transicao_id: 't1', cliente_id: 'c' }] });
chk('só quem tem a transição de saída e a data na Carteira (a que está fechando segue como era)', [...s].join() === 'a,2026-12-31', [...s]);

console.log('\nO que segue ligado, com a saída em 31/12 e aberta em 04/01:');
const V = (id, extra = {}) => ({ id: 'v-' + id, cliente_id: 'a', obrigacao_id: id, responsavel: 'Thalia', dia_prazo_override: null, ativo: true, ...extra });
const base = { saida: '2026-12-31', hoje: '2027-01-04', obrigacoes: MAPA };
let i = oQueFicouLigado({ ...base, vinculos: OBR.map(x => V(x.id)), tarefas: [] });
const it = c => i.find(x => x.chave === c);
chk('o PGDAS cria só o de janeiro (a competência de dezembro)', it('o:v-pgdas').criar.join() === '2027-01' && it('o:v-pgdas').sub === 'Antes, crio a de dezembro de 2026, que ainda é nossa', it('o:v-pgdas'));
chk('o ICMS com dois meses de prazo cria os dois', it('o:v-icms').criar.join() === '2027-01,2027-02' && it('o:v-icms').sub === 'Antes, crio a de novembro de 2026 e a de dezembro de 2026, que ainda são nossas', it('o:v-icms').sub);
chk('a DEFIS de 2026 ainda é nossa; a de 2027, não', it('o:v-defis').criar.join() === '2027-03' && it('o:v-defis').sub === 'Antes, crio a de 2026 (vence em março de 2027), que ainda é nossa', it('o:v-defis'));
chk('o trimestre que acabou em dezembro também', it('o:v-irpj').criar.join() === '2027-01');
chk('o parcelamento, a situação fiscal e o recadastramento não criam nada, e nada é dito', ['parc', 'sit', 'recad'].every(x => !it('o:v-' + x).criar.length && it('o:v-' + x).sub === ''), it('o:v-parc'));
chk('todas vêm marcadas', i.every(x => x.marcada));
i = oQueFicouLigado({ ...base, vinculos: [V('pgdas')], tarefas: [{ id: 't1', cliente_id: 'a', titulo: 'PGDAS', status: 'pendente', prazo: '2027-01-14', competencia: '2027-01', obrigacao_id: 'pgdas' }] });
chk('a que já está na agenda fica, e não nasce de novo', !it('o:v-pgdas').criar.length && it('o:v-pgdas').sub === 'A de 14/01/2027, que já está na agenda, fica' && i.length === 1, i);
i = oQueFicouLigado({ ...base, saida: '2026-11-30', vinculos: [V('pgdas'), V('icms'), V('defis')], tarefas: [
  { id: 't2', titulo: 'PGDAS', status: 'pendente', prazo: '2027-01-14', competencia: '2027-01', obrigacao_id: 'pgdas' }, { id: 't3', titulo: 'PGDAS', status: 'concluida', prazo: '2026-12-14', competencia: '2026-12', obrigacao_id: 'pgdas' }] });
chk('com a saída em 30/11: a de dezembro sai da agenda, o ICMS cria só o de janeiro e a DEFIS de 2026 já não é nossa',
  it('t:t2').tipo === 'tarefa' && it('t:t2').sub === 'Prazo 14/01/2027 · é de dezembro de 2026, depois da saída' && !it('t:t3') && it('o:v-icms').criar.join() === '2027-01' && !it('o:v-defis').criar.length, i.map(x => [x.chave, x.criar, x.sub]));
const REC = [R('FOLHA DE PAGAMENTO', { id: 'folha', setor: 'dp', ativo: true }), R('ADIANTAMENTO SALARIAL', { id: 'adi', setor: 'dp', ativo: true }), R('INFORME DE RENDIMENTOS', { id: 'inf', setor: 'dp', periodicidade: 'anual', mes_vencimento: 2, ativo: true }), R('PRÓ-LABORE', { id: 'velha', setor: 'dp', ativo: false })];
i = oQueFicouLigado({ ...base, recorrentes: REC, tarefas: [
  { id: 'f1', titulo: 'FOLHA DE PAGAMENTO', status: 'pendente', prazo: '2027-01-07', competencia: '2027-01', regra_id: 'folha' }, { id: 'a1', titulo: 'ADIANTAMENTO SALARIAL', status: 'pendente', prazo: '2027-01-15', competencia: '2027-01', regra_id: 'adi' },
  { id: 'p1', titulo: 'PRÓ-LABORE', status: 'pendente', prazo: '2027-02-10', competencia: '2027-02', regra_id: 'velha' }, { id: 'c1', titulo: 'Cobrável', status: 'pendente', prazo: '2027-02-10', competencia: '2027-02', regra_id: 'velha', faturavel: true }, { id: 'x1', titulo: 'Avulsa', status: 'pendente', prazo: '2027-03-01', competencia: null }] });
chk('a folha de dezembro, que se paga em janeiro, fica; o adiantamento de janeiro sai', it('r:folha').marcada && it('r:folha').sub === 'A de 07/01/2027, que já está na agenda, fica' && it('r:adi').marcada && !!it('t:a1') && !it('t:f1'), i.map(x => [x.chave, x.sub]));
chk('a recorrente cuja última ainda não nasceu vem desmarcada, com o porquê', !it('r:inf').marcada && it('r:inf').sub.startsWith('A de fevereiro de 2027 ainda é nossa'), it('r:inf'));
chk('a tarefa da recorrente já desligada também sai; a avulsa e a cobrável, nunca', !!it('t:p1') && !it('r:velha') && !it('t:x1') && !it('t:c1'));
i = oQueFicouLigado({ ...base, certificados: [{ id: 'k1', titular: 'EMPRESA DE TESTE', validade: '2027-05-10', acompanhar: true }, { id: 'k2', acompanhar: false }] });
chk('o certificado acompanhado', i.length === 1 && it('c:k1').sub === 'Vence em 10/05/2027. Os avisos de vencimento param', i);
i = oQueFicouLigado({ ...base, recorrentes: [R('FOLHA DE PAGAMENTO', { id: 'fim', setor: 'dp', ativo: true, data_fim: '2026-12-31' }), R('FOLHA DE PAGAMENTO', { id: 'adiante', setor: 'dp', ativo: true, data_fim: '2027-06-30' })], tarefas: [{ id: 'f9', titulo: 'FOLHA', status: 'pendente', prazo: '2027-01-07', competencia: '2027-01', regra_id: 'adiante' }] });
chk('a recorrente que já tem a data de fim passada não entra; a com ela à frente, sim', i.map(x => x.chave).join() === 'r:adiante', i.map(x => x.chave));
i = oQueFicouLigado({ ...base, cadastro: 'a' });
chk('a empresa que segue ativa no cadastro', i.length === 1 && it('k:a').titulo === 'Passar pra inativa no cadastro' && it('k:a').marcada, i);
chk('sem a data da saída, nada', oQueFicouLigado({ saida: null, hoje: '2027-01-04', vinculos: [V('pgdas')], obrigacoes: MAPA }).length === 0);

console.log('\nOs textos:');
const X = (tipo, criar = []) => ({ tipo, criar });
chk('o resumo da empresa', resumoDosItens([X('obrigacao'), X('obrigacao'), X('recorrente'), X('tarefa')]) === '2 obrigações, 1 tarefa recorrente e 1 tarefa pra tirar da agenda' && resumoDosItens([X('certificado')]) === '1 certificado' && resumoDosItens([X('obrigacao'), X('cadastro')]) === '1 obrigação e 1 cadastro ativo');
chk('o botão diz o que vai acontecer', rotuloDoEncerrar([X('obrigacao', ['2027-01']), X('obrigacao', ['2027-01', '2027-02']), X('tarefa')]) === 'Desligar as 2 obrigações, criar 3 tarefas e tirar 1 da agenda' && rotuloDoEncerrar([X('recorrente')]) === 'Desligar'
  && rotuloDoEncerrar([X('recorrente'), X('recorrente')]) === 'Desligar as 2 recorrentes' && rotuloDoEncerrar([X('certificado'), X('certificado')]) === 'Desligar os 2 avisos' && rotuloDoEncerrar([X('certificado'), X('recorrente')]) === 'Desligar os 2 itens'
  && rotuloDoEncerrar([X('tarefa'), X('tarefa')]) === 'Tirar 2 da agenda' && rotuloDoEncerrar([]) === 'Marque o que desligar', rotuloDoEncerrar([X('obrigacao', ['2027-01']), X('obrigacao', ['2027-01', '2027-02']), X('tarefa')]));
chk('só o cadastro: o botão diz isso', rotuloDoEncerrar([X('cadastro')]) === 'Passar pra inativa no cadastro' && rotuloDoEncerrar([X('cadastro'), X('cadastro')]) === 'Passar as 2 pra inativas no cadastro' && rotuloDoEncerrar([X('cadastro'), X('obrigacao')]) === 'Desligar os 2 itens');

// ---------- o banco de mentira ----------
function banco(t) {
  let seq = 0;
  const falha = {};
  const de = tabela => {
    const f = []; let op = 'select', carga = null, limite = Infinity;
    const val = (r, c) => r[c];
    const q = {
      select() { return q; }, insert(l) { op = 'insert'; carga = [].concat(l); return q; }, update(m) { op = 'update'; carga = m; return q; }, delete() { op = 'delete'; return q; },
      eq(c, v) { f.push(r => val(r, c) === v); return q; }, neq(c, v) { f.push(r => val(r, c) !== v); return q; }, in(c, l) { const s = new Set(l.map(String)); f.push(r => s.has(String(val(r, c)))); return q; },
      gte(c, v) { f.push(r => val(r, c) != null && val(r, c) >= v); return q; }, is(c, v) { f.push(r => (val(r, c) ?? null) === v); return q; }, not(c, _, v) { f.push(r => (val(r, c) ?? null) !== v); return q; }, limit(n) { limite = n; return q; }, order() { return q; },
      then(ok, ruim) { return Promise.resolve().then(rodar).then(ok, ruim); }
    };
    const rodar = () => {
      if (falha[tabela + ':' + op]) return { data: null, error: { message: 'Failed to fetch' } };
      const linhas = t[tabela] || (t[tabela] = []);
      if (op === 'insert') { const novas = carga.map(r => ({ id: 'n' + ++seq, ...r })); linhas.push(...novas); return { data: novas.map(r => ({ ...r })), error: null }; }
      const quais = linhas.filter(r => f.every(g => g(r)));
      if (op === 'update') quais.forEach(r => Object.assign(r, carga));
      if (op === 'delete') t[tabela] = linhas.filter(r => !quais.includes(r));
      return { data: quais.slice(0, limite).map(r => ({ ...r })), error: null };
    };
    return q;
  };
  // como o todasLinhas do sistema: de mil em mil, até o fim
  const todasLinhas = async montar => { const { data, error } = await montar(); return { data, error }; };
  return { from: de, todasLinhas, t, falha };
}
const semente = () => ({
  clientes: [{ id: 'a', nome_principal: 'PADARIA DE TESTE LTDA' }, { id: 'b', nome_principal: 'OFICINA DE TESTE LTDA' }, { id: 'v', nome_principal: 'VOLTOU LTDA' }],
  carteira_info: [{ cliente_id: 'a', saida: '2026-12-31' }, { cliente_id: 'b', saida: '2026-11-30' }, { cliente_id: 'v', saida: null }],
  transicoes: [{ id: 't1', tipo: 'saida' }], transicao_empresas: [{ transicao_id: 't1', cliente_id: 'a' }],
  obrigacoes_fiscais: OBR.map(x => ({ ...x })),
  cliente_obrigacoes: [V('pgdas'), V('sit'), { ...V('pgdas'), id: 'vb', cliente_id: 'b' }],
  tarefas_recorrentes: [{ id: 'folha', cliente_id: 'a', setor: 'dp', titulo: 'FOLHA DE PAGAMENTO', periodicidade: 'mensal', mes_vencimento: null, ativo: true }],
  tarefas: [{ id: 'tb', cliente_id: 'b', setor: 'fiscal', titulo: 'PGDAS', status: 'pendente', prazo: '2027-01-14', competencia: '2027-01', obrigacao_id: 'pgdas', regra_id: null, faturavel: false },
    { id: 'tf', cliente_id: 'a', setor: 'dp', titulo: 'FOLHA DE PAGAMENTO', status: 'pendente', prazo: '2027-01-07', competencia: '2027-01', obrigacao_id: null, regra_id: 'folha', faturavel: false }],
  certificados_digitais: [{ id: 'k1', cliente_id: 'a', titular: 'PADARIA DE TESTE', validade: '2027-05-10', acompanhar: true }], alvaras: [{ id: 'al', cliente_id: 'a' }], tarefa_historico: [],
  sugestoes_assistente: [{ id: 's1', situacao: 'aberta' }],
});
const ACAO = { tipo: 'encerrar', setores: ['fiscal'], clientes: [{ id: 'a', saida: '2026-12-31' }, { id: 'b' }, { id: 'v' }] };
const SUG = { id: 's1', acao: ACAO };

console.log('\nA ação que vem do banco:');
chk('os setores que existem e as empresas sem repetir', JSON.stringify(limparAcao({ tipo: 'encerrar', setores: ['fiscal', 'x', 'fiscal'], clientes: [{ id: 'a' }, { id: 'a' }, {}, { id: 'b' }] })) === '{"tipo":"encerrar","setores":["fiscal"],"clientes":[{"id":"a"},{"id":"b"}]}');
chk('sem setor ou sem empresa, nada', limparAcao({ tipo: 'encerrar', setores: [], clientes: [{ id: 'a' }] }) === null && limparAcao({ tipo: 'encerrar', setores: ['dp'], clientes: [] }) === null);

console.log('\nLer, desligar e desfazer:');
let sb = banco(semente());
const quem = await lerSaidas(sb);
chk('quem saiu, pro "Gerar rotinas do mês"', !quem.error && [...quem.saidas].join() === 'a,2026-12-31');
sb.falha['transicoes:select'] = true;
chk('a leitura que falha é dita, nunca "ninguém saiu"', !!(await lerSaidas(sb)).error);
sb = banco(semente());
let e = await lerEncerrar(sb, limparAcao(ACAO), '2027-01-04');
chk('empresa por empresa, a que saiu antes primeiro; a que voltou fica de fora', e.map(x => x.nome).join() === 'OFICINA DE TESTE LTDA,PADARIA DE TESTE LTDA', e.map(x => x.nome));
chk('o fiscal não vê a folha, o certificado nem o alvará', e.every(x => x.itens.every(y => y.tipo === 'obrigacao' || y.titulo.includes('PGDAS')) && !x.alvaras));
const dp = await lerEncerrar(sb, limparAcao({ ...ACAO, setores: ['dp', 'societario'] }), '2027-01-04');
chk('o DP e o societário veem os deles', dp.length === 1 && dp[0].itens.map(y => y.chave).join() === 'r:folha,c:k1' && dp[0].alvaras === 1, dp);
let r = await fazerSugestao(sb, SUG, { chaves: e.flatMap(x => x.itens.map(y => y.chave)) }, { email: 'fiscal@macedoereis.com.br', hoje: '2027-01-04' });
const novas = sb.t.tarefas.filter(t => /^n/.test(t.id));
chk('desliga as três, cria a de janeiro da que saiu em dezembro e tira da agenda a da outra', !r.erro && sb.t.cliente_obrigacoes.every(v => v.ativo === false) && novas.length === 1 && novas[0].cliente_id === 'a' && novas[0].competencia === '2027-01' && novas[0].competencia_fiscal === '12/2026'
  && sb.t.tarefas.find(t => t.id === 'tb').status === 'concluida', { r, novas });
chk('o texto e o histórico dizem o que foi feito', r.texto === '3 obrigações desligadas, 1 tarefa criada e 1 tirada da agenda.' && sb.t.tarefa_historico.some(h => h.tarefa_id === 'tb' && h.descricao.includes('saiu da carteira em 30/11/2026')), r.texto);
chk('a folha, o certificado e a sugestão', sb.t.tarefas_recorrentes[0].ativo === true && sb.t.certificados_digitais[0].acompanhar === true && sb.t.sugestoes_assistente[0].situacao === 'feita');
r = await desfazerSugestao(sb, { id: 's1', resultado: sb.t.sugestoes_assistente[0].resultado }, { email: 'fiscal@macedoereis.com.br' });
chk('o Desfazer volta tudo ao que era', !r.erro && sb.t.cliente_obrigacoes.every(v => v.ativo === true) && !sb.t.tarefas.some(t => /^n/.test(t.id)) && sb.t.tarefas.find(t => t.id === 'tb').status === 'pendente' && sb.t.sugestoes_assistente[0].situacao === 'aberta', r);
sb = banco(semente());
r = await fazerSugestao(sb, SUG, { chaves: ['o:v-pgdas'] }, { email: 'x@macedoereis.com.br', hoje: '2027-01-04' });
chk('só o marcado muda; o que ficou é lembrado', !r.erro && sb.t.cliente_obrigacoes.filter(v => !v.ativo).length === 1 && r.desmarcadas.length === 3 && sb.t.tarefas.find(t => t.id === 'tb').status === 'pendente', r);
sb = banco(semente()); sb.falha['cliente_obrigacoes:update'] = true;
r = await fazerSugestao(sb, SUG, { chaves: ['o:v-pgdas'] }, { hoje: '2027-01-04' });
chk('a obrigação que não desliga não deixa a tarefa nova pra trás', !!r.erro && !sb.t.tarefas.some(t => /^n/.test(t.id)) && sb.t.sugestoes_assistente[0].situacao === 'aberta', r);
// o cadastro (o setor comercial): passa pra inativa com a data da saída, pela regra do vigia, e o Desfazer devolve
sb = banco(semente()); sb.t.clientes.forEach(c => Object.assign(c, { status: 'ativo', data_fim_cliente: null })); sb.t.carteira_info.forEach(c => { c.entrada = '2025-01-01'; });
e = await lerEncerrar(sb, limparAcao({ ...ACAO, setores: ['comercial'] }), '2027-01-04');
r = await encerrar(sb, limparAcao({ ...ACAO, setores: ['comercial'] }), { chaves: e.flatMap(x => x.itens.map(y => y.chave)) }, { email: 'x@macedoereis.com.br', hoje: '2027-01-04' });
const cad = id => sb.t.clientes.find(c => c.id === id);
chk('as duas que saíram passam pra inativas, com a data da saída; a que voltou segue ativa', !r.erro && r.texto === '2 empresas inativas no cadastro.' && cad('a').status === 'inativo' && cad('a').data_fim_cliente === '2026-12-31' && cad('b').data_fim_cliente === '2026-11-30' && cad('v').status === 'ativo', { r, c: sb.t.clientes });
chk('de novo, já não há o que fazer', (await lerEncerrar(sb, limparAcao({ ...ACAO, setores: ['comercial'] }), '2027-01-04')).length === 0);
r = await desfazerEncerrar(sb, r.desfazer, { email: 'x@macedoereis.com.br' });
chk('desfeito, voltam a ativas, sem a data', !r.erro && ['a', 'b'].every(id => cad(id).status === 'ativo' && cad(id).data_fim_cliente === null), sb.t.clientes);
chk('nada marcado: diz, e nada muda', (await fazerSugestao(banco(semente()), SUG, { chaves: [] }, { hoje: '2027-01-04' })).erro === 'marque pelo menos um item.');

console.log('\n' + (falhas ? falhas + ' FALHA(S)' : 'Tudo certo.'));
process.exit(falhas ? 1 : 0);
