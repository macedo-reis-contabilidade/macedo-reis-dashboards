// ============================================================
// MACEDO & REIS — os honorários de cada contabilidade pela ponte (07/12/2026)
// O que cada empresa do Controle das contabilidades pagou ao escritório, pelo espelho do Conta Azul (ca_parcelas e
// ca_baixas), pra ponte do PC lançar a provisão e o pagamento dos honorários no dia e no valor de verdade, como na
// empresa do teste (docs/FILA-CODE-2026-11-24-TESTE-FINAL.md, item 2.4), nas contabilidades que ela prepara
// (docs/FILA-CODE-2026-12-07-CONTABILIDADES.md).
// A pessoa do Conta Azul é ligada à empresa por um caminho de dois:
//   'id'   — a pessoa do adicional anual que o sistema lançou pra empresa (ca_vendas_lancadas guarda as duas: a função
//            ca-vendas acha a pessoa pelo CNPJ ou o CPF dela no Conta Azul);
//   'nome' — sem ela, o nome: a razão social ou o fantasia iguais ao nome da pessoa, ou o começo dele (com 7 letras ou
//            mais), sem acento, pontuação, o LTDA, ME, EPP… e o CNPJ ou o CPF na frente ou no fim (o do MEI). Vale só
//            quando a pessoa casa com uma empresa só do cadastro inteiro (a matriz e a filial, pela raiz do CNPJ, contam
//            como uma, e aí vale a do Controle) e a empresa, com uma pessoa só. Na empresa que ficou sem nenhuma pessoa,
//            e só com a pessoa que nenhum nome do cadastro explica (08/12/2026): o documento que o nome dela traz (o MEI
//            que virou LTDA segue no Conta Azul com o nome de antes, "12.345.678 FULANO", e a raiz do CNPJ é a mesma)
//            e, sem ele, o nome da empresa inteiro dentro do nome da pessoa, com 12 letras ou mais ("FULANA POUSADA
//            TAL"), com as mesmas travas. Também vai como 'nome': a ponte confere com o passado antes de usar.
// O que casa com mais de um fica sem ligação ('ambigua'): nada vai, e a ponte diz; sem nada, `como` nulo.
// Vai o código do Domínio, como foi ligada e as parcelas (o tipo, a competência, o vencimento, o total, o pago, o que
// falta, a situação e cada pagamento). Nada de nome, documento, descrição nem id do Conta Azul.
// Puro: quem lê o banco é o servidor.js. Testes: tests/ponte-funcao.test.mjs.
// ============================================================

import { MES, mesAntes, naCarteira } from './contabil.js';

// as categorias de receita do Conta Azul do escritório, pelo nome sem acento, sem maiúscula e sem espaço sobrando
const TIPOS = new Map([
  ['honorarios mensais', 'mensal'],
  ['mei - contratos', 'mensal'],
  ['honorario adicional anual', 'adicional'],
  ['servicos extras', 'extra'],
  ['consultoria contabil', 'extra'],
  ['processos certpar', 'extra'],
  ['renegociacoes', 'renegociacao'],
  ['irpf', 'pessoal'],
  ['mei declaracao anual', 'pessoal'],
  ['mei - servicos prestados', 'pessoal'],
  ['produtor rural', 'pessoal'],
  ['repasse de clientes', 'repasse'],
  ['repasses diversos', 'repasse']
]);
const DESCONTO = 'descontos incondicionais concedidos';
const SITUACOES = { ACQUITTED: 'pago', PARTIAL: 'parcial', PENDING: 'aberto', OVERDUE: 'atrasado', LOST: 'perdido' };
const SUFIXOS = new Set(['LTDA', 'ME', 'EPP', 'EIRELI', 'SA']);
/** O espelho do Conta Azul está inteiro desde a competência 12/2024: antes dela, o que falta não quer dizer nada. */
export const ESPELHO_DESDE = '2024-12';

const semAcento = s => String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const ehDocumento = t => /^[\d.\-/]+$/.test(t) && t.replace(/\D/g, '').length >= 8;

/** O nome pra comparar: sem acento, em maiúsculas, sem o CNPJ ou o CPF na frente ou no fim (o do MEI), sem pontuação
 *  e sem o LTDA, ME, EPP, EIRELI e S/A. */
