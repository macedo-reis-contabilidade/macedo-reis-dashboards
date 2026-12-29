# Fila do Claude Code — 29/12/2026 · instalar a ponte 0.13.1 (as notas de serviço novas do portal) · branch `fila-29-12-nfse-chave`

> **Para o Code do PC do escritório.** **Leia este arquivo inteiro antes de começar.** Faça os itens **inteiros, sem
> parar pra perguntar**: nenhum item precisa do Samuel na frente do PC. Ao terminar: o **Registro de progresso** (fim
> deste arquivo) preenchido, commit e `git push origin fila-29-12-nfse-chave`. **Nunca** push em `main` nem merge pra ela.

## O que é
- Na noite de 08/12/2026 o portal nacional da NFS-e mudou a chave das notas: ela passou a ter letras (o leiaute 1.02). A
  ponte só aceitava números, contava a nota nova como "ilegível" no log e seguia. Resultado: desde 09/12 não entrou nenhuma
  nota emitida no site do portal, tomada ou prestada, de empresa nenhuma, e ninguém ficou sabendo pelo sistema.
- A 0.13.1 aceita a chave nova, lê cada empresa de novo desde o começo **uma vez** (sozinha, na primeira rodada) e manda só as
  notas que faltavam. E o que ela não souber ler passa a avisar, no log e na tela.
- O sistema já está pronto: a função e o banco aceitam a chave nova desde 29/12.
- Esta fila **não escreve código**: conta no log, instala e roda uma vez.

## Regras (as de sempre)
- **Dado de cliente não sai do PC — nem pra esta conversa.** No registro, só contagens do escritório inteiro e o tempo; nunca
  o valor, o nome, o CNPJ, a chave, o número de uma nota ou o começo do id de uma empresa (o que está entre colchetes no log).
- **Não abra o `C:\ponte-dominio\config.ini`** (nem Read, `type`, `cat` ou `Get-Content`).
- **Repositório público**: nada de host, IP, porta, Engine, nome do banco, usuário, senha, nome de cliente, CNPJ, código de
  empresa ou valor.
- **Não mexa no código** (nem em `ponte/`, nem em `supabase/`, nem nos testes) nem no `nfse\estado.json`. Se um item falhar por
  causa do código, anote o erro (a mensagem, sem valores) e siga a regra do item: o conserto é do Claude da sessão do Samuel.
- **Não rode nada entre 6h50 e 7h20, nem entre 8h20 e 9h00**: são as tarefas do dia.
- **O PC ficou uns dias desligado.** Quando ele liga, as tarefas do dia que ficaram pra trás rodam sozinhas, uns minutos
  depois. **Espere as duas acabarem** antes do item 3: a "Ponte Domínio" e a "Ponte Receita" com o estado `Ready`
  (`Get-ScheduledTask -TaskName 'Ponte*'`), e a linha da saída delas no log de hoje. Se alguma não rodou sozinha em 30
  minutos, anote e siga: o item 4 não depende delas.
- Commits em pt-BR.

## 1. O tamanho do que ficou pra trás
Só leitura, nos logs que já estão no PC (`C:\ponte-dominio\logs\2026-12-*.log`). De cada dia de 09/12 em diante, a última linha
do escritório inteiro que começa com `nfse:` e traz "empresa(s) consultada(s)": anote quantas tomadas, quantas prestadas e, no
fim dela, quantas **ilegível(is)** (o dia sem essa palavra é zero). E some, do mês inteiro, quantas linhas `nfse:` dizem
"recusada —", sem copiar nenhuma.

## 2. O teste
```
git fetch origin --prune
git checkout main
git pull
git checkout -b fila-29-12-nfse-chave
py -3 tests/ponte.test.py
py -3 tests/ponte-nfse.test.py
py -3 tests/ponte-pedidos.test.py
```
Os três têm de terminar em "Tudo certo." (o das notas de serviço com o caso "12. a chave com letras"). Se um não terminar,
**pare aqui**: registro e push.

## 3. Instalar
Da pasta do repositório (como nas outras vezes: `powershell` como administrador, se ele pedir):
```
powershell -NoProfile -ExecutionPolicy Bypass -File ponte\instalar.ps1 -Hora 07:00
```
Confira que:
- `C:\ponte-dominio\app\ponte\__init__.py` tem `VERSAO = '0.13.1'`, e que o `nfse.py`, o `nfse_xml.py` e o `nfse_drive.py` da cópia
  são iguais aos da `main` (o `Get-FileHash` de cada um);
- as tarefas seguem como antes: a "Ponte Domínio" todo dia às 07:00, a "Ponte Domínio (pedidos)" de 5 em 5 minutos e a
  "Ponte Receita" de segunda a sexta às 08:30.

