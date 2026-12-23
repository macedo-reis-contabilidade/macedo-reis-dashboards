# Fila do Claude Code — 23/12/2026 · o DIFAL do imobilizado e do uso e consumo comprados de fora do RS · branch `fila-23-12-difal-ativo`

> **Para o Code do PC do escritório.** Vem **depois** das filas das notas fora da escrita (`FILA-CODE-2026-12-23-NOTAS-FORA.md`)
> e da instalação da ponte (`FILA-CODE-2026-12-23-PONTE-0-12.md`). Faça os itens **inteiros, sem parar pra perguntar**:
> nenhum precisa do Samuel na frente do PC. Na dúvida, a opção que **muda menos**, anotada no registro. Ao terminar: o
> **Registro de progresso** preenchido (no fim), commit e `git push origin fila-23-12-difal-ativo`. **Nunca** push em `main`
> nem merge pra ela.
> **Esta fila só lê o Domínio**: não muda a ponte, não grava nada no Domínio nem no sistema e não importa nada.

## O que é
A Conferência SEDIF/DeSTDA calcula o DIFAL das compras de fora do RS **a 4%** (a antecipação do que é pra revender ou
industrializar: abaixo de 6 pontos de diferença, o Estado não cobra, e por isso a 12% não tem nada). Mas a compra de fora pra
**uso e consumo** ou pro **imobilizado** é outro DIFAL (código de receita 379), e a dispensa dos 6 pontos **não vale pra ele**:
a empresa do Simples recolhe também a 7% e a 12% (LC 123/2006, art. 13, § 1º, XIII; RICMS/RS, Livro I, art. 16, I, "f"; as
perguntas e respostas da DeSTDA da Receita Estadual, versão de 20/02/2026, pergunta 12, e o quadro dela das operações
interestaduais). A conta é "por dentro" (IN DRP 45/1998, Título I, Capítulo III, seção 10):

    DIFAL = ((valor da operação − ICMS da origem) ÷ (1 − 0,17)) × 0,17 − ICMS da origem

Em R$ 1.000,00 a 12%: (880 ÷ 0,83) × 0,17 − 120 = R$ 60,24. A 4%: R$ 156,63. A 7%: R$ 120,48.

A tela não separa essas compras porque o XML não diz pra que a empresa comprou: quem diz é o **CFOP da entrada** no Domínio.
Esta fila mede o tamanho disso, pra decidir se vale pôr na conferência.

## Regras
- Nenhuma empresa com nome, código ou CNPJ no repositório, no registro, no commit ou na conversa; nada de número de nota,
  chave, fornecedor, produto ou valor em reais de uma empresa fora do PC. No registro, só contagens e faixas.
