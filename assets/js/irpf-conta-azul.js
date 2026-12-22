// ============================================================================
// MACEDO & REIS — A cobrança do IRPF pelo Conta Azul (22/12/2026, pedido do Samuel, com a tela das Declarações: "essa tela
// vai se atualizar sozinha conforme o conta azul? seria o ideal, conexão entre os sistemas o máximo possível, vai ser assim
// que vamos criar um ecossistema"). As regras, puras: o que a tela diz de cada declaração e de quem parece ser a venda do
// Conta Azul que ainda não tem declaração ligada. Quem liga pelo nome e muda a cobrança é o banco, de hora em hora
// (irpf_seguir_conta_azul); a janela da conferência (irpf-conta-azul-janela.js) liga o que o nome não diz.
//
// As colunas de irpf_declaracoes que o banco mantém: ca_pessoa_id e ca_pessoa_nome (quem paga lá), ca_ligado_por ("nome",
// sozinha, ou o e-mail de quem escolheu; com o e-mail e sem a pessoa, alguém olhou e não é dela), ca_situacao (aberto, pago
// ou perdida), ca_total, ca_vencimento, ca_pago_em, ca_vendas (os números) e ca_cobranca (o que o banco pôs na cobrança).
// ============================================================================
import { nomePorEmail } from './equipe.js';

