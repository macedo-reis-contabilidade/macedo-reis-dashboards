// O prazo legal das obrigações da Agenda (assets/js/prazo-legal.js, 22/12/2026): a data da lei de cada declaração, pela
// competência da tarefa. As de 2026 são as que a Receita Federal publicou na agenda tributária de cada mês (a
// EFD-Reinf, a EFD-Contribuições e a DCTFWeb, com o MIT), e as do RS, as da Receita Estadual (a DeSTDA de 01/2026 em
// 02/03/2026, no exemplo das perguntas e respostas; a EFD e a GIA de 01/2026 em 18/02/2026, no aviso do carnaval).
// Rodar: node tests/prazo-legal.test.mjs
import { readFileSync } from 'node:fs';
import { prazoLegal, contraALei, avisoDoPrazoLegal, etiquetaDoLegal, grupoDoLegal, porqueDoGrupo, curtoDoLegal, corDoNivel } from '../assets/js/prazo-legal.js';
import { OBRIGACOES } from '../assets/js/obrigacoes-regime.js';

let falhas = 0;
const chk = (nome, ok, extra) => { console.log((ok ? '  ✓ ' : '  ✗ ') + nome + (ok ? '' : ' → ' + JSON.stringify(extra))); if (!ok) falhas++; };
const dia = (titulo, comp) => (prazoLegal({ titulo, competencia_fiscal: comp }) || {}).data || null;
const p2 = n => String(n).padStart(2, '0');
// a competência que vence no mês m de 2026, n meses antes
const compDe = (m, n) => { const t = 2026 * 12 + (m - 1) - n; return p2(t % 12 + 1) + '/' + Math.floor(t / 12); };

console.log('As datas que a Receita publicou pra 2026:');
const REINF = ['15', '18', '16', '15', '15', '15', '15', '17', '15', '15', '16', '15'];
const CONTRIB = ['15', '13', '13', '15', '15', '15', '14', '14', '15', '15', '16', '14'];
const DCTFWEB = ['30', '27', '31', '30', '29', '30', '31', '31', '30', '30', '30', '30'];
const PGDAS = ['20', '20', '20', '20', '20', '22', '20', '20', '21', '20', '23', '21'];
const confere = (titulo, n, lista) => {
  const erradas = lista.map((d, i) => [compDe(i + 1, n), dia(titulo, compDe(i + 1, n)), '2026-' + p2(i + 1) + '-' + d]).filter(([, a, b]) => a !== b);
  chk(titulo + ': os 12 meses', !erradas.length, erradas);
};
confere('EFD REINF - MENSAL', 1, REINF);
confere('EFD CONTRIBUIÇÕES', 2, CONTRIB);
confere('MIT', 1, DCTFWEB);
confere('DCTFWEB', 1, DCTFWEB);
confere('PGDAS', 1, PGDAS);
chk('as retenções: dia 20, ou o dia útil antes (18/12 e, com o feriado de 20/11, 19/11)', dia('RETENÇÕES FEDERAIS', '11/2026') === '2026-12-18' && dia('RETENÇÕES FEDERAIS', '10/2026') === '2026-11-19',
  [dia('RETENÇÕES FEDERAIS', '11/2026'), dia('RETENÇÕES FEDERAIS', '10/2026')]);
chk('o IRPJ e a CSLL do trimestre: 30/10/2026 e 29/01/2027', dia('IRPJ E CSLL - TRIMESTRAL', '09/2026') === '2026-10-30' && dia('IRPJ E CSLL - TRIMESTRAL', '12/2026') === '2027-01-29');
chk('o trimestre que não fecha no mês não tem prazo', dia('IRPJ E CSLL - TRIMESTRAL', '08/2026') === null);

console.log('As do RS:');
chk('a DeSTDA: dia 28, e o primeiro útil depois (01/2026 em 02/03)', dia('SEDIF/DESTDA - SIMPLES NACIONAL', '01/2026') === '2026-03-02' && dia('SEDIF/DESTDA - SIMPLES NACIONAL', '11/2026') === '2026-12-28');
chk('a EFD do ICMS e a GIA: dia 15 (01/2026 em 18/02, depois do carnaval)', ['EFD FISCAL ICMS/IPI', 'GIA - DÉBITO PRÓPRIO, ICMS ST E CRÉDITOS']
  .every(t => dia(t, '01/2026') === '2026-02-18' && dia(t, '11/2026') === '2026-12-15'));
