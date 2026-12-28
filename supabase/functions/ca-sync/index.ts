// ============================================================
// MACEDO & REIS — Edge Function ca-sync: o espelho do Conta Azul do escritório (ca_parcelas, ca_baixas, ca_categorias),
// lido pelos Relatórios Vivos. O código está em servidor.ts, no repositório; a função o importa do arquivo cru do GitHub, no
// commit fixado abaixo: roda exatamente o que estava naquele commit. Mudou o servidor.ts? Publique, troque o commit daqui,
// publique de novo e reimplante — o teste avisa quando ficou pra trás.
// verify_jwt = false: a tranca é a chave do sincronismo (x-sync-key = configuracoes_escritorio.ca_sync_key), que só o
// servidor lê; os agendadores do banco a mandam. Segredos: CA_CLIENT_ID, CA_CLIENT_SECRET.
// ============================================================
import { createClient } from 'npm:@supabase/supabase-js@2';
import { criarServidor } from 'https://raw.githubusercontent.com/macedo-reis-contabilidade/macedo-reis-dashboards/87f81b51dbfbeae7f7c172f943a55a2679865aae/supabase/functions/ca-sync/servidor.ts';

Deno.serve(criarServidor(createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)));
