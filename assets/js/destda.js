// Conferência SEDIF/DeSTDA (27/10/2026, pedido da Thalia) — as regras puras da tela fiscal-destda.html.
// Antes ela abria empresa por empresa e nota por nota. Aqui, das notas de entrada do mês (importadas dos XMLs):
//  1. o diferencial de alíquota — a nota de fora do RS com ICMS destacado a 4% (a empresa é a destinatária);
//  2. o ICMS-ST na entrada — o NCM das regras (tabela destda_regras_st: a ração pet, 2309.10.00) vindo dos estados da
//     regra, com qualquer alíquota (mesmo a 12%, o ST é recolhido aqui); a nota diz se o fornecedor já reteve.
// Os dois vêm calculados, nota por nota, com a conta da Thalia conferida ao centavo nas notas dela (abaixo).
//  3. à parte, a conferir (23/12/2026): a mercadoria importada comprada de fornecedor do Simples, que não destaca o ICMS.

export const UFS = ['AC', 'AL', 'AM', 'AP', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MG', 'MS', 'MT', 'PA', 'PB', 'PE', 'PI', 'PR',
  'RJ', 'RN', 'RO', 'RR', 'RS', 'SC', 'SE', 'SP', 'TO'];
export const UF_DA_CASA = 'RS';
// a alíquota interna geral do RS (a modal). O DIFAL da nota a 4% é a diferença, 17% − 4% = 13%, sobre a base do ICMS dos
// itens a 4%, nota por nota — a conta da Thalia, conferida ao centavo com a nota dela (27/10/2026: base 18.038,16 a 4%,
// sem o IPI, → DIFAL 2.344,96). Produto com outra alíquota interna no RS não tem a conta própria aqui
export const ALIQUOTA_INTERNA_RS = 17;

const n = v => { const x = Number(v); return isFinite(x) ? x : 0; };
const centavos = v => Math.round(v * 100) / 100;
// a soma de um campo dos itens em centavos inteiros: o total da nota bate com a soma das linhas da tela
const soma = (itens, campo) => (itens || []).reduce((s, i) => s + Math.round(n(i && i[campo]) * 100), 0) / 100;
export const digitos = s => String(s == null ? '' : s).replace(/\D/g, '');

// o DIFAL de uma nota: a soma das bases do ICMS dos itens a 4% × (interna − 4) ÷ 100, arredondado no centavo (meio
// centavo pra cima), na nota inteira — a conta em centavos inteiros, sem a sobra da vírgula flutuante
export function difalDaNota(itens, interna = ALIQUOTA_INTERNA_RS) {
  const base = (itens || []).reduce((s, i) => s + Math.round(n(i && i.icms_base) * 100), 0);
  return Math.round(base * (interna - 4) / 100) / 100;
}

// o item da regra de ST com o imposto já retido pelo fornecedor na nota: nada a recolher aqui
export const stRetido = i => n(i && i.icms_st_valor) > 0;
// o item da regra sem a base do ICMS na nota (fornecedor do Simples, nota importada antes de 27/10): a conta não sabe o
// ICMS próprio dele — fica fora, pra conferir à parte
export const stSemBase = i => !stRetido(i) && (!i || i.icms_base == null || i.icms_base === '');
// o ICMS-ST da ração a recolher numa nota: a base do ICMS dos itens da regra × 17% (a alíquota do RS) − o ICMS destacado
// neles, na nota inteira, sem MVA — a conta da Thalia, conferida ao centavo com a nota dela (27/10/2026: três rações de
// SC a 12%, base 2.864,98 e ICMS 343,80 → ST 143,25). Fora da conta, o item com o ST retido e o sem a base do ICMS;
// destacado acima dos 17%, nada a recolher
export function stDaNota(itens, interna = ALIQUOTA_INTERNA_RS) {
  const conta = (itens || []).filter(i => i && !stRetido(i) && !stSemBase(i));
  const base = conta.reduce((s, i) => s + Math.round(n(i.icms_base) * 100), 0);
  const icms = conta.reduce((s, i) => s + Math.round(n(i.icms_valor) * 100), 0);
  return Math.max(0, Math.round(base * interna / 100) - icms) / 100;
}

