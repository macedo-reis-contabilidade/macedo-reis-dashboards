# Fila do Claude Code — 08/12/2026 (à noite) · a ponte 0.9.1 (as NFS-e tomadas: a fila que anda) · branch `fila-08-12-nfse-2`

> **Para o Code do PC do escritório.** **Leia este arquivo inteiro antes de começar.** Faça os itens **inteiros, sem
> parar pra perguntar**: nenhum item precisa do Samuel na frente do PC. Ao terminar: o **Registro de progresso** (fim
> deste arquivo) preenchido, commit e `git push origin fila-08-12-nfse-2`. **Nunca** push em `main` nem merge pra ela.
> Faça antes a fila `docs/FILA-CODE-2026-12-08-NFSE.md`, se ela ainda não foi feita.

## O que é
- A primeira rodada das NFS-e tomadas (a fila de 08/12, 19h52) parou na 8ª empresa: o ADN não respondeu em 5 empresas,
  3 delas seguidas, e a ponte parou de perguntar, como manda a regra. Ficaram 81 das 84 empresas pra tarefa das 7h.
- O risco: a ponte 0.9.0 pergunta sempre na mesma ordem. Se o ADN não atende **aquelas** empresas (e não foi só um
  momento ruim dele), a tarefa das 7h para no mesmo lugar, todo dia, e as outras nunca são lidas.
- **A ponte 0.9.1** (na `main`): a empresa que fica sem resposta vai pro **fim da fila** da rodada seguinte (a hora do
  último "fora" fica no `estado.json`, a mais antiga primeiro), e o aviso de cada uma diz **o porquê**, sem dado da
  empresa: o HTTP do ADN (`fora: HTTP 502`) ou, sem resposta, o tipo do erro da conexão
  (`fora: sem resposta: TimeoutError`). Nada mais mudou.
- Esta fila instala a 0.9.1 e roda o `nfse rodar` uma vez agora, de noite, pra ler o que o ADN deixar antes das 7h e
  saber por que ele não respondeu.

