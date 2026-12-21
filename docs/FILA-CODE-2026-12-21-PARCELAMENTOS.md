# Fila do Claude Code — 21/12/2026 · a ponte da Receita 0.5.0: as guias dos parcelamentos do Simples e do MEI · branch `fila-21-12-parcelamentos`

> **Para o Code do PC do escritório.** **Não comece antes de segunda-feira, 21/12/2026, às 9h00** (o PC fica desligado
> no fim de semana, e o Samuel pediu que fosse na segunda). **Leia este arquivo inteiro antes de começar.** Faça os itens
> **inteiros, sem parar pra perguntar**: nenhum item precisa do Samuel na frente do PC. Ao terminar: o **Registro de
> progresso** (fim deste arquivo) preenchido, commit e `git push origin fila-21-12-parcelamentos`. **Nunca** push em
> `main` nem merge pra ela.

## O que é
- O "pode escrever" do Samuel de 19/12/2026, pro pedido da Thalia (ela emitia à mão, todo mês, a guia de cada
  parcelamento): **a ponte da Receita 0.5.0, na `main`** (`ponte/receita/parcelas.py`). Nos dias úteis, no fim da rodada
  da "Ponte Receita" (depois dos relatórios de situação fiscal), ela pede ao sistema a lista das empresas com a obrigação
  EMISSÃO DA GUIA DE PARCELAMENTO do Simples Nacional ou do MEI, pergunta à Receita, pelo Integra Contador, as parcelas de
  cada modalidade (o ordinário, o especial, o Pert e o Relp) e emite a guia da parcela do mês. O PDF vai pra função do
  sistema, que o põe na pasta da empresa no Drive (FISCAL › PARCELAMENTOS) e escreve o link no andamento da tarefa do mês.
- **Cada consulta e cada emissão é uma chamada paga** (o `teto_mes` vale): umas 4 a 5 por empresa no mês. A
  demonstração (item 3) não custa nada.
- O comando à parte, pra conferir: `py -3 -m ponte receita parcelas [--demonstracao | --falso] [--sem-enviar] [--empresas N]`.
- **A função do sistema pode ainda não conhecer o pedido** (a publicação dela espera o ok do Samuel). Sem ela, a ponte
  diz no log "falta publicar a nova" e **não consulta nada**: a rodada do dia segue igual, com o mesmo código de saída.
- Esta fila **não escreve código**: testa, instala, roda a demonstração e uma empresa de verdade, e anota.

## Regras (as de sempre)
- **Dado de cliente não sai do PC — nem pra esta conversa.** No registro, só contagens, o código de saída e a hora;
  nunca o valor de uma guia de verdade, o nome, o CNPJ ou o código da empresa. Os CNPJs aparecem nas linhas do log
  da produção: **não copie essas linhas**, só as contagens. (As linhas da **demonstração**, no item 3, são só os dados
  de exemplo do Serpro — o CNPJ `00000000000000` e os valores da documentação — e podem ir inteiras.)
- **Não abra o `C:\ponte-dominio\config.ini`** (nem Read, `type`, `cat` ou `Get-Content`).
- **Repositório público**: nada de host, IP, porta, Engine, nome do banco, usuário, senha, nome de cliente, CNPJ, código
  de empresa ou valor.
- **Não mexa no código** (nem em `ponte/`, nem em `supabase/`, nem nos testes). Se um item falhar por causa do código,
  anote o erro (a mensagem, sem valores) e siga a regra do item: o conserto é do Claude da sessão do Samuel.
- **Não mexa nos estados** (`receita\estado.json`, `receita\parcelas.json`, os pendentes).
- **Não rode nada entre 6h50 e 7h20, nem entre 8h20 e 9h00**: são as tarefas do dia. E, antes dos itens 3 e 4, confira
  que nenhuma tarefa da ponte está rodando: `Get-ScheduledTask -TaskName 'Ponte*' | Select-Object TaskName, State`
  (nenhuma `Running`; se tiver, espere 10 minutos e confira de novo — o PC ligado tarde na segunda roda as tarefas
  perdidas assim que liga).
