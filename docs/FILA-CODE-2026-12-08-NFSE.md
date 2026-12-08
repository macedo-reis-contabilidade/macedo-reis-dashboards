# Fila do Claude Code — 08/12/2026 · a ponte 0.9.0 (as NFS-e tomadas, do Ambiente Nacional) · branch `fila-08-12-nfse`

> **Para o Code do PC do escritório.** **Leia este arquivo inteiro antes de começar.** Faça os itens **inteiros, sem
> parar pra perguntar**: nenhum item precisa do Samuel na frente do PC. Ao terminar: o **Registro de progresso** (fim
> deste arquivo) preenchido, commit e `git push origin fila-08-12-nfse`. **Nunca** push em `main` nem merge pra ela.
> Se a fila de 08/12 das saídas por CFOP (`docs/FILA-CODE-2026-12-08-SAIDAS-CFOP.md`) ainda não foi feita, faça ela
> antes: as duas são independentes.

## O que é
- O pedido da Thalia (pelo Samuel, 08/12/2026, o "Vai" das 15h44): as notas de serviço que as empresas da carteira
  **tomaram**, por empresa e competência, com as retenções (o ISS, o IRRF, o INSS e o PIS, a Cofins e a CSLL).
- **A ponte 0.9.0** (na `main`) faz isso no fim da tarefa das 7h, depois das notas da SEDIF/DeSTDA: pede ao sistema a
  lista (as empresas de hoje da carteira, do Simples, do Presumido e do Real) e pergunta ao **Ambiente Nacional da
  NFS-e** (o ADN), empresa por empresa, com os certificados da `[integra]` do `config.ini` (os mesmos da ponte da
  Receita: o do escritório e o do procurador). **Não lê a Domínio.** O XML não sai do PC: vai a nota, o serviço, a
  competência e as retenções. O que já foi fica em `C:\ponte-dominio\nfse\estado.json` (o último NSU de cada empresa,
  o certificado, a hora e as chaves das tomadas — nada mais).
- **A regra do ADN**: sem documento novo, a mesma empresa só pode ser perguntada de novo **1 hora depois**. Por isso
  esta fila **não tem o `--sem-enviar`** antes: a primeira vez já é pra valer (o sistema confere cada pacote, e o lote
  da ponte se desfaz nas Notas fiscais, se precisar).
- O sistema já recebe (a função `ponte` e o banco, publicados hoje). Esta fila instala a 0.9.0 e roda a primeira vez.
- O código: `ponte/nfse.py` e `ponte/nfse_xml.py`; o LEIA-ME, a seção "As NFS-e tomadas, do Ambiente Nacional".

## Regras (as de sempre)
- **Não abra o `C:\ponte-dominio\config.ini`** (nem Read, `type`, `cat` ou `Get-Content`) nem os `.pfx`.
- **Não rode nada entre 6h50 e 7h20, nem entre 8h20 e 9h00**: são as duas tarefas do dia. A primeira vez pode levar
  perto de 1 hora (o ADN devolve tudo desde o começo, até 50 documentos por pergunta, uma por segundo): comece só se
  ela couber antes da próxima janela.
- **Não rode a ponte da Receita** (nem `receita rodar`, nem o `receita conferir`), nem o `py -3 -m ponte rodar`: os
  totais rodam sozinhos às 7h. Só os testes, o instalador e o `nfse rodar` do item 3.
- **Repositório público**: nada de nome de cliente, CNPJ, chave de nota, código de empresa, número de nota, prestador
  ou valor. No registro, **só os totais** (o log sai por empresa, pela posição e o começo do id: não copie essas
  linhas).
- **Não mexa no código.** Se um item falhar por causa do código, anote o erro (sem dado de cliente) e pare: o conserto
  é do Claude da sessão do Samuel.
- Commits em pt-BR.

## 1. Os testes
```
git fetch origin --prune
git checkout main
git pull
git checkout -b fila-08-12-nfse
py -3 tests/ponte-nfse.test.py
py -3 tests/ponte.test.py
py -3 tests/ponte-sedif.test.py
py -3 tests/ponte-pedidos.test.py
```
Os quatro têm de terminar em "Tudo certo.". Anote a `VERSAO` da ponte instalada (`C:\ponte-dominio\app\ponte\__init__.py`)
e a da `main` (`0.9.0`). Se um teste não terminar em "Tudo certo.", **pare aqui**: registro e push.

