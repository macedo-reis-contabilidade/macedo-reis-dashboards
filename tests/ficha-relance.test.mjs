// A empresa num relance (assets/js/ficha-relance.js, 20/12/2026): os chips do alto da ficha da empresa — as tarefas, o
// vigia, a carteira, o certificado digital, os alvarás, a Receita, a contabilidade e a transição —, a ordem (o vermelho,
// o amarelo, a informação), o verde só com tudo lido e nada vencendo, o desenho escapado e a leitura do banco, com a fonte
// que falha dita (nunca "nada").
// Rodar com: node tests/ficha-relance.test.mjs
import {
  chipsDasTarefas, chipsDoVigia, chipsDaCarteira, chipsDosCertificados, chipsDosAlvaras, chipsDaReceita, chipsDaContabilidade,
  chipsDasTransicoes, chipsDoRelance, htmlDoRelance, lerRelance, nomeDoAlvara, mesAno, diasEntre, somarDias, NOMES_DAS_FONTES,
  faltasNoCadastro, chipsDoCadastro, chipsDasCompras, chipsDeFora, contarTarefas, chipsDosBoletos
} from '../assets/js/ficha-relance.js';

let falhas = 0;
const chk = (nome, cond, extra) => { if (!cond) falhas++; console.log((cond ? '  ✓ ' : '  ✗ ') + nome + (!cond && extra !== undefined ? ' → ' + extra : '')); };
const igual = (nome, obtido, esperado) => chk(nome, JSON.stringify(obtido) === JSON.stringify(esperado), JSON.stringify(obtido) + ' (esperado ' + JSON.stringify(esperado) + ')');
const textos = l => l.map(c => c.tom + ': ' + c.texto);

const HOJE = '2026-12-20';

console.log('As contas pequenas:');
igual('dias entre duas datas', [diasEntre('2026-12-20', '2026-12-31'), diasEntre('2026-12-20', '2026-12-19'), diasEntre('x', '2026-12-20')], [11, -1, null]);
igual('somar dias, virando o ano', somarDias('2026-12-20', 30), '2027-01-19');
igual('o mês', [mesAno('2024-03-01'), mesAno('2026-10'), mesAno(null)], ['03/2024', '10/2026', '']);
igual('o nome do alvará sem o parêntese do fim; o dos Bombeiros pelo nome de sempre', [nomeDoAlvara({ tipo: 'Alvará Sanitário (Vigilância Sanitária)' }),
  nomeDoAlvara({ tipo: 'Alvará de Localização' }), nomeDoAlvara({}), nomeDoAlvara({ tipo: 'Bombeiros (APPCI)' }), nomeDoAlvara({ tipo: 'AVCB' })],
  ['Alvará Sanitário', 'Alvará de Localização', 'Alvará', 'Alvará dos Bombeiros', 'Alvará dos Bombeiros']);

console.log('As tarefas:');
igual('com atrasada, o vermelho com as atrasadas', textos(chipsDasTarefas({ abertas: 5, atrasadas: 2 })), ['err: 2 tarefas atrasadas']);
chk('o vermelho diz quantas estão em aberto e abre o Histórico', chipsDasTarefas({ abertas: 5, atrasadas: 1 })[0].titulo.startsWith('5 tarefas em aberto')
  && chipsDasTarefas({ abertas: 5, atrasadas: 1 })[0].acao === 'historico');
igual('sem atrasada, a informação', textos(chipsDasTarefas({ abertas: 1, atrasadas: 0 })), ['info: 1 tarefa em aberto']);
igual('sem nada em aberto, e sem a contagem, nada', [chipsDasTarefas({ abertas: 0, atrasadas: 0 }), chipsDasTarefas(null)], [[], []]);

console.log('O vigia:');
igual('com urgente, vermelho', textos(chipsDoVigia([{ regra: 'alvara_vencendo', gravidade: 'alta' }, { regra: 'receita_pendencia', gravidade: 'media' }])), ['err: 2 avisos do vigia']);
igual('sem urgente, amarelo', textos(chipsDoVigia([{ regra: 'receita_pendencia', gravidade: 'media' }])), ['warn: 1 aviso do vigia']);
chk('o título diz quais regras, pelo nome', chipsDoVigia([{ regra: 'alvara_vencendo', gravidade: 'alta' }])[0].titulo.includes('Alvarás vencidos ou vencendo'));
igual('sem aviso, e sem a leitura, nada', [chipsDoVigia([]), chipsDoVigia(null)], [[], []]);