chk('o ICMS da antecipação e da ST do Simples: dia 23 do 2º mês', dia('ICMS - ANTECIPAÇÃO/SUBSTITUIÇÃO TRIBUTÁRIA - SIMPLES NAC.', '10/2026') === '2026-12-23');

console.log('As anuais:');
chk('a DEFIS, a ECD, a ECF e a DASN', dia('DEFIS - DECLARAÇÃO DE INFORMAÇÕES SOCIOECONÔMICAS E FISCAIS', '2026') === '2027-03-31' && dia('ECD - ESCRITURAÇÃO CONTÁBIL DIGITAL', '2025') === '2026-06-30'
  && dia('ECF - ESCRITURAÇÃO CONTABIL FISCAL', '2025') === '2026-07-31' && dia('DASN-SIMEI - DECLARAÇÃO ANUAL MEI', '2026') === '2027-05-31');
chk('a DASN num domingo fica no dia 31 (não anda)', dia('DASN-SIMEI - DECLARAÇÃO ANUAL MEI', '2025') === '2026-05-31');

console.log('O dia 20/09, feriado só no RS (em 2027 cai numa segunda):');
chk('não adia o que vence na Receita Federal; a retenção vem antes', dia('PGDAS', '08/2027') === '2027-09-20' && dia('RETENÇÕES FEDERAIS', '08/2027') === '2027-09-17');

console.log('O que não tem prazo da lei aqui:');
chk('a guia, a prefeitura, a avulsa, a competência que falta ou torta', ['GUIA DE IMPOSTOS - WHATS', 'DEISS - TRÊS COROAS', 'Faturar: 1 RECÁLCULO', 'SITUAÇÃO FISCAL - FEDERAL'].every(t => dia(t, '11/2026') === null)
  && dia('PGDAS', null) === null && dia('PGDAS', '13/2026') === null && dia('PGDAS', '2026') === null && dia('ECF - X', '07/2026') === null && prazoLegal(null) === null && prazoLegal({}) === null);
chk('o título que só cita a obrigação no meio não entra', prazoLegal({ titulo: 'Retificações PGDAS-D', competencia_fiscal: '11/2026' }) === null);

console.log('O aviso na hora de mudar o prazo:');
const HOJE = '2026-12-10';
const t = (titulo, comp, prazo) => ({ titulo, competencia_fiscal: comp, prazo });
const contrib = t('EFD CONTRIBUIÇÕES', '10/2026', '2026-12-14');
let a = avisoDoPrazoLegal([contrib, contrib, contrib], '2026-12-18', HOJE);
chk('depois do dia da lei: passa, com a declaração e o dia', a.nivel === 'passa' && a.texto === 'Passa do prazo legal: EFD-Contribuições de 10/2026, 14/12/2026 (segunda). Depois desse dia, tem multa.', a);
a = avisoDoPrazoLegal([contrib], '2026-12-14', HOJE);
chk('no próprio dia cabe, e a linha diz qual é', a.nivel === 'cabe' && a.texto === 'Prazo legal: EFD-Contribuições de 10/2026, 14/12/2026 (segunda).', a);
a = avisoDoPrazoLegal([contrib, t('MIT', '11/2026'), t('GUIA DE IMPOSTOS - WHATS', '11/2026')], '2026-12-31', HOJE);
chk('as que passam juntas, pela data; a sem prazo da lei fica de fora', a.nivel === 'passa' && /^Passa do prazo legal: EFD-Contribuições de 10\/2026, 14\/12\/2026 \(segunda\) · MIT de 11\/2026, 30\/12\/2026 \(quarta\)\./.test(a.texto), a);
a = avisoDoPrazoLegal([t('EFD REINF - MENSAL', '10/2026'), contrib], '2026-12-16', HOJE);
chk('a que já passou é dita à parte', a.nivel === 'passa' && / E já passou o de EFD-Reinf de 10\/2026\.$/.test(a.texto), a);
a = avisoDoPrazoLegal([t('EFD REINF - MENSAL', '10/2026')], '2026-12-16', HOJE);
chk('só a que já passou: manda concluir se foi entregue', a.nivel === 'passou' && a.texto === 'O prazo legal já passou: EFD-Reinf de 10/2026, 16/11/2026 (segunda). Se já foi feito, é só concluir.', a);
a = avisoDoPrazoLegal(['EFD REINF - MENSAL', 'EFD FISCAL ICMS/IPI', 'GIA - X', 'PGDAS', 'MIT'].map(x => t(x, '11/2026')), '2027-01-08', HOJE);
chk('mais de 3: as primeiras e o resto contado', a.nivel === 'passa' && / · e mais 2\. Depois/.test(a.texto), a);
chk('nenhuma com prazo da lei: nada', avisoDoPrazoLegal([t('Ligar pro cliente', null)], '2026-12-18', HOJE) === null && avisoDoPrazoLegal([], '2026-12-18', HOJE) === null);
chk('sem a data nova, só o dia da lei', avisoDoPrazoLegal([contrib], '', HOJE).nivel === 'cabe' && contraALei(null, '2026-12-18', HOJE) === null);
chk('a cor de cada nível é um token do estilo', ['cabe', 'passa', 'passou'].every(n => /^var\(--[a-z-]+\)$/.test(corDoNivel(n))));

