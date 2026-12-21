# Fila do Claude Code — 21/12/2026 · a ponte da Receita 0.5.1: a resposta vazia das guias de parcelamento · branch `fila-21-12-parcelamentos-2`

> **Para o Code do PC do escritório.** Pode começar assim que achar esta fila, fora das horas das tarefas (as regras).
> **Leia este arquivo inteiro antes de começar.** Faça os itens **inteiros, sem parar pra perguntar**: nenhum item
> precisa do Samuel na frente do PC. Ao terminar: o **Registro de progresso** preenchido (no fim), commit **só deste
> arquivo** e `git push origin fila-21-12-parcelamentos-2`. Nunca faça push na `main`.

## Por quê
- A nota 1 do registro da fila de hoje (`docs/FILA-CODE-2026-12-21-PARCELAMENTOS.md`, no ramo `fila-21-12-parcelamentos`):
  na produção, as três modalidades que a empresa não tem responderam sem a `listaParcelas` e sem mensagem conhecida, e a
  0.5.0 lia isso como erro (a descoberta não fechava, a empresa voltaria a ser consultada todo dia, com 3 chamadas
  pagas, e no terceiro dia o log diria que a guia fica pra mão, mesmo já emitida).
- A **0.5.1** (na `main`): a resposta boa que não traz nada (o `dados` vazio, nulo, `{}`, `"null"` ou com a
  `listaParcelas` nula, sem mensagem ou só com a de sucesso) passa a ser "sem parcelamento nessa modalidade"; a que traz
  outra coisa sem a lista (um aviso que a ponte não conhece, outras chaves no `dados`) segue erro. **As duas vão pro log
  com o formato do que veio** (o HTTP, as mensagens sem os números de 5 caracteres ou mais e as chaves do `dados`, nunca
  os valores): é esse formato que esta fila traz de volta, pra conferir que a 0.5.1 lê a resposta de verdade.
