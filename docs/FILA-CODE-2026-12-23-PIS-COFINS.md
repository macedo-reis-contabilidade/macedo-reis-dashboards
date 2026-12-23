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
| | | |