// ---------- o fornecedor do Simples com mercadoria importada (23/12/2026) ----------
// O fornecedor de outro estado que é do Simples (ou MEI) não destaca o ICMS na nota, e a conferência, que olha o ICMS destacado a 4%, não a via. A
// diferença de alíquota é devida do mesmo jeito: a conta é pelas alíquotas de quem não é do Simples (LC 123/2006, art. 13, § 5º — e a Receita Estadual
// diz o mesmo do ICMS de origem). Na mercadoria importada, a origem 1, 2, 3 ou 8 da nota, a interestadual é de 4% (Resolução do Senado 13/2012): 13%
// sobre o valor da operação. Na nacional é de 12%, e os 5 pontos o RS não cobra da compra pra vender ou industrializar (RICMS/RS, Livro I, art. 46,
// § 4º, nota 05, "b"). Fica à parte, a conferir, sem entrar no total do DIFAL: a nota não diz a base, e o produto pode ter outra alíquota no RS.
export const ORIGEM_IMPORTADA = { 1: 'importada pelo fornecedor', 2: 'estrangeira, comprada no Brasil', 3: 'nacional, com 40% a 70% importado', 8: 'nacional, com mais de 70% importado' };
export const BASE_DO_SIMPLES = 'LC 123/2006, art. 13, § 5º';
const CRT_DO_SIMPLES = new Set([1, 2, 4]);   // o Simples, o Simples acima do sublimite e o MEI
const ehVenda = cfop => /^6(1|4|910)/.test(digitos(cfop));   // a venda, a com ICMS-ST e a bonificação; a remessa pra conserto, a amostra e a demonstração, não
export const doSimplesImportada = (doc, i) => !!i && CRT_DO_SIMPLES.has(Number(doc && doc.emit_crt)) && !!ORIGEM_IMPORTADA[String(i.icms_origem)] && !(n(i.icms_valor) > 0)
  && !stRetido(i) && String(i.csosn || '') !== '300' && ehVenda(i.cfop);   // a 300 é a imune: o livro
// o valor da operação: o dos itens menos o desconto, com a parte deles no frete da nota
export function valorDaOperacao(doc, itens) {
  const cent = v => Math.round(n(v) * 100), bruto = (itens || []).reduce((s, i) => s + cent(i && i.valor_total), 0);
  const desconto = (itens || []).reduce((s, i) => s + cent(i && i.desconto), 0), produtos = cent(doc && doc.valor_produtos);
  return (bruto - desconto + (produtos > 0 ? Math.round(cent(doc.valor_frete) * Math.min(1, bruto / produtos)) : 0)) / 100;
}
export const difalDoSimples = (valor, interna = ALIQUOTA_INTERNA_RS) => Math.round(Math.round(n(valor) * 100) * (interna - 4) / 100) / 100;

// "sc, ba; GO rn" → { ufs: ['SC','BA','GO','RN'], invalidas: [] }; o que não é UF volta em `invalidas`
export function lerUfs(texto) {
  const ufs = [], invalidas = [];
  String(texto == null ? '' : texto).toUpperCase().split(/[^A-Z]+/).filter(Boolean).forEach(p => {
    if (UFS.includes(p)) { if (!ufs.includes(p)) ufs.push(p); }
    else if (!invalidas.includes(p)) invalidas.push(p);
  });
  return { ufs, invalidas };
}
// o NCM da regra: de 2 a 8 dígitos (prefixo: "2309" pega o capítulo, "23091000" só a ração pet)
export const ncmDaRegra = s => { const d = digitos(s); return d.length >= 2 && d.length <= 8 ? d : null; };
// 2309.10.00 → "2309.10.00" (os pontos só onde há dígito)
export function ncmFormatado(s) {
  const d = digitos(s);
  return [d.slice(0, 4), d.slice(4, 6), d.slice(6, 8)].filter(Boolean).join('.');
}

// a alíquota destacada é 4% (o XML traz "4.00" ou "4.0000")
export const ehQuatro = a => a != null && a !== '' && Math.abs(n(a) - 4) < 0.005;

// a regra de ST do item: a ativa cujo NCM é o começo do NCM do item e cujos estados têm a UF do fornecedor (a mais
// específica, se houver duas)
export function regraDoItem(item, ufOrigem, regras) {
  const ncm = digitos(item && item.ncm), uf = String(ufOrigem || '').toUpperCase();
  if (!ncm || !uf) return null;
  return (regras || [])
    .filter(r => r && r.ativo !== false && ncmDaRegra(r.ncm) && ncm.startsWith(ncmDaRegra(r.ncm)) && (r.ufs || []).includes(uf))
    .sort((a, b) => ncmDaRegra(b.ncm).length - ncmDaRegra(a.ncm).length)[0] || null;
}

