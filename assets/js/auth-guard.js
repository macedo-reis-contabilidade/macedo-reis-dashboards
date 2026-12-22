// ============================================================
// MACEDO & REIS - Auth Guard
// Protege páginas exigindo sessão ativa do Supabase
// ============================================================

import { supabase } from './supabase.js';
import { precisaTrocar } from './senha.js';
import './autogrow.js'; // textareas crescem com o texto em todo o sistema
import './theme.js';    // tema claro/escuro (interruptor no topo, escolha por navegador)
import './janelas.js';  // Esc fecha a janela aberta que está por cima
import { iniciarCards } from './cards-painel.js';   // os cards dos painéis: a cor do módulo e o número na frente (13/11/2026)

document.documentElement.style.visibility = 'hidden';

// a tela de entrar, a partir deste arquivo (vale no site e nos testes, que servem o site em outra pasta)
const LOGIN = new URL('../../login.html', import.meta.url);
const aqui = () => window.location.pathname + window.location.search;

(async () => {
  const { data: { session } } = await supabase.auth.getSession();

  if (!session) {
    const redirect = encodeURIComponent(window.location.pathname + window.location.search);
    window.location.href = '/macedo-reis-dashboards/login.html?redirect=' + redirect;
  } else if (precisaTrocar(session.user)) {
    // a conta ainda com a senha provisória (21/10/2026): primeiro a senha nova — a tela de entrar pede e volta pra cá
    const u = new URL(LOGIN);
    u.searchParams.set('redirect', aqui());
    window.location.replace(u.href);
  } else {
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

// a tela que perde o login com ela aberta (21/10/2026): o "Sair" em outra aba deste navegador, a sessão que não renova
// mais (encerrada em outro lugar, a senha trocada em outro computador). Antes ela seguia aberta, parecendo normal, mas
// sem o chat, os avisos e o bipe — o caso da tela da Adaini, que passou a manhã assim. Agora volta pro entrar, com o
// aviso de que a sessão terminou, e de lá pra cá; outra pessoa entrou neste navegador: a tela recarrega com ela
function vigiarSessao(email) {
  const eu = String(email || '').toLowerCase();
  try {
    supabase.auth.onAuthStateChange((evento, sessao) => {
      if (window.__mrSaindo) return;   // o "Sair" desta tela (signOut, em supabase.js) já leva pro entrar
      if (evento === 'SIGNED_OUT') {
        const u = new URL(LOGIN);
        u.searchParams.set('saiu', '1');
        u.searchParams.set('redirect', aqui());
        window.location.replace(u.href);
        return;
      }
      const quem = String((sessao && sessao.user && sessao.user.email) || '').toLowerCase();
      if (quem && eu && quem !== eu) window.location.reload();
    });
  } catch (e) { /* sem o aviso da sessão, a tela segue como antes */ }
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
