// ============================================================
// MACEDO & REIS — A empresa num relance (20/12/2026, nas melhorias que o Samuel pediu: "coisas mais úteis da tua parte,
// até novidades mesmo, melhorias"; o "ligar as coisas" da regra 2d). A faixa do alto da ficha da empresa
// (clientes/editar.html): o que está atrasado, vencendo ou pedindo atenção nela, em todo o sistema — as tarefas, o vigia,
// a carteira, os boletos em atraso, o certificado digital, os alvarás, a Receita, a contabilidade, as compras do ano contra o faturamento (no
// Simples, 22/12/2026), a transição e o que falta no cadastro —,
// cada um com o caminho pra tela dele, já na empresa. Só lê, sem DDL.
//  • A leitura (lerRelance): consultas pequenas, todas da empresa, ao mesmo tempo; a que falha não vira "nada" (a regra
//    2f): o chip dela não aparece, e a faixa diz o que não veio, com o Tentar de novo.
//  • Os chips (chipsDoRelance, puro): o vermelho (err) e o amarelo (warn) primeiro, depois a informação (info); sem
//    nada atrasado nem vencendo, e tudo lido, o verde (ok) diz isso.
//  • O desenho (htmlDoRelance): tudo escapado (o nome do alvará e do titular vêm do banco).
// ============================================================
import { situacao as situacaoDoCertificado, prazoEmPalavras, fmtData } from './certificados.js';
import { vencido as alvaraVencido, venceAte as alvaraVenceAte, emRenovacao, encaminhado, ehDosBombeiros } from './alvaras-abas.js';
import { resumoDaEmpresa, textoDeMeses } from './contabil-controle.js';
import { prazoDaTransicao, rotuloDoTipo } from './transicao-tipos.js';
import { rotuloDaRegra } from './vigia.js';
import { faltasNoCadastro, textoDasFaltas, fraseDasFaltas } from './cadastro-faltas.js';
import { COLUNAS_DO_PAGAMENTO, semAsColunas, historicoDePagamento, textoDoHistorico } from './boletos-pagos.js';
import { valorLido, itensSemValor } from './receita-ficha.js';
import { comprasDoAno, textoDasCompras, anoDasCompras, CAMPOS_DAS_COMPRAS, LIMITE_DAS_COMPRAS } from './compras-do-ano.js';

/** Quantos dias antes o alvará, a procuração da Receita e o certificado entram como "vencendo" (o certificado, pelo
 *  AVISO_DIAS de certificados.js, que também é 30). */
export const DIAS_VENCENDO = 30;
/** No máximo quantos chips de alvará e de certificado (os mais urgentes primeiro). */
export const MAX_POR_TIPO = 3;
/** As pendências da Receita valem do relatório de situação fiscal dos últimos 45 dias (a regra do vigia). */
export const DIAS_DO_RELATORIO = 45;

const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const dia = v => String(v || '').slice(0, 10);
const diaValido = d => /^\d{4}-\d{2}-\d{2}$/.test(d);
const utc = d => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10));
/** Dias de a até b ('AAAA-MM-DD'); null se alguma não é data. */
export const diasEntre = (a, b) => (diaValido(dia(a)) && diaValido(dia(b)) ? Math.round((utc(dia(b)) - utc(dia(a))) / 864e5) : null);
/** A data mais n dias. */
export const somarDias = (d, n) => new Date(utc(d) + n * 864e5).toISOString().slice(0, 10);
/** 'AAAA-MM' (ou 'AAAA-MM-DD') em 'MM/AAAA'. */
export const mesAno = v => { const m = /^(\d{4})-(\d{2})/.exec(String(v || '')); return m ? m[2] + '/' + m[1] : ''; };
const plural = (n, um, varios) => n + ' ' + (n === 1 ? um : varios);
/** "vence hoje", "vence amanhã", "vence em 12 dias" (sem o "venceu": o vencido tem o texto dele). */
const venceEm = d => (d === 0 ? 'vence hoje' : d === 1 ? 'vence amanhã' : 'vence em ' + d + ' dias');
/** O nome do alvará sem o que vem entre parênteses no fim ("Alvará Sanitário (Vigilância Sanitária)" vira "Alvará
 *  Sanitário"); o dos Bombeiros (APPCI, AVCB…), "Alvará dos Bombeiros". */
