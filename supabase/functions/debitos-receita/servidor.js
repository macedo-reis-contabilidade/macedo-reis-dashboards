// ============================================================
// MACEDO & REIS — Edge Function debitos-receita (22/12/2026): os débitos da Receita com o valor, sem soltar PDF nenhum
// A ponte da Receita manda todo mês o PDF da situação fiscal de cada empresa, e a função ponte o guarda na pasta da empresa
// no Drive. Dele o banco só tinha o título de cada pendência: o valor pedia alguém abrir o PDF. Esta função lê o PDF que já
// está lá, com o mesmo leitor da janela "Ler relatório da Receita" (assets/js/situacao-pdf.js: uma regra só), e grava o que
// ele diz em receita_debitos: os totais do dia do relatório e a leitura inteira, que as telas mostram débito por débito.
//
// verify_jwt = true. Quem chama é só o banco (receita_debitos_pedir, pelo pg_cron, um pedido por empresa: a função tem 2 s de
// processador por chamada, e um relatório de 13 páginas leva menos de meio segundo), com a chave no cabeçalho x-chave
// (configuracoes_escritorio.debitos_chave, que só o servidor lê). Corpo: { cliente_id, de_novo? } ou { cliente_id, socios }.
// O que sai na resposta são contagens: nunca o valor, o nome ou o CNPJ. O endereço do relatório o leitor não devolve, e dos
// sócios não fica o nome nem o CPF de ninguém (23/12/2026, quadroSemPessoa): de cada pessoa, uma chave que só diz se é a mesma
// em duas empresas, com a participação e se administra; da empresa que é sócia, o CNPJ, o nome e a participação. É o que diz
// quem entrega o e-BEF por ter outra empresa no quadro e quais clientes somam no limite do Simples por terem o mesmo sócio.
// Com `socios: 'gravar'`, os sócios do relatório entram na ficha da empresa que não tem nenhum (a tabela socios, onde o nome e
// o CPF já ficam); com 'prever', só a conta do que entraria. A empresa que já tem sócio na ficha não é tocada.
// No Drive, só baixa (a mesma autorização da função ponte); nada é criado, movido nem apagado.
// Puro: o banco, o fetch, os segredos e o leitor de PDF vêm de fora (index.ts). Testes: tests/debitos-receita.test.mjs.
// ============================================================
import { juntar, lerQuadro, lerSituacao, linhasDoPdf, qualRelatorio, somar } from '../../../assets/js/situacao-pdf.js';

/** A versão da leitura. Mudou o que se lê do PDF? Some 1 aqui e na receita_debitos_pedir: os relatórios voltam pra fila. */
export const LEITOR = 1;
export const TAMANHO_MAXIMO = 10 * 1024 * 1024;   // o limite da função ponte
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ID_DRIVE = /^[A-Za-z0-9_-]{10,100}$/;
const DIA = /^\d{4}-\d{2}-\d{2}$/;

export const NAO_ABRE = 'O PDF não abre no Drive: foi movido, apagado ou o escritório perdeu o acesso.';
export const NAO_E_PDF = 'O arquivo do Drive não é um PDF que dê pra ler.';
export const OUTRO_RELATORIO = 'O PDF não é o relatório de situação fiscal.';
export const OUTRA_EMPRESA = 'O relatório é de outra empresa.';

/** O Drive fora ou recusando a autorização: nada é gravado, e o pedido volta na rodada seguinte. */
class ErroDrive extends Error {}

const resposta = (corpo, status = 200) => new Response(JSON.stringify(corpo), { status, headers: { 'Content-Type': 'application/json' } });
const soDoc = d => String(d || '').toUpperCase().replace(/[^0-9A-Z]/g, '');

// a chave pelo resumo dela (SHA-256): a comparação leva o mesmo tempo, certa ou errada
async function mesmaChave(a, b) {
  if (!a || !b) return false;
  const [x, y] = await Promise.all([a, b].map(async s => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(s))))));
  let dif = 0;
  for (let i = 0; i < x.length; i++) dif |= x[i] ^ y[i];
  return dif === 0;
}

/** O PDF do Drive: os bytes, ou null quando o arquivo não abre (404, 403). */
export async function baixarDoDrive({ fetch: f, env, id }) {
  const segredo = k => { try { return env(k) || ''; } catch { return ''; } };
  const chamar = async (url, init) => { try { return await f(url, { ...init, signal: AbortSignal.timeout(20000) }); } catch (e) { throw new ErroDrive('o Drive não respondeu (' + ((e && e.name) || 'rede') + ')'); } };
  const r = await chamar('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: segredo('GOOGLE_OAUTH_CLIENT_ID'), client_secret: segredo('GOOGLE_OAUTH_CLIENT_SECRET'),
      refresh_token: segredo('GOOGLE_OAUTH_REFRESH_TOKEN'), grant_type: 'refresh_token' }).toString() });
  if (!r.ok) throw new ErroDrive('o Google recusou a autorização do Drive (' + r.status + ')');
  const t = await r.json().catch(() => null);
  if (!t || !t.access_token) throw new ErroDrive('o Google não devolveu o acesso ao Drive');
  const a = await chamar('https://www.googleapis.com/drive/v3/files/' + id + '?alt=media&supportsAllDrives=true', { headers: { Authorization: 'Bearer ' + t.access_token } });
  if (a.status === 404 || a.status === 403) return null;
  if (!a.ok) throw new ErroDrive('o Drive respondeu ' + a.status);
  return new Uint8Array(await a.arrayBuffer());
}

