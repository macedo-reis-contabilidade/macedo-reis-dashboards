# Fila do Claude Code — 28/12/2026 · a venda do mês até ontem, pelo catálogo · branch `fila-28-12-vendas-ate-ontem`

> **Para o Code do PC do escritório.** Pode começar assim que pegar a fila (as horas a evitar, nas regras). Faça os itens
> **inteiros, sem parar pra perguntar**: nenhum precisa do Samuel na frente do PC. Na dúvida, a opção que **muda menos**,
> anotada no registro. Ao terminar: o **Registro de progresso** preenchido (no fim), commit e
> `git push origin fila-28-12-vendas-ate-ontem`. **Nunca** push em `main` nem merge pra ela.
> **Esta fila só lê o Domínio**: não muda a ponte, não grava nada no Domínio nem no sistema e não importa nada.

## O que é
O sistema só fica sabendo quanto uma empresa vendeu num mês depois que o Fiscal importa as notas, já no mês seguinte. Mas o
catálogo da Domínio Atendimento recebe as notas de venda **durante** o mês: na sua leitura de 23/12
(`FILA-CODE-2026-12-23-NOTAS-FORA.md`), ele já tinha 23.477 notas de dezembro, de 45 empresas, nenhuma lançada na escrita.

A pergunta: dá pra mostrar a **venda do mês até ontem** de cada empresa sem esperar a importação? Pra responder faltam três
coisas: se o valor da nota se lê sem trazer o XML (trazer levou 76 minutos), quanto tempo a nota leva pra chegar ao catálogo e
de quais empresas a soma do catálogo é a venda inteira.

## Regras
- Nenhuma empresa com nome, código ou CNPJ no repositório, no registro, no commit ou na conversa; nada de número de nota,
  chave, produto ou valor em reais fora do PC. A empresa é a **posição** na mesma lista das filas de 23/12 (as 68, na ordem do
  código). No registro, só contagens, percentuais (uma casa), dias e meses.
- Tudo o que é das empresas fica **só em `C:\ponte-dominio\fiscal\vendas-ate-ontem\`**. Não apague nem mude a pasta
  `C:\ponte-dominio\fiscal\numeracao\` (e não rode o `numeracao.py`, que apaga os CSV de lá).
- Não abra o `C:\ponte-dominio\config.ini` nem os `.pfx`.
- Não rode nada entre 6h50 e 7h20, nem entre 8h20 e 9h00 (as tarefas da ponte).
- Código: só `ponte/rascunhos/vendas_ate_ontem.py`, as consultas `ponte/rascunhos/vendas_ate_ontem*.sql` e este documento.
  Reaproveite o `numeracao.py` e o `notas_fora.py` (a lista, a chave, o catálogo, o classificar), sem mexer neles.
- Commits em pt-BR.

## 1. O valor da nota, sem trazer o XML
1. Procure no catálogo do banco (`dominio tabelas --procurar`) se a `EFATENDIMENTO_NFE_CATALOGO`, ou uma tabela ligada a ela
   pelo `I_CATALOGO`, guarda o **valor total** da nota e a **data e a hora em que ela entrou** no catálogo. No registro: a
   tabela, a coluna, o tipo e a descrição, só das que você usar.
2. Sem a coluna do valor, tire o total no próprio servidor, sem trazer o XML: um pedaço do `CONTEUDO_XML` a partir do `<vNF>`
   (o `LOCATE` e o `SUBSTRING` do SQL Anywhere). Meça o tempo por mil notas.
3. Confira contra as notas de dezembro que o `notas_fora.py` já leu pelo XML (o `notas-fora.pickle`, se ele ficou guardado;
   senão, leia o XML de 2.000 notas de novembro, de várias empresas): em quantas o valor é **o mesmo, ao centavo**.

## 2. Quanto tempo a nota leva pra chegar
Das notas de venda de novembro e de dezembro, separadas em NF-e (55) e NFC-e (65): o tempo entre a emissão e a entrada no
catálogo, a mediana, e a parte que chegou no mesmo dia, em 1 dia, em 2 a 3, em 4 a 7 e depois disso. Sem a data da entrada: o
último dia de emissão que o catálogo tem de cada empresa agora, e quantas empresas estão em cada dia (27/12, 26/12, 24/12, antes).

## 3. De quais empresas a conta vale
De cada empresa, em 10 e em 11/2026: a soma das notas de venda do catálogo (a saída, o TIPO 2, com o CNPJ da empresa na
chave, fora a cancelada, a não autorizada e a que não é venda) ÷ a receita de mercadorias do mês (o
`ponte/consultas/faturamento.sql`, antes de tirar as devoluções). A parte que não é venda (remessa, transferência, devolução)
só o CFOP do XML diz: veja quanto ela pesa nas notas de dezembro já lidas e se dá pra separar sem o XML (só a NF-e tem; a
NFC-e é sempre venda).

No registro, quantas empresas ficam entre 99% e 101% nos **dois** meses, entre 95% e 105%, abaixo disso, acima disso, e
quantas têm receita e nenhuma nota no catálogo (as lançadas em resumo). São as primeiras que o sistema poderia mostrar.

## 4. A consulta
O rascunho `ponte/rascunhos/vendas_ate_ontem.sql`: uma linha por código do Domínio, dia de emissão e modelo, com quantas notas
e a soma, entre dois dias (os dois parâmetros), sem a cancelada. Meça o tempo de um mês inteiro do escritório todo e o de uma
semana: ela rodaria todo dia, na tarefa das 7h.

## 5. No PC, em `C:\ponte-dominio\fiscal\vendas-ate-ontem\`
- `indice.html`: uma linha por empresa, da que vendeu mais pra que vendeu menos: o nome; a venda de 01/12 até ontem; a venda
  dos **mesmos dias** de novembro e a diferença em %; novembro inteiro pela escrita; quanto daria dezembro inteiro no ritmo dos
  últimos 14 dias; e se a conta vale (o item 3: "bate com a escrita", "conferir" ou "só parte das notas chega"). Em cima, em
  palavras simples, o que é, de onde vem e até que dia vai. Quem abre é o Samuel.
- `<código da empresa>.csv`: o dia, o modelo, quantas notas e a soma.

## 6. O que vai pro registro
1. A coluna do valor e a da entrada (ou o jeito que funcionou), e o quanto o valor bate com o do XML.
2. O tempo que a nota leva pra chegar.
3. As contagens do item 3.
4. O tempo da consulta, de um mês e de uma semana.
5. O que muda a conta, e o que você faria pra ela rodar todo dia na ponte.

## 7. Antes e depois
```
git fetch origin --prune
git checkout -b fila-28-12-vendas-ate-ontem origin/main
py -3 tests/ponte.test.py
```
O teste tem de terminar em "Tudo certo.". No fim, `py -3 tests/ponte.test.py` de novo, o registro, o commit e o push.

## Registro de progresso

| Data | Item | O que aconteceu |
|---|---|---|
| | | |
