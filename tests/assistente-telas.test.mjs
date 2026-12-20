// O mapa das telas que o assistente do escritório recebe (TELAS_TXT de supabase/functions/assistente/prompt.js) e as
// perguntas prontas de cada tela no balão (TELAS de assets/js/assistente-escritorio.js), 19/12/2026: o assistente
// mandava a equipe pra telas que saíram (as Sugestões de melhoria, os Pareceres, as Tarefas recorrentes de cada setor) e
// não conhecia as de novembro e dezembro. Aqui: toda tela que o mapa cita existe e não é só um redirecionamento, as telas
// dos painéis estão no mapa e cada chave das perguntas prontas é uma tela que existe.
import { readFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { TELAS_TXT, INSTRUCOES } from '../supabase/functions/assistente/prompt.js';
import { PAINEIS, telasDe } from '../assets/js/modulos.js';
import { TELAS_DO_PAINEL } from '../assets/js/busca-geral.js';

const raiz = new URL('../', import.meta.url).pathname;
let falhas = 0;
const chk = (nome, ok, extra) => { console.log((ok ? '  ok   ' : '  FALHA ') + nome + (ok || extra === undefined ? '' : ' — ' + extra)); if (!ok) falhas++; };

// a tela que só redireciona (a que saiu do painel e ficou pros links antigos): pequena e com o location.replace
const soRedireciona = arq => { const s = readFileSync(raiz + arq, 'utf8'); return s.length < 3000 && /location\.replace\(/.test(s); };

console.log('O mapa das telas do assistente (o prompt):');
const citadas = [...new Set([...TELAS_TXT.matchAll(/(?<![\w/.-])((?:clientes\/)?[a-z0-9-]+\.html)/g)].map(m => m[1]))];
chk('o mapa cita as telas pelo arquivo', citadas.length >= 50, citadas.length);
const faltam = citadas.filter(a => !existsSync(raiz + a));
chk('toda tela citada existe', faltam.length === 0, faltam.join(', '));
const redirecionam = citadas.filter(a => existsSync(raiz + a) && soRedireciona(a));
chk('nenhuma tela citada é só um redirecionamento (a que saiu do painel)', redirecionam.length === 0, redirecionam.join(', '));
chk('as telas que saíram não aparecem: as Sugestões de melhoria, os Pareceres, as Tarefas recorrentes à parte e as Notas fiscais XML',
  !/Sugest[õo]es de melhoria|Pareceres|dp-pareceres|-sugestoes\.html|-regras\.html|fiscal-xml\.html/.test(TELAS_TXT));
chk('a busca (Ctrl+K) está no mapa', /Buscar/.test(TELAS_TXT) && /Ctrl\+K/.test(TELAS_TXT));

// as telas dos painéis: cada uma no mapa pelo arquivo, fora as Tarefas e os Relatórios de cada setor, que o mapa diz de
// uma vez ("cada setor tem o painel dele com as Tarefas do setor e os Relatórios"). A tela nova entra no mapa na próxima
// publicação da função assistente (o prompt vai no commit fixado: mexer nele é reimplantar a função, com o ok do Samuel).
// Por isso a falta só reprova quando o prompt já mudou desde o commit fixado — a publicação vai acontecer de qualquer
// jeito, e ela leva as telas novas; com o prompt igual ao publicado, a falta é só dita.
const dosPaineis = new Set();
for (const p of Object.keys(PAINEIS)) { dosPaineis.add(p); for (const t of telasDe(p)) dosPaineis.add(t.href); }
for (const [href] of TELAS_DO_PAINEL) dosPaineis.add(href);
const geral = a => /-(tarefas|relatorios)\.html$/.test(a);
const foraDoMapa = [...dosPaineis].filter(a => !geral(a) && !citadas.includes(a));
const fixado = (/raw\.githubusercontent\.com\/macedo-reis-contabilidade\/macedo-reis-dashboards\/([0-9a-f]{40})\//.exec(readFileSync(raiz + 'supabase/functions/assistente/index.ts', 'utf8')) || [])[1];
let publicado = null;
try { publicado = execFileSync('git', ['show', fixado + ':supabase/functions/assistente/prompt.js'], { cwd: raiz, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1 << 24 }); } catch (e) { publicado = null; }
const promptMudou = publicado === null || publicado.replace(/\r\n/g, '\n') !== readFileSync(raiz + 'supabase/functions/assistente/prompt.js', 'utf8').replace(/\r\n/g, '\n');
if (promptMudou || !foraDoMapa.length) chk('toda tela dos painéis está no mapa (menos as Tarefas e os Relatórios de cada setor, ditos de uma vez)', foraDoMapa.length === 0, foraDoMapa.join(', '));
else console.log('  nota  telas novas, pro mapa na próxima publicação da função assistente: ' + foraDoMapa.join(', '));
chk('as Tarefas e os Relatórios dos setores, ditos de uma vez, com a aba Recorrentes', /as Tarefas do setor/.test(TELAS_TXT) && /aba Recorrentes/.test(TELAS_TXT) && /Relatórios/.test(TELAS_TXT));

console.log('Os dados novos (as instruções):');
chk('as NFS-e, as guias pagas, de quem é a procuração e os prazos do DP', /modelo = nfse/.test(INSTRUCOES) && /receita_pagamentos/.test(INSTRUCOES)
  && /autorizacao_via/.test(INSTRUCOES) && /dominio_dp_prazos/.test(INSTRUCOES));

console.log('As perguntas prontas de cada tela (o balão):');
const balao = readFileSync(raiz + 'assets/js/assistente-escritorio.js', 'utf8');
const ini = balao.indexOf('const TELAS = {'), fim = balao.indexOf('\n};', ini);
const bloco = balao.slice(ini, fim);
const chaves = [...bloco.matchAll(/'((?:clientes\/)?[a-z0-9-]+\.html)':\s*\{/g)].map(m => m[1]);
chk('o balão tem as telas', chaves.length >= 40, chaves.length);
const semArquivo = chaves.filter(a => !existsSync(raiz + a));
chk('cada tela das perguntas prontas existe', semArquivo.length === 0, semArquivo.join(', '));
const novas = ['fiscal-nfse-tomadas.html', 'fiscal-nfse-prestadas.html', 'integracao-receita.html', 'integracao-dominio.html', 'dp-ferias.html', 'dp-decimo-terceiro.html',
  'societario-certificados.html', 'comercial-consultorias.html', 'relatorios-vivos.html'];
chk('as telas novas com as perguntas prontas', novas.every(a => chaves.includes(a)), novas.filter(a => !chaves.includes(a)).join(', '));

if (falhas) { console.log('\n' + falhas + ' falha(s)'); process.exit(1); }
console.log('\nTudo certo.');
