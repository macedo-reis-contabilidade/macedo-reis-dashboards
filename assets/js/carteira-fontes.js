// ============================================================
// MACEDO & REIS — Precificação › Carteira: de onde veio cada resposta, de que período, e quem mudou (20/12/2026, pedido do
// Samuel: "ter clareza na FONTE da informação que aparece por dentro da análise", "poder SABER se houve alteração manual e
// quem fez", "entender se o faturamento anual que aparece é dos ultimos 12 meses fechado, preferencialmente aparecer o
// período que se refere cada dado", "revisar se não há como ter ainda mais precisão nas informações, considerando que o
// sistema pode acessar informações da dominio, drive e receita federal" e "pergunta B6 pode se basear pela contabilidade").
//
//  • respostasDaCarteira(dados, { regimesDaQuestao, hoje }) → { respostas, origem, detalhe, nota, anual }: as respostas de
//    sempre (respostasDoSistema) e mais as que o sistema passou a saber —
//      B6  as contas de banco com lançamento na contabilidade nos 12 meses (o Domínio, a foto do andamento; a contabilidade
//          que passa o banco pelo caixa não diz quantos bancos, e fica a nota);
//      B7  os lançamentos bancários por mês, pela média do extrato importado, só quando todas as contas de banco importam o
//          extrato (a conta lançada à mão não entra nessa conta);
//      C7  os prestadores com retenção (o ISS retido pela empresa ou o INSS) por mês nas NFS-e tomadas que a ponte lê do
//          Ambiente Nacional, nos meses fechados desde 01/2026 — só de quem a ponte leu;
//      D11 os passivos tributários: o relatório de situação fiscal da Receita e da PGFN dos últimos 45 dias (com
//          pendência, "Sim"; sem nenhuma, "Não", se nenhuma regularização estiver aberta);
//      A8, A9 as filiais: os outros estabelecimentos com a mesma raiz do CNPJ, ativos no cadastro e no Domínio e fora da
//          carteira (sem o boleto deles); o que só um dos dois conhece fica "a conferir", sem conta;
//      B3  quem emite as notas (22/12/2026): a fila dos faturáveis contra as notas de saída do Domínio, só quando não são
//          cobradas à parte no Conta Azul (notas-emitidas.js);
//      A11B o Fator R, também pelo que o sistema acompanha sozinho na tela Fator R (o CNAE, ou a receita nos Anexos III e V
//          da apuração do Simples no Domínio);
//    e, de cada uma, o detalhe (de onde veio, com o período e os números: "a média de 87 notas emitidas por mês, de 11/2025
//    a 10/2026"), da pergunta que o sistema não respondeu mas tem o que dizer, a nota (o cadastro sem os sócios, as vendas
//    com ICMS-ST no Domínio), e o anual: o que é o faturamento anual (A3) que a tela mostra.
//  • numerosDoDominio, faturamentoComOrigem: os números por trás das respostas do Domínio (as mesmas janelas e regras de
//    respostasDoDominio e faturamentoDoDominio, que só devolvem a faixa e a média; o teste confere que dão o mesmo).
//  • registrarMudanca, fotoDoSistema e estadoDaResposta: quem mudou o quê. A revisão guarda em respostas._manuais
//    { [pergunta]: { por, em, sistema } } (o e-mail, o instante e o que o sistema dizia) e, ao nascer, em respostas._sistema
//    { em, r } o que o sistema dizia naquele dia — sem DDL: é o jsonb que ela já grava. A resposta que volta a ser a do
//    sistema sai do registro.
//  • textoDoEstado: a etiqueta e a linha embaixo de cada pergunta.
// precificacao-carteira.js, que a função ca-vendas importa num commit fixado, não muda: este arquivo só lê de lá.
// Puro: tests/carteira-fontes.test.mjs.
// ============================================================
import { respostasDoSistema, FONTES, mesesDaEmpresa, mesBR, ehMei, REGIME_DO_CADASTRO } from './precificacao-carteira.js';
import { motivosDaEmpresa, juntarPorMes } from './fator-r-monitor.js';
import { nomePorEmail } from './equipe.js';
import { precisaDeSocios } from './cadastro-faltas.js';
import { respostaDoB3 } from './notas-emitidas.js';

// as etiquetas das fontes novas (as de sempre ficam em FONTES)
export const FONTES_DA_CARTEIRA = { ...FONTES, nfse: 'NFS-e', situacao: 'Receita (situação fiscal)', filiais: 'cadastro e Domínio', qsa: 'Receita (sócios)', emissoes: 'notas que emitimos' };
export const rotuloDaFonte = f => FONTES_DA_CARTEIRA[f] || f || '';

