// ============================================================
// MACEDO & REIS — Edge Function empresa-link: o link público da constituição, da transformação do MEI em ME e da alteração de empresa (empresa.html).
// O código está em servidor.ts, no repositório, com as regras da página (assets/js); a função o importa do arquivo cru do
// GitHub, no commit fixado abaixo: roda exatamente o que estava naquele commit. Mudou o servidor.ts ou o que ele importa?
// Publique, troque o commit daqui, publique de novo e reimplante — tests/empresa-pedido.test.mjs avisa quando ficou pra trás.
// verify_jwt = true: a página chama com a chave anônima; o servidor.ts tem a trava de envios e grava com a chave de servidor.
// ============================================================
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { atender } from "https://raw.githubusercontent.com/macedo-reis-contabilidade/macedo-reis-dashboards/0000000000000000000000000000000000000000/supabase/functions/empresa-link/servidor.ts";

Deno.serve(atender);
