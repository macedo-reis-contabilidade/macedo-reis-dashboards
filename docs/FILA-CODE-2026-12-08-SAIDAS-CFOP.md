# Fila do Claude Code — 08/12/2026 · os produtos das notas de saída por CFOP (o XML e os itens da Domínio) · branch `fila-08-12-saidas-cfop`

> **Para o Code do PC do escritório.** Faça os itens **inteiros, sem parar pra perguntar**. Na dúvida, a opção que
> **muda menos**, anotada em `docs/FILA-CODE-2026-12-08-SAIDAS-CFOP-DUVIDAS.md`. Commit e
> `git push origin fila-08-12-saidas-cfop`. **Nunca** push em `main` nem merge pra ela.
> **Esta fila só lê o Domínio**: não muda a ponte, não grava nada no Domínio nem no sistema e não importa nada.

## O que é
- **O pedido** (o Samuel, 08/12/2026, às 16h25 e às 16h43): a Thalia vai conferir, produto a produto, o CFOP das notas
  de saída de duas empresas do Simples — se o produto saiu com o CFOP de ST (o `x405`) ou sem — e levar os arquivos pro
  Claude dela, que faz a análise. Ela quer **o XML das notas de saída do mês passado**; e, se ele não estiver na
  Domínio, os itens das notas que a Domínio tem servem ("tem os itens da NF, isso? não precisa ser por XML?").
- **Por que estas duas**: a parte da receita com ST na apuração do Simples (a `receita_st` sobre a `receita_simples` do
  `faturamento.sql`) mudou muito ao longo de 2026 nas duas, e ao mesmo tempo.
- **O XML de saída talvez não esteja na Domínio**: na contagem de 03/11 (`docs/FILA-CODE-2026-11-03-NOTAS-DUVIDAS.md`),
  a `EFATENDIMENTO_NFE_XML_V2` tinha 60 mil linhas, o tamanho das entradas de uns 2 meses. Ninguém contou as saídas (o
  `TIPO` 2 do catálogo). O item 2 conta; o item 3 entrega o XML, se houver, e os itens da Domínio, de qualquer jeito.

## Regras
- **Nenhuma empresa com nome, código ou CNPJ** no repositório, no registro, no DUVIDAS, no commit ou na conversa: a
  empresa é a posição dela na lista (empresa 1, empresa 2). **Nada de produto, chave, número de nota ou valor** fora do
  PC: no repositório e no registro, só contagens e sim ou não. O script imprime só contagens; **não liste as pastas nem
  abra os arquivos gerados** na conversa.