## Regras (as de sempre)
- **Não abra o `C:\ponte-dominio\config.ini`** (nem Read, `type`, `cat` ou `Get-Content`) nem os `.pfx`.
- **Não rode nada entre 6h50 e 7h20, nem entre 8h20 e 9h00**: são as duas tarefas do dia. A rodada pode levar perto de
  1 hora: comece o item 3 só se ela couber antes das 6h50. Se não couber, faça só os itens 1 e 2 e registre.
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
git checkout -b fila-08-12-nfse-2
py -3 tests/ponte-nfse.test.py
py -3 tests/ponte.test.py
py -3 tests/ponte-sedif.test.py
py -3 tests/ponte-pedidos.test.py
```
Os quatro têm de terminar em "Tudo certo.". Anote a `VERSAO` da ponte instalada (`C:\ponte-dominio\app\ponte\__init__.py`)
e a da `main` (`0.9.1`). Se um teste não terminar em "Tudo certo.", **pare aqui**: registro e push.

## 2. Instalar
Da pasta do repositório:
```
powershell -NoProfile -ExecutionPolicy Bypass -File ponte\instalar.ps1 -Hora 07:00
```
Anote a última linha. Confira que `C:\ponte-dominio\app\ponte\__init__.py` tem `VERSAO = '0.9.1'` e que as tarefas
seguem como antes (a "Ponte Domínio" todo dia às 07:00, a "Ponte Domínio (pedidos)" de 5 em 5 minutos, a "Ponte
Receita" de segunda a sexta às 08:30). O `C:\ponte-dominio\nfse\estado.json` fica como está (a 0.9.1 lê o da 0.9.0).

## 3. A rodada de agora
Só se couber antes das 6h50. Da pasta da ponte instalada:
```
cd C:\ponte-dominio\app
py -3 -m ponte nfse rodar
```
Anote o código de saída, a hora do começo e a do fim e, do log (`C:\ponte-dominio\logs\`), **só as linhas sem empresa**:
- `nfse: rodada 0.9.1, …` (os certificados que abriram);
- `nfse: N empresa(s) na lista; …`;
- a do total, `nfse: N empresa(s) consultada(s): … tomada(s) mandada(s) …`, **inteira**;
- a do sistema, `nfse: o sistema recebeu …`;
- se houver, `o ADN não respondeu em 3 empresas seguidas` ou `a API mandou esperar (429)` e quantas empresas ficaram
  pra próxima.

Das linhas por empresa (essas têm o id: não copie), anote só:
- **quantas** disseram `o ADN não respondeu`, **por motivo** (o que vem depois de `fora:`), por exemplo
  "3 × HTTP 502, 2 × sem resposta: TimeoutError" — o motivo não tem dado de empresa, a linha tem;
- o maior número de lotes de uma empresa e quantas deram erro na leitura (`a leitura deu erro`, com o tipo do erro).

Com o código 1 (o ADN ou o sistema fora), anote e pare: a tarefa das 7h continua de onde parou, começando pelas que
ainda não foram perguntadas. Com 2 (a configuração ou o sistema recusou), anote a linha do erro **sem** dado de cliente
e pare.

## 4. Registro
Preencha o registro abaixo, commit (`git add docs/FILA-CODE-2026-12-08-NFSE-2.md`) e push na branch.

## Registro de progresso
| Data | Item | O que foi feito |
|---|---|---|
| 09/12/2026 00h30 | 1 | O ramo saiu da `main` (b8a11f8). Os quatro testes (`ponte-nfse`, `ponte`, `ponte-sedif` e `ponte-pedidos`): "Tudo certo.". A `VERSAO` instalada era a `0.9.0`; a da `main`, `0.9.1`. |
| 09/12/2026 00h31 | 2 | `instalar.ps1 -Hora 07:00`, saída 0; a última linha: `  py -3 -m ponte rodar --sem-enviar` (a dica do fim). Conferido: `VERSAO = '0.9.1'` na ponte instalada e as tarefas como antes (a "Ponte Domínio" todo dia às 07:00, a "Ponte Domínio (pedidos)" de 5 em 5 minutos, a "Ponte Receita" de segunda a sexta às 08:30). O `nfse\estado.json` ficou como estava. |
| 09/12/2026 00h31 | 3 | `py -3 -m ponte nfse rodar`, da pasta instalada: **código de saída 1**, de 00:31:51 a 00:32:41. As linhas sem empresa: `nfse: rodada 0.9.1, 09/12/2026 — certificados: escritorio e procurador` · `nfse: 84 empresa(s) na lista; as tomadas da competência de 01/01/2026 em diante` · `[AVISO] nfse: o ADN não respondeu em 3 empresas seguidas — paro de perguntar; o resto vai na próxima rodada` · `nfse: pacote 1 de 1 (4 empresa(s), 14 nota(s)): foi (HTTP 200)` · `nfse: 4 empresa(s) consultada(s): 1 pela procuração do escritório, 3 pela do procurador, 0 sem a procuração da NFS-e, 0 com erro, 4 sem resposta do ADN; 14 tomada(s) mandada(s) (0 com retenção, 1 emitida(s) depois do mês da competência), 1 cancelamento(s); 15 chamada(s) ao ADN em 48 s; de fora: 22 tomada(s) de competência antes da janela, 11 outro(s) evento(s)` · `nfse: o sistema recebeu 14 nota(s): 14 nova(s) na base, 0 já estavam (0 com a competência ou a retenção nova), 1 cancelada(s); 4 cobertura(s) gravada(s)`. Ficaram pra próxima 80 das 84 empresas (as 4 sem resposta no fim da fila). **As sem resposta, por motivo: 4 × `sem resposta: RemoteDisconnected`** (o ADN fechou a conexão sem responder; nenhum HTTP de erro). Das linhas por empresa: o maior número de lotes de uma empresa, 1; leituras com erro, nenhuma. O aviso da biblioteca de certificados ao abrir o PKCS#12 (`falling back to parsing as BER`) apareceu de novo, uma vez, sem parar nada. Com o código 1 (o ADN fora), parei aqui, como a fila manda: a tarefa das 7h continua de onde parou. |
| 09/12/2026 00h33 | 4 | Este registro, o commit e o push na branch. |
