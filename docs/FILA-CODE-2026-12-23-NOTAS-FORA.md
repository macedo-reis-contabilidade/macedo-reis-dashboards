# Fila do Claude Code — 23/12/2026 · as notas de venda que estão no catálogo e não foram lançadas · branch `fila-23-12-notas-fora`

> **Para o Code do PC do escritório.** Vem **depois** da fila do PIS/Cofins (`FILA-CODE-2026-12-23-PIS-COFINS.md`). Pode
> começar assim que ela terminar (as horas a evitar, nas regras). Faça os itens **inteiros, sem parar pra perguntar**:
> nenhum precisa do Samuel na frente do PC. Na dúvida, a opção que **muda menos**, anotada no registro. Ao terminar: o
> **Registro de progresso** preenchido (no fim), commit e `git push origin fila-23-12-notas-fora`. **Nunca** push em
> `main` nem merge pra ela.
> **Esta fila só lê o Domínio**: não muda a ponte, não grava nada no Domínio nem no sistema e não importa nada.

## O que é
A fila da numeração (`FILA-CODE-2026-12-23-NUMERACAO.md`, muito boa) achou 96 números que faltam em 10 e 11/2026 e estão no
catálogo da Domínio Atendimento **com o XML**: a nota de venda existe, o XML já está no PC e ela não foi lançada. O furo só
enxerga o que falta **no meio** da sequência. Esta compara o catálogo com a escrita **nota a nota, pela chave**: pega também
o que falta depois do último número e a série inteira que não entrou. Se a nota é venda, falta receita na apuração do mês.

## Regras
- As da fila da numeração: nenhuma empresa com nome, código ou CNPJ no repositório, no registro, no commit ou na conversa;
  nada de número de nota, chave, produto ou valor em reais fora do PC. A empresa é a **posição** na mesma lista (as 68, na
  ordem do código). No registro, só contagens, percentuais (uma casa) e meses.
- Tudo o que é das empresas fica **só em `C:\ponte-dominio\fiscal\numeracao\`**.
- Não abra o `C:\ponte-dominio\config.ini` nem os `.pfx`.
- Não rode nada entre 6h50 e 7h20, nem entre 8h20 e 9h00 (as tarefas da ponte).
- Código: só `ponte/rascunhos/notas_fora.py`, as consultas `ponte/rascunhos/notas_fora_*.sql` e este documento. Reaproveite o
  `numeracao.py` (a lista, a chave, o catálogo, o `lancadas_em_outro_codigo`) e, pra ler o XML, o `ponte/nfe.py` e a consulta
  `ponte/consultas/notas_xml.sql`, sem mexer neles.
- Commits em pt-BR.

## 1. Quais são
De cada empresa, das NF-e (55) e NFC-e (65) **emitidas por ela** (o CNPJ da chave) em 10 e 11/2026 que estão no catálogo como
saída (o TIPO 2):
1. tire a que tem o cancelamento (o TIPO 3 ou a marca de cancelada) e a que já está lançada, pela chave, na `efsaidas` ou na
   `efentradas`, em **qualquer código** do Domínio com o mesmo documento ou a mesma raiz;
2. da que sobra com o XML, leia no PC: autorizada (o protocolo 100 ou 150), a finalidade, a natureza da operação e o CFOP dos
   itens, e separe **venda** (o CFOP que o `ponte/consultas/saidas_cfop.sql` conta como venda de produção, revenda ou
   combustível) de **outra saída** (remessa, transferência, devolução, bonificação, conserto…);
3. a que sobra sem o XML: só conte.
De 01 a 22/12/2026, a mesma conta **à parte**: dezembro ainda está sendo lançado, e serve só pra saber o que já está no catálogo.

## 2. Quanto pesa
De cada empresa e mês de 10 e 11/2026: a soma das **vendas** fora da escrita ÷ a receita de mercadorias do mês (o
`ponte/consultas/faturamento.sql`), em %. O mês da empresa lançado em resumo (o item 2.4 da numeração) fica de fora, dito.

## 3. No PC, em `C:\ponte-dominio\fiscal\numeracao\`
- `fora-da-escrita.html`: uma linha por empresa e mês, da que pesa mais pra que pesa menos: o nome, o mês, quantas vendas e a
  soma, quantas são outra saída, e o que fazer (**importar os XML do catálogo pra escrita e conferir a apuração do mês**; no
  Simples, o PGDAS do mês já foi transmitido). Em cima, em palavras simples, o que é a lista.
- `<código da empresa>-fora-da-escrita.csv`: o modelo, a série, o número, a chave (as três como texto, `="…"`), a emissão, o
  valor, a natureza da operação, o CFOP e se é venda ou outra saída.

## 4. O que vai pro registro
1. O total de 10 e 11/2026: quantas notas estão no catálogo e fora da escrita, quantas são venda, quantas outra saída, quantas
   não autorizadas e quantas sem o XML; e, à parte, as de dezembro.
2. Uma tabela só das empresas com **venda** fora da escrita: a posição, o mês, quantas e o % da receita de mercadorias do mês.
3. Quantas das 96 da fila da numeração são venda.
4. O porquê, se der pra ver (a importação parou num dia, só um modelo, só uma série).
5. O tempo da leitura e qualquer coisa que mude a conta.

## 5. Antes e depois
```
git fetch origin --prune
git checkout -b fila-23-12-notas-fora origin/main
py -3 tests/ponte.test.py
```
O teste tem de terminar em "Tudo certo.". No fim, `py -3 tests/ponte.test.py` de novo, o registro, o commit e o push.

## Registro de progresso

| Data | Item | O que aconteceu |
|---|---|---|
| | | |
