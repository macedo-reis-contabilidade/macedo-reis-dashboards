// ============================================================
// MACEDO & REIS - Auth Guard
// Protege páginas exigindo sessão ativa do Supabase
// ============================================================

import { enviarErros } from './erros-tela.js';   // o primeiro: o erro de uma tela que ninguém conta (22/12/2026)
import { supabase } from './supabase.js';
import { precisaTrocar } from './senha.js';
import { comNomeDaEquipe } from './nome-da-conta.js';
import './autogrow.js'; // textareas crescem com o texto em todo o sistema
import './theme.js';    // tema claro/escuro (interruptor no topo, escolha por navegador)
import './janelas.js';  // Esc fecha a janela aberta que está por cima
import { iniciarCards } from './cards-painel.js';   // os cards dos painéis: a cor do módulo e o número na frente (13/11/2026)

// a tela já vem escondida do <head> (assets/js/abrir.js, 23/12/2026: antes, o esqueleto aparecia, sumia aqui e voltava). Se
// ele já a mostrou (a internet ruim), não esconde de novo; na página sem ele, como era. Arquivo novo que este peça antes de
// a tela aparecer entra na lista de lá (MODULOS; o tests/abrir.test.mjs confere)
if (window.__mrAbrindo === undefined) document.documentElement.style.visibility = 'hidden';

// os avisos das telas (o alert) com a cara do sistema, no lugar da janela do navegador (23/12/2026, assets/js/dialogos.js).
// Import dinâmico e com o erro engolido: sem o arquivo, o aviso sai na janela do navegador, como era
import('./dialogos.js').then(m => m.ligarAvisos()).catch(() => {});

// a tela de entrar, a partir deste arquivo (vale no site e nos testes, que servem o site em outra pasta)
const LOGIN = new URL('../../login.html', import.meta.url);
// a volta depois de entrar: a tela com o recorte dela, inclusive o que vem depois do # (o mês dos Relatórios Vivos, a
// empresa do Fator R, o caso da Reforma)
const aqui = () => window.location.pathname + window.location.search + window.location.hash;

(async () => {
  const { data: { session } } = await supabase.auth.getSession();

  if (!session) {
    window.__mrAbrindo = false;   // indo pro entrar: a tela fica escondida até a outra chegar
    const redirect = encodeURIComponent(aqui());
    window.location.href = '/macedo-reis-dashboards/login.html?redirect=' + redirect;
  } else if (precisaTrocar(session.user)) {
    // a conta ainda com a senha provisória (21/10/2026): primeiro a senha nova — a tela de entrar pede e volta pra cá
    window.__mrAbrindo = false;
    const u = new URL(LOGIN);
    u.searchParams.set('redirect', aqui());
    window.location.replace(u.href);
  } else {
    try { enviarErros(supabase); } catch (e) { /* o registro dos erros nunca segura a tela */ }
    try { iniciarCards(); } catch (e) { /* enfeite dos cards: sem ele a tela segue igual */ }
    // os atalhos das telas abertas por último (15/12/2026: os cards de Setores, o "Recentes" do Painel), antes de a tela
    // aparecer, e esta tela entra na lista (assets/js/recentes.js). Import dinâmico e com o erro engolido: o arquivo que
    // não carrega nunca deixa a tela escondida
    // e o cabeçalho mais baixo (20/12/2026): depois dos primeiros dias, a descrição da tela recolhe no "Sobre esta tela"
    // (assets/js/cabecalho.js), e o menu do nome (22/12/2026, assets/js/menu-nome.js): o tema, a senha, a Ajuda e o Sair,
    // que eram botões soltos na barra. Os arquivos vêm juntos, cada um com o erro engolido: nenhum deixa a tela escondida
    const eu = session.user && session.user.email;
    const [rec, cab, men] = await Promise.allSettled([import('./recentes.js'), import('./cabecalho.js'), import('./menu-nome.js')]);
    try { if (rec.status === 'fulfilled') { rec.value.montarRecentes(eu); rec.value.registrarAqui(eu); } } catch (e) { /* atalho: sem ele a tela segue igual */ }
    try { if (cab.status === 'fulfilled') cab.value.recolherDescricao(eu); } catch (e) { /* o cabeçalho fica como está */ }
    let comMenu = false;
    try { comMenu = men.status === 'fulfilled' && men.value.montarMenuDoNome({ email: eu, trocarSenha: irTrocarSenha }); } catch (e) { /* a barra fica como era */ }
    try { nomeNoAlto(session.user); } catch (e) { /* a própria tela põe o nome logo depois */ }
    window.__mrAbrindo = false;
    document.documentElement.style.visibility = 'visible';
    vigiarSessao(session.user && session.user.email);
    // a conexão que cai (20/12/2026): o aviso embaixo à esquerda enquanto o computador está sem internet (assets/js/sem-internet.js)
    import('./sem-internet.js').then(m => m.montarAvisoDeConexao()).catch(() => {});
    // o assistente do escritório: o mesmo balão em todas as telas com login (sem ele, a tela segue igual)
    import('./assistente-escritorio.js').then(m => m.iniciarAssistente({ email: session.user && session.user.email })).catch(() => {});
    // os atalhos do alto (23/10/2026): Onvio, Drive e webmail, com a lista guardada no banco (assets/js/atalhos.js)
    import('./atalhos.js').then(m => m.iniciarAtalhos(supabase)).catch(() => {});
    // a busca geral (19/12/2026): o botão Buscar no alto e o Ctrl+K, pras telas e as empresas (assets/js/busca-geral.js)
    import('./busca-geral.js').then(m => m.iniciarBusca({ supabase, email: session.user && session.user.email })).catch(() => {});
    // os atalhos do teclado (20/12/2026): a tecla ? abre a lista, com os da tela aberta (assets/js/atalhos-teclado.js)
    import('./atalhos-teclado.js').then(m => m.montarAtalhosDoTeclado()).catch(() => {});
    if (!comMenu) { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ligarTrocaDeSenha); else ligarTrocaDeSenha(); }
  }
})();