const texto = v => String(v == null ? '' : v);
const centavos = v => Math.round((Number(v) || 0) * 100);
const dia = v => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(texto(v)); return m ? { a: m[1], m: m[2], d: m[3], iso: m[0] } : null; };
export const reais = v => 'R$ ' + (Number(v) || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const diaCurto = v => { const x = dia(v); return x ? x.d + '/' + x.m : ''; };
export const diaInteiro = v => { const x = dia(v); return x ? x.d + '/' + x.m + '/' + x.a : ''; };

// o que não é pra cobrar: o Conta Azul não muda
export const SEM_COBRANCA = ['isento', 'nao_cobrar'];
const semCobranca = r => SEM_COBRANCA.includes(r.cobranca);

/** As colunas do Conta Azul já existem no banco? (sem elas, a tela segue como era) */
export const temContaAzul = linhas => (linhas || []).some(r => r && 'ca_situacao' in r);

/** A entregue, ou a marcada como paga ou lançada, sem venda no Conta Azul. */
export const foraDoContaAzul = r => 'ca_situacao' in r && !r.ca_situacao && !semCobranca(r)
  && (r.situacao === 'entregue' || r.cobranca === 'pago' || r.cobranca === 'lancado_ca');
export const vencidaNoContaAzul = (r, hoje) => r.ca_situacao === 'aberto' && !!r.ca_vencimento && texto(r.ca_vencimento).slice(0, 10) < hoje;
export const perdidaNoContaAzul = r => r.ca_situacao === 'perdida' && !semCobranca(r);

/** Quem ligou a declaração à venda: "Ligada pelo nome." ou "Ligada por Samuel.". */
export const comoLigou = r => (r.ca_ligado_por === 'nome' ? 'Ligada pelo nome.' : r.ca_ligado_por && r.ca_pessoa_id ? 'Ligada por ' + (nomePorEmail(r.ca_ligado_por) || 'alguém da equipe') + '.' : '');

/** Em que nome a venda do ano passado saiu, quando não foi no da pessoa (alguém ligou: a empresa que paga a do sócio). */
export const pagouPorEla = a => (a && a.ca_pessoa_id && a.ca_ligado_por && a.ca_ligado_por !== 'nome' ? texto(a.ca_pessoa_nome).trim() : '');

/**
 * O que o Conta Azul diz da declaração, na linha embaixo da cobrança: { texto, tom, titulo } ou null. anterior = a da mesma
 * pessoa no ano passado: enquanto a deste ano não tem venda, a linha lembra em que nome a outra saiu.
 */
export function linhaDoContaAzul(r, hoje, anterior = null) {
  if (!r || !('ca_situacao' in r)) return null;
  const quem = texto(r.ca_pessoa_nome).trim();
  const comAno = v => (dia(v) && dia(v).a !== texto(r.ano) ? diaInteiro(v) : diaCurto(v));
  const varias = /,/.test(texto(r.ca_vendas));
  const venda = r.ca_vendas ? (varias ? 'As vendas ' : 'A venda ') + r.ca_vendas : 'A venda';
  const ligada = comoLigou(r) ? ' ' + comoLigou(r) : '';
  const noConta = venda + (quem ? ' de ' + quem : '') + ' no Conta Azul, ' + reais(r.ca_total);
  if (r.ca_situacao === 'pago') {
    return { tom: 'pago', texto: r.ca_pago_em ? 'paga em ' + comAno(r.ca_pago_em) : 'paga no Conta Azul',
      titulo: noConta + (r.ca_pago_em ? ', com o pagamento em ' + diaInteiro(r.ca_pago_em) : ', paga') + '.' + ligada };
  }
  if (r.ca_situacao === 'aberto') {
    const venceu = vencidaNoContaAzul(r, hoje);
    return { tom: venceu ? 'vencida' : 'aberta', texto: r.ca_vencimento ? (venceu ? 'venceu ' : 'vence ') + comAno(r.ca_vencimento) : 'em aberto no Conta Azul',
      titulo: noConta + ', em aberto' + (r.ca_vencimento ? (venceu ? ', vencida em ' : ', com vencimento em ') + diaInteiro(r.ca_vencimento) : '') + '.' + ligada };
  }
  if (r.ca_situacao === 'perdida') return { tom: 'perdida', texto: 'perdida no Conta Azul', titulo: noConta + ', marcada como perdida lá.' + ligada };
  const outro = semCobranca(r) ? '' : pagouPorEla(anterior), lembra = outro ? 'Em ' + (Number(r.ano) - 1) + ', a venda saiu no nome de ' + outro + '.' : '';
  if (!foraDoContaAzul(r)) return outro ? { tom: 'antes', texto: 'em ' + (Number(r.ano) - 1) + ': ' + outro, titulo: lembra } : null;
  return { tom: 'fora', texto: 'fora do Conta Azul',
    titulo: (r.ca_pessoa_id ? 'A venda' + (quem ? ' de ' + quem : '') + ' no Conta Azul não cobre esta declaração, ou não está mais lá.'
      : 'Nenhuma venda de IRPF no Conta Azul no nome desta declaração.') + (lembra ? ' ' + lembra : '') };
}

// ---------- de quem parece ser a venda ----------
// as palavras que não dizem de quem é: as que ligam o nome, a forma da empresa e o que a equipe anota na observação
const NAO_DIZEM = new Set(('DE DA DO DAS DOS E LTDA ME EPP EIRELI LTD MEI SA CIA FILIAL MATRIZ COM BR PF PJ NOVO NOVA PARA PRA VER ESPOSA ESPOSO MULHER MARIDO '
  + 'FILHO FILHA PAI MAE IRMAO IRMA SOCIO SOCIA CONTATO COBRANCA PGTO PAGO PAGAR PAGOU PIX WHATS WHATSAPP FOI FEITO MESMO COBRAR HONORARIOS '
  + 'PESSOALMENTE VERIFICAR COMERCIO INDUSTRIA SERVICOS').split(' '));
export const palavras = t => texto(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9 ]/g, ' ')
  .split(/\s+/).filter(w => w.length > 1 && !/\d/.test(w) && !NAO_DIZEM.has(w));