- Commits em pt-BR.

## 1. O teste
```
git fetch origin --prune
git checkout main
git pull
git checkout -b fila-21-12-parcelamentos
py -3 tests/ponte-receita.test.py
py -3 tests/ponte-parcelas.test.py
py -3 tests/ponte.test.py
```
Os três têm de terminar em "Tudo certo." (o das guias com os casos de 1 a 8: as regras, a primeira rodada, de novo, a
resposta do sistema, a parcela que falta, o teto, a rodada do dia e o `--falso` com a demonstração). Se um não
terminar, **pare aqui**: registro e push.

## 2. Instalar
Da pasta do repositório (como nas outras vezes: `powershell` como administrador, se ele pedir):
```
powershell -NoProfile -ExecutionPolicy Bypass -File ponte\instalar.ps1 -Hora 07:00
```
Anote a última linha que ele mostra. Confira que:
- `C:\ponte-dominio\app\ponte\receita\__init__.py` tem `VERSAO = '0.5.0'` (e o `C:\ponte-dominio\app\ponte\__init__.py`
  segue com `VERSAO = '0.11.1'`);
- `C:\ponte-dominio\app\ponte\receita\parcelas.py` existe;
- as tarefas seguem como antes: a "Ponte Domínio" todo dia às 07:00, a "Ponte Domínio (pedidos)" de 5 em 5 minutos e a
  "Ponte Receita" de segunda a sexta às 08:30.

## 3. A demonstração (sem custo)
Da cópia instalada (`cd C:\ponte-dominio\app` antes):
```
py -3 -m ponte receita parcelas --demonstracao --sem-enviar
```
Anote o código de saída (`$LASTEXITCODE`, deve ser 0) e **copie inteiras as linhas `receita: parcelamentos —` desta
execução** (do log do dia, `C:\ponte-dominio\logs\2026-12-21.log`): são as respostas de exemplo do Serpro, das 8
consultas (`PARCELASPARAGERAR`) e das emissões (`GERARDAS`), e mostram se a ponte lê o formato de verdade. O esperado:
"2 empresa(s) consultada(s): N guia(s) emitida(s), …" com N de 1 a 8 e uma linha "…: <modalidade> AAAA-MM, PDF de N KB"
por guia. Copie também qualquer linha de aviso ou erro da execução (o Serpro pode recusar o corpo do cenário, como em
19/11 nos pagamentos: a mensagem dele vai no log).

**Se sair com código diferente de 0, ou com "0 guia(s) emitida(s)", pare aqui** (não rode o item 4): registro e push.

## 4. Uma empresa de verdade
(Só fora das horas das tarefas: as regras.) Da cópia instalada:
```
py -3 -m ponte receita parcelas --empresas 1
```
Anote o código de saída, a hora do começo e a do fim, e:
- **código 2 com "falta publicar a nova" no log**: a função do sistema ainda não foi publicada. Nada foi consultado nem
  mandado. Anote isso e siga pro item 5 (a rodada das 8h30 de cada dia vai fazer o mesmo, sem erro, até a publicação).
- **código 0**: do log, **só as contagens**, sem o CNPJ:
  - a linha "receita: parcelamentos — N empresa(s) na lista …";
  - a linha "receita: parcelamentos — N empresa(s) consultada(s): N guia(s) emitida(s), N aviso(s), N chamada(s)";
  - a linha "receita: parcelamentos — N pacote(s) no sistema …" (se ela disser que algum espera pra ir de novo, anote
    o porquê que vem entre parênteses, **sem o CNPJ que vem antes dele**);
  - quantas linhas `receita: parcelamentos —` de aviso ou erro a execução teve, e o texto delas **sem o CNPJ**.
- **outro código**: a última linha de erro do log, sem o CNPJ.

## 5. Fim
Commit só deste arquivo (o registro preenchido) e `git push origin fila-21-12-parcelamentos`.

