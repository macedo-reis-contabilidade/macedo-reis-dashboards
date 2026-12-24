// O prazo legal das obrigações da Agenda (22/12/2026): o dia em que cada declaração vence pela lei, tirado do nome da
// obrigação e da competência fiscal da tarefa. O prazo da tarefa é o combinado da equipe e pode andar; este não anda.
//
// Serve pra quem muda o prazo (o "Mudar prazo" da Agenda e o de Obrigações fiscais, o editor da tarefa, o cartão do
// assistente) ver, na hora, que a data nova passa do dia da lei: a declaração entregue depois dele tem multa, mesmo de
// um dia. Só avisa, nunca impede: a equipe pode já ter entregado e a tarefa seguir aberta.
//
// Puro. As regras são as de assets/js/obrigacoes-regime.js (a leitura das normas pelo escritório), aqui como conta de data.
// tests/prazo-legal.test.mjs confere com as datas que a Receita publicou pra 2026 (a agenda tributária, mês a mês) e com
// as da Receita Estadual do RS. Obrigação nova na Agenda com prazo da lei: uma linha em REGRAS.
import { feriado, somaDias, isoValida, fmtData, diaSemana } from './rescisao-datas.js';

const semAcento = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/\s+/g, ' ').trim();

// ---- os dias úteis ----
const diaDaSemana = iso => new Date(iso + 'T12:00:00Z').getUTCDay();   // 0 = domingo, 6 = sábado
const fimDeSemana = iso => diaDaSemana(iso) === 0 || diaDaSemana(iso) === 6;
// 20/09 é feriado do RS: não adia o que vence na Receita Federal (na dúvida, a data mais cedo)
const soDoRS = iso => iso.slice(5) === '09-20';
const util = (iso, { federal = false } = {}) => !fimDeSemana(iso) && (!feriado(iso) || (federal && soDoRS(iso)));
const depois = (iso, o) => { let d = iso; while (!util(d, o)) d = somaDias(d, 1); return d; };
const antes = (iso, o) => { let d = iso; while (!util(d, o)) d = somaDias(d, -1); return d; };

const p2 = n => String(n).padStart(2, '0');
// 'AAAA-MM' + n meses
const maisMeses = (am, n) => { const t = +am.slice(0, 4) * 12 + (+am.slice(5, 7) - 1) + n; return Math.floor(t / 12) + '-' + p2(t % 12 + 1); };
const fimDoMes = am => somaDias(maisMeses(am, 1) + '-01', -1);
// o último dia útil do mês; em dezembro, o de antes do dia 31, que o banco não abre (a agenda da Receita: 30/12/2026)
const ultimoUtil = am => antes(am.endsWith('-12') ? am + '-30' : fimDoMes(am));
// o N-ésimo dia útil do mês, sem o sábado (o da CLT, que conta o sábado, é o de dias-uteis.js)
function nUtil(am, n) {
  let d = am + '-01', vistos = 0;
  for (;; d = somaDias(d, 1)) if (util(d) && ++vistos === n) return d;
}

// ---- as regras ----
// nome: o começo do nome da obrigação, sem acento · sigla: como sai na tela · data(am): o vencimento da competência
// 'AAAA-MM' (a mensal e a trimestral) ou ano(a): o da anual, do ano-calendário a · regra: a frase
// A parcela de um parcelamento (24/12/2026) não é declaração: a tarefa do mês é a parcela do próprio mês (a competência
// fiscal é a do mês anterior), que vence no último dia útil dele. Não tem multa por entregar tarde: a parcela fica em
// atraso, e com três em atraso o parcelamento é cancelado. A do ICMS fica de fora: o dia dela não foi conferido.
const parcela = (nome, sigla) => ({ nome, sigla, de: 'da ', regra: 'último dia útil do mês', data: am => ultimoUtil(maisMeses(am, 1)), comp: am => maisMeses(am, 1),
  fim: 'a parcela fica em atraso, e com três em atraso o parcelamento é cancelado' });
