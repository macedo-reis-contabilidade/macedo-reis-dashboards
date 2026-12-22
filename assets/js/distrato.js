// ============================================================
// MACEDO & REIS — O distrato do contrato de prestação de serviços contábeis (11/12/2026, pedido do Samuel: "só
// apertar um botão e sair, inclusive com os valores devidos pela empresa conforme o conta azul ... o vencimento
// dezembro não precisa constar pois ainda não estaria vencido"). O texto é o dos distratos feitos e revisados pelo Samuel em dezembro de 2026, sempre a favor do
// escritório: o término, os serviços até o encerramento, os documentos e os acessos, os honorários em aberto (a relação
// do Conta Azul até o término, sem quitar outros valores, com multa, juros e IPCA, os sócios como devedores solidários
// e o título executivo) e o foro.
// Puro, sem DOM: a janela fica em clientes/editar.html e o PDF em assets/js/distrato-pdf.js.
// Testes: tests/distrato.test.mjs e tests/harness/distrato.py.
// ============================================================
import { nomeBase, nomesBatem } from './precificacao-carteira.js';
import { porExtenso } from './folha-recibos.js';

export const CONTRATADA_NOME = 'DIEGO REIS CONTABILIDADE LTDA';
// o endereço novo, com "Sala nº 2" (o Samuel, 10/12/2026)
export const CONTRATADA = 'DIEGO REIS CONTABILIDADE LTDA, CNPJ 19.208.576/0001-77, registro no CRC/RS 006418/O, '
  + 'estabelecida na Rua Doze de Maio, 483, Sala nº 2, Edifício Scarpia 483, Centro, na cidade de Três Coroas/RS, '
  + 'representada neste ato pelo contador DIEGO REIS, registrado no CRC/RS sob o nº 090018/O.';
export const ASSINA_CONTRATADA = { nome: CONTRATADA_NOME, sub: 'CONTRATADA, pelo contador Diego Reis' };

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const semAcento = s => String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '');
const norm = s => semAcento(s).toUpperCase().replace(/\s+/g, ' ').trim();
const ISO = /^(\d{4})-(\d{2})-(\d{2})/;
const isoValida = iso => {
  const m = ISO.exec(String(iso || ''));
  if (!m) return false;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3];
};
const iso10 = iso => String(iso || '').slice(0, 10);