export function nomeParaComparar(s) {
  const partes = semAcento(s).toUpperCase().replace(/&/g, ' E ').trim().split(/\s+/).filter(Boolean);
  while (partes.length && ehDocumento(partes[0])) partes.shift();
  while (partes.length && ehDocumento(partes[partes.length - 1])) partes.pop();
  const base = partes.join(' ').replace(/\bS\s*[./]?\s*A\b/g, 'SA').replace(/[^A-Z0-9]+/g, ' ');
  return base.split(' ').filter(p => p && !SUFIXOS.has(p)).join(' ');
}

/** O tipo da parcela pelas categorias dela (a do desconto incondicional, que vem junto, não decide). */
export function tipoDaParcela(categorias) {
  const nomes = (Array.isArray(categorias) ? categorias : [])
    .map(c => semAcento(c && c.nome).toLowerCase().replace(/\s+/g, ' ').trim()).filter(n => n && n !== DESCONTO);
  for (const n of nomes) if (TIPOS.has(n)) return TIPOS.get(n);
  return 'outro';
}

export function situacaoDaParcela(status) {
  return SITUACOES[String(status || '').toUpperCase()] || 'outra';
}

const dinheiro = v => (v == null || v === '' || !Number.isFinite(Number(v)) ? null : Math.round(Number(v) * 100) / 100);
const dia = v => (v && /^\d{4}-\d{2}-\d{2}/.test(String(v)) ? String(v).slice(0, 10) : null);
const porDia = (a, b) => ((a.dia || '') < (b.dia || '') ? -1 : (a.dia || '') > (b.dia || '') ? 1 : 0);

/** Os pagamentos da parcela: as baixas dela, quando o espelho as tem (a parcela paga em mais de uma vez); senão, o pago
 *  no dia do pagamento. O juro, a multa e o desconto vêm só da baixa: na parcela, o pago acima do total é o juro e a
 *  multa, e o abaixo dele, o desconto. */
export function pagamentosDaParcela(p, baixas) {
  const dela = (baixas || []).filter(b => b && dia(b.data_pagamento) && dinheiro(b.valor) > 0)
    .map(b => ({ dia: dia(b.data_pagamento), valor: dinheiro(b.valor), juros: dinheiro(b.juros), multa: dinheiro(b.multa), desconto: dinheiro(b.desconto) }))
    .sort(porDia);
  if (dela.length) return dela;
  const pago = dinheiro(p && p.pago);
  if (pago > 0 && dia(p.data_pagamento)) return [{ dia: dia(p.data_pagamento), valor: pago, juros: null, multa: null, desconto: null }];
  return [];
}

// a família de uma empresa do cadastro: a raiz do CNPJ (a matriz e as filiais são uma), ou ela mesma
const familia = c => {
  const d = String(c && c.documento || '').replace(/[^0-9A-Za-z]/g, '');
  return d.length === 14 ? 'raiz:' + d.slice(0, 8).toUpperCase() : 'id:' + c.id;
};
const casa = (nomes, np) => nomes.some(n => np === n || (n.length >= 7 && np.startsWith(n + ' ')));
// o nome inteiro da empresa dentro do nome da pessoa, palavra por palavra, só com 12 letras ou mais
const contem = (nomes, np) => nomes.some(n => n.length >= 12 && (' ' + np + ' ').includes(' ' + n + ' '));
const soDigitos = c => String(c && c.documento || '').replace(/[^0-9A-Za-z]/g, '').toUpperCase();

/** Os documentos que o nome da pessoa traz, só os dígitos: a raiz do CNPJ (8, a do MEI: "12.345.678 FULANO"), o CPF
 *  (11) ou o CNPJ inteiro (14). */
export function documentosDoNome(nome) {
  return semAcento(nome).toUpperCase().split(/\s+/).filter(ehDocumento)
    .map(t => t.replace(/\D/g, '')).filter(d => d.length === 8 || d.length === 11 || d.length === 14);
}

/** Liga as empresas `alvos` (ids) às pessoas do Conta Azul: Map cliente_id → { pid, como: 'id' | 'nome' } ou
 *  { como: 'ambigua' }. cadastro: as empresas do cadastro inteiro ({ id, nome_principal, nome_fantasia, documento });
 *  lancadas: ca_vendas_lancadas ({ cliente_id, ca_cliente_id }); pessoas: Map pid → nome (as das parcelas lidas). */
