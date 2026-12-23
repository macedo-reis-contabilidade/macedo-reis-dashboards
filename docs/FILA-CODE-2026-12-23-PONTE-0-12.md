# Fila do Claude Code — 23/12/2026 · instalar a ponte 0.12.0 (o S-2206 de cada empresa) · branch `fila-23-12-ponte-0-12`

> **Para o Code do PC do escritório.** **Leia este arquivo inteiro antes de começar.** Faça os itens **inteiros, sem
> parar pra perguntar**: nenhum item precisa do Samuel na frente do PC. Ao terminar: o **Registro de progresso** (fim
> deste arquivo) preenchido, commit e `git push origin fila-23-12-ponte-0-12`. **Nunca** push em `main` nem merge pra ela.

## O que é
- A tua fila de ontem (`docs/FILA-CODE-2026-12-22-S2206.md`) fez a ponte 0.12.0: o `dp_esocial.sql` conta, por empresa,
  quem já está com a Jornada eSocial nova, quem segue com a antiga, quem já tem o S-2206 aceito e quem tem um S-2206 em
  aberto. Faltava o sistema guardar os quatro números. Desde hoje ele guarda: o banco tem as colunas, a função as recebe e
  a tela Escala 6x1 mostra o que falta em cada empresa.
- Esta fila **não escreve código**: testa, instala e roda uma vez.

## Regras (as de sempre)
- **Dado de cliente não sai do PC — nem pra esta conversa.** No registro, só contagens do escritório inteiro e o tempo;
  nunca o valor, o nome, o CNPJ ou o código de uma empresa.
- **Não abra o `C:\ponte-dominio\config.ini`** (nem Read, `type`, `cat` ou `Get-Content`).
- **Repositório público**: nada de host, IP, porta, Engine, nome do banco, usuário, senha, nome de cliente, CNPJ, código de
  empresa ou valor.
- **Não mexa no código** (nem em `ponte/`, nem em `supabase/`, nem nos testes) nem nos arquivos de estado
  (`nfse\estado.json` e os outros). Se um item falhar por causa do código, anote o erro (a mensagem, sem valores) e siga a
  regra do item: o conserto é do Claude da sessão do Samuel.
- **Não rode nada entre 6h50 e 7h20, nem entre 8h20 e 9h00**: são as tarefas do dia. O item 3 leva uns 20 a 40 minutos:
  comece-o só se der pra terminar fora dessas horas, senão pule e registre (a tarefa das 7h faz a mesma leitura).
- Se houver outra fila tua no meio (a das notas fora da escrita), termine ela antes: as duas leem o Domínio.
- Commits em pt-BR.

## 1. O teste
```
git fetch origin --prune
git checkout main
git pull
git checkout -b fila-23-12-ponte-0-12
py -3 tests/ponte.test.py
py -3 tests/ponte-pedidos.test.py
```
Os dois têm de terminar em "Tudo certo.". Se um não terminar, **pare aqui**: registro e push.

## 2. Instalar
Da pasta do repositório (como nas outras vezes: `powershell` como administrador, se ele pedir):
```
powershell -NoProfile -ExecutionPolicy Bypass -File ponte\instalar.ps1 -Hora 07:00
```
Anote a última linha que ele mostra. Confira que:
- `C:\ponte-dominio\app\ponte\__init__.py` tem `VERSAO = '0.12.0'` e o `C:\ponte-dominio\app\ponte\consultas\dp_esocial.sql`
  é igual ao da `main` (o `Get-FileHash` dos dois);
- as tarefas seguem como antes: a "Ponte Domínio" todo dia às 07:00, a "Ponte Domínio (pedidos)" de 5 em 5 minutos e a
  "Ponte Receita" de segunda a sexta às 08:30.

## 3. Rodar uma vez
(Só fora das horas das tarefas: as regras.)
1. `py -3 -m ponte rodar --meses 14` **da cópia instalada** (a da tarefa): `cd C:\ponte-dominio\app` antes. Anote o código
   de saída (`$LASTEXITCODE`), a hora do começo e a do fim e, do log do dia (`C:\ponte-dominio\logs\AAAA-MM-DD.log`), **só
   as linhas sem empresa**: a "lido: …" (deve ter "os prazos do DP de N empresa(s)"), a "o pacote vai com N MB" e a
   resposta da função ("rodada …: foi (HTTP 200)").
2. Se aparecer `[ERRO]`, um bloco no `faltou` ou o envio recusado (HTTP 4xx), anote a mensagem (sem dado de cliente) e siga
   pro item 4.

Quem confere os números no sistema é a sessão do Samuel.

## 4. Fim
Commit só deste arquivo (o registro preenchido) e `git push origin fila-23-12-ponte-0-12`.

## Registro de progresso
| Data | Item | O que aconteceu |
|---|---|---|
| 23/12/2026 | Antes | A fila das notas fora da escrita terminou antes, às 10h37 (o ramo `fila-23-12-notas-fora`): as duas leem o Domínio. |
| 23/12/2026 | 1 | `git checkout -b fila-23-12-ponte-0-12` a partir da `main` de agora. `py -3 tests/ponte.test.py` e `py -3 tests/ponte-pedidos.test.py`: os dois terminaram em "Tudo certo.". |
| 23/12/2026 | 2 | `powershell -NoProfile -ExecutionPolicy Bypass -File ponte\instalar.ps1 -Hora 07:00`, sem pedir administrador: código 0. A última linha é a de sempre, "py -3 -m ponte rodar --sem-enviar", da nota do que fazer antes da primeira rodada. Conferido: o `C:\ponte-dominio\app\ponte\__init__.py` tem `VERSAO = '0.12.0'`; o `Get-FileHash` do `dp_esocial.sql` instalado é igual ao da `main`; as tarefas seguem como antes, a "Ponte Domínio" todo dia às 07:00, a "Ponte Domínio (pedidos)" de 5 em 5 minutos e a "Ponte Receita" de segunda a sexta às 08:30, as três prontas. |
| 23/12/2026 | 3 | `py -3 -m ponte rodar --meses 14` da cópia instalada (`C:\ponte-dominio\app`): começo 10h39, fim 11h03, `$LASTEXITCODE` 0. Do log do dia, só as linhas sem empresa: "lido: 474 empresa(s) (119 ativa(s)), 6636 linha(s) mensal(is) de 2025-11 a 2026-12; o andamento de 368 empresa(s); o encerramento de 2024 e 2025; as jornadas de 47 empresa(s) (102 grupo(s), 260 empregado(s)); **os prazos do DP de 81 empresa(s)**", "o pacote vai com 2.7 MB" e "rodada d387a8a8: foi (HTTP 200)". Nenhum `[ERRO]`, nenhum bloco no `faltou` e nenhum envio recusado. A leitura do Domínio foi até 10h54; o resto da rodada (as notas e as NFS-e) foi até 11h03. |
| 23/12/2026 | 4 | Commit só deste arquivo e `git push origin fila-23-12-ponte-0-12`. Quem confere os quatro números do S-2206 no sistema é a sessão do Samuel. |