console.log('A carteira:');
igual('na carteira, desde quando', textos(chipsDaCarteira({ entrada: '2024-03-01', saida: null }, HOJE)), ['info: Na carteira desde 03/2024']);
igual('a saída marcada pra frente', textos(chipsDaCarteira({ entrada: '2024-03-01', saida: '2026-12-31' }, HOJE)), ['warn: Sai da carteira em 31/12/2026']);
igual('a saída de hoje já é saída (a regra da Carteira)', textos(chipsDaCarteira({ entrada: '2024-03-01', saida: HOJE }, HOJE)), ['warn: Saiu da carteira em 20/12/2026']);
igual('sem a linha da carteira (a pessoa do IRPF), nada', chipsDaCarteira(null, HOJE), []);

console.log('O certificado digital:');
const C = (id, validade, extra = {}) => ({ id, titular: 'EMPRESA TESTE LTDA', tipo: 'A1', validade, acompanhar: true, ...extra });
igual('o vencido e o que vence em 30 dias, o mais perto primeiro', textos(chipsDosCertificados([C('c2', '2027-01-05'), C('c1', '2026-12-17'), C('c3', '2027-06-01')], HOJE)),
  ['warn: Certificado A1 vence em 16 dias', 'err: Certificado A1 venceu há 3 dias'].reverse());
igual('sem nenhum vencendo, o próximo a vencer, como informação', textos(chipsDosCertificados([C('c3', '2027-06-01'), C('c4', '2027-03-10', { tipo: 'A3' })], HOJE)),
  ['info: Certificado A3 até 10/03/2027']);
igual('o que não é acompanhado e o sem validade ficam de fora', chipsDosCertificados([C('c1', '2026-12-17', { acompanhar: false }), C('c2', null)], HOJE), []);
igual('o link abre o certificado', chipsDosCertificados([C('c1', '2026-12-17')], HOJE)[0].href, '../societario-certificados.html?c=c1');
igual('sem o tipo, "digital"', chipsDosCertificados([C('c1', '2026-12-25', { tipo: null })], HOJE)[0].texto, 'Certificado digital vence em 5 dias');

console.log('Os alvarás:');
const A = (id, tipo, vencimento, extra = {}) => ({ id, tipo, vencimento, status: 'vigente', orgao: 'Prefeitura', ...extra });
igual('o vencido, o em renovação, o que vence em 30 dias e o encaminhado; o em dia fica de fora', textos(chipsDosAlvaras([
  A('a1', 'Alvará de Localização', '2026-12-10'), A('a2', 'Alvará Sanitário (Vigilância Sanitária)', '2027-01-05'), A('a3', 'Alvará de Funcionamento', '2027-08-01'),
  A('a4', 'Licença Ambiental', '2026-11-30', { status: 'em_renovacao' })], HOJE)),
  ['warn: Licença Ambiental vencido, em renovação', 'err: Alvará de Localização vencido', 'warn: Alvará Sanitário vence em 16 dias']);
igual('o dos Bombeiros vencido é amarelo, e o título diz que só se avisa', (() => { const c = chipsDosAlvaras([A('b1', 'Bombeiros (APPCI)', '2026-12-01')], HOJE)[0]; return [c.tom, /só avisa/.test(c.titulo)]; })(), ['warn', true]);
igual('o encaminhado (1ª vez)', textos(chipsDosAlvaras([A('a5', 'Alvará de Localização', null, { status: 'encaminhado' })], HOJE)), ['info: Alvará de Localização encaminhado, aguardando a emissão']);
igual('o "a confirmar" fica de fora', chipsDosAlvaras([A('a6', 'Alvará de Localização', '2026-12-01', { status: 'a_confirmar' })], HOJE), []);
igual('o link abre o alvará', chipsDosAlvaras([A('a1', 'Alvará de Localização', '2026-12-10')], HOJE)[0].href, '../societario-alvaras.html?a=a1');
igual('no máximo três', chipsDosAlvaras([1, 2, 3, 4, 5].map(i => A('x' + i, 'Alvará ' + i, '2026-12-0' + i)), HOJE).length, 3);