// uma letra de diferença (MARTINES e MARTINEZ), só em palavra de 5 letras ou mais; o PAULO e a PAULA são duas pessoas
export function quaseIgual(a, b) {
  if (a === b) return true;
  if (Math.min(a.length, b.length) < 5 || Math.abs(a.length - b.length) > 1) return false;
  if (a.length === b.length && a.slice(0, -1) === b.slice(0, -1) && /[AO]$/.test(a) && /[AO]$/.test(b)) return false;
  let i = 0, j = 0, erros = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { i++; j++; continue; }
    if (++erros > 1) return false;
    if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; }
  }
  return erros + (a.length - i) + (b.length - j) <= 1;
}

// quanto a palavra diz: a que está em um ou dois nomes, tudo; a que está em muitos (SILVA, SANTOS), quase nada
function pesoDasPalavras(listas) {
  const n = new Map();
  for (const l of listas) for (const w of new Set(l)) n.set(w, (n.get(w) || 0) + 1);
  return w => { const c = n.get(w) || 1; return c <= 2 ? 1 : c <= 4 ? 0.7 : c <= 8 ? 0.4 : 0.15; };
}
function emComum(a, b, peso) {
  const usadas = new Set(), quais = [];
  let soma = 0;
  for (const w of new Set(a)) {
    const par = b.find(x => !usadas.has(x) && quaseIgual(w, x));
    if (!par) continue;
    usadas.add(par); quais.push(par); soma += peso(w) * (par === w ? 1 : 0.85);
  }
  return { soma, quais };
}
// a mesma pessoa em dois jeitos de escrever o nome: o primeiro nome igual e o nome mais curto inteiro dentro do outro
export function mesmaPessoa(a, b) {
  const A = palavras(a), B = palavras(b), [curto, longo] = A.length <= B.length ? [A, B] : [B, A];
  return curto.length >= 2 && quaseIgual(curto[0], longo[0]) && curto.every(w => longo.some(x => quaseIgual(w, x)));
}
const nomeBonito = w => w.charAt(0) + w.slice(1).toLowerCase();
const listaDe = l => (l.length <= 1 ? l.join('') : l.slice(0, -1).join(', ') + ' e ' + l[l.length - 1]);
const distancia = (a, b) => { const x = dia(a), y = dia(b); return x && y ? Math.abs(Date.parse(x.iso) - Date.parse(y.iso)) / 864e5 : null; };
// os dias que a observação traz ("PIX 23/03"), no ano da campanha
const diasDaObs = (obs, ano) => [...texto(obs).matchAll(/\b(\d{1,2})\/(\d{1,2})\b/g)].map(m => ano + '-' + m[2].padStart(2, '0') + '-' + m[1].padStart(2, '0')).filter(d => !isNaN(Date.parse(d)));

// abaixo disso, a pista não vale nem a sugestão; daí pra cima, com folga pra segunda, a tela já marca
export const PISTA_MINIMA = 0.4, PRA_MARCAR = 1.4, FOLGA = 0.35;
export const MAX_OPCOES = 4;

/**
 * As vendas que ainda não têm declaração (ou têm e sobra valor: o casal que paga junto), com as declarações que parecem ser
 * delas. vendas: as de irpf_vendas_ca; linhas: as declarações do ano; socios: Map(pessoa_id → [nomes]) dos sócios da empresa
 * que pagou. Devolve [{ venda, sobra, ligadas, opcoes: [{ linha, pontos, porques }], marcar: [ids] }], as que já vêm marcadas
 * primeiro.
 */
