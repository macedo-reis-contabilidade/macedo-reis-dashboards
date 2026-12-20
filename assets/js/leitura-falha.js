// A leitura que falha não vira lista vazia (19/12/2026, a regra 2f do CLAUDE.md): o aviso de quando o banco não respondeu,
// um só pras telas. "Não consegui ler as tarefas agora." quando nada chegou ainda; "Não consegui atualizar a lista agora."
// quando o que está na tela é da leitura de antes, que fica. O botão "Tentar de novo" leva o data-tentar-leitura: a tela
// ouve o clique no lugar onde pôs o aviso. O estilo é o .leitura-falha do style.css. Puro: sem banco e sem a tela.

const ICONE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
  + '<path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17v.01"/></svg>';
const esc = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// oque: "as tarefas", "as conversas", "os processos"…; nunca: nada daquilo chegou ainda nesta tela
export function textoDaFalha(oque, nunca) {
  return nunca
    ? { titulo: 'Não consegui ler ' + oque + ' agora.', texto: 'A internet ou o sistema não respondeu. Nada se perdeu: tente de novo.' }
    : { titulo: 'Não consegui atualizar a lista agora.', texto: 'O que está na tela pode estar desatualizado.' };
}

export function avisoDaLeitura(oque, nunca) {
  const { titulo, texto } = textoDaFalha(oque, nunca);
  return '<div class="leitura-falha" role="alert">' + ICONE + '<div class="leitura-falha-txt"><b>' + esc(titulo) + '</b>' + esc(texto) + '</div>'
    + '<button type="button" class="btn btn-primary btn-sm" data-tentar-leitura>Tentar de novo</button></div>';
}

// o clique no "Tentar de novo" de dentro do lugar: o botão fica "Tentando…" até a tela se desenhar de novo
export function ouvirTentar(lugar, tentar) {
  if (!lugar) return;
  lugar.addEventListener('click', e => {
    const b = e.target && e.target.closest ? e.target.closest('[data-tentar-leitura]') : null;
    if (!b || b.disabled) return;
    b.disabled = true; b.textContent = 'Tentando…';
    Promise.resolve().then(tentar).catch(() => {}).finally(() => { if (b.isConnected) { b.disabled = false; b.textContent = 'Tentar de novo'; } });
  });
}

// a consulta que nunca rejeita: sempre { data, error }, com o erro também quando a rede cai no meio
export const semRejeitar = q => Promise.resolve(q).then(
  r => r || { data: null, error: { message: 'sem resposta' } },
  e => ({ data: null, error: e || { message: 'falhou' } }));
