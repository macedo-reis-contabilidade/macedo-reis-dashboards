// ============================================================================
// MACEDO & REIS — O Comparativo da empresa que fica sem o Simples (29/12/2026, o caso que a Thalia trouxe, pelo Samuel: a
// empresa excluída do Simples que não se regularizou, em que "o sentido do comparativo é mostrar a ela como vai ser a
// situação ano que vem, e não mostrar qual regime é melhor").
// A marca fica no estudo (entrada.semSimples: o ano em que o Simples não é opção) e quem põe é a equipe, na tela ou na janela
// da apresentação. Com ela, no ano da escolha:
// - o Simples sai das opções: a tela diz como ficam os impostos no regime que sobra, contra o que a empresa paga hoje, sem
//   "mais barato"; com dois regimes na conta (o Presumido e o Real), a escolha é só entre eles, pelo caminho deles;
// - o Simples segue na conta dos últimos 12 meses (o que ela paga hoje) e, no ano seguinte, só como "se voltar";
// - os prazos trocam a saída (que não depende mais dela) pela volta: a opção do ano seguinte, em setembro;
// - a apresentação pro cliente é a de comparativo-como-fica.js.
// A Receita dá a dica: o relatório de situação fiscal que a ponte lê traz os períodos do Simples, e o que termina antes do
// ano da escolha aparece na tela (fimDoSimples). É só a dica: o relatório lido antes do fim do período não diz se a opção do
// ano seguinte foi aceita, e quem marca é a pessoa.
// A conta é a mesma de sempre (contaDoEstudo), lida por cima: os módulos dela (comparativo-motor, -estudo, -roteiro e
// -dados) vão junto na função `assistente` num commit fixado, e nada aqui muda neles. Só a página e a janela importam daqui.
// ============================================================================
import { REGIMES, ROTULO_REGIME, resumoDaDecisao } from './comparativo-motor.js';
import { contaDoEstudo, avisosDoEstudo, resumoParaGravar } from './comparativo-estudo.js';
import { roteiroDoEstudo, precisaoDoEstudo } from './comparativo-roteiro.js';
import { janelaDaEntrada } from './rt-prazos.js';
import { isoValida, fmtData } from './rescisao-datas.js';

