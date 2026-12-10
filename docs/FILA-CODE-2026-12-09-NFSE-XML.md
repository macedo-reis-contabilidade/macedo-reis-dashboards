# Fila do Claude Code — 09/12/2026 · a ponte 0.10.0 (as NFS-e: o XML no Drive e as prestadas) · branch `fila-09-12-nfse-xml`

> **Para o Code do PC do escritório.** **Leia este arquivo inteiro antes de começar.** Faça os itens **inteiros, sem
> parar pra perguntar**: nenhum item precisa do Samuel na frente do PC. Ao terminar: o **Registro de progresso** (fim
> deste arquivo) preenchido, commit e `git push origin fila-09-12-nfse-xml`. **Nunca** push em `main` nem merge pra ela.
> As filas de 08/12 das NFS-e (`FILA-CODE-2026-12-08-NFSE.md` e `-NFSE-2.md`) já foram feitas.

## O que é
- A Thalia perguntou onde fica o XML das NFS-e tomadas, e o Samuel decidiu: "arquivar no drive dentro do setor fiscal e
  apenas dar o caminho no sistema". E pediu a tela das NFS-e **prestadas**, no mesmo padrão das tomadas.
- **A ponte 0.10.0** (na `main`):
  - manda também as NFS-e que a empresa **emitiu** (as prestadas): elas já vêm no mesmo lote do ADN, e a 0.9 as deixava
    de fora;
  - guarda o XML de cada nota que o sistema recebeu em `C:\ponte-dominio\nfse\xml\` e, no fim da rodada, manda pro
    sistema, que põe cada um na pasta da empresa no Drive (FISCAL › NFS-E TOMADAS ou NFS-E PRESTADAS › o mês da
    emissão); o que o sistema confirmou sai do PC;
  - lê cada empresa de novo desde o NSU 0, **uma vez** (o `estado.json` ganha a marca `xml`), pra arquivar o XML das
    tomadas que já tinham ido e mandar as prestadas de 2026;
  - roda **uma rodada das NFS-e por vez**: a de mão, a das 7h e a de um pedido de leitura do Domínio não rodam juntas
    (a trava `C:\ponte-dominio\nfse\rodando.trava`; a que chega com outra rodando diz no log e não roda).
- A primeira rodada da 0.10.0 é **grande** (tudo de 2026 de novo, mais as prestadas, e o XML de cada nota pro Drive):
  por isso ela roda agora, fora da hora das tarefas, e não às 7h. Cada rodada manda até 600 pedidos de XML (uns 15 mil
  arquivos); o que não couber vai na seguinte.
- O sistema já está pronto: a função `ponte` publicada e a função do banco das prestadas criada.

## Regras (as de sempre)
- **Não abra o `C:\ponte-dominio\config.ini`** (nem Read, `type`, `cat` ou `Get-Content`) nem os `.pfx`.
- **Não rode nada entre 6h50 e 7h20, nem entre 8h20 e 9h00**: são as duas tarefas do dia. A rodada do item 3 pode
  levar **algumas horas**: comece o item 3 só **até as 0h**. Depois disso, faça só os itens 1 e 2 e registre: a tarefa
  das 7h faz a releitura sozinha.
- **Não rode a ponte da Receita** (nem `receita rodar`, nem o `receita conferir`), nem o `py -3 -m ponte rodar`: os
  totais rodam sozinhos às 7h. Só os testes, o instalador e os comandos `nfse` dos itens 3 e 4.
- **Repositório público**: nada de nome de cliente, CNPJ, chave de nota, código de empresa, número de nota, prestador,
  tomador ou valor. No registro, **só os totais** (o log sai por empresa, pela posição e o começo do id: não copie essas
  linhas).
- **Não mexa no código.** Se um item falhar por causa do código, anote o erro (sem dado de cliente) e pare: o conserto
  é do Claude da sessão do Samuel.
- Commits em pt-BR.

## 1. Os testes
```
git fetch origin --prune
git checkout main
git pull
git checkout -b fila-09-12-nfse-xml
py -3 tests/ponte-nfse.test.py
py -3 tests/ponte.test.py
py -3 tests/ponte-sedif.test.py
py -3 tests/ponte-pedidos.test.py
```
Os quatro têm de terminar em "Tudo certo.". Anote a `VERSAO` da ponte instalada (`C:\ponte-dominio\app\ponte\__init__.py`)
e a da `main` (`0.10.0`). Se um teste não terminar em "Tudo certo.", **pare aqui**: registro e push.

## 2. Instalar
Da pasta do repositório:
```
powershell -NoProfile -ExecutionPolicy Bypass -File ponte\instalar.ps1 -Hora 07:00
```
Anote a última linha. Confira que `C:\ponte-dominio\app\ponte\__init__.py` tem `VERSAO = '0.10.0'`, que existe
`C:\ponte-dominio\app\ponte\nfse_drive.py` e que as tarefas seguem como antes (a "Ponte Domínio" todo dia às 07:00, a
"Ponte Domínio (pedidos)" de 5 em 5 minutos, a "Ponte Receita" de segunda a sexta às 08:30). Não mexa no
`C:\ponte-dominio\nfse\estado.json`: a 0.10.0 o lê e recomeça do NSU 0 sozinha.

## 3. A primeira rodada da 0.10.0
Só até as 0h (veja as regras). Da pasta da ponte instalada:
```
cd C:\ponte-dominio\app
py -3 -m ponte nfse rodar
```
Anote o código de saída, a hora do começo e a do fim e, do log (`C:\ponte-dominio\logs\`), **só as linhas sem empresa**:
- `nfse: rodada 0.10.0, …` (os certificados que abriram);
- `nfse: a ponte agora guarda o XML de cada nota no Drive da empresa e manda as prestadas: lê de novo desde o começo…`;
- `nfse: N empresa(s) na lista; …`;
- quantos pacotes foram (o `de N` da linha `nfse: pacote …`) e, se algum não foi, a linha dele **sem** dado de cliente;
- a do total, `nfse: N empresa(s) consultada(s): …`, **inteira**;
- a do sistema, `nfse: o sistema recebeu …`, **inteira**;
- a dos XML, `nfse: XML — …`, **inteira**;
- se houver: `o ADN não respondeu em 3 empresas seguidas`, `a API mandou esperar (429)`, `outra rodada das NFS-e está
  rodando neste PC` e `XML esperavam o Drive há mais de 60 dias`.

Das linhas por empresa (essas têm o id: não copie), anote só:
- **quantas** disseram `o ADN não respondeu`, **por motivo** (o que vem depois de `fora:`), como na fila de 08/12;
- quantas linhas `nfse: XML [...]` disseram `não foi` ou `o sistema recusou`, com o motivo **sem** números.

Com o código 1 por causa do ADN ou do sistema fora, anote e siga pro item 4 só se a linha dos XML disser que algum
espera no PC. Com 2 (a configuração ou o sistema recusou), anote a linha do erro **sem** dado de cliente e pare.

## 4. O resto dos XML
Se a linha `nfse: XML — …` do item 3 disser que **mais de 0 esperam no PC**, que nenhuma linha `nfse: XML […]` disse
`não foi` (o sistema ou o Drive fora) e ainda for antes das 0h, mande o resto, **sem** perguntar ao ADN:
```
py -3 -m ponte nfse xml
```
Anote, de cada vez, o código de saída, o começo e o fim e a linha `nfse: XML — …` inteira. Repita enquanto ela disser
que ainda esperam no PC, até **3 vezes** e só até as 0h. O que sobrar vai sozinho com a tarefa das 7h.

## 5. Registro
Preencha o registro abaixo, commit (`git add docs/FILA-CODE-2026-12-09-NFSE-XML.md`) e push na branch.

## Registro de progresso
| Data | Item | O que foi feito |
|---|---|---|
| 09/12/2026 16h31 | 1 | O ramo saiu da `main` (faa8eb4). Os quatro testes (`ponte-nfse`, `ponte`, `ponte-sedif` e `ponte-pedidos`): "Tudo certo.". A `VERSAO` instalada era a `0.9.1`; a da `main`, `0.10.0`. |
| 09/12/2026 16h32 | 2 | `instalar.ps1 -Hora 07:00`, saída 0; a última linha: `  py -3 -m ponte rodar --sem-enviar` (a dica do fim). Conferido: `VERSAO = '0.10.0'` na ponte instalada, o `ponte\nfse_drive.py` lá, e as tarefas como antes (a "Ponte Domínio" todo dia às 07:00, a "Ponte Domínio (pedidos)" de 5 em 5 minutos, a "Ponte Receita" de segunda a sexta às 08:30). O `nfse\estado.json` ficou como estava. |
| 09/12/2026 16h33 | 3 | `py -3 -m ponte nfse rodar`, da pasta instalada: **código de saída 1** (o ADN), de 16:33:07 a 19:31:18. As linhas sem empresa: `nfse: rodada 0.10.0, 09/12/2026 — certificados: escritorio e procurador` · `nfse: a ponte agora guarda o XML de cada nota no Drive da empresa e manda as prestadas: lê de novo desde o começo, uma vez, pra arquivar também as que já tinham ido` · `nfse: 84 empresa(s) na lista; as tomadas e as prestadas da competência de 01/01/2026 em diante` · `[AVISO] nfse: o ADN não respondeu em 3 empresas seguidas — paro de perguntar; o resto vai na próxima rodada` · **18 pacotes** (`de 18`), todos `foi (HTTP 200)` · `nfse: 44 empresa(s) consultada(s): 7 pela procuração do escritório, 34 pela do procurador, 3 sem a procuração da NFS-e, 0 com erro, 4 sem resposta do ADN; 2714 tomada(s) mandada(s) (149 com retenção, 304 emitida(s) depois do mês da competência), 60 cancelamento(s); 1479 prestada(s) mandada(s), 104 cancelamento(s) delas; 314 chamada(s) ao ADN em 533 s; de fora: 6605 nota(s) de competência antes da janela, 3 nota(s) em que a empresa não é a tomadora nem a prestadora, 2754 outro(s) evento(s), 3 ilegível(is)` · `nfse: o sistema recebeu 2714 tomada(s): 55 nova(s) na base, 2659 já estavam (0 com a competência ou a retenção nova), 1 cancelada(s); 44 cobertura(s) gravada(s); e 1479 prestada(s): 1479 nova(s) na base, 0 já estavam (0 com a competência ou a retenção nova), 104 cancelada(s)` · `nfse: XML — 4193 no Drive (41 empresa(s)), 0 esperando no PC`. Não apareceram `a API mandou esperar (429)`, `outra rodada das NFS-e está rodando neste PC` nem `XML esperavam o Drive há mais de 60 dias`. Das linhas por empresa: **4 × `sem resposta: RemoteDisconnected`** no `o ADN não respondeu` (o mesmo motivo da noite de 08/12; nenhum HTTP de erro); nenhuma linha `nfse: XML [...]` disse `não foi` nem `o sistema recusou`. Ficaram 40 das 84 empresas pra tarefa das 7h (as 4 sem resposta no fim da fila). O tempo: a leitura no ADN e os pacotes, das 16:33 às 16:42; os XML pro Drive, das 16:42 às 19:31 (uns 2 h 49 min pros 4193). O aviso da biblioteca de certificados ao abrir o PKCS#12 (`falling back to parsing as BER`) apareceu de novo, uma vez, sem parar nada. |
| 09/12/2026 19h31 | 4 | Não precisou: a linha dos XML do item 3 diz `0 esperando no PC`. O `nfse xml` não rodou. |
| 09/12/2026 19h32 | 5 | Este registro, o commit e o push na branch. |
| 09/12/2026 19h40 | Conferência | Pelo Claude da sessão do Samuel: o registro revisado e publicado na `main`. Só contagens: nenhuma empresa, CNPJ, chave, número de nota, prestador, tomador ou valor. No banco, depois da rodada: 6.104 NFS-e (4.522 tomadas e 1.582 prestadas — as 1.479 desta rodada e as 103 importadas à mão antes), 4.193 com o XML no Drive, de 41 empresas. As 40 empresas que faltam (as 4 sem resposta do ADN, no fim da fila) vão na tarefa das 7h de 10/12, com os XML delas. |
| 10/12/2026 09h35 | Conferência (sessão do Samuel) | A leitura das 7h de 10/12, pelo banco e pelos logs da função `ponte`: a rodada do Domínio normal (474 empresas, nada faltou), 7 pacotes das NFS-e e os XML das 07h25 às 08h38, todas as chamadas com HTTP 200 (nenhum Drive fora, nenhuma recusa). Leu 74 das 84 empresas: 5 tomadas e 210 prestadas novas. Na base: 4.527 tomadas (81 empresas) e 1.792 prestadas (31), com 5.825 XML no Drive e as canceladas na pasta CANCELADAS. Ficaram 10 empresas, lidas pela última vez pela 0.9.1 em 09/12: as 388 tomadas delas ainda sem o XML, pra leitura de 11/12. A Receita das 8h30 rodou normal junto. Só contagens. |
