// =====================================================================
// MACEDO & REIS — Tarefas recorrentes por setor ("rotinas com empresas")
// Um módulo só pra todos os setores — decisão do Samuel (29/09/2026): "os setores seguirem a mesma lógica".
// Nasceu como a tela do DP (dp-regras.html, 25/09/2026); cada setor tem uma página curtinha que chama
// initRotinasSetor({ setor, nomeSetor, hub, equipe }).
//
// A rotina é só um nome (rotinas_modelo). Cada empresa vinculada (tarefas_recorrentes) tem a sua
// periodicidade, data e responsável. As tarefas nascem sozinhas: gerar_tarefas_recorrentes() no banco,
// pg_cron diário — vale pra qualquer setor. Recorrências criadas pela Nova tarefa ("Repetir") ou pela Análise fiscal
// ("Gerar tarefas recorrentes") aparecem como rotinas "avulsas", com a opção "transformar em rotina".
// =====================================================================
import { supabase, getCurrentUser, signOut } from './supabase.js';
import { perguntar, pedirTexto } from './dialogos.js';   // as perguntas e os avisos com a cara do sistema (23/12/2026)
import { hojeLocal } from './utils.js';
import { somaDias, fmtData } from './rescisao-datas.js';
import { nesimoDiaUtil } from './dias-uteis.js';
import { saiuDaEquipe } from './equipe.js';
import { erroEmPortugues } from './erro-banco.js';   // o erro do banco em português (20/12/2026)
import { plural } from './plural.js';

const CSS = `
  .rv { display:grid; grid-template-columns:minmax(240px, 320px) minmax(0, 1fr); gap:16px; align-items:start; }
  .rv-lista { background:var(--fill-1); border:1px solid var(--line); border-radius:12px; padding:8px; }
  .rv-lista-head { display:flex; justify-content:space-between; align-items:center; padding:6px 8px 10px; }
  .rv-lista-head b { font-size:11px; letter-spacing:.06em; text-transform:uppercase; color:var(--text-muted); }
  .rv-item { display:flex; justify-content:space-between; gap:8px; align-items:center; width:100%; text-align:left; background:none; border:1px solid transparent; border-radius:8px; padding:8px 10px; color:var(--text); font:inherit; font-size:13px; cursor:pointer; }
  .rv-item:hover { background:var(--fill-2); }
  .rv-item.on { background:var(--fill-3); border-color:var(--line); }
  .rv-item .n { flex:none; font-size:11px; color:var(--text-muted); background:var(--fill-2); border-radius:999px; padding:1px 7px; }
  .rv-painel { background:var(--fill-1); border:1px solid var(--line); border-radius:12px; padding:14px 16px; min-height:240px; }
  .rv-top { display:flex; gap:10px; align-items:center; flex-wrap:wrap; margin-bottom:12px; }
  .rv-top h2 { margin:0; font-size:17px; color:var(--text); flex:1 1 auto; }
  .rv-top .acoes { display:flex; gap:6px; flex-wrap:wrap; }
  .rv-tab { width:100%; border-collapse:collapse; font-size:13px; }
  .rv-tab th { text-align:left; font-size:11px; font-weight:600; text-transform:uppercase; letter-spacing:.05em; color:var(--text-muted); padding:6px 8px; border-bottom:1px solid var(--line); }
  .rv-tab td { padding:8px; border-bottom:1px solid var(--line); color:var(--text); vertical-align:middle; }
  .rv-tab tr:hover td { background:var(--fill-2); }
  .rv-tab .dim { color:var(--text-muted); }
  .rv-tab input[type=checkbox] { accent-color:var(--ok); width:15px; height:15px; }
  .rv-vazio { color:var(--text-muted); font-size:13px; padding:18px 4px; }
  .rv-msg { font-size:12.5px; margin:8px 0 0; min-height:18px; }
  .btn-link { background:none; border:none; color:var(--brand-light); cursor:pointer; font:inherit; font-size:12px; padding:2px 4px; }
  .btn-link:hover { text-decoration:underline; }
  #rvOv { position:fixed; inset:0; background:var(--overlay); display:none; align-items:center; justify-content:center; padding:20px; z-index:1000; }
  #rvOv.on { display:flex; }
  #rvOv .box { width:100%; max-width:560px; background:var(--surface); border:1px solid var(--fill-3); border-radius:14px; max-height:92vh; max-height:min(92vh, 100%); display:flex; flex-direction:column; }
  #rvOv .hd { padding:16px 20px; border-bottom:1px solid var(--line); display:flex; justify-content:space-between; align-items:center; }
  #rvOv .hd h3 { margin:0; font-size:16px; color:var(--text); }
  #rvOv .bd { padding:16px 20px; overflow:auto; display:flex; flex-direction:column; gap:12px; }
  #rvOv .bd > * { flex-shrink:0; }
  #rvOv .ft { padding:14px 20px; border-top:1px solid var(--line); display:flex; justify-content:flex-end; gap:8px; }
  #rvOv label.f { display:flex; flex-direction:column; gap:5px; font-size:12.5px; color:var(--brand-light); }
  #rvOv .row { display:grid; grid-template-columns:1fr 1fr; gap:12px; }
  #rvOv .dica { font-size:12px; color:var(--text-dim); }
  .rv-res { border:1px solid var(--fill-3); border-radius:10px; overflow:auto; max-height:240px; background:var(--surface-2); }
  .rv-res button { display:block; width:100%; text-align:left; background:none; border:none; border-bottom:1px solid var(--line); color:var(--text); font:inherit; font-size:13px; padding:8px 12px; cursor:pointer; }
  .rv-res button:hover:not(:disabled) { background:var(--fill-2); }
  .rv-res button small { display:block; color:var(--text-dim); font-size:11px; }
  .rv-res button.ja { color:var(--text-dim); cursor:default; }
  @media (max-width:860px) { .rv { grid-template-columns:1fr; } #rvOv .row { grid-template-columns:1fr; } }
`;

