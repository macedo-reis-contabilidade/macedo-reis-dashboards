// Precificação › Carteira: de onde veio cada resposta, de que período, e quem mudou (assets/js/carteira-fontes.js,
// 20/12/2026, pedido do Samuel). Os números por trás das respostas do Domínio (as mesmas contas de precificacao-carteira.js:
// conferidas em 400 empresas sorteadas), as fontes novas (as contas de banco e o extrato na contabilidade, as NFS-e tomadas
// com retenção, o relatório de situação fiscal, as filiais pela raiz do CNPJ, o Fator R que o sistema acompanha, o quadro
// de sócios da Receita), o detalhe e o período de cada resposta, o faturamento anual, e o registro de quem mudou o quê.
// Empresas e números inventados. Rodar com: node tests/carteira-fontes.test.mjs
import { respostasDoSistema, respostasDoDominio, faturamentoDoDominio, faixaDeNotas, rotatividade, regimesDasQuestoes } from '../assets/js/precificacao-carteira.js';
import {
  numerosDoDominio, faturamentoComOrigem, riscoDoDominio, bancosDoDominio, faixaDeLancamentos, retencoesDasNfse, notasDeRetencao, passivoDaReceita,
  filiaisDaEmpresa, estabelecimentosPorRaiz, sociosDoQuadro, sociosPelaReceita, respostasDaCarteira, mesmaResposta, registrarMudanca, fotoDoSistema,
  estadoDaResposta, textoDoEstado, resumoDasFontes, textoDoResumo, manuaisDaRevisao, nomeDeQuem, quandoBR, rotuloDaFonte, MANUAIS, MARCA_SISTEMA,
  DESDE_NFSE, DIAS_DO_RELATORIO
} from '../assets/js/carteira-fontes.js';
import { emissoesDaEmpresa, vendasAvulsas } from '../assets/js/notas-emitidas.js';

let falhas = 0;
const chk = (nome, cond, extra) => { if (!cond) falhas++; console.log((cond ? '  ✓ ' : '  ✗ ') + nome + (!cond && extra !== undefined ? ' → ' + (typeof extra === 'string' ? extra : JSON.stringify(extra)) : '')); };

const HOJE = '2026-11-02';   // o mês de hoje é 11/2026: o passado (10/2026) em fechamento, a janela de 10/2025 a 09/2026
const MES = n => { const t = 2026 * 12 + 10 + n; return Math.floor(t / 12) + '-' + String(t % 12 + 1).padStart(2, '0'); };   // MES(0) = 2026-11

// ------------------------------------------------------------
console.log('Os números do Domínio são os das respostas (as mesmas janelas e regras):');
{
  const DOM = [];
  for (let n = -13; n <= 0; n++) DOM.push({ competencia: MES(n), funcionarios_ativos: n === -1 ? 6 : 5, admissoes: n % 3 === 0 ? 2 : 0, desligamentos: n % 4 === 0 ? 1 : 0,
    afastados: n === -1 ? 1 : 0, pro_labore: n === -1 ? 0 : 2, notas_saida: n >= -1 ? 3 : 160, notas_entrada: 40, lanc_extrato: n >= -1 ? 0 : 120 });
  const num = numerosDoDominio(DOM, HOJE), dm = respostasDoDominio(DOM, HOJE);
  chk('a janela: de 10/2025 a 09/2026, o mês passado à parte', num.de === '2025-10' && num.ate === '2026-09' && num.mesPassado === '2026-10', num);
  chk('as notas emitidas e recebidas: a média e os meses, na mesma faixa da resposta', faixaDeNotas(num.notasSaida.media) === dm.respostas.B1 && num.notasSaida.meses === 12
    && num.notasSaida.de === '2025-10' && num.notasSaida.ate === '2026-09' && faixaDeNotas(num.notasEntrada.media) === dm.respostas.B2, num.notasSaida);
  chk('a folha: o último dia do mês passado', num.folha.mes === '2026-10' && num.folha.ativos === dm.respostas.C1 && num.folha.afastados === dm.respostas.C3);
  chk('a rotatividade: a média e as admissões e os desligamentos', rotatividade(num.mov.media) === dm.respostas.C4 && num.mov.admissoes === 8 && num.mov.desligamentos === 3, num.mov);
  chk('o pró-labore: o maior dos 3 meses e o mês dele', num.proLabore.n === dm.respostas.C6 && num.proLabore.mes === '2026-09' && num.proLabore.de === '2026-08' && num.proLabore.ate === '2026-10', num.proLabore);
  chk('o extrato importado: a média dos meses com lançamento dele', num.extrato.media === 120 && num.extrato.meses === 12 && num.extrato.de === '2025-10');
  chk('sem linhas ou sem hoje: null', numerosDoDominio([], HOJE) === null && numerosDoDominio(DOM, null) === null && faturamentoComOrigem(DOM, '') === null);

  // 400 empresas sorteadas: os números daqui dão sempre as respostas de lá (o null, o zero, o mês que falta, o código em dobro)
  let s = 20261220;
  const rnd = () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; };
  const v = (max, pNull = 0.1, pZero = 0.2) => { const r = rnd(); return r < pNull ? null : r < pNull + pZero ? 0 : Math.floor(rnd() * max); };
  let iguais = 0, total = 0, faturamentoIgual = 0;
  for (let k = 0; k < 400; k++) {
    const linhas = [];
    const comeca = -13 + Math.floor(rnd() * 14);
    for (let n = -13; n <= 0; n++) {
      if (rnd() < 0.06) continue;   // o mês que a ponte não leu
      const antes = n < comeca;
      linhas.push({ competencia: MES(n), funcionarios_ativos: antes ? 0 : v(20), admissoes: antes ? 0 : v(4), desligamentos: antes ? 0 : v(4), afastados: v(3),
        pro_labore: v(4), notas_saida: antes ? 0 : v(900), notas_entrada: antes ? 0 : v(400), receita_bruta: antes ? 0 : v(200000),
        receita_simples: rnd() < 0.5 ? null : antes ? 0 : v(200000) });
      if (rnd() < 0.08) linhas.push({ competencia: MES(n), notas_saida: v(900), funcionarios_ativos: v(20), receita_bruta: v(200000) });   // o mesmo documento em outro código
    }
    const a = respostasDoDominio(linhas, HOJE).respostas, nn = numerosDoDominio(linhas, HOJE);
    const b = {};
    if (nn.notasSaida) b.B1 = faixaDeNotas(nn.notasSaida.media);
    if (nn.notasEntrada) b.B2 = faixaDeNotas(nn.notasEntrada.media);
    if (nn.folha) { b.C1 = nn.folha.ativos; if (nn.folha.afastados != null) b.C3 = nn.folha.afastados; }
    if (nn.mov) b.C4 = rotatividade(nn.mov.media);
    if (nn.proLabore) { b.C5 = nn.proLabore.n > 0 ? 'Sim' : 'Não'; if (nn.proLabore.n > 0) b.C6 = nn.proLabore.n; }
    total++;
    if (JSON.stringify(Object.entries(a).sort()) === JSON.stringify(Object.entries(b).sort())) iguais++;
    const fa = faturamentoDoDominio(linhas, HOJE), fb = faturamentoComOrigem(linhas, HOJE);
    if ((fa === null && fb === null) || (fa && fb && Math.abs(fa.media - fb.media) < 1e-6 && fa.meses === fb.meses && fa.de === fb.de && fa.ate === fb.ate && fb.simples + fb.bruta === fb.meses)) faturamentoIgual++;
  }
  chk('400 empresas sorteadas: as mesmas respostas do Domínio', iguais === total, iguais + ' de ' + total);
  chk('400 empresas sorteadas: o mesmo faturamento médio (e de onde veio cada mês)', faturamentoIgual === total, faturamentoIgual + ' de ' + total);
}
{
  const linhas = [];
  for (let n = -13; n <= 0; n++) linhas.push({ competencia: MES(n), receita_bruta: n < -5 ? 0 : 10000, receita_simples: n === -2 ? 12000 : null });
  const f = faturamentoComOrigem(linhas, HOJE);
  chk('o faturamento: desde o primeiro mês com faturamento, a soma e quantos meses pela apuração do Simples', f.meses === 4 && f.de === '2026-06' && f.ate === '2026-09'
    && f.total === 42000 && f.simples === 1 && f.bruta === 3, f);
  const r = riscoDoDominio(linhas.map(l => ({ ...l, receita_st: l.competencia === '2026-08' ? 3000 : 0, ipi_saidas: null, transporte: l.competencia === '2026-11' ? 900 : 0 })), HOJE);
  chk('as vendas com ICMS-ST nos 12 meses fechados (o mês de hoje fica fora)', r && r.st === 3000 && r.transporte === 0 && r.ipi === 0 && r.de === '2025-10' && r.ate === '2026-09', r);
  chk('sem nada disso no Domínio: null', riscoDoDominio(linhas, HOJE) === null);
}