console.log('A Receita:');
igual('a procuração vencida (também a "ativa" com a data passada)', [textos(chipsDaReceita({ autorizacao: 'vencida', autorizacao_ate: '2026-11-30' }, HOJE)),
  textos(chipsDaReceita({ autorizacao: 'ativa', autorizacao_ate: '2026-12-19' }, HOJE))], [['err: Procuração da Receita vencida'], ['err: Procuração da Receita vencida']]);
igual('vencendo em 30 dias', textos(chipsDaReceita({ autorizacao: 'ativa', autorizacao_ate: '2026-12-21' }, HOJE)), ['warn: Procuração da Receita vence amanhã']);
igual('a sem procuração não é aviso', chipsDaReceita({ autorizacao: 'sem', pendencias: [] }, HOJE), []);
igual('as pendências do relatório', textos(chipsDaReceita({ autorizacao: 'ativa', autorizacao_ate: '2027-06-01', pendencias: [{}, {}], situacao_fiscal_em: '2026-12-05' }, HOJE)),
  ['warn: 2 pendências na Receita']);
chk('o título diz o dia do relatório', chipsDaReceita({ pendencias: [{}], situacao_fiscal_em: '2026-12-05' }, HOJE)[0].titulo.includes('05/12/2026'));
igual('sem a ponte, nada', chipsDaReceita(null, HOJE), []);
{ // com a leitura do mesmo relatório, quanto está em aberto (22/12/2026)
  const r = (debitos, x = {}) => chipsDaReceita({ pendencias: [{}, {}], situacao_fiscal_em: '2026-12-05', debitos, ...x }, HOJE)[0];
  const D = x => ({ relatorio_em: '2026-12-05', em_aberto: '12345.60', sem_valor: 0, situacao: 'ok', ...x });
  const nb = t => t.replace(/\u00a0/g, ' ');
  igual('as pendências com o valor', nb(r(D()).texto), 'R$ 12.345,60 em aberto na Receita');
  igual('o título diz quantas, o dia e o que o valor tem', nb(r(D()).titulo), '2 pendências na Receita no relatório de situação fiscal de 05/12/2026, com multa e juros até esse dia. Abre a seção da Receita, aqui embaixo.');
  chk('e o que ficou sem valor', r(D({ sem_valor: 1 })).titulo.includes('fora 1 item sem valor') && r(D({ sem_valor: 3 })).titulo.includes('fora 3 itens sem valor'));
  igual('a leitura de outro relatório, a que falhou, a sem valor e a que não existe: só quantas', [D({ relatorio_em: '2026-11-05' }), D({ situacao: 'erro' }), D({ em_aberto: 0, sem_valor: 2 }), null, undefined].map(d => r(d).texto), Array(5).fill('2 pendências na Receita'));
  const fora = chipsDeFora([r(D()), r(null)], 'e 1');
  igual('fora da ficha, com o valor, o caminho é a relação débito por débito', fora.map(c => [c.href, c.titulo.split('. ').pop(), 'debitos' in c, 'acao' in c]),
    [['fiscal-regularizacao.html?debitos=e%201', 'Abre a relação, débito por débito.', false, false], ['integracao-receita.html?empresa=e%201', 'Abre a empresa em Integrações › Receita.', false, false]]);
}
igual('o relatório de mais de 45 dias não vale (pode estar velho)', chipsDaReceita({ pendencias: [{}], situacao_fiscal_em: '2026-10-01' }, HOJE), []);

console.log('A contabilidade:');
const meses = (de, ate) => { const l = []; let [a, m] = de.split('-').map(Number); for (;;) { const c = a + '-' + String(m).padStart(2, '0'); l.push({ competencia: c, situacao: 'feita' }); if (c === ate) break; if (++m > 12) { m = 1; a++; } } return l; };
igual('em dia até o mês passado', textos(chipsDaContabilidade({ empresa: { faz: true, inicio: '2025-01' }, meses: meses('2025-01', '2026-11') }, HOJE, 'e1')), ['info: Contabilidade feita até 11/2026']);
igual('com meses deste ano a fechar, a informação, com quantos no título', (() => { const c = chipsDaContabilidade({ empresa: { faz: true, inicio: '2025-01' }, meses: meses('2025-01', '2026-08') }, HOJE, 'e1')[0]; return [c.tom + ': ' + c.texto, c.titulo]; })(),
  ['info: Contabilidade feita até 08/2026', '3 meses a fechar até 11/2026.']);
