# Dúvidas e números — fila de 10/12/2026 das contabilidades do grupo 3 · branch `fila-10-12-contabilidades-g3`

> Só contagens e proporções. Nenhuma empresa, código, valor, dia ou conta: tudo isso fica no PC, em
> `C:\ponte-dominio\fechamento\contabilidades\`. Nada foi gravado no Domínio, nada foi importado e a ponte não mudou.
> **As 68 de 07/12 não mudaram** (o item 5.2): a impressão das pastas delas confere, 2.519 de 2.519 arquivos, e a
> tabela delas no índice é a mesma.

## 1. O que o catálogo disse do cabeçalho do extrato (o 1.1)
- **O que o cabeçalho guarda.** O cabeçalho da importação do extrato (`CTEXTRATO_BANCARIO_LANCAMENTO`) guarda a conta,
  a competência, o saldo inicial com a natureza dele e a origem do registro. **Não guarda o período (o primeiro e o
  último dia) nem o saldo final.** As linhas (`_ITEM`) trazem o dia, o valor e o lado (D soma, C subtrai). A descrição
  da linha não foi lida.
- **O fim do extrato de cada conta é o último dia com linha**, como a fila manda, com uma regra a mais, da revisão do
  2.2:
  - o mês fica coberto também quando a importação da competência daquele mês chega ao **último dia útil** dele;
  - os dias depois do último dia útil são fim de semana ou feriado, pelo calendário da ponte (`ultimo_util`);
  - sem essa regra, o mês que termina num sábado ou domingo nunca ficava coberto;
  - isso aconteceu em 4 conta × mês, e o mês coberto assim sai marcado "até o último dia útil: conferir".
- **O ponto 16 ficou só com o pagamento classificado fora da conta.** A fila manda comparar o saldo do banco com o do
  extrato só se o Domínio guarda o saldo final, e ele não guarda.

## 2. As empresas e os meses
- **Quantas.** No grupo 3 com mês aberto, **16 empresas e 82 meses**, os mesmos números da fila: 14 do Simples, 2 do
  Presumido ou do Real, 15 com o Integra e 11 com funcionário.
- **Por meses abertos:** 7 empresas com 1 mês, 1 com 2, 2 com 3, 1 com 5, 4 com 10 e 1 com 22.
- **As 68 de fora.** Nenhuma das 16 está entre as 68 de 07/12. O script não deixa uma das 68 entrar no `--grupo 3` ou
  `4` (diz quantas pulou: 0). Das 17 do grupo 3 com mês aberto em 07/12, 16 seguem.
- **A execução.** As 16 foram feitas sem erro, de 35 a 108 s cada uma. Por situação: 15 com passado no escritório e 1
  parcial.

**Os meses abertos, um por um (o 1.2):**

| situação | meses | empresas |
|---|---|---|
| parece pronto (conferir e marcar no Controle) | 5 | 1 |
| falta o extrato | 60 | 15 |
| falta outra coisa | 17 | 3 |
| sem nada no Domínio | 0 | 0 |

"Sem nada" só sai com o extrato do mês coberto: sem o extrato, não dá pra dizer que não houve movimento.

**O que falta nos meses, em quantas empresas:**

| o que falta | empresas |
|---|---|
| o script gerou lançamento pro mês (o que falta no Domínio) | 14 |
| a apuração do DAS não está lançada | 12 |
| a folha calculada não está integrada | 8 |
| conta transitória ou "a classificar" com saldo | 4 |
| item da lista "vem com o extrato" num mês com o extrato já no Domínio | 2 |
| o caixa negativo num dia | 2 |
| a apuração dos outros impostos | 1 |
| guia que o extrato pôs noutra conta | 1 |
| linha do extrato sem lançamento | 1 |
| as entradas não integradas | 1 |
| as saídas não integradas | 1 |
| a escrita fiscal possivelmente em dobro | 1 |

## 3. O extrato
- **As contas de banco com movimento no período lido** (os 12 meses de referência e os abertos): 33. Delas, 26 com
  extrato no período e 7 sem (em 4 empresas: o ponto 15). A fila contava 29, 24 e 5, só nos 12 meses da foto do
  andamento; aqui o período é maior.
- **Os extratos que faltam: 29 contas, em 15 empresas.** Por mês desde quando faltam:

  | desde | contas |
  |---|---|
  | 10/2025 | 1 |
  | 12/2025 | 1 |
  | 01/2026 | 2 |
  | 02/2026 | 1 |
  | 04/2026 | 1 |
  | 05/2026 | 3 |
  | 06/2026 | 4 |
  | 07/2026 | 4 |
  | 08/2026 | 5 |
  | 09/2026 | 3 |
  | 10/2026 | 4 |

- **Os meses sem linha nenhuma do extrato no pedido: 0.**
- **As contas sem movimento no último mês que seguram algum mês aberto: 0.** Elas entrariam no pedido com a nota de
  perguntar ao cliente se a conta foi encerrada.
- **A mensagem pronta pro cliente** saiu em 15 relatórios.
- **As linhas do extrato sem lançamento: 162**, em 15 contas de 10 empresas. A mais antiga é de 2025 em 4 empresas e de
  2026 em 6.

## 4. Os caminhos (o 1.3), em quantas empresas
O caminho é por tipo e pela conta principal (a do imposto ou da despesa: a perna dos juros e da multa não decide). A
conta sem passado próprio segue o passado do tipo:
- o cliente e o fornecedor novos, pelas outras contas do mesmo grupo do plano;
- a guia de mês fechado, pelo imposto dela;
- os outros tipos, pelas outras contas do tipo.

Pela fila, "sem passado" é o tipo que nunca apareceu na referência. Sem nenhum passado, fica o banco (não gerado).

| tipo | banco (o passado) | banco (o passado do tipo) | banco (sem passado) | caixa (o passado) | caixa (o passado do tipo) |
|---|---|---|---|---|---|
| o recebimento das vendas | 7 | 1 | 2 | — | — |
| os fornecedores | 7 | 5 | — | 3 | — |
| as guias do DAS | 10 | — | 1 | 4 | — |
| as guias da previdência | 11 | — | — | 5 | — |
| os DARF | 1 | 1 | 1 | — | — |
| as parcelas de parcelamento | 3 | — | — | 2 | — |
| as guias de mês fechado que faltam | 4 | — | — | 2 | — |
| o FGTS | 6 | — | 1 | 1 | — |
| a folha (se-nao-folha) | 2 | — | — | 11 | — |
| os honorários | — | — | 3 | 4 | 1 |
| o DAS e a GPS sem o Integra | 1 | — | — | — | — |
| o serviço do sócio | — | — | — | 1 | — |

Uma empresa pode estar em mais de uma coluna, porque o caminho é por conta.

## 5. Os arquivos e a lista "vem com o extrato"
**O que aconteceu com cada lançamento que o script de 07/12 faria pelo caixa:**

| tipo | gerado pelo caixa | vem com o extrato | noutra conta | pede decisão |
|---|---|---|---|---|
| o recebimento das vendas | — | 273 | — | — |
| os fornecedores | 25 | 173 | — | — |
| a folha | 78 | 5 | — | — |
| o FGTS | 10 | 49 | — | — |
| os honorários | 25 | 40 | — | — |
| os honorários sem a conta da despesa (a decisão de 08/12) | — | 22 | — | — |
| as guias da previdência | 27 | 23 | 11 | — |
| as guias do DAS | 4 | 21 | — | — |
| as parcelas de parcelamento | 7 | 13 | 5 | — |
| os DARF | — | 4 | — | — |
| o DAS e a GPS sem o Integra | — | 2 | — | — |
| as guias de mês fechado que faltam | 1 | 2 | 34 | 1 |
| o serviço do sócio | 1 | — | — | — |

- **Na lista "vem com o extrato": 627 itens.** Dois deles já estão numa linha do extrato sem lançamento: a nota manda
  classificar a linha. Outros 37 são de um mês com o extrato já no Domínio: a nota manda procurar a linha classificada
  noutra conta.
- **Os honorários sem o passado e sem a conta da despesa: 22 pagamentos do Conta Azul, em 6 empresas.** Esse é o caso
  da decisão de 08/12 ("a empresa não tem o passado deles"), em que nada era gerado nem listado. No grupo 3, cada
  pagamento nos meses abertos vai pra lista:
  - com o dia e o valor que o banco pagou (com o juro e a multa);
  - com a conta "a decidir";
  - no mês com o extrato, com a nota de conferir em que conta a linha foi classificada.

  Esses itens não tiram o mês de "parece pronto".
- **As guias pagas pelo Integra que o extrato pôs noutra conta: 50** (45 numa saída de outra conta de banco, 5 no
  caixa), o ponto 16. Delas, 34 são guias de mês fechado:
  - O relatório avisa que trocar a classificação mexe num mês já marcado no Controle, quando o lançamento é de mês
    fechado.
  - A guia que o Domínio tem na própria conta do imposto, com outra divisão entre o principal e os acréscimos, fica à
    parte, fora do ponto 16: 0.
- **As empresas com cada arquivo:**

  | arquivo | empresas |
  |---|---|
  | `arquivo.csv` | 11 |
  | `se-nao-apurar.csv` | 13 |
  | `se-nao-folha.csv` | 11 |
  | `se-nao-fornecedores.csv` | 3 |
  | `socio.csv` | 1 |
  | sem arquivo nenhum | 2 |

- **Os lançamentos por tipo: 265 no todo.** Por empresa, de 0 a 73.

  | tipo | lançamentos |
  |---|---|
  | folha | 78 |
  | honorários | 50 |
  | apurar | 46 |
  | previdência | 27 |
  | fornecedores | 25 |
  | pares fixos | 16 |
  | FGTS | 10 |
  | parcela | 7 |
  | DAS | 4 |
  | guia de mês fechado | 1 |
  | sócio | 1 |

- **Linhas "conferir": 201.** Todo pagamento ou recebimento gerado pelo caixa leva "conferir: o extrato do mês não
  traz esse pagamento?".

## 6. Os pontos a ajustar, em quantas das 16

| ponto | empresas |
|---|---|
| 1 | 13 |
| 3 | 14 |
| 4 | 10 |
| 5 | 10 |
| 6 | 13 |
| 7 | 12 |
| 8 | 7 |
| 9 | 7 |
| 10 | 2 |
| 11 | 5 |
| 12 | 14 |
| 13 | 11 |
| 14 | 10 |
| 15 | 4 |
| 16 | 5 |
| algum do 13 ao 16 | 14 |

- **O ponto 13** (o extrato e o importador de layout ou o digitado na mesma conta e mês): 57 conta × mês, em 11
  empresas. Nenhum lançamento se repete pelos dois caminhos com o mesmo dia, valor e lado: nenhum provável dobro.
- **As marcas:** o estoque em 12, o fechamento em 2, o zeramento em 2.

## 7. O que pede decisão
**35 linhas, em 13 das 16 empresas:**

| o que pede decisão | linhas |
|---|---|
| os honorários (as regras de 08/12) | 12 |
| as guias pagas em mês fechado que faltam nos lançamentos (a regra de 07/12) | 9 |
| o caixa negativo | 5 |
| os DARF | 4 |
| as parcelas de parcelamento | 3 |
| a guia paga num mês com o extrato no Domínio, sem o pagamento nele, noutra conta ou no caixa | 1 |
| o serviço do sócio | 1 |

As decisões das guias do grupo 3 saem numa linha por motivo em cada empresa, com a lista das guias. Antes, eram uma
linha por guia.

## 8. A prova (o 1.7)
- **O que ela mede:** só o que o gerador faz pelo caixa.
- **11 empresas com prova:** acima de 80% em 5, de 50 a 80% em 1 e abaixo de 50% em 5.
- **5 empresas sem prova:** nada é gerado pelo caixa, ou não há passado com o padrão.
- **Abaixo de 50%:** o passado de referência é anterior a 2025, fora do alcance das guias do Integra, cuja leitura
  começa em 01/01/2025. A prova compara os pagamentos do contador com nada gerado. A conta é a mesma de 07/12 e não
  mudou.

## 9. Os honorários
- **Com a provisão no passado: 7 empresas. Sem: 9.** Sem a provisão, nada dos honorários é gerado pelo caixa: os
  pagamentos vão pra lista "vem com o extrato", com a conta da despesa, ou "a decidir" (o §5).
- **Sem o Conta Azul,** o passado com o pagamento do a pagar conta como provisão.
- **A coluna do índice:** Conta Azul 3, padrão 4, vem com o extrato 9.

## 10. As decisões na dúvida (a opção que muda menos)
- **O caminho pela conta principal.** O caminho é por tipo e pela conta principal. O tipo sozinho misturava coisas
  distintas: o pró-labore com os salários, os pares fixos. A perna dos juros e da multa não decide, porque no grupo 3 o
  extrato também debita a conta de juros, e a guia com acréscimo ia pro banco enquanto a mesma guia sem acréscimo ia
  pro caixa.
- **A conta sem passado próprio.** Ela segue o passado do tipo: o cliente e o fornecedor novos pelo grupo do plano, a
  guia de mês fechado pelo imposto dela.
- **Empate e falta de passado.** No empate entre caixa e banco, fica o banco. Sem passado nenhum, os meses abertos
  decidem; sem eles também, o banco. O banco não é gerado.
- **A guia do caminho do caixa num mês com o extrato no Domínio** que o extrato não traz é gerada pelo caixa, com o
  "conferir" próprio ("foi pelo caixa?"). A letra do 1.3 manda essa guia pra "pede decisão", mas o tópico "Pelo caixa:
  gerado como em 07/12" é o mais específico, e o caixa não vem no extrato. Foram 0.
- **A guia de mês fechado do caminho do banco** passa por três passos, nesta ordem:
  1. a linha do extrato sem lançamento;
  2. noutra conta, com o extrato até o dia do pagamento;
  3. só então a decisão, com o porquê: o extrato não chegou, a linha não está classificada, a conta não tem
     lançamento, ou sem passado.
- **O mês sem linha nenhuma do extrato não fica coberto.** Isso vale no meio do extrato, sem a importação daquela
  competência, mesmo com lançamento por outro caminho: o extrato é pedido. Vale também antes da primeira linha no
  período, sem lançamento da conta e sem a importação.
- **A conta em uso num mês aberto que parou antes do fim** entra no pedido ao cliente, com a pergunta se foi
  encerrada. A mensagem pronta segue a da fila: a data mais antiga que falta entre as contas.
- **O mês do Simples com venda e sem o DAS apurado no Domínio** conta com a apuração não lançada, e o aviso é "rodar
  a apuração do Simples". A empresa que lança o DAS direto na despesa também fica assim. A fila pede "a apuração
  lançada (de quem paga o DAS)".
- **O que foi pra lista não fica dito como lançado.** Isso vale pro serviço do sócio, o recebimento e os fornecedores,
  no relatório, na coluna do índice e nos pontos 3, 4 e 8.

## 11. As revisões independentes
**No 2.2:** três leitores sem os dados do PC (a privacidade, o cumprimento da fila e a lógica), e cada achado conferido
por outro revisor. Acharam 19 pontos: 15 confirmados e 4 derrubados.
- Os 15 confirmados viraram 12 consertos, porque alguns achados eram o mesmo problema visto por dois revisores:
  - a trava das 68;
  - o grupo 4 lido sem a consulta;
  - o `--base` fora do repositório;
  - o caminho por tipo e conta;
  - o ponto 16 sem o saldo;
  - a apuração que nem foi rodada;
  - o "sem nada" só com o extrato;
  - o que dependia das linhas tiradas;
  - as linhas sem lançamento em todo mês não coberto;
  - o fim pelo último dia útil;
  - o mês antes da primeira linha;
  - a provisão dos honorários sem o Conta Azul.
- Os 4 derrubados: o mês sem linha no meio do extrato (a regra fica), o DUVIDAS parcial, a importação escolhida pelo
  texto do número (só valia pra comparação de saldo que saiu) e a conta transitória dentro do grupo dos bancos (não
  aparece nos dados).

**No 5.1, a revisão do fim:** quatro leitores (a privacidade, a fila e o DUVIDAS, a lógica e as 68 intocadas). Acharam
13 pontos: 12 confirmados e 1 derrubado.
- Os 12 confirmados viraram 7 consertos:
  - os juros fora da chave do caminho;
  - a conta que parou no pedido;
  - os honorários sem a conta, um por pagamento, no valor do banco e sem tirar o mês de "parece pronto";
  - a guia do caixa num mês com o extrato, contada à parte;
  - o texto do mês sem linha;
  - o passado do tipo pelo grupo do plano e pelo imposto da guia de mês fechado;
  - a guia de mês fechado, que passa pela linha sem lançamento e por noutra conta antes da decisão.
- O derrubado: a empresa que lança o DAS direto na despesa sai "falta outra coisa", e a fila pede a apuração lançada.

**A conferência desses consertos**, com dois leitores (a lógica e as 68 com a privacidade), achou 5 pontos: 4
confirmados e consertados, 1 derrubado.
- Os 4 confirmados:
  - o mês sem conta de banco em uso não diz "o extrato já está no Domínio";
  - o aviso do mês fechado só quando a linha é dele;
  - o lote que já debita a conta do imposto não é "noutra conta";
  - a contagem dos meses sem linha é a do pedido.
- O derrubado: a mensagem pronta pede desde a conta mais atrasada, como a fila manda.

## 12. O grupo 4 (item 4)
- As 3 empresas lidas, com uma consulta só de contagem, de todo o tempo, em cada código:
  - **2 sem nada no Domínio em todo o tempo**;
  - **1 só com a folha calculada** (nenhum lançamento contábil e nenhuma nota).
- Sem arquivo. Cada consulta levou menos de 2 s.

## 13. O tempo
| parte | quando (09/12) | duração |
|---|---|---|
| o "Antes" | 20h30 às 20h49 | 19 min |
| as 2 do 2.2 e a revisão delas | 20h49 às 21h45 | ~56 min; a revisão rodou uns 39 min |
| as outras 14 (o 2.4) | 21h47 às 21h59 | 12 min |
| a revisão do fim e a conferência dos consertos | — | uns 32 min e 13 min |
| o grupo 4 | — | menos de 1 min |
| o índice | — | segundos |

- Consultas por empresa: a mediana é de 70 s e a maior, de 103 s.
- A consulta mais longa levou 56 s (todas abaixo dos 3 min).
- Remontar uma empresa sem consultar leva até 5 s.
