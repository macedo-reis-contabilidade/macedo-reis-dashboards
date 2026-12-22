// A Receita na ficha da empresa (assets/js/receita-ficha.js, 23/10/2026): o que a ponte da Receita consultou, em texto
// escapado, e nada quando ela ainda não consultou. Dados inventados. Rodar com: node tests/receita-ficha.test.mjs
import { htmlDaReceita, temDado, diaEmBrasilia, carregarReceita } from '../assets/js/receita-ficha.js';

let falhas = 0;
const chk = (nome, cond, extra) => { if (!cond) falhas++; console.log((cond ? '  ✓ ' : '  ✗ ') + nome + (!cond && extra !== undefined ? ' → ' + JSON.stringify(extra) : '')); };
const texto = h => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

console.log('Sem consulta:');
chk('sem dado nenhum, nada', htmlDaReceita(null) === '' && htmlDaReceita({ empresa: null, pgdas: [], mensagens: [] }) === '' && !temDado({}));

console.log('Com a consulta:');
const d = {
  empresa: { autorizacao: 'ativa', autorizacao_ate: '2027-03-31', autorizacao_em: '2026-10-21T02:30:00Z', pgdas_em: '2026-10-20T12:00:00Z',
    pendencias: [], situacao_fiscal_em: '2026-10-05' },
  pgdas: [{ competencia: '2026-08', transmitida_em: '2026-09-15T13:00:00Z', das_pago: true },
    { competencia: '2026-09', transmitida_em: null, das_pago: null, receita_mes: 1000.5, receita_12_meses: 120000 }],
  mensagens: [{ assunto: 'Aviso <b>importante</b> & "urgente"', enviada_em: '2026-10-20', origem: 'Município', lida: false }]
};
const h = htmlDaReceita(d), t = texto(h);
chk('a autorização com a data', t.includes('O escritório tem a autorização de acesso até 31/03/2027.'));
chk('sem a ponte dizer de quem é a procuração, a linha fica como era', !/procuração pro C/.test(t));
{
  const com = (via, extra = {}) => texto(htmlDaReceita({ ...d, empresa: { ...d.empresa, autorizacao_via: via, ...extra } }));
  chk('de quem é a procuração: a do CPF do Diego (a ponte consulta em nome dele) ou a do CNPJ do escritório',
    com('procurador').includes('até 31/03/2027. É a procuração pro CPF do Diego: a ponte consulta em nome dele.')
    && com('escritorio').includes('até 31/03/2027. É a procuração pro CNPJ do escritório.') && !/procuração pro C/.test(com('outra')), com('procurador'));
  chk('a vencida diz de quem era, e a sem procuração não diz nada', com('procurador', { autorizacao: 'vencida' }).includes('A autorização de acesso do escritório venceu. Era a procuração pro CPF do Diego. Peça ao cliente')
    && com('escritorio', { autorizacao: 'vencida' }).includes('venceu. Era a procuração pro CNPJ do escritório. Peça ao cliente')
    && !/procuração pro C/.test(com('procurador', { autorizacao: 'sem' })), com('procurador', { autorizacao: 'vencida' }));
}
chk('sem pendência, com o dia do relatório', t.includes('Sem pendência na Receita e na PGFN (relatório de 05/10/2026).'));
chk('o PGDAS do mais recente pro mais antigo; sem transmissão em destaque', t.indexOf('09/2026: sem transmissão') < t.indexOf('08/2026: transmitido em 15/09/2026 · DAS pago'), t);
chk('o faturamento com centavos, em reais', t.includes('Receita bruta de 09/2026: R$ 1.000,50 · nos 12 meses anteriores: R$ 120.000,00'));
chk('o assunto escapado (sem virar HTML)', h.includes('Aviso &lt;b&gt;importante&lt;/b&gt; &amp; &quot;urgente&quot;') && !h.includes('<b>importante'));
chk('de onde veio e se foi lida', t.includes('(Município) · não lida'));
chk('a última consulta é o dia em Brasília (21/10 02h30 em UTC = 20/10)', t.includes('a última vez em 20/10/2026'), t);
const sem = texto(htmlDaReceita({ empresa: { autorizacao: 'sem' }, pgdas: [], mensagens: [] }));
chk('sem autorização: o que fazer', sem.includes('A Receita recusou a consulta') && sem.includes('Minhas Autorizações de Acesso'));
const pend = texto(htmlDaReceita({ empresa: { pendencias: [{ orgao: 'PGFN', titulo: 'Inscrição <x>' }], situacao_fiscal_em: '2026-10-05' } }));
chk('uma pendência, com o órgão', pend.includes('1 pendência (relatório de 05/10/2026): PGFN, Inscrição &lt;x&gt;.'), pend);
{
  // o caminho pro caso de regularização (22/12/2026): só com pendência, e o endereço entra escapado
  const E = { pendencias: [{ orgao: 'Receita', titulo: 'Débito' }], situacao_fiscal_em: '2026-10-05' }, r = '../fiscal-regularizacao.html?cliente=c1';
  chk('com pendência, o link das Regularizações na empresa', htmlDaReceita({ empresa: E }, { regularizar: r }).includes(' <a href="' + r + '">Abrir nas Regularizações</a>'));
  chk('sem pendência, ou sem o endereço, sem o link', !htmlDaReceita({ empresa: { ...E, pendencias: [] } }, { regularizar: r }).includes('Regularizações') && !htmlDaReceita({ empresa: E }).includes('Regularizações'));
  chk('o endereço entra escapado', !htmlDaReceita({ empresa: E }, { regularizar: '"><img src=x>' }).includes('<img'));
}
chk('o dia em Brasília de um carimbo', diaEmBrasilia('2026-10-24T02:59:00Z') === '2026-10-23' && diaEmBrasilia(null) === null && diaEmBrasilia('x') === null);

