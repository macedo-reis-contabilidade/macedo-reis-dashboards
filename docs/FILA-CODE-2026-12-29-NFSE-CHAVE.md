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