const semAcento = s => String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const norm = s => semAcento(s).toUpperCase().replace(/\s+/g, ' ').trim();
const vazio = v => v == null || String(v).trim() === '';
// a mesma resposta: o número igual (o campo devolve "25000" e o sistema, 25000; "25000.00" também é igual), senão o texto
export const mesmaResposta = (a, b) => {
  const x = String(a == null ? '' : a).trim(), y = String(b == null ? '' : b).trim();
  if (x === y) return true;
  const nx = Number(x.replace(',', '.')), ny = Number(y.replace(',', '.'));
  return x !== '' && y !== '' && Number.isFinite(nx) && Number.isFinite(ny) && Math.round(nx * 100) === Math.round(ny * 100);
};
const mesMais = (mes, n) => { const [a, m] = mes.split('-').map(Number); const t = a * 12 + (m - 1) + n; return String(Math.floor(t / 12)).padStart(4, '0') + '-' + String(t % 12 + 1).padStart(2, '0'); };
const RX_MES = /^\d{4}-\d{2}$/;
const plural = (n, um, varios) => n + ' ' + (n === 1 ? um : varios);
const num1 = v => (Math.round(v * 10) / 10).toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: 1 });
const reais = v => 'R$ ' + Number(v || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const diaBR = d => { const s = String(d || '').slice(0, 10); return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s.slice(8, 10) + '/' + s.slice(5, 7) + '/' + s.slice(0, 4) : ''; };
const periodo = (de, ate) => (de === ate ? 'em ' + mesBR(de) : 'de ' + mesBR(de) + ' a ' + mesBR(ate));
const juntarE = xs => (xs.length <= 1 ? xs.join('') : xs.slice(0, -1).join(', ') + ' e ' + xs[xs.length - 1]);

// ============================================================
// numerosDoDominio(linhas, hoje) → os números por trás das respostas do Domínio (as janelas de respostasDoDominio: os 12
// meses fechados antes do mês passado, que ainda está em fechamento; a média começa no primeiro mês em que o número
// aparece; o mesmo documento duas vezes fica com o maior de cada número) e a média do extrato importado (B7).
// null sem linhas ou sem o dia de hoje.
// ============================================================
const CAMPOS_DOMINIO = ['funcionarios_ativos', 'admissoes', 'desligamentos', 'afastados', 'pro_labore', 'notas_saida', 'notas_entrada', 'lanc_extrato'];
function porMesDoDominio(linhas, campos) {
  const porMes = new Map();
  (linhas || []).forEach(l => {
    if (!l || !RX_MES.test(String(l.competencia))) return;
    const a = porMes.get(l.competencia) || {};
    campos.forEach(c => { const v = l[c] == null ? null : Number(l[c]); if (v != null && Number.isFinite(v) && (a[c] == null || v > a[c])) a[c] = v; });
    porMes.set(l.competencia, a);
  });
  return porMes;
}
export function numerosDoDominio(linhas, hoje) {
  const mesHoje = String(hoje || '').slice(0, 7);
  if (!RX_MES.test(mesHoje) || !Array.isArray(linhas) || !linhas.length) return null;
  const mesPassado = mesMais(mesHoje, -1), ate = mesMais(mesHoje, -2), de = mesMais(mesHoje, -13);
  const porMes = porMesDoDominio(linhas, CAMPOS_DOMINIO);
  const janela = []; for (let m = de; m <= ate; m = mesMais(m, 1)) janela.push(m);
  const desdeOPrimeiro = tem => { const i = janela.findIndex(m => tem(porMes.get(m) || {})); return i < 0 ? janela : janela.slice(i); };
  const mediaDe = (campo, meses) => {
    const ms = meses.filter(m => (porMes.get(m) || {})[campo] != null);
    if (!ms.length) return null;
    return { media: ms.reduce((s, m) => s + porMes.get(m)[campo], 0) / ms.length, meses: ms.length, de: ms[0], ate: ms[ms.length - 1] };
  };
  const notasSaida = mediaDe('notas_saida', desdeOPrimeiro(x => x.notas_saida > 0));
  const notasEntrada = mediaDe('notas_entrada', desdeOPrimeiro(x => x.notas_entrada > 0));
  const mesFolha = [mesPassado, ...janela.slice().reverse()].find(m => (porMes.get(m) || {}).funcionarios_ativos != null);
  const folha = mesFolha ? { mes: mesFolha, ativos: porMes.get(mesFolha).funcionarios_ativos, afastados: porMes.get(mesFolha).afastados } : null;
  const msMov = desdeOPrimeiro(x => x.funcionarios_ativos > 0 || x.admissoes > 0 || x.desligamentos > 0)
    .filter(m => { const x = porMes.get(m) || {}; return x.admissoes != null && x.desligamentos != null; });
  const mov = msMov.length ? {
    media: msMov.reduce((s, m) => s + porMes.get(m).admissoes + porMes.get(m).desligamentos, 0) / msMov.length, meses: msMov.length, de: msMov[0], ate: msMov[msMov.length - 1],
    admissoes: msMov.reduce((s, m) => s + porMes.get(m).admissoes, 0), desligamentos: msMov.reduce((s, m) => s + porMes.get(m).desligamentos, 0)
  } : null;
  const msPl = [mesPassado, ate, mesMais(mesHoje, -3)].filter(m => (porMes.get(m) || {}).pro_labore != null);
  let proLabore = null;
  if (msPl.length) {
    const n = Math.max(...msPl.map(m => porMes.get(m).pro_labore));
    proLabore = { n, mes: msPl.find(m => porMes.get(m).pro_labore === n), de: msPl[msPl.length - 1], ate: msPl[0] };
  }
  // o extrato importado: os meses da janela com lançamento dele (o mês sem nenhum é o da contabilidade ainda por fazer)
  const msEx = janela.filter(m => (porMes.get(m) || {}).lanc_extrato > 0);
  const extrato = msEx.length ? { media: msEx.reduce((s, m) => s + porMes.get(m).lanc_extrato, 0) / msEx.length, meses: msEx.length, de: msEx[0], ate: msEx[msEx.length - 1] } : null;
  return { de, ate, mesPassado, notasSaida, notasEntrada, folha, mov, proLabore, extrato };
}

// faturamentoComOrigem(linhas, hoje) → a conta de faturamentoDoDominio (os mesmos 12 meses, o primeiro com faturamento, o
// mês que o Domínio não disse fora) com a soma e de onde veio cada mês: a apuração do Simples (com as filiais) ou a
// receita bruta pelos acumuladores de faturamento. null sem faturamento.
export function faturamentoComOrigem(linhas, hoje) {
  const mesHoje = String(hoje || '').slice(0, 7);
  if (!RX_MES.test(mesHoje) || !Array.isArray(linhas) || !linhas.length) return null;
  const ate = mesMais(mesHoje, -2), de = mesMais(mesHoje, -13);
  const porMes = porMesDoDominio(linhas.filter(l => l && String(l.competencia) >= de && String(l.competencia) <= ate), ['receita_simples', 'receita_bruta']);
  const vals = [];
  for (let m = de; m <= ate; m = mesMais(m, 1)) {
    const a = porMes.get(m);
    const simples = !!a && a.receita_simples != null;
    const v = a ? (simples ? a.receita_simples : a.receita_bruta) : null;
    if (v == null) continue;
    if (!vals.length && !(v > 0)) continue;
    vals.push({ m, v, simples });
  }
  if (!vals.length) return null;
  const total = vals.reduce((s, x) => s + x.v, 0);
  return { media: total / vals.length, total, meses: vals.length, de: vals[0].m, ate: vals[vals.length - 1].m,
    simples: vals.filter(x => x.simples).length, bruta: vals.filter(x => !x.simples).length };
}

// riscoDoDominio(linhas, hoje) → { st, icmsSt, ipi, transporte, de, ate } | null: o que o Domínio mostra, nos mesmos 12
// meses fechados, das vendas que a pergunta do setor de risco (D13) cita — a venda com ICMS-ST (a parte com ST da
// apuração do Simples, receita_st), o ICMS-ST destacado nas saídas (o substituto), o IPI destacado e o transporte pelo CFOP.
// null quando nada disso aparece.
export function riscoDoDominio(linhas, hoje) {
  const mesHoje = String(hoje || '').slice(0, 7);
  if (!RX_MES.test(mesHoje) || !Array.isArray(linhas) || !linhas.length) return null;
  const ate = mesMais(mesHoje, -2), de = mesMais(mesHoje, -13);
  const porMes = porMesDoDominio(linhas.filter(l => l && String(l.competencia) >= de && String(l.competencia) <= ate), ['receita_st', 'icms_st_saidas', 'ipi_saidas', 'transporte']);
  const soma = c => { let s = 0; porMes.forEach(x => { if (x[c] > 0) s += x[c]; }); return s; };
  const r = { st: soma('receita_st'), icmsSt: soma('icms_st_saidas'), ipi: soma('ipi_saidas'), transporte: soma('transporte'), de, ate };
  return r.st > 0 || r.icmsSt > 0 || r.ipi > 0 || r.transporte > 0 ? r : null;
}

// ============================================================
// As fontes novas
// ============================================================
// bancosDoDominio(andamentos, numeros) → { contas, extrato, foto, b7 } | null: as contas de banco (as analíticas do 1.1.1.02)
// com lançamento nos 12 meses até a foto do dia (dominio_andamento; dois códigos no Domínio, o maior) e os lançamentos do
// extrato importado por mês (numerosDoDominio), só quando todas as contas importam o extrato
export const FAIXAS_B7 = [[50, '0-50'], [150, '51-150'], [300, '151-300'], [Infinity, '300+']];
export const faixaDeLancamentos = media => (FAIXAS_B7.find(([ate]) => Math.round(media) <= ate) || [])[1] || null;
export function bancosDoDominio(andamentos, numeros = null) {
  const lista = (andamentos || []).filter(a => a && (a.banco_contas != null || a.extrato_contas != null));
  if (!lista.length) return null;
  const maior = c => lista.reduce((m, a) => (a[c] != null && Number(a[c]) > m ? Number(a[c]) : m), 0);
  const contas = maior('banco_contas'), extrato = maior('extrato_contas');
  const foto = lista.map(a => String(a.dados_ate || '').slice(0, 10)).filter(Boolean).sort().pop() || null;
  const ex = numeros && numeros.extrato;
  const b7 = contas > 0 && extrato >= contas && ex && ex.meses >= 3 ? { ...ex, faixa: faixaDeLancamentos(ex.media) } : null;
  return { contas, extrato, foto, b7 };
}

// retencoesDasNfse(nfse, hoje) → { n, media, meses, de, ate, comRetencao, prestadores } | null: os prestadores com retenção
// (o ISS retido pela própria empresa, o tomador, ou o INSS) em cada mês, pela competência da NFS-e, nos meses fechados
// desde 01/2026 (o Ambiente Nacional, pela ponte) — até 12, terminando no mês passado. nfse: { lida, notas: [{ competencia,
// prestador }] } (só as com retenção). Sem a leitura da ponte: null (nunca zero).
export const DESDE_NFSE = '2026-01';
export function retencoesDasNfse(nfse, hoje) {
  const mesHoje = String(hoje || '').slice(0, 7);
  if (!nfse || !nfse.lida || !RX_MES.test(mesHoje)) return null;
  const ate = mesMais(mesHoje, -1), de = [DESDE_NFSE, mesMais(mesHoje, -12)].sort().pop();
  if (de > ate) return null;
  const porMes = new Map();
  (nfse.notas || []).forEach(n => {
    const m = String(n && n.competencia || '').slice(0, 7);
    if (!RX_MES.test(m) || m < de || m > ate || !n.prestador) return;
    const s = porMes.get(m) || new Set(); s.add(String(n.prestador)); porMes.set(m, s);
  });
  let meses = 0; for (let m = de; m <= ate; m = mesMais(m, 1)) meses++;
  const total = [...porMes.values()].reduce((s, x) => s + x.size, 0);
  const todos = new Set(); porMes.forEach(s => s.forEach(p => todos.add(p)));
  const media = total / meses;
  return { n: Math.round(media), media, meses, de, ate, comRetencao: porMes.size, prestadores: todos.size };
}
// as notas da leitura (nf_documentos: as NFS-e tomadas com retenção) no formato de retencoesDasNfse: a competência da
// DPS e, sem ela (a importada antes), a emissão; o prestador pelo CNPJ ou o CPF
export const notasDeRetencao = docs => (docs || []).filter(Boolean).map(d => ({ competencia: String(d.data_competencia || d.data_emissao || '').slice(0, 7), prestador: String(d.emit_doc || '').replace(/\D/g, '') || null }));

// passivoDaReceita(situacao, hoje) → { tem, n, orgaos, parcelamentos, dia } | { velho: true, dia } | null: o relatório de
// situação fiscal da Receita e da PGFN que a ponte lê todo mês (receita_empresas: as pendencias e o situacao_fiscal_em);
// vale o dos últimos 45 dias (a regra do vigia); sem o relatório, null. parcelamentos: os sistemas de parcelamento que
// aparecem nas pendências (o PARCSN/PARCMEI, o SIEFPAR, o SISPAR…: um parcelamento com pendência em cada)
export const DIAS_DO_RELATORIO = 45;
export function passivoDaReceita(situacao, hoje) {
  const dia = String(situacao && situacao.situacao_fiscal_em || '').slice(0, 10);
  if (!situacao || !Array.isArray(situacao.pendencias) || !/^\d{4}-\d{2}-\d{2}$/.test(dia) || !/^\d{4}-\d{2}-\d{2}/.test(String(hoje || ''))) return null;
  const dias = (Date.parse(String(hoje).slice(0, 10) + 'T12:00:00Z') - Date.parse(dia + 'T12:00:00Z')) / 864e5;
  if (dias > DIAS_DO_RELATORIO) return { velho: true, dia };
  const orgaos = [...new Set(situacao.pendencias.map(p => String(p && p.orgao || '').trim()).filter(Boolean))];
  const parcelamentos = [...new Set(situacao.pendencias.map(p => norm(p && p.titulo)).filter(t => /PARCELAMENTO/.test(t))
    .map(t => { const m = /\(([^)]+)\)/.exec(t); return m ? m[1].trim() : 'PARCELAMENTO'; }))];
  return { tem: situacao.pendencias.length > 0, n: situacao.pendencias.length, orgaos, parcelamentos, dia };
}

