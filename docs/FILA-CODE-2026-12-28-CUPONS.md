# Fila do Claude Code — 28/12/2026 · instalar a ponte 0.13.0 (as notas fora da escrita) · branch `fila-28-12-cupons`

> **Para o Code do PC do escritório.** **Leia este arquivo inteiro antes de começar.** Faça os itens **inteiros, sem
> parar pra perguntar**: nenhum item precisa do Samuel na frente do PC. Ao terminar: o **Registro de progresso** (fim
> deste arquivo) preenchido, commit e `git push origin fila-28-12-cupons`. **Nunca** push em `main` nem merge pra ela.
> Se a fila da venda até ontem (`docs/FILA-CODE-2026-12-28-VENDAS-ATE-ONTEM.md`) ainda não começou, **faça esta antes**; se
> ela está no meio, termine ela primeiro (as duas leem o Domínio).

## O que é
- A tua fila de 23/12 (`docs/FILA-CODE-2026-12-23-NOTAS-FORA.md`) achou 97 cupons de outubro e novembro que a Domínio
  Atendimento tinha baixado e que ficaram de fora da escrita. O Samuel quis a conferência automática: a ponte 0.13.0 faz essa
  conta todo dia, no fim da tarefa das 7h (`ponte/catalogo.py` e as consultas `ponte/consultas/catalogo_*.sql`, que saíram dos
  teus rascunhos). O sistema já está pronto pra receber: a função no ar, o banco e as telas.
- Esta fila **não escreve código**: testa no Domínio de verdade sem mandar, instala e roda uma vez.

## Regras (as de sempre)
- **Dado de cliente não sai do PC — nem pra esta conversa.** No registro, só contagens do escritório inteiro e o tempo;
  nunca o valor, o nome, o CNPJ, a chave ou o código de uma empresa. O log do dia tem uma linha por empresa, pelo código:
  essas linhas **não** se copiam.
- **Não abra o `C:\ponte-dominio\config.ini`** (nem Read, `type`, `cat` ou `Get-Content`).
- **Repositório público**: nada de host, IP, porta, Engine, nome do banco, usuário, senha, nome de cliente, CNPJ, código de
  empresa ou valor.
- **Não mexa no código** (nem em `ponte/`, nem em `supabase/`, nem nos testes) nem nos arquivos de estado. Se um item falhar
  por causa do código, anote o erro (a mensagem, sem valores) e siga a regra do item: o conserto é do Claude da sessão do
  Samuel.
- **Não rode nada entre 6h50 e 7h20, nem entre 8h20 e 9h00**: são as tarefas do dia. Os itens 2 e 4 levam uns 10 a 15 minutos
  cada: comece cada um só se der pra terminar fora dessas horas.
- Commits em pt-BR.

## 1. O teste
```
git fetch origin --prune
git checkout main
git pull
git checkout -b fila-28-12-cupons
py -3 tests/ponte.test.py
py -3 tests/ponte-pedidos.test.py
py -3 tests/ponte-catalogo.test.py
```
Os três têm de terminar em "Tudo certo.". Se um não terminar, **pare aqui**: registro e push.

## 2. A conta no Domínio de verdade, sem mandar
Da pasta do repositório:
```
py -3 -m ponte catalogo rodar --sem-enviar
```
Ela pede ao sistema a lista (na primeira vez, os três últimos meses fechados de cada empresa: 09, 10 e 11/2026), lê e compara.
Do log do dia (`C:\ponte-dominio\logs\AAAA-MM-DD.log`), anote só as linhas do escritório inteiro: "N empresa(s), N mês(es) a
ler" e a última, "N nota(s) no catálogo, N na escrita, N a importar e N de fora (N de venda), em N s". E conte, das linhas por
empresa, sem copiar nenhuma: em quantas empresas aparece "DE FORA", e quantas notas de fora são de cada mês (09, 10 e 11).

**Confira com o teu estudo de 23/12**: lá eram 5 cupons de 10/2026 e 92 de 11/2026, em 4 empresas. Hoje podem ser menos (alguém
importou depois) e pode aparecer 09/2026, que o estudo não olhou.
- Se 10 e 11/2026 deram até o que o estudo achou, siga.
- Se deram **mais** que o estudo, ou se 09/2026 deu mais de 200, **não instale**: veja no PC o porquê (três notas de cada caso
  bastam: o tipo, a data, a situação na escrita, o que o XML diz), anote a causa em palavras, sem dado de empresa, e pare
  (registro e push).
- Se a leitura de alguma empresa deu erro, anote o tipo do erro e em quantas; com até 3, siga.