// ------------------------------------------------------------
console.log('As contas de banco e o extrato (B6, B7):');
{
  chk('as faixas da pergunta B7', faixaDeLancamentos(0) === '0-50' && faixaDeLancamentos(50.4) === '0-50' && faixaDeLancamentos(50.6) === '51-150'
    && faixaDeLancamentos(150) === '51-150' && faixaDeLancamentos(300) === '151-300' && faixaDeLancamentos(301) === '300+');
  const ex = { media: 212, meses: 12, de: '2025-10', ate: '2026-09' };
  const b = bancosDoDominio([{ banco_contas: 2, extrato_contas: 2, dados_ate: '2026-11-01' }, { banco_contas: 1, extrato_contas: 0, dados_ate: '2026-10-31' }], { extrato: ex });
  chk('dois códigos no Domínio: o maior, e a foto mais recente', b.contas === 2 && b.extrato === 2 && b.foto === '2026-11-01');
  chk('todas as contas com o extrato importado: a faixa dos lançamentos por mês', b.b7 && b.b7.faixa === '151-300' && b.b7.meses === 12);
  chk('uma conta lançada à mão: sem a faixa', bancosDoDominio([{ banco_contas: 3, extrato_contas: 2 }], { extrato: ex }).b7 === null);
  chk('menos de 3 meses de extrato: sem a faixa', bancosDoDominio([{ banco_contas: 1, extrato_contas: 1 }], { extrato: { ...ex, meses: 2 } }).b7 === null);
  chk('sem a foto do andamento: null (nunca zero)', bancosDoDominio([], null) === null && bancosDoDominio(null) === null && bancosDoDominio([{ banco_contas: null, extrato_contas: null }]) === null);
}

// ------------------------------------------------------------
console.log('As NFS-e tomadas com retenção (C7):');
{
  const notas = [
    { competencia: '2026-03', prestador: '1' }, { competencia: '2026-03', prestador: '1' }, { competencia: '2026-03', prestador: '2' },
    { competencia: '2026-07', prestador: '1' }, { competencia: '2026-11', prestador: '9' }, { competencia: '2025-12', prestador: '8' }, { competencia: '2026-05', prestador: null }];
  const r = retencoesDasNfse({ lida: true, notas }, HOJE);
  chk('os meses fechados desde 01/2026 (o de hoje e os de antes da ponte, fora): 3 prestadores-mês em 10 meses', r.de === DESDE_NFSE && r.ate === '2026-10' && r.meses === 10
    && Math.abs(r.media - 0.3) < 1e-9 && r.n === 0 && r.comRetencao === 2 && r.prestadores === 2, r);
  const r2 = retencoesDasNfse({ lida: true, notas: [] }, '2027-06-10');
  chk('um ano depois: os 12 meses até o mês passado, e sem nenhuma, zero (a ponte leu)', r2.de === '2026-06' && r2.ate === '2027-05' && r2.meses === 12 && r2.n === 0 && r2.comRetencao === 0);
  chk('sem a leitura da ponte: null (nunca zero)', retencoesDasNfse({ lida: false, notas }, HOJE) === null && retencoesDasNfse(null, HOJE) === null);
  chk('em janeiro de 2026 ainda não há mês fechado: null', retencoesDasNfse({ lida: true, notas }, '2026-01-15') === null);
  const lidas = notasDeRetencao([{ data_competencia: '2026-03-01', data_emissao: '2026-04-02', emit_doc: '11.222.333/0001-81' }, { data_competencia: null, data_emissao: '2026-05-10', emit_doc: null }, null]);
  chk('as notas da leitura: a competência da DPS (sem ela, a emissão) e o prestador só com os dígitos', lidas.length === 2 && lidas[0].competencia === '2026-03'
    && lidas[0].prestador === '11222333000181' && lidas[1].competencia === '2026-05' && lidas[1].prestador === null);
}