export function ligarPessoas({ alvos, cadastro, lancadas, pessoas }) {
  const out = new Map();
  const alvo = new Set(alvos || []);
  const porCliente = new Map();
  (lancadas || []).forEach(l => {
    if (!l || !l.cliente_id || !l.ca_cliente_id) return;
    if (!porCliente.has(l.cliente_id)) porCliente.set(l.cliente_id, new Set());
    porCliente.get(l.cliente_id).add(l.ca_cliente_id);
  });
  const tomadas = new Set();
  porCliente.forEach(pids => pids.forEach(pid => tomadas.add(pid)));
  alvo.forEach(id => {
    const pids = porCliente.get(id);
    if (!pids) return;
    out.set(id, pids.size === 1 ? { pid: [...pids][0], como: 'id' } : { como: 'ambigua' });
  });
  const empresas = (cadastro || []).filter(c => c && c.id).map(c => ({
    id: c.id, fam: familia(c),
    nomes: [...new Set([nomeParaComparar(c.nome_principal), nomeParaComparar(c.nome_fantasia)])].filter(n => n.length >= 3)
  })).filter(c => c.nomes.length);
  // a pessoa achada (`achadas`, as empresas do cadastro que ela explica) vira candidata da empresa do Controle que
  // espera (`espera`), só quando é de uma família só e a família tem uma empresa só esperando; senão, a dúvida
  const marcar = (achadas, pid, cand, duv, espera) => {
    const daqui = achadas.filter(c => alvo.has(c.id) && espera(c.id));
    if (!daqui.length) return;
    if (new Set(achadas.map(c => c.fam)).size !== 1 || daqui.length > 1) { daqui.forEach(c => duv.add(c.id)); return; }
    if (!cand.has(daqui[0].id)) cand.set(daqui[0].id, new Set());
    cand.get(daqui[0].id).add(pid);
  };
  const candidatas = new Map();   // cliente_id → Set de pessoas
  const duvida = new Set();
  const explicadas = new Set();   // as pessoas que algum nome do cadastro explica
  const lista = [...(pessoas || new Map()).entries()].filter(([pid]) => !tomadas.has(pid));
  lista.forEach(([pid, nome]) => {
    const np = nomeParaComparar(nome);
    if (!np) return;
    const achadas = empresas.filter(c => casa(c.nomes, np));
    if (achadas.length) explicadas.add(pid);
    marcar(achadas, pid, candidatas, duvida, id => !out.has(id));
  });
  // a sobra: a empresa sem nenhuma pessoa até aqui, pela pessoa que nenhum nome do cadastro explica
  const semNada = id => !out.has(id) && !candidatas.has(id) && !duvida.has(id);
  const porDoc = new Map(), porRaiz = new Map();
  (cadastro || []).filter(c => c && c.id).forEach(c => {
    const d = soDigitos(c), e = { id: c.id, fam: familia(c) };
    if (d.length === 11 || d.length === 14) { if (!porDoc.has(d)) porDoc.set(d, []); porDoc.get(d).push(e); }
    if (d.length === 14) { if (!porRaiz.has(d.slice(0, 8))) porRaiz.set(d.slice(0, 8), []); porRaiz.get(d.slice(0, 8)).push(e); }
  });
  const peloDoc = new Map(), duvidaDoc = new Set(), pessoasDoDoc = new Set();
  lista.forEach(([pid, nome]) => {
    if (explicadas.has(pid)) return;
    const achadas = [];
    documentosDoNome(nome).forEach(d => achadas.push(...(d.length === 8 ? porRaiz.get(d) || []
      : porDoc.get(d) || (d.length === 14 ? porRaiz.get(d.slice(0, 8)) || [] : []))));
    if (!achadas.length) return;
    pessoasDoDoc.add(pid);
    marcar([...new Map(achadas.map(c => [c.id, c])).values()], pid, peloDoc, duvidaDoc, semNada);
  });
  const peloNome = new Map(), duvidaNome = new Set();
  lista.forEach(([pid, nome]) => {
    if (explicadas.has(pid) || pessoasDoDoc.has(pid)) return;
    const np = nomeParaComparar(nome);
    if (!np) return;
    marcar(empresas.filter(c => contem(c.nomes, np)), pid, peloNome, duvidaNome,
      id => semNada(id) && !peloDoc.has(id) && !duvidaDoc.has(id));
  });
  alvo.forEach(id => {
    if (out.has(id)) return;
    for (const [cand, duv] of [[candidatas, duvida], [peloDoc, duvidaDoc], [peloNome, duvidaNome]]) {
      const c = cand.get(id);
      if (duv.has(id) || (c && c.size > 1)) { out.set(id, { como: 'ambigua' }); return; }
      if (c && c.size === 1) { out.set(id, { pid: [...c][0], como: 'nome' }); return; }
    }
  });
  return out;
}

