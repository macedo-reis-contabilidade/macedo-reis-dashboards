// As linhas do andamento das tarefas (assets/js/andamento.js, 19/12/2026): o texto escapado e o endereço do Drive como
// o link "abrir no Drive". Rodar com: node tests/andamento.test.mjs
import { andamentoHtml } from '../assets/js/andamento.js';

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

console.log(falhas ? '\n' + falhas + ' falha(s).' : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