// ------------------------------------------------------------
console.log('O relatório de situação fiscal (D11):');
{
  const pend = [{ orgao: 'Receita', titulo: 'PARCELAMENTO (PARCSN/PARCMEI)' }, { orgao: 'Receita', titulo: 'RECEITA DÉBITO (SIEF)' }, { orgao: 'PGFN', titulo: 'PGFN PARCELAMENTO (SISPAR)' }];
  const p = passivoDaReceita({ pendencias: pend, situacao_fiscal_em: '2026-10-20' }, HOJE);
  chk('com pendência: quantas, os órgãos e os parcelamentos', p.tem && p.n === 3 && p.orgaos.join() === 'Receita,PGFN' && p.parcelamentos.join() === 'PARCSN/PARCMEI,SISPAR' && p.dia === '2026-10-20', p);
  const sem = passivoDaReceita({ pendencias: [], situacao_fiscal_em: '2026-10-05' }, HOJE);
  chk('sem pendência: "não tem"', sem.tem === false && sem.n === 0);
  chk('o relatório de mais de ' + DIAS_DO_RELATORIO + ' dias: velho', passivoDaReceita({ pendencias: [], situacao_fiscal_em: '2026-09-15' }, HOJE).velho === true
    && passivoDaReceita({ pendencias: [], situacao_fiscal_em: '2026-09-18' }, HOJE).velho !== true);
  chk('sem o relatório (a pendência nula: não consultada): null', passivoDaReceita({ pendencias: null, situacao_fiscal_em: '2026-10-05' }, HOJE) === null
    && passivoDaReceita(null, HOJE) === null && passivoDaReceita({ pendencias: [], situacao_fiscal_em: null }, HOJE) === null);
}

// ------------------------------------------------------------
console.log('As filiais pela raiz do CNPJ (A8, A9):');
{
  const MATRIZ = { id: 'm', documento: '12.345.678/0001-90', status: 'ativo', cidade: 'Três Coroas', uf: 'RS' };
  const cad = [MATRIZ,
    { id: 'f2', documento: '12345678000270', status: 'ativo', cidade: 'TRES COROAS', uf: 'rs' },        // a mesma cidade (sem acento, minúscula), fora da carteira
    { id: 'f3', documento: '12345678000350', status: 'ativo', cidade: 'Igrejinha', uf: 'RS' },          // na carteira, com boleto próprio
    { id: 'f4', documento: '12345678000430', status: 'inativo', cidade: 'Taquara', uf: 'RS' },          // inativa
    { id: 'f5', documento: '12345678000510', status: 'em_transicao', cidade: 'Parobé', uf: 'RS' },      // no cadastro, fora do Domínio
    { id: 'o', documento: '99345678000190', status: 'ativo', cidade: 'Três Coroas', uf: 'RS' }];        // outra raiz
  const dom = [{ documento: '12345678000190', ativa: true }, { documento: '12345678000270', ativa: true }, { documento: '12345678000350', ativa: true },
    { documento: '12345678000430', ativa: false }, { documento: '12345678000600', ativa: true }, { documento: '12345678000600', ativa: false }];
  const porRaiz = estabelecimentosPorRaiz(cad, dom, new Set(['m', 'f3']));
  const est = porRaiz.get('12345678');
  chk('o cadastro e o Domínio juntos pela raiz, a do Domínio só com o que ele sabe', est.length === 6 && est.find(e => e.documento === '12345678000600').noCadastro === false
    && est.find(e => e.documento === '12345678000600').dominioAtiva === true && porRaiz.get('99345678').length === 1);
  const f = filiaisDaEmpresa(MATRIZ, est);
  chk('conta só a ativa no cadastro e no Domínio fora da carteira; a mesma cidade', f.A8 === 1 && f.A9 === 'Não' && f.contadas[0].documento === '12345678000270', f);
  chk('a da carteira à parte, a inativa fora, e a que só um dos dois conhece a conferir', f.separadas.length === 1 && f.inativas.length === 1
    && f.aConferir.map(e => e.documento).sort().join() === '12345678000510,12345678000600');
  const fora = filiaisDaEmpresa(MATRIZ, est.map(e => (e.documento === '12345678000270' ? { ...e, cidade: 'Gramado' } : e)));
  chk('a filial em outra cidade: A9 = Sim', fora.A8 === 1 && fora.A9 === 'Sim');
  const so = filiaisDaEmpresa(MATRIZ, [{ documento: '12345678000190', noCadastro: true, status: 'ativo' }]);
  chk('sem outro estabelecimento: A8 = 0 e "Não se aplica"', so.A8 === 0 && so.A9 === 'Não se aplica');
  const duvida = filiaisDaEmpresa(MATRIZ, est.filter(e => ['12345678000190', '12345678000510'].includes(e.documento)));
  chk('só a conferir: sem resposta (nunca zero)', duvida.A8 === null && duvida.A9 === null && duvida.aConferir.length === 1);
  chk('pessoa física, ou sem a leitura: null', filiaisDaEmpresa({ documento: '123.456.789-09' }, est) === null && filiaisDaEmpresa(MATRIZ, null) === null);
}

// ------------------------------------------------------------
console.log('O quadro de sócios da Receita (A5):');
{
  const q = [{ nome: 'A', qualificacao: 'Sócio-Administrador' }, { nome: 'B', qualificacao: 'Administrador' }, { nome: 'C', qualificacao: 'SÓCIO' },
    { nome: 'D', qualificacao: 'Titular Pessoa Física Residente ou Domiciliado no Brasil' }, { nome: 'E', qualificacao: null }];
  chk('quem é sócio ou titular conta; o administrador que não é sócio, não', sociosDoQuadro(q) === 3);
  const r = sociosPelaReceita(q, '2026-12-20');
  chk('a resposta com o dia da consulta', r.valor === 3 && /3 sócios no quadro de sócios da Receita/.test(r.detalhe) && /20\/12\/2026/.test(r.detalhe), r);
  chk('sem sócio no quadro: nada', sociosPelaReceita([{ nome: 'B', qualificacao: 'Administrador' }]) === null && sociosPelaReceita(null) === null);
}

