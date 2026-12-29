// ============================================================================
// MACEDO & REIS — A apresentação de duas ou mais empresas juntas (23/12/2026, nas melhorias que o Samuel pediu: a Thalia
// quis a apresentação "consolidada" de duas empresas dos mesmos sócios, e o sistema só fazia uma de cada vez).
// Puro: pega a apresentação de cada empresa (apresentacaoDoEstudo) e devolve uma só, na mesma forma, pras mesmas imagens
// (comparativo-apresentacao-imagem.js), com o que muda em `grupo`, e mais uma imagem, "cada empresa".
// Cada empresa tem o seu cálculo e o seu regime: os impostos são os de cada uma, somados. O recomendado do grupo é cada
// empresa no recomendado dela. Quando é o mesmo em todas, a resposta é ele ("Lucro Presumido nas duas empresas"); quando
// não é, "Cada empresa no seu regime" (o id 'misto'), ao lado do que daria com todas no mesmo. A economia é contra os
// regimes de hoje, quando todas ainda podem seguir neles, senão contra o segundo que dá.
// A margem de lucro que decide entre o Presumido e o Real é de cada empresa, e fica na apresentação dela.
// ============================================================================
import { REGIMES, ROTULO_REGIME, LIMITE_SIMPLES } from './comparativo-motor.js';
import { isoValida } from './rescisao-datas.js';
import { TITULO, QUASE_EMPATE, GRUPOS, IMAGENS, apresentacaoDoEstudo, fraseDosAnos, reais, dataPorExtenso, aberturaDaMensagem } from './comparativo-apresentacao.js';

const R = ROTULO_REGIME;
const num = v => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
const texto = t => String(t == null ? '' : t).trim().replace(/\s+/g, ' ');
const juntar = l => (l.length <= 1 ? (l[0] || '') : l.slice(0, -1).join(', ') + ' e ' + l[l.length - 1]);
const EXTENSO = { 2: 'duas', 3: 'três', 4: 'quatro', 5: 'cinco', 6: 'seis' };
export const quantasEmpresas = n => (EXTENSO[n] || String(n)) + ' empresas';   // "duas empresas"
// os nomes juntos; quando não cabem, o da primeira e quantas são as outras
export function nomeDasEmpresas(nomes, max = 90) {
  const t = juntar(nomes), n = nomes.length - 1;
  return t.length <= max || n < 1 ? t.slice(0, max) : nomes[0].slice(0, max - 20) + (n === 1 ? ' e mais uma empresa' : ' e mais ' + n + ' empresas');
}
export const MISTO = 'misto';
const nomeDe = g => (g === MISTO ? 'cada empresa no seu regime' : 'o ' + R[g]);

export const IMAGENS_DO_GRUPO = [IMAGENS[0], 'cada empresa', ...IMAGENS.slice(1)];

// a frase de uma empresa, no cartão dela: quanto o recomendado economiza
function fraseDaEmpresa(ap) {
  const e = ap.economia, r = ap.resposta;
  if (!e) return r.fica ? 'Segue no ' + r.rotulo + '.' : 'É o único regime possível em ' + ap.ano + ' nesta comparação.';
  const contra = R[e.contra] + (e.deHoje ? ', o regime atual' : '');
  if (e.quaseEmpate) return 'Quase empatado com o ' + contra + ': ' + reais(e.valor) + ' a menos no ano.';
  return reais(e.valor) + ' a menos no ano do que no ' + contra + '.';
}

// com o que a economia do grupo se compara: os regimes de hoje, ou todas no segundo que dá. palavra: "atual" (as imagens) ou
// "de hoje" (a mensagem). doQue: "do que com as duas empresas no Lucro Presumido"; com: "fica quase empatado com …"
function comparado(e, n, palavra) {
  const deHoje = palavra === 'atual' ? { um: 'o regime atual', varios: 'os regimes atuais' } : { um: 'o regime de hoje', varios: 'os regimes de hoje' };
  if (e.contra === 'atuais') return { doQue: 'n' + deHoje.varios, com: deHoje.varios };
  if (e.deHoje) return { doQue: 'no ' + R[e.contra] + ', ' + deHoje.um, com: 'o ' + R[e.contra] + ', ' + deHoje.um };
  const todasNo = 'as ' + quantasEmpresas(n) + ' no ' + R[e.contra];
  return { doQue: 'com ' + todasNo, com: todasNo };
}

