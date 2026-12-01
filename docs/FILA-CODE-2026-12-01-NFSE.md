# Fila do Claude Code — 01/12/2026 · o teste da busca das NFS-e no ADN (só lê) · branch `fila-01-12-nfse`

> **Para o Code do PC do escritório.** **Leia este arquivo inteiro antes de começar.** Faça os itens **inteiros, sem
> parar pra perguntar**: nenhum item precisa do Samuel na frente do PC. Ao terminar: o **Registro de progresso** (fim
> deste arquivo) preenchido, commit e `git push origin fila-01-12-nfse`. **Nunca** push em `main` nem merge pra ela.

## O que é
- A Thalia quer as **NFS-e de serviços tomados** das empresas da carteira sem baixar uma por uma no Emissor Nacional:
  separadas por empresa e competência, com o aviso das que chegam depois do mês (prestadores que emitem com a
  competência de um mês antes) e das que têm retenção. O Samuel aprovou o teste em 01/12/2026 ("pode rodar a fila
  teste").
- O caminho é a **API de distribuição da NFS-e Nacional** (o ADN, de graça): `GET
  https://adn.nfse.gov.br/contribuintes/DFe/{NSU}?cnpjConsulta={CNPJ}&lote=true`, em TLS mútuo com o certificado de
  quem tem a **procuração eletrônica do serviço da NFS-e** do cliente (as perguntas oficiais da NFS-e, versão 1.4, itens
  17.7, 19.3, 28.2 e 28.6). Cada chamada traz até 50 documentos; sem documento novo, a API pede 1 hora antes de perguntar
  de novo pela mesma empresa.
- **A dúvida que o teste responde:** a API aceita o certificado do escritório (o e-CNPJ da `[integra]`) ou o do
  procurador (o e-CPF da `[integra] procurador_*`) pras nossas empresas? Quantas estão cobertas pela procuração? Quantas
  notas tomadas chegam depois do mês, e com retenção?
- O teste é o rascunho `ponte/rascunhos/nfse_teste.py` (na `main`; a ponte não usa). **Só lê**: as notas ficam na
  memória enquanto ele conta e são descartadas, nenhum XML é gravado, nada vai pro sistema. No fim ele escreve em
  `C:\ponte-dominio\nfse-teste\` (fora do repositório) a cobertura de cada empresa e, na tela, o bloco **PARA O
  REGISTRO**, só com totais.

## Regras (as de sempre)
- **Não abra o `C:\ponte-dominio\config.ini`** (nem Read, `type`, `cat` ou `Get-Content`), nem os `.pfx`. O rascunho lê
  o que precisa pelo `ponte.config`, como a ponte.
- **Não rode nada entre 6h50 e 7h20, nem entre 8h20 e 9h00**: são as duas tarefas do dia. Se a hora chegar no meio,
  espere a tarefa acabar.
- **Não rode a ponte da Receita** (nem `receita rodar`, nem `receita conferir`), nem o `py -3 -m ponte rodar`. Só o
  teste do item 1 e o rascunho dos itens 2 e 3.
- **Repositório público**: nada de nome de cliente, CNPJ, chave de nota, número de nota ou valor. No registro, **só o
  bloco PARA O REGISTRO** (ele já sai só com totais e com os erros da API sem os números).
- **Não mexa no código.** Se um item falhar por causa do código, anote o erro (sem dado de cliente) e pare: o conserto
  é do Claude da sessão do Samuel.
- Commits em pt-BR.

## 1. O teste do rascunho
```
git fetch origin --prune
git checkout main
git pull
git checkout -b fila-01-12-nfse
py -3 tests/ponte-nfse-teste.test.py
```
Tem de terminar em "Tudo certo.". Se não terminar, **pare aqui**: registro e push.

## 2. O ensaio: 3 empresas, só a cobertura
Da pasta do repositório:
```
py -3 ponte\rascunhos\nfse_teste.py --empresas 3 --so 1
```
Anote a linha `certificados: …`, a linha das empresas (`3 empresa(s) com CNPJ; a procuração da Receita: …`) e o bloco
**PARA O REGISTRO** inteiro (com as linhas de "as respostas diferentes que a API deu"). **Pare aqui** (registro e push)
se:
- nenhum certificado abriu;
- a resposta foi um erro de TLS (o Python não reconheceu o certificado do ADN: anote o motivo, sem nada de cliente);
- as 3 deram `erro` com a mesma resposta (o endereço ou um parâmetro que a API não aceita).

Recusada (sem a procuração) não é motivo pra parar: é o que o teste quer saber.

## 3. A cobertura de todas e as 3 com mais notas a fundo
Da pasta do repositório:
```
py -3 ponte\rascunhos\nfse_teste.py
```
Leva uns 5 a 15 minutos (uma pausa de 1 segundo entre as chamadas; as empresas do ensaio que não tinham nota ou
recusaram não são perguntadas de novo). Anote o código de saída e copie o bloco **PARA O REGISTRO** inteiro pro
registro. Se a API mandar esperar (429) duas vezes, o rascunho para sozinho e diz: anote e siga pro item 4.

## 4. Fim
Commit deste arquivo (o registro preenchido) e `git push origin fila-01-12-nfse`.

## Registro de progresso
| Data | Item | O que aconteceu |
|---|---|---|
| 01/12/2026 | 1 | Feito às 09h39, pelo plantão de hora em hora (a fila chegou à `main` às 09h33): `git fetch --prune`, `main` atualizada (em `39e922b`), a branch `fila-01-12-nfse`. `py -3 tests/ponte-nfse-teste.test.py` terminou em **"Tudo certo."**, com o código 0, em 1 s. |
| 01/12/2026 | 2 | O ensaio rodou das 09h39m34s às 09h39m40s, com o código 0: `py -3 ponte\rascunhos\nfse_teste.py --empresas 3 --so 1`. Antes das linhas, o `cryptography` deu um aviso ao abrir o `.pfx`: "PKCS#12 bundle could not be parsed as DER, falling back to parsing as BER". Não é erro, e os dois certificados abriram. As linhas: `certificados: escritorio e procurador` e `3 empresa(s) com CNPJ; a procuração da Receita: 3 pro CPF do procurador, 0 pro CNPJ do escritório`. **PARA O REGISTRO**: `parte 1: 3 empresa(s) consultada(s)` · `com nota: 3 (o primeiro lote cheio, 50: 2)` · `a API respondeu sem nota: 0` · `aceitas pelo certificado do escritório: 0 · pelo do procurador: 3` · `recusadas pelos dois (sem a procuração da NFS-e, ao que parece): 0` · `erro: 0 · o ADN fora: 0 · limite: 0` · `chamadas ao ADN: 3, em 2 s de resposta (0.6 s por chamada); o teste levou 4 s`. A API deu uma resposta só: `{"status": 200, "tipo": "application/json", "chaves": ["Alertas", "DataHoraProcessamento", "Erros", "LoteDFe", "StatusProcessamento", "TipoAmbiente", "TipoConsulta", "VersaoAplicativo"], "situacao": "DOCUMENTOS_LOCALIZADOS", "item": ["ArquivoXml", "ChaveAcesso", "DataHoraGeracao", "NSU", "TipoDocumento"], "erros": [], "classe": "docs", "via": "procurador"}`. Nenhum motivo pra parar: os certificados abriram, não houve erro de TLS e a API respondeu com documentos. |
| 01/12/2026 | 3 | **Parou com erro do código, sem o bloco PARA O REGISTRO.** `py -3 ponte\rascunhos\nfse_teste.py` começou às 09h39m47s e terminou às 09h40m33s com o código **1**. Antes, deu o mesmo aviso do `.pfx` do item 2 e estas linhas: `certificados: escritorio e procurador`, `102 empresa(s) com CNPJ; a procuração da Receita: 58 pro CPF do procurador, 24 pro CNPJ do escritório`, `… 10 de 102 empresas` e `… 20 de 102 empresas`. Depois, entre a 21ª e a 30ª empresa da parte 1, o ADN fechou a conexão sem responder, e o rascunho caiu com o `Traceback`: `http.client.RemoteDisconnected: Remote end closed connection without response`, levantado no `abridor.open` de `Adn._abrir` (linha 252), chamado por `Adn.lote` (linha 264) e por `parte1` (linha 304). **O porquê, no código**: o `_abrir` só trata o `urllib.error.HTTPError`. A conexão que cai sem resposta não passa pela nova tentativa do `lote`, que vale pro 429 e pro 5xx: ela derruba o teste inteiro. E como a cobertura e o resumo só são escritos no fim do `main`, nada desta rodada ficou em `C:\ponte-dominio\nfse-teste\`; lá estão só os arquivos do ensaio do item 2. Pela regra da fila, não mexi no código e não rodei de novo. Uma ideia pro conserto, que é do Claude da sessão do Samuel: tratar no `_abrir` o `OSError`, o `http.client.HTTPException` e o `TimeoutError` como `fora`, que já ganha uma nova tentativa depois de 5 s, e gravar a cobertura empresa a empresa. **Pra rodar de novo**: esperar até depois das **10h41**. As empresas desta rodada que não tinham nota foram perguntadas às 09h40 e não ficaram no arquivo, então o `coberturas_recentes` não as pularia, e sem documento novo a API pede 1 hora entre as consultas da mesma empresa. |
| 01/12/2026 | 4 | Feito: o commit deste arquivo, com o registro até onde a fila foi, e `git push origin fila-01-12-nfse`. |
| 01/12/2026 | Conferência (sessão do Samuel) | Conferido de manhã, antes do conserto: o ensaio passou (o certificado do procurador foi aceito nas 3 empresas) e a rodada de todas caiu entre a 21ª e a 30ª empresa, com o `RemoteDisconnected`, como o registro diz. O conserto, como o registro sugeriu, foi pra `main` em `355d99e` (a conexão que cai sem resposta vira "o ADN fora", com a nova tentativa depois de 5 s; sem resposta em 3 empresas seguidas, a parte 1 para e o bloco sai mesmo assim; a cobertura gravada empresa a empresa), e a rodada de todas foi de novo pela fila `docs/FILA-CODE-2026-12-01-NFSE-2.md`. O registro foi publicado na `main` pela conversa do chefe. |
