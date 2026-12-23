// ============================================================
// MACEDO & REIS — Dashboards · as datas de festa (23/12/2026)
// Um toque pequeno, e só nos dias certos: no Natal a carinha do assistente usa um gorro (assistente.js, .as-gorro no
// style.css) e a frase do Painel termina com o voto. Nada disso muda o que as telas fazem.
// Puro: a data vem de fora (o padrão é o relógio do computador). Testes: tests/festas.test.mjs.
// ============================================================
const FESTAS = [
  { chave: 'natal', de: '12-22', ate: '12-26', frase: () => 'Feliz Natal!' },
  { chave: 'ano-novo', de: '12-29', ate: '12-31', frase: ano => `Feliz ${ano + 1}!` },
  { chave: 'ano-novo', de: '01-01', ate: '01-08', frase: ano => `Feliz ${ano}!` }
];

/** A festa do dia: { chave: 'natal' | 'ano-novo', frase }, ou null nos dias comuns. */
export function festaDoDia(dia = new Date()) {
  const md = String(dia.getMonth() + 1).padStart(2, '0') + '-' + String(dia.getDate()).padStart(2, '0');
  const f = FESTAS.find(x => md >= x.de && md <= x.ate);
  return f ? { chave: f.chave, frase: f.frase(dia.getFullYear()) } : null;
}