const REGRAS = [
  { nome: /^PGDAS\b/, sigla: 'PGDAS', regra: 'dia 20 do mês seguinte, ou o primeiro dia útil depois',
    data: am => depois(maisMeses(am, 1) + '-20', { federal: true }) },                                   // LC 123, art. 21, III; Res. CGSN 140, art. 40
  { nome: /DESTDA/, sigla: 'DeSTDA', regra: 'dia 28 do mês seguinte, ou o primeiro dia útil depois',
    data: am => depois(maisMeses(am, 1) + '-28') },                                                       // IN DRP 45/1998 (RS); as perguntas da Receita Estadual, a 4
  { nome: /^EFD[ -]?REINF/, sigla: 'EFD-Reinf', regra: 'dia 15 do mês seguinte, ou o primeiro dia útil depois',
    data: am => depois(maisMeses(am, 1) + '-15', { federal: true }) },                                   // IN RFB 2.043/2021, art. 6º
  { nome: /^EFD[ -]?CONTRIBUIC/, sigla: 'EFD-Contribuições', regra: '10º dia útil do 2º mês seguinte',
    data: am => nUtil(maisMeses(am, 2), 10) },                                                            // IN RFB 1.252/2012, art. 7º
  { nome: /^MIT\b/, sigla: 'MIT', regra: 'último dia útil do mês seguinte, com a DCTFWeb',
    data: am => ultimoUtil(maisMeses(am, 1)) },                                                           // IN RFB 2.237/2024, na redação da 2.248/2025
  { nome: /^DCTF ?WEB\b/, sigla: 'DCTFWeb', regra: 'último dia útil do mês seguinte',
    data: am => ultimoUtil(maisMeses(am, 1)) },
  { nome: /^EFD (FISCAL )?ICMS/, sigla: 'EFD ICMS/IPI', regra: 'dia 15 do mês seguinte, ou o primeiro dia útil depois',
    data: am => depois(maisMeses(am, 1) + '-15') },                                                       // IN DRP 45/1998 (RS), Título I, Cap. LI, 3.4
  { nome: /^GIA\b/, sigla: 'GIA', regra: 'dia 15 do mês seguinte, ou o primeiro dia útil depois',
    data: am => depois(maisMeses(am, 1) + '-15') },
  { nome: /^RETENCOES FEDERAIS\b/, sigla: 'retenções federais', regra: 'dia 20 do mês seguinte, ou o dia útil antes',
    data: am => antes(maisMeses(am, 1) + '-20') },                                                        // Lei 11.196/2005, art. 70; Lei 10.833/2003, art. 35
  { nome: /^ICMS - ANTECIPACAO\/SUBSTITUICAO/, sigla: 'ICMS da antecipação e da ST', regra: 'dia 23 do 2º mês seguinte, ou o primeiro dia útil depois',
    data: am => depois(maisMeses(am, 2) + '-23') },                                                       // as perguntas da DeSTDA (RS), a 11 e a 12
  { nome: /^IRPJ E CSLL\b/, sigla: 'IRPJ e CSLL do trimestre', regra: 'último dia útil do mês seguinte ao trimestre',
    data: am => (+am.slice(5, 7) % 3 === 0 ? ultimoUtil(maisMeses(am, 1)) : null) },                      // Lei 9.430/1996, art. 5º
  { nome: /^DEFIS\b/, sigla: 'DEFIS', regra: '31 de março do ano seguinte', ano: a => (a + 1) + '-03-31' },  // LC 123, art. 25; Res. CGSN 140, art. 72
  { nome: /^ECD\b/, sigla: 'ECD', regra: 'último dia útil de junho do ano seguinte', ano: a => ultimoUtil((a + 1) + '-06') },   // IN RFB 2.003/2021, art. 5º
  { nome: /^ECF\b/, sigla: 'ECF', regra: 'último dia útil de julho do ano seguinte', ano: a => ultimoUtil((a + 1) + '-07') },   // IN RFB 2.004/2021, art. 3º
  { nome: /^DASN\b/, sigla: 'DASN-SIMEI', regra: '31 de maio do ano seguinte', ano: a => (a + 1) + '-05-31' },                  // LC 123, art. 25; Res. CGSN 140, art. 109
  parcela(/^EMISSAO DA GUIA DE PARCELAMENTOS? - SIMPLES NACIONAL\b/, 'parcela do Simples'),                                    // a agenda tributária da Receita (12/2026: dia 30)
  parcela(/^EMISSAO DA GUIA DE PARCELAMENTOS? - MEI\b/, 'parcela do MEI'),                                                     // as perguntas da Receita sobre o parcelamento do MEI, a 6 e a 9
  parcela(/^EMISSAO DA GUIA DE PARCELAMENTOS? - ECAC\b/, 'parcela do e-CAC'),                                                  // IN RFB 2.063/2022, arts. 11, § 1º, I, e 18
  parcela(/^EMISSAO DA GUIA DE PARCELAMENTOS? PGFN\b/, 'parcela da PGFN'),                                                     // Portaria PGFN 448/2019, arts. 11 e 18, I
];
// o que acontece depois do dia da lei: a declaração tem multa; a parcela, o fim dela
const FIM = 'tem multa';

