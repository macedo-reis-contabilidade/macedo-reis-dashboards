# Fila do Claude Code — 30/11/2026 (noite) · a ponte 0.8.0 (o botão "Ler o Domínio agora") · branch `fila-30-11-pedidos`

> **Para o Code do PC do escritório.** **Leia este arquivo inteiro antes de começar.** Faça os itens **inteiros, sem
> parar pra perguntar**: nenhum item precisa do Samuel na frente do PC. Ao terminar: o **Registro de progresso** (fim
> deste arquivo) preenchido, commit e `git push origin fila-30-11-pedidos`. **Nunca** push em `main` nem merge pra ela.

## O que é
- Hoje de manhã, pra ler o Domínio de novo fora das 7h, foi uma fila (a `FILA-CODE-2026-11-30-DOMINIO-AGORA.md`). O
  Samuel deu o "Vai" pro jeito de vez: o botão **Ler o Domínio agora**, em Integrações › Domínio, deixa um pedido no
  sistema, e o PC do escritório lê.
- **A ponte 0.8.0** (na `main`) tem o comando novo `py -3 -m ponte dominio pedidos` (`ponte/pedidos.py`), e o
  `instalar.ps1` registra a tarefa nova **"Ponte Domínio (pedidos)"**, que roda esse comando **de 5 em 5 minutos, o dia
  todo**. Quase sempre não há pedido: uma pergunta ao sistema e **nenhuma linha no log**. Com um pedido, ele roda a mesma
  leitura das 7h (`rodar --meses 14`), fora das horas das outras tarefas (das 06h30 às 07h30 e das 08h05 às 09h00 ele
  nem pergunta) e com elas paradas (pergunta ao Agendador, pelo `Get-ScheduledTask`), e diz ao sistema como terminou.
- O sistema já recebe (a função `ponte` e o banco, publicados hoje). Esta fila só instala e confere que a tarefa nova
  roda. **O teste de ponta a ponta (um pedido de verdade, lido) é do Claude da sessão do Samuel, depois desta fila.**
- O LEIA-ME, a seção "A leitura pedida na tela (30/11/2026)".

## Regras (as de sempre)
- **Não abra o `C:\ponte-dominio\config.ini`** (nem Read, `type`, `cat` ou `Get-Content`).
- **Não rode nada entre 6h50 e 7h20, nem entre 8h20 e 9h00**: são as duas tarefas do dia.
- **Não rode a ponte da Receita** (nem `receita rodar`, nem `receita conferir`), nem o `py -3 -m ponte rodar`. Só os
  testes, o instalador e o `dominio pedidos` do item 4.
- **Repositório público**: nada de nome de cliente, CNPJ, código de empresa, host ou valor. No registro, só os totais e
  as horas.
- **Não mexa no código.** Se um item falhar por causa do código ou do instalador, anote o erro (sem dado de cliente) e
  pare: o conserto é do Claude da sessão do Samuel.
- Commits em pt-BR.

## 1. Os testes
```
git fetch origin --prune
git checkout main
git pull
git checkout -b fila-30-11-pedidos
py -3 tests/ponte-pedidos.test.py
py -3 tests/ponte.test.py
py -3 tests/ponte-entradas.test.py
py -3 tests/ponte-sedif.test.py
py -3 tests/ponte-notas.test.py
```
Os cinco têm de terminar em "Tudo certo.". Anote a `VERSAO` instalada (`C:\ponte-dominio\app\ponte\__init__.py`:
`0.7.0`) e a da `main` (`0.8.0`). Se um teste não terminar em "Tudo certo.", **pare aqui**: registro e push.

## 2. O Agendador responde ao Python
Da pasta do repositório:
```
py -3 -c "from ponte import pedidos; print(pedidos.tarefas_rodando())"
```
Fora das horas das tarefas do dia, tem de dizer `0` (nenhuma rodando). `None` quer dizer que o PowerShell não respondeu:
anote (o pedido ainda funciona, só pelas horas) e siga.

## 3. Instalar
Da pasta do repositório:
```
powershell -NoProfile -ExecutionPolicy Bypass -File ponte\instalar.ps1 -Hora 07:00
```
Anote as duas linhas "Tarefa '…' registrada". Confira:
- `C:\ponte-dominio\app\ponte\__init__.py` com `VERSAO = '0.8.0'` e `C:\ponte-dominio\app\ponte\pedidos.py` existindo;
- as três tarefas:
  ```
  Get-ScheduledTask -TaskName 'Ponte*' | Select-Object TaskName, State
  $t = Get-ScheduledTask -TaskName 'Ponte Domínio (pedidos)'
  $t.Actions | Select-Object Execute, Arguments, WorkingDirectory
  $t.Triggers | ForEach-Object { $_.Repetition } | Select-Object Interval, Duration
  $t.Settings | Select-Object MultipleInstances, ExecutionTimeLimit
  ```
  A nova com `-3 -m ponte dominio pedidos` em `C:\ponte-dominio\app`, o intervalo `PT5M`, `IgnoreNew` e `PT1H`; a
  "Ponte Domínio" (todo dia às 07:00) e a "Ponte Receita" (de segunda a sexta às 08:30) como antes.

Se o instalador der erro, anote a mensagem inteira (não tem dado de cliente) e **pare aqui**.