## 4. Rodar uma vez
(Só fora das horas das tarefas: as regras. Ela lê as empresas todas desde o começo do ano: pode levar de meia hora a umas duas
horas; comece-a só se der pra terminar antes das 6h50.) **Da cópia instalada**:
```
cd C:\ponte-dominio\app
py -3 -m ponte nfse rodar
```
Anote o código de saída (`$LASTEXITCODE`), a hora do começo e a do fim e, do log do dia, **só as linhas do escritório inteiro**:
- a que diz "a ponte passou a ler a chave com letras … lê cada empresa de novo desde o começo, uma vez" (tem de aparecer);
- a última, "N empresa(s) consultada(s) … N tomada(s) mandada(s) … N prestada(s) mandada(s) … de fora: …" (agora ela tem "que já
  tinha(m) ido" no lugar de quase tudo e, se sobrar algo, "que a ponte não leu");
- "o sistema recebeu N tomada(s): N nova(s) na base, N já estavam …" e a mesma das prestadas;
- "XML — N no Drive (N empresa(s)), … N esperando no PC";
- se houver, a que começa com "ATENÇÃO" (os motivos e quantos: esses podem ir inteiros, porque não têm dado de empresa).

Se sair com 1 porque o Ambiente Nacional parou de responder ou mandou esperar (429), espere 1 hora e rode o mesmo comando de
novo: ela segue de onde parou. De novo sem terminar, anote e siga: a das 7h do dia seguinte continua sozinha.
Se aparecer "o sistema deixou de fora N" ou uma linha "recusada — …", anote quantas e a mensagem, sem o que identifica a empresa.
Volte pra pasta do repositório no fim.

Quem confere as notas no sistema é a sessão do Samuel.

## 5. Fim
Commit só deste arquivo (o registro preenchido) e `git push origin fila-29-12-nfse-chave`.

## Registro de progresso
| Data | Item | O que aconteceu |
|---|---|---|
| 29/12/2026 15:18 | Antes | Peguei a fila no plantão das 15h17. O PC **não** ficou desligado: há log de todos os dias de dezembro até hoje (fora 05, 06, 12, 13, 19 e 20/12), e as duas tarefas do dia rodaram na hora hoje — a "Ponte Domínio" às 07:00 e a "Ponte Receita" às 08:30, as duas com o resultado 0, o estado `Ready` e a linha da saída no log de hoje ("rodada …: foi (HTTP 200)" às 07:13; "receita …: foi (HTTP 200)" às 08:30). |
| 29/12/2026 15:19 | 1 | Nos logs de dezembro, a última linha `nfse:` do escritório inteiro com "empresa(s) consultada(s)" de cada dia (tomadas · prestadas · ilegíveis): 09/12, 2.714 · 1.479 · 3 (a primeira leitura, desde o NSU 0); 10/12, 78 · 0 · 0; 11/12, 2 · 2 · 0; 14/12, 16 · 3 · 9; 15/12, 7 · 2 · 7; 16/12, 14 · 2 · 5; 17/12, 7 · 3 · 9; 18/12, 14 · 2 · 12; 21/12, 28 · 3 · 12; 22/12, 13 · 0 · 1; 23/12, 48 · 0 · 1; 24/12, 4 · 0 · 1; 25/12, 5 · 0 · 5; 26/12, 1 · 0 · 0; 27/12, 4 · 0 · 0; 28/12, 8 · 0 · 0; 29/12 (a das 7h), 11 · 1 · 1. Os dias sem log (os fins de semana de 12-13 e 19-20/12) não têm a linha. Linhas `nfse:` com "recusada —" no mês: **0**. |
| 29/12/2026 15:20 | 2 | Ramo `fila-29-12-nfse-chave` criado da `main` (a8f4e1d). `tests/ponte.test.py`, `tests/ponte-nfse.test.py` (com o caso "12. a chave com letras (o leiaute 1.02)…") e `tests/ponte-pedidos.test.py`: os três terminaram em "Tudo certo.". |
| 29/12/2026 15:21 | 3 | `powershell -NoProfile -ExecutionPolicy Bypass -File ponte\instalar.ps1 -Hora 07:00`: código 0, sem pedir administrador. Conferido: `C:\ponte-dominio\app\ponte\__init__.py` com `VERSAO = '0.13.1'`; o `nfse.py`, o `nfse_xml.py` e o `nfse_drive.py` da cópia iguais aos da `main` pelo `Get-FileHash`. As tarefas seguem como antes: a "Ponte Domínio" todo dia às 07:00, a "Ponte Domínio (pedidos)" de 5 em 5 minutos e a "Ponte Receita" de segunda a sexta às 08:30. |
| 29/12/2026 15:36 | 4 | Da cópia instalada (`C:\ponte-dominio\app`), `py -3 -m ponte nfse rodar`, das 15h21 às 15h36, `$LASTEXITCODE` **0**, numa vez só. Do log, só as linhas do escritório inteiro: "a ponte passou a ler a chave com letras, a das notas emitidas no portal desde 08/12/2026: lê cada empresa de novo desde o começo, uma vez, e manda só as notas que faltavam" (apareceu). "85 empresa(s) consultada(s): 23 pela procuração do escritório, 59 pela do procurador, 3 sem a procuração da NFS-e, 0 com erro; 59 tomada(s) mandada(s) (5 com retenção, 5 emitida(s) depois do mês da competência), 116 cancelamento(s); 26 prestada(s) mandada(s), 130 cancelamento(s) delas; 441 chamada(s) ao ADN em 645 s; de fora: 8615 nota(s) de competência antes da janela, 7 nota(s) em que a empresa não é a tomadora nem a prestadora, 3398 outro(s) evento(s), 7323 que já tinha(m) ido" — sem "que a ponte não leu". "pacote 1 de 1 (85 empresa(s), 85 nota(s)): foi (HTTP 200)". "o sistema recebeu 59 tomada(s): 59 nova(s) na base, 0 já estavam (0 com a competência ou a retenção nova), 2 cancelada(s); 85 cobertura(s) gravada(s); e 26 prestada(s): 26 nova(s) na base, 0 já estavam (0 com a competência ou a retenção nova), 0 cancelada(s)". "XML — 85 no Drive (32 empresa(s)), 0 esperando no PC". **Nenhuma linha "ATENÇÃO"**, nenhuma "o sistema deixou de fora" e nenhuma "recusada —". As 85 linhas por empresa não foram copiadas. Voltei pra pasta do repositório. |
| 29/12/2026 15:38 | 5 | Commit só deste arquivo e push do ramo. |
