// ============================================================
// A jornada dos funcionários pelo Domínio, na ficha da empresa do assistente (23/12/2026). Em 24/11 a Vitória pediu o
// horário dos funcionários de uma empresa, e ele respondeu que o sistema não tinha: a ponte traz desde 11/11 a foto do dia
// (dominio_jornadas), somada por empresa e jornada — quantos, os dias e as horas, nunca o nome nem o salário.
// Só o que o Domínio mostra e quantos passam do limite da lei; o que falta em cada empresa (a jornada nova, a hora de quem
// recebe por hora, o S-2206) é conta da tela Escala 6x1, e o texto manda pra lá. Puro, sem import: a tela tem as regras
// dela (assets/js/jornada-6x1.js e jornada-virada.js), que mudam com a lei sem precisar publicar a função de novo.
// ============================================================

const DIAS = ['segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado', 'domingo'];
const num = v => (v === null || v === undefined || v === '' || !Number.isFinite(Number(v))) ? null : Number(v);
const juntar = p => p.length < 2 ? (p[0] || '') : p.slice(0, -1).join(', ') + ' e ' + p[p.length - 1];
const diaBR = s => /^\d{4}-\d{2}-\d{2}/.test(String(s || '')) ? String(s).slice(0, 10).split('-').reverse().join('/') : '';
const horas = v => String(Math.round(v * 100) / 100).replace('.', ',');
const relogio = min => Math.floor(min / 60) + 'h' + (min % 60 ? String(Math.round(min % 60)).padStart(2, '0') : '');

/** O limite da semana no dia (a EC 141/2026, art. 6º): 44 até 15/12/2026, 42 até 15/12/2027, 40 depois. */
export const limiteDaSemana = hoje => String(hoje) >= '2027-12-16' ? { horas: 40, desde: '2027-12-16' } : String(hoje) >= '2026-12-16' ? { horas: 42, desde: '2026-12-16' } : { horas: 44, desde: null };

/** Os dias de trabalho da semana do Domínio (7 letras, de segunda a domingo: T trabalha, C compensado, F folga) em
 *  palavras: "de segunda a sexta, com o sábado compensado"; nada quando ela não diz os dias. */
export function diasDaSemana(semana) {
  const s = String(semana || '');
  if (!/^[TCF-]{7}$/.test(s) || !s.includes('T')) return '';
  if (/^T{7}$/.test(s)) return 'nos 7 dias, com a folga em rodízio';
  const partes = [];
  for (let i = 0; i < 7;) {
    if (s[i] !== 'T') { i++; continue; }
    let f = i; while (f + 1 < 7 && s[f + 1] === 'T') f++;
    if (f - i >= 2) partes.push('de ' + DIAS[i] + ' a ' + DIAS[f]); else for (let k = i; k <= f; k++) partes.push((k === i && !partes.length ? 'na ' : '') + DIAS[k]);
    i = f + 1;
  }
  const comp = [...s].map((c, i) => c === 'C' ? DIAS[i] : null).filter(Boolean);
  return juntar(partes).replace(/^na (sábado|domingo)/, 'no $1') + (comp.length ? ', com ' + juntar(comp.map(d => (d === 'sábado' || d === 'domingo' ? 'o ' : 'a ') + d)) + ' compensado' + (comp.length > 1 ? 's' : '') : '');
}

// fora do controle de jornada (CLT, art. 62): o limite não vale
const foraDoControle = g => [2, 3, 6].includes(num(g.controle));
// a 12x36 e as outras escalas sem os dias da semana cabem pela média: quem confere é a tela
const porEscala = g => !diasDaSemana(g.semana) && [1, 2].includes(num(g.tipo_escala));

/** Quantos passam do limite da semana no dia. */
export const acimaDoLimite = (linhas, hoje) => (linhas || []).filter(g => !foraDoControle(g) && !porEscala(g) && num(g.horas_semana) > limiteDaSemana(hoje).horas)
  .reduce((n, g) => n + (num(g.empregados) || 0), 0);

/** A linha do ver_empresa: '' sem nenhum funcionário com jornada no Domínio. */
export function textoDasJornadas(linhas, hoje, id = '') {
  const ls = (linhas || []).filter(g => num(g.empregados) > 0).sort((a, b) => num(b.empregados) - num(a.empregados));
  if (!ls.length) return '';
  const total = ls.reduce((n, g) => n + num(g.empregados), 0);
  const grupos = ls.slice(0, 10).map(g => {
    const quais = foraDoControle(g) ? 'fora do controle de jornada (CLT, art. 62)' : diasDaSemana(g.semana) || (num(g.tipo_escala) === 1 ? 'na 12x36' : num(g.tipo_escala) === 2 ? 'na 24x72' : 'sem os dias no Domínio');
    return g.empregados + ' ' + quais + (num(g.horas_semana) ? ', ' + horas(num(g.horas_semana)) + ' h por semana' : '') + (num(g.min_maior_dia) ? ', o dia mais longo com ' + relogio(num(g.min_maior_dia)) : '')
      + (num(g.unidade) === 1 ? ', salário por hora' : '');
  });
  const lim = limiteDaSemana(hoje), acima = acimaDoLimite(ls, hoje);
  return 'A jornada dos funcionários no Domínio (foto de ' + diaBR(ls[0].dados_ate) + ', só quantos: o nome e o horário de cada um ficam no Domínio): ' + grupos.join(' · ') + (ls.length > 10 ? ' · e mais ' + (ls.length - 10) + ' jornadas' : '')
    + (lim.desde ? ' — ' + (acima ? acima + ' de ' + total + ' acima das ' + lim.horas + ' horas por semana que valem desde ' + diaBR(lim.desde) : 'nenhum acima das ' + lim.horas + ' horas por semana que valem desde ' + diaBR(lim.desde)) : '')
    + '. O que falta acertar no Domínio e o S-2206: a tela Escala 6x1 do DP (dp-jornada.html' + (id ? '?empresa=' + id : '') + ')';
}
