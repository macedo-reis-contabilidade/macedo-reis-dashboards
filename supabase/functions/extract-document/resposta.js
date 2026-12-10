// A resposta da leitura com IA em JSON (10/12/2026). Na foto de lado do cartão ponto, o modelo escrevia antes do JSON
// ("o documento está girado, o topo está à direita… então a resposta é {…}") e a função devolvia "não pôde ser
// interpretada como JSON": de 11 cartões, a maioria voltou assim. Vale, nesta ordem: o texto inteiro (sem a cerca
// ```json); o último bloco ```json do texto; o último objeto { … } completo do texto que se lê como JSON. `aceita` diz
// o que conta como resposta (no cartão ponto, o que tem "documentos" ou "topo_na_imagem"), pra um objeto de dentro de
// uma resposta cortada no meio não passar pela resposta inteira.
// → { ok: true, valor } | { ok: false }
export function jsonDaResposta(texto, aceita = null) {
  const t = String(texto == null ? '' : texto).trim();
  if (!t) return { ok: false };
  const tenta = s => {
    let v;
    try { v = JSON.parse(s); } catch { return null; }
    if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
    if (aceita && !aceita(v)) return null;
    return { ok: true, valor: v };
  };
  const limpo = t.replace(/^```(?:json)?\s*\n?/i, '').replace(/\n?```\s*$/i, '').trim();
  const inteiro = tenta(limpo);
  if (inteiro) return inteiro;
  const blocos = [...t.matchAll(/```(?:json)?[ \t]*\n([\s\S]*?)```/gi)].map(m => m[1].trim());
  for (let i = blocos.length - 1; i >= 0; i--) { const r = tenta(blocos[i]); if (r) return r; }
  const objetos = objetosDoTexto(t);
  for (let i = objetos.length - 1; i >= 0; i--) { const r = tenta(objetos[i]); if (r) return r; }
  return { ok: false };
}

// Os trechos { … } do texto que são JSON, na ordem: as chaves equilibradas fora das aspas; o trecho que não se lê (uma
// chave solta na prosa) é pulado e a procura segue do caractere seguinte. O objeto de dentro de um JSON inteiro não
// entra sozinho (a procura segue depois do fim dele).
export function objetosDoTexto(texto) {
  const t = String(texto || '');
  const out = [];
  let i = 0;
  while (i < t.length) {
    const ini = t.indexOf('{', i);
    if (ini < 0) break;
    const fim = fechamento(t, ini);
    if (fim < 0) { i = ini + 1; continue; }
    const trecho = t.slice(ini, fim + 1);
    let valeu = false;
    try { JSON.parse(trecho); valeu = true; } catch { /* não é JSON */ }
    if (valeu) { out.push(trecho); i = fim + 1; } else i = ini + 1;
  }
  return out;
}

// onde fecha a chave aberta em `ini` (-1: não fecha até o fim do texto)
function fechamento(t, ini) {
  let prof = 0, emTexto = false, escape = false;
  for (let j = ini; j < t.length; j++) {
    const c = t[j];
    if (emTexto) {
      if (escape) escape = false;
      else if (c === '\\') escape = true;
      else if (c === '"') emTexto = false;
      continue;
    }
    if (c === '"') emTexto = true;
    else if (c === '{') prof++;
    else if (c === '}') { prof--; if (prof === 0) return j; }
  }
  return -1;
}

// No cartão ponto, a resposta é a leitura ("documentos") ou o lado do topo da foto de lado ("topo_na_imagem": um dos três
// lados; o "<lado>" do prompt, copiado na conversa, não é resposta).
export const respostaDoCartao = v => Array.isArray(v.documentos)
  || (typeof v.topo_na_imagem === 'string' && /^(esquerda|direita|baixo)$/i.test(v.topo_na_imagem.trim()));