export function sugerir(vendas, linhas, socios = new Map()) {
  const todas = (vendas || []).filter(v => v && v.pessoa_id && !v.perdida);
  const ds = (linhas || []).map(l => ({ linha: l, nome: palavras(l.nome), obs: palavras(l.obs) }));
  const livres = ds.filter(d => !d.linha.ca_pessoa_id && d.linha.situacao !== 'desvinculado');
  const pesoD = pesoDasPalavras(ds.map(d => d.nome)), pesoV = pesoDasPalavras(todas.map(v => palavras(v.pessoa)));
  const peso = w => Math.min(pesoD(w), pesoV(w));
  const saida = [];
  for (const venda of todas) {
    const ligadas = ds.filter(d => d.linha.ca_pessoa_id === venda.pessoa_id).map(d => d.linha);
    const coberto = ligadas.reduce((s, l) => s + (semCobranca(l) ? 0 : centavos(l.valor)), 0);
    const total = centavos(venda.total), sobra = total - coberto;
    // sobra que não paga outra declaração é diferença de valor, não venda sem dono
    if (ligadas.length && (sobra < 5000 || sobra < total * 0.25 || !coberto)) continue;
    const pagador = palavras(venda.pessoa), daEmpresa = socios.get(venda.pessoa_id) || [];
    const opcoes = [];
    for (const d of livres) {
      const o = pista({ venda, pagador, daEmpresa, d, peso, sobra });
      if (o) opcoes.push(o);
    }
    opcoes.sort((a, b) => b.pontos - a.pontos || texto(a.linha.nome).localeCompare(texto(b.linha.nome)));
    const marcar = quaisMarcar(opcoes, sobra);
    const vistas = opcoes.filter(o => o.pontos >= PISTA_MINIMA).slice(0, MAX_OPCOES);
    for (const id of marcar) if (!vistas.some(o => o.linha.id === id)) vistas.push(opcoes.find(o => o.linha.id === id));
    saida.push({ venda, sobra: sobra / 100, ligadas, opcoes: vistas, marcar });
  }
  // a mesma declaração marcada em duas vendas: fica na de mais pontos
  const dona = new Map();
  for (const s of saida) for (const id of s.marcar) { const p = s.opcoes.find(o => o.linha.id === id).pontos; const x = dona.get(id); if (!x || p > x.p) dona.set(id, { s, p }); }
  for (const s of saida) if (s.marcar.some(id => dona.get(id).s !== s)) s.marcar = [];
  const ordem = s => (s.marcar.length ? 0 : s.opcoes.length ? 1 : 2), melhor = s => (ordem(s) === 1 ? s.opcoes[0].pontos : 0);
  return saida.sort((a, b) => ordem(a) - ordem(b) || melhor(b) - melhor(a) || texto(a.venda.pessoa).localeCompare(texto(b.venda.pessoa)));
}

function pista({ venda, pagador, daEmpresa, d, peso, sobra }) {
  const l = d.linha, porques = [];
  let p = 0;
  const socio = daEmpresa.some(s => mesmaPessoa(s, l.nome));
  if (socio) { p += 1.5; porques.push('sócio da empresa que pagou'); }
  const nome = emComum(pagador, d.nome, peso);
  if (nome.soma) {
    p += nome.soma;
    if (!socio) porques.push(listaDe(nome.quais.map(nomeBonito)) + ' no nome');
    // o mesmo sobrenome (a última palavra dos dois) diz mais que um nome do meio
    if (pagador.length > 1 && d.nome.length > 1 && quaseIgual(pagador[pagador.length - 1], d.nome[d.nome.length - 1])) p += 0.2;
  }
  const obs = emComum(pagador, d.obs, peso);
  if (obs.soma >= PISTA_MINIMA) { p += obs.soma * 0.9; porques.push(listaDe(obs.quais.map(nomeBonito)) + ' na observação'); }
  if (p < PISTA_MINIMA) return null;
  const pista = p, valor = centavos(l.valor);
  if (semCobranca(l)) p -= 0.6;
  else if (valor && valor === sobra) { p += 0.5; porques.push('o mesmo valor'); }
  else if (valor && valor < sobra) p += 0.1;
  else if (valor) p -= 0.3;
  const longe = distancia(l.data_entrega, venda.competencia);
  if (longe != null) p += longe <= 35 ? 0.2 : longe > 90 ? -0.2 : 0;
  if (diasDaObs(l.obs, l.ano).some(x => { const c = distancia(x, venda.competencia), g = distancia(x, venda.pago_em); return (c != null && c <= 7) || (g != null && g <= 7); })) { p += 0.3; porques.push('o dia do pagamento anotado'); }
  if (l.cobranca === 'lancado_ca') p += 0.1;
  if (l.situacao !== 'entregue') p -= 0.2;
  return { linha: l, pontos: Math.round(p * 100) / 100, pista, porques };
}

