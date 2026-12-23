# Fila do Claude Code — 22/12/2026 · as vendas por tratamento do ICMS (as duas empresas da fila de 08/12) · branch `fila-22-12-vendas-icms`

> **Para o Code do PC do escritório.** Pode começar assim que achar esta fila (as horas a evitar, nas regras). Faça os
> itens **inteiros, sem parar pra perguntar**: nenhum precisa do Samuel na frente do PC. Na dúvida, a opção que **muda
> menos**, anotada no registro. Ao terminar: o **Registro de progresso** preenchido (no fim), commit e
> `git push origin fila-22-12-vendas-icms`. **Nunca** push em `main` nem merge pra ela.
> **Esta fila só lê o Domínio**: não muda a ponte, não grava nada no Domínio nem no sistema e não importa nada.

## O que é
- A conta do Comparativo tributário precisa saber **que parte da venda tem cada tratamento do ICMS** (com ICMS-ST,
  isenta ou diferida, base reduzida, tributada). No Simples a venda não destaca o ICMS, então a nota de venda não diz; quem
  diz é a **nota de compra** do mesmo produto, que traz a situação tributária que o fornecedor usou.
- O sistema tem as notas de compra só de 09/2026 pra cá. O Domínio tem o ano inteiro, das compras e das vendas, com o
  item. A fila de 08/12 (`docs/FILA-CODE-2026-12-08-SAIDAS-CFOP.md`) já achou as tabelas e já deixou no PC os produtos
  vendidos de 01 a 11/2026 das **mesmas duas empresas** (o `empresas.json` de `C:\ponte-dominio\fiscal\saidas-cfop\`).
- O resultado volta **em proporção**, sem valor nenhum: é o que a conta usa.

## Regras
- **Nenhuma empresa com nome, código ou CNPJ** no repositório, no registro, no commit ou na conversa: a empresa é a
  posição dela na lista (empresa 1, empresa 2, a mesma ordem da fila de 08/12). **Nada de produto, NCM de um produto
  específico, chave, número de nota ou valor em reais** fora do PC: no registro, só **percentuais inteiros**, contagens e sim
  ou não. O script imprime só isso; não liste as pastas nem abra os arquivos gerados na conversa.
- Tudo o que é das empresas fica **só em `C:\ponte-dominio\fiscal\saidas-cfop\`**.
- Não abra o `C:\ponte-dominio\config.ini` nem os `.pfx`.
- Não rode nada entre 6h50 e 7h20, nem entre 8h20 e 9h00 (as tarefas da ponte).
- A conexão pela própria ponte (`dominio._abrir_da_config`, como o `saidas_cfop.py`), só leitura, mês a mês.
- Código: só `ponte/rascunhos/vendas_icms.py`, as consultas `ponte/rascunhos/vendas_icms_*.sql` e este documento. Pode
  importar do `ponte/rascunhos/saidas_cfop.py` (a lista das empresas, a conexão, os itens das saídas), sem mudá-lo. Não
  mexa em `ponte/consultas/`, `ponte/*.py`, `supabase/`, nas telas nem nos testes.
- Commits em pt-BR.

## 1. As compras, por NCM e situação tributária (12/2025 a 11/2026)
Os itens das notas de compra de cada empresa (o `efmvepro` ligado à `efentradas`, como no `ponte/consultas/notas_itens.sql`;
todos os códigos da raiz; pela data de entrada; só modelo 55, de terceiro, fora a cancelada, denegada e inutilizada; e só
**compra de mercadoria pra revenda ou insumo**, os CFOPs do `ponte/consultas/compras.sql`). De cada item: o NCM (o do
cadastro, `efprodutos.cncm_pdi`), o valor (o do item menos o desconto), a **situação tributária do ICMS do item** (procure a
coluna no catálogo: a da saída é a `efmvspro.cst_msp`, a da entrada deve ser a irmã dela na `efmvepro`), a base, a
alíquota e o valor do ICMS do item, o valor do ICMS-ST do item e a UF do fornecedor. Se a situação tributária da
entrada guardada no Domínio for a **do livro** (a que o escritório escritura, sempre a mesma pro Simples) e não a da nota
do fornecedor, diga no registro e use no lugar dela o ICMS do item: com ICMS-ST na nota → ST; com ICMS destacado →
tributada (ou reduzida, quando a base é menor que o valor do item em mais de 10%); sem nada → "sem destaque".

As classes, por item:
- **ST**: CST 10, 30, 60 ou 70, CSOSN 201, 202, 203 ou 500, ou com ICMS-ST maior que zero;
- **isenta ou diferida**: CST 40, 41 ou 50, e CST 51 **sem** ICMS destacado;
- **reduzida**: CST 20;
- **tributada**: CST 00, CST 51 **com** ICMS destacado (o diferimento parcial) e o resto com ICMS destacado;
- **fornecedor do Simples**: CSOSN 101, 102, 103, 300, 400 ou 900 (não diz o tratamento do produto).

## 2. As vendas, por NCM (12/2025 a 11/2026)
Os itens das saídas de faturamento das duas (o corte do `saidas_cfop.py`: os acumuladores de faturamento, o valor do
item menos o desconto), somados por NCM do cadastro e mês. O mês lançado em poucos documentos (o 04/2026 de uma delas,
o DUVIDAS de 08/12) fica de fora da conta dela: diga quantos meses entraram.

## 3. O tratamento de cada venda
De cada NCM vendido, as proporções das classes nas compras do mesmo NCM da mesma empresa nos 12 meses (pelo valor; sem
contar o "fornecedor do Simples", salvo quando só há ele). O NCM vendido sem compra no período cai em **sem compra**. A
venda do NCM se divide nessas proporções.

## 4. O que vai pro registro, por empresa (1 e 2), em percentuais inteiros
1. **As vendas**: % ST, % isenta ou diferida, % reduzida, % tributada, % só de fornecedor do Simples, % sem compra — no
   ano e em cada um dos quatro trimestres (12/2025 a 02/2026, 03 a 05, 06 a 08, 09 a 11/2026).
2. **As compras**: as mesmas classes, no ano e por trimestre.
3. **O imposto das compras que não são ST**: o ICMS destacado ÷ o valor dessas compras (percentual com uma casa), no ano.
4. **As alíquotas da tributada comprada de fornecedor do RS**: % com 12% no CST 00, % com 17%, % com 25% e % no
   diferimento parcial (CST 51).
5. **A quem vende**: % da venda pra CNPJ, % pra CPF com inscrição de produtor (se a saída guardar a inscrição estadual do
   destinatário; senão, diga que não dá) e % sem destinatário (NFC-e).
6. **O ST declarado**: a parte da venda com CFOP de ST ou CSOSN 500 no ano, e a parte ST do item 1 acima: os dois números.
7. Quantos NCM vendidos, quantos com mais de uma classe nas compras (a menor delas com 10% ou mais do valor do NCM) e a
   parte da venda que está neles.

No PC, em `C:\ponte-dominio\fiscal\saidas-cfop\<a pasta da empresa>\vendas-por-icms.csv`: uma linha por NCM (o NCM, a
descrição do produto que mais vende nele, a venda, cada classe em %), do maior pro menor, pra quem for conferir.

## 5. Antes e depois
```
git fetch origin --prune
git checkout -b fila-22-12-vendas-icms origin/main
py -3 tests/ponte.test.py
```
O teste tem de terminar em "Tudo certo.". No fim, `py -3 tests/ponte.test.py` de novo, o registro, o commit e o push.

## Registro de progresso
| Data | Item | O que foi feito |
|---|---|---|
| 22/12/2026 | 5 (antes) | Fila achada pelo plantão das 22h35. O ramo saiu da `origin/main` (1c000ee). `tests/ponte.test.py`: "Tudo certo.". |
| 22/12/2026 | 1 | A situação tributária da entrada é a `efmvepro.cst_mep` ("Codigo da Situacao Tributaria", inteiro, a irmã da `cst_msp`), com o CSOSN de 101 a 900 e o CST sem a origem, como na saída. **É a da nota do fornecedor, não a do livro**: nos itens de compra de 10 e 11/2026 com o XML no catálogo (o item da Domínio pela chave e pelo `SEQUENCIAL_ITEM_MEP`, com o mesmo valor do `nItem` do XML), o mesmo número do XML em 1.097 de 1.099 itens (empresa 1) e 1.613 de 1.635 (empresa 2), a mesma classe nos mesmos; o número mais comum é 34% e 35% dos itens. A conta usa a situação do item. As colunas: `bicms_mep`, `aliicms_mep`, `valor_icms_mep`, `valor_subtri_mep`, `VALOR_ICMS_PROPRIO_DIFERIDO`; a UF e o regime do fornecedor, da `effornece`. Os itens de compra: 11.124 (empresa 1) e 12.907 (empresa 2), todos com NCM. |
| 22/12/2026 | 2 | As vendas pelo corte do `saidas_cfop.py` (os acumuladores de faturamento, o item menos o desconto): 45.387 itens (empresa 1, 12 de 12 meses) e 36.775 (empresa 2, **11 de 12**: o 04/2026, com menos da metade da média de notas, fica de fora), todos com NCM. |
| 22/12/2026 | 3 e 4 | Os números estão embaixo da tabela. |
| 22/12/2026 | — | O script é o `ponte/rascunhos/vendas_icms.py`, com as consultas `vendas_icms_compras.sql` e `vendas_icms_vendas.sql`. A conexão é a da ponte, só leitura, mês a mês, e os XML vêm do `ponte/consultas/notas_xml.sql`, sem mudá-lo. A leitura foi das 22h41 às 22h47: as compras 100,8 s, as vendas 98,9 s e o XML de 10 e 11/2026 138,0 s. No PC, em cada pasta de empresa: o `vendas-por-icms.csv` e o `vendas-icms-itens.pickle` (os itens lidos, pra rodar de novo com `--dos-guardados` sem ler o Domínio). Dois revisores independentes leram o script antes do commit, um da correção e outro da privacidade, cada um com um verificador: 3 achados confirmados e consertados (a regra da situação tributária pelo XML, a casa decimal do item 4.3 e a parada no horário das tarefas da ponte), 2 refutados. A conta final rodou de novo com os itens guardados, com os mesmos números. |
| 22/12/2026 | 5 (depois) | `tests/ponte.test.py`: "Tudo certo.". Commit do script, das duas consultas e deste documento, e push do ramo. |

### Os números (em proporção do valor)
A empresa é a posição dela na lista da fila de 08/12. A venda de cada NCM se divide pelas classes das compras do mesmo
NCM, nos 12 meses (pelo valor; sem o "fornecedor do Simples", salvo quando só há ele).

**1. As vendas** (ST · isenta ou diferida · reduzida · tributada · só de fornecedor do Simples · sem compra; o "sem
destaque" deu 0% em tudo):

| | empresa 1 | empresa 2 |
|---|---|---|
| no ano | 46 · 12 · 2 · 36 · 0 · 2 | 24 · 37 · 6 · 32 · 0 · 1 |
| 12/2025 a 02/2026 | 34 · 3 · 0 · 61 · 0 · 0 | 27 · 12 · 7 · 53 · 0 · 1 |
| 03 a 05/2026 | 46 · 14 · 3 · 33 · 0 · 3 | 24 · 41 · 6 · 29 · 0 · 1 |
| 06 a 08/2026 | 51 · 16 · 3 · 26 · 1 · 3 | 23 · 46 · 5 · 25 · 0 · 1 |
| 09 a 11/2026 | 52 · 15 · 3 · 27 · 0 · 3 | 22 · 50 · 5 · 22 · 0 · 0 |
| no ano, sem os meses lançados em poucos produtos (a nota 1) | 50 · 15 · 3 · 29 · 0 · 3 | 23 · 48 · 5 · 23 · 0 · 1 |

**2. As compras** (ST · isenta ou diferida · reduzida · tributada · fornecedor do Simples; o "sem destaque" deu 0%):

| | empresa 1 | empresa 2 |
|---|---|---|
| no ano | 40 · 24 · 5 · 27 · 4 | 18 · 39 · 8 · 32 · 3 |
| 12/2025 a 02/2026 | 43 · 29 · 2 · 25 · 2 | 17 · 37 · 10 · 32 · 3 |
| 03 a 05/2026 | 42 · 24 · 4 · 27 · 3 | 19 · 38 · 6 · 33 · 4 |
| 06 a 08/2026 | 38 · 22 · 5 · 29 · 6 | 18 · 41 · 4 · 35 · 3 |
| 09 a 11/2026 | 39 · 23 · 6 · 29 · 3 | 18 · 41 · 10 · 28 · 3 |

**3. O ICMS destacado ÷ as compras que não são ST, no ano**: empresa 1, **5,8%** (sem as de fornecedor do Simples,
6,2%); empresa 2, **5,1%** (5,2%).

**4. A tributada comprada de fornecedor do RS** (12% no CST 00 · 17% · 25% · diferimento parcial, CST 51 · outra):
empresa 1, 0 · 4 · 0 · **96** · 0; empresa 2, 1 · 2 · 0 · **97** · 0. O CST 51 com ICMS destacado é a maior parte da
tributada do RS: o diferimento parcial conta aqui como tributada (a regra do item 1), e o 51 sem ICMS, como isenta ou
diferida.

**5. A quem vende**: a saída guarda o destinatário pelo cliente da nota (a inscrição estadual e a marca de produtor rural
do cadastro de clientes), e a NFC-e vai toda pra um cadastro só, o do consumidor, que é contado como sem destinatário.
Empresa 1: sem destinatário (NFC-e) **98%**, NF-e pra CNPJ 1%, pra CPF com inscrição de produtor 0%, pra CPF 0%.
Empresa 2: **96%**, 3%, 1% e 1%.

**6. O ST declarado** (a venda com CFOP de ST ou CSOSN 500) **× o ST pelas compras** (o item 1): empresa 1, **57% ×
46%**; empresa 2, **50% × 24%**.

**7. Os NCM**: a empresa 1 vendeu 594, 69 com mais de uma classe nas compras (a menor com 10% ou mais do valor do NCM),
com **89%** da venda neles, e 90 sem compra no período; a empresa 2, 594, 90, **88%** e 72.

### Notas
1. **De 12/2025 a 02/2026 (e 03/2026 na empresa 2), as vendas foram lançadas em poucos produtos**: de 130 a 185 produtos
   distintos por mês na empresa 1 (de 557 a 1.275 nos outros meses) e de 80 a 223 na empresa 2 (de 838 a 1.169). São
   os meses em que a fila de 08/12 viu a receita com ST de 90% ou mais. A conta da fila os mantém, mas o tratamento pelo
   NCM vale menos neles, porque os poucos produtos levam a venda de muitos. Por isso o trimestre de 12/2025 a 02/2026
   destoa dos outros, e a linha "sem os meses lançados em poucos produtos" está na tabela 1.
2. **Quase toda a venda (88% e 89%) está em NCM com mais de uma classe nas compras.** O mesmo NCM tem produto com ST e sem
   ST, ou isento e tributado, então a divisão pelo NCM é uma estimativa. O `vendas-por-icms.csv` de cada empresa traz a
   proporção NCM a NCM, pra quem for conferir.
3. **O corte das compras pelo CFOP**: a fila pede os CFOPs do `compras.sql`, que olha o do segmento. O script usou o CFOP
   do item e, sem ele, o do segmento. Em 3.470 itens (empresa 1) e 3.771 (empresa 2) os dois diferem, mas o corte quase
   não muda: só pelo do item, 1 e 123 itens (0,0% e 0,6% do valor das compras); só pelo do segmento, 9 e 12 (0,1% e
   0,1%).
4. **O CSOSN 300, 400 e 500 de fornecedor do regime normal** (pelo `regime_for` do cadastro): 42 itens (empresa 1) e 150
   (empresa 2). Ficaram como CSOSN, porque a coluna não guarda a origem e o XML bate com a Domínio. O cadastro do
   fornecedor pode estar desatualizado.
