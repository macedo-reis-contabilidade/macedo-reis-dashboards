// O olheiro das janelas (07/12/2026) — roda dentro da tela, chamado pelo tests/harness/janelas-cabem.py.
//
// Acha toda janela da tela (uma camada position:fixed que cobre a tela, como a janelas.js entende) e, uma de cada vez:
// abre do jeito que a tela abre (a classe e o display), enche o meio dela com um texto comprido (os campos de texto, que
// crescem com ele pelo autogrow.js; sem campo, um bloco alto) e mede:
//   - o título à vista quando a janela abre, e de novo depois de rolar até o fim;
//   - o rodapé (o .fa-modal-foot e os outros rodapés de janela, e o .janela-pe) à vista quando abre e depois de rolar;
//   - o fim do que está no meio alcançável rolando (acima do rodapé, abaixo do título), e ainda à vista depois de algo
//     mudar na tela (a janela não pode pular sozinha);
//   - rolada até o fim, nada do meio aparecendo entre a borda da caixa e o título, nem entre o rodapé e a borda de baixo.
// Depois fecha a janela do jeito que achou. Devolve uma linha por janela.
async () => {
  const vh = innerHeight, vw = innerWidth;
  const LONGO = Array.from({ length: 70 }, (_, i) => 'Linha ' + (i + 1) + ': um texto comprido pra janela crescer além da tela.').join('\n');
  const RODAPES = ':scope > .fa-modal-foot, :scope > .ft, :scope > .vo-foot, :scope > .imp-foot, :scope > .ov-foot, .janela-pe';
  const CORPOS = /(^|[-_\s])(body|bd|corpo)([-_\s]|$)/i;
  const quadro = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 40))));
  const visivel = el => {
    if (!el || !el.isConnected) return false;
    const cs = getComputedStyle(el), r = el.getBoundingClientRect();
    return cs.display !== 'none' && cs.visibility !== 'hidden' && r.width > 0 && r.height > 0;
  };
  const nome = el => (el.id ? '#' + el.id : '') + (typeof el.className === 'string' && el.className.trim() ? '.' + el.className.trim().split(/\s+/).join('.') : '') || el.tagName.toLowerCase();
  // dentro da tela e por cima: um ponto do elemento (perto do começo, onde fica o texto) é ele mesmo, e não o que rola por
  // baixo. O assistente do canto não conta: ele fica discreto com uma janela aberta, e no celular cobre o canto do
  // rodapé como já cobria.
  const aVista = el => {
    if (!visivel(el)) return false;
    const r = el.getBoundingClientRect();
    if (r.top < -1 || r.bottom > vh + 1 || r.left < -1 || r.right > vw + 1) return false;
    const x = Math.min(vw - 1, Math.max(0, r.left + Math.min(r.width / 2, 40))), y = Math.min(vh - 1, Math.max(0, r.top + r.height / 2));
    const no = document.elementFromPoint(x, y);
    return !!no && (el.contains(no) || no.contains(el) || !!no.closest('.as-raiz, .as-lancador, .as-recado'));
  };
  const zerar = (ov, caixa) => { [ov, caixa, ...caixa.querySelectorAll('*')].forEach(e => { if (e.scrollTop) e.scrollTop = 0; }); };

  const linhas = [];
  const cands = [...document.querySelectorAll('div, section, aside, dialog')].filter(el => getComputedStyle(el).position === 'fixed');
  for (const ov of cands) {
    if (ov.closest('.as-raiz, .mrt-block') || ov.matches('.as-painel, .as-recado, .as-lancador, .mrt-box, .mrt-help, .mrt-menu')) continue;
    if (visivel(ov) && getComputedStyle(ov).display !== 'none' && !ov.hidden) continue;   // já aberta pela tela: não é desta conta
    const antes = { display: ov.style.display, hidden: ov.hidden, cls: ov.className };
    const cs0 = getComputedStyle(ov);
    ov.hidden = false;
    ov.style.display = (cs0.alignItems !== 'normal' || cs0.justifyContent !== 'normal') ? 'flex' : 'block';
    ov.classList.add('is-open', 'on', 'open', 'aberto');
    const volta = () => { ov.style.display = antes.display; ov.hidden = antes.hidden; ov.className = antes.cls; };
    const r = ov.getBoundingClientRect();
    if (!(r.width >= vw * 0.9 && r.height >= vh * 0.9)) { volta(); continue; }
    const area = e => { const q = e.getBoundingClientRect(); return q.width * q.height; };
    const caixa = [...ov.children].filter(visivel).sort((a, b) => area(b) - area(a))[0];
    // a janela vazia (o conteúdo é montado no clique, como a ficha da Escala 6x1) não tem o que medir: o teste da tela confere
    if (!caixa || ![...caixa.querySelectorAll('*')].some(visivel)) { volta(); continue; }

    // o meio comprido
    const campos = [...caixa.querySelectorAll('textarea')].filter(visivel);
    const valores = campos.map(t => t.value);
    let enchido;
    if (campos.length) {
      campos.forEach(t => { t.value = LONGO; t.dispatchEvent(new Event('input', { bubbles: true })); });
      enchido = campos.length + (campos.length > 1 ? ' campos de texto' : ' campo de texto');
    } else {
      const bloco = document.createElement('div');
      bloco.dataset.olheiro = '1';
      bloco.style.cssText = 'height:1500px; flex-shrink:0;';
      const kids = [...caixa.children].filter(visivel);
      const corpo = kids.find(k => CORPOS.test(typeof k.className === 'string' ? k.className : ''));
      const pe = kids.find(k => k.matches('.janela-pe, .fa-modal-foot, .ft, .vo-foot, .imp-foot, .ov-foot'));
      if (corpo) corpo.appendChild(bloco);
      else if (pe) caixa.insertBefore(bloco, pe);
      else if (kids.length >= 2) caixa.insertBefore(bloco, kids[kids.length - 1]);
      else caixa.appendChild(bloco);
      enchido = 'um bloco alto';
    }
    await quadro();   // o autogrow ajusta os campos no quadro seguinte

    const rotulo = caixa.getAttribute('aria-labelledby') || ov.getAttribute('aria-labelledby');
    const porRotulo = rotulo && document.getElementById(rotulo);
    const titulo = (porRotulo && visivel(porRotulo) ? porRotulo : null)
      || [...caixa.querySelectorAll('h1, h2, h3, h4, [role="heading"]')].find(visivel)
      || [...caixa.children].find(visivel);
    const pe = [...caixa.querySelectorAll(RODAPES)].filter(visivel).pop() || null;
    // no rodapé, o que conta é o último botão dele (o Salvar); sem botão, o rodapé
    const peAlvo = pe ? ([...pe.querySelectorAll('button, a.btn, [role="button"]')].filter(visivel).pop() || pe) : null;
    // o último elemento do que rola (fora o rodapé): o fim do campo comprido ou do bloco alto tem de chegar à tela
    let ultimo = null;
    const andar = document.createTreeWalker(caixa, NodeFilter.SHOW_ELEMENT);
    for (let n = andar.nextNode(); n; n = andar.nextNode()) {
      if (pe && pe.contains(n)) continue;
      if (visivel(n)) ultimo = n;
    }
    zerar(ov, caixa);
    await quadro();
    const tituloInicio = aVista(titulo), peInicio = !peAlvo || aVista(peAlvo);
    const alto = Math.round(caixa.getBoundingClientRect().height);
    // rola até o fim tudo o que rola entre o último elemento e a camada da janela, e confere que o fim dele aparece
    let fim = true, ondeFim = '';
    if (ultimo) {
      for (let e = ultimo.parentElement; e; e = e.parentElement) {
        const oy = getComputedStyle(e).overflowY;
        if ((oy === 'auto' || oy === 'scroll') && e.scrollHeight > e.clientHeight + 1) e.scrollTop = e.scrollHeight;
        if (e === ov) break;
      }
      // e algo muda na tela, como a carinha do assistente piscando ou os olhos dela seguindo o mouse: a janela fica onde
      // está (o autogrow.js media de novo todo campo a cada mudança, e a altura 'auto' do meio da conta fazia quem rola em
      // volta pular)
      document.documentElement.classList.add('olheiro-mexeu');
      await quadro();
      document.documentElement.classList.remove('olheiro-mexeu');
      await quadro();
      const q = ultimo.getBoundingClientRect();
      const baixo = peAlvo && visivel(pe) ? pe.getBoundingClientRect().top + 1 : vh + 1;
      const cima = titulo && visivel(titulo) ? titulo.getBoundingClientRect().bottom - 1 : -1;
      fim = q.bottom <= baixo && q.bottom > cima;
      if (!fim) ondeFim = nome(ultimo) + ' termina em ' + Math.round(q.bottom) + ' px, e o meio vai de ' + Math.round(cima) + ' a ' + Math.round(baixo);
    }
    const tituloFim = aVista(titulo), peFim = !peAlvo || aVista(peAlvo);
    // rolada até o fim, nada do meio aparece entre a borda da caixa e o título, nem entre o rodapé e a borda de baixo (a
    // faixa presa no espaço de dentro da caixa deixava o texto passar por ali)
    const faixaDe = el => { let e = el; while (e && e.parentElement && e.parentElement !== caixa) e = e.parentElement; return e && e.parentElement === caixa ? e : null; };
    const limpoEm = (y, faixa) => {
      const r = caixa.getBoundingClientRect(), x = Math.min(vw - 1, r.left + Math.min(40, r.width / 2));
      if (y < 0 || y >= vh) return true;
      const no = document.elementFromPoint(x, y);
      return !no || no === caixa || !caixa.contains(no) || !!(faixa && faixa.contains(no)) || !!no.closest('.as-raiz, .as-lancador, .as-recado');
    };
    const rc = caixa.getBoundingClientRect();
    let sujo = '';
    if (titulo && !limpoEm(rc.top + 3, faixaDe(titulo))) sujo = 'o meio aparece acima do título';
    else if (pe && !limpoEm(rc.bottom - 3, faixaDe(pe))) sujo = 'o meio aparece abaixo do rodapé';
    linhas.push({ janela: nome(ov), caixa: nome(caixa), enchido, alto, rodape: pe ? nome(pe) : '',
      tituloInicio, peInicio, fim, ondeFim, tituloFim, peFim, limpo: !sujo, sujo,
      ok: tituloInicio && peInicio && fim && tituloFim && peFim && !sujo });
    caixa.querySelectorAll('[data-olheiro]').forEach(x => x.remove());
    campos.forEach((t, i) => { t.value = valores[i]; });
    zerar(ov, caixa);
    volta();
  }
  return linhas;
}
