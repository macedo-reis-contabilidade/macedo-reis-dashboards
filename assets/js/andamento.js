// ============================================================
// MACEDO & REIS — As linhas do andamento das tarefas (19/12/2026, com as guias dos parcelamentos que a ponte da Receita
// emite: o link de cada guia entra no andamento da tarefa do mês)
// O texto vai escapado e o endereço do Google Drive (ou do Docs) vira o link "abrir no Drive", em aba nova. Só o Drive
// e o Docs viram link (o que a ponte escreve e o que a equipe cola de um arquivo); qualquer outro endereço fica texto.
// Usado na Agenda e nas Tarefas de cada setor (tarefas-engine.js). Teste: tests/andamento.test.mjs.
// ============================================================

const RX_DRIVE = /https:\/\/(?:drive|docs)\.google\.com\/[^\s<>"'`]+/g;
const FIM_DA_FRASE = /[.,;:!?)\]]+$/;     // a pontuação do fim da frase não é do endereço
const esc = t => String(t == null ? '' : t)
  .replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));

/** O HTML de uma linha do andamento: o texto escapado, com o endereço do Drive como o link "abrir no Drive". */
export function andamentoHtml(texto) {
  const s = String(texto == null ? '' : texto);
  let out = '', i = 0;
  for (const m of s.matchAll(RX_DRIVE)) {
    if (m.index < i) continue;
    const sobra = FIM_DA_FRASE.exec(m[0]);
    const url = sobra ? m[0].slice(0, -sobra[0].length) : m[0];
    if (url.length <= 'https://drive.google.com/'.length) continue;
    out += esc(s.slice(i, m.index)) + '<a href="' + esc(url) + '" target="_blank" rel="noopener noreferrer"'
      + ' style="text-decoration:underline;text-underline-offset:2px">abrir no Drive</a>';
    i = m.index + url.length;
  }
  return out + esc(s.slice(i));
}