/** A janela das parcelas, pelo vencimento: do começo do espelho inteiro (o vencimento de dez/24) até o fim do segundo
 *  mês depois do `ate` (a parcela da competência do `ate` vence no mês seguinte, e quem paga atrasado, no outro). */
export function janelaDosHonorarios(ate) {
  const [a, m] = mesAntes(ate, -2).split('-').map(Number);
  return { desde: ESPELHO_DESDE + '-01', ate: new Date(Date.UTC(a, m, 0)).toISOString().slice(0, 10) };
}

/** As empresas do Controle que a contabilidade faz, de hoje na carteira e com código no Domínio, com as parcelas
 *  do Conta Azul delas: [{ codigos, como, parcelas }], pela ordem do menor código. Sem pessoa ligada, `como` nulo (ou
 *  'ambigua') e nenhuma parcela. */
export function honorariosDaPonte({ empresas, carteira, dominio, cadastro, lancadas, parcelas, baixas, hoje }) {
  const naK = new Set((carteira || []).filter(k => naCarteira(k, hoje)).map(k => k.cliente_id));
  const cods = new Map();
  (dominio || []).forEach(d => {
    if (!d || d.cliente_id == null) return;
    const n = Number(d.codigo);
    if (!Number.isInteger(n) || n < 1) return;
    if (!cods.has(d.cliente_id)) cods.set(d.cliente_id, new Set());
    cods.get(d.cliente_id).add(n);
  });
  const vistos = new Set();
  const doControle = (empresas || []).filter(e => {
    if (!e || e.faz !== true || !e.cliente_id || vistos.has(e.cliente_id) || !naK.has(e.cliente_id) || !cods.has(e.cliente_id)) return false;
    vistos.add(e.cliente_id);
    return true;
  });
  const pessoas = new Map(), porPessoa = new Map();
  (parcelas || []).forEach(p => {
    if (!p || !p.fornecedor_cliente_id) return;
    if (!pessoas.has(p.fornecedor_cliente_id)) pessoas.set(p.fornecedor_cliente_id, p.fornecedor_cliente_nome || '');
    if (!porPessoa.has(p.fornecedor_cliente_id)) porPessoa.set(p.fornecedor_cliente_id, []);
    porPessoa.get(p.fornecedor_cliente_id).push(p);
  });
  const ligacao = ligarPessoas({ alvos: doControle.map(e => e.cliente_id), cadastro, lancadas, pessoas });
  const baixasPor = new Map();
  (baixas || []).forEach(b => {
    if (!b || !b.parcela_id) return;
    if (!baixasPor.has(b.parcela_id)) baixasPor.set(b.parcela_id, []);
    baixasPor.get(b.parcela_id).push(b);
  });
  return doControle.map(e => {
    const lig = ligacao.get(e.cliente_id) || null;
    const lista = lig && lig.pid ? (porPessoa.get(lig.pid) || []) : [];
    const saida = lista.map(p => {
      const comp = p.data_competencia ? String(p.data_competencia).slice(0, 7) : null;
      return {
        tipo: tipoDaParcela(p.categorias),
        competencia: comp && MES.test(comp) ? comp : null,
        vencimento: dia(p.data_vencimento),
        total: dinheiro(p.total),
        pago: dinheiro(p.pago),
        aberto: dinheiro(p.nao_pago),
        situacao: situacaoDaParcela(p.status),
        pagamentos: pagamentosDaParcela(p, baixasPor.get(p.id))
      };
    }).sort((a, b) => ((a.vencimento || '') < (b.vencimento || '') ? -1 : (a.vencimento || '') > (b.vencimento || '') ? 1
      : (a.competencia || '') < (b.competencia || '') ? -1 : (a.competencia || '') > (b.competencia || '') ? 1 : 0));
    return { codigos: [...cods.get(e.cliente_id)].sort((a, b) => a - b), como: lig ? lig.como : null, parcelas: saida };
  }).sort((a, b) => a.codigos[0] - b.codigos[0]);
}

/** O resumo pra o log da ponte: quantas empresas por jeito de ligar e quantas parcelas por tipo. */
export function resumoDosHonorarios(lista) {
  const ligadas = { id: 0, nome: 0, ambigua: 0, sem: 0 }, tipos = {};
  (lista || []).forEach(e => {
    ligadas[e.como === 'id' || e.como === 'nome' || e.como === 'ambigua' ? e.como : 'sem']++;
    e.parcelas.forEach(p => { tipos[p.tipo] = (tipos[p.tipo] || 0) + 1; });
  });
  return { empresas: (lista || []).length, ligadas, tipos };
}
