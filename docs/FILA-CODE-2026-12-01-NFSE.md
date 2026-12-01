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