- Esta fila **não escreve código**: testa, instala, roda uma consulta de conferência e anota.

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
git checkout -b fila-21-12-parcelamentos-2
py -3 tests/ponte-parcelas.test.py
py -3 tests/ponte-receita.test.py
py -3 tests/ponte.test.py
```
Os três têm de terminar em "Tudo certo." (o das guias agora com os casos de 1 a 9: o 9 é a resposta vazia). Se um não
terminar, **pare aqui**: registro e push.

## 2. Instalar
Da pasta do repositório (como nas outras vezes: `powershell` como administrador, se ele pedir):
```
powershell -NoProfile -ExecutionPolicy Bypass -File ponte\instalar.ps1 -Hora 07:00
```
Anote a última linha que ele mostra. Confira que:
- `C:\ponte-dominio\app\ponte\receita\__init__.py` tem `VERSAO = '0.5.1'` (e o `C:\ponte-dominio\app\ponte\__init__.py`
  segue com `VERSAO = '0.11.1'`);
- as tarefas seguem como antes: a "Ponte Domínio" todo dia às 07:00, a "Ponte Domínio (pedidos)" de 5 em 5 minutos e a
  "Ponte Receita" de segunda a sexta às 08:30.

E anote a versão do `cryptography` (a nota 2 da fila de hoje, o aviso do PKCS#12 em BER: só pra saber em que versão
estamos, nada a mudar):
```
py -3 -c "import cryptography; print(cryptography.__version__)"
```

## 3. A conferência (3 chamadas pagas)
(Só fora das horas das tarefas: as regras.) Da cópia instalada (`cd C:\ponte-dominio\app` antes):
```
py -3 -m ponte receita parcelas --empresas 1 --sem-enviar
```
É a mesma empresa do item 4 da fila de hoje (a única da lista em dezembro). Com o `--sem-enviar`, a ponte lê o
`parcelas.json` (a guia do PARCSN já foi emitida: não é consultada de novo) e pergunta só as três outras modalidades —
3 chamadas pagas —, **sem mandar nada pro sistema e sem gravar nada no `parcelas.json`**.

Anote o código de saída (`$LASTEXITCODE`), a hora do começo e a do fim, e **copie as linhas `receita: parcelamentos —`
desta execução** (do log do dia, `C:\ponte-dominio\logs\2026-12-21.log`), **trocando o CNPJ que abre as linhas por
`<CNPJ>`**. O esperado é uma destas duas:
- a linha "… `<CNPJ>` (simples): PARCSN-ESP, PERTSN, RELPSN: a resposta veio sem parcelas e sem aviso (…) — lido como
  sem parcelamento nessa(s) modalidade(s)": a 0.5.1 leu a resposta de verdade como "sem parcelamento" (o formato vem
  entre parênteses: copie inteiro);
- ou a linha de aviso "… `<CNPJ>` (simples): PARCSN-ESP: a resposta veio sem a lista das parcelas (…); …": a resposta
  traz outra coisa (o formato entre parênteses diz o quê: copie inteiro).

Copie também a linha "N empresa(s) consultada(s): …" e qualquer outra linha de aviso ou erro da execução (sem o CNPJ).

## 4. Fim
Commit só deste arquivo (o registro preenchido) e `git push origin fila-21-12-parcelamentos-2`.

## Registro de progresso
| Data | Item | O que aconteceu |
|---|---|---|
| 21/12/2026 | 1 | Fila achada pelo plantão das 18h25. O ramo saiu da `main` (0a90186). `tests/ponte-parcelas.test.py` (os casos de 1 a 9, com o "9. a produção de 21/12/2026: a modalidade que a empresa não tem vem vazia"), `tests/ponte-receita.test.py` e `tests/ponte.test.py`: "Tudo certo." nos três. |
| 21/12/2026 | 2 | Instalada às 18h29, código 0. A última linha do instalador: "py -3 -m ponte rodar --sem-enviar" (o lembrete de antes da primeira rodada). `ponte\receita\__init__.py` com `VERSAO = '0.5.1'`, `ponte\__init__.py` com `VERSAO = '0.11.1'`, e os 71 arquivos `.py` e `.sql` da cópia iguais aos da `main`. As tarefas como antes: a "Ponte Domínio" todo dia às 07:00, a "Ponte Domínio (pedidos)" de 5 em 5 minutos e a "Ponte Receita" de segunda a sexta às 08:30. O `cryptography` é o **50.0.2**. |
| 21/12/2026 | 3 | Das 18h29min45 às 18h29min50, **código 0**, nenhuma tarefa rodando antes. "1 empresa(s) consultada(s): 0 guia(s) emitida(s), 0 aviso(s), 3 chamada(s)". O `parcelas.json` ficou como estava (o mesmo hash, a última mudança às 17h13min54). **Saiu a segunda opção, a linha de aviso**: a resposta de verdade **traz uma mensagem** — "Não há parcelamento … ativo para o contribuinte", com o nome da modalidade no meio da frase — e o `dados` vazio. A 0.5.1 ainda lê isso como erro (a nota, embaixo). As linhas estão embaixo da tabela. |
| 21/12/2026 | 4 | Commit só deste arquivo e push do ramo. |

### As linhas da conferência (item 3), com o CNPJ trocado por `<CNPJ>`
```
18:29:45 receita: parcelamentos — ponte 0.5.1, produção, 21/12/2026 — sem enviar
18:29:46 receita: parcelamentos — 1 empresa(s) na lista
18:29:50 [AVISO] receita: parcelamentos — <CNPJ> (simples): PARCSN-ESP: a resposta veio sem a lista das parcelas (HTTP 200; mensagens: [Aviso-PARCSN-ESP-ER_E001] Não há parcelamento especial ativo para o contribuinte.; dados vazio); PERTSN: a resposta veio sem a lista das parcelas (HTTP 200; mensagens: [Aviso-PERTSN-ER_E001] Não há parcelamento PERT-SN ativo para o contribuinte.; dados vazio); RELPSN: a resposta veio sem a lista das parcelas (HTTP 200; mensagens: [Aviso-RELPSN-ER_D004] Não há parcelamento RELP-SN ativo para o contribuinte.; dados vazio)
18:29:50 receita: parcelamentos — 1 empresa(s) consultada(s): 0 guia(s) emitida(s), 0 aviso(s), 3 chamada(s)
18:29:50 receita: parcelamentos — --sem-enviar: nada foi mandado nem lembrado
```

### Nota do item 3
A Receita diz que a empresa não tem a modalidade, mas a frase traz o nome dela no meio: "não há parcelamento
**especial** ativo", "não há parcelamento **PERT-SN** ativo" e "não há parcelamento **RELP-SN** ativo". O trecho da
regra `nenhum` em `ponte/receita/parcelas.py` (`REGRAS`) é "nao ha parcelamento ativo", inteiro, e não acha essas
frases. A resposta tem aviso, então também não entra na regra nova da resposta vazia, e segue "erro". Os códigos são
`ER_E001` (PARCSN-ESP e PERTSN) e `ER_D004` (RELPSN): pelo docstring do módulo, o número muda de sentido entre as
modalidades, então o conserto vai pelo texto. Por exemplo, "nao ha parcelamento" com "ativo" depois, ou a expressão
`nao ha parcelamento( \S+)? ativo` (o "PERT-SN" e o "RELP-SN", sem acento, viram "pert-sn" e "relp-sn"). Até o
conserto, vale o que a nota 1 da fila de hoje diz: na rodada das 8h30 de 22/12, cada empresa da lista com modalidade
sem parcelamento volta a ser consultada nela todo dia, até 3 dias, e no terceiro o log diz "a guia fica pra mão".
