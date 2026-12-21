# Fila do Claude Code — 21/12/2026 · a ponte da Receita 0.5.2: o "não há parcelamento … ativo" com o nome no meio · branch `fila-21-12-parcelamentos-3`

> **Para o Code do PC do escritório.** Pode começar assim que achar esta fila, fora das horas das tarefas (as regras).
> **Leia este arquivo inteiro antes de começar.** Faça os itens **inteiros, sem parar pra perguntar**: nenhum item
> precisa do Samuel na frente do PC. Ao terminar: o **Registro de progresso** preenchido (no fim), commit **só deste
> arquivo** e `git push origin fila-21-12-parcelamentos-3`. Nunca faça push na `main`.

## Por quê
- O registro da fila `-2` (no ramo `fila-21-12-parcelamentos-2`): a resposta de verdade das modalidades que a empresa
  não tem é "Não há parcelamento especial ativo para o contribuinte." (e "… PERT-SN ativo …", "… RELP-SN ativo …"),
  com o nome da modalidade no meio da frase. A regra procurava a frase inteira ("não há parcelamento ativo"), e a 0.5.1
  ainda lia como erro.
- A **0.5.2** (na `main`): a regra de "sem parcelamento" acha a frase com o nome no meio (de uma a três palavras), com
  essas três frases de verdade nos testes.