// ------------------------------------------------------------
console.log('A Carteira com as fontes novas:');
const REG = regimesDasQuestoes([{ questao_id: 'D1', regimes: ['Lucro Presumido', 'Lucro Real'] }, { questao_id: 'D14', regimes: ['Simples Nacional'] }]);
const DOM_LP = [];
for (let n = -13; n <= 0; n++) DOM_LP.push({ competencia: MES(n), notas_saida: 200, notas_entrada: 90, funcionarios_ativos: 4, admissoes: 0, desligamentos: 0, afastados: 0,
  pro_labore: 2, lanc_extrato: 140, receita_bruta: 100000, receita_simples: null, receita_st: 0, transporte: n === -5 ? 50000 : 0 });
const LP = { id: 'lp', nome_principal: 'COMERCIO INVENTADO LTDA', documento: '12345678000190', tipo_pessoa: 'PJ', regime_tributario: 'Lucro Presumido',
  natureza_juridica: '206-2 - Sociedade Empresária Limitada', cnae_principal: '4744-0/01', cidade: 'Três Coroas', uf: 'RS', data_abertura: '2015-03-01' };
const dadosLP = {
  cliente: LP, socios: 0, obrigacoes: ['EFD FISCAL', 'PARCELAMENTO - SIMPLES NACIONAL'], carteira: { sistemas: 'Bling' }, dominio: DOM_LP,
  andamento: [{ banco_contas: 2, extrato_contas: 2, dados_ate: '2026-11-01' }],
  nfse: { lida: true, notas: [{ competencia: '2026-02', prestador: '1' }, { competencia: '2026-02', prestador: '2' }, { competencia: '2026-09', prestador: '1' }] },
  situacao: { pendencias: [{ orgao: 'Receita', titulo: 'PARCELAMENTO (PARCSN/PARCMEI)' }], situacao_fiscal_em: '2026-10-20' },
  estabelecimentos: [{ documento: '12345678000190', noCadastro: true, status: 'ativo', cidade: 'Três Coroas', uf: 'RS', naCarteira: true, dominioAtiva: true },
    { documento: '12345678000270', noCadastro: true, status: 'ativo', cidade: 'Taquara', uf: 'RS', naCarteira: false, dominioAtiva: true }]
};
const lp = respostasDaCarteira(dadosLP, { regimesDaQuestao: REG, hoje: HOJE });
chk('as de sempre seguem (as de respostasDoSistema)', lp.respostas.B1 === '151-300' && lp.origem.B1 === 'dominio' && lp.respostas.D1 === 'Sim' && lp.origem.D1 === 'obrigacoes');
chk('B6: as contas de banco da contabilidade, com o dia da foto', lp.respostas.B6 === 2 && lp.origem.B6 === 'dominio'
  && lp.detalhe.B6 === '2 contas de banco com lançamento na contabilidade nos 12 meses até 01/11/2026 (duas contas no mesmo banco contam como duas)', lp.detalhe.B6);
chk('B7: a faixa pelo extrato importado, com o período', lp.respostas.B7 === '51-150' && /a média de 140 lançamentos do extrato importado por mês, de 10\/2025 a 09\/2026/.test(lp.detalhe.B7), lp.detalhe.B7);
chk('C7: os prestadores com retenção nas NFS-e, com o período', lp.respostas.C7 === 0 && lp.origem.C7 === 'nfse' && /2 prestadores com retenção .* de 01\/2026 a 10\/2026, com retenção em 2 de 10 meses: a média de 0,3 por mês/.test(lp.detalhe.C7), lp.detalhe.C7);
chk('D11: o relatório de situação fiscal, com o dia', lp.respostas.D11 === 'Sim' && lp.origem.D11 === 'situacao' && /20\/10\/2026 tem 1 pendência \(Receita\)/.test(lp.detalhe.D11), lp.detalhe.D11);
chk('D12: o parcelamento vinculado e o que o relatório mostra', lp.respostas.D12 === 1 && /PARCSN\/PARCMEI/.test(lp.detalhe.D12), lp.detalhe.D12);
chk('A8 e A9: a filial em outra cidade, fora da carteira', lp.respostas.A8 === 1 && lp.respostas.A9 === 'Sim' && lp.origem.A8 === 'filiais' && /Taquara\/RS/.test(lp.detalhe.A8));
chk('A5: o cadastro sem os sócios vira nota (a sociedade)', lp.nota.A5 === 'O cadastro está sem os sócios.' && !('A5' in lp.respostas));
chk('D13: o transporte no Domínio vira nota, com o % do faturamento', /R\$ 50\.000,00 de receita de transporte \(4% do faturamento\)/.test(lp.nota.D13) && !('D13' in lp.respostas), lp.nota.D13);
chk('B1: a média, o período e os meses', /a média de 200 notas emitidas por mês, de 10\/2025 a 09\/2026 \(12 meses\), na faixa 151-300/.test(lp.detalhe.B1), lp.detalhe.B1);
chk('C1: o último dia do mês passado', lp.detalhe.C1 === '4 funcionários ativos no último dia de 10/2026', lp.detalhe.C1);
chk('C5 e C6: o pró-labore', /calculado em 10\/2026 para 2 sócios/.test(lp.detalhe.C5) && /2 sócios com o pró-labore/.test(lp.detalhe.C6));
chk('A2M sem o PGDAS: o faturamento do Domínio, com o período e a soma', lp.origem.A2M === 'dominio' && lp.respostas.A2M === 100000
  && /a média de 12 meses de faturamento no Domínio, de 10\/2025 a 09\/2026 \(a receita bruta pelos acumuladores de faturamento; R\$ 1\.200\.000,00 no período\)/.test(lp.detalhe.A2M), lp.detalhe.A2M);
