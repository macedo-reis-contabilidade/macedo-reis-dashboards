# Fila do Claude Code — 07/12/2026 · a tarefa dos pedidos parou · branch `fila-07-12-pedidos`

> **Para o Code do PC do escritório.** Curta: só a tarefa "Ponte Domínio (pedidos)". **Leia este arquivo inteiro antes de
> começar** e faça os itens **inteiros, sem parar pra perguntar**. Ao terminar: o **Registro de progresso** (fim deste
> arquivo) preenchido, commit e `git push origin fila-07-12-pedidos`. **Nunca** push em `main` nem merge pra ela.

## O que é
- No seu registro de hoje (`FILA-CODE-2026-12-07-DOMINIO-PAROU.md`, item 4), a "Ponte Domínio (pedidos)" deu **0x800710E0**
  ("o operador ou administrador recusou a solicitação") às 09:17, 09:22 e 09:27, sem processo `py` rodando.
- O sistema confirma: a última chamada da ponte chegou às 09:15 (o fim da leitura das 7h), e nenhuma pergunta dos pedidos
  depois. Até sexta, elas chegavam de 5 em 5 minutos.
- Sem essa tarefa, o botão "Ler o Domínio agora" (Integrações › Domínio) não é atendido. A leitura das 7h não depende dela.
- Não há pedido esperando no sistema: rodar a tarefa agora só pergunta e sai, sem ler o Domínio.

## Regras (as de sempre)
- **Não abra o `C:\ponte-dominio\config.ini`** (nem Read, `type`, `cat` ou `Get-Content`), nem os `.pfx`.
- Não rode a ponte da Receita nem a leitura do Domínio (o `rodar`). Só mexa na tarefa "Ponte Domínio (pedidos)": a "Ponte
  Domínio" e a "Ponte Receita" ficam como estão.
- **Não registre a tarefa de novo** e não mude as configurações dela (o gatilho, o usuário, os ajustes).
- **Repositório público**: no registro, só as horas, os códigos e as mensagens, sem o nome do usuário do Windows nem o do PC.
- Commits em pt-BR.

## 1. A branch
```
git fetch origin --prune
git checkout main
git pull
git checkout -b fila-07-12-pedidos
```

## 2. Destravar a tarefa
```
Get-ScheduledTask -TaskName 'Ponte Domínio (pedidos)' | Get-ScheduledTaskInfo | Select-Object LastRunTime, LastTaskResult, NextRunTime
Stop-ScheduledTask -TaskName 'Ponte Domínio (pedidos)'
Disable-ScheduledTask -TaskName 'Ponte Domínio (pedidos)' | Out-Null
Enable-ScheduledTask -TaskName 'Ponte Domínio (pedidos)' | Out-Null
Start-ScheduledTask -TaskName 'Ponte Domínio (pedidos)'
```
Espere 1 minuto e leia de novo o `LastRunTime` e o `LastTaskResult`. Depois espere a próxima vez da tarefa (é de 5 em 5
minutos) e leia de novo. **O código 0 nas duas = resolvido**: anote as horas e vá pro item 4.

## 3. Se não resolveu
Se o Windows negar o acesso no item 2 (sem ser administrador), ou se a tarefa seguir com 0x800710E0: **anote e pare**. Não
tente outro jeito: o Claude da sessão do Samuel combina com ele (o caminho provável é reiniciar o PC pelo menu Iniciar ›
**Reiniciar**, que zera o Agendador; o Desligar, com a Inicialização Rápida, não zera).

## 4. Fim
Commit deste arquivo (o registro preenchido) e `git push origin fila-07-12-pedidos`.

## Registro de progresso
| Data | Item | O que aconteceu |
|---|---|---|
| 07/12/2026 | 1 | Fila achada pelo plantão das 10h29; ramo `fila-07-12-pedidos` criado da `main` (6cf8b91). Nada rodando antes: nenhuma tarefa "Ponte…" em execução e nenhum processo `py`. |
| 07/12/2026 | 2 | Antes (pelo Agendador, `Schedule.Service`): a última vez às 10:27:38, com **0x800710E0**; a tarefa pronta e ligada, a próxima às 10:30:00. Às 10:30:07, o `Stop`, o `Disable`, o `Enable` e o `Start` passaram, todos sem erro e sem pedir administrador. A partida das 10:30:07 terminou com o **código 0** (lido às 10:30:18, sem nada rodando). A vez marcada das **10:35:00** também terminou com o **código 0** (lido às 10:35:13); a próxima, às 10:40:00. **Resolvido**: a tarefa voltou a perguntar ao sistema. O gatilho, o usuário e os ajustes não mudaram, e a "Ponte Domínio" e a "Ponte Receita" não foram tocadas. (O `Get-ScheduledTaskInfo` deste PC mostra os segundos iguais aos minutos, 10:27:27: as horas acima são as do `Schedule.Service`.) |
| 07/12/2026 | 3 | Não se aplica: o Windows não negou nada e a tarefa saiu com 0 nas duas vezes. A causa do 0x800710E0 não ficou à vista (o log Operational do Agendador está desligado neste PC); ele começou às 09:17, logo depois de a leitura das 7h, atrasada pelo PC que voltou às 08:49, terminar. |
| 07/12/2026 | 4 | Registro preenchido, commit e `git push origin fila-07-12-pedidos`. |
| 07/12/2026 | conferência | Conferido pelo Claude da sessão do Samuel nos registros das funções do Supabase: as perguntas da tarefa dos pedidos à função `ponte` voltaram às 10h30 e às 10h35, de 5 em 5 minutos, depois de nenhuma desde as 9h15. Este registro foi pra `main`. |