// o nome de quem entrou já na primeira vez que a tela aparece (23/12/2026): ela abria com "Carregando…" no alto e trocava
function nomeNoAlto(user) {
  const u = comNomeDaEquipe(user), n = (u.user_metadata && u.user_metadata.full_name) || String(u.email || '').split('@')[0];
  const nome = document.getElementById('userName'), bola = document.getElementById('userAvatar');
  if (!n || !nome || !/carregando/i.test(nome.textContent)) return;
  nome.textContent = n;
  if (bola) bola.textContent = n.charAt(0).toUpperCase();
}

// a tela que perde o login com ela aberta (21/10/2026): o "Sair" em outra aba deste navegador, a sessão que não renova
// mais (encerrada em outro lugar, a senha trocada em outro computador). Antes ela seguia aberta, parecendo normal, mas
// sem o chat, os avisos e o bipe — o caso da tela da Adaini, que passou a manhã assim. Agora volta pro entrar, com o
// aviso de que a sessão terminou, e de lá pra cá; outra pessoa entrou neste navegador: a tela recarrega com ela
function vigiarSessao(email) {
  const eu = String(email || '').toLowerCase();
  let indo = false;
  const praEntrar = () => {
    if (indo || window.__mrSaindo) return;   // o "Sair" desta tela (signOut, em supabase.js) já leva pro entrar
    indo = true;
    const u = new URL(LOGIN);
    u.searchParams.set('saiu', '1');
    u.searchParams.set('redirect', aqui());
    window.location.replace(u.href);
  };
  try {
    supabase.auth.onAuthStateChange((evento, sessao) => {
      if (window.__mrSaindo) return;
      if (evento === 'SIGNED_OUT') { praEntrar(); return; }
      const quem = String((sessao && sessao.user && sessao.user.email) || '').toLowerCase();
      if (quem && eu && quem !== eu) window.location.reload();
    });
  } catch (e) { /* sem o aviso da sessão, a tela segue como antes */ }

  // o login que some do navegador sem o Supabase avisar (22/12/2026): os dados do site limpos com a tela aberta. A tela
  // seguia parecendo normal, mas falando com o banco como anônima, e a mensagem do chat não ia. A conferência é na volta
  // pra tela e a cada minuto com ela na frente, sem ir ao servidor (a sessão fica guardada no navegador). Só a sessão que
  // não está mais lá leva pro entrar: a que não deu pra renovar agora (a internet fora) vem com erro, e a tela fica
  const conferir = async escrevendo => {
    if (indo || document.hidden || window.__mrSaindo) return;
    try {
      const { data, error } = await supabase.auth.getSession();
      if (error || !data || data.session || (escrevendo && noMeioDeUmTexto())) return;
      praEntrar();
    } catch (e) { /* não deu pra conferir: a próxima confere */ }
  };
  document.addEventListener('visibilitychange', () => conferir(false));
  window.addEventListener('focus', () => conferir(false));
  setInterval(() => conferir(true), 60 * 1000);
}

// a pessoa está com o cursor num campo com texto: a conferência de minuto em minuto não troca a tela no meio da frase
function noMeioDeUmTexto() {
  const e = document.activeElement;
  if (!e || !e.matches || !e.matches('textarea, input, [contenteditable]')) return false;
  if (e.tagName === 'INPUT' && /^(checkbox|radio|button|submit|reset|file|range|color)$/.test(e.type)) return false;
  return !!String(e.value != null ? e.value : e.textContent).trim();
}

// trocar a própria senha (21/10/2026): a tela de entrar faz a troca e volta pra esta. Fica no menu do nome (menu-nome.js);
// sem o menu, o próprio nome de quem entrou, no alto da tela, abre a troca, como era
function irTrocarSenha() {
  const u = new URL(LOGIN);
  u.searchParams.set('trocar', '1');
  u.searchParams.set('redirect', aqui());
  window.location.href = u.href;
}
function ligarTrocaDeSenha() {
  const chip = document.querySelector('.topbar .user-chip');
  if (!chip || chip.hasAttribute('role')) return;
  const ir = irTrocarSenha;
  chip.setAttribute('role', 'link');
  chip.tabIndex = 0;
  chip.title = 'Trocar minha senha';
  chip.addEventListener('click', ir);
  chip.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); ir(); } });
}
