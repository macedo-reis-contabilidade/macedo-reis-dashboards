// ============================================================
// MACEDO & REIS — A planilha de frios do DP no cadastro da Folha de pagamento (10/12/2026)
// Pedido do Samuel: "criar um botão de importação pra que se possa importar os excel de cada empresa que a Vitória tem,
// que é onde ela ainda faz os frios, vou tentando implementar esse modo de fazer pelo sistema empresa por empresa com ela".
// A planilha da Vitória (uma por empresa) tem a aba FUNCIONÁRIOS (Nº, FUNCIONÁRIOS, SALÁRIO, COMPETÊNCIA): a lista de
// agora em cima e, depois de linhas em branco, as listas antigas (o histórico, que não entra); e as abas dos recibos, com o
// nome e o CNPJ da empresa no alto. Aqui fica a regra, sem DOM: ler a lista de agora e dizer o que acontece com cada um
// (novo, o valor muda, já está igual, nome parecido demais pra decidir sozinho).
// ============================================================

import { acharFuncionario, chaveDoNome } from './cartao-ponto.js';

const semAcento = t => String(t ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '');
const cel = v => (v == null ? '' : String(v).replace(/\s+/g, ' ').trim());
const RX_NOME = /^(funcionari|empregad|colaborador|nome)/;
const RX_VALOR = /^(salario|valor|hora|r\$)/;

// o valor da célula: o número do Excel, ou o texto "1.234,56", "R$ 9,50", "9.5"
export function valorDaCelula(v) {
  if (typeof v === 'number') return isFinite(v) ? v : null;
  let s = cel(v).replace(/^r\$\s*/i, '');
  if (!s) return null;
  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) s = s.replace(/\./g, '').replace(',', '.');
  else s = s.replace(',', '.');
  return /^\d+(\.\d+)?$/.test(s) ? Number(s) : null;
}
// quem recebe por hora tem o valor de hora (R$ 8 a 30); por mês, o salário. Na dúvida, a tela deixa trocar.
export const tipoPeloValor = v => (Number(v) > 100 ? 'mes' : 'hora');

// a empresa da planilha: o CNPJ no alto de uma das abas (o "CNPJ: 00.000.000/0000-00" dos recibos) e o nome na linha de cima
export function empresaDaPlanilha(abas) {
  for (const a of abas || []) {
    const linhas = (a.linhas || []).slice(0, 8);
    for (let i = 0; i < linhas.length; i++) {
      const l = Array.isArray(linhas[i]) ? linhas[i] : [];
      for (let j = 0; j < l.length; j++) {
        const m = /cnpj\s*:?\s*([\d.\/-]{14,18})/i.exec(cel(l[j]));
        if (!m) continue;
        const cnpj = m[1].replace(/\D/g, '');
        if (cnpj.length !== 14) continue;
        const acima = i > 0 && Array.isArray(linhas[i - 1]) ? cel(linhas[i - 1][j]) : '';
        return { cnpj, nome: acima || null };
      }
    }
  }
  return null;
}

// a lista de agora: a aba dos funcionários, a linha dos títulos, e da primeira linha com nome até a primeira em branco
export function lerPlanilhaDeFrios(abas) {
  const lista = abas || [];
  const nomeAba = a => semAcento(a.nome).toLowerCase();
  const candidatas = [...lista.filter(a => /funcion|empregad|colaborador/.test(nomeAba(a))), ...lista.filter(a => !/funcion|empregad|colaborador/.test(nomeAba(a)))];
  for (const aba of candidatas) {
    const linhas = (aba.linhas || []).map(l => (Array.isArray(l) ? l : []));
    for (let i = 0; i < Math.min(linhas.length, 12); i++) {
      const t = linhas[i].map(c => semAcento(cel(c)).toLowerCase());
      const cNome = t.findIndex(x => RX_NOME.test(x));
      const cValor = t.findIndex(x => RX_VALOR.test(x));
      if (cNome < 0 || cValor < 0) continue;
      const funcionarios = [], repetidos = [];
      let j = i + 1;
      while (j < linhas.length && !cel(linhas[j][cNome]) && valorDaCelula(linhas[j][cValor]) == null) j++;   // as linhas em branco antes da lista
      for (; j < linhas.length; j++) {
        const nome = cel(linhas[j][cNome]);
        if (!nome) break;
        const valor = valorDaCelula(linhas[j][cValor]);
        const item = { nome: nome.slice(0, 120), valor: valor != null && valor > 0 ? valor : null, tipo_valor: valor != null ? tipoPeloValor(valor) : 'hora', linha: j + 1 };
        if (funcionarios.some(f => chaveDoNome(f.nome) === chaveDoNome(item.nome))) { repetidos.push(item); continue; }
        funcionarios.push(item);
      }
      // o que vem depois da primeira linha em branco: as listas antigas
      const antigas = linhas.slice(j).filter(l => cel(l[cNome])).length;
      if (!funcionarios.length) continue;
      return { aba: aba.nome, funcionarios, repetidos, antigas, empresa: empresaDaPlanilha(lista) };
    }
  }
  return { erro: 'Não achei a lista dos funcionários: a planilha precisa de uma aba com as colunas do nome (FUNCIONÁRIOS) e do valor (SALÁRIO).', empresa: empresaDaPlanilha(lista) };
}

// o que acontece com cada um da planilha, contra o cadastro da empresa: novo, o valor muda, já está igual, ou parecido com
// mais de um (escolher na tela). Quem está no cadastro e não na planilha só aparece (pode ter saído: a saída se marca no
// cadastro).
export function planoDaImportacao(lidos, existentes) {
  const usados = new Set();
  const itens = (lidos || []).map(l => {
    const achado = acharFuncionario(l.nome, existentes || []);
    const f = achado.id && !usados.has(achado.id) ? (existentes || []).find(x => x.id === achado.id) : null;
    if (f) usados.add(f.id);
    if (!f && achado.candidatos.length > 1) return { ...l, acao: 'duvida', func: null, candidatos: achado.candidatos, marcado: false };
    if (!f) return { ...l, acao: l.valor == null ? 'sem_valor' : 'novo', func: null, candidatos: [], marcado: l.valor != null };
    const igual = Number(f.valor) === Number(l.valor) && f.tipo_valor === l.tipo_valor;
    if (l.valor == null || igual) return { ...l, acao: 'igual', func: f, candidatos: [], marcado: false };
    return { ...l, acao: 'atualizar', func: f, candidatos: [], marcado: true };
  });
  const fora = (existentes || []).filter(f => !usados.has(f.id) && !f.saida);
  return { itens, fora };
}
