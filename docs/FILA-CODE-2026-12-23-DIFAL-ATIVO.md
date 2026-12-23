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
| | | |