igual('o ano passado aberto é o aviso', textos(chipsDaContabilidade({ empresa: { faz: true, inicio: '2025-01' }, meses: meses('2025-01', '2025-09') }, HOJE, 'e1')), ['warn: Contabilidade de 2025 ainda aberta']);
igual('o link abre a empresa no Controle', chipsDaContabilidade({ empresa: { faz: true, inicio: '2025-01' }, meses: meses('2025-01', '2026-11') }, HOJE, 'e1')[0].href, '../contabil-controle.html?empresa=e1');
igual('a que não fazemos, a fora do controle e a encerrada ficam de fora', [chipsDaContabilidade({ empresa: { faz: false, inicio: '2025-01' }, meses: [] }, HOJE, 'e1'),
  chipsDaContabilidade({ empresa: null, meses: [] }, HOJE, 'e1'), chipsDaContabilidade({ empresa: { faz: true, inicio: '2025-01', fim: '2025-06' }, meses: meses('2025-01', '2025-06') }, HOJE, 'e1')], [[], [], []]);

console.log('As compras do ano contra o faturamento:');
const doAno = [{ competencia: '2026-10', receita_bruta: 10000, receita_simples: 10000, compras: 15000 }, { competencia: '2026-11', receita_bruta: 10000, receita_simples: 10000, compras: 22600 }];
const compras = (linhas, cliente) => chipsDasCompras({ linhas, cliente: { regime_tributario: 'Simples Nacional', data_abertura: '2015-01-01', ...cliente } }, '2026-12-22', 'e 1');
igual('acima de 80% no Simples: o chip amarelo, com o caminho pro perfil dela no Domínio', compras(doAno).map(c => [c.tom, c.chave, c.texto, c.href]),
  [['warn', 'compras', 'Compras a 188% do faturamento em 2026', '../integracao-dominio.html?empresa=e%201']]);
chk('o título diz o período, o limite e a lei', /de 10\/2026 a 11\/2026/.test(compras(doAno)[0].titulo) && /80%/.test(compras(doAno)[0].titulo) && /LC 123, art\. 29, X/.test(compras(doAno)[0].titulo), compras(doAno)[0].titulo);
igual('dentro do limite, fora do Simples, no ano em que abriu e sem a leitura: nada', [compras([{ ...doAno[0], compras: 100 }]), compras(doAno, { regime_tributario: 'Lucro Presumido' }), compras(doAno, { data_abertura: '2026-03-01' }), chipsDasCompras(null, '2026-12-22', 'e1')], [[], [], [], []]);

console.log('Os boletos que ela deve (pelo Conta Azul):');
const BOL = (id, vencimento, extra) => ({ id, cliente_id: 'e1', competencia: String(vencimento).slice(0, 5) + String(+String(vencimento).slice(5, 7) - 1).padStart(2, '0'), vencimento, status: 'enviado', ca_situacao: 'aberto', ca_total: 400, ca_falta: 400, ...extra });
const devidos = chipsDosBoletos([BOL('b2', '2026-11-10'), BOL('b1', '2026-10-09'), BOL('b3', '2026-12-18')], '2026-12-22');
igual('o vermelho, com quantos e o caminho pro mês do mais antigo; o vencido há 4 dias ainda não é dívida', devidos.map(c => [c.tom, c.chave, c.texto, c.href]), [['err', 'boletos', 'Deve 2 boletos', '../financeiro-boletos.html?competencia=2026-09']]);
chk('o título diz os meses, sem o valor (a ficha é de toda a equipe)', /09\/2026, desde 09\/10\/2026 e 10\/2026, desde 10\/11\/2026/.test(devidos[0].titulo) && !/R\$/.test(devidos[0].texto + devidos[0].titulo), devidos[0].titulo);
igual('em dia, o que alguém deu como pago e sem a leitura: nada', [chipsDosBoletos([BOL('b1', '2026-10-09', { ca_situacao: 'pago', ca_falta: null, ca_pago_em: '2026-11-30' })], HOJE), chipsDosBoletos([BOL('b1', '2026-10-09', { status: 'pago' })], HOJE), chipsDosBoletos([], HOJE), chipsDosBoletos(null, HOJE)], [[], [], [], []]);