console.log('A etiqueta da lista (só quando pede atenção):');
chk('dentro do prazo, nada', etiquetaDoLegal(contrib, HOJE) === null && etiquetaDoLegal({ ...contrib, prazo: '2026-12-11' }, HOJE) === null && etiquetaDoLegal(contrib, '') === null);
let e = etiquetaDoLegal({ ...contrib, prazo: '2026-12-18' }, HOJE);
chk('o prazo da tarefa depois do dia da lei', e && e.nivel === 'passa' && e.chip === 'Prazo legal 14/12' && /10º dia útil do 2º mês seguinte/.test(e.titulo) && /tem multa/.test(e.titulo), e);
e = etiquetaDoLegal(contrib, '2026-12-15');
chk('o dia da lei que ficou pra trás', e && e.nivel === 'passou' && e.chip === 'Prazo legal foi 14/12' && /é só concluir/.test(e.titulo), e);
e = etiquetaDoLegal(contrib, '2026-12-14');
chk('é hoje', e && e.nivel === 'perto' && e.chip === 'Prazo legal hoje' && /Depois de hoje, tem multa/.test(e.titulo), e);
e = etiquetaDoLegal(contrib, '2026-12-11');
chk('é o próximo dia útil (a sexta antes da segunda)', e && e.nivel === 'perto' && e.chip === 'Prazo legal 14/12', e);
e = etiquetaDoLegal(t('MIT', '11/2026', '2026-12-18'), '2026-12-29');
chk('é amanhã', e && e.chip === 'Prazo legal amanhã', e);
chk('o grupo: todas no mesmo caso, a etiqueta; parte delas, quantas', JSON.stringify(grupoDoLegal([contrib, contrib], '2026-12-15')) === '["Prazo legal foi 14/12"]'
  && JSON.stringify(grupoDoLegal([contrib, contrib, { ...contrib, competencia_fiscal: '11/2026' }], '2026-12-15')) === '["2 com prazo legal em 14/12"]'
  && JSON.stringify(grupoDoLegal([contrib], '2026-12-15', 4)) === '["1 com prazo legal em 14/12"]' && !grupoDoLegal([contrib], HOJE).length);
chk('o aviso de baixo: só quando a data nova passa', curtoDoLegal([contrib], '2026-12-18', HOJE) === ' Passa do prazo legal, 14/12.' && curtoDoLegal([contrib, t('X', null)], '2026-12-18', HOJE) === ' Passa do prazo legal, 14/12 (1 de 2).'
  && curtoDoLegal([contrib], '2026-12-14', HOJE) === '' && curtoDoLegal([contrib], '2026-12-18', '2026-12-16') === '');
chk('a concluída e a sem prazo da lei, nada', etiquetaDoLegal({ ...contrib, prazo: '2026-12-18', status: 'concluida' }, HOJE) === null && etiquetaDoLegal(t('Ligar pro cliente', null, '2020-01-01'), HOJE) === null);

