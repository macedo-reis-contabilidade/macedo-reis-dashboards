// A função debitos-receita (22/12/2026): lê o PDF da situação fiscal que está no Drive e grava o valor de cada débito.
// Com o banco, o Google e o leitor de PDF de mentira, e os relatórios INVENTADOS de tests/fixtures/receita-pdf. O PDF de
// verdade foi conferido fora daqui (o mesmo leitor da tela e o do servidor deram a mesma leitura, linha por linha).
// Rodar com: node tests/debitos-receita.test.mjs
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { posix } from 'node:path';
import { fileURLToPath } from 'node:url';
import { baixarDoDrive, criarServidor, linhaDoBanco, quadroSemPessoa, sociosParaFicha, LEITOR, NAO_ABRE, NAO_E_PDF, OUTRA_EMPRESA, OUTRO_RELATORIO } from '../supabase/functions/debitos-receita/servidor.js';
import { juntar, lerQuadro, lerSituacao } from '../assets/js/situacao-pdf.js';

let falhas = 0;
const chk = (nome, cond, extra) => { if (!cond) falhas++; console.log((cond ? '  ✓ ' : '  ✗ ') + nome + (!cond && extra !== undefined ? ' → ' + (typeof extra === 'string' ? extra : JSON.stringify(extra)) : '')); };
const raiz = fileURLToPath(new URL('../', import.meta.url));
const F = JSON.parse(readFileSync(raiz + 'tests/fixtures/receita-pdf/relatorios.json', 'utf8'));

const A = 'aaaaaaaa-1111-4111-8111-aaaaaaaaaaaa', B = 'bbbbbbbb-2222-4222-8222-bbbbbbbbbbbb', C = 'cccccccc-3333-4333-8333-cccccccccccc', D = 'dddddddd-4444-4444-8444-dddddddddddd';
const PDF = { A: 'arquivoDoA123', B: 'arquivoDoB123', C: 'arquivoDoC123' };
// o PDF de mentira: "%PDF-" e o nome do relatório; o leitor de mentira devolve as linhas dele, uma por item, de cima pra baixo
const bytes = nome => new TextEncoder().encode('%PDF-1.7 ' + nome);
const abrirPdf = async dados => {
  const nome = new TextDecoder().decode(dados).slice(9);
  if (!F[nome]) throw new Error('PDF quebrado');
  return { numPages: F[nome].length, getPage: async n => ({ getViewport: () => ({ transform: [1, 0, 0, -1, 0, 5000] }),
    getTextContent: async () => ({ items: F[nome][n - 1].map((l, i) => ({ str: l, width: l.length * 5, transform: [1, 0, 0, 1, 10, 5000 - 12 * (i + 1)] })) }) }) };
};
function banco(tabelas) {
  const gravou = [];
  const db = { from(t) {
    const filtros = [];
    const q = { select: () => q, eq: (c, v) => { filtros.push([c, v]); return q; },
      limit: async n => (tabelas.fora === t ? { data: null, error: { message: 'fora' } } : { data: (tabelas[t] || []).filter(r => filtros.every(([c, v]) => String(r[c]) === String(v))).slice(0, n), error: null }),
      insert: async l => { if (tabelas.naoGrava) return { error: { message: 'não grava' } }; gravou.push({ t, l }); (tabelas[t] = tabelas[t] || []).push(...l); return { error: null }; },
      maybeSingle: async () => (tabelas.fora === t ? { data: null, error: { message: 'fora' } } : { data: (tabelas[t] || []).find(r => filtros.every(([c, v]) => String(r[c]) === String(v))) || null, error: null }),
      upsert: async (l, o) => {
        if (tabelas.naoGrava) return { error: { message: 'não grava' } };
        gravou.push({ t, l, o }); const ls = tabelas[t] = tabelas[t] || [], i = ls.findIndex(r => r.cliente_id === l.cliente_id && r.relatorio_em === l.relatorio_em);
        if (i >= 0) ls[i] = l; else ls.push(l); return { error: null };
      } };
    return q;
  } };
  return { db, gravou };
}
const drive = (arquivos, { token = 200, status = null } = {}) => {
  const pedidos = [];
  return { pedidos, fetch: async (url, init = {}) => {
    pedidos.push({ url: String(url), metodo: init.method || 'GET', auth: (init.headers || {}).Authorization });
    if (String(url).includes('oauth2')) return token === 200 ? new Response(JSON.stringify({ access_token: 'tk' })) : new Response('{}', { status: token });
    if (status) return new Response('', { status });
    const id = /files\/([^?]+)\?/.exec(String(url))[1];
    return arquivos[id] ? new Response(arquivos[id]) : new Response('', { status: 404 });
  } };
};
const base = () => ({ configuracoes_escritorio: [{ chave: 'debitos_chave', valor: 'a-chave-certa' }],
  receita_empresas: [{ cliente_id: A, situacao_fiscal_pdf_id: PDF.A, situacao_fiscal_pdf_em: '2026-12-22' }, { cliente_id: B, situacao_fiscal_pdf_id: PDF.B, situacao_fiscal_pdf_em: '2026-12-15' },
    { cliente_id: C, situacao_fiscal_pdf_id: PDF.C, situacao_fiscal_pdf_em: '2026-12-15' }, { cliente_id: D, situacao_fiscal_pdf_id: null, situacao_fiscal_pdf_em: null }],
  clientes: [{ id: A, documento: '11.222.333/0001-81' }, { id: B, documento: '22333444000181' }, { id: C, documento: '33.444.555/0001-81' }] });
