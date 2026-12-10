# Fila do Claude Code — 10/12/2026 · a ponte 0.11.1 (o 409 do Cloudflare não apaga mais nada) e os 25 XML de volta · branch `fila-10-12-ponte-0-11-1`

> **Para o Code do PC do escritório.** **Leia este arquivo inteiro antes de começar.** Faça os itens **inteiros, sem
> parar pra perguntar**: nenhum item precisa do Samuel na frente do PC. Ao terminar: o **Registro de progresso** (fim
> deste arquivo) preenchido, commit e `git push origin fila-10-12-ponte-0-11-1`. **Nunca** push em `main` nem merge pra
> ela.

## O que é
- O que tu achaste na fila de hoje (`docs/FILA-CODE-2026-12-10-DP-INSTALAR.md`, o último item do registro): às 18h29, um
  pedido dos XML das NFS-e voltou "HTTP 409 — error code: 1001", que é do Cloudflare, na frente da função, e não dela.
  A ponte lia todo 4xx como recusa e apagou os 25 XML do PC. **Conferido no sistema:** são 25 NFS-e tomadas de uma
  empresa só, todas no banco e só elas sem o XML no Drive (as outras notas da ponte estão todas com o XML lá).
- **A 0.11.1, na `main`** (`ponte/envio.py`, `ponte/receita/sistema.py`): é recusa só o 4xx da própria função (o JSON
  com o `erro`), o 401 e o 403 (a chave) e o 413 (grande demais). O outro 4xx (o texto do Cloudflare, o gateway) é
  passageiro e vai como o 5xx: tenta de novo e, sem ir, fica pra próxima rodada. Vale pra todo envio da ponte (o pacote
  do Domínio e os pendentes, a Receita, os relatórios, as notas, a SEDIF, as NFS-e e os XML), na tua sugestão.
- **E o `--empresa`** em `py -3 -m ponte nfse rodar`: só a empresa cujo id no sistema começa assim (os 8 do log, entre
  colchetes, bastam), lida de novo desde o NSU 0. As notas dela vão de novo (o sistema já as tem: "já estavam"), o XML
  de cada uma volta pro Drive (o que já está lá fica, a função confere pela chave) e o estado das outras não muda. É o
  teu "ler essa empresa de novo desde o NSU 0".
- Esta fila **não escreve código**: testa, instala, lê a empresa dos 25 de novo e anota.

## Regras (as de sempre)
- **Dado de cliente não sai do PC — nem pra esta conversa.** No registro, só contagens e o tempo; nunca o valor, o
  nome, o CNPJ, o código da empresa **nem o começo do id dela** (o do log).
- **Não abra o `C:\ponte-dominio\config.ini`** (nem Read, `type`, `cat` ou `Get-Content`).
- **Repositório público**: nada de host, IP, porta, Engine, nome do banco, usuário, senha, nome de cliente, CNPJ, código
  de empresa ou valor.
- **Não mexa no código** (nem em `ponte/`, nem em `supabase/`, nem nos testes). Se um item falhar por causa do código,
  anote o erro (a mensagem, sem valores) e siga a regra do item: o conserto é do Claude da sessão do Samuel.
- **Não mexa no `nfse\estado.json`** nem nos outros estados: o `--empresa` faz o que precisa.
- **Não rode nada entre 6h50 e 7h20, nem entre 8h20 e 9h00**: são as tarefas do dia. O item 3 leva uns 5 a 15 minutos
  (uma empresa no Ambiente Nacional e os XML dela pro Drive): comece-o só se der pra terminar fora dessas horas, senão
  pule e registre (fica pro Claude da sessão do Samuel mandar de novo).
- Commits em pt-BR.

## 1. O teste
```
git fetch origin --prune
git checkout main
git pull
git checkout -b fila-10-12-ponte-0-11-1
py -3 tests/ponte.test.py
py -3 tests/ponte-nfse.test.py
py -3 tests/ponte-pedidos.test.py
```
Os três têm de terminar em "Tudo certo." (o da ponte com as linhas "o 409 em texto (o Cloudflare na frente da
função…)"; o das NFS-e com o caso "4b. --empresa"). Se um não terminar, **pare aqui**: registro e push.