// filiaisDaEmpresa(cliente, estabelecimentos) → { A8, A9, contadas, aConferir, separadas, inativas } | null: os outros
// estabelecimentos com a mesma raiz do CNPJ. estabelecimentos: [{ documento, noCadastro, status, cidade, uf, naCarteira,
// dominioAtiva }] (o cadastro e o Domínio juntos, pelo documento: estabelecimentosPorRaiz). Conta a filial ativa no
// cadastro e no Domínio que não está na carteira (a que está tem o boleto dela); a que só um dos dois conhece fica a
// conferir, sem conta. Sem nenhum outro estabelecimento, A8 = 0. null sem CNPJ ou sem a leitura.
const docNorm = d => String(d || '').replace(/[^0-9A-Za-z]/g, '').toUpperCase();
const ATIVA_NO_CADASTRO = ['ativo', 'em_transicao'];
export function filiaisDaEmpresa(cliente, estabelecimentos) {
  const doc = docNorm(cliente && cliente.documento);
  if (doc.length !== 14 || !Array.isArray(estabelecimentos)) return null;
  const outros = estabelecimentos.filter(e => e && docNorm(e.documento).length === 14 && docNorm(e.documento).slice(0, 8) === doc.slice(0, 8) && docNorm(e.documento) !== doc);
  const ativaNoCadastro = e => e.noCadastro && ATIVA_NO_CADASTRO.includes(e.status);
  const contadas = outros.filter(e => ativaNoCadastro(e) && !e.naCarteira && e.dominioAtiva);
  const separadas = outros.filter(e => e.naCarteira);
  const aConferir = outros.filter(e => !contadas.includes(e) && !e.naCarteira && ((ativaNoCadastro(e) && !e.dominioAtiva) || (!e.noCadastro && e.dominioAtiva)));
  const inativas = outros.filter(e => !contadas.includes(e) && !separadas.includes(e) && !aConferir.includes(e));
  const r = { contadas, aConferir, separadas, inativas, A8: null, A9: null };
  if (contadas.length) {
    r.A8 = contadas.length;
    const fora = contadas.some(e => norm(e.cidade) !== norm(cliente.cidade) || norm(e.uf) !== norm(cliente.uf));
    r.A9 = fora ? 'Sim' : 'Não';
  } else if (!aConferir.length) { r.A8 = 0; r.A9 = 'Não se aplica'; }
  return r;
}
// estabelecimentosPorRaiz(cadastro, dominio, naCarteira) → Map(a raiz do CNPJ → [estabelecimentos]): o cadastro inteiro
// ([{ id, documento, status, cidade, uf }]) e as empresas do Domínio ([{ documento, ativa }]) juntos pelo documento — a do
// Domínio que o cadastro não tem entra só com o que o Domínio sabe. naCarteira: o Set dos ids de hoje da carteira.
export function estabelecimentosPorRaiz(cadastro, dominio, naCarteira = new Set()) {
  const porRaiz = new Map();
  const add = e => { const k = e.documento.slice(0, 8); const a = porRaiz.get(k) || []; a.push(e); porRaiz.set(k, a); };
  const domAtiva = new Map();
  (dominio || []).forEach(d => { const k = docNorm(d && d.documento); if (k.length === 14) domAtiva.set(k, domAtiva.get(k) === true || d.ativa === true); });
  const noCadastro = new Set();
  (cadastro || []).forEach(c => {
    const k = docNorm(c && c.documento);
    if (k.length !== 14) return;
    noCadastro.add(k);
    add({ documento: k, noCadastro: true, status: c.status || null, cidade: c.cidade || null, uf: c.uf || null, naCarteira: naCarteira.has(c.id), dominioAtiva: domAtiva.get(k) === true });
  });
  domAtiva.forEach((ativa, k) => { if (!noCadastro.has(k)) add({ documento: k, noCadastro: false, status: null, cidade: null, uf: null, naCarteira: false, dominioAtiva: ativa }); });
  return porRaiz;
}

