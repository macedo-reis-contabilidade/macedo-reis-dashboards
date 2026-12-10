# Fila do Claude Code — 10/12/2026 · as contabilidades do grupo 3 (o extrato importado) no jeito das 68, e o grupo 4 · branch `fila-10-12-contabilidades-g3`

> **Para o Code do PC do escritório.** **Leia este arquivo inteiro antes de começar**, junto com a fila de 07/12
> (`docs/FILA-CODE-2026-12-07-CONTABILIDADES.md`) e o DUVIDAS dela, e as de 08/12 dos honorários e do sócio
> (`docs/FILA-CODE-2026-12-08-HONORARIOS.md`, `-SOCIO.md`, `-SOCIO-2.md` e os DUVIDAS delas). **Esta fila faz, pras
> empresas do grupo 3, o que aquelas fizeram pras 68 dos grupos 1 e 2**, com o mesmo script
> (`ponte/rascunhos/contabilidades.py`), mudando só o que o extrato importado muda.
> Faça os itens **inteiros, sem parar pra perguntar**: nenhum item precisa do Samuel na frente do PC. Na dúvida, a
> opção que **muda menos** — aqui, quase sempre, **não gerar e pôr na lista** —, anotada em
> `docs/FILA-CODE-2026-12-10-CONTABILIDADES-G3-DUVIDAS.md`. Pode ocupar mais de um plantão: pare sempre entre uma
> empresa e outra (nunca uma empresa pela metade), anote no registro onde parou, faça o commit e o
> `git push origin fila-10-12-contabilidades-g3`, e siga no plantão seguinte. **Nunca** push em `main` nem merge pra ela.
> **Esta fila não muda a ponte, não instala nada, não grava nada no Domínio e não importa nada.**
> Se a fila de 09/12 das NFS-e (`docs/FILA-CODE-2026-12-09-NFSE-XML.md`) ainda estiver sem o ramo em origin, ela vem
> antes: é a mais antiga.