console.log('A transição:');
igual('a entrada em andamento, com o dia', textos(chipsDasTransicoes([{ id: 't1', tipo: 'entrada', status: 'em_andamento', inicio: '2026-12-09', previsao_fim: '2027-03-09' }], HOJE)),
  ['info: Transição (Entrada): dia 12 de 90']);
igual('a que passou da previsão é amarela', chipsDasTransicoes([{ id: 't1', tipo: 'entrada', status: 'em_andamento', inicio: '2026-08-01', previsao_fim: '2026-10-30' }], HOJE)[0].tom, 'warn');
igual('a concluída fica de fora', chipsDasTransicoes([{ id: 't1', tipo: 'entrada', status: 'concluida', inicio: '2026-08-01' }], HOJE), []);
igual('o link abre a transição', chipsDasTransicoes([{ id: 't9', tipo: 'saida', status: 'em_andamento', inicio: '2026-12-10', previsao_fim: '2027-01-09' }], HOJE)[0].href, '../comercial-transicao.html?transicao=t9');

console.log('O que falta no cadastro:');
const PJ = { tipo_pessoa: 'PJ', email_principal: 'a@b.c', telefone_principal: '51999990000', logradouro: 'Rua X', cidade: 'Três Coroas',
  regime_tributario: 'Simples Nacional', cnae_principal: '4712-1/00', drive_folder_url: 'https://drive.google.com/drive/folders/x' };
igual('completo, nada', faltasNoCadastro(PJ, [{ nome: 'S' }]), []);
igual('na ordem do que mais pesa: os sócios primeiro', faltasNoCadastro({ ...PJ, email_principal: ' ', drive_folder_url: null }, []).map(f => f.nome),
  ['os sócios', 'o e-mail', 'a pasta do Drive']);
igual('o endereço leva ao campo que falta', [faltasNoCadastro({ ...PJ, logradouro: '' }, [{}])[0].alvo, faltasNoCadastro({ ...PJ, cidade: '' }, [{}])[0].alvo], ['logradouro', 'cidade']);
igual('a pessoa física não tem sócio, regime, CNAE nem pasta cobrados', faltasNoCadastro({ tipo_pessoa: 'PF', email_principal: 'a@b.c', telefone_principal: '1', logradouro: 'R', cidade: 'C' }, []), []);
igual('o chip: até três pelo nome, levando ao primeiro', (() => { const c = chipsDoCadastro({ cliente: { ...PJ, email_principal: null }, socios: [] })[0]; return [c.tom, c.texto, c.acao, c.alvo]; })(),
  ['info', 'Cadastro sem os sócios e o e-mail', 'cadastro', 'sectionSocios']);
igual('com mais de três, "e mais N"; o título diz todos', (() => { const c = chipsDoCadastro({ cliente: { tipo_pessoa: 'PJ' }, socios: [] })[0]; return [c.texto, c.titulo]; })(),
  ['Cadastro sem os sócios, o e-mail e mais 5', 'Faltam os sócios, o e-mail, o telefone, o endereço, o regime, o CNAE e a pasta do Drive. Leva ao primeiro, aqui na ficha.']);
igual('um só, no singular; os sócios, no plural', [chipsDoCadastro({ cliente: { ...PJ, email_principal: null }, socios: [{}] })[0].titulo.startsWith('Falta o e-mail.'), chipsDoCadastro({ cliente: PJ, socios: [] })[0].titulo.startsWith('Faltam os sócios.')], [true, true]);
igual('sem o cadastro, nada', [chipsDoCadastro(null), chipsDoCadastro({ cliente: null, socios: [] })], [[], []]);
chk('o botão leva o alvo', htmlDoRelance(chipsDoCadastro({ cliente: { ...PJ, email_principal: null }, socios: [{}] }), []).includes('data-rl-alvo="email_principal"'));

console.log('A faixa:');
const dados = { tarefas: { abertas: 3, atrasadas: 0 }, vigia: [{ regra: 'receita_pendencia', gravidade: 'media' }], carteira: { entrada: '2024-03-01' },
  certificados: [C('c1', '2026-12-17')], alvaras: [], receita: null, contabil: null, transicoes: [] };
igual('o vermelho, o amarelo e a informação, na ordem das fontes dentro de cada cor', textos(chipsDoRelance(dados, { hoje: HOJE, clienteId: 'e1' })),
  ['err: Certificado A1 venceu há 3 dias', 'warn: 1 aviso do vigia', 'info: 3 tarefas em aberto', 'info: Na carteira desde 03/2024']);