## Registro de progresso
| Data | Item | O que aconteceu |
|---|---|---|
| 21/12/2026 | 1 | Fila achada pelo plantão das 17h08. O ramo saiu da `main` (ed64330). `tests/ponte-receita.test.py`, `tests/ponte-parcelas.test.py` (os casos de 1 a 8) e `tests/ponte.test.py`: "Tudo certo." nos três. |
| 21/12/2026 | 2 | Instalada às 17h13, código 0. A última linha do instalador: "py -3 -m ponte rodar --sem-enviar" (o lembrete de antes da primeira rodada). `ponte\receita\__init__.py` com `VERSAO = '0.5.0'`, `ponte\__init__.py` com `VERSAO = '0.11.1'`, `ponte\receita\parcelas.py` no lugar, e os 71 arquivos `.py` e `.sql` da cópia iguais aos da `main`. As tarefas como antes: a "Ponte Domínio" todo dia às 07:00, a "Ponte Domínio (pedidos)" de 5 em 5 minutos e a "Ponte Receita" de segunda a sexta às 08:30. |
| 21/12/2026 | 3 | Das 17h13min19 às 17h13min34, **código 0**: "2 empresa(s) consultada(s): **8 guia(s) emitida(s)**, 7 aviso(s), 16 chamada(s)". Nenhuma linha de erro. As linhas inteiras estão embaixo da tabela. |
| 21/12/2026 | 4 | Das 17h13min41 às 17h13min54, **código 0**: a função já está publicada. "1 empresa(s) na lista"; "1 empresa(s) consultada(s): **1 guia(s) emitida(s)**, 0 aviso(s), 5 chamada(s)" (a parcela 2026-12 do PARCSN, PDF de 158 KB); "**1 pacote(s) no sistema**", nenhum esperando. **Uma linha de aviso, pra olhar**: "(simples): PARCSN-ESP: a resposta veio sem a lista das parcelas; PERTSN: a resposta veio sem a lista das parcelas; RELPSN: a resposta veio sem a lista das parcelas" (a nota 1, embaixo). Conferir no sistema se o link da guia chegou ao andamento da tarefa do mês. |
| 21/12/2026 | 5 | Commit só deste arquivo e push do ramo. |