// O prazo legal de uma tarefa: { data: 'AAAA-MM-DD', sigla, comp, regra, de, fim }, ou null (a obrigação sem prazo da lei
// aqui, a tarefa avulsa, a competência que falta). A competência é a fiscal da tarefa: 'MM/AAAA', ou 'AAAA' na anual; na
// parcela, o comp é o mês dela.
// A lista da Agenda pergunta por cada tarefa várias vezes a cada desenho: a conta de cada nome e competência fica guardada.
const guardados = new Map();
export function prazoLegal(tarefa) {
  const titulo = tarefa && tarefa.titulo, comp = String((tarefa && tarefa.competencia_fiscal) ?? '').trim();
  if (!titulo || !comp) return null;
  const chave = titulo + '|' + comp;
  if (!guardados.has(chave)) guardados.set(chave, contar(semAcento(titulo), comp));
  return guardados.get(chave);
}
function contar(nome, comp) {
  const r = REGRAS.find(x => x.nome.test(nome));
  if (!r) return null;
  const mes = /^(0[1-9]|1[0-2])\/(20\d{2})$/.exec(comp), ano = /^(20\d{2})$/.exec(comp);
  const data = r.data && mes ? r.data(mes[2] + '-' + mes[1]) : r.ano && ano ? r.ano(+ano[1]) : null;
  if (!data) return null;
  const am = r.comp && mes ? r.comp(mes[2] + '-' + mes[1]) : '';
  return { data, sigla: r.sigla, comp: am ? am.slice(5) + '/' + am.slice(0, 4) : comp, regra: r.regra, de: r.de || 'de ', fim: r.fim || FIM };
}

const nome = l => l.sigla + ' de ' + l.comp;
// o fim das que passam do dia, sem repetir: "tem multa", "a parcela fica em atraso…" ou os dois
const fins = ls => [...new Set(ls.map(l => l.fim))].sort((a, b) => (a === FIM ? -1 : b === FIM ? 1 : 0)).join('; ');
const diaTxt = iso => fmtData(iso) + ' (' + diaSemana(iso).replace('-feira', '') + ')';

// A situação de uma tarefa contra o dia da lei, com o prazo que ela vai ter: 'passou' (o dia da lei ficou pra trás),
// 'passa' (o prazo novo é depois dele) ou 'cabe'; null sem prazo legal
export function contraALei(legal, prazo, hoje) {
  if (!legal) return null;
  if (isoValida(hoje) && legal.data < hoje) return 'passou';
  return isoValida(prazo) && prazo > legal.data ? 'passa' : 'cabe';
}

// A linha embaixo da data, pra uma ou várias tarefas: { nivel: 'passou' | 'passa' | 'cabe', texto }, ou null quando
// nenhuma tem prazo da lei. Diz primeiro o que passa; o que já passou, à parte; sem nenhum dos dois, só o dia da lei.
const ATE = 3;
const JA_FEITO = 'Se já foi feito, é só concluir.';
export function avisoDoPrazoLegal(tarefas, prazo, hoje) {
  const grupos = new Map();
  (tarefas || []).forEach(t => {
    const l = prazoLegal(t);
    if (!l) return;
    const chave = l.sigla + '|' + l.comp, g = grupos.get(chave) || { l, n: 0, como: contraALei(l, prazo, hoje) };
    g.n++;
    grupos.set(chave, g);
  });
  if (!grupos.size) return null;
  const doJeito = como => [...grupos.values()].filter(g => g.como === como).sort((a, b) => a.l.data.localeCompare(b.l.data) || nome(a.l).localeCompare(nome(b.l)));
  const lista = gs => gs.slice(0, ATE).map(g => nome(g.l) + ', ' + diaTxt(g.l.data)).join(' · ') + (gs.length > ATE ? ' · e mais ' + (gs.length - ATE) : '');
  const passa = doJeito('passa'), passou = doJeito('passou'), cabe = doJeito('cabe');
  if (passa.length) {
    return { nivel: 'passa', texto: 'Passa do prazo legal: ' + lista(passa) + '. Depois desse dia, ' + fins(passa.map(g => g.l)) + '.'
      + (passou.length ? ' E já passou o ' + passou[0].l.de + passou.slice(0, ATE).map(g => nome(g.l)).join(', ') + (passou.length > ATE ? ' e mais ' + (passou.length - ATE) : '') + '.' : '') };
  }
  if (passou.length) return { nivel: 'passou', texto: 'O prazo legal já passou: ' + lista(passou) + '. ' + JA_FEITO };
  return { nivel: 'cabe', texto: 'Prazo legal: ' + lista(cabe) + '.' };
}

