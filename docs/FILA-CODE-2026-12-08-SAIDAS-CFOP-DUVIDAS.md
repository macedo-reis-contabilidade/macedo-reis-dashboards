# Dúvidas e números — fila de 08/12/2026, os produtos das notas de saída por CFOP · branch `fila-08-12-saidas-cfop`

> Sem nada de empresa: a empresa é a posição dela na lista (1 e 2). Nenhum produto, chave, número de nota ou valor:
> tudo isso fica só no PC, em `C:\ponte-dominio\fiscal\saidas-cfop\`. A Domínio foi só lida, pela conexão da ponte;
> nada foi mudado nela, na ponte ou no sistema.

## 1. As tabelas e as colunas
- **O item da saída**: `bethadba.efmvspro` ("Notas Fiscais de Saida - Produtos", 3,2 milhões de linhas no escritório),
  ligado ao segmento da nota (`bethadba.efsaidas`, uma linha por acumulador e CFOP da nota) por `codi_emp` + `codi_sai`,
  na ordem do `nume_msp`. O produto é o `codi_pdi`; a quantidade, `qtde_msp`; o valor unitário, `valor_unit_msp`; o
  valor do produto, `vpro_msp`; o desconto, `vdes_msp`; a unidade, `UNIDADE`; e **o item tem o próprio valor contábil**,
  `VALOR_CONTABIL_MSP` (preenchido nos 77.941 itens das duas, de 01 a 11/2026). O modelo vem da espécie da nota
  (`bethadba.efespecies.codigo_modelo`).
- **O CFOP do item**: `efmvspro.cfop_msp`. Todos os 77.941 itens das duas têm o CFOP no item (sem ele, o script usaria
  o do segmento, `efsaidas.codi_nat`). Em **10.672** itens, o CFOP do item é outro que o do segmento a que ele está
  ligado: a nota com mais de um CFOP pode ter os itens todos num segmento só. Por isso o CSV leva os dois, e o
  acumulador (e se ele é de faturamento) é o do segmento.
- **O segmento sem item**: 5.761 segmentos das duas, de 01 a 11/2026, não têm item ligado a eles: a nota tem os itens
  em outro segmento. Nota sem nenhum item, só 2 (a seção 3).
- **A situação tributária do ICMS e o CSOSN**: estão no item, na mesma coluna, `efmvspro.cst_msp` ("Codigo da Situacao
  Tributaria", inteiro). Nas duas: 77.892 itens com o CSOSN (de 101 a 900), 48 com um CST (até 90) e 1 com outro
  número. O item tem também o `I_CST_VIGENCIA_ICMS` (o código sequencial do CST), que não foi usado.
- **O ICMS-ST do item**: a base em `bicmsst_msp` e o valor em `valor_subtri_msp` (a alíquota, em `aliq_st_msp`).
- **O CEST**: o cadastro de produtos tem (`efprodutos.CODIGO_CEST`), e o item também (`efmvspro.CODIGO_CEST`). Nos
  itens das duas: o CEST no cadastro e no item, 12.663; só no item, 13.883; só no cadastro, 6.203; em nenhum, 45.192.
  O CSV leva o do cadastro, como a fila pede, e o do item ao lado.
- **A descrição e o NCM**: os do cadastro de produtos da empresa (`efprodutos.desc_pdi` e `cncm_pdi`), não os da nota.
- **As duas empresas** (o item 1): pelo `faturamento.sql` da ponte, de 01 a 09/2026, por raiz do CNPJ, a maior
  `receita_simples` e a maior `receita_st` entre os códigos da raiz. Deram **exatamente 2**, como a fila previa. A
  empresa 1 tem 2 códigos na Domínio, e as notas de saída vêm dos dois; a 2, 1.

## 2. O XML
**A Domínio guarda o XML das saídas por uns dois meses**, como o das entradas (a fila de 03/11). No escritório inteiro
(o catálogo da Domínio Atendimento, `EFATENDIMENTO_NFE_CATALOGO`, pela data de emissão; com o XML = `XML_EXCLUIDO` 0 e
a linha na `EFATENDIMENTO_NFE_XML_V2`):

| emissão | saídas no catálogo | com o XML | entradas no catálogo | com o XML |
|---|---|---|---|---|
| 06/2026 | 24.348 | 0 | 4.561 | 0 |
| 07/2026 | 24.919 | 1 | 4.945 | 0 |
| 08/2026 | 25.913 | 209 | 5.178 | 72 |
| 09/2026 | 27.298 | 352 | 5.267 | 208 |
| 10/2026 | 30.412 | 21.162 | 6.132 | 4.315 |
| 11/2026 | 30.203 | 30.203 | 6.220 | 6.220 |
| 12/2026 (até 08/12) | 8.011 | 8.011 | 1.684 | 1.684 |

As saídas do catálogo são NF-e, NFC-e (a maior parte) e CT-e; os cancelamentos (o `TIPO` 3) seguem o mesmo padrão.
Nas duas empresas, de 09 a 12/2026 (a escrita fiscal pela data de saída; o catálogo, pela emissão):

| empresa · mês | notas na escrita fiscal (NF-e + NFC-e) | no catálogo | no catálogo com o XML | da escrita com o XML |
|---|---|---|---|---|
| 1 · 09/2026 | 2.529 (3 + 2.526) | 2.530 | 0 | 0 |
| 1 · 10/2026 | 2.785 (10 + 2.775) | 2.787 | 1.888 | 1.887 |
| 1 · 11/2026 | 2.569 (2 + 2.567) | 2.571 | 2.571 | 2.569 |
| 1 · 12/2026 | 0 (ainda não lançadas) | 699 | 699 | 0 |
| 2 · 09/2026 | 2.087 (9 + 2.078) | 2.087 | 0 | 0 |
| 2 · 10/2026 | 2.273 (6 + 2.267) | 2.273 | 1.689 | 1.689 |
| 2 · 11/2026 | 2.129 (14 + 2.115) | 2.131 | 2.131 | 2.129 |
| 2 · 12/2026 | 0 (ainda não lançadas) | 551 | 551 | 0 |

- **O item 2.3**: os 8.279 XML lidos pros zips (10 e 11/2026, as duas) abertos só em código: todos com a raiz
  `nfeProc`; 26 do modelo 55 (NF-e) e 8.253 do 65 (NFC-e); a chave do XML (o `Id` do `infNFe`) é a da nota em todos;
  nenhum ilegível. O XML está em texto, sem compactar, como a fila de 03/11 achou nas entradas.
- **Trazer o XML é lento**: o XML cru da `XML_V2` levou 535 s pras 1.888 notas de um mês de uma empresa (uns 0,28 s
  cada). Pedido compactado no servidor (o `COMPRESS(…, 'gzip')` do SQL Anywhere), ficou 10 vezes mais rápido (50 notas:
  15,1 s cru, 1,6 s compactado), e o XML descompactado no PC é idêntico ao cru (conferido em 20 notas, byte a byte).
  Mesmo assim, os 8.279 levam uns 21 minutos. E a emissão no mês e a chave da escrita juntas num `OR` passaram de 8
  minutos num mês: são duas consultas (`saidas_cfop_xml.sql` e `saidas_cfop_xml_chave.sql`), no jeito do
  `notas_xml.sql` da ponte (o catálogo filtrado pela empresa antes de ligar).

## 3. Por empresa e mês
As notas e os itens da escrita fiscal (pela data de saída, fora a cancelada, denegada e inutilizada), os XML no zip (as
notas da escrita do mês que o catálogo tem; entre parênteses, as que só o catálogo tem, numa pasta à parte do zip) e se
a parte com ST pelos itens bate com a da apuração do Simples, até 1 ponto (só sim ou não; os percentuais estão no
LEIA-ME de cada empresa, no PC):

| mês | empresa 1: notas | itens | XML no zip | bate | empresa 2: notas | itens | XML no zip | bate |
|---|---|---|---|---|---|---|---|---|
| 01/2026 | 2.298 | 2.451 | — | sim | 1.899 | 2.049 | — | sim |
| 02/2026 | 2.326 | 2.533 | — | sim | 1.760 | 1.843 | — | sim |
| 03/2026 | 2.264 | 2.889 | — | sim | 1.862 | 3.409 | — | sim |
| 04/2026 | 2.437 | 4.319 | — | sim | 166 | 542 | — | **não** |
| 05/2026 | 2.405 | 4.130 | — | sim | 1.966 | 3.954 | — | sim |
| 06/2026 | 2.559 | 4.518 | — | sim | 1.945 | 3.776 | — | sim |
| 07/2026 | 2.433 | 4.326 | — | sim | 1.914 | 3.888 | — | sim |
| 08/2026 | 2.583 | 4.382 | — | sim | 1.912 | 3.632 | — | sim |
| 09/2026 | 2.529 | 4.198 | — | sim | 2.087 | 3.998 | — | sim |
| 10/2026 | 2.785 | 4.712 | 1.887 (+1) | sim | 2.273 | 4.145 | 1.689 (+0) | sim |
| 11/2026 | 2.569 | 4.363 | 2.569 (+2) | sim | 2.129 | 3.884 | 2.129 (+2) | sim |

- **04/2026 da empresa 2**: 166 notas, menos da metade da média do ano, mas com a receita do mês inteiro na escrita
  fiscal (ela bate com a apuração do Simples): o mês está lançado em poucos documentos, que levam o valor do mês, e os
  itens não cobrem a receita (2 notas sem nenhum item). É o único que não bate, e rodar de novo não muda: o LEIA-ME
  dela manda conferir a escrita fiscal deste mês na Domínio.
- **Os produtos vendidos** (os itens dos acumuladores de faturamento): a empresa 1 tem 4.113 no ano, 313 deles com e
  sem ST; a 2, 4.318 e 279.
- **Pra outra empresa**: `--cnpj <CNPJ ou raiz>` no lugar do `empresas.json` (a seção 4 da fila); o LEIA-ME dela manda
  rodar de novo com o mesmo `--cnpj`.

## 4. As escolhas (na dúvida, a que muda menos)
1. **O zip do mês**: na raiz, os XML das notas da escrita fiscal do mês que o catálogo tem (as emitidas no mês e as
   emitidas em outro mês, pela chave); numa pasta à parte, `fora-da-escrita`, os que o catálogo tem do mês e a escrita
   do mês não (a nota cancelada, que segue no catálogo com o XML de autorizada, ou a emitida no mês com a saída em
   outro). Assim nenhuma nota cancelada passa por venda e nenhuma nota cai em dois zips na raiz.
2. **Os itens**: de todos os segmentos da nota, de faturamento ou não; a coluna "acumulador de faturamento (do
   segmento)" diz qual. O `produtos-2026.csv` tem todos, com essa coluna; o `resumo-2026.csv` e a parte com ST pelos
   itens usam só os acumuladores de faturamento, com o valor do item menos o desconto (o mesmo corte da apuração).
3. **O valor contábil**: o do item (`VALOR_CONTABIL_MSP`) e, ao lado, o do segmento, que repete em cada item dele; o
   LEIA-ME manda somar o do item.
4. **A nota e o produto levam o código da empresa na Domínio**: a empresa com mais de um código não mistura as notas
   nem os cadastros de produtos de um com os do outro (o mesmo código de produto pode ser outro produto no outro
   cadastro). A coluna "código da empresa na Domínio" vai nos três CSV (eles ficam só no PC).
5. **O Excel**: a chave, o NCM, o CEST, a série e o código do produto saem como `="…"`, pra o Excel não tirar o zero da
   frente nem virar a chave em 4,3E+43; o LEIA-ME diz como tirar num programa que lê o CSV.
6. **O dia** é o da saída (`dsai_sai`, o do mês da escrita); a emissão vai ao lado.
7. **O mês com poucas notas**: menos da metade da média de notas dos meses de 01 a 11/2026. Com a receita da escrita
   também abaixo da metade da média, o mês ainda não tem as notas lançadas (rodar de novo depois); com a receita do mês
   na escrita, está lançado em poucos documentos (rodar de novo não muda).
8. **A pasta de cada empresa**: a razão social da matriz (o estabelecimento 0001).
9. **O script**: o `--meses` só aceita meses do ano do `--ano` (rode uma vez por ano); o `--achar` só grava o
   `empresas.json` quando dá 2; e o erro que o script não prevê sai na tela só com o tipo e a linha, nunca a mensagem
   (ela poderia trazer o caminho da pasta, com a razão social).

### A revisão independente
Dois revisores (a correção, a privacidade) e um verificador por achado leram o diff antes do commit: 13 achados
confirmados e consertados (as escolhas 1 a 5, 7 e 9 acima, o CFOP do segmento na seção 1, o `--cnpj` e o
04/2026 na seção 3, e o registro da fila), 2 refutados. Depois dos
consertos, os itens 2 e 3 rodaram de novo: as mesmas notas e os mesmos itens, a parte com ST batendo nos mesmos 21 de 22
meses, e os arquivos no formato pedido (conferido em código: o BOM, as colunas, as datas, a vírgula decimal e a chave e
o NCM como texto).

## 5. O tempo
- **O item 1**: 44 s (as empresas, 1,5 s; o faturamento de 01 a 09/2026, 42,8 s).
- **Os itens 2 e 3**: 1.540 s, uns 26 minutos — os itens (12 meses, as duas) 151,5 s; o catálogo das duas 32,6 s; o
  catálogo do escritório (7 meses) 9,3 s; os XML (8.279) 1.290,9 s; o faturamento de 01 a 11/2026, 44,7 s.
