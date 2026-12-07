# Fila do Claude Code — 07/12/2026 · o Domínio sem leitura desde 03/12 · branch `fila-07-12-dominio-parou`

> **Para o Code do PC do escritório.** **Leia este arquivo inteiro antes de começar.** É **pra já**, e o Samuel está
> no escritório, na frente do PC, nesta manhã. Faça os itens **inteiros, sem parar pra perguntar**. Ao terminar: o
> **Registro de progresso** (fim deste arquivo) preenchido, commit e `git push origin fila-07-12-dominio-parou`.
> **Nunca** push em `main` nem merge pra ela.

## O que é
- A leitura do Domínio das 7h chegou ao sistema pela última vez em **03/12, às 7h12** (474 empresas). As de 04, 05, 06
  e 07/12 não chegaram. A da Receita chegou em 04/12, às 8h29; a de hoje, das 8h30, não tinha chegado às 9h.
- O que o sistema viu pelas perguntas da tarefa "Ponte Domínio (pedidos)", que pergunta ao sistema de 5 em 5 minutos
  (fora das 6h30 às 7h30 e das 8h05 às 9h):
  - 03/12: as perguntas seguiram até as 22h19; depois, nada até 04/12, às 7h54. O PC ficou desligado, dormindo ou sem
    internet a noite toda e voltou perto das 7h50. A tarefa das 7h tem o "executar assim que possível depois de uma
    execução perdida" e devia ter rodado quando o PC voltou, mas nenhuma leitura chegou;
  - 04/12: a Receita foi às 8h29, e as perguntas seguiram até as 16h35. Depois, nada no fim de semana inteiro;
  - 07/12: a primeira pergunta às 8h52.
- O que só o PC diz: por que a leitura de 04/12 não foi (a tarefa nem rodou, rodou e não conectou no Domínio, ou
  travou), quando o PC desligou e ligou, e se as tarefas estão de pé hoje.
- Esta fila descobre isso, lê o Domínio de novo e anota. O conserto, se for preciso, é do Claude da sessão do Samuel.

## Regras (as de sempre)
- **Não abra o `C:\ponte-dominio\config.ini`** (nem Read, `type`, `cat` ou `Get-Content`), nem os `.pfx`.
- **Não rode a ponte da Receita** (nem `receita rodar`, nem `receita conferir`) e não dispare a tarefa "Ponte Receita".
- **Cada teste da conexão com o Domínio é uma tentativa de login** (o `conferir`, o `dominio conexao`, o `rodar`): um
  por vez, nunca seguidos. Com o usuário ou a senha recusados (-103, "Invalid user ID or password"), **pare**: não
  teste de novo, porque o usuário bloqueado responde com o mesmo erro, até com a senha certa.
- **Repositório público**: nada de nome de cliente, CNPJ, código de empresa, IP, host, porta, nome do servidor ou do
  banco, usuário do Domínio ou do Windows e valor. No registro, só as horas, os códigos de saída, os totais e as
  mensagens de erro sem esses dados. O log sai por empresa, pelo código: não copie essas linhas.
- **Não mexa no código da ponte, nas tarefas do Agendador nem no plano de energia.** Só leia e rode o que esta fila
  manda. Se for o código, anote e pare: o conserto é do Claude da sessão do Samuel.
- Commits em pt-BR.

## 1. A branch
```
git fetch origin --prune
git checkout main
git pull
git checkout -b fila-07-12-dominio-parou
```

## 2. O que o Windows diz (só leitura)
```
Get-ScheduledTask -TaskName 'Ponte*' | Select-Object TaskName, State
Get-ScheduledTask -TaskName 'Ponte*' | Get-ScheduledTaskInfo | Select-Object TaskName, LastRunTime, LastTaskResult, NextRunTime, NumberOfMissedRuns
(Get-CimInstance Win32_OperatingSystem).LastBootUpTime
Get-WinEvent -FilterHashtable @{LogName='System'; Id=1074,6005,6006,6008,42,107; StartTime=(Get-Date '2026-12-03')} | Sort-Object TimeCreated | Select-Object TimeCreated, Id, ProviderName
```
Os eventos: 6005 e 6006, o Windows ligou e desligou; 6008, desligou sem avisar (queda de luz, botão); 1074, alguém ou
algum programa pediu o desligamento ou o reinício; 42 e 107, dormiu e acordou. Anote a hora e o tipo de cada um desde
03/12 e, no 1074, só se foi pelo menu Iniciar, por atualização do Windows ou por outro programa (sem o nome do usuário).