## O que é
- Em 07 e 08/12 o pedreiro preparou no PC as **68 empresas dos grupos 1 e 2** (a leitura, os pontos a ajustar, os
  arquivos pra importar e o índice pra Adaini, em `C:\ponte-dominio\fechamento\contabilidades\`). O raio-x de 07/12
  deixou pra depois o grupo 3 (o extrato importado) e o 4 (fora do Domínio). O Samuel, em 09/12 às 19h21, pediu que de
  noite o Claude e o pedreiro tocassem sozinhos o trabalho longo que não precisa dele; o grupo 3 é a continuação do que
  ele pediu em 07/12: revisar todas as contabilidades.
- **O grupo 3**: as empresas do Controle das contabilidades com extrato importado no Domínio nos 12 meses (a regra da
  função `ponte`, `grupoDaEmpresa`: `extrato_contas` maior que 0). Pelo sistema, em 09/12 às 19h30: **18 empresas, 16
  com mês aberto, 82 meses abertos** até 10/2026 — uma com 22 meses (2025 inteiro marcado em andamento), quatro com 10,
  uma com 5, duas com 3, uma com 2 e sete só com 10/2026. Pelo cadastro, das 16: 14 do Simples, 1 do Presumido e 1 do
  Real.
- **O extrato, na foto do Domínio de 09/12** (a mais atrasada das contas de cada empresa): até jan/26 em 1 empresa, mar/26
  em 1, abr/26 em 1, mai/26 em 1, jun/26 em 4, jul/26 em 1, ago/26 em 1, set/26 em 5 e out/26 em 1. São 24 contas com
  extrato e 29 contas de banco com movimento (5 sem extrato, em 3 empresas), e 82 linhas do extrato sem lançamento, em
  8 empresas.
- **O grupo 4**: 3 empresas sem a foto do andamento. Pelo sistema, nenhuma delas tem lançamento, nota ou folha no
  Domínio nos 14 meses que a ponte lê; 26 meses abertos (item 4).

## O que muda no grupo 3
O banco entra pelo extrato importado: o Domínio contabiliza cada linha pela configuração, e 91% saem classificadas
sozinhas (o estudo de 12/11). Então, três diferenças com as 68:
1. **O grupo 3 não fecha 2026 pelo caixa.** O que o passado pagava ou recebia pelo banco vem com o extrato: gerar isso
   pelo caixa é lançar em dobro quando o extrato chegar. Vale a regra de 18/11: **cada coisa por um caminho só**.
2. **O que falta, na maior parte, é o extrato chegar**: o de cada conta está importado até um dia, e o resto dos meses
   abertos espera o cliente mandar. A lista do que pedir, conta por conta, é o centro do relatório.
3. **Há meses abertos que o Domínio já mostra completos** (o extrato até o fim do mês, sem linha pendente, a escrita
   fiscal e a folha dentro, a apuração lançada): é conferir e marcar no Controle.

## Regras
- **As das filas de 07/12 e 08/12 valem todas**: nenhuma empresa com nome, código ou CNPJ no repositório, no registro,
  no DUVIDAS, no commit ou na conversa; todo valor, os códigos reduzidos, a saída das consultas, os relatórios e os
  arquivos **só no PC**, em `C:\ponte-dominio\fechamento\contabilidades\` (uma pasta por empresa, com o código do Domínio
  como nome); o histórico dos lançamentos não é lido; a descrição das contas só dentro de filtro; **não abra o
  `C:\ponte-dominio\config.ini`**, nem os `.pfx`; cada consulta em até 3 minutos; o script **não chama o `dominio sql`**
  (a mesma conexão do módulo da ponte, a mesma trava — o `problema_da_consulta` antes e o `coluna_pessoal` nas colunas)
  e põe na tela só "empresa N de M · consulta · linhas · segundos"; toda conferência na tela troca os dígitos de
  históricos e regras por `#`.
- **A descrição da linha do extrato não é lida** (é como o histórico: pode ter o nome e o CPF de quem recebeu um Pix).
  Da linha do extrato, só a conta, o dia, o valor, o lado (entrada ou saída) e se tem lançamento e conciliação.
- **Na conversa, a empresa é a posição dela na lista do grupo** ("a 5ª do grupo 3"), nunca o código. O comando também:
  `--grupo 3 --empresa 5`.
- **As 68 não mudam.** As pastas delas, o `lista.json`, o `honorarios.json` e os resumos de 07 e 08/12 ficam como estão,
  iguais byte a byte (o item 5 confere). O grupo 3 usa os seus: `lista-grupo3.json` e `honorarios-grupo3.json`. O que
  o script faz com os grupos 1 e 2 não muda.
- **Nunca em mês fechado**, como em 07/12: o que é de um mês fechado entra no último dia do primeiro mês aberto, dizendo
  no histórico de que mês é, e só quando falta no Domínio.
- **Não rode nada entre 6h50 e 7h20, nem entre 8h20 e 9h00**: são as tarefas do dia. Não rode a ponte (nem o `rodar`,
  nem a da Receita, nem o `nfse`), não dispare as tarefas do Agendador e não rode o `instalar.ps1`.
- Código: mexa **só** em `ponte/rascunhos/contabilidades.py` (o modo `--grupo 3` e o `--grupo 4`), em
  `ponte/rascunhos/contabilidades_*.sql` novas (o código da empresa é o marcador `{EMPRESA}`, e o comentário das
  consultas não leva o marcador) e nos dois arquivos desta fila. **Não mexa** em `ponte/consultas/`, `ponte/*.py`,
  `ponte/receita/`, `supabase/`, nas telas nem nos testes.
- Commits em pt-BR.

## Antes de começar
1. A conexão com o Domínio: `py -3 -m ponte conferir` **uma vez**, da pasta `C:\ponte-dominio\app` (é uma tentativa de
   login). Não abriu pela rede: **pare sem criar o ramo**; a fila fica pro plantão seguinte. Não abriu por usuário ou
   senha (`28000`, `-103`): **não tente de novo**; crie o ramo, anote e faça o push. No registro, só os códigos.
2. Então:
```
git fetch origin --prune
git checkout main
git pull
git checkout -b fila-10-12-contabilidades-g3
py -3 tests/ponte.test.py
```
   O teste tem de terminar em "Tudo certo.". Se não terminar, **pare aqui**: registro e push.
3. **A impressão das 68**: o SHA-256 de cada arquivo das pastas delas e do `lista.json`, do `honorarios.json` e dos
   resumos, num arquivo do PC (`C:\ponte-dominio\fechamento\contabilidades\impressao-antes-g3.txt`). É o que o item 5
   confere. O índice fica de fora (ele muda: item 3).
4. **A lista**: `py -3 ponte/rascunhos/contabilidades.py --grupo 3 --lista` pede à função o mesmo de 07/12
   (`{versao: 1, tipo: 'contabil', pedir: 'meses'}`, sem `ate`: vem 10/2026), grava em `lista-grupo3.json` e mostra, por
   grupo, quantas empresas e quantos meses abertos. Tem de dar perto de **16 empresas e 82 meses** no grupo 3 com mês
   aberto e **3 e 26** no grupo 4 (a Adaini pode ter marcado algum mês: anote a diferença e siga). A função recusou ou
   não respondeu: **pare**, registro e push, com o HTTP e a mensagem dela (vem em português, sem dado de empresa).
5. **Os honorários**: `--grupo 3 --honorarios --pedir` pede `pedir: 'honorarios'` com o mesmo `ate` e grava em
   `honorarios-grupo3.json` (na tela, só o resumo, como em 08/12).

## 1. O que o script faz pro grupo 3
Pra cada empresa do grupo 3 com mês aberto, na ordem da lista, numa pasta só dela: **tudo o que faz pras 68** — a
leitura, os pontos a ajustar, os arquivos no leiaute 37, a conferência, a prova, as marcas e o relatório, com os
honorários pelo Conta Azul (a fila de 08/12) e o serviço do sócio (as duas filas do sócio) —, **com as diferenças
abaixo**.

### 1.1 O extrato, conta por conta e mês a mês (a leitura nova)
- Uma consulta nova, `contabilidades_extrato.sql`, com as tabelas que o `ponte/consultas/andamento.sql` já usa
  (`CTEXTRATO_BANCARIO_LANCAMENTO`, `_ITEM`, `_ITEM_LANCTO` e `CTCONCILIACAO_BANCARIA`; fora o extrato da
  Contabilidade Digital, as tabelas `_ICEBERG`): por conta do banco e por dia, dos 12 meses antes do primeiro mês aberto
  até o fim de 10/2026, as linhas do extrato (cada uma com o valor, o lado, se tem lançamento e se está conciliada).
  **Sem a descrição da linha.**
- **Pelo catálogo, só as colunas** (nada das linhas): se o cabeçalho do extrato importado guarda o período (o primeiro
  e o último dia) e o saldo final. Se guarda, a consulta traz também, por importação, a conta, o período e o saldo
  final; se não guarda, diga no DUVIDAS e use o último dia com linha.
- Pra cada conta de banco com movimento (as analíticas do grupo 11102) nos 12 meses antes do primeiro mês aberto ou
  nos meses abertos: **como ela é lançada em cada mês** — pelo extrato (a origem 39), pelo importador de layout (a
  origem 1 com o `origem_reg` 2), digitada (a origem 1 com o `origem_reg` 0) ou pela integração —, pelas contagens do
  `contabilidades_dia.sql`.
- **Até quando o extrato chegou** em cada conta: o fim do período do extrato, se o Domínio guarda; senão, o último dia
  com linha. **O mês está coberto numa conta** quando o extrato vai até o último dia do mês (ou a conta tem linha em
  dia do mês seguinte) e nenhuma linha do mês está sem lançamento. Na conta sem extrato, quando tem lançamento até o
  fim do mês.

### 1.2 Os meses abertos, um por um
Cada mês aberto cai num destes quatro, e o relatório diz qual e por quê:
- **Parece pronto: conferir e marcar no Controle** — todas as contas de banco em uso cobertas no mês, nenhuma linha do
  extrato sem lançamento, a escrita fiscal do mês dentro (as saídas e as entradas integradas, as mesmas conferências de
  07/12), a folha dentro (de quem tem folha), a apuração lançada (de quem paga o DAS ou o IRPJ), o caixa nunca negativo
  num dia e nenhuma conta transitória ou "a classificar" com saldo no fim do mês. É sugestão: quem marca o Controle é
  quem faz a contabilidade, depois de olhar.
- **Falta o extrato** — de quais contas e desde que dia.
- **Falta outra coisa** — a lista (as rotinas no Domínio, as linhas do extrato sem lançamento, as linhas "conferir").
- **Sem nada no Domínio** — como em 07/12 (provável sem movimento; sem arquivo).

### 1.3 Os arquivos: cada coisa pelo caminho que o passado usava
**O princípio** (um caminho só pra cada coisa, a regra de 18/11): **no grupo 3, o que o passado pagava ou recebia pelo
banco vem com o extrato e não é gerado.**
- Pra cada tipo que o script de 07/12 gera — as guias pelo Integra (o DAS, a previdência, o DARF do Presumido, a parcela
  de parcelamento), o DAS e a GPS sem o Integra, o FGTS, o pagamento dos honorários, o pagamento do serviço do sócio, o
  recebimento das vendas, os pares fixos e os `se-nao-folha` e `se-nao-fornecedores` —, olhe o passado de referência
  (os mesmos 12 meses de 07/12): a contrapartida (o crédito, no pagamento; o débito, no recebimento) foi o caixa ou um
  banco? Conte os meses de cada caminho.
  - **Pelo caixa** (na maioria dos meses em que o tipo apareceu): gerado como em 07/12, com a regra do dobro e a regra
    nova das linhas pendentes (abaixo), e marcado "conferir: o extrato do mês não traz esse pagamento?".
  - **Pelo banco**: **não é gerado.** Vai pra lista **"vem com o extrato"** do mês (só no PC): o tipo, o dia e o valor
    (o do Integra, ou o do Domínio) e a conta que o extrato tem de debitar (a que a provisão daquele imposto credita),
    pra quem importar o extrato conferir que a linha foi classificada na conta certa.
  - **Sem passado** (a empresa nova, ou o tipo que nunca apareceu na referência): os meses abertos que o Domínio já tem
    (o extrato já importado neles mostra o caminho); sem isso também, **pelo banco** (não gerado, listado): no grupo 3,
    o banco é o caminho de sempre.
- **A linha do extrato sem lançamento entra na regra do dobro**: antes de gerar qualquer pagamento ou recebimento, se
  há no mês (ou no seguinte) uma linha do extrato sem lançamento do mesmo lado, com o mesmo valor (até R$ 1,00), até 5
  dias do dia do pagamento, **não é gerado**: vai pra lista "está numa linha do extrato sem lançamento: classifique na
  conta X".
- **A guia que o extrato classificou noutra conta**: no mês coberto, a guia paga pelo Integra que o Domínio não mostra
  paga na conta do imposto (a regra do dobro não acha) **não é gerada**. Procure nas contas de banco uma saída do mesmo
  valor (até R$ 1,00), até 5 dias do pagamento: achou, diga (só no PC) a conta que o extrato debitou — "o extrato pôs o
  pagamento na conta X: troque pra conta do imposto" — e conte no ponto 16; não achou em banco nenhum nem no caixa: vai
  pra "pede decisão" (pago de outra conta? pelo sócio?).
- **O que não depende do banco segue como em 07/12**: o `se-nao-apurar` (a provisão dos impostos que a apuração do
  Domínio faz). **A provisão dos honorários** pelo Conta Azul só onde o passado provisionava (o par de provisão no
  passado); sem a provisão no passado, nada dos honorários é gerado no grupo 3 (o extrato lança a despesa quando ela é
  paga) e vai pra lista, com o dia e o valor de cada pagamento do Conta Azul e a conta da despesa.
- **O serviço do sócio** pago pelo banco: não gerado; na lista "vem com o extrato", com a conta diversa das filas do
  sócio, pra classificar a linha quando o extrato chegar.
- **A transferência entre o caixa e o banco no fim do ano** não é gerada, como em 07/12.

### 1.4 Os pontos a ajustar
Os doze de 07/12 e mais quatro do extrato:
13. **o extrato e outro caminho na mesma conta e no mesmo mês**: o extrato importado (a origem 39) e o importador de
    layout ou o digitado na mesma conta de banco, no mesmo mês (o estudo de 12/11 achou isso em 2 empresas, com 582
    lançamentos que podem estar em dobro): quantos meses e lançamentos, e quantos se repetem pelos dois caminhos (o mesmo
    dia, o mesmo valor e o mesmo lado: provável dobro, listado só no PC);
14. **as linhas do extrato sem lançamento**: por conta e mês, e desde quando (a mais antiga);
15. **a conta de banco sem extrato**: com movimento nos 12 meses e nenhuma linha de extrato — como é lançada (layout,
    digitada, integração) e até quando;
16. **o pagamento classificado fora da conta** (as guias do 1.3 que o extrato pôs noutra conta) e, se o Domínio guarda o
    saldo final do extrato, **o saldo do banco na contabilidade contra o do extrato** no último dia importado de cada
    conta: igual, ou a diferença.

### 1.5 O que pedir ao cliente
- **Os extratos**: de cada conta de banco em uso, do dia seguinte ao último importado até 31/10/2026, e "em janeiro,
  os de novembro e dezembro, pro fechamento do ano". No relatório, a conta pelo código (o nome do banco não é lido).
- **A mensagem pronta** no relatório, em português simples, sem palavra de dentro do escritório e sem valor:
  "Olá! Pra deixarmos a contabilidade de 2026 em dia, precisamos dos extratos de todas as contas bancárias da empresa,
  de dd/mm/aaaa até 31/10/2026. Em janeiro pedimos os de novembro e dezembro, pro fechamento do ano. Obrigado!" (a
  data é a mais antiga que falta entre as contas).