const verde = extra => chipsDoRelance({ ...dados, vigia: [], certificados: [], ...extra }, { hoje: HOJE, clienteId: 'e1' })[0].titulo;
igual('o verde só fala dos boletos quando o banco já segue o Conta Azul', [/boleto em atraso/.test(verde({ boletos: [] })), /boleto/.test(verde({}))], [true, false]);
igual('com tudo lido e nada vencendo, o verde vem primeiro', textos(chipsDoRelance({ ...dados, vigia: [], certificados: [] }, { hoje: HOJE, clienteId: 'e1' })),
  ['ok: Nada atrasado nem vencendo', 'info: 3 tarefas em aberto', 'info: Na carteira desde 03/2024']);
igual('com uma leitura que falhou, sem o verde (nunca "nada" do que não veio)', textos(chipsDoRelance({ ...dados, vigia: null, certificados: [] }, { hoje: HOJE, clienteId: 'e1', falhas: ['o vigia'] })),
  ['info: 3 tarefas em aberto', 'info: Na carteira desde 03/2024']);
igual('sem nada lido nem nada a dizer, só o verde', textos(chipsDoRelance({}, { hoje: HOJE, clienteId: 'e1' })), ['ok: Nada atrasado nem vencendo']);

console.log('O vigia e os outros chips:');
const comTudo = { vigia: [{ regra: 'alvara_vencendo', gravidade: 'alta', ref_id: 'a1' }, { regra: 'alvara_vencendo', gravidade: 'alta', ref_id: 'a9' },
    { regra: 'receita_pendencia', gravidade: 'alta' }, { regra: 'receita_das_nao_pago', gravidade: 'media' }],
  alvaras: [A('a1', 'Alvará de Localização', '2026-12-10')], receita: { pendencias: [{}], situacao_fiscal_em: '2026-12-05' } };
const ct = chipsDoRelance(comTudo, { hoje: HOJE, clienteId: 'e1' });
igual('o aviso que outro chip já mostra sai da conta do vigia (o alvará pelo id; o de outro alvará fica)', textos(ct),
  ['err: 2 avisos do vigia', 'err: Alvará de Localização vencido', 'err: 1 pendência na Receita']);
chk('o urgente das pendências deixa o chip da Receita vermelho', ct.find(c => c.chave === 'pendencias').tom === 'err');
chk('o título do vigia diz que os outros já estão na faixa', /Fora os que já estão nesta faixa/.test(ct.find(c => c.chave === 'vigia').titulo));
igual('sem o chip da Receita (o relatório velho), o aviso das pendências fica no vigia',
  textos(chipsDoRelance({ vigia: [{ regra: 'receita_pendencia', gravidade: 'media' }], receita: { pendencias: [{}], situacao_fiscal_em: '2026-09-01' } }, { hoje: HOJE, clienteId: 'e1' })),
  ['warn: 1 aviso do vigia']);
igual('com todos cobertos, nenhum chip do vigia', textos(chipsDoRelance({ vigia: [{ regra: 'alvara_vencendo', gravidade: 'alta', ref_id: 'a1' }],
  alvaras: [A('a1', 'Alvará de Localização', '2026-12-10')] }, { hoje: HOJE, clienteId: 'e1' })), ['err: Alvará de Localização vencido']);

console.log('O desenho:');
const html = htmlDoRelance([
  { tom: 'err', chave: 'alvara', texto: 'Alvará <img src=x onerror=alert(1)> vencido', href: '../societario-alvaras.html?a=1"x', titulo: 'a "b" <c>' },
  { tom: 'warn', chave: 'vigia', texto: '2 avisos do vigia', acao: 'vigia' },
  { tom: 'info', chave: 'carteira', texto: 'Na carteira desde 03/2024' }
], ['o vigia', 'os alvarás']);
chk('o texto e o título escapados', !/<img/.test(html) && html.includes('&lt;img') && html.includes('title="a &quot;b&quot; &lt;c&gt;"') && html.includes('?a=1&quot;x'));
chk('o link é link, a ação é botão, a informação é texto', /<a class="rl-chip rl-err"[^>]*href=/.test(html) && /<button type="button" class="rl-chip rl-warn"[^>]*data-rl-acao="vigia"/.test(html) && /<span class="rl-chip rl-info"/.test(html));
chk('o que não veio, com o Tentar de novo', html.includes('Não consegui ler o vigia e os alvarás agora.') && html.includes('data-rl-acao="tentar"') && html.includes('role="alert"'));
igual('sem chip nem falha, nada', htmlDoRelance([], []), '');