// os nomes (28/10/2026, pedido da Thalia e do Samuel: "deduz por nome", como ela faz) — o fornecedor manda a ração de cão
// e gato com o NCM 2309.90.10 (o da ração completa, o mesmo da ração de cavalo e de bezerro) em vez do 2309.10.00. O item
// de outro NCM da mesma posição da regra (os 4 primeiros dígitos), vindo dos estados dela, entra no ST quando o nome tem
// uma palavra de `nomes_entram` (cão, gato, a marca) e fica fora com uma de `nomes_fora` (cavalo, bezerro…); com as
// duas, entra (o "sabor peixe" da ração de gato); sem nenhuma, fica a conferir — fora das contas até a palavra entrar
// numa das listas.
// O que não é ração (30/11/2026, pedido da Thalia: o "MOLHO P/ CAES…" de uma nota entrava no ST pela palavra CÃES): a
// palavra de `nomes_fora` tira o item SEMPRE — mesmo com palavra de `nomes_entram` e mesmo com o NCM da regra — quando
// abre o nome (o nome começa pelo que o produto é: MOLHO P/ CÃES…) ou quando é um trecho de duas palavras ou mais
// (TAPETE HIGIÊNICO), em qualquer lugar do nome. A palavra sozinha no meio do nome segue cedendo (pode ser só o sabor:
// a ração de gato "carne ao molho" não é molho)
export const semAcento = s => String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '');
// o nome em palavras: maiúsculas, sem acento e sem pontuação ("G. N. ADULTO" → G, N, ADULTO)
export const palavrasDoNome = s => semAcento(s).toUpperCase().split(/[^A-Z0-9]+/).filter(Boolean);
// a palavra (ou o trecho, "GRAN NATURE") está no nome: cada pedaço, em sequência, no começo de uma palavra do nome — o
// plural entra ("GATO" pega "GATOS") —; o pedaço de até 3 letras, só a palavra inteira ("CAT" não pega "CATARINENSE")
export const nomeTem = (nome, termo) => ondeNoNome(nome, termo) >= 0;
// onde o trecho está no nome: a posição da palavra em que ele começa (0 = abre o nome), ou -1
export function ondeNoNome(nome, termo) {
  const p = Array.isArray(nome) ? nome : palavrasDoNome(nome), t = palavrasDoNome(termo);
  if (!t.length) return -1;
  const bate = (a, b) => b.length <= 3 ? a === b : a.startsWith(b);
  for (let k = 0; k + t.length <= p.length; k++) if (t.every((b, j) => bate(p[k + j], b))) return k;
  return -1;
}
// a palavra de nomes_fora que tira o item sempre (30/11/2026): a que abre o nome, ou o trecho de duas palavras ou mais
// em qualquer lugar dele; null = nenhuma
export function foraQueTira(regra, nome) {
  const p = Array.isArray(nome) ? nome : palavrasDoNome(nome);
  return ((regra && regra.nomes_fora) || []).find(t => { const k = ondeNoNome(p, t); return k === 0 || (k > 0 && palavrasDoNome(t).length >= 2); }) || null;
}
// a lista digitada na regra ("cão, gato; GRAN NATURE" ou uma por linha) → em maiúsculas, como os nomes das notas, sem
// repetir (sem olhar maiúscula e acento), até 300 nomes de até 60 letras
export function lerNomes(texto) {
  const vistos = new Set(), out = [];
  String(texto == null ? '' : texto).split(/[,;\n]+/).map(s => s.trim().replace(/\s+/g, ' ')).forEach(s => {
    const chave = palavrasDoNome(s).join(' ');
    if (!chave || s.length > 60 || vistos.has(chave) || out.length >= 300) return;
    vistos.add(chave); out.push(s.toLocaleUpperCase('pt-BR'));
  });
  return out;
}

// como o item entra no ICMS-ST (28/10/2026): { regra, como } — 'ncm' (o NCM da regra), 'nome' (outro NCM da mesma posição
// e uma palavra de nomes_entram, em `palavra`), 'fora' (uma de nomes_fora, em `palavra`: segue como qualquer item — a
// 4%, vai pro DIFAL) ou 'conferir' (a mesma posição, sem palavra de nenhuma lista); null = sem regra. O 'fora' (30/11/2026):
// a palavra que tira sempre (foraQueTira), também do item com o NCM da regra; ou, no outro NCM da posição, a palavra
// sozinha no meio do nome sem nenhuma de nomes_entram. O item que entra com uma palavra de nomes_fora no meio do nome a
// leva em `cede` (a tela diz por que ela não tirou)
export function classificarItem(item, ufOrigem, regras) {
  const nome = palavrasDoNome(item && item.descricao);
  const cedeDe = regra => ((regra && regra.nomes_fora) || []).find(t => nomeTem(nome, t)) || null;
  const direta = regraDoItem(item, ufOrigem, regras);
  if (direta) {
    const tira = foraQueTira(direta, nome);
    if (tira) return { regra: direta, como: 'fora', palavra: tira };
    const cede = cedeDe(direta);
    return cede ? { regra: direta, como: 'ncm', cede } : { regra: direta, como: 'ncm' };
  }
  const ncm = digitos(item && item.ncm), uf = String(ufOrigem || '').toUpperCase();
  if (ncm.length < 4 || !uf) return null;
  const regra = (regras || []).filter(r => {
    const rn = r && r.ativo !== false && ncmDaRegra(r.ncm);
    return rn && rn.length > 4 && ncm.slice(0, 4) === rn.slice(0, 4) && (r.ufs || []).includes(uf);
  }).sort((a, b) => ncmDaRegra(b.ncm).length - ncmDaRegra(a.ncm).length)[0];
  if (!regra) return null;
  const tira = foraQueTira(regra, nome);
  if (tira) return { regra, como: 'fora', palavra: tira };
  const entra = (regra.nomes_entram || []).find(t => nomeTem(nome, t));
  const fora = cedeDe(regra);
  if (entra) return fora ? { regra, como: 'nome', palavra: entra, cede: fora } : { regra, como: 'nome', palavra: entra };
  if (fora) return { regra, como: 'fora', palavra: fora };
  return { regra, como: 'conferir' };
}

// a nota entra na conferência: entrada autorizada vinda de outro estado em que a empresa é a destinatária (a nota de
// entrada que a própria empresa emite — a devolução, o retorno do depósito — não é compra de fora)
export function notaDeFora(doc, docEmpresa) {
  if (!doc || doc.tipo !== 'entrada' || doc.status !== 'autorizada') return false;
  const uf = String(doc.emit_uf || '').toUpperCase();
  if (!uf || uf === UF_DA_CASA) return false;
  if (docEmpresa && (doc.dest_doc !== docEmpresa || doc.emit_doc === docEmpresa)) return false;
  return true;
}

