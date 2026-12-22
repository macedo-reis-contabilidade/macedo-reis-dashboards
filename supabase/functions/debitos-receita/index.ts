// ============================================================
// MACEDO & REIS — Edge Function debitos-receita: os débitos da Receita com o valor (22/12/2026)
// A lógica está em servidor.js, com o leitor do relatório (assets/js/situacao-pdf.js), testada no node:
// tests/debitos-receita.test.mjs. A função importa esse código do repositório (o arquivo cru do GitHub), no commit fixado
// abaixo: roda exatamente o que estava naquele commit. Mudou um dos dois? Publique, troque o commit daqui pelo novo, publique
// de novo e reimplante a função — o teste avisa quando o commit fixado ficou pra trás.
// verify_jwt = true · a chave de quem chama em configuracoes_escritorio.debitos_chave (só o servidor lê) · segredos: os do
// Drive (GOOGLE_OAUTH_CLIENT_ID, GOOGLE_OAUTH_CLIENT_SECRET e GOOGLE_OAUTH_REFRESH_TOKEN, os da função ponte).
// O leitor de PDF é o unpdf (o pdf.js da Mozilla empacotado pra servidor), na versão exata.
// ============================================================
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.0";
import { getDocumentProxy } from "npm:unpdf@2.2.3";
import { criarServidor } from "https://raw.githubusercontent.com/macedo-reis-contabilidade/macedo-reis-dashboards/6781235963a2b8691112f4c7da9a956a45f9deb8/supabase/functions/debitos-receita/servidor.js";

// dos segredos do projeto, só os do Drive passam pro servidor.js
const SEGREDOS = new Set(["GOOGLE_OAUTH_CLIENT_ID", "GOOGLE_OAUTH_CLIENT_SECRET", "GOOGLE_OAUTH_REFRESH_TOKEN"]);

Deno.serve(criarServidor({
  criarDb: () => createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } }),
  env: (k: string) => (SEGREDOS.has(k) ? Deno.env.get(k) ?? null : null),
  abrirPdf: (dados: Uint8Array) => getDocumentProxy(dados),
}));