console.log('O PDF do relatório de situação fiscal no Drive (09/11/2026):');
const URL_PDF = 'https://drive.google.com/file/d/ARQ_teste-0001/view';
const comPdf = (empresa) => htmlDaReceita({ empresa: { pendencias: [], situacao_fiscal_em: '2026-11-03', situacao_fiscal_pdf_em: '2026-11-03', situacao_fiscal_pdf_url: URL_PDF, ...empresa } });
let hp = comPdf({});
chk('o do mesmo dia das pendências: "Abrir o relatório (PDF)", numa aba nova, sem o opener',
  hp.includes('<a href="' + URL_PDF + '" target="_blank" rel="noopener noreferrer">Abrir o relatório (PDF)</a>') && texto(hp).includes('(relatório de 03/11/2026). Abrir o relatório (PDF)'), hp);
chk('o rodapé diz onde ele fica no Drive', texto(hp).includes('fica na pasta da empresa no Drive, em FISCAL › SITUAÇÃO FISCAL'));
hp = texto(comPdf({ situacao_fiscal_pdf_em: '2026-10-05' }));
chk('um PDF de antes do relatório lido: com o dia dele', hp.includes('(relatório de 03/11/2026). Abrir o relatório de 05/10/2026 (PDF)'), hp);
hp = texto(comPdf({ situacao_fiscal_em: '2026-10-05', pendencias: [{ orgao: 'Receita', titulo: 'Débito' }] }));
chk('um PDF mais novo, que a ponte não conseguiu ler: as pendências de antes e o aviso pra conferir no PDF',
  hp.includes('1 pendência (relatório de 05/10/2026): Receita, Débito. O relatório de 03/11/2026 a ponte não conseguiu ler: abra o PDF pra conferir as pendências.'), hp);
hp = texto(comPdf({ pendencias: null, situacao_fiscal_em: null }));
chk('nenhum relatório lido, mas o PDF no Drive: a linha da situação fiscal com o PDF', hp.includes('Situação fiscal O relatório de 03/11/2026 a ponte não conseguiu ler: abra o PDF pra conferir as pendências.'), hp);
const torto = comPdf({ situacao_fiscal_pdf_url: 'javascript:alert(1)' }) + comPdf({ situacao_fiscal_pdf_url: 'https://drive.google.com.exemplo.com/file/d/ARQ_teste-0001/view' })
  + comPdf({ situacao_fiscal_pdf_url: 'https://drive.google.com/file/d/ARQ"><img src=x>/view' });