const ordemDasNotas = (a, b) => String(a.data_emissao || '').localeCompare(String(b.data_emissao || ''))
  || String(a.numero || '').localeCompare(String(b.numero || ''), 'pt-BR', { numeric: true });

// o item com ICMS destacado sem a alíquota: a nota foi importada antes de 27/10/2026, quando a base e a alíquota não
// eram guardadas — importar o XML de novo completa (o importador regrava os itens da nota que já estava na base)
export const semAliquota = i => n(i && i.icms_valor) > 0 && (i.icms_aliquota == null || i.icms_aliquota === '');

// a conferência de uma empresa no mês: docs [{ id, tipo, status, emit_uf, emit_doc, dest_doc, data_emissao, numero, … }],
// itensPorDoc Map(id da nota → itens), regras (destda_regras_st) e o CNPJ da empresa (só dígitos e letras) →
// { diferencial: [{ doc, itens, difal, valor, base, icms }], st: [{ doc, itens (com .regra, .como e .palavra), recolher,
// valor, base, icms, retido }], conferir: [{ doc, itens }], fora: [{ doc, itens }], semAliquota: [doc], totais } — cada
// nota com os totais dela (o totalizador por nota da tela, 27/10/2026, pedido da Thalia: comparar nota a nota com a
// conferência dela sem somar produto por produto); no ST, a base e o ICMS são os dos itens que entram na conta (sem o ST
// retido e com a base do ICMS). Os itens da mesma posição do NCM da regra (28/10/2026, classificarItem): pelo nome, no
// ST; os de nome de fora, em `fora` (e a 4%, no DIFAL); os sem palavra, em `conferir`, fora das duas contas. Desde
// 30/11/2026, o `fora` leva também o item com o NCM da regra que o nome tirou (o que não é ração), e o item do ST com
// uma palavra de fora no meio do nome a leva em `cede`. Desde 23/12/2026, `doSimples: [{ doc, itens, valor, difal }]`: a
// mercadoria importada de fornecedor do Simples, a conferir, fora do total do DIFAL (totais.doSimples)
export function conferirEmpresa(docs, itensPorDoc, regras, docEmpresa) {
  const diferencial = [], st = [], conferir = [], fora = [], incompletas = [], doSimples = [];
  const totais = {
    doSimples: { notas: 0, itens: 0, valor: 0, difal: 0 },
    diferencial: { notas: 0, itens: 0, valor: 0, base: 0, icms: 0, difal: 0 },
    st: { notas: 0, itens: 0, valor: 0, base: 0, icms: 0, retido: 0, semRetencao: 0, recolher: 0, semBase: 0, conferir: 0, fora: 0 }
  };
  [...(docs || [])].sort(ordemDasNotas).forEach(d => {
    if (!notaDeFora(d, docEmpresa)) return;
    const itens = [...((itensPorDoc && itensPorDoc.get(d.id)) || [])].sort((a, b) => n(a.n_item) - n(b.n_item));
    if (itens.some(semAliquota)) incompletas.push(d);
    const cls = itens.map(i => ({ i, c: classificarItem(i, d.emit_uf, regras) }));
    const comSt = cls.filter(x => x.c && (x.c.como === 'ncm' || x.c.como === 'nome'))
      .map(x => ({ ...x.i, regra: x.c.regra, como: x.c.como, palavra: x.c.palavra || null, ...(x.c.cede ? { cede: x.c.cede } : {}) }));
    const duvida = cls.filter(x => x.c && x.c.como === 'conferir').map(x => ({ ...x.i, regra: x.c.regra }));
    const peloNome = cls.filter(x => x.c && x.c.como === 'fora').map(x => ({ ...x.i, regra: x.c.regra, palavra: x.c.palavra }));
    // o item da regra de ST vai só pro ST, mesmo a 4%: o ST já leva o imposto até a alíquota do RS, e o DIFAL dele seria
    // cobrado em dobro; o a conferir fica fora das duas contas; o que o nome tirou da regra segue como qualquer item
    const a4 = cls.filter(x => ehQuatro(x.i.icms_aliquota) && (!x.c || x.c.como === 'fora')).map(x => x.i);
    if (a4.length) {
      const nota = { doc: d, itens: a4, difal: difalDaNota(a4), valor: soma(a4, 'valor_total'), base: soma(a4, 'icms_base'), icms: soma(a4, 'icms_valor') };
      diferencial.push(nota);
      const t = totais.diferencial; t.notas++; t.itens += a4.length;
      ['valor', 'base', 'icms', 'difal'].forEach(k => { t[k] += nota[k]; });
    }
    const importadas = cls.filter(x => (!x.c || x.c.como === 'fora') && doSimplesImportada(d, x.i)).map(x => x.i);
    if (importadas.length) {
      const valor = valorDaOperacao(d, importadas), nota = { doc: d, itens: importadas, valor, difal: difalDoSimples(valor) }, t = totais.doSimples;
      doSimples.push(nota);
      t.notas++; t.itens += importadas.length; t.valor += valor; t.difal += nota.difal;
    }
    if (comSt.length) {
      const naConta = comSt.filter(i => !stRetido(i) && !stSemBase(i));
      const nota = { doc: d, itens: comSt, recolher: stDaNota(comSt), valor: soma(comSt, 'valor_total'), base: soma(naConta, 'icms_base'),
        icms: soma(naConta, 'icms_valor'), retido: soma(comSt, 'icms_st_valor') };
      st.push(nota);
      const t = totais.st; t.notas++; t.itens += comSt.length;
      ['valor', 'base', 'icms', 'retido', 'recolher'].forEach(k => { t[k] += nota[k]; });
      comSt.forEach(i => { if (!stRetido(i)) t.semRetencao++; if (stSemBase(i)) t.semBase++; });
    }
    if (duvida.length) { conferir.push({ doc: d, itens: duvida }); totais.st.conferir += duvida.length; }
    if (peloNome.length) { fora.push({ doc: d, itens: peloNome }); totais.st.fora += peloNome.length; }
  });
  ['valor', 'base', 'icms', 'difal'].forEach(k => { totais.diferencial[k] = centavos(totais.diferencial[k]); });
  ['valor', 'base', 'icms', 'retido', 'recolher'].forEach(k => { totais.st[k] = centavos(totais.st[k]); });
  ['valor', 'difal'].forEach(k => { totais.doSimples[k] = centavos(totais.doSimples[k]); });
  return { diferencial, st, conferir, fora, semAliquota: incompletas, doSimples, totais };
}

