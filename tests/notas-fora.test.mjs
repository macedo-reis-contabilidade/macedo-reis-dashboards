// As notas que a empresa emitiu: o catálogo da Domínio e a escrita fiscal (assets/js/notas-fora.js, 28/12/2026): os textos, a
// lista por empresa, os meses do perfil e a etiqueta na tarefa da declaração do mês. Dados inventados. node tests/notas-fora.test.mjs
import { dadosDaNota, ehVenda, quantas, foraPorEmpresa, tituloDeFora, mesesDasNotas, MESES_DAS_NOTAS, ehDaReceitaDasNotas, tarefasDasNotas, provaDoMes, temFalta, textoDoChip,
  textoDaProva, textoNaTransmitida, chipDeFora, notaDaProva, tituloDaProva, linksDaProva, resumoDoGrupo, carregarNotasDoMes, esquecer, VALE_POR } from '../assets/js/notas-fora.js';

let falhas = 0;
const chk = (nome, cond, extra) => { if (!cond) falhas++; console.log((cond ? '  ✓ ' : '  ✗ ') + nome + (!cond && extra !== undefined ? ' → ' + JSON.stringify(extra) : '')); };
const ch = (n, modelo = '65', serie = '001') => '43261111222333000181' + modelo + serie + String(n).padStart(9, '0') + '1' + '12345678' + '0';
const nota = (cliente_id, n, m = {}) => ({ cliente_id, chave: ch(n, m.modelo, m.serie), competencia: m.mes || '2026-11', emissao: m.dia || '2026-11-10', venda: 'venda' in m ? m.venda : true });

console.log('A chave e a quantidade:');
chk('o tipo, a série e o número saem da chave', JSON.stringify(dadosDaNota(ch(1234, '65', '003'))) === JSON.stringify({ tipo: 'NFC-e', serie: 3, numero: 1234 }) && dadosDaNota(ch(1, '55')).tipo === 'NF-e');
chk('a chave com letras no CNPJ também; o que não é chave, nada', dadosDaNota('43261112ABC34501DE3565001000000007112345678' + '90'.slice(1)) !== null && dadosDaNota('123') === null && dadosDaNota(null) === null);
chk('cupom só quando todas são NFC-e', quantas([nota('a', 1)]) === '1 cupom' && quantas([nota('a', 1), nota('a', 2)]) === '2 cupons' && quantas([nota('a', 1), nota('a', 2, { modelo: '55' })]) === '2 notas' && quantas([nota('a', 1, { modelo: '55' })]) === '1 nota');
chk('conta a venda e a que não dá pra saber; a remessa, não', ehVenda({ venda: true }) && ehVenda({ venda: null }) && !ehVenda({ venda: false }) && !ehVenda(null));

console.log('A lista das empresas:');
{
  const notas = [nota('a', 1), nota('a', 2), nota('a', 3, { mes: '2026-10' }), nota('b', 1, { modelo: '55', venda: null }), nota('c', 1, { venda: false })];
  const r = foraPorEmpresa(notas);
  chk('cada empresa com o total e os meses, do mais novo pro mais antigo', r.get('a').total === 3 && r.get('a').texto === '3 cupons fora da escrita' && r.get('a').meses.map(m => m.competencia + ' ' + m.texto).join() === '2026-11 2 cupons,2026-10 1 cupom', [...r]);
  chk('a sem o XML conta, a que só tem remessa não aparece', r.get('b').texto === '1 nota fora da escrita' && !r.has('c'));
  chk('o título diz os meses', tituloDeFora(r.get('a')) === 'A Domínio baixou, e não está na escrita fiscal: 2 cupons de 11/2026, 1 cupom de 10/2026.', tituloDeFora(r.get('a')));
  chk('sem nota, sem nada', foraPorEmpresa(null).size === 0 && foraPorEmpresa([]).size === 0);
}

console.log('O perfil:');
{
  const meses = [{ competencia: '2026-10', notas: 50, lancadas: 50, a_importar: 0, fora: 0, lido_em: '2026-12-28T10:15:00Z' }, { competencia: '2026-11', notas: '103', lancadas: 100, a_importar: 0, fora: 3, lido_em: '2026-12-28T10:15:00Z' },
    ...['2026-09', '2026-08', '2026-07', '2026-06', '2026-05'].map(c => ({ competencia: c, notas: 1, lancadas: 1, a_importar: 0, fora: 0 })), { competencia: 'x' }, null];
  const r = mesesDasNotas(meses, [nota('a', 9, { dia: '2026-11-30' }), nota('a', 5, { dia: '2026-11-02', serie: '002' }), nota('a', 7, { dia: '2026-11-02', venda: false }), { ...nota('a', 1), chave: '<b>x</b>' }]);
  chk('do mais novo pro mais antigo, até ' + MESES_DAS_NOTAS, r.length === MESES_DAS_NOTAS && r[0].competencia === '2026-11' && r[1].competencia === '2026-10', r.map(m => m.competencia));
  chk('a lista pela emissão, a série e o número; a chave que não é chave fica de fora', r[0].lista.map(n => n.numero).join() === '7,5,9' && r[0].vendas.length === 2 && r[0].notas === 103, r[0]);
}

