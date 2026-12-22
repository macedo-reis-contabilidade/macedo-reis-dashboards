// Quanto a empresa deve na Receita, no texto pro assistente (supabase/functions/assistente/debitos.js, 22/12/2026)
import { porTributo, textoDosDebitos } from '../supabase/functions/assistente/debitos.js';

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

console.log(falhas ? '\n' + falhas + ' falha(s)' : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
