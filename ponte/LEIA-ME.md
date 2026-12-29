# Ponte do Domínio

Programa que roda **no PC do escritório** (ligado o tempo todo). Todo dia, num horário marcado, lê o banco do
Domínio Web (por ODBC, só leitura — o de produção, ao vivo: o plano esperava uma cópia do dia anterior, e em
02/11/2026 o banco mostrou as notas e os lançamentos do próprio dia), soma **por empresa e por mês** e manda **só os
totais** pro sistema.

**O que não sai deste PC:** nome, CPF e salário de funcionário, ou qualquer coisa além dos campos do contrato
(`ponte/fonte.py` e `ponte/pacote.py`). As consultas já devolvem contado; o que vier a mais é jogado fora antes de
montar o pacote. A folha em reais (desde a versão 2 do pacote, 05/11/2026) sai **somada por empresa e mês**, nunca
por pessoa. A senha do banco e as chaves nunca vão pra tela nem pro log.

## Montar o PC

1. **Python 3.11 ou mais novo**, com o lançador `py` (`py -0p` lista os instalados e os bits).
2. **pyodbc:** `py -3 -m pip install pyodbc`.
3. **O driver ODBC do banco do Domínio: o SQL Anywhere 17**, com **os mesmos bits do Python** — o `pyodbc` só enxerga
   driver do mesmo tamanho; o `conferir` mostra os dois. É o "client" da SAP, de graça:
   `https://d5d4ifzqzkhwt.cloudfront.net/sqla17client/SQLA17_Windows_Client.exe` (antes de abrir, confira que o
   arquivo é assinado pela SAP: `Get-AuthenticodeSignature arquivo.exe`). O instalador pede o administrador; a opção
   "Typical" põe os drivers de 32 e de 64 bits. O nome que aparece no `conferir` é `SQL Anywhere 17`.
4. **A configuração:** copie `ponte\config.exemplo.ini` pra `C:\ponte-dominio\config.ini` e preencha o endereço da
   função do sistema — sempre `https://`, a função `ponte`, a mesma das duas pontes:
   `https://exemplo.supabase.co/functions/v1/ponte` no exemplo, com o endereço do projeto no lugar do `exemplo` — e a
   chave pública, cada valor numa linha só. Esse arquivo **nunca** entra no repositório. O `instalar.ps1` cria a
   partir do modelo, se ainda não existir, e o deixa legível só pelo seu usuário. A conexão com o Domínio não se
   digita no arquivo: é o `py -3 -m ponte dominio conexao` (abaixo, "A ligação com o Domínio Web").
5. **A chave da ponte nasce aqui:** `py -3 -m ponte chave` gera a chave (o segredo que vai no cabeçalho `x-chave`),
   grava no `chave_ponte` do `config.ini` — só se ele estiver vazio ou ainda for o do exemplo — e mostra só a
   **impressão digital** (o SHA-256 dela, 64 letras e números). **Mande a impressão pro Claude da sessão do Samuel**:
   ela não é segredo, e é o que o sistema guarda e confere. A chave mesmo nunca sai do PC (nem tela, nem log, nem
   pacote). `py -3 -m ponte chave --trocar` troca a que existe (pede um "s"; a antiga para de valer até a impressão
   nova ser cadastrada). Até a impressão ser cadastrada, o sistema responde **503** "A chave da ponte ainda não foi
   cadastrada no sistema."; com a chave errada, **401** "Chave da ponte recusada." — o `receita conferir` mostra a
   mensagem como veio.

## Testar