// os sócios pelo quadro da Receita (lerQsaDaReceita, a consulta pública do CNPJ): quem é sócio ou titular — o
// administrador que não é sócio fica de fora
export const sociosDoQuadro = socios => (socios || []).filter(s => /s[óo]cio|titular/i.test(String(s && s.qualificacao || ''))).length;
// a resposta do A5 pelo quadro da Receita: { valor, detalhe } | null (sem sócio no quadro, nada)
export function sociosPelaReceita(socios, hoje = '') {
  const n = sociosDoQuadro(socios);
  if (!(n > 0)) return null;
  return { valor: n, detalhe: plural(n, 'sócio', 'sócios') + ' no quadro de sócios da Receita (a consulta pública do CNPJ' + (hoje ? ', em ' + diaBR(hoje) : '') + '): o cadastro da empresa está sem os sócios' };
}

// ============================================================
// respostasDaCarteira(dados, { regimesDaQuestao, hoje }) → { respostas, origem, detalhe, nota, anual }
//   dados: os de respostasDoSistema e mais andamento ([linhas de dominio_andamento] | null), situacao (a linha de
//   receita_empresas | null), nfse ({ lida, notas } | null), estabelecimentos ([…] | null: null = não lido) e emissoes (o de
//   emissoesDaEmpresa | null), com o precoDaNota (o que as outras pagam por nota | null)
// ============================================================
// as perguntas de obrigação e a regra de cada uma (as de precificacao-carteira.js, pra dizer qual obrigação respondeu)
const OBRIGACAO_DA_QUESTAO = { D1: /EFD FISCAL/, D2: /EFD CONTRIBUI/, D4: /^ECF\b/, D6: /EFD REINF/, D8: /^GIA\b/, D9: /DEISS|(^|[^A-Z])ISS([^A-Z]|$)/, D14: /DESTDA/, D15: /^DEISS\b/ };
const NOME_DA_OBRIGACAO = { D1: 'da EFD ICMS/IPI', D2: 'da EFD-Contribuições', D4: 'da ECF', D6: 'da EFD-Reinf', D8: 'da GIA', D9: 'do ISS', D14: 'da DeSTDA', D15: 'da DEISS' };
const EMITE_NOTAS = /^NFS?-E\b|ENVIAR NFS-E/, PARCELAMENTO = /PARCELAMENTO/, ICMS_ST = /SUBSTITUI|ANTECIPA/;
const ATIVAS_REG = ['levantamento', 'apresentado', 'aprovado_cliente', 'sem_acordo'];

