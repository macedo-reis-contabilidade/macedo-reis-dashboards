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
