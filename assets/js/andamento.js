// ============================================================
// MACEDO & REIS — As linhas do andamento das tarefas (19/12/2026, com as guias dos parcelamentos que a ponte da Receita
// emite: o link de cada guia entra no andamento da tarefa do mês)
// O texto vai escapado e o endereço do Google Drive (ou do Docs) vira o link "abrir no Drive", em aba nova. Só o Drive
// e o Docs viram link (o que a ponte escreve e o que a equipe cola de um arquivo); qualquer outro endereço fica texto.
// E o desenho do andamento inteiro (`pintarAndamento`, 23/12/2026), um só pra Agenda, as Tarefas de cada setor
// (tarefas-engine.js), a tarefa das Obrigações fiscais e os Alvarás: quem fez sai pelo nome, nunca pelo e-mail; a leitura
// que falha diz isso, com o "Tentar de novo" (até ali, as quatro diziam "Nenhum andamento ainda"); e a resposta que chega
// depois de outra tarefa aberta não entra no lugar da dela. Teste: tests/andamento.test.mjs.
// ============================================================
import { avisoDaLeitura, ouvirTentar, semRejeitar } from './leitura-falha.js';
import { quemFez } from './nome-da-conta.js';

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

/** As linhas do andamento, na ordem em que vieram: quando (a tela diz como escrever), o que e quem. */
export function linhasDoAndamento(linhas, quando) {
  if (!linhas || !linhas.length) return '<div class="tl-empty">Nenhum andamento ainda.</div>';
  return linhas.map(h => {
    const quem = quemFez(h.autor);
    return '<div class="tl-item"><div class="tl-when">' + esc(quando(h.created_at)) + '</div><div class="tl-desc">' + andamentoHtml(h.descricao) + '</div>'
      + (quem ? '<div class="tl-autor">' + esc(quem) + '</div>' : '') + '</div>';
  }).join('');
}

const VEZ = new WeakMap();   // o lugar → a leitura de agora: a que o "Tentar de novo" repete, e a única que pode desenhar

/** Lê e desenha o andamento num lugar. ler() devolve a consulta ({ data, error }); sem ela, o lugar fica vazio. */
export async function pintarAndamento(lugar, { ler, quando } = {}) {
  if (!VEZ.has(lugar)) ouvirTentar(lugar, () => VEZ.get(lugar)());
  const esta = () => pintarAndamento(lugar, { ler, quando });
  VEZ.set(lugar, esta);
  if (!ler) { lugar.innerHTML = ''; return; }
  lugar.innerHTML = '<div class="tl-empty">Carregando…</div>';
  const { data, error } = await semRejeitar(ler());
  if (VEZ.get(lugar) !== esta) return;   // outra tarefa abriu enquanto esta lia
  lugar.innerHTML = error ? avisoDaLeitura('o andamento', true) : linhasDoAndamento(data, quando);
}