## 2. Instalar
Da pasta do repositório:
```
powershell -NoProfile -ExecutionPolicy Bypass -File ponte\instalar.ps1 -Hora 07:00
```
Anote a última linha. Confira que `C:\ponte-dominio\app\ponte\__init__.py` tem `VERSAO = '0.9.0'`, que
`C:\ponte-dominio\app\ponte\nfse.py` e `C:\ponte-dominio\app\ponte\nfse_xml.py` existem e que as tarefas seguem como
antes (a "Ponte Domínio" todo dia às 07:00, a "Ponte Domínio (pedidos)" de 5 em 5 minutos, a "Ponte Receita" de
segunda a sexta às 08:30).

## 3. A primeira vez
Da pasta da ponte instalada:
```
cd C:\ponte-dominio\app
py -3 -m ponte nfse rodar
```
Anote o código de saída, a hora do começo e a do fim e, do log (`C:\ponte-dominio\logs\`), **só as linhas sem empresa**:
- `nfse: rodada 0.9.0, …` (os certificados que abriram);
- `nfse: N empresa(s) na lista; …`;
- a do total, `nfse: N empresa(s) consultada(s): … tomada(s) mandada(s) …`, **inteira** (os certificados, as sem a
  procuração, as com erro, as tomadas, as com retenção, as emitidas depois do mês, os cancelamentos, as chamadas ao ADN,
  o tempo e o "de fora: …");
- a do sistema, `nfse: o sistema recebeu …`;
- se houver, `o ADN não respondeu em 3 empresas seguidas` ou `a API mandou esperar (429)` e quantas empresas ficaram
  pra próxima.

Das linhas por empresa (essas têm o id: não copie), anote só **o maior número de lotes de uma empresa** e quantas deram
erro na leitura (`a leitura deu erro`, com o tipo do erro).

O código de saída esperado é 0. Com 1 (o ADN ou o sistema fora), anote e pare: a tarefa das 7h lê o resto amanhã. Com
2 (a configuração ou o sistema recusou), anote a linha do erro **sem** dado de cliente e pare.

## 4. Registro
Preencha o registro abaixo, commit (`git add docs/FILA-CODE-2026-12-08-NFSE.md`) e push na branch.

## Registro de progresso
| Data | Item | O que foi feito |
|---|---|---|
| 08/12/2026 19h50 | 1 | O ramo saiu da `main` (31e0098). Os quatro testes (`ponte-nfse`, `ponte`, `ponte-sedif` e `ponte-pedidos`): "Tudo certo.". A `VERSAO` instalada era a `0.8.0`; a da `main`, `0.9.0`. |
| 08/12/2026 19h51 | 2 | `instalar.ps1 -Hora 07:00`, saída 0; a última linha: `  py -3 -m ponte rodar --sem-enviar` (a dica do fim). Conferido: `C:\ponte-dominio\app\ponte\__init__.py` com `VERSAO = '0.9.0'`, o `nfse.py` e o `nfse_xml.py` lá, e as tarefas como antes: a "Ponte Domínio" todo dia às 07:00, a "Ponte Domínio (pedidos)" de 5 em 5 minutos e a "Ponte Receita" de segunda a sexta às 08:30. |
| 08/12/2026 19h52 | 3 | `py -3 -m ponte nfse rodar`, da pasta instalada: **código de saída 1**, de 19:52:03 a 19:52:55. As linhas sem empresa: `nfse: rodada 0.9.0, 08/12/2026 — certificados: escritorio e procurador` · `nfse: 84 empresa(s) na lista; as tomadas da competência de 01/01/2026 em diante` · `[AVISO] nfse: o ADN não respondeu em 3 empresas seguidas — paro de perguntar; o resto vai na próxima rodada` · `nfse: 3 empresa(s) consultada(s): 1 pela procuração do escritório, 2 pela do procurador, 0 sem a procuração da NFS-e, 0 com erro, 5 sem resposta do ADN; 193 tomada(s) mandada(s) (20 com retenção, 35 emitida(s) depois do mês da competência), 6 cancelamento(s); 19 chamada(s) ao ADN em 50 s; de fora: 153 tomada(s) de competência antes da janela, 27 outro(s) evento(s)` · `nfse: o sistema recebeu 193 nota(s): 193 nova(s) na base, 0 já estavam (0 com a competência ou a retenção nova), 6 cancelada(s); 3 cobertura(s) gravada(s)`. Ficaram pra próxima 81 das 84 empresas (as 5 sem resposta do ADN entre elas). Das linhas por empresa: o maior número de lotes de uma empresa, 3; leituras com erro, nenhuma (as 5 linhas de aviso são "o ADN não respondeu", fora). Apareceu também, uma vez, o aviso da biblioteca de certificados ao abrir o PKCS#12 (`bundle could not be parsed as DER, falling back to parsing as BER`), que não parou nada. Com o código 1 (o ADN fora), parei aqui, como a fila manda: a tarefa das 7h lê o resto amanhã. |
| 08/12/2026 19h54 | 4 | Este registro, o commit e o push na branch. |