## 3. O que o log da ponte diz (só leitura)
Os logs de `C:\ponte-dominio\logs\`, de `2026-12-03.log` a `2026-12-07.log` (os que existirem). De cada rodada do
Domínio desde 04/12 (o `rodar`, da tarefa das 7h), as **linhas gerais**: a hora do começo, a conexão com o Domínio
(abriu, ou o erro), se o pacote foi e o HTTP, o código de saída e, se houver, o `Traceback` e a última linha do erro.
**Sem as linhas por empresa.** E o `C:\ponte-dominio\pendentes\`: quantos arquivos e de que dias, sem abrir.

## 4. A leitura de hoje
Confira de novo o estado das tarefas (o primeiro comando do item 2):
- **"Ponte Domínio" em `Running`** (a tarefa das 7h rodando atrasada, desde que o PC ligou hoje): **não rode nada**.
  Confira a cada minuto até ela voltar a `Ready`, anote o `LastTaskResult` e as linhas gerais do log dela e vá pro
  item 5.
- **"Ponte Receita" em `Running`**: espere ela voltar a `Ready` antes de seguir.
- **As duas em `Ready`, e nenhuma rodada do Domínio de hoje que terminou com o código 0 no log**: rode **uma vez**, da
  pasta da ponte instalada, o comando da tarefa das 7h (uns 13 minutos até os totais e mais uns minutos nas etapas do
  fim):
```
cd C:\ponte-dominio\app
py -3 -m ponte rodar --meses 14
```
Anote a hora do começo, a do fim e o código de saída e, do log, **só os totais**: quantas empresas, quantas linhas, se
o pacote foi (HTTP 200) e o que faltou; das etapas do fim (as notas, as datas de entrada e as notas da SEDIF/DeSTDA),
só se cada uma terminou sem erro. Os pendentes, se houver, a própria rodada manda antes. Se o código não for 0, ou a
conexão com o Domínio não abrir, anote a mensagem (sem os dados das regras) e **não repita**: vá pro item 5.

## 5. Se a conexão com o Domínio não abriu
- **"Invalid user ID or password" (-103):** pare aqui. Anote e não teste de novo: o Claude da sessão do Samuel decide
  com ele (o usuário pode estar bloqueado, ou a senha pode ter mudado no Domínio).
- **O servidor não respondeu ou recusou a conexão** (o tempo esgotado, "server not found", "connection refused"): a
  Domínio só aceita o IP fixo do escritório, e a internet pode ter voltado com outro. Rode **uma vez**
  `py -3 -m ponte conferir`, da mesma pasta, e anote o que ele diz da conexão e do IP: só se o IP é o esperado ou não,
  **sem escrever o IP**.
- **Outro erro:** anote a mensagem, sem os dados das regras, e pare.

## 6. O PC ligado
As tarefas precisam do PC ligado dia e noite (a do Domínio às 7h, a da Receita às 8h30 e os pedidos de 5 em 5
minutos). Com o item 2 em mãos, anote se o PC desligou na noite de 03/12 e na tarde de 04/12 (e por quê, pelo 1074 ou
pelo 6008) ou se só ficou sem internet (o Windows ligado, sem desligar nem dormir). Anote também o tempo pra suspender e
pra hibernar na tomada:
```
powercfg /getactivescheme
powercfg /q SCHEME_CURRENT SUB_SLEEP
```
Do segundo, só os índices de "Configuração de Energia CA Atual" de "Suspender após" e de "Hibernar após" (0 = nunca).
**Não mude nada.**

## 7. Fim
Commit deste arquivo (o registro preenchido) e `git push origin fila-07-12-dominio-parou`.

## Registro de progresso
| Data | Item | O que aconteceu |
|---|---|---|
|  | 1 |  |
|  | 2 |  |
|  | 3 |  |
|  | 4 |  |
|  | 5 |  |
|  | 6 |  |
|  | 7 |  |