chk('o anual: a soma dos 12 meses fechados no Domínio', lp.anual === 'É a soma dos 12 meses fechados de 10/2025 a 09/2026 no Domínio.', lp.anual);
chk('o B8 diz de onde: o campo Sistemas da carteira', lp.detalhe.B8 === 'o campo Sistemas da carteira ("Bling")', lp.detalhe.B8);
chk('o que a etiqueta já diz não ganha linha (o nome, o CNPJ, a cidade, o regime)', !lp.detalhe.A1 && !lp.detalhe.A1B && !lp.detalhe.A6 && !lp.detalhe.A10);
{
  // a regularização aberta: o D11 fica com ela, e a linha diz o que o relatório mostra
  const r = respostasDaCarteira({ ...dadosLP, regularizacoes: ['levantamento'] }, { regimesDaQuestao: REG, hoje: HOJE });
  chk('com a regularização aberta, o D11 é dela, com o relatório junto', r.respostas.D11 === 'Sim' && r.origem.D11 === 'regularizacoes' && /1 regularização aberta.*1 pendência/.test(r.detalhe.D11), r.detalhe.D11);
  const v = respostasDaCarteira({ ...dadosLP, situacao: { pendencias: [], situacao_fiscal_em: '2026-08-01' } }, { regimesDaQuestao: REG, hoje: HOJE });
  chk('o relatório velho: sem resposta, com a nota', !('D11' in v.respostas) && /01\/08\/2026: velho demais/.test(v.nota.D11), v.nota.D11);
  const s = respostasDaCarteira({ ...dadosLP, situacao: { pendencias: [], situacao_fiscal_em: '2026-10-20' }, regularizacoes: ['concluido'] }, { regimesDaQuestao: REG, hoje: HOJE });
  chk('sem pendência e sem regularização aberta: "Não", pelo relatório', s.respostas.D11 === 'Não' && s.origem.D11 === 'situacao' && /não tem pendência na Receita nem na PGFN/.test(s.detalhe.D11));
  const m = respostasDaCarteira({ ...dadosLP, andamento: [{ banco_contas: 3, extrato_contas: 1 }] }, { regimesDaQuestao: REG, hoje: HOJE });
  chk('uma conta lançada à mão: o B6 fica, o B7 vira nota', m.respostas.B6 === 3 && !('B7' in m.respostas) && /1 conta importa o extrato e 2 são lançadas à mão/.test(m.nota.B7), m.nota.B7);
  const z = respostasDaCarteira({ ...dadosLP, andamento: [{ banco_contas: 0, extrato_contas: 0 }] }, { regimesDaQuestao: REG, hoje: HOJE });
  chk('sem conta de banco na contabilidade: sem B6, com a nota', !('B6' in z.respostas) && /não dá pra saber quantos bancos/.test(z.nota.B6));
  const n = respostasDaCarteira({ ...dadosLP, andamento: null, nfse: { lida: false, notas: [] }, situacao: null, estabelecimentos: null }, { regimesDaQuestao: REG, hoje: HOJE });
  chk('sem as leituras novas: nenhuma resposta nova (nunca zero)', !('B6' in n.respostas) && !('C7' in n.respostas) && !('A8' in n.respostas) && !('D11' in n.respostas));
}
{
  // o Simples: o PGDAS, o Fator R pelo Domínio, as vendas com ST
  const SN = { ...LP, id: 'sn', regime_tributario: 'Simples Nacional', cnae_principal: '4744-0/01', data_abertura: '2026-05-10' };
  const dom = DOM_LP.map(l => ({ ...l, receita_simples: 80000, receita_anexo_5: l.competencia === '2026-07' ? 5000 : 0, receita_st: 8000, transporte: 0 }));
  const r = respostasDaCarteira({ cliente: SN, socios: 2, obrigacoes: [], carteira: {}, dominio: dom, receita: { competencia: '2026-09', receita_mes: 90000, receita_12_meses: 960000 } },
    { regimesDaQuestao: REG, hoje: HOJE });
  chk('A11B: o Fator R pela receita no Anexo V do Domínio', r.respostas.A11B === 'Sim' && r.origem.A11B === 'fatorR' && /tela Fator R: receita no Anexo V no Domínio/.test(r.detalhe.A11B), r.detalhe.A11B);
  chk('A5: os sócios do cadastro', r.respostas.A5 === 2 && r.detalhe.A5 === '2 sócios no cadastro da empresa' && !r.nota.A5);
  chk('D13: as vendas com ICMS-ST na apuração do Simples (só informa)', /R\$ 96\.000,00 de vendas com ICMS-ST na apuração do Simples \(10% do faturamento\)/.test(r.nota.D13), r.nota.D13);
  chk('a empresa aberta há 4 meses: o faturamento médio do Domínio', r.origem.A2M === 'dominio');
  const velha = { ...SN, data_abertura: '2012-01-01' };
  const p = respostasDaCarteira({ cliente: velha, socios: 2, obrigacoes: [], carteira: {}, dominio: dom, receita: { competencia: '2026-09', receita_mes: 90000, receita_12_meses: 960000 } },
    { regimesDaQuestao: REG, hoje: HOJE });
  chk('A2M pelo PGDAS: o RBT12 com os 12 meses fechados (e o que o Domínio dá)', p.origem.A2M === 'receita' && p.respostas.A2M === 80000
    && /o RBT12 da declaração do PGDAS de 09\/2026: R\$ 960\.000,00 nos 12 meses fechados de 09\/2025 a 08\/2026, ÷ 12\. O Domínio, de 10\/2025 a 09\/2026, dá R\$ 80\.000,00 por mês/.test(p.detalhe.A2M), p.detalhe.A2M);
  chk('o anual pelo PGDAS: os 12 meses antes do período de apuração', p.anual === 'É o RBT12 do PGDAS de 09/2026: os 12 meses fechados de 09/2025 a 08/2026.', p.anual);
  const nova = respostasDaCarteira({ cliente: { ...SN, data_abertura: '2026-05-10' }, socios: 2, obrigacoes: [], carteira: {}, receita: { competencia: '2026-09', receita_mes: 90000, receita_12_meses: 360000 } },
    { regimesDaQuestao: REG, hoje: HOJE });
  chk('a empresa nova sem o Domínio: o RBT12 ÷ os meses desde a abertura, dito', nova.origem.A2M === 'receita' && nova.respostas.A2M === 90000
    && /÷ os 4 meses desde a abertura da empresa/.test(nova.detalhe.A2M) && /levado a 12 meses: a empresa tem 4 meses antes de 09\/2026/.test(nova.anual), nova);
  const semFator = respostasDaCarteira({ cliente: SN, socios: 2, obrigacoes: [], carteira: {}, dominio: DOM_LP }, { regimesDaQuestao: REG, hoje: HOJE });
  chk('sem o CNAE e sem o Anexo V: o A11B fica sem resposta', !('A11B' in semFator.respostas));
  const ti = respostasDaCarteira({ cliente: { ...SN, cnae_principal: '6201-5/01' }, socios: 2, obrigacoes: [], carteira: {}, dominio: DOM_LP }, { regimesDaQuestao: REG, hoje: HOJE });
  chk('o CNAE principal do fator r basta', ti.respostas.A11B === 'Sim' && /CNAE principal do fator r \(tecnologia da informação\)/.test(ti.detalhe.A11B));
  const pres = respostasDaCarteira({ cliente: { ...LP, cnae_principal: '6201-5/01' }, socios: 2, obrigacoes: [], carteira: {}, dominio: DOM_LP }, { regimesDaQuestao: REG, hoje: HOJE });
  chk('fora do Simples, o Fator R não entra', !('A11B' in pres.respostas));
  const reforma = respostasDaCarteira({ cliente: SN, socios: 2, obrigacoes: [], carteira: {}, reforma: { receita_mensal: 30000, rbt12: 0, decisao: 'por_fora' } }, { regimesDaQuestao: REG, hoje: HOJE });
  chk('a Reforma: o período não fica guardado, e a decisão', reforma.origem.A2M === 'reforma' && /o período da simulação não fica guardado/.test(reforma.anual)
    && reforma.detalhe.D10 === 'a decisão na campanha da Reforma: o IBS e a CBS por fora', reforma);
}
console.log('Quem emite as notas (B3), pela fila dos faturáveis (22/12/2026):');
{
  // em 02/11/2026, só outubro está fechado: a fila nasceu em 22/09
  const item = (dia, descricao, saiu = dia) => ({ id: dia + descricao, descricao, status: 'lancado', executado_em: dia, criado_em: dia + 'T15:00:00Z', atualizado_em: saiu + 'T20:00:00Z' });
  const fila = [item('2026-10-05', '2 EMISSÕES DE NOTAS FISCAIS'), item('2026-10-20', 'EMISSÃO DE NOTA FISCAL'), item('2026-10-28', '3 EMISSÕES DE NOTAS FISCAIS')];
  const venda = dia => ({ natureza: 'RECEITA', status: 'ACQUITTED', total: 80, fornecedor_cliente_nome: 'COMERCIO INVENTADO LTDA', data_criacao: dia + 'T16:00:00Z', categorias: [{ nome: 'SERVIÇOS EXTRAS' }] });
  const com = (saidas, vendas, itens = fila) => emissoesDaEmpresa(itens, { saidas: { '2026-10': saidas }, vendas: vendas && vendasAvulsas(vendas), hoje: HOJE });
  const semObr = { ...dadosLP, precoDaNota: 40 }, r = (d, e) => respostasDaCarteira({ ...d, emissoes: e }, { regimesDaQuestao: REG, hoje: HOJE });
  const a = r(semObr, com(6, []));
  chk('o escritório emite todas e não cobra à parte: a resposta, com a prova e o que daria', a.respostas.B3 === 'O escritório contábil' && a.origem.B3 === 'emissoes'
    && a.detalhe.B3 === 'o escritório emitiu todas as 6 notas de saída da empresa em 10/2026, sem cobrar à parte no Conta Azul. A R$ 40,00 cada, o que as outras pagam, seriam R$ 240,00 por mês', a.detalhe.B3);
  chk('o detalhe não termina em ponto: a tela põe o dela', !/\.$/.test(a.detalhe.B3) && !a.nota.B3);
  const b = r(semObr, com(900, []));
  chk('6 no meio de 900: quem emite é a empresa', b.respostas.B3 === 'Nossa empresa' && b.origem.B3 === 'emissoes' && /^a empresa emite as próprias notas: o escritório emitiu 6 das 900 notas/.test(b.detalhe.B3), b.detalhe.B3);
  const p = r(semObr, com(6, [venda('2026-10-05'), venda('2026-10-20'), venda('2026-10-28')]));
  chk('já cobradas à parte: a resposta não muda (a empresa pagaria duas vezes), e o detalhe diz', p.respostas.B3 === 'Nossa empresa' && p.origem.B3 === 'obrigacoes'
    && /O escritório emitiu todas as 6 notas .* e cobra à parte \(R\$ 240,00 de vendas avulsas/.test(p.detalhe.B3) && !/\.$/.test(p.detalhe.B3), p.detalhe.B3);
  const semNada = { ...semObr, obrigacoes: [] }, pn = r(semNada, com(6, [venda('2026-10-05'), venda('2026-10-20'), venda('2026-10-28')]));
  chk('sem obrigação vinculada, vira nota na pergunta em branco', !('B3' in pn.respostas) && /^O escritório emitiu todas as 6 notas/.test(pn.nota.B3) && !pn.detalhe.B3, pn.nota.B3);
  const naoSei = r(semNada, com(6, null));
  chk('sem achar a empresa no Conta Azul: nada se diz da cobrança', !('B3' in naoSei.respostas) && /Não achei a empresa no Conta Azul/.test(naoSei.nota.B3), naoSei.nota.B3);
  // com a obrigação de emitir nota vinculada
  const obr = { ...semObr, obrigacoes: [...dadosLP.obrigacoes, 'NFS-E EMITIDAS'] }, base = r(obr, null);
  chk('a obrigação vinculada já respondia "O escritório contábil"', base.respostas.B3 === 'O escritório contábil' && base.origem.B3 === 'obrigacoes', [base.respostas.B3, base.origem.B3]);
  const dela = r(obr, com(900, []));
  chk('com a obrigação, mas quase todas são da empresa: a resposta fica, com o aviso no detalhe', dela.origem.B3 === 'obrigacoes' && dela.respostas.B3 === 'O escritório contábil'
    && dela.detalhe.B3.startsWith(base.detalhe.B3 ? base.detalhe.B3 + '. Há obrigação' : 'Há obrigação') && /Confira$/.test(dela.detalhe.B3) && !dela.nota.B3, dela.detalhe.B3);
  chk('sem nenhuma nota emitida: tudo como era', JSON.stringify(r(semObr, null)) === JSON.stringify(respostasDaCarteira(dadosLP, { regimesDaQuestao: REG, hoje: HOJE })) && r(semObr, com(900, [], [])).origem.B3 === 'obrigacoes');
  chk('a etiqueta da fonte', rotuloDaFonte('emissoes') === 'notas que emitimos');
  const mei = r({ ...semObr, cliente: { ...LP, id: 'mei', regime_tributario: 'MEI' } }, com(6, []));
  chk('no MEI, a aba é outra: sem a resposta', mei.origem.B3 !== 'emissoes' && !mei.nota.B3);
}
{
  const MEI = { ...LP, id: 'mei', regime_tributario: 'MEI', natureza_juridica: '213-5 - Empresário (Individual)' };
  const r = respostasDaCarteira({ ...dadosLP, cliente: MEI }, { regimesDaQuestao: REG, hoje: HOJE });
  chk('o MEI: nenhuma das fontes novas (a aba MEI tem outras perguntas)', !('B6' in r.respostas) && !('C7' in r.respostas) && !('A8' in r.respostas) && !r.nota.A5);
  const base = respostasDoSistema({ ...dadosLP, cliente: MEI }, { regimesDaQuestao: REG, hoje: HOJE });
  chk('o MEI: as respostas de sempre, iguais', JSON.stringify(base.respostas) === JSON.stringify(r.respostas));
}

// ------------------------------------------------------------
console.log('Quem mudou o quê:');
chk('a mesma resposta: o número igual em centavos, senão o texto', mesmaResposta('25000', 25000) && mesmaResposta('25000.00', 25000) && mesmaResposta('25000,5', 25000.5)
  && mesmaResposta('Sim', 'Sim') && !mesmaResposta('Sim', 'Não') && !mesmaResposta('', 0) && mesmaResposta(null, '') && !mesmaResposta('3', '3.01'));
{
  const r = { B6: 4 };
  registrarMudanca(r, 'B6', { sistema: 3, email: 'financeiro@macedoereis.com.br', agora: '2026-12-20T23:10:00Z' });
  chk('mudou a do sistema: quem, quando e o que o sistema dizia', r[MANUAIS].B6.por === 'financeiro@macedoereis.com.br' && r[MANUAIS].B6.em === '2026-12-20T23:10:00Z' && r[MANUAIS].B6.sistema === 3);
  r.B6 = '3';
  registrarMudanca(r, 'B6', { sistema: 3, email: 'financeiro@macedoereis.com.br' });
  chk('voltou à do sistema: sai do registro (e o registro vazio some)', !(MANUAIS in r));
  r.E2 = 'Regular';
  registrarMudanca(r, 'E2', { sistema: null, email: 'diego@macedoereis.com.br', agora: '2026-12-20T12:00:00Z' });
  chk('a pergunta que o sistema não responde: quem respondeu, sem o "sistema dizia"', r[MANUAIS].E2.por === 'diego@macedoereis.com.br' && !('sistema' in r[MANUAIS].E2));
  r.E2 = '';
  registrarMudanca(r, 'E2', { sistema: null, email: 'diego@macedoereis.com.br' });
  chk('apagada a que o sistema não tinha: sai do registro', !(MANUAIS in r));
  r.C1 = '';
  registrarMudanca(r, 'C1', { sistema: 6, email: 'contabil@macedoereis.com.br' });
  chk('apagada a que o sistema tinha: fica no registro', r[MANUAIS].C1.sistema === 6 && r[MANUAIS].C1.por === 'contabil@macedoereis.com.br');
  chk('sem pergunta ou sem respostas: nada muda', registrarMudanca(null, 'B6', {}) === null && Object.keys(registrarMudanca({ x: 1 }, '', {})).join() === 'x');
}
{
  const pre = { respostas: { B6: 2, C1: 6, D11: 'Sim', A2M: 80000, B1: '151-300' }, origem: { B6: 'dominio', C1: 'dominio', D11: 'situacao', A2M: 'receita', B1: 'dominio' },
    detalhe: { B6: '2 contas de banco', C1: '6 funcionários ativos no último dia de 10/2026', D11: 'o relatório de 20/10/2026 tem 1 pendência' }, nota: { A5: 'O cadastro está sem os sócios.' } };
  const foto = fotoDoSistema({ respostas: { ...pre.respostas, C1: 5, X: '', Y: null } }, '2026-11-02T10:00:00');
  chk('a foto do sistema no dia em que a revisão nasce (sem o vazio)', foto.em === '2026-11-02' && foto.r.C1 === 5 && !('X' in foto.r) && !('Y' in foto.r));
  const respostas = { B6: 2, C1: 5, D11: 'Não', A2M: 70000, B1: '51-150', [MARCA_SISTEMA]: foto,
    [MANUAIS]: { D11: { por: 'financeiro@macedoereis.com.br', em: '2026-12-20T23:10:00Z', sistema: 'Sim' } } };
  const e = id => estadoDaResposta(id, respostas, pre);
  chk('a do sistema, como está', e('B6').tipo === 'sistema' && e('B6').fonte === 'dominio' && e('B6').detalhe === '2 contas de banco');
  chk('mudada à mão: quem e quando, e o que o sistema diz agora', e('D11').tipo === 'manual' && e('D11').sistema === 'Sim' && e('D11').valor === 'Não');
  chk('o sistema mudou depois de a revisão nascer (o C1 era 5, agora é 6)', e('C1').tipo === 'mudou' && e('C1').sistema === 6 && e('C1').quando === '2026-11-02');
  chk('outra resposta, sem saber quem: de antes do registro', e('A2M').tipo === 'diferente' && e('A2M').sistema === 80000 && e('A2M').valor === 70000);
  chk('a pergunta que o sistema não respondeu e tem o que dizer: a nota', e('A5').tipo === 'nota');
  chk('o resto: nada', e('E2').tipo === 'nenhum');
  chk('a revisão sem a resposta que o sistema tem: diferente, com o valor vazio', estadoDaResposta('B6', { B6: '' }, pre).tipo === 'diferente' && estadoDaResposta('B6', { B6: '' }, pre).valor === null);

  // formatar: o valor como a pergunta mostra (o dinheiro, só no que é dinheiro)
  const fmt = id => v => (id === 'A2M' ? 'R$ ' + Number(v).toLocaleString('pt-BR') : String(v));
  const t = id => textoDoEstado(e(id), fmt(id), { autor: 'diego@macedoereis.com.br', em: '2026-11-14T10:00:00Z' });
  chk('a do sistema: a etiqueta é a fonte (como sempre) e a linha, de onde veio', t('B6').chip === 'Domínio' && t('B6').classe === 'sis' && t('B6').linha === 'De onde veio: 2 contas de banco.' && !t('B6').botao);
  chk('a do sistema sem detalhe: sem linha', textoDoEstado(estadoDaResposta('B1', respostas, { ...pre, respostas: { ...pre.respostas, B1: '51-150' } })).linha === '');
  chk('mudada à mão: "✎ Samuel", a linha com o que o sistema diz e o Voltar ao do sistema', t('D11').chip === '✎ Samuel' && t('D11').classe === 'mao'
    && /^Mudada à mão por Samuel em 20\/12\/2026,? 20:10\. O sistema diz Sim\. Receita \(situação fiscal\): o relatório de 20\/10\/2026 tem 1 pendência\.$/.test(t('D11').linha)
    && t('D11').botao === 'Voltar ao do sistema', t('D11'));
  chk('o sistema mudou: a etiqueta e o Trocar pelo de agora', t('C1').chip === 'o sistema mudou' && t('C1').classe === 'outro'
    && t('C1').linha === 'A revisão tem o que o sistema dizia em 02/11/2026. Agora ele diz 6. Domínio: 6 funcionários ativos no último dia de 10/2026.'
    && t('C1').botao === 'Trocar pelo de agora', t('C1'));
  chk('outra resposta de antes do registro: de quem é a revisão', t('A2M').chip === 'Receita (PGDAS) diz outro' && /R\$ 80\.000/.test(t('A2M').linha)
    && /de antes do registro de quem muda \(a revisão foi criada por Diego em 14\/11\/2026\)/.test(t('A2M').linha) && t('A2M').botao === 'Trocar pelo do sistema', t('A2M'));
  const semResp = textoDoEstado(estadoDaResposta('B6', { B6: '' }, pre));
  chk('a revisão sem a resposta que o sistema tem: "o sistema tem" e o Usar o do sistema', semResp.chip === 'o sistema tem' && semResp.botao === 'Usar o do sistema'
    && /Esta revisão está sem a resposta\.$/.test(semResp.linha), semResp);
  chk('a nota: só a linha', t('A5').chip === null && t('A5').classe === 'nota' && t('A5').linha === 'O cadastro está sem os sócios.');
  chk('nada: null', textoDoEstado(e('E2')) === null && textoDoEstado(null) === null);
  const resp = { E2: 'Regular', [MANUAIS]: { E2: { por: 'rh@macedoereis.com.br', em: '2026-12-20T12:00:00Z' } } };
  const resp2 = textoDoEstado(estadoDaResposta('E2', resp, pre));
  chk('respondida à mão a que o sistema não tem: a etiqueta com quem, sem linha nem botão', resp2.chip === '✎ Vitória' && resp2.linha === '' && !resp2.botao && /^Respondida à mão por Vitória/.test(resp2.titulo), resp2);

  const r = resumoDasFontes(['B6', 'C1', 'D11', 'A2M', 'B1', 'A5', 'E2'], respostas, pre);
  chk('o resumo: quantas do sistema, por fonte, quantas mudadas à mão e por quem, e as diferentes', r.sistema === 1 && r.porFonte[0][0] === 'Domínio' && r.manuais.join() === 'D11'
    && r.quem.join() === 'Samuel' && r.diferentes.sort().join() === 'A2M,B1,C1', r);
  chk('a frase do resumo', textoDoResumo(r) === '1 resposta veio do sistema: Domínio 1. 1 foi mudada à mão, por Samuel. Em 3, o sistema diz outra coisa agora.', textoDoResumo(r));
  chk('sem o detalhe, a fonte entre parênteses', textoDoEstado({ tipo: 'diferente', valor: 3, sistema: 2, fonte: 'socios', detalhe: '' }).linha.startsWith('O sistema diz 2 (sócios). Esta revisão'));
  chk('sem nada: a frase vazia', textoDoResumo(resumoDasFontes([], {}, pre)) === '' && textoDoResumo(null) === '');
  const m = manuaisDaRevisao({ respostas });
  chk('as mudadas à mão de uma revisão gravada (a linha da Carteira)', m.length === 1 && m[0].id === 'D11' && m[0].trocou === true && m[0].por === 'financeiro@macedoereis.com.br');
  chk('a revisão sem o registro: nenhuma', manuaisDaRevisao({ respostas: { B6: 2 } }).length === 0 && manuaisDaRevisao(null).length === 0);
}
chk('o nome de quem mudou: o da equipe, senão o começo do e-mail', nomeDeQuem('fiscal@macedoereis.com.br') === 'Thalia' && nomeDeQuem('fulano@x.com') === 'fulano' && nomeDeQuem('') === 'alguém');
chk('o instante em Brasília', /^20\/12\/2026,? 20:10$/.test(quandoBR('2026-12-20T23:10:00Z')) && quandoBR('') === '' && quandoBR('xx') === '', quandoBR('2026-12-20T23:10:00Z'));
chk('os rótulos das fontes novas', rotuloDaFonte('nfse') === 'NFS-e' && rotuloDaFonte('situacao') === 'Receita (situação fiscal)' && rotuloDaFonte('filiais') === 'cadastro e Domínio'
  && rotuloDaFonte('qsa') === 'Receita (sócios)' && rotuloDaFonte('dominio') === 'Domínio' && rotuloDaFonte('xyz') === 'xyz' && rotuloDaFonte(null) === '');

console.log(falhas ? '\n' + falhas + ' falha(s)' : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
