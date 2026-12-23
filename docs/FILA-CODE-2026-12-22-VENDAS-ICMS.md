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
| | | |
