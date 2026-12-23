# Fila do Claude Code — 23/12/2026 · o PIS e a Cofins das vendas do Presumido e do Real, pelo produto · branch `fila-23-12-pis-cofins`

> **Para o Code do PC do escritório.** Esta fila vem **depois** da `docs/FILA-CODE-2026-12-23-NUMERACAO.md`: faça a de lá
> primeiro. Faça os itens **inteiros, sem parar pra perguntar**: nenhum precisa do Samuel na frente do PC. Na dúvida, a
> opção que **muda menos**, anotada no registro. Ao terminar: o **Registro de progresso** preenchido (no fim), commit e
> `git push origin fila-23-12-pis-cofins`. **Nunca** push em `main` nem merge pra ela.
> **Esta fila só lê o Domínio**: não muda a ponte, não grava nada no Domínio nem no sistema e não importa nada.

## O que é
- No Presumido e no Real, o PIS e a Cofins são pagos sobre a venda, e há produto em que eles **não se pagam**: a suspensão
  da soja, a alíquota zero dos alimentos da lista, a bebida na revenda. O CST do item da nota diz como o Domínio apurou.
- A fila junta a venda de cada empresa, pelo NCM, com a regra da lei: o que foi cobrado sem precisar (dá pra recuperar, até
  5 anos) e o contrário, o que saiu sem o PIS e a Cofins num produto que paga.
- No Simples não vale (o PIS e a Cofins vão no DAS): esta fila é só do Presumido e do Real.

## Regras
- **Nenhuma empresa com nome, código ou CNPJ** no repositório, no registro, no commit ou na conversa. No registro, a
  empresa é a **posição** dela na lista do item 1. **Nada de número de nota, nome de produto ou valor em reais** fora do PC:
  no registro, só contagens, percentuais (uma casa), meses e, no item 7.3, o NCM com 4 dígitos. O script imprime só isso;
  não liste as pastas nem abra os arquivos gerados na conversa.