// as notas de uma empresa (o diferencial ou o ST de conferirEmpresa) agrupadas por data ou por fornecedor (o "Agrupar"
// da tela, 27/10/2026, pedido do Samuel: recolher por data e por fornecedor) → [{ chave, doc (o da primeira nota, pro
// rótulo), notas, total: { notas, itens, e os valores que as notas têm — valor, base, icms, difal, retido, recolher —
// somados em centavos inteiros } }]; por data na ordem das datas, por fornecedor (o CNPJ, ou o nome sem ele) na do nome;
// dentro do grupo, as notas na ordem em que vieram
const VALORES_DA_NOTA = ['valor', 'base', 'icms', 'difal', 'retido', 'recolher'];
export function agruparNotas(notas, por) {
  const grupos = new Map();
  (notas || []).forEach(x => {
    const d = (x && x.doc) || {};
    const chave = por === 'data' ? String(d.data_emissao || '').slice(0, 10)
      : (String(d.emit_doc || '').toUpperCase().replace(/[^0-9A-Z]/g, '') || String(d.emit_nome || '').trim().toUpperCase());
    if (!grupos.has(chave)) grupos.set(chave, { chave, doc: d, notas: [] });
    grupos.get(chave).notas.push(x);
  });
  const lista = [...grupos.values()].map(gr => {
    const total = { notas: gr.notas.length, itens: gr.notas.reduce((s, x) => s + ((x && x.itens) || []).length, 0) };
    VALORES_DA_NOTA.forEach(k => {
      if (gr.notas.some(x => x && x[k] != null)) total[k] = gr.notas.reduce((s, x) => s + Math.round(n(x && x[k]) * 100), 0) / 100;
    });
    return { ...gr, total };
  });
  return por === 'data'
    ? lista.sort((a, b) => a.chave.localeCompare(b.chave))
    : lista.sort((a, b) => String(a.doc.emit_nome || '').localeCompare(String(b.doc.emit_nome || ''), 'pt-BR') || a.chave.localeCompare(b.chave));
}

// o mês da DeSTDA que vence agora: a do mês anterior (a de setembro vence em 20 de outubro)
export function mesAnterior(hojeIso) {
  const [a, m] = String(hojeIso || '').split('-').map(Number);
  if (!a || !m) return null;
  return m === 1 ? (a - 1) + '-12' : a + '-' + String(m - 1).padStart(2, '0');
}
// 'AAAA-MM' → { de: 'AAAA-MM-01', ate: 'AAAA-MM-<último dia>' }
export function limitesDoMes(comp) {
  const [a, m] = String(comp || '').split('-').map(Number);
  if (!a || !m || m < 1 || m > 12) return null;
  const ultimo = new Date(a, m, 0).getDate();
  const mm = String(m).padStart(2, '0');
  return { de: a + '-' + mm + '-01', ate: a + '-' + mm + '-' + String(ultimo).padStart(2, '0') };
}
export const rotuloDoMes = comp => /^\d{4}-\d{2}$/.test(String(comp || '')) ? comp.slice(5, 7) + '/' + comp.slice(0, 4) : '';

