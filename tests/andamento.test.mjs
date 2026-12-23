// As linhas do andamento das tarefas (assets/js/andamento.js, 19/12/2026): o texto escapado e o endereço do Drive como
// o link "abrir no Drive". E o andamento inteiro (23/12/2026): quem fez pelo nome, a leitura que falha e a que chega
// atrasada. Rodar com: node tests/andamento.test.mjs
import { andamentoHtml, linhasDoAndamento, pintarAndamento } from '../assets/js/andamento.js';

let falhas = 0;
const chk = (nome, cond, extra) => { if (!cond) falhas++; console.log((cond ? '  ✓ ' : '  ✗ ') + nome + (!cond && extra !== undefined ? ' → ' + JSON.stringify(extra) : '')); };
const link = url => '<a href="' + url + '" target="_blank" rel="noopener noreferrer"'
  + ' style="text-decoration:underline;text-underline-offset:2px">abrir no Drive</a>';
const LINK = link('https://drive.google.com/file/d/1AbCdEfGhIjK_lm-N0/view');

console.log('O andamento das tarefas:');
chk('o texto sem endereço só escapado', andamentoHtml('Status alterado para: Concluída.') === 'Status alterado para: Concluída.'
  && andamentoHtml(null) === '' && andamentoHtml(undefined) === '');
chk('o HTML vira texto (o nome que veio de fora)', andamentoHtml('<img src=x onerror="alert(1)"> & \'a\'')
  === '&lt;img src=x onerror=&quot;alert(1)&quot;&gt; &amp; &#39;a&#39;');
const ponte = 'Guia da parcela de 12/2026 do Parcelamento do Simples Nacional (R$ 53,81) emitida pela ponte da Receita, no Drive da empresa: '
  + 'https://drive.google.com/file/d/1AbCdEfGhIjK_lm-N0/view';
chk('a linha da ponte: o endereço da guia vira o link, em aba nova', andamentoHtml(ponte)
  === 'Guia da parcela de 12/2026 do Parcelamento do Simples Nacional (R$ 53,81) emitida pela ponte da Receita, no Drive da empresa: ' + LINK, andamentoHtml(ponte));
chk('a pontuação do fim da frase fica fora do link', andamentoHtml('Veja (https://drive.google.com/file/d/1AbCdEfGhIjK_lm-N0/view).')
  === 'Veja (' + LINK + ').');
chk('o endereço com & vai escapado no atributo (o navegador lê o &)', andamentoHtml('https://docs.google.com/document/d/abc123def456/edit?usp=sharing&x=1')
  .startsWith('<a href="https://docs.google.com/document/d/abc123def456/edit?usp=sharing&amp;x=1"'));
chk('duas guias na mesma linha: dois links', (andamentoHtml('A https://drive.google.com/file/d/AAAAAAAAAA/view e B https://drive.google.com/file/d/BBBBBBBBBB/view')
  .match(/<a /g) || []).length === 2);
chk('aspas e ângulos não saem do endereço (o link para antes deles, e o resto é texto)',
  andamentoHtml('https://drive.google.com/file/d/AAAAAAAAAA"onmouseover="alert(1)') === link('https://drive.google.com/file/d/AAAAAAAAAA')
    + '&quot;onmouseover=&quot;alert(1)'
  && andamentoHtml('https://drive.google.com/file/d/AAAAAAAAAA<script>') === link('https://drive.google.com/file/d/AAAAAAAAAA') + '&lt;script&gt;');
chk('outro endereço fica texto (só o Drive e o Docs do Google viram link)', andamentoHtml('https://exemplo.com/a e http://drive.google.com/file/d/AAAAAAAAAA/view e javascript:alert(1)')
  === 'https://exemplo.com/a e http://drive.google.com/file/d/AAAAAAAAAA/view e javascript:alert(1)');
chk('o endereço do Drive sem caminho fica texto', andamentoHtml('https://drive.google.com/.') === 'https://drive.google.com/.');
chk('o domínio parecido fica texto', andamentoHtml('https://drive.google.com.exemplo.net/x') === 'https://drive.google.com.exemplo.net/x'
  && andamentoHtml('https://drive.google.com@exemplo.net/x') === 'https://drive.google.com@exemplo.net/x');