export function respostasDaCarteira(d, { regimesDaQuestao = new Map(), hoje = null } = {}) {
  const base = respostasDoSistema(d, { regimesDaQuestao, hoje });
  const respostas = { ...base.respostas }, origem = { ...base.origem }, detalhe = {}, nota = {};
  const c = d.cliente || {};
  const num = hoje && d.dominio ? numerosDoDominio(d.dominio, hoje) : null;
  const fat = hoje && d.dominio ? faturamentoComOrigem(d.dominio, hoje) : null;
  const por = (id, valor, fonte) => { if (valor == null || valor === '') return false; respostas[id] = valor; origem[id] = fonte; return true; };
  let avisoB3 = '';   // o que as notas emitidas dizem quando a resposta das obrigações fica

  if (!ehMei(c)) {
    // B6 e B7: a contabilidade (o Domínio)
    const bancos = bancosDoDominio(d.andamento, num);
    if (bancos && bancos.contas > 0) {
      por('B6', bancos.contas, 'dominio');
      detalhe.B6 = plural(bancos.contas, 'conta de banco', 'contas de banco') + ' com lançamento na contabilidade nos 12 meses até ' + (bancos.foto ? diaBR(bancos.foto) : 'hoje')
        + (bancos.contas > 1 ? ' (duas contas no mesmo banco contam como duas)' : '');
      if (bancos.b7 && por('B7', bancos.b7.faixa, 'dominio')) {
        detalhe.B7 = 'a média de ' + num1(bancos.b7.media) + ' lançamentos do extrato importado por mês, ' + periodo(bancos.b7.de, bancos.b7.ate)
          + ' (' + plural(bancos.b7.meses, 'mês', 'meses') + ' com o extrato), na faixa ' + bancos.b7.faixa;
      } else if (bancos.extrato > 0 && bancos.extrato < bancos.contas) {
        nota.B7 = 'No Domínio, ' + plural(bancos.extrato, 'conta importa', 'contas importam') + ' o extrato e ' + plural(bancos.contas - bancos.extrato, 'é lançada', 'são lançadas')
          + ' à mão: pelo extrato não dá pra contar todos os lançamentos bancários.';
      }
    } else if (bancos && bancos.contas === 0) {
      nota.B6 = 'A contabilidade não lança conta de banco nos últimos 12 meses (o banco passa pelo caixa, ou ela está atrasada): pelo Domínio, não dá pra saber quantos bancos.';
    }
    // B3: as notas que o escritório emite (a fila dos faturáveis, o Domínio e o Conta Azul)
    const b3 = respostaDoB3(d.emissoes, { pelaObrigacao: origem.B3 === 'obrigacoes' ? respostas.B3 : null, preco: d.precoDaNota || null });
    if (b3 && b3.valor) { por('B3', b3.valor, 'emissoes'); detalhe.B3 = b3.detalhe; } else if (b3 && 'B3' in respostas) avisoB3 = b3.nota; else if (b3) nota.B3 = b3.nota;
    // C7: as NFS-e tomadas com retenção (o Ambiente Nacional, pela ponte)
    const ret = retencoesDasNfse(d.nfse, hoje);
    if (ret) {
      por('C7', ret.n, 'nfse');
      detalhe.C7 = ret.comRetencao
        ? plural(ret.prestadores, 'prestador', 'prestadores') + ' com retenção (o ISS retido pela empresa ou o INSS) nas NFS-e tomadas ' + periodo(ret.de, ret.ate)
          + ', com retenção em ' + ret.comRetencao + ' de ' + plural(ret.meses, 'mês', 'meses') + ': a média de ' + num1(ret.media) + ' por mês'
        : 'nenhuma NFS-e tomada com retenção (o ISS retido pela empresa ou o INSS) ' + periodo(ret.de, ret.ate) + ', nas notas que a ponte leu do Ambiente Nacional';
    }
    // D11: o relatório de situação fiscal (e as regularizações, que respostasDoSistema já olhou)
    const pas = passivoDaReceita(d.situacao, hoje);
    const regAtiva = (d.regularizacoes || []).map(String).some(s => ATIVAS_REG.includes(s));
    if (pas && !pas.velho && !regAtiva) por('D11', pas.tem ? 'Sim' : 'Não', 'situacao');
    else if (pas && pas.velho && !('D11' in respostas)) {
      nota.D11 = 'O último relatório de situação fiscal é de ' + diaBR(pas.dia) + ': velho demais pra dizer se há passivo agora.';
    }
    // A8 e A9: as filiais
    const fil = filiaisDaEmpresa(c, d.estabelecimentos);
    if (fil) {
      const lugar = e => [e.cidade, e.uf].filter(Boolean).join('/') || 'sem a cidade';
      if (fil.A8 != null) {
        por('A8', fil.A8, 'filiais');
        por('A9', fil.A9, 'filiais');
        if (fil.A8 > 0) {
          detalhe.A8 = plural(fil.A8, 'outro estabelecimento ativo', 'outros estabelecimentos ativos') + ' com a mesma raiz do CNPJ, no cadastro e no Domínio, fora da carteira (sem boleto próprio): '
            + fil.contadas.map(lugar).join(', ');
          detalhe.A9 = fil.A9 === 'Sim' ? 'filial em outra cidade ou estado (' + fil.contadas.map(lugar).join(', ') + ')' : 'filial na mesma cidade';
        } else {
          const partes = [];
          if (fil.separadas.length) partes.push(plural(fil.separadas.length, 'na carteira, com boleto próprio', 'na carteira, com boleto próprio'));
          if (fil.inativas.length) partes.push(plural(fil.inativas.length, 'inativo', 'inativos'));
          detalhe.A8 = partes.length ? 'os outros estabelecimentos com a mesma raiz do CNPJ não contam: ' + juntarE(partes)
            : 'nenhum outro estabelecimento com a mesma raiz do CNPJ no cadastro nem no Domínio';
          detalhe.A9 = 'sem filial';
        }
      }
      if (fil.aConferir.length) {
        nota.A8 = (fil.A8 != null ? '' : 'Sem resposta: ') + plural(fil.aConferir.length, 'outro estabelecimento', 'outros estabelecimentos') + ' com a mesma raiz do CNPJ a conferir ('
          + fil.aConferir.map(e => lugar(e) + (e.noCadastro ? ', no cadastro, fora do Domínio' : ', só no Domínio')).join('; ') + '): veja se o escritório cuida dele.';
      }
    }
    // A11B: o Fator R que o sistema acompanha sozinho (o CNAE, ou a receita nos Anexos III e V no Domínio)
    if (REGIME_DO_CADASTRO[c.regime_tributario] === 'Simples Nacional' && respostas.A11B !== 'Sim' && Array.isArray(d.dominio)) {
      const meses = juntarPorMes(d.dominio);
      const motivos = motivosDaEmpresa(c, meses, [...meses.keys()].sort());
      if (motivos.length && por('A11B', 'Sim', 'fatorR')) detalhe.A11B = 'o sistema acompanha a empresa na tela Fator R: ' + juntarE(motivos.map(m => m.texto));
    }
    // A5: o cadastro sem os sócios (o quadro da Receita entra quando a revisão abre, na tela: sociosPelaReceita)
    if (precisaDeSocios(c) && !(Number(d.socios) > 0)) nota.A5 = 'O cadastro está sem os sócios.';
    // D13: o que o Domínio mostra das vendas que a pergunta cita (só informa: a resposta é de quem revisa)
    if (respostas.D13 !== 'Sim' && hoje && d.dominio) {
      const r = riscoDoDominio(d.dominio, hoje);
      if (r) {
        const pct = v => (fat && fat.total > 0 ? ' (' + Math.round(v / fat.total * 100) + '% do faturamento)' : '');
        const partes = [];
        if (r.st > 0) partes.push(reais(r.st) + ' de vendas com ICMS-ST na apuração do Simples' + pct(r.st));
        if (r.icmsSt > 0) partes.push(reais(r.icmsSt) + ' de ICMS-ST destacado nas notas de saída (a empresa é a substituta)');
        if (r.ipi > 0) partes.push(reais(r.ipi) + ' de IPI destacado nas saídas');
        if (r.transporte > 0) partes.push(reais(r.transporte) + ' de receita de transporte' + pct(r.transporte));
        nota.D13 = 'No Domínio, ' + periodo(r.de, r.ate) + ': ' + juntarE(partes) + '. A pergunta cita o ICMS-ST, o IPI e o transporte.';
      }
    }
  }

  // o detalhe de cada resposta que veio do sistema
  Object.keys(respostas).forEach(id => {
    if (detalhe[id]) return;
    const t = detalheDe(id, origem[id], respostas[id], { d, c, num, fat, hoje });
    if (t) detalhe[id] = t;
  });
  if (avisoB3) detalhe.B3 = (detalhe.B3 ? detalhe.B3 + '. ' : '') + avisoB3.replace(/\.$/, '');
  const anual = anualDe(origem.A2M, respostas.A2M, { d, c, fat });
  return { respostas, origem, detalhe, nota, anual };
}

