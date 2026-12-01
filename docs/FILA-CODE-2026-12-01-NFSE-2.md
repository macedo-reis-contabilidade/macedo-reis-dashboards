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
| 01/12/2026 | 1 | Feito às 10h39, pelo plantão de hora em hora (a fila chegou à `main` às 10h11): `git fetch --prune`, `main` atualizada (em `355d99e`), a branch `fila-01-12-nfse-2`. `py -3 tests/ponte-nfse-teste.test.py` terminou em **"Tudo certo."**, com o código 0, em 3 s, já com a seção "A conexão que o ADN fecha sem responder (01/12/2026, a 21ª empresa)". As três mensagens novas do rascunho que vão pra tela ou pro log dizem só o número de empresas seguidas sem resposta e o tipo do erro: nada da empresa. |
| 01/12/2026 | 2 | O comando esperou dar 10h46, como a fila manda, e rodou `py -3 ponte\rascunhos\nfse_teste.py` das **10h46m00s às 10h51m23s**, com o código **0** e o bloco inteiro. Veio o aviso esperado do `cryptography` ao abrir o `.pfx`. As linhas antes do bloco: `certificados: escritorio e procurador` · `102 empresa(s) com CNPJ; a procuração da Receita: 58 pro CPF do procurador, 24 pro CNPJ do escritório` · `… 10 de 102 empresas` e assim de 10 em 10 até `… 100 de 102 empresas` · `parte 2: empresa A…`, `parte 2: empresa B…` e `parte 2: empresa C…`. **PARA O REGISTRO (só totais)**, como saiu: `parte 1: 102 empresa(s) consultada(s)` · `com nota: 83 (o primeiro lote cheio, 50: 58)` · `a API respondeu sem nota: 0` · `aceitas pelo certificado do escritório: 24 · pelo do procurador: 59` · `recusadas pelos dois (sem a procuração da NFS-e, ao que parece): 19` · `erro: 0 · o ADN fora: 0 · limite: 0` · `empresa A: 45 lote(s), 2246 documento(s) — 1564 NFS-e, 682 evento(s) (101101: 12, 105102: 670), 0 outro(s), 0 ilegível(is); leu até o fim` · `emitidas de 2023-11 a 2026-11` · `o papel da empresa: prestador: 1446, tomador: 118` · `tomadas por ano da competência: 2023: 6, 2024: 37, 2025: 36, 2026: 39` · `tomadas emitidas depois do fim do mês da competência: até 5 dias: 2, 16 a 31 dias: 2` · `tomadas que chegaram ao ADN depois do fim do mês da competência: até 5 dias: 1, 6 a 15 dias: 3, 16 a 31 dias: 4, 61 a 180 dias: 2, mais de 180 dias: 67` · `tomadas com retenção: 0 (nenhuma)` · `tpRetISSQN nas tomadas: 1: 118 · tpRetPisCofins: -: 114, 0: 4` · `empresa B: 3 lote(s), 129 documento(s) — 120 NFS-e, 9 evento(s) (101101: 9), 0 outro(s), 0 ilegível(is); leu até o fim` · `emitidas de 2023-10 a 2026-11` · `o papel da empresa: tomador: 120` · `tomadas por ano da competência: 2023: 6, 2024: 32, 2025: 25, 2026: 57` · `tomadas emitidas depois do fim do mês da competência: até 5 dias: 35, 6 a 15 dias: 16, 16 a 31 dias: 1, 32 a 60 dias: 2` · `tomadas que chegaram ao ADN depois do fim do mês da competência: até 5 dias: 27, 6 a 15 dias: 20, 16 a 31 dias: 1, 32 a 60 dias: 2, 61 a 180 dias: 4` · `tomadas com retenção: 9 (total retido: 9)` · `tpRetISSQN nas tomadas: 1: 120 · tpRetPisCofins: -: 106, 0: 12, 2: 2` · `empresa C: 3 lote(s), 115 documento(s) — 94 NFS-e, 21 evento(s) (101101: 2, 105102: 19), 0 outro(s), 0 ilegível(is); leu até o fim` · `emitidas de 2023-11 a 2026-11` · `o papel da empresa: tomador: 94` · `tomadas por ano da competência: 2023: 4, 2024: 26, 2025: 13, 2026: 51` · `tomadas emitidas depois do fim do mês da competência: 6 a 15 dias: 8, 16 a 31 dias: 3` · `tomadas que chegaram ao ADN depois do fim do mês da competência: até 5 dias: 1, 6 a 15 dias: 3, 16 a 31 dias: 7, 61 a 180 dias: 3, mais de 180 dias: 35` · `tomadas com retenção: 0 (nenhuma)` · `tpRetISSQN nas tomadas: 1: 94 · tpRetPisCofins: -: 71, 0: 18, 2: 5` · `chamadas ao ADN: 177, em 127 s de resposta (0.7 s por chamada); o teste levou 320 s`. **As respostas diferentes que a API deu (a forma, sem valores)**: (1) `{"status": 200, "tipo": "application/json", "chaves": ["Alertas", "DataHoraProcessamento", "Erros", "LoteDFe", "StatusProcessamento", "TipoAmbiente", "TipoConsulta", "VersaoAplicativo"], "situacao": "DOCUMENTOS_LOCALIZADOS", "item": ["ArquivoXml", "ChaveAcesso", "DataHoraGeracao", "NSU", "TipoDocumento"], "erros": [], "classe": "docs", "via": "procurador"}` · (2) `{"status": 400, "tipo": "application/json", "chaves": ["Alertas", "DataHoraProcessamento", "Erros", "LoteDFe", "StatusProcessamento", "TipoAmbiente", "TipoConsulta", "VersaoAplicativo"], "situacao": "REJEICAO", "item": null, "erros": [["E2245", "Não há procuração da inscrição … para a inscrição …."], ["E2245", "Não há procuração da inscrição … para a inscrição …."]], "classe": "recusada", "via": "escritorio"}` · (3) `{"status": 0, "tipo": "(sem resposta: RemoteDisconnected)", "chaves": null, "situacao": null, "item": null, "erros": [], "classe": "fora", "via": "procurador"}`. A última linha: `(a cobertura de cada empresa ficou em C:\ponte-dominio\nfse-teste, fora do repositório)`. **A conexão que caiu voltou na nova tentativa**: a forma (3), a mesma da fila anterior, apareceu de novo, mas o bloco diz `o ADN fora: 0` e não diz "(parou no meio: …)". O conserto fez o que devia: a rodada foi até o fim e nada precisou rodar de novo. |
| 01/12/2026 | 3 | Feito: o commit deste arquivo e `git push origin fila-01-12-nfse-2`. |
| 01/12/2026 | Conferência (sessão do Samuel) | Conferido às 11h34: o registro está completo (o código 0, o bloco inteiro, sem "parou no meio"). A cobertura: das 102 empresas, 83 com a API respondendo (24 pelo certificado do escritório e 59 pelo do procurador), todas com nota; 19 recusadas pelos dois com o E2245 (sem a procuração da NFS-e); nenhum erro, nenhum limite e o ADN fora 0: a conexão que caiu (a forma 3) voltou na nova tentativa, o conserto do `355d99e` fez o que devia. Nas 3 com mais notas, lidas até o fim: as tomadas emitidas depois do fim do mês da competência foram 4 de 118, 54 de 120 e 11 de 94, quase todas em até 15 dias; nenhuma com o ISS retido (o `tpRetISSQN` 1 em todas as 332); 9 notas de uma delas com o total retido acima de zero, sem o tributo nos campos que o rascunho lê (o módulo precisa ler a retenção pelo tributo). As que "chegaram ao ADN" mais de 180 dias depois do mês (67 e 35) são de 2023 e 2024: medem quando a base nacional recebeu o histórico, não servem de régua pro mês. O registro foi publicado na `main` pela conversa do chefe. |