/** O quadro de sócios do relatório (lerQuadro) sem pessoa nenhuma: { obrigatorio, sobras, resp, pessoas: [{ k, p, a }], empresas:
 *  [{ documento, nome, p }] }. O `k` é o resumo do CPF com o segredo que só o servidor lê (HMAC-SHA-256, 16 letras): a mesma
 *  pessoa em duas empresas dá a mesma chave, e dela ninguém volta ao CPF. O `p` é a participação e o `a`, se administra; o
 *  `resp`, a chave de quem responde pela empresa na Receita (no empresário individual, que não tem quadro, o dono). */
export async function quadroSemPessoa(q, segredo) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(String(segredo)), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const chave = async doc => [...new Uint8Array(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode('quadro:' + soDoc(doc))))].slice(0, 8).map(b => b.toString(16).padStart(2, '0')).join('');
  const socios = q.socios.map(s => ({ ...s, documento: soDoc(s.documento) }));
  return { obrigatorio: q.obrigatorio, sobras: q.sobras, resp: q.responsavel ? await chave(q.responsavel.documento) : null,
    pessoas: await Promise.all(socios.filter(s => s.documento.length === 11).map(async s => ({ k: await chave(s.documento), p: s.participacao, a: ADMINISTRA.test(s.qualificacao) }))),
    empresas: socios.filter(s => s.documento.length === 14).map(s => ({ documento: s.documento, nome: s.nome, p: s.participacao })) };
}

// a qualificação como a ficha escreve; a que não está aqui fica como o relatório diz, em minúsculas com a primeira maiúscula
const QUALIFICACOES = { 'socio-administrador': 'Sócio-Administrador', socio: 'Sócio', administrador: 'Administrador' };
const semAcento = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const ADMINISTRA = /administrador|titular|empres[áa]ri|diretor|presidente/i;

/** Os sócios do relatório como linhas da ficha (a tabela socios): o nome, o CPF ou o CNPJ só com os dígitos, a participação, a
 *  qualificação e se administra. O mesmo documento duas vezes entra uma vez; sem o nome ou o documento inteiro, não entra. */
export function sociosParaFicha(q) {
  const vistos = new Set();
  return q.socios.map(s => {
    const quali = String(s.qualificacao || '').trim(), m = quali.toLowerCase();
    return { nome: String(s.nome || '').trim(), cpf: soDoc(s.documento), participacao_percentual: s.participacao, qualificacao: QUALIFICACOES[semAcento(quali)] || (m ? m[0].toUpperCase() + m.slice(1) : null), eh_administrador: ADMINISTRA.test(quali) };
  }).filter(s => s.nome && (s.cpf.length === 11 || s.cpf.length === 14) && !vistos.has(s.cpf) && vistos.add(s.cpf));
}

/** A linha do banco com a leitura de um relatório. Os totais são os do dia do relatório (juntar): o que estava vencido, com
 *  multa e juros, as parcelas em atraso, e quantas coisas em aberto o relatório traz sem o valor (o processo fiscal, a
 *  inscrição na dívida ativa). */
export function linhaDoBanco(dados, { cliente_id, relatorio_em, pdf_id, lido_em }) {
  const j = juntar({ situacao: dados }, relatorio_em);
  return { cliente_id, relatorio_em, pdf_id, leitor: LEITOR, lido_em, situacao: 'ok', erro: null, tentativas: 1,
    em_aberto: j.total, vencidos: j.totais.vencidos, parcelas: j.totais.parcelas, a_vencer: somar(j.aVencer.map(d => d.valor)),
    sem_valor: j.semValor + j.inscricoes.length + j.parcelamentosPgfn.length, declaracoes: j.declaracoes.length,
    sobras: j.sobras.length, inteiro: j.inteiro, dados };
}

