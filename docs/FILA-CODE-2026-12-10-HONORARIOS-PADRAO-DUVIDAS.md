# Dúvidas e números — a fila de 10/12/2026 (a conta de honorários do padrão nas 14 empresas sem o passado)

> Só totais de todas as empresas juntas e a estrutura do plano de contas. Nenhuma empresa por nome, código ou CNPJ, e
> nenhum valor, dia de pagamento ou contagem por empresa. Os arquivos e os relatórios ficam só no PC, em
> `C:\ponte-dominio\fechamento\contabilidades\`. Nada foi importado nem lançado no Domínio, e a ponte não mudou.

## 1. Qual é a conta (a pergunta do Samuel)
- **A despesa: 32204015, HONORÁRIOS** (no grupo das despesas administrativas, 32204).
- **O a pagar: 21501004, HONORÁRIOS A PAGAR** (no grupo 21501).
- **O dia da provisão: 30** (em fevereiro, o último dia).
- **Quantas usam:** 30 das 32 empresas com a provisão no passado. As 32 são as 34 do modo da provisão menos 2 de plano
  de outra estrutura.
- **As 2 que usam outro par** ficam nos mesmos dois grupos (32204 e 21501), com outra conta de honorários.
- **O código reduzido das duas contas é o mesmo nas 30.**
- **O dia de cada uma:** 24 provisionam no dia 30 e 6 no último dia do mês. Como a maioria não usa o último dia, vale o
  dia mais comum.

**A classificação aparece escrita em duas larguras.** O plano de umas empresas escreve o último trecho com 3 dígitos
(32204015) e o de outras com 5 (3220400015). É a mesma conta: nas 30, o código reduzido é um só, nas duas escritas. Por
isso o script compara o grupo e o número da conta dentro dele, e não o texto:
- comparado como texto, o par mais usado teria 20 das 32, e 6 das 14 receberiam um "criar no plano" falso, porque a
  conta já está lá na outra escrita;
- comparado pelo número, são as 30.

## 2. As 14 empresas
| o que aconteceu | empresas |
|---|---|
| ganharam a conta e o par do padrão | 9 |
| seguem com a decisão: plano de outra estrutura | 3 |
| seguem com a decisão: falta no plano o a pagar do padrão | 1 |
| seguem com a decisão: a conta do padrão não é uma das duas com "honor" | 1 |

- **Das 9, 8 têm o `honorarios.csv`.** Na outra não houve o que lançar no período, e o relatório dela diz o porquê.
- **Nas 9, as duas contas são mesmo de honorários no plano da empresa** (têm "honor" na descrição), e o código reduzido é o
  das 30. Em 3 delas o próprio passado já tem lançamento solto no a pagar do padrão, em meses de menos pra valer como
  passado.
- **Nas 9, o Domínio não tem honorários noutro par de contas nos meses abertos.**
- **O a pagar que falta em 1:** a decisão diz "criar no plano a conta 21501004 HONORÁRIOS A PAGAR do padrão das outras
  contabilidades". O plano dela tem outra conta com "honor" no mesmo grupo do passivo, e o relatório manda conferir se é
  ela antes de criar.
- **A que não tinha nenhuma conta com "honor"** é de plano de outra estrutura: a decisão dela fica como estava, e
  nenhuma linha saiu com a marca "achada pela classificação".

## 3. As linhas do `honorarios.csv`
**113 lançamentos, em 8 empresas:**

| tipo | lançamentos |
|---|---|
| provisões | 51 |
| pagamentos | 43 |
| extras (sem provisão) | 18 |
| adicionais (sem provisão) | 1 |

- Todos têm a marca "conferir: sem o passado, a conta e o par do padrão das outras contabilidades". 5 deles têm também a
  da ligação pelo nome.
- **A conta que fecha:** no fim do período, o a pagar dos honorários fica em 1 mensalidade em 6 das 8 empresas, que é o
  esperado (a do último mês vence no seguinte). Nas outras 2, perto de 2 mensalidades. Nunca fica devedor.

**O que não entrou:**

| motivo | quantos |
|---|---|
| o Domínio já tem a linha (o par, o mês e o valor) | 6 |
| pagamento de honorário de mês fechado que o a pagar não cobre (pede decisão) | 5 |
| pagamento feito depois do período | 15 |

- **Os 6 que o Domínio já tem** são 3 provisões e 3 pagamentos que o contador lançou nos meses abertos com **o mesmo par do
  padrão**: as provisões confirmam a despesa, e os pagamentos, o a pagar.
- O mês aberto sem a mensalidade no Conta Azul não gera linha: é aviso no relatório (a escolha 2 da seção 6).

## 4. Antes e agora (as 68 juntas)
| | antes | agora |
|---|---|---|
| decisões | 121 | 117 |
| linhas "conferir" | 2.325 | 2.438 |
| lançamentos de honorários | 839 | 952 |
| empresas com o caixa negativo em algum dia | 18 | 19 |

- **As decisões:** saíram 9 (a conta de honorários) e entraram 5 — 4 de pagamento de mês fechado sem o saldo e 1 de
  caixa negativo, porque os pagamentos dos honorários agora saem do caixa.
- **Os `.csv` de antes:** os 188 das 68 pastas (e os 39 das do grupo 3) iguais byte a byte à cópia
  `antes-1012-hon`. Os leiautes também. O novo é só o `honorarios.csv` de 8 empresas.
- **Os relatórios:** mudaram os de 11 das 14 (os 3 de plano de outra estrutura seguem iguais). Os das outras 54 são os
  mesmos, fora a hora em que foram gerados.
- **A empresa do teste** segue igual.

## 5. À parte: as que entraram em 08/12 sem a provisão
**16 empresas sem o passado** têm uma conta só de despesa com "honor" e ficaram, em 08/12, com a despesa no dia do
pagamento, sem provisão (15 delas com linhas; na outra, nada entrou). Aqui elas não mudaram. Passar também essas pro par
do padrão é decisão do Samuel: o `arquivo.csv` delas mudaria, e alguma pode já ter sido importada.

## 6. As escolhas (na dúvida, a que muda menos)
1. **A largura da classificação** (seção 1): a fila manda comparar a classificação completa; o script compara o grupo e o
   número, que são ela sem os zeros do meio.
2. **O mês sem a mensalidade** é aviso, e não decisão, como nas outras empresas sem o passado (a escolha 11 do DUVIDAS de
   08/12).
3. **O honorário de mês fechado pago num mês aberto** segue a regra do 1.2 de 08/12: só entra com o saldo do a pagar. Nas
   empresas sem o passado o a pagar quase sempre começa zerado, e por isso 5 pagamentos foram pra decisão.
4. **O nome das duas contas** foi lido uma vez, no plano de uma das 30, por uma consulta dentro do script (esta fila não
   mexe em outros arquivos), pela mesma conexão e pela mesma trava. A trava recusa toda coluna que começa com "nome": a
   descrição saiu com outro apelido, de propósito, só nesta consulta e só nas duas contas que o item 1.4 autoriza. A
   descrição de qualquer outra conta segue sem sair. Nada mais foi lido do Domínio.
5. **O padrão fica num arquivo do PC** (`padrao-honorarios.json`), do mesmo período da lista dos meses. Com uma lista nova,
   além de pedir os honorários de novo, é preciso refazer o padrão (`--honorarios --padrao`): o índice diz isso, e sem ele a
   decisão da empresa avisa que falta medir.

### A revisão independente
Três leitores, sem os dados do PC (o cumprimento da fila, a lógica e a privacidade), 12 achados, cada um conferido por um
segundo revisor: 10 confirmados, 1 em parte e 1 derrubado. Os 11 foram tratados:
- **o a pagar do padrão era aceito só pela classificação** (o mais grave): agora, se no plano da empresa essa conta não é de
  honorários e há outra que é, vira decisão; sem nenhuma outra, entra com a marca "achada pela classificação";
- **o nada em dobro só olhava o par do padrão:** o honorário que o Domínio já tem noutro par de contas, no mesmo valor,
  agora marca as linhas e pede decisão;
- **rodar de novo depois de importar**, com um mês fechado entre dois abertos, geraria o pagamento de um honorário sem
  provisão: o mês fechado agora só cobre o que ele mesmo provisionou;
- **o resto:** o padrão de outro período (a escolha 5), o `--estrutura`, que mostraria pela posição quem tem o arquivo, o
  texto sobre a trava (a escolha 4) e uma contagem de uma empresa só neste arquivo, tirada antes do commit.

Nenhum desses casos acontece nas 9 de hoje: com e sem as travas, o `honorarios.csv` das 8 é o mesmo. As travas foram
provadas com 15 cenários de empresas inventadas.

## 7. Dois deslizes de privacidade (registrados, como das outras vezes)
Na conversa, e não no repositório:
- ao listar a pasta das contabilidades, apareceram os nomes de algumas pastas, que são códigos de empresa no Domínio;
- ao conferir os textos das decisões, apareceu o código reduzido de uma conta do plano de uma empresa, sem dizer qual.

Nenhum nome, CNPJ, valor ou dia foi mostrado.