const ARQUIVOS = { [PDF.A]: bytes('situacao'), [PDF.B]: bytes('simples'), [PDF.C]: bytes('limpo') };
const pedir = (corpo, chave = 'a-chave-certa', metodo = 'POST') => new Request('https://f/', { method: metodo, headers: chave ? { 'x-chave': chave } : {}, ...(metodo === 'POST' ? { body: typeof corpo === 'string' ? corpo : JSON.stringify(corpo) } : {}) });
const montar = (t = base(), g = drive(ARQUIVOS)) => { const b = banco(t); return { ...b, t, g, atender: criarServidor({ criarDb: () => b.db, env: k => 's-' + k, fetch: g.fetch, abrirPdf, agora: () => Date.UTC(2026, 11, 22, 21, 0) }) }; };
const ir = async (s, corpo, chave) => { const r = await s.atender(pedir(corpo, chave)); return { st: r.status, j: await r.json() }; };

console.log('Quem pode chamar:');
{
  const s = montar();
  chk('sem a chave, com a chave errada e sem a chave cadastrada: 401, sem ler nada', (await ir(s, { cliente_id: A }, '')).st === 401 && (await ir(s, { cliente_id: A }, 'outra')).st === 401
    && (await ir(montar({ ...base(), configuracoes_escritorio: [] }), { cliente_id: A }, 'a-chave-certa')).st === 401 && !s.gravou.length && !s.g.pedidos.length);
  chk('só POST', (await s.atender(pedir(null, 'a-chave-certa', 'GET'))).status === 405);
  chk('sem a empresa, ou com o id que não é um id: 422', (await ir(s, {})).st === 422 && (await ir(s, { cliente_id: "x' or 1=1" })).st === 422 && (await ir(s, 'não é json')).st === 422);
  chk('o banco fora: 503, sem gravar', (await ir(montar({ ...base(), fora: 'receita_empresas' }), { cliente_id: A })).st === 503 && (await ir(montar({ ...base(), fora: 'clientes' }), { cliente_id: A })).st === 503);
}