- O estoque (a mesma regra de 07/12) e o saldo de abertura (a empresa nova), como lá.

### 1.6 O relatório de cada empresa (`relatorio.html`)
Como o de 07/12, em português simples. O **"Por onde começar"** do grupo 3:
1. os meses que **parecem prontos**: conferir e marcar no Controle;
2. **pedir os extratos que faltam** (a mensagem pronta);
3. quando o extrato chegar: importar, classificar as linhas sem lançamento e conferir a lista "vem com o extrato" (a
   classificação de cada pagamento);
4. as rotinas no Domínio (a apuração, as integrações), como em 07/12;
5. a importação do `arquivo-leiaute.txt` e só dos `se-nao-…` do que o Domínio não lançou;
6. a conferência dos saldos e o que pede decisão.
O resto (a leitura, os pontos a ajustar, a prova) é pauta pras reuniões com o cliente, como o Samuel decidiu em 08/12:
no fechamento, só o crucial.

### 1.7 A prova
Como em 07/12, só do que o gerador faz (o caminho do caixa). A empresa em que nada é gerado fica sem prova (dito).

## 2. A ordem de rodar
1. **As 68 seguem iguais**: antes de tudo, monte de novo 3 das 68 sem consultar o Domínio (`--sem-consultar`, as
   posições 1, 12 e 53 da lista de 07/12) numa pasta à parte e compare com as pastas delas: iguais byte a byte. Se não
   forem, a mudança mexeu nos grupos 1 e 2: conserte antes de seguir.
