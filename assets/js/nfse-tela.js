// A tela das NFS-e (09/12/2026): uma só pras duas páginas finas, fiscal-nfse-tomadas.html (as notas de serviço que as
// empresas da carteira tomaram, 08/12/2026) e fiscal-nfse-prestadas.html (as que elas emitiram, 09/12/2026, o pedido da
// Thalia: "mesmo padrão"). A página chama initNfse({ tipo: 'tomadas' | 'prestadas' }) e esta tela desenha tudo dentro do
// <main id="ntApp">: o mês (a competência), a última leitura do Ambiente Nacional, os focos, a busca e a lista das
// empresas, cada uma com as notas, as retenções e o caminho do XML no Drive. As regras são as de assets/js/nfse-tomadas.js
// (puras, testadas no node); o que muda de uma tela pra outra fica em TELAS de lá. Tela nova do mesmo jeito = uma página
// fina e o tipo novo em TELAS, nunca copiar esta tela.
// Desde 23/12/2026, a conferência com o que o sistema já lê de outro lugar (assets/js/nfse-conferencia.js): nas prestadas,
// as notas do mês contra a receita de serviços do Domínio; nas tomadas, o INSS, o IR e as contribuições que a empresa
// reteve contra o pagamento na Receita e a EFD-Reinf de Obrigações fiscais. A leitura dela que falha não para a tela.

import { supabase, getCurrentUser, signOut } from './supabase.js';
import { hojeLocal, formatDocumento } from './utils.js';
import { avisoDaLeitura, ouvirTentar, semRejeitar } from './leitura-falha.js';
import { focosDe, mesValido, competenciaPadrao, limitesDoMes, mesVizinho, mesPorExtenso, porEmpresa, contarFocos, filtrar,
  retencoes, textoDoIss, textoDoPcc, emitidaDepois, competenciaDa, conta, temRetencao, nomeDaEmpresa, contraparte,
  dataHora, dia, brl, xmlDaNota, textoDoDrive, caminhoDoXml, telaDe, leituraCobre, mesDaChaveNova, chegadaDoPortal, avisoDoPortal } from './nfse-tomadas.js';
import { servicosNoDominio, contraODominio, difereDoDominio, prazoDoPgdas, conferirRetencoes, inicioDasRetencoes, TRIBUTOS, DESDE } from './nfse-conferencia.js';
import { plural } from './plural.js';

const $ = id => document.getElementById(id);
const comMaiuscula = s => s.charAt(0).toUpperCase() + s.slice(1);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const COLS_NOTA = 'id, cliente_id, chave, numero, serie, data_emissao, data_competencia, emit_doc, emit_nome, emit_uf, emit_municipio, '
  + 'dest_doc, dest_tipo, dest_nome, dest_uf, valor_total, status, iss_retido, iss_retido_por, ret_irrf, ret_inss, ret_pcc, ret_pcc_tipo, ret_total, xml_drive';

// os textos de cada tela (o resto vem de TELAS, em nfse-tomadas.js)
const TEXTOS = {
  tomadas: {
    intro: 'As notas de serviço que as empresas da carteira tomaram, do Ambiente Nacional da NFS-e: a ponte busca sozinha, todo dia às 7h, empresa por empresa, e guarda o XML de cada nota no Drive da empresa, em FISCAL › NFS-E TOMADAS › o mês da emissão. Cada nota está aqui no mês da competência dela, com as retenções que ela traz (o ISS, o IRRF, o INSS e o PIS, a Cofins e a CSLL). O que a empresa reteve e tem de recolher é conferido com o pagamento na Receita e com a EFD-Reinf.',
    busca: 'Empresa, CNPJ ou prestador',
    nenhuma: 'Nenhuma NFS-e tomada',
    retencoes: 'As retenções são as que a nota traz (o traço: a nota não diz).'
  },
  prestadas: {
    intro: 'As notas de serviço que as empresas da carteira emitiram, do Ambiente Nacional da NFS-e: a ponte busca sozinha, todo dia às 7h, na mesma leitura das tomadas, e guarda o XML de cada nota no Drive da empresa, em FISCAL › NFS-E PRESTADAS › o mês da emissão. Cada nota está aqui no mês da competência dela, com as retenções que o tomador fez (o ISS, o IRRF, o INSS e o PIS, a Cofins e a CSLL). Depois do prazo do PGDAS, a soma das notas é conferida com os serviços do mês no Domínio.',
    busca: 'Empresa, CNPJ ou tomador',
    nenhuma: 'Nenhuma NFS-e prestada',
    retencoes: 'As retenções são as que a nota traz: o que o tomador reteve do serviço (o traço: a nota não diz).'
  }
};