export const nomeDoAlvara = a => (a && ehDosBombeiros(a) ? 'Alvará dos Bombeiros'
  : String((a && a.tipo) || '').replace(/\s*\([^)]*\)\s*$/, '').trim() || 'Alvará');

/** As tarefas da empresa: { abertas, atrasadas } (as contagens da ficha). */
export function chipsDasTarefas(t) {
  if (!t || !(t.abertas > 0)) return [];
  if (t.atrasadas > 0) {
    return [{ tom: 'err', chave: 'tarefas', acao: 'historico', texto: plural(t.atrasadas, 'tarefa atrasada', 'tarefas atrasadas'),
      titulo: plural(t.abertas, 'tarefa em aberto', 'tarefas em aberto') + ' nesta empresa. Abre o Histórico.' }];
  }
  return [{ tom: 'info', chave: 'tarefas', acao: 'historico', texto: plural(t.abertas, 'tarefa em aberto', 'tarefas em aberto'), titulo: 'Abre o Histórico.' }];
}

/** Os avisos abertos do vigia desta empresa (os que quem entrou pode ver: a regra do banco tira os dos sócios), fora os
 *  que outro chip da faixa já mostra (cobertos: quantos ficaram de fora, pro título). */
export function chipsDoVigia(lista, cobertos = 0) {
  const l = (lista || []).filter(Boolean);
  if (!l.length) return [];
  const urgentes = l.filter(a => a.gravidade === 'alta').length;
  const regras = [...new Set(l.map(a => rotuloDaRegra(a.regra)).filter(Boolean))];
  const quais = regras.length ? regras.slice(0, 4).join(', ') + (regras.length > 4 ? ' e mais ' + (regras.length - 4) : '') + '. ' : '';
  return [{ tom: urgentes ? 'err' : 'warn', chave: 'vigia', acao: 'vigia', texto: plural(l.length, 'aviso do vigia', 'avisos do vigia'),
    titulo: (urgentes ? plural(urgentes, 'urgente', 'urgentes') + '. ' : '') + quais + (cobertos ? 'Fora os que já estão nesta faixa. ' : '')
      + 'Abre o cartão do vigia desta empresa.' }];
}

/**
 * As regras do vigia que outro chip da faixa já mostra, pelo mesmo assunto: com o chip na faixa, o aviso sai da conta do
 * vigia (sem dizer a mesma coisa duas vezes). O alvará e o certificado, pelo id (o ref_id do aviso); a Receita, pelo
 * chip — e o aviso urgente das pendências (o parcelamento em atraso, a intimação) deixa o chip vermelho, que só o vigia
 * sabe a gravidade. Em 20/12/2026, 47 das empresas com aviso do vigia tinham o das pendências na Receita.
 */
export const COBERTAS = {
  alvara_vencendo: { chave: 'alvara', porRef: true },
  certificado_vencendo: { chave: 'certificado', porRef: true },
  receita_pendencia: { chave: 'pendencias', urgente: true },
  receita_autorizacao_vencendo: { chave: 'procuracao' },
  receita_sem_autorizacao: { chave: 'procuracao' }
};
/** O chip da faixa que já mostra o aviso do vigia, ou null. */
export function chipQueCobre(a, chips) {
  const c = a && COBERTAS[a.regra];
  if (!c) return null;
  return (chips || []).find(x => x.chave === c.chave && (!c.porRef || (x.ref && String(x.ref) === String(a.ref_id)))) || null;
}

/** A carteira: a saída (marcada ou já passada) e, sem ela, desde quando. Sem a linha (a pessoa do IRPF), nada. */
export function chipsDaCarteira(c, hoje) {
  if (!c) return [];
  const saida = dia(c.saida);
  if (diaValido(saida) && saida <= hoje) return [{ tom: 'warn', chave: 'carteira', texto: 'Saiu da carteira em ' + fmtData(saida) }];
  if (diaValido(saida)) return [{ tom: 'warn', chave: 'carteira', texto: 'Sai da carteira em ' + fmtData(saida), titulo: 'Até lá, segue na carteira.' }];
  return diaValido(dia(c.entrada)) ? [{ tom: 'info', chave: 'carteira', texto: 'Na carteira desde ' + mesAno(c.entrada) }] : [];
}