// a situação da empresa no mês, pra ordenar e agrupar a tela: o que tem a recolher primeiro. A empresa sem nota de
// entrada do mês na base falta importar, salvo quando alguém marcou que ela não teve notas de entrada no mês (26/11/2026,
// pedido da Thalia: destda_sem_notas): aí não tem nada a recolher. Com nota de entrada do mês na base, a marca não vale
// Com a lista da Domínio (26/11/2026, abaixo): a nota de fora do RS que a Domínio tem e não está na base (`faltam`)
// também falta importar — a marca não vale, e a empresa sem nada a recolher nas notas que estão aqui fica em 'faltam'.
// `semCompra` (27/11/2026, as empresas do Simples todas na conferência): a Domínio diz que ela não comprou mercadoria no
// mês (semCompraNaDominio, abaixo) — vale como a marca, sem ninguém marcar
export function situacaoDaEmpresa(conf, temNotas, marcadaSemNotas = false, faltam = 0, semCompra = false) {
  if (!temNotas) return (marcadaSemNotas || semCompra) && !faltam ? 'nada' : 'sem_notas';
  if (conf.diferencial.length || conf.st.length || (conf.conferir || []).length || conf.semAliquota.length || (conf.doSimples || []).length) return 'a_conferir';
  return faltam ? 'faltam' : 'nada';
}

// ---------- a do mês que o RS dispensa (23/12/2026) ----------
// A DeSTDA declara o ICMS-ST que a empresa retém como substituta, a antecipação e a diferença de alíquota das compras de outros
// estados (a IN DRP 45/1998, como o Ajuste SINIEF 12/2015; a venda a consumidor de outro estado está suspensa pro Simples). No mês
// sem nenhuma dessas operações, o RS dispensa a declaração desde 18/09/2023. Todo mês eram umas treze das 35, entregues sem
// precisar. A regra é estreita de propósito: qualquer nota de fora do RS no mês, mesmo a de 12% sem imposto a pagar, já é compra
// de outro estado, e a empresa sai daqui (segue "nada a recolher").
// deFora: quantas notas de fora do RS ela tem no mês · listaLida: a lista da Domínio foi lida depois que o mês acabou, e a
// empresa está ligada à Domínio (sem isso, ninguém garante que não falta nota) · stNaSaida: a Domínio mostra ICMS-ST nas saídas
export const BASE_DA_DISPENSA = 'IN DRP 45/1998, item 1.1.1, da IN RE 71/2023';
export const semOperacao = ({ situacao, deFora = 0, listaLida = false, stNaSaida = false } = {}) => situacao === 'nada' && listaLida === true && !deFora && !stNaSaida;

// ---------- a data de entrada (26/11/2026, o caso da Thalia) ----------
// A Domínio apura a nota no mês em que a mercadoria entrou na empresa; o XML só traz a emissão. A nota emitida em 30/09
// que entrou em 01/10 a Domínio põe em outubro, e a conferência punha em setembro. A data de entrada (nf_documentos.
// data_entrada) vem da Domínio pela ponte (entrada_origem 'dominio') ou é marcada aqui, na conferência ('manual'); sem
// ela, vale a emissão. A da Domínio passa por cima da marcada, e só a marcada se muda ou desfaz na tela.
const dia = s => String(s == null ? '' : s).slice(0, 10);
const br = s => s.slice(8, 10) + '/' + s.slice(5, 7) + '/' + s.slice(0, 4);
const diaValido = s => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) return false;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3];
};
// o dia que põe a nota no mês: o da entrada, quando a nota tem; senão, o da emissão
export const dataDoMes = d => dia(d && (d.data_entrada || d.data_emissao));
export const noMes = (d, comp) => dataDoMes(d).slice(0, 7) === comp;
// a nota emitida num mês que entrou noutro (a que muda de mês na conferência)
export const entrouNoutroMes = d => !!(d && d.data_entrada && dia(d.data_entrada).slice(0, 7) !== dia(d.data_emissao).slice(0, 7));
// emitida no mês, entrou noutro: fica fora da conferência do mês (conta no da entrada)
export const saiuDoMes = (d, comp) => dia(d && d.data_emissao).slice(0, 7) === comp && !!(d && d.data_entrada) && !noMes(d, comp);
// os últimos dias do mês anterior, em que a nota emitida pode ter entrado neste mês: a lista do "Entrou em <mês>"
export const DIAS_DA_VIRADA = 10;
export function viradaDoMes(comp, dias = DIAS_DA_VIRADA) {
  const ant = mesAnterior(comp), lim = ant && limitesDoMes(ant);
  if (!lim) return null;
  const [a, m, d] = lim.ate.split('-').map(Number);
  return { comp: ant, de: new Date(Date.UTC(a, m - 1, d - (dias - 1))).toISOString().slice(0, 10), ate: lim.ate };
}
// o primeiro dia do mês seguinte ao da data ('AAAA-MM-DD' → 'AAAA-MM-01')
export function primeiroDoMesSeguinte(s) {
  const [a, m] = dia(s).split('-').map(Number);
  if (!a || !m) return null;
  return m === 12 ? (a + 1) + '-01-01' : a + '-' + String(m + 1).padStart(2, '0') + '-01';
}
// a data de entrada que a tela grava: um dia de verdade, nem antes da emissão nem depois de hoje → null, ou o porquê
export function problemaDaEntrada(data, doc, hoje) {
  const s = dia(data);
  if (!diaValido(s)) return 'Escolha o dia em que a nota entrou na empresa.';
  const emissao = dia(doc && doc.data_emissao);
  if (diaValido(emissao) && s < emissao) return 'A entrada não pode ser antes da emissão (' + br(emissao) + ').';
  if (diaValido(dia(hoje)) && s > dia(hoje)) return 'A entrada não pode ser depois de hoje.';
  return null;
}
// a data que a janela da entrada abre: a que a nota já tem; da lista do fim do mês anterior, o primeiro dia do mês da
// tela; de uma nota do mês, o primeiro dia do mês seguinte (a nota do fim do mês que entrou no outro), se já chegou;
// senão, a emissão
export function entradaSugerida(doc, { comp = null, hoje = null } = {}) {
  if (doc && doc.data_entrada) return dia(doc.data_entrada);
  const emissao = dia(doc && doc.data_emissao);
  const lim = comp && limitesDoMes(comp);
  if (lim && lim.de > emissao) return lim.de;
  const seguinte = primeiroDoMesSeguinte(emissao);
  return seguinte && (!hoje || seguinte <= dia(hoje)) ? seguinte : emissao;
}