// o que é o faturamento anual (A3, o mensal × 12) quando o mensal veio do sistema: de que 12 meses é (texto puro)
function anualDe(fonte, valor, { d, c, fat }) {
  if (valor == null || valor === '') return '';
  if (fonte === 'receita') {
    const rc = d.receita || {};
    const pa = String(rc.competencia || '').slice(0, 7);
    if (!RX_MES.test(pa)) return '';
    const meses = mesesDaEmpresa(c.data_abertura, pa);
    return meses < 12
      ? 'É o RBT12 do PGDAS de ' + mesBR(pa) + ' levado a 12 meses: a empresa tem ' + plural(meses, 'mês', 'meses') + ' antes de ' + mesBR(pa) + ', desde a abertura.'
      : 'É o RBT12 do PGDAS de ' + mesBR(pa) + ': os 12 meses fechados ' + periodo(mesMais(pa, -12), mesMais(pa, -1)) + '.';
  }
  if (fonte === 'dominio' && fat) {
    return fat.meses === 12
      ? 'É a soma dos 12 meses fechados ' + periodo(fat.de, fat.ate) + ' no Domínio.'
      : 'É a média de ' + plural(fat.meses, 'mês', 'meses') + ' (' + periodo(fat.de, fat.ate).replace(/^em /, '') + ') × 12: o Domínio tem faturamento dela só desde ' + mesBR(fat.de) + '.';
  }
  if (fonte === 'reforma') return 'É a receita mensal da ficha da Reforma × 12: o período da simulação não fica guardado.';
  return '';
}

// o detalhe de uma resposta de respostasDoSistema (texto puro, a tela escapa); '' quando a etiqueta já diz tudo
function detalheDe(id, fonte, valor, { d, c, num, fat, hoje }) {
  const k = d.carteira || {};
  const obr = (d.obrigacoes || []).map(String);
  const cnae = String(c.cnae_principal || '').trim();
  if (fonte === 'cadastro') {
    if (id === 'A4') return c.natureza_juridica ? 'pela natureza jurídica do cadastro (' + String(c.natureza_juridica).trim() + ')' : '';
    if (id === 'A11') return k.ramo ? 'o CNAE principal do cadastro e o ramo da carteira' : '';
    if (id === 'D13') return 'o CNAE principal ' + cnae + ' (construção ou transporte)';
    if (id === 'D17') return 'o CNAE principal ' + cnae + ' (saúde)';
    if (id === 'D18') return 'o CNAE principal ' + cnae + ' (aluguel e administração de imóveis)';
    return '';
  }
  if (fonte === 'socios') return plural(Number(valor), 'sócio', 'sócios') + ' no cadastro da empresa';
  if (fonte === 'fatorR') return 'a empresa está nas empresas do Fator R';
  if (fonte === 'carteira') {
    if (id === 'B8') return 'o campo Sistemas da carteira ("' + String(k.sistemas || '').trim() + '")';
    return 'é cliente da carteira: não vem de outro escritório';
  }
  if (fonte === 'boletos' || fonte === 'conta_azul') {
    const h = d.hoje || {};
    if (fonte === 'conta_azul') return 'a mensalidade no Conta Azul' + (h.competencia ? ' de ' + mesBR(h.competencia) : '');
    return h.competencia ? 'o boleto de ' + mesBR(h.competencia) : 'a base de cobrança dos boletos';
  }
  if (fonte === 'reforma') {
    if (id === 'D10') return 'a decisão na campanha da Reforma: ' + (valor === 'Sim' ? 'o IBS e a CBS por fora' : 'o IBS e a CBS por dentro');
    return 'a receita mensal da ficha da Reforma Tributária (a simulação gravada: o período dela não fica guardado)';
  }
  if (fonte === 'regularizacoes') {
    const regs = (d.regularizacoes || []).map(String);
    const abertas = regs.filter(s => ATIVAS_REG.includes(s)).length;
    let t = abertas ? plural(abertas, 'regularização aberta', 'regularizações abertas') + ' no sistema' : 'nenhuma regularização aberta no sistema (' + plural(regs.length, 'concluída ou parada', 'concluídas ou paradas') + ')';
    const pas = passivoDaReceita(d.situacao, hoje);
    if (pas && !pas.velho && pas.tem) t += '; e o relatório de situação fiscal de ' + diaBR(pas.dia) + ' tem ' + plural(pas.n, 'pendência', 'pendências');
    return t;
  }
  if (fonte === 'situacao') {
    const pas = passivoDaReceita(d.situacao, hoje);
    if (!pas || pas.velho) return 'o relatório de situação fiscal da Receita';
    return pas.tem ? 'o relatório de situação fiscal de ' + diaBR(pas.dia) + ' tem ' + plural(pas.n, 'pendência', 'pendências') + (pas.orgaos.length ? ' (' + juntarE(pas.orgaos) + ')' : '')
      : 'o relatório de situação fiscal de ' + diaBR(pas.dia) + ' não tem pendência na Receita nem na PGFN (o estadual e o municipal não entram nele)';
  }
  if (fonte === 'obrigacoes') {
    const n = obr.map(norm);
    if (id === 'B3') {
      const nf = obr.filter(o => EMITE_NOTAS.test(norm(o)));
      return nf.length ? 'a obrigação "' + nf[0] + '" está vinculada: o escritório emite as notas' : 'nenhuma obrigação de emitir as notas vinculada (a empresa tem ' + plural(obr.length, 'outra', 'outras') + ')';
    }
    if (id === 'D12') {
      const ps = obr.filter(o => PARCELAMENTO.test(norm(o)));
      let t = ps.length ? plural(ps.length, 'obrigação de parcelamento vinculada', 'obrigações de parcelamento vinculadas') + ' (' + ps.join(', ') + ')' : 'nenhuma obrigação de parcelamento vinculada';
      const pas = passivoDaReceita(d.situacao, hoje);
      if (pas && !pas.velho && pas.parcelamentos.length) t += '; o relatório de situação fiscal de ' + diaBR(pas.dia) + ' mostra parcelamento com pendência (' + pas.parcelamentos.join(', ') + ')';
      return t;
    }
    if (id === 'D13') { const st = obr.find(o => ICMS_ST.test(norm(o))); return st ? 'a obrigação "' + st + '" está vinculada' : 'as obrigações vinculadas'; }
    const re = OBRIGACAO_DA_QUESTAO[id];
    if (re) {
      const achou = obr.find((o, i) => re.test(n[i]));
      return achou ? 'a obrigação "' + achou + '" está vinculada' : 'nenhuma obrigação ' + (NOME_DA_OBRIGACAO[id] || '') + ' vinculada (a empresa tem ' + plural(obr.length, 'outra', 'outras') + ')';
    }
    return 'as obrigações vinculadas à empresa';
  }
  if (fonte === 'receita' && id === 'A2M') {
    const rc = d.receita || {};
    const pa = String(rc.competencia || '').slice(0, 7);
    const meses = mesesDaEmpresa(c.data_abertura, pa);
    const de12 = RX_MES.test(pa) ? mesMais(pa, -12) : null, ate12 = RX_MES.test(pa) ? mesMais(pa, -1) : null;
    let t = meses < 12
      ? 'o RBT12 da declaração do PGDAS de ' + mesBR(pa) + ' (' + reais(rc.receita_12_meses) + ') ÷ os ' + meses + ' meses desde a abertura da empresa'
      : 'o RBT12 da declaração do PGDAS de ' + mesBR(pa) + ': ' + reais(rc.receita_12_meses) + ' nos 12 meses fechados ' + periodo(de12, ate12) + ', ÷ 12';
    if (fat && fat.meses === 12 && fat.ate > (ate12 || '')) t += '. O Domínio, ' + periodo(fat.de, fat.ate) + ', dá ' + reais(fat.media) + ' por mês';
    return t;
  }
  if (fonte === 'dominio') {
    if (id === 'A2M' && fat) {
      const como = fat.simples && !fat.bruta ? 'a apuração do Simples' : fat.bruta && !fat.simples ? 'a receita bruta pelos acumuladores de faturamento' : 'a apuração do Simples e, sem ela, a receita bruta';
      return 'a média de ' + plural(fat.meses, 'mês', 'meses') + ' de faturamento no Domínio, ' + periodo(fat.de, fat.ate) + ' (' + como + '; ' + reais(fat.total) + ' no período)'
        + (fat.meses < 12 ? ': antes de ' + mesBR(fat.de) + ', o Domínio não tem faturamento dela' : '');
    }
    if (!num) return '';
    if (id === 'B1' && num.notasSaida) return 'a média de ' + num1(num.notasSaida.media) + ' notas emitidas por mês, ' + periodo(num.notasSaida.de, num.notasSaida.ate) + ' (' + plural(num.notasSaida.meses, 'mês', 'meses') + '), na faixa ' + valor;
    if (id === 'B2' && num.notasEntrada) return 'a média de ' + num1(num.notasEntrada.media) + ' notas recebidas por mês, ' + periodo(num.notasEntrada.de, num.notasEntrada.ate) + ' (' + plural(num.notasEntrada.meses, 'mês', 'meses') + '), na faixa ' + valor;
    if (id === 'C1' && num.folha) return plural(num.folha.ativos, 'funcionário ativo', 'funcionários ativos') + ' no último dia de ' + mesBR(num.folha.mes);
    if (id === 'C3' && num.folha) return plural(Number(num.folha.afastados) || 0, 'afastado', 'afastados') + ' no último dia de ' + mesBR(num.folha.mes);
    if (id === 'C4' && num.mov) return num1(num.mov.media) + ' admissões e desligamentos por mês, na média ' + periodo(num.mov.de, num.mov.ate) + ' (' + plural(num.mov.admissoes, 'admissão', 'admissões') + ' e ' + plural(num.mov.desligamentos, 'desligamento', 'desligamentos') + ')';
    if (id === 'C5' && num.proLabore) return num.proLabore.n > 0 ? 'o pró-labore calculado em ' + mesBR(num.proLabore.mes) + ' para ' + plural(num.proLabore.n, 'sócio', 'sócios')
      : 'nenhum pró-labore calculado ' + periodo(num.proLabore.de, num.proLabore.ate);
    if (id === 'C6' && num.proLabore && num.proLabore.n > 0) return plural(num.proLabore.n, 'sócio', 'sócios') + ' com o pró-labore calculado em ' + mesBR(num.proLabore.mes);
    return '';
  }
  return '';
}