- Tudo o que é das empresas fica **só em `C:\ponte-dominio\fiscal\difal-ativo\`**.
- Não abra o `C:\ponte-dominio\config.ini` nem os `.pfx`.
- Não rode nada entre 6h50 e 7h20, nem entre 8h20 e 9h00 (as tarefas da ponte).
- Código: só `ponte/rascunhos/difal_ativo.py`, a consulta `ponte/rascunhos/difal_ativo.sql` e este documento. Reaproveite os
  rascunhos que já tens (a lista das empresas, a conexão, o `index.html`) e as tabelas do `ponte/consultas/entradas_icms.sql`,
  sem mexer neles.
- Commits em pt-BR.

## 1. Quais são
Das empresas **ativas** no Domínio com o regime do Simples (o `RFED_PAR` 2 e 4 da `EFPARAMETRO_VIGENCIA`, como na fila do
Comparativo), as entradas de 01/01/2026 até hoje, pela data de entrada, fora a cancelada, a denegada e a inutilizada, com o CFOP
de **fora do estado** (começa com 2) e final 406, 407, 551 ou 556. De cada nota (some os segmentos dela com esses CFOPs): o valor
contábil, o ICMS destacado e a alíquota (o ICMS ÷ a base, arredondada pra 4, 7 ou 12; o que não fechar em nenhuma, "outra").

Separe a nota **sem ICMS destacado** (o fornecedor do Simples, ou produto isento): conte à parte, sem calcular. E a de final
406 e 407 (com ICMS-ST), também à parte: nela o imposto pode já ter vindo retido.

## 2. A conta
A fórmula de cima, nota a nota, com 17%, em centavos, pras de final 551 e 556 com o ICMS destacado. Some por empresa e mês.

## 3. No PC, em `C:\ponte-dominio\fiscal\difal-ativo\`
- `indice.html`: em cima, em palavras simples, o que é; embaixo, uma linha por empresa, da soma maior pra menor: o nome, quantas
  notas, a soma do DIFAL no ano e os meses; clicando, as notas (a data de entrada, o número, o fornecedor, o CFOP, o valor, o
  ICMS, a alíquota e o DIFAL). Diga na página que é **estimativa pra conferir**: a alíquota de dentro do RS pode ser outra pro
  produto, e a empresa pode já ter recolhido.
- `<código da empresa>.csv`: as mesmas notas (o número como texto, `="…"`).

## 4. O que vai pro registro
1. Quantas empresas do Simples têm nota nesse caso em 2026 e quantas notas, por alíquota (4, 7, 12, outra, sem ICMS) e, à parte,
   as com ICMS-ST.
2. Quantas empresas com a soma do ano até R$ 100, de R$ 100 a R$ 500, de R$ 500 a R$ 2.000 e acima de R$ 2.000 (só quantas).
3. Quantas notas por mês, no escritório inteiro.
4. Se no Domínio dá pra ver a guia desse DIFAL (a apuração do ICMS, um imposto próprio no `EFSDOIMP` ou no cadastro de impostos):
   sim ou não, e em quantas empresas aparece algum valor em 2026.
5. O tempo da leitura e qualquer coisa que mude a conta.

## 5. Antes e depois
```
git fetch origin --prune
git checkout -b fila-23-12-difal-ativo origin/main
py -3 tests/ponte.test.py
```
O teste tem de terminar em "Tudo certo.". No fim, `py -3 tests/ponte.test.py` de novo, o registro, o commit e o push.

## Registro de progresso

| Data | Item | O que aconteceu |
|---|---|---|
| 23/12/2026 | Antes | As filas das notas fora da escrita e da ponte 0.12.0 terminaram antes (os ramos `fila-23-12-notas-fora` e `fila-23-12-ponte-0-12`). `git checkout -b fila-23-12-difal-ativo origin/main` e `py -3 tests/ponte.test.py`: "Tudo certo.". |
| 23/12/2026 | Código | O `ponte/rascunhos/difal_ativo.py` e a consulta `ponte/rascunhos/difal_ativo.sql`, que lê, mês a mês pela data de entrada, os segmentos da `efentradas` com o CFOP 2406, 2407, 2551 ou 2556, fora a situação 2 a 5 (a cancelada, a denegada e a inutilizada, como no `entradas_icms.sql`). Junto vêm o ICMS da `efimpent` (o imposto 1: a base, o valor e a alíquota), o DIFALI que o próprio Domínio calcula na entrada (o imposto 8), a situação da empresa na `geempre` (A, M, C e B = ativa, como no `empresas.sql`) e o `RFED_PAR` na data de entrada. Em 2026, todo `codi_nat` tem quatro dígitos. A nota é a chave, ou o fornecedor, o número e a série quando falta a chave. A alíquota é o ICMS ÷ a base, a meio ponto de 4, 7 ou 12; o resto é "outra". A conta da fila, por dentro e com 17%, sai em centavos, com o meio centavo pra cima, e confere com os três exemplos (R$ 60,24, R$ 156,63 e R$ 120,48). A consulta da apuração do imposto 8 (`efsdoimp`) está escrita no próprio script. |
| 23/12/2026 | 1 e 4.1 | Em 2026, até 22/12: 84 segmentos com esses CFOPs, 2 deles de empresa que não era do Simples na data de entrada (nenhum de empresa inativa). Ficam **6 empresas do Simples, com 82 notas**, cada nota com um segmento só e nenhuma com consumo e ICMS-ST ao mesmo tempo. **2551 e 2556: 80 notas de 5 empresas, 10 a 4%, nenhuma a 7%, 14 a 12%, nenhuma "outra" e 56 sem ICMS destacado.** À parte, as com ICMS-ST (2406 e 2407): 2 notas de 1 empresa, uma com o ICMS próprio a 12% e outra sem ICMS. Na conta, 24 notas de 2 empresas. |
| 23/12/2026 | 4.2 | Pela soma do DIFAL estimado no ano: até R$ 100, 1 empresa; de R$ 100 a R$ 500, nenhuma; de R$ 500 a R$ 2.000, 1; acima de R$ 2.000, nenhuma. As outras 4 só têm nota sem ICMS destacado ou com ICMS-ST, e ficam sem conta. |
| 23/12/2026 | 4.3 | Notas por mês, no escritório inteiro (todas · na conta): 01/2026 5 · 0, 02/2026 2 · 0, 03/2026 0 · 0, 04/2026 1 · 0, 05/2026 4 · 0, 06/2026 16 · 7, 07/2026 6 · 1, 08/2026 17 · 5, 09/2026 8 · 0, 10/2026 14 · 6, 11/2026 9 · 5, 12/2026 0 · 0 (dezembro ainda está sendo lançado). |
| 23/12/2026 | 4.4 | **Não**. O Domínio tem o imposto próprio, o 8, "DIFALI", cadastrado em 356 empresas (o 145 é o do consumidor final não contribuinte, outra coisa). Mas, em 2026, nenhuma empresa tem algum valor na apuração dele (`efsdoimp`, o saldo a recolher e o imposto das entradas), e nenhuma nota tem o DIFALI calculado na entrada (`efimpent`, o imposto 8). Das 6 empresas, só uma tem a apuração do imposto 8, toda zerada, e nenhuma tem a apuração do ICMS (o imposto 1), como é normal no Simples. A guia desse DIFAL, se foi paga, foi feita fora do Domínio. |
| 23/12/2026 | 3 | No PC, em `C:\ponte-dominio\fiscal\difal-ativo\`: o `indice.html`, que diz em cima o que é e que é **estimativa pra conferir** (a alíquota de dentro do RS pode ser outra pro produto, e a empresa pode já ter recolhido), com uma linha por empresa, da soma maior pra menor: o nome, as notas, a soma do ano, os meses e o que a apuração do imposto 8 mostra; clicando, as notas, com a data de entrada, o número, o fornecedor, o CFOP, o valor, o ICMS, a alíquota, o DIFAL e o DIFALI do Domínio. E o `<código>.csv` das 6 empresas, com o número, a série e a chave como texto (`="…"`). |
| 23/12/2026 | 4.5 | A leitura levou 40 segundos: 12 consultas de mês e uma da apuração. O que muda a conta: (1) **as notas sem ICMS destacado são 70% das de uso e consumo** (56 de 80). Pode ser o fornecedor do Simples ou o produto isento, mas também o ICMS que não foi escriturado, e a conta não as alcança. É o que mais pode mudar o tamanho disso. (2) A alíquota de dentro do RS é sempre 17%. (3) O CFOP é o que foi escriturado: a compra pra uso e consumo lançada como compra pra revenda (2102) não aparece aqui, e a lançada como 2556 e que era pra revenda aparece. (4) O regime é o da data de entrada. |
| 23/12/2026 | Revisão | A revisão independente por agentes não rodou: o limite de uso deles acabou e volta em 24/12. Conferi a conta com os três exemplos da fila, as somas das notas com os segmentos lidos (84 = 82 + 2 fora do Simples) e a apuração das 6 empresas com uma consulta à parte, só com contagens. |