// ---------- a lista da Domínio (26/11/2026, o "vai" do Samuel) ----------
// A ponte manda todo dia, de cada empresa da SEDIF/DeSTDA, a chave e a data de entrada de cada NF-e de compra de fora do
// RS que a Domínio tem (nf_entradas_dominio). A da lista que não está na base falta importar: sem ela, o DIFAL e o ICMS-ST
// do mês ficam incompletos. E a que está na base sem a data de entrada (importada depois da leitura da ponte) já conta no
// mês da Domínio, pela data da lista: a ponte grava a data na leitura seguinte.
const UF_DO_CODIGO = { 11: 'RO', 12: 'AC', 13: 'AM', 14: 'RR', 15: 'PA', 16: 'AP', 17: 'TO', 21: 'MA', 22: 'PI', 23: 'CE', 24: 'RN', 25: 'PB',
  26: 'PE', 27: 'AL', 28: 'SE', 29: 'BA', 31: 'MG', 32: 'ES', 33: 'RJ', 35: 'SP', 41: 'PR', 42: 'SC', 43: 'RS', 50: 'MS', 51: 'MT', 52: 'GO', 53: 'DF' };
const FORMATO_DA_CHAVE = /^[0-9]{6}[0-9A-Z]{12}[0-9]{26}$/;
export const chaveDe = s => String(s == null ? '' : s).trim().toUpperCase();
export const chaveDaNota = (clienteId, chave) => clienteId + '|' + chaveDe(chave);
// o que a chave diz da nota: a UF de quem emitiu, o mês da emissão, o CNPJ (na NF-e avulsa, a série 890 a 899, o do
// Fisco), a série e o número; null fora do formato
export function dadosDaChave(chave) {
  const c = chaveDe(chave);
  if (!FORMATO_DA_CHAVE.test(c)) return null;
  const serie = Number(c.slice(22, 25));
  return { chave: c, uf: UF_DO_CODIGO[c.slice(0, 2)] || null, emissao: '20' + c.slice(2, 4) + '-' + c.slice(4, 6), cnpj: c.slice(6, 20),
    serie, numero: Number(c.slice(25, 34)), avulsa: serie >= 890 && serie <= 899 };
}
export const cnpjFormatado = s => {
  const c = String(s == null ? '' : s);
  return c.length === 14 ? c.slice(0, 2) + '.' + c.slice(2, 5) + '.' + c.slice(5, 8) + '/' + c.slice(8, 12) + '-' + c.slice(12) : c;
};
// a data de entrada de cada nota da lista (as que a Domínio ainda lista): Map('cliente|chave' → 'AAAA-MM-DD')
export function datasDaLista(linhas) {
  const m = new Map();
  (linhas || []).forEach(l => { if (l && !l.saiu_em && l.cliente_id && diaValido(dia(l.entrada))) m.set(chaveDaNota(l.cliente_id, l.chave), dia(l.entrada)); });
  return m;
}
// a nota da base sem a data de entrada ganha a da lista (só na tela: entrada_origem 'lista'), e as notas do mês se
// arrumam por ela: a do mês que a Domínio pôs noutro sai (vai pras que entraram noutro mês), a do fim do mês anterior que
// ela pôs neste entra, a que ela pôs no anterior sai da lista da virada, e a da base que só a lista põe neste mês (extras)
// entra. `entram`: as empresas que passaram a ter nota de entrada no mês por ela.
//   lidas: { docs (as do mês), vira (as do fim do mês anterior sem a data), sairam, extras } · datas: datasDaLista
export function aplicarLista({ docs = [], vira = [], sairam = [], extras = [] } = {}, datas, comp) {
  const comData = d => {
    if (d.data_entrada) return d;
    const e = datas && datas.get(chaveDaNota(d.cliente_id, d.chave));
    return e ? { ...d, data_entrada: e, entrada_origem: 'lista' } : d;
  };
  const vistas = new Set(sairam.map(d => d.id));
  const out = { docs: [], vira: [], sairam: sairam.slice(), entram: new Set() };
  const pega = (d, de) => {
    if (!d || vistas.has(d.id)) return;
    vistas.add(d.id);
    const x = comData(d);
    if (noMes(x, comp)) { out.docs.push(x); if (de !== 'docs') out.entram.add(x.cliente_id); return; }
    if (saiuDoMes(x, comp)) { out.sairam.push(x); return; }
    if (de === 'vira' && !x.data_entrada) out.vira.push(x);
  };
  docs.forEach(d => pega(d, 'docs'));
  extras.forEach(d => pega(d, 'extras'));
  vira.forEach(d => pega(d, 'vira'));
  return out;
}
// as notas da lista que não estão na base, por empresa: Map(cliente_id → [{ cliente_id, entrada, ...dadosDaChave }]),
// pela data de entrada e pelo emitente. naBase: Set de chaveDaNota (as notas da base daquelas empresas)
export function faltamPorEmpresa(lista, naBase) {
  const out = new Map();
  (lista || []).forEach(l => {
    if (!l || l.saiu_em || (naBase && naBase.has(chaveDaNota(l.cliente_id, l.chave)))) return;
    const d = dadosDaChave(l.chave);
    if (!d) return;
    if (!out.has(l.cliente_id)) out.set(l.cliente_id, []);
    out.get(l.cliente_id).push({ cliente_id: l.cliente_id, entrada: dia(l.entrada), ...d });
  });
  out.forEach(v => v.sort((a, b) => a.entrada.localeCompare(b.entrada) || a.cnpj.localeCompare(b.cnpj) || a.serie - b.serie || a.numero - b.numero));
  return out;
}