2. **Duas empresas do grupo 3 de jeitos diferentes**, escolhidas pelo script sem dizer o código: a de mais meses
   abertos e uma só com 10/2026. Uma **revisão independente** delas, como em 07/12: três leitores sem os dados do PC (a
   privacidade, o cumprimento da fila e a lógica), e cada achado conferido por outro revisor antes de mudar.
3. **Commit e push** do script, das consultas e de um DUVIDAS parcial (só contagens): é o ponto de controle.
4. **As outras**, na ordem da lista. Empresa que dá erro: anote (a posição e o porquê, sem dado), deixe a pasta dela
   vazia e siga.
5. **O grupo 4** (item 4).
6. **O índice** (item 3).

## 3. O índice pra Adaini (`indice.html`)
O índice ganha, **embaixo das 68**, a seção do grupo 3 — as mesmas colunas e mais três: os meses que parecem prontos,
os extratos que faltam (quantas contas e desde quando) e as linhas do extrato sem lançamento —, da mais simples pra
mais difícil, e a do grupo 4 (uma linha por empresa: o que o Domínio tem dela). **As linhas das 68 não mudam.** No alto
da seção, uma linha: "No grupo 3 o banco entra pelo extrato, não pelo caixa: comece pelos meses que parecem prontos e
pelos extratos que faltam."