## 2. Instalar
Da pasta do repositório (como nas outras vezes: `powershell` como administrador, se ele pedir):
```
powershell -NoProfile -ExecutionPolicy Bypass -File ponte\instalar.ps1 -Hora 07:00
```
Anote a última linha que ele mostra. Confira que:
- `C:\ponte-dominio\app\ponte\__init__.py` tem `VERSAO = '0.11.1'`;
- as tarefas seguem como antes: a "Ponte Domínio" todo dia às 07:00, a "Ponte Domínio (pedidos)" de 5 em 5 minutos e a
  "Ponte Receita" de segunda a sexta às 08:30.

## 3. Os 25 XML de volta
(Só fora das horas das tarefas: as regras.)
1. No log de hoje (`C:\ponte-dominio\logs\2026-12-10.log`), ache a linha do 409: ela começa com
   `nfse: XML [` e tem `o sistema recusou 25 XML (HTTP 409`. Os 8 caracteres entre os colchetes são o começo do id da
   empresa no sistema. **Não os escreva no registro, no commit nem nesta conversa.**
2. Da cópia instalada (`cd C:\ponte-dominio\app` antes):
   ```
   py -3 -m ponte nfse rodar --empresa <os 8 caracteres>
   ```
   Anote o código de saída (`$LASTEXITCODE`), a hora do começo e a do fim e, do log do dia, **só as contagens**, sem o
   que está entre colchetes:
   - a linha "nfse: … empresa(s) consultada(s): …" (deve ser 1);
   - a linha "nfse: o sistema recebeu N tomada(s): 0 nova(s) na base, N já estavam …" (as notas dela, que o sistema
     já tem);
   - a linha "nfse: XML — N no Drive (1 empresa(s)), … 0 esperando no PC" (deve dizer "0 esperando no PC").
3. Se sair com 2 dizendo "nenhuma empresa da lista" ou "use mais letras", anote a frase (sem o id) e siga pro item 4.
   Se o ADN não responder (o log diz "o ADN não respondeu"), espere 10 minutos e rode o comando do passo 2 mais uma vez;
   de novo sem resposta, anote e siga: o Claude da sessão do Samuel manda de novo.

## 4. Fim
Commit só deste arquivo (o registro preenchido) e `git push origin fila-10-12-ponte-0-11-1`.

## Registro de progresso
| Data | Item | O que aconteceu |
|---|---|---|
| 10/12/2026 | 1 | Fila achada pelo plantão das 19h16. O ramo saiu da `main` (a8e10c3). `tests/ponte.test.py` (com as duas linhas do 409 em texto), `tests/ponte-nfse.test.py` (com o caso "4b. --empresa" e o 409 em texto que deixa o XML no PC) e `tests/ponte-pedidos.test.py`: "Tudo certo." nos três. |
| 10/12/2026 | 2 | Instalada às 19h18, código 0. A última linha do instalador: "py -3 -m ponte rodar --sem-enviar" (o lembrete de antes da primeira rodada). `VERSAO = '0.11.1'`, os arquivos da cópia iguais aos da `main` e o `nfse\estado.json` intacto na instalação. As tarefas como antes: a "Ponte Domínio" todo dia às 07:00, a "Ponte Domínio (pedidos)" de 5 em 5 minutos e a "Ponte Receita" de segunda a sexta às 08:30. |
| 10/12/2026 | 3 | `nfse rodar --empresa` da cópia instalada, das 19h18 às 19h20, **código 0**, nenhum erro nem aviso. "1 empresa(s) consultada(s)", 78 tomadas mandadas e nenhuma prestada; "o sistema recebeu 78 tomada(s): 0 nova(s) na base, 78 já estavam"; **"XML — 78 no Drive (1 empresa(s)), 0 esperando no PC"**. Os 25 do 409 estão entre as 78; os outros já estavam lá. Conferir no sistema se as 25 ganharam o `xml_drive`. |