console.log('A etiqueta na tarefa:');
const t = (id, titulo, m = {}) => ({ id, titulo, obrigacao_id: 'o', cliente_id: 'a', status: 'pendente', competencia_fiscal: '11/2026', ...m });
chk('o PGDAS, a EFD, a GIA e o ICMS do regime geral', ['PGDAS', 'EFD FISCAL ICMS/IPI', 'EFD CONTRIBUIÇÕES', 'GIA - DÉBITO PRÓPRIO, ICMS ST E CRÉDITOS', 'ICMS DÉBITO PRÓPRIO - LUCRO PRESUMIDO'].every(x => ehDaReceitaDasNotas(t(1, x))));
chk('as outras não: a DEISS, a SEDIF, a guia, a Reinf, a que não é de obrigação', ['DEISS - TRES COROAS', 'SEDIF/DESTDA - SIMPLES NACIONAL', 'GUIA DE IMPOSTOS - WHATS', 'EFD REINF - MENSAL', 'ICMS - ANTECIPAÇÃO/SUBSTITUIÇÃO TRIBUTÁRIA - SIMPLES NAC.', 'GIAN'].every(x => !ehDaReceitaDasNotas(t(1, x)))
  && !ehDaReceitaDasNotas({ ...t(1, 'PGDAS'), obrigacao_id: null }));
chk('só a aberta, com a empresa e o mês que já acabou, uma vez', tarefasDasNotas([t(1, 'PGDAS'), t(1, 'PGDAS'), t(2, 'PGDAS', { status: 'concluida' }), t(3, 'PGDAS', { cliente_id: null }), t(4, 'PGDAS', { competencia_fiscal: '12/2026' }), t(5, 'PGDAS', { competencia_fiscal: null })], '2026-12-28').map(x => x.id).join() === '1');
{
  const linha = { competencia: '2026-11', notas: 103, lancadas: 100, a_importar: 0, lido_em: '2026-12-28T10:15:00Z' };
  const fora = provaDoMes(linha, [nota('a', 1), nota('a', 2), nota('a', 3, { venda: false })]), uma = provaDoMes(linha, [nota('a', 1, { modelo: '55' })]);
  chk('com nota de fora: o aviso, só com as de venda', temFalta(fora) && textoDoChip(fora) === '2 cupons fora da escrita' && textoDaProva(fora) === 'A Domínio baixou 2 cupons de 11/2026 que não estão na escrita fiscal: sem eles, a receita do mês sai menor.', textoDaProva(fora));
  chk('com uma nota só, no singular', textoDoChip(uma) === '1 nota fora da escrita' && textoDaProva(uma) === 'A Domínio baixou 1 nota de 11/2026 que não está na escrita fiscal: sem ela, a receita do mês sai menor.', textoDaProva(uma));
  chk('a já transmitida: importar e conferir se a declaração muda', chipDeFora(fora) === '2 cupons fora da escrita' && textoNaTransmitida(fora) === 'A Domínio baixou 2 cupons de 11/2026 que não estão na escrita fiscal: importe e confira se a declaração muda com eles.'
    && textoNaTransmitida(uma) === 'A Domínio baixou 1 nota de 11/2026 que não está na escrita fiscal: importe e confira se a declaração muda com ela.', textoNaTransmitida(fora));
  const importar = provaDoMes({ ...linha, notas: 1412, lancadas: 92, a_importar: 1320 });
  chk('o mês a importar: quantas faltam, sem ser aviso', !temFalta(importar) && textoDoChip(importar) === 'Falta importar 1.320 notas' && textoDaProva(importar) === 'Das 1.412 notas que a empresa emitiu em 11/2026 e a Domínio baixou, 1.320 ainda não estão na escrita fiscal: falta a importação do mês.', textoDaProva(importar));
  const tudo = provaDoMes({ ...linha, notas: 100 });
  chk('com tudo na escrita', !temFalta(tudo) && textoDoChip(tudo) === '100 notas na escrita' && textoDaProva(tudo) === 'As 100 notas que a empresa emitiu em 11/2026 e a Domínio baixou estão na escrita fiscal.');
  chk('uma nota só no mês', textoDaProva(provaDoMes({ ...linha, notas: 1 })) === 'A nota que a empresa emitiu em 11/2026 e a Domínio baixou está na escrita fiscal.' && textoDoChip(provaDoMes({ ...linha, notas: 1 })) === '1 nota na escrita');
  chk('as duas coisas juntas', textoDoChip(provaDoMes({ ...linha, a_importar: 40 }, [nota('a', 1)])) === '1 cupom fora da escrita · Falta importar 40 notas');
  chk('sem a leitura do mês, ou sem nota no catálogo, nada', provaDoMes(undefined) === null && provaDoMes({ ...linha, notas: 0 }) === null);
  chk('a nota diz de quando é a leitura e o que não entra na conta', notaDaProva(fora) === 'São as NF-e e as NFC-e, comparadas pela chave na leitura do Domínio de 28/12/2026. A nota de serviço e a que a Domínio não baixou não entram nesta conta.'
    && /mês lançado em resumo/.test(notaDaProva(importar)) && tituloDaProva(fora).startsWith(textoDaProva(fora)), notaDaProva(fora));
  chk('o caminho pro perfil da empresa', linksDaProva(fora, 'a b')[0].href === 'integracao-dominio.html?empresa=a%20b' && linksDaProva(fora, 'a')[0].texto.startsWith('Ver as notas') && linksDaProva(tudo, 'a')[0].texto.startsWith('Ver no Domínio'));
  chk('o grupo: em quantas falta nota, em quantas falta importar e quantas têm tudo', JSON.stringify(resumoDoGrupo([fora, uma, importar, tudo, null])) === JSON.stringify([{ t: '2 com nota fora da escrita', falta: true }, { t: '1 com o mês a importar' }, { t: '1 com as notas na escrita' }]) && resumoDoGrupo([]).length === 0);
  chk('nenhum texto com travessão', ![fora, uma, importar, tudo].some(p => /—/.test(tituloDaProva(p) + textoDoChip(p))));
}

