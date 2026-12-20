// =====================================================================
// MACEDO & REIS — O nome de quem entrou (20/12/2026)
// As contas do escritório são de setor (financeiro@, fiscal@, contabil@, rh@) e nenhuma tem o full_name no cadastro do
// login: a barra do alto da maior parte das telas mostrava "financeiro", "fiscal", "contabil", "rh", e a Agenda, "Samuel".
// Quem entrou ganha o nome da equipe pelo e-mail (assets/js/equipe.js); a conta que tiver o full_name fica com o dela, e
// o e-mail de fora da equipe fica como está. Uma regra só pro getCurrentUser do supabase.js e pro do banco falso dos
// testes (tests/harness/supabase.mock.js). Só o nome que a tela mostra: nada é gravado no cadastro do login.
// =====================================================================

import { nomePorEmail } from './equipe.js';

export function comNomeDaEquipe(user) {
  if (!user || typeof user !== 'object') return user;
  const meta = user.user_metadata && typeof user.user_metadata === 'object' ? user.user_metadata : {};
  if (String(meta.full_name || '').trim()) return user;
  const nome = nomePorEmail(user.email);
  return nome ? { ...user, user_metadata: { ...meta, full_name: nome } } : user;
}
