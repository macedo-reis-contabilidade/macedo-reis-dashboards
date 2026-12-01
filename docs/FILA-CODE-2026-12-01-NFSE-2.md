# Fila do Claude Code — 01/12/2026 (2) · o teste da busca das NFS-e no ADN, de novo · branch `fila-01-12-nfse-2`

> **Para o Code do PC do escritório.** **Leia este arquivo inteiro antes de começar.** Faça os itens **inteiros, sem
> parar pra perguntar**: nenhum item precisa do Samuel na frente do PC. Ao terminar: o **Registro de progresso** (fim
> deste arquivo) preenchido, commit e `git push origin fila-01-12-nfse-2`. **Nunca** push em `main` nem merge pra ela.

## O que é
- A continuação da fila `docs/FILA-CODE-2026-12-01-NFSE.md` (a branch `fila-01-12-nfse`, já lida). Lá, o ensaio passou
  (o certificado do procurador foi aceito nas 3 empresas), e a rodada de todas caiu entre a 21ª e a 30ª empresa: o ADN
  fechou a conexão sem responder (`http.client.RemoteDisconnected`), o `_abrir` não tratava isso, e nada ficou gravado.
- **O conserto, na `main`** (o rascunho `ponte/rascunhos/nfse_teste.py` e o teste dele), como o registro sugeriu:
  - a conexão sem resposta (a que cai, o tempo esgotado, a rede fora) vira "o ADN fora", que ganha uma nova tentativa
    depois de 5 segundos, como o 5xx;
  - sem resposta em **3 empresas seguidas**, a parte 1 para sozinha, e o bloco **PARA O REGISTRO** sai mesmo assim, com
    "(parou no meio: o ADN não respondeu em 3 empresas seguidas)" na primeira linha;
  - a cobertura é gravada **empresa a empresa** em `C:\ponte-dominio\nfse-teste\` (fora do repositório): uma queda no
    meio não perde o que já foi perguntado, e a regra da 1 hora passa a valer pras perguntadas;
  - um erro que o rascunho não previu, na parte 1 ou numa empresa da parte 2, também não derruba o teste: o bloco sai
    com o que já foi feito e diz onde parou (o tipo do erro, sem nada da empresa).

## Regras (as de sempre)
- **Não abra o `C:\ponte-dominio\config.ini`** (nem Read, `type`, `cat` ou `Get-Content`), nem os `.pfx`. O rascunho lê
  o que precisa pelo `ponte.config`, como a ponte.
- **Não rode nada entre 6h50 e 7h20, nem entre 8h20 e 9h00**: são as duas tarefas do dia.
- **Não rode a ponte da Receita** (nem `receita rodar`, nem `receita conferir`), nem o `py -3 -m ponte rodar`. Só o
  teste do item 1 e o rascunho do item 2.
- **Repositório público**: nada de nome de cliente, CNPJ, chave de nota, número de nota ou valor. No registro, **só o
  bloco PARA O REGISTRO** e as linhas que a tela mostra antes dele (já saem só com totais).
- **Não mexa no código.** Se um item falhar por causa do código, anote o erro (sem dado de cliente) e pare: o conserto
  é do Claude da sessão do Samuel.
- Commits em pt-BR.

## 1. O teste do rascunho
```
git fetch origin --prune
git checkout main
git pull
git checkout -b fila-01-12-nfse-2
py -3 tests/ponte-nfse-teste.test.py
```
Tem de terminar em "Tudo certo." (agora com a seção "A conexão que o ADN fecha sem responder"). Se não terminar,
**pare aqui**: registro e push.

## 2. A cobertura de todas e as 3 com mais notas a fundo — **só depois das 10h45**
As empresas da rodada que caiu foram perguntadas entre 09h39 e 09h41, e sem documento novo a API pede 1 hora antes de
perguntar de novo pela mesma empresa. **Não rode antes das 10h45**: se o plantão chegar antes, espere dar a hora.

Da pasta do repositório:
```
py -3 ponte\rascunhos\nfse_teste.py
```
Leva uns 5 a 15 minutos. O aviso do `cryptography` ao abrir o `.pfx` ("PKCS#12 bundle could not be parsed as DER…")
é esperado, não é erro. Anote o código de saída, as linhas antes do bloco (`certificados: …`, a das empresas e as de
"… N de 102 empresas") e copie o bloco **PARA O REGISTRO** inteiro pro registro (com as linhas de "as respostas
diferentes que a API deu").

- Se o bloco disser "(parou no meio: …)" — o ADN sem responder, ou a API mandando esperar (429) duas vezes —, **não
  rode de novo**: anote e siga pro item 3. Quem decide a próxima vez é o Claude da sessão do Samuel.
- Se o rascunho cair sem o bloco (código de saída diferente de 0 e sem "PARA O REGISTRO"), anote o erro, sem nada de
  cliente, e siga pro item 3.

## 3. Fim
Commit deste arquivo (o registro preenchido) e `git push origin fila-01-12-nfse-2`.

## Registro de progresso
| Data | Item | O que aconteceu |
|---|---|---|
