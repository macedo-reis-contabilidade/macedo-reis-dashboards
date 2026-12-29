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
| 29/12/2026 11:14 | 7 (antes) | Peguei a fila no plantão das 10h50, depois da `FILA-CODE-2026-12-28-CUPONS.md`, que mandava ser feita antes desta (ramo `fila-28-12-cupons`, já no origin). Ramo `fila-28-12-vendas-ate-ontem` criado da `origin/main`. `py -3 tests/ponte.test.py`: "Tudo certo.". |
| 29/12/2026 11:20 | 1.1 | `py -3 -m ponte dominio tabelas --procurar I_CATALOGO`: 17 colunas em 17 tabelas e visões ligadas pelo `I_CATALOGO`. **Nenhuma guarda o valor da nota.** A única com data e hora de recebimento (`GECONSULTA_WEB_SERVICE_PORTAL_FEDERAL_CATALOGO.DATA_HORA_RECEBIMENTO`) está com 0 linhas. As colunas usadas: `bethadba.EFATENDIMENTO_NFE_CATALOGO` — `EMISSAO` date, "Data de emissão da nota"; `DATA_BAIXADO` date, "Data que o xml foi baixado" (**a entrada, só o dia**: preenchida em todas as linhas de 09 a 12/2026); `TIPO` smallint, "Tipo da nota (1=Entrada/2=Saída/3=Cancelamento…)"; `NOTA_CANCELADA` tinyint, "0 - Nota regular, 1 - Nota cancelada"; `XML_EXCLUIDO` smallint, "Exclusão do XML (0=Não excluído/1=Excluído)"; `TIPO_NOTA` integer, "Tipo da nota (1=NFe, 2=CTe, 3=NFCe…)". E `bethadba.EFATENDIMENTO_NFE_XML_V2.CONTEUDO_XML`, long binary, "XML DAS NFES - COMPRIMIDO" (é o nfeProc em texto). O `DATA_HORA_REGISTRO_ONVIO` (timestamp, "Data e hora da criação/última alteração do registro da nota no Onvio") vem **vazio em todas as linhas de 09 a 12/2026**: não há a hora da entrada. O catálogo guarda o XML uns dois meses. No escritório inteiro, as saídas com o XML às 11h20: 11 e 12/2026, todas; 10/2026, 541 de 3.434 NF-e e 5.591 de 26.814 NFC-e (ao longo do dia caiu mais: na segunda leitura, às 12h25, 450 a menos nas 68); 09/2026, 228 de 2.954 NF-e e 3 de 24.197 NFC-e. |
| 29/12/2026 11:25 | 1.2 | Sem a coluna, o valor sai do servidor sem trazer o XML: o pedaço depois do `<vNF>` (o `LOCATE` e o `SUBSTRING` sobre o long binary), e do mesmo jeito o `<tpNF>`, o `<finNFe>`, o primeiro `<CFOP>` e o `<cStat>` (`vendas_ate_ontem_notas.sql`). O PC confere cada pedaço; sem a marca, o `LOCATE` dá 0 e o pedaço é o começo do XML, descartado. Nas 68 empresas, nenhum pedaço ficou sem ler. **Tempo por mil notas**: numa empresa grande sozinha, 1,3 s só com o `<vNF>` e 2,3 s com os cinco pedaços; na consulta do item 4, o escritório inteiro, **0,62 s por mil** (29.407 notas de venda em 18,4 s); na leitura nota a nota das 68, 574 s pra 91.866 linhas, 6,3 s por mil, com o custo fixo das 228 consultas (76 códigos × 3 meses). Trazer o XML inteiro (o `notas_fora.py`, 23/12) levou 76 min. |
| 29/12/2026 12:41 | 1.3 | O `notas-fora.pickle` estava guardado, e só foi lido. O `<vNF>` do servidor contra o valor do XML inteiro lido pelo `nfe.ler`: **23.574 de 23.574 iguais ao centavo** (5 de 10/2026, 92 de 11/2026 e 23.477 de 01 a 22/12/2026). E contra a escrita: das notas de venda de 10 e 11/2026 com a chave na escrita, **34.709 de 34.709** com o valor contábil (o `vcon_sai` somado por chave) igual ao `<vNF>` ao centavo. |
| 29/12/2026 12:41 | 2 | **Quanto tempo a nota leva pra chegar** (da emissão ao `DATA_BAIXADO`; notas de venda das 68; mediana 0 dia em todos): 11/2026 NF-e (2.647): no mesmo dia 94,7%, em 1 dia 5,0%, de 2 a 3 dias 0,2%. 11/2026 NFC-e (26.549): no mesmo dia 90,7%, em 1 dia 6,1%, de 2 a 3 dias 2,6%, de 4 a 7 dias 0,1%, depois disso 0,5%. 12/2026 NF-e (2.324): no mesmo dia 94,5%, em 1 dia 5,3%, de 2 a 3 dias 0,2%. 12/2026 NFC-e (27.332): no mesmo dia 94,7%, em 1 dia 4,7%, de 4 a 7 dias 0,1%, depois disso 0,4%. **O último dia de emissão de venda que o catálogo tem de cada empresa agora** (às 12h41 de 29/12): 29/12 (hoje), 15; 28/12, 9; 27/12, 1; 24/12, 4; de 20 a 23/12, 4; de 14 a 18/12, 7; 01 e 04/12, 2; nenhuma venda em dezembro, 1; nenhuma nota de venda no catálogo, 25. Das 21 que vendem em 20 dias ou mais de novembro, 17 têm nota de ontem, 3 de até 7 dias antes e 1 de antes disso: quem para há semanas é quem vende pouco, não o catálogo que parou. O cancelamento: a linha TIPO 3 tem a data do **cancelamento**, não a da nota (de 0 a 7 dias depois: 286 no mesmo dia, 34 em 1 dia, 32 de 2 a 7). |
| 29/12/2026 12:41 | 3 | **A venda do catálogo ÷ a receita de mercadorias** (o `faturamento.sql`, antes de tirar as devoluções), por empresa, nos meses com receita: **36 entre 99% e 101% nos dois meses**, mais 1 no único mês com receita (no outro, as duas fontes dão zero); **3 entre 95% e 105%** (não iguais); **6 abaixo de 95%**; **0 acima de 105%**; **14 com receita e nenhuma nota de venda no catálogo**; e 8 sem receita de mercadorias nos dois meses. Por mês: 10/2026, 58 com receita (37 de 99 a 101%, 2 de 95 a 105%, 19 abaixo, 0 acima); 11/2026, 60 (38, 2, 20, 0). As abaixo contam as 14 sem nota. **Atenção a outubro**: o catálogo já apagou o XML de 24.241 notas de outubro das 68, que são 76,2% do valor do mês. O valor delas veio da escrita, pela chave, só dos segmentos com CFOP de venda (a mesma regra). Assim, outubro mede quase só se a nota chegou ao catálogo, e não passa de 100% por construção. Novembro é o mês com o valor do próprio catálogo. **A parte que não é venda**: só na NF-e (a NFC-e é sempre venda). Nas autorizadas, 599 de 3.246 NF-e de 11/2026 (**72,4% do valor das NF-e**) e 512 de 2.814 de 12/2026 até ontem (70,3%): pesa muito, e tem de sair. **Dá pra separar sem o XML**: tpNF 1, finNFe 1 e o primeiro CFOP de venda, lidos no servidor, contra a classificação do XML inteiro (o `notas_fora.classificar`, item a item) nas notas de 01 a 22/12: NF-e, 2.414 de 2.415 iguais (1 que o XML diz outra saída e a regra diz venda, 0,0% do valor); NFC-e, 21.156 de 21.156. **O porquê** de quem não bate (% da receita de cada grupo, 10 e 11/2026). As 6 abaixo têm as notas no catálogo. A receita que a conta não vê como venda é a industrialização por encomenda: a nota começa no CFOP x902 do retorno (35,5%) e a cobrança vem no x125 (3,4%) e no x124 (0,1%). Somam-se o simples faturamento, x922 (2,9%), e, em outubro, os mesmos segmentos sem CFOP de venda pela escrita (42,8%). Sem chave na escrita, 2,0%. As 14 sem nota no catálogo: NF-e com a chave de **outro emitente** na escrita (265 notas, 59,0%), NF-e da própria empresa que **não chegam ao catálogo** (308, 27,4%), **CT-e** (293, 5,1%, a conta só soma 55 e 65) e receita sem nota com chave (8,4%). As 3 entre 95% e 105%: o catálogo tem **mais** que a escrita, com 95 notas de venda que não estão na escrita (0,8%: as do estudo de 23/12). |
| 29/12/2026 12:41 | 4 | O rascunho `ponte/rascunhos/vendas_ate_ontem.sql` (dois parâmetros, o primeiro e o último dia): uma linha por código, dia de emissão e modelo, com quantas notas de venda e a soma do `<vNF>`, e quantas sem o XML. Entra só a NF-e e a NFC-e da própria empresa (o documento do `geempre` na chave), autorizada, não cancelada e de venda (a regra do item 3). O escritório inteiro: **um mês (01 a 28/12) em 18,4 s** (770 linhas, 29.407 notas de venda, 0 sem o XML); **uma semana (22 a 28/12) em 5,9 s** (143 linhas). A primeira versão procurava o cancelamento no catálogo inteiro, pela chave, e levava 77 s na semana. A de agora lê os TIPO 3 uma vez, na janela até 7 dias depois do último dia, com o mesmo resultado. Conferida com a conta nota a nota das 68: nas 42 com venda em dezembro, as mesmas notas e a mesma soma em todas. |
| 29/12/2026 12:41 | 5 | Em `C:\ponte-dominio\fiscal\vendas-ate-ontem\`: o `indice.html` (68 empresas, da que vendeu mais pra que vendeu menos; o texto de cima diz o que é, de onde vem e que vai até ontem, 28/12), com a venda de 01/12 até ontem, os mesmos dias de novembro e a diferença, novembro inteiro pela escrita, dezembro inteiro no ritmo dos últimos 14 dias (o já vendido mais a média por dia vezes os dias que faltam), "a conta vale?" e o porquê, e o último dia no catálogo. Os rótulos: "bate com a escrita" em 36 (mais 1 "só um mês com receita"), "conferir" em 16 (as perto, as da industrialização e as sem receita) e "só parte das notas chega" em 15. E 43 `<código>.csv`, um por empresa com venda no catálogo, de 01/11 até ontem: o dia, o modelo, quantas e a soma. Também o `leitura.pickle`, pro `--dos-guardados`. A pasta `numeracao` só foi lida. |
| 29/12/2026 12:41 | 6.5 | **O que muda a conta.** (a) O catálogo apaga o XML uns dois meses depois: a conta só tem o valor do catálogo no mês corrente e no anterior; tem de rodar enquanto o XML está lá. (b) A regra do primeiro CFOP não vê a industrialização por encomenda (a cobrança, x124 e x125, vem depois do x902 do retorno), nem o simples faturamento (x922), que o acumulador conta como receita. Pra essas, o servidor teria de ler o CFOP e o vProd de cada item (o `LOCATE` com a posição de partida, item a item) ou trazer o XML só das poucas NF-e que começam no x902. (c) O CT-e não entra (modelo 57, o `<vTPrest>`). (d) A empresa com nota de outro emitente, com nota que não chega ao catálogo ou lançada sem chave: a soma não é a venda. (e) A nota cancelada some na rodada seguinte, já que o cancelamento chega até 7 dias depois. **Pra rodar todo dia na ponte**: a consulta do item 4 no fim da tarefa das 7h, do dia 1º do mês até ontem (uns 18 s); nos primeiros dias do mês, também o mês passado inteiro. Ela mandaria, por código, dia e modelo, só os totais (quantas e a soma, como a ponte já faz), numa lista nova do pacote ou num bloco à parte, trocada inteira a cada rodada (o valor do dia muda com o que chega atrasado e com o cancelamento). O sistema mostraria a venda até ontem só das empresas que batem com a escrita no último mês fechado. Essa conta do item 3 roda uma vez por mês, depois da importação, com o `faturamento.sql` e a escrita pela chave, e daria a lista das que valem. Hoje são umas 37 das 68. As outras, com o porquê. Como 90% a 95% chega no mesmo dia, "até ontem" já sai quase inteiro às 7h. |
| 29/12/2026 12:41 | Revisão | Uma revisão em três frentes (a lógica, as consultas e a fila), cada achado conferido de novo. Corrigido no script. (1) O `→` no que o script escreve quebrava a saída por pipe no Windows, que é cp1252. Agora a saída é UTF-8, e a leitura é guardada sempre, antes da conta. (2) A retomada noutro dia misturava dezembro lido até dias diferentes. Agora a leitura que parou noutro dia começa do zero. (3) Em outubro, a nota sem o XML entrava com o acumulador da escrita, sem a regra de venda. Agora entram os segmentos com CFOP de venda, a mesma regra, e a escrita ganhou essa coluna. (4) O porquê errava a nota da virada do mês e a cancelada no catálogo. (5) A empresa só com notas que não são venda virava "sem nota no catálogo". (6) A classe compara o percentual com uma casa, como a tela mostra. (7) As contas de data com o ontem fora de dezembro. (8) O custo por mil do item 1.2 separado do custo fixo das consultas. Nas consultas, nada a corrigir. Depois das correções, o Domínio foi lido de novo (das 12h25 às 12h41) e os números acima são dessa leitura. `py -3 tests/ponte.test.py` de novo: "Tudo certo.". |
