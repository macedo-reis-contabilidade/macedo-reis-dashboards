# Fila do Claude Code — 30/11/2026 (manhã) · a leitura do Domínio de novo, agora · branch `fila-30-11-dominio-agora`

> **Para o Code do PC do escritório.** **Leia este arquivo inteiro antes de começar.** É **pra já**: o Samuel precisa,
> ainda de manhã, de lançamentos que a contabilidade fez no Domínio hoje, depois da leitura das 7h. Faça os itens
> **inteiros, sem parar pra perguntar**: nenhum item precisa do Samuel na frente do PC. Ao terminar: o **Registro de
> progresso** (fim deste arquivo) preenchido, commit e `git push origin fila-30-11-dominio-agora`. **Nunca** push em
> `main` nem merge pra ela.

## O que é
- A tarefa "Ponte Domínio" leu o Domínio hoje às 7h. Depois disso a contabilidade acertou lançamentos de uma empresa, e
  o estudo que usa esses números é apresentado hoje à tarde. Sem esta fila, o sistema só veria amanhã, às 7h.
- É **a mesma leitura de todo dia, feita mais uma vez**: o mesmo comando da tarefa das 7h. Nada de código muda, nada é
  instalado.

## Regras (as de sempre, com uma exceção)
- **Não abra o `C:\ponte-dominio\config.ini`** (nem Read, `type`, `cat` ou `Get-Content`).
- **A exceção de hoje:** as outras filas dizem pra não rodar o `py -3 -m ponte rodar`. Esta manda rodar, **uma vez**
  (o item 3).
- **Não rode a ponte da Receita** (nem `receita rodar`, nem `receita conferir`) e não dispare a tarefa "Ponte Receita".
- **Não rode junto com a tarefa "Ponte Receita"** (a das 8h30): se ela estiver rodando, espere acabar (o item 2).
- **Repositório público**: nada de nome de cliente, CNPJ, código de empresa ou valor. No registro, **só os totais** e
  as horas. O log sai por empresa, pelo código: não copie essas linhas.
- **Não mexa no código.** Se der erro, anote (sem dado de cliente) e pare: o conserto é do Claude da sessão do Samuel.
- Commits em pt-BR.

## 1. A branch
```
git fetch origin --prune
git checkout main
git pull
git checkout -b fila-30-11-dominio-agora
```

## 2. Esperar a tarefa da Receita, se for a hora dela
```
Get-ScheduledTask -TaskName 'Ponte*' | Select-Object TaskName, State
```
- Antes das 8h35: espere dar 8h35 e confira de novo.
- "Ponte Receita" em `Running`: confira de novo a cada minuto, até `Ready`.
- "Ponte Domínio" em `Running` (alguém disparou a tarefa à mão): **não rode o item 3**. Espere ela voltar a `Ready`,
  anote a hora e vá pro item 4.

## 3. A leitura, uma vez
Da pasta da ponte instalada, o comando da tarefa das 7h (leva uns 13 minutos até os totais e mais uns minutos nas
etapas das notas, no fim):
```
cd C:\ponte-dominio\app
py -3 -m ponte rodar --meses 14
```
Anote a hora do começo, a do fim e o código de saída.

## 4. Conferir
Do log da rodada, anote **só os totais**, sem código de empresa: quantas empresas e quantas linhas foram, se o pacote
foi (HTTP 200) e o que faltou, se faltou. Das etapas do fim (as notas, as datas de entrada e as notas da SEDIF/DeSTDA),
só se cada uma terminou sem erro.

Se o código de saída não for 0, ou se o envio der erro (o sistema fora, HTTP 5xx), anote a mensagem (sem dado de
cliente) e **não repita**.

## 5. Fim
Commit deste arquivo (o registro preenchido) e `git push origin fila-30-11-dominio-agora`.

## Registro de progresso
| Data | Item | O que aconteceu |
|---|---|---|
| 30/11/2026 | 1 | Feito às 08h38, pelo plantão de hora em hora (a fila chegou à `main` às 08h27): `git fetch --prune`, `main` atualizada (em `a77cd64`), a branch `fila-30-11-dominio-agora`. |
| 30/11/2026 | 2 | Às 08h38 as duas tarefas estavam em `Ready`: a "Ponte Receita" tinha rodado às 08h30 e acabado com o resultado 0, e a "Ponte Domínio", às 7h00, também com 0. Já passava das 8h35, então segui pro item 3. |
| 30/11/2026 | 3 | Rodado uma vez, de `C:\ponte-dominio\app`: `py -3 -m ponte rodar --meses 14`. Rodei por um script de fora do repositório que chama esse comando, guarda a saída inteira só no PC e mostra só as linhas gerais (as linhas por empresa ficaram de fora da conversa). Começo às **08h39m44s**, fim às **08h57m16s** (17,5 min), código de saída **0**. |
| 30/11/2026 | 4 | **Os totais do Domínio** (a rodada `546544ce`): **474 empresas** (119 ativas), **6.636 linhas mensais** de 2025-10 a 2026-11, o andamento de 368 empresas, o encerramento de 2024 e 2025, e as jornadas de 48 empresas (101 grupos, 267 empregados). O pacote, com 2,7 MB, foi às 08h53 com **HTTP 200**. **Nada faltou** (a rodada não teve linha de "faltou"). Os totais são os mesmos da leitura das 7h (a rodada `c48c5939`, HTTP 200 às 07h13); o que muda são os valores lançados depois dela. **As etapas do fim terminaram todas sem erro**: as notas (1 empresa autorizada, nenhuma nota nova ou mudada, nada a mandar); as datas de entrada (76 empresas da SEDIF/DeSTDA, 388 notas de 31 empresas num pacote, HTTP 200: 388 recebidas, 318 achadas na base, 0 com a data nova); as notas da SEDIF/DeSTDA (76 empresas, 0 notas mandadas, porque não havia nota nova com o XML; ficaram de fora 1.595 sem o XML na Domínio e 30 de emitente pessoa física). Na saída não apareceu nenhum erro, recusa, `Traceback` ou HTTP diferente de 200. |
| 30/11/2026 | 5 | Feito: o commit deste arquivo e `git push origin fila-30-11-dominio-agora`. |
| 30/11/2026 | Conferência (sessão do Samuel) | Conferido na ronda das 10h14: o registro está completo (a rodada `546544ce`, 474 empresas, nada faltou, HTTP 200 às 08h53, as etapas do fim sem erro) e os números já estão no banco (a Thalia atualizou o lucro da empresa do estudo no Comparativo às 9h). O registro foi publicado na `main` pela conversa do chefe (`2eb58d1`). |