chk('endereço que não é o de um arquivo do Drive não vira link (nem aparece)', !/<a /.test(torto) && !torto.includes('javascript') && !torto.includes('exemplo.com') && !torto.includes('<img'), torto);
chk('sem o PDF, a linha fica como era', texto(htmlDaReceita({ empresa: { pendencias: [], situacao_fiscal_em: '2026-11-03' } })).includes('(relatório de 03/11/2026). ')
  && !htmlDaReceita({ empresa: { pendencias: [], situacao_fiscal_em: '2026-11-03' } }).includes('<a '));

console.log('Quanto está em aberto, pela leitura do relatório (22/12/2026, receita_debitos):');
{
  const E = { pendencias: [{ orgao: 'Receita', titulo: 'Débito' }], situacao_fiscal_em: '2026-12-07' }, V = { relatorio_em: '2026-12-07', em_aberto: '3847.20', sem_valor: 3 }, r = '../fiscal-regularizacao.html?debitos=c1';
  const com = (debitos, empresa = E) => htmlDaReceita({ empresa, debitos }, { debitos: r }), tx = (...a) => texto(com(...a));
  chk('o valor, o que vem sem ele e o caminho, débito por débito', tx(V).includes('Em aberto R$ 3.847,20 em aberto na Receita Federal, com multa e juros, e 3 itens sem valor. Ver débito por débito')
    && com(V).includes('<a href="' + r + '">Ver débito por débito</a>'), tx(V));
  chk('um só item sem valor, no singular; e só com ele', tx({ ...V, sem_valor: 1 }).includes('e 1 item sem valor.') && tx({ ...V, em_aberto: 0, sem_valor: 2 }).includes('Em aberto 2 itens sem valor no relatório.'));
  chk('de outro relatório que o das pendências: com o dia dele', tx({ ...V, relatorio_em: '2026-11-03' }).includes('sem valor (relatório de 03/11/2026).') && !tx(V).includes('sem valor (relatório'), tx({ ...V, relatorio_em: '2026-11-03' }));
  chk('sem a leitura, ou sem nada em aberto, a linha não aparece (nunca "R$ 0,00")', !tx(null).includes('Em aberto') && !tx(undefined).includes('Em aberto') && !tx({ ...V, em_aberto: '0.00', sem_valor: 0 }).includes('Em aberto'));
  chk('sem o endereço, sem o link; e o endereço entra escapado', !htmlDaReceita({ empresa: E, debitos: V }).includes('Ver débito') && !htmlDaReceita({ empresa: E, debitos: V }, { debitos: '"><img src=x>' }).includes('<img'));
  // a leitura: o valor que falha não derruba a seção (e não vira zero)
  const banco = respostas => ({ from(t) { const q = {}; for (const m of ['select', 'eq', 'order', 'limit']) q[m] = () => q; q.maybeSingle = () => Promise.resolve(respostas[t] || { data: null, error: null }); q.then = (ok, nao) => Promise.resolve(respostas[t] || { data: [], error: null }).then(ok, nao); return q; } });
  const lida = await carregarReceita(banco({ receita_empresas: { data: E, error: null }, receita_debitos: { data: [V], error: null } }), 'c1');
  const semValor = await carregarReceita(banco({ receita_empresas: { data: E, error: null }, receita_debitos: { data: null, error: { message: 'x' } } }), 'c1');
  const semNada = await carregarReceita(banco({ receita_empresas: { data: null, error: { message: 'x' } } }), 'c1');
  chk('a leitura traz o valor; sem ele, a seção segue; sem a Receita, nada', lida.debitos === V && semValor.debitos === null && semValor.empresa === E && semNada === null, { lida, semValor, semNada });
}

console.log(falhas ? '\n' + falhas + ' falha(s).' : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