## 3. Instalar
Da pasta do repositório (como nas outras vezes: `powershell` como administrador, se ele pedir):
```
powershell -NoProfile -ExecutionPolicy Bypass -File ponte\instalar.ps1 -Hora 07:00
```
Confira que:
- `C:\ponte-dominio\app\ponte\__init__.py` tem `VERSAO = '0.13.0'`, e que o `C:\ponte-dominio\app\ponte\catalogo.py` e os quatro
  `C:\ponte-dominio\app\ponte\consultas\catalogo_*.sql` são iguais aos da `main` (o `Get-FileHash` de cada um);
- as tarefas seguem como antes: a "Ponte Domínio" todo dia às 07:00, a "Ponte Domínio (pedidos)" de 5 em 5 minutos e a
  "Ponte Receita" de segunda a sexta às 08:30.

## 4. Rodar uma vez, mandando
(Só fora das horas das tarefas: as regras.) **Da cópia instalada**, só esta etapa, sem a rodada inteira:
```
cd C:\ponte-dominio\app
py -3 -m ponte catalogo rodar
```
Anote o código de saída (`$LASTEXITCODE`: tem de ser 0), a hora do começo e a do fim e, do log do dia, só as linhas sem empresa:
a lista, o total e a resposta do sistema ("pacote 1 de N: N mês(es) de N empresa(s) gravado(s); de fora da escrita, N nota(s), N
nova(s)…"). Se aparecer "o sistema deixou de fora N" ou uma linha "recusada — …", anote quantas e a mensagem **sem o código da
empresa**. Volte pra pasta do repositório no fim.

Quem confere as telas e a sugestão no sistema é a sessão do Samuel. Amanhã, às 7h, a etapa já roda sozinha, no fim da tarefa.

## 5. Fim
Commit só deste arquivo (o registro preenchido) e `git push origin fila-28-12-cupons`.

## Registro de progresso
| Data | Item | O que aconteceu |
|---|---|---|
| 29/12/2026 10:51 | Antes | Peguei a fila no plantão das 10h50. A da venda até ontem (`FILA-CODE-2026-12-28-VENDAS-ATE-ONTEM.md`) ainda não tinha começado, então fiz esta antes, como ela manda. |
| 29/12/2026 10:52 | 1 | Ramo `fila-28-12-cupons` criado da `main` (0f34650). `tests/ponte.test.py`, `tests/ponte-pedidos.test.py` e `tests/ponte-catalogo.test.py`: os três terminaram em "Tudo certo.". |
| 29/12/2026 11:02 | 2 | Da pasta do repositório, `py -3 -m ponte catalogo rodar --sem-enviar`, das 10h53 às 11h02, código 0. O log: "88 empresa(s), 259 mês(es) a ler" e "86242 nota(s) no catálogo, 86117 na escrita, 0 a importar e 125 de fora (100 de venda), em 545 s". Por empresa (as linhas não foram copiadas): "DE FORA" em 4 empresas; as notas de fora são 28 de 09/2026, 5 de 10/2026 e 92 de 11/2026. Nenhuma empresa deu erro nem ficou sem o CNPJ. **Igual ao estudo de 23/12**: lá eram 5 de 10/2026 e 92 de 11/2026, em 4 empresas. Ninguém importou nada depois. As 28 de 09/2026 o estudo não olhava, e ficam abaixo do limite de 200. Então segui. Das 125 de fora, 25 não são de venda; o log não diz de que mês elas são. |
| 29/12/2026 11:03 | 3 | `powershell -NoProfile -ExecutionPolicy Bypass -File ponte\instalar.ps1 -Hora 07:00`: código 0, sem pedir administrador. Conferido: `C:\ponte-dominio\app\ponte\__init__.py` com `VERSAO = '0.13.0'`; o `catalogo.py` e os quatro `consultas\catalogo_*.sql` (chaves, escrita, saidas, xml) iguais aos da `main` pelo `Get-FileHash`. As tarefas seguem como antes: a "Ponte Domínio" todo dia às 07:00, a "Ponte Domínio (pedidos)" de 5 em 5 minutos e a "Ponte Receita" de segunda a sexta às 08:30. |
| 29/12/2026 11:12 | 4 | Da cópia instalada (`C:\ponte-dominio\app`), `py -3 -m ponte catalogo rodar`, das 11h03 às 11h12, `$LASTEXITCODE` 0. O log: "88 empresa(s), 259 mês(es) a ler", "86242 nota(s) no catálogo, 86117 na escrita, 0 a importar e 125 de fora (100 de venda), em 535 s", "pacote 1 de 1 (88 empresa(s)): foi (HTTP 200)" e "pacote 1 de 1 (88 empresa(s)): 259 mês(es) de 88 empresa(s) gravado(s); de fora da escrita, 125 nota(s), 125 nova(s); 0 saiu(íram) da lista". Nenhuma linha "o sistema deixou de fora" nem "recusada". Voltei pra pasta do repositório. |
| 29/12/2026 11:13 | 5 | Commit só deste arquivo e push do ramo. |
