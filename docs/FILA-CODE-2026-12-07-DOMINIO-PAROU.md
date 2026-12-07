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
| 07/12/2026 | 1 | Feito às 09h19, pelo plantão de hora em hora (a fila chegou à `main` às 09h01): `git fetch --prune`, `main` atualizada (em `ee159ee`), a branch `fila-07-12-dominio-parou`. |
| 07/12/2026 | 2 | Lido às 09h20. **As tarefas**: as três em `Ready`. "Ponte Domínio": LastRunTime 07/12 08:52:37, LastTaskResult **0**, NextRunTime 08/12 07:00, NumberOfMissedRuns 0. "Ponte Receita": 07/12 08:52:37, **0**, 08/12 08:30, 0. "Ponte Domínio (pedidos)": 07/12 09:17, **2147946720** (0x800710E0, "o operador ou administrador recusou a solicitação"), 07/12 09:25, 1 (o que veio depois está no item 4). Os segundos são os do próprio Agendador (pelo `Schedule.Service`): neste PC, o `Get-ScheduledTaskInfo` mostra os segundos iguais aos minutos (08:52:52, 09:17:17). **LastBootUpTime**: 30/11/2026 14:32:09. O Windows não reiniciou desde então: o Desligar com a Inicialização Rápida não conta como boot. **Os eventos desde 03/12 (só 3, todos de 04/12):** 16:36:42, 1074: quem pediu o desligamento foi o `RuntimeBroker.exe`, que é como o Windows 10 costuma registrar o Desligar do **menu Iniciar** (não foi atualização do Windows), com motivo "Outro (não planejada)" e tipo "Desligado" · 16:37:01, 42: entrando em suspensão, motivo "Application API" · 16:37:03, 107: saiu da suspensão. A hora deste último é a de quando entrou, como o Windows grava no desligar com a Inicialização Rápida. Fora da lista da fila, o Power-Troubleshooter (id 1) dá as horas certas: **suspendeu em 04/12 às 16:37:00 e voltou em 07/12 às 08:49:38**, origem desconhecida (o botão). **Na noite de 03/12, nenhum evento** de ligar, desligar, suspender ou acordar. |
| 07/12/2026 | 3 | **Os logs**: `2026-12-03.log`, `2026-12-04.log` e `2026-12-07.log`. Os de 05 e 06/12 não existem, porque o PC estava desligado. **03/12**: a rodada das 07:00:02 deu certo. Às 07:12:50, 474 empresas e 6636 linhas, pacote de 2.6 MB. A rodada `ce8c7eb6` foi (HTTP 200) às 07:13:06, e as notas, as datas de entrada e a SEDIF terminaram sem erro às 07:17:04. **À noite, os avisos dos pedidos** (no máximo um por hora): 20:50 e 21:55, `RemoteDisconnected`; 22:10, `SSLEOFError`; 22:25, `RemoteDisconnected`; 23:30, `SSLCertVerificationError`. **04/12**: `SSLCertVerificationError` de hora em hora, das 00:35 às 05:35, e de novo às 07:30. O certificado do sistema não foi aceito: a ligação estava fora ou passando por algo no meio (o provedor ou o roteador). **A rodada das 07:00:02 parou às 07:00:13 sem abrir o Domínio**, com `[ERRO] não consegui ler o Domínio: OperationalError: ('08001', '[08001] [SAP][ODBC Driver][SQL Anywhere]Database server not found (-100) (SQLDriverConnect)')`. O Traceback passa por `rodada.py` 89, `pacote.py` 388 e 218 e `fonte_dominio.py` 114, 99 e 94, e termina em `fonte_dominio.py`, linha 54, `abrir_odbc`, no `pyodbc.connect`. Na mesma rodada, as notas, as datas de entrada e a SEDIF deram `[ERRO] … o sistema não deu a lista das empresas` (`SSLCertVerificationError`), e nada foi mandado. **A Receita das 08:30 foi** (HTTP 200 às 08:30:12), então a internet voltou entre 07:30 e 08:30. **Por que ninguém leu de novo em 04/12**: a tarefa das 7h rodou na hora e terminou com erro. Isso conta como executada, então o "executar assim que possível depois de uma execução perdida" não vale, e a próxima leitura ficou pras 7h de 05/12, com o PC desligado. **Pendentes**: 0 arquivos. |
| 07/12/2026 | 4 | **Não rodei nada.** Às 09:20, as três tarefas estavam em `Ready`, e a "Ponte Domínio" já tinha rodado hoje, atrasada, quando o PC voltou ("executar assim que possível": a das 7h de hoje não tinha rodado). Começou às 08:52:49, ao mesmo tempo que a "Ponte Receita". **A leitura terminou com o código 0.** Às 09:09:00: 474 empresas (119 ativas), 6636 linhas de 2025-11 a 2026-12, o andamento de 368 empresas, o encerramento de 2024 e 2025 e as jornadas de 48 empresas (101 grupos, 269 empregados), pacote de 2.6 MB. A rodada `aea4aa98` foi (**HTTP 200**) às 09:09:22, e não faltou nenhum bloco. As etapas do fim terminaram sem erro às 09:15:56: as notas, as datas de entrada (275 notas, HTTP 200) e as notas da SEDIF/DeSTDA (381 mandadas). A fila manda rodar só sem leitura do Domínio de hoje com o código 0, e essa já existia. **A Receita** (não mexi nela, só li o log): HTTP 200 às 09:04:42, com 100 empresas gravadas e 29 mensagens novas na Caixa Postal. 2 relatórios de situação fiscal não vieram (o Serpro respondeu "limite de solicitações em processamento" e depois HTTP 500 em 3 tentativas) e 2 ficaram a conferir (o PDF que a ponte não leu). **A tarefa dos pedidos, pro Claude da sessão do Samuel conferir:** às 09:17, 09:22 e 09:27:38 o Agendador marcou **0x800710E0** ("o operador ou administrador recusou a solicitação") e a próxima ficou pras 09:30. Às 09:22 e às 09:28 não havia nenhum processo `py`/`python` rodando, e o `GetRunningTasks` não mostrava nenhuma instância de tarefa da ponte presa. As três tarefas estavam ligadas (`Enabled`), em `Ready`, e a dos pedidos com `IgnoreNew`, limite de 1 hora, S4U, sem exigir rede, tomada ou ociosidade. O `pedidos\estado.json` não muda desde 04/12, às 07:55:04, quando os avisos pararam. Daqui não dá pra saber se a pergunta ao sistema saiu hoje depois das 9h (sem nada a avisar, a ponte não escreve no log, e o log de operação do Agendador está desligado neste PC). Como a fila manda, não mexi na tarefa nem a rodei à mão. Se o sistema não estiver vendo as perguntas depois das 09h00, é essa tarefa. |
| 07/12/2026 | 5 | **Não se aplica.** A conexão com o Domínio abriu hoje (a rodada leu as 474 empresas). Não rodei o `conferir` nem nenhum outro teste de conexão. O erro de 04/12 ("Database server not found", -100) é do caso "o servidor não respondeu", mas veio junto com a internet fora (os `SSLCertVerificationError` ao falar com o sistema, na mesma hora). E a mesma configuração conectou hoje, então o IP do escritório é o que a Domínio aceita. |
| 07/12/2026 | 6 | **Na noite de 03/12 o PC não desligou nem dormiu** (nenhum evento, e o último boot foi em 30/11). Ficou ligado e sem internet que funcionasse, de perto das 20h50 de 03/12 até entre 07h30 e 08h30 de 04/12. **Em 04/12, às 16:36, foi desligado pelo menu Iniciar** (o 1074 pelo `RuntimeBroker.exe`, tipo "Desligado"). Com a Inicialização Rápida ligada (`HiberbootEnabled` = 1), o Desligar hiberna: suspendeu às 16:37:00 e só voltou hoje, às 08:49:38, ou seja, o fim de semana inteiro desligado. **O plano de energia**: Equilibrado (`381b4222-…`). "Suspender depois de", na tomada: **0x00000708** = 1800 s (30 min). Esse não tem efeito, porque o firmware não tem a suspensão: o `powercfg /a` dá S1, S2, S3 e S0 Baixo Consumo como indisponíveis e só Hibernar e Inicialização Rápida como disponíveis. "Hibernar após", na tomada: **0x00000000** = nunca. Não mudei nada. |
| 07/12/2026 | 7 | Feito: o commit deste arquivo e `git push origin fila-07-12-dominio-parou`. |
| 07/12/2026 | Conferência | Pelo Claude da sessão do Samuel, às 09h45. No sistema, a rodada `aea4aa98` chegou às 09h08, com as 474 empresas e nada faltando. A causa, confirmada pelo Samuel: o PC desligado na sexta, às 16h36, e ligado hoje; antes disso, a internet fora na noite de 03/12, que deixou a leitura de 04/12, às 7h, sem o Domínio (e sem tentar de novo no mesmo dia). A tarefa dos pedidos: pelo registro das chamadas da função `ponte`, a última chegou às 09h15 (o fim da leitura das 7h) e nenhuma pergunta dos pedidos depois, quando antes do fim de semana elas chegavam de 5 em 5 minutos. Vai pra fila `FILA-CODE-2026-12-07-PEDIDOS.md`. |