// por que todas no mesmo regime não dá: o motivo, uma vez, quando é o de todas; senão, com o nome de quem não pode
function porQueNao(barradas, n) {
  if (!barradas.length) return null;
  const porMotivo = new Map();
  barradas.forEach(b => { if (!porMotivo.has(b.motivo)) porMotivo.set(b.motivo, []); porMotivo.get(b.motivo).push(b.nome); });
  // a excluída do Simples vai pelo nome dela
  const excluida = (m, nomes) => /^a empresa foi excluída do Simples/.test(m) && (nomes.length === n ? 'as empresas foram' : juntar(nomes) + (nomes.length === 1 ? ' foi' : ' foram')) + (nomes.length === 1 ? ' excluída' : ' excluídas') + ' do Simples Nacional';
  return [...porMotivo].map(([m, nomes]) => excluida(m, nomes) || (nomes.length === n ? m.replace('a empresa passa', 'as empresas, somadas, passam') : m + ' (' + juntar(nomes) + ')')).join('; ');
}

// quando é cada passo, pra pôr em ordem os de várias empresas: "Até 31/12/2026", "Abril de 2027", "De 01 a 30/09/2027"
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
export function chaveDoQuando(q) {
  const t = String(q || ''), d = /(\d{2})\/(\d{2})\/(\d{4})/.exec(t), m = /^(\p{L}+) de (\d{4})$/u.exec(t);
  if (d) return d[3] + '-' + d[2] + '-' + d[1];
  const i = m ? MESES.indexOf(m[1].toLowerCase()) : -1;
  return i >= 0 ? m[2] + '-' + String(i + 1).padStart(2, '0') : '';
}
// os passos de cada empresa numa lista só, os sem data na frente e os outros na ordem das datas: o que é igual em todas
// entra uma vez, dizendo que vale pra todas; o que é de uma, com o nome dela na frente; o "Rever o estudo" no fim
function passosDoGrupo(lista) {
  const n = lista.length, todas = 'as ' + quantasEmpresas(n), out = [];
  const oFim = p => /^Rever o estudo/.test(p.titulo);
  lista.forEach(x => x.ap.passos.forEach(p => {
    const igual = out.find(q => q.quando === p.quando && q.titulo === p.titulo && q.texto === p.texto);
    if (igual) { if (!igual.de.includes(x.nome)) igual.de.push(x.nome); return; }
    out.push({ ...p, de: [x.nome] });
  }));
  out.sort((a, b) => oFim(a) - oFim(b) || chaveDoQuando(a.quando).localeCompare(chaveDoQuando(b.quando)));
  return out.map(({ de, ...p }) => {
    if (de.length < n) return { ...p, titulo: juntar(de) + ': ' + p.titulo.charAt(0).toLowerCase() + p.titulo.slice(1) };
    if (oFim(p)) return p;
    return { ...p, texto: /a empresa segue/.test(p.texto) ? p.texto.replace('a empresa segue', todas + ' seguem') : p.texto + ' Vale para ' + todas + '.' };
  });
}