- Esta fila **não escreve código**: testa, instala, roda a mesma conferência da fila `-2` e anota.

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
git checkout -b fila-21-12-parcelamentos-3
py -3 tests/ponte-parcelas.test.py
py -3 tests/ponte-receita.test.py
py -3 tests/ponte.test.py
```
Os três têm de terminar em "Tudo certo." (o das guias com os casos de 1 a 9: o 1 e o 9 já com as três frases de
verdade). Se um não terminar, **pare aqui**: registro e push.

## 2. Instalar
Da pasta do repositório (como nas outras vezes: `powershell` como administrador, se ele pedir):
```
powershell -NoProfile -ExecutionPolicy Bypass -File ponte\instalar.ps1 -Hora 07:00
```
Anote a última linha que ele mostra. Confira que:
- `C:\ponte-dominio\app\ponte\receita\__init__.py` tem `VERSAO = '0.5.2'` (e o `C:\ponte-dominio\app\ponte\__init__.py`
  segue com `VERSAO = '0.11.1'`);
- as tarefas seguem como antes: a "Ponte Domínio" todo dia às 07:00, a "Ponte Domínio (pedidos)" de 5 em 5 minutos e a
  "Ponte Receita" de segunda a sexta às 08:30.

## 3. A conferência (3 chamadas pagas)
(Só fora das horas das tarefas: as regras.) Da cópia instalada (`cd C:\ponte-dominio\app` antes):
```
py -3 -m ponte receita parcelas --empresas 1 --sem-enviar
```
A mesma conferência da fila `-2`: a empresa da lista (a guia do PARCSN já foi emitida e não é consultada de novo), as
três outras modalidades — 3 chamadas pagas —, **sem mandar nada pro sistema e sem gravar nada no `parcelas.json`**.

Anote o código de saída (`$LASTEXITCODE`), a hora do começo e a do fim, e **copie as linhas `receita: parcelamentos —`
desta execução** (do log do dia, `C:\ponte-dominio\logs\2026-12-21.log`), **trocando o CNPJ por `<CNPJ>`**. O
esperado: **nenhuma linha `[AVISO]`** da empresa e "1 empresa(s) consultada(s): 0 guia(s) emitida(s), 0 aviso(s), 3
chamada(s)" — a 0.5.2 leu as três como "sem parcelamento". Se vier uma linha de aviso, copie-a inteira (sem o CNPJ).

## 4. Fim
Commit só deste arquivo (o registro preenchido) e `git push origin fila-21-12-parcelamentos-3`.

## Registro de progresso
| Data | Item | O que aconteceu |
|---|---|---|
| 21/12/2026 | 1 | Fila achada pelo plantão das 19h25. O ramo saiu da `main` (8dfa5f6). `tests/ponte-parcelas.test.py` (os casos de 1 a 9; o 9 é "a modalidade que a empresa não tem (o nome no meio da frase, ou a resposta vazia)"), `tests/ponte-receita.test.py` e `tests/ponte.test.py`: "Tudo certo." nos três. |
| 21/12/2026 | 2 | Instalada às 19h29, código 0. A última linha do instalador: "py -3 -m ponte rodar --sem-enviar" (o lembrete de antes da primeira rodada). `ponte\receita\__init__.py` com `VERSAO = '0.5.2'`, `ponte\__init__.py` com `VERSAO = '0.11.1'`, e os 71 arquivos `.py` e `.sql` da cópia iguais aos da `main`. As tarefas como antes: a "Ponte Domínio" todo dia às 07:00, a "Ponte Domínio (pedidos)" de 5 em 5 minutos e a "Ponte Receita" de segunda a sexta às 08:30. |
| 21/12/2026 | 3 | Das 19h29min37 às 19h29min42, **código 0**, nenhuma tarefa rodando antes. O `parcelas.json` ficou como estava (o mesmo hash, a última mudança às 17h13min54). **Nenhuma linha `[AVISO]`**: a 0.5.2 leu as três modalidades como "sem parcelamento". **Mas veio 1 aviso, e não 0**: "1 empresa(s) consultada(s): 0 guia(s) emitida(s), **1 aviso(s)**, 3 chamada(s)" e "`<CNPJ>|simples: aviso sem_parcelamento`". A empresa tem o PARCSN, com a guia de 12/2026 emitida às 17h13. A nota, embaixo. |
| 21/12/2026 | 4 | Commit só deste arquivo e push do ramo. |

### As linhas da conferência (item 3), com o CNPJ trocado por `<CNPJ>`
```
19:29:37 receita: parcelamentos — ponte 0.5.2, produção, 21/12/2026 — sem enviar
19:29:38 receita: parcelamentos — 1 empresa(s) na lista
19:29:42 receita: parcelamentos — 1 empresa(s) consultada(s): 0 guia(s) emitida(s), 1 aviso(s), 3 chamada(s)
19:29:42 receita: parcelamentos —   <CNPJ>|simples: aviso sem_parcelamento
19:29:42 receita: parcelamentos — --sem-enviar: nada foi mandado nem lembrado
```

### Nota do item 3: o aviso "sem parcelamento" na empresa que tem
Em `_empresa` (`ponte/receita/parcelas.py`), o `tipos` só tem as modalidades perguntadas nesta rodada. O PARCSN já
estava resolvido no mês (a guia emitida) e não foi perguntado. As três perguntadas responderam "nenhum", e
`if tipos and not ativas and not erros` virou verdadeiro com uma modalidade ativa conhecida (lido no código, não
testado à parte). Foi isso que deu o `aviso('sem_parcelamento')` e o `e['fim'] = True`. Aqui, com o `--sem-enviar`,
nada foi mandado nem gravado. **Numa rodada que manda** (a das 8h30 de amanhã, se a empresa ainda não estiver resolvida
no mês), o aviso iria pro sistema. Pelo `textoDoAviso` de `supabase/functions/ponte/parcelas.js`, ele vira esta linha no
andamento da tarefa do mês: "A Receita não mostra parcelamento … ativo pra empresa (o ordinário, o especial, o Pert e o
Relp). Se ele acabou, desligue esta obrigação da empresa em Obrigações fiscais." Isso **contradiz a guia já posta na
mesma tarefa**.

A empresa já tem a guia do mês no `parcelas.json`. Pelo código, a rodada de amanhã a consulta de novo, porque o `fim`
não fechou às 17h13 (as três deram erro). O conserto provável é contar como ativas também as modalidades já resolvidas
no mês, ou as conhecidas em `e['modalidades']`, antes de concluir "sem parcelamento". Fica com o Claude da sessão do
Samuel.