const ESTILO = `
  .page-header { max-width:900px; }
  .nt-sec { background:var(--fill-1); border:1px solid var(--line); border-radius:14px; padding:18px 20px; margin-bottom:18px; }
  .nt-topo { display:flex; align-items:flex-end; gap:16px; flex-wrap:wrap; margin-bottom:14px; }
  .nt-topo label { display:block; font-size:12px; color:var(--text-muted); margin-bottom:4px; }
  .nt-topo .input { width:180px; }
  .nt-topo .nt-busca { flex:1; min-width:200px; }
  .nt-topo .nt-busca .input { width:100%; }
  .nt-mes-nav { display:flex; gap:6px; align-items:center; }
  .nt-leitura { font-size:12.5px; color:var(--text-muted); margin:0 0 12px; line-height:1.5; }
  .nt-leitura.nt-warn { color:var(--warn); }
  /* os cartões de foco (o padrão das outras telas) */
  .fa-focus { display:grid; grid-template-columns:repeat(5,1fr); gap:10px; margin-bottom:0; }
  .fa-focus-card { background:var(--surface); border:1px solid var(--line); border-radius:12px; padding:12px; cursor:pointer; text-align:left; transition:border-color .15s, background .15s; display:flex; flex-direction:column; gap:4px; color:inherit; font:inherit; }
  .fa-focus-card:hover { border-color:rgba(138,174,200,.4); }
  .fa-focus-card.is-active { border-color:var(--brand-primary); background:rgba(91,130,166,.12); }
  .fa-focus-card:focus-visible { outline:2px solid var(--text); outline-offset:2px; }
  .fc-num { font-size:22px; font-weight:700; color:var(--text); line-height:1; font-variant-numeric:tabular-nums; }
  .fc-lbl { font-size:12px; color:var(--text-muted); }
  .fa-focus-card.fc-warn .fc-num { color:var(--warn); }
  @media (max-width:760px){ .fa-focus { grid-template-columns:1fr 1fr; } .fa-focus-card:last-child:nth-child(odd) { grid-column:1 / -1; } }
  .nt-resumo { font-size:13px; color:var(--brand-pale); margin:12px 0 0; line-height:1.5; }
  .nt-resumo:empty { display:none; }
  /* a lista das empresas: uma linha por empresa, que abre as notas dela */
  .nt-emps { border:1px solid var(--line); border-radius:12px; background:var(--surface); }
  .nt-emp-linha { display:grid; grid-template-columns:minmax(0,1fr) 80px 140px 140px 110px; gap:14px; align-items:center; padding:10px 16px; }
  .nt-emps-cab { font-size:11px; font-weight:600; color:var(--brand-light); padding-top:9px; padding-bottom:9px; border-bottom:1px solid var(--line); }
  .nt-emps-cab .num, .nt-emp-val { text-align:right; }
  .nt-emp + .nt-emp { border-top:1px solid var(--line); }
  .nt-emp > .nt-emp-linha { cursor:pointer; }
  .nt-emp > .nt-emp-linha:hover, .nt-emp.is-open > .nt-emp-linha { background:var(--fill-1); }
  .nt-emp-nome { min-width:0; }
  .nt-emp-nome button { all:unset; cursor:pointer; display:flex; gap:8px; align-items:baseline; font-size:14px; font-weight:600; color:var(--text); }
  .nt-emp-nome button:focus-visible { outline:2px solid var(--text); outline-offset:2px; border-radius:4px; }
  .nt-emp-nome button::before { content:'▸'; color:var(--brand-light); display:inline-block; transition:transform .15s; }
  .nt-emp.is-open .nt-emp-nome button::before { transform:rotate(90deg); }
  .nt-emp-nome small { display:block; font-size:11.5px; font-weight:400; color:var(--text-muted); margin:2px 0 0 18px; overflow-wrap:anywhere; }
  .nt-emp-nome small.nt-warn { color:var(--warn); }
  .nt-emp-nome small a { color:var(--brand-light); white-space:nowrap; }
  .nt-emp-nome .nt-tags { margin:4px 0 0 18px; display:flex; gap:6px; flex-wrap:wrap; }
  .nt-tag { font-size:11px; padding:1px 8px; border-radius:999px; border:1px solid var(--line); color:var(--text-muted); }
  .nt-tag.nt-tag-warn { border-color:rgba(227,179,65,.5); color:var(--warn); }
  .nt-tag.nt-tag-ret { border-color:rgba(91,184,214,.5); color:var(--accent); }
  .nt-tag.nt-tag-ok { border-color:rgba(63,176,122,.5); color:var(--ok); }
  .nt-emp-val { font-variant-numeric:tabular-nums; font-weight:600; color:var(--text); font-size:13.5px; }
  .nt-emp-val small { display:block; font-weight:400; font-size:11.5px; color:var(--text-muted); }
  .nt-emp-linha > a { justify-self:end; font-size:12.5px; color:var(--brand-light); white-space:nowrap; }
  .nt-emp-corpo { padding:4px 16px 16px 34px; background:var(--fill-1); border-top:1px dashed var(--line); }
  .nt-emp-corpo[hidden] { display:none; }
  .nt-vazio { padding:18px 16px; color:var(--text-muted); font-size:13.5px; }
  @media (max-width:860px){
    .nt-emp-linha { grid-template-columns:minmax(0,1fr) 110px; }
    .nt-emps-cab { display:none; }
    .nt-emp-linha .nt-emp-val[data-col] { grid-column:auto; }
    .nt-emp-linha .nt-emp-val[data-col]::before { content:attr(data-col); display:block; font-size:11px; font-weight:600; color:var(--brand-light); }
    .nt-emp-linha > a { grid-column:1 / -1; justify-self:start; }
    .nt-emp-corpo { padding-left:16px; }
  }
  /* as notas da empresa: a tabela rola de lado no celular (regra 2a: fora do cartão) */
  .nt-tab { overflow-x:auto; margin-top:8px; }
  table.nt { border-collapse:collapse; width:100%; font-size:12.5px; min-width:1150px; }
  table.nt th { text-align:left; color:var(--brand-light); font-weight:600; font-size:11px; padding:6px 8px; border-bottom:1px solid var(--line); white-space:nowrap; vertical-align:bottom; }
  table.nt td { padding:6px 8px; border-bottom:1px solid var(--line); color:var(--text); vertical-align:top; }
  table.nt th.num, table.nt td.num { text-align:right; font-variant-numeric:tabular-nums; white-space:nowrap; }
  table.nt td small { color:var(--text-muted); display:block; }
  table.nt td small.nt-warn { color:var(--warn); }
  table.nt tfoot td { font-weight:600; border-bottom:none; }
  table.nt tr.nt-canc td { color:var(--text-muted); }
  table.nt tr.nt-canc td.num { text-decoration:line-through; }
  table.nt td.nt-chave { font-size:11px; color:var(--text-muted); letter-spacing:.02em; user-select:all; overflow-wrap:anywhere; max-width:150px; }
  table.nt td.nt-xml { white-space:nowrap; }
  table.nt td.nt-xml a { color:var(--brand-light); }
  .nt-nota { font-size:12.5px; color:var(--text-muted); margin:10px 0 0; line-height:1.5; }
  .nt-nota.nt-warn { color:var(--warn); }
  /* o que a empresa reteve e tem de recolher (23/12/2026) */
  .nt-sub { font-family:var(--font-display); font-size:14px; font-weight:600; color:var(--text); margin:18px 0 0; }
  table.nt.nt-ret { min-width:620px; }
  table.nt.nt-ret tr.nt-falta td:last-child { color:var(--warn); }
`;