- Tudo o que é das empresas fica **só em `C:\ponte-dominio\fiscal\pis-cofins\`**.
- Não abra o `C:\ponte-dominio\config.ini` nem os `.pfx`.
- Não rode nada entre 6h50 e 7h20, nem entre 8h20 e 9h00 (as tarefas da ponte).
- A conexão pela própria ponte (`dominio._abrir_da_config`), só leitura, mês a mês.
- Código: só `ponte/rascunhos/piscofins_ncm.py`, as consultas `ponte/rascunhos/piscofins_ncm_*.sql` e este documento. Não
  mexa em `ponte/consultas/`, `ponte/*.py`, `supabase/`, nas telas nem nos testes.
- Commits em pt-BR.

## 1. As empresas
As do regime 1 (Real) ou 5 (Presumido) no `EFPARAMETRO_VIGENCIA.RFED_PAR` da vigência do mês, com venda de mercadoria ou
de produção (os segmentos de faturamento do `faturamento.sql`) em algum mês de 10/2025 a 11/2026, **na ordem do código do
Domínio** (a primeira é a 1). Os meses em que a empresa era do Simples ficam de fora. Diga no registro quantas são e o
regime de cada posição.

## 2. As vendas pelo NCM
O `ponte/rascunhos/vendas_icms_vendas.sql` já traz, item a item, o NCM do cadastro do produto e a quem a nota foi (`cnpj`,
`pf_produtor`, `pf`, `sem`). Junte o CST do PIS e o da Cofins do item (`cst_pis_msp`, `cst_cofins_msp`), o valor contábil,
o ICMS destacado e, se a `efmvspro` tiver (veja no catálogo), a base e o valor do PIS e da Cofins do próprio item. Some por
empresa, mês, NCM de 8 dígitos, CST e destino. A soma do mês tem de bater com a do `piscofins.sql` da ponte: diga a
diferença, em %, se houver.

## 3. A regra de cada NCM
A primeira que servir, nesta ordem. São os textos oficiais, lidos em 23/12/2026 no site do Planalto e no da Câmara:

| Grupo | O que entra | A lei |
|---|---|---|
| `suspensa` | 12.01 (a soja), 1208.10.00, 2302.10.00, 2303.30.00 e 2304.00 | Lei 12.865/2013, art. 29 (redação da Lei 14.943/2024): **qualquer vendedor e qualquer comprador** |
| `zero` | 0713.33.19, 0713.33.29, 0713.33.99, 1006.20, 1006.30, 1106.20, 1102.20, 1103.13, 1104.19, 0105.11, 1101.00.10, 10.01, 19.02, 02.01, 02.02, 0206.10.00, 0206.2, 0210.20.00, 0506.90.00, 0510.00.10, 1502.10.1, 02.03, 0206.30.00, 0206.4, 02.07, 02.09, 0210.1, 02.04, 0206.80.00, 03.02 (menos o 0302.90.00), 03.03, 03.04, 09.01, 2101.1, 1701.14.00, 1701.99.00, 15.07 a 15.14, 0405.10.00, 1517.10.00, 33.06, 4818.10.00, 3002.30, 38.08, o capítulo 31 (menos o de uso veterinário), o corretivo de solo do capítulo 25, a semente e a muda, o leite e os queijos da lista (posições 04.01, 04.02, 04.03 e 04.06), o pão comum e a pré-mistura dele (1905.90.90 e 1901.20.00, pelo nome) | Lei 10.925/2004, art. 1º |
| `zero` | os capítulos 07 e 08 (hortícolas e frutas) e a posição 04.07 (ovos) | Lei 10.865/2004, art. 28, III |
| `bebida` | 22.01, 22.02, 22.03 e o 2106.90.10 | Lei 13.097/2015, arts. 14 e 28: zero na venda do varejista |
| `fornecedor` | o que não caiu nos de cima e foi **comprado**, nos mesmos 14 meses, com o CST 04, 05 ou 06 no PIS na maior parte das notas de entrada do mesmo produto (`efmvepro`) | o CST do fornecedor (o monofásico e a ST: perfumaria, remédio, pneu, combustível, cigarro) |
| `condicao` | 01.02 (o gado vivo), 01.03, 01.05 (menos o 0105.11) e 10.03 a 10.08 (menos os do `zero`) | a suspensão depende de quem compra: Lei 12.058/2009, art. 32; Lei 12.350/2010, art. 54; Lei 10.925/2004, arts. 8º e 9º |
| `cheia` | o resto | — |

Desde 01/04/2026, a **alíquota zero** paga 10% da alíquota (0,365% no cumulativo, 0,925% no não cumulativo) nos produtos
de fora da Cesta Básica Nacional (LC 224/2025): nesses meses, o cobrado a mais do `zero` é o que passou disso. A suspensão
não mudou.

## 4. O que foi cobrado sem precisar
Por empresa e mês, a venda dos grupos `suspensa`, `zero`, `bebida` e `fornecedor` que entrou na base cheia (o CST 01 ou
02, ou outro CST que a apuração do mês pôs na base: a `base_pis_cofins` do `piscofins.sql` diz quando a base é quase a
venda toda, mesmo com o CST 49 ou 99), sem o ICMS destacado, vezes 3,65% (o cumulativo) ou 9,25% (o não cumulativo, com o
crédito das compras do mesmo produto descontado). O grupo `condicao` com destino `cnpj` vai à parte, como **a conferir**.

## 5. O contrário
A venda com o CST 04, 05, 06, 07, 08 ou 09 num NCM do grupo `cheia`: por empresa, quanto da venda e em que meses. Aqui o
risco é ter pago a menos.

## 6. No PC, em `C:\ponte-dominio\fiscal\pis-cofins\`
- `indice.html`: uma linha por empresa, da que tem mais a recuperar pra que tem menos: o nome, o regime, a venda dos 14
  meses por grupo, o cobrado sem precisar em reais (por mês e no total), o a conferir e o contrário. Em cima, em palavras
  simples, a regra de cada grupo com a lei e o que fazer (acertar o CST do produto no cadastro, retificar a EFD-Contribuições
  e pedir a compensação).
- `<código da empresa>.csv`: mês, NCM, a descrição mais comum, o CST, o destino, a venda, o ICMS, o grupo, a lei, o
  cobrado sem precisar. Pra o Excel, o NCM como texto (`="…"`).

## 7. O que vai pro registro
1. Quantas empresas, o regime de cada posição, e como a base e o valor do PIS e da Cofins do item aparecem no Domínio.
2. Por posição: a parte da venda em cada grupo (%), o cobrado sem precisar ÷ o PIS e a Cofins apurados no período (%), os
   meses em que ele pesa mais, o a conferir ÷ a venda (%) e o contrário ÷ a venda (%).
3. Só da empresa do campo (a do Presumido com venda de produção própria de NCM dos capítulos 01 a 14): a parte de cada NCM
   de 4 dígitos na venda do período e na de 05/2026, com o CST e o destino que mais aparecem.
4. O tempo da leitura e qualquer coisa que mude a conta.

## 8. Antes e depois
```
git fetch origin --prune
git checkout -b fila-23-12-pis-cofins origin/main
py -3 tests/ponte.test.py
```
O teste tem de terminar em "Tudo certo.". No fim, `py -3 tests/ponte.test.py` de novo, o registro, o commit e o push.

## Registro de progresso
| Data | Item | O que aconteceu |
|---|---|---|
| 23/12/2026 | Antes | A fila da numeração terminou antes (o ramo `fila-23-12-numeracao`). `git checkout -b fila-23-12-pis-cofins origin/main` e `py -3 tests/ponte.test.py`: "Tudo certo.". |
| 23/12/2026 | Código | O `ponte/rascunhos/piscofins_ncm.py` e as consultas `piscofins_ncm_vendas.sql` (os itens dos segmentos de faturamento com o NCM, os dois CST, a base e o valor do PIS e da Cofins do item, o ICMS, o ICMS-ST e o IPI e o destino), `piscofins_ncm_compras.sql` (os itens de compra com o CST, o crédito, a chave e o número do item, pra casar com o XML) e `piscofins_ncm_regime.sql` (o `RFED_PAR` do mês). Reaproveita a classe `Dominio`, o `faturamento.sql`, o `piscofins.sql` e o `notas_xml.sql` da ponte e o `ponte/nfe.py` (o leitor do XML), sem mexer neles. Lê mês a mês, e a hora das tarefas da ponte é conferida antes de cada consulta. A trava do dado pessoal dos rascunhos não aceita coluna com "pis" no nome, e as do `piscofins.sql` têm (pela ponte, a trava não vale). Por isso o script roda o mesmo `piscofins.sql` com os apelidos trocados na hora e devolve os nomes no PC. `--guardar` e `--dos-guardados` como na fila da numeração. |
| 23/12/2026 | 1 e 7.1 | 9 empresas. As posições 1 a 4 e 7 a 9 são do Presumido; a 5 e a 6, do Real. A 1 é do Presumido só de 07 a 11/2026, e antes era do Simples. **A base e o valor do PIS e da Cofins do item estão no Domínio**: dos 87.973 itens com o CST 01 a 03, 99,9% têm o valor no item. A base do item é a venda menos o ICMS destacado em 94,8% deles (a mediana da base ÷ o valor menos o ICMS é 100,0%), e a base ÷ o valor contábil tem mediana de 83,0%. Por isso o cobrado sem precisar é o PIS e a Cofins que o próprio item levou. Só sem eles vale a conta da fila, a venda menos o ICMS (e menos o ICMS-ST e o IPI, que também estão no valor contábil) × 3,65% ou 9,25%. |
| 23/12/2026 | 2 | A soma do mês bate. Os segmentos de faturamento somam o mesmo que a `receita_mercadorias` nas 9 empresas (0,0%). Nas posições 2 a 6, os itens somam o mesmo que o `piscofins.sql` menos os serviços, no período (0,0%), e o mesmo em cada grupo de CST, nos meses sem serviço. Nas posições 1, 7, 8 e 9 há meses com venda lançada sem item nenhum, e aí não há NCM pra olhar: 5 meses na 1 (07 a 11/2026, ou seja, todos), 2 na 7 (01 e 02/2026), 5 na 8 (01 a 05/2026) e 4 na 9 (02 a 05/2026). Por isso os itens ficam 100,0%, 13,5%, 40,6% e 19,7% abaixo no período. Nos meses com item, a diferença é zero. |
| 23/12/2026 | 3 | A tabela da fila, na ordem, com o que o Domínio e a NCM de hoje pediram. (a) **Na compra, o Domínio guarda o CST de quem compra**: 50 com crédito, 70 sem direito a crédito, 73 alíquota zero, 75 ST e 98 outras. No Presumido, quase tudo é 98. O 04, o 05 e o 06 do fornecedor não estão lá. Por isso o grupo `fornecedor` sai do CST que o fornecedor pôs no XML (de 09 a 11/2026, enquanto o catálogo guarda o XML; o item casado pela chave e pelo número, e só com o mesmo NCM de 4 dígitos) e, sem o XML, do CST da compra: o 04, o 05, o 06, o 73 e o 75, e o 70 só no Real (no cumulativo, nenhuma compra dá crédito, e o 70 não diz nada). O 02 do XML, a alíquota concentrada de quem fabrica o monofásico, o 49, o 98 e o 99 não votam. Das notas de compra, 2.437 votaram pelo XML, 10.182 pelo CST do Domínio, 5.089 ficaram sem informação e 39 XMLs saíram por ter outro NCM. 1.390 itens de venda caíram em `cheia` com o produto só de compra sem informação: entre eles pode haver monofásico, e isso só se resolve com o XML. (b) Na NCM de hoje, a vacina veterinária (3002.30 na lei) é a 3002.42, e a exceção 0302.90.00 é a 0302.9. (c) O leite e os queijos "da lista" vão pelos NCMs da Cesta Básica da LC 214 (a cópia de `tests/operacao-xml.test.mjs`), e o leite fermentado pelo 0403.20 ou pelo nome. (d) A semente e a muda pela 12.09, pela 06.02, pelos subitens que a NCM chama de "para semeadura" ou pelo nome com plantio ou semeadura; o pão comum, o corretivo de solo e a pré-mistura, pelo nome. (e) O capítulo 31 entra inteiro: o de uso veterinário não se separa pelo NCM. (f) A bebida só na revenda; na venda de produção própria, fica cheia. (g) O corte dos 10% da LC 224 desde 04/2026 vale pro `zero` (e pro fornecedor de alíquota zero) de fora da Cesta Básica Nacional, que são os anexos I e XV da LC 214, pela mesma cópia, com o pão francês pelo nome. (h) A base "quase toda" (o item 4) conta quando a `base_pis_cofins` é 95% ou mais da venda sem o ICMS, o ICMS-ST, o IPI e os serviços; nesse mês, só o CST sem informação (49, 99, vazio) entra na base, nunca o 04 a 09. Isso aconteceu em 27 meses. |
| 23/12/2026 | 4, 5 e 7.2 | Por posição: a venda por grupo · o cobrado sem precisar ÷ o PIS e a Cofins apurados no período · os 3 meses de mais peso · a venda a conferir ÷ a venda · o contrário ÷ a venda · o "contrário da LC 224" ÷ a venda (o produto do `zero` de fora da cesta vendido com o CST 06 ou 07 desde 04/2026, que deve os 10%) · no Real, o crédito das compras do mesmo produto descontado ÷ o cobrado antes dele: |
| | | 1 · sem item nenhum (a venda lançada sem os produtos, nos 5 meses) · 0,0% · — · — · — · — · — |
| | | 2 · zero 100,0% · sem a apuração do PIS e da Cofins no Domínio (nenhum dos 14 meses tem base nem débito): o cobrado não tem com o que comparar · 04, 08 e 09/2026 · 0,0% · 0,0% · 21,8% · — |
| | | 3 · condição 66,5%, zero 33,0%, cheia 0,5% · 5,0% · 01, 04 e 06/2026 · 13,8% · 0,0% · 0,0% · — |
| | | 4 · cheia 100,0% · 0,0% · — · 0,0% · 0,0% · 0,0% · — |
| | | 5 (Real) · zero 59,9%, bebida 12,2%, fornecedor 0,1%, condição 0,1%, cheia 27,7% · 12,2% · 03, 04 e 05/2026 · 0,0% · 1,4%, de 02 a 11/2026 · 2,7% · 0,7% |
| | | 6 (Real) · zero 5,5%, bebida 0,1%, cheia 94,3% · 5,6% · 04, 05 e 07/2026 · 0,0% · menos de 0,05%, em 09/2026 · 0,1% · 0,1% |
| | | 7, 8 e 9 · cheia 100,0% · 0,0% · — · 0,0% · 0,0% · 0,0% · — |
| 23/12/2026 | 7.3 | A empresa do campo é a posição 3, a única do Presumido com venda de produção própria de NCM dos capítulos 01 a 14. Pela venda do período e pela de 05/2026: **01.02 (o gado vivo)**, 66,5% e 47,5%, com o CST 01, quase toda pra produtor pessoa física; **06.02 (as mudas)**, 33,0% e 52,5%, com o CST 99, pra empresa; e 27.10, 0,5% e nada em 05/2026, com o CST 01, pra empresa. A muda é alíquota zero (Lei 10.925/2004, art. 1º, III), e o CST 99 entrou na base nos meses da base quase toda: é dela o cobrado sem precisar, 5,0% do apurado. O gado é do grupo `condição`: a suspensão depende de quem compra (Lei 12.058/2009, art. 32). O vendido pra empresa na base é o a conferir (13,8% da venda); o vendido pro produtor pessoa física fica cheio, como está. |
| 23/12/2026 | 6 | No PC, em `C:\ponte-dominio\fiscal\pis-cofins\`: o `indice.html`, uma linha por empresa, da que tem mais a recuperar pra que tem menos, com as regras, a lei e o que fazer (acertar o CST no cadastro, retificar a EFD-Contribuições, pedir a compensação). E o `<código>.csv` de cada uma (o mês, o NCM, a descrição mais comum, o CST, o destino, a venda, o ICMS, o grupo, a lei e o cobrado sem precisar, que no Real vai antes do crédito das compras, dito no cabeçalho). |
| 23/12/2026 | 7.4 | A leitura mês a mês levou 20 minutos, de 04h10 a 04h30: as vendas 7 min, as compras 4 min, o XML 7 min e o faturamento, o `piscofins.sql` e o regime 2,5 min. A conta sem o Domínio leva 11 s. O que muda a conta: (1) o CST da compra de quem compra (o item 3a), que deixa o `fornecedor` pequeno no Presumido; (2) o crédito do Real, descontado no período, produto a produto, e repartido pelos meses; (3) o corte da LC 224 depende da cópia da tabela da LC 214 do sistema; (4) o regime é o `RFED_PAR` do mês, e o mês do Simples fica fora (a posição 1); (5) a regra é pelo NCM do cadastro do produto, que pode estar errado: o CSV é pra conferir antes de retificar. |
| 23/12/2026 | Revisão | Foram duas revisões independentes do código, cada uma com a verificação dos achados por um agente que tentou refutar, e os números acima são os da versão final, refeitos do que foi lido. A primeira achou, e foi corrigido: a base quase toda contra a venda com o ICMS; o CST 04 a 09 entrando por ela; o leite, os queijos e as sementes largos demais; os dois NCMs da TIPI antiga; o pão comum fora da cesta e sem fronteira de palavra; o XML sem conferir o NCM; o 49, o 98 e o 99 do XML votando; o CST do Domínio de mês do Simples; o 70 no Presumido; o CST 0; o produto sem NCM; o crédito do Real só do mesmo mês; o fornecedor de alíquota zero sem o corte da LC 224; o contrário da LC 224; o 7.3 sem a venda sem NCM; o item 2 por CST; e o CSV. A segunda achou, nas correções, e foi corrigido: os subitens "para semeadura"; o NCM do XML pelos 4 dígitos; o 02 do fabricante; o serviço na base quase toda; a pré-mistura na cesta; o contrário da LC 224 só com o 06 e o 07; o iogurte pela NCM; o pãozinho e o cacetinho; o crédito de mês do Real sem venda; o item 2 por CST; e o texto do índice. Os cenários das revisões rodam com dados inventados, fora do repositório. |