/** Os boletos que ela deve, pelo Conta Azul (boletos-pagos.js): o vencido há mais de 5 dias e em aberto lá. Sem o valor: a
 *  ficha é de toda a equipe. O caminho é a tela Boletos, no mês do mais antigo. */
export function chipsDosBoletos(linhas, hoje) {
  const h = historicoDePagamento(linhas, hoje);
  if (!h || !h.devendo.length) return [];
  const t = textoDoHistorico(h);
  return [{ tom: 'err', chave: 'boletos', href: '../financeiro-boletos.html?competencia=' + encodeURIComponent(h.devendo[0].competencia), texto: t.curto, titulo: t.longo }];
}

/** Os certificados digitais acompanhados: o vencido e o que vence em 30 dias; sem eles, o próximo a vencer, como informação. */
export function chipsDosCertificados(lista, hoje) {
  const acomp = (lista || []).filter(c => c && c.acompanhar !== false && diaValido(dia(c.validade)))
    .sort((a, b) => dia(a.validade).localeCompare(dia(b.validade)));
  const chip = (c, tom, texto) => ({ tom, chave: 'certificado', ref: c.id, href: '../societario-certificados.html?c=' + encodeURIComponent(c.id), texto,
    titulo: [c.titular, 'validade ' + fmtData(c.validade)].filter(Boolean).join(' · ') });
  const nome = c => 'Certificado ' + (c.tipo === 'A1' || c.tipo === 'A3' ? c.tipo : 'digital');
  const alertas = acomp.filter(c => ['vencido', 'vence30'].includes(situacaoDoCertificado(c, hoje)));
  if (alertas.length) {
    return alertas.slice(0, MAX_POR_TIPO).map(c => chip(c, situacaoDoCertificado(c, hoje) === 'vencido' ? 'err' : 'warn', nome(c) + ' ' + prazoEmPalavras(c, hoje)));
  }
  return acomp.length ? [chip(acomp[0], 'info', nome(acomp[0]) + ' até ' + fmtData(acomp[0].validade))] : [];
}

/** Os alvarás: o vencido (em renovação, amarelo), o que vence em 30 dias e o primeiro, encaminhado e ainda não emitido.
 *  O dos Bombeiros nunca é vermelho: o escritório só avisa o cliente. */
export function chipsDosAlvaras(lista, hoje) {
  const em30 = somarDias(hoje, DIAS_VENCENDO);
  const out = [];
  const ord = (lista || []).filter(Boolean).slice().sort((a, b) => (dia(a.vencimento) || '9999').localeCompare(dia(b.vencimento) || '9999'));
  for (const a of ord) {
    const bomb = ehDosBombeiros(a);
    const titulo = [a.vencimento ? 'Vencimento ' + fmtData(dia(a.vencimento)) : '', bomb ? 'Dos Bombeiros: o escritório só avisa o cliente.' : ''].filter(Boolean).join('. ');
    const base = { chave: 'alvara', ref: a.id, href: '../societario-alvaras.html?a=' + encodeURIComponent(a.id), titulo };
    if (alvaraVencido(a, hoje)) {
      const renov = emRenovacao(a);
      out.push({ ...base, tom: bomb || renov ? 'warn' : 'err', texto: nomeDoAlvara(a) + ' vencido' + (renov ? ', em renovação' : '') });
    } else if (alvaraVenceAte(a, hoje, em30)) {
      out.push({ ...base, tom: 'warn', texto: nomeDoAlvara(a) + ' ' + venceEm(diasEntre(hoje, a.vencimento)) });
    } else if (encaminhado(a)) {
      out.push({ ...base, tom: 'info', texto: nomeDoAlvara(a) + ' encaminhado, aguardando a emissão' });
    }
  }
  return out.slice(0, MAX_POR_TIPO);
}