/** Monta a tela no <main id="ntApp"> da página. tipo: 'tomadas' | 'prestadas'. */
export async function initNfse({ tipo = 'tomadas' } = {}) {
  const tela = telaDe(tipo);
  const tx = TEXTOS[tela.id];
  if (!document.getElementById('ntCss')) {
    const st = document.createElement('style');
    st.id = 'ntCss';
    st.textContent = ESTILO;
    document.head.appendChild(st);
  }
  $('ntApp').innerHTML = `
    <div class="page-header">
      <div class="breadcrumb">
        <a href="index.html">Painel central</a>
        <span class="breadcrumb-sep">/</span>
        <a href="fiscal.html">Fiscal</a>
        <span class="breadcrumb-sep">/</span>
        <span>${esc(tela.titulo)}</span>
      </div>
      <div class="eyebrow">Fiscal</div>
      <h1>${esc(tela.titulo)}</h1>
      <p>${esc(tx.intro)}</p>
    </div>

    <section class="nt-sec" aria-label="O mês e o que mostrar">
      <div class="nt-topo">
        <div>
          <label for="mes">Competência</label>
          <div class="nt-mes-nav">
            <button class="btn btn-ghost btn-sm" id="mesAntes" aria-label="Mês anterior">‹</button>
            <input type="month" class="input" id="mes">
            <button class="btn btn-ghost btn-sm" id="mesDepois" aria-label="Mês seguinte">›</button>
          </div>
        </div>
        <div class="nt-busca">
          <label for="busca">Buscar</label>
          <input type="search" class="input" id="busca" placeholder="${esc(tx.busca)}" autocomplete="off">
        </div>
      </div>
      <p class="nt-leitura" id="leitura" role="status"></p>
      <div class="fa-focus" id="focos" role="group" aria-label="Mostrar"></div>
      <p class="nt-resumo" id="resumo"></p>
    </section>

    <div id="lista" aria-live="polite"></div>`;

  let comp = null;
  let foco = 'todas';
  let grupos = [];
  let falhou = false;   // a última leitura falhou: o aviso fica no lugar da lista (a regra 2f)
  let semConferencia = false;   // a conferência (o Domínio, a Receita) não veio: as notas aparecem sem ela
  let idDaReinf = null;   // a obrigação da EFD-Reinf, pro caminho de quem não a tem
  const focos = focosDe(tela.id);
  let itensPorNota = new Map();
  const abertas = new Set();

  // ---------- a leitura ----------
  async function carregar(){
    const alvo = comp, lim = limitesDoMes(alvo);
    $('lista').innerHTML = '<div class="nt-vazio"><span class="spinner spinner-sm"></span> Carregando as notas de ' + esc(mesPorExtenso(alvo)) + '…</div>';
    const notasDoTipo = cols => supabase.from('nf_documentos').select(cols).eq('modelo', 'nfse').eq('tipo', tela.tipo);
    const [comC, semC, lei, emi, portal] = await Promise.all([
      // as do mês pela competência; e a nota importada antes, sem ela, pela emissão
      semRejeitar(supabase.todasLinhas(() => notasDoTipo(COLS_NOTA).gte('data_competencia', lim.de).lte('data_competencia', lim.ate).order('id'))),
      semRejeitar(supabase.todasLinhas(() => notasDoTipo(COLS_NOTA).is('data_competencia', null).gte('data_emissao', lim.de).lte('data_emissao', lim.ate).order('id'))),
      semRejeitar(supabase.todasLinhas(() => supabase.from('nfse_empresas').select('cliente_id, situacao, via, erro, consultado_em, lido_em').order('cliente_id'))),
      // as emitidas no mês, de qualquer competência: o XML no Drive fica na pasta do mês da emissão
      semRejeitar(supabase.todasLinhas(() => notasDoTipo('id, cliente_id, status, xml_drive').gte('data_emissao', lim.de).lte('data_emissao', lim.ate).order('id'))),
      // em dezembro de 2026 e janeiro de 2027: as notas do site do portal com a chave nova já chegaram? (a que falha não avisa nada)
      mesDaChaveNova(alvo) ? chegadaDoPortal(supabase).then(chegou => ({ chegou }), () => null) : null
    ]);
    if (alvo !== comp) return;
    if (comC.error || semC.error) return falha(alvo);
    // a leitura do Ambiente Nacional que não se lê não para a tela: as notas aparecem sem ela
    const leituras = lei.error ? [] : (lei.data || []);
    const notas = [...(comC.data || []), ...(semC.data || [])];
    const ids = [...new Set([...notas.map(d => d.cliente_id), ...leituras.map(l => l.cliente_id)])];
    const clientes = [];
    for (let i = 0; i < ids.length; i += 100) {
      const r = await semRejeitar(supabase.from('clientes').select('id, nome_principal, nome_fantasia, documento, regime_tributario, drive_folder_id, drive_folder_url').in('id', ids.slice(i, i + 100)));
      if (alvo !== comp) return;
      if (r.error) return falha(alvo);
      clientes.push(...(r.data || []));
    }
    // o serviço de cada nota (o item: o código e a descrição)
    itensPorNota = new Map();
    const docIds = notas.map(d => d.id);
    for (let i = 0; i < docIds.length; i += 200) {
      const r = await semRejeitar(supabase.from('nf_itens').select('documento_id, codigo, descricao').in('documento_id', docIds.slice(i, i + 200)));
      if (!r.error) (r.data || []).forEach(it => { if (!itensPorNota.has(it.documento_id)) itensPorNota.set(it.documento_id, it); });
    }
    if (alvo !== comp) return;
    // o XML no Drive que não se lê não para a tela: as notas aparecem sem o caminho
    const novos = porEmpresa(notas, clientes, leituras, { emitidas: emi.error ? null : (emi.data || []), comp: alvo });
    const conferiu = await (tela.id === 'prestadas' ? conferirComODominio(novos, alvo) : conferirAsRetencoes(novos, alvo));
    if (alvo !== comp) return;
    grupos = novos;
    falhou = false;
    semConferencia = !conferiu;
    mostrarLeitura(leituras, lei.error, emi.error, alvo, portal ? avisoDoPortal(leituras, alvo, portal.chegou) : '');
    desenhar();
  }

  // as prestadas contra a receita de serviços do mês no Domínio (23/12/2026). true = conferiu; false = não deu pra ler
  async function conferirComODominio(lista, mes){
    const [dom, car] = await Promise.all([
      semRejeitar(supabase.todasLinhas(() => supabase.from('dominio_mensal').select('codigo, cliente_id, receita_servicos, receita_bruta, receita_simples').eq('competencia', mes).not('cliente_id', 'is', null).order('codigo'))),
      semRejeitar(supabase.todasLinhas(() => supabase.from('carteira_info').select('cliente_id, entrada').order('cliente_id')))
    ]);
    if (dom.error || car.error) return false;
    const la = servicosNoDominio(dom.data), entrada = new Map((car.data || []).map(c => [c.cliente_id, c.entrada]));
    lista.forEach(g => {
      g.dominio = contraODominio({ notas: g.resumo.notas, valor: g.resumo.valor, lida: g.leitura.chave === 'ok', dominio: la.get(g.id) || null,
        comp: mes, hoje: hojeLocal(), entrada: entrada.get(g.id) || null });
      g.difere = difereDoDominio(g.dominio);
    });
    return true;
  }

  // as tomadas: o que cada empresa reteve (as notas emitidas nos 12 meses até o da tela), o pagamento que a Receita mostra
  // e a EFD-Reinf em Obrigações fiscais (23/12/2026). true = conferiu; false = não deu pra ler
  async function conferirAsRetencoes(lista, mes){
    const de = inicioDasRetencoes(mes) + '-01', ate = limitesDoMes(mes).ate;
    if (ate < de) return true;
    const [ret, obr] = await Promise.all([
      semRejeitar(supabase.todasLinhas(() => supabase.from('nf_documentos').select('id, cliente_id, status, data_emissao, ret_inss, ret_irrf, ret_pcc')
        .eq('modelo', 'nfse').eq('tipo', tela.tipo).gte('data_emissao', de).lte('data_emissao', ate).or('ret_inss.gt.0,ret_irrf.gt.0,ret_pcc.gt.0').order('id'))),
      semRejeitar(supabase.from('obrigacoes_fiscais').select('id, nome'))
    ]);
    if (ret.error || obr.error) return false;
    const porEmp = new Map();
    (ret.data || []).forEach(d => { if (!porEmp.has(d.cliente_id)) porEmp.set(d.cliente_id, []); porEmp.get(d.cliente_id).push(d); });
    const quem = lista.filter(g => porEmp.has(g.id)).map(g => g.id);
    if (!quem.length) return true;
    const daReinf = (obr.data || []).filter(o => /REINF/i.test(o.nome || '')).map(o => o.id);
    idDaReinf = daReinf[0] || null;
    const [rec, pag, vin] = await Promise.all([
      semRejeitar(supabase.from('receita_empresas').select('cliente_id, pagamentos_ate').in('cliente_id', quem)),
      semRejeitar(supabase.todasLinhas(() => supabase.from('receita_pagamentos').select('cliente_id, numero_documento, arrecadado_em, partes').in('cliente_id', quem).gte('arrecadado_em', de).order('cliente_id').order('numero_documento'))),
      daReinf.length ? semRejeitar(supabase.from('cliente_obrigacoes').select('cliente_id, obrigacao_id, ativo').in('cliente_id', quem).in('obrigacao_id', daReinf)) : { data: null, error: null }
    ]);
    if (rec.error || pag.error || vin.error) return false;
    const ateQuando = new Map((rec.data || []).map(r => [r.cliente_id, r.pagamentos_ate]));
    const comReinf = vin.data ? new Set(vin.data.filter(v => v.ativo).map(v => v.cliente_id)) : null;
    lista.forEach(g => {
      if (!porEmp.has(g.id)) return;
      g.retencoes = conferirRetencoes(porEmp.get(g.id), { regime: g.cliente && g.cliente.regime_tributario, reinf: comReinf ? comReinf.has(g.id) : null,
        guias: (pag.data || []).filter(p => p.cliente_id === g.id), ate: ateQuando.get(g.id) || null, hoje: hojeLocal() });
    });
    return true;
  }

  // a leitura das notas ou das empresas que falha não vira "Nenhuma nota" (a regra 2f): o aviso no lugar da lista, com o
  // Tentar de novo, e os números com o traço (antes, a mensagem do banco, em inglês)
  function falha(alvo){
    falhou = true;
    grupos = [];
    $('focos').innerHTML = focos.map(f => `<button type="button" class="fa-focus-card${f.id === foco ? ' is-active' : ''}" data-foco="${f.id}" aria-pressed="${f.id === foco}" disabled><span class="fc-num">—</span><span class="fc-lbl">${esc(f.rotulo)}</span></button>`).join('');
    $('resumo').textContent = '';
    $('leitura').textContent = '';
    $('leitura').classList.remove('nt-warn');
    $('lista').innerHTML = avisoDaLeitura('as notas de ' + mesPorExtenso(alvo), true);
  }

  function mostrarLeitura(leituras, erro, erroXml, mes, doPortal){
    const el = $('leitura');
    el.classList.remove('nt-warn');
    const xml = (erroXml ? ' Não consegui ler onde estão os XML no Drive: as notas aparecem sem o caminho.' : '')
      + (semConferencia ? (tela.id === 'prestadas' ? ' Não consegui conferir as notas com o Domínio agora.' : ' Não consegui conferir as retenções com a Receita agora.') : '');
    if (xml) el.classList.add('nt-warn');
    if (erro) { el.textContent = 'Não consegui ler quais empresas o Ambiente Nacional já leu: as notas aparecem sem isso.' + xml; el.classList.add('nt-warn'); return; }
    if (!leituras.length) {
      el.textContent = 'A ponte ainda não leu o Ambiente Nacional: as notas aparecem aqui depois da primeira leitura (todo dia às 7h, no PC do escritório).' + xml;
      el.classList.add('nt-warn'); return;
    }
    const ultima = leituras.map(l => l.consultado_em).filter(Boolean).sort().pop();
    const ok = leituras.filter(l => leituraCobre(l, mes)).length;
    if (doPortal) el.classList.add('nt-warn');
    el.textContent = `Última leitura do Ambiente Nacional: ${dataHora(ultima)}. ${ok} de ${leituras.length} empresas lidas; as outras estão em "Sem a leitura".` + (doPortal ? ' ' + doPortal : '') + xml;
  }

  // ---------- o desenho ----------
  function desenhar(){
    if (falhou) return;   // o aviso fica até a leitura dar certo
    const n = contarFocos(grupos, focos);
    if (semConferencia) focos.filter(f => f.aviso).forEach(f => { n[f.id] = '—'; });
    $('focos').innerHTML = focos.map(f => `<button type="button" class="fa-focus-card${f.id === foco ? ' is-active' : ''}${(f.id === 'sem_leitura' || f.aviso) && n[f.id] > 0 ? ' fc-warn' : ''}" data-foco="${f.id}" aria-pressed="${f.id === foco}"><span class="fc-num">${n[f.id]}</span><span class="fc-lbl">${esc(f.rotulo)}</span></button>`).join('');
    $('focos').querySelectorAll('[data-foco]').forEach(b => b.addEventListener('click', () => { foco = b.dataset.foco; noEndereco(); desenhar(); }));
    const lista = filtrar(grupos, foco, $('busca').value, tela.id);
    // o resumo do mês (as notas que contam: a cancelada fica fora)
    const todas = grupos.flatMap(g => g.notas).filter(conta);
    const ret = todas.reduce((s, d) => { const r = retencoes(d); s.iss += r.iss || 0; s.fed += (r.irrf || 0) + (r.inss || 0) + (r.pcc || 0); return s; }, { iss: 0, fed: 0 });
    ret.iss = Math.round(ret.iss * 100) / 100; ret.fed = Math.round(ret.fed * 100) / 100;
    $('resumo').textContent = todas.length
      ? `${mesPorExtenso(comp)}: ${plural(todas.length, 'nota', 'notas')} de ${plural(grupos.filter(g => g.resumo.notas).length, 'empresa', 'empresas')}, ${brl(todas.reduce((s, d) => s + (Number(d.valor_total) || 0), 0))}; ${todas.filter(temRetencao).length} com retenção (ISS retido ${brl(ret.iss)}, federais retidos ${brl(ret.fed)}); ${plural(todas.filter(emitidaDepois).length, 'emitida', 'emitidas')} depois do mês.`
      : '';
    if (!lista.length) {
      const vazio = foco === 'sem_leitura' ? 'Todas as empresas da lista foram lidas no Ambiente Nacional.'
        : foco === 'retencao' ? 'Nenhuma nota com retenção em ' + mesPorExtenso(comp) + '.'
        : foco === 'depois' ? 'Nenhuma nota emitida depois do mês em ' + mesPorExtenso(comp) + '.'
        : $('busca').value.trim() ? 'Nada com essa busca.'
        : foco === 'dominio' ? (semConferencia ? 'Não consegui conferir as notas com o Domínio agora.'
          : comp < DESDE ? 'A conferência com o Domínio começa em ' + mesPorExtenso(DESDE) + ': de antes, o sistema não tem todas as notas.'
          : hojeLocal() <= prazoDoPgdas(comp) ? `${comMaiuscula(mesPorExtenso(comp))} ainda está em fechamento: a conferência com o Domínio começa depois do prazo do PGDAS, ${dia(prazoDoPgdas(comp))}.`
          : 'As notas de ' + mesPorExtenso(comp) + ' batem com os serviços do Domínio.')
        : foco === 'recolher' ? (semConferencia ? 'Não consegui conferir as retenções com a Receita agora.'
          : 'Nenhuma retenção sem o pagamento na Receita, nem empresa que reteve sem a EFD-Reinf ligada.')
        : $('busca').value.trim() ? 'Nada com essa busca.' : tx.nenhuma + ' em ' + mesPorExtenso(comp) + '.';
      $('lista').innerHTML = '<div class="nt-emps"><div class="nt-vazio">' + esc(vazio) + '</div></div>';
      return;
    }
    $('lista').innerHTML = '<div class="nt-emps" role="list"><div class="nt-emp-linha nt-emps-cab" aria-hidden="true"><span>Empresa</span><span class="num">Notas</span><span class="num">Valor</span><span class="num">Retido</span><span></span></div>'
      + lista.map(linhaDaEmpresa).join('') + '</div>';
    $('lista').querySelectorAll('.nt-emp').forEach(el => {
      const abrir = () => alternar(el.dataset.id);
      el.querySelector('.nt-emp-linha').addEventListener('click', e => { if (e.target.closest('a') || getSelection().toString()) return; abrir(); });
    });
  }

  function linhaDaEmpresa(g){
    const c = g.cliente || {};
    const r = g.resumo;
    const aberta = abertas.has(g.id);
    const xml = textoDoDrive(g.drive, comp);
    const reinf = g.retencoes && g.retencoes.semReinf && idDaReinf ? ` <a href="fiscal-obrigacoes.html?obrigacao=${encodeURIComponent(idDaReinf)}&faltam=1">Ligar a EFD-Reinf</a>` : '';
    const conferencia = g.difere ? esc(g.dominio.texto) : g.retencoes && g.retencoes.pendente ? esc(g.retencoes.texto) + reinf : '';
    const tags = [
      g.dominio && g.dominio.chave === 'igual' ? `<span class="nt-tag nt-tag-ok" title="${esc(comMaiuscula(g.dominio.texto))}">✓ bate com o Domínio</span>` : '',
      r.comRetencao ? `<span class="nt-tag nt-tag-ret">${r.comRetencao} com retenção</span>` : '',
      r.depois ? `<span class="nt-tag nt-tag-warn">${plural(r.depois, 'emitida', 'emitidas')} depois do mês</span>` : '',
      r.canceladas ? `<span class="nt-tag">${plural(r.canceladas, 'cancelada', 'canceladas')}</span>` : '',
      r.porEmissao ? `<span class="nt-tag">${r.porEmissao} sem a competência (pela emissão)</span>` : ''
    ].join('');
    return `<div class="nt-emp${aberta ? ' is-open' : ''}" role="listitem" data-id="${esc(g.id)}">
      <div class="nt-emp-linha">
        <div class="nt-emp-nome">
          <button type="button" aria-expanded="${aberta}" aria-controls="corpo-${esc(g.id)}">${esc(nomeDaEmpresa(g.cliente))}</button>
          ${c.documento ? `<small>${esc(formatDocumento(c.documento))}</small>` : ''}
          <small class="${g.leitura.chave === 'ok' ? '' : 'nt-warn'}">${esc(g.leitura.texto)}</small>
          ${xml.texto ? `<small class="nt-drive${xml.aviso ? ' nt-warn' : ''}">${esc(xml.texto)}${xml.link ? ` <a href="${esc(xml.link)}" target="_blank" rel="noopener noreferrer" title="${esc('A pasta do mês no Drive da empresa (' + caminhoDoXml(tela.id) + ')')}">Abrir a pasta ↗</a>` : ''}</small>` : ''}
          ${conferencia ? `<small class="nt-conf nt-warn">${conferencia}</small>` : ''}
          ${tags ? `<div class="nt-tags">${tags}</div>` : ''}
        </div>
        <span class="nt-emp-val" data-col="Notas">${r.notas}</span>
        <span class="nt-emp-val" data-col="Valor">${brl(r.valor)}</span>
        <span class="nt-emp-val" data-col="Retido">${r.retido ? brl(r.retido) : '—'}</span>
        ${g.cliente ? `<a href="clientes/editar.html?id=${encodeURIComponent(g.id)}">Abrir a ficha</a>` : '<span></span>'}
      </div>
      <div class="nt-emp-corpo" id="corpo-${esc(g.id)}"${aberta ? '' : ' hidden'}>${aberta ? tabelaDasNotas(g) : ''}</div>
    </div>`;
  }

  function alternar(id){
    const el = document.querySelector(`.nt-emp[data-id="${CSS.escape(id)}"]`);
    if (!el) return;
    const corpo = el.querySelector('.nt-emp-corpo'), btn = el.querySelector('.nt-emp-nome button');
    if (abertas.has(id)) { abertas.delete(id); corpo.hidden = true; el.classList.remove('is-open'); btn.setAttribute('aria-expanded', 'false'); return; }
    abertas.add(id);
    const g = grupos.find(x => x.id === id);
    corpo.innerHTML = g ? tabelaDasNotas(g) : '';
    corpo.hidden = false; el.classList.add('is-open'); btn.setAttribute('aria-expanded', 'true');
  }

  const valor = v => v == null ? '—' : brl(v);

  // o mês do Domínio que ainda está em fechamento (as notas de agora contra o que já entrou lá)
  const emFechamento = g => g.dominio && g.dominio.chave === 'aberto' ? `<p class="nt-nota">${esc(g.dominio.texto)}</p>` : '';

  // o que a empresa reteve e tem de recolher: o do mês da tela e, dos outros, o que a Receita ainda não mostra pago
  const RESOLVIDO = ['pago', 'pequeno', 'nao_retem'];
  function blocoDasRetencoes(g){
    if (!g.retencoes) return '';
    const itens = g.retencoes.itens.filter(x => x.mes === comp || !RESOLVIDO.includes(x.situacao.chave));
    if (!itens.length) return '';
    const mes = m => m.slice(5, 7) + '/' + m.slice(0, 4);
    return `<h3 class="nt-sub">O que a empresa reteve e tem de recolher</h3>
    <div class="nt-tab"><table class="nt nt-ret">
      <thead><tr><th>Imposto</th><th>Notas emitidas em</th><th class="num">Retido</th><th>Vencimento</th><th>Na Receita</th></tr></thead>
      <tbody>${itens.map(x => `<tr${['sem_pagamento', 'parte'].includes(x.situacao.chave) ? ' class="nt-falta"' : ''}><td>${esc(TRIBUTOS[x.tributo].nome)}</td><td>${esc(mes(x.mes))}${x.notas > 1 ? ` <small>${x.notas} notas</small>` : ''}</td><td class="num">${brl(x.valor)}</td><td>${x.situacao.chave === 'nao_retem' ? '—' : esc(dia(x.vence))}</td><td>${esc(comMaiuscula(x.situacao.texto))}</td></tr>`).join('')}</tbody>
    </table></div>
    <p class="nt-nota">Quem contrata recolhe o que reteve até o dia 20 do mês seguinte (ou o dia útil antes): o INSS conta da emissão da nota; o IR e as contribuições, do pagamento ao prestador. Os três vão na EFD-Reinf, até o dia 15. A Receita é a consulta da ponte, pelo código e pelo mês da guia; o que os outros meses têm pago não aparece aqui.</p>`;
  }

  function tabelaDasNotas(g){
    if (!g.notas.length) return '<p class="nt-nota">' + esc(tx.nenhuma) + ' nesta competência.</p>' + emFechamento(g) + blocoDasRetencoes(g);
    const linhas = g.notas.map(d => {
      const r = retencoes(d), p = contraparte(d, tela.id), it = itensPorNota.get(d.id) || {}, x = xmlDaNota(d);
      const c = competenciaDa(d);
      const marcas = [
        c.porEmissao ? '<small>sem a competência na nota: pela emissão</small>' : `<small>competência ${esc(dia(d.data_competencia))}</small>`,
        emitidaDepois(d) ? '<small class="nt-warn">emitida depois do mês</small>' : '',
        d.status === 'cancelada' ? '<small class="nt-warn">cancelada</small>' : ''
      ].join('');
      const onde = tela.lado === 'emit' ? [d.emit_municipio, d.emit_uf] : [d.dest_uf === 'EX' ? '' : d.dest_uf];
      const lugar = onde.filter(Boolean).join('/');
      return `<tr${conta(d) ? '' : ' class="nt-canc"'}>
        <td>${esc(dia(d.data_emissao))}${marcas}</td>
        <td>${esc(d.numero || '')}${d.serie ? `<small>série ${esc(d.serie)}</small>` : ''}</td>
        <td>${esc(p.nome)}<small>${esc(p.doc)}${lugar ? (p.doc ? ' · ' : '') + esc(lugar) : ''}</small></td>
        <td>${esc(it.descricao || '')}${it.codigo ? `<small>${esc(it.codigo)}</small>` : ''}</td>
        <td class="num">${brl(d.valor_total)}</td>
        <td class="num">${valor(r.iss)}${textoDoIss(d) ? `<small>${esc(textoDoIss(d))}</small>` : ''}</td>
        <td class="num">${valor(r.irrf)}</td>
        <td class="num">${valor(r.inss)}</td>
        <td class="num">${valor(r.pcc)}${textoDoPcc(d) ? `<small>${esc(textoDoPcc(d))}</small>` : ''}</td>
        <td class="num">${valor(r.total)}${r.semTributo ? `<small class="nt-warn">${brl(r.semTributo)} sem o tributo na nota</small>` : ''}</td>
        <td class="nt-xml">${x ? `<a href="${esc(x.link)}" target="_blank" rel="noopener noreferrer">No Drive ↗</a>${x.cancelada ? '<small>na pasta CANCELADAS</small>' : ''}` : '<span title="O XML desta nota ainda não está no Drive">—</span>'}</td>
        <td class="nt-chave">${esc(d.chave)}</td>
      </tr>`;
    }).join('');
    const t = g.resumo;
    return `<div class="nt-tab"><table class="nt">
      <thead><tr><th>Emissão</th><th>Número</th><th>${esc(tela.parte)}</th><th>Serviço</th><th class="num">Valor</th><th class="num">ISS retido</th><th class="num">IRRF</th><th class="num">INSS</th><th class="num">PIS, Cofins e CSLL</th><th class="num">Total retido</th><th>XML</th><th>Chave</th></tr></thead>
      <tbody>${linhas}</tbody>
      <tfoot><tr><td colspan="4">${plural(t.notas, 'nota', 'notas')}${t.canceladas ? ` (fora ${plural(t.canceladas, 'cancelada', 'canceladas')})` : ''}</td><td class="num">${brl(t.valor)}</td><td class="num">${brl(t.iss)}</td><td class="num">${brl(t.irrf)}</td><td class="num">${brl(t.inss)}</td><td class="num">${brl(t.pcc)}</td><td class="num">${brl(t.total)}</td><td></td><td></td></tr></tfoot>
    </table></div>
    <p class="nt-nota">${esc(tx.retencoes)} O PIS, a Cofins e a CSLL retidos vêm somados num valor só, com quais foram retidos embaixo. "Emitida depois do mês": a nota saiu depois do último dia do mês da competência. O XML de cada nota fica no Drive da empresa, em ${esc(caminhoDoXml(tela.id))} (a cancelada, na pasta CANCELADAS do mês).</p>${emFechamento(g)}${blocoDasRetencoes(g)}`;
  }

  // o mês e o foco no endereço: recarregar (ou mandar o link) abre no mesmo recorte
  function noEndereco(){
    const u = new URL(location.href); u.searchParams.set('competencia', comp);
    if (foco === 'todas') u.searchParams.delete('foco'); else u.searchParams.set('foco', foco);
    history.replaceState(null, '', u);
  }
  function trocarMes(novo){
    comp = novo; $('mes').value = comp;
    noEndereco();
    carregar();
  }

  // ---------- início ----------
  try {
    const u = await getCurrentUser();
    if (u) {
      const nome = u.user_metadata?.full_name || u.email?.split('@')[0] || 'Usuário';
      $('userName').textContent = nome; $('userAvatar').textContent = nome.charAt(0).toUpperCase();
    }
  } catch (e) {}
  $('btnLogout').addEventListener('click', signOut);
  const q = new URLSearchParams(location.search);
  comp = mesValido(q.get('competencia')) ? q.get('competencia') : competenciaPadrao(hojeLocal());
  if (focos.some(f => f.id === q.get('foco'))) foco = q.get('foco');
  const empresa = q.get('empresa');
  if (empresa) abertas.add(empresa);
  $('mes').value = comp;
  $('mes').addEventListener('change', () => { if (mesValido($('mes').value)) trocarMes($('mes').value); });
  $('mesAntes').addEventListener('click', () => trocarMes(mesVizinho(comp, -1)));
  $('mesDepois').addEventListener('click', () => trocarMes(mesVizinho(comp, 1)));
  $('busca').addEventListener('input', desenhar);
  ouvirTentar($('lista'), carregar);
  window.addEventListener('online', () => { if (falhou) carregar(); });
  await carregar();
  if (empresa) document.querySelector(`.nt-emp[data-id="${CSS.escape(empresa)}"]`)?.scrollIntoView({ block: 'start' });
}