const EQUIPE_PADRAO = ['Thalia', 'Vitória', 'Adaini', 'Samuel', 'Diego', 'Edna'];
const MESES = ['', 'jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

export function initRotinasSetor(cfg) {
  const C = {
    raiz: 'rvRaiz',
    equipe: EQUIPE_PADRAO,
    dicaObs: '— opcional; vai na descrição da tarefa',
    ...cfg
  };
  if (!C.setor || !C.nomeSetor || !C.hub) throw new Error('initRotinasSetor: informe setor, nomeSetor e hub');
  const SETOR = C.setor;
  const EQUIPE = C.equipe.filter(n => !saiuDaEquipe(n));   // a lista da página, sem quem saiu do escritório
  const $ = id => document.getElementById(id);
  const esc = t => String(t == null ? '' : t).replace(/[&<>"]/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]));
  const fdata = d => d ? String(d).slice(0, 10).split('-').reverse().join('/') : '—';
  let rotinas = [], vinculos = [], proximas = {}, sel = null, marcados = new Set();
  let modo = 'vincular', alvo = [], clis = [], timer = null;

  // ---------- estrutura da tela ----------
  if (!document.getElementById('rvCss')) {
    const st = document.createElement('style'); st.id = 'rvCss'; st.textContent = CSS; document.head.appendChild(st);
  }
  // embutido (09/11/2026): a aba "Recorrentes" da tela de Tarefas do setor (tarefas-abas.js) — sem o cabeçalho da
  // página, que já é o da tela de Tarefas, e sem o "Sair" e o nome no alto, que a tela de Tarefas já liga.
  const explica = 'A rotina é só o nome. Em cada uma, vincule as empresas — várias de uma vez — com a periodicidade, a data e o responsável de cada vínculo. As tarefas nascem sozinhas na agenda do responsável, na data certa.';
  $(C.raiz).innerHTML = (C.embutido
    ? `<p style="margin:0 0 14px;color:var(--text-muted);font-size:13.5px;max-width:860px;">${esc(explica)} A criada pelo botão "Nova tarefa", no tipo "Tarefa recorrente", aparece aqui como avulsa.</p>`
    : `
      <div class="page-header">
        <div class="breadcrumb">
          <a href="index.html">Painel central</a><span class="breadcrumb-sep">/</span>
          <a href="${esc(C.hub)}">${esc(C.nomeSetor)}</a><span class="breadcrumb-sep">/</span>
          <span>Tarefas recorrentes</span>
        </div>
        <div class="eyebrow">Recorrência</div>
        <h1>Tarefas recorrentes</h1>
        <p>${esc(explica)}</p>
      </div>
`) + `

      <div class="rv">
        <div class="rv-lista">
          <div class="rv-lista-head"><b>Rotinas</b><button class="btn btn-ghost btn-sm" id="rvNova">+ Rotina</button></div>
          <div id="rvRotinas"><div class="rv-vazio">Carregando…</div></div>
        </div>
        <div class="rv-painel" id="rvPainel"><div class="rv-vazio">Escolha uma rotina à esquerda.</div></div>
      </div>`;
  const ov = document.createElement('div');
  ov.id = 'rvOv';
  ov.innerHTML = `
    <div class="box">
      <div class="hd"><h3 id="ovTit">Vincular empresas</h3><button class="btn-link" id="ovX" style="font-size:22px;color:var(--text-muted)">&times;</button></div>
      <div class="bd">
        <div id="ovBusca">
          <label class="f">Empresas <span class="dica">— busque e clique; pode escolher várias</span>
            <input class="input" id="ovCli" placeholder="Buscar por razão, fantasia ou CNPJ… (3+ letras)" autocomplete="off"></label>
          <div class="rv-res" id="ovRes" style="display:none;margin-top:6px"></div>
          <div class="cli-chips" id="ovChips" style="margin-top:8px"></div>
        </div>
        <div class="dica" id="ovAlvo"></div>
        <div class="row">
          <label class="f">Periodicidade
            <select class="input" id="ovPer"><option value="mensal">Todo mês</option><option value="semestral">A cada 6 meses (semestral)</option><option value="anual">Todo ano</option></select></label>
          <label class="f">Responsável
            <select class="input" id="ovResp"></select></label>
        </div>
        <div class="row">
          <label class="f"><span id="ovDiaRot">Dia</span>
            <input class="input" id="ovDia" type="number" min="1" max="31" placeholder="ex.: 20"></label>
          <label class="f" id="ovTipoWrap">Contar
            <select class="input" id="ovTipo"><option value="dia">pelo dia do mês</option><option value="util">pelos dias úteis (ex.: 5º dia útil)</option></select></label>
          <label class="f" id="ovMesWrap">Mês
            <select class="input" id="ovMes">
              <option value="1">Janeiro</option><option value="2">Fevereiro</option><option value="3">Março</option><option value="4">Abril</option>
              <option value="5">Maio</option><option value="6">Junho</option><option value="7">Julho</option><option value="8">Agosto</option>
              <option value="9">Setembro</option><option value="10">Outubro</option><option value="11">Novembro</option><option value="12">Dezembro</option>
            </select></label>
        </div>
        <label id="ovUtilWrap" style="display:flex;gap:8px;align-items:center;font-size:12.5px;color:var(--text-2);cursor:pointer"><input type="checkbox" id="ovUtil" checked> Se cair no fim de semana, vale o próximo dia útil</label>
        <div class="dica" id="ovUtilDica" style="display:none"></div>
        <label class="f">Observação <span class="dica">${esc(C.dicaObs)}</span>
          <input class="input" id="ovObs"></label>
      </div>
      <div class="ft"><button class="btn btn-ghost" id="ovCancelar">Cancelar</button><button class="btn btn-primary" id="ovSalvar">Vincular</button></div>
    </div>`;
  document.body.appendChild(ov);

  const btnSair = $('btnLogout'); if (btnSair && !C.embutido) btnSair.addEventListener('click', signOut);
  (async () => {
    const u = C.embutido ? null : await getCurrentUser();
    if (u && $('userName')) { const n = u.user_metadata?.full_name || u.email?.split('@')[0] || 'Usuário'; $('userName').textContent = n; if ($('userAvatar')) $('userAvatar').textContent = n.charAt(0).toUpperCase(); }
    $('ovResp').innerHTML = '<option value="">— escolha —</option>' + EQUIPE.map(n => `<option>${esc(n)}</option>`).join('');
    await carregar();
  })();

  // a leitura que falha (19/12/2026): fica o que já estava na tela, com o aviso e o "Tentar de novo" — antes a lista
  // vazia dizia "Nenhuma rotina ainda.", e quem lia podia criar de novo uma rotina que já existe
  let falhou = false, proximasLidas = true;
  async function carregar() {
    // as rotinas e as regras soltas do setor vão juntas (20/12/2026: eram uma depois da outra); os vínculos das rotinas
    // esperam a lista delas
    // regras do setor sem rotina (criadas pela Nova tarefa ou pela Análise fiscal): agrupadas pelo título, como rotinas
    // "avulsas"; o rótulo diz de onde vieram (origem 'analise' em todas = da Análise fiscal)
    const [{ data: rs, error: e1 }, { data: soltas, error: e3 }] = await Promise.all([
      supabase.from('rotinas_modelo').select('*').eq('setor', SETOR).eq('ativo', true).order('nome'),
      supabase.from('tarefas_recorrentes').select('*, clientes(nome_principal)').eq('setor', SETOR).is('modelo_id', null).eq('ativo', true),
    ]);
    if (e1) { falhou = true; renderLista(); renderPainel(); return; }
    const novas = (rs || []).map(r => ({ ...r, avulsa: false }));
    const ids = novas.map(r => r.id);
    let novosV = [];
    if (ids.length) {
      const { data: vs, error: e2 } = await supabase.from('tarefas_recorrentes').select('*, clientes(nome_principal)').in('modelo_id', ids).eq('ativo', true);
      if (e2) { falhou = true; renderLista(); renderPainel(); return; }
      novosV = vs || [];
    }
    if (e3) { falhou = true; renderLista(); renderPainel(); return; }
    falhou = false;
    rotinas = novas; vinculos = novosV;
    const porTitulo = {};
    (soltas || []).forEach(v => { (porTitulo[v.titulo] = porTitulo[v.titulo] || []).push(v); });
    Object.entries(porTitulo).forEach(([titulo, vs]) => {
      const id = 'avulsa:' + titulo;
      rotinas.push({ id, nome: titulo, avulsa: true, daAnalise: vs.every(v => v.origem === 'analise') });
      vs.forEach(v => vinculos.push({ ...v, modelo_id: id }));
    });
    proximas = {};
    // a próxima tarefa de cada regra, de 150 em 150 regras ao mesmo tempo (20/12/2026: com as 207 do DP numa consulta só, o
    // endereço chegava perto do tamanho que o servidor aceita) e inteira (a regra 2g); sem a leitura, o traço — antes, cada
    // linha dizia "nasce até 31 dias antes", como se a tarefa não existisse
    const regras = vinculos.map(v => v.id), lotes = [];
    for (let i = 0; i < regras.length; i += 150) lotes.push(regras.slice(i, i + 150));
    const lidas = await Promise.all(lotes.map(ids => supabase.todasLinhas(() => supabase.from('tarefas').select('regra_id, prazo')
      .in('regra_id', ids).eq('status', 'pendente').order('prazo').order('id'))));
    proximasLidas = lidas.every(r => !r.error);
    lidas.forEach(r => (r.data || []).forEach(t => { if (!proximas[t.regra_id]) proximas[t.regra_id] = t.prazo; }));
    if (sel && !rotinas.some(r => r.id === sel)) sel = null;
    renderLista(); renderPainel();
  }

  function renderLista() {
    const aviso = falhou ? `<div class="rv-vazio" role="alert" style="color:var(--err)">${rotinas.length ? 'Não consegui atualizar a lista agora: ela pode estar desatualizada.' : 'Não consegui ler as tarefas recorrentes agora.'}`
      + ' <button type="button" class="btn btn-ghost btn-sm" data-rv-tentar style="margin-top:6px">Tentar de novo</button></div>' : '';
    $('rvRotinas').innerHTML = aviso + (rotinas.length ? rotinas.map(r => {
      const n = vinculos.filter(v => v.modelo_id === r.id).length;
      return `<button class="rv-item ${r.id === sel ? 'on' : ''}" data-r="${esc(r.id)}"><span>${esc(r.nome)}${r.avulsa ? ` <span class="dim" style="font-size:11px">· ${r.daAnalise ? 'da Análise fiscal' : 'criada pela Nova tarefa'}</span>` : ''}</span><span class="n">${n}</span></button>`;
    }).join('') : (falhou ? '' : '<div class="rv-vazio">Nenhuma rotina ainda.</div>'));
    $('rvRotinas').querySelectorAll('[data-r]').forEach(b => b.addEventListener('click', () => { sel = b.dataset.r; marcados = new Set(); renderLista(); renderPainel(); }));
    const tentar = $('rvRotinas').querySelector('[data-rv-tentar]');
    if (tentar) tentar.addEventListener('click', () => { tentar.disabled = true; tentar.textContent = 'Tentando…'; carregar(); });
  }

  const mes6 = m => ((m + 5) % 12) + 1;
  const dataTxt = v => v.periodicidade === 'mensal' && v.dia_util_n ? `${v.dia_util_n}º dia útil de cada mês`
    : v.periodicidade === 'anual' ? `${v.dia_vencimento || '?'}/${MESES[v.mes_vencimento] || '?'} de cada ano`
    : v.periodicidade === 'semestral' ? `dia ${v.dia_vencimento || '?'} de ${MESES[v.mes_vencimento] || '?'} e ${MESES[mes6(v.mes_vencimento)] || '?'}`
    : v.periodicidade === 'mensal' ? `dia ${v.dia_vencimento || '?'} de cada mês`
    : `${esc(v.periodicidade || '?')} <span class="dim">(fora do padrão — edite pra mensal, semestral ou anual)</span>`;

  function renderPainel() {
    const r = rotinas.find(x => x.id === sel);
    if (!r) { $('rvPainel').innerHTML = `<div class="rv-vazio">${falhou && !rotinas.length ? 'Sem a lista das rotinas, nada a mostrar aqui.' : 'Escolha uma rotina à esquerda.'}</div>`; return; }
    const vs = vinculos.filter(v => v.modelo_id === r.id).sort((a, b) => (a.clientes?.nome_principal || '').localeCompare(b.clientes?.nome_principal || '', 'pt-BR'));
    const n = [...marcados].filter(id => vs.some(v => v.id === id)).length;
    $('rvPainel').innerHTML = `
      <div class="rv-top"><h2>${esc(r.nome)}</h2>
        <div class="acoes">
          <button class="btn btn-primary btn-sm" id="rvVinc">+ Vincular empresas</button>
          <button class="btn btn-ghost btn-sm" id="rvAlt" ${n ? '' : 'disabled'}>Alterar ${n || ''} selecionada${n === 1 ? '' : 's'}</button>
          <button class="btn btn-ghost btn-sm" id="rvRem" ${n ? '' : 'disabled'}>Desvincular</button>
          ${r.avulsa ? '<button class="btn-link" id="rvConv">transformar em rotina</button>' : '<button class="btn-link" id="rvRen">renomear</button>'}<button class="btn-link" id="rvDel">excluir rotina</button>
        </div></div>
      ${vs.length ? `<table class="rv-tab"><thead><tr><th><input type="checkbox" id="rvTodas" ${n && n === vs.length ? 'checked' : ''}></th><th>Empresa</th><th>Quando</th><th>Responsável</th><th>Observação</th><th>Próxima tarefa</th><th></th></tr></thead><tbody>
        ${vs.map(v => `<tr><td><input type="checkbox" data-sel="${v.id}" ${marcados.has(v.id) ? 'checked' : ''}></td>
          <td>${esc(v.clientes?.nome_principal || '—')}</td>
          <td>${dataTxt(v)}${v.dia_util || (v.periodicidade === 'mensal' && v.dia_util_n) ? '' : ' <span class="dim">(dia exato)</span>'}</td>
          <td>${esc(v.responsavel || '—')}</td>
          <td class="dim">${esc(v.observacao || '')}</td>
          <td class="dim">${proximas[v.id] ? fdata(proximas[v.id]) : (proximasLidas ? 'nasce até 31 dias antes' : '—')}</td>
          <td><button class="btn-link" data-ed="${v.id}">editar</button></td></tr>`).join('')}
        </tbody></table>` : '<div class="rv-vazio">Nenhuma empresa vinculada. Clique em "+ Vincular empresas".</div>'}
      <div class="rv-msg" id="rvMsg"></div>`;
    $('rvVinc').onclick = () => abrir('vincular', []);
    $('rvAlt').onclick = () => abrir('alterar', vs.filter(v => marcados.has(v.id)));
    $('rvRem').onclick = () => desvincular(vs.filter(v => marcados.has(v.id)));
    if (r.avulsa) { $('rvConv').onclick = () => transformar(r); $('rvVinc').style.display = 'none'; }
    else $('rvRen').onclick = renomear;
    $('rvDel').onclick = excluirRotina;
    $('rvPainel').querySelectorAll('[data-sel]').forEach(c => c.addEventListener('change', () => { c.checked ? marcados.add(c.dataset.sel) : marcados.delete(c.dataset.sel); renderPainel(); }));
    $('rvPainel').querySelectorAll('[data-ed]').forEach(b => b.addEventListener('click', () => abrir('alterar', vs.filter(v => v.id === b.dataset.ed))));
    const todas = $('rvTodas'); if (todas) todas.addEventListener('change', () => { vs.forEach(v => todas.checked ? marcados.add(v.id) : marcados.delete(v.id)); renderPainel(); });
  }
  const msg = (t, cor) => { const m = $('rvMsg'); if (m) { m.style.color = cor || 'var(--text-muted)'; m.textContent = t; } };
  // recado no painel vazio, quando a rotina escolhida saiu da lista
  const aviso = t => { $('rvPainel').innerHTML = '<div class="rv-vazio" style="color:var(--ok)">' + esc(t) + '</div>'; };

  // ---------- rotina: nome ----------
  $('rvNova').onclick = async () => {
    const nome = ((await pedirTexto('Nova rotina', { rotulo: 'Nome da rotina', sim: 'Criar' })) || '').trim(); if (!nome) return;
    const { data, error } = await supabase.from('rotinas_modelo').insert({ setor: SETOR, nome }).select('id').single();
    let id = data && data.id;
    if (error) {
      if (!/duplicate|unique/i.test(error.message)) { alert('Não consegui criar a rotina: ' + erroEmPortugues(error) + '.'); return; }
      // o nome é único no setor: se for de uma rotina excluída, ela volta (sem as empresas de antes)
      const { data: ex } = await supabase.from('rotinas_modelo').select('id, ativo').eq('setor', SETOR).eq('nome', nome).single();
      if (!ex || ex.ativo) { alert('Já existe uma rotina com esse nome.'); return; }
      const { error: e2 } = await supabase.from('rotinas_modelo').update({ ativo: true }).eq('id', ex.id);
      if (e2) { alert('Não consegui trazer a rotina de volta: ' + erroEmPortugues(e2) + '.'); return; }
      id = ex.id;
    }
    sel = id; await carregar();
  };
  async function transformar(r) {
    const { data, error } = await supabase.from('rotinas_modelo').insert({ setor: SETOR, nome: r.nome }).select('id').single();
    let id = data && data.id;
    if (error) {
      if (!/duplicate|unique/i.test(error.message)) { alert('Não consegui transformar em rotina: ' + erroEmPortugues(error) + '.'); return; }
      const { data: ex } = await supabase.from('rotinas_modelo').select('id').eq('setor', SETOR).eq('nome', r.nome).single(); id = ex && ex.id;
      await supabase.from('rotinas_modelo').update({ ativo: true }).eq('id', id);
    }
    const ids = vinculos.filter(v => v.modelo_id === r.id).map(v => v.id);
    const { error: e2 } = await supabase.from('tarefas_recorrentes').update({ modelo_id: id }).in('id', ids);
    if (e2) { alert('Não consegui ligar as empresas à rotina: ' + erroEmPortugues(e2) + '.'); return; }
    sel = id; await carregar(); msg('Agora é uma rotina: dá pra vincular mais empresas.', 'var(--ok)');
  }
  async function renomear() {
    const r = rotinas.find(x => x.id === sel); const nome = ((await pedirTexto('Novo nome da rotina', { valor: r.nome, sim: 'Renomear' })) || '').trim();
    if (!nome || nome === r.nome) return;
    const { error } = await supabase.from('rotinas_modelo').update({ nome }).eq('id', r.id);
    if (error) { alert(/duplicate|unique/i.test(error.message || '') ? 'Já existe uma rotina com esse nome.' : 'Não consegui renomear a rotina: ' + erroEmPortugues(error) + '.'); return; }
    await carregar();
  }
  // Excluir só sem empresa vinculada (regra do Samuel, 30/09/2026): primeiro desvincula, depois exclui. A rotina sai
  // da lista (ativo = false) e as tarefas já concluídas ficam no histórico. Antes, excluir com empresas só escondia a
  // rotina: os vínculos seguiam ativos e continuavam gerando tarefas, sem aparecer em lugar nenhum.
  async function excluirRotina() {
    const r = rotinas.find(x => x.id === sel); if (!r) return;
    const n = vinculos.filter(v => v.modelo_id === r.id).length;
    if (n) {
      alert(r.avulsa
        ? 'Pra apagar esta rotina, desvincule ' + (n === 1 ? 'a empresa' : 'as ' + n + ' empresas') + ': marque e clique em "Desvincular". Sem nenhuma empresa, ela sai da lista.'
        : 'A rotina "' + r.nome + '" ainda tem ' + plural(n, 'empresa vinculada', 'empresas vinculadas') + '. Desvincule todas (marque e clique em "Desvincular") e depois exclua a rotina.');
      return;
    }
    if (!(await perguntar('Excluir a rotina "' + r.nome + '"? As tarefas já concluídas ficam no histórico.', { sim: 'Excluir', perigo: true }))) return;
    const { error } = await supabase.from('rotinas_modelo').update({ ativo: false }).eq('id', r.id);
    if (error) { alert('Não consegui excluir a rotina: ' + erroEmPortugues(error) + '.'); return; }
    sel = null; await carregar();
    aviso('✓ Rotina "' + r.nome + '" excluída. As tarefas já concluídas ficam no histórico.');
  }

  // tarefas pendentes a partir de hoje dessas regras: saem pra nascer de novo com a data certa
  async function apagarFuturas(ids) {
    if (!ids.length) return;
    const hoje = hojeLocal();   // dia no fuso local (toISOString é UTC)
    await supabase.from('tarefas').delete().in('regra_id', ids).eq('status', 'pendente').gte('prazo', hoje);
  }
  // p_hoje vai do navegador: sem ele o banco usa CURRENT_DATE, que é UTC — das 21h à meia-noite a função começaria
  // em amanhã e a tarefa de hoje, apagada pelo apagarFuturas (dia local), não voltaria
  async function gerar() { const { data } = await supabase.rpc('gerar_tarefas_recorrentes', { p_hoje: hojeLocal() }); return Array.isArray(data) && data[0] ? data[0].criadas : 0; }

  // ---------- janela: vincular / alterar ----------
  function abrir(m, lista) {
    modo = m; alvo = lista; clis = [];
    $('ovTit').textContent = m === 'vincular' ? 'Vincular empresas' : (lista.length > 1 ? 'Alterar ' + lista.length + ' vínculos' : 'Alterar vínculo');
    $('ovBusca').style.display = m === 'vincular' ? '' : 'none';
    $('ovAlvo').textContent = m === 'alterar' ? lista.map(v => v.clientes?.nome_principal || '—').join(' · ') : '';
    const base = lista[0] || {};
    $('ovPer').value = ['mensal', 'semestral', 'anual'].includes(base.periodicidade) ? base.periodicidade : 'mensal';
    $('ovTipo').value = base.periodicidade === 'mensal' && base.dia_util_n ? 'util' : 'dia';
    $('ovDia').value = (base.periodicidade === 'mensal' && base.dia_util_n) || base.dia_vencimento || '';
    $('ovMes').value = String(base.mes_vencimento || 1);
    $('ovUtil').checked = base.dia_util !== false;
    $('ovResp').value = base.responsavel && EQUIPE.includes(base.responsavel) ? base.responsavel : '';
    $('ovObs').value = lista.length === 1 ? (base.observacao || '') : '';
    $('ovObs').placeholder = lista.length > 1 ? 'deixe em branco pra manter a de cada uma' : '';
    $('ovCli').value = ''; $('ovRes').style.display = 'none'; renderChips(); perTroca();
    $('ovSalvar').textContent = m === 'vincular' ? 'Vincular' : 'Salvar';
    $('rvOv').classList.add('on');
  }
  const fechar = () => $('rvOv').classList.remove('on');
  $('ovX').onclick = fechar; $('ovCancelar').onclick = fechar;
  $('rvOv').addEventListener('click', e => { if (e.target.id === 'rvOv') fechar(); });
  // a dica da janela: o N-ésimo dia útil deste mês e do que vem, pela conta da CLT de dias-uteis.js — a mesma do
  // dia_util_do_mes do banco, que gera as tarefas
  const tipoTroca = () => {
    const util = $('ovPer').value === 'mensal' && $('ovTipo').value === 'util';
    $('ovDiaRot').textContent = util ? 'Qual dia útil (1 a 22)' : 'Dia';
    $('ovDia').max = util ? '22' : '31';
    $('ovDia').placeholder = util ? 'ex.: 5' : 'ex.: 20';
    $('ovUtilWrap').style.display = util ? 'none' : 'flex';
    const n = parseInt($('ovDia').value, 10), dica = $('ovUtilDica');
    if (!util) { dica.style.display = 'none'; return; }
    const hoje = hojeLocal(), m1 = hoje.slice(0, 7), m2 = somaDias(m1 + '-28', 7).slice(0, 7);
    const d1 = n >= 1 && n <= 22 ? nesimoDiaUtil(m1, n) : null, d2 = n >= 1 && n <= 22 ? nesimoDiaUtil(m2, n) : null;
    dica.textContent = 'Conta como a CLT: o sábado conta, o domingo e os feriados nacionais e do RS não. Caiu no sábado, a tarefa vem na sexta (o dia útil anterior).'
      + (d1 && d2 ? ` O ${n}º dia útil deste mês fica em ${fmtData(d1)}; o do mês que vem, em ${fmtData(d2)}.` : '');
    dica.style.display = '';
  };
  const perTroca = () => {
    const p = $('ovPer').value;
    $('ovMesWrap').style.display = p === 'mensal' ? 'none' : '';
    $('ovTipoWrap').style.display = p === 'mensal' ? '' : 'none';
    $('ovMesWrap').firstChild.textContent = p === 'semestral' ? 'Primeiro mês (repete 6 meses depois)' : 'Mês';
    tipoTroca();
  };
  $('ovPer').addEventListener('change', perTroca);
  $('ovTipo').addEventListener('change', tipoTroca);
  $('ovDia').addEventListener('input', tipoTroca);

  function renderChips() {
    $('ovChips').innerHTML = clis.map(c => `<span class="chip">🏢 ${esc(c.nome)} <a href="#" data-tira="${c.id}" title="Tirar">✕</a></span>`).join('');
    $('ovChips').querySelectorAll('[data-tira]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); clis = clis.filter(c => c.id !== a.dataset.tira); renderChips(); }));
    if (modo === 'vincular') $('ovSalvar').textContent = clis.length > 1 ? 'Vincular ' + clis.length + ' empresas' : 'Vincular';
  }
  $('ovCli').addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(async () => {
      const t = $('ovCli').value.trim(); const res = $('ovRes');
      if (t.length < 3) { res.style.display = 'none'; return; }
      const tb = t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '') || t;
      const { data } = await supabase.from('clientes').select('id, nome_principal, nome_fantasia, cidade')
        .or(`nome_principal.ilike.*${t}*,nome_fantasia.ilike.*${t}*,nome_busca.ilike.*${tb}*`).order('nome_principal').limit(30);
      const ja = new Set(vinculos.filter(v => v.modelo_id === sel).map(v => v.cliente_id));
      res.innerHTML = (data || []).map(c => ja.has(c.id)
        ? `<button type="button" class="ja" disabled>${esc(c.nome_principal)}<small>já vinculada a esta rotina</small></button>`
        : `<button type="button" data-id="${c.id}" data-nome="${esc(c.nome_principal)}">${esc(c.nome_principal)}<small>${esc([c.nome_fantasia, c.cidade].filter(Boolean).join(' · '))}</small></button>`).join('')
        || '<button type="button" disabled>Nada encontrado.</button>';
      res.style.display = 'block';
      res.querySelectorAll('[data-id]').forEach(b => b.addEventListener('click', () => {
        if (!clis.some(c => c.id === b.dataset.id)) clis.push({ id: b.dataset.id, nome: b.dataset.nome });
        renderChips(); b.classList.add('ja'); b.disabled = true;
      }));
    }, 300);
  });

  $('ovSalvar').onclick = async () => {
    const per = $('ovPer').value, dia = parseInt($('ovDia').value, 10), mes = parseInt($('ovMes').value, 10);
    const resp = $('ovResp').value, obs = $('ovObs').value.trim(), util = $('ovUtil').checked;
    const porUteis = per === 'mensal' && $('ovTipo').value === 'util';
    if (porUteis && !(dia >= 1 && dia <= 22)) { alert('Informe qual dia útil (1 a 22).'); $('ovDia').focus(); return; }
    if (!porUteis && !(dia >= 1 && dia <= 31)) { alert('Informe o dia (1 a 31).'); $('ovDia').focus(); return; }
    if (!resp) { alert('Escolha o responsável — a tarefa vai pra agenda dessa pessoa.'); $('ovResp').focus(); return; }
    const campos = { periodicidade: per, dia_vencimento: porUteis ? null : dia, dia_util_n: porUteis ? dia : null,
      mes_vencimento: per === 'mensal' ? null : mes, dia_util: porUteis ? true : util, responsavel: resp };
    const r = rotinas.find(x => x.id === sel);
    const b = $('ovSalvar'); b.disabled = true;
    try {
      if (modo === 'vincular') {
        if (!clis.length) { alert('Escolha ao menos uma empresa.'); return; }
        const linhas = clis.map(c => ({ ...campos, observacao: obs || null, modelo_id: r.id, cliente_id: c.id, setor: SETOR, titulo: r.nome, origem: 'rotina', ativo: true }));
        const { error } = await supabase.from('tarefas_recorrentes').insert(linhas);
        if (error) { alert('Não consegui vincular: ' + erroEmPortugues(error) + '. O que você preencheu ficou na janela: tente de novo.'); return; }
        const n = await gerar(); fechar(); await carregar();
        msg(plural(linhas.length, 'empresa vinculada', 'empresas vinculadas') + (n ? ' · ' + plural(n, 'tarefa', 'tarefas') + ' já na agenda' : ' · as tarefas nascem até 31 dias antes da data'), 'var(--ok)');
      } else {
        const ids = alvo.map(v => v.id);
        const patch = alvo.length === 1 ? { ...campos, observacao: obs || null } : (obs ? { ...campos, observacao: obs } : campos);
        const { error } = await supabase.from('tarefas_recorrentes').update(patch).in('id', ids);
        if (error) { alert('Não consegui salvar: ' + erroEmPortugues(error) + '. O que você preencheu ficou na janela: tente de novo.'); return; }
        await apagarFuturas(ids); const n = await gerar(); marcados = new Set(); fechar(); await carregar();
        msg(plural(ids.length, 'vínculo alterado', 'vínculos alterados') + (n ? ' · ' + plural(n, 'tarefa refeita', 'tarefas refeitas') + ' com a data nova' : ''), 'var(--ok)');
      }
    } finally { b.disabled = false; }
  };

  async function desvincular(lista) {
    if (!lista.length) return;
    const r = rotinas.find(x => x.id === sel);
    const somem = r && r.avulsa && vinculos.filter(v => v.modelo_id === r.id).length === lista.length;
    if (!(await perguntar('Desvincular ' + plural(lista.length, 'empresa', 'empresas') + ' desta rotina? As tarefas pendentes dessas empresas saem da agenda (inclusive as atrasadas); as concluídas ficam no histórico.'
      + (somem ? '\n\nSem nenhuma empresa, esta rotina sai da lista.' : ''), { sim: 'Desvincular', perigo: true }))) return;
    const ids = lista.map(v => v.id);
    await apagarPendentes(ids);
    const { error } = await supabase.from('tarefas_recorrentes').update({ ativo: false }).in('id', ids);
    if (error) { alert('Não consegui desvincular: ' + erroEmPortugues(error) + '.'); return; }
    marcados = new Set(); await carregar();
    if (sel) msg(plural(ids.length, 'empresa desvinculada', 'empresas desvinculadas') + '.', 'var(--ok)');
    else if (r) aviso('✓ Rotina "' + r.nome + '" removida da lista. As tarefas já concluídas ficam no histórico.');
  }
  // desvinculou = a rotina parou pra essas empresas: as tarefas pendentes delas saem, de qualquer data (a atrasada
  // ficava órfã na agenda); concluídas e em andamento ficam
  async function apagarPendentes(ids) {
    if (!ids.length) return;
    await supabase.from('tarefas').delete().in('regra_id', ids).eq('status', 'pendente');
  }
}