// ============================================================
// Quem mudou o quê na revisão
// ============================================================
export const MANUAIS = '_manuais', MARCA_SISTEMA = '_sistema';
// registrarMudanca(respostas, id, { sistema, email, agora }): depois de a pessoa mudar a resposta (respostas[id] já é a
// nova). Igual à do sistema: sai do registro; apagada a que o sistema não tinha: sai; senão, quem, quando e o que o
// sistema dizia. Muda o objeto e o devolve.
export function registrarMudanca(respostas, id, { sistema = null, email = '', agora = new Date().toISOString() } = {}) {
  if (!respostas || !id) return respostas;
  const m = { ...(respostas[MANUAIS] && typeof respostas[MANUAIS] === 'object' ? respostas[MANUAIS] : {}) };
  const temS = !vazio(sistema), v = respostas[id];
  if ((temS && mesmaResposta(v, sistema)) || (!temS && vazio(v))) delete m[id];
  else m[id] = { por: String(email || ''), em: agora, ...(temS ? { sistema } : {}) };
  if (Object.keys(m).length) respostas[MANUAIS] = m; else delete respostas[MANUAIS];
  return respostas;
}
// fotoDoSistema(pre, hoje) → { em, r }: o que o sistema dizia no dia em que a revisão nasce (fica em respostas._sistema)
export function fotoDoSistema(pre, hoje) {
  const r = {};
  Object.entries((pre && pre.respostas) || {}).forEach(([id, v]) => { if (!vazio(v)) r[id] = v; });
  return { em: String(hoje || '').slice(0, 10), r };
}
// estadoDaResposta(id, respostas, pre) → { tipo, … }: 'sistema' (a do sistema, como está), 'manual' (mudada à mão, com
// quem e quando), 'mudou' (a revisão tem o que o sistema dizia quando ela nasceu, e o sistema mudou depois), 'diferente'
// (o sistema tem outra, e a revisão não diz quem mudou: é de antes do registro), 'nota' (o sistema não respondeu, mas tem
// o que dizer), 'nenhum'
export function estadoDaResposta(id, respostas, pre) {
  const v = respostas ? respostas[id] : undefined;
  const p = pre || {};
  const s = p.respostas ? p.respostas[id] : undefined;
  const temS = !vazio(s);
  const man = respostas && respostas[MANUAIS] && respostas[MANUAIS][id] ? respostas[MANUAIS][id] : null;
  const foto = respostas && respostas[MARCA_SISTEMA] && typeof respostas[MARCA_SISTEMA] === 'object' ? respostas[MARCA_SISTEMA] : null;
  const fonte = temS ? (p.origem || {})[id] || null : null, detalhe = temS ? (p.detalhe || {})[id] || '' : '';
  if (temS && mesmaResposta(v, s)) return { tipo: 'sistema', fonte, detalhe };
  if (man) return { tipo: 'manual', por: man.por || '', em: man.em || '', valor: vazio(v) ? null : v, sistema: temS ? s : null, fonte, detalhe };
  const antes = foto && foto.r && !vazio(foto.r[id]) ? foto.r[id] : null;
  if (antes != null && !vazio(v) && mesmaResposta(v, antes)) return { tipo: 'mudou', valor: v, sistema: temS ? s : null, quando: foto.em || '', fonte, detalhe };
  if (temS) return { tipo: 'diferente', valor: vazio(v) ? null : v, sistema: s, fonte, detalhe };
  if ((p.nota || {})[id]) return { tipo: 'nota', nota: p.nota[id] };
  return { tipo: 'nenhum' };
}
// o nome de quem mudou (o da equipe pelo e-mail; senão o começo do e-mail)
export const nomeDeQuem = email => nomePorEmail(email) || String(email || '').split('@')[0] || 'alguém';
// o instante em Brasília: "20/12/2026, 21:10"
export function quandoBR(iso) {
  const t = Date.parse(iso || '');
  if (!Number.isFinite(t)) return '';
  try {
    return new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(t));
  } catch (e) { return new Date(t).toISOString().slice(0, 16).replace('T', ' '); }
}
// textoDoEstado(e, formatar, revisao) → { chip, classe, linha, botao, titulo } | null: a etiqueta ao lado da pergunta e a
// linha embaixo (texto puro: a tela escapa). formatar(valor) mostra o valor como a pergunta mostra (o dinheiro, por
// exemplo); revisao: { autor, em } da revisão aberta (o e-mail e o dia), pra dizer de quem é a resposta de antes do registro
export function textoDoEstado(e, formatar = v => String(v), revisao = null) {
  if (!e || e.tipo === 'nenhum') return null;
  const fonte = rotuloDaFonte(e.fonte);
  // "O sistema diz 2. Domínio: 2 contas de banco…" (sem o detalhe: "O sistema diz 2 (Domínio).")
  const diz = (verbo, v) => verbo + ' ' + formatar(v) + (e.detalhe ? '. ' + fonte + ': ' + e.detalhe + '.' : ' (' + fonte + ').');
  if (e.tipo === 'sistema') return { chip: fonte, classe: 'sis', linha: e.detalhe ? 'De onde veio: ' + e.detalhe + '.' : '', botao: null, titulo: 'Veio do sistema (' + fonte + ')' };
  if (e.tipo === 'manual') {
    const quem = nomeDeQuem(e.por), quando = quandoBR(e.em);
    const feito = e.valor == null ? 'Apagada à mão' : e.sistema == null ? 'Respondida à mão' : 'Mudada à mão';
    let linha = '';
    if (e.sistema != null) linha = feito + ' por ' + quem + (quando ? ' em ' + quando : '') + '. ' + diz('O sistema diz', e.sistema);
    else if (e.valor == null) linha = feito + ' por ' + quem + (quando ? ' em ' + quando : '') + '.';
    return { chip: '✎ ' + quem, classe: 'mao', linha, botao: e.sistema != null ? 'Voltar ao do sistema' : null, titulo: feito + ' por ' + quem + (quando ? ' em ' + quando : '') };
  }
  if (e.tipo === 'mudou') {
    const dia = diaBR(e.quando);
    const linha = e.sistema != null
      ? 'A revisão tem o que o sistema dizia' + (dia ? ' em ' + dia : '') + '. ' + diz('Agora ele diz', e.sistema)
      : 'A revisão tem o que o sistema dizia' + (dia ? ' em ' + dia : '') + '. Agora ele não tem mais essa resposta.';
    return { chip: 'o sistema mudou', classe: 'outro', linha, botao: e.sistema != null ? 'Trocar pelo de agora' : null, titulo: 'O sistema mudou depois da revisão' };
  }
  if (e.tipo === 'diferente') {
    const deQuem = revisao && (revisao.autor || revisao.em)
      ? ' (a revisão foi criada' + (revisao.autor ? ' por ' + nomeDeQuem(revisao.autor) : '') + (revisao.em && diaBR(revisao.em) ? ' em ' + diaBR(revisao.em) : '') + ')' : '';
    const linha = e.valor == null
      ? diz('O sistema tem', e.sistema) + ' Esta revisão está sem a resposta.'
      : diz('O sistema diz', e.sistema) + ' Esta revisão tem outra resposta, de antes do registro de quem muda' + deQuem + '.';
    return { chip: e.valor == null ? 'o sistema tem' : fonte + ' diz outro', classe: 'outro', linha, botao: e.valor == null ? 'Usar o do sistema' : 'Trocar pelo do sistema',
      titulo: e.valor == null ? 'O sistema tem a resposta, e esta revisão está sem ela' : 'O sistema tem outra resposta' };
  }
  if (e.tipo === 'nota') return { chip: null, classe: 'nota', linha: e.nota, botao: null, titulo: '' };
  return null;
}

