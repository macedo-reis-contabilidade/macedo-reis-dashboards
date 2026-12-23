# Fila do Claude Code — 23/12/2026 · a numeração das notas de venda: os furos e a série que parou · branch `fila-23-12-numeracao`

> **Para o Code do PC do escritório.** Pode começar assim que achar esta fila (as horas a evitar, nas regras). Faça os
> itens **inteiros, sem parar pra perguntar**: nenhum precisa do Samuel na frente do PC. Na dúvida, a opção que **muda
> menos**, anotada no registro. Ao terminar: o **Registro de progresso** preenchido (no fim), commit e
> `git push origin fila-23-12-numeracao`. **Nunca** push em `main` nem merge pra ela.
> **Esta fila só lê o Domínio**: não muda a ponte, não grava nada no Domínio nem no sistema e não importa nada.

## O que é
- A NF-e e a NFC-e de cada empresa saem **numeradas em sequência, por série**. O número que falta no meio da sequência é
  uma nota que existe na SEFAZ e **não está no Domínio** (não foi importada), ou um número inutilizado ou cancelado que
  também não foi escriturado. A que falta importar é receita que não entrou na apuração.
- E há empresas do comércio com **mais compras do que vendas**, meses seguidos. O furo na numeração separa as duas
  causas: com furo (ou com uma série que parou de entrar), falta nota no Domínio; sem furo, a venda não teve nota, e a
  conversa é com o cliente.
- O resultado sai **por empresa, no PC**, pra quem confere, e no registro vai em contagem e proporção.

## Regras
- **Nenhuma empresa com nome, código ou CNPJ** no repositório, no registro, no commit ou na conversa. No registro, a
  empresa é a **posição** dela nesta lista: as empresas com `receita_mercadorias` (a do `ponte/consultas/faturamento.sql`)
  maior que zero em algum mês de 01 a 11/2026, **na ordem do código do Domínio** (a primeira é a 1). Diga no registro
  quantas são. **Nada de número de nota, chave, produto ou valor em reais** fora do PC: no registro, só contagens,
  percentuais (uma casa) e meses. O script imprime só isso; não liste as pastas nem abra os arquivos gerados na conversa.