### As linhas da demonstração (item 3)
```
17:13:19 receita: parcelamentos — ponte 0.5.0, ambiente de demonstração do Serpro, 21/12/2026 — sem enviar
17:13:19 receita: parcelamentos — 2 empresa(s) na lista
17:13:27 receita: parcelamentos — 00000000000000: a guia da parcela 2023-10 do PARCSN foi emitida (R$ 441,83)
17:13:27 receita: parcelamentos — 00000000000000: a guia da parcela 2023-10 do PARCSN-ESP foi emitida (R$ 3.469,73)
17:13:27 receita: parcelamentos — 00000000000000: a guia da parcela 2023-10 do PERTSN foi emitida (R$ 429,71)
17:13:27 receita: parcelamentos — 00000000000000: a guia da parcela 2023-10 do RELPSN foi emitida (R$ 788,26)
17:13:34 receita: parcelamentos — 00000000000000: a guia da parcela 2023-10 do PARCMEI foi emitida (R$ 53,81)
17:13:34 receita: parcelamentos — 00000000000000: a guia da parcela 2023-01 do PARCMEI-ESP foi emitida (R$ 16,14)
17:13:34 receita: parcelamentos — 00000000000000: a guia da parcela 2023-06 do PERTMEI foi emitida (R$ 68,13)
17:13:34 receita: parcelamentos — 00000000000000: a guia da parcela 2023-10 do RELPMEI foi emitida (R$ 59,48)
17:13:34 receita: parcelamentos — 2 empresa(s) consultada(s): 8 guia(s) emitida(s), 7 aviso(s), 16 chamada(s)
17:13:34 receita: parcelamentos —   00000000000000|mei: PARCMEI 2023-10, PDF de 134 KB
17:13:34 receita: parcelamentos —   00000000000000|mei: PARCMEI-ESP 2023-01, PDF de 134 KB
17:13:34 receita: parcelamentos —   00000000000000|mei: PERTMEI 2023-06, PDF de 133 KB
17:13:34 receita: parcelamentos —   00000000000000|mei: RELPMEI 2023-10, PDF de 134 KB
17:13:34 receita: parcelamentos —   00000000000000|mei: aviso em_atraso (PARCMEI) 2023-04, 2023-05, 2023-06, 2023-07, 2023-08, 2023-09
17:13:34 receita: parcelamentos —   00000000000000|mei: aviso em_atraso (PARCMEI-ESP) 2022-03, 2022-04, 2022-05, 2022-06, 2022-07, 2022-08, 2022-09, 2022-10, 2022-11, 2022-12
17:13:34 receita: parcelamentos —   00000000000000|mei: aviso em_atraso (RELPMEI) 2023-04, 2023-05, 2023-06, 2023-07, 2023-08, 2023-09
17:13:34 receita: parcelamentos —   00000000000000|simples: PARCSN 2023-10, PDF de 159 KB
17:13:34 receita: parcelamentos —   00000000000000|simples: PARCSN-ESP 2023-10, PDF de 160 KB
17:13:34 receita: parcelamentos —   00000000000000|simples: PERTSN 2023-10, PDF de 134 KB
17:13:34 receita: parcelamentos —   00000000000000|simples: RELPSN 2023-10, PDF de 135 KB
17:13:34 receita: parcelamentos —   00000000000000|simples: aviso em_atraso (PARCSN) 2023-04, 2023-05, 2023-06, 2023-07, 2023-08, 2023-09
17:13:34 receita: parcelamentos —   00000000000000|simples: aviso em_atraso (PARCSN-ESP) 2022-11, 2022-12, 2023-01, 2023-02, 2023-03, 2023-04, 2023-05, 2023-06, 2023-07, 2023-08, 2023-09
17:13:34 receita: parcelamentos —   00000000000000|simples: aviso em_atraso (PERTSN) 2020-10, 2020-11, 2020-12, 2021-01, 2021-02, 2021-03, 2021-04, 2021-05, 2021-06, 2021-07, 2021-08, 2021-09, 2021-10, 2021-11, 2021-12, 2022-01, 2022-02, 2022-03, 2022-04, 2022-05, 2022-06, 2022-07, 2022-08, 2022-09, 2022-10, 2022-11, 2022-12, 2023-01, 2023-02, 2023-03, 2023-04, 2023-05, 2023-06, 2023-07, 2023-08, 2023-09
17:13:34 receita: parcelamentos —   00000000000000|simples: aviso em_atraso (RELPSN) 2023-08, 2023-09
17:13:34 receita: parcelamentos — --sem-enviar: nada foi mandado nem lembrado
```

### Notas do item 4
1. **As modalidades sem parcelamento, na produção, vêm num formato que a ponte lê como erro.** As três que a empresa não
   tem responderam sem mensagem conhecida e sem a `listaParcelas`, e o `ler_lista` devolve "erro" (o esperado era
   "nenhum"). O log não guarda a resposta, então falta saber o que ela traz. Pelo código (lido, não testado), enquanto
   for assim: a `descoberta` não fecha, e a empresa tem as quatro modalidades consultadas todo mês; no mês, as três
   voltam a ser perguntadas em cada rodada, até 3 dias com erro (3 chamadas pagas por dia, por empresa), e aí o log diz
   "a guia desta empresa fica pra mão neste mês", **mesmo com a guia já emitida e no sistema**. A empresa sem nenhum
   parcelamento não ganha o aviso `sem_parcelamento`. A rodada das 8h30 de 22/12 passa pela lista inteira.
2. O Python avisou, ao abrir um dos certificados: "PKCS#12 bundle could not be parsed as DER, falling back to parsing as
   BER. In the future, this may become an exception". Hoje funciona; uma versão nova da biblioteca pode recusar.