console.log('A leitura:');
{
  const s = montar(), r = await ir(s, { cliente_id: A }), l = s.gravou[0] && s.gravou[0].l, esperado = juntar({ situacao: lerSituacao(F.situacao.flat()) }, '2026-12-22');
  chk('lê o PDF da empresa no Drive, com a autorização do Google, e grava uma linha', r.st === 200 && r.j.lido === true && s.gravou.length === 1 && s.gravou[0].t === 'receita_debitos' && s.gravou[0].o.onConflict === 'cliente_id,relatorio_em'
    && s.g.pedidos[1].url === 'https://www.googleapis.com/drive/v3/files/' + PDF.A + '?alt=media&supportsAllDrives=true' && s.g.pedidos[1].auth === 'Bearer tk' && s.g.pedidos.every(p => p.url.includes('oauth2') || p.metodo === 'GET'), r);
  chk('os totais são os da leitura da tela: o vencido (IRPJ, CSLL, PIS e Cofins), as parcelas em atraso e a soma', l.vencidos === 3047.2 && l.parcelas === 800 && l.em_aberto === 3847.2 && l.a_vencer === 365 && l.em_aberto === esperado.total, [l.vencidos, l.parcelas, l.em_aberto, l.a_vencer]);
  chk('o que está em aberto sem o valor é contado: os 2 processos fiscais e o parcelamento da PGFN', l.sem_valor === 3 && l.declaracoes === 1 && l.sobras === 0 && l.inteiro === true, [l.sem_valor, l.declaracoes, l.sobras, l.inteiro]);
  chk('com o dia do relatório, o arquivo, a versão do leitor e a hora', l.relatorio_em === '2026-12-22' && l.pdf_id === PDF.A && l.leitor === LEITOR && l.lido_em === '2026-12-22T21:00:00.000Z' && l.situacao === 'ok' && l.erro === null);
  chk('a leitura inteira fica, e a tela refaz a conta com ela', JSON.stringify(juntar({ situacao: JSON.parse(JSON.stringify(l.dados)) }, '2026-12-22')) === JSON.stringify(esperado));
  chk('os sócios, o CPF e o endereço do relatório não entram', !/FULANO|123\.456|12345678909|R DO TESTE/.test(JSON.stringify(l)));
  chk('a resposta só conta: nem valor, nem nome, nem CNPJ', !/MODELO|11222333|3847|3047/.test(JSON.stringify(r.j)) && r.j.debitos === 5, r.j);
  const q = l.dados.quadro, qb = montar(); await ir(qb, { cliente_id: B });
  chk('do quadro de sócios, só a chave de cada pessoa, com a participação e se administra', q.obrigatorio === true && q.sobras === 0 && q.pessoas.length === 1 && /^[0-9a-f]{16}$/.test(q.pessoas[0].k) && q.pessoas[0].p === 100 && q.pessoas[0].a === true && q.resp === q.pessoas[0].k && !q.empresas.length, q);
  chk('a mesma pessoa em duas empresas dá a mesma chave', qb.gravou[0].l.dados.quadro.pessoas[0].k === q.pessoas[0].k);
  chk('e com outro segredo, outra: sem ele, ninguém chega na chave a partir do CPF', (await quadroSemPessoa(lerQuadro(F.situacao.flat()), 'outro segredo')).pessoas[0].k !== q.pessoas[0].k);
  chk('a resposta conta os sócios', r.j.socios === 1 && r.j.socias === 0, r.j);
  const de = await ir(s, { cliente_id: A });
  chk('o mesmo PDF não é lido de novo', de.j.motivo === 'ja_lido' && s.gravou.length === 1 && s.g.pedidos.length === 2);
  chk('de novo, só quando se pede', (await ir(s, { cliente_id: A, de_novo: true })).j.lido === true && s.gravou.length === 2);
  s.t.receita_empresas[0].situacao_fiscal_pdf_id = PDF.C;
  chk('o PDF trocado (o mesmo dia, outro arquivo) é lido, e o de outra empresa não entra', (await ir(s, { cliente_id: A })).j.erro === OUTRA_EMPRESA && s.gravou[2].l.situacao === 'erro' && s.gravou[2].l.dados === null && s.gravou[2].l.em_aberto === null);
  const b = montar(), rb = await ir(b, { cliente_id: B }), lb = b.gravou[0].l;
  chk('a do Simples: o DAS e o INSS com valor, a dívida ativa sem ele, e a linha que o leitor não conhece contada', rb.j.lido && lb.em_aberto > 0 && lb.sem_valor >= 4 && lb.sobras === 1 && lb.declaracoes === 3, [lb.em_aberto, lb.sem_valor, lb.sobras, lb.declaracoes]);
  const c = montar(); await ir(c, { cliente_id: C });
  chk('a sem pendência: zero, que é diferente de não lida', c.gravou[0].l.em_aberto === 0 && c.gravou[0].l.sem_valor === 0 && c.gravou[0].l.situacao === 'ok');
  chk('a empresa sem PDF: nada a ler, nada gravado', (await ir(s, { cliente_id: D })).j.motivo === 'sem_pdf' && (await ir(s, { cliente_id: 'eeeeeeee-5555-4555-8555-eeeeeeeeeeee' })).j.motivo === 'sem_pdf');
}