- Tudo o que é das empresas fica **só em `C:\ponte-dominio\fiscal\numeracao\`**.
- Não abra o `C:\ponte-dominio\config.ini` nem os `.pfx`.
- Não rode nada entre 6h50 e 7h20, nem entre 8h20 e 9h00 (as tarefas da ponte).
- A conexão pela própria ponte (`dominio._abrir_da_config`, como o `ponte/rascunhos/saidas_cfop.py`), só leitura, mês a mês.
- Código: só `ponte/rascunhos/numeracao.py`, as consultas `ponte/rascunhos/numeracao_*.sql` e este documento. Não mexa em
  `ponte/consultas/`, `ponte/*.py`, `supabase/`, nas telas nem nos testes.
- Commits em pt-BR.

## 1. O catálogo
Diga no registro:
1. se a `efsaidas` guarda **uma linha por nota** também na NFC-e (o modelo 65), com o número em `nume_sai`, ou se há
   lançamento por **faixa** (um número inicial e um final, ou um resumo do dia); em quantas empresas e meses;
2. como ficam a cancelada, a denegada e a **inutilizada** (a `situacao_sai` de 2 a 5, ou uma tabela própria das
   inutilizações): elas contam como número **presente**;
3. se a NF-e **de entrada emitida pela própria empresa** (a devolução, a compra do produtor) está na `efentradas` com a
   série e o número da mesma sequência do modelo 55: ela também conta como presente. Pela chave, quando houver, o CNPJ
   emitente é o da empresa.

## 2. Os furos, por empresa, modelo (55 e 65) e série
De 01/01 a 30/11/2026, pela data de emissão, todos os códigos da empresa no Domínio:
1. os números presentes (toda situação, e a entrada própria no 55), o menor e o maior da série no período;
2. os **que faltam entre o menor e o maior**, com o mês de cada um (o da nota presente logo antes) e, em faixas, o
   primeiro e o último de cada furo;
3. a série que reinicia a numeração (o caixa trocado) é outra sequência: separe quando o número cai pra menos da metade e
   segue dali; e **o furo de mais de 5.000 números seguidos** não conta como nota que falta (é série nova ou pulo do
   sistema emissor): só diga quantos são;
4. o mês da empresa lançado em resumo ou em poucos documentos (menos da metade da média de notas dos outros meses com o
   mesmo tanto de receita, ou o lançamento por faixa do item 1.1) fica de fora, dito.

## 3. A série que parou
A série com nota em 3 meses ou mais e **sem nenhuma** nos dois últimos (10 e 11/2026): em que mês foi a última, e se
outra série do mesmo modelo começou no mesmo mês ou no seguinte (o caixa que só trocou de série).

## 4. O que falta está no catálogo?
O Domínio guarda o XML por uns dois meses (`EFATENDIMENTO_NFE_CATALOGO`, o TIPO 2, e a `EFATENDIMENTO_NFE_XML_V2`, como nas
`saidas_cfop_cat_*.sql`). Dos números que faltam com o mês de 10 e 11/2026: quantos estão no catálogo **com o XML** (é só
importar pra escrita) e quantos não estão (é pedir o XML ao cliente ou ao emissor). E dos presentes, quantos estão.

## 5. As compras contra as vendas
De cada empresa, de 06 a 11/2026, a soma das compras (o `compras.sql`) ÷ a receita de mercadorias (o `faturamento.sql`).
Junte com os furos: quantas empresas têm a compra maior que a venda **com** furo de 1% ou mais das notas ou com série que
parou, e quantas **sem**. E a única empresa do comércio do Lucro Real em que a compra passou da venda em **todos** os
meses de 06 a 11/2026: tem furo? alguma série parou, e em que mês? quantas séries de NFC-e ela tinha em 03/2026 e quantas
em 09/2026?

## 6. No PC, em `C:\ponte-dominio\fiscal\numeracao\`
- `indice.html` (pode seguir o jeito do índice das contabilidades): uma linha por empresa, da que tem mais a conferir pra
  que tem menos: o nome, quantas notas faltam e que parte é das dela (%), a estimativa em reais (as que faltam × o valor
  médio da nota daquela série no mês), a série que parou e desde quando, a compra ÷ a venda dos 6 meses, e quantas das
  que faltam estão no catálogo com o XML. Em cima, em palavras simples, o que é furo e o que fazer em cada caso
  (importar do catálogo · pedir o XML ao cliente · conferir se foi inutilizada no portal da NF-e ou da NFC-e).
- `<código da empresa>.csv`: modelo, série, do número, até o número, quantas, entre que dias, no catálogo (sim ou não). Pra
  o Excel, a série como texto (`="…"`).

## 7. O que vai pro registro
1. As respostas do item 1.
2. Quantas empresas: sem nenhum furo · até 10 números · de 11 a 100 · mais de 100; e o total que falta ÷ o total de notas
   do escritório (%), por modelo.
3. Uma tabela **só das empresas com alguma coisa a conferir** (furo de 1% ou mais das notas, ou 20 números ou mais, ou série
   que parou): a posição, a parte que falta (%), a estimativa ÷ a receita do período (%), os meses em que falta, série que
   parou (sim, com o mês, ou não) e a compra ÷ a venda (%).
4. Os números dos itens 4 e 5.
5. O tempo da leitura e qualquer coisa que mude a conta.

## 8. Antes e depois
```
git fetch origin --prune
git checkout -b fila-23-12-numeracao origin/main
py -3 tests/ponte.test.py
```
O teste tem de terminar em "Tudo certo.". No fim, `py -3 tests/ponte.test.py` de novo, o registro, o commit e o push.

## Registro de progresso
| Data | Item | O que aconteceu |
|---|---|---|
| | | |