console.log('A leitura do banco:');
// o banco de mentira: guarda as consultas e responde por tabela; a tabela da lista "erro" volta com erro, a da "rejeita" rejeita
function banco({ linhas = {}, erro = [], rejeita = [] } = {}) {
  const consultas = [];
  return {
    consultas,
    from(tabela) {
      const q = { tabela, filtros: [] };
      consultas.push(q);
      const cadeia = {
        select(c) { q.select = c; return cadeia; },
        eq(c, v) { q.filtros.push([c, v]); return cadeia; },
        gte(c, v) { q.filtros.push([c, '>=' + v]); return cadeia; },
        lte(c, v) { q.filtros.push([c, '<=' + v]); return cadeia; },
        order() { return cadeia; },
        limit() { return cadeia; },
        then(ok, ko) {
          if (rejeita.includes(tabela)) return Promise.reject(new Error('rede')).then(ok, ko);
          return Promise.resolve(erro.includes(tabela) ? { data: null, error: { message: 'falhou' } } : { data: linhas[tabela] || [], error: null }).then(ok, ko);
        }
      };
      return cadeia;
    }
  };
}
const sb = banco({ linhas: {
  carteira_info: [{ entrada: '2024-03-01', saida: null }],
  vigia_achados: [{ id: 'v1', regra: 'alvara_vencendo', gravidade: 'alta' }],
  receita_empresas: [{ autorizacao: 'ativa', autorizacao_ate: '2027-06-01', pendencias: [], situacao_fiscal_em: null }],
  contabil_empresas: [{ faz: true, inicio: '2026-01', fim: null }],
  contabil_meses: [{ competencia: '2026-01', situacao: 'feita' }],
  transicao_empresas: [{ transicoes: { id: 't1', tipo: 'entrada', status: 'em_andamento', inicio: '2026-12-09' } }, { transicoes: null }]
} });
const lido = await lerRelance(sb, 'e1', '2026-12-22');
igual('tudo lido, nada falhou', lido.falhas, []);
chk('cada consulta só da empresa', sb.consultas.every(q => q.filtros.some(([c, v]) => c === (q.tabela === 'clientes' ? 'id' : 'cliente_id') && v === 'e1')), JSON.stringify(sb.consultas.map(q => q.tabela)));
chk('o vigia, só os abertos', sb.consultas.find(q => q.tabela === 'vigia_achados').filtros.some(([c, v]) => c === 'situacao' && v === 'aberto'));
igual('a carteira e a Receita viram uma linha; as transições saem da ligação', [lido.dados.carteira, lido.dados.receita && lido.dados.receita.autorizacao, lido.dados.transicoes.map(t => t.id)],
  [{ entrada: '2024-03-01', saida: null }, 'ativa', ['t1']]);
igual('a contabilidade junta a empresa e os meses', [lido.dados.contabil.empresa.faz, lido.dados.contabil.meses.length], [true, 1]);
const falhou = await lerRelance(banco({ erro: ['vigia_achados', 'contabil_meses'], rejeita: ['alvaras'] }), 'e1', '2026-12-22');
igual('o erro e a rede que cai viram o nome da fonte, nunca lista vazia', [falhou.falhas, falhou.dados.vigia, falhou.dados.alvaras, falhou.dados.contabil],
  [[NOMES_DAS_FONTES.vigia, NOMES_DAS_FONTES.alvaras, NOMES_DAS_FONTES.contabil], null, null, null]);
const semColunas = banco({}); const de = semColunas.from;
semColunas.from = t => { const c = de(t); if (t === 'cobrancas_mensais') c.then = ok => Promise.resolve({ data: null, error: { code: '42703', message: 'column cobrancas_mensais.ca_situacao does not exist' } }).then(ok); return c; };
const semCol = await lerRelance(semColunas, 'e1', '2026-12-22');
igual('o banco sem as colunas do Conta Azul não é falha: a faixa só fica sem os boletos', [semCol.falhas, semCol.dados.boletos], [[], null]);
igual('os boletos que não vieram, sim', (await lerRelance(banco({ rejeita: ['cobrancas_mensais'] }), 'e1', '2026-12-22')).falhas, ['os boletos']);
igual('o resto segue lido', Array.isArray(falhou.dados.certificados) && Array.isArray(falhou.dados.transicoes), true);

