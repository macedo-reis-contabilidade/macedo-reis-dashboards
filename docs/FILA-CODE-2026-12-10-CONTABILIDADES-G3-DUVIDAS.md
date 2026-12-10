# Dúvidas e números — fila de 10/12/2026 das contabilidades do grupo 3 · branch `fila-10-12-contabilidades-g3`

> Só contagens e proporções. Nenhuma empresa, código, valor, dia ou conta: tudo isso fica no PC, em
> `C:\ponte-dominio\fechamento\contabilidades\`. Nada foi gravado no Domínio, nada foi importado e a ponte não mudou.
> **Parcial (o ponto de controle do item 2.3)**: as 2 empresas do item 2.2 e o grupo 4. O resto do grupo 3, o índice
> e os totais vêm no fim (item 5).

## 1. O que o catálogo disse do cabeçalho do extrato (o 1.1)
- O cabeçalho da importação do extrato (`CTEXTRATO_BANCARIO_LANCAMENTO`) guarda a conta, a competência, o saldo
  inicial e a natureza dele, e a origem do registro. **Não guarda o período (o primeiro e o último dia) nem o saldo
  final.** As linhas (`_ITEM`) têm o dia, o valor e o lado; a descrição da linha não foi lida.
- Então o fim do extrato de cada conta é **o último dia com linha**, como a fila manda. Com uma regra a mais, da
  revisão do 2.2: o mês fica coberto também quando a importação da competência daquele mês chega ao **último dia útil**
  dele. Os dias depois são fim de semana ou feriado, pelo calendário da ponte, `ultimo_util`. Sem isso, o mês que
  termina num sábado ou domingo nunca ficava coberto. O mês coberto assim sai marcado "até o último dia útil: conferir".
- **O ponto 16 ficou só com o pagamento classificado fora da conta.** A fila manda comparar o saldo do banco com o do
  extrato só se o Domínio guarda o saldo final, e não guarda. A primeira versão comparava o saldo inicial da última
  importação com o saldo da conta no mês anterior. A revisão mostrou que isso a fila não pede, e saiu: é a opção que
  muda menos.

## 2. O que foi feito até aqui
- **O script** (`ponte/rascunhos/contabilidades.py`) ganhou o `--grupo 3` e o `--grupo 4`, e há 3 consultas novas:
  - `contabilidades_extrato.sql`: as linhas do extrato do período, sem a descrição;
  - `contabilidades_extrato_cab.sql`: as importações, com a competência, o saldo inicial e quantas linhas;
  - `contabilidades_g4.sql`: só contagens, de todo o tempo.

  Ele lê o `lista-grupo3.json` e o `honorarios-grupo3.json`, e não mexe no `lista.json`, no `honorarios.json` nem nas
  pastas das 68. Todo o código novo está atrás do `--grupo`. **Nenhuma das 68 entra no `--grupo 3` ou `4`**: se uma
  das 68 aparecer no grupo 3 ou no 4 de hoje (por ter passado a importar o extrato depois de 07/12), ela fica de fora e
  a tela diz quantas. Hoje, nenhuma das 16 do grupo 3 nem das 3 do grupo 4 está entre as 68.
- **A lista** (Antes 4): no grupo 3 com mês aberto, 16 empresas e 82 meses; no grupo 4, 3 empresas e 26 meses. Os
  números são iguais aos da fila. Das 17 do grupo 3 com mês aberto em 07/12, 16 seguem.
- **Os honorários** (Antes 5): a resposta veio com 89 empresas (64 ligadas pelo id do Conta Azul, 23 pelo nome, 2 sem
  ligação), com o espelho desde 12/2024.
- **As 68 seguem iguais** (o 2.1, rodado de novo depois dos consertos da revisão):
  - as posições 1, 12 e 53, remontadas noutra pasta sem consultar o Domínio, saíram iguais byte a byte, 114 de 114
    arquivos (o relatório sem a hora e o resumo sem o tempo);
  - a impressão de antes confere com as 68 inteiras: 2.519 de 2.519 arquivos.

## 3. As decisões na dúvida (a opção que muda menos)
- **O caminho, caixa ou banco, é por tipo e por conta, não só por tipo.** A fila diz "pra cada tipo… conte os meses de
  cada caminho". Num tipo que junta contas diferentes isso misturava coisas distintas: nos pares fixos, o pró-labore
  com os salários; no DAS e na GPS sem o Integra; nos honorários. Por exemplo, um aluguel pago pelo caixa e um seguro
  pago pelo banco ganhariam o mesmo caminho. Cada coisa (o tipo numa conta) tem agora o seu, pela regra de 18/11. No
  resumo e no DUVIDAS, só o tipo.
- **O empate entre caixa e banco vai pro banco**: não é gerado e vai pra lista.
- **Sem passado, valem os meses abertos que o Domínio já tem. Sem eles também, o banco.** Também não é gerado.
- **O mês sem linha nenhuma do extrato** não fica coberto: no meio do extrato, ou antes da primeira linha dele no
  período, sem lançamento da conta e sem a importação daquela competência. Ele entra no pedido ao cliente.
- **"Sem nada no Domínio" só quando o extrato do mês está coberto.** Sem o extrato não dá pra dizer que não houve
  movimento: o mês fica "falta o extrato". No relatório, os meses sem nada com o extrato faltando aparecem à parte:
  "não marcar sem movimento antes de ele chegar".
- **A apuração do mês do Simples com venda e sem o DAS apurado no Domínio conta como não lançada**, com o aviso "rodar
  a apuração do Simples". O mês não sai "parece pronto".
- **Os honorários sem o Conta Azul**: o passado com o pagamento do a pagar conta como "provisionava", mesmo sem o par
  da provisão. Quando os pagamentos foram todos pra lista "vem com o extrato", a coluna do índice diz isso, e não "sem
  honorários".
- **O serviço do sócio, o recebimento e os fornecedores que foram pra lista** ficam assim:
  - o sócio sai com a situação "vem com o extrato" (ou "numa linha do extrato sem lançamento"), no lugar de "entrou";
  - os pontos 3 e 4 dizem de onde veio o caminho do banco (o passado, os meses abertos, ou nenhum passado);
  - se a linha já está no extrato sem lançamento, os pontos 3 e 4 mandam classificar a linha.
- **A prova é a mesma conta de 07/12, só do que o gerador faz pelo caixa** (o 1.7). Em empresa em que nada é gerado e
  a prova não tem o que comparar, ela fica sem prova, e o relatório diz. Na de 22 meses abertos, o passado de
  referência é anterior a 2025, fora do alcance das guias do Integra (a leitura delas começa em 01/01/2025). Por isso
  a prova dela compara os pagamentos do contador com nada gerado e dá 0%. A conta é a de 07/12 e não mudou.

## 4. As 2 empresas do item 2.2 (escolhidas pelo script)
| | a de mais meses abertos (a 6ª do grupo 3) | uma só com 10/2026 (a 1ª do grupo 3) |
|---|---|---|
| meses abertos | 22 | 1 |
| parece pronto · falta o extrato · falta outra coisa · sem nada | 0 · 10 · 12 · 0 | 0 · 1 · 0 · 0 |
| contas de banco (com extrato · sem) | 4 (2 · 2) | 1 (1 · 0) |
| contas com extrato faltando | 4 | 1 |
| linhas do extrato sem lançamento | 0 | 0 |
| lançamentos nos arquivos | 32 | 6 |
| na lista "vem com o extrato" | 32 (o FGTS e o recebimento, sem passado) | 1 (o recebimento) |
| guias que o extrato pôs noutra conta | 16 (14 no banco, 2 no caixa) | 0 |
| linhas "conferir" · pede decisão | 28 · 0 | 4 · 0 |
| a prova | 0% (ver o item 3) | 84% |
| o tempo (as consultas) | 108 s | 85 s |

- Na de 1 mês, o último extrato importado é de um mês antes de outubro: "falta o extrato" em 10/2026 está certo.

## 5. A revisão independente do item 2.2
Três leitores sem os dados do PC (a privacidade, o cumprimento da fila e a lógica) acharam **19 pontos**. Cada um
passou por outro revisor: **15 confirmados e consertados, 4 derrubados.**

Os 15, em poucas palavras:
- a trava das 68 no `--grupo 3` e `4`;
- o grupo 4 lido sem a consulta não diz mais "nada no Domínio";
- o `--base` nunca dentro do repositório;
- o caminho por tipo e conta;
- o ponto 16 sem o saldo;
- a apuração que nem foi rodada;
- o "sem nada" só com o extrato coberto;
- o que dependia das linhas tiradas: os honorários, o sócio, o recebimento e os fornecedores;
- a contagem das linhas sem lançamento em todo mês não coberto;
- o fim do extrato pelo último dia útil;
- o mês antes da primeira linha do extrato;
- a provisão dos honorários sem o Conta Azul.

Os 4 derrubados:
- o mês sem linha no meio do extrato: a regra fica, porque pede o extrato ao cliente;
- o DUVIDAS parcial: é este, e o final vem no item 5;
- a importação escolhida pelo texto do número, que só valia pra comparação de saldo que saiu;
- a conta transitória dentro do grupo dos bancos, que não aparece nos dados.

## 6. O grupo 4 (item 4, feito antes do 2.4)
- As 3 empresas lidas, com uma consulta só de contagem, de todo o tempo, de cada código:
  - **2 sem nada no Domínio em todo o tempo**;
  - **1 só com a folha calculada** (nenhum lançamento contábil e nenhuma nota).
- Sem arquivo. Cada consulta levou menos de 2 s.
