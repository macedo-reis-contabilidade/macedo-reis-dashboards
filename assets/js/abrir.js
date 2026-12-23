// =====================================================================
// MACEDO & REIS — A tela que abre inteira, sem piscar (23/12/2026, nas melhorias gerais que o Samuel pediu)
// Antes, a cada tela aberta: o esqueleto dela aparecia (o "Carregando…", os botões soltos no alto), sumia enquanto o
// auth-guard.js conferia o login e voltava montado; e quem usa o tema claro via a tela nascer escura. Este arquivo vem no
// <head> das telas com login, antes do CSS, e resolve antes do primeiro desenho:
//   1. o tema de quem está aqui (localStorage mr_tema, a mesma escolha do theme.js);
//   2. a tela fica escondida desde o começo, e o navegador segura a tela anterior até a nova aparecer montada. Quem mostra
//      é o auth-guard.js; se ele não mostrar em ESPERA ms (a internet ruim, um arquivo que não veio), a tela aparece como
//      estiver, e ele não a esconde de novo (window.__mrAbrindo: true = escondida por aqui; false = já apareceu);
//   3. os arquivos que toda tela pede antes de aparecer (MODULOS) são pedidos de uma vez, no lugar de um descobrir o outro
//      (o auth-guard pede o supabase, que pede o nome, que pede a equipe…): com o cache do site vencido, eram oito idas.
// Script comum, sem type="module" nem defer: tem de rodar antes do primeiro desenho. Nada aqui depende do banco.
// Testes: tests/abrir.test.mjs (a linha em toda tela com login e a lista igual ao que o auth-guard pede) e
// tests/harness/abrir.py.
// =====================================================================
(function () {
  const ESPERA = 2500;
  const MODULOS = ['erros-tela', 'supabase', 'nome-da-conta', 'equipe', 'senha', 'autogrow', 'theme', 'janelas', 'cards-painel',
    'dialogos', 'recentes', 'modulos', 'cabecalho', 'menu-nome', 'aplicativo'];
  const raiz = document.documentElement, eu = document.currentScript, pasta = eu.src.replace(/[^/]*$/, '');

  let claro = false;
  try { claro = localStorage.getItem('mr_tema') === 'claro'; } catch (e) { /* sem o armazenamento, o tema de sempre */ }
  if (claro) raiz.setAttribute('data-theme', 'light');
  raiz.style.colorScheme = claro ? 'light' : 'dark';
  if (eu.hasAttribute('data-so-tema')) return;   // a tela de entrar, que não tem o auth-guard: só o tema

  raiz.style.visibility = 'hidden';
  window.__mrAbrindo = true;
  setTimeout(function () {
    if (!window.__mrAbrindo) return;
    window.__mrAbrindo = false;
    raiz.style.visibility = 'visible';
  }, ESPERA);

  MODULOS.forEach(function (nome) {
    const l = document.createElement('link');
    l.rel = 'modulepreload';
    l.href = pasta + nome + '.js';
    document.head.appendChild(l);
  });
})();
