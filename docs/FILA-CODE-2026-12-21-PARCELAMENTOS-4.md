# Fila do Claude Code — 21/12/2026 · a ponte da Receita 0.5.3: a guia já emitida no mês não dá o aviso "sem parcelamento" · branch `fila-21-12-parcelamentos-4`

> **Para o Code do PC do escritório.** Pode começar assim que achar esta fila, fora das horas das tarefas (as regras).
> **Precisa estar instalada antes das 8h20 de 22/12**: a rodada das 8h30 roda a 0.5.2, que mandaria o aviso errado.
> **Leia este arquivo inteiro antes de começar.** Faça os itens **inteiros, sem parar pra perguntar**: nenhum item
> precisa do Samuel na frente do PC. Ao terminar: o **Registro de progresso** preenchido (no fim), commit **só deste
> arquivo** e `git push origin fila-21-12-parcelamentos-4`. Nunca faça push na `main`.

## Por quê
- O registro da fila `-3` (no ramo `fila-21-12-parcelamentos-3`): a 0.5.2 leu certo as três modalidades ("não há
  parcelamento … ativo"), mas deu o aviso "sem parcelamento" pra empresa que tem o PARCSN, com a guia de 12/2026
  emitida às 17h13. A leitura do código na nota da fila estava certa: o `_empresa` decidia só com as modalidades
  perguntadas na rodada, e a já resolvida no mês não é perguntada. Numa rodada que manda (a das 8h30), o aviso iria pro
  andamento da tarefa, ao lado da guia.
- A **0.5.3** (na `main`): a modalidade já resolvida no mês (a guia emitida, o aviso dado) conta como parcelamento da
  empresa: o "não há" das outras não vira o aviso, e a empresa acaba o mês. E, fora do mês da descoberta, a conhecida
  que acabou não faz perguntar as outras. O caso 10 do `tests/ponte-parcelas.test.py` é a conferência de hoje: com a
  0.5.2 ele falha (o aviso), com a 0.5.3 passa.
- Esta fila **não escreve código**: testa, instala, roda a mesma conferência da fila `-3` e anota.

## Regras (as de sempre)
- **Dado de cliente não sai do PC — nem pra esta conversa.** No registro, só contagens, o código de saída, a hora e o
  formato das respostas (que a ponte já escreve sem os números); **nunca o CNPJ** que abre as linhas do log da
  produção (troque por `<CNPJ>`), o nome, o código da empresa ou um valor.
- **Não abra o `C:\ponte-dominio\config.ini`** (nem Read, `type`, `cat` ou `Get-Content`).
- **Repositório público**: nada de host, IP, porta, Engine, nome do banco, usuário, senha, nome de cliente, CNPJ, código
  de empresa ou valor.
- **Não mexa no código** (nem em `ponte/`, nem em `supabase/`, nem nos testes). Se um item falhar por causa do código,
  anote o erro (a mensagem, sem valores) e siga a regra do item: o conserto é do Claude da sessão do Samuel.
- **Não mexa nos estados** (`receita\estado.json`, `receita\parcelas.json`, os pendentes).
- **Não rode nada entre 6h50 e 7h20, nem entre 8h20 e 9h00**: são as tarefas do dia. E, antes do item 3, confira que
  nenhuma tarefa da ponte está rodando: `Get-ScheduledTask -TaskName 'Ponte*' | Select-Object TaskName, State` (nenhuma
  `Running`; se tiver, espere 10 minutos e confira de novo).
- Commits em pt-BR.

## 1. O teste
```
git fetch origin --prune
git checkout main
git pull
git checkout -b fila-21-12-parcelamentos-4
py -3 tests/ponte-parcelas.test.py
py -3 tests/ponte-receita.test.py
py -3 tests/ponte.test.py
```
Os três têm de terminar em "Tudo certo." (o das guias com os casos de 1 a 10). Se um não terminar, **pare aqui**:
registro e push.

## 2. Instalar
Da pasta do repositório (como nas outras vezes: `powershell` como administrador, se ele pedir):
```
powershell -NoProfile -ExecutionPolicy Bypass -File ponte\instalar.ps1 -Hora 07:00
```
Anote a última linha que ele mostra. Confira que:
- `C:\ponte-dominio\app\ponte\receita\__init__.py` tem `VERSAO = '0.5.3'` (e o `C:\ponte-dominio\app\ponte\__init__.py`
  segue com `VERSAO = '0.11.1'`);
- as tarefas seguem como antes: a "Ponte Domínio" todo dia às 07:00, a "Ponte Domínio (pedidos)" de 5 em 5 minutos e a
  "Ponte Receita" de segunda a sexta às 08:30.

## 3. A conferência (3 chamadas pagas)
(Só fora das horas das tarefas: as regras.) Da cópia instalada (`cd C:\ponte-dominio\app` antes):
```
py -3 -m ponte receita parcelas --empresas 1 --sem-enviar
```
A mesma conferência da fila `-3`: a empresa da lista (a guia do PARCSN já foi emitida e não é consultada de novo), as
três outras modalidades — 3 chamadas pagas —, **sem mandar nada pro sistema e sem gravar nada no `parcelas.json`**.

Anote o código de saída (`$LASTEXITCODE`), a hora do começo e a do fim, e **copie as linhas `receita: parcelamentos —`
desta execução** (do log do dia, `C:\ponte-dominio\logs\2026-12-21.log`, ou o do dia em que rodar), **trocando o CNPJ
por `<CNPJ>`**. O esperado: **nenhuma linha `[AVISO]`**, **nenhum `aviso sem_parcelamento`** e "1 empresa(s)
consultada(s): 0 guia(s) emitida(s), 0 aviso(s), 3 chamada(s)". Se vier outra coisa, copie as linhas inteiras (sem o
CNPJ).