## 4. O grupo 4
Pra cada uma das 3, uma consulta só de contagem, de todo o tempo (`contabilidades_g4.sql`): os lançamentos por ano e
origem, o primeiro e o último dia, e se há nota e folha no código. Um relatório curto (o que o Domínio tem, ou "a
contabilidade desta empresa não está no Domínio neste código"), sem arquivo. No DUVIDAS, só quantas das 3 não têm nada
em todo o tempo.

## 5. Revisão, DUVIDAS, registro e push
1. **A revisão independente do fim**, no script como ficou e no DUVIDAS, como em 07/12.
2. **As 68 conferidas**: a impressão de cada arquivo igual à do `impressao-antes-g3.txt` (o item 3 do "Antes").
3. O `docs/FILA-CODE-2026-12-10-CONTABILIDADES-G3-DUVIDAS.md`, **só com contagens e proporções**, nada de empresa: as
   empresas e os meses; os meses por situação (parece pronto, falta o extrato, falta outra coisa, sem nada); os
   extratos que faltam (quantas contas e, por mês, desde quando); as linhas sem lançamento; os caminhos (por tipo, em
   quantas empresas o passado pagava pelo banco, pelo caixa, sem passado); os arquivos e os lançamentos por tipo; o
   que ficou na lista "vem com o extrato" (por tipo); os pontos a ajustar (em quantas empresas cada um, o 13 ao 16
   juntos); o que pede decisão; a prova; o que o catálogo disse do cabeçalho do extrato; o grupo 4; o tempo.
4. O registro preenchido, `py -3 tests/ponte.test.py` verde, commit e `git push origin fila-10-12-contabilidades-g3`.

## Registro de progresso
| Data | Item | Situação / observação |
|---|---|---|
| 09/12/2026 | Antes 1 | 20h30, o plantão das 20h29: `py -3 -m ponte conferir` da pasta `C:\ponte-dominio\app`, uma vez: abriu (SQL Anywhere 17, o usuário vê 5.208 tabelas); o sistema respondeu ao ping (200). |
| 09/12/2026 | Antes 2 | O ramo criado da `main` em c887d7b; `py -3 tests/ponte.test.py`: "Tudo certo.". |
| 09/12/2026 | Antes 3 | A impressão das 68 em `impressao-antes-g3.txt`: 68 pastas, 2.519 arquivos (com o `lista.json`, o `honorarios.json` e o `antes-honorarios.json`). |
| 09/12/2026 | Antes 4 | `--grupo 3 --lista`: no grupo 3 com mês aberto, 16 empresas e 82 meses; no grupo 4, 3 e 26 — os mesmos números da fila. |
| 09/12/2026 | Antes 5 | `--grupo 3 --honorarios --pedir`: o `honorarios-grupo3.json`, 89 empresas na resposta (64 pelo id, 23 pelo nome, 2 sem), o espelho desde 12/2024. |
| 09/12/2026 | 1 | O `--grupo 3` e o `--grupo 4` no script e as 3 consultas novas (`contabilidades_extrato.sql`, `_extrato_cab.sql` e `_g4.sql`, todas pela trava); tudo atrás do `--grupo`. O que o catálogo disse do cabeçalho do extrato e as decisões na dúvida, no DUVIDAS. |
| 09/12/2026 | 2.1 | As posições 1, 12 e 53 das 68 remontadas sem consultar numa pasta à parte: 114 de 114 arquivos iguais byte a byte (de novo depois dos consertos da revisão, igual); a impressão das 68 confere, 2.519 de 2.519. |
| 09/12/2026 | 2.2 | As duas escolhidas pelo script: a 6ª do grupo 3 (22 meses, 108 s) e a 1ª (só 10/2026, 85 s). A revisão independente (três leitores, cada achado conferido por outro): 19 achados, 15 confirmados e consertados, 4 derrubados; as duas remontadas sem consultar, e as 68 iguais. |
| 09/12/2026 | 4 | O grupo 4, feito antes do 2.4 (só contagem): as 3 lidas, 2 sem nada no Domínio em todo o tempo e 1 só com a folha calculada; sem arquivo. |
| 09/12/2026 | 2.3 | 21h45: o ponto de controle — o commit do script, das consultas, do DUVIDAS parcial e deste registro, e o push do ramo. Falta: o 2.4 (as outras 14 do grupo 3), o 2.6 (o índice) e o 5. |
| 09/12/2026 | Conferência | Pelo Claude da sessão do Samuel, às 22h50: o ponto de controle revisado e publicado na `main` (o registro, o DUVIDAS parcial, o script e as 3 consultas novas). Só contagens e proporções; nenhuma empresa, código, CNPJ, valor, dia ou conta. As consultas não leem a descrição da linha do extrato, e o script põe na tela só a posição, a consulta, as linhas e os segundos, com o erro pelo código, nunca pela mensagem. As 68 seguem iguais pelo registro (2.519 de 2.519 arquivos; as 3 remontadas, 114 de 114). A lista bate com a fila (16 e 82 no grupo 3; 3 e 26 no grupo 4). Falta o 2.4, o 2.6 e o 5; a fila do DP espera o item 5 deste ramo. |
| 09/12/2026 | 2.4 | 21h47 às 21h59: as outras 14 do grupo 3 (as posições 2 a 5 e 7 a 16), todas feitas, nenhuma com erro (de 35 a 106 s cada; a consulta mais longa, 56 s). Depois, o "sem passado" do tipo e as decisões das guias juntas: as 16 remontadas sem consultar. |
| 09/12/2026 | 2.6 | O índice (`--grupo 3 --indice`): a tabela das 68 igual à de antes (as 69 linhas), e embaixo as seções do grupo 3 (16 empresas, da mais simples pra mais difícil, com a frase do alto) e do grupo 4 (3). |
| 09/12/2026 | 5.1 | A revisão independente do fim (quatro leitores: a privacidade, a fila e o DUVIDAS, a lógica e as 68; cada achado conferido por outro revisor): 13 achados, 12 confirmados e consertados (7 consertos), 1 derrubado. A conferência dos consertos (dois leitores): 5 achados, 4 confirmados e consertados, 1 derrubado. As 16 remontadas sem consultar depois de cada rodada. |
| 09/12/2026 | 5.2 | As 68 conferidas: a impressão de antes confere, 2.519 de 2.519 arquivos; as posições 1, 12 e 53 remontadas noutra pasta, 114 de 114 iguais byte a byte; o índice com a tabela das 68 igual. |
| 09/12/2026 | 5.3 | O DUVIDAS final, só com contagens: no grupo 3, 82 meses (5 parecem prontos, 60 esperam o extrato, 17 outra coisa); 29 extratos faltando em 15 empresas; 162 linhas do extrato sem lançamento; 627 itens na lista "vem com o extrato"; 265 lançamentos nos arquivos; 35 decisões; o grupo 4 (2 sem nada no Domínio, 1 só com a folha). |
| 09/12/2026 | 5.4 | 23h00: `py -3 tests/ponte.test.py`, "Tudo certo."; o commit e o push do ramo. A fila está feita. |
| 10/12/2026 | Conferência | Pelo Claude da sessão do Samuel, às 00h50: a fila revisada e publicada na `main` (o registro, o DUVIDAS final e o script). Só contagens e proporções: nenhuma empresa, código, CNPJ, valor, dia ou conta; o índice e os relatórios ficam no PC. As consultas não mudaram desde o ponto de controle, e o que o script passou a pôr na tela são contagens por tipo. As 68 seguem iguais (o 5.2: 2.519 de 2.519 arquivos; 114 de 114). O grupo 3 fecha com os mesmos 16 e 82 da fila; o grupo 4 fica com o Samuel (o que fazer com as 3). |