console.log('O quadro com outra empresa:');
{
  const linhas = F.limpo.flat(), i = linhas.findIndex(x => x.startsWith('123.456.789-09'));
  linhas.splice(i, 1, '123.456.789-09  FULANO DE TESTE  SÓCIO-ADMINISTRADOR  REGULAR  40,00%', '11.222.333/0001-81  HOLDING DE TESTE PARTICIPACOES LTDA  SÓCIO  ATIVA  60,00%');
  const q = await quadroSemPessoa(lerQuadro(linhas), 's');
  chk('a empresa que é sócia vai com o CNPJ, o nome e a participação; a pessoa, só com a chave', JSON.stringify(q.empresas) === '[{"documento":"11222333000181","nome":"HOLDING DE TESTE PARTICIPACOES LTDA","p":60}]' && q.pessoas.length === 1 && q.pessoas[0].p === 40 && !/FULANO|12345678909/.test(JSON.stringify(q)), q);
}

console.log('Os sócios do relatório na ficha da empresa:');
{
  const s = montar(), prever = await ir(s, { cliente_id: A, socios: 'prever' });
  chk('prever: a conta do que entraria, sem nome nem CPF, e nada é gravado', prever.st === 200 && prever.j.socios === 1 && prever.j.entraram === 0 && prever.j.ja_tem === false && prever.j.soma === 100 && prever.j.qualificacoes.join() === 'Sócio-Administrador'
    && !s.gravou.length && !/FULANO|12345678909/.test(JSON.stringify(prever.j)), prever.j);
  const g = await ir(s, { cliente_id: A, socios: 'gravar' }), l = s.gravou[0] && s.gravou[0].l[0];
  chk('gravar: entra o nome, o CPF só com os dígitos, a participação, a qualificação e quem administra', g.j.entraram === 1 && s.gravou.length === 1 && s.gravou[0].t === 'socios' && l.cliente_id === A && l.cpf === '12345678909' && /^FULANO/.test(l.nome)
    && l.participacao_percentual === 100 && l.qualificacao === 'Sócio-Administrador' && l.eh_administrador === true && Object.keys(l).length === 6, s.gravou);
  chk('a resposta não diz quem', !/FULANO|12345678909/.test(JSON.stringify(g.j)), g.j);
  const de = await ir(s, { cliente_id: A, socios: 'gravar' });
  chk('a empresa que já tem sócio na ficha não é tocada', de.j.entraram === 0 && de.j.ja_tem === true && s.gravou.length === 1, de.j);
  chk('a leitura dos débitos segue como estava: nada foi pra receita_debitos', s.gravou.every(x => x.t !== 'receita_debitos'));
  const semPdf = montar(base(), drive({})), f = await ir(semPdf, { cliente_id: A, socios: 'gravar' });
  chk('o PDF que não abre só responde, sem marcar erro na leitura dos débitos', f.j.lido === false && f.j.erro === NAO_ABRE && !semPdf.gravou.length, f.j);
  chk('o banco fora na conferência, ou que não grava: 503', (await ir(montar({ ...base(), fora: 'socios' }), { cliente_id: A, socios: 'gravar' })).st === 503 && (await ir(montar({ ...base(), naoGrava: true }), { cliente_id: A, socios: 'gravar' })).st === 503);
  const lista = sociosParaFicha({ socios: [{ documento: '123.456.789-09', nome: 'FULANO DE TESTE', qualificacao: 'SÓCIO', participacao: 40 }, { documento: '11.222.333/0001-81', nome: 'HOLDING DE TESTE LTDA', qualificacao: 'SÓCIO PESSOA JURÍDICA', participacao: 60 },
    { documento: '123.456.789-09', nome: 'FULANO DE TESTE', qualificacao: 'ADMINISTRADOR', participacao: null }, { documento: '123', nome: 'CORTADO', qualificacao: 'SÓCIO', participacao: 1 }, { documento: '98765432100', nome: '', qualificacao: 'SÓCIO', participacao: 1 }] });
  chk('a empresa sócia entra com o CNPJ; o repetido, o cortado e o sem nome ficam de fora', JSON.stringify(lista) === JSON.stringify([
    { nome: 'FULANO DE TESTE', cpf: '12345678909', participacao_percentual: 40, qualificacao: 'Sócio', eh_administrador: false },
    { nome: 'HOLDING DE TESTE LTDA', cpf: '11222333000181', participacao_percentual: 60, qualificacao: 'Sócio pessoa jurídica', eh_administrador: false }]), lista);
}