// itens: [{ conta (contaDoEstudo), empresa (o nome), serie (a receita datada) }], duas ou mais; nome: o que vai nas imagens
// (vazio = os nomes das empresas); hoje: 'AAAA-MM-DD'. Volta null sem o resultado de alguma, ou com anos da decisão
// diferentes.
export function apresentacaoDoGrupo({ itens = [], nome = '', hoje = null } = {}) {
  const lista = (itens || []).map(x => ({ nome: texto(x.empresa) || 'empresa', conta: x.conta, ap: apresentacaoDoEstudo({ conta: x.conta, empresa: x.empresa, hoje, serie: x.serie }) }));
  const n = lista.length;
  if (n < 2 || lista.some(x => !x.ap)) return null;
  const p0 = lista[0].ap, ano = p0.ano;
  if (lista.some(x => x.ap.ano !== ano || x.ap.anos.length !== p0.anos.length || x.ap.anos.some((a, k) => a.ano !== p0.anos[k].ano))) return null;
  const todas = 'as ' + quantasEmpresas(n), nas = 'nas ' + quantasEmpresas(n);
  const h = isoValida(hoje) ? hoje : null;
  // a soma das empresas (nula quando falta a de alguma: nunca uma soma pela metade)
  const soma = f => { let t = 0; for (const x of lista) { const v = f(x); if (v == null) return null; t += v; } return t; };
  const doAno = (x, k) => x.conta.comparacao.anos.find(r => (k == null ? r.k === 0 : r.ano === k)) || {};
  const receita = soma(x => num(doAno(x, ano).receita));

  // todas no mesmo regime, um por linha, e cada uma no seu, quando os recomendados não são os mesmos
  const regs = REGIMES.filter(g => lista.every(x => x.ap.regimes.includes(g)));
  const linhaDe = (x, g) => x.ap.linhas.find(l => l.id === g) || null;
  const recs = lista.map(x => x.ap.resposta.regime);
  const igual = recs.every(g => g === recs[0]);
  const totalRec = soma(x => x.ap.resposta.total);
  const aliquota = t => (t != null && receita > 0 ? t / receita : null);
  const linhas = regs.map(g => {
    const total = soma(x => { const l = linhaDe(x, g); return l ? l.total : null; });
    const barradas = lista.map(x => { const l = linhaDe(x, g); return { nome: x.nome, motivo: l ? l.impede : 'fica fora desta comparação' }; }).filter(b => b.motivo);
    return { id: g, rotulo: R[g], total, aliquota: aliquota(total), hoje: lista.every(x => x.ap.regimeAtual === g), impede: porQueNao(barradas, n) };
  });
  if (!igual) linhas.push({ id: MISTO, rotulo: 'Cada empresa no seu regime', total: totalRec, aliquota: aliquota(totalRec), hoje: false, impede: null });
  const idRec = igual ? recs[0] : MISTO;
  linhas.forEach(l => { l.recomendado = l.id === idRec; });
  const comTotal = linhas.filter(l => l.total != null).sort((a, b) => a.total - b.total || (b.recomendado ? 1 : 0) - (a.recomendado ? 1 : 0));
  const ordem = [...comTotal, ...linhas.filter(l => l.total == null)];
  const melhor = comTotal[0];
  const naoDa = melhor && melhor.id !== idRec && melhor.impede ? { id: melhor.id, rotulo: melhor.rotulo, diferenca: totalRec - melhor.total, porque: melhor.impede } : null;

  // a economia: contra os regimes de hoje, quando todas ainda podem seguir neles, senão contra o segundo que dá
  const atuais = lista.map(x => x.ap.regimeAtual);
  const atualIgual = atuais[0] && atuais.every(g => g === atuais[0]) ? atuais[0] : null;
  const linhaAtual = x => (x.ap.regimeAtual ? linhaDe(x, x.ap.regimeAtual) : null);
  const podemSeguir = lista.every(x => { const l = linhaAtual(x); return l && l.total != null && !l.impede; });
  const fica = lista.every(x => x.ap.resposta.fica);
  const segundo = comTotal.find(l => l.id !== idRec && !l.impede) || null;
  let economia = null;
  if (podemSeguir && !fica) economia = { valor: soma(x => linhaAtual(x).total) - totalRec, contra: atualIgual || 'atuais', deHoje: true };
  else if (segundo) economia = { valor: segundo.total - totalRec, contra: segundo.id, deHoje: false };
  if (economia) economia.quaseEmpate = totalRec > 0 ? economia.valor / totalRec < QUASE_EMPATE : economia.valor < 1000;
  const quemOnde = igual ? '' : ' ' + lista.map(x => x.nome + ': ' + x.ap.resposta.rotulo).join('; ') + '.';
  let frase;
  if (!economia) frase = 'É a única escolha possível em ' + ano + ' nesta comparação.';
  else if (economia.quaseEmpate) frase = 'de impostos em ' + ano + ', somando ' + todas + ': fica quase empatado com ' + comparado(economia, n, 'atual').com + '.';
  else frase = 'de impostos em ' + ano + ' do que ' + comparado(economia, n, 'atual').doQue + '.';
  const resposta = {
    regime: idRec, rotulo: igual ? R[idRec] : 'cada empresa no seu regime', fica, total: totalRec, aliquota: aliquota(totalRec),
    selo: 'Recomendado para ' + ano,
    nome: igual ? (fica ? 'Seguir no ' : '') + R[idRec] + ' ' + nas : fica ? 'Cada empresa segue no seu regime' : 'Cada empresa no seu regime',
    destaque: economia ? reais(economia.valor) + ' a menos' : null,
    frase: frase + quemOnde
  };

  // o ano a ano, somado; o "cada uma no seu" é a mesma escolha nos três cenários
  const anos = p0.anos.map((a0, k) => {
    const de = (x, g) => { const v = x.ap.anos[k].valores.find(z => z.id === g); return v ? v.total : null; };
    // o Simples de quem foi excluída: o porquê é dela, não o limite
    const semOpcao = g => lista.filter(x => (x.ap.anos[k].valores.find(z => z.id === g) || {}).porque).map(x => x.nome);
    const valores = regs.map(g => { const fora = semOpcao(g), total = soma(x => de(x, g)); return { id: g, rotulo: R[g], total, ...(total == null && fora.length ? { porque: 'não é opção: ' + (fora.length === n ? 'as empresas foram excluídas' : juntar(fora) + (fora.length === 1 ? ' foi excluída' : ' foram excluídas')) } : {}) }; });
    if (!igual) valores.push({ id: MISTO, rotulo: 'Cada uma no seu', total: soma(x => de(x, x.ap.resposta.regime)) });
    const menor = valores.filter(v => v.total != null).sort((a, b) => a.total - b.total)[0];
    return { ano: a0.ano, base: a0.base, rotulo: a0.rotulo, sub: a0.sub, melhor: menor ? menor.id : null, valores };
  });

  // pra onde vai o imposto: todas em cada regime; com cada uma no seu, um cartão por empresa
  const partesDe = listaDePartes => GRUPOS.map(g => ({ grupo: g, valor: listaDePartes.reduce((t, ps) => t + num((ps.find(p => p.grupo === g) || {}).valor), 0) })).filter(p => p.valor > 0.5);
  const cartaoDe = (x, g) => x.ap.composicao.find(c => c.id === g) || null;
  const composicao = igual
    ? [idRec, ...comTotal.filter(l => l.id !== idRec).map(l => l.id)].filter(g => lista.every(x => cartaoDe(x, g))).map(g => {
      const l = linhas.find(z => z.id === g);
      return { id: g, rotulo: l.rotulo, total: l.total, recomendado: l.recomendado, hoje: l.hoje, partes: partesDe(lista.map(x => cartaoDe(x, g).partes)) };
    })
    : lista.map(x => ({ id: x.ap.resposta.regime, rotulo: x.nome + ' · ' + x.ap.resposta.rotulo, total: x.ap.resposta.total, recomendado: true, hoje: false, partes: partesDe([(cartaoDe(x, x.ap.resposta.regime) || { partes: [] }).partes]) }));
  const legendas = new Map(lista.flatMap(x => x.ap.legenda).map(g => [g.grupo, g]));
  const legenda = GRUPOS.filter(g => legendas.has(g) && composicao.some(c => c.partes.some(p => p.grupo === g))).map(g => legendas.get(g));
  const notaDoLucro = (lista.map(x => x.ap.notaDoLucro).find(Boolean)) || null;

  // os números das empresas, somados
  const numeros = [];
  lista.flatMap(x => x.ap.numeros).filter(z => z.valor != null).forEach(z => {
    const ja = numeros.find(q => q.rotulo === z.rotulo);
    if (ja) ja.valor += num(z.valor); else numeros.push({ icone: z.icone, rotulo: z.rotulo, valor: num(z.valor) });
  });
  numeros.push(atualIgual ? { icone: 'predio', rotulo: 'Regime atual', texto: R[atualIgual] } : { icone: 'predio', rotulo: 'Empresas', texto: String(n) });
  // o limite do Simples, com as empresas dos mesmos sócios somadas (o da que tem o ano mais completo)
  const doGrupo = lista.map(x => x.ap.limite).filter(l => l && l.grupo).sort((a, b) => (b.modo === 'ano') - (a.modo === 'ano') || b.acumulado - a.acumulado)[0] || null;
  const limite = doGrupo ? { ...doGrupo, frase: doGrupo.frase.replace('Somando as outras empresas dos mesmos sócios', 'Somando as empresas dos mesmos sócios') } : null;

  const periodos = [...new Set(lista.map(x => x.ap.periodo))];
  const periodo = periodos.length === 1 ? periodos[0] : null;
  const preliminar = lista.some(x => x.ap.preliminar);
  const notas = [
    preliminar ? 'Estudo preliminar: alguns números ainda estão sendo confirmados com a contabilidade, e o resultado pode mudar.' : null,
    'Cada empresa tem o seu cálculo e o seu regime: aqui os impostos de cada uma estão somados.',
    'Estimativa feita com os números das empresas ' + (periodo ? 'de ' + periodo : 'dos últimos 12 meses') + '. Os anos de 2027 e 2028 seguem as regras da reforma tributária conhecidas hoje.',
    'Não entram na conta: o imposto sobre os lucros distribuídos aos sócios e as receitas financeiras.'
  ].filter(Boolean);

  return {
    titulo: TITULO, empresa: texto(nome).slice(0, 90) || nomeDasEmpresas(lista.map(x => x.nome)), data: dataPorExtenso(h), hoje: h, ano, periodo, preliminar,
    regimeAtual: atualIgual, regimes: regs, resposta, linhas: ordem, naoDa, economia,
    anos, fraseDosAnos: fraseDosAnos(anos, nomeDe) + (naoDa && (anos.find(a => a.ano === ano) || {}).melhor === naoDa.id ? ' Porém, ' + naoDa.porque + '.' : ''),
    composicao, legenda, notaDoLucro, numeros, margem: null, limite, limiteProjetado: lista.some(x => x.ap.limiteProjetado),
    passos: passosDoGrupo(lista), notas, limiteSimples: LIMITE_SIMPLES,
    grupo: {
      n, todas, nas, misto: !igual,
      empresas: lista.map(x => ({ nome: x.nome, receita: num(doAno(x).receita), regimeAtual: x.ap.regimeAtual ? R[x.ap.regimeAtual] : null, recomendado: x.ap.resposta.rotulo,
        fica: x.ap.resposta.fica, total: x.ap.resposta.total, frase: fraseDaEmpresa(x.ap), excluida: !!(x.conta && x.conta.semSimples) }))
    }
  };
}