## 4. Uma vez à mão, e a tarefa sozinha
Conte as linhas do log de hoje, rode o comando uma vez da pasta instalada e conte de novo:
```
$log = "C:\ponte-dominio\logs\$(Get-Date -Format yyyy-MM-dd).log"
$antes = if (Test-Path $log) { (Get-Content $log).Count } else { 0 }
cd C:\ponte-dominio\app
py -3 -m ponte dominio pedidos
$LASTEXITCODE
$depois = if (Test-Path $log) { (Get-Content $log).Count } else { 0 }
"$antes -> $depois"
```
Sem pedido (o normal agora): código **0** e o log com o mesmo número de linhas. Se a saída disser "leio o Domínio
agora", é um pedido de verdade de alguém da equipe: **deixe terminar** (uns 15 minutos), anote o código e, do log, só
as linhas que começam com `pedidos:` e as de total (sem código de empresa).

Depois, espere uns 10 minutos (a tarefa roda sozinha de 5 em 5) e confira:
```
Get-ScheduledTaskInfo -TaskName 'Ponte Domínio (pedidos)' | Select-Object LastRunTime, LastTaskResult, NextRunTime
```
`LastRunTime` depois da instalação e `LastTaskResult` **0**.

## 5. Fim
Commit deste arquivo (o registro preenchido) e `git push origin fila-30-11-pedidos`.

## Registro de progresso
| Data | Item | O que aconteceu |
|---|---|---|
| 30/11/2026 | 1 | Feito às 22h38, pelo plantão de hora em hora (a fila chegou à `main` às 22h28): `git fetch --prune`, `main` atualizada (em `4229256`), a branch `fila-30-11-pedidos`. Os cinco testes terminaram em **"Tudo certo."**, todos com o código 0: `ponte-pedidos` (22 s), `ponte` (62 s), `ponte-entradas` (5 s), `ponte-sedif` (7 s) e `ponte-notas` (16 s). A `VERSAO` instalada era a **0.7.0**; a da `main`, a **0.8.0**. |
| 30/11/2026 | 2 | Às 22h40, `pedidos.tarefas_rodando()` respondeu **`0`**, sem nenhuma tarefa rodando: o Agendador responde ao Python. As duas tarefas estavam em `Ready`. |
| 30/11/2026 | 3 | O instalador rodou às 22h40 com o código 0. As duas linhas: "Tarefa 'Ponte Domínio' registrada: todo dia às 07:00 (os últimos 14 meses), como <o usuário do PC> (sem guardar senha)." e "Tarefa 'Ponte Domínio (pedidos)' registrada: de 5 em 5 minutos (o botão "Ler o Domínio agora" da tela), como <o usuário do PC>." O nome do PC e o do usuário ficaram fora do registro. A conferência: `C:\ponte-dominio\app\ponte\__init__.py` com `VERSAO = '0.8.0'`, e o `pedidos.py` existe lá. As três tarefas estão em `Ready`. A nova roda `py.exe` com `-3 -m ponte dominio pedidos` em `C:\ponte-dominio\app`, pelo gatilho diário a partir das 00:00 com a repetição `PT5M` por `P1D` (o dia todo, todo dia), `IgnoreNew` e `PT1H`. A "Ponte Domínio" segue todo dia às 07:00 (`-3 -m ponte rodar --meses 14`), e a "Ponte Receita" de segunda a sexta às 08:30 (`DaysOfWeek` 62, `-3 -m ponte receita rodar`). |
| 30/11/2026 | 4 | **À mão**, às 22h41, de `C:\ponte-dominio\app`: `py -3 -m ponte dominio pedidos`, por um script de fora do repositório que só mostraria as linhas gerais se houvesse um pedido. Não havia pedido: o código foi **0**, em 1 s, sem nenhuma saída, e o log de hoje ficou com o mesmo número de linhas (**354 → 354**). **A tarefa sozinha**: às 22h51, `Get-ScheduledTaskInfo` mostrou `LastRunTime` **30/11/2026 22:50:50** (depois da instalação, às 22h40), `LastTaskResult` **0**, `NextRunTime` 22:55:55 e `NumberOfMissedRuns` 0. O log seguiu com 354 linhas: sem pedido, nenhuma linha. Não deu pra ver no histórico do Agendador se a rodada das 22:45 também foi: neste PC ele está desligado (`Microsoft-Windows-TaskScheduler/Operational`, `IsEnabled` falso). A informação da tarefa só guarda a última rodada. |
| 30/11/2026 | 5 | Feito: o commit deste arquivo e `git push origin fila-30-11-pedidos`. O teste de ponta a ponta, com um pedido de verdade lido, fica com o Claude da sessão do Samuel. |
| 30/11/2026 | Ponta a ponta | Conferido pelo Claude da sessão do Samuel: um pedido de teste às 23h21, pela mesma função que o botão chama (como `claude@macedoereis.com.br`, pra não ser confundido com alguém da equipe). O PC pegou às 23h24 (3 min 25 s depois), a leitura dos 14 meses mandou os totais às 23h37 (474 empresas, 3.404 linhas, nada faltou, a ponte 0.8.0) e o fim chegou às 23h41, com o código 0 e a rodada ligada ao pedido: 20 minutos do pedido ao fim. |