## 4. Fim
Commit só deste arquivo (o registro preenchido) e `git push origin fila-21-12-parcelamentos-4`.

## Registro de progresso
| Data | Item | O que aconteceu |
|---|---|---|
| 21/12/2026 | 1 | Fila achada pelo plantão das 20h25. O ramo saiu da `main` (0ff750b). `tests/ponte-parcelas.test.py` (os casos de 1 a 10; o 10 é "a guia já emitida no mês: o \"não há\" das outras modalidades não é \"sem parcelamento\""), `tests/ponte-receita.test.py` e `tests/ponte.test.py`: "Tudo certo." nos três. |
| 21/12/2026 | 2 | Instalada às 20h29, antes das 8h20 de 22/12, com código 0. A última linha do instalador: "py -3 -m ponte rodar --sem-enviar" (o lembrete de antes da primeira rodada). `ponte\receita\__init__.py` com `VERSAO = '0.5.3'`, `ponte\__init__.py` com `VERSAO = '0.11.1'`, e os 71 arquivos `.py` e `.sql` da cópia iguais aos da `main`. As tarefas como antes: a "Ponte Domínio" todo dia às 07:00, a "Ponte Domínio (pedidos)" de 5 em 5 minutos e a "Ponte Receita" de segunda a sexta às 08:30. |
| 21/12/2026 | 3 | Das 20h29min37 às 20h29min44, **código 0**, nenhuma tarefa rodando antes. **O esperado**: nenhuma linha `[AVISO]`, nenhum `aviso sem_parcelamento` e "1 empresa(s) consultada(s): 0 guia(s) emitida(s), 0 aviso(s), 3 chamada(s)". O `parcelas.json` ficou como estava (o mesmo hash, a última mudança às 17h13min54). As linhas estão embaixo da tabela. |
| 21/12/2026 | 4 | Commit só deste arquivo e push do ramo. |

### As linhas da conferência (item 3)
```
20:29:38 receita: parcelamentos — ponte 0.5.3, produção, 21/12/2026 — sem enviar
20:29:39 receita: parcelamentos — 1 empresa(s) na lista
20:29:43 receita: parcelamentos — 1 empresa(s) consultada(s): 0 guia(s) emitida(s), 0 aviso(s), 3 chamada(s)
20:29:43 receita: parcelamentos — --sem-enviar: nada foi mandado nem lembrado
```