// o que já vem marcado: a declaração do valor da venda, ou as duas, três ou quatro que somam ela, quando a pista é boa,
// nenhuma outra escolha chega perto e ninguém de fora se parece mais com quem pagou (a isenta de mesmo nome, por exemplo)
function quaisMarcar(opcoes, sobra) {
  const boas = opcoes.filter(o => !semCobranca(o.linha) && centavos(o.linha.valor) > 0).slice(0, 8);
  const escolhas = [];
  const juntar = (de, ids, soma, menor) => {
    if (ids.length && soma === sobra) escolhas.push({ ids, pontos: menor + (ids.length > 1 ? 0.5 : 0) });
    if (ids.length === 4 || soma >= sobra) return;
    for (let i = de; i < boas.length; i++) juntar(i + 1, [...ids, boas[i].linha.id], soma + centavos(boas[i].linha.valor), Math.min(menor, boas[i].pontos));
  };
  juntar(0, [], 0, Infinity);
  escolhas.sort((a, b) => b.pontos - a.pontos || a.ids.length - b.ids.length);
  const [melhor, segunda] = escolhas;
  if (!melhor || melhor.pontos < PRA_MARCAR || (segunda && melhor.pontos - segunda.pontos < FOLGA)) return [];
  const menor = Math.min(...opcoes.filter(o => melhor.ids.includes(o.linha.id)).map(o => o.pista));
  return opcoes.some(o => !melhor.ids.includes(o.linha.id) && o.pista >= menor + FOLGA) ? [] : melhor.ids;
}

/** As vendas que parecem ser desta declaração (o caminho contrário), a melhor primeiro. */
export function vendasPraDeclaracao(linha, vendas, linhas, socios = new Map()) {
  return sugerir(vendas, (linhas || []).map(l => (l === linha || l.id === linha.id ? { ...l, ca_pessoa_id: null } : l)), socios)
    .map(s => ({ venda: s.venda, sobra: s.sobra, ligadas: s.ligadas, opcao: s.opcoes.find(o => o.linha.id === linha.id) }))
    .filter(x => x.opcao).sort((a, b) => b.opcao.pontos - a.opcao.pontos).slice(0, MAX_OPCOES);
}

/** O que a venda diz dela mesma: "R$ 360,00 · paga em 12/05/2026 · venda 1904…". */
export function textoDaVenda(v) {
  const partes = [reais(v.total)];
  if (Number(v.aberto) >= 0.01) partes.push((Number(v.aberto) < Number(v.total) - 0.01 ? reais(v.aberto) + ' em aberto' : 'em aberto') + (v.vencimento ? ', vencimento em ' + diaInteiro(v.vencimento) : ''));
  else if (v.pago_em) partes.push('paga em ' + diaInteiro(v.pago_em));
  if (v.vendas && v.vendas !== '0') partes.push((/,/.test(v.vendas) ? 'vendas ' : 'venda ') + v.vendas);
  return partes.join(' · ');
}

/** O que a declaração diz dela mesma, na lista da janela: "R$ 180,00 · entregue em 28/05 · Lançado Conta Azul". */
export function textoDaDeclaracao(l, rotulos = {}) {
  const partes = [l.valor == null || l.valor === '' ? 'sem honorário' : reais(l.valor)];
  if (l.situacao === 'entregue') partes.push('entregue' + (l.data_entrega ? ' em ' + diaCurto(l.data_entrega) : ''));
  else if (rotulos[l.situacao]) partes.push(rotulos[l.situacao].toLowerCase());
  if (rotulos[l.cobranca]) partes.push(rotulos[l.cobranca]);
  return partes.join(' · ');
}