console.log('A leitura:');
{
  let consultas = 0, erro = null;
  const banco = { dominio_catalogo_meses: [{ cliente_id: 'a', competencia: '2026-11', notas: 10, lancadas: 9, a_importar: 0, fora: 1, lido_em: '2026-12-28T10:15:00Z' }], dominio_notas_fora: [{ ...nota('a', 1), saiu_em: null }, { ...nota('a', 2), saiu_em: '2026-12-20' }] };
  const api = tabela => { const f = []; const q = { select() { return q; }, eq(c, v) { f.push(l => l[c] === v); return q; }, in(c, v) { f.push(l => v.includes(l[c])); return q; }, is(c, v) { f.push(l => l[c] === v); return q; }, order() { return q; },
    then(ok, ruim) { consultas++; return Promise.resolve(erro ? { data: null, error: { message: erro } } : { data: banco[tabela].filter(l => f.every(g => g(l))), error: null }).then(ok, ruim); } }; return q; };
  const sb = { from: api, todasLinhas: f => f() };
  const ts = [t(1, 'PGDAS'), t(2, 'PGDAS', { cliente_id: 'b' }), t(3, 'DEISS - TRES COROAS')];
  const m = await carregarNotasDoMes(sb, ts, { hoje: '2026-12-28', agora: 1000 });
  chk('a prova da empresa com leitura; a que já entrou na escrita não conta', m.size === 1 && m.get('1').fora === 1 && m.get('1').notas === 10 && consultas === 2, [...m]);
  await carregarNotasDoMes(sb, ts, { hoje: '2026-12-28', agora: 1000 + VALE_POR - 1 });
  chk('a leitura serve por uns minutos', consultas === 2);
  await carregarNotasDoMes(sb, ts, { hoje: '2026-12-28', agora: 1000 + VALE_POR + 1 });
  chk('depois, lê de novo', consultas === 4);
  esquecer(); erro = 'caiu';
  chk('a leitura que falha: nada na tela, e a próxima tenta de novo', (await carregarNotasDoMes(sb, ts, { hoje: '2026-12-28' })).size === 0);
  erro = null;
  chk('  (de novo)', (await carregarNotasDoMes(sb, ts, { hoje: '2026-12-28' })).size === 1);
  consultas = 0; esquecer(); await carregarNotasDoMes(sb, [t(3, 'DEISS - TRES COROAS')], { hoje: '2026-12-28' });
  chk('sem tarefa que peça, nenhuma leitura', consultas === 0);
}
console.log(falhas ? `\n${falhas} FALHA(S)` : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