console.log('\nO andamento inteiro:');
const quando = s => 'em ' + s;
const H = (autor, descricao = 'Fez <b>isto</b>') => ({ created_at: '20/12', descricao, autor });
const um = linhasDoAndamento([H('rh@macedoereis.com.br')], quando);
chk('uma linha: quando, o que (escapado) e quem, pelo nome', um === '<div class="tl-item"><div class="tl-when">em 20/12</div><div class="tl-desc">Fez &lt;b&gt;isto&lt;/b&gt;</div><div class="tl-autor">Vitória</div></div>', um);
chk('na ordem em que vieram, com o link do Drive', (() => { const h = linhasDoAndamento([H('sistema', 'A'), H('sistema', 'B https://drive.google.com/file/d/AAAAAAAAAA/view')], quando);
  return h.indexOf('>A<') < h.indexOf('>B ') && h.includes(link('https://drive.google.com/file/d/AAAAAAAAAA/view')) && h.split('tl-item').length === 3; })());
chk('quem fez também escapado; sem quem, sem a linha dele', linhasDoAndamento([H('<i>x</i>')], quando).includes('&lt;i&gt;x&lt;/i&gt;') && !linhasDoAndamento([H(null)], quando).includes('tl-autor'));
chk('sem nenhuma, "Nenhum andamento ainda."', [[], null].every(l => linhasDoAndamento(l, quando) === '<div class="tl-empty">Nenhum andamento ainda.</div>'));

// um lugar da tela de mentira: o que está escrito nele e quem ouve o clique
const lugarNovo = () => ({ innerHTML: '', ouvintes: [], addEventListener(t, f) { this.ouvintes.push(f); },
  async tentar() { const b = { disabled: false, isConnected: false, textContent: '' }; this.ouvintes.forEach(f => f({ target: { closest: s => (s === '[data-tentar-leitura]' ? b : null) } })); await new Promise(r => setTimeout(r, 5)); } });
const l1 = lugarNovo();
let p1 = pintarAndamento(l1, { quando, ler: async () => ({ data: [H('sistema', 'Um')], error: null }) });
chk('enquanto lê, "Carregando…"', l1.innerHTML.includes('Carregando…'));
await p1;
chk('lido, as linhas', l1.innerHTML.includes('>Um<') && !l1.innerHTML.includes('Carregando'));
let falha = true, vezes = 0;
const l2 = lugarNovo();
await pintarAndamento(l2, { quando, ler: async () => { vezes++; return falha ? { data: null, error: { message: 'x' } } : { data: [H('sistema', 'Voltou')], error: null }; } });
chk('a leitura que falha diz isso, nunca "Nenhum andamento ainda"', l2.innerHTML.includes('Não consegui ler o andamento agora.') && l2.innerHTML.includes('data-tentar-leitura') && !l2.innerHTML.includes('Nenhum andamento'), l2.innerHTML);
falha = false; await l2.tentar();
chk('o "Tentar de novo" lê de novo', l2.innerHTML.includes('>Voltou<') && vezes === 2, { vezes, html: l2.innerHTML });
const l3 = lugarNovo();
await pintarAndamento(l3, { quando, ler: () => Promise.reject(new Error('sem rede')) });
chk('a rede que cai no meio também', l3.innerHTML.includes('Não consegui ler o andamento agora.'));
// a tarefa A demora, a pessoa abre a B: a resposta da A não entra no lugar da B
const l4 = lugarNovo(); let soltar;
const daA = pintarAndamento(l4, { quando, ler: () => new Promise(r => { soltar = () => r({ data: [H('sistema', 'da A')], error: null }); }) });
await pintarAndamento(l4, { quando, ler: async () => ({ data: [H('sistema', 'da B')], error: null }) });
soltar(); await daA;
chk('a resposta de outra tarefa, que chega depois, não entra', l4.innerHTML.includes('>da B<') && !l4.innerHTML.includes('da A'), l4.innerHTML);
chk('um ouvinte só por lugar, e o "Tentar de novo" repete a de agora', l4.ouvintes.length === 1);
await l4.tentar();
chk('… a da B', l4.innerHTML.includes('>da B<'));
await pintarAndamento(l4, { quando });
chk('sem tarefa, vazio', l4.innerHTML === '');

console.log(falhas ? '\n' + falhas + ' falha(s).' : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