// ---------- números e datas ----------
export function centavos(v) { const n = Number(v); return Number.isFinite(n) ? Math.round(n * 100) : 0; }
export const reais = c => (Number(c) / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const valorPorExtenso = c => porExtenso(Number(c) / 100);
export const dataBR = iso => (isoValida(iso) ? iso10(iso).split('-').reverse().join('/') : '');
export const mesAno = iso => (isoValida(iso) ? iso10(iso).slice(5, 7) + '/' + iso10(iso).slice(0, 4) : '');
// "30 de Novembro de 2026" (o padrão da casa: o mês com a primeira maiúscula)
export function dataPorExtenso(iso) {
  if (!isoValida(iso)) return '';
  const [a, m, d] = iso10(iso).split('-');
  const mes = MESES[+m - 1];
  return `${+d} de ${mes.charAt(0).toUpperCase() + mes.slice(1)} de ${a}`;
}
// "novembro de 2026", a competência do mês da data
export const competenciaPorExtenso = iso => (isoValida(iso) ? `${MESES[+iso10(iso).slice(5, 7) - 1]} de ${iso10(iso).slice(0, 4)}` : '');
// o primeiro dia do mês seguinte ao da data
export function mesSeguinte(iso) {
  if (!isoValida(iso)) return '';
  let a = +iso10(iso).slice(0, 4), m = +iso10(iso).slice(5, 7) + 1;
  if (m > 12) { m = 1; a++; }
  return `${a}-${String(m).padStart(2, '0')}-01`;
}
// o trimestre do mês da data, 1 a 4
export const trimestre = iso => Math.floor((+iso10(iso).slice(5, 7) - 1) / 3) + 1;

// ---------- o Conta Azul: de quem é a pessoa ----------
// os nomes do cliente que servem pra achar a pessoa no Conta Azul: a razão social e o fantasia, sem o que não compara
export function basesDoCliente(nomes) {
  return [...new Set((nomes || []).map(n => nomeBase(n)).filter(b => b && b.replace(/ /g, '').length >= 3))];
}
// as pessoas do Conta Azul que são do cliente: pelo nome (a regra do vigia, nomesBatem, contra a razão social e o
// fantasia de cada estabelecimento) — uma vez cada, pela ordem do nome
export function pessoasDoCliente(candidatos, nomes) {
  const bases = basesDoCliente(nomes);
  const vistas = new Map();
  for (const c of candidatos || []) {
    if (!c || !c.id || vistas.has(c.id)) continue;
    const b = nomeBase(c.nome);
    if (b && bases.some(x => nomesBatem(x, b))) vistas.set(c.id, { ...c, nome: String(c.nome || '') });
  }
  return [...vistas.values()].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
}
// as pessoas que têm alguma parcela em aberto no Conta Azul (a leitura das parcelas em aberto de todos): o id, o nome,
// quantas e quanto, pela ordem do nome
export function pessoasDasParcelas(parcelas) {
  const m = new Map();
  for (const p of parcelas || []) {
    if (!p || !p.fornecedor_cliente_id || String(p.status || '').toUpperCase() === 'LOST' || !(centavos(p.nao_pago) > 0)) continue;
    const x = m.get(p.fornecedor_cliente_id) || { id: p.fornecedor_cliente_id, nome: String(p.fornecedor_cliente_nome || ''), abertas: 0, total: 0 };
    x.abertas++; x.total += centavos(p.nao_pago);
    m.set(p.fornecedor_cliente_id, x);
  }
  return [...m.values()].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
}
// procurar outra pessoa pelo nome, sem acento e sem LTDA (as palavras digitadas, todas, em qualquer lugar do nome)
export function acharPessoas(pessoas, texto, max = 8) {
  const ps = nomeBase(texto).split(' ').filter(Boolean);
  if (!ps.length) return [];
  return (pessoas || []).filter(p => { const b = nomeBase(p.nome); return ps.every(x => b.includes(x)); }).slice(0, max);
}

// ---------- as parcelas: o que é cada uma ----------
// a parcela de uma venda parcelada: "2/4 - Venda 190419498 2/4"
export function parcelaDaDescricao(desc) {
  const m = /^\s*(\d{1,3})\s*\/\s*(\d{1,3})\s*-/.exec(String(desc || ''));
  if (!m) return null;
  const n = +m[1], de = +m[2];
  return n >= 1 && de >= n ? { n, de } : null;
}
export function nfseDaDescricao(desc) {
  const m = /NFS-?e\s*(?:n[ºo°.]?\s*)?[:#]?\s*(\d{1,10})/i.exec(String(desc || ''));
  return m ? String(+m[1]) : null;
}
export function vendaDaDescricao(desc) {
  const m = /Venda\s+(\d{3,})/i.exec(String(desc || ''));
  return m ? m[1] : null;
}
// o assunto de cada categoria: o que vem sem parcela ("honorários de 08/2026"), o que vem depois de "parcela 2/4"
// ("do parcelamento dos honorários de 12/2025") e o artigo do saldo ("saldo dos honorários")
const SERVICOS = {
  'SERVICOS EXTRAS': ['serviços extraordinários', 'faturados', 'dos'],
  'MEI - SERVICOS PRESTADOS': ['serviços prestados ao MEI', 'faturados', 'dos'],
  'CONSULTORIA CONTABIL': ['consultoria contábil', 'faturada', 'da'],
  'IRPF': ['declaração do IRPF', 'faturada', 'da'],
  'MEI DECLARACAO ANUAL': ['declaração anual do MEI', 'faturada', 'da'],
  'PRODUTOR RURAL': ['serviços do produtor rural', 'faturados', 'dos'],
};
export const ORDEM_DOS_TIPOS = ['mensal', 'acordo', 'servico', 'adicional', 'repasse', 'outro'];
export function tipoDaParcela(p) {
  const cats = (Array.isArray(p && p.categorias) ? p.categorias : [])
    .map(c => String((c && (c.nome || c)) || '').trim()).filter(c => c && !norm(c).startsWith('DESCONTOS'));
  const nome = cats[0] || '';
  const c = norm(nome);
  if (c.includes('ADICIONAL')) return { tipo: 'adicional', nome };
  if (c.includes('RENEGOCIA') || c.includes('ACORDO')) return { tipo: 'acordo', nome };
  if (c === 'HONORARIOS MENSAIS' || c === 'MEI - CONTRATOS') return { tipo: 'mensal', nome };
  if (c.includes('REPASSE')) return { tipo: 'repasse', nome };
  if (SERVICOS[c]) return { tipo: 'servico', nome };
  return { tipo: 'outro', nome };
}
// o assunto da parcela: { sem: o texto sem parcela, de: o que vem depois de "parcela N/M", artigo: o do "saldo …" }
function assuntoDaParcela(p) {
  const { tipo, nome } = tipoDaParcela(p);
  const comp = isoValida(p.data_competencia) ? p.data_competencia : p.data_vencimento;
  switch (tipo) {
    case 'mensal': return { tipo, sem: `honorários de ${mesAno(comp)}`, de: `do parcelamento dos honorários de ${mesAno(comp)}`, artigo: 'dos' };
    case 'acordo': return { tipo, sem: `acordo dos honorários de ${mesAno(comp)}`, de: `do acordo dos honorários de ${mesAno(comp)}`, artigo: 'do' };
    case 'adicional': {
      const ano = iso10(comp).slice(0, 4);
      return { tipo, sem: `honorário adicional anual de ${ano}`, de: `do honorário adicional anual de ${ano}`, artigo: 'do' };
    }
    case 'servico': {
      const [o, faturado, artigo] = SERVICOS[norm(nome)];
      return { tipo, sem: `${o} ${faturado} em ${dataBR(comp)}`, de: `${artigo} ${o} ${faturado} em ${dataBR(comp)}`, artigo };
    }
    case 'repasse': return { tipo, sem: `reembolso de valores pagos pela CONTRATADA por conta da CONTRATANTE, de ${dataBR(comp)}`,
      de: `do reembolso de valores pagos pela CONTRATADA por conta da CONTRATANTE, de ${dataBR(comp)}`, artigo: 'do' };
    default: {
      const o = (nome || 'serviços').toLowerCase();
      return { tipo, sem: `${o} de ${dataBR(comp)}`, de: `de ${o} de ${dataBR(comp)}`, artigo: 'de' };
    }
  }
}
// "a, b e c"
export function juntar(lista) {
  const l = (lista || []).filter(Boolean);
  if (l.length <= 1) return l[0] || '';
  return l.slice(0, -1).join(', ') + ' e ' + l[l.length - 1];
}
const maiuscula = s => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

// as parcelas em aberto, separadas pelo término: as que vencem até ele (as do distrato) e as de depois (ficam fora)
export function separarParcelas(parcelas, termino) {
  const abertas = (parcelas || []).filter(p => p && isoValida(p.data_vencimento) && centavos(p.nao_pago) > 0
    && String(p.status || '').toUpperCase() !== 'LOST');
  const ate = iso10(termino);
  return {
    dentro: abertas.filter(p => iso10(p.data_vencimento) <= ate),
    depois: abertas.filter(p => iso10(p.data_vencimento) > ate),
  };
}
// os itens da relação: cada parcela em aberto, com o texto do que é; as parcelas da mesma venda no mesmo vencimento
// viram um item só ("parcelas 2/3 e 3/3 dos serviços extraordinários faturados em 28/07/2026"). O valor é o que falta
// pagar (o nao_pago: a paga em parte entra pelo saldo)
export function itensDoDistrato(parcelas) {
  const grupos = new Map();
  for (const p of parcelas || []) {
    const a = assuntoDaParcela(p);
    const parc = parcelaDaDescricao(p.descricao);
    const saldo = centavos(p.pago) > 0;
    const venda = vendaDaDescricao(p.descricao);
    const chave = [iso10(p.data_vencimento), a.tipo, parc ? (venda || a.de) : (p.id || venda || a.sem), saldo ? 's' : ''].join('|');
    const g = grupos.get(chave) || { chave, vencimento: iso10(p.data_vencimento), tipo: a.tipo, assunto: a, saldo, parcelas: [], nfse: [], valor: 0, ids: [] };
    if (parc) g.parcelas.push(parc);
    const nf = nfseDaDescricao(p.descricao);
    if (nf && !g.nfse.includes(nf)) g.nfse.push(nf);
    g.valor += centavos(p.nao_pago);
    g.ids.push(p.id);
    grupos.set(chave, g);
  }
  const itens = [...grupos.values()].map(g => {
    const nf = g.nfse.length ? ` (NFS-e nº ${juntar(g.nfse)})` : '';
    let texto;
    if (g.parcelas.length) {
      const ps = [...g.parcelas].sort((x, y) => x.n - y.n).map(x => `${x.n}/${x.de}`);
      const quais = ps.length > 1 ? `parcelas ${juntar(ps)}` : `parcela ${ps[0]}`;
      texto = (g.saldo ? (ps.length > 1 ? 'saldo das ' : 'saldo da ') : '') + `${quais} ${g.assunto.de}${nf}`;
    } else {
      texto = (g.saldo ? `saldo ${g.assunto.artigo} ` : '') + g.assunto.sem + nf;
    }
    // a ordem dentro do mesmo vencimento e do mesmo tipo: o que não é parcela primeiro, depois a parcela de número menor
    const ordem = g.parcelas.length ? Math.min(...g.parcelas.map(x => x.n)) : 0;
    return { chave: g.chave, vencimento: g.vencimento, tipo: g.tipo, texto, valor: g.valor, ids: g.ids, ordem };
  });
  return itens.sort((a, b) => a.vencimento.localeCompare(b.vencimento)
    || ORDEM_DOS_TIPOS.indexOf(a.tipo) - ORDEM_DOS_TIPOS.indexOf(b.tipo) || a.ordem - b.ordem
    || a.texto.localeCompare(b.texto, 'pt-BR'));
}
// as linhas da tabela do distrato: um vencimento por linha, com o que é (os itens juntos) e a soma
export function linhasDoDistrato(itens) {
  const porDia = new Map();
  for (const i of itens || []) {
    if (!i || !(Number(i.valor) > 0)) continue;
    const l = porDia.get(i.vencimento) || { vencimento: i.vencimento, textos: [], valor: 0 };
    const t = String(i.texto || '').trim();
    // a palavra com maiúscula no começo vai pro meio da frase em minúscula ("Honorários" → "honorários"); a sigla fica
    if (t) l.textos.push(/^[A-ZÀ-Ý][a-zà-ÿ]/.test(t) ? t.charAt(0).toLowerCase() + t.slice(1) : t);
    l.valor += Number(i.valor) || 0;
    porDia.set(i.vencimento, l);
  }
  return [...porDia.values()].sort((a, b) => a.vencimento.localeCompare(b.vencimento))
    .map(l => ({ vencimento: l.vencimento, referente: maiuscula(juntar(l.textos)), valor: l.valor }));
}
export const totalDasLinhas = linhas => (linhas || []).reduce((s, l) => s + (Number(l.valor) || 0), 0);
// o que fica fora da relação (vence depois do término), em duas partes: o que é dos serviços até o término e só vence
// depois (segue devido, pela cláusula 4.2: os itens, como na relação) e o que é de competência depois do término (o
// contrato que segue ativo no Conta Azul: quantas, quanto e até que mês vence)
export function depoisDoTermino(depois, termino) {
  const ate = iso10(termino);
  const comp = p => (isoValida(p.data_competencia) ? iso10(p.data_competencia) : iso10(p.data_vencimento));
  const devidos = (depois || []).filter(p => comp(p) <= ate);
  const contrato = (depois || []).filter(p => comp(p) > ate);
  return {
    devidos: itensDoDistrato(devidos),
    contrato: {
      quantas: contrato.length,
      total: contrato.reduce((s, p) => s + centavos(p.nao_pago), 0),
      ate: contrato.reduce((m, p) => (iso10(p.data_vencimento) > m ? iso10(p.data_vencimento) : m), ''),
    },
  };
}

// ---------- as partes ----------
// Sr. ou Sra., pelo primeiro nome (só a sugestão: a janela deixa trocar)
const FEMININOS = ['ANE', 'INE', 'ONE', 'ELE', 'ENE', 'ETE', 'RIZ', 'QUEL', 'BEL', 'LIZ', 'INES', 'ESTER', 'RUTH', 'ANNE', 'ELLE', 'IANE', 'ICE'];
const MASCULINOS_EM_A = new Set(['LUCA', 'JOSHUA', 'NICOLA', 'ELIAS', 'MATIAS', 'TOBIAS', 'JONAS', 'LUKA', 'ELISEA']);
export function tratamentoPeloNome(nome) {
  const primeiro = norm(nome).replace(/[^A-Z ]/g, ' ').trim().split(' ')[0] || '';
  if (!primeiro) return 'm';
  if (MASCULINOS_EM_A.has(primeiro)) return 'm';
  if (/A$/.test(primeiro)) return 'f';
  return FEMININOS.some(f => primeiro.endsWith(f)) ? 'f' : 'm';
}
// o titular do MEI e do empresário individual pelo nome da empresa: sem a raiz do CNPJ na frente e o CPF no fim
// ("12.345.678 FULANO 12345678901") e sem o ME ou o EPP que o nome antigo traz no fim ("FULANO - ME")
export function titularDoNome(nome) {
  return String(nome || '').replace(/^\s*\d{2}\.?\d{3}\.?\d{3}\s+/, '').replace(/\s+\d{3}\.?\d{3}\.?\d{3}-?\d{2}\s*$/, '')
    .replace(/\s+(-\s*)?(ME|MEI|EPP)\.?\s*$/i, '').replace(/\s+/g, ' ').trim();
}
// o CPF que o nome do MEI traz no fim, formatado; só o que confere pelos dígitos
export function cpfDoNome(nome) {
  const m = /\s(\d{3})\.?(\d{3})\.?(\d{3})-?(\d{2})\s*$/.exec(String(nome || ''));
  if (!m) return '';
  const d = m.slice(1).join('');
  if (/^(\d)\1{10}$/.test(d)) return '';
  const dv = k => { let s = 0; for (let i = 0; i < k; i++) s += +d[i] * (k + 1 - i); const r = (s * 10) % 11; return r === 10 ? 0 : r; };
  return dv(9) === +d[9] && dv(10) === +d[10] ? `${m[1]}.${m[2]}.${m[3]}-${m[4]}` : '';
}
// quem assina, pelo quadro de sócios da Receita (a consulta da BrasilAPI, que não traz o CPF): o nome, o papel e o
// tratamento; o administrador primeiro
export function assinantesDaReceita(qsa) {
  return (Array.isArray(qsa) ? qsa : []).filter(q => q && String(q.nome_socio || '').trim())
    .map(q => {
      const qual = String(q.qualificacao_socio || '');
      const papel = /titular/i.test(qual) ? 'titular' : /administrador/i.test(qual) ? 'administrador' : 'socio';
      const nome = String(q.nome_socio).replace(/\s+/g, ' ').trim();
      return { nome, papel, tratamento: tratamentoPeloNome(nome) };
    })
    .sort((a, b) => (a.papel === 'socio') - (b.papel === 'socio'));
}
// o primeiro dia fora do Simples Nacional, pela data de exclusão que a Receita publica (a consulta da BrasilAPI): ela traz
// o último dia no Simples (31/12, na exclusão a partir de 01/01) ou o próprio dia do efeito. A exclusão vale a partir do
// dia 1º de um mês: o dia 1º fica como está, o último dia do mês vira o dia seguinte, outra data fica de fora (não dá
// pra saber). Só interessa a que começa depois do término
export function inicioDaExclusao(data, termino) {
  if (!isoValida(data)) return '';
  let d = iso10(data);
  if (!d.endsWith('-01')) {
    const t = new Date(Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10) + 1));
    const seg = t.toISOString().slice(0, 10);
    if (!seg.endsWith('-01')) return '';
    d = seg;
  }
  return isoValida(termino) && d > iso10(termino) ? d : '';
}
export function ehEmpresarioIndividual(cliente) {
  const n = norm(cliente && cliente.natureza_juridica);
  return (cliente && cliente.regime_tributario === 'MEI') || n.includes('EMPRESARIO (INDIVIDUAL)') || /^213-?5/.test(n);   // o código também sem o traço
}
export function enderecoDaEmpresa(c) {
  if (!c) return '';
  const rua = [String(c.logradouro || '').trim(), String(c.numero || '').trim() || (c.logradouro ? 's/n' : '')].filter(Boolean).join(', ');
  return [rua, String(c.complemento || '').trim(), String(c.bairro || '').trim()].filter(Boolean).join(', ');
}
export const cepFormatado = cep => { const d = String(cep || '').replace(/\D/g, ''); return d.length === 8 ? d.slice(0, 5) + '-' + d.slice(5) : ''; };
const ORGAOS = { RECEITA: 'na Receita Federal', PGFN: 'na Procuradoria-Geral da Fazenda Nacional' };
// os órgãos das pendências do relatório de situação fiscal (a ponte da Receita), na ordem da Receita e da PGFN
export function orgaosDasPendencias(pendencias) {
  const os = new Set((Array.isArray(pendencias) ? pendencias : []).map(p => norm(p && p.orgao)));
  return ['RECEITA', 'PGFN'].filter(o => os.has(o)).map(o => ORGAOS[o]);
}