console.log('Fora da ficha (os detalhes do reajuste, na raiz do site):');
const daFicha = chipsDoRelance({ tarefas: { abertas: 3, atrasadas: 1 }, vigia: [{ regra: 'cliente_sem_obrigacao', gravidade: 'media' }], carteira: { entrada: '2024-03-01' },
  certificados: [{ id: 'c1', tipo: 'A1', validade: '2026-12-30' }], alvaras: [], transicoes: [], receita: { autorizacao: 'ativa', autorizacao_ate: '2028-01-01', pendencias: [{}, {}], situacao_fiscal_em: '2026-12-07' },
  contabil: { empresa: { faz: true, inicio: '2026-01', fim: null }, meses: [{ competencia: '2026-01', situacao: 'feita' }] } }, { hoje: HOJE, clienteId: 'e1' });
const fora = chipsDeFora(daFicha, 'e1');
igual('o que pede atenção, e até quando a contabilidade está feita (o "Na carteira desde", não)', textos(fora),
  ['err: 1 tarefa atrasada', 'warn: 1 aviso do vigia', 'warn: Certificado A1 vence em 10 dias', 'warn: 2 pendências na Receita', 'info: Contabilidade feita até 01/2026']);
igual('cada um com o endereço pela raiz do site, já na empresa', fora.map(c => c.href || c.acao), ['clientes/editar.html?id=e1&aba=historico', 'vigia', 'societario-certificados.html?c=c1',
  'integracao-receita.html?empresa=e1', 'contabil-controle.html?empresa=e1']);
chk('o título da Receita não fala da seção da ficha', fora[3].titulo.includes('Integrações › Receita') && !fora.some(c => /aqui embaixo/.test(c.titulo || '')), fora[3].titulo);
igual('os da ficha ficam como estavam', daFicha.map(c => c.acao || c.href || ''), ['historico', 'vigia', '../societario-certificados.html?c=c1', 'receita', '', '../contabil-controle.html?empresa=e1']);
igual('sem nada pedindo atenção, só o verde', textos(chipsDeFora(chipsDoRelance({ carteira: { entrada: '2024-03-01' } }, { hoje: HOJE, clienteId: 'e1' }), 'e1')), ['ok: Nada atrasado nem vencendo']);

console.log('As tarefas da empresa, contadas:');
const contador = (abertas, atrasadas, erro) => ({ pedidos: [], from(t) {
  const p = { tabela: t, filtros: [] }; this.pedidos.push(p);
  const c = { select(col, o) { p.so = o && o.head === true && o.count; return c; }, eq(a, v) { p.filtros.push([a, v]); return c; }, neq(a, v) { p.filtros.push([a, '≠' + v]); return c; }, lt(a, v) { p.filtros.push([a, '<' + v]); return c; },
    then(ok, ko) { const atr = p.filtros.some(f => f[0] === 'prazo'); return (erro === 'rede' && atr ? Promise.reject(new Error('rede')) : Promise.resolve(erro === 'banco' ? { count: null, error: { message: 'x' } } : { count: atr ? atrasadas : abertas, error: null })).then(ok, ko); } };
  return c; } });
const conta = contador(5, 2);
igual('as abertas e as atrasadas', await contarTarefas(conta, 'e1', HOJE), { abertas: 5, atrasadas: 2 });
igual('só o número, só da empresa, sem as concluídas', conta.pedidos.map(p => [p.tabela, p.so, ...p.filtros.map(f => f.join(' '))]), [['tarefas', 'exact', 'cliente_id e1', 'status ≠concluida'], ['tarefas', 'exact', 'cliente_id e1', 'status ≠concluida', 'prazo <' + HOJE]]);
igual('a que falha é nula, nunca zero', [await contarTarefas(contador(5, 2, 'rede'), 'e1', HOJE), await contarTarefas(contador(0, 0, 'banco'), 'e1', HOJE)], [null, null]);

console.log(falhas ? `\n${falhas} falha(s).` : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