console.log('A parcela dos parcelamentos (24/12/2026): a tarefa do mês é a parcela do próprio mês, com a competência fiscal do anterior:');
const SN = 'EMISSÃO DA GUIA DE PARCELAMENTO - SIMPLES NACIONAL', MEI = 'EMISSÃO DA GUIA DE PARCELAMENTO - MEI', ECAC = 'EMISSÃO DA GUIA DE PARCELAMENTOS - ECAC', PGFN = 'EMISSÃO DA GUIA DE PARCELAMENTOS PGFN - REGULARIZE';
// o último dia útil de cada mês de 2026, com o de dezembro antes do dia 31, que o banco não abre
const ULTIMO = ['30', '27', '31', '30', '29', '30', '31', '31', '30', '30', '30', '30'];
[SN, MEI, ECAC, PGFN].forEach(x => confere(x, 1, ULTIMO));
chk('a de janeiro de 2027, no dia 29; a do ICMS não foi conferida: nada', dia(SN, '12/2026') === '2027-01-29' && dia('EMISSÃO DA GUIA DE PARCELAMENTO ICMS', '11/2026') === null);
const FICA = 'a parcela fica em atraso, e com três em atraso o parcelamento é cancelado';
const parc = t(SN, '11/2026', '2026-12-10');
a = avisoDoPrazoLegal([parc, t(SN, '11/2026')], '2026-12-30', '2026-12-28');
chk('o mês é o da parcela, não o da competência fiscal', a.nivel === 'cabe' && a.texto === 'Prazo legal: parcela do Simples de 12/2026, 30/12/2026 (quarta).', a);
a = avisoDoPrazoLegal([parc], '2027-01-04', '2026-12-28');
chk('depois do dia: a parcela atrasa, não é multa', a.nivel === 'passa' && a.texto === `Passa do prazo legal: parcela do Simples de 12/2026, 30/12/2026 (quarta). Depois desse dia, ${FICA}.`, a);
a = avisoDoPrazoLegal([parc, t('MIT', '11/2026'), t(PGFN, '10/2026')], '2027-01-04', '2026-12-28');
chk('com uma declaração junto: os dois fins, a multa primeiro; e a que já passou', a.nivel === 'passa' && a.texto.endsWith(` Depois desse dia, tem multa; ${FICA}. E já passou o da parcela da PGFN de 11/2026.`), a);
e = etiquetaDoLegal(parc, '2026-12-29');
chk('a etiqueta na véspera, com o porquê', e && e.chip === 'Prazo legal amanhã' && e.titulo === `O prazo legal da parcela do Simples de 12/2026 é 30/12/2026 (quarta): último dia útil do mês. Depois desse dia, ${FICA}.`, e);
e = etiquetaDoLegal(parc, '2026-12-30');
chk('no dia', e && e.chip === 'Prazo legal hoje' && e.titulo.endsWith(` Depois de hoje, ${FICA}.`), e);
chk('antes disso, nada; a vencida que segue aberta, no passado', etiquetaDoLegal(parc, '2026-12-24') === null && etiquetaDoLegal(parc, '2027-01-04').chip === 'Prazo legal foi 30/12');
chk('o porquê do grupo: o fim de cada uma', porqueDoGrupo([parc, parc]) === `O dia em que ela vence pela lei: depois dele, ${FICA}. Se já foi feito, é só concluir.`
  && porqueDoGrupo([contrib]) === 'O dia em que ela vence pela lei: depois dele, tem multa. Se já foi feito, é só concluir.' && porqueDoGrupo([]) === '' && porqueDoGrupo(null) === '');

console.log('O mesmo que as Obrigações por regime dizem (assets/js/obrigacoes-regime.js):');
const diz = (chave, re) => re.test(OBRIGACOES[chave].prazo);
chk('o PGDAS dia 20, a DeSTDA dia 28, a EFD-Reinf, a EFD e a GIA dia 15, a EFD-Contribuições no 10º dia útil', diz('pgdas', /^Dia 20 do mês seguinte/) && diz('destda', /^Dia 28 do mês seguinte/)
  && diz('efd_reinf', /^Dia 15/) && diz('efd_icms_ipi', /^Dia 15/) && diz('gia', /^Dia 15/) && diz('efd_contrib', /^10º dia útil do 2º mês/) && diz('mit', /^Último dia útil/) && diz('dctfweb', /^Último dia útil/)
  && diz('defis', /^31 de março/) && diz('ecd', /dia útil de junho/) && diz('ecf', /dia útil de julho/));

console.log('Quem usa:');
const le = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
chk('a Agenda, as Obrigações fiscais e o cartão do assistente', ['agenda.html', 'fiscal-obrigacoes.html', 'assets/js/assistente-acoes.js']
  .every(f => /prazo-legal\.js/.test(le(f))));

console.log(falhas ? `\n✗ ${falhas} falha(s)` : '\ntudo certo');
process.exit(falhas ? 1 : 0);
