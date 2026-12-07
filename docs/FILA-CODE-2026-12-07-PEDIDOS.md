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
|  | 1 |  |
|  | 2 |  |
|  | 3 |  |
|  | 4 |  |