const R = ROTULO_REGIME;
const brl = v => (Number(v) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const pct = (v, d = 1) => (Number(v) || 0).toLocaleString('pt-BR', { maximumFractionDigits: d });

// ---------- a marca ----------
// o ano da escolha do estudo: o seguinte ao dos últimos 12 meses (o motor começa em 2026)
export const anoDaEscolha = entrada => (Number(entrada && entrada.anoBase) || 2026) + 1;
// o ano marcado no estudo (null = sem a marca)
export function anoSemSimples(entrada) {
  const a = Number(entrada && entrada.semSimples);
  return Number.isInteger(a) && a >= 2027 && a <= 2100 ? a : null;
}
// a marca só faz sentido na empresa que é do Simples hoje (em qualquer comparativo: no Presumido × Real, ela tira a saída do
// Simples dos prazos e dos passos, e o que a empresa paga hoje entra na leitura)
export const podeFicarSemSimples = entrada => !!entrada && entrada.regimeAtual === 'simples';
export const marcadoSemSimples = entrada => podeFicarSemSimples(entrada) && anoSemSimples(entrada) === anoDaEscolha(entrada);

// ---------- a dica da Receita ----------
// leitura: a mais nova do relatório de situação fiscal ({ relatorio_em, simples: [{ de, ate }] }, de receita_debitos). Volta
// { ate, relatorio } quando o último período do Simples termina antes do ano da escolha; null quando segue aberto, quando a
// Receita não diz nada ou sem a leitura
export function fimDoSimples(leitura, ano) {
  const ps = leitura && Array.isArray(leitura.simples) ? leitura.simples.filter(p => p && (isoValida(p.de) || isoValida(p.ate))) : [];
  if (!ps.length) return null;
  const ultimo = ps.slice().sort((a, b) => String(a.de || '').localeCompare(String(b.de || '')) || String(a.ate || '9999').localeCompare(String(b.ate || '9999'))).pop();
  if (ps.some(p => !p.ate) || !isoValida(ultimo.ate)) return null;       // um período aberto: ela segue no Simples
  const ate = ps.map(p => p.ate).sort().pop();
  if (ate >= ano + '-01-01') return null;
  return { ate, relatorio: isoValida(leitura.relatorio_em) ? leitura.relatorio_em : null };
}
// a frase da dica, na tela
export const textoDoFim = f => (f ? 'A Receita mostra o Simples dela só até ' + fmtData(f.ate) + (f.relatorio ? ', no relatório de ' + fmtData(f.relatorio) : '') + '.' : '');

// ---------- a conta ----------
// a conta que a tela mostra: a do estudo e, com a marca, a leitura dela sem o Simples. args: os de contaDoEstudo
export function contaDaTela(args) {
  const conta = contaDoEstudo(args);
  return conta.comparacao && marcadoSemSimples(args.entrada) && conta.comparacao.anoDecisao === anoSemSimples(args.entrada) ? contaSemSimples(conta, args) : conta;
}

// o Simples de um ano em que ele não é opção: sem conta na comparação, com o que seria guardado à parte
const semOpcao = (x, motivo) => ({ ...x, disponivel: false, semOpcao: true, motivo, seria: x && x.disponivel && x.total != null ? x.total : null, avisos: [] });

function contaSemSimples(conta, args) {
  const sobram = REGIMES.filter(g => g !== 'simples' && conta.regimes.includes(g)), comSimples = conta.regimes.includes('simples');
  if (!sobram.length) return conta;
  // o que ela paga hoje vem da conta com o Simples (no Presumido × Real ele não está na comparação escolhida)
  const inteira = comSimples ? conta : contaDoEstudo({ ...args, objetivo: 'todos' });
  if (!inteira.comparacao) return conta;
  const c = inteira.comparacao, ano = c.anoDecisao;
  const um = sobram.length === 1 ? sobram[0] : null;
  // com o Presumido e o Real na conta, a escolha é a dos dois: a conta, o caminho e as premissas do comparativo deles
  const par = um ? null : comSimples ? contaDoEstudo({ ...args, objetivo: 'presumido_real' }) : conta;
  if (par && !par.comparacao) return conta;
  const base = par ? par.comparacao : c;
  const anos = base.anos.map((r, i) => {
    const s = c.anos[i].simples;
    if (r.k === 0) return { ...r, simples: s, ordem: c.anos[i].ordem, melhor: comSimples ? c.anos[i].melhor : r.melhor };
    const ordem = r.ordem.filter(g => g !== 'simples');
    return { ...r, simples: semOpcao(s, r.ano === ano ? 'A empresa foi excluída do Simples.' : 'Só se voltar: a opção para ' + r.ano + ' vai de ' + janelaDaEntrada(r.ano) + '.'), ordem, melhor: ordem[0] || null };
  });
  const rDec = anos.find(r => r.ano === ano);
  const comparacao = { ...base, entrada: c.entrada, anos, decisao: resumoDaDecisao(c.entrada, rDec) };
  if (!comparacao.decisao) return conta;
  // a volta: no ano seguinte, se a conta põe o Simples nele e o cadastro não o impede
  const seguinte = anos.find(r => r.ano === ano + 1), g = comparacao.decisao.melhor;
  const impedida = !!(args.vedacoes && args.vedacoes.vedado);
  const volta = seguinte ? { ano: ano + 1, janela: janelaDaEntrada(ano + 1), simples: seguinte.simples.seria, regime: seguinte[g].disponivel ? seguinte[g].total : null, impedida } : null;
  const hoje = anos.find(r => r.k === 0);
  const nova = {
    ...conta, comparacao, limite: null, vedado: null,
    semSimples: { ano, regime: g, um, outro: comparacao.decisao.segundo, hoje: { total: hoje.simples.total, aliquota: hoje.simples.aliquota, receita: hoje.receita }, volta },
    testes: par ? par.testes : [], muda: par ? par.muda : [], dre: par ? par.dre : conta.dre
  };
  nova.roteiro = par ? par.roteiro : roteiroDeUmSo(conta, args, comparacao);
  nova.roteiro = comOsTextos(nova.roteiro, nova);
  nova.precisao = precisaoDoEstudo(nova.roteiro);
  nova.avisos = par ? par.avisos : avisosDoEstudo({ notas: args.notas || [], entrada: args.entrada, comparacao });
  nova.prazos = prazosSemSimples(conta.prazos, nova.semSimples);
  return nova;
}

// o roteiro com um regime só na conta: nada mais troca o regime, então nenhuma premissa decide (os testes ficam de fora), e
// saem as missões que só respondiam se ela pode ficar no Simples (os impedimentos do cadastro e o limite)
const SO_DO_SIMPLES = ['vedacoes', 'limite'], FONTES_SO_DO_SIMPLES = ['socios', 'grupo'];
function roteiroDeUmSo(conta, args, comparacao) {
  const rot = roteiroDoEstudo({ entrada: args.entrada, origens: args.origens || {}, comparacao, testes: [], situacao: null, serie: args.serie || null, socios: args.socios ?? null,
    achadas: (args.grupoSeries || []).length, grupoFora: args.grupoFora || [], conferencia: args.conferencia || null, hoje: args.hoje || null, objetivo: conta.objetivo, vedacoes: args.vedacoes || null,
    contabil: args.contabil || null, atividade: args.atividade || null, resultadoPonte: args.resultadoPonte || null });
  const vale = m => m.peso !== 'detalhe', feita = m => m.estado === 'feita';
  const fases = rot.fases.map(f => {
    const missoes = f.missoes.filter(m => !SO_DO_SIMPLES.includes(m.id)).map(m => (m.id === 'crescimento' && m.peso === 'decide' ? { ...m, peso: 'importa' } : m));
    const valem = missoes.filter(vale), extras = missoes.filter(m => !vale(m));
    return { ...f, missoes, fontes: (f.fontes || []).filter(x => !FONTES_SO_DO_SIMPLES.includes(x.id)), feitas: valem.filter(feita).length, total: valem.length,
      extras: extras.length, extrasFeitas: extras.filter(feita).length, concluida: valem.every(feita) };
  });
  const f4 = fases[fases.length - 1];
  f4.concluida = fases.slice(0, -1).every(f => f.concluida);
  const aberta = fases.findIndex(f => !f.concluida), faseAtual = aberta === -1 ? fases.length - 1 : aberta;
  const missoes = fases.flatMap(f => f.missoes), valem = missoes.filter(vale), extras = missoes.filter(m => !vale(m));
  const passos = rot.passos.filter(p => !SO_DO_SIMPLES.includes(p.id)).map(p => (p.id === 'crescimento' && p.peso === 'decide' ? { ...p, peso: 'importa' } : p));
  const pendentes = passos.filter(p => p.estado !== 'feito'), decidem = pendentes.filter(p => p.peso === 'decide');
  return { ...rot, fases, faseAtual, passos, pendentes: pendentes.length, proximo: pendentes.find(p => p.fase === fases[faseAtual].id) || pendentes[0] || null,
    provisorio: decidem.length > 0, decidem: decidem.length, pronto: f4.concluida, feitas: valem.filter(feita).length, total: valem.length, extras: extras.length, extrasFeitas: extras.filter(feita).length };
}
// os textos das fases com a marca: a primeira não pergunta mais se ela pode ficar no Simples, e o veredito é como fica
function comOsTextos(rot, conta) {
  const ano = conta.semSimples.ano;
  return { ...rot, fases: rot.fases.map(f => {
    if (f.id === 'simples') return { ...f, titulo: 'A receita e o Simples', objetivo: 'A receita dos 12 meses. O Simples não é opção em ' + ano + ': ele fica só como o que a empresa paga hoje.',
      conquista: f.concluida ? 'O Simples não é opção em ' + ano + ': a empresa foi excluída.' : f.conquista, alerta: f.concluida };
    if (f.id === 'premissas' && f.concluida && conta.semSimples.um) return { ...f, conquista: 'O que ficou no padrão está conferido.' };
    if (f.id === 'veredito') return { ...f, titulo: 'Como fica', objetivo: 'Com as missões que decidem cumpridas, os impostos de ' + ano + ' fora do Simples.', conquista: f.concluida ? fraseSemSimples(conta) : f.conquista };
    return f;
  }) };
}

// ---------- os textos da tela ----------
// "Em 2027, fora do Simples, a empresa fica no Lucro Presumido: R$ X de tributos no ano (24,9% da receita), R$ Y por mês em
// média. Hoje, no Simples, são R$ Z por mês (8% da receita)."
export function fraseSemSimples(conta) {
  const s = conta && conta.semSimples;
  if (!s) return '';
  const r = conta.comparacao.anos.find(x => x.ano === s.ano), x = r[s.regime], o = s.outro ? r[s.outro] : null;
  return 'Em ' + s.ano + ', fora do Simples, a empresa fica no ' + R[s.regime] + ': ' + brl(x.total) + ' de tributos no ano (' + pct(x.aliquota * 100) + '% da receita), ' + brl(x.total / 12) + ' por mês em média.'
    + (o ? ' É o mais barato dos dois que ela pode ter: no ' + R[s.outro] + ' seriam ' + brl(o.total) + '.' : '')
    + (s.hoje.total != null ? ' Hoje, no Simples, são ' + brl(s.hoje.total / 12) + ' por mês (' + pct(s.hoje.aliquota * 100) + '% da receita).' : '');
}
// os prazos: sai o que é da saída do Simples (ela já saiu) e entra a volta
function prazosSemSimples(prazos, s) {
  const out = (prazos || []).filter(p => !/^Sair do Simples|^IBS\/CBS por fora|^Comunicar a exclusão/.test(p.titulo));
  if (s.volta) out.push({ titulo: 'Voltar ao Simples em ' + s.volta.ano, texto: 'O pedido vai de ' + s.volta.janela + ', no Portal do Simples, com as pendências que levaram à exclusão regularizadas (LC 123, art. 16, na redação da LC 214, e art. 17, V).'
    + (s.volta.impedida ? ' Antes, a empresa precisa tirar os impedimentos do cadastro.' : '') });
  return out;
}
// o resumo gravado com o estudo: o de sempre, com a marca (o mais barato já é o dos regimes que ela pode ter)
export function resumoDaTela(conta) {
  const r = conta && conta.comparacao ? resumoParaGravar(conta.comparacao) : null;
  return r && conta.semSimples ? { ...r, semSimples: conta.semSimples.ano } : r;
}
