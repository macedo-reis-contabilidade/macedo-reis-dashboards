// Quanto a empresa deve na Receita, no texto pro assistente (supabase/functions/assistente/debitos.js, 22/12/2026)
import { porTributo, textoDosDebitos, textoDoDas, dasNaLinha } from '../supabase/functions/assistente/debitos.js';
import { lerDas, SEM_DAS } from '../assets/js/das-aberto.js';

let falhas = 0;
const chk = (nome, cond, visto) => { if (!cond) falhas++; console.log((cond ? '  ✓ ' : '  ✗ ') + nome + (!cond && visto !== undefined ? ' → ' + JSON.stringify(visto) : '')); };
const brl = v => 'R$ ' + Number(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const dataBR = d => String(d).split('-').reverse().join('/');
const D = (sigla, k, valor, t = 'mes') => ({ sigla, pa: { t, k }, valor });
// Tudo inventado: nenhum valor nem período é de empresa de verdade.
const DEBITOS = [D('SIMPLES NAC.', '2026-04', 300.10), D('CP-SEGUR.', '2026-01', 500.25), D('SIMPLES NAC.', '2026-07', 150.40), D('CP-SEGUR.', '2026-06', 410.05), D('IRRF', '2026-05', 1350.75), D('MAED - DCTFWEB', '2026-08-10', 90.50, 'dia')];

console.log('Por tributo:');
const g = porTributo(DEBITOS);
chk('o maior primeiro, com a soma e os meses de cada um', g.map(x => x.nome + '|' + x.n + '|' + x.valor.toFixed(2) + '|' + x.de + '|' + x.ate).join(' ; ')
  === 'IRRF|1|1350.75|2026-05|2026-05 ; INSS dos segurados|2|910.30|2026-01|2026-06 ; Simples Nacional|2|450.50|2026-04|2026-07 ; MAED - DCTFWEB|1|90.50|null|null', g);
chk('a soma em centavos (0,1 + 0,2)', porTributo([D('PIS', '2026-01', 0.1), D('PIS', '2026-02', 0.2)])[0].valor === 0.3);
chk('o que não é lista, ou sem valor, não quebra nem vira zero', porTributo(null).length === 0 && porTributo([{ sigla: 'PIS' }, null, { sigla: 'PIS', valor: 'x' }]).length === 0);

console.log('O texto:');
const l = { relatorio_em: '2026-12-07', em_aberto: '2802.05', parcelas: '0.00', sem_valor: 2, debitos: DEBITOS };
const t = textoDosDebitos(l, { brl, dataBR });
chk('o valor, o dia do relatório e o aviso do que foi pago depois', t.startsWith('EM ABERTO na Receita Federal: R$ 2.802,05 no relatório de 07/12/2026') && t.includes('o que foi pago ou parcelado depois ainda aparece'), t);
chk('cada tributo com o valor e os meses, e o que não tem valor', t.includes('INSS dos segurados R$ 910,30 (2 débitos, de 01/2026 a 06/2026)') && t.includes('IRRF R$ 1.350,75 (05/2026)') && t.includes('mais 2 itens sem valor no relatório (dívida ativa da PGFN ou processo fiscal)'), t);
chk('as parcelas em atraso, quando há', textoDosDebitos({ ...l, parcelas: '300' }, { brl, dataBR }).includes('parcelas de parcelamento em atraso R$ 300,00') && !t.includes('parcelas de parcelamento'));
chk('nada em aberto não vira dívida, e o sem valor é dito', textoDosDebitos({ relatorio_em: '2026-12-07', em_aberto: '0', sem_valor: 1, debitos: [] }, { brl, dataBR }) === 'em aberto na Receita: nada com valor no relatório de 07/12/2026, e 1 item sem valor no relatório (dívida ativa da PGFN ou processo fiscal)');
chk('sem a leitura, nada (nunca zero)', textoDosDebitos(null, { brl, dataBR }) === '' && textoDosDebitos(undefined, { brl, dataBR }) === '');

console.log('O DAS em aberto:');
const A = (c, v, parte = false) => ({ c, v, venc: null, parte });
const d1 = lerDas({ relatorio_em: '2026-11-05', abertos: [A('2026-07', 210.30), A('2026-09', 95.15, true), A('2026-10', null)], fora: ['2026-02', '2026-03'], esperando: ['2026-11'], pagos_depois: ['2026-06'] });
const td = textoDoDas(d1, { dataBR });
chk('os meses com o valor, o pago em parte, o que venceu depois do relatório e o dia dele', td.startsWith('DAS em aberto: 07, 09 e 10/2026, R$ 305,45 sem contar 10/2026, que venceu depois do relatório; um deles foi pago em parte (pelo relatório de situação fiscal de 05/11/2026'), td);
chk('o que o PGDAS mostra sem pagar e não é DAS em aberto: parcelado ou na PGFN, o que venceu há pouco e o pago depois', td.includes('fora do relatório de 05/11/2026 (o PGDAS mostra sem pagar, mas está parcelado, na PGFN ou já foi pago — não é DAS em aberto): 02 e 03/2026')
  && td.includes('as guias pagas são lidas no dia 25 — não diga que está em aberto): 11/2026') && td.endsWith('pago depois do relatório de 05/11/2026: 06/2026'), td);
chk('só meses que venceram depois do relatório: sem valor, e diz por quê', /^DAS em aberto: 10\/2026 \(sem pagar na consulta do PGDAS; venceu depois do relatório de 05\/11\/2026, que ainda não diz o valor\)$/.test(textoDoDas(lerDas({ relatorio_em: '2026-11-05', abertos: [A('2026-10', null)] }), { dataBR })));
chk('sem o relatório da empresa, diz que é pelo PGDAS', /a situação fiscal desta empresa ainda não foi lida/.test(textoDoDas(lerDas({ abertos: [A('2026-08', null)] }), { dataBR })));
chk('lida e sem nada a dizer: nenhum mês em aberto; a leitura que falha: nada (nunca "nenhum")', textoDoDas(SEM_DAS, { dataBR }) === 'DAS: nenhum mês em aberto' && textoDoDas(null, { dataBR }) === '');
const linha = (c, pago) => dasNaLinha(d1, c, pago, '2026-12-22');
chk('na linha de cada mês: o relatório vale mais que o PGDAS', linha('2026-07', false) === ', DAS em aberto: R$ 210,30' && linha('2026-09', true) === ', DAS pago em parte, faltam R$ 95,15'
  && linha('2026-02', false) === ', DAS fora do relatório: parcelado, na PGFN ou já pago' && linha('2026-05', true) === ', DAS pago' && linha('2026-05', null) === '', [linha('2026-07', false), linha('2026-09', true), linha('2026-02', false)]);
chk('sem a leitura, a linha fica com o que o PGDAS mostrava', dasNaLinha(null, '2026-07', false, '2026-12-22') === ', DAS sem pagar na consulta' && dasNaLinha(null, '2026-07', true, '2026-12-22') === ', DAS pago');

console.log(falhas ? '\n' + falhas + ' falha(s)' : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