console.log('O que dá errado:');
{
  const com = (arquivos, o) => montar(base(), drive(arquivos, o));
  const s1 = com({}), r1 = await ir(s1, { cliente_id: A });
  chk('o arquivo que não abre no Drive: fica dito, e conta as tentativas', r1.j.erro === NAO_ABRE && s1.gravou[0].l.tentativas === 1 && (await ir(s1, { cliente_id: A })).j.erro === NAO_ABRE && s1.gravou[1].l.tentativas === 2);
  chk('o que não é PDF, o PDF quebrado e o outro relatório', (await ir(com({ [PDF.A]: new TextEncoder().encode('<html>') }), { cliente_id: A })).j.erro === NAO_E_PDF && (await ir(com({ [PDF.A]: bytes('quebrado') }), { cliente_id: A })).j.erro === NAO_E_PDF
    && (await ir(com({ [PDF.A]: bytes('cadin') }), { cliente_id: A })).j.erro === OUTRO_RELATORIO);
  const s2 = com(ARQUIVOS, { token: 400 }), s3 = com(ARQUIVOS, { status: 500 });
  chk('o Google fora ou recusando a autorização: 502, e nada é gravado (o pedido volta na rodada seguinte)', (await ir(s2, { cliente_id: A })).st === 502 && !s2.gravou.length && (await ir(s3, { cliente_id: A })).st === 502 && !s3.gravou.length);
  chk('a rede que cai também', await baixarDoDrive({ fetch: async () => { throw new TypeError('rede'); }, env: () => 'x', id: PDF.A }).then(() => false, e => /não respondeu/.test(e.message)));
  chk('o banco que não grava: 503', (await ir(montar({ ...base(), naoGrava: true }), { cliente_id: A })).st === 503);
  const l = linhaDoBanco({ ...lerSituacao(F.situacao.flat().slice(0, 30)) }, { cliente_id: A, relatorio_em: '2026-12-22', pdf_id: PDF.A, lido_em: 'x' });
  chk('o PDF cortado entra com o que deu pra ler, marcado', l.inteiro === false && l.situacao === 'ok');
}

console.log('O que está publicado:');
{
  const idx = readFileSync(raiz + 'supabase/functions/debitos-receita/index.ts', 'utf8'), pasta = 'supabase/functions/debitos-receita/servidor.js';
  const m = /raw\.githubusercontent\.com\/macedo-reis-contabilidade\/macedo-reis-dashboards\/([0-9a-f]{40})\/supabase\/functions\/debitos-receita\/servidor\.js/.exec(idx);
  chk('index.ts importa o servidor do repositório num commit fixado, e o leitor de PDF na versão exata', !!m && /npm:unpdf@\d+\.\d+\.\d+"/.test(idx) && /Deno\.serve\(criarServidor\(/.test(idx));
  chk('dos segredos do projeto, só os do Drive passam', /new Set\(\["GOOGLE_OAUTH_CLIENT_ID", "GOOGLE_OAUTH_CLIENT_SECRET", "GOOGLE_OAUTH_REFRESH_TOKEN"\]\)/.test(idx) && /SEGREDOS\.has\(k\)/.test(idx));
  const vistos = new Set(), fila = [pasta];
  while (fila.length) {
    const a = fila.shift(); if (vistos.has(a)) continue; vistos.add(a);
    for (const im of readFileSync(raiz + a, 'utf8').matchAll(/(?:import|export)\s[^'"]*?from\s*['"](\.{1,2}\/[^'"]+)['"]/g)) fila.push(posix.normalize(posix.join(posix.dirname(a), im[1])));
  }
  chk('a trava segue os imports: o servidor e o leitor do relatório', [...vistos].join() === [pasta, 'assets/js/situacao-pdf.js'].join(), [...vistos]);
  if (m) {
    const atrasados = [...vistos].filter(a => {
      let no = null; try { no = execFileSync('git', ['show', m[1] + ':' + a], { cwd: raiz, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1 << 24 }); } catch (e) { no = null; }
      return no === null || no.replace(/\r\n/g, '\n') !== readFileSync(raiz + a, 'utf8').replace(/\r\n/g, '\n');
    });
    chk('o código que a função roda é o daqui', !atrasados.length, 'mudaram depois do commit ' + m[1].slice(0, 7) + ': ' + atrasados.join(', ') + ' — publique, fixe o commit novo em index.ts e reimplante a função debitos-receita');
  }
}

console.log(falhas ? '\n' + falhas + ' falha(s).' : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