Na pasta que tem a `ponte\` (a do repositório ou `C:\ponte-dominio\app`):

```
py -3 -m ponte conferir                         # não grava nem manda nada: Python, configuração, IP, drivers, conexão, sistema
py -3 -m ponte rodar --sem-enviar               # lê o Domínio e mostra o resumo, sem mandar
py -3 -m ponte rodar --sem-enviar --saida p.json   # e grava o pacote em C:\ponte-dominio\p.json pra olhar
py -3 -m ponte rodar --falso --sem-enviar       # o mesmo, com o Domínio de mentira (empresas inventadas)
```

`--meses N` muda quantos meses a rodada manda, contando o atual (padrão 3; até 24, pra carga inicial). O
`--falso` só manda pra um sistema de mentira (endereço local) — nunca empresa inventada pro sistema de verdade.

O `conferir` testa a conexão com o Domínio (é uma tentativa de login, como a janela do `dominio conexao`) e termina em
"Tudo certo na configuração." só quando ela abriu ou não deu pra testar; com a conexão recusada, diz que ela não abriu
e sai com 1.

Código de saída do `rodar`: **0** mandou (ou não tinha o que mandar); **1** não conseguiu e guardou pra mandar na
próxima; **2** o sistema recusou ou a configuração não deixa rodar (repetir do mesmo jeito não adianta).

## Instalar a tarefa (todo dia, sozinha)

Num PowerShell **como administrador**, na pasta do repositório:

```
powershell -NoProfile -ExecutionPolicy Bypass -File ponte\instalar.ps1 -Hora 07:00
powershell -NoProfile -ExecutionPolicy Bypass -File ponte\instalar.ps1 -Remover
```

A tarefa "Ponte Domínio" roda `py -3 -m ponte rodar --meses 14` (o mês de hoje, o passado e os 12 de antes, que a
precificação usa — lidos de novo todo dia, pra nota e lançamento que entram atrasados chegarem ao sistema) na **cópia
instalada** em `C:\ponte-dominio\app\ponte` — nunca a pasta do repositório,
que muda de branch. Pra atualizar a ponte, rode o `instalar.ps1` de novo — **o da pasta do repositório** (o da cópia
instalada se recusa: apagaria a própria pasta antes de copiá-la). Com o banco ao vivo, o horário não depende de cópia:
às 07:00 o dia anterior já está inteiro (o `dados_ate` do pacote é o dia da rodada). A pasta `C:\ponte-dominio` fica só pro seu usuário, o sistema e os administradores; o `config.ini`, só pro
seu usuário.

O mesmo `instalar.ps1` registra a tarefa **"Ponte Domínio (pedidos)"** (abaixo, "A leitura pedida na tela"): de 5 em 5
minutos, o dia todo. O `-Remover` tira as duas.

## Onde ficam as coisas

- `C:\ponte-dominio\config.ini` — a configuração.
- `C:\ponte-dominio\logs\` — um arquivo por dia (`AAAA-MM-DD.log`); os de mais de 60 dias são apagados sozinhos.
- `C:\ponte-dominio\pendentes\` — pacote que não foi (sistema fora, sem internet). A rodada seguinte manda antes,
  do mais velho pro mais novo, e apaga cada um que foi; pendente com mais de 30 dias é apagado com aviso no log.
- `C:\ponte-dominio\notas\estado.json` — o que a ponte das notas já mandou (abaixo, "As notas de compra").
- `C:\ponte-dominio\pedidos\estado.json` — a hora do último aviso de cada tipo dos pedidos de leitura (abaixo, "A
  leitura pedida na tela"), pra o mesmo aviso ir pro log no máximo uma vez por hora.

## A ligação com o Domínio Web (29/10/2026)

A Domínio liberou o banco do Domínio Web pro **IP fixo do escritório** (de outro lugar não conecta) e mandou, no
chamado, onde ele fica: **Host, Porta, Engine** (o nome do servidor) **e Banco**. O usuário é o **externo**, criado no
próprio Domínio com um usuário GERENTE: *Controle › Permissões › Usuários › Novo › Tipo de acesso: Externo* — só de
leitura. A senha dele não passa por chat: é digitada só na janela do `dominio conexao`.

```
py -3 -m ponte dominio conexao --esperar     # numa janela que aceita digitação (abaixo): pergunta, grava e testa
py -3 -m ponte dominio tabelas               # o catálogo: C:\ponte-dominio\dominio-tabelas.txt
py -3 -m ponte dominio tabelas --procurar "nota saida"     # as tabelas e colunas com essas palavras no nome ou na descrição
py -3 -m ponte dominio sql "SELECT stat_emp, COUNT(*) AS quantas FROM bethadba.geempre GROUP BY stat_emp"
py -3 -m ponte dominio sql --arquivo ponte\consultas\folha.sql --mes 2026-09
```

- **`conexao`** pergunta o host (pode colar "endereço:porta" de uma vez), a porta, o Engine, o Banco, o usuário e a
  senha (duas vezes, um `*` por letra: o Backspace apaga, colar com o botão direito ou o Ctrl+V vale); monta a conexão com o driver `SQL Anywhere` que o Python enxerga e grava só a
  linha `conexao` da `[dominio]` do `config.ini`; testa na hora (a versão do servidor e quantas tabelas o usuário vê) e
  anota no log o resultado — **nunca os valores**. A senha: letras, números e símbolos comuns, sem `;` `{` `}`, aspas
  ou acento (quebram a conexão). Antes de testar, a janela mostra como é a senha digitada — "12 caracteres: 2 letras
  maiúsculas, 6 letras minúsculas e 4 números", nunca ela — pra conferir com a do Domínio: a senha do banco diferencia maiúscula de
  minúscula, e com o Caps Lock trocado elas aparecem invertidas ali; `n` digita de novo, Enter testa. Só pergunta numa
  janela que aceita digitação; pelo terminal do pedreiro, ele abre uma pro Samuel: `Start-Process py -ArgumentList
  '-3','-m','ponte','dominio','conexao','--esperar' -WorkingDirectory <a pasta do repositório> -Wait`. Rodado de novo
  com a conexão gravada, Enter só testa; `s` troca — e aí o Enter mantém o host, a porta, o Engine, o Banco e o usuário
  gravados (aparecem entre colchetes; a senha é sempre perguntada): trocar só o usuário e a senha não pede de novo os
  dados do chamado (02/11/2026). Na conferência da senha, só Enter (testa) ou `n` (digita de novo): o que se digita ali
  aparece na tela.
- **Usuário ou senha recusados** (`Invalid user ID or password`, -103 — o caso de 30/10 a 02/11/2026): o servidor e o
  banco do chamado estão certos (senão o erro seria "server not found" ou "database not found"); o que não bateu foi o
  par usuário + senha naquele banco, e o -103 não diz o porquê. **Cada teste é uma tentativa de login** — o `conferir`,
  o `dominio conexao` e o `dominio tabelas` —, e o usuário bloqueado por tentativas erradas responde com o mesmo erro,
  até com a senha certa: um teste por vez, nunca seguidos. Usuário ou senha novos no Domínio podem levar até o horário
  seguinte de atualização do banco (quem integra com o Domínio Web fala em 10h, 12h, 16h e 19h, ou 24 horas): teste
  com folga depois dele. Persistindo: um usuário externo novo (não herda bloqueio), com uma senha simples de digitar, e
  o chamado da Domínio — só eles veem no servidor se o usuário existe naquele banco e se está bloqueado. O campo de senha
  do Domínio mostra sempre a mesma quantidade de asteriscos, qualquer que seja o tamanho da senha: não serve pra
  conferir a senha. No caso de 29/10 a 02/11, o artigo de suporte da Domínio fala da conexão direta com o usuário
  externo no Domínio **instalado**; no Domínio Web, se o usuário criado na tela chega ao banco liberado pro IP do
  escritório é a pergunta do chamado.
- **`tabelas`** lê **só o catálogo** do banco (as tabelas `SYS`): os nomes das tabelas e das colunas, o tipo, a descrição
  que o banco guarda e quantas linhas cada tabela tem — **nenhuma linha das tabelas do Domínio**. É o "Busca Tabelas"
  do Domínio, sem precisar dele nem do Java. O arquivo fica na pasta da ponte, nunca no repositório (é a documentação
  da Thomson Reuters).
- **`sql`** roda **uma** consulta só de leitura (SELECT ou WITH) e mostra até 50 linhas (`--linhas` até 500), com o
  tempo que levou; `--mes AAAA-MM` passa o primeiro e o último dia do mês nos dois `?`, como a rodada. **Só contagem e
  soma por empresa**: nome, CPF, salário, endereço e contato de funcionário não saem do Domínio, nem pra tela. A trava
  (pra engano): resultado com coluna de nome, documento pessoal, salário, nascimento, endereço ou contato não é
  mostrado — as linhas nem são lidas. O nome das empresas sai pelo `rodar --sem-enviar --saida`.
- O texto (o nome da empresa, as descrições) vem do driver já convertido (UTF-16), com os acentos certos; o driver
  que não aceitar a conexão em modo só leitura é aberto sem ele (o usuário externo já é só de leitura), e o que não
  aceitar o tempo-limite de 10 minutos por consulta (`TEMPO_CONSULTA`) também — o do SQL Anywhere 17 recusa os dois
  ("Driver not capable", HYC00, visto em 02/11/2026, com o login já feito), e aí o limite é o da tarefa do Agendador.

## Escrever as consultas

**As quatro estão prontas desde 02/11/2026** (a fila de 29/10; as tabelas, as regras, os números de conferência e o
que a equipe confirma estão em `docs/FILA-CODE-2026-10-29-DUVIDAS.md`). Cada uma roda em 1 a 3 segundos. Duas regras
que não estavam no plano: a nota com mais de um acumulador ou CFOP fica em várias linhas no Domínio (os segmentos, cada
um com a sua parte do valor) — conta uma vez e soma as linhas —; e a folha só entra pra empresa ativa no Domínio ou
com a folha mensal calculada no mês (sem o corte, 261 empregados sem rescisão, de 37 empresas que saíram do
escritório, contariam como ativos todo mês). O `valor_saidas` é o valor contábil de tudo que saiu (devolução, remessa,
transferência, bonificação), não o faturamento. Mudou uma consulta: `py -3 tests/ponte.test.py` confere que ela
segue com o comentário no começo, as colunas do contrato e os parâmetros.

**O faturamento, as compras e a folha em reais** (a versão 2 do pacote, 05/11/2026): `faturamento.sql`,
`compras.sql` e `folha_valores.sql`, as que a fila de 03/11 escreveu e conferiu dentro do próprio Domínio (as tabelas,
as regras e os números do escritório inteiro em `docs/FILA-CODE-2026-11-03-DUVIDAS.md`; 3 a 5 segundos cada). O
faturamento é a receita bruta pelos acumuladores de faturamento menos a devolução (bateu com a apuração do Simples em
71 de 71 empresas, pela linha de cada estabelecimento) e, de quem apura o Simples, a apuração com as filiais, o RBT12
(calculado: a receita anterior informada, senão a apuração; com menos de 12 meses, a média vezes 12), a parte com ST,
a monofásica, a exportação e cada anexo; as compras, pelo CFOP; a folha em reais, os proventos (só o rateio 0: o
rateio por serviço repete o cálculo), o 13º, o pró-labore, as bases e as guias do FGTS e do INSS. A versão 2 diz ao
sistema que esses três blocos foram lidos; a versão 1 (a ponte antiga) não mexe neles lá.

**O andamento das contabilidades** (a versão 3 do pacote, 05/11/2026, ponte 0.3.0): as consultas que a fila de 04/11
escreveu e conferiu no Domínio (o plano de contas, as origens, o extrato e os números do escritório inteiro em
`docs/FILA-CODE-2026-11-04-CONTABIL-DUVIDAS.md`). Por mês: `origens.sql` (os lançamentos por origem — o do contador, o
extrato importado, a escrita fiscal, a folha, a apuração — e o dia em que o último entrou), `cruzamentos.sql` (a
receita, a folha e os encargos lançados, pra cruzar com o faturamento e a folha) e `saldos.sql` (o caixa negativo, as
contas contra a natureza e as transitórias com saldo no último dia do mês; 7 segundos por mês, a parte cara). Uma vez
por rodada: `andamento.sql` (a foto do dia: até onde o banco, o extrato e o caixa estão lançados e a data do
fechamento dos parâmetros; uns 19 segundos) e `encerramento.sql` (o zeramento de cada um dos dois anos antes do de
hoje). O caixa e os bancos saem pela classificação do plano modelo (1.1.1.01 e 1.1.1.02); a descrição das contas só
entra em filtro, nunca sai. A rodada de 14 meses fica uns 3 minutos mais longa.

**Os cruzamentos corrigidos** (06/11/2026, ponte 0.3.2; o pacote segue na versão 3): o `cruzamentos.sql` passou a
seguir o que a fila de 05/11 achou no Domínio (as causas contadas em
`docs/FILA-CODE-2026-11-05-DIFERENCAS-DUVIDAS.md`). No plano em que a receita fica no grupo 3 e a despesa no 4 (pela
natureza dos grupos), a receita, a devolução, a folha e os encargos saem dos grupos certos; a receita da escrita fiscal
conta na empresa da nota (a filial integrada no contábil da matriz); e a folha integrada conta na competência dela (a
rescisão paga no mês seguinte, as férias integradas noutro mês). De 10/2025 a 09/2026, dos 136 meses-empresa com a
receita lançada diferente do faturamento, 14 deixam de diferir; dos 69 com a folha lançada diferente da calculada, 11
deixam e 3 passam. O que continua diferente é problema da contabilidade (a nota sem lançamento, a devolução fora da
conta, o lançamento manual). De 3,8 a 4,8 segundos por mês (antes, 1,6): a rodada de 14 meses fica uns 40 segundos
mais longa.

**As jornadas** (a versão 4 do pacote, 09/11/2026, ponte 0.4.0: o fim da escala 6x1, EC 141/2026 — 42 horas e 2 dias
de repouso a partir de 16/12/2026, 40 horas a partir de 16/12/2027): uma vez por rodada, o `jornadas.sql` (a foto do
dia, com o dia de hoje e o salário do art. 8º do ano — `TETO_ART8` em `ponte\fonte.py`; ano novo, ponha o valor do
ano, senão a ponte usa o mais recente e avisa no log) devolve **uma linha por empresa e grupo de empregados** — o grupo
é a jornada, as horas do contrato (semana e mês), a forma de pagamento, o controle de horário, a categoria do eSocial
e a unidade do salário —, com a semana (segunda a domingo: T trabalhado, C compensado, F folga), os minutos da semana
e do dia mais longo, o ciclo da escala e quantos empregados, afastados, com o sábado compensado e com o superior
completo (e, deles, acima do salário do art. 8º), e a soma dos salários do grupo. Nome, CPF, cargo e o salário de cada
pessoa ficam no PC; e, desde a 0.4.1 (11/11/2026, decisão do Samuel), o grupo com menos de 3 empregados vai
sem a soma dos salários, os afastados e o superior (em branco), que ali diriam de quem é. Uns 3 segundos. O que se achou no Domínio e os números do escritório inteiro em
`docs/FILA-CODE-2026-11-09-JORNADAS-DUVIDAS.md`.

**O que o Comparativo tributário apura pelas notas e pela contabilidade** (a versão 5 do pacote, 11/11/2026, ponte
0.5.0): seis consultas por mês, as que a fila de 11/11 escreveu e conferiu no Domínio (os rascunhos
`comparativo_*.sql`, promovidos; as tabelas, as regras e os números do escritório inteiro em
`docs/FILA-CODE-2026-11-11-COMPARATIVO-DUVIDAS.md`; menos de 5 segundos cada por mês, uns 5 minutos a mais numa rodada
de 14 meses). `saidas_cfop.sql`: as vendas pelo CFOP (a produção, a revenda, o combustível, a industrialização por
encomenda, o transporte, a energia e a comunicação, o resto), pra onde foram (o estado, outro estado, o exterior) e o
ICMS, o ICMS-ST e o IPI destacados. `entradas_icms.sql`: o ICMS e o IPI das compras e o ICMS das despesas com nota.
`servicos_iss.sql`: o ISS das notas de serviço (o devido e o retido) e a parte do serviço no Anexo IV do Simples — o
item da lista da LC 116 não existe no Domínio do escritório. `piscofins.sql`: a venda pela situação tributária (CST) do
PIS/Cofins do item — só o Presumido e o Real têm; no Simples a venda cai toda em `pc_sem_cst` — e a apuração do mês.
`presumido.sql`: a receita pelo percentual de presunção do acumulador (1,6, 8, 16 e 32% no IRPJ; 12 e 32% na CSLL) e a
apuração do IRPJ e da CSLL que o próprio Domínio fez (a do mês ou a do trimestre, `apuracao_trimestral` 1 ou 0; é da
pessoa jurídica: a linha da matriz já tem as filiais). `resultado.sql`: o resultado da contabilidade no mês antes do
IRPJ e da CSLL (negativo = prejuízo), o IRPJ e a CSLL lançados, as receitas financeiras e quantos lançamentos tocam
conta de resultado — zero é o mês sem contabilidade, nunca lucro zero. A descrição das contas e o acumulador só entram
em filtro; nenhum nome de conta, de cliente ou de fornecedor sai do PC.

**O pacote vai compacto** (desde a 0.5.0): com os 114 campos por linha, o pacote por extenso dos 14 meses passaria dos
16 MB que a função do sistema aceita. O que vai no envio e nos pendentes é o mesmo pacote com cada linha do mês só com
o código, a competência e os campos que têm valor (`pacote.compactar` e `pacote.corpo`) — toda empresa e todo mês
seguem com a sua linha, e o sistema lê o campo que falta como em branco. O log diz o tamanho ("o pacote vai com N MB")
e avisa acima de 14 MB. O `--saida` segue por extenso, com todos os campos.

As consultas ficam em `ponte\consultas\` (`empresas.sql`, `folha.sql`, `fiscal.sql`, `contabil.sql`,
`faturamento.sql`, `compras.sql`, `folha_valores.sql`, `origens.sql`, `cruzamentos.sql`, `saldos.sql`,
`saidas_cfop.sql`, `entradas_icms.sql`, `servicos_iss.sql`, `piscofins.sql`, `presumido.sql`, `resultado.sql`,
`andamento.sql`, `encerramento.sql`, `jornadas.sql`). Enquanto a
consulta tiver a linha `-- A CONFERIR`, ela não roda: o bloco vai pro `faltou` do pacote, e sem a de empresas a
rodada não manda nada. O que cada uma recebe e devolve está no começo de `ponte\fonte_dominio.py` (as do mês recebem
o primeiro e o último dia do mês, nessa ordem, e devolvem **uma linha por empresa, já contada**; o `andamento.sql`, os
do mês de hoje; o `encerramento.sql`, o 1º de janeiro e o 31 de dezembro do ano; o `jornadas.sql`, o dia de hoje e o
salário do art. 8º, e uma linha por empresa e grupo).

1. Ache as tabelas com o `dominio tabelas` e entenda os dados com o `dominio sql` (contagens, mínimos e máximos de
   datas, os valores de um campo de situação com `GROUP BY`).
2. Escreva os `.sql` e tire a linha `-- A CONFERIR`. O documento (CNPJ/CPF) sai como texto, com os zeros da frente:
   guardado como número no banco, `CAST(... AS VARCHAR(20))` e os zeros de volta.
3. `py -3 -m ponte rodar --sem-enviar --saida conferencia.json` — o arquivo cai em `C:\ponte-dominio\` (o `--saida`
   sem pasta vai sempre pra lá) porque tem **nome e CNPJ dos clientes**: nunca o copie pra dentro do repositório, que
   é público.
4. **A conferência é pelo sistema** (decisão do Samuel, 02/11/2026: sem conferência à mão): o que o Domínio diz é
   cruzado com o que o sistema já sabe por outro caminho, e só o que não bate vai pra uma pessoa. A função `ponte`
   grava os totais do Domínio desde 02/11/2026 (`dominio_empresas`, `dominio_mensal`, `dominio_rodadas`).

## As notas de compra das empresas autorizadas (03/11/2026)

A exceção ao "só os totais saem do PC" (`ponte\notas\`, a fila `docs/FILA-CODE-2026-11-03-NOTAS-PONTE.md`). Alguns
clientes autorizaram o escritório a mandar as notas de compra deles a um projeto de fora, que compara preços. **O que
sai**, só destas condições: só as empresas que a função `ponte` diz que estão autorizadas (a lista,
`{"tipo": "notas", "pedir": "autorizadas"}`), só NF-e de compra (modelo 55, emitida por fornecedor, fora a cancelada,
denegada e inutilizada), só os itens com CFOP de compra (o `CFOPS_DE_COMPRA` de `supabase/functions/ponte/notas.js`,
que o teste confere igual ao da ponte), nunca dado de funcionário. Fica de fora a nota de emitente pessoa física, a de
outro destinatário, a do XML com finalidade que não é a normal, a sem item de compra e a do CFOP incerto. O código do
produto no cadastro do cliente não vai.

**De onde sai cada nota**: do XML guardado na Domínio (`EFATENDIMENTO_NFE_XML_V2`, o texto do `nfeProc`, sem
compactar), quando ele existe, abre e é desta nota (a chave do `infNFe` e o `cStat` 100 ou 150) — os itens dele, com o
CFOP de entrada do mesmo item na Domínio —; senão, das linhas da Domínio (`efmvepro`, com a descrição e o código
de barras do cadastro de produtos, e o IPI do item só quando a soma bate com o da nota). **O XML é lido só em código e
nunca sai do PC**: no pacote vão só os campos do contrato. A Domínio apaga o XML uns dois meses depois — por isso a
rodada é diária.

**O mesmo item na Domínio** (a revisão de 05/11/2026): o do mesmo número, se a quantidade e o valor batem; senão, o
único com a mesma quantidade e o mesmo valor; senão, o CFOP da nota, quando ela tem um só (o log conta o item sem
par); senão, a nota fica de fora ("CFOP da nota incerto"). Pelo número sozinho, a Domínio numerada em outra ordem
mandaria o brinde como compra. As conferências do item (sem descrição ou quantidade) olham só os itens de compra, e o
nome do fornecedor sai sem o CPF que o MEI antigo tem no nome.

**Quando**: no fim do `py -3 -m ponte rodar` (a tarefa das 7h), no mesmo modo (`--sem-enviar`, `--falso`) — um erro
nela vai pro log e não muda o que a rodada dos totais fez nem o código de saída dela —, ou sozinha:

    py -3 -m ponte notas rodar [--sem-enviar] [--saida arquivo.json] [--falso] [--tudo] [--empresa CODIGO]

- `--sem-enviar` pede a lista, lê e conta (todas as autorizadas, também as que não estão prontas) e não manda nem grava
  o estado; sem ele, só as `pronta` (o destino delas configurado no sistema);
- `--saida` grava os pacotes em `C:\ponte-dominio\` (sem pasta, lá) — **tem dado de cliente: não abra na conversa e
  nunca copie pro repositório**;
- `--tudo` lê desde a data da autorização; sem ele, na primeira vez da empresa e aos domingos também, e nos outros dias
  do dia 1º do mês de três meses atrás até hoje (a nota que entra atrasada e o XML, que a Domínio guarda uns dois meses);
- `--empresa` só a empresa daquele código do Domínio, se estiver na lista; `--falso` a Domínio de mentira (só manda pra
  um sistema de mentira, endereço local).

A empresa só é lida se o documento do cadastro do sistema for o `cgce_emp` dela na Domínio (`notas_empresa.sql`). As
consultas: `notas_itens.sql` (uma linha por item) e `notas_xml.sql` (o XML), as duas com o código da empresa e o
período. Na empresa do teste, 14 meses levaram uns 3 minutos (o XML de um mês, uns 20 s: o catálogo das notas e o
conteúdo de cada XML, que o ODBC traz um por um).

**O estado** fica em `C:\ponte-dominio\notas\estado.json`: por empresa, o documento e, por nota, a data de entrada, a
impressão digital (o SHA-256 da nota, com o XML), de onde ela saiu e quando foi. Vai só a nota nova ou que mudou; a que
foi do XML não vai de novo pela Domínio (o destino fica com a do XML); a empresa que sai da lista some do estado.

**As respostas** do sistema (um pacote de cada vez, até 200 notas e 4 MB): 200 — as notas ficam como mandadas, as
recusadas também (o log diz o campo e o erro, nunca a chave) e só vão de novo se mudarem; 403 (a empresa não está
autorizada) e 422 (fora do contrato) — não repete, as outras empresas seguem; 503 "O destino das notas ainda não foi
configurado no sistema." — para as notas nesta rodada, nada fica como mandado; 502 e o resto do 5xx, tempo esgotado e
rede fora — as tentativas de sempre e, não indo, vai na próxima rodada (as notas não usam os pendentes); 401 e o 503 da
chave — como nos totais. O `conferir` mostra quantas empresas o sistema tem autorizadas e quantas prontas. O log de
cada empresa sai pelo código, só com números.

## A data de entrada das notas de fora do RS (26/11/2026)

Pra Conferência SEDIF/DeSTDA do sistema pôr cada nota no mês em que ela entrou na empresa, como a Domínio apura (o caso
da Thalia: a nota emitida em 30/09 que entrou em 01/10 a Domínio apura em outubro, e a conferência, pela emissão, punha
em setembro). `ponte\entradas.py`, a fila `docs/FILA-CODE-2026-11-26-ENTRADAS.md`.

**O que sai**: só a chave e a data de entrada (a do livro, `dent_ent`) de cada NF-e de compra de fora do RS das
empresas que o sistema manda (a lista, `{"tipo": "entradas", "pedir": "empresas"}`: as da obrigação SEDIF/DeSTDA,
pelo código do Domínio, e a janela — o mês de hoje e os dois antes). Nada da nota nem do fornecedor. A consulta
(`entradas_fora.sql`, o código da empresa e o período) tem as regras do `notas_itens.sql` — modelo 55, emitida por
terceiro, fora a cancelada, a denegada e a inutilizada — e mais: de fora do RS (os dois primeiros dígitos da chave) e
sem o fornecedor pessoa física. A ponte confere cada chave de novo (o dígito verificador, o modelo, a UF, o CPF no lugar
do CNPJ) e a data (na janela, não antes do mês da emissão), e a função `ponte` confere tudo outra vez.

**Quando**: no fim do `py -3 -m ponte rodar` (a tarefa das 7h), depois das notas, no mesmo modo (`--sem-enviar`,
`--falso`) — um erro nela vai pro log e não muda a rodada dos totais —, ou sozinha:

    py -3 -m ponte entradas rodar [--sem-enviar] [--falso]

**Sem estado**: a janela inteira vai todo dia, num pacote só (até 20 mil notas; mais que isso, outro). O sistema grava
a data só nas notas de entrada que já estão na base (as que a Thalia importou pelos XMLs) e só o que mudou; a data da
Domínio passa por cima da marcada à mão na tela. Não indo (o sistema fora), vai na rodada seguinte. O log sai por
empresa e pelo código, só com números: quantas notas, quantas de fora e por quê, e o que o sistema respondeu
(recebidas, achadas na base, com a data nova, recusadas sem a chave).

## As notas de entrada da SEDIF/DeSTDA, com os itens (26/11/2026)

O pedido da Thalia: a Conferência SEDIF/DeSTDA precisava dos XMLs de entrada do mês, que ela exportava da Domínio e
soltava na tela (a de uma empresa só, 1.222 notas num mês). A ponte passa a mandar as notas sozinha. `ponte\sedif.py`, o leitor
`ponte\nfe.py`, a fila `docs/FILA-CODE-2026-11-26-NOTAS-SEDIF.md`.

**O que sai**: de cada NF-e de compra das empresas da lista (a mesma das datas de entrada: as da obrigação
SEDIF/DeSTDA, pelo código do Domínio, e a janela, o mês de hoje e os dois antes) — de todos os estados, a do RS também —,
a nota e os itens como a importação dos XMLs do sistema grava (`assets/js/importar-xml.js`): o fornecedor, os totais, e
de cada item o NCM, o CFOP, a quantidade, o valor, a base, a alíquota e o valor do ICMS, a base e o valor da ST, o IPI, o
PIS e a Cofins. **O XML não sai do PC**: ele é lido aqui, pelo `nfe.py` (o mesmo jeito do importador, campo a campo:
`tests/harness/sedif-nfe.py` confere). Não vai: a nota de fornecedor pessoa física, a rejeitada pela Sefaz, a de XML
ilegível ou de outra nota, e a sem o XML na Domínio (a digitada, ou a de quando a Domínio já apagou o XML — ela guarda
uns dois meses): o log conta cada uma.

**Como**: a `sedif_lista.sql` (o código da empresa e o período, pela data de entrada) dá a chave, a data, o tipo do
fornecedor e se o catálogo da Domínio Atendimento ainda tem o XML; o XML vem pela `notas_xml.sql` (a mesma das notas
das autorizadas), **só das notas que ainda não foram** e só do trecho de dias delas. Os pacotes vão empresa por empresa,
até 200 notas e 4 MB cada. O sistema grava como a importação grava: a nota nova com os itens, num lote da ponte (o
"Quem" das Notas fiscais diz `ponte`), com a data de entrada da Domínio; a que já estava na base (a que a Thalia
importou) ganha a data e os itens do XML.

**O que já foi**: `C:\ponte-dominio\sedif\estado.json` — a chave e a data de entrada de cada nota mandada, com a versão
do leitor (`nfe.LEITOR`), e o porquê das que o XML não deixou mandar (pra não buscar o XML delas todo dia). Nada mais da
nota. A nota vai de novo quando a data de entrada muda na Domínio, quando o leitor muda, ou com o `--tudo` (o lote da
ponte desfeito nas Notas fiscais só volta com ele).

**Quando**: no fim do `py -3 -m ponte rodar` (a tarefa das 7h), depois das datas de entrada, no mesmo modo — um erro
nela vai pro log e não muda a rodada dos totais —, ou sozinha:

    py -3 -m ponte sedif rodar [--sem-enviar] [--falso] [--tudo]

O `--sem-enviar` lê e confere tudo (o XML das que iriam também), não manda e não grava o estado. O log sai por empresa e
pelo código, só com números: as notas da janela, as já mandadas, as que vão, as de fora por motivo, e o que o sistema
respondeu (recebidas, novas na base, as que já estavam, os itens completados, as datas novas, as recusadas sem números).
O sistema fora: a rodada para e o resto vai na seguinte (nada fica como mandado). O pacote de uma empresa recusado: ela
espera a próxima rodada, as outras seguem.

## As notas que ficaram de fora da escrita (28/12/2026, a 0.13.0)

A Domínio Atendimento baixa as NF-e e as NFC-e que cada empresa emitiu, e a importação do mês às vezes deixa uma ou outra
pra trás: falta receita na apuração, e nada mostra. O estudo é o da fila `docs/FILA-CODE-2026-12-23-NOTAS-FORA.md`; a
instalação, a `docs/FILA-CODE-2026-12-28-CUPONS.md`. `ponte\catalogo.py` e as consultas `catalogo_*.sql`.

**O que faz**: o sistema diz de quais empresas e de quais meses fechados (o último sempre; os dois antes dele, uma vez por
semana; o que tem nota de fora, todo dia, até seis meses depois). De cada um, a ponte lê o catálogo (as notas com o CNPJ da
empresa na chave, fora as canceladas) e a escrita (as saídas e as entradas próprias, de todos os códigos com a mesma raiz do
CNPJ) e compara pela chave. Por modelo, 55 e 65:

- o mês com 80% das notas na escrita já foi importado (20%, depois do dia 21 do mês seguinte): o que falta nele **ficou de
  fora**;
- o punhado de um modelo (até 5) num mês em que o resto entrou, também;
- o resto é **a importar**: o mês que ainda não entrou, ou que entrou em resumo, sem as chaves. Só a quantidade.

Antes de listar, cada nota é procurada de novo pela chave, em qualquer data (a lançada com a emissão errada, o cancelamento
de outro mês), e o XML dela (até 200 por empresa e mês) é lido aqui, pra tirar a que não foi autorizada e dizer se é venda.

**O que sai do PC**: a conta de cada mês e, de cada nota de fora, só a **chave**, a **emissão** e **se é venda**. O valor, quem
comprou e o produto não saem, e o XML também não.

**Quando**: no fim do `py -3 -m ponte rodar` (a tarefa das 7h), depois das notas da SEDIF/DeSTDA, no mesmo modo — um erro
nela vai pro log e não muda a rodada dos totais —, ou sozinha:

    py -3 -m ponte catalogo rodar [--sem-enviar] [--falso]

Uns 3 segundos por código e mês: uns 4 minutos num dia comum e uns 12 no dia em que os meses de antes são lidos de novo. O
`--sem-enviar` lê e compara tudo, e não manda. A ligação com o banco que cai no meio é aberta de novo, uma vez. O log sai por
empresa e pelo código, só com números (nunca a chave, um CNPJ ou um nome): quantas notas, quantas na escrita, quantas a
importar e quantas de fora. Não há estado no PC: quem lembra é o sistema.

## A leitura pedida na tela (30/11/2026)

O pedido do Samuel: a contabilidade acerta lançamentos depois da leitura das 7h, e o estudo que usa esses números é
apresentado no mesmo dia. Até aqui, ler de novo era uma fila pro pedreiro (a de 30/11 de manhã). Agora o botão **Ler o
Domínio agora**, em Integrações › Domínio, deixa o pedido no sistema (a tabela `dominio_pedidos`), e a tarefa **"Ponte
Domínio (pedidos)"** roda, de 5 em 5 minutos, o dia todo:

    py -3 -m ponte dominio pedidos [--falso]

Quase sempre não há pedido: uma pergunta ao sistema (`{tipo: 'dominio', pedido: 'olhar'}`), **nenhuma linha no log**, e
acabou. Com um pedido (`ponte\pedidos.py`):

1. **Não começa nas horas das outras tarefas** (`JANELAS`): de 06h30 às 07h30 (a "Ponte Domínio" das 7h) e de 08h05 às
   09h00 (a "Ponte Receita" das 8h30), todo dia. Nem pergunta: o pedido espera — e o sistema dá como atendido o pedido
   que uma leitura começada depois dele já cobriu (a das 7h, por exemplo), sem ler de novo.
2. **Não começa com outra tarefa da ponte rodando**: pergunta ao Agendador (`Get-ScheduledTask -TaskName 'Ponte*'`, sem
   a dos pedidos). Rodando, o pedido espera; sem conseguir perguntar, valem só as horas.
3. **Pega o pedido** (`pegar`: o sistema o põe em "lendo") e **roda a mesma leitura das 7h**: `rodar --meses 14`, com as
   etapas das notas no fim. Leva uns 15 minutos.
4. **Diz como terminou** (`fim`): a rodada, o código de saída e, se não foi até o fim, o porquê — um texto fixo, sem
   dado de cliente (`MENSAGENS`). O fim que falha tenta de novo 3 vezes; sem ele, o sistema dá a leitura como travada
   em 90 minutos.

No sistema: um pedido aberto por vez (outro clique mostra o mesmo), até **4 leituras pedidas por dia**, o pedido que o
PC não pega em 3 horas expira, e quem ainda espera pode ser cancelado na tela.

O mesmo aviso (o sistema fora, a configuração, a outra tarefa rodando) vai pro log no máximo uma vez por hora
(`pedidos\estado.json`). Código de saída: 0 nada a fazer, ou a leitura foi · 1 o sistema não respondeu, ou a leitura não
foi até o fim (o que foi lido vai na próxima) · 2 a configuração não deixa, ou o sistema recusou. Teste:
`tests/ponte-pedidos.test.py` (o sistema de mentira com a regra do banco; a leitura de verdade, com o Domínio de mentira).

## As NFS-e tomadas, do Ambiente Nacional (08/12/2026)

O pedido da Thalia: as notas de serviço que as empresas da carteira tomaram, por empresa e competência, com as
retenções. A ponte 0.9.0 busca no **Ambiente Nacional da NFS-e** (o ADN, `adn.nfse.gov.br`), não na Domínio.
`ponte\nfse.py`, o leitor `ponte\nfse_xml.py`, a fila `docs/FILA-CODE-2026-12-08-NFSE.md`.

**Quem**: a lista vem do sistema (`{tipo: 'nfse', pedir: 'empresas'}`): as empresas de hoje da carteira, PJ, do Simples,
do Presumido e do Real (o MEI fica de fora), com o certificado que a procuração da Receita indica. **O certificado** é o
da Receita (a `[integra]` do `config.ini`): o e-CNPJ do escritório e, com o procurador ligado, o e-CPF dele. A primeira
pergunta de cada empresa vai pelo certificado que já deu certo (ou o da lista); recusado (sem a procuração da NFS-e), vai
o outro; recusados os dois, a empresa fica "sem a procuração" no sistema.

**O que sai**: de cada documento novo (`GET /contribuintes/DFe/{NSU}?cnpjConsulta=…&lote=true`, até 50 por pedido, a
partir do último NSU lido), a NFS-e em que a empresa é a **tomadora** (o CNPJ dela no `toma`; não a prestada nem a de
outro tomador), da competência de 2026 em diante (o `desde` que o sistema manda) e não depois de hoje, lida como a
importação dos XMLs do sistema lê (`assets/js/importar-xml.js`, campo a campo: `tests/harness/nfse-leitor.py`): a nota,
o item do serviço, a **competência** (o `dCompet`) e as **retenções** — o ISS retido e por quem (o tomador ou o
intermediário), o IRRF, o INSS e o PIS, a Cofins e a CSLL retidos (somados num valor só, com o tipo dizendo quais, NT
SE/CGNFS-e 007/2026) e o total. E o **cancelamento** (os eventos 101101, 105102, 105104 e 305101) de uma tomada que já
foi. **O XML não sai do PC.** Cada empresa leva também a **cobertura** (lida, sem a procuração ou com erro, e por qual
certificado), que a tela mostra.

**A regra da API**: sem documento novo, o ADN pede 1 hora antes de perguntar de novo a mesma empresa; a ponte guarda o
fim da leitura e não pergunta antes disso. O ADN fora em 3 empresas seguidas, ou o 429, param a rodada. Desde a
0.9.1 (08/12/2026: a primeira rodada parou na 8ª empresa, com 5 sem resposta), a empresa que fica sem resposta vai
pro fim da fila da rodada seguinte, a mais antiga primeiro, e não segura as outras rodada após rodada; e o aviso de
cada uma diz o porquê, sem dado da empresa: o HTTP do ADN (`fora: HTTP 502`) ou, sem resposta, o tipo do erro da
conexão (`fora: sem resposta: TimeoutError`).

**O que já foi**: `C:\ponte-dominio\nfse\estado.json` — de cada empresa, o último NSU, o certificado que deu certo, o fim
da leitura, as chaves das tomadas mandadas, com o mês (pro cancelamento delas), a hora do último "fora" (a ordem
da fila) e, desde a 0.13.1, quantos documentos a ponte não soube ler. Nada mais. O NSU só anda depois que o
sistema recebeu a última parte da empresa; o leitor novo (`nfse_xml.LEITOR`) lê tudo de novo.

**Quando**: no fim do `py -3 -m ponte rodar` (a tarefa das 7h), depois das notas da SEDIF/DeSTDA, no mesmo modo — um
erro nela vai pro log e não muda a rodada dos totais —, ou sozinha:

    py -3 -m ponte nfse rodar [--sem-enviar] [--falso] [--tudo] [--empresa ID]

O `--sem-enviar` pergunta e conta, não manda e não grava o estado; o `--tudo` lê de novo desde o NSU 0 (e não espera a
hora); o `--empresa` (0.11.1) faz o mesmo só com a empresa cujo id no sistema começa assim (os 8 do log, entre colchetes,
bastam): as notas dela vão de novo (o sistema já as tem: "já estavam"), o XML de cada uma volta pro Drive (o que já
estava lá fica) e o estado das outras não muda. O log sai por empresa (a posição e o começo do id do sistema), só com números. Os pacotes vão até 300 notas e
4 MB, a empresa nunca duas vezes no mesmo. Código de saída: 0 · 1 o sistema ou o ADN fora (o que foi lido vai na
próxima) · 2 a configuração não deixa, ou o sistema recusou. Teste: `tests/ponte-nfse.test.py` (o ADN e o sistema de
mentira; cada pacote pelo `validarPacoteNfse` de verdade, no node).

### As prestadas e o XML no Drive (0.10.0, 09/12/2026)

**As prestadas** (o pedido da Thalia, "mesmo padrão" das tomadas): o ADN já manda, no lote de cada empresa, as notas que
ela **emitiu**; a 0.9 as deixava de fora, e a 0.10.0 manda (`prestadas` e `eventos_prestadas` no pacote de cada
empresa, com os mesmos limites: 300 notas e 3 mil eventos, as duas listas juntas). O tomador da prestada pode ser
empresa (o CNPJ), pessoa física (o CPF, ou ninguém: "não identificado") ou do exterior (o NIF, quando vem). O sistema
grava pela `nf_gravar_nfse_prestadas` (a nota de saída, no mesmo lote da ponte), e a tela é a **NFS-e prestadas**
(`fiscal-nfse-prestadas.html`). As mesmas empresas da lista (o MEI fica de fora).

**O XML no Drive** (o "vai" do Samuel: "arquivar no drive dentro do setor fiscal e apenas dar o caminho no sistema"):
depois que o sistema recebeu as notas, a ponte guarda o XML de cada uma em `C:\ponte-dominio\nfse\xml\<id da empresa no
sistema>\<chave>.xml` e, no fim da rodada, manda os que esperam, de uma empresa por pedido, até 25 por pedido
(`ponte\nfse_drive.py`). A função `ponte` põe cada um na pasta da empresa no Drive (a do cadastro) › FISCAL (ou a que
já existe: SETOR FISCAL, 2. FISCAL…) › **NFS-E TOMADAS** ou **NFS-E PRESTADAS** › **o mês da emissão** (AAAA-MM; a
cancelada na pasta CANCELADAS do mês) e grava onde ficou (`nf_documentos.xml_drive`), pra tela mostrar o caminho. O que
ela confirmou sai do PC; a empresa sem a pasta do Drive no cadastro, o sistema ou o Drive fora esperam a rodada seguinte,
até 60 dias. Um erro nisso não muda o código de saída. **Só sai do PC o que a função recusou** (o 4xx com o JSON
dela): o 4xx de quem está na frente da função, em texto, é passageiro e vai de novo, como o 5xx (0.11.1: em 10/12/2026,
um "HTTP 409 — error code: 1001" do Cloudflare foi lido como recusa, e 25 XML saíram do PC sem ir; o `--empresa`
lê a empresa de novo e os manda). Sem perguntar ao ADN:

    py -3 -m ponte nfse xml

**A releitura**: a 0.10.0 lê cada empresa de novo desde o NSU 0, **uma vez** (a marca `xml` do `estado.json`), pra
arquivar o XML das tomadas que já tinham ido e mandar as prestadas de 2026. A nota que o sistema já tem não entra de
novo (vem como "já na base").

**Uma rodada das NFS-e por vez** neste PC: a de mão, a das 7h e a de um pedido de leitura do Domínio (a mesma etapa no
fim) não rodam juntas — duas ao mesmo tempo mandariam o mesmo XML duas vezes pro Drive e gravariam o estado uma por cima
da outra. A trava é o arquivo `C:\ponte-dominio\nfse\rodando.trava`; a rodada que chega com outra viva não roda (o log
diz "outra rodada das NFS-e está rodando neste PC"), e a trava sem sinal de vida há mais de 2 horas é de uma rodada que
caiu (o PC desligou no meio) e vale de novo. Teste: `tests/ponte-nfse.test.py` (os casos 9, 10 e 11).

### A chave com letras e o documento que a ponte não lê (0.13.1, 29/12/2026)

Na noite de 08/12/2026 o portal da NFS-e pôs no ar o leiaute 1.02 (a NT 009): a chave da nota passou a ter letras (o
código, as 4 posições antes do dígito) e a série da DPS. A ponte só aceitava números, contava a nota nova como ilegível e
seguia: as notas emitidas no site do portal desde então (a série da DPS de 70000 a 79999) não entraram, sem erro nenhum,
e quem percebeu foi a Thalia, três semanas depois. O endereço da busca não mudou, e o resto da nota segue no mesmo lugar.

- **A chave nova** (`nfse_xml.RX_CHAVE_NFSE`, a mesma do sistema e do importador): 9 números, a inscrição de 14, mais 22
  números, o código de 4 com letras e o dígito.
- **A releitura, uma vez** (`nfse_xml.CHAVES`, a marca `chaves` do `estado.json`): as notas puladas ficaram atrás do último
  NSU, então cada empresa é lida de novo desde o começo, sem esperar a hora, e **vão só as notas que faltavam** (a que já
  foi não vai de novo: "que já tinha(m) ido"); os cancelamentos vão de novo, e o sistema não os repete. A função `ponte`
  e o banco aceitam a chave nova desde 29/12/2026.
- **O que a ponte não sabe ler avisa**: o log termina com "ATENÇÃO: N documento(s) desta rodada que a ponte não soube ler",
  com o porquê e quantos, e a cobertura da empresa leva `nao_lidos` (quantos, o porquê e o dia do último), que a tela
  mostra ("menos N documentos que o sistema não soube ler: confira no Emissor Nacional"). Fora disso, o que não é nota nem
  cancelamento (a DPS, o pedido de evento, o cadastro) e o que o portal recebeu antes da janela.
- **A nota que o sistema recusa** entra na mesma conta (a tela avisa a partir da leitura seguinte) e não fica como mandada: a
  próxima leitura do começo tenta de novo. **Mudou o formato outra vez**: acerte o leitor, a função, o banco e o importador, e
  some 1 no `CHAVES`.

Teste: `tests/ponte-nfse.test.py` (o caso 12).

---

# Ponte da Receita (Integra Contador)

Módulo da mesma ponte (`ponte\receita\`), no mesmo PC, com a mesma pasta, o mesmo `config.ini` (seção `[integra]`),
o mesmo log, os mesmos pendentes e o mesmo envio pro sistema. Fala com o **Integra Contador do Serpro**, a API da
Receita: o que hoje se olha logado no e-CAC, sem tela. **Só consulta** (e, desde 19/12/2026, emite a guia da parcela
do mês dos parcelamentos do Simples e do MEI: abaixo) — nada é transmitido nem declarado à Receita.

A lista de empresas vem do sistema (`{"versao": 1, "tipo": "receita", "pedir": "empresas"}` → documento e regime de
cada uma). Sem ela, a rodada não consulta nada e sai com 1 (com a chave recusada, 2).

## O que ela consulta, e quando

Cada consulta tem os seus **dias marcados** e roda **a partir do dia**: no dia marcado ou na primeira rodada depois
dele, se aquela consulta daquela empresa ainda não foi feita desde o dia marcado (o `estado.json` guarda o dia de cada
uma). Com o PC desligado o dia inteiro, a consulta do mês não fica pra trás — roda no dia seguinte. A empresa nunca
consultada (a primeira rodada, a empresa nova na carteira) roda logo. Consulta "feita" é a que o Serpro respondeu,
mesmo que recusando; o teto e o Serpro fora deixam pra próxima rodada.

| Consulta | No pacote | Dias marcados (a tarefa roda de segunda a sexta) |
|---|---|---|
| A procuração do cliente pro escritório (ou, sem ela, pro CPF do procurador — abaixo, "O procurador") | `autorizacao`: `ativa`, `vencida` ou `sem`, e até quando | o primeiro dia útil do mês e, pra quem estava sem (ou vencida), toda segunda-feira — o cliente autoriza e o escritório vê na mesma semana: a empresa que passou a ter a procuração tem o PGDAS, a declaração e a situação fiscal consultados na mesma rodada, sem esperar o próximo dia marcado deles |
| As declarações do PGDAS-D do ano | `pgdas`: cada mês declarado, quando, e se o DAS foi pago | Simples: o primeiro dia útil **depois** do prazo do mês anterior (o prazo é o dia 20 ou, sem expediente, o próximo dia útil — com os feriados nacionais, o 20/09, o Carnaval, a Sexta-feira Santa e o Corpus Christi) e, só pra quem ainda tem mês sem declaração, o último dia útil do mês; em janeiro, o ano anterior também. Ex.: 10/2026 — prazo segunda, 23/11 (o 20/11 é feriado) → consulta terça, 24/11. No próprio dia do prazo não consulta: o vigia do sistema avisaria "PGDAS não transmitido" pra quem transmite naquele dia |
| A última declaração de um mês (o PDF) | `faturamento`: a receita do mês (RPA) e a dos 12 meses (RBT12), com os centavos | Simples: toda rodada confere, sem custo, se há declaração a ler — o mês novo (ou retificado) que o PGDAS mostrou; uma por rodada, a mais antiga primeiro (nenhum mês fica pra trás quando o de antes não veio); na primeira vez, só a do mês mais recente. A que o Serpro respondeu sem a receita (o PDF ilegível, a recusa) volta só no dia do PGDAS |
| A Caixa Postal | `caixa_postal`: id, assunto, data, origem (Receita, Estado, Município) e se foi lida | todo dia útil: o "quem teve novidade" em lote (até 1.000 CNPJs por pedido, o CNPJ com letras também) e as mensagens só de quem teve — o evento é só o dia da última novidade, então no dia seguinte a uma leitura, com o mesmo dia, lê de novo uma vez (a mensagem que chegou depois da rodada); as 100 mais recentes por empresa; na primeira leitura de uma empresa, só as dos últimos 90 dias (as antigas ficam no e-CAC); a já mandada não vai de novo, salvo a mandada como não lida que depois aparece lida |
| A situação fiscal (o relatório em PDF) | `situacao_fiscal`: o título de cada pendência e o órgão (Receita ou PGFN); sem pendência = lista vazia | o dia 5 (ou o próximo dia útil); a feita até 7 dias antes vale por ele (03/11/2026: a empresa consultada no dia 3 não repete no dia 5) |
| Os pagamentos (as guias pagas: o DAS, o DARF) | `pagamentos`: a janela consultada (`de`, `ate`) e cada guia — o número, o tipo, o período de apuração, o dia do pagamento, o vencimento, a receita (com a extensão), o valor pago, o principal, a multa, os juros, o saldo e a parte de cada tributo | o dia 25 (ou o próximo dia útil), uma vez por mês por empresa, de todos os regimes; a empresa nova, na primeira rodada |

Sem procuração (ou vencida), as outras consultas da empresa nem são feitas: vão pro `faltou` como `sem_autorizacao` — também nos dias em que a autorização dela não é consultada (o `estado.json` lembra a última resposta; cada recusa seria uma chamada paga), até a próxima consulta da autorização.

**A primeira rodada de produção (03/11/2026)** ensinou quatro coisas: a situação fiscal só aceita a versão **2.0** do SITFIS (a 1.0 a Receita desligou: "Versão Descontinuada"); o pedido de eventos da Caixa Postal pode devolver o protocolo em outro formato, e quando não devolve o log diz o HTTP, a mensagem do Serpro e como veio o `dados`; a lista das mensagens só aceita o `ponteiroPagina` com **24 dígitos** (a documentação e a demonstração dizem 14) — vão 24 zeros na página inicial e, se a Receita recusar o ponteiro de novo, a consulta vai sem ele, com um aviso no log; e 80 das 105 empresas não têm procuração pro CNPJ do escritório — a maioria dos clientes deu a procuração pro CPF do Diego, e a consulta em nome dele é o **Autentica Procurador** do Integra (o termo de autorização assinado com o e-CPF dele), que entrou na ponte no mesmo dia (abaixo, "O procurador"). E, na primeira rodada com o procurador, o relatório da situação fiscal de uma empresa deu HTTP 500 quatro vezes e a ponte tratou isso como o Serpro fora, parando a rodada inteira: desde então o **500** (o erro interno de um pedido) tem duas novas tentativas (10 s e 60 s) e fica só naquele pedido, que volta na próxima rodada; o mesmo serviço com 500 em **3 pedidos seguidos** tira o sistema dele (o SITFIS, o PGDASD…) da rodada, com uma linha só no log, e as outras consultas seguem. O 429, o 502, o 503, o 504 e a rede fora continuam parando a rodada depois das três novas tentativas.
O `faltou` diz também o que parou no `teto`, o que deu `erro` e o que ficou `a_conferir` — o PDF que a ponte não
conseguiu ler: o bloco **não vai** no pacote (nada de `null` que no sistema viraria "sem pendência" ou apagaria o
faturamento do mês; nunca um número inventado), só o `faltou`, e o PDF fica guardado. A lista de pendências maior que
100 vai cortada nas 100 primeiras, com o aviso no log.

**Os pagamentos (19/11/2026, ponte 0.4.1 e 0.4.2; o "pode ligar" do Samuel de 18/11):** o `PAGTOWEB · PAGAMENTOS71` devolve
as guias pagas numa janela de **datas de pagamento**. A primeira consulta de cada empresa vai de **01/01/2025** até
ontem (o que as contabilidades em aberto pedem); as seguintes, do fim da janela anterior **menos 45 dias** até ontem —
o pagamento que entra atrasado no sistema da Receita aparece na consulta seguinte, sem chamada a mais. A resposta vem
em páginas de 100: **cada página é uma chamada** (conta no teto), e a página cheia pede a seguinte (até 10 páginas,
1.000 guias; a guia repetida entre as páginas vai uma vez). A resposta que veio em mais de uma página é conferida pela
**contagem da Receita** (`CONTACONSDOCARRPG73`, a mesma janela, mais uma chamada): a documentação não diz se o
`primeiroDaPagina` é a posição da guia ou o número da página, e a que não fecha com a contagem não vai (`a_conferir`).
O tipo da guia: o código (`tipo_codigo`: 4 DARF, 7 DJE, 8 DARF SIMPLES, 9 DAS, 10 DAE) e o nome curto (`tipo`: DARF,
DAS…) — a produção põe na `descricaoAbreviada` a descrição longa ("DOCUMENTO DE ARRECADAÇÃO DO SIMPLES NACIONAL"), e
a ponte tira o nome curto do código (`TIPOS_DE_GUIA`, 0.4.3; a `descricaoAbreviada` só no tipo que não está lá). A extensão da receita (`extensaoReceita`, o "-01" do código) vem como texto no exemplo da
documentação e como objeto na produção, com o código dentro: vale o código (0.4.2; a 0.4.1 a gravava como texto,
"1082-{'codi", e a janela que ela leu é lida de novo desde 01/01/2025 uma vez — `LEITURA_PAGAMENTOS` no
`estado.json`). O "nada encontrado" da Receita é a lista vazia. A guia sem
o número, sem o dia do pagamento ou sem o valor pago faz o bloco **não ir** (`a_conferir`, com o porquê no log): o
sistema recusaria o bloco inteiro, e um número inventado não serve à contabilidade. O teto do mês que acaba entre as
páginas não manda nada pela metade: a consulta fica pendente pra próxima rodada com chamadas livres. **A recusa não mexe na autorização:** o cliente pode ter dado
a procuração sem o serviço de pagamentos; a recusa vai pro `faltou` como `sem_autorizacao` (com o serviço
`pagamentos`), o sistema não marca a empresa como sem autorização, e as outras consultas dela seguem. Recusada ou
`a_conferir`, a consulta volta no próximo dia 25. Pra que serve: a importação da contabilidade (o pagamento no dia e
no valor de verdade, com a multa e os juros) e a conferência do que foi pago. **A demonstração do Serpro:** em
19/11/2026 ela recusou o "Body" do cenário da documentação (o autor e o contribuinte com o CPF de exemplo), com e sem a
`versaoSistema` ("Dados inválidos. Utilize o json no menu Cenário da documentação."); a 0.4.1 manda o do "Curl" da
mesma página, com o CNPJ de exemplo nos três. A resposta crua da demonstração (o
DARF de exemplo) e a da contagem ficam em `tests\fixtures\receita-demonstracao\`. **A primeira leitura** (19/11/2026,
pela fila `docs\FILA-CODE-2026-11-19-PAGAMENTOS-2.md`): 105 empresas na lista, 84 consultadas (59 pelo procurador),
21 sem a autorização desse serviço, 3.388 guias de janeiro de 2025 a 18/11/2026, nenhuma empresa com mais de uma
página; 92 chamadas (as 90 consultas, com as 6 do piloto, e 2 termos do procurador). A releitura da 0.4.2 (19/11,
11h23, `docs\FILA-CODE-2026-11-19-PAGAMENTOS-3.md`): as mesmas 3.388 guias, 85 chamadas; o primeiro envio voltou 500
(o tempo-limite do banco gravando as 3.388 de uma vez) e o segundo, 10 s depois, gravou — a leitura do mês (45 dias)
é bem menor.

**O que o sistema responde:** `"gravado": true` (do ambiente de demonstração e do `--falso`, `false`: nada gravado),
quantas empresas e as `recusadas` — o bloco de uma empresa que saiu do contrato fica de fora sozinho (o resto é
gravado) e volta na lista; a ponte anota no log o CNPJ, o campo e o erro (nunca o valor) e **não reenvia** aquele bloco
(o mesmo dado voltaria fora). O pacote inteiro só é recusado (422) pelo que é da rodada (versão, tipo, a rodada, as
listas grandes demais). O 503 da chave não cadastrada não é tentado de novo: o pacote fica em pendentes até a
impressão digital ser cadastrada.

**O relatório de situação fiscal no Drive (09/11/2026, pedido da Thalia com o ok do Samuel):** no fim de cada rodada de
produção, o PDF do relatório de situação fiscal de cada empresa (o que a rodada guardou em `receita\pdfs`, desta e das
de antes) vai pra função do sistema, **um por pedido**, só com o CNPJ, o dia e o PDF (`ponte\receita\relatorios.py`);
a função o salva na pasta da empresa no Drive (a que o cadastro aponta), em **FISCAL › SITUAÇÃO FISCAL**, e a ficha da
empresa ganha o link "Abrir o relatório (PDF)" — sem botão, sem nenhuma consulta a mais ao Serpro. Cada PDF vai uma
vez (`relatorios.json`); a empresa sem a pasta do Drive no cadastro e o sistema (ou o Drive) fora ficam pra rodada
seguinte, enquanto o PDF estiver no PC (30 dias); o recusado pela função (o 4xx com o JSON dela) não vai de novo; o sistema fora para no primeiro e o
resto espera; nada disso muda o código de saída da rodada. `py -3 -m ponte receita relatorios` manda agora os que
faltam, sem o Serpro (nenhuma chamada paga). O `--falso`, a demonstração e o `--sem-enviar` não mandam relatório.

**O que sai do PC:** no pacote, só os campos do contrato (`ponte\receita\pacote.py`); o que vier a mais do Serpro é
jogado fora antes de montar o pacote. À parte, só o PDF do relatório de situação fiscal, pro Drive da empresa (acima).
**Não sai:** o PDF da declaração do PGDAS, o texto das mensagens, as chaves, a senha do certificado, os tokens. No log, das mensagens só quantas — nunca o assunto. Do procurador, o
termo e o token ficam na memória da rodada, e o CPF, o caminho do e-CPF e a senha viram `***` no log. O que vai pro
sistema, desde a 0.4.4, é só de quem é a procuração de cada empresa (abaixo).

**De quem é a procuração (19/11/2026, ponte 0.4.4, pedido do Samuel):** todo pacote leva a lista `vias` — de cada
empresa da lista que o `estado.json` conhece com procuração (ativa ou vencida), se ela é a do CNPJ do escritório
(`escritorio`) ou a do CPF do procurador (`procurador`). Sai do que a última consulta da autorização de cada empresa
já disse: **nenhuma consulta a mais ao Serpro**. O sistema grava só isso (a tela Integrações › Receita mostra qual das
duas vale) e só de quem ele tem com a procuração; a empresa sem procuração não entra na lista. Vai a palavra, nunca o
CPF. Com nada mais a mandar na rodada, a lista espera a seguinte.

## As guias dos parcelamentos do Simples e do MEI (19/12/2026, a 0.5.0)

O "pode escrever" do Samuel de 19/12/2026, pro pedido da Thalia: ela emitia à mão, todo mês, a guia de cada
parcelamento. A lista vem do sistema (`{"versao": 1, "tipo": "parcelamentos", "pedir": "empresas"}` → o mês e as
empresas, cada uma com a família `simples` ou `mei`): as que têm a obrigação **EMISSÃO DA GUIA DE PARCELAMENTO** do
Simples Nacional ou do MEI ligada em Obrigações fiscais, de hoje na carteira, com a tarefa do mês aberta (ou ainda sem
ela). De cada uma, a ponte pergunta à Receita as parcelas que há pra emitir em cada modalidade (o parcelamento
ordinário, o especial, o Pert e o Relp: o `PARCELASPARAGERAR` de cada uma) e emite a guia da **parcela do mês** (o
`GERARDAS`, com o `parcelaParaEmitir` = AAAAMM). O PDF vai pra função do sistema, um pacote por empresa e família
(`ponte\receita\parcelas.py`), e ela o põe na pasta da empresa no Drive (**FISCAL › PARCELAMENTOS**), registra a guia
(a lista das guias da empresa em Obrigações fiscais, com o Enviar pelo WhatsApp) e escreve no andamento da tarefa do
mês o link da guia e o que a Receita avisou. As guias do ICMS, do e-CAC e da PGFN seguem à mão.

**A resposta da Receita é lida pelo texto da mensagem, não pelo número do código**: o mesmo número quer dizer coisas
diferentes de uma modalidade pra outra (o `ER_N009` do RELPSN é "não existe parcelamento"; o do RELPMEI, "não será
possível utilizar o IC"). O que vira aviso no andamento: as parcelas **em atraso** que a lista mostra (a ponte emite só
a do mês), **sem parcelamento** ativo (pra desligar a obrigação), a parcela do mês que a Receita **não mostra** (pode já
estar paga), o parcelamento **encerrando** (sem saldo devedor), a **primeira parcela** (sai no portal), a guia que **só
sai no portal** (a reconsolidação, o limite de parcelas do Integra) e a procuração que **não deixa** (a empresa sem
procuração no `estado.json` nem é consultada: o aviso vai sem chamar a Receita).

**Cada consulta e cada emissão é uma chamada paga** (o `teto_mes` vale). Pra gastar pouco: a empresa resolvida no mês
(a guia de cada modalidade ativa emitida, ou o aviso dela) não é consultada de novo; as modalidades ativas de cada
empresa ficam lembradas — as quatro são consultadas na primeira vez, em janeiro, abril, julho e outubro, e quando
nenhuma das conhecidas responde ativa; nos outros meses, só as conhecidas e a ordinária; a parcela do mês que a Receita
ainda não mostra é procurada de novo nos dias seguintes (3 dias ao todo) e depois vira o aviso; "o DAS da parcela do
mês corrente só pode ser emitido a partir do dia X": nada até o dia X; o erro do Serpro em 3 dias do mês deixa a
guia daquela empresa pra mão (o log diz). Umas 100 a 150 chamadas por mês com as empresas de hoje.

**A modalidade que a empresa não tem** (21/12/2026, a 0.5.1, a 0.5.2 e a 0.5.3): na primeira rodada de verdade, as modalidades
que a empresa não tem vieram sem a lista e com o aviso "Não há parcelamento especial ativo para o contribuinte." (e
"… PERT-SN ativo …", "… RELP-SN ativo …": o nome da modalidade no meio da frase da tabela do Serpro, "não há
parcelamento ativo"), e a 0.5.0 lia isso como erro: a descoberta não fechava, a empresa voltava a ser consultada todo
dia e, no terceiro, o log dizia que a guia ficava pra mão, mesmo com ela já emitida. Desde a 0.5.2, a regra de "sem
parcelamento" acha a frase com o nome no meio (de uma a três palavras). E, desde a 0.5.1 (a conferência que trouxe a
frase de verdade pro log), a resposta boa que não traz nada (o `dados` vazio, nulo,
`{}`, `"null"` ou com a `listaParcelas` nula, sem mensagem ou só com a de sucesso) é "sem parcelamento nessa
modalidade"; a que traz outra coisa sem a lista (um aviso que a ponte não conhece, outras chaves no `dados`) segue
erro. As duas vão pro log com o formato do que veio — o HTTP, as mensagens sem os números de 5 caracteres ou mais e as
chaves do `dados`, nunca os valores —, pra a regra certa entrar. E, com a guia de uma modalidade já emitida, o erro em
3 dias deixa pra mão só as modalidades que deram erro. Desde a 0.5.3, a modalidade já resolvida no mês (a guia
emitida, o aviso dado) conta como parcelamento da empresa: o "não há" das outras não vira o aviso "sem parcelamento"
(na conferência da 0.5.2, no PC, a empresa com a guia do PARCSN emitida às 17h13 ganhava esse aviso, que iria pro
andamento da tarefa ao lado da guia), e, fora do mês da descoberta, a conhecida que acabou não faz perguntar as outras.

**Quando:** no fim da rodada de produção de todo dia útil (`py -3 -m ponte receita rodar`, a tarefa "Ponte Receita",
sem o `--so` e sem o `--empresas`), depois dos relatórios de situação fiscal; um erro nas guias não muda o código de
saída da rodada. A função publicada antes de 19/12 não conhece o pedido (404 ou 422): o log diz "falta publicar a nova"
e nada é consultado.

**O pacote que não chegou à tarefa vai de novo**, na rodada seguinte, sem chamar a Receita: a empresa sem a pasta do
Drive no cadastro (o andamento da tarefa já diz que a guia espera a pasta), a tarefa do mês que ainda não existe, o
sistema fora. O do mês anterior vai até o mês acabar; o da empresa que saiu da lista (a tarefa do mês concluída à mão,
a obrigação desligada) fica pra trás; o recusado pela função (o 4xx com o JSON dela) não vai de novo.

```
py -3 -m ponte receita parcelas --demonstracao --sem-enviar   # o ambiente de demonstração do Serpro: sem custo, nada mandado
py -3 -m ponte receita parcelas --falso --sem-enviar          # o Serpro de mentira dos testes (da pasta do repositório)
py -3 -m ponte receita parcelas                                # o mesmo da rodada do dia, à parte (fora da hora)
py -3 -m ponte receita parcelas --empresas 1                   # só a primeira empresa da lista
```

Na demonstração, a "parcela do mês" é a mais nova da lista (as do trial são de anos atrás) e nada vai pro sistema. O
`--sem-enviar` consulta e emite (em produção, as chamadas contam) sem mandar e sem lembrar nada.

## O procurador (as procurações pro CPF do contador)

Na primeira rodada, 80 das 105 empresas não tinham procuração pro CNPJ do escritório: os clientes deram a procuração
do e-CAC pro **CPF do Diego**. O Integra consulta em nome dele com o **Autentica Procurador**: um *termo de
autorização* (um XML do modelo do Serpro) assinado com o e-CPF dele, que o serviço `AUTENTICAPROCURADOR ·
ENVIOXMLASSINADO81` troca por um token; cada consulta em nome dele vai com o `autorPedidoDados` = o CPF e o cabeçalho
`autenticar_procurador_token`. Com o **e-CPF A1** (o `.pfx` — o do Diego é A1, e o ok dele veio em 03/11/2026), a
ponte assina o termo sozinha a cada rodada (XMLDSig: enveloped, C14N 1.0, RSA-SHA256, só com o `cryptography`), com
um ano de vigência — ou até o e-CPF vencer, o que vier antes. O token vale até a meia-noite do dia seguinte e fica só na
memória: um termo por rodada. O mesmo termo de novo no mesmo dia (o `conferir` e depois a rodada) volta 304, com o
token no ETag.

- **A autorização:** primeiro a procuração pro escritório, como sempre; faltando ela (sem, vencida ou acesso negado),
  a pro CPF do procurador, conferida **em nome dele** (só o próprio procurador vê as procurações que recebeu). Vale a
  ativa; senão a vencida mais recente; senão `sem`. A empresa ativa pela procuração pro CPF tem o PGDAS, a declaração,
  a situação fiscal e a Caixa Postal consultados em nome dele, e o lote de eventos da Caixa Postal sai um por autor (o
  do escritório e o do procurador). O `estado.json` lembra de quem é a procuração (`via: procurador`); o bloco da
  autorização no pacote segue só com `ativa` e a data, e, desde a 0.4.4, a lista `vias` do pacote diz ao sistema de quem
  é a de cada empresa (acima, "De quem é a procuração").
- **Sem o token nesta rodada** (o e-CPF de outro CPF, vencido, a senha errada — aí o termo nem sai do PC —, ou o Serpro
  recusando o termo, inclusive com o 500 que traz mensagem, que não é o Serpro fora): o termo é tentado uma vez só, o
  log diz o porquê **uma vez**, e as consultas em nome do procurador vão pro `faltou` como `erro` sem chamar a Receita
  — e voltam na próxima rodada. As do escritório seguem. A autorização, não: a parte do escritório já foi respondida,
  então ela conta como feita, com o estado como estava (a empresa de que o estado não lembrava nada fica `sem`), e
  volta no próximo dia marcado — senão, até alguém acertar o procurador, cada rodada repetiria a consulta do escritório
  de todas, uma chamada paga por empresa.
- **Desligado** (os três campos em branco, o padrão): a ponte faz como antes. Tirado do `config.ini` depois de usado, a
  empresa autorizada só pro CPF fica de fora das consultas (a Receita negaria em nome do escritório) até a segunda
  seguinte, quando a autorização dela é consultada de novo. Pela metade (um campo sem os outros): a rodada segue sem
  ele, com o aviso no log, e o `conferir` aponta o que falta.

**Montar:**

1. O e-CPF A1 do procurador (o `.pfx` do Diego) **dentro de `C:\ponte-dominio\`** (só o seu usuário, o sistema e os
   administradores leem essa pasta) — nunca no repositório.
2. Num PowerShell **como administrador**, na pasta do repositório:
   `powershell -NoProfile -ExecutionPolicy Bypass -File ponte\instalar.ps1 -Receita -Procurador` — ele pergunta o
   **CPF do procurador** (só números; o dígito verificador é conferido), o **caminho do `.pfx`** (tem de existir) e a
   **senha do e-CPF** (sem aparecer na tela). Pra colar a senha, **o botão direito do mouse — nunca o Ctrl+V**: ali o
   Ctrl+V entra como um caractere (um asterisco só = não colou nada). Ele pergunta sempre (é o mesmo caminho pra trocar
   o e-CPF quando o Diego renovar); com valor no `config.ini`, o Enter mantém o que está lá. Grava só esses três
   campos, lendo o `config.ini` de novo na hora de gravar.
3. `py -3 -m ponte receita conferir` — os três campos "preenchido", a linha **"Procurador:"** com o nome do titular
   ("o e-CPF é do procurador_cpf e vence em N dias") e **"Token do procurador: ok"** (o `conferir` manda o termo
   assinado ao Serpro — não tem dado de cliente — e mais nada).
4. A rodada: `py -3 -m ponte receita rodar --so autorizacao` consulta a autorização de todas (a do escritório e,
   faltando, a do CPF). Depois, `py -3 -m ponte receita rodar` (o calendário) consulta o PGDAS, a declaração e a
   situação fiscal das que passaram a ter a procuração — e só delas, sem repetir as que já foram consultadas no dia.

Os campos (`[integra]`, opcionais, em branco = desligado): `procurador_cpf`, `procurador_certificado` (o caminho do
`.pfx`) e `procurador_senha` — segredos como as chaves: nunca em chat, tela, log ou repositório.

## Montar

1. **As bibliotecas:** `py -3 -m pip install cryptography pypdf` (o certificado e o texto dos PDFs).
2. **O contrato do Integra Contador** (Loja do Serpro): a `consumer_key` e a `consumer_secret` ficam na Área do
   Cliente. Cada cliente autoriza o escritório no e-CAC (procuração eletrônica pro CNPJ do escritório).
3. **O certificado A1 do escritório** (`.pfx`, o mesmo do e-CAC): guarde dentro de `C:\ponte-dominio\` (só o seu
   usuário, o sistema e os administradores leem essa pasta).
4. **A `[integra]` do `config.ini`:** o `instalar.ps1 -Receita` pergunta o que falta numa janela — as chaves e a
   senha sem aparecer na tela, o caminho do `.pfx` em texto — e grava direto no `config.ini`. **Nada disso passa por
   chat, e-mail, tela ou log.** O `ambiente` fica `demonstracao` até a conferência das 5 empresas (abaixo); o
   `teto_mes` (padrão 1.500) é o máximo de chamadas ao Serpro no mês — chegou, a rodada para e o resto vai pro
   `faltou` como `teto` (o contrato cobra por consulta).

## Testar

```
py -3 -m ponte chave                                              # gera a chave da ponte e mostra a impressão digital
py -3 -m ponte receita conferir                                   # não grava nem manda nada
py -3 -m ponte receita rodar --demonstracao --sem-enviar --so autorizacao,pgdas,faturamento,caixa_postal,situacao_fiscal,pagamentos --saida demo.json
py -3 -m ponte receita rodar --falso --sem-enviar                 # o Serpro de mentira dos testes (da pasta do repositório)
py -3 -m ponte receita relatorios                                 # os PDFs da situação fiscal que faltam, pro Drive (sem o Serpro)
```

- O **`conferir`** mostra se o `cryptography` e o `pypdf` estão instalados, cada campo da `[integra]` ("preenchido",
  "falta", "ainda é o do exemplo" ou "inválido" — nunca o valor), a **impressão digital da chave da ponte**, o
  **titular do certificado e quantos dias faltam pra vencer** (vencido ou a menos de 30 dias, em destaque), se o
  certificado do Serpro confere, o token (em produção, pede um e diz "ok" ou o erro; em demonstração,
  "demonstração"), o procurador (os três campos, o titular e a validade do e-CPF, se ele é do `procurador_cpf` e, em
  produção, o "Token do procurador") e o ping do sistema, com a mensagem da função como veio (o 503 e o 401 da chave).
- O **`--demonstracao`** usa o ambiente de demonstração do Serpro: respostas fixas de exemplo, sem certificado, sem
  contrato e sem custo — só o `cnpj_escritorio` é exigido (o do exemplo serve). Não conta no teto, não lembra nada no
  `estado.json` e só manda pra um sistema de mentira (use `--sem-enviar`).
- `--so servico,servico` roda esses agora, fora do calendário; `--empresas N`, só as N primeiras da lista;
  `--saida arquivo.json` grava o pacote (sem pasta, em `C:\ponte-dominio\` — **tem CNPJ e dado dos clientes**: nunca
  dentro do repositório).
- Código de saída, como o do Domínio: **0** mandou (ou nada a mandar); **1** não conseguiu (a lista de empresas não
  veio, ou o envio falhou e o pacote ficou em pendentes); **2** configuração ou recusa (repetir não adianta).

## O primeiro uso (com o contrato)

**Decisão do Samuel (28/10/2026): liga direto na carteira toda e confere depois, pelo sistema** — sem a conferência
prévia de 5 empresas no e-CAC; o e-CAC, só onde o cruzamento do sistema não bater.

1. `powershell -NoProfile -ExecutionPolicy Bypass -File ponte\instalar.ps1 -Receita` (como administrador, na pasta
   do repositório): as chaves, o caminho do `.pfx`, a senha dele e o CNPJ do escritório são digitados na janela; ele
   registra a tarefa **"Ponte Receita"**, de segunda a sexta às 08:30 (`-Hora` muda; `-Remover -Receita` tira só
   ela). Com o `chave_ponte` ainda vazio (ou o do exemplo), roda o `py -3 -m ponte chave` no fim e mostra a impressão
   digital: mande-a pro Claude da sessão do Samuel. Ele lê o `config.ini` de novo só na hora de gravar e troca só os
   campos respondidos: a janela pode esperar horas sem desfazer o que mudou no arquivo nesse meio tempo (02/11/2026).
2. O `ambiente = producao` no `config.ini` — só essa linha, pelo `gravar_campo` da ponte (o arquivo não se abre).
3. `py -3 -m ponte receita conferir` — tudo "preenchido", o certificado em dia e "Token: ok".
4. A primeira rodada, mandando pro sistema: `py -3 -m ponte receita rodar` (alguns minutos). O Claude da sessão do
   Samuel cruza o que veio com o que o sistema já sabe — o PGDAS com as tarefas da Agenda, o faturamento com a ficha da
   Reforma, as autorizações, a Caixa Postal, as pendências — e aponta só o que não bate.

## Onde ficam as coisas

- `C:\ponte-dominio\receita\estado.json` — o que já foi consultado e mandado: a última procuração de cada empresa (e se
  ela é pro CPF do procurador, `via: procurador`), os meses declarados, a declaração já lida de cada mês, a última
  novidade da Caixa Postal, as mensagens já mandadas e o dia da última consulta da procuração, do PGDAS, da situação
  fiscal e dos pagamentos (o "a partir do dia"; nos pagamentos, também o fim da última janela que foi, de onde a
  seguinte começa).
  Só é gravado quando o pacote foi (ou ficou em pendentes) — um envio recusado não perde nada.
- `C:\ponte-dominio\receita\chamadas-AAAA-MM.json` — as chamadas ao Serpro no mês, por serviço (o teto).
- `C:\ponte-dominio\receita\pdfs\` — os PDFs da declaração e da situação fiscal, apagados depois de 30 dias. Nunca no
  repositório, nunca no pacote; o da situação fiscal vai também pra pasta da empresa no Drive (acima).
- `C:\ponte-dominio\receita\relatorios.json` — o dia do último relatório de situação fiscal de cada empresa que foi
  pro Drive (o que está lá não vai de novo).
- `C:\ponte-dominio\receita\pagamentos\<CNPJ>.json` — as guias pagas de cada empresa, juntadas pelo número a cada
  consulta (a cópia no PC, pro arquivo de importação da contabilidade; tem dado dos clientes: nunca no repositório).
- `C:\ponte-dominio\receita\parcelas.json` — as guias dos parcelamentos: por empresa e família, as modalidades
  ativas, o que já foi resolvido no mês e a fila dos pacotes que ainda não chegaram à tarefa.
- `C:\ponte-dominio\receita\parcelas\` — os PDFs das guias, até irem pro sistema e 45 dias depois (nunca no
  repositório).
- Os logs e os pendentes são os mesmos da ponte do Domínio.

## O certificado do Serpro

O servidor do Serpro não manda o certificado intermediário dele; o Windows acha sozinho, o Python não. Ele vai junto,
em `ponte\receita\ac-serpro-2025.pem` (público, emitido pela GlobalSign). Se o `conferir` disser que **o Python não
reconheceu o certificado do Serpro**, o Serpro trocou de intermediário: no navegador, abra
`https://gateway.apiserpro.serpro.gov.br`, veja o certificado (cadeado › Detalhes) e baixe o da autoridade
intermediária (o endereço "Emissor da AC" do certificado do servidor); converta pra PEM
(`certutil -encode intermediario.crt novo.pem`), troque o conteúdo do `ac-serpro-2025.pem` por ele e rode o
`instalar.ps1` de novo. Nunca desligue a conferência do certificado. Na rodada, o certificado que não confere não é
tratado como o Serpro fora: ela para na hora com o código 2 e o log diz o mesmo recado (sem isso, ela mandaria todo dia
um pacote só de "erro" e sairia com 0).