- Tudo o que é das empresas fica **só em `C:\ponte-dominio\fiscal\saidas-cfop\`**.
- Não abra o `C:\ponte-dominio\config.ini` nem os `.pfx`.
- Não rode nada entre 6h50 e 7h20, nem entre 8h20 e 9h00 (as tarefas da ponte).
- A conexão pela própria ponte (`dominio._abrir_da_config`, como nas filas de 03/11 e de 07/12), só leitura. Consulta
  mês a mês (o ano numa consulta só passa de 3 minutos, a fila de 11/11 achou).
- Código: só `ponte/rascunhos/saidas_cfop.py`, as consultas `ponte/rascunhos/saidas_cfop_*.sql` e os dois documentos
  desta fila. Não mexa em `ponte/consultas/`, `ponte/*.py`, `supabase/`, nas telas nem nos testes.
- Commits em pt-BR.

## Antes de começar
```
git fetch origin --prune
git checkout -b fila-08-12-saidas-cfop origin/main
py -3 tests/ponte.test.py
```
O teste tem de terminar em "Tudo certo.".

## 1. As duas empresas (o script acha sozinho)
Pelo `ponte/consultas/faturamento.sql` (os parâmetros: o primeiro e o último dia do mês), de 01/2026 a 09/2026: por
raiz do CNPJ (os 8 primeiros dígitos do `geempre.cgce_emp`) e mês, a **maior** `receita_simples` e a **maior**
`receita_st` entre os códigos da raiz (a matriz apura com as filiais). As duas empresas são as raízes com:
- `receita_st` de **90% ou mais** da `receita_simples` em 01, 02 e 03/2026 (os três com `receita_simples` acima de zero);
- `receita_st` de **40% ou menos** da `receita_simples` em **cada** mês de 05 a 09/2026 (os cinco acima de zero).

O Claude conferiu nos números que a ponte já mandou: **são exatamente duas**. Se der outro número, pare no item 1 e
anote no DUVIDAS quantas deram (sem dizer quais). As notas de saída vêm de **todos os códigos da raiz**: numa das
duas, a apuração está num código e as notas em outro. O script guarda a lista **só no PC**
(`C:\ponte-dominio\fiscal\saidas-cfop\empresas.json`) e imprime "2 empresas".

## 2. Quantos XML de saída a Domínio guarda (só contagem)
1. **Nas duas empresas** (todos os códigos da raiz), de 09/2026 a 12/2026, por empresa e mês:
   - as notas de saída na escrita fiscal (`efsaidas`; a nota em vários segmentos conta uma vez; fora a cancelada,
     denegada e inutilizada, a regra do `fiscal.sql`), por modelo (o `efespecies.codigo_modelo`: 55, 65 e o resto);
   - as do catálogo (`EFATENDIMENTO_NFE_CATALOGO`, filtrado pela empresa antes de ligar, como no `notas_xml.sql`) com
     `TIPO` 2 (saída), e quantas delas têm o XML (`XML_EXCLUIDO` 0 e a linha na `EFATENDIMENTO_NFE_XML_V2`);
   - quantas notas da escrita fiscal têm o XML no catálogo, pela chave.
2. **No escritório inteiro, só os totais**: o catálogo por `TIPO` e mês de emissão, de 06/2026 a 12/2026, e quantos
   desses têm a linha na XML_V2. É o que diz se a Domínio guarda o XML das saídas, e por quanto tempo.
3. **Abra uns XML de saída, só em código** (se houver): a raiz (`nfeProc`, `NFe`), o modelo (o `mod` do `ide`: NF-e 55
   ou NFC-e 65) e se a chave do XML é a da nota. Como em 03/11: nenhum trecho do XML na conversa.

## 3. O que vai pro PC, por empresa
Em `C:\ponte-dominio\fiscal\saidas-cfop\<a razão social da empresa>\`. CSV com separador `;`, vírgula decimal, datas
`dd/mm/aaaa` e UTF-8 com BOM (abre direto no Excel).
1. **`notas-AAAA-MM.zip`**, de 10/2026 e de 11/2026: os XML das notas de saída do mês que o catálogo ainda tem, um
   `<chave>.xml` por nota, o conteúdo como está na XML_V2 (texto puro, como a fila de 03/11 achou). **Só se houver**;
   sem nenhum, o LEIA-ME diz.
2. **`itens-AAAA-MM.csv`**, de 10/2026 e de 11/2026: um item por linha, de toda nota de saída do mês na escrita fiscal
   (fora a cancelada, denegada e inutilizada): o dia, o modelo, a série, o número, a chave, o CFOP, o acumulador, o
   código do produto, a descrição, o NCM, o CEST (do cadastro `efprodutos`, se ele tiver), a situação tributária do
   ICMS ou o CSOSN do item (se a `efmvspro` tiver: `py -3 -m ponte dominio tabelas --procurar "efmvspro"`), a unidade, a
   quantidade, o valor unitário, o valor do item, a base e o valor do ICMS-ST do item (se houver) e o valor contábil.
3. **`produtos-2026.csv`**, de 01/2026 a 11/2026: uma linha por produto, CFOP, CSOSN (se houver) e mês: o mês, o
   código, a descrição, o NCM, o CEST, o CFOP, **ST** ("sim" quando os três últimos dígitos do CFOP são 401, 402, 403,
   404 ou 405), o CSOSN, quantas notas, a quantidade e o valor.
4. **`resumo-2026.csv`**: uma linha por produto, do maior valor no ano pro menor: o código, a descrição, o NCM, o CEST,
   o valor de 01 a 11/2026 com CFOP de ST e o valor sem, os meses em que saiu com ST, os meses em que saiu sem, e
   **"com e sem ST"** ("sim" quando, no ano, ele saiu das duas formas).
5. **`LEIA-ME.txt`**, pra Thalia: o que é cada arquivo e as colunas; de onde veio (a Domínio, lida em
   `dd/mm/aaaa hh:mm`); por mês de 01 a 11/2026, a parte com ST pelos itens (o valor com CFOP de ST sobre o total dos
   itens) ao lado da parte com ST da apuração do Simples (a `receita_st` sobre a `receita_simples`), pra ela ver se
   batem; e os cuidados: a descrição, o NCM e o CEST são os do **cadastro de produtos da empresa na Domínio** (nas
   entradas, em 03/11, 9% das descrições e 2% dos NCM já não eram os da nota: o XML é a nota como foi emitida); e o mês
   que ainda não tem as notas lançadas, se houver (menos da metade das notas da média do ano: diga isso).

## 4. Pra rodar de novo e em outra empresa
O script fica pronto pra isso, sem nada de empresa dentro dele:
- `py -3 ponte/rascunhos/saidas_cfop.py --achar` faz o item 1 e grava o `empresas.json`;
- `py -3 ponte/rascunhos/saidas_cfop.py --meses 2026-10,2026-11 --ano 2026` faz os itens 2 e 3 com as empresas do
  `empresas.json`;
- `--cnpj <CNPJ ou raiz>` no lugar do `empresas.json`, pra outra empresa (quem roda passa; o script não imprime nada
  dela, só a posição e as contagens).

Rodar de novo troca os arquivos da empresa. O mês que ainda não tinha as notas lançadas é só rodar de novo depois.

## 5. O DUVIDAS e o registro
Em `docs/FILA-CODE-2026-12-08-SAIDAS-CFOP-DUVIDAS.md`, sem nada de empresa:
1. **As tabelas e as colunas** usadas: o item da saída e como ele liga à nota; de onde sai o CFOP do item; se a
   situação tributária do ICMS e o CSOSN estão no item, e em que coluna; se o cadastro tem o CEST.
2. **O XML**: as contagens do item 2 (o catálogo guarda o XML das saídas ou não, de que meses, de que modelo) e o que o
   item 2.3 achou.
3. **Por empresa (1 e 2) e mês**: as notas na escrita fiscal, os itens, quantas com o XML no catálogo, e se a parte com
   ST pelos itens bate com a da apuração do Simples, até 1 ponto: **sim ou não**, sem o valor.
4. Quanto tempo cada parte levou.

## Registro
| Data | Item | O que foi feito |
|---|---|---|
| 08/12/2026 17h30 | Antes | O ramo saiu da `origin/main` (150fbcb); `py -3 tests/ponte.test.py`: "Tudo certo.". |
| 08/12/2026 17h37 | 1 | `--achar`: **2 empresas**, como a fila previa (a lista só no PC, no `empresas.json`), em 44 s. |
| 08/12/2026 19h48 | 2 | As contagens no DUVIDAS, seção 2: a Domínio guarda o XML das saídas por uns dois meses (no escritório, as de 06 a 09/2026 quase sem XML, as de 10/2026 em parte e as de 11 e 12/2026 inteiras). O item 2.3: os 8.279 XML com a raiz `nfeProc`, o modelo 55 ou 65 e a chave igual à da nota. Trazer o XML cru é lento (535 s num mês de uma empresa): vem compactado no servidor, 10 vezes mais rápido, e idêntico depois de descompactado. |
| 08/12/2026 19h48 | 3 | Os arquivos das duas, só no PC: os zips de 10 e 11/2026, os itens, o produtos e o resumo em CSV e o LEIA-ME. A parte com ST pelos itens bate com a da apuração, até 1 ponto, em 21 de 22 meses; o que não bate é o 04/2026 da empresa 2, lançado em poucos documentos (DUVIDAS, seção 3). |
| 08/12/2026 19h48 | 4 | O script roda pras empresas do `empresas.json` ou pelo `--cnpj`, sem nada de empresa dentro dele. A primeira rodada parou no `timeout` (o XML cru); a revisão independente achou 13 pontos, consertados, e os itens 2 e 3 rodaram de novo em 26 minutos. |
| 08/12/2026 19h49 | 5 | O DUVIDAS com as tabelas e as colunas, o XML, as contagens por empresa e mês (sim ou não, sem valor), as escolhas, a revisão e o tempo. |