// O pedaço que vai no fim do aviso de baixo ("Foi pra amanhã."): só quando a data nova passa do dia da lei
export function curtoDoLegal(tarefas, prazo, hoje) {
  const passam = (tarefas || []).map(prazoLegal).filter(l => contraALei(l, prazo, hoje) === 'passa');
  if (!passam.length) return '';
  const dias = [...new Set(passam.map(l => l.data))].sort();
  return ' Passa do prazo legal' + (dias.length === 1 ? ', ' + fmtData(dias[0]).slice(0, 5) : '') + (tarefas.length > 1 ? ' (' + passam.length + ' de ' + tarefas.length + ')' : '') + '.';
}

// a cor de cada nível (as de estado do style.css)
export const corDoNivel = nivel => (nivel === 'cabe' ? 'var(--text-dim)' : nivel === 'passa' ? 'var(--err)' : 'var(--warn)');

// A etiqueta da tarefa aberta na lista: só quando pede atenção — o dia da lei ficou pra trás, é hoje ou é o próximo dia
// útil, ou o prazo da tarefa é depois dele. { nivel, chip, titulo } ou null.
export function etiquetaDoLegal(tarefa, hoje) {
  if (!tarefa || tarefa.status === 'concluida') return null;
  const l = prazoLegal(tarefa);
  if (!l || !isoValida(hoje)) return null;
  const como = contraALei(l, String(tarefa.prazo || '').slice(0, 10), hoje), dia = fmtData(l.data).slice(0, 5);
  const inteiro = 'O prazo legal ' + l.de + nome(l) + (como === 'passou' ? ' foi ' : ' é ') + diaTxt(l.data) + ': ' + l.regra + '.';
  if (como === 'passou') return { nivel: como, chip: 'Prazo legal foi ' + dia, titulo: inteiro + ' ' + JA_FEITO };
  if (l.data === hoje) return { nivel: 'perto', chip: 'Prazo legal hoje', titulo: inteiro + ' Depois de hoje, ' + l.fim + '.' };
  if (l.data === depois(somaDias(hoje, 1))) return { nivel: 'perto', chip: 'Prazo legal ' + (l.data === somaDias(hoje, 1) ? 'amanhã' : dia), titulo: inteiro + ' Depois desse dia, ' + l.fim + '.' };
  if (como === 'passa') return { nivel: como, chip: 'Prazo legal ' + dia, titulo: inteiro + ' O prazo desta tarefa é depois dele. Depois desse dia, ' + l.fim + '.' };
  return null;
}

// O grupo da lista (as que faltam, juntas): o dia da lei das que pedem atenção. Com todas no mesmo caso, a própria
// etiqueta; senão, quantas ("2 com prazo legal em 16/11"). O total é o das que faltam no grupo. O porquê, no título
// (porqueDoGrupo): o que acontece depois do dia, na declaração e na parcela.
export function porqueDoGrupo(abertas) {
  const ls = (abertas || []).map(prazoLegal).filter(Boolean);
  return ls.length ? 'O dia em que ela vence pela lei: depois dele, ' + fins(ls) + '. ' + JA_FEITO : '';
}
export function grupoDoLegal(abertas, hoje, total = (abertas || []).length) {
  const conta = new Map();
  (abertas || []).forEach(t => {
    const e = etiquetaDoLegal(t, hoje);
    if (!e) return;
    const g = conta.get(e.chip) || { n: 0, dia: fmtData(prazoLegal(t).data).slice(0, 5) };
    g.n++;
    conta.set(e.chip, g);
  });
  return [...conta].map(([chip, g]) => (g.n === total ? chip : g.n + ' com prazo legal em ' + g.dia));
}