// a mensagem que vai junto das imagens (a janela deixa mudar antes de copiar)
export function mensagemDoGrupo(a, { cliente = '', quem = '' } = {}) {
  if (!a || !a.grupo) return '';
  const g = a.grupo, e = a.economia, L = [];
  L.push(aberturaDaMensagem(cliente, quem));
  L.push('');
  L.push(`Segue o estudo tributário das ${quantasEmpresas(g.n)} (${a.empresa}), feito com os números ${a.periodo ? 'de ' + a.periodo : 'dos últimos 12 meses'}.`);
  L.push('');
  const entre = a.naoDa ? ', entre os regimes que elas podem adotar,' : ',';
  let r = `Em ${a.ano}${entre} o que custa menos é ` + (g.misto ? 'cada empresa no seu regime: ' + juntar(g.empresas.map(x => `${x.nome} no ${x.recomendado}`)) + '.'
    : (a.resposta.fica ? 'seguir no ' : 'o ') + a.resposta.rotulo + ' ' + g.nas + '.');
  if (e) {
    const contra = comparado(e, g.n, 'de hoje');
    r += e.quaseEmpate ? ` Fica quase empatado com ${contra.com} (${reais(e.valor)} a menos no ano, somando ${g.todas}).`
      : ` São cerca de ${reais(e.valor)} a menos de impostos no ano${e.deHoje ? ', somando ' + g.todas + ',' : ''} do que ${contra.doQue}.`;
  }
  L.push(r);
  if (a.naoDa) L.push(`Com ${g.todas} no ${a.naoDa.rotulo}, sairia ${reais(a.naoDa.diferenca)} mais barato, mas ${a.naoDa.porque}.`);
  // quem foi excluída do Simples (a marca do estudo dela): a mensagem diz, quando o "mas" de cima já não disse
  else {
    const fora = g.empresas.filter(x => x.excluida).map(x => x.nome);
    if (fora.length) L.push(fora.length === g.n ? `As empresas foram excluídas do Simples Nacional: em ${a.ano}, ele não é opção.` : `${juntar(fora)} ${fora.length === 1 ? 'foi excluída' : 'foram excluídas'} do Simples Nacional: em ${a.ano}, ele não é opção pra ela${fora.length === 1 ? '' : 's'}.`);
  }
  const p = a.passos[0];
  if (p && p.quando && /^Até /.test(p.quando)) L.push(`O primeiro passo tem prazo: ${p.titulo.charAt(0).toLowerCase() + p.titulo.slice(1)} ${p.quando.charAt(0).toLowerCase() + p.quando.slice(1)}.`);
  L.push('');
  L.push(`Nas ${IMAGENS_DO_GRUPO.length} imagens: ${juntar(IMAGENS_DO_GRUPO)}.`);
  if (a.preliminar) { L.push(''); L.push('É um estudo preliminar: ainda estamos confirmando alguns números com a contabilidade, e o resultado pode mudar.'); }
  L.push('');
  L.push('Qualquer dúvida, me chama por aqui!');
  return L.join('\n');
}