// ---------- o texto ----------
const gen = (t, m, f) => (t === 'f' ? f : m);
// o que o distrato precisa pra sair; vazio = pode sair
export function problemaDoDistrato(d) {
  if (!d || !d.empresa || !String(d.empresa.nome || '').trim()) return 'Falta a empresa.';
  if (!String(d.empresa.cidade || '').trim()) return 'Falta o município da empresa no cadastro: complete o endereço e salve antes.';
  if (!d.empresa.pf && !String(d.empresa.cnpj || '').trim()) return 'Falta o CNPJ da empresa no cadastro.';
  if (!isoValida(d.termino)) return 'Informe o término dos serviços.';
  if (d.inicio && !isoValida(d.inicio)) return 'O início dos serviços não é uma data.';
  if (d.inicio && iso10(d.inicio) > iso10(d.termino)) return 'O início dos serviços está depois do término.';
  if (!isoValida(d.data)) return 'Informe a data do documento.';
  const ass = (d.assinantes || []).filter(a => a && String(a.nome || '').trim());
  if (!ass.length) return d.empresa.pf ? 'Falta o nome do cliente.' : 'Informe quem assina pela empresa.';
  const cpfRuim = ass.find(a => a.cpf && String(a.cpf).replace(/\D/g, '').length !== 11);
  if (cpfRuim) return `O CPF de ${String(cpfRuim.nome).trim()} não tem 11 dígitos.`;
  if ((d.linhas || []).some(l => !String(l.referente || '').trim())) return 'Toda linha dos honorários precisa dizer a que se refere.';
  if ((d.linhas || []).some(l => !(Number(l.valor) > 0))) return 'Toda linha dos honorários precisa de um valor.';
  return '';
}
function representacao(a) {
  const t = a.tratamento === 'f' ? 'f' : 'm';
  const papel = a.papel === 'titular' ? gen(t, 'seu titular', 'sua titular')
    : a.papel === 'socio' ? gen(t, 'seu sócio', 'sua sócia') : gen(t, 'seu sócio administrador', 'sua sócia administradora');
  const cpf = a.cpf ? `, ${gen(t, 'inscrito', 'inscrita')} no CPF sob o nº ${a.cpf}` : '';
  return `${papel}, ${gen(t, 'Sr.', 'Sra.')} ${String(a.nome).trim()}${cpf}`;
}
// as cláusulas sobre as obrigações anuais, pelo regime: a do mês seguinte ao término em diante fica com o novo
function anuaisDoRegime(regime, termino) {
  const depois = mesSeguinte(termino);
  const ano = depois.slice(0, 4);
  const r = norm(regime);
  if (r === 'SIMPLES NACIONAL') return `inclusive as declarações anuais que abranjam meses posteriores a ${dataBR(termino)}, como a DEFIS do ano-calendário de ${ano}`;
  if (r === 'MEI') return `inclusive a declaração anual do MEI (DASN-SIMEI) do ano-calendário de ${ano}`;
  if (r === 'LUCRO PRESUMIDO' || r === 'LUCRO REAL') {
    return `inclusive as apurações trimestrais e as declarações anuais que abranjam meses posteriores a ${dataBR(termino)}, como o IRPJ e a CSLL do ${trimestre(depois)}º trimestre de ${ano} e a ECF do ano-calendário de ${ano}`;
  }
  return `inclusive as declarações anuais que abranjam meses posteriores a ${dataBR(termino)}`;
}
// o documento inteiro, pronto pro PDF: { titulo, partes, preambulo, secoes: [{ titulo, itens: [texto | { tabela }] }],
// fecho, localData, assinaturas: [{ nome, sub }] }
export function documentoDoDistrato(d) {
  const e = d.empresa;
  const termino = iso10(d.termino);
  const ass = (d.assinantes || []).filter(a => a && String(a.nome || '').trim()).map(a => ({ ...a, nome: String(a.nome).trim(), tratamento: a.tratamento === 'f' ? 'f' : 'm' }));
  const linhas = (d.linhas || []).filter(l => Number(l.valor) > 0);
  const total = totalDasLinhas(linhas);
  const solidarios = !e.pf && d.solidarios !== false && linhas.length > 0;
  const local = [e.cidade ? `no município de ${e.cidade}/${e.uf || 'RS'}` : '', e.cep ? `CEP ${e.cep}` : ''].filter(Boolean).join(', ');

  // as partes
  let contratante;
  if (e.pf) {
    const t = ass[0] ? ass[0].tratamento : 'm';
    contratante = `${e.nome}${e.cpf ? `, ${gen(t, 'inscrito', 'inscrita')} no CPF sob o nº ${e.cpf}` : ''}`
      + `${e.endereco ? `, residente na ${e.endereco}` : ''}${local ? `, ${local}` : ''}.`;
  } else {
    contratante = `${e.nome}, com sede${e.endereco ? ` na ${e.endereco},` : ''} ${local}, `
      + `inscrita no CNPJ sob o nº ${e.cnpj}${ass[0] ? `, neste ato representada por ${representacao(ass[0])}` : ''}.`;
  }
  const preambulo = 'Pelo presente instrumento particular, as partes acima qualificadas resolvem distratar o Contrato de Prestação de '
    + `Serviços Contábeis firmado entre elas${isoValida(d.inicio) ? `, cujos serviços tiveram início em ${dataBR(d.inicio)}` : ''}, `
    + 'segundo as cláusulas e condições a seguir.';

  const secoes = [];
  // 1. o distrato
  const estab = (d.estabelecimentos || []).filter(Boolean);
  const abrange = estab.length
    ? (d.matriz !== false ? `, que abrange a matriz e ${estab.length > 1 ? 'as filiais' : 'a filial'} da CONTRATANTE (CNPJ nº ${juntar(estab)})`
      : `, que abrange também ${estab.length > 1 ? 'os demais estabelecimentos' : 'o outro estabelecimento'} da CONTRATANTE (CNPJ nº ${juntar(estab)})`)
    : '';
  const s1 = [`1.1 As partes resolvem, de comum acordo, encerrar o Contrato de Prestação de Serviços Contábeis${abrange}, com término da prestação dos serviços em ${dataBR(termino)}.`];
  if (d.motivo === 'pagamento') s1.push(`1.2 O encerramento decorre da falta de pagamento dos honorários${linhas.length ? ' listados na cláusula 4ª' : ''}.`);
  else if (d.motivo === 'pedido') s1.push('1.2 O encerramento decorre de pedido da CONTRATANTE.');
  secoes.push({ titulo: '1. DO DISTRATO', itens: s1 });

  // 2. os serviços até o encerramento
  const s2 = [
    `2.1 A CONTRATADA entregará, nos prazos legais, as obrigações acessórias da competência ${competenciaPorExtenso(termino)} cujo prazo de entrega termine depois de ${dataBR(termino)}, desde que a CONTRATANTE lhe forneça em tempo hábil as informações e os documentos necessários.`,
    `2.2 A partir da competência ${competenciaPorExtenso(mesSeguinte(termino))}, os serviços contábeis, fiscais e trabalhistas da CONTRATANTE ficam a cargo do profissional por ela contratado, ${anuaisDoRegime(d.regime, termino)}.`,
    '2.3 Encerrado o prazo da cláusula 2.1, a CONTRATADA fornecerá à CONTRATANTE os comprovantes de entrega das obrigações que lhe competiam.',
  ];
  // 2.4 o que a CONTRATANTE declara saber: as pendências do relatório de situação fiscal e a exclusão do Simples que
  // começa depois do término (a regularização e o acompanhamento ficam com ela e com o novo profissional)
  const pend = d.pendencias || {};
  const orgaos = Array.isArray(pend.orgaos) ? pend.orgaos.filter(Boolean) : [];
  const excl = isoValida(pend.exclusao) ? iso10(pend.exclusao) : '';
  if (orgaos.length || excl) {
    const rel = isoValida(pend.em) ? `, conforme o relatório de situação fiscal de ${dataBR(pend.em)}` : '';
    const ciente = orgaos.length
      ? `de que constam em seu nome pendências ${juntar(orgaos)}${rel}${excl ? `, e da sua exclusão do Simples Nacional a partir de ${dataBR(excl)}` : ''}`
      : `da sua exclusão do Simples Nacional a partir de ${dataBR(excl)}`;
    const cabe = orgaos.length && excl ? 'A regularização dessas pendências, o acompanhamento da exclusão, inclusive eventual contestação, e as obrigações do regime tributário seguinte cabem'
      : orgaos.length ? 'A regularização dessas pendências cabe'
        : 'O acompanhamento da exclusão, inclusive eventual contestação, e as obrigações do regime tributário seguinte cabem';
    s2.push(`2.4 A CONTRATANTE declara estar ciente ${ciente}. ${cabe} à CONTRATANTE e ao profissional por ela contratado.`);
  }
  secoes.push({ titulo: '2. DOS SERVIÇOS ATÉ O ENCERRAMENTO', itens: s2 });

  // 3. os documentos e os acessos
  const entregues = String(d.entregues || '').trim().replace(/[.;,\s]+$/, '');
  const guarda = 'ficam à disposição da CONTRATANTE, que deverá retirá-los, ou indicar o profissional que os receberá, em até 30 (trinta) dias da última assinatura deste distrato. Depois desse prazo, a CONTRATADA fica isenta de responsabilidade pela guarda deles.';
  secoes.push({ titulo: '3. DOS DOCUMENTOS E DOS ACESSOS', itens: [
    entregues ? `3.1 A CONTRATADA já encaminhou à CONTRATANTE ${entregues}. Os demais documentos e arquivos da CONTRATANTE em poder da CONTRATADA ${guarda}`
      : `3.1 Os documentos e arquivos da CONTRATANTE em poder da CONTRATADA ${guarda}`,
    '3.2 Entregues as obrigações da cláusula 2.1, a CONTRATANTE cancelará as procurações eletrônicas e os acessos que outorgou à CONTRATADA, como os do e-CAC e do eSocial.',
    '3.3 A CONTRATADA manterá apenas os dados e os documentos que a lei a obriga a guardar, observada a Lei nº 13.709/2018 (LGPD).',
  ] });

  // 4. os honorários
  const multa = 'multa de 2% (dois por cento), juros de mora de 1% (um por cento) ao mês e atualização monetária pelo IPCA.';
  if (linhas.length) {
    const s4 = [
      `4.1 A CONTRATANTE reconhece dever à CONTRATADA R$ ${reais(total)} (${valorPorExtenso(total)}), referentes aos honorários dos serviços prestados até o encerramento, com os vencimentos abaixo:`,
      { tabela: { linhas: linhas.map(l => ({ vencimento: dataBR(l.vencimento), referente: l.referente, valor: reais(l.valor) })), total: reais(total) } },
      `4.2 A relação acima traz os valores vencidos até ${dataBR(termino)}. Ela não dá quitação de outros valores devidos pelos serviços prestados até o encerramento, que seguem exigíveis nos respectivos vencimentos.`,
      `4.3 Sobre cada valor incidem, desde o respectivo vencimento até o efetivo pagamento, ${multa}`,
      '4.4 O pagamento será feito por boleto bancário ou PIX, nos dados informados pela CONTRATADA.',
    ];
    let n = 5;
    if (solidarios && ass.length) {
      const todasF = ass.every(a => a.tratamento === 'f');
      const titular = ass.length === 1 && ass[0].papel === 'titular';
      s4.push(ass.length === 1
        ? `4.${n++} Assina este distrato, como ${gen(ass[0].tratamento, 'devedor solidário e principal pagador', 'devedora solidária e principal pagadora')} dos valores desta cláusula, ${titular ? gen(ass[0].tratamento, 'o titular', 'a titular') : gen(ass[0].tratamento, 'o sócio', 'a sócia')} da CONTRATANTE, ${ass[0].nome}.`
        : `4.${n++} Assinam este distrato, como ${todasF ? 'devedoras solidárias e principais pagadoras' : 'devedores solidários e principais pagadores'} dos valores desta cláusula, ${todasF ? 'as sócias' : 'os sócios'} da CONTRATANTE, ${juntar(ass.map(a => a.nome))}.`);
    }
    s4.push(`4.${n} Assinado eletronicamente, este distrato vale como título executivo extrajudicial quanto aos valores desta cláusula (Código de Processo Civil, art. 784, III e § 4º).`);
    secoes.push({ titulo: '4. DOS HONORÁRIOS EM ABERTO', itens: s4 });
  } else {
    // sem a relação, o distrato não afirma que nada está em aberto: não dá quitação de nada (a favor do escritório)
    secoes.push({ titulo: '4. DOS HONORÁRIOS', itens: [
      '4.1 Este distrato não dá quitação de valores devidos pelos serviços prestados até o encerramento, que seguem exigíveis nos respectivos vencimentos.',
      `4.2 Sobre o valor pago depois do vencimento incidem, desde o vencimento até o efetivo pagamento, ${multa}`,
    ] });
  }

  // 5. o foro
  secoes.push({ titulo: '5. DO FORO', itens: ['5.1 Fica eleito o foro da Comarca de Três Coroas/RS para dirimir as questões deste distrato, com renúncia a qualquer outro, por mais privilegiado que seja.'] });

  // as assinaturas
  const assinaturas = [ASSINA_CONTRATADA];
  if (e.pf) {
    if (ass[0]) assinaturas.push({ nome: ass[0].nome, sub: 'CONTRATANTE' });
  } else {
    ass.forEach((a, i) => {
      const dev = gen(a.tratamento, 'como devedor solidário', 'como devedora solidária');
      if (i === 0) assinaturas.push({ nome: a.nome, sub: `Por ${e.nome} (CONTRATANTE)${solidarios ? ` e por si, ${dev}` : ''}` });
      else assinaturas.push({ nome: a.nome, sub: `${gen(a.tratamento, 'Sócio', 'Sócia')} da CONTRATANTE${solidarios ? `, ${dev}` : ''}` });
    });
  }

  return {
    titulo: 'DISTRATO DO CONTRATO DE PRESTAÇÃO DE SERVIÇOS CONTÁBEIS',
    partes: [{ rotulo: 'CONTRATANTE:', texto: contratante }, { rotulo: 'CONTRATADA:', texto: CONTRATADA }],
    preambulo,
    secoes,
    fecho: 'E, por estarem de pleno acordo, as partes assinam este distrato eletronicamente, pelo gov.br.',
    localData: `Três Coroas, ${dataPorExtenso(d.data)}.`,
    assinaturas,
    total,
  };
}
// o nome do arquivo: "Distrato - <empresa>.pdf", sem o que o Windows recusa num nome
export const nomeDoArquivo = nome => `Distrato - ${String(nome || 'empresa').replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim()}.pdf`;