const dinheiro = v => 'R$ ' + Number(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
/** A Receita (pela ponte): a procuração vencida ou vencendo e as pendências do relatório de situação fiscal, com quanto
 *  está em aberto quando a leitura do mesmo relatório já existe (r.debitos, a linha da receita_debitos; 22/12/2026). A
 *  empresa sem procuração não vira aviso (decisão do Samuel, 03/11/2026: o vigia também deixou de avisar). */
export function chipsDaReceita(r, hoje) {
  if (!r) return [];
  const out = [];
  const ate = dia(r.autorizacao_ate);
  if (r.autorizacao === 'vencida' || (r.autorizacao === 'ativa' && diaValido(ate) && ate < hoje)) {
    out.push({ tom: 'err', chave: 'procuracao', acao: 'receita', texto: 'Procuração da Receita vencida', titulo: diaValido(ate) ? 'Venceu em ' + fmtData(ate) + '.' : '' });
  } else if (r.autorizacao === 'ativa' && diaValido(ate) && diasEntre(hoje, ate) <= DIAS_VENCENDO) {
    out.push({ tom: 'warn', chave: 'procuracao', acao: 'receita', texto: 'Procuração da Receita ' + venceEm(diasEntre(hoje, ate)), titulo: 'Vence em ' + fmtData(ate) + '.' });
  }
  // as pendências do relatório dos últimos 45 dias (a regra do vigia, receita_pendencia): o mais antigo pode estar velho
  const rel = dia(r.situacao_fiscal_em);
  const recente = diaValido(rel) && diasEntre(rel, hoje) <= DIAS_DO_RELATORIO;
  const n = recente && Array.isArray(r.pendencias) ? r.pendencias.length : 0;
  if (n) {
    const quantas = plural(n, 'pendência na Receita', 'pendências na Receita'), lido = r.debitos && r.debitos.situacao === 'ok' ? valorLido(r.debitos) : null;
    const v = lido && lido.em === rel && lido.emAberto > 0 ? lido : null;
    out.push({ tom: 'warn', chave: 'pendencias', acao: 'receita', texto: v ? dinheiro(v.emAberto) + ' em aberto na Receita' : quantas,
      titulo: (v ? quantas + ' no relatório de situação fiscal de ' + fmtData(rel) + ', com multa e juros até esse dia' + (v.semValor ? ', fora ' + itensSemValor(v.semValor) : '') + '. '
        : 'No relatório de situação fiscal de ' + fmtData(rel) + '. ') + 'Abre a seção da Receita, aqui embaixo.', ...(v ? { debitos: true } : {}) });
  }
  return out;
}

/** A contabilidade (o Controle das contabilidades): o ano passado ainda aberto é o aviso; senão, até quando está feita. */
export function chipsDaContabilidade(c, hoje, clienteId) {
  const emp = c && c.empresa;
  if (!emp || emp.faz === false) return [];
  const r = resumoDaEmpresa(emp, c.meses || [], hoje);
  if (r.encerrada) return [];
  const href = '../contabil-controle.html?empresa=' + encodeURIComponent(clienteId);
  const anoPassado = String(+String(hoje).slice(0, 4) - 1);
  const feita = r.feitaAte ? 'Feita até ' + mesAno(r.feitaAte) + '. ' : 'Nenhum mês fechado ainda. ';
  const abertos = r.faltam ? plural(r.faltam, 'mês a fechar', 'meses a fechar') + ' até ' + mesAno(r.alvo) + '.' : '';
  if (r.abertos.some(m => m.startsWith(anoPassado + '-'))) {
    return [{ tom: 'warn', chave: 'contabil', href, texto: 'Contabilidade de ' + anoPassado + ' ainda aberta', titulo: feita + abertos }];
  }
  if (!r.feitaAte) return [];
  return [{ tom: 'info', chave: 'contabil', href, texto: 'Contabilidade feita até ' + mesAno(r.feitaAte), titulo: abertos }];
}

/** As compras do ano acima do que a lei do Simples aceita, 80% do que entrou (assets/js/compras-do-ano.js): o caminho é o
 *  perfil dela no Domínio, com a conta e o que fazer. d = { linhas, cliente } (dominio_mensal do ano e o cadastro). */
export function chipsDasCompras(d, hoje, clienteId) {
  const c = d && d.cliente ? comprasDoAno({ linhas: d.linhas, regime: d.cliente.regime_tributario, abertura: d.cliente.data_abertura, hoje }) : null;
  if (!c || !c.acima) return [];
  return [{ tom: 'warn', chave: 'compras', href: '../integracao-dominio.html?empresa=' + encodeURIComponent(clienteId), texto: textoDasCompras(c),
    titulo: 'Pelas notas no Domínio, de ' + mesAno(c.de) + ' a ' + mesAno(c.ate) + '. A lei do Simples aceita até ' + LIMITE_DAS_COMPRAS + '% no ano, fora o aumento de estoque (LC 123, art. 29, X).' }];
}

/** As transições em andamento da empresa (a de entrada, a de saída…), com o dia ou o que falta. */
export function chipsDasTransicoes(lista, hoje) {
  return (lista || []).filter(t => t && t.id && t.status !== 'concluida').map(t => {
    const p = prazoDaTransicao(t, hoje);
    return { tom: p.alerta ? 'warn' : 'info', chave: 'transicao', href: '../comercial-transicao.html?transicao=' + encodeURIComponent(t.id),
      texto: 'Transição (' + rotuloDoTipo(t.tipo) + '): ' + p.cartao, titulo: t.titulo ? String(t.titulo) : '' };
  });
}

/** O chip do cadastro incompleto (as regras em cadastro-faltas.js): o que falta, até três pelo nome, e o clique leva ao
 *  primeiro, aqui na ficha. */
export function chipsDoCadastro(cad) {
  const f = cad ? faltasNoCadastro(cad.cliente, cad.socios) : [];
  if (!f.length) return [];
  return [{ tom: 'info', chave: 'cadastro', acao: 'cadastro', alvo: f[0].alvo, texto: 'Cadastro sem ' + textoDasFaltas(f),
    titulo: fraseDasFaltas(f) + ' Leva ao primeiro, aqui na ficha.' }];
}
export { faltasNoCadastro };

const PESO = { err: 0, warn: 1, info: 2 };
/** O que entra na ficha não lida (a leitura que falhou), pelo nome da fonte. */
export const NOMES_DAS_FONTES = { tarefas: 'as tarefas', vigia: 'o vigia', carteira: 'a carteira', certificados: 'os certificados', alvaras: 'os alvarás',
  boletos: 'os boletos', receita: 'a Receita', contabil: 'a contabilidade', compras: 'as compras do ano', transicoes: 'as transições' };

/**
 * Os chips da empresa, na ordem da faixa: o vermelho, o amarelo e a informação (na mesma cor, na ordem das fontes).
 * dados = { tarefas, vigia, carteira, boletos, certificados, alvaras, receita, contabil, compras: { linhas, cliente }, transicoes,
 * cadastro: { cliente, socios } }
 * (null = não lido); com tudo lido e nada vermelho nem amarelo, o verde vem primeiro.
 */
export function chipsDoRelance(dados, { hoje, clienteId, falhas = [] } = {}) {
  const d = dados || {};
  const resto = [
    ...chipsDaCarteira(d.carteira, hoje), ...chipsDosBoletos(d.boletos, hoje), ...chipsDosCertificados(d.certificados, hoje), ...chipsDosAlvaras(d.alvaras, hoje),
    ...chipsDaReceita(d.receita, hoje), ...chipsDaContabilidade(d.contabil, hoje, clienteId), ...chipsDasCompras(d.compras, hoje, clienteId), ...chipsDasTransicoes(d.transicoes, hoje),
    ...chipsDoCadastro(d.cadastro)
  ];
  // o aviso do vigia que outro chip já mostra sai da conta do vigia (e o urgente das pendências deixa o chip vermelho)
  const doVigia = [];
  let cobertos = 0;
  for (const a of (d.vigia || []).filter(Boolean)) {
    const c = chipQueCobre(a, resto);
    if (!c) { doVigia.push(a); continue; }
    cobertos++;
    if (a.gravidade === 'alta' && COBERTAS[a.regra].urgente) c.tom = 'err';
  }
  const todos = [...chipsDasTarefas(d.tarefas), ...chipsDoVigia(doVigia, cobertos), ...resto]
    .map((c, i) => ({ ...c, i })).sort((a, b) => PESO[a.tom] - PESO[b.tom] || a.i - b.i).map(({ i, ...c }) => c);
  if (!falhas.length && !todos.some(c => c.tom === 'err' || c.tom === 'warn')) {
    todos.unshift({ tom: 'ok', chave: 'ok', texto: 'Nada atrasado nem vencendo',
      titulo: 'Sem tarefa atrasada, aviso do vigia, ' + (d.boletos ? 'boleto em atraso, ' : '') + 'certificado ou alvará vencendo, procuração vencida, pendência na Receita nem, no Simples, compras acima de ' + LIMITE_DAS_COMPRAS + '% do faturamento.' });
  }
  return todos;
}

/** A faixa: os chips (link, botão ou texto) e, com leitura que falhou, o que não veio com o Tentar de novo. */
export function htmlDoRelance(chips, falhas = []) {
  const itens = (chips || []).map(c => {
    const at = `class="rl-chip rl-${esc(c.tom)}" data-rl="${esc(c.chave)}"` + (c.titulo ? ` title="${esc(c.titulo)}"` : '');
    if (c.href) return `<li><a ${at} href="${esc(c.href)}">${esc(c.texto)}</a></li>`;
    if (c.acao) return `<li><button type="button" ${at} data-rl-acao="${esc(c.acao)}"${c.alvo ? ` data-rl-alvo="${esc(c.alvo)}"` : ''}>${esc(c.texto)}</button></li>`;
    return `<li><span ${at}>${esc(c.texto)}</span></li>`;
  });
  if (falhas.length) {
    const nomes = falhas.length === 1 ? falhas[0] : falhas.slice(0, -1).join(', ') + ' e ' + falhas[falhas.length - 1];
    itens.push(`<li class="rl-falha" role="alert"><span>Não consegui ler ${esc(nomes)} agora.</span> <button type="button" class="btn btn-ghost btn-sm" data-rl-acao="tentar">Tentar de novo</button></li>`);
  }
  return itens.length ? `<ul class="rl-lista">${itens.join('')}</ul>` : '';
}

/**
 * Os chips numa tela da raiz do site, fora da ficha (os detalhes do reajuste, na Precificação): só o que pede atenção, com
 * até quando a contabilidade está feita; o endereço, sem o "../"; e o que na ficha é um botão vira o link de onde aquilo
 * está (o Histórico da ficha, a empresa em Integrações › Receita ou, com o valor, a relação débito por débito). O do vigia
 * segue como ação: o cartão abre em toda tela.
 */
export function chipsDeFora(chips, clienteId) {
  const id = encodeURIComponent(clienteId);
  const onde = { historico: 'clientes/editar.html?id=' + id + '&aba=historico', receita: 'integracao-receita.html?empresa=' + id };
  return (chips || []).filter(c => c.tom !== 'info' || c.chave === 'contabil').map(c => {
    if (c.href) return { ...c, href: c.href.replace(/^\.\.\//, '') };
    if (!onde[c.acao]) return c;
    const { acao, debitos, ...resto } = c;
    if (debitos) return { ...resto, href: 'fiscal-regularizacao.html?debitos=' + id, titulo: String(c.titulo || '').replace('Abre a seção da Receita, aqui embaixo.', 'Abre a relação, débito por débito.') };
    return { ...resto, href: onde[acao], titulo: String(c.titulo || '').replace('Abre a seção da Receita, aqui embaixo.', 'Abre a empresa em Integrações › Receita.') };
  });
}

/** Quantas tarefas da empresa estão abertas, e quantas delas atrasadas: duas contagens (só o número), ou null quando uma falha. */
export async function contarTarefas(supabase, clienteId, hoje) {
  const q = consulta => Promise.resolve().then(consulta).then(r => r, error => ({ error: error || new Error('falhou') }));
  const abertas = () => supabase.from('tarefas').select('id', { count: 'exact', head: true }).eq('cliente_id', clienteId).neq('status', 'concluida');
  const [a, b] = await Promise.all([q(abertas), q(() => abertas().lt('prazo', hoje))]);
  return a.error || b.error || typeof a.count !== 'number' ? null : { abertas: a.count, atrasadas: b.count || 0 };
}

/**
 * As leituras da empresa, todas ao mesmo tempo, só as colunas da faixa: { dados, falhas } — dados com null no que não
 * veio, falhas com o nome de cada fonte que falhou (a consulta que rejeita, como a rede que cai, também conta). As
 * tarefas, a ficha já conta (o número da aba Histórico) e passa a contagem. hoje: o dia, pro ano das compras.
 */
export async function lerRelance(supabase, clienteId, hoje) {
  const { ano } = anoDasCompras(hoje) || {};
  const q = consulta => Promise.resolve().then(consulta).then(r => r, error => ({ data: null, error: error || new Error('falhou') }));
  const [carteira, vigia, certificados, alvaras, receita, contabilEmp, contabilMeses, transicoes, cadastro, doAno, boletos, debitos] = await Promise.all([
    q(() => supabase.from('carteira_info').select('entrada, saida').eq('cliente_id', clienteId).order('entrada', { ascending: false, nullsFirst: false }).limit(1)),
    q(() => supabase.from('vigia_achados').select('id, regra, gravidade, ref_id').eq('cliente_id', clienteId).eq('situacao', 'aberto').limit(200)),
    q(() => supabase.from('certificados_digitais').select('id, titular, tipo, validade, acompanhar').eq('cliente_id', clienteId)),
    q(() => supabase.from('alvaras').select('id, tipo, vencimento, status, orgao').eq('cliente_id', clienteId)),
    q(() => supabase.from('receita_empresas').select('autorizacao, autorizacao_ate, pendencias, situacao_fiscal_em').eq('cliente_id', clienteId).limit(1)),
    q(() => supabase.from('contabil_empresas').select('faz, inicio, fim').eq('cliente_id', clienteId).limit(1)),
    q(() => supabase.from('contabil_meses').select('competencia, situacao').eq('cliente_id', clienteId)),
    q(() => supabase.from('transicao_empresas').select('transicoes(id, titulo, tipo, status, inicio, previsao_fim, concluida_em)').eq('cliente_id', clienteId)),
    q(() => supabase.from('clientes').select('regime_tributario, data_abertura').eq('id', clienteId).limit(1)),
    q(() => (ano ? supabase.from('dominio_mensal').select('competencia, ' + CAMPOS_DAS_COMPRAS.join(', ')).eq('cliente_id', clienteId)
      .gte('competencia', ano + '-01').lte('competencia', ano + '-12') : { data: [] })),
    q(() => supabase.from('cobrancas_mensais').select(COLUNAS_DO_PAGAMENTO).eq('cliente_id', clienteId).eq('ca_situacao', 'aberto')),
    q(() => supabase.from('receita_debitos').select('relatorio_em, em_aberto, sem_valor, situacao').eq('cliente_id', clienteId).order('relatorio_em', { ascending: false }).limit(1))
  ]);
  const ok = r => r && !r.error;
  const um = r => (Array.isArray(r.data) ? r.data[0] || null : r.data || null);
  const falhas = [];
  const pega = (nome, r, f) => { if (ok(r)) return f(r); falhas.push(NOMES_DAS_FONTES[nome]); return null; };
  const dados = {
    vigia: pega('vigia', vigia, r => r.data || []),
    carteira: pega('carteira', carteira, um),
    // sem as colunas do Conta Azul no banco, a faixa fica sem os boletos, e não é falha
    boletos: semAsColunas(boletos.error) ? null : pega('boletos', boletos, r => r.data || []),
    certificados: pega('certificados', certificados, r => r.data || []),
    alvaras: pega('alvaras', alvaras, r => r.data || []),
    receita: pega('receita', receita, um),
    contabil: ok(contabilEmp) && ok(contabilMeses) ? { empresa: um(contabilEmp), meses: contabilMeses.data || [] } : (falhas.push(NOMES_DAS_FONTES.contabil), null),
    compras: ok(cadastro) && ok(doAno) ? { cliente: um(cadastro), linhas: doAno.data || [] } : (falhas.push(NOMES_DAS_FONTES.compras), null),
    transicoes: pega('transicoes', transicoes, r => (r.data || []).map(l => l && l.transicoes).filter(Boolean))
  };
  // quanto ela deve na Receita entra no chip das pendências; sem conseguir ler o valor, ele fica como sempre (quantas)
  if (dados.receita && ok(debitos)) dados.receita = { ...dados.receita, debitos: um(debitos) };
  return { dados, falhas };
}
