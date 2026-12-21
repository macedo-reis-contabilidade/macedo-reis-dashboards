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