// o resumo do alto da revisão: quantas vieram do sistema (por fonte), quantas mudaram à mão (e quem) e em quantas o sistema
// tem outro valor. ids: as perguntas à vista
export function resumoDasFontes(ids, respostas, pre) {
  const porFonte = new Map(), quem = new Set(), manuais = [], diferentes = [];
  let sistema = 0;
  (ids || []).forEach(id => {
    const e = estadoDaResposta(id, respostas, pre);
    if (e.tipo === 'sistema') { sistema++; const f = rotuloDaFonte(e.fonte); porFonte.set(f, (porFonte.get(f) || 0) + 1); }
    else if (e.tipo === 'manual' && e.sistema != null) { manuais.push(id); quem.add(nomeDeQuem(e.por)); }
    else if (e.tipo === 'mudou' || e.tipo === 'diferente') diferentes.push(id);
  });
  return { sistema, porFonte: [...porFonte.entries()].sort((a, b) => b[1] - a[1]), manuais, quem: [...quem], diferentes };
}
// a frase do resumo (texto puro)
export function textoDoResumo(r) {
  if (!r) return '';
  const partes = [];
  if (r.sistema) partes.push(plural(r.sistema, 'resposta veio', 'respostas vieram') + ' do sistema: ' + juntarE(r.porFonte.map(([f, n]) => f + ' ' + n)) + '.');
  if (r.manuais.length) partes.push(plural(r.manuais.length, 'foi mudada', 'foram mudadas') + ' à mão, por ' + juntarE(r.quem) + '.');
  if (r.diferentes.length) partes.push('Em ' + r.diferentes.length + ', o sistema diz outra coisa agora.');
  return partes.join(' ');
}

// as respostas mudadas à mão de uma revisão gravada (a linha da Carteira): [{ id, por, em, trocou }] — trocou: era uma
// resposta do sistema
export function manuaisDaRevisao(revisao) {
  const m = revisao && revisao.respostas && revisao.respostas[MANUAIS];
  if (!m || typeof m !== 'object') return [];
  return Object.entries(m).filter(([, x]) => x && typeof x === 'object').map(([id, x]) => ({ id, por: x.por || '', em: x.em || '', trocou: !vazio(x.sistema) }));
}