const simples = t => texto(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9 ]+/g, ' ').trim();
/** As declarações que a busca da janela acha: cada palavra digitada é o começo de uma palavra do nome ou da observação. */
export function acharDeclaracoes(linhas, digitado, limite = 6) {
  const q = simples(digitado).split(' ').filter(Boolean);
  if (!q.length) return [];
  return (linhas || []).filter(l => {
    if (l.ca_pessoa_id || l.situacao === 'desvinculado') return false;
    const w = simples(l.nome + ' ' + texto(l.obs)).split(' ');
    return q.every(x => w.some(y => y.startsWith(x)));
  }).sort((a, b) => texto(a.nome).localeCompare(texto(b.nome))).slice(0, limite);
}

/** As vendas que a busca acha (o caminho contrário): pelo nome de quem pagou ou pelo número. */
export function acharVendas(vendas, digitado, limite = 6) {
  const q = simples(digitado).split(' ').filter(Boolean);
  if (!q.length) return [];
  return (vendas || []).filter(v => {
    const w = (simples(v.pessoa) + ' ' + simples(v.vendas)).split(' ');
    return q.every(x => w.some(y => y.startsWith(x)));
  }).sort((a, b) => texto(a.pessoa).localeCompare(texto(b.pessoa))).slice(0, limite);
}

/** O que as marcadas somam, contra o que falta da venda: { texto, tom: 'certo' | 'conferir' }, ou null sem nenhuma. */
export function somaDasMarcadas(marcadas, sobra) {
  if (!marcadas || !marcadas.length) return null;
  const sem = marcadas.filter(l => !centavos(l.valor)), soma = marcadas.reduce((s, l) => s + centavos(l.valor), 0), alvo = centavos(sobra);
  if (sem.length) return { tom: 'conferir', texto: (sem.length === 1 ? 'A de ' + texto(sem[0].nome).trim() + ' está' : sem.length + ' estão') + ' sem o honorário aqui.' };
  if (soma === alvo) return { tom: 'certo', texto: marcadas.length > 1 ? 'Somam ' + reais(soma / 100) + ', o valor da venda.' : 'É o valor da venda.' };
  if (soma < alvo) return { tom: 'conferir', texto: reais(soma / 100) + ' dos ' + reais(alvo / 100) + ' da venda: tem mais alguém nela?' };
  return { tom: 'conferir', texto: reais(soma / 100) + ', mais que os ' + reais(alvo / 100) + ' da venda: confira.' };
}

/** O que mudou pelo Conta Azul entre duas leituras (o banco põe de hora em hora, e na hora em que um sócio abre a tela): { pagas, lancadas }, pelo id. */
export function mudaramPeloContaAzul(antes, agora) {
  const era = new Map((antes || []).map(r => [r.id, r]));
  const nova = (r, valor) => { const x = era.get(r.id); return !!x && x.cobranca !== valor && r.cobranca === valor && r.ca_cobranca === valor; };
  return { pagas: (agora || []).filter(r => nova(r, 'pago')), lancadas: (agora || []).filter(r => nova(r, 'lancado_ca')) };
}
export function textoDoQueMudou({ pagas = [], lancadas = [] } = {}) {
  const p = pagas.length, l = lancadas.length;
  if (p + l === 1) return texto((pagas[0] || lancadas[0]).nome).trim() + (p ? ': paga no Conta Azul.' : ': lançada no Conta Azul.');
  if (p && l) return (p === 1 ? '1 declaração paga' : p + ' declarações pagas') + ' e ' + (l === 1 ? '1 lançada' : l + ' lançadas') + ' no Conta Azul.';
  if (p) return p + ' declarações pagas no Conta Azul.';
  return l ? l + ' declarações lançadas no Conta Azul.' : '';
}