// ---------- as empresas do Simples todas (27/11/2026, pedido da Thalia: "todas do simples") ----------
// Antes, a conferência era só das empresas com o vínculo ativo da obrigação SEDIF/DeSTDA em Obrigações fiscais (as que
// costumam comprar de fora do RS); as outras a Thalia abria uma por uma pra ver se tiveram nota de fora no mês. Agora
// entram também todas as do Simples Nacional da carteira de hoje (PJ; o MEI não entrega a DeSTDA), sem o vínculo — e sem
// a tarefa do mês, que é do vínculo. A mesma regra da função ponte (clientesDaSedif, supabase/functions/ponte/entradas.js:
// a ponte lê da Domínio as notas dessas empresas; o teste confere as duas).
export const REGIME_DA_CONFERENCIA = 'Simples Nacional';
// a carteira de hoje: a linha de carteira_info com a entrada e sem a saída, ou com a saída depois de hoje
const naCarteiraHoje = (k, hoje) => !!(k && k.cliente_id && k.entrada && (!k.saida || dia(k.saida) > hoje));
// vinculadas: [cliente_id] · carteira: [{ cliente_id, entrada, saida }] · clientes: [{ id, regime_tributario, tipo_pessoa }]
// · hoje: 'AAAA-MM-DD' → [{ id, vinculada }], sem repetir, na ordem dos ids
export function empresasDaConferencia({ vinculadas = [], carteira = [], clientes = [], hoje = '' } = {}) {
  const vinc = new Set((vinculadas || []).filter(Boolean));
  const naCarteira = new Set((carteira || []).filter(k => naCarteiraHoje(k, dia(hoje))).map(k => k.cliente_id));
  const doSimples = (clientes || []).filter(c => c && naCarteira.has(c.id) && c.regime_tributario === REGIME_DA_CONFERENCIA && c.tipo_pessoa === 'PJ')
    .map(c => c.id);
  return [...new Set([...vinc, ...doSimples])].sort().map(id => ({ id, vinculada: vinc.has(id) }));
}

// a Domínio diz que a empresa não comprou mercadoria no mês (27/11/2026): sem nota de entrada do mês na base, a
// conferência não diz nada da empresa (ela ia pra "Falta importar", esperando alguém marcar que não teve notas). Com as
// do Simples todas, são dezenas que só prestam serviço. Mas a ponte lê da Domínio, todo dia, o mês de cada empresa
// (dominio_mensal): com as saídas do mês já lá (a escrita do mês feita — sem elas, a Domínio pode só não ter as notas
// ainda) e as compras, o ativo e o uso e consumo, as outras entradas e as devoluções de venda zeradas, ela não comprou
// mercadoria no mês, e não há o que recolher. Sem esses números (a ponte antiga), vale a quantidade de notas de entrada
// zerada (sem nenhuma nota de entrada, nem de serviço). O vazio (null) nunca é zero: a Domínio não disse.
// linhas: as de dominio_mensal da empresa no mês (os códigos do Domínio dela todos)
export const MERCADORIA_NA_DOMINIO = ['compras', 'ativo_e_consumo', 'outras_entradas', 'devolucoes_de_venda'];
export function semCompraNaDominio(linhas) {
  const ls = (linhas || []).filter(Boolean);
  if (!ls.length) return false;
  const lido = c => ls.every(l => l[c] != null && l[c] !== '' && isFinite(Number(l[c])));
  const soma = c => ls.reduce((s, l) => s + Math.round(Number(l[c]) * 100), 0);
  if (!lido('notas_saida') || soma('notas_saida') <= 0) return false;
  if (MERCADORIA_NA_DOMINIO.every(lido)) return MERCADORIA_NA_DOMINIO.every(c => soma(c) === 0);
  return lido('notas_entrada') && soma('notas_entrada') === 0;
}
