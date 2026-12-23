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
| 23/12/2026 | Antes | `git checkout -b fila-23-12-numeracao origin/main` e `py -3 tests/ponte.test.py`: "Tudo certo.". |
| 23/12/2026 | Código | O `ponte/rascunhos/numeracao.py` e as consultas `numeracao_notas.sql` (as NF-e e NFC-e emitidas no mês, uma linha por segmento, de saída e de entrada própria, com o valor do segmento de faturamento, pela vigência do acumulador até o fim do mês, como o `faturamento.sql`), `numeracao_catalogo.sql` (o catálogo da Domínio Atendimento, TIPO 1, 2 e 3, e se tem o XML) e `numeracao_regime.sql` (o `RFED_PAR`). Reaproveita a classe `Dominio` e o `saidas_cfop_empresas.sql` do rascunho de 08/12 e o `faturamento.sql` e o `compras.sql` da ponte, sem mexer neles. Lê mês a mês, e a hora das tarefas da ponte é conferida antes de cada consulta. `--guardar` guarda o lido em `C:\ponte-dominio\fiscal\numeracao\leitura.pickle`, e `--dos-guardados` refaz a conta sem o Domínio. Na tela, só contagens, percentuais, meses e posições. |
| 23/12/2026 | Lista | 68 empresas: as com `receita_mercadorias` acima de zero em algum mês de 01 a 11/2026. Uma por documento, juntando os códigos do Domínio com o mesmo documento (nenhuma tem mais de um código), na ordem do código. 36 têm NF-e (55) e 30 têm NFC-e (65) no período. |
| 23/12/2026 | 1.1 | Sim: uma linha por segmento da nota, também na NFC-e, com o número em `nume_sai`. Não há lançamento por faixa: o `atex_sai` (documento final) é zero em todas as linhas de 01 a 11/2026, de todos os modelos. Também não há lançamento pela redução Z (o `I_REDUCAO` vazio). Nas 68 empresas, 378.554 linhas dão 294.654 notas. A chave bate com o modelo, a série e o número do Domínio em todas (vale a da chave). O resumo de outro jeito, poucos documentos com a receita de sempre, é o 2.4: 17 meses (por modelo) em 13 empresas. |
| 23/12/2026 | 1.2 | A cancelada é a `situacao_sai` 2 (1.061 notas), e 9 vêm com o `cancelada_sai` S. Denegada (4) e inutilizada (5) não aparecem na `efsaidas` no período. No Domínio não há tabela das inutilizações de NF-e e NFC-e: a única de inutilização é a da NFS-e, `HRINTERVALO_INUTILIZADO_NFSE`, e está vazia. O catálogo só tem os tipos entrada, saída, cancelamento, serviço e outros. Ou seja, **a inutilização não chega ao Domínio**, e o número inutilizado aparece como furo. A situação 6 (complementar, 2 notas) e a 9 (51 notas, sem descrição no catálogo das tabelas) também existem. Todas contam como presentes. |
| 23/12/2026 | 1.3 | Sim. São 8.500 NF-e de entrada emitidas pela própria empresa (`emitente_ent` P, com o CNPJ dela na chave), em 10 empresas. 8.169 estão na mesma série de NF-e de saída, 8.088 caem dentro da faixa de números das saídas, e só 1 repete o número de uma saída: é a mesma sequência, e elas contam como presentes. Ficaram fora da conta 6 séries que só têm entrada própria (330 notas), porque não são numeração de venda. Também ficaram fora 2.046 linhas marcadas como próprias com a chave de outro CNPJ (103 delas de entrada): nenhuma é da mesma raiz nem de outra empresa da lista. Das 9 linhas sem chave, 3 ficaram fora, com o número solto fora da faixa da série. |
| 23/12/2026 | 2 | Pela emissão, de 01/01 a 30/11/2026: 93 séries em 94 corridas. A numeração que cai pra menos da metade e segue é outra corrida, e as corridas que se cruzam (a nota com a data fora de ordem) se juntam. O furo é o número que não está em lugar nenhum da série, e o mês de cada número é o da nota presente logo antes. Há 1 pulo de mais de 5.000 números, em 1 empresa, que não conta. O mês em resumo (o item 2.4, por modelo) é o que tem menos da metade da média de notas de venda dos outros meses e o mesmo tanto de receita: 80% ou mais da média, contando a receita da empresa que nenhuma nota 55 ou 65 explica. São 17 meses em 13 empresas, e ficam fora 689 números de 5 empresas, a maior parte num furo só de 671 numa empresa. O CSV diz quais. |
| 23/12/2026 | 3 | Pararam 12 séries (com nota em 3 meses ou mais e nenhuma em 10 e 11/2026), em 8 empresas. Em 2 empresas, outra série do mesmo modelo começou no mesmo mês ou no seguinte (o caixa que trocou de série): na posição 23, três séries de NF-e (a última em 03, 06 e 09/2026); na 43, uma de NFC-e em 04/2026 e uma de NF-e em 08/2026. As posições 22 (duas séries de NF-e, em 04/2026), 30 (NFC-e, em 03/2026) e 47 (NF-e, em 05/2026) não têm nota nenhuma em 10 e 11/2026: a empresa toda parou. Sem outra série no lugar pararam a 42 (NFC-e, em 05/2026), a 48 (NFC-e, em 05/2026) e a 52 (NF-e, em 07/2026). Nenhuma das 12 passou a entrar em resumo depois. |
| 23/12/2026 | 7.2 | Furos por empresa: sem nenhum, 25; até 10 números, 21; de 11 a 100, 14; mais de 100, 8. No escritório, faltam 410 de 35.664 números de NF-e (1,1%) e 1.827 de 261.227 de NFC-e (0,7%). A parte que falta é faltam ÷ (presentes + faltam). |
| 23/12/2026 | 7.3 | As empresas a conferir (furo de 1% ou mais, 20 números ou mais, ou série que parou). Colunas: posição · parte que falta · estimativa ÷ receita de mercadorias de 01 a 11 · meses em que falta (/2026) · série que parou · compra ÷ venda de 06 a 11: |
| | | 2 · 0,8% · 0,8% · 01 a 07, 09 a 11 · não · 88,3% |
| | | 7 · 1,0% · 1,0% · 01 a 11 · não · 64,1% |
| | | 11 · 1,2% · 1,1% · 09, 10 · não · 22,8% |
| | | 12 · 1,3% · 1,2% · 08 a 11 · não · 50,2% |
| | | 19 · 5,9% · 6,5% · 01 a 11 · não · 95,8% |
| | | 21 · 16,2% · 12,6% · 02, 03, 05 a 07, 09, 10 · não · 38,8% |
| | | 22 · 1,1% · 1,1% · 01 a 03 · sim, 04 (sem nota em 10 e 11) · — (sem compra nem venda) |
| | | 23 · 1,0% · 8,1% · 01, 03 a 11 · sim, 03, 06 e 09 (trocou de série) · 56,0% |
| | | 27 · 0,3% · 0,3% · 02, 04, 06 a 08, 10, 11 · não · 58,0% |
| | | 28 · 60,0% · 77,7% · 02 · não · compra sem venda |
| | | 29 · 0,4% · 0,4% · 02 a 05, 07, 10 · não · 110,4% |
| | | 30 · 23,0% · 31,3% · 01 a 03 · sim, 03 (sem nota em 10 e 11) · — (sem compra nem venda) |
| | | 36 · 2,6% · 2,4% · 01 a 03, 05 a 09, 11 · não · 50,9% |
| | | 37 · 3,4% · 3,6% · 02 a 11 · não · 41,2% |
| | | 38 · 11,6% · 23,4% · 02 · não · 181,0% |
| | | 40 · 0,1% · 0,2% · 09 a 11 · não · 76,6% |
| | | 42 · 0,1% · 0,1% · 01 a 04, 10 · sim, 05 · 81,3% |
| | | 43 · 0,1% · 0,5% · 01 a 03, 05, 06, 11 · sim, 04 e 08 (trocou de série) · 82,1% |
| | | 45 · 0,4% · 0,4% · 04, 06, 09, 10 · não · 55,7% |
| | | 47 · 0,0% · 0,0% · — · sim, 05 (sem nota em 10 e 11) · compra sem venda |
| | | 48 · 0,0% · 0,0% · — · sim, 05 · 192,6% |
| | | 50 · 8,7% · 4,9% · 11 · não · 752,1% |
| | | 52 · 0,7% · 0,7% · 02 a 11 · sim, 07 · 146,3% |
| | | 57 · 7,1% · 7,0% · 04 a 07, 09 a 11 · não · 57,2% |
| | | 58 · 9,7% · 9,8% · 03 a 07, 09 a 11 · não · 66,7% |
| | | 59 · 5,5% · 4,7% · 09, 10 · não · 197,2% |
| | | 60 · 1,2% · 1,3% · 06, 10, 11 · não · 134,8% |
| | | 61 · 4,0% · 2,3% · 10 · não · 71,5% |
| | | 63 · 4,3% · 4,2% · 09, 11 · não · 77,5% |
| 23/12/2026 | 7.4 (item 4) | Os números que faltam com o mês de 10 e 11/2026 são 578. O furo entra aqui quando atravessa 10 ou 11 e a nota de antes é de 09/2026 em diante, pra pegar a virada do mês. Desses 578, 96 estão no catálogo com o XML (é só importar), nenhum está no catálogo sem o XML, e 482 não estão (pedir o XML, ou conferir se foi inutilizado). Nenhum está como cancelado no catálogo, e 15 são de empresas sem catálogo nenhum (14 das 68 não têm nota dela no catálogo). Dos presentes de 10 e 11/2026, 62.723 no total, 62.409 (99,5%) estão no catálogo e 39.945 com o XML. **O catálogo tem quase toda nota que existe e só 17% das que faltam**: a maior parte dos furos deve ser número que não virou nota autorizada (inutilizado, rejeitado, pulado pelo emissor), e a conferência é no portal da NF-e e da NFC-e. |
| 23/12/2026 | 7.4 (item 5) | Pela soma de 06 a 11/2026, 21 empresas têm a compra maior que a venda (2 delas com compra e sem venda nenhuma, as posições 28 e 47). Dessas, 8 têm furo de 1% ou mais ou série que parou, e 13 não têm. 3 empresas não têm compra nem venda de mercadoria em 06 a 11/2026 (as posições 22, 30 e 35). A empresa do comércio do Lucro Real com a compra acima da venda em todos os meses de 06 a 11/2026 é uma só, a posição 52 (compra ÷ venda de 146,3%). Ela tem 272 números faltando, 0,7% das notas e cerca de 0,7% da receita, de 02 a 11/2026: furo pequeno e espalhado. A série de NF-e (55) dela parou em 07/2026, sem outra no lugar. NFC-e, ela tinha 1 série em 03/2026 e 1 em 09/2026: nenhum caixa trocou de série. Então os furos não explicam a compra acima da venda. O que pode explicar é a NF-e de 08 a 11/2026: ela deixou de emitir NF-e, ou as notas não vieram pro Domínio? Isso se confere com quem cuida da empresa. Fora isso, a conversa é com o cliente. |
| 23/12/2026 | 6 | No PC, em `C:\ponte-dominio\fiscal\numeracao\`: o `indice.html` (uma linha por empresa, da que tem mais a conferir pra que tem menos, com o que é furo e o que fazer em cada caso), o `<código>.csv` de cada empresa com furo, pulo ou série que parou (um furo por linha, com o catálogo e "o que é") e o `<código>-series.csv` (cada série: os presentes, o menor e o maior número, as emissões, os furos, o que falta, o que fica fora por mês de resumo e os pulos). A estimativa em reais é o número que falta × o faturamento médio por nota da série no mês, contando a remessa como zero: é só uma ordem de grandeza. |
| 23/12/2026 | 7.5 | A leitura mês a mês levou 54 minutos, de 02h34 a 03h29: as notas 28 min, o catálogo 25 min, o faturamento, as compras e o regime 1 min. Uma primeira leitura, uma consulta por empresa, levou 8 min e deu números parecidos, fora os furos. A conta sem o Domínio leva 10 s. O que muda a conta: (1) a inutilização e o número rejeitado não estão no Domínio e aparecem como furo; (2) a parte que falta é faltam ÷ (presentes + faltam), e a fila deixava em aberto se era das presentes; (3) o mês do furo é o da nota de antes, e no item 4 vale a virada; (4) o regime é o `RFED_PAR` da vigência mais recente até 30/11/2026, do código com mais receita. |
| 23/12/2026 | Revisão | Foram três revisões independentes do código, cada uma com a verificação dos achados por um agente que tentou refutar, e os números acima são os da versão final, refeitos do que foi lido. A primeira achou, e foi corrigido: os furos contados por corrida (o número presente noutra corrida da mesma série saía como furo; numa empresa eram 843 "faltando" e são 6); o mês em resumo pela empresa e com folga demais; a série só de entrada própria; a compra sem venda; a espécie sem modelo; a nota de terceiro com a chave da empresa; o TIPO 1 do catálogo; e a leitura mês a mês. A segunda achou e foi corrigido: a data fora de ordem no mês do furo e no começo da série; a inutilização por faixa contando como resumo; o valor da faixa somado em cada número; a série com só uma inutilizada contando como de venda; a receita de outra espécie no mês em resumo; a nota sem chave que só continua a numeração; e a filial lançada no código da matriz. A terceira achou e foi corrigido: o número solto juntado à corrida com vão grande (agora só até 100); a venda grande de um modelo cobrindo a falta do outro no mês em resumo; o costume da receita de outra espécie na empresa aberta no meio do ano (agora pelos meses normais vizinhos); as notas lançadas no código de outra empresa fora do total; a entrada do comprador contando como a venda; a série em texto sem série com chave; e a nota fora de ordem, que fazia o furo atravessar meses demais. Das correções da terceira, só uma muda os números de hoje: os meses em resumo passaram de 18 pra 17, com as mesmas 689 notas fora. Os cenários das revisões rodam com dados inventados, fora do repositório. |