export function criarServidor({ criarDb, env = () => null, fetch: f = (u, i) => fetch(u, i), abrirPdf, agora = () => Date.now() }) {
  return async function atender(req) {
    if (req.method !== 'POST') return resposta({ erro: 'Use POST.' }, 405);
    const db = criarDb();
    const { data: conf, error: e0 } = await db.from('configuracoes_escritorio').select('valor').eq('chave', 'debitos_chave').maybeSingle();
    if (e0) return resposta({ erro: 'O banco não respondeu.' }, 503);
    if (!(await mesmaChave(req.headers.get('x-chave'), conf && conf.valor))) return resposta({ erro: 'Sem permissão.' }, 401);
    let corpo = null;
    try { corpo = await req.json(); } catch { corpo = null; }
    const id = String((corpo && corpo.cliente_id) || '');
    if (!UUID.test(id)) return resposta({ erro: 'Falta a empresa.' }, 422);

    const { data: r, error: e1 } = await db.from('receita_empresas').select('situacao_fiscal_pdf_id, situacao_fiscal_pdf_em').eq('cliente_id', id).maybeSingle();
    if (e1) return resposta({ erro: 'O banco não respondeu.' }, 503);
    const pdf_id = r && r.situacao_fiscal_pdf_id, relatorio_em = String((r && r.situacao_fiscal_pdf_em) || '').slice(0, 10);
    if (!pdf_id || !ID_DRIVE.test(pdf_id) || !DIA.test(relatorio_em)) return resposta({ ok: true, lido: false, motivo: 'sem_pdf' });
    const [{ data: antes, error: e2 }, { data: c, error: e3 }] = await Promise.all([
      db.from('receita_debitos').select('pdf_id, leitor, situacao, tentativas').eq('cliente_id', id).eq('relatorio_em', relatorio_em).maybeSingle(),
      db.from('clientes').select('documento').eq('id', id).maybeSingle()]);
    if (e2 || e3) return resposta({ erro: 'O banco não respondeu.' }, 503);
    const mesmo = antes && antes.pdf_id === pdf_id && antes.leitor >= LEITOR;
    const daFicha = corpo.socios === 'prever' || corpo.socios === 'gravar';
    if (mesmo && antes.situacao === 'ok' && corpo.de_novo !== true && !daFicha) return resposta({ ok: true, lido: false, motivo: 'ja_lido' });

    const lido_em = new Date(agora()).toISOString();
    const gravar = async linha => { const { error } = await db.from('receita_debitos').upsert(linha, { onConflict: 'cliente_id,relatorio_em' }); return error ? resposta({ erro: 'O banco não gravou.' }, 503) : null; };
    // na leitura dos sócios pra ficha, a que falha só responde: a leitura dos débitos que já está no banco fica
    const falhou = async erro => (daFicha ? null : await gravar({ cliente_id: id, relatorio_em, pdf_id, leitor: LEITOR, lido_em, situacao: 'erro', erro, tentativas: mesmo ? (antes.tentativas || 0) + 1 : 1,
      em_aberto: null, vencidos: null, parcelas: null, a_vencer: null, sem_valor: null, declaracoes: null, sobras: null, inteiro: null, dados: null })) || resposta({ ok: true, lido: false, motivo: 'erro', erro });

    let bytes;
    try { bytes = await baixarDoDrive({ fetch: f, env, id: pdf_id }); } catch (e) {
      if (e instanceof ErroDrive) { console.error('debitos-receita:', e.message); return resposta({ erro: 'O Drive não respondeu agora.' }, 502); }
      throw e;
    }
    if (!bytes) return await falhou(NAO_ABRE);
    if (bytes.length > TAMANHO_MAXIMO || String.fromCharCode(...bytes.slice(0, 5)) !== '%PDF-') return await falhou(NAO_E_PDF);
    let linhas;
    // o leitor da tela espera o pdf.js dela: aqui, o mesmo jeito de chamar por cima do que o servidor tem
    try { linhas = await linhasDoPdf({ getDocument: ({ data }) => ({ promise: abrirPdf(data) }) }, bytes); } catch (e) { console.error('debitos-receita: a leitura do PDF:', (e && e.name) || 'erro'); return await falhou(NAO_E_PDF); }
    if (qualRelatorio(linhas) !== 'situacao') return await falhou(OUTRO_RELATORIO);
    const dados = lerSituacao(linhas), raiz = soDoc(c && c.documento).slice(0, 8);
    if (!raiz || String(dados.raiz || '').slice(0, 8) !== raiz) return await falhou(OUTRA_EMPRESA);
    const quadro = lerQuadro(linhas);
    if (daFicha) {
      const lista = sociosParaFicha(quadro), { data: tem, error: e4 } = await db.from('socios').select('id').eq('cliente_id', id).limit(1);
      if (e4) return resposta({ erro: 'O banco não respondeu.' }, 503);
      const conta = { ok: true, socios: lista.length, ja_tem: !!(tem || []).length, qualificacoes: lista.map(s => s.qualificacao), soma: somar(lista.map(s => s.participacao_percentual)), sobras: quadro.sobras };
      if (corpo.socios === 'prever' || conta.ja_tem || !lista.length) return resposta({ ...conta, entraram: 0 });
      const { error: e5 } = await db.from('socios').insert(lista.map(s => ({ cliente_id: id, ...s })));
      return e5 ? resposta({ erro: 'O banco não gravou.' }, 503) : resposta({ ...conta, entraram: lista.length });
    }
    dados.quadro = await quadroSemPessoa(quadro, conf.valor);
    const linha = linhaDoBanco(dados, { cliente_id: id, relatorio_em, pdf_id, lido_em });
    return (await gravar(linha)) || resposta({ ok: true, lido: true, linhas: linhas.length, debitos: dados.debitos.length, sem_valor: linha.sem_valor, sobras: linha.sobras, inteiro: linha.inteiro,
      socios: dados.quadro.pessoas.length, socias: dados.quadro.empresas.length });
  };
}
